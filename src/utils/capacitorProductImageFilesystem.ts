import { Filesystem, Directory } from '@capacitor/filesystem';
import { Capacitor } from '@capacitor/core';
import { optimizeCloudinaryThumbnailUrl } from './productImages';

export type StoredImageEntityType = 'product' | 'category';

export interface ProductImageMeta {
  productId: string; // key: raw id for products, or `cat:{id}` for categories
  entityType?: StoredImageEntityType;
  imageUrl: string; // original remote URL or 'inline_base64' marker
  localPath: string; // relative path e.g. "images/{uuid}.jpg" or "categories/{id}.jpg"
  displaySrc?: string; // Capacitor.convertFileSrc(uri)
  downloadedAt: number;
  fileSize: number;
}

export interface AppImageFilesystemStats {
  count: number;
  productCount: number;
  categoryCount: number;
  totalSizeBytes: number;
  formattedSize: string;
  source: 'directory_data_scan' | 'metadata_fallback';
}

export interface OfflineImageDownloadProgress {
  totalCount: number;
  processedCount: number;
  downloadedCount: number;
  migratedCount: number;
  skippedCount: number;
  failedCount: number;
  currentLabel?: string;
  errors: string[];
}

export interface OfflineImageDownloadResult {
  successCount: number;
  downloadedCount: number;
  migratedCount: number;
  skippedCount: number;
  failedCount: number;
  totalCount: number;
  errors: string[];
  updatedProductPaths: Record<string, string>;
  updatedCategoryPaths: Record<string, string>;
}

const META_DB_NAME = 'kadi_product_images_fs';
const META_STORE_NAME = 'metadata';

export const PRODUCT_IMAGES_DIR = 'images';
export const CATEGORY_IMAGES_DIR = 'categories';

function getDirForEntity(entityType: StoredImageEntityType): string {
  return entityType === 'category' ? CATEGORY_IMAGES_DIR : PRODUCT_IMAGES_DIR;
}

function getSafeFileId(rawId: string): string {
  return String(rawId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '_');
}

export function buildRelativeImagePath(entityType: StoredImageEntityType, id: string): string {
  return `${getDirForEntity(entityType)}/${getSafeFileId(id)}.jpg`;
}

function getMetaKey(entityType: StoredImageEntityType, id: string): string {
  return entityType === 'category' ? `cat:${id}` : id;
}

function estimateBase64Bytes(base64NoPrefix: string): number {
  const clean = base64NoPrefix.replace(/\s+/g, '');
  if (!clean) return 0;
  const padding = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((clean.length * 3) / 4) - padding);
}

export function isInlineDataImageUrl(src?: string | null): boolean {
  return typeof src === 'string' && src.trim().startsWith('data:image/');
}

export function isHttpImageSource(src?: string | null): boolean {
  return typeof src === 'string' && /^https?:\/\//i.test(src.trim());
}

/**
 * Open IndexedDB for image filesystem metadata.
 */
function openImageMetaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      return reject(new Error('IndexedDB not supported'));
    }
    const req = indexedDB.open(META_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(META_STORE_NAME)) {
        db.createObjectStore(META_STORE_NAME, { keyPath: 'productId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getImageMeta(
  id: string,
  entityType: StoredImageEntityType = 'product'
): Promise<ProductImageMeta | null> {
  try {
    const db = await openImageMetaDb();
    const key = getMetaKey(entityType, id);
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(META_STORE_NAME, 'readonly');
      const store = tx.objectStore(META_STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as ProductImageMeta) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function saveImageMeta(meta: ProductImageMeta): Promise<void> {
  try {
    const db = await openImageMetaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(META_STORE_NAME, 'readwrite');
      const store = tx.objectStore(META_STORE_NAME);
      store.put(meta);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function removeImageMeta(
  id: string,
  entityType: StoredImageEntityType = 'product'
): Promise<void> {
  try {
    const db = await openImageMetaDb();
    const key = getMetaKey(entityType, id);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(META_STORE_NAME, 'readwrite');
      const store = tx.objectStore(META_STORE_NAME);
      store.delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function getAllImageMetas(): Promise<ProductImageMeta[]> {
  try {
    const db = await openImageMetaDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(META_STORE_NAME, 'readonly');
      const store = tx.objectStore(META_STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as ProductImageMeta[]) || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = String(reader.result || '');
      const base64 = res.includes(',') ? res.split(',')[1] : res;
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function stripDataUrlPrefix(dataUrl: string): string {
  const idx = dataUrl.indexOf(',');
  return idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
}

function isNativePlatformSafe(): boolean {
  try {
    return Boolean(Capacitor.isNativePlatform());
  } catch {
    return false;
  }
}

async function ensureDirectoryExists(dirName: string): Promise<void> {
  if (!isNativePlatformSafe()) return;
  try {
    await Filesystem.mkdir({
      path: dirName,
      directory: Directory.Data,
      recursive: true
    });
  } catch {
    // directory may already exist
  }
}

async function statFileInDirectoryData(relativePath: string): Promise<number | null> {
  if (!isNativePlatformSafe()) return null;
  try {
    const res = await Filesystem.stat({
      path: relativePath,
      directory: Directory.Data
    });
    const size = Number(res.size);
    return Number.isFinite(size) && size > 0 ? size : null;
  } catch {
    return null;
  }
}

async function convertRelativePathToDisplaySrc(relativePath: string): Promise<string | null> {
  if (!isNativePlatformSafe()) return null;
  try {
    const uriResult = await Filesystem.getUri({
      path: relativePath,
      directory: Directory.Data
    });
    return uriResult.uri ? Capacitor.convertFileSrc(uriResult.uri) : null;
  } catch {
    return null;
  }
}

/**
 * Save an inline Base64 data URL directly as a real file in `Directory.Data/images/{id}.jpg`
 * or `Directory.Data/categories/{id}.jpg`. Zero network access required.
 */
export async function saveLocalDataUrlToDirectoryData(
  entityType: StoredImageEntityType,
  id: string,
  dataUrl: string,
  sourceUrlMarker?: string
): Promise<{ localPath: string; displaySrc: string; fileSize: number } | null> {
  const cleanId = String(id || '').trim();
  if (!cleanId || !isInlineDataImageUrl(dataUrl)) return null;

  const base64Data = stripDataUrlPrefix(dataUrl.trim());
  const fileSize = estimateBase64Bytes(base64Data);
  if (!base64Data || fileSize <= 0) return null;

  const relativePath = buildRelativeImagePath(entityType, cleanId);
  const metaKey = getMetaKey(entityType, cleanId);
  const marker = sourceUrlMarker && isHttpImageSource(sourceUrlMarker) ? sourceUrlMarker : 'inline_base64';

  if (isNativePlatformSafe()) {
    try {
      await ensureDirectoryExists(getDirForEntity(entityType));
      await Filesystem.writeFile({
        path: relativePath,
        data: base64Data,
        directory: Directory.Data,
        recursive: true
      });
      const displaySrc = (await convertRelativePathToDisplaySrc(relativePath)) || '';
      await saveImageMeta({
        productId: metaKey,
        entityType,
        imageUrl: marker,
        localPath: relativePath,
        displaySrc,
        downloadedAt: Date.now(),
        fileSize
      });
      return { localPath: relativePath, displaySrc, fileSize };
    } catch {
      return null;
    }
  }

  // Non-native fallback: store metadata record only so web stats stay accurate
  await saveImageMeta({
    productId: metaKey,
    entityType,
    imageUrl: marker,
    localPath: relativePath,
    displaySrc: dataUrl,
    downloadedAt: Date.now(),
    fileSize
  });
  return { localPath: relativePath, displaySrc: dataUrl, fileSize };
}

/**
 * Read a stored image file back from `Directory.Data` as a `data:image/jpeg;base64,...` URL
 * (used when uploading offline-created product photos to Cloudinary once online).
 */
export async function loadLocalImageDataUrlFromDirectoryData(
  relativePath?: string | null
): Promise<string | null> {
  const cleanPath = String(relativePath || '').trim();
  if (!cleanPath || !isNativePlatformSafe()) return null;
  try {
    const res = await Filesystem.readFile({
      path: cleanPath,
      directory: Directory.Data
    });
    if (typeof res.data !== 'string' || !res.data) return null;
    return res.data.startsWith('data:image/')
      ? res.data
      : `data:image/jpeg;base64,${res.data}`;
  } catch {
    return null;
  }
}

/**
 * Download and store product (or category) image in Capacitor `Directory.Data`.
 * Accepts BOTH inline Base64 data URLs and remote Cloudinary `http(s)` URLs.
 */
export async function downloadAndStoreProductImage(
  id: string,
  rawImageUrl: string,
  entityType: StoredImageEntityType = 'product'
): Promise<{ localPath: string; displaySrc: string; fileSize: number } | null> {
  const cleanUrl = String(rawImageUrl || '').trim();
  const cleanId = String(id || '').trim();
  if (!cleanId || !cleanUrl) return null;

  // Handle inline Base64 directly without any network call
  if (isInlineDataImageUrl(cleanUrl)) {
    return await saveLocalDataUrlToDirectoryData(entityType, cleanId, cleanUrl);
  }

  const optimizedUrl = optimizeCloudinaryThumbnailUrl(cleanUrl, 400);
  if (!optimizedUrl || !isHttpImageSource(optimizedUrl)) return null;

  try {
    const response = await fetch(optimizedUrl);
    if (!response.ok) return null;
    const blob = await response.blob();
    const fileSize = blob.size;
    if (fileSize <= 0) return null;
    const base64Data = await blobToBase64(blob);
    const relativePath = buildRelativeImagePath(entityType, cleanId);
    const metaKey = getMetaKey(entityType, cleanId);

    if (isNativePlatformSafe()) {
      await ensureDirectoryExists(getDirForEntity(entityType));
      await Filesystem.writeFile({
        path: relativePath,
        data: base64Data,
        directory: Directory.Data,
        recursive: true
      });
      const displaySrc = (await convertRelativePathToDisplaySrc(relativePath)) || '';
      await saveImageMeta({
        productId: metaKey,
        entityType,
        imageUrl: cleanUrl,
        localPath: relativePath,
        displaySrc,
        downloadedAt: Date.now(),
        fileSize
      });
      return { localPath: relativePath, displaySrc, fileSize };
    }

    const blobUrl = URL.createObjectURL(blob);
    await saveImageMeta({
      productId: metaKey,
      entityType,
      imageUrl: cleanUrl,
      localPath: relativePath,
      displaySrc: blobUrl,
      downloadedAt: Date.now(),
      fileSize
    });
    return { localPath: relativePath, displaySrc: blobUrl, fileSize };
  } catch {
    return null;
  }
}

/**
 * Resolve local file display source FIRST, online or offline.
 */
export async function resolveProductImageDisplaySrc(
  productId: string,
  rawImageUrl?: string | null,
  isOnline = true
): Promise<string> {
  const cleanUrl = String(rawImageUrl || '').trim();
  const meta = await getImageMeta(productId, 'product');

  if (meta) {
    const cachedSrc = meta.displaySrc || meta.localPath;
    if (isNativePlatformSafe() && meta.localPath && !meta.localPath.startsWith('http') && !meta.localPath.startsWith('capacitor://')) {
      const existsBytes = await statFileInDirectoryData(meta.localPath);
      if (existsBytes && (!cleanUrl || meta.imageUrl === cleanUrl || meta.imageUrl === 'inline_base64')) {
        const converted = await convertRelativePathToDisplaySrc(meta.localPath);
        if (converted) return converted;
      }
    } else if (cachedSrc && (!cleanUrl || meta.imageUrl === cleanUrl || meta.imageUrl === 'inline_base64')) {
      return cachedSrc;
    }
  }

  if (!cleanUrl) return '';
  if (!isOnline && !isInlineDataImageUrl(cleanUrl)) {
    return meta?.displaySrc || meta?.localPath || cleanUrl;
  }

  const stored = await downloadAndStoreProductImage(productId, cleanUrl, 'product');
  return stored?.displaySrc || cleanUrl;
}

/**
 * Delete local file from `Directory.Data` when product deleted or image replaced.
 */
export async function deleteProductImageFilesystem(
  id: string,
  entityType: StoredImageEntityType = 'product'
): Promise<void> {
  try {
    const relativePath = buildRelativeImagePath(entityType, id);
    if (isNativePlatformSafe()) {
      try {
        await Filesystem.deleteFile({
          path: relativePath,
          directory: Directory.Data
        });
      } catch {
        // ignore if already missing
      }
    }
    await removeImageMeta(id, entityType);
  } catch {
    // ignore
  }
}

function formatBytesReadable(totalSizeBytes: number): string {
  if (totalSizeBytes >= 1024 * 1024) {
    return `${(totalSizeBytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  if (totalSizeBytes >= 1024) {
    return `${Math.round(totalSizeBytes / 1024)} KB`;
  }
  return totalSizeBytes > 0 ? `${totalSizeBytes} B` : '0 KB';
}

/**
 * Count REAL image files and total byte size inside `Directory.Data/images` & `Directory.Data/categories`
 * (fixes the `0 صورة · 0 KB` bug when metadata DB is out of sync or empty!).
 */
async function scanDirectoryDataFolder(dirName: string): Promise<{ count: number; totalBytes: number }> {
  try {
    const listing = await Filesystem.readdir({
      path: dirName,
      directory: Directory.Data
    });
    const files = listing.files || [];
    let count = 0;
    let totalBytes = 0;
    for (const entry of files) {
      if (entry.type === 'directory') continue;
      count += 1;
      const entrySize = Number(entry.size);
      if (Number.isFinite(entrySize) && entrySize > 0) {
        totalBytes += entrySize;
      } else {
        const st = await statFileInDirectoryData(`${dirName}/${entry.name}`);
        if (st) totalBytes += st;
      }
    }
    return { count, totalBytes };
  } catch {
    return { count: 0, totalBytes: 0 };
  }
}

export async function getAppImageFilesystemStats(): Promise<AppImageFilesystemStats> {
  if (isNativePlatformSafe()) {
    const [prodScan, catScan] = await Promise.all([
      scanDirectoryDataFolder(PRODUCT_IMAGES_DIR),
      scanDirectoryDataFolder(CATEGORY_IMAGES_DIR)
    ]);
    const count = prodScan.count + catScan.count;
    const totalSizeBytes = prodScan.totalBytes + catScan.totalBytes;
    if (count > 0) {
      return {
        count,
        productCount: prodScan.count,
        categoryCount: catScan.count,
        totalSizeBytes,
        formattedSize: formatBytesReadable(totalSizeBytes),
        source: 'directory_data_scan'
      };
    }
  }

  const metas = await getAllImageMetas();
  let productCount = 0;
  let categoryCount = 0;
  let totalSizeBytes = 0;
  for (const m of metas) {
    if (m.entityType === 'category' || String(m.productId || '').startsWith('cat:')) {
      categoryCount += 1;
    } else {
      productCount += 1;
    }
    totalSizeBytes += m.fileSize || 0;
  }
  const count = productCount + categoryCount;
  return {
    count,
    productCount,
    categoryCount,
    totalSizeBytes,
    formattedSize: formatBytesReadable(totalSizeBytes),
    source: isNativePlatformSafe() ? 'directory_data_scan' : 'metadata_fallback'
  };
}

/**
 * Migrate all existing inline Base64 product & category images (e.g., 308 products + 6 categories)
 * non-destructively into real files inside `Directory.Data/images/` and `Directory.Data/categories/`.
 * Zero network calls, zero deletions from IndexedDB.
 */
export async function migrateExistingLocalImagesToDirectoryData(
  products: Array<{
    id?: string;
    image?: string;
    imageBase64?: string;
    imageUrl?: string;
    image_url?: string;
    localImagePath?: string;
  }>,
  categories: Array<{ id?: string; image?: string; localImagePath?: string }> = [],
  vaultImages?: Record<string, { image?: string }>
): Promise<{
  migratedProducts: number;
  migratedCategories: number;
  skipped: number;
  failed: number;
  updatedProductPaths: Record<string, string>;
  updatedCategoryPaths: Record<string, string>;
}> {
  let migratedProducts = 0;
  let migratedCategories = 0;
  let skipped = 0;
  let failed = 0;
  const updatedProductPaths: Record<string, string> = {};
  const updatedCategoryPaths: Record<string, string> = {};

  for (const p of products || []) {
    const pId = String(p?.id || '').trim();
    if (!pId) continue;

    const relativePath = buildRelativeImagePath('product', pId);
    if (isNativePlatformSafe()) {
      const existingBytes = await statFileInDirectoryData(relativePath);
      if (existingBytes && existingBytes > 0) {
        updatedProductPaths[pId] = relativePath;
        skipped += 1;
        continue;
      }
    } else {
      const existingMeta = await getImageMeta(pId, 'product');
      if (existingMeta && existingMeta.fileSize > 0) {
        updatedProductPaths[pId] = existingMeta.localPath;
        skipped += 1;
        continue;
      }
    }

    const inlineCandidate = [
      p.image,
      p.imageBase64,
      vaultImages?.[pId]?.image
    ].find((s) => isInlineDataImageUrl(s));

    if (!inlineCandidate) continue;

    const remoteUrl = [p.image_url, p.imageUrl, p.image].find((s) => isHttpImageSource(s));
    const saved = await saveLocalDataUrlToDirectoryData('product', pId, inlineCandidate, remoteUrl);
    if (saved) {
      migratedProducts += 1;
      updatedProductPaths[pId] = saved.localPath;
    } else {
      failed += 1;
    }
  }

  for (const c of categories || []) {
    const cId = String(c?.id || '').trim();
    if (!cId) continue;

    const relativePath = buildRelativeImagePath('category', cId);
    if (isNativePlatformSafe()) {
      const existingBytes = await statFileInDirectoryData(relativePath);
      if (existingBytes && existingBytes > 0) {
        updatedCategoryPaths[cId] = relativePath;
        skipped += 1;
        continue;
      }
    } else {
      const existingMeta = await getImageMeta(cId, 'category');
      if (existingMeta && existingMeta.fileSize > 0) {
        updatedCategoryPaths[cId] = existingMeta.localPath;
        skipped += 1;
        continue;
      }
    }

    if (!isInlineDataImageUrl(c.image)) continue;

    const saved = await saveLocalDataUrlToDirectoryData('category', cId, c.image!);
    if (saved) {
      migratedCategories += 1;
      updatedCategoryPaths[cId] = saved.localPath;
    } else {
      failed += 1;
    }
  }

  return {
    migratedProducts,
    migratedCategories,
    skipped,
    failed,
    updatedProductPaths,
    updatedCategoryPaths
  };
}

/**
 * Background sync helper: download ONLY missing product images one by one.
 */
export async function backgroundSyncMissingImages(
  products: Array<{ id?: string; barcode?: string; image_url?: string; imageUrl?: string; image?: string }>
): Promise<number> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 0;
  let downloadedCount = 0;

  for (const p of products) {
    const pId = String(p.id || p.barcode || '').trim();
    const imgUrl = String(p.image_url || p.imageUrl || p.image || '').trim();
    if (!pId || !imgUrl) continue;

    const relativePath = buildRelativeImagePath('product', pId);
    const meta = await getImageMeta(pId, 'product');
    if (isNativePlatformSafe()) {
      const existsBytes = await statFileInDirectoryData(relativePath);
      if (existsBytes && (!meta || meta.imageUrl === imgUrl || meta.imageUrl === 'inline_base64')) {
        continue;
      }
    } else if (meta && meta.imageUrl === imgUrl) {
      continue;
    }

    const res = await downloadAndStoreProductImage(pId, imgUrl, 'product');
    if (res) downloadedCount++;
  }

  return downloadedCount;
}

/**
 * Download ONLY missing product & category images into `Directory.Data`.
 * - Migrates existing inline Base64 images directly (works offline!).
 * - Skips every image already present on disk with matching URL.
 * - Reports live progress & errors.
 */
export async function downloadAllImagesOffline(
  products: Array<{
    id?: string;
    name?: string;
    barcode?: string;
    image_url?: string;
    imageUrl?: string;
    image?: string;
    imageBase64?: string;
  }>,
  categories: Array<{ id?: string; name?: string; image?: string }> = [],
  options?: {
    vaultImages?: Record<string, { image?: string }>;
    onProgress?: (progress: OfflineImageDownloadProgress) => void;
  }
): Promise<OfflineImageDownloadResult> {
  type QueueItem = {
    entityType: StoredImageEntityType;
    id: string;
    label: string;
    inlineData?: string;
    remoteUrl?: string;
  };

  const items: QueueItem[] = [];

  for (const p of products || []) {
    const pId = String(p?.id || p?.barcode || '').trim();
    if (!pId) continue;
    const inlineData = [p.image, p.imageBase64, options?.vaultImages?.[pId]?.image].find((s) =>
      isInlineDataImageUrl(s)
    );
    const remoteUrl = [p.image_url, p.imageUrl, p.image].find((s) => isHttpImageSource(s));
    if (!inlineData && !remoteUrl) continue;
    items.push({
      entityType: 'product',
      id: pId,
      label: p.name || pId,
      inlineData,
      remoteUrl
    });
  }

  for (const c of categories || []) {
    const cId = String(c?.id || '').trim();
    if (!cId) continue;
    const inlineData = isInlineDataImageUrl(c.image) ? c.image : undefined;
    const remoteUrl = isHttpImageSource(c.image) ? c.image : undefined;
    if (!inlineData && !remoteUrl) continue;
    items.push({
      entityType: 'category',
      id: cId,
      label: c.name || cId,
      inlineData,
      remoteUrl
    });
  }

  const totalCount = items.length;
  let processedCount = 0;
  let downloadedCount = 0;
  let migratedCount = 0;
  let skippedCount = 0;
  let failedCount = 0;
  const errors: string[] = [];
  const updatedProductPaths: Record<string, string> = {};
  const updatedCategoryPaths: Record<string, string> = {};

  const emitProgress = (currentLabel?: string) => {
    options?.onProgress?.({
      totalCount,
      processedCount,
      downloadedCount,
      migratedCount,
      skippedCount,
      failedCount,
      currentLabel,
      errors: errors.slice(-5)
    });
  };

  const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;

  for (const item of items) {
    const relativePath = buildRelativeImagePath(item.entityType, item.id);
    const meta = await getImageMeta(item.id, item.entityType);

    let alreadyExists = false;
    if (isNativePlatformSafe()) {
      const bytes = await statFileInDirectoryData(relativePath);
      if (bytes && bytes > 0) {
        if (!item.remoteUrl || !meta || meta.imageUrl === item.remoteUrl || meta.imageUrl === 'inline_base64') {
          alreadyExists = true;
        }
      }
    } else if (meta && meta.fileSize > 0) {
      if (!item.remoteUrl || meta.imageUrl === item.remoteUrl || meta.imageUrl === 'inline_base64') {
        alreadyExists = true;
      }
    }

    if (alreadyExists) {
      skippedCount += 1;
      if (item.entityType === 'product') updatedProductPaths[item.id] = relativePath;
      else updatedCategoryPaths[item.id] = relativePath;
      processedCount += 1;
      emitProgress(item.label);
      continue;
    }

    // 1. Prefer migrating local inline Base64 directly (fast, zero internet needed)
    if (item.inlineData) {
      const saved = await saveLocalDataUrlToDirectoryData(
        item.entityType,
        item.id,
        item.inlineData,
        item.remoteUrl
      );
      if (saved) {
        migratedCount += 1;
        if (item.entityType === 'product') updatedProductPaths[item.id] = saved.localPath;
        else updatedCategoryPaths[item.id] = saved.localPath;
        processedCount += 1;
        emitProgress(item.label);
        continue;
      }
    }

    // 2. Download missing remote image from Cloudinary (only when online)
    if (item.remoteUrl && isOnline) {
      const stored = await downloadAndStoreProductImage(item.id, item.remoteUrl, item.entityType);
      if (stored) {
        downloadedCount += 1;
        if (item.entityType === 'product') updatedProductPaths[item.id] = stored.localPath;
        else updatedCategoryPaths[item.id] = stored.localPath;
      } else {
        failedCount += 1;
        errors.push(`${item.label}`);
      }
    } else {
      failedCount += 1;
      errors.push(`${item.label} (أوفلاين)`);
    }

    processedCount += 1;
    emitProgress(item.label);
  }

  return {
    successCount: downloadedCount + migratedCount + skippedCount,
    downloadedCount,
    migratedCount,
    skippedCount,
    failedCount,
    totalCount,
    errors,
    updatedProductPaths,
    updatedCategoryPaths
  };
}
