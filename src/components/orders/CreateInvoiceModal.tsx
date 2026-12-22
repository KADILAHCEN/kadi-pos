import React, { useEffect, useMemo, useRef, useState } from 'react';
import { usePos } from '../../context/PosContext';
import { InvoicePaymentStatus, Order, PaymentMethod, Product, UnitType } from '../../types';
import {
  LOSS_SALE_ERROR_MSG,
  isPriceBelowCost,
  parseMoroccanNumber,
  sanitizeDecimalInput
} from '../../utils/priceAlerts';
import {
  combineLocalDateAndTimeToIso,
  formatYMDWithArabicDay,
  toLocalDateYMD,
  toLocalTimeHM
} from '../../utils/invoiceArchive';
import { playSound } from '../../utils/audio';
import {
  detectPersonNameInItem,
  findMatchingCatalogProduct,
  isEmptyOrPlaceholderItemName
} from '../../utils/invoiceImportParser';
import { InvoiceImportModal } from './InvoiceImportModal';
import {
  AlertCircle,
  Banknote,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Clock,
  CreditCard,
  Minus,
  PieChart,
  Plus,
  Receipt,
  Search,
  Trash2,
  User,
  UserPlus,
  X
} from 'lucide-react';

interface CreateInvoiceModalProps {
  isOpen: boolean;
  initialDateYmd?: string;
  onClose: () => void;
  onCreated?: (order: Order) => void;
}

interface DraftLine {
  id: string;
  productId?: string;
  name: string;
  price: number;
  costPrice: number;
  quantity: number;
  unitType: UnitType;
  unitLabel?: string;
}

export const CreateInvoiceModal: React.FC<CreateInvoiceModalProps> = ({
  isOpen,
  initialDateYmd,
  onClose,
  onCreated
}) => {
  const {
    products,
    categories,
    customers,
    supplierInvoices,
    addCustomer,
    addProduct,
    createManualInvoice,
    currencySymbol,
    settings
  } = usePos();

  const [useCustomDate, setUseCustomDate] = useState(false);
  const [dateYmd, setDateYmd] = useState(() => toLocalDateYMD());
  const [timeHm, setTimeHm] = useState(() => toLocalTimeHM());

  const [customerName, setCustomerName] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | undefined>(undefined);
  const [selectedCustomerPhone, setSelectedCustomerPhone] = useState<string | undefined>(undefined);
  const [showCustList, setShowCustList] = useState(false);

  const [showQuickNewCust, setShowQuickNewCust] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');

  const [paymentStatus, setPaymentStatus] = useState<InvoicePaymentStatus>('paid');
  const [paidMethod, setPaidMethod] = useState<PaymentMethod>('cash');
  const [paidAmountInput, setPaidAmountInput] = useState('');

  const [itemSearch, setItemSearch] = useState('');
  const [showProdDropdown, setShowProdDropdown] = useState(false);
  const [selectedProd, setSelectedProd] = useState<Product | null>(null);
  const [itemPriceInput, setItemPriceInput] = useState('');
  const [itemQtyInput, setItemQtyInput] = useState('1');
  const [itemUnit, setItemUnit] = useState<UnitType>('piece');

  const [lines, setLines] = useState<DraftLine[]>([]);
  const [useTax, setUseTax] = useState(false);
  const [taxRateInput, setTaxRateInput] = useState('20');
  const [note, setNote] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const today = toLocalDateYMD();
    const targetDay = initialDateYmd && /^\d{4}-\d{2}-\d{2}$/.test(initialDateYmd) ? initialDateYmd : today;
    setDateYmd(targetDay);
    setTimeHm(toLocalTimeHM());
    setUseCustomDate(targetDay !== today);
    setCustomerName('');
    setSelectedCustomerId(undefined);
    setSelectedCustomerPhone(undefined);
    setShowCustList(false);
    setShowQuickNewCust(false);
    setNewCustName('');
    setNewCustPhone('');
    setPaymentStatus('paid');
    setPaidMethod('cash');
    setPaidAmountInput('');
    setItemSearch('');
    setSelectedProd(null);
    setItemPriceInput('');
    setItemQtyInput('1');
    setItemUnit('piece');
    setLines([]);
    setUseTax(false);
    setTaxRateInput('20');
    setNote('');
    setErrorMsg(null);
    setShowImportModal(false);
  }, [isOpen, initialDateYmd]);

  const knownSupplierNames = useMemo(
    () => Array.from(new Set(supplierInvoices.map((inv) => inv.supplierName).filter(Boolean))),
    [supplierInvoices]
  );

  const knownCustomerNames = useMemo(
    () => customers.map((c) => c.name).filter(Boolean),
    [customers]
  );

  const catalogProductNames = useMemo(
    () => products.map((p) => p.name).filter(Boolean),
    [products]
  );

  const filteredCustomers = useMemo(() => {
    const q = customerName.trim().toLowerCase();
    if (!q) return customers.slice(0, 8);
    return customers
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.phone && c.phone.toLowerCase().includes(q))
      )
      .slice(0, 8);
  }, [customers, customerName]);

  const filteredProducts = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    if (!q) return products.slice(0, 10);
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.nameEn && p.nameEn.toLowerCase().includes(q)) ||
          p.sku.toLowerCase().includes(q) ||
          (p.barcode && p.barcode.toLowerCase().includes(q))
      )
      .slice(0, 12);
  }, [products, itemSearch]);

  const subtotal = useMemo(
    () => Number(lines.reduce((s, it) => s + it.price * it.quantity, 0).toFixed(2)),
    [lines]
  );

  const taxRatePct = useMemo(() => {
    if (!useTax) return 0;
    const parsed = parseMoroccanNumber(taxRateInput);
    if (!Number.isFinite(parsed) || parsed < 0) return 0;
    return Math.min(100, parsed);
  }, [useTax, taxRateInput]);

  const taxTotal = useMemo(
    () => Number((subtotal * (taxRatePct / 100)).toFixed(2)),
    [subtotal, taxRatePct]
  );

  const grandTotal = useMemo(
    () => Number((subtotal + taxTotal).toFixed(2)),
    [subtotal, taxTotal]
  );

  const parsedPartialPaid = useMemo(() => {
    if (paymentStatus === 'paid') return grandTotal;
    if (paymentStatus === 'credit') return 0;
    const parsed = parseMoroccanNumber(paidAmountInput);
    if (!Number.isFinite(parsed) || parsed < 0) return 0;
    return Number(Math.min(grandTotal, parsed).toFixed(2));
  }, [paymentStatus, paidAmountInput, grandTotal]);

  const remainingDebt = useMemo(
    () => Number(Math.max(0, grandTotal - parsedPartialPaid).toFixed(2)),
    [grandTotal, parsedPartialPaid]
  );

  if (!isOpen) return null;

  const pushProductToLines = (prod: Product, qty = 1, customPrice?: number) => {
    const unitPrice = customPrice !== undefined ? customPrice : prod.price;
    if (isPriceBelowCost(unitPrice, prod.costPrice || 0)) {
      setErrorMsg(LOSS_SALE_ERROR_MSG);
      if (settings.enableSoundEffects) playSound('error');
      return;
    }
    setLines((prev) => {
      const idx = prev.findIndex(
        (l) => l.productId === prod.id && l.price === Number(unitPrice.toFixed(2))
      );
      if (idx !== -1) {
        return prev.map((l, i) =>
          i === idx ? { ...l, quantity: Number((l.quantity + qty).toFixed(3)) } : l
        );
      }
      return [
        ...prev,
        {
          id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productId: prod.id,
          name: prod.name,
          price: Number(unitPrice.toFixed(2)),
          costPrice: Number((prod.costPrice || 0).toFixed(2)),
          quantity: Number(qty.toFixed(3)),
          unitType: prod.unitType || 'piece'
        }
      ];
    });
    setItemSearch('');
    setSelectedProd(null);
    setItemPriceInput('');
    setItemQtyInput('1');
    setShowProdDropdown(false);
    setErrorMsg(null);
    if (settings.enableSoundEffects) playSound('beep');
    window.setTimeout(() => searchInputRef.current?.focus(), 10);
  };

  const handleAddLineClick = () => {
    setErrorMsg(null);
    const qty = parseMoroccanNumber(itemQtyInput);
    const validQty = Number.isFinite(qty) && qty > 0 ? qty : 1;
    const enteredPrice = parseMoroccanNumber(itemPriceInput);

    if (selectedProd) {
      const finalPrice =
        itemPriceInput.trim() && Number.isFinite(enteredPrice) && enteredPrice > 0
          ? enteredPrice
          : selectedProd.price;
      pushProductToLines(selectedProd, validQty, finalPrice);
      return;
    }

    const cleanName = itemSearch.trim();
    if (!cleanName) {
      setErrorMsg('أدخل اسم المنتوج أو اختره من القائمة');
      return;
    }

    if (isEmptyOrPlaceholderItemName(cleanName)) {
      setErrorMsg('لا يمكن إضافة اسم عام مثل "سلعة جديدة" — أدخل اسم السلعة الحقيقي');
      if (settings.enableSoundEffects) playSound('error');
      return;
    }

    const matched = products.find(
      (p) =>
        p.name.trim().toLowerCase() === cleanName.toLowerCase() ||
        (p.barcode && p.barcode.trim().toLowerCase() === cleanName.toLowerCase())
    );
    if (matched) {
      const finalPrice =
        itemPriceInput.trim() && Number.isFinite(enteredPrice) && enteredPrice > 0
          ? enteredPrice
          : matched.price;
      pushProductToLines(matched, validQty, finalPrice);
      return;
    }

    const personCheck = detectPersonNameInItem(cleanName, {
      partyName: customerName,
      knownCustomerNames,
      knownSupplierNames,
      catalogProductNames
    });
    if (personCheck.isPerson) {
      setErrorMsg(
        `تنبيه: ${personCheck.reason || 'حقل السلعة يحتوي على اسم شخص'} — لا يمكن إضافته كسلعة.`
      );
      if (settings.enableSoundEffects) playSound('error');
      return;
    }

    if (!itemPriceInput.trim() || !Number.isFinite(enteredPrice) || enteredPrice <= 0) {
      setErrorMsg('أدخل ثمن البيع الصحيح للسلعة');
      return;
    }

    setLines((prev) => [
      ...prev,
      {
        id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        price: Number(enteredPrice.toFixed(2)),
        costPrice: 0,
        quantity: Number(validQty.toFixed(3)),
        unitType: itemUnit
      }
    ]);
    setItemSearch('');
    setItemPriceInput('');
    setItemQtyInput('1');
    setShowProdDropdown(false);
    if (settings.enableSoundEffects) playSound('beep');
    window.setTimeout(() => searchInputRef.current?.focus(), 10);
  };

  const handleQuickCreateCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    const n = newCustName.trim();
    const p = newCustPhone.trim();
    if (!n || !p) return;
    const created = addCustomer({ name: n, phone: p });
    setCustomerName(created.name);
    setSelectedCustomerId(created.id);
    setSelectedCustomerPhone(created.phone);
    setShowQuickNewCust(false);
    setNewCustName('');
    setNewCustPhone('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (lines.length === 0) {
      setErrorMsg('أضف سلعة واحدة على الأقل قبل حفظ الفاتورة');
      if (settings.enableSoundEffects) playSound('error');
      return;
    }

    const cleanCust = customerName.trim();
    if ((paymentStatus === 'credit' || paymentStatus === 'partial') && !cleanCust) {
      setErrorMsg('أدخل اسم الزبون لتسجيل الفاتورة بالكريدي أو الدفع الجزئي');
      if (settings.enableSoundEffects) playSound('error');
      return;
    }

    // Strict validation: block empty/placeholder names and person/customer/supplier names in item lines
    for (const line of lines) {
      if (isEmptyOrPlaceholderItemName(line.name)) {
        setErrorMsg('يوجد سطر فارغ أو باسم "سلعة جديدة" — عدّله باسم السلعة الحقيقي أو احذفه قبل الحفظ.');
        if (settings.enableSoundEffects) playSound('error');
        return;
      }
      if (!line.productId) {
        const personCheck = detectPersonNameInItem(line.name, {
          partyName: cleanCust,
          knownCustomerNames,
          knownSupplierNames,
          catalogProductNames
        });
        if (personCheck.isPerson) {
          setErrorMsg(
            `لا يمكن حفظ الفاتورة: ${personCheck.reason || 'حقل السلعة يحتوي على اسم شخص'} — عدّل اسم السلعة قبل الحفظ.`
          );
          if (settings.enableSoundEffects) playSound('error');
          return;
        }
      }
    }

    if (paymentStatus === 'partial' && (parsedPartialPaid <= 0 || parsedPartialPaid >= grandTotal)) {
      if (parsedPartialPaid <= 0) {
        setErrorMsg('في الدفع الجزئي يجب إدخال المبلغ المدفوع أكبر من 0 (أو اختر كريدي)');
        return;
      }
    }

    // Auto-create non-existent catalog products with their exact clean names (never mixed with customer/supplier)
    const defaultCategory = categories.find((c) => c.id !== 'cat-all') || categories[0];
    const seenNewProductNames = new Set<string>();
    for (const line of lines) {
      const cleanItemName = line.name.trim();
      const normKey = cleanItemName.toLowerCase();
      if (seenNewProductNames.has(normKey)) continue;
      const exists = Boolean(line.productId) || Boolean(findMatchingCatalogProduct(cleanItemName, products));
      if (!exists && !isEmptyOrPlaceholderItemName(cleanItemName)) {
        seenNewProductNames.add(normKey);
        addProduct({
          name: cleanItemName,
          nameEn: cleanItemName,
          sku: `INV-${Date.now().toString().slice(-6)}-${Math.random().toString(36).slice(2, 4).toUpperCase()}`,
          barcode: '',
          categoryId: defaultCategory?.id || 'cat-1',
          price: Number(Math.max(0.01, line.price || 1).toFixed(2)),
          costPrice: Number((line.costPrice || 0).toFixed(2)),
          stock: Math.max(0, Number(line.quantity.toFixed(2))),
          lowStockThreshold: 5,
          unitType: line.unitType || 'piece'
        });
      }
    }

    const customDateIso = combineLocalDateAndTimeToIso(dateYmd, timeHm);
    const resolvedMethod: PaymentMethod =
      paymentStatus === 'credit'
        ? 'credit'
        : paymentStatus === 'partial'
        ? 'split'
        : paidMethod;

    const created = createManualInvoice({
      customerId: selectedCustomerId,
      customerName: cleanCust || undefined,
      customerPhone: selectedCustomerPhone,
      paymentMethod: resolvedMethod,
      paymentStatus,
      paidAmount: parsedPartialPaid,
      customDate: customDateIso,
      items: lines.map((it) => ({
        name: it.name.trim(),
        price: it.price,
        quantity: it.quantity,
        unitType: it.unitType
      })),
      taxRatePct,
      note: note.trim() || undefined
    });

    if (settings.enableSoundEffects) playSound('success');
    onCreated?.(created);
    onClose();
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[75] flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/80 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[94dvh] bg-slate-900 text-slate-100 rounded-2xl border border-slate-800 shadow-sm flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-800 bg-slate-900/95 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
              <Receipt className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-base text-white truncate">
                + فاتورة جديدة
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                تسجيل فاتورة كاش أو كريدي مع إمكانية تعديل التاريخ يدوياً
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setShowImportModal(true);
              }}
              className="min-h-[40px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5 transition-colors"
            >
              <ClipboardPaste className="w-4 h-4 shrink-0" />
              <span>نسخ / استيراد الفاتورة</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors shrink-0"
              aria-label="إغلاق"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs font-bold flex items-center gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Section 1: تعديل التاريخ + الزبون */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* تعديل التاريخ */}
            <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-slate-200 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-emerald-400" />
                  <span>تعديل التاريخ</span>
                </span>
                <button
                  type="button"
                  onClick={() => setUseCustomDate((v) => !v)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                    useCustomDate
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                      : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {useCustomDate ? 'مفعل · تاريخ مخصص' : 'تغيير التاريخ يدوياً'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-1">التاريخ</label>
                  <input
                    type="date"
                    value={dateYmd}
                    onChange={(e) => {
                      setDateYmd(e.target.value);
                      setUseCustomDate(true);
                    }}
                    className="w-full px-2.5 py-2 text-xs font-mono font-bold bg-slate-900 border border-slate-700 rounded-xl text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-1">الساعة</label>
                  <div className="relative">
                    <Clock className="w-3.5 h-3.5 text-slate-400 absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="time"
                      value={timeHm}
                      onChange={(e) => setTimeHm(e.target.value)}
                      className="w-full ps-8 pe-2.5 py-2 text-xs font-mono font-bold bg-slate-900 border border-slate-700 rounded-xl text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>
              </div>

              <div className="text-[11px] font-bold text-emerald-400 tabular-nums">
                ستُحفظ الفاتورة في يوم: {formatYMDWithArabicDay(dateYmd)}
              </div>
            </div>

            {/* الزبون */}
            <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2.5 relative">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-slate-200 flex items-center gap-1.5">
                  <User className="w-4 h-4 text-sky-400" />
                  <span>الزبون</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowQuickNewCust((v) => !v)}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sky-300 text-[11px] font-bold flex items-center gap-1"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>+ زبون جديد</span>
                </button>
              </div>

              <input
                type="text"
                value={customerName}
                onFocus={() => setShowCustList(true)}
                onBlur={() => setTimeout(() => setShowCustList(false), 180)}
                onChange={(e) => {
                  setCustomerName(e.target.value);
                  setSelectedCustomerId(undefined);
                  setSelectedCustomerPhone(undefined);
                  setShowCustList(true);
                }}
                placeholder="اكتب اسم الزبون أو اختر من القائمة (مطلوب للكريدي)..."
                className="w-full px-3 py-2 text-xs font-semibold bg-slate-900 border border-slate-700 rounded-xl text-white placeholder:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
              />

              {showCustList && filteredCustomers.length > 0 && (
                <div className="absolute z-30 start-3.5 end-3.5 top-[92px] max-h-44 overflow-y-auto rounded-xl bg-slate-900 border border-slate-700 shadow-sm divide-y divide-slate-800">
                  {filteredCustomers.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setCustomerName(c.name);
                        setSelectedCustomerId(c.id);
                        setSelectedCustomerPhone(c.phone);
                        setShowCustList(false);
                      }}
                      className="w-full px-3 py-2 text-start hover:bg-slate-800 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-bold text-white">{c.name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{c.phone}</div>
                      </div>
                      {c.balance > 0 && (
                        <span className="text-[10px] font-bold text-rose-400 tabular-nums">
                          عليه {c.balance.toFixed(2)} {currencySymbol}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}

              {showQuickNewCust && (
                <div className="p-2.5 rounded-xl bg-slate-900 border border-sky-500/40 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={newCustName}
                      onChange={(e) => setNewCustName(e.target.value)}
                      placeholder="اسم الزبون"
                      className="px-2.5 py-1.5 text-xs bg-slate-950 border border-slate-700 rounded-lg text-white"
                    />
                    <input
                      type="tel"
                      dir="ltr"
                      value={newCustPhone}
                      onChange={(e) => setNewCustPhone(e.target.value)}
                      placeholder="06xxxxxxxx"
                      className="px-2.5 py-1.5 text-xs font-mono bg-slate-950 border border-slate-700 rounded-lg text-white"
                    />
                  </div>
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowQuickNewCust(false)}
                      className="px-2.5 py-1 rounded-lg text-[11px] text-slate-400 hover:bg-slate-800"
                    >
                      إلغاء
                    </button>
                    <button
                      type="button"
                      onClick={handleQuickCreateCustomer}
                      className="px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold"
                    >
                      حفظ الزبون
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Section 2: حالة الدفع (مدفوعة / كريدي / دفع جزئي) */}
          <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black text-slate-200">حالة الدفع</span>
              {paymentStatus === 'paid' && (
                <div className="flex items-center gap-1.5">
                  {[
                    { id: 'cash' as const, label: 'كاش' },
                    { id: 'card' as const, label: 'بطاقة بنكية' },
                    { id: 'apple_pay' as const, label: 'تحويل بنكي' }
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaidMethod(m.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                        paidMethod === m.id
                          ? 'bg-emerald-600 border-emerald-500 text-white'
                          : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setPaymentStatus('paid')}
                className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 transition-all ${
                  paymentStatus === 'paid'
                    ? 'bg-emerald-600 border-emerald-500 text-white shadow-sm'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>مدفوعة</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentStatus('credit')}
                className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 transition-all ${
                  paymentStatus === 'credit'
                    ? 'bg-rose-600 border-rose-500 text-white shadow-sm'
                    : 'bg-slate-900 border-rose-900/60 text-rose-400 hover:bg-rose-950/40'
                }`}
              >
                <CreditCard className="w-4 h-4 shrink-0" />
                <span>كريدي</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPaymentStatus('partial');
                  if (!paidAmountInput && grandTotal > 0) {
                    setPaidAmountInput(String(Math.round(grandTotal / 2)));
                  }
                }}
                className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 transition-all ${
                  paymentStatus === 'partial'
                    ? 'bg-amber-600 border-amber-500 text-white shadow-sm'
                    : 'bg-slate-900 border-amber-900/50 text-amber-300 hover:bg-amber-950/30'
                }`}
              >
                <PieChart className="w-4 h-4 shrink-0" />
                <span>دفع جزئي</span>
              </button>
            </div>

            {paymentStatus === 'partial' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-800">
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    المبلغ المدفوع الآن ({currencySymbol})
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={paidAmountInput}
                    onChange={(e) => setPaidAmountInput(sanitizeDecimalInput(e.target.value))}
                    placeholder="0.00"
                    className="w-full px-3 py-2 text-xs font-mono font-black bg-slate-900 border border-amber-500/50 rounded-xl text-white"
                  />
                </div>
                <div className="flex flex-col justify-center p-2.5 rounded-xl bg-rose-950/40 border border-rose-500/30">
                  <span className="text-[10px] font-bold text-rose-300">الباقي المسجل في الكريدي</span>
                  <span className="text-sm font-black font-mono text-rose-400 tabular-nums">
                    {remainingDebt.toFixed(2)} {currencySymbol}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Section 3: إضافة السلع */}
          <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
            <div className="text-xs font-black text-slate-200 flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-emerald-400" />
              <span>إضافة السلع للفاتورة</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
              <div className="sm:col-span-5 relative">
                <label className="block text-[10px] font-bold text-slate-400 mb-1">السلعة (من القائمة أو اسم حر)</label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    inputMode="search"
                    dir="auto"
                    data-barcode-allow-input="true"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    value={itemSearch}
                    onFocus={() => setShowProdDropdown(true)}
                    onBlur={() => setTimeout(() => setShowProdDropdown(false), 180)}
                    onChange={(e) => {
                      setItemSearch(e.target.value);
                      setSelectedProd(null);
                      setShowProdDropdown(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddLineClick();
                      }
                    }}
                    placeholder="ابحث أو اكتب اسم المنتوج..."
                    className="w-full ps-8 pe-3 py-2 text-xs bg-slate-900 border border-slate-700 rounded-xl text-white placeholder:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                {showProdDropdown && filteredProducts.length > 0 && (
                  <div className="absolute z-30 mt-1 w-full max-h-52 overflow-y-auto bg-slate-900 border border-slate-700 rounded-xl shadow-sm divide-y divide-slate-800">
                    {filteredProducts.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          pushProductToLines(p, 1);
                        }}
                        className="w-full px-3 py-2 text-start hover:bg-slate-800 flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-bold text-white truncate">{p.name}</span>
                        <span className="font-mono text-[11px] text-emerald-400 shrink-0 tabular-nums">
                          {p.price.toFixed(2)} {currencySymbol}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold text-slate-400 mb-1">الكمية</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={itemQtyInput}
                  onChange={(e) => setItemQtyInput(sanitizeDecimalInput(e.target.value))}
                  className="w-full px-2.5 py-2 text-xs font-mono font-bold bg-slate-900 border border-slate-700 rounded-xl text-white"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[10px] font-bold text-slate-400 mb-1">الثمن ({currencySymbol})</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={itemPriceInput}
                  onChange={(e) => setItemPriceInput(sanitizeDecimalInput(e.target.value))}
                  placeholder="0.00"
                  className="w-full px-2.5 py-2 text-xs font-mono font-black bg-slate-900 border border-slate-700 rounded-xl text-white"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={handleAddLineClick}
                  className="w-full min-h-[36px] py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center justify-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة</span>
                </button>
              </div>
            </div>

            {/* Lines List */}
            {lines.length === 0 ? (
              <div className="py-6 text-center rounded-xl border border-dashed border-slate-800 text-xs text-slate-500">
                اختر منتوجاً من البحث أو أضف سلعة حرة بالأعلى
              </div>
            ) : (
              <div className="space-y-2">
                {lines.map((line) => (
                  <div
                    key={line.id}
                    className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                        <span className="truncate">{line.name}</span>
                        {line.unitLabel && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-bold text-slate-300 shrink-0">
                            {line.unitLabel}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                        {line.price.toFixed(2)} {currencySymbol} × {line.quantity}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="flex items-center rounded-lg bg-slate-950 border border-slate-800">
                        <button
                          type="button"
                          onClick={() =>
                            setLines((prev) =>
                              prev
                                .map((l) =>
                                  l.id === line.id
                                    ? { ...l, quantity: Number((l.quantity - 1).toFixed(3)) }
                                    : l
                                )
                                .filter((l) => l.quantity > 0)
                            )
                          }
                          className="p-1.5 text-slate-300 hover:text-white"
                          aria-label="نقص الكمية"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2 text-xs font-mono font-bold text-white tabular-nums">
                          {line.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setLines((prev) =>
                              prev.map((l) =>
                                l.id === line.id
                                  ? { ...l, quantity: Number((l.quantity + 1).toFixed(3)) }
                                  : l
                              )
                            )
                          }
                          className="p-1.5 text-slate-300 hover:text-white"
                          aria-label="زيادة الكمية"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <span className="min-w-[80px] text-end text-xs font-mono font-black text-emerald-400 tabular-nums">
                        {(line.price * line.quantity).toFixed(2)} {currencySymbol}
                      </span>

                      <button
                        type="button"
                        onClick={() => setLines((prev) => prev.filter((l) => l.id !== line.id))}
                        className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-950/60"
                        aria-label="حذف"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section 4: Note, TVA & Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 items-center">
            <div className="sm:col-span-6">
              <label className="block text-[10px] font-bold text-slate-400 mb-1">
                ملاحظة (اختياري)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="مثال: طلب عبر الواتساب يوم الإثنين..."
                className="w-full px-3 py-2 text-xs bg-slate-900 border border-slate-700 rounded-xl text-white placeholder:text-slate-500"
              />
            </div>

            <div className="sm:col-span-3 flex items-center gap-2 pt-3 sm:pt-0">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useTax}
                  onChange={(e) => setUseTax(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-900 text-emerald-500"
                />
                <span>ضريبة TVA</span>
              </label>
              {useTax && (
                <input
                  type="text"
                  inputMode="decimal"
                  value={taxRateInput}
                  onChange={(e) => setTaxRateInput(sanitizeDecimalInput(e.target.value))}
                  className="w-14 px-2 py-1 text-xs font-mono font-bold bg-slate-900 border border-slate-700 rounded-lg text-white text-center"
                />
              )}
            </div>

            <div className="sm:col-span-3 text-end">
              <div className="text-[10px] font-bold text-slate-400">المجموع النهائي</div>
              <div className="text-lg font-black font-mono text-emerald-400 tabular-nums">
                {grandTotal.toFixed(2)} {currencySymbol}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-800 bg-slate-900/95 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-700 text-xs font-bold text-slate-300 hover:bg-slate-800"
          >
            إلغاء
          </button>
          <button
            type="submit"
            disabled={lines.length === 0}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs sm:text-sm font-black flex items-center gap-2 shadow-xs"
          >
            <Banknote className="w-4 h-4" />
            <span>حفظ الفاتورة</span>
            <Check className="w-4 h-4" />
          </button>
        </div>
      </form>

      <InvoiceImportModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        products={products}
        customers={customers}
        knownSupplierNames={knownSupplierNames}
        currencySymbol={currencySymbol}
        enableSoundEffects={settings.enableSoundEffects}
        onConfirmImport={(payload) => {
          if (payload.partyName) {
            const matchedCust = customers.find(
              (c) => c.name.trim().toLowerCase() === payload.partyName.trim().toLowerCase()
            );
            setCustomerName(matchedCust ? matchedCust.name : payload.partyName);
            setSelectedCustomerId(matchedCust?.id);
            setSelectedCustomerPhone(payload.partyPhone || matchedCust?.phone);
          } else if (payload.partyPhone) {
            setSelectedCustomerPhone(payload.partyPhone);
          }
          if (payload.invoiceDate && /^\d{4}-\d{2}-\d{2}$/.test(payload.invoiceDate)) {
            setDateYmd(payload.invoiceDate);
            setUseCustomDate(true);
          }
          setLines(
            payload.items.map((it) => {
              const matched = findMatchingCatalogProduct(it.name, products);
              return {
                id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                productId: matched?.id,
                name: matched ? matched.name : it.name,
                price: Number(it.unitPrice.toFixed(2)),
                costPrice: matched ? Number((matched.costPrice || 0).toFixed(2)) : 0,
                quantity: Number(it.quantity.toFixed(3)),
                unitType: it.unitType,
                unitLabel: it.unitLabel
              };
            })
          );
          setErrorMsg(null);
          if (settings.enableSoundEffects) playSound('success');
        }}
      />
    </div>
  );
};
