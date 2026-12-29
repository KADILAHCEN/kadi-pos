/**
 * Cloudflare Worker (`souk-publish`) backed by Cloudflare D1 (`env.DB`)
 * Version: 2026.12.29-3
 *
 * Endpoints:
 *   GET    /health                   -> Worker + D1 health and product counts
 *   GET    /                         -> Public storefront published products (from D1)
 *   GET    /products                 -> Public storefront published products (or ?scope=pos with x-cle)
 *   POST   /products/publish         -> Publish / upsert product batch to D1
 *   POST   /products/unpublish       -> Unpublish / hide product(s) in D1 (`is_published = 0`)
 *   POST   /products/hide            -> Alias for /products/unpublish
 *   POST   /products/delete          -> Delete / hide product(s) in D1 (`is_published = 0, deleted = 1`)
 *   DELETE /products/:id             -> Delete / hide single :id in D1 (`is_published = 0, deleted = 1`)
 *   PATCH  /products                 -> Partial/delta column update(s) in D1
 *   PATCH  /products/:id             -> Partial/delta column update for single :id in D1
 *   POST   /products/update          -> Partial/delta column update(s) in D1
 *   POST   /                         -> Backward-compatible unified route (dispatches publish/unpublish/update by item.action)
 *
 * Rules enforced in D1 & readers:
 *   - Identical catalog schema to Supabase `kadi_products`
 *   - Enriches live Supabase reads with `image_2`, `image_3`, and full `images[]` from `kadi_product_images`
 *   - Cloudinary / HTTPS image URLs ONLY (rejects `data:image/`, `blob:`, and slot URLs like `kadi_pos/slot_*`)
 *   - Strips shared/duplicate images across products (no image sharing or cross-product assignment)
 *   - Last-Write-Wins conflict resolution by `(updated_at_ms, sync_version)`
 *   - Canonical deduplication by `canonical_id`
 */

export const WORKER_NAME = 'souk-publish';
export const WORKER_VERSION = '2026.12.29-3';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, x-cle',
  'Access-Control-Expose-Headers':
    'X-Worker-Name, X-Worker-Version, X-Worker-Engine, X-Data-Source, X-Product-Count',
  'Access-Control-Max-Age': '86400'
};

let schemaEnsured = false;

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Worker-Name': WORKER_NAME,
      'X-Worker-Version': WORKER_VERSION,
      ...CORS_HEADERS,
      ...extraHeaders
    }
  });
}

function getExpectedSecret(env) {
  if (!env) return '';
  const candidates = [env.CLE_PUBLICATION, env['CLE-PUBLICTION'], env.CLE];
  for (const val of candidates) {
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
  }
  return '';
}

function isAuthorized(request, env) {
  const expected = getExpectedSecret(env);
  if (!expected) return false;
  const provided = String(request.headers.get('x-cle') || '').trim();
  return Boolean(provided) && provided === expected;
}

const DEFAULT_CLOUDINARY_CLOUD_NAME = 'jrrehjj6';

function isForbiddenSharedSlotPath(value) {
  if (!value) return false;
  return (
    /(?:^|\/)kadi_pos\/slot_\d+(?:\/|$|\.)/i.test(value) ||
    /(?:^|\/)slot_\d+(?:\/|$|\.)/i.test(value) ||
    /publish_slot/i.test(value)
  );
}

export function sanitizeCloudImageUrl(value, cloudNameOverride) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (/^data:image\//i.test(trimmed) || /^blob:/i.test(trimmed)) return '';
  if (/https?:\/\/[a-z0-9-]+\.supabase\.co\/storage\//i.test(trimmed)) return '';
  if (/^\/?(?:images|assets|src\/assets)\//i.test(trimmed)) return '';
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(trimmed)) return '';
  // Reject shared slot image URLs (kadi_pos/slot_NNN, standalone slot_NNN/, or publish_slot)
  // while preserving unique legacy per-product filenames like kadi-pos/prod-<id>_slot_1_<ts>.jpg
  if (isForbiddenSharedSlotPath(trimmed)) {
    return '';
  }
  if (/https?:\/\//i.test(trimmed)) {
    if (/^http:\/\/res\.cloudinary\.com\//i.test(trimmed)) {
      return `https://${trimmed.slice('http://'.length)}`;
    }
    return trimmed;
  }
  if (trimmed.startsWith('/') || trimmed.startsWith('.') || /\s/.test(trimmed)) return '';
  const cleanPublicId = trimmed.replace(/^\/+/, '');
  if (!/^[A-Za-z0-9_./%-]+$/.test(cleanPublicId)) return '';
  if (isForbiddenSharedSlotPath(cleanPublicId)) {
    return '';
  }
  const cloudName = String(cloudNameOverride || DEFAULT_CLOUDINARY_CLOUD_NAME).trim();
  if (!cloudName) return '';
  return `https://res.cloudinary.com/${encodeURIComponent(cloudName)}/image/upload/${cleanPublicId}`;
}

function sanitizeAndDedupProductImages(products, cloudName) {
  if (!Array.isArray(products) || products.length === 0) return products;

  const cleaned = products.map((p) => {
    if (!p || typeof p !== 'object') return p;
    const copy = { ...p };
    const mainImg = sanitizeCloudImageUrl(copy.image_url || copy.imageUrl || copy.image, cloudName);
    copy.image_url = mainImg;
    copy.imageUrl = mainImg;
    copy.image = mainImg;
    const img2 = sanitizeCloudImageUrl(copy.image_2 || copy.imageProduct, cloudName);
    if (img2) {
      copy.image_2 = img2;
      copy.imageProduct = img2;
    } else {
      delete copy.image_2;
      delete copy.imageProduct;
    }
    const img3 = sanitizeCloudImageUrl(copy.image_3 || copy.imageUsage, cloudName);
    if (img3) {
      copy.image_3 = img3;
      copy.imageUsage = img3;
    } else {
      delete copy.image_3;
      delete copy.imageUsage;
    }
    const extras = Array.isArray(copy.additionalImages)
      ? copy.additionalImages.map((img) => sanitizeCloudImageUrl(img, cloudName)).filter(Boolean)
      : [];
    const existingList = Array.isArray(copy.images)
      ? copy.images.map((img) => sanitizeCloudImageUrl(img, cloudName)).filter(Boolean)
      : [];
    const mergedGallery = [];
    for (const candidate of [mainImg, img2, img3, ...extras, ...existingList]) {
      if (candidate && !mergedGallery.includes(candidate)) {
        mergedGallery.push(candidate);
      }
    }
    copy.images = mergedGallery;
    if (extras.length > 0) {
      copy.additionalImages = extras.filter((u, i, arr) => arr.indexOf(u) === i);
    }
    return copy;
  });

  // Track image URL occurrences across products to detect shared/duplicate images
  const urlCountMap = new Map();
  for (const p of cleaned) {
    const urls = new Set(
      [p.image_url, p.image_2, p.image_3, ...(Array.isArray(p.images) ? p.images : [])].filter(Boolean)
    );
    for (const u of urls) {
      urlCountMap.set(u, (urlCountMap.get(u) || 0) + 1);
    }
  }

  // Strip shared/duplicate images across products
  return cleaned.map((p) => {
    const copy = { ...p };
    const mainImg = copy.image_url;
    if (mainImg && urlCountMap.get(mainImg) > 1) {
      copy.image_url = '';
      copy.imageUrl = '';
      copy.image = '';
    }
    if (copy.image_2 && urlCountMap.get(copy.image_2) > 1) {
      delete copy.image_2;
      delete copy.imageProduct;
    }
    if (copy.image_3 && urlCountMap.get(copy.image_3) > 1) {
      delete copy.image_3;
      delete copy.imageUsage;
    }
    if (Array.isArray(copy.images)) {
      copy.images = copy.images.filter((u) => u && urlCountMap.get(u) === 1);
    }
    if (Array.isArray(copy.additionalImages)) {
      const nextExtras = copy.additionalImages.filter((u) => u && urlCountMap.get(u) === 1);
      if (nextExtras.length > 0) copy.additionalImages = nextExtras;
      else delete copy.additionalImages;
    }
    return copy;
  });
}

function toTimestampMs(item, fallbackMs = Date.now()) {
  if (!item || typeof item !== 'object') return fallbackMs;
  const rawMs = item.updated_at_ms ?? item.updatedAt;
  if (typeof rawMs === 'number' && Number.isFinite(rawMs) && rawMs > 0) {
    return Math.floor(rawMs);
  }
  const isoStr = typeof item.updated_at === 'string' ? item.updated_at : '';
  if (isoStr) {
    const parsed = Date.parse(isoStr);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return fallbackMs;
}

function toSyncVersion(item) {
  const num = Number(item?.sync_version ?? item?.syncVersion);
  return Number.isFinite(num) && num >= 1 ? Math.floor(num) : 1;
}

function toBoolInt(val, defaultVal = 0) {
  if (val === true || val === 1 || val === '1' || val === 'true') return 1;
  if (val === false || val === 0 || val === '0' || val === 'false') return 0;
  return defaultVal;
}

function toNonNegNumber(val, fallback = 0) {
  const num = Number(val);
  return Number.isFinite(num) && num >= 0 ? num : fallback;
}

function toCanonicalId(item) {
  const explicit = String(item?.canonical_id || item?.canonicalId || '').trim();
  if (explicit) return explicit;
  return String(item?.id || '').trim();
}

function resolveAction(item, routeAction) {
  if (routeAction) return routeAction;
  const raw = String(item?.action || '').trim().toLowerCase();
  if (raw === 'delete') return 'delete';
  if (raw === 'unpublish' || raw === 'hide') return 'unpublish';
  if (raw === 'update' || raw === 'patch') return 'update';
  if (item?.deleted === true || item?.deleted === 1) return 'delete';
  if (item?.published === false || item?.is_published === false || item?.is_published === 0) {
    if (!item?.name && item?.price == null) return 'unpublish';
  }
  return 'publish';
}

function getWorkerCloudinaryCloudName(env) {
  return String(
    env?.CLOUDINARY_CLOUD_NAME ||
      env?.VITE_CLOUDINARY_CLOUD_NAME ||
      DEFAULT_CLOUDINARY_CLOUD_NAME
  ).trim();
}

const SUPABASE_PUBLIC_SELECT =
  'id,name,barcode,price,stock,category,unit,image_url,created_at,updated_at,expiry_date,is_published';
const SUPABASE_POS_SELECT =
  'id,name,barcode,price,cost,stock,category,unit,image_url,created_at,updated_at,expiry_date,is_published';
const SUPABASE_PAGE_SIZE = 500;
const SUPABASE_MAX_PAGES = 20; // safety bound (up to 10,000 published products, never capped at 9)

function getWorkerSupabaseConfig(env) {
  const rawUrl = String(env?.SUPABASE_URL || env?.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const rawKey = String(env?.SUPABASE_ANON_KEY || env?.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!rawUrl || !rawKey || !/^https?:\/\//i.test(rawUrl)) return null;
  return { url: rawUrl, key: rawKey };
}

function mapSupabaseRowToPublicJson(row, cloudName) {
  const primaryImg = sanitizeCloudImageUrl(row?.image_url, cloudName);
  const images = primaryImg ? [primaryImg] : [];
  const updatedMs =
    typeof row?.updated_at === 'string' && Number.isFinite(Date.parse(row.updated_at))
      ? Date.parse(row.updated_at)
      : 0;
  return {
    id: String(row?.id || '').trim(),
    canonicalId: String(row?.canonical_id || row?.id || '').trim(),
    canonical_id: String(row?.canonical_id || row?.id || '').trim(),
    name: String(row?.name || '').trim(),
    barcode: String(row?.barcode || '').trim(),
    category: String(row?.category || 'general').trim() || 'general',
    categoryId: String(row?.category || 'general').trim() || 'general',
    categoryName: String(row?.category || '').trim(),
    price: Number(row?.price) || 0,
    stock: Number(row?.stock) || 0,
    unitType: String(row?.unit || 'piece').trim() || 'piece',
    unit: String(row?.unit || 'piece').trim() || 'piece',
    published: true,
    is_published: true,
    deleted: false,
    imageUrl: primaryImg,
    image_url: primaryImg,
    image: primaryImg,
    images,
    ...(row?.expiry_date ? { expiryDate: String(row.expiry_date), expiry_date: String(row.expiry_date) } : {}),
    updatedAt: updatedMs,
    updated_at: row?.updated_at || '',
    created_at: row?.created_at || ''
  };
}

function mapSupabaseRowToPosJson(row, cloudName) {
  const base = mapSupabaseRowToPublicJson(row, cloudName);
  const rawCost = Number(row?.cost ?? row?.cost_price ?? row?.costPrice);
  const safeCost = Number.isFinite(rawCost) && rawCost >= 0 ? rawCost : 0;
  const isPublished = row?.is_published !== false && row?.is_published !== 0;
  return {
    ...base,
    published: isPublished,
    is_published: isPublished,
    cost: safeCost,
    costPrice: safeCost
  };
}

const SUPABASE_IMAGES_CHUNK_SIZE = 100;

async function fetchProductImagesFromSupabase(cfg, productIds, cloudName) {
  if (!cfg || !Array.isArray(productIds) || productIds.length === 0) return [];
  const cleanIds = Array.from(
    new Set(productIds.map((id) => String(id || '').trim()).filter(Boolean))
  );
  if (cleanIds.length === 0) return [];

  const allRows = [];
  const queryModes = [
    'select=product_id,image_url,sort_order,slot&order=sort_order.asc',
    'select=product_id,image_url,position,created_at&order=position.asc,created_at.asc',
    'select=product_id,image_url,created_at&order=created_at.asc'
  ];

  for (let i = 0; i < cleanIds.length; i += SUPABASE_IMAGES_CHUNK_SIZE) {
    const chunk = cleanIds.slice(i, i + SUPABASE_IMAGES_CHUNK_SIZE);
    const filterList = chunk.map((id) => `"${id.replace(/"/g, '')}"`).join(',');
    const filterSuffix = `&product_id=in.(${encodeURIComponent(filterList)})`;

    for (let m = 0; m < queryModes.length; m += 1) {
      const endpoint = `${cfg.url}/rest/v1/kadi_product_images?${queryModes[m]}${filterSuffix}`;
      try {
        const res = await fetch(endpoint, {
          method: 'GET',
          headers: {
            apikey: cfg.key,
            Authorization: `Bearer ${cfg.key}`,
            Accept: 'application/json'
          }
        });
        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          const isMissingCol =
            /does not exist|could not find the .* column|PGRST204|42703/i.test(errText);
          if (isMissingCol && m < queryModes.length - 1) {
            continue;
          }
          break;
        }
        const batch = await res.json().catch(() => []);
        if (!Array.isArray(batch)) break;
        for (let idx = 0; idx < batch.length; idx += 1) {
          const r = batch[idx];
          const pid = String(r?.product_id || '').trim();
          const imgUrl = sanitizeCloudImageUrl(r?.image_url, cloudName);
          if (!pid || !imgUrl) continue;
          const rawOrder = r?.sort_order ?? r?.position;
          const numericOrder = Number(rawOrder);
          allRows.push({
            product_id: pid,
            image_url: imgUrl,
            sort_order: Number.isFinite(numericOrder) ? numericOrder : idx + 1,
            slot: typeof r?.slot === 'string' ? r.slot.trim().toLowerCase() : ''
          });
        }
        break;
      } catch {
        break;
      }
    }
  }

  return allRows;
}

function attachSupabaseProductImages(products, imageRows) {
  if (!Array.isArray(products) || products.length === 0) return products;
  if (!Array.isArray(imageRows) || imageRows.length === 0) return products;

  const byProduct = new Map();
  for (const row of imageRows) {
    const pid = row.product_id;
    if (!pid || !row.image_url) continue;
    const list = byProduct.get(pid);
    if (list) list.push(row);
    else byProduct.set(pid, [row]);
  }

  return products.map((prod) => {
    const rows = byProduct.get(prod.id);
    if (!rows || rows.length === 0) return prod;

    const sorted = [...rows].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    const primaryImg = prod.image_url || '';
    let img2 = prod.image_2 || prod.imageProduct || '';
    let img3 = prod.image_3 || prod.imageUsage || '';
    const extras = [];

    for (const row of sorted) {
      const url = row.image_url;
      if (!url || url === primaryImg) continue;
      if (row.slot === 'product' || row.slot === 'slot_2' || row.slot === 'img_2') {
        img2 = url;
      } else if (row.slot === 'usage' || row.slot === 'slot_3' || row.slot === 'img_3') {
        img3 = url;
      } else if (row.slot === 'extra') {
        if (url !== img2 && url !== img3 && !extras.includes(url)) extras.push(url);
      } else if (!img2) {
        img2 = url;
      } else if (!img3 && url !== img2) {
        img3 = url;
      } else if (url !== img2 && url !== img3 && !extras.includes(url)) {
        extras.push(url);
      }
    }

    const images = [];
    for (const candidate of [primaryImg, img2, img3, ...extras]) {
      if (candidate && !images.includes(candidate)) {
        images.push(candidate);
      }
    }

    return {
      ...prod,
      ...(img2 ? { image_2: img2, imageProduct: img2 } : {}),
      ...(img3 ? { image_3: img3, imageUsage: img3 } : {}),
      ...(extras.length > 0 ? { additionalImages: extras } : {}),
      images
    };
  });
}

export async function fetchPublishedProductsLiveFromSupabase(env, cloudName) {
  const cfg = getWorkerSupabaseConfig(env);
  if (!cfg) return { ok: false, products: [], error: 'Missing SUPABASE_URL or SUPABASE_ANON_KEY on Worker' };

  const allRows = [];
  for (let page = 0; page < SUPABASE_MAX_PAGES; page += 1) {
    const offset = page * SUPABASE_PAGE_SIZE;
    const endpoint =
      `${cfg.url}/rest/v1/kadi_products` +
      `?select=${encodeURIComponent(SUPABASE_PUBLIC_SELECT)}` +
      `&is_published=eq.true` +
      `&order=updated_at.desc,id.asc` +
      `&offset=${offset}&limit=${SUPABASE_PAGE_SIZE}`;
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
        Accept: 'application/json'
      }
    });
    if (!res.ok) {
      return { ok: false, products: [], error: `Supabase HTTP ${res.status}` };
    }
    const batch = await res.json();
    if (!Array.isArray(batch) || batch.length === 0) break;
    allRows.push(...batch);
    if (batch.length < SUPABASE_PAGE_SIZE) break;
  }

  const mapped = allRows
    .filter((row) => row && row.id && row.is_published !== false)
    .map((row) => mapSupabaseRowToPublicJson(row, cloudName));

  const extraImageRows = await fetchProductImagesFromSupabase(
    cfg,
    mapped.map((p) => p.id),
    cloudName
  );
  const enriched = attachSupabaseProductImages(mapped, extraImageRows);
  const deduped = sanitizeAndDedupProductImages(enriched, cloudName);

  const missingImgNames = deduped.filter((p) => !p.image_url).map((p) => p.name);
  if (missingImgNames.length > 0) {
    console.warn('[souk-publish] Published products with empty/null image_url:', missingImgNames);
  }

  return { ok: true, products: deduped };
}

export async function fetchPosProductsLiveFromSupabase(env, cloudName) {
  const cfg = getWorkerSupabaseConfig(env);
  if (!cfg) return { ok: false, products: [], error: 'Missing SUPABASE_URL or SUPABASE_ANON_KEY on Worker' };

  const allRows = [];
  for (let page = 0; page < SUPABASE_MAX_PAGES; page += 1) {
    const offset = page * SUPABASE_PAGE_SIZE;
    const endpoint =
      `${cfg.url}/rest/v1/kadi_products` +
      `?select=${encodeURIComponent(SUPABASE_POS_SELECT)}` +
      `&order=updated_at.desc,id.asc` +
      `&offset=${offset}&limit=${SUPABASE_PAGE_SIZE}`;
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
        Accept: 'application/json'
      }
    });
    if (!res.ok) {
      return { ok: false, products: [], error: `Supabase HTTP ${res.status}` };
    }
    const batch = await res.json();
    if (!Array.isArray(batch) || batch.length === 0) break;
    allRows.push(...batch);
    if (batch.length < SUPABASE_PAGE_SIZE) break;
  }

  const mapped = allRows
    .filter((row) => row && row.id && row.id !== '__store_metadata__' && row.deleted !== true)
    .map((row) => mapSupabaseRowToPosJson(row, cloudName));

  const extraImageRows = await fetchProductImagesFromSupabase(
    cfg,
    mapped.map((p) => p.id),
    cloudName
  );
  const enriched = attachSupabaseProductImages(mapped, extraImageRows);
  const deduped = sanitizeAndDedupProductImages(enriched, cloudName);

  return { ok: true, products: deduped };
}

function normalizeImages(item, cloudName) {
  const slot1 = sanitizeCloudImageUrl(item.image_url || item.imageUrl || item.image, cloudName);
  const slot2 = sanitizeCloudImageUrl(item.image_2 || item.imageProduct, cloudName);
  const slot3 = sanitizeCloudImageUrl(item.image_3 || item.imageUsage, cloudName);
  return { slot1, slot2, slot3 };
}

function mapD1RowToJson(row, includeCost = false, cloudName) {
  const primaryImg = sanitizeCloudImageUrl(row.image_url, cloudName);
  const img2 = sanitizeCloudImageUrl(row.image_2, cloudName);
  const img3 = sanitizeCloudImageUrl(row.image_3, cloudName);
  const images = [primaryImg, img2, img3].filter(
    (u) => typeof u === 'string' && u.length > 0
  );
  const out = {
    id: row.id,
    canonicalId: row.canonical_id || row.id,
    canonical_id: row.canonical_id || row.id,
    name: row.name,
    ...(row.name_en ? { nameEn: row.name_en, name_en: row.name_en } : {}),
    ...(row.sku ? { sku: row.sku } : {}),
    barcode: row.barcode || '',
    category: row.category_name || row.category || 'general',
    categoryId: row.category || 'general',
    categoryName: row.category_name || row.category || 'عام',
    ...(row.category_name_fr ? { categoryNameFr: row.category_name_fr, category_name_fr: row.category_name_fr } : {}),
    ...(row.category_name_en ? { categoryNameEn: row.category_name_en, category_name_en: row.category_name_en } : {}),
    price: Number(row.price) || 0,
    stock: Number(row.stock) || 0,
    lowStockThreshold: Number(row.low_stock_threshold) || 5,
    low_stock_threshold: Number(row.low_stock_threshold) || 5,
    unitType: row.unit || 'piece',
    unit: row.unit || 'piece',
    ...(row.publish_slot != null ? { publishSlot: Number(row.publish_slot), publish_slot: Number(row.publish_slot) } : {}),
    soldCount: Number(row.sold_count) || 0,
    sold_count: Number(row.sold_count) || 0,
    isBestseller: Boolean(row.is_bestseller),
    is_bestseller: Boolean(row.is_bestseller),
    published: Boolean(row.is_published),
    is_published: Boolean(row.is_published),
    deleted: Boolean(row.deleted),
    imageUrl: primaryImg,
    image_url: primaryImg,
    image: primaryImg,
    images,
    ...(img2 ? { imageProduct: img2, image_2: img2 } : {}),
    ...(img3 ? { imageUsage: img3, image_3: img3 } : {}),
    ...(row.expiry_date ? { expiryDate: row.expiry_date, expiry_date: row.expiry_date } : {}),
    syncVersion: Number(row.sync_version) || 1,
    sync_version: Number(row.sync_version) || 1,
    updatedAt: Number(row.updated_at_ms) || Date.parse(row.updated_at) || 0,
    updated_at: row.updated_at,
    created_at: row.created_at
  };

  if (includeCost) {
    out.cost = Number(row.cost) || 0;
    out.costPrice = Number(row.cost) || 0;
  }

  return out;
}

async function ensureSchemaReady(db) {
  if (schemaEnsured) return;
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS kadi_products (
        id TEXT PRIMARY KEY,
        canonical_id TEXT NOT NULL DEFAULT '',
        name TEXT NOT NULL,
        name_en TEXT NOT NULL DEFAULT '',
        sku TEXT NOT NULL DEFAULT '',
        barcode TEXT NOT NULL DEFAULT '',
        price REAL NOT NULL DEFAULT 0,
        cost REAL NOT NULL DEFAULT 0,
        stock REAL NOT NULL DEFAULT 0,
        low_stock_threshold REAL NOT NULL DEFAULT 5,
        category TEXT NOT NULL DEFAULT 'general',
        category_name TEXT NOT NULL DEFAULT '',
        category_name_fr TEXT NOT NULL DEFAULT '',
        category_name_en TEXT NOT NULL DEFAULT '',
        unit TEXT NOT NULL DEFAULT 'piece',
        image_url TEXT NOT NULL DEFAULT '',
        image_2 TEXT NOT NULL DEFAULT '',
        image_3 TEXT NOT NULL DEFAULT '',
        publish_slot INTEGER,
        sold_count INTEGER NOT NULL DEFAULT 0,
        is_bestseller INTEGER NOT NULL DEFAULT 0,
        is_published INTEGER NOT NULL DEFAULT 0,
        deleted INTEGER NOT NULL DEFAULT 0,
        expiry_date TEXT,
        sync_version INTEGER NOT NULL DEFAULT 1,
        updated_at TEXT NOT NULL,
        updated_at_ms INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      )`
    )
    .run();
  schemaEnsured = true;
}

async function checkConflictAndDedupeCanonical(db, id, canonicalId, updatedAtMs, syncVersion) {
  const existing = await db
    .prepare(
      `SELECT id, canonical_id, updated_at_ms, sync_version
       FROM kadi_products
       WHERE id = ? OR (canonical_id != '' AND canonical_id = ?)`
    )
    .bind(id, canonicalId)
    .all();

  const rows = Array.isArray(existing?.results) ? existing.results : [];
  for (const row of rows) {
    const rowMs = Number(row.updated_at_ms) || 0;
    const rowVer = Number(row.sync_version) || 1;
    if (updatedAtMs < rowMs || (updatedAtMs === rowMs && syncVersion < rowVer)) {
      return { skipConflict: true, currentRow: row };
    }
    if (row.id !== id && canonicalId && row.canonical_id === canonicalId) {
      await db.prepare('DELETE FROM kadi_products WHERE id = ?').bind(row.id).run();
    }
  }
  const exactRow = rows.find((r) => r.id === id) || null;
  return { skipConflict: false, currentRow: exactRow };
}

async function upsertPublishProduct(db, item, cloudName) {
  const id = String(item?.id || '').trim();
  if (!id) return { status: 'ignored', reason: 'missing_id' };

  const updatedAtMs = toTimestampMs(item);
  const updatedAtIso = new Date(updatedAtMs).toISOString();
  const syncVersion = toSyncVersion(item);
  const canonicalId = toCanonicalId(item);

  const conflict = await checkConflictAndDedupeCanonical(
    db,
    id,
    canonicalId,
    updatedAtMs,
    syncVersion
  );
  if (conflict.skipConflict) {
    return { status: 'skipped_conflict', id };
  }

  const { slot1, slot2, slot3 } = normalizeImages(item, cloudName);
  const name = String(item.name || '').trim() || id;
  const nameEn = String(item.nameEn ?? item.name_en ?? '').trim();
  const sku = String(item.sku ?? '').trim();
  const barcode = String(item.barcode ?? '').trim();
  const price = toNonNegNumber(item.price, 0);
  const cost = toNonNegNumber(item.cost ?? item.costPrice, 0);
  const stock = toNonNegNumber(item.stock, 0);
  const lowStockThreshold = toNonNegNumber(item.low_stock_threshold ?? item.lowStockThreshold, 5);
  const category = String(item.categoryId ?? item.category_id ?? item.category ?? 'general').trim() || 'general';
  const categoryName = String(item.categoryName ?? item.category_name ?? item.category ?? '').trim();
  const categoryNameFr = String(item.categoryNameFr ?? item.category_name_fr ?? '').trim();
  const categoryNameEn = String(item.categoryNameEn ?? item.category_name_en ?? '').trim();
  const unit = String(item.unit ?? item.unitType ?? 'piece').trim() || 'piece';
  const slotNum = Number(item.publish_slot ?? item.publishSlot);
  const publishSlot = Number.isInteger(slotNum) && slotNum >= 1 ? slotNum : null;
  const soldCount = Math.max(0, Math.floor(Number(item.sold_count ?? item.soldCount) || 0));
  const isBestseller = toBoolInt(item.is_bestseller ?? item.isBestseller, 0);
  const isPublished =
    slot1 && item.published !== false && item.is_published !== false && item.is_published !== 0
      ? 1
      : 0;
  const deleted = toBoolInt(item.deleted, 0);
  const expiryDate = item.expiry_date ?? item.expiryDate ?? null;
  const createdAt = String(item.created_at || updatedAtIso);

  await db
    .prepare(
      `INSERT INTO kadi_products (
        id, canonical_id, name, name_en, sku, barcode,
        price, cost, stock, low_stock_threshold,
        category, category_name, category_name_fr, category_name_en,
        unit, image_url, image_2, image_3, publish_slot,
        sold_count, is_bestseller, is_published, deleted, expiry_date,
        sync_version, updated_at, updated_at_ms, created_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?
      )
      ON CONFLICT(id) DO UPDATE SET
        canonical_id = excluded.canonical_id,
        name = excluded.name,
        name_en = excluded.name_en,
        sku = excluded.sku,
        barcode = excluded.barcode,
        price = excluded.price,
        cost = excluded.cost,
        stock = excluded.stock,
        low_stock_threshold = excluded.low_stock_threshold,
        category = excluded.category,
        category_name = excluded.category_name,
        category_name_fr = excluded.category_name_fr,
        category_name_en = excluded.category_name_en,
        unit = excluded.unit,
        image_url = excluded.image_url,
        image_2 = excluded.image_2,
        image_3 = excluded.image_3,
        publish_slot = COALESCE(excluded.publish_slot, kadi_products.publish_slot),
        sold_count = excluded.sold_count,
        is_bestseller = excluded.is_bestseller,
        is_published = excluded.is_published,
        deleted = excluded.deleted,
        expiry_date = excluded.expiry_date,
        sync_version = excluded.sync_version,
        updated_at = excluded.updated_at,
        updated_at_ms = excluded.updated_at_ms
      WHERE
        excluded.updated_at_ms > kadi_products.updated_at_ms
        OR (excluded.updated_at_ms = kadi_products.updated_at_ms AND excluded.sync_version >= kadi_products.sync_version)`
    )
    .bind(
      id,
      canonicalId,
      name,
      nameEn,
      sku,
      barcode,
      price,
      cost,
      stock,
      lowStockThreshold,
      category,
      categoryName,
      categoryNameFr,
      categoryNameEn,
      unit,
      slot1,
      slot2,
      slot3,
      publishSlot,
      soldCount,
      isBestseller,
      isPublished,
      deleted,
      expiryDate ? String(expiryDate).trim() : null,
      syncVersion,
      updatedAtIso,
      updatedAtMs,
      createdAt
    )
    .run();

  return { status: 'published', id, syncVersion, updatedAtMs };
}

async function unpublishProduct(db, item, cloudName) {
  const id = String(item?.id || '').trim();
  if (!id) return { status: 'ignored', reason: 'missing_id' };

  const updatedAtMs = toTimestampMs(item);
  const updatedAtIso = new Date(updatedAtMs).toISOString();
  const syncVersion = toSyncVersion(item);
  const canonicalId = toCanonicalId(item);

  const conflict = await checkConflictAndDedupeCanonical(
    db,
    id,
    canonicalId,
    updatedAtMs,
    syncVersion
  );
  if (conflict.skipConflict) {
    return { status: 'skipped_conflict', id };
  }

  const shouldDelete =
    item?.deleted === true ||
    item?.deleted === 1 ||
    String(item?.action || '').trim().toLowerCase() === 'delete';

  if (conflict.currentRow) {
    await db
      .prepare(
        `UPDATE kadi_products
         SET is_published = 0,
             deleted = CASE WHEN ? = 1 THEN 1 ELSE deleted END,
             canonical_id = CASE WHEN ? != '' THEN ? ELSE canonical_id END,
             sync_version = ?,
             updated_at = ?,
             updated_at_ms = ?
         WHERE id = ?
           AND (updated_at_ms < ? OR (updated_at_ms = ? AND sync_version <= ?))`
      )
      .bind(
        shouldDelete ? 1 : 0,
        canonicalId,
        canonicalId,
        syncVersion,
        updatedAtIso,
        updatedAtMs,
        id,
        updatedAtMs,
        updatedAtMs,
        syncVersion
      )
      .run();
    return { status: shouldDelete ? 'deleted' : 'unpublished', id, syncVersion, updatedAtMs };
  }

  await upsertPublishProduct(
    db,
    {
      ...item,
      id,
      canonical_id: canonicalId,
      name: item.name || id,
      published: false,
      is_published: false,
      deleted: shouldDelete ? true : Boolean(item.deleted),
      updatedAt: updatedAtMs,
      syncVersion
    },
    cloudName
  );
  return { status: shouldDelete ? 'deleted' : 'unpublished', id, syncVersion, updatedAtMs };
}

async function updatePartialProduct(db, item, cloudName) {
  const id = String(item?.id || '').trim();
  if (!id) return { status: 'ignored', reason: 'missing_id' };

  const updatedAtMs = toTimestampMs(item);
  const updatedAtIso = new Date(updatedAtMs).toISOString();
  const syncVersion = toSyncVersion(item);
  const canonicalId = toCanonicalId(item);

  const conflict = await checkConflictAndDedupeCanonical(
    db,
    id,
    canonicalId,
    updatedAtMs,
    syncVersion
  );
  if (conflict.skipConflict) {
    return { status: 'skipped_conflict', id };
  }

  if (!conflict.currentRow) {
    return upsertPublishProduct(db, item, cloudName);
  }

  const sets = [
    'sync_version = ?',
    'updated_at = ?',
    'updated_at_ms = ?'
  ];
  const values = [syncVersion, updatedAtIso, updatedAtMs];

  if (canonicalId) {
    sets.push('canonical_id = ?');
    values.push(canonicalId);
  }
  if ('name' in item && item.name != null) {
    sets.push('name = ?');
    values.push(String(item.name).trim());
  }
  if ('nameEn' in item || 'name_en' in item) {
    sets.push('name_en = ?');
    values.push(String(item.nameEn ?? item.name_en ?? '').trim());
  }
  if ('sku' in item) {
    sets.push('sku = ?');
    values.push(String(item.sku ?? '').trim());
  }
  if ('barcode' in item) {
    sets.push('barcode = ?');
    values.push(String(item.barcode ?? '').trim());
  }
  if ('price' in item && item.price != null) {
    sets.push('price = ?');
    values.push(toNonNegNumber(item.price, 0));
  }
  if ('cost' in item || 'costPrice' in item) {
    sets.push('cost = ?');
    values.push(toNonNegNumber(item.cost ?? item.costPrice, 0));
  }
  if ('stock' in item && item.stock != null) {
    sets.push('stock = ?');
    values.push(toNonNegNumber(item.stock, 0));
  }
  if ('low_stock_threshold' in item || 'lowStockThreshold' in item) {
    sets.push('low_stock_threshold = ?');
    values.push(toNonNegNumber(item.low_stock_threshold ?? item.lowStockThreshold, 5));
  }
  if ('categoryId' in item || 'category_id' in item) {
    sets.push('category = ?');
    values.push(String(item.categoryId ?? item.category_id ?? 'general').trim() || 'general');
  }
  if ('categoryName' in item || 'category_name' in item || 'category' in item) {
    sets.push('category_name = ?');
    values.push(String(item.categoryName ?? item.category_name ?? item.category ?? '').trim());
  }
  if ('categoryNameFr' in item || 'category_name_fr' in item) {
    sets.push('category_name_fr = ?');
    values.push(String(item.categoryNameFr ?? item.category_name_fr ?? '').trim());
  }
  if ('categoryNameEn' in item || 'category_name_en' in item) {
    sets.push('category_name_en = ?');
    values.push(String(item.categoryNameEn ?? item.category_name_en ?? '').trim());
  }
  if ('unitType' in item || 'unit' in item) {
    sets.push('unit = ?');
    values.push(String(item.unit ?? item.unitType ?? 'piece').trim() || 'piece');
  }
  if ('publishSlot' in item || 'publish_slot' in item) {
    const sn = Number(item.publish_slot ?? item.publishSlot);
    if (Number.isInteger(sn) && sn >= 1) {
      sets.push('publish_slot = ?');
      values.push(sn);
    }
  }
  if ('soldCount' in item || 'sold_count' in item) {
    sets.push('sold_count = ?');
    values.push(Math.max(0, Math.floor(Number(item.sold_count ?? item.soldCount) || 0)));
  }
  if ('isBestseller' in item || 'is_bestseller' in item) {
    sets.push('is_bestseller = ?');
    values.push(toBoolInt(item.is_bestseller ?? item.isBestseller, 0));
  }
  if ('published' in item || 'is_published' in item) {
    sets.push('is_published = ?');
    values.push(toBoolInt(item.is_published ?? item.published, 1));
  }
  if ('deleted' in item) {
    sets.push('deleted = ?');
    values.push(toBoolInt(item.deleted, 0));
  }
  if ('expiryDate' in item || 'expiry_date' in item) {
    const exp = item.expiry_date ?? item.expiryDate;
    sets.push('expiry_date = ?');
    values.push(exp ? String(exp).trim() : null);
  }
  if ('image_url' in item || 'imageUrl' in item || 'image' in item || 'images' in item) {
    const img1 = sanitizeCloudImageUrl(item.image_url || item.imageUrl || item.image || (Array.isArray(item.images) ? item.images[0] : ''), cloudName);
    sets.push('image_url = ?');
    values.push(img1);
  }
  if ('image_2' in item || 'imageProduct' in item) {
    const img2 = sanitizeCloudImageUrl(item.image_2 || item.imageProduct, cloudName);
    sets.push('image_2 = ?');
    values.push(img2);
  }
  if ('image_3' in item || 'imageUsage' in item) {
    const img3 = sanitizeCloudImageUrl(item.image_3 || item.imageUsage, cloudName);
    sets.push('image_3 = ?');
    values.push(img3);
  }

  values.push(id, updatedAtMs, updatedAtMs, syncVersion);

  await db
    .prepare(
      `UPDATE kadi_products
       SET ${sets.join(', ')}
       WHERE id = ?
         AND (updated_at_ms < ? OR (updated_at_ms = ? AND sync_version <= ?))`
    )
    .bind(...values)
    .run();

  return { status: 'updated', id, syncVersion, updatedAtMs };
}

function stripSensitiveLegacyKvProduct(item, cloudName) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
  const clean = { ...item };
  delete clean.cost;
  delete clean.costPrice;
  delete clean.cost_price;
  const resolvedMain = sanitizeCloudImageUrl(clean.image_url || clean.imageUrl || clean.image, cloudName);
  if (resolvedMain) {
    clean.image_url = resolvedMain;
    clean.imageUrl = resolvedMain;
    clean.image = resolvedMain;
  } else {
    clean.image_url = '';
    clean.imageUrl = '';
    clean.image = '';
  }
  return clean;
}

async function readLegacyKvProducts(kv, cloudName) {
  if (!kv || typeof kv.get !== 'function') return [];
  try {
    let rawList = [];
    for (const candidateKey of ['products', 'catalog']) {
      const raw = await kv.get(candidateKey, 'json');
      const list = Array.isArray(raw)
        ? raw
        : raw && Array.isArray(raw.products)
        ? raw.products
        : raw && Array.isArray(raw.items)
        ? raw.items
        : null;
      if (list && list.length > 0) {
        rawList = list.map((item) => stripSensitiveLegacyKvProduct(item, cloudName)).filter(Boolean);
        break;
      }
    }
    if (rawList.length === 0 && typeof kv.list === 'function') {
      const listed = await kv.list({ limit: 500 });
      for (const entry of listed?.keys || []) {
        const val = await kv.get(entry.name, 'json');
        if (Array.isArray(val)) {
          for (const item of val) {
            const clean = stripSensitiveLegacyKvProduct(item, cloudName);
            if (clean) rawList.push(clean);
          }
        } else if (val && typeof val === 'object' && val.id) {
          const clean = stripSensitiveLegacyKvProduct(val, cloudName);
          if (clean) rawList.push(clean);
        }
      }
    }
    return sanitizeAndDedupProductImages(rawList, cloudName);
  } catch {
    // ignore KV read fallback errors
  }
  return [];
}

async function mirrorD1PublishedToKvSafely(db, kv, cloudName) {
  if (!kv || typeof kv.put !== 'function') return;
  try {
    const res = await db
      .prepare(
        `SELECT id, canonical_id, name, name_en, sku, barcode,
                price, stock, low_stock_threshold,
                category, category_name, category_name_fr, category_name_en,
                unit, image_url, image_2, image_3, publish_slot,
                sold_count, is_bestseller, is_published, deleted,
                expiry_date, sync_version, updated_at, updated_at_ms, created_at
         FROM kadi_products
         WHERE is_published = 1 AND deleted = 0
         ORDER BY updated_at_ms DESC`
      )
      .all();
    const rows = Array.isArray(res?.results) ? res.results : [];
    const mapped = rows.map((row) => mapD1RowToJson(row, false, cloudName));
    const payload = sanitizeAndDedupProductImages(mapped, cloudName);
    await kv.put('products', JSON.stringify(payload));
  } catch {
    // Preserve D1 success even if KV free-tier write limit is reached
  }
}

export async function handleWorkerRequest(request, env) {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method.toUpperCase();
  const cloudName = getWorkerCloudinaryCloudName(env);
  const explicitCloudNameConfigured = Boolean(
    String((env && (env.CLOUDINARY_CLOUD_NAME || env.VITE_CLOUDINARY_CLOUD_NAME)) || '').trim()
  );
  const supabaseCfg = getWorkerSupabaseConfig(env);
  const hasDb = Boolean(env && env.DB);
  const engineName = supabaseCfg
    ? hasDb
      ? 'supabase-live+d1-fallback'
      : 'supabase-live'
    : hasDb
    ? 'd1'
    : 'kv-legacy';

  if (method === 'GET' && path === '/health') {
    let totalCount = 0;
    let publishedCount = 0;
    if (hasDb) {
      try {
        await ensureSchemaReady(env.DB);
        const counts = await env.DB
          .prepare(
            `SELECT
               COUNT(*) AS totalCount,
               SUM(CASE WHEN is_published = 1 AND deleted = 0 THEN 1 ELSE 0 END) AS publishedCount
             FROM kadi_products`
          )
          .first();
        totalCount = Number(counts?.totalCount) || 0;
        publishedCount = Number(counts?.publishedCount) || 0;
      } catch {
        // Keep health endpoint healthy even if D1 counts fail
      }
    }
    return jsonResponse(
      {
        ok: true,
        worker: WORKER_NAME,
        version: WORKER_VERSION,
        engine: engineName,
        supabaseConfigured: Boolean(supabaseCfg),
        cloudinaryConfigured: explicitCloudNameConfigured || Boolean(cloudName),
        cloudinaryCloudName: cloudName,
        d1Bound: hasDb,
        kvPreserved: Boolean(env && env.PRODUITS),
        secretConfigured: Boolean(getExpectedSecret(env)),
        totalCount,
        publishedCount
      },
      200,
      { 'X-Worker-Engine': engineName }
    );
  }

  if (method === 'GET' && (path === '/' || path === '/products')) {
    const scopePos = url.searchParams.get('scope') === 'pos' || url.searchParams.get('all') === '1';

    if (scopePos) {
      if (!isAuthorized(request, env)) {
        return jsonResponse(
          { ok: false, worker: WORKER_NAME, version: WORKER_VERSION, error: 'Clé incorrecte' },
          403,
          { 'Cache-Control': 'no-store' }
        );
      }

      let d1Rows = [];
      if (hasDb) {
        await ensureSchemaReady(env.DB);
        const d1Res = await env.DB
          .prepare(
            `SELECT * FROM kadi_products
             WHERE deleted = 0
             ORDER BY updated_at_ms DESC`
          )
          .all();
        d1Rows = Array.isArray(d1Res?.results) ? d1Res.results : [];
      }

      if (supabaseCfg) {
        try {
          const livePos = await fetchPosProductsLiveFromSupabase(env, cloudName);
          if (livePos.ok && livePos.products.length > 0) {
            const d1CostById = new Map(
              d1Rows
                .filter((r) => r && r.id && Number(r.cost) > 0)
                .map((r) => [String(r.id).trim(), Number(r.cost)])
            );
            const enriched = livePos.products.map((p) => {
              if (Number(p.cost) > 0) return p;
              const d1Cost = d1CostById.get(p.id);
              return d1Cost ? { ...p, cost: d1Cost, costPrice: d1Cost } : p;
            });
            const dedupedPos = sanitizeAndDedupProductImages(enriched, cloudName);
            return jsonResponse(dedupedPos, 200, {
              'Cache-Control': 'private, no-store',
              'X-Data-Source': 'supabase-pos-live',
              'X-Worker-Engine': engineName,
              'X-Product-Count': String(dedupedPos.length)
            });
          }
        } catch (err) {
          console.warn(
            '[souk-publish] Supabase POS live read threw, falling back to D1:',
            err instanceof Error ? err.message : String(err)
          );
        }
      }

      if (hasDb) {
        const mappedPos = d1Rows.map((row) => mapD1RowToJson(row, true, cloudName));
        const dedupedD1Pos = sanitizeAndDedupProductImages(mappedPos, cloudName);
        return jsonResponse(dedupedD1Pos, 200, {
          'Cache-Control': 'private, no-store',
          'X-Data-Source': 'd1-pos',
          'X-Worker-Engine': engineName,
          'X-Product-Count': String(dedupedD1Pos.length)
        });
      }

      return jsonResponse([], 200, {
        'Cache-Control': 'private, no-store',
        'X-Worker-Engine': engineName
      });
    }

    if (supabaseCfg) {
      try {
        const liveRes = await fetchPublishedProductsLiveFromSupabase(env, cloudName);
        if (liveRes.ok) {
          return jsonResponse(liveRes.products, 200, {
            'Cache-Control': 'public, max-age=0, s-maxage=10, stale-while-revalidate=20',
            'X-Data-Source': 'supabase-live',
            'X-Worker-Engine': engineName,
            'X-Product-Count': String(liveRes.products.length)
          });
        }
      } catch (err) {
        console.warn(
          '[souk-publish] Supabase live read threw, falling back to D1:',
          err instanceof Error ? err.message : String(err)
        );
      }
    }

    if (!hasDb && env && env.PRODUITS) {
      const legacy = await readLegacyKvProducts(env.PRODUITS, cloudName);
      return jsonResponse(legacy, 200, {
        'X-Data-Source': 'kv-fallback',
        'X-Worker-Engine': engineName
      });
    }
  }

  if (!hasDb) {
    return jsonResponse(
      {
        ok: false,
        worker: WORKER_NAME,
        version: WORKER_VERSION,
        engine: engineName,
        error: 'Missing Cloudflare D1 binding `DB` on Worker souk-publish'
      },
      500,
      { 'X-Worker-Engine': engineName }
    );
  }

  const db = env.DB;
  await ensureSchemaReady(db);

  if (method === 'GET' && (path === '/' || path === '/products')) {
    const res = await db
      .prepare(
        `SELECT id, canonical_id, name, name_en, sku, barcode,
                price, stock, low_stock_threshold,
                category, category_name, category_name_fr, category_name_en,
                unit, image_url, image_2, image_3, publish_slot,
                sold_count, is_bestseller, is_published, deleted,
                expiry_date, sync_version, updated_at, updated_at_ms, created_at
         FROM kadi_products
         WHERE is_published = 1 AND deleted = 0
         ORDER BY updated_at_ms DESC`
      )
      .all();

    const rows = Array.isArray(res?.results) ? res.results : [];
    if (rows.length > 0) {
      const mapped = rows.map((row) => mapD1RowToJson(row, false, cloudName));
      const dedupedRows = sanitizeAndDedupProductImages(mapped, cloudName);
      return jsonResponse(
        dedupedRows,
        200,
        { 'X-Data-Source': 'd1-fallback', 'X-Worker-Engine': engineName }
      );
    }
    if (env.PRODUITS) {
      const legacy = await readLegacyKvProducts(env.PRODUITS, cloudName);
      if (legacy.length > 0) {
        return jsonResponse(legacy, 200, {
          'X-Data-Source': 'kv-fallback',
          'X-Worker-Engine': engineName
        });
      }
    }
    return jsonResponse([], 200, { 'X-Worker-Engine': engineName });
  }

  if (!isAuthorized(request, env)) {
    return jsonResponse({ ok: false, worker: WORKER_NAME, version: WORKER_VERSION, error: 'Clé incorrecte' }, 403);
  }

  let routeAction = null;
  let routeProductId = null;

  if (method === 'POST' && path === '/products/publish') {
    routeAction = 'publish';
  } else if (method === 'POST' && (path === '/products/unpublish' || path === '/products/hide')) {
    routeAction = 'unpublish';
  } else if (method === 'POST' && path === '/products/delete') {
    routeAction = 'delete';
  } else if (method === 'DELETE' && path.startsWith('/products/')) {
    routeAction = 'delete';
    routeProductId = decodeURIComponent(path.slice('/products/'.length));
  } else if (
    (method === 'POST' && path === '/products/update') ||
    (method === 'PATCH' && (path === '/products' || path === '/products/update' || path === '/'))
  ) {
    routeAction = 'update';
  } else if (method === 'PATCH' && path.startsWith('/products/')) {
    routeAction = 'update';
    routeProductId = decodeURIComponent(path.slice('/products/'.length));
  } else if (method !== 'POST' || path !== '/') {
    return jsonResponse({ ok: false, worker: WORKER_NAME, version: WORKER_VERSION, error: 'Route not found' }, 404);
  }

  let parsedBody = null;
  if (method === 'DELETE' && routeProductId) {
    try {
      const txt = await request.text();
      parsedBody = txt.trim() ? JSON.parse(txt) : { id: routeProductId, deleted: true, action: 'delete' };
    } catch {
      parsedBody = { id: routeProductId, deleted: true, action: 'delete' };
    }
  } else {
    try {
      parsedBody = await request.json();
    } catch {
      return jsonResponse({ ok: false, worker: WORKER_NAME, version: WORKER_VERSION, error: 'Invalid JSON body' }, 400);
    }
  }

  const rawItems = Array.isArray(parsedBody)
    ? parsedBody
    : parsedBody && Array.isArray(parsedBody.items)
    ? parsedBody.items
    : parsedBody && Array.isArray(parsedBody.products)
    ? parsedBody.products
    : parsedBody && typeof parsedBody === 'object'
    ? [parsedBody]
    : [];

  if (rawItems.length === 0) {
    return jsonResponse({ ok: false, worker: WORKER_NAME, version: WORKER_VERSION, error: 'Empty payload' }, 400);
  }

  // Sanitize and dedup incoming publish/update batch items to prevent shared or slot images
  const sanitizedBatchItems = sanitizeAndDedupProductImages(rawItems, cloudName);

  const results = [];
  for (const rawItem of sanitizedBatchItems) {
    if (!rawItem || typeof rawItem !== 'object') continue;
    const item = routeProductId && !rawItem.id ? { ...rawItem, id: routeProductId } : rawItem;
    const action = resolveAction(item, routeAction);
    if (action === 'delete') {
      results.push(await unpublishProduct(db, { ...item, deleted: true, action: 'delete' }, cloudName));
    } else if (action === 'unpublish') {
      results.push(await unpublishProduct(db, item, cloudName));
    } else if (action === 'update') {
      results.push(await updatePartialProduct(db, item, cloudName));
    } else {
      results.push(await upsertPublishProduct(db, item, cloudName));
    }
  }

  if (env.PRODUITS) {
    await mirrorD1PublishedToKvSafely(db, env.PRODUITS, cloudName);
  }

  const skippedCount = results.filter((r) => r.status === 'skipped_conflict').length;
  return jsonResponse(
    {
      ok: true,
      worker: WORKER_NAME,
      version: WORKER_VERSION,
      engine: 'd1',
      kvPreserved: Boolean(env.PRODUITS),
      processedCount: results.length,
      skippedConflictCount: skippedCount,
      results
    },
    200,
    { 'X-Worker-Engine': engineName }
  );
}

export function resetWorkerSchemaCacheForTests() {
  schemaEnsured = false;
}

export default {
  async fetch(request, env) {
    try {
      return await handleWorkerRequest(request, env);
    } catch (err) {
      return jsonResponse(
        { ok: false, error: err instanceof Error ? err.message : 'Worker internal error' },
        500
      );
    }
  }
};
