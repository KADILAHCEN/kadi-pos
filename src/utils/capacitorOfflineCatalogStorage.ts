import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import type { Category, Product } from '../types';
import { isSyntheticOrDemoProduct } from './defaultProductsCleanup';
import { loadAllProductsFromProductsDB } from './productsDb';
import {
  readSqliteCatalogStorageMetrics,
  recordOfflineCatalogMetaInSqlite
} from './sqliteDb';

export const OFFLINE_CATALOG_DIR = 'catalog';
export const OFFLINE_CATALOG_FILE_PATH = `${OFFLINE_CATALOG_DIR}/kadi_catalog_offline.json`;
export const OFFLINE_CATALOG_TMP_FILE_PATH = `${OFFLINE_CATALOG_DIR}/kadi_catalog_offline.tmp.json`;
export const OFFLINE_CATALOG_META_LS_KEY = 'kadi_offline_catalog_meta_v1';

export interface OfflineCatalogProductRecord {
  id: string;
  name: string;
  nameEn: string;
  sku: string;
  barcode: string;
  description?: string;
  categoryId: string;
  categoryName: string;
  price: number;
  retailPrice?: number;
  semiWholesalePrice?: number;
  wholesalePrice?: number;
  costPrice: number;
  stock: number;
  lowStockThreshold: number;
  unitType?: Product['unitType'];
  localImagePath?: string;
  imageUrl?: string;
  image_url?: string;
  isPublished?: boolean;
  expiryDate?: string;
  updatedAt: number;
}

export interface OfflineCatalogSnapshotPayload {
  version: number;
  savedAt: string;
  updatedAt: number;
  productCount: number;
  categoryCount: number;
  products: OfflineCatalogProductRecord[];
  categories: Category[];
}

export interface OfflineCatalogStorageStats {
  productCount: number;
  categoryCount: number;
  sqliteSizeBytes: number;
  formattedSqliteSize: string;
  catalogFileBytes: number;
  formattedCatalogFileSize: string;
  totalSizeBytes: number;
  formattedTotalSize: string;
  lastUpdatedAt: number | null;
  nativeSqliteActive: boolean;
  directoryDataActive: boolean;
  filePath: string;
}

interface StoredOfflineCatalogMeta {
  savedAt: string;
  updatedAt: number;
  productCount: number;
  categoryCount: number;
  catalogFileBytes: number;
}

function isNativePlatformSafe(): boolean {
  try {
    return Boolean(Capacitor.isNativePlatform());
  } catch {
    return false;
  }
}

export function formatOfflineStorageBytes(bytes: number): string {
  const safe = Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
  if (safe >= 1024 * 1024) {
    return `${(safe / (1024 * 1024)).toFixed(2)} MB`;
  }
  if (safe >= 1024) {
    return `${Math.round(safe / 1024)} KB`;
  }
  return safe > 0 ? `${safe} B` : '0 KB';
}

function utf8ByteLength(text: string): number {
  try {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(text).length;
    }
  } catch {
    // ignore fallback
  }
  return text.length;
}

function readOfflineCatalogMeta(): StoredOfflineCatalogMeta | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(OFFLINE_CATALOG_META_LS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredOfflineCatalogMeta;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeOfflineCatalogMeta(meta: StoredOfflineCatalogMeta): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(OFFLINE_CATALOG_META_LS_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage quota error
  }
}

function sanitizeImageForJsonSnapshot(raw?: string): string | undefined {
  const clean = typeof raw === 'string' ? raw.trim() : '';
  if (!clean) return undefined;
  if (clean.startsWith('data:image/')) {
    return undefined; // large base64 lives as binary file in Directory.Data/images/
  }
  return clean;
}

export function buildOfflineCatalogSnapshotPayload(
  products: Product[],
  categories: Category[],
  timestampMs = Date.now()
): OfflineCatalogSnapshotPayload {
  const categoryNameById = new Map<string, string>();
  const cleanCategories: Category[] = [];
  for (const cat of categories || []) {
    if (!cat || !cat.id) continue;
    categoryNameById.set(cat.id, cat.name || cat.nameEn || cat.id);
    const cleanImg = sanitizeImageForJsonSnapshot(cat.image);
    cleanCategories.push({
      id: cat.id,
      name: cat.name,
      nameEn: cat.nameEn,
      ...(cat.nameFr ? { nameFr: cat.nameFr } : {}),
      ...(cat.color ? { color: cat.color } : {}),
      ...(cat.localImagePath ? { localImagePath: cat.localImagePath } : {}),
      ...(cleanImg ? { image: cleanImg } : {})
    });
  }

  let latestProductUpdatedAt = 0;
  const cleanProducts: OfflineCatalogProductRecord[] = [];
  for (const p of products || []) {
    if (!p || !p.id || p.deleted || isSyntheticOrDemoProduct(p)) continue;
    const prodUpdatedAt = Number(p.updatedAt) || 0;
    if (prodUpdatedAt > latestProductUpdatedAt) {
      latestProductUpdatedAt = prodUpdatedAt;
    }
    const remoteUrl =
      sanitizeImageForJsonSnapshot(p.imageUrl) ||
      sanitizeImageForJsonSnapshot(p.image_url) ||
      sanitizeImageForJsonSnapshot(p.image);
    cleanProducts.push({
      id: p.id,
      name: p.name,
      nameEn: p.nameEn || p.name,
      sku: p.sku || '',
      barcode: p.barcode || '',
      ...(p.description ? { description: p.description } : {}),
      categoryId: p.categoryId || 'general',
      categoryName: categoryNameById.get(p.categoryId) || p.categoryName || p.categoryId || 'general',
      price: Number(p.price) || 0,
      ...(p.semiWholesalePrice !== undefined
        ? { semiWholesalePrice: Number(p.semiWholesalePrice) }
        : {}),
      ...(p.wholesalePrice !== undefined ? { wholesalePrice: Number(p.wholesalePrice) } : {}),
      costPrice: Number(p.costPrice) || 0,
      stock: Number(p.stock) || 0,
      lowStockThreshold: Number(p.lowStockThreshold) || 0,
      ...(p.unitType ? { unitType: p.unitType } : {}),
      ...(p.localImagePath ? { localImagePath: p.localImagePath } : {}),
      ...(remoteUrl ? { imageUrl: remoteUrl, image_url: remoteUrl } : {}),
      ...(p.is_published !== undefined || p.published !== undefined
        ? { isPublished: Boolean(p.is_published ?? p.published) }
        : {}),
      ...(p.expiryDate || p.expiry_date ? { expiryDate: p.expiryDate || p.expiry_date } : {}),
      updatedAt: prodUpdatedAt || timestampMs
    });
  }

  const effectiveUpdatedAt = Math.max(timestampMs, latestProductUpdatedAt);
  return {
    version: 1,
    savedAt: new Date(effectiveUpdatedAt).toISOString(),
    updatedAt: effectiveUpdatedAt,
    productCount: cleanProducts.length,
    categoryCount: cleanCategories.length,
    products: cleanProducts,
    categories: cleanCategories
  };
}

/**
 * Saves the complete normalized catalog snapshot (products with name/price/stock/category/description + categories + prices)
 * into `Directory.Data/catalog/kadi_catalog_offline.json` (on native APK) and updates metadata.
 * Writes via a staged temp file first so partial interruptions never corrupt existing data.
 */
export async function saveOfflineCatalogSnapshotToDirectoryData(
  products: Product[],
  categories: Category[],
  timestampMs = Date.now()
): Promise<{
  success: boolean;
  productCount: number;
  categoryCount: number;
  catalogFileBytes: number;
  updatedAt: number;
  error?: string;
}> {
  const payload = buildOfflineCatalogSnapshotPayload(products, categories, timestampMs);
  const serialized = JSON.stringify(payload);
  const byteSize = utf8ByteLength(serialized);

  if (isNativePlatformSafe()) {
    try {
      await Filesystem.mkdir({
        path: OFFLINE_CATALOG_DIR,
        directory: Directory.Data,
        recursive: true
      }).catch(() => undefined);

      // Write staged temp file first so any crash leaves the previous snapshot intact
      await Filesystem.writeFile({
        path: OFFLINE_CATALOG_TMP_FILE_PATH,
        data: serialized,
        directory: Directory.Data,
        encoding: Encoding.UTF8,
        recursive: true
      });

      await Filesystem.writeFile({
        path: OFFLINE_CATALOG_FILE_PATH,
        data: serialized,
        directory: Directory.Data,
        encoding: Encoding.UTF8,
        recursive: true
      });

      await Filesystem.deleteFile({
        path: OFFLINE_CATALOG_TMP_FILE_PATH,
        directory: Directory.Data
      }).catch(() => undefined);
    } catch (err) {
      return {
        success: false,
        productCount: payload.productCount,
        categoryCount: payload.categoryCount,
        catalogFileBytes: 0,
        updatedAt: payload.updatedAt,
        error: err instanceof Error ? err.message : 'Failed to write Directory.Data catalog file'
      };
    }
  }

  writeOfflineCatalogMeta({
    savedAt: payload.savedAt,
    updatedAt: payload.updatedAt,
    productCount: payload.productCount,
    categoryCount: payload.categoryCount,
    catalogFileBytes: byteSize
  });

  await recordOfflineCatalogMetaInSqlite({
    productCount: payload.productCount,
    categoryCount: payload.categoryCount,
    updatedAt: payload.updatedAt
  });

  return {
    success: true,
    productCount: payload.productCount,
    categoryCount: payload.categoryCount,
    catalogFileBytes: byteSize,
    updatedAt: payload.updatedAt
  };
}

/**
 * Reads the persisted offline catalog snapshot from `Directory.Data/catalog/kadi_catalog_offline.json` (if present).
 */
export async function loadOfflineCatalogSnapshotFromDirectoryData(): Promise<OfflineCatalogSnapshotPayload | null> {
  if (!isNativePlatformSafe()) return null;
  try {
    const res = await Filesystem.readFile({
      path: OFFLINE_CATALOG_FILE_PATH,
      directory: Directory.Data,
      encoding: Encoding.UTF8
    });
    if (typeof res.data !== 'string' || !res.data.trim()) return null;
    const parsed = JSON.parse(res.data) as OfflineCatalogSnapshotPayload;
    if (!parsed || !Array.isArray(parsed.products)) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Computes REAL live storage metrics for the offline catalog card (`ذاكرة السلعة والبيانات الداخلية`):
 * - Product count from local SQLite (`kadi_pos.db`) on APK, or `IndexedDB kadi_db` on Web.
 * - Real SQLite DB byte size + `Directory.Data/catalog/kadi_catalog_offline.json` file size.
 * - Accurate `lastUpdatedAt` timestamp reflecting the latest local/cloud product change.
 */
export async function getOfflineCatalogStorageStats(
  liveProducts?: Product[],
  liveCategories?: Category[]
): Promise<OfflineCatalogStorageStats> {
  const native = isNativePlatformSafe();
  const hasIndexedDb = typeof indexedDB !== 'undefined';
  const [sqliteMetrics, idbProducts] = await Promise.all([
    readSqliteCatalogStorageMetrics().catch(() => null),
    hasIndexedDb ? loadAllProductsFromProductsDB().catch(() => null) : Promise.resolve(null)
  ]);

  let directoryDataActive = false;
  let realFileBytes = 0;
  let fileMtimeMs = 0;

  if (native) {
    try {
      const st = await Filesystem.stat({
        path: OFFLINE_CATALOG_FILE_PATH,
        directory: Directory.Data
      });
      const sizeNum = Number(st.size);
      if (Number.isFinite(sizeNum) && sizeNum > 0) {
        realFileBytes = sizeNum;
        directoryDataActive = true;
      }
      const mtimeNum = Number(st.mtime);
      if (Number.isFinite(mtimeNum) && mtimeNum > 0) {
        fileMtimeMs = mtimeNum;
      }
    } catch {
      directoryDataActive = false;
    }
  }

  const activeLiveProducts = Array.isArray(liveProducts)
    ? liveProducts.filter((p) => p && p.id && !p.deleted && !isSyntheticOrDemoProduct(p))
    : null;
  const activeIdbProducts = Array.isArray(idbProducts)
    ? idbProducts.filter((p) => p && p.id && !p.deleted && !isSyntheticOrDemoProduct(p))
    : null;

  let productCount = 0;
  if (sqliteMetrics?.nativeActive) {
    // Prefer exact SQLite row count, or live state if React/IDB already updated slightly ahead of async mirror
    productCount = activeLiveProducts
      ? activeLiveProducts.length
      : sqliteMetrics.activeProductCount;
  } else if (activeIdbProducts) {
    productCount = activeLiveProducts
      ? activeLiveProducts.length
      : activeIdbProducts.length;
  } else if (activeLiveProducts) {
    productCount = activeLiveProducts.length;
  }

  const meta = readOfflineCatalogMeta();
  const categoryCount = Array.isArray(liveCategories)
    ? liveCategories.length
    : meta?.categoryCount || 0;

  const sqliteSizeBytes = sqliteMetrics?.nativeActive
    ? sqliteMetrics.sqliteBytes
    : activeIdbProducts && activeIdbProducts.length > 0
    ? utf8ByteLength(JSON.stringify(activeIdbProducts))
    : activeLiveProducts && activeLiveProducts.length > 0
    ? utf8ByteLength(JSON.stringify(activeLiveProducts))
    : 0;

  const catalogFileBytes =
    realFileBytes > 0
      ? realFileBytes
      : activeLiveProducts
      ? utf8ByteLength(
          JSON.stringify(buildOfflineCatalogSnapshotPayload(activeLiveProducts, liveCategories || []))
        )
      : meta?.catalogFileBytes || 0;

  const totalSizeBytes =
    sqliteMetrics?.nativeActive && realFileBytes > 0
      ? sqliteSizeBytes + realFileBytes
      : Math.max(sqliteSizeBytes, catalogFileBytes);

  let maxProductUpdatedAt = 0;
  const sourceProducts = activeLiveProducts || activeIdbProducts || [];
  for (const p of sourceProducts) {
    const ts = Number(p.updatedAt) || 0;
    if (ts > maxProductUpdatedAt) maxProductUpdatedAt = ts;
  }

  const bestUpdatedAt = Math.max(
    sqliteMetrics?.lastUpdatedAt || 0,
    fileMtimeMs,
    maxProductUpdatedAt,
    meta?.updatedAt || 0
  );

  return {
    productCount,
    categoryCount,
    sqliteSizeBytes,
    formattedSqliteSize: formatOfflineStorageBytes(sqliteSizeBytes),
    catalogFileBytes,
    formattedCatalogFileSize: formatOfflineStorageBytes(catalogFileBytes),
    totalSizeBytes,
    formattedTotalSize: formatOfflineStorageBytes(totalSizeBytes),
    lastUpdatedAt: bestUpdatedAt > 0 ? bestUpdatedAt : null,
    nativeSqliteActive: Boolean(sqliteMetrics?.nativeActive),
    directoryDataActive,
    filePath: OFFLINE_CATALOG_FILE_PATH
  };
}
