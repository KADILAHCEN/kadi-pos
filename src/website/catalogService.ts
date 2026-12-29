import { StorefrontCatalog, StorefrontCategory, StorefrontProduct } from './types';
import { Product } from '../types';
import { initialCategories } from '../data/initialData';
import { uploadProductImageToCloudinary } from '../utils/cloudinaryUpload';
import {
  fetchBestsellerProductsFromSupabase,
  fetchCategoriesFromSupabase,
  fetchProductsPageFromSupabase,
  fetchPublishedProductsFromSupabase,
  fetchStoreSettingsFromSupabase,
  invalidateSupabaseProductsCache,
  logMissingItemSearchToSupabase,
  pushSingleProductToSupabase,
  unpublishSingleProductInSupabase,
  SUPABASE_PRODUCTS_CACHE_TTL_MS,
  SUPABASE_PRODUCTS_PAGE_SIZE
} from '../utils/supabaseSync';
import {
  filterAndSortBestsellers,
  getProductSoldCount,
  isProductManualBestseller
} from '../utils/bestsellers';
import {
  BUILTIN_CATEGORY_FALLBACKS,
  isCategoryIdPlaceholder,
  resolveCategoryNames
} from '../utils/categoryNames';
import { CLOUDFLARE_PUBLISH_WORKER_URL } from '../utils/cloudflarePublish';
import { isCloudflareEnabled, recordCloudflareOperation } from '../utils/cloudflareSyncControl';
import {
  deduplicateProductsByCanonicalIdentity,
  resolveCanonicalProductId,
  resolveProductSyncVersion
} from '../utils/productSyncMetadata';
import { resolveCloudinaryImageUrl } from '../utils/productImages';

export const PUBLIC_CATALOG_STORE_ID = 'storefront';
export const DEFAULT_PUBLIC_CATALOG_ID = 'storefront';
export const LEGACY_PUBLIC_CATALOG_ID = 'main';
export const DEFAULT_PUBLIC_CATALOG_ID_EXPORT = DEFAULT_PUBLIC_CATALOG_ID;
export const WEBSITE_CATALOG_CACHE_KEY = 'kadi_website_last_catalog_v1';
export const CLOUDFLARE_WORKER_CATALOG_CACHE_KEY = 'kadi_cloudflare_worker_catalog_cache_v1';
export const WEBSITE_CATALOG_TTL_MS = SUPABASE_PRODUCTS_CACHE_TTL_MS;
export const CLOUDFLARE_WORKER_CACHE_TTL_MS = WEBSITE_CATALOG_TTL_MS;
export const WEBSITE_PAGE_SIZE = SUPABASE_PRODUCTS_PAGE_SIZE;
const CLOUDFLARE_WORKER_READ_TIMEOUT_MS = 6_000;

let inFlightWorkerCatalogPromise: Promise<WorkerCatalogResult> | null = null;

interface WorkerCatalogResult {
  ok: boolean;
  products: StorefrontProduct[];
  categories?: StorefrontCategory[];
  storeName?: string;
  storeAddress?: string;
  storePhone?: string;
  storeImage?: string;
  cover_image_url?: string;
  logo_url?: string;
  currency?: string;
  fetchedAt?: number;
  fromCache?: boolean;
  error?: string;
}

export function invalidateCloudflareWorkerCatalogCache(): void {
  inFlightWorkerCatalogPromise = null;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(CLOUDFLARE_WORKER_CATALOG_CACHE_KEY);
    } else if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(CLOUDFLARE_WORKER_CATALOG_CACHE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function buildCategoryLookupMap(): Map<string, StorefrontCategory> {
  const map = new Map<string, StorefrontCategory>();
  for (const c of initialCategories) {
    if (c.id && c.id !== 'cat-all') {
      map.set(c.id, {
        id: c.id,
        name: c.name,
        ...(c.nameEn ? { nameFr: c.nameEn, nameEn: c.nameEn } : {}),
        ...(c.color ? { color: c.color } : {})
      });
    }
  }
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem('kadi_pos_categories_v3');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const c of parsed) {
            if (c && typeof c.id === 'string' && c.id !== 'cat-all' && typeof c.name === 'string' && c.name.trim()) {
              const nameFr =
                typeof c.nameFr === 'string' && c.nameFr.trim()
                  ? c.nameFr.trim()
                  : typeof c.nameEn === 'string' && c.nameEn.trim()
                  ? c.nameEn.trim()
                  : undefined;
              const catImg =
                typeof c.image === 'string' && c.image.trim()
                  ? c.image.trim()
                  : typeof c.image_url === 'string' && c.image_url.trim()
                  ? c.image_url.trim()
                  : undefined;
              map.set(c.id, {
                id: c.id,
                name: c.name.trim(),
                ...(nameFr ? { nameFr, nameEn: nameFr } : {}),
                ...(typeof c.color === 'string' && c.color.trim() ? { color: c.color.trim() } : {}),
                ...(catImg ? { image: catImg, image_url: catImg } : {})
              });
            }
          }
        }
      }
    } catch {
      // ignore storage read errors
    }
  }
  return map;
}

function resolveCategoryEntry(
  rawCategoryId: string | undefined,
  lookup: Map<string, StorefrontCategory>,
  explicitName?: string | null,
  explicitNameFr?: string | null,
  explicitNameEn?: string | null
): StorefrontCategory {
  const cid = String(rawCategoryId || 'general').trim() || 'general';
  const known = lookup.get(cid);
  const resolved = resolveCategoryNames({
    categoryId: cid,
    categories: known ? [known] : Array.from(lookup.values()),
    explicitName,
    explicitNameFr,
    explicitNameEn
  });
  const builtin = BUILTIN_CATEGORY_FALLBACKS[cid.toLowerCase()];

  const knownImg = known?.image || known?.image_url;
  return {
    id: resolved.categoryId,
    name: resolved.categoryName,
    nameFr: resolved.categoryNameFr,
    nameEn: resolved.categoryNameEn,
    ...(known?.color || builtin?.color ? { color: known?.color || builtin?.color } : {}),
    ...(knownImg ? { image: knownImg, image_url: knownImg } : {})
  };
}

export function resolveCategoryLabelFallback(
  categoryId: string | undefined,
  categories: Array<{ id: string; name: string; nameEn?: string; nameFr?: string }>,
  isAr = true
): string {
  const resolved = resolveCategoryNames({
    categoryId,
    categories
  });
  return isAr ? resolved.categoryName : resolved.categoryNameFr || resolved.categoryName;
}

export function isWeightedUnit(unit?: string): boolean {
  return unit === 'kg' || unit === 'gram' || unit === 'liter';
}

function stripCostFieldsFromStorefrontList<T extends Record<string, any>>(items: T[]): T[] {
  return items.map((item) => {
    if (!item || typeof item !== 'object') return item;
    if (!('cost' in item) && !('costPrice' in item) && !('cost_price' in item)) return item;
    const copy = { ...item };
    delete copy.cost;
    delete copy.costPrice;
    delete copy.cost_price;
    return copy;
  });
}

export function loadSavedWebsiteCatalog(catalogId = DEFAULT_PUBLIC_CATALOG_ID): StorefrontCatalog | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(WEBSITE_CATALOG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StorefrontCatalog;
    if (!parsed || !Array.isArray(parsed.products) || parsed.products.length === 0) return null;
    return {
      ...parsed,
      products: stripCostFieldsFromStorefrontList(parsed.products),
      catalogId: catalogId || parsed.catalogId || DEFAULT_PUBLIC_CATALOG_ID,
      categories: Array.isArray(parsed.categories) ? parsed.categories : []
    };
  } catch {
    return null;
  }
}

export function isSavedWebsiteCatalogFresh(
  catalog: StorefrontCatalog | null | undefined,
  ttlMs = WEBSITE_CATALOG_TTL_MS
): boolean {
  if (!catalog || !Array.isArray(catalog.products) || catalog.products.length === 0) {
    return false;
  }
  const ts = typeof catalog.sourceLastUpdated === 'number' ? catalog.sourceLastUpdated : 0;
  if (!ts) return false;
  return Date.now() - ts < ttlMs;
}

export function saveWebsiteCatalogSnapshot(catalog: StorefrontCatalog): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      WEBSITE_CATALOG_CACHE_KEY,
      JSON.stringify({
        ...catalog,
        products: stripCostFieldsFromStorefrontList(catalog.products || []),
        sourceLastUpdated: catalog.sourceLastUpdated || Date.now()
      })
    );
  } catch {
    // ignore storage quota errors
  }
}

const CURRENCY_LABELS: Record<string, string> = {
  MAD: 'د.م',
  SAR: 'ر.س',
  AED: 'د.إ',
  KWD: 'د.ك',
  USD: '$',
  EUR: '€'
};

export function resolveCurrencyLabel(rawCurrency?: string): string {
  const code = (rawCurrency || '').trim().toUpperCase();
  if (!code) return 'د.م';
  return CURRENCY_LABELS[code] || rawCurrency!.trim().slice(0, 16);
}

export function formatUnitLabel(unit?: string, isAr = true): string {
  switch (unit) {
    case 'kg':
      return isAr ? 'كغ' : 'kg';
    case 'gram':
      return isAr ? 'غ' : 'g';
    case 'liter':
      return isAr ? 'لتر' : 'L';
    case 'box':
      return isAr ? 'كرتون' : 'Box';
    case 'piece':
    default:
      return isAr ? 'حبة' : 'Unit';
  }
}

export function isValidFirestoreId(id: string): boolean {
  return /^[a-zA-Z0-9_\-]{1,128}$/.test((id || '').trim());
}

export function normalizePublicCatalogId(catalogId?: string | null): string {
  const trimmed = (catalogId || '').trim();
  if (!trimmed || trimmed === LEGACY_PUBLIC_CATALOG_ID || !isValidFirestoreId(trimmed)) {
    return DEFAULT_PUBLIC_CATALOG_ID;
  }
  return trimmed;
}

export function normalizePublicProductId(productId: string): string {
  const cleaned = (productId || '').trim().replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  return cleaned || `prod_${Date.now()}`;
}

export function docToStorefrontProduct(id: string, data: Record<string, any> | undefined | null): StorefrontProduct {
  const safeData = data || {};
  const imgUrl = [safeData.imageUrl, safeData.image_url, safeData.image]
    .map((u) => (typeof u === 'string' ? resolveCloudinaryImageUrl(u) : ''))
    .find(Boolean) || '';
  const imgProduct = [safeData.imageProduct, safeData.image_2]
    .map((u) => (typeof u === 'string' ? resolveCloudinaryImageUrl(u) : ''))
    .find(Boolean) || '';
  const imgUsage = [safeData.imageUsage, safeData.image_3]
    .map((u) => (typeof u === 'string' ? resolveCloudinaryImageUrl(u) : ''))
    .find(Boolean) || '';

  const rawCategoryId = String(safeData.categoryId || safeData.category_id || safeData.category || 'general').trim();
  const resolvedCat = resolveCategoryNames({
    categoryId: rawCategoryId,
    explicitName: safeData.categoryName ?? safeData.category_name,
    explicitNameFr: safeData.categoryNameFr ?? safeData.category_name_fr,
    explicitNameEn: safeData.categoryNameEn ?? safeData.category_name_en
  });

  const canonicalId = resolveCanonicalProductId({
    id,
    canonicalId: typeof safeData.canonicalId === 'string' ? safeData.canonicalId : undefined,
    canonical_id: typeof safeData.canonical_id === 'string' ? safeData.canonical_id : undefined
  });
  const syncVersion = resolveProductSyncVersion(safeData);

  return {
    id,
    canonicalId,
    syncVersion,
    name: String(safeData.name ?? '').trim(),
    ...(safeData.nameEn ? { nameEn: String(safeData.nameEn).trim() } : {}),
    ...(safeData.barcode ? { barcode: String(safeData.barcode).trim() } : {}),
    categoryId: resolvedCat.categoryId,
    categoryName: resolvedCat.categoryName,
    categoryNameFr: resolvedCat.categoryNameFr,
    categoryNameEn: resolvedCat.categoryNameEn,
    price: safeData.price != null && Number.isFinite(Number(safeData.price)) ? Number(safeData.price) : 0,
    stock: safeData.stock != null && Number.isFinite(Number(safeData.stock)) ? Math.max(0, Number(safeData.stock)) : 0,
    unitType: safeData.unitType || safeData.unit || 'piece',
    published: true,
    ...(imgUrl ? { imageUrl: imgUrl, image_url: imgUrl, image: imgUrl } : {}),
    ...(imgProduct ? { imageProduct: imgProduct, image_2: imgProduct } : {}),
    ...(imgUsage ? { imageUsage: imgUsage, image_3: imgUsage } : {}),
    ...(Array.isArray(safeData.additionalImages) && safeData.additionalImages.length > 0
      ? { additionalImages: safeData.additionalImages.filter((u: unknown): u is string => typeof u === 'string' && Boolean(u.trim())) }
      : {}),
    ...(safeData.color ? { color: String(safeData.color).trim() } : {}),
    ...(Array.isArray(safeData.variants) ? { variants: safeData.variants } : {}),
    soldCount: getProductSoldCount(safeData),
    sold_count: getProductSoldCount(safeData),
    isBestseller: isProductManualBestseller(safeData),
    is_bestseller: isProductManualBestseller(safeData),
    updatedAt:
      safeData.updatedAt?.toMillis?.() ||
      (typeof safeData.updatedAt === 'number'
        ? safeData.updatedAt
        : typeof safeData.updated_at === 'string' && Number.isFinite(Date.parse(safeData.updated_at))
        ? Date.parse(safeData.updated_at)
        : Date.now())
  };
}

function posProductToStorefrontProduct(
  p: Product,
  categoryLookup: Map<string, StorefrontCategory> = buildCategoryLookupMap()
): StorefrontProduct {
  const imgUrl = [p.image_url, p.imageUrl, p.image]
    .map((u) => (typeof u === 'string' ? resolveCloudinaryImageUrl(u) : ''))
    .find(Boolean) || '';
  const imgProduct = resolveCloudinaryImageUrl(p.imageProduct || p.image_2);
  const imgUsage = resolveCloudinaryImageUrl(p.imageUsage || p.image_3);
  const extraProd = p as Product & {
    categoryName?: string;
    categoryNameFr?: string;
    categoryNameEn?: string;
    category_name?: string;
    category_name_fr?: string;
    category_name_en?: string;
    category?: string;
  };
  const catEntry = resolveCategoryEntry(
    p.categoryId || extraProd.category,
    categoryLookup,
    extraProd.categoryName ?? extraProd.category_name,
    extraProd.categoryNameFr ?? extraProd.category_name_fr,
    extraProd.categoryNameEn ?? extraProd.category_name_en
  );

  const canonicalId = resolveCanonicalProductId(p);
  const syncVersion = resolveProductSyncVersion(p);

  return {
    id: p.id,
    canonicalId,
    syncVersion,
    name: String(p.name ?? '').trim(),
    ...(p.nameEn ? { nameEn: String(p.nameEn).trim() } : {}),
    ...(p.barcode ? { barcode: String(p.barcode).trim() } : {}),
    categoryId: catEntry.id,
    categoryName: catEntry.name,
    ...(catEntry.nameFr ? { categoryNameFr: catEntry.nameFr } : {}),
    ...(catEntry.nameEn ? { categoryNameEn: catEntry.nameEn } : {}),
    price: Number.isFinite(Number(p.price)) ? Number(p.price) : 0,
    stock: Number.isFinite(Number(p.stock)) ? Math.max(0, Number(p.stock)) : 0,
    unitType: p.unitType || 'piece',
    published: true,
    ...(imgUrl ? { imageUrl: imgUrl, image_url: imgUrl, image: imgUrl } : {}),
    ...(imgProduct ? { imageProduct: imgProduct, image_2: imgProduct } : {}),
    ...(imgUsage ? { imageUsage: imgUsage, image_3: imgUsage } : {}),
    ...(Array.isArray(p.additionalImages) && p.additionalImages.length > 0
      ? { additionalImages: p.additionalImages.filter((u): u is string => typeof u === 'string' && Boolean(u.trim())) }
      : {}),
    ...(p.color ? { color: String(p.color).trim() } : {}),
    ...(Array.isArray(p.variants) ? { variants: p.variants } : {}),
    soldCount: getProductSoldCount(p),
    sold_count: getProductSoldCount(p),
    isBestseller: isProductManualBestseller(p),
    is_bestseller: isProductManualBestseller(p),
    updatedAt: typeof p.updatedAt === 'number' ? p.updatedAt : Date.now()
  };
}

interface CloudflareWorkerCachePayload {
  fetchedAt: number;
  products: StorefrontProduct[];
  categories?: StorefrontCategory[];
  storeName?: string;
  storeAddress?: string;
  storePhone?: string;
  storeImage?: string;
  cover_image_url?: string;
  logo_url?: string;
  currency?: string;
}

function getCachedCloudflareWorkerCatalog(): CloudflareWorkerCachePayload | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(CLOUDFLARE_WORKER_CATALOG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CloudflareWorkerCachePayload> | null;
    if (!parsed || !Array.isArray(parsed.products) || typeof parsed.fetchedAt !== 'number') {
      return null;
    }
    if (Date.now() - parsed.fetchedAt >= CLOUDFLARE_WORKER_CACHE_TTL_MS) return null;
    if (parsed.products.length === 0) return null;
    return {
      ...(parsed as CloudflareWorkerCachePayload),
      products: stripCostFieldsFromStorefrontList(parsed.products)
    };
  } catch {
    return null;
  }
}

function saveCachedCloudflareWorkerCatalog(payload: CloudflareWorkerCachePayload): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(
      CLOUDFLARE_WORKER_CATALOG_CACHE_KEY,
      JSON.stringify({
        ...payload,
        products: stripCostFieldsFromStorefrontList(payload.products || [])
      })
    );
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Primary Storefront Reader: reads published products directly from Cloudflare Worker (edge KV).
 * Falls back cleanly to Supabase if Cloudflare is disabled (OFF), times out, fails, or returns 0 products.
 */
export async function fetchWebsiteCatalogFromCloudflareWorker(options?: {
  forceRefresh?: boolean;
  timeoutMs?: number;
}): Promise<WorkerCatalogResult> {
  if (!isCloudflareEnabled()) {
    return { ok: false, products: [], error: 'Cloudflare disabled (OFF)' };
  }

  const bypassCache = Boolean(options?.forceRefresh);
  if (!bypassCache) {
    const cached = getCachedCloudflareWorkerCatalog();
    if (cached && cached.products.length > 0) {
      return { ok: true, ...cached, fromCache: true };
    }
    if (inFlightWorkerCatalogPromise) {
      return inFlightWorkerCatalogPromise;
    }
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, products: [], error: 'Offline' };
  }

  const run = async (): Promise<WorkerCatalogResult> => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer =
      controller &&
      setTimeout(() => {
        controller.abort();
      }, options?.timeoutMs ?? CLOUDFLARE_WORKER_READ_TIMEOUT_MS);

    try {
      const res = await fetch(CLOUDFLARE_PUBLISH_WORKER_URL, {
        method: 'GET',
        ...(bypassCache ? { cache: 'no-store' as RequestCache } : {}),
        ...(controller ? { signal: controller.signal } : {})
      });
    if (!res.ok) {
      const errText = `HTTP ${res.status}`;
      recordCloudflareOperation({ type: 'read', bytes: 256, readCount: 1, error: errText });
      return { ok: false, products: [], error: errText };
    }

    const rawText = await res.text();
    const byteLen =
      typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(rawText).length : rawText.length;

    let parsed: unknown;
    try {
      parsed = rawText ? JSON.parse(rawText) : [];
    } catch {
      recordCloudflareOperation({
        type: 'read',
        bytes: byteLen,
        readCount: 1,
        error: 'Invalid Worker JSON'
      });
      return { ok: false, products: [], error: 'Invalid Worker JSON' };
    }

    const rawObj =
      parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : null;
    const rawList: unknown[] = Array.isArray(parsed)
      ? parsed
      : rawObj && Array.isArray(rawObj.products)
      ? rawObj.products
      : rawObj && Array.isArray(rawObj.items)
      ? rawObj.items
      : rawObj &&
        rawObj.catalog &&
        typeof rawObj.catalog === 'object' &&
        Array.isArray((rawObj.catalog as Record<string, unknown>).products)
      ? ((rawObj.catalog as Record<string, unknown>).products as unknown[])
      : [];

    const normalized: StorefrontProduct[] = [];
    for (const item of rawList) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const id = String(rec.id ?? '').trim();
      const name = String(rec.name ?? '').trim();
      if (!id || !name) continue;
      if (rec.deleted === true) continue;
      if (rec.is_published === false || rec.published === false) continue;
      if (rec.price == null || !Number.isFinite(Number(rec.price))) continue;
      normalized.push(docToStorefrontProduct(id, rec));
    }

    const deduped = deduplicateProductsByCanonicalIdentity(normalized);
    const missingImgItems = deduped.filter((p) => !resolveCloudinaryImageUrl(p.image_url || p.imageUrl || p.image));
    if (missingImgItems.length > 0) {
      console.warn(
        '[CloudflareWorker] Products missing valid Cloudinary image_url (showing no-image):',
        { count: missingImgItems.length, names: missingImgItems.map((p) => p.name) }
      );
    }
    recordCloudflareOperation({
      type: 'read',
      bytes: byteLen,
      readCount: Math.max(1, deduped.length),
      error: null
    });

    if (deduped.length === 0) {
      return { ok: false, products: [], error: 'Empty Worker catalog' };
    }

    const headerSource =
      rawObj?.catalog && typeof rawObj.catalog === 'object'
        ? (rawObj.catalog as Record<string, unknown>)
        : rawObj;

    const workerCategories = Array.isArray(headerSource?.categories)
      ? (headerSource.categories as StorefrontCategory[]).filter(
          (c) => c && typeof c.id === 'string' && typeof c.name === 'string'
        )
      : undefined;

    const cachedPayload: CloudflareWorkerCachePayload = {
      fetchedAt: Date.now(),
      products: deduped,
      ...(workerCategories ? { categories: workerCategories } : {}),
      ...(typeof headerSource?.storeName === 'string' ? { storeName: headerSource.storeName } : {}),
      ...(typeof headerSource?.storeAddress === 'string'
        ? { storeAddress: headerSource.storeAddress }
        : {}),
      ...(typeof headerSource?.storePhone === 'string' ? { storePhone: headerSource.storePhone } : {}),
      ...(typeof headerSource?.storeImage === 'string' ? { storeImage: headerSource.storeImage } : {}),
      ...(typeof headerSource?.cover_image_url === 'string'
        ? { cover_image_url: headerSource.cover_image_url }
        : {}),
      ...(typeof headerSource?.logo_url === 'string' ? { logo_url: headerSource.logo_url } : {}),
      ...(typeof headerSource?.currency === 'string' ? { currency: headerSource.currency } : {})
    };
    saveCachedCloudflareWorkerCatalog(cachedPayload);

    return { ok: true, ...cachedPayload, fromCache: false };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Worker fetch error';
      recordCloudflareOperation({ type: 'read', bytes: 256, readCount: 1, error: msg });
      return { ok: false, products: [], error: msg };
    } finally {
      if (timer) clearTimeout(timer);
      if (inFlightWorkerCatalogPromise === promise) {
        inFlightWorkerCatalogPromise = null;
      }
    }
  };

  const promise = run();
  if (!bypassCache) {
    inFlightWorkerCatalogPromise = promise;
  }
  return promise;
}

/**
 * Fetch all published products: Cloudflare Worker FIRST, automatic fallback to Supabase `kadi_products`.
 * Kept function name for backward compatibility with existing imports.
 */
export async function fetchPublishedProductsFromFirestore(
  _catalogId = DEFAULT_PUBLIC_CATALOG_ID
): Promise<StorefrontProduct[]> {
  try {
    const workerRes = await fetchWebsiteCatalogFromCloudflareWorker();
    if (workerRes.ok && workerRes.products.length > 0) {
      return workerRes.products;
    }

    const res = await fetchPublishedProductsFromSupabase();
    if (!res.success) {
      console.error('Error fetching published products from Supabase kadi_products:', res.error);
      return [];
    }
    const catLookup = buildCategoryLookupMap();
    return deduplicateProductsByCanonicalIdentity(
      res.products
        .filter((p) => p && p.price != null)
        .map((p) => posProductToStorefrontProduct(p, catLookup))
    );
  } catch (err) {
    console.error('Error fetching published products:', err);
    return [];
  }
}

/**
 * Fetch bestseller products: checks Cloudflare Worker first (if items carry bestseller/sold flags),
 * and falls back cleanly to Supabase `kadi_products`.
 */
export async function fetchBestsellerProductsForWebsite(options?: {
  forceRefresh?: boolean;
}): Promise<StorefrontProduct[]> {
  try {
    const workerRes = await fetchWebsiteCatalogFromCloudflareWorker({
      forceRefresh: false
    });
    if (workerRes.ok && workerRes.products.length > 0) {
      const workerBestsellers = filterAndSortBestsellers(workerRes.products);
      if (workerBestsellers.length > 0) {
        return workerBestsellers;
      }
    }

    const res = await fetchBestsellerProductsFromSupabase({
      forceRefresh: options?.forceRefresh
    });
    if (!res.success) {
      return [];
    }
    const catLookup = buildCategoryLookupMap();
    return filterAndSortBestsellers(
      res.products
        .filter((p) => p && p.price != null)
        .map((p) => posProductToStorefrontProduct(p, catLookup))
    );
  } catch (err) {
    console.error('Error fetching bestseller products:', err);
    return [];
  }
}

/**
 * Paginated fetch (20 products at a time) for the static storefront website:
 * Reads from Cloudflare Worker FIRST, falling back automatically to Supabase if Worker fails/is unavailable.
 */
export async function fetchPublishedWebsitePage(options?: {
  catalogId?: string;
  page?: number;
  pageSize?: number;
  forceRefresh?: boolean;
}): Promise<{
  catalog: StorefrontCatalog | null;
  products: StorefrontProduct[];
  hasMore: boolean;
  page: number;
  fromCache?: boolean;
  source?: 'cloudflare' | 'supabase';
}> {
  const catalogId = options?.catalogId || DEFAULT_PUBLIC_CATALOG_ID;
  const page = Math.max(0, Math.floor(options?.page ?? 0));
  const pageSize = Math.min(WEBSITE_PAGE_SIZE, Math.max(1, Math.floor(options?.pageSize ?? WEBSITE_PAGE_SIZE)));

  try {
    // 1. Primary source: Cloudflare Worker edge KV
    const workerRes = await fetchWebsiteCatalogFromCloudflareWorker({
      forceRefresh: options?.forceRefresh
    });

    if (workerRes.ok && workerRes.products.length > 0) {
      let hydratedWorkerProducts = workerRes.products;
      const hasMissingWorkerImage = hydratedWorkerProducts.some(
        (p) => !resolveCloudinaryImageUrl(p.image_url || p.imageUrl || p.image)
      );
      if (hasMissingWorkerImage) {
        // Use 10-min cached Supabase published read (never bypass cache blindly here)
        const supaFallback = await fetchPublishedProductsFromSupabase({
          forceRefresh: false
        }).catch(() => null);
        if (supaFallback?.success && supaFallback.products.length > 0) {
          const imgById = new Map<string, string>();
          for (const sp of supaFallback.products) {
            const supaImg = resolveCloudinaryImageUrl(sp.image_url || sp.imageUrl || sp.image);
            if (supaImg) imgById.set(sp.id, supaImg);
          }
          hydratedWorkerProducts = hydratedWorkerProducts.map((wp) => {
            const existing = resolveCloudinaryImageUrl(wp.image_url || wp.imageUrl || wp.image);
            if (existing) return wp;
            const rescued = imgById.get(wp.id);
            if (!rescued) return wp;
            return { ...wp, image_url: rescued, imageUrl: rescued, image: rescued };
          });
        }
      }

      const startIdx = page * pageSize;
      const endIdx = startIdx + pageSize;
      const pageProducts = hydratedWorkerProducts.slice(startIdx, endIdx);
      const hasMore = endIdx < hydratedWorkerProducts.length;

      let catalog: StorefrontCatalog | null = null;
      if (page === 0) {
        const catLookup = buildCategoryLookupMap();
        for (const wc of workerRes.categories || []) {
          if (wc?.id && wc.id !== 'cat-all') catLookup.set(wc.id, wc);
        }
        const usedCategoriesMap = new Map<string, StorefrontCategory>();
        for (const prod of workerRes.products) {
          const resolvedCat = resolveCategoryEntry(
            prod.categoryId,
            catLookup,
            prod.categoryName,
            prod.categoryNameFr,
            prod.categoryNameEn
          );
          if (!usedCategoriesMap.has(resolvedCat.id)) {
            usedCategoriesMap.set(resolvedCat.id, resolvedCat);
          }
        }

        // Always read lightweight 1-row store profile so live whatsapp_catalog_phone stays synced without redeploying
        let st: {
          store_name?: string;
          address?: string;
          phone?: string;
          whatsapp_catalog_phone?: string;
          cover_image_url?: string;
          logo_url?: string;
        } | null = null;
        const settingsRes = await fetchStoreSettingsFromSupabase({ forceRefresh: options?.forceRefresh }).catch(
          () => null
        );
        st = settingsRes && settingsRes.success && settingsRes.settings ? settingsRes.settings : null;

        catalog = {
          catalogId,
          storeName: workerRes.storeName || st?.store_name || 'متجر Kadi POS',
          storeAddress: workerRes.storeAddress || st?.address || '',
          storePhone: workerRes.storePhone || st?.phone || '',
          whatsappCatalogPhone: st?.whatsapp_catalog_phone || '',
          cover_image_url: workerRes.cover_image_url || st?.cover_image_url || '',
          logo_url: workerRes.logo_url || st?.logo_url || '',
          storeImage:
            workerRes.storeImage ||
            workerRes.cover_image_url ||
            workerRes.logo_url ||
            st?.cover_image_url ||
            st?.logo_url ||
            '',
          currency: resolveCurrencyLabel(workerRes.currency),
          categories: Array.from(usedCategoriesMap.values()),
          products: pageProducts,
          sourceDocId: 'cloudflare:worker',
          sourceLastUpdated: workerRes.fetchedAt || Date.now(),
          isPublished: true
        };
      }

      return {
        catalog,
        products: pageProducts,
        hasMore,
        page,
        fromCache: workerRes.fromCache,
        source: 'cloudflare'
      };
    }

    // 2. Automatic Fallback: Supabase `kadi_products` (`is_published = true`)
    const pagePromise = fetchProductsPageFromSupabase({
      page,
      pageSize,
      publishedOnly: true,
      forceRefresh: options?.forceRefresh
    });
    const [pageRes, settingsRes, remoteCategories] =
      page === 0
        ? await Promise.all([
            pagePromise,
            fetchStoreSettingsFromSupabase({ forceRefresh: options?.forceRefresh }),
            fetchCategoriesFromSupabase()
          ])
        : [await pagePromise, null, []];

    if (!pageRes.success) {
      return { catalog: null, products: [], hasMore: false, page };
    }

    const catLookup = buildCategoryLookupMap();
    for (const rc of remoteCategories) {
      if (!rc?.id || rc.id === 'cat-all') continue;
      const existing = catLookup.get(rc.id);
      const rcName = rc.name?.trim() || existing?.name || rc.id;
      const rcFr = (rc.name_fr || rc.name_en || '').trim() || existing?.nameFr;
      const rcEn = (rc.name_en || rc.name_fr || '').trim() || existing?.nameEn;
      const rcColor = (rc.color || '').trim() || existing?.color;
      const rcImg = (rc.image_url || '').trim() || existing?.image || existing?.image_url;
      catLookup.set(rc.id, {
        id: rc.id,
        name: rcName,
        ...(rcFr ? { nameFr: rcFr } : {}),
        ...(rcEn ? { nameEn: rcEn } : {}),
        ...(rcColor ? { color: rcColor } : {}),
        ...(rcImg ? { image: rcImg, image_url: rcImg } : {})
      });
    }

    const mappedProducts = deduplicateProductsByCanonicalIdentity(
      pageRes.products
        .filter((p) => p && p.price != null)
        .map((p) => posProductToStorefrontProduct(p, catLookup))
    );

    const usedCategoriesMap = new Map<string, StorefrontCategory>();
    for (const prod of mappedProducts) {
      const resolvedCat = resolveCategoryEntry(
        prod.categoryId,
        catLookup,
        prod.categoryName,
        prod.categoryNameFr,
        prod.categoryNameEn
      );
      if (!usedCategoriesMap.has(resolvedCat.id)) {
        usedCategoriesMap.set(resolvedCat.id, resolvedCat);
      }
    }

    const st = settingsRes && settingsRes.success && settingsRes.settings ? settingsRes.settings : null;
    const catalog: StorefrontCatalog | null =
      page === 0
        ? {
            catalogId,
            storeName: st?.store_name || 'متجر Kadi POS',
            storeAddress: st?.address || '',
            storePhone: st?.phone || '',
            whatsappCatalogPhone: st?.whatsapp_catalog_phone || '',
            cover_image_url: st?.cover_image_url || '',
            logo_url: st?.logo_url || '',
            storeImage: st?.cover_image_url || st?.logo_url || '',
            currency: 'د.م',
            categories: Array.from(usedCategoriesMap.values()),
            products: mappedProducts,
            sourceDocId: 'supabase:kadi_products',
            sourceLastUpdated: Date.now(),
            isPublished: true
          }
        : null;

    return {
      catalog,
      products: mappedProducts,
      hasMore: pageRes.hasMore,
      page,
      fromCache: pageRes.fromCache,
      source: 'supabase'
    };
  } catch (err) {
    console.error('Error fetching paginated storefront products:', err);
    return { catalog: null, products: [], hasMore: false, page };
  }
}

/**
 * Event-driven subscription to published products (zero setInterval, zero visibilitychange polling).
 */
export function subscribePublishedProductsFromFirestore(
  onProducts: (products: StorefrontProduct[]) => void,
  catalogId = DEFAULT_PUBLIC_CATALOG_ID
): () => void {
  let active = true;
  const refreshOnEvent = async () => {
    if (!active) return;
    try {
      const prods = await fetchPublishedProductsFromFirestore(catalogId);
      if (active) onProducts(prods);
    } catch {
      // ignore transient network errors
    }
  };
  let bc: BroadcastChannel | null = null;
  if (typeof window !== 'undefined') {
    window.addEventListener('kadi:published-web-catalog-changed', refreshOnEvent);
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        bc = new BroadcastChannel('kadi_pos_remote_catalog_v1');
        bc.onmessage = () => void refreshOnEvent();
      }
    } catch {
      // ignore
    }
  }
  return () => {
    active = false;
    if (typeof window !== 'undefined') {
      window.removeEventListener('kadi:published-web-catalog-changed', refreshOnEvent);
    }
    bc?.close();
  };
}

/**
 * Fetch full storefront catalog: Cloudflare Worker FIRST, automatic fallback to Supabase
 * (`store_settings` + `kadi_products` where `is_published = true`).
 */
export async function fetchPublicStorefrontCatalog(
  catalogId = DEFAULT_PUBLIC_CATALOG_ID,
  options?: { forceRefresh?: boolean }
): Promise<StorefrontCatalog | null> {
  try {
    // 1. Primary source: Cloudflare Worker edge KV
    const workerRes = await fetchWebsiteCatalogFromCloudflareWorker({
      forceRefresh: options?.forceRefresh
    });

    if (workerRes.ok && workerRes.products.length > 0) {
      const catLookup = buildCategoryLookupMap();
      for (const wc of workerRes.categories || []) {
        if (wc?.id && wc.id !== 'cat-all') catLookup.set(wc.id, wc);
      }
      const usedCategoriesMap = new Map<string, StorefrontCategory>();
      for (const prod of workerRes.products) {
        const resolvedCat = resolveCategoryEntry(
          prod.categoryId,
          catLookup,
          prod.categoryName,
          prod.categoryNameFr,
          prod.categoryNameEn
        );
        if (!usedCategoriesMap.has(resolvedCat.id)) {
          usedCategoriesMap.set(resolvedCat.id, resolvedCat);
        }
      }

      let st: {
        store_name?: string;
        address?: string;
        phone?: string;
        whatsapp_catalog_phone?: string;
        cover_image_url?: string;
        logo_url?: string;
      } | null = null;
      const settingsRes = await fetchStoreSettingsFromSupabase({ forceRefresh: options?.forceRefresh }).catch(
        () => null
      );
      st = settingsRes && settingsRes.success && settingsRes.settings ? settingsRes.settings : null;

      return {
        catalogId,
        storeName: workerRes.storeName || st?.store_name || 'متجر Kadi POS',
        storeAddress: workerRes.storeAddress || st?.address || '',
        storePhone: workerRes.storePhone || st?.phone || '',
        whatsappCatalogPhone: st?.whatsapp_catalog_phone || '',
        cover_image_url: workerRes.cover_image_url || st?.cover_image_url || '',
        logo_url: workerRes.logo_url || st?.logo_url || '',
        storeImage:
          workerRes.storeImage ||
          workerRes.cover_image_url ||
          workerRes.logo_url ||
          st?.cover_image_url ||
          st?.logo_url ||
          '',
        currency: resolveCurrencyLabel(workerRes.currency),
        categories: Array.from(usedCategoriesMap.values()),
        products: workerRes.products,
        sourceDocId: 'cloudflare:worker',
        sourceLastUpdated: workerRes.fetchedAt || Date.now(),
        isPublished: true
      };
    }

    // 2. Automatic Fallback: Supabase
    const [settingsRes, prodRes, remoteCategories] = await Promise.all([
      fetchStoreSettingsFromSupabase({ forceRefresh: options?.forceRefresh }),
      fetchPublishedProductsFromSupabase({ forceRefresh: options?.forceRefresh }),
      fetchCategoriesFromSupabase()
    ]);

    if (!prodRes.success) {
      console.error('Error fetching published products from Supabase kadi_products:', prodRes.error);
      return null;
    }

    const st = settingsRes.success && settingsRes.settings ? settingsRes.settings : null;
    const catLookup = buildCategoryLookupMap();
    for (const rc of remoteCategories) {
      if (!rc?.id || rc.id === 'cat-all') continue;
      const existing = catLookup.get(rc.id);
      const rcName = rc.name?.trim() || existing?.name || rc.id;
      const rcFr = (rc.name_fr || rc.name_en || '').trim() || existing?.nameFr;
      const rcEn = (rc.name_en || rc.name_fr || '').trim() || existing?.nameEn;
      const rcColor = (rc.color || '').trim() || existing?.color;
      const rcImg = (rc.image_url || '').trim() || existing?.image || existing?.image_url;
      catLookup.set(rc.id, {
        id: rc.id,
        name: rcName,
        ...(rcFr ? { nameFr: rcFr } : {}),
        ...(rcEn ? { nameEn: rcEn } : {}),
        ...(rcColor ? { color: rcColor } : {}),
        ...(rcImg ? { image: rcImg, image_url: rcImg } : {})
      });
    }

    const products: StorefrontProduct[] = deduplicateProductsByCanonicalIdentity(
      prodRes.products
        .filter((p) => p && p.price != null)
        .map((p) => posProductToStorefrontProduct(p, catLookup))
    );

    const usedCategoriesMap = new Map<string, StorefrontCategory>();
    for (const prod of products) {
      const resolvedCat = resolveCategoryEntry(
        prod.categoryId,
        catLookup,
        prod.categoryName,
        prod.categoryNameFr,
        prod.categoryNameEn
      );
      const existingCat = usedCategoriesMap.get(resolvedCat.id);
      if (!existingCat) {
        usedCategoriesMap.set(resolvedCat.id, resolvedCat);
      } else {
        const betterName =
          isCategoryIdPlaceholder(existingCat.name, existingCat.id) &&
          !isCategoryIdPlaceholder(resolvedCat.name, resolvedCat.id)
            ? resolvedCat.name
            : existingCat.name;
        const betterFr = existingCat.nameFr || resolvedCat.nameFr;
        const betterEn = existingCat.nameEn || resolvedCat.nameEn;
        const betterImg = existingCat.image || resolvedCat.image || existingCat.image_url || resolvedCat.image_url;
        usedCategoriesMap.set(resolvedCat.id, {
          ...existingCat,
          name: betterName,
          ...(betterFr ? { nameFr: betterFr } : {}),
          ...(betterEn ? { nameEn: betterEn } : {}),
          ...(betterImg ? { image: betterImg, image_url: betterImg } : {})
        });
      }
    }

    const catalog: StorefrontCatalog = {
      catalogId,
      storeName: st?.store_name || 'متجر Kadi POS',
      storeAddress: st?.address || '',
      storePhone: st?.phone || '',
      whatsappCatalogPhone: st?.whatsapp_catalog_phone || '',
      cover_image_url: st?.cover_image_url || '',
      logo_url: st?.logo_url || '',
      storeImage: st?.cover_image_url || st?.logo_url || '',
      currency: 'د.م',
      categories: Array.from(usedCategoriesMap.values()),
      products,
      sourceDocId: 'supabase:kadi_products',
      sourceLastUpdated: Date.now(),
      isPublished: true
    };
    return catalog;
  } catch (err) {
    console.error('Error fetching storefront catalog:', err);
    return null;
  }
}

export async function fetchLivePublicCatalogForPos(): Promise<StorefrontCatalog | null> {
  return fetchPublicStorefrontCatalog();
}

/**
 * Event-only subscription to storefront catalog updates (zero 30s polling, zero visibilitychange refetch).
 */
export function subscribePublicStorefrontCatalog(
  catalogId = DEFAULT_PUBLIC_CATALOG_ID,
  onData: (catalog: StorefrontCatalog | null) => void
): () => void {
  let active = true;
  const refreshOnMutation = async () => {
    if (!active) return;
    const cat = await fetchPublicStorefrontCatalog(catalogId, { forceRefresh: true });
    if (active && cat) onData(cat);
  };

  let bc: BroadcastChannel | null = null;
  const onLocalChange = () => {
    void refreshOnMutation();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('kadi:published-web-catalog-changed', onLocalChange);
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        bc = new BroadcastChannel('kadi_pos_remote_catalog_v1');
        bc.onmessage = () => void refreshOnMutation();
      }
    } catch {
      // ignore BroadcastChannel errors
    }
  }

  return () => {
    active = false;
    if (typeof window !== 'undefined') {
      window.removeEventListener('kadi:published-web-catalog-changed', onLocalChange);
    }
    bc?.close();
  };
}

export async function resolveOwnerKadiPosDocId(): Promise<string | null> {
  return DEFAULT_PUBLIC_CATALOG_ID;
}

export function subscribeOwnerKadiPosCatalog(
  _docId: string,
  onData: (catalog: StorefrontCatalog | null) => void
): () => void {
  return subscribePublicStorefrontCatalog(DEFAULT_PUBLIC_CATALOG_ID, onData);
}

export async function deleteLegacyPublicCatalogMain(): Promise<boolean> {
  return true;
}

/**
 * No-op retained for caller compatibility (Firestore `public_catalog` is no longer used).
 */
export async function ensurePublicCatalogHeaderDoc(options?: {
  catalogId?: string;
  storeName?: string;
  storeAddress?: string;
  storePhone?: string;
  storeImage?: string;
  storeDescription?: string;
  currency?: string;
  categories?: Array<{ id: string; name: string; nameEn?: string; color?: string }>;
}): Promise<string> {
  return normalizePublicCatalogId(options?.catalogId);
}

/**
 * Publishes a single product directly to Supabase `kadi_products` (`is_published = true`).
 * Uploads image to Cloudinary only (if needed) and saves the HTTPS URL in `image_url`.
 * Does NOT write to Firestore `public_catalog`.
 */
export async function publishSingleProductToCatalog(params: {
  user?: unknown;
  product: StorefrontProduct | Product;
  catalogId?: string;
  storeId?: string;
  catalogHeader?: {
    storeName?: string;
    storeAddress?: string;
    storePhone?: string;
    storeImage?: string;
    storeDescription?: string;
    currency?: string;
    categories?: Array<{ id: string; name: string; nameEn?: string; nameFr?: string }>;
  };
  skipHeaderEnsure?: boolean;
}): Promise<{ catalogId: string; product: StorefrontProduct; verified: boolean }> {
  const catalogId = normalizePublicCatalogId(params.catalogId || params.storeId);
  const p = params.product;
  const cleanProductId = normalizePublicProductId(p.id);

  // Resolve Cloudinary HTTPS image urls strictly (Cloudinary only — never localhost/Supabase Storage/Base64)
  let resolvedImageUrl = '';
  const candidateUrl = [p.imageUrl, (p as { image_url?: string }).image_url, p.image]
    .map((u) => resolveCloudinaryImageUrl(u))
    .find(Boolean);

  if (candidateUrl) {
    resolvedImageUrl = candidateUrl.slice(0, 2048);
  } else {
    const rawImage = (p.imageBase64 || p.image || '').trim();
    if (rawImage.startsWith('data:image/')) {
      const uploadRes = await uploadProductImageToCloudinary({
        fileOrDataUrl: rawImage,
        productId: cleanProductId,
        barcode: p.barcode,
        slotSuffix: 'img_1'
      });
      if (!uploadRes?.image_url) {
        throw new Error('تعذر رفع الصورة الرئيسية إلى Cloudinary');
      }
      resolvedImageUrl = resolveCloudinaryImageUrl(uploadRes.image_url).slice(0, 2048);
    }
  }

  const validUnit = (['piece', 'kg', 'gram', 'liter', 'box'].includes(p.unitType || '')
    ? p.unitType!
    : 'piece') as Product['unitType'];

  const uploadSecondarySlotIfNeeded = async (rawVal: string | undefined, slotSuffix: 'img_2' | 'img_3'): Promise<string> => {
    const raw = (rawVal || '').trim();
    if (!raw) return '';
    const existing = resolveCloudinaryImageUrl(raw);
    if (existing) return existing.slice(0, 2048);
    if (raw.startsWith('data:image/')) {
      const up = await uploadProductImageToCloudinary({
        fileOrDataUrl: raw,
        productId: cleanProductId,
        barcode: p.barcode,
        slotSuffix
      });
      return resolveCloudinaryImageUrl(up?.image_url || '').slice(0, 2048);
    }
    return '';
  };

  const [resolvedImgProduct, resolvedImgUsage] = await Promise.all([
    uploadSecondarySlotIfNeeded(p.imageProduct || p.image_2, 'img_2'),
    uploadSecondarySlotIfNeeded(p.imageUsage || p.image_3, 'img_3')
  ]);

  const catLookup = buildCategoryLookupMap();
  const headerCategories = Array.isArray(params.catalogHeader?.categories)
    ? params.catalogHeader.categories
    : Array.from(catLookup.values());
  const pExtra = p as Product & StorefrontProduct & {
    category_name?: string;
    category_name_fr?: string;
    category_name_en?: string;
  };
  const resolvedCat = resolveCategoryNames({
    categoryId: p.categoryId || 'general',
    categories: headerCategories,
    explicitName: pExtra.categoryName ?? pExtra.category_name,
    explicitNameFr: pExtra.categoryNameFr ?? pExtra.category_name_fr,
    explicitNameEn: pExtra.categoryNameEn ?? pExtra.category_name_en
  });

  const preservedSoldCount = getProductSoldCount(p);
  const preservedIsBestseller = isProductManualBestseller(p);

  const posProductPayload: Product = {
    id: p.id,
    name: String(p.name || '').trim().slice(0, 160),
    nameEn: String(p.nameEn || p.name || '').trim().slice(0, 160),
    sku: (p as Product).sku || '',
    barcode: String(p.barcode || '').trim().slice(0, 80),
    categoryId: resolvedCat.categoryId.slice(0, 128),
    categoryName: resolvedCat.categoryName,
    categoryNameFr: resolvedCat.categoryNameFr,
    categoryNameEn: resolvedCat.categoryNameEn,
    price: Math.max(0, Number(p.price || 0)),
    costPrice: Math.max(0, Number((p as Product).costPrice || 0)),
    stock: Math.max(0, Number(p.stock || 0)),
    lowStockThreshold: (p as Product).lowStockThreshold ?? 5,
    unitType: validUnit,
    published: true,
    is_published: true,
    soldCount: preservedSoldCount,
    sold_count: preservedSoldCount,
    isBestseller: preservedIsBestseller,
    is_bestseller: preservedIsBestseller,
    ...(resolvedImageUrl
      ? {
          image: resolvedImageUrl,
          imageUrl: resolvedImageUrl,
          image_url: resolvedImageUrl
        }
      : {}),
    ...(resolvedImgProduct ? { imageProduct: resolvedImgProduct, image_2: resolvedImgProduct } : {}),
    ...(resolvedImgUsage ? { imageUsage: resolvedImgUsage, image_3: resolvedImgUsage } : {}),
    ...(Array.isArray((p as Product).additionalImages) && (p as Product).additionalImages!.length > 0
      ? { additionalImages: (p as Product).additionalImages!.filter((u) => typeof u === 'string' && Boolean(u.trim())) }
      : {}),
    updatedAt: Date.now()
  };

  const pushRes = await pushSingleProductToSupabase(posProductPayload);
  if (pushRes.cloudSynced) {
    invalidateSupabaseProductsCache();
  }
  const resolvedRemote = pushRes.resolvedProduct;
  const finalImg = pushRes.imageUrl || resolvedImageUrl;
  const finalImgProduct =
    resolvedRemote?.imageProduct || resolvedRemote?.image_2 || resolvedImgProduct;
  const finalImgUsage =
    resolvedRemote?.imageUsage || resolvedRemote?.image_3 || resolvedImgUsage;
  const finalExtras =
    Array.isArray(resolvedRemote?.additionalImages) && resolvedRemote.additionalImages.length > 0
      ? resolvedRemote.additionalImages
      : posProductPayload.additionalImages;

  const publishedProduct: StorefrontProduct = {
    id: p.id,
    name: posProductPayload.name,
    ...(posProductPayload.nameEn ? { nameEn: posProductPayload.nameEn } : {}),
    ...(posProductPayload.barcode ? { barcode: posProductPayload.barcode } : {}),
    categoryId: posProductPayload.categoryId,
    categoryName: resolvedCat.categoryName,
    categoryNameFr: resolvedCat.categoryNameFr,
    categoryNameEn: resolvedCat.categoryNameEn,
    price: posProductPayload.price,
    stock: posProductPayload.stock,
    unitType: posProductPayload.unitType,
    published: true,
    soldCount: preservedSoldCount,
    sold_count: preservedSoldCount,
    isBestseller: preservedIsBestseller,
    is_bestseller: preservedIsBestseller,
    ...(finalImg ? { imageUrl: finalImg, image_url: finalImg, image: finalImg } : {}),
    ...(finalImgProduct ? { imageProduct: finalImgProduct, image_2: finalImgProduct } : {}),
    ...(finalImgUsage ? { imageUsage: finalImgUsage, image_3: finalImgUsage } : {}),
    ...(Array.isArray(finalExtras) && finalExtras.length > 0
      ? { additionalImages: finalExtras }
      : {}),
    ...(p.color ? { color: p.color } : {}),
    ...(Array.isArray(p.variants) && p.variants.length > 0 ? { variants: p.variants } : {}),
    updatedAt: Date.now()
  };

  return {
    catalogId,
    product: publishedProduct,
    verified: pushRes.cloudSynced
  };
}

/**
 * Unpublishes a single product in Supabase `kadi_products` by setting `is_published = false`.
 * Never deletes the product and does NOT touch Firestore `public_catalog`.
 */
export async function removeProductFromCatalog(
  productId: string,
  _catalogId = DEFAULT_PUBLIC_CATALOG_ID
): Promise<boolean> {
  try {
    const cleanId = String(productId || '').trim();
    if (!cleanId) return false;
    const res = await unpublishSingleProductInSupabase(cleanId);
    return res.success;
  } catch (err) {
    console.error('Error unpublishing product in Supabase kadi_products:', err);
    return false;
  }
}

/**
 * Logs a customer missing item search (e.g. "ستيلو") from the public website to Supabase `ear_requests`.
 */
export async function logMissingItemSearch(
  queryText: string,
  _catalogId = DEFAULT_PUBLIC_CATALOG_ID,
  options?: { replacePreviousTerm?: string; replaceRowId?: string | number }
): Promise<{ success: boolean; rowId?: string | number }> {
  const clean = (queryText || '').trim();
  if (!clean || clean.length < 2) return { success: false };
  const res = await logMissingItemSearchToSupabase(clean, options);
  return { success: res.success, rowId: res.rowId };
}

export {
  logMissingItemSearchToSupabase,
  subscribeShopEarRequestsFromSupabase,
  trackWebsiteVisitToSupabase,
  syncWebsiteCartToSupabase,
  logWebsiteSearchToSupabase,
  detectWebsiteTrafficSource,
  type WebsiteTrafficSource
} from '../utils/supabaseSync';
