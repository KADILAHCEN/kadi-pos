import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Order, Product } from '../../types';
import {
  buildSalesDirectorChatReply,
  computePlanScheduleStatus,
  computeSalesDirectorReport,
  computeSubtlePriceIncrease,
  createDefaultSalesDirectorConfig,
  deliverScheduledSalesDirectorPlanIfDue,
  isSalesDirectorQuestion
} from '../salesDirectorEngine';

function makeProduct(overrides: Partial<Product>): Product {
  return {
    id: overrides.id || 'p1',
    name: overrides.name || 'منتج تجريبي',
    barcode: overrides.barcode || '123456',
    categoryId: overrides.categoryId || 'cat1',
    price: overrides.price ?? 10,
    costPrice: overrides.costPrice ?? 7,
    stock: overrides.stock ?? 50,
    unitType: 'unit',
    ...overrides
  } as Product;
}

function makeOrder(params: {
  id: string;
  date: string;
  items: Array<{ productId: string; name: string; price: number; costPrice?: number; quantity: number }>;
}): Order {
  const grandTotal = params.items.reduce((s, it) => s + it.price * it.quantity, 0);
  return {
    id: params.id,
    orderNumber: params.id,
    date: params.date,
    createdAt: params.date,
    status: 'completed',
    paymentMethod: 'cash',
    subtotal: grandTotal,
    discountTotal: 0,
    taxTotal: 0,
    grandTotal,
    items: params.items.map((it) => ({
      productId: it.productId,
      productName: it.name,
      price: it.price,
      costPrice: it.costPrice,
      quantity: it.quantity,
      total: it.price * it.quantity
    }))
  } as unknown as Order;
}

/** Generates `days` distinct daily orders ending on `endDateIso`. */
function makeSpreadOrders(params: {
  product: Product;
  days: number;
  endDateIso: string;
  qtyPerOrder: number;
  prefix?: string;
}): Order[] {
  const endMs = Date.parse(params.endDateIso);
  const out: Order[] = [];
  for (let i = 0; i < params.days; i++) {
    const dt = new Date(endMs - i * 86_400_000);
    out.push(
      makeOrder({
        id: `${params.prefix || 'd'}-${i}`,
        date: dt.toISOString(),
        items: [
          {
            productId: params.product.id,
            name: params.product.name,
            price: params.product.price,
            costPrice: params.product.costPrice,
            quantity: params.qtyPerOrder
          }
        ]
      })
    );
  }
  return out;
}

describe('salesDirectorEngine (Maestro)', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => {
        store.clear();
      }
    });
  });

  it('REFUSES to rush a plan or price-increase suggestions while still learning (even across 2 months or on day 24)', () => {
    const mayo = makeProduct({ id: 'mayo', name: 'مايونيز', price: 6.5, costPrice: 5 });
    const orders: Order[] = [
      // Only 2 orders across 2 months -> NOT 30 distinct sales days!
      makeOrder({
        id: 'm1',
        date: '2026-12-15T12:00:00.000Z',
        items: [{ productId: 'mayo', name: 'مايونيز', price: 6.5, costPrice: 5, quantity: 20 }]
      }),
      makeOrder({
        id: 'm2',
        date: '2027-01-20T12:00:00.000Z',
        items: [{ productId: 'mayo', name: 'مايونيز', price: 6.5, costPrice: 5, quantity: 25 }]
      })
    ];

    const config = { ...createDefaultSalesDirectorConfig(), monthlyProfitTarget: 6000 };
    const report = computeSalesDirectorReport({
      products: [mayo],
      orders,
      config,
      now: new Date('2027-01-24T12:00:00')
    });

    expect(report.learning.distinctSalesDays).toBe(2);
    expect(report.learning.isReady).toBe(false);
    expect(report.goalTracking.goalStatus).toBe('learning');
    expect(report.schedule.isDueNow).toBe(false);
    expect(report.schedule.hasUnreadNotification).toBe(false);

    const raises = report.livePlan.suggestions.filter(
      (s) => s.action === 'raise_for_target' || s.action === 'raise_high_demand'
    );
    expect(raises).toHaveLength(0);
    expect(report.livePlan.estimatedExtraProfitFromPlan).toBe(0);

    // Must NOT deliver an official plan on day 24 before learning completes
    const delivered = deliverScheduledSalesDirectorPlanIfDue({
      products: [mayo],
      orders,
      config,
      now: new Date('2027-01-24T12:00:00')
    });
    expect(delivered.deliveredPlan).toBeNull();

    const chatReply = buildSalesDirectorChatReply(report, 'درهم');
    expect(chatReply).toContain('ما زال كيتعلم');
    expect(chatReply).toContain('28 يوم');
  });

  it('tracks cumulative multi-month average profit (e.g. 4500 + 7000 vs 6000 target)', () => {
    const mayo = makeProduct({ id: 'mayo', name: 'مايونيز', price: 6.5, costPrice: 5 });
    const orders: Order[] = [
      // Month 1 (Nov 2026): profit = 4500 (3000 * 1.50)
      makeOrder({
        id: 'm1',
        date: '2026-11-15T12:00:00.000Z',
        items: [{ productId: 'mayo', name: 'مايونيز', price: 6.5, costPrice: 5, quantity: 3000 }]
      }),
      // Month 2 (Dec 2026): profit = 7000 (2800 * 2.50)
      makeOrder({
        id: 'm2',
        date: '2026-12-15T12:00:00.000Z',
        items: [{ productId: 'mayo', name: 'مايونيز', price: 7.5, costPrice: 5, quantity: 2800 }]
      })
    ];

    const config = { ...createDefaultSalesDirectorConfig(), monthlyProfitTarget: 6000 };
    const report = computeSalesDirectorReport({
      products: [mayo],
      orders,
      config,
      now: new Date('2026-12-20T12:00:00.000Z')
    });

    expect(report.goalTracking.monthsTracked).toBe(2);
    expect(report.goalTracking.totalProfitAllMonths).toBe(11500);
    expect(report.goalTracking.cumulativeAvgProfit).toBe(5750);
    expect(report.goalTracking.cumulativeSurplusOrDeficit).toBe(-500);
    expect(report.goalTracking.nextMonthNeededProfit).toBe(6500);
  });

  it('suggests subtle Moroccan Dirham increase for mayonnaise 6.50 -> 7.00 once learning completes, without mutating products', () => {
    const nudge = computeSubtlePriceIncrease(6.5, 'steady');
    expect(nudge.suggestedPrice).toBe(7.0);
    expect(nudge.deltaPrice).toBe(0.5);
    expect(nudge.deltaPct).toBeLessThan(10);

    const mayo = makeProduct({ id: 'mayo', name: 'مايونيز', price: 6.5, costPrice: 5 });
    const orders: Order[] = makeSpreadOrders({
      product: mayo,
      days: 90,
      endDateIso: '2026-12-20T10:00:00.000Z',
      qtyPerOrder: 10
    });

    const report = computeSalesDirectorReport({
      products: [mayo],
      orders,
      config: { ...createDefaultSalesDirectorConfig(), monthlyProfitTarget: 6000 },
      now: new Date('2026-12-20T10:00:00.000Z')
    });

    expect(report.learning.isReady).toBe(true);
    const mayoSuggestion = report.livePlan.suggestions.find((s) => s.productId === 'mayo');
    expect(mayoSuggestion).toBeDefined();
    expect(mayoSuggestion!.action).toBe('raise_for_target');
    expect(mayoSuggestion!.currentPrice).toBe(6.5);
    expect(mayoSuggestion!.suggestedPrice).toBe(7.0);
    // Strict read-only guarantee: original product price is NEVER mutated
    expect(mayo.price).toBe(6.5);
  });

  it('proposes subtle upward tweak on rising-demand items even when monthly goal is met (after learning)', () => {
    const hotItem = makeProduct({ id: 'hot', name: 'عصير طبيعي', price: 10, costPrice: 6 });
    const olderOrders = makeSpreadOrders({
      product: hotItem,
      days: 16,
      endDateIso: '2026-11-18T10:00:00.000Z',
      qtyPerOrder: 100,
      prefix: 'old'
    });
    const recentOrders = makeSpreadOrders({
      product: hotItem,
      days: 16,
      endDateIso: '2026-12-20T10:00:00.000Z',
      qtyPerOrder: 150,
      prefix: 'rec'
    });

    const report = computeSalesDirectorReport({
      products: [hotItem],
      orders: [...olderOrders, ...recentOrders],
      config: { ...createDefaultSalesDirectorConfig(), monthlyProfitTarget: 6000 },
      now: new Date('2026-12-20T10:00:00.000Z')
    });

    expect(report.learning.isReady).toBe(true);
    expect(report.goalTracking.goalStatus).toBe('exceeding');
    const sug = report.livePlan.suggestions.find((s) => s.productId === 'hot');
    expect(sug?.action).toBe('raise_high_demand');
    expect(sug?.suggestedPrice).toBe(10.5);
  });

  it('protects seasonal dormant products (e.g. quiet for 3 months) instead of treating them as dead', () => {
    const seasonal = makeProduct({ id: 'seas', name: 'سلو / شباكية', price: 40, costPrice: 28 });
    const orders: Order[] = [
      makeOrder({
        id: 's1',
        date: '2026-09-10T10:00:00.000Z',
        items: [{ productId: 'seas', name: 'سلو / شباكية', price: 40, costPrice: 28, quantity: 50 }]
      })
    ];

    const report = computeSalesDirectorReport({
      products: [seasonal],
      orders,
      config: createDefaultSalesDirectorConfig(),
      now: new Date('2026-12-20T10:00:00.000Z')
    });

    expect(report.dormantSeasonalProducts).toHaveLength(1);
    const sug = report.livePlan.suggestions.find((s) => s.productId === 'seas');
    expect(sug?.action).toBe('protect_seasonal');
    expect(sug?.suggestedPrice).toBe(40);
  });

  it('strictly excludes missing/0 costPrice items from profit and stays locked even after 30 days if no valid cost exists', () => {
    const noCost = makeProduct({ id: 'nc', name: 'سلعة بلا ثمن شراء', price: 25, costPrice: 0 });
    const orders = makeSpreadOrders({
      product: noCost,
      days: 35,
      endDateIso: '2026-12-20T10:00:00.000Z',
      qtyPerOrder: 2
    });

    const report = computeSalesDirectorReport({
      products: [noCost],
      orders,
      config: createDefaultSalesDirectorConfig(),
      now: new Date('2026-12-20T10:00:00.000Z')
    });

    expect(report.goalTracking.totalProfitAllMonths).toBe(0);
    expect(report.missingCostProducts).toHaveLength(1);
    expect(report.learning.isReady).toBe(false);
    const sug = report.livePlan.suggestions.find((s) => s.productId === 'nc');
    expect(sug?.action).toBe('fix_cost_first');
  });

  it('schedules first plan on day 24, then monthly plans on day 30 (and Feb last day) once learning is ready', () => {
    const p = makeProduct({ id: 'p1', name: 'أتاي', price: 15, costPrice: 10 });
    const orders = makeSpreadOrders({
      product: p,
      days: 35,
      endDateIso: '2027-01-24T10:00:00.000Z',
      qtyPerOrder: 5
    });

    // Before day 24 -> NOT due yet
    const baseCfg = createDefaultSalesDirectorConfig();
    const day23 = computePlanScheduleStatus(baseCfg, new Date('2027-01-23T12:00:00'), true);
    expect(day23.nextPlanType).toBe('first_plan');
    expect(day23.nextScheduledDay).toBe(24);
    expect(day23.isDueNow).toBe(false);
    expect(day23.daysUntilNextPlan).toBe(1);

    // Day 24 with ready learning data -> FIRST PLAN due & delivered
    const delivered = deliverScheduledSalesDirectorPlanIfDue({
      products: [p],
      orders,
      config: baseCfg,
      now: new Date('2027-01-24T12:00:00')
    });
    expect(delivered.deliveredPlan).not.toBeNull();
    expect(delivered.deliveredPlan!.planType).toBe('first_plan');
    expect(delivered.deliveredPlan!.scheduledDay).toBe(24);

    // Same month day 30 -> do NOT send a duplicate 6 days after first plan
    const jan30 = computePlanScheduleStatus(
      delivered.updatedConfig,
      new Date('2027-01-30T12:00:00'),
      true
    );
    expect(jan30.isDueNow).toBe(false);
    expect(jan30.nextPlanType).toBe('monthly_plan');

    // February (28 days in 2027) -> safely triggers on Feb 28!
    const feb27 = computePlanScheduleStatus(
      delivered.updatedConfig,
      new Date('2027-02-27T12:00:00'),
      true
    );
    expect(feb27.isDueNow).toBe(false);
    expect(feb27.nextScheduledDay).toBe(28);

    const feb28 = deliverScheduledSalesDirectorPlanIfDue({
      products: [p],
      orders,
      config: delivered.updatedConfig,
      now: new Date('2027-02-28T12:00:00')
    });
    expect(feb28.deliveredPlan).not.toBeNull();
    expect(feb28.deliveredPlan!.planType).toBe('monthly_plan');

    // March 29 -> not due yet; March 30 -> due!
    const mar29 = computePlanScheduleStatus(
      feb28.updatedConfig,
      new Date('2027-03-29T12:00:00'),
      true
    );
    expect(mar29.isDueNow).toBe(false);
    expect(mar29.nextScheduledDay).toBe(30);

    const mar30 = computePlanScheduleStatus(
      feb28.updatedConfig,
      new Date('2027-03-30T12:00:00'),
      true
    );
    expect(mar30.isDueNow).toBe(true);
    expect(mar30.nextPlanType).toBe('monthly_plan');
  });

  it('recognizes Maestro chat questions and returns grounded Arabic reply', () => {
    expect(isSalesDirectorQuestion('شنو هي خطة الأسعار ديال المايسترو؟')).toBe(true);
    expect(isSalesDirectorQuestion('امتى كتخرج خطة يوم 24 ويوم 30؟')).toBe(true);
    expect(isSalesDirectorQuestion('سلام')).toBe(false);

    const report = computeSalesDirectorReport({
      products: [makeProduct({ id: 'm', name: 'مايونيز', price: 6.5, costPrice: 5 })],
      orders: [],
      config: createDefaultSalesDirectorConfig(),
      now: new Date('2027-01-10T10:00:00')
    });
    const reply = buildSalesDirectorChatReply(report, 'درهم');
    expect(reply).toContain('المايسترو');
    expect(reply).toContain('6000');
    expect(reply).toContain('يوم 24');
    expect(reply).toContain('ما زال كيتعلم');
  });
});
