import type {
  DamageAlertConfig,
  DamageCaseExchangeStatus,
  DamageExchangeRecord,
  DamageNetOutcomeType,
  DamageReasonCode,
  DamageReversalRecord,
  DamagedGoodsRecord,
  Product
} from '../types';

export interface DamageReasonOption {
  code: DamageReasonCode;
  labelAr: string;
  labelFr: string;
  labelEn: string;
}

export const DAMAGE_REASON_OPTIONS: DamageReasonOption[] = [
  {
    code: 'expired',
    labelAr: 'انتهاء الصلاحية',
    labelFr: 'Date expirée',
    labelEn: 'Expired'
  },
  {
    code: 'broken_torn',
    labelAr: 'كسر / تمزق العبوة',
    labelFr: 'Cassé / Emballage déchiré',
    labelEn: 'Broken / Torn Packaging'
  },
  {
    code: 'spoiled_humidity',
    labelAr: 'تلف / رطوبة أو حرارة',
    labelFr: 'Détérioration / Humidité',
    labelEn: 'Spoiled / Humidity / Heat'
  },
  {
    code: 'transport_supplier',
    labelAr: 'عيب مصنعي / أثناء النقل',
    labelFr: 'Défaut fournisseur / Transport',
    labelEn: 'Supplier / Transport Defect'
  },
  {
    code: 'pest_contamination',
    labelAr: 'تلف بسبب آفات / تلوث',
    labelFr: 'Contamination / Nuisibles',
    labelEn: 'Pest / Contamination'
  },
  {
    code: 'other',
    labelAr: 'سبب آخر',
    labelFr: 'Autre raison',
    labelEn: 'Other Reason'
  }
];

export const DEFAULT_DAMAGE_ALERT_CONFIG: DamageAlertConfig = {
  minRepeatCount: 2,
  maxStockPercent: 10
};

export function roundQty(value: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Number(num.toFixed(2));
}

export function roundMoney(value: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Number(num.toFixed(2));
}

export function normalizeYmdDate(rawDate?: string): string {
  const clean = String(rawDate || '').trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;
  return getTodayYmd();
}

export function getTodayYmd(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCurrentYm(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getDamageReasonLabel(
  code: DamageReasonCode,
  language: 'ar' | 'fr' | 'en' = 'ar'
): string {
  const opt = DAMAGE_REASON_OPTIONS.find((item) => item.code === code) || DAMAGE_REASON_OPTIONS[5];
  if (language === 'fr') return opt.labelFr;
  if (language === 'en') return opt.labelEn;
  return opt.labelAr;
}

export function generateSafeLedgerId(prefix: 'dmg' | 'drev' | 'dex'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function generateDamageReferenceCode(damageDate: string): string {
  const compactDate = normalizeYmdDate(damageDate).replace(/-/g, '');
  const suffix = String(Math.floor(1000 + Math.random() * 9000));
  return `DMG-${compactDate}-${suffix}`;
}

export interface DamageCaseSummary {
  record: DamagedGoodsRecord;
  reversals: DamageReversalRecord[];
  exchanges: DamageExchangeRecord[];
  originalQty: number;
  reversedQty: number;
  effectiveDamagedQty: number;
  grossLossValue: number; // Strictly valued at costPrice * effectiveDamagedQty
  totalExchangedQty: number;
  totalExchangedValue: number;
  qtyDifference: number; // totalExchangedQty - effectiveDamagedQty
  netFinancialDiff: number; // totalExchangedValue - grossLossValue (negative = loss, positive = profit)
  netOutcomeType: DamageNetOutcomeType;
  exchangeStatus: DamageCaseExchangeStatus;
  hasCrossProductExchange: boolean;
  remainingReversibleQty: number;
}

export function summarizeDamageCase(
  record: DamagedGoodsRecord,
  allReversals: DamageReversalRecord[],
  allExchanges: DamageExchangeRecord[]
): DamageCaseSummary {
  const reversals = (allReversals || [])
    .filter((r) => r && r.damageRecordId === record.id)
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

  const exchanges = (allExchanges || [])
    .filter((ex) => ex && ex.damageRecordId === record.id)
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

  const originalQty = Math.max(0, roundQty(record.quantity));
  const rawReversedQty = reversals.reduce((sum, r) => sum + Math.max(0, Number(r.quantity) || 0), 0);
  const reversedQty = Math.min(originalQty, roundQty(rawReversedQty));
  const effectiveDamagedQty = Math.max(0, roundQty(originalQty - reversedQty));
  const unitCost = Math.max(0, Number(record.unitCostAtDamage) || 0);
  const grossLossValue = roundMoney(effectiveDamagedQty * unitCost);

  const totalExchangedQty = roundQty(
    exchanges.reduce((sum, ex) => sum + Math.max(0, Number(ex.quantity) || 0), 0)
  );
  const totalExchangedValue = roundMoney(
    exchanges.reduce((sum, ex) => {
      const qty = Math.max(0, Number(ex.quantity) || 0);
      const price = Math.max(0, Number(ex.unitPrice) || 0);
      const rowTotal = Number.isFinite(Number(ex.totalValue)) ? Number(ex.totalValue) : qty * price;
      return sum + Math.max(0, rowTotal);
    }, 0)
  );

  const qtyDifference = roundQty(totalExchangedQty - effectiveDamagedQty);
  const netFinancialDiff = roundMoney(totalExchangedValue - grossLossValue);

  const netOutcomeType: DamageNetOutcomeType =
    netFinancialDiff > 0 ? 'profit' : netFinancialDiff < 0 ? 'loss' : 'break_even';

  const hasCrossProductExchange = exchanges.some(
    (ex) => ex.isDifferentProduct || ex.replacementProductId !== record.productId
  );

  let exchangeStatus: DamageCaseExchangeStatus;
  if (effectiveDamagedQty <= 0 && reversals.length > 0) {
    exchangeStatus = 'reversed';
  } else if (totalExchangedQty <= 0) {
    exchangeStatus = 'pending';
  } else if (netFinancialDiff > 0 || totalExchangedQty > effectiveDamagedQty) {
    exchangeStatus = 'surplus';
  } else if (totalExchangedQty >= effectiveDamagedQty && totalExchangedValue >= grossLossValue) {
    exchangeStatus = 'full';
  } else {
    exchangeStatus = 'partial';
  }

  return {
    record,
    reversals,
    exchanges,
    originalQty,
    reversedQty,
    effectiveDamagedQty,
    grossLossValue,
    totalExchangedQty,
    totalExchangedValue,
    qtyDifference,
    netFinancialDiff,
    netOutcomeType,
    exchangeStatus,
    hasCrossProductExchange,
    remainingReversibleQty: effectiveDamagedQty
  };
}

export function buildAllDamageCaseSummaries(
  records: DamagedGoodsRecord[],
  reversals: DamageReversalRecord[],
  exchanges: DamageExchangeRecord[]
): DamageCaseSummary[] {
  return [...(records || [])]
    .sort((a, b) => {
      const dateCmp = String(b.damageDate || '').localeCompare(String(a.damageDate || ''));
      if (dateCmp !== 0) return dateCmp;
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    })
    .map((rec) => summarizeDamageCase(rec, reversals, exchanges));
}

export interface DamageReportPeriod {
  mode: 'daily' | 'monthly' | 'all';
  dateYmd?: string; // YYYY-MM-DD when daily
  monthYm?: string; // YYYY-MM when monthly
}

export interface DamageReasonBreakdownRow {
  reasonCode: DamageReasonCode;
  reasonLabel: string;
  casesCount: number;
  effectiveQty: number;
  grossLossValue: number;
  sharePercent: number;
}

export interface DamagedExchangeReportResult {
  period: DamageReportPeriod;
  damagedCases: DamageCaseSummary[];
  damagedItemsCount: number;
  totalDamagedQty: number;
  totalReversedQty: number;
  totalGrossLossValue: number;
  exchangeEntries: DamageExchangeRecord[];
  totalExchangedQty: number;
  totalExchangedValue: number;
  qtyDifference: number;
  netFinalDiff: number;
  netOutcomeType: DamageNetOutcomeType;
  reasonBreakdown: DamageReasonBreakdownRow[];
}

function matchesReportPeriod(dateStr: string | undefined, period: DamageReportPeriod): boolean {
  if (period.mode === 'all') return true;
  const clean = String(dateStr || '').trim().slice(0, 10);
  if (period.mode === 'daily') {
    const target = normalizeYmdDate(period.dateYmd);
    return clean === target;
  }
  const targetMonth = String(period.monthYm || getCurrentYm()).trim().slice(0, 7);
  return clean.startsWith(targetMonth);
}

export function buildDamagedExchangeReport(
  records: DamagedGoodsRecord[],
  reversals: DamageReversalRecord[],
  exchanges: DamageExchangeRecord[],
  period: DamageReportPeriod
): DamagedExchangeReportResult {
  const periodRecords = (records || []).filter((r) => matchesReportPeriod(r.damageDate, period));
  const damagedCases = periodRecords
    .map((r) => summarizeDamageCase(r, reversals, exchanges))
    .sort((a, b) => String(b.record.damageDate || '').localeCompare(String(a.record.damageDate || '')));

  const periodExchanges = (exchanges || [])
    .filter((ex) => matchesReportPeriod(ex.entryDate, period))
    .sort((a, b) => {
      const d = String(b.entryDate || '').localeCompare(String(a.entryDate || ''));
      if (d !== 0) return d;
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });

  let totalDamagedQty = 0;
  let totalReversedQty = 0;
  let totalGrossLossValue = 0;

  const reasonMap = new Map<
    string,
    { reasonCode: DamageReasonCode; reasonLabel: string; casesCount: number; effectiveQty: number; grossLossValue: number }
  >();

  for (const c of damagedCases) {
    totalDamagedQty = roundQty(totalDamagedQty + c.effectiveDamagedQty);
    totalReversedQty = roundQty(totalReversedQty + c.reversedQty);
    totalGrossLossValue = roundMoney(totalGrossLossValue + c.grossLossValue);

    const key = `${c.record.reasonCode}::${c.record.reasonLabel}`;
    const prev = reasonMap.get(key) || {
      reasonCode: c.record.reasonCode,
      reasonLabel: c.record.reasonLabel || getDamageReasonLabel(c.record.reasonCode),
      casesCount: 0,
      effectiveQty: 0,
      grossLossValue: 0
    };
    reasonMap.set(key, {
      ...prev,
      casesCount: prev.casesCount + (c.effectiveDamagedQty > 0 ? 1 : 0),
      effectiveQty: roundQty(prev.effectiveQty + c.effectiveDamagedQty),
      grossLossValue: roundMoney(prev.grossLossValue + c.grossLossValue)
    });
  }

  let totalExchangedQty = 0;
  let totalExchangedValue = 0;
  for (const ex of periodExchanges) {
    totalExchangedQty = roundQty(totalExchangedQty + Math.max(0, Number(ex.quantity) || 0));
    totalExchangedValue = roundMoney(totalExchangedValue + Math.max(0, Number(ex.totalValue) || 0));
  }

  const qtyDifference = roundQty(totalExchangedQty - totalDamagedQty);
  const netFinalDiff = roundMoney(totalExchangedValue - totalGrossLossValue);
  const netOutcomeType: DamageNetOutcomeType =
    netFinalDiff > 0 ? 'profit' : netFinalDiff < 0 ? 'loss' : 'break_even';

  const reasonBreakdown: DamageReasonBreakdownRow[] = Array.from(reasonMap.values())
    .filter((row) => row.effectiveQty > 0 || row.grossLossValue > 0)
    .map((row) => ({
      ...row,
      sharePercent:
        totalGrossLossValue > 0
          ? Number(((row.grossLossValue / totalGrossLossValue) * 100).toFixed(1))
          : totalDamagedQty > 0
          ? Number(((row.effectiveQty / totalDamagedQty) * 100).toFixed(1))
          : 0
    }))
    .sort((a, b) => b.grossLossValue - a.grossLossValue || b.effectiveQty - a.effectiveQty);

  return {
    period,
    damagedCases,
    damagedItemsCount: damagedCases.filter((c) => c.effectiveDamagedQty > 0).length,
    totalDamagedQty,
    totalReversedQty,
    totalGrossLossValue,
    exchangeEntries: periodExchanges,
    totalExchangedQty,
    totalExchangedValue,
    qtyDifference,
    netFinalDiff,
    netOutcomeType,
    reasonBreakdown
  };
}

export interface ProductDamageAlertItem {
  productId: string;
  productName: string;
  sku: string;
  unitType: Product['unitType'];
  currentStock: number;
  incidentCount: number;
  effectiveDamagedQty: number;
  baselineStock: number;
  damageStockPercent: number;
  totalGrossLoss: number;
  totalExchangedValue: number;
  netLoss: number;
  isRepeated: boolean;
  exceedsStockPercent: boolean;
  severity: 'warning' | 'critical';
  reasonsSummary: string[];
}

export function detectDamagedProductAlerts(
  records: DamagedGoodsRecord[],
  reversals: DamageReversalRecord[],
  exchanges: DamageExchangeRecord[],
  products: Product[],
  config: Partial<DamageAlertConfig> = {}
): ProductDamageAlertItem[] {
  const minRepeatCount = Math.max(2, Number(config.minRepeatCount) || DEFAULT_DAMAGE_ALERT_CONFIG.minRepeatCount);
  const maxStockPercent = Math.max(1, Math.min(100, Number(config.maxStockPercent) || DEFAULT_DAMAGE_ALERT_CONFIG.maxStockPercent));

  const productMap = new Map<string, Product>();
  for (const p of products || []) {
    if (p?.id) productMap.set(p.id, p);
  }

  const summaries = buildAllDamageCaseSummaries(records, reversals, exchanges);
  const byProduct = new Map<
    string,
    {
      productId: string;
      productName: string;
      sku: string;
      unitType: Product['unitType'];
      incidentCount: number;
      effectiveDamagedQty: number;
      totalGrossLoss: number;
      totalExchangedValue: number;
      reasons: Set<string>;
    }
  >();

  for (const s of summaries) {
    if (s.effectiveDamagedQty <= 0) continue;
    const pid = s.record.productId;
    const catalogProd = productMap.get(pid);
    const prev = byProduct.get(pid) || {
      productId: pid,
      productName: catalogProd?.name || s.record.productName,
      sku: catalogProd?.sku || s.record.sku,
      unitType: catalogProd?.unitType || s.record.unitType,
      incidentCount: 0,
      effectiveDamagedQty: 0,
      totalGrossLoss: 0,
      totalExchangedValue: 0,
      reasons: new Set<string>()
    };
    prev.incidentCount += 1;
    prev.effectiveDamagedQty = roundQty(prev.effectiveDamagedQty + s.effectiveDamagedQty);
    prev.totalGrossLoss = roundMoney(prev.totalGrossLoss + s.grossLossValue);
    prev.totalExchangedValue = roundMoney(prev.totalExchangedValue + s.totalExchangedValue);
    if (s.record.reasonLabel) prev.reasons.add(s.record.reasonLabel);
    byProduct.set(pid, prev);
  }

  const alerts: ProductDamageAlertItem[] = [];
  for (const agg of byProduct.values()) {
    const prod = productMap.get(agg.productId);
    const currentStock = Math.max(0, Number(prod?.stock) || 0);
    const baselineStock = roundQty(currentStock + agg.effectiveDamagedQty);
    const damageStockPercent =
      baselineStock > 0
        ? Number(((agg.effectiveDamagedQty / baselineStock) * 100).toFixed(1))
        : 100;

    const isRepeated = agg.incidentCount >= minRepeatCount;
    const exceedsStockPercent = damageStockPercent >= maxStockPercent;

    if (!isRepeated && !exceedsStockPercent) continue;

    const netLoss = roundMoney(agg.totalGrossLoss - agg.totalExchangedValue);
    const severity: 'warning' | 'critical' =
      (isRepeated && exceedsStockPercent) || damageStockPercent >= 25 ? 'critical' : 'warning';

    alerts.push({
      productId: agg.productId,
      productName: agg.productName,
      sku: agg.sku,
      unitType: agg.unitType,
      currentStock,
      incidentCount: agg.incidentCount,
      effectiveDamagedQty: agg.effectiveDamagedQty,
      baselineStock,
      damageStockPercent,
      totalGrossLoss: agg.totalGrossLoss,
      totalExchangedValue: agg.totalExchangedValue,
      netLoss,
      isRepeated,
      exceedsStockPercent,
      severity,
      reasonsSummary: Array.from(agg.reasons).slice(0, 3)
    });
  }

  return alerts.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'critical' ? -1 : 1;
    return b.totalGrossLoss - a.totalGrossLoss || b.damageStockPercent - a.damageStockPercent;
  });
}

export function mergeLedgerItemsById<T extends { id: string; updatedAt?: number }>(
  localItems: T[],
  remoteItems: T[]
): T[] {
  const map = new Map<string, T>();
  for (const item of localItems || []) {
    if (item?.id) map.set(item.id, item);
  }
  for (const rItem of remoteItems || []) {
    if (!rItem?.id) continue;
    const existing = map.get(rItem.id);
    if (!existing) {
      map.set(rItem.id, rItem);
    } else if ((rItem.updatedAt || 0) > (existing.updatedAt || 0)) {
      map.set(rItem.id, rItem);
    }
  }
  return Array.from(map.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

export interface DamageActionValidationResult {
  valid: boolean;
  error?: string;
}

export function validateNewDamageInput(params: {
  product: Product | undefined;
  quantity: number;
  reasonLabel: string;
  damageDate: string;
}): DamageActionValidationResult {
  if (!params.product) {
    return { valid: false, error: 'يرجى اختيار السلعة التالفة من المخزون.' };
  }
  const qty = roundQty(params.quantity);
  if (!Number.isFinite(qty) || qty <= 0) {
    return { valid: false, error: 'يجب أن تكون الكمية التالفة أكبر من 0.' };
  }
  if (qty > params.product.stock) {
    return {
      valid: false,
      error: `الكمية المدخلة (${qty}) أكبر من الرصيد المتوفر (${params.product.stock}).`
    };
  }
  if (!String(params.reasonLabel || '').trim()) {
    return { valid: false, error: 'يرجى تحديد سبب التلف.' };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(params.damageDate || '').trim())) {
    return { valid: false, error: 'يرجى إدخال تاريخ التلف بشكل صحيح (YYYY-MM-DD).' };
  }
  return { valid: true };
}

export function validateReversalInput(params: {
  record: DamagedGoodsRecord | undefined;
  existingReversals: DamageReversalRecord[];
  reverseQty: number;
  reason: string;
  reversalDate: string;
}): DamageActionValidationResult {
  if (!params.record) {
    return { valid: false, error: 'عملية التلف الأصلية غير موجودة.' };
  }
  const summary = summarizeDamageCase(params.record, params.existingReversals, []);
  const qty = roundQty(params.reverseQty);
  if (!Number.isFinite(qty) || qty <= 0) {
    return { valid: false, error: 'يجب أن تكون كمية التصحيح العكسي أكبر من 0.' };
  }
  if (qty > summary.remainingReversibleQty) {
    return {
      valid: false,
      error: `لا يمكن عكس كمية (${qty}) أكبر من المتبقي القابل للتصحيح (${summary.remainingReversibleQty}).`
    };
  }
  if (!String(params.reason || '').trim()) {
    return { valid: false, error: 'يجب إدخال سبب واضح للتصحيح العكسي الموثق.' };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(params.reversalDate || '').trim())) {
    return { valid: false, error: 'يرجى إدخال تاريخ العملية العكسية بشكل صحيح.' };
  }
  return { valid: true };
}

export function validateExchangeInput(params: {
  damageRecord: DamagedGoodsRecord | undefined;
  existingReversals: DamageReversalRecord[];
  replacementProduct: Product | undefined;
  quantity: number;
  unitPrice: number;
  supplierOrSource: string;
  entryDate: string;
}): DamageActionValidationResult {
  if (!params.damageRecord) {
    return { valid: false, error: 'عملية التلف الأصلية المرتبطة غير موجودة.' };
  }
  const summary = summarizeDamageCase(params.damageRecord, params.existingReversals, []);
  if (summary.effectiveDamagedQty <= 0) {
    return {
      valid: false,
      error: 'تم عكس كمية التلف بالكامل ولا يمكن ربط تبديل جديد لهذه العملية.'
    };
  }
  if (!params.replacementProduct) {
    return { valid: false, error: 'يرجى اختيار السلعة المبدلة الداخلة للمخزون.' };
  }
  const qty = roundQty(params.quantity);
  if (!Number.isFinite(qty) || qty <= 0) {
    return { valid: false, error: 'يجب أن تكون الكمية المبدلة أكبر من 0.' };
  }
  const unitPrice = Number(params.unitPrice);
  if (!Number.isFinite(unitPrice) || unitPrice < 0) {
    return { valid: false, error: 'يرجى إدخال سعر صحيح (0 أو أكثر) للسلعة المبدلة.' };
  }
  if (!String(params.supplierOrSource || '').trim()) {
    return { valid: false, error: 'يرجى إدخال اسم المورد أو مصدر التبديل.' };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(params.entryDate || '').trim())) {
    return { valid: false, error: 'يرجى إدخال تاريخ دخول السلعة المبدلة بشكل صحيح.' };
  }
  return { valid: true };
}
