import React, { useMemo, useState } from 'react';
import { usePos } from '../../context/PosContext';
import { computeOutstandingCreditSummary } from '../../utils/invoicesTrash';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Lock,
  PackageCheck,
  ShieldAlert,
  Trash2,
  X
} from 'lucide-react';

interface ClearAllInvoicesModalProps {
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

export const ClearAllInvoicesModal: React.FC<ClearAllInvoicesModalProps> = ({
  onClose,
  onSuccess
}) => {
  const { orders, customers, currencySymbol, clearAllInvoicesToTrash } = usePos();

  const [pin, setPin] = useState('');
  const [confirmWord, setConfirmWord] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const creditSummary = useMemo(
    () => computeOutstandingCreditSummary(orders, customers),
    [orders, customers]
  );

  const canClear =
    orders.length > 0 &&
    !creditSummary.hasAnyCredit &&
    pin.trim().length > 0 &&
    confirmWord.trim() === 'مسح' &&
    !isSubmitting;

  const handleConfirmClear = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (orders.length === 0) {
      setErrorMsg('لا توجد فواتير حالية لمسحها.');
      return;
    }
    if (creditSummary.hasAnyCredit) {
      setErrorMsg(
        `لا يمكن المسح لأن الكريدي المتبقي هو ${creditSummary.totalOutstandingCredit.toFixed(
          2
        )} ${currencySymbol}. يجب أن يكون الكريدي 0.`
      );
      return;
    }
    if (!pin.trim()) {
      setErrorMsg('يرجى إدخال الرمز السري للمدير (PIN).');
      return;
    }
    if (confirmWord.trim() !== 'مسح') {
      setErrorMsg('يرجى كتابة كلمة "مسح" بالضبط للتأكيد.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await clearAllInvoicesToTrash({
        pin: pin.trim(),
        confirmationWord: confirmWord.trim()
      });
      if (!res.success) {
        setErrorMsg(res.message);
        return;
      }
      if (onSuccess) onSuccess(res.message);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      dir="rtl"
    >
      <div className="bg-slate-900 border border-rose-500/35 rounded-3xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto text-slate-100">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between gap-3 sticky top-0 bg-slate-900/95 backdrop-blur-xs z-10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0">
              <Trash2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-black text-white">مسح جميع الفواتير</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                يُستعمل فقط قبل بدء العمل أو عند تفويت المحل حيث الكريدي 0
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

        <form onSubmit={handleConfirmClear} className="p-4 sm:p-5 space-y-4">
          {/* Alert 1: Exact Invoice Count */}
          <div className="rounded-2xl bg-amber-500/10 border border-amber-500/35 p-3.5 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <p className="font-black text-amber-200 text-sm tabular-nums">
                تنبيه: سيتم نقل {orders.length} فاتورة إلى سلة المهملات
              </p>
              <p className="text-amber-200/85 leading-relaxed">
                {orders.length === 0
                  ? 'لا توجد فواتير حالية في السجل.'
                  : `تأكد قبل المتابعة: هذا الإجراء سينقل جميع الفواتير (${orders.length} فاتورة) من الواجهة إلى سلة المهملات لمدة 30 يوماً.`}
              </p>
            </div>
          </div>

          {/* Credit = 0 Guard Status */}
          <div
            className={`rounded-2xl border p-3.5 flex items-start gap-3 ${
              creditSummary.hasAnyCredit
                ? 'bg-rose-500/12 border-rose-500/40 text-rose-200'
                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
            }`}
          >
            {creditSummary.hasAnyCredit ? (
              <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            )}
            <div className="text-xs space-y-1 min-w-0">
              <p className="font-black tabular-nums">
                {creditSummary.hasAnyCredit
                  ? `شرط الكريدي غير مستوفى — الكريدي الحالي: ${creditSummary.totalOutstandingCredit.toFixed(
                      2
                    )} ${currencySymbol}`
                  : `شرط الكريدي مستوفى — الكريدي الحالي: 0.00 ${currencySymbol}`}
              </p>
              <p className="opacity-85 leading-relaxed">
                {creditSummary.hasAnyCredit
                  ? 'لا يمكن مسح الفواتير ما دام هناك كريدي على الزبناء أو فواتير غير مؤداة. قم بتصفية جميع الديون أولاً ليصبح الكريدي 0.'
                  : 'جميع الديون مصفّرة (0)، ويمكن تنفيذ العملية بأمان.'}
              </p>
            </div>
          </div>

          {/* Safety Rules Summary */}
          <div className="rounded-2xl bg-slate-800/70 border border-slate-700/80 p-3.5 space-y-2 text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <Download className="w-4 h-4 text-sky-400 shrink-0" />
              <span>
                قبل المسح، سيتم تلقائياً حفظ <b className="text-white">ملف نسخة احتياطية واحد</b> في الهاتف.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Trash2 className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                الفواتير تمشي لـ <b className="text-white">سلة المهملات لمدة 30 يوماً</b> مع إمكانية الاسترجاع، وبعد 30 يوماً يتم المسح النهائي ويبدأ الترقيم من <b className="text-white">1</b>.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <PackageCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-emerald-300 font-bold">
                المنتجات والمخزون والصور لا تُمس أبداً ولا يتم حذفها.
              </span>
            </div>
          </div>

          {/* PIN + Confirmation word "مسح" */}
          <div className="space-y-3 pt-1">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                1. أدخل الرمز السري للمدير (PIN)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={10}
                  value={pin}
                  onChange={(e) => {
                    setPin(e.target.value);
                    setErrorMsg(null);
                  }}
                  disabled={creditSummary.hasAnyCredit || orders.length === 0 || isSubmitting}
                  placeholder="••••"
                  className="w-full min-h-[44px] ps-10 pe-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono text-sm tracking-widest focus:outline-hidden focus:ring-2 focus:ring-rose-500 disabled:opacity-50"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                2. اكتب كلمة <span className="text-rose-400 font-black">&ldquo;مسح&rdquo;</span> للتأكيد
              </label>
              <input
                type="text"
                value={confirmWord}
                onChange={(e) => {
                  setConfirmWord(e.target.value);
                  setErrorMsg(null);
                }}
                disabled={creditSummary.hasAnyCredit || orders.length === 0 || isSubmitting}
                placeholder="اكتب: مسح"
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm font-bold focus:outline-hidden focus:ring-2 focus:ring-rose-500 disabled:opacity-50"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-rose-950/70 border border-rose-500/40 px-3.5 py-2.5 text-xs font-bold text-rose-200">
              {errorMsg}
            </div>
          )}

          {/* Footer Buttons */}
          <div className="flex items-center gap-2.5 pt-2">
            <button
              type="submit"
              disabled={!canClear}
              className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-sm font-black transition-colors flex items-center justify-center gap-2"
            >
              <Trash2 className="w-4 h-4" />
              <span>
                {isSubmitting ? 'جاري حفظ النسخة والنقل للسلة...' : 'حفظ النسخة ونقل الفواتير للسلة'}
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
