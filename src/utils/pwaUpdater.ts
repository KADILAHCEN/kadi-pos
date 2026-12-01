declare const __APP_BUILD_TIME__: string | undefined;

export type PwaUpdateStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'updating'
  | 'updated'
  | 'offline'
  | 'error';

export interface PwaUpdateState {
  status: PwaUpdateStatus;
  buildTime: string;
  dismissed: boolean;
}

const APP_BUILD_TIME =
  typeof __APP_BUILD_TIME__ !== 'undefined' && __APP_BUILD_TIME__
    ? __APP_BUILD_TIME__
    : new Date().toISOString();

let currentState: PwaUpdateState = {
  status: 'idle',
  buildTime: APP_BUILD_TIME,
  dismissed: false
};

const listeners = new Set<(state: PwaUpdateState) => void>();
let initialized = false;
let pendingWaitingWorker: ServiceWorker | null = null;
let reloadScheduled = false;

function emitState(patch: Partial<PwaUpdateState>) {
  currentState = { ...currentState, ...patch };
  listeners.forEach((listener) => {
    try {
      listener(currentState);
    } catch {
      // ignore subscriber errors
    }
  });
}

function isNativeCapacitorRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } };
  if (typeof win.Capacitor?.isNativePlatform === 'function') {
    return win.Capacitor.isNativePlatform();
  }
  return window.location.protocol === 'capacitor:' || window.location.protocol === 'file:';
}

export function subscribePwaUpdateState(
  listener: (state: PwaUpdateState) => void
): () => void {
  listeners.add(listener);
  listener(currentState);
  return () => {
    listeners.delete(listener);
  };
}

export function getAppBuildVersionLabel(locale = 'ar-MA'): string {
  try {
    const parsed = new Date(APP_BUILD_TIME);
    if (Number.isNaN(parsed.getTime())) return APP_BUILD_TIME;
    return parsed.toLocaleString(locale, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return APP_BUILD_TIME;
  }
}

export function dismissPwaUpdateBanner(): void {
  emitState({ dismissed: true });
}

export async function applyPendingPwaUpdate(): Promise<void> {
  if (pendingWaitingWorker) {
    emitState({ status: 'updating', dismissed: false });
    pendingWaitingWorker.postMessage({ type: 'SKIP_WAITING' });
    return;
  }
  if (typeof window !== 'undefined') {
    window.location.reload();
  }
}

export function initPwaAutoUpdater(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  if (isNativeCapacitorRuntime() || !('serviceWorker' in navigator)) {
    return;
  }

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloadScheduled) return;
    reloadScheduled = true;
    emitState({ status: 'updated', dismissed: false });
    window.setTimeout(() => {
      window.location.reload();
    }, 350);
  });

  navigator.serviceWorker
    .getRegistrations()
    .then((registrations) => {
      for (const reg of registrations) {
        if (reg.waiting) {
          pendingWaitingWorker = reg.waiting;
          emitState({ status: 'available', dismissed: false });
        }
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              pendingWaitingWorker = reg.waiting || installing;
              emitState({ status: 'available', dismissed: false });
            }
          });
        });
      }
    })
    .catch(() => {
      // ignore SW inspection errors in unsupported contexts
    });
}

export async function checkForPwaUpdateNow(): Promise<{
  status: 'updated' | 'up_to_date' | 'offline';
}> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    emitState({ status: 'offline' });
    return { status: 'offline' };
  }

  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator) || isNativeCapacitorRuntime()) {
    emitState({ status: 'idle' });
    return { status: 'up_to_date' };
  }

  emitState({ status: 'checking' });

  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    let foundUpdate = false;

    for (const reg of registrations) {
      if (reg.waiting) {
        pendingWaitingWorker = reg.waiting;
        foundUpdate = true;
        continue;
      }
      await reg.update();
      if (reg.waiting || reg.installing) {
        pendingWaitingWorker = reg.waiting || reg.installing;
        foundUpdate = true;
      }
    }

    if (foundUpdate) {
      emitState({ status: 'available', dismissed: false });
      return { status: 'updated' };
    }

    emitState({ status: 'idle' });
    return { status: 'up_to_date' };
  } catch {
    emitState({ status: 'error' });
    return { status: 'up_to_date' };
  }
}

export async function forceRepairAndReloadPwa(): Promise<void> {
  if (typeof window === 'undefined') return;
  emitState({ status: 'updating', dismissed: false });

  try {
    if ('caches' in window) {
      const cacheKeys = await caches.keys();
      await Promise.all(cacheKeys.map((key) => caches.delete(key)));
    }
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((reg) => reg.unregister()));
    }
  } catch {
    // ignore partial cache/SW cleanup errors and proceed with reload
  }

  window.location.reload();
}
