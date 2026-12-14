import { Category, DeliveryZone, Product, StoreSettings, UnitType } from '../types';
import {
  compressImageToFirestoreBase64,
  MAX_PRODUCT_IMAGE_BYTES
} from './imageUtils';
import {
  DEFAULT_DELIVERY_ZONES,
  SharedCatalogPayload
} from './remoteCatalog';
import { StorefrontCatalog, StorefrontProduct } from '../website/types';
import { isSyntheticOrDemoProduct } from './defaultProductsCleanup';
import { loadCachedProductImageFromIDB } from './storage';
import {
  enqueueSupabasePendingSyncId,
  enqueueSupabasePendingSyncIds,
  fetchProductsFromSupabase,
  formatSupabaseSyncError,
  pushDeletedProductToSupabase,
  pushProductsBatchToSupabase,
  pushSingleProductToSupabase
} from './supabaseSync';

export const DEFAULT_PUBLIC_CATALOG_ID = 'storefront';
export const PUBLISHED_WEB_IDS_KEY = 'kadi_pos_published_web_product_ids_v1';
export const REMOTE_CATALOG_BROADCAST_CHANNEL = 'kadi_pos_remote_catalog';
export const PUBLISHED_WEB_CATALOG_CHANGED_EVENT = 'kadi:published-web-catalog-changed';

export function normalizePublicProductId(productId: string): string {
  const safe = String(productId || '').trim().replace(/[\\/]/g, '_');
  return safe || `prod_${Date.now()}`;
}

export function formatUnitLabel(unitType?: UnitType | string): string {
  switch (unitType) {
    case 'kg':
      return 'كغ';
    case 'gram':
      return 'غ';
    case 'liter':
      return 'لتر';
    case 'box':
      return 'صندوق';
    default:
      return 'قطعة';
  }
}

export function resolveCurrencyLabel(raw?: string): string {
  const clean = (raw || '').trim();
  if (!clean || clean === 'MAD' || clean === 'DH' || clean === 'dh') {
    return 'د.م';
  }
  return clean;
}

export function hasCuratedWebCatalog(): boolean {
  return false;
}

export function loadPublishedWebProductIds(): string[] {
  return [];
}

export function savePublishedWebProductIds(ids: string[]): string[] {
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const rawId of ids) {
    const id = (rawId || '').trim();
    if (id && !seen.has(id)) {
      seen.add(id);
      clean.push(id);
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(PUBLISHED_WEB_CATALOG_CHANGED_EVENT, { detail: { ids: clean } })
    );
  }
  return clean;
}

export function storefrontProductToPosProduct(sp: StorefrontProduct): Product {
  return {
    id: sp.id,
    name: sp.name,
    nameEn: sp.nameEn || sp.name,
    categoryId: sp.categoryId || 'general',
    price: Number.isFinite(Number(sp.price)) ? Number(sp.price) : 0,
    costPrice: 0,
    stock: Number.isFinite(Number(sp.stock)) ? Number(sp.stock) : 0,
    lowStockThreshold: 0,
    sku: '',
    barcode: sp.barcode || '',
    unitType: sp.unitType || 'piece',
    published: true,
    ...(() => {
      const img = (sp.image_url || sp.imageUrl || sp.imageBase64 || sp.image || '').trim();
      if (!img) return {};
      if (img.startsWith('data:image/')) {
        return { imageBase64: img, image: img };
      }
      if (/^https?:\/\//i.test(img)) {
        return { image_url: img, imageUrl: img, image: img };
      }
      return { image: img };
    })(),
    ...(sp.color ? { color: sp.color } : {}),
    ...(sp.variants
      ? {
          variants: sp.variants.map((v) => ({
            id: v.id,
            name: v.name,
            sku: '',
            price: Number.isFinite(Number(v.price)) ? Number(v.price) : 0,
            stock: Number.isFinite(Number(v.stock)) ? Number(v.stock) : 0
          }))
        }
      : {}),
    updatedAt: typeof sp.updatedAt === 'number' ? sp.updatedAt : Date.now()
  };
}

export function posProductToStorefrontProduct(p: Product): StorefrontProduct {
  const explicitHttpUrl = [p.image_url, p.imageUrl, p.image]
    .find((u) => typeof u === 'string' && /^https?:\/\//i.test(u.trim()))
    ?.trim();
  const base64Img = [p.imageBase64, p.image]
    .find((u) => typeof u === 'string' && u.trim().startsWith('data:image/'))
    ?.trim();
  const displayImage = explicitHttpUrl || base64Img || (p.image || '').trim();

  return {
    id: normalizePublicProductId(p.id),
    name: p.name,
    ...(p.nameEn ? { nameEn: p.nameEn } : {}),
    ...(p.barcode ? { barcode: p.barcode } : {}),
    categoryId: p.categoryId || 'general',
    price: Number.isFinite(Number(p.price)) ? Number(p.price) : 0,
    stock: Number.isFinite(Number(p.stock)) ? Math.max(0, Number(p.stock)) : 0,
    unitType: p.unitType || 'piece',
    published: true,
    ...(base64Img ? { imageBase64: base64Img } : {}),
    ...(explicitHttpUrl ? { imageUrl: explicitHttpUrl, image_url: explicitHttpUrl } : {}),
    ...(displayImage ? { image: displayImage } : {}),
    ...(p.color ? { color: p.color } : {}),
    ...(p.variants
      ? {
          variants: p.variants.map((v) => ({
            id: v.id,
            name: v.name,
            price: Number.isFinite(Number(v.price)) ? Number(v.price) : 0,
            stock: Number.isFinite(Number(v.stock)) ? Number(v.stock) : 0
          }))
        }
      : {}),
    updatedAt: typeof p.updatedAt === 'number' ? p.updatedAt : Date.now()
  };
}

export function resolvePublishedProductsList(
  allProducts: Product[],
  publishedIds: string[] = [],
  fallbackRemoteProducts?: Product[]
): Product[] {
  const ids = Array.isArray(publishedIds) ? publishedIds : [];
  const byId = new Map<string, Product>();
  if (Array.isArray(fallbackRemoteProducts)) {
    for (const rp of fallbackRemoteProducts) {
      if (rp && rp.id && !isSyntheticOrDemoProduct(rp)) {
        byId.set(rp.id, rp);
      }
    }
  }
  for (const p of allProducts) {
    if (p && p.id && !isSyntheticOrDemoProduct(p)) {
      byId.set(p.id, p);
    }
  }

  const out: Product[] = [];
  for (const id of ids) {
    const matched = byId.get(id);
    if (matched) {
      out.push(matched);
    }
  }
  return out;
}

async function preparePublishedPosProduct(p: Product): Promise<Product> {
  const explicitHttpUrl = [p.image_url, p.imageUrl, p.image]
    .find((u) => typeof u === 'string' && /^https?:\/\//i.test(u.trim()) && u.trim().length <= 2048)
    ?.trim();

  let imageBase64 = '';
  if (!explicitHttpUrl) {
    let rawCandidate = (p.imageBase64 || p.image || p.imageUrl || '').trim();
    if (!rawCandidate || (!/^https?:\/\//i.test(rawCandidate) && !rawCandidate.startsWith('data:'))) {
      try {
        const cachedOfflineImg = await loadCachedProductImageFromIDB(p.id, rawCandidate);
        if (cachedOfflineImg) {
          rawCandidate = cachedOfflineImg.trim();
        }
      } catch {
        // Ignore IndexedDB unavailability
      }
    }

    if (rawCandidate && rawCandidate.startsWith('data:image/')) {
      try {
        const compressed = await compressImageToFirestoreBase64(rawCandidate, 300, MAX_PRODUCT_IMAGE_BYTES);
        if (compressed && compressed.startsWith('data:image/')) {
          imageBase64 = compressed;
        }
      } catch {
        imageBase64 = rawCandidate;
      }
    }
  }

  const resolvedImg = explicitHttpUrl || imageBase64 || p.image;
  return {
    ...p,
    published: true,
    updatedAt: Date.now(),
    ...(resolvedImg ? { image: resolvedImg } : {}),
    ...(explicitHttpUrl ? { imageUrl: explicitHttpUrl, image_url: explicitHttpUrl } : {}),
    ...(imageBase64 ? { imageBase64 } : {})
  };
}

function notifyCatalogBroadcast(productsCount: number): void {
  if (typeof window === 'undefined') return;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(REMOTE_CATALOG_BROADCAST_CHANNEL);
      bc.postMessage({
        type: 'CATALOG_UPDATED',
        generatedAt: new Date().toISOString(),
        productsCount
      });
      bc.close();
    }
  } catch {
    // ignore BroadcastChannel errors
  }
}

export function writeLocalPublicCatalogSnapshot(params: {
  publishedProducts: Product[];
  categories: Category[];
  zones: DeliveryZone[];
  settings: StoreSettings;
  currencySymbol: string;
}): SharedCatalogPayload {
  const activeZones = (params.zones || []).filter((z) => z.active);
  const safeZones = activeZones.length > 0 ? activeZones : DEFAULT_DELIVERY_ZONES;
  const websitePhoto = (params.settings.websiteImage || params.settings.storeLogo || '').trim();
  const cleanAddress = (params.settings.address || '').trim();
  const cleanDescription = (params.settings.storeDescription || '').trim();

  return {
    storeName: params.settings.storeName || 'متجر Kadi POS',
    phone: params.settings.phone || '',
    whatsappPhone: params.settings.whatsappBusinessPhone || params.settings.phone || '',
    ...(cleanAddress ? { storeAddress: cleanAddress } : {}),
    ...(cleanDescription ? { storeDescription: cleanDescription } : {}),
    ...(websitePhoto ? { storeImage: websitePhoto } : {}),
    currencySymbol: params.currencySymbol || 'د.م',
    zones: safeZones,
    products: params.publishedProducts.map((p) => ({
      id: p.id,
      name: p.name,
      price: Number(p.price || 0),
      costPrice: Number(p.costPrice || 0),
      stock: Number(p.stock || 0),
      image: p.image_url || p.imageUrl || p.image || p.imageBase64,
      ...(p.image_url ? { image_url: p.image_url } : {}),
      ...(p.imageBase64 ? { imageBase64: p.imageBase64 } : {}),
      ...(p.imageUrl ? { imageUrl: p.imageUrl } : {}),
      unitType: p.unitType,
      ...(p.categoryId ? { categoryId: p.categoryId } : {})
    })) as SharedCatalogPayload['products'],
    generatedAt: new Date().toISOString()
  };
}

export const STORE_PROFILE_STORAGE_KEY = 'kadi_store_profile_v1';

export function saveStoreProfileToLocalStorage(settings: StoreSettings): void {
  if (typeof window === 'undefined') return;
  try {
    const profile = {
      storeName: settings.storeName || 'Kadi POS',
      storePhone: settings.whatsappBusinessPhone || settings.phone || '',
      storeAddress: settings.address || '',
      storeImage: settings.websiteImage || settings.storeLogo || '',
      storeDescription: settings.storeDescription || '',
      currency: settings.currency || 'د.م',
      updatedAt: Date.now()
    };
    localStorage.setItem(STORE_PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

export function loadStoreProfileFromLocalStorage(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORE_PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
    const rawSettings = localStorage.getItem('kadi_pos_settings') || localStorage.getItem('kadi_settings');
    if (rawSettings) {
      const s = JSON.parse(rawSettings);
      if (s && typeof s === 'object') {
        return {
          storeName: s.storeName || '',
          storePhone: s.whatsappBusinessPhone || s.phone || '',
          storeAddress: s.address || '',
          storeImage: s.websiteImage || s.storeLogo || '',
          storeDescription: s.storeDescription || '',
          currency: s.currency || 'د.م'
        };
      }
    }
    return {};
  } catch {
    return {};
  }
}

/**
 * Fetch live storefront catalog directly from Supabase `kadi_products` (pure products only).
 * Store profile info is loaded from local settings / localStorage.
 */
export async function fetchLiveStorefrontFromSupabase(options?: {
  catalogId?: string | null;
  categories?: Category[];
  settings?: Partial<StoreSettings>;
  currencySymbol?: string;
}): Promise<StorefrontCatalog> {
  if (typeof window !== 'undefined' && 'caches' in window) {
    caches.keys().then((names) => {
      names.forEach((name) => caches.delete(name));
    }).catch(() => {});
  }

  const res = await fetchProductsFromSupabase();
  if (!res.success) {
    throw new Error(res.error || formatSupabaseSyncError('network', true));
  }

  const localProfile = loadStoreProfileFromLocalStorage();
  const displayProducts = res.products.filter((p) => p.id !== '__store_metadata__');

  const storeName = (localProfile.storeName || options?.settings?.storeName || 'Kadi POS').trim() || 'Kadi POS';
  const storePhone = (localProfile.storePhone || options?.settings?.whatsappBusinessPhone || options?.settings?.phone || '').trim();
  const storeAddress = (localProfile.storeAddress || options?.settings?.address || '').trim();
  const storeImage = (localProfile.storeImage || options?.settings?.websiteImage || options?.settings?.storeLogo || '').trim();
  const storeDescription = (localProfile.storeDescription || options?.settings?.storeDescription || '').trim();
  const currency = resolveCurrencyLabel(localProfile.currency || options?.settings?.currency || options?.currencySymbol);

  const categories = (options?.categories || [])
    .filter((c) => c && c.id && c.id !== 'cat-all')
    .map((c) => ({
      id: c.id,
      name: c.name,
      ...(c.nameEn ? { nameEn: c.nameEn } : {}),
      ...(c.color ? { color: c.color } : {})
    }));

  return {
    catalogId: (options?.catalogId || DEFAULT_PUBLIC_CATALOG_ID).trim() || DEFAULT_PUBLIC_CATALOG_ID,
    storeName,
    ...(storeAddress ? { storeAddress } : {}),
    ...(storePhone ? { storePhone } : {}),
    ...(storeImage ? { storeImage } : {}),
    ...(storeDescription ? { storeDescription } : {}),
    currency,
    categories,
    products: displayProducts.map(posProductToStorefrontProduct),
    sourceDocId: 'kadi_products',
    sourceLastUpdated: Date.now(),
    isPublished: true
  };
}

/**
 * Publish ONE single product offline-first and push to Supabase `kadi_products` with `published: true`.
 */
export async function syncSingleProductToWebCatalog(params: {
  product: Product;
  allPublishedProducts: Product[];
  categories: Category[];
  zones: DeliveryZone[];
  settings: StoreSettings;
  currencySymbol: string;
  storeDocId?: string;
  catalogId?: string;
}): Promise<{
  publishedProduct: Product;
  cloudSynced: boolean;
  verified?: boolean;
  catalogId?: string;
  error?: string;
}> {
  saveStoreProfileToLocalStorage(params.settings);
  const prepared = await preparePublishedPosProduct(params.product);
  enqueueSupabasePendingSyncId(prepared.id);
  notifyCatalogBroadcast(params.allPublishedProducts.length || 1);

  const pushRes = await pushSingleProductToSupabase(prepared);
  return {
    publishedProduct: {
      ...prepared,
      ...(pushRes.imageBase64 ? { imageBase64: pushRes.imageBase64 } : {}),
      ...(pushRes.imageUrl ? { imageUrl: pushRes.imageUrl, image_url: pushRes.imageUrl } : {}),
      published: true
    },
    cloudSynced: pushRes.cloudSynced,
    verified: pushRes.cloudSynced,
    catalogId: params.catalogId || DEFAULT_PUBLIC_CATALOG_ID,
    ...(pushRes.error ? { error: pushRes.error } : {})
  };
}

/**
 * Unpublish / remove ONE product from Supabase web catalog (`kadi_products`).
 */
export async function removeProductFromWebCatalog(params: {
  productId: string;
  remainingPublishedProducts: Product[];
  categories: Category[];
  zones: DeliveryZone[];
  settings: StoreSettings;
  currencySymbol: string;
  catalogId?: string;
}): Promise<{
  publishedProducts: Product[];
  cloudSynced: boolean;
  catalogId?: string;
  error?: string;
}> {
  notifyCatalogBroadcast(params.remainingPublishedProducts.length);
  const res = await pushDeletedProductToSupabase({
    id: params.productId,
    deletedAt: Date.now()
  });

  return {
    publishedProducts: params.remainingPublishedProducts,
    cloudSynced: res.success,
    catalogId: params.catalogId || DEFAULT_PUBLIC_CATALOG_ID,
    ...(res.error ? { error: res.error } : {})
  };
}

/**
 * Publish batch / catalog changes offline-first and push to Supabase `kadi_products`.
 */
export async function syncPublishedWebCatalog(params: {
  allProducts: Product[];
  categories: Category[];
  zones: DeliveryZone[];
  settings: StoreSettings;
  currencySymbol: string;
  publishedIds?: string[];
  targetProductIds?: string[];
  unpublishProductIds?: string[];
  storeDocId?: string;
  fallbackRemoteProducts?: Product[];
  catalogId?: string;
}): Promise<{
  publishedProducts: Product[];
  cloudSynced: boolean;
  verified?: boolean;
  catalogId?: string;
  error?: string;
}> {
  saveStoreProfileToLocalStorage(params.settings);
  const activeIds = params.publishedIds ?? [];
  const resolved = resolvePublishedProductsList(
    params.allProducts,
    activeIds,
    params.fallbackRemoteProducts
  );

  const targetIdSet =
    params.targetProductIds !== undefined ? new Set(params.targetProductIds) : null;
  const productsToPrepare = targetIdSet
    ? resolved.filter((p) => targetIdSet.has(p.id))
    : resolved;

  const preparedToPush: Product[] = [];
  for (const product of productsToPrepare) {
    if (isSyntheticOrDemoProduct(product)) continue;
    preparedToPush.push(await preparePublishedPosProduct(product));
  }

  const unpublishUpdates: Product[] = [];
  if (Array.isArray(params.unpublishProductIds) && params.unpublishProductIds.length > 0) {
    const unpubSet = new Set(params.unpublishProductIds);
    for (const p of params.allProducts) {
      if (unpubSet.has(p.id) && !isSyntheticOrDemoProduct(p)) {
        unpublishUpdates.push({
          ...p,
          published: false,
          updatedAt: Date.now()
        });
      }
    }
  }

  const allUpdates = [...preparedToPush, ...unpublishUpdates];
  if (allUpdates.length > 0) {
    enqueueSupabasePendingSyncIds(allUpdates.map((p) => p.id));
  }

  const pushRes =
    allUpdates.length > 0
      ? await pushProductsBatchToSupabase(allUpdates)
      : { cloudSynced: true, savedCount: 0 };

  const preparedById = new Map(preparedToPush.map((p) => [p.id, p]));
  const updatedPublishedProducts = resolved.map((p) => preparedById.get(p.id) || p);

  notifyCatalogBroadcast(updatedPublishedProducts.length);

  return {
    publishedProducts: updatedPublishedProducts,
    cloudSynced: pushRes.cloudSynced,
    verified: pushRes.cloudSynced,
    catalogId: params.catalogId || DEFAULT_PUBLIC_CATALOG_ID,
    ...(pushRes.error ? { error: pushRes.error } : {})
  };
}
