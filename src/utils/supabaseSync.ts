/**
 * Supabase-Only Offline-First Sync Engine for `kadi_products`
 * - Connects directly to Supabase (`https://asockxmnysggfbkmoyr.supabase.co`) using the publishable key
 * - Zero Firestore dependency: completely removes Firestore `deadline-exceeded` failures on weak internet
 * - Offline-first: all writes persist immediately to IndexedDB (`kadi_db`) & pending queue (`localStorage`),
 *   then push automatically to Supabase `kadi_products` when online
 * - Soft deletes (`deleted = true`) on `kadi_products` so deleted items never resurrect
 * - Compresses local Base64 images to <= 300x300 JPEG (< 100KB) while preserving HTTPS `image_url` (Cloudinary)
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
export const SUPABASE_PENDING_SYNC_IDS_KEY = 'kadi_supabase_pending_sync_ids_v1';
export const SUPABASE_REQUEST_TIMEOUT_MS = 12_000;

export const DEFAULT_SUPABASE_URL = 'https://asockxmnysggfbkmoyr.supabase.co';
export const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_OesKbNhB0xE3oPf_l6vmhQ_EjwK8YUl';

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
let cachedClientSignature = '';
let cachedFlavor: SupabaseSchemaFlavor = {
  style: 'snake',
  updatedAtType: 'iso',
  disallowedCols: new Set<string>()
};

export function getSupabaseConfig(): { url: string; key: string } {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const rawEnvUrl = String(env?.VITE_SUPABASE_URL || '').trim();
  const rawEnvKey = String(env?.VITE_SUPABASE_ANON_KEY || '').trim();
  const url =
    rawEnvUrl && /^https?:\/\//i.test(rawEnvUrl) ? rawEnvUrl : DEFAULT_SUPABASE_URL;
  const key = rawEnvKey || DEFAULT_SUPABASE_ANON_KEY;
  return { url, key };
}

export function isSupabaseConfigured(): boolean {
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

function fetchWithTimeout(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  if (typeof AbortController === 'undefined') {
    return fetch(input, init);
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

  return fetch(input, { ...init, signal: controller.signal }).finally(() => {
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

  const explicitHttpUrl = [row.image_url, row.imageUrl, row.image]
    .find((v) => typeof v === 'string' && /^https?:\/\//i.test(v.trim()))
    ?.toString()
    .trim();

  const rawImage = resolveProductImageUrl(
    explicitHttpUrl ||
      (typeof row.image === 'string'
        ? row.image
        : typeof row.image_url === 'string'
        ? row.image_url
        : typeof row.photo === 'string'
        ? row.photo
        : undefined)
  );

  const name = String(row.name ?? '').trim();
  if (!name) {
    return { product: null, deleted, updatedAt };
  }

  const isPublished = row.published === true || row.is_published === true || row.isPublished === true;

  if (id === '__store_metadata__') {
    const product: Product = {
      id,
      name: String(row.store_name ?? row.name ?? 'Kadi POS'),
      nameEn: String(row.store_name ?? row.name ?? 'Kadi POS'),
      sku: 'STORE-META',
      barcode: '',
      categoryId: 'meta',
      price: 0,
      costPrice: 0,
      stock: 9999,
      lowStockThreshold: 0,
      unitType: 'piece',
      published: true,
      image: String(row.store_image ?? row.image ?? '').trim(),
      updatedAt
    };
    (product as any).storePhone = String(row.store_phone ?? '').trim();
    (product as any).storeAddress = String(row.store_address ?? '').trim();
    (product as any).storeImage = String(row.store_image ?? row.image ?? '').trim();
    (product as any).storeDescription = String(row.store_description ?? '').trim();
    (product as any).currency = String(row.currency ?? 'د.م').trim();
    return { product, deleted, updatedAt };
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
    ...(explicitHttpUrl ? { imageUrl: explicitHttpUrl, image_url: explicitHttpUrl } : {}),
    ...(isInlineBase64Image(rawImage) ? { imageBase64: rawImage } : {}),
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
    ...(isPublished ? { published: true } : {}),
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
  const resolvedImage =
    product.image_url ||
    product.imageUrl ||
    product.image ||
    product.imageBase64 ||
    null;
  const resolvedHttpUrl = [product.image_url, product.imageUrl, product.image].find((v) =>
    isHttpImageUrl(v)
  );

  if (product.id === '__store_metadata__') {
    return {
      id: '__store_metadata__',
      name: product.name || 'Kadi POS',
      store_name: product.name || 'Kadi POS',
      store_phone: (product as any).storePhone || '',
      store_address: (product as any).storeAddress || '',
      store_image: resolvedImage || '',
      store_description: (product as any).storeDescription || '',
      currency: (product as any).currency || 'د.م',
      published: true,
      deleted,
      updated_at: updatedAtVal
    };
  }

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
          image: resolvedImage,
          ...(resolvedHttpUrl ? { image_url: resolvedHttpUrl } : {}),
          ...(product.published !== undefined ? { published: Boolean(product.published) } : {}),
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
          image: resolvedImage,
          ...(resolvedHttpUrl ? { image_url: resolvedHttpUrl } : {}),
          ...(product.published !== undefined ? { published: Boolean(product.published) } : {}),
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
      const mergedPublished = Boolean(localProd.published || remProd.published);
      const mergedImg =
        (isHttpImageUrl(winner.image_url || winner.imageUrl || winner.image)
          ? winner.image_url || winner.imageUrl || winner.image
          : undefined) ||
        (isInlineBase64Image(winner.image) ? winner.image : undefined) ||
        (isHttpImageUrl(localProd.image_url || localProd.imageUrl || localProd.image)
          ? localProd.image_url || localProd.imageUrl || localProd.image
          : undefined) ||
        (isInlineBase64Image(localProd.image) ? localProd.image : undefined) ||
        (isHttpImageUrl(remProd.image_url || remProd.imageUrl || remProd.image)
          ? remProd.image_url || remProd.imageUrl || remProd.image
          : undefined) ||
        (isInlineBase64Image(remProd.image) ? remProd.image : undefined) ||
        winner.image ||
        localProd.image ||
        remProd.image;

      const mergedItem: Product = {
        ...winner,
        ...(mergedImg ? { image: mergedImg } : {}),
        ...(isHttpImageUrl(mergedImg) ? { imageUrl: mergedImg, image_url: mergedImg } : {}),
        ...(mergedPublished ? { published: true } : {})
      };
      mergedProducts.push(mergedItem);

      const remoteNeedsImageUpgrade =
        Boolean(mergedImg) &&
        (isInlineBase64Image(mergedImg) || isHttpImageUrl(mergedImg)) &&
        remProd.image !== mergedImg;
      const remoteNeedsPublishFlag = mergedPublished && !remProd.published;
      if (localProdTs > remProdTs || remoteNeedsImageUpgrade || remoteNeedsPublishFlag) {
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

async function adaptiveUpsertChunk(
  client: SupabaseClient,
  records: Array<{ product: Partial<Product> & { id: string }; deleted: boolean; updatedAtMs: number }>
): Promise<{ ok: boolean; error?: string }> {
  if (records.length === 0) return { ok: true };

  for (let attempt = 0; attempt < 12; attempt++) {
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

export async function pushSingleProductToSupabase(product: Product): Promise<{
  cloudSynced: boolean;
  imageBase64?: string;
  imageUrl?: string;
  error?: string;
}> {
  if (!product?.id || isSyntheticOrDemoProduct(product)) {
    return { cloudSynced: false, error: 'Invalid product' };
  }

  const compressedRes = await ensureProductsHaveCompressedBase64Images([product]);
  const prepared = compressedRes.products[0] || product;

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    enqueueSupabasePendingSyncId(prepared.id);
    return {
      cloudSynced: false,
      error: formatSupabaseSyncError('offline', true)
    };
  }

  const client = getSupabaseClient();
  if (!client) {
    enqueueSupabasePendingSyncId(prepared.id);
    return {
      cloudSynced: false,
      error: 'إعدادات Supabase غير مكتملة'
    };
  }

  const res = await adaptiveUpsertChunk(client, [
    {
      product: prepared,
      deleted: false,
      updatedAtMs: Number(prepared.updatedAt) || Date.now()
    }
  ]);

  if (!res.ok) {
    enqueueSupabasePendingSyncId(prepared.id);
    return {
      cloudSynced: false,
      error: res.error || formatSupabaseSyncError('network', true)
    };
  }

  clearSupabasePendingSyncId(prepared.id);
  const httpImg = isHttpImageUrl(prepared.image_url || prepared.imageUrl || prepared.image)
    ? (prepared.image_url || prepared.imageUrl || prepared.image)
    : undefined;
  const b64Img = isInlineBase64Image(prepared.image) ? prepared.image : undefined;

  return {
    cloudSynced: true,
    ...(b64Img ? { imageBase64: b64Img } : {}),
    ...(httpImg ? { imageUrl: httpImg } : {})
  };
}

export async function pushProductsBatchToSupabase(products: Product[]): Promise<{
  cloudSynced: boolean;
  savedCount: number;
  error?: string;
}> {
  const validProducts = products.filter((p) => p && p.id && !isSyntheticOrDemoProduct(p));
  if (validProducts.length === 0) {
    return { cloudSynced: true, savedCount: 0 };
  }

  const compressedRes = await ensureProductsHaveCompressedBase64Images(validProducts);
  const prepared = compressedRes.products;

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    enqueueSupabasePendingSyncIds(prepared.map((p) => p.id));
    return {
      cloudSynced: false,
      savedCount: 0,
      error: formatSupabaseSyncError('offline', true)
    };
  }

  const client = getSupabaseClient();
  if (!client) {
    enqueueSupabasePendingSyncIds(prepared.map((p) => p.id));
    return {
      cloudSynced: false,
      savedCount: 0,
      error: 'إعدادات Supabase غير مكتملة'
    };
  }

  let savedCount = 0;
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
      return {
        cloudSynced: false,
        savedCount,
        error: res.error
      };
    }
    clearSupabasePendingSyncIds(chunk.map((p) => p.id));
    savedCount += chunk.length;
  }

  return { cloudSynced: true, savedCount };
}

export async function pushDeletedProductToSupabase(
  snapshot: DeletedProductSnapshot
): Promise<{ success: boolean; error?: string }> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { success: false, error: 'offline' };
  }
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, error: 'إعدادات Supabase غير مكتملة' };
  }
  const res = await adaptiveUpsertChunk(client, [
    {
      product: snapshot,
      deleted: true,
      updatedAtMs: snapshot.deletedAt || Date.now()
    }
  ]);
  if (res.ok) {
    clearSupabasePendingSyncId(snapshot.id);
  }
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
    return { success: false, pushed: 0, error: 'إعدادات Supabase غير مكتملة' };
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
    clearSupabasePendingSyncIds(chunk.map((c) => c.product.id));
    pushed += chunk.length;
  }
  return { success: true, pushed };
}

export async function fetchProductsFromSupabase(): Promise<{
  success: boolean;
  products: Product[];
  error?: string;
}> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { success: false, products: [], error: 'offline' };
  }
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, products: [], error: 'إعدادات Supabase غير مكتملة' };
  }
  try {
    const { data, error } = await client.from(SUPABASE_PRODUCTS_TABLE).select('*');
    if (error) {
      return {
        success: false,
        products: [],
        error: formatSupabaseSyncError(error.message || error.code, true)
      };
    }
    const rows = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
    detectSchemaFlavorFromRows(rows);
    const out: Product[] = [];
    for (const row of rows) {
      const parsed = mapSupabaseRowToProduct(row);
      if (parsed.product && !parsed.deleted && !isSyntheticOrDemoProduct(parsed.product)) {
        out.push(parsed.product);
      }
    }
    return { success: true, products: out };
  } catch (err) {
    return {
      success: false,
      products: [],
      error: formatSupabaseSyncError(err, true)
    };
  }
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

  const client = getSupabaseClient();
  if (!client) {
    return {
      success: false,
      mergedProducts: params.localProducts,
      newlyDeletedIds: [],
      clearedLocalDeletedIds: [],
      pushedCount: 0,
      deletedPushedCount: 0,
      pulledCount: 0,
      syncedAt,
      error: 'إعدادات Supabase غير مكتملة'
    };
  }

  // 1. Ensure local products have <= 300x300 compressed Base64 images before merge/push
  const compressedLocal = await ensureProductsHaveCompressedBase64Images(params.localProducts);

  // 2. Pull existing rows directly from Supabase `kadi_products`
  let remoteData: unknown[] | null = null;
  try {
    const res = await client.from(SUPABASE_PRODUCTS_TABLE).select('*');
    if (res.error) {
      return {
        success: false,
        mergedProducts: compressedLocal.products,
        newlyDeletedIds: [],
        clearedLocalDeletedIds: [],
        pushedCount: 0,
        deletedPushedCount: 0,
        pulledCount: 0,
        syncedAt,
        error: formatSupabaseSyncError(res.error.message || res.error.code, true)
      };
    }
    remoteData = res.data;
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

  const remoteRows = Array.isArray(remoteData)
    ? (remoteData as Record<string, unknown>[])
    : [];
  detectSchemaFlavorFromRows(remoteRows);

  // 3. Merge offline-first local state + deletion tombstones with remote rows
  const merged = mergeLocalAndSupabaseProducts({
    localProducts: compressedLocal.products,
    remoteRows,
    localDeletedMap: params.localDeletedMap
  });

  // Also ensure any pending offline product IDs are pushed even if timestamps match
  const pendingIds = new Set(loadSupabasePendingSyncIds());
  const pushIdSet = new Set(merged.productsToPush.map((p) => p.id));
  const extraPendingProducts = merged.mergedProducts.filter(
    (p) => pendingIds.has(p.id) && !pushIdSet.has(p.id)
  );
  const allProductsToPush = [...merged.productsToPush, ...extraPendingProducts];

  const recordsToPush: Array<{
    product: Partial<Product> & { id: string };
    deleted: boolean;
    updatedAtMs: number;
  }> = [
    ...allProductsToPush.map((p) => ({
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

  // 4. Push merged & queued offline writes to Supabase `kadi_products`
  const CHUNK_SIZE = 40;
  for (let i = 0; i < recordsToPush.length; i += CHUNK_SIZE) {
    const chunk = recordsToPush.slice(i, i + CHUNK_SIZE);
    const pushRes = await adaptiveUpsertChunk(client, chunk);
    if (!pushRes.ok) {
      enqueueSupabasePendingSyncIds(
        recordsToPush.slice(i).filter((r) => !r.deleted).map((r) => r.product.id)
      );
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

  // Clear pending IDs that succeeded
  saveSupabasePendingSyncIds([]);

  return {
    success: true,
    mergedProducts: merged.mergedProducts,
    newlyDeletedIds: merged.newlyDeletedIds,
    clearedLocalDeletedIds: merged.clearedLocalDeletedIds,
    pushedCount: allProductsToPush.length,
    deletedPushedCount: merged.deletedToPush.length,
    pulledCount: remoteRows.length,
    syncedAt
  };
}
