/**
 * Dedicated Offline-First IndexedDB Database: `kadi_db`
 * Single source of truth for ALL catalog products, soft-delete tombstones,
 * and compressed (<= 300x300) Base64 offline images.
 *
 * Guarantees:
 * - Zero dependency on browser Cache Storage or localStorage for products/images.
 * - Serialized atomic diff transactions (never calls `store.clear()` mid-save).
 * - Automatic non-destructive migration from legacy `productsDB` and `kadi_pos_indexed_db`.
 */

import type { Product } from '../types';
import { resolveProductImageUrl } from './productImages';
import {
  compressImageDataUrl,
  estimateDataUrlBytes,
  MAX_PRODUCT_IMAGE_BYTES,
  MAX_PRODUCT_IMAGE_DIM
} from './imageUtils';

export const PRODUCTS_DB_NAME = 'kadi_db';
export const LEGACY_PRODUCTS_DB_NAME = 'productsDB';
export const PRODUCTS_DB_VERSION = 1;

export const PRODUCTS_DB_STORES = {
  PRODUCTS: 'products',
  IMAGES: 'images',
  META: 'meta'
} as const;

export const PRODUCTS_DB_META_KEYS = {
  MIGRATED_V1: 'products_migrated_v1',
  MIGRATED_KADI_DB_V1: 'kadi_db_migrated_from_productsdb_v1',
  INITIALIZED_V1: 'products_initialized_v1',
  DELETED_TOMBSTONES_V1: 'deleted_product_tombstones_v1'
} as const;

export interface DeletedProductSnapshot {
  id: string;
  deletedAt: number;
  name?: string;
  barcode?: string;
  price?: number;
  costPrice?: number;
  stock?: number;
  categoryId?: string;
  unitType?: Product['unitType'];
  sku?: string;
}

export interface ProductsDBImageEntry {
  image?: string;
  sourceUrl?: string;
  imageProduct?: string;
  imageUsage?: string;
  additionalImages?: string[];
  updatedAt: number;
  deletedAt?: number;
}

export interface ProductsDBImageRecord {
  key: string;
  productId?: string;
  sourceUrl?: string;
  image?: string;
  imageProduct?: string;
  imageUsage?: string;
  additionalImages?: string[];
  updatedAt: number;
  deletedAt?: number;
}

export function getProductImageStoreKey(productId: string): string {
  return `prod:${productId}`;
}

export function getUrlImageStoreKey(sourceUrl: string): string {
  return `url:${sourceUrl.trim()}`;
}

function isInlineImage(src?: string | null): boolean {
  return typeof src === 'string' && src.trim().startsWith('data:image/');
}

function isHttpUrl(src?: string | null): boolean {
  return typeof src === 'string' && /^https?:\/\//i.test(src.trim());
}

let productsDbPromise: Promise<IDBDatabase> | null = null;
let productsWriteQueue: Promise<boolean> = Promise.resolve(true);
let imagesWriteQueue: Promise<boolean> = Promise.resolve(true);

export function resetProductsDBConnectionForTests(): void {
  productsDbPromise = null;
  productsWriteQueue = Promise.resolve(true);
  imagesWriteQueue = Promise.resolve(true);
}

export function getProductsDB(): Promise<IDBDatabase> {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return Promise.reject(new Error('IndexedDB is not supported in this environment'));
  }

  if (!productsDbPromise) {
    productsDbPromise = new Promise((resolve, reject) => {
      const request = window.indexedDB.open(PRODUCTS_DB_NAME, PRODUCTS_DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(PRODUCTS_DB_STORES.PRODUCTS)) {
          db.createObjectStore(PRODUCTS_DB_STORES.PRODUCTS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(PRODUCTS_DB_STORES.IMAGES)) {
          db.createObjectStore(PRODUCTS_DB_STORES.IMAGES, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(PRODUCTS_DB_STORES.META)) {
          db.createObjectStore(PRODUCTS_DB_STORES.META, { keyPath: 'key' });
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          productsDbPromise = null;
        };
        resolve(db);
      };

      request.onerror = () => {
        productsDbPromise = null;
        reject(request.error);
      };
    });
  }

  return productsDbPromise;
}

export function computeDiffIdsToDelete(existingIds: string[], nextItems: Array<{ id: string }>): string[] {
  const nextSet = new Set(nextItems.map((it) => it.id).filter(Boolean));
  return existingIds.filter((id) => Boolean(id) && !nextSet.has(id));
}

export function mergeProductListsNonDestructively(
  primary: Product[],
  secondary: Product[]
): Product[] {
  const byId = new Map<string, Product>();
  const addOrUpdate = (item: Product) => {
    if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !item.id) return;
    const prev = byId.get(item.id);
    if (!prev) {
      byId.set(item.id, item);
      return;
    }
    const prevTs = Number(prev.updatedAt) || 0;
    const nextTs = Number(item.updatedAt) || 0;
    const winner = nextTs > prevTs ? item : prev;
    const preservedInlineImg =
      (isInlineImage(winner.image) ? winner.image : undefined) ||
      (isInlineImage(prev.image) ? prev.image : undefined) ||
      (isInlineImage(item.image) ? item.image : undefined) ||
      winner.image ||
      prev.image ||
      item.image;
    const preservedImg2 =
      resolveProductImageUrl(winner.imageProduct ?? winner.image_2) ||
      resolveProductImageUrl(prev.imageProduct ?? prev.image_2) ||
      resolveProductImageUrl(item.imageProduct ?? item.image_2);
    const preservedImg3 =
      resolveProductImageUrl(winner.imageUsage ?? winner.image_3) ||
      resolveProductImageUrl(prev.imageUsage ?? prev.image_3) ||
      resolveProductImageUrl(item.imageUsage ?? item.image_3);
    const normalizeExtras = (arr?: string[]) =>
      Array.isArray(arr) ? arr.map((u) => resolveProductImageUrl(u)).filter(Boolean) : [];
    const winnerExtras = normalizeExtras(winner.additionalImages);
    const prevExtras = normalizeExtras(prev.additionalImages);
    const itemExtras = normalizeExtras(item.additionalImages);
    const preservedExtras =
      winnerExtras.length > 0 ? winnerExtras : prevExtras.length > 0 ? prevExtras : itemExtras;
    byId.set(item.id, {
      ...winner,
      ...(preservedInlineImg ? { image: preservedInlineImg } : {}),
      ...(preservedImg2 ? { imageProduct: preservedImg2, image_2: preservedImg2 } : {}),
      ...(preservedImg3 ? { imageUsage: preservedImg3, image_3: preservedImg3 } : {}),
      ...(preservedExtras.length > 0 ? { additionalImages: preservedExtras } : {})
    });
  };

  secondary.forEach(addOrUpdate);
  primary.forEach(addOrUpdate);
  return Array.from(byId.values());
}

/**
 * Ensures any inline `data:image/` exceeding 300x300 / 95KB is compressed before saving.
 * Safe no-op in non-DOM test environments.
 */
export async function compressProductImageForDB(src?: string): Promise<string | undefined> {
  const clean = resolveProductImageUrl(src);
  if (!clean) return undefined;
  if (!isInlineImage(clean)) return clean;
  if (typeof document === 'undefined') return clean;
  if (estimateDataUrlBytes(clean) <= MAX_PRODUCT_IMAGE_BYTES && clean.startsWith('data:image/jpeg')) {
    return clean;
  }
  try {
    const compressed = await compressImageDataUrl(
      clean,
      MAX_PRODUCT_IMAGE_DIM,
      MAX_PRODUCT_IMAGE_DIM,
      0.65,
      MAX_PRODUCT_IMAGE_BYTES
    );
    return compressed && isInlineImage(compressed) ? compressed : clean;
  } catch {
    return clean;
  }
}

/**
 * Atomically persists the full catalog into `productsDB.products`.
 * Uses diff deletes + puts inside a single transaction (NO `store.clear()`),
 * so an unexpected refresh or interruption can never leave an empty catalog.
 */
export function saveAllProductsToProductsDB(products: Product[]): Promise<boolean> {
  const snapshot = Array.isArray(products)
    ? products.filter((p): p is Product => Boolean(p && typeof p === 'object' && typeof p.id === 'string' && p.id))
    : [];

  const run = productsWriteQueue
    .catch(() => true)
    .then(async () => {
      try {
        const db = await getProductsDB();
        return await new Promise<boolean>((resolve, reject) => {
          const tx = db.transaction(
            [PRODUCTS_DB_STORES.PRODUCTS, PRODUCTS_DB_STORES.META],
            'readwrite'
          );
          const store = tx.objectStore(PRODUCTS_DB_STORES.PRODUCTS);
          const metaStore = tx.objectStore(PRODUCTS_DB_STORES.META);

          metaStore.put({ key: PRODUCTS_DB_META_KEYS.INITIALIZED_V1, value: true });

          const keysReq = store.getAllKeys();
          keysReq.onsuccess = () => {
            const existingKeys = Array.isArray(keysReq.result)
              ? keysReq.result.map((k) => String(k))
              : [];
            const idsToDelete = computeDiffIdsToDelete(existingKeys, snapshot);
            for (const staleId of idsToDelete) {
              store.delete(staleId);
            }
            for (const item of snapshot) {
              store.put(item);
            }
          };

          tx.oncomplete = () => resolve(true);
          tx.onerror = () => reject(tx.error);
          tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
        });
      } catch (err) {
        console.warn('productsDB saveAllProductsToProductsDB failed:', err);
        return false;
      }
    });

  productsWriteQueue = run;
  return run;
}

export async function loadAllProductsFromProductsDB(): Promise<Product[] | null> {
  try {
    const db = await getProductsDB();
    return await new Promise<Product[] | null>((resolve, reject) => {
      const tx = db.transaction(
        [PRODUCTS_DB_STORES.PRODUCTS, PRODUCTS_DB_STORES.META],
        'readonly'
      );
      const store = tx.objectStore(PRODUCTS_DB_STORES.PRODUCTS);
      const metaStore = tx.objectStore(PRODUCTS_DB_STORES.META);
      const allReq = store.getAll();
      const initReq = metaStore.get(PRODUCTS_DB_META_KEYS.INITIALIZED_V1);

      let rows: Product[] = [];
      let isInitialized = false;

      allReq.onsuccess = () => {
        const raw = allReq.result;
        rows = Array.isArray(raw)
          ? (raw.filter((it) => it && typeof it === 'object' && typeof it.id === 'string') as Product[])
          : [];
      };
      initReq.onsuccess = () => {
        isInitialized = Boolean(initReq.result?.value === true);
      };

      tx.oncomplete = () => {
        if (rows.length > 0) {
          resolve(rows);
        } else if (isInitialized) {
          resolve([]);
        } else {
          resolve(null);
        }
      };
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('productsDB loadAllProductsFromProductsDB failed:', err);
    return null;
  }
}

export async function getProductsDBMeta<T>(key: string): Promise<T | null> {
  try {
    const db = await getProductsDB();
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction([PRODUCTS_DB_STORES.META], 'readonly');
      const store = tx.objectStore(PRODUCTS_DB_STORES.META);
      const req = store.get(key);
      req.onsuccess = () => {
        resolve(req.result !== undefined ? (req.result.value as T) : null);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function setProductsDBMeta<T>(key: string, value: T): Promise<boolean> {
  try {
    const db = await getProductsDB();
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction([PRODUCTS_DB_STORES.META], 'readwrite');
      const store = tx.objectStore(PRODUCTS_DB_STORES.META);
      store.put({ key, value });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    return false;
  }
}

export async function getProductImageRecordFromProductsDB(
  key: string
): Promise<ProductsDBImageRecord | null> {
  if (!key) return null;
  try {
    const db = await getProductsDB();
    return await new Promise<ProductsDBImageRecord | null>((resolve, reject) => {
      const tx = db.transaction([PRODUCTS_DB_STORES.IMAGES], 'readonly');
      const store = tx.objectStore(PRODUCTS_DB_STORES.IMAGES);
      const req = store.get(key);
      req.onsuccess = () => {
        const res = req.result as ProductsDBImageRecord | undefined;
        resolve(res && typeof res === 'object' ? res : null);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export function putProductImageRecordInProductsDB(record: ProductsDBImageRecord): Promise<boolean> {
  if (!record || !record.key) return Promise.resolve(false);
  const run = imagesWriteQueue
    .catch(() => true)
    .then(async () => {
      try {
        const db = await getProductsDB();
        return await new Promise<boolean>((resolve, reject) => {
          const tx = db.transaction([PRODUCTS_DB_STORES.IMAGES], 'readwrite');
          const store = tx.objectStore(PRODUCTS_DB_STORES.IMAGES);
          store.put(record);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => reject(tx.error);
        });
      } catch {
        return false;
      }
    });
  imagesWriteQueue = run;
  return run;
}

export function deleteProductImageRecordFromProductsDB(key: string): Promise<boolean> {
  if (!key) return Promise.resolve(false);
  const run = imagesWriteQueue
    .catch(() => true)
    .then(async () => {
      try {
        const db = await getProductsDB();
        return await new Promise<boolean>((resolve, reject) => {
          const tx = db.transaction([PRODUCTS_DB_STORES.IMAGES], 'readwrite');
          const store = tx.objectStore(PRODUCTS_DB_STORES.IMAGES);
          store.delete(key);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => reject(tx.error);
        });
      } catch {
        return false;
      }
    });
  imagesWriteQueue = run;
  return run;
}

export async function loadImageVaultFromProductsDB(): Promise<Record<string, ProductsDBImageEntry>> {
  try {
    const db = await getProductsDB();
    return await new Promise<Record<string, ProductsDBImageEntry>>((resolve, reject) => {
      const tx = db.transaction([PRODUCTS_DB_STORES.IMAGES], 'readonly');
      const store = tx.objectStore(PRODUCTS_DB_STORES.IMAGES);
      const req = store.getAll();
      req.onsuccess = () => {
        const out: Record<string, ProductsDBImageEntry> = {};
        const rows = Array.isArray(req.result) ? (req.result as ProductsDBImageRecord[]) : [];
        for (const row of rows) {
          if (!row || typeof row !== 'object') continue;
          const productId =
            row.productId ||
            (typeof row.key === 'string' && row.key.startsWith('prod:') ? row.key.slice(5) : '');
          if (!productId) continue;
          const img = row.image ? resolveProductImageUrl(row.image) : undefined;
          const img2 = row.imageProduct ? resolveProductImageUrl(row.imageProduct) : undefined;
          const img3 = row.imageUsage ? resolveProductImageUrl(row.imageUsage) : undefined;
          const extras = Array.isArray(row.additionalImages)
            ? row.additionalImages.map((u) => resolveProductImageUrl(u)).filter(Boolean)
            : undefined;
          const srcUrl = row.sourceUrl ? resolveProductImageUrl(row.sourceUrl) : undefined;
          out[productId] = {
            image: img || undefined,
            ...(srcUrl ? { sourceUrl: srcUrl } : {}),
            ...(img2 ? { imageProduct: img2 } : {}),
            ...(img3 ? { imageUsage: img3 } : {}),
            ...(extras && extras.length > 0 ? { additionalImages: extras } : {}),
            updatedAt: Number(row.updatedAt) || 0,
            deletedAt: row.deletedAt ? Number(row.deletedAt) : undefined
          };
        }
        resolve(out);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return {};
  }
}

export function saveImageVaultToProductsDB(
  vault: Record<string, ProductsDBImageEntry>
): Promise<boolean> {
  const entries = Object.entries(vault).filter(([productId, entry]) => Boolean(productId && entry));
  const run = imagesWriteQueue
    .catch(() => true)
    .then(async () => {
      try {
        const db = await getProductsDB();
        return await new Promise<boolean>((resolve, reject) => {
          const tx = db.transaction([PRODUCTS_DB_STORES.IMAGES], 'readwrite');
          const store = tx.objectStore(PRODUCTS_DB_STORES.IMAGES);
          const keysReq = store.getAllKeys();

          keysReq.onsuccess = () => {
            const existingKeys = Array.isArray(keysReq.result)
              ? keysReq.result.map((k) => String(k))
              : [];
            const nextProdKeys = new Set(entries.map(([id]) => getProductImageStoreKey(id)));
            for (const existingKey of existingKeys) {
              // Keep `url:*` cache keys intact; only sync `prod:*` keys matching vault entries
              if (existingKey.startsWith('prod:') && !nextProdKeys.has(existingKey)) {
                store.delete(existingKey);
              }
            }
            for (const [productId, entry] of entries) {
              const record: ProductsDBImageRecord = {
                key: getProductImageStoreKey(productId),
                productId,
                image: entry.image,
                ...(entry.sourceUrl ? { sourceUrl: entry.sourceUrl } : {}),
                ...(entry.imageProduct ? { imageProduct: entry.imageProduct } : {}),
                ...(entry.imageUsage ? { imageUsage: entry.imageUsage } : {}),
                ...(entry.additionalImages && entry.additionalImages.length > 0
                  ? { additionalImages: entry.additionalImages }
                  : {}),
                updatedAt: Number(entry.updatedAt) || 0,
                ...(entry.deletedAt ? { deletedAt: Number(entry.deletedAt) } : {})
              };
              store.put(record);
            }
          };

          tx.oncomplete = () => resolve(true);
          tx.onerror = () => reject(tx.error);
        });
      } catch {
        return false;
      }
    });
  imagesWriteQueue = run;
  return run;
}

export async function clearProductsDB(): Promise<boolean> {
  try {
    const db = await getProductsDB();
    return await new Promise<boolean>((resolve, reject) => {
      const storeNames = Array.from(db.objectStoreNames);
      const tx = db.transaction(storeNames, 'readwrite');
      storeNames.forEach((name) => tx.objectStore(name).clear());
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    return false;
  }
}

export async function flushProductsDBWrites(): Promise<void> {
  await Promise.all([
    productsWriteQueue.catch(() => true),
    imagesWriteQueue.catch(() => true)
  ]);
}

export function isRemoteProductImage(src?: string | null): boolean {
  return isHttpUrl(src);
}

const DELETED_SNAPSHOTS_TTL_MS = 10 * 365 * 24 * 60 * 60 * 1000;

export async function loadDeletedProductSnapshotsFromKadiDB(): Promise<
  Record<string, DeletedProductSnapshot>
> {
  const raw = await getProductsDBMeta<Record<string, DeletedProductSnapshot>>(
    PRODUCTS_DB_META_KEYS.DELETED_TOMBSTONES_V1
  );
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const cutoff = Date.now() - DELETED_SNAPSHOTS_TTL_MS;
  const cleaned: Record<string, DeletedProductSnapshot> = {};
  for (const [id, rec] of Object.entries(raw)) {
    if (!id || !rec || typeof rec !== 'object') continue;
    const deletedAt = Number(rec.deletedAt) || 0;
    if (deletedAt > 0 && deletedAt >= cutoff) {
      cleaned[id] = { ...rec, id, deletedAt };
    }
  }
  return cleaned;
}

export async function recordDeletedProductSnapshotInKadiDB(
  product: Partial<Product> & { id: string },
  deletedAt: number = Date.now()
): Promise<Record<string, DeletedProductSnapshot>> {
  const current = await loadDeletedProductSnapshotsFromKadiDB();
  current[product.id] = {
    id: product.id,
    deletedAt,
    ...(product.name ? { name: product.name } : {}),
    ...(product.barcode ? { barcode: product.barcode } : {}),
    ...(typeof product.price === 'number' ? { price: product.price } : {}),
    ...(typeof product.costPrice === 'number' ? { costPrice: product.costPrice } : {}),
    ...(typeof product.stock === 'number' ? { stock: product.stock } : {}),
    ...(product.categoryId ? { categoryId: product.categoryId } : {}),
    ...(product.unitType ? { unitType: product.unitType } : {}),
    ...(product.sku ? { sku: product.sku } : {})
  };
  const entries = Object.entries(current)
    .sort((a, b) => b[1].deletedAt - a[1].deletedAt)
    .slice(0, 2500);
  const next = Object.fromEntries(entries);
  await setProductsDBMeta(PRODUCTS_DB_META_KEYS.DELETED_TOMBSTONES_V1, next);
  return next;
}

export async function clearDeletedProductSnapshotFromKadiDB(productId: string): Promise<void> {
  if (!productId) return;
  const current = await loadDeletedProductSnapshotsFromKadiDB();
  if (productId in current) {
    delete current[productId];
    await setProductsDBMeta(PRODUCTS_DB_META_KEYS.DELETED_TOMBSTONES_V1, current);
  }
}

/**
 * Safely reads products & images from the legacy `productsDB` IndexedDB database
 * (only if it already exists) so upgrading to `kadi_db` preserves every product and photo.
 */
export async function loadLegacyProductsDBSnapshot(): Promise<{
  products: Product[];
  vault: Record<string, ProductsDBImageEntry>;
}> {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return { products: [], vault: {} };
  }
  try {
    if (typeof window.indexedDB.databases === 'function') {
      const dbs = await window.indexedDB.databases();
      const exists = dbs.some((d) => d.name === LEGACY_PRODUCTS_DB_NAME);
      if (!exists) return { products: [], vault: {} };
    }
    const legacyDb = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = window.indexedDB.open(LEGACY_PRODUCTS_DB_NAME);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    try {
      const storeNames = Array.from(legacyDb.objectStoreNames);
      const hasProducts = storeNames.includes(PRODUCTS_DB_STORES.PRODUCTS);
      const hasImages = storeNames.includes(PRODUCTS_DB_STORES.IMAGES);
      if (!hasProducts && !hasImages) {
        return { products: [], vault: {} };
      }
      return await new Promise<{
        products: Product[];
        vault: Record<string, ProductsDBImageEntry>;
      }>((resolve) => {
        const readStores = [
          ...(hasProducts ? [PRODUCTS_DB_STORES.PRODUCTS] : []),
          ...(hasImages ? [PRODUCTS_DB_STORES.IMAGES] : [])
        ];
        const tx = legacyDb.transaction(readStores, 'readonly');
        let products: Product[] = [];
        const vault: Record<string, ProductsDBImageEntry> = {};

        if (hasProducts) {
          const pReq = tx.objectStore(PRODUCTS_DB_STORES.PRODUCTS).getAll();
          pReq.onsuccess = () => {
            if (Array.isArray(pReq.result)) {
              products = pReq.result.filter(
                (it): it is Product => Boolean(it && typeof it === 'object' && typeof it.id === 'string')
              );
            }
          };
        }

        if (hasImages) {
          const iReq = tx.objectStore(PRODUCTS_DB_STORES.IMAGES).getAll();
          iReq.onsuccess = () => {
            if (Array.isArray(iReq.result)) {
              for (const row of iReq.result as ProductsDBImageRecord[]) {
                if (!row || typeof row !== 'object') continue;
                const productId =
                  row.productId ||
                  (typeof row.key === 'string' && row.key.startsWith('prod:') ? row.key.slice(5) : '');
                if (!productId) continue;
                const img = row.image ? resolveProductImageUrl(row.image) : undefined;
                vault[productId] = {
                  image: img || undefined,
                  updatedAt: Number(row.updatedAt) || 0,
                  deletedAt: row.deletedAt ? Number(row.deletedAt) : undefined
                };
              }
            }
          };
        }

        tx.oncomplete = () => resolve({ products, vault });
        tx.onerror = () => resolve({ products: [], vault: {} });
      });
    } finally {
      legacyDb.close();
    }
  } catch {
    return { products: [], vault: {} };
  }
}

