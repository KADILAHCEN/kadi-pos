import type {
  ActivityLogItem,
  AppUser,
  Branch,
  BranchTransfer,
  Category,
  CpuQuarterRecord,
  CreditTransaction,
  Customer,
  EmergencyOpeningSession,
  Expense,
  Order,
  Product,
  RemoteOrder,
  Shift,
  ShopEarRequest,
  StockMovement,
  StoreSettings,
  Supplier,
  SupplierInvoice
} from '../types';
import { computeStoreIntelligenceReport } from './storeIntelligenceEngine';
import type { SupabaseStoreMetrics } from './supabaseAssistantData';
import { findDuplicateCategoryGroups } from './categoryDuplicateUtils';
import type { DueItem } from './duesLedger';
import type { CpuPaymentAlert } from './cpuTax';
import type { ZakatSummary } from './zakat';
import type { ImageRetryQueueItem } from './imageRetryQueue';
import {
  DEFAULT_FACEBOOK_PAGE_NAME,
  getEffectiveFacebookPageUrl,
  type FacebookPublishRecord
} from './facebookPublishUtils';
import { getEarliestExpiryFromBatches } from './fefoBatches';
import {
  computeProductNameSimilarity,
  extractSearchQueryKeywords,
  findSimilarProductsLocal,
  formatLocalSearchProductsReply,
  formatSimilarProductsReply,
  parseOfflineProductQuery,
  parseSimilarityQuestion,
  searchProductsLocal,
  type LocalSearchProductsResult,
  type LocalToolReceipt
} from './localSearchTools';

export interface AssistantSuggestedAction {
  label: string;
  tab: string;
}

export interface LocalStoreSnapshot {
  products: Product[];
  categories: Category[];
  orders: Order[];
  customers: Customer[];
  creditTransactions: CreditTransaction[];
  expenses: Expense[];
  supplierInvoices: SupplierInvoice[];
  suppliers?: Supplier[];
  currentShift?: Shift | null;
  shiftsHistory?: Shift[];
  currencySymbol?: string;
  branches?: Branch[];
  branchTransfers?: BranchTransfer[];
  remoteOrders?: RemoteOrder[];
  publishedWebProductIds?: string[];
  facebookPublishHistory?: FacebookPublishRecord[];
  shopEarRequests?: ShopEarRequest[];
  cpuRecords?: CpuQuarterRecord[];
  cpuAlerts?: CpuPaymentAlert[];
  zakatSummary?: ZakatSummary | null;
  dues?: DueItem[];
  stockMovements?: StockMovement[];
  activityLogs?: ActivityLogItem[];
  emergencySessions?: EmergencyOpeningSession[];
  users?: AppUser[];
  settings?: Partial<StoreSettings> | null;
  imageRetryQueue?: ImageRetryQueueItem[];
}

export interface AssistantReconciliationDiff {
  hasDifferences: boolean;
  diffs: Array<{
    field: string;
    labelAr: string;
    localValue: number;
    supabaseValue: number;
    difference: number;
  }>;
  summaryAr: string;
  reconciledAt: string;
}

function normalizeQuery(text: string): string {
  return String(text || '')
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[ًٌٍَُِّْـ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripAlPrefix(text: string): string {
  return text.replace(/(?:^|\s)ال/g, ' ').replace(/\s+/g, ' ').trim();
}

function isTodayIso(dateStr?: string): boolean {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return false;
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

function fmt(n: number, sym: string): string {
  const safe = Number.isFinite(n) ? n : 0;
  return `${safe.toFixed(2).replace(/\.00$/, '')} ${sym}`;
}

export function computeLocalStoreTotals(snapshot: LocalStoreSnapshot) {
  const activeProducts = (snapshot.products || []).filter((p) => !p.deleted);
  const completedOrders = (snapshot.orders || []).filter((o) => o.status === 'completed');
  const todayOrders = completedOrders.filter((o) => isTodayIso(o.date));

  const totalRevenue = completedOrders.reduce((s, o) => s + (o.grandTotal || 0), 0);
  const totalProfit = completedOrders.reduce(
    (s, o) => s + (o.profitTotal != null ? o.profitTotal : (o.grandTotal || 0) - (o.costTotal || 0)),
    0
  );
  const todayRevenue = todayOrders.reduce((s, o) => s + (o.grandTotal || 0), 0);
  const todayProfit = todayOrders.reduce(
    (s, o) => s + (o.profitTotal != null ? o.profitTotal : (o.grandTotal || 0) - (o.costTotal || 0)),
    0
  );
  const totalCostValuation = activeProducts.reduce(
    (s, p) => s + Math.max(0, Number(p.stock || 0)) * Math.max(0, Number(p.costPrice || 0)),
    0
  );
  const totalCredit = (snapshot.customers || []).reduce(
    (s, c) => s + Math.max(0, Number(c.balance || 0)),
    0
  );
  const totalExpenses = (snapshot.expenses || []).reduce(
    (s, e) => s + Math.max(0, Number(e.amount || 0)),
    0
  );
  const totalSupplierInvoices = (snapshot.supplierInvoices || []).reduce(
    (s, inv) => s + Math.max(0, Number(inv.totalAmount || 0)),
    0
  );

  return {
    productsCount: activeProducts.length,
    outOfStockCount: activeProducts.filter((p) => (p.stock || 0) <= 0).length,
    lowStockCount: activeProducts.filter(
      (p) => (p.stock || 0) > 0 && (p.stock || 0) <= (p.lowStockThreshold || 5)
    ).length,
    totalCostValuation,
    ordersCount: completedOrders.length,
    todayOrdersCount: todayOrders.length,
    totalRevenue,
    totalProfit,
    todayRevenue,
    todayProfit,
    customersCount: (snapshot.customers || []).length,
    totalCredit,
    totalExpenses,
    totalSupplierInvoices
  };
}

export function reconcileLocalAndSupabaseMetrics(
  snapshot: LocalStoreSnapshot,
  metrics: SupabaseStoreMetrics | null
): AssistantReconciliationDiff | null {
  if (!metrics || metrics.isOffline || metrics.error) return null;
  const local = computeLocalStoreTotals(snapshot);
  const diffs: AssistantReconciliationDiff['diffs'] = [];

  const check = (field: string, labelAr: string, localVal: number, sbVal: number, tol = 0.01) => {
    const diff = Number((sbVal - localVal).toFixed(2));
    if (Math.abs(diff) > tol) {
      diffs.push({
        field,
        labelAr,
        localValue: Number(localVal.toFixed(2)),
        supabaseValue: Number(sbVal.toFixed(2)),
        difference: diff
      });
    }
  };

  check('products', 'عدد المنتجات', local.productsCount, metrics.products.count, 0);
  check('sales_revenue', 'إجمالي المبيعات', local.totalRevenue, metrics.sales.totalRevenue, 0.5);
  check('customers', 'عدد الزبائن', local.customersCount, metrics.customers.count, 0);
  check('credit_total', 'مجموع الكريدي', local.totalCredit, metrics.customers.totalBalance, 0.5);

  const hasDifferences = diffs.length > 0;
  const summaryAr = hasDifferences
    ? `تمت المزامنة مع Supabase وتحديث ${diffs.length} اختلافات: ` +
      diffs
        .map(
          (d) =>
            `${d.labelAr} (محلي: ${d.localValue} ← Supabase: ${d.supabaseValue})`
        )
        .join(' · ')
    : 'المعطيات المحلية متطابقة 100% مع Supabase.';

  return {
    hasDifferences,
    diffs,
    summaryAr,
    reconciledAt: new Date().toISOString()
  };
}

function getExpiryBuckets(products: Product[]) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expired: Array<{ product: Product; date: string; days: number }> = [];
  const soon: Array<{ product: Product; date: string; days: number }> = [];

  for (const p of products) {
    if (!p || p.deleted) continue;
    const raw = getEarliestExpiryFromBatches(p.batches) || p.expiryDate || p.expiry_date;
    if (!raw) continue;
    const dt = new Date(raw.slice(0, 10) + 'T00:00:00');
    if (Number.isNaN(dt.getTime())) continue;
    const days = Math.ceil((dt.getTime() - today.getTime()) / 86400000);
    if (days < 0) expired.push({ product: p, date: raw.slice(0, 10), days });
    else if (days <= 30) soon.push({ product: p, date: raw.slice(0, 10), days });
  }
  expired.sort((a, b) => a.days - b.days);
  soon.sort((a, b) => a.days - b.days);
  return { expired, soon };
}

/**
 * Safe, compact full-app snapshot sent to online Gemini chat.
 * NEVER includes PINs, pinHash, passwords, or private API keys.
 */
export function buildFullAppContextForAi(snapshot: LocalStoreSnapshot): Record<string, unknown> {
  const activeProducts = (snapshot.products || []).filter((p) => !p.deleted);
  const totals = computeLocalStoreTotals(snapshot);
  const dupCategories = findDuplicateCategoryGroups(snapshot.categories || [], activeProducts);
  const expiry = getExpiryBuckets(activeProducts);
  const remoteOrders = snapshot.remoteOrders || [];
  const dues = snapshot.dues || [];
  const unpaidDues = dues.filter((d) => !d.paid);
  const cpuRecords = snapshot.cpuRecords || [];
  const unpaidCpu = cpuRecords.filter((r) => r.status === 'unpaid');
  const shopEar = snapshot.shopEarRequests || [];
  const pendingShopEar = shopEar.filter((r) => r.status === 'pending');
  const retryQueue = snapshot.imageRetryQueue || [];
  const publishedSet = new Set(snapshot.publishedWebProductIds || []);
  const publishedCount = activeProducts.filter(
    (p) => p.published === true || p.is_published === true || publishedSet.has(p.id)
  ).length;

  const fbHistory = snapshot.facebookPublishHistory || [];
  const fbProductIds = new Set(fbHistory.map((r) => r.productId));
  const deletedProductsCount = (snapshot.products || []).filter((p) => p.deleted).length;
  const refundedOrders = (snapshot.orders || []).filter((o) => o.status === 'refunded');
  const partiallyRefundedOrders = (snapshot.orders || []).filter((o) => o.status === 'partially_refunded');
  const shiftsHistory = snapshot.shiftsHistory || [];
  const branchTransfers = snapshot.branchTransfers || [];
  const creditTx = snapshot.creditTransactions || [];

  return {
    source: 'full_kadi_pos_app',
    permissions: 'read_only_data_collection_no_execution',
    currency: snapshot.currencySymbol || 'د.م',
    store: {
      name: snapshot.settings?.storeName || '',
      taxRate: snapshot.settings?.taxRate ?? null,
      whatsappBusinessPhone: snapshot.settings?.whatsappBusinessPhone || null,
      facebookPageName: DEFAULT_FACEBOOK_PAGE_NAME,
      facebookPageUrl: getEffectiveFacebookPageUrl(snapshot.settings?.facebookPageUrl),
      cloudinaryCloudName: snapshot.settings?.cloudinaryCloudName || null,
      cloudinaryUploadPreset: snapshot.settings?.cloudinaryUploadPreset || null
    },
    inventory: {
      productsCount: totals.productsCount,
      deletedProductsCount,
      outOfStockCount: totals.outOfStockCount,
      lowStockCount: totals.lowStockCount,
      outOfStockSamples: activeProducts.filter((p) => (p.stock || 0) <= 0).slice(0, 8).map((p) => p.name),
      lowStockSamples: activeProducts
        .filter((p) => (p.stock || 0) > 0 && (p.stock || 0) <= (p.lowStockThreshold || 5))
        .slice(0, 8)
        .map((p) => ({ name: p.name, stock: p.stock })),
      totalCostValuation: Number(totals.totalCostValuation.toFixed(2)),
      expiredCount: expiry.expired.length,
      expiringWithin30dCount: expiry.soon.length,
      categoriesCount: (snapshot.categories || []).filter((c) => c.id !== 'cat-all').length,
      duplicateCategoryGroups: dupCategories.map((g) => ({
        reason: g.reasonLabelAr,
        members: g.members.map((m) => ({ name: m.category.name, count: m.productCount }))
      }))
    },
    sales: {
      ordersCount: totals.ordersCount,
      refundedOrdersCount: refundedOrders.length,
      partiallyRefundedOrdersCount: partiallyRefundedOrders.length,
      totalRevenue: Number(totals.totalRevenue.toFixed(2)),
      totalProfit: Number(totals.totalProfit.toFixed(2)),
      todayOrdersCount: totals.todayOrdersCount,
      todayRevenue: Number(totals.todayRevenue.toFixed(2)),
      todayProfit: Number(totals.todayProfit.toFixed(2))
    },
    customersAndCredit: {
      customersCount: totals.customersCount,
      totalCredit: Number(totals.totalCredit.toFixed(2)),
      creditTransactionsCount: creditTx.length,
      recentCreditTransactions: creditTx.slice(0, 5).map((t) => ({
        customerId: t.customerId,
        type: t.type,
        amount: t.amount,
        date: t.date
      })),
      topDebtors: [...(snapshot.customers || [])]
        .filter((c) => (c.balance || 0) > 0)
        .sort((a, b) => (b.balance || 0) - (a.balance || 0))
        .slice(0, 5)
        .map((c) => ({ name: c.name, balance: c.balance }))
    },
    expensesAndSuppliers: {
      expensesCount: (snapshot.expenses || []).length,
      totalExpenses: Number(totals.totalExpenses.toFixed(2)),
      suppliersCount: (snapshot.suppliers || []).length,
      supplierInvoicesCount: (snapshot.supplierInvoices || []).length,
      totalSupplierInvoices: Number(totals.totalSupplierInvoices.toFixed(2)),
      unpaidDuesCount: unpaidDues.length,
      unpaidDuesTotal: Number(unpaidDues.reduce((s, d) => s + (d.amount || 0), 0).toFixed(2))
    },
    onlineAndPublishing: {
      publishedProductsCount: publishedCount,
      facebookPublishedProductsCount: fbProductIds.size,
      facebookPublishedRecordsCount: fbHistory.length,
      facebookPageName: DEFAULT_FACEBOOK_PAGE_NAME,
      recentFacebookPublished: fbHistory.slice(0, 5).map((r) => ({
        productName: r.productName,
        postType: r.postTypeLabel,
        publishedAt: r.publishedAt
      })),
      imageRetryQueueCount: retryQueue.length,
      imageRetrySamples: retryQueue.slice(0, 5).map((r) => ({ name: r.productName, reason: r.reason })),
      remoteOrdersCount: remoteOrders.length,
      newRemoteOrdersCount: remoteOrders.filter((o) => o.status === 'new').length,
      onTheWayRemoteOrdersCount: remoteOrders.filter((o) => o.status === 'on_the_way').length
    },
    shopEar: {
      totalRequests: shopEar.length,
      pendingCount: pendingShopEar.length,
      topPendingItems: pendingShopEar.slice(0, 6).map((r) => r.itemName)
    },
    taxesAndZakat: {
      unpaidCpuCount: unpaidCpu.length,
      unpaidCpuTotal: Number(unpaidCpu.reduce((s, r) => s + (r.totalDue || 0), 0).toFixed(2)),
      cpuAlertsCount: (snapshot.cpuAlerts || []).length,
      zakatDueNow: snapshot.zakatSummary?.isZakatDueNow ?? false,
      zakatDueAmount: Number((snapshot.zakatSummary?.zakatDue || 0).toFixed(2)),
      hasReachedNisab: snapshot.zakatSummary?.hasReachedNisab ?? false
    },
    branches: (snapshot.branches || []).map((b) => ({ name: b.name, status: b.status, isMain: b.isMain })),
    branchTransfersCount: branchTransfers.length,
    shift: snapshot.currentShift
      ? {
          shiftNumber: snapshot.currentShift.shiftNumber,
          status: snapshot.currentShift.status,
          cashierName: snapshot.currentShift.cashierName,
          expectedCash: snapshot.currentShift.expectedCash || 0,
          totalCashSales: snapshot.currentShift.totalCashSales || 0
        }
      : null,
    shiftsHistoryCount: shiftsHistory.length,
    staff: (snapshot.users || []).map((u) => ({ name: u.name, role: u.role, active: u.active })),
    emergencySessionsOpen: (snapshot.emergencySessions || []).filter((s) => s.status === 'open').length,
    recentActivityTitles: (snapshot.activityLogs || []).slice(0, 6).map((a) => a.title)
  };
}

function detectExecutionCommand(q: string): AssistantSuggestedAction | null {
  // Never treat pure data/read questions or navigation commands as mutation requests
  if (/^(شنو|واش|شحال|شكون|علاش|فين|كيف|متي|امتي|عطيني|اعطيني|وريني|خبرني|قولي|قارن|حسب|ملخص|تقرير|هل|كم|افتح|ديني|دخلني|سير ل|روح ل|مشيني)/.test(q)) {
    return null;
  }

  const execPatterns: Array<{ pattern: RegExp; action: AssistantSuggestedAction }> = [
    {
      pattern: /(?:^|\s)(احذف|امسح|حيد|فسخ|مسح|supprime|efface|delete)\s+.*(منتج|سلعه|زبون|فاتوره|قسم|صنف|مصروف|موظف|فرع|حساب|كلشي|كل شيء|بيانات|معطيات)/,
      action: { label: 'افتح المخزون للتعديل يدوياً', tab: 'inventory' }
    },
    {
      pattern: /(?:^|\s)(بدل|عدل|غير|غيرلي|modifie|change)\s+.*(ثمن|سعر|ستوك|مخزون|اسم|كريدي|اعدادات|باركود|كميه|نسبه)/,
      action: { label: 'افتح المخزون للتعديل يدوياً', tab: 'inventory' }
    },
    {
      pattern: /(?:^|\s)(زيد|ضيف|دخل|سجل|اضف|ajoute|cree)\s+(منتج|منتوج|سلعه|بيع|بيعه|مصروف|زبون|كريدي|فاتوره|فرع|موظف|قسم|صنف|كميه)/,
      action: { label: 'افتح المخزون لإضافة يدوياً', tab: 'inventory' }
    },
    {
      pattern: /(?:^|\s)(انشر|خبي|اخفي|publie|unpublish)\s+.*(منتج|منتوج|سلعه|موقع|صفحه|فيسبوك)/,
      action: { label: 'افتح المخزون / النشر يدوياً', tab: 'inventory' }
    },
    {
      pattern: /(?:^|\s)(ادمج|دمج|fusionne)\s+.*(اقسام|الاقسام|اصناف|الاصناف|فئات)/,
      action: { label: 'افتح إدارة الأصناف للدمج يدوياً', tab: 'inventory' }
    },
    {
      pattern: /(?:^|\s)(خلص|ادفع|حول|transfere|paye)\s+.*(كريدي|الضريبه|المستحقات|الفاتوره|فلوس|الستوك|مخزون|بين الفروع)/,
      action: { label: 'افتح الزبائن والكريدي يدوياً', tab: 'customers' }
    },
    {
      pattern: /(?:^|\s)(احذف|امسح|بدل|عدل|غير|انشر|ادمج|خلص|ادفع|سجل بيعة|سجل بيعه|delete|remove|update|publish|merge)(?:\s|$)/,
      action: { label: 'افتح الملخص الرئيسي', tab: 'home_summary' }
    }
  ];

  for (const rule of execPatterns) {
    if (rule.pattern.test(q)) {
      return rule.action;
    }
  }
  return null;
}

/**
 * Answers any store question offline directly from the app's recorded data across EVERY module.
 * Never fabricates missing information — explicitly responds "ما كايناش" if not recorded.
 */
export function answerQuestionOfflineFromAppData(
  question: string,
  snapshot: LocalStoreSnapshot
): {
  reply: string;
  found: boolean;
  topic: string;
  suggestedAction?: AssistantSuggestedAction;
  toolsUsed?: LocalToolReceipt[];
  localSearchResult?: LocalSearchProductsResult;
} {
  const sym = snapshot.currencySymbol || 'د.م';
  const rawQ = String(question || '').trim();
  const q = normalizeQuery(rawQ);
  const qNoAl = stripAlPrefix(q);

  if (!q) {
    return {
      reply: 'اكتب سؤالك وغادي نجاوبك مباشرة من معطيات التطبيق المسجلة (أوفلاين وبلا اتصال).',
      found: false,
      topic: 'empty'
    };
  }

  const activeProducts = (snapshot.products || []).filter((p) => !p.deleted);
  const completedOrders = (snapshot.orders || []).filter((o) => o.status === 'completed');
  const customers = snapshot.customers || [];
  const expenses = snapshot.expenses || [];
  const supplierInvoices = snapshot.supplierInvoices || [];
  const suppliers = snapshot.suppliers || [];
  const branches = snapshot.branches || [];
  const remoteOrders = snapshot.remoteOrders || [];
  const shopEarRequests = snapshot.shopEarRequests || [];
  const cpuRecords = snapshot.cpuRecords || [];
  const cpuAlerts = snapshot.cpuAlerts || [];
  const dues = snapshot.dues || [];
  const stockMovements = snapshot.stockMovements || [];
  const activityLogs = snapshot.activityLogs || [];
  const emergencySessions = snapshot.emergencySessions || [];
  const users = snapshot.users || [];
  const imageRetryQueue = snapshot.imageRetryQueue || [];
  const facebookPublishHistory = snapshot.facebookPublishHistory || [];
  const shiftsHistory = snapshot.shiftsHistory || [];
  const branchTransfers = snapshot.branchTransfers || [];
  const creditTransactions = snapshot.creditTransactions || [];
  const deletedProducts = (snapshot.products || []).filter((p) => p.deleted);
  const refundedOrders = (snapshot.orders || []).filter((o) => o.status === 'refunded');
  const partiallyRefundedOrders = (snapshot.orders || []).filter((o) => o.status === 'partially_refunded');
  const totals = computeLocalStoreTotals(snapshot);

  // 0. Direct navigation / "open screen" commands (read-only navigation only)
  if (/(افتح|ديني|وريني|دخلني|سير ل|روح ل|مشيني|navigate|ouvrir)/.test(q)) {
    const navRoutes: Array<{ pattern: RegExp; tab: string; label: string }> = [
      { pattern: /(التالف|التبديل|السلعه التالفه|السلع التالفه|السلعة التالفة|damaged|casse)/, tab: 'inventory', label: 'السلعة التالفة والتبديل (فالمخزون)' },
      { pattern: /(المخزون|السلعه|المنتجات|ستوك|inventory)/, tab: 'inventory', label: 'المخزون والمنتجات' },
      { pattern: /(الكاشير|نقطه البيع|البيع|pos|caisse)/, tab: 'pos', label: 'شاشة البيع (الكاشير)' },
      { pattern: /(الطلبات|مبيعات الموقع|اونلاين|عن بعد|remote)/, tab: 'remote_sales', label: 'الطلبات عن بُعد' },
      { pattern: /(النشر|نشر|cloudinary|الموقع|publish)/, tab: 'scan_publish', label: 'نشر المنتجات' },
      { pattern: /(ودن الحانوت|طلبات الزبائن|shop ear)/, tab: 'shop_ear', label: 'ودن الحانوت' },
      { pattern: /(الزبائن|الزبناء|كريدي|الديون|customers)/, tab: 'customers', label: 'الزبائن والكريدي' },
      { pattern: /(المصاريف|المستحقات|expenses)/, tab: 'expenses', label: 'المصاريف والمستحقات' },
      { pattern: /(الضريبه|cpu|cnss|تريمستر|tax)/, tab: 'cpu_tax', label: 'الضريبة والتأمين (CPU)' },
      { pattern: /(الفروع|مخزون الفروع|branch)/, tab: 'branch_stock', label: 'الفروع وتحويل المخزون' },
      { pattern: /(الشيفت|الكيس|الصندوق|shifts)/, tab: 'shifts', label: 'الشيفت والصندوق' },
      { pattern: /(الاعدادات|بارامتر|settings|فيسبوك)/, tab: 'settings', label: 'الإعدادات' },
      { pattern: /(الفواتير|سكان|ocr|invoice)/, tab: 'invoice_ocr', label: 'فواتير الموردين (OCR)' },
      { pattern: /(التحليلات|الاحصائيات|التقارير|analytics)/, tab: 'analytics', label: 'التحليلات والتقارير' },
      { pattern: /(الطلبيات|المبيعات|سجل البيع|orders)/, tab: 'orders', label: 'سجل الطلبيات' },
      { pattern: /(التنبيهات|alerts)/, tab: 'alerts', label: 'مركز التنبيهات' },
      { pattern: /(الرئيسيه|الملخص|home)/, tab: 'home_summary', label: 'الملخص الرئيسي' }
    ];
    for (const route of navRoutes) {
      if (route.pattern.test(q)) {
        return {
          reply: `تفضل! تقدر تدخل مباشرة لصفحة «${route.label}» من الزر لتحت (دوري قراءة وجمع المعطيات فقط).`,
          found: true,
          topic: 'navigate',
          suggestedAction: { label: `افتح ${route.label}`, tab: route.tab }
        };
      }
    }
  }

  // 0a. Damaged & exchanged goods feature inquiry ("فين ميزة السلعة التالفة")
  if (/(فين.*(تالف|تبديل|خاسر)|ميزة.*(تالف|تبديل)|خاصية.*(تالف|تبديل)|السلع.*التالف|السلعه.*التالف|السلعة.*التالفة)/.test(q)) {
    return {
      reply: 'ميزة «السلعة التالفة والتبديل» كاينة فـ صفحة «المخزون»، فـ التبويب الفوق «التلف والتبديل» (باللون الأحمر والأيقونة ⇄).\n\nكتمكنك من:\n1. تسجيل السلعة التالفة (الكمية، السبب، والتاريخ) فتنقص من المخزون وتسجل الخسارة بسعر الشراء.\n2. تسجيل السلعة المبدلة من المورد فتزيد فالمخزون مع حساب الفرق كربح أو خسارة.\n3. تقرير يومي وشهري كامل وتنبيهات تكرار التلف.',
      found: true,
      topic: 'navigate',
      suggestedAction: { label: 'افتح التلف والتبديل فالمخزون', tab: 'inventory' }
    };
  }

  // 0b. Assistant permissions question
  if (/(صلاحيات|صلاحيه|تقدر تعدل|تقدر تمسح|تقدر تحذف|تقدر تنشر|شنو كتقدر تدير|permissions)/.test(q)) {
    return {
      reply:
        'عندي جميع صلاحيات القراءة وجمع المعطيات من كل أقسام التطبيق (المخزون، المبيعات، المرتجعات، الكريدي ومعاملاتو، المصاريف، المستحقات، الموردين، طلبات الموقع، النشر وCloudinary، منشورات صفحة فيسبوك، ودن الحانوت، الضريبة CPU، الزكاة، الفروع والتحويلات، الشيفتات الحالية والقديمة، سجل النشاط، الموظفين بدون PIN، والإعدادات).\nما عنديش الصلاحيات التنفيذية: ما كنحذف، ما كنعدل، ما كنزيد، وما كننشر حتى حاجة بوحدي — كنجيب ليك المعطى الصحيح وانت اللي كتقرر وتنفذ.',
      found: true,
      topic: 'permissions_info'
    };
  }

  // 0c. Strict READ-ONLY guardrail: refuse ANY execution/mutation request cleanly
  const execTarget = detectExecutionCommand(q);
  if (execTarget) {
    return {
      reply:
        'عندي صلاحيات جمع المعطيات والقراءة فقط، وما عنديش الصلاحيات التنفيذية.\nما كنقدرش نعدل أو نحذف أو نزيد أو ننشر أو ندمج أو نخلص حتى حاجة بوحدي فالتطبيق. نقدر غير نعطيك المعطيات الحالية المسجلة، وتقدر تنفذ التعديل بنفسك من الصفحة المناسبة لتحت.',
      found: false,
      topic: 'read_only_refusal',
      suggestedAction: execTarget
    };
  }

  // 0c. Product similarity / duplicate detection (100% offline, strictly read-only)
  const simQuestion = parseSimilarityQuestion(rawQ);
  if (simQuestion.isSimilarityQuestion && !/(اقسام|الاقسام|اصناف|الاصناف|categor)/.test(q)) {
    // Mode A: Direct comparison between two product names (e.g. "تشابه بين فرماج hollande و hollandaids")
    if (simQuestion.compareA && simQuestion.compareB) {
      const pairSim = computeProductNameSimilarity(simQuestion.compareA, simQuestion.compareB, { minScore: 60 });
      const hitsA = findSimilarProductsLocal(
        (snapshot.products || []) as Array<Partial<Product> & Record<string, unknown>>,
        (snapshot.categories || []) as Array<Partial<Category> & Record<string, unknown>>,
        { query: simQuestion.compareA, min_score: 55, limit: 10 },
        { source: 'LocalAppDB:kadi_db.products' }
      );
      const hitsB = findSimilarProductsLocal(
        (snapshot.products || []) as Array<Partial<Product> & Record<string, unknown>>,
        (snapshot.categories || []) as Array<Partial<Category> & Record<string, unknown>>,
        { query: simQuestion.compareB, min_score: 55, limit: 10 },
        { source: 'LocalAppDB:kadi_db.products' }
      );

      const seenIds = new Set<string>();
      const combinedHits = [...hitsA.items, ...hitsB.items].filter((it) => {
        if (seenIds.has(it.id)) return false;
        seenIds.add(it.id);
        return true;
      });

      const verdict = pairSim.isSimilar
        ? `نعم، كاين تشابه قوي بين «${simQuestion.compareA}» و«${simQuestion.compareB}» بنسبة ${pairSim.score}%.`
        : `التشابه ضعيف بين «${simQuestion.compareA}» و«${simQuestion.compareB}» (${pairSim.score}%).`;
      const reasonsLine = pairSim.reasons.length > 0 ? `\nالأسباب: ${pairSim.reasons.join(' · ')}.` : '';
      const catalogLines =
        combinedHits.length > 0
          ? `\n\nسلع لقيتها فقاعدة البيانات المحلية (${combinedHits.length} من أصل ${hitsA.total_scanned}):\n` +
            combinedHits
              .slice(0, 12)
              .map((p) => {
                const costLabel = p.cost_price === null ? 'خاوي (NULL)' : `${p.cost_price} ${sym}`;
                const priceLabel = p.selling_price === null ? 'خاوي (NULL)' : `${p.selling_price} ${sym}`;
                return `• ${p.name} | الباركود: ${p.barcode} | ثمن الشراء: ${costLabel} | ثمن البيع: ${priceLabel} | الكمية: ${p.stock} | الصورة: ${p.image_status}`;
              })
              .join('\n')
          : `\n\nقلبت محلياً فـ ${hitsA.total_scanned} منتوج وما لقيت حتى واحد بهاد الأسماء مسجل دابا.`;

      return {
        reply: `${verdict}${reasonsLine}${catalogLines}\n(صلاحية البحث والقراءة فقط — الدمج أو التعديل كيكون بيدك.)`,
        found: pairSim.isSimilar || combinedHits.length > 0,
        topic: 'product_similarity_pair',
        suggestedAction: { label: 'افتح المخزون والمنتجات', tab: 'inventory' },
        toolsUsed: [
          {
            tool: 'find_similar_products',
            source: 'LocalAppDB:kadi_db.products',
            total_scanned: hitsA.total_scanned,
            total_matched: combinedHits.length,
            args: { compareA: simQuestion.compareA, compareB: simQuestion.compareB }
          }
        ]
      };
    }

    // Mode B: Find products similar to a specific name OR scan whole catalog
    const simResult = findSimilarProductsLocal(
      (snapshot.products || []) as Array<Partial<Product> & Record<string, unknown>>,
      (snapshot.categories || []) as Array<Partial<Category> & Record<string, unknown>>,
      simQuestion.targetQuery ? { query: simQuestion.targetQuery, min_score: 60 } : { min_score: 60 },
      { source: 'LocalAppDB:kadi_db.products' }
    );
    return {
      reply: formatSimilarProductsReply(simResult, { currencySymbol: sym, maxDisplay: 20 }),
      found: simResult.total_matches > 0,
      topic: simQuestion.targetQuery ? 'product_similarity_query' : 'product_similarity_scan',
      suggestedAction: { label: 'افتح المخزون لمراجعة السلع المتشابهة', tab: 'inventory' },
      toolsUsed: [
        {
          tool: 'find_similar_products',
          source: simResult.source,
          total_scanned: simResult.total_scanned,
          total_matched: simResult.total_matches,
          args: {
            ...(simResult.query ? { query: simResult.query } : {}),
            min_score: simResult.min_score
          }
        }
      ]
    };
  }

  // 0d. Shared local READ-ONLY `search_products` tool (works 100% offline with zero internet)
  const parsedProductQuery = parseOfflineProductQuery(rawQ);
  if (parsedProductQuery.isExplicitFilter) {
    const searchRes = searchProductsLocal(
      (snapshot.products || []) as Array<Partial<Product> & Record<string, unknown>>,
      (snapshot.categories || []) as Array<Partial<Category> & Record<string, unknown>>,
      parsedProductQuery.args,
      { source: 'LocalAppDB:kadi_db.products' }
    );
    const receipt: LocalToolReceipt = {
      tool: 'search_products',
      source: searchRes.source,
      total_scanned: searchRes.total_scanned,
      total_matched: searchRes.total_matched,
      args: searchRes.criteria_used
    };
    const baseReply = formatLocalSearchProductsReply(searchRes, { currencySymbol: sym, maxDisplay: 25 });
    const isBarcode = Boolean(parsedProductQuery.args.barcode);
    return {
      reply:
        searchRes.total_matched === 0 && isBarcode
          ? `${baseReply}\n(ما كايناش سلعة مسجلة بهاد الكود بار.)`
          : baseReply,
      found: searchRes.total_matched > 0,
      topic: isBarcode
        ? searchRes.total_matched > 0
          ? 'product_barcode'
          : 'barcode_not_found'
        : searchRes.total_matched > 0
        ? 'product_filter_search'
        : 'product_filter_empty',
      suggestedAction: { label: 'افتح المخزون والمنتجات للتعديل يدوياً', tab: 'inventory' },
      toolsUsed: [receipt],
      localSearchResult: searchRes
    };
  }

  // 1. Direct Product Name Lookup
  const matchingProducts = activeProducts.filter((p) => {
    const pn = stripAlPrefix(normalizeQuery(p.name));
    const pe = normalizeQuery(p.nameEn || '');
    if ((pn.length >= 3 && qNoAl.includes(pn)) || (pe.length >= 3 && q.includes(pe))) {
      return true;
    }
    const pnWithoutUnits = pn
      .replace(/\b\d+(?:[.,]\d+)?\s*(?:l|ml|cl|kg|g|gr|mg|pcs|pc|x|u|لتر|كلغ|غ|غرام|حبه|حبات)?\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (pnWithoutUnits.length >= 3 && qNoAl.includes(pnWithoutUnits)) {
      return true;
    }
    const pTokens = pnWithoutUnits.split(' ').filter((t) => t.length >= 3);
    if (pTokens.length >= 2) {
      const matchedCount = pTokens.filter((t) => qNoAl.includes(t)).length;
      if (matchedCount >= 2) return true;
    }
    return false;
  });
  if (
    matchingProducts.length > 0 &&
    /(ثمن|سعر|شحال|مخزون|ستوك|باقي|ربح|هامش|كاين|واش كاين|فين|معلومات|تفاصيل|prix|stock|combien)/.test(q)
  ) {
    const lines = matchingProducts.slice(0, 5).map((p) => {
      const margin = Number(p.price || 0) - Number(p.costPrice || 0);
      return `• ${p.name}: الثمن ${fmt(p.price, sym)} | الشراء ${fmt(p.costPrice, sym)} | الربح ${fmt(margin, sym)} | الستوك ${p.stock} ${p.unitType || ''}`;
    });
    return {
      reply: `لقيت هاد المعطيات المسجلة فالتطبيق:\n${lines.join('\n')}`,
      found: true,
      topic: 'product_lookup'
    };
  }

  // 2. Direct Customer Name / Phone Lookup
  const matchingCustomers = customers.filter((c) => {
    const cn = stripAlPrefix(normalizeQuery(c.name));
    const phone = (c.phone || '').replace(/\s+/g, '');
    return (cn.length >= 3 && qNoAl.includes(cn)) || (phone.length >= 6 && rawQ.replace(/\s+/g, '').includes(phone));
  });
  if (matchingCustomers.length > 0) {
    const lines = matchingCustomers.slice(0, 5).map(
      (c) =>
        `• ${c.name}${c.phone ? ` (${c.phone})` : ''}: الكريدي ${fmt(c.balance || 0, sym)} | السقف ${fmt(c.creditLimit || 0, sym)} | مجموع الشراء ${fmt(c.totalSpent || 0, sym)} (${c.ordersCount || 0} طلبية)`
    );
    return {
      reply: `ها هوما معطيات الزبون المسجلة فالتطبيق:\n${lines.join('\n')}`,
      found: true,
      topic: 'customer_lookup'
    };
  }

  // 3. Cash flow cycle (دورة الفلوس / فين مشات الفلوس)
  if (/(دوره الفلوس|فين مشات الفلوس|الفرق|فلوس الكيس|تفسير الفلوس|cash flow)/.test(q)) {
    if (completedOrders.length === 0 && supplierInvoices.length === 0 && !snapshot.currentShift) {
      return {
        reply: 'ما كايناش مبيعات ولا فواتير سلعة ولا صندوق مسجل فالتطبيق دابا باش نحسب دورة الفلوس.',
        found: false,
        topic: 'cash_flow_empty'
      };
    }
    const report = computeStoreIntelligenceReport({
      ...snapshot,
      currencySymbol: sym
    });
    return {
      reply: `دورة الفلوس (من المعطيات المحلية فالتطبيق):\n${report.cashFlowCycle.explanation}`,
      found: true,
      topic: 'cash_flow'
    };
  }

  // 4. Profit reinvestment (فين يدور الربح)
  if (/(فين يدور الربح|فين نستثمر|استثمار الربح|تدوير الربح|شنو نشري بالربح)/.test(q)) {
    if (completedOrders.length === 0 || activeProducts.length === 0) {
      return {
        reply: 'ما كايناش مبيعات كافية مسجلة فالتطبيق دابا باش نحدد فين يدور الربح.',
        found: false,
        topic: 'reinvest_empty'
      };
    }
    const report = computeStoreIntelligenceReport({ ...snapshot, currencySymbol: sym });
    const picks = report.profitReinvestment.highDemandWinningProducts
      .map((item) => `• ${item.product.name}: استثمر ${fmt(item.suggestedReinvestAmount, sym)}`)
      .join('\n');
    return {
      reply: `فين يدور الربح:\n• الربح الصافي المحقق: ${fmt(report.profitReinvestment.totalNetProfitGenerated, sym)}\n• المقترح لإعادة الاستثمار (80%): ${fmt(report.profitReinvestment.totalSuggestedReinvest, sym)}\n${picks}\n💡 ${report.profitReinvestment.strategicAdvice}`,
      found: true,
      topic: 'profit_reinvestment'
    };
  }

  // 5. Stagnant capital (السلعة الحابسة / الراكد)
  if (/(السلعه الحابسه|حابسه|راكد|ما كتباعش|فلوس ناعسه|مجمد|stagnant|dead stock)/.test(q)) {
    if (activeProducts.length === 0) {
      return {
        reply: 'ما كايناش سلع مسجلة فالتطبيق.',
        found: false,
        topic: 'stagnant_empty'
      };
    }
    const report = computeStoreIntelligenceReport({ ...snapshot, currencySymbol: sym });
    if (report.stagnantCapital.items.length === 0) {
      return {
        reply: 'ما كايناش سلعة حابسة مسجلة حالياً؛ جميع المنتجات عندها حركة مبيعات.',
        found: true,
        topic: 'stagnant_none'
      };
    }
    const topStagnant = report.stagnantCapital.items
      .slice(0, 6)
      .map((i) => `• ${i.product.name}: ${fmt(i.frozenValue, sym)} مجمدة (الكمية: ${i.product.stock})`)
      .join('\n');
    return {
      reply: `السلعة الحابسة فالمخزون:\n• مجموع رأس المال المجمد: ${fmt(report.stagnantCapital.totalFrozenCapital, sym)} (${report.stagnantCapital.items.length} صنف)\n${topStagnant}`,
      found: true,
      topic: 'stagnant_capital'
    };
  }

  // 6. Golden hour (ساعة الربح)
  if (/(ساعه الربح|الذروه|اكثر ساعه|وقت البيع|golden hour)/.test(q)) {
    if (completedOrders.length === 0) {
      return {
        reply: 'ما كايناش مبيعات مسجلة فالتطبيق باش نحدد ساعة الربح.',
        found: false,
        topic: 'golden_hour_empty'
      };
    }
    const report = computeStoreIntelligenceReport({ ...snapshot, currencySymbol: sym });
    return {
      reply: `ساعة الربح:\n${report.goldenHour.summary}\n${report.goldenHour.peakHours
        .slice(0, 3)
        .map((h) => `• ${h.hourLabel}: ربح ${fmt(h.profit, sym)} (${h.ordersCount} بيعة)`)
        .join('\n')}`,
      found: true,
      topic: 'golden_hour'
    };
  }

  // 7. Cannibalization (المنتوجات اللي كياكلو بعضياتهم)
  if (/(كياكلو بعضياتهم|كياكل|منافسه داخليه|cannibal)/.test(q)) {
    if (completedOrders.length === 0 || activeProducts.length < 2) {
      return {
        reply: 'ما كايناش معطيات كافية فالتطبيق باش نعرف واش شي منتوجات كياكلو بعضياتهم.',
        found: false,
        topic: 'cannibal_empty'
      };
    }
    const report = computeStoreIntelligenceReport({ ...snapshot, currencySymbol: sym });
    if (report.cannibalization.length === 0) {
      return {
        reply: 'ما بان حتى تآكل داخلي واضح بين المنتوجات المسجلة حالياً.',
        found: true,
        topic: 'cannibal_none'
      };
    }
    return {
      reply: report.cannibalization
        .slice(0, 4)
        .map((c) => `• ${c.categoryName}: ${c.establishedProduct.name} ↔ ${c.newProduct.name}\n  ${c.verdict}`)
        .join('\n'),
      found: true,
      topic: 'cannibalization'
    };
  }

  // 8. Pricing anomalies (الثمن الغلط)
  if (/(الثمن الغلط|بيع بالخساره|خساره|باركود مكرر|كود مكرر|اخطاء الثمن)/.test(q)) {
    if (activeProducts.length === 0) {
      return { reply: 'ما كايناش منتجات مسجلة فالتطبيق.', found: false, topic: 'pricing_empty' };
    }
    const report = computeStoreIntelligenceReport({ ...snapshot, currencySymbol: sym });
    if (report.pricingAnomalies.length === 0) {
      return {
        reply: 'ما كاين حتى ثمن غلط ولا بيع بأقل من ثمن الشراء ولا باركود مكرر فالتطبيق.',
        found: true,
        topic: 'pricing_ok'
      };
    }
    return {
      reply: `لقيت ${report.pricingAnomalies.length} تنبيهات فالأثمان:\n${report.pricingAnomalies
        .slice(0, 6)
        .map((a) => `• ${a.product.name} (${a.anomalyLabel}): ${a.detail}`)
        .join('\n')}`,
      found: true,
      topic: 'pricing_anomalies'
    };
  }

  // 9. Duplicate categories advice (الأقسام المتكررة / دمج الأصناف)
  if (/(اقسام متكرر|الاقسام المتكرر|اقسام مكرر|اصناف متكرر|الاصناف المكرر|دمج الاقسام|دمج الاصناف|categorie.*doubl|duplicate categor)/.test(q)) {
    const groups = findDuplicateCategoryGroups(snapshot.categories || [], activeProducts);
    if (groups.length === 0) {
      return {
        reply: 'ما لقيناش أقسام متكررة أو متشابهة بزاف فالتطبيق حالياً. الأقسام ديالك منظمة مزيان، وتقدر تدمج أي جوج يدوياً من نافذة «إدارة الأصناف».',
        found: true,
        topic: 'duplicate_categories_none',
        suggestedAction: { label: 'افتح المخزون والأصناف', tab: 'inventory' }
      };
    }
    const lines = groups.slice(0, 6).map((g, idx) => {
      const names = g.members.map((m) => `${m.category.name} (${m.productCount})`).join(' ↔ ');
      const keep = g.members.find((m) => m.category.id === g.recommendedKeepId)?.category.name || '';
      return `${idx + 1}. ${names} — ${g.reasonLabelAr}\n   النصيحة: احتافظ بـ «${keep}» وادمج الباقي فيه.`;
    });
    return {
      reply: `لقيت ${groups.length} ${groups.length === 1 ? 'مجموعة أقسام متكررة' : 'مجموعات أقسام متكررة/متشابهة'}:\n${lines.join('\n')}\nتقدر تدمجهم بأمان من «إدارة الأصناف» أو من تبويب «اقتراحات الوكيل السريعة».`,
      found: true,
      topic: 'duplicate_categories',
      suggestedAction: { label: 'افتح المخزون لدمج الأقسام', tab: 'inventory' }
    };
  }

  // 10. Full executive report across EVERY module in the app
  if (/(تقرير شامل|ملخص كلشي|كلشي فالتطبيق|حاله التطبيق|شنو واقع فالمحل|تقرير كامل|full report|bilan complet)/.test(q)) {
    const expiry = getExpiryBuckets(activeProducts);
    const dupGroups = findDuplicateCategoryGroups(snapshot.categories || [], activeProducts);
    const pubSet = new Set(snapshot.publishedWebProductIds || []);
    const pubCount = activeProducts.filter((p) => p.published || p.is_published || pubSet.has(p.id)).length;
    const newRemote = remoteOrders.filter((o) => o.status === 'new').length;
    const pendingEar = shopEarRequests.filter((r) => r.status === 'pending').length;
    const unpaidDues = dues.filter((d) => !d.paid);
    const unpaidCpu = cpuRecords.filter((r) => r.status === 'unpaid');
    const unpaidCpuTotal = unpaidCpu.reduce((s, r) => s + (r.totalDue || 0), 0);

    const lines = [
      '📊 التقرير الشامل للتطبيق (من كل الأقسام):',
      `• المبيعات: ${fmt(totals.totalRevenue, sym)} (${totals.ordersCount} بيعة) | الربح: ${fmt(totals.totalProfit, sym)}`,
      `• المخزون: ${totals.productsCount} منتج (نافذ: ${totals.outOfStockCount} · قليل: ${totals.lowStockCount} · منتهي/قريب الصلاحية: ${expiry.expired.length + expiry.soon.length})`,
      `• الأقسام المتكررة: ${dupGroups.length} مجموعة`,
      `• الزبناء والكريدي: ${totals.customersCount} زبون | الكريدي: ${fmt(totals.totalCredit, sym)}`,
      `• المصاريف والمستحقات: ${fmt(totals.totalExpenses, sym)} مصاريف | ${unpaidDues.length} مستحقات غير مؤداة`,
      `• الموقع والنشر: ${pubCount} منتج منشور | ${imageRetryQueue.length} صور تنتظر إعادة الرفع | ${newRemote} طلبات جديدة عن بُعد`,
      `• ودن الحانوت: ${pendingEar} طلب زبون قيد الانتظار`,
      `• الضريبة (CPU): ${unpaidCpu.length} غير مؤداة (${fmt(unpaidCpuTotal, sym)}) | الزكاة: ${snapshot.zakatSummary ? fmt(snapshot.zakatSummary.zakatDue, sym) : 'غير محسوبة'}`,
      `• الفروع: ${branches.length} | الموظفين: ${users.length} | الكيس: ${snapshot.currentShift ? `${snapshot.currentShift.status === 'open' ? 'مفتوح' : 'مغلق'} (${fmt(snapshot.currentShift.expectedCash || 0, sym)})` : 'ما كاينش شيفت مفتوح'}`
    ];
    return {
      reply: lines.join('\n'),
      found: true,
      topic: 'full_report',
      suggestedAction: { label: 'افتح الملخص الرئيسي', tab: 'home_summary' }
    };
  }

  // 11. Remote / Online orders (طلبات الموقع / البيع عن بعد)
  if (/(طلبات الموقع|البيع عن بعد|طلبات اونلاين|طلبيات عن بعد|كوموند الموقع|remote order|commande.*ligne|livraison)/.test(q)) {
    if (remoteOrders.length === 0) {
      return {
        reply: 'ما كايناش طلبات عن بُعد (أونلاين/واتساب) مسجلة فالتطبيق حالياً.',
        found: false,
        topic: 'remote_orders_empty',
        suggestedAction: { label: 'افتح الطلبات عن بُعد', tab: 'remote_sales' }
      };
    }
    const newOrders = remoteOrders.filter((o) => o.status === 'new');
    const onWay = remoteOrders.filter((o) => o.status === 'on_the_way');
    const delivered = remoteOrders.filter((o) => o.status === 'delivered');
    const totalVal = remoteOrders.reduce((s, o) => s + (o.grandTotal || 0), 0);
    const latest = [...remoteOrders]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 4)
      .map((o) => `• #${o.orderNumber} (${o.customerName}): ${fmt(o.grandTotal || 0, sym)} — ${o.status === 'new' ? 'جديد' : o.status === 'on_the_way' ? 'فالطريق' : o.status === 'delivered' ? 'تسلّم' : 'مرفوض'}`)
      .join('\n');
    return {
      reply: `طلبات الموقع والبيع عن بُعد (${remoteOrders.length}):\n• جديدة: ${newOrders.length} | فالطريق: ${onWay.length} | مسلّمة: ${delivered.length}\n• مجموع القيمة: ${fmt(totalVal, sym)}\nآخر الطلبات:\n${latest}`,
      found: true,
      topic: 'remote_orders',
      suggestedAction: { label: 'افتح الطلبات عن بُعد', tab: 'remote_sales' }
    };
  }

  // 12. Facebook Page publishing status (بقالة صفرو-Kadi pos — checked BEFORE web publishing so "منشور" never shadows it)
  if (/(فيسبوك|الفيسبوك|صفحه فيسبوك|منشوره في الصفحه|منشورات الصفحه|بقاله صفرو|facebook)/.test(q)) {
    const uniqueIds = new Set(facebookPublishHistory.map((r) => r.productId));
    const fbUrl = getEffectiveFacebookPageUrl(snapshot.settings?.facebookPageUrl);
    if (facebookPublishHistory.length === 0) {
      return {
        reply: `حالة النشر في صفحة فيسبوك (${DEFAULT_FACEBOOK_PAGE_NAME}):\n• ما كايناش منتجات مسجلة كـ «منشورة في الصفحة» حالياً.\n• رابط الصفحة: ${fbUrl}`,
        found: true,
        topic: 'facebook_page_empty',
        suggestedAction: { label: 'افتح المخزون', tab: 'inventory' }
      };
    }
    const latest = [...facebookPublishHistory]
      .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
      .slice(0, 6)
      .map((r) => `• ${r.productName} (${r.postTypeLabel}) — ${r.publishedAt.slice(0, 10)}`)
      .join('\n');
    return {
      reply: `منشورات صفحة فيسبوك (${DEFAULT_FACEBOOK_PAGE_NAME}):\n• عدد المنتجات المنشورة حالياً: ${uniqueIds.size}\n• مجموع السجلات: ${facebookPublishHistory.length}\n• رابط الصفحة: ${fbUrl}\nآخر المنشورات:\n${latest}`,
      found: true,
      topic: 'facebook_page',
      suggestedAction: { label: 'افتح المخزون', tab: 'inventory' }
    };
  }

  // 12b. Publishing & failed image uploads / Cloudinary retry queue
  if (/(صور فشل|فشل رفع|cloudinary|نشر المنتجات|المنتجات المنشوره|منشور|قائمه اعاده المحاوله|cloudflare|upload preset)/.test(q)) {
    const pubSet = new Set(snapshot.publishedWebProductIds || []);
    const pubCount = activeProducts.filter((p) => p.published || p.is_published || pubSet.has(p.id)).length;
    const cloudName = snapshot.settings?.cloudinaryCloudName || 'غير محدد (الافتراضي)';
    const preset = snapshot.settings?.cloudinaryUploadPreset || 'غير محدد (الافتراضي)';
    const retryLines = imageRetryQueue.length > 0
      ? `\n• صور تنتظر إعادة الرفع (${imageRetryQueue.length}):\n${imageRetryQueue.slice(0, 5).map((r) => `  - ${r.productName}: ${r.reason}`).join('\n')}`
      : '\n• ما كايناش صور فاشلة فـ قائمة إعادة المحاولة حالياً.';
    return {
      reply: `حالة النشر والصور فالموقع:\n• المنتجات المنشورة: ${pubCount} من أصل ${activeProducts.length}\n• إعدادات Cloudinary: ${cloudName} / ${preset}${retryLines}`,
      found: true,
      topic: 'publishing_and_images',
      suggestedAction: { label: 'افتح نشر المنتجات وإعادة رفع الصور', tab: 'scan_publish' }
    };
  }

  // 12c. Branch transfers (تحويلات بين الفروع)
  if (/(تحويلات الفروع|تحويلات بين الفروع|تحويل المخزون|تحويلات الستوك|branch transfer|transfert)/.test(q)) {
    if (branchTransfers.length === 0) {
      return {
        reply: 'ما كايناش تحويلات مخزون بين الفروع مسجلة فالتطبيق حالياً.',
        found: false,
        topic: 'branch_transfers_empty',
        suggestedAction: { label: 'افتح الفروع والمخزون', tab: 'branch_stock' }
      };
    }
    const latest = branchTransfers
      .slice(0, 5)
      .map((t) => `• #${t.transferNumber}: ${t.fromBranchName} ← ${t.toBranchName} (${t.productName} × ${t.quantity} — ${t.status})`)
      .join('\n');
    return {
      reply: `تحويلات المخزون بين الفروع (${branchTransfers.length} تحويل):\n${latest}`,
      found: true,
      topic: 'branch_transfers',
      suggestedAction: { label: 'افتح الفروع والمخزون', tab: 'branch_stock' }
    };
  }

  // 12d. Closed / historical shifts (الشيفتات القديمة / تاريخ الصناديق)
  if (/(الشيفتات القديمه|سجل الشيفتات|تاريخ الكيس|الشيفتات المغلقه|shifts history)/.test(q)) {
    if (shiftsHistory.length === 0) {
      return {
        reply: 'ما كايناش شيفتات سابقة مسجلة فالسجل حالياً.',
        found: false,
        topic: 'shifts_history_empty',
        suggestedAction: { label: 'افتح الشيفت والصندوق', tab: 'shifts' }
      };
    }
    const latest = shiftsHistory
      .slice(0, 5)
      .map((s) => `• شيفت #${s.shiftNumber} (${s.cashierName}): المتوقع ${fmt(s.expectedCash || 0, sym)}`)
      .join('\n');
    return {
      reply: `سجل الشيفتات السابقة (${shiftsHistory.length} شيفت):\n${latest}`,
      found: true,
      topic: 'shifts_history',
      suggestedAction: { label: 'افتح الشيفت والصندوق', tab: 'shifts' }
    };
  }

  // 12e. Credit transactions history (سجل معاملات الكريدي)
  if (/(معاملات الكريدي|سجل الكريدي|دفعات الكريدي|تاريخ الكريدي|خلصو الكريدي|credit transaction)/.test(q)) {
    if (creditTransactions.length === 0) {
      return {
        reply: 'ما كايناش معاملات كريدي مسجلة فالسجل حالياً.',
        found: false,
        topic: 'credit_transactions_empty',
        suggestedAction: { label: 'افتح الزبائن والكريدي', tab: 'customers' }
      };
    }
    const latest = [...creditTransactions]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 6)
      .map((t) => `• ${t.type === 'payment' ? 'أداء' : 'دين'}: ${fmt(t.amount || 0, sym)} (${(t.date || '').slice(0, 10)})`)
      .join('\n');
    return {
      reply: `آخر معاملات الكريدي المسجلة (${creditTransactions.length}):\n${latest}`,
      found: true,
      topic: 'credit_transactions',
      suggestedAction: { label: 'افتح الزبائن والكريدي', tab: 'customers' }
    };
  }

  // 12f. Refunded / partially refunded orders & deleted products
  if (/(مرتجع|مرتجعات|مسترجع|ملغيه|ملغاه|refund|annule)/.test(q)) {
    return {
      reply: `سجل الطلبيات المسترجعة:\n• المسترجعة بالكامل: ${refundedOrders.length}\n• المسترجعة جزئياً: ${partiallyRefundedOrders.length}`,
      found: true,
      topic: 'refunded_orders',
      suggestedAction: { label: 'افتح سجل الطلبيات', tab: 'orders' }
    };
  }
  if (/(محذوفه|المحذوفه|ممسوحه|سله المهملات|deleted product)/.test(q)) {
    return {
      reply: `المنتجات المحذوفة (في سلة المهملات): ${deletedProducts.length} منتج${deletedProducts.length > 0 ? `\n${deletedProducts.slice(0, 6).map((p) => `• ${p.name}`).join('\n')}` : ''}.`,
      found: true,
      topic: 'deleted_products',
      suggestedAction: { label: 'افتح المخزون', tab: 'inventory' }
    };
  }

  // 13. Expiry dates & batches (الصلاحية القريبة والمنتهية)
  if (/(صلاحيه|الصلاحيه|منتهي|اكسباير|قرب يخسر|date.*expir|peremption|lot)/.test(q)) {
    const { expired, soon } = getExpiryBuckets(activeProducts);
    if (expired.length === 0 && soon.length === 0) {
      return {
        reply: 'ما كايناش سلعة منتهية أو قربات صلاحيتها (خلال 30 يوم) مسجلة فالتطبيق حالياً.',
        found: true,
        topic: 'expiry_clean',
        suggestedAction: { label: 'افتح المخزون', tab: 'inventory' }
      };
    }
    const parts = ['تنبيهات الصلاحية المسجلة فالتطبيق:'];
    if (expired.length > 0) {
      parts.push(`• منتهية الصلاحية (${expired.length}): ${expired.slice(0, 5).map((x) => `${x.product.name} (${x.date})`).join('، ')}`);
    }
    if (soon.length > 0) {
      parts.push(`• قربات تنتهي خلال 30 يوم (${soon.length}): ${soon.slice(0, 5).map((x) => `${x.product.name} (باقي ${x.days} يوم)`).join('، ')}`);
    }
    return {
      reply: parts.join('\n'),
      found: true,
      topic: 'expiry',
      suggestedAction: { label: 'افتح المخزون لمراجعة الدفعات', tab: 'inventory' }
    };
  }

  // 14. Shop Ear (ودن الحانوت — checked BEFORE credit/customers so "الزبائن" never shadows it)
  if (/(ودن الحانوت|طلبات الزبائن|كيطلبو الزبناء|سلعه مطلوبه|shop ear)/.test(q)) {
    if (shopEarRequests.length === 0) {
      return {
        reply: 'ما كايناش طلبات مسجلة فـ «ودن الحانوت» حالياً.',
        found: false,
        topic: 'shop_ear_empty',
        suggestedAction: { label: 'افتح ودن الحانوت', tab: 'shop_ear' }
      };
    }
    const pending = shopEarRequests.filter((r) => r.status === 'pending');
    const list = (pending.length > 0 ? pending : shopEarRequests)
      .slice(0, 6)
      .map((r) => `• ${r.itemName}${r.customerName ? ` (${r.customerName})` : ''} — ${r.status === 'pending' ? 'مطلوبة' : r.status === 'arrived' ? 'وصلت' : 'تخبر الزبون'}`)
      .join('\n');
    return {
      reply: `طلبات «ودن الحانوت» (${shopEarRequests.length} المجموع · ${pending.length} قيد الانتظار):\n${list}`,
      found: true,
      topic: 'shop_ear',
      suggestedAction: { label: 'افتح ودن الحانوت', tab: 'shop_ear' }
    };
  }

  // 15. CPU Tax & CNSS (الضريبة والتأمين الصحي)
  if (/(الضريبه|ضريبه|cpu|cnss|تريمستر|amo|باتنتا|التقاعد|impot|taxe)/.test(q)) {
    if (cpuRecords.length === 0 && cpuAlerts.length === 0) {
      return {
        reply: 'ما كايناش سجلات ضريبة CPU مسجلة فالتطبيق حالياً.',
        found: false,
        topic: 'cpu_empty',
        suggestedAction: { label: 'افتح صفحة الضريبة (CPU)', tab: 'cpu_tax' }
      };
    }
    const unpaid = cpuRecords.filter((r) => r.status === 'unpaid');
    const unpaidTotal = unpaid.reduce((s, r) => s + (r.totalDue || 0), 0);
    const alertLine = cpuAlerts.slice(0, 4).map((a) => `• ${a.year}-${a.quarter}: ${fmt(a.totalDue, sym)} (${a.isOverdue ? `متأخرة بـ ${Math.abs(a.daysLeft)} يوم` : `باقي ${a.daysLeft} يوم`})`).join('\n');
    return {
      reply: `وضعية الضريبة والتأمين (CPU):\n• غير مؤداة: ${unpaid.length} تريمستر (${fmt(unpaidTotal, sym)})\n• مدفوعة: ${cpuRecords.length - unpaid.length}${alertLine ? `\nالتنبيهات:\n${alertLine}` : ''}`,
      found: true,
      topic: 'cpu_tax',
      suggestedAction: { label: 'افتح الضريبة والتأمين (CPU)', tab: 'cpu_tax' }
    };
  }

  // 16. Zakat (الزكاة والنصاب)
  if (/(زكاه|الزكاه|نصاب|النصاب|حول|الحول|zakat)/.test(q)) {
    const z = snapshot.zakatSummary;
    if (!z) {
      return {
        reply: 'ما كايناش حسبة الزكاة متوفرة فالتطبيق حالياً.',
        found: false,
        topic: 'zakat_empty',
        suggestedAction: { label: 'افتح صفحة المصاريف والزكاة', tab: 'expenses' }
      };
    }
    return {
      reply: `ملخص زكاة التجارة المسجل:\n• قيمة النصاب: ${fmt(z.nisabValue, sym)} (${z.hasReachedNisab ? 'بلغ النصاب' : 'ما زال ما بلغش النصاب'})\n• الوعاء الزكوي: ${fmt(z.zakatableBase, sym)}\n• الزكاة الواجبة (2.5%): ${fmt(z.zakatDue, sym)}\n• الاحتياطي الشهري المقترح: ${fmt(z.monthlyReserve, sym)}\n• حالة الاستحقاق دابا: ${z.isZakatDueNow ? 'واجبة الآن' : 'ما زال ما حالش الحول'}`,
      found: true,
      topic: 'zakat',
      suggestedAction: { label: 'افتح صفحة المصاريف والزكاة', tab: 'expenses' }
    };
  }

  // 17. Monthly Dues (المستحقات الشهرية)
  if (/(مستحقات|المستحقات|التزامات|الالتزامات|فواتير ثابته|انترنت|تليفون|dues|echeance)/.test(q)) {
    if (dues.length === 0) {
      return {
        reply: 'ما كايناش مستحقات شهرية مسجلة فالتطبيق حالياً.',
        found: false,
        topic: 'dues_empty',
        suggestedAction: { label: 'افتح المصاريف والمستحقات', tab: 'expenses' }
      };
    }
    const unpaid = dues.filter((d) => !d.paid);
    const unpaidTotal = unpaid.reduce((s, d) => s + (d.amount || 0), 0);
    const lines = (unpaid.length > 0 ? unpaid : dues)
      .slice(0, 6)
      .map((d) => `• ${d.name}: ${fmt(d.amount, sym)} (${d.date}) — ${d.paid ? 'مؤدى' : 'ما زال'}`)
      .join('\n');
    return {
      reply: `المستحقات الشهرية (${unpaid.length} غير مؤداة بمجموع ${fmt(unpaidTotal, sym)}):\n${lines}`,
      found: true,
      topic: 'dues',
      suggestedAction: { label: 'افتح المصاريف والمستحقات', tab: 'expenses' }
    };
  }

  // 18. Branches (الفروع)
  if (/(فروع|الفروع|فرع|تحويل بين الفروع|succursale|branch)/.test(q)) {
    if (branches.length === 0) {
      return {
        reply: 'ما كايناش فروع مسجلة فالتطبيق حالياً.',
        found: false,
        topic: 'branches_empty',
        suggestedAction: { label: 'افتح إدارة الفروع', tab: 'branch_stock' }
      };
    }
    const lines = branches
      .slice(0, 8)
      .map((b) => `• ${b.name} (${b.city || b.code})${b.isMain ? ' [الرئيسي]' : ''} — ${b.status === 'active' ? 'نشط' : 'موقوف'}`)
      .join('\n');
    return {
      reply: `الفروع المسجلة فالتطبيق (${branches.length}):\n${lines}`,
      found: true,
      topic: 'branches',
      suggestedAction: { label: 'افتح الفروع والمخزون', tab: 'branch_stock' }
    };
  }

  // 19. Stock movements (حركة المخزون — checked BEFORE broad stock handler so "المخزون" never shadows it)
  if (/(حركه المخزون|حركات المخزون|حركات الستوك|تعديلات المخزون|دخول وخروج السلعه|stock movement)/.test(q)) {
    if (stockMovements.length === 0) {
      return {
        reply: 'ما كايناش حركات مخزون مسجلة فالتطبيق حالياً.',
        found: false,
        topic: 'stock_movements_empty',
        suggestedAction: { label: 'افتح المخزون', tab: 'inventory' }
      };
    }
    const latest = [...stockMovements]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 6)
      .map((m) => `• ${m.productName}: ${m.quantityChange > 0 ? '+' : ''}${m.quantityChange} (${m.type}) ← ${m.newStock}`)
      .join('\n');
    return {
      reply: `آخر حركات المخزون (${stockMovements.length} عملية مسجلة):\n${latest}`,
      found: true,
      topic: 'stock_movements',
      suggestedAction: { label: 'افتح المخزون', tab: 'inventory' }
    };
  }

  // 20. Activity logs & Emergency sessions (سجل النشاط والفتح الطارئ)
  if (/(سجل النشاط|سجل العمليات|اخر العمليات|شنو تدار|فتح طارئ|activity|journal)/.test(q)) {
    const openEmergency = emergencySessions.filter((s) => s.status === 'open');
    if (activityLogs.length === 0 && emergencySessions.length === 0) {
      return {
        reply: 'ما كايناش عمليات مسجلة فسجل النشاط حالياً.',
        found: false,
        topic: 'activity_empty'
      };
    }
    const logLines = activityLogs
      .slice(0, 6)
      .map((a) => `• ${a.title} (${a.actor})`)
      .join('\n');
    return {
      reply: `سجل النشاط والعمليات (${activityLogs.length} سجل · ${openEmergency.length} جلسة فتح طارئ مفتوحة):\n${logLines || 'لا توجد سجلات حديثة.'}`,
      found: true,
      topic: 'activity_logs',
      suggestedAction: { label: 'افتح مركز التنبيهات والسجل', tab: 'alerts' }
    };
  }

  // 21. Staff & Users (الموظفين والكاشيرية — NEVER exposes PINs or hashes)
  if (/(موظفين|الموظفين|كاشير|المستخدمين|العمال|خدامين|staff|employe|utilisateur)/.test(q)) {
    if (users.length === 0) {
      return {
        reply: 'ما كاينينش موظفين مسجلين فالتطبيق حالياً.',
        found: false,
        topic: 'staff_empty',
        suggestedAction: { label: 'افتح الإعدادات', tab: 'settings' }
      };
    }
    const lines = users
      .map((u) => `• ${u.name} — ${u.role === 'manager' ? 'مدير' : u.role === 'courier' ? 'موزع' : 'كاشير'} (${u.active ? 'نشط' : 'موقوف'})`)
      .join('\n');
    return {
      reply: `فريق العمل المسجل فالتطبيق (${users.length}):\n${lines}\n(رموز الدخول PIN محمية وما كتتعرضش هنا).`,
      found: true,
      topic: 'staff',
      suggestedAction: { label: 'افتح الإعدادات والمستخدمين', tab: 'settings' }
    };
  }

  // 22. Store settings (إعدادات المتجر — public info only, zero secrets)
  if (/(اعدادات|الاعدادات|اسم المتجر|العمله|نسبه الضريبه|settings|parametres)/.test(q)) {
    const st = snapshot.settings;
    if (!st) {
      return {
        reply: 'ما كايناش إعدادات متجر محمّلة حالياً.',
        found: false,
        topic: 'settings_empty',
        suggestedAction: { label: 'افتح الإعدادات', tab: 'settings' }
      };
    }
    return {
      reply: `إعدادات المتجر الحالية:\n• الاسم: ${st.storeName || '—'}\n• العملة: ${st.currencySymbol || sym}\n• نسبة الضريبة (TVA): ${st.taxRate ?? 0}%\n• Cloudinary: ${st.cloudinaryCloudName || 'الافتراضي'} / ${st.cloudinaryUploadPreset || 'الافتراضي'}`,
      found: true,
      topic: 'settings',
      suggestedAction: { label: 'افتح الإعدادات', tab: 'settings' }
    };
  }

  // 23. Low stock / Out of stock (قربات تسالي / سالات / المخزون)
  if (/(قربات تسالي|قريب يسالي|سالات|نافذ|ناقص|المخزون|الستوك|rupture|stock|low stock)/.test(q)) {
    if (activeProducts.length === 0) {
      return {
        reply: 'ما كايناش منتجات مسجلة فالمخزون فالتطبيق حالياً.',
        found: false,
        topic: 'stock_empty'
      };
    }
    const outOfStock = activeProducts.filter((p) => (p.stock || 0) <= 0);
    const lowStock = activeProducts.filter(
      (p) => (p.stock || 0) > 0 && (p.stock || 0) <= (p.lowStockThreshold || 5)
    );
    if (outOfStock.length === 0 && lowStock.length === 0) {
      return {
        reply: `المخزون مزيان حالياً (${activeProducts.length} منتج، ما كاين حتى منتج نافذ أو قريب يسالي). قيمة السلعة بسعر الشراء: ${fmt(totals.totalCostValuation, sym)}.`,
        found: true,
        topic: 'stock_healthy'
      };
    }
    const parts: string[] = [
      `حالة المخزون المسجلة (${activeProducts.length} منتج · القيمة بسعر الشراء ${fmt(totals.totalCostValuation, sym)}):`
    ];
    if (outOfStock.length > 0) {
      parts.push(
        `• سالات (0): ${outOfStock.slice(0, 6).map((p) => p.name).join('، ')}${outOfStock.length > 6 ? ` (+${outOfStock.length - 6})` : ''}`
      );
    }
    if (lowStock.length > 0) {
      parts.push(
        `• قربات تسالي: ${lowStock.slice(0, 6).map((p) => `${p.name} (${p.stock})`).join('، ')}${lowStock.length > 6 ? ` (+${lowStock.length - 6})` : ''}`
      );
    }
    return {
      reply: parts.join('\n'),
      found: true,
      topic: 'stock_alert'
    };
  }

  // 24. Suppliers & Invoices (الموردين / فواتير الشراء) — checked BEFORE credit so "الموردين" never matches "دين"
  if (/(مورد|موردين|فواتير|فاتوره|شريت|سلعه جديده|fournisseur|facture)/.test(q)) {
    if (supplierInvoices.length === 0 && suppliers.length === 0) {
      return {
        reply: 'ما كايناش فواتير شراء ولا موردين مسجلين فالتطبيق حالياً.',
        found: false,
        topic: 'suppliers_empty'
      };
    }
    const unpaid = supplierInvoices.reduce(
      (s, inv) => s + Math.max(0, (inv.totalAmount || 0) - (inv.paidAmount || 0)),
      0
    );
    return {
      reply: `معطيات الموردين وفواتير الشراء:\n• عدد الموردين: ${suppliers.length}\n• عدد الفواتير: ${supplierInvoices.length}\n• مجموع المشتريات: ${fmt(totals.totalSupplierInvoices, sym)}\n• المتبقي للموردين: ${fmt(unpaid, sym)}`,
      found: true,
      topic: 'suppliers'
    };
  }

  // 25. Credit & Customers (كريدي / ديون / زبائن)
  if (/(كريدي|كيسالني|كيسالونا|الزبائن|الزبناء|credit|client|dette)/.test(q) || /(?:^|\s)(?:ال)?(?:دين|ديون)(?:\s|$)/.test(q)) {
    if (customers.length === 0) {
      return {
        reply: 'ما كايناش معطيات زبناء أو كريدي مسجلة فالتطبيق حالياً.',
        found: false,
        topic: 'credit_empty'
      };
    }
    const debtors = [...customers]
      .filter((c) => (c.balance || 0) > 0)
      .sort((a, b) => (b.balance || 0) - (a.balance || 0));
    if (debtors.length === 0) {
      return {
        reply: `كاينين ${customers.length} زبناء مسجلين، وما على حتى واحد كريدي حالياً (0 ${sym}).`,
        found: true,
        topic: 'credit_zero'
      };
    }
    const list = debtors
      .slice(0, 6)
      .map((c, idx) => `${idx + 1}. ${c.name}: ${fmt(c.balance || 0, sym)}${c.creditLimit ? ` (السقف: ${fmt(c.creditLimit, sym)})` : ''}`)
      .join('\n');
    return {
      reply: `ملخص الكريدي والزبناء (من التطبيق):\n• إجمالي الزبناء: ${customers.length}\n• مجموع الكريدي: ${fmt(totals.totalCredit, sym)} عند ${debtors.length} زبناء\n• أكبر الديون:\n${list}`,
      found: true,
      topic: 'credit_summary'
    };
  }

  // 26. Expenses (المصاريف)
  if (/(مصاريف|مصروف|خلصت|كراء|ضو|ماء|expense|depense)/.test(q)) {
    if (expenses.length === 0) {
      return {
        reply: 'ما كايناش مصاريف مسجلة فالتطبيق حالياً.',
        found: false,
        topic: 'expenses_empty'
      };
    }
    const topExp = [...expenses]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 5)
      .map((e) => `• ${e.name}: ${fmt(e.amount, sym)} (${e.date})`)
      .join('\n');
    return {
      reply: `إجمالي المصاريف المسجلة: ${fmt(totals.totalExpenses, sym)} (${expenses.length} عملية).\nآخر المصاريف:\n${topExp}`,
      found: true,
      topic: 'expenses'
    };
  }

  // 27. Shift / Drawer Cash (الكيس / الصندوق / الشيفت)
  if (/(الكيس|الصندوق|الشيفت|عنده|درج|caisse|shift)/.test(q)) {
    if (!snapshot.currentShift) {
      return {
        reply: 'ما كاين حتى شيفت/كيس مفتوح ومُسجل فالتطبيق دابا.',
        found: false,
        topic: 'shift_empty'
      };
    }
    const sh = snapshot.currentShift;
    return {
      reply: `حالة الكيس الحالي (#${sh.shiftNumber}):\n• الكاشير: ${sh.cashierName}\n• رصيد البداية: ${fmt(sh.startingCash || 0, sym)}\n• المتوقع فالكيس: ${fmt(sh.expectedCash || 0, sym)}\n• مبيعات نقداً: ${fmt(sh.totalCashSales || 0, sym)}`,
      found: true,
      topic: 'shift'
    };
  }

  // 28. Sales & Profit (بعت / مداخيل / أرباح / اليوم)
  if (/(بعت|مبيعات|مداخيل|ربح|الارباح|ارباح|اليوم|شحال دخل|chiffre|vente|profit|recette)/.test(q)) {
    if (completedOrders.length === 0) {
      return {
        reply: 'ما كايناش مبيعات مسجلة فالتطبيق حالياً.',
        found: false,
        topic: 'sales_empty'
      };
    }
    const asksToday = /(اليوم|دابا|aujourd)/.test(q);
    if (asksToday) {
      if (totals.todayOrdersCount === 0) {
        return {
          reply: `ما كايناش مبيعات مسجلة اليوم. (الإجمالي المسجل فالتطبيق: ${fmt(totals.totalRevenue, sym)}، والربح: ${fmt(totals.totalProfit, sym)} على ${totals.ordersCount} بيعة).`,
          found: true,
          topic: 'sales_today_empty'
        };
      }
      return {
        reply: `مبيعات اليوم (من التطبيق):\n• عدد الطلبيات: ${totals.todayOrdersCount}\n• المداخيل: ${fmt(totals.todayRevenue, sym)}\n• الربح الصافي: ${fmt(totals.todayProfit, sym)}\n• (الإجمالي العام: ${fmt(totals.totalRevenue, sym)} | الربح العام: ${fmt(totals.totalProfit, sym)})`,
        found: true,
        topic: 'sales_today'
      };
    }
    const avgBasket = totals.ordersCount > 0 ? totals.totalRevenue / totals.ordersCount : 0;
    return {
      reply: `ملخص المبيعات والأرباح المسجلة فالتطبيق:\n• عدد الطلبيات: ${totals.ordersCount}\n• إجمالي المبيعات: ${fmt(totals.totalRevenue, sym)}\n• إجمالي الربح: ${fmt(totals.totalProfit, sym)}\n• متوسط السلة: ${fmt(avgBasket, sym)}\n• المصاريف المسجلة: ${fmt(totals.totalExpenses, sym)}`,
      found: true,
      topic: 'sales_summary'
    };
  }

  // 29. General store overview / count of products
  if (/(شحال من منتج|عدد المنتجات|ملخص|الحاله|overview|resume)/.test(q)) {
    return {
      reply: `ملخص المتجر (من المعطيات المحلية فالتطبيق):\n• المنتجات: ${totals.productsCount} (نافذ: ${totals.outOfStockCount} · قليل: ${totals.lowStockCount})\n• المبيعات: ${fmt(totals.totalRevenue, sym)} (${totals.ordersCount} بيعة)\n• الأرباح: ${fmt(totals.totalProfit, sym)}\n• الزبناء: ${totals.customersCount} | الكريدي: ${fmt(totals.totalCredit, sym)}\n• المصاريف: ${fmt(totals.totalExpenses, sym)}`,
      found: true,
      topic: 'overview',
      suggestedAction: { label: 'افتح الملخص الرئيسي', tab: 'home_summary' }
    };
  }

  // 30. Mandatory local search across ALL product fields BEFORE ever reporting not found!
  const fallbackKeywords = extractSearchQueryKeywords(rawQ) || rawQ;
  const fallbackSearch = searchProductsLocal(
    (snapshot.products || []) as Array<Partial<Product> & Record<string, unknown>>,
    (snapshot.categories || []) as Array<Partial<Category> & Record<string, unknown>>,
    { query: fallbackKeywords },
    { source: 'LocalAppDB:kadi_db.products' }
  );
  const fallbackReceipt: LocalToolReceipt = {
    tool: 'search_products',
    source: fallbackSearch.source,
    total_scanned: fallbackSearch.total_scanned,
    total_matched: fallbackSearch.total_matched,
    args: fallbackSearch.criteria_used
  };

  if (fallbackSearch.total_matched > 0) {
    return {
      reply: formatLocalSearchProductsReply(fallbackSearch, { currencySymbol: sym, maxDisplay: 25 }),
      found: true,
      topic: 'product_local_fallback_match',
      suggestedAction: { label: 'افتح المخزون والمنتجات للتعديل يدوياً', tab: 'inventory' },
      toolsUsed: [fallbackReceipt],
      localSearchResult: fallbackSearch
    };
  }

  return {
    reply:
      `قلبت محلياً وما لقيت حتى نتيجة (تم فحص ${fallbackSearch.total_scanned} منتوج في قاعدة البيانات المحلية بـ «${fallbackKeywords}» — ما كايناش هاد المعلومة مسجلة).\n` +
      'تقدر تسولني أوفلاين على: السلعة اللي ما عندهاش ثمن الشراء، اللي ما عندهاش صورة، اللي ما عندهاش باركود، اللي الكمية ديالها 0، أي منتج بالاسم أو الكود بار، المبيعات والأرباح، الزبناء والكريدي، المصاريف والمستحقات، الموردين، طلبات الموقع، منشورات صفحة فيسبوك، ودن الحانوت، الضريبة CPU، الزكاة، الفروع، الكيس، الموظفين، أو الإعدادات.',
    found: false,
    topic: 'not_found',
    toolsUsed: [fallbackReceipt],
    localSearchResult: fallbackSearch
  };
}
