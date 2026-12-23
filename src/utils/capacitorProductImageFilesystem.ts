import { Filesystem, Directory } from '@capacitor/filesystem';
import { Capacitor } from '@capacitor/core';
import { optimizeCloudinaryThumbnailUrl } from './productImages';

export interface ProductImageMeta {
  productId: string;
  imageUrl: string;
  localPath: string; // relative path e.g. "images/prod_123.jpg"
  downloadedAt: number;
  fileSize: number;
}

const META_DB_NAME = 'kadi_product_images_fs';
const META_STORE_NAME = 'metadata';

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

export async function getImageMeta(productId: string): Promise<ProductImageMeta | null> {
  try {
    const db = await openImageMetaDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(META_STORE_NAME, 'readonly');
      const store = tx.objectStore(META_STORE_NAME);
      const req = store.get(productId);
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

export async function removeImageMeta(productId: string): Promise<void> {
  try {
    const db = await openImageMetaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(META_STORE_NAME, 'readwrite');
      const store = tx.objectStore(META_STORE_NAME);
      store.delete(productId);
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

/**
 * Convert blob to base64 string
 */
function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = reader.result as string;
      // remove data:*/*;base64, prefix if present
      const base64 = res.includes(',') ? res.split(',')[1] : res;
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Ensures the images directory exists in Directory.Data
 */
async function ensureImagesDirectory(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await Filesystem.mkdir({
      path: 'images',
      directory: Directory.Data,
      recursive: true
    });
  } catch {
    // directory might already exist
  }
}

/**
 * Download and store product image in Capacitor Directory.Data
 */
export async function downloadAndStoreProductImage(
  productId: string,
  rawImageUrl: string
): Promise<string | null> {
  const optimizedUrl = optimizeCloudinaryThumbnailUrl(rawImageUrl, 400);
  if (!optimizedUrl || !optimizedUrl.startsWith('http')) return null;

  try {
    const response = await fetch(optimizedUrl);
    if (!response.ok) return null;
    const blob = await response.blob();
    const fileSize = blob.size;
    const base64Data = await blobToBase64(blob);

    const relativePath = `images/${productId}.jpg`;

    if (Capacitor.isNativePlatform()) {
      await ensureImagesDirectory();
      await Filesystem.writeFile({
        path: relativePath,
        data: base64Data,
        directory: Directory.Data
      });

      const uriResult = await Filesystem.getUri({
        path: relativePath,
        directory: Directory.Data
      });

      const localPath = uriResult.uri;
      const convertedSrc = Capacitor.convertFileSrc(localPath);

      await saveImageMeta({
        productId,
        imageUrl: rawImageUrl,
        localPath: convertedSrc,
        downloadedAt: Date.now(),
        fileSize
      });

      return convertedSrc;
    } else {
      // Web fallback: store blob in IndexedDB or return object URL
      const blobUrl = URL.createObjectURL(blob);
      await saveImageMeta({
        productId,
        imageUrl: rawImageUrl,
        localPath: blobUrl,
        downloadedAt: Date.now(),
        fileSize
      });
      return blobUrl;
    }
  } catch {
    return null;
  }
}

/**
 * Get displayable product image source:
 * Always display local file first if available and imageUrl unchanged.
 * If missing or imageUrl changed, download in background if online, otherwise fallback.
 */
export async function resolveProductImageDisplaySrc(
  productId: string,
  rawImageUrl?: string | null,
  isOnline = true
): Promise<string> {
  if (!rawImageUrl) return '';
  const cleanUrl = rawImageUrl.trim();
  if (!cleanUrl) return '';

  const meta = await getImageMeta(productId);

  // If we have cached meta and imageUrl matches, return local path
  if (meta && meta.imageUrl === cleanUrl && meta.localPath) {
    return meta.localPath;
  }

  // If offline or not native/web download needed
  if (!isOnline) {
    if (meta && meta.localPath) return meta.localPath;
    return cleanUrl;
  }

  // Online and either missing or imageUrl changed -> download & store
  const newSrc = await downloadAndStoreProductImage(productId, cleanUrl);
  return newSrc || cleanUrl;
}

/**
 * Delete local file when product deleted or image changed
 */
export async function deleteProductImageFilesystem(productId: string): Promise<void> {
  try {
    const meta = await getImageMeta(productId);
    if (meta && Capacitor.isNativePlatform()) {
      const relativePath = `images/${productId}.jpg`;
      try {
        await Filesystem.deleteFile({
          path: relativePath,
          directory: Directory.Data
        });
      } catch {
        // ignore if file already missing
      }
    }
    await removeImageMeta(productId);
  } catch {
    // ignore
  }
}

/**
 * Background sync function: download missing product images one by one
 */
export async function backgroundSyncMissingImages(
  products: Array<{ id?: string; barcode?: string; image_url?: string; imageUrl?: string; image?: string }>
): Promise<number> {
  if (!navigator.onLine) return 0;
  let downloadedCount = 0;

  for (const p of products) {
    const pId = String(p.id || p.barcode || '').trim();
    const imgUrl = String(p.image_url || p.imageUrl || p.image || '').trim();
    if (!pId || !imgUrl) continue;

    const meta = await getImageMeta(pId);
    if (!meta || meta.imageUrl !== imgUrl) {
      const res = await downloadAndStoreProductImage(pId, imgUrl);
      if (res) downloadedCount++;
    }
  }

  return downloadedCount;
}

/**
 * Get filesystem stats for settings: number of images & total size
 */
export async function getAppImageFilesystemStats(): Promise<{ count: number; totalSizeBytes: number; formattedSize: string }> {
  const metas = await getAllImageMetas();
  const count = metas.length;
  const totalSizeBytes = metas.reduce((acc, m) => acc + (m.fileSize || 0), 0);

  let formattedSize = `${Math.round(totalSizeBytes / 1024)} KB`;
  if (totalSizeBytes >= 1024 * 1024) {
    formattedSize = `${(totalSizeBytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  return { count, totalSizeBytes, formattedSize };
}

/**
 * Download all product images offline (Settings button action)
 */
export async function downloadAllImagesOffline(
  products: Array<{ id?: string; barcode?: string; image_url?: string; imageUrl?: string; image?: string }>
): Promise<{ successCount: number; totalCount: number }> {
  let successCount = 0;
  const validProducts = products.filter((p) => {
    const pId = String(p.id || p.barcode || '').trim();
    const imgUrl = String(p.image_url || p.imageUrl || p.image || '').trim();
    return pId && imgUrl;
  });

  for (const p of validProducts) {
    const pId = String(p.id || p.barcode || '').trim();
    const imgUrl = String(p.image_url || p.imageUrl || p.image || '').trim();
    const res = await downloadAndStoreProductImage(pId, imgUrl);
    if (res) successCount++;
  }

  return { successCount, totalCount: validProducts.length };
}
