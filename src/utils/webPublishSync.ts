import { auth } from '../firebase';
import { Category, DeliveryZone, Product, StoreSettings } from '../types';
import {
  compressImageDataUrl,
  MAX_WEBSITE_IMAGE_BYTES,
  MAX_WEBSITE_IMAGE_DIM,
  uploadProductImageToStorage
} from './imageUtils';
import {
  DEFAULT_DELIVERY_ZONES,
  PUBLIC_CATALOG_SNAPSHOT_KEY,
  SharedCatalogPayload
} from './remoteCatalog';
import { publishCatalogSnapshot, resolveCurrencyLabel } from '../website/catalogService';
import { StorefrontCatalog, StorefrontProduct } from '../website/types';
import { isSyntheticOrDemoProduct } from './defaultProductsCleanup';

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
    ...(sp.image ? { image: sp.image } : {}),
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

async function prepareWebStorefrontProducts(
  products: Product[],
  storeDocId: string
): Promise<StorefrontProduct[]> {
  const filtered = products
    .filter((p) => p && p.id && p.name && !isSyntheticOrDemoProduct(p))
    .slice(0, 2500);

  const out: StorefrontProduct[] = [];
  for (const p of filtered) {
    let imageUrl = '';
    const rawCandidate = (p.imageUrl || p.image || '').trim();
    if (/^https?:\/\//i.test(rawCandidate) && rawCandidate.length <= 2048) {
      imageUrl = rawCandidate;
    } else if (rawCandidate && (rawCandidate.startsWith('data:') || rawCandidate.startsWith('blob:'))) {
      try {
        imageUrl = await uploadProductImageToStorage({
          storeId: storeDocId,
          productId: p.id,
          imageSource: rawCandidate,
          timeoutMs: 10_000
        });
      } catch {
        // Never write base64 into Firestore public_catalog if upload fails
        imageUrl = '';
      }
    }

    out.push({
      id: p.id,
      name: p.name.slice(0, 160),
      ...(p.nameEn ? { nameEn: p.nameEn.slice(0, 160) } : {}),
      categoryId: p.categoryId || 'general',
      price: Number.isFinite(p.price) ? Number(Number(p.price).toFixed(2)) : 0,
      stock: Number.isFinite(p.stock) ? Number(Number(p.stock).toFixed(3)) : 0,
      unitType: p.unitType || 'piece',
      ...(imageUrl ? { image: imageUrl } : {}),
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
    });
  }

  return out;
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
      image: p.image,
      unitType: p.unitType,
      ...(p.categoryId ? { categoryId: p.categoryId } : {})
    })) as SharedCatalogPayload['products'],
    generatedAt: new Date().toISOString()
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PUBLIC_CATALOG_SNAPSHOT_KEY, JSON.stringify(payload));
    } catch {
      // Fallback without inline product images if localStorage quota exceeded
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

export async function syncPublishedWebCatalog(params: {
  allProducts: Product[];
  categories: Category[];
  zones: DeliveryZone[];
  settings: StoreSettings;
  currencySymbol: string;
  publishedIds?: string[];
  storeDocId?: string;
  fallbackRemoteProducts?: Product[];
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

  // 2. Immediately publish to Firestore `/public_catalog/{catalogId}` when verified & online
  const user = auth.currentUser;
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
  if (!user || !user.emailVerified || !isOnline) {
    return {
      publishedProducts,
      cloudSynced: false
    };
  }

  try {
    const targetStoreId = params.storeDocId || `store_${user.uid}`;
    const storefrontProducts = await prepareWebStorefrontProducts(publishedProducts, targetStoreId);
    const storefrontCategories = (params.categories || [])
      .filter((c) => c && c.id && c.id !== 'cat-all')
      .slice(0, 200)
      .map((c) => ({
        id: c.id,
        name: c.name,
        ...(c.nameEn ? { nameEn: c.nameEn } : {}),
        ...(c.color ? { color: c.color } : {})
      }));

    let storeImageToPublish = (params.settings.websiteImage || params.settings.storeLogo || '').trim();
    if (storeImageToPublish && storeImageToPublish.startsWith('data:image/') && storeImageToPublish.length > 68_000) {
      try {
        storeImageToPublish = await compressImageDataUrl(
          storeImageToPublish,
          MAX_WEBSITE_IMAGE_DIM,
          MAX_WEBSITE_IMAGE_DIM,
          0.66,
          MAX_WEBSITE_IMAGE_BYTES
        );
      } catch {
        storeImageToPublish = storeImageToPublish.slice(0, 130_000);
      }
    }
    const cleanAddress = (params.settings.address || '').trim();
    const cleanPhone = (params.settings.whatsappBusinessPhone || params.settings.phone || '').trim();
    const cleanDescription = (params.settings.storeDescription || '').trim();

    const catalog: StorefrontCatalog = {
      catalogId: 'main',
      storeName: (params.settings.storeName || 'Kadi POS').trim() || 'Kadi POS',
      ...(cleanAddress ? { storeAddress: cleanAddress } : {}),
      ...(cleanPhone ? { storePhone: cleanPhone } : {}),
      ...(storeImageToPublish && storeImageToPublish.length <= 135_000
        ? { storeImage: storeImageToPublish }
        : {}),
      ...(cleanDescription ? { storeDescription: cleanDescription.slice(0, 500) } : {}),
      currency: resolveCurrencyLabel(params.settings.currency || params.currencySymbol),
      categories: storefrontCategories,
      products: storefrontProducts,
      sourceDocId: params.storeDocId || `store_${user.uid}`,
      sourceLastUpdated: Date.now(),
      isPublished: true,
      ownerUid: user.uid
    };

    const writtenCatalogId = await publishCatalogSnapshot({
      user,
      catalog,
      catalogId: 'main'
    });

    return {
      publishedProducts,
      cloudSynced: true,
      catalogId: writtenCatalogId
    };
  } catch (err) {
    return {
      publishedProducts,
      cloudSynced: false,
      error: err instanceof Error ? err.message : String(err)
    };
  }
}
