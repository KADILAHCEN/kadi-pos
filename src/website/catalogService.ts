import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  where
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType, runWithTimeout } from '../firebase';
import {
  StorefrontCatalog,
  StorefrontCategory,
  StorefrontProduct,
  StorefrontUnitType
} from './types';
import { isSyntheticOrDemoProduct } from '../utils/defaultProductsCleanup';
import {
  compressImageToFirestoreBase64,
  MAX_FIRESTORE_BASE64_LIMIT_BYTES
} from '../utils/imageUtils';
import { loadCachedProductImageFromIDB } from '../utils/storage';

const KADI_POS_COLLECTION = 'kadi_pos';
export const PUBLISHED_PRODUCTS_COLLECTION = 'products';
export const PUBLIC_CATALOG_COLLECTION = 'public_catalog';
export const LEGACY_PUBLIC_CATALOG_ID = 'main';
export const DEFAULT_PUBLIC_CATALOG_ID = 'storefront';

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

export function formatUnitLabel(unit?: StorefrontUnitType): string {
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

function sanitizeUnitType(raw: unknown): StorefrontUnitType {
  if (raw === 'kg' || raw === 'gram' || raw === 'liter' || raw === 'box' || raw === 'piece') {
    return raw;
  }
  return 'piece';
}

function sanitizeHttpsUrlForFirestore(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || /^data:/i.test(trimmed) || /^blob:/i.test(trimmed)) return undefined;
  if (/^https?:\/\//i.test(trimmed) && trimmed.length <= 2048) {
    return trimmed;
  }
  return undefined;
}

function sanitizeImageBase64ForFirestore(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (
    trimmed.length < MAX_FIRESTORE_BASE64_LIMIT_BYTES &&
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)
  ) {
    return trimmed;
  }
  return undefined;
}

function sanitizeStoreImageForFirestore(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || /^blob:/i.test(trimmed)) return undefined;
  if (/^https?:\/\//i.test(trimmed) && trimmed.length <= 2048) {
    return trimmed;
  }
  if (
    trimmed.length < 204800 &&
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)
  ) {
    return trimmed;
  }
  return undefined;
}

const ALLOWED_PUBLIC_CATALOG_KEYS = new Set([
  'storeName',
  'storeAddress',
  'storePhone',
  'storeImage',
  'storeDescription',
  'currency',
  'categories',
  'products',
  'isPublished',
  'sourceDocId',
  'sourceLastUpdated',
  'ownerUid',
  'createdAt',
  'updatedAt'
]);

const ALLOWED_PUBLISHED_PRODUCT_KEYS = new Set([
  'id',
  'name',
  'nameEn',
  'barcode',
  'categoryId',
  'price',
  'stock',
  'unitType',
  'imageBase64',
  'imageUrl',
  'image_url',
  'image',
  'color',
  'variants',
  'published',
  'isPublished',
  'storeId',
  'ownerUid',
  'createdAt',
  'updatedAt'
]);

const ALLOWED_PUBLIC_CATALOG_PRODUCT_KEYS = new Set([
  'id',
  'name',
  'nameEn',
  'barcode',
  'categoryId',
  'price',
  'stock',
  'unitType',
  'imageBase64',
  'imageUrl',
  'image_url',
  'image',
  'color',
  'variants',
  'published',
  'isPublished',
  'ownerUid',
  'createdAt',
  'updatedAt'
]);

function isFirestoreTimestampLike(value: unknown): boolean {
  return Boolean(
    value &&
      typeof value === 'object' &&
      typeof (value as { toMillis?: unknown }).toMillis === 'function'
  );
}

function resolveUpdatedAtMillis(raw: unknown): number | undefined {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw;
  }
  if (isFirestoreTimestampLike(raw)) {
    try {
      const ms = (raw as { toMillis: () => number }).toMillis();
      if (Number.isFinite(ms)) return ms;
    } catch {
      // ignore
    }
  }
  return undefined;
}

function parseSingleRawProduct(
  fallbackId: string,
  p: Record<string, unknown>
): StorefrontProduct | null {
  const id = typeof p.id === 'string' && p.id.trim() ? p.id.trim().slice(0, 128) : fallbackId;
  const name = typeof p.name === 'string' ? p.name.trim().slice(0, 160) : '';
  const nameEn = typeof p.nameEn === 'string' ? p.nameEn.trim().slice(0, 160) : '';
  if (!id || !name || isSyntheticOrDemoProduct({ id, name, nameEn })) return null;

  const priceNum = Number(p.price);
  const stockNum = Number(p.stock);
  const rawBarcode =
    typeof p.barcode === 'string' && p.barcode.trim() ? p.barcode.trim().slice(0, 80) : undefined;
  const rawBase64 = sanitizeImageBase64ForFirestore(p.imageBase64);
  const rawImageField = typeof p.image === 'string' && p.image.trim() ? p.image.trim() : undefined;
  const rawUrl =
    sanitizeHttpsUrlForFirestore(p.image_url) ||
    sanitizeHttpsUrlForFirestore(p.imageUrl) ||
    sanitizeHttpsUrlForFirestore(p.image);
  const fallbackBase64 =
    rawBase64 ||
    (rawImageField && sanitizeImageBase64ForFirestore(rawImageField)) ||
    (typeof p.imageUrl === 'string' && sanitizeImageBase64ForFirestore(p.imageUrl)) ||
    undefined;
  const displayImg =
    rawUrl ||
    fallbackBase64 ||
    (rawImageField && rawImageField.length < MAX_FIRESTORE_BASE64_LIMIT_BYTES ? rawImageField : undefined);

  const variants = Array.isArray(p.variants)
    ? p.variants
        .slice(0, 20)
        .filter((v): v is Record<string, unknown> => Boolean(v && typeof v === 'object'))
        .map((v) => ({
          id: typeof v.id === 'string' ? v.id.slice(0, 80) : '',
          name: typeof v.name === 'string' ? v.name.slice(0, 100) : '',
          price: Number.isFinite(Number(v.price)) ? Number(v.price) : 0,
          stock: Number.isFinite(Number(v.stock)) ? Number(v.stock) : 0
        }))
        .filter((v) => v.id && v.name)
    : undefined;

  const resolvedUpdatedAt = resolveUpdatedAtMillis(p.updatedAt);

  return {
    id,
    name,
    ...(nameEn ? { nameEn } : {}),
    ...(rawBarcode ? { barcode: rawBarcode } : {}),
    categoryId:
      typeof p.categoryId === 'string' && p.categoryId.trim()
        ? p.categoryId.trim().slice(0, 128)
        : 'general',
    price: Number.isFinite(priceNum) && priceNum >= 0 ? Number(priceNum.toFixed(2)) : 0,
    stock: Number.isFinite(stockNum) ? Number(stockNum.toFixed(3)) : 0,
    unitType: sanitizeUnitType(p.unitType),
    ...(fallbackBase64 ? { imageBase64: fallbackBase64 } : {}),
    ...(rawUrl ? { imageUrl: rawUrl, image_url: rawUrl } : {}),
    ...(displayImg ? { image: displayImg } : {}),
    ...(typeof p.color === 'string' && p.color.trim() ? { color: p.color.trim().slice(0, 32) } : {}),
    ...(variants && variants.length > 0 ? { variants } : {}),
    ...(p.published === true || p.isPublished === true ? { published: true } : {}),
    ...(resolvedUpdatedAt !== undefined ? { updatedAt: resolvedUpdatedAt } : {})
  };
}

function mapRawProducts(rawProducts: unknown): StorefrontProduct[] {
  if (!Array.isArray(rawProducts)) return [];
  const out: StorefrontProduct[] = [];

  for (const item of rawProducts.slice(0, 2500)) {
    if (!item || typeof item !== 'object') continue;
    const p = item as Record<string, unknown>;
    const fallbackId = typeof p.id === 'string' ? p.id.trim().slice(0, 128) : '';
    const parsed = parseSingleRawProduct(fallbackId, p);
    if (parsed) out.push(parsed);
  }

  return out;
}

function mapRawCategories(rawCategories: unknown): StorefrontCategory[] {
  if (!Array.isArray(rawCategories)) return [];
  const out: StorefrontCategory[] = [];

  for (const item of rawCategories.slice(0, 200)) {
    if (!item || typeof item !== 'object') continue;
    const c = item as Record<string, unknown>;
    const id = typeof c.id === 'string' ? c.id.trim().slice(0, 128) : '';
    const name = typeof c.name === 'string' ? c.name.trim().slice(0, 120) : '';
    if (!id || !name) continue;
    out.push({
      id,
      name,
      ...(typeof c.nameEn === 'string' && c.nameEn.trim()
        ? { nameEn: c.nameEn.trim().slice(0, 120) }
        : {}),
      ...(typeof c.color === 'string' && c.color.trim() ? { color: c.color.trim().slice(0, 32) } : {})
    });
  }

  return out;
}

function parseKadiPosStoreToCatalog(
  docId: string,
  data: Record<string, unknown>
): StorefrontCatalog {
  const settings =
    data.settings && typeof data.settings === 'object' && !Array.isArray(data.settings)
      ? (data.settings as Record<string, unknown>)
      : {};

  const storeName =
    typeof settings.storeName === 'string' && settings.storeName.trim()
      ? settings.storeName.trim().slice(0, 160)
      : 'kadi pos';

  const storeAddress =
    typeof settings.storeAddress === 'string' && settings.storeAddress.trim()
      ? settings.storeAddress.trim().slice(0, 240)
      : undefined;

  const storePhone =
    typeof settings.storePhone === 'string' && settings.storePhone.trim()
      ? settings.storePhone.trim().slice(0, 40)
      : typeof settings.phone === 'string' && settings.phone.trim()
      ? settings.phone.trim().slice(0, 40)
      : undefined;

  const storeImage =
    typeof settings.websiteImage === 'string' && settings.websiteImage.trim()
      ? settings.websiteImage.trim().slice(0, 140000)
      : typeof settings.storeLogo === 'string' && settings.storeLogo.trim()
      ? settings.storeLogo.trim().slice(0, 140000)
      : undefined;

  const storeDescription =
    typeof settings.storeDescription === 'string' && settings.storeDescription.trim()
      ? settings.storeDescription.trim().slice(0, 500)
      : undefined;

  return {
    catalogId: docId,
    storeName,
    ...(storeAddress ? { storeAddress } : {}),
    ...(storePhone ? { storePhone } : {}),
    ...(storeImage ? { storeImage } : {}),
    ...(storeDescription ? { storeDescription } : {}),
    currency: resolveCurrencyLabel(typeof settings.currency === 'string' ? settings.currency : undefined),
    categories: mapRawCategories(data.categories),
    products: mapRawProducts(data.products),
    sourceDocId: docId,
    sourceLastUpdated: Number.isFinite(Number(data.lastUpdated)) ? Number(data.lastUpdated) : 0,
    isPublished: true,
    ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : undefined
  };
}

function parsePublicCatalogDoc(
  catalogId: string,
  data: Record<string, unknown>,
  subProducts?: StorefrontProduct[]
): StorefrontCatalog {
  const inlineProducts = mapRawProducts(data.products);
  return {
    catalogId,
    storeName:
      typeof data.storeName === 'string' && data.storeName.trim()
        ? data.storeName.trim().slice(0, 160)
        : 'kadi pos',
    ...(typeof data.storeAddress === 'string' && data.storeAddress.trim()
      ? { storeAddress: data.storeAddress.trim().slice(0, 240) }
      : {}),
    ...(typeof data.storePhone === 'string' && data.storePhone.trim()
      ? { storePhone: data.storePhone.trim().slice(0, 40) }
      : {}),
    ...(typeof data.storeImage === 'string' && data.storeImage.trim()
      ? { storeImage: data.storeImage.trim().slice(0, 210000) }
      : {}),
    ...(typeof data.storeDescription === 'string' && data.storeDescription.trim()
      ? { storeDescription: data.storeDescription.trim().slice(0, 500) }
      : {}),
    currency:
      typeof data.currency === 'string' && data.currency.trim()
        ? resolveCurrencyLabel(data.currency)
        : 'د.م',
    categories: mapRawCategories(data.categories),
    products: subProducts && subProducts.length > 0 ? subProducts : inlineProducts,
    sourceDocId: typeof data.sourceDocId === 'string' ? data.sourceDocId : catalogId,
    sourceLastUpdated: Number.isFinite(Number(data.sourceLastUpdated))
      ? Number(data.sourceLastUpdated)
      : 0,
    isPublished: data.isPublished !== false,
    ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : undefined
  };
}

function mergePublishedProductLists(
  primaryProducts: StorefrontProduct[],
  secondaryProducts: StorefrontProduct[]
): StorefrontProduct[] {
  const byId = new Map<string, StorefrontProduct>();
  for (const sp of secondaryProducts) {
    if (sp && sp.id && !isSyntheticOrDemoProduct(sp)) {
      byId.set(sp.id, { ...sp, published: true });
    }
  }
  for (const pp of primaryProducts) {
    if (pp && pp.id && !isSyntheticOrDemoProduct(pp)) {
      byId.set(pp.id, { ...pp, published: true });
    }
  }
  return Array.from(byId.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

/**
 * Fetch all permanently published products directly from top-level Firestore `/products`
 * collection (`where('published', '==', true)`).
 */
export async function fetchPublishedProductsFromFirestore(): Promise<StorefrontProduct[]> {
  try {
    const q = query(
      collection(db, PUBLISHED_PRODUCTS_COLLECTION),
      where('published', '==', true),
      limit(2500)
    );
    const snap = await runWithTimeout(
      getDocs(q),
      10_000,
      'انتهت مهلة قراءة المنتجات المنشورة من Firestore (10 ثوانٍ)'
    );
    const out: StorefrontProduct[] = [];
    for (const d of snap.docs) {
      const data = d.data() as Record<string, unknown>;
      if (data.published !== true) continue;
      const parsed = parseSingleRawProduct(d.id, data);
      if (parsed) {
        out.push({ ...parsed, published: true });
      }
    }
    return out.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  } catch (error) {
    const code = (error as { code?: string })?.code || '';
    if (code === 'permission-denied') {
      handleFirestoreError(error, OperationType.LIST, PUBLISHED_PRODUCTS_COLLECTION);
    }
    return [];
  }
}

export function subscribePublishedProductsFromFirestore(
  onProducts: (products: StorefrontProduct[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, PUBLISHED_PRODUCTS_COLLECTION),
    where('published', '==', true),
    limit(2500)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const out: StorefrontProduct[] = [];
      for (const d of snapshot.docs) {
        const data = d.data() as Record<string, unknown>;
        if (data.published !== true) continue;
        const parsed = parseSingleRawProduct(d.id, data);
        if (parsed) {
          out.push({ ...parsed, published: true });
        }
      }
      out.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      onProducts(out);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, PUBLISHED_PRODUCTS_COLLECTION);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(error)));
      }
    }
  );
}

async function fetchPublicCatalogSubcollectionProducts(
  catalogId: string
): Promise<StorefrontProduct[]> {
  try {
    const q = query(
      collection(db, PUBLIC_CATALOG_COLLECTION, catalogId, 'products'),
      where('isPublished', '==', true),
      limit(2500)
    );
    const snap = await runWithTimeout(
      getDocs(q),
      10_000,
      'انتهت مهلة تحميل منتجات الموقع (10 ثوانٍ)'
    );
    const out: StorefrontProduct[] = [];
    for (const d of snap.docs) {
      const data = d.data() as Record<string, unknown>;
      if (data.isPublished === false) continue;
      const parsed = parseSingleRawProduct(d.id, data);
      if (parsed) out.push(parsed);
    }
    return out;
  } catch {
    return [];
  }
}

/**
 * Best-effort cleanup of the legacy monolithic `public_catalog/main` document.
 */
export async function deleteLegacyPublicCatalogMain(): Promise<boolean> {
  try {
    await runWithTimeout(
      deleteDoc(doc(db, PUBLIC_CATALOG_COLLECTION, LEGACY_PUBLIC_CATALOG_ID)),
      8_000,
      'انتهت مهلة حذف public_catalog/main القديمة'
    );
    return true;
  } catch (error) {
    const code = (error as { code?: string })?.code || '';
    if (code === 'not-found' || code === 'permission-denied') {
      return false;
    }
    return false;
  }
}

/**
 * Subscribe to the merchant's live Kadi POS store document in Firestore when signed in.
 * Checks `kadi_pos/store_<uid>` first, then queries owned stores, then `kadi_pos/store` fallback.
 */
export async function resolveOwnerKadiPosDocId(user: User): Promise<string | null> {
  const perUserId = `store_${user.uid}`;
  if (isValidFirestoreId(perUserId)) {
    const perUserPath = `${KADI_POS_COLLECTION}/${perUserId}`;
    try {
      const snap = await getDoc(doc(db, KADI_POS_COLLECTION, perUserId));
      if (snap.exists()) {
        return perUserId;
      }
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      if (code && code !== 'not-found' && code !== 'permission-denied') {
        handleFirestoreError(error, OperationType.GET, perUserPath);
      }
    }
  }

  const listPath = KADI_POS_COLLECTION;
  try {
    const q = query(
      collection(db, KADI_POS_COLLECTION),
      where('ownerUid', '==', user.uid),
      limit(5)
    );
    const snaps = await getDocs(q);
    if (!snaps.empty) {
      return snaps.docs[0].id;
    }
  } catch (error) {
    const code = (error as { code?: string })?.code || '';
    if (code && code !== 'permission-denied') {
      handleFirestoreError(error, OperationType.LIST, listPath);
    }
  }

  const legacyPath = `${KADI_POS_COLLECTION}/store`;
  try {
    const legacySnap = await getDoc(doc(db, KADI_POS_COLLECTION, 'store'));
    if (legacySnap.exists()) {
      return 'store';
    }
  } catch (error) {
    const code = (error as { code?: string })?.code || '';
    if (code && code !== 'permission-denied' && code !== 'not-found') {
      handleFirestoreError(error, OperationType.GET, legacyPath);
    }
  }

  return null;
}

export function subscribeOwnerKadiPosCatalog(
  docId: string,
  onData: (catalog: StorefrontCatalog | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const cleanId = isValidFirestoreId(docId) ? docId : 'store';
  const targetPath = `${KADI_POS_COLLECTION}/${cleanId}`;
  const docRef = doc(db, KADI_POS_COLLECTION, cleanId);
  const subColQuery = query(collection(db, KADI_POS_COLLECTION, cleanId, 'products'), limit(2500));

  let latestParentCatalog: StorefrontCatalog | null = null;
  let latestSubProducts: StorefrontProduct[] | null = null;

  const emitCombined = () => {
    if (!latestParentCatalog) {
      onData(null);
      return;
    }
    if (latestSubProducts && latestSubProducts.length > 0) {
      onData({ ...latestParentCatalog, products: latestSubProducts });
    } else {
      onData(latestParentCatalog);
    }
  };

  const unsubParent = onSnapshot(
    docRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        latestParentCatalog = null;
        onData(null);
        return;
      }
      latestParentCatalog = parseKadiPosStoreToCatalog(
        snapshot.id,
        snapshot.data() as Record<string, unknown>
      );
      emitCombined();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, targetPath);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(error)));
      }
    }
  );

  const unsubSub = onSnapshot(
    subColQuery,
    (snapshot) => {
      const mapped = snapshot.docs
        .map((d) => parseSingleRawProduct(d.id, d.data() as Record<string, unknown>))
        .filter((p): p is StorefrontProduct => Boolean(p));
      latestSubProducts = mapped;
      emitCombined();
    },
    () => {
      // ignore if subcollection doesn't exist yet
    }
  );

  return () => {
    unsubParent();
    unsubSub();
  };
}

/**
 * Fetch the publicly published storefront catalog from Firestore:
 * Authoritative `/products` collection (`published == true`) combined with `/public_catalog/{catalogId}` header.
 */
export async function fetchPublicStorefrontCatalog(
  requestedCatalogId?: string | null
): Promise<StorefrontCatalog | null> {
  const candidateId = normalizePublicCatalogId(requestedCatalogId);
  const targetPath = `${PUBLIC_CATALOG_COLLECTION}/${candidateId}`;
  const topPublishedPromise = fetchPublishedProductsFromFirestore();

  try {
    const directSnap = await runWithTimeout(
      getDoc(doc(db, PUBLIC_CATALOG_COLLECTION, candidateId)),
      10_000,
      'انتهت مهلة تحميل المتجر الإلكتروني (10 ثوانٍ)'
    );
    if (directSnap.exists()) {
      const rawData = directSnap.data() as Record<string, unknown>;
      if (rawData.isPublished !== false) {
        const [topProducts, subProducts] = await Promise.all([
          topPublishedPromise,
          fetchPublicCatalogSubcollectionProducts(directSnap.id)
        ]);
        const mergedProducts = mergePublishedProductLists(topProducts, subProducts);
        return parsePublicCatalogDoc(directSnap.id, rawData, mergedProducts);
      }
    }
  } catch (error) {
    const code = (error as { code?: string })?.code || '';
    if (code !== 'permission-denied' && code !== 'not-found') {
      handleFirestoreError(error, OperationType.GET, targetPath);
    }
  }

  // Fallback: query latest published catalog header, still merging authoritative `/products` collection
  try {
    const q = query(
      collection(db, PUBLIC_CATALOG_COLLECTION),
      where('isPublished', '==', true),
      limit(5)
    );
    const [topProducts, listSnap] = await Promise.all([
      topPublishedPromise,
      runWithTimeout(
        getDocs(q),
        10_000,
        'انتهت مهلة البحث عن الكتالوج المنشور (10 ثوانٍ)'
      )
    ]);
    if (!listSnap.empty) {
      const preferred =
        listSnap.docs.find((d) => d.id !== LEGACY_PUBLIC_CATALOG_ID) || listSnap.docs[0];
      const subProducts = await fetchPublicCatalogSubcollectionProducts(preferred.id);
      const mergedProducts = mergePublishedProductLists(topProducts, subProducts);
      return parsePublicCatalogDoc(
        preferred.id,
        preferred.data() as Record<string, unknown>,
        mergedProducts
      );
    }
    if (topProducts.length > 0) {
      return {
        catalogId: candidateId,
        storeName: 'Kadi POS',
        currency: 'د.م',
        categories: [],
        products: topProducts,
        sourceDocId: candidateId,
        sourceLastUpdated: Date.now(),
        isPublished: true
      };
    }
  } catch (error) {
    const topProducts = await topPublishedPromise.catch(() => [] as StorefrontProduct[]);
    if (topProducts.length > 0) {
      return {
        catalogId: candidateId,
        storeName: 'Kadi POS',
        currency: 'د.م',
        categories: [],
        products: topProducts,
        sourceDocId: candidateId,
        sourceLastUpdated: Date.now(),
        isPublished: true
      };
    }
    handleFirestoreError(error, OperationType.LIST, PUBLIC_CATALOG_COLLECTION);
  }

  return null;
}

/**
 * Fetch the live published products from Firestore (`/products` where `published == true`, plus `/public_catalog` header)
 * for Kadi POS Scan & Publish & PublishedScreen sync — zero localStorage dependency.
 */
export async function fetchLivePublicCatalogForPos(
  ownerUid?: string | null
): Promise<StorefrontCatalog | null> {
  const cleanUid = typeof ownerUid === 'string' ? ownerUid.trim() : '';
  const topProducts = await fetchPublishedProductsFromFirestore();

  try {
    const defaultSnap = await runWithTimeout(
      getDoc(doc(db, PUBLIC_CATALOG_COLLECTION, DEFAULT_PUBLIC_CATALOG_ID)),
      10_000,
      'انتهت مهلة جلب المنتجات المنشورة من الموقع (10 ثوانٍ)'
    );
    if (defaultSnap.exists()) {
      const rawData = defaultSnap.data() as Record<string, unknown>;
      if (rawData.isPublished !== false || (cleanUid && rawData.ownerUid === cleanUid)) {
        const subProducts = await fetchPublicCatalogSubcollectionProducts(defaultSnap.id);
        const merged = mergePublishedProductLists(topProducts, subProducts);
        return parsePublicCatalogDoc(defaultSnap.id, rawData, merged);
      }
    }
  } catch (error) {
    const code = (error as { code?: string })?.code || '';
    if (code !== 'permission-denied' && code !== 'not-found') {
      handleFirestoreError(
        error,
        OperationType.GET,
        `${PUBLIC_CATALOG_COLLECTION}/${DEFAULT_PUBLIC_CATALOG_ID}`
      );
    }
  }

  if (topProducts.length > 0) {
    return {
      catalogId: DEFAULT_PUBLIC_CATALOG_ID,
      storeName: 'Kadi POS',
      currency: 'د.م',
      categories: [],
      products: topProducts,
      sourceDocId: cleanUid ? `store_${cleanUid}` : DEFAULT_PUBLIC_CATALOG_ID,
      sourceLastUpdated: Date.now(),
      isPublished: true,
      ...(cleanUid ? { ownerUid: cleanUid } : {})
    };
  }

  if (cleanUid) {
    const scopedId = `store_${cleanUid}`;
    if (isValidFirestoreId(scopedId)) {
      try {
        const scopedSnap = await getDoc(doc(db, PUBLIC_CATALOG_COLLECTION, scopedId));
        if (scopedSnap.exists()) {
          const subProducts = await fetchPublicCatalogSubcollectionProducts(scopedSnap.id);
          const merged = mergePublishedProductLists(topProducts, subProducts);
          return parsePublicCatalogDoc(
            scopedSnap.id,
            scopedSnap.data() as Record<string, unknown>,
            merged
          );
        }
      } catch (error) {
        const code = (error as { code?: string })?.code || '';
        if (code !== 'permission-denied' && code !== 'not-found') {
          handleFirestoreError(
            error,
            OperationType.GET,
            `${PUBLIC_CATALOG_COLLECTION}/${scopedId}`
          );
        }
      }
    }
  }

  return fetchPublicStorefrontCatalog();
}

export function subscribePublicStorefrontCatalog(
  catalogId: string,
  onData: (catalog: StorefrontCatalog | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const cleanId = normalizePublicCatalogId(catalogId);
  const targetPath = `${PUBLIC_CATALOG_COLLECTION}/${cleanId}`;

  let latestHeaderData: Record<string, unknown> | null = null;
  let headerExists = false;
  let latestTopProducts: StorefrontProduct[] = [];
  let latestSubProducts: StorefrontProduct[] = [];

  const emitCombined = () => {
    const mergedProducts = mergePublishedProductLists(latestTopProducts, latestSubProducts);
    if (headerExists && latestHeaderData) {
      onData(parsePublicCatalogDoc(cleanId, latestHeaderData, mergedProducts));
      return;
    }
    if (mergedProducts.length > 0) {
      onData({
        catalogId: cleanId,
        storeName: 'Kadi POS',
        currency: 'د.م',
        categories: [],
        products: mergedProducts,
        sourceDocId: cleanId,
        sourceLastUpdated: Date.now(),
        isPublished: true
      });
      return;
    }
    onData(null);
  };

  const unsubHeader = onSnapshot(
    doc(db, PUBLIC_CATALOG_COLLECTION, cleanId),
    (snapshot) => {
      if (!snapshot.exists()) {
        headerExists = false;
        latestHeaderData = null;
        emitCombined();
        return;
      }
      headerExists = true;
      latestHeaderData = snapshot.data() as Record<string, unknown>;
      emitCombined();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, targetPath);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(error)));
      }
    }
  );

  const unsubTopProducts = subscribePublishedProductsFromFirestore(
    (items) => {
      latestTopProducts = items;
      emitCombined();
    },
    (err) => {
      onError(err);
    }
  );

  const subColQuery = query(
    collection(db, PUBLIC_CATALOG_COLLECTION, cleanId, 'products'),
    where('isPublished', '==', true),
    limit(2500)
  );
  const unsubSub = onSnapshot(
    subColQuery,
    (snapshot) => {
      const out: StorefrontProduct[] = [];
      for (const d of snapshot.docs) {
        const data = d.data() as Record<string, unknown>;
        if (data.isPublished === false) continue;
        const parsed = parseSingleRawProduct(d.id, data);
        if (parsed) out.push(parsed);
      }
      latestSubProducts = out;
      emitCombined();
    },
    () => {
      // ignore transient subcollection listener errors
    }
  );

  return () => {
    unsubHeader();
    unsubTopProducts();
    unsubSub();
  };
}

/**
 * Create or update the storefront header document `/public_catalog/{catalogId}` (never `main`, never monolithic `products` array).
 */
export async function ensurePublicCatalogHeaderDoc(params: {
  user: User;
  catalog?: Partial<StorefrontCatalog>;
  catalogId?: string;
}): Promise<string> {
  const targetId = normalizePublicCatalogId(params.catalogId);
  const targetPath = `${PUBLIC_CATALOG_COLLECTION}/${targetId}`;
  const docRef = doc(db, PUBLIC_CATALOG_COLLECTION, targetId);

  const compactCategories = (params.catalog?.categories || [])
    .filter((c) => c && typeof c.id === 'string' && typeof c.name === 'string' && c.id.trim() && c.name.trim())
    .slice(0, 200)
    .map((c) => ({
      id: c.id.trim().slice(0, 128),
      name: c.name.trim().slice(0, 120),
      ...(c.nameEn && typeof c.nameEn === 'string' ? { nameEn: c.nameEn.trim().slice(0, 120) } : {}),
      ...(c.color && typeof c.color === 'string' ? { color: c.color.trim().slice(0, 32) } : {})
    }));

  try {
    let existingData: Record<string, unknown> | null = null;
    try {
      const existingSnap = await runWithTimeout(
        getDoc(docRef),
        10_000,
        'انتهت مهلة قراءة بيانات المتجر المنشور (10 ثوانٍ)'
      );
      existingData = existingSnap.exists()
        ? (existingSnap.data() as Record<string, unknown>)
        : null;
    } catch {
      existingData = null;
    }

    const existingCategories = mapRawCategories(existingData?.categories);
    const existingStoreName =
      typeof existingData?.storeName === 'string' && existingData.storeName.trim()
        ? existingData.storeName.trim()
        : '';
    const existingCurrency =
      typeof existingData?.currency === 'string' && existingData.currency.trim()
        ? existingData.currency.trim()
        : '';
    const existingSourceDocId =
      typeof existingData?.sourceDocId === 'string' && existingData.sourceDocId.trim()
        ? existingData.sourceDocId.trim()
        : '';

    const safeStoreImage = sanitizeStoreImageForFirestore(params.catalog?.storeImage);
    const payload: Record<string, unknown> = {
      storeName: ((params.catalog?.storeName || existingStoreName || 'Kadi POS') as string)
        .trim()
        .slice(0, 160) || 'Kadi POS',
      currency: ((params.catalog?.currency || existingCurrency || 'د.م') as string)
        .trim()
        .slice(0, 16) || 'د.م',
      categories: compactCategories.length > 0 ? compactCategories : existingCategories,
      isPublished: true,
      sourceDocId: (
        (params.catalog?.sourceDocId || existingSourceDocId || `store_${params.user.uid}`) as string
      ).slice(0, 128),
      sourceLastUpdated: params.catalog?.sourceLastUpdated || Date.now(),
      ownerUid: params.user.uid,
      createdAt: isFirestoreTimestampLike(existingData?.createdAt)
        ? existingData!.createdAt
        : serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    if (params.catalog?.storeAddress && params.catalog.storeAddress.trim()) {
      payload.storeAddress = params.catalog.storeAddress.trim().slice(0, 240);
    } else if (existingData && 'storeAddress' in existingData && typeof existingData.storeAddress !== 'string') {
      payload.storeAddress = deleteField();
    }

    if (params.catalog?.storePhone && params.catalog.storePhone.trim()) {
      payload.storePhone = params.catalog.storePhone.trim().slice(0, 40);
    } else if (existingData && 'storePhone' in existingData && typeof existingData.storePhone !== 'string') {
      payload.storePhone = deleteField();
    }

    if (safeStoreImage) {
      payload.storeImage = safeStoreImage;
    } else if (
      existingData &&
      'storeImage' in existingData &&
      !sanitizeStoreImageForFirestore(existingData.storeImage)
    ) {
      payload.storeImage = deleteField();
    }

    if (params.catalog?.storeDescription && params.catalog.storeDescription.trim()) {
      payload.storeDescription = params.catalog.storeDescription.trim().slice(0, 500);
    } else if (
      existingData &&
      'storeDescription' in existingData &&
      typeof existingData.storeDescription !== 'string'
    ) {
      payload.storeDescription = deleteField();
    }

    // Remove any legacy/unexpected fields (e.g., zones, whatsappPhone, monolithic products array)
    if (existingData) {
      if ('products' in existingData) {
        payload.products = deleteField();
      }
      for (const existingKey of Object.keys(existingData)) {
        if (!ALLOWED_PUBLIC_CATALOG_KEYS.has(existingKey)) {
          payload[existingKey] = deleteField();
        }
      }
    }

    await runWithTimeout(
      setDoc(docRef, payload, { merge: true }),
      10_000,
      'انتهت مهلة حفظ بيانات المتجر في الموقع (10 ثوانٍ)'
    );
    return targetId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, targetPath);
  }
}

/**
 * Publish ONE product permanently to top-level Firestore `/products/{productId}` collection
 * with `published = true` (immutable unless deleted by owner) and `<300KB` `imageBase64`,
 * then immediately read the same document back from Firestore (`getDocFromServer`) to confirm save.
 * Also mirrors to `/public_catalog/{catalogId}/products/{productId}` for backwards compatibility.
 */
export async function publishSingleProductToCatalog(params: {
  user: User;
  product: StorefrontProduct;
  catalogId?: string;
  storeId?: string;
  catalogHeader?: Partial<StorefrontCatalog>;
  skipHeaderEnsure?: boolean;
  skipLegacyCleanup?: boolean;
}): Promise<{ catalogId: string; product: StorefrontProduct; verified: boolean }> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('unavailable: لا يوجد اتصال بالإنترنت — يتطلب النشر اتصالاً بـ Firestore');
  }

  const targetId = normalizePublicCatalogId(params.catalogId);
  const safeProdId = normalizePublicProductId(params.product.id);
  const topProductPath = `${PUBLISHED_PRODUCTS_COLLECTION}/${safeProdId}`;

  if (isSyntheticOrDemoProduct(params.product)) {
    throw new Error('Cannot publish synthetic/demo product');
  }

  // Prefer explicit Cloudinary / HTTPS `image_url` when available; otherwise fall back to compressed Base64 (< 300KB)
  const explicitHttpUrl =
    sanitizeHttpsUrlForFirestore(params.product.image_url) ||
    sanitizeHttpsUrlForFirestore(params.product.imageUrl) ||
    sanitizeHttpsUrlForFirestore(params.product.image);

  let rawImage = (
    explicitHttpUrl ||
    params.product.imageBase64 ||
    params.product.image ||
    params.product.imageUrl ||
    ''
  ).trim();
  if (!rawImage || (!/^https?:\/\//i.test(rawImage) && !rawImage.startsWith('data:'))) {
    try {
      const cachedOfflineImg = await loadCachedProductImageFromIDB(params.product.id, rawImage);
      if (cachedOfflineImg) {
        rawImage = cachedOfflineImg.trim();
      }
    } catch {
      // Ignore IndexedDB unavailability
    }
  }

  let imageBase64 = explicitHttpUrl ? '' : sanitizeImageBase64ForFirestore(rawImage) || '';
  let httpsImageUrl = explicitHttpUrl || sanitizeHttpsUrlForFirestore(rawImage) || '';

  if (!httpsImageUrl && !imageBase64 && rawImage) {
    try {
      const compressed = await compressImageToFirestoreBase64(rawImage);
      imageBase64 = sanitizeImageBase64ForFirestore(compressed) || '';
    } catch (compressErr) {
      console.error('Failed to compress product image for Firestore imageBase64:', compressErr);
      imageBase64 = '';
    }
  }
  if (httpsImageUrl) {
    imageBase64 = '';
  }

  const cleanName = (params.product.name || '').trim().slice(0, 160);
  const cleanNameEn = (params.product.nameEn || '').trim().slice(0, 160);
  const cleanBarcode = (params.product.barcode || '').trim().slice(0, 80);
  const cleanCategoryId = (params.product.categoryId || 'general').trim().slice(0, 128) || 'general';
  const cleanPrice = Number.isFinite(Number(params.product.price))
    ? Math.max(0, Number(Number(params.product.price).toFixed(2)))
    : 0;
  const cleanStock = Number.isFinite(Number(params.product.stock))
    ? Math.max(0, Number(Number(params.product.stock).toFixed(3)))
    : 0;
  const cleanUnitType = sanitizeUnitType(params.product.unitType);
  const cleanColor = (params.product.color || '').trim().slice(0, 32);
  const cleanVariants = Array.isArray(params.product.variants)
    ? params.product.variants.slice(0, 20).map((v) => ({
        id: String(v.id || '').slice(0, 80),
        name: String(v.name || '').slice(0, 100),
        price: Number.isFinite(Number(v.price)) ? Number(v.price) : 0,
        stock: Number.isFinite(Number(v.stock)) ? Number(v.stock) : 0
      }))
    : undefined;
  const cleanStoreId = (params.storeId || `store_${params.user.uid}`).trim().slice(0, 128);

  const topProdRef = doc(db, PUBLISHED_PRODUCTS_COLLECTION, safeProdId);

  let verifiedProduct: StorefrontProduct;

  try {
    let existingTopData: Record<string, unknown> | null = null;
    try {
      const existingSnap = await runWithTimeout(
        getDoc(topProdRef),
        8_000,
        'انتهت مهلة قراءة بيانات المنتوج من Firestore'
      );
      if (existingSnap.exists()) {
        existingTopData = existingSnap.data() as Record<string, unknown>;
      }
    } catch {
      existingTopData = null;
    }

    if (
      !imageBase64 &&
      !httpsImageUrl &&
      params.product.imageBase64 === undefined &&
      params.product.image === undefined &&
      params.product.imageUrl === undefined &&
      params.product.image_url === undefined &&
      existingTopData
    ) {
      httpsImageUrl =
        sanitizeHttpsUrlForFirestore(
          existingTopData.image_url || existingTopData.imageUrl || existingTopData.image
        ) || '';
      if (!httpsImageUrl) {
        imageBase64 = sanitizeImageBase64ForFirestore(existingTopData.imageBase64) || '';
      }
    }

    const topPayload: Record<string, unknown> = {
      id: safeProdId,
      name: cleanName,
      categoryId: cleanCategoryId,
      price: cleanPrice,
      stock: cleanStock,
      unitType: cleanUnitType,
      published: true,
      isPublished: true,
      ...(cleanStoreId ? { storeId: cleanStoreId } : {}),
      ownerUid: params.user.uid,
      createdAt: isFirestoreTimestampLike(existingTopData?.createdAt)
        ? existingTopData!.createdAt
        : serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    if (cleanNameEn) topPayload.nameEn = cleanNameEn;
    if (cleanBarcode) topPayload.barcode = cleanBarcode;
    if (httpsImageUrl) {
      topPayload.image_url = httpsImageUrl;
      topPayload.imageUrl = httpsImageUrl;
      topPayload.image = httpsImageUrl;
      if (existingTopData && 'imageBase64' in existingTopData) {
        topPayload.imageBase64 = deleteField();
      }
    } else if (imageBase64) {
      topPayload.imageBase64 = imageBase64;
      if (existingTopData && 'image_url' in existingTopData) {
        topPayload.image_url = deleteField();
      }
      if (existingTopData && 'imageUrl' in existingTopData) {
        topPayload.imageUrl = deleteField();
      }
      if (existingTopData && 'image' in existingTopData) {
        topPayload.image = deleteField();
      }
    } else if (existingTopData) {
      if (
        'imageBase64' in existingTopData &&
        !sanitizeImageBase64ForFirestore(existingTopData.imageBase64)
      ) {
        topPayload.imageBase64 = deleteField();
      }
      if (
        'image_url' in existingTopData &&
        !sanitizeHttpsUrlForFirestore(existingTopData.image_url)
      ) {
        topPayload.image_url = deleteField();
      }
      if (
        'imageUrl' in existingTopData &&
        !sanitizeHttpsUrlForFirestore(existingTopData.imageUrl)
      ) {
        topPayload.imageUrl = deleteField();
      }
      if (
        'image' in existingTopData &&
        !sanitizeHttpsUrlForFirestore(existingTopData.image)
      ) {
        topPayload.image = deleteField();
      }
    }
    if (cleanColor) topPayload.color = cleanColor;
    if (cleanVariants && cleanVariants.length > 0) topPayload.variants = cleanVariants;

    if (existingTopData) {
      for (const existingKey of Object.keys(existingTopData)) {
        if (!ALLOWED_PUBLISHED_PRODUCT_KEYS.has(existingKey)) {
          topPayload[existingKey] = deleteField();
        }
      }
    }

    await runWithTimeout(
      setDoc(topProdRef, topPayload, { merge: true }),
      10_000,
      `انتهت مهلة حفظ المنتوج (${cleanName}) في Firestore`
    );

    // Mandatory Read-After-Write Verification directly from Firestore server
    const verifiedSnap = await runWithTimeout(
      getDocFromServer(topProdRef),
      10_000,
      `انتهت مهلة تأكيد قراءة المنتوج (${cleanName}) من Firestore`
    );
    if (!verifiedSnap.exists()) {
      throw new Error(
        `فشل تأكيد الحفظ: الوثيقة ${topProductPath} غير موجودة في Firestore بعد النشر`
      );
    }
    const verifiedData = verifiedSnap.data() as Record<string, unknown>;
    if (verifiedData.published !== true) {
      throw new Error(
        `فشل تأكيد الحفظ: الحقل published لا يساوي true في Firestore للوثيقة ${topProductPath}`
      );
    }
    const parsedVerified = parseSingleRawProduct(verifiedSnap.id, verifiedData);
    if (!parsedVerified) {
      throw new Error(`فشل قراءة بيانات المنتوج المؤكدة من Firestore (${topProductPath})`);
    }
    verifiedProduct = {
      ...parsedVerified,
      published: true
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, topProductPath);
  }

  // Secondary mirror to public_catalog/{targetId}/products/{safeProdId} (best-effort header + product sync)
  try {
    if (!params.skipLegacyCleanup) {
      await deleteLegacyPublicCatalogMain();
    }
    if (!params.skipHeaderEnsure) {
      await ensurePublicCatalogHeaderDoc({
        user: params.user,
        catalog: params.catalogHeader,
        catalogId: targetId
      });
    }

    const mirrorRef = doc(db, PUBLIC_CATALOG_COLLECTION, targetId, 'products', safeProdId);
    let existingMirrorData: Record<string, unknown> | null = null;
    try {
      const mirrorSnap = await runWithTimeout(
        getDoc(mirrorRef),
        6_000,
        'انتهت مهلة قراءة نسخة الكتالوج'
      );
      if (mirrorSnap.exists()) {
        existingMirrorData = mirrorSnap.data() as Record<string, unknown>;
      }
    } catch {
      existingMirrorData = null;
    }

    const mirrorPayload: Record<string, unknown> = {
      id: safeProdId,
      name: verifiedProduct.name,
      categoryId: verifiedProduct.categoryId,
      price: verifiedProduct.price,
      stock: verifiedProduct.stock,
      unitType: verifiedProduct.unitType,
      published: true,
      isPublished: true,
      ownerUid: params.user.uid,
      createdAt: isFirestoreTimestampLike(existingMirrorData?.createdAt)
        ? existingMirrorData!.createdAt
        : serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    if (verifiedProduct.nameEn) mirrorPayload.nameEn = verifiedProduct.nameEn;
    if (verifiedProduct.barcode) mirrorPayload.barcode = verifiedProduct.barcode;
    const verifiedHttpUrl = verifiedProduct.image_url || verifiedProduct.imageUrl;
    if (verifiedHttpUrl) {
      mirrorPayload.image_url = verifiedHttpUrl;
      mirrorPayload.imageUrl = verifiedHttpUrl;
      mirrorPayload.image = verifiedHttpUrl;
      if (existingMirrorData && 'imageBase64' in existingMirrorData) {
        mirrorPayload.imageBase64 = deleteField();
      }
    } else if (verifiedProduct.imageBase64) {
      mirrorPayload.imageBase64 = verifiedProduct.imageBase64;
      if (existingMirrorData && 'image_url' in existingMirrorData) {
        mirrorPayload.image_url = deleteField();
      }
      if (existingMirrorData && 'imageUrl' in existingMirrorData) {
        mirrorPayload.imageUrl = deleteField();
      }
      if (existingMirrorData && 'image' in existingMirrorData) {
        mirrorPayload.image = deleteField();
      }
    }
    if (verifiedProduct.color) mirrorPayload.color = verifiedProduct.color;
    if (verifiedProduct.variants && verifiedProduct.variants.length > 0) {
      mirrorPayload.variants = verifiedProduct.variants;
    }
    if (existingMirrorData) {
      for (const existingKey of Object.keys(existingMirrorData)) {
        if (!ALLOWED_PUBLIC_CATALOG_PRODUCT_KEYS.has(existingKey)) {
          mirrorPayload[existingKey] = deleteField();
        }
      }
    }

    await runWithTimeout(
      setDoc(mirrorRef, mirrorPayload, { merge: true }),
      8_000,
      `انتهت مهلة مزامنة نسخة الكتالوج (${cleanName})`
    );
  } catch (mirrorErr) {
    // Primary write & verification in `products/{safeProdId}` already succeeded and was confirmed from server.
    console.warn('Secondary public_catalog mirror write warning:', mirrorErr);
  }

  return {
    catalogId: targetId,
    product: verifiedProduct,
    verified: true
  };
}

/**
 * Explicitly delete a published product document from Firestore (`/products/{productId}` and mirror).
 * Should ONLY be called when the user explicitly deletes the product themselves.
 */
export async function unpublishSingleProductFromCatalog(
  catalogId: string | undefined,
  productId: string
): Promise<string> {
  const targetId = normalizePublicCatalogId(catalogId);
  const safeProdId = normalizePublicProductId(productId);
  const topProductPath = `${PUBLISHED_PRODUCTS_COLLECTION}/${safeProdId}`;
  try {
    await runWithTimeout(
      deleteDoc(doc(db, PUBLISHED_PRODUCTS_COLLECTION, safeProdId)),
      10_000,
      'انتهت مهلة حذف المنتوج من Firestore (10 ثوانٍ)'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, topProductPath);
  }

  // Also clean up secondary mirror if present
  try {
    await runWithTimeout(
      deleteDoc(doc(db, PUBLIC_CATALOG_COLLECTION, targetId, 'products', safeProdId)),
      6_000,
      'انتهت مهلة حذف نسخة الكتالوج'
    );
  } catch {
    // ignore if mirror doc didn't exist
  }

  return targetId;
}

/**
 * Publish storefront catalog header + products one-by-one into `/public_catalog/{catalogId}/products/{productId}`.
 */
export async function publishCatalogSnapshot(params: {
  user: User;
  catalog: StorefrontCatalog;
  catalogId?: string;
}): Promise<string> {
  const targetId = normalizePublicCatalogId(params.catalogId);
  await deleteLegacyPublicCatalogMain();
  await ensurePublicCatalogHeaderDoc({
    user: params.user,
    catalog: params.catalog,
    catalogId: targetId
  });

  const cleanProducts = (params.catalog.products || [])
    .filter((p) => p && p.id && p.name && !isSyntheticOrDemoProduct(p))
    .slice(0, 2500);

  for (const product of cleanProducts) {
    await publishSingleProductToCatalog({
      user: params.user,
      product,
      catalogId: targetId,
      storeId: params.catalog.sourceDocId,
      catalogHeader: params.catalog,
      skipHeaderEnsure: true,
      skipLegacyCleanup: true
    });
  }

  return targetId;
}
