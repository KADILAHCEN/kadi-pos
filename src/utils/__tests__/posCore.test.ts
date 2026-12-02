import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../firebase', () => ({
  db: {},
  auth: { currentUser: null },
  OperationType: {
    CREATE: 'create',
    UPDATE: 'update',
    DELETE: 'delete',
    LIST: 'list',
    GET: 'get',
    WRITE: 'write'
  },
  handleFirestoreError: (err: unknown) => {
    throw err instanceof Error ? err : new Error(String(err));
  }
}));

import { hashPosPin, verifyPosPin, toCloudSyncedStaffUser } from '../pinSecurity';
import {
  calculateExpectedCashDrawer,
  allocateSupplierFifoPayment,
  calculateCustomerCreditBalance,
  calculateOrderSalesMetrics,
  calculateSalesReport,
  calculateInventoryReport,
  normalizeOrderFinancials
} from '../posLedgerMath';
import { computeExpenseMetrics, getLocalTodayYMD } from '../expenses';
import { buildBourseSnapshot } from '../bourseEngine';
import { parseScaleBarcode } from '../scaleBarcode';
import {
  compactStoreForFirestore,
  mergePosStoreData,
  LocalStoreSyncPayload
} from '../firestoreSync';
import {
  buildPortableCatalogHtml,
  parseUnifiedCatalogContent
} from '../catalogGmailExport';
import { Product, Shift, SupplierInvoice, CreditTransaction, Expense, Order, StoreSettings } from '../../types';

const makeProduct = (overrides: Partial<Product> & { id: string; name: string }): Product => ({
  nameEn: overrides.name,
  sku: `SKU-${overrides.id}`,
  barcode: `611${overrides.id}`,
  categoryId: 'cat_general',
  price: 10,
  costPrice: 7,
  stock: 20,
  lowStockThreshold: 5,
  unitType: 'piece',
  ...overrides
});

const makeBaseShift = (overrides: Partial<Shift> = {}): Shift => ({
  id: 'shift_1',
  shiftNumber: 1,
  cashierName: 'أحمد',
  openedAt: '2026-11-30T08:00:00.000Z',
  startingCash: 500,
  status: 'open',
  cashTransactions: [],
  expectedCash: 500,
  ...overrides
});

const makePayload = (overrides: Partial<LocalStoreSyncPayload> = {}): LocalStoreSyncPayload => ({
  products: [],
  sales: [],
  cash: {
    currentShift: makeBaseShift(),
    shiftsHistory: [],
    emergencySessions: [],
    dailyVisitorsByDate: {}
  },
  lastUpdated: 1000,
  updatedBy: 'terminal_1',
  ...overrides
});

describe('PIN Security (SHA-256 deterministic hashing & staff sync)', () => {
  it('hashes PINs deterministically per store scope without exposing plaintext', () => {
    const h1 = hashPosPin('4829', 'store_alpha');
    const h2 = hashPosPin('4829', 'store_alpha');
    const hOtherScope = hashPosPin('4829', 'store_beta');

    expect(h1).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(h1).toBe(h2);
    expect(h1).not.toContain('4829');
    expect(h1).not.toBe(hOtherScope);
  });

  it('verifies valid PINs and rejects wrong PINs cleanly', () => {
    const hash = hashPosPin('7391', 'store_x');
    expect(verifyPosPin('7391', hash, null, 'store_x')).toBe(true);
    expect(verifyPosPin(' 7391 ', hash, null, 'store_x')).toBe(true);
    expect(verifyPosPin('1234', hash, null, 'store_x')).toBe(false);
    expect(verifyPosPin('', hash, null, 'store_x')).toBe(false);
    expect(verifyPosPin('9999', undefined, '9999', 'store_x')).toBe(true);
  });

  it('converts AppUser to CloudSyncedStaffUser without leaking plaintext PIN', () => {
    const synced = toCloudSyncedStaffUser(
      {
        id: 'u_mgr',
        name: 'كريم المدير',
        role: 'manager',
        pin: '5512',
        active: true,
        createdAt: '2026-01-10',
        updatedAt: 1700000000
      },
      'store_123'
    );

    expect(synced.pinHash).toBe(hashPosPin('5512', 'store_123'));
    expect((synced as unknown as Record<string, unknown>).pin).toBeUndefined();
    expect(verifyPosPin('5512', synced.pinHash, null, 'store_123')).toBe(true);

    const existingHash = synced.pinHash;
    const preservedFromMasked = toCloudSyncedStaffUser(
      {
        id: 'u_mgr',
        name: 'كريم المدير',
        role: 'manager',
        pin: '****',
        pinHash: existingHash,
        active: true,
        createdAt: '2026-01-10',
        updatedAt: 1700000100
      },
      'store_123'
    );
    expect(preservedFromMasked.pinHash).toBe(existingHash);
    expect(verifyPosPin('5512', preservedFromMasked.pinHash, null, 'store_123')).toBe(true);
  });
});

describe('POS Financial Ledger Math', () => {
  it('computes expected cash drawer, discrepancy, and withdrawn cash accurately', () => {
    const res = calculateExpectedCashDrawer({
      startingCash: 500,
      cashSales: 1450.5,
      payIns: 100,
      payOuts: 250.25,
      creditCollectionsCash: 200,
      includeCreditCollections: true,
      actualCashCounted: 1995.25,
      retainedFloatForNextDay: 500
    });

    // 500 + 1450.5 + 100 - 250.25 + 200 = 2000.25
    expect(res.expectedCash).toBe(2000.25);
    expect(res.discrepancy).toBe(-5);
    expect(res.retainedFloatForNextDay).toBe(500);
    expect(res.merchantWithdrawnCash).toBe(1495.25);
  });

  it('allocates supplier FIFO payments across oldest unpaid invoices first', () => {
    const invoices: SupplierInvoice[] = [
      {
        id: 'inv_new',
        supplierName: 'الموزع أ',
        invoiceNumber: 'F-02',
        date: '2026-11-15',
        totalAmount: 500,
        paidAmount: 0,
        status: 'unpaid',
        createdAt: '2026-11-15T10:00:00.000Z'
      },
      {
        id: 'inv_old',
        supplierName: 'الموزع أ',
        invoiceNumber: 'F-01',
        date: '2026-11-01',
        totalAmount: 300,
        paidAmount: 100,
        status: 'partial',
        createdAt: '2026-11-01T10:00:00.000Z'
      }
    ];

    const fifo = allocateSupplierFifoPayment(invoices, 450);
    expect(fifo.allocations).toHaveLength(2);
    expect(fifo.allocations[0]).toEqual({
      invoiceId: 'inv_old',
      invoiceNumber: 'F-01',
      appliedAmount: 200,
      nextPaidAmount: 300,
      nextStatus: 'paid'
    });
    expect(fifo.allocations[1]).toEqual({
      invoiceId: 'inv_new',
      invoiceNumber: 'F-02',
      appliedAmount: 250,
      nextPaidAmount: 250,
      nextStatus: 'partial'
    });
    expect(fifo.totalApplied).toBe(450);
    expect(fifo.unallocatedRemainder).toBe(0);
  });

  it('recomputes customer credit ledger totals and repayment rate', () => {
    const txs: CreditTransaction[] = [
      {
        id: 't1',
        customerId: 'c1',
        customerName: 'سعيد',
        type: 'debt',
        amount: 400,
        date: '2026-11-01',
        previousBalance: 0,
        newBalance: 400
      },
      {
        id: 't2',
        customerId: 'c1',
        customerName: 'سعيد',
        type: 'payment',
        amount: 150,
        date: '2026-11-05',
        previousBalance: 400,
        newBalance: 250
      },
      {
        id: 't3',
        customerId: 'c1',
        customerName: 'سعيد',
        type: 'debt',
        amount: 100,
        date: '2026-11-06',
        previousBalance: 250,
        newBalance: 350
      },
      {
        id: 't4',
        customerId: 'c2',
        customerName: 'حسن',
        type: 'debt',
        amount: 900,
        date: '2026-11-06',
        previousBalance: 0,
        newBalance: 900
      }
    ];
    const ledger = calculateCustomerCreditBalance({ balance: 350 }, txs, 'c1');
    expect(ledger.totalDebtRecorded).toBe(500);
    expect(ledger.totalPaymentsRecorded).toBe(150);
    expect(ledger.computedNetBalance).toBe(350);
    expect(ledger.repaymentRatePct).toBe(30);
  });

  it('aggregates sales revenue, cost, and profit directly from invoices without recalculating from inventory catalog', () => {
    // Even if products catalog has huge/unrelated costPrice values, sales report NEVER reads products table
    const distortedCatalog: Product[] = [
      makeProduct({ id: 'p_tea', name: 'شاي', price: 15, costPrice: 9999, stock: 1000, lowStockThreshold: 5 }),
      makeProduct({ id: 'p_oil', name: 'زيت', price: 25, costPrice: 8888, stock: 500, lowStockThreshold: 5 })
    ];

    const invoices = [
      {
        id: 'inv_1',
        status: 'completed' as const,
        totalAmount: 3000,
        totalCost: 2400,
        totalProfit: 600,
        items: [{ productId: 'p_tea', quantity: 200, costPrice: 12 }]
      },
      {
        // Omits totalCost/totalProfit => calculates strictly from invoice.items[].costPrice * qty
        id: 'inv_2',
        status: 'completed' as const,
        totalAmount: 2965,
        items: [
          { productId: 'p_tea', quantity: 100, costPrice: 12 }, // 1200
          { productId: 'p_oil', quantity: 60, costPrice: 20 },  // 1200
          { productId: 'p_empty', quantity: 5, costPrice: 22 }, // 110
          { productId: 'p_low', quantity: 1, costPrice: 17 }    // 17 => 2527
        ]
      },
      {
        id: 'inv_refunded',
        status: 'refunded' as const,
        totalAmount: 800,
        totalCost: 600,
        totalProfit: 200,
        items: [{ productId: 'p_tea', quantity: 50, costPrice: 12 }]
      }
    ];

    const sales = calculateSalesReport(invoices, distortedCatalog);
    expect(sales.totalAmount).toBe(5965);
    expect(sales.totalCost).toBe(4927);
    expect(sales.totalProfit).toBe(1038);
    expect(sales.profitRatio).toBe(17.4);
    expect(sales.totalInvoices).toBe(2);

    // 97 invoices scenario: totalAmount = 5975, totalCost = 5075, totalProfit = 900 (~15.1%)
    const batch97 = Array.from({ length: 97 }, (_, idx) => ({
      id: `b_${idx}`,
      status: 'completed' as const,
      grandTotal: idx === 0 ? 61.55 + 4.65 : 61.55, // sum = 5975.00
      costTotal: idx === 0 ? 52.28 + 3.84 : 52.28,
      items: [
        {
          productId: 'p_tomato',
          quantity: 1,
          costPrice: idx === 0 ? 52.28 + 3.84 : 52.28
        }
      ]
    }));
    const report97 = calculateSalesReport(batch97);
    expect(report97.totalInvoices).toBe(97);
    expect(report97.totalAmount).toBe(5975);
    expect(report97.totalCost).toBe(5075);
    expect(report97.totalProfit).toBe(900);
    expect(report97.profitRatio).toBe(15.1);

    // Regression: corrupted/stock-inflated stored costTotal (e.g. 19695 vs 6018 sales => -13694)
    // MUST be ignored whenever order items exist; COGS = sum(soldQty * item.costPrice)
    const corruptedOrder: Order = {
      id: 'ord_corrupted',
      orderNumber: '#KD-999',
      date: '2026-12-01T10:00:00.000Z',
      items: [
        {
          productId: 'p_tea',
          productName: 'شاي',
          price: 15,
          costPrice: 12,
          quantity: 200,
          total: 3000,
          discount: 0
        },
        {
          productId: 'p_oil',
          productName: 'زيت',
          price: 30.18,
          costPrice: 18,
          quantity: 100,
          total: 3018,
          discount: 0
        }
      ],
      subtotal: 6018,
      discountTotal: 0,
      taxTotal: 0,
      grandTotal: 6018,
      costTotal: 19695,
      profitTotal: -13694,
      paymentMethod: 'cash',
      cashierName: 'أحمد',
      status: 'completed'
    };

    const repairedReport = calculateSalesReport([corruptedOrder], distortedCatalog);
    expect(repairedReport.totalAmount).toBe(6018);
    expect(repairedReport.totalCost).toBe(4200); // 200*12 + 100*18
    expect(repairedReport.totalProfit).toBe(1818);
    expect(repairedReport.profitRatio).toBe(30.2);

    const normalizedOrder = normalizeOrderFinancials(corruptedOrder);
    expect(normalizedOrder.costTotal).toBe(4200);
    expect(normalizedOrder.profitTotal).toBe(1818);

    // Fallback to catalog costPrice ONLY when order item lacks costPrice (still multiplied by soldQty, never stock)
    const missingCostCatalog = [
      makeProduct({ id: 'p_sugar', name: 'سكر', price: 12, costPrice: 9, stock: 500 })
    ];
    const missingCostMetrics = calculateOrderSalesMetrics(
      {
        status: 'completed',
        grandTotal: 60,
        items: [{ productId: 'p_sugar', quantity: 5 }]
      },
      new Map(missingCostCatalog.map((p) => [p.id, p.costPrice]))
    );
    expect(missingCostMetrics.amount).toBe(60);
    expect(missingCostMetrics.cost).toBe(45);
    expect(missingCostMetrics.profit).toBe(15);

    const inventoryProducts: Product[] = [
      makeProduct({ id: 'p_tea', name: 'شاي', price: 15, costPrice: 12, stock: 1000, lowStockThreshold: 5 }),
      makeProduct({ id: 'p_oil', name: 'زيت', price: 25, costPrice: 20, stock: 500, lowStockThreshold: 5 }),
      makeProduct({ id: 'p_empty', name: 'زبدة', price: 30, costPrice: 22, stock: 0, lowStockThreshold: 5 }),
      makeProduct({ id: 'p_low', name: 'قهوة', price: 20, costPrice: 15, stock: 3, lowStockThreshold: 5 })
    ];
    const inv = calculateInventoryReport(inventoryProducts);
    expect(inv.totalItems).toBe(1503);
    expect(inv.totalCostValue).toBe(22045);
    expect(inv.totalSaleValue).toBe(27560);
    expect(inv.expectedProfit).toBe(5515);
    expect(inv.outOfStock).toBe(1);
    expect(inv.lowStock).toBe(1);

    // Negative stock and NaN/undefined cost or price must be clamped cleanly instead of subtracting or producing NaN
    const corruptedInventory = [
      makeProduct({ id: 'p_neg', name: 'سالب', price: 20, costPrice: 15, stock: -3, lowStockThreshold: 5 }),
      makeProduct({ id: 'p_nan', name: 'غير محدد', price: Number.NaN, costPrice: Number.NaN, stock: 4, lowStockThreshold: 5 }),
      makeProduct({ id: 'p_ok', name: 'عادي', price: 10, costPrice: 6, stock: 10, lowStockThreshold: 5 })
    ];
    const safeInv = calculateInventoryReport(corruptedInventory);
    expect(safeInv.totalItems).toBe(14);
    expect(safeInv.totalCostValue).toBe(60);
    expect(safeInv.totalSaleValue).toBe(100);
    expect(safeInv.expectedProfit).toBe(40);
    expect(safeInv.inventoryMargin).toBe(40);
    expect(safeInv.outOfStock).toBe(1);
    expect(safeInv.lowStock).toBe(1);
  });

  it('separates wholesale merchandise stock purchases from operating expenses', () => {
    const today = getLocalTodayYMD();
    const expenses: Expense[] = [
      {
        id: 'e1',
        name: 'شراء بضاعة بالجملة (مخزون)',
        category: 'merchandise',
        amount: 14738,
        date: today,
        createdAt: `${today}T10:00:00.000Z`
      },
      {
        id: 'e2',
        name: 'فاتورة الكهرباء',
        category: 'electricity',
        amount: 180,
        date: today,
        createdAt: `${today}T12:00:00.000Z`
      }
    ];

    const metrics = computeExpenseMetrics(expenses);
    expect(metrics.allTimeTotal).toBe(14918);
    expect(metrics.merchandiseAllTimeTotal).toBe(14738);
    expect(metrics.operatingAllTimeTotal).toBe(180);
    // Net profit with 1038 gross sales profit & 180 operating expense stays positive (+858), never -13700!
    expect(1038 - metrics.operatingAllTimeTotal).toBe(858);
  });

  it('excludes merchandise stock purchases from buildBourseSnapshot and handles partial refunds in sales report', () => {
    const today = getLocalTodayYMD();
    const products: Product[] = [
      makeProduct({ id: 'p1', name: 'شاي', price: 20, costPrice: 15, stock: 500 })
    ];
    const orders: Order[] = [
      {
        id: 'o1',
        orderNumber: '#KD-1',
        date: `${today}T11:00:00.000Z`,
        items: [
          {
            productId: 'p1',
            productName: 'شاي',
            price: 20,
            costPrice: 15,
            quantity: 100,
            returnedQty: 20,
            total: 2000,
            discount: 0
          }
        ],
        subtotal: 2000,
        discountTotal: 0,
        taxTotal: 0,
        grandTotal: 2000,
        costTotal: 1500,
        profitTotal: 500,
        paymentMethod: 'cash',
        amountTendered: 2000,
        changeAmount: 0,
        cashierName: 'أحمد',
        status: 'partially_refunded',
        refundedAmount: 400
      }
    ];
    const expenses: Expense[] = [
      {
        id: 'em1',
        name: 'شراء سلع جملة',
        category: 'merchandise',
        amount: 14738,
        date: today,
        createdAt: `${today}T09:00:00.000Z`
      },
      {
        id: 'eo1',
        name: 'كهرباء',
        category: 'electricity',
        amount: 20,
        date: today,
        createdAt: `${today}T09:30:00.000Z`
      }
    ];

    // Net sold = 80 units => sales = 1600, COGS = 80 * 15 = 1200 => profit = 400
    const partialReport = calculateSalesReport(orders, products);
    expect(partialReport.totalAmount).toBe(1600);
    expect(partialReport.totalCost).toBe(1200);
    expect(partialReport.totalProfit).toBe(400);
    expect(partialReport.totalItems).toBe(80);

    const snapshot = buildBourseSnapshot({
      products,
      orders,
      expenses,
      cpuRecords: [],
      zakatSummary: {
        goldPricePerGram: 800,
        nisabGrams: 85,
        nisabValue: 68000,
        valuationBasis: 'cost',
        includeReceivables: true,
        inventoryCostValue: 7500,
        inventoryRetailValue: 10000,
        selectedInventoryValue: 7500,
        totalUnits: 500,
        receivablesTotal: 0,
        cashOnHand: 0,
        payableDebts: 0,
        grossZakatableAssets: 7500,
        zakatableBase: 7500,
        hasReachedNisab: false,
        excessOverNisab: 0,
        remainingToNisab: 60500,
        nisabProgressPct: 11,
        zakatRate: 0.025,
        zakatDue: 0,
        monthlyReserve: 0
      },
      settings: {
        storeName: 'متجر',
        taxRate: 0,
        currency: 'MAD',
        language: 'ar',
        subscriptionsSalesPct: 0,
        dailyFixedExpenses: {
          rentPerDay: 0,
          electricityPerDay: 0,
          internetPerDay: 0,
          transportPerDay: 0,
          otherPerDay: 0
        }
      } as StoreSettings
    });

    // Today gross profit 400 - 20 operating expense = +380 (NOT distorted by 14,738 stock purchase!)
    expect(snapshot.index.todayGrossProfit).toBe(400);
    expect(snapshot.index.todayExpensesTotal).toBe(20);
    expect(snapshot.index.netProfitToday).toBe(380);
  });
});

describe('Scale Barcode Parser (EAN-13 weight & embedded price)', () => {
  const products: Product[] = [
    makeProduct({
      id: 'p_olive',
      name: 'زيتون أسود',
      price: 40, // per kg
      unitType: 'kg',
      scalePlu: '00105'
    }),
    makeProduct({
      id: 'p_saffron',
      name: 'زعفران',
      price: 0.5, // per gram
      stock: 500,
      unitType: 'gram',
      scalePlu: '00222'
    })
  ];

  it('parses weight-embedded barcode (20 + PLU 00105 + 01250g + check digit)', () => {
    const parsed = parseScaleBarcode('2000105012509', products);
    expect(parsed).not.toBeNull();
    expect(parsed?.mode).toBe('weight');
    expect(parsed?.product?.id).toBe('p_olive');
    expect(parsed?.weightKg).toBe(1.25);
    expect(parsed?.embeddedPrice).toBe(50);
    expect(parsed?.quantity).toBe(1.25);
  });

  it('parses gram-unit product from weight barcode cleanly', () => {
    const parsed = parseScaleBarcode('2100222001001', products);
    expect(parsed).not.toBeNull();
    expect(parsed?.product?.id).toBe('p_saffron');
    expect(parsed?.quantity).toBe(100);
    expect(parsed?.weightKg).toBe(0.1);
    expect(parsed?.embeddedPrice).toBe(50);
  });

  it('parses price-embedded barcode (22 + PLU 00105 + 02000 = 20.00 DH)', () => {
    const parsed = parseScaleBarcode('2200105020007', products);
    expect(parsed).not.toBeNull();
    expect(parsed?.mode).toBe('price');
    expect(parsed?.embeddedPrice).toBe(20);
    expect(parsed?.weightKg).toBe(0.5);
  });
});

describe('Firestore Sync Merge & Payload Compaction', () => {
  beforeEach(() => {
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
  });

  it('merges concurrent changes, preserves local product base64 images, and respects tombstones', () => {
    const localProd = makeProduct({
      id: 'p1',
      name: 'حليب سليم',
      price: 10,
      stock: 15,
      image: 'data:image/webp;base64,' + 'A'.repeat(3000),
      updatedAt: 1000
    });
    const deletedProd = makeProduct({
      id: 'p_deleted',
      name: 'منتج محذوف',
      price: 5,
      stock: 1,
      updatedAt: 1200
    });
    const remoteProdUpdated = makeProduct({
      id: 'p1',
      name: 'حليب سليم',
      price: 11,
      stock: 22,
      updatedAt: 2000
    });

    const local = makePayload({
      products: [localProd],
      settings: {
        storeName: 'محل النجاح',
        storeLogo: 'data:image/png;base64,' + 'B'.repeat(4000),
        managerPin: '9876',
        updatedAt: 1500
      },
      shopEarRequests: [
        {
          id: 'ear_1',
          itemName: 'سكر',
          normalizedName: 'سكر',
          requestedAt: '2026-11-30T10:00:00Z',
          dateKey: '2026-11-30',
          inputSource: 'manual',
          status: 'pending',
          updatedAt: 1500
        }
      ],
      heldTickets: [
        {
          id: 'ht_1',
          title: 'عميل أحمد',
          items: [],
          date: '2026-11-30T11:00:00Z',
          updatedAt: 1500
        }
      ],
      securityConfig: {
        mahalPinHash: hashPosPin('1111', 's1'),
        updatedAt: 1000
      },
      lastUpdated: 1500
    });

    const remote = makePayload({
      products: [remoteProdUpdated, deletedProd],
      settings: {
        storeName: 'متجر النجاح الجديد',
        updatedAt: 2500
      },
      shopEarRequests: [
        {
          id: 'ear_1',
          itemName: 'سكر',
          normalizedName: 'سكر',
          requestedAt: '2026-11-30T10:00:00Z',
          dateKey: '2026-11-30',
          inputSource: 'manual',
          status: 'arrived',
          updatedAt: 2600
        }
      ],
      staffUsers: [
        {
          id: 'u2',
          name: 'فاطمة',
          role: 'cashier',
          pinHash: hashPosPin('2468', 's1'),
          active: true,
          createdAt: '2026-11-01',
          updatedAt: 2500
        }
      ],
      securityConfig: {
        mahalPinHash: hashPosPin('8888', 's1'),
        updatedAt: 3000
      },
      lastUpdated: 3000
    });

    const merged = mergePosStoreData(local, remote, {
      locallyDeleted: {
        byId: { p_deleted: 2500 },
        byBarcode: {}
      },
      previouslySyncedProductIds: new Set(['p1', 'p_deleted'])
    });

    // Deleted tombstone must suppress remote resurrection
    expect(merged.products.map((p) => p.id)).toEqual(['p1']);
    // Remote newer price & stock win, while local base64 image is preserved
    expect(merged.products[0].price).toBe(11);
    expect(merged.products[0].image).toBe(localProd.image);
    // Settings preserves local oversized logo & local managerPin while updating storeName
    expect(merged.settings?.storeName).toBe('متجر النجاح الجديد');
    expect(merged.settings?.storeLogo).toBe(local.settings?.storeLogo);
    expect(merged.settings?.managerPin).toBe('9876');
    // Extended synced collections merged properly
    expect(merged.shopEarRequests?.[0].status).toBe('arrived');
    expect(merged.heldTickets).toHaveLength(1);
    expect(merged.staffUsers?.[0].name).toBe('فاطمة');
    expect(merged.securityConfig?.mahalPinHash).toBe(hashPosPin('8888', 's1'));
  });

  it('compacts bulky inline images and caps payload under Firestore safety limit', () => {
    const oversizedPayload = makePayload({
      products: Array.from({ length: 50 }, (_, idx) =>
        makeProduct({
          id: `prod_${idx}`,
          name: `سلعة ${idx}`,
          price: 10 + idx,
          stock: 50,
          image: 'data:image/jpeg;base64,' + 'Z'.repeat(20_000)
        })
      ),
      settings: {
        storeName: 'بقالة الخير',
        storeLogo: 'data:image/png;base64,' + 'L'.repeat(10_000),
        managerPin: '4321',
        autoDriveBackupOnShiftClose: true
      }
    });

    const compact = compactStoreForFirestore(oversizedPayload);
    const bytes = new TextEncoder().encode(JSON.stringify(compact)).length;

    expect(bytes).toBeLessThan(780_000);
    expect(compact.products[0].image).toBeUndefined();
    expect(compact.settings?.storeLogo).toBeUndefined();
    expect(compact.settings?.managerPin).toBeUndefined();
    expect(compact.settings?.storeName).toBe('بقالة الخير');
    expect(compact.settings?.autoDriveBackupOnShiftClose).toBe(true);
  });
});

import {
  compareVersionStrings,
  isRemoteBuildNewer,
  isSameOriginBuildNewer,
  normalizeGithubRepoSlug,
  resolveApkDownloadUrl
} from '../pwaUpdater';

describe('APK & Web PWA Remote Update Version Comparison & URL Resolution', () => {
  it('compares semantic and release tag versions cleanly', () => {
    expect(compareVersionStrings('v1.0.12', '1.0.9')).toBe(1);
    expect(compareVersionStrings('1.0.10', '1.0.10')).toBe(0);
    expect(compareVersionStrings('1.0.2', '1.1.0')).toBe(-1);
  });

  it('detects newer remote APK builds without false positives on concurrent deploys', () => {
    const baseTime = '2026-12-01T12:00:00.000Z';
    // Same version & within 5-minute skew tolerance => not newer
    expect(
      isRemoteBuildNewer(
        { version: '1.0.5', versionCode: 105, buildTime: baseTime },
        { version: '1.0.5', versionCode: 105, buildTime: '2026-12-01T12:03:00.000Z' }
      )
    ).toBe(false);

    // Higher Android versionCode => newer
    expect(
      isRemoteBuildNewer(
        { version: '1.0.5', versionCode: 105, buildTime: baseTime },
        { version: '1.0.5', versionCode: 106, buildTime: baseTime }
      )
    ).toBe(true);

    // Higher semver tag from GitHub Release => newer
    expect(
      isRemoteBuildNewer(
        { version: '1.0.5', versionCode: 105, buildTime: baseTime },
        { version: 'v1.0.6', buildTime: baseTime }
      )
    ).toBe(true);

    // Strictly newer Vercel deploy (>5 min later) => newer
    expect(
      isRemoteBuildNewer(
        { version: '1.0.5', versionCode: 105, buildTime: baseTime },
        { version: '1.0.0', versionCode: 1, buildTime: '2026-12-01T12:10:00.000Z' }
      )
    ).toBe(true);
  });

  it('detects rapid same-origin website updates via isSameOriginBuildNewer', () => {
    const baseTime = '2026-12-02T10:00:00.000Z';
    expect(
      isSameOriginBuildNewer(
        { version: '1.0.0', versionCode: 1, buildTime: baseTime },
        { version: '1.0.0', versionCode: 1, buildTime: baseTime }
      )
    ).toBe(false);
    expect(
      isSameOriginBuildNewer(
        { version: '1.0.0', versionCode: 1, buildTime: baseTime },
        { version: '1.0.0', versionCode: 1, buildTime: '2026-12-02T10:00:30.000Z' }
      )
    ).toBe(true);
  });

  it('normalizes GitHub repository slugs and resolves APK download URL priority', () => {
    expect(normalizeGithubRepoSlug('https://github.com/kadi-dev/kadi-pos.git')).toBe('kadi-dev/kadi-pos');
    expect(normalizeGithubRepoSlug('kadi-dev/kadi-pos')).toBe('kadi-dev/kadi-pos');
    expect(normalizeGithubRepoSlug('invalid repo!')).toBe('');

    expect(
      resolveApkDownloadUrl('https://vercel-remote.example/kadi.apk', {
        githubRepo: 'kadi-dev/kadi-pos',
        apkDownloadUrl: 'https://cdn.example.com/custom.apk'
      })
    ).toBe('https://cdn.example.com/custom.apk');

    expect(
      resolveApkDownloadUrl('https://vercel-remote.example/kadi.apk', {
        githubRepo: 'kadi-dev/kadi-pos'
      })
    ).toBe('https://github.com/kadi-dev/kadi-pos/releases/latest/download/kadi-pos.apk');

    expect(resolveApkDownloadUrl('https://vercel-remote.example/kadi.apk', {})).toBe(
      'https://vercel-remote.example/kadi.apk'
    );
  });
});

describe('Credit Sync Tombstones, Newest-First Compaction & Unified Catalog Round-Trip', () => {
  it('merges credit transactions by updatedAt and respects customer & credit deletion tombstones', () => {
    const local = makePayload({
      customers: [
        {
          id: 'cust_keep',
          name: 'محمد',
          phone: '0611111111',
          balance: 200,
          points: 10,
          tier: 'Silver',
          totalSpent: 500,
          ordersCount: 4,
          createdAt: '2026-11-01',
          updatedAt: 2000
        }
      ],
      creditTransactions: [
        {
          id: 'ctx_1',
          customerId: 'cust_keep',
          customerName: 'محمد',
          type: 'debt',
          amount: 150,
          notes: 'تعديل قديم',
          date: '2026-12-01T10:00:00.000Z',
          previousBalance: 0,
          newBalance: 150,
          updatedAt: 1500
        }
      ],
      lastUpdated: 2500
    });

    const remote = makePayload({
      customers: [
        {
          id: 'cust_keep',
          name: 'محمد',
          phone: '0611111111',
          balance: 250,
          points: 10,
          tier: 'Silver',
          totalSpent: 500,
          ordersCount: 4,
          createdAt: '2026-11-01',
          updatedAt: 1800
        },
        {
          id: 'cust_deleted',
          name: 'زبون محذوف',
          phone: '0622222222',
          balance: 50,
          points: 0,
          tier: 'Silver',
          totalSpent: 50,
          ordersCount: 1,
          createdAt: '2026-11-01',
          updatedAt: 1400
        }
      ],
      creditTransactions: [
        {
          id: 'ctx_1',
          customerId: 'cust_keep',
          customerName: 'محمد',
          type: 'debt',
          amount: 200,
          notes: 'تعديل أحدث من الهاتف',
          date: '2026-12-01T10:00:00.000Z',
          previousBalance: 0,
          newBalance: 200,
          updatedAt: 3000
        },
        {
          id: 'ctx_deleted',
          customerId: 'cust_keep',
          customerName: 'محمد',
          type: 'payment',
          amount: 50,
          date: '2026-12-01T11:00:00.000Z',
          previousBalance: 200,
          newBalance: 150,
          updatedAt: 1200
        }
      ],
      lastUpdated: 3000
    });

    const merged = mergePosStoreData(local, remote, {
      locallyDeletedCustomers: { cust_deleted: 2600 },
      locallyDeletedCreditTxs: { ctx_deleted: 2600 }
    });

    expect(merged.customers?.map((c) => c.id)).toEqual(['cust_keep']);
    expect(merged.creditTransactions?.map((t) => t.id)).toEqual(['ctx_1']);
    expect(merged.creditTransactions?.[0].amount).toBe(200);
    expect(merged.creditTransactions?.[0].notes).toBe('تعديل أحدث من الهاتف');
  });

  it('retains newest sales and credit transactions first when compacting for Firestore', () => {
    const sales: Order[] = Array.from({ length: 520 }, (_, i) => ({
      id: `ord_${i}`,
      orderNumber: `#KD-${i}`,
      date: new Date(Date.UTC(2026, 0, 1) + i * 60_000).toISOString(),
      items: [],
      subtotal: 100,
      discountTotal: 0,
      taxTotal: 0,
      grandTotal: 100,
      costTotal: 70,
      profitTotal: 30,
      paymentMethod: 'cash',
      cashierName: 'أحمد',
      status: 'completed'
    }));

    const creditTransactions: CreditTransaction[] = Array.from({ length: 970 }, (_, i) => ({
      id: `ctx_${i}`,
      customerId: 'c1',
      customerName: 'سعيد',
      type: 'debt',
      amount: 10 + i,
      date: new Date(Date.UTC(2026, 0, 1) + i * 60_000).toISOString(),
      previousBalance: 0,
      newBalance: 10 + i
    }));

    const compacted = compactStoreForFirestore(
      makePayload({ sales, creditTransactions })
    );

    expect(compacted.sales.length).toBeLessThanOrEqual(500);
    expect(compacted.sales[0].id).toBe('ord_519');
    expect(compacted.sales.some((o) => o.id === 'ord_0')).toBe(false);

    expect((compacted.creditTransactions || []).length).toBeLessThanOrEqual(950);
    expect(compacted.creditTransactions?.[0].id).toBe('ctx_969');
    expect(compacted.creditTransactions?.some((t) => t.id === 'ctx_0')).toBe(false);
  });

  it('round-trips products, photos, and all price tiers in a single unified HTML file', () => {
    const html = buildPortableCatalogHtml({
      items: [
        {
          id: 'p_uni_1',
          name: 'شاي ممتاز </script><script>alert(1)</script>',
          nameEn: 'Green Tea',
          sku: 'TEA-01',
          barcode: '61110001',
          categoryId: 'cat_drinks',
          categoryName: 'مشروبات',
          price: 18.5,
          semiWholesalePrice: 17,
          semiWholesaleMinQty: 6,
          wholesalePrice: 15.5,
          wholesaleMinQty: 24,
          costPrice: 13,
          stock: 42,
          lowStockThreshold: 5,
          unitType: 'piece',
          imageDataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
        }
      ],
      settings: {
        storeName: 'متجر البركة',
        currencySymbol: 'د.م'
      } as StoreSettings,
      currencySymbol: 'د.م',
      note: 'ملاحظة </script>'
    });

    const parsed = parseUnifiedCatalogContent(html);
    expect(parsed).not.toBeNull();
    expect(parsed?.format).toBe('KadiPOS_Unified_Catalog_v2');
    expect(parsed?.products).toHaveLength(1);
    expect(parsed?.products[0]).toMatchObject({
      id: 'p_uni_1',
      name: 'شاي ممتاز </script><script>alert(1)</script>',
      categoryName: 'مشروبات',
      price: 18.5,
      semiWholesalePrice: 17,
      semiWholesaleMinQty: 6,
      wholesalePrice: 15.5,
      wholesaleMinQty: 24,
      costPrice: 13,
      stock: 42,
      imageDataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
    });
  });
});


