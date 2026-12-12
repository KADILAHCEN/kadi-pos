import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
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

const ALLOWED_PUBLIC_CATALOG_PRODUCT_KEYS = new Set([
  'id',
  'name',
  'nameEn',
  'categoryId',
  'price',
  'stock',
  'unitType',
  'imageBase64',
  'imageUrl',
  'image',
  'color',
  'variants',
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
  const rawBase64 = sanitizeImageBase64ForFirestore(p.imageBase64);
  const rawImageField = typeof p.image === 'string' && p.image.trim() ? p.image.trim() : undefined;
  const rawUrl = sanitizeHttpsUrlForFirestore(p.imageUrl) || sanitizeHttpsUrlForFirestore(p.image);
  const fallbackBase64 =
    rawBase64 ||
    (rawImageField && sanitizeImageBase64ForFirestore(rawImageField)) ||
    (typeof p.imageUrl === 'string' && sanitizeImageBase64ForFirestore(p.imageUrl)) ||
    undefined;
  const displayImg = fallbackBase64 || rawUrl || (rawImageField && rawImageField.length < MAX_FIRESTORE_BASE64_LIMIT_BYTES ? rawImageField : undefined);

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

  return {
    id,
    name,
    ...(nameEn ? { nameEn } : {}),
    categoryId:
      typeof p.categoryId === 'string' && p.categoryId.trim()
        ? p.categoryId.trim().slice(0, 128)
        : 'general',
    price: Number.isFinite(priceNum) && priceNum >= 0 ? Number(priceNum.toFixed(2)) : 0,
    stock: Number.isFinite(stockNum) ? Number(stockNum.toFixed(3)) : 0,
    unitType: sanitizeUnitType(p.unitType),
    ...(fallbackBase64 ? { imageBase64: fallbackBase64 } : {}),
    ...(rawUrl ? { imageUrl: rawUrl } : {}),
    ...(displayImg ? { image: displayImg } : {}),
    ...(typeof p.color === 'string' && p.color.trim() ? { color: p.color.trim().slice(0, 32) } : {}),
    ...(variants && variants.length > 0 ? { variants } : {}),
    ...(Number.isFinite(Number(p.updatedAt)) ? { updatedAt: Number(p.updatedAt) } : {})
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
 * Fetch the publicly published storefront catalog from Firestore (`public_catalog/{catalogId}` + `/products` subcollection).
 * Works for any website visitor without requiring login.
 */
export async function fetchPublicStorefrontCatalog(
  requestedCatalogId?: string | null
): Promise<StorefrontCatalog | null> {
  const candidateId = normalizePublicCatalogId(requestedCatalogId);
  const targetPath = `${PUBLIC_CATALOG_COLLECTION}/${candidateId}`;

  try {
    const directSnap = await runWithTimeout(
      getDoc(doc(db, PUBLIC_CATALOG_COLLECTION, candidateId)),
      10_000,
      'انتهت مهلة تحميل المتجر الإلكتروني (10 ثوانٍ)'
    );
    if (directSnap.exists()) {
      const rawData = directSnap.data() as Record<string, unknown>;
      if (rawData.isPublished !== false) {
        const subProducts = await fetchPublicCatalogSubcollectionProducts(directSnap.id);
        return parsePublicCatalogDoc(directSnap.id, rawData, subProducts);
      }
    }
  } catch (error) {
    const code = (error as { code?: string })?.code || '';
    if (code !== 'permission-denied' && code !== 'not-found') {
      handleFirestoreError(error, OperationType.GET, targetPath);
    }
  }

  // Fallback: query latest published catalog (bounded, skipping legacy 'main' if another exists)
  try {
    const q = query(
      collection(db, PUBLIC_CATALOG_COLLECTION),
      where('isPublished', '==', true),
      limit(5)
    );
    const listSnap = await runWithTimeout(
      getDocs(q),
      10_000,
      'انتهت مهلة البحث عن الكتالوج المنشور (10 ثوانٍ)'
    );
    if (!listSnap.empty) {
      const preferred =
        listSnap.docs.find((d) => d.id !== LEGACY_PUBLIC_CATALOG_ID) || listSnap.docs[0];
      const subProducts = await fetchPublicCatalogSubcollectionProducts(preferred.id);
      return parsePublicCatalogDoc(
        preferred.id,
        preferred.data() as Record<string, unknown>,
        subProducts
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, PUBLIC_CATALOG_COLLECTION);
  }

  return null;
}

/**
 * Fetch the live published storefront catalog from Firestore (`public_catalog`)
 * for Kadi POS Scan & Publish & PublishedScreen sync — including after app reinstall.
 */
export async function fetchLivePublicCatalogForPos(
  ownerUid?: string | null
): Promise<StorefrontCatalog | null> {
  const cleanUid = typeof ownerUid === 'string' ? ownerUid.trim() : '';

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
        return parsePublicCatalogDoc(defaultSnap.id, rawData, subProducts);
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

  if (cleanUid) {
    const scopedId = `store_${cleanUid}`;
    if (isValidFirestoreId(scopedId)) {
      try {
        const scopedSnap = await getDoc(doc(db, PUBLIC_CATALOG_COLLECTION, scopedId));
        if (scopedSnap.exists()) {
          const subProducts = await fetchPublicCatalogSubcollectionProducts(scopedSnap.id);
          return parsePublicCatalogDoc(
            scopedSnap.id,
            scopedSnap.data() as Record<string, unknown>,
            subProducts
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
  let latestSubProducts: StorefrontProduct[] | null = null;

  const emitCombined = () => {
    if (!headerExists || !latestHeaderData) {
      onData(null);
      return;
    }
    onData(parsePublicCatalogDoc(cleanId, latestHeaderData, latestSubProducts || undefined));
  };

  const unsubHeader = onSnapshot(
    doc(db, PUBLIC_CATALOG_COLLECTION, cleanId),
    (snapshot) => {
      if (!snapshot.exists()) {
        headerExists = false;
        latestHeaderData = null;
        onData(null);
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
      if (headerExists) {
        emitCombined();
      }
    },
    () => {
      // ignore transient subcollection listener errors
    }
  );

  return () => {
    unsubHeader();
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
 * Publish ONE product at a time to `/public_catalog/{catalogId}/products/{productId}`,
 * compressing any image to 400x400 JPEG in Firebase Storage (never storing base64 in Firestore)
 * and cleaning up any legacy `public_catalog/main` document.
 */
export async function publishSingleProductToCatalog(params: {
  user: User;
  product: StorefrontProduct;
  catalogId?: string;
  storeId?: string;
  catalogHeader?: Partial<StorefrontCatalog>;
  skipHeaderEnsure?: boolean;
  skipLegacyCleanup?: boolean;
}): Promise<{ catalogId: string; product: StorefrontProduct }> {
  const targetId = normalizePublicCatalogId(params.catalogId);
  const safeProdId = normalizePublicProductId(params.product.id);
  const targetPath = `${PUBLIC_CATALOG_COLLECTION}/${targetId}/products/${safeProdId}`;

  if (isSyntheticOrDemoProduct(params.product)) {
    throw new Error('Cannot publish synthetic/demo product');
  }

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

  // Compress product image directly to Base64 (< 300KB) for Firestore `imageBase64` (no Firebase Storage)
  let rawImage = (params.product.imageBase64 || params.product.image || params.product.imageUrl || '').trim();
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

  let imageBase64 = sanitizeImageBase64ForFirestore(rawImage) || '';
  let httpsImageUrl = sanitizeHttpsUrlForFirestore(rawImage) || '';

  if (!imageBase64 && rawImage) {
    try {
      const compressed = await compressImageToFirestoreBase64(rawImage);
      imageBase64 = sanitizeImageBase64ForFirestore(compressed) || '';
    } catch (compressErr) {
      console.error('Failed to compress product image for Firestore imageBase64:', compressErr);
      imageBase64 = '';
    }
  }
  if (imageBase64) {
    httpsImageUrl = '';
  }

  const cleanName = (params.product.name || '').trim().slice(0, 160);
  const cleanNameEn = (params.product.nameEn || '').trim().slice(0, 160);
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

  const prodRef = doc(db, PUBLIC_CATALOG_COLLECTION, targetId, 'products', safeProdId);

  try {
    let existingProductData: Record<string, unknown> | null = null;
    try {
      const existingSnap = await runWithTimeout(
        getDoc(prodRef),
        8_000,
        'انتهت مهلة قراءة بيانات المنتوج المنشور'
      );
      if (existingSnap.exists()) {
        existingProductData = existingSnap.data() as Record<string, unknown>;
      }
    } catch {
      existingProductData = null;
    }

    if (
      !imageBase64 &&
      !httpsImageUrl &&
      params.product.imageBase64 === undefined &&
      params.product.image === undefined &&
      params.product.imageUrl === undefined &&
      existingProductData
    ) {
      imageBase64 = sanitizeImageBase64ForFirestore(existingProductData.imageBase64) || '';
      if (!imageBase64) {
        httpsImageUrl =
          sanitizeHttpsUrlForFirestore(existingProductData.imageUrl || existingProductData.image) || '';
      }
    }

    const docPayload: Record<string, unknown> = {
      id: safeProdId,
      name: cleanName,
      categoryId: cleanCategoryId,
      price: cleanPrice,
      stock: cleanStock,
      unitType: cleanUnitType,
      isPublished: true,
      ownerUid: params.user.uid,
      createdAt: isFirestoreTimestampLike(existingProductData?.createdAt)
        ? existingProductData!.createdAt
        : serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    if (cleanNameEn) docPayload.nameEn = cleanNameEn;
    if (imageBase64) {
      docPayload.imageBase64 = imageBase64;
      if (existingProductData && 'imageUrl' in existingProductData) {
        docPayload.imageUrl = deleteField();
      }
      if (existingProductData && 'image' in existingProductData) {
        docPayload.image = deleteField();
      }
    } else if (httpsImageUrl) {
      docPayload.imageUrl = httpsImageUrl;
      docPayload.image = httpsImageUrl;
      if (existingProductData && 'imageBase64' in existingProductData) {
        docPayload.imageBase64 = deleteField();
      }
    } else if (existingProductData) {
      if (
        'imageBase64' in existingProductData &&
        !sanitizeImageBase64ForFirestore(existingProductData.imageBase64)
      ) {
        docPayload.imageBase64 = deleteField();
      }
      if (
        'imageUrl' in existingProductData &&
        !sanitizeHttpsUrlForFirestore(existingProductData.imageUrl)
      ) {
        docPayload.imageUrl = deleteField();
      }
      if (
        'image' in existingProductData &&
        !sanitizeHttpsUrlForFirestore(existingProductData.image)
      ) {
        docPayload.image = deleteField();
      }
    }
    if (cleanColor) docPayload.color = cleanColor;
    if (cleanVariants && cleanVariants.length > 0) docPayload.variants = cleanVariants;

    if (existingProductData) {
      for (const existingKey of Object.keys(existingProductData)) {
        if (!ALLOWED_PUBLIC_CATALOG_PRODUCT_KEYS.has(existingKey)) {
          docPayload[existingKey] = deleteField();
        }
      }
    }

    await runWithTimeout(
      setDoc(prodRef, docPayload, { merge: true }),
      10_000,
      `انتهت مهلة نشر المنتوج (${cleanName}) في الموقع (10 ثوانٍ)`
    );

    const displayImg = imageBase64 || httpsImageUrl;
    const publishedProduct: StorefrontProduct = {
      id: safeProdId,
      name: cleanName,
      ...(cleanNameEn ? { nameEn: cleanNameEn } : {}),
      categoryId: cleanCategoryId,
      price: cleanPrice,
      stock: cleanStock,
      unitType: cleanUnitType,
      ...(imageBase64 ? { imageBase64 } : {}),
      ...(httpsImageUrl ? { imageUrl: httpsImageUrl } : {}),
      ...(displayImg ? { image: displayImg } : {}),
      ...(cleanColor ? { color: cleanColor } : {}),
      ...(cleanVariants && cleanVariants.length > 0 ? { variants: cleanVariants } : {}),
      updatedAt: Date.now()
    };

    return {
      catalogId: targetId,
      product: publishedProduct
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, targetPath);
  }
}

/**
 * Remove a single product document from `/public_catalog/{catalogId}/products/{productId}`.
 */
export async function unpublishSingleProductFromCatalog(
  catalogId: string | undefined,
  productId: string
): Promise<string> {
  const targetId = normalizePublicCatalogId(catalogId);
  const safeProdId = normalizePublicProductId(productId);
  const targetPath = `${PUBLIC_CATALOG_COLLECTION}/${targetId}/products/${safeProdId}`;
  try {
    await runWithTimeout(
      deleteDoc(doc(db, PUBLIC_CATALOG_COLLECTION, targetId, 'products', safeProdId)),
      10_000,
      'انتهت مهلة حذف المنتوج من الموقع (10 ثوانٍ)'
    );
    return targetId;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, targetPath);
  }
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
