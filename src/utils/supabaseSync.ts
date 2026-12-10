/**
 * Supabase Sync Engine for `kadi_products`
 * - Connects directly to Supabase with embedded project URL & publishable key (with optional Vite env override)
 * - Offline-first: all writes persist first to IndexedDB (`kadi_db`)
 * - Soft deletes (`deleted = true`) on `kadi_products` so deleted items never resurrect
 * - Compresses product images to <= 300x300 JPEG Base64 (< 100KB) before syncing
 * - Adapts automatically to snake_case or camelCase columns on `kadi_products`
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Product, UnitType } from '../types';
import {
  compressProductImageForDB,
  type DeletedProductSnapshot
} from './productsDb';
import {
  estimateDataUrlBytes,
  fetchAndCompressImageToDataUrl,
  MAX_PRODUCT_IMAGE_BYTES,
  MAX_PRODUCT_IMAGE_DIM
} from './imageUtils';
import { resolveProductImageUrl } from './productImages';
import { isSyntheticOrDemoProduct } from './defaultProductsCleanup';

export const SUPABASE_PRODUCTS_TABLE = 'kadi_products';
export const SUPABASE_AUTO_SYNC_INTERVAL_MS = 30_000;
export const SUPABASE_AUTO_SYNC_OPT_IN_KEY = 'kadi_supabase_auto_sync_v1';

export type DeletedProductInput = Record<string, DeletedProductSnapshot | number>;

export interface SupabaseSchemaFlavor {
  style: 'snake' | 'camel';
  updatedAtType: 'iso' | 'number';
  disallowedCols: Set<string>;
  detectedCols?: Set<string>;
}

export interface SupabaseSyncResult {
  success: boolean;
  mergedProducts: Product[];
  newlyDeletedIds: string[];
  clearedLocalDeletedIds: string[];
  pushedCount: number;
  deletedPushedCount: number;
  pulledCount: number;
  syncedAt: string;
  error?: string;
}

const VALID_UNIT_TYPES: ReadonlySet<UnitType> = new Set([
  'piece',
  'kg',
  'gram',
  'liter',
  'box'
]);

let cachedClient: SupabaseClient | null = null;
let cachedFlavor: SupabaseSchemaFlavor = {
  style: 'snake',
  updatedAtType: 'iso',
  disallowedCols: new Set<string>()
};

// No Supabase URLs or API keys are hardcoded in frontend code.
// Sync routes through authenticated backend proxy (/api/supabase/*) reading server env vars.
export const DEFAULT_SUPABASE_URL = '';
export const DEFAULT_SUPABASE_ANON_KEY = '';

function getSupabaseConfig(): { url: string; key: string } {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const rawEnvUrl = String(env?.VITE_SUPABASE_URL || '').trim();
  const rawEnvKey = String(env?.VITE_SUPABASE_ANON_KEY || '').trim();
  const url = rawEnvUrl && /^https?:\/\//i.test(rawEnvUrl) ? rawEnvUrl : '';
  const key = rawEnvKey || '';
  return { url, key };
}

export function isSupabaseConfigured(): boolean {
  const { url, key } = getSupabaseConfig();
  if (url && /^https?:\/\//i.test(url) && key) return true;
  // Server-side Supabase proxy (/api/supabase/*) handles sync when running online with backend server
  return typeof window !== 'undefined' || typeof fetch === 'function';
}

export function isSupabaseAutoSyncEnabled(): boolean {
  if (!isSupabaseConfigured()) return false;
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(SUPABASE_AUTO_SYNC_OPT_IN_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSupabaseAutoSyncEnabled(enabled: boolean): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (enabled) {
      localStorage.setItem(SUPABASE_AUTO_SYNC_OPT_IN_KEY, '1');
    } else {
      localStorage.removeItem(SUPABASE_AUTO_SYNC_OPT_IN_KEY);
    }
  } catch {
    // ignore
  }
}

export function getSupabaseClient(): SupabaseClient | null {
  const { url, key } = getSupabaseConfig();
  if (!url || !/^https?:\/\//i.test(url) || !key) return null;
  if (!cachedClient) {
    cachedClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false
      }
    });
  }
  return cachedClient;
}

export function resetSupabaseSyncStateForTests(): void {
  cachedFlavor = {
    style: 'snake',
    updatedAtType: 'iso',
    disallowedCols: new Set<string>()
  };
}

function isInlineBase64Image(src?: string | null): boolean {
  return typeof src === 'string' && src.trim().startsWith('data:image/');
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

function normalizeDeletedFlag(val: unknown): boolean {
  if (val === true || val === 1) return true;
  if (typeof val === 'string') {
    const lower = val.trim().toLowerCase();
    return lower === 'true' || lower === '1' || lower === 't';
  }
  return false;
}

function normalizeUnitType(val: unknown): UnitType {
  if (typeof val === 'string' && VALID_UNIT_TYPES.has(val as UnitType)) {
    return val as UnitType;
  }
  return 'piece';
}

export function mapSupabaseRowToProduct(rawRow: Record<string, unknown>): {
  product: Product | null;
  deleted: boolean;
  updatedAt: number;
} {
  if (!rawRow || typeof rawRow !== 'object') {
    return { product: null, deleted: false, updatedAt: 0 };
  }

  const nestedData =
    rawRow.data && typeof rawRow.data === 'object' && !Array.isArray(rawRow.data)
      ? (rawRow.data as Record<string, unknown>)
      : {};
  const row: Record<string, unknown> = { ...nestedData, ...rawRow };

  const id = String(row.id ?? '').trim();
  if (!id) {
    return { product: null, deleted: false, updatedAt: 0 };
  }

  const deleted = normalizeDeletedFlag(row.deleted);
  const updatedAt =
    parseTimestampMs(row.updated_at ?? row.updatedAt ?? row.created_at ?? row.createdAt) || 0;

  const rawImage = resolveProductImageUrl(
    typeof row.image === 'string'
      ? row.image
      : typeof row.image_url === 'string'
      ? row.image_url
      : typeof row.photo === 'string'
      ? row.photo
      : undefined
  );

  const name = String(row.name ?? '').trim();
  if (!name) {
    return { product: null, deleted, updatedAt };
  }

  const product: Product = {
    id,
    name,
    nameEn: String(row.name_en ?? row.nameEn ?? name),
    sku: String(row.sku ?? ''),
    barcode: String(row.barcode ?? ''),
    categoryId: String(row.category_id ?? row.categoryId ?? row.category ?? 'cat-1'),
    price: Number.isFinite(Number(row.price)) ? Number(row.price) : 0,
    costPrice: Number.isFinite(Number(row.cost_price ?? row.costPrice))
      ? Number(row.cost_price ?? row.costPrice)
      : 0,
    stock: Number.isFinite(Number(row.stock)) ? Number(row.stock) : 0,
    lowStockThreshold: Number.isFinite(
      Number(row.low_stock_threshold ?? row.lowStockThreshold)
    )
      ? Number(row.low_stock_threshold ?? row.lowStockThreshold)
      : 5,
    unitType: normalizeUnitType(row.unit_type ?? row.unitType),
    ...(rawImage ? { image: rawImage } : {}),
    ...(typeof row.color === 'string' && row.color ? { color: row.color } : {}),
    ...(typeof row.tax_exempt === 'boolean' || typeof row.taxExempt === 'boolean'
      ? { taxExempt: Boolean(row.tax_exempt ?? row.taxExempt) }
      : {}),
    ...(typeof row.expiry_date === 'string' || typeof row.expiryDate === 'string'
      ? { expiryDate: String(row.expiry_date ?? row.expiryDate) }
      : {}),
    ...(typeof row.needs_price_setup === 'boolean' || typeof row.needsPriceSetup === 'boolean'
      ? { needsPriceSetup: Boolean(row.needs_price_setup ?? row.needsPriceSetup) }
      : {}),
    updatedAt
  };

  return { product, deleted, updatedAt };
}

export function mapProductToSupabaseRow(
  product: Partial<Product> & { id: string },
  options?: {
    deleted?: boolean;
    updatedAtMs?: number;
    flavor?: Partial<SupabaseSchemaFlavor>;
  }
): Record<string, unknown> {
  const deleted = Boolean(options?.deleted);
  const tsMs =
    Number(options?.updatedAtMs) || Number(product.updatedAt) || Date.now();
  const flavorStyle = options?.flavor?.style ?? cachedFlavor.style;
  const updatedAtType = options?.flavor?.updatedAtType ?? cachedFlavor.updatedAtType;
  const disallowed = options?.flavor?.disallowedCols ?? cachedFlavor.disallowedCols;
  const detectedCols = options?.flavor?.detectedCols ?? cachedFlavor.detectedCols;

  const updatedAtVal = updatedAtType === 'number' ? Math.round(tsMs) : new Date(tsMs).toISOString();

  const candidate: Record<string, unknown> =
    flavorStyle === 'camel'
      ? {
          id: product.id,
          name: product.name || product.id,
          nameEn: product.nameEn ?? product.name ?? '',
          sku: product.sku ?? '',
          barcode: product.barcode ?? '',
          categoryId: product.categoryId ?? 'cat-1',
          price: Number.isFinite(Number(product.price)) ? Number(product.price) : 0,
          costPrice: Number.isFinite(Number(product.costPrice)) ? Number(product.costPrice) : 0,
          stock: Number.isFinite(Number(product.stock)) ? Number(product.stock) : 0,
          lowStockThreshold: Number.isFinite(Number(product.lowStockThreshold))
            ? Number(product.lowStockThreshold)
            : 5,
          unitType: product.unitType ?? 'piece',
          image: product.image ?? null,
          color: product.color ?? null,
          deleted,
          updatedAt: updatedAtVal
        }
      : {
          id: product.id,
          name: product.name || product.id,
          name_en: product.nameEn ?? product.name ?? '',
          sku: product.sku ?? '',
          barcode: product.barcode ?? '',
          category_id: product.categoryId ?? 'cat-1',
          price: Number.isFinite(Number(product.price)) ? Number(product.price) : 0,
          cost_price: Number.isFinite(Number(product.costPrice)) ? Number(product.costPrice) : 0,
          stock: Number.isFinite(Number(product.stock)) ? Number(product.stock) : 0,
          low_stock_threshold: Number.isFinite(Number(product.lowStockThreshold))
            ? Number(product.lowStockThreshold)
            : 5,
          unit_type: product.unitType ?? 'piece',
          image: product.image ?? null,
          color: product.color ?? null,
          deleted,
          updated_at: updatedAtVal
        };

  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(candidate)) {
    if (disallowed.has(k)) continue;
    if (detectedCols && detectedCols.size > 0 && !detectedCols.has(k)) continue;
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
 * and Supabase `kadi_products` rows (including soft-deleted rows with `deleted = true`).
 */
export function mergeLocalAndSupabaseProducts(params: {
  localProducts: Product[];
  remoteRows: Record<string, unknown>[];
  localDeletedMap?: DeletedProductInput;
}): {
  mergedProducts: Product[];
  productsToPush: Product[];
  deletedToPush: DeletedProductSnapshot[];
  newlyDeletedIds: string[];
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
  const legacyDemoToSoftDelete = new Map<string, DeletedProductSnapshot>();

  for (const raw of params.remoteRows) {
    const parsed = mapSupabaseRowToProduct(raw);
    const id = String(raw?.id ?? parsed.product?.id ?? '').trim();
    if (!id) continue;

    if (
      (parsed.product && isSyntheticOrDemoProduct(parsed.product)) ||
      (!parsed.product && !parsed.deleted)
    ) {
      if (!parsed.deleted) {
        legacyDemoToSoftDelete.set(id, {
          id,
          deletedAt: Date.now(),
          name: parsed.product?.name || id,
          barcode: parsed.product?.barcode
        });
      }
      remoteActive.delete(id);
      remoteDeleted.set(id, Date.now());
      continue;
    }

    if (parsed.deleted) {
      const prevDelTs = remoteDeleted.get(id) ?? 0;
      if (parsed.updatedAt >= prevDelTs) {
        remoteDeleted.set(id, parsed.updatedAt || Date.now());
      }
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
  const deletedToPush: DeletedProductSnapshot[] = Array.from(legacyDemoToSoftDelete.values());
  const newlyDeletedIds: string[] = Array.from(legacyDemoToSoftDelete.keys());
  const clearedLocalDeletedIds: string[] = [];

  for (const id of allIds) {
    if (legacyDemoToSoftDelete.has(id)) {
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
      if (localProd) {
        newlyDeletedIds.push(id);
      }
      continue;
    }

    // 2. Check local soft delete tombstone
    if (localDel && localDelTs >= localProdTs) {
      if (remProd && remProdTs > 0 && remProdTs > localDelTs && !isSyntheticOrDemoProduct(remProd)) {
        // Remote edit happened strictly after local delete -> resurrect
        clearedLocalDeletedIds.push(id);
      } else {
        // Keep deleted; push `deleted = true` if remote is currently active (or missing tombstone)
        if (!remDelTs || remProd) {
          deletedToPush.push(localDel);
        }
        continue;
      }
    }

    // 3. Merge active local and/or remote product
    if (localProd && !remProd) {
      mergedProducts.push(localProd);
      productsToPush.push(localProd);
      continue;
    }

    if (!localProd && remProd) {
      mergedProducts.push(remProd);
      continue;
    }

    if (localProd && remProd) {
      const winner = localProdTs >= remProdTs ? localProd : remProd;
      const mergedImg =
        (isInlineBase64Image(winner.image) ? winner.image : undefined) ||
        (isInlineBase64Image(localProd.image) ? localProd.image : undefined) ||
        (isInlineBase64Image(remProd.image) ? remProd.image : undefined) ||
        winner.image ||
        localProd.image ||
        remProd.image;

      const mergedItem: Product = mergedImg ? { ...winner, image: mergedImg } : winner;
      mergedProducts.push(mergedItem);

      const remoteNeedsImageUpgrade =
        Boolean(mergedImg) && isInlineBase64Image(mergedImg) && remProd.image !== mergedImg;
      if (localProdTs > remProdTs || remoteNeedsImageUpgrade) {
        productsToPush.push(mergedItem);
      }
    }
  }

  return {
    mergedProducts,
    productsToPush,
    deletedToPush,
    newlyDeletedIds,
    clearedLocalDeletedIds
  };
}

/**
 * Compresses product images to <= 300x300 JPEG Base64 (< 100KB) before storing or syncing.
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
      } else if (/^https?:\/\//i.test(raw) || raw.startsWith('/')) {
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

async function adaptiveUpsertChunk(
  client: SupabaseClient,
  records: Array<{ product: Partial<Product> & { id: string }; deleted: boolean; updatedAtMs: number }>
): Promise<{ ok: boolean; error?: string }> {
  if (records.length === 0) return { ok: true };

  for (let attempt = 0; attempt < 10; attempt++) {
    const rows = records.map((rec) =>
      mapProductToSupabaseRow(rec.product, {
        deleted: rec.deleted,
        updatedAtMs: rec.updatedAtMs
      })
    );

    const { error } = await client
      .from(SUPABASE_PRODUCTS_TABLE)
      .upsert(rows, { onConflict: 'id' });

    if (!error) {
      return { ok: true };
    }

    const msg = error.message || '';
    const code = error.code || '';

    // Unknown column in kadi_products -> strip it from future upserts and retry
    const colMatch =
      msg.match(/Could not find the ['"]([^'"]+)['"] column/i) ||
      msg.match(/column ['"]([^'"]+)['"] does not exist/i);
    if ((code === 'PGRST204' || colMatch) && colMatch?.[1]) {
      const badCol = colMatch[1];
      if (!cachedFlavor.disallowedCols.has(badCol)) {
        cachedFlavor.disallowedCols.add(badCol);
        continue;
      }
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
  if (lower.includes('failed to fetch') || lower.includes('network') || lower.includes('offline')) {
    return isAr
      ? 'لا يوجد اتصال بالإنترنت — البيانات محفوظة بأمان في قاعدة kadi_db محلياً.'
      : 'Offline — all products and photos are saved locally in kadi_db.';
  }
  return msg || (isAr ? 'خطأ غير متوقع أثناء المزامنة مع Supabase' : 'Supabase sync error');
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };
  try {
    const { auth } = await import('../firebase');
    const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // Offline or test env without Firebase token
  }
  return headers;
}

export async function pushDeletedProductToSupabase(
  snapshot: DeletedProductSnapshot
): Promise<{ success: boolean; error?: string }> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { success: false, error: 'offline' };
  }
  const client = getSupabaseClient();
  if (!client) {
    try {
      const headers = await getAuthHeaders();
      const resp = await fetch('/api/supabase/products/delete', {
        method: 'POST',
        headers,
        credentials: 'same-origin',
        body: JSON.stringify({ snapshots: [snapshot] })
      });
      if (!resp.ok) {
        const data = (await resp.json().catch(() => ({}))) as { error?: string };
        return { success: false, error: data.error || `HTTP ${resp.status}` };
      }
      return { success: true };
    } catch (err) {
      return { success: false, error: formatSupabaseSyncError(err, true) };
    }
  }
  const res = await adaptiveUpsertChunk(client, [
    {
      product: snapshot,
      deleted: true,
      updatedAtMs: snapshot.deletedAt || Date.now()
    }
  ]);
  return { success: res.ok, error: res.error };
}

export async function pushDeletedProductsBatchToSupabase(
  snapshots: DeletedProductSnapshot[]
): Promise<{ success: boolean; pushed: number; error?: string }> {
  if (!snapshots || snapshots.length === 0) {
    return { success: true, pushed: 0 };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { success: false, pushed: 0, error: 'offline' };
  }
  const client = getSupabaseClient();
  if (!client) {
    try {
      const headers = await getAuthHeaders();
      const resp = await fetch('/api/supabase/products/delete', {
        method: 'POST',
        headers,
        credentials: 'same-origin',
        body: JSON.stringify({ snapshots })
      });
      if (!resp.ok) {
        const data = (await resp.json().catch(() => ({}))) as { error?: string };
        return { success: false, pushed: 0, error: data.error || `HTTP ${resp.status}` };
      }
      return { success: true, pushed: snapshots.length };
    } catch (err) {
      return { success: false, pushed: 0, error: formatSupabaseSyncError(err, true) };
    }
  }
  const CHUNK_SIZE = 40;
  let pushed = 0;
  for (let i = 0; i < snapshots.length; i += CHUNK_SIZE) {
    const chunk = snapshots.slice(i, i + CHUNK_SIZE).map((snap) => ({
      product: snap,
      deleted: true,
      updatedAtMs: snap.deletedAt || Date.now()
    }));
    const res = await adaptiveUpsertChunk(client, chunk);
    if (!res.ok) {
      return { success: false, pushed, error: res.error };
    }
    pushed += chunk.length;
  }
  return { success: true, pushed };
}

export async function syncProductsWithSupabase(params: {
  localProducts: Product[];
  localDeletedMap: DeletedProductInput;
}): Promise<SupabaseSyncResult> {
  const syncedAt = new Date().toISOString();

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      success: false,
      mergedProducts: params.localProducts,
      newlyDeletedIds: [],
      clearedLocalDeletedIds: [],
      pushedCount: 0,
      deletedPushedCount: 0,
      pulledCount: 0,
      syncedAt,
      error: 'أوفلاين: التغييرات محفوظة محلياً في kadi_db وستتزامن تلقائياً عند عودة الإنترنت'
    };
  }

  // 1. Ensure local products have <= 300x300 compressed Base64 images before merge/push
  const compressedLocal = await ensureProductsHaveCompressedBase64Images(params.localProducts);
  const client = getSupabaseClient();

  if (!client) {
    try {
      const headers = await getAuthHeaders();
      const pullResp = await fetch('/api/supabase/products/pull', {
        method: 'POST',
        headers,
        credentials: 'same-origin'
      });
      if (!pullResp.ok) {
        const errBody = (await pullResp.json().catch(() => ({}))) as { error?: string };
        return {
          success: false,
          mergedProducts: compressedLocal.products,
          newlyDeletedIds: [],
          clearedLocalDeletedIds: [],
          pushedCount: 0,
          deletedPushedCount: 0,
          pulledCount: 0,
          syncedAt,
          error: formatSupabaseSyncError(errBody.error || `HTTP ${pullResp.status}`, true)
        };
      }
      const pullData = (await pullResp.json()) as { rows?: Record<string, unknown>[] };
      const remoteRows = Array.isArray(pullData.rows) ? pullData.rows : [];
      detectSchemaFlavorFromRows(remoteRows);

      const merged = mergeLocalAndSupabaseProducts({
        localProducts: compressedLocal.products,
        remoteRows,
        localDeletedMap: params.localDeletedMap
      });

      const recordsToPush = [
        ...merged.productsToPush.map((p) => ({
          product: p,
          deleted: false,
          updatedAtMs: Number(p.updatedAt) || Date.now()
        })),
        ...merged.deletedToPush.map((d) => ({
          product: d,
          deleted: true,
          updatedAtMs: d.deletedAt || Date.now()
        }))
      ];

      if (recordsToPush.length > 0) {
        const pushResp = await fetch('/api/supabase/products/push', {
          method: 'POST',
          headers,
          credentials: 'same-origin',
          body: JSON.stringify({ records: recordsToPush })
        });
        if (!pushResp.ok) {
          const errBody = (await pushResp.json().catch(() => ({}))) as { error?: string };
          return {
            success: false,
            mergedProducts: merged.mergedProducts,
            newlyDeletedIds: merged.newlyDeletedIds,
            clearedLocalDeletedIds: merged.clearedLocalDeletedIds,
            pushedCount: 0,
            deletedPushedCount: 0,
            pulledCount: remoteRows.length,
            syncedAt,
            error: formatSupabaseSyncError(errBody.error || `HTTP ${pushResp.status}`, true)
          };
        }
      }

      return {
        success: true,
        mergedProducts: merged.mergedProducts,
        newlyDeletedIds: merged.newlyDeletedIds,
        clearedLocalDeletedIds: merged.clearedLocalDeletedIds,
        pushedCount: merged.productsToPush.length,
        deletedPushedCount: merged.deletedToPush.length,
        pulledCount: remoteRows.length,
        syncedAt
      };
    } catch (err) {
      return {
        success: false,
        mergedProducts: compressedLocal.products,
        newlyDeletedIds: [],
        clearedLocalDeletedIds: [],
        pushedCount: 0,
        deletedPushedCount: 0,
        pulledCount: 0,
        syncedAt,
        error: formatSupabaseSyncError(err, true)
      };
    }
  }

  // Fallback direct path only if caller explicitly provided client env config
  const { data: remoteData, error: pullError } = await client
    .from(SUPABASE_PRODUCTS_TABLE)
    .select('*');

  if (pullError) {
    return {
      success: false,
      mergedProducts: compressedLocal.products,
      newlyDeletedIds: [],
      clearedLocalDeletedIds: [],
      pushedCount: 0,
      deletedPushedCount: 0,
      pulledCount: 0,
      syncedAt,
      error: formatSupabaseSyncError(pullError.message || pullError.code, true)
    };
  }

  const remoteRows = Array.isArray(remoteData)
    ? (remoteData as Record<string, unknown>[])
    : [];
  detectSchemaFlavorFromRows(remoteRows);

  const merged = mergeLocalAndSupabaseProducts({
    localProducts: compressedLocal.products,
    remoteRows,
    localDeletedMap: params.localDeletedMap
  });

  const recordsToPush: Array<{
    product: Partial<Product> & { id: string };
    deleted: boolean;
    updatedAtMs: number;
  }> = [
    ...merged.productsToPush.map((p) => ({
      product: p,
      deleted: false,
      updatedAtMs: Number(p.updatedAt) || Date.now()
    })),
    ...merged.deletedToPush.map((d) => ({
      product: d,
      deleted: true,
      updatedAtMs: d.deletedAt || Date.now()
    }))
  ];

  const CHUNK_SIZE = 40;
  for (let i = 0; i < recordsToPush.length; i += CHUNK_SIZE) {
    const chunk = recordsToPush.slice(i, i + CHUNK_SIZE);
    const pushRes = await adaptiveUpsertChunk(client, chunk);
    if (!pushRes.ok) {
      return {
        success: false,
        mergedProducts: merged.mergedProducts,
        newlyDeletedIds: merged.newlyDeletedIds,
        clearedLocalDeletedIds: merged.clearedLocalDeletedIds,
        pushedCount: 0,
        deletedPushedCount: 0,
        pulledCount: remoteRows.length,
        syncedAt,
        error: pushRes.error
      };
    }
  }

  return {
    success: true,
    mergedProducts: merged.mergedProducts,
    newlyDeletedIds: merged.newlyDeletedIds,
    clearedLocalDeletedIds: merged.clearedLocalDeletedIds,
    pushedCount: merged.productsToPush.length,
    deletedPushedCount: merged.deletedToPush.length,
    pulledCount: remoteRows.length,
    syncedAt
  };
}
