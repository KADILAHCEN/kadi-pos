import type { Category, Order, Product } from '../types';

export interface MonthlyCategoryStat {
  monthKey: string; // YYYY-MM
  year: number;
  monthIndex: number; // 0..11
  labelAr: string;
  shortLabelAr: string;
  soldQty: number;
  revenue: number;
  profit: number;
  missingCostQty: number;
}

export interface MissingCostSoldProduct {
  productId: string;
  productName: string;
  barcode: string;
  categoryId: string;
  categoryName: string;
  soldQty: number;
  revenue: number;
}

export interface CategoryProfitRow {
  categoryId: string;
  categoryName: string;
  color: string;
  soldQty: number;
  revenue: number;
  costedRevenue: number;
  netProfit: number;
  marginPct: number | null; // null when no costed revenue
  missingCostCount: number; // distinct products sold in this category with missing cost
  missingCostQty: number;
  missingCostRevenue: number;
  missingCostProducts: MissingCostSoldProduct[];
  monthly: MonthlyCategoryStat[];
  bestMonth: MonthlyCategoryStat | null;
}

export interface CategorySeasonProfitReport {
  categories: CategoryProfitRow[];
  months: Array<{
    monthKey: string;
    year: number;
    monthIndex: number;
    labelAr: string;
    shortLabelAr: string;
  }>;
  totals: {
    soldQty: number;
    revenue: number;
    costedRevenue: number;
    netProfit: number;
    missingCostProductsCount: number;
    missingCostQty: number;
    missingCostRevenue: number;
  };
  allMissingCostProducts: MissingCostSoldProduct[];
  overallBestCategory: CategoryProfitRow | null;
}

const ARABIC_MONTHS = [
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
];

const DEFAULT_COLORS = [
  '#10b981',
  '#0ea5e9',
  '#f59e0b',
  '#8b5cf6',
  '#ef4444',
  '#14b8a6',
  '#6366f1',
  '#ec4899'
];

function round2(n: number): number {
  return Number((Number.isFinite(n) ? n : 0).toFixed(2));
}

function getValidPositiveNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function buildRolling12Months(referenceDate: Date) {
  const baseYear = referenceDate.getFullYear();
  const baseMonth = referenceDate.getMonth();
  const months: Array<{
    monthKey: string;
    year: number;
    monthIndex: number;
    labelAr: string;
    shortLabelAr: string;
  }> = [];

  for (let i = 11; i >= 0; i--) {
    const d = new Date(baseYear, baseMonth - i, 1);
    const year = d.getFullYear();
    const monthIndex = d.getMonth();
    const monthKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
    const name = ARABIC_MONTHS[monthIndex];
    months.push({
      monthKey,
      year,
      monthIndex,
      labelAr: `${name} ${year}`,
      shortLabelAr: name
    });
  }

  return months;
}

/**
 * Computes exact profit per category and rolling 12-month seasonality.
 *
 * Rules:
 * - Profit = Selling Price - Purchase Cost (for items with valid purchase cost > 0).
 * - Items WITHOUT a valid purchase cost (0 or missing/null) are EXCLUDED from profit
 *   calculation and flagged clearly in `missingCostProducts` / `allMissingCostProducts`.
 * - Categories are sorted from highest net profit to lowest net profit.
 * - Fully refunded orders and returned item quantities are excluded.
 */
export function calculateCategorySeasonProfits(
  orders: Order[],
  products: Product[],
  categories: Category[],
  options?: { referenceDate?: Date }
): CategorySeasonProfitReport {
  const referenceDate = options?.referenceDate ?? new Date();
  const months = buildRolling12Months(referenceDate);
  const monthKeySet = new Set(months.map((m) => m.monthKey));

  const productById = new Map<string, Product>();
  const productByName = new Map<string, Product>();
  for (const p of products || []) {
    if (!p) continue;
    if (p.id) productById.set(p.id, p);
    const normName = (p.name || '').trim().toLowerCase();
    if (normName && !productByName.has(normName)) {
      productByName.set(normName, p);
    }
  }

  const categoryById = new Map<string, Category>();
  for (const c of categories || []) {
    if (c && c.id && c.id !== 'cat-all') {
      categoryById.set(c.id, c);
    }
  }

  interface MutableCategoryAcc {
    categoryId: string;
    categoryName: string;
    color: string;
    soldQty: number;
    revenue: number;
    costedRevenue: number;
    netProfit: number;
    missingCostQty: number;
    missingCostRevenue: number;
    missingMap: Map<string, MissingCostSoldProduct>;
    monthlyMap: Map<string, MonthlyCategoryStat>;
  }

  const accByCategory = new Map<string, MutableCategoryAcc>();
  const allMissingMap = new Map<string, MissingCostSoldProduct>();

  const ensureCategoryAcc = (catId: string): MutableCategoryAcc => {
    let existing = accByCategory.get(catId);
    if (existing) return existing;

    const catMeta = categoryById.get(catId);
    const colorIdx = accByCategory.size % DEFAULT_COLORS.length;
    const categoryName =
      catMeta?.name?.trim() || (catId === 'cat-uncategorized' ? 'غير مصنف' : catId);

    const monthlyMap = new Map<string, MonthlyCategoryStat>();
    for (const m of months) {
      monthlyMap.set(m.monthKey, {
        monthKey: m.monthKey,
        year: m.year,
        monthIndex: m.monthIndex,
        labelAr: m.labelAr,
        shortLabelAr: m.shortLabelAr,
        soldQty: 0,
        revenue: 0,
        profit: 0,
        missingCostQty: 0
      });
    }

    existing = {
      categoryId: catId,
      categoryName,
      color: catMeta?.color || DEFAULT_COLORS[colorIdx],
      soldQty: 0,
      revenue: 0,
      costedRevenue: 0,
      netProfit: 0,
      missingCostQty: 0,
      missingCostRevenue: 0,
      missingMap: new Map(),
      monthlyMap
    };
    accByCategory.set(catId, existing);
    return existing;
  };

  for (const order of orders || []) {
    if (!order || order.status === 'refunded') continue;
    const d = new Date(order.date);
    const orderMonthKey = !Number.isNaN(d.getTime())
      ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      : '';

    for (const item of order.items || []) {
      if (!item) continue;
      const origQty = Number(item.quantity) || 0;
      const returnedQty = Number(item.returnedQty) || 0;
      const netQty = Math.max(0, origQty - returnedQty);
      if (netQty <= 0) continue;

      const cleanName = (item.productName || '').trim();
      const matchedProduct =
        (item.productId ? productById.get(item.productId) : undefined) ||
        (cleanName ? productByName.get(cleanName.toLowerCase()) : undefined);

      const rawCatId = (matchedProduct?.categoryId || '').trim();
      const catId = rawCatId && rawCatId !== 'cat-all' ? rawCatId : 'cat-uncategorized';
      const catAcc = ensureCategoryAcc(catId);

      // Compute exact unit selling price (honoring line discount / total)
      let unitSellPrice = 0;
      const rawTotal = Number(item.total);
      if (origQty > 0 && Number.isFinite(rawTotal) && rawTotal >= 0) {
        unitSellPrice = rawTotal / origQty;
      } else {
        const discountPerUnit = origQty > 0 ? (Number(item.discount) || 0) / origQty : 0;
        unitSellPrice = Math.max(0, (Number(item.price) || 0) - discountPerUnit);
      }
      const lineRevenue = unitSellPrice * netQty;

      // Determine purchase cost — NEVER invent a cost when missing or 0!
      const validItemCost = getValidPositiveNumber(item.costPrice);
      const validCatalogCost = getValidPositiveNumber(matchedProduct?.costPrice);
      const unitCost = validItemCost ?? validCatalogCost;

      catAcc.soldQty += netQty;
      catAcc.revenue += lineRevenue;

      const monthBucket = monthKeySet.has(orderMonthKey) ? catAcc.monthlyMap.get(orderMonthKey) : undefined;
      if (monthBucket) {
        monthBucket.soldQty += netQty;
        monthBucket.revenue += lineRevenue;
      }

      if (unitCost === null) {
        // Missing purchase cost -> EXCLUDE from profit and flag clearly!
        catAcc.missingCostQty += netQty;
        catAcc.missingCostRevenue += lineRevenue;
        if (monthBucket) {
          monthBucket.missingCostQty += netQty;
        }

        const missingKey = matchedProduct?.id || item.productId || `name:${cleanName.toLowerCase()}`;
        const existingCatMiss = catAcc.missingMap.get(missingKey);
        if (existingCatMiss) {
          existingCatMiss.soldQty += netQty;
          existingCatMiss.revenue += lineRevenue;
        } else {
          catAcc.missingMap.set(missingKey, {
            productId: matchedProduct?.id || item.productId || '',
            productName: matchedProduct?.name || cleanName || 'منتج غير مسمى',
            barcode: matchedProduct?.barcode || '',
            categoryId: catId,
            categoryName: catAcc.categoryName,
            soldQty: netQty,
            revenue: lineRevenue
          });
        }

        const existingGlobalMiss = allMissingMap.get(missingKey);
        if (existingGlobalMiss) {
          existingGlobalMiss.soldQty += netQty;
          existingGlobalMiss.revenue += lineRevenue;
        } else {
          allMissingMap.set(missingKey, {
            productId: matchedProduct?.id || item.productId || '',
            productName: matchedProduct?.name || cleanName || 'منتج غير مسمى',
            barcode: matchedProduct?.barcode || '',
            categoryId: catId,
            categoryName: catAcc.categoryName,
            soldQty: netQty,
            revenue: lineRevenue
          });
        }
      } else {
        // Profit = Selling Price - Purchase Cost
        const lineProfit = (unitSellPrice - unitCost) * netQty;
        catAcc.costedRevenue += lineRevenue;
        catAcc.netProfit += lineProfit;
        if (monthBucket) {
          monthBucket.profit += lineProfit;
        }
      }
    }
  }

  const rows: CategoryProfitRow[] = Array.from(accByCategory.values()).map((acc) => {
    const monthly = months.map((m) => {
      const b = acc.monthlyMap.get(m.monthKey)!;
      return {
        ...b,
        soldQty: Number(b.soldQty.toFixed(3)),
        revenue: round2(b.revenue),
        profit: round2(b.profit),
        missingCostQty: Number(b.missingCostQty.toFixed(3))
      };
    });

    let bestMonth: MonthlyCategoryStat | null = null;
    for (const m of monthly) {
      if (m.profit > 0 && (!bestMonth || m.profit > bestMonth.profit)) {
        bestMonth = m;
      }
    }

    const missingCostProducts = Array.from(acc.missingMap.values())
      .map((mp) => ({
        ...mp,
        soldQty: Number(mp.soldQty.toFixed(3)),
        revenue: round2(mp.revenue)
      }))
      .sort((a, b) => b.revenue - a.revenue);

    const netProfit = round2(acc.netProfit);
    const costedRevenue = round2(acc.costedRevenue);

    return {
      categoryId: acc.categoryId,
      categoryName: acc.categoryName,
      color: acc.color,
      soldQty: Number(acc.soldQty.toFixed(3)),
      revenue: round2(acc.revenue),
      costedRevenue,
      netProfit,
      marginPct: costedRevenue > 0 ? Number(((netProfit / costedRevenue) * 100).toFixed(1)) : null,
      missingCostCount: missingCostProducts.length,
      missingCostQty: Number(acc.missingCostQty.toFixed(3)),
      missingCostRevenue: round2(acc.missingCostRevenue),
      missingCostProducts,
      monthly,
      bestMonth
    };
  });

  // Sort from highest net profit to lowest net profit
  rows.sort((a, b) => b.netProfit - a.netProfit || b.revenue - a.revenue || a.categoryName.localeCompare(b.categoryName, 'ar'));

  const allMissingCostProducts = Array.from(allMissingMap.values())
    .map((mp) => ({
      ...mp,
      soldQty: Number(mp.soldQty.toFixed(3)),
      revenue: round2(mp.revenue)
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const totals = rows.reduce(
    (sum, r) => ({
      soldQty: Number((sum.soldQty + r.soldQty).toFixed(3)),
      revenue: round2(sum.revenue + r.revenue),
      costedRevenue: round2(sum.costedRevenue + r.costedRevenue),
      netProfit: round2(sum.netProfit + r.netProfit),
      missingCostProductsCount: allMissingCostProducts.length,
      missingCostQty: Number((sum.missingCostQty + r.missingCostQty).toFixed(3)),
      missingCostRevenue: round2(sum.missingCostRevenue + r.missingCostRevenue)
    }),
    {
      soldQty: 0,
      revenue: 0,
      costedRevenue: 0,
      netProfit: 0,
      missingCostProductsCount: allMissingCostProducts.length,
      missingCostQty: 0,
      missingCostRevenue: 0
    }
  );

  return {
    categories: rows,
    months,
    totals,
    allMissingCostProducts,
    overallBestCategory: rows.find((r) => r.netProfit > 0) || rows[0] || null
  };
}
