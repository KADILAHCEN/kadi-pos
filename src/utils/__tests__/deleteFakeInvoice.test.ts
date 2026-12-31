import { describe, it, expect } from 'vitest';
import type {
  CreditTransaction,
  Customer,
  EmergencyOpeningSession,
  Order,
  Product,
  Shift
} from '../../types';
import { computeFakeInvoiceDeletionPlan } from '../deleteFakeInvoice';
import { calculateSalesReport } from '../posLedgerMath';
import { computeCustomerProfitDashboard } from '../customerProfitMath';

const makeProduct = (overrides: Partial<Product> = {}): Product =>
  ({
    id: 'prod-1',
    name: 'شاي أخضر',
    categoryId: 'cat-drinks',
    price: 20,
    costPrice: 12,
    stock: 10,
    soldCount: 8,
    sold_count: 8,
    sku: 'TEA-01',
    barcode: '611100000001',
    image: '',
    unitType: 'piece',
    branchStocks: { main: 10 },
    ...overrides
  }) as Product;

const makeCustomer = (overrides: Partial<Customer> = {}): Customer =>
  ({
    id: 'cust-1',
    name: 'أحمد التاجر',
    phone: '0600000001',
    points: 50,
    totalSpent: 500,
    ordersCount: 3,
    balance: 300,
    creditLimit: 2000,
    tier: 'Silver',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides
  }) as Customer;

const makeOrder = (overrides: Partial<Order> = {}): Order =>
  ({
    id: 'ord-fake',
    orderNumber: '#KD-9002',
    date: '2026-05-10T11:30:00.000Z',
    items: [
      {
        productId: 'prod-1',
        productName: 'شاي أخضر',
        price: 20,
        costPrice: 12,
        quantity: 5,
        discount: 0,
        total: 100
      }
    ],
    subtotal: 100,
    discountTotal: 0,
    taxTotal: 0,
    grandTotal: 100,
    paymentMethod: 'credit',
    status: 'completed',
    cashierName: 'مدير',
    customerId: 'cust-1',
    customerName: 'أحمد التاجر',
    branchId: 'main',
    pointsEarned: 10,
    ...overrides
  }) as Order;

const makeShift = (overrides: Partial<Shift> = {}): Shift =>
  ({
    id: 'shift-1',
    cashierName: 'مدير',
    openedAt: '2026-05-10T08:00:00.000Z',
    closedAt: '2026-05-10T20:00:00.000Z',
    startingCash: 500,
    totalCashSales: 200,
    totalCardSales: 0,
    totalApplePaySales: 0,
    totalCreditSales: 100,
    totalExpenses: 20,
    totalRefunds: 0,
    grossSales: 300,
    taxesCollected: 0,
    netSales: 300,
    totalCostOfGoods: 180,
    grossProfit: 120,
    netProfit: 100,
    status: 'closed',
    ...overrides
  }) as Shift;

describe('computeFakeInvoiceDeletionPlan', () => {
  it('deletes a fake credit invoice, restores inventory, deducts customer debt, and erases profit from all reports without touching other invoices', () => {
    const prod1 = makeProduct({
      id: 'prod-1',
      stock: 15,
      soldCount: 7,
      sold_count: 7,
      branchStocks: { main: 15 },
      hasVariants: true,
      variants: [{ id: 'v1', name: 'كبير', sku: 'TEA-01-L', price: 20, stock: 4 }],
      batches: [{ id: 'b1', quantity: 10, expiryDate: '2027-01-01', receivedAt: '2026-01-01' }]
    });
    const prod2 = makeProduct({
      id: 'prod-2',
      name: 'قهوة',
      price: 50,
      costPrice: 30,
      stock: 20,
      soldCount: 4,
      sold_count: 4,
      branchStocks: { main: 20 }
    });

    const realOrder = makeOrder({
      id: 'ord-real',
      orderNumber: '#KD-9001',
      date: '2026-05-10T09:00:00.000Z',
      items: [
        { productId: 'prod-2', productName: 'قهوة', price: 50, costPrice: 30, quantity: 4, discount: 0, total: 200 }
      ],
      subtotal: 200,
      grandTotal: 200,
      paymentMethod: 'credit',
      pointsEarned: 20
    });

    const fakeOrder = makeOrder({
      id: 'ord-fake',
      orderNumber: '#KD-9002',
      date: '2026-05-10T11:30:00.000Z',
      items: [
        {
          productId: 'prod-1',
          productName: 'شاي أخضر',
          variantName: 'كبير',
          price: 20,
          costPrice: 12,
          quantity: 5,
          discount: 0,
          total: 100
        }
      ],
      subtotal: 100,
      grandTotal: 100,
      paymentMethod: 'credit',
      pointsEarned: 10
    });

    const cust = makeCustomer({
      id: 'cust-1',
      balance: 300,
      totalSpent: 300,
      ordersCount: 2,
      points: 30
    });

    const txs: CreditTransaction[] = [
      {
        id: 'tx-real',
        customerId: 'cust-1',
        customerName: 'أحمد التاجر',
        date: '2026-05-10T09:00:00.000Z',
        type: 'debt',
        amount: 200,
        previousBalance: 0,
        newBalance: 200,
        receiptNumber: '#KD-9001'
      },
      {
        id: 'tx-fake',
        customerId: 'cust-1',
        customerName: 'أحمد التاجر',
        date: '2026-05-10T11:30:00.000Z',
        type: 'debt',
        amount: 100,
        previousBalance: 200,
        newBalance: 300,
        receiptNumber: '#KD-9002'
      }
    ];

    const products = [prod1, prod2];
    const orders = [fakeOrder, realOrder];

    const salesBefore = calculateSalesReport(orders, products);
    expect(salesBefore.totalAmount).toBe(300);
    expect(salesBefore.totalProfit).toBe(120); // 80 (real) + 40 (fake)

    const custProfitBefore = computeCustomerProfitDashboard(
      orders,
      products,
      cust.balance,
      undefined,
      'all',
      'all',
      txs
    );
    expect(custProfitBefore.remainingDebtProfit).toBe(120);
    expect(custProfitBefore.totalGrossProfit).toBe(120);

    const plan = computeFakeInvoiceDeletionPlan({
      orderId: 'ord-fake',
      orders,
      products,
      customers: [cust],
      creditTransactions: txs,
      shiftsHistory: [
        makeShift({
          totalCashSales: 0,
          totalCreditSales: 300,
          grossSales: 300,
          netSales: 300,
          totalCostOfGoods: 180,
          grossProfit: 120,
          netProfit: 100
        })
      ],
      currentShift: makeShift({ id: 'shift-open', status: 'open', closedAt: undefined }),
      emergencySessions: [],
      currentEmergencySession: null,
      activeBranchId: 'main',
      nowMs: 1778400000000
    });

    expect(plan.ok).toBe(true);
    if (!plan.ok) return;

    // Only fake invoice removed, real invoice untouched
    expect(plan.nextOrders.map((o) => o.id)).toEqual(['ord-real']);
    expect(plan.restoredItemsCount).toBe(5);
    expect(plan.removedDebtAmount).toBe(100);
    expect(plan.removedProfitAmount).toBe(40);

    // Inventory restored accurately (stock, variant, batch, branch, soldCount)
    const updatedProd1 = plan.nextProducts.find((p) => p.id === 'prod-1')!;
    expect(updatedProd1.stock).toBe(20);
    expect(updatedProd1.branchStocks?.main).toBe(20);
    expect(updatedProd1.variants?.[0].stock).toBe(9);
    expect(updatedProd1.batches?.[0].quantity).toBe(15);
    expect(updatedProd1.soldCount).toBe(2);
    expect(updatedProd1.sold_count).toBe(2);
    expect(plan.newStockMovements).toHaveLength(1);
    expect(plan.newStockMovements[0].quantityChange).toBe(5);
    expect(plan.newStockMovements[0].newStock).toBe(20);

    // Unrelated product untouched
    const untouchedProd2 = plan.nextProducts.find((p) => p.id === 'prod-2')!;
    expect(untouchedProd2.stock).toBe(20);

    // Customer debt, spend stats, points & ledger updated; real invoice tx remains intact
    expect(plan.removedCreditTxIds).toEqual(['tx-fake']);
    expect(plan.nextCreditTransactions).toHaveLength(1);
    expect(plan.nextCreditTransactions[0].id).toBe('tx-real');
    expect(plan.nextCreditTransactions[0].newBalance).toBe(200);

    const updatedCust = plan.nextCustomers[0];
    expect(updatedCust.balance).toBe(200);
    expect(updatedCust.totalSpent).toBe(200);
    expect(updatedCust.ordersCount).toBe(1);
    expect(updatedCust.points).toBe(20);

    // Reports & customer profit now reflect ONLY the remaining real invoice
    const salesAfter = calculateSalesReport(plan.nextOrders, plan.nextProducts);
    expect(salesAfter.totalAmount).toBe(200);
    expect(salesAfter.totalProfit).toBe(80);

    const custProfitAfter = computeCustomerProfitDashboard(
      plan.nextOrders,
      plan.nextProducts,
      updatedCust.balance,
      undefined,
      'all',
      'all',
      plan.nextCreditTransactions
    );
    expect(custProfitAfter.remainingDebtProfit).toBe(80);
    expect(custProfitAfter.totalGrossProfit).toBe(80);

    // Closed shift snapshot rolled back accurately
    const updatedShift = plan.nextShiftsHistory[0];
    expect(updatedShift.grossSales).toBe(200);
    expect(updatedShift.totalCreditSales).toBe(200);
    expect(updatedShift.totalCostOfGoods).toBe(120);
    expect(updatedShift.grossProfit).toBe(80);
    expect(updatedShift.netProfit).toBe(60); // 80 - 20 expenses
  });

  it('deletes a fake cash invoice without touching the customer unrelated credit debt', () => {
    const prod = makeProduct({ id: 'prod-1', stock: 8, soldCount: 2, sold_count: 2 });
    const fakeCashOrder = makeOrder({
      id: 'ord-cash-fake',
      orderNumber: '#KD-9050',
      paymentMethod: 'cash',
      grandTotal: 40,
      subtotal: 40,
      items: [
        { productId: 'prod-1', productName: 'شاي أخضر', price: 20, costPrice: 12, quantity: 2, discount: 0, total: 40 }
      ],
      pointsEarned: 4
    });

    const cust = makeCustomer({
      id: 'cust-1',
      balance: 250,
      totalSpent: 290,
      ordersCount: 2,
      points: 14
    });

    const unrelatedDebtTx: CreditTransaction = {
      id: 'tx-unrelated',
      customerId: 'cust-1',
      customerName: 'أحمد التاجر',
      date: '2026-05-09T10:00:00.000Z',
      type: 'debt',
      amount: 250,
      previousBalance: 0,
      newBalance: 250,
      receiptNumber: '#KD-8001'
    };

    const plan = computeFakeInvoiceDeletionPlan({
      orderId: 'ord-cash-fake',
      orders: [fakeCashOrder],
      products: [prod],
      customers: [cust],
      creditTransactions: [unrelatedDebtTx],
      shiftsHistory: [],
      currentShift: makeShift({ id: 'open', status: 'open', closedAt: undefined }),
      emergencySessions: [],
      currentEmergencySession: null,
      activeBranchId: 'main',
      nowMs: 1778400001000
    });

    expect(plan.ok).toBe(true);
    if (!plan.ok) return;

    expect(plan.nextOrders).toHaveLength(0);
    expect(plan.nextProducts[0].stock).toBe(10);
    expect(plan.removedDebtAmount).toBe(0);
    expect(plan.removedCreditTxIds).toEqual([]);
    expect(plan.nextCustomers[0].balance).toBe(250);
    expect(plan.nextCustomers[0].totalSpent).toBe(250);
    expect(plan.nextCustomers[0].ordersCount).toBe(1);
    expect(plan.nextCustomers[0].points).toBe(10);
  });

  it('restores only un-returned quantities for partially_refunded invoices and never double-restocks already refunded invoices', () => {
    const prod = makeProduct({ id: 'prod-1', stock: 12, soldCount: 3, sold_count: 3 });

    const partialRefundFake = makeOrder({
      id: 'ord-part',
      orderNumber: '#KD-9060',
      status: 'partially_refunded',
      refundedAmount: 40,
      grandTotal: 100,
      paidAmount: 20,
      paymentMethod: 'credit',
      items: [
        {
          productId: 'prod-1',
          productName: 'شاي أخضر',
          price: 20,
          costPrice: 12,
          quantity: 5,
          returnedQty: 2,
          discount: 0,
          total: 100
        }
      ]
    });

    const fullyRefundedFake = makeOrder({
      id: 'ord-ref',
      orderNumber: '#KD-9061',
      status: 'refunded',
      refundedAmount: 100,
      grandTotal: 100,
      paymentMethod: 'cash',
      items: [
        {
          productId: 'prod-1',
          productName: 'شاي أخضر',
          price: 20,
          costPrice: 12,
          quantity: 5,
          returnedQty: 5,
          discount: 0,
          total: 100
        }
      ]
    });

    const cust = makeCustomer({ id: 'cust-1', balance: 80, totalSpent: 60, ordersCount: 2 });
    const planPartial = computeFakeInvoiceDeletionPlan({
      orderId: 'ord-part',
      orders: [partialRefundFake, fullyRefundedFake],
      products: [prod],
      customers: [cust],
      creditTransactions: [],
      shiftsHistory: [],
      currentShift: makeShift({ id: 'open', status: 'open', closedAt: undefined }),
      emergencySessions: [],
      currentEmergencySession: null,
      activeBranchId: 'main',
      nowMs: 1778400002000
    });

    expect(planPartial.ok).toBe(true);
    if (!planPartial.ok) return;
    // 5 sold - 2 already returned = 3 net restocked
    expect(planPartial.restoredItemsCount).toBe(3);
    expect(planPartial.nextProducts[0].stock).toBe(15);
    expect(planPartial.nextOrders.map((o) => o.id)).toEqual(['ord-ref']);

    // Now delete the already-refunded invoice -> 0 stock restoration
    const planRefunded = computeFakeInvoiceDeletionPlan({
      orderId: 'ord-ref',
      orders: planPartial.nextOrders,
      products: planPartial.nextProducts,
      customers: planPartial.nextCustomers,
      creditTransactions: planPartial.nextCreditTransactions,
      shiftsHistory: [],
      currentShift: makeShift({ id: 'open', status: 'open', closedAt: undefined }),
      emergencySessions: [],
      currentEmergencySession: null,
      activeBranchId: 'main',
      nowMs: 1778400003000
    });

    expect(planRefunded.ok).toBe(true);
    if (!planRefunded.ok) return;
    expect(planRefunded.restoredItemsCount).toBe(0);
    expect(planRefunded.restockedProducts).toHaveLength(0);
    expect(planRefunded.nextProducts[0].stock).toBe(15);
    expect(planRefunded.nextOrders).toHaveLength(0);
  });

  it('rolls back emergency overtime session stats and returns ok:false for missing order IDs', () => {
    const prod = makeProduct({ id: 'prod-1', stock: 5 });
    const overtimeFake = makeOrder({
      id: 'ord-ot',
      orderNumber: '#KD-9099',
      paymentMethod: 'cash',
      grandTotal: 100,
      isEmergencyOvertime: true,
      emergencySessionId: 'em-1',
      customerId: undefined,
      customerName: undefined
    });

    const sess: EmergencyOpeningSession = {
      id: 'em-1',
      dateKey: '2026-05-10',
      openedAt: '2026-05-10T22:00:00.000Z',
      openedBy: 'مدير',
      status: 'open',
      ordersCount: 3,
      totalSales: 350,
      cashSales: 250,
      creditSales: 100,
      customerKeys: []
    };

    const plan = computeFakeInvoiceDeletionPlan({
      orderId: 'ord-ot',
      orders: [overtimeFake],
      products: [prod],
      customers: [],
      creditTransactions: [],
      shiftsHistory: [],
      currentShift: makeShift({ id: 'open', status: 'open', closedAt: undefined }),
      emergencySessions: [sess],
      currentEmergencySession: sess,
      activeBranchId: 'main',
      nowMs: 1778400004000
    });

    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.nextEmergencySessions[0].ordersCount).toBe(2);
    expect(plan.nextEmergencySessions[0].totalSales).toBe(250);
    expect(plan.nextEmergencySessions[0].cashSales).toBe(150);
    expect(plan.nextCurrentEmergencySession?.ordersCount).toBe(2);

    const missing = computeFakeInvoiceDeletionPlan({
      orderId: 'non-existent',
      orders: [],
      products: [],
      customers: [],
      creditTransactions: [],
      shiftsHistory: [],
      currentShift: makeShift({ id: 'open', status: 'open', closedAt: undefined }),
      emergencySessions: [],
      currentEmergencySession: null,
      activeBranchId: 'main',
      nowMs: 1778400004000
    });
    expect(missing.ok).toBe(false);
  });
});
