import React, { useMemo, useState } from 'react';
import { Calculator, Check, Edit3 } from 'lucide-react';
import { parseMoroccanNumber, sanitizeDecimalInput } from '../../utils/priceAlerts';
import {
  CurrencyInputUnit,
  PricingComponentUnit,
  calculateReversePricing,
  formatMoroccanSubUnit
} from '../../utils/reversePricing';

interface ReversePricingCalculatorProps {
  isEnabled: boolean;
  onToggle: (nextEnabled: boolean) => void;
  initialPurchaseDh?: number;
  isAr: boolean;
  currencySymbol: string;
  onAcceptPrice: (sellingPriceDh: number, purchasePriceDh: number) => void;
  onRequestManualEdit: () => void;
}

export const ReversePricingCalculator: React.FC<ReversePricingCalculatorProps> = ({
  isEnabled,
  onToggle,
  initialPurchaseDh = 0,
  isAr,
  currencySymbol,
  onAcceptPrice,
  onRequestManualEdit
}) => {
  const [purchaseInput, setPurchaseInput] = useState<string>('');
  const [purchaseUnit, setPurchaseUnit] = useState<CurrencyInputUnit>('dh');

  const [profitInput, setProfitInput] = useState<string>('');
  const [profitUnit, setProfitUnit] = useState<PricingComponentUnit>('percent');

  const [expenseInput, setExpenseInput] = useState<string>('');
  const [expenseUnit, setExpenseUnit] = useState<PricingComponentUnit>('percent');

  const [justAccepted, setJustAccepted] = useState<boolean>(false);

  // Sync purchase input once when toggling ON if the user already entered costPrice manually
  const handleToggle = () => {
    const next = !isEnabled;
    if (next && !purchaseInput.trim() && initialPurchaseDh > 0) {
      setPurchaseInput(String(initialPurchaseDh));
      setPurchaseUnit('dh');
    }
    setJustAccepted(false);
    onToggle(next);
  };

  const parsedPurchase = parseMoroccanNumber(purchaseInput);
  const parsedProfit = parseMoroccanNumber(profitInput);
  const parsedExpense = parseMoroccanNumber(expenseInput);

  const result = useMemo(
    () =>
      calculateReversePricing({
        purchaseValue: parsedPurchase,
        purchaseUnit,
        profitValue: parsedProfit,
        profitUnit,
        expenseValue: parsedExpense,
        expenseUnit
      }),
    [parsedPurchase, purchaseUnit, parsedProfit, profitUnit, parsedExpense, expenseUnit]
  );

  const currencyUnits: Array<{ key: CurrencyInputUnit; labelAr: string; labelEn: string }> = [
    { key: 'dh', labelAr: 'درهم', labelEn: 'DH' },
    { key: 'centime', labelAr: 'سنتيم', labelEn: 'Centime' },
    { key: 'rial', labelAr: 'ريال', labelEn: 'Rial' }
  ];

  const componentUnits: Array<{ key: PricingComponentUnit; labelAr: string; labelEn: string }> = [
    { key: 'percent', labelAr: '%', labelEn: '%' },
    { key: 'dh', labelAr: 'درهم', labelEn: 'DH' },
    { key: 'centime', labelAr: 'سنتيم', labelEn: 'Centime' },
    { key: 'rial', labelAr: 'ريال', labelEn: 'Rial' }
  ];

  return (
    <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Calculator className="w-4 h-4 text-emerald-600 shrink-0" />
          <div>
            <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
              {isAr ? 'حاسبة التسعير العكسي' : 'Reverse Pricing Calculator'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {isEnabled
                ? isAr
                  ? '1 درهم = 100 سنتيم = 20 ريال'
                  : '1 DH = 100 Centimes = 20 Rials'
                : isAr
                ? 'اختيارية — شعلها إلا بغيتي تحسب ثمن البيع من الشراء والربح والمصاريف'
                : 'Optional — enable to compute selling price from cost, profit & expenses'}
            </div>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={isEnabled}
          onClick={handleToggle}
          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-colors shrink-0 ${
            isEnabled
              ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
              : 'bg-white dark:bg-slate-800 hover:border-emerald-500 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
          }`}
        >
          {isEnabled
            ? isAr
              ? 'مفعلة (طفيها)'
              : 'On (Turn off)'
            : isAr
            ? 'تشغيل الحاسبة'
            : 'Enable'}
        </button>
      </div>

      {isEnabled && (
        <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-3">
          {/* 1. Purchase Price (ثمن الشراء) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                {isAr ? 'ثمن الشراء' : 'Purchase Price'}
              </label>
              {purchaseUnit !== 'dh' && result.purchaseDh > 0 && (
                <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  = {result.purchaseDh.toFixed(2)} {currencySymbol}
                </span>
              )}
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                inputMode="decimal"
                value={purchaseInput}
                onChange={(e) => {
                  setPurchaseInput(sanitizeDecimalInput(e.target.value));
                  setJustAccepted(false);
                }}
                placeholder="0"
                className="flex-1 px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold tabular-nums text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-hidden"
              />
              <div className="grid grid-cols-3 gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg shrink-0">
                {currencyUnits.map((u) => (
                  <button
                    key={u.key}
                    type="button"
                    onClick={() => {
                      setPurchaseUnit(u.key);
                      setJustAccepted(false);
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                      purchaseUnit === u.key
                        ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {isAr ? u.labelAr : u.labelEn}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 2. Profit & Expenses (الربح والمصاريف) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Profit */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                  {isAr ? 'الربح' : 'Profit'}
                </label>
                {profitUnit !== 'percent' && profitUnit !== 'dh' && result.profitDhPart > 0 && (
                  <span className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    = {result.profitDhPart.toFixed(2)} {currencySymbol}
                  </span>
                )}
              </div>
              <input
                type="text"
                inputMode="decimal"
                value={profitInput}
                onChange={(e) => {
                  setProfitInput(sanitizeDecimalInput(e.target.value));
                  setJustAccepted(false);
                }}
                placeholder={profitUnit === 'percent' ? '20' : '0'}
                className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold tabular-nums text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-hidden"
              />
              <div className="grid grid-cols-4 gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {componentUnits.map((u) => (
                  <button
                    key={u.key}
                    type="button"
                    onClick={() => {
                      setProfitUnit(u.key);
                      setJustAccepted(false);
                    }}
                    className={`px-1.5 py-1 rounded-md text-[10px] font-bold transition-colors ${
                      profitUnit === u.key
                        ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {isAr ? u.labelAr : u.labelEn}
                  </button>
                ))}
              </div>
            </div>

            {/* Expenses */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                  {isAr ? 'المصاريف' : 'Expenses'}
                </label>
                {expenseUnit !== 'percent' && expenseUnit !== 'dh' && result.expenseDhPart > 0 && (
                  <span className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    = {result.expenseDhPart.toFixed(2)} {currencySymbol}
                  </span>
                )}
              </div>
              <input
                type="text"
                inputMode="decimal"
                value={expenseInput}
                onChange={(e) => {
                  setExpenseInput(sanitizeDecimalInput(e.target.value));
                  setJustAccepted(false);
                }}
                placeholder={expenseUnit === 'percent' ? '10' : '0'}
                className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold tabular-nums text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-hidden"
              />
              <div className="grid grid-cols-4 gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {componentUnits.map((u) => (
                  <button
                    key={u.key}
                    type="button"
                    onClick={() => {
                      setExpenseUnit(u.key);
                      setJustAccepted(false);
                    }}
                    className={`px-1.5 py-1 rounded-md text-[10px] font-bold transition-colors ${
                      expenseUnit === u.key
                        ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {isAr ? u.labelAr : u.labelEn}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 3. Suggested Selling Price Output */}
          {!result.valid ? (
            <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold">
              {result.error}
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {isAr ? 'ثمن البيع المقترح' : 'Suggested Selling Price'}
                </span>
                <span className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {result.totalPercent > 0
                    ? `${isAr ? 'نسبة' : 'Pct'}: ${result.totalPercent}%`
                    : isAr
                    ? 'حساب مباشر بالدرهم'
                    : 'Fixed margin'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                    {isAr ? 'بالدرهم' : 'Dirham'}
                  </div>
                  <div className="text-sm font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {(result.sellingPriceDh ?? 0).toFixed(2)} {isAr ? 'درهم' : currencySymbol}
                  </div>
                </div>

                <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                    {isAr ? 'بالسنتيم' : 'Centimes'}
                  </div>
                  <div className="text-sm font-black font-mono tabular-nums text-slate-900 dark:text-white">
                    {formatMoroccanSubUnit(result.sellingPriceCentimes)}{' '}
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                      {isAr ? 'سنتيم' : 'cts'}
                    </span>
                  </div>
                </div>

                <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                    {isAr ? 'بالريال' : 'Rials'}
                  </div>
                  <div className="text-sm font-black font-mono tabular-nums text-slate-900 dark:text-white">
                    {formatMoroccanSubUnit(result.sellingPriceRials)}{' '}
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                      {isAr ? 'ريال' : 'rial'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={onRequestManualEdit}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تبديل الثمن يدوياً' : 'Edit Manually'}</span>
                </button>

                <button
                  type="button"
                  disabled={result.sellingPriceDh === null || result.sellingPriceDh <= 0}
                  onClick={() => {
                    if (result.sellingPriceDh === null || result.sellingPriceDh <= 0) return;
                    onAcceptPrice(result.sellingPriceDh, result.purchaseDh);
                    setJustAccepted(true);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {justAccepted
                      ? isAr
                        ? 'تم قبول الثمن'
                        : 'Price Accepted'
                      : isAr
                      ? 'قبول هذا الثمن'
                      : 'Accept Price'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
