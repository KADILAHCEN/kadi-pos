import { auth, ensureFirebaseAuthSession } from '../firebase';
import { Category, DeliveryZone, Product, StoreSettings } from '../types';
import { uploadProductImageToStorage } from './imageUtils';
import {
  DEFAULT_DELIVERY_ZONES,
  PUBLIC_CATALOG_SNAPSHOT_KEY,
  SharedCatalogPayload
} from './remoteCatalog';
import {
  DEFAULT_PUBLIC_CATALOG_ID,
  deleteLegacyPublicCatalogMain,
  ensurePublicCatalogHeaderDoc,
  normalizePublicCatalogId,
  normalizePublicProductId,
  publishSingleProductToCatalog,
  resolveCurrencyLabel,
  unpublishSingleProductFromCatalog
} from '../website/catalogService';
import { StorefrontCatalog, StorefrontProduct } from '../website/types';
import { isSyntheticOrDemoProduct } from './defaultProductsCleanup';
import { isCloudAuthenticatedUser } from './firestoreSync';
import { loadCachedProductImageFromIDB } from './storage';

export const PUBLISHED_WEB_IDS_KEY = 'kadi_pos_published_web_product_ids_v1';
export const REMOTE_CATALOG_BROADCAST_CHANNEL = 'kadi_pos_remote_catalog';
export const PUBLISHED_WEB_CATALOG_CHANGED_EVENT = 'kadi:published-web-catalog-changed';

export function hasCuratedWebCatalog(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(PUBLISHED_WEB_IDS_KEY) !== null;
  } catch {
    return false;
  }
}

export function loadPublishedWebProductIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PUBLISHED_WEB_IDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of parsed) {
      if (typeof item === 'string') {
        const clean = item.trim();
        if (clean && !seen.has(clean)) {
          seen.add(clean);
          out.push(clean);
        }
      }
    }
    return out;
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
      window.localStorage.setItem(PUBLISHED_WEB_IDS_KEY, JSON.stringify(clean));
    } catch {
      // ignore storage quota errors
    }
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
    barcode: '',
    unitType: sp.unitType || 'piece',
    ...((sp.imageUrl || sp.image) ? { image: sp.imageUrl || sp.image, imageUrl: sp.imageUrl || sp.image } : {}),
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

export function resolvePublishedProductsList(
  allProducts: Product[],
  publishedIds?: string[],
  fallbackRemoteProducts?: Product[]
): Product[] {
  const ids = publishedIds ?? loadPublishedWebProductIds();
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

async function prepareSingleWebStorefrontProduct(
  p: Product,
  storeDocId: string,
  catalogId: string = DEFAULT_PUBLIC_CATALOG_ID
): Promise<StorefrontProduct> {
  const safeId = normalizePublicProductId(p.id);
  let imageUrl = '';
  let rawCandidate = (p.imageUrl || p.image || '').trim();

  if (!rawCandidate || (!/^https?:\/\//i.test(rawCandidate) && !rawCandidate.startsWith('data:'))) {
    try {
      const cachedOfflineImg = await loadCachedProductImageFromIDB(p.id, rawCandidate);
      if (cachedOfflineImg) {
        rawCandidate = cachedOfflineImg.trim();
      }
    } catch {
      // Ignore IndexedDB unavailability in non-browser/SSR contexts
    }
  }

  if (/^https?:\/\//i.test(rawCandidate) && rawCandidate.length <= 2048) {
    imageUrl = rawCandidate;
  } else if (rawCandidate && (rawCandidate.startsWith('data:') || rawCandidate.startsWith('blob:'))) {
    try {
      imageUrl = await uploadProductImageToStorage({
        storeId: storeDocId,
        productId: safeId,
        imageSource: rawCandidate,
        timeoutMs: 20_000,
        storagePathOverride: `public_catalog/${catalogId}/products/${safeId}.jpg`
      });
    } catch {
      // Fallback: try default /stores/{storeId}/products/{id}.jpg path if public_catalog Storage rule isn't deployed yet
      try {
        imageUrl = await uploadProductImageToStorage({
          storeId: storeDocId,
          productId: safeId,
          imageSource: rawCandidate,
          timeoutMs: 20_000
        });
      } catch (storageErr) {
        console.error('Failed to upload product image to Firebase Storage:', storageErr);
        imageUrl = '';
      }
    }
  }

  return {
    id: safeId,
    name: p.name.slice(0, 160),
    ...(p.nameEn ? { nameEn: p.nameEn.slice(0, 160) } : {}),
    categoryId: p.categoryId || 'general',
    price: Number.isFinite(p.price) ? Number(Number(p.price).toFixed(2)) : 0,
    stock: Number.isFinite(p.stock) ? Math.max(0, Number(Number(p.stock).toFixed(3))) : 0,
    unitType: p.unitType || 'piece',
    ...(imageUrl ? { imageUrl, image: imageUrl } : {}),
    ...(p.color ? { color: p.color } : {}),
    ...(p.variants && p.variants.length > 0
      ? {
          variants: p.variants.slice(0, 20).map((v) => ({
            id: v.id,
            name: v.name,
            price: Number.isFinite(v.price) ? Number(v.price) : 0,
            stock: Number.isFinite(v.stock) ? Number(v.stock) : 0
          }))
        }
      : {}),
    ...(typeof p.updatedAt === 'number' ? { updatedAt: p.updatedAt } : {})
  };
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

  const payload: SharedCatalogPayload = {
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
      image: p.imageUrl || p.image,
      ...(p.imageUrl || p.image ? { imageUrl: p.imageUrl || p.image } : {}),
      unitType: p.unitType,
      ...(p.categoryId ? { categoryId: p.categoryId } : {})
    })) as SharedCatalogPayload['products'],
    generatedAt: new Date().toISOString()
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PUBLIC_CATALOG_SNAPSHOT_KEY, JSON.stringify(payload));
    } catch {
      try {
        const slimPayload: SharedCatalogPayload = {
          ...payload,
          storeImage:
            payload.storeImage && payload.storeImage.length < 70_000
              ? payload.storeImage
              : undefined,
          products: payload.products.map((p) => ({
            ...p,
            image: p.image && p.image.startsWith('http') ? p.image : undefined
          }))
        };
        window.localStorage.setItem(PUBLIC_CATALOG_SNAPSHOT_KEY, JSON.stringify(slimPayload));
      } catch {
        // ignore
      }
    }

    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel(REMOTE_CATALOG_BROADCAST_CHANNEL);
        bc.postMessage({
          type: 'CATALOG_UPDATED',
          generatedAt: payload.generatedAt,
          productsCount: payload.products.length
        });
        bc.close();
      }
    } catch {
      // ignore BroadcastChannel errors
    }
  }

  return payload;
}

async function buildStorefrontCatalogHeader(params: {
  categories: Category[];
  settings: StoreSettings;
  currencySymbol: string;
  storeDocId: string;
  ownerUid: string;
  catalogId: string;
}): Promise<StorefrontCatalog> {
  const storefrontCategories = (params.categories || [])
    .filter((c) => c && c.id && c.id !== 'cat-all')
    .slice(0, 200)
    .map((c) => ({
      id: c.id,
      name: c.name,
      ...(c.nameEn ? { nameEn: c.nameEn } : {}),
      ...(c.color ? { color: c.color } : {})
    }));

  let storeImageUrl = (params.settings.websiteImage || params.settings.storeLogo || '').trim();
  if (storeImageUrl && (storeImageUrl.startsWith('data:') || storeImageUrl.startsWith('blob:'))) {
    try {
      storeImageUrl = await uploadProductImageToStorage({
        storeId: params.storeDocId,
        productId: 'store_cover',
        imageSource: storeImageUrl,
        timeoutMs: 10_000,
        storagePathOverride: `public_catalog/${params.catalogId}/products/store_cover.jpg`
      });
    } catch {
      storeImageUrl = '';
    }
  } else if (!/^https?:\/\//i.test(storeImageUrl)) {
    storeImageUrl = '';
  }

  const cleanAddress = (params.settings.address || '').trim();
  const cleanPhone = (params.settings.whatsappBusinessPhone || params.settings.phone || '').trim();
  const cleanDescription = (params.settings.storeDescription || '').trim();

  return {
    catalogId: params.catalogId,
    storeName: (params.settings.storeName || 'Kadi POS').trim() || 'Kadi POS',
    ...(cleanAddress ? { storeAddress: cleanAddress } : {}),
    ...(cleanPhone ? { storePhone: cleanPhone } : {}),
    ...(storeImageUrl ? { storeImage: storeImageUrl } : {}),
    ...(cleanDescription ? { storeDescription: cleanDescription.slice(0, 500) } : {}),
    currency: resolveCurrencyLabel(params.settings.currency || params.currencySymbol),
    categories: storefrontCategories,
    products: [],
    sourceDocId: params.storeDocId,
    sourceLastUpdated: Date.now(),
    isPublished: true,
    ownerUid: params.ownerUid
  };
}

/**
 * Publish ONE single product to Firestore `/public_catalog/{catalogId}/products/{productId}`
 * with a 400x400 image stored in Firebase Storage (never in Firestore).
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
  catalogId?: string;
  error?: string;
}> {
  writeLocalPublicCatalogSnapshot({
    publishedProducts: params.allPublishedProducts,
    categories: params.categories,
    zones: params.zones,
    settings: params.settings,
    currencySymbol: params.currencySymbol
  });

  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
  if (!isOnline) {
    return {
      publishedProduct: params.product,
      cloudSynced: false,
      error: 'unavailable: لا يوجد اتصال بالإنترنت — تم التحديث محلياً فقط'
    };
  }

  try {
    const user = isCloudAuthenticatedUser(auth.currentUser)
      ? auth.currentUser
      : await ensureFirebaseAuthSession();
    const targetCatalogId = normalizePublicCatalogId(params.catalogId);
    const targetStoreId = params.storeDocId || `store_${user.uid}`;

    const header = await buildStorefrontCatalogHeader({
      categories: params.categories,
      settings: params.settings,
      currencySymbol: params.currencySymbol,
      storeDocId: targetStoreId,
      ownerUid: user.uid,
      catalogId: targetCatalogId
    });

    const sfProduct = await prepareSingleWebStorefrontProduct(
      params.product,
      targetStoreId,
      targetCatalogId
    );
    const { catalogId, product: savedSfProduct } = await publishSingleProductToCatalog({
      user,
      product: sfProduct,
      catalogId: targetCatalogId,
      storeId: targetStoreId,
      catalogHeader: header
    });

    const resolvedUrl = savedSfProduct.imageUrl || savedSfProduct.image || '';
    const syncedPosProduct: Product = {
      ...params.product,
      ...(resolvedUrl ? { image: resolvedUrl, imageUrl: resolvedUrl } : {}),
      updatedAt: savedSfProduct.updatedAt || Date.now()
    };

    return {
      publishedProduct: syncedPosProduct,
      cloudSynced: true,
      catalogId
    };
  } catch (err) {
    return {
      publishedProduct: params.product,
      cloudSynced: false,
      error: err instanceof Error ? err.message : String(err)
    };
  }
}

/**
 * Remove ONE product from Firestore `/public_catalog/{catalogId}/products/{productId}`.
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
  writeLocalPublicCatalogSnapshot({
    publishedProducts: params.remainingPublishedProducts,
    categories: params.categories,
    zones: params.zones,
    settings: params.settings,
    currencySymbol: params.currencySymbol
  });

  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
  if (!isOnline) {
    return {
      publishedProducts: params.remainingPublishedProducts,
      cloudSynced: false
    };
  }

  try {
    if (!isCloudAuthenticatedUser(auth.currentUser)) {
      await ensureFirebaseAuthSession();
    }
    const targetCatalogId = await unpublishSingleProductFromCatalog(
      params.catalogId,
      params.productId
    );
    return {
      publishedProducts: params.remainingPublishedProducts,
      cloudSynced: true,
      catalogId: targetCatalogId
    };
  } catch (err) {
    return {
      publishedProducts: params.remainingPublishedProducts,
      cloudSynced: false,
      error: err instanceof Error ? err.message : String(err)
    };
  }
}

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
  catalogId?: string;
  error?: string;
}> {
  const activeIds = params.publishedIds ?? loadPublishedWebProductIds();
  const publishedProducts = resolvePublishedProductsList(
    params.allProducts,
    activeIds,
    params.fallbackRemoteProducts
  );

  // 1. Always update immediate local browser/PWA snapshot + BroadcastChannel first
  writeLocalPublicCatalogSnapshot({
    publishedProducts,
    categories: params.categories,
    zones: params.zones,
    settings: params.settings,
    currencySymbol: params.currencySymbol
  });

  // 2. Publish to Firestore `/public_catalog/storefront/products/{productId}` one product at a time
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
  if (!isOnline) {
    return {
      publishedProducts,
      cloudSynced: false
    };
  }

  try {
    const user = isCloudAuthenticatedUser(auth.currentUser)
      ? auth.currentUser
      : await ensureFirebaseAuthSession();
    const targetCatalogId = normalizePublicCatalogId(params.catalogId);
    const targetStoreId = params.storeDocId || `store_${user.uid}`;

    await deleteLegacyPublicCatalogMain();

    const header = await buildStorefrontCatalogHeader({
      categories: params.categories,
      settings: params.settings,
      currencySymbol: params.currencySymbol,
      storeDocId: targetStoreId,
      ownerUid: user.uid,
      catalogId: targetCatalogId
    });

    await ensurePublicCatalogHeaderDoc({
      user,
      catalog: header,
      catalogId: targetCatalogId
    });

    const targetIdSet =
      params.targetProductIds !== undefined ? new Set(params.targetProductIds) : null;
    const productsToPush = targetIdSet
      ? publishedProducts.filter((p) => targetIdSet.has(p.id))
      : publishedProducts;

    const syncedById = new Map<string, Product>();
    for (const product of productsToPush) {
      if (isSyntheticOrDemoProduct(product)) continue;
      const sfProduct = await prepareSingleWebStorefrontProduct(
        product,
        targetStoreId,
        targetCatalogId
      );
      const { product: savedSf } = await publishSingleProductToCatalog({
        user,
        product: sfProduct,
        catalogId: targetCatalogId,
        storeId: targetStoreId,
        catalogHeader: header,
        skipHeaderEnsure: true,
        skipLegacyCleanup: true
      });
      const resolvedSfUrl = savedSf.imageUrl || savedSf.image || '';
      if (resolvedSfUrl) {
        syncedById.set(product.id, {
          ...product,
          image: resolvedSfUrl,
          imageUrl: resolvedSfUrl,
          updatedAt: savedSf.updatedAt || Date.now()
        });
      }
    }

    if (Array.isArray(params.unpublishProductIds)) {
      for (const removeId of params.unpublishProductIds) {
        await unpublishSingleProductFromCatalog(targetCatalogId, removeId).catch(() => {});
      }
    }

    const updatedPublishedProducts = publishedProducts.map((p) => syncedById.get(p.id) || p);

    return {
      publishedProducts: updatedPublishedProducts,
      cloudSynced: true,
      catalogId: targetCatalogId
    };
  } catch (err) {
    return {
      publishedProducts,
      cloudSynced: false,
      error: err instanceof Error ? err.message : String(err)
    };
  }
}
