import React, { useEffect, useMemo, useState } from 'react';
import { usePos } from '../../context/PosContext';
import { Order, OrderItem, PaymentMethod, Product, UnitType } from '../../types';
import {
  LOSS_SALE_ERROR_MSG,
  isPriceBelowCost,
  parseMoroccanNumber,
  sanitizeDecimalInput
} from '../../utils/priceAlerts';
import { playSound } from '../../utils/audio';
import {
  AlertTriangle,
  Calendar,
  Check,
  Edit3,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  User,
  X
} from 'lucide-react';

interface EditOrderModalProps {
  order: Order | null;
  isOpen: boolean;
  onClose: () => void;
  onSaved?: (updated: Order) => void;
}

interface EditableOrderLine {
  key: string;
  productId: string;
  productName: string;
  priceInput: string;
  costPrice: number;
  quantityInput: string;
  unitType?: UnitType;
  variantName?: string;
  modifiers?: string[];
  discount: number;
}

function toLocalDateTimeInputValue(isoString: string | undefined): string {
  const date = isoString ? new Date(isoString) : new Date();
  if (Number.isNaN(date.getTime())) {
    return new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }
  const offsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

export const EditOrderModal: React.FC<EditOrderModalProps> = ({
  order,
  isOpen,
  onClose,
  onSaved
}) => {
  const {
    products,
    customers,
    updateOrder,
    currencySymbol,
    language,
    settings
  } = usePos();

  const isAr = language === 'ar';
  const isFr = language === 'fr';

  const [dateInput, setDateInput] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [customCustomerName, setCustomCustomerName] = useState<string>('');
  const [discountInput, setDiscountInput] = useState<string>('0');
  const [taxInput, setTaxInput] = useState<string>('0');
  const [noteInput, setNoteInput] = useState<string>('');
  const [lines, setLines] = useState<EditableOrderLine[]>([]);

  // Replace-product inline picker
  const [replacingKey, setReplacingKey] = useState<string | null>(null);
  const [replaceSearch, setReplaceSearch] = useState('');

  // Add new item state
  const [addSearch, setAddSearch] = useState('');
  const [selectedNewProduct, setSelectedNewProduct] = useState<Product | null>(null);
  const [addQtyInput, setAddQtyInput] = useState('1');
  const [addPriceInput, setAddPriceInput] = useState('');
  const [addCostInput, setAddCostInput] = useState('0');
  const [showAddDropdown, setShowAddDropdown] = useState(false);
  const [addRowError, setAddRowError] = useState<string | null>(null);

  const [submitError, setSubmitError] = useState<string | null>(null);

  const productCostMap = useMemo(() => {
    const map = new Map<string, Product>();
    products.forEach((p) => map.set(p.id, p));
    return map;
  }, [products]);

  useEffect(() => {
    if (!isOpen || !order) return;
    setDateInput(toLocalDateTimeInputValue(order.date));
    setPaymentMethod(order.paymentMethod);
    setSelectedCustomerId(order.customerId || '');
    setCustomCustomerName(order.customerId ? '' : order.customerName || '');
    setDiscountInput(String(order.discountTotal || 0));
    setTaxInput(String(order.taxTotal || 0));
    setNoteInput(order.note || '');
    setLines(
      (order.items || []).map((it, idx) => {
        const catalogProd = productCostMap.get(it.productId);
        const resolvedCost =
          typeof it.costPrice === 'number' && it.costPrice > 0
            ? it.costPrice
            : catalogProd?.costPrice ?? 0;
        return {
          key: `${it.productId}-${idx}-${Date.now()}`,
          productId: it.productId,
          productName: it.productName,
          priceInput: String(it.price),
          costPrice: resolvedCost,
          quantityInput: String(it.quantity),
          unitType: it.unitType || catalogProd?.unitType,
          variantName: it.variantName,
          modifiers: it.modifiers,
          discount: it.discount || 0
        };
      })
    );
    setReplacingKey(null);
    setReplaceSearch('');
    setAddSearch('');
    setSelectedNewProduct(null);
    setAddQtyInput('1');
    setAddPriceInput('');
    setAddCostInput('0');
    setShowAddDropdown(false);
    setAddRowError(null);
    setSubmitError(null);
  }, [isOpen, order, productCostMap]);

  const replaceCandidates = useMemo(() => {
    const q = replaceSearch.trim().toLowerCase();
    const list = !q
      ? products
      : products.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            (p.nameEn && p.nameEn.toLowerCase().includes(q)) ||
            p.sku.toLowerCase().includes(q) ||
            (p.barcode && p.barcode.toLowerCase().includes(q))
        );
    return list.slice(0, 30);
  }, [products, replaceSearch]);

  const addCandidates = useMemo(() => {
    const q = addSearch.trim().toLowerCase();
    if (!q) return products.slice(0, 15);
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.nameEn && p.nameEn.toLowerCase().includes(q)) ||
          p.sku.toLowerCase().includes(q) ||
          (p.barcode && p.barcode.toLowerCase().includes(q))
      )
      .slice(0, 25);
  }, [products, addSearch]);

  const lineValidation = useMemo(() => {
    let hasLossViolation = false;
    let hasInvalidQty = false;
    let subtotal = 0;

    const evaluated = lines.map((line) => {
      const price = parseMoroccanNumber(line.priceInput);
      const qty = parseMoroccanNumber(line.quantityInput);
      const belowCost = isPriceBelowCost(price, line.costPrice);
      const badQty = !Number.isFinite(qty) || qty <= 0;
      if (belowCost) hasLossViolation = true;
      if (badQty) hasInvalidQty = true;
      const lineTotal = Number(Math.max(0, price * qty - (line.discount || 0)).toFixed(2));
      subtotal += lineTotal;
      return {
        ...line,
        parsedPrice: price,
        parsedQty: qty,
        belowCost,
        badQty,
        lineTotal
      };
    });

    const discount = Math.max(0, parseMoroccanNumber(discountInput));
    const tax = Math.max(0, parseMoroccanNumber(taxInput));
    const grandTotal = Number(Math.max(0, subtotal - discount + tax).toFixed(2));

    return {
      evaluated,
      hasLossViolation,
      hasInvalidQty,
      subtotal: Number(subtotal.toFixed(2)),
      discount,
      tax,
      grandTotal
    };
  }, [lines, discountInput, taxInput]);

  if (!isOpen || !order) return null;

  const handleUpdateLineField = (
    key: string,
    field: 'priceInput' | 'quantityInput',
    raw: string
  ) => {
    const clean = sanitizeDecimalInput(raw);
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, [field]: clean } : l)));
    if (submitError) setSubmitError(null);
  };

  const handleReplaceLineProduct = (key: string, prod: Product) => {
    setLines((prev) =>
      prev.map((l) =>
        l.key === key
          ? {
              ...l,
              productId: prod.id,
              productName: prod.name,
              priceInput: String(prod.price),
              costPrice: prod.costPrice || 0,
              unitType: prod.unitType,
              variantName: undefined,
              modifiers: undefined
            }
          : l
      )
    );
    setReplacingKey(null);
    setReplaceSearch('');
    setSubmitError(null);
    if (settings.enableSoundEffects) playSound('beep');
  };

  const handleRemoveLine = (key: string) => {
    setLines((prev) => prev.filter((l) => l.key !== key));
    if (replacingKey === key) setReplacingKey(null);
    if (settings.enableSoundEffects) playSound('click');
  };

  const handlePickAddProduct = (prod: Product) => {
    setSelectedNewProduct(prod);
    setAddSearch(prod.name);
    setAddPriceInput(String(prod.price));
    setAddCostInput(String(prod.costPrice || 0));
    setShowAddDropdown(false);
    setAddRowError(null);
  };

  const handleAddLine = () => {
    setAddRowError(null);
    const qty = parseMoroccanNumber(addQtyInput);
    const price = parseMoroccanNumber(addPriceInput);
    const cost = selectedNewProduct
      ? selectedNewProduct.costPrice || 0
      : parseMoroccanNumber(addCostInput);
    const name = (selectedNewProduct ? selectedNewProduct.name : addSearch).trim();

    if (!name) {
      setAddRowError(
        isAr ? 'اختر منتوج أو كتب سمية السلعة أولاً' : isFr ? 'Sélectionnez ou saisissez un produit' : 'Select or enter product name'
      );
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setAddRowError(isAr ? 'الكمية خاصها تكون أكبر من 0' : isFr ? 'La quantité doit être > 0' : 'Quantity must be > 0');
      return;
    }
    if (isPriceBelowCost(price, cost)) {
      if (settings.enableSoundEffects) playSound('error');
      setAddRowError(LOSS_SALE_ERROR_MSG);
      return;
    }
    if (price <= 0 && cost === 0) {
      setAddRowError(isAr ? 'أدخل ثمن البيع' : isFr ? 'Saisissez le prix de vente' : 'Enter selling price');
      return;
    }

    setLines((prev) => [
      ...prev,
      {
        key: `added-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        productId: selectedNewProduct ? selectedNewProduct.id : `manual-${Date.now()}`,
        productName: name,
        priceInput: String(Number(price.toFixed(2))),
        costPrice: Number(cost.toFixed(2)),
        quantityInput: String(qty),
        unitType: selectedNewProduct?.unitType || 'piece',
        discount: 0
      }
    ]);

    setSelectedNewProduct(null);
    setAddSearch('');
    setAddQtyInput('1');
    setAddPriceInput('');
    setAddCostInput('0');
    setShowAddDropdown(false);
    setAddRowError(null);
    if (settings.enableSoundEffects) playSound('beep');
  };

  const addDraftParsedPrice = parseMoroccanNumber(addPriceInput);
  const addDraftCost = selectedNewProduct
    ? selectedNewProduct.costPrice || 0
    : parseMoroccanNumber(addCostInput);
  const isAddDraftBelowCost =
    addPriceInput.trim() !== '' && isPriceBelowCost(addDraftParsedPrice, addDraftCost);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (lines.length === 0) {
      setSubmitError(
        isAr
          ? 'خاص الفاتورة تحتوي على سلعة واحدة على الأقل'
          : isFr
          ? 'La facture doit contenir au moins un produit'
          : 'Invoice must contain at least one item'
      );
      return;
    }

    if (lineValidation.hasLossViolation) {
      if (settings.enableSoundEffects) playSound('error');
      setSubmitError(LOSS_SALE_ERROR_MSG);
      return;
    }

    if (lineValidation.hasInvalidQty) {
      setSubmitError(
        isAr ? 'الكمية خاصها تكون أكبر من 0 لكل سلعة' : isFr ? 'Quantité invalide sur une ligne' : 'Invalid quantity'
      );
      return;
    }

    const selectedCust = selectedCustomerId
      ? customers.find((c) => c.id === selectedCustomerId)
      : undefined;
    const resolvedCustomerName = selectedCust
      ? selectedCust.name
      : customCustomerName.trim() || undefined;

    if (paymentMethod === 'credit' && !selectedCust && !resolvedCustomerName) {
      setSubmitError(
        isAr
          ? 'اختر الزبون عند تحويل الفاتورة إلى الكريدي'
          : isFr
          ? 'Veuillez sélectionner un client pour une facture à crédit'
          : 'Please choose a customer for credit invoice'
      );
      return;
    }

    const isoDate = dateInput ? new Date(dateInput).toISOString() : order.date;
    const finalItems: OrderItem[] = lineValidation.evaluated.map((row) => ({
      productId: row.productId,
      productName: row.productName,
      price: Number(row.parsedPrice.toFixed(2)),
      costPrice: Number(row.costPrice.toFixed(2)),
      quantity: Number(row.parsedQty.toFixed(3)),
      unitType: row.unitType,
      variantName: row.variantName,
      modifiers: row.modifiers,
      discount: row.discount,
      total: row.lineTotal
    }));

    const res = updateOrder(order.id, {
      date: isoDate,
      items: finalItems,
      discountTotal: lineValidation.discount,
      taxTotal: lineValidation.tax,
      paymentMethod,
      customerId: selectedCust ? selectedCust.id : undefined,
      customerName: resolvedCustomerName,
      note: noteInput.trim() || undefined
    });

    if (!res.success || !res.order) {
      if (settings.enableSoundEffects) playSound('error');
      setSubmitError(res.message || LOSS_SALE_ERROR_MSG);
      return;
    }

    if (settings.enableSoundEffects) playSound('success');
    onSaved?.(res.order);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <form
        onSubmit={handleSave}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[93vh] bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Edit3 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-base text-slate-900 dark:text-white truncate">
                {isAr
                  ? `تعديل الفاتورة ${order.orderNumber}`
                  : isFr
                  ? `Modifier la facture ${order.orderNumber}`
                  : `Edit Invoice ${order.orderNumber}`}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isAr
                  ? 'إضافة، حذف أو استبدال السلع وتغيير الكمية والثمن والتاريخ مع حماية ثمن الشراء'
                  : isFr
                  ? "Ajouter, supprimer ou remplacer des produits, changer quantité, prix et date (prix d'achat protégé)"
                  : 'Add, remove or replace items, edit qty, price and invoice date'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700 flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Loss Sale Global Alert */}
          {(lineValidation.hasLossViolation || submitError) && (
            <div
              role="alert"
              className="p-3.5 rounded-2xl bg-rose-600 text-white font-black text-xs sm:text-sm flex items-center gap-2.5 shadow-md"
            >
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span>{submitError || LOSS_SALE_ERROR_MSG}</span>
            </div>
          )}

          {/* Top Metadata: Own Date, Payment Method, Customer */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                <span>{isAr ? 'تاريخ ووقت الفاتورة' : isFr ? 'Date de la facture' : 'Invoice Date'}</span>
              </label>
              <input
                type="datetime-local"
                required
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                {isAr ? 'طريقة الدفع' : isFr ? 'Mode de paiement' : 'Payment Method'}
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 text-xs font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
              >
                <option value="cash">{isAr ? 'نقداً (كاش)' : isFr ? 'Espèces (Cash)' : 'Cash'}</option>
                <option value="credit">{isAr ? 'كريدي (على الحساب)' : isFr ? 'Crédit' : 'Credit'}</option>
                <option value="card">{isAr ? 'بطاقة بنكية' : isFr ? 'Carte bancaire' : 'Card'}</option>
                <option value="apple_pay">Apple Pay / Mobile</option>
                <option value="split">{isAr ? 'مختلط' : isFr ? 'Mixte' : 'Split'}</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1 flex items-center gap-1">
                <User className="w-3.5 h-3.5 text-emerald-600" />
                <span>{isAr ? 'الزبون' : isFr ? 'Client' : 'Customer'}</span>
              </label>
              <select
                value={selectedCustomerId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSelectedCustomerId(nextId);
                  if (nextId) {
                    const c = customers.find((item) => item.id === nextId);
                    setCustomCustomerName(c ? c.name : '');
                  }
                }}
                className="w-full px-3 py-2 text-xs font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
              >
                <option value="">
                  {isAr ? 'عميل عام / اسم حر' : isFr ? 'Client comptoir / libre' : 'Walk-in / Custom'}
                </option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone})
                  </option>
                ))}
              </select>
              {!selectedCustomerId && (
                <input
                  type="text"
                  value={customCustomerName}
                  onChange={(e) => setCustomCustomerName(e.target.value)}
                  placeholder={isAr ? 'اسم الزبون (اختياري)...' : isFr ? 'Nom du client...' : 'Customer name...'}
                  className="mt-1.5 w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                />
              )}
            </div>
          </div>

          {/* Line Items List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black text-slate-800 dark:text-slate-100">
                {isAr
                  ? `سلع الفاتورة (${lines.length})`
                  : isFr
                  ? `Produits de la facture (${lines.length})`
                  : `Invoice Items (${lines.length})`}
              </h4>
            </div>

            {lineValidation.evaluated.length === 0 ? (
              <div className="p-6 text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-400">
                {isAr ? 'لا توجد سلع في الفاتورة — أضف سلعة أسفله' : isFr ? 'Aucun produit — ajoutez ci-dessous' : 'No items — add below'}
              </div>
            ) : (
              <div className="space-y-2">
                {lineValidation.evaluated.map((line) => (
                  <div
                    key={line.key}
                    className={`p-3 rounded-2xl border transition-colors ${
                      line.belowCost
                        ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-400 dark:border-rose-700'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
                      {/* Product Name + Replace button */}
                      <div className="md:col-span-4 min-w-0">
                        <div className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                          {line.productName}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setReplacingKey(replacingKey === line.key ? null : line.key);
                              setReplaceSearch('');
                            }}
                            className="px-2 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 hover:bg-blue-100 text-[11px] font-bold inline-flex items-center gap-1"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>
                              {isAr ? 'استبدال بسلعة أخرى' : isFr ? 'Remplacer produit' : 'Replace'}
                            </span>
                          </button>
                          <span className="text-[11px] font-mono font-bold text-slate-500">
                            {line.lineTotal.toFixed(2)} {currencySymbol}
                          </span>
                        </div>
                      </div>

                      {/* Quantity */}
                      <div className="md:col-span-2">
                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                          {isAr ? 'الكمية' : isFr ? 'Quantité' : 'Qty'}
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={line.quantityInput}
                          onChange={(e) => handleUpdateLineField(line.key, 'quantityInput', e.target.value)}
                          className={`w-full px-2.5 py-1.5 text-xs font-mono font-bold rounded-xl border bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white ${
                            line.badQty
                              ? 'border-rose-500'
                              : 'border-slate-300 dark:border-slate-700'
                          }`}
                        />
                      </div>

                      {/* Selling Price + Purchase Price Side-by-Side */}
                      <div className="md:col-span-5">
                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                          {isAr
                            ? `ثمن البيع (${currencySymbol})`
                            : isFr
                            ? `Prix de vente (${currencySymbol})`
                            : `Sell Price (${currencySymbol})`}
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={line.priceInput}
                            onChange={(e) => handleUpdateLineField(line.key, 'priceInput', e.target.value)}
                            className={`flex-1 min-w-[90px] px-2.5 py-1.5 text-xs font-mono font-black rounded-xl border bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white ${
                              line.belowCost
                                ? 'border-rose-600 ring-2 ring-rose-500/30 text-rose-700 dark:text-rose-300'
                                : 'border-slate-300 dark:border-slate-700'
                            }`}
                          />
                          <span className="px-2.5 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-[11px] font-extrabold font-mono whitespace-nowrap shrink-0">
                            {isAr ? 'الشراء:' : isFr ? "Prix d'achat:" : 'Cost:'}{' '}
                            {line.costPrice.toFixed(2)} {currencySymbol}
                          </span>
                        </div>
                      </div>

                      {/* Delete Line */}
                      <div className="md:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleRemoveLine(line.key)}
                          className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                          title={isAr ? 'حذف السلعة' : isFr ? 'Supprimer' : 'Remove'}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {line.belowCost && (
                      <div className="mt-2 px-3 py-1.5 rounded-xl bg-rose-600 text-white text-[11px] font-black flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>{LOSS_SALE_ERROR_MSG}</span>
                      </div>
                    )}

                    {/* Inline Replace Picker */}
                    {replacingKey === line.key && (
                      <div className="mt-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-blue-200 dark:border-blue-800 space-y-2">
                        <div className="flex items-center gap-2">
                          <div className="relative flex-1">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="text"
                              value={replaceSearch}
                              onChange={(e) => setReplaceSearch(e.target.value)}
                              placeholder={
                                isAr ? 'ابحث عن السلعة البديلة...' : isFr ? 'Chercher produit de remplacement...' : 'Search replacement product...'
                              }
                              autoFocus
                              className="w-full ps-8 pe-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => setReplacingKey(null)}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700"
                          >
                            {isAr ? 'إغلاق' : 'Fermer'}
                          </button>
                        </div>
                        <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                          {replaceCandidates.map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => handleReplaceLineProduct(line.key, p)}
                              className="w-full px-3 py-2 text-start hover:bg-blue-50 dark:hover:bg-blue-950/40 flex items-center justify-between gap-2 text-xs"
                            >
                              <span className="font-bold text-slate-900 dark:text-white truncate">{p.name}</span>
                              <span className="font-mono text-[11px] text-slate-500 shrink-0">
                                {p.price.toFixed(2)} {currencySymbol} · {isAr ? 'شراء' : 'Achat'}: {(p.costPrice || 0).toFixed(2)}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Add Product Section */}
          <div className="p-3.5 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/70 space-y-2.5">
            <div className="text-xs font-black text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
              <Plus className="w-4 h-4" />
              <span>
                {isAr
                  ? 'إضافة منتوج جديد إلى الفاتورة'
                  : isFr
                  ? 'Ajouter un produit à la facture'
                  : 'Add product to invoice'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end">
              <div className="md:col-span-4 relative">
                <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  {isAr ? 'المنتوج (من القائمة أو اسم حر)' : isFr ? 'Produit (catalogue ou libre)' : 'Product'}
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={addSearch}
                    onFocus={() => setShowAddDropdown(true)}
                    onBlur={() => setTimeout(() => setShowAddDropdown(false), 180)}
                    onChange={(e) => {
                      setAddSearch(e.target.value);
                      setSelectedNewProduct(null);
                      setShowAddDropdown(true);
                      setAddRowError(null);
                    }}
                    placeholder={isAr ? 'ابحث أو كتب اسم السلعة...' : isFr ? 'Chercher ou saisir...' : 'Search or type...'}
                    className="w-full ps-8 pe-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                  />
                </div>
                {showAddDropdown && addCandidates.length > 0 && (
                  <div className="absolute z-30 mt-1 w-full max-h-48 overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl divide-y divide-slate-100 dark:divide-slate-800">
                    {addCandidates.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handlePickAddProduct(p);
                        }}
                        className="w-full px-3 py-2 text-start hover:bg-emerald-50 dark:hover:bg-emerald-950/40 flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-bold text-slate-900 dark:text-white truncate">{p.name}</span>
                        <span className="font-mono text-[11px] text-slate-500 shrink-0">
                          {p.price.toFixed(2)} {currencySymbol}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="md:col-span-2">
                <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  {isAr ? 'الكمية' : isFr ? 'Qté' : 'Qty'}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={addQtyInput}
                  onChange={(e) => setAddQtyInput(sanitizeDecimalInput(e.target.value))}
                  className="w-full px-2.5 py-2 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                />
              </div>

              <div className="md:col-span-4">
                <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  {isAr ? `ثمن البيع (${currencySymbol})` : isFr ? `Prix de vente (${currencySymbol})` : `Sell Price (${currencySymbol})`}
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={addPriceInput}
                    onChange={(e) => {
                      setAddPriceInput(sanitizeDecimalInput(e.target.value));
                      setAddRowError(null);
                    }}
                    placeholder="0.00"
                    className={`flex-1 min-w-[75px] px-2.5 py-2 text-xs font-mono font-black bg-white dark:bg-slate-900 border rounded-xl text-slate-900 dark:text-white ${
                      isAddDraftBelowCost
                        ? 'border-rose-600 ring-2 ring-rose-500/30 text-rose-700'
                        : 'border-slate-300 dark:border-slate-700'
                    }`}
                  />
                  {selectedNewProduct ? (
                    <span className="px-2 py-2 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 text-[10px] font-extrabold font-mono whitespace-nowrap shrink-0">
                      {isAr ? 'الشراء:' : isFr ? 'Achat:' : 'Cost:'} {(selectedNewProduct.costPrice || 0).toFixed(2)}
                    </span>
                  ) : (
                    <input
                      type="text"
                      inputMode="decimal"
                      value={addCostInput}
                      onChange={(e) => {
                        setAddCostInput(sanitizeDecimalInput(e.target.value));
                        setAddRowError(null);
                      }}
                      placeholder={isFr ? "Prix d'achat" : isAr ? 'الشراء' : 'Cost'}
                      title={isFr ? "Prix d'achat" : isAr ? 'ثمن الشراء' : 'Purchase price'}
                      className="w-20 px-2 py-2 text-[11px] font-mono font-bold bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-xl text-amber-900 dark:text-amber-200"
                    />
                  )}
                </div>
              </div>

              <div className="md:col-span-2">
                <button
                  type="button"
                  onClick={handleAddLine}
                  disabled={isAddDraftBelowCost}
                  className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs font-black flex items-center justify-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isAr ? 'إضافة' : isFr ? 'Ajouter' : 'Add'}</span>
                </button>
              </div>
            </div>

            {(isAddDraftBelowCost || addRowError) && (
              <div className="px-3 py-2 rounded-xl bg-rose-600 text-white text-[11px] font-black flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{isAddDraftBelowCost ? LOSS_SALE_ERROR_MSG : addRowError}</span>
              </div>
            )}
          </div>

          {/* Discount / Tax / Note / Totals */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                {isAr ? `الخصم (${currencySymbol})` : isFr ? `Remise (${currencySymbol})` : 'Discount'}
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={discountInput}
                onChange={(e) => setDiscountInput(sanitizeDecimalInput(e.target.value))}
                className="w-full px-3 py-1.5 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                {isAr ? `الضريبة (${currencySymbol})` : isFr ? `TVA (${currencySymbol})` : 'Tax'}
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={taxInput}
                onChange={(e) => setTaxInput(sanitizeDecimalInput(e.target.value))}
                className="w-full px-3 py-1.5 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                {isAr ? 'ملاحظة' : isFr ? 'Note' : 'Note'}
              </label>
              <input
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="..."
                className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl"
              />
            </div>
            <div className="flex flex-col justify-center items-end">
              <span className="text-[10px] font-bold text-slate-500">
                {isAr ? 'المجموع النهائي:' : isFr ? 'Total facture :' : 'New Total:'}
              </span>
              <span className="text-lg font-black font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                {lineValidation.grandTotal.toFixed(2)} {currencySymbol}
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {isAr ? 'إلغاء' : isFr ? 'Annuler' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={lineValidation.hasLossViolation || lineValidation.hasInvalidQty || lines.length === 0}
            className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-45 text-white text-xs font-black flex items-center gap-1.5 shadow-sm"
          >
            <Check className="w-4 h-4" />
            <span>
              {isAr ? 'حفظ تعديلات الفاتورة' : isFr ? 'Enregistrer la facture' : 'Save Invoice Changes'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
};
