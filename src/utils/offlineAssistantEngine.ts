import type {
  Category,
  CreditTransaction,
  Customer,
  Expense,
  Order,
  Product,
  Shift,
  Supplier,
  SupplierInvoice
} from '../types';
import { computeStoreIntelligenceReport } from './storeIntelligenceEngine';
import type { SupabaseStoreMetrics } from './supabaseAssistantData';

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
  currencySymbol?: string;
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

/**
 * Answers any store question offline directly from the app's recorded data.
 * Never fabricates missing information — explicitly responds "ما كايناش" if not recorded.
 */
export function answerQuestionOfflineFromAppData(
  question: string,
  snapshot: LocalStoreSnapshot
): { reply: string; found: boolean; topic: string } {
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
  const totals = computeLocalStoreTotals(snapshot);

  // Check if user asks about specific entity not recorded (barcode or named lookup)
  const barcodeMatch = rawQ.match(/\b\d{6,14}\b/);
  if (barcodeMatch) {
    const code = barcodeMatch[0];
    const prod = activeProducts.find((p) => (p.barcode || '').trim() === code);
    if (!prod) {
      return {
        reply: `ما كايناش سلعة مسجلة بهاد الكود بار (${code}) فالتطبيق.`,
        found: false,
        topic: 'barcode_not_found'
      };
    }
    const margin = Number(prod.price || 0) - Number(prod.costPrice || 0);
    return {
      reply: `السلعة المسجلة بالكود بار ${code}:\n• الاسم: ${prod.name}\n• ثمن البيع: ${fmt(prod.price, sym)}\n• ثمن الشراء: ${fmt(prod.costPrice, sym)}\n• الهامش: ${fmt(margin, sym)}\n• المخزون الحالي: ${prod.stock} ${prod.unitType || ''}`,
      found: true,
      topic: 'product_barcode'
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

  // 9. Low stock / Out of stock (قربات تسالي / سالات / المخزون)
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

  // 10. Suppliers & Invoices (الموردين / فواتير الشراء) — checked BEFORE credit so "الموردين" never matches "دين"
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

  // 11. Credit & Customers (كريدي / ديون / زبائن)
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

  // 12. Expenses (المصاريف)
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

  // 13. Shift / Drawer Cash (الكيس / الصندوق / الشيفت)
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

  // 14. Sales & Profit (بعت / مداخيل / أرباح / اليوم)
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

  // 15. General store overview / count of products
  if (/(شحال من منتج|عدد المنتجات|ملخص|الحاله|overview|resume)/.test(q)) {
    return {
      reply: `ملخص المتجر (من المعطيات المحلية فالتطبيق):\n• المنتجات: ${totals.productsCount} (نافذ: ${totals.outOfStockCount} · قليل: ${totals.lowStockCount})\n• المبيعات: ${fmt(totals.totalRevenue, sym)} (${totals.ordersCount} بيعة)\n• الأرباح: ${fmt(totals.totalProfit, sym)}\n• الزبناء: ${totals.customersCount} | الكريدي: ${fmt(totals.totalCredit, sym)}\n• المصاريف: ${fmt(totals.totalExpenses, sym)}`,
      found: true,
      topic: 'overview'
    };
  }

  // 16. Fallback when asked about something not recorded in the app!
  return {
    reply: 'ما كايناش هاد المعلومة مسجلة فالتطبيق حالياً.\nتقدر تسولني أوفلاين على: المبيعات والأرباح، دورة الفلوس، فين يدور الربح، السلعة الحابسة، المخزون، اسم أو كود بار أي منتج، الزبناء والكريدي، المصاريف، الموردين، أو الكيس.',
    found: false,
    topic: 'not_found'
  };
}
