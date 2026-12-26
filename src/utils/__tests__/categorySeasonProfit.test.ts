import { describe, expect, it } from 'vitest';
import type { Category, Order, Product } from '../../types';
import { calculateCategorySeasonProfits } from '../categorySeasonProfit';

const makeCategory = (id: string, name: string, color = '#10b981'): Category => ({
  id,
  name,
  nameEn: name,
  color
});

const makeProduct = (overrides: Partial<Product> & { id: string; name: string }): Product => ({
  nameEn: overrides.name,
  sku: overrides.id,
  barcode: '123456',
  categoryId: 'cat-uncategorized',
  price: 10,
  costPrice: 6,
  stock: 20,
  lowStockThreshold: 2,
  unitType: 'piece',
  ...overrides
});

const makeOrder = (
  id: string,
  date: string,
  items: Order['items'],
  status: Order['status'] = 'completed'
): Order => {
  const subtotal = items.reduce((s, i) => s + i.total, 0);
  const costTotal = items.reduce((s, i) => s + (i.costPrice || 0) * i.quantity, 0);
  return {
    id,
    orderNumber: id,
    date,
    items,
    subtotal,
    discountTotal: 0,
    taxTotal: 0,
    grandTotal: subtotal,
    costTotal,
    profitTotal: subtotal - costTotal,
    paymentMethod: 'cash',
    cashierName: 'Admin',
    status
  };
};

describe('calculateCategorySeasonProfits', () => {
  const referenceDate = new Date('2026-12-15T12:00:00Z');

  it('computes exact profit (sell - cost), sorts categories highest-to-lowest, and finds best month', () => {
    const categories: Category[] = [
      makeCategory('cat-drinks', 'مشروبات'),
      makeCategory('cat-dairy', 'ألبان'),
      makeCategory('cat-oil', 'زيوت')
    ];

    const products: Product[] = [
      makeProduct({ id: 'p-water', name: 'ماء معدني', categoryId: 'cat-drinks', price: 6, costPrice: 4 }),
      makeProduct({ id: 'p-milk', name: 'حليب', categoryId: 'cat-dairy', price: 10, costPrice: 8 }),
      makeProduct({ id: 'p-oil', name: 'زيت زيتون', categoryId: 'cat-oil', price: 80, costPrice: 55 })
    ];

    const orders: Order[] = [
      // Drinks: Aug 10 * (6 - 4) = 20 profit; Dec 4 * (6 - 4) = 8 profit => total 28
      makeOrder('o1', '2026-08-10T10:00:00Z', [
        { productId: 'p-water', productName: 'ماء معدني', quantity: 10, price: 6, costPrice: 4, discount: 0, total: 60 }
      ]),
      makeOrder('o2', '2026-12-05T10:00:00Z', [
        { productId: 'p-water', productName: 'ماء معدني', quantity: 4, price: 6, costPrice: 4, discount: 0, total: 24 }
      ]),
      // Dairy: Nov 5 * (10 - 8) = 10 profit
      makeOrder('o3', '2026-11-02T10:00:00Z', [
        { productId: 'p-milk', productName: 'حليب', quantity: 5, price: 10, costPrice: 8, discount: 0, total: 50 }
      ]),
      // Oil: Oct 2 * (80 - 55) = 50 profit (highest)
      makeOrder('o4', '2026-10-12T10:00:00Z', [
        { productId: 'p-oil', productName: 'زيت زيتون', quantity: 2, price: 80, costPrice: 55, discount: 0, total: 160 }
      ])
    ];

    const report = calculateCategorySeasonProfits(orders, products, categories, { referenceDate });

    // Sorted highest net profit to lowest: oil (50) -> drinks (28) -> dairy (10)
    expect(report.categories.map((c) => c.categoryId)).toEqual(['cat-oil', 'cat-drinks', 'cat-dairy']);
    expect(report.categories[0].netProfit).toBe(50);
    expect(report.categories[0].soldQty).toBe(2);
    expect(report.categories[0].revenue).toBe(160);
    expect(report.categories[0].bestMonth?.monthKey).toBe('2026-10');
    expect(report.categories[0].bestMonth?.profit).toBe(50);

    const drinks = report.categories[1];
    expect(drinks.monthly).toHaveLength(12);
    expect(drinks.soldQty).toBe(14);
    expect(drinks.revenue).toBe(84);
    expect(drinks.netProfit).toBe(28);
    expect(drinks.bestMonth?.monthKey).toBe('2026-08');
    expect(drinks.bestMonth?.profit).toBe(20);
    expect(report.overallBestCategory?.categoryId).toBe('cat-oil');
    expect(report.totals.netProfit).toBe(88);
    expect(report.allMissingCostProducts).toHaveLength(0);
  });

  it('excludes items with missing or zero purchase cost from profit while keeping qty/revenue and flagging them', () => {
    const categories = [makeCategory('cat-snacks', 'مقرمشات')];
    const products: Product[] = [
      makeProduct({ id: 'p-chips', name: 'شيبس', categoryId: 'cat-snacks', price: 5, costPrice: 3 }),
      makeProduct({ id: 'p-nocost0', name: 'بسكويت بدون ثمن', categoryId: 'cat-snacks', price: 7, costPrice: 0 }),
      makeProduct({
        id: 'p-nocost-undef',
        name: 'حلوى غير مسعرة',
        categoryId: 'cat-snacks',
        price: 4,
        costPrice: undefined as unknown as number
      })
    ];

    const orders: Order[] = [
      makeOrder('o1', '2026-12-01T10:00:00Z', [
        { productId: 'p-chips', productName: 'شيبس', quantity: 10, price: 5, costPrice: 3, discount: 0, total: 50 },
        { productId: 'p-nocost0', productName: 'بسكويت بدون ثمن', quantity: 5, price: 7, costPrice: 0, discount: 0, total: 35 },
        {
          productId: 'p-nocost-undef',
          productName: 'حلوى غير مسعرة',
          quantity: 3,
          price: 4,
          costPrice: undefined as unknown as number,
          discount: 0,
          total: 12
        }
      ])
    ];

    const report = calculateCategorySeasonProfits(orders, products, categories, { referenceDate });
    const snacks = report.categories[0];

    // Total qty & revenue include everything (10+5+3 = 18, 50+35+12 = 97)
    expect(snacks.soldQty).toBe(18);
    expect(snacks.revenue).toBe(97);
    // Profit ONLY includes costed item: 10 * (5 - 3) = 20
    expect(snacks.netProfit).toBe(20);
    expect(snacks.costedRevenue).toBe(50);
    expect(snacks.marginPct).toBe(40);
    // Flagged missing-cost products
    expect(snacks.missingCostCount).toBe(2);
    expect(snacks.missingCostQty).toBe(8);
    expect(snacks.missingCostRevenue).toBe(47);
    expect(report.allMissingCostProducts.map((p) => p.productId).sort()).toEqual(['p-nocost-undef', 'p-nocost0']);
    expect(report.totals.missingCostProductsCount).toBe(2);
  });

  it('skips refunded orders and deducts returnedQty accurately', () => {
    const categories = [makeCategory('cat-a', 'صنف أ')];
    const products = [makeProduct({ id: 'p1', name: 'منتج', categoryId: 'cat-a', price: 20, costPrice: 12 })];

    const orders: Order[] = [
      makeOrder(
        'o-refund',
        '2026-12-01T10:00:00Z',
        [{ productId: 'p1', productName: 'منتج', quantity: 5, price: 20, costPrice: 12, discount: 0, total: 100 }],
        'refunded'
      ),
      makeOrder('o-partial', '2026-12-02T10:00:00Z', [
        {
          productId: 'p1',
          productName: 'منتج',
          quantity: 4,
          returnedQty: 1,
          price: 20,
          costPrice: 12,
          discount: 0,
          total: 80
        }
      ])
    ];

    const report = calculateCategorySeasonProfits(orders, products, categories, { referenceDate });
    expect(report.categories[0].soldQty).toBe(3);
    expect(report.categories[0].revenue).toBe(60);
    expect(report.categories[0].netProfit).toBe(24);
  });

  it('respects line discounts/totals and sets bestMonth to null when no positive profit exists', () => {
    const categories = [makeCategory('cat-loss', 'تصفية')];
    const products = [makeProduct({ id: 'p-loss', name: 'سلعة مخفضة', categoryId: 'cat-loss', price: 20, costPrice: 15 })];

    const orders: Order[] = [
      makeOrder('o1', '2026-09-01T10:00:00Z', [
        // Sold 2 for 20 total (10 each) when cost is 15 each => profit = -10
        { productId: 'p-loss', productName: 'سلعة مخفضة', quantity: 2, price: 20, costPrice: 15, discount: 20, total: 20 }
      ])
    ];

    const report = calculateCategorySeasonProfits(orders, products, categories, { referenceDate });
    expect(report.categories[0].netProfit).toBe(-10);
    expect(report.categories[0].revenue).toBe(20);
    expect(report.categories[0].bestMonth).toBeNull();
  });

  it('groups items without category under غير مصنف and returns rolling 12 months ending at reference month', () => {
    const products = [makeProduct({ id: 'p-u', name: 'سلعة عامة', categoryId: '', price: 15, costPrice: 10 })];
    const orders: Order[] = [
      makeOrder('o1', '2026-01-15T10:00:00Z', [
        { productId: 'p-u', productName: 'سلعة عامة', quantity: 2, price: 15, costPrice: 10, discount: 0, total: 30 }
      ])
    ];

    const report = calculateCategorySeasonProfits(orders, products, [], { referenceDate });
    expect(report.months).toHaveLength(12);
    expect(report.months[0].monthKey).toBe('2026-01');
    expect(report.months[11].monthKey).toBe('2026-12');
    expect(report.categories[0].categoryId).toBe('cat-uncategorized');
    expect(report.categories[0].categoryName).toBe('غير مصنف');
    expect(report.categories[0].netProfit).toBe(10);
    expect(report.categories[0].bestMonth?.monthKey).toBe('2026-01');
  });
});
