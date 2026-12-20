import { StorefrontCatalog, StorefrontCategory, StorefrontProduct } from './types';
import { Product } from '../types';
import { initialCategories } from '../data/initialData';
import { uploadProductImageToCloudinary } from '../utils/cloudinaryUpload';
import {
  fetchPublishedProductsFromSupabase,
  fetchStoreSettingsFromSupabase,
  logMissingItemSearchToSupabase,
  pushSingleProductToSupabase
} from '../utils/supabaseSync';

export const PUBLIC_CATALOG_STORE_ID = 'storefront';
export const DEFAULT_PUBLIC_CATALOG_ID = 'storefront';
export const LEGACY_PUBLIC_CATALOG_ID = 'main';
export const DEFAULT_PUBLIC_CATALOG_ID_EXPORT = DEFAULT_PUBLIC_CATALOG_ID;
export const WEBSITE_CATALOG_CACHE_KEY = 'kadi_website_last_catalog_v1';

function buildCategoryLookupMap(): Map<string, StorefrontCategory> {
  const map = new Map<string, StorefrontCategory>();
  for (const c of initialCategories) {
    if (c.id && c.id !== 'cat-all') {
      map.set(c.id, {
        id: c.id,
        name: c.name,
        ...(c.nameEn ? { nameEn: c.nameEn } : {}),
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
              map.set(c.id, {
                id: c.id,
                name: c.name.trim(),
                ...(typeof c.nameEn === 'string' && c.nameEn.trim() ? { nameEn: c.nameEn.trim() } : {}),
                ...(typeof c.color === 'string' && c.color.trim() ? { color: c.color.trim() } : {})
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

const FALLBACK_CATEGORY_LABELS: Record<string, { name: string; nameEn: string; color?: string }> = {
  general: { name: 'عام', nameEn: 'Général' },
  'cat-1': { name: 'مواد غذائية عامة', nameEn: 'Alimentation Générale', color: '#059669' },
  'cat-general': { name: 'عام', nameEn: 'Général' },
  'cat-oils-grains': { name: 'زيوت ومواد دهنية', nameEn: 'Huiles & Matières Grasses', color: '#059669' },
  'cat-tea-sugar': { name: 'شاي، سكر ومشروبات', nameEn: 'Thé, Sucre & Boissons', color: '#0284C7' },
  'cat-flour-couscous': { name: 'دقيق، كسكس وبقوليات', nameEn: 'Farines, Couscous & Légumes Secs', color: '#D97706' },
  'cat-dairy': { name: 'ألبان، أجبان ومشتقاتها', nameEn: 'Produits Laitiers & Fromages', color: '#3B82F6' },
  'cat-canned': { name: 'معلبات، صلصات وتوابل', nameEn: 'Conserves, Sauces & Épices', color: '#DC2626' }
};

function resolveCategoryEntry(
  rawCategoryId: string | undefined,
  lookup: Map<string, StorefrontCategory>,
  explicitName?: string | null,
  explicitNameEn?: string | null
): StorefrontCategory {
  const cid = String(rawCategoryId || 'general').trim() || 'general';
  const cleanExplicit = typeof explicitName === 'string' ? explicitName.trim() : '';
  const cleanExplicitEn = typeof explicitNameEn === 'string' ? explicitNameEn.trim() : '';
  const known = lookup.get(cid);

  if (known) {
    return {
      ...known,
      name: cleanExplicit || known.name,
      ...(cleanExplicitEn || known.nameEn ? { nameEn: cleanExplicitEn || known.nameEn } : {})
    };
  }

  if (cleanExplicit && cleanExplicit !== cid) {
    return {
      id: cid,
      name: cleanExplicit,
      ...(cleanExplicitEn ? { nameEn: cleanExplicitEn } : {})
    };
  }

  const fallback = FALLBACK_CATEGORY_LABELS[cid.toLowerCase()];
  if (fallback) {
    return {
      id: cid,
      name: fallback.name,
      nameEn: fallback.nameEn,
      ...(fallback.color ? { color: fallback.color } : {})
    };
  }

  return { id: cid, name: cid };
}

export function resolveCategoryLabelFallback(
  categoryId: string | undefined,
  categories: Array<{ id: string; name: string; nameEn?: string }>,
  isAr = true
): string {
  const cid = String(categoryId || 'general').trim() || 'general';
  const matched = categories.find((c) => c.id === cid);
  if (matched) return isAr ? matched.name : matched.nameEn || matched.name;
  const fallback = FALLBACK_CATEGORY_LABELS[cid.toLowerCase()];
  if (fallback) return isAr ? fallback.name : fallback.nameEn || fallback.name;
  return cid;
}

export function isWeightedUnit(unit?: string): boolean {
  return unit === 'kg' || unit === 'gram' || unit === 'liter';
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
      catalogId: catalogId || parsed.catalogId || DEFAULT_PUBLIC_CATALOG_ID,
      categories: Array.isArray(parsed.categories) ? parsed.categories : []
    };
  } catch {
    return null;
  }
}

export function saveWebsiteCatalogSnapshot(catalog: StorefrontCatalog): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WEBSITE_CATALOG_CACHE_KEY, JSON.stringify(catalog));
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
    .find((u) => typeof u === 'string' && /^https?:\/\//i.test(u.trim()))
    ?.trim() || '';
  const imgProduct = [safeData.imageProduct, safeData.image_2]
    .find((u) => typeof u === 'string' && u.trim())
    ?.trim() || '';
  const imgUsage = [safeData.imageUsage, safeData.image_3]
    .find((u) => typeof u === 'string' && u.trim())
    ?.trim() || '';

  return {
    id,
    name: String(safeData.name ?? '').trim(),
    ...(safeData.nameEn ? { nameEn: String(safeData.nameEn).trim() } : {}),
    ...(safeData.barcode ? { barcode: String(safeData.barcode).trim() } : {}),
    categoryId: String(safeData.categoryId || safeData.category || 'general').trim(),
    price: safeData.price != null && Number.isFinite(Number(safeData.price)) ? Number(safeData.price) : 0,
    stock: safeData.stock != null && Number.isFinite(Number(safeData.stock)) ? Math.max(0, Number(safeData.stock)) : 0,
    unitType: safeData.unitType || safeData.unit || 'piece',
    published: true,
    ...(imgUrl ? { imageUrl: imgUrl, image_url: imgUrl, image: imgUrl } : {}),
    ...(imgProduct ? { imageProduct: imgProduct, image_2: imgProduct } : {}),
    ...(imgUsage ? { imageUsage: imgUsage, image_3: imgUsage } : {}),
    ...(safeData.color ? { color: String(safeData.color).trim() } : {}),
    ...(Array.isArray(safeData.variants) ? { variants: safeData.variants } : {}),
    updatedAt: safeData.updatedAt?.toMillis?.() || (typeof safeData.updatedAt === 'number' ? safeData.updatedAt : Date.now())
  };
}

function posProductToStorefrontProduct(
  p: Product,
  categoryLookup: Map<string, StorefrontCategory> = buildCategoryLookupMap()
): StorefrontProduct {
  const imgUrl = [p.image_url, p.imageUrl, p.image]
    .find((u) => typeof u === 'string' && /^https?:\/\//i.test(u.trim()))
    ?.trim() || '';
  const imgProduct = (p.imageProduct || p.image_2 || '').trim();
  const imgUsage = (p.imageUsage || p.image_3 || '').trim();
  const extraProd = p as Product & { categoryName?: string; categoryNameEn?: string; category?: string };
  const catEntry = resolveCategoryEntry(
    p.categoryId || extraProd.category,
    categoryLookup,
    extraProd.categoryName,
    extraProd.categoryNameEn
  );

  return {
    id: p.id,
    name: String(p.name ?? '').trim(),
    ...(p.nameEn ? { nameEn: String(p.nameEn).trim() } : {}),
    ...(p.barcode ? { barcode: String(p.barcode).trim() } : {}),
    categoryId: catEntry.id,
    categoryName: catEntry.name,
    ...(catEntry.nameEn ? { categoryNameEn: catEntry.nameEn } : {}),
    price: Number.isFinite(Number(p.price)) ? Number(p.price) : 0,
    stock: Number.isFinite(Number(p.stock)) ? Math.max(0, Number(p.stock)) : 0,
    unitType: p.unitType || 'piece',
    published: true,
    ...(imgUrl ? { imageUrl: imgUrl, image_url: imgUrl, image: imgUrl } : {}),
    ...(imgProduct ? { imageProduct: imgProduct, image_2: imgProduct } : {}),
    ...(imgUsage ? { imageUsage: imgUsage, image_3: imgUsage } : {}),
    ...(p.color ? { color: String(p.color).trim() } : {}),
    ...(Array.isArray(p.variants) ? { variants: p.variants } : {}),
    updatedAt: typeof p.updatedAt === 'number' ? p.updatedAt : Date.now()
  };
}

/**
 * Fetch all published products exclusively from Supabase `kadi_products` (`is_published = true`).
 * Kept function name for backward compatibility with existing imports.
 */
export async function fetchPublishedProductsFromFirestore(
  _catalogId = DEFAULT_PUBLIC_CATALOG_ID
): Promise<StorefrontProduct[]> {
  try {
    const res = await fetchPublishedProductsFromSupabase();
    if (!res.success) {
      console.error('Error fetching published products from Supabase kadi_products:', res.error);
      return [];
    }
    const catLookup = buildCategoryLookupMap();
    return res.products
      .filter((p) => p && p.price != null)
      .map((p) => posProductToStorefrontProduct(p, catLookup));
  } catch (err) {
    console.error('Error fetching published products from Supabase kadi_products:', err);
    return [];
  }
}

/**
 * Polling subscription to published products in Supabase `kadi_products` (`is_published = true`).
 * No Firestore `public_catalog` reads.
 */
export function subscribePublishedProductsFromFirestore(
  onProducts: (products: StorefrontProduct[]) => void,
  catalogId = DEFAULT_PUBLIC_CATALOG_ID
): () => void {
  let active = true;
  const poll = async () => {
    if (!active) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    try {
      const prods = await fetchPublishedProductsFromFirestore(catalogId);
      if (active) onProducts(prods);
    } catch {
      // ignore transient network errors
    }
  };
  void poll();
  const interval = setInterval(() => void poll(), 30_000);
  const handleVisibility = () => {
    if (typeof document !== 'undefined' && !document.hidden) {
      void poll();
    }
  };
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibility);
  }
  return () => {
    active = false;
    clearInterval(interval);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibility);
    }
  };
}

/**
 * Fetch full storefront catalog exclusively from Supabase:
 * - Store profile from `store_settings`
 * - Published products from `kadi_products` (`is_published = true`)
 */
export async function fetchPublicStorefrontCatalog(
  catalogId = DEFAULT_PUBLIC_CATALOG_ID
): Promise<StorefrontCatalog | null> {
  try {
    const [settingsRes, prodRes] = await Promise.all([
      fetchStoreSettingsFromSupabase({ noCache: true }),
      fetchPublishedProductsFromSupabase()
    ]);

    if (!prodRes.success) {
      console.error('Error fetching published products from Supabase kadi_products:', prodRes.error);
      return null;
    }

    const st = settingsRes.success && settingsRes.settings ? settingsRes.settings : null;
    const catLookup = buildCategoryLookupMap();
    const products: StorefrontProduct[] = prodRes.products
      .filter((p) => p && p.price != null)
      .map((p) => posProductToStorefrontProduct(p, catLookup));

    const usedCategoriesMap = new Map<string, StorefrontCategory>();
    for (const prod of products) {
      if (!usedCategoriesMap.has(prod.categoryId)) {
        usedCategoriesMap.set(prod.categoryId, {
          id: prod.categoryId,
          name: prod.categoryName || prod.categoryId,
          ...(prod.categoryNameEn ? { nameEn: prod.categoryNameEn } : {}),
          ...(catLookup.get(prod.categoryId)?.color ? { color: catLookup.get(prod.categoryId)?.color } : {})
        });
      }
    }

    const catalog: StorefrontCatalog = {
      catalogId,
      storeName: st?.store_name || 'متجر Kadi POS',
      storeAddress: st?.address || '',
      storePhone: st?.phone || '',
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
    console.error('Error fetching storefront catalog from Supabase kadi_products:', err);
    return null;
  }
}

export async function fetchLivePublicCatalogForPos(): Promise<StorefrontCatalog | null> {
  return fetchPublicStorefrontCatalog();
}

/**
 * Live polling subscription to full storefront catalog from Supabase `kadi_products` + `store_settings`.
 * Zero Firestore `public_catalog` subscriptions.
 */
export function subscribePublicStorefrontCatalog(
  catalogId = DEFAULT_PUBLIC_CATALOG_ID,
  onData: (catalog: StorefrontCatalog | null) => void
): () => void {
  let active = true;
  const poll = async () => {
    if (!active) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    const cat = await fetchPublicStorefrontCatalog(catalogId);
    if (active && cat) onData(cat);
  };
  void poll();
  const interval = setInterval(() => void poll(), 30_000);

  let bc: BroadcastChannel | null = null;
  const onLocalChange = () => {
    void poll();
  };
  const onVisibilityChange = () => {
    if (typeof document !== 'undefined' && !document.hidden) {
      void poll();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('kadi:published-web-catalog-changed', onLocalChange);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        bc = new BroadcastChannel('kadi_pos_remote_catalog_v1');
        bc.onmessage = () => void poll();
      }
    } catch {
      // ignore BroadcastChannel errors
    }
  }

  return () => {
    active = false;
    clearInterval(interval);
    if (typeof window !== 'undefined') {
      window.removeEventListener('kadi:published-web-catalog-changed', onLocalChange);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange);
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
    categories?: Array<{ id: string; name: string }>;
  };
  skipHeaderEnsure?: boolean;
}): Promise<{ catalogId: string; product: StorefrontProduct; verified: boolean }> {
  const catalogId = normalizePublicCatalogId(params.catalogId || params.storeId);
  const p = params.product;
  const cleanProductId = normalizePublicProductId(p.id);

  // Resolve Cloudinary HTTPS image url (Cloudinary only)
  let resolvedImageUrl = '';
  const candidateUrl = [p.imageUrl, (p as { image_url?: string }).image_url, p.image]
    .find((u) => typeof u === 'string' && /^https?:\/\//i.test(u.trim()))
    ?.trim();

  if (candidateUrl) {
    resolvedImageUrl = candidateUrl.slice(0, 2048);
  } else {
    const rawImage = (p.imageBase64 || p.image || '').trim();
    if (rawImage.startsWith('data:image/')) {
      try {
        const uploadRes = await uploadProductImageToCloudinary({
          fileOrDataUrl: rawImage,
          productId: cleanProductId,
          barcode: p.barcode
        });
        if (uploadRes && uploadRes.image_url) {
          resolvedImageUrl = uploadRes.image_url.slice(0, 2048);
        }
      } catch (uploadErr) {
        console.warn('Cloudinary upload warning during publish:', uploadErr);
      }
    }
  }

  const validUnit = (['piece', 'kg', 'gram', 'liter', 'box'].includes(p.unitType || '')
    ? p.unitType!
    : 'piece') as Product['unitType'];

  const resolvedImgProduct = (p.imageProduct || p.image_2 || '').trim();
  const resolvedImgUsage = (p.imageUsage || p.image_3 || '').trim();

  const posProductPayload: Product = {
    id: p.id,
    name: String(p.name || '').trim().slice(0, 160),
    nameEn: String(p.nameEn || p.name || '').trim().slice(0, 160),
    sku: (p as Product).sku || '',
    barcode: String(p.barcode || '').trim().slice(0, 80),
    categoryId: String(p.categoryId || 'general').trim().slice(0, 128),
    price: Math.max(0, Number(p.price || 0)),
    costPrice: Math.max(0, Number((p as Product).costPrice || 0)),
    stock: Math.max(0, Number(p.stock || 0)),
    lowStockThreshold: (p as Product).lowStockThreshold ?? 5,
    unitType: validUnit,
    published: true,
    is_published: true,
    ...(resolvedImageUrl
      ? {
          image: resolvedImageUrl,
          imageUrl: resolvedImageUrl,
          image_url: resolvedImageUrl
        }
      : {}),
    ...(resolvedImgProduct ? { imageProduct: resolvedImgProduct, image_2: resolvedImgProduct } : {}),
    ...(resolvedImgUsage ? { imageUsage: resolvedImgUsage, image_3: resolvedImgUsage } : {}),
    updatedAt: Date.now()
  };

  const pushRes = await pushSingleProductToSupabase(posProductPayload);
  const finalImg = pushRes.imageUrl || resolvedImageUrl;

  const publishedProduct: StorefrontProduct = {
    id: p.id,
    name: posProductPayload.name,
    ...(posProductPayload.nameEn ? { nameEn: posProductPayload.nameEn } : {}),
    ...(posProductPayload.barcode ? { barcode: posProductPayload.barcode } : {}),
    categoryId: posProductPayload.categoryId,
    price: posProductPayload.price,
    stock: posProductPayload.stock,
    unitType: posProductPayload.unitType,
    published: true,
    ...(finalImg ? { imageUrl: finalImg, image_url: finalImg, image: finalImg } : {}),
    ...(resolvedImgProduct ? { imageProduct: resolvedImgProduct, image_2: resolvedImgProduct } : {}),
    ...(resolvedImgUsage ? { imageUsage: resolvedImgUsage, image_3: resolvedImgUsage } : {}),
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
    const res = await fetchPublishedProductsFromSupabase();
    const existing = res.success ? res.products.find((p) => p.id === cleanId) : undefined;
    const payload: Product = existing
      ? { ...existing, published: false, is_published: false, updatedAt: Date.now() }
      : {
          id: cleanId,
          name: '',
          nameEn: '',
          sku: '',
          barcode: '',
          categoryId: 'general',
          price: 0,
          costPrice: 0,
          stock: 0,
          lowStockThreshold: 5,
          unitType: 'piece',
          published: false,
          is_published: false,
          updatedAt: Date.now()
        };
    const pushRes = await pushSingleProductToSupabase(payload);
    return pushRes.cloudSynced;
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
