export interface BestsellerLike {
  sold_count?: number | null;
  soldCount?: number | null;
  is_bestseller?: boolean | null;
  isBestseller?: boolean | null;
  updatedAt?: number | null;
}

/**
 * Normalizes a product's integer sold count (`sold_count` / `soldCount`), defaulting to 0.
 */
export function getProductSoldCount(item: BestsellerLike | null | undefined): number {
  if (!item) return 0;
  const raw = item.sold_count ?? item.soldCount;
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.floor(num);
}

/**
 * Returns whether a product was manually pinned as a bestseller (`is_bestseller` / `isBestseller`).
 */
export function isProductManualBestseller(item: BestsellerLike | null | undefined): boolean {
  if (!item) return false;
  return Boolean(item.is_bestseller ?? item.isBestseller ?? false);
}

/**
 * True only if the product actually sold at least once (`sold_count > 0`)
 * OR was manually marked as bestseller (`is_bestseller === true`).
 * Newly published items (`sold_count === 0` and `is_bestseller === false`) return false.
 */
export function isProductBestseller(item: BestsellerLike | null | undefined): boolean {
  if (!item) return false;
  return getProductSoldCount(item) > 0 || isProductManualBestseller(item);
}

/**
 * Returns the next integer `sold_count` after a sale of `deltaQty`.
 * Weighted/fractional sales (e.g. 0.5 kg) increment by at least 1 so they register as sold.
 */
export function computeNextSoldCount(
  current: number | null | undefined,
  deltaQty: number | null | undefined
): number {
  const safeCurrent =
    current !== undefined && current !== null && Number.isFinite(Number(current)) && Number(current) > 0
      ? Math.floor(Number(current))
      : 0;
  const rawDelta = Number(deltaQty);
  if (!Number.isFinite(rawDelta) || rawDelta <= 0) return safeCurrent;
  const intDelta = rawDelta < 1 ? 1 : Math.round(rawDelta);
  return safeCurrent + intDelta;
}

/**
 * Filters products strictly to bestsellers (`sold_count > 0 || is_bestseller === true`)
 * and sorts by `sold_count DESC` (tie-breaking by `is_bestseller` then `updatedAt DESC`).
 */
export function filterAndSortBestsellers<T extends BestsellerLike>(items: T[]): T[] {
  return items
    .filter((item) => isProductBestseller(item))
    .sort((a, b) => {
      const diff = getProductSoldCount(b) - getProductSoldCount(a);
      if (diff !== 0) return diff;
      const bManual = isProductManualBestseller(b) ? 1 : 0;
      const aManual = isProductManualBestseller(a) ? 1 : 0;
      if (bManual !== aManual) return bManual - aManual;
      return (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0);
    });
}
