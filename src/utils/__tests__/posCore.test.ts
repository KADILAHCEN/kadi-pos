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
  calculateOrderItemBreakdowns,
  calculateSalesReport,
  calculateReport,
  getProductProfit,
  calculateInventoryReport,
  classifyProductStock,
  normalizeOrderFinancials,
  filterAndSortInvoices
} from '../posLedgerMath';
import { computeExpenseMetrics, getLocalTodayYMD, toLocalDateYMD } from '../expenses';
import {
  resolveProductImageUrl,
  normalizeProductImageSrc
} from '../productImages';
import {
  applyVaultRemovalInMemory,
  applyVaultUpsertInMemory,
  getMemoryCachedProductImage,
  hydrateProductsWithImageVault,
  ProductImagesVault
} from '../storage';
import {
  computeResizedDimensions800x800,
  convertAndCompressAnyProductImage,
  detectImageFormatLabel,
  estimateDataUrlBytes,
  formatImageTypeLabelMessage,
  MAX_PRODUCT_IMAGE_BYTES,
  MAX_PRODUCT_IMAGE_DIM,
  MAX_PRODUCT_JPEG_UPLOAD_BYTES,
  SAFE_RASTER_IMAGE_ACCEPT,
  STANDARD_IMAGE_JPEG_QUALITY,
  STANDARD_IMAGE_MAX_DIM
} from '../imageUtils';
import {
  resolveCloudinaryFilename,
  uploadAnyProductImageSafe
} from '../cloudinaryUpload';
import {
  computeDiffIdsToDelete,
  LEGACY_PRODUCTS_DB_NAME,
  mergeProductListsNonDestructively,
  PRODUCTS_DB_NAME,
  PRODUCTS_DB_STORES
} from '../productsDb';
import {
  fetchStoreSettingsFromSupabase,
  formatSupabaseSyncError,
  getSupabaseClient,
  getSupabaseConfig,
  isSupabaseAutoSyncEnabled,
  isSupabaseConfigured,
  mapProductToSupabaseRow,
  mapSupabaseRowToProduct,
  mergeLocalAndSupabaseProducts,
  pushZakatHawlStartToSupabase,
  pushZakatNisabToSupabase,
  resetSupabaseSyncStateForTests,
  setSupabaseAutoSyncEnabled,
  SUPABASE_AUTO_SYNC_INTERVAL_MS,
  SUPABASE_PRODUCTS_TABLE
} from '../supabaseSync';
import {
  calculateHawlStatus,
  HIJRI_HAWL_DAYS,
  parseHijriDateInput
} from '../hijriHawl';
import { calculateTradeZakatSummary } from '../zakat';
import {
  isLegacyDefaultDemoProduct,
  isProductDeletedByTombstones,
  isSyntheticOrDemoProduct,
  mergeProductTombstones,
  splitOutAllDemoAndSyntheticProducts,
  splitOutLegacyDefaultDemoProducts
} from '../defaultProductsCleanup';
import { generate2000MoroccanProducts } from '../catalogGenerator';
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
import { isPriceBelowCost, LOSS_SALE_ERROR_MSG } from '../priceAlerts';
import { buildCustomerDebtInvoiceData } from '../debtInvoice';
import { initialProducts } from '../../data/initialData';
import {
  clearOpenInvoiceTimer,
  getOpenInvoiceAlertState,
  OPEN_INVOICE_WARNING_THRESHOLD_MS,
  readOpenInvoiceStartedAt,
  syncOpenInvoiceTimer
} from '../openInvoiceTimer';
import { buildCameraConstraintCandidates } from '../fastBarcodeEngine';
import { buildFecCsvData, FEC_CSV_HEADER, FEC_EXPORT_FILENAME } from '../fecExport';
import { saveOrShareFileToDevice } from '../fileExport';
import {
  DEFAULT_DUES,
  DUES_STORAGE_KEY,
  buildMonthlyBillsFromDues,
  computeDueAndNetSummary,
  loadSavedDues,
  markDueAsPaid
} from '../duesLedger';
import {
  computeCreditTransactionPaidStatusMap,
  computeCustomerOrderPaidStatusMap,
  filterTransactionsByTab,
  filterUnpaidInvoices
} from '../customerCreditFilter';
import {
  buildDayCalendar,
  buildMonthSummaries,
  buildYearSummaries,
  combineLocalDateAndTimeToIso,
  getDayInvoicesSortedMorningToNight,
  parseCustomDateSearchQuery,
  resolveOrderPaymentStatus,
  searchInvoicesAndDays
} from '../invoiceArchive';
import { Product, Shift, SupplierInvoice, CreditTransaction, Expense, Order, StoreSettings, Customer, CpuQuarterRecord } from '../../types';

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
  normalizeGithubRepoSlug,
  resolveApkDownloadUrl
} from '../pwaUpdater';

describe('APK Remote Update Version Comparison & URL Resolution', () => {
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

import {
  buildCompleteBackupHtml,
  computeCompleteBackupStats,
  extractCompleteBackupPayload,
  normalizeBackupProductsList,
  buildFallbackCategoriesFromUnifiedProducts,
  CompleteAppBackupPayload
} from '../completeBackup';

describe('Complete All-in-One App Backup (Invoices, Prices, Credit, Images, OCR & Extras)', () => {
  it('round-trips 100% of app state in a single self-contained HTML file with XSS escaping', () => {
    const samplePayload: CompleteAppBackupPayload = {
      format: 'KadiPOS_Complete_Backup_v2',
      version: '2.0',
      exportedAt: '2026-12-02T14:00:00.000Z',
      settings: {
        storeName: 'متجر كادي </script><script>alert(1)</script>',
        storeLogo: 'data:image/png;base64,LOGOBASE64DATA==',
        taxRate: 0,
        currency: 'MAD',
        currencySymbol: 'د.م',
        language: 'ar'
      } as StoreSettings,
      products: [
        makeProduct({
          id: 'p_all_1',
          name: 'زيت أركان </script><img src=x onerror=alert(1)>',
          price: 120,
          semiWholesalePrice: 110,
          semiWholesaleMinQty: 5,
          wholesalePrice: 95,
          wholesaleMinQty: 20,
          costPrice: 80,
          stock: 30,
          image: 'data:image/jpeg;base64,PRODIMG1=='
        }),
        makeProduct({
          id: 'p_all_2',
          name: 'قهوة',
          price: 25,
          costPrice: 18,
          stock: 10
        })
      ],
      categories: [
        {
          id: 'cat_1',
          name: 'مواد غذائية',
          nameEn: 'Groceries',
          color: '#059669',
          image: 'data:image/png;base64,CATIMG1=='
        }
      ],
      customers: [
        {
          id: 'c_all_1',
          name: 'رشيد </script>',
          phone: '0612345678',
          balance: 450,
          points: 20,
          tier: 'Silver',
          totalSpent: 1500,
          ordersCount: 6,
          createdAt: '2026-10-01'
        }
      ],
      creditTransactions: [
        {
          id: 'ctx_all_1',
          customerId: 'c_all_1',
          customerName: 'رشيد',
          type: 'debt',
          amount: 450,
          date: '2026-12-01T12:00:00.000Z',
          previousBalance: 0,
          newBalance: 450,
          notes: 'فاتورة مؤجلة'
        }
      ],
      orders: [
        {
          id: 'ord_all_1',
          orderNumber: '#KD-700',
          date: '2026-12-02T10:00:00.000Z',
          items: [
            {
              productId: 'p_all_1',
              productName: 'زيت أركان',
              price: 120,
              costPrice: 80,
              quantity: 2,
              total: 240,
              discount: 0
            }
          ],
          subtotal: 240,
          discountTotal: 0,
          taxTotal: 0,
          grandTotal: 240,
          costTotal: 160,
          profitTotal: 80,
          paymentMethod: 'cash',
          cashierName: 'أحمد',
          status: 'completed'
        },
        {
          id: 'ord_all_ref',
          orderNumber: '#KD-701',
          date: '2026-12-02T11:00:00.000Z',
          items: [],
          subtotal: 100,
          discountTotal: 0,
          taxTotal: 0,
          grandTotal: 100,
          costTotal: 70,
          profitTotal: 30,
          paymentMethod: 'cash',
          cashierName: 'أحمد',
          status: 'refunded'
        }
      ],
      expenses: [
        {
          id: 'exp_all_1',
          name: 'فاتورة ماء',
          category: 'electricity',
          amount: 95,
          date: '2026-12-02',
          createdAt: '2026-12-02T09:00:00.000Z'
        }
      ],
      supplierInvoices: [
        {
          id: 'sinv_1',
          supplierName: 'شركة الأطلس',
          invoiceNumber: 'INV-909',
          date: '2026-12-01',
          totalAmount: 1200,
          paidAmount: 600,
          status: 'partial',
          createdAt: '2026-12-01T08:00:00.000Z'
        }
      ],
      suppliers: [
        {
          id: 'sup_1',
          name: 'شركة الأطلس',
          phone: '0522000000',
          createdAt: '2026-01-01'
        }
      ],
      remiseBox: {
        wallets: {
          'شركة الأطلس': {
            company: 'شركة الأطلس',
            collected: 125.5,
            used: 0,
            manual: 0,
            fromInvoice: 125.5,
            vendors: {},
            vendorCodes: {},
            offersProfit: 0,
            updatedAt: '2026-12-01T08:00:00.000Z'
          }
        },
        history: []
      },
      deliveryZones: [],
      remoteOrders: [],
      cpuRecords: [],
      branches: [],
      activeBranchId: 'main',
      branchTransfers: [],
      activityLogs: [],
      theftAlerts: [],
      stocktakeHistory: [],
      stockMovements: [
        {
          id: 'sm_1',
          productId: 'p_all_1',
          productName: 'زيت أركان',
          type: 'restock',
          quantityChange: 30,
          previousStock: 0,
          newStock: 30,
          unit: 'piece',
          costPerUnit: 80,
          reason: 'توريد',
          date: '2026-12-01'
        }
      ],
      currentShift: makeBaseShift({ id: 'shift_open_now', shiftNumber: 12 }),
      shiftsHistory: [makeBaseShift({ id: 'shift_closed_11', shiftNumber: 11, status: 'closed' })],
      currentEmergencySession: null,
      emergencySessions: [],
      dailyVisitorsByDate: { '2026-12-02': 44 },
      shopEarRequests: [],
      heldTickets: [
        {
          id: 'ht_all_1',
          title: 'سلة معلقة',
          items: [],
          date: '2026-12-02T12:00:00.000Z'
        }
      ],
      cart: [],
      offlineSalesQueue: [],
      users: [
        {
          id: 'u_admin',
          name: 'المدير العام',
          role: 'manager',
          pin: '1234',
          active: true,
          createdAt: '2026-01-01'
        }
      ],
      currentUserId: 'u_admin',
      cloudSecurityConfig: {
        mahalPinHash: hashPosPin('1234', 'store_main'),
        updatedAt: 5000
      },
      compressedOcrScans: [
        {
          id: 'ocr_1',
          supplierName: 'شركة الأطلس',
          date: '2026-12-01',
          totalAmount: 1200,
          itemsCount: 8,
          originalBytes: 420000,
          compressedBytes: 64000,
          width: 900,
          height: 1200,
          imageDataUrl: 'data:image/jpeg;base64,OCRSCAN1==',
          thumbnailDataUrl: 'data:image/jpeg;base64,OCRTHUMB1==',
          createdAt: '2026-12-01T08:15:00.000Z'
        }
      ],
      extras: {
        dailyShopNotebook: [{ id: 'n1', text: 'طلب حليب غداً' }],
        mahalPin: '4321'
      }
    };

    const stats = computeCompleteBackupStats(samplePayload);
    expect(stats).toEqual({
      productsCount: 2,
      productImagesCount: 1,
      categoryImagesCount: 1,
      ordersCount: 2,
      supplierInvoicesCount: 1,
      ocrScansCount: 1,
      customersCount: 1,
      creditTransactionsCount: 1,
      expensesCount: 1,
      shiftsCount: 2,
      totalSalesAmount: 240,
      totalCreditBalance: 450,
      hasStoreLogo: true
    });

    const html = buildCompleteBackupHtml(samplePayload);
    const [visibleHtml] = html.split('<script id="kadi-complete-backup-json"');
    // Ensure raw </script><script>alert(1)</script> was NOT emitted anywhere unescaped, and visible HTML escaped tags
    expect(html).not.toContain('</script><script>alert(1)</script>');
    expect(visibleHtml).not.toContain('<img src=x onerror=alert(1)>');
    expect(html).toContain('data:image/jpeg;base64,PRODIMG1==');
    expect(html).toContain('data:image/jpeg;base64,OCRSCAN1==');

    const extractedFromHtml = extractCompleteBackupPayload(html);
    expect(extractedFromHtml).not.toBeNull();
    expect(extractedFromHtml?.format).toBe('KadiPOS_Complete_Backup_v2');
    expect((extractedFromHtml?.products as Product[])[0].semiWholesalePrice).toBe(110);
    expect((extractedFromHtml?.products as Product[])[0].wholesalePrice).toBe(95);
    expect((extractedFromHtml?.products as Product[])[0].image).toBe('data:image/jpeg;base64,PRODIMG1==');
    expect((extractedFromHtml?.orders as Order[])).toHaveLength(2);
    expect((extractedFromHtml?.creditTransactions as CreditTransaction[])[0].amount).toBe(450);
    expect((extractedFromHtml?.stockMovements as unknown[])).toHaveLength(1);
    expect((extractedFromHtml?.shiftsHistory as Shift[])[0].id).toBe('shift_closed_11');
    expect((extractedFromHtml?.compressedOcrScans as Array<{ imageDataUrl: string }>)[0].imageDataUrl).toBe(
      'data:image/jpeg;base64,OCRSCAN1=='
    );
    expect((extractedFromHtml?.extras as { mahalPin?: string })?.mahalPin).toBe('4321');

    // Direct JSON extraction also works cleanly, and garbage returns null
    const extractedFromJson = extractCompleteBackupPayload(JSON.stringify(samplePayload));
    expect(extractedFromJson?.format).toBe('KadiPOS_Complete_Backup_v2');
    expect(extractCompleteBackupPayload('<html><body>no backup</body></html>')).toBeNull();
    expect(extractCompleteBackupPayload('not valid json')).toBeNull();
  });
});

describe('Stock classification, per-item breakdown reconciliation & date localization', () => {
  it('classifies out-of-stock, low-stock (< 5 or <= minStock), and healthy products consistently', () => {
    const items = [
      makeProduct({ id: 'p0', name: 'نفذ', stock: 0, lowStockThreshold: 5 }),
      makeProduct({ id: 'p_neg', name: 'سالب', stock: -2, lowStockThreshold: 5 }),
      makeProduct({ id: 'p_low_lt5', name: 'أقل من 5', stock: 3, lowStockThreshold: 2 }),
      makeProduct({ id: 'p_low_thresh', name: 'عند الحد الأدنى', stock: 8, lowStockThreshold: 10 }),
      makeProduct({ id: 'p_ok', name: 'كافي', stock: 12, lowStockThreshold: 5 })
    ];

    expect(classifyProductStock(items[0])).toBe('out_of_stock');
    expect(classifyProductStock(items[1])).toBe('out_of_stock');
    expect(classifyProductStock(items[2])).toBe('low_stock');
    expect(classifyProductStock(items[3])).toBe('low_stock');
    expect(classifyProductStock(items[4])).toBe('healthy');

    const report = calculateInventoryReport(items);
    expect(report.outOfStock).toBe(2);
    expect(report.lowStock).toBe(2);
    expect(report.healthyCount).toBe(1);
    expect(report.outOfStock + report.lowStock + report.healthyCount).toBe(items.length);
  });

  it('reconciles calculateOrderItemBreakdowns strictly to calculateOrderSalesMetrics across discounts, returnedQty, and money-only partial refunds', () => {
    const costMap = new Map<string, number>([
      ['p1', 10],
      ['p2', 20]
    ]);

    // Case 1: Order-level discount + item with returnedQty
    const discountedAndReturned: Order = {
      id: 'ord_rec_1',
      orderNumber: '200',
      date: '2026-12-01T10:00:00.000Z',
      cashierName: 'أحمد',
      status: 'partially_refunded',
      paymentMethod: 'cash',
      subtotal: 120,
      discountTotal: 20,
      taxTotal: 0,
      grandTotal: 100,
      costTotal: 70,
      profitTotal: 30,
      refundedAmount: 25,
      items: [
        {
          productId: 'p1',
          productName: 'منتج 1',
          quantity: 4,
          returnedQty: 1, // 3 sold * 15 = 45 raw
          price: 15,
          costPrice: 10,
          discount: 0,
          total: 60
        },
        {
          productId: 'p2',
          productName: 'منتج 2',
          quantity: 2,
          returnedQty: 0, // 2 sold * 30 = 60 raw
          price: 30,
          costPrice: 20,
          discount: 0,
          total: 60
        }
      ]
    };

    const m1 = calculateOrderSalesMetrics(discountedAndReturned, costMap);
    const b1 = calculateOrderItemBreakdowns(discountedAndReturned, costMap);
    expect(b1).toHaveLength(2);
    expect(b1.reduce((s, x) => s + x.sales, 0)).toBeCloseTo(m1.amount, 2);
    expect(b1.reduce((s, x) => s + x.cost, 0)).toBeCloseTo(m1.cost, 2);
    expect(b1.reduce((s, x) => s + x.profit, 0)).toBeCloseTo(m1.profit, 2);

    // Case 2: Money-only partial refund (no returnedQty specified) scales both sales and COGS proportionally
    const moneyOnlyPartial: Order = {
      id: 'ord_rec_2',
      orderNumber: '201',
      date: '2026-12-01T11:00:00.000Z',
      cashierName: 'أحمد',
      status: 'partially_refunded',
      paymentMethod: 'cash',
      subtotal: 100,
      discountTotal: 0,
      taxTotal: 0,
      grandTotal: 100,
      costTotal: 60,
      profitTotal: 40,
      refundedAmount: 40,
      items: [
        {
          productId: 'p1',
          productName: 'منتج 1',
          quantity: 2,
          price: 20,
          costPrice: 10,
          discount: 0,
          total: 40
        },
        {
          productId: 'p2',
          productName: 'منتج 2',
          quantity: 2,
          price: 30,
          costPrice: 20,
          discount: 0,
          total: 60
        }
      ]
    };

    const m2 = calculateOrderSalesMetrics(moneyOnlyPartial, costMap);
    const b2 = calculateOrderItemBreakdowns(moneyOnlyPartial, costMap);
    expect(m2.amount).toBe(60);
    expect(m2.cost).toBe(36); // (20 + 40) * 0.6
    expect(m2.profit).toBe(24);
    expect(b2.reduce((s, x) => s + x.sales, 0)).toBeCloseTo(m2.amount, 2);
    expect(b2.reduce((s, x) => s + x.cost, 0)).toBeCloseTo(m2.cost, 2);
    expect(b2.reduce((s, x) => s + x.profit, 0)).toBeCloseTo(m2.profit, 2);

    // Case 3: Fully refunded invoice yields empty breakdowns
    expect(
      calculateOrderItemBreakdowns({ ...moneyOnlyPartial, status: 'refunded' }, costMap)
    ).toHaveLength(0);
  });

  it('normalizes dates to local YYYY-MM-DD cleanly without UTC drift on bare date strings', () => {
    expect(toLocalDateYMD('2026-12-02')).toBe('2026-12-02');
    expect(toLocalDateYMD('invalid-date')).toBe('');
    expect(toLocalDateYMD(null)).toBe('');
    const d = new Date(2026, 11, 2, 23, 45, 0);
    expect(toLocalDateYMD(d)).toBe('2026-12-02');
  });
});

describe('Product Image resolver & per-ID Image Vault protection', () => {
  it('strips removed legacy default /src/assets/images/... paths while preserving user data URLs', () => {
    expect(
      resolveProductImageUrl('/src/assets/images/grocery_olive_oil_1794130799863.jpg')
    ).toBe('');
    expect(
      resolveProductImageUrl('grocery_moroccan_tea_1794130814562.jpg')
    ).toBe('');
    expect(resolveProductImageUrl('  data:image/jpeg;base64,ABC==  ')).toBe(
      'data:image/jpeg;base64,ABC=='
    );
    expect(normalizeProductImageSrc('/src/assets/images/grocery_olive_oil_1794130799863.jpg')).toBeUndefined();
    expect(normalizeProductImageSrc('   ')).toBeUndefined();
  });

  it('restores stripped user images strictly by product.id, strips legacy default paths, and honors intentional removal timestamps', () => {
    let vault: ProductImagesVault = {};
    const upsertRes = applyVaultUpsertInMemory(vault, [
      { productId: 'p_cam', image: 'data:image/jpeg;base64,CAM_PHOTO_1', updatedAt: 1000 },
      { productId: 'p_other', image: 'data:image/jpeg;base64,OTHER_PHOTO_2', updatedAt: 1000 }
    ]);
    vault = upsertRes.nextVault;
    expect(upsertRes.changed).toBe(true);

    // Compacted/stripped remote products (image missing) regain their exact own photo without cross-mixing
    const compactedProducts: Product[] = [
      makeProduct({
        id: 'p_cam',
        name: 'منتج 1',
        updatedAt: 1000,
        image: undefined
      }),
      makeProduct({
        id: 'p_other',
        name: 'منتج 2',
        updatedAt: 1000,
        image: undefined
      }),
      makeProduct({
        id: 'p_legacy',
        name: 'زيت',
        image: '/src/assets/images/grocery_olive_oil_1794130799863.jpg'
      }),
      makeProduct({
        id: 'p_blank',
        name: 'منتج بدون صورة',
        image: undefined
      })
    ];

    const hydrated = hydrateProductsWithImageVault(compactedProducts, vault);
    expect(hydrated.find((p) => p.id === 'p_cam')?.image).toBe('data:image/jpeg;base64,CAM_PHOTO_1');
    expect(hydrated.find((p) => p.id === 'p_other')?.image).toBe('data:image/jpeg;base64,OTHER_PHOTO_2');
    expect(hydrated.find((p) => p.id === 'p_legacy')?.image).toBeUndefined();
    expect(hydrated.find((p) => p.id === 'p_blank')?.image).toBeUndefined();

    // Intentional removal at t=2000 must suppress stale image from t=1500
    vault = applyVaultRemovalInMemory(vault, 'p_cam', 2000);
    const afterRemoval = hydrateProductsWithImageVault(
      [makeProduct({ id: 'p_cam', name: 'منتج 1', updatedAt: 1500, image: 'data:image/jpeg;base64,STALE' })],
      vault
    );
    expect(afterRemoval[0].image).toBeUndefined();

    // A genuinely newer upload at t=3000 (> deletedAt 2000) is accepted
    const newerUpsert = applyVaultUpsertInMemory(vault, [
      { productId: 'p_cam', image: 'data:image/jpeg;base64,NEW_PHOTO_3000', updatedAt: 3000 }
    ]);
    expect(newerUpsert.changed).toBe(true);
    const afterNewPhoto = hydrateProductsWithImageVault(
      [makeProduct({ id: 'p_cam', name: 'منتج 1', updatedAt: 3000, image: undefined })],
      newerUpsert.nextVault
    );
    expect(afterNewPhoto[0].image).toBe('data:image/jpeg;base64,NEW_PHOTO_3000');
  });
});

describe('Selling Price Floor Protection & Period Customer Debt Invoice', () => {
  it('enforces selling price >= purchase cost price and exposes exact loss-sale French error message', () => {
    expect(LOSS_SALE_ERROR_MSG).toBe(
      "IMPOSSIBLE, PRIX INFÉRIEUR AU PRIX D'ACHAT - VENTE À PERTE INTERDITE"
    );
    expect(isPriceBelowCost(15, 10)).toBe(false);
    expect(isPriceBelowCost(10, 10)).toBe(false);
    expect(isPriceBelowCost(9.99, 10)).toBe(true);
    expect(isPriceBelowCost(0, 10)).toBe(true);
    expect(isPriceBelowCost(-5, 0)).toBe(true);
    expect(isPriceBelowCost(5, 0)).toBe(false);
  });

  it('builds detailed itemized customer debt invoice grouped by invoice and filtered by date period', () => {
    const customer: Customer = {
      id: 'cust_period_1',
      name: 'يوسف',
      phone: '0600001122',
      balance: 270,
      points: 0,
      tier: 'Silver',
      totalSpent: 350,
      ordersCount: 2,
      createdAt: '2026-11-01'
    };

    const orders: Order[] = [
      {
        id: 'ord_nov',
        orderNumber: '#KD-101',
        date: '2026-11-10T10:00:00.000Z',
        items: [
          {
            productId: 'p1',
            productName: 'زيت',
            price: 50,
            costPrice: 40,
            quantity: 2,
            total: 100,
            discount: 0
          }
        ],
        subtotal: 100,
        discountTotal: 0,
        taxTotal: 0,
        grandTotal: 100,
        costTotal: 80,
        profitTotal: 20,
        paymentMethod: 'credit',
        customerId: 'cust_period_1',
        customerName: 'يوسف',
        cashierName: 'أحمد',
        status: 'completed'
      },
      {
        id: 'ord_dec',
        orderNumber: '#KD-205',
        date: '2026-12-02T14:30:00.000Z',
        items: [
          {
            productId: 'p2',
            productName: 'دقيق',
            price: 60,
            costPrice: 45,
            quantity: 3,
            total: 180,
            discount: 0
          }
        ],
        subtotal: 180,
        discountTotal: 0,
        taxTotal: 0,
        grandTotal: 180,
        costTotal: 135,
        profitTotal: 45,
        paymentMethod: 'credit',
        customerId: 'cust_period_1',
        customerName: 'يوسف',
        cashierName: 'أحمد',
        status: 'completed'
      }
    ];

    const txs: CreditTransaction[] = [
      {
        id: 'ctx_nov',
        customerId: 'cust_period_1',
        customerName: 'يوسف',
        type: 'debt',
        amount: 100,
        date: '2026-11-10T10:00:00.000Z',
        receiptNumber: '#KD-101',
        previousBalance: 0,
        newBalance: 100
      },
      {
        id: 'ctx_dec_1',
        customerId: 'cust_period_1',
        customerName: 'يوسف',
        type: 'debt',
        amount: 180,
        date: '2026-12-02T14:30:00.000Z',
        receiptNumber: '#KD-205',
        previousBalance: 100,
        newBalance: 280
      },
      {
        id: 'ctx_dec_items',
        customerId: 'cust_period_1',
        customerName: 'يوسف',
        type: 'debt',
        amount: 70,
        date: '2026-12-03T09:00:00.000Z',
        previousBalance: 280,
        newBalance: 350,
        items: [
          {
            productId: 'p3',
            productName: 'شاي أخضر',
            price: 35,
            costPrice: 25,
            quantity: 2,
            total: 70,
            discount: 0
          }
        ]
      },
      {
        id: 'ctx_dec_pay',
        customerId: 'cust_period_1',
        customerName: 'يوسف',
        type: 'payment',
        amount: 80,
        date: '2026-12-03T12:00:00.000Z',
        previousBalance: 350,
        newBalance: 270
      }
    ];

    const allData = buildCustomerDebtInvoiceData(customer, txs, orders, 'fr');
    expect(allData.isFilteredByPeriod).toBe(false);
    expect(allData.ordersCount).toBe(3);
    expect(allData.totalPurchasesDebt).toBe(350);
    expect(allData.totalPayments).toBe(80);
    expect(allData.remainingDebt).toBe(270);
    expect(allData.customerCurrentBalance).toBe(270);

    const decOnly = buildCustomerDebtInvoiceData(customer, txs, orders, 'fr', {
      startDate: '2026-12-01',
      endDate: '2026-12-31'
    });
    expect(decOnly.isFilteredByPeriod).toBe(true);
    expect(decOnly.periodStart).toBe('2026-12-01');
    expect(decOnly.periodEnd).toBe('2026-12-31');
    expect(decOnly.ordersCount).toBe(2);
    expect(decOnly.invoices.map((i) => i.orderNumber)).toContain('#KD-205');
    expect(decOnly.purchaseItems.some((it) => it.description === 'شاي أخضر')).toBe(true);
    expect(decOnly.totalPurchasesDebt).toBe(250); // 180 + 70
    expect(decOnly.totalPayments).toBe(80);
    expect(decOnly.remainingDebt).toBe(170);
    expect(decOnly.customerCurrentBalance).toBe(270);
  });

  it('filters all cash & credit invoices by customer name/phone/number and exact date, newest first', () => {
    const sampleOrders: Order[] = [
      {
        id: 'ord_cash_old',
        orderNumber: '#KD-010',
        date: '2026-11-20T09:15:00.000Z',
        items: [
          {
            productId: 'p1',
            productName: 'سكر',
            price: 12,
            costPrice: 10,
            quantity: 1,
            total: 12,
            discount: 0
          }
        ],
        subtotal: 12,
        discountTotal: 0,
        taxTotal: 0,
        grandTotal: 12,
        costTotal: 10,
        profitTotal: 2,
        paymentMethod: 'cash',
        customerName: 'سعيد',
        customerPhone: '0611002233',
        cashierName: 'أحمد',
        status: 'completed'
      },
      {
        id: 'ord_credit_new',
        orderNumber: '#KD-025',
        date: '2026-12-03T11:30:00.000Z',
        items: [
          {
            productId: 'p2',
            productName: 'شاي',
            price: 25,
            costPrice: 18,
            quantity: 2,
            total: 50,
            discount: 0
          }
        ],
        subtotal: 50,
        discountTotal: 0,
        taxTotal: 0,
        grandTotal: 50,
        costTotal: 36,
        profitTotal: 14,
        paymentMethod: 'credit',
        customerName: 'رشيدة',
        customerPhone: '0699887766',
        cashierName: 'أحمد',
        status: 'completed'
      },
      {
        id: 'ord_cash_today',
        orderNumber: '#KD-026',
        date: '2026-12-03T13:00:00.000Z',
        items: [
          {
            productId: 'p3',
            productName: 'قهوة',
            price: 30,
            costPrice: 22,
            quantity: 1,
            total: 30,
            discount: 0
          }
        ],
        subtotal: 30,
        discountTotal: 0,
        taxTotal: 0,
        grandTotal: 30,
        costTotal: 22,
        profitTotal: 8,
        paymentMethod: 'cash',
        customerName: 'سعيد',
        cashierName: 'أحمد',
        status: 'completed'
      }
    ];

    const allSorted = filterAndSortInvoices(sampleOrders);
    expect(allSorted.map((o) => o.id)).toEqual([
      'ord_cash_today',
      'ord_credit_new',
      'ord_cash_old'
    ]);

    const byCustomer = filterAndSortInvoices(sampleOrders, { query: 'سعيد' });
    expect(byCustomer.map((o) => o.id)).toEqual(['ord_cash_today', 'ord_cash_old']);

    const byDate = filterAndSortInvoices(sampleOrders, { date: '2026-12-03' });
    expect(byDate.map((o) => o.id)).toEqual(['ord_cash_today', 'ord_credit_new']);

    const byCustomerAndDate = filterAndSortInvoices(sampleOrders, {
      query: 'رشيدة',
      date: '2026-12-03'
    });
    expect(byCustomerAndDate.map((o) => o.id)).toEqual(['ord_credit_new']);
  });

  it('extracts BOM-prefixed JSON and single-quoted HTML script backups and normalizes imageDataUrl products', () => {
    const bomJson =
      '\uFEFF' +
      JSON.stringify({
        format: 'KadiPOS_Complete_Backup_v2',
        products: [
          {
            id: 'p_img',
            name: 'عسل',
            categoryId: 'cat_honey',
            categoryName: 'عسل ومربى',
            price: 90,
            costPrice: 65,
            stock: 10,
            imageDataUrl: 'data:image/png;base64,HONEYIMG=='
          }
        ],
        sales: [
          {
            id: 'ord_legacy',
            orderNumber: '#KD-1',
            date: '2026-12-01T10:00:00.000Z',
            items: [],
            subtotal: 90,
            discountTotal: 0,
            taxTotal: 0,
            grandTotal: 90,
            costTotal: 65,
            profitTotal: 25,
            paymentMethod: 'cash',
            cashierName: 'أحمد',
            status: 'completed'
          }
        ]
      });

    const parsedBom = extractCompleteBackupPayload(bomJson);
    expect(parsedBom).not.toBeNull();
    expect(parsedBom?.orders).toHaveLength(1);
    const normalizedProducts = normalizeBackupProductsList(parsedBom?.products);
    expect(normalizedProducts[0].image).toBe('data:image/png;base64,HONEYIMG==');
    const fallbackCats = buildFallbackCategoriesFromUnifiedProducts(parsedBom?.products);
    expect(fallbackCats.map((c) => c.id)).toContain('cat_honey');

    const singleQuotedHtml = `<html><body><script id='kadi-complete-backup-json' type='application/json'>\n${bomJson.slice(1)}\n</script></body></html>`;
    const parsedHtml = extractCompleteBackupPayload(singleQuotedHtml);
    expect(parsedHtml?.products).toHaveLength(1);
  });
});

import {
  APP_BOOTSTRAP_FLAG_KEY,
  CLOUD_SYNC_ENABLED_KEY,
  STORE_INIT_FLAG_KEYS,
  hasStoreInitFlagSync,
  isAppBootstrappedSync,
  isCloudSyncEnabledInStorage,
  markAppBootstrappedSync,
  readLocalArrayIfPresent,
  saveProductsMirrorToLocalStorage,
  setCloudSyncEnabledInStorage,
  shouldRunCloudSync
} from '../offlineFirst';

describe('Offline-First 100% Bootstrap, Empty Catalog Retention & Optional Cloud Sync Gating', () => {
  const createMemoryStorage = (): Storage => {
    const map = new Map<string, string>();
    return {
      get length() {
        return map.size;
      },
      clear: () => map.clear(),
      getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
      key: (i: number) => Array.from(map.keys())[i] ?? null,
      removeItem: (k: string) => {
        map.delete(k);
      },
      setItem: (k: string, v: string) => {
        map.set(k, String(v));
      }
    };
  };

  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  it('defaults cloud sync to OFF and persists user toggle locally', () => {
    expect(isCloudSyncEnabledInStorage()).toBe(false);
    setCloudSyncEnabledInStorage(true);
    expect(localStorage.getItem(CLOUD_SYNC_ENABLED_KEY)).toBe('1');
    expect(isCloudSyncEnabledInStorage()).toBe(true);
    setCloudSyncEnabledInStorage(false);
    expect(isCloudSyncEnabledInStorage()).toBe(false);
  });

  it('gates cloud sync strictly on cloudSyncEnabled && isOnline && isAuthenticated && isCoreHydrated', () => {
    expect(
      shouldRunCloudSync({
        cloudSyncEnabled: false,
        isOnline: true,
        isAuthenticated: true,
        isCoreHydrated: true
      })
    ).toBe(false);

    expect(
      shouldRunCloudSync({
        cloudSyncEnabled: true,
        isOnline: false,
        isAuthenticated: true,
        isCoreHydrated: true
      })
    ).toBe(false);

    expect(
      shouldRunCloudSync({
        cloudSyncEnabled: true,
        isOnline: true,
        isAuthenticated: false,
        isCoreHydrated: true
      })
    ).toBe(false);

    expect(
      shouldRunCloudSync({
        cloudSyncEnabled: true,
        isOnline: true,
        isAuthenticated: true,
        isCoreHydrated: false
      })
    ).toBe(false);

    expect(
      shouldRunCloudSync({
        cloudSyncEnabled: true,
        isOnline: true,
        isAuthenticated: true,
        isCoreHydrated: true
      })
    ).toBe(true);
  });

  it('prevents default products from returning once bootstrapped, even when catalog is emptied to 0 items', () => {
    // Brand new device: nothing bootstrapped yet
    expect(isAppBootstrappedSync()).toBe(false);
    expect(readLocalArrayIfPresent<Product>('kadi_pos_products_v3')).toBeNull();

    // First bootstrap happens -> marks flag and stores empty/cleared user catalog
    markAppBootstrappedSync();
    expect(isAppBootstrappedSync()).toBe(true);
    expect(hasStoreInitFlagSync(STORE_INIT_FLAG_KEYS.products)).toBe(true);

    const modeEmpty = saveProductsMirrorToLocalStorage([]);
    expect(modeEmpty).toBe('full');
    expect(readLocalArrayIfPresent<Product>('kadi_pos_products_v3')).toEqual([]);
  });

  it('auto-marks legacy localStorage stores as bootstrapped without touching existing data', () => {
    localStorage.setItem('kadi_pos_orders', JSON.stringify([{ id: 'ord-user-1' }]));
    expect(isAppBootstrappedSync()).toBe(true);
    expect(localStorage.getItem(APP_BOOTSTRAP_FLAG_KEY)).toBe('1');
  });

  it('saves compact mirror for catalogs >200 items or large base64 images and clears stale mirror on QuotaExceededError', () => {
    const bigBase64 = 'data:image/jpeg;base64,' + 'A'.repeat(1000);
    const largeCatalog: Product[] = Array.from({ length: 220 }, (_, i) =>
      makeProduct({
        id: `p_${i}`,
        name: `سلعة ${i}`,
        price: 15 + i,
        stock: 10,
        image: bigBase64
      })
    );

    const mode = saveProductsMirrorToLocalStorage(largeCatalog);
    expect(mode).toBe('stripped');
    const restored = readLocalArrayIfPresent<Product>('kadi_pos_products_v3');
    expect(restored).toHaveLength(220);
    expect(restored?.[0].price).toBe(15);
    expect(restored?.[0].image).toBeUndefined();

    // Simulate QuotaExceededError when writing kadi_pos_products_v3
    localStorage.setItem('kadi_pos_products_v3', JSON.stringify([{ id: 'stale' }]));
    const originalSetItem = localStorage.setItem.bind(localStorage);
    vi.spyOn(localStorage, 'setItem').mockImplementation((k: string, v: string) => {
      if (k === 'kadi_pos_products_v3') {
        throw new Error('QuotaExceededError');
      }
      originalSetItem(k, v);
    });

    const quotaMode = saveProductsMirrorToLocalStorage([makeProduct({ id: 'new1', name: 'منتج' })]);
    expect(quotaMode).toBe('flag_only');
    expect(localStorage.getItem('kadi_pos_products_v3')).toBeNull();
    expect(hasStoreInitFlagSync(STORE_INIT_FLAG_KEYS.products)).toBe(true);
  });
});

describe('Default empty catalog, open-invoice >10m alert, camera fallback, and summary reconciliation', () => {
  it('starts the default version with zero products', () => {
    expect(initialProducts).toEqual([]);
    const inv = calculateInventoryReport(initialProducts);
    expect(inv.totalItems).toBe(0);
    expect(inv.totalCostValue).toBe(0);
    expect(inv.totalSaleValue).toBe(0);
    expect(inv.expectedProfit).toBe(0);
  });

  it('tracks open invoice >10m timer accurately and clears when cart becomes empty', () => {
    clearOpenInvoiceTimer();
    const start = 1_700_000_000_000;
    expect(syncOpenInvoiceTimer(true, start)).toBe(start);
    expect(readOpenInvoiceStartedAt()).toBe(start);

    // Updating cart 2 minutes later preserves the original start timestamp
    expect(syncOpenInvoiceTimer(true, start + 2 * 60_000)).toBe(start);

    // At 9m59s, not overdue yet
    const under = getOpenInvoiceAlertState(true, start + OPEN_INVOICE_WARNING_THRESHOLD_MS - 1_000);
    expect(under.isOverdue).toBe(false);
    expect(under.elapsedMinutes).toBe(9);

    // After 10m01s, alert becomes active
    const over = getOpenInvoiceAlertState(true, start + OPEN_INVOICE_WARNING_THRESHOLD_MS + 61_000);
    expect(over.isOverdue).toBe(true);
    expect(over.elapsedMinutes).toBe(11);
    expect(over.startedAt).toBe(start);

    // Emptying the cart clears the timer immediately
    expect(syncOpenInvoiceTimer(false, start + OPEN_INVOICE_WARNING_THRESHOLD_MS + 120_000)).toBeNull();
    expect(readOpenInvoiceStartedAt()).toBeNull();
    expect(getOpenInvoiceAlertState(false, start + OPEN_INVOICE_WARNING_THRESHOLD_MS + 120_000).isOverdue).toBe(false);
  });

  it('builds progressive camera constraint candidates ending with universal { video: true } fallback', () => {
    const withDevice = buildCameraConstraintCandidates('cam-rear-1');
    expect(withDevice.length).toBeGreaterThanOrEqual(5);
    expect(withDevice[0].video).toMatchObject({ deviceId: { exact: 'cam-rear-1' } });
    expect(withDevice[withDevice.length - 1]).toEqual({ video: true, audio: false });

    const generic = buildCameraConstraintCandidates();
    expect(generic[generic.length - 1]).toEqual({ video: true, audio: false });
  });

  it('reconciles custom/unlisted invoice lines without productId alongside catalog items', () => {
    const order = {
      id: 'ord-custom-1',
      orderNumber: '#KD-5001',
      date: new Date().toISOString(),
      branchId: 'b1',
      branchName: 'Main',
      items: [
        { productId: '', productName: 'سلعة حرة', price: 30, costPrice: 20, quantity: 2, total: 60, discount: 0 }
      ],
      subtotal: 60,
      discountTotal: 0,
      taxTotal: 0,
      grandTotal: 60,
      costTotal: 40,
      profitTotal: 20,
      paymentMethod: 'cash' as const,
      cashierName: 'Admin',
      status: 'completed' as const
    };
    const report = calculateSalesReport([order], []);
    const breakdowns = calculateOrderItemBreakdowns(order);
    expect(report.totalAmount).toBe(60);
    expect(report.totalCost).toBe(40);
    expect(report.totalProfit).toBe(20);
    expect(breakdowns).toHaveLength(1);
    expect(breakdowns[0].productName).toBe('سلعة حرة');
    expect(breakdowns[0].profit).toBe(20);
  });

  it('computes strict sales-only profit via calculateReport and getProductProfit without unsold stock contamination', () => {
    const testSales = [
      { productId: 1, qty: 10, sellPrice: 20, buyPrice: 15 },
      { productId: 2, qty: 5, sellPrice: 10, buyPrice: 8 }
    ];

    const report = calculateReport(testSales);
    expect(report).toEqual({
      totalSales: '250.00',
      totalCost: '190.00',
      totalProfit: '60.00',
      profitPercent: '24.0%',
      totalQty: 15,
      invoices: 2
    });

    expect(calculateReport([])).toEqual({
      totalSales: '0.00',
      totalCost: '0.00',
      totalProfit: '0.00',
      profitPercent: '0.0%',
      totalQty: 0,
      invoices: 0
    });

    const singleProd = { id: 1, name: 'زيت', buyPrice: 15, sellPrice: 20, stock: 100 };
    expect(getProductProfit(singleProd, 10)).toEqual({
      sales: 200,
      cost: 150,
      profit: 50,
      percent: '25.0%'
    });
    expect(getProductProfit(singleProd, 0)).toEqual({
      sales: 0,
      cost: 0,
      profit: 0,
      percent: '0.0%'
    });

    // Huge unsold inventory stock (stock: 500) must never inflate sold COGS or lower profit
    const highStockCatalog: Product[] = [
      makeProduct({ id: 'oil', name: 'زيت', price: 20, costPrice: 15, stock: 500 }),
      makeProduct({ id: 'sugar', name: 'سكر', price: 10, costPrice: 8, stock: 800 })
    ];
    const soldOrder: Order = {
      id: 'ord-sold-only',
      orderNumber: '#KD-700',
      date: new Date().toISOString(),
      branchId: 'b1',
      branchName: 'Main',
      items: [
        { productId: 'oil', productName: 'زيت', price: 20, costPrice: 15, quantity: 10, total: 200, discount: 0 },
        { productId: 'sugar', productName: 'سكر', price: 10, costPrice: 8, quantity: 5, total: 50, discount: 0 }
      ],
      subtotal: 250,
      discountTotal: 0,
      taxTotal: 0,
      grandTotal: 250,
      costTotal: 190,
      profitTotal: 60,
      paymentMethod: 'cash',
      cashierName: 'Admin',
      status: 'completed'
    };
    const salesSummary = calculateSalesReport([soldOrder], highStockCatalog);
    expect(salesSummary.totalAmount).toBe(250);
    expect(salesSummary.totalCost).toBe(190);
    expect(salesSummary.totalProfit).toBe(60);
    expect(salesSummary.profitRatio).toBe(24);
    expect(salesSummary.totalItems).toBe(15);
    expect(salesSummary.totalInvoices).toBe(1);
  });
});

describe('FEC 2026 accounting CSV export', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('returns hasSales=false when there are no sales in orders or localStorage ventes', () => {
    const res = buildFecCsvData({
      orders: [],
      expenses: [
        {
          id: 'exp-only-1',
          name: 'كهرباء',
          category: 'electricity',
          amount: 120,
          date: '2026-03-10',
          createdAt: '2026-03-10T10:00:00.000Z'
        }
      ],
      includeLocalStorageFallback: true
    });

    expect(res.hasSales).toBe(false);
    expect(res.csvContent).toBe('');
    expect(res.rows).toHaveLength(0);
    expect(FEC_EXPORT_FILENAME).toBe('FEC_2026.csv');
  });

  it('generates balanced FEC_2026.csv from orders, localStorage ventes/depenses, invoices, and CPU/AMO/Retirement', () => {
    localStorage.setItem(
      'ventes',
      JSON.stringify([
        { id: 'v-ls-1', numero: 'V-2026-01', date: '2026-04-12T10:30:00.000Z', total: 249 }
      ])
    );
    localStorage.setItem(
      'depenses',
      JSON.stringify([
        { id: 'd-ls-1', libelle: 'ماء وكهرباء', date: '2026-04-13', montant: 100.5 }
      ])
    );

    const appOrder: Order = {
      id: 'ord-fec-1',
      orderNumber: '#KD-901',
      date: '2026-04-11T15:00:00.000Z',
      branchId: 'b1',
      branchName: 'Main',
      items: [],
      subtotal: 150,
      discountTotal: 0,
      taxTotal: 0,
      grandTotal: 150,
      costTotal: 100,
      profitTotal: 50,
      paymentMethod: 'cash',
      cashierName: 'Admin',
      status: 'completed'
    };

    const appExpense: Expense = {
      id: 'exp-app-1',
      name: 'كراء المحل',
      category: 'rent',
      amount: 1200,
      date: '2026-04-01',
      createdAt: '2026-04-01T08:00:00.000Z'
    };

    const invoice: SupplierInvoice = {
      id: 'inv-fec-1',
      invoiceNumber: 'FAC-100',
      supplierName: 'الموزع الرسمي',
      date: '2026-04-05',
      totalAmount: 500,
      paidAmount: 500,
      status: 'paid',
      createdAt: '2026-04-05T09:00:00.000Z'
    };

    const cpuRecord: CpuQuarterRecord = {
      id: '2026-Q1',
      year: 2026,
      quarter: 'Q1',
      turnover: 40000,
      calculatedTax: 240,
      monthlyAmo: 100,
      quarterlyAmo: 300,
      retirementEnabled: true,
      monthlyRetirement: 157,
      quarterlyRetirement: 471,
      totalDue: 1011,
      status: 'paid',
      dueDate: '2026-04-30',
      paidAt: '2026-04-20',
      retirementDaysCredited: 90
    };

    const result = buildFecCsvData({
      orders: [appOrder],
      expenses: [appExpense],
      supplierInvoices: [invoice],
      cpuRecords: [cpuRecord],
      includeLocalStorageFallback: true
    });

    expect(result.hasSales).toBe(true);
    expect(result.salesCount).toBe(2);
    expect(result.expensesCount).toBe(2);
    expect(result.invoicesCount).toBe(1);
    expect(result.cpuCount).toBe(1);

    const lines = result.csvContent.split('\r\n');
    expect(lines[0]).toBe(
      'JournalCode;EcritureNum;EcritureDate;CompteNum;CompteLib;PieceRef;PieceDate;EcritureLib;Debit;Credit'
    );
    expect(lines[0]).toBe(FEC_CSV_HEADER);

    // Every line uses dot decimal format and YYYY-MM-DD dates
    for (const row of result.rows) {
      expect(row.ecritureDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(row.pieceDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(row.debit).toMatch(/^\d+\.\d{2}$/);
      expect(row.credit).toMatch(/^\d+\.\d{2}$/);
    }

    // Sales: 4111 Clients (Debit) / 7111 Ventes (Credit), including 249.00 from localStorage['ventes']
    const lsSaleDebit = result.rows.find((r) => r.pieceRef === 'V-2026-01' && r.compteNum === '4111');
    const lsSaleCredit = result.rows.find((r) => r.pieceRef === 'V-2026-01' && r.compteNum === '7111');
    expect(lsSaleDebit?.debit).toBe('249.00');
    expect(lsSaleDebit?.credit).toBe('0.00');
    expect(lsSaleCredit?.debit).toBe('0.00');
    expect(lsSaleCredit?.credit).toBe('249.00');

    // Expenses: 6171 Charges (Debit) / 5300 Caisse (Credit)
    const expDebit = result.rows.find((r) => r.pieceRef === 'd-ls-1' && r.compteNum === '6171');
    const expCredit = result.rows.find((r) => r.pieceRef === 'd-ls-1' && r.compteNum === '5300');
    expect(expDebit?.debit).toBe('100.50');
    expect(expCredit?.credit).toBe('100.50');

    // CPU (6171 / 4461), AMO (6174 / 4462), Retirement (6175 / 4463)
    expect(result.rows.find((r) => r.compteNum === '6171' && r.ecritureLib === 'CPU 2026-Q1')?.debit).toBe('240.00');
    expect(result.rows.find((r) => r.compteNum === '4461' && r.ecritureLib === 'CPU 2026-Q1')?.credit).toBe('240.00');
    expect(result.rows.find((r) => r.compteNum === '6174' && r.ecritureLib === 'AMO 2026-Q1')?.debit).toBe('300.00');
    expect(result.rows.find((r) => r.compteNum === '4462' && r.ecritureLib === 'AMO 2026-Q1')?.credit).toBe('300.00');
    expect(result.rows.find((r) => r.compteNum === '6175' && r.ecritureLib === 'Retraite 2026-Q1')?.debit).toBe('471.00');
    expect(result.rows.find((r) => r.compteNum === '4463' && r.ecritureLib === 'Retraite 2026-Q1')?.credit).toBe('471.00');

    // Total Debit MUST equal Total Credit
    const sumDebit = result.rows.reduce((s, r) => s + Number(r.debit), 0);
    const sumCredit = result.rows.reduce((s, r) => s + Number(r.credit), 0);
    expect(Number(sumDebit.toFixed(2))).toBe(Number(sumCredit.toFixed(2)));
    expect(result.totalDebit).toBe(result.totalCredit);
    expect(result.totalDebit).toBe(3210.5);
  });
});

describe('Direct backup export to Downloads without Select action dialog', () => {
  it('downloads KADI-POS-2026-12-05.json directly via Blob URL without invoking navigator.share', async () => {
    const shareSpy = vi.fn().mockResolvedValue(undefined);
    const prevNavigator = globalThis.navigator;
    const prevDocument = globalThis.document;
    const prevWindow = globalThis.window;

    const fakeLink = {
      href: '',
      download: '',
      rel: '',
      style: { display: '' },
      click: vi.fn(),
      parentNode: { removeChild: vi.fn() }
    };

    Object.defineProperty(globalThis, 'navigator', {
      value: { share: shareSpy, userAgent: 'Mozilla/5.0' },
      configurable: true
    });
    Object.defineProperty(globalThis, 'document', {
      value: {
        createElement: vi.fn(() => fakeLink),
        body: { appendChild: vi.fn() }
      },
      configurable: true
    });
    Object.defineProperty(globalThis, 'window', {
      value: { setTimeout: vi.fn(() => 1) },
      configurable: true
    });

    const createObjectUrlSpy = vi.fn(() => 'blob:mock-kadi-backup');
    const revokeObjectUrlSpy = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      value: createObjectUrlSpy,
      configurable: true
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: revokeObjectUrlSpy,
      configurable: true
    });

    try {
      const result = await saveOrShareFileToDevice({
        content: JSON.stringify({ products: [], orders: [] }),
        filename: 'KADI-POS-2026-12-05.json',
        mimeType: 'application/json;charset=utf-8',
        preferShareInApk: false,
        dispatchReadyEvent: false,
        directDownloadOnly: true
      });

      expect(shareSpy).not.toHaveBeenCalled();
      expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
      expect(fakeLink.href).toBe('blob:mock-kadi-backup');
      expect(fakeLink.download).toBe('KADI-POS-2026-12-05.json');
      expect(fakeLink.click).toHaveBeenCalledTimes(1);
      expect(result.method).toBe('download');
      expect(result.filename).toBe('KADI-POS-2026-12-05.json');
    } finally {
      Object.defineProperty(globalThis, 'navigator', { value: prevNavigator, configurable: true });
      Object.defineProperty(globalThis, 'document', { value: prevDocument, configurable: true });
      Object.defineProperty(globalThis, 'window', { value: prevWindow, configurable: true });
    }
  });

  it('throws a clear Arabic error when direct download fails', async () => {
    Object.defineProperty(URL, 'createObjectURL', {
      value: () => {
        throw new Error('Disk full');
      },
      configurable: true
    });

    await expect(
      saveOrShareFileToDevice({
        content: '{}',
        filename: 'KADI-POS-2026-12-05.json',
        mimeType: 'application/json;charset=utf-8',
        directDownloadOnly: true
      })
    ).rejects.toThrow('تعذر حفظ الملف في التنزيلات');
  });
});

describe('Payment Dues (D = []) & Section 8 Monthly Bills synchronization', () => {
  it('starts empty by default (D = []) and renders Section 8 empty with total 0', () => {
    localStorage.clear();
    expect(DEFAULT_DUES).toEqual([]);
    expect(loadSavedDues()).toEqual([]);

    // Also clears untouched legacy auto-seeded 4 utility rows if present
    localStorage.setItem(
      DUES_STORAGE_KEY,
      JSON.stringify([
        { id: '1', name: 'الكهرباء', amount: 306, date: '2026-12-15', paid: false },
        { id: '2', name: 'الماء', amount: 144, date: '2026-12-18', paid: false },
        { id: '3', name: 'الإنترنت', amount: 98, date: '2026-12-20', paid: false },
        { id: '4', name: 'التليفون', amount: 53, date: '2026-12-25', paid: false }
      ])
    );
    expect(loadSavedDues()).toEqual([]);

    const emptyBills = buildMonthlyBillsFromDues([]);
    expect(emptyBills.rows).toEqual([]);
    expect(emptyBills.totalBillsToPay).toBe(0);
    expect(emptyBills.totalBillsAll).toBe(0);
  });

  it('uses user-entered dues across both ExpensesView and Section 8 without adding paid dues to expenses', () => {
    const userDues = [
      { id: 'u-1', name: 'الكهرباء', amount: 306, date: '2026-12-15', paid: false },
      { id: 'u-2', name: 'الماء', amount: 144, date: '2026-12-18', paid: false }
    ];

    const expenses: Expense[] = [
      {
        id: 'exp-1',
        name: 'مستلزمات',
        amount: 50,
        date: '2026-12-05',
        category: 'other',
        createdAt: '2026-12-05T10:00:00.000Z'
      }
    ];
    const orders: Order[] = [
      {
        id: 'ord-1',
        orderNumber: '#KD-1',
        date: '2026-12-05T10:00:00.000Z',
        branchId: 'b1',
        branchName: 'Main',
        items: [],
        subtotal: 1000,
        discountTotal: 0,
        taxTotal: 0,
        grandTotal: 1000,
        costTotal: 600,
        profitTotal: 400,
        paymentMethod: 'cash',
        cashierName: 'Admin',
        status: 'completed'
      }
    ];
    const supplierInvoices: SupplierInvoice[] = [
      {
        id: 'sup-inv-1',
        supplierName: 'مورد 1',
        invoiceNumber: 'INV-1',
        date: '2026-12-05',
        totalAmount: 200,
        paidAmount: 200,
        status: 'paid',
        createdAt: '2026-12-05T10:00:00.000Z'
      }
    ];

    const afterPayDues = markDueAsPaid(userDues, 'u-1');
    expect(afterPayDues.find((d) => d.id === 'u-1')?.paid).toBe(true);
    // Expenses array stays untouched
    expect(expenses).toHaveLength(1);

    const section8 = buildMonthlyBillsFromDues(afterPayDues);
    expect(section8.rows).toHaveLength(2);
    expect(section8.totalBillsToPay).toBe(144);
    expect(section8.totalBillsAll).toBe(450);

    const summary = computeDueAndNetSummary({
      orders,
      expenses,
      supplierInvoices,
      dues: afterPayDues
    });

    expect(summary.totalDues).toBe(450);
    expect(summary.totalPaidDue).toBe(306);
    expect(summary.dueRemaining).toBe(144);
    expect(summary.totalExp).toBe(50);
    expect(summary.totalSup).toBe(200);
    expect(summary.totalAll).toBe(556); // 50 + 200 + 306
    expect(summary.netProfit).toBe(444); // 1000 - 556
  });
});

describe('Customer Credit History default debt filter & paid/unpaid status', () => {
  it('filters debt tab to unpaid debts only, invoices tab to unpaid credit invoices only, and preserves payments/all', () => {
    const txs: CreditTransaction[] = [
      {
        id: 'tx-debt-new',
        customerId: 'cust-1',
        customerName: 'كريم',
        type: 'debt',
        amount: 150,
        date: '2026-12-05T10:00:00.000Z',
        receiptNumber: '#KD-202',
        previousBalance: 100,
        newBalance: 150
      },
      {
        id: 'tx-pay-1',
        customerId: 'cust-1',
        customerName: 'كريم',
        type: 'payment',
        amount: 100,
        date: '2026-12-03T10:00:00.000Z',
        previousBalance: 100,
        newBalance: 0
      },
      {
        id: 'tx-debt-old',
        customerId: 'cust-1',
        customerName: 'كريم',
        type: 'debt',
        amount: 100,
        date: '2026-12-01T10:00:00.000Z',
        receiptNumber: '#KD-201',
        previousBalance: 0,
        newBalance: 100
      }
    ];

    const orders: Order[] = [
      {
        id: 'ord-cash',
        orderNumber: '#KD-203',
        date: '2026-12-05T11:00:00.000Z',
        branchId: 'b1',
        branchName: 'Main',
        items: [],
        subtotal: 80,
        discountTotal: 0,
        taxTotal: 0,
        grandTotal: 80,
        costTotal: 50,
        profitTotal: 30,
        paymentMethod: 'cash',
        cashierName: 'Admin',
        status: 'completed'
      },
      {
        id: 'ord-credit-unpaid',
        orderNumber: '#KD-202',
        date: '2026-12-05T10:00:00.000Z',
        branchId: 'b1',
        branchName: 'Main',
        items: [],
        subtotal: 150,
        discountTotal: 0,
        taxTotal: 0,
        grandTotal: 150,
        costTotal: 100,
        profitTotal: 50,
        paymentMethod: 'credit',
        cashierName: 'Admin',
        status: 'completed'
      },
      {
        id: 'ord-credit-paid',
        orderNumber: '#KD-201',
        date: '2026-12-01T10:00:00.000Z',
        branchId: 'b1',
        branchName: 'Main',
        items: [],
        subtotal: 100,
        discountTotal: 0,
        taxTotal: 0,
        grandTotal: 100,
        costTotal: 70,
        profitTotal: 30,
        paymentMethod: 'credit',
        cashierName: 'Admin',
        status: 'completed'
      }
    ];

    const txStatusMap = computeCreditTransactionPaidStatusMap(txs, 150);
    expect(txStatusMap.get('tx-debt-new')).toBe('unpaid');
    expect(txStatusMap.get('tx-debt-old')).toBe('paid');
    expect(txStatusMap.get('tx-pay-1')).toBe('paid');

    const debtOnly = filterTransactionsByTab(txs, txStatusMap, 'debt');
    expect(debtOnly.map((t) => t.id)).toEqual(['tx-debt-new']);

    const paymentsOnly = filterTransactionsByTab(txs, txStatusMap, 'payment');
    expect(paymentsOnly.map((t) => t.id)).toEqual(['tx-pay-1']);

    const allEntries = filterTransactionsByTab(txs, txStatusMap, 'all');
    expect(allEntries).toHaveLength(3);

    const orderStatusMap = computeCustomerOrderPaidStatusMap(orders, txs, txStatusMap, 150);
    expect(orderStatusMap.get('ord-cash')).toBe('paid');
    expect(orderStatusMap.get('ord-credit-paid')).toBe('paid');
    expect(orderStatusMap.get('ord-credit-unpaid')).toBe('unpaid');

    const unpaidInvoices = filterUnpaidInvoices(orders, orderStatusMap);
    expect(unpaidInvoices.map((o) => o.id)).toEqual(['ord-credit-unpaid']);
  });
});

describe('invoiceArchive hierarchical navigation, search, and payment status', () => {
  const sampleOrders: Order[] = [
    {
      id: 'inv-night',
      orderNumber: '#KD-1002',
      date: combineLocalDateAndTimeToIso('2026-12-03', '21:15'),
      branchId: 'b1',
      branchName: 'Main',
      items: [
        {
          productId: 'p1',
          productName: 'سكر 2كغ',
          price: 15,
          costPrice: 10,
          quantity: 2,
          discount: 0,
          total: 30
        }
      ],
      subtotal: 30,
      discountTotal: 0,
      taxTotal: 0,
      grandTotal: 30,
      costTotal: 20,
      profitTotal: 10,
      paymentMethod: 'credit',
      paymentStatus: 'credit',
      paidAmount: 0,
      customerName: 'حسن',
      cashierName: 'Admin',
      status: 'completed'
    },
    {
      id: 'inv-morning',
      orderNumber: '#KD-1001',
      date: combineLocalDateAndTimeToIso('2026-12-03', '08:30'),
      branchId: 'b1',
      branchName: 'Main',
      items: [
        {
          productId: 'p2',
          productName: 'شاي',
          price: 25,
          costPrice: 18,
          quantity: 2,
          discount: 0,
          total: 50
        }
      ],
      subtotal: 50,
      discountTotal: 0,
      taxTotal: 0,
      grandTotal: 50,
      costTotal: 36,
      profitTotal: 14,
      paymentMethod: 'cash',
      paymentStatus: 'paid',
      paidAmount: 50,
      customerName: 'فاطمة',
      cashierName: 'Admin',
      status: 'completed'
    },
    {
      id: 'inv-partial',
      orderNumber: '#KD-1003',
      date: combineLocalDateAndTimeToIso('2026-12-03', '14:32'),
      branchId: 'b1',
      branchName: 'Main',
      items: [
        {
          productId: 'p3',
          productName: 'زيت 5 لتر',
          price: 100,
          costPrice: 80,
          quantity: 1,
          discount: 0,
          total: 100
        }
      ],
      subtotal: 100,
      discountTotal: 0,
      taxTotal: 0,
      grandTotal: 100,
      costTotal: 80,
      profitTotal: 20,
      paymentMethod: 'split',
      paymentStatus: 'partial',
      paidAmount: 40,
      customerName: 'يوسف',
      cashierName: 'Admin',
      status: 'completed',
      isEdited: true
    }
  ];

  it('builds Year > Month > Day summaries and marks active vs empty days', () => {
    const years = buildYearSummaries(sampleOrders, undefined, 2026);
    const y2026 = years.find((y) => y.year === 2026);
    expect(y2026).toBeDefined();
    expect(y2026!.invoiceCount).toBe(3);
    expect(y2026!.totalSales).toBe(180);
    expect(y2026!.totalProfit).toBe(44);
    expect(y2026!.creditTotal).toBe(90); // 30 credit + 60 partial remaining

    const months = buildMonthSummaries(sampleOrders, 2026);
    expect(months).toHaveLength(12);
    expect(months[11].nameAr).toBe('دجنبر');
    expect(months[11].invoiceCount).toBe(3);
    expect(months[0].invoiceCount).toBe(0);

    const cal = buildDayCalendar(sampleOrders, 2026, 12);
    expect(cal.days).toHaveLength(31);
    const dec3 = cal.days.find((d) => d.day === 3)!;
    const dec4 = cal.days.find((d) => d.day === 4)!;
    expect(dec3.hasSales).toBe(true);
    expect(dec3.totalSales).toBe(180);
    expect(dec4.hasSales).toBe(false);
    expect(dec4.totalSales).toBe(0);
  });

  it('sorts a day invoices chronologically from morning to night', () => {
    const sorted = getDayInvoicesSortedMorningToNight(sampleOrders, '2026-12-03');
    expect(sorted.map((o) => o.orderNumber)).toEqual(['#KD-1001', '#KD-1003', '#KD-1002']);
  });

  it('parses custom date queries (03/12/2026 and Wednesday 03/12/2026) and searches invoices', () => {
    expect(parseCustomDateSearchQuery('03/12/2026')).toBe('2026-12-03');
    expect(parseCustomDateSearchQuery('Wednesday 03/12/2026')).toBe('2026-12-03');
    expect(parseCustomDateSearchQuery('الخميس 03/12/2026')).toBe('2026-12-03');

    const byDate = searchInvoicesAndDays(sampleOrders, 'Wednesday 03/12/2026');
    expect(byDate[0].type).toBe('day');
    expect(byDate[0].ymd).toBe('2026-12-03');
    expect(byDate[0].dayInvoiceCount).toBe(3);

    const byNum = searchInvoicesAndDays(sampleOrders, '#KD-1003');
    expect(byNum).toHaveLength(1);
    expect(byNum[0].order?.customerName).toBe('يوسف');

    const byCust = searchInvoicesAndDays(sampleOrders, 'فاطمة');
    expect(byCust).toHaveLength(1);
    expect(byCust[0].order?.orderNumber).toBe('#KD-1001');
  });

  it('resolves paid, credit, and partial payment statuses accurately', () => {
    expect(resolveOrderPaymentStatus(sampleOrders[1])).toEqual({
      status: 'paid',
      paidAmount: 50,
      remainingAmount: 0
    });
    expect(resolveOrderPaymentStatus(sampleOrders[0])).toEqual({
      status: 'credit',
      paidAmount: 0,
      remainingAmount: 30
    });
    expect(resolveOrderPaymentStatus(sampleOrders[2])).toEqual({
      status: 'partial',
      paidAmount: 40,
      remainingAmount: 60
    });
  });
});

import {
  TRASH_RETENTION_MS,
  computeOutstandingCreditSummary,
  createTrashBatch,
  generateNextInvoiceNumber,
  getTrashBatchRemainingDays,
  purgeExpiredTrashBatches,
  restoreTrashBatchOrders
} from '../invoicesTrash';

describe('Clear All Invoices (Credit=0 Guard, 30-Day Trash, Restore & Reset to #KD-1)', () => {
  const baseOrder = (id: string, num: string, total: number, paid = total): Order => ({
    id,
    orderNumber: num,
    date: '2026-12-05T10:00:00.000Z',
    branchId: 'b1',
    branchName: 'Main',
    items: [
      {
        productId: 'p1',
        productName: 'شاي أخضر',
        price: total,
        costPrice: total * 0.7,
        quantity: 1,
        discount: 0,
        total
      }
    ],
    subtotal: total,
    discountTotal: 0,
    taxTotal: 0,
    grandTotal: total,
    costTotal: total * 0.7,
    profitTotal: total * 0.3,
    paymentMethod: paid < total ? 'credit' : 'cash',
    paymentStatus: paid === 0 ? 'credit' : paid < total ? 'partial' : 'paid',
    paidAmount: paid,
    cashierName: 'Admin',
    status: 'completed'
  });

  const customerZero: Customer = {
    id: 'c1',
    name: 'زبون 1',
    phone: '0600000001',
    points: 0,
    balance: 0,
    tier: 'Silver',
    totalSpent: 250,
    ordersCount: 2,
    createdAt: '2026-01-01'
  };

  it('blocks clearing whenever customer balance > 0 or any invoice has unpaid credit, and allows when credit is 0', () => {
    const paidOrders = [baseOrder('o1', '#KD-1001', 150), baseOrder('o2', '#KD-1002', 100)];
    expect(computeOutstandingCreditSummary(paidOrders, [customerZero]).hasAnyCredit).toBe(false);

    // Blocked when customer has credit balance
    const customerWithDebt: Customer = { ...customerZero, balance: 85 };
    const debtRes = computeOutstandingCreditSummary(paidOrders, [customerWithDebt]);
    expect(debtRes.hasAnyCredit).toBe(true);
    expect(debtRes.totalOutstandingCredit).toBe(85);

    // Blocked when an invoice is credit/partial even if customer balance is 0
    const partialOrders = [...paidOrders, baseOrder('o3', '#KD-1003', 120, 40)];
    const invDebtRes = computeOutstandingCreditSummary(partialOrders, [customerZero]);
    expect(invDebtRes.hasAnyCredit).toBe(true);
    expect(invDebtRes.totalOutstandingCredit).toBe(80);
  });

  it('moves invoices to 30-day Trash without touching products, restores exact numbers & amounts, and resets to #KD-1 after 30 days', () => {
    const t0 = Date.UTC(2026, 11, 5, 10, 0, 0);
    const products = [makeProduct({ id: 'p_keep', name: 'سكر', price: 15, stock: 50 })];
    const orders = [baseOrder('o1', '#KD-1001', 150), baseOrder('o2', '#KD-1002', 200)];

    const batch = createTrashBatch({
      orders,
      customers: [customerZero],
      creditTransactions: [],
      backupFilename: 'KADI-POS-2026-12-05.json',
      nowMs: t0
    });

    expect(batch.ordersCount).toBe(2);
    expect(batch.totalAmount).toBe(350);
    expect(batch.backupFilename).toBe('KADI-POS-2026-12-05.json');
    expect(getTrashBatchRemainingDays(batch, t0)).toBe(30);
    // Products remain untouched
    expect(products).toHaveLength(1);

    // Before 30 days (day 29): still in trash, new invoices avoid colliding with #KD-1002
    const day29 = t0 + 29 * 24 * 60 * 60 * 1000;
    const beforeExpiry = purgeExpiredTrashBatches(
      { batches: [batch], sequenceStartFromOne: false },
      day29
    );
    expect(beforeExpiry.purgedCount).toBe(0);
    expect(beforeExpiry.nextState.batches).toHaveLength(1);
    expect(getTrashBatchRemainingDays(batch, day29)).toBe(1);
    expect(generateNextInvoiceNumber([], beforeExpiry.nextState, day29)).toBe('#KD-1003');

    // Restore from trash brings back exact invoice numbers and amounts
    const restored = restoreTrashBatchOrders([], batch, day29);
    expect(restored.map((o) => o.orderNumber)).toEqual(['#KD-1001', '#KD-1002']);
    expect(restored.map((o) => o.grandTotal)).toEqual([150, 200]);

    // After 30 days: permanent purge & numbering resets to #KD-1, then #KD-2
    const day30 = t0 + TRASH_RETENTION_MS;
    const afterExpiry = purgeExpiredTrashBatches(
      { batches: [batch], sequenceStartFromOne: false },
      day30
    );
    expect(afterExpiry.purgedCount).toBe(1);
    expect(afterExpiry.purgedOrdersCount).toBe(2);
    expect(afterExpiry.nextState.batches).toHaveLength(0);
    expect(afterExpiry.nextState.sequenceStartFromOne).toBe(true);

    const firstNewNum = generateNextInvoiceNumber([], afterExpiry.nextState, day30);
    expect(firstNewNum).toBe('#KD-1');
    const secondNewNum = generateNextInvoiceNumber(
      [baseOrder('new1', '#KD-1', 60)],
      afterExpiry.nextState,
      day30
    );
    expect(secondNewNum).toBe('#KD-2');
  });

  it('prevents Firestore merge from resurrecting cleared orders while tombstoned, and merges back once restored', () => {
    const o1 = baseOrder('o_del_1', '#KD-1001', 150);
    o1.updatedAt = 1000;
    const oNew = baseOrder('o_keep_1', '#KD-1003', 80);
    oNew.updatedAt = 3000;

    const local = makePayload({ sales: [oNew], lastUpdated: 3000 });
    const remote = makePayload({ sales: [o1], lastUpdated: 1500 });

    const mergedAfterClear = mergePosStoreData(local, remote, {
      locallyDeletedOrders: { o_del_1: 2000 }
    });
    expect(mergedAfterClear.sales.map((s) => s.id)).toEqual(['o_keep_1']);

    // Once restored (tombstone cleared + updatedAt bumped), both appear cleanly
    const restoredO1: Order = { ...o1, updatedAt: 4000 };
    const mergedAfterRestore = mergePosStoreData(
      makePayload({ sales: [oNew, restoredO1], lastUpdated: 4000 }),
      remote,
      { locallyDeletedOrders: {} }
    );
    expect(mergedAfterRestore.sales.map((s) => s.id).sort()).toEqual(['o_del_1', 'o_keep_1']);
  });
});

describe('Offline-First Product Image Vault & 300x300 <100KB Compression Budget', () => {
  it('prefers locally cached IndexedDB data URLs over remote HTTP URLs and blocks stale URL downgrades', () => {
    const localCompressedPhoto = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/';
    const remoteUrl = 'https://images.openfoodfacts.org/images/products/611/103/500/0430/front.jpg';

    let vault: ProductImagesVault = {};
    const saved = applyVaultUpsertInMemory(vault, [
      { productId: 'p_offline_1', image: localCompressedPhoto, updatedAt: 1000 }
    ]);
    vault = saved.nextVault;

    // Attempting to upsert an external URL onto a product that already has a local offline data URL is ignored
    const attemptedDowngrade = applyVaultUpsertInMemory(vault, [
      { productId: 'p_offline_1', image: remoteUrl, updatedAt: 2000 }
    ]);
    expect(attemptedDowngrade.changed).toBe(false);
    expect(attemptedDowngrade.nextVault['p_offline_1']?.image).toBe(localCompressedPhoto);

    // Even if product record still carries the remote URL, hydration restores the offline local image
    const hydrated = hydrateProductsWithImageVault(
      [makeProduct({ id: 'p_offline_1', name: 'أتاي', image: remoteUrl, updatedAt: 2000 })],
      attemptedDowngrade.nextVault
    );
    expect(hydrated[0].image).toBe(localCompressedPhoto);
    expect(getMemoryCachedProductImage('p_offline_1', remoteUrl)).toBe(localCompressedPhoto);
  });

  it('enforces 300x300 max dimensions and strictly <100KB size ceiling for stored product photos', () => {
    expect(MAX_PRODUCT_IMAGE_DIM).toBe(300);
    expect(MAX_PRODUCT_IMAGE_BYTES).toBeLessThan(100 * 1024);

    const smallB64 = Buffer.from('hello-world-image-bytes').toString('base64');
    expect(estimateDataUrlBytes(`data:image/jpeg;base64,${smallB64}`)).toBe(
      'hello-world-image-bytes'.length
    );
  });
});

describe('Dedicated kadi_db IndexedDB Persistence & Anti-Vanishing Merge Protection', () => {
  it('defines dedicated IndexedDB database named kadi_db with products, images, and meta stores plus legacy fallback', () => {
    expect(PRODUCTS_DB_NAME).toBe('kadi_db');
    expect(LEGACY_PRODUCTS_DB_NAME).toBe('productsDB');
    expect(PRODUCTS_DB_STORES.PRODUCTS).toBe('products');
    expect(PRODUCTS_DB_STORES.IMAGES).toBe('images');
    expect(PRODUCTS_DB_STORES.META).toBe('meta');
  });

  it('computes differential deletions without clearing existing productsDB records', () => {
    const existingIds = ['p1', 'p2', 'p3'];
    const nextProducts = [
      makeProduct({ id: 'p1', name: 'حليب' }),
      makeProduct({ id: 'p3', name: 'زيت' }),
      makeProduct({ id: 'p4', name: 'سكر' })
    ];
    expect(computeDiffIdsToDelete(existingIds, nextProducts)).toEqual(['p2']);
  });

  it('merges migrated product lists non-destructively while preserving inline offline photos', () => {
    const primary = [
      makeProduct({
        id: 'p1',
        name: 'أتاي',
        price: 15,
        image: 'https://example.com/tea.jpg',
        updatedAt: 2000
      })
    ];
    const legacy = [
      makeProduct({
        id: 'p1',
        name: 'أتاي',
        price: 14,
        image: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
        updatedAt: 1000
      }),
      makeProduct({
        id: 'p2',
        name: 'كوسكوس',
        price: 12,
        updatedAt: 1500
      })
    ];

    const merged = mergeProductListsNonDestructively(primary, legacy);
    expect(merged).toHaveLength(2);
    const p1 = merged.find((p) => p.id === 'p1');
    const p2 = merged.find((p) => p.id === 'p2');
    expect(p1?.price).toBe(15);
    expect(p1?.image).toBe('data:image/jpeg;base64,/9j/4AAQSkZJRg==');
    expect(p2?.name).toBe('كوسكوس');
  });

  it('never deletes local unsynced products during Firestore merge even when remote.lastUpdated is newer or catalog is compacted', () => {
    const pExisting = makeProduct({ id: 'p_existing', name: 'سكر', updatedAt: 1000 });
    const pOfflineNew = makeProduct({
      id: 'p_offline_new',
      name: 'قهوة جديدة',
      image: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
      updatedAt: 1500
    });

    const local = makePayload({
      products: [pExisting, pOfflineNew],
      lastUpdated: 1500
    });
    const remote = makePayload({
      products: [pExisting],
      lastUpdated: 9000 // Another device updated shift/orders while offline product wasn't pushed yet
    });

    const merged = mergePosStoreData(local, remote, {
      previouslySyncedProductIds: new Set(['p_existing'])
    });
    expect(merged.products.map((p) => p.id).sort()).toEqual(['p_existing', 'p_offline_new']);

    // Also preserves products when remote catalog reached compaction cap (>= 200 items)
    const largeRemoteCatalog = Array.from({ length: 205 }, (_, i) =>
      makeProduct({ id: `rem_${i}`, name: `منتج ${i}`, updatedAt: 5000 })
    );
    const pCompactedOut = makeProduct({ id: 'p_compacted_out', name: 'منتج قديم محفوظ محلياً', updatedAt: 500 });
    const mergedCompacted = mergePosStoreData(
      makePayload({ products: [...largeRemoteCatalog.slice(0, 50), pCompactedOut], lastUpdated: 6000 }),
      makePayload({ products: largeRemoteCatalog, lastUpdated: 7000 }),
      { previouslySyncedProductIds: new Set(['p_compacted_out']) }
    );
    expect(mergedCompacted.products.some((p) => p.id === 'p_compacted_out')).toBe(true);
  });
});

describe('Supabase kadi_products Sync, 10m Cache TTL, Cloudinary-Only Images & Soft Deletes (deleted=true)', () => {
  beforeEach(() => {
    resetSupabaseSyncStateForTests();
  });

  it('targets kadi_products with a 10-minute cache interval and keeps Base64 images out of Supabase rows', () => {
    const config = getSupabaseConfig();
    expect(config).toBeDefined();
    expect(SUPABASE_PRODUCTS_TABLE).toBe('kadi_products');
    expect(SUPABASE_AUTO_SYNC_INTERVAL_MS).toBe(10 * 60_000);

    const cloudinaryUrl = 'https://res.cloudinary.com/demo/image/upload/v1/olive-oil.jpg';
    const prodWithBase64 = makeProduct({
      id: 'supa_p1',
      name: 'زيت العود',
      price: 85,
      costPrice: 70,
      stock: 12,
      image: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
      updatedAt: 1733500000000
    });

    const rowWithoutCloudinary = mapProductToSupabaseRow(prodWithBase64, { deleted: false });
    expect(rowWithoutCloudinary.id).toBe('supa_p1');
    expect(rowWithoutCloudinary.name).toBe('زيت العود');
    expect(rowWithoutCloudinary.price).toBe(85);
    expect(rowWithoutCloudinary.image_url).toBeNull();
    expect(rowWithoutCloudinary.image).toBeNull();
    expect(rowWithoutCloudinary.deleted).toBe(false);

    const rowWithCloudinary = mapProductToSupabaseRow(
      { ...prodWithBase64, imageUrl: cloudinaryUrl },
      { deleted: false }
    );
    expect(rowWithCloudinary.image_url).toBe(cloudinaryUrl);

    const parsed = mapSupabaseRowToProduct(rowWithCloudinary);
    expect(parsed.deleted).toBe(false);
    expect(parsed.product?.id).toBe('supa_p1');
    expect(parsed.product?.price).toBe(85);
    expect(parsed.product?.image).toBe(cloudinaryUrl);
  });

  it('enforces deleted=true soft deletes bidirectionally and preserves local Base64 images without pushing them to Supabase', () => {
    const localKeep = makeProduct({
      id: 'p_keep',
      name: 'حليب سنطرال',
      price: 4.5,
      image: 'data:image/jpeg;base64,/9j/LOCAL_COMPRESSED',
      updatedAt: 2000
    });
    const localOfflineNew = makeProduct({
      id: 'p_local_new',
      name: 'أتاي بلدي',
      price: 18,
      updatedAt: 3000
    });
    const localStaleDeletedRemotely = makeProduct({
      id: 'p_rem_deleted',
      name: 'منتج محذوف عن بعد',
      price: 10,
      updatedAt: 1000
    });

    const remoteRows = [
      {
        id: 'p_keep',
        name: 'حليب سنطرال',
        price: 5.0,
        cost_price: 4.0,
        stock: 20,
        deleted: false,
        updated_at: 4000
      },
      {
        id: 'p_rem_deleted',
        name: 'منتج محذوف عن بعد',
        price: 10,
        deleted: true,
        updated_at: 2500
      },
      {
        id: 'p_local_deleted',
        name: 'منتج محذوف محلياً',
        price: 12,
        deleted: false,
        updated_at: 1500
      },
      {
        id: 'p_remote_only',
        name: 'قهوة أسترا',
        price: 22,
        deleted: false,
        updated_at: 3500
      }
    ];

    const merged = mergeLocalAndSupabaseProducts({
      localProducts: [localKeep, localOfflineNew, localStaleDeletedRemotely],
      remoteRows,
      localDeletedMap: {
        p_local_deleted: { id: 'p_local_deleted', deletedAt: 2800, name: 'منتج محذوف محلياً', price: 12 }
      }
    });

    expect(merged.mergedProducts.map((p) => p.id).sort()).toEqual([
      'p_keep',
      'p_local_new',
      'p_remote_only'
    ]);
    // Remote deleted=true triggers local removal
    expect(merged.newlyDeletedIds).toEqual(['p_rem_deleted']);
    // Local deletion pushes deleted=true to Supabase because remote row was active & older
    expect(merged.deletedToPush.map((d) => d.id)).toEqual(['p_local_deleted']);
    // Newer remote price won while preserving local compressed Base64 photo locally without pushing Base64 to Supabase
    const mergedKeep = merged.mergedProducts.find((p) => p.id === 'p_keep');
    expect(mergedKeep?.price).toBe(5.0);
    expect(mergedKeep?.image).toBe('data:image/jpeg;base64,/9j/LOCAL_COMPRESSED');
    expect(merged.productsToPush.map((p) => p.id).sort()).toEqual(['p_local_new']);

    expect(formatSupabaseSyncError('PGRST205: Could not find the table', true)).toContain('kadi_products');
  });
});

describe('Default Demo Product Removal, Non-Resurrection After Deletion & Firestore User Product Protection', () => {
  it('removes default demo products completely from initial seed and catalog generator', () => {
    expect(initialProducts).toEqual([]);
    expect(generate2000MoroccanProducts(2000)).toEqual([]);
  });

  it('strictly identifies only the two unwanted default demo items without touching real user products', () => {
    expect(isLegacyDefaultDemoProduct({ name: 'حليب سنترال معقم طازج UHT' })).toBe(true);
    expect(isLegacyDefaultDemoProduct({ name: 'حليب سنطرال معقم طازج UHT (1L)' })).toBe(true);
    expect(isLegacyDefaultDemoProduct({ name: 'زيت زيتون بكر ممتاز وادي سوس' })).toBe(true);
    expect(isLegacyDefaultDemoProduct({ name: 'زيت زيتون واد سوس بكر ممتاز (1 لتر)' })).toBe(true);

    // Real user products with similar brand words MUST remain untouched
    expect(isLegacyDefaultDemoProduct({ name: 'حليب سنطرال 1 لتر' })).toBe(false);
    expect(isLegacyDefaultDemoProduct({ name: 'حليب سنترال نصف دسم' })).toBe(false);
    expect(isLegacyDefaultDemoProduct({ name: 'زيت زيتون بلدي حر' })).toBe(false);
    expect(isLegacyDefaultDemoProduct({ name: 'زيت زيتون وادي سوس 5 لتر' })).toBe(false);
    expect(isLegacyDefaultDemoProduct({ name: 'أتاي السبع 200غ' })).toBe(false);
  });

  it('strips the two unwanted default items from Firestore without deleting real products or resurrecting deleted ones on heartbeat', () => {
    const realProd1 = makeProduct({ id: 'user-p1', name: 'حليب سنطرال 1 لتر', price: 8, updatedAt: 1000 });
    const realProd2 = makeProduct({ id: 'user-p2', name: 'زيت زيتون بلدي 2 لتر', price: 170, updatedAt: 1000 });
    const userDeletedProd = makeProduct({ id: 'user-deleted-1', name: 'بسكويت قديم', price: 3 }); // No item-level updatedAt in legacy doc!
    const demoMilk = makeProduct({ id: 'prod-demo-milk', name: 'حليب سنترال معقم طازج UHT', price: 10 });
    const demoOil = makeProduct({ id: 'prod-demo-oil', name: 'زيت زيتون بكر ممتاز وادي سوس', price: 85 });

    const remoteFromFirestore = makePayload({
      products: [realProd1, realProd2, userDeletedProd, demoMilk, demoOil],
      lastUpdated: 9_999_999 // Subsequent sale/shift/heartbeat bumped store lastUpdated AFTER deletion!
    });

    const localAfterUserDeleted = makePayload({
      products: [realProd1, realProd2],
      lastUpdated: 5_000
    });

    // Tombstone stored in kadi_db even if localStorage was cleared
    const kadiDeletedSnapshots = {
      'user-deleted-1': { id: 'user-deleted-1', deletedAt: 4_000 }
    };

    const merged = mergePosStoreData(localAfterUserDeleted, remoteFromFirestore, {
      locallyDeleted: { byId: {}, byBarcode: {} },
      kadiDeletedSnapshots
    });

    // Only real user products survive; both default demo items and user-deleted product stay deleted
    expect(merged.products.map((p) => p.id).sort()).toEqual(['user-p1', 'user-p2']);

    // Check split & combined tombstone helpers
    const split = splitOutLegacyDefaultDemoProducts([realProd1, demoMilk, demoOil, realProd2]);
    expect(split.clean.map((p) => p.id)).toEqual(['user-p1', 'user-p2']);
    expect(split.removed.map((p) => p.id)).toEqual(['prod-demo-milk', 'prod-demo-oil']);

    const combinedTombs = mergeProductTombstones({ byId: {}, byBarcode: {} }, kadiDeletedSnapshots);
    expect(isProductDeletedByTombstones(userDeletedProd, combinedTombs)).toBe(true);
    expect(isProductDeletedByTombstones(realProd1, combinedTombs)).toBe(false);
  });

  it('purges default demo items from Supabase remote rows with deleted=true while preserving real products', () => {
    const realProd = makeProduct({ id: 'user-real-1', name: 'سكر نمر 2كغ', price: 14, updatedAt: 5000 });
    const merged = mergeLocalAndSupabaseProducts({
      localProducts: [realProd],
      remoteRows: [
        {
          id: 'sup-demo-1',
          name: 'حليب سنترال معقم طازج UHT',
          price: 9.5,
          deleted: false,
          updated_at: 9000
        },
        {
          id: 'sup-demo-2',
          name: 'زيت زيتون بكر ممتاز وادي سوس',
          price: 85,
          deleted: false,
          updated_at: 9000
        }
      ]
    });

    expect(merged.mergedProducts.map((p) => p.id)).toEqual(['user-real-1']);
    expect(merged.deletedToPush.map((d) => d.id).sort()).toEqual(['sup-demo-1', 'sup-demo-2']);
    expect(merged.newlyDeletedIds.sort()).toEqual(['sup-demo-1', 'sup-demo-2']);
  });

  it('catches auto-ID prod-17948... & demo products while strictly preserving real user-added products with prod-* IDs', () => {
    const autoIdNamed = makeProduct({ id: 'prod-17948123456', name: 'prod-17948123456', price: 0 });
    const emptyName = makeProduct({ id: 'prod-17948999', name: '   ', price: 10 });
    const demoLabel = makeProduct({ id: 'prod-17948000', name: 'منتج تجريبي 1', price: 15 });
    const demoId = makeProduct({ id: 'prod-demo-99', name: 'شاي عادي', price: 12 });
    const realMerchant1 = makeProduct({ id: 'prod-17948123457', name: 'أتاي السبع 200غ', price: 18 });
    const realMerchant2 = makeProduct({ id: 'prod-1796800001', name: 'كوكا كولا 1 لتر', price: 10 });

    expect(isSyntheticOrDemoProduct(autoIdNamed)).toBe(true);
    expect(isSyntheticOrDemoProduct(emptyName)).toBe(true);
    expect(isSyntheticOrDemoProduct(demoLabel)).toBe(true);
    expect(isSyntheticOrDemoProduct(demoId)).toBe(true);

    // Real user products (even when ID starts with prod-17948... or prod-1796...) MUST NEVER be matched
    expect(isSyntheticOrDemoProduct(realMerchant1)).toBe(false);
    expect(isSyntheticOrDemoProduct(realMerchant2)).toBe(false);

    const split = splitOutAllDemoAndSyntheticProducts([
      autoIdNamed,
      realMerchant1,
      emptyName,
      demoLabel,
      demoId,
      realMerchant2
    ]);
    expect(split.clean.map((p) => p.id)).toEqual(['prod-17948123457', 'prod-1796800001']);
    expect(split.removed.map((p) => p.id)).toEqual([
      'prod-17948123456',
      'prod-17948999',
      'prod-17948000',
      'prod-demo-99'
    ]);
  });

  it('never fabricates name=id or Date.now() timestamp in Supabase rows and never resurrects deleted items', () => {
    // 1. Nameless Supabase row MUST NOT fabricate `name: "prod-17948..."`
    const namelessRow = mapSupabaseRowToProduct({
      id: 'prod-17948777',
      name: '',
      price: 5,
      deleted: false
    });
    expect(namelessRow.product).toBeNull();
    expect(namelessRow.deleted).toBe(false);

    // 2. Row without updated_at keeps updatedAt=0 (NOT Date.now()) so local delete tombstones always win
    const noTimestampRow = mapSupabaseRowToProduct({
      id: 'sup-real-old',
      name: 'قهوة قديمة',
      price: 25,
      deleted: false
    });
    expect(noTimestampRow.product?.updatedAt).toBe(0);

    const realLocal = makeProduct({ id: 'prod-1796800002', name: 'دقيق الفينو 5 كغ', price: 45, updatedAt: 5000 });
    const merged = mergeLocalAndSupabaseProducts({
      localProducts: [realLocal],
      remoteRows: [
        { id: 'prod-17948777', name: '', price: 0, deleted: false },
        { id: 'prod-17948888', name: 'prod-17948888', price: 0, deleted: false },
        { id: 'sup-real-old', name: 'قهوة قديمة', price: 25, deleted: false } // no updated_at!
      ],
      localDeletedMap: {
        'sup-real-old': { id: 'sup-real-old', deletedAt: 1000, name: 'قهوة قديمة' }
      }
    });

    // Only the real merchant product remains; nameless, auto-ID, and locally deleted items never appear or resurrect
    expect(merged.mergedProducts.map((p) => p.id)).toEqual(['prod-1796800002']);
    expect(merged.clearedLocalDeletedIds).toEqual([]);
    expect(merged.deletedToPush.map((d) => d.id).sort()).toEqual([
      'prod-17948777',
      'prod-17948888',
      'sup-real-old'
    ]);
  });

  it('disables unsolicited shared Supabase background auto-sync by default until explicitly opted in', () => {
    setSupabaseAutoSyncEnabled(false);
    expect(isSupabaseConfigured()).toBe(true);
    expect(isSupabaseAutoSyncEnabled()).toBe(false);
    setSupabaseAutoSyncEnabled(true);
    expect(isSupabaseAutoSyncEnabled()).toBe(true);
    setSupabaseAutoSyncEnabled(false);
    expect(isSupabaseAutoSyncEnabled()).toBe(false);
  });
});

describe('Image Processing Standards (JPG, JPEG, PNG, WEBP, HEIC, AVIF -> 800x800 JPG 75% < 200KB)', () => {
  it('accepts image/* and all required formats including AVIF & HEIC/HEIF with <200KB 0.75 config', () => {
    for (const token of ['image/*', '.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif', '.avif']) {
      expect(SAFE_RASTER_IMAGE_ACCEPT).toContain(token);
    }
    expect(STANDARD_IMAGE_MAX_DIM).toBe(800);
    expect(STANDARD_IMAGE_JPEG_QUALITY).toBe(0.75);
    expect(MAX_PRODUCT_JPEG_UPLOAD_BYTES).toBeLessThan(200 * 1024);
    expect(resolveCloudinaryFilename('61112345', 'prod-1')).toMatch(/^61112345-\d{8}-\d{4}\.jpg$/);
  });

  it('detects JPG, PNG, WEBP, AVIF, and HEIC/HEIF from magic bytes and never rejects selected images', async () => {
    const jpgBlob = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])], { type: '' });
    const pngBlob = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a])], { type: '' });
    const webpBlob = new Blob(
      [new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50])],
      { type: '' }
    );
    const heicBlob = new Blob(
      [new Uint8Array([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63])],
      { type: '' }
    );
    const avifBlob = new Blob(
      [new Uint8Array([0x00, 0x00, 0x00, 0x1c, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66])],
      { type: '' }
    );

    expect(await detectImageFormatLabel(jpgBlob)).toBe('JPG');
    expect(await detectImageFormatLabel(pngBlob)).toBe('PNG');
    expect(await detectImageFormatLabel(webpBlob)).toBe('WEBP');
    expect(await detectImageFormatLabel(heicBlob)).toBe('HEIC');
    expect(await detectImageFormatLabel(avifBlob)).toBe('AVIF');
    expect(formatImageTypeLabelMessage('HEIC', 'تعذر التحويل')).toContain('نوع الصورة: HEIC');

    const resized = computeResizedDimensions800x800(3200, 1600, STANDARD_IMAGE_MAX_DIM);
    expect(resized).toEqual({ width: 800, height: 400 });

    // Never rejects even in non-DOM/offline fallback
    const convertedAvif = await convertAndCompressAnyProductImage(avifBlob);
    expect(convertedAvif.detectedType).toBe('AVIF');

    const uploadedFallback = await uploadAnyProductImageSafe({
      fileOrDataUrl: new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], 'photo.jpg', {
        type: 'image/jpeg'
      }),
      productId: 'prod-img-test'
    });
    expect(uploadedFallback.detectedType).toBe('JPG');
    expect(uploadedFallback.displayUrl).toBeTruthy();
  });
});

describe('Hijri Hawl Tracking (+354 days) & 2.5% Zakat Gating', () => {
  it('parses Arabic Hijri date "01 رجب 1447", computes end date = start + 354 days, and shows remaining vs complete status', () => {
    const parsed = parseHijriDateInput('01 رجب 1447');
    expect(parsed).toEqual({ day: 1, month: 7, year: 1447 });

    // 1 Rajab 1447 == 2025-12-21 UTC; +354 days == 2026-12-10 UTC
    const inProgress = calculateHawlStatus({
      startHijri: '01 رجب 1447',
      referenceDate: new Date('2026-08-12T12:00:00Z') // 234 days after 2025-12-21 => 120 remaining
    });
    expect(inProgress.startHijriFormatted).toBe('01 رجب 1447');
    expect(inProgress.startGregorianIso).toBe('2025-12-21');
    expect(inProgress.endGregorianIso).toBe('2026-12-10');
    expect(inProgress.totalDays).toBe(HIJRI_HAWL_DAYS);
    expect(inProgress.elapsedDays).toBe(234);
    expect(inProgress.remainingDays).toBe(120);
    expect(inProgress.progressPct).toBeCloseTo(66.1, 1);
    expect(inProgress.isHawlComplete).toBe(false);
    expect(inProgress.statusTextAr).toBe('باقي 120 يوم');

    const completed = calculateHawlStatus({
      startHijri: '01 رجب 1447',
      referenceDate: new Date('2026-12-17T12:00:00Z')
    });
    expect(completed.isHawlComplete).toBe(true);
    expect(completed.remainingDays).toBe(0);
    expect(completed.progressPct).toBe(100);
    expect(completed.statusTextAr).toBe('الحول اكتمل');
  });

  it('requires BOTH Hawl completion AND Nisab reached before calculating 2.5% Zakat due', () => {
    const products: Product[] = [
      makeProduct({ id: 'p-z', name: 'بضاعة', costPrice: 1000, price: 1200, stock: 100 }) // 100,000 MAD stock
    ];
    const baseSettings = {
      storeName: 'متجر',
      taxRate: 0,
      currency: 'MAD',
      currencySymbol: 'د.م',
      language: 'ar',
      goldPricePerGram: 800, // Nisab = 85 * 800 = 68,000
      zakatCashOnHand: 0,
      zakatPayableDebts: 0,
      zakatHawlStartHijri: '01 رجب 1447'
    } as StoreSettings;

    // 1) Nisab exceeded (100,000 >= 68,000), but Hawl incomplete (120 days left) => zakatDue must be 0
    const pendingHawl = calculateTradeZakatSummary(
      products,
      [],
      baseSettings,
      new Date('2026-08-12T12:00:00Z')
    );
    expect(pendingHawl.hasReachedNisab).toBe(true);
    expect(pendingHawl.isHawlComplete).toBe(false);
    expect(pendingHawl.isZakatDueNow).toBe(false);
    expect(pendingHawl.zakatDue).toBe(0);

    // 2) Hawl complete, but below Nisab => zakatDue must be 0
    const belowNisab = calculateTradeZakatSummary(
      [makeProduct({ id: 'p-low', name: 'بضاعة قليلة', costPrice: 100, price: 120, stock: 10 })],
      [],
      baseSettings,
      new Date('2026-12-17T12:00:00Z')
    );
    expect(belowNisab.hasReachedNisab).toBe(false);
    expect(belowNisab.isHawlComplete).toBe(true);
    expect(belowNisab.isZakatDueNow).toBe(false);
    expect(belowNisab.zakatDue).toBe(0);

    // 3) BOTH Hawl complete AND Nisab exceeded => 2.5% of 100,000 = 2,500
    const dueNow = calculateTradeZakatSummary(
      products,
      [],
      baseSettings,
      new Date('2026-12-17T12:00:00Z')
    );
    expect(dueNow.hasReachedNisab).toBe(true);
    expect(dueNow.isHawlComplete).toBe(true);
    expect(dueNow.isZakatDueNow).toBe(true);
    expect(dueNow.zakatDue).toBe(2500);
  });

  it('saves and fetches hawl_start_hijri and hawl_start_date in Supabase store_settings without clearing store fields', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method || 'GET').toUpperCase();
      if (url.includes('/rest/v1/store_settings') && method === 'GET') {
        return new Response(
          JSON.stringify([
            {
              id: 1,
              store_name: 'متجر القادري',
              phone: '0612345678',
              address: 'الرباط',
              cover_image_url: 'https://cdn.example/cover.jpg',
              logo_url: 'https://cdn.example/logo.jpg',
              hawl_start_hijri: '01 رجب 1447',
              hawl_start_date: '2025-12-21'
            }
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/rest/v1/store_settings') && method === 'PATCH') {
        const body = JSON.parse(String(init?.body || '{}'));
        expect(body.store_name).toBe('متجر القادري');
        expect(body.hawl_start_hijri).toBe('01 رجب 1447');
        expect(body.hawl_start_date).toBe('2025-12-21');
        return new Response(JSON.stringify([body]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      }
      return new Response('[]', { status: 200 });
    });

    vi.stubGlobal('fetch', fetchMock);
    try {
      const pushRes = await pushZakatHawlStartToSupabase({
        hawlStartHijri: '01 رجب 1447',
        hawlStartDate: '2025-12-21'
      });
      expect(pushRes.success).toBe(true);
      expect(pushRes.persistedInSupabase).toBe(true);

      const fetched = await fetchStoreSettingsFromSupabase({ noCache: true });
      expect(fetched.success).toBe(true);
      expect(fetched.settings?.hawl_start_hijri).toBe('01 رجب 1447');
      expect(fetched.settings?.hawl_start_date).toBe('2025-12-21');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('switches Nisab dynamically between Gold (85g) and Silver (595g) and stores both prices in Supabase', async () => {
    const products: Product[] = [
      makeProduct({ id: 'p-metal', name: 'سلعة', costPrice: 100, price: 120, stock: 100 }) // 10,000 MAD stock
    ];

    const goldSettings = {
      storeName: 'متجر',
      taxRate: 0,
      currency: 'MAD',
      currencySymbol: 'د.م',
      language: 'ar',
      zakatNisabType: 'gold',
      goldPricePerGram: 800, // 85 * 800 = 68,000 (above 10,000)
      silverPricePerGram: 12, // 595 * 12 = 7,140 (below 10,000)
      zakatCashOnHand: 0,
      zakatPayableDebts: 0,
      zakatHawlStartHijri: '01 رجب 1447'
    } as StoreSettings;

    const goldSummary = calculateTradeZakatSummary(
      products,
      [],
      goldSettings,
      new Date('2026-12-17T12:00:00Z')
    );
    expect(goldSummary.nisabType).toBe('gold');
    expect(goldSummary.nisabGrams).toBe(85);
    expect(goldSummary.nisabValue).toBe(68000);
    expect(goldSummary.hasReachedNisab).toBe(false);
    expect(goldSummary.zakatDue).toBe(0);

    const silverSummary = calculateTradeZakatSummary(
      products,
      [],
      { ...goldSettings, zakatNisabType: 'silver' },
      new Date('2026-12-17T12:00:00Z')
    );
    expect(silverSummary.nisabType).toBe('silver');
    expect(silverSummary.nisabGrams).toBe(595);
    expect(silverSummary.nisabValue).toBe(7140);
    expect(silverSummary.goldPricePerGram).toBe(800);
    expect(silverSummary.silverPricePerGram).toBe(12);
    expect(silverSummary.hasReachedNisab).toBe(true);
    expect(silverSummary.isZakatDueNow).toBe(true);
    expect(silverSummary.zakatDue).toBe(250);

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method || 'GET').toUpperCase();
      if (url.includes('/rest/v1/store_settings') && method === 'GET') {
        return new Response(
          JSON.stringify([
            {
              id: 1,
              store_name: 'متجر القادري',
              nisab_type: 'silver',
              gold_price: 800,
              silver_price: 12
            }
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/rest/v1/store_settings') && method === 'PATCH') {
        const body = JSON.parse(String(init?.body || '{}'));
        expect(body.nisab_type).toBe('silver');
        expect(body.gold_price).toBe(800);
        expect(body.silver_price).toBe(12);
        return new Response(JSON.stringify([body]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      }
      return new Response('[]', { status: 200 });
    });

    vi.stubGlobal('fetch', fetchMock);
    try {
      const res = await pushZakatNisabToSupabase({
        nisabType: 'silver',
        goldPrice: 800,
        silverPrice: 12
      });
      expect(res.success).toBe(true);

      const fetched = await fetchStoreSettingsFromSupabase({ noCache: true });
      expect(fetched.success).toBe(true);
      expect(fetched.settings?.nisab_type).toBe('silver');
      expect(fetched.settings?.gold_price).toBe(800);
      expect(fetched.settings?.silver_price).toBe(12);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});







