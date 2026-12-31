import { describe, it, expect } from 'vitest';
import {
  computeCustomerProfitDashboard,
  computeCustomerRemainingDebtProfit
} from '../customerProfitMath';
import { CreditTransaction, Order, Product } from '../../types';

describe('customerProfitMath', () => {
  const mockProducts: Product[] = [
    {
      id: 'p1',
      name: 'Coffee',
      nameEn: 'Coffee',
      sku: 'SKU-1',
      barcode: '123',
      categoryId: 'Drinks',
      price: 20,
      costPrice: 12,
      stock: 50,
      lowStockThreshold: 5,
      unitType: 'piece',
      published: true,
      is_published: true
    },
    {
      id: 'p2',
      name: 'Sandwich',
      nameEn: 'Sandwich',
      sku: 'SKU-2',
      barcode: '124',
      categoryId: 'Food',
      price: 35,
      costPrice: 20,
      stock: 30,
      lowStockThreshold: 3,
      unitType: 'piece',
      published: true,
      is_published: true
    },
    {
      id: 'p3',
      name: 'Unknown Cost Item',
      nameEn: 'Unknown',
      sku: 'SKU-3',
      barcode: '125',
      categoryId: 'Other',
      price: 50,
      costPrice: 0,
      stock: 10,
      lowStockThreshold: 1,
      unitType: 'piece',
      published: true,
      is_published: true
    }
  ];

  const mockOrders: Order[] = [
    {
      id: 'ord-1',
      orderNumber: 'INV-001',
      date: new Date().toISOString(),
      items: [
        { productId: 'p1', productName: 'Coffee', price: 20, costPrice: 12, quantity: 2, total: 40, discount: 0 },
        { productId: 'p2', productName: 'Sandwich', price: 35, costPrice: 20, quantity: 1, total: 35, discount: 0 }
      ],
      subtotal: 75,
      grandTotal: 75,
      discountTotal: 0,
      taxTotal: 0,
      costTotal: 44,
      profitTotal: 31,
      paymentMethod: 'cash',
      status: 'completed',
      cashierName: 'Admin',
      branchId: 'br-1'
    },
    {
      id: 'ord-2',
      orderNumber: 'INV-002',
      date: new Date().toISOString(),
      items: [
        { productId: 'p3', productName: 'Unknown Cost Item', price: 50, costPrice: 0, quantity: 1, total: 50, discount: 0 }
      ],
      subtotal: 50,
      grandTotal: 50,
      discountTotal: 0,
      taxTotal: 0,
      costTotal: 0,
      profitTotal: 0,
      paymentMethod: 'credit',
      status: 'completed',
      cashierName: 'Admin',
      branchId: 'br-1'
    }
  ];

  it('calculates profit correctly and flags missing cost items', () => {
    const dash = computeCustomerProfitDashboard(mockOrders, mockProducts, 50, new Date().toISOString());

    expect(dash.totalGrossProfit).toBe(31);
    expect(dash.totalSales).toBe(125);
    expect(dash.missingCostItemsCount).toBe(1);
    expect(dash.paidInvoicesProfit).toBe(31);
    expect(dash.creditInvoicesProfit).toBe(0);
    expect(dash.remainingDebtProfit).toBe(0);
    expect(dash.remainingDebtProfitPct).toBe(0);
    expect(dash.topProfitableProducts[0].name).toBe('Coffee');
    expect(dash.topProfitableProducts[0].profit).toBe(16);
  });

  it('computes profit strictly on current remaining debt and decreases proportionally as debt is paid', () => {
    const orders: Order[] = [
      // Paid cash order must NOT be included in remaining-debt profit
      {
        id: 'ord-cash',
        orderNumber: 'INV-CASH',
        date: '2026-12-01T10:00:00.000Z',
        items: [{ productId: 'p1', productName: 'Coffee', price: 20, costPrice: 12, quantity: 5, total: 100, discount: 0 }],
        subtotal: 100,
        grandTotal: 100,
        discountTotal: 0,
        taxTotal: 0,
        costTotal: 60,
        profitTotal: 40,
        paymentMethod: 'cash',
        status: 'completed',
        cashierName: 'Admin',
        branchId: 'br-1'
      },
      // Older credit order: 200 total, 50 profit (25%)
      {
        id: 'ord-cred-old',
        orderNumber: 'INV-C1',
        date: '2026-12-02T10:00:00.000Z',
        items: [{ productId: 'p1', productName: 'Coffee', price: 20, costPrice: 15, quantity: 10, total: 200, discount: 0 }],
        subtotal: 200,
        grandTotal: 200,
        discountTotal: 0,
        taxTotal: 0,
        costTotal: 150,
        profitTotal: 50,
        paymentMethod: 'credit',
        status: 'completed',
        cashierName: 'Admin',
        branchId: 'br-1'
      },
      // Newer credit order: 400 total, 120 profit (30%)
      {
        id: 'ord-cred-new',
        orderNumber: 'INV-C2',
        date: '2026-12-05T10:00:00.000Z',
        items: [{ productId: 'p2', productName: 'Sandwich', price: 40, costPrice: 28, quantity: 10, total: 400, discount: 0 }],
        subtotal: 400,
        grandTotal: 400,
        discountTotal: 0,
        taxTotal: 0,
        costTotal: 280,
        profitTotal: 120,
        paymentMethod: 'credit',
        status: 'completed',
        cashierName: 'Admin',
        branchId: 'br-1'
      }
    ];

    // Full debt = 600 -> profit = 50 + 120 = 170, margin = 170 / 600 = 28.3%
    const fullDebt = computeCustomerRemainingDebtProfit(orders, [], mockProducts, 600);
    expect(fullDebt.remainingDebtProfit).toBe(170);
    expect(fullDebt.remainingDebtProfitPct).toBe(28.3);
    expect(fullDebt.remainingDebtProfit).toBeLessThanOrEqual(600);

    // After paying 200 (FIFO settles older 200 order -> balance = 400 -> only newer 400 order remains unpaid)
    const afterFirstPay = computeCustomerRemainingDebtProfit(orders, [], mockProducts, 400);
    expect(afterFirstPay.remainingDebtProfit).toBe(120);
    expect(afterFirstPay.remainingDebtProfitPct).toBe(30);
    expect(afterFirstPay.remainingDebtProfit).toBeLessThanOrEqual(400);

    // After paying another 200 (balance = 200 -> 50% of newer order remains unpaid -> profit = 60)
    const afterHalfPay = computeCustomerRemainingDebtProfit(orders, [], mockProducts, 200);
    expect(afterHalfPay.remainingDebtProfit).toBe(60);
    expect(afterHalfPay.remainingDebtProfitPct).toBe(30);
    expect(afterHalfPay.remainingDebtProfit).toBeLessThanOrEqual(200);

    // After full repayment (balance = 0 -> profit = 0, margin = 0)
    const settled = computeCustomerRemainingDebtProfit(orders, [], mockProducts, 0);
    expect(settled.remainingDebtProfit).toBe(0);
    expect(settled.remainingDebtProfitPct).toBe(0);
  });

  it('never counts missing or 0.00 cost items as full selling-price profit until repaired', () => {
    const orders: Order[] = [
      {
        id: 'ord-mix',
        orderNumber: 'INV-MIX',
        date: '2026-12-10T10:00:00.000Z',
        items: [
          { productId: 'p1', productName: 'Coffee', price: 20, costPrice: 12, quantity: 5, total: 100, discount: 0 }, // profit 40
          { productId: 'p3', productName: 'Unknown Cost Item', price: 50, costPrice: 0, quantity: 2, total: 100, discount: 0 } // missing cost -> profit MUST be 0, NOT 100!
        ],
        subtotal: 200,
        grandTotal: 200,
        discountTotal: 0,
        taxTotal: 0,
        costTotal: 60,
        profitTotal: 140, // even if stored profitTotal was polluted with 140, ignore it!
        paymentMethod: 'credit',
        status: 'completed',
        cashierName: 'Admin',
        branchId: 'br-1'
      }
    ];

    const resBeforeRepair = computeCustomerRemainingDebtProfit(orders, [], mockProducts, 200);
    expect(resBeforeRepair.remainingDebtProfit).toBe(40);
    expect(resBeforeRepair.remainingDebtProfitPct).toBe(20);
    expect(resBeforeRepair.hasMissingCost).toBe(true);
    expect(resBeforeRepair.missingCostItemsCount).toBe(1);

    // Now suppose cost of p3 is repaired to 35 in products catalog -> profit on p3 = (50 - 35) * 2 = 30 -> total = 70
    const repairedProducts = mockProducts.map((p) => (p.id === 'p3' ? { ...p, costPrice: 35 } : p));
    const resAfterRepair = computeCustomerRemainingDebtProfit(orders, [], repairedProducts, 200);
    expect(resAfterRepair.remainingDebtProfit).toBe(70);
    expect(resAfterRepair.remainingDebtProfitPct).toBe(35);
    expect(resAfterRepair.hasMissingCost).toBe(false);
  });

  it('supports itemized quick-debt transactions without an order and enforces profit <= balance', () => {
    const txs: CreditTransaction[] = [
      {
        id: 'tx-itemized',
        customerId: 'c1',
        customerName: 'أحمد',
        type: 'debt',
        amount: 70,
        date: '2026-12-12T10:00:00.000Z',
        previousBalance: 0,
        newBalance: 70,
        items: [
          { productId: 'p1', productName: 'Coffee', price: 20, costPrice: 12, quantity: 2, total: 40, discount: 0 }, // profit 16
          { productId: 'p3', productName: 'Unknown Cost Item', price: 30, costPrice: 0, quantity: 1, total: 30, discount: 0 } // profit 0
        ]
      }
    ];

    const full = computeCustomerRemainingDebtProfit([], txs, mockProducts, 70);
    expect(full.remainingDebtProfit).toBe(16);
    expect(full.hasMissingCost).toBe(true);
    expect(full.remainingDebtProfit).toBeLessThanOrEqual(70);

    const paidHalf = computeCustomerRemainingDebtProfit([], txs, mockProducts, 35);
    expect(paidHalf.remainingDebtProfit).toBe(8);
    expect(paidHalf.remainingDebtProfitPct).toBe(22.9);
  });
});
