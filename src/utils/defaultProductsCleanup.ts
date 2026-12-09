import type { Product } from '../types';

export interface MinimalDeletedProductTombstoneMap {
  byId: Record<string, number>;
  byBarcode: Record<string, number>;
}

const ARABIC_DIACRITICS_REGEX = /[\u064B-\u065F\u0670\u0640]/g;

/**
 * Normalizes product titles solely to match exact unwanted legacy default demo products
 * while keeping real merchant products (e.g. "حليب سنترال", "زيت زيتون بلدي") untouched.
 */
export function normalizeProductNameForCleanup(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(ARABIC_DIACRITICS_REGEX, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/[()\[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function stripTrailingSizeTokens(norm: string): string {
  return norm
    .replace(/(?:^|\s)(?:1\s*l|1l|1\s*لتر|1\s*ليتر|لتر\s*واحد)(?=\s|$)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const LEGACY_DEMO_NAME_SIGNATURES = new Set<string>([
  // Milk UHT demo item
  'حليب سنترال معقم طازج uht',
  'حليب سنطرال معقم طازج uht',
  'حليب معقم طازج uht سنترال',
  'حليب معقم طازج uht سنطرال',
  'حليب سنترال معقم طازج',
  'حليب سنطرال معقم طازج',
  'lait frais sterilise uht centrale',
  'lait frais stérilisé uht centrale',
  'lait sterilise uht centrale',
  'centrale uht milk',
  // Olive oil Oued Souss demo item
  'زيت زيتون بكر ممتاز وادي سوس',
  'زيت زيتون بكر ممتاز واد سوس',
  'زيت زيتون وادي سوس بكر ممتاز',
  'زيت زيتون واد سوس بكر ممتاز',
  "huile d'olive vierge extra oued souss",
  'huile d’olive vierge extra oued souss',
  'huile dolive vierge extra oued souss',
  'oued souss extra virgin olive oil'
]);

/**
 * Returns true ONLY if the product matches the exact legacy default demo products
 * ("حليب سنترال معقم طازج UHT" or "زيت زيتون بكر ممتاز وادي سوس" and their exact demo variants).
 */
export function isLegacyDefaultDemoProduct(
  product?: Partial<Product> | { name?: string; nameEn?: string } | null
): boolean {
  if (!product || typeof product !== 'object') return false;
  const arNorm = stripTrailingSizeTokens(normalizeProductNameForCleanup(product.name));
  const enNorm = stripTrailingSizeTokens(normalizeProductNameForCleanup(product.nameEn));
  return (
    (arNorm.length > 0 && LEGACY_DEMO_NAME_SIGNATURES.has(arNorm)) ||
    (enNorm.length > 0 && LEGACY_DEMO_NAME_SIGNATURES.has(enNorm))
  );
}

const SYNTHETIC_DEMO_NAME_SIGNATURES = new Set<string>([
  'منتج تجريبي',
  'سلعة تجريبية',
  'منتوج تجريبي',
  'صنف تجريبي',
  'منتج وهمي',
  'سلعة وهمية',
  'تجريبي',
  'demo product',
  'test product',
  'sample product',
  'seed product',
  'dummy product',
  'produit demo',
  'produit test',
  'produit de test',
  'exemple produit'
]);

const EXPLICIT_DEMO_ID_REGEX = /^(?:prod[-_]?demo|sup[-_]?demo|demo[-_]|seed[-_])/i;
const RAW_AUTO_ID_AS_NAME_REGEX = /^(?:prod|sup|demo|seed|item|product)[-_]\d+(?:[-_a-z0-9]*)?$/i;
const SYNTHETIC_PREFIX_ID_REGEX = /^(?:prod|sup|demo|seed)[-_]/i;
const NUMBERED_DEMO_AR_REGEX = /^(?:منتج|سلعة|منتوج|صنف)\s*(?:تجريبي|تجريبية|وهمي|وهمية)\s*(?:#?\d+)?$/;
const NUMBERED_DEMO_EN_REGEX = /^(?:demo|test|sample|dummy|seed)\s*(?:product|item)\s*(?:#?\d+)?$/i;

/**
 * Identifies demo, seed, empty-name, or auto-ID-named products (such as `prod-17948...`)
 * while strictly preserving every real merchant product (even if its ID starts with `prod-`).
 */
export function isSyntheticOrDemoProduct(
  product?: Partial<Product> | { id?: string; name?: string; nameEn?: string } | null
): boolean {
  if (!product || typeof product !== 'object') return false;
  if (isLegacyDefaultDemoProduct(product)) return true;

  const id = typeof (product as { id?: unknown }).id === 'string'
    ? (product as { id: string }).id.trim()
    : '';
  if (id && EXPLICIT_DEMO_ID_REGEX.test(id)) {
    return true;
  }

  const rawName = typeof product.name === 'string' ? product.name.trim() : '';
  if (!rawName) {
    return true;
  }

  if (RAW_AUTO_ID_AS_NAME_REGEX.test(rawName)) {
    return true;
  }

  if (id && SYNTHETIC_PREFIX_ID_REGEX.test(id) && rawName.toLowerCase() === id.toLowerCase()) {
    return true;
  }

  const arNorm = normalizeProductNameForCleanup(rawName);
  const enNorm = normalizeProductNameForCleanup(product.nameEn);
  if (
    (arNorm &&
      (SYNTHETIC_DEMO_NAME_SIGNATURES.has(arNorm) ||
        NUMBERED_DEMO_AR_REGEX.test(arNorm) ||
        NUMBERED_DEMO_EN_REGEX.test(arNorm))) ||
    (enNorm &&
      (SYNTHETIC_DEMO_NAME_SIGNATURES.has(enNorm) ||
        NUMBERED_DEMO_AR_REGEX.test(enNorm) ||
        NUMBERED_DEMO_EN_REGEX.test(enNorm)))
  ) {
    return true;
  }

  return false;
}

export function splitOutLegacyDefaultDemoProducts<
  T extends Partial<Product> | { name?: string; nameEn?: string }
>(items: T[]): { clean: T[]; removed: T[] } {
  const clean: T[] = [];
  const removed: T[] = [];
  for (const item of items) {
    if (isLegacyDefaultDemoProduct(item)) {
      removed.push(item);
    } else {
      clean.push(item);
    }
  }
  return { clean, removed };
}

export function splitOutAllDemoAndSyntheticProducts<
  T extends Partial<Product> | { id?: string; name?: string; nameEn?: string }
>(items: T[]): { clean: T[]; removed: T[] } {
  const clean: T[] = [];
  const removed: T[] = [];
  for (const item of items) {
    if (isSyntheticOrDemoProduct(item)) {
      removed.push(item);
    } else {
      clean.push(item);
    }
  }
  return { clean, removed };
}

export function mergeProductTombstones(
  base: MinimalDeletedProductTombstoneMap,
  snapshots: Record<string, { id: string; deletedAt: number; barcode?: string }>
): MinimalDeletedProductTombstoneMap {
  const byId: Record<string, number> = { ...(base?.byId || {}) };
  const byBarcode: Record<string, number> = { ...(base?.byBarcode || {}) };

  for (const [id, snap] of Object.entries(snapshots || {})) {
    if (!id || !snap) continue;
    const ts = Number(snap.deletedAt) || 0;
    if (ts <= 0) continue;
    if (ts > (byId[id] || 0)) {
      byId[id] = ts;
    }
    const cleanBc = (snap.barcode || '').trim().toLowerCase();
    if (cleanBc && ts > (byBarcode[cleanBc] || 0)) {
      byBarcode[cleanBc] = ts;
    }
  }

  return { byId, byBarcode };
}

export function isProductDeletedByTombstones(
  product: Partial<Product> & { id?: string },
  tombstones: MinimalDeletedProductTombstoneMap
): boolean {
  if (!product || !product.id) return false;
  const cleanBc = (product.barcode || '').trim().toLowerCase();
  const deletedAt = Math.max(
    tombstones.byId[product.id] || 0,
    cleanBc ? tombstones.byBarcode[cleanBc] || 0 : 0
  );
  if (deletedAt <= 0) return false;
  const itemTs = Number(product.updatedAt) || 0;
  return deletedAt >= itemTs;
}
