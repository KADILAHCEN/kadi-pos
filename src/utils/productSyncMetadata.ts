import type { Category, Product } from '../types';
import { getProductSoldCount, isProductManualBestseller } from './bestsellers';
import { resolveCategoryNames } from './categoryNames';

export interface CanonicalProductCloudPayload extends Record<string, unknown> {
  id: string;
  canonicalId: string;
  canonical_id: string;
  name: string;
  nameEn?: string;
  barcode: string;
  sku?: string;
  category: string;
  categoryId: string;
  categoryName: string;
  categoryNameFr: string;
  categoryNameEn: string;
  price: number;
  cost: number;
  costPrice: number;
  stock: number;
  lowStockThreshold: number;
  low_stock_threshold: number;
  unitType: Product['unitType'];
  unit: Product['unitType'];
  publishSlot?: number;
  published: boolean;
  is_published: boolean;
  deleted: boolean;
  soldCount: number;
  sold_count: number;
  isBestseller: boolean;
  is_bestseller: boolean;
  imageUrl: string;
  image_url: string;
  image: string;
  images: string[];
  imageProduct?: string;
  image_2?: string;
  imageUsage?: string;
  image_3?: string;
  expiryDate?: string;
  expiry_date?: string | null;
  updatedAt: number;
  updated_at: string;
  syncVersion: number;
  sync_version: number;
}

export function isManagedCloudinaryOrHttpUrl(value?: string | null): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  return !/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(trimmed);
}

export function extractCloudinaryOnlyUrl(value?: string | null): string {
  if (!isManagedCloudinaryOrHttpUrl(value)) return '';
  return String(value).trim();
}

export function resolveCanonicalProductId(
  product: Pick<Product, 'id' | 'canonicalId' | 'canonical_id'>
): string {
  const explicit = (product.canonicalId || product.canonical_id || '').trim();
  if (explicit) return explicit;
  return String(product.id || '').trim();
}

export function resolveProductSyncVersion(
  product: Pick<Product, 'syncVersion' | 'sync_version'> | Record<string, unknown> | null | undefined
): number {
  if (!product || typeof product !== 'object') return 1;
  const raw =
    (product as Product).syncVersion ??
    (product as Product).sync_version ??
    (product as Record<string, unknown>).syncVersion ??
    (product as Record<string, unknown>).sync_version;
  const num = Number(raw);
  return Number.isFinite(num) && num >= 1 ? Math.floor(num) : 1;
}

export function computeNextProductSyncStamp(
  previous?: Pick<Product, 'updatedAt' | 'syncVersion' | 'sync_version'> | null,
  nowMs = Date.now()
): { updatedAt: number; syncVersion: number } {
  const prevUpdated = Number(previous?.updatedAt) || 0;
  const prevVersion = resolveProductSyncVersion(previous);
  return {
    updatedAt: Math.max(nowMs, prevUpdated + 1),
    syncVersion: prevVersion + 1
  };
}

/**
 * Deterministic Last-Write-Wins conflict resolver:
 * 1) Higher `updatedAt` wins
 * 2) On identical timestamp, higher `syncVersion` wins
 * 3) On equal timestamp & version, returns `'tie'` (caller picks primary)
 */
export function resolveProductConflictWinner<
  T extends { updatedAt?: number; syncVersion?: number; sync_version?: number }
>(a: T, b: T): 'a' | 'b' | 'tie' {
  const aTs = Number(a.updatedAt) || 0;
  const bTs = Number(b.updatedAt) || 0;
  if (aTs !== bTs) return aTs > bTs ? 'a' : 'b';

  const aVer = resolveProductSyncVersion(a);
  const bVer = resolveProductSyncVersion(b);
  if (aVer !== bVer) return aVer > bVer ? 'a' : 'b';

  return 'tie';
}

export function deduplicateProductsByCanonicalIdentity<
  T extends { id: string; canonicalId?: string; canonical_id?: string; updatedAt?: number; syncVersion?: number; sync_version?: number }
>(items: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of items) {
    if (!item || !item.id) continue;
    const key = (item.canonicalId || item.canonical_id || item.id).trim();
    const existing = map.get(key);
    if (!existing) {
      map.set(key, item);
      continue;
    }
    const winner = resolveProductConflictWinner(item, existing);
    if (winner === 'a') {
      map.set(key, item);
    }
  }
  return Array.from(map.values());
}

/**
 * Shared canonical product payload used identically by Supabase & Cloudflare KV,
 * keeping ONLY Cloudinary HTTPS image URLs (never base64 blobs).
 */
export function buildCanonicalProductCloudPayload(
  product: Product,
  options?: { categories?: Category[]; deleted?: boolean }
): CanonicalProductCloudPayload {
  const canonicalId = resolveCanonicalProductId(product);
  const updatedAt = Number(product.updatedAt) || Date.now();
  const syncVersion = resolveProductSyncVersion(product);
  const isPublished = Boolean(product.is_published ?? product.published ?? false);
  const deleted = options?.deleted !== undefined ? Boolean(options.deleted) : Boolean(product.deleted);

  const primaryUrl =
    extractCloudinaryOnlyUrl(product.imageUrl) ||
    extractCloudinaryOnlyUrl(product.image_url) ||
    extractCloudinaryOnlyUrl(product.image);
  const slot2Url = extractCloudinaryOnlyUrl(product.imageProduct ?? product.image_2);
  const slot3Url = extractCloudinaryOnlyUrl(product.imageUsage ?? product.image_3);

  const images: string[] = [];
  for (const u of [primaryUrl, slot2Url, slot3Url]) {
    if (u && !images.includes(u)) images.push(u);
  }
  if (Array.isArray(product.additionalImages)) {
    for (const extra of product.additionalImages) {
      const cleanExtra = extractCloudinaryOnlyUrl(extra);
      if (cleanExtra && !images.includes(cleanExtra)) {
        images.push(cleanExtra);
      }
    }
  }

  const resolvedCat = resolveCategoryNames({
    categoryId: product.categoryId || 'general',
    categories: options?.categories,
    explicitName: product.categoryName,
    explicitNameFr: product.categoryNameFr,
    explicitNameEn: product.categoryNameEn
  });

  const soldCount = getProductSoldCount(product);
  const isBestseller = isProductManualBestseller(product);
  const cleanExpiry = (product.expiryDate ?? product.expiry_date ?? '').trim();

  return {
    id: String(product.id).trim(),
    canonicalId,
    canonical_id: canonicalId,
    name: String(product.name || '').trim(),
    ...(product.nameEn ? { nameEn: String(product.nameEn).trim() } : {}),
    barcode: String(product.barcode || '').trim(),
    ...(product.sku ? { sku: String(product.sku).trim() } : {}),
    category: resolvedCat.categoryName,
    categoryId: resolvedCat.categoryId,
    categoryName: resolvedCat.categoryName,
    categoryNameFr: resolvedCat.categoryNameFr,
    categoryNameEn: resolvedCat.categoryNameEn,
    price: Number.isFinite(Number(product.price)) ? Math.max(0, Number(product.price)) : 0,
    cost: Number.isFinite(Number(product.costPrice)) ? Math.max(0, Number(product.costPrice)) : 0,
    costPrice: Number.isFinite(Number(product.costPrice)) ? Math.max(0, Number(product.costPrice)) : 0,
    stock: Number.isFinite(Number(product.stock)) ? Math.max(0, Number(product.stock)) : 0,
    lowStockThreshold: Number.isFinite(Number(product.lowStockThreshold))
      ? Math.max(0, Number(product.lowStockThreshold))
      : 5,
    low_stock_threshold: Number.isFinite(Number(product.lowStockThreshold))
      ? Math.max(0, Number(product.lowStockThreshold))
      : 5,
    unitType: product.unitType || 'piece',
    unit: product.unitType || 'piece',
    ...(product.publishSlot && Number.isInteger(product.publishSlot) && product.publishSlot >= 1
      ? { publishSlot: product.publishSlot }
      : {}),
    published: isPublished,
    is_published: isPublished,
    deleted,
    soldCount,
    sold_count: soldCount,
    isBestseller,
    is_bestseller: isBestseller,
    imageUrl: primaryUrl,
    image_url: primaryUrl,
    image: primaryUrl,
    images,
    ...(slot2Url ? { imageProduct: slot2Url, image_2: slot2Url } : {}),
    ...(slot3Url ? { imageUsage: slot3Url, image_3: slot3Url } : {}),
    ...(cleanExpiry ? { expiryDate: cleanExpiry, expiry_date: cleanExpiry } : {}),
    updatedAt,
    updated_at: new Date(updatedAt).toISOString(),
    syncVersion,
    sync_version: syncVersion
  };
}

/**
 * Extracts ONLY the canonical changed fields for minimal delta transmission.
 */
export function pickChangedCanonicalFields(
  canonical: CanonicalProductCloudPayload,
  changedKeys: string[]
): Record<string, unknown> {
  const alwaysIncluded: Record<string, unknown> = {
    id: canonical.id,
    canonicalId: canonical.canonicalId,
    canonical_id: canonical.canonical_id,
    updatedAt: canonical.updatedAt,
    updated_at: canonical.updated_at,
    syncVersion: canonical.syncVersion,
    sync_version: canonical.sync_version
  };

  if (changedKeys.length === 0) {
    return { ...canonical };
  }

  const keyAliases: Record<string, string[]> = {
    name: ['name', 'nameEn'],
    nameEn: ['nameEn'],
    price: ['price'],
    cost: ['cost', 'costPrice'],
    costPrice: ['cost', 'costPrice'],
    stock: ['stock'],
    lowStockThreshold: ['lowStockThreshold', 'low_stock_threshold'],
    low_stock_threshold: ['lowStockThreshold', 'low_stock_threshold'],
    barcode: ['barcode'],
    categoryId: ['categoryId', 'category', 'categoryName', 'categoryNameFr', 'categoryNameEn'],
    categoryName: ['category', 'categoryName', 'categoryNameFr', 'categoryNameEn'],
    unitType: ['unitType', 'unit'],
    published: ['published', 'is_published'],
    is_published: ['published', 'is_published'],
    deleted: ['deleted'],
    publishSlot: ['publishSlot'],
    image: ['image', 'imageUrl', 'image_url', 'images'],
    imageUrl: ['image', 'imageUrl', 'image_url', 'images'],
    image_url: ['image', 'imageUrl', 'image_url', 'images'],
    imageProduct: ['imageProduct', 'image_2', 'images'],
    image_2: ['imageProduct', 'image_2', 'images'],
    imageUsage: ['imageUsage', 'image_3', 'images'],
    image_3: ['imageUsage', 'image_3', 'images'],
    additionalImages: ['images'],
    expiryDate: ['expiryDate', 'expiry_date'],
    expiry_date: ['expiryDate', 'expiry_date'],
    soldCount: ['soldCount', 'sold_count'],
    isBestseller: ['isBestseller', 'is_bestseller']
  };

  const out: Record<string, unknown> = { ...alwaysIncluded };
  for (const rawKey of changedKeys) {
    const mappedKeys = keyAliases[rawKey] || [rawKey];
    for (const targetKey of mappedKeys) {
      if (targetKey in canonical) {
        out[targetKey] = canonical[targetKey];
      }
    }
  }
  return out;
}
