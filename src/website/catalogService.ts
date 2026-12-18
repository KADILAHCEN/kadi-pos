import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc
} from 'firebase/firestore';
import { db, auth, ensureFirebaseAuthSession } from '../firebase';
import { StorefrontCatalog, StorefrontProduct } from './types';
import { Product, ShopEarRequest } from '../types';
import { uploadProductImageToCloudinary } from '../utils/cloudinaryUpload';
import {
  fetchStoreSettingsFromSupabase,
  logMissingItemSearchToSupabase,
  subscribeShopEarRequestsFromSupabase
} from '../utils/supabaseSync';

export const PUBLIC_CATALOG_STORE_ID = 'storefront';
export const DEFAULT_PUBLIC_CATALOG_ID = 'storefront';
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

export function docToStorefrontProduct(id: string, data: Record<string, any> | undefined | null): StorefrontProduct {
  const safeData = data || {};
  const imgUrl = [safeData.imageUrl, safeData.image_url, safeData.image]
    .find((u) => typeof u === 'string' && /^https?:\/\//i.test(u.trim()))
    ?.trim() || '';

  return {
    id,
    name: String(safeData.name ?? '').trim(),
    ...(safeData.nameEn ? { nameEn: String(safeData.nameEn).trim() } : {}),
    ...(safeData.barcode ? { barcode: String(safeData.barcode).trim() } : {}),
    categoryId: String(safeData.categoryId || 'general').trim(),
    price: safeData.price != null && Number.isFinite(Number(safeData.price)) ? Number(safeData.price) : 0,
    stock: safeData.stock != null && Number.isFinite(Number(safeData.stock)) ? Math.max(0, Number(safeData.stock)) : 0,
    unitType: safeData.unitType || 'piece',
    published: true,
    ...(imgUrl ? { imageUrl: imgUrl, image_url: imgUrl, image: imgUrl } : {}),
    ...(safeData.color ? { color: String(safeData.color).trim() } : {}),
    ...(Array.isArray(safeData.variants) ? { variants: safeData.variants } : {}),
    updatedAt: safeData.updatedAt?.toMillis?.() || (typeof safeData.updatedAt === 'number' ? safeData.updatedAt : Date.now())
  };
}

/**
 * Fetch all published products from Firestore `public_catalog > storefront > products`
 */
export async function fetchPublishedProductsFromFirestore(
  catalogId = DEFAULT_PUBLIC_CATALOG_ID
): Promise<StorefrontProduct[]> {
  try {
    const productsColRef = collection(db, 'public_catalog', catalogId, 'products');
    const snap = await getDocs(productsColRef);
    if (snap.empty) {
      return [];
    }
    return snap.docs
      .filter((docSnap) => {
        const raw = docSnap.data();
        return raw && raw.price != null;
      })
      .map((docSnap) => docToStorefrontProduct(docSnap.id, docSnap.data()))
      .filter((p) => p && p.price != null);
  } catch (err) {
    console.error('Error fetching published products from Firestore:', err);
    return [];
  }
}

/**
 * Real-time subscription to published products in `public_catalog > storefront > products`
 */
export function subscribePublishedProductsFromFirestore(
  onProducts: (products: StorefrontProduct[]) => void,
  catalogId = DEFAULT_PUBLIC_CATALOG_ID
): () => void {
  try {
    const productsColRef = collection(db, 'public_catalog', catalogId, 'products');
    return onSnapshot(
      productsColRef,
      (snapshot) => {
        const products = snapshot.docs
          .filter((docSnap) => {
            const raw = docSnap.data();
            return raw && raw.price != null;
          })
          .map((docSnap) => docToStorefrontProduct(docSnap.id, docSnap.data()))
          .filter((p) => p && p.price != null);
        onProducts(products);
      },
      (error) => {
        console.warn('Firestore published products subscription error:', error);
      }
    );
  } catch {
    let active = true;
    const poll = async () => {
      if (!active) return;
      try {
        const prods = await fetchPublishedProductsFromFirestore(catalogId);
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
}

/**
 * Fetch full storefront catalog from `public_catalog > storefront` and `public_catalog > storefront > products`
 */
export async function fetchPublicStorefrontCatalog(
  catalogId = DEFAULT_PUBLIC_CATALOG_ID
): Promise<StorefrontCatalog | null> {
  try {
    const [settingsRes, products] = await Promise.all([
      fetchStoreSettingsFromSupabase({ noCache: true }),
      fetchPublishedProductsFromFirestore(catalogId)
    ]);

    const st = settingsRes.success && settingsRes.settings ? settingsRes.settings : null;

    return {
      catalogId,
      storeName: st?.store_name || 'متجر Kadi POS',
      storeAddress: st?.address || '',
      storePhone: st?.phone || '',
      cover_image_url: st?.cover_image_url || '',
      logo_url: st?.logo_url || '',
      storeImage: st?.cover_image_url || st?.logo_url || '',
      currency: 'د.م',
      categories: [],
      products,
      sourceDocId: `supabase:store_settings`,
      sourceLastUpdated: Date.now(),
      isPublished: true
    };
  } catch (err) {
    console.error('Error fetching storefront catalog from Supabase store_settings:', err);
    return null;
  }
}

export async function fetchLivePublicCatalogForPos(): Promise<StorefrontCatalog | null> {
  return fetchPublicStorefrontCatalog();
}

/**
 * Real-time subscription to full storefront catalog
 */
export function subscribePublicStorefrontCatalog(
  catalogId = DEFAULT_PUBLIC_CATALOG_ID,
  onData: (catalog: StorefrontCatalog | null) => void
): () => void {
  let active = true;
  const poll = async () => {
    if (!active) return;
    const cat = await fetchPublicStorefrontCatalog(catalogId);
    if (active && cat) onData(cat);
  };
  void poll();
  const interval = setInterval(poll, 6000);

  const productsUnsub = subscribePublishedProductsFromFirestore((products) => {
    if (!active) return;
    void fetchStoreSettingsFromSupabase({ noCache: true }).then((settingsRes) => {
      if (!active) return;
      const st = settingsRes.success && settingsRes.settings ? settingsRes.settings : null;
      onData({
        catalogId,
        storeName: st?.store_name || 'متجر Kadi POS',
        storeAddress: st?.address || '',
        storePhone: st?.phone || '',
        cover_image_url: st?.cover_image_url || '',
        logo_url: st?.logo_url || '',
        storeImage: st?.cover_image_url || st?.logo_url || '',
        currency: 'د.م',
        categories: [],
        products,
        sourceDocId: `supabase:store_settings`,
        sourceLastUpdated: Date.now(),
        isPublished: true
      });
    });
  }, catalogId);

  return () => {
    active = false;
    clearInterval(interval);
    productsUnsub();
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
 * Ensures `/public_catalog/storefront` doc exists prior to subcollection products creation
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
  const catalogId = normalizePublicCatalogId(options?.catalogId);
  try {
    const currentUser = auth.currentUser || (await ensureFirebaseAuthSession());
    const headerRef = doc(db, 'public_catalog', catalogId);
    const snap = await getDoc(headerRef).catch(() => null);

    const cleanStoreName = (options?.storeName || 'متجر Kadi POS').slice(0, 160);
    const cleanCurrency = (options?.currency || 'د.م').slice(0, 16);
    const cleanCategories = Array.isArray(options?.categories)
      ? options!.categories.slice(0, 200).map((c) => ({
          id: String(c.id).slice(0, 128),
          name: String(c.name).slice(0, 160),
          ...(c.nameEn ? { nameEn: String(c.nameEn).slice(0, 160) } : {}),
          ...(c.color ? { color: String(c.color).slice(0, 32) } : {})
        }))
      : [];

    const storePhone = options?.storePhone ? options.storePhone.slice(0, 40) : undefined;
    const storeAddress = options?.storeAddress ? options.storeAddress.slice(0, 240) : undefined;
    const storeImage = options?.storeImage && options.storeImage.length <= 2048
      ? options.storeImage
      : undefined;
    const storeDescription = options?.storeDescription ? options.storeDescription.slice(0, 500) : undefined;

    if (!snap || !snap.exists()) {
      await setDoc(headerRef, {
        storeName: cleanStoreName,
        currency: cleanCurrency,
        categories: cleanCategories,
        isPublished: true,
        ownerUid: currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        ...(storeAddress ? { storeAddress } : {}),
        ...(storePhone ? { storePhone } : {}),
        ...(storeImage ? { storeImage } : {}),
        ...(storeDescription ? { storeDescription } : {})
      });
    } else {
      await updateDoc(headerRef, {
        ...(options?.storeName ? { storeName: cleanStoreName } : {}),
        ...(options?.currency ? { currency: cleanCurrency } : {}),
        ...(options?.categories ? { categories: cleanCategories } : {}),
        ...(storeAddress !== undefined ? { storeAddress } : {}),
        ...(storePhone !== undefined ? { storePhone } : {}),
        ...(storeImage !== undefined ? { storeImage } : {}),
        ...(storeDescription !== undefined ? { storeDescription } : {}),
        updatedAt: serverTimestamp()
      });
    }
  } catch (err) {
    // If firestore instance is mocked or offline, fallback gracefully
    console.warn('ensurePublicCatalogHeaderDoc warning:', err);
  }

  return catalogId;
}

/**
 * Publishes a single product directly to `public_catalog > storefront > products > {productId}`.
 * Uploads image to Cloudinary if needed and saves ONLY the Cloudinary URL.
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
  const currentUser = auth.currentUser || (await ensureFirebaseAuthSession());

  if (!params.skipHeaderEnsure) {
    await ensurePublicCatalogHeaderDoc({
      catalogId,
      ...(params.catalogHeader || {})
    });
  }

  const cleanProductId = normalizePublicProductId(params.product.id);
  const p = params.product;

  // Resolve Cloudinary HTTPS image url
  let resolvedImageUrl = '';
  const candidateUrl = [p.imageUrl, (p as any).image_url, p.image]
    .find((u) => typeof u === 'string' && /^https?:\/\//i.test(u.trim()))
    ?.trim();

  if (candidateUrl) {
    resolvedImageUrl = candidateUrl.slice(0, 2048);
  } else {
    // If image is base64 or file, upload to Cloudinary directly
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

  const validUnit = ['piece', 'kg', 'gram', 'liter', 'box'].includes(p.unitType || '')
    ? p.unitType!
    : 'piece';

  const productDocRef = doc(db, 'public_catalog', catalogId, 'products', cleanProductId);
  const existingSnap = await getDoc(productDocRef).catch(() => null);
  const isCreate = !existingSnap || !existingSnap.exists();

  const productPayload: Record<string, any> = {
    id: cleanProductId,
    name: String(p.name || '').trim().slice(0, 160),
    categoryId: String(p.categoryId || 'general').trim().slice(0, 128),
    price: Math.max(0, Number(p.price || 0)),
    stock: Math.max(0, Number(p.stock || 0)),
    unitType: validUnit,
    isPublished: true,
    published: true,
    ownerUid: currentUser.uid,
    ...(isCreate ? { createdAt: serverTimestamp() } : {}),
    updatedAt: serverTimestamp(),
    ...(p.nameEn ? { nameEn: String(p.nameEn).trim().slice(0, 160) } : {}),
    ...(p.barcode ? { barcode: String(p.barcode).trim().slice(0, 80) } : {}),
    ...(p.color ? { color: String(p.color).trim().slice(0, 32) } : {}),
    ...(Array.isArray(p.variants) && p.variants.length > 0
      ? {
          variants: p.variants.slice(0, 20).map((v) => ({
            id: String(v.id).slice(0, 128),
            name: String(v.name).slice(0, 160),
            price: Math.max(0, Number(v.price || 0)),
            stock: Math.max(0, Number(v.stock || 0))
          }))
        }
      : {}),
    ...(resolvedImageUrl
      ? {
          imageUrl: resolvedImageUrl,
          image_url: resolvedImageUrl,
          image: resolvedImageUrl
        }
      : {})
  };

  await setDoc(productDocRef, productPayload, { merge: true });

  const publishedProduct: StorefrontProduct = {
    id: cleanProductId,
    name: productPayload.name,
    ...(productPayload.nameEn ? { nameEn: productPayload.nameEn } : {}),
    ...(productPayload.barcode ? { barcode: productPayload.barcode } : {}),
    categoryId: productPayload.categoryId,
    price: productPayload.price,
    stock: productPayload.stock,
    unitType: productPayload.unitType,
    published: true,
    ...(resolvedImageUrl ? { imageUrl: resolvedImageUrl, image_url: resolvedImageUrl, image: resolvedImageUrl } : {}),
    ...(productPayload.color ? { color: productPayload.color } : {}),
    ...(productPayload.variants ? { variants: productPayload.variants } : {}),
    updatedAt: Date.now()
  };

  return {
    catalogId,
    product: publishedProduct,
    verified: true
  };
}

/**
 * Removes a single product from `public_catalog > storefront > products > {productId}`
 */
export async function removeProductFromCatalog(
  productId: string,
  catalogId = DEFAULT_PUBLIC_CATALOG_ID
): Promise<boolean> {
  try {
    await ensureFirebaseAuthSession();
    const cleanId = normalizePublicProductId(productId);
    const productDocRef = doc(db, 'public_catalog', catalogId, 'products', cleanId);
    await deleteDoc(productDocRef);
    return true;
  } catch (err) {
    console.error('Error removing product from Firestore catalog:', err);
    return false;
  }
}

/**
 * Unified logging of customer missing item search (e.g. "ستيلو") from public website to Supabase (+ Firestore fallback)
 */
export async function logMissingItemSearch(
  queryText: string,
  catalogId = DEFAULT_PUBLIC_CATALOG_ID
): Promise<void> {
  const clean = (queryText || '').trim();
  if (!clean || clean.length < 2) return;
  // Primary: Supabase
  void logMissingItemSearchToSupabase(clean);
  // Fallback: Firestore
  void logMissingItemSearchToFirestore(clean, catalogId);
}

export { logMissingItemSearchToSupabase, subscribeShopEarRequestsFromSupabase };

/**
 * Logs a customer missing item search (e.g. "ستيلو") from the public website to Firestore `public_catalog/{catalogId}/shop_ear_requests`
 */
export async function logMissingItemSearchToFirestore(
  queryText: string,
  catalogId = DEFAULT_PUBLIC_CATALOG_ID
): Promise<void> {
  const clean = (queryText || '').trim();
  if (!clean || clean.length < 2) return;
  try {
    const user = auth.currentUser || (await ensureFirebaseAuthSession());
    const reqRef = doc(collection(db, 'public_catalog', catalogId, 'shop_ear_requests'));
    const nowIso = new Date().toISOString();
    const dateKey = nowIso.split('T')[0];
    await setDoc(reqRef, {
      id: reqRef.id,
      itemName: clean,
      normalizedName: clean.toLowerCase(),
      requestedAt: nowIso,
      dateKey,
      inputSource: 'catalog',
      status: 'pending',
      ownerUid: user.uid,
      updatedAt: Date.now()
    }, { merge: true });
  } catch (err) {
    console.warn('Failed to log missing search to Firestore:', err);
  }
}

/**
 * Real-time subscription to missing item search requests in `public_catalog/{catalogId}/shop_ear_requests` for the POS app
 */
export function subscribeShopEarRequestsFromFirestore(
  onRequests: (requests: ShopEarRequest[]) => void,
  catalogId = DEFAULT_PUBLIC_CATALOG_ID
): () => void {
  try {
    const reqColRef = collection(db, 'public_catalog', catalogId, 'shop_ear_requests');
    return onSnapshot(
      reqColRef,
      (snapshot) => {
        const items = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          const itemName = String(d.itemName || d.name || '').trim();
          return {
            id: docSnap.id,
            itemName,
            normalizedName: String(d.normalizedName || itemName).trim().toLowerCase(),
            productId: d.productId || undefined,
            estimatedUnitPrice: d.estimatedUnitPrice != null ? Number(d.estimatedUnitPrice) : undefined,
            customerId: d.customerId || undefined,
            customerName: d.customerName || undefined,
            customerPhone: d.customerPhone || undefined,
            requestedAt: String(d.requestedAt || new Date().toISOString()),
            dateKey: String(d.dateKey || new Date().toISOString().split('T')[0]),
            inputSource: (d.inputSource as any) || 'catalog',
            status: (d.status as any) || 'pending',
            arrivedAt: d.arrivedAt || undefined,
            notifiedAt: d.notifiedAt || undefined,
            notes: d.notes || undefined,
            updatedAt: d.updatedAt ? Number(d.updatedAt) : Date.now()
          } as ShopEarRequest;
        }).filter((r) => r.itemName);
        onRequests(items);
      },
      (error) => {
        console.warn('ShopEar requests subscription error:', error);
      }
    );
  } catch {
    return () => {};
  }
}

