import React, { Suspense, lazy, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Calendar,
  Camera,
  CheckCircle2,
  Download,
  FileBarChart2,
  History,
  Lock,
  PackageMinus,
  PackagePlus,
  Plus,
  RotateCcw,
  Search,
  Settings2,
  TrendingDown,
  TrendingUp,
  X
} from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { DamageReasonCode, Product } from '../../types';
import {
  DAMAGE_REASON_OPTIONS,
  DamageCaseSummary,
  buildAllDamageCaseSummaries,
  buildDamagedExchangeReport,
  getCurrentYm,
  getDamageReasonLabel,
  getTodayYmd,
  roundMoney,
  roundQty
} from '../../utils/damagedExchangeLedger';
import { matchesProductSearch } from '../../utils/searchUtils';

const BarcodeScannerModal = lazy(() =>
  import('../pos/BarcodeScannerModal').then((m) => ({ default: m.BarcodeScannerModal }))
);

type LedgerFilter = 'all' | 'pending' | 'partial' | 'settled' | 'cross_product' | 'reversed';

export const DamagedExchangePanel: React.FC = () => {
  const {
    products,
    suppliers,
    damagedRecords,
    damageReversals,
    damageExchanges,
    damageAlertConfig,
    damagedProductAlerts,
    updateDamageAlertConfig,
    recordDamagedGoods,
    reverseDamagedGoods,
    recordDamageExchange,
    currencySymbol,
    language
  } = usePos();

  const isAr = language === 'ar';

  const [subView, setSubView] = useState<'ledger' | 'report'>('ledger');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<LedgerFilter>('all');
  const [showAlertConfig, setShowAlertConfig] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Report controls
  const [reportMode, setReportMode] = useState<'daily' | 'monthly' | 'all'>('daily');
  const [reportDate, setReportDate] = useState<string>(() => getTodayYmd());
  const [reportMonth, setReportMonth] = useState<string>(() => getCurrentYm());

  // Modal: Record Damage
  const [showDamageModal, setShowDamageModal] = useState(false);
  const [damageProductSearch, setDamageProductSearch] = useState('');
  const [damageProductId, setDamageProductId] = useState('');
  const [damageQtyInput, setDamageQtyInput] = useState<string>('1');
  const [damageReasonCode, setDamageReasonCode] = useState<DamageReasonCode>('expired');
  const [damageCustomReason, setDamageCustomReason] = useState('');
  const [damageDateInput, setDamageDateInput] = useState(() => getTodayYmd());
  const [damageNotesInput, setDamageNotesInput] = useState('');
  const [showScannerForDamage, setShowScannerForDamage] = useState(false);

  // Modal: Record Documented Reversal
  const [reversalTargetCase, setReversalTargetCase] = useState<DamageCaseSummary | null>(null);
  const [reversalQtyInput, setReversalQtyInput] = useState<string>('1');
  const [reversalReasonInput, setReversalReasonInput] = useState('');
  const [reversalDateInput, setReversalDateInput] = useState(() => getTodayYmd());
  const [reversalNotesInput, setReversalNotesInput] = useState('');

  // Modal: Record Exchange Entry
  const [exchangeTargetCaseId, setExchangeTargetCaseId] = useState<string>('');
  const [showExchangeModal, setShowExchangeModal] = useState(false);
  const [exchangeDiffProduct, setExchangeDiffProduct] = useState(false);
  const [exchangeProdSearch, setExchangeProdSearch] = useState('');
  const [exchangeReplacementProdId, setExchangeReplacementProdId] = useState('');
  const [exchangeQtyInput, setExchangeQtyInput] = useState<string>('1');
  const [exchangeUnitPriceInput, setExchangeUnitPriceInput] = useState<string>('0');
  const [exchangeSupplierInput, setExchangeSupplierInput] = useState('');
  const [exchangeDateInput, setExchangeDateInput] = useState(() => getTodayYmd());
  const [exchangeNotesInput, setExchangeNotesInput] = useState('');

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => setToast(null), 5000);
  };

  const productById = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) map.set(p.id, p);
    return map;
  }, [products]);

  const allCases = useMemo(
    () => buildAllDamageCaseSummaries(damagedRecords, damageReversals, damageExchanges),
    [damagedRecords, damageReversals, damageExchanges]
  );

  const filteredCases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allCases.filter((c) => {
      if (statusFilter === 'pending' && c.exchangeStatus !== 'pending') return false;
      if (statusFilter === 'partial' && c.exchangeStatus !== 'partial') return false;
      if (
        statusFilter === 'settled' &&
        c.exchangeStatus !== 'full' &&
        c.exchangeStatus !== 'surplus'
      ) {
        return false;
      }
      if (statusFilter === 'cross_product' && !c.hasCrossProductExchange) return false;
      if (statusFilter === 'reversed' && c.reversedQty <= 0) return false;

      if (!q) return true;
      const inRecord =
        c.record.productName.toLowerCase().includes(q) ||
        c.record.referenceCode.toLowerCase().includes(q) ||
        c.record.sku.toLowerCase().includes(q) ||
        c.record.reasonLabel.toLowerCase().includes(q);
      const inExchanges = c.exchanges.some(
        (ex) =>
          ex.replacementProductName.toLowerCase().includes(q) ||
          ex.supplierOrSource.toLowerCase().includes(q)
      );
      return inRecord || inExchanges;
    });
  }, [allCases, searchQuery, statusFilter]);

  const overallTotals = useMemo(() => {
    return buildDamagedExchangeReport(damagedRecords, damageReversals, damageExchanges, {
      mode: 'all'
    });
  }, [damagedRecords, damageReversals, damageExchanges]);

  const reportData = useMemo(() => {
    return buildDamagedExchangeReport(damagedRecords, damageReversals, damageExchanges, {
      mode: reportMode,
      dateYmd: reportDate,
      monthYm: reportMonth
    });
  }, [damagedRecords, damageReversals, damageExchanges, reportMode, reportDate, reportMonth]);

  // Candidates for new Damage modal
  const damageProductCandidates = useMemo(() => {
    const q = damageProductSearch.trim();
    const list = products.filter((p) => !q || matchesProductSearch(p, q));
    return list.sort((a, b) => b.stock - a.stock).slice(0, 60);
  }, [products, damageProductSearch]);

  const selectedDamageProduct = useMemo(
    () => (damageProductId ? productById.get(damageProductId) : undefined),
    [damageProductId, productById]
  );

  // Candidates for Exchange replacement product
  const exchangeProductCandidates = useMemo(() => {
    const q = exchangeProdSearch.trim();
    return products.filter((p) => !q || matchesProductSearch(p, q)).slice(0, 60);
  }, [products, exchangeProdSearch]);

  const selectedExchangeCase = useMemo(
    () => allCases.find((c) => c.record.id === exchangeTargetCaseId) || null,
    [allCases, exchangeTargetCaseId]
  );

  const selectedReplacementProduct = useMemo(
    () => (exchangeReplacementProdId ? productById.get(exchangeReplacementProdId) : undefined),
    [exchangeReplacementProdId, productById]
  );

  const openNewDamageModal = () => {
    setDamageProductSearch('');
    setDamageProductId('');
    setDamageQtyInput('1');
    setDamageReasonCode('expired');
    setDamageCustomReason('');
    setDamageDateInput(getTodayYmd());
    setDamageNotesInput('');
    setShowDamageModal(true);
  };

  const handleSelectDamageProduct = (p: Product) => {
    setDamageProductId(p.id);
    setDamageQtyInput(p.stock > 0 ? String(Math.min(1, p.stock)) : '0');
  };

  const handleDamageBarcodeScanned = (code: string) => {
    const clean = code.trim().toLowerCase();
    const found = products.find(
      (p) => p.barcode?.toLowerCase() === clean || p.sku?.toLowerCase() === clean
    );
    setShowScannerForDamage(false);
    if (found) {
      handleSelectDamageProduct(found);
      setDamageProductSearch(found.name);
    } else {
      showNotice(
        'err',
        isAr ? `الباركود غير مسجل في السلع: ${code}` : `Barcode not found: ${code}`
      );
    }
  };

  const handleSubmitNewDamage = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(damageQtyInput);
    const reasonText =
      damageReasonCode === 'other' && damageCustomReason.trim()
        ? damageCustomReason.trim()
        : getDamageReasonLabel(damageReasonCode, isAr ? 'ar' : 'en');

    const res = recordDamagedGoods({
      productId: damageProductId,
      quantity: qty,
      reasonCode: damageReasonCode,
      reasonLabel: reasonText,
      damageDate: damageDateInput,
      notes: damageNotesInput
    });

    if (!res.success) {
      showNotice('err', res.message);
      return;
    }
    setShowDamageModal(false);
    showNotice('ok', res.message);
  };

  const openReversalModal = (caseItem: DamageCaseSummary) => {
    setReversalTargetCase(caseItem);
    setReversalQtyInput(String(caseItem.remainingReversibleQty));
    setReversalReasonInput('');
    setReversalDateInput(getTodayYmd());
    setReversalNotesInput('');
  };

  const handleSubmitReversal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reversalTargetCase) return;
    const res = reverseDamagedGoods({
      damageRecordId: reversalTargetCase.record.id,
      quantity: Number(reversalQtyInput),
      reason: reversalReasonInput,
      reversalDate: reversalDateInput,
      notes: reversalNotesInput
    });
    if (!res.success) {
      showNotice('err', res.message);
      return;
    }
    setReversalTargetCase(null);
    showNotice('ok', res.message);
  };

  const openExchangeModalForCase = (caseItem: DamageCaseSummary) => {
    const origProd = productById.get(caseItem.record.productId);
    const remainingUnits = Math.max(
      1,
      roundQty(caseItem.effectiveDamagedQty - caseItem.totalExchangedQty)
    );
    setExchangeTargetCaseId(caseItem.record.id);
    setExchangeDiffProduct(false);
    setExchangeProdSearch('');
    setExchangeReplacementProdId(caseItem.record.productId);
    setExchangeQtyInput(String(remainingUnits));
    setExchangeUnitPriceInput(
      String(origProd ? origProd.costPrice : caseItem.record.unitCostAtDamage)
    );
    setExchangeSupplierInput(suppliers[0]?.name || '');
    setExchangeDateInput(getTodayYmd());
    setExchangeNotesInput('');
    setShowExchangeModal(true);
  };

  const openStandaloneExchangeModal = () => {
    const firstActive = allCases.find((c) => c.effectiveDamagedQty > 0);
    if (!firstActive) {
      showNotice(
        'err',
        isAr
          ? 'لا توجد عملية تلف نشطة حالياً لربط التبديل بها. سجل السلعة التالفة أولاً.'
          : 'No active damage case available. Record damaged goods first.'
      );
      return;
    }
    openExchangeModalForCase(firstActive);
  };

  const handlePickExchangeCase = (caseId: string) => {
    setExchangeTargetCaseId(caseId);
    const found = allCases.find((c) => c.record.id === caseId);
    if (!found) return;
    if (!exchangeDiffProduct) {
      const origProd = productById.get(found.record.productId);
      setExchangeReplacementProdId(found.record.productId);
      setExchangeUnitPriceInput(
        String(origProd ? origProd.costPrice : found.record.unitCostAtDamage)
      );
    }
    const rem = Math.max(1, roundQty(found.effectiveDamagedQty - found.totalExchangedQty));
    setExchangeQtyInput(String(rem));
  };

  const handlePickReplacementProduct = (prod: Product) => {
    setExchangeReplacementProdId(prod.id);
    setExchangeUnitPriceInput(String(prod.costPrice || 0));
  };

  const handleSubmitExchange = (e: React.FormEvent) => {
    e.preventDefault();
    const res = recordDamageExchange({
      damageRecordId: exchangeTargetCaseId,
      replacementProductId: exchangeReplacementProdId,
      quantity: Number(exchangeQtyInput),
      unitPrice: Number(exchangeUnitPriceInput),
      supplierOrSource: exchangeSupplierInput,
      entryDate: exchangeDateInput,
      notes: exchangeNotesInput
    });
    if (!res.success) {
      showNotice('err', res.message);
      return;
    }
    setShowExchangeModal(false);
    showNotice('ok', res.message);
  };

  const exportReportCsv = () => {
    const rows: string[][] = [
      [
        'المرجع',
        'تاريخ التلف',
        'السلعة التالفة',
        'السبب',
        'الكمية الأصلية',
        'الكمية المعكوسة',
        'صافي التالف',
        'سعر الشراء للوحدة',
        'الخسارة الإجمالية',
        'إجمالي الكمية المبدلة',
        'قيمة التبديل',
        'فرق الكمية',
        'الفرق النهائي (ربح/خسارة)',
        'تفاصيل المبدل والموردين'
      ]
    ];

    reportData.damagedCases.forEach((c) => {
      const exDetails = c.exchanges
        .map(
          (ex) =>
            `${ex.entryDate}: ${ex.replacementProductName} (${ex.quantity} × ${ex.unitPrice}) - ${ex.supplierOrSource}`
        )
        .join(' | ');
      rows.push([
        c.record.referenceCode,
        c.record.damageDate,
        c.record.productName,
        c.record.reasonLabel,
        String(c.originalQty),
        String(c.reversedQty),
        String(c.effectiveDamagedQty),
        String(c.record.unitCostAtDamage),
        String(c.grossLossValue),
        String(c.totalExchangedQty),
        String(c.totalExchangedValue),
        String(c.qtyDifference),
        String(c.netFinancialDiff),
        exDetails
      ]);
    });

    const csvContent =
      '\uFEFF' +
      rows
        .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
        .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const periodLabel =
      reportMode === 'daily' ? reportDate : reportMode === 'monthly' ? reportMonth : 'all';
    a.download = `damaged-exchanged-report-${periodLabel}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Live previews for modals
  const damagePreviewLoss = roundMoney(
    Math.max(0, Number(damageQtyInput) || 0) * (selectedDamageProduct?.costPrice || 0)
  );

  const exchangeLivePreview = useMemo(() => {
    if (!selectedExchangeCase) return null;
    const qty = Math.max(0, roundQty(Number(exchangeQtyInput) || 0));
    const unitPrice = Math.max(0, roundMoney(Number(exchangeUnitPriceInput) || 0));
    const thisEntryValue = roundMoney(qty * unitPrice);
    const projectedExchangedQty = roundQty(selectedExchangeCase.totalExchangedQty + qty);
    const projectedExchangedVal = roundMoney(
      selectedExchangeCase.totalExchangedValue + thisEntryValue
    );
    const projectedQtyDiff = roundQty(
      projectedExchangedQty - selectedExchangeCase.effectiveDamagedQty
    );
    const projectedNetDiff = roundMoney(
      projectedExchangedVal - selectedExchangeCase.grossLossValue
    );
    return {
      thisEntryValue,
      projectedExchangedQty,
      projectedExchangedVal,
      projectedQtyDiff,
      projectedNetDiff
    };
  }, [selectedExchangeCase, exchangeQtyInput, exchangeUnitPriceInput]);

  const statusBadge = (c: DamageCaseSummary) => {
    switch (c.exchangeStatus) {
      case 'reversed':
        return (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 whitespace-nowrap">
            {isAr ? 'معكوس بالكامل' : 'Reversed'}
          </span>
        );
      case 'pending':
        return (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 whitespace-nowrap">
            {isAr ? 'بانتظار التبديل' : 'Pending Exchange'}
          </span>
        );
      case 'partial':
        return (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 whitespace-nowrap">
            {isAr ? 'تبديل جزئي' : 'Partial Exchange'}
          </span>
        );
      case 'full':
        return (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 whitespace-nowrap">
            {isAr ? 'تبديل كامل' : 'Full Exchange'}
          </span>
        );
      case 'surplus':
        return (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300 whitespace-nowrap">
            {isAr ? 'تبديل بفائض / ربح' : 'Surplus / Gain'}
          </span>
        );
    }
  };

  const renderNetDiffBadge = (netDiff: number) => {
    if (netDiff > 0) {
      return (
        <span className="inline-flex items-center gap-1 font-mono tabular-nums font-black text-emerald-700 dark:text-emerald-400">
          <TrendingUp className="w-3.5 h-3.5 shrink-0" />
          +{netDiff.toFixed(2)} {currencySymbol} ({isAr ? 'ربح صافي' : 'Net Profit'})
        </span>
      );
    }
    if (netDiff < 0) {
      return (
        <span className="inline-flex items-center gap-1 font-mono tabular-nums font-black text-rose-600 dark:text-rose-400">
          <TrendingDown className="w-3.5 h-3.5 shrink-0" />
          {netDiff.toFixed(2)} {currencySymbol} ({isAr ? 'خسارة صافية' : 'Net Loss'})
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 font-mono tabular-nums font-black text-slate-700 dark:text-slate-300">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        0.00 {currencySymbol} ({isAr ? 'تعويض متعادل' : 'Balanced'})
      </span>
    );
  };

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="flex-1 flex flex-col overflow-y-auto p-3 sm:p-4 space-y-4">
      {toast && (
        <div
          className={`px-3.5 py-2.5 rounded-xl border text-xs font-extrabold flex items-center justify-between gap-2 ${
            toast.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
            <ArrowLeftRight className="w-5 h-5 text-rose-600" />
            <span>{isAr ? 'السلعة التالفة والمبدلة لجميع المنتجات' : 'Damaged & Exchanged Goods'}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
            <Lock className="w-3 h-3 text-slate-400 shrink-0" />
            <span>
              {isAr
                ? 'سجل مالي ومخزني موثق غير قابل للحذف (بسعر الشراء) — التصحيح يتم بعملية عكسية موثقة فقط'
                : 'Immutable purchase-cost ledger — corrections are strictly via documented reversals'}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Sub-view switcher */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setSubView('ledger')}
              className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                subView === 'ledger'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>{isAr ? 'سجل التلف والتبديل' : 'Ledger'}</span>
            </button>
            <button
              type="button"
              onClick={() => setSubView('report')}
              className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                subView === 'report'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <FileBarChart2 className="w-3.5 h-3.5" />
              <span>{isAr ? 'التقرير اليومي والشهري' : 'Daily & Monthly Report'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowAlertConfig((p) => !p)}
            className="px-3 py-2 min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap hover:bg-slate-50"
          >
            <Settings2 className="w-4 h-4" />
            <span>{isAr ? 'حدود التنبيه' : 'Alert Rules'}</span>
          </button>

          <button
            type="button"
            onClick={openStandaloneExchangeModal}
            className="px-3 py-2 min-h-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap shadow-xs"
          >
            <PackagePlus className="w-4 h-4" />
            <span>{isAr ? '+ دخول سلعة مبدلة' : '+ Record Exchange'}</span>
          </button>

          <button
            type="button"
            onClick={openNewDamageModal}
            className="px-3.5 py-2 min-h-[40px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap shadow-xs"
          >
            <PackageMinus className="w-4 h-4" />
            <span>{isAr ? '+ تسجيل سلعة تالفة' : '+ Record Damage'}</span>
          </button>
        </div>
      </div>

      {/* Alert Threshold Settings Drawer */}
      {showAlertConfig && (
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex flex-wrap items-end gap-4">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
              {isAr ? 'التنبيه عند تكرار تلف المنتج (عدد المرات ≥)' : 'Repeat Damage Count Threshold (≥)'}
            </label>
            <input
              type="number"
              min={2}
              max={20}
              value={damageAlertConfig.minRepeatCount}
              onChange={(e) =>
                updateDamageAlertConfig({ minRepeatCount: Number(e.target.value) || 2 })
              }
              className="w-28 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-mono font-bold"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
              {isAr ? 'التنبيه عند تجاوز نسبة التلف من المخزون (% ≥)' : 'Max Stock Damage % Threshold (≥)'}
            </label>
            <input
              type="number"
              min={1}
              max={100}
              value={damageAlertConfig.maxStockPercent}
              onChange={(e) =>
                updateDamageAlertConfig({ maxStockPercent: Number(e.target.value) || 10 })
              }
              className="w-28 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-mono font-bold"
            />
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {isAr
              ? 'تظهر التنبيهات تلقائياً عند تكرر تلف أي منتج أو تجاوز كميته التالفة النسبة المحددة من مخزونه.'
              : 'Alerts trigger automatically when a product repeats damage or crosses the stock threshold.'}
          </p>
        </div>
      )}

      {/* Repeated Damage & Stock Threshold Alerts */}
      {damagedProductAlerts.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 font-black text-xs sm:text-sm">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>
                {isAr
                  ? `تنبيهات التلف المتكرر ونسبة المخزون (${damagedProductAlerts.length} منتج)`
                  : `Repeated & High-Ratio Damage Alerts (${damagedProductAlerts.length})`}
              </span>
            </div>
            <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
              {isAr
                ? `الحد: تكرار ≥ ${damageAlertConfig.minRepeatCount} | نسبة ≥ ${damageAlertConfig.maxStockPercent}%`
                : `Rules: ≥${damageAlertConfig.minRepeatCount}x | ≥${damageAlertConfig.maxStockPercent}%`}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
            {damagedProductAlerts.map((al) => (
              <button
                key={al.productId}
                type="button"
                onClick={() => {
                  setSubView('ledger');
                  setSearchQuery(al.productName);
                  setStatusFilter('all');
                }}
                className={`text-start p-2.5 rounded-xl border transition-colors ${
                  al.severity === 'critical'
                    ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-800 hover:bg-rose-100/70'
                    : 'bg-white dark:bg-slate-900 border-amber-200 dark:border-amber-800 hover:bg-amber-50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-extrabold text-xs text-slate-900 dark:text-white truncate">
                    {al.productName}
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-black whitespace-nowrap ${
                      al.severity === 'critical'
                        ? 'bg-rose-600 text-white'
                        : 'bg-amber-500 text-white'
                    }`}
                  >
                    {al.severity === 'critical' ? (isAr ? 'حرج' : 'Critical') : isAr ? 'تحذير' : 'Warn'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {al.isRepeated && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-200 whitespace-nowrap">
                      {isAr ? `تكرر ${al.incidentCount} مرات` : `${al.incidentCount}x repeated`}
                    </span>
                  )}
                  {al.exceedsStockPercent && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-900 dark:bg-amber-900/60 dark:text-amber-200 font-mono tabular-nums whitespace-nowrap">
                      {isAr ? `${al.damageStockPercent}% من المخزون` : `${al.damageStockPercent}% of stock`}
                    </span>
                  )}
                </div>
                <div className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                  {isAr ? 'تالف:' : 'Dmg:'} {al.effectiveDamagedQty} / {al.baselineStock} ·{' '}
                  {isAr ? 'خسارة:' : 'Loss:'} {al.totalGrossLoss.toFixed(2)} {currencySymbol}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Overall KPI Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            {isAr ? 'إجمالي التالف (بسعر الشراء)' : 'Total Damaged (Purchase Cost)'}
          </div>
          <div className="text-base sm:text-lg font-black text-rose-600 font-mono tabular-nums mt-0.5">
            -{overallTotals.totalGrossLossValue.toFixed(2)} {currencySymbol}
          </div>
          <div className="text-[11px] text-slate-500 font-mono tabular-nums">
            {overallTotals.totalDamagedQty} {isAr ? 'وحدة تالفة' : 'units'} · {overallTotals.damagedItemsCount}{' '}
            {isAr ? 'حالة' : 'cases'}
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            {isAr ? 'إجمالي السلع المبدلة الداخلة' : 'Total Exchanged Goods In'}
          </div>
          <div className="text-base sm:text-lg font-black text-emerald-600 font-mono tabular-nums mt-0.5">
            +{overallTotals.totalExchangedValue.toFixed(2)} {currencySymbol}
          </div>
          <div className="text-[11px] text-slate-500 font-mono tabular-nums">
            {overallTotals.totalExchangedQty} {isAr ? 'وحدة مبدلة' : 'units'} · {overallTotals.exchangeEntries.length}{' '}
            {isAr ? 'دخول' : 'entries'}
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            {isAr ? 'الفرق في الكمية والمالية الصافية' : 'Net Qty & Financial Diff'}
          </div>
          <div className="text-sm sm:text-base font-black mt-0.5">
            {renderNetDiffBadge(overallTotals.netFinalDiff)}
          </div>
          <div className="text-[11px] text-slate-500 font-mono tabular-nums">
            {isAr ? 'فرق الكمية:' : 'Qty diff:'}{' '}
            {overallTotals.qtyDifference > 0
              ? `+${overallTotals.qtyDifference}`
              : overallTotals.qtyDifference}
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            {isAr ? 'بانتظار التبديل أو جزئي' : 'Pending / Partial Cases'}
          </div>
          <div className="text-base sm:text-lg font-black text-amber-600 font-mono tabular-nums mt-0.5">
            {allCases.filter((c) => c.exchangeStatus === 'pending' || c.exchangeStatus === 'partial').length}
          </div>
          <div className="text-[11px] text-slate-500 font-mono tabular-nums">
            {isAr ? 'عمليات عكسية موثقة:' : 'Reversals:'} {damageReversals.length}
          </div>
        </div>
      </div>

      {/* LEDGER VIEW */}
      {subView === 'ledger' && (
        <div className="space-y-3">
          {/* Search & Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isAr
                    ? 'بحث بالسلعة، المرجع (DMG-...)، سبب التلف، أو المورد...'
                    : 'Search product, ref code, reason, supplier...'
                }
                className="w-full ps-9 pe-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  { id: 'all', label: isAr ? 'الكل' : 'All' },
                  { id: 'pending', label: isAr ? 'بانتظار التبديل' : 'Pending' },
                  { id: 'partial', label: isAr ? 'تبديل جزئي' : 'Partial' },
                  { id: 'settled', label: isAr ? 'مكتمل/فائض' : 'Settled' },
                  { id: 'cross_product', label: isAr ? 'تبديل بمنتج مختلف' : 'Diff Product' },
                  { id: 'reversed', label: isAr ? 'تم عكسه' : 'Reversed' }
                ] as { id: LedgerFilter; label: string }[]
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold whitespace-nowrap transition-colors ${
                    statusFilter === f.id
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {filteredCases.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-2">
              <p className="text-sm font-extrabold text-slate-700 dark:text-slate-200">
                {isAr
                  ? 'لا توجد عمليات سلعة تالفة مسجلة مطابقة للبحث'
                  : 'No damaged goods records match your filter'}
              </p>
              <p className="text-xs text-slate-500">
                {isAr
                  ? 'اضغط "+ تسجيل سلعة تالفة" لخصم التالف بسعر الشراء ومتابعة التبديل والأرباح/الخسائر الصافية.'
                  : 'Click "+ Record Damage" to deduct damaged stock at purchase cost and link exchanges.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredCases.map((c) => (
                <div
                  key={c.record.id}
                  className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-3"
                >
                  {/* Case Top Row */}
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-mono font-bold">
                          {c.record.referenceCode}
                        </span>
                        <span className="text-xs font-mono text-slate-500 flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {c.record.damageDate}
                        </span>
                        {statusBadge(c)}
                        {c.hasCrossProductExchange && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 whitespace-nowrap">
                            {isAr ? 'مبدل بمنتج مختلف' : 'Cross-Product'}
                          </span>
                        )}
                      </div>
                      <div className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                        {c.record.productName}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-400">
                        {isAr ? 'سبب التلف:' : 'Reason:'}{' '}
                        <span className="font-bold text-rose-700 dark:text-rose-400">
                          {c.record.reasonLabel}
                        </span>
                        {c.record.notes ? ` · ${c.record.notes}` : ''} ·{' '}
                        <span className="text-slate-400">{c.record.actor}</span>
                      </div>
                    </div>

                    {/* Immutable Actions: Exchange or Reversal ONLY (Never Delete) */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {c.effectiveDamagedQty > 0 && (
                        <button
                          type="button"
                          onClick={() => openExchangeModalForCase(c)}
                          className="px-3 py-1.5 min-h-[36px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1 whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{isAr ? 'إدخال سلعة مبدلة' : 'Add Exchange'}</span>
                        </button>
                      )}
                      {c.remainingReversibleQty > 0 && (
                        <button
                          type="button"
                          onClick={() => openReversalModal(c)}
                          className="px-3 py-1.5 min-h-[36px] rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 text-amber-800 dark:text-amber-200 text-xs font-extrabold flex items-center gap-1 whitespace-nowrap"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{isAr ? 'تصحيح عكسي موثق' : 'Documented Reversal'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Quantitative & Financial Diff Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs">
                    <div>
                      <div className="text-[10px] font-bold text-slate-500">
                        {isAr ? 'التالف الصافي' : 'Effective Damaged'}
                      </div>
                      <div className="font-mono font-black text-slate-900 dark:text-white tabular-nums">
                        {c.effectiveDamagedQty}{' '}
                        {c.reversedQty > 0 && (
                          <span className="text-[10px] text-amber-600">
                            ({isAr ? 'أصل:' : 'orig:'} {c.originalQty} / {isAr ? 'عكس:' : 'rev:'} {c.reversedQty})
                          </span>
                        )}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold text-slate-500">
                        {isAr ? 'الخسارة بسعر الشراء' : 'Loss (Cost)'}
                      </div>
                      <div className="font-mono font-black text-rose-600 tabular-nums">
                        -{c.grossLossValue.toFixed(2)} {currencySymbol}
                        <span className="block text-[10px] text-slate-400">
                          @{c.record.unitCostAtDamage.toFixed(2)}
                        </span>
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold text-slate-500">
                        {isAr ? 'المبدل الداخل' : 'Exchanged In'}
                      </div>
                      <div className="font-mono font-black text-emerald-600 tabular-nums">
                        {c.totalExchangedQty} ({c.totalExchangedValue.toFixed(2)} {currencySymbol})
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold text-slate-500">
                        {isAr ? 'فرق الكمية' : 'Qty Diff'}
                      </div>
                      <div
                        className={`font-mono font-black tabular-nums ${
                          c.qtyDifference >= 0 ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {c.qtyDifference > 0 ? `+${c.qtyDifference}` : c.qtyDifference}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold text-slate-500">
                        {isAr ? 'الفرق المالي الصافي' : 'Net Result'}
                      </div>
                      <div className="text-xs">{renderNetDiffBadge(c.netFinancialDiff)}</div>
                    </div>
                  </div>

                  {/* Linked Exchanges List */}
                  {c.exchanges.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-black text-emerald-700 dark:text-emerald-400">
                        {isAr ? 'عمليات دخول السلعة المبدلة المرتبطة:' : 'Linked Exchange Entries:'}
                      </div>
                      <div className="space-y-1">
                        {c.exchanges.map((ex) => (
                          <div
                            key={ex.id}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900 flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-[11px] text-slate-500">
                                {ex.entryDate}
                              </span>
                              <span className="font-extrabold text-slate-900 dark:text-white">
                                +{ex.quantity} × {ex.replacementProductName}
                              </span>
                              {ex.isDifferentProduct && (
                                <span className="px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900 text-indigo-700 dark:text-indigo-200 text-[10px] font-bold">
                                  {isAr ? 'صنف بديل مختلف' : 'Different SKU'}
                                </span>
                              )}
                              <span className="text-slate-600 dark:text-slate-300">
                                ({isAr ? 'المصدر:' : 'Source:'} <strong>{ex.supplierOrSource}</strong>)
                              </span>
                            </div>
                            <div className="font-mono font-black text-emerald-700 dark:text-emerald-300 tabular-nums">
                              +{ex.totalValue.toFixed(2)} {currencySymbol} (@{ex.unitPrice.toFixed(2)})
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Linked Reversals Audit Trail */}
                  {c.reversals.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[11px] font-black text-amber-700 dark:text-amber-400">
                        {isAr ? 'سجل التصحيحات العكسية الموثقة:' : 'Documented Reversals:'}
                      </div>
                      {c.reversals.map((rev) => (
                        <div
                          key={rev.id}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <span className="font-mono text-[11px] text-slate-500 me-2">
                              {rev.reversalDate}
                            </span>
                            <span className="font-bold text-amber-900 dark:text-amber-200">
                              {isAr ? 'تصحيح عكسي:' : 'Reversal:'} +{rev.quantity} {isAr ? 'وحدة' : 'units'} —{' '}
                              {rev.reason}
                            </span>
                          </div>
                          <span className="font-mono font-bold text-amber-800 dark:text-amber-300 tabular-nums">
                            +{rev.reversedLossValue.toFixed(2)} {currencySymbol}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* REPORT VIEW (Daily & Monthly) */}
      {subView === 'report' && (
        <div className="space-y-4">
          {/* Period Filter Bar */}
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setReportMode('daily')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold ${
                    reportMode === 'daily'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {isAr ? 'تقرير يومي' : 'Daily'}
                </button>
                <button
                  type="button"
                  onClick={() => setReportMode('monthly')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold ${
                    reportMode === 'monthly'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {isAr ? 'تقرير شهري' : 'Monthly'}
                </button>
                <button
                  type="button"
                  onClick={() => setReportMode('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold ${
                    reportMode === 'all'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {isAr ? 'الشامل' : 'All Time'}
                </button>
              </div>

              {reportMode === 'daily' && (
                <input
                  type="date"
                  value={reportDate}
                  onChange={(e) => setReportDate(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold"
                />
              )}
              {reportMode === 'monthly' && (
                <input
                  type="month"
                  value={reportMonth}
                  onChange={(e) => setReportMonth(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold"
                />
              )}
            </div>

            <button
              type="button"
              onClick={exportReportCsv}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 text-white text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>{isAr ? 'تصدير التقرير CSV' : 'Export CSV'}</span>
            </button>
          </div>

          {/* Report Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900">
              <div className="text-[11px] font-bold text-rose-700 dark:text-rose-300">
                {isAr ? 'الخسارة الإجمالية (التالف بسعر الشراء)' : 'Gross Damage Loss'}
              </div>
              <div className="text-lg font-black text-rose-700 dark:text-rose-400 font-mono tabular-nums mt-1">
                -{reportData.totalGrossLossValue.toFixed(2)} {currencySymbol}
              </div>
              <div className="text-[11px] text-rose-600/80 font-mono tabular-nums">
                {reportData.totalDamagedQty} {isAr ? 'وحدة تالفة' : 'units'}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
              <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                {isAr ? 'قيمة التبديل في الفترة' : 'Exchange Value'}
              </div>
              <div className="text-lg font-black text-emerald-700 dark:text-emerald-400 font-mono tabular-nums mt-1">
                +{reportData.totalExchangedValue.toFixed(2)} {currencySymbol}
              </div>
              <div className="text-[11px] text-emerald-600/80 font-mono tabular-nums">
                {reportData.totalExchangedQty} {isAr ? 'وحدة مبدلة' : 'units'}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] font-bold text-slate-500">
                {isAr ? 'الفرق في الكمية' : 'Quantity Difference'}
              </div>
              <div
                className={`text-lg font-black font-mono tabular-nums mt-1 ${
                  reportData.qtyDifference >= 0 ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                {reportData.qtyDifference > 0 ? `+${reportData.qtyDifference}` : reportData.qtyDifference}{' '}
                {isAr ? 'وحدة' : 'units'}
              </div>
              <div className="text-[11px] text-slate-500">
                {isAr ? 'مبدل ناقص تالف' : 'Exchanged - Damaged'}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-700">
              <div className="text-[11px] font-bold text-slate-500">
                {isAr ? 'الفرق النهائي (ربح أو خسارة صافية)' : 'Final Net Difference'}
              </div>
              <div className="mt-1 text-sm sm:text-base">{renderNetDiffBadge(reportData.netFinalDiff)}</div>
            </div>
          </div>

          {/* Reasons Breakdown */}
          <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
            <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
              {isAr ? 'توزيع أسباب التلف' : 'Damage Reasons Breakdown'}
            </h3>
            {reportData.reasonBreakdown.length === 0 ? (
              <p className="text-xs text-slate-500">
                {isAr ? 'لا توجد حالات تلف مسجلة في هذه الفترة.' : 'No damaged items in this period.'}
              </p>
            ) : (
              <div className="space-y-2">
                {reportData.reasonBreakdown.map((rb) => (
                  <div key={`${rb.reasonCode}-${rb.reasonLabel}`} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-extrabold text-slate-800 dark:text-slate-200">
                        {rb.reasonLabel} ({rb.casesCount} {isAr ? 'حالة' : 'cases'} · {rb.effectiveQty}{' '}
                        {isAr ? 'وحدة' : 'units'})
                      </span>
                      <span className="font-mono font-black text-rose-600 tabular-nums">
                        {rb.grossLossValue.toFixed(2)} {currencySymbol} ({rb.sharePercent}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-rose-500 rounded-full"
                        style={{ width: `${Math.min(100, Math.max(4, rb.sharePercent))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Period Damaged Table */}
          <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
            <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
              {isAr
                ? `السلع التالفة في الفترة (${reportData.damagedCases.length})`
                : `Damaged Goods (${reportData.damagedCases.length})`}
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 text-start">
                    <th className="py-2 px-2 text-start">{isAr ? 'التاريخ والمرجع' : 'Date / Ref'}</th>
                    <th className="py-2 px-2 text-start">{isAr ? 'السلعة التالفة' : 'Product'}</th>
                    <th className="py-2 px-2 text-start">{isAr ? 'السبب' : 'Reason'}</th>
                    <th className="py-2 px-2 text-start">{isAr ? 'الكمية' : 'Qty'}</th>
                    <th className="py-2 px-2 text-start">{isAr ? 'الخسارة (شراء)' : 'Loss'}</th>
                    <th className="py-2 px-2 text-start">{isAr ? 'المبدل' : 'Exchanged'}</th>
                    <th className="py-2 px-2 text-start">{isAr ? 'الفرق النهائي' : 'Net Diff'}</th>
                  </tr>
                </thead>
                <tbody>
                  {reportData.damagedCases.map((c) => (
                    <tr
                      key={c.record.id}
                      className="border-b border-slate-100 dark:border-slate-800/70"
                    >
                      <td className="py-2 px-2 font-mono">
                        <div>{c.record.damageDate}</div>
                        <div className="text-[10px] text-slate-400">{c.record.referenceCode}</div>
                      </td>
                      <td className="py-2 px-2 font-bold text-slate-900 dark:text-white">
                        {c.record.productName}
                      </td>
                      <td className="py-2 px-2">{c.record.reasonLabel}</td>
                      <td className="py-2 px-2 font-mono tabular-nums">{c.effectiveDamagedQty}</td>
                      <td className="py-2 px-2 font-mono font-bold text-rose-600 tabular-nums">
                        -{c.grossLossValue.toFixed(2)} {currencySymbol}
                      </td>
                      <td className="py-2 px-2 font-mono font-bold text-emerald-600 tabular-nums">
                        {c.totalExchangedQty} ({c.totalExchangedValue.toFixed(2)} {currencySymbol})
                      </td>
                      <td className="py-2 px-2">{renderNetDiffBadge(c.netFinancialDiff)}</td>
                    </tr>
                  ))}
                  {reportData.damagedCases.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-slate-400">
                        {isAr ? 'لا توجد سلع تالفة في هذه الفترة' : 'No damaged goods recorded'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Period Exchanged Goods Table */}
          <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
            <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
              {isAr
                ? `السلع المبدلة الداخلة في الفترة (${reportData.exchangeEntries.length})`
                : `Exchanged Goods Entered (${reportData.exchangeEntries.length})`}
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2 px-2 text-start">{isAr ? 'تاريخ الدخول' : 'Entry Date'}</th>
                    <th className="py-2 px-2 text-start">{isAr ? 'عملية التلف المرتبطة' : 'Linked Damage'}</th>
                    <th className="py-2 px-2 text-start">{isAr ? 'السلعة المبدلة' : 'Replacement'}</th>
                    <th className="py-2 px-2 text-start">{isAr ? 'المورد / المصدر' : 'Supplier / Source'}</th>
                    <th className="py-2 px-2 text-start">{isAr ? 'الكمية' : 'Qty'}</th>
                    <th className="py-2 px-2 text-start">{isAr ? 'سعر الوحدة' : 'Unit Price'}</th>
                    <th className="py-2 px-2 text-start">{isAr ? 'قيمة التبديل' : 'Total Value'}</th>
                  </tr>
                </thead>
                <tbody>
                  {reportData.exchangeEntries.map((ex) => (
                    <tr
                      key={ex.id}
                      className="border-b border-slate-100 dark:border-slate-800/70"
                    >
                      <td className="py-2 px-2 font-mono">{ex.entryDate}</td>
                      <td className="py-2 px-2">
                        <span className="font-mono text-[11px] text-slate-500 me-1">
                          {ex.damageReferenceCode || ex.damageRecordId}
                        </span>
                        <span className="text-slate-700 dark:text-slate-300">
                          ({ex.originalProductName})
                        </span>
                      </td>
                      <td className="py-2 px-2 font-bold text-slate-900 dark:text-white">
                        {ex.replacementProductName}
                        {ex.isDifferentProduct && (
                          <span className="ms-1.5 px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900 text-indigo-700 dark:text-indigo-200 text-[10px]">
                            {isAr ? 'مختلف' : 'Diff'}
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-2">{ex.supplierOrSource}</td>
                      <td className="py-2 px-2 font-mono font-bold tabular-nums">+{ex.quantity}</td>
                      <td className="py-2 px-2 font-mono tabular-nums">{ex.unitPrice.toFixed(2)}</td>
                      <td className="py-2 px-2 font-mono font-black text-emerald-600 tabular-nums">
                        +{ex.totalValue.toFixed(2)} {currencySymbol}
                      </td>
                    </tr>
                  ))}
                  {reportData.exchangeEntries.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-slate-400">
                        {isAr ? 'لا توجد سلع مبدلة داخلة في هذه الفترة' : 'No exchange entries'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: Record Damaged Goods (Immutable) */}
      {showDamageModal && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3"
        >
          <form
            onSubmit={handleSubmitNewDamage}
            className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  {isAr ? 'تسجيل سلعة تالفة (عملية غير قابلة للحذف)' : 'Record Damaged Goods'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {isAr
                    ? 'تُنقص الكمية من المخزون وتُسجل الخسارة بسعر الشراء'
                    : 'Deducts inventory and logs loss strictly at purchase cost'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDamageModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Product Search & Selector */}
            <div className="space-y-2">
              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                {isAr ? '1. اختر المنتج التالف (جميع المنتجات)' : '1. Select Damaged Product'}
              </label>
              <div className="flex gap-1.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={damageProductSearch}
                    onChange={(e) => setDamageProductSearch(e.target.value)}
                    placeholder={isAr ? 'ابحث بالاسم أو الباركود...' : 'Search by name or barcode...'}
                    className="w-full ps-9 pe-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowScannerForDamage(true)}
                  className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1 text-xs font-bold whitespace-nowrap"
                >
                  <Camera className="w-4 h-4" />
                  <span>{isAr ? 'سكان' : 'Scan'}</span>
                </button>
              </div>

              <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-800">
                {damageProductCandidates.map((p) => {
                  const isSel = p.id === damageProductId;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectDamageProduct(p)}
                      className={`w-full px-3 py-2 text-start flex items-center justify-between gap-2 text-xs transition-colors ${
                        isSel
                          ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-900 dark:text-rose-100 font-bold'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="truncate">
                        <span>{p.name}</span>
                        {p.barcode && (
                          <span className="ms-2 text-[10px] font-mono text-slate-400">
                            {p.barcode}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0 font-mono tabular-nums text-[11px]">
                        <span className={p.stock <= 0 ? 'text-rose-600 font-bold' : 'text-slate-600 dark:text-slate-300'}>
                          {isAr ? 'متوفر:' : 'Stock:'} {p.stock}
                        </span>
                        <span className="text-emerald-700 dark:text-emerald-400">
                          {isAr ? 'شراء:' : 'Cost:'} {Number(p.costPrice || 0).toFixed(2)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedDamageProduct && (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1">
                    {isAr
                      ? `2. الكمية التالفة (الأقصى: ${selectedDamageProduct.stock})`
                      : `2. Damaged Qty (Max: ${selectedDamageProduct.stock})`}
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0.01"
                    max={selectedDamageProduct.stock}
                    required
                    value={damageQtyInput}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setDamageQtyInput(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono font-black rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1">
                    {isAr ? '3. تاريخ التلف' : '3. Damage Date'}
                  </label>
                  <input
                    type="date"
                    required
                    value={damageDateInput}
                    onChange={(e) => setDamageDateInput(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1.5">
                {isAr ? '4. سبب التلف' : '4. Damage Reason'}
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {DAMAGE_REASON_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setDamageReasonCode(opt.code)}
                    className={`px-2.5 py-2 rounded-xl border text-xs font-bold text-start transition-colors ${
                      damageReasonCode === opt.code
                        ? 'bg-rose-600 border-rose-600 text-white'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {isAr ? opt.labelAr : opt.labelEn}
                  </button>
                ))}
              </div>
              {damageReasonCode === 'other' && (
                <input
                  type="text"
                  required
                  value={damageCustomReason}
                  onChange={(e) => setDamageCustomReason(e.target.value)}
                  placeholder={isAr ? 'اكتب سبب التلف بالتفصيل...' : 'Specify reason...'}
                  className="w-full mt-2 px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                {isAr ? 'ملاحظات إضافية (اختياري)' : 'Notes (Optional)'}
              </label>
              <input
                type="text"
                value={damageNotesInput}
                onChange={(e) => setDamageNotesInput(e.target.value)}
                placeholder={isAr ? 'رقم الدفعة أو تفاصيل التلف...' : 'Batch # or details...'}
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </div>

            {selectedDamageProduct && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-center justify-between text-xs">
                <span className="font-bold text-rose-800 dark:text-rose-200">
                  {isAr ? 'الخسارة المحسوبة بسعر الشراء:' : 'Loss at Purchase Cost:'}
                </span>
                <span className="font-mono font-black text-rose-700 dark:text-rose-300 text-sm tabular-nums">
                  -{damagePreviewLoss.toFixed(2)} {currencySymbol}
                </span>
              </div>
            )}

            <button
              type="submit"
              disabled={!selectedDamageProduct || selectedDamageProduct.stock <= 0}
              className="w-full py-3 rounded-2xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-black text-sm shadow-sm"
            >
              {isAr ? 'تأكيد تسجيل التالف وخصمه من المخزون' : 'Confirm Damage Record'}
            </button>
          </form>
        </div>
      )}

      {/* MODAL 2: Documented Reversal (No Delete) */}
      {reversalTargetCase && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3"
        >
          <form
            onSubmit={handleSubmitReversal}
            className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3.5 shadow-xl"
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  {isAr ? 'تصحيح عكسي موثق لعملية التلف' : 'Documented Damage Reversal'}
                </h3>
                <p className="text-[11px] text-slate-500 font-mono">
                  {reversalTargetCase.record.referenceCode} · {reversalTargetCase.record.productName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReversalTargetCase(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-800 dark:text-amber-200">
              {isAr
                ? `السجل الأصلي يبقى محفوظاً للتدقيق. المتبقي القابل للتصحيح العكسي: ${reversalTargetCase.remainingReversibleQty} وحدة.`
                : `Original record remains immutable. Remaining reversible qty: ${reversalTargetCase.remainingReversibleQty}.`}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? 'الكمية المعكوسة (تُرجع للمخزون)' : 'Reverse Quantity'}
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  max={reversalTargetCase.remainingReversibleQty}
                  required
                  value={reversalQtyInput}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setReversalQtyInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono font-black rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? 'تاريخ التصحيح' : 'Reversal Date'}
                </label>
                <input
                  type="date"
                  required
                  value={reversalDateInput}
                  onChange={(e) => setReversalDateInput(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'سبب التصحيح العكسي (إجباري)' : 'Reversal Reason (Required)'}
              </label>
              <input
                type="text"
                required
                value={reversalReasonInput}
                onChange={(e) => setReversalReasonInput(e.target.value)}
                placeholder={
                  isAr ? 'مثال: خطأ في عد الكمية التالفة أو تبين سلامة السلعة...' : 'Reason for reversal...'
                }
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                {isAr ? 'ملاحظات (اختياري)' : 'Notes (Optional)'}
              </label>
              <input
                type="text"
                value={reversalNotesInput}
                onChange={(e) => setReversalNotesInput(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-black text-sm shadow-sm"
            >
              {isAr ? 'اعتماد التصحيح العكسي وإرجاع المخزون' : 'Confirm Documented Reversal'}
            </button>
          </form>
        </div>
      )}

      {/* MODAL 3: Record Replacement / Exchanged Goods Entry */}
      {showExchangeModal && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3"
        >
          <form
            onSubmit={handleSubmitExchange}
            className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3.5 shadow-xl"
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  {isAr ? 'تسجيل دخول سلعة مبدلة' : 'Record Replacement Goods Entry'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {isAr
                    ? 'عملية دخول مستقلة مرتبطة بالتلف (تبديل جزئي، كامل، أو بمنتج مختلف)'
                    : 'Independent stock-in linked to damage (partial, full, or different product)'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowExchangeModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Linked Damage Record */}
            <div>
              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'عملية التلف الأصلية المرتبطة' : 'Linked Original Damage'}
              </label>
              <select
                value={exchangeTargetCaseId}
                onChange={(e) => handlePickExchangeCase(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold"
              >
                {allCases
                  .filter((c) => c.effectiveDamagedQty > 0)
                  .map((c) => (
                    <option key={c.record.id} value={c.record.id}>
                      {c.record.referenceCode} — {c.record.productName} ({isAr ? 'تالف:' : 'Dmg:'}{' '}
                      {c.effectiveDamagedQty} | {isAr ? 'خسارة:' : 'Loss:'} {c.grossLossValue.toFixed(2)})
                    </option>
                  ))}
              </select>
            </div>

            {/* Same Product vs Different Product Toggle */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
                  {isAr ? 'السلعة المبدلة الداخلة للمخزون' : 'Replacement Product Entering Stock'}
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const nextDiff = !exchangeDiffProduct;
                    setExchangeDiffProduct(nextDiff);
                    if (!nextDiff && selectedExchangeCase) {
                      const orig = productById.get(selectedExchangeCase.record.productId);
                      setExchangeReplacementProdId(selectedExchangeCase.record.productId);
                      setExchangeUnitPriceInput(
                        String(orig ? orig.costPrice : selectedExchangeCase.record.unitCostAtDamage)
                      );
                    }
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition-colors ${
                    exchangeDiffProduct
                      ? 'bg-indigo-600 border-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {exchangeDiffProduct
                    ? isAr
                      ? '✓ تبديل بمنتج مختلف'
                      : '✓ Different Product'
                    : isAr
                    ? 'تغيير لمنتج مختلف؟'
                    : 'Use Different Product?'}
                </button>
              </div>

              {exchangeDiffProduct ? (
                <div className="space-y-1.5">
                  <input
                    type="text"
                    value={exchangeProdSearch}
                    onChange={(e) => setExchangeProdSearch(e.target.value)}
                    placeholder={isAr ? 'ابحث عن المنتج البديل...' : 'Search replacement product...'}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                  <div className="max-h-32 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-800">
                    {exchangeProductCandidates.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handlePickReplacementProduct(p)}
                        className={`w-full px-3 py-1.5 text-start flex items-center justify-between text-xs ${
                          p.id === exchangeReplacementProdId
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 font-bold text-emerald-800 dark:text-emerald-200'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="truncate">{p.name}</span>
                        <span className="font-mono text-[11px] text-slate-500">
                          {Number(p.costPrice || 0).toFixed(2)} {currencySymbol}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs font-bold text-emerald-900 dark:text-emerald-200">
                  {selectedReplacementProduct?.name || selectedExchangeCase?.record.productName}
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-extrabold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? 'الكمية المبدلة' : 'Exchange Qty'}
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  required
                  value={exchangeQtyInput}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setExchangeQtyInput(e.target.value)}
                  className="w-full px-2.5 py-2 text-sm font-mono font-black rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block text-[11px] font-extrabold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? 'سعر الوحدة' : 'Unit Price'}
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  required
                  value={exchangeUnitPriceInput}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setExchangeUnitPriceInput(e.target.value)}
                  className="w-full px-2.5 py-2 text-sm font-mono font-black rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block text-[11px] font-extrabold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? 'تاريخ الدخول' : 'Entry Date'}
                </label>
                <input
                  type="date"
                  required
                  value={exchangeDateInput}
                  onChange={(e) => setExchangeDateInput(e.target.value)}
                  className="w-full px-2 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'المورد أو مصدر التبديل (إجباري)' : 'Supplier / Exchange Source (Required)'}
              </label>
              <input
                type="text"
                required
                list="kadi-damage-suppliers-list"
                value={exchangeSupplierInput}
                onChange={(e) => setExchangeSupplierInput(e.target.value)}
                placeholder={isAr ? 'اسم المورد أو الموزع أو الشركة...' : 'Supplier / distributor...'}
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
              <datalist id="kadi-damage-suppliers-list">
                {suppliers.map((s) => (
                  <option key={s.id} value={s.name} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                {isAr ? 'ملاحظات (اختياري)' : 'Notes (Optional)'}
              </label>
              <input
                type="text"
                value={exchangeNotesInput}
                onChange={(e) => setExchangeNotesInput(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </div>

            {/* Automatic Diff & Profit/Loss Live Preview */}
            {exchangeLivePreview && selectedExchangeCase && (
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600 dark:text-slate-300">
                    {isAr ? 'قيمة هذه السلعة المبدلة:' : 'This Entry Value:'}
                  </span>
                  <span className="font-mono font-black text-emerald-600 tabular-nums">
                    +{exchangeLivePreview.thisEntryValue.toFixed(2)} {currencySymbol}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600 dark:text-slate-300">
                    {isAr ? 'فرق الكمية بعد الإدخال:' : 'Projected Qty Diff:'}
                  </span>
                  <span className="font-mono font-bold tabular-nums">
                    {exchangeLivePreview.projectedQtyDiff > 0
                      ? `+${exchangeLivePreview.projectedQtyDiff}`
                      : exchangeLivePreview.projectedQtyDiff}
                  </span>
                </div>
                <div className="flex justify-between items-center pt-1 border-t border-slate-200 dark:border-slate-700">
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    {isAr ? 'صافي الربح أو الخسارة المتوقعة:' : 'Projected Net Outcome:'}
                  </span>
                  {renderNetDiffBadge(exchangeLivePreview.projectedNetDiff)}
                </div>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm shadow-sm"
            >
              {isAr ? 'تأكيد دخول السلعة المبدلة وزيادة المخزون' : 'Confirm Exchange & Add Stock'}
            </button>
          </form>
        </div>
      )}

      {showScannerForDamage && (
        <Suspense fallback={null}>
          <BarcodeScannerModal
            onClose={() => setShowScannerForDamage(false)}
            onScanned={handleDamageBarcodeScanned}
          />
        </Suspense>
      )}
    </div>
  );
};
