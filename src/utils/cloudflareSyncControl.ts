import type { Category, Product } from '../types';
import {
  CLOUDFLARE_PUBLISH_KEY_STORAGE,
  CLOUDFLARE_PUBLISH_WORKER_URL,
  getStoredPublishKey,
  prepareProductForCloudflarePublish,
  type CloudflarePublishCloudinaryConfig
} from './cloudflarePublish';
import {
  buildCanonicalProductCloudPayload,
  pickChangedCanonicalFields,
  resolveCanonicalProductId,
  resolveProductConflictWinner,
  resolveProductSyncVersion
} from './productSyncMetadata';

export const CLOUDFLARE_ENABLED_STORAGE_KEY = 'kadi_cloudflare_enabled_v1';
export const CLOUDFLARE_PENDING_QUEUE_KEY = 'kadi_cloudflare_pending_queue_v1';
export const CLOUDFLARE_USAGE_STORAGE_KEY = 'kadi_cloudflare_usage_guard_v1';
export const CLOUDFLARE_ENABLED_CHANGED_EVENT = 'kadi:cloudflare-enabled-changed';
export const CLOUDFLARE_STATE_CHANGED_EVENT = 'kadi:cloudflare-state-changed';

export type CloudflareChangeAction = 'publish' | 'unpublish' | 'update';

export interface CloudflarePendingChange {
  id: string;
  canonicalId: string;
  name: string;
  action: CloudflareChangeAction;
  changedFields: string[];
  payload: Record<string, unknown>;
  updatedAt: number;
  syncVersion: number;
  queuedAt: number;
  lastError?: string;
}

export interface CloudflareUsageState {
  cycleDayKey: string; // YYYY-MM-DD for daily D1 & Worker free-tier guard
  cycleMonthKey: string; // YYYY-MM for monthly bytes/requests guard
  writesToday: number;
  readsToday: number;
  requestsToday: number;
  requestsMonth: number;
  bytesTransferredMonth: number;
  lastOperationBytes: number;
  lastOperationType: 'publish' | 'unpublish' | 'update' | 'read' | 'batch' | null;
  lastSyncedAt: string | null;
  lastError: string | null;
}

const DAILY_D1_WRITES_FREE_LIMIT = 100_000;
const DAILY_D1_READS_FREE_LIMIT = 5_000_000;
const DAILY_WORKER_REQUESTS_FREE_LIMIT = 100_000;
const CLOUDFLARE_BATCH_CHUNK_SIZE = 25;

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function getMonthKey(): string {
  return new Date().toISOString().slice(0, 7);
}

function emitCloudflareEvent(eventName: string, detail?: unknown): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(new CustomEvent(eventName, { detail }));
    } catch {
      // ignore event dispatch errors in tests
    }
  }
}

export function isCloudflareEnabled(): boolean {
  try {
    if (typeof localStorage === 'undefined') return true;
    const val = localStorage.getItem(CLOUDFLARE_ENABLED_STORAGE_KEY);
    if (val === 'false' || val === '0') return false;
    return true;
  } catch {
    return true;
  }
}

export function setCloudflareEnabled(enabled: boolean): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CLOUDFLARE_ENABLED_STORAGE_KEY, enabled ? 'true' : 'false');
    }
    emitCloudflareEvent(CLOUDFLARE_ENABLED_CHANGED_EVENT, { enabled });
    emitCloudflareEvent(CLOUDFLARE_STATE_CHANGED_EVENT, { enabled });
  } catch {
    // ignore storage errors
  }
}

export function loadCloudflareUsageState(): CloudflareUsageState {
  const today = getTodayKey();
  const month = getMonthKey();
  const defaults: CloudflareUsageState = {
    cycleDayKey: today,
    cycleMonthKey: month,
    writesToday: 0,
    readsToday: 0,
    requestsToday: 0,
    requestsMonth: 0,
    bytesTransferredMonth: 0,
    lastOperationBytes: 0,
    lastOperationType: null,
    lastSyncedAt: null,
    lastError: null
  };

  try {
    if (typeof localStorage === 'undefined') return defaults;
    const raw = localStorage.getItem(CLOUDFLARE_USAGE_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<CloudflareUsageState> | null;
    if (!parsed || typeof parsed !== 'object') return defaults;

    const sameDay = parsed.cycleDayKey === today;
    const sameMonth = parsed.cycleMonthKey === month;

    const normalized: CloudflareUsageState = {
      cycleDayKey: today,
      cycleMonthKey: month,
      writesToday: sameDay ? Math.max(0, Number(parsed.writesToday) || 0) : 0,
      readsToday: sameDay ? Math.max(0, Number(parsed.readsToday) || 0) : 0,
      requestsToday: sameDay ? Math.max(0, Number(parsed.requestsToday) || 0) : 0,
      requestsMonth: sameMonth ? Math.max(0, Number(parsed.requestsMonth) || 0) : 0,
      bytesTransferredMonth: sameMonth ? Math.max(0, Number(parsed.bytesTransferredMonth) || 0) : 0,
      lastOperationBytes: Math.max(0, Number(parsed.lastOperationBytes) || 0),
      lastOperationType: parsed.lastOperationType ?? null,
      lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : null,
      lastError: typeof parsed.lastError === 'string' ? parsed.lastError : null
    };
    if (!sameDay || !sameMonth) {
      saveCloudflareUsageState(normalized);
    }
    return normalized;
  } catch {
    return defaults;
  }
}

export function saveCloudflareUsageState(state: CloudflareUsageState): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(CLOUDFLARE_USAGE_STORAGE_KEY, JSON.stringify(state));
    emitCloudflareEvent(CLOUDFLARE_STATE_CHANGED_EVENT);
  } catch {
    // ignore storage errors
  }
}

export function recordCloudflareOperation(params: {
  type: 'publish' | 'unpublish' | 'update' | 'read' | 'batch';
  bytes: number;
  writeCount?: number;
  readCount?: number;
  error?: string | null;
}): CloudflareUsageState {
  const cur = loadCloudflareUsageState();
  const addedBytes = Math.max(256, Math.round(params.bytes || 0));
  const next: CloudflareUsageState = {
    ...cur,
    writesToday: cur.writesToday + Math.max(0, params.writeCount ?? (params.type === 'read' ? 0 : 1)),
    readsToday: cur.readsToday + Math.max(0, params.readCount ?? (params.type === 'read' ? 1 : 0)),
    requestsToday: cur.requestsToday + 1,
    requestsMonth: cur.requestsMonth + 1,
    bytesTransferredMonth: cur.bytesTransferredMonth + addedBytes,
    lastOperationBytes: addedBytes,
    lastOperationType: params.type,
    lastSyncedAt: params.error ? cur.lastSyncedAt : new Date().toISOString(),
    lastError: params.error === undefined ? null : params.error
  };
  saveCloudflareUsageState(next);
  return next;
}

export function resetCloudflareUsageError(error: string | null = null): void {
  const cur = loadCloudflareUsageState();
  if (cur.lastError === error) return;
  saveCloudflareUsageState({ ...cur, lastError: error });
}

export function getCloudflareUsageSummary() {
  const s = loadCloudflareUsageState();
  const pending = loadCloudflarePendingQueue();
  const dailyPercent = Math.min(
    100,
    Number(((s.writesToday / DAILY_D1_WRITES_FREE_LIMIT) * 100).toFixed(2))
  );
  const dailyReadPercent = Math.min(
    100,
    Number(((s.readsToday / DAILY_D1_READS_FREE_LIMIT) * 100).toFixed(2))
  );
  const dailyRequestPercent = Math.min(
    100,
    Number(((s.requestsToday / DAILY_WORKER_REQUESTS_FREE_LIMIT) * 100).toFixed(2))
  );
  const monthlyPercent = Math.min(
    100,
    Number(((s.requestsMonth / DAILY_WORKER_REQUESTS_FREE_LIMIT) * 100).toFixed(1))
  );
  const peakPercent = Math.max(dailyPercent, dailyReadPercent, dailyRequestPercent);
  const statusColor =
    peakPercent >= 90 ? 'rose' : peakPercent >= 65 ? 'amber' : 'emerald';

  return {
    ...s,
    dailyWriteLimit: DAILY_D1_WRITES_FREE_LIMIT,
    dailyReadLimit: DAILY_D1_READS_FREE_LIMIT,
    dailyRequestLimit: DAILY_WORKER_REQUESTS_FREE_LIMIT,
    monthlyRequestLimit: DAILY_WORKER_REQUESTS_FREE_LIMIT,
    dailyPercent,
    dailyReadPercent,
    dailyRequestPercent,
    monthlyPercent,
    statusColor,
    pendingCount: pending.length
  };
}

export function loadCloudflarePendingQueue(): CloudflarePendingChange[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(CLOUDFLARE_PENDING_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CloudflarePendingChange =>
        Boolean(item && typeof item === 'object' && typeof item.id === 'string' && item.id.trim())
    );
  } catch {
    return [];
  }
}

export function saveCloudflarePendingQueue(items: CloudflarePendingChange[]): CloudflarePendingChange[] {
  const byId = new Map<string, CloudflarePendingChange>();
  for (const item of items) {
    if (!item || typeof item.id !== 'string' || !item.id.trim()) continue;
    const cleanId = item.id.trim();
    const existing = byId.get(cleanId);
    if (!existing) {
      byId.set(cleanId, { ...item, id: cleanId });
    } else {
      byId.set(cleanId, mergePendingCloudflareItems(existing, { ...item, id: cleanId }));
    }
  }
  const clean = Array.from(byId.values());
  try {
    if (typeof localStorage !== 'undefined') {
      if (clean.length === 0) {
        localStorage.removeItem(CLOUDFLARE_PENDING_QUEUE_KEY);
      } else {
        localStorage.setItem(CLOUDFLARE_PENDING_QUEUE_KEY, JSON.stringify(clean));
      }
    }
    emitCloudflareEvent(CLOUDFLARE_STATE_CHANGED_EVENT);
  } catch {
    // ignore storage errors
  }
  return clean;
}

export function mergePendingCloudflareItems(
  prev: CloudflarePendingChange,
  incoming: CloudflarePendingChange
): CloudflarePendingChange {
  const winner = resolveProductConflictWinner(incoming, prev);
  const older = winner === 'b' ? incoming : prev;
  const newer = winner === 'b' ? prev : incoming;

  const mergedFieldSet = new Set<string>([
    ...(Array.isArray(older.changedFields) ? older.changedFields : []),
    ...(Array.isArray(newer.changedFields) ? newer.changedFields : [])
  ]);

  const mergedAction: CloudflareChangeAction =
    newer.action === 'unpublish'
      ? 'unpublish'
      : newer.action === 'publish' || older.action === 'publish'
      ? 'publish'
      : 'update';

  const mergedPayload: Record<string, unknown> = {
    ...(older.payload || {}),
    ...(newer.payload || {}),
    id: newer.id,
    canonicalId: newer.canonicalId || older.canonicalId || newer.id,
    canonical_id: newer.canonicalId || older.canonicalId || newer.id,
    updatedAt: newer.updatedAt,
    updated_at: new Date(newer.updatedAt).toISOString(),
    syncVersion: Math.max(newer.syncVersion || 1, older.syncVersion || 1),
    sync_version: Math.max(newer.syncVersion || 1, older.syncVersion || 1),
    action: mergedAction
  };

  if (mergedAction === 'unpublish') {
    mergedPayload.published = false;
    mergedPayload.is_published = false;
  } else if (mergedAction === 'publish') {
    mergedPayload.published = true;
    mergedPayload.is_published = true;
  }

  return {
    id: newer.id,
    canonicalId: String(mergedPayload.canonicalId),
    name: newer.name || older.name || newer.id,
    action: mergedAction,
    changedFields: Array.from(mergedFieldSet),
    payload: mergedPayload,
    updatedAt: Number(mergedPayload.updatedAt),
    syncVersion: Number(mergedPayload.syncVersion),
    queuedAt: Math.min(older.queuedAt || Date.now(), newer.queuedAt || Date.now()),
    ...(newer.lastError ? { lastError: newer.lastError } : {})
  };
}

export function enqueueCloudflarePendingChange(
  incoming: CloudflarePendingChange
): CloudflarePendingChange[] {
  const prevQueue = loadCloudflarePendingQueue();
  const existingIdx = prevQueue.findIndex((item) => item.id === incoming.id);
  if (existingIdx >= 0) {
    const merged = mergePendingCloudflareItems(prevQueue[existingIdx], incoming);
    const next = [...prevQueue];
    next[existingIdx] = merged;
    return saveCloudflarePendingQueue(next);
  }
  return saveCloudflarePendingQueue([...prevQueue, incoming]);
}

export function removeCloudflarePendingIds(productIds: string[]): CloudflarePendingChange[] {
  const drop = new Set(productIds.map((id) => id.trim()).filter(Boolean));
  if (drop.size === 0) return loadCloudflarePendingQueue();
  return saveCloudflarePendingQueue(
    loadCloudflarePendingQueue().filter((entry) => !drop.has(entry.id))
  );
}

export function getCloudflarePendingStats(): {
  count: number;
  oldestQueuedAt: number | null;
  hasOlderThanTwoDays: boolean;
} {
  const queue = loadCloudflarePendingQueue();
  if (queue.length === 0) {
    return { count: 0, oldestQueuedAt: null, hasOlderThanTwoDays: false };
  }
  let oldest = Date.now();
  for (const item of queue) {
    const ts = Number(item.queuedAt) || Date.now();
    if (ts < oldest) oldest = ts;
  }
  return {
    count: queue.length,
    oldestQueuedAt: oldest,
    hasOlderThanTwoDays: Date.now() - oldest > 2 * 24 * 60 * 60 * 1000
  };
}

export function buildCloudflarePendingChangeFromProduct(params: {
  product: Product;
  action: CloudflareChangeAction;
  changedFields?: string[];
  categories?: Category[];
  error?: string;
}): CloudflarePendingChange {
  const canonical = buildCanonicalProductCloudPayload(params.product, {
    categories: params.categories,
    deleted: params.product.deleted
  });
  if (params.action === 'unpublish') {
    canonical.published = false;
    canonical.is_published = false;
  } else if (params.action === 'publish') {
    canonical.published = true;
    canonical.is_published = true;
  }

  const changedFields =
    params.changedFields && params.changedFields.length > 0
      ? params.changedFields
      : params.action === 'unpublish'
      ? ['published', 'is_published']
      : [];

  const deltaPayload =
    params.action === 'publish'
      ? { ...canonical, action: 'publish' as const }
      : {
          ...pickChangedCanonicalFields(canonical, changedFields),
          action: params.action
        };

  return {
    id: canonical.id,
    canonicalId: canonical.canonicalId,
    name: canonical.name || canonical.id,
    action: params.action,
    changedFields,
    payload: deltaPayload,
    updatedAt: canonical.updatedAt,
    syncVersion: resolveProductSyncVersion(canonical),
    queuedAt: Date.now(),
    ...(params.error ? { lastError: params.error } : {})
  };
}

function resolveWorkerRoute(action: CloudflareChangeAction | 'mixed'): {
  url: string;
  method: 'POST' | 'PATCH';
} {
  const base = CLOUDFLARE_PUBLISH_WORKER_URL.replace(/\/+$/, '');
  if (action === 'unpublish') {
    return { url: `${base}/products/unpublish`, method: 'POST' };
  }
  if (action === 'update') {
    return { url: `${base}/products/update`, method: 'PATCH' };
  }
  if (action === 'publish') {
    return { url: `${base}/products/publish`, method: 'POST' };
  }
  return { url: CLOUDFLARE_PUBLISH_WORKER_URL, method: 'POST' };
}

export async function sendCloudflareWorkerRequest(params: {
  action: CloudflareChangeAction | 'mixed';
  payloads: Array<Record<string, unknown>>;
  secretKey: string;
  operationType?: 'publish' | 'unpublish' | 'update' | 'batch';
}): Promise<{ ok: boolean; status: number; error?: string; bytesSent: number }> {
  const { action, payloads, secretKey } = params;
  const cleanSecretKey = String(secretKey || '').trim();
  const opType =
    params.operationType ||
    (action === 'unpublish' ? 'unpublish' : action === 'update' ? 'update' : payloads.length === 1 ? 'publish' : 'batch');
  const bodyStr = JSON.stringify(payloads);
  const bytesSent =
    typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(bodyStr).length : bodyStr.length;

  const primary = resolveWorkerRoute(action);

  const attempt = async (targetUrl: string, method: 'POST' | 'PATCH') =>
    fetch(targetUrl, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'x-cle': cleanSecretKey
      },
      body: bodyStr
    });

  try {
    let res = await attempt(primary.url, primary.method);
    // Transparent backward-compatibility fallback if existing Worker script isn't redeployed yet
    if (
      (res.status === 404 || res.status === 405) &&
      primary.url !== CLOUDFLARE_PUBLISH_WORKER_URL
    ) {
      res = await attempt(CLOUDFLARE_PUBLISH_WORKER_URL, 'POST');
    }

    if (res.status === 401 || res.status === 403) {
      recordCloudflareOperation({
        type: opType,
        bytes: bytesSent,
        writeCount: 0,
        error: 'Clé incorrecte'
      });
      return { ok: false, status: res.status, error: 'Clé incorrecte', bytesSent };
    }

    if (!res.ok) {
      const errText = `HTTP ${res.status}`;
      recordCloudflareOperation({
        type: opType,
        bytes: bytesSent,
        writeCount: 0,
        error: errText
      });
      return { ok: false, status: res.status, error: errText, bytesSent };
    }

    recordCloudflareOperation({
      type: opType,
      bytes: bytesSent,
      writeCount: payloads.length,
      error: null
    });
    return { ok: true, status: res.status, bytesSent };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erreur réseau';
    recordCloudflareOperation({
      type: opType,
      bytes: bytesSent,
      writeCount: 0,
      error: msg
    });
    return { ok: false, status: 0, error: msg, bytesSent };
  }
}

async function postCloudflareBatchPayload(
  payloadArray: Array<Record<string, unknown>>,
  secretKey: string
): Promise<{ ok: boolean; status: number; error?: string; bytesSent: number }> {
  const uniqueActions = new Set(
    payloadArray.map((item) => String(item?.action || 'publish'))
  );
  const routeAction: CloudflareChangeAction | 'mixed' =
    uniqueActions.size === 1
      ? ((Array.from(uniqueActions)[0] as CloudflareChangeAction) || 'publish')
      : 'mixed';

  return sendCloudflareWorkerRequest({
    action: routeAction,
    payloads: payloadArray,
    secretKey,
    operationType:
      payloadArray.length === 1 && routeAction === 'unpublish'
        ? 'unpublish'
        : payloadArray.length === 1 && routeAction === 'update'
        ? 'update'
        : 'batch'
  });
}

let cloudflareFlushPromise: Promise<{
  syncedCount: number;
  remainingCount: number;
  error?: string;
}> | null = null;

export async function flushCloudflarePendingQueue(options?: {
  allProducts?: Product[];
  categories?: Category[];
  cloudinaryConfig?: CloudflarePublishCloudinaryConfig;
  secretKeyOverride?: string;
}): Promise<{ syncedCount: number; remainingCount: number; error?: string }> {
  if (cloudflareFlushPromise) return cloudflareFlushPromise;

  cloudflareFlushPromise = (async () => {
    const queue = loadCloudflarePendingQueue();
    if (queue.length === 0) {
      return { syncedCount: 0, remainingCount: 0 };
    }
    if (!isCloudflareEnabled()) {
      return { syncedCount: 0, remainingCount: queue.length };
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return { syncedCount: 0, remainingCount: queue.length, error: 'لا يوجد إنترنت' };
    }

    const secretKey =
      options?.secretKeyOverride !== undefined
        ? options.secretKeyOverride
        : getStoredPublishKey();
    if (!secretKey.trim()) {
      return {
        syncedCount: 0,
        remainingCount: queue.length,
        error: `مفتاح Cloudflare (${CLOUDFLARE_PUBLISH_KEY_STORAGE}) غير مضبوط`
      };
    }

    const byId = new Map((options?.allProducts || []).map((p) => [p.id, p]));
    const sorted = [...queue].sort((a, b) => a.queuedAt - b.queuedAt);

    let syncedCount = 0;
    let lastError: string | undefined;

    for (let i = 0; i < sorted.length; i += CLOUDFLARE_BATCH_CHUNK_SIZE) {
      if (!isCloudflareEnabled()) break;
      const chunk = sorted.slice(i, i + CLOUDFLARE_BATCH_CHUNK_SIZE);
      const readyPayloads: Array<Record<string, unknown>> = [];

      for (const entry of chunk) {
        if (entry.action === 'publish') {
          const liveMatch = byId.get(entry.id);
          if (liveMatch) {
            try {
              const { prepared } = await prepareProductForCloudflarePublish(liveMatch, {
                categories: options?.categories,
                allProducts: options?.allProducts,
                cloudinaryConfig: options?.cloudinaryConfig
              });
              readyPayloads.push({
                ...prepared,
                canonicalId: resolveCanonicalProductId(liveMatch),
                canonical_id: resolveCanonicalProductId(liveMatch),
                syncVersion: Math.max(entry.syncVersion, resolveProductSyncVersion(liveMatch)),
                sync_version: Math.max(entry.syncVersion, resolveProductSyncVersion(liveMatch)),
                updatedAt: Math.max(entry.updatedAt, Number(liveMatch.updatedAt) || 0),
                action: 'publish'
              });
              continue;
            } catch {
              // fall back to stored sanitized payload
            }
          }
        }
        readyPayloads.push({
          ...entry.payload,
          id: entry.id,
          canonicalId: entry.canonicalId,
          canonical_id: entry.canonicalId,
          syncVersion: entry.syncVersion,
          sync_version: entry.syncVersion,
          updatedAt: entry.updatedAt,
          updated_at: new Date(entry.updatedAt).toISOString(),
          action: entry.action
        });
      }

      const postRes = await postCloudflareBatchPayload(readyPayloads, secretKey);
      if (!postRes.ok) {
        lastError = postRes.error;
        if (postRes.status === 403 || postRes.status === 0) break;
        continue;
      }

      removeCloudflarePendingIds(chunk.map((c) => c.id));
      syncedCount += chunk.length;
    }

    return {
      syncedCount,
      remainingCount: loadCloudflarePendingQueue().length,
      ...(lastError ? { error: lastError } : {})
    };
  })().finally(() => {
    cloudflareFlushPromise = null;
  });

  return cloudflareFlushPromise;
}
