/**
 * Real READ-ONLY Database Search Tools for Kadi POS Smart Assistant.
 *
 * Security & Read-Only Guarantee:
 * - Only performs HTTP GET requests against Supabase PostgREST.
 * - Zero INSERT / UPDATE / DELETE / PATCH / RPC write capability anywhere.
 * - Never exposes or returns PINs, pinHash, passwords, tokens, or private API keys.
 * - Falls back seamlessly to sanitized local app records when a table has no rows in Supabase
 *   (e.g., sales, customers, expenses, suppliers) or when Supabase is unreachable.
 */

import {
  computeProductNameSimilarity,
  findSimilarProductsLocal,
  searchProductsLocal,
  type FindSimilarProductsArgs,
  type LocalSearchProductsArgs
} from '../src/utils/localSearchTools.ts';

export interface AssistantLocalRecordsPayload {
  products?: Array<Record<string, unknown>>;
  categories?: Array<Record<string, unknown>>;
  orders?: Array<Record<string, unknown>>;
  customers?: Array<Record<string, unknown>>;
  creditTransactions?: Array<Record<string, unknown>>;
  suppliers?: Array<Record<string, unknown>>;
  supplierInvoices?: Array<Record<string, unknown>>;
  expenses?: Array<Record<string, unknown>>;
  dues?: Array<Record<string, unknown>>;
  branches?: Array<Record<string, unknown>>;
  branchTransfers?: Array<Record<string, unknown>>;
  shiftsHistory?: Array<Record<string, unknown>>;
  currentShift?: Record<string, unknown> | null;
  remoteOrders?: Array<Record<string, unknown>>;
  facebookPublishHistory?: Array<Record<string, unknown>>;
  stockMovements?: Array<Record<string, unknown>>;
  activityLogs?: Array<Record<string, unknown>>;
  cpuRecords?: Array<Record<string, unknown>>;
  shopEarRequests?: Array<Record<string, unknown>>;
  users?: Array<Record<string, unknown>>;
}

export interface ProductToolResultItem {
  id: string;
  name: string;
  barcode: string;
  cost_price: number | null;
  selling_price: number | null;
  stock: number;
  unit: string;
  category: string;
  has_image: boolean;
  image_status: 'كاينة' | 'ما كايناش';
  image_url: string | null;
  is_published: boolean;
  expiry_date: string | null;
}

export interface ToolExecutionSummary {
  tool: string;
  args: Record<string, unknown>;
  source: string;
  total_scanned: number;
  total_matched: number;
}

export interface NormalizedProductRow {
  id: string;
  name: string;
  barcode: string;
  price: number | null;
  cost: number | null;
  stock: number | null;
  unit: string;
  category: string;
  image_url: string;
  has_image: boolean;
  is_published: boolean;
  expiry_date: string | null;
  updated_at: string | null;
}

const SUPABASE_PAGE_SIZE = 1000;
const FETCH_TIMEOUT_MS = 10_000;
const SUPABASE_CACHE_TTL_MS = 20_000;

interface TableCacheEntry {
  fetchedAt: number;
  rows: Array<Record<string, unknown>>;
}

const tableCache = new Map<string, TableCacheEntry>();

function getSupabaseCreds(): { url: string; key: string } {
  const url = String(process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '')
    .trim()
    .replace(/\/+$/, '');
  const key = String(process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '').trim();
  if (!url || !/^https?:\/\//i.test(url) || !key) {
    return { url: '', key: '' };
  }
  return { url, key };
}

function normalizeText(value: unknown): string {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[ًٌٍَُِّْـ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function hasNonEmptyImage(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const s = value.trim();
  if (!s) return false;
  if (s === 'null' || s === 'undefined') return false;
  return true;
}

function redactSensitiveFields(record: Record<string, unknown>): Record<string, unknown> {
  const blocked = new Set([
    'pin',
    'pinhash',
    'pin_hash',
    'password',
    'passwordhash',
    'token',
    'apikey',
    'api_key',
    'secret',
    'managerpin',
    'manager_pin'
  ]);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(record)) {
    if (blocked.has(k.toLowerCase())) continue;
    out[k] = v;
  }
  return out;
}

/**
 * Strictly READ-ONLY paginated GET fetcher for Supabase PostgREST.
 * Always reads ALL rows across pages (never silently truncates at 100).
 */
async function fetchAllSupabaseRowsReadOnly(
  table: string,
  selectColumns: string
): Promise<{ ok: boolean; rows: Array<Record<string, unknown>>; totalCount: number; error?: string }> {
  const { url, key } = getSupabaseCreds();
  if (!url || !key) {
    return { ok: false, rows: [], totalCount: 0, error: 'Supabase credentials are not configured on server.' };
  }

  const cacheKey = `${table}:${selectColumns}`;
  const cached = tableCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < SUPABASE_CACHE_TTL_MS) {
    return { ok: true, rows: cached.rows, totalCount: cached.rows.length };
  }

  const allRows: Array<Record<string, unknown>> = [];
  let offset = 0;

  while (offset < 20_000) {
    const endpoint =
      `${url}/rest/v1/${encodeURIComponent(table)}` +
      `?select=${encodeURIComponent(selectColumns)}` +
      `&limit=${SUPABASE_PAGE_SIZE}&offset=${offset}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const res = await fetch(endpoint, {
        method: 'GET',
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          Accept: 'application/json'
        },
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (!res.ok) {
        return {
          ok: false,
          rows: [],
          totalCount: 0,
          error: `HTTP ${res.status} on table ${table}`
        };
      }

      const json = (await res.json()) as unknown;
      if (!Array.isArray(json)) {
        return { ok: false, rows: [], totalCount: 0, error: `Unexpected response format for ${table}` };
      }

      const pageRows = json as Array<Record<string, unknown>>;
      allRows.push(...pageRows);
      if (pageRows.length < SUPABASE_PAGE_SIZE) {
        break;
      }
      offset += SUPABASE_PAGE_SIZE;
    } catch (err) {
      clearTimeout(timeoutId);
      return {
        ok: false,
        rows: [],
        totalCount: 0,
        error: err instanceof Error ? err.message : String(err)
      };
    }
  }

  tableCache.set(cacheKey, { fetchedAt: Date.now(), rows: allRows });
  return { ok: true, rows: allRows, totalCount: allRows.length };
}

async function fetchSupabaseCountReadOnly(table: string): Promise<number | null> {
  const { url, key } = getSupabaseCreds();
  if (!url || !key) return null;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(`${url}/rest/v1/${encodeURIComponent(table)}?select=id&limit=1`, {
      method: 'GET',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        Prefer: 'count=exact'
      },
      signal: controller.signal
    });
    clearTimeout(timeoutId);
    if (!res.ok) return null;
    const range = res.headers.get('content-range') || '';
    const match = range.match(/\/(\d+)$/);
    return match ? Number(match[1]) : 0;
  } catch {
    clearTimeout(timeoutId);
    return null;
  }
}

async function loadAllNormalizedProducts(
  localRecords: AssistantLocalRecordsPayload
): Promise<{ products: NormalizedProductRow[]; source: string; categoriesById: Map<string, string> }> {
  const categoriesById = new Map<string, string>();
  for (const c of localRecords.categories || []) {
    const id = String(c.id || '');
    const name = String(c.name || '').trim();
    if (id && name) categoriesById.set(id, name);
  }

  // Try live Supabase kadi_products + kadi_product_images + kadi_categories first
  const [prodRes, imgRes, catRes] = await Promise.all([
    fetchAllSupabaseRowsReadOnly(
      'kadi_products',
      'id,name,barcode,price,cost,stock,category,unit,image_url,expiry_date,is_published,updated_at'
    ),
    fetchAllSupabaseRowsReadOnly('kadi_product_images', 'id,product_id,image_url,position'),
    fetchAllSupabaseRowsReadOnly('kadi_categories', 'id,name,name_fr,name_en')
  ]);

  if (catRes.ok) {
    for (const c of catRes.rows) {
      const id = String(c.id || '');
      const name = String(c.name || c.name_fr || c.name_en || '').trim();
      if (id && name) categoriesById.set(id, name);
    }
  }

  const galleryByProductId = new Map<string, string>();
  if (imgRes.ok) {
    for (const row of imgRes.rows) {
      const pid = String(row.product_id || '').trim();
      const url = String(row.image_url || '').trim();
      if (pid && hasNonEmptyImage(url) && !galleryByProductId.has(pid)) {
        galleryByProductId.set(pid, url);
      }
    }
  }

  if (prodRes.ok && prodRes.rows.length > 0) {
    const products: NormalizedProductRow[] = prodRes.rows.map((r) => {
      const id = String(r.id || '');
      const primaryImg = typeof r.image_url === 'string' ? r.image_url.trim() : '';
      const galleryImg = galleryByProductId.get(id) || '';
      const finalImg = hasNonEmptyImage(primaryImg) ? primaryImg : galleryImg;
      const rawCat = String(r.category || '').trim();
      const resolvedCat = categoriesById.get(rawCat) || rawCat || 'غير مصنف';
      return {
        id,
        name: String(r.name || '').trim(),
        barcode: String(r.barcode ?? '').trim(),
        price: toNullableNumber(r.price),
        cost: toNullableNumber(r.cost),
        stock: toNullableNumber(r.stock),
        unit: String(r.unit || '').trim(),
        category: resolvedCat,
        image_url: finalImg,
        has_image: hasNonEmptyImage(finalImg),
        is_published: Boolean(r.is_published),
        expiry_date: r.expiry_date ? String(r.expiry_date).slice(0, 10) : null,
        updated_at: r.updated_at ? String(r.updated_at) : null
      };
    });
    return { products, source: 'Supabase:kadi_products', categoriesById };
  }

  // Fallback to sanitized local app products snapshot
  const localProds = (localRecords.products || []).filter((p) => !p.deleted);
  const products: NormalizedProductRow[] = localProds.map((p) => {
    const rawCat = String(p.categoryId || p.category || '').trim();
    const resolvedCat = categoriesById.get(rawCat) || rawCat || 'غير مصنف';
    const rawImg = typeof p.image === 'string' ? p.image.trim() : typeof p.image_url === 'string' ? p.image_url.trim() : '';
    const hasLocalImgFlag = p.hasImage === true || hasNonEmptyImage(rawImg);
    return {
      id: String(p.id || ''),
      name: String(p.name || '').trim(),
      barcode: String(p.barcode ?? '').trim(),
      price: toNullableNumber(p.price),
      cost: toNullableNumber(p.costPrice ?? p.cost),
      stock: toNullableNumber(p.stock),
      unit: String(p.unitType || p.unit || '').trim(),
      category: resolvedCat,
      image_url: rawImg && !rawImg.startsWith('data:') ? rawImg : '',
      has_image: hasLocalImgFlag,
      is_published: Boolean(p.is_published ?? p.published),
      expiry_date: p.expiryDate
        ? String(p.expiryDate).slice(0, 10)
        : p.expiry_date
        ? String(p.expiry_date).slice(0, 10)
        : null,
      updated_at: p.updatedAt ? String(p.updatedAt) : null
    };
  });

  return { products, source: 'LocalAppDB:products', categoriesById };
}

function buildCriteriaDescription(args: Record<string, unknown>): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(args)) {
    if (v === undefined || v === null || v === '' || v === false) continue;
    clean[k] = v;
  }
  return clean;
}

function formatProductRow(p: NormalizedProductRow): ProductToolResultItem {
  return {
    id: p.id,
    name: p.name,
    barcode: p.barcode || 'بدون باركود',
    cost_price: p.cost,
    selling_price: p.price,
    stock: p.stock ?? 0,
    unit: p.unit || 'piece',
    category: p.category,
    has_image: p.has_image,
    image_status: p.has_image ? 'كاينة' : 'ما كايناش',
    image_url: p.image_url || null,
    is_published: p.is_published,
    expiry_date: p.expiry_date
  };
}

export function clearAssistantDbCache(): void {
  tableCache.clear();
}

export const ASSISTANT_READONLY_TOOLS = [
  {
    type: 'function' as const,
    name: 'search_products',
    description:
      'Search ALL products in the real Kadi POS database (Supabase kadi_products + kadi_product_images gallery, or local DB fallback). Use this tool BEFORE answering ANY question about products, missing purchase price (cost=0/NULL), missing selling price, missing image, missing barcode, out-of-stock, low stock, expiry date, selling below cost, category, barcode, or product name. Strictly read-only.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Optional partial product name to search (Arabic or French).' },
        barcode: { type: 'string', description: 'Optional exact or partial barcode.' },
        category: { type: 'string', description: 'Optional category name or id filter.' },
        missing_cost: { type: 'boolean', description: 'True to find products with purchase price (cost / prix_achat) equal to 0 or NULL.' },
        missing_price: { type: 'boolean', description: 'True to find products with selling price equal to 0 or NULL.' },
        missing_image: { type: 'boolean', description: 'True to find products that have NO image (image_url empty/null and no gallery image).' },
        has_image: { type: 'boolean', description: 'True to find only products that DO have an image.' },
        missing_barcode: { type: 'boolean', description: 'True to find products with missing/empty barcode.' },
        zero_stock: { type: 'boolean', description: 'True to find products with stock <= 0.' },
        low_stock_threshold: { type: 'number', description: 'Optional threshold to find products with 0 < stock <= threshold (e.g. 5).' },
        expiring_within_days: { type: 'number', description: 'Optional number of days to find expired or soon-expiring products.' },
        selling_below_cost: { type: 'boolean', description: 'True to find products selling below purchase cost.' },
        is_published: { type: 'boolean', description: 'Optional filter for web-published products.' },
        min_price: { type: 'number' },
        max_price: { type: 'number' },
        min_cost: { type: 'number' },
        max_cost: { type: 'number' },
        min_stock: { type: 'number' },
        max_stock: { type: 'number' },
        sort_by: { type: 'string', enum: ['name', 'price', 'cost', 'stock', 'expiry_date', 'updated_at'] },
        sort_dir: { type: 'string', enum: ['asc', 'desc'] },
        limit: { type: 'number', description: 'Max rows to return (default 50, max 200).' }
      }
    }
  },
  {
    type: 'function' as const,
    name: 'find_similar_products',
    description:
      'Detect similar or possibly duplicate products in Kadi POS using fuzzy spelling, phonetic stemming, French/Arabic/Darija normalization, and cross-lingual synonyms (e.g. "فرماج hollande" vs "hollandaids" vs "fromage hollandais"). Pass `compare_a` & `compare_b` to compare two names, pass `query` to find products similar to one item, or omit both to scan the entire catalog for duplicate pairs. Strictly read-only.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Optional target product name to find similar products in the catalog.' },
        compare_a: { type: 'string', description: 'Optional first product name when comparing two specific names.' },
        compare_b: { type: 'string', description: 'Optional second product name when comparing two specific names.' },
        min_score: { type: 'number', description: 'Minimum similarity percentage 45-95 (default 60).' },
        limit: { type: 'number', description: 'Max matches/pairs to return (default 30).' }
      }
    }
  },
  {
    type: 'function' as const,
    name: 'search_categories',
    description: 'Search ALL categories in Supabase kadi_categories (with local fallback). Strictly read-only.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Optional category name search (AR/FR/EN).' },
        missing_image: { type: 'boolean', description: 'True to find categories without an image.' },
        limit: { type: 'number' }
      }
    }
  },
  {
    type: 'function' as const,
    name: 'search_sales',
    description: 'Search sales/orders across Supabase sales table and local POS orders with filters by status, payment method, customer, date range, or amount. Strictly read-only.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Optional order number, customer name, or product name inside order.' },
        status: { type: 'string', enum: ['completed', 'refunded', 'partially_refunded'] },
        payment_method: { type: 'string', description: 'cash, card, credit, split, etc.' },
        date_from: { type: 'string', description: 'ISO date YYYY-MM-DD' },
        date_to: { type: 'string', description: 'ISO date YYYY-MM-DD' },
        min_total: { type: 'number' },
        max_total: { type: 'number' },
        limit: { type: 'number' }
      }
    }
  },
  {
    type: 'function' as const,
    name: 'search_customers_and_credits',
    description: 'Search customers, debts/credit balances, and credit records across Supabase customers/credits tables and local POS DB. Strictly read-only.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Optional customer name or phone.' },
        has_debt: { type: 'boolean', description: 'True to return only customers with balance > 0.' },
        over_credit_limit: { type: 'boolean', description: 'True to find customers over their credit limit.' },
        min_balance: { type: 'number' },
        max_balance: { type: 'number' },
        limit: { type: 'number' }
      }
    }
  },
  {
    type: 'function' as const,
    name: 'search_suppliers_and_expenses',
    description: 'Search suppliers, supplier purchase invoices, expenses, or monthly dues in the POS database. Strictly read-only.',
    parameters: {
      type: 'object',
      properties: {
        entity: { type: 'string', enum: ['suppliers', 'invoices', 'expenses', 'dues'] },
        query: { type: 'string' },
        unpaid_only: { type: 'boolean' },
        date_from: { type: 'string', description: 'YYYY-MM-DD' },
        date_to: { type: 'string', description: 'YYYY-MM-DD' },
        min_amount: { type: 'number' },
        max_amount: { type: 'number' },
        limit: { type: 'number' }
      },
      required: ['entity']
    }
  },
  {
    type: 'function' as const,
    name: 'search_shop_ear',
    description: 'Search customer product requests from Shop Ear ("ودن الحانوت") directly in Supabase ear_requests and ear_archive tables. Strictly read-only.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string' },
        source: { type: 'string', enum: ['active', 'archive', 'all'] },
        month: { type: 'number' },
        year: { type: 'number' },
        limit: { type: 'number' }
      }
    }
  },
  {
    type: 'function' as const,
    name: 'search_other_app_records',
    description:
      'Search other POS tables: remote_orders, facebook_posts, branches, branch_transfers, shifts, stock_movements, activity_logs, cpu_tax, staff (never returns PINs/hashes). Strictly read-only.',
    parameters: {
      type: 'object',
      properties: {
        table: {
          type: 'string',
          enum: [
            'remote_orders',
            'facebook_posts',
            'branches',
            'branch_transfers',
            'shifts',
            'stock_movements',
            'activity_logs',
            'cpu_tax',
            'staff'
          ]
        },
        query: { type: 'string' },
        status: { type: 'string' },
        limit: { type: 'number' }
      },
      required: ['table']
    }
  },
  {
    type: 'function' as const,
    name: 'query_database_summary',
    description: 'Get live exact row counts across ALL Supabase tables and local POS database tables. Strictly read-only.',
    parameters: {
      type: 'object',
      properties: {}
    }
  }
];

export async function executeReadOnlyDatabaseTool(
  toolName: string,
  rawArgs: Record<string, unknown> | undefined,
  localRecords: AssistantLocalRecordsPayload
): Promise<{ output: Record<string, unknown>; summary: ToolExecutionSummary }> {
  const args = rawArgs && typeof rawArgs === 'object' ? rawArgs : {};
  const limitRaw = Number(args.limit);
  const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(200, Math.floor(limitRaw)) : 50;

  // 0. FIND SIMILAR / DUPLICATE PRODUCTS — shared fuzzy/phonetic/cross-lingual tool
  if (toolName === 'find_similar_products') {
    const compareA = typeof args.compare_a === 'string' ? args.compare_a.trim() : '';
    const compareB = typeof args.compare_b === 'string' ? args.compare_b.trim() : '';
    const minScore = Number.isFinite(Number(args.min_score)) ? Number(args.min_score) : 60;
    const rawProducts = Array.isArray(localRecords.products)
      ? (localRecords.products as Array<Record<string, unknown>>)
      : (await loadAllNormalizedProducts(localRecords)).products.map((p) => ({
          ...p,
          costPrice: p.cost,
          price: p.price
        }));
    const rawCategories = (localRecords.categories || []) as Array<Record<string, unknown>>;

    if (compareA && compareB) {
      const comparison = computeProductNameSimilarity(compareA, compareB, { minScore });
      const hitsA = findSimilarProductsLocal(rawProducts, rawCategories, { query: compareA, min_score: Math.max(50, minScore - 5), limit: 10 });
      const hitsB = findSimilarProductsLocal(rawProducts, rawCategories, { query: compareB, min_score: Math.max(50, minScore - 5), limit: 10 });
      const seen = new Set<string>();
      const matchedItems = [...hitsA.items, ...hitsB.items].filter((it) => {
        if (seen.has(it.id)) return false;
        seen.add(it.id);
        return true;
      });
      return {
        output: {
          tool: 'find_similar_products',
          source: hitsA.source,
          permissions: 'read_only',
          compare_a: compareA,
          compare_b: compareB,
          similarity_score: comparison.score,
          is_similar: comparison.isSimilar,
          reasons: comparison.reasons,
          size_conflict: comparison.sizeConflict,
          total_scanned: hitsA.total_scanned,
          total_matches: matchedItems.length,
          items: matchedItems
        },
        summary: {
          tool: toolName,
          args: { compare_a: compareA, compare_b: compareB, min_score: minScore },
          source: hitsA.source,
          total_scanned: hitsA.total_scanned,
          total_matched: matchedItems.length
        }
      };
    }

    const simRes = findSimilarProductsLocal(
      rawProducts,
      rawCategories,
      args as FindSimilarProductsArgs,
      { source: Array.isArray(localRecords.products) ? 'LocalAppDB:kadi_db.products' : 'Supabase:kadi_products' }
    );
    return {
      output: simRes as unknown as Record<string, unknown>,
      summary: {
        tool: toolName,
        args: {
          ...(simRes.query ? { query: simRes.query } : {}),
          min_score: simRes.min_score
        },
        source: simRes.source,
        total_scanned: simRes.total_scanned,
        total_matched: simRes.total_matches
      }
    };
  }

  // 1. SEARCH PRODUCTS — ALWAYS runs the shared local `searchProductsLocal` tool first
  // whenever the app sends its local database snapshot (so online & offline share 100% identical search logic).
  if (toolName === 'search_products') {
    if (Array.isArray(localRecords.products)) {
      const localRes = searchProductsLocal(
        localRecords.products as Array<Record<string, unknown>>,
        (localRecords.categories || []) as Array<Record<string, unknown>>,
        args as LocalSearchProductsArgs,
        { source: 'LocalAppDB:kadi_db.products', defaultLimit: limit }
      );
      return {
        output: localRes as unknown as Record<string, unknown>,
        summary: {
          tool: toolName,
          args: localRes.criteria_used,
          source: localRes.source,
          total_scanned: localRes.total_scanned,
          total_matched: localRes.total_matched
        }
      };
    }

    const { products, source } = await loadAllNormalizedProducts(localRecords);
    const totalScanned = products.length;
    const criteria = buildCriteriaDescription(args);

    const qNorm = normalizeText(args.query);
    const barcodeFilter = String(args.barcode || '').trim().toLowerCase();
    const catNorm = normalizeText(args.category);
    const minPrice = toNullableNumber(args.min_price);
    const maxPrice = toNullableNumber(args.max_price);
    const minCost = toNullableNumber(args.min_cost);
    const maxCost = toNullableNumber(args.max_cost);
    const minStock = toNullableNumber(args.min_stock);
    const maxStock = toNullableNumber(args.max_stock);
    const lowStockThresh = toNullableNumber(args.low_stock_threshold);
    const expiringDays = toNullableNumber(args.expiring_within_days);

    const todayMs = new Date().setHours(0, 0, 0, 0);

    let matched = products.filter((p) => {
      if (qNorm) {
        const hay = `${normalizeText(p.name)} ${normalizeText(p.category)} ${normalizeText(p.barcode)}`;
        if (!hay.includes(qNorm)) return false;
      }
      if (barcodeFilter && !p.barcode.toLowerCase().includes(barcodeFilter)) return false;
      if (catNorm && !normalizeText(p.category).includes(catNorm)) return false;
      if (args.missing_cost === true && !(p.cost === null || p.cost <= 0)) return false;
      if (args.missing_price === true && !(p.price === null || p.price <= 0)) return false;
      if (args.missing_image === true && p.has_image) return false;
      if (args.has_image === true && !p.has_image) return false;
      if (args.missing_barcode === true && p.barcode.trim().length > 0) return false;
      if (args.zero_stock === true && !((p.stock ?? 0) <= 0)) return false;
      if (lowStockThresh !== null) {
        const s = p.stock ?? 0;
        if (!(s > 0 && s <= lowStockThresh)) return false;
      }
      if (expiringDays !== null) {
        if (!p.expiry_date) return false;
        const expMs = new Date(p.expiry_date + 'T00:00:00').getTime();
        if (Number.isNaN(expMs)) return false;
        const diffDays = Math.ceil((expMs - todayMs) / 86_400_000);
        if (diffDays > expiringDays) return false;
      }
      if (args.selling_below_cost === true) {
        if (!(p.cost !== null && p.cost > 0 && p.price !== null && p.price > 0 && p.price < p.cost)) {
          return false;
        }
      }
      if (typeof args.is_published === 'boolean' && p.is_published !== args.is_published) return false;
      if (minPrice !== null && (p.price === null || p.price < minPrice)) return false;
      if (maxPrice !== null && (p.price === null || p.price > maxPrice)) return false;
      if (minCost !== null && (p.cost === null || p.cost < minCost)) return false;
      if (maxCost !== null && (p.cost === null || p.cost > maxCost)) return false;
      if (minStock !== null && (p.stock === null || p.stock < minStock)) return false;
      if (maxStock !== null && (p.stock === null || p.stock > maxStock)) return false;
      return true;
    });

    const sortBy = String(args.sort_by || 'name');
    const dir = args.sort_dir === 'desc' ? -1 : 1;
    matched = [...matched].sort((a, b) => {
      if (sortBy === 'price') return ((a.price ?? 0) - (b.price ?? 0)) * dir;
      if (sortBy === 'cost') return ((a.cost ?? 0) - (b.cost ?? 0)) * dir;
      if (sortBy === 'stock') return ((a.stock ?? 0) - (b.stock ?? 0)) * dir;
      if (sortBy === 'expiry_date') return String(a.expiry_date || '9999').localeCompare(String(b.expiry_date || '9999')) * dir;
      if (sortBy === 'updated_at') return String(a.updated_at || '').localeCompare(String(b.updated_at || '')) * dir;
      return a.name.localeCompare(b.name, 'ar') * dir;
    });

    const items = matched.slice(0, limit).map(formatProductRow);
    const output: Record<string, unknown> = {
      source,
      criteria_used: criteria,
      total_scanned: totalScanned,
      total_matched: matched.length,
      returned_count: items.length,
      has_more: matched.length > items.length,
      items
    };
    if (matched.length === 0) {
      output.message = 'قلبت في قاعدة البيانات وما لقيت حتى نتيجة';
    }
    return {
      output,
      summary: { tool: toolName, args: criteria, source, total_scanned: totalScanned, total_matched: matched.length }
    };
  }

  // 2. SEARCH CATEGORIES
  if (toolName === 'search_categories') {
    const catRes = await fetchAllSupabaseRowsReadOnly(
      'kadi_categories',
      'id,name,name_fr,name_en,color,image_url,updated_at'
    );
    const source = catRes.ok && catRes.rows.length > 0 ? 'Supabase:kadi_categories' : 'LocalAppDB:categories';
    const rawRows = catRes.ok && catRes.rows.length > 0 ? catRes.rows : localRecords.categories || [];
    const qNorm = normalizeText(args.query);
    const criteria = buildCriteriaDescription(args);

    const matched = rawRows.filter((c) => {
      const name = String(c.name || '');
      const nameFr = String(c.name_fr || c.nameEn || '');
      const nameEn = String(c.name_en || c.nameEn || '');
      if (qNorm && !`${normalizeText(name)} ${normalizeText(nameFr)} ${normalizeText(nameEn)}`.includes(qNorm)) {
        return false;
      }
      const img = c.image_url ?? c.image;
      if (args.missing_image === true && hasNonEmptyImage(img)) return false;
      return true;
    });

    const items = matched.slice(0, limit).map((c) => ({
      id: String(c.id || ''),
      name: String(c.name || ''),
      name_fr: String(c.name_fr || ''),
      name_en: String(c.name_en || c.nameEn || ''),
      has_image: hasNonEmptyImage(c.image_url ?? c.image),
      image_status: hasNonEmptyImage(c.image_url ?? c.image) ? 'كاينة' : 'ما كايناش'
    }));

    return {
      output: {
        source,
        criteria_used: criteria,
        total_scanned: rawRows.length,
        total_matched: matched.length,
        returned_count: items.length,
        items,
        ...(matched.length === 0 ? { message: 'قلبت في قاعدة البيانات وما لقيت حتى نتيجة' } : {})
      },
      summary: { tool: toolName, args: criteria, source, total_scanned: rawRows.length, total_matched: matched.length }
    };
  }

  // 3. SEARCH SALES / ORDERS
  if (toolName === 'search_sales') {
    const sbSales = await fetchAllSupabaseRowsReadOnly(
      'sales',
      'id,order_number,total_amount,profit,discount,items_count,customer_name,customer_id,payment_method,status,created_at'
    );
    const useSb = sbSales.ok && sbSales.rows.length > 0;
    const source = useSb ? 'Supabase:sales' : 'LocalAppDB:orders';
    const rawRows = useSb ? sbSales.rows : localRecords.orders || [];
    const criteria = buildCriteriaDescription(args);
    const qNorm = normalizeText(args.query);
    const statusFilter = String(args.status || '').trim();
    const methodFilter = normalizeText(args.payment_method);
    const dateFrom = String(args.date_from || '').trim();
    const dateTo = String(args.date_to || '').trim();
    const minTotal = toNullableNumber(args.min_total);
    const maxTotal = toNullableNumber(args.max_total);

    const matched = rawRows.filter((r) => {
      const orderNo = String(r.order_number || r.orderNumber || '');
      const cust = String(r.customer_name || r.customerName || '');
      const dateStr = String(r.created_at || r.date || '').slice(0, 10);
      const total = Number(r.total_amount ?? r.grandTotal ?? 0);
      const status = String(r.status || 'completed');
      const method = String(r.payment_method || r.paymentMethod || '');
      if (qNorm && !`${normalizeText(orderNo)} ${normalizeText(cust)}`.includes(qNorm)) return false;
      if (statusFilter && status !== statusFilter) return false;
      if (methodFilter && !normalizeText(method).includes(methodFilter)) return false;
      if (dateFrom && dateStr && dateStr < dateFrom) return false;
      if (dateTo && dateStr && dateStr > dateTo) return false;
      if (minTotal !== null && total < minTotal) return false;
      if (maxTotal !== null && total > maxTotal) return false;
      return true;
    });

    const sumRevenue = matched.reduce((s, r) => s + Number(r.total_amount ?? r.grandTotal ?? 0), 0);
    const sumProfit = matched.reduce((s, r) => s + Number(r.profit ?? r.profitTotal ?? 0), 0);
    const items = matched.slice(0, limit).map((r) => ({
      order_number: String(r.order_number || r.orderNumber || r.id || ''),
      date: String(r.created_at || r.date || '').slice(0, 16),
      total_amount: Number(r.total_amount ?? r.grandTotal ?? 0),
      profit: Number(r.profit ?? r.profitTotal ?? 0),
      payment_method: String(r.payment_method || r.paymentMethod || ''),
      customer_name: String(r.customer_name || r.customerName || 'زبون عادي'),
      status: String(r.status || 'completed')
    }));

    return {
      output: {
        source,
        criteria_used: criteria,
        total_scanned: rawRows.length,
        total_matched: matched.length,
        sum_revenue: Number(sumRevenue.toFixed(2)),
        sum_profit: Number(sumProfit.toFixed(2)),
        returned_count: items.length,
        items,
        ...(matched.length === 0 ? { message: 'قلبت في قاعدة البيانات وما لقيت حتى نتيجة' } : {})
      },
      summary: { tool: toolName, args: criteria, source, total_scanned: rawRows.length, total_matched: matched.length }
    };
  }

  // 4. SEARCH CUSTOMERS & CREDITS
  if (toolName === 'search_customers_and_credits') {
    const sbCust = await fetchAllSupabaseRowsReadOnly(
      'customers',
      'id,name,phone,balance,credit_limit,notes,created_at'
    );
    const useSb = sbCust.ok && sbCust.rows.length > 0;
    const source = useSb ? 'Supabase:customers' : 'LocalAppDB:customers';
    const rawRows = useSb ? sbCust.rows : localRecords.customers || [];
    const criteria = buildCriteriaDescription(args);
    const qNorm = normalizeText(args.query);
    const minBal = toNullableNumber(args.min_balance);
    const maxBal = toNullableNumber(args.max_balance);

    const matched = rawRows.filter((c) => {
      const name = String(c.name || '');
      const phone = String(c.phone || '');
      const bal = Number(c.balance ?? 0);
      const lim = Number(c.credit_limit ?? c.creditLimit ?? 0);
      if (qNorm && !`${normalizeText(name)} ${normalizeText(phone)}`.includes(qNorm)) return false;
      if (args.has_debt === true && !(bal > 0)) return false;
      if (args.over_credit_limit === true && !(lim > 0 && bal > lim)) return false;
      if (minBal !== null && bal < minBal) return false;
      if (maxBal !== null && bal > maxBal) return false;
      return true;
    });

    const totalBalance = matched.reduce((s, c) => s + Math.max(0, Number(c.balance ?? 0)), 0);
    const items = matched
      .sort((a, b) => Number(b.balance ?? 0) - Number(a.balance ?? 0))
      .slice(0, limit)
      .map((c) => ({
        name: String(c.name || ''),
        phone: String(c.phone || ''),
        balance: Number(c.balance ?? 0),
        credit_limit: Number(c.credit_limit ?? c.creditLimit ?? 0),
        notes: String(c.notes || '')
      }));

    return {
      output: {
        source,
        criteria_used: criteria,
        total_scanned: rawRows.length,
        total_matched: matched.length,
        total_balance: Number(totalBalance.toFixed(2)),
        returned_count: items.length,
        items,
        ...(matched.length === 0 ? { message: 'قلبت في قاعدة البيانات وما لقيت حتى نتيجة' } : {})
      },
      summary: { tool: toolName, args: criteria, source, total_scanned: rawRows.length, total_matched: matched.length }
    };
  }

  // 5. SEARCH SUPPLIERS, INVOICES, EXPENSES, DUES
  if (toolName === 'search_suppliers_and_expenses') {
    const entity = String(args.entity || 'expenses');
    const source = `LocalAppDB:${entity}`;
    const rawRows =
      entity === 'suppliers'
        ? localRecords.suppliers || []
        : entity === 'invoices'
        ? localRecords.supplierInvoices || []
        : entity === 'dues'
        ? localRecords.dues || []
        : localRecords.expenses || [];
    const criteria = buildCriteriaDescription(args);
    const qNorm = normalizeText(args.query);
    const dateFrom = String(args.date_from || '').trim();
    const dateTo = String(args.date_to || '').trim();
    const minAmt = toNullableNumber(args.min_amount);
    const maxAmt = toNullableNumber(args.max_amount);

    const matched = rawRows.filter((r) => {
      const hay = normalizeText(`${r.name || ''} ${r.supplierName || ''} ${r.notes || ''} ${r.phone || ''} ${r.category || ''}`);
      if (qNorm && !hay.includes(qNorm)) return false;
      const amt = Number(r.amount ?? r.totalAmount ?? r.balance ?? 0);
      if (minAmt !== null && amt < minAmt) return false;
      if (maxAmt !== null && amt > maxAmt) return false;
      const dateStr = String(r.date || r.createdAt || '').slice(0, 10);
      if (dateFrom && dateStr && dateStr < dateFrom) return false;
      if (dateTo && dateStr && dateStr > dateTo) return false;
      if (args.unpaid_only === true) {
        if (entity === 'dues' && r.paid === true) return false;
        if (entity === 'invoices' && Number(r.paidAmount ?? 0) >= Number(r.totalAmount ?? 0)) return false;
      }
      return true;
    });

    const totalAmount = matched.reduce(
      (s, r) => s + Number(r.amount ?? r.totalAmount ?? r.balance ?? 0),
      0
    );
    const items = matched.slice(0, limit).map((r) => redactSensitiveFields(r));
    return {
      output: {
        source,
        criteria_used: criteria,
        total_scanned: rawRows.length,
        total_matched: matched.length,
        total_amount: Number(totalAmount.toFixed(2)),
        returned_count: items.length,
        items,
        ...(matched.length === 0 ? { message: 'قلبت في قاعدة البيانات وما لقيت حتى نتيجة' } : {})
      },
      summary: { tool: toolName, args: criteria, source, total_scanned: rawRows.length, total_matched: matched.length }
    };
  }

  // 6. SEARCH SHOP EAR (SUPABASE ear_requests & ear_archive)
  if (toolName === 'search_shop_ear') {
    const src = String(args.source || 'all');
    const qNorm = normalizeText(args.query);
    const monthFilter = toNullableNumber(args.month);
    const yearFilter = toNullableNumber(args.year);
    const criteria = buildCriteriaDescription(args);

    const rows: Array<Record<string, unknown>> = [];
    if (src === 'active' || src === 'all') {
      const activeRes = await fetchAllSupabaseRowsReadOnly('ear_requests', 'id,search_term,count,created_at');
      if (activeRes.ok) {
        for (const r of activeRes.rows) rows.push({ ...r, table: 'ear_requests' });
      }
    }
    if (src === 'archive' || src === 'all') {
      const archRes = await fetchAllSupabaseRowsReadOnly('ear_archive', 'id,month,year,search_term,total_count,created_at');
      if (archRes.ok) {
        for (const r of archRes.rows) rows.push({ ...r, table: 'ear_archive' });
      }
    }

    const matched = rows.filter((r) => {
      if (qNorm && !normalizeText(r.search_term).includes(qNorm)) return false;
      if (monthFilter !== null && Number(r.month) !== monthFilter) return false;
      if (yearFilter !== null && Number(r.year) !== yearFilter) return false;
      return true;
    });

    const items = matched.slice(0, limit);
    return {
      output: {
        source: 'Supabase:ear_requests+ear_archive',
        criteria_used: criteria,
        total_scanned: rows.length,
        total_matched: matched.length,
        returned_count: items.length,
        items,
        ...(matched.length === 0 ? { message: 'قلبت في قاعدة البيانات وما لقيت حتى نتيجة' } : {})
      },
      summary: {
        tool: toolName,
        args: criteria,
        source: 'Supabase:ear_requests+ear_archive',
        total_scanned: rows.length,
        total_matched: matched.length
      }
    };
  }

  // 7. SEARCH OTHER APP TABLES (strictly redacted)
  if (toolName === 'search_other_app_records') {
    const table = String(args.table || 'activity_logs');
    const rawMap: Record<string, Array<Record<string, unknown>>> = {
      remote_orders: localRecords.remoteOrders || [],
      facebook_posts: localRecords.facebookPublishHistory || [],
      branches: localRecords.branches || [],
      branch_transfers: localRecords.branchTransfers || [],
      shifts: [
        ...(localRecords.currentShift ? [localRecords.currentShift] : []),
        ...(localRecords.shiftsHistory || [])
      ],
      stock_movements: localRecords.stockMovements || [],
      activity_logs: localRecords.activityLogs || [],
      cpu_tax: localRecords.cpuRecords || [],
      staff: localRecords.users || []
    };
    const rawRows = rawMap[table] || [];
    const criteria = buildCriteriaDescription(args);
    const qNorm = normalizeText(args.query);
    const statusFilter = normalizeText(args.status);

    const matched = rawRows.filter((r) => {
      if (statusFilter && !normalizeText(r.status).includes(statusFilter)) return false;
      if (qNorm && !normalizeText(JSON.stringify(redactSensitiveFields(r))).includes(qNorm)) return false;
      return true;
    });

    const items = matched.slice(0, limit).map((r) => redactSensitiveFields(r));
    return {
      output: {
        source: `LocalAppDB:${table}`,
        criteria_used: criteria,
        total_scanned: rawRows.length,
        total_matched: matched.length,
        returned_count: items.length,
        items,
        ...(matched.length === 0 ? { message: 'قلبت في قاعدة البيانات وما لقيت حتى نتيجة' } : {})
      },
      summary: { tool: toolName, args: criteria, source: `LocalAppDB:${table}`, total_scanned: rawRows.length, total_matched: matched.length }
    };
  }

  // 8. DATABASE SUMMARY (live counts across ALL tables)
  if (toolName === 'query_database_summary') {
    const sbTables = [
      'kadi_products',
      'kadi_product_images',
      'kadi_categories',
      'products',
      'ear_requests',
      'ear_archive',
      'sales',
      'customers',
      'credits',
      'website_eye_events'
    ];
    const sbCounts: Record<string, number | null> = {};
    await Promise.all(
      sbTables.map(async (t) => {
        sbCounts[t] = await fetchSupabaseCountReadOnly(t);
      })
    );

    const localCounts = {
      products: (localRecords.products || []).filter((p) => !p.deleted).length,
      deleted_products: (localRecords.products || []).filter((p) => Boolean(p.deleted)).length,
      categories: (localRecords.categories || []).length,
      orders: (localRecords.orders || []).length,
      customers: (localRecords.customers || []).length,
      credit_transactions: (localRecords.creditTransactions || []).length,
      suppliers: (localRecords.suppliers || []).length,
      supplier_invoices: (localRecords.supplierInvoices || []).length,
      expenses: (localRecords.expenses || []).length,
      dues: (localRecords.dues || []).length,
      branches: (localRecords.branches || []).length,
      branch_transfers: (localRecords.branchTransfers || []).length,
      shifts_history: (localRecords.shiftsHistory || []).length,
      remote_orders: (localRecords.remoteOrders || []).length,
      facebook_posts: (localRecords.facebookPublishHistory || []).length,
      stock_movements: (localRecords.stockMovements || []).length,
      activity_logs: (localRecords.activityLogs || []).length,
      cpu_records: (localRecords.cpuRecords || []).length,
      staff: (localRecords.users || []).length
    };

    const output = {
      permissions: 'read_only_search_no_execution',
      supabase_table_counts: sbCounts,
      local_app_table_counts: localCounts
    };
    return {
      output,
      summary: {
        tool: toolName,
        args: {},
        source: 'Supabase+LocalAppDB',
        total_scanned: Object.keys(sbCounts).length + Object.keys(localCounts).length,
        total_matched: 1
      }
    };
  }

  return {
    output: { error: `Unknown read-only tool: ${toolName}` },
    summary: { tool: toolName, args, source: 'unknown', total_scanned: 0, total_matched: 0 }
  };
}
