/**
 * Lightweight ephemeral UI state & scroll-position memory for navigating
 * between hubs and sub-pages (and returning to the same filters, sort & scroll).
 *
 * Strictly in-memory + optional sessionStorage read/write.
 * Never touches IndexedDB, SQLite, localStorage business keys, or any cloud sync.
 */

const memoryStore = new Map<string, unknown>();
const scrollStore = new Map<string, number>();

export function getSavedViewState<T>(key: string, fallback: T): T {
  if (memoryStore.has(key)) {
    return memoryStore.get(key) as T;
  }
  return fallback;
}

export function setSavedViewState<T>(key: string, value: T): void {
  memoryStore.set(key, value);
}

export function getSavedScrollTop(key: string): number {
  return scrollStore.get(key) ?? 0;
}

export function setSavedScrollTop(key: string, scrollTop: number): void {
  if (Number.isFinite(scrollTop) && scrollTop >= 0) {
    scrollStore.set(key, scrollTop);
  }
}

export function clearViewStateMemory(): void {
  memoryStore.clear();
  scrollStore.clear();
}
