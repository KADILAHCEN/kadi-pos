export const IMAGE_RETRY_QUEUE_STORAGE_KEY = 'kadi_pos_image_retry_queue_v1';

export interface ImageRetryQueueItem {
  productId: string;
  productName: string;
  barcode?: string;
  reason: string;
  cloudName?: string;
  uploadPreset?: string;
  previousImageUrl?: string;
  localImageSource?: string;
  slotSuffix?: 'slot_1' | 'slot_2' | 'slot_3';
  failedAt: number;
  attempts: number;
}

function readRawQueue(): ImageRetryQueueItem[] {
  try {
    const raw =
      typeof window !== 'undefined' && window.localStorage
        ? window.localStorage.getItem(IMAGE_RETRY_QUEUE_STORAGE_KEY)
        : typeof localStorage !== 'undefined'
        ? localStorage.getItem(IMAGE_RETRY_QUEUE_STORAGE_KEY)
        : null;
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeRawQueue(items: ImageRetryQueueItem[]): void {
  try {
    const payload = JSON.stringify(items);
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(IMAGE_RETRY_QUEUE_STORAGE_KEY, payload);
    } else if (typeof localStorage !== 'undefined') {
      localStorage.setItem(IMAGE_RETRY_QUEUE_STORAGE_KEY, payload);
    }
  } catch {
    // ignore storage quota errors
  }
}

export function getImageRetryQueue(): ImageRetryQueueItem[] {
  return readRawQueue().sort((a, b) => (b.failedAt || 0) - (a.failedAt || 0));
}

export function upsertImageRetryItem(
  item: Omit<ImageRetryQueueItem, 'failedAt' | 'attempts'>
): ImageRetryQueueItem[] {
  const existing = readRawQueue();
  const idx = existing.findIndex((entry) => entry.productId === item.productId);
  const nextEntry: ImageRetryQueueItem = {
    ...item,
    failedAt: Date.now(),
    attempts: idx >= 0 ? (existing[idx].attempts || 1) + 1 : 1,
    // Keep previous local image source if the new entry omits it
    localImageSource: item.localImageSource || (idx >= 0 ? existing[idx].localImageSource : undefined),
    previousImageUrl: item.previousImageUrl || (idx >= 0 ? existing[idx].previousImageUrl : undefined)
  };
  if (idx >= 0) {
    existing[idx] = nextEntry;
  } else {
    existing.unshift(nextEntry);
  }
  const capped = existing.slice(0, 100);
  writeRawQueue(capped);
  return capped;
}

export function removeImageRetryItem(productId: string): ImageRetryQueueItem[] {
  const next = readRawQueue().filter((entry) => entry.productId !== productId);
  writeRawQueue(next);
  return next;
}

export function clearImageRetryQueue(): void {
  writeRawQueue([]);
}
