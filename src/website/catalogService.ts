import { StorefrontCatalog, StorefrontProduct } from './types';
import { fetchProductsFromSupabase, pushSingleProductToSupabase } from '../utils/supabaseSync';
import { DEFAULT_PUBLIC_CATALOG_ID } from '../utils/webPublishSync';
import { Product } from '../types';

export const PUBLISHED_PRODUCTS_COLLECTION = 'kadi_products';
export const PUBLIC_CATALOG_COLLECTION = 'kadi_products';
export const LEGACY_PUBLIC_CATALOG_ID = 'main';
export const DEFAULT_PUBLIC_CATALOG_ID_EXPORT = DEFAULT_PUBLIC_CATALOG_ID;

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

export function formatUnitLabel(unit?: string): string {
  switch (unit) {
    case 'kg':
      return 'كغ';
    case 'gram':
      return 'غ';
    case 'liter':
      return 'لتر';
    case 'box':
      return 'كرتون';
    case 'piece':
    default:
      return 'حبة';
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

export async function fetchPublishedProductsFromFirestore(): Promise<StorefrontProduct[]> {
  const res = await fetchProductsFromSupabase();
  if (!res.success) return [];
  return res.products
    .filter((p) => p.published === true)
    .map((p) => ({
      id: p.id,
      name: p.name,
      ...(p.nameEn ? { nameEn: p.nameEn } : {}),
      ...(p.barcode ? { barcode: p.barcode } : {}),
      categoryId: p.categoryId || 'general',
      price: Number(p.price || 0),
      stock: Number(p.stock || 0),
      unitType: p.unitType || 'piece',
      published: true,
      ...(p.image_url ? { imageUrl: p.image_url, image_url: p.image_url } : {}),
      ...(p.imageBase64 ? { imageBase64: p.imageBase64 } : {}),
      ...(p.image ? { image: p.image } : {}),
      ...(p.color ? { color: p.color } : {}),
      ...(p.variants ? { variants: p.variants } : {}),
      updatedAt: p.updatedAt || Date.now()
    }));
}

export function subscribePublishedProductsFromFirestore(
  onProducts: (products: StorefrontProduct[]) => void
): () => void {
  let active = true;
  const poll = async () => {
    if (!active) return;
    try {
      const prods = await fetchPublishedProductsFromFirestore();
      if (active) onProducts(prods);
    } catch {
      // ignore
    }
  };
  void poll();
  const interval = setInterval(poll, 15000);
  return () => {
    active = false;
    clearInterval(interval);
  };
}

export async function fetchPublicStorefrontCatalog(): Promise<StorefrontCatalog | null> {
  const products = await fetchPublishedProductsFromFirestore();
  return {
    catalogId: DEFAULT_PUBLIC_CATALOG_ID,
    storeName: 'Kadi POS',
    currency: 'د.م',
    categories: [],
    products,
    sourceDocId: 'kadi_products',
    sourceLastUpdated: Date.now(),
    isPublished: true
  };
}

export async function fetchLivePublicCatalogForPos(): Promise<StorefrontCatalog | null> {
  return fetchPublicStorefrontCatalog();
}

export function subscribePublicStorefrontCatalog(
  _catalogId: string,
  onData: (catalog: StorefrontCatalog | null) => void
): () => void {
  let active = true;
  const poll = async () => {
    if (!active) return;
    const cat = await fetchPublicStorefrontCatalog();
    if (active) onData(cat);
  };
  void poll();
  const interval = setInterval(poll, 15000);
  return () => {
    active = false;
    clearInterval(interval);
  };
}

export async function ensurePublicCatalogHeaderDoc(): Promise<string> {
  return DEFAULT_PUBLIC_CATALOG_ID;
}

export async function deleteLegacyPublicCatalogMain(): Promise<boolean> {
  return true;
}

export async function resolveOwnerKadiPosDocId(): Promise<string | null> {
  return 'store';
}

export function subscribeOwnerKadiPosCatalog(
  _docId: string,
  onData: (catalog: StorefrontCatalog | null) => void
): () => void {
  let active = true;
  const poll = async () => {
    if (!active) return;
    const cat = await fetchPublicStorefrontCatalog();
    if (active) onData(cat);
  };
  void poll();
  const interval = setInterval(poll, 15000);
  return () => {
    active = false;
    clearInterval(interval);
  };
}

export async function publishSingleProductToCatalog(params: {
  user?: unknown;
  product: StorefrontProduct;
  catalogId?: string;
  storeId?: string;
  catalogHeader?: unknown;
  skipHeaderEnsure?: boolean;
  skipLegacyCleanup?: boolean;
}): Promise<{ catalogId: string; product: StorefrontProduct; verified: boolean }> {
  const productPayload: Product = {
    id: params.product.id,
    name: params.product.name,
    nameEn: params.product.nameEn || params.product.name,
    sku: '',
    costPrice: 0,
    lowStockThreshold: 0,
    barcode: params.product.barcode || '',
    categoryId: params.product.categoryId || 'general',
    price: params.product.price,
    stock: params.product.stock,
    unitType: params.product.unitType || 'piece',
    published: true,
    ...(params.product.imageBase64 ? { imageBase64: params.product.imageBase64 } : {}),
    image_url: params.product.image_url || params.product.imageUrl || params.product.image,
    imageUrl: params.product.imageUrl || params.product.image_url || params.product.image,
    image: params.product.image || params.product.imageUrl || params.product.image_url,
    ...(params.product.color ? { color: params.product.color } : {}),
    ...(params.product.variants
      ? {
          variants: params.product.variants.map((v) => ({
            id: v.id,
            name: v.name,
            sku: '',
            price: v.price,
            stock: v.stock
          }))
        }
      : {}),
    updatedAt: Date.now()
  };

  const res = await pushSingleProductToSupabase(productPayload);

  return {
    catalogId: params.catalogId || DEFAULT_PUBLIC_CATALOG_ID,
    product: params.product,
    verified: res.cloudSynced
  };
}
