import React, { useState, useEffect, useId } from 'react';
import { Receipt, Calculator, Check, ChevronDown, ChevronUp, AlertCircle, Info } from 'lucide-react';
import { calculateRealCostWithTimbre, sanitizePositiveNumber } from '../../utils/timbreCalculator';

interface DroitDeTimbreCalculatorProps {
  currentCost?: number | string;
  onApplyRealCost: (realCostPrice: number) => void;
  currencySymbol?: string;
  isAr?: boolean;
  defaultExpanded?: boolean;
  compact?: boolean;
}

export const DroitDeTimbreCalculator: React.FC<DroitDeTimbreCalculatorProps> = ({
  currentCost = '',
  onApplyRealCost,
  currencySymbol = 'د.م',
  isAr = true,
  defaultExpanded = false,
  compact = false
}) => {
  const [isOpen, setIsOpen] = useState(defaultExpanded);
  const [costBeforeInput, setCostBeforeInput] = useState<string>('');
  const [quantityInput, setQuantityInput] = useState<string>('12');
  const [totalTimbreInput, setTotalTimbreInput] = useState<string>('0.60');
  const [justApplied, setJustApplied] = useState(false);
  const costBeforeId = useId();
  const quantityId = useId();
  const totalTimbreId = useId();

  // Sync initial cost price if not yet set in calculator
  useEffect(() => {
    if (!costBeforeInput && currentCost !== undefined && currentCost !== null && currentCost !== '') {
      const num = sanitizePositiveNumber(currentCost);
      if (num > 0) {
        setCostBeforeInput(String(num));
      }
    }
  }, [currentCost, costBeforeInput]);

  const result = calculateRealCostWithTimbre({
    costBeforeTimbre: costBeforeInput,
    quantity: quantityInput,
    totalTimbre: totalTimbreInput
  });

  const handleApply = () => {
    if (result.realCostPrice > 0) {
      onApplyRealCost(result.realCostPrice);
      setJustApplied(true);
      setTimeout(() => setJustApplied(false), 2200);
    }
  };

  return (
    <div className="my-2 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/50 dark:bg-amber-950/20 overflow-hidden text-xs transition-all">
      {/* Header toggle button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-3 py-2 flex items-center justify-between text-start text-amber-900 dark:text-amber-200 font-bold hover:bg-amber-100/60 dark:hover:bg-amber-900/30 transition-colors"
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-lg bg-amber-500/20 dark:bg-amber-400/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
            <Receipt className="w-3.5 h-3.5" />
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-extrabold text-[12px]">
              {isAr ? 'حساب droit de timbre (تمبر الفاتورة)' : 'Stamp Duty (Droit de timbre)'}
            </span>
            {result.hasTimbre && (
              <span className="px-1.5 py-0.5 rounded-md bg-emerald-600 text-white font-mono text-[10px] font-black">
                +{result.timbrePerUnit.toFixed(2)} {currencySymbol} / {isAr ? 'حبة' : 'unit'}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
          <span className="text-[10px] font-medium hidden sm:inline">
            {isOpen ? (isAr ? 'إخفاء' : 'Hide') : (isAr ? 'حساب السعر الحقيقي' : 'Calculate')}
          </span>
          {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </button>

      {/* Accordion Content */}
      {isOpen && (
        <div className="p-3 border-t border-amber-200/80 dark:border-amber-800/50 space-y-3 bg-white/70 dark:bg-slate-900/60">
          <div className="flex items-start gap-1.5 text-amber-800 dark:text-amber-300 text-[11px] leading-relaxed">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <span>
              {isAr
                ? 'قسمة قيمة droit de timbre على عدد السلعة وإضافتها لسعر الشراء قبل التمبر لإخراج سعر الشراء الحقيقي المعتمد في المخزون والأرباح.'
                : 'Divides total stamp duty by quantity and adds it to purchase cost to determine the true inventory cost.'}
            </span>
          </div>

          {/* 3 Input Fields Grid */}
          <div className={`grid gap-2.5 ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3'}`}>
            {/* 1. Cost Before Timbre */}
            <div>
              <label htmlFor={costBeforeId} className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'سعر الشراء قبل التمبر' : 'Cost before timbre'} ({currencySymbol})
              </label>
              <div className="relative">
                <input
                  id={costBeforeId}
                  type="text"
                  inputMode="decimal"
                  value={costBeforeInput}
                  onChange={(e) => {
                    const val = e.target.value.replace(/,/g, '.').replace(/[^\d.]/g, '');
                    setCostBeforeInput(val);
                  }}
                  placeholder="0.00"
                  className="w-full px-2.5 py-1.5 text-xs font-mono font-bold rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-amber-500 tabular-nums"
                />
              </div>
            </div>

            {/* 2. Quantity (عدد السلعة) */}
            <div>
              <label htmlFor={quantityId} className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'عدد السلعة (في الفاتورة/العلبة)' : 'Item quantity (lot/box)'}
              </label>
              <input
                id={quantityId}
                type="text"
                inputMode="numeric"
                value={quantityInput}
                onChange={(e) => {
                  const val = e.target.value.replace(/[^\d]/g, '');
                  setQuantityInput(val);
                }}
                placeholder="12"
                className="w-full px-2.5 py-1.5 text-xs font-mono font-bold rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-amber-500 tabular-nums"
              />
            </div>

            {/* 3. Total Timbre (قيمة droit de timbre) */}
            <div>
              <label htmlFor={totalTimbreId} className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'قيمة droit de timbre' : 'Total stamp duty'} ({currencySymbol})
              </label>
              <input
                id={totalTimbreId}
                type="text"
                inputMode="decimal"
                value={totalTimbreInput}
                onChange={(e) => {
                  const val = e.target.value.replace(/,/g, '.').replace(/[^\d.]/g, '');
                  setTotalTimbreInput(val);
                }}
                placeholder="0.60"
                className="w-full px-2.5 py-1.5 text-xs font-mono font-bold rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-amber-500 tabular-nums"
              />
            </div>
          </div>

          {/* Calculation Breakdown & Real Cost Result */}
          <div className="p-2.5 rounded-xl bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/40 border border-emerald-300 dark:border-emerald-800/70 space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="block text-[11px] font-medium text-emerald-900 dark:text-emerald-200">
                  {isAr ? 'حصة الحبة من التمبر (قسمة التمبر على العدد):' : 'Stamp per unit (timbre ÷ qty):'}
                </span>
                <span className="font-mono font-bold text-emerald-800 dark:text-emerald-300 text-xs tabular-nums">
                  {result.totalTimbre.toFixed(2)} ÷ {result.quantity || 1} ={' '}
                  <span className="font-black underline">+{result.timbrePerUnit.toFixed(2)} {currencySymbol}</span>
                </span>
              </div>

              <div className="text-start sm:text-end">
                <span className="block text-[11px] font-medium text-emerald-900 dark:text-emerald-200">
                  {isAr ? 'سعر السلعة الحقيقي المعتمد بالتمبر:' : 'Real Purchase Cost with Stamp:'}
                </span>
                <span className="font-mono font-black text-emerald-700 dark:text-emerald-400 text-sm tabular-nums">
                  {result.realCostPrice.toFixed(2)} {currencySymbol}
                </span>
              </div>
            </div>

            <div className="pt-1.5 border-t border-emerald-200/80 dark:border-emerald-800/50 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium">
                {isAr
                  ? 'هذا السعر الحقيقي هو الذي يدخل إلى التطبيق والمخزون ويعتمد في حساب الربح.'
                  : 'This real cost is recorded in inventory and used to calculate profit.'}
              </span>

              <button
                type="button"
                onClick={handleApply}
                disabled={!(result.realCostPrice > 0)}
                className={`px-3 py-1.5 rounded-lg text-xs font-black flex items-center gap-1.5 transition-all shadow-xs ${
                  justApplied
                    ? 'bg-emerald-600 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white disabled:opacity-50 disabled:pointer-events-none'
                }`}
              >
                {justApplied ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تم التطبيق بنجاح!' : 'Applied!'}</span>
                  </>
                ) : (
                  <>
                    <Calculator className="w-3.5 h-3.5" />
                    <span>
                      {isAr
                        ? `اعتماد السعر الحقيقي (${result.realCostPrice.toFixed(2)} ${currencySymbol})`
                        : `Apply Real Cost (${result.realCostPrice.toFixed(2)})`}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default DroitDeTimbreCalculator;
