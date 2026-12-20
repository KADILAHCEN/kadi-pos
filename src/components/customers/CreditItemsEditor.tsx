import React, { useMemo, useState } from 'react';
import { OrderItem, Product } from '../../types';
import {
  LOSS_SALE_ERROR_MSG,
  isPriceBelowCost,
  parseMoroccanNumber,
  sanitizeDecimalInput
} from '../../utils/priceAlerts';
import { AlertTriangle, Package, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';

interface CreditItemsEditorProps {
  items: OrderItem[];
  onChange: (nextItems: OrderItem[]) => void;
  products: Product[];
  currencySymbol: string;
  language: 'ar' | 'fr' | 'en';
}

export const CreditItemsEditor: React.FC<CreditItemsEditorProps> = ({
  items,
  onChange,
  products,
  currencySymbol,
  language
}) => {
  const isAr = language === 'ar';
  const isFr = language === 'fr';

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedProd, setSelectedProd] = useState<Product | null>(null);
  const [qtyInput, setQtyInput] = useState('1');
  const [priceInput, setPriceInput] = useState('');
  const [costInput, setCostInput] = useState('0');
  const [showDropdown, setShowDropdown] = useState(false);
  const [replacingIndex, setReplacingIndex] = useState<number | null>(null);
  const [replaceQuery, setReplaceQuery] = useState('');
  const [draftError, setDraftError] = useState<string | null>(null);

  const productCostLookup = useMemo(() => {
    const map = new Map<string, number>();
    products.forEach((p) => map.set(p.id, p.costPrice || 0));
    return map;
  }, [products]);

  const candidates = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return products.slice(0, 12);
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.nameEn && p.nameEn.toLowerCase().includes(q)) ||
          p.sku.toLowerCase().includes(q) ||
          (p.barcode && p.barcode.toLowerCase().includes(q))
      )
      .slice(0, 20);
  }, [products, searchTerm]);

  const replaceCandidates = useMemo(() => {
    const q = replaceQuery.trim().toLowerCase();
    const list = !q
      ? products
      : products.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            (p.nameEn && p.nameEn.toLowerCase().includes(q)) ||
            p.sku.toLowerCase().includes(q) ||
            (p.barcode && p.barcode.toLowerCase().includes(q))
        );
    return list.slice(0, 20);
  }, [products, replaceQuery]);

  const parsedDraftPrice = parseMoroccanNumber(priceInput);
  const resolvedDraftCost = selectedProd
    ? selectedProd.costPrice || 0
    : parseMoroccanNumber(costInput);
  const draftBelowCost =
    priceInput.trim() !== '' && isPriceBelowCost(parsedDraftPrice, resolvedDraftCost);

  const handlePickProduct = (prod: Product) => {
    setSelectedProd(prod);
    setSearchTerm(prod.name);
    setPriceInput(String(prod.price));
    setCostInput(String(prod.costPrice || 0));
    setShowDropdown(false);
    setDraftError(null);
  };

  const handleAddItem = () => {
    setDraftError(null);
    const name = (selectedProd ? selectedProd.name : searchTerm).trim();
    const qty = parseMoroccanNumber(qtyInput);
    const price = parseMoroccanNumber(priceInput);
    const cost = resolvedDraftCost;

    if (!name) {
      setDraftError(
        isAr ? 'اختر منتوج أو كتب اسم السلعة' : isFr ? 'Choisissez ou saisissez un produit' : 'Select or enter item name'
      );
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setDraftError(isAr ? 'الكمية خاصها تكون أكبر من 0' : isFr ? 'Quantité > 0 requise' : 'Qty must be > 0');
      return;
    }
    if (isPriceBelowCost(price, cost)) {
      setDraftError(LOSS_SALE_ERROR_MSG);
      return;
    }
    if (price <= 0 && cost === 0) {
      setDraftError(isAr ? 'أدخل ثمن البيع' : isFr ? 'Saisissez le prix de vente' : 'Enter selling price');
      return;
    }

    const total = Number((price * qty).toFixed(2));
    const newItem: OrderItem = {
      productId: selectedProd ? selectedProd.id : `credit-item-${Date.now()}`,
      productName: name,
      price: Number(price.toFixed(2)),
      costPrice: Number(cost.toFixed(2)),
      quantity: Number(qty.toFixed(3)),
      unitType: selectedProd?.unitType || 'piece',
      discount: 0,
      total
    };

    onChange([...items, newItem]);
    setSelectedProd(null);
    setSearchTerm('');
    setQtyInput('1');
    setPriceInput('');
    setCostInput('0');
    setShowDropdown(false);
  };

  const handleUpdateLine = (idx: number, field: 'quantity' | 'price', raw: string) => {
    const clean = sanitizeDecimalInput(raw);
    const num = parseMoroccanNumber(clean);
    onChange(
      items.map((it, i) => {
        if (i !== idx) return it;
        const nextQty = field === 'quantity' ? Math.max(0, num) : it.quantity;
        const nextPrice = field === 'price' ? Math.max(0, num) : it.price;
        return {
          ...it,
          quantity: Number(nextQty.toFixed(3)),
          price: Number(nextPrice.toFixed(2)),
          total: Number(Math.max(0, nextPrice * nextQty - (it.discount || 0)).toFixed(2))
        };
      })
    );
  };

  const handleReplaceLine = (idx: number, prod: Product) => {
    onChange(
      items.map((it, i) => {
        if (i !== idx) return it;
        const nextPrice = Number((prod.price || 0).toFixed(2));
        const nextCost = Number((prod.costPrice || 0).toFixed(2));
        return {
          ...it,
          productId: prod.id,
          productName: prod.name,
          price: nextPrice,
          costPrice: nextCost,
          unitType: prod.unitType,
          total: Number((nextPrice * it.quantity).toFixed(2))
        };
      })
    );
    setReplacingIndex(null);
    setReplaceQuery('');
  };

  const hasAnyLineLoss = items.some((it) => {
    const cost =
      typeof it.costPrice === 'number' && it.costPrice > 0
        ? it.costPrice
        : productCostLookup.get(it.productId) ?? 0;
    return isPriceBelowCost(it.price, cost);
  });

  return (
    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
      <div className="flex items-center justify-between text-xs font-extrabold text-slate-800 dark:text-slate-100">
        <span className="flex items-center gap-1.5">
          <Package className="w-4 h-4 text-amber-600" />
          <span>
            {isAr
              ? `السلع المضافة (${items.length})`
              : isFr
              ? `Produits détaillés (${items.length})`
              : `Detailed Products (${items.length})`}
          </span>
        </span>
        {items.length > 0 && (
          <span className="font-mono text-amber-700 dark:text-amber-400 tabular-nums">
            {items.reduce((s, it) => s + it.total, 0).toFixed(2)} {currencySymbol}
          </span>
        )}
      </div>

      {/* Add Row */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
        <div className="sm:col-span-5 relative">
          <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
            {isAr ? 'السلعة (بحث أو اسم حر)' : isFr ? 'Produit (catalogue ou libre)' : 'Product'}
          </label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              inputMode="search"
              dir="auto"
              data-barcode-allow-input="true"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              value={searchTerm}
              onFocus={() => setShowDropdown(true)}
              onBlur={() => setTimeout(() => setShowDropdown(false), 180)}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setSelectedProd(null);
                setShowDropdown(true);
                setDraftError(null);
              }}
              placeholder={isAr ? 'ابحث عن سلعة...' : isFr ? 'Chercher produit...' : 'Search item...'}
              className="w-full ps-8 pe-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
            />
          </div>
          {showDropdown && candidates.length > 0 && (
            <div className="absolute z-30 mt-1 w-full max-h-44 overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg divide-y divide-slate-100 dark:divide-slate-800">
              {candidates.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handlePickProduct(p);
                  }}
                  className="w-full px-2.5 py-1.5 text-start hover:bg-amber-50 dark:hover:bg-amber-950/40 flex items-center justify-between gap-2 text-xs"
                >
                  <span className="font-bold truncate text-slate-900 dark:text-white">{p.name}</span>
                  <span className="font-mono text-[11px] text-slate-500 shrink-0">
                    {p.price.toFixed(2)} {currencySymbol}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="sm:col-span-2">
          <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
            {isAr ? 'الكمية' : isFr ? 'Qté' : 'Qty'}
          </label>
          <input
            type="text"
            inputMode="decimal"
            value={qtyInput}
            onChange={(e) => setQtyInput(sanitizeDecimalInput(e.target.value))}
            className="w-full px-2 py-1.5 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl"
          />
        </div>

        <div className="sm:col-span-3">
          <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
            {isAr ? 'البيع / الشراء' : isFr ? 'Vente / Achat' : 'Sell / Cost'}
          </label>
          <div className="flex items-center gap-1">
            <input
              type="text"
              inputMode="decimal"
              value={priceInput}
              onChange={(e) => {
                setPriceInput(sanitizeDecimalInput(e.target.value));
                setDraftError(null);
              }}
              placeholder="0.00"
              className={`flex-1 min-w-[60px] px-2 py-1.5 text-xs font-mono font-black bg-white dark:bg-slate-900 border rounded-xl ${
                draftBelowCost ? 'border-rose-600 text-rose-700' : 'border-slate-300 dark:border-slate-700'
              }`}
            />
            {selectedProd ? (
              <span className="px-1.5 py-1.5 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 text-[10px] font-mono font-bold whitespace-nowrap">
                {isAr ? 'شراء:' : 'Achat:'} {(selectedProd.costPrice || 0).toFixed(2)}
              </span>
            ) : (
              <input
                type="text"
                inputMode="decimal"
                value={costInput}
                onChange={(e) => setCostInput(sanitizeDecimalInput(e.target.value))}
                placeholder={isAr ? 'شراء' : 'Achat'}
                className="w-14 px-1.5 py-1.5 text-[10px] font-mono font-bold bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-lg"
              />
            )}
          </div>
        </div>

        <div className="sm:col-span-2">
          <button
            type="button"
            onClick={handleAddItem}
            disabled={draftBelowCost}
            className="w-full py-1.5 px-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-45 text-white text-xs font-black flex items-center justify-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAr ? 'أضف' : isFr ? 'Ajouter' : 'Add'}</span>
          </button>
        </div>
      </div>

      {(draftBelowCost || draftError) && (
        <div className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-[11px] font-black flex items-center gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{draftBelowCost ? LOSS_SALE_ERROR_MSG : draftError}</span>
        </div>
      )}

      {/* Existing Items List */}
      {items.length > 0 && (
        <div className="space-y-1.5 max-h-56 overflow-y-auto pt-1">
          {items.map((it, idx) => {
            const cost =
              typeof it.costPrice === 'number' && it.costPrice > 0
                ? it.costPrice
                : productCostLookup.get(it.productId) ?? 0;
            const belowCost = isPriceBelowCost(it.price, cost);
            return (
              <div
                key={`${it.productId}-${idx}`}
                className={`p-2 rounded-xl border bg-white dark:bg-slate-900 space-y-1.5 ${
                  belowCost ? 'border-rose-500 ring-1 ring-rose-500/40' : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    <span className="font-bold text-slate-900 dark:text-white truncate">
                      {it.productName}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setReplacingIndex(replacingIndex === idx ? null : idx);
                        setReplaceQuery('');
                      }}
                      className="p-1 rounded-md text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50 shrink-0"
                      title={isAr ? 'استبدال السلعة' : isFr ? 'Remplacer' : 'Replace'}
                    >
                      <RefreshCw className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={String(it.quantity)}
                      onChange={(e) => handleUpdateLine(idx, 'quantity', e.target.value)}
                      className="w-14 px-2 py-1 text-[11px] font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-center"
                      title={isAr ? 'الكمية' : 'Qty'}
                    />
                    <span className="text-slate-400">×</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={String(it.price)}
                      onChange={(e) => handleUpdateLine(idx, 'price', e.target.value)}
                      className={`w-16 px-2 py-1 text-[11px] font-mono font-black bg-slate-50 dark:bg-slate-800 border rounded-lg text-center ${
                        belowCost ? 'border-rose-600 text-rose-700' : 'border-slate-200 dark:border-slate-700'
                      }`}
                      title={isAr ? 'ثمن البيع' : 'Sell price'}
                    />
                    <span className="px-1.5 py-1 rounded-md bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 text-[10px] font-mono font-bold whitespace-nowrap">
                      {isAr ? 'الشراء:' : isFr ? 'Achat:' : 'Cost:'} {cost.toFixed(2)}
                    </span>
                    <span className="font-mono font-black text-slate-900 dark:text-white min-w-[54px] text-end tabular-nums">
                      {it.total.toFixed(2)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onChange(items.filter((_, i) => i !== idx))}
                      className="p-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {replacingIndex === idx && (
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-blue-200 dark:border-blue-800 space-y-1.5">
                    <input
                      type="text"
                      inputMode="search"
                      dir="auto"
                      data-barcode-allow-input="true"
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      value={replaceQuery}
                      onChange={(e) => setReplaceQuery(e.target.value)}
                      placeholder={isAr ? 'ابحث عن البديل...' : isFr ? 'Remplacer par...' : 'Replace with...'}
                      className="w-full px-2.5 py-1 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
                      autoFocus
                    />
                    <div className="max-h-32 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700">
                      {replaceCandidates.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleReplaceLine(idx, p)}
                          className="w-full px-2 py-1 text-start hover:bg-blue-50 dark:hover:bg-blue-950/40 flex justify-between text-[11px]"
                        >
                          <span className="font-bold truncate">{p.name}</span>
                          <span className="font-mono text-slate-500">
                            {p.price.toFixed(2)} / {isAr ? 'شراء' : 'Achat'} {(p.costPrice || 0).toFixed(2)}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {hasAnyLineLoss && (
        <div className="px-3 py-2 rounded-xl bg-rose-600 text-white text-[11px] font-black flex items-center gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{LOSS_SALE_ERROR_MSG}</span>
        </div>
      )}
    </div>
  );
};
