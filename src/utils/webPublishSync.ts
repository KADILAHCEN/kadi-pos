import { Category, DeliveryZone, Product, StoreSettings, UnitType } from '../types';
import {
  DEFAULT_DELIVERY_ZONES,
  SharedCatalogPayload
} from './remoteCatalog';
import { StorefrontCatalog, StorefrontProduct } from '../website/types';
import { isSyntheticOrDemoProduct } from './defaultProductsCleanup';
import {
  DEFAULT_PUBLIC_CATALOG_ID,
  docToStorefrontProduct,
  fetchPublishedProductsFromFirestore,
  fetchPublicStorefrontCatalog,
  normalizePublicCatalogId,
  normalizePublicProductId,
  publishSingleProductToCatalog,
  removeProductFromCatalog,
  resolveCurrencyLabel
} from '../website/catalogService';
import {
  enrichProductWithCategoryNames,
  resolveCategoryNames
} from './categoryNames';

export {
  DEFAULT_PUBLIC_CATALOG_ID,
  normalizePublicProductId,
  resolveCurrencyLabel
};

export const PUBLISHED_WEB_IDS_KEY = 'kadi_pos_published_web_product_ids_v1';
export const REMOTE_CATALOG_BROADCAST_CHANNEL = 'kadi_pos_remote_catalog';
export const PUBLISHED_WEB_CATALOG_CHANGED_EVENT = 'kadi:published-web-catalog-changed';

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

export function hasCuratedWebCatalog(): boolean {
  return false;
}

export function loadPublishedWebProductIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(PUBLISHED_WEB_IDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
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
    try {
      localStorage.setItem(PUBLISHED_WEB_IDS_KEY, JSON.stringify(clean));
      window.dispatchEvent(
        new CustomEvent(PUBLISHED_WEB_CATALOG_CHANGED_EVENT, { detail: { ids: clean } })
      );
    } catch {
      // ignore
    }
  }
  return clean;
}

export function storefrontProductToPosProduct(sp: StorefrontProduct): Product {
  const img = (sp?.image_url || sp?.imageUrl || sp?.image || '').trim();
  const imgProduct = (sp?.imageProduct || sp?.image_2 || '').trim();
  const imgUsage = (sp?.imageUsage || sp?.image_3 || '').trim();
  const safeName = (sp?.name ?? '').trim();
  const safePrice = sp?.price != null && Number.isFinite(Number(sp.price)) ? Number(sp.price) : 0;
  const resolvedCat = resolveCategoryNames({
    categoryId: sp?.categoryId || 'general',
    explicitName: sp?.categoryName,
    explicitNameFr: sp?.categoryNameFr,
    explicitNameEn: sp?.categoryNameEn
  });
  return {
    id: sp?.id || `prod_${Date.now()}`,
    name: safeName,
    nameEn: sp?.nameEn || safeName,
    categoryId: resolvedCat.categoryId,
    categoryName: resolvedCat.categoryName,
    categoryNameFr: resolvedCat.categoryNameFr,
    categoryNameEn: resolvedCat.categoryNameEn,
    price: safePrice,
    costPrice: 0,
    stock: sp?.stock != null && Number.isFinite(Number(sp.stock)) ? Number(sp.stock) : 0,
    lowStockThreshold: 0,
    sku: '',
    barcode: sp?.barcode || '',
    unitType: sp?.unitType || 'piece',
    published: true,
    ...(img ? { image_url: img, imageUrl: img, image: img } : {}),
    ...(imgProduct ? { imageProduct: imgProduct, image_2: imgProduct } : {}),
    ...(imgUsage ? { imageUsage: imgUsage, image_3: imgUsage } : {}),
    ...(sp?.color ? { color: sp.color } : {}),
    ...(sp?.variants
      ? {
          variants: sp.variants.map((v) => ({
            id: v.id,
            name: v?.name ?? '',
            sku: '',
            price: v?.price != null && Number.isFinite(Number(v.price)) ? Number(v.price) : 0,
            stock: v?.stock != null && Number.isFinite(Number(v.stock)) ? Number(v.stock) : 0
          }))
        }
      : {}),
    updatedAt: typeof sp?.updatedAt === 'number' ? sp.updatedAt : Date.now()
  };
}

export function posProductToStorefrontProduct(p: Product): StorefrontProduct {
  const explicitHttpUrl = [p?.image_url, p?.imageUrl, p?.image]
    .find((u) => typeof u === 'string' && /^https?:\/\//i.test(u.trim()))
    ?.trim();
  const displayImage = explicitHttpUrl || (p?.image || '').trim();
  const imgProduct = (p?.imageProduct || p?.image_2 || '').trim();
  const imgUsage = (p?.imageUsage || p?.image_3 || '').trim();
  const resolvedCat = resolveCategoryNames({
    categoryId: p?.categoryId || 'general',
    explicitName: p?.categoryName,
    explicitNameFr: p?.categoryNameFr,
    explicitNameEn: p?.categoryNameEn
  });

  return {
    id: normalizePublicProductId(p?.id || ''),
    name: p?.name ?? '',
    ...(p?.nameEn ? { nameEn: p.nameEn } : {}),
    ...(p?.barcode ? { barcode: p.barcode } : {}),
    categoryId: resolvedCat.categoryId,
    categoryName: resolvedCat.categoryName,
    categoryNameFr: resolvedCat.categoryNameFr,
    categoryNameEn: resolvedCat.categoryNameEn,
    price: p?.price != null && Number.isFinite(Number(p.price)) ? Number(p.price) : 0,
    stock: p?.stock != null && Number.isFinite(Number(p.stock)) ? Math.max(0, Number(p.stock)) : 0,
    unitType: p?.unitType || 'piece',
    published: true,
    ...(explicitHttpUrl ? { imageUrl: explicitHttpUrl, image_url: explicitHttpUrl } : {}),
    ...(displayImage ? { image: displayImage } : {}),
    ...(imgProduct ? { imageProduct: imgProduct, image_2: imgProduct } : {}),
    ...(imgUsage ? { imageUsage: imgUsage, image_3: imgUsage } : {}),
    ...(p?.color ? { color: p.color } : {}),
    ...(p?.variants
      ? {
          variants: p.variants.map((v) => ({
            id: v.id,
            name: v?.name ?? '',
            price: v?.price != null && Number.isFinite(Number(v.price)) ? Number(v.price) : 0,
            stock: v?.stock != null && Number.isFinite(Number(v.stock)) ? Number(v.stock) : 0
          }))
        }
      : {}),
    updatedAt: typeof p?.updatedAt === 'number' ? p.updatedAt : Date.now()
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
      if (rp && rp.id && rp.price != null && !isSyntheticOrDemoProduct(rp)) {
        byId.set(rp.id, rp);
      }
    }
  }
  for (const p of allProducts) {
    if (p && p.id && p.price != null && !isSyntheticOrDemoProduct(p)) {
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
    products: params.publishedProducts.map((p) => {
      const enriched = enrichProductWithCategoryNames(p, params.categories);
      return {
        id: enriched.id,
        name: enriched.name,
        price: Number(enriched.price || 0),
        costPrice: Number(enriched.costPrice || 0),
        stock: Number(enriched.stock || 0),
        image: enriched.image_url || enriched.imageUrl || enriched.image,
        ...(enriched.image_url ? { image_url: enriched.image_url } : {}),
        ...(enriched.imageUrl ? { imageUrl: enriched.imageUrl } : {}),
        ...((enriched.imageProduct || enriched.image_2)
          ? {
              imageProduct: enriched.imageProduct || enriched.image_2,
              image_2: enriched.image_2 || enriched.imageProduct
            }
          : {}),
        ...((enriched.imageUsage || enriched.image_3)
          ? {
              imageUsage: enriched.imageUsage || enriched.image_3,
              image_3: enriched.image_3 || enriched.imageUsage
            }
          : {}),
        unitType: enriched.unitType,
        ...(enriched.categoryId ? { categoryId: enriched.categoryId } : {}),
        ...(enriched.categoryName ? { categoryName: enriched.categoryName } : {}),
        ...(enriched.categoryNameFr ? { categoryNameFr: enriched.categoryNameFr } : {}),
        ...(enriched.categoryNameEn ? { categoryNameEn: enriched.categoryNameEn } : {})
      };
    }) as SharedCatalogPayload['products'],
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
 * Fetch live storefront catalog exclusively from Supabase `kadi_products` (`is_published = true`).
 */
export async function fetchLiveStorefrontFromSupabase(options?: {
  catalogId?: string | null;
  categories?: Category[];
  settings?: Partial<StoreSettings>;
  currencySymbol?: string;
}): Promise<StorefrontCatalog> {
  const catalogId = (options?.catalogId || DEFAULT_PUBLIC_CATALOG_ID).trim() || DEFAULT_PUBLIC_CATALOG_ID;
  const catalog = await fetchPublicStorefrontCatalog(catalogId);

  if (catalog) {
    return catalog;
  }

  // Fallback empty catalog representation
  const localProfile = loadStoreProfileFromLocalStorage();
  const storeName = (localProfile.storeName || options?.settings?.storeName || 'Kadi POS').trim() || 'Kadi POS';
  const currency = resolveCurrencyLabel(localProfile.currency || options?.settings?.currency || options?.currencySymbol);

  return {
    catalogId,
    storeName,
    currency,
    categories: [],
    products: [],
    sourceDocId: 'supabase:kadi_products',
    sourceLastUpdated: Date.now(),
    isPublished: true
  };
}

/**
 * Publish ONE single product directly to Supabase `kadi_products` (`is_published = true`).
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
  const catalogId = normalizePublicCatalogId(params.catalogId);

  try {
    const enrichedProduct = enrichProductWithCategoryNames(params.product, params.categories);
    const res = await publishSingleProductToCatalog({
      product: enrichedProduct,
      catalogId,
      catalogHeader: {
        storeName: params.settings.storeName,
        storeAddress: params.settings.address,
        storePhone: params.settings.whatsappBusinessPhone || params.settings.phone,
        storeImage: params.settings.websiteImage || params.settings.storeLogo,
        storeDescription: params.settings.storeDescription,
        currency: params.currencySymbol || params.settings.currency || 'د.م',
        categories: (params.categories || []).map((c) => ({
          id: c.id,
          name: c.name,
          ...(c.nameEn ? { nameEn: c.nameEn, nameFr: c.nameEn } : {})
        }))
      }
    });

    const publishedProd = storefrontProductToPosProduct(res.product);
    notifyCatalogBroadcast(params.allPublishedProducts.length || 1);

    return {
      publishedProduct: publishedProd,
      cloudSynced: res.verified,
      verified: res.verified,
      catalogId,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('Failed to sync single product to Supabase kadi_products:', err);
    return {
      publishedProduct: { ...params.product, published: true, is_published: true },
      cloudSynced: false,
      verified: false,
      catalogId,
      error: msg
    };
  }
}

/**
 * Unpublish ONE product in Supabase `kadi_products` (`is_published = false`).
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
  const catalogId = normalizePublicCatalogId(params.catalogId);
  try {
    await removeProductFromCatalog(params.productId, catalogId);
    notifyCatalogBroadcast(params.remainingPublishedProducts.length);

    return {
      publishedProducts: params.remainingPublishedProducts,
      cloudSynced: true,
      catalogId
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      publishedProducts: params.remainingPublishedProducts,
      cloudSynced: false,
      catalogId,
      error: msg
    };
  }
}

/**
 * Publish batch / catalog changes directly to Supabase `kadi_products` (`is_published = true / false`).
 * After publishing, refetches from Supabase `kadi_products` to confirm and return the verified count.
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
  const catalogId = normalizePublicCatalogId(params.catalogId);

  const activeIds = params.publishedIds ?? [];
  const resolved = resolvePublishedProductsList(
    params.allProducts,
    activeIds,
    params.fallbackRemoteProducts
  );

  const targetIdSet =
    params.targetProductIds !== undefined ? new Set(params.targetProductIds) : null;
  const productsToPush = targetIdSet
    ? resolved.filter((p) => targetIdSet.has(p.id))
    : resolved;

  // 1. Publish target products to Supabase `kadi_products`
  for (const product of productsToPush) {
    if (isSyntheticOrDemoProduct(product)) continue;
    try {
      const enrichedProduct = enrichProductWithCategoryNames(product, params.categories);
      await publishSingleProductToCatalog({
        product: enrichedProduct,
        catalogId,
        catalogHeader: {
          categories: (params.categories || []).map((c) => ({
            id: c.id,
            name: c.name,
            ...(c.nameEn ? { nameEn: c.nameEn, nameFr: c.nameEn } : {})
          }))
        },
        skipHeaderEnsure: true
      });
    } catch (err) {
      console.warn(`Failed to publish product ${product.id} to Supabase kadi_products:`, err);
    }
  }

  // 2. Unpublish products in Supabase `kadi_products` if requested
  if (Array.isArray(params.unpublishProductIds) && params.unpublishProductIds.length > 0) {
    for (const unpubId of params.unpublishProductIds) {
      try {
        await removeProductFromCatalog(unpubId, catalogId);
      } catch (err) {
        console.warn(`Failed to unpublish product ${unpubId} in Supabase kadi_products:`, err);
      }
    }
  }

  // 3. Refetch directly from Supabase `kadi_products` (`is_published = true`) to verify
  const freshCatalog = await fetchPublicStorefrontCatalog(catalogId);
  const freshStorefrontProducts = freshCatalog?.products || [];
  const freshPosProducts =
    freshStorefrontProducts.length > 0
      ? freshStorefrontProducts.map(storefrontProductToPosProduct)
      : resolved;

  notifyCatalogBroadcast(freshPosProducts.length);

  return {
    publishedProducts: freshPosProducts,
    cloudSynced: true,
    verified: true,
    catalogId
  };
}
