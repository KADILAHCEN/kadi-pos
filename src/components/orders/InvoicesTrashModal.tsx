import React, { useEffect, useState } from 'react';
import { usePos } from '../../context/PosContext';
import { getTrashBatchRemainingDays, TRASH_RETENTION_DAYS } from '../../utils/invoicesTrash';
import { formatOrderTimeHM, formatYMDToDisplayDMY, toLocalDateYMD } from '../../utils/invoiceArchive';
import {
  CheckCircle2,
  Clock,
  FileText,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X
} from 'lucide-react';

interface InvoicesTrashModalProps {
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

export const InvoicesTrashModal: React.FC<InvoicesTrashModalProps> = ({
  onClose,
  onSuccess
}) => {
  const {
    invoicesTrashState,
    restoreInvoicesFromTrash,
    purgeExpiredInvoicesTrashNow,
    currencySymbol
  } = usePos();

  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    purgeExpiredInvoicesTrashNow();
  }, [purgeExpiredInvoicesTrashNow]);

  const handleRestoreBatch = (batchId: string) => {
    const res = restoreInvoicesFromTrash(batchId);
    setFeedback({ ok: res.success, msg: res.message });
    if (res.success && onSuccess) {
      onSuccess(res.message);
      onClose();
    }
  };

  const totalTrashedInvoices = invoicesTrashState.batches.reduce(
    (sum, b) => sum + b.orders.length,
    0
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      dir="rtl"
    >
      <div className="bg-slate-900 border border-slate-700 rounded-3xl shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto text-slate-100">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between gap-3 sticky top-0 bg-slate-900/95 backdrop-blur-xs z-10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/35 text-amber-400 flex items-center justify-center shrink-0">
              <Trash2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-black text-white">
                سلة المهملات — الفواتير ({totalTrashedInvoices})
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                تبقى الفواتير هنا لمدة {TRASH_RETENTION_DAYS} يوماً قبل المسح النهائي
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Policy info banner */}
          <div className="rounded-2xl bg-slate-800/70 border border-slate-700 p-3.5 text-xs text-slate-300 space-y-1">
            <p className="font-bold text-white flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-amber-400 shrink-0" />
              <span>مدة الاحتفاظ: 30 يوماً — وبعدها المسح نهائي ويبدأ الترقيم من 1</span>
            </p>
            <p className="text-slate-400 leading-relaxed">
              زر &ldquo;استرجاع&rdquo; يعيد كل الفواتير بنفس أرقامها (#KD-...) ومبالغها وحالات الدفع والكريدي، ولا يتم مسح المنتجات أبداً.
            </p>
          </div>

          {feedback && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs font-bold border ${
                feedback.ok
                  ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                  : 'bg-rose-950/60 border-rose-500/40 text-rose-200'
              }`}
            >
              {feedback.msg}
            </div>
          )}

          {invoicesTrashState.batches.length === 0 ? (
            <div className="py-10 text-center space-y-3 rounded-2xl bg-slate-950/60 border border-slate-800">
              <Trash2 className="w-10 h-10 text-slate-600 mx-auto" />
              <p className="text-sm font-bold text-slate-300">سلة المهملات فارغة حالياً</p>
              {invoicesTrashState.sequenceStartFromOne && (
                <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-xs font-bold text-emerald-300">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>تم المسح النهائي بعد 30 يوماً — الفواتير الجديدة تبدأ من #KD-1</span>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {invoicesTrashState.batches.map((batch) => {
                const remainingDays = getTrashBatchRemainingDays(batch);
                const trashedDateDisplay = `${formatYMDToDisplayDMY(
                  toLocalDateYMD(batch.trashedAt)
                )} · ${formatOrderTimeHM(batch.trashedAt)}`;
                const previewNumbers = batch.orders
                  .slice(0, 4)
                  .map((o) => o.orderNumber)
                  .join('، ');

                return (
                  <div
                    key={batch.id}
                    className="rounded-2xl bg-slate-950/80 border border-slate-800 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs text-slate-400 tabular-nums">
                          تاريخ المسح: {trashedDateDisplay}
                        </p>
                        <p className="text-sm font-black text-white mt-0.5 tabular-nums">
                          {batch.ordersCount} فاتورة · الإجمالي {batch.totalAmount.toFixed(2)}{' '}
                          {currencySymbol}
                        </p>
                      </div>

                      <div className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-black tabular-nums">
                        متبقي {remainingDays} يوم من {TRASH_RETENTION_DAYS}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-300">
                      <div className="rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 flex items-center gap-2">
                        <FileText className="w-4 h-4 text-sky-400 shrink-0" />
                        <span className="truncate">
                          النسخة المحفوظة: {batch.backupFilename || 'تم الحفظ'}
                        </span>
                      </div>
                      <div className="rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 flex items-center gap-2 tabular-nums">
                        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>
                          الكريدي المحفوظ: {batch.creditTotal.toFixed(2)} {currencySymbol}
                        </span>
                      </div>
                    </div>

                    {previewNumbers && (
                      <p className="text-[11px] text-slate-400 font-mono truncate">
                        أرقام الفواتير: {previewNumbers}
                        {batch.orders.length > 4 ? ` (+${batch.orders.length - 4})` : ''}
                      </p>
                    )}

                    <div className="pt-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleRestoreBatch(batch.id)}
                        className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-colors"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>استرجاع</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
