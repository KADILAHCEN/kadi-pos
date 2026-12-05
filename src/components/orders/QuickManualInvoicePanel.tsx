import React, { useMemo, useRef, useState } from 'react';
import { usePos } from '../../context/PosContext';
import { Order, UnitType } from '../../types';
import {
  LOSS_SALE_ERROR_MSG,
  isPriceBelowCost,
  parseMoroccanNumber,
  sanitizeDecimalInput
} from '../../utils/priceAlerts';
import { playSound } from '../../utils/audio';
import { downloadAndSendInvoiceViaWhatsApp } from '../../utils/pdfReport';
import {
  Banknote,
  BookOpen,
  CheckCircle2,
  Plus,
  Printer,
  Receipt,
  Save,
  Trash2,
  User,
  AlertCircle,
  X,
  Search,
  Minus,
  MessageCircle,
  Calendar
} from 'lucide-react';
import {
  combineLocalDateAndTimeToIso,
  formatYMDWithArabicDay,
  toLocalDateYMD,
  toLocalTimeHM
} from '../../utils/invoiceArchive';

type QuickUnit = 'piece' | 'kg' | 'liter';

interface DraftLineItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  unitType: UnitType;
}

interface QuickManualInvoicePanelProps {
  onPrintThermal: (order: Order) => void;
  onOrderSaved?: (order: Order) => void;
  onClose?: () => void;
}

export const QuickManualInvoicePanel: React.FC<QuickManualInvoicePanelProps> = ({
  onPrintThermal,
  onOrderSaved,
  onClose
}) => {
  const {
    customers,
    products,
    categories,
    addCustomer,
    addProduct,
    createManualInvoice,
    currencySymbol,
    settings,
    language
  } = usePos();
  const isAr = language === 'ar';

  // Customer & Payment state
  const [customerName, setCustomerName] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | undefined>(undefined);
  const [selectedCustomerPhone, setSelectedCustomerPhone] = useState<string | undefined>(undefined);
  const [showCustomerSuggestions, setShowCustomerSuggestions] = useState(false);
  const [showNewCustomerModal, setShowNewCustomerModal] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [sendingWhatsApp, setSendingWhatsApp] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'credit'>('cash');
  const [useCustomDate, setUseCustomDate] = useState(false);
  const [customDateYmd, setCustomDateYmd] = useState(() => toLocalDateYMD());
  const [customTimeHm, setCustomTimeHm] = useState(() => toLocalTimeHM());

  // Item entry state
  const [itemName, setItemName] = useState('');
  const [showProductSuggestions, setShowProductSuggestions] = useState(false);
  const [itemPriceInput, setItemPriceInput] = useState('');
  const [itemQtyInput, setItemQtyInput] = useState('1');
  const [itemUnit, setItemUnit] = useState<QuickUnit>('piece');

  // Register New Product Modal state (تسجيل سلعة جديدة: سجل و دوز / غير دوز بلا تسجيل)
  const [showNewProductModal, setShowNewProductModal] = useState(false);
  const [newProdName, setNewProdName] = useState('');
  const [newProdPriceInput, setNewProdPriceInput] = useState('');
  const [newProdCostInput, setNewProdCostInput] = useState('');
  const [newProdStockInput, setNewProdStockInput] = useState('');
  const [newProdStockUnit, setNewProdStockUnit] = useState<QuickUnit>('piece');
  const [newProdInvoiceUnit, setNewProdInvoiceUnit] = useState<QuickUnit>('piece');
  const [newProdQty, setNewProdQty] = useState(1);
  const [newProdError, setNewProdError] = useState<string | null>(null);

  const getUnitLabel = (u?: UnitType) =>
    u === 'kg'
      ? isAr
        ? 'كغ'
        : 'kg'
      : u === 'liter'
      ? isAr
        ? 'لتر'
        : 'L'
      : u === 'gram'
      ? isAr
        ? 'غ'
        : 'g'
      : isAr
      ? 'حبة'
      : 'pcs';

  // Draft lines & optional tax state
  const [draftItems, setDraftItems] = useState<DraftLineItem[]>([]);
  const [useTax, setUseTax] = useState(false);
  const [taxRateInput, setTaxRateInput] = useState('15');

  // Feedback & last saved order
  const [feedback, setFeedback] = useState<{
    type: 'error' | 'success';
    msg: string;
    order?: Order;
  } | null>(null);
  const [lastSavedOrder, setLastSavedOrder] = useState<Order | null>(null);

  const itemNameRef = useRef<HTMLInputElement>(null);

  const filteredCustomers = useMemo(() => {
    const q = customerName.trim().toLowerCase();
    if (!q) return customers.slice(0, 6);
    return customers
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.phone && c.phone.toLowerCase().includes(q))
      )
      .slice(0, 6);
  }, [customers, customerName]);

  const filteredProducts = useMemo(() => {
    const q = itemName.trim().toLowerCase();
    if (!q) return [];
    const catMap = new Map(categories.map((c) => [c.id, `${c.name} ${c.nameEn}`.toLowerCase()]));
    return products
      .filter((p) => {
        const catKeywords = catMap.get(p.categoryId) || '';
        return (
          p.name.toLowerCase().includes(q) ||
          (p.nameEn && p.nameEn.toLowerCase().includes(q)) ||
          p.sku.toLowerCase().includes(q) ||
          (p.barcode && p.barcode.toLowerCase().includes(q)) ||
          catKeywords.includes(q)
        );
      })
      .slice(0, 10);
  }, [products, categories, itemName]);

  const subtotal = useMemo(
    () =>
      Number(
        draftItems.reduce((sum, it) => sum + it.price * it.quantity, 0).toFixed(2)
      ),
    [draftItems]
  );

  const taxRatePct = useMemo(() => {
    if (!useTax) return 0;
    const parsed = parseMoroccanNumber(taxRateInput);
    if (parsed === null || parsed < 0) return 0;
    return Math.min(100, parsed);
  }, [useTax, taxRateInput]);

  const taxAmount = useMemo(
    () => Number((subtotal * (taxRatePct / 100)).toFixed(2)),
    [subtotal, taxRatePct]
  );

  const grandTotal = useMemo(
    () => Number((subtotal + taxAmount).toFixed(2)),
    [subtotal, taxAmount]
  );

  const addLineOrIncrement = (
    name: string,
    price: number,
    quantity = 1,
    unitType: UnitType = 'piece'
  ) => {
    const cleanName = name.trim();
    const cleanPrice = Number(price.toFixed(2));
    const cleanQty = Number(quantity.toFixed(3));
    setDraftItems((prev) => {
      const existingIdx = prev.findIndex(
        (it) =>
          it.name.trim().toLowerCase() === cleanName.toLowerCase() &&
          it.price === cleanPrice &&
          it.unitType === unitType
      );
      if (existingIdx !== -1) {
        return prev.map((it, idx) =>
          idx === existingIdx
            ? { ...it, quantity: Number((it.quantity + cleanQty).toFixed(3)) }
            : it
        );
      }
      return [
        ...prev,
        {
          id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: cleanName,
          price: cleanPrice,
          quantity: cleanQty,
          unitType
        }
      ];
    });
  };

  const handleSelectCatalogProduct = (prod: { name: string; price: number; unitType?: UnitType }) => {
    setFeedback(null);
    addLineOrIncrement(prod.name, prod.price, 1, prod.unitType || 'piece');
    setItemName('');
    setItemPriceInput('');
    setItemQtyInput('1');
    setItemUnit('piece');
    setShowProductSuggestions(false);
    if (settings.enableSoundEffects) playSound('beep');
    window.setTimeout(() => itemNameRef.current?.focus(), 10);
  };

  const handleOpenNewProductModal = (qty = 1, unit: QuickUnit = itemUnit) => {
    setNewProdName(itemName.trim());
    setNewProdPriceInput(itemPriceInput.trim());
    setNewProdCostInput('');
    setNewProdStockInput('');
    setNewProdStockUnit(unit);
    setNewProdInvoiceUnit(unit);
    setNewProdQty(qty > 0 ? qty : 1);
    setNewProdError(null);
    setShowProductSuggestions(false);
    setShowNewProductModal(true);
  };

  const handleConfirmRegisterNewProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newProdName.trim();
    const parsedPrice = parseMoroccanNumber(newProdPriceInput);
    const costTrimmed = newProdCostInput.trim();
    const parsedCost = parseMoroccanNumber(newProdCostInput);
    const stockTrimmed = newProdStockInput.trim();
    const parsedStock = parseMoroccanNumber(newProdStockInput);

    if (!cleanName) {
      setNewProdError(isAr ? 'أدخل سمية السلعة أولاً' : 'Product name is required');
      return;
    }
    if (parsedPrice === null || parsedPrice <= 0) {
      if (settings.enableSoundEffects) playSound('error');
      setNewProdError(isAr ? 'أدخل ثمن البيع صحيح (أكبر من 0)' : 'Please enter a valid selling price');
      return;
    }
    if (costTrimmed && (parsedCost === null || parsedCost < 0)) {
      setNewProdError(isAr ? 'أدخل ثمن شراء صحيح' : 'Please enter a valid cost price');
      return;
    }
    if (stockTrimmed && (parsedStock === null || parsedStock < 0)) {
      setNewProdError(isAr ? 'أدخل كمية المخزون صحيحة' : 'Please enter a valid stock quantity');
      return;
    }

    const cleanPrice = Number(parsedPrice.toFixed(2));
    const cleanCost = parsedCost !== null && parsedCost >= 0 ? Number(parsedCost.toFixed(2)) : 0;
    if (isPriceBelowCost(cleanPrice, cleanCost)) {
      if (settings.enableSoundEffects) playSound('error');
      setNewProdError(LOSS_SALE_ERROR_MSG);
      return;
    }
    const cleanStock =
      stockTrimmed && parsedStock !== null && parsedStock >= 0
        ? Number(parsedStock.toFixed(2))
        : Math.max(1, Math.ceil(newProdQty));
    const defaultCategory = categories.find((c) => c.id !== 'cat-all') || categories[0];

    const res = addProduct({
      name: cleanName,
      nameEn: cleanName,
      sku: `SKU-${Date.now().toString().slice(-6)}`,
      barcode: '',
      categoryId: defaultCategory?.id || 'cat-1',
      price: cleanPrice,
      costPrice: cleanCost,
      stock: cleanStock,
      lowStockThreshold: 5,
      unitType: newProdStockUnit
    });

    if (!res.success) {
      setNewProdError(res.message || (isAr ? 'تعذر تسجيل السلعة' : 'Could not register product'));
      return;
    }

    addLineOrIncrement(cleanName, cleanPrice, newProdQty, newProdInvoiceUnit);
    setItemName('');
    setItemPriceInput('');
    setItemQtyInput('1');
    setItemUnit('piece');
    setShowNewProductModal(false);
    setFeedback({
      type: 'success',
      msg: isAr
        ? `✅ تم تسجيل "${cleanName}" (${cleanPrice.toFixed(2)} ${currencySymbol} / ${getUnitLabel(newProdStockUnit)}) وإضافتها للفاتورة`
        : `✅ Registered "${cleanName}" and added to invoice`
    });
    window.setTimeout(() => itemNameRef.current?.focus(), 20);
  };

  const handlePassWithoutRegisterNewProduct = () => {
    const cleanName = newProdName.trim();
    const parsedPrice = parseMoroccanNumber(newProdPriceInput);
    if (!cleanName) {
      setNewProdError(isAr ? 'أدخل سمية السلعة أولاً' : 'Product name is required');
      return;
    }
    if (parsedPrice === null || parsedPrice <= 0) {
      if (settings.enableSoundEffects) playSound('error');
      setNewProdError(isAr ? 'أدخل ثمن البيع صحيح (أكبر من 0)' : 'Please enter a valid selling price');
      return;
    }
    addLineOrIncrement(cleanName, Number(parsedPrice.toFixed(2)), newProdQty, newProdInvoiceUnit);
    setItemName('');
    setItemPriceInput('');
    setItemQtyInput('1');
    setItemUnit('piece');
    setShowNewProductModal(false);
    if (settings.enableSoundEffects) playSound('beep');
    window.setTimeout(() => itemNameRef.current?.focus(), 20);
  };

  const handleAdjustDraftQty = (id: string, delta: number) => {
    setDraftItems((prev) =>
      prev
        .map((it) =>
          it.id === id ? { ...it, quantity: Number((it.quantity + delta).toFixed(3)) } : it
        )
        .filter((it) => it.quantity > 0)
    );
    if (settings.enableSoundEffects) playSound('click');
  };

  const handleAddDraftItem = () => {
    setFeedback(null);
    const cleanName = itemName.trim();
    const parsedPrice = parseMoroccanNumber(itemPriceInput);
    const parsedQty = parseMoroccanNumber(itemQtyInput);
    const qty = parsedQty !== null && parsedQty > 0 ? parsedQty : 1;

    if (!cleanName) {
      if (settings.enableSoundEffects) playSound('error');
      setFeedback({
        type: 'error',
        msg: isAr ? 'كتب سمية السلعة أولا (مثلا: فول غليظ)' : 'Please enter an item name'
      });
      itemNameRef.current?.focus();
      return;
    }

    const normalizedName = cleanName.toLowerCase();
    const existingProduct = products.find(
      (p) =>
        p.name.trim().toLowerCase() === normalizedName ||
        (p.nameEn && p.nameEn.trim().toLowerCase() === normalizedName) ||
        (p.barcode && p.barcode.trim().toLowerCase() === normalizedName)
    );

    if (existingProduct) {
      const effectivePrice =
        parsedPrice !== null && parsedPrice > 0 ? parsedPrice : existingProduct.price;
      if (isPriceBelowCost(effectivePrice, existingProduct.costPrice || 0)) {
        if (settings.enableSoundEffects) playSound('error');
        setFeedback({
          type: 'error',
          msg: `${LOSS_SALE_ERROR_MSG} (${isAr ? 'الشراء:' : 'Achat:'} ${(existingProduct.costPrice || 0).toFixed(2)} ${currencySymbol})`
        });
        return;
      }
      addLineOrIncrement(existingProduct.name, effectivePrice, qty, itemUnit);
      setItemName('');
      setItemPriceInput('');
      setItemQtyInput('1');
      setItemUnit('piece');
      setShowProductSuggestions(false);
      if (settings.enableSoundEffects) playSound('beep');
      itemNameRef.current?.focus();
      return;
    }

    if (parsedPrice === null || parsedPrice <= 0) {
      if (settings.enableSoundEffects) playSound('error');
      setFeedback({
        type: 'error',
        msg: isAr ? 'كتب ثمن البيع صحيح (مثلا 7)' : 'Please enter a valid price'
      });
      return;
    }

    handleOpenNewProductModal(qty, itemUnit);
  };

  const handleRemoveDraftItem = (id: string) => {
    setDraftItems((prev) => prev.filter((it) => it.id !== id));
    if (settings.enableSoundEffects) playSound('click');
  };

  const handleClearDraft = () => {
    setDraftItems([]);
    setItemName('');
    setItemPriceInput('');
    setItemQtyInput('1');
    setCustomerName('');
    setSelectedCustomerId(undefined);
    setSelectedCustomerPhone(undefined);
    setUseTax(false);
    setTaxRateInput('15');
    setFeedback(null);
    if (settings.enableSoundEffects) playSound('click');
  };

  const saveCurrentInvoice = (): Order | null => {
    if (draftItems.length === 0) {
      if (settings.enableSoundEffects) playSound('error');
      setFeedback({
        type: 'error',
        msg: isAr ? 'الفاتورة خاوية — زيد سلعة على الأقل' : 'Invoice is empty — add at least one item'
      });
      return null;
    }

    const cleanCust = customerName.trim();
    if (paymentMethod === 'credit' && !cleanCust) {
      if (settings.enableSoundEffects) playSound('error');
      setFeedback({
        type: 'error',
        msg: isAr
          ? 'كتب سمية الزبون باش تسجل الفاتورة فدفتر الكريدي'
          : 'Customer name is required for credit invoices'
      });
      return null;
    }

    const created = createManualInvoice({
      customerId: selectedCustomerId,
      customerName: cleanCust || undefined,
      customerPhone: selectedCustomerPhone,
      paymentMethod,
      customDate: useCustomDate
        ? combineLocalDateAndTimeToIso(customDateYmd, customTimeHm)
        : undefined,
      items: draftItems.map((it) => ({
        name: it.name,
        price: it.price,
        quantity: it.quantity,
        unitType: it.unitType
      })),
      taxRatePct
    });

    setLastSavedOrder(created);
    setDraftItems([]);
    setItemName('');
    setItemPriceInput('');
    setItemQtyInput('1');
    setCustomerName('');
    setSelectedCustomerId(undefined);
    setSelectedCustomerPhone(undefined);
    setFeedback({
      type: 'success',
      msg: isAr
        ? `تم حفظ الفاتورة ${created.orderNumber} بنجاح (${created.grandTotal.toFixed(2)} ${currencySymbol})`
        : `Invoice ${created.orderNumber} saved (${created.grandTotal.toFixed(2)} ${currencySymbol})`,
      order: created
    });
    onOrderSaved?.(created);
    return created;
  };

  const handleSaveClick = () => {
    saveCurrentInvoice();
  };

  const handlePrintStoreStyleClick = () => {
    if (draftItems.length > 0) {
      const saved = saveCurrentInvoice();
      if (saved) {
        onPrintThermal(saved);
      }
      return;
    }
    if (lastSavedOrder) {
      onPrintThermal(lastSavedOrder);
      return;
    }
    if (settings.enableSoundEffects) playSound('error');
    setFeedback({
      type: 'error',
      msg: isAr ? 'زيد سلعة واعمّر الفاتورة باش تطبعها' : 'Add items to invoice before printing'
    });
  };

  const handleOpenNewCustomerModal = () => {
    const q = customerName.trim();
    const looksLikePhone = /^[\d+\s\-().]{4,}$/.test(q);
    setNewCustName(looksLikePhone ? '' : q);
    setNewCustPhone(looksLikePhone ? q : '');
    setShowCustomerSuggestions(false);
    setShowNewCustomerModal(true);
  };

  const handleConfirmRegisterNewCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newCustName.trim();
    const cleanPhone = newCustPhone.trim();
    if (!cleanName || !cleanPhone) return;

    const existing = customers.find((c) => {
      const cDigits = (c.phone || '').replace(/\D+/g, '');
      const nDigits = cleanPhone.replace(/\D+/g, '');
      return cDigits.length >= 6 && cDigits === nDigits;
    });
    const created = existing || addCustomer({ name: cleanName, phone: cleanPhone });
    setCustomerName(created.name);
    setSelectedCustomerId(created.id);
    setSelectedCustomerPhone(created.phone);
    setNewCustName('');
    setNewCustPhone('');
    setShowNewCustomerModal(false);
    setFeedback({
      type: 'success',
      msg: isAr
        ? `✅ تم تسجيل الزبون "${created.name}" (${created.phone}) وربطه بالفاتورة`
        : `✅ Customer "${created.name}" registered and linked`
    });
  };

  const handleSendOrderWhatsApp = async (targetOrder?: Order, phoneOverride?: string) => {
    if (sendingWhatsApp) return;
    let orderToSend = targetOrder;
    const phoneToUse = phoneOverride || targetOrder?.customerPhone || selectedCustomerPhone;
    if (!orderToSend) {
      if (draftItems.length > 0) {
        orderToSend = saveCurrentInvoice() || undefined;
      } else if (lastSavedOrder) {
        orderToSend = lastSavedOrder;
      }
    }
    if (!orderToSend) {
      if (settings.enableSoundEffects) playSound('error');
      setFeedback({
        type: 'error',
        msg: isAr ? 'زيد سلعة واعمّر الفاتورة باش تصيفطها فواتساب' : 'Add items to send via WhatsApp'
      });
      return;
    }

    setSendingWhatsApp(true);
    try {
      await downloadAndSendInvoiceViaWhatsApp({
        order: orderToSend,
        settings,
        currencySymbol,
        language,
        customerPhoneOverride: phoneToUse
      });
      if (settings.enableSoundEffects) playSound('success');
    } catch {
      if (settings.enableSoundEffects) playSound('error');
    } finally {
      setSendingWhatsApp(false);
    }
  };

  return (
    <div className="mb-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
      {/* Header */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
            <Receipt className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
              {isAr ? '🧾 فاتورة سريعة - المحال ديالي' : '🧾 Quick Manual Invoice'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {isAr
                ? 'أدخل أي سلعة وثمن حر (كاش أو دفتر كريدي) مع خيار الضريبة والطباعة الحرارية'
                : 'Enter custom items & prices (Cash or Credit) with optional tax & thermal printing'}
            </p>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title={isAr ? 'إغلاق لوحة الفاتورة السريعة' : 'Close'}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="p-4 sm:p-5 space-y-4">
        {/* Inline Feedback */}
        {feedback && (
          <div
            className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold flex flex-wrap items-center justify-between gap-2 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.msg}</span>
            </div>
            {feedback.order && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleSendOrderWhatsApp(feedback.order, feedback.order?.customerPhone)}
                  disabled={sendingWhatsApp}
                  className="px-3 py-1.5 rounded-lg bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white text-[11px] font-black flex items-center gap-1 transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>{isAr ? 'PDF + واتساب' : 'PDF + WhatsApp'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onPrintThermal(feedback.order!)}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[11px] font-black flex items-center gap-1 hover:opacity-90 transition-opacity"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{isAr ? 'طباعة بحال الحانوت' : 'Print Thermal'}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Row 1: Customer Name + Payment Type */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
          <div className="md:col-span-7 relative">
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
              {isAr ? 'الزبون' : 'Customer'}
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute right-3 rtl:right-3 rtl:left-auto left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={customerName}
                onFocus={() => setShowCustomerSuggestions(true)}
                onBlur={() => setTimeout(() => setShowCustomerSuggestions(false), 160)}
                onChange={(e) => {
                  setCustomerName(e.target.value);
                  setSelectedCustomerId(undefined);
                  setSelectedCustomerPhone(undefined);
                  setShowCustomerSuggestions(true);
                }}
                placeholder={
                  isAr
                    ? 'سمية الزبون - إلا كان كريدي كتبها هنا'
                    : 'Customer name (required for credit)'
                }
                className="w-full py-2.5 pr-9 pl-3 rtl:pr-9 rtl:pl-3 text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            {showCustomerSuggestions && (filteredCustomers.length > 0 || customerName.trim().length > 0) && (
              <div className="absolute z-20 mt-1 w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {filteredCustomers.length === 0 ? (
                  <div className="p-2.5 flex items-center justify-between gap-2 bg-amber-50/70 dark:bg-amber-950/30">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      {isAr ? 'هاد الزبون ما مسجلش' : 'Customer not registered'}
                    </span>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleOpenNewCustomerModal();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1 shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isAr ? '+ زبون جديد' : '+ New Customer'}</span>
                    </button>
                  </div>
                ) : (
                  filteredCustomers.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setCustomerName(c.name);
                        setSelectedCustomerId(c.id);
                        setSelectedCustomerPhone(c.phone);
                        setShowCustomerSuggestions(false);
                      }}
                      className="w-full px-3 py-2 text-right rtl:text-right ltr:text-left hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-bold text-slate-900 dark:text-white">{c.name}</div>
                        {c.phone && <div className="text-[10px] text-slate-500 font-mono">{c.phone}</div>}
                      </div>
                      {c.balance > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-bold tabular-nums">
                          {isAr ? `كريدي: ${c.balance.toFixed(2)}` : `Debt: ${c.balance.toFixed(2)}`}
                        </span>
                      )}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="md:col-span-5">
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
              {isAr ? 'طريقة الخلاص' : 'Payment Method'}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('cash')}
                className={`py-2.5 px-3 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors min-h-[42px] ${
                  paymentMethod === 'cash'
                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <Banknote className="w-4 h-4" />
                <span>{isAr ? '💵 كاش' : 'Cash'}</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('credit')}
                className={`py-2.5 px-3 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors min-h-[42px] ${
                  paymentMethod === 'credit'
                    ? 'bg-amber-600 border-amber-600 text-white shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <BookOpen className="w-4 h-4" />
                <span>{isAr ? '📒 دفتر كريدي' : 'Credit'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Row 1b: تعديل التاريخ (اختياري) */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <button
              type="button"
              onClick={() => setUseCustomDate((v) => !v)}
              className={`px-2.5 py-1 rounded-lg text-xs font-extrabold border transition-colors ${
                useCustomDate
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              {isAr ? 'تعديل التاريخ' : 'Custom Date'}
            </button>
            {useCustomDate && (
              <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                {formatYMDWithArabicDay(customDateYmd)}
              </span>
            )}
          </div>
          {useCustomDate && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={customDateYmd}
                onChange={(e) => setCustomDateYmd(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              />
              <input
                type="time"
                value={customTimeHm}
                onChange={(e) => setCustomTimeHm(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              />
            </div>
          )}
        </div>

        {/* Row 2: Add Item Form */}
        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
            <div className="sm:col-span-4 relative">
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                {isAr ? 'السلعة (بحث سريع أو تسجيل جديد)' : 'Item (Search or Add New)'}
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-600 dark:text-emerald-300 absolute right-3 rtl:right-3 rtl:left-auto left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={itemNameRef}
                  type="text"
                  value={itemName}
                  onFocus={() => setShowProductSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowProductSuggestions(false), 180)}
                  onChange={(e) => {
                    setItemName(e.target.value);
                    setShowProductSuggestions(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (itemPriceInput.trim()) {
                        handleAddDraftItem();
                      } else if (filteredProducts.length === 1) {
                        handleSelectCatalogProduct(filteredProducts[0]);
                      } else if (itemName.trim() && filteredProducts.length === 0) {
                        handleOpenNewProductModal();
                      }
                    }
                  }}
                  placeholder={isAr ? 'كتب اسم السلعة... مثال: فول غليظ' : 'Item name e.g. Tomato'}
                  className="w-full py-2.5 pr-9 pl-3 rtl:pr-9 rtl:pl-3 text-sm font-semibold bg-[#D6E8B0]/65 dark:bg-emerald-950/40 border border-[#9dbb6d] dark:border-emerald-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-600/80 dark:placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              {showProductSuggestions && itemName.trim().length > 0 && (
                <div className="absolute z-30 mt-1.5 w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredProducts.length === 0 ? (
                    <div className="p-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        {isAr ? `ما كايناش "${itemName.trim()}"` : `Not found "${itemName.trim()}"`}
                      </span>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          const parsedQty = parseMoroccanNumber(itemQtyInput);
                          handleOpenNewProductModal(
                            parsedQty !== null && parsedQty > 0 ? parsedQty : 1,
                            itemUnit
                          );
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-2xs transition-colors"
                      >
                        {isAr ? '+ سجلها سلعة جديدة' : '+ Register New Item'}
                      </button>
                    </div>
                  ) : (
                    <>
                    {filteredProducts.slice(0, 60).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelectCatalogProduct(p);
                        }}
                        className="w-full px-3 py-2.5 text-right rtl:text-right ltr:text-left hover:bg-emerald-50 dark:hover:bg-emerald-950/40 flex items-center justify-between gap-2 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                            {p.name}
                          </div>
                          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                            {p.price.toFixed(2)} {currencySymbol} / {getUnitLabel(p.unitType)} ·{' '}
                            {isAr ? `الشراء: ${(p.costPrice || 0).toFixed(2)}` : `Achat: ${(p.costPrice || 0).toFixed(2)}`} ·{' '}
                            {isAr ? `المخزون: ${p.stock}` : `Stock: ${p.stock}`}
                          </div>
                        </div>
                        <span className="px-2 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 text-[10px] font-black shrink-0">
                          + {isAr ? 'أضف' : 'Add'}
                        </span>
                      </button>
                    ))}
                    {filteredProducts.length > 60 && (
                      <div className="px-3 py-1.5 text-[10px] font-bold text-slate-500 bg-slate-50 dark:bg-slate-800/60 text-center">
                        {isAr
                          ? `يتم عرض أول 60 سلعة من أصل ${filteredProducts.length}`
                          : `Showing top 60 of ${filteredProducts.length}`}
                      </div>
                    )}
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                {isAr ? `ثمن البيع (${currencySymbol})` : `Price (${currencySymbol})`}
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={itemPriceInput}
                onChange={(e) => setItemPriceInput(sanitizeDecimalInput(e.target.value))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddDraftItem();
                  }
                }}
                placeholder={isAr ? 'مثال: 7' : 'e.g. 7'}
                className="w-full py-2.5 px-3 text-sm font-mono tabular-nums bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                {isAr ? 'الكمية' : 'Qty'}
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={itemQtyInput}
                onChange={(e) => setItemQtyInput(sanitizeDecimalInput(e.target.value))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddDraftItem();
                  }
                }}
                placeholder="1"
                className="w-full py-2.5 px-3 text-sm font-mono tabular-nums bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                {isAr ? 'الوحدة' : 'Unit'}
              </label>
              <select
                value={itemUnit}
                onChange={(e) => setItemUnit(e.target.value as QuickUnit)}
                className="w-full py-2.5 px-2.5 text-sm font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
              >
                <option value="piece">{isAr ? 'حبة' : 'pcs'}</option>
                <option value="kg">{isAr ? 'كيلوغرام' : 'kg'}</option>
                <option value="liter">{isAr ? 'لتر' : 'L'}</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <button
                type="button"
                onClick={handleAddDraftItem}
                className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-xs transition-colors min-h-[42px]"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'زيد للفاتورة' : 'Add'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Draft Table (Large Items Zone) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-extrabold text-slate-700 dark:text-slate-200 px-1">
            <span>
              {isAr ? `العناصر المضافة (${draftItems.length})` : `Added Items (${draftItems.length})`}
            </span>
          </div>
          <div className="rounded-2xl border-2 border-emerald-500/50 dark:border-emerald-600/50 bg-slate-50/40 dark:bg-slate-950/40 min-h-[240px] max-h-[380px] overflow-y-auto">
            <table className="w-full border-collapse text-sm">
              <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold border-b border-slate-200 dark:border-slate-700 text-xs">
                <tr>
                  <th className="py-2.5 px-3 text-right rtl:text-right ltr:text-left">
                    {isAr ? 'السلعة' : 'Item'}
                  </th>
                  <th className="py-2.5 px-3 text-center">{isAr ? 'الثمن' : 'Price'}</th>
                  <th className="py-2.5 px-3 text-center">{isAr ? 'الكمية' : 'Qty'}</th>
                  <th className="py-2.5 px-3 text-center">{isAr ? 'المجموع' : 'Total'}</th>
                  <th className="py-2.5 px-3 text-center">{isAr ? 'حيد' : 'Remove'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-900 dark:text-slate-100">
                {draftItems.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400 text-xs">
                      {isAr
                        ? 'مازال ما زدتي حتى سلعة — عمّر الخانات الفوق وضغط "+ زيد للفاتورة"'
                        : 'No items added yet — fill above and click Add'}
                    </td>
                  </tr>
                ) : (
                  draftItems.map((it) => {
                    const lineTotal = it.price * it.quantity;
                    return (
                      <tr key={it.id} className="hover:bg-white dark:hover:bg-slate-900/60">
                        <td className="py-3 px-3 font-extrabold text-right rtl:text-right ltr:text-left text-sm">
                          {it.name}
                        </td>
                        <td className="py-3 px-3 text-center font-mono tabular-nums text-sm">
                          {it.price.toFixed(2)} {currencySymbol}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <div className="inline-flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 rounded-lg p-0.5">
                            <button
                              type="button"
                              onClick={() => handleAdjustDraftQty(it.id, -1)}
                              className="w-6 h-6 rounded-md bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-600 flex items-center justify-center transition-colors"
                              title={isAr ? 'نقص' : 'Decrease'}
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="min-w-[44px] text-center font-mono tabular-nums font-bold text-sm">
                              {it.quantity} {getUnitLabel(it.unitType)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleAdjustDraftQty(it.id, 1)}
                              className="w-6 h-6 rounded-md bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 hover:text-emerald-600 flex items-center justify-center transition-colors"
                              title={isAr ? 'زيد' : 'Increase'}
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center font-mono tabular-nums font-black text-emerald-700 dark:text-emerald-400 text-sm">
                          {lineTotal.toFixed(2)} {currencySymbol}
                        </td>
                        <td className="py-2 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveDraftItem(it.id)}
                            className="p-2 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors inline-flex items-center justify-center"
                            title={isAr ? 'حيد هاد السلعة' : 'Remove item'}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer: Optional Tax + Totals + Action Buttons */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          {/* Optional Tax Toggle */}
          <div className="lg:col-span-5 p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 space-y-2">
            <label className="flex items-center gap-2.5 cursor-pointer select-none text-xs font-extrabold text-amber-900 dark:text-amber-200">
              <input
                type="checkbox"
                checked={useTax}
                onChange={(e) => setUseTax(e.target.checked)}
                className="w-4 h-4 rounded accent-amber-600 cursor-pointer"
              />
              <span>{isAr ? 'بغيت نزيد الضريبة؟' : 'Add Tax / VAT?'}</span>
            </label>

            {useTax && (
              <div className="flex items-center gap-2 pt-1">
                <span className="text-xs font-bold text-amber-800 dark:text-amber-300">
                  {isAr ? 'النسبة:' : 'Rate:'}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={taxRateInput}
                  onChange={(e) => setTaxRateInput(sanitizeDecimalInput(e.target.value))}
                  className="w-20 py-1.5 px-2.5 text-xs font-mono tabular-nums font-bold bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-lg text-center text-slate-900 dark:text-white"
                />
                <span className="text-xs font-black text-amber-800 dark:text-amber-300">%</span>
              </div>
            )}
          </div>

          {/* Compact Summary Numbers */}
          <div className="lg:col-span-3 px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-0.5 text-[11px] leading-tight">
            <div className="flex justify-between text-slate-600 dark:text-slate-400">
              <span>{isAr ? 'المجموع الفرعي:' : 'Subtotal:'}</span>
              <span className="font-mono tabular-nums font-bold">
                {subtotal.toFixed(2)} {currencySymbol}
              </span>
            </div>
            {useTax && (
              <div className="flex justify-between text-amber-700 dark:text-amber-300 font-bold">
                <span>
                  {isAr ? `الضريبة (${taxRatePct}%):` : `Tax (${taxRatePct}%):`}
                </span>
                <span className="font-mono tabular-nums">
                  +{taxAmount.toFixed(2)} {currencySymbol}
                </span>
              </div>
            )}
            <div className="flex justify-between text-xs font-black text-slate-900 dark:text-white pt-1 border-t border-slate-200 dark:border-slate-700">
              <span>{isAr ? 'الإجمالي النهائي:' : 'Total:'}</span>
              <span className="font-mono tabular-nums text-[15px] text-emerald-600 dark:text-emerald-400">
                {grandTotal.toFixed(2)} {currencySymbol}
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="lg:col-span-4 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleSaveClick}
              className="flex-1 sm:flex-initial py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-xs transition-colors min-h-[44px]"
            >
              <Save className="w-4 h-4 shrink-0" />
              <span>{isAr ? '💾 حفظ الفاتورة' : 'Save Invoice'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleSendOrderWhatsApp()}
              disabled={sendingWhatsApp}
              className="flex-1 sm:flex-initial py-2.5 px-4 rounded-xl bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-xs transition-colors min-h-[44px]"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>{isAr ? 'PDF + واتساب' : 'PDF + WhatsApp'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrintStoreStyleClick}
              className="flex-1 sm:flex-initial py-2.5 px-4 rounded-xl bg-slate-900 dark:bg-white hover:opacity-90 text-white dark:text-slate-900 text-xs font-black flex items-center justify-center gap-1.5 shadow-xs transition-opacity min-h-[44px]"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span>{isAr ? '🖨️ طباعة بحال الحانوت' : 'Print Receipt'}</span>
            </button>

            <button
              type="button"
              onClick={handleClearDraft}
              className="py-2.5 px-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold min-h-[44px]"
            >
              {isAr ? 'مسح' : 'Clear'}
            </button>
          </div>
        </div>
      </div>

      {/* Register New Customer Modal (Name + Phone only) */}
      {showNewCustomerModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs"
          onClick={() => setShowNewCustomerModal(false)}
        >
          <form
            onSubmit={handleConfirmRegisterNewCustomer}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-2xl border border-emerald-200 dark:border-emerald-800/70 space-y-4 animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-black text-base text-slate-900 dark:text-white">
                {isAr ? '+ زبون جديد' : '+ New Customer'}
              </h4>
              <button
                type="button"
                onClick={() => setShowNewCustomerModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? 'الاسم الكامل' : 'Full Name'}
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newCustName}
                  onChange={(e) => setNewCustName(e.target.value)}
                  placeholder={isAr ? 'مثال: رشيد بنعلي' : 'Customer name'}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? 'رقم الهاتف' : 'Phone Number'}
                </label>
                <input
                  type="tel"
                  required
                  dir="ltr"
                  value={newCustPhone}
                  onChange={(e) => setNewCustPhone(e.target.value)}
                  placeholder="06xxxxxxxx"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-mono font-bold text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-hidden"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowNewCustomerModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={!newCustName.trim() || !newCustPhone.trim()}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black shadow-xs"
              >
                {isAr ? 'حفظ الزبون' : 'Save Customer'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Register New Product Modal (تسجيل سلعة جديدة: سجل و دوز / غير دوز بلا تسجيل) */}
      {showNewProductModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs"
          onClick={() => setShowNewProductModal(false)}
        >
          <form
            onSubmit={handleConfirmRegisterNewProduct}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-2xl border border-emerald-200 dark:border-emerald-800/70 space-y-4 animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="font-black text-base text-slate-900 dark:text-white">
                  {isAr ? 'تسجيل سلعة جديدة' : 'Register New Product'}
                </h4>
                <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">
                  {newProdName}
                  {newProdPriceInput
                    ? ` · ${newProdPriceInput} ${currencySymbol} / ${getUnitLabel(newProdInvoiceUnit)}`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewProductModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              {!newProdPriceInput.trim() && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isAr ? `ثمن البيع (${currencySymbol})` : `Selling Price (${currencySymbol})`}
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={newProdPriceInput}
                    onChange={(e) => {
                      setNewProdPriceInput(sanitizeDecimalInput(e.target.value));
                      setNewProdError(null);
                    }}
                    placeholder={isAr ? 'ثمن البيع - مثال: 7' : '0.00'}
                    autoFocus
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-base font-mono font-black text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-hidden"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? `ثمن الشراء - باش يتحسب الربح (${currencySymbol})` : `Purchase Price (${currencySymbol})`}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={newProdCostInput}
                  onChange={(e) => {
                    setNewProdCostInput(sanitizeDecimalInput(e.target.value));
                    setNewProdError(null);
                  }}
                  placeholder={isAr ? 'ثمن الشراء - باش يتحسب الربح' : 'Purchase price'}
                  autoFocus={Boolean(newProdPriceInput.trim())}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-mono font-bold text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? 'شحال عندك في المخزون؟' : 'Current Stock'}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={newProdStockInput}
                    onChange={(e) => {
                      setNewProdStockInput(sanitizeDecimalInput(e.target.value));
                      setNewProdError(null);
                    }}
                    placeholder={isAr ? 'شحال عندك في المخزون؟' : 'Stock quantity'}
                    className="flex-1 min-w-0 px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-mono font-bold text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-hidden"
                  />
                  <select
                    value={newProdStockUnit}
                    onChange={(e) => setNewProdStockUnit(e.target.value as QuickUnit)}
                    className="w-28 px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-hidden"
                  >
                    <option value="piece">{isAr ? 'حبة' : 'pcs'}</option>
                    <option value="kg">{isAr ? 'كيلوغرام' : 'kg'}</option>
                    <option value="liter">{isAr ? 'لتر' : 'L'}</option>
                  </select>
                </div>
              </div>
            </div>

            {newProdError && (
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-300">
                {newProdError}
              </div>
            )}

            <div className="space-y-2 pt-1">
              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-black shadow-xs transition-colors"
              >
                {isAr ? 'سجل و دوز' : 'Save & Add'}
              </button>
              <button
                type="button"
                onClick={handlePassWithoutRegisterNewProduct}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-500 hover:bg-slate-600 text-white text-sm font-bold transition-colors"
              >
                {isAr ? 'غير دوز بلا تسجيل' : 'Pass Without Saving'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
