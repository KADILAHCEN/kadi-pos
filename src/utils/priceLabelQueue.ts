export const PRICE_LABEL_QUEUE_KEY = 'kadi_price_change_label_queue';
export const PRICE_LABEL_QUEUE_EVENT = 'kadi:price-label-queue-changed';

export function loadPriceLabelQueue(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(PRICE_LABEL_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(new Set(parsed.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)));
  } catch {
    return [];
  }
}

function savePriceLabelQueue(ids: string[]): string[] {
  const unique = Array.from(new Set(ids.filter((id) => typeof id === 'string' && id.trim().length > 0)));
  if (typeof window !== 'undefined') {
    try {
      if (unique.length === 0) {
        localStorage.removeItem(PRICE_LABEL_QUEUE_KEY);
      } else {
        localStorage.setItem(PRICE_LABEL_QUEUE_KEY, JSON.stringify(unique.slice(0, 300)));
      }
      window.dispatchEvent(new CustomEvent(PRICE_LABEL_QUEUE_EVENT, { detail: { ids: unique } }));
    } catch {
      // Ignore storage quota errors
    }
  }
  return unique;
}

export function enqueuePriceLabelProducts(ids: string[]): string[] {
  if (!ids || ids.length === 0) return loadPriceLabelQueue();
  const current = loadPriceLabelQueue();
  return savePriceLabelQueue([...current, ...ids]);
}

export function removePriceLabelProducts(ids: string[]): string[] {
  if (!ids || ids.length === 0) return loadPriceLabelQueue();
  const removeSet = new Set(ids);
  const current = loadPriceLabelQueue();
  return savePriceLabelQueue(current.filter((id) => !removeSet.has(id)));
}

export function clearPriceLabelQueue(): void {
  savePriceLabelQueue([]);
}
