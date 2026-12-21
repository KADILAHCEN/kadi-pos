import { describe, expect, it } from 'vitest';
import { Product, CartItem } from '../../types';
import {
  computeNextSoldCount,
  filterAndSortBestsellers,
  getProductSoldCount,
  isProductBestseller,
  isProductManualBestseller
} from '../bestsellers';
import { computeCheckoutStockDeductions } from '../posSalesWorkflows';
import {
  mapProductToSupabaseRow,
  mapSupabaseRowToProduct,
  mergeLocalAndSupabaseProducts
} from '../supabaseSync';

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: overrides.id ?? 'prod-1',
    name: overrides.name ?? 'زيت أركان أصلي',
    nameEn: overrides.nameEn ?? 'Argan Oil',
    sku: overrides.sku ?? 'SKU-1',
    barcode: overrides.barcode ?? '123456',
    categoryId: overrides.categoryId ?? 'cat-1',
    price: overrides.price ?? 100,
    costPrice: overrides.costPrice ?? 50,
    stock: overrides.stock ?? 10,
    lowStockThreshold: overrides.lowStockThreshold ?? 2,
    unitType: overrides.unitType ?? 'piece',
    published: overrides.published ?? true,
    is_published: overrides.is_published ?? true,
    ...overrides
  };
}

describe('Bestsellers helpers', () => {
  it('excludes newly published items with sold_count = 0 and is_bestseller = false', () => {
    const fresh = makeProduct({
      id: 'new-1',
      sold_count: 0,
      soldCount: 0,
      is_bestseller: false,
      isBestseller: false
    });
    const missingFields = makeProduct({ id: 'new-2' });

    expect(getProductSoldCount(fresh)).toBe(0);
    expect(isProductManualBestseller(fresh)).toBe(false);
    expect(isProductBestseller(fresh)).toBe(false);
    expect(isProductBestseller(missingFields)).toBe(false);
    expect(filterAndSortBestsellers([fresh, missingFields])).toEqual([]);
  });

  it('includes only sold_count > 0 or is_bestseller = true sorted by sold_count DESC', () => {
    const items = [
      makeProduct({ id: 'unsold', sold_count: 0, is_bestseller: false }),
      makeProduct({ id: 'sold-2', sold_count: 2, is_bestseller: false }),
      makeProduct({ id: 'manual-only', sold_count: 0, is_bestseller: true }),
      makeProduct({ id: 'sold-9', sold_count: 9, is_bestseller: false }),
      makeProduct({ id: 'sold-5-manual', sold_count: 5, is_bestseller: true })
    ];

    const result = filterAndSortBestsellers(items);
    expect(result.map((p) => p.id)).toEqual([
      'sold-9',
      'sold-5-manual',
      'sold-2',
      'manual-only'
    ]);
  });

  it('removes manually pinned item when is_bestseller is toggled back to false and sold_count is 0', () => {
    const pinned = makeProduct({ id: 'pin-1', sold_count: 0, is_bestseller: true });
    expect(filterAndSortBestsellers([pinned])).toHaveLength(1);

    const unpinned = { ...pinned, is_bestseller: false, isBestseller: false };
    expect(filterAndSortBestsellers([unpinned])).toHaveLength(0);
  });

  it('increments integer sold_count safely including fractional weighted sales', () => {
    expect(computeNextSoldCount(0, 3)).toBe(3);
    expect(computeNextSoldCount(4, 2)).toBe(6);
    expect(computeNextSoldCount(0, 0.5)).toBe(1);
    expect(computeNextSoldCount(2, 0.25)).toBe(3);
    expect(computeNextSoldCount(5, 0)).toBe(5);
    expect(computeNextSoldCount(undefined, 2)).toBe(2);
  });
});

describe('POS checkout automatic sold_count increment', () => {
  it('increments sold_count and soldCount for sold items during checkout', () => {
    const prodA = makeProduct({ id: 'p-a', stock: 10, sold_count: 0, soldCount: 0 });
    const prodB = makeProduct({ id: 'p-b', stock: 5, unitType: 'kg', sold_count: 3, soldCount: 3 });
    const prodC = makeProduct({ id: 'p-c', stock: 8, sold_count: 0, soldCount: 0 });

    const cart: CartItem[] = [
      {
        id: 'ci-a',
        productId: 'p-a',
        productName: prodA.name,
        productNameEn: prodA.nameEn,
        sku: prodA.sku,
        barcode: prodA.barcode,
        price: 100,
        costPrice: 50,
        quantity: 2,
        unitType: 'piece'
      },
      {
        id: 'ci-b',
        productId: 'p-b',
        productName: prodB.name,
        productNameEn: prodB.nameEn,
        sku: prodB.sku,
        barcode: prodB.barcode,
        price: 60,
        costPrice: 30,
        quantity: 0.5,
        unitType: 'kg'
      }
    ];

    const res = computeCheckoutStockDeductions({
      products: [prodA, prodB, prodC],
      cart,
      activeBranch: { id: 'br-1', code: 'MAIN' },
      orderNumber: 'ORD-100',
      orderDate: '2026-12-21T10:00:00.000Z',
      nowMs: 1700000000000
    });

    const updatedA = res.nextProducts.find((p) => p.id === 'p-a')!;
    const updatedB = res.nextProducts.find((p) => p.id === 'p-b')!;
    const untouchedC = res.nextProducts.find((p) => p.id === 'p-c')!;

    expect(updatedA.sold_count).toBe(2);
    expect(updatedA.soldCount).toBe(2);
    expect(updatedB.sold_count).toBe(4);
    expect(updatedB.soldCount).toBe(4);
    expect(untouchedC.sold_count).toBe(0);
    expect(filterAndSortBestsellers(res.nextProducts).map((p) => p.id)).toEqual(['p-b', 'p-a']);
  });
});

describe('Supabase bestseller & sold_count mapping', () => {
  it('maps sold_count and is_bestseller cleanly to and from Supabase rows', () => {
    const product = makeProduct({
      id: 'sb-1',
      sold_count: 7,
      soldCount: 7,
      is_bestseller: true,
      isBestseller: true
    });

    const row = mapProductToSupabaseRow(product, { flavor: { disallowedCols: new Set() } });
    expect(row.sold_count).toBe(7);
    expect(row.is_bestseller).toBe(true);

    const parsed = mapSupabaseRowToProduct({
      id: 'sb-1',
      name: 'Test',
      price: 100,
      stock: 5,
      is_published: true,
      sold_count: 7,
      is_bestseller: true
    });
    expect(parsed.product?.sold_count).toBe(7);
    expect(parsed.product?.soldCount).toBe(7);
    expect(parsed.product?.is_bestseller).toBe(true);
    expect(parsed.product?.isBestseller).toBe(true);
  });

  it('defaults missing remote sold_count to 0 and is_bestseller to false', () => {
    const parsed = mapSupabaseRowToProduct({
      id: 'sb-new',
      name: 'New Item',
      price: 50,
      stock: 10,
      is_published: true
    });
    expect(parsed.product?.sold_count).toBe(0);
    expect(parsed.product?.is_bestseller).toBe(false);
    expect(isProductBestseller(parsed.product)).toBe(false);
  });

  it('merges sold_count using Math.max and triggers push when local sold_count increased', () => {
    const localProd = makeProduct({
      id: 'merge-1',
      sold_count: 5,
      soldCount: 5,
      is_bestseller: true,
      isBestseller: true,
      updatedAt: 2000
    });
    const remoteRow = {
      id: 'merge-1',
      name: localProd.name,
      price: localProd.price,
      stock: localProd.stock,
      is_published: true,
      sold_count: 3,
      is_bestseller: false,
      updated_at: new Date(1000).toISOString()
    };

    const merged = mergeLocalAndSupabaseProducts({
      localProducts: [localProd],
      remoteRows: [remoteRow]
    });

    const out = merged.mergedProducts.find((p) => p.id === 'merge-1')!;
    expect(out.sold_count).toBe(5);
    expect(out.is_bestseller).toBe(true);
    expect(merged.productsToPush.some((p) => p.id === 'merge-1')).toBe(true);
  });
});
