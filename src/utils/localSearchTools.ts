/**
 * Shared strictly READ-ONLY Local Database Search Tool (`search_products`).
 *
 * Used identically in BOTH modes:
 * 1. OFFLINE mode (zero internet): executes directly in the browser against `kadi_db` (IndexedDB)
 *    and/or the live in-memory POS products catalog.
 * 2. ONLINE mode: executed by the server tool-calling loop against the exact same local products
 *    catalog sent from the app (AI understands natural language; search executes with this same tool).
 *
 * Strict permissions: READ & SEARCH ONLY. Zero create / edit / delete / execute capability.
 */

import type { Category, Product } from '../types';
import type { ProductsDBImageEntry } from './productsDb';

function getEarliestBatchExpiry(batches?: unknown[]): string | undefined {
  if (!Array.isArray(batches) || batches.length === 0) return undefined;
  const active = batches
    .filter((b): b is Record<string, unknown> => Boolean(b && typeof b === 'object' && Number((b as Record<string, unknown>).quantity) > 0.0001))
    .sort((a, b) => {
      const aExp = String(a.expiryDate || '9999-12-31');
      const bExp = String(b.expiryDate || '9999-12-31');
      if (aExp !== bExp) return aExp.localeCompare(bExp);
      return String(a.receivedAt || '').localeCompare(String(b.receivedAt || ''));
    });
  return typeof active[0]?.expiryDate === 'string' && active[0].expiryDate ? active[0].expiryDate : undefined;
}

export interface LocalSearchProductsArgs {
  query?: string;
  barcode?: string;
  sku?: string;
  category?: string;
  missing_cost?: boolean;
  missing_price?: boolean;
  missing_image?: boolean;
  has_image?: boolean;
  missing_barcode?: boolean;
  zero_stock?: boolean;
  low_stock?: boolean;
  low_stock_threshold?: number;
  expiring_within_days?: number;
  expired_only?: boolean;
  selling_below_cost?: boolean;
  is_published?: boolean;
  min_price?: number;
  max_price?: number;
  min_cost?: number;
  max_cost?: number;
  min_stock?: number;
  max_stock?: number;
  include_deleted?: boolean;
  sort_by?: 'name' | 'price' | 'cost' | 'stock' | 'expiry_date' | 'updated_at';
  sort_dir?: 'asc' | 'desc';
  limit?: number;
}

export interface LocalProductSearchItem {
  id: string;
  name: string;
  barcode: string;
  sku: string;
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
  deleted: boolean;
}

export interface LocalSearchProductsResult {
  tool: 'search_products';
  source: string;
  permissions: 'read_only';
  criteria_used: Record<string, unknown>;
  criteria_labels_ar: string[];
  total_scanned: number;
  total_matched: number;
  returned_count: number;
  has_more: boolean;
  items: LocalProductSearchItem[];
  message?: string;
}

export interface LocalToolReceipt {
  tool: string;
  source: string;
  total_scanned: number;
  total_matched: number;
  args?: Record<string, unknown>;
}

const STOP_WORDS = new Set([
  'جيب',
  'ليا',
  'لي',
  'عطيني',
  'اعطيني',
  'وريني',
  'قلب',
  'ابحث',
  'بحث',
  'على',
  'عن',
  'في',
  'من',
  'ديال',
  'ديالها',
  'ديالو',
  'ديالهم',
  'اللي',
  'لي',
  'اش',
  'شنو',
  'شحال',
  'واش',
  'كاين',
  'كاينين',
  'عندك',
  'عندي',
  'فالتطبيق',
  'التطبيق',
  'محليا',
  'قاعده',
  'البيانات',
  'السلعه',
  'سلعه',
  'المنتوجات',
  'منتوجات',
  'المنتجات',
  'منتجات',
  'المنتج',
  'منتج',
  'المنتوج',
  'منتوج',
  'هاد',
  'هادي',
  'هادو',
  'باش',
  'عافاك',
  'ممكن',
  'قولي',
  'خبرني',
  'هل',
  'فيه',
  'فيها',
  'كلشي',
  'كامل',
  'بغيت',
  'اريد',
  'المخزون',
  'الستوك',
  'جميع'
]);

export function normalizeArabicSearchText(value: unknown): string {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[ًٌٍَُِّْـ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function toNullableNum(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function isValidImageString(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const s = value.trim();
  if (!s || s === 'null' || s === 'undefined') return false;
  return true;
}

/**
 * Checks whether a local product record has ANY valid image across all image fields
 * (primary image, gallery images, image_url, hasImage flag, or IndexedDB image vault).
 */
export function doesLocalProductHaveImage(
  product: Partial<Product> & Record<string, unknown>,
  imageVault?: Record<string, ProductsDBImageEntry>
): { hasImage: boolean; safeUrl: string | null } {
  if (product.hasImage === true) {
    const raw = typeof product.image === 'string' ? product.image.trim() : '';
    const url = isValidImageString(raw) && !raw.startsWith('data:') ? raw : null;
    return { hasImage: true, safeUrl: url };
  }

  const candidates = [
    product.image,
    product.image_url,
    product.imageProduct,
    product.image_2,
    product.imageUsage,
    product.image_3
  ];

  for (const c of candidates) {
    if (isValidImageString(c)) {
      const s = String(c).trim();
      return { hasImage: true, safeUrl: s.startsWith('data:') ? null : s };
    }
  }

  const id = String(product.id || '');
  if (id && imageVault && imageVault[id] && !imageVault[id].deletedAt && isValidImageString(imageVault[id].image)) {
    const s = String(imageVault[id].image).trim();
    return { hasImage: true, safeUrl: s.startsWith('data:') ? null : s };
  }

  return { hasImage: false, safeUrl: null };
}

/**
 * Builds a combined normalized haystack across ALL searchable fields of a product.
 */
function buildAllFieldsHaystack(
  product: Partial<Product> & Record<string, unknown>,
  resolvedCategoryName: string
): string {
  const parts: unknown[] = [
    product.id,
    product.name,
    product.nameEn,
    product.barcode,
    product.sku,
    product.categoryId,
    product.category,
    resolvedCategoryName,
    product.unitType,
    product.unit,
    product.price,
    product.costPrice,
    product.cost,
    product.stock,
    product.lowStockThreshold,
    product.expiryDate,
    product.expiry_date,
    product.notes,
    product.description,
    product.brand,
    product.supplierName
  ];
  if (Array.isArray(product.batches)) {
    for (const b of product.batches) {
      if (b && typeof b === 'object') {
        const br = b as unknown as Record<string, unknown>;
        parts.push(br.lotNumber, br.batchNumber, br.expiryDate, br.supplierName);
      }
    }
  }
  return normalizeArabicSearchText(parts.filter((v) => v !== undefined && v !== null && v !== '').join(' '));
}

function buildCriteriaMetadata(args: LocalSearchProductsArgs): {
  clean: Record<string, unknown>;
  labelsAr: string[];
} {
  const clean: Record<string, unknown> = {};
  const labelsAr: string[] = [];

  for (const [k, v] of Object.entries(args)) {
    if (v === undefined || v === null || v === '' || v === false) continue;
    if (k === 'limit' || k === 'sort_by' || k === 'sort_dir') continue;
    clean[k] = v;
  }

  if (args.missing_cost) labelsAr.push('ثمن الشراء = 0 أو خاوي (NULL)');
  if (args.missing_price) labelsAr.push('ثمن البيع = 0 أو خاوي (NULL)');
  if (args.missing_image) labelsAr.push('بدون صورة');
  if (args.has_image) labelsAr.push('عندها صورة');
  if (args.missing_barcode) labelsAr.push('بدون باركود');
  if (args.zero_stock) labelsAr.push('الكمية = 0 أو أقل');
  if (args.low_stock) labelsAr.push('الكمية قربات تسالي');
  if (typeof args.low_stock_threshold === 'number') {
    labelsAr.push(`الكمية بين 1 و ${args.low_stock_threshold}`);
  }
  if (args.expired_only) labelsAr.push('منتهية الصلاحية');
  if (typeof args.expiring_within_days === 'number') {
    labelsAr.push(`قربات صلاحيتها (≤ ${args.expiring_within_days} يوم)`);
  }
  if (args.selling_below_cost) labelsAr.push('ثمن البيع أقل من ثمن الشراء');
  if (args.is_published === true) labelsAr.push('منشورة فالموقع');
  if (args.is_published === false) labelsAr.push('غير منشورة فالموقع');
  if (args.barcode) labelsAr.push(`الباركود يحتوي على "${args.barcode}"`);
  if (args.sku) labelsAr.push(`SKU يحتوي على "${args.sku}"`);
  if (args.category) labelsAr.push(`الصنف يحتوي على "${args.category}"`);
  if (args.query) labelsAr.push(`بحث شامل بـ "${args.query}"`);
  if (typeof args.min_price === 'number') labelsAr.push(`ثمن البيع >= ${args.min_price}`);
  if (typeof args.max_price === 'number') labelsAr.push(`ثمن البيع <= ${args.max_price}`);
  if (typeof args.min_cost === 'number') labelsAr.push(`ثمن الشراء >= ${args.min_cost}`);
  if (typeof args.max_cost === 'number') labelsAr.push(`ثمن الشراء <= ${args.max_cost}`);
  if (typeof args.min_stock === 'number') labelsAr.push(`الكمية >= ${args.min_stock}`);
  if (typeof args.max_stock === 'number') labelsAr.push(`الكمية <= ${args.max_stock}`);

  return { clean, labelsAr };
}

/**
 * Pure, synchronous, strictly READ-ONLY local `search_products` tool.
 * Searches across ALL fields of local products without requiring any network access.
 */
export function searchProductsLocal(
  products: Array<Partial<Product> | Record<string, unknown>>,
  categories: Array<Partial<Category> | Record<string, unknown>> = [],
  args: LocalSearchProductsArgs = {},
  options?: {
    source?: string;
    imageVault?: Record<string, ProductsDBImageEntry>;
    defaultLimit?: number;
  }
): LocalSearchProductsResult {
  const source = options?.source || 'LocalAppDB:kadi_db.products';
  const imageVault = options?.imageVault;
  const limitRaw = Number(args.limit);
  const defaultLimit = options?.defaultLimit ?? 50;
  const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(200, Math.floor(limitRaw)) : defaultLimit;

  const categoriesById = new Map<string, string>();
  for (const rawCat of categories || []) {
    const c = rawCat as Record<string, unknown>;
    const id = String(c?.id || '').trim();
    const name = String(c?.name || c?.name_fr || c?.nameFr || c?.name_en || c?.nameEn || '').trim();
    if (id && name) categoriesById.set(id, name);
  }

  const includeDeleted = args.include_deleted === true;
  const scannable = (Array.isArray(products) ? products : []).filter(
    (p): p is Record<string, unknown> =>
      Boolean(p && typeof p === 'object' && (includeDeleted || !(p as Record<string, unknown>).deleted))
  );
  const totalScanned = scannable.length;

  const { clean: criteriaUsed, labelsAr: criteriaLabelsAr } = buildCriteriaMetadata(args);
  const qNorm = normalizeArabicSearchText(args.query);
  const qTokens = qNorm ? qNorm.split(' ').filter((t) => t.length >= 2) : [];
  const barcodeFilter = String(args.barcode || '').trim().toLowerCase();
  const skuFilter = String(args.sku || '').trim().toLowerCase();
  const catNorm = normalizeArabicSearchText(args.category);
  const minPrice = toNullableNum(args.min_price);
  const maxPrice = toNullableNum(args.max_price);
  const minCost = toNullableNum(args.min_cost);
  const maxCost = toNullableNum(args.max_cost);
  const minStock = toNullableNum(args.min_stock);
  const maxStock = toNullableNum(args.max_stock);
  const lowThreshOverride = toNullableNum(args.low_stock_threshold);
  const expiringDays = toNullableNum(args.expiring_within_days);
  const todayMs = new Date().setHours(0, 0, 0, 0);

  const normalized = scannable.map((p) => {
    const rawCat = String(p.categoryId || p.category || '').trim();
    const resolvedCategory = categoriesById.get(rawCat) || rawCat || 'غير مصنف';
    const cost = toNullableNum(p.costPrice !== undefined ? p.costPrice : p.cost);
    const price = toNullableNum(p.price);
    const stock = toNullableNum(p.stock);
    const barcode = String(p.barcode ?? '').trim();
    const sku = String(p.sku ?? '').trim();
    const unit = String(p.unitType || p.unit || 'piece').trim();
    const isPublished = Boolean(p.published === true || p.is_published === true);
    const batchExpiry = Array.isArray(p.batches)
      ? getEarliestBatchExpiry(p.batches)
      : undefined;
    const rawExpiry = batchExpiry || (p.expiryDate ? String(p.expiryDate) : p.expiry_date ? String(p.expiry_date) : '');
    const expiryDate = rawExpiry ? rawExpiry.slice(0, 10) : null;
    const imgInfo = doesLocalProductHaveImage(p, imageVault);
    const lowStockThreshold = Number(p.lowStockThreshold) > 0 ? Number(p.lowStockThreshold) : 5;
    const updatedAt = String(p.updatedAt ?? p.updated_at ?? '');
    const haystack = buildAllFieldsHaystack(p, resolvedCategory);

    return {
      id: String(p.id || ''),
      name: String(p.name || '').trim(),
      barcode,
      sku,
      cost,
      price,
      stock,
      unit,
      category: resolvedCategory,
      hasImage: imgInfo.hasImage,
      imageUrl: imgInfo.safeUrl,
      isPublished,
      expiryDate,
      lowStockThreshold,
      deleted: Boolean(p.deleted),
      updatedAt,
      haystack
    };
  });

  let matched = normalized.filter((item) => {
    if (qNorm) {
      if (!item.haystack.includes(qNorm)) {
        // Multi-word Arabic queries match if ALL meaningful tokens appear across product fields
        if (!(qTokens.length >= 2 && qTokens.every((t) => item.haystack.includes(t)))) {
          return false;
        }
      }
    }
    if (barcodeFilter && !item.barcode.toLowerCase().includes(barcodeFilter)) return false;
    if (skuFilter && !item.sku.toLowerCase().includes(skuFilter)) return false;
    if (catNorm && !normalizeArabicSearchText(item.category).includes(catNorm)) return false;
    if (args.missing_cost === true && !(item.cost === null || item.cost <= 0)) return false;
    if (args.missing_price === true && !(item.price === null || item.price <= 0)) return false;
    if (args.missing_image === true && item.hasImage) return false;
    if (args.has_image === true && !item.hasImage) return false;
    if (args.missing_barcode === true && item.barcode.length > 0) return false;
    if (args.zero_stock === true && !((item.stock ?? 0) <= 0)) return false;
    if (args.low_stock === true) {
      const s = item.stock ?? 0;
      if (!(s > 0 && s <= item.lowStockThreshold)) return false;
    }
    if (lowThreshOverride !== null) {
      const s = item.stock ?? 0;
      if (!(s > 0 && s <= lowThreshOverride)) return false;
    }
    if (args.expired_only === true) {
      if (!item.expiryDate) return false;
      const expMs = new Date(`${item.expiryDate}T00:00:00`).getTime();
      if (Number.isNaN(expMs) || expMs >= todayMs) return false;
    }
    if (expiringDays !== null) {
      if (!item.expiryDate) return false;
      const expMs = new Date(`${item.expiryDate}T00:00:00`).getTime();
      if (Number.isNaN(expMs)) return false;
      const diffDays = Math.ceil((expMs - todayMs) / 86_400_000);
      if (diffDays > expiringDays) return false;
    }
    if (args.selling_below_cost === true) {
      if (!(item.cost !== null && item.cost > 0 && item.price !== null && item.price > 0 && item.price < item.cost)) {
        return false;
      }
    }
    if (typeof args.is_published === 'boolean' && item.isPublished !== args.is_published) return false;
    if (minPrice !== null && (item.price === null || item.price < minPrice)) return false;
    if (maxPrice !== null && (item.price === null || item.price > maxPrice)) return false;
    if (minCost !== null && (item.cost === null || item.cost < minCost)) return false;
    if (maxCost !== null && (item.cost === null || item.cost > maxCost)) return false;
    if (minStock !== null && (item.stock === null || item.stock < minStock)) return false;
    if (maxStock !== null && (item.stock === null || item.stock > maxStock)) return false;
    return true;
  });

  const sortBy = args.sort_by || 'name';
  const dir = args.sort_dir === 'desc' ? -1 : 1;
  matched = [...matched].sort((a, b) => {
    if (sortBy === 'price') return ((a.price ?? 0) - (b.price ?? 0)) * dir;
    if (sortBy === 'cost') return ((a.cost ?? 0) - (b.cost ?? 0)) * dir;
    if (sortBy === 'stock') return ((a.stock ?? 0) - (b.stock ?? 0)) * dir;
    if (sortBy === 'expiry_date') {
      return String(a.expiryDate || '9999').localeCompare(String(b.expiryDate || '9999')) * dir;
    }
    if (sortBy === 'updated_at') return a.updatedAt.localeCompare(b.updatedAt) * dir;
    return a.name.localeCompare(b.name, 'ar') * dir;
  });

  const items: LocalProductSearchItem[] = matched.slice(0, limit).map((it) => ({
    id: it.id,
    name: it.name,
    barcode: it.barcode || 'بدون باركود',
    sku: it.sku,
    cost_price: it.cost,
    selling_price: it.price,
    stock: it.stock ?? 0,
    unit: it.unit,
    category: it.category,
    has_image: it.hasImage,
    image_status: it.hasImage ? 'كاينة' : 'ما كايناش',
    image_url: it.imageUrl,
    is_published: it.isPublished,
    expiry_date: it.expiryDate,
    deleted: it.deleted
  }));

  const result: LocalSearchProductsResult = {
    tool: 'search_products',
    source,
    permissions: 'read_only',
    criteria_used: criteriaUsed,
    criteria_labels_ar: criteriaLabelsAr,
    total_scanned: totalScanned,
    total_matched: matched.length,
    returned_count: items.length,
    has_more: matched.length > items.length,
    items
  };

  if (matched.length === 0) {
    result.message = 'قلبت محلياً وما لقيت حتى نتيجة';
  }

  return result;
}

/**
 * Reads directly from IndexedDB `kadi_db` (products + offline image vault) in the browser
 * so offline searches always inspect the true persisted local database.
 */
export async function searchProductsLocalFromKadiDB(
  fallbackProducts: Product[],
  categories: Category[],
  args: LocalSearchProductsArgs = {},
  options?: { defaultLimit?: number }
): Promise<LocalSearchProductsResult> {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return searchProductsLocal(
      fallbackProducts as Array<Partial<Product> & Record<string, unknown>>,
      categories as Array<Partial<Category> & Record<string, unknown>>,
      args,
      { source: 'LocalAppDB:memory', defaultLimit: options?.defaultLimit }
    );
  }

  try {
    const { loadAllProductsFromProductsDB, loadImageVaultFromProductsDB } = await import('./productsDb');
    const [dbProducts, imageVault] = await Promise.all([
      loadAllProductsFromProductsDB(),
      loadImageVaultFromProductsDB()
    ]);

    const useDb = Array.isArray(dbProducts) && dbProducts.length > 0;
    const targetProducts = useDb ? dbProducts : fallbackProducts;
    return searchProductsLocal(
      targetProducts as Array<Partial<Product> & Record<string, unknown>>,
      categories as Array<Partial<Category> & Record<string, unknown>>,
      args,
      {
        source: useDb ? 'LocalAppDB:kadi_db.products' : 'LocalAppDB:memory',
        imageVault,
        defaultLimit: options?.defaultLimit
      }
    );
  } catch {
    return searchProductsLocal(
      fallbackProducts as Array<Partial<Product> & Record<string, unknown>>,
      categories as Array<Partial<Category> & Record<string, unknown>>,
      args,
      { source: 'LocalAppDB:memory', defaultLimit: options?.defaultLimit }
    );
  }
}

/**
 * Strips common Darija/Arabic filler words to extract a meaningful product search query.
 */
export function extractSearchQueryKeywords(rawQuestion: string): string {
  const norm = normalizeArabicSearchText(rawQuestion)
    .replace(/[؟?!.,،:;()[\]"'`]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!norm) return '';
  const tokens = norm.split(' ').filter((tok) => {
    if (!tok || tok.length < 2) return false;
    if (STOP_WORDS.has(tok)) return false;
    const stripped = tok.startsWith('ال') && tok.length > 3 ? tok.slice(2) : tok;
    if (STOP_WORDS.has(stripped)) return false;
    return true;
  });
  return tokens.join(' ').trim();
}

/**
 * Parses simple Moroccan Darija / Arabic / French product questions into structured
 * `search_products` filter arguments — works 100% OFFLINE with zero internet.
 */
export function parseOfflineProductQuery(rawQuestion: string): {
  args: LocalSearchProductsArgs;
  isExplicitFilter: boolean;
} {
  const raw = String(rawQuestion || '').trim();
  const q = normalizeArabicSearchText(raw);
  const args: LocalSearchProductsArgs = {};
  let isExplicitFilter = false;

  // Missing purchase cost / prix_achat = 0 or NULL
  if (
    /(ما عندهاش ثمن الشراء|ما عندوش ثمن الشراء|ما عندهمش ثمن الشراء|بلا ثمن الشراء|بدون ثمن الشراء|بلا ثمن شراء|بدون ثمن شراء|ناقص.*ثمن الشراء|ما فيهاش ثمن الشراء|ثمن الشراء.*(?:0|صفر|خاوي|فارغ|null|ما كاينش|ناقص|بدون|غير مسجل)|(?:prix[_\s]?achat|prix d'achat|cost).*(?:0|null|vide|missing|sans))/.test(
      q
    ) ||
    /(ما عندهاش|ما عندوش|بلا|بدون)\s+(?:تكلفه|ثمن\s*الشرا)/.test(q)
  ) {
    args.missing_cost = true;
    isExplicitFilter = true;
  }

  // Missing image / photo
  if (
    /(ما عندهاش صور|ما عندوش صور|ما عندهمش صور|ما فيهاش صور|بلا صور|بدون صور|بلا تصوي|بدون تصوي|ما عندهاش تصوي|ما عندوش تصوي|missing image|sans photo|sans image|no image)/.test(
      q
    )
  ) {
    args.missing_image = true;
    isExplicitFilter = true;
  }

  // Missing barcode
  if (
    /(ما عندهاش باركود|ما عندوش باركود|ما عندهمش باركود|بلا باركود|بدون باركود|باركود خاوي|بلا كود بار|بدون كود بار|ما عندهاش كود بار|missing barcode|sans code)/.test(
      q
    )
  ) {
    args.missing_barcode = true;
    isExplicitFilter = true;
  }

  // Missing selling price
  if (
    /(ما عندهاش ثمن البيع|ما عندوش ثمن البيع|بلا ثمن البيع|بدون ثمن البيع|ثمن البيع.*(?:0|صفر|خاوي|فارغ|null|ما كاينش)|missing price|sans prix)/.test(
      q
    )
  ) {
    args.missing_price = true;
    isExplicitFilter = true;
  }

  // Zero stock / out of stock
  if (
    /(الكميه.*(?:0|صفر)|كميه ديالها\s*0|كميتها\s*0|ستوك.*(?:0|صفر)|مخزون.*(?:0|صفر)|سالات|ما بقاتش|zero stock|out of stock|rupture)/.test(
      q
    )
  ) {
    args.zero_stock = true;
    isExplicitFilter = true;
  }

  // Low stock
  if (/(قربات تسالي|قريب يسالي|ستوك قليل|مخزون قليل|ناقصه فالمخزون|low stock)/.test(q)) {
    args.low_stock = true;
    isExplicitFilter = true;
  }

  // Selling below cost
  if (/(اقل من ثمن الشراء|تحت التكلفه|بيع بالخساره|selling below cost|vente a perte)/.test(q)) {
    args.selling_below_cost = true;
    isExplicitFilter = true;
  }

  // Expired / soon expiring
  if (/(منتهيه الصلاحيه|منتهي الصلاحيه|فايت صلاحيت|expired)/.test(q)) {
    args.expired_only = true;
    isExplicitFilter = true;
  } else if (/(قربات صلاحيت|قريب ينتهي|قرب يخسر|expir)/.test(q)) {
    args.expiring_within_days = 30;
    isExplicitFilter = true;
  }

  // Published / unpublished
  if (/(غير منشور|ما منشور|مش منشور|unpublished)/.test(q)) {
    args.is_published = false;
    isExplicitFilter = true;
  } else if (/(المنتجات المنشوره|السلعه المنشوره|المنشوره فالموقع|published)/.test(q)) {
    args.is_published = true;
    isExplicitFilter = true;
  }

  // Direct barcode lookup (6-14 digits)
  const barcodeMatch = raw.match(/\b\d{6,14}\b/);
  if (barcodeMatch && !isExplicitFilter) {
    args.barcode = barcodeMatch[0];
    isExplicitFilter = true;
  }

  return { args, isExplicitFilter };
}

/**
 * Formats a `LocalSearchProductsResult` into crisp Darija/Arabic text with exact fields:
 * الاسم، الباركود، ثمن الشراء، ثمن البيع، الكمية (plus الصورة status).
 * On 0 matches, strictly outputs: "قلبت محلياً وما لقيت حتى نتيجة".
 */
export function formatLocalSearchProductsReply(
  result: LocalSearchProductsResult,
  options?: { maxDisplay?: number; currencySymbol?: string }
): string {
  const maxDisplay = options?.maxDisplay ?? 25;
  const sym = options?.currencySymbol || 'د.م';
  const criteriaText =
    result.criteria_labels_ar.length > 0 ? result.criteria_labels_ar.join(' + ') : 'كل المنتجات';

  if (result.total_matched === 0) {
    return (
      `قلبت محلياً وما لقيت حتى نتيجة (تم فحص ${result.total_scanned} منتوج في قاعدة البيانات المحلية).\n` +
      `المعايير اللي قلبت عليها: ${criteriaText}.`
    );
  }

  const shown = result.items.slice(0, maxDisplay);
  const lines = shown.map((p) => {
    const costLabel = p.cost_price === null ? 'خاوي (NULL)' : `${p.cost_price} ${sym}`;
    const priceLabel = p.selling_price === null ? 'خاوي (NULL)' : `${p.selling_price} ${sym}`;
    return (
      `• ${p.name} | الباركود: ${p.barcode} | ثمن الشراء: ${costLabel} | ` +
      `ثمن البيع: ${priceLabel} | الكمية: ${p.stock} | الصورة: ${p.image_status}`
    );
  });

  const moreLine =
    result.total_matched > shown.length
      ? `\n… معروضة أول ${shown.length} نتيجة من أصل ${result.total_matched}.`
      : '';

  return (
    `نتيجة البحث المحلي (${result.total_matched} من أصل ${result.total_scanned} منتوج — ${criteriaText}):\n` +
    lines.join('\n') +
    moreLine
  );
}
