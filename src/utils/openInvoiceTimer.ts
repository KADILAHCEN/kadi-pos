export const OPEN_INVOICE_SINCE_KEY = 'kadi_pos_open_cart_since_v1';
export const OPEN_INVOICE_WARNING_THRESHOLD_MS = 10 * 60 * 1000;

export interface OpenInvoiceAlertState {
  isOverdue: boolean;
  elapsedMs: number;
  elapsedMinutes: number;
  startedAt: number | null;
}

function resolveStorage(storage?: Storage): Storage | null {
  if (storage) return storage;
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    // Ignore storage unavailability
  }
  return null;
}

export function readOpenInvoiceStartedAt(storage?: Storage): number | null {
  const store = resolveStorage(storage);
  if (!store) return null;
  try {
    const raw = store.getItem(OPEN_INVOICE_SINCE_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function syncOpenInvoiceTimer(
  hasCartItems: boolean,
  nowMs: number = Date.now(),
  storage?: Storage
): number | null {
  const store = resolveStorage(storage);
  if (!hasCartItems) {
    try {
      store?.removeItem(OPEN_INVOICE_SINCE_KEY);
    } catch {
      // ignore
    }
    return null;
  }

  const existing = readOpenInvoiceStartedAt(store ?? undefined);
  if (existing !== null && existing <= nowMs) {
    return existing;
  }

  const normalizedNow = Number.isFinite(nowMs) && nowMs > 0 ? nowMs : Date.now();
  try {
    store?.setItem(OPEN_INVOICE_SINCE_KEY, String(normalizedNow));
  } catch {
    // ignore
  }
  return normalizedNow;
}

export function clearOpenInvoiceTimer(storage?: Storage): void {
  const store = resolveStorage(storage);
  try {
    store?.removeItem(OPEN_INVOICE_SINCE_KEY);
  } catch {
    // ignore
  }
}

export function getOpenInvoiceAlertState(
  hasCartItems: boolean,
  nowMs: number = Date.now(),
  thresholdMs: number = OPEN_INVOICE_WARNING_THRESHOLD_MS,
  storage?: Storage
): OpenInvoiceAlertState {
  if (!hasCartItems) {
    return { isOverdue: false, elapsedMs: 0, elapsedMinutes: 0, startedAt: null };
  }

  const startedAt = readOpenInvoiceStartedAt(storage);
  if (startedAt === null || !Number.isFinite(startedAt) || startedAt <= 0) {
    return { isOverdue: false, elapsedMs: 0, elapsedMinutes: 0, startedAt: null };
  }

  const elapsedMs = Math.max(0, nowMs - startedAt);
  const elapsedMinutes = Math.floor(elapsedMs / 60_000);
  const isOverdue = elapsedMs > thresholdMs;

  return {
    isOverdue,
    elapsedMs,
    elapsedMinutes,
    startedAt
  };
}
