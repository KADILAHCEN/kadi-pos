import { registerSW } from 'virtual:pwa-register';

export type PwaUpdateStatus =
  | 'idle'
  | 'checking'
  | 'updating'
  | 'up_to_date'
  | 'offline'
  | 'unsupported';

export interface PwaUpdateState {
  status: PwaUpdateStatus;
  lastCheckedAt: number | null;
  buildTime: string;
}

const RELOAD_GUARD_KEY = 'kadi_pwa_last_reload_at';
const RELOAD_COOLDOWN_MS = 8000;
const PERIODIC_CHECK_INTERVAL_MS = 3 * 60 * 1000; // Every 3 minutes
const MIN_FOCUS_CHECK_GAP_MS = 15 * 1000;

let swRegistration: ServiceWorkerRegistration | undefined;
let updateSwRunner: ((reloadPage?: boolean) => Promise<void>) | null = null;
let initialized = false;
let isReloading = false;
let lastCheckTimestamp = 0;

const listeners = new Set<(state: PwaUpdateState) => void>();

function readBuildTime(): string {
  try {
    return typeof __APP_BUILD_TIME__ === 'string' && __APP_BUILD_TIME__
      ? __APP_BUILD_TIME__
      : new Date().toISOString();
  } catch {
    return new Date().toISOString();
  }
}

let currentState: PwaUpdateState = {
  status: 'idle',
  lastCheckedAt: null,
  buildTime: readBuildTime()
};

function emitState(patch: Partial<PwaUpdateState>) {
  currentState = { ...currentState, ...patch };
  listeners.forEach((fn) => fn(currentState));
}

export function getPwaUpdateState(): PwaUpdateState {
  return currentState;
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
    const dt = new Date(currentState.buildTime);
    if (Number.isNaN(dt.getTime())) return currentState.buildTime;
    return dt.toLocaleString(locale, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return currentState.buildTime;
  }
}

function canAutoReloadNow(): boolean {
  if (isReloading || typeof window === 'undefined') return false;
  try {
    const last = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
    if (Number.isFinite(last) && Date.now() - last < RELOAD_COOLDOWN_MS) {
      return false;
    }
  } catch {
    // ignore sessionStorage errors
  }
  return true;
}

function performSafeReload(delayMs = 300) {
  if (!canAutoReloadNow()) return;
  isReloading = true;
  emitState({ status: 'updating' });
  try {
    sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
  } catch {
    // ignore
  }
  window.setTimeout(() => {
    window.location.reload();
  }, delayMs);
}

function activateWaitingWorker(reg: ServiceWorkerRegistration) {
  if (reg.waiting) {
    emitState({ status: 'updating' });
    reg.waiting.postMessage({ type: 'SKIP_WAITING' });
    return true;
  }
  return false;
}

async function runRegistrationUpdate(
  reg: ServiceWorkerRegistration,
  swUrl = '/sw.js',
  bypassThrottle = false
): Promise<boolean> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    emitState({ status: 'offline' });
    return false;
  }

  const now = Date.now();
  if (!bypassThrottle && now - lastCheckTimestamp < MIN_FOCUS_CHECK_GAP_MS) {
    return false;
  }
  lastCheckTimestamp = now;

  emitState({ status: 'checking', lastCheckedAt: now });

  try {
    // Force network revalidation of sw.js so mobile WebViews / CDNs never serve stale script
    await fetch(`${swUrl}${swUrl.includes('?') ? '&' : '?'}_v=${now}`, {
      cache: 'no-store',
      headers: {
        'cache-control': 'no-cache, no-store, must-revalidate',
        pragma: 'no-cache'
      }
    }).catch(() => undefined);

    await reg.update();

    if (activateWaitingWorker(reg)) {
      return true;
    }

    if (reg.installing) {
      emitState({ status: 'updating' });
      return true;
    }

    emitState({ status: 'up_to_date', lastCheckedAt: Date.now() });
    return false;
  } catch {
    emitState({ status: 'up_to_date', lastCheckedAt: Date.now() });
    return false;
  }
}

export function initPwaAutoUpdater() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  if (cap?.isNativePlatform?.() || !('serviceWorker' in navigator)) {
    emitState({ status: 'unsupported' });
    return;
  }

  // In Vite DEV mode (Express middleware dev server), clean up any stray dev-sw.js
  if (!import.meta.env.PROD) {
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => {
        registrations.forEach((reg) => {
          const scriptUrl =
            reg.active?.scriptURL ||
            reg.installing?.scriptURL ||
            reg.waiting?.scriptURL ||
            '';
          if (scriptUrl.includes('dev-sw.js')) {
            void reg.unregister();
          }
        });
      })
      .catch(() => {
        // Ignore cleanup errors
      });
    return;
  }

  const hadControllerAtBoot = Boolean(navigator.serviceWorker.controller);

  // When skipWaiting() + clientsClaim() activate a new SW, controllerchange fires.
  // Automatically reload the installed PWA once so users never stay stuck on old bundles.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadControllerAtBoot) return;
    performSafeReload(280);
  });

  updateSwRunner = registerSW({
    immediate: true,
    onNeedRefresh() {
      emitState({ status: 'updating' });
      if (swRegistration && activateWaitingWorker(swRegistration)) {
        return;
      }
      if (updateSwRunner) {
        void updateSwRunner(true);
      } else {
        performSafeReload(250);
      }
    },
    onRegisteredSW(swUrl, reg) {
      if (!reg) return;
      swRegistration = reg;

      // Immediately watch for new incoming workers
      reg.addEventListener('updatefound', () => {
        const newWorker = reg.installing;
        if (!newWorker) return;
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            emitState({ status: 'updating' });
            newWorker.postMessage({ type: 'SKIP_WAITING' });
          }
        });
      });

      if (reg.waiting && navigator.serviceWorker.controller) {
        activateWaitingWorker(reg);
        return;
      }

      // Check immediately on boot
      void runRegistrationUpdate(reg, swUrl, true);

      // Periodic check every 3 minutes
      window.setInterval(() => {
        if (reg && (!reg.installing || reg.waiting)) {
          void runRegistrationUpdate(reg, swUrl, false);
        }
      }, PERIODIC_CHECK_INTERVAL_MS);

      // Check whenever merchant returns to installed PWA or regains internet
      const handleWakeup = () => {
        if (document.visibilityState === 'visible') {
          void runRegistrationUpdate(reg, swUrl, false);
        }
      };

      document.addEventListener('visibilitychange', handleWakeup);
      window.addEventListener('focus', () => void runRegistrationUpdate(reg, swUrl, false));
      window.addEventListener('online', () => void runRegistrationUpdate(reg, swUrl, true));
    }
  });
}

export async function checkForPwaUpdateNow(): Promise<{
  status: 'updated' | 'up_to_date' | 'offline' | 'unsupported';
}> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return { status: 'unsupported' };
  }
  if (!navigator.onLine) {
    emitState({ status: 'offline' });
    return { status: 'offline' };
  }

  let reg = swRegistration;
  if (!reg) {
    reg = await navigator.serviceWorker.getRegistration();
    if (reg) swRegistration = reg;
  }

  if (!reg) {
    // No SW registered (e.g. preview/dev mode): simply reload from network cleanly
    emitState({ status: 'up_to_date', lastCheckedAt: Date.now() });
    return { status: 'up_to_date' };
  }

  const foundUpdate = await runRegistrationUpdate(reg, '/sw.js', true);
  if (foundUpdate) {
    return { status: 'updated' };
  }
  return { status: 'up_to_date' };
}

/**
 * Safe cache repair for previously installed PWAs stuck on an older SW before skipWaiting:
 * Unregisters old Service Workers and clears static HTTP Cache Storage,
 * while preserving IndexedDB & localStorage POS data (sales, products, credit) 100%.
 */
export async function forceRepairAndReloadPwa(): Promise<void> {
  if (typeof window === 'undefined') return;
  emitState({ status: 'updating' });

  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
  } catch {
    // ignore unregister errors
  }

  try {
    if ('caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((k) => window.caches.delete(k)));
    }
  } catch {
    // ignore cache cleanup errors
  }

  window.location.reload();
}
