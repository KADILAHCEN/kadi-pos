import React, { useEffect, useMemo, useState } from 'react';
import { Product } from '../../types';
import { usePos } from '../../context/PosContext';
import { parseMoroccanNumber, sanitizeDecimalInput } from '../../utils/priceAlerts';
import { playSound } from '../../utils/audio';
import {
  Banknote,
  BookOpen,
  Check,
  Plus,
  Scale,
  ShoppingCart,
  User,
  X
} from 'lucide-react';

type MahaliMainMode = 'abar' | 'piece' | 'kilo' | 'liter';

interface SubOption {
  label: string;
  value: number;
  unit: 'g' | 'L' | 'piece';
}

interface MahaliUnitSellModalProps {
  isOpen: boolean;
  product?: Product | null;
  initialName?: string;
  onClose: () => void;
  onSaleComplete?: (message: string) => void;
}

export const MahaliUnitSellModal: React.FC<MahaliUnitSellModalProps> = ({
  isOpen,
  product,
  initialName = '',
  onClose,
  onSaleComplete
}) => {
  const {
    customers,
    currencySymbol,
    language,
    settings,
    addToCart,
    addCustomItemToCart,
    recordMahaliUnitSale
  } = usePos();

  const isAr = language === 'ar';

  const resolvedName = (product ? product.name : initialName).trim() || 'سلعة جديدة';
  const isLiquidName = /زيت|حليب|ماء|عصير|لبن|خل|oil|milk|water/i.test(resolvedName);
  const isLiquidProduct = product?.unitType === 'liter' || (!product && isLiquidName);

  const getDefaultMode = (): MahaliMainMode => {
    if (product?.unitType === 'liter' || isLiquidName) return 'liter';
    if (product?.unitType === 'piece') return 'piece';
    return 'kilo';
  };

  const [mainMode, setMainMode] = useState<MahaliMainMode>(getDefaultMode);
  const [gramVal, setGramVal] = useState<number>(250);
  const [mlVal, setMlVal] = useState<number>(500);
  const [subIndex, setSubIndex] = useState<number>(0);
  const [multiplierStr, setMultiplierStr] = useState<string>('1');
  const [customUnitPriceStr, setCustomUnitPriceStr] = useState<string>('');
  const [payMode, setPayMode] = useState<'cash' | 'credit'>('cash');
  const [creditCustomerName, setCreditCustomerName] = useState<string>('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | undefined>(undefined);
  const [showCustSuggestions, setShowCustSuggestions] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setMainMode(getDefaultMode());
    setGramVal(250);
    setMlVal(500);
    setSubIndex(0);
    setMultiplierStr('1');
    setCustomUnitPriceStr(product && product.price > 0 ? String(product.price) : '');
    setPayMode('cash');
    setCreditCustomerName('');
    setSelectedCustomerId(undefined);
    setErrorMsg(null);
  }, [isOpen, product?.id, initialName]);

  const subOptions: SubOption[] = useMemo(() => {
    if (mainMode === 'abar') {
      if (isLiquidProduct) {
        return [
          { label: isAr ? 'عبار (1L)' : '1L', value: 1, unit: 'L' },
          { label: isAr ? 'نصف عبار (0.5L)' : '0.5L', value: 0.5, unit: 'L' },
          { label: isAr ? 'ربع عبار (0.25L)' : '0.25L', value: 0.25, unit: 'L' }
        ];
      }
      return [
        { label: isAr ? 'عبار (500g)' : '500g', value: 500, unit: 'g' },
        { label: isAr ? 'نصف عبار (250g)' : '250g', value: 250, unit: 'g' },
        { label: isAr ? 'ربع عبار (125g)' : '125g', value: 125, unit: 'g' }
      ];
    }
    return [
      { label: isAr ? '1 حبة' : '1 pc', value: 1, unit: 'piece' },
      { label: isAr ? '2 حبات' : '2 pcs', value: 2, unit: 'piece' },
      { label: isAr ? 'باكية (6)' : 'Pack (6)', value: 6, unit: 'piece' }
    ];
  }, [mainMode, isLiquidProduct, isAr]);

  const activeSub = subOptions[subIndex] || subOptions[0];

  const multiplier = useMemo(() => {
    const parsed = parseMoroccanNumber(multiplierStr);
    return parsed !== null && parsed > 0 ? parsed : 1;
  }, [multiplierStr]);

  // Compute display label + quantity in target product's base unit
  const measurement = useMemo(() => {
    const targetUnit: 'gram' | 'kg' | 'liter' | 'piece' = product
      ? product.unitType === 'box'
        ? 'piece'
        : product.unitType
      : mainMode === 'piece'
      ? 'piece'
      : mainMode === 'liter' || (mainMode === 'abar' && isLiquidProduct)
      ? 'liter'
      : 'gram';

    let rawQtyInChosenUnit = 0;
    let chosenUnit: 'g' | 'L' | 'piece' = 'g';
    let baseLabel = '';

    if (mainMode === 'kilo') {
      const clampedG = Math.max(1, Math.min(1000, gramVal));
      rawQtyInChosenUnit = clampedG * multiplier;
      chosenUnit = 'g';
      baseLabel = multiplier !== 1 ? `${multiplier} × ${clampedG}g` : `${clampedG}g`;
    } else if (mainMode === 'liter') {
      const clampedMl = Math.max(100, Math.min(1000, mlVal));
      rawQtyInChosenUnit = (clampedMl / 1000) * multiplier;
      chosenUnit = 'L';
      baseLabel = multiplier !== 1 ? `${multiplier} × ${clampedMl}ml` : `${clampedMl}ml`;
    } else {
      rawQtyInChosenUnit = activeSub.value * multiplier;
      chosenUnit = activeSub.unit;
      baseLabel = multiplier !== 1 ? `${multiplier} × ${activeSub.label}` : activeSub.label;
    }

    // Convert into product's stored base unit
    let quantityInBaseUnit = rawQtyInChosenUnit;
    if (chosenUnit === 'g') {
      if (targetUnit === 'kg') {
        quantityInBaseUnit = Number((rawQtyInChosenUnit / 1000).toFixed(3));
      } else if (targetUnit === 'gram') {
        quantityInBaseUnit = Number(rawQtyInChosenUnit.toFixed(2));
      }
    } else if (chosenUnit === 'L') {
      quantityInBaseUnit = Number(rawQtyInChosenUnit.toFixed(3));
    } else {
      quantityInBaseUnit = Number(rawQtyInChosenUnit.toFixed(2));
    }

    return {
      targetUnit,
      quantityInBaseUnit: Math.max(0.001, quantityInBaseUnit),
      displayLabel: baseLabel
    };
  }, [product, mainMode, isLiquidProduct, gramVal, mlVal, multiplier, activeSub]);

  const parsedCustomUnitPrice = useMemo(() => {
    if (!customUnitPriceStr.trim()) return undefined;
    const n = parseMoroccanNumber(customUnitPriceStr);
    return n !== null && n >= 0 ? n : undefined;
  }, [customUnitPriceStr]);

  const effectiveUnitPrice =
    parsedCustomUnitPrice !== undefined
      ? parsedCustomUnitPrice
      : product
      ? product.price
      : 0;

  const estimatedTotal = Number((effectiveUnitPrice * measurement.quantityInBaseUnit).toFixed(2));

  const filteredCustomers = useMemo(() => {
    const q = creditCustomerName.trim().toLowerCase();
    if (!q) return customers.slice(0, 6);
    return customers
      .filter((c) => c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q))
      .slice(0, 6);
  }, [customers, creditCustomerName]);

  if (!isOpen) return null;

  const handleConfirmDirectSale = () => {
    setErrorMsg(null);
    if (payMode === 'credit' && !creditCustomerName.trim() && !selectedCustomerId) {
      if (settings.enableSoundEffects !== false) playSound('error');
      setErrorMsg(isAr ? 'اكتب سمية الزبون باش يتسجل الكريدي' : 'Enter customer name for credit');
      return;
    }

    const res = recordMahaliUnitSale({
      product: product || undefined,
      newProductName: product ? undefined : resolvedName,
      unitType: measurement.targetUnit,
      quantityInBaseUnit: measurement.quantityInBaseUnit,
      unitDisplayLabel: measurement.displayLabel,
      unitPriceOverride: parsedCustomUnitPrice,
      paymentMethod: payMode,
      customerId: selectedCustomerId,
      customerName: creditCustomerName.trim() || undefined
    });

    const msg = res.createdProduct
      ? res.product.needsPriceSetup
        ? isAr
          ? `${res.product.name} تسجلات ونقصات ${measurement.displayLabel} — عدل الثمن من التنبيه الفوق`
          : `${res.product.name} registered (${measurement.displayLabel}) — set price above`
        : isAr
        ? `تسجلات وتباعات ${res.product.name} (${measurement.displayLabel}) بـ ${res.order.grandTotal.toFixed(2)} ${currencySymbol}`
        : `Sold ${res.product.name} (${measurement.displayLabel})`
      : payMode === 'credit'
      ? isAr
        ? `تسجلات في الكريدي ديال ${res.order.customerName || 'زبون'}: ${res.order.grandTotal.toFixed(2)} ${currencySymbol}`
        : `Recorded credit sale: ${res.order.grandTotal.toFixed(2)} ${currencySymbol}`
      : isAr
      ? `تم البيع ونقص المخزون: ${res.product.name} (${measurement.displayLabel}) · ${res.order.grandTotal.toFixed(2)} ${currencySymbol}`
      : `Sold ${res.product.name} (${measurement.displayLabel})`;

    onSaleComplete?.(msg);
    onClose();
  };

  const handleAddToActiveCart = () => {
    if (product) {
      addToCart(product, undefined, undefined, measurement.quantityInBaseUnit);
    } else {
      const unitP = parsedCustomUnitPrice ?? 0;
      addCustomItemToCart(
        `${resolvedName} (${measurement.displayLabel})`,
        Number((unitP * measurement.quantityInBaseUnit).toFixed(2)),
        1
      );
    }
    onSaleComplete?.(
      isAr
        ? `تزادت للسلة: ${resolvedName} (${measurement.displayLabel})`
        : `Added to cart: ${resolvedName} (${measurement.displayLabel})`
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-800 overflow-hidden max-h-[92vh] flex flex-col"
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Scale className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-base text-slate-900 dark:text-white truncate">
                {resolvedName}
              </h3>
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                {product
                  ? isAr
                    ? `متوفر: ${product.stock} ${product.unitType} · الثمن: ${product.price.toFixed(2)} ${currencySymbol}`
                    : `Stock: ${product.stock} ${product.unitType}`
                  : isAr
                  ? 'سلعة جديدة غير مسجلة — غتتسجل وتتنقص تلقائياً'
                  : 'Unlisted item — will auto-register'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 space-y-3 overflow-y-auto">
          {errorMsg && (
            <div className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold">
              {errorMsg}
            </div>
          )}

          {/* 4 Main Mode Buttons: العبار | الحبة | الكيلو | اللتر */}
          <div className="grid grid-cols-4 gap-1.5">
            {[
              { id: 'abar' as MahaliMainMode, label: isAr ? 'العبار' : 'Abar' },
              { id: 'piece' as MahaliMainMode, label: isAr ? 'الحبة' : 'Piece' },
              { id: 'kilo' as MahaliMainMode, label: isAr ? 'الكيلو' : 'Kilo' },
              { id: 'liter' as MahaliMainMode, label: isAr ? 'اللتر' : 'Liter' }
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMainMode(m.id);
                  setSubIndex(0);
                }}
                className={`py-2.5 px-2 rounded-xl text-xs font-black transition-colors ${
                  mainMode === m.id
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Zone: الكيلو (1g - 1000g Slider + Input + Quick Presets) */}
          {mainMode === 'kilo' && (
            <div className="p-3 rounded-2xl bg-slate-900 text-white space-y-2.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>{isAr ? 'من 1g حتى 1000g' : '1g to 1000g'}</span>
                <span className="font-mono">{(gramVal / 1000).toFixed(3)} kg</span>
              </div>
              <div className="text-3xl font-black text-emerald-400 text-center font-mono tabular-nums">
                {gramVal}g
              </div>
              <input
                type="range"
                min={1}
                max={1000}
                value={gramVal}
                onChange={(e) => setGramVal(Number(e.target.value) || 1)}
                className="w-full h-7 accent-emerald-500 cursor-pointer"
              />
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={gramVal}
                  onChange={(e) => {
                    const v = Math.max(1, Math.min(1000, Number(e.target.value) || 1));
                    setGramVal(v);
                  }}
                  className="w-full px-3 py-2 text-center text-base font-mono font-bold bg-slate-800 border border-slate-700 rounded-xl text-white"
                />
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[125, 250, 500, 1000].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setGramVal(v)}
                    className={`py-2 rounded-xl text-xs font-black font-mono transition-colors ${
                      gramVal === v
                        ? 'bg-emerald-500 text-white'
                        : 'bg-white text-slate-900 hover:bg-slate-200'
                    }`}
                  >
                    {v}g
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Zone: اللتر (100ml - 1000ml Slider + Input + Quick Presets) */}
          {mainMode === 'liter' && (
            <div className="p-3 rounded-2xl bg-slate-900 text-white space-y-2.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>{isAr ? 'من 100ml حتى 1000ml' : '100ml to 1000ml'}</span>
                <span className="font-mono">{(mlVal / 1000).toFixed(2)} L</span>
              </div>
              <div className="text-2xl sm:text-3xl font-black text-emerald-400 text-center font-mono tabular-nums">
                {mlVal}ml = {(mlVal / 1000).toFixed(2)} {isAr ? 'لتر' : 'L'}
              </div>
              <input
                type="range"
                min={100}
                max={1000}
                step={10}
                value={mlVal}
                onChange={(e) => setMlVal(Number(e.target.value) || 100)}
                className="w-full h-7 accent-emerald-500 cursor-pointer"
              />
              <input
                type="number"
                min={100}
                max={1000}
                step={10}
                value={mlVal}
                onChange={(e) => {
                  const v = Math.max(100, Math.min(1000, Number(e.target.value) || 100));
                  setMlVal(v);
                }}
                className="w-full px-3 py-2 text-center text-base font-mono font-bold bg-slate-800 border border-slate-700 rounded-xl text-white"
              />
              <div className="grid grid-cols-4 gap-1.5">
                {[250, 500, 750, 1000].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setMlVal(v)}
                    className={`py-2 rounded-xl text-xs font-black font-mono transition-colors ${
                      mlVal === v
                        ? 'bg-emerald-500 text-white'
                        : 'bg-white text-slate-900 hover:bg-slate-200'
                    }`}
                  >
                    {v}ml
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Zone: العبار / الحبة */}
          {(mainMode === 'abar' || mainMode === 'piece') && (
            <div className="grid grid-cols-3 gap-2">
              {subOptions.map((opt, idx) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setSubIndex(idx)}
                  className={`py-3 px-2 rounded-xl text-xs font-black border transition-colors ${
                    subIndex === idx
                      ? 'bg-amber-500 border-amber-500 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {/* Multiplier ("شحال؟") + Optional Unit Price */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                {isAr ? 'شحال؟ (العدد)' : 'Multiplier'}
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={multiplierStr}
                onChange={(e) => setMultiplierStr(sanitizeDecimalInput(e.target.value))}
                className="w-full px-3 py-2 text-center text-sm font-mono font-black bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                {isAr
                  ? `ثمن الوحدة (${measurement.targetUnit})`
                  : `Unit Price (${measurement.targetUnit})`}
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={customUnitPriceStr}
                onChange={(e) => setCustomUnitPriceStr(sanitizeDecimalInput(e.target.value))}
                placeholder={isAr ? 'اختياري (أو عدل لاحقا)' : 'Optional'}
                className="w-full px-3 py-2 text-center text-sm font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Summary Bar */}
          <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 flex items-center justify-between text-xs">
            <span className="font-bold text-emerald-900 dark:text-emerald-200">
              {measurement.displayLabel} ({measurement.quantityInBaseUnit} {measurement.targetUnit})
            </span>
            <span className="text-base font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
              {estimatedTotal.toFixed(2)} {currencySymbol}
            </span>
          </div>

          {/* Payment Method: Cash vs Credit */}
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPayMode('cash')}
                className={`py-2 px-3 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 transition-colors ${
                  payMode === 'cash'
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Banknote className="w-4 h-4" />
                <span>{isAr ? 'كاش' : 'Cash'}</span>
              </button>
              <button
                type="button"
                onClick={() => setPayMode('credit')}
                className={`py-2 px-3 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 transition-colors ${
                  payMode === 'credit'
                    ? 'bg-amber-600 border-amber-600 text-white'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                <BookOpen className="w-4 h-4" />
                <span>{isAr ? 'كريدي' : 'Credit'}</span>
              </button>
            </div>

            {payMode === 'credit' && (
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute right-3 rtl:right-3 rtl:left-auto left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={creditCustomerName}
                  onFocus={() => setShowCustSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowCustSuggestions(false), 160)}
                  onChange={(e) => {
                    setCreditCustomerName(e.target.value);
                    setSelectedCustomerId(undefined);
                    setShowCustSuggestions(true);
                  }}
                  placeholder={isAr ? 'سمية الزبون إلا كان كريدي' : 'Customer name'}
                  className="w-full py-2 pr-9 pl-3 rtl:pr-9 rtl:pl-3 text-xs bg-amber-50/70 dark:bg-slate-800 border border-amber-300 dark:border-amber-700 rounded-xl text-slate-900 dark:text-white"
                />
                {showCustSuggestions && filteredCustomers.length > 0 && (
                  <div className="absolute z-20 mt-1 w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg max-h-36 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredCustomers.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setCreditCustomerName(c.name);
                          setSelectedCustomerId(c.id);
                          setShowCustSuggestions(false);
                        }}
                        className="w-full px-3 py-2 text-right rtl:text-right text-xs hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between"
                      >
                        <span className="font-bold text-slate-900 dark:text-white">{c.name}</span>
                        <span className="text-[10px] font-mono text-amber-700 dark:text-amber-300">
                          {c.balance > 0 ? `${c.balance.toFixed(2)} ${currencySymbol}` : c.phone}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={handleConfirmDirectSale}
              className="py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 shadow-xs transition-colors"
            >
              <Check className="w-4 h-4 shrink-0" />
              <span>{isAr ? 'بيع و نقص' : 'Sell & Deduct'}</span>
            </button>

            <button
              type="button"
              onClick={handleAddToActiveCart}
              className="py-3 px-4 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 border border-slate-700 transition-colors"
            >
              <ShoppingCart className="w-4 h-4 shrink-0" />
              <span>{isAr ? 'أضف للفاتورة' : 'Add to Cart'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
