import {
  collection,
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

const KADI_POS_COLLECTION = 'kadi_pos';
const PUBLIC_CATALOG_COLLECTION = 'public_catalog';
const DEFAULT_PUBLIC_CATALOG_ID = 'main';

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

function sanitizeUnitType(raw: unknown): StorefrontUnitType {
  if (raw === 'kg' || raw === 'gram' || raw === 'liter' || raw === 'box' || raw === 'piece') {
    return raw;
  }
  return 'piece';
}

function mapRawProducts(rawProducts: unknown): StorefrontProduct[] {
  if (!Array.isArray(rawProducts)) return [];
  const out: StorefrontProduct[] = [];

  for (const item of rawProducts.slice(0, 2500)) {
    if (!item || typeof item !== 'object') continue;
    const p = item as Record<string, unknown>;
    const id = typeof p.id === 'string' ? p.id.trim().slice(0, 128) : '';
    const name = typeof p.name === 'string' ? p.name.trim().slice(0, 160) : '';
    const nameEn = typeof p.nameEn === 'string' ? p.nameEn.trim().slice(0, 160) : '';
    if (!id || !name || isSyntheticOrDemoProduct({ id, name, nameEn })) continue;

    const priceNum = Number(p.price);
    const stockNum = Number(p.stock);
    const imageStr = typeof p.image === 'string' ? p.image.trim() : undefined;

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

    out.push({
      id,
      name,
      ...(typeof p.nameEn === 'string' && p.nameEn.trim()
        ? { nameEn: p.nameEn.trim().slice(0, 160) }
        : {}),
      categoryId:
        typeof p.categoryId === 'string' && p.categoryId.trim()
          ? p.categoryId.trim().slice(0, 128)
          : 'general',
      price: Number.isFinite(priceNum) && priceNum >= 0 ? Number(priceNum.toFixed(2)) : 0,
      stock: Number.isFinite(stockNum) ? Number(stockNum.toFixed(3)) : 0,
      unitType: sanitizeUnitType(p.unitType),
      ...(imageStr && imageStr.length <= 200000 ? { image: imageStr } : {}),
      ...(typeof p.color === 'string' && p.color.trim() ? { color: p.color.trim().slice(0, 32) } : {}),
      ...(variants && variants.length > 0 ? { variants } : {}),
      ...(Number.isFinite(Number(p.updatedAt)) ? { updatedAt: Number(p.updatedAt) } : {})
    });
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
  data: Record<string, unknown>
): StorefrontCatalog {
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
      ? { storeImage: data.storeImage.trim().slice(0, 140000) }
      : {}),
    ...(typeof data.storeDescription === 'string' && data.storeDescription.trim()
      ? { storeDescription: data.storeDescription.trim().slice(0, 500) }
      : {}),
    currency:
      typeof data.currency === 'string' && data.currency.trim()
        ? resolveCurrencyLabel(data.currency)
        : 'د.م',
    categories: mapRawCategories(data.categories),
    products: mapRawProducts(data.products),
    sourceDocId: typeof data.sourceDocId === 'string' ? data.sourceDocId : catalogId,
    sourceLastUpdated: Number.isFinite(Number(data.sourceLastUpdated))
      ? Number(data.sourceLastUpdated)
      : 0,
    isPublished: data.isPublished !== false,
    ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : undefined
  };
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
      // Only throw hard permission error if it's not a missing doc
      const code = (error as { code?: string })?.code || '';
      if (code && code !== 'not-found' && code !== 'permission-denied') {
        handleFirestoreError(error, OperationType.GET, perUserPath);
      }
    }
  }

  // Query owned documents in kadi_pos (bounded)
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

  // Fallback to legacy shared `kadi_pos/store` if this user is an operator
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
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          const id = typeof data.id === 'string' && data.id ? data.id : d.id;
          const img =
            typeof data.imageUrl === 'string' && data.imageUrl
              ? data.imageUrl
              : typeof data.image === 'string'
              ? data.image
              : undefined;
          return {
            id,
            name: typeof data.name === 'string' ? data.name : '',
            nameEn: typeof data.nameEn === 'string' ? data.nameEn : undefined,
            categoryId: typeof data.categoryId === 'string' ? data.categoryId : 'general',
            price: Number(data.price) || 0,
            stock: Number(data.stock) || 0,
            unitType: sanitizeUnitType(data.unitType),
            ...(img ? { image: img } : {}),
            ...(typeof data.color === 'string' ? { color: data.color } : {})
          } as StorefrontProduct;
        })
        .filter((p) => p.id && p.name && !isSyntheticOrDemoProduct(p));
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
 * Fetch the publicly published storefront catalog from Firestore (`public_catalog`).
 * Works for any website visitor without requiring login.
 */
export async function fetchPublicStorefrontCatalog(
  requestedCatalogId?: string | null
): Promise<StorefrontCatalog | null> {
  const candidateId =
    requestedCatalogId && isValidFirestoreId(requestedCatalogId)
      ? requestedCatalogId.trim()
      : DEFAULT_PUBLIC_CATALOG_ID;

  const targetPath = `${PUBLIC_CATALOG_COLLECTION}/${candidateId}`;
  try {
    const directSnap = await runWithTimeout(
      getDoc(doc(db, PUBLIC_CATALOG_COLLECTION, candidateId)),
      10_000,
      'انتهت مهلة تحميل المتجر الإلكتروني (10 ثوانٍ)'
    );
    if (directSnap.exists()) {
      const parsed = parsePublicCatalogDoc(
        directSnap.id,
        directSnap.data() as Record<string, unknown>
      );
      if (parsed.isPublished) {
        return parsed;
      }
    }
  } catch (error) {
    const code = (error as { code?: string })?.code || '';
    if (code !== 'permission-denied' && code !== 'not-found') {
      handleFirestoreError(error, OperationType.GET, targetPath);
    }
  }

  // Fallback: query latest published catalog (bounded to 1)
  try {
    const q = query(
      collection(db, PUBLIC_CATALOG_COLLECTION),
      where('isPublished', '==', true),
      limit(1)
    );
    const listSnap = await runWithTimeout(
      getDocs(q),
      10_000,
      'انتهت مهلة البحث عن الكتالوج المنشور (10 ثوانٍ)'
    );
    if (!listSnap.empty) {
      const first = listSnap.docs[0];
      return parsePublicCatalogDoc(first.id, first.data() as Record<string, unknown>);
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
    const mainSnap = await runWithTimeout(
      getDoc(doc(db, PUBLIC_CATALOG_COLLECTION, DEFAULT_PUBLIC_CATALOG_ID)),
      10_000,
      'انتهت مهلة جلب المنتجات المنشورة من الموقع (10 ثوانٍ)'
    );
    if (mainSnap.exists()) {
      const parsed = parsePublicCatalogDoc(
        mainSnap.id,
        mainSnap.data() as Record<string, unknown>
      );
      if (!cleanUid || !parsed.ownerUid || parsed.ownerUid === cleanUid) {
        if (parsed.isPublished || (cleanUid && parsed.ownerUid === cleanUid)) {
          return parsed;
        }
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
          return parsePublicCatalogDoc(
            scopedSnap.id,
            scopedSnap.data() as Record<string, unknown>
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
  const cleanId = isValidFirestoreId(catalogId) ? catalogId : DEFAULT_PUBLIC_CATALOG_ID;
  const targetPath = `${PUBLIC_CATALOG_COLLECTION}/${cleanId}`;
  return onSnapshot(
    doc(db, PUBLIC_CATALOG_COLLECTION, cleanId),
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      const parsed = parsePublicCatalogDoc(
        snapshot.id,
        snapshot.data() as Record<string, unknown>
      );
      onData(parsed);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, targetPath);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(error)));
      }
    }
  );
}

/**
 * Compact products if large base64 data URIs push payload near Firestore's 1MB document limit.
 */
function compactCatalogProductsForPublish(products: StorefrontProduct[]): StorefrontProduct[] {
  const sanitized = products
    .filter((p) => !isSyntheticOrDemoProduct(p))
    .slice(0, 2500)
    .map((p) => {
    const out: Record<string, unknown> = {
      id: p.id,
      name: p.name.slice(0, 160),
      categoryId: p.categoryId.slice(0, 128),
      price: Number.isFinite(p.price) ? Number(p.price.toFixed(2)) : 0,
      stock: Number.isFinite(p.stock) ? Number(p.stock.toFixed(3)) : 0,
      unitType: p.unitType
    };
    if (p.nameEn) out.nameEn = p.nameEn.slice(0, 160);
    if (p.color) out.color = p.color.slice(0, 32);
    if (p.variants && p.variants.length > 0) out.variants = p.variants;
    if (typeof p.updatedAt === 'number') out.updatedAt = p.updatedAt;
    if (p.image) out.image = p.image;
    return out as unknown as StorefrontProduct;
  });

  const approxBytes = JSON.stringify(sanitized).length;
  if (approxBytes <= 820_000) {
    return sanitized;
  }

  // Strip large inline data URIs if document nears 1MB cap while keeping URL images
  return sanitized.map((p) => {
    if (p.image && p.image.startsWith('data:') && p.image.length > 2500) {
      const { image: _dropped, ...rest } = p;
      return rest;
    }
    return p;
  });
}

/**
 * Publish sanitized storefront products (photo, price, quantity, categories, store info)
 * into `/public_catalog/{catalogId}` so public website visitors can browse them from Firestore.
 */
export async function publishCatalogSnapshot(params: {
  user: User;
  catalog: StorefrontCatalog;
  catalogId?: string;
}): Promise<string> {
  const targetId =
    params.catalogId && isValidFirestoreId(params.catalogId)
      ? params.catalogId
      : DEFAULT_PUBLIC_CATALOG_ID;
  const targetPath = `${PUBLIC_CATALOG_COLLECTION}/${targetId}`;
  const docRef = doc(db, PUBLIC_CATALOG_COLLECTION, targetId);

  const compactProducts = compactCatalogProductsForPublish(params.catalog.products);
  const compactCategories = params.catalog.categories.slice(0, 200).map((c) => ({
    id: c.id.slice(0, 128),
    name: c.name.slice(0, 120),
    ...(c.nameEn ? { nameEn: c.nameEn.slice(0, 120) } : {}),
    ...(c.color ? { color: c.color.slice(0, 32) } : {})
  }));

  try {
    const existingSnap = await runWithTimeout(
      getDoc(docRef),
      10_000,
      'انتهت مهلة قراءة الكتالوج المنشور (10 ثوانٍ)'
    );
    if (existingSnap.exists()) {
      const existingData = existingSnap.data() as Record<string, unknown>;
      // Only update if owned by this user; otherwise write to owner-scoped doc ID
      if (existingData.ownerUid && existingData.ownerUid !== params.user.uid) {
        const scopedId = `store_${params.user.uid}`;
        return publishCatalogSnapshot({ ...params, catalogId: scopedId });
      }

      const updatePayload: Record<string, unknown> = {
        storeName: (params.catalog.storeName || 'kadi pos').slice(0, 160),
        currency: (params.catalog.currency || 'د.م').slice(0, 16),
        categories: compactCategories,
        products: compactProducts,
        isPublished: true,
        sourceDocId: params.catalog.sourceDocId.slice(0, 128),
        sourceLastUpdated: params.catalog.sourceLastUpdated || Date.now(),
        ownerUid: existingData.ownerUid,
        createdAt: existingData.createdAt,
        updatedAt: serverTimestamp()
      };
      if (params.catalog.storeAddress && params.catalog.storeAddress.trim()) {
        updatePayload.storeAddress = params.catalog.storeAddress.trim().slice(0, 240);
      }
      if (params.catalog.storePhone && params.catalog.storePhone.trim()) {
        updatePayload.storePhone = params.catalog.storePhone.trim().slice(0, 40);
      }
      if (
        params.catalog.storeImage &&
        params.catalog.storeImage.trim() &&
        params.catalog.storeImage.trim().length <= 140000
      ) {
        updatePayload.storeImage = params.catalog.storeImage.trim();
      }
      if (params.catalog.storeDescription && params.catalog.storeDescription.trim()) {
        updatePayload.storeDescription = params.catalog.storeDescription.trim().slice(0, 500);
      }

      await runWithTimeout(
        setDoc(docRef, updatePayload, { merge: true }),
        10_000,
        'انتهت مهلة نشر الكتالوج في الموقع (10 ثوانٍ)'
      );
      return targetId;
    }

    const createPayload: Record<string, unknown> = {
      storeName: (params.catalog.storeName || 'kadi pos').slice(0, 160),
      currency: (params.catalog.currency || 'د.م').slice(0, 16),
      categories: compactCategories,
      products: compactProducts,
      isPublished: true,
      sourceDocId: params.catalog.sourceDocId.slice(0, 128),
      sourceLastUpdated: params.catalog.sourceLastUpdated || Date.now(),
      ownerUid: params.user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    if (params.catalog.storeAddress && params.catalog.storeAddress.trim()) {
      createPayload.storeAddress = params.catalog.storeAddress.trim().slice(0, 240);
    }
    if (params.catalog.storePhone && params.catalog.storePhone.trim()) {
      createPayload.storePhone = params.catalog.storePhone.trim().slice(0, 40);
    }
    if (
      params.catalog.storeImage &&
      params.catalog.storeImage.trim() &&
      params.catalog.storeImage.trim().length <= 140000
    ) {
      createPayload.storeImage = params.catalog.storeImage.trim();
    }
    if (params.catalog.storeDescription && params.catalog.storeDescription.trim()) {
      createPayload.storeDescription = params.catalog.storeDescription.trim().slice(0, 500);
    }

    await runWithTimeout(
      setDoc(docRef, createPayload, { merge: true }),
      10_000,
      'انتهت مهلة إنشاء الكتالوج في الموقع (10 ثوانٍ)'
    );
    return targetId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, targetPath);
  }
}
