import {
  Branch,
  Category,
  CpuQuarterRecord,
  CreditTransaction,
  Customer,
  Expense,
  Order,
  Product,
  RemoteOrder,
  Shift,
  ShopEarRequest,
  StoreSettings,
  SupplierInvoice
} from '../types';
import { computeCustomerVisitInsight } from './customerInsights';
import { CpuPaymentAlert } from './cpuTax';
import { DueItem } from './duesLedger';
import { computeExpenseMetrics, getLocalTodayYMD, toLocalDateYMD } from './expenses';
import { getEarliestExpiryFromBatches } from './fefoBatches';
import { calculateOrderSalesMetrics } from './posLedgerMath';
import { LearnedAgentRule, getRolloutTypeForAction } from './agentSuggestionsState';
import { ZakatSummary } from './zakat';
import { findDuplicateCategoryGroups } from './categoryDuplicateUtils';

export type AgentSuggestionDomain =
  | 'inventory'
  | 'pricing'
  | 'customers'
  | 'website'
  | 'seasons'
  | 'finance';

export type AgentSafetyCategory =
  | 'merge'
  | 'delete'
  | 'price'
  | 'publish'
  | 'money'
  | 'stock'
  | 'transfer'
  | 'message';

export type AgentSuggestionActionType =
  | 'merge_duplicate_products'
  | 'merge_duplicate_categories'
  | 'fix_missing_product_data'
  | 'create_supplier_reorder'
  | 'apply_clearance_discount'
  | 'transfer_branch_stock'
  | 'adjust_product_price'
  | 'fix_overhead_loss_price'
  | 'send_credit_whatsapp'
  | 'send_winback_whatsapp'
  | 'publish_product_web'
  | 'unpublish_product_web'
  | 'renew_web_listing'
  | 'optimize_zero_conversion_listing'
  | 'fulfill_shop_ear_demand'
  | 'seasonal_prestock_plan'
  | 'peak_hour_prep_or_quiet_promo'
  | 'post_season_clearance'
  | 'pay_cpu_quarter'
  | 'pay_monthly_due'
  | 'record_zakat_reserve'
  | 'review_expense_or_cash';

export interface AgentWhyMetric {
  label: string;
  value: string;
}

export interface AgentConfidenceInfo {
  score: number; // 0..100
  level: 'high' | 'medium' | 'review';
  label: string;
  basis: string;
}

export interface AgentSuggestion {
  id: string;
  domain: AgentSuggestionDomain;
  ruleNumber: number; // 1..15+
  priorityScore: number; // higher shows first
  safetyCategory: AgentSafetyCategory;
  requiresExplicitConfirm: true;
  reversible: boolean;
  actionType: AgentSuggestionActionType;
  whatTitle: string;
  whatDetail: string;
  whySummary: string;
  whyMetrics: AgentWhyMetric[];
  whyFormula: string;
  expectedGainText: string;
  expectedGainAmount: number;
  expectedGainUnit: 'money' | 'units' | 'risk' | 'compliance';
  confidence: AgentConfidenceInfo;
  executeLabel: string;
  targetProductId?: string;
  targetCustomerId?: string;
  payload: Record<string, unknown>;
}

export interface AgentEngineInput {
  products: Product[];
  categories: Category[];
  orders: Order[];
  customers: Customer[];
  creditTransactions: CreditTransaction[];
  expenses: Expense[];
  branches: Branch[];
  supplierInvoices: SupplierInvoice[];
  shopEarRequests: ShopEarRequest[];
  remoteOrders: RemoteOrder[];
  cpuRecords: CpuQuarterRecord[];
  cpuAlerts: CpuPaymentAlert[];
  zakatSummary: ZakatSummary;
  dues: DueItem[];
  currentShift: Shift;
  settings: StoreSettings;
  currencySymbol: string;
  learnedRules?: LearnedAgentRule[];
  now?: Date;
}

export const AGENT_DOMAIN_META: Record<
  AgentSuggestionDomain,
  { id: AgentSuggestionDomain; labelAr: string; labelFr: string; labelEn: string }
> = {
  inventory: {
    id: 'inventory',
    labelAr: 'السلعة والمخزون',
    labelFr: 'Stock & Marchandises',
    labelEn: 'Stock & Goods'
  },
  pricing: {
    id: 'pricing',
    labelAr: 'الثمن والربح',
    labelFr: 'Prix & Marges',
    labelEn: 'Pricing & Profit'
  },
  customers: {
    id: 'customers',
    labelAr: 'الزبناء والكريدي',
    labelFr: 'Clients & Crédits',
    labelEn: 'Customers & Credit'
  },
  website: {
    id: 'website',
    labelAr: 'الموقع والنشر',
    labelFr: 'Site Web & Publication',
    labelEn: 'Website & Publishing'
  },
  seasons: {
    id: 'seasons',
    labelAr: 'المواسم والذروة',
    labelFr: 'Saisons & Heures de pointe',
    labelEn: 'Seasons & Peak Hours'
  },
  finance: {
    id: 'finance',
    labelAr: 'الفلوس والضرائب والزكاة',
    labelFr: 'Finances, CPU & Zakat',
    labelEn: 'Money, Taxes & Zakat'
  }
};

function fmtMoney(amount: number, currency: string): string {
  const clean = Number.isFinite(amount) ? amount : 0;
  return `${clean.toFixed(clean % 1 === 0 ? 0 : 2)} ${currency}`;
}

function roundNicePrice(val: number): number {
  if (!Number.isFinite(val) || val <= 0) return 1;
  if (val < 10) return Number((Math.ceil(val * 4) / 4).toFixed(2));
  if (val < 100) return Number((Math.ceil(val * 2) / 2).toFixed(2));
  return Math.ceil(val);
}

function normalizeNameKey(name: string): string {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\s\-_./]+/g, ' ')
    .trim();
}

function normalizeBarcodeKey(code?: string): string {
  return String(code || '')
    .trim()
    .replace(/[\s\-_]+/g, '')
    .toLowerCase();
}

function buildConfidence(score: number, basis: string): AgentConfidenceInfo {
  const clamped = Math.max(35, Math.min(98, Math.round(score)));
  if (clamped >= 80) {
    return {
      score: clamped,
      level: 'high',
      label: `ثقة عالية (${clamped}%)`,
      basis
    };
  }
  if (clamped >= 60) {
    return {
      score: clamped,
      level: 'medium',
      label: `ثقة متوسطة (${clamped}%)`,
      basis
    };
  }
  return {
    score: clamped,
    level: 'review',
    label: `تحتاج مراجعة (${clamped}%)`,
    basis
  };
}

function resolveSupplierForProduct(
  product: Product,
  categoryName: string,
  invoices: SupplierInvoice[]
): { name: string; phone?: string } {
  const pLower = product.name.trim().toLowerCase();
  for (let i = invoices.length - 1; i >= 0; i--) {
    const inv = invoices[i];
    const matched = inv.itemsSummary?.some((it) => {
      const iLower = (it.productName || '').trim().toLowerCase();
      return iLower && (iLower.includes(pLower) || pLower.includes(iLower));
    });
    if (matched) {
      return { name: inv.supplierName, phone: inv.supplierPhone };
    }
  }
  return {
    name: categoryName ? `مورد ${categoryName}` : 'المورد المعتاد'
  };
}

function hasAnyProductImage(p: Product): boolean {
  return Boolean(
    (p.image && p.image.trim()) ||
      (p.imageUrl && p.imageUrl.trim()) ||
      (p.image_url && p.image_url.trim()) ||
      (p.localImagePath && p.localImagePath.trim()) ||
      (p.imageBase64 && p.imageBase64.trim())
  );
}

interface ProductOrderStats {
  qty7d: number;
  qty30d: number;
  qtyPrev30d: number; // 31..60d ago
  qtySameSeasonLastYear: number;
  sales30d: number;
  profit30d: number;
  totalQtyAll: number;
  lastSoldAtMs: number;
}

export function generateAgentSuggestions(input: AgentEngineInput): AgentSuggestion[] {
  const now = input.now ?? new Date();
  const nowMs = now.getTime();
  const currency = input.currencySymbol || 'DH';
  const activeProducts = input.products.filter((p) => !p.deleted);
  const categoryMap = new Map<string, Category>();
  input.categories.forEach((c) => categoryMap.set(c.id, c));

  const validOrders = input.orders.filter((o) => o.status !== 'refunded' && !o.isEmergencyOvertime);

  // Measure real store history depth
  let earliestOrderMs = nowMs;
  let totalSalesAll = 0;
  const hourlyCounts = new Array<number>(24).fill(0);
  const hourlySkuQty: Array<Map<string, number>> = Array.from({ length: 24 }, () => new Map());
  const orderDaySet = new Set<string>();
  const productStatsMap = new Map<string, ProductOrderStats>();

  const getOrInitStats = (pid: string): ProductOrderStats => {
    let st = productStatsMap.get(pid);
    if (!st) {
      st = {
        qty7d: 0,
        qty30d: 0,
        qtyPrev30d: 0,
        qtySameSeasonLastYear: 0,
        sales30d: 0,
        profit30d: 0,
        totalQtyAll: 0,
        lastSoldAtMs: 0
      };
      productStatsMap.set(pid, st);
    }
    return st;
  };

  // Upcoming 30-day calendar window one year ago (for seasonal prestocking)
  const lastYearStartMs = new Date(
    now.getFullYear() - 1,
    now.getMonth(),
    now.getDate()
  ).getTime();
  const lastYearEndMs = lastYearStartMs + 30 * 86400000;

  validOrders.forEach((o) => {
    const dt = new Date(o.date);
    const ms = dt.getTime();
    if (Number.isNaN(ms)) return;
    if (ms < earliestOrderMs) earliestOrderMs = ms;

    const ymd = toLocalDateYMD(dt);
    if (ymd) orderDaySet.add(ymd);

    const netOrder = calculateOrderSalesMetrics(o).amount;
    totalSalesAll += netOrder;

    const ageDays = (nowMs - ms) / 86400000;
    const hour = dt.getHours();
    if (ageDays <= 30) {
      hourlyCounts[hour] += 1;
    }

    (o.items || []).forEach((it) => {
      const pid = it.productId || '';
      if (!pid) return;
      const qty = Math.max(0, Number(it.quantity) || 0);
      if (qty <= 0) return;
      const st = getOrInitStats(pid);
      st.totalQtyAll += qty;
      if (ms > st.lastSoldAtMs) st.lastSoldAtMs = ms;

      const lineRev = Number(it.total) || qty * (Number(it.price) || 0);
      const lineCost = qty * (Number(it.costPrice) || 0);
      if (ageDays <= 7) st.qty7d += qty;
      if (ageDays <= 30) {
        st.qty30d += qty;
        st.sales30d += lineRev;
        st.profit30d += lineRev - lineCost;
        const map = hourlySkuQty[hour];
        map.set(pid, (map.get(pid) || 0) + qty);
      } else if (ageDays <= 60) {
        st.qtyPrev30d += qty;
      }
      if (ms >= lastYearStartMs && ms <= lastYearEndMs) {
        st.qtySameSeasonLastYear += qty;
      }
    });
  });

  const activeHistoryDays = Math.max(1, orderDaySet.size);
  const observationWindowDays = Math.max(
    1,
    Math.min(30, Math.ceil((nowMs - earliestOrderMs) / 86400000) || 1)
  );

  const suggestions: AgentSuggestion[] = [];

  // =========================================================================
  // 1. السلعة والمخزون: دمج مكرر، تصحيح اسم أو صورة أو كود بار ناقص
  // =========================================================================
  const byBarcode = new Map<string, Product[]>();
  const byName = new Map<string, Product[]>();
  activeProducts.forEach((p) => {
    const bk = normalizeBarcodeKey(p.barcode);
    if (bk && bk.length >= 4) {
      const list = byBarcode.get(bk) || [];
      list.push(p);
      byBarcode.set(bk, list);
    }
    const nk = normalizeNameKey(p.name);
    if (nk && nk.length >= 3) {
      const list = byName.get(nk) || [];
      list.push(p);
      byName.set(nk, list);
    }
  });

  const seenDuplicatePairs = new Set<string>();
  const addDuplicateGroup = (group: Product[], matchReason: 'barcode' | 'name') => {
    if (group.length < 2) return;
    const sorted = [...group].sort((a, b) => {
      const scoreA =
        (a.published ? 10 : 0) +
        (hasAnyProductImage(a) ? 5 : 0) +
        (a.soldCount || 0) +
        (a.stock > 0 ? 2 : 0);
      const scoreB =
        (b.published ? 10 : 0) +
        (hasAnyProductImage(b) ? 5 : 0) +
        (b.soldCount || 0) +
        (b.stock > 0 ? 2 : 0);
      return scoreB - scoreA;
    });
    const keep = sorted[0];
    const drop = sorted[1];
    const pairKey = [keep.id, drop.id].sort().join(':');
    if (seenDuplicatePairs.has(pairKey)) return;
    seenDuplicatePairs.add(pairKey);

    const combinedStock = Number(((keep.stock || 0) + (drop.stock || 0)).toFixed(2));
    const mergedValue = Number(
      (Math.max(0, drop.stock || 0) * (keep.price || drop.price || 0)).toFixed(2)
    );

    suggestions.push({
      id: `dup-merge:${pairKey}`,
      domain: 'inventory',
      ruleNumber: 1,
      priorityScore: matchReason === 'barcode' ? 92 : 84,
      safetyCategory: 'merge',
      requiresExplicitConfirm: true,
      reversible: true,
      actionType: 'merge_duplicate_products',
      whatTitle: `دمج منتج مكرر: ${keep.name}`,
      whatDetail: `يوجد بطاقتان متطابقتان (${matchReason === 'barcode' ? 'نفس الكود بار' : 'نفس الاسم'}). الدمج يجمع المخزون (${keep.stock} + ${drop.stock} = ${combinedStock}) ويحتفظ بالأكمل.`,
      whySummary: `${matchReason === 'barcode' ? `كود بار مشترك (${keep.barcode})` : 'اسم متطابق'} · مخزون البطاقة 1: ${keep.stock} · مخزون البطاقة 2: ${drop.stock}`,
      whyMetrics: [
        { label: 'سبب التطابق', value: matchReason === 'barcode' ? `باركود ${keep.barcode}` : 'تطابق تام في الاسم' },
        { label: 'البطاقة الرئيسية', value: `${keep.name} (${keep.stock} في المخزون · ${keep.price} ${currency})` },
        { label: 'البطاقة المكررة', value: `${drop.name} (${drop.stock} في المخزون · ${drop.price} ${currency})` },
        { label: 'المخزون بعد الدمج', value: `${combinedStock} وحدة` }
      ],
      whyFormula: 'المخزون الموحد = مخزون البطاقة الرئيسية + مخزون البطاقة المكررة مع نقل الصورة والباركود الأفضل',
      expectedGainText: `توحيد المخزون (${combinedStock} وحدة) ومنع خطأ الجرد وازدواج الكاتالوج`,
      expectedGainAmount: mergedValue,
      expectedGainUnit: 'units',
      confidence: buildConfidence(matchReason === 'barcode' ? 95 : 83, matchReason === 'barcode' ? 'تطابق الكود بار 100%' : 'تطابق الاسم القياسي'),
      executeLabel: 'مراجعة والدمج',
      targetProductId: keep.id,
      payload: {
        keepId: keep.id,
        dropId: drop.id,
        keepName: keep.name,
        dropName: drop.name,
        combinedStock,
        keepPrice: keep.price,
        dropPrice: drop.price,
        keepBarcode: keep.barcode || drop.barcode || ''
      }
    });
  };

  byBarcode.forEach((grp) => addDuplicateGroup(grp, 'barcode'));
  byName.forEach((grp) => addDuplicateGroup(grp, 'name'));

  // Duplicate or similar categories advice (with safe one-confirm merge)
  const dupCategoryGroups = findDuplicateCategoryGroups(input.categories, activeProducts);
  dupCategoryGroups.forEach((group) => {
    const keepMember =
      group.members.find((m) => m.category.id === group.recommendedKeepId) || group.members[0];
    const sourceMembers = group.members.filter((m) => m.category.id !== keepMember.category.id);
    if (!keepMember || sourceMembers.length === 0) return;

    const movedCount = sourceMembers.reduce((sum, m) => sum + m.productCount, 0);
    const sourceNames = sourceMembers.map((m) => m.category.name).join('، ');

    suggestions.push({
      id: `cat-dup-merge:${group.id}`,
      domain: 'inventory',
      ruleNumber: 1,
      priorityScore: group.reason === 'exact' ? 86 : 77,
      safetyCategory: 'merge',
      requiresExplicitConfirm: true,
      reversible: true,
      actionType: 'merge_duplicate_categories',
      whatTitle: `دمج أقسام متكررة داخل: ${keepMember.category.name}`,
      whatDetail: `لقينا ${group.members.length} أقسام متشابهة (${sourceNames} ← ${keepMember.category.name}). الدمج كينقل ${movedCount} منتج للقسم الرئيسي بلا ما تضيع حتى سلعة ولا صورة.`,
      whySummary: `${group.reasonLabelAr} (${group.confidence}%) · مجموع المنتجات بعد الدمج: ${group.totalProducts}`,
      whyMetrics: [
        { label: 'سبب التنبيه', value: group.reasonLabelAr },
        { label: 'القسم الرئيسي المقترح', value: `${keepMember.category.name} (${keepMember.productCount} منتج)` },
        { label: 'الأقسام اللي غادي تندمج', value: sourceMembers.map((m) => `${m.category.name} (${m.productCount})`).join(' · ') },
        { label: 'المنتجات المنقولة', value: `${movedCount} منتج` }
      ],
      whyFormula: 'نقل جميع منتجات الأقسام المكررة للقسم الرئيسي مع الحفاظ على الصور والأسماء الفرنسية الناقصة',
      expectedGainText: `تنظيم الكاتالوج وتجميع ${group.totalProducts} منتج تحت قسم موحد واحد`,
      expectedGainAmount: movedCount,
      expectedGainUnit: 'units',
      confidence: buildConfidence(group.confidence, group.reasonLabelAr),
      executeLabel: 'مراجعة ودمج الأقسام',
      payload: {
        keepId: keepMember.category.id,
        keepName: keepMember.category.name,
        sourceIds: sourceMembers.map((m) => m.category.id),
        sourceNames,
        movedCount,
        totalProducts: group.totalProducts,
        reasonLabelAr: group.reasonLabelAr
      }
    });
  });

  // Missing product data (barcode / image / weak short name)
  const missingDataCandidates = activeProducts
    .map((p) => {
      const missingBarcode = !p.barcode || !p.barcode.trim();
      const missingImage = !hasAnyProductImage(p);
      const shortName = !p.name || p.name.trim().length < 3;
      const missingCount = (missingBarcode ? 1 : 0) + (missingImage ? 1 : 0) + (shortName ? 1 : 0);
      return { product: p, missingBarcode, missingImage, shortName, missingCount };
    })
    .filter((x) => x.missingCount > 0 && (x.product.stock > 0 || x.product.published))
    .sort((a, b) => b.missingCount - a.missingCount || (b.product.soldCount || 0) - (a.product.soldCount || 0))
    .slice(0, 5);

  missingDataCandidates.forEach(({ product: p, missingBarcode, missingImage, shortName }) => {
    const missingParts: string[] = [];
    if (missingBarcode) missingParts.push('كود بار ناقص');
    if (missingImage) missingParts.push('صورة ناقصة');
    if (shortName) missingParts.push('اسم غير واضح');
    const generatedBarcode = p.barcode?.trim() || `628${String(Math.abs(p.id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7))).padStart(9, '0').slice(0, 9)}`;

    suggestions.push({
      id: `fix-meta:${p.id}`,
      domain: 'inventory',
      ruleNumber: 1,
      priorityScore: p.published ? 74 : 58,
      safetyCategory: 'stock',
      requiresExplicitConfirm: true,
      reversible: true,
      actionType: 'fix_missing_product_data',
      whatTitle: `إكمال بيانات ناقصة: ${p.name || 'منتج بدون اسم'}`,
      whatDetail: `ينقصه: ${missingParts.join(' · ')}. يمكنك تعديل الاسم أو توليد كود بار أو إضافة صورة قبل الحفظ.`,
      whySummary: `${missingParts.join(' + ')} · المخزون الحالي: ${p.stock} · السعر: ${fmtMoney(p.price, currency)}`,
      whyMetrics: [
        { label: 'المنتج', value: p.name || '—' },
        { label: 'الكود بار الحالي', value: p.barcode?.trim() || 'غير مسجل' },
        { label: 'الصورة', value: hasAnyProductImage(p) ? 'متوفرة' : 'غير متوفرة' },
        { label: 'حالة النشر', value: p.published ? 'منشور في الموقع' : 'محلي فقط' }
      ],
      whyFormula: 'اكتمال الباركود والصورة يسرع المسح بالباركود (0.2ث) ويرفع وضوح المنتج في المتجر',
      expectedGainText: 'تسريع المسح بالكاشير وتجهيز البطاقة للطباعة والنشر',
      expectedGainAmount: 1,
      expectedGainUnit: 'risk',
      confidence: buildConfidence(92, 'فحص مباشر لحقول البطاقة المحلية'),
      executeLabel: 'تصحيح البيانات',
      targetProductId: p.id,
      payload: {
        productId: p.id,
        currentName: p.name,
        suggestedName: p.name.trim(),
        currentBarcode: p.barcode || '',
        suggestedBarcode: generatedBarcode,
        missingBarcode,
        missingImage,
        shortName
      }
    });
  });

  // =========================================================================
  // 2. شراء ما قرب ينفد وهو يباع جيدا، بطلب جاهز للمورد
  // =========================================================================
  activeProducts.forEach((p) => {
    const st = productStatsMap.get(p.id);
    const qty30 = st?.qty30d || 0;
    const qty7 = st?.qty7d || 0;
    if (qty30 <= 0 && (p.soldCount || 0) <= 2) return;

    const dailyVelocity =
      qty7 >= 2
        ? Math.max(qty7 / Math.min(7, observationWindowDays), qty30 / observationWindowDays)
        : qty30 > 0
        ? qty30 / observationWindowDays
        : 0;
    if (dailyVelocity < 0.25) return; // Not fast-selling enough

    const currentStock = Math.max(0, Number(p.stock) || 0);
    const daysLeft = dailyVelocity > 0 ? currentStock / dailyVelocity : 999;
    const threshold = Math.max(1, Number(p.lowStockThreshold) || 5);
    if (daysLeft > 7 && currentStock > threshold) return;

    const target14dQty = Math.ceil(dailyVelocity * 14);
    const reorderQty = Math.max(5, target14dQty - Math.floor(currentStock));
    const unitCost = Number(p.costPrice) > 0 ? Number(p.costPrice) : Number((p.price * 0.75).toFixed(2));
    const orderCost = Number((reorderQty * unitCost).toFixed(2));
    const expectedRevenue = Number((reorderQty * Number(p.price)).toFixed(2));
    const expectedProfit = Number((expectedRevenue - orderCost).toFixed(2));

    const catName = categoryMap.get(p.categoryId)?.name || p.categoryName || '';
    const supplier = resolveSupplierForProduct(p, catName, input.supplierInvoices);
    const poMessage = `السلام عليكم${supplier.name ? ` (${supplier.name})` : ''}، نرجو تجهيز طلبية لمتجر ${input.settings.storeName || 'المحل'}:\n- ${p.name}: ${reorderQty} ${p.unitType === 'kg' ? 'كلغ' : p.unitType === 'box' ? 'كرتون' : 'وحدة'}\nشكراً.`;

    suggestions.push({
      id: `reorder:${p.id}`,
      domain: 'inventory',
      ruleNumber: 2,
      priorityScore: currentStock <= 0 ? 97 : 88 + Math.max(0, 7 - daysLeft),
      safetyCategory: 'stock',
      requiresExplicitConfirm: true,
      reversible: true,
      actionType: 'create_supplier_reorder',
      whatTitle: `طلب توريد عاجل: ${p.name} (${reorderQty} وحدة)`,
      whatDetail: `المخزون الباقي (${currentStock}) يكفي ${daysLeft < 1 ? 'أقل من يوم' : `${daysLeft.toFixed(1)} أيام`} فقط مقارنة بسرعة البيع الحالية (${dailyVelocity.toFixed(1)}/يوم).`,
      whySummary: `باع ${qty30} في آخر ${observationWindowDays} يوم (${dailyVelocity.toFixed(1)}/يوم) · المخزون الحالي: ${currentStock} · ينفد خلال ${daysLeft.toFixed(1)} يوم`,
      whyMetrics: [
        { label: 'الكمية المباعة (30 يوم)', value: `${qty30} وحدة` },
        { label: 'متوسط البيع اليومي', value: `${dailyVelocity.toFixed(2)} وحدة/يوم` },
        { label: 'المخزون المتبقي', value: `${currentStock} وحدة (حد التنبيه: ${threshold})` },
        { label: 'التغطية المتوقعة', value: `${daysLeft.toFixed(1)} يوم` },
        { label: 'المورد المقترح', value: supplier.name },
        { label: 'تكلفة الطلبية التقديرية', value: fmtMoney(orderCost, currency) }
      ],
      whyFormula: 'الطلب المقترح = (سرعة البيع اليومية × 14 يوم أمان) − المخزون الحالي',
      expectedGainText: `حماية مبيعات ${fmtMoney(expectedRevenue, currency)} (ربح صافي متوقع +${fmtMoney(expectedProfit, currency)})`,
      expectedGainAmount: Math.max(0, expectedProfit),
      expectedGainUnit: 'money',
      confidence: buildConfidence(
        qty30 >= 10 && observationWindowDays >= 7 ? 90 : 72,
        `مبني على ${qty30} مبيعة فعلية خلال ${observationWindowDays} يوم`
      ),
      executeLabel: 'مراجعة طلب المورد',
      targetProductId: p.id,
      payload: {
        productId: p.id,
        productName: p.name,
        reorderQty,
        unitCost,
        orderCost,
        supplierName: supplier.name,
        supplierPhone: supplier.phone || '',
        poMessage
      }
    });
  });

  // =========================================================================
  // 3. تخفيض أو عرض على راكد أو قريب الصلاحية قبل أن يخسر
  // =========================================================================
  const todayMidnightMs = new Date(getLocalTodayYMD() + 'T00:00:00').getTime();
  activeProducts.forEach((p) => {
    const stock = Math.max(0, Number(p.stock) || 0);
    if (stock <= 0 || p.price <= 0) return;

    const earliestExpiry = getEarliestExpiryFromBatches(p.batches) || p.expiryDate || p.expiry_date;
    if (earliestExpiry) {
      const expMs = new Date(earliestExpiry.slice(0, 10) + 'T00:00:00').getTime();
      if (!Number.isNaN(expMs)) {
        const daysToExp = Math.ceil((expMs - todayMidnightMs) / 86400000);
        if (daysToExp >= 0 && daysToExp <= 21) {
          const discountPct = daysToExp <= 5 ? 30 : daysToExp <= 10 ? 20 : 15;
          const rawPromo = p.price * (1 - discountPct / 100);
          const safeFloor = p.costPrice > 0 && daysToExp > 5 ? Math.max(p.costPrice, rawPromo) : rawPromo;
          const suggestedPrice = roundNicePrice(Math.min(p.price - 0.5, safeFloor));
          if (suggestedPrice > 0 && suggestedPrice < p.price) {
            const capitalAtRisk = Number((stock * (p.costPrice > 0 ? p.costPrice : p.price * 0.75)).toFixed(2));
            const recoveryValue = Number((stock * suggestedPrice).toFixed(2));
            suggestions.push({
              id: `clearance-exp:${p.id}`,
              domain: 'inventory',
              ruleNumber: 3,
              priorityScore: daysToExp <= 5 ? 96 : 85,
              safetyCategory: 'price',
              requiresExplicitConfirm: true,
              reversible: true,
              actionType: 'apply_clearance_discount',
              whatTitle: `تخفيض عاجل (${discountPct}%-) لقرب الصلاحية: ${p.name}`,
              whatDetail: `تنتهي صلاحية ${stock} وحدة بعد ${daysToExp} يوم (${earliestExpiry.slice(0, 10)}). خفّض الثمن من ${p.price} إلى ${suggestedPrice} ${currency} لتصريفها قبل الخسارة الكاملة.`,
              whySummary: `باقي ${daysToExp} يوم على الصلاحية · ${stock} وحدة بالمخزون · رأس المال المعرض للضياع: ${fmtMoney(capitalAtRisk, currency)}`,
              whyMetrics: [
                { label: 'تاريخ انتهاء الصلاحية', value: `${earliestExpiry.slice(0, 10)} (بعد ${daysToExp} يوم)` },
                { label: 'الكمية المتبقية', value: `${stock} وحدة` },
                { label: 'السعر الحالي ← المقترح', value: `${p.price} ← ${suggestedPrice} ${currency}` },
                { label: 'رأس المال المعرض للخسارة', value: fmtMoney(capitalAtRisk, currency) }
              ],
              whyFormula: 'تخفيض استباقي 15%–30% لتسريع التصريف واسترجاع السيولة قبل انتهاء الصلاحية',
              expectedGainText: `إنقاذ سيولة بقيمة ${fmtMoney(recoveryValue, currency)} قبل الإتلاف`,
              expectedGainAmount: recoveryValue,
              expectedGainUnit: 'money',
              confidence: buildConfidence(93, `تاريخ صلاحية مسجل (${earliestExpiry.slice(0, 10)})`),
              executeLabel: 'مراجعة التخفيض',
              targetProductId: p.id,
              payload: {
                productId: p.id,
                productName: p.name,
                oldPrice: p.price,
                suggestedPrice,
                costPrice: p.costPrice,
                discountPct,
                reasonLabel: 'تخفيض قرب الصلاحية'
              }
            });
            return; // don't also emit stagnant clearance for the same SKU
          }
        }
      }
    }

    // Slow/stagnant stock (only if store has >= 14 active sales days so we don't flag a brand-new shop)
    const st = productStatsMap.get(p.id);
    if (
      activeHistoryDays >= 10 &&
      stock >= 4 &&
      (st?.qty30d || 0) === 0 &&
      p.costPrice > 0 &&
      p.price > p.costPrice * 1.15
    ) {
      const frozenCapital = Number((stock * p.costPrice).toFixed(2));
      const suggestedPrice = roundNicePrice(Math.max(p.costPrice * 1.05, p.price * 0.88));
      if (suggestedPrice < p.price) {
        suggestions.push({
          id: `clearance-slow:${p.id}`,
          domain: 'inventory',
          ruleNumber: 3,
          priorityScore: 63,
          safetyCategory: 'price',
          requiresExplicitConfirm: true,
          reversible: true,
          actionType: 'apply_clearance_discount',
          whatTitle: `تحريك سلعة راكدة: ${p.name}`,
          whatDetail: `لم تُبع خلال آخر 30 يوم رغم وجود ${stock} وحدة في الرف. عرض خفيف (${suggestedPrice} بدل ${p.price} ${currency}) يحرر ${fmtMoney(frozenCapital, currency)}.`,
          whySummary: `0 مبيعات في آخر 30 يوم · المخزون الراكد: ${stock} وحدة · رأس مال مجمد: ${fmtMoney(frozenCapital, currency)}`,
          whyMetrics: [
            { label: 'مبيعات آخر 30 يوم', value: '0 وحدة' },
            { label: 'الكمية الراكدة', value: `${stock} وحدة` },
            { label: 'التكلفة', value: fmtMoney(p.costPrice, currency) },
            { label: 'السعر الحالي ← العرض', value: `${p.price} ← ${suggestedPrice} ${currency}` }
          ],
          whyFormula: 'سعر تحفيزي يحافظ على هامش >= 5% فوق التكلفة لتحرير المخزون الراكد',
          expectedGainText: `تحرير رأس مال مجمد بقيمة ${fmtMoney(frozenCapital, currency)}`,
          expectedGainAmount: frozenCapital,
          expectedGainUnit: 'money',
          confidence: buildConfidence(76, `مر ${activeHistoryDays} يوم نشاط للمحل بصفر مبيعات لهذا الصنف`),
          executeLabel: 'مراجعة العرض',
          targetProductId: p.id,
          payload: {
            productId: p.id,
            productName: p.name,
            oldPrice: p.price,
            suggestedPrice,
            costPrice: p.costPrice,
            discountPct: Math.round(((p.price - suggestedPrice) / p.price) * 100),
            reasonLabel: 'تحريك سلعة راكدة'
          }
        });
      }
    }
  });

  // =========================================================================
  // 4. تحويل سلعة بين الفروع بدل شرائها
  // =========================================================================
  if (input.branches.length >= 2) {
    const activeBranches = input.branches.filter((b) => b.status === 'active');
    if (activeBranches.length >= 2) {
      activeProducts.forEach((p) => {
        if (!p.branchStocks) return;
        const threshold = Math.max(2, Number(p.lowStockThreshold) || 5);
        let bestSource: { branch: Branch; qty: number } | null = null;
        let worstDest: { branch: Branch; qty: number } | null = null;

        for (const b of activeBranches) {
          const bQty = Number(p.branchStocks?.[b.id] ?? 0);
          if (bQty >= Math.max(threshold * 2, 8) && (!bestSource || bQty > bestSource.qty)) {
            bestSource = { branch: b, qty: bQty };
          }
          if (bQty <= threshold && (!worstDest || bQty < worstDest.qty)) {
            worstDest = { branch: b, qty: bQty };
          }
        }

        if (bestSource && worstDest && bestSource.branch.id !== worstDest.branch.id) {
          const surplus = bestSource.qty - threshold;
          const transferQty = Math.max(1, Math.min(Math.floor(surplus / 2), Math.max(4, threshold * 2 - worstDest.qty)));
          if (transferQty >= 2) {
            const savedPurchase = Number((transferQty * (p.costPrice > 0 ? p.costPrice : p.price * 0.75)).toFixed(2));
            suggestions.push({
              id: `branch-transfer:${p.id}:${bestSource.branch.id}:${worstDest.branch.id}`,
              domain: 'inventory',
              ruleNumber: 4,
              priorityScore: 81,
              safetyCategory: 'transfer',
              requiresExplicitConfirm: true,
              reversible: true,
              actionType: 'transfer_branch_stock',
              whatTitle: `تحويل ${transferQty} من "${p.name}" من ${bestSource.branch.name} إلى ${worstDest.branch.name}`,
              whatDetail: `فرع ${bestSource.branch.name} لديه فائض (${bestSource.qty}) وفرع ${worstDest.branch.name} وصل لنقطة النقص (${worstDest.qty}) — حوّل داخلياً بدل الشراء من المورد.`,
              whySummary: `${bestSource.branch.name}: ${bestSource.qty} وحدة · ${worstDest.branch.name}: ${worstDest.qty} وحدة · توفير شراء: ${fmtMoney(savedPurchase, currency)}`,
              whyMetrics: [
                { label: `مخزون ${bestSource.branch.name}`, value: `${bestSource.qty} وحدة (فائض)` },
                { label: `مخزون ${worstDest.branch.name}`, value: `${worstDest.qty} وحدة (حد أدنى ${threshold})` },
                { label: 'كمية التحويل المقترحة', value: `${transferQty} وحدة` },
                { label: 'تكلفة الشراء الموفرة', value: fmtMoney(savedPurchase, currency) }
              ],
              whyFormula: 'نقل نصف الفائض المتاح فوق حد الأمان لسد حاجة الفرع المحتاج',
              expectedGainText: `توفير مصروف شراء فوري ${fmtMoney(savedPurchase, currency)} وتفادي نفاد الفرع`,
              expectedGainAmount: savedPurchase,
              expectedGainUnit: 'money',
              confidence: buildConfidence(91, 'أرصدة الفروع مسجلة بدقة في النظام'),
              executeLabel: 'مراجعة التحويل',
              targetProductId: p.id,
              payload: {
                productId: p.id,
                productName: p.name,
                fromBranchId: bestSource.branch.id,
                fromBranchName: bestSource.branch.name,
                toBranchId: worstDest.branch.id,
                toBranchName: worstDest.branch.name,
                quantity: transferQty,
                sourceAvailable: bestSource.qty,
                destBefore: worstDest.qty
              }
            });
          }
        }
      });
    }
  }

  // =========================================================================
  // 5. الثمن والربح: رفع ثمن ما يباع بسرعة وربحه ضعيف، خفض ثمن ما لا يباع
  // =========================================================================
  activeProducts.forEach((p) => {
    if (p.costPrice <= 0 || p.price <= 0) return;
    const st = productStatsMap.get(p.id);
    const qty30 = st?.qty30d || 0;
    const marginPct = ((p.price - p.costPrice) / p.price) * 100;
    const dailyQty = qty30 / observationWindowDays;

    // Fast mover + thin margin (but positive >0, since loss <= cost is caught by rule #6)
    if (qty30 >= 8 && dailyQty >= 0.4 && marginPct > 0 && marginPct < 12) {
      const targetPrice = roundNicePrice(Math.max(p.price + 0.5, p.costPrice / (1 - 0.14)));
      if (targetPrice > p.price && targetPrice <= p.price * 1.2) {
        const extraProfitPerUnit = targetPrice - p.price;
        const estMonthlyGain = Number((extraProfitPerUnit * qty30).toFixed(2));
        suggestions.push({
          id: `price-up:${p.id}`,
          domain: 'pricing',
          ruleNumber: 5,
          priorityScore: 79,
          safetyCategory: 'price',
          requiresExplicitConfirm: true,
          reversible: true,
          actionType: 'adjust_product_price',
          whatTitle: `رفع طفيف لثمن "${p.name}": ${p.price} ← ${targetPrice} ${currency}`,
          whatDetail: `سلعة سريعة الدوران (${qty30} في ${observationWindowDays} يوم) لكن هامشها ضعيف (${marginPct.toFixed(1)}%). رفع الثمن يرفع الهامش إلى ${(((targetPrice - p.costPrice) / targetPrice) * 100).toFixed(1)}%.`,
          whySummary: `المبيعات: ${qty30} وحدة · التكلفة: ${p.costPrice} · الثمن الحالي: ${p.price} · الهامش الحالي: ${marginPct.toFixed(1)}% فقط`,
          whyMetrics: [
            { label: 'حجم البيع (30 يوم)', value: `${qty30} وحدة (${dailyQty.toFixed(1)}/يوم)` },
            { label: 'تكلفة الشراء', value: fmtMoney(p.costPrice, currency) },
            { label: 'السعر الحالي ← المقترح', value: `${p.price} ← ${targetPrice} ${currency}` },
            { label: 'الهامش الحالي ← بعد التعديل', value: `${marginPct.toFixed(1)}% ← ${(((targetPrice - p.costPrice) / targetPrice) * 100).toFixed(1)}%` }
          ],
          whyFormula: 'الربح الإضافي الشهري المتوقع = (السعر الجديد − السعر الحالي) × مبيعات آخر 30 يوم',
          expectedGainText: `زيادة صافي الربح بـ +${fmtMoney(estMonthlyGain, currency)} شهرياً`,
          expectedGainAmount: estMonthlyGain,
          expectedGainUnit: 'money',
          confidence: buildConfidence(84, `مبني على ${qty30} عملية بيع وسعر تكلفة مسجل`),
          executeLabel: 'مراجعة تعديل الثمن',
          targetProductId: p.id,
          payload: {
            productId: p.id,
            productName: p.name,
            oldPrice: p.price,
            suggestedPrice: targetPrice,
            costPrice: p.costPrice,
            direction: 'up'
          }
        });
      }
    }

    // Slow mover + high margin -> slight drop to stimulate demand
    if (
      activeHistoryDays >= 12 &&
      qty30 === 0 &&
      (p.stock || 0) >= 3 &&
      marginPct >= 28 &&
      !suggestions.some((s) => s.id === `clearance-exp:${p.id}` || s.id === `clearance-slow:${p.id}`)
    ) {
      const targetPrice = roundNicePrice(Math.max(p.costPrice * 1.15, p.price * 0.9));
      if (targetPrice < p.price) {
        const stockRevenue = Number(((p.stock || 0) * targetPrice).toFixed(2));
        suggestions.push({
          id: `price-down:${p.id}`,
          domain: 'pricing',
          ruleNumber: 5,
          priorityScore: 60,
          safetyCategory: 'price',
          requiresExplicitConfirm: true,
          reversible: true,
          actionType: 'adjust_product_price',
          whatTitle: `تعديل تنافسي لثمن "${p.name}": ${p.price} ← ${targetPrice} ${currency}`,
          whatDetail: `هامش مرتفع (${marginPct.toFixed(0)}%) مع 0 مبيعات في آخر 30 يوم. تخفيض بسيط يبقي على ربح ${(((targetPrice - p.costPrice) / targetPrice) * 100).toFixed(0)}% وينشط الطلب.`,
          whySummary: `0 مبيعات · الهامش الحالي: ${marginPct.toFixed(0)}% · المخزون: ${p.stock} وحدة`,
          whyMetrics: [
            { label: 'المبيعات (30 يوم)', value: '0 وحدة' },
            { label: 'الهامش الحالي', value: `${marginPct.toFixed(1)}%` },
            { label: 'السعر الحالي ← المقترح', value: `${p.price} ← ${targetPrice} ${currency}` }
          ],
          whyFormula: 'خفض 10% من السعر مع ضمان بقاء الهامش >= 15% فوق التكلفة',
          expectedGainText: `تنشيط بيع مخزون بقيمة ${fmtMoney(stockRevenue, currency)}`,
          expectedGainAmount: stockRevenue,
          expectedGainUnit: 'money',
          confidence: buildConfidence(73, `${activeHistoryDays} يوم مبيعات بصفر طلب على هذا الصنف`),
          executeLabel: 'مراجعة تعديل الثمن',
          targetProductId: p.id,
          payload: {
            productId: p.id,
            productName: p.name,
            oldPrice: p.price,
            suggestedPrice: targetPrice,
            costPrice: p.costPrice,
            direction: 'down'
          }
        });
      }
    }
  });

  // =========================================================================
  // 6. تنبيه منتج يباع بالخسارة بعد المصاريف
  // =========================================================================
  const expMetrics = computeExpenseMetrics(input.expenses);
  const operatingOverheadRatio =
    totalSalesAll > 0 && expMetrics.operatingAllTimeTotal > 0
      ? Math.min(0.35, expMetrics.operatingAllTimeTotal / totalSalesAll)
      : 0;

  activeProducts.forEach((p) => {
    if (p.costPrice <= 0 || p.price <= 0) return;
    const allocatedOverheadPerUnit = Number((p.price * operatingOverheadRatio).toFixed(2));
    const netAfterExpenses = Number((p.price - p.costPrice - allocatedOverheadPerUnit).toFixed(2));
    const isRawLoss = p.price <= p.costPrice;
    const isOverheadLoss = netAfterExpenses < 0 && operatingOverheadRatio > 0;
    if (!isRawLoss && !isOverheadLoss) return;

    const st = productStatsMap.get(p.id);
    const qty30 = st?.qty30d || 0;
    const denom = Math.max(0.5, 1 - operatingOverheadRatio - 0.08);
    const safeBreakEvenPrice = roundNicePrice(p.costPrice / denom);
    const estMonthlyLossPrevented = Number(
      (Math.abs(netAfterExpenses) * Math.max(1, qty30 || p.stock || 5)).toFixed(2)
    );

    suggestions.push({
      id: `loss-overhead:${p.id}`,
      domain: 'pricing',
      ruleNumber: 6,
      priorityScore: isRawLoss ? 98 : 89,
      safetyCategory: 'price',
      requiresExplicitConfirm: true,
      reversible: true,
      actionType: 'fix_overhead_loss_price',
      whatTitle: isRawLoss
        ? `بيع بخسارة مباشرة: ${p.name}`
        : `بيع بالخسارة بعد المصاريف: ${p.name}`,
      whatDetail: isRawLoss
        ? `ثمن البيع (${p.price} ${currency}) أقل من أو يساوي ثمن الشراء (${p.costPrice} ${currency}). السعر المقترح للتوازن والربح: ${safeBreakEvenPrice} ${currency}.`
        : `رغم أن الثمن (${p.price}) فوق الشراء (${p.costPrice})، إلا أن حصة المصاريف (${(operatingOverheadRatio * 100).toFixed(1)}% = ${allocatedOverheadPerUnit} ${currency}) تجعل كل وحدة تخسر ${Math.abs(netAfterExpenses).toFixed(2)} ${currency}.`,
      whySummary: `الشراء: ${p.costPrice} + حصة مصاريف: ${allocatedOverheadPerUnit} (${(operatingOverheadRatio * 100).toFixed(1)}%) = ${Number(p.costPrice + allocatedOverheadPerUnit).toFixed(2)} > البيع ${p.price}`,
      whyMetrics: [
        { label: 'ثمن الشراء', value: fmtMoney(p.costPrice, currency) },
        { label: 'نسبة مصاريف التشغيل من المبيعات', value: `${(operatingOverheadRatio * 100).toFixed(1)}%` },
        { label: 'نصيب الوحدة من المصاريف', value: fmtMoney(allocatedOverheadPerUnit, currency) },
        { label: 'صافي الربح/الخسارة للوحدة', value: `${netAfterExpenses >= 0 ? '+' : ''}${fmtMoney(netAfterExpenses, currency)}` },
        { label: 'ثمن البيع السليم المقترح (+8%)', value: fmtMoney(safeBreakEvenPrice, currency) }
      ],
      whyFormula: 'الربح الصافي = ثمن البيع − ثمن الشراء − (ثمن البيع × نسبة مصاريف التشغيل)',
      expectedGainText: `وقف نزيف خسارة بمقدار ${fmtMoney(estMonthlyLossPrevented, currency)}`,
      expectedGainAmount: estMonthlyLossPrevented,
      expectedGainUnit: 'money',
      confidence: buildConfidence(isRawLoss ? 97 : 86, 'محسوب مباشرة من أسعار الشراء ومصاريف التشغيل الفعلية'),
      executeLabel: 'مراجعة وتصحيح الثمن',
      targetProductId: p.id,
      payload: {
        productId: p.id,
        productName: p.name,
        oldPrice: p.price,
        suggestedPrice: safeBreakEvenPrice,
        costPrice: p.costPrice,
        overheadPct: Number((operatingOverheadRatio * 100).toFixed(1)),
        netPerUnit: netAfterExpenses
      }
    });
  });

  // =========================================================================
  // 7. الزبناء والكريدي: رسالة واتساب جاهزة لدين قديم، أراجعها قبل الإرسال
  // =========================================================================
  const lastTxByCustomer = new Map<string, number>();
  const lastDebtByCustomer = new Map<string, number>();
  input.creditTransactions.forEach((tx) => {
    const ms = new Date(tx.date).getTime();
    if (Number.isNaN(ms)) return;
    const prev = lastTxByCustomer.get(tx.customerId) || 0;
    if (ms > prev) lastTxByCustomer.set(tx.customerId, ms);
    if (tx.type === 'debt') {
      const prevD = lastDebtByCustomer.get(tx.customerId) || 0;
      if (ms > prevD) lastDebtByCustomer.set(tx.customerId, ms);
    }
  });

  input.customers.forEach((c) => {
    const bal = Math.max(0, Number(c.balance) || 0);
    if (bal <= 0) return;
    const refMs = lastTxByCustomer.get(c.id) || lastDebtByCustomer.get(c.id) || 0;
    const daysOld = refMs > 0 ? Math.floor((nowMs - refMs) / 86400000) : 0;
    if (daysOld < 14 && !(c.creditLimit && c.creditLimit > 0 && bal >= c.creditLimit)) return;

    const storeTitle = input.settings.storeName || 'المتجر';
    const messageDraft = `السلام عليكم السي ${c.name}، نتمنى تكون بخير.\nتذكير ودي من ${storeTitle}: باقي عليك رصيد الكريدي بمبلغ ${fmtMoney(bal, currency)}${daysOld > 0 ? ` منذ ${daysOld} يوم` : ''}.\nمرحباً بك في أي وقت، شكراً لتفهمك.`;

    suggestions.push({
      id: `wa-debt:${c.id}`,
      domain: 'customers',
      ruleNumber: 7,
      priorityScore: Math.min(94, 72 + Math.floor(daysOld / 5) + (bal >= 500 ? 8 : 0)),
      safetyCategory: 'message',
      requiresExplicitConfirm: true,
      reversible: false,
      actionType: 'send_credit_whatsapp',
      whatTitle: `تذكير واتساب لدين قديم: ${c.name} (${fmtMoney(bal, currency)})`,
      whatDetail: `دين متأخر منذ ${daysOld} يوم. الرسالة جاهزة بصيغة محترمة ويمكنك تعديلها ومراجعتها قبل فتح واتساب.`,
      whySummary: `مبلغ الكريدي: ${fmtMoney(bal, currency)} · آخر حركة: منذ ${daysOld} يوم · الهاتف: ${c.phone || 'غير مسجل'}`,
      whyMetrics: [
        { label: 'الزبون', value: c.name },
        { label: 'الدين المستحق', value: fmtMoney(bal, currency) },
        { label: 'مدة التأخير', value: `${daysOld} يوم` },
        { label: 'رقم الهاتف', value: c.phone || 'يلزم إدخال رقم' }
      ],
      whyFormula: 'دين نشط >= 14 يوم بدون دفعة أو تجاوز سقف الكريدي المسموح',
      expectedGainText: `استرجاع سيولة نقدية بقيمة ${fmtMoney(bal, currency)}`,
      expectedGainAmount: bal,
      expectedGainUnit: 'money',
      confidence: buildConfidence(c.phone ? 90 : 65, c.phone ? 'دفتر الكريدي ورقم الهاتف موثقان' : 'المبلغ موثق لكن ينقص رقم الهاتف'),
      executeLabel: 'مراجعة الرسالة قبل الإرسال',
      targetCustomerId: c.id,
      payload: {
        customerId: c.id,
        customerName: c.name,
        phone: c.phone || '',
        balance: bal,
        daysOld,
        messageDraft
      }
    });
  });

  // =========================================================================
  // 8. زبون توقف عن الشراء، اقتراح تواصل أو عرض
  // =========================================================================
  input.customers.forEach((c) => {
    const storeTitle = input.settings.storeName || 'المتجر';
    const insight = computeCustomerVisitInsight(c, validOrders, storeTitle);
    if (!insight) return;
    const daysSinceLastVisit = insight.lastVisitIso
      ? Math.max(0, Math.floor((nowMs - Date.parse(insight.lastVisitIso)) / 86_400_000))
      : insight.daysSinceLastVisit;
    if (insight.visits < 2 || daysSinceLastVisit === null || daysSinceLastVisit < 21) {
      return;
    }
    const averageBasket =
      insight.visits > 0 && insight.totalSpent > 0
        ? Number((insight.totalSpent / insight.visits).toFixed(2))
        : 80;
    const messageDraft = `السلام عليكم ${c.name}، توحشناك فـ ${storeTitle}! عندنا سلع جديدة وأثمنة مناسبة، مرحباً بك فهاد الأسبوع ولك معاملة خاصة كزبون وفي.`;

    suggestions.push({
      id: `wa-winback:${c.id}`,
      domain: 'customers',
      ruleNumber: 8,
      priorityScore: 67,
      safetyCategory: 'message',
      requiresExplicitConfirm: true,
      reversible: false,
      actionType: 'send_winback_whatsapp',
      whatTitle: `استرجاع زبون متوقف: ${c.name} (غائب ${daysSinceLastVisit} يوم)`,
      whatDetail: `كان يزور المحل بانتظام (${insight.visits} مرات بمعدل ${fmtMoney(averageBasket, currency)}) وتوقف منذ ${daysSinceLastVisit} يوم.`,
      whySummary: `غائب منذ ${daysSinceLastVisit} يوم · ${insight.visits} زيارات سابقة · متوسط السلة: ${fmtMoney(averageBasket, currency)}`,
      whyMetrics: [
        { label: 'آخر زيارة مسجلة', value: `منذ ${daysSinceLastVisit} يوم` },
        { label: 'عدد الزيارات السابقة', value: `${insight.visits} زيارة` },
        { label: 'متوسط سلة الزبون', value: fmtMoney(averageBasket, currency) }
      ],
      whyFormula: 'زبون متكرر (>= 2 زيارات) انقطع >= 21 يوم عن الشراء',
      expectedGainText: `استعادة إنفاق متوقع بمعدل ${fmtMoney(averageBasket, currency)} لكل زيارة`,
      expectedGainAmount: averageBasket,
      expectedGainUnit: 'money',
      confidence: buildConfidence(c.phone ? 82 : 60, `مبني على ${insight.visits} فواتير مسجلة لهذا الزبون`),
      executeLabel: 'مراجعة رسالة التواصل',
      targetCustomerId: c.id,
      payload: {
        customerId: c.id,
        customerName: c.name,
        phone: c.phone || '',
        daysSinceLastVisit,
        averageBasket,
        messageDraft
      }
    });
  });

  // =========================================================================
  // 9. الموقع والنشر: نشر منتج مطلوب غير منشور، إيقاف منشور نفد، تجديد منشور انتهى
  // =========================================================================
  activeProducts.forEach((p) => {
    const isPub = Boolean(p.is_published ?? p.published);
    const st = productStatsMap.get(p.id);
    const qty30 = st?.qty30d || p.soldCount || 0;
    const stock = Math.max(0, Number(p.stock) || 0);

    // 9a: Stop published out-of-stock product
    if (isPub && stock <= 0) {
      suggestions.push({
        id: `web-stop-oos:${p.id}`,
        domain: 'website',
        ruleNumber: 9,
        priorityScore: 91,
        safetyCategory: 'publish',
        requiresExplicitConfirm: true,
        reversible: true,
        actionType: 'unpublish_product_web',
        whatTitle: `إيقاف منتج منشور نفد من المخزون: ${p.name}`,
        whatDetail: `ما زال منشوراً في الموقع والمخزون 0. إيقافه يحرر البلاصة رقم ${p.publishSlot || '—'} ويمنع طلبات أونلاين لسلعة غير متوفرة.`,
        whySummary: `حالة الموقع: منشور · المخزون الحالي: 0 · البلاصة المحررة: ${p.publishSlot || 'غير محددة'}`,
        whyMetrics: [
          { label: 'الحالة في الموقع', value: 'منشور حالياً' },
          { label: 'المخزون المتاح', value: '0 وحدة (نافد)' },
          { label: 'رقم البلاصة', value: p.publishSlot ? `slot_${p.publishSlot}` : 'غير محدد' }
        ],
        whyFormula: 'منتج منشور بمخزون 0 يؤدي إلى إلغاء طلبات الموقع وتجربة سيئة للزبون',
        expectedGainText: 'منع طلبات متعذرة وتحرير بلاصة Cloudinary للنشر',
        expectedGainAmount: 1,
        expectedGainUnit: 'risk',
        confidence: buildConfidence(96, 'تحقق مباشر من حالة النشر والمخزون 0'),
        executeLabel: 'مراجعة إيقاف النشر',
        targetProductId: p.id,
        payload: {
          productId: p.id,
          productName: p.name,
          publishSlot: p.publishSlot
        }
      });
    }

    // 9b: Publish high-demand unpublished item with photo and stock
    if (!isPub && stock >= 3 && p.price > 0 && hasAnyProductImage(p) && qty30 >= 5) {
      const estWebValue = Number((Math.min(stock, 10) * p.price).toFixed(2));
      suggestions.push({
        id: `web-publish-hot:${p.id}`,
        domain: 'website',
        ruleNumber: 9,
        priorityScore: 76,
        safetyCategory: 'publish',
        requiresExplicitConfirm: true,
        reversible: true,
        actionType: 'publish_product_web',
        whatTitle: `نشر منتج مطلوب في الموقع: ${p.name}`,
        whatDetail: `عليه طلب جيد (${qty30} مبيعة) وصورته ومخزونه (${stock}) جاهزان، لكنه غير منشور في المتجر الإلكتروني.`,
        whySummary: `المبيعات: ${qty30} · المخزون: ${stock} · السعر: ${fmtMoney(p.price, currency)} · غير منشور`,
        whyMetrics: [
          { label: 'المبيعات المسجلة', value: `${qty30} وحدة` },
          { label: 'المخزون الجاهز', value: `${stock} وحدة` },
          { label: 'الصورة والتسعير', value: `جاهز (${fmtMoney(p.price, currency)})` }
        ],
        whyFormula: 'سلعة جاهزة بالصورة والمخزون وعليها إقبال محلي قوي تستحق الظهور أونلاين',
        expectedGainText: `فتح قناة مبيعات جديدة بقيمة مخزون ${fmtMoney(estWebValue, currency)}`,
        expectedGainAmount: estWebValue,
        expectedGainUnit: 'money',
        confidence: buildConfidence(85, `طلب فعلي (${qty30} وحدة) + صورة ومخزون جاهزان`),
        executeLabel: 'مراجعة النشر',
        targetProductId: p.id,
        payload: {
          productId: p.id,
          productName: p.name,
          price: p.price,
          stock
        }
      });
    }

    // 9c: Renew expired or stale published listing (published & had expiryDate past OR updatedAt > 14d ago while stock > 0)
    if (isPub && stock > 0) {
      const expiryStr = getEarliestExpiryFromBatches(p.batches) || p.expiryDate || p.expiry_date;
      const isExpired = expiryStr
        ? new Date(expiryStr.slice(0, 10) + 'T00:00:00').getTime() < todayMidnightMs
        : false;
      const daysSinceUpdate = p.updatedAt ? Math.floor((nowMs - p.updatedAt) / 86400000) : 0;

      if (isExpired) {
        suggestions.push({
          id: `web-renew-exp:${p.id}`,
          domain: 'website',
          ruleNumber: 9,
          priorityScore: 87,
          safetyCategory: 'publish',
          requiresExplicitConfirm: true,
          reversible: true,
          actionType: 'renew_web_listing',
          whatTitle: `تجديد أو إيقاف منشور انتهت صلاحيته: ${p.name}`,
          whatDetail: `تاريخ الصلاحية المسجل (${expiryStr?.slice(0, 10)}) انتهى والمنتج ما زال منشوراً. حدّث تاريخ الدفعة الجديدة وجدّد النشر أو أوقفه.`,
          whySummary: `منشور في الموقع · الصلاحية المسجلة: ${expiryStr?.slice(0, 10)} (منتهية) · المخزون: ${stock}`,
          whyMetrics: [
            { label: 'تاريخ الصلاحية المسجل', value: expiryStr?.slice(0, 10) || '—' },
            { label: 'المخزون الحالي', value: `${stock} وحدة` }
          ],
          whyFormula: 'تجديد بيانات الدفعة وإعادة مزامنة المنشور يمنع عرض سلعة منتهية للزبناء',
          expectedGainText: 'الحفاظ على مصداقية المتجر وتحديث بطاقة الموقع',
          expectedGainAmount: 1,
          expectedGainUnit: 'risk',
          confidence: buildConfidence(90, `تاريخ صلاحية منتهي (${expiryStr?.slice(0, 10)}) في بطاقة منشورة`),
          executeLabel: 'تحديث وتجديد المنشور',
          targetProductId: p.id,
          payload: {
            productId: p.id,
            productName: p.name,
            oldExpiryDate: expiryStr?.slice(0, 10) || '',
            suggestedExpiryDate: new Date(nowMs + 90 * 86400000).toISOString().slice(0, 10)
          }
        });
      } else if (daysSinceUpdate >= 30 && p.syncStatus === 'pending') {
        suggestions.push({
          id: `web-refresh:${p.id}`,
          domain: 'website',
          ruleNumber: 9,
          priorityScore: 62,
          safetyCategory: 'publish',
          requiresExplicitConfirm: true,
          reversible: true,
          actionType: 'renew_web_listing',
          whatTitle: `تحديث منشور قديم في الموقع: ${p.name}`,
          whatDetail: `تعديل محلي لم يُزامن منذ ${daysSinceUpdate} يوم. جدّد النشر لتحديث الثمن والمخزون على الموقع.`,
          whySummary: `تعديل محلي معلق · لم يُحدث في الموقع منذ ${daysSinceUpdate} يوم`,
          whyMetrics: [
            { label: 'حالة المزامنة', value: 'تعديل محلي معلق' },
            { label: 'الثمن والمخزون', value: `${fmtMoney(p.price, currency)} · ${stock} وحدة` }
          ],
          whyFormula: 'ضمان تطابق ثمن ومخزون الموقع مع الكاشير المحلي',
          expectedGainText: 'تطابق 100% بين الكاشير والمتجر الإلكتروني',
          expectedGainAmount: 1,
          expectedGainUnit: 'risk',
          confidence: buildConfidence(80, 'حالة syncStatus = pending لمنتج منشور'),
          executeLabel: 'مزامنة وتجديد',
          targetProductId: p.id,
          payload: {
            productId: p.id,
            productName: p.name
          }
        });
      }
    }
  });

  // =========================================================================
  // 10. منتج يشاهد كثيرا ولا يشترى: اقتراح تغيير الثمن أو الصورة أو الوصف
  // =========================================================================
  const catAvgPrice = new Map<string, { sum: number; count: number }>();
  activeProducts.forEach((p) => {
    if (p.price > 0 && p.categoryId) {
      const cur = catAvgPrice.get(p.categoryId) || { sum: 0, count: 0 };
      cur.sum += p.price;
      cur.count += 1;
      catAvgPrice.set(p.categoryId, cur);
    }
  });

  const remoteOrderedPidSet = new Set<string>();
  input.remoteOrders.forEach((ro) => {
    (ro.items || []).forEach((it) => {
      if (it.productId) remoteOrderedPidSet.add(it.productId);
    });
  });

  activeProducts.forEach((p) => {
    const isPub = Boolean(p.is_published ?? p.published);
    if (!isPub || p.stock <= 0 || p.price <= 0) return;

    const st = productStatsMap.get(p.id);
    const localSold30 = st?.qty30d || 0;
    const hasRemoteConversion = remoteOrderedPidSet.has(p.id);
    const earMentions = input.shopEarRequests.filter(
      (r) =>
        (r.productId && r.productId === p.id) ||
        normalizeNameKey(r.itemName) === normalizeNameKey(p.name)
    ).length;

    const missingDescription = !p.description || p.description.trim().length < 10;
    const missingExtraPhotos = !p.image_2 && !p.imageProduct && (!p.additionalImages || p.additionalImages.length === 0);
    const catStat = catAvgPrice.get(p.categoryId);
    const avgCatPrice = catStat && catStat.count >= 3 ? catStat.sum / catStat.count : 0;
    const overpricedVsCat = avgCatPrice > 0 && p.price > avgCatPrice * 1.2;

    if (
      !hasRemoteConversion &&
      localSold30 === 0 &&
      (earMentions > 0 || missingDescription || missingExtraPhotos || overpricedVsCat)
    ) {
      const reasons: string[] = [];
      if (earMentions > 0) reasons.push(`سُئل عنه ${earMentions} مرات`);
      if (missingDescription) reasons.push('بدون وصف مقنع');
      if (missingExtraPhotos) reasons.push('صورة واحدة فقط');
      if (overpricedVsCat) reasons.push(`أغلى من متوسط الصنف (${avgCatPrice.toFixed(1)} ${currency})`);

      const suggestedPrice =
        overpricedVsCat && p.costPrice > 0
          ? roundNicePrice(Math.max(p.costPrice * 1.12, p.price * 0.9))
          : p.price;

      suggestions.push({
        id: `web-low-conv:${p.id}`,
        domain: 'website',
        ruleNumber: 10,
        priorityScore: earMentions > 0 ? 78 : 61,
        safetyCategory: 'price',
        requiresExplicitConfirm: true,
        reversible: true,
        actionType: 'optimize_zero_conversion_listing',
        whatTitle: `منشور بلا مبيعات: حسّن بطاقة "${p.name}"`,
        whatDetail: `معروض في الموقع (${p.stock} بالمخزون) و0 طلبات أونلاين/محلية خلال 30 يوم. السبب المرجح: ${reasons.join(' · ')}.`,
        whySummary: `0 مبيعات · ${reasons.join(' · ')} · السعر الحالي: ${fmtMoney(p.price, currency)}`,
        whyMetrics: [
          { label: 'طلبات الموقع والمحل (30 يوم)', value: '0 طلبات' },
          { label: 'الوصف الحالي', value: p.description?.trim() ? p.description : 'غير مكتوب' },
          { label: 'الصور الإضافية', value: missingExtraPhotos ? 'ناقصة (صورة رئيسية فقط)' : 'متوفرة' },
          { label: 'السعر مقابل متوسط الصنف', value: avgCatPrice > 0 ? `${p.price} مقابل ${avgCatPrice.toFixed(1)} ${currency}` : fmtMoney(p.price, currency) }
        ],
        whyFormula: 'تحسين الوصف والسعر التنافسي وإضافة صور إضافية يرفع نسبة تحويل الزوار إلى مشترين',
        expectedGainText: 'رفع جاذبية البطاقة لتحويل الزيارات إلى طلبات فعلية',
        expectedGainAmount: Number((p.price * 3).toFixed(2)),
        expectedGainUnit: 'money',
        confidence: buildConfidence(earMentions > 0 ? 80 : 64, 'محسوب من سجل المنشورات والمبيعات بدون بيانات زيارات خارجية'),
        executeLabel: 'تحسين الثمن والوصف',
        targetProductId: p.id,
        payload: {
          productId: p.id,
          productName: p.name,
          oldPrice: p.price,
          suggestedPrice,
          oldDescription: p.description || '',
          suggestedDescription:
            p.description?.trim() || `${p.name} بجودة ممتازة وتوصيل سريع — متوفر الآن.`,
          missingExtraPhotos
        }
      });
    }
  });

  // =========================================================================
  // 11. ما سئل عنه في الموقع أو في ودن الحانوت ولم يوجد: اقتراح شرائه
  // =========================================================================
  const earGroups = new Map<
    string,
    {
      normalizedName: string;
      itemName: string;
      productId?: string;
      count: number;
      estimatedUnitPrice: number;
      customersCount: number;
    }
  >();

  input.shopEarRequests
    .filter((r) => r.status === 'pending')
    .forEach((r) => {
      const key = r.normalizedName || normalizeNameKey(r.itemName);
      if (!key) return;
      const existing = earGroups.get(key);
      if (existing) {
        existing.count += 1;
        if (r.customerName) existing.customersCount += 1;
      } else {
        earGroups.set(key, {
          normalizedName: key,
          itemName: r.itemName,
          productId: r.productId,
          count: 1,
          estimatedUnitPrice: Number(r.estimatedUnitPrice) || 15,
          customersCount: r.customerName ? 1 : 0
        });
      }
    });

  Array.from(earGroups.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
    .forEach((grp) => {
      const suggestedQty = Math.max(6, grp.count * 4);
      const estRevenue = Number((suggestedQty * grp.estimatedUnitPrice).toFixed(2));
      const estProfit = Number((estRevenue * 0.2).toFixed(2));
      suggestions.push({
        id: `ear-demand:${grp.normalizedName}`,
        domain: 'website',
        ruleNumber: 11,
        priorityScore: 77 + Math.min(15, grp.count * 3),
        safetyCategory: 'stock',
        requiresExplicitConfirm: true,
        reversible: false,
        actionType: 'fulfill_shop_ear_demand',
        whatTitle: `طلب زبناء غير موجود: شراء "${grp.itemName}"`,
        whatDetail: `سأل عنه الزبناء ${grp.count} ${grp.count === 1 ? 'مرة' : 'مرات'} في ودن الحانوت/الموقع ولم يجدوه. يُقترح توفير ${suggestedQty} وحدة.`,
        whySummary: `عدد الأسئلة المعلقة: ${grp.count} · الثمن المقدر: ${fmtMoney(grp.estimatedUnitPrice, currency)} · الكمية المقترحة: ${suggestedQty}`,
        whyMetrics: [
          { label: 'مرات الطلب المعلقة', value: `${grp.count} طلب` },
          { label: 'ثمن البيع التقديري', value: fmtMoney(grp.estimatedUnitPrice, currency) },
          { label: 'الكمية المقترحة للشراء', value: `${suggestedQty} وحدة` }
        ],
        whyFormula: 'الكمية المقترحة = max(6, عدد الطلبات × 4) لتغطية الطلبات الحالية والمشابهة',
        expectedGainText: `استرداد مبيعات ضائعة بقيمة ${fmtMoney(estRevenue, currency)} (ربح ~${fmtMoney(estProfit, currency)})`,
        expectedGainAmount: estProfit,
        expectedGainUnit: 'money',
        confidence: buildConfidence(grp.count >= 3 ? 90 : 75, `${grp.count} طلبات مسجلة فعلياً في ودن الحانوت`),
        executeLabel: 'تجهيز الشراء / تسجيل الوصول',
        targetProductId: grp.productId,
        payload: {
          itemName: grp.itemName,
          normalizedName: grp.normalizedName,
          productId: grp.productId,
          count: grp.count,
          suggestedQty,
          estimatedUnitPrice: grp.estimatedUnitPrice
        }
      });
    });

  // =========================================================================
  // 12. المواسم والذروة: تجهيز سلعة الموسم قبل وقته بكمية محسوبة من مبيعات الموسم الماضي
  // =========================================================================
  activeProducts.forEach((p) => {
    const st = productStatsMap.get(p.id);
    if (!st || st.qtySameSeasonLastYear < 5) return;
    const stock = Math.max(0, Number(p.stock) || 0);
    if (stock >= st.qtySameSeasonLastYear) return;

    const neededQty = Math.ceil(st.qtySameSeasonLastYear * 1.1) - Math.floor(stock);
    if (neededQty <= 0) return;
    const unitCost = p.costPrice > 0 ? p.costPrice : p.price * 0.75;
    const estProfit = Number((neededQty * Math.max(0, p.price - unitCost)).toFixed(2));

    suggestions.push({
      id: `season-prestock:${p.id}`,
      domain: 'seasons',
      ruleNumber: 12,
      priorityScore: 82,
      safetyCategory: 'stock',
      requiresExplicitConfirm: true,
      reversible: true,
      actionType: 'seasonal_prestock_plan',
      whatTitle: `تجهيز موسمي قبل الوقت: ${p.name} (+${neededQty} وحدة)`,
      whatDetail: `في نفس هذه الفترة من العام الماضي بعت ${st.qtySameSeasonLastYear} وحدة، ومخزونك الحالي ${stock} فقط. جهز ${neededQty} وحدة قبل بدء موجة الطلب.`,
      whySummary: `مبيعات نفس الشهر العام الماضي: ${st.qtySameSeasonLastYear} وحدة · المخزون الآن: ${stock} · العجز المتوقع: ${neededQty}`,
      whyMetrics: [
        { label: 'مبيعات نفس الموسم العام الماضي', value: `${st.qtySameSeasonLastYear} وحدة` },
        { label: 'المخزون الحالي', value: `${stock} وحدة` },
        { label: 'الكمية الموصى بتجهيزها (+10% أمان)', value: `${neededQty} وحدة` }
      ],
      whyFormula: 'الهدف الموسمي = مبيعات نفس النافذة من العام الماضي × 1.10 − المخزون الحالي',
      expectedGainText: `جاهزية للموسم وحماية ربح متوقع +${fmtMoney(estProfit, currency)}`,
      expectedGainAmount: estProfit,
      expectedGainUnit: 'money',
      confidence: buildConfidence(88, `مستند إلى ${st.qtySameSeasonLastYear} مبيعة حقيقية من العام الماضي`),
      executeLabel: 'مراجعة طلب التجهيز',
      targetProductId: p.id,
      payload: {
        productId: p.id,
        productName: p.name,
        lastYearQty: st.qtySameSeasonLastYear,
        currentStock: stock,
        neededQty,
        orderCost: Number((neededQty * unitCost).toFixed(2))
      }
    });
  });

  // =========================================================================
  // 13. تجهيز ما يطلب في ساعات الذروة، وعرض في الساعات الخاوية
  // =========================================================================
  const activeHours = hourlyCounts.filter((c) => c > 0);
  if (activeHours.length >= 4 && validOrders.length >= 12) {
    const avgHourly = activeHours.reduce((s, c) => s + c, 0) / activeHours.length;
    let peakHour = -1;
    let peakCount = 0;
    let quietHour = -1;
    let quietCount = Infinity;

    for (let h = 8; h <= 22; h++) {
      if (hourlyCounts[h] > peakCount) {
        peakCount = hourlyCounts[h];
        peakHour = h;
      }
      if (hourlyCounts[h] > 0 && hourlyCounts[h] < quietCount) {
        quietCount = hourlyCounts[h];
        quietHour = h;
      }
    }

    if (peakHour >= 0 && peakCount >= avgHourly * 1.4) {
      const topPeakEntries = Array.from(hourlySkuQty[peakHour].entries()).sort((a, b) => b[1] - a[1]);
      const lowPeakSku = topPeakEntries
        .map(([pid, qty]) => ({ prod: activeProducts.find((p) => p.id === pid), qty }))
        .find((x) => x.prod && (x.prod.stock || 0) <= Math.max(5, x.prod.lowStockThreshold || 5));

      if (lowPeakSku?.prod) {
        const p = lowPeakSku.prod;
        const prepQty = Math.max(6, Math.ceil(lowPeakSku.qty * 1.5));
        suggestions.push({
          id: `peak-prep:${peakHour}:${p.id}`,
          domain: 'seasons',
          ruleNumber: 13,
          priorityScore: 75,
          safetyCategory: 'stock',
          requiresExplicitConfirm: true,
          reversible: true,
          actionType: 'peak_hour_prep_or_quiet_promo',
          whatTitle: `تجهيز ذروة الساعة ${peakHour}:00 — "${p.name}"`,
          whatDetail: `الساعة ${peakHour}:00 تسجل أعلى ضغط (${peakCount} طلب في آخر 30 يوم)، وهذا المنتج الأكثر طلباً فيها ومخزونه حالياً ${p.stock} فقط.`,
          whySummary: `ذروة الساعة ${peakHour}:00 (${peakCount} طلب مقابل معدل ${avgHourly.toFixed(1)}) · طلب هذا المنتج: ${lowPeakSku.qty} · مخزون الآن: ${p.stock}`,
          whyMetrics: [
            { label: 'ساعة الذروة', value: `${peakHour}:00 – ${peakHour + 1}:00 (${peakCount} فواتير)` },
            { label: 'متوسط الساعات الأخرى', value: `${avgHourly.toFixed(1)} فاتورة` },
            { label: 'طلب الصنف في الذروة', value: `${lowPeakSku.qty} وحدة` },
            { label: 'المخزون الحالي', value: `${p.stock} وحدة` }
          ],
          whyFormula: 'تحديد ساعة الذروة (>1.4× المتوسط) وفحص جاهزية أكثر منتج مطلوب خلالها',
          expectedGainText: `تجهيز ${prepQty} وحدة قبل الذروة لمنع الزحام وفوات البيع`,
          expectedGainAmount: Number((prepQty * p.price).toFixed(2)),
          expectedGainUnit: 'money',
          confidence: buildConfidence(81, `تحليل ${validOrders.length} فاتورة حسب الساعة`),
          executeLabel: 'مراجعة التجهيز',
          targetProductId: p.id,
          payload: {
            mode: 'peak_prep',
            productId: p.id,
            productName: p.name,
            peakHour,
            prepQty,
            currentStock: p.stock
          }
        });
      }
    }

    if (quietHour >= 0 && peakHour >= 0 && quietCount <= avgHourly * 0.6) {
      const promoCandidate = activeProducts
        .filter((p) => (p.stock || 0) >= 6 && p.costPrice > 0 && p.price > p.costPrice * 1.25)
        .sort((a, b) => (b.stock || 0) - (a.stock || 0))[0];
      if (promoCandidate) {
        const promoPrice = roundNicePrice(Math.max(promoCandidate.costPrice * 1.12, promoCandidate.price * 0.9));
        suggestions.push({
          id: `quiet-hour-promo:${quietHour}:${promoCandidate.id}`,
          domain: 'seasons',
          ruleNumber: 13,
          priorityScore: 59,
          safetyCategory: 'price',
          requiresExplicitConfirm: true,
          reversible: true,
          actionType: 'peak_hour_prep_or_quiet_promo',
          whatTitle: `عرض الساعة الهادئة (${quietHour}:00) على "${promoCandidate.name}"`,
          whatDetail: `الساعة ${quietHour}:00 هي الأقل حركة (${quietCount} طلب فقط). عرض بسعر ${promoPrice} ${currency} يجذب الزبناء في الوقت الخاوي.`,
          whySummary: `الساعة ${quietHour}:00: ${quietCount} طلب مقابل ${peakCount} في الذروة (${peakHour}:00)`,
          whyMetrics: [
            { label: 'الساعة الهادئة', value: `${quietHour}:00 (${quietCount} طلب)` },
            { label: 'الساعة الأعلى طلباً', value: `${peakHour}:00 (${peakCount} طلب)` },
            { label: 'السعر الحالي ← عرض الساعة الهادئة', value: `${promoCandidate.price} ← ${promoPrice} ${currency}` }
          ],
          whyFormula: 'جذب الزبناء في أوقات الفراغ يرفع إجمالي فواتير اليوم بدون ضغط على الكاشير',
          expectedGainText: `رفع حركة الساعة ${quietHour}:00 والحفاظ على هامش ربح آمن`,
          expectedGainAmount: Number((promoPrice * 5).toFixed(2)),
          expectedGainUnit: 'money',
          confidence: buildConfidence(70, `مقارنة توزيع الساعات عبر ${validOrders.length} فاتورة`),
          executeLabel: 'مراجعة عرض الساعة الهادئة',
          targetProductId: promoCandidate.id,
          payload: {
            mode: 'quiet_promo',
            productId: promoCandidate.id,
            productName: promoCandidate.name,
            quietHour,
            oldPrice: promoCandidate.price,
            suggestedPrice: promoPrice
          }
        });
      }
    }
  }

  // =========================================================================
  // 14. بعد الموسم: تصفية ما بقي قبل أن يركد
  // =========================================================================
  activeProducts.forEach((p) => {
    const st = productStatsMap.get(p.id);
    if (!st) return;
    const stock = Math.max(0, Number(p.stock) || 0);
    if (stock < 5 || p.costPrice <= 0 || p.price <= p.costPrice * 1.1) return;

    // Sold strongly 31-60d ago (>= 6 units), dropped >= 75% in last 30d
    if (st.qtyPrev30d >= 6 && st.qty30d <= st.qtyPrev30d * 0.25) {
      const clearancePrice = roundNicePrice(Math.max(p.costPrice * 1.05, p.price * 0.85));
      if (clearancePrice < p.price) {
        const cashToRecover = Number((stock * clearancePrice).toFixed(2));
        suggestions.push({
          id: `post-season:${p.id}`,
          domain: 'seasons',
          ruleNumber: 14,
          priorityScore: 71,
          safetyCategory: 'price',
          requiresExplicitConfirm: true,
          reversible: true,
          actionType: 'post_season_clearance',
          whatTitle: `تصفية ما بعد الموسم: "${p.name}" (${stock} متبقية)`,
          whatDetail: `انخفض الطلب من ${st.qtyPrev30d} في الشهر الماضي إلى ${st.qty30d} هذا الشهر (-${Math.round((1 - st.qty30d / st.qtyPrev30d) * 100)}%). صفّ المتبقي بسعر ${clearancePrice} ${currency} قبل أن يركد.`,
          whySummary: `الشهر السابق: ${st.qtyPrev30d} · هذا الشهر: ${st.qty30d} · المتبقي بالمخزون: ${stock} وحدة`,
          whyMetrics: [
            { label: 'مبيعات الشهر السابق (31–60 يوم)', value: `${st.qtyPrev30d} وحدة` },
            { label: 'مبيعات هذا الشهر (آخر 30 يوم)', value: `${st.qty30d} وحدة` },
            { label: 'المتبقي بالمخزون', value: `${stock} وحدة` },
            { label: 'السعر الحالي ← التصفية', value: `${p.price} ← ${clearancePrice} ${currency}` }
          ],
          whyFormula: 'هبوط >= 75% مقارنة بالشهر السابق مع بقاء >= 5 وحدات يشير لنهاية موجة الموسم',
          expectedGainText: `استرجاع سيولة ${fmtMoney(cashToRecover, currency)} قبل ركود المخزون`,
          expectedGainAmount: cashToRecover,
          expectedGainUnit: 'money',
          confidence: buildConfidence(79, `مقارنة شهر بشهر (${st.qtyPrev30d} ← ${st.qty30d} وحدة)`),
          executeLabel: 'مراجعة سعر التصفية',
          targetProductId: p.id,
          payload: {
            productId: p.id,
            productName: p.name,
            oldPrice: p.price,
            suggestedPrice: clearancePrice,
            costPrice: p.costPrice
          }
        });
      }
    }
  });

  // =========================================================================
  // 15. الفلوس والضرائب والزكاة (CPU, استحقاقات شهرية, الزكاة, المصاريف)
  // =========================================================================
  // 15a: Unpaid due/overdue CPU quarters
  input.cpuAlerts.forEach((alert) => {
    const rec = input.cpuRecords.find((r) => r.id === alert.recordId);
    if (!rec || rec.status === 'paid') return;
    suggestions.push({
      id: `cpu-due:${rec.id}`,
      domain: 'finance',
      ruleNumber: 15,
      priorityScore: alert.isOverdue ? 95 : 83,
      safetyCategory: 'money',
      requiresExplicitConfirm: true,
      reversible: true,
      actionType: 'pay_cpu_quarter',
      whatTitle: alert.isOverdue
        ? `تريمستر CPU متأخر عن الدفع (${rec.year}-${rec.quarter})`
        : `تريمستر CPU قريب الاستحقاق (${rec.year}-${rec.quarter})`,
      whatDetail: `المبلغ الإجمالي المستحق: ${fmtMoney(rec.totalDue, currency)} (الضريبة + AMO${rec.retirementEnabled ? ' + التقاعد' : ''}). آخر أجل: ${rec.dueDate}.`,
      whySummary: `${alert.isOverdue ? `متأخر بـ ${Math.abs(alert.daysLeft)} يوم` : `باقي ${alert.daysLeft} أيام`} · الواجب: ${fmtMoney(rec.totalDue, currency)}`,
      whyMetrics: [
        { label: 'الفترة الضريبية', value: `${rec.year}-${rec.quarter}` },
        { label: 'الضريبة CPU', value: fmtMoney(rec.calculatedTax, currency) },
        { label: 'التغطية الصحية AMO (×3)', value: fmtMoney(rec.quarterlyAmo, currency) },
        { label: 'التقاعد (×3)', value: fmtMoney(rec.quarterlyRetirement, currency) },
        { label: 'الإجمالي المستحق', value: fmtMoney(rec.totalDue, currency) },
        { label: 'تاريخ الاستحقاق', value: rec.dueDate }
      ],
      whyFormula: 'الواجب الفصلي = الضريبة (CPU) + مساهمة AMO × 3 + مساهمة التقاعد × 3',
      expectedGainText: rec.retirementEnabled
        ? 'تفادي ذعائر التأخير وكسب 90 يوم اشتراك تقاعد'
        : 'تفادي ذعائر التأخير وضبط السجل الضريبي',
      expectedGainAmount: rec.totalDue,
      expectedGainUnit: 'compliance',
      confidence: buildConfidence(96, 'حساب رسمي مباشر من سجل CPU الضريبي'),
      executeLabel: 'مراجعة وتأكيد الأداء',
      payload: {
        recordId: rec.id,
        year: rec.year,
        quarter: rec.quarter,
        totalDue: rec.totalDue,
        dueDate: rec.dueDate
      }
    });
  });

  // 15b: Unpaid monthly dues overdue or due within 5 days
  input.dues
    .filter((d) => !d.paid)
    .forEach((due) => {
      const dueMs = new Date(due.date + 'T00:00:00').getTime();
      if (Number.isNaN(dueMs)) return;
      const daysLeft = Math.ceil((dueMs - todayMidnightMs) / 86400000);
      if (daysLeft > 5) return;

      suggestions.push({
        id: `monthly-due:${due.id}`,
        domain: 'finance',
        ruleNumber: 15,
        priorityScore: daysLeft < 0 ? 90 : 77,
        safetyCategory: 'money',
        requiresExplicitConfirm: true,
        reversible: true,
        actionType: 'pay_monthly_due',
        whatTitle:
          daysLeft < 0
            ? `استحقاق متأخر: ${due.name} (${fmtMoney(due.amount, currency)})`
            : `استحقاق قريب: ${due.name} (${fmtMoney(due.amount, currency)})`,
        whatDetail: `${daysLeft < 0 ? `فات الأجل بـ ${Math.abs(daysLeft)} يوم` : daysLeft === 0 ? 'مستحق اليوم' : `مستحق بعد ${daysLeft} أيام`} بتاريخ ${due.date}. أكد بعد الدفع لتحديث كناش الالتزامات.`,
        whySummary: `المبلغ: ${fmtMoney(due.amount, currency)} · التاريخ: ${due.date}`,
        whyMetrics: [
          { label: 'البند', value: due.name },
          { label: 'المبلغ', value: fmtMoney(due.amount, currency) },
          { label: 'تاريخ الاستحقاق', value: due.date }
        ],
        whyFormula: 'متابعة التزامات المحل الشهرية قبل الانقطاع أو الغرامة',
        expectedGainText: 'تجنب انقطاع الخدمة أو غرامات التأخير',
        expectedGainAmount: due.amount,
        expectedGainUnit: 'compliance',
        confidence: buildConfidence(95, 'مسجل يدوياً في قائمة الاستحقاقات الشهرية'),
        executeLabel: 'مراجعة وتسجيل الأداء',
        payload: {
          dueId: due.id,
          name: due.name,
          amount: due.amount,
          date: due.date
        }
      });
    });

  // 15c: Trade Zakat due (2.5%) when Nisab + Hawl complete
  if (input.zakatSummary.isZakatDueNow && input.zakatSummary.zakatDue > 0) {
    const z = input.zakatSummary;
    suggestions.push({
      id: `zakat-due:${z.zakatableBase}:${Math.round(z.zakatDue)}`,
      domain: 'finance',
      ruleNumber: 15,
      priorityScore: 86,
      safetyCategory: 'money',
      requiresExplicitConfirm: true,
      reversible: true,
      actionType: 'record_zakat_reserve',
      whatTitle: `الزكاة واجبة الآن: ${fmtMoney(z.zakatDue, currency)} (2.5%)`,
      whatDetail: `بلغ الوعاء الزكوي (${fmtMoney(z.zakatableBase, currency)}) النصاب (${fmtMoney(z.nisabValue, currency)}) واكتمل الحول. يمكنك مراجعة وتخصيص الدفعة في المصاريف.`,
      whySummary: `الوعاء الزكوي: ${fmtMoney(z.zakatableBase, currency)} · النصاب: ${fmtMoney(z.nisabValue, currency)} · 2.5% = ${fmtMoney(z.zakatDue, currency)}`,
      whyMetrics: [
        { label: 'قيمة المخزون المحتسبة', value: fmtMoney(z.selectedInventoryValue, currency) },
        { label: 'ديون قابلة للتحصيل', value: fmtMoney(z.receivablesTotal, currency) },
        { label: 'السيولة النقدية', value: fmtMoney(z.cashOnHand, currency) },
        { label: 'الديون المخصومة', value: fmtMoney(z.payableDebts, currency) },
        { label: 'الوعاء الزكوي الصافي', value: fmtMoney(z.zakatableBase, currency) },
        { label: 'مبلغ الزكاة الواجب (2.5%)', value: fmtMoney(z.zakatDue, currency) }
      ],
      whyFormula: 'الزكاة = (المخزون + الديون المرجوة + السيولة − ديون الموردين) × 2.5%',
      expectedGainText: `إبراء الذمة وإخراج ${fmtMoney(z.zakatDue, currency)} بدقة شرعية ومحاسبية`,
      expectedGainAmount: z.zakatDue,
      expectedGainUnit: 'compliance',
      confidence: buildConfidence(92, 'مبني على جرد المخزون والسيولة والديون وتاريخ الحول'),
      executeLabel: 'مراجعة وتخصيص الزكاة',
      payload: {
        zakatDue: z.zakatDue,
        zakatableBase: z.zakatableBase,
        nisabValue: z.nisabValue,
        monthlyReserve: z.monthlyReserve
      }
    });
  }

  // 15d: Operating expense spike today vs trailing 30d daily avg
  if (expMetrics.operatingTodayTotal > 0 && expMetrics.operatingMonthTotal > expMetrics.operatingTodayTotal) {
    const dayOfMonth = Math.max(2, now.getDate());
    const prevAvgDaily =
      (expMetrics.operatingMonthTotal - expMetrics.operatingTodayTotal) / (dayOfMonth - 1);
    if (prevAvgDaily > 0 && expMetrics.operatingTodayTotal > prevAvgDaily * 1.6) {
      suggestions.push({
        id: `expense-spike:${getLocalTodayYMD()}`,
        domain: 'finance',
        ruleNumber: 15,
        priorityScore: 73,
        safetyCategory: 'money',
        requiresExplicitConfirm: true,
        reversible: false,
        actionType: 'review_expense_or_cash',
        whatTitle: `تنبيه ارتفاع مصاريف اليوم (${fmtMoney(expMetrics.operatingTodayTotal, currency)})`,
        whatDetail: `مصاريف التشغيل اليوم تتجاوز المعدل اليومي للشهر (${fmtMoney(prevAvgDaily, currency)}) بنسبة +${Math.round(((expMetrics.operatingTodayTotal - prevAvgDaily) / prevAvgDaily) * 100)}%.`,
        whySummary: `اليوم: ${fmtMoney(expMetrics.operatingTodayTotal, currency)} · المعدل اليومي: ${fmtMoney(prevAvgDaily, currency)}`,
        whyMetrics: [
          { label: 'مصاريف التشغيل اليوم', value: fmtMoney(expMetrics.operatingTodayTotal, currency) },
          { label: 'المعدل اليومي لباقي الشهر', value: fmtMoney(prevAvgDaily, currency) },
          { label: 'إجمالي مصاريف الشهر', value: fmtMoney(expMetrics.operatingMonthTotal, currency) }
        ],
        whyFormula: 'مراقبة تجاوز المصاريف اليومية أكثر من 160% من المتوسط الشهري',
        expectedGainText: 'ضبط النفقات اليومية وحماية هامش الربح الصافي',
        expectedGainAmount: Number((expMetrics.operatingTodayTotal - prevAvgDaily).toFixed(2)),
        expectedGainUnit: 'money',
        confidence: buildConfidence(84, 'مقارنة مباشرة مع سجل مصاريف الشهر الحالي'),
        executeLabel: 'فتح مراجعة المصاريف',
        payload: {
          todayTotal: expMetrics.operatingTodayTotal,
          avgDaily: prevAvgDaily,
          targetTab: 'expenses'
        }
      });
    }
  }

  const finalSuggestions = applyLearnedRulesToSuggestions(
    suggestions,
    input.learnedRules || [],
    currency
  );
  return finalSuggestions.sort((a, b) => b.priorityScore - a.priorityScore);
}

function applyLearnedRulesToSuggestions(
  suggestions: AgentSuggestion[],
  learnedRules: LearnedAgentRule[],
  currency: string
): AgentSuggestion[] {
  if (!learnedRules || learnedRules.length === 0) return suggestions;

  const blockRules = learnedRules.filter((r) => r.kind === 'block_suggestion');
  const prefRules = learnedRules.filter((r) => r.kind === 'preference_rule');

  const isBlocked = (s: AgentSuggestion): boolean => {
    const rolloutType = getRolloutTypeForAction(s.actionType, s.payload);
    const pid = s.targetProductId || (s.payload?.productId ? String(s.payload.productId) : undefined);
    const cid = s.targetCustomerId || (s.payload?.customerId ? String(s.payload.customerId) : undefined);
    const keepId = s.payload?.keepId ? String(s.payload.keepId) : undefined;
    const dropId = s.payload?.dropId ? String(s.payload.dropId) : undefined;
    const mergePairKey = keepId && dropId ? [keepId, dropId].sort().join(':') : undefined;

    for (const rule of blockRules) {
      if (rule.suggestionId && rule.suggestionId === s.id) {
        return true;
      }
      if (rule.pairKey && mergePairKey && rule.pairKey === mergePairKey) {
        return true;
      }
      if (rule.reasonKey === 'not_selling' && rule.targetProductId) {
        if (
          pid === rule.targetProductId ||
          keepId === rule.targetProductId ||
          dropId === rule.targetProductId
        ) {
          return true;
        }
      }
      if (rule.reasonKey === 'not_for_web' && rule.targetProductId && rolloutType === 'publish') {
        if (pid === rule.targetProductId) return true;
      }
      if (rule.reasonKey === 'stop_contact' && rule.targetCustomerId && rolloutType === 'credit') {
        if (cid === rule.targetCustomerId) return true;
      }
    }
    return false;
  };

  return suggestions
    .filter((s) => !isBlocked(s))
    .map((s) => {
      const rolloutType = getRolloutTypeForAction(s.actionType, s.payload);
      const matchingPref = prefRules.find((r) => r.rolloutType === rolloutType);
      if (!matchingPref || !matchingPref.preferencePayload) return s;

      if (
        rolloutType === 'pricing' &&
        typeof matchingPref.preferencePayload.priceFactor === 'number' &&
        typeof s.payload.suggestedPrice === 'number'
      ) {
        const oldSuggested = s.payload.suggestedPrice;
        const factor = Math.max(0.7, Math.min(1.35, matchingPref.preferencePayload.priceFactor));
        const costFloor = Number(s.payload.costPrice) > 0 ? Number(s.payload.costPrice) * 1.03 : 0.5;
        const adjusted = roundNicePrice(Math.max(costFloor, oldSuggested * factor));
        if (adjusted !== oldSuggested) {
          return {
            ...s,
            whySummary: `${s.whySummary} · السعر حسب قاعدتك: ${fmtMoney(adjusted, currency)}`,
            payload: {
              ...s.payload,
              suggestedPrice: adjusted,
              appliedRuleLabel: matchingPref.reasonLabel
            }
          };
        }
      }

      if (
        rolloutType === 'purchase' &&
        typeof matchingPref.preferencePayload.qtyFactor === 'number' &&
        (typeof s.payload.reorderQty === 'number' || typeof s.payload.neededQty === 'number')
      ) {
        const factor = Math.max(0.4, Math.min(2, matchingPref.preferencePayload.qtyFactor));
        const baseQty = Number(s.payload.reorderQty ?? s.payload.neededQty ?? 5);
        const adjustedQty = Math.max(2, Math.round(baseQty * factor));
        if (adjustedQty !== baseQty) {
          const nextPayload: Record<string, unknown> = {
            ...s.payload,
            appliedRuleLabel: matchingPref.reasonLabel
          };
          if (typeof s.payload.reorderQty === 'number') nextPayload.reorderQty = adjustedQty;
          if (typeof s.payload.neededQty === 'number') nextPayload.neededQty = adjustedQty;
          return {
            ...s,
            whatTitle: s.whatTitle.replace(`(${baseQty} وحدة)`, `(${adjustedQty} وحدة)`),
            whySummary: `${s.whySummary} · الكمية حسب قاعدتك: ${adjustedQty} وحدة`,
            payload: nextPayload
          };
        }
      }

      return s;
    });
}

