import React, { useEffect, useMemo, useState } from 'react';
import { usePos } from '../../context/PosContext';
import {
  auditHistoricalInvoices,
  InvoiceAuditFinding,
  InvoiceAuditIssueType
} from '../../utils/posLedgerMath';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  SearchCheck,
  Sparkles,
  Wrench,
  X
} from 'lucide-react';

interface InvoiceAuditModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type IssueFilter = 'all' | InvoiceAuditIssueType;

export const InvoiceAuditModal: React.FC<InvoiceAuditModalProps> = ({ isOpen, onClose }) => {
  const { orders, products, applyInvoiceAuditRepairs, currencySymbol, language } = usePos();
  const isAr = language === 'ar';

  const auditReport = useMemo(
    () => auditHistoricalInvoices(orders, products),
    [orders, products]
  );

  const [filter, setFilter] = useState<IssueFilter>('all');
  const [costDrafts, setCostDrafts] = useState<Record<string, string>>({});
  const [repairToast, setRepairToast] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setRepairToast(null);
      return;
    }
    const nextDrafts: Record<string, string> = {};
    auditReport.findings.forEach((f) => {
      nextDrafts[f.orderId] = f.suggestedCost.toFixed(2);
    });
    setCostDrafts(nextDrafts);
  }, [isOpen, auditReport.findings]);

  const filteredFindings = useMemo(() => {
    if (filter === 'all') return auditReport.findings;
    return auditReport.findings.filter((f) => f.issueType === filter);
  }, [auditReport.findings, filter]);

  const getDraftCost = (f: InvoiceAuditFinding): number => {
    const raw = costDrafts[f.orderId];
    if (raw === undefined) return f.suggestedCost;
    const parsed = parseFloat(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : f.suggestedCost;
  };

  const handleFixSingle = (f: InvoiceAuditFinding) => {
    const newCostTotal = getDraftCost(f);
    const newGrandTotal = f.issueType === 'zero_amount' ? f.suggestedAmount : undefined;
    const baseAmount = newGrandTotal ?? f.currentAmount;
    const count = applyInvoiceAuditRepairs([
      {
        orderId: f.orderId,
        newCostTotal,
        newProfitTotal: Number((baseAmount - newCostTotal).toFixed(2)),
        ...(newGrandTotal !== undefined ? { newGrandTotal } : {})
      }
    ]);
    if (count > 0) {
      setRepairToast(
        isAr
          ? `تم تصحيح الفاتورة ${f.orderNumber} بنجاح`
          : `Fixed invoice ${f.orderNumber}`
      );
      window.setTimeout(() => setRepairToast(null), 3500);
    }
  };

  const handleFixAll = () => {
    if (auditReport.findings.length === 0) return;
    const batch = auditReport.findings.map((f) => {
      const newCostTotal = getDraftCost(f);
      const newGrandTotal = f.issueType === 'zero_amount' ? f.suggestedAmount : undefined;
      const baseAmount = newGrandTotal ?? f.currentAmount;
      return {
        orderId: f.orderId,
        newCostTotal,
        newProfitTotal: Number((baseAmount - newCostTotal).toFixed(2)),
        ...(newGrandTotal !== undefined ? { newGrandTotal } : {})
      };
    });
    const count = applyInvoiceAuditRepairs(batch);
    if (count > 0) {
      setRepairToast(
        isAr
          ? `تم تدقيق وإصلاح ${count} فاتورة بنجاح — الأرباح محدثة الآن 100%`
          : `Repaired ${count} invoices cleanly`
      );
      window.setTimeout(() => setRepairToast(null), 4000);
    }
  };

  const getIssueBadge = (type: InvoiceAuditIssueType) => {
    switch (type) {
      case 'excessive_cost':
        return {
          label: isAr ? 'تكلفة غير منطقية' : 'Inflated Cost',
          cls: 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
        };
      case 'missing_cost':
        return {
          label: isAr ? 'تكلفة مفقودة' : 'Missing Cost',
          cls: 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
        };
      case 'profit_mismatch':
        return {
          label: isAr ? 'تضارب الربح' : 'Profit Mismatch',
          cls: 'bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800'
        };
      case 'zero_amount':
        return {
          label: isAr ? 'مبلغ صفر' : 'Zero Amount',
          cls: 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800'
        };
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/60 backdrop-blur-xs"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div
        role="dialog"
        aria-label={isAr ? 'أداة تدقيق وإصلاح الفواتير القديمة' : 'Historical Invoice Audit'}
        className="w-full max-w-4xl max-h-[88vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/80 dark:bg-slate-900">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
              <SearchCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                {isAr ? 'أداة تدقيق وتصحيح الفواتير القديمة' : 'Historical Invoice Audit & Repair'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isAr
                  ? 'فحص تلقائي لاكتشاف الفواتير ذات التكلفة المفقودة أو غير المنطقية وإصلاحها بضغطة واحدة'
                  : 'Scan orders for missing, inflated, or mismatched cost/profit and repair in one click'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            title={isAr ? 'إغلاق' : 'Close'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {isAr ? 'الفواتير المفحوصة' : 'Scanned'}
            </div>
            <div className="text-lg font-black text-slate-900 dark:text-white font-mono tabular-nums mt-0.5">
              {auditReport.totalScanned}
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70">
            <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              {isAr ? 'فواتير سليمة 100%' : 'Clean Invoices'}
            </div>
            <div className="text-lg font-black text-emerald-700 dark:text-emerald-400 font-mono tabular-nums mt-0.5">
              {auditReport.cleanCount}
            </div>
          </div>

          <div
            className={`p-3 rounded-2xl border ${
              auditReport.flaggedCount > 0
                ? 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/70'
                : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80'
            }`}
          >
            <div
              className={`text-[11px] font-bold ${
                auditReport.flaggedCount > 0
                  ? 'text-rose-700 dark:text-rose-300'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {isAr ? 'تحتاج مراجعة/إصلاح' : 'Flagged Issues'}
            </div>
            <div
              className={`text-lg font-black font-mono tabular-nums mt-0.5 ${
                auditReport.flaggedCount > 0
                  ? 'text-rose-700 dark:text-rose-400'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {auditReport.flaggedCount}
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-indigo-50/75 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/70">
            <div className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
              {isAr ? 'تأثير التصحيح على الربح' : 'Profit Correction'}
            </div>
            <div
              className={`text-lg font-black font-mono tabular-nums mt-0.5 ${
                auditReport.estimatedProfitDelta >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-amber-700 dark:text-amber-300'
              }`}
            >
              {auditReport.estimatedProfitDelta >= 0 ? '+' : ''}
              {auditReport.estimatedProfitDelta.toFixed(2)} {currencySymbol}
            </div>
          </div>
        </div>

        {/* Inline Feedback Toast */}
        {repairToast && (
          <div className="mx-5 mt-3 px-4 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{repairToast}</span>
          </div>
        )}

        {/* Filter Chips & Bulk Fix */}
        {auditReport.flaggedCount > 0 && (
          <div className="px-5 pt-3 pb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: isAr ? `الكل (${auditReport.flaggedCount})` : `All (${auditReport.flaggedCount})` },
                  { id: 'excessive_cost', label: isAr ? 'تكلفة غير منطقية' : 'Inflated Cost' },
                  { id: 'missing_cost', label: isAr ? 'تكلفة مفقودة' : 'Missing Cost' },
                  { id: 'profit_mismatch', label: isAr ? 'تضارب الربح' : 'Profit Mismatch' }
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                    filter === tab.id
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleFixAll}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 shadow-xs transition-all active:scale-95"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {isAr
                  ? `إصلاح الكل بضغطة واحدة (${auditReport.flaggedCount})`
                  : `Fix All (${auditReport.flaggedCount})`}
              </span>
            </button>
          </div>
        )}

        {/* Findings List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {auditReport.flaggedCount === 0 ? (
            <div className="py-12 px-4 text-center space-y-3 bg-emerald-50/40 dark:bg-emerald-950/15 rounded-3xl border border-dashed border-emerald-200 dark:border-emerald-800/70">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                <ClipboardCheck className="w-6 h-6" />
              </div>
              <div className="text-sm font-black text-slate-900 dark:text-white">
                {isAr
                  ? 'ممتاز! جميع الفواتير سليمة 100% ولا توجد أي أخطاء في التكلفة أو الربح'
                  : 'Great! All historical invoices are 100% clean.'}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                {isAr
                  ? `تم فحص ${auditReport.totalScanned} فاتورة وتأكد النظام من تطابق المبيعات والتكلفة وصافي الربح لكل فاتورة.`
                  : `Scanned ${auditReport.totalScanned} invoices with zero anomalies detected.`}
              </p>
            </div>
          ) : filteredFindings.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              {isAr ? 'لا توجد فواتير ضمن هذا التصنيف.' : 'No invoices match this filter.'}
            </div>
          ) : (
            filteredFindings.map((f) => {
              const badge = getIssueBadge(f.issueType);
              const draftCost = getDraftCost(f);
              const targetAmount = f.issueType === 'zero_amount' ? f.suggestedAmount : f.currentAmount;
              const previewProfit = Number((targetAmount - draftCost).toFixed(2));
              const dateLabel = new Date(f.date).toLocaleDateString(
                isAr ? 'ar-MA' : 'en-GB',
                { year: 'numeric', month: 'short', day: 'numeric' }
              );

              return (
                <div
                  key={f.orderId}
                  className="p-4 rounded-2xl bg-slate-50/75 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-black text-sm text-slate-900 dark:text-white">
                          {f.orderNumber}
                        </span>
                        <span className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold border ${badge.cls}`}>
                          {badge.label}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {dateLabel}
                        </span>
                        {f.customerName && (
                          <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                            · {f.customerName}
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>{isAr ? f.reasonAr : f.reasonEn}</span>
                      </p>
                      {f.itemsSummary && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {isAr ? 'السلع:' : 'Items:'} {f.itemsSummary}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleFixSingle(f)}
                      className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5 shrink-0 transition-colors"
                    >
                      <Wrench className="w-3.5 h-3.5" />
                      <span>{isAr ? 'إصلاح الفاتورة' : 'Fix Invoice'}</span>
                    </button>
                  </div>

                  {/* Before vs Editable After Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-slate-200/80 dark:border-slate-700/80 text-xs">
                    <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                      <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                        {isAr ? 'مبلغ البيع' : 'Sale Amount'}
                      </div>
                      <div className="font-mono font-black text-slate-900 dark:text-white mt-0.5 tabular-nums">
                        {targetAmount.toFixed(2)} {currencySymbol}
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                      <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                        {isAr ? 'التكلفة الحالية' : 'Current Cost'}
                      </div>
                      <div className="font-mono font-bold text-rose-600 dark:text-rose-400 mt-0.5 tabular-nums line-through">
                        {f.currentCost.toFixed(2)} {currencySymbol}
                      </div>
                    </div>

                    <div className="p-2 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700">
                      <label className="block text-[10px] font-extrabold text-amber-800 dark:text-amber-300 mb-0.5">
                        {isAr ? 'التكلفة المصححة' : 'Corrected Cost'}
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={costDrafts[f.orderId] ?? f.suggestedCost.toFixed(2)}
                        onChange={(e) =>
                          setCostDrafts((prev) => ({
                            ...prev,
                            [f.orderId]: e.target.value
                          }))
                        }
                        className="w-full px-2 py-1 text-xs font-mono font-black bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500"
                      />
                    </div>

                    <div className="p-2.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                      <div className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300">
                        {isAr ? 'الربح بعد الإصلاح' : 'Fixed Profit'}
                      </div>
                      <div
                        className={`font-mono font-black mt-0.5 tabular-nums ${
                          previewProfit >= 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {previewProfit >= 0 ? '+' : ''}
                        {previewProfit.toFixed(2)} {currencySymbol}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 flex items-center justify-between gap-3">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {isAr
              ? 'ملاحظة: يمكنك تعديل التكلفة المقترحة يدوياً لأي فاتورة قبل الضغط على إصلاح.'
              : 'Tip: You can edit the suggested cost for any invoice before clicking Fix.'}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold transition-colors"
          >
            {isAr ? 'إغلاق' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
