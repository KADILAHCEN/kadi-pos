import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  fetchLiveSupabaseStoreMetrics,
  buildSupabaseGeminiContext,
  type SupabaseStoreMetrics
} from '../supabaseAssistantData';

describe('supabaseAssistantData', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('buildSupabaseGeminiContext generates clean structured prompt context', () => {
    const mockMetrics: SupabaseStoreMetrics = {
      isLoaded: true,
      isOffline: false,
      lastSyncedAt: '2026-12-19T10:00:00.000Z',
      error: null,
      tablesStatus: {
        products: 'ok',
        sales: 'ok',
        customers: 'ok',
        credits: 'ok'
      },
      products: {
        count: 120,
        totalCostValuation: 15400,
        totalRetailValuation: 22500,
        outOfStockCount: 3,
        lowStockCount: 8,
        expiringSoonCount: 2,
        items: [
          { id: 'p1', name: 'زيت لوسيور 1L', price: 23, cost: 18, stock: 40 }
        ]
      },
      sales: {
        count: 45,
        totalRevenue: 3450,
        totalProfit: 780,
        totalDiscount: 50,
        averageOrderValue: 76.67,
        items: [
          { id: 's1', order_number: 'INV-101', total_amount: 140, profit: 32, customer_name: 'رشيد' }
        ]
      },
      customers: {
        count: 28,
        totalBalance: 1200,
        overLimitCount: 1,
        items: [
          { id: 'c1', name: 'رشيد', balance: 350, credit_limit: 1000 }
        ]
      },
      credits: {
        count: 12,
        totalRemaining: 1200,
        totalPaid: 450,
        overdueCount: 2,
        items: [
          { id: 'cr1', customer_name: 'رشيد', amount: 500, remaining_amount: 350, status: 'pending' }
        ]
      }
    };

    const ctx = buildSupabaseGeminiContext(mockMetrics);
    expect(ctx.dataSource).toContain('Supabase');
    expect((ctx.productsSummary as { totalProductsInCatalog: number }).totalProductsInCatalog).toBe(120);
    expect((ctx.salesSummary as { totalOrdersCount: number }).totalOrdersCount).toBe(45);
    expect((ctx.customersSummary as { totalRegisteredCustomers: number }).totalRegisteredCustomers).toBe(28);
    expect((ctx.creditsSummary as { totalCreditRecords: number }).totalCreditRecords).toBe(12);
  });

  it('fetchLiveSupabaseStoreMetrics returns safe offline fallback without throwing when network fails', async () => {
    // Simulate network error
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Failed to fetch'));

    const result = await fetchLiveSupabaseStoreMetrics();
    expect(result.isLoaded).toBe(true);
    expect(result.isOffline).toBe(true);
    expect(result.error).toBeTruthy();
    expect(result.products.count).toBe(0);
    expect(result.sales.count).toBe(0);
    expect(result.customers.count).toBe(0);
    expect(result.credits.count).toBe(0);
  });

  it('aggregates live table rows into accurate store metrics', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      const u = String(url);
      if (u.includes('/kadi_products?')) {
        return {
          ok: true,
          status: 200,
          json: async () => [
            { id: '1', name: 'أتاي', price: 15, cost: 10, stock: 20, expiry_date: '2026-12-25' },
            { id: '2', name: 'سكر', price: 10, cost: 8, stock: 0 }
          ]
        } as unknown as Response;
      }
      if (u.includes('/sales?')) {
        return {
          ok: true,
          status: 200,
          json: async () => [
            { id: 's1', order_number: '1', total_amount: 100, profit: 20, discount: 0, status: 'completed' },
            { id: 's2', order_number: '2', total_amount: 50, profit: 10, discount: 5, status: 'refunded' }
          ]
        } as unknown as Response;
      }
      if (u.includes('/customers?')) {
        return {
          ok: true,
          status: 200,
          json: async () => [
            { id: 'c1', name: 'كريم', balance: 400, credit_limit: 300 }
          ]
        } as unknown as Response;
      }
      if (u.includes('/credits?')) {
        return {
          ok: true,
          status: 200,
          json: async () => [
            { id: 'cr1', customer_name: 'كريم', remaining_amount: 400, paid_amount: 100, status: 'overdue' }
          ]
        } as unknown as Response;
      }
      return { ok: true, status: 200, json: async () => [] } as unknown as Response;
    });

    const result = await fetchLiveSupabaseStoreMetrics();
    expect(result.isLoaded).toBe(true);
    expect(result.products.count).toBe(2);
    expect(result.products.outOfStockCount).toBe(1);
    expect(result.products.totalRetailValuation).toBe(300); // 15*20 + 10*0
    expect(result.products.totalCostValuation).toBe(200); // 10*20 + 8*0

    // Only non-refunded sales counted
    expect(result.sales.count).toBe(1);
    expect(result.sales.totalRevenue).toBe(100);
    expect(result.sales.totalProfit).toBe(20);

    // Customer balance & limit check
    expect(result.customers.count).toBe(1);
    expect(result.customers.totalBalance).toBe(400);
    expect(result.customers.overLimitCount).toBe(1);

    // Credit details
    expect(result.credits.count).toBe(1);
    expect(result.credits.totalRemaining).toBe(400);
    expect(result.credits.overdueCount).toBe(1);
  });
});
