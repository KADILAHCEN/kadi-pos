import { describe, it, expect } from 'vitest';
import type { CreditTransaction, Customer, EmergencyOpeningSession, Order, Product, Shift } from '../../types';
import {
  computeRealCreditCollectionSummary,
  isCreditTxLinkedToOrderNumber
} from '../creditCollectionMath';
import { computeFakeInvoiceDeletionPlan } from '../deleteFakeInvoice';

describe('creditCollectionMath', () => {
  it('returns 0.00 and 0% when no real payments remain', () => {
    const empty = computeRealCreditCollectionSummary([], []);
    expect(empty.totalCollected).toBe(0);
    expect(empty.collectionRatePct).toBe(0);

    const unpaidOnly = computeRealCreditCollectionSummary(
      [{ id: 'c1', balance: 500 }],
      [
        { customerId: 'c1', type: 'debt', amount: 500 }
      ]
    );
    expect(unpaidOnly.totalCollected).toBe(0);
    expect(unpaidOnly.collectionRatePct).toBe(0);
  });

  it('ignores orphaned payment transactions belonging to deleted customers', () => {
    const res = computeRealCreditCollectionSummary(
      [{ id: 'c-active', balance: 200 }],
      [
        { customerId: 'c-active', type: 'debt', amount: 200 },
        { customerId: 'c-deleted', type: 'payment', amount: 900 }
      ]
    );
    expect(res.totalCollected).toBe(0);
    expect(res.collectionRatePct).toBe(0);
  });

  it('excludes leftover stale payments after a fake invoice/debt is deleted even with no receiptNumber', () => {
    // Only fake invoice (500 DH) existed and was paid (500 DH); its debt tx was deleted leaving stale payment tx
    const onlyFakeDeleted = computeRealCreditCollectionSummary(
      [{ id: 'c1', balance: 0 }],
      [
        { customerId: 'c1', type: 'payment', amount: 500 }
      ]
    );
    expect(onlyFakeDeleted.totalCollected).toBe(0);
    expect(onlyFakeDeleted.collectionRatePct).toBe(0);

    // Real unpaid invoice (200 DH) + deleted fake paid invoice (100 DH leftover payment tx)
    const realUnpaidPlusStaleFakePay = computeRealCreditCollectionSummary(
      [{ id: 'c1', balance: 200 }],
      [
        { customerId: 'c1', type: 'debt', amount: 200 },
        { customerId: 'c1', type: 'payment', amount: 100 }
      ]
    );
    expect(realUnpaidPlusStaleFakePay.totalCollected).toBe(0);
    expect(realUnpaidPlusStaleFakePay.collectionRatePct).toBe(0);

    // Real invoice (200 DH, paid 80 -> balance 120) + deleted fake paid invoice (100 DH leftover payment tx)
    const realPartialPlusStaleFakePay = computeRealCreditCollectionSummary(
      [{ id: 'c1', balance: 120 }],
      [
        { customerId: 'c1', type: 'debt', amount: 200 },
        { customerId: 'c1', type: 'payment', amount: 80 },
        { customerId: 'c1', type: 'payment', amount: 100 }
      ]
    );
    expect(realPartialPlusStaleFakePay.totalCollected).toBe(80);
    expect(realPartialPlusStaleFakePay.collectionRatePct).toBe(40); // 80 / (120 + 80)
  });

  it('calculates real collected amount and collection rate accurately for normal active ledgers', () => {
    const res = computeRealCreditCollectionSummary(
      [
        { id: 'c1', balance: 0 },   // settled real debt 300
        { id: 'c2', balance: 300 }  // real debt 500, paid 200
      ],
      [
        { customerId: 'c1', type: 'debt', amount: 300 },
        { customerId: 'c1', type: 'payment', amount: 300 },
        { customerId: 'c2', type: 'debt', amount: 500 },
        { customerId: 'c2', type: 'payment', amount: 200 }
      ]
    );
    expect(res.totalCollected).toBe(500);
    expect(res.collectionRatePct).toBe(63); // 500 / (300 + 500) = 62.5 -> 63%
  });

  it('ignores non-positive or invalid payment amounts', () => {
    const res = computeRealCreditCollectionSummary(
      [{ id: 'c1', balance: 0 }],
      [
        { customerId: 'c1', type: 'debt', amount: 200 },
        { customerId: 'c1', type: 'payment', amount: -50 },
        { customerId: 'c1', type: 'payment', amount: Number.NaN }
      ]
    );
    expect(res.totalCollected).toBe(0);
    expect(res.collectionRatePct).toBe(0);
  });

  it('matches invoice-linked transactions using exact token boundaries', () => {
    expect(isCreditTxLinkedToOrderNumber({ receiptNumber: '#KD-100' }, '#KD-100')).toBe(true);
    expect(isCreditTxLinkedToOrderNumber({ notes: 'إرجاع / استبدال فاتورة #KD-100' }, '#KD-100')).toBe(true);
    expect(isCreditTxLinkedToOrderNumber({ notes: 'إرجاع / استبدال فاتورة #KD-1000' }, '#KD-100')).toBe(false);
    expect(isCreditTxLinkedToOrderNumber({ notes: 'سداد دفعة جزئية من الكريدي' }, '#KD-100')).toBe(false);
  });

  it('removes payment transactions linked to a deleted fake invoice and keeps real debt and real payments intact', () => {
    const prod: Product = {
      id: 'prod-1',
      name: 'زيت زيتون',
      nameEn: 'Olive Oil',
      categoryId: 'cat-1',
      price: 100,
      costPrice: 70,
      stock: 10,
      lowStockThreshold: 2,
      soldCount: 3,
      sold_count: 3,
      sku: 'OIL-1',
      barcode: '611100000099',
      image: '',
      unitType: 'piece',
      branchStocks: { main: 10 }
    };

    const realOrder = {
      id: 'ord-real',
      orderNumber: '#KD-5001',
      date: '2026-06-01T10:00:00.000Z',
      items: [{ productId: 'prod-1', productName: 'زيت زيتون', price: 100, costPrice: 70, quantity: 2, discount: 0, total: 200 }],
      subtotal: 200,
      discountTotal: 0,
      taxTotal: 0,
      grandTotal: 200,
      paymentMethod: 'credit',
      status: 'completed',
      cashierName: 'مدير',
      customerId: 'cust-1',
      customerName: 'كريم',
      branchId: 'main'
    } as Order;

    const fakeOrder = {
      id: 'ord-fake',
      orderNumber: '#KD-5002',
      date: '2026-06-01T12:00:00.000Z',
      items: [{ productId: 'prod-1', productName: 'زيت زيتون', price: 100, costPrice: 70, quantity: 1, discount: 0, total: 100 }],
      subtotal: 100,
      discountTotal: 0,
      taxTotal: 0,
      grandTotal: 100,
      paymentMethod: 'credit',
      status: 'completed',
      cashierName: 'مدير',
      customerId: 'cust-1',
      customerName: 'كريم',
      branchId: 'main'
    } as Order;

    const cust = {
      id: 'cust-1',
      name: 'كريم',
      phone: '0600000010',
      points: 0,
      totalSpent: 300,
      ordersCount: 2,
      balance: 200, // 200 real + 100 fake - 100 fake payment
      tier: 'Silver',
      createdAt: '2026-06-01'
    } as Customer;

    const txs: CreditTransaction[] = [
      {
        id: 'tx-real-debt',
        customerId: 'cust-1',
        customerName: 'كريم',
        type: 'debt',
        amount: 200,
        date: '2026-06-01T10:00:00.000Z',
        receiptNumber: '#KD-5001',
        previousBalance: 0,
        newBalance: 200
      },
      {
        id: 'tx-fake-debt',
        customerId: 'cust-1',
        customerName: 'كريم',
        type: 'debt',
        amount: 100,
        date: '2026-06-01T12:00:00.000Z',
        receiptNumber: '#KD-5002',
        previousBalance: 200,
        newBalance: 300
      },
      {
        id: 'tx-fake-pay-receipt',
        customerId: 'cust-1',
        customerName: 'كريم',
        type: 'payment',
        amount: 60,
        date: '2026-06-01T13:00:00.000Z',
        receiptNumber: '#KD-5002',
        previousBalance: 300,
        newBalance: 240
      },
      {
        id: 'tx-fake-pay-note',
        customerId: 'cust-1',
        customerName: 'كريم',
        type: 'payment',
        amount: 40,
        date: '2026-06-01T13:30:00.000Z',
        notes: 'إرجاع / استبدال فاتورة #KD-5002',
        previousBalance: 240,
        newBalance: 200
      }
    ];

    const plan = computeFakeInvoiceDeletionPlan({
      orderId: 'ord-fake',
      orders: [fakeOrder, realOrder],
      products: [prod],
      customers: [cust],
      creditTransactions: txs,
      shiftsHistory: [],
      currentShift: { id: 'sh-1', status: 'open', openedAt: '2026-06-01T08:00:00.000Z', cashierName: 'مدير', startingCash: 0, totalCashSales: 0, totalCardSales: 0, totalApplePaySales: 0, totalCreditSales: 0, totalExpenses: 0, totalRefunds: 0, grossSales: 0, taxesCollected: 0, netSales: 0, totalCostOfGoods: 0, grossProfit: 0, netProfit: 0 } as Shift,
      emergencySessions: [] as EmergencyOpeningSession[],
      currentEmergencySession: null,
      activeBranchId: 'main',
      nowMs: 1780300000000
    });

    expect(plan.ok).toBe(true);
    if (!plan.ok) return;

    expect(plan.removedCreditTxIds.sort()).toEqual([
      'tx-fake-debt',
      'tx-fake-pay-note',
      'tx-fake-pay-receipt'
    ]);
    expect(plan.removedPaymentAmount).toBe(100);
    // Current real debt remains 200 untouched!
    expect(plan.nextCustomers[0].balance).toBe(200);
    expect(plan.nextCreditTransactions.map((t) => t.id)).toEqual(['tx-real-debt']);

    // Collection card drops cleanly to 0.00 DH and 0%!
    const summaryAfter = computeRealCreditCollectionSummary(
      plan.nextCustomers,
      plan.nextCreditTransactions
    );
    expect(summaryAfter.totalCollected).toBe(0);
    expect(summaryAfter.collectionRatePct).toBe(0);
  });
});
