import { Capacitor, CapacitorHttp } from '@capacitor/core';

declare const __APP_BUILD_TIME__: string | undefined;
declare const __APP_VERSION__: string | undefined;
declare const __APP_VERSION_CODE__: number | string | undefined;
declare const __APP_DEFAULT_APK_URL__: string | undefined;

export type PwaUpdateStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'updating'
  | 'updated'
  | 'offline'
  | 'error';

export interface ApkUpdateConfig {
  githubRepo?: string;
  apkDownloadUrl?: string;
  versionManifestUrl?: string;
}

export interface RemoteAppVersionManifest {
  appId?: string;
  appName?: string;
  version?: string;
  versionCode?: number;
  buildTime?: string;
  webUrl?: string;
  apkDownloadUrl?: string;
}

export interface PwaUpdateState {
  status: PwaUpdateStatus;
  buildTime: string;
  dismissed: boolean;
  isNativeApk: boolean;
  localVersion: string;
  localVersionCode: number;
  remoteVersion?: string;
  remoteVersionCode?: number;
  remoteBuildTime?: string;
  apkDownloadUrl: string;
  webUpdateUrl: string;
  updateSource?: 'sw' | 'vercel' | 'github';
}

export const DEFAULT_VERSION_MANIFEST_URL = 'https://kadi-pos.vercel.app/app-version.json';
export const DEFAULT_OFFICIAL_WEB_URL = 'https://kadi-pos.vercel.app';
export const APK_UPDATE_CONFIG_STORAGE_KEY = 'kadi_pos_apk_update_config_v1';
const DISMISSED_VERSION_STORAGE_KEY = 'kadi_pos_dismissed_apk_update_v1';
const AUTO_CHECK_MIN_INTERVAL_MS = 10 * 60 * 1000;
const BUILD_TIME_SKEW_TOLERANCE_MS = 5 * 60 * 1000;

const APP_BUILD_TIME =
  typeof __APP_BUILD_TIME__ !== 'undefined' && __APP_BUILD_TIME__
    ? __APP_BUILD_TIME__
    : new Date().toISOString();

const APP_VERSION =
  typeof __APP_VERSION__ !== 'undefined' && __APP_VERSION__ ? String(__APP_VERSION__) : '1.0.0';

const parsedLocalCode =
  typeof __APP_VERSION_CODE__ !== 'undefined'
    ? Number.parseInt(String(__APP_VERSION_CODE__), 10)
    : 1;
const APP_VERSION_CODE =
  Number.isFinite(parsedLocalCode) && parsedLocalCode > 0 ? parsedLocalCode : 1;

const APP_DEFAULT_APK_URL =
  typeof __APP_DEFAULT_APK_URL__ !== 'undefined' && __APP_DEFAULT_APK_URL__
    ? String(__APP_DEFAULT_APK_URL__).trim()
    : '';

export function isNativeCapacitorRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (typeof Capacitor?.isNativePlatform === 'function' && Capacitor.isNativePlatform()) {
      return true;
    }
  } catch {
    // ignore Capacitor detection errors in non-browser tests
  }
  const win = window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } };
  if (typeof win.Capacitor?.isNativePlatform === 'function') {
    return win.Capacitor.isNativePlatform();
  }
  return window.location.protocol === 'capacitor:' || window.location.protocol === 'file:';
}

export function normalizeGithubRepoSlug(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  const ghMatch = trimmed.match(/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)/i);
  const candidate = ghMatch ? ghMatch[1] : trimmed;
  const cleaned = candidate
    .replace(/^\/+|\/+$/g, '')
    .replace(/\.git$/i, '');
  return /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(cleaned) ? cleaned : '';
}

export function getApkUpdateConfig(): ApkUpdateConfig {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(APK_UPDATE_CONFIG_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as ApkUpdateConfig;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveApkUpdateConfig(patch: ApkUpdateConfig): ApkUpdateConfig {
  const next: ApkUpdateConfig = {
    ...getApkUpdateConfig(),
    ...patch
  };
  if (typeof next.githubRepo === 'string') {
    next.githubRepo = normalizeGithubRepoSlug(next.githubRepo);
  }
  if (typeof next.apkDownloadUrl === 'string') {
    next.apkDownloadUrl = next.apkDownloadUrl.trim();
  }
  if (typeof next.versionManifestUrl === 'string') {
    next.versionManifestUrl = next.versionManifestUrl.trim();
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(APK_UPDATE_CONFIG_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  }
  emitState({
    apkDownloadUrl: resolveApkDownloadUrl(undefined, next)
  });
  return next;
}

export function resolveApkDownloadUrl(
  remoteApkUrl?: string,
  config: ApkUpdateConfig = getApkUpdateConfig()
): string {
  const customDirect = (config.apkDownloadUrl || '').trim();
  if (customDirect && /^https?:\/\//i.test(customDirect)) {
    return customDirect;
  }
  const slug = normalizeGithubRepoSlug(config.githubRepo || '');
  if (slug) {
    return `https://github.com/${slug}/releases/latest/download/kadi-pos.apk`;
  }
  const remoteClean = (remoteApkUrl || '').trim();
  if (remoteClean && /^https?:\/\//i.test(remoteClean)) {
    return remoteClean;
  }
  return APP_DEFAULT_APK_URL;
}

export function compareVersionStrings(a?: string, b?: string): number {
  const parseParts = (val?: string) =>
    String(val || '')
      .replace(/^v/i, '')
      .split('-')[0]
      .split('.')
      .map((part) => {
        const n = Number.parseInt(part.replace(/[^\d]/g, ''), 10);
        return Number.isFinite(n) ? n : 0;
      });

  const partsA = parseParts(a);
  const partsB = parseParts(b);
  const maxLen = Math.max(partsA.length, partsB.length, 3);

  for (let i = 0; i < maxLen; i += 1) {
    const numA = partsA[i] ?? 0;
    const numB = partsB[i] ?? 0;
    if (numA > numB) return 1;
    if (numA < numB) return -1;
  }
  return 0;
}

export function isRemoteBuildNewer(
  local: { version?: string; versionCode?: number; buildTime?: string },
  remote: { version?: string; versionCode?: number; buildTime?: string }
): boolean {
  const localCode = Number(local.versionCode || 0);
  const remoteCode = Number(remote.versionCode || 0);
  if (Number.isFinite(remoteCode) && Number.isFinite(localCode) && remoteCode > localCode && localCode > 0) {
    return true;
  }

  if (remote.version && local.version && compareVersionStrings(remote.version, local.version) > 0) {
    return true;
  }

  const localMs = local.buildTime ? Date.parse(local.buildTime) : Number.NaN;
  const remoteMs = remote.buildTime ? Date.parse(remote.buildTime) : Number.NaN;
  if (
    Number.isFinite(localMs) &&
    Number.isFinite(remoteMs) &&
    remoteMs - localMs > BUILD_TIME_SKEW_TOLERANCE_MS
  ) {
    return true;
  }

  return false;
}

let currentState: PwaUpdateState = {
  status: 'idle',
  buildTime: APP_BUILD_TIME,
  dismissed: false,
  isNativeApk: isNativeCapacitorRuntime(),
  localVersion: APP_VERSION,
  localVersionCode: APP_VERSION_CODE,
  apkDownloadUrl: resolveApkDownloadUrl(),
  webUpdateUrl: DEFAULT_OFFICIAL_WEB_URL
};

const listeners = new Set<(state: PwaUpdateState) => void>();
let initialized = false;
let pendingWaitingWorker: ServiceWorker | null = null;
let reloadScheduled = false;
let lastNativeCheckAt = 0;
let activeNativeCheckPromise: Promise<'updated' | 'up_to_date' | 'offline' | 'error'> | null = null;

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

function getDismissedVersionKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(DISMISSED_VERSION_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function setDismissedVersionKey(key: string): void {
  if (typeof window === 'undefined' || !key) return;
  try {
    window.localStorage.setItem(DISMISSED_VERSION_STORAGE_KEY, key);
  } catch {
    // ignore storage errors
  }
}

async function fetchJsonBypassingWebView<T>(url: string, timeoutMs = 7000): Promise<T | null> {
  if (isNativeCapacitorRuntime() && typeof CapacitorHttp?.get === 'function') {
    try {
      const response = await CapacitorHttp.get({
        url,
        connectTimeout: timeoutMs,
        readTimeout: timeoutMs,
        headers: {
          Accept: 'application/json',
          'Cache-Control': 'no-cache, no-store',
          Pragma: 'no-cache'
        }
      });
      if (response.status >= 200 && response.status < 300 && response.data) {
        if (typeof response.data === 'string') {
          return JSON.parse(response.data) as T;
        }
        return response.data as T;
      }
    } catch {
      // fallback cleanly to fetch below
    }
  }

  if (typeof fetch !== 'function') return null;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer =
    controller && typeof window !== 'undefined'
      ? window.setTimeout(() => controller.abort(), timeoutMs)
      : null;

  try {
    const res = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      signal: controller?.signal,
      headers: {
        Accept: 'application/json'
      }
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    if (timer !== null && typeof window !== 'undefined') {
      window.clearTimeout(timer);
    }
  }
}

interface GithubReleaseApiResponse {
  tag_name?: string;
  published_at?: string;
  html_url?: string;
  assets?: Array<{
    name?: string;
    browser_download_url?: string;
  }>;
}

async function checkNativeApkUpdatesInternal(
  manualTrigger: boolean
): Promise<'updated' | 'up_to_date' | 'offline' | 'error'> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    if (manualTrigger) {
      emitState({ status: 'offline', isNativeApk: true });
    }
    return 'offline';
  }

  const now = Date.now();
  if (!manualTrigger && lastNativeCheckAt > 0 && now - lastNativeCheckAt < AUTO_CHECK_MIN_INTERVAL_MS) {
    return currentState.status === 'available' ? 'updated' : 'up_to_date';
  }

  if (activeNativeCheckPromise) {
    return activeNativeCheckPromise;
  }

  activeNativeCheckPromise = (async () => {
    lastNativeCheckAt = Date.now();
    if (manualTrigger) {
      emitState({ status: 'checking', isNativeApk: true });
    }

    const config = getApkUpdateConfig();
    const manifestBase = (config.versionManifestUrl || DEFAULT_VERSION_MANIFEST_URL).trim();
    const cacheBustedManifestUrl = `${manifestBase}${manifestBase.includes('?') ? '&' : '?'}t=${Date.now()}`;

    let remoteManifest: RemoteAppVersionManifest | null = null;
    let detectedSource: 'vercel' | 'github' | undefined;

    remoteManifest = await fetchJsonBypassingWebView<RemoteAppVersionManifest>(cacheBustedManifestUrl);

    const localMeta = {
      version: APP_VERSION,
      versionCode: APP_VERSION_CODE,
      buildTime: APP_BUILD_TIME
    };

    let bestVersion = remoteManifest?.version;
    let bestVersionCode = remoteManifest?.versionCode;
    let bestBuildTime = remoteManifest?.buildTime;
    let bestApkUrl = resolveApkDownloadUrl(remoteManifest?.apkDownloadUrl, config);
    const bestWebUrl = (remoteManifest?.webUrl || DEFAULT_OFFICIAL_WEB_URL).trim();

    let hasNewer = remoteManifest ? isRemoteBuildNewer(localMeta, remoteManifest) : false;
    if (hasNewer) {
      detectedSource = 'vercel';
    }

    // Also inspect GitHub Releases if repo slug is configured or embedded in apkDownloadUrl
    const inferredRepo =
      normalizeGithubRepoSlug(config.githubRepo || '') ||
      normalizeGithubRepoSlug(bestApkUrl || '');

    if (inferredRepo) {
      const ghRelease = await fetchJsonBypassingWebView<GithubReleaseApiResponse>(
        `https://api.github.com/repos/${inferredRepo}/releases/latest`
      );
      if (ghRelease && (ghRelease.tag_name || ghRelease.published_at)) {
        const ghVersion = (ghRelease.tag_name || '').replace(/^v/i, '').trim();
        const ghAsset = (ghRelease.assets || []).find((a) =>
          String(a?.name || '').toLowerCase().endsWith('.apk')
        );
        const ghApkUrl =
          ghAsset?.browser_download_url ||
          `https://github.com/${inferredRepo}/releases/latest/download/kadi-pos.apk`;

        const ghRemoteMeta = {
          version: ghVersion || bestVersion,
          buildTime: ghRelease.published_at || bestBuildTime
        };

        if (isRemoteBuildNewer(localMeta, ghRemoteMeta)) {
          hasNewer = true;
          detectedSource = 'github';
          if (ghVersion && (!bestVersion || compareVersionStrings(ghVersion, bestVersion) >= 0)) {
            bestVersion = ghVersion;
          }
          if (ghRelease.published_at) {
            bestBuildTime = ghRelease.published_at;
          }
          bestApkUrl = config.apkDownloadUrl?.trim() || ghApkUrl;
        }
      }
    }

    if (!remoteManifest && !detectedSource) {
      if (manualTrigger) {
        emitState({ status: 'error', isNativeApk: true });
      }
      return 'error';
    }

    if (hasNewer) {
      const remoteKey = `${bestVersion || ''}_${bestVersionCode || ''}_${bestBuildTime || ''}`;
      const wasDismissed = !manualTrigger && getDismissedVersionKey() === remoteKey;

      emitState({
        status: 'available',
        dismissed: wasDismissed,
        isNativeApk: true,
        remoteVersion: bestVersion,
        remoteVersionCode: bestVersionCode,
        remoteBuildTime: bestBuildTime,
        apkDownloadUrl: bestApkUrl,
        webUpdateUrl: bestWebUrl,
        updateSource: detectedSource
      });
      return 'updated';
    }

    emitState({
      status: 'idle',
      dismissed: false,
      isNativeApk: true,
      apkDownloadUrl: bestApkUrl,
      webUpdateUrl: bestWebUrl
    });
    return 'up_to_date';
  })().finally(() => {
    activeNativeCheckPromise = null;
  });

  return activeNativeCheckPromise;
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
    if (Number.isNaN(parsed.getTime())) return `${APP_VERSION} (${APP_BUILD_TIME})`;
    const formattedDate = parsed.toLocaleString(locale, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
    return `v${APP_VERSION} (#${APP_VERSION_CODE}) • ${formattedDate}`;
  } catch {
    return `v${APP_VERSION} • ${APP_BUILD_TIME}`;
  }
}

export function dismissPwaUpdateBanner(): void {
  if (currentState.isNativeApk && currentState.status === 'available') {
    const remoteKey = `${currentState.remoteVersion || ''}_${currentState.remoteVersionCode || ''}_${currentState.remoteBuildTime || ''}`;
    setDismissedVersionKey(remoteKey);
  }
  emitState({ dismissed: true });
}

export async function applyPendingPwaUpdate(): Promise<void> {
  if (pendingWaitingWorker) {
    emitState({ status: 'updating', dismissed: false });
    pendingWaitingWorker.postMessage({ type: 'SKIP_WAITING' });
    return;
  }
  if (typeof window !== 'undefined' && !isNativeCapacitorRuntime()) {
    window.location.reload();
  }
}

export function initPwaAutoUpdater(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  if (isNativeCapacitorRuntime()) {
    emitState({
      isNativeApk: true,
      localVersion: APP_VERSION,
      localVersionCode: APP_VERSION_CODE,
      apkDownloadUrl: resolveApkDownloadUrl()
    });

    window.setTimeout(() => {
      void checkNativeApkUpdatesInternal(false);
    }, 2500);

    window.addEventListener('online', () => {
      void checkNativeApkUpdatesInternal(false);
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        void checkNativeApkUpdatesInternal(false);
      }
    });
    return;
  }

  if (!('serviceWorker' in navigator)) {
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
          emitState({ status: 'available', dismissed: false, updateSource: 'sw' });
        }
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              pendingWaitingWorker = reg.waiting || installing;
              emitState({ status: 'available', dismissed: false, updateSource: 'sw' });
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
  status: 'updated' | 'up_to_date' | 'offline' | 'error';
}> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    emitState({ status: 'offline' });
    return { status: 'offline' };
  }

  if (isNativeCapacitorRuntime()) {
    const result = await checkNativeApkUpdatesInternal(true);
    return { status: result };
  }

  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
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
      emitState({ status: 'available', dismissed: false, updateSource: 'sw' });
      return { status: 'updated' };
    }

    emitState({ status: 'idle' });
    return { status: 'up_to_date' };
  } catch {
    emitState({ status: 'error' });
    return { status: 'error' };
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
    if ('serviceWorker' in navigator && !isNativeCapacitorRuntime()) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((reg) => reg.unregister()));
    }
  } catch {
    // ignore partial cache/SW cleanup errors and proceed with reload
  }

  window.location.reload();
}
