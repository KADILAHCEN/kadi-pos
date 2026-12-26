import { describe, it, expect } from 'vitest';
import {
  answerQuestionOfflineFromAppData,
  buildFullAppContextForAi,
  computeLocalStoreTotals,
  reconcileLocalAndSupabaseMetrics,
  type LocalStoreSnapshot
} from '../offlineAssistantEngine';
import type { SupabaseStoreMetrics } from '../supabaseAssistantData';

function buildFixtureSnapshot(): LocalStoreSnapshot {
  const nowIso = new Date().toISOString();
  return {
    currencySymbol: 'د.م',
    categories: [{ id: 'cat-1', name: 'مواد غذائية', nameEn: 'Food', iconName: 'Package', color: '#10b981' }],
    products: [
      {
        id: 'p1',
        name: 'حليب سنطرال 1L',
        nameEn: 'Lait Centrale',
        sku: 'SKU-1',
        barcode: '6111035000430',
        categoryId: 'cat-1',
        price: 10,
        costPrice: 8,
        stock: 20,
        lowStockThreshold: 5,
        unitType: 'piece'
      },
      {
        id: 'p2',
        name: 'شاي سلطان',
        nameEn: 'The Sultan',
        sku: 'SKU-2',
        barcode: '6111000000022',
        categoryId: 'cat-1',
        price: 25,
        costPrice: 18,
        stock: 0,
        lowStockThreshold: 5,
        unitType: 'piece'
      }
    ],
    orders: [
      {
        id: 'ord-1',
        orderNumber: 'ORD-001',
        date: nowIso,
        cashierName: 'أحمد',
        items: [
          {
            productId: 'p1',
            productName: 'حليب سنطرال 1L',
            quantity: 3,
            price: 10,
            costPrice: 8,
            discount: 0,
            total: 30
          }
        ],
        subtotal: 30,
        taxTotal: 0,
        discountTotal: 0,
        grandTotal: 30,
        costTotal: 24,
        profitTotal: 6,
        paymentMethod: 'cash',
        amountTendered: 30,
        changeAmount: 0,
        status: 'completed'
      }
    ],
    customers: [
      {
        id: 'c1',
        name: 'محمد بنعلي',
        phone: '0612345678',
        balance: 150,
        creditLimit: 500,
        totalSpent: 400,
        ordersCount: 4,
        points: 0,
        tier: 'Silver',
        createdAt: nowIso
      }
    ],
    creditTransactions: [],
    expenses: [
      {
        id: 'exp-1',
        name: 'الضو',
        amount: 200,
        category: 'electricity',
        date: nowIso.slice(0, 10),
        notes: '',
        createdAt: nowIso
      }
    ],
    supplierInvoices: [
      {
        id: 'inv-1',
        invoiceNumber: 'INV-1',
        supplierName: 'مورد الحليب',
        totalAmount: 1000,
        paidAmount: 600,
        status: 'partial',
        date: nowIso.slice(0, 10),
        itemsSummary: [],
        createdAt: nowIso
      }
    ],
    suppliers: [{ id: 's1', name: 'مورد الحليب' }],
    currentShift: {
      id: 'sh-1',
      shiftNumber: 1,
      cashierName: 'أحمد',
      openedAt: nowIso,
      startingCash: 500,
      expectedCash: 530,
      totalCashSales: 30,
      totalCardSales: 0,
      totalCreditSales: 0,
      totalRefunds: 0,
      totalExpenses: 0,
      cashTransactions: [],
      status: 'open'
    }
  };
}

describe('offlineAssistantEngine', () => {
  it('computes accurate local store totals', () => {
    const totals = computeLocalStoreTotals(buildFixtureSnapshot());
    expect(totals.productsCount).toBe(2);
    expect(totals.outOfStockCount).toBe(1);
    expect(totals.totalRevenue).toBe(30);
    expect(totals.totalProfit).toBe(6);
    expect(totals.totalCredit).toBe(150);
    expect(totals.totalExpenses).toBe(200);
    expect(totals.totalSupplierInvoices).toBe(1000);
  });

  it('answers sales and today profit questions offline', () => {
    const res = answerQuestionOfflineFromAppData('شحال بعت اليوم وشحال الربح؟', buildFixtureSnapshot());
    expect(res.found).toBe(true);
    expect(res.reply).toContain('30 د.م');
    expect(res.reply).toContain('6 د.م');
  });

  it('finds product by barcode and says ما كايناش when barcode does not exist', () => {
    const found = answerQuestionOfflineFromAppData('شنو هاد الكود بار 6111035000430؟', buildFixtureSnapshot());
    expect(found.found).toBe(true);
    expect(found.reply).toContain('حليب سنطرال 1L');

    const missing = answerQuestionOfflineFromAppData('واش عندك كود بار 9999999999999؟', buildFixtureSnapshot());
    expect(missing.found).toBe(false);
    expect(missing.reply).toContain('ما كايناش');
  });

  it('looks up products by name and customers by name/phone', () => {
    const prod = answerQuestionOfflineFromAppData('شحال ثمن حليب سنطرال؟', buildFixtureSnapshot());
    expect(prod.found).toBe(true);
    expect(prod.reply).toContain('10 د.م');

    const cust = answerQuestionOfflineFromAppData('شحال الكريدي عند محمد بنعلي؟', buildFixtureSnapshot());
    expect(cust.found).toBe(true);
    expect(cust.reply).toContain('150 د.م');
  });

  it('answers cash flow cycle, stagnant capital, expenses, suppliers, and shift offline', () => {
    const snap = buildFixtureSnapshot();
    expect(answerQuestionOfflineFromAppData('فين مشات الفلوس؟ دورة الفلوس', snap).found).toBe(true);
    expect(answerQuestionOfflineFromAppData('شنو هي السلعة الحابسة؟', snap).found).toBe(true);
    expect(answerQuestionOfflineFromAppData('شحال المصاريف؟', snap).reply).toContain('200 د.م');
    expect(answerQuestionOfflineFromAppData('شحال فواتير الموردين؟', snap).reply).toContain('1000 د.م');
    expect(answerQuestionOfflineFromAppData('شحال فالكيس؟', snap).reply).toContain('530 د.م');
  });

  it('explicitly says ما كايناش for unknown unrecorded questions', () => {
    const res = answerQuestionOfflineFromAppData('شنو حالة الطقس غداً في الدار البيضاء؟', buildFixtureSnapshot());
    expect(res.found).toBe(false);
    expect(res.reply).toContain('ما كايناش');
  });

  it('reconciles local snapshot against Supabase metrics and flags differences', () => {
    const snap = buildFixtureSnapshot();
    const matchingMetrics = {
      isOffline: false,
      lastSyncedAt: new Date().toISOString(),
      products: { count: 2, outOfStockCount: 1, lowStockCount: 0, totalCostValuation: 160, items: [] },
      sales: { count: 1, totalRevenue: 30, totalProfit: 6, items: [] },
      customers: { count: 1, totalBalance: 150, overLimitCount: 0, items: [] },
      credits: { count: 0, totalRemaining: 0, totalPaid: 0, overdueCount: 0, items: [] }
    } as unknown as SupabaseStoreMetrics;

    const okDiff = reconcileLocalAndSupabaseMetrics(snap, matchingMetrics);
    expect(okDiff?.hasDifferences).toBe(false);

    const driftedMetrics = {
      ...matchingMetrics,
      products: { ...matchingMetrics.products, count: 5 },
      sales: { ...matchingMetrics.sales, totalRevenue: 120 }
    } as unknown as SupabaseStoreMetrics;

    const diff = reconcileLocalAndSupabaseMetrics(snap, driftedMetrics);
    expect(diff?.hasDifferences).toBe(true);
    expect(diff?.diffs.length).toBe(2);
    expect(diff?.summaryAr).toContain('عدد المنتجات');
    expect(diff?.summaryAr).toContain('إجمالي المبيعات');
  });

  it('handles full-app modules (remote orders, image retry queue, shop ear, dues, branches, CPU, Zakat, staff)', () => {
    const snap: LocalStoreSnapshot = {
      ...buildFixtureSnapshot(),
      remoteOrders: [
        {
          id: 'ro-1',
          orderNumber: 'WEB-101',
          createdAt: new Date().toISOString(),
          customerName: 'سعاد',
          customerPhone: '0600000000',
          deliveryZoneId: 'z1',
          deliveryZoneName: 'وسط المدينة',
          deliveryFee: 10,
          items: [],
          itemsSubtotal: 90,
          grandTotal: 100,
          status: 'new',
          source: 'storefront'
        }
      ],
      imageRetryQueue: [
        {
          productId: 'p1',
          productName: 'حليب سنطرال 1L',
          reason: 'Upload preset not found',
          failedAt: Date.now(),
          attempts: 1
        }
      ],
      shopEarRequests: [
        {
          id: 'se-1',
          itemName: 'فرماج كيري',
          normalizedName: 'فرماج كيري',
          requestedAt: new Date().toISOString(),
          dateKey: '2026-12-25',
          inputSource: 'manual',
          status: 'pending'
        }
      ],
      dues: [{ id: 'd1', name: 'الكراء', amount: 1500, date: '2026-12-30', paid: false }],
      branches: [
        {
          id: 'b1',
          name: 'الفرع الرئيسي',
          nameEn: 'Main',
          code: 'MAIN-01',
          city: 'صفرو',
          address: '',
          phone: '',
          managerName: 'لحسن',
          isMain: true,
          status: 'active',
          createdAt: new Date().toISOString()
        }
      ],
      users: [
        {
          id: 'u1',
          name: 'أمين',
          role: 'cashier',
          pin: '9876',
          pinHash: 'secret_hash_value',
          active: true,
          createdAt: new Date().toISOString()
        }
      ],
      cpuRecords: [
        {
          id: '2026-Q4',
          year: 2026,
          quarter: 'Q4',
          turnover: 10000,
          calculatedTax: 60,
          monthlyAmo: 130,
          quarterlyAmo: 390,
          retirementEnabled: false,
          monthlyRetirement: 0,
          quarterlyRetirement: 0,
          totalDue: 450,
          status: 'unpaid',
          dueDate: '2027-01-31',
          retirementDaysCredited: 0
        }
      ],
      zakatSummary: {
        goldPricePerGram: 800,
        nisabGrams: 85,
        nisabValue: 68000,
        valuationBasis: 'cost',
        includeReceivables: true,
        inventoryCostValue: 80000,
        inventoryRetailValue: 100000,
        selectedInventoryValue: 80000,
        totalUnits: 100,
        receivablesTotal: 150,
        cashOnHand: 500,
        payableDebts: 0,
        grossZakatableAssets: 80650,
        zakatableBase: 80650,
        hasReachedNisab: true,
        excessOverNisab: 12650,
        remainingToNisab: 0,
        nisabProgressPct: 100,
        zakatRate: 0.025,
        zakatDue: 2016.25,
        monthlyReserve: 168,
        isZakatDueNow: false
      }
    };

    expect(answerQuestionOfflineFromAppData('شنو هي طلبات الموقع؟', snap).reply).toContain('WEB-101');
    expect(answerQuestionOfflineFromAppData('واش كاينين صور فشل رفعها؟', snap).reply).toContain('Upload preset not found');
    expect(answerQuestionOfflineFromAppData('شنو كيطلبو الزبائن فودن الحانوت؟', snap).reply).toContain('فرماج كيري');
    expect(answerQuestionOfflineFromAppData('شحال المستحقات الشهرية؟', snap).reply).toContain('1500 د.م');
    expect(answerQuestionOfflineFromAppData('شنو الفروع اللي عندي؟', snap).reply).toContain('الفرع الرئيسي');
    expect(answerQuestionOfflineFromAppData('شنو وضعية الضريبة CPU؟', snap).reply).toContain('450 د.م');
    expect(answerQuestionOfflineFromAppData('شحال الزكاة؟', snap).reply).toContain('2016.25 د.م');

    const staffRes = answerQuestionOfflineFromAppData('شكون الموظفين؟', snap);
    expect(staffRes.reply).toContain('أمين');
    expect(staffRes.reply).not.toContain('9876');
    expect(staffRes.reply).not.toContain('secret_hash_value');

    const report = answerQuestionOfflineFromAppData('عطيني تقرير شامل على التطبيق كامل', snap);
    expect(report.found).toBe(true);
    expect(report.topic).toBe('full_report');
    expect(report.reply).toContain('طلبات جديدة');

    const nav = answerQuestionOfflineFromAppData('افتح ليا الإعدادات', snap);
    expect(nav.topic).toBe('navigate');
    expect(nav.suggestedAction?.tab).toBe('settings');

    const aiCtx = JSON.stringify(buildFullAppContextForAi(snap));
    expect(aiCtx).toContain('remoteOrdersCount');
    expect(aiCtx).toContain('read_only_data_collection_no_execution');
    expect(aiCtx).not.toContain('9876');
    expect(aiCtx).not.toContain('secret_hash_value');
  });

  it('has full read-only data visibility (Facebook, transfers, shifts, creditTx) and strictly refuses execution commands', () => {
    const snap = buildFixtureSnapshot();
    snap.facebookPublishHistory = [
      {
        id: 'fb-1',
        productId: 'p-1',
        productName: 'حليب سنطرال 1L',
        postType: 'new_arrival',
        postTypeLabel: 'وصل جديد',
        publishedAt: '2026-12-25T18:00:00.000Z'
      }
    ];
    snap.branchTransfers = [
      {
        id: 'tr-1',
        transferNumber: 'TR-101',
        date: '2026-12-25T12:00:00.000Z',
        fromBranchId: 'b-1',
        fromBranchName: 'الرئيسي',
        toBranchId: 'b-2',
        toBranchName: 'الملحق',
        productId: 'p-1',
        productName: 'حليب سنطرال 1L',
        quantity: 12,
        unit: 'piece',
        status: 'completed',
        createdBy: 'أمين'
      }
    ];
    snap.shiftsHistory = [
      {
        id: 'sh-old',
        shiftNumber: 7,
        openedAt: '2026-12-24T08:00:00.000Z',
        cashierName: 'سعيد',
        startingCash: 200,
        expectedCash: 950,
        totalCashSales: 750,
        totalCardSales: 0,
        totalCreditSales: 0,
        cashTransactions: [],
        status: 'closed'
      }
    ];
    snap.creditTransactions = [
      {
        id: 'ct-1',
        customerId: 'c-1',
        customerName: 'محمد بنعلي',
        type: 'payment',
        amount: 50,
        previousBalance: 200,
        newBalance: 150,
        date: '2026-12-25T10:00:00.000Z',
        notes: 'أداء جزئي'
      }
    ];

    // Full read-only data visibility
    expect(answerQuestionOfflineFromAppData('شنو هي منشورات صفحة فيسبوك؟', snap).reply).toContain(
      'حليب سنطرال 1L'
    );
    expect(answerQuestionOfflineFromAppData('شنو تحويلات الفروع؟', snap).reply).toContain('TR-101');
    expect(answerQuestionOfflineFromAppData('شنو الشيفتات القديمة؟', snap).reply).toContain('سعيد');
    expect(answerQuestionOfflineFromAppData('شنو معاملات الكريدي؟', snap).reply).toContain('50 د.م');

    // Permissions summary
    const perm = answerQuestionOfflineFromAppData('شنو هي صلاحياتك؟', snap);
    expect(perm.topic).toBe('permissions_info');
    expect(perm.reply).toContain('القراءة');
    expect(perm.reply).toContain('التنفيذية');

    // Strict refusal of execution / mutation commands
    const del = answerQuestionOfflineFromAppData('احذف منتج حليب', snap);
    expect(del.topic).toBe('read_only_refusal');
    expect(del.reply).toContain('ما عنديش');

    expect(answerQuestionOfflineFromAppData('بدل الثمن ديال حليب', snap).topic).toBe('read_only_refusal');
    expect(answerQuestionOfflineFromAppData('انشر منتج في فيسبوك', snap).topic).toBe('read_only_refusal');
    expect(answerQuestionOfflineFromAppData('ادمج الأقسام المتكررة', snap).topic).toBe('read_only_refusal');
    expect(answerQuestionOfflineFromAppData('امسح الكل', snap).topic).toBe('read_only_refusal');
    expect(answerQuestionOfflineFromAppData('خلص الكريدي', snap).topic).toBe('read_only_refusal');
  });
});
