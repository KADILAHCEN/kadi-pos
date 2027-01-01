/**
 * Supabase-Only Offline-First Sync Engine for `kadi_products`
 * - Connects directly to Supabase (`https://bievmhnziumddtwmmgyz.supabase.co`) using the publishable anon key
 * - Syncs add, edit (price, name, image_url, stock, is_published), and delete operations directly to `kadi_products`
 * - Stores website visibility in `is_published` (`true` / `false`)
 * - Offline-first: all writes persist immediately to IndexedDB (`kadi_db`) & pending queue (`localStorage`),
 *   then push automatically to Supabase `kadi_products` when online
 * - Automatically uploads local Base64 images to Cloudinary (<= 800x800, <= 2MB) before saving URL to `kadi_products`
 * - Adapts automatically to columns present on `kadi_products`
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Category, Order, Product, StoreSettings, UnitType, ShopEarRequest } from '../types';
import {
  compressProductImageForDB,
  loadAllProductsFromProductsDB,
  setProductsDBMeta,
  type DeletedProductSnapshot
} from './productsDb';
import {
  estimateDataUrlBytes,
  fetchAndCompressImageToDataUrl,
  MAX_PRODUCT_IMAGE_BYTES,
  MAX_PRODUCT_IMAGE_DIM
} from './imageUtils';
import {
  getProductAdditionalImageRecords,
  resolveCloudinaryImageUrl,
  resolveProductImageUrl
} from './productImages';
import { isCategoryIdPlaceholder, resolveCategoryNames } from './categoryNames';
import { isSyntheticOrDemoProduct } from './defaultProductsCleanup';
import {
  filterAndSortBestsellers,
  getProductSoldCount,
  isProductManualBestseller
} from './bestsellers';
import {
  getCloudinaryEnvStatus,
  isForbiddenSlotImageUrl,
  sanitizeCloudinaryPublicId,
  uploadAnyProductImageSafe,
  uploadProductImageToCloudinary
} from './cloudinaryUpload';
import { recordSupabaseOperationBytes } from './supabaseUsageGuard';
import { loadLocalImageDataUrlFromDirectoryData } from './capacitorProductImageFilesystem';
import {
  resolveCanonicalProductId,
  resolveProductConflictWinner,
  resolveProductSyncVersion
} from './productSyncMetadata';

export const SUPABASE_PRODUCTS_TABLE = 'kadi_products';
export const SUPABASE_DIRECT_PRODUCTS_TABLE = 'kadi_products';
export const SUPABASE_PRODUCT_IMAGES_TABLE = 'kadi_product_images';
export const SUPABASE_CATEGORIES_TABLE = 'kadi_categories';
export const SUPABASE_STORE_SETTINGS_TABLE = 'store_settings';
export const SUPABASE_SALES_TABLE = 'sales';
export const SUPABASE_SHOP_EAR_TABLE = 'ear_requests';
export const SUPABASE_SHOP_EAR_FALLBACK_TABLE = 'ear_requests';
export const SUPABASE_EAR_ARCHIVE_TABLE = 'ear_archive';
export const SUPABASE_WEBSITE_EYE_TABLE = 'website_eye_events';

type ProductWithStoreMeta = Partial<Product> & {
  storeAddress?: string;
  store_address?: string;
  currency?: string;
};

interface SupabasePagedQuery<TResult = unknown> extends PromiseLike<TResult> {
  order?: (column: string, options?: { ascending?: boolean }) => SupabasePagedQuery<TResult>;
  range?: (from: number, to: number) => SupabasePagedQuery<TResult>;
}

export interface SupabaseStoreSettings {
  store_name?: string;
  phone?: string;
  whatsapp_catalog_phone?: string;
  address?: string;
  cover_image_url?: string;
  logo_url?: string;
  hawl_start_hijri?: string;
  hawl_start_date?: string;
  nisab_type?: 'gold' | 'silver';
  gold_price?: number;
  silver_price?: number;
  updated_at?: string | number;
}
export const SUPABASE_AUTO_SYNC_INTERVAL_MS = 10 * 60_000;
export const SUPABASE_PRODUCTS_PAGE_SIZE = 20;
export const SUPABASE_PRODUCTS_CACHE_TTL_MS = 10 * 60 * 1000;
export const SUPABASE_PRODUCTS_CACHE_KEY = 'kadi_supabase_products_cache_v1';
export const SUPABASE_PUBLISHED_CACHE_KEY = 'kadi_supabase_published_cache_v1';
export const SUPABASE_BESTSELLERS_CACHE_KEY = 'kadi_supabase_bestsellers_cache_v1';
export const SUPABASE_CATEGORIES_CACHE_KEY = 'kadi_supabase_categories_cache_v1';
export const SUPABASE_SETTINGS_CACHE_KEY = 'kadi_supabase_store_settings_cache_v1';
export const SUPABASE_PRODUCTS_DIRTY_KEY = 'kadi_supabase_products_dirty_v1';
export const SUPABASE_SHOP_EAR_LAST_FETCH_KEY = 'kadi_supabase_shop_ear_last_fetch_v1';
export const SUPABASE_EAR_REQUESTS_CACHE_KEY = 'kadi_supabase_ear_requests_cache_v1';
export const SUPABASE_EAR_REQUESTS_CACHE_TTL_MS = 10 * 60 * 1000;
export const SUPABASE_LAST_SYNCED_AT_KEY = 'kadi_supabase_last_synced_at_v1';
export const SUPABASE_KNOWN_REMOTE_TOTAL_KEY = 'kadi_supabase_remote_total_count_v1';
export const SUPABASE_PULL_V145_VERIFIED_KEY = 'kadi_supabase_pull_v145_verified';
export const SUPABASE_DELTA_OVERLAP_MS = 5 * 60 * 1000;
export const SUPABASE_DELTA_PAGE_SIZE = 100;
export const SUPABASE_IMAGE_FETCH_CHUNK_SIZE = 75;

export const SUPABASE_PRODUCT_CORE_COLUMNS = [
  'id',
  'name',
  'price',
  'cost',
  'stock',
  'barcode',
  'image_url',
  'expiry_date',
  'category',
  'unit',
  'is_published',
  'sold_count',
  'is_bestseller',
  'updated_at',
  'deleted'
] as const;

export const SUPABASE_PRODUCT_EXTENDED_COLUMNS = [
  'category_name',
  'category_name_fr',
  'category_name_en',
  'image_2',
  'image_3'
] as const;

export const SUPABASE_STORE_SETTINGS_COLUMNS = [
  'id',
  'store_name',
  'phone',
  'whatsapp_catalog_phone',
  'address',
  'cover_image_url',
  'logo_url',
  'hawl_start_hijri',
  'hawl_start_date',
  'nisab_type',
  'gold_price',
  'silver_price',
  'updated_at'
] as const;

export const SUPABASE_EAR_REQUESTS_SELECT = 'id,search_term,count,created_at';
export const SUPABASE_EAR_ARCHIVE_SELECT = 'id,month,year,search_term,total_count,created_at';
export const SUPABASE_WEBSITE_EYE_SELECT =
  'id,event_type,session_id,device_type,traffic_source,search_term,cart_items,total_price,status,created_at,updated_at';

export const SUPABASE_AUTO_SYNC_OPT_IN_KEY = 'kadi_supabase_auto_sync_v1';
export const SUPABASE_PENDING_SYNC_IDS_KEY = 'kadi_supabase_pending_sync_ids_v1';
export const PENDING_SYNC_STORAGE_KEY = 'pending_sync';
export const SUPABASE_REQUEST_TIMEOUT_MS = 12_000;

export const SUPABASE_ENABLED_KEY = 'supabaseEnabled';
const SUPABASE_ENABLED_STORAGE_KEY = 'kadi_supabase_enabled_v1';

export function isSupabaseEnabled(): boolean {
  try {
    if (typeof localStorage === 'undefined') return true;
    const val = localStorage.getItem(SUPABASE_ENABLED_KEY) ?? localStorage.getItem(SUPABASE_ENABLED_STORAGE_KEY);
    if (val === 'false' || val === '0') return false;
    return true;
  } catch {
    return true;
  }
}

export function setSupabaseEnabled(enabled: boolean): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const str = enabled ? 'true' : 'false';
    localStorage.setItem(SUPABASE_ENABLED_KEY, str);
    localStorage.setItem(SUPABASE_ENABLED_STORAGE_KEY, str);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('kadi:supabase-enabled-changed', { detail: { enabled } }));
    }
  } catch {
    // ignore
  }
}

export type PendingSyncRemoteStatus =
  | 'newer_local'
  | 'older_local'
  | 'equal'
  | 'remote_deleted'
  | 'new_local_only'
  | 'unknown';

export interface PendingSyncInspectionEntry {
  id: string;
  name: string;
  barcode?: string;
  price?: number;
  stock?: number;
  published?: boolean;
  hasImage: boolean;
  imagePreview?: string;
  changedFields: string[];
  inPendingQueue: boolean;
  inPendingIds: boolean;
  queuedAt: number | null;
  localUpdatedAtMs: number;
  localUpdatedAtIso: string | null;
  localSource: 'pending_sync' | 'pending_ids_only' | 'both';
}

export interface PendingSyncComparisonResult {
  id: string;
  status: PendingSyncRemoteStatus;
  remoteExists: boolean;
  remoteDeleted: boolean;
  remoteName?: string;
  remotePrice?: number;
  remoteStock?: number;
  remotePublished?: boolean;
  remoteImageUrl?: string;
  remoteUpdatedAtMs: number;
  remoteUpdatedAtIso: string | null;
  localUpdatedAtMs: number;
  differences: string[];
  error?: string;
}

export function getPendingSyncStats(): {
  count: number;
  oldestQueuedAt: number | null;
  hasOlderThanTwoDays: boolean;
} {
  const queue = loadPendingSyncQueue();
  const ids = loadSupabasePendingSyncIds();
  const idSet = new Set([...queue.map((q) => q.id), ...ids]);
  const count = idSet.size;
  if (queue.length === 0) {
    return { count, oldestQueuedAt: null, hasOlderThanTwoDays: false };
  }
  let oldest: number = Date.now();
  for (const item of queue) {
    const ts = Number(item.queuedAt) || Date.now();
    if (ts < oldest) {
      oldest = ts;
    }
  }
  const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;
  const hasOlderThanTwoDays = Date.now() - oldest > TWO_DAYS_MS;
  return { count, oldestQueuedAt: oldest, hasOlderThanTwoDays };
}

export function getPendingSyncInspectionList(
  localProducts: Product[] = []
): PendingSyncInspectionEntry[] {
  const queue = loadPendingSyncQueue();
  const pendingIds = loadSupabasePendingSyncIds();
  const queueById = new Map(queue.map((item) => [item.id, item]));
  const pendingIdSet = new Set(pendingIds);
  const localById = new Map(
    (localProducts || [])
      .filter((p): p is Product => Boolean(p && p.id))
      .map((p) => [p.id, p])
  );
  const orderedIds = Array.from(new Set([...queue.map((q) => q.id), ...pendingIds]));

  return orderedIds.map((id) => {
    const q = queueById.get(id);
    const localProd = localById.get(id);
    const inPendingQueue = Boolean(q);
    const inPendingIds = pendingIdSet.has(id);
    const qUpdatedMs = q ? parseTimestampMs(q.updated_at) || Number(q.queuedAt) || 0 : 0;
    const localProdMs = localProd ? Number(localProd.updatedAt) || 0 : 0;
    const localUpdatedAtMs = Math.max(qUpdatedMs, localProdMs);
    const resolvedPreview =
      resolveProductImageUrl(q?.image_url || localProd?.image_url || localProd?.imageUrl || localProd?.image) ||
      undefined;

    return {
      id,
      name: (q?.name || localProd?.name || id).trim() || id,
      barcode: (q?.barcode ?? localProd?.barcode ?? '').trim() || undefined,
      price:
        q?.price !== undefined
          ? Number(q.price)
          : localProd?.price !== undefined
          ? Number(localProd.price)
          : undefined,
      stock:
        q?.stock !== undefined
          ? Number(q.stock)
          : localProd?.stock !== undefined
          ? Number(localProd.stock)
          : undefined,
      published:
        q?.is_published ?? q?.published ?? localProd?.is_published ?? localProd?.published ?? undefined,
      hasImage: Boolean(resolvedPreview),
      imagePreview: resolvedPreview,
      changedFields: Array.isArray(q?.changedFields) ? q.changedFields : [],
      inPendingQueue,
      inPendingIds,
      queuedAt: q?.queuedAt ? Number(q.queuedAt) : null,
      localUpdatedAtMs,
      localUpdatedAtIso: localUpdatedAtMs > 0 ? new Date(localUpdatedAtMs).toISOString() : null,
      localSource:
        inPendingQueue && inPendingIds
          ? 'both'
          : inPendingQueue
          ? 'pending_sync'
          : 'pending_ids_only'
    };
  });
}

function notifyPendingSyncChanged(): void {
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('kadi:pending-sync-changed'));
    }
  } catch {
    // ignore
  }
}

export function discardPendingSyncItem(productId: string): ReturnType<typeof getPendingSyncStats> {
  const cleanId = String(productId || '').trim();
  if (cleanId) {
    removePendingSyncItem(cleanId);
    clearSupabasePendingSyncId(cleanId);
    notifyPendingSyncChanged();
  }
  return getPendingSyncStats();
}

export function discardPendingSyncIds(productIds: string[]): ReturnType<typeof getPendingSyncStats> {
  const dropSet = new Set(
    (productIds || []).map((id) => String(id || '').trim()).filter(Boolean)
  );
  if (dropSet.size > 0) {
    savePendingSyncQueue(loadPendingSyncQueue().filter((entry) => !dropSet.has(entry.id)));
    clearSupabasePendingSyncIds(Array.from(dropSet));
    notifyPendingSyncChanged();
  }
  return getPendingSyncStats();
}

export function discardAllPendingSyncItems(): ReturnType<typeof getPendingSyncStats> {
  savePendingSyncQueue([]);
  saveSupabasePendingSyncIds([]);
  notifyPendingSyncChanged();
  return getPendingSyncStats();
}

export async function comparePendingItemsWithSupabaseReadOnly(
  entries: PendingSyncInspectionEntry[]
): Promise<{
  ok: boolean;
  results: Record<string, PendingSyncComparisonResult>;
  error?: string;
}> {
  const out: Record<string, PendingSyncComparisonResult> = {};
  const ids = Array.from(new Set(entries.map((e) => e.id).filter(Boolean)));
  if (ids.length === 0) {
    return { ok: true, results: out };
  }

  const { url, key } = getRawSupabaseReadOnlyConfig();
  if (!url || !key) {
    for (const entry of entries) {
      out[entry.id] = {
        id: entry.id,
        status: 'unknown',
        remoteExists: false,
        remoteDeleted: false,
        remoteUpdatedAtMs: 0,
        remoteUpdatedAtIso: null,
        localUpdatedAtMs: entry.localUpdatedAtMs,
        differences: [],
        error: 'إعدادات Supabase غير متوفرة في التطبيق'
      };
    }
    return { ok: false, results: out, error: 'إعدادات Supabase غير متوفرة في التطبيق' };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, results: out, error: 'أوفلاين: لا يمكن فحص Supabase الآن' };
  }

  try {
    const encodedIds = ids.map((id) => `"${id.replace(/"/g, '')}"`).join(',');
    const selectStr = encodeURIComponent(
      'id,name,price,stock,is_published,image_url,image,deleted,updated_at,updatedAt'
    );
    const endpoint = `${url.replace(/\/+$/, '')}/rest/v1/${SUPABASE_PRODUCTS_TABLE}?select=${selectStr}&id=in.(${encodeURIComponent(encodedIds)})`;

    let res = await fetchWithTimeout(endpoint, {
      method: 'GET',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        Accept: 'application/json'
      }
    });

    if (!res.ok) {
      // Retry with safe core columns if optional columns like updatedAt don't exist
      const fallbackEndpoint = `${url.replace(/\/+$/, '')}/rest/v1/${SUPABASE_PRODUCTS_TABLE}?select=${encodeURIComponent('id,name,price,stock,is_published,image_url,deleted,updated_at')}&id=in.(${encodeURIComponent(encodedIds)})`;
      res = await fetchWithTimeout(fallbackEndpoint, {
        method: 'GET',
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          Accept: 'application/json'
        }
      });
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      const msg = formatSupabaseSyncError(`${res.status} ${errText}`, true);
      return { ok: false, results: out, error: msg };
    }

    const rowsRaw = (await res.json().catch(() => [])) as unknown;
    const rows = Array.isArray(rowsRaw) ? (rowsRaw as Record<string, unknown>[]) : [];
    const byId = new Map<string, Record<string, unknown>>();
    for (const r of rows) {
      const rid = String(r?.id ?? '').trim();
      if (rid) byId.set(rid, r);
    }

    for (const entry of entries) {
      const remRow = byId.get(entry.id);
      if (!remRow) {
        out[entry.id] = {
          id: entry.id,
          status: 'new_local_only',
          remoteExists: false,
          remoteDeleted: false,
          remoteUpdatedAtMs: 0,
          remoteUpdatedAtIso: null,
          localUpdatedAtMs: entry.localUpdatedAtMs,
          differences: ['غير موجود حالياً في Supabase']
        };
        continue;
      }

      const mapped = mapSupabaseRowToProduct(remRow);
      const remTs = parseTimestampMs(remRow.updated_at ?? remRow.updatedAt) || mapped.updatedAt || 0;
      const remDeleted = Boolean(mapped.deleted || normalizeDeletedFlag(remRow.deleted));
      const remProd = mapped.product;
      const remPrice = remProd ? Number(remProd.price) : Number(remRow.price);
      const remStock = remProd ? Number(remProd.stock) : Number(remRow.stock);
      const remPublished =
        remProd !== null
          ? Boolean(remProd.is_published ?? remProd.published)
          : normalizeBoolFlag(remRow.is_published ?? remRow.published);
      const remImageUrl = resolveProductImageUrl(
        remProd?.image_url || remProd?.imageUrl || remProd?.image || (remRow.image_url as string) || (remRow.image as string)
      );
      const remName = String(remProd?.name ?? remRow.name ?? '').trim();

      const differences: string[] = [];
      if (remName && entry.name && remName !== entry.name) differences.push('الاسم');
      if (Number.isFinite(remPrice) && entry.price !== undefined && Math.abs(remPrice - entry.price) > 0.001) {
        differences.push('السعر');
      }
      if (Number.isFinite(remStock) && entry.stock !== undefined && remStock !== entry.stock) {
        differences.push('المخزون');
      }
      if (entry.published !== undefined && Boolean(entry.published) !== Boolean(remPublished)) {
        differences.push('حالة النشر');
      }
      if (
        remImageUrl &&
        entry.imagePreview &&
        isHttpImageUrl(entry.imagePreview) &&
        remImageUrl !== entry.imagePreview
      ) {
        differences.push('الصورة');
      }

      let status: PendingSyncRemoteStatus = 'unknown';
      if (remDeleted) {
        status = entry.localUpdatedAtMs > remTs ? 'newer_local' : 'remote_deleted';
      } else if (remTs > 0 && entry.localUpdatedAtMs > 0) {
        if (Math.abs(entry.localUpdatedAtMs - remTs) <= 1000 && differences.length === 0) {
          status = 'equal';
        } else if (remTs > entry.localUpdatedAtMs) {
          status = 'older_local';
        } else if (entry.localUpdatedAtMs > remTs) {
          status = 'newer_local';
        } else {
          status = differences.length === 0 ? 'equal' : 'unknown';
        }
      } else if (remTs > 0 && entry.localUpdatedAtMs === 0) {
        status = 'older_local';
      } else if (differences.length === 0) {
        status = 'equal';
      }

      out[entry.id] = {
        id: entry.id,
        status,
        remoteExists: true,
        remoteDeleted: remDeleted,
        remoteName: remName || undefined,
        remotePrice: Number.isFinite(remPrice) ? remPrice : undefined,
        remoteStock: Number.isFinite(remStock) ? remStock : undefined,
        remotePublished: remPublished,
        remoteImageUrl: remImageUrl || undefined,
        remoteUpdatedAtMs: remTs,
        remoteUpdatedAtIso: remTs > 0 ? new Date(remTs).toISOString() : null,
        localUpdatedAtMs: entry.localUpdatedAtMs,
        differences
      };
    }

    return { ok: true, results: out };
  } catch (err) {
    const msg = formatSupabaseSyncError(err, true);
    return { ok: false, results: out, error: msg };
  }
}

export type DeletedProductInput = Record<string, DeletedProductSnapshot | number>;

export interface SupabaseSchemaFlavor {
  style: 'snake' | 'camel';
  updatedAtType: 'iso' | 'number';
  disallowedCols: Set<string>;
  detectedCols?: Set<string>;
}

export interface DeletedProductNameEntry {
  id: string;
  name: string;
}

export interface SupabaseSyncResult {
  success: boolean;
  mergedProducts: Product[];
  newlyDeletedIds: string[];
  newlyDeletedItems?: DeletedProductNameEntry[];
  clearedLocalDeletedIds: string[];
  pushedCount: number;
  deletedPushedCount: number;
  pulledCount: number;
  beforeLocalCount?: number;
  afterLocalCount?: number;
  newlyAddedCount?: number;
  updatedCount?: number;
  hiddenDeletedCount?: number;
  skippedStaleCount?: number;
  skippedStaleIds?: string[];
  remoteActiveCount?: number | null;
  syncedAt: string;
  syncMode?: 'full' | 'delta';
  serverMaxUpdatedAt?: string | null;
  error?: string;
}

export function getSupabaseLastSyncedAt(): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(SUPABASE_LAST_SYNCED_AT_KEY);
    if (!raw) return null;
    const ms = Date.parse(raw);
    if (!Number.isFinite(ms) || ms <= 0) return null;
    return new Date(ms).toISOString();
  } catch {
    return null;
  }
}

export function setSupabaseLastSyncedAt(isoTimestamp: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const ms = Date.parse(isoTimestamp);
    if (!Number.isFinite(ms) || ms <= 0) return;
    localStorage.setItem(SUPABASE_LAST_SYNCED_AT_KEY, new Date(ms).toISOString());
  } catch {
    // ignore
  }
}

export function clearSupabaseLastSyncedAt(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(SUPABASE_LAST_SYNCED_AT_KEY);
    localStorage.removeItem(SUPABASE_KNOWN_REMOTE_TOTAL_KEY);
    localStorage.removeItem(SUPABASE_PULL_V145_VERIFIED_KEY);
  } catch {
    // ignore
  }
}

function getKnownRemoteProductTotal(): number {
  try {
    if (typeof localStorage === 'undefined') return 0;
    const raw = localStorage.getItem(SUPABASE_KNOWN_REMOTE_TOTAL_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function setKnownRemoteProductTotal(count: number): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (Number.isFinite(count) && count >= 0) {
      localStorage.setItem(SUPABASE_KNOWN_REMOTE_TOTAL_KEY, String(Math.floor(count)));
    }
  } catch {
    // ignore
  }
}

function hasPullV145Verified(): boolean {
  try {
    if (typeof localStorage === 'undefined') return true;
    return localStorage.getItem(SUPABASE_PULL_V145_VERIFIED_KEY) === '1';
  } catch {
    return true;
  }
}

function markPullV145Verified(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(SUPABASE_PULL_V145_VERIFIED_KEY, '1');
  } catch {
    // ignore
  }
}

const VALID_UNIT_TYPES: ReadonlySet<UnitType> = new Set([
  'piece',
  'kg',
  'gram',
  'liter',
  'box'
]);

export const FORBIDDEN_COLUMNS: ReadonlySet<string> = new Set<string>();

let cachedClient: SupabaseClient | null = null;
let cachedClientSignature = '';
let cachedFlavor: SupabaseSchemaFlavor = {
  style: 'snake',
  updatedAtType: 'iso',
  disallowedCols: new Set<string>()
};

export const EXPECTED_SUPABASE_PROJECT_REF = 'bievmhnziumddtwmmgyz';
const BLOCKED_SUPABASE_PROJECT_RE = /asockx[a-z0-9]*/i;

function getRawSupabaseReadOnlyConfig(): { url: string; key: string } {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const procEnv = typeof process !== 'undefined' && process?.env ? process.env : undefined;
  const rawEnvUrl = String(env?.VITE_SUPABASE_URL || procEnv?.VITE_SUPABASE_URL || '').trim();
  const rawEnvKey = String(env?.VITE_SUPABASE_ANON_KEY || procEnv?.VITE_SUPABASE_ANON_KEY || '').trim();
  const isBlockedProject = BLOCKED_SUPABASE_PROJECT_RE.test(rawEnvUrl);
  return {
    url: rawEnvUrl && /^https?:\/\//i.test(rawEnvUrl) && !isBlockedProject ? rawEnvUrl : '',
    key: isBlockedProject ? '' : rawEnvKey
  };
}

export function getSupabaseConfig(): { url: string; key: string } {
  if (!isSupabaseEnabled()) {
    return { url: '', key: '' };
  }
  return getRawSupabaseReadOnlyConfig();
}

export function isSupabaseConfigured(): boolean {
  if (!isSupabaseEnabled()) return false;
  const { url, key } = getSupabaseConfig();
  return Boolean(url && /^https?:\/\//i.test(url) && key);
}

export function isSupabaseAutoSyncEnabled(): boolean {
  if (!isSupabaseConfigured()) return false;
  try {
    if (typeof localStorage === 'undefined') return true;
    return localStorage.getItem(SUPABASE_AUTO_SYNC_OPT_IN_KEY) !== '0';
  } catch {
    return true;
  }
}

export function setSupabaseAutoSyncEnabled(enabled: boolean): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(SUPABASE_AUTO_SYNC_OPT_IN_KEY, enabled ? '1' : '0');
  } catch {
    // ignore
  }
}

function estimateRequestBodyBytes(body: BodyInit | null | undefined): number {
  if (!body) return 0;
  if (typeof body === 'string') return body.length;
  if (typeof ArrayBuffer !== 'undefined' && body instanceof ArrayBuffer) return body.byteLength;
  if (typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView(body)) return body.byteLength;
  if (typeof Blob !== 'undefined' && body instanceof Blob) return body.size;
  return 0;
}

function recordSupabaseResponseBytesSafely(res: Response, reqBytes: number): void {
  try {
    const contentLen =
      res?.headers && typeof res.headers.get === 'function'
        ? Number(res.headers.get('content-length') || 0)
        : 0;
    if (Number.isFinite(contentLen) && contentLen > 0) {
      recordSupabaseOperationBytes(reqBytes + contentLen);
      return;
    }
    if (res && typeof res.clone === 'function') {
      const cloned = res.clone();
      if (cloned && typeof cloned.arrayBuffer === 'function') {
        cloned
          .arrayBuffer()
          .then((buf) => {
            recordSupabaseOperationBytes(reqBytes + (buf?.byteLength || 0));
          })
          .catch(() => {
            if (reqBytes > 0) recordSupabaseOperationBytes(reqBytes);
          });
        return;
      }
    }
    if (reqBytes > 0) {
      recordSupabaseOperationBytes(reqBytes);
    }
  } catch {
    // never disrupt network call
  }
}

function fetchWithTimeout(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const reqBytes = estimateRequestBodyBytes(init?.body);
  if (typeof AbortController === 'undefined') {
    return fetch(input, init).then((res) => {
      recordSupabaseResponseBytesSafely(res, reqBytes);
      return res;
    });
  }
  const controller = new AbortController();
  const externalSignal = init?.signal;
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', () => controller.abort(), { once: true });
    }
  }
  const timer = setTimeout(() => {
    controller.abort();
  }, SUPABASE_REQUEST_TIMEOUT_MS);

  return fetch(input, { ...init, signal: controller.signal })
    .then((res) => {
      recordSupabaseResponseBytesSafely(res, reqBytes);
      return res;
    })
    .finally(() => {
      clearTimeout(timer);
    });
}

export function getSupabaseClient(): SupabaseClient | null {
  const { url, key } = getSupabaseConfig();
  if (!url || !/^https?:\/\//i.test(url) || !key) return null;
  const sig = `${url}|${key}`;
  if (!cachedClient || cachedClientSignature !== sig) {
    cachedClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false
      },
      global: {
        fetch: fetchWithTimeout
      }
    });
    cachedClientSignature = sig;
  }
  return cachedClient;
}

export function resetSupabaseSyncStateForTests(): void {
  cachedClient = null;
  cachedClientSignature = '';
  cachedFlavor = {
    style: 'snake',
    updatedAtType: 'iso',
    disallowedCols: new Set<string>()
  };
  cachedDisallowedSettingsCols.clear();
}

export function extractMissingColumnFromSupabaseError(msg: string, code = ''): string | null {
  const cleanMsg = String(msg || '');
  const cleanCode = String(code || '').trim();
  const colMatch =
    cleanMsg.match(/Could not find (?:the )?['"]([^'"]+)['"] column/i) ||
    cleanMsg.match(/column ['"]?(?:[a-zA-Z0-9_]+\.)?([a-zA-Z0-9_]+)['"]?\s+of relation\s+[^ ]+\s+does not exist/i) ||
    cleanMsg.match(/column ['"]?[a-zA-Z0-9_]+\.([a-zA-Z0-9_]+)['"]?\s+does not exist/i) ||
    cleanMsg.match(/column ['"]?([a-zA-Z0-9_]+)['"]?\s+does not exist/i);
  if (colMatch?.[1]) {
    return colMatch[1].replace(/["']/g, '').trim();
  }
  if (cleanCode === 'PGRST204' || cleanCode === '42703') {
    const quoted = cleanMsg.match(/['"]([a-zA-Z0-9_]+)['"]/);
    if (quoted?.[1]) return quoted[1].trim();
  }
  return null;
}

export function addDisallowedProductColumn(col: string): void {
  const clean = String(col || '').replace(/["']/g, '').trim();
  if (clean && clean !== 'id' && clean !== 'name') {
    cachedFlavor.disallowedCols.add(clean);
  }
}

export function isPublicStorefrontContext(): boolean {
  if (typeof window === 'undefined' || !window.location) return false;
  try {
    const search = window.location.search || '';
    const params = new URLSearchParams(search);
    if (params.has('catalog') || params.has('website') || params.has('shop')) {
      return true;
    }
    const host = (window.location.hostname || '').toLowerCase();
    if (host.includes('kadi-pos-website')) {
      return true;
    }
  } catch {
    // ignore URL parsing errors
  }
  return false;
}

export function buildProductSelectString(
  includeExtended = true,
  options?: { excludeCost?: boolean }
): string {
  const cols: string[] = [...SUPABASE_PRODUCT_CORE_COLUMNS];
  if (includeExtended) {
    cols.push(...SUPABASE_PRODUCT_EXTENDED_COLUMNS);
  }
  const allowed = cols.filter((c) => {
    if (cachedFlavor.disallowedCols.has(c)) return false;
    if (options?.excludeCost && (c === 'cost' || c === 'cost_price')) return false;
    return true;
  });
  const fallback = options?.excludeCost
    ? 'id,name,price,stock,barcode,image_url,expiry_date'
    : 'id,name,price,cost,stock,barcode,image_url,expiry_date';
  return allowed.length > 0 ? allowed.join(',') : fallback;
}

export function buildPublicProductSelectString(includeExtended = true): string {
  return buildProductSelectString(includeExtended, { excludeCost: true });
}

const cachedDisallowedSettingsCols = new Set<string>();

function buildStoreSettingsSelectString(): string {
  const allowed = SUPABASE_STORE_SETTINGS_COLUMNS.filter((c) => !cachedDisallowedSettingsCols.has(c));
  return allowed.length > 0 ? allowed.join(',') : 'id,store_name,phone,address,cover_image_url,logo_url';
}

// =========================================================================
// 10-Minute LocalStorage Cache & Cloudinary-Only Helpers (Egress Reduction)
// =========================================================================
export function toCloudinaryOnlyImageUrl(src?: string | null): string | null {
  const resolved = resolveCloudinaryImageUrl(src);
  return resolved ? resolved : null;
}

function stripBase64ForCache(
  product: Product,
  options?: { stripCost?: boolean }
): Product {
  const httpMain = toCloudinaryOnlyImageUrl(product.image_url || product.imageUrl || product.image);
  const http2 = toCloudinaryOnlyImageUrl(product.imageProduct || product.image_2);
  const http3 = toCloudinaryOnlyImageUrl(product.imageUsage || product.image_3);
  const clone: Product & { cost?: unknown; cost_price?: unknown } = { ...product };
  if (clone.imageBase64) delete clone.imageBase64;
  if (options?.stripCost) {
    clone.costPrice = 0;
    delete clone.cost;
    delete clone.cost_price;
  }
  if (httpMain) {
    clone.image = httpMain;
    clone.imageUrl = httpMain;
    clone.image_url = httpMain;
  } else if (typeof clone.image === 'string' && clone.image.startsWith('data:image/')) {
    clone.image = '';
  }
  if (http2) {
    clone.imageProduct = http2;
    clone.image_2 = http2;
  } else {
    if (typeof clone.imageProduct === 'string' && clone.imageProduct.startsWith('data:image/')) clone.imageProduct = '';
    if (typeof clone.image_2 === 'string' && clone.image_2.startsWith('data:image/')) clone.image_2 = '';
  }
  if (http3) {
    clone.imageUsage = http3;
    clone.image_3 = http3;
  } else {
    if (typeof clone.imageUsage === 'string' && clone.imageUsage.startsWith('data:image/')) clone.imageUsage = '';
    if (typeof clone.image_3 === 'string' && clone.image_3.startsWith('data:image/')) clone.image_3 = '';
  }
  return clone;
}

interface SupabaseProductsCacheEntry {
  fetchedAt: number;
  products: Product[];
  complete?: boolean;
  hasMore?: boolean;
}

export function isSupabaseProductsCacheExpired(
  cacheKey = SUPABASE_PRODUCTS_CACHE_KEY,
  ttlMs = SUPABASE_PRODUCTS_CACHE_TTL_MS
): boolean {
  try {
    if (typeof localStorage === 'undefined') return true;
    if (localStorage.getItem(SUPABASE_PRODUCTS_DIRTY_KEY) === '1') return true;
    const raw = localStorage.getItem(cacheKey);
    if (!raw) return true;
    const parsed = JSON.parse(raw) as Partial<SupabaseProductsCacheEntry> | null;
    if (!parsed || !Array.isArray(parsed.products) || typeof parsed.fetchedAt !== 'number') {
      return true;
    }
    return Date.now() - parsed.fetchedAt >= ttlMs;
  } catch {
    return true;
  }
}

export function getCachedSupabaseProducts(
  cacheKey = SUPABASE_PRODUCTS_CACHE_KEY,
  options?: { allowExpired?: boolean; ttlMs?: number }
): { products: Product[]; fetchedAt: number; complete: boolean; hasMore: boolean } | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const isDirty = localStorage.getItem(SUPABASE_PRODUCTS_DIRTY_KEY) === '1';
    if (isDirty && !options?.allowExpired) return null;
    const raw = localStorage.getItem(cacheKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SupabaseProductsCacheEntry> | null;
    if (!parsed || !Array.isArray(parsed.products) || typeof parsed.fetchedAt !== 'number') {
      return null;
    }
    const ttlMs = options?.ttlMs ?? SUPABASE_PRODUCTS_CACHE_TTL_MS;
    if (!options?.allowExpired && Date.now() - parsed.fetchedAt >= ttlMs) {
      return null;
    }
    return {
      products: parsed.products,
      fetchedAt: parsed.fetchedAt,
      complete: Boolean(parsed.complete ?? true),
      hasMore: Boolean(parsed.hasMore)
    };
  } catch {
    return null;
  }
}

export function saveCachedSupabaseProducts(
  products: Product[],
  cacheKey = SUPABASE_PRODUCTS_CACHE_KEY,
  meta?: { complete?: boolean; hasMore?: boolean }
): void {
  const fetchedAt = Date.now();
  const stripCost = cacheKey === SUPABASE_PUBLISHED_CACHE_KEY;
  try {
    if (typeof localStorage !== 'undefined') {
      const payload: SupabaseProductsCacheEntry = {
        fetchedAt,
        products: products.map((p) => stripBase64ForCache(p, { stripCost })),
        complete: meta?.complete ?? true,
        hasMore: Boolean(meta?.hasMore)
      };
      localStorage.setItem(cacheKey, JSON.stringify(payload));
      localStorage.removeItem(SUPABASE_PRODUCTS_DIRTY_KEY);
    }
  } catch {
    // ignore storage quota errors
  }
  void setProductsDBMeta(`supabase_cache_meta_${cacheKey}`, {
    fetchedAt,
    count: products.length,
    complete: meta?.complete ?? true,
    hasMore: Boolean(meta?.hasMore)
  });
}

export async function getCachedSupabaseProductsWithIDBFallback(
  cacheKey = SUPABASE_PRODUCTS_CACHE_KEY,
  options?: { allowExpired?: boolean; ttlMs?: number }
): Promise<{ products: Product[]; fetchedAt: number; complete: boolean; hasMore: boolean } | null> {
  const lsHit = getCachedSupabaseProducts(cacheKey, options);
  if (lsHit && lsHit.products.length > 0) return lsHit;
  const idbProducts = await loadAllProductsFromProductsDB().catch(() => null);
  if (idbProducts && idbProducts.length > 0) {
    return {
      products: idbProducts,
      fetchedAt: Date.now(),
      complete: true,
      hasMore: false
    };
  }
  return lsHit;
}

export function upsertCachedSupabaseProduct(product: Product): void {
  if (!product?.id) return;
  for (const cacheKey of [SUPABASE_PRODUCTS_CACHE_KEY, SUPABASE_PUBLISHED_CACHE_KEY]) {
    try {
      if (typeof localStorage === 'undefined') return;
      const raw = localStorage.getItem(cacheKey);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as Partial<SupabaseProductsCacheEntry> | null;
      if (!parsed || !Array.isArray(parsed.products)) continue;
      const isPubCache = cacheKey === SUPABASE_PUBLISHED_CACHE_KEY;
      const cleanProd = stripBase64ForCache(product, { stripCost: isPubCache });
      const isPub = Boolean(cleanProd.is_published ?? cleanProd.published);
      const nextList = parsed.products.filter((p) => p?.id !== cleanProd.id);
      if (!isPubCache || isPub) {
        nextList.push(cleanProd);
      }
      localStorage.setItem(
        cacheKey,
        JSON.stringify({
          fetchedAt: parsed.fetchedAt ?? Date.now(),
          products: nextList,
          complete: parsed.complete ?? true,
          hasMore: Boolean(parsed.hasMore)
        })
      );
    } catch {
      // ignore
    }
  }
}

export function removeCachedSupabaseProductIds(ids: string[]): void {
  const dropSet = new Set(ids.map((id) => String(id || '').trim()).filter(Boolean));
  if (dropSet.size === 0) return;
  for (const cacheKey of [SUPABASE_PRODUCTS_CACHE_KEY, SUPABASE_PUBLISHED_CACHE_KEY]) {
    try {
      if (typeof localStorage === 'undefined') return;
      const raw = localStorage.getItem(cacheKey);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as Partial<SupabaseProductsCacheEntry> | null;
      if (!parsed || !Array.isArray(parsed.products)) continue;
      localStorage.setItem(
        cacheKey,
        JSON.stringify({
          fetchedAt: parsed.fetchedAt ?? Date.now(),
          products: parsed.products.filter((p) => !dropSet.has(p?.id)),
          complete: parsed.complete ?? true,
          hasMore: Boolean(parsed.hasMore)
        })
      );
    } catch {
      // ignore
    }
  }
}

export function invalidateSupabaseProductsCache(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(SUPABASE_PRODUCTS_DIRTY_KEY, '1');
    localStorage.removeItem(SUPABASE_BESTSELLERS_CACHE_KEY);
  } catch {
    // ignore
  }
}

function getCachedStoreSettings(): SupabaseStoreSettings | undefined {
  try {
    if (typeof localStorage === 'undefined') return undefined;
    const raw = localStorage.getItem(SUPABASE_SETTINGS_CACHE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { fetchedAt?: number; settings?: SupabaseStoreSettings } | null;
    if (!parsed || typeof parsed.fetchedAt !== 'number') return undefined;
    if (Date.now() - parsed.fetchedAt >= SUPABASE_PRODUCTS_CACHE_TTL_MS) return undefined;
    return parsed.settings;
  } catch {
    return undefined;
  }
}

function saveCachedStoreSettings(settings?: SupabaseStoreSettings): void {
  try {
    if (typeof localStorage === 'undefined' || !settings) return;
    localStorage.setItem(
      SUPABASE_SETTINGS_CACHE_KEY,
      JSON.stringify({ fetchedAt: Date.now(), settings })
    );
  } catch {
    // ignore
  }
}

// =========================================================================
// Offline-First Pending Product Sync Queue (`localStorage`)
// =========================================================================
export function loadSupabasePendingSyncIds(): string[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(SUPABASE_PENDING_SYNC_IDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? Array.from(new Set(parsed.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)))
      : [];
  } catch {
    return [];
  }
}

function saveSupabasePendingSyncIds(ids: string[]): string[] {
  const clean = Array.from(
    new Set(ids.filter((id): id is string => typeof id === 'string' && id.trim().length > 0))
  );
  try {
    if (typeof localStorage !== 'undefined') {
      if (clean.length === 0) {
        localStorage.removeItem(SUPABASE_PENDING_SYNC_IDS_KEY);
      } else {
        localStorage.setItem(SUPABASE_PENDING_SYNC_IDS_KEY, JSON.stringify(clean));
      }
    }
  } catch {
    // ignore storage quota errors
  }
  return clean;
}

export function enqueueSupabasePendingSyncId(productId: string): string[] {
  const cleanId = String(productId || '').trim();
  if (!cleanId) return loadSupabasePendingSyncIds();
  const prev = loadSupabasePendingSyncIds();
  if (prev.includes(cleanId)) return prev;
  return saveSupabasePendingSyncIds([...prev, cleanId]);
}

export function enqueueSupabasePendingSyncIds(productIds: string[]): string[] {
  const prev = loadSupabasePendingSyncIds();
  return saveSupabasePendingSyncIds([...prev, ...productIds]);
}

export function clearSupabasePendingSyncId(productId: string): string[] {
  const cleanId = String(productId || '').trim();
  const prev = loadSupabasePendingSyncIds();
  return saveSupabasePendingSyncIds(prev.filter((id) => id !== cleanId));
}

export function clearSupabasePendingSyncIds(productIds: string[]): string[] {
  const dropSet = new Set(productIds.map((id) => String(id || '').trim()).filter(Boolean));
  const prev = loadSupabasePendingSyncIds();
  return saveSupabasePendingSyncIds(prev.filter((id) => !dropSet.has(id)));
}

export interface PendingProductSyncItem {
  id: string;
  canonicalId?: string;
  syncVersion?: number;
  changedFields?: string[];
  name: string;
  barcode: string;
  price: number;
  cost: number;
  stock: number;
  category: string;
  category_name?: string;
  category_name_fr?: string;
  category_name_en?: string;
  unit: UnitType;
  image_url: string | null;
  image_2?: string | null;
  image_3?: string | null;
  additional_images?: string[];
  sold_count?: number;
  is_bestseller?: boolean;
  is_published?: boolean;
  published?: boolean;
  imageChanged: boolean;
  previousImageUrl?: string;
  expiry_date: string | null;
  updated_at: string;
  queuedAt: number;
  patch?: Partial<Product>;
}

export function mergePendingSupabaseItems(
  prev: PendingProductSyncItem,
  incoming: PendingProductSyncItem
): PendingProductSyncItem {
  const prevMs = parseTimestampMs(prev.updated_at) || prev.queuedAt || 0;
  const incMs = parseTimestampMs(incoming.updated_at) || incoming.queuedAt || 0;
  const winnerSide = resolveProductConflictWinner(
    { updatedAt: incMs, syncVersion: incoming.syncVersion },
    { updatedAt: prevMs, syncVersion: prev.syncVersion }
  );
  const newer = winnerSide === 'b' ? prev : incoming;
  const older = winnerSide === 'b' ? incoming : prev;

  const prevChanged = Array.isArray(prev.changedFields) ? prev.changedFields : [];
  const incChanged = Array.isArray(incoming.changedFields) ? incoming.changedFields : [];
  const hasFull =
    (prevChanged.length === 0 && !prev.patch) || (incChanged.length === 0 && !incoming.patch);
  const mergedChangedFields = hasFull
    ? []
    : Array.from(new Set([...prevChanged, ...incChanged].filter(Boolean)));

  const mergedSyncVersion = Math.max(
    resolveProductSyncVersion({ syncVersion: prev.syncVersion }),
    resolveProductSyncVersion({ syncVersion: incoming.syncVersion })
  );

  const mergedPatch: Partial<Product> | undefined =
    older.patch || newer.patch
      ? {
          ...(older.patch || {}),
          ...(newer.patch || {})
        }
      : undefined;

  return {
    ...older,
    ...newer,
    id: newer.id,
    canonicalId: newer.canonicalId || older.canonicalId || newer.id,
    syncVersion: mergedSyncVersion,
    changedFields: mergedChangedFields,
    imageChanged: Boolean(prev.imageChanged || incoming.imageChanged),
    previousImageUrl: incoming.previousImageUrl ?? prev.previousImageUrl,
    queuedAt: Math.min(Number(prev.queuedAt) || Date.now(), Number(incoming.queuedAt) || Date.now()),
    ...(mergedPatch ? { patch: mergedPatch } : {})
  };
}

export function loadPendingSyncQueue(): PendingProductSyncItem[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(PENDING_SYNC_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PendingProductSyncItem =>
        Boolean(item && typeof item === 'object' && typeof item.id === 'string' && item.id.trim().length > 0)
    );
  } catch {
    return [];
  }
}

export function savePendingSyncQueue(items: PendingProductSyncItem[]): PendingProductSyncItem[] {
  const dedupedMap = new Map<string, PendingProductSyncItem>();
  for (const item of items) {
    if (!item || typeof item.id !== 'string' || !item.id.trim()) continue;
    const cleanId = item.id.trim();
    const existing = dedupedMap.get(cleanId);
    if (!existing) {
      dedupedMap.set(cleanId, { ...item, id: cleanId });
    } else {
      dedupedMap.set(cleanId, mergePendingSupabaseItems(existing, { ...item, id: cleanId }));
    }
  }
  const clean = Array.from(dedupedMap.values());
  try {
    if (typeof localStorage !== 'undefined') {
      if (clean.length === 0) {
        localStorage.removeItem(PENDING_SYNC_STORAGE_KEY);
      } else {
        localStorage.setItem(PENDING_SYNC_STORAGE_KEY, JSON.stringify(clean));
      }
    }
  } catch {
    // ignore storage quota errors
  }
  return clean;
}

export function enqueuePendingSyncItem(item: PendingProductSyncItem): PendingProductSyncItem[] {
  const cleanId = String(item?.id || '').trim();
  if (!cleanId) return loadPendingSyncQueue();
  const prev = loadPendingSyncQueue();
  const existingIdx = prev.findIndex((entry) => entry.id === cleanId);
  const incoming = { ...item, id: cleanId };
  let nextList: PendingProductSyncItem[];
  if (existingIdx >= 0) {
    nextList = [...prev];
    nextList[existingIdx] = mergePendingSupabaseItems(prev[existingIdx], incoming);
  } else {
    nextList = [...prev, incoming];
  }
  const next = savePendingSyncQueue(nextList);
  enqueueSupabasePendingSyncId(cleanId);
  return next;
}

export function removePendingSyncItem(productId: string): PendingProductSyncItem[] {
  const cleanId = String(productId || '').trim();
  if (!cleanId) return loadPendingSyncQueue();
  const next = savePendingSyncQueue(
    loadPendingSyncQueue().filter((entry) => entry.id !== cleanId)
  );
  clearSupabasePendingSyncId(cleanId);
  return next;
}

export function hasPendingSyncItem(productId: string): boolean {
  const cleanId = String(productId || '').trim();
  if (!cleanId) return false;
  return loadPendingSyncQueue().some((entry) => entry.id === cleanId);
}

function isInlineBase64Image(src?: string | null): boolean {
  return typeof src === 'string' && src.trim().startsWith('data:image/');
}

function isHttpImageUrl(src?: string | null): boolean {
  return typeof src === 'string' && /^https?:\/\//i.test(src.trim());
}

function parseTimestampMs(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw >= 1_000_000_000 && raw < 10_000_000_000
      ? Math.round(raw * 1000)
      : Math.round(raw);
  }
  if (typeof raw === 'string' && raw.trim()) {
    const trimmed = raw.trim();
    if (/^\d+$/.test(trimmed)) {
      const n = Number(trimmed);
      if (Number.isFinite(n)) {
        return n >= 1_000_000_000 && n < 10_000_000_000 ? n * 1000 : n;
      }
    }
    const parsed = Date.parse(trimmed);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function normalizeBoolFlag(val: unknown): boolean {
  if (val === true || val === 1) return true;
  if (typeof val === 'string') {
    const lower = val.trim().toLowerCase();
    return lower === 'true' || lower === '1' || lower === 't' || lower === 'yes';
  }
  return false;
}

function normalizeDeletedFlag(val: unknown): boolean {
  return normalizeBoolFlag(val);
}

function normalizeUnitType(val: unknown): UnitType {
  if (typeof val === 'string' && VALID_UNIT_TYPES.has(val as UnitType)) {
    return val as UnitType;
  }
  return 'piece';
}

export function mapSupabaseRowToProduct(
  rawRow: Record<string, unknown>,
  options?: { excludeCost?: boolean }
): {
  product: Product | null;
  deleted: boolean;
  updatedAt: number;
} {
  if (!rawRow || typeof rawRow !== 'object') {
    return { product: null, deleted: false, updatedAt: 0 };
  }

  const id = String(rawRow.id ?? '').trim();
  if (!id || id === '__store_metadata__') {
    return { product: null, deleted: false, updatedAt: 0 };
  }

  const deleted = normalizeDeletedFlag(rawRow.deleted);
  const updatedAt =
    parseTimestampMs(rawRow.updated_at ?? rawRow.updatedAt ?? rawRow.created_at ?? rawRow.createdAt) || 0;

  const name = String(rawRow.name ?? '').trim();
  if (!name || deleted) {
    return { product: null, deleted, updatedAt };
  }

  const price = Number.isFinite(Number(rawRow.price)) ? Number(rawRow.price) : 0;
  const rawCost = rawRow.cost ?? rawRow.cost_price ?? rawRow.costPrice;
  const costPrice = options?.excludeCost
    ? 0
    : rawCost !== undefined && rawCost !== null && Number.isFinite(Number(rawCost))
    ? Math.max(0, Number(rawCost))
    : 0;
  const stock =
    rawRow.stock != null && Number.isFinite(Number(rawRow.stock))
      ? Number(rawRow.stock)
      : 99;
  const barcode = typeof rawRow.barcode === 'string' ? rawRow.barcode.trim() : '';
  const rawCategory = [rawRow.category_id, rawRow.categoryId, rawRow.category].find(
    (v) => typeof v === 'string' && v.trim().length > 0
  );
  const categoryId = rawCategory ? String(rawCategory).trim() : 'general';
  const rawCategoryName = [rawRow.category_name, rawRow.categoryName].find(
    (v) => typeof v === 'string' && v.trim().length > 0 && !isCategoryIdPlaceholder(v, categoryId)
  );
  const categoryName = rawCategoryName ? String(rawCategoryName).trim() : undefined;
  const rawCategoryNameFr = [
    rawRow.category_name_fr,
    rawRow.categoryNameFr,
    rawRow.category_name_en,
    rawRow.categoryNameEn
  ].find(
    (v) => typeof v === 'string' && v.trim().length > 0 && !isCategoryIdPlaceholder(v, categoryId)
  );
  const categoryNameFr = rawCategoryNameFr ? String(rawCategoryNameFr).trim() : undefined;
  const rawCategoryNameEn = [
    rawRow.category_name_en,
    rawRow.categoryNameEn,
    rawCategoryNameFr
  ].find(
    (v) => typeof v === 'string' && v.trim().length > 0 && !isCategoryIdPlaceholder(v, categoryId)
  );
  const categoryNameEn = rawCategoryNameEn ? String(rawCategoryNameEn).trim() : undefined;
  const unitType = normalizeUnitType(rawRow.unit_type ?? rawRow.unitType ?? rawRow.unit);

  const hasIsPublished = rawRow.is_published !== undefined && rawRow.is_published !== null;
  const hasPublished = rawRow.published !== undefined && rawRow.published !== null;
  const isPublished = hasIsPublished
    ? normalizeBoolFlag(rawRow.is_published)
    : hasPublished
    ? normalizeBoolFlag(rawRow.published)
    : false;

  const rawSoldCount = rawRow.sold_count ?? rawRow.soldCount;
  const soldCount =
    rawSoldCount !== undefined && rawSoldCount !== null && Number.isFinite(Number(rawSoldCount))
      ? Math.max(0, Math.floor(Number(rawSoldCount)))
      : 0;
  const hasIsBestseller = rawRow.is_bestseller !== undefined && rawRow.is_bestseller !== null;
  const hasIsBestsellerCamel = rawRow.isBestseller !== undefined && rawRow.isBestseller !== null;
  const isBestseller = hasIsBestseller
    ? normalizeBoolFlag(rawRow.is_bestseller)
    : hasIsBestsellerCamel
    ? normalizeBoolFlag(rawRow.isBestseller)
    : false;

  const rawExpiry = rawRow.expiry_date ?? rawRow.expiryDate;
  const expiryDate = typeof rawExpiry === 'string' ? rawExpiry.trim() : undefined;

  const explicitHttpUrl = [rawRow.image_url, rawRow.image]
    .find((v) => typeof v === 'string' && /^https?:\/\//i.test(v.trim()))
    ?.toString()
    .trim();
  const rawImage = resolveProductImageUrl(
    explicitHttpUrl ||
      (typeof rawRow.image_url === 'string'
        ? rawRow.image_url
        : typeof rawRow.image === 'string'
        ? rawRow.image
        : undefined)
  );

  const rawImage2 = resolveProductImageUrl(
    [rawRow.image_2, rawRow.imageProduct, rawRow.image_product, rawRow.image2].find(
      (v) => typeof v === 'string' && v.trim().length > 0
    ) as string | undefined
  );
  const rawImage3 = resolveProductImageUrl(
    [rawRow.image_3, rawRow.imageUsage, rawRow.image_usage, rawRow.image3].find(
      (v) => typeof v === 'string' && v.trim().length > 0
    ) as string | undefined
  );

  const rawCanonical = rawRow.canonical_id ?? rawRow.canonicalId;
  const canonicalId = typeof rawCanonical === 'string' && rawCanonical.trim() ? rawCanonical.trim() : undefined;
  const rawSyncVer = rawRow.sync_version ?? rawRow.syncVersion;
  const parsedSyncVer =
    rawSyncVer !== undefined && rawSyncVer !== null && Number.isFinite(Number(rawSyncVer))
      ? Math.max(1, Math.floor(Number(rawSyncVer)))
      : undefined;

  const product: Product = {
    id,
    ...(canonicalId ? { canonicalId, canonical_id: canonicalId } : {}),
    ...(parsedSyncVer !== undefined ? { syncVersion: parsedSyncVer, sync_version: parsedSyncVer } : {}),
    name,
    nameEn: name,
    sku: '',
    barcode,
    categoryId,
    ...(categoryName ? { categoryName } : {}),
    ...(categoryNameFr ? { categoryNameFr } : {}),
    ...(categoryNameEn ? { categoryNameEn } : {}),
    price,
    costPrice,
    stock,
    lowStockThreshold: 5,
    unitType,
    published: isPublished,
    is_published: isPublished,
    soldCount,
    sold_count: soldCount,
    isBestseller,
    is_bestseller: isBestseller,
    ...(expiryDate !== undefined ? { expiryDate, expiry_date: expiryDate } : {}),
    ...(rawImage ? { image: rawImage, imageUrl: rawImage, image_url: rawImage } : {}),
    ...(rawImage2 ? { imageProduct: rawImage2, image_2: rawImage2 } : {}),
    ...(rawImage3 ? { imageUsage: rawImage3, image_3: rawImage3 } : {}),
    updatedAt
  };

  return { product, deleted, updatedAt };
}

export function mapProductToSupabaseRow(
  product: Partial<Product> & { id: string },
  _options?: {
    deleted?: boolean;
    updatedAtMs?: number;
    flavor?: Partial<SupabaseSchemaFlavor>;
  }
): Record<string, unknown> {
  const disallowed = _options?.flavor?.disallowedCols ?? cachedFlavor.disallowedCols;
  const rawUpdatedAtMs = _options?.updatedAtMs ?? Number(product.updatedAt);
  const updatedAtMs = Number.isFinite(rawUpdatedAtMs) && rawUpdatedAtMs > 0 ? rawUpdatedAtMs : Date.now();

  const rawResolvedImage =
    product.image_url ||
    product.imageUrl ||
    product.image ||
    product.imageBase64 ||
    null;
  // Strictly Cloudinary / HTTPS URL only — never send Base64 blobs to Supabase
  const resolvedImage = toCloudinaryOnlyImageUrl(rawResolvedImage);

  if (product.id === '__store_metadata__') {
    const metaRow: Record<string, unknown> = {
      id: '__store_metadata__',
      name: product.name || 'Kadi POS'
    };
    if (resolvedImage) {
      if (!disallowed.has('image_url')) metaRow.image_url = resolvedImage;
      if (!disallowed.has('image')) metaRow.image = resolvedImage;
    }
    const productMeta = product as ProductWithStoreMeta;
    const metaAddr = productMeta.storeAddress || productMeta.store_address;
    if (metaAddr && !disallowed.has('store_address')) {
      metaRow.store_address = String(metaAddr).trim();
    }
    if (!disallowed.has('currency')) {
      metaRow.currency = productMeta.currency || 'MAD';
    }
    const outMeta: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(metaRow)) {
      if (disallowed.has(k)) continue;
      outMeta[k] = v;
    }
    return outMeta;
  }

  const cleanResolvedImage =
    resolvedImage && /^https?:\/\//i.test(resolvedImage) && !isForbiddenSlotImageUrl(resolvedImage)
      ? resolvedImage
      : null;
  const hasValidCloudImage = Boolean(cleanResolvedImage);
  const isPublished = hasValidCloudImage && Boolean(product.is_published ?? product.published ?? false);

  const row: Record<string, unknown> = {
    id: String(product.id || '').trim(),
    name: String(product.name || product.id || '').trim(),
    price: Number.isFinite(Number(product.price)) ? Number(product.price) : 0
  };

  if (!disallowed.has('cost') && product.costPrice !== undefined && Number.isFinite(Number(product.costPrice))) {
    row.cost = Math.max(0, Number(product.costPrice));
  }

  // Visibility flag for the website (`is_published = true / false`)
  if (!disallowed.has('is_published')) {
    row.is_published = isPublished;
  }

  const hasSoldCountField =
    product.sold_count !== undefined || product.soldCount !== undefined;
  if (!disallowed.has('sold_count') && hasSoldCountField) {
    row.sold_count = getProductSoldCount(product);
  }
  const hasBestsellerField =
    product.is_bestseller !== undefined || product.isBestseller !== undefined;
  if (!disallowed.has('is_bestseller') && hasBestsellerField) {
    row.is_bestseller = isProductManualBestseller(product);
  }

  // Keep image_url and image synchronized (Cloudinary HTTPS URLs only; never Base64 or slot_)
  if (!disallowed.has('image_url')) {
    row.image_url = cleanResolvedImage;
  }
  if (!disallowed.has('image')) {
    row.image = cleanResolvedImage;
  }
  const resolvedImage2 = toCloudinaryOnlyImageUrl(
    resolveProductImageUrl(product.imageProduct ?? product.image_2)
  );
  const resolvedImage3 = toCloudinaryOnlyImageUrl(
    resolveProductImageUrl(product.imageUsage ?? product.image_3)
  );
  if (!disallowed.has('image_2')) {
    row.image_2 = resolvedImage2;
  }
  if (!disallowed.has('image_3')) {
    row.image_3 = resolvedImage3;
  }

  if (!disallowed.has('barcode')) {
    row.barcode = typeof product.barcode === 'string' ? product.barcode.trim() : '';
  }

  if (!disallowed.has('stock') && product.stock !== undefined && Number.isFinite(Number(product.stock))) {
    row.stock = Math.max(0, Number(product.stock));
  }

  if (!disallowed.has('category_id') && product.categoryId) {
    row.category_id = product.categoryId;
  }
  if (!disallowed.has('category') && product.categoryId) {
    row.category = product.categoryId;
  }
  const extraCatInput = product as Partial<Product> & {
    category_name?: string;
    category_name_fr?: string;
    category_name_en?: string;
  };
  const resolvedCatNames = resolveCategoryNames({
    categoryId: product.categoryId,
    explicitName: product.categoryName ?? extraCatInput.category_name,
    explicitNameFr: product.categoryNameFr ?? extraCatInput.category_name_fr,
    explicitNameEn: product.categoryNameEn ?? extraCatInput.category_name_en
  });
  const hasExplicitArCat =
    typeof (product.categoryName ?? extraCatInput.category_name) === 'string' &&
    !isCategoryIdPlaceholder(product.categoryName ?? extraCatInput.category_name, product.categoryId);
  const shouldWriteCatNames =
    Boolean(resolvedCatNames.categoryName) &&
    (hasExplicitArCat || resolvedCatNames.categoryName !== 'أخرى');
  if (shouldWriteCatNames) {
    if (!disallowed.has('category_name')) {
      row.category_name = resolvedCatNames.categoryName;
    }
    if (!disallowed.has('category_name_fr')) {
      row.category_name_fr = resolvedCatNames.categoryNameFr;
    }
    if (!disallowed.has('category_name_en')) {
      row.category_name_en = resolvedCatNames.categoryNameEn;
    }
  }

  if (!disallowed.has('unit_type') && product.unitType) {
    row.unit_type = product.unitType;
  }
  if (!disallowed.has('unit') && product.unitType) {
    row.unit = product.unitType;
  }

  const resolvedExpiry = (product.expiryDate ?? product.expiry_date ?? '').trim();
  if (!disallowed.has('expiry_date') && (product.expiryDate !== undefined || product.expiry_date !== undefined)) {
    row.expiry_date = resolvedExpiry || null;
  }

  const productMeta = product as ProductWithStoreMeta;

  if (!disallowed.has('currency')) {
    row.currency = productMeta.currency || 'MAD';
  }

  if (!disallowed.has('updated_at')) {
    row.updated_at =
      cachedFlavor.updatedAtType === 'number'
        ? updatedAtMs
        : new Date(updatedAtMs).toISOString();
  }

  if (_options?.deleted !== undefined && !disallowed.has('deleted')) {
    row.deleted = Boolean(_options.deleted);
  }

  const storeAddr = productMeta.storeAddress || productMeta.store_address;
  if (storeAddr && !disallowed.has('store_address')) {
    row.store_address = String(storeAddr).trim();
  }

  const canonicalId = (product.canonicalId || product.canonical_id || '').trim();
  if (canonicalId && !disallowed.has('canonical_id')) {
    row.canonical_id = canonicalId;
  }
  const hasExplicitSyncVer = product.syncVersion !== undefined || product.sync_version !== undefined;
  if (hasExplicitSyncVer && !disallowed.has('sync_version')) {
    row.sync_version = resolveProductSyncVersion(product);
  }

  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (disallowed.has(k)) continue;
    out[k] = v;
  }
  return out;
}

export function detectSchemaFlavorFromRows(rows: Record<string, unknown>[]): void {
  if (!Array.isArray(rows) || rows.length === 0) return;
  const sample = rows[0];
  const keys = Object.keys(sample);
  if (keys.length === 0) return;

  const hasCamel =
    keys.includes('costPrice') ||
    keys.includes('categoryId') ||
    keys.includes('updatedAt') ||
    keys.includes('unitType');
  cachedFlavor.style = hasCamel ? 'camel' : 'snake';

  const rawUpdatedAt = sample.updated_at ?? sample.updatedAt;
  if (typeof rawUpdatedAt === 'number' || (typeof rawUpdatedAt === 'string' && /^\d+$/.test(rawUpdatedAt))) {
    cachedFlavor.updatedAtType = 'number';
  } else if (typeof rawUpdatedAt === 'string') {
    cachedFlavor.updatedAtType = 'iso';
  }

  cachedFlavor.detectedCols = new Set(keys);
}

/**
 * Pure two-way merge between local IndexedDB (`kadi_db`) products + deletion tombstones
 * and Supabase `kadi_products` rows.
 */
export function mergeLocalAndSupabaseProducts(params: {
  localProducts: Product[];
  remoteRows: Record<string, unknown>[];
  localDeletedMap?: DeletedProductInput;
  isDelta?: boolean;
  deltaCutoffMs?: number;
}): {
  mergedProducts: Product[];
  productsToPush: Product[];
  deletedToPush: DeletedProductSnapshot[];
  newlyDeletedIds: string[];
  newlyDeletedItems: DeletedProductNameEntry[];
  newlyAddedIds: string[];
  updatedIds: string[];
  clearedLocalDeletedIds: string[];
} {
  const localMap = new Map<string, Product>();
  for (const prod of params.localProducts) {
    if (prod && typeof prod === 'object' && prod.id && !isSyntheticOrDemoProduct(prod)) {
      localMap.set(prod.id, prod);
    }
  }

  const localDeleted = new Map<string, DeletedProductSnapshot>();
  if (params.localDeletedMap) {
    for (const [id, entry] of Object.entries(params.localDeletedMap)) {
      if (!id) continue;
      if (typeof entry === 'number') {
        if (entry > 0) localDeleted.set(id, { id, deletedAt: entry });
      } else if (entry && typeof entry === 'object' && entry.deletedAt > 0) {
        localDeleted.set(id, { ...entry, id });
      }
    }
  }

  const remoteActive = new Map<string, Product>();
  const remoteDeleted = new Map<string, number>();
  const remoteDeletedNames = new Map<string, string>();
  const legacyDemoToDelete = new Map<string, DeletedProductSnapshot>();

  for (const raw of params.remoteRows) {
    const parsed = mapSupabaseRowToProduct(raw);
    const id = String(raw?.id ?? parsed.product?.id ?? '').trim();
    if (!id) continue;
    const rawName = String(raw?.name ?? parsed.product?.name ?? '').trim();

    if (
      (parsed.product && isSyntheticOrDemoProduct(parsed.product)) ||
      (!parsed.product && !parsed.deleted)
    ) {
      if (!parsed.deleted) {
        legacyDemoToDelete.set(id, {
          id,
          deletedAt: Date.now(),
          name: parsed.product?.name || rawName || id,
          barcode: parsed.product?.barcode
        });
      }
      remoteActive.delete(id);
      remoteDeleted.set(id, Date.now());
      if (rawName) remoteDeletedNames.set(id, rawName);
      continue;
    }

    if (parsed.deleted) {
      const prevDelTs = remoteDeleted.get(id) ?? 0;
      if (parsed.updatedAt >= prevDelTs) {
        remoteDeleted.set(id, parsed.updatedAt || Date.now());
      }
      if (rawName) remoteDeletedNames.set(id, rawName);
      remoteActive.delete(id);
    } else if (parsed.product) {
      const existing = remoteActive.get(id);
      if (!existing || (parsed.product.updatedAt || 0) >= (existing.updatedAt || 0)) {
        remoteActive.set(id, parsed.product);
      }
      remoteDeleted.delete(id);
    }
  }

  const allIds = new Set<string>([
    ...localMap.keys(),
    ...localDeleted.keys(),
    ...remoteActive.keys(),
    ...remoteDeleted.keys()
  ]);

  const mergedProducts: Product[] = [];
  const productsToPush: Product[] = [];
  const deletedToPush: DeletedProductSnapshot[] = Array.from(legacyDemoToDelete.values());
  const newlyDeletedIds: string[] = Array.from(legacyDemoToDelete.keys());
  const newlyDeletedItems: DeletedProductNameEntry[] = Array.from(legacyDemoToDelete.values()).map((d) => ({
    id: d.id,
    name: d.name || d.id
  }));
  const newlyAddedIds: string[] = [];
  const updatedIds: string[] = [];
  const clearedLocalDeletedIds: string[] = [];

  for (const id of allIds) {
    if (legacyDemoToDelete.has(id)) {
      continue;
    }

    const localProd = localMap.get(id);
    const localDel = localDeleted.get(id);
    const remProd = remoteActive.get(id);
    const remDelTs = remoteDeleted.get(id);

    const localProdTs = localProd ? Number(localProd.updatedAt) || 0 : -1;
    const localDelTs = localDel ? Number(localDel.deletedAt) || 0 : -1;
    const remProdTs = remProd ? Number(remProd.updatedAt) || 0 : -1;
    const remDelVal = remDelTs !== undefined ? remDelTs : -1;

    // 1. Check remote soft delete (`deleted = true`)
    if (remDelVal >= 0 && remDelVal >= localProdTs && remDelVal >= remProdTs) {
      const deletedName = localProd?.name || localDel?.name || remoteDeletedNames.get(id) || id;
      if (localProd) {
        newlyDeletedIds.push(id);
      }
      newlyDeletedItems.push({ id, name: deletedName });
      continue;
    }

    // 2. Check local delete tombstone
    if (localDel && localDelTs >= localProdTs) {
      if (remProd && remProdTs > 0 && remProdTs > localDelTs && !isSyntheticOrDemoProduct(remProd)) {
        // Remote edit happened strictly after local delete -> resurrect
        clearedLocalDeletedIds.push(id);
      } else {
        // Keep deleted; push delete to Supabase if the row still exists remotely
        if (remProd) {
          deletedToPush.push(localDel);
        }
        continue;
      }
    }

    // 3. Merge active local and/or remote product
    if (localProd && !remProd) {
      const normalizedLocal: Product = {
        ...localProd,
        published: Boolean(localProd.is_published ?? localProd.published ?? false),
        is_published: Boolean(localProd.is_published ?? localProd.published ?? false)
      };
      mergedProducts.push(normalizedLocal);
      // In Delta Sync mode, a local product absent from the delta response is NOT missing remotely;
      // only push it if it was modified since the delta cutoff (with 5-min overlap).
      if (!params.isDelta || (typeof params.deltaCutoffMs === 'number' && localProdTs >= params.deltaCutoffMs)) {
        productsToPush.push(normalizedLocal);
      }
      continue;
    }

    if (!localProd && remProd) {
      newlyAddedIds.push(id);
      mergedProducts.push({ ...remProd, syncStatus: 'synced' });
      continue;
    }

    if (localProd && remProd) {
      const conflictWinner = resolveProductConflictWinner(localProd, remProd);
      const remoteWon = conflictWinner === 'b';
      const winner = conflictWinner === 'b' ? remProd : localProd;
      const winnerIsPublished = Boolean(winner.is_published ?? winner.published ?? false);
      const remIsPublished = Boolean(remProd.is_published ?? remProd.published ?? false);
      const mergedSoldCount = Math.max(
        getProductSoldCount(localProd),
        getProductSoldCount(remProd)
      );
      const remSoldCount = getProductSoldCount(remProd);
      const winnerIsBestseller = isProductManualBestseller(winner);
      const remIsBestseller = isProductManualBestseller(remProd);

      const resolvedRemImgUrl = resolveProductImageUrl(remProd.image_url || remProd.imageUrl || remProd.image);
      const resolvedLocalImgUrl = resolveProductImageUrl(localProd.image_url || localProd.imageUrl || localProd.image);
      const resolvedWinnerImgUrl = resolveProductImageUrl(winner.image_url || winner.imageUrl || winner.image);

      const mergedHttpImg =
        (isHttpImageUrl(resolvedLocalImgUrl) ? resolvedLocalImgUrl : undefined) ||
        (isHttpImageUrl(resolvedWinnerImgUrl) ? resolvedWinnerImgUrl : undefined) ||
        (isHttpImageUrl(resolvedRemImgUrl) ? resolvedRemImgUrl : undefined);

      const mergedInlineImg =
        (isInlineBase64Image(localProd.image) ? localProd.image : undefined) ||
        (isInlineBase64Image(winner.image) ? winner.image : undefined) ||
        (isInlineBase64Image(remProd.image) ? remProd.image : undefined);

      // Absolute image preservation: local/existing image wins if present, preventing remote null/empty overwrite
      const mergedImg =
        resolvedLocalImgUrl ||
        resolvedWinnerImgUrl ||
        resolvedRemImgUrl ||
        mergedHttpImg ||
        mergedInlineImg ||
        resolveProductImageUrl(localProd.image) ||
        resolveProductImageUrl(winner.image) ||
        resolveProductImageUrl(remProd.image);

      const winnerImg2 = resolveProductImageUrl(winner.imageProduct ?? winner.image_2);
      const localImg2 = resolveProductImageUrl(localProd.imageProduct ?? localProd.image_2);
      const remImg2 = resolveProductImageUrl(remProd.imageProduct ?? remProd.image_2);
      const mergedImg2 = localImg2 || winnerImg2 || remImg2;

      const winnerImg3 = resolveProductImageUrl(winner.imageUsage ?? winner.image_3);
      const localImg3 = resolveProductImageUrl(localProd.imageUsage ?? localProd.image_3);
      const remImg3 = resolveProductImageUrl(remProd.imageUsage ?? remProd.image_3);
      const mergedImg3 = localImg3 || winnerImg3 || remImg3;

      const normalizeExtras = (arr?: string[]) =>
        Array.isArray(arr)
          ? arr.map((u) => resolveProductImageUrl(u)).filter(Boolean)
          : [];
      const localExtras = normalizeExtras(localProd.additionalImages);
      const remExtras = normalizeExtras(remProd.additionalImages);
      const winnerExtras = normalizeExtras(winner.additionalImages);
      const mergedExtras = Array.from(new Set([...localExtras, ...winnerExtras, ...remExtras]));

      const mergedCatName = remoteWon
        ? (!isCategoryIdPlaceholder(remProd.categoryName, remProd.categoryId) ? remProd.categoryName : undefined) ||
          (!isCategoryIdPlaceholder(localProd.categoryName, localProd.categoryId) ? localProd.categoryName : undefined)
        : (!isCategoryIdPlaceholder(winner.categoryName, winner.categoryId) ? winner.categoryName : undefined) ||
          (!isCategoryIdPlaceholder(localProd.categoryName, localProd.categoryId) ? localProd.categoryName : undefined) ||
          (!isCategoryIdPlaceholder(remProd.categoryName, remProd.categoryId) ? remProd.categoryName : undefined);
      const mergedCatFr = remoteWon
        ? (!isCategoryIdPlaceholder(remProd.categoryNameFr, remProd.categoryId) ? remProd.categoryNameFr : undefined) ||
          (!isCategoryIdPlaceholder(localProd.categoryNameFr, localProd.categoryId) ? localProd.categoryNameFr : undefined)
        : (!isCategoryIdPlaceholder(winner.categoryNameFr, winner.categoryId) ? winner.categoryNameFr : undefined) ||
          (!isCategoryIdPlaceholder(localProd.categoryNameFr, localProd.categoryId) ? localProd.categoryNameFr : undefined) ||
          (!isCategoryIdPlaceholder(remProd.categoryNameFr, remProd.categoryId) ? remProd.categoryNameFr : undefined);
      const mergedCatEn = remoteWon
        ? (!isCategoryIdPlaceholder(remProd.categoryNameEn, remProd.categoryId) ? remProd.categoryNameEn : undefined) ||
          (!isCategoryIdPlaceholder(localProd.categoryNameEn, localProd.categoryId) ? localProd.categoryNameEn : undefined) ||
          mergedCatFr
        : (!isCategoryIdPlaceholder(winner.categoryNameEn, winner.categoryId) ? winner.categoryNameEn : undefined) ||
          (!isCategoryIdPlaceholder(localProd.categoryNameEn, localProd.categoryId) ? localProd.categoryNameEn : undefined) ||
          (!isCategoryIdPlaceholder(remProd.categoryNameEn, remProd.categoryId) ? remProd.categoryNameEn : undefined) ||
          mergedCatFr;

      const preservedLocalImagePath = localProd.localImagePath || winner.localImagePath;
      const preservedPublishSlot =
        winner.publishSlot ?? localProd.publishSlot ?? remProd.publishSlot;
      const filledMissingLocalImage = !localProd.image && Boolean(mergedImg);

      if (remoteWon || filledMissingLocalImage) {
        updatedIds.push(id);
      }

      const mergedItem: Product = {
        ...winner,
        ...(preservedLocalImagePath ? { localImagePath: preservedLocalImagePath } : {}),
        ...(preservedPublishSlot !== undefined ? { publishSlot: preservedPublishSlot } : {}),
        ...(mergedCatName ? { categoryName: mergedCatName } : {}),
        ...(mergedCatFr ? { categoryNameFr: mergedCatFr } : {}),
        ...(mergedCatEn ? { categoryNameEn: mergedCatEn } : {}),
        ...(mergedImg ? { image: mergedImg } : {}),
        ...(mergedHttpImg
          ? { imageUrl: mergedHttpImg, image_url: mergedHttpImg }
          : isHttpImageUrl(mergedImg)
          ? { imageUrl: mergedImg, image_url: mergedImg }
          : {}),
        ...(mergedImg2 ? { imageProduct: mergedImg2, image_2: mergedImg2 } : {}),
        ...(mergedImg3 ? { imageUsage: mergedImg3, image_3: mergedImg3 } : {}),
        ...(mergedExtras.length > 0 ? { additionalImages: mergedExtras } : {}),
        published: winnerIsPublished,
        is_published: winnerIsPublished,
        soldCount: mergedSoldCount,
        sold_count: mergedSoldCount,
        isBestseller: winnerIsBestseller,
        is_bestseller: winnerIsBestseller
      };
      mergedProducts.push(mergedItem);

      const extrasDiffer =
        mergedExtras.join('|') !== remExtras.join('|') && mergedExtras.length > 0;
      const remoteNeedsImageUpgrade =
        (Boolean(mergedImg) &&
          isHttpImageUrl(mergedImg) &&
          remProd.image !== mergedImg) ||
        (Boolean(mergedImg2) && isHttpImageUrl(mergedImg2) && remImg2 !== mergedImg2) ||
        (Boolean(mergedImg3) && isHttpImageUrl(mergedImg3) && remImg3 !== mergedImg3) ||
        extrasDiffer;
      const remoteNeedsCategoryUpgrade =
        (Boolean(mergedCatName) && remProd.categoryName !== mergedCatName) ||
        (Boolean(mergedCatFr) && remProd.categoryNameFr !== mergedCatFr);
      const remoteNeedsPublishFlag = winnerIsPublished !== remIsPublished;
      const remoteNeedsBestsellerSync =
        mergedSoldCount !== remSoldCount || winnerIsBestseller !== remIsBestseller;
      if (
        !remoteWon &&
        (localProdTs > remProdTs ||
          remoteNeedsImageUpgrade ||
          remoteNeedsCategoryUpgrade ||
          remoteNeedsPublishFlag ||
          remoteNeedsBestsellerSync)
      ) {
        productsToPush.push(mergedItem);
      }
    }
  }

  return {
    mergedProducts,
    productsToPush,
    deletedToPush,
    newlyDeletedIds,
    newlyDeletedItems,
    newlyAddedIds,
    updatedIds,
    clearedLocalDeletedIds
  };
}

/**
 * Compresses local product images to <= 300x300 JPEG Base64 (< 100KB) while keeping Cloudinary HTTPS URLs intact.
 */
export async function ensureProductsHaveCompressedBase64Images(
  products: Product[]
): Promise<{ products: Product[]; changed: boolean }> {
  if (typeof document === 'undefined') {
    return { products, changed: false };
  }
  let changed = false;
  const next: Product[] = [];

  for (const prod of products) {
    if (!prod || !prod.image) {
      next.push(prod);
      continue;
    }
    const raw = prod.image.trim();
    if (isHttpImageUrl(raw)) {
      next.push(prod);
      continue;
    }
    if (
      raw.startsWith('data:image/jpeg') &&
      estimateDataUrlBytes(raw) <= MAX_PRODUCT_IMAGE_BYTES
    ) {
      next.push(prod);
      continue;
    }

    try {
      let compressed: string | null | undefined = null;
      if (raw.startsWith('data:image/')) {
        compressed = await compressProductImageForDB(raw);
      } else if (raw.startsWith('/')) {
        if (typeof navigator === 'undefined' || navigator.onLine !== false) {
          compressed = await fetchAndCompressImageToDataUrl(
            raw,
            MAX_PRODUCT_IMAGE_DIM,
            MAX_PRODUCT_IMAGE_BYTES
          );
        }
      }
      if (compressed && compressed.startsWith('data:image/') && compressed !== raw) {
        changed = true;
        next.push({ ...prod, image: compressed });
      } else {
        next.push(prod);
      }
    } catch {
      next.push(prod);
    }
  }

  return { products: changed ? next : products, changed };
}

async function resolveCloudinarySecondarySlot(
  product: Product,
  rawVal: string | undefined,
  slotSuffix: string
): Promise<string | undefined> {
  const clean = resolveProductImageUrl(rawVal);
  if (!clean) return undefined;
  if (isHttpImageUrl(clean)) return clean;
  if (!isInlineBase64Image(clean)) return undefined;

  const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
  if (isOnline && getCloudinaryEnvStatus().isReady) {
    try {
      const uploaded = await uploadProductImageToCloudinary({
        fileOrDataUrl: clean,
        barcode: product.barcode,
        productId: product.id,
        slotSuffix
      });
      if (uploaded?.image_url) {
        return uploaded.image_url;
      }
    } catch {
      // Fall back to compressed image
    }
  }
  // Never return/save inline Base64 for Supabase remote fields (Cloudinary URLs only)
  return undefined;
}

async function resolveCloudinaryImageForProduct(product: Product): Promise<Product> {
  const rawExtras = Array.isArray(product.additionalImages)
    ? product.additionalImages.filter((u): u is string => typeof u === 'string' && Boolean(u.trim()))
    : [];
  const [resolvedSlot2, resolvedSlot3, resolvedExtrasRaw] = await Promise.all([
    resolveCloudinarySecondarySlot(product, product.imageProduct ?? product.image_2, 'img_2'),
    resolveCloudinarySecondarySlot(product, product.imageUsage ?? product.image_3, 'img_3'),
    Promise.all(
      rawExtras.map((extraUrl, idx) =>
        resolveCloudinarySecondarySlot(product, extraUrl, `extra_${idx + 4}`)
      )
    )
  ]);
  const preservedExtras = rawExtras
    .map((extraUrl, idx) => resolvedExtrasRaw[idx] || extraUrl)
    .filter((u): u is string => typeof u === 'string' && Boolean(u.trim()));
  const secondaryPatch: Partial<Product> = {
    ...(resolvedSlot2 && isHttpImageUrl(resolvedSlot2) ? { imageProduct: resolvedSlot2, image_2: resolvedSlot2 } : {}),
    ...(resolvedSlot3 && isHttpImageUrl(resolvedSlot3) ? { imageUsage: resolvedSlot3, image_3: resolvedSlot3 } : {}),
    ...(Array.isArray(product.additionalImages) ? { additionalImages: preservedExtras } : {})
  };

  const existingHttp = [product.image_url, product.imageUrl, product.image]
    .find((u) => isHttpImageUrl(u))
    ?.trim();
  if (existingHttp) {
    return {
      ...product,
      ...secondaryPatch,
      image: existingHttp,
      imageUrl: existingHttp,
      image_url: existingHttp
    };
  }

  let rawLocal = (product.image || product.imageBase64 || '').trim();
  if (!isInlineBase64Image(rawLocal) && product.localImagePath) {
    const fromFs = await loadLocalImageDataUrlFromDirectoryData(product.localImagePath);
    if (fromFs && isInlineBase64Image(fromFs)) {
      rawLocal = fromFs.trim();
    }
  }
  if (!isInlineBase64Image(rawLocal)) {
    return { ...product, ...secondaryPatch };
  }

  const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
  if (isOnline && getCloudinaryEnvStatus().isReady) {
    try {
      const targetPublicId = sanitizeCloudinaryPublicId(product.barcode, product.id, 'img_1');
      const uploaded = await uploadProductImageToCloudinary({
        fileOrDataUrl: rawLocal,
        barcode: product.barcode,
        productId: product.id,
        slotSuffix: 'img_1',
        exactPublicId: targetPublicId,
        overwrite: true,
        invalidate: true
      });
      if (uploaded?.image_url && !isForbiddenSlotImageUrl(uploaded.image_url)) {
        return {
          ...product,
          ...secondaryPatch,
          image: uploaded.image_url,
          imageUrl: uploaded.image_url,
          image_url: uploaded.image_url
        };
      }
    } catch {
      // Fall back below without pushing Base64 to Supabase
    }
  }

  // Keep Cloudinary URLs only for Supabase sync; never push Base64 to Supabase
  return { ...product, ...secondaryPatch };
}

async function adaptiveUpsertChunk(
  client: SupabaseClient,
  records: Array<{ product: Partial<Product> & { id: string }; deleted: boolean; updatedAtMs: number }>
): Promise<{ ok: boolean; error?: string }> {
  if (records.length === 0) return { ok: true };

  for (let attempt = 0; attempt < 16; attempt++) {
    const rows = records.map((rec) =>
      mapProductToSupabaseRow(rec.product, {
        deleted: rec.deleted,
        updatedAtMs: rec.updatedAtMs
      })
    );

    try {
      const { error } = await client
        .from(SUPABASE_PRODUCTS_TABLE)
        .upsert(rows, { onConflict: 'id' });

      if (!error) {
        return { ok: true };
      }

      const msg = error.message || '';
      const code = error.code || '';

      // Unknown column in kadi_products -> strip it from future upserts and retry
      const missingCol = extractMissingColumnFromSupabaseError(msg, code);
      if (missingCol) {
        addDisallowedProductColumn(missingCol);
        continue;
      }

      // `updated_at` column type mismatch (bigint vs timestamptz) -> switch format & retry
      if (
        code === '22P02' ||
        code === '22007' ||
        /invalid input syntax for type (bigint|integer|timestamp)/i.test(msg)
      ) {
        cachedFlavor.updatedAtType =
          cachedFlavor.updatedAtType === 'iso' ? 'number' : 'iso';
        continue;
      }

      return { ok: false, error: formatSupabaseSyncError(msg || code, true) };
    } catch (err) {
      return { ok: false, error: formatSupabaseSyncError(err, true) };
    }
  }

  return { ok: false, error: 'تعذر مطابقة أعمدة الجدول kadi_products في Supabase' };
}

export function formatSupabaseSyncError(raw: unknown, isAr = true): string {
  const msg =
    typeof raw === 'string'
      ? raw
      : raw && typeof raw === 'object' && 'message' in raw
      ? String((raw as { message: unknown }).message)
      : String(raw || '');
  const lower = msg.toLowerCase();

  if (lower.includes('pgrst205') || lower.includes('could not find the table')) {
    return isAr
      ? 'الجدول kadi_products غير موجود بعد أو لم يتم تفعيله في Supabase Schema Cache.'
      : 'Table public.kadi_products was not found in Supabase schema cache.';
  }
  if (lower.includes('row-level security') || lower.includes('permission denied') || lower.includes('42501')) {
    return isAr
      ? 'صلاحيات RLS على الجدول kadi_products تمنع التعديل حالياً. يرجى تفعيل سياسة الوصول المناسبة في Supabase.'
      : 'Supabase RLS policy blocks access to kadi_products.';
  }
  if (
    lower.includes('failed to fetch') ||
    lower.includes('network') ||
    lower.includes('offline') ||
    lower.includes('abort') ||
    lower.includes('timed out') ||
    lower.includes('timeout')
  ) {
    return isAr
      ? 'الاتصال ضعيف أو منقطع — التغييرات محفوظة بأمان محلياً في kadi_db وستُرفع تلقائياً عند توفر الإنترنت.'
      : 'Offline or weak network — all changes saved locally in kadi_db and queued for Supabase sync.';
  }
  return msg || (isAr ? 'خطأ غير متوقع أثناء المزامنة مع Supabase' : 'Supabase sync error');
}

export interface SupabaseProductImageRow {
  id?: string;
  product_id: string;
  image_url: string;
  sort_order: number;
  position?: number;
  slot?: string | null;
  created_at?: string;
  updated_at?: string;
}

type ProductImagesSchemaMode = 'full' | 'position' | 'minimal';
let cachedProductImagesSchemaMode: ProductImagesSchemaMode | null = null;

function isMissingColumnErrorText(errText: string): boolean {
  return /42703|PGRST204|does not exist|schema cache/i.test(errText);
}

export function resetProductImagesSchemaModeCache(): void {
  cachedProductImagesSchemaMode = null;
}

/**
 * Builds ordered rows for `public.kadi_product_images` containing ALL additional product images
 * (slot 2, slot 3, and any 4th+ images), never duplicating the primary `image_url`.
 */
export function buildProductImageRowsForSupabase(
  product: Partial<Product> & { id: string }
): SupabaseProductImageRow[] {
  const cleanId = String(product?.id || '').trim();
  if (!cleanId) return [];
  const records = getProductAdditionalImageRecords(product);
  return records
    .map((rec): SupabaseProductImageRow | null => {
      const safeUrl = toCloudinaryOnlyImageUrl(rec.image_url);
      if (!safeUrl) return null;
      return {
        product_id: cleanId,
        image_url: safeUrl,
        sort_order: rec.sort_order,
        slot: rec.slot
      };
    })
    .filter((r): r is SupabaseProductImageRow => r !== null);
}

/**
 * Attaches rows fetched from `public.kadi_product_images` onto matching products.
 * Preserves existing `image_2`/`image_3` columns on the product when no rows exist in the child table.
 */
export function applyRemoteProductImagesToProducts(
  products: Product[],
  imageRows: SupabaseProductImageRow[]
): Product[] {
  if (!Array.isArray(products) || products.length === 0) return products;
  if (!Array.isArray(imageRows) || imageRows.length === 0) return products;

  const byProduct = new Map<string, SupabaseProductImageRow[]>();
  for (const row of imageRows) {
    const pid = String(row?.product_id || '').trim();
    const imgUrl = resolveProductImageUrl(row?.image_url);
    if (!pid || !imgUrl) continue;
    const list = byProduct.get(pid);
    const normalized: SupabaseProductImageRow = {
      ...row,
      product_id: pid,
      image_url: imgUrl,
      sort_order: Number.isFinite(Number(row.sort_order)) ? Number(row.sort_order) : 0
    };
    if (list) list.push(normalized);
    else byProduct.set(pid, [normalized]);
  }

  return products.map((prod) => {
    const rows = byProduct.get(prod.id);
    if (!rows || rows.length === 0) return prod;

    const sorted = [...rows].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    let slot2 = resolveProductImageUrl(prod.imageProduct ?? prod.image_2) || '';
    let slot3 = resolveProductImageUrl(prod.imageUsage ?? prod.image_3) || '';
    const extras: string[] = [];

    for (const row of sorted) {
      const url = row.image_url;
      if (row.slot === 'product' || row.slot === 'slot_2') {
        slot2 = url;
      } else if (row.slot === 'usage' || row.slot === 'slot_3') {
        slot3 = url;
      } else if (row.slot === 'extra') {
        if (!extras.includes(url)) extras.push(url);
      } else if (!slot2) {
        slot2 = url;
      } else if (!slot3 && url !== slot2) {
        slot3 = url;
      } else if (url !== slot2 && url !== slot3 && !extras.includes(url)) {
        extras.push(url);
      }
    }

    const existingExtras = Array.isArray(prod.additionalImages)
      ? prod.additionalImages.map((u) => resolveProductImageUrl(u)).filter(Boolean)
      : [];

    return {
      ...prod,
      ...(slot2 ? { imageProduct: slot2, image_2: slot2 } : {}),
      ...(slot3 ? { imageUsage: slot3, image_3: slot3 } : {}),
      ...(extras.length > 0
        ? { additionalImages: extras }
        : existingExtras.length > 0
        ? { additionalImages: existingExtras }
        : {})
    };
  });
}

/**
 * Fetches additional product images from Supabase `kadi_product_images`.
 * Returns an empty array safely if the table has not been created yet (`PGRST205` / `404`).
 */
export async function fetchProductImagesFromSupabase(
  productIds?: string[]
): Promise<SupabaseProductImageRow[]> {
  const { url, key } = getSupabaseConfig();
  if (!url || !key) return [];
  if (productIds && productIds.length === 0) return [];

  const baseUrl = url.replace(/\/+$/, '');
  const cleanIds = productIds
    ? Array.from(new Set(productIds.map((id) => String(id || '').trim()).filter(Boolean)))
    : null;

  const tryModes: ProductImagesSchemaMode[] = cachedProductImagesSchemaMode
    ? [cachedProductImagesSchemaMode]
    : ['full', 'position', 'minimal'];

  const chunks: Array<string[] | null> =
    cleanIds && cleanIds.length > 0
      ? (() => {
          const out: string[][] = [];
          for (let i = 0; i < cleanIds.length; i += SUPABASE_IMAGE_FETCH_CHUNK_SIZE) {
            out.push(cleanIds.slice(i, i + SUPABASE_IMAGE_FETCH_CHUNK_SIZE));
          }
          return out;
        })()
      : [null];

  const headers: Record<string, string> = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    Pragma: 'no-cache'
  };

  const results: SupabaseProductImageRow[] = [];

  for (const chunkIds of chunks) {
    const filterSuffix =
      chunkIds && chunkIds.length > 0
        ? `&product_id=in.(${encodeURIComponent(chunkIds.map((id) => `"${id.replace(/"/g, '')}"`).join(','))})`
        : '';

    let chunkFetched = false;
    for (const mode of tryModes) {
      const query =
        mode === 'full'
          ? `select=product_id,image_url,sort_order,slot&order=sort_order.asc${filterSuffix}`
          : mode === 'position'
          ? `select=product_id,image_url,position,created_at&order=position.asc,created_at.asc${filterSuffix}`
          : `select=product_id,image_url,created_at&order=created_at.asc${filterSuffix}`;

      try {
        const endpoint = `${baseUrl}/rest/v1/${SUPABASE_PRODUCT_IMAGES_TABLE}?${query}`;
        const res = await fetchWithTimeout(endpoint, {
          method: 'GET',
          headers,
          cache: 'no-store'
        });
        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          if (isMissingColumnErrorText(errText) && mode !== 'minimal') {
            continue;
          }
          break;
        }
        const data = await res.json().catch(() => []);
        if (!Array.isArray(data)) break;
        cachedProductImagesSchemaMode = mode;
        const mapped = (data as Array<Record<string, unknown>>)
          .filter((r) => r && typeof r.product_id === 'string' && typeof r.image_url === 'string')
          .map((r, idx) => {
            const rawOrder = r.sort_order ?? r.position;
            const numericOrder = Number(rawOrder);
            return {
              product_id: String(r.product_id),
              image_url: String(r.image_url),
              sort_order: Number.isFinite(numericOrder) ? numericOrder : idx + 1,
              ...(typeof r.position === 'number' ? { position: r.position } : {}),
              ...(typeof r.slot === 'string' ? { slot: r.slot } : {}),
              ...(typeof r.created_at === 'string' ? { created_at: r.created_at } : {})
            };
          });
        results.push(...mapped);
        chunkFetched = true;
        break;
      } catch {
        break;
      }
    }
    if (!chunkFetched && chunks.length === 1) {
      return results;
    }
  }
  return results;
}

export interface SupabaseCategoryRow {
  id: string;
  name: string;
  name_fr?: string | null;
  name_en?: string | null;
  color?: string | null;
  image_url?: string | null;
  updated_at?: string | null;
}

/**
 * Fetches categories (including image_url, color, AR/FR names) from Supabase `kadi_categories`.
 * Returns an empty array safely if the table has not been created yet or offline.
 */
let inFlightCategoriesFetch: Promise<SupabaseCategoryRow[]> | null = null;

function getCachedSupabaseCategories(): SupabaseCategoryRow[] | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(SUPABASE_CATEGORIES_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { fetchedAt?: number; rows?: SupabaseCategoryRow[] } | null;
    if (!parsed || !Array.isArray(parsed.rows) || typeof parsed.fetchedAt !== 'number') return null;
    if (Date.now() - parsed.fetchedAt >= SUPABASE_PRODUCTS_CACHE_TTL_MS) return null;
    return parsed.rows;
  } catch {
    return null;
  }
}

function saveCachedSupabaseCategories(rows: SupabaseCategoryRow[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(
      SUPABASE_CATEGORIES_CACHE_KEY,
      JSON.stringify({ fetchedAt: Date.now(), rows })
    );
  } catch {
    // ignore quota errors
  }
}

export async function fetchCategoriesFromSupabase(options?: {
  forceRefresh?: boolean;
}): Promise<SupabaseCategoryRow[]> {
  if (!options?.forceRefresh) {
    const cached = getCachedSupabaseCategories();
    if (cached) return cached;
    if (inFlightCategoriesFetch) return inFlightCategoriesFetch;
  }

  const { url, key } = getSupabaseConfig();
  if (!url || !key) return [];
  const baseUrl = url.replace(/\/+$/, '');
  const run = async (): Promise<SupabaseCategoryRow[]> => {
    try {
      const endpoint = `${baseUrl}/rest/v1/${SUPABASE_CATEGORIES_TABLE}?select=id,name,name_fr,name_en,color,image_url,updated_at`;
      const res = await fetchWithTimeout(endpoint, {
        method: 'GET',
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          ...(options?.forceRefresh
            ? { 'Cache-Control': 'no-cache, no-store, must-revalidate', Pragma: 'no-cache' }
            : {})
        },
        ...(options?.forceRefresh ? { cache: 'no-store' as RequestCache } : {})
      });
      if (!res.ok) return [];
      const data = await res.json().catch(() => []);
      if (!Array.isArray(data)) return [];
      const rows = (data as SupabaseCategoryRow[]).filter(
        (r) => r && typeof r.id === 'string' && r.id.trim().length > 0 && typeof r.name === 'string'
      );
      saveCachedSupabaseCategories(rows);
      return rows;
    } catch {
      return [];
    } finally {
      if (inFlightCategoriesFetch === promise) {
        inFlightCategoriesFetch = null;
      }
    }
  };
  const promise = run();
  if (!options?.forceRefresh) {
    inFlightCategoriesFetch = promise;
  }
  return promise;
}

async function resolveCloudinaryCategoryImage(
  categoryId: string,
  rawImage?: string
): Promise<string | null> {
  const clean = resolveProductImageUrl(rawImage);
  if (!clean) return null;
  if (isHttpImageUrl(clean)) return clean;
  if (!isInlineBase64Image(clean)) return null;

  const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
  if (isOnline && getCloudinaryEnvStatus().isReady) {
    try {
      const uploaded = await uploadProductImageToCloudinary({
        fileOrDataUrl: clean,
        barcode: '',
        productId: categoryId,
        slotSuffix: 'category_thumb'
      });
      if (uploaded?.image_url) {
        return uploaded.image_url;
      }
    } catch {
      // Fall back to compact data URL below
    }
  }
  // Never store inline Base64 inside Supabase `kadi_categories`
  return null;
}

/**
 * Upserts a category (including its photo uploaded to Cloudinary when available)
 * into Supabase `kadi_categories`. Safe no-op if the table does not exist yet.
 */
export async function pushCategoryToSupabase(
  category: Category
): Promise<{ synced: boolean; imageUrl?: string | null; error?: string }> {
  const cleanId = String(category?.id || '').trim();
  const cleanName = String(category?.name || '').trim();
  if (!cleanId || cleanId === 'cat-all' || !cleanName) {
    return { synced: false, error: 'Invalid category' };
  }

  const { url, key } = getSupabaseConfig();
  if (!url || !key) {
    return { synced: false, error: 'Supabase not configured' };
  }

  const baseUrl = url.replace(/\/+$/, '');
  try {
    const resolvedImg = await resolveCloudinaryCategoryImage(cleanId, category.image);
    const body = {
      id: cleanId,
      name: cleanName,
      name_fr: (category.nameFr || category.nameEn || '').trim() || null,
      name_en: (category.nameEn || category.nameFr || '').trim() || null,
      color: (category.color || '').trim() || null,
      image_url: resolvedImg,
      updated_at: new Date().toISOString()
    };

    const res = await fetch(`${baseUrl}/rest/v1/${SUPABASE_CATEGORIES_TABLE}?on_conflict=id`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
        'Cache-Control': 'no-cache, no-store, must-revalidate'
      },
      body: JSON.stringify(body),
      cache: 'no-store'
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      if (/PGRST205|404|Could not find the table/i.test(errText) || res.status === 404) {
        console.warn(
          '[kadi_categories] Table not found in Supabase. Run supabase/migrations/017_kadi_categories.sql in Supabase SQL Editor.'
        );
      }
      return { synced: false, error: errText || `HTTP ${res.status}` };
    }
    return { synced: true, imageUrl: resolvedImg };
  } catch (err) {
    return { synced: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Syncs multiple categories (including their uploaded photos) to Supabase `kadi_categories`.
 */
export async function pushAllCategoriesToSupabase(
  categories: Category[]
): Promise<{ syncedCount: number; updatedCategories: Category[] }> {
  const valid = (categories || []).filter(
    (c) => c && c.id && c.id !== 'cat-all' && String(c.name || '').trim().length > 0
  );
  if (valid.length === 0) return { syncedCount: 0, updatedCategories: categories || [] };

  let syncedCount = 0;
  const updatedById = new Map<string, string>();
  const CHUNK = 5;
  for (let i = 0; i < valid.length; i += CHUNK) {
    const batch = valid.slice(i, i + CHUNK);
    const results = await Promise.allSettled(
      batch.map(async (cat) => {
        const res = await pushCategoryToSupabase(cat);
        return { id: cat.id, res };
      })
    );
    for (const item of results) {
      if (item.status === 'fulfilled' && item.value.res.synced) {
        syncedCount += 1;
        if (item.value.res.imageUrl) {
          updatedById.set(item.value.id, item.value.res.imageUrl);
        }
      }
    }
  }

  const updatedCategories = (categories || []).map((c) => {
    const nextImg = updatedById.get(c.id);
    return nextImg && nextImg !== c.image ? { ...c, image: nextImg } : c;
  });
  return { syncedCount, updatedCategories };
}

/**
 * Deletes a category row from Supabase `kadi_categories`. Safe no-op if missing.
 */
export async function deleteCategoryFromSupabase(
  categoryId: string
): Promise<{ synced: boolean; error?: string }> {
  const cleanId = String(categoryId || '').trim();
  if (!cleanId || cleanId === 'cat-all') return { synced: false };

  const { url, key } = getSupabaseConfig();
  if (!url || !key) return { synced: false };

  const baseUrl = url.replace(/\/+$/, '');
  try {
    const res = await fetch(
      `${baseUrl}/rest/v1/${SUPABASE_CATEGORIES_TABLE}?id=eq.${encodeURIComponent(cleanId)}`,
      {
        method: 'DELETE',
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          Prefer: 'return=minimal',
          'Cache-Control': 'no-cache, no-store, must-revalidate'
        },
        cache: 'no-store'
      }
    );
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return { synced: false, error: errText || `HTTP ${res.status}` };
    }
    return { synced: true };
  } catch (err) {
    return { synced: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Replaces all additional images for `productId` in Supabase `kadi_product_images`:
 * deletes existing rows for `product_id`, then inserts the current ordered list (0+ rows).
 * Removing an image in the app deletes its row from Supabase; editing replaces it cleanly.
 */
export async function syncProductAdditionalImagesToSupabase(
  productId: string,
  product: Partial<Product> & { id: string }
): Promise<{ synced: boolean; count: number; error?: string }> {
  const cleanId = String(productId || product?.id || '').trim();
  if (!cleanId) return { synced: false, count: 0, error: 'Invalid product_id' };

  const { url, key } = getSupabaseConfig();
  if (!url || !key) {
    return { synced: false, count: 0, error: 'إعدادات Supabase غير مكتملة' };
  }

  const baseUrl = url.replace(/\/+$/, '');
  const desiredRows = buildProductImageRowsForSupabase({ ...product, id: cleanId });
  const headers: Record<string, string> = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    'Cache-Control': 'no-cache, no-store, must-revalidate'
  };

  try {
    // 1. Delete all previous additional image rows for this product_id
    const delRes = await fetch(
      `${baseUrl}/rest/v1/${SUPABASE_PRODUCT_IMAGES_TABLE}?product_id=eq.${encodeURIComponent(cleanId)}`,
      {
        method: 'DELETE',
        headers: { ...headers, Prefer: 'return=minimal' },
        cache: 'no-store'
      }
    );

    if (!delRes.ok) {
      const errText = await delRes.text().catch(() => '');
      return {
        synced: false,
        count: 0,
        error: formatSupabaseSyncError(errText || `HTTP ${delRes.status}`, true)
      };
    }

    // 2. Insert current additional images (if any remain)
    if (desiredRows.length === 0) {
      return { synced: true, count: 0 };
    }

    const nowIso = new Date().toISOString();
    const tryModes: ProductImagesSchemaMode[] = cachedProductImagesSchemaMode
      ? [cachedProductImagesSchemaMode]
      : ['full', 'position', 'minimal'];

    let lastErrText = '';
    for (const mode of tryModes) {
      const insertBody = desiredRows.map((row) => {
        if (mode === 'full') {
          return {
            product_id: row.product_id,
            image_url: row.image_url,
            sort_order: row.sort_order,
            slot: row.slot || null,
            updated_at: nowIso
          };
        }
        if (mode === 'position') {
          return {
            product_id: row.product_id,
            image_url: row.image_url,
            position: row.sort_order
          };
        }
        return {
          product_id: row.product_id,
          image_url: row.image_url
        };
      });

      const insRes = await fetch(`${baseUrl}/rest/v1/${SUPABASE_PRODUCT_IMAGES_TABLE}`, {
        method: 'POST',
        headers: { ...headers, Prefer: 'return=minimal' },
        body: JSON.stringify(insertBody),
        cache: 'no-store'
      });

      if (insRes.ok) {
        cachedProductImagesSchemaMode = mode;
        return { synced: true, count: desiredRows.length };
      }

      lastErrText = await insRes.text().catch(() => `HTTP ${insRes.status}`);
      if (isMissingColumnErrorText(lastErrText) && mode !== 'minimal') {
        continue;
      }
      break;
    }

    console.warn('[kadi_product_images] INSERT failed:', lastErrText);
    return {
      synced: false,
      count: 0,
      error: formatSupabaseSyncError(lastErrText || 'Insert failed', true)
    };
  } catch (err) {
    return { synced: false, count: 0, error: formatSupabaseSyncError(err, true) };
  }
}

/**
 * Deletes all additional image rows linked to the given `product_id`s from `kadi_product_images`.
 */
export async function deleteProductAdditionalImagesFromSupabase(
  productIds: string[]
): Promise<{ synced: boolean; error?: string }> {
  const cleanIds = Array.from(
    new Set((productIds || []).map((id) => String(id || '').trim()).filter(Boolean))
  );
  if (cleanIds.length === 0) return { synced: true };

  const { url, key } = getSupabaseConfig();
  if (!url || !key) return { synced: false, error: 'إعدادات Supabase غير مكتملة' };

  const baseUrl = url.replace(/\/+$/, '');
  try {
    const query =
      cleanIds.length === 1
        ? `product_id=eq.${encodeURIComponent(cleanIds[0])}`
        : `product_id=in.(${encodeURIComponent(cleanIds.map((id) => `"${id.replace(/"/g, '')}"`).join(','))})`;
    const res = await fetch(`${baseUrl}/rest/v1/${SUPABASE_PRODUCT_IMAGES_TABLE}?${query}`, {
      method: 'DELETE',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        Prefer: 'return=minimal',
        'Cache-Control': 'no-cache, no-store, must-revalidate'
      },
      cache: 'no-store'
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return { synced: false, error: formatSupabaseSyncError(errText || `HTTP ${res.status}`, true) };
    }
    return { synced: true };
  } catch (err) {
    return { synced: false, error: formatSupabaseSyncError(err, true) };
  }
}

export async function pushSingleProductToSupabase(product: Product): Promise<{
  cloudSynced: boolean;
  imageBase64?: string;
  imageUrl?: string;
  resolvedProduct?: Product;
  error?: string;
}> {
  if (!product?.id || isSyntheticOrDemoProduct(product)) {
    return { cloudSynced: false, error: 'Invalid product' };
  }

  if (!isSupabaseEnabled()) {
    enqueueSupabasePendingSyncId(product.id);
    return {
      cloudSynced: false,
      error: 'مزامنة Supabase متوقفة (OFF) - التعديل محفوظ في الانتظار'
    };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    enqueueSupabasePendingSyncId(product.id);
    return {
      cloudSynced: false,
      error: formatSupabaseSyncError('offline', true)
    };
  }

  const client = getSupabaseClient();
  if (!client) {
    enqueueSupabasePendingSyncId(product.id);
    return { cloudSynced: false, error: 'إعدادات Supabase غير مكتملة' };
  }

  try {
    const readyProduct = await resolveCloudinaryImageForProduct(product);
    const updatedAtMs = Number(readyProduct.updatedAt) || Date.now();
    const res = await adaptiveUpsertChunk(client, [
      {
        product: readyProduct,
        deleted: false,
        updatedAtMs
      }
    ]);

    if (!res.ok) {
      enqueueSupabasePendingSyncId(product.id);
      return { cloudSynced: false, error: res.error };
    }

    // Sync all additional product photos (slots 2, 3, 4+) into `kadi_product_images`
    const extraRes = await syncProductAdditionalImagesToSupabase(readyProduct.id, readyProduct);
    if (!extraRes.synced && extraRes.error) {
      console.warn('[kadi_product_images] sync warning on pushSingleProduct:', extraRes.error);
    }

    clearSupabasePendingSyncId(product.id);
    upsertCachedSupabaseProduct(readyProduct);
    const resolvedHttp =
      readyProduct.image_url ||
      readyProduct.imageUrl ||
      (isHttpImageUrl(readyProduct.image) ? readyProduct.image : undefined);
    const resolvedBase64 = isInlineBase64Image(readyProduct.image)
      ? readyProduct.image
      : undefined;

    return {
      cloudSynced: true,
      resolvedProduct: readyProduct,
      ...(resolvedHttp ? { imageUrl: resolvedHttp } : {}),
      ...(resolvedBase64 ? { imageBase64: resolvedBase64 } : {})
    };
  } catch (err) {
    enqueueSupabasePendingSyncId(product.id);
    return { cloudSynced: false, error: formatSupabaseSyncError(err, true) };
  }
}

function isManagedCloudStorageUrl(url: string): boolean {
  const clean = (url || '').trim();
  if (!/^https?:\/\//i.test(clean)) return false;
  return clean.includes('res.cloudinary.com/');
}

/**
 * Uploads the edited product image ONLY when changed (`imageChanged = true`), using Cloudinary only.
 * - If not changed: keeps the existing `previousImageUrl` untouched.
 * - If changed and online: awaits Cloudinary upload completion and returns the uploaded `https://...` URL
 *   BEFORE updating Supabase `kadi_products`.
 * - If changed and offline (or upload fails due to offline network): keeps a compact local JPEG DataURL
 *   and flags `deferredOffline: true` so `pending_sync` uploads it when internet returns.
 */
export async function uploadEditedProductImageAndWait(params: {
  productId: string;
  barcode?: string;
  nextImage?: string;
  previousImageUrl?: string;
  imageChanged: boolean;
  pendingFile?: File | Blob | null;
}): Promise<{
  imageUrl: string | null;
  uploadedToStorage: boolean;
  deferredOffline?: boolean;
}> {
  const cleanPrev = (params.previousImageUrl || '').trim();
  if (!params.imageChanged) {
    return {
      imageUrl: cleanPrev || null,
      uploadedToStorage: false
    };
  }

  const rawNext = (params.nextImage || '').trim();
  if (!rawNext && !params.pendingFile) {
    return {
      imageUrl: null,
      uploadedToStorage: false
    };
  }

  if (!params.pendingFile && isManagedCloudStorageUrl(rawNext)) {
    return {
      imageUrl: rawNext,
      uploadedToStorage: true
    };
  }

  const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
  if (!isOnline) {
    return {
      imageUrl: rawNext || null,
      uploadedToStorage: false,
      deferredOffline: true
    };
  }

  // Upload via Cloudinary ONLY and AWAIT completion before saving URL to Supabase `kadi_products`
  const sourceInput: File | Blob | string = params.pendingFile || rawNext;
  if (getCloudinaryEnvStatus().isReady && sourceInput) {
    try {
      if (typeof sourceInput !== 'string' || isInlineBase64Image(sourceInput)) {
        const safeRes = await uploadAnyProductImageSafe({
          fileOrDataUrl: sourceInput,
          barcode: params.barcode,
          productId: params.productId,
          slotSuffix: 'img_1',
          previousImageUrl: cleanPrev || undefined
        });
        if (safeRes.cloudUrl && isHttpImageUrl(safeRes.cloudUrl)) {
          return {
            imageUrl: safeRes.cloudUrl,
            uploadedToStorage: true
          };
        }
        return {
          imageUrl: safeRes.previewDataUrl || rawNext || null,
          uploadedToStorage: false,
          deferredOffline: true
        };
      } else {
        const uploaded = await uploadProductImageToCloudinary({
          fileOrDataUrl: sourceInput,
          barcode: params.barcode,
          productId: params.productId,
          slotSuffix: 'img_1',
          previousImageUrl: cleanPrev || undefined
        });
        if (uploaded?.image_url) {
          return {
            imageUrl: uploaded.image_url,
            uploadedToStorage: true
          };
        }
      }
    } catch (uploadErr) {
      console.error('Image upload failed during product edit:', uploadErr);
      throw new Error('فشل رفع الصورة، عاود حاول');
    }
  }

  if (isHttpImageUrl(rawNext)) {
    return {
      imageUrl: rawNext,
      uploadedToStorage: true
    };
  }

  return {
    imageUrl: rawNext || null,
    uploadedToStorage: false,
    deferredOffline: isInlineBase64Image(rawNext)
  };
}

function isNetworkOrOfflineError(raw: unknown): boolean {
  const msg = String(raw || '').toLowerCase();
  return (
    msg.includes('failed to fetch') ||
    msg.includes('network') ||
    msg.includes('offline') ||
    msg.includes('abort') ||
    msg.includes('timed out') ||
    msg.includes('timeout') ||
    msg.includes('load failed') ||
    msg.includes('fetch')
  );
}

/**
 * Direct Product Edit Persistence:
 * - Online: awaits image upload (only if changed), executes ONE `.from('products').update(...).eq('id', id)`,
 *   and immediately re-reads the updated row from Supabase (`SELECT * FROM products WHERE id = ...`).
 * - Offline / Network failure: saves the edit in `localStorage['pending_sync']` so zero edits are lost and
 *   auto-flushes when internet returns.
 */
export async function saveProductEditDirectToSupabase(params: {
  product: Product;
  imageChanged?: boolean;
  previousImageUrl?: string;
  pendingFile?: File | Blob | null;
  patch?: Partial<Product>;
}): Promise<{
  success: boolean;
  cloudSynced: boolean;
  queuedOffline: boolean;
  product: Product;
  error?: string;
}> {
  const prod = params.product;
  if (!prod?.id) {
    return {
      success: false,
      cloudSynced: false,
      queuedOffline: false,
      product: prod,
      error: 'Invalid product ID'
    };
  }

  const imageChanged = Boolean(params.imageChanged);
  const previousImageUrl = (
    params.previousImageUrl ??
    prod.image_url ??
    prod.imageUrl ??
    (isHttpImageUrl(prod.image) ? prod.image : '') ??
    ''
  ).trim();

  const nextCandidateImage = (() => {
    const imgField = (prod.image || '').trim();
    const urlField = (prod.image_url || prod.imageUrl || '').trim();
    if (imageChanged) {
      if (isInlineBase64Image(imgField) && (!urlField || urlField === previousImageUrl)) {
        return imgField;
      }
      return urlField || imgField || '';
    }
    return previousImageUrl || urlField || imgField || '';
  })();

  const resolvedLocalImg = imageChanged
    ? nextCandidateImage || null
    : previousImageUrl || prod.image_url || prod.imageUrl || prod.image || null;

  const cleanExpiry = (prod.expiryDate ?? prod.expiry_date ?? '').trim();
  const updatedAtMs = Number(prod.updatedAt) || Date.now();
  const updatedAtIso = new Date(updatedAtMs).toISOString();
  const cleanPrice = Math.max(0, Number(prod.price) || 0);
  const cleanCost = Math.max(0, Number(prod.costPrice) || 0);
  const cleanStock = Math.max(0, Number(prod.stock) || 0);

  const resolvedLocalImg2 = resolveProductImageUrl(prod.imageProduct ?? prod.image_2) || null;
  const resolvedLocalImg3 = resolveProductImageUrl(prod.imageUsage ?? prod.image_3) || null;
  const resolvedLocalExtras = Array.isArray(prod.additionalImages)
    ? prod.additionalImages.map((u) => resolveProductImageUrl(u)).filter(Boolean)
    : undefined;
  const resolvedCatNames = resolveCategoryNames({
    categoryId: prod.categoryId,
    explicitName: prod.categoryName,
    explicitNameFr: prod.categoryNameFr,
    explicitNameEn: prod.categoryNameEn
  });
  const hasUsableCatName =
    Boolean(resolvedCatNames.categoryName) &&
    ((typeof prod.categoryName === 'string' && !isCategoryIdPlaceholder(prod.categoryName, prod.categoryId)) ||
      resolvedCatNames.categoryName !== 'أخرى');

  const explicitPatchKeys = params.patch
    ? Array.from(new Set(Object.keys(params.patch).filter((k) => k !== 'updatedAt' && k !== 'updated_at')))
    : [];

  const buildPendingEntry = (imgUrl: string | null): PendingProductSyncItem => ({
    id: prod.id,
    canonicalId: resolveCanonicalProductId(prod),
    syncVersion: resolveProductSyncVersion(prod),
    changedFields: explicitPatchKeys,
    name: String(prod.name || '').trim(),
    barcode: String(prod.barcode || '').trim(),
    price: cleanPrice,
    cost: cleanCost,
    stock: cleanStock,
    category: prod.categoryId || 'general',
    ...(hasUsableCatName
      ? {
          category_name: resolvedCatNames.categoryName,
          category_name_fr: resolvedCatNames.categoryNameFr,
          category_name_en: resolvedCatNames.categoryNameEn
        }
      : {}),
    unit: prod.unitType || 'piece',
    image_url: imgUrl,
    image_2: resolvedLocalImg2,
    image_3: resolvedLocalImg3,
    ...(resolvedLocalExtras ? { additional_images: resolvedLocalExtras } : {}),
    sold_count: getProductSoldCount(prod),
    is_bestseller: isProductManualBestseller(prod),
    is_published: Boolean(prod.is_published ?? prod.published ?? false),
    published: Boolean(prod.is_published ?? prod.published ?? false),
    imageChanged,
    previousImageUrl: previousImageUrl || undefined,
    expiry_date: cleanExpiry || null,
    updated_at: updatedAtIso,
    queuedAt: Date.now(),
    patch: {
      ...(params.patch || {}),
      name: String(prod.name || '').trim(),
      price: cleanPrice,
      costPrice: cleanCost,
      stock: cleanStock,
      categoryId: prod.categoryId,
      ...(hasUsableCatName
        ? {
            categoryName: resolvedCatNames.categoryName,
            categoryNameFr: resolvedCatNames.categoryNameFr,
            categoryNameEn: resolvedCatNames.categoryNameEn
          }
        : {}),
      unitType: prod.unitType,
      barcode: String(prod.barcode || '').trim(),
      expiryDate: cleanExpiry,
      expiry_date: cleanExpiry,
      soldCount: getProductSoldCount(prod),
      sold_count: getProductSoldCount(prod),
      isBestseller: isProductManualBestseller(prod),
      is_bestseller: isProductManualBestseller(prod),
      imageProduct: resolvedLocalImg2 || '',
      image_2: resolvedLocalImg2 || '',
      imageUsage: resolvedLocalImg3 || '',
      image_3: resolvedLocalImg3 || '',
      ...(resolvedLocalExtras ? { additionalImages: resolvedLocalExtras } : {}),
      ...(imgUrl !== null ? { image: imgUrl, imageUrl: imgUrl, image_url: imgUrl } : { image: '', imageUrl: '', image_url: '' })
    }
  });

  const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
  const client = getSupabaseClient();

  const buildLocalEditedProduct = (
    imgStr: string | null,
    img2Str: string | null = resolvedLocalImg2,
    img3Str: string | null = resolvedLocalImg3,
    extrasList: string[] | undefined = resolvedLocalExtras
  ): Product => ({
    ...prod,
    ...(hasUsableCatName
      ? {
          categoryName: resolvedCatNames.categoryName,
          categoryNameFr: resolvedCatNames.categoryNameFr,
          categoryNameEn: resolvedCatNames.categoryNameEn
        }
      : {}),
    price: cleanPrice,
    costPrice: cleanCost,
    stock: cleanStock,
    image: imgStr || '',
    ...(imgStr
      ? /^https?:\/\//i.test(imgStr)
        ? { imageUrl: imgStr, image_url: imgStr }
        : {}
      : { imageUrl: undefined, image_url: undefined }),
    imageProduct: img2Str || '',
    image_2: img2Str || '',
    imageUsage: img3Str || '',
    image_3: img3Str || '',
    ...(extrasList !== undefined ? { additionalImages: extrasList } : {}),
    expiryDate: cleanExpiry,
    expiry_date: cleanExpiry
  });

  if (!isSupabaseEnabled()) {
    let uploadedImgUrl = resolvedLocalImg;
    if (isOnline && getCloudinaryEnvStatus().isReady && imageChanged) {
      try {
        const primaryOutcome = await uploadEditedProductImageAndWait({
          productId: prod.id,
          barcode: prod.barcode,
          nextImage: nextCandidateImage,
          previousImageUrl,
          imageChanged,
          pendingFile: params.pendingFile
        });
        if (primaryOutcome.imageUrl) {
          uploadedImgUrl = primaryOutcome.imageUrl;
        }
      } catch {
        // ignore
      }
    }
    enqueuePendingSyncItem(buildPendingEntry(uploadedImgUrl));
    enqueueSupabasePendingSyncId(prod.id);
    return {
      success: true,
      cloudSynced: false,
      queuedOffline: true,
      product: buildLocalEditedProduct(uploadedImgUrl)
    };
  }

  if (!isOnline || !client) {
    enqueuePendingSyncItem(buildPendingEntry(resolvedLocalImg));
    return {
      success: true,
      cloudSynced: false,
      queuedOffline: true,
      product: buildLocalEditedProduct(resolvedLocalImg)
    };
  }

  try {
    // 1. Await image upload to Storage if changed; keep old URL if unchanged
    let imageOutcome;
    let finalImage2 = resolvedLocalImg2;
    let finalImage3 = resolvedLocalImg3;
    let finalExtras = resolvedLocalExtras;
    try {
      const [primaryOutcome, uploaded2, uploaded3, uploadedExtras] = await Promise.all([
        uploadEditedProductImageAndWait({
          productId: prod.id,
          barcode: prod.barcode,
          nextImage: nextCandidateImage,
          previousImageUrl,
          imageChanged,
          pendingFile: params.pendingFile
        }),
        resolvedLocalImg2 && isInlineBase64Image(resolvedLocalImg2)
          ? resolveCloudinarySecondarySlot(prod, resolvedLocalImg2, 'img_2')
          : Promise.resolve(resolvedLocalImg2 || undefined),
        resolvedLocalImg3 && isInlineBase64Image(resolvedLocalImg3)
          ? resolveCloudinarySecondarySlot(prod, resolvedLocalImg3, 'img_3')
          : Promise.resolve(resolvedLocalImg3 || undefined),
        resolvedLocalExtras
          ? Promise.all(
              resolvedLocalExtras.map((extraUrl, idx) =>
                isInlineBase64Image(extraUrl)
                  ? resolveCloudinarySecondarySlot(prod, extraUrl, `extra_${idx + 4}`)
                  : Promise.resolve(extraUrl)
              )
            )
          : Promise.resolve(undefined)
      ]);
      imageOutcome = primaryOutcome;
      if (uploaded2 !== undefined) finalImage2 = uploaded2 || resolvedLocalImg2 || null;
      if (uploaded3 !== undefined) finalImage3 = uploaded3 || resolvedLocalImg3 || null;
      if (uploadedExtras !== undefined && resolvedLocalExtras) {
        finalExtras = resolvedLocalExtras
          .map((orig, idx) => uploadedExtras[idx] || orig)
          .filter((u): u is string => typeof u === 'string' && Boolean(u.trim()));
      }
    } catch (uploadErr) {
      const errMsg = uploadErr instanceof Error ? uploadErr.message : 'فشل رفع الصورة، عاود حاول';
      return {
        success: false,
        cloudSynced: false,
        queuedOffline: false,
        product: prod,
        error: errMsg
      };
    }

    if (imageOutcome.deferredOffline) {
      const deferredImg = imageOutcome.imageUrl || resolvedLocalImg;
      enqueuePendingSyncItem(buildPendingEntry(deferredImg));
      const stillOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
      return {
        success: !stillOnline,
        cloudSynced: false,
        queuedOffline: !stillOnline,
        product: buildLocalEditedProduct(deferredImg, finalImage2, finalImage3),
        ...(stillOnline
          ? { error: 'فشل رفع الصورة، عاود حاول' }
          : {})
      };
    }

    const finalImageUrl = toCloudinaryOnlyImageUrl(imageOutcome.imageUrl);
    const safeRemoteImage2 = toCloudinaryOnlyImageUrl(finalImage2);
    const safeRemoteImage3 = toCloudinaryOnlyImageUrl(finalImage3);
    const localDisplayImage = imageChanged
      ? imageOutcome.imageUrl || null
      : imageOutcome.imageUrl || resolvedLocalImg || null;
    const localEditedWithImg = buildLocalEditedProduct(
      localDisplayImage,
      finalImage2,
      finalImage3,
      finalExtras
    );

    // 2. Build clean update payload for Supabase table `kadi_products` (Cloudinary URLs only, never Base64)
    const fullRowPayload: Record<string, unknown> = {
      name: String(prod.name || '').trim(),
      barcode: String(prod.barcode || '').trim(),
      price: cleanPrice,
      cost: cleanCost,
      stock: cleanStock,
      category: prod.categoryId || null,
      ...(hasUsableCatName && !cachedFlavor.disallowedCols.has('category_name')
        ? { category_name: resolvedCatNames.categoryName }
        : {}),
      ...(hasUsableCatName && !cachedFlavor.disallowedCols.has('category_name_fr')
        ? { category_name_fr: resolvedCatNames.categoryNameFr }
        : {}),
      ...(hasUsableCatName && !cachedFlavor.disallowedCols.has('category_name_en')
        ? { category_name_en: resolvedCatNames.categoryNameEn }
        : {}),
      unit: prod.unitType || 'piece',
      image_url: finalImageUrl,
      ...( !cachedFlavor.disallowedCols.has('image_2') ? { image_2: safeRemoteImage2 } : {} ),
      ...( !cachedFlavor.disallowedCols.has('image_3') ? { image_3: safeRemoteImage3 } : {} ),
      ...( !cachedFlavor.disallowedCols.has('sold_count') &&
      (prod.sold_count !== undefined || prod.soldCount !== undefined)
        ? { sold_count: getProductSoldCount(prod) }
        : {} ),
      ...( !cachedFlavor.disallowedCols.has('is_bestseller') &&
      (prod.is_bestseller !== undefined || prod.isBestseller !== undefined)
        ? { is_bestseller: isProductManualBestseller(prod) }
        : {} ),
      expiry_date: cleanExpiry || null,
      updated_at: updatedAtIso
    };

    const workingPayload: Record<string, unknown> = (() => {
      if (explicitPatchKeys.length === 0) {
        return { ...fullRowPayload };
      }
      // Delta PATCH mode: send ONLY columns corresponding to changed fields (+ updated_at & sync_version)
      const delta: Record<string, unknown> = {
        updated_at: updatedAtIso
      };
      if (
        (prod.syncVersion !== undefined || prod.sync_version !== undefined) &&
        !cachedFlavor.disallowedCols.has('sync_version')
      ) {
        delta.sync_version = resolveProductSyncVersion(prod);
      }
      for (const key of explicitPatchKeys) {
        if (key === 'name' || key === 'nameEn') delta.name = fullRowPayload.name;
        else if (key === 'barcode') delta.barcode = fullRowPayload.barcode;
        else if (key === 'price') delta.price = fullRowPayload.price;
        else if (key === 'costPrice') delta.cost = fullRowPayload.cost;
        else if (key === 'stock') delta.stock = fullRowPayload.stock;
        else if (key === 'unitType' || key === 'unit') delta.unit = fullRowPayload.unit;
        else if (key === 'expiryDate' || key === 'expiry_date') delta.expiry_date = fullRowPayload.expiry_date;
        else if (key === 'published' || key === 'is_published') {
          delta.is_published = Boolean(prod.is_published ?? prod.published ?? false);
        } else if (key === 'deleted') {
          delta.deleted = Boolean(prod.deleted);
        } else if (key === 'soldCount' || key === 'sold_count') {
          if (!cachedFlavor.disallowedCols.has('sold_count')) delta.sold_count = getProductSoldCount(prod);
        } else if (key === 'isBestseller' || key === 'is_bestseller') {
          if (!cachedFlavor.disallowedCols.has('is_bestseller')) delta.is_bestseller = isProductManualBestseller(prod);
        } else if (key === 'categoryId' || key === 'categoryName' || key === 'categoryNameFr' || key === 'categoryNameEn') {
          delta.category = fullRowPayload.category;
          if (fullRowPayload.category_name !== undefined) delta.category_name = fullRowPayload.category_name;
          if (fullRowPayload.category_name_fr !== undefined) delta.category_name_fr = fullRowPayload.category_name_fr;
          if (fullRowPayload.category_name_en !== undefined) delta.category_name_en = fullRowPayload.category_name_en;
        } else if (key === 'image' || key === 'imageUrl' || key === 'image_url') {
          delta.image_url = finalImageUrl;
        } else if ((key === 'imageProduct' || key === 'image_2') && !cachedFlavor.disallowedCols.has('image_2')) {
          delta.image_2 = safeRemoteImage2;
        } else if ((key === 'imageUsage' || key === 'image_3') && !cachedFlavor.disallowedCols.has('image_3')) {
          delta.image_3 = safeRemoteImage3;
        }
      }
      if (imageChanged && delta.image_url === undefined) {
        delta.image_url = finalImageUrl;
      }
      // If delta ends up empty except updated_at, fall back cleanly to fullRowPayload
      return Object.keys(delta).length > 1 ? delta : { ...fullRowPayload };
    })();

    let updateRows: Record<string, unknown>[] = [];
    let updateRequestOk = false;
    let lastErrorMessage = '';
    let expiryColumnSupported = true;

    for (let attempt = 0; attempt < 12; attempt++) {
      const { data, error } = await client
        .from(SUPABASE_DIRECT_PRODUCTS_TABLE)
        .update(workingPayload)
        .eq('id', prod.id)
        .select(buildProductSelectString(true));

      if (!error) {
        updateRows = Array.isArray(data) ? (data as unknown as Record<string, unknown>[]) : [];
        updateRequestOk = true;
        break;
      }

      const msg = error.message || '';
      const code = error.code || '';
      lastErrorMessage = code ? `${code}: ${msg}` : msg;

      if (isNetworkOrOfflineError(msg)) {
        enqueuePendingSyncItem(buildPendingEntry(finalImageUrl));
        return {
          success: true,
          cloudSynced: false,
          queuedOffline: true,
          product: localEditedWithImg,
          error: formatSupabaseSyncError(msg, true)
        };
      }

      const missingCol = extractMissingColumnFromSupabaseError(msg, code);
      if (missingCol) {
        if (missingCol === 'expiry_date') {
          expiryColumnSupported = false;
        }
        addDisallowedProductColumn(missingCol);
        delete workingPayload[missingCol];
        continue;
      }

      break;
    }

    if (!updateRequestOk) {
      enqueuePendingSyncItem(buildPendingEntry(finalImageUrl));
      return {
        success: false,
        cloudSynced: false,
        queuedOffline: false,
        product: localEditedWithImg,
        error: formatSupabaseSyncError(lastErrorMessage, true)
      };
    }

    // If `.update(...).eq('id', id)` matched 0 rows:
    // Either the row doesn't exist in `kadi_products` yet, OR RLS blocked UPDATE (PostgREST returns `200 []`).
    let confirmedRows: Record<string, unknown>[] = updateRows;
    if (confirmedRows.length === 0) {
      const insertRow: Record<string, unknown> = {
        id: prod.id,
        ...fullRowPayload,
        ...workingPayload,
        is_published: Boolean(prod.is_published ?? prod.published ?? false)
      };
      const { data: insertedData, error: insertErr } = await client
        .from(SUPABASE_DIRECT_PRODUCTS_TABLE)
        .insert([insertRow])
        .select(buildProductSelectString(true));

      if (insertErr) {
        const errCode = insertErr.code || '';
        const errMsg = insertErr.message || '';
        if (isNetworkOrOfflineError(errMsg)) {
          enqueuePendingSyncItem(buildPendingEntry(finalImageUrl));
          return {
            success: true,
            cloudSynced: false,
            queuedOffline: true,
            product: localEditedWithImg,
            error: formatSupabaseSyncError(errMsg, true)
          };
        }

        // 42501 = RLS blocked INSERT/UPDATE; 23505 = row exists yet UPDATE returned 0 rows (RLS blocked UPDATE!)
        enqueuePendingSyncItem(buildPendingEntry(finalImageUrl));
        const isRlsBlocked =
          errCode === '42501' ||
          errCode === '23505' ||
          /row-level security|permission denied|duplicate key/i.test(errMsg);
        const detailedError = isRlsBlocked
          ? `لم يتم الحفظ في Supabase: سياسة RLS على جدول kadi_products تمنع التعديل/الإضافة (${errCode || 'RLS'}). التعديل محفوظ محلياً في الهاتف و pending_sync.`
          : `لم يتم الحفظ في Supabase (${errCode ? `${errCode}: ` : ''}${errMsg}). التعديل محفوظ محلياً في الهاتف.`;
        return {
          success: false,
          cloudSynced: false,
          queuedOffline: false,
          product: localEditedWithImg,
          error: detailedError
        };
      }

      const insertedList = Array.isArray(insertedData)
        ? (insertedData as unknown as Record<string, unknown>[])
        : [];
      if (insertedList.length === 0) {
        enqueuePendingSyncItem(buildPendingEntry(finalImageUrl));
        return {
          success: false,
          cloudSynced: false,
          queuedOffline: false,
          product: localEditedWithImg,
          error:
            'لم يتم الحفظ في Supabase: جدول kadi_products أرجع 0 صفوف بعد التعديل والإضافة (تحقق من صلاحيات RLS).'
        };
      }
      confirmedRows = insertedList;
    }

    // 2b. Sync all additional product photos (slot 2, 3, 4+) into `kadi_product_images`
    // Deletes removed images and replaces edited ones in Supabase.
    const patchObj = params.patch || {};
    const hasExplicitAdditionalImagePatch =
      Object.prototype.hasOwnProperty.call(patchObj, 'imageProduct') ||
      Object.prototype.hasOwnProperty.call(patchObj, 'image_2') ||
      Object.prototype.hasOwnProperty.call(patchObj, 'imageUsage') ||
      Object.prototype.hasOwnProperty.call(patchObj, 'image_3') ||
      Object.prototype.hasOwnProperty.call(patchObj, 'additionalImages');
    const hasAnyAdditionalImage =
      Boolean(finalImage2) ||
      Boolean(finalImage3) ||
      (Array.isArray(finalExtras) && finalExtras.length > 0);
    if (hasExplicitAdditionalImagePatch || hasAnyAdditionalImage) {
      await syncProductAdditionalImagesToSupabase(prod.id, localEditedWithImg);
    }

    // 3. Reuse row already returned by UPDATE/INSERT `.select(...)` (eliminates redundant second SELECT)
    let reReadProduct: Product | null = null;
    if (confirmedRows[0]) {
      const mapped = mapSupabaseRowToProduct(confirmedRows[0]);
      if (mapped.product) {
        reReadProduct = mapped.product;
      }
    }

    const authoritativeRemoteUrl = reReadProduct
      ? reReadProduct.image_url || reReadProduct.imageUrl || (isHttpImageUrl(reReadProduct.image) ? reReadProduct.image : undefined) || (isHttpImageUrl(localDisplayImage) ? localDisplayImage : undefined)
      : isHttpImageUrl(localDisplayImage)
      ? localDisplayImage
      : undefined;

    const preservedLocalPrimary =
      isInlineBase64Image(prod.image) && (!imageChanged || isInlineBase64Image(localDisplayImage))
        ? prod.image
        : isInlineBase64Image(localDisplayImage)
        ? localDisplayImage
        : undefined;

    const authoritativeImage =
      preservedLocalPrimary ||
      (reReadProduct
        ? reReadProduct.image_url || reReadProduct.imageUrl || reReadProduct.image || localDisplayImage || prod.image || ''
        : localDisplayImage || prod.image || '');

    const mergedFreshProduct: Product = reReadProduct
      ? {
          ...prod,
          ...reReadProduct,
          nameEn: prod.nameEn || reReadProduct.nameEn,
          sku: prod.sku || reReadProduct.sku,
          lowStockThreshold: prod.lowStockThreshold ?? reReadProduct.lowStockThreshold,
          batches: prod.batches,
          scalePlu: prod.scalePlu,
          boxChildProductId: prod.boxChildProductId,
          unitsPerBox: prod.unitsPerBox,
          semiWholesaleMinQty: prod.semiWholesaleMinQty,
          semiWholesalePrice: prod.semiWholesalePrice,
          wholesaleMinQty: prod.wholesaleMinQty,
          wholesalePrice: prod.wholesalePrice,
          published: prod.published ?? prod.is_published ?? reReadProduct.published,
          is_published: prod.is_published ?? prod.published ?? reReadProduct.is_published,
          image: authoritativeImage,
          ...(authoritativeRemoteUrl
            ? { imageUrl: authoritativeRemoteUrl, image_url: authoritativeRemoteUrl }
            : isHttpImageUrl(authoritativeImage)
            ? { imageUrl: authoritativeImage, image_url: authoritativeImage }
            : !authoritativeImage
            ? { imageUrl: undefined, image_url: undefined }
            : {}),
          imageProduct: finalImage2 || '',
          image_2: finalImage2 || '',
          imageUsage: finalImage3 || '',
          image_3: finalImage3 || '',
          ...(finalExtras !== undefined ? { additionalImages: finalExtras } : {}),
          expiryDate: expiryColumnSupported
            ? reReadProduct.expiryDate ?? ''
            : cleanExpiry,
          expiry_date: expiryColumnSupported
            ? reReadProduct.expiry_date ?? reReadProduct.expiryDate ?? ''
            : cleanExpiry
        }
      : localEditedWithImg;

    // If user edited expiry_date (`cleanExpiry`) but `kadi_products` lacks `expiry_date` column (`PGRST204`),
    // do NOT claim full cloud success — keep queued in `pending_sync` and warn accurately.
    if (!expiryColumnSupported && cleanExpiry.length > 0) {
      enqueuePendingSyncItem(buildPendingEntry(finalImageUrl));
      return {
        success: false,
        cloudSynced: false,
        queuedOffline: false,
        product: mergedFreshProduct,
        error:
          'تم تحديث السعر والمخزون والصورة في Supabase، لكن عمود تاريخ الصلاحية (expiry_date) غير موجود بعد في جدول products (PGRST204). شغّل SQL Migration 010 لإضافته.'
      };
    }

    // Clear from `pending_sync` now that Supabase confirmed save of all fields
    removePendingSyncItem(prod.id);
    upsertCachedSupabaseProduct(mergedFreshProduct);

    return {
      success: true,
      cloudSynced: true,
      queuedOffline: false,
      product: mergedFreshProduct
    };
  } catch (err) {
    enqueuePendingSyncItem(buildPendingEntry(resolvedLocalImg));
    const stillOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
    return {
      success: !stillOnline,
      cloudSynced: false,
      queuedOffline: !stillOnline,
      product: buildLocalEditedProduct(resolvedLocalImg),
      error: formatSupabaseSyncError(err, true)
    };
  }
}

let pendingSyncFlushPromise: Promise<{
  syncedCount: number;
  skippedStaleCount: number;
  skippedStaleIds: string[];
  remainingCount: number;
  updatedProducts: Product[];
}> | null = null;

function isPendingQueueItemStaleAgainstRemote(
  queuedUpdatedAt: unknown,
  queuedAt: number | undefined,
  queuedSyncVersion: number | undefined,
  remRow: Record<string, unknown>
): { stale: boolean; remDeleted: boolean; remProduct: Product | null; remTs: number } {
  const mappedRem = mapSupabaseRowToProduct(remRow);
  const remTs = parseTimestampMs(remRow.updated_at ?? remRow.updatedAt) || mappedRem.updatedAt || 0;
  const remDeleted = Boolean(mappedRem.deleted || normalizeDeletedFlag(remRow.deleted));
  const queuedTs = parseTimestampMs(queuedUpdatedAt) || Number(queuedAt) || 0;

  if (remDeleted && remTs >= queuedTs) {
    return { stale: true, remDeleted: true, remProduct: null, remTs };
  }
  if (remTs > 0) {
    const winner = resolveProductConflictWinner(
      { updatedAt: queuedTs, syncVersion: queuedSyncVersion },
      { updatedAt: remTs, syncVersion: mappedRem.product?.syncVersion }
    );
    if (winner === 'b' || (winner === 'tie' && remTs >= queuedTs)) {
      return { stale: true, remDeleted: false, remProduct: mappedRem.product, remTs };
    }
  }
  return { stale: false, remDeleted, remProduct: mappedRem.product, remTs };
}

/**
 * Automatically flushes offline edits stored in `pending_sync` to Supabase `kadi_products`
 * when internet connection is restored, strictly checking remote `updated_at` / `deleted`
 * FIRST so stale phone edits NEVER overwrite newer Supabase records.
 */
export async function flushPendingSyncQueue(
  currentProducts: Product[] = [],
  options?: { remoteRowsMap?: Map<string, Record<string, unknown>> }
): Promise<{
  syncedCount: number;
  skippedStaleCount: number;
  skippedStaleIds: string[];
  remainingCount: number;
  updatedProducts: Product[];
}> {
  if (pendingSyncFlushPromise) {
    return pendingSyncFlushPromise;
  }

  pendingSyncFlushPromise = (async () => {
    if (!isSupabaseEnabled()) {
      return {
        syncedCount: 0,
        skippedStaleCount: 0,
        skippedStaleIds: [],
        remainingCount: loadPendingSyncQueue().length,
        updatedProducts: []
      };
    }
    const rawQueue = loadPendingSyncQueue();
    if (rawQueue.length === 0) {
      return {
        syncedCount: 0,
        skippedStaleCount: 0,
        skippedStaleIds: [],
        remainingCount: 0,
        updatedProducts: []
      };
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return {
        syncedCount: 0,
        skippedStaleCount: 0,
        skippedStaleIds: [],
        remainingCount: rawQueue.length,
        updatedProducts: []
      };
    }
    const client = getSupabaseClient();
    if (!client) {
      return {
        syncedCount: 0,
        skippedStaleCount: 0,
        skippedStaleIds: [],
        remainingCount: rawQueue.length,
        updatedProducts: []
      };
    }

    // Coalesce any duplicate pending entries for the same product oldest-first without dropping distinct products
    const coalesced = savePendingSyncQueue(rawQueue);
    const queue = [...coalesced].sort((a, b) => (Number(a.queuedAt) || 0) - (Number(b.queuedAt) || 0));

    // Fetch current remote timestamps before pushing anything so stale local queue items cannot overwrite newer Supabase rows
    const remoteRowsById = new Map<string, Record<string, unknown>>(
      options?.remoteRowsMap ? options.remoteRowsMap.entries() : []
    );
    const missingRemoteIds = queue.map((q) => q.id).filter((id) => !remoteRowsById.has(id));
    if (!options?.remoteRowsMap && missingRemoteIds.length > 0) {
      try {
        const { data: fetchedRows, error: fetchErr } = await client
          .from(SUPABASE_PRODUCTS_TABLE)
          .select(buildProductSelectString(true))
          .in('id', missingRemoteIds);
        if (!fetchErr && Array.isArray(fetchedRows)) {
          for (const row of fetchedRows as unknown as Record<string, unknown>[]) {
            const rid = String(row?.id ?? '').trim();
            if (rid) remoteRowsById.set(rid, row);
          }
        }
      } catch {
        // Non-fatal; if lookup fails cleanly we proceed cautiously
      }
    }

    const byId = new Map(currentProducts.map((p) => [p.id, p]));
    const updatedProducts: Product[] = [];
    const staleDroppedIds: string[] = [];
    const freshQueue: PendingProductSyncItem[] = [];

    for (const item of queue) {
      const remRow = remoteRowsById.get(item.id);
      if (remRow) {
        const staleCheck = isPendingQueueItemStaleAgainstRemote(
          item.updated_at,
          item.queuedAt,
          item.syncVersion,
          remRow
        );
        if (staleCheck.stale) {
          staleDroppedIds.push(item.id);
          if (!staleCheck.remDeleted && staleCheck.remProduct) {
            const syncedProd: Product = { ...staleCheck.remProduct, syncStatus: 'synced' };
            upsertCachedSupabaseProduct(syncedProd);
            updatedProducts.push(syncedProd);
          }
          continue;
        }
      }
      freshQueue.push(item);
    }

    if (staleDroppedIds.length > 0) {
      const staleSet = new Set(staleDroppedIds);
      savePendingSyncQueue(loadPendingSyncQueue().filter((entry) => !staleSet.has(entry.id)));
      clearSupabasePendingSyncIds(staleDroppedIds);
      notifyPendingSyncChanged();
    }

    const buildMergedCandidate = (item: PendingProductSyncItem): Product => {
      const base = byId.get(item.id);
      const effectivePub =
        item.is_published ?? item.published ?? base?.is_published ?? base?.published ?? false;
      return {
        ...(base || {
          id: item.id,
          name: item.name,
          nameEn: item.name,
          sku: '',
          barcode: item.barcode,
          categoryId: item.category || 'general',
          price: item.price,
          costPrice: item.cost,
          stock: item.stock,
          lowStockThreshold: 5,
          unitType: item.unit || 'piece'
        }),
        ...(item.patch || {}),
        id: item.id,
        ...(item.canonicalId ? { canonicalId: item.canonicalId, canonical_id: item.canonicalId } : {}),
        ...(item.syncVersion ? { syncVersion: item.syncVersion, sync_version: item.syncVersion } : {}),
        name: item.name,
        barcode: item.barcode,
        price: item.price,
        costPrice: item.cost,
        stock: item.stock,
        published: Boolean(effectivePub),
        is_published: Boolean(effectivePub),
        categoryId: item.category || base?.categoryId || 'general',
        ...(item.category_name || base?.categoryName
          ? { categoryName: item.category_name || base?.categoryName }
          : {}),
        ...(item.category_name_fr || base?.categoryNameFr
          ? { categoryNameFr: item.category_name_fr || base?.categoryNameFr }
          : {}),
        ...(item.category_name_en || base?.categoryNameEn
          ? { categoryNameEn: item.category_name_en || base?.categoryNameEn }
          : {}),
        unitType: item.unit || base?.unitType || 'piece',
        expiryDate: item.expiry_date ?? '',
        expiry_date: item.expiry_date ?? '',
        image:
          item.image_url ||
          (!item.imageChanged ? base?.image || '' : ''),
        ...(item.image_url && isHttpImageUrl(item.image_url)
          ? { imageUrl: item.image_url, image_url: item.image_url }
          : !item.imageChanged && (base?.image_url || base?.imageUrl)
          ? { imageUrl: base?.imageUrl || base?.image_url, image_url: base?.image_url || base?.imageUrl }
          : item.imageChanged && !item.image_url
          ? { imageUrl: undefined, image_url: undefined }
          : {}),
        ...(item.image_2
          ? { imageProduct: item.image_2, image_2: item.image_2 }
          : base?.imageProduct || base?.image_2
          ? {
              imageProduct: base.imageProduct || base.image_2 || '',
              image_2: base.image_2 || base.imageProduct || ''
            }
          : {}),
        ...(item.image_3
          ? { imageUsage: item.image_3, image_3: item.image_3 }
          : base?.imageUsage || base?.image_3
          ? {
              imageUsage: base.imageUsage || base.image_3 || '',
              image_3: base.image_3 || base.imageUsage || ''
            }
          : {}),
        ...(Array.isArray(item.additional_images) && item.additional_images.length > 0
          ? { additionalImages: item.additional_images }
          : Array.isArray(base?.additionalImages) && base.additionalImages.length > 0
          ? { additionalImages: base.additionalImages }
          : {}),
        ...(item.sold_count !== undefined
          ? { soldCount: item.sold_count, sold_count: item.sold_count }
          : {}),
        ...(item.is_bestseller !== undefined
          ? { isBestseller: item.is_bestseller, is_bestseller: item.is_bestseller }
          : {}),
        updatedAt: Date.parse(item.updated_at) || item.queuedAt || Date.now()
      };
    };

    const buildEffectivePatch = (item: PendingProductSyncItem): Partial<Product> | undefined => {
      const changed = Array.isArray(item.changedFields) ? item.changedFields : [];
      if (changed.length === 0) return undefined;
      const out: Record<string, unknown> = {};
      const src = (item.patch || {}) as Record<string, unknown>;
      for (const k of changed) {
        if (k in src) {
          out[k] = src[k];
        }
      }
      return Object.keys(out).length > 0 ? (out as Partial<Product>) : undefined;
    };

    const singleOrImageItems: PendingProductSyncItem[] = [];
    const batchableItems: PendingProductSyncItem[] = [];

    for (const item of freshQueue) {
      const needsCloudinaryUpload =
        Boolean(item.imageChanged) ||
        isInlineBase64Image(item.image_url) ||
        isInlineBase64Image(item.image_2) ||
        isInlineBase64Image(item.image_3);
      if (needsCloudinaryUpload || freshQueue.length === 1) {
        singleOrImageItems.push(item);
      } else {
        batchableItems.push(item);
      }
    }

    let pushedCount = 0;

    // 1) Process image-changing or single-item edits via direct delta PATCH
    for (const item of singleOrImageItems) {
      if (!isSupabaseEnabled()) break;
      const mergedCandidate = buildMergedCandidate(item);
      const res = await saveProductEditDirectToSupabase({
        product: mergedCandidate,
        imageChanged: Boolean(item.imageChanged),
        previousImageUrl: item.previousImageUrl,
        patch: buildEffectivePatch(item)
      });
      if (res.cloudSynced) {
        pushedCount += 1;
        updatedProducts.push(res.product);
      }
    }

    // 2) Batch remaining multi-item backlog in chunks of 25 for minimal Supabase requests (e.g. 31 items -> 2 batches)
    const BATCH_CHUNK_SIZE = 25;
    for (let i = 0; i < batchableItems.length; i += BATCH_CHUNK_SIZE) {
      if (!isSupabaseEnabled()) break;
      const chunk = batchableItems.slice(i, i + BATCH_CHUNK_SIZE);
      const candidates = chunk.map((item) => ({
        item,
        product: buildMergedCandidate(item)
      }));

      const upsertRes = await adaptiveUpsertChunk(
        client,
        candidates.map((c) => ({
          product: c.product,
          deleted: Boolean(c.product.deleted),
          updatedAtMs: Number(c.product.updatedAt) || Date.now()
        }))
      );

      if (upsertRes.ok) {
        const syncedIds = candidates.map((c) => c.item.id);
        const remainingQueue = loadPendingSyncQueue().filter((entry) => !syncedIds.includes(entry.id));
        savePendingSyncQueue(remainingQueue);
        clearSupabasePendingSyncIds(syncedIds);
        for (const { product } of candidates) {
          upsertCachedSupabaseProduct(product);
          updatedProducts.push(product);
          pushedCount += 1;
        }
      } else {
        // Fallback safely per-item inside this chunk if bulk upsert encountered row/column specifics
        for (const { item, product } of candidates) {
          if (!isSupabaseEnabled()) break;
          const res = await saveProductEditDirectToSupabase({
            product,
            imageChanged: false,
            previousImageUrl: item.previousImageUrl,
            patch: buildEffectivePatch(item)
          });
          if (res.cloudSynced) {
            pushedCount += 1;
            updatedProducts.push(res.product);
          }
        }
      }
    }

    return {
      syncedCount: pushedCount,
      skippedStaleCount: staleDroppedIds.length,
      skippedStaleIds: staleDroppedIds,
      remainingCount: loadPendingSyncQueue().length,
      updatedProducts
    };
  })().finally(() => {
    pendingSyncFlushPromise = null;
  });

  return pendingSyncFlushPromise;
}

export async function pushProductsBatchToSupabase(
  products: Product[],
  options?: { guardAgainstNewerRemote?: boolean }
): Promise<{
  cloudSynced: boolean;
  savedCount: number;
  skippedStaleCount?: number;
  error?: string;
}> {
  const validProducts = products.filter((p) => p && p.id && !isSyntheticOrDemoProduct(p));
  if (validProducts.length === 0) {
    return { cloudSynced: true, savedCount: 0, skippedStaleCount: 0 };
  }

  if (!isSupabaseEnabled()) {
    enqueueSupabasePendingSyncIds(validProducts.map((p) => p.id));
    return { cloudSynced: false, savedCount: 0, error: 'مزامنة Supabase متوقفة (OFF)' };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    enqueueSupabasePendingSyncIds(validProducts.map((p) => p.id));
    return {
      cloudSynced: false,
      savedCount: 0,
      error: formatSupabaseSyncError('offline', true)
    };
  }

  const client = getSupabaseClient();
  if (!client) {
    enqueueSupabasePendingSyncIds(validProducts.map((p) => p.id));
    return { cloudSynced: false, savedCount: 0, error: 'إعدادات Supabase غير مكتملة' };
  }

  let savedCount = 0;
  let skippedStaleCount = 0;
  try {
    let productsToSend = validProducts;

    if (options?.guardAgainstNewerRemote) {
      const ids = validProducts.map((p) => p.id);
      const { data: remoteCheckRows, error: remoteCheckErr } = await client
        .from(SUPABASE_PRODUCTS_TABLE)
        .select(buildProductSelectString(true))
        .in('id', ids);

      if (!remoteCheckErr && Array.isArray(remoteCheckRows)) {
        const remoteById = new Map<string, Record<string, unknown>>();
        for (const r of remoteCheckRows as unknown as Record<string, unknown>[]) {
          const rid = String(r?.id ?? '').trim();
          if (rid) remoteById.set(rid, r);
        }

        const staleIds: string[] = [];
        productsToSend = validProducts.filter((localProd) => {
          const remRow = remoteById.get(localProd.id);
          if (!remRow) return true;
          const staleCheck = isPendingQueueItemStaleAgainstRemote(
            localProd.updatedAt,
            localProd.updatedAt,
            localProd.syncVersion,
            remRow
          );
          if (staleCheck.stale) {
            staleIds.push(localProd.id);
            return false;
          }
          return true;
        });

        if (staleIds.length > 0) {
          skippedStaleCount = staleIds.length;
          clearSupabasePendingSyncIds(staleIds);
          notifyPendingSyncChanged();
        }
      }
    }

    if (productsToSend.length === 0) {
      return { cloudSynced: true, savedCount: 0, skippedStaleCount };
    }

    const prepared: Product[] = [];
    for (const p of productsToSend) {
      prepared.push(await resolveCloudinaryImageForProduct(p));
    }

    const CHUNK_SIZE = 40;
    for (let i = 0; i < prepared.length; i += CHUNK_SIZE) {
      const chunk = prepared.slice(i, i + CHUNK_SIZE);
      const res = await adaptiveUpsertChunk(
        client,
        chunk.map((p) => ({
          product: p,
          deleted: false,
          updatedAtMs: Number(p.updatedAt) || Date.now()
        }))
      );
      if (!res.ok) {
        enqueueSupabasePendingSyncIds(prepared.slice(i).map((p) => p.id));
        return { cloudSynced: false, savedCount, skippedStaleCount, error: res.error };
      }
      clearSupabasePendingSyncIds(chunk.map((p) => p.id));
      for (const p of chunk) {
        if (
          p.imageProduct !== undefined ||
          p.image_2 !== undefined ||
          p.imageUsage !== undefined ||
          p.image_3 !== undefined ||
          (Array.isArray(p.additionalImages) && p.additionalImages.length > 0)
        ) {
          const extraRes = await syncProductAdditionalImagesToSupabase(p.id, p);
          if (!extraRes.synced && extraRes.error) {
            console.warn('[kadi_product_images] sync warning on batch push:', extraRes.error);
          }
        }
      }
      savedCount += chunk.length;
    }

    invalidateSupabaseProductsCache();
    return { cloudSynced: true, savedCount, skippedStaleCount };
  } catch (err) {
    enqueueSupabasePendingSyncIds(validProducts.slice(savedCount).map((p) => p.id));
    return {
      cloudSynced: false,
      savedCount,
      skippedStaleCount,
      error: formatSupabaseSyncError(err, true)
    };
  }
}

export async function pushDeletedProductToSupabase(
  snapshot: DeletedProductSnapshot
): Promise<{ success: boolean; error?: string }> {
  const cleanId = String(snapshot?.id || '').trim();
  if (!cleanId) return { success: true };

  removePendingSyncItem(cleanId);
  clearSupabasePendingSyncId(cleanId);
  removeCachedSupabaseProductIds([cleanId]);

  if (!isSupabaseEnabled()) {
    return { success: false, error: 'مزامنة Supabase متوقفة (OFF)' };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { success: false, error: formatSupabaseSyncError('offline', true) };
  }

  const client = getSupabaseClient();
  if (!client) {
    return { success: false, error: 'إعدادات Supabase غير مكتملة' };
  }

  try {
    const { error } = await client
      .from(SUPABASE_PRODUCTS_TABLE)
      .delete()
      .eq('id', cleanId);

    if (error) {
      // Fallback: if hard DELETE is blocked by RLS, ensure the deleted product is unpublished immediately
      const fallbackRes = await client
        .from(SUPABASE_PRODUCTS_TABLE)
        .update({
          is_published: false,
          updated_at: new Date().toISOString()
        })
        .eq('id', cleanId);
      if (fallbackRes.error) {
        return { success: false, error: formatSupabaseSyncError(error.message || error.code, true) };
      }
      void deleteProductAdditionalImagesFromSupabase([cleanId]);
      invalidateSupabaseProductsCache();
      return { success: true };
    }

    clearSupabasePendingSyncId(cleanId);
    removeCachedSupabaseProductIds([cleanId]);
    invalidateSupabaseProductsCache();
    void deleteProductAdditionalImagesFromSupabase([cleanId]);
    return { success: true };
  } catch (err) {
    return { success: false, error: formatSupabaseSyncError(err, true) };
  }
}

export async function pushDeletedProductsBatchToSupabase(
  snapshots: DeletedProductSnapshot[]
): Promise<{ success: boolean; pushed: number; error?: string }> {
  const ids = Array.from(
    new Set((snapshots || []).map((s) => String(s?.id || '').trim()).filter(Boolean))
  );
  if (ids.length === 0) {
    return { success: true, pushed: 0 };
  }

  if (!isSupabaseEnabled()) {
    return { success: false, pushed: 0, error: 'مزامنة Supabase متوقفة (OFF)' };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { success: false, pushed: 0, error: formatSupabaseSyncError('offline', true) };
  }

  const client = getSupabaseClient();
  if (!client) {
    return { success: false, pushed: 0, error: 'إعدادات Supabase غير مكتملة' };
  }

  try {
    const { error } = await client
      .from(SUPABASE_PRODUCTS_TABLE)
      .delete()
      .in('id', ids);

    if (error) {
      return {
        success: false,
        pushed: 0,
        error: formatSupabaseSyncError(error.message || error.code, true)
      };
    }

    clearSupabasePendingSyncIds(ids);
    removeCachedSupabaseProductIds(ids);
    void deleteProductAdditionalImagesFromSupabase(ids);
    return { success: true, pushed: ids.length };
  } catch (err) {
    return { success: false, pushed: 0, error: formatSupabaseSyncError(err, true) };
  }
}

async function selectProductRowsAdaptive(options: {
  filterQuery?: string;
  limit?: number;
  offset?: number;
  order?: string;
  extraHeaders?: Record<string, string>;
  noStore?: boolean;
  excludeCost?: boolean;
}): Promise<{ ok: boolean; rows: Record<string, unknown>[]; error?: string }> {
  const { url, key } = getSupabaseConfig();
  if (!url || !key) {
    return { ok: false, rows: [], error: 'إعدادات Supabase غير مكتملة' };
  }
  const baseUrl = url.replace(/\/+$/, '');
  const headers: Record<string, string> = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    ...(options.extraHeaders || {})
  };

  for (let attempt = 0; attempt < 12; attempt++) {
    const selectStr = buildProductSelectString(true, { excludeCost: options.excludeCost });
    const params: string[] = [`select=${encodeURIComponent(selectStr)}`];
    if (options.filterQuery) params.push(options.filterQuery);
    if (options.order) params.push(`order=${options.order}`);
    if (typeof options.limit === 'number') params.push(`limit=${Math.max(1, options.limit)}`);
    if (typeof options.offset === 'number' && options.offset > 0) {
      params.push(`offset=${Math.max(0, options.offset)}`);
    }

    const endpoint = `${baseUrl}/rest/v1/${SUPABASE_PRODUCTS_TABLE}?${params.join('&')}`;
    const res = await fetchWithTimeout(endpoint, {
      method: 'GET',
      headers,
      ...(options.noStore ? { cache: 'no-store' as RequestCache } : {})
    });

    if (res.ok) {
      const data = await res.json().catch(() => []);
      const rows = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
      return { ok: true, rows };
    }

    const errText = await res.text().catch(() => '');
    const colMatch =
      errText.match(/Could not find (?:the )?['"]([^'"]+)['"] column/i) ||
      errText.match(/column ['"]([^'"]+)['"] does not exist/i) ||
      errText.match(/column [^.]+\.([^ ]+) does not exist/i) ||
      errText.match(/column ([^ ]+) does not exist/i);
    if ((errText.includes('PGRST204') || errText.includes('42703') || colMatch) && colMatch?.[1]) {
      cachedFlavor.disallowedCols.add(colMatch[1].replace(/["']/g, '').trim());
      continue;
    }

    return { ok: false, rows: [], error: formatSupabaseSyncError(errText || `HTTP ${res.status}`, true) };
  }

  return { ok: false, rows: [], error: 'تعذر مطابقة أعمدة جدول kadi_products في Supabase' };
}

/**
 * Fetches exactly 20 products at a time from Supabase (with 10-minute localStorage cache + offline fallback).
 */
export async function fetchProductsPageFromSupabase(options?: {
  page?: number;
  pageSize?: number;
  publishedOnly?: boolean;
  search?: string;
  forceRefresh?: boolean;
}): Promise<{
  success: boolean;
  products: Product[];
  hasMore: boolean;
  page: number;
  pageSize: number;
  fromCache?: boolean;
  error?: string;
}> {
  const page = Math.max(0, Math.floor(options?.page ?? 0));
  const pageSize = Math.min(SUPABASE_PRODUCTS_PAGE_SIZE, Math.max(1, Math.floor(options?.pageSize ?? SUPABASE_PRODUCTS_PAGE_SIZE)));
  const offset = page * pageSize;
  const cacheKey = options?.publishedOnly ? SUPABASE_PUBLISHED_CACHE_KEY : SUPABASE_PRODUCTS_CACHE_KEY;
  const searchClean = (options?.search || '').trim();

  if (!options?.forceRefresh && !searchClean) {
    const freshCache = getCachedSupabaseProducts(cacheKey, { allowExpired: false });
    if (freshCache && (freshCache.complete || freshCache.products.length >= offset + pageSize || !freshCache.hasMore)) {
      const slice = freshCache.products.slice(offset, offset + pageSize);
      return {
        success: true,
        products: slice,
        hasMore: offset + pageSize < freshCache.products.length || freshCache.hasMore,
        page,
        pageSize,
        fromCache: true
      };
    }
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const offlineCache = getCachedSupabaseProducts(cacheKey, { allowExpired: true });
    if (offlineCache) {
      const slice = offlineCache.products.slice(offset, offset + pageSize);
      return {
        success: true,
        products: slice,
        hasMore: offset + pageSize < offlineCache.products.length,
        page,
        pageSize,
        fromCache: true
      };
    }
    return {
      success: false,
      products: [],
      hasMore: false,
      page,
      pageSize,
      error: formatSupabaseSyncError('offline', true)
    };
  }

  const filterParts: string[] = [];
  if (options?.publishedOnly) filterParts.push('is_published=eq.true');
  if (searchClean) {
    filterParts.push(`or=(name.ilike.*${encodeURIComponent(searchClean)}*,barcode.ilike.*${encodeURIComponent(searchClean)}*)`);
  }

  const excludeCost = Boolean(options?.publishedOnly) || isPublicStorefrontContext();

  try {
    const res = await selectProductRowsAdaptive({
      filterQuery: filterParts.length > 0 ? filterParts.join('&') : undefined,
      order: 'id.asc',
      limit: pageSize,
      offset,
      excludeCost
    });

    if (!res.ok) {
      const fallbackCache = getCachedSupabaseProducts(cacheKey, { allowExpired: true });
      if (fallbackCache && !searchClean) {
        return {
          success: true,
          products: fallbackCache.products.slice(offset, offset + pageSize),
          hasMore: offset + pageSize < fallbackCache.products.length,
          page,
          pageSize,
          fromCache: true
        };
      }
      return { success: false, products: [], hasMore: false, page, pageSize, error: res.error };
    }

    detectSchemaFlavorFromRows(res.rows);
    const parsedProducts: Product[] = [];
    for (const row of res.rows) {
      const mapped = mapSupabaseRowToProduct(row, { excludeCost });
      if (mapped.product && !mapped.deleted && !isSyntheticOrDemoProduct(mapped.product)) {
        parsedProducts.push(
          options?.publishedOnly
            ? { ...mapped.product, published: true, is_published: true, costPrice: 0 }
            : excludeCost
            ? { ...mapped.product, costPrice: 0 }
            : mapped.product
        );
      }
    }

    const imageRows = await fetchProductImagesFromSupabase(parsedProducts.map((p) => p.id));
    const hydrated = applyRemoteProductImagesToProducts(parsedProducts, imageRows);
    const hasMore = res.rows.length === pageSize;

    if (!searchClean) {
      const existing = page === 0 ? null : getCachedSupabaseProducts(cacheKey, { allowExpired: true });
      const mergedMap = new Map<string, Product>();
      for (const p of existing?.products || []) {
        if (p?.id) mergedMap.set(p.id, p);
      }
      for (const p of hydrated) {
        if (p?.id) mergedMap.set(p.id, p);
      }
      saveCachedSupabaseProducts(Array.from(mergedMap.values()), cacheKey, {
        complete: !hasMore,
        hasMore
      });
    }

    return {
      success: true,
      products: hydrated,
      hasMore,
      page,
      pageSize,
      fromCache: false
    };
  } catch (err) {
    const fallbackCache = getCachedSupabaseProducts(cacheKey, { allowExpired: true });
    if (fallbackCache && !searchClean) {
      return {
        success: true,
        products: fallbackCache.products.slice(offset, offset + pageSize),
        hasMore: offset + pageSize < fallbackCache.products.length,
        page,
        pageSize,
        fromCache: true
      };
    }
    return {
      success: false,
      products: [],
      hasMore: false,
      page,
      pageSize,
      error: formatSupabaseSyncError(err, true)
    };
  }
}

export async function fetchProductsFromSupabase(options?: {
  noCache?: boolean;
  forceRefresh?: boolean;
  excludeCost?: boolean;
}): Promise<{
  success: boolean;
  products: Product[];
  fromCache?: boolean;
  error?: string;
}> {
  const bypassCache = Boolean(options?.noCache || options?.forceRefresh);
  const excludeCost = Boolean(options?.excludeCost ?? isPublicStorefrontContext());
  const sanitizeList = (list: Product[]) =>
    excludeCost ? list.map((p) => ({ ...p, costPrice: 0 })) : list;

  if (!bypassCache) {
    const cached = getCachedSupabaseProducts(SUPABASE_PRODUCTS_CACHE_KEY, { allowExpired: false });
    if (cached && cached.complete) {
      return { success: true, products: sanitizeList(cached.products), fromCache: true };
    }
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const offlineCache = getCachedSupabaseProducts(SUPABASE_PRODUCTS_CACHE_KEY, { allowExpired: true });
    if (offlineCache) {
      return { success: true, products: sanitizeList(offlineCache.products), fromCache: true };
    }
    return { success: false, products: [], error: formatSupabaseSyncError('offline', true) };
  }

  const { url, key } = getSupabaseConfig();
  if (url && key) {
    try {
      const allRows: Record<string, unknown>[] = [];
      let offset = 0;
      let adaptiveOk = true;
      const MAX_PAGES = 100;
      for (let page = 0; page < MAX_PAGES; page++) {
        const res = await selectProductRowsAdaptive({
          order: 'updated_at.asc,id.asc',
          limit: SUPABASE_DELTA_PAGE_SIZE,
          offset,
          extraHeaders: bypassCache
            ? { 'Cache-Control': 'no-cache, no-store, must-revalidate', Pragma: 'no-cache' }
            : undefined,
          noStore: bypassCache,
          excludeCost
        });
        if (!res.ok) {
          adaptiveOk = false;
          break;
        }
        allRows.push(...res.rows);
        if (res.rows.length < SUPABASE_DELTA_PAGE_SIZE) {
          break;
        }
        offset += SUPABASE_DELTA_PAGE_SIZE;
      }
      if (adaptiveOk) {
        detectSchemaFlavorFromRows(allRows);
        const parsedMap = new Map<string, Product>();
        for (const row of allRows) {
          const mapped = mapSupabaseRowToProduct(row, { excludeCost });
          if (mapped.product && !mapped.deleted && !isSyntheticOrDemoProduct(mapped.product)) {
            parsedMap.set(mapped.product.id, mapped.product);
          }
        }
        const parsedProducts = Array.from(parsedMap.values());
        const imageRows = await fetchProductImagesFromSupabase(
          parsedProducts.map((p) => p.id)
        );
        const finalProducts = sanitizeList(applyRemoteProductImagesToProducts(parsedProducts, imageRows));
        if (!excludeCost) {
          saveCachedSupabaseProducts(finalProducts, SUPABASE_PRODUCTS_CACHE_KEY, {
            complete: true,
            hasMore: false
          });
        }
        return {
          success: true,
          products: finalProducts,
          fromCache: false
        };
      }
    } catch {
      // Fall through to standard client fetch
    }
  }

  const client = getSupabaseClient();
  if (!client) {
    return { success: false, products: [], error: 'إعدادات Supabase غير مكتملة' };
  }

  try {
    const allRows: Record<string, unknown>[] = [];
    let offset = 0;
    const MAX_PAGES = 100;
    for (let page = 0; page < MAX_PAGES; page++) {
      let pageRows: Record<string, unknown>[] = [];
      let pageError: { message?: string; code?: string } | null = null;
      for (let attempt = 0; attempt < 20; attempt++) {
        const rawQuery = client
          .from(SUPABASE_PRODUCTS_TABLE)
          .select(buildProductSelectString(true, { excludeCost }));
        let query: SupabasePagedQuery<Awaited<typeof rawQuery>> = rawQuery as unknown as SupabasePagedQuery<
          Awaited<typeof rawQuery>
        >;
        if (typeof query.order === 'function') {
          query = query.order('updated_at', { ascending: true });
          if (typeof query.order === 'function') {
            query = query.order('id', { ascending: true });
          }
        }
        let pageSupportsRange = false;
        if (typeof query.range === 'function') {
          pageSupportsRange = true;
          query = query.range(offset, offset + SUPABASE_DELTA_PAGE_SIZE - 1);
        }
        const res = await query;
        if (!res.error) {
          pageRows = Array.isArray(res.data) ? (res.data as unknown as Record<string, unknown>[]) : [];
          pageError = null;
          if (!pageSupportsRange) {
            offset = -1;
          }
          break;
        }
        pageError = res.error;
        const missingCol = extractMissingColumnFromSupabaseError(
          res.error.message || '',
          res.error.code || ''
        );
        if (missingCol) {
          addDisallowedProductColumn(missingCol);
          continue;
        }
        break;
      }

      if (pageError) {
        return {
          success: false,
          products: [],
          error: formatSupabaseSyncError(pageError.message || pageError.code, true)
        };
      }

      allRows.push(...pageRows);
      if (pageRows.length < SUPABASE_DELTA_PAGE_SIZE || offset < 0) {
        break;
      }
      offset += SUPABASE_DELTA_PAGE_SIZE;
    }

    detectSchemaFlavorFromRows(allRows);
    const parsedMap = new Map<string, Product>();
    for (const row of allRows) {
      const mapped = mapSupabaseRowToProduct(row, { excludeCost });
      if (mapped.product && !mapped.deleted && !isSyntheticOrDemoProduct(mapped.product)) {
        parsedMap.set(mapped.product.id, mapped.product);
      }
    }
    const parsedProducts = Array.from(parsedMap.values());

    const imageRows = await fetchProductImagesFromSupabase(
      parsedProducts.map((p) => p.id)
    );
    const finalProducts = sanitizeList(applyRemoteProductImagesToProducts(parsedProducts, imageRows));
    if (!excludeCost) {
      saveCachedSupabaseProducts(finalProducts, SUPABASE_PRODUCTS_CACHE_KEY, {
        complete: true,
        hasMore: false
      });
    }
    return {
      success: true,
      products: finalProducts,
      fromCache: false
    };
  } catch (err) {
    return { success: false, products: [], error: formatSupabaseSyncError(err, true) };
  }
}

/**
 * Reads published products (`is_published = true`) with explicit columns and 10-minute cache
 * (unless `forceRefresh`/`noCache` is passed).
 */
let inFlightPublishedProductsFetch: Promise<{
  success: boolean;
  products: Product[];
  count: number;
  fromCache?: boolean;
  error?: string;
}> | null = null;

export async function fetchPublishedProductsFromSupabase(options?: {
  forceRefresh?: boolean;
  noCache?: boolean;
}): Promise<{
  success: boolean;
  products: Product[];
  count: number;
  fromCache?: boolean;
  error?: string;
}> {
  const bypassCache = Boolean(options?.forceRefresh || options?.noCache);
  if (!bypassCache) {
    const cached = getCachedSupabaseProducts(SUPABASE_PUBLISHED_CACHE_KEY, { allowExpired: false });
    if (cached && cached.complete) {
      return {
        success: true,
        products: cached.products,
        count: cached.products.length,
        fromCache: true
      };
    }
    if (inFlightPublishedProductsFetch) {
      return inFlightPublishedProductsFetch;
    }
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const offlineCache = getCachedSupabaseProducts(SUPABASE_PUBLISHED_CACHE_KEY, { allowExpired: true });
    if (offlineCache) {
      return {
        success: true,
        products: offlineCache.products,
        count: offlineCache.products.length,
        fromCache: true
      };
    }
    return {
      success: false,
      products: [],
      count: 0,
      error: formatSupabaseSyncError('offline', true)
    };
  }

  const { url, key } = getSupabaseConfig();
  if (!url || !key) {
    return {
      success: false,
      products: [],
      count: 0,
      error: 'إعدادات Supabase غير مكتملة'
    };
  }

  const run = async () => {
    try {
      const res = await selectProductRowsAdaptive({
        filterQuery: 'is_published=eq.true',
        extraHeaders: bypassCache
          ? { 'Cache-Control': 'no-cache, no-store, must-revalidate', Pragma: 'no-cache' }
          : undefined,
        noStore: bypassCache,
        excludeCost: true
      });

      if (!res.ok) {
        const offlineCache = getCachedSupabaseProducts(SUPABASE_PUBLISHED_CACHE_KEY, { allowExpired: true });
        if (offlineCache) {
          return {
            success: true,
            products: offlineCache.products,
            count: offlineCache.products.length,
            fromCache: true
          };
        }
        return {
          success: false,
          products: [],
          count: 0,
          error: res.error || 'تعذر قراءة المنتجات المنشورة'
        };
      }

      cachedFlavor.disallowedCols.delete('is_published');
      detectSchemaFlavorFromRows(res.rows);
      const parsedProducts: Product[] = [];
      for (const row of res.rows) {
        const mapped = mapSupabaseRowToProduct(row, { excludeCost: true });
        if (mapped.product && !mapped.deleted && !isSyntheticOrDemoProduct(mapped.product)) {
          parsedProducts.push({
            ...mapped.product,
            costPrice: 0,
            published: true,
            is_published: true
          });
        }
      }
      const imageRows = await fetchProductImagesFromSupabase(
        parsedProducts.map((p) => p.id)
      );
      const hydratedProducts = applyRemoteProductImagesToProducts(parsedProducts, imageRows);
      saveCachedSupabaseProducts(hydratedProducts, SUPABASE_PUBLISHED_CACHE_KEY, {
        complete: true,
        hasMore: false
      });
      return {
        success: true,
        products: hydratedProducts,
        count: hydratedProducts.length,
        fromCache: false
      };
    } catch (err) {
      const offlineCache = getCachedSupabaseProducts(SUPABASE_PUBLISHED_CACHE_KEY, { allowExpired: true });
      if (offlineCache) {
        return {
          success: true,
          products: offlineCache.products,
          count: offlineCache.products.length,
          fromCache: true
        };
      }
      return {
        success: false,
        products: [],
        count: 0,
        error: formatSupabaseSyncError(err, true)
      };
    } finally {
      if (inFlightPublishedProductsFetch === promise) {
        inFlightPublishedProductsFetch = null;
      }
    }
  };
  const promise = run();
  if (!bypassCache) {
    inFlightPublishedProductsFetch = promise;
  }
  return promise;
}

let inFlightBestsellersFetch: Promise<{
  success: boolean;
  products: Product[];
  count: number;
  fromCache?: boolean;
  error?: string;
}> | null = null;

/**
 * Fetches ONLY published bestseller products directly from Supabase:
 * `is_published = true AND (sold_count > 0 OR is_bestseller = true) ORDER BY sold_count DESC`.
 * Cached in localStorage for 10 minutes with in-flight deduplication to avoid repeated egress.
 */
export async function fetchBestsellerProductsFromSupabase(options?: {
  forceRefresh?: boolean;
}): Promise<{
  success: boolean;
  products: Product[];
  count: number;
  fromCache?: boolean;
  error?: string;
}> {
  if (!options?.forceRefresh) {
    const cachedPublished = getCachedSupabaseProducts(SUPABASE_PUBLISHED_CACHE_KEY, { allowExpired: false });
    if (cachedPublished && cachedPublished.complete) {
      const sortedCached = filterAndSortBestsellers(cachedPublished.products);
      return { success: true, products: sortedCached, count: sortedCached.length, fromCache: true };
    }
    const cachedBestsellers = getCachedSupabaseProducts(SUPABASE_BESTSELLERS_CACHE_KEY, {
      allowExpired: false
    });
    if (cachedBestsellers) {
      return {
        success: true,
        products: cachedBestsellers.products,
        count: cachedBestsellers.products.length,
        fromCache: true
      };
    }
    if (inFlightBestsellersFetch) {
      return inFlightBestsellersFetch;
    }
  }

  const { url, key } = getSupabaseConfig();
  if (!url || !key) {
    return {
      success: false,
      products: [],
      count: 0,
      error: 'إعدادات Supabase غير مكتملة'
    };
  }

  const run = async () => {
    try {
      const res = await selectProductRowsAdaptive({
        filterQuery: 'is_published=eq.true&or=(sold_count.gt.0,is_bestseller.eq.true)',
        order: 'sold_count.desc',
        limit: SUPABASE_PRODUCTS_PAGE_SIZE,
        excludeCost: true
      });

      if (!res.ok) {
        if (/sold_count|is_bestseller|PGRST204|42703/i.test(res.error || '')) {
          const fallback = await fetchPublishedProductsFromSupabase();
          if (!fallback.success) {
            return fallback;
          }
          const filtered = filterAndSortBestsellers(fallback.products);
          saveCachedSupabaseProducts(filtered, SUPABASE_BESTSELLERS_CACHE_KEY, {
            complete: true,
            hasMore: false
          });
          return { success: true, products: filtered, count: filtered.length, fromCache: false };
        }
        return {
          success: false,
          products: [],
          count: 0,
          error: res.error || 'تعذر قراءة الأكثر مبيعاً'
        };
      }

      cachedFlavor.disallowedCols.delete('sold_count');
      cachedFlavor.disallowedCols.delete('is_bestseller');
      detectSchemaFlavorFromRows(res.rows);
      const parsedProducts: Product[] = [];
      for (const row of res.rows) {
        const mapped = mapSupabaseRowToProduct(row, { excludeCost: true });
        if (mapped.product && !mapped.deleted && !isSyntheticOrDemoProduct(mapped.product)) {
          parsedProducts.push({
            ...mapped.product,
            costPrice: 0,
            published: true,
            is_published: true
          });
        }
      }
      const imageRows = await fetchProductImagesFromSupabase(
        parsedProducts.map((p) => p.id)
      );
      const hydratedProducts = applyRemoteProductImagesToProducts(parsedProducts, imageRows);
      const sorted = filterAndSortBestsellers(hydratedProducts);
      saveCachedSupabaseProducts(sorted, SUPABASE_BESTSELLERS_CACHE_KEY, {
        complete: true,
        hasMore: false
      });
      return {
        success: true,
        products: sorted,
        count: sorted.length,
        fromCache: false
      };
    } catch (err) {
      return {
        success: false,
        products: [],
        count: 0,
        error: formatSupabaseSyncError(err, true)
      };
    } finally {
      if (inFlightBestsellersFetch === promise) {
        inFlightBestsellersFetch = null;
      }
    }
  };
  const promise = run();
  if (!options?.forceRefresh) {
    inFlightBestsellersFetch = promise;
  }
  return promise;
}

/**
 * Toggles `is_bestseller` manually for a single product directly in Supabase `kadi_products`.
 */
export async function setProductBestsellerInSupabase(
  productId: string,
  isBestseller: boolean
): Promise<{ success: boolean; error?: string }> {
  const cleanId = String(productId || '').trim();
  if (!cleanId) {
    return { success: false, error: 'معرف المنتج غير صالح' };
  }
  const { url, key } = getSupabaseConfig();
  if (!url || !key) {
    return { success: false, error: 'إعدادات Supabase غير مكتملة' };
  }

  const baseUrl = url.replace(/\/+$/, '');
  try {
    const endpoint = `${baseUrl}/rest/v1/${SUPABASE_PRODUCTS_TABLE}?id=eq.${encodeURIComponent(cleanId)}`;
    const res = await fetchWithTimeout(endpoint, {
      method: 'PATCH',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
        'Cache-Control': 'no-cache, no-store, must-revalidate'
      },
      body: JSON.stringify({
        is_bestseller: Boolean(isBestseller),
        updated_at: new Date().toISOString()
      }),
      cache: 'no-store'
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return {
        success: false,
        error: formatSupabaseSyncError(errText || `HTTP ${res.status}`, true)
      };
    }

    cachedFlavor.disallowedCols.delete('is_bestseller');
    invalidateSupabaseProductsCache();
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: formatSupabaseSyncError(err, true)
    };
  }
}

/**
 * Bulk-publishes all rows in Supabase `kadi_products` (`UPDATE kadi_products SET is_published = true`).
 * Uses `return=minimal` to avoid downloading large image payloads, then invalidates cache.
 */
export async function publishAllProductsInSupabase(): Promise<{
  success: boolean;
  error?: string;
}> {
  const { url, key } = getSupabaseConfig();
  if (!url || !key) {
    return {
      success: false,
      error: 'إعدادات Supabase غير مكتملة'
    };
  }

  const baseUrl = url.replace(/\/+$/, '');
  try {
    const endpoint = `${baseUrl}/rest/v1/${SUPABASE_PRODUCTS_TABLE}?id=not.is.null`;
    const res = await fetchWithTimeout(endpoint, {
      method: 'PATCH',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
        'Cache-Control': 'no-cache, no-store, must-revalidate'
      },
      body: JSON.stringify({
        is_published: true,
        updated_at: new Date().toISOString()
      }),
      cache: 'no-store'
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return {
        success: false,
        error: formatSupabaseSyncError(errText || `HTTP ${res.status}`, true)
      };
    }

    cachedFlavor.disallowedCols.delete('is_published');
    invalidateSupabaseProductsCache();
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: formatSupabaseSyncError(err, true)
    };
  }
}

/**
 * Unpublishes a single product in Supabase `kadi_products` via direct PATCH (`is_published = false`, `updated_at = now`).
 * Never fetches the full table beforehand and uses `Prefer: return=minimal`.
 */
export async function unpublishSingleProductInSupabase(
  productId: string
): Promise<{ success: boolean; error?: string }> {
  const cleanId = String(productId || '').trim();
  if (!cleanId) {
    return { success: false, error: 'معرف المنتج غير صالح' };
  }
  if (!isSupabaseEnabled()) {
    return { success: false, error: 'مزامنة Supabase متوقفة (OFF)' };
  }
  const { url, key } = getSupabaseConfig();
  if (!url || !key) {
    return { success: false, error: 'إعدادات Supabase غير مكتملة' };
  }

  const baseUrl = url.replace(/\/+$/, '');
  try {
    const endpoint = `${baseUrl}/rest/v1/${SUPABASE_PRODUCTS_TABLE}?id=eq.${encodeURIComponent(cleanId)}`;
    const nowIso = new Date().toISOString();
    const res = await fetchWithTimeout(endpoint, {
      method: 'PATCH',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
        'Cache-Control': 'no-cache, no-store, must-revalidate'
      },
      body: JSON.stringify({
        is_published: false,
        updated_at: nowIso
      }),
      cache: 'no-store'
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return {
        success: false,
        error: formatSupabaseSyncError(errText || `HTTP ${res.status}`, true)
      };
    }

    invalidateSupabaseProductsCache();
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: formatSupabaseSyncError(err, true)
    };
  }
}

/**
 * Reads single-row store settings from Supabase table `store_settings`
 * with explicit column selection and 10-minute cache (unless `noCache`/`forceRefresh` is passed).
 */
let inFlightStoreSettingsFetch: Promise<{
  success: boolean;
  settings?: SupabaseStoreSettings;
  error?: string;
}> | null = null;

export async function fetchStoreSettingsFromSupabase(options?: {
  noCache?: boolean;
  forceRefresh?: boolean;
}): Promise<{
  success: boolean;
  settings?: SupabaseStoreSettings;
  error?: string;
}> {
  const bypassCache = Boolean(options?.noCache || options?.forceRefresh);
  if (!bypassCache) {
    const cached = getCachedStoreSettings();
    if (cached) {
      return { success: true, settings: cached };
    }
    if (inFlightStoreSettingsFetch) {
      return inFlightStoreSettingsFetch;
    }
  }

  const { url, key } = getSupabaseConfig();
  if (!url || !key) {
    return { success: false, error: 'إعدادات Supabase غير مكتملة' };
  }

  const run = async () => {
    try {
      let row: Record<string, unknown> | null = null;
      for (let attempt = 0; attempt < 8; attempt++) {
        const selectCols = encodeURIComponent(buildStoreSettingsSelectString());
        const endpoint = `${url.replace(/\/+$/, '')}/rest/v1/${SUPABASE_STORE_SETTINGS_TABLE}?select=${selectCols}&limit=1`;
        const res = await fetchWithTimeout(endpoint, {
          method: 'GET',
          headers: {
            apikey: key,
            Authorization: `Bearer ${key}`,
            ...(bypassCache
              ? { 'Cache-Control': 'no-cache, no-store, must-revalidate', Pragma: 'no-cache' }
              : {})
          },
          ...(bypassCache ? { cache: 'no-store' as RequestCache } : {})
        });

        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          const colMatch =
            errText.match(/Could not find (?:the )?['"]([^'"]+)['"] column/i) ||
            errText.match(/column ['"]([^'"]+)['"] does not exist/i) ||
            errText.match(/column [^.]+\.([^ ]+) does not exist/i) ||
            errText.match(/column ([^ ]+) does not exist/i);
          if ((errText.includes('PGRST204') || errText.includes('42703') || colMatch) && colMatch?.[1]) {
            cachedDisallowedSettingsCols.add(colMatch[1].replace(/["']/g, '').trim());
            continue;
          }
          return { success: false, error: `Supabase store_settings query error: ${res.status} ${errText}` };
        }

        const data = await res.json().catch(() => null);
        row = Array.isArray(data) && data.length > 0 ? (data[0] as Record<string, unknown>) : null;
        break;
      }

      if (!row) {
        return { success: true, settings: undefined };
      }

      const parsed: SupabaseStoreSettings = {
        store_name: String(row.store_name ?? row.storeName ?? row.name ?? '').trim(),
        phone: String(row.phone ?? row.storePhone ?? row.whatsappBusinessPhone ?? '').trim(),
        whatsapp_catalog_phone: String(
          row.whatsapp_catalog_phone ?? row.whatsappCatalogPhone ?? ''
        ).trim(),
        address: String(row.address ?? row.storeAddress ?? '').trim(),
        cover_image_url: String(row.cover_image_url ?? row.coverImageUrl ?? row.website_image ?? row.websiteImage ?? '').trim(),
        logo_url: String(row.logo_url ?? row.logoUrl ?? row.store_logo ?? row.storeLogo ?? '').trim(),
        hawl_start_hijri: String(
          row.hawl_start_hijri ?? row.zakat_hawl_start_hijri ?? row.hawlStartHijri ?? ''
        ).trim(),
        hawl_start_date: String(
          row.hawl_start_date ?? row.zakat_hawl_start_date ?? row.hawlStartDate ?? ''
        ).trim(),
        nisab_type:
          row.nisab_type === 'silver' || row.zakat_nisab_type === 'silver'
            ? 'silver'
            : row.nisab_type === 'gold' || row.zakat_nisab_type === 'gold'
            ? 'gold'
            : undefined,
        gold_price:
          row.gold_price !== undefined && row.gold_price !== null && Number.isFinite(Number(row.gold_price))
            ? Math.max(0, Number(row.gold_price))
            : undefined,
        silver_price:
          row.silver_price !== undefined && row.silver_price !== null && Number.isFinite(Number(row.silver_price))
            ? Math.max(0, Number(row.silver_price))
            : undefined,
        updated_at: (row.updated_at ?? row.updatedAt) as string | number | undefined
      };

      saveCachedStoreSettings(parsed);
      return { success: true, settings: parsed };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : String(err) };
    } finally {
      if (inFlightStoreSettingsFetch === promise) {
        inFlightStoreSettingsFetch = null;
      }
    }
  };
  const promise = run();
  if (!bypassCache) {
    inFlightStoreSettingsFetch = promise;
  }
  return promise;
}

async function resolveCloudinaryStorePhoto(
  src?: string,
  kind: 'cover' | 'logo' = 'cover'
): Promise<string> {
  const clean = (src || '').trim();
  if (!clean) return '';
  if (/^https?:\/\//i.test(clean)) return clean;
  if (!clean.startsWith('data:image/')) return '';

  const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
  if (isOnline && getCloudinaryEnvStatus().isReady) {
    try {
      const uploaded = await uploadProductImageToCloudinary({
        fileOrDataUrl: clean,
        barcode: `store_${kind}`,
        productId: `store_${kind}_photo`
      });
      if (uploaded?.image_url) {
        return uploaded.image_url;
      }
    } catch (err) {
      console.warn(`Failed to upload store ${kind} photo to Cloudinary:`, err);
    }
  }
  return '';
}

/**
 * Saves or updates single-row store settings directly in Supabase table `store_settings`:
 * (store_name, phone, address, cover_image_url, logo_url).
 * Base64 photos are automatically converted & uploaded to Cloudinary first so URLs are durable.
 */
export async function pushStoreSettingsToSupabase(
  settingsInput: Partial<StoreSettings>
): Promise<{
  success: boolean;
  error?: string;
  settings?: SupabaseStoreSettings;
  hawlColumnSupported?: boolean;
}> {
  const { url, key } = getSupabaseConfig();
  if (!url || !key) {
    return { success: false, error: 'إعدادات Supabase غير مكتملة' };
  }

  const hasCoverField =
    settingsInput.cover_image_url !== undefined || settingsInput.websiteImage !== undefined;
  const hasLogoField =
    settingsInput.logo_url !== undefined || settingsInput.storeLogo !== undefined;
  const hasStoreNameField = settingsInput.storeName !== undefined;
  const hasPhoneField =
    settingsInput.phone !== undefined || settingsInput.whatsappBusinessPhone !== undefined;
  const hasWhatsappCatalogPhoneField = settingsInput.whatsappCatalogPhone !== undefined;
  const hasAddressField = settingsInput.address !== undefined;
  const hasHawlHijriField = settingsInput.zakatHawlStartHijri !== undefined;
  const hasHawlDateField = settingsInput.zakatHawlStartDate !== undefined;
  const hasNisabTypeField = settingsInput.zakatNisabType !== undefined;
  const hasGoldPriceField = settingsInput.goldPricePerGram !== undefined;
  const hasSilverPriceField = settingsInput.silverPricePerGram !== undefined;

  if (hasWhatsappCatalogPhoneField) {
    cachedDisallowedSettingsCols.delete('whatsapp_catalog_phone');
  }

  const rawCover = settingsInput.cover_image_url || settingsInput.websiteImage || '';
  const rawLogo = settingsInput.logo_url || settingsInput.storeLogo || '';

  const [coverUrl, logoUrl] = await Promise.all([
    hasCoverField ? resolveCloudinaryStorePhoto(rawCover, 'cover') : Promise.resolve(''),
    hasLogoField ? resolveCloudinaryStorePhoto(rawLogo, 'logo') : Promise.resolve('')
  ]);

  const disallowedCols = new Set<string>();

  for (let attempt = 0; attempt < 12; attempt++) {
    try {
      const getRes = await fetch(
        `${url.replace(/\/+$/, '')}/rest/v1/${SUPABASE_STORE_SETTINGS_TABLE}?select=${encodeURIComponent(buildStoreSettingsSelectString())}&limit=1`,
        {
          method: 'GET',
          headers: {
            apikey: key,
            Authorization: `Bearer ${key}`,
            'Cache-Control': 'no-cache, no-store'
          },
          cache: 'no-store'
        }
      );

      let existingRow: Record<string, any> | null = null;
      if (getRes.ok) {
        const existingData = await getRes.json().catch(() => null);
        if (Array.isArray(existingData) && existingData.length > 0) {
          existingRow = existingData[0];
        }
      }

      const resolvedStoreName = hasStoreNameField
        ? String(settingsInput.storeName || '').trim()
        : String(existingRow?.store_name || 'Kadi POS').trim() || 'Kadi POS';
      const resolvedPhone = hasPhoneField
        ? String(settingsInput.phone || settingsInput.whatsappBusinessPhone || '').trim()
        : String(existingRow?.phone || '').trim();
      const resolvedAddress = hasAddressField
        ? String(settingsInput.address || '').trim()
        : String(existingRow?.address || '').trim();
      const resolvedCover = hasCoverField
        ? coverUrl || (rawCover.startsWith('https://') ? rawCover : '')
        : String(existingRow?.cover_image_url || '').trim();
      const resolvedLogo = hasLogoField
        ? logoUrl || (rawLogo.startsWith('https://') ? rawLogo : '')
        : String(existingRow?.logo_url || '').trim();

      const baseRow: Record<string, string | number> = {
        store_name: resolvedStoreName,
        phone: resolvedPhone,
        address: resolvedAddress,
        cover_image_url: resolvedCover,
        logo_url: resolvedLogo
      };

      if (hasWhatsappCatalogPhoneField) {
        const rawWa = String(settingsInput.whatsappCatalogPhone || '').trim();
        baseRow.whatsapp_catalog_phone = rawWa;
      }
      if (hasHawlHijriField) {
        baseRow.hawl_start_hijri = String(settingsInput.zakatHawlStartHijri || '').trim();
      }
      if (hasHawlDateField) {
        baseRow.hawl_start_date = String(settingsInput.zakatHawlStartDate || '').trim();
      }
      if (hasNisabTypeField) {
        baseRow.nisab_type = settingsInput.zakatNisabType === 'silver' ? 'silver' : 'gold';
      }
      if (hasGoldPriceField) {
        baseRow.gold_price = Math.max(0, Number(settingsInput.goldPricePerGram) || 0);
      }
      if (hasSilverPriceField) {
        baseRow.silver_price = Math.max(0, Number(settingsInput.silverPricePerGram) || 0);
      }

      const payloadRow: Record<string, string | number> = {};
      for (const [k, v] of Object.entries(baseRow)) {
        if (!disallowedCols.has(k)) {
          payloadRow[k] = v;
        }
      }

      let saveRes: Response;
      if (existingRow && existingRow.id !== undefined) {
        saveRes = await fetch(
          `${url.replace(/\/+$/, '')}/rest/v1/${SUPABASE_STORE_SETTINGS_TABLE}?id=eq.${encodeURIComponent(existingRow.id)}`,
          {
            method: 'PATCH',
            headers: {
              apikey: key,
              Authorization: `Bearer ${key}`,
              'Content-Type': 'application/json',
              Prefer: 'return=representation'
            },
            body: JSON.stringify(payloadRow)
          }
        );
      } else {
        saveRes = await fetch(
          `${url.replace(/\/+$/, '')}/rest/v1/${SUPABASE_STORE_SETTINGS_TABLE}`,
          {
            method: 'POST',
            headers: {
              apikey: key,
              Authorization: `Bearer ${key}`,
              'Content-Type': 'application/json',
              Prefer: 'return=representation'
            },
            body: JSON.stringify(payloadRow)
          }
        );
      }

      if (saveRes.ok) {
        const hawlColumnSupported =
          !disallowedCols.has('hawl_start_hijri') && !disallowedCols.has('hawl_start_date');
        const savedSettings: SupabaseStoreSettings = {
          store_name: String(payloadRow.store_name ?? ''),
          phone: String(payloadRow.phone ?? ''),
          ...(payloadRow.whatsapp_catalog_phone !== undefined
            ? { whatsapp_catalog_phone: String(payloadRow.whatsapp_catalog_phone) }
            : {}),
          address: String(payloadRow.address ?? ''),
          cover_image_url: String(payloadRow.cover_image_url ?? ''),
          logo_url: String(payloadRow.logo_url ?? ''),
          ...(payloadRow.hawl_start_hijri !== undefined
            ? { hawl_start_hijri: String(payloadRow.hawl_start_hijri) }
            : {}),
          ...(payloadRow.hawl_start_date !== undefined
            ? { hawl_start_date: String(payloadRow.hawl_start_date) }
            : {}),
          ...(payloadRow.nisab_type !== undefined
            ? { nisab_type: payloadRow.nisab_type === 'silver' ? 'silver' : 'gold' }
            : {}),
          ...(payloadRow.gold_price !== undefined
            ? { gold_price: Number(payloadRow.gold_price) }
            : {}),
          ...(payloadRow.silver_price !== undefined
            ? { silver_price: Number(payloadRow.silver_price) }
            : {})
        };
        saveCachedStoreSettings(savedSettings);
        return {
          success: true,
          hawlColumnSupported,
          settings: savedSettings
        };
      }

      const errText = await saveRes.text().catch(() => '');
      if (errText.includes('PGRST204') || errText.includes('Could not find the') || errText.includes('column')) {
        const match = errText.match(/Could not find the '([^']+)' column/i);
        if (match && match[1]) {
          disallowedCols.add(match[1]);
          continue;
        }
      }

      return {
        success: false,
        error: `Supabase store_settings error (${saveRes.status}): ${errText}`
      };
    } catch (netErr) {
      return { success: false, error: netErr instanceof Error ? netErr.message : String(netErr) };
    }
  }

  return { success: false, error: 'تعذر مطابقة أعمدة store_settings في Supabase' };
}

export async function pushZakatHawlStartToSupabase(params: {
  hawlStartHijri: string;
  hawlStartDate: string;
  fallbackStoreSettings?: Partial<StoreSettings>;
}): Promise<{
  success: boolean;
  persistedInSupabase: boolean;
  error?: string;
}> {
  const res = await pushStoreSettingsToSupabase({
    ...(params.fallbackStoreSettings || {}),
    zakatHawlStartHijri: params.hawlStartHijri,
    zakatHawlStartDate: params.hawlStartDate
  });
  return {
    success: res.success,
    persistedInSupabase: Boolean(res.success && res.hawlColumnSupported !== false),
    error: res.error
  };
}

export async function pushZakatNisabToSupabase(params: {
  nisabType: 'gold' | 'silver';
  goldPrice: number;
  silverPrice: number;
  fallbackStoreSettings?: Partial<StoreSettings>;
}): Promise<{
  success: boolean;
  error?: string;
}> {
  const res = await pushStoreSettingsToSupabase({
    ...(params.fallbackStoreSettings || {}),
    zakatNisabType: params.nisabType,
    goldPricePerGram: Math.max(0, Number(params.goldPrice) || 0),
    silverPricePerGram: Math.max(0, Number(params.silverPrice) || 0)
  });
  return {
    success: res.success,
    error: res.error
  };
}

export async function syncProductsWithSupabase(params: {
  localProducts: Product[];
  localDeletedMap: DeletedProductInput;
  fullSync?: boolean;
  allowRemoteDeletes?: boolean;
}): Promise<SupabaseSyncResult> {
  const syncedAt = new Date().toISOString();
  const savedWatermark = getSupabaseLastSyncedAt();
  const knownRemoteTotal = getKnownRemoteProductTotal();
  const localDeletedCount = Object.keys(params.localDeletedMap || {}).length;
  const incompleteCatalogDetected =
    params.localProducts.length === 0 ||
    (knownRemoteTotal > 0 && params.localProducts.length + localDeletedCount < knownRemoteTotal) ||
    !hasPullV145Verified();
  const useDelta = !params.fullSync && Boolean(savedWatermark) && !incompleteCatalogDetected;
  const syncMode: 'full' | 'delta' = useDelta ? 'delta' : 'full';
  const savedWatermarkMs = savedWatermark ? Date.parse(savedWatermark) : 0;
  const deltaCutoffMs = useDelta ? Math.max(0, savedWatermarkMs - SUPABASE_DELTA_OVERLAP_MS) : 0;
  const deltaCutoffIso = useDelta ? new Date(deltaCutoffMs).toISOString() : '';
  const beforeLocalCount = params.localProducts.length;

  if (!isSupabaseEnabled()) {
    return {
      success: false,
      mergedProducts: params.localProducts,
      newlyDeletedIds: [],
      newlyDeletedItems: [],
      clearedLocalDeletedIds: [],
      pushedCount: 0,
      deletedPushedCount: 0,
      pulledCount: 0,
      beforeLocalCount,
      afterLocalCount: beforeLocalCount,
      newlyAddedCount: 0,
      updatedCount: 0,
      hiddenDeletedCount: 0,
      remoteActiveCount: knownRemoteTotal > 0 ? knownRemoteTotal : null,
      syncedAt,
      syncMode,
      serverMaxUpdatedAt: savedWatermark,
      error: 'مزامنة Supabase متوقفة (OFF)'
    };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      success: false,
      mergedProducts: params.localProducts,
      newlyDeletedIds: [],
      newlyDeletedItems: [],
      clearedLocalDeletedIds: [],
      pushedCount: 0,
      deletedPushedCount: 0,
      pulledCount: 0,
      beforeLocalCount,
      afterLocalCount: beforeLocalCount,
      newlyAddedCount: 0,
      updatedCount: 0,
      hiddenDeletedCount: 0,
      remoteActiveCount: knownRemoteTotal > 0 ? knownRemoteTotal : null,
      syncedAt,
      syncMode,
      serverMaxUpdatedAt: savedWatermark,
      error: 'أوفلاين: التغييرات محفوظة محلياً في kadi_db وستتزامن تلقائياً عند عودة الإنترنت'
    };
  }

  const client = getSupabaseClient();
  if (!client) {
    return {
      success: false,
      mergedProducts: params.localProducts,
      newlyDeletedIds: [],
      newlyDeletedItems: [],
      clearedLocalDeletedIds: [],
      pushedCount: 0,
      deletedPushedCount: 0,
      pulledCount: 0,
      beforeLocalCount,
      afterLocalCount: beforeLocalCount,
      newlyAddedCount: 0,
      updatedCount: 0,
      hiddenDeletedCount: 0,
      remoteActiveCount: knownRemoteTotal > 0 ? knownRemoteTotal : null,
      syncedAt,
      syncMode,
      serverMaxUpdatedAt: savedWatermark,
      error: 'إعدادات Supabase غير مكتملة'
    };
  }

  // 1. Keep local Base64 images strictly local (Cloudinary URLs only for Supabase)
  const localPreparedProducts = params.localProducts;

  // 2. PULL FIRST: Fetch rows from Supabase `kadi_products` BEFORE flushing or pushing any local changes.
  //    This guarantees Supabase's authoritative timestamps are compared before anything is written remotely.
  const remoteRowsById = new Map<string, Record<string, unknown>>();
  const remoteRowsNoId: Record<string, unknown>[] = [];
  let totalFetchedRowCount = 0;

  try {
    let offset = 0;
    const MAX_PAGES = 100;
    for (let page = 0; page < MAX_PAGES; page++) {
      let pageRows: Record<string, unknown>[] = [];
      let supportsRange = false;
      let pageError: { message?: string; code?: string } | null = null;

      for (let attempt = 0; attempt < 20; attempt++) {
        const selectStr = buildProductSelectString(true);
        const baseQuery = client
          .from(SUPABASE_PRODUCTS_TABLE)
          .select(selectStr);

        const filteredQuery =
          useDelta && deltaCutoffIso
            ? baseQuery.gt('updated_at', deltaCutoffIso)
            : baseQuery;

        let pagedQuery: SupabasePagedQuery<Awaited<typeof baseQuery>> =
          filteredQuery as unknown as SupabasePagedQuery<Awaited<typeof baseQuery>>;

        if (typeof pagedQuery.order === 'function') {
          pagedQuery = pagedQuery.order('updated_at', { ascending: true });
          if (typeof pagedQuery.order === 'function') {
            pagedQuery = pagedQuery.order('id', { ascending: true });
          }
        }
        if (typeof pagedQuery.range === 'function') {
          supportsRange = true;
          pagedQuery = pagedQuery.range(offset, offset + SUPABASE_DELTA_PAGE_SIZE - 1);
        }

        const res = await pagedQuery;
        if (!res.error) {
          pageRows = Array.isArray(res.data)
            ? (res.data as unknown as Record<string, unknown>[])
            : [];
          pageError = null;
          break;
        }

        pageError = res.error;
        const missingCol = extractMissingColumnFromSupabaseError(
          res.error.message || '',
          res.error.code || ''
        );
        if (missingCol) {
          addDisallowedProductColumn(missingCol);
          continue;
        }
        break;
      }

      if (pageError) {
        return {
          success: false,
          mergedProducts: localPreparedProducts,
          newlyDeletedIds: [],
          newlyDeletedItems: [],
          clearedLocalDeletedIds: [],
          pushedCount: 0,
          deletedPushedCount: 0,
          pulledCount: totalFetchedRowCount,
          beforeLocalCount,
          afterLocalCount: beforeLocalCount,
          newlyAddedCount: 0,
          updatedCount: 0,
          hiddenDeletedCount: 0,
          remoteActiveCount: knownRemoteTotal > 0 ? knownRemoteTotal : null,
          syncedAt,
          syncMode,
          serverMaxUpdatedAt: savedWatermark,
          error: formatSupabaseSyncError(pageError.message || pageError.code, true)
        };
      }

      totalFetchedRowCount += pageRows.length;
      for (const row of pageRows) {
        const rid = String(row?.id ?? '').trim();
        if (rid) {
          remoteRowsById.set(rid, row);
        } else {
          remoteRowsNoId.push(row);
        }
      }

      if (pageRows.length < SUPABASE_DELTA_PAGE_SIZE || !supportsRange) {
        break;
      }
      offset += SUPABASE_DELTA_PAGE_SIZE;
    }

    // If Delta pull skipped any IDs that are waiting in local pending queues, fetch ONLY those IDs
    // read-only so we never blindly assume a queued item is newer than Supabase.
    const pendingBeforePull = loadPendingSyncQueue();
    const pendingIdsBeforePull = loadSupabasePendingSyncIds();
    if (useDelta) {
      const missingPendingIds = Array.from(
        new Set([...pendingBeforePull.map((p) => p.id), ...pendingIdsBeforePull])
      ).filter((id) => !remoteRowsById.has(id));
      if (missingPendingIds.length > 0) {
        try {
          const { data: extraRemoteRows, error: extraErr } = await client
            .from(SUPABASE_PRODUCTS_TABLE)
            .select(buildProductSelectString(true))
            .in('id', missingPendingIds);
          if (!extraErr && Array.isArray(extraRemoteRows)) {
            for (const row of extraRemoteRows as unknown as Record<string, unknown>[]) {
              const rid = String(row?.id ?? '').trim();
              if (rid && !remoteRowsById.has(rid)) {
                remoteRowsById.set(rid, row);
              }
            }
          }
        } catch {
          // Non-fatal
        }
      }
    }
  } catch (err) {
    return {
      success: false,
      mergedProducts: localPreparedProducts,
      newlyDeletedIds: [],
      newlyDeletedItems: [],
      clearedLocalDeletedIds: [],
      pushedCount: 0,
      deletedPushedCount: 0,
      pulledCount: totalFetchedRowCount,
      beforeLocalCount,
      afterLocalCount: beforeLocalCount,
      newlyAddedCount: 0,
      updatedCount: 0,
      hiddenDeletedCount: 0,
      remoteActiveCount: knownRemoteTotal > 0 ? knownRemoteTotal : null,
      syncedAt,
      syncMode,
      serverMaxUpdatedAt: savedWatermark,
      error: formatSupabaseSyncError(err, true)
    };
  }

  // 2b. Check & safely flush pending queue against ALREADY-PULLED remote rows (stale phone edits are skipped, not pushed!)
  const skippedStaleIdsSet = new Set<string>();
  const flushedProductsById = new Map<string, Product>();

  if (loadPendingSyncQueue().length > 0) {
    const flushRes = await flushPendingSyncQueue(localPreparedProducts, {
      remoteRowsMap: remoteRowsById
    });
    for (const sid of flushRes.skippedStaleIds || []) {
      skippedStaleIdsSet.add(sid);
    }
    for (const p of flushRes.updatedProducts) {
      if (p?.id) flushedProductsById.set(p.id, p);
    }
  }

  // Also drop any stale bare pending IDs (`kadi_supabase_pending_sync_ids_v1`) that are older/equal to Supabase
  const localById = new Map(localPreparedProducts.map((p) => [p.id, p]));
  const staleBareIds: string[] = [];
  for (const pid of loadSupabasePendingSyncIds()) {
    const remRow = remoteRowsById.get(pid);
    if (!remRow) continue;
    const localProd = localById.get(pid);
    if (!localProd) {
      staleBareIds.push(pid);
      continue;
    }
    const check = isPendingQueueItemStaleAgainstRemote(
      localProd.updatedAt,
      localProd.updatedAt,
      localProd.syncVersion,
      remRow
    );
    if (check.stale) {
      staleBareIds.push(pid);
    }
  }
  if (staleBareIds.length > 0) {
    clearSupabasePendingSyncIds(staleBareIds);
    for (const sid of staleBareIds) {
      skippedStaleIdsSet.add(sid);
    }
    notifyPendingSyncChanged();
  }
  const skippedStaleCount = skippedStaleIdsSet.size;

  const remainingPendingQueue = loadPendingSyncQueue();
  const remainingPendingById = new Map(remainingPendingQueue.map((item) => [item.id, item]));

  const remoteRows: Record<string, unknown>[] = [
    ...Array.from(remoteRowsById.values()),
    ...remoteRowsNoId
  ];

  detectSchemaFlavorFromRows(remoteRows);

  // Track the maximum `updated_at` returned strictly by the server (never phone clock)
  let maxServerUpdatedAtMs = 0;
  let remoteActiveInPullCount = 0;
  for (const row of remoteRows) {
    const rawTs = row?.updated_at ?? row?.updatedAt;
    const ms = parseTimestampMs(rawTs);
    if (Number.isFinite(ms) && ms > maxServerUpdatedAtMs) {
      maxServerUpdatedAtMs = ms;
    }
    const mapped = mapSupabaseRowToProduct(row);
    if (!mapped.deleted && mapped.product && !isSyntheticOrDemoProduct(mapped.product)) {
      remoteActiveInPullCount += 1;
    }
  }

  // Only shield an item still in `pending_sync` from being overwritten by a remote row if the pending item
  // is ACTUALLY newer than that remote row (never shield a stale pending item over a newer Supabase row).
  const safeRemoteRows =
    remainingPendingById.size > 0
      ? remoteRows.filter((row) => {
          const rid = String(row?.id ?? '').trim();
          const pendingItem = rid ? remainingPendingById.get(rid) : undefined;
          if (!pendingItem) return true;
          const staleCheck = isPendingQueueItemStaleAgainstRemote(
            pendingItem.updated_at,
            pendingItem.queuedAt,
            pendingItem.syncVersion,
            row
          );
          return staleCheck.stale;
        })
      : remoteRows;

  // Apply any freshly-synced or freshly-refreshed products from queue flush onto local input before merging
  const effectiveLocalProducts =
    flushedProductsById.size > 0
      ? localPreparedProducts.map((p) => flushedProductsById.get(p.id) || p)
      : localPreparedProducts;

  // 3. Merge offline-first local state + deletion tombstones with remote rows
  const merged = mergeLocalAndSupabaseProducts({
    localProducts: effectiveLocalProducts,
    remoteRows: safeRemoteRows,
    localDeletedMap: params.localDeletedMap,
    isDelta: useDelta,
    deltaCutoffMs: useDelta ? deltaCutoffMs : undefined
  });

  // Safety guarantee: sync MUST NOT delete products in Supabase unless explicitly permitted (`allowRemoteDeletes: true`)
  let deletedPushedCount = 0;
  if (params.allowRemoteDeletes === true && merged.deletedToPush.length > 0) {
    const delRes = await pushDeletedProductsBatchToSupabase(merged.deletedToPush);
    if (delRes.success) {
      deletedPushedCount = delRes.pushed;
    }
  }

  // Only push pending offline product IDs when genuinely newer than remote (or absent remotely during full sync)
  const pendingIds = new Set(loadSupabasePendingSyncIds());
  const pushIdSet = new Set(merged.productsToPush.map((p) => p.id));
  const extraPendingProducts = merged.mergedProducts.filter((p) => {
    if (!pendingIds.has(p.id) || pushIdSet.has(p.id)) return false;
    const remRow = remoteRowsById.get(p.id);
    if (!remRow) {
      return !useDelta;
    }
    const check = isPendingQueueItemStaleAgainstRemote(p.updatedAt, p.updatedAt, p.syncVersion, remRow);
    return !check.stale;
  });
  const allProductsToPush = [...merged.productsToPush, ...extraPendingProducts];

  const preparedToPush: Product[] = [];
  for (const p of allProductsToPush) {
    preparedToPush.push(await resolveCloudinaryImageForProduct(p));
  }

  const recordsToPush: Array<{
    product: Partial<Product> & { id: string };
    deleted: boolean;
    updatedAtMs: number;
  }> = preparedToPush.map((p) => ({
    product: p,
    deleted: false,
    updatedAtMs: Number(p.updatedAt) || Date.now()
  }));

  // 4. Push ONLY verified newer/missing writes to Supabase `kadi_products`
  const CHUNK_SIZE = 40;
  for (let i = 0; i < recordsToPush.length; i += CHUNK_SIZE) {
    const chunk = recordsToPush.slice(i, i + CHUNK_SIZE);
    const pushRes = await adaptiveUpsertChunk(client, chunk);
    if (!pushRes.ok) {
      enqueueSupabasePendingSyncIds(
        recordsToPush.slice(i).map((r) => r.product.id)
      );
      return {
        success: false,
        mergedProducts: merged.mergedProducts,
        newlyDeletedIds: merged.newlyDeletedIds,
        newlyDeletedItems: merged.newlyDeletedItems,
        clearedLocalDeletedIds: merged.clearedLocalDeletedIds,
        pushedCount: 0,
        deletedPushedCount,
        pulledCount: remoteRows.length,
        beforeLocalCount,
        afterLocalCount: merged.mergedProducts.length,
        newlyAddedCount: merged.newlyAddedIds.length,
        updatedCount: merged.updatedIds.length,
        hiddenDeletedCount: merged.newlyDeletedItems.length,
        skippedStaleCount,
        skippedStaleIds: Array.from(skippedStaleIdsSet),
        remoteActiveCount: !useDelta ? remoteActiveInPullCount : knownRemoteTotal > 0 ? knownRemoteTotal : null,
        syncedAt,
        syncMode,
        serverMaxUpdatedAt: savedWatermark,
        error: pushRes.error
      };
    }
  }

  for (const p of preparedToPush) {
    if (
      p.imageProduct !== undefined ||
      p.image_2 !== undefined ||
      p.imageUsage !== undefined ||
      p.image_3 !== undefined ||
      (Array.isArray(p.additionalImages) && p.additionalImages.length > 0)
    ) {
      await syncProductAdditionalImagesToSupabase(p.id, p);
    }
  }

  // Advance Delta watermark ONLY after full sync success, strictly using server max `updated_at`
  let nextWatermark = savedWatermark;
  if (maxServerUpdatedAtMs > 0 && (!savedWatermarkMs || maxServerUpdatedAtMs >= savedWatermarkMs)) {
    nextWatermark = new Date(maxServerUpdatedAtMs).toISOString();
    setSupabaseLastSyncedAt(nextWatermark);
  }
  const effectiveRemoteActiveCount = !useDelta
    ? Math.max(remoteActiveInPullCount, preparedToPush.length > 0 ? merged.mergedProducts.length : remoteActiveInPullCount)
    : knownRemoteTotal > 0
    ? knownRemoteTotal
    : null;
  if (!useDelta) {
    setKnownRemoteProductTotal(remoteActiveInPullCount);
  }
  markPullV145Verified();

  // Clear resolved pending IDs (without dropping unrelated/failed `pending_sync` items if any remain)
  const resolvedBareIds = [
    ...preparedToPush.map((p) => p.id),
    ...Array.from(skippedStaleIdsSet)
  ];
  if (resolvedBareIds.length > 0) {
    clearSupabasePendingSyncIds(resolvedBareIds);
  }
  saveCachedSupabaseProducts(merged.mergedProducts, SUPABASE_PRODUCTS_CACHE_KEY, {
    complete: true,
    hasMore: false
  });

  return {
    success: true,
    mergedProducts: merged.mergedProducts,
    newlyDeletedIds: merged.newlyDeletedIds,
    newlyDeletedItems: merged.newlyDeletedItems,
    clearedLocalDeletedIds: merged.clearedLocalDeletedIds,
    pushedCount: preparedToPush.length,
    deletedPushedCount,
    pulledCount: remoteRows.length,
    beforeLocalCount,
    afterLocalCount: merged.mergedProducts.length,
    newlyAddedCount: merged.newlyAddedIds.length,
    updatedCount: merged.updatedIds.length,
    hiddenDeletedCount: merged.newlyDeletedItems.length,
    skippedStaleCount,
    skippedStaleIds: Array.from(skippedStaleIdsSet),
    remoteActiveCount: effectiveRemoteActiveCount,
    syncedAt,
    syncMode,
    serverMaxUpdatedAt: nextWatermark
  };
}

// =========================================================================
// Offline-First Sales -> Supabase Sync Engine (Idempotent upsert to `sales`)
// =========================================================================

export interface SupabaseSalePushRow {
  id: string;
  order_number: string;
  total_amount: number;
  profit: number;
  discount: number;
  items_count: number;
  customer_name: string;
  customer_id: string | null;
  payment_method: string;
  status: string;
  created_at: string;
}

export function mapOrderToSupabaseSaleRow(order: Order): SupabaseSalePushRow {
  const itemsCount = Array.isArray(order.items)
    ? order.items.reduce((sum, it) => sum + Math.max(1, Number(it?.quantity) || 1), 0)
    : 1;
  return {
    id: String(order.id || '').trim(),
    order_number: String(order.orderNumber || order.id || '').trim(),
    total_amount: Number.isFinite(Number(order.grandTotal)) ? Number(order.grandTotal) : 0,
    profit: Number.isFinite(Number(order.profitTotal)) ? Number(order.profitTotal) : 0,
    discount: Number.isFinite(Number(order.discountTotal)) ? Number(order.discountTotal) : 0,
    items_count: Math.max(1, Math.round(itemsCount)),
    customer_name: String(order.customerName || 'زبون عادي').trim() || 'زبون عادي',
    customer_id: order.customerId ? String(order.customerId).trim() : null,
    payment_method: String(order.paymentMethod || 'cash').trim() || 'cash',
    status: String(order.status || 'completed').trim() || 'completed',
    created_at: order.date || new Date().toISOString()
  };
}

export async function pushOrdersToSupabase(
  orders: Order[],
  options?: { updatedProducts?: Product[] }
): Promise<{
  success: boolean;
  syncedIds: string[];
  failedIds: string[];
  tableMissing: boolean;
  offline?: boolean;
  error?: string;
}> {
  const validOrders = (Array.isArray(orders) ? orders : []).filter(
    (o) => Boolean(o && typeof o.id === 'string' && o.id.trim().length > 0)
  );
  if (validOrders.length === 0) {
    return { success: true, syncedIds: [], failedIds: [], tableMissing: false };
  }

  if (!isSupabaseEnabled()) {
    return {
      success: false,
      syncedIds: [],
      failedIds: validOrders.map((o) => o.id),
      tableMissing: false,
      offline: true,
      error: 'مزامنة Supabase متوقفة (OFF)'
    };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      success: false,
      syncedIds: [],
      failedIds: validOrders.map((o) => o.id),
      tableMissing: false,
      offline: true,
      error: 'أوفلاين'
    };
  }

  const client = getSupabaseClient();
  if (!client) {
    return {
      success: false,
      syncedIds: [],
      failedIds: validOrders.map((o) => o.id),
      tableMissing: false,
      error: 'إعدادات Supabase غير مكتملة'
    };
  }

  const syncedIds: string[] = [];
  const failedIds: string[] = [];
  let tableMissing = false;
  let lastError: string | undefined;

  try {
    const CHUNK_SIZE = 25;
    for (let i = 0; i < validOrders.length; i += CHUNK_SIZE) {
      const chunk = validOrders.slice(i, i + CHUNK_SIZE);
      const rows = chunk.map(mapOrderToSupabaseSaleRow);
      const res = await client
        .from(SUPABASE_SALES_TABLE)
        .upsert(rows, { onConflict: 'id' });

      if (res.error) {
        const msg = `${res.error.code || ''} ${res.error.message || ''}`.toLowerCase();
        if (
          msg.includes('pgrst205') ||
          msg.includes('42p01') ||
          msg.includes('does not exist') ||
          msg.includes('could not find the table')
        ) {
          tableMissing = true;
          lastError = res.error.message;
          break;
        }
        lastError = res.error.message || res.error.code || 'Sales sync error';
        chunk.forEach((o) => failedIds.push(o.id));
      } else {
        chunk.forEach((o) => syncedIds.push(o.id));
      }
    }

    // Push affected stock deductions to `kadi_products` too
    if (options?.updatedProducts && options.updatedProducts.length > 0) {
      await pushProductsBatchToSupabase(options.updatedProducts).catch(() => {});
    }

    return {
      success: !tableMissing && failedIds.length === 0,
      syncedIds,
      failedIds,
      tableMissing,
      ...(lastError ? { error: lastError } : {})
    };
  } catch (err) {
    return {
      success: false,
      syncedIds,
      failedIds: validOrders
        .map((o) => o.id)
        .filter((id) => !syncedIds.includes(id)),
      tableMissing: false,
      error: formatSupabaseSyncError(err, true)
    };
  }
}

// =========================================================================
// Shop Ear ("ودن الحانوت") Customer Searches Supabase Sync Engine
// =========================================================================

export function mapSupabaseRowToShopEarRequest(row: Record<string, unknown>): ShopEarRequest | null {
  if (!row || typeof row !== 'object') return null;

  const rawItemName = [
    row.item_name,
    row.itemName,
    row.product_name,
    row.productName,
    row.item,
    row.query,
    row.search_query,
    row.search_term,
    row.keyword,
    row.term,
    row.name,
    row.title
  ].find((v) => typeof v === 'string' && v.trim().length > 0);

  const cleanItem = String(rawItemName || '').trim();
  if (!cleanItem) return null;

  const id = String(row.id || `supa_ear_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`).trim();

  const rawRequestedAt = [
    row.requested_at,
    row.requestedAt,
    row.created_at,
    row.createdAt,
    row.date
  ].find((v) => v !== undefined && v !== null);

  let requestedAt = new Date().toISOString();
  if (typeof rawRequestedAt === 'string' && rawRequestedAt.trim()) {
    const parsed = Date.parse(rawRequestedAt.trim());
    if (!Number.isNaN(parsed)) {
      requestedAt = new Date(parsed).toISOString();
    }
  } else if (typeof rawRequestedAt === 'number' && Number.isFinite(rawRequestedAt)) {
    requestedAt = new Date(rawRequestedAt).toISOString();
  }

  const formatLocalYmd = (iso: string): string => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso.split('T')[0];
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const rawDateKey = [row.date_key, row.dateKey].find((v) => typeof v === 'string' && v.trim().length > 0);
  const dateKey = String(rawDateKey || formatLocalYmd(requestedAt)).trim();

  const rawNorm = [row.normalized_name, row.normalizedName].find((v) => typeof v === 'string' && v.trim().length > 0);
  const normalizedName = String(rawNorm || cleanItem.toLowerCase()).trim();

  const rawSource = row.input_source || row.inputSource || 'catalog';
  const inputSource = rawSource === 'voice' || rawSource === 'manual' ? rawSource : 'catalog';
  const rawStatus = row.status;
  const status = rawStatus === 'arrived' || rawStatus === 'notified' ? rawStatus : 'pending';

  const customerName = [row.customer_name, row.customerName].find((v) => typeof v === 'string' && v.trim().length > 0);
  const customerPhone = [row.customer_phone, row.customerPhone].find((v) => typeof v === 'string' && v.trim().length > 0);
  const notes = [row.notes, row.note].find((v) => typeof v === 'string' && v.trim().length > 0);
  const rawPrice = row.estimated_unit_price ?? row.estimatedUnitPrice ?? row.price;
  const estimatedUnitPrice = rawPrice != null && Number.isFinite(Number(rawPrice)) ? Number(rawPrice) : undefined;

  return {
    id,
    itemName: cleanItem,
    normalizedName,
    requestedAt,
    dateKey,
    inputSource,
    status,
    ...(customerName ? { customerName: String(customerName).trim() } : {}),
    ...(customerPhone ? { customerPhone: String(customerPhone).trim() } : {}),
    ...(notes ? { notes: String(notes).trim() } : {}),
    ...(estimatedUnitPrice !== undefined ? { estimatedUnitPrice } : {}),
    updatedAt: Date.now()
  };
}

export async function fetchRawEarRequestsFromSupabase(options?: {
  forceRefresh?: boolean;
}): Promise<{
  rows: Array<{ id?: string | number; search_term?: string; count?: number; created_at?: string; [k: string]: unknown }>;
  error: string | null;
  url: string;
  fromCache?: boolean;
}> {
  const { url, key } = getSupabaseConfig();
  if (!isSupabaseEnabled()) {
    return { rows: [], error: 'مزامنة Supabase متوقفة (OFF)', url };
  }

  if (!options?.forceRefresh) {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(SUPABASE_EAR_REQUESTS_CACHE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            fetchedAt?: number;
            rows?: Array<{ id?: string | number; search_term?: string; count?: number; created_at?: string; [k: string]: unknown }>;
          } | null;
          const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
          if (parsed && Array.isArray(parsed.rows) && typeof parsed.fetchedAt === 'number') {
            if (!isOnline || Date.now() - parsed.fetchedAt < SUPABASE_EAR_REQUESTS_CACHE_TTL_MS) {
              return { rows: parsed.rows, error: null, url, fromCache: true };
            }
          }
        }
      }
    } catch {
      // ignore cache errors
    }
  }

  if (!url || !key) {
    console.log('[ear_requests] Missing Supabase config:', { url, hasKey: Boolean(key) });
    return { rows: [], error: 'Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY', url };
  }

  try {
    const endpoint = `${url.replace(/\/+$/, '')}/rest/v1/${SUPABASE_SHOP_EAR_TABLE}?select=${encodeURIComponent(SUPABASE_EAR_REQUESTS_SELECT)}&order=created_at.desc&limit=200`;
    const res = await fetchWithTimeout(endpoint, {
      method: 'GET',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Cache-Control': 'no-cache, no-store',
        Pragma: 'no-cache'
      },
      cache: 'no-store'
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return { rows: [], error: `HTTP ${res.status}: ${errText}`, url };
    }

    const data = await res.json().catch(() => null);
    const rows = Array.isArray(data)
      ? (data as Array<{ id?: string | number; search_term?: string; count?: number; created_at?: string; [k: string]: unknown }>)
      : [];

    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(SUPABASE_SHOP_EAR_LAST_FETCH_KEY, String(Date.now()));
        localStorage.setItem(
          SUPABASE_EAR_REQUESTS_CACHE_KEY,
          JSON.stringify({ fetchedAt: Date.now(), rows })
        );
      }
    } catch {
      // ignore
    }

    return { rows, error: null, url };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.log('[ear_requests] SELECT exception:', msg);
    return { rows: [], error: msg, url };
  }
}

export async function fetchShopEarRequestsFromSupabase(): Promise<ShopEarRequest[]> {
  const { rows } = await fetchRawEarRequestsFromSupabase();
  return rows
    .map((row) => mapSupabaseRowToShopEarRequest(row))
    .filter((r): r is ShopEarRequest => Boolean(r && r.itemName))
    .sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime());
}

export async function logMissingItemSearchToSupabase(
  queryText: string,
  options?: { replacePreviousTerm?: string; replaceRowId?: string | number }
): Promise<{
  success: boolean;
  request?: ShopEarRequest;
  rowId?: string | number;
  queuedOffline?: boolean;
  error?: string;
}> {
  const clean = (queryText || '').trim();
  if (!clean || clean.length < 2) return { success: false, error: 'Query too short' };

  const nowIso = new Date().toISOString();
  const dateKey = nowIso.split('T')[0];
  const norm = clean.toLowerCase();
  const requestId = `web_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  const localReq: ShopEarRequest = {
    id: requestId,
    itemName: clean,
    normalizedName: norm,
    requestedAt: nowIso,
    dateKey,
    inputSource: 'catalog',
    status: 'pending',
    updatedAt: Date.now()
  };

  // Immediate local broadcast for 0ms cross-tab update
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel('kadi_shop_ear_channel');
      bc.postMessage({
        type: 'NEW_SHOP_EAR_REQUEST',
        request: localReq
      });
      bc.close();
    }
  } catch {
    // ignore
  }

  const { url, key } = getSupabaseConfig();
  if (!url || !key) {
    return { success: true, request: localReq };
  }

  const baseUrl = url.replace(/\/+$/, '');

  // If the customer paused mid-word (e.g. "زنج") and then completed the full word ("زنجلان"),
  // update/replace that partial prefix row in `ear_requests` so it stays ONE word instead of splitting!
  const prevTerm = (options?.replacePreviousTerm || '').trim();
  const canReplacePrefix =
    Boolean(prevTerm) &&
    prevTerm.length >= 2 &&
    clean.toLowerCase().startsWith(prevTerm.toLowerCase()) &&
    clean.length > prevTerm.length;

  if (canReplacePrefix) {
    try {
      let targetRowId = options?.replaceRowId;
      if (targetRowId === undefined || targetRowId === null) {
        const lookupRes = await fetchWithTimeout(
          `${baseUrl}/rest/v1/${SUPABASE_SHOP_EAR_TABLE}?select=id,search_term,count&search_term=eq.${encodeURIComponent(prevTerm)}&order=id.desc&limit=1`,
          {
            method: 'GET',
            headers: {
              apikey: key,
              Authorization: `Bearer ${key}`
            }
          }
        );
        if (lookupRes.ok) {
          const found = await lookupRes.json().catch(() => []);
          if (Array.isArray(found) && found[0]?.id !== undefined) {
            targetRowId = found[0].id;
          }
        }
      }

      if (targetRowId !== undefined && targetRowId !== null) {
        const patchRes = await fetch(
          `${baseUrl}/rest/v1/${SUPABASE_SHOP_EAR_TABLE}?id=eq.${encodeURIComponent(String(targetRowId))}`,
          {
            method: 'PATCH',
            headers: {
              apikey: key,
              Authorization: `Bearer ${key}`,
              'Content-Type': 'application/json; charset=utf-8',
              Prefer: 'return=representation'
            },
            body: JSON.stringify({ search_term: clean })
          }
        );
        if (patchRes.ok) {
          const patched = await patchRes.json().catch(() => null);
          const row = Array.isArray(patched) && patched.length > 0 ? patched[0] : { id: targetRowId, search_term: clean, count: 1 };
          const mapped = mapSupabaseRowToShopEarRequest(row) || localReq;
          return { success: true, request: mapped, rowId: (row as Record<string, unknown>).id as string | number | undefined };
        }
      }
    } catch {
      // fall through to normal insert
    }
  }

  // Table `ear_requests` on bievmhnziumddtwmmgyz has columns: id, search_term, count, created_at.
  // Insert ONLY { search_term, count: 1 } — no other columns.
  try {
    const payload = {
      search_term: clean,
      count: 1
    };
    const res = await fetch(`${baseUrl}/rest/v1/${SUPABASE_SHOP_EAR_TABLE}`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json; charset=utf-8',
        Prefer: 'return=representation'
      },
      body: JSON.stringify(payload)
    });

    if (res.ok) {
      const inserted = await res.json().catch(() => null);
      const row = Array.isArray(inserted) && inserted.length > 0 ? inserted[0] : payload;
      const mapped = mapSupabaseRowToShopEarRequest(row) || localReq;
      const insertedId =
        row && typeof row === 'object' && 'id' in row
          ? ((row as Record<string, unknown>).id as string | number | undefined)
          : undefined;
      return { success: true, request: mapped, rowId: insertedId };
    }

    const errText = await res.text().catch(() => '');

    // Duplicate unique search_term -> increment existing row's `count`
    if (res.status === 409 || errText.includes('23505')) {
      try {
        const getRes = await fetchWithTimeout(
          `${baseUrl}/rest/v1/${SUPABASE_SHOP_EAR_TABLE}?select=id,search_term,count&search_term=eq.${encodeURIComponent(clean)}&limit=1`,
          {
            method: 'GET',
            headers: {
              apikey: key,
              Authorization: `Bearer ${key}`
            }
          }
        );
        if (getRes.ok) {
          const existingRows = await getRes.json().catch(() => []);
          const existing = Array.isArray(existingRows) ? existingRows[0] : null;
          if (existing && existing.id !== undefined) {
            const nextCount = (Number(existing.count) || 1) + 1;
            const patchRes = await fetch(
              `${baseUrl}/rest/v1/${SUPABASE_SHOP_EAR_TABLE}?id=eq.${encodeURIComponent(String(existing.id))}`,
              {
                method: 'PATCH',
                headers: {
                  apikey: key,
                  Authorization: `Bearer ${key}`,
                  'Content-Type': 'application/json; charset=utf-8',
                  Prefer: 'return=representation'
                },
                body: JSON.stringify({ count: nextCount })
              }
            );
            if (patchRes.ok) {
              const patched = await patchRes.json().catch(() => null);
              const row = Array.isArray(patched) && patched.length > 0 ? patched[0] : existing;
              const mapped = mapSupabaseRowToShopEarRequest(row) || localReq;
              return { success: true, request: mapped, rowId: existing.id };
            }
          }
        }
      } catch {
        // fall through
      }
    }

    return { success: false, request: localReq, error: errText || `HTTP ${res.status}` };
  } catch {
    return { success: true, request: localReq, queuedOffline: true };
  }
}

export function subscribeShopEarRequestsFromSupabase(
  onRequests: (requests: ShopEarRequest[]) => void
): () => void {
  let active = true;

  const fetchAndEmit = async () => {
    if (!active) return;
    try {
      const items = await fetchShopEarRequestsFromSupabase();
      if (active && items.length > 0) {
        onRequests(items);
      }
    } catch {
      // ignore
    }
  };

  // Respect 10-minute cooldown on startup so we don't repeat Supabase requests needlessly
  let shouldInitialFetch = false;
  try {
    if (typeof localStorage !== 'undefined') {
      const lastTs = Number(localStorage.getItem(SUPABASE_SHOP_EAR_LAST_FETCH_KEY) || 0);
      if (!lastTs || Date.now() - lastTs >= SUPABASE_PRODUCTS_CACHE_TTL_MS) {
        shouldInitialFetch = true;
      }
    }
  } catch {
    shouldInitialFetch = false;
  }
  if (shouldInitialFetch) {
    void fetchAndEmit();
  }

  // Zero Supabase Realtime WebSockets & zero background setInterval polling.
  // Instant updates arrive via local BroadcastChannel or explicit `kadi:shop-ear-refresh` event.
  let bc: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel('kadi_shop_ear_channel');
      bc.onmessage = (ev) => {
        if (!active || !ev.data) return;
        if (ev.data.type === 'NEW_SHOP_EAR_REQUEST' && ev.data.request) {
          onRequests([ev.data.request]);
        }
      };
    }
  } catch {
    // ignore
  }

  const handleManualRefresh = () => {
    void fetchAndEmit();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('kadi:shop-ear-refresh', handleManualRefresh);
  }

  return () => {
    active = false;
    bc?.close();
    if (typeof window !== 'undefined') {
      window.removeEventListener('kadi:shop-ear-refresh', handleManualRefresh);
    }
  };
}

// =========================================================================
// Shop Ear ("ودن الحانوت") Monthly Archive (`ear_archive`) on bievmhnziumddtwmmgyz
// =========================================================================

export const MOROCCAN_ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'ماي',
  'يونيو',
  'يوليوز',
  'غشت',
  'شتنبر',
  'أكتوبر',
  'نونبر',
  'دجنبر'
] as const;

export function getArabicMonthName(monthIndexZeroBased: number): string {
  const safeIdx = ((Math.floor(monthIndexZeroBased) % 12) + 12) % 12;
  return MOROCCAN_ARABIC_MONTHS[safeIdx];
}

export function getArabicMonthOrder(monthName: string): number {
  const clean = (monthName || '').trim();
  const directIdx = MOROCCAN_ARABIC_MONTHS.indexOf(
    clean as (typeof MOROCCAN_ARABIC_MONTHS)[number]
  );
  if (directIdx >= 0) return directIdx;
  const aliases: Record<string, number> = {
    ابريل: 3,
    مايو: 4,
    يوليو: 6,
    أغسطس: 7,
    اغسطس: 7,
    سبتمبر: 8,
    نوفمبر: 10,
    ديسمبر: 11
  };
  if (clean in aliases) return aliases[clean];
  const numeric = Number(clean);
  if (Number.isFinite(numeric) && numeric >= 1 && numeric <= 12) {
    return numeric - 1;
  }
  return -1;
}

export interface EarArchiveRow {
  id?: string | number;
  month: string;
  year: number;
  search_term: string;
  total_count: number;
  created_at?: string;
}

const SUPABASE_EAR_ARCHIVE_CACHE_KEY = 'kadi_supabase_ear_archive_cache_v1';
const SUPABASE_EAR_ARCHIVE_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export async function fetchEarArchiveFromSupabase(options?: {
  forceRefresh?: boolean;
}): Promise<{
  rows: EarArchiveRow[];
  error: string | null;
  isMissingTable?: boolean;
}> {
  const bypassCache = Boolean(options?.forceRefresh);
  if (!bypassCache) {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(SUPABASE_EAR_ARCHIVE_CACHE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as { fetchedAt?: number; rows?: EarArchiveRow[] } | null;
          const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
          if (parsed && Array.isArray(parsed.rows) && typeof parsed.fetchedAt === 'number') {
            if (!isOnline || Date.now() - parsed.fetchedAt < SUPABASE_EAR_ARCHIVE_CACHE_TTL_MS) {
              return { rows: parsed.rows, error: null };
            }
          }
        }
      }
    } catch {
      // ignore cache errors
    }
  }

  const { url, key } = getSupabaseConfig();
  if (!url || !key) {
    return { rows: [], error: 'Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY' };
  }

  try {
    const endpoint = `${url.replace(/\/+$/, '')}/rest/v1/${SUPABASE_EAR_ARCHIVE_TABLE}?select=${encodeURIComponent(SUPABASE_EAR_ARCHIVE_SELECT)}&order=created_at.desc&limit=200`;
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Cache-Control': 'no-cache, no-store',
        Pragma: 'no-cache'
      },
      cache: 'no-store'
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      const isMissingTable =
        res.status === 404 || errText.includes('PGRST205') || errText.includes('42P01');
      return {
        rows: [],
        error: `HTTP ${res.status}: ${errText}`,
        isMissingTable
      };
    }

    const data = await res.json().catch(() => []);
    const rows: EarArchiveRow[] = Array.isArray(data)
      ? data
          .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
          .map((r) => ({
            id: r.id as string | number | undefined,
            month: String(r.month ?? '').trim(),
            year: Number(r.year) || new Date().getFullYear(),
            search_term: String(r.search_term ?? '').trim(),
            total_count: Math.max(1, Number(r.total_count) || 1),
            created_at: r.created_at ? String(r.created_at) : undefined
          }))
          .filter((r) => r.search_term.length > 0 && r.month.length > 0)
      : [];

    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(
          SUPABASE_EAR_ARCHIVE_CACHE_KEY,
          JSON.stringify({ fetchedAt: Date.now(), rows })
        );
      }
    } catch {
      // ignore
    }

    return { rows, error: null };
  } catch (err) {
    return {
      rows: [],
      error: err instanceof Error ? err.message : String(err)
    };
  }
}

export async function archiveAndClearEarRequests(options?: {
  targetMonth?: string;
  targetYear?: number;
  onlyIds?: Array<string | number>;
}): Promise<{
  success: boolean;
  archivedCount: number;
  clearedCount: number;
  month: string;
  year: number;
  isMissingTable?: boolean;
  error?: string;
}> {
  const now = new Date();
  const month = options?.targetMonth?.trim() || getArabicMonthName(now.getMonth());
  const year = options?.targetYear ?? now.getFullYear();

  const { url, key } = getSupabaseConfig();
  if (!url || !key) {
    return {
      success: false,
      archivedCount: 0,
      clearedCount: 0,
      month,
      year,
      error: 'Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY'
    };
  }

  const fetched = await fetchRawEarRequestsFromSupabase();
  if (fetched.error) {
    return {
      success: false,
      archivedCount: 0,
      clearedCount: 0,
      month,
      year,
      error: fetched.error
    };
  }

  const idAllowSet =
    options?.onlyIds && options.onlyIds.length > 0
      ? new Set(options.onlyIds.map((id) => String(id)))
      : null;

  const targetRows = fetched.rows.filter((row) => {
    if (!idAllowSet) return true;
    return row.id !== undefined && row.id !== null && idAllowSet.has(String(row.id));
  });

  if (targetRows.length === 0) {
    return {
      success: true,
      archivedCount: 0,
      clearedCount: 0,
      month,
      year
    };
  }

  // Aggregate by search_term preserving total counts before inserting into ear_archive
  const grouped = new Map<string, { search_term: string; total_count: number }>();
  const rowIdsToClear: Array<string | number> = [];

  for (const row of targetRows) {
    if (row.id !== undefined && row.id !== null) {
      rowIdsToClear.push(row.id);
    }
    const term = String(row.search_term ?? row.item_name ?? row.product_name ?? '').trim();
    if (!term) continue;
    const rowCount = Math.max(1, Number(row.count) || 1);
    const keyNorm = term.toLowerCase();
    const existing = grouped.get(keyNorm);
    if (existing) {
      existing.total_count += rowCount;
    } else {
      grouped.set(keyNorm, {
        search_term: term,
        total_count: rowCount
      });
    }
  }

  const archivePayload = Array.from(grouped.values()).map((entry) => ({
    month,
    year,
    search_term: entry.search_term,
    total_count: entry.total_count
  }));

  if (archivePayload.length > 0) {
    try {
      const archiveRes = await fetch(
        `${url.replace(/\/+$/, '')}/rest/v1/${SUPABASE_EAR_ARCHIVE_TABLE}`,
        {
          method: 'POST',
          headers: {
            apikey: key,
            Authorization: `Bearer ${key}`,
            'Content-Type': 'application/json',
            Prefer: 'return=representation'
          },
          body: JSON.stringify(archivePayload)
        }
      );

      if (!archiveRes.ok) {
        const errText = await archiveRes.text().catch(() => '');
        const isMissingTable =
          archiveRes.status === 404 ||
          errText.includes('PGRST205') ||
          errText.includes('42P01');
        // NEVER clear ear_requests if archiving failed
        return {
          success: false,
          archivedCount: 0,
          clearedCount: 0,
          month,
          year,
          isMissingTable,
          error: `HTTP ${archiveRes.status}: ${errText}`
        };
      }
    } catch (err) {
      return {
        success: false,
        archivedCount: 0,
        clearedCount: 0,
        month,
        year,
        error: err instanceof Error ? err.message : String(err)
      };
    }
  }

  // Archive succeeded -> now clear those exact rows from ear_requests
  if (rowIdsToClear.length > 0) {
    try {
      const inList = rowIdsToClear.map((id) => encodeURIComponent(String(id))).join(',');
      const delRes = await fetch(
        `${url.replace(/\/+$/, '')}/rest/v1/${SUPABASE_SHOP_EAR_TABLE}?id=in.(${inList})`,
        {
          method: 'DELETE',
          headers: {
            apikey: key,
            Authorization: `Bearer ${key}`,
            Prefer: 'return=representation'
          }
        }
      );

      if (!delRes.ok) {
        const errText = await delRes.text().catch(() => '');
        return {
          success: false,
          archivedCount: archivePayload.length,
          clearedCount: 0,
          month,
          year,
          error: `Archived ${archivePayload.length} items, but failed to clear ear_requests: HTTP ${delRes.status}: ${errText}`
        };
      }
    } catch (err) {
      return {
        success: false,
        archivedCount: archivePayload.length,
        clearedCount: 0,
        month,
        year,
        error: err instanceof Error ? err.message : String(err)
      };
    }
  }

  return {
    success: true,
    archivedCount: archivePayload.length,
    clearedCount: rowIdsToClear.length,
    month,
    year
  };
}

export async function autoArchivePreviousMonthEarRequestsIfNeeded(): Promise<{
  ran: boolean;
  archivedCount: number;
  clearedCount: number;
  isMissingTable?: boolean;
  error?: string;
}> {
  const fetched = await fetchRawEarRequestsFromSupabase();
  if (fetched.error || fetched.rows.length === 0) {
    return { ran: false, archivedCount: 0, clearedCount: 0, error: fetched.error ?? undefined };
  }

  const now = new Date();
  const curYear = now.getFullYear();
  const curMonthIdx = now.getMonth();

  const buckets = new Map<
    string,
    { month: string; year: number; ids: Array<string | number> }
  >();

  for (const row of fetched.rows) {
    if (!row.created_at || row.id === undefined || row.id === null) continue;
    const d = new Date(String(row.created_at));
    if (Number.isNaN(d.getTime())) continue;
    const rowYear = d.getFullYear();
    const rowMonthIdx = d.getMonth();

    const isStrictlyPreviousMonth =
      rowYear < curYear || (rowYear === curYear && rowMonthIdx < curMonthIdx);
    if (!isStrictlyPreviousMonth) continue;

    const bucketKey = `${rowYear}-${rowMonthIdx}`;
    const existing = buckets.get(bucketKey);
    if (existing) {
      existing.ids.push(row.id);
    } else {
      buckets.set(bucketKey, {
        month: getArabicMonthName(rowMonthIdx),
        year: rowYear,
        ids: [row.id]
      });
    }
  }

  if (buckets.size === 0) {
    return { ran: false, archivedCount: 0, clearedCount: 0 };
  }

  let totalArchived = 0;
  let totalCleared = 0;

  for (const bucket of buckets.values()) {
    const res = await archiveAndClearEarRequests({
      targetMonth: bucket.month,
      targetYear: bucket.year,
      onlyIds: bucket.ids
    });
    if (!res.success) {
      return {
        ran: true,
        archivedCount: totalArchived,
        clearedCount: totalCleared,
        isMissingTable: res.isMissingTable,
        error: res.error
      };
    }
    totalArchived += res.archivedCount;
    totalCleared += res.clearedCount;
  }

  return {
    ran: true,
    archivedCount: totalArchived,
    clearedCount: totalCleared
  };
}

// =========================================================================
// Website Eye ("عين الموقع") Analytics Sync on bievmhnziumddtwmmgyz
// Uses the exact same Supabase connection (`getSupabaseConfig` / `getSupabaseClient`)
// =========================================================================

export interface WebsiteEyeCartItem {
  productId?: string;
  name: string;
  quantity: number;
  unitType?: string;
  price: number;
  lineTotal: number;
}

export type WebsiteTrafficSource = 'google' | 'facebook' | 'instagram' | 'whatsapp' | 'direct';

export function normalizeTrafficSource(raw?: unknown): WebsiteTrafficSource {
  const val = String(raw ?? '').trim().toLowerCase();
  if (val === 'google') return 'google';
  if (val === 'facebook' || val === 'fb') return 'facebook';
  if (val === 'instagram' || val === 'ig') return 'instagram';
  if (val === 'whatsapp' || val === 'wa') return 'whatsapp';
  return 'direct';
}

export function detectWebsiteTrafficSource(params?: {
  search?: string;
  referrer?: string;
  userAgent?: string;
}): WebsiteTrafficSource {
  const searchStr =
    params?.search ?? (typeof window !== 'undefined' ? window.location.search : '');
  const referrerStr =
    params?.referrer ?? (typeof document !== 'undefined' ? document.referrer : '');
  const uaStr =
    params?.userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');

  let utmSource = '';
  let hasFbclid = false;
  let hasGclid = false;
  let hasIgshid = false;

  try {
    const qs = new URLSearchParams(searchStr || '');
    utmSource = (qs.get('utm_source') || qs.get('source') || qs.get('ref') || '')
      .trim()
      .toLowerCase();
    hasFbclid = qs.has('fbclid');
    hasGclid = qs.has('gclid') || qs.has('gad_source');
    hasIgshid = qs.has('igshid');
  } catch {
    // ignore invalid query strings
  }

  const refLower = (referrerStr || '').trim().toLowerCase();
  const uaLower = (uaStr || '').trim().toLowerCase();

  if (
    utmSource.includes('whatsapp') ||
    utmSource === 'wa' ||
    /wa\.me|whatsapp\.com|api\.whatsapp\.com/i.test(refLower) ||
    uaLower.includes('whatsapp')
  ) {
    return 'whatsapp';
  }

  if (
    utmSource.includes('instagram') ||
    utmSource === 'ig' ||
    hasIgshid ||
    /instagram\.com|l\.instagram\.com/i.test(refLower) ||
    uaLower.includes('instagram')
  ) {
    return 'instagram';
  }

  if (
    utmSource.includes('facebook') ||
    utmSource === 'fb' ||
    hasFbclid ||
    /facebook\.com|fb\.com|l\.facebook\.com|lm\.facebook\.com|m\.facebook\.com/i.test(refLower) ||
    /fban|fbav|fb_iab|messenger/i.test(uaLower)
  ) {
    return 'facebook';
  }

  if (
    utmSource.includes('google') ||
    hasGclid ||
    /google\.|gstatic\.|youtube\.com/i.test(refLower)
  ) {
    return 'google';
  }

  return 'direct';
}

export interface WebsiteEyeEventRow {
  id?: string | number;
  event_type: 'visit' | 'cart' | 'search';
  session_id: string;
  device_type: 'mobile' | 'pc';
  traffic_source?: WebsiteTrafficSource;
  search_term?: string;
  cart_items?: WebsiteEyeCartItem[];
  total_price?: number;
  status?: string;
  created_at: string;
  updated_at?: string;
}

export interface ConsolidatedSearchEntry {
  term: string;
  count: number;
  lastSearchedAt: string;
}

export const WEBSITE_EYE_LOCAL_STORAGE_KEY = 'kadi_website_eye_events_v1';
export const WEBSITE_EYE_BROADCAST_CHANNEL = 'kadi_website_eye_channel';

function readLocalWebsiteEyeEvents(): WebsiteEyeEventRow[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(WEBSITE_EYE_LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as WebsiteEyeEventRow[]) : [];
  } catch {
    return [];
  }
}

function upsertLocalWebsiteEyeEvent(event: WebsiteEyeEventRow): void {
  try {
    if (typeof localStorage !== 'undefined') {
      const existing = readLocalWebsiteEyeEvents();
      let updated: WebsiteEyeEventRow[];
      if (event.event_type === 'cart') {
        const idx = existing.findIndex(
          (e) => e.event_type === 'cart' && e.session_id === event.session_id
        );
        if (idx >= 0) {
          updated = [...existing];
          updated[idx] = { ...existing[idx], ...event };
        } else {
          updated = [event, ...existing];
        }
      } else if (event.event_type === 'visit') {
        const already = existing.some(
          (e) => e.event_type === 'visit' && e.session_id === event.session_id
        );
        updated = already ? existing : [event, ...existing];
      } else {
        updated = [event, ...existing];
      }
      localStorage.setItem(WEBSITE_EYE_LOCAL_STORAGE_KEY, JSON.stringify(updated.slice(0, 400)));
    }
  } catch {
    // ignore storage limits
  }

  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(WEBSITE_EYE_BROADCAST_CHANNEL);
      bc.postMessage({ type: 'WEBSITE_EYE_EVENT', event });
      bc.close();
    }
  } catch {
    // ignore
  }
}

/**
 * Fixes word-splitting bugs (e.g. "زنج" followed within seconds by "زنجلان")
 * so partial typing prefixes are collapsed into the complete word ("زنجلان").
 */
export function consolidateSearchTerms(
  rawEntries: Array<{ term: string; count?: number; createdAt?: string }>
): ConsolidatedSearchEntry[] {
  const cleaned = rawEntries
    .map((e) => ({
      term: String(e.term || '').trim(),
      count: Math.max(1, Number(e.count) || 1),
      createdAt: e.createdAt ? String(e.createdAt) : '',
      ts: e.createdAt ? Date.parse(String(e.createdAt)) : NaN
    }))
    .filter((e) => e.term.length >= 2)
    .sort((a, b) => {
      const ta = Number.isFinite(a.ts) ? a.ts : 0;
      const tb = Number.isFinite(b.ts) ? b.ts : 0;
      return ta - tb;
    });

  // Drop incomplete typing-burst prefixes (when a longer string starting with the prefix
  // appears within 45 seconds of the shorter prefix)
  const BURST_WINDOW_MS = 45_000;
  const nonFragmentEntries: typeof cleaned = [];

  for (let i = 0; i < cleaned.length; i += 1) {
    const curr = cleaned[i];
    const currLower = curr.term.toLowerCase();
    let absorbedIntoNext = false;

    for (let j = i + 1; j < cleaned.length; j += 1) {
      const next = cleaned[j];
      const hasValidTimestamps = Number.isFinite(curr.ts) && Number.isFinite(next.ts);
      const timeDiff = hasValidTimestamps ? next.ts - curr.ts : 0;

      if (hasValidTimestamps && timeDiff > BURST_WINDOW_MS) {
        break;
      }

      const nextLower = next.term.toLowerCase();
      if (nextLower.length > currLower.length && nextLower.startsWith(currLower)) {
        absorbedIntoNext = true;
        break;
      }
    }

    if (!absorbedIntoNext) {
      nonFragmentEntries.push(curr);
    }
  }

  // Aggregate identical search terms (case-insensitive)
  const aggregated = new Map<string, ConsolidatedSearchEntry>();
  for (const item of nonFragmentEntries) {
    const norm = item.term.toLowerCase();
    const prev = aggregated.get(norm);
    if (prev) {
      prev.count += item.count;
      if (
        item.createdAt &&
        (!prev.lastSearchedAt ||
          Date.parse(item.createdAt) > Date.parse(prev.lastSearchedAt))
      ) {
        prev.lastSearchedAt = item.createdAt;
      }
    } else {
      aggregated.set(norm, {
        term: item.term,
        count: item.count,
        lastSearchedAt: item.createdAt
      });
    }
  }

  return Array.from(aggregated.values()).sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    const tb = b.lastSearchedAt ? Date.parse(b.lastSearchedAt) : 0;
    const ta = a.lastSearchedAt ? Date.parse(a.lastSearchedAt) : 0;
    return tb - ta;
  });
}

export async function trackWebsiteVisitToSupabase(params: {
  sessionId: string;
  deviceType: 'mobile' | 'pc';
  trafficSource?: WebsiteTrafficSource;
}): Promise<{ success: boolean; error?: string }> {
  const nowIso = new Date().toISOString();
  const source = normalizeTrafficSource(params.trafficSource ?? detectWebsiteTrafficSource());
  const payload: WebsiteEyeEventRow = {
    event_type: 'visit',
    session_id: params.sessionId,
    device_type: params.deviceType,
    traffic_source: source,
    search_term: '',
    cart_items: [],
    total_price: 0,
    status: 'active',
    created_at: nowIso,
    updated_at: nowIso
  };

  upsertLocalWebsiteEyeEvent(payload);

  const { url, key } = getSupabaseConfig();
  if (!url || !key) return { success: true };

  try {
    const baseUrl = url.replace(/\/+$/, '');
    const res = await fetch(`${baseUrl}/rest/v1/${SUPABASE_WEBSITE_EYE_TABLE}`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation'
      },
      body: JSON.stringify({
        event_type: 'visit',
        session_id: params.sessionId,
        device_type: params.deviceType,
        traffic_source: source,
        status: 'active'
      })
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      // Fallback if the table was created before migration 009 (missing traffic_source column):
      // store source cleanly inside `status` as `source:<value>` so zero data is lost.
      if (
        res.status === 400 ||
        errText.includes('PGRST204') ||
        errText.includes('42703') ||
        errText.includes('traffic_source')
      ) {
        const fallbackRes = await fetch(`${baseUrl}/rest/v1/${SUPABASE_WEBSITE_EYE_TABLE}`, {
          method: 'POST',
          headers: {
            apikey: key,
            Authorization: `Bearer ${key}`,
            'Content-Type': 'application/json',
            Prefer: 'return=representation'
          },
          body: JSON.stringify({
            event_type: 'visit',
            session_id: params.sessionId,
            device_type: params.deviceType,
            status: `source:${source}`
          })
        });
        if (fallbackRes.ok) {
          return { success: true };
        }
        const fbErr = await fallbackRes.text().catch(() => '');
        return { success: false, error: `HTTP ${fallbackRes.status}: ${fbErr}` };
      }
      return { success: false, error: `HTTP ${res.status}: ${errText}` };
    }
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function syncWebsiteCartToSupabase(params: {
  sessionId: string;
  deviceType: 'mobile' | 'pc';
  cartItems: WebsiteEyeCartItem[];
  totalPrice: number;
  status: 'active' | 'abandoned' | 'converted' | 'cleared';
  keepalive?: boolean;
}): Promise<{ success: boolean; error?: string }> {
  const nowIso = new Date().toISOString();
  const localRow: WebsiteEyeEventRow = {
    event_type: 'cart',
    session_id: params.sessionId,
    device_type: params.deviceType,
    cart_items: params.cartItems,
    total_price: Number(params.totalPrice.toFixed(2)),
    status: params.status,
    created_at: nowIso,
    updated_at: nowIso
  };

  upsertLocalWebsiteEyeEvent(localRow);

  const { url, key } = getSupabaseConfig();
  if (!url || !key) return { success: true };

  const baseUrl = url.replace(/\/+$/, '');
  const bodyObj = {
    event_type: 'cart',
    session_id: params.sessionId,
    device_type: params.deviceType,
    cart_items: params.cartItems,
    total_price: Number(params.totalPrice.toFixed(2)),
    status: params.status,
    updated_at: nowIso
  };

  try {
    // Try updating existing cart row for this session first
    const patchRes = await fetch(
      `${baseUrl}/rest/v1/${SUPABASE_WEBSITE_EYE_TABLE}?event_type=eq.cart&session_id=eq.${encodeURIComponent(params.sessionId)}`,
      {
        method: 'PATCH',
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        },
        body: JSON.stringify(bodyObj),
        keepalive: params.keepalive
      }
    );

    if (patchRes.ok) {
      const patched = await patchRes.json().catch(() => []);
      if (Array.isArray(patched) && patched.length > 0) {
        return { success: true };
      }
    } else if (patchRes.status === 404) {
      const errText = await patchRes.text().catch(() => '');
      return { success: false, error: `HTTP 404: ${errText}` };
    }

    // No existing row -> insert new cart row (only if non-empty)
    if (params.cartItems.length === 0) {
      return { success: true };
    }

    const postRes = await fetch(`${baseUrl}/rest/v1/${SUPABASE_WEBSITE_EYE_TABLE}`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation'
      },
      body: JSON.stringify(bodyObj),
      keepalive: params.keepalive
    });
    if (!postRes.ok) {
      const errText = await postRes.text().catch(() => '');
      return { success: false, error: `HTTP ${postRes.status}: ${errText}` };
    }
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function logWebsiteSearchToSupabase(params: {
  sessionId: string;
  deviceType: 'mobile' | 'pc';
  searchTerm: string;
  replacePreviousTerm?: string;
}): Promise<{ success: boolean; error?: string }> {
  const clean = (params.searchTerm || '').trim();
  if (!clean || clean.length < 2) return { success: false, error: 'Query too short' };

  const nowIso = new Date().toISOString();
  const prevTerm = (params.replacePreviousTerm || '').trim();
  const canReplace =
    Boolean(prevTerm) &&
    prevTerm.length >= 2 &&
    clean.toLowerCase().startsWith(prevTerm.toLowerCase()) &&
    clean.length > prevTerm.length;

  try {
    if (typeof localStorage !== 'undefined') {
      const existing = readLocalWebsiteEyeEvents();
      let updated: WebsiteEyeEventRow[];
      if (canReplace) {
        const idx = existing.findIndex(
          (e) =>
            e.event_type === 'search' &&
            e.session_id === params.sessionId &&
            (e.search_term || '').trim().toLowerCase() === prevTerm.toLowerCase()
        );
        if (idx >= 0) {
          updated = [...existing];
          updated[idx] = { ...existing[idx], search_term: clean, updated_at: nowIso };
        } else {
          updated = [
            {
              event_type: 'search',
              session_id: params.sessionId,
              device_type: params.deviceType,
              search_term: clean,
              created_at: nowIso,
              updated_at: nowIso
            },
            ...existing
          ];
        }
      } else {
        updated = [
          {
            event_type: 'search',
            session_id: params.sessionId,
            device_type: params.deviceType,
            search_term: clean,
            created_at: nowIso,
            updated_at: nowIso
          },
          ...existing
        ];
      }
      localStorage.setItem(WEBSITE_EYE_LOCAL_STORAGE_KEY, JSON.stringify(updated.slice(0, 400)));
    }
  } catch {
    // ignore
  }

  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(WEBSITE_EYE_BROADCAST_CHANNEL);
      bc.postMessage({ type: 'WEBSITE_EYE_SEARCH', searchTerm: clean });
      bc.close();
    }
  } catch {
    // ignore
  }

  const { url, key } = getSupabaseConfig();
  if (!url || !key) return { success: true };

  const baseUrl = url.replace(/\/+$/, '');
  try {
    if (canReplace) {
      const patchRes = await fetch(
        `${baseUrl}/rest/v1/${SUPABASE_WEBSITE_EYE_TABLE}?event_type=eq.search&session_id=eq.${encodeURIComponent(params.sessionId)}&search_term=eq.${encodeURIComponent(prevTerm)}`,
        {
          method: 'PATCH',
          headers: {
            apikey: key,
            Authorization: `Bearer ${key}`,
            'Content-Type': 'application/json; charset=utf-8',
            Prefer: 'return=representation'
          },
          body: JSON.stringify({ search_term: clean, updated_at: nowIso })
        }
      );
      if (patchRes.ok) {
        const patched = await patchRes.json().catch(() => []);
        if (Array.isArray(patched) && patched.length > 0) {
          return { success: true };
        }
      }
    }

    const res = await fetch(`${baseUrl}/rest/v1/${SUPABASE_WEBSITE_EYE_TABLE}`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json; charset=utf-8',
        Prefer: 'return=representation'
      },
      body: JSON.stringify({
        event_type: 'search',
        session_id: params.sessionId,
        device_type: params.deviceType,
        search_term: clean,
        status: 'active'
      })
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return { success: false, error: `HTTP ${res.status}: ${errText}` };
    }
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

const MARKET_RADAR_CACHE_KEY = 'kadi_supabase_market_radar_cache_v1';
const MARKET_RADAR_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

export async function fetchWebsiteEyeDataFromSupabase(options?: {
  forceRefresh?: boolean;
}): Promise<{
  visits: WebsiteEyeEventRow[];
  abandonedCarts: WebsiteEyeEventRow[];
  searches: ConsolidatedSearchEntry[];
  isMissingTable: boolean;
  error: string | null;
}> {
  const bypassCache = Boolean(options?.forceRefresh);
  const cacheKey = MARKET_RADAR_CACHE_KEY;

  if (!bypassCache) {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(cacheKey);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            fetchedAt?: number;
            visits?: WebsiteEyeEventRow[];
            abandonedCarts?: WebsiteEyeEventRow[];
            searches?: ConsolidatedSearchEntry[];
          } | null;
          const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
          if (parsed && typeof parsed.fetchedAt === 'number') {
            if (!isOnline || Date.now() - parsed.fetchedAt < MARKET_RADAR_CACHE_TTL_MS) {
              return {
                visits: Array.isArray(parsed.visits) ? parsed.visits : [],
                abandonedCarts: Array.isArray(parsed.abandonedCarts) ? parsed.abandonedCarts : [],
                searches: Array.isArray(parsed.searches) ? parsed.searches : [],
                isMissingTable: false,
                error: null
              };
            }
          }
        }
      }
    } catch {
      // ignore
    }
  }

  const { url, key } = getSupabaseConfig();
  const localEvents = readLocalWebsiteEyeEvents();

  let remoteEyeEvents: WebsiteEyeEventRow[] = [];
  let isMissingTable = false;
  let eyeError: string | null = null;

  if (url && key) {
    try {
      const baseUrl = url.replace(/\/+$/, '');
      const res = await fetchWithTimeout(
        `${baseUrl}/rest/v1/${SUPABASE_WEBSITE_EYE_TABLE}?select=${encodeURIComponent(SUPABASE_WEBSITE_EYE_SELECT)}&order=created_at.desc&limit=100`,
        {
          method: 'GET',
          headers: {
            apikey: key,
            Authorization: `Bearer ${key}`,
            'Cache-Control': 'no-cache, no-store',
            Pragma: 'no-cache'
          },
          cache: 'no-store'
        }
      );

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        isMissingTable =
          res.status === 404 || errText.includes('PGRST205') || errText.includes('42P01');
        eyeError = `HTTP ${res.status}: ${errText}`;
      } else {
        const data = await res.json().catch(() => []);
        if (Array.isArray(data)) {
          remoteEyeEvents = data
            .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
            .map((r) => {
              const rawStatus = r.status ? String(r.status) : 'active';
              const rawTrafficSource =
                r.traffic_source ??
                (rawStatus.startsWith('source:') ? rawStatus.slice(7) : undefined);
              return {
                id: r.id as string | number | undefined,
                event_type: (r.event_type === 'cart' || r.event_type === 'search' ? r.event_type : 'visit') as
                  | 'visit'
                  | 'cart'
                  | 'search',
                session_id: String(r.session_id || ''),
                device_type: (r.device_type === 'mobile' ? 'mobile' : 'pc') as 'mobile' | 'pc',
                traffic_source: normalizeTrafficSource(rawTrafficSource),
                search_term: r.search_term ? String(r.search_term) : '',
                cart_items: Array.isArray(r.cart_items) ? (r.cart_items as WebsiteEyeCartItem[]) : [],
                total_price: Number(r.total_price) || 0,
                status: rawStatus,
                created_at: String(r.created_at || new Date().toISOString()),
                updated_at: r.updated_at ? String(r.updated_at) : undefined
              };
            });
        }
      }
    } catch (err) {
      eyeError = err instanceof Error ? err.message : String(err);
    }
  }

  // Merge remote rows (authoritative across devices) with any local unsynced fallback rows
  const mergedEvents = (
    remoteEyeEvents.length > 0 || !isMissingTable ? remoteEyeEvents : localEvents
  ).map((e) => ({
    ...e,
    traffic_source: normalizeTrafficSource(
      e.traffic_source ?? (e.status?.startsWith('source:') ? e.status.slice(7) : undefined)
    )
  }));

  const visits = mergedEvents
    .filter((e) => e.event_type === 'visit')
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));

  // Abandoned carts: any cart with items where status is 'abandoned' OR 'active' and updated > 30s ago without converting
  const nowMs = Date.now();
  const abandonedCarts = mergedEvents
    .filter((e) => {
      if (e.event_type !== 'cart') return false;
      const items = Array.isArray(e.cart_items) ? e.cart_items : [];
      if (items.length === 0) return false;
      if (e.status === 'converted' || e.status === 'cleared') return false;
      if (e.status === 'abandoned') return true;
      const lastUpd = Date.parse(e.updated_at || e.created_at);
      return Number.isFinite(lastUpd) && nowMs - lastUpd >= 30_000;
    })
    .sort(
      (a, b) =>
        Date.parse(b.updated_at || b.created_at) - Date.parse(a.updated_at || a.created_at)
    );

  // Pull searches from `ear_requests` (same table used by Market Radar!) + any in-catalog searches in `website_eye_events`
  const rawEar = await fetchRawEarRequestsFromSupabase();
  const earSearchInputs = rawEar.rows
    .map((r) => ({
      term: String(r.search_term ?? r.item_name ?? r.product_name ?? '').trim(),
      count: Math.max(1, Number(r.count) || 1),
      createdAt: r.created_at ? String(r.created_at) : undefined
    }))
    .filter((e) => e.term.length >= 2);

  const eyeSearchInputs = mergedEvents
    .filter((e) => e.event_type === 'search' && (e.search_term || '').trim().length >= 2)
    .map((e) => ({
      term: (e.search_term || '').trim(),
      count: 1,
      createdAt: e.created_at
    }));

  const searches = consolidateSearchTerms([...earSearchInputs, ...eyeSearchInputs]);

  try {
    if (typeof localStorage !== 'undefined' && !isMissingTable) {
      localStorage.setItem(
        cacheKey,
        JSON.stringify({
          fetchedAt: Date.now(),
          visits,
          abandonedCarts,
          searches
        })
      );
    }
  } catch {
    // ignore
  }

  return {
    visits,
    abandonedCarts,
    searches,
    isMissingTable,
    error: eyeError
  };
}

export const WEBSITE_CONVERTED_CARTS_LAST_UPDATED_AT_KEY =
  'kadi_website_converted_carts_last_updated_at_v1';
export const WEBSITE_CONVERTED_CARTS_POLL_INTERVAL_MS = 30_000;
const WEBSITE_ORDERS_BASELINE_STORAGE_KEY = 'kadi_website_orders_baseline_ts_v1';

function readConvertedCartsLastUpdatedAt(): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(WEBSITE_CONVERTED_CARTS_LAST_UPDATED_AT_KEY);
    if (!raw) return null;
    const trimmed = raw.trim();
    return trimmed.length > 0 && Number.isFinite(Date.parse(trimmed)) ? trimmed : null;
  } catch {
    return null;
  }
}

function saveConvertedCartsLastUpdatedAt(value: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const trimmed = value.trim();
    if (!trimmed || !Number.isFinite(Date.parse(trimmed))) return;
    localStorage.setItem(WEBSITE_CONVERTED_CARTS_LAST_UPDATED_AT_KEY, trimmed);
  } catch {
    // ignore storage errors
  }
}

function readWebsiteOrdersBaselineMs(): number {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(WEBSITE_ORDERS_BASELINE_STORAGE_KEY);
      if (raw) {
        const parsed = Number(raw);
        if (Number.isFinite(parsed) && parsed > 0) return parsed;
      }
    }
  } catch {
    // ignore
  }
  return Date.now() - 120_000;
}

function formatPostgrestInIdList(ids: Array<string | number>): string {
  return ids
    .map((rawId) => {
      const str = String(rawId).trim();
      if (/^\d+$/.test(str)) return str;
      return encodeURIComponent(`"${str.replace(/"/g, '')}"`);
    })
    .join(',');
}

function pickMaxServerUpdatedAt(timestamps: string[]): string | null {
  let best: string | null = null;
  let bestMs = -Infinity;
  for (const ts of timestamps) {
    const trimmed = ts.trim();
    if (!trimmed) continue;
    const ms = Date.parse(trimmed);
    if (!Number.isFinite(ms)) continue;
    if (best === null || ms > bestMs || (ms === bestMs && trimmed > best)) {
      best = trimmed;
      bestMs = ms;
    }
  }
  return best;
}

export async function fetchConvertedWebsiteCartsFromSupabase(): Promise<WebsiteEyeEventRow[]> {
  const localConverted = readLocalWebsiteEyeEvents().filter(
    (e) =>
      e.event_type === 'cart' &&
      e.status === 'converted' &&
      Array.isArray(e.cart_items) &&
      e.cart_items.length > 0
  );

  const { url, key } = getSupabaseConfig();
  if (!url || !key || !isSupabaseEnabled()) {
    return localConverted;
  }

  let remoteConverted: WebsiteEyeEventRow[] = [];
  try {
    const baseUrl = url.replace(/\/+$/, '');
    const headers: Record<string, string> = {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Cache-Control': 'no-cache, no-store',
      Pragma: 'no-cache'
    };

    const savedWatermark = readConvertedCartsLastUpdatedAt();
    const probeQuery = savedWatermark
      ? `select=id,updated_at&event_type=eq.cart&status=eq.converted&updated_at=gt.${encodeURIComponent(savedWatermark)}&order=updated_at.asc&limit=25`
      : `select=id,updated_at&event_type=eq.cart&status=eq.converted&order=updated_at.desc&limit=25`;

    // Step 1: Lightweight probe fetching ONLY id and updated_at
    const probeRes = await fetchWithTimeout(
      `${baseUrl}/rest/v1/${SUPABASE_WEBSITE_EYE_TABLE}?${probeQuery}`,
      {
        method: 'GET',
        headers,
        cache: 'no-store'
      }
    );

    if (probeRes.ok) {
      const probeData = await probeRes.json().catch(() => []);
      const probeRows = Array.isArray(probeData)
        ? probeData
            .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
            .map((r) => ({
              id: r.id as string | number | undefined,
              updated_at: typeof r.updated_at === 'string' ? r.updated_at.trim() : ''
            }))
            .filter((r) => r.id !== undefined && r.id !== null && String(r.id).trim().length > 0 && r.updated_at.length > 0)
        : [];

      if (probeRows.length > 0) {
        const maxUpdatedAt = pickMaxServerUpdatedAt(probeRows.map((r) => r.updated_at));
        const baselineMs = savedWatermark ? -Infinity : readWebsiteOrdersBaselineMs();
        const candidateRows = savedWatermark
          ? probeRows
          : probeRows.filter((r) => {
              const ts = Date.parse(r.updated_at);
              return Number.isFinite(ts) && ts >= baselineMs;
            });

        if (candidateRows.length === 0) {
          // Only historical pre-baseline rows exist on first boot: advance watermark without fetching cart_items
          if (maxUpdatedAt) {
            saveConvertedCartsLastUpdatedAt(maxUpdatedAt);
          }
        } else {
          // Step 2: Fetch full details (including cart_items) ONLY for newly discovered IDs
          const uniqueIds: Array<string | number> = [];
          const seenIdKeys = new Set<string>();
          for (const row of candidateRows) {
            const idVal = row.id as string | number;
            const idKey = String(idVal).trim();
            if (!seenIdKeys.has(idKey)) {
              seenIdKeys.add(idKey);
              uniqueIds.push(idVal);
            }
          }

          const inList = formatPostgrestInIdList(uniqueIds);
          const detailRes = await fetchWithTimeout(
            `${baseUrl}/rest/v1/${SUPABASE_WEBSITE_EYE_TABLE}?select=${encodeURIComponent(SUPABASE_WEBSITE_EYE_SELECT)}&event_type=eq.cart&status=eq.converted&id=in.(${inList})`,
            {
              method: 'GET',
              headers,
              cache: 'no-store'
            }
          );

          if (detailRes.ok) {
            const detailData = await detailRes.json().catch(() => []);
            if (Array.isArray(detailData)) {
              remoteConverted = detailData
                .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
                .map((r) => ({
                  id: r.id as string | number | undefined,
                  event_type: 'cart' as const,
                  session_id: String(r.session_id || ''),
                  device_type: (r.device_type === 'mobile' ? 'mobile' : 'pc') as 'mobile' | 'pc',
                  search_term: '',
                  cart_items: Array.isArray(r.cart_items) ? (r.cart_items as WebsiteEyeCartItem[]) : [],
                  total_price: Number(r.total_price) || 0,
                  status: 'converted',
                  created_at: String(r.created_at || new Date().toISOString()),
                  updated_at: r.updated_at ? String(r.updated_at) : undefined
                }))
                .filter((row) => Boolean(row.session_id) && row.cart_items.length > 0);
            }
            // Only advance watermark after detail fetch succeeds so transient errors retry next poll
            if (maxUpdatedAt) {
              saveConvertedCartsLastUpdatedAt(maxUpdatedAt);
            }
          }
        }
      }
    }
  } catch {
    // Silent fallback to local converted carts when offline or unreachable
  }

  const byKey = new Map<string, WebsiteEyeEventRow>();
  for (const row of [...remoteConverted, ...localConverted]) {
    const k = `${row.session_id}::${row.updated_at || row.created_at}`;
    if (!byKey.has(k)) {
      byKey.set(k, row);
    }
  }
  return Array.from(byKey.values()).sort(
    (a, b) =>
      Date.parse(b.updated_at || b.created_at) - Date.parse(a.updated_at || a.created_at)
  );
}

export function subscribeWebsiteEyeFromSupabase(onChange: () => void): () => void {
  let active = true;

  let bcEye: BroadcastChannel | null = null;
  let bcEar: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      bcEye = new BroadcastChannel(WEBSITE_EYE_BROADCAST_CHANNEL);
      bcEye.onmessage = () => {
        if (active) onChange();
      };
      bcEar = new BroadcastChannel('kadi_shop_ear_channel');
      bcEar.onmessage = () => {
        if (active) onChange();
      };
    }
  } catch {
    // ignore
  }

  // Zero Supabase Realtime WebSockets — rely purely on local BroadcastChannel & manual refresh
  return () => {
    active = false;
    bcEye?.close();
    bcEar?.close();
  };
}

export interface SupabaseProductCountsAudit {
  enabled: boolean;
  configured: boolean;
  online: boolean;
  totalRows: number;
  activeCount: number;
  deletedCount: number;
  deletedNames: DeletedProductNameEntry[];
  hasDeletedColumn: boolean;
  error?: string;
}

/**
 * Strictly read-only diagnostic audit of `kadi_products` row counts & soft-deleted items.
 * Respects `isSupabaseEnabled()` unconditionally (zero network traffic when OFF).
 */
export async function fetchSupabaseProductCountsAudit(): Promise<SupabaseProductCountsAudit> {
  const online = typeof navigator === 'undefined' || navigator.onLine !== false;
  if (!isSupabaseEnabled()) {
    return {
      enabled: false,
      configured: false,
      online,
      totalRows: 0,
      activeCount: 0,
      deletedCount: 0,
      deletedNames: [],
      hasDeletedColumn: false,
      error: 'مزامنة Supabase متوقفة (OFF)'
    };
  }
  const client = getSupabaseClient();
  if (!client) {
    return {
      enabled: true,
      configured: false,
      online,
      totalRows: 0,
      activeCount: 0,
      deletedCount: 0,
      deletedNames: [],
      hasDeletedColumn: false,
      error: 'إعدادات Supabase غير مكتملة'
    };
  }
  if (!online) {
    return {
      enabled: true,
      configured: true,
      online: false,
      totalRows: 0,
      activeCount: 0,
      deletedCount: 0,
      deletedNames: [],
      hasDeletedColumn: false,
      error: 'لا يوجد اتصال بالإنترنت'
    };
  }

  let hasDeletedColumn = !cachedFlavor.disallowedCols.has('deleted');

  try {
    let totalRows = 0;
    let deletedCount = 0;
    const deletedNames: Array<{ id: string; name: string }> = [];

    const totalRes = await client.from(SUPABASE_PRODUCTS_TABLE).select('id', { count: 'exact', head: true });
    if (!totalRes.error && typeof totalRes.count === 'number') {
      totalRows = totalRes.count;
    }

    if (hasDeletedColumn) {
      const delRes = await client.from(SUPABASE_PRODUCTS_TABLE).select('id', { count: 'exact', head: true }).eq('deleted', true);
      if (!delRes.error && typeof delRes.count === 'number') {
        deletedCount = delRes.count;
      }
      if (deletedCount > 0) {
        const namesRes = await client.from(SUPABASE_PRODUCTS_TABLE).select('id,name,deleted').eq('deleted', true).limit(50);
        if (!namesRes.error && Array.isArray(namesRes.data)) {
          for (const r of namesRes.data as Array<Record<string, unknown>>) {
            const id = String(r?.id ?? '').trim();
            const name = String(r?.name ?? '').trim() || id;
            if (id) deletedNames.push({ id, name });
          }
        }
      }
    }

    const activeCount = Math.max(0, totalRows - deletedCount);
    setKnownRemoteProductTotal(activeCount);

    return {
      enabled: true,
      configured: true,
      online: true,
      totalRows,
      activeCount,
      deletedCount,
      deletedNames,
      hasDeletedColumn
    };
  } catch (err) {
    return {
      enabled: true,
      configured: true,
      online: true,
      totalRows: 0,
      activeCount: 0,
      deletedCount: 0,
      deletedNames: [],
      hasDeletedColumn,
      error: formatSupabaseSyncError(err, true)
    };
  }
}




