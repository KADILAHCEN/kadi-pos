import { beforeEach, describe, expect, it } from 'vitest';
import {
  Branch,
  Category,
  CpuQuarterRecord,
  CreditTransaction,
  Customer,
  Expense,
  Order,
  OrderItem,
  Product,
  Shift,
  ShopEarRequest,
  StoreSettings
} from '../../types';
import { getUpcomingCpuAlerts } from '../cpuTax';
import { calculateTradeZakatSummary } from '../zakat';
import {
  AgentEngineInput,
  generateAgentSuggestions
} from '../agentSuggestionsEngine';
import {
  AGENT_ROLLOUT_ORDER,
  AGENT_SUGGESTIONS_STORAGE_KEY,
  acceptPermanentRuleProposal,
  clearAllSnoozedAndDismissed,
  deleteLearnedRule,
  dismissSuggestion,
  getFeedbackQuestionForRollout,
  isRolloutTypeReadyForPromotion,
  isSuggestionHidden,
  loadAgentSuggestionsState,
  markAgentUndoExecuted,
  promoteRolloutTypeToReal,
  recordAgentUndoAction,
  recordExecutionOutcome,
  recordRejectionWithFeedback,
  restoreDismissedOrSnoozedSuggestion,
  revertRolloutTypeToTrial,
  saveAgentSuggestionsState,
  snoozeSuggestion
} from '../agentSuggestionsState';

const baseSettings = {
  storeName: 'متجر قادِي',
  currencySymbol: 'DH',
  language: 'ar',
  taxRate: 0,
  lowStockThreshold: 5,
  goldPricePerGram: 750,
  zakatValuationBasis: 'cost',
  zakatIncludeReceivables: true,
  zakatCashOnHand: 20000,
  zakatPayableDebts: 0,
  zakatHawlStartDate: '2025-01-01'
} as unknown as StoreSettings;

const baseShift: Shift = {
  id: 'shift-1',
  shiftNumber: 1,
  openedAt: '2026-12-25T08:00:00.000Z',
  cashierName: 'أحمد',
  startingCash: 500,
  cashTransactions: [],
  status: 'open'
};

function makeProduct(overrides: Partial<Product>): Product {
  return {
    id: 'p-1',
    name: 'حليب طازج',
    nameEn: 'Fresh Milk',
    sku: 'SKU-1',
    barcode: '6111000111222',
    categoryId: 'cat-1',
    categoryName: 'ألبان',
    price: 10,
    costPrice: 8,
    stock: 10,
    lowStockThreshold: 5,
    unitType: 'piece',
    image: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
    ...overrides
  };
}

function makeOrder(overrides: Partial<Order> & { items?: OrderItem[] }): Order {
  const items = overrides.items ?? [];
  const subtotal = overrides.subtotal ?? items.reduce((s, it) => s + it.total, 0);
  const costTotal = overrides.costTotal ?? items.reduce((s, it) => s + it.costPrice * it.quantity, 0);
  const grandTotal = overrides.grandTotal ?? subtotal;
  return {
    id: overrides.id ?? 'ord-1',
    orderNumber: overrides.orderNumber ?? 'INV-1',
    date: overrides.date ?? '2026-12-25T10:00:00.000Z',
    items,
    subtotal,
    discountTotal: 0,
    taxTotal: 0,
    grandTotal,
    costTotal,
    profitTotal: grandTotal - costTotal,
    paymentMethod: 'cash',
    cashierName: 'أحمد',
    status: 'completed',
    ...overrides
  };
}

function makeCustomer(overrides: Partial<Customer>): Customer {
  return {
    id: 'c-1',
    name: 'زبون',
    phone: '0611223344',
    points: 0,
    balance: 0,
    tier: 'Silver',
    totalSpent: 0,
    ordersCount: 0,
    createdAt: '2026-01-01T10:00:00.000Z',
    ...overrides
  };
}

function makeBaseInput(overrides: Partial<AgentEngineInput> = {}): AgentEngineInput {
  const now = overrides.now ?? new Date('2026-12-25T14:00:00.000Z');
  const products = overrides.products ?? [];
  const customers = overrides.customers ?? [];
  const settings = overrides.settings ?? baseSettings;
  const cpuRecords = overrides.cpuRecords ?? [];

  return {
    products,
    categories:
      overrides.categories ??
      ([{ id: 'cat-1', name: 'ألبان', nameEn: 'Dairy', color: '#10b981' }] as Category[]),
    orders: overrides.orders ?? [],
    customers,
    creditTransactions: overrides.creditTransactions ?? [],
    expenses: overrides.expenses ?? [],
    branches: overrides.branches ?? [],
    supplierInvoices: overrides.supplierInvoices ?? [],
    shopEarRequests: overrides.shopEarRequests ?? [],
    remoteOrders: overrides.remoteOrders ?? [],
    cpuRecords,
    cpuAlerts: overrides.cpuAlerts ?? getUpcomingCpuAlerts(cpuRecords, 7),
    zakatSummary:
      overrides.zakatSummary ?? calculateTradeZakatSummary(products, customers, settings, now),
    dues: overrides.dues ?? [],
    currentShift: overrides.currentShift ?? baseShift,
    settings,
    currencySymbol: 'DH',
    learnedRules: overrides.learnedRules,
    now
  };
}

describe('agentSuggestionsEngine & state', () => {
  beforeEach(() => {
    saveAgentSuggestionsState({ snoozed: {}, dismissed: {}, undoHistory: [] });
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(AGENT_SUGGESTIONS_STORAGE_KEY);
    }
  });

  it('detects duplicate products & missing barcode/image cleanup with explicit confirm flag', () => {
    const p1 = makeProduct({ id: 'p-1', name: 'شاي أخضر', barcode: '6111222333444', stock: 12, price: 15 });
    const p2 = makeProduct({ id: 'p-2', name: 'شاي اخضر', barcode: '6111222333444', stock: 4, price: 15 });
    const p3 = makeProduct({ id: 'p-3', name: 'سكر', barcode: '', image: '', stock: 20 });

    const list = generateAgentSuggestions(makeBaseInput({ products: [p1, p2, p3] }));
    const dup = list.find((s) => s.actionType === 'merge_duplicate_products');
    const missing = list.find((s) => s.actionType === 'fix_missing_product_data');

    expect(dup).toBeDefined();
    expect(dup?.requiresExplicitConfirm).toBe(true);
    expect(dup?.safetyCategory).toBe('merge');
    expect(dup?.payload.combinedStock).toBe(16);
    expect(dup?.whyMetrics.length).toBeGreaterThan(0);

    expect(missing).toBeDefined();
    expect(missing?.targetProductId).toBe('p-3');
  });

  it('generates supplier reorder, expiring clearance, and branch transfer suggestions', () => {
    const now = new Date('2026-12-25T14:00:00.000Z');
    const fastLow = makeProduct({ id: 'p-fast', name: 'عصير البرتقال', stock: 2, lowStockThreshold: 5, price: 12, costPrice: 9 });
    const expSoon = makeProduct({
      id: 'p-exp',
      name: 'ياغورت فاني',
      stock: 15,
      price: 5,
      costPrice: 3,
      expiryDate: '2026-12-30'
    });
    const branchTransferProd = makeProduct({
      id: 'p-tr',
      name: 'زيت المائدة',
      stock: 25,
      lowStockThreshold: 5,
      price: 20,
      costPrice: 17,
      branchStocks: { 'b-1': 22, 'b-2': 2 }
    });

    const orders: Order[] = Array.from({ length: 10 }, (_, idx) =>
      makeOrder({
        id: `ord-${idx}`,
        orderNumber: `INV-${idx}`,
        date: new Date(now.getTime() - idx * 86400000).toISOString(),
        items: [
          {
            productId: 'p-fast',
            productName: 'عصير البرتقال',
            quantity: 2,
            price: 12,
            costPrice: 9,
            total: 24,
            discount: 0
          }
        ]
      })
    );

    const branches: Branch[] = [
      { id: 'b-1', name: 'المركز', nameEn: 'Main', code: 'M-1', city: 'Sefrou', address: '', phone: '', managerName: 'أحمد', isMain: true, status: 'active', createdAt: '2026-01-01' },
      { id: 'b-2', name: 'الفرع 2', nameEn: 'B2', code: 'B-2', city: 'Sefrou', address: '', phone: '', managerName: 'علي', isMain: false, status: 'active', createdAt: '2026-01-01' }
    ];

    const list = generateAgentSuggestions(
      makeBaseInput({ products: [fastLow, expSoon, branchTransferProd], orders, branches, now })
    );

    expect(list.some((s) => s.actionType === 'create_supplier_reorder' && s.targetProductId === 'p-fast')).toBe(true);
    expect(list.some((s) => s.actionType === 'apply_clearance_discount' && s.targetProductId === 'p-exp')).toBe(true);
    expect(list.some((s) => s.actionType === 'transfer_branch_stock' && s.targetProductId === 'p-tr')).toBe(true);
  });

  it('detects selling at net loss after operating expenses & fast thin-margin price lift', () => {
    const now = new Date('2026-12-25T14:00:00.000Z');
    // Overhead: 400 / 2000 = 20%
    const overheadLossProd = makeProduct({
      id: 'p-loss',
      name: 'قهوة سريعة',
      price: 10,
      costPrice: 9, // raw +1, but after 20% overhead (-2 DH) -> -1 DH net loss!
      stock: 15
    });
    const thinFastProd = makeProduct({
      id: 'p-thin',
      name: 'ماء معدني',
      price: 10,
      costPrice: 9.2, // 8% margin, fast mover
      stock: 30
    });

    const orders: Order[] = Array.from({ length: 10 }, (_, idx) =>
      makeOrder({
        id: `o-${idx}`,
        orderNumber: `O-${idx}`,
        date: new Date(now.getTime() - idx * 86400000).toISOString(),
        subtotal: 200,
        grandTotal: 200,
        items: [
          {
            productId: 'p-thin',
            productName: 'ماء معدني',
            quantity: 2,
            price: 10,
            costPrice: 9.2,
            total: 20,
            discount: 0
          }
        ]
      })
    );

    const expenses: Expense[] = [
      { id: 'e-1', name: 'كراء', amount: 400, category: 'rent', date: '2026-12-10', createdAt: '2026-12-10T10:00:00Z' }
    ];

    const list = generateAgentSuggestions(
      makeBaseInput({ products: [overheadLossProd, thinFastProd], orders, expenses, now })
    );

    const lossAlert = list.find((s) => s.actionType === 'fix_overhead_loss_price' && s.targetProductId === 'p-loss');
    expect(lossAlert).toBeDefined();
    expect(lossAlert?.safetyCategory).toBe('price');
    expect(Number(lossAlert?.payload.suggestedPrice)).toBeGreaterThan(10);
  });

  it('detects overdue customer debt WhatsApp, churned customer win-back, website & ShopEar demand', () => {
    const now = new Date('2026-12-25T14:00:00.000Z');
    const cDebt = makeCustomer({ id: 'c-1', name: 'محمد', phone: '0611223344', points: 10, balance: 350 });
    const cWinback = makeCustomer({ id: 'c-2', name: 'يوسف', phone: '0622334455', points: 30, balance: 0, ordersCount: 2, totalSpent: 220, lastVisit: '2026-11-01T10:00:00Z' });

    const creditTx: CreditTransaction[] = [
      {
        id: 'tx-1',
        customerId: 'c-1',
        customerName: 'محمد',
        date: '2026-11-20T10:00:00Z',
        type: 'debt',
        amount: 350,
        previousBalance: 0,
        newBalance: 350,
        notes: 'سلفة'
      }
    ];

    const orders: Order[] = [
      makeOrder({
        id: 'ow-1',
        orderNumber: 'W1',
        date: '2026-10-01T10:00:00Z',
        customerId: 'c-2',
        items: []
      }),
      makeOrder({
        id: 'ow-2',
        orderNumber: 'W2',
        date: '2026-11-01T10:00:00Z',
        subtotal: 120,
        grandTotal: 120,
        customerId: 'c-2',
        items: []
      }),
      makeOrder({
        id: 'ow-3',
        orderNumber: 'W3',
        date: '2026-12-20T10:00:00Z',
        items: [
          {
            productId: 'p-pub-hot',
            productName: 'تمر',
            quantity: 6,
            price: 30,
            costPrice: 22,
            total: 180,
            discount: 0
          }
        ]
      })
    ];

    const pubOos = makeProduct({ id: 'p-oos', name: 'عسل حر', published: true, is_published: true, stock: 0, publishSlot: 12 });
    const hotUnpub = makeProduct({ id: 'p-pub-hot', name: 'تمر', published: false, is_published: false, stock: 12, soldCount: 10 });
    const earReq: ShopEarRequest = {
      id: 'ear-1',
      itemName: 'صلصة حارة',
      normalizedName: 'صلصه حاره',
      status: 'pending',
      requestedAt: '2026-12-24T12:00:00Z',
      dateKey: '2026-12-24',
      inputSource: 'manual',
      estimatedUnitPrice: 18
    };

    const list = generateAgentSuggestions(
      makeBaseInput({
        products: [pubOos, hotUnpub],
        customers: [cDebt, cWinback],
        creditTransactions: creditTx,
        orders,
        shopEarRequests: [earReq],
        now
      })
    );

    expect(list.some((s) => s.actionType === 'send_credit_whatsapp' && s.targetCustomerId === 'c-1')).toBe(true);
    expect(list.some((s) => s.actionType === 'send_winback_whatsapp' && s.targetCustomerId === 'c-2')).toBe(true);
    expect(list.some((s) => s.actionType === 'unpublish_product_web' && s.targetProductId === 'p-oos')).toBe(true);
    expect(list.some((s) => s.actionType === 'publish_product_web' && s.targetProductId === 'p-pub-hot')).toBe(true);
    expect(list.some((s) => s.actionType === 'fulfill_shop_ear_demand')).toBe(true);
  });

  it('detects seasonal pre-stocking, CPU taxes, monthly dues, and Zakat', () => {
    const now = new Date('2026-12-25T14:00:00.000Z');
    const seasonalProd = makeProduct({ id: 'p-seas', name: 'تمر رمضان', stock: 3, price: 45, costPrice: 35 });
    const orders: Order[] = [
      makeOrder({
        id: 'ly-1',
        orderNumber: 'LY-1',
        date: '2026-01-05T18:00:00Z',
        items: [
          {
            productId: 'p-seas',
            productName: 'تمر رمضان',
            quantity: 10,
            price: 45,
            costPrice: 35,
            total: 450,
            discount: 0
          }
        ]
      })
    ];

    const cpuRec: CpuQuarterRecord = {
      id: '2026-Q4',
      year: 2026,
      quarter: 'Q4',
      turnover: 40000,
      calculatedTax: 240,
      monthlyAmo: 100,
      quarterlyAmo: 300,
      retirementEnabled: true,
      monthlyRetirement: 157,
      quarterlyRetirement: 471,
      totalDue: 1011,
      status: 'unpaid',
      dueDate: '2026-12-28',
      retirementDaysCredited: 0
    };

    const bigStockForZakat = makeProduct({ id: 'p-zk', name: 'بضاعة', stock: 100, costPrice: 1000, price: 1200 });

    const list = generateAgentSuggestions(
      makeBaseInput({
        products: [seasonalProd, bigStockForZakat],
        orders,
        cpuRecords: [cpuRec],
        cpuAlerts: [
          {
            recordId: '2026-Q4',
            year: 2026,
            quarter: 'Q4',
            dueDate: '2026-12-28',
            daysLeft: 3,
            totalDue: 1011,
            isOverdue: false
          }
        ],
        dues: [{ id: 'd-1', name: 'الكهرباء', amount: 320, date: '2026-12-24', paid: false }],
        now
      })
    );

    expect(list.some((s) => s.actionType === 'seasonal_prestock_plan' && s.targetProductId === 'p-seas')).toBe(true);
    expect(list.some((s) => s.actionType === 'pay_cpu_quarter')).toBe(true);
    expect(list.some((s) => s.actionType === 'pay_monthly_due')).toBe(true);
    expect(list.some((s) => s.actionType === 'record_zakat_reserve')).toBe(true);
  });

  it('persists snooze, dismiss, restore, and undo records cleanly', () => {
    const t0 = 1_700_000_000_000;
    snoozeSuggestion('s-1', '24h', t0);
    dismissSuggestion('s-2', undefined, t0);

    const st1 = loadAgentSuggestionsState();
    expect(isSuggestionHidden('s-1', st1, t0 + 1000)).toBe(true);
    expect(isSuggestionHidden('s-1', st1, t0 + 25 * 3600000)).toBe(false);
    expect(isSuggestionHidden('s-2', st1, t0 + 999999999)).toBe(true);

    restoreDismissedOrSnoozedSuggestion('s-2');
    expect(isSuggestionHidden('s-2', loadAgentSuggestionsState(), t0)).toBe(false);

    clearAllSnoozedAndDismissed();
    expect(isSuggestionHidden('s-1', loadAgentSuggestionsState(), t0 + 1000)).toBe(false);

    recordAgentUndoAction({
      undoId: 'u-1',
      suggestionId: 's-1',
      title: 'تعديل ثمن',
      kind: 'update_product',
      executedAt: t0,
      summaryAfter: 'تم تعديل الثمن',
      payload: { productId: 'p-1', before: { price: 10 } }
    });
    expect(loadAgentSuggestionsState().undoHistory.length).toBe(1);
    markAgentUndoExecuted('u-1', t0 + 5000);
    expect(loadAgentSuggestionsState().undoHistory[0].undoneAt).toBe(t0 + 5000);
  });

  it('learns rules from fixed rejection reasons, defers temporarily on "ماشي دابا", and unblocks when deleted', () => {
    const t0 = 1_700_000_000_000;
    const p1 = makeProduct({ id: 'p-1', name: 'شاي أخضر', barcode: '6111222333444', stock: 12, price: 15 });
    const p2 = makeProduct({ id: 'p-2', name: 'شاي اخضر', barcode: '6111222333444', stock: 4, price: 15 });

    const mergeSpec = getFeedbackQuestionForRollout('merge', 'reject');
    expect(mergeSpec.options.map((o) => o.label)).toEqual(
      expect.arrayContaining(['ماشي مكررين', 'الثمن غلط', 'ماشي دابا', 'ما كنبيعهاش', 'سبب آخر'])
    );

    const list1 = generateAgentSuggestions(makeBaseInput({ products: [p1, p2] }));
    const dup = list1.find((s) => s.actionType === 'merge_duplicate_products');
    expect(dup).toBeDefined();

    // 1. Deferring ("ماشي دابا") snoozes temporarily without saving a rule or incrementing rejectedCount
    const deferRes = recordRejectionWithFeedback({
      suggestionId: dup!.id,
      actionType: dup!.actionType,
      payload: dup!.payload,
      targetLabel: dup!.whatTitle,
      reasonKey: 'not_now',
      reasonLabel: 'ماشي دابا',
      isDeferral: true,
      deferralDuration: '24h',
      now: t0
    });
    expect(deferRes.deferred).toBe(true);
    expect(deferRes.state.learnedRules).toHaveLength(0);
    expect(deferRes.state.rolloutTypes?.merge.rejectedCount).toBe(0);
    expect(isSuggestionHidden(dup!.id, deferRes.state, t0 + 1000)).toBe(true);
    expect(isSuggestionHidden(dup!.id, deferRes.state, t0 + 25 * 3600000)).toBe(false);

    // 2. Fixed reason ("ماشي مكررين") saves learned rule & blocks suggestion from generating
    const fixedRes = recordRejectionWithFeedback({
      suggestionId: dup!.id,
      actionType: dup!.actionType,
      payload: dup!.payload,
      targetLabel: dup!.whatTitle,
      reasonKey: 'not_duplicates',
      reasonLabel: 'ماشي مكررين',
      now: t0 + 1000
    });
    expect(fixedRes.deferred).toBe(false);
    expect(fixedRes.addedRule).toBeDefined();
    expect(fixedRes.state.rolloutTypes?.merge.rejectedCount).toBe(1);

    const listBlocked = generateAgentSuggestions(
      makeBaseInput({ products: [p1, p2], learnedRules: fixedRes.state.learnedRules })
    );
    expect(listBlocked.some((s) => s.id === dup!.id)).toBe(false);

    // 3. Deleting the learned rule unblocks the suggestion immediately
    const afterDelete = deleteLearnedRule(fixedRes.addedRule!.ruleId);
    expect(afterDelete.learnedRules).toHaveLength(0);
    expect(isSuggestionHidden(dup!.id, afterDelete, t0 + 2000)).toBe(false);
    const listRestored = generateAgentSuggestions(
      makeBaseInput({ products: [p1, p2], learnedRules: afterDelete.learnedRules })
    );
    expect(listRestored.some((s) => s.id === dup!.id)).toBe(true);
  });

  it('proposes a permanent rule after repeated corrections and applies accepted preference to future suggestions', () => {
    const t0 = 1_700_000_000_000;
    const now = new Date('2026-12-25T14:00:00.000Z');

    // First lower-price correction
    const out1 = recordExecutionOutcome({
      actionType: 'adjust_product_price',
      wasCorrected: true,
      correctionPatternKey: 'pricing:adjust_product_price:price_lower',
      correctionSummaryAr: 'تعديل الثمن المقترح إلى قيمة أقل',
      correctionDirection: 'lower',
      correctionFactor: 0.9,
      now: t0
    });
    expect(out1.triggeredProposal).toBeUndefined();

    // Second lower-price correction triggers permanent rule proposal
    const out2 = recordExecutionOutcome({
      actionType: 'adjust_product_price',
      wasCorrected: true,
      correctionPatternKey: 'pricing:adjust_product_price:price_lower',
      correctionSummaryAr: 'تعديل الثمن المقترح إلى قيمة أقل',
      correctionDirection: 'lower',
      correctionFactor: 0.9,
      now: t0 + 1000
    });
    expect(out2.triggeredProposal).toBeDefined();
    expect(out2.state.pendingRuleProposals?.length).toBe(1);

    const acceptedState = acceptPermanentRuleProposal(out2.triggeredProposal!.proposalId, t0 + 2000);
    expect(acceptedState.pendingRuleProposals).toHaveLength(0);
    expect(acceptedState.learnedRules?.some((r) => r.kind === 'preference_rule')).toBe(true);

    // Apply learned preference to fast thin-margin product
    const thinFastProd = makeProduct({
      id: 'p-thin',
      name: 'ماء معدني',
      price: 20,
      costPrice: 18.2,
      stock: 30
    });
    const orders: Order[] = Array.from({ length: 10 }, (_, idx) =>
      makeOrder({
        id: `o-${idx}`,
        orderNumber: `O-${idx}`,
        date: new Date(now.getTime() - idx * 86400000).toISOString(),
        items: [
          {
            productId: 'p-thin',
            productName: 'ماء معدني',
            quantity: 3,
            price: 20,
            costPrice: 18.2,
            total: 60,
            discount: 0
          }
        ]
      })
    );

    const baseSuggestions = generateAgentSuggestions(
      makeBaseInput({ products: [thinFastProd], orders, now })
    );
    const learnedSuggestions = generateAgentSuggestions(
      makeBaseInput({
        products: [thinFastProd],
        orders,
        now,
        learnedRules: acceptedState.learnedRules
      })
    );

    const basePriceSug = baseSuggestions.find((s) => s.id === 'price-up:p-thin');
    const learnedPriceSug = learnedSuggestions.find((s) => s.id === 'price-up:p-thin');
    expect(basePriceSug).toBeDefined();
    expect(learnedPriceSug).toBeDefined();
    expect(Number(learnedPriceSug!.payload.suggestedPrice)).toBeLessThanOrEqual(
      Number(basePriceSug!.payload.suggestedPrice)
    );
  });

  it('tracks gradual trial-to-real rollout independently per type and allows promotion and reverting at any time', () => {
    const t0 = 1_700_000_000_000;
    const initial = loadAgentSuggestionsState();
    expect(AGENT_ROLLOUT_ORDER).toEqual([
      'merge',
      'pricing',
      'purchase',
      'publish',
      'credit',
      'zakat',
      'taxes'
    ]);
    AGENT_ROLLOUT_ORDER.forEach((t) => {
      expect(initial.rolloutTypes?.[t].mode).toBe('trial');
    });

    // Execute 3 successful merges in trial mode
    for (let i = 0; i < 3; i++) {
      recordExecutionOutcome({
        actionType: 'merge_duplicate_products',
        wasCorrected: false,
        now: t0 + i * 1000
      });
    }

    const after3 = loadAgentSuggestionsState();
    expect(after3.rolloutTypes?.merge.succeededCount).toBe(3);
    expect(after3.rolloutTypes?.pricing.succeededCount).toBe(0);
    expect(isRolloutTypeReadyForPromotion(after3.rolloutTypes!.merge)).toBe(true);
    expect(isRolloutTypeReadyForPromotion(after3.rolloutTypes!.pricing)).toBe(false);

    // User decides to promote merge to real
    const promoted = promoteRolloutTypeToReal('merge', t0 + 5000);
    expect(promoted.rolloutTypes?.merge.mode).toBe('real');
    expect(promoted.rolloutTypes?.pricing.mode).toBe('trial');

    // User can revert merge back to trial at any time
    const reverted = revertRolloutTypeToTrial('merge', t0 + 6000);
    expect(reverted.rolloutTypes?.merge.mode).toBe('trial');
  });
});
