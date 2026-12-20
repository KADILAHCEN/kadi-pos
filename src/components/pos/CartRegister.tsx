import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  usePosCart,
  usePosCatalog,
  usePosSales,
  usePosUi
} from '../../context/PosContext';
import { getT } from '../../utils/translations';
import { CartItem, Order } from '../../types';
import { PriceOverrideModal } from './PriceOverrideModal';
import {
  User,
  Plus,
  Trash2,
  Percent,
  FileText,
  PauseCircle,
  ShoppingBag,
  TrendingUp,
  Tag,
  ChevronDown,
  X,
  CreditCard,
  Sliders,
  Monitor,
  Banknote,
  BookOpen,
  Receipt,
  MessageCircle,
  AlertTriangle,
  Search,
  PackagePlus,
  RotateCcw,
  Clock
} from 'lucide-react';
import { playSound } from '../../utils/audio';
import { computeCustomerVisitInsight } from '../../utils/customerInsights';
import { parseMoroccanNumber, sanitizeDecimalInput } from '../../utils/priceAlerts';
import { getOpenInvoiceAlertState } from '../../utils/openInvoiceTimer';
import { getLocalTodayYMD } from '../../utils/expenses';
import {
  calculateSalesReport,
  extractInvoiceLocalDateYMD
} from '../../utils/posLedgerMath';

interface CartRegisterProps {
  onOpenCheckout: () => void;
  onOpenHeldTickets: () => void;
  onOpenAllInvoices?: () => void;
  showHeaderTitle?: boolean;
  onQuickCheckoutSuccess?: (order: Order) => void;
}

export const CartRegister = React.memo<CartRegisterProps>(({
  onOpenCheckout,
  onOpenHeldTickets,
  onOpenAllInvoices,
  showHeaderTitle = true,
  onQuickCheckoutSuccess
}) => {
  const { setCurrentTab, settings, currencySymbol, language } = usePosUi();
  const { products, categories, addProduct } = usePosCatalog();
  const {
    cart,
    addToCart,
    addCustomItemToCart,
    updateCartItemQuantity,
    setCartItemQuantity,
    removeCartItem,
    clearCart,
    overrideCartItemPrice,
    cartSubtotal,
    cartDiscountTotal,
    cartTaxTotal,
    cartGrandTotal,
    cartCostTotal,
    cartProfitTotal,
    cartProfitMarginPercent,
    selectedCustomer,
    setSelectedCustomer,
    orderDiscount,
    setOrderDiscount
  } = usePosCart();
  const {
    orders,
    completeCheckout,
    customers,
    addCustomer,
    holdCurrentTicket,
    heldTickets
  } = usePosSales();

  const t = getT(language);
  const isAr = language === 'ar';
  const isFr = language === 'fr';

  // Price override modal & long-press states
  const [priceOverrideItem, setPriceOverrideItem] = useState<CartItem | null>(null);
  const [showPriceOverrideModal, setShowPriceOverrideModal] = useState(false);
  const [pressingItemId, setPressingItemId] = useState<string | null>(null);
  const longPressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [stockLimitNotice, setStockLimitNotice] = useState<string | null>(null);
  const stockNoticeTimerRef = useRef<number | null>(null);

  const handleStartLongPress = (item: CartItem) => {
    setPressingItemId(item.id);
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = setTimeout(() => {
      setPressingItemId(null);
      setPriceOverrideItem(item);
      setShowPriceOverrideModal(true);
      if (settings.enableSoundEffects) playSound('click');
    }, 550);
  };

  const handleCancelLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    setPressingItemId(null);
  };

  const handleConfirmPriceOverride = (cartItemId: string, newPrice: number, reason: string) => {
    overrideCartItemPrice(cartItemId, newPrice, reason);
  };

  const handleResetPriceOverride = (cartItemId: string) => {
    const item = cart.find((ci) => ci.id === cartItemId);
    if (item && item.originalPrice !== undefined) {
      overrideCartItemPrice(cartItemId, item.originalPrice, 'استعادة السعر الأصلي');
    }
  };

  // Customer selection modal / quick add
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [custDropdownSearch, setCustDropdownSearch] = useState('');
  const [showAddCustomerModal, setShowAddCustomerModal] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');

  // Discount modal
  const [showDiscountModal, setShowDiscountModal] = useState(false);
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>('percent');
  const [discountVal, setDiscountVal] = useState<string>('10');

  // Held ticket title input
  const [holdTitle, setHoldTitle] = useState('');
  const [showHoldModal, setShowHoldModal] = useState(false);

  // Quick Credit Checkout modal & Today's sales summary drawer
  const [showQuickCreditModal, setShowQuickCreditModal] = useState(false);
  const [quickCreditCustName, setQuickCreditCustName] = useState('');
  const [quickCreditCustPhone, setQuickCreditCustPhone] = useState('');
  const [quickCreditSearch, setQuickCreditSearch] = useState('');
  const [pendingQuickCredit, setPendingQuickCredit] = useState(false);
  const [showTodaySalesList, setShowTodaySalesList] = useState(false);

  // Inline cart item quantity editor state
  const [editingQtyId, setEditingQtyId] = useState<string | null>(null);
  const [editingQtyDraft, setEditingQtyDraft] = useState<string>('');

  // Quick unlisted item ("سلعة وخا مكيناش في التطبيق بالثمن") + register-or-pass popup state
  type QuickUnit = 'piece' | 'kg' | 'liter';
  const [customItemName, setCustomItemName] = useState('');
  const [customItemPrice, setCustomItemPrice] = useState('');
  const [customItemQty, setCustomItemQty] = useState('1');
  const [customItemUnit, setCustomItemUnit] = useState<QuickUnit>('piece');
  const [customItemError, setCustomItemError] = useState<string | null>(null);
  const customItemNameRef = useRef<HTMLInputElement | null>(null);
  const [showRegisterQuickModal, setShowRegisterQuickModal] = useState(false);
  const [pendingQuickItem, setPendingQuickItem] = useState<{
    name: string;
    price: number;
    qty: number;
    unitType: QuickUnit;
  } | null>(null);
  const [quickCostInput, setQuickCostInput] = useState('');
  const [quickStockInput, setQuickStockInput] = useState('');
  const [quickStockUnit, setQuickStockUnit] = useState<QuickUnit>('piece');
  const [quickModalError, setQuickModalError] = useState<string | null>(null);

  // Subtle open-invoice >10 minutes timer alert state
  const [openTimerTick, setOpenTimerTick] = useState(() => Date.now());
  const [dismissedOverdueAt, setDismissedOverdueAt] = useState<number | null>(null);

  useEffect(() => {
    setOpenTimerTick(Date.now());
    if (cart.length === 0) {
      setDismissedOverdueAt(null);
      return;
    }
    const id = window.setInterval(() => {
      setOpenTimerTick(Date.now());
    }, 15_000);
    return () => window.clearInterval(id);
  }, [cart.length]);

  const openInvoiceAlert = useMemo(
    () => getOpenInvoiceAlertState(cart.length > 0, openTimerTick),
    [cart.length, openTimerTick]
  );

  const showOpenInvoiceWarning =
    openInvoiceAlert.isOverdue &&
    openInvoiceAlert.startedAt !== null &&
    dismissedOverdueAt !== openInvoiceAlert.startedAt;

  const getQuickUnitLabel = (u: QuickUnit) =>
    u === 'kg' ? (isAr ? 'كغ' : 'kg') : u === 'liter' ? (isAr ? 'لتر' : 'L') : isAr ? 'حبة' : 'pcs';

  const resetQuickItemInputs = () => {
    setCustomItemName('');
    setCustomItemPrice('');
    setCustomItemQty('1');
    setCustomItemUnit('piece');
    setCustomItemError(null);
    window.setTimeout(() => customItemNameRef.current?.focus(), 20);
  };

  const handleAddUnlistedItem = (e?: React.FormEvent) => {
    e?.preventDefault();
    setCustomItemError(null);
    const cleanName = customItemName.trim();
    const parsedPrice = parseMoroccanNumber(customItemPrice);
    const parsedQty = parseMoroccanNumber(customItemQty);
    const qty = parsedQty !== null && parsedQty > 0 ? parsedQty : 1;

    if (!cleanName) {
      if (settings.enableSoundEffects) playSound('error');
      setCustomItemError(isAr ? 'كتب اسم السلعة أولا' : 'Enter item name');
      customItemNameRef.current?.focus();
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
      addToCart(existingProduct, undefined, undefined, qty);
      resetQuickItemInputs();
      return;
    }

    if (parsedPrice === null || parsedPrice <= 0) {
      if (settings.enableSoundEffects) playSound('error');
      setCustomItemError(isAr ? 'كتب ثمن البيع صحيح (مثلا: 7)' : 'Enter valid selling price');
      return;
    }

    setPendingQuickItem({
      name: cleanName,
      price: Number(parsedPrice.toFixed(2)),
      qty,
      unitType: customItemUnit
    });
    setQuickCostInput('');
    setQuickStockInput('');
    setQuickStockUnit(customItemUnit);
    setQuickModalError(null);
    setShowRegisterQuickModal(true);
  };

  const handleSaveAndPassQuickItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingQuickItem) return;

    const costTrimmed = quickCostInput.trim();
    const parsedCost = parseMoroccanNumber(quickCostInput);
    if (costTrimmed && (parsedCost === null || parsedCost < 0)) {
      setQuickModalError(isAr ? 'أدخل ثمن شراء صحيح' : 'Enter a valid purchase price');
      return;
    }

    const stockTrimmed = quickStockInput.trim();
    const parsedStock = parseMoroccanNumber(quickStockInput);
    if (stockTrimmed && (parsedStock === null || parsedStock < 0)) {
      setQuickModalError(isAr ? 'أدخل كمية مخزون صحيحة' : 'Enter a valid stock quantity');
      return;
    }

    const finalCost = parsedCost !== null && parsedCost >= 0 ? Number(parsedCost.toFixed(2)) : 0;
    const finalStock =
      stockTrimmed && parsedStock !== null && parsedStock >= 0
        ? Number(parsedStock.toFixed(2))
        : Math.max(1, Math.ceil(pendingQuickItem.qty));
    const defaultCategory = categories.find((c) => c.id !== 'cat-all') || categories[0];

    const res = addProduct({
      name: pendingQuickItem.name,
      nameEn: pendingQuickItem.name,
      sku: `SKU-${Date.now().toString().slice(-6)}`,
      barcode: '',
      categoryId: defaultCategory?.id || 'cat-1',
      price: pendingQuickItem.price,
      costPrice: finalCost,
      stock: finalStock,
      lowStockThreshold: 5,
      unitType: quickStockUnit
    });

    if (!res.success || !res.product) {
      setQuickModalError(res.message || (isAr ? 'تعذر تسجيل السلعة' : 'Could not register product'));
      return;
    }

    addToCart(res.product, undefined, undefined, pendingQuickItem.qty);
    setShowRegisterQuickModal(false);
    setPendingQuickItem(null);
    resetQuickItemInputs();
  };

  const handlePassWithoutRegisterQuickItem = () => {
    if (!pendingQuickItem) return;
    addCustomItemToCart(
      pendingQuickItem.name,
      pendingQuickItem.price,
      pendingQuickItem.qty,
      pendingQuickItem.unitType
    );
    setShowRegisterQuickModal(false);
    setPendingQuickItem(null);
    resetQuickItemInputs();
  };

  const todaySalesSummary = useMemo(() => {
    const todayYmd = getLocalTodayYMD();
    const todayOrders = orders.filter(
      (o) => o.status !== 'refunded' && extractInvoiceLocalDateYMD(o.date) === todayYmd
    );
    const salesReport = calculateSalesReport(todayOrders, products);
    return {
      total: salesReport.totalAmount,
      count: salesReport.totalInvoices,
      recentOrders: todayOrders.slice(0, 5)
    };
  }, [orders, products]);

  const selectedCustomerInsight = useMemo(
    () => computeCustomerVisitInsight(selectedCustomer, orders, settings.storeName),
    [selectedCustomer, orders, settings.storeName]
  );

  const lastCustomerOrder = useMemo(() => {
    if (!selectedCustomer) return null;
    const custNameLower = selectedCustomer.name.trim().toLowerCase();
    for (let i = orders.length - 1; i >= 0; i--) {
      const ord = orders[i];
      if (ord.status === 'refunded' || !ord.items || ord.items.length === 0) continue;
      if (
        ord.customerId === selectedCustomer.id ||
        (ord.customerName && ord.customerName.trim().toLowerCase() === custNameLower)
      ) {
        return ord;
      }
    }
    return null;
  }, [selectedCustomer, orders]);

  const handleRepeatLastOrder = () => {
    if (!lastCustomerOrder) return;
    let addedCount = 0;
    for (const item of lastCustomerOrder.items) {
      const qty = Math.max(0.01, Number(item.quantity) || 1);
      const catalogProduct = products.find((p) => p.id === item.productId);
      if (catalogProduct) {
        if (catalogProduct.stock > 0) {
          const matchedVariant = item.variantName
            ? catalogProduct.variants?.find((v) => v.name === item.variantName)
            : undefined;
          addToCart(
            catalogProduct,
            matchedVariant?.id,
            undefined,
            Math.min(qty, catalogProduct.stock)
          );
          addedCount++;
        }
      } else {
        addCustomItemToCart(
          item.productName,
          item.price,
          qty,
          item.unitType === 'kg' || item.unitType === 'liter' || item.unitType === 'gram' || item.unitType === 'box'
            ? item.unitType
            : 'piece'
        );
        addedCount++;
      }
    }
    if (addedCount > 0 && settings.enableSoundEffects !== false) {
      playSound('beep');
    }
  };

  const filteredDropdownCustomers = useMemo(() => {
    const q = custDropdownSearch.trim().toLowerCase();
    if (!q) return customers.slice(0, 25);
    return customers
      .filter((c) => c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q))
      .slice(0, 25);
  }, [customers, custDropdownSearch]);

  useEffect(() => {
    if (!pendingQuickCredit || !selectedCustomer || cart.length === 0) return;
    setPendingQuickCredit(false);
    const order = completeCheckout('credit', undefined, 0);
    if (order) {
      if (settings.enableSoundEffects !== false) playSound('success');
      onQuickCheckoutSuccess?.(order);
    }
  }, [pendingQuickCredit, selectedCustomer, cart.length, completeCheckout, onQuickCheckoutSuccess, settings.enableSoundEffects]);

  const handleInstantCashCheckout = () => {
    if (cart.length === 0) return;
    const order = completeCheckout('cash', undefined, cartGrandTotal);
    if (order) {
      if (settings.enableSoundEffects !== false) playSound('success');
      onQuickCheckoutSuccess?.(order);
    }
  };

  const handleInstantCreditCheckout = () => {
    if (cart.length === 0) return;
    if (selectedCustomer) {
      const order = completeCheckout('credit', undefined, 0);
      if (order) {
        if (settings.enableSoundEffects !== false) playSound('success');
        onQuickCheckoutSuccess?.(order);
      }
      return;
    }
    setQuickCreditCustName('');
    setQuickCreditCustPhone('');
    setQuickCreditSearch('');
    setShowQuickCreditModal(true);
  };

  const handleConfirmQuickCreditNewCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    const name = quickCreditCustName.trim();
    if (!name) return;
    const phone = quickCreditCustPhone.trim() || '-';
    addCustomer({ name, phone });
    setShowQuickCreditModal(false);
    setPendingQuickCredit(true);
  };

  const handleApplyOrderDiscount = () => {
    const val = parseFloat(discountVal) || 0;
    if (val > 0) {
      setOrderDiscount({ type: discountType, value: val });
    } else {
      setOrderDiscount(null);
    }
    setShowDiscountModal(false);
  };

  const handleQuickAddCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustName.trim() || !newCustPhone.trim()) return;

    const created = addCustomer({
      name: newCustName.trim(),
      phone: newCustPhone.trim()
    });
    setSelectedCustomer(created);
    setNewCustName('');
    setNewCustPhone('');
    setCustDropdownSearch('');
    setShowAddCustomerModal(false);
    setShowCustomerDropdown(false);
  };

  const handleConfirmHold = () => {
    holdCurrentTicket(holdTitle.trim());
    setHoldTitle('');
    setShowHoldModal(false);
  };

  const commitInlineQuantity = (item: CartItem) => {
    const raw = parseFloat(editingQtyDraft.replace(',', '.'));
    setEditingQtyId(null);
    if (!Number.isFinite(raw) || raw <= 0) {
      return;
    }
    const cleanQty = Number(raw.toFixed(2));
    const targetProd = products.find((p) => p.id === item.productId);
    if (targetProd) {
      const otherCartQty = cart
        .filter((ci) => ci.productId === item.productId && ci.id !== item.id)
        .reduce((sum, ci) => sum + ci.quantity, 0);
      const maxAllowed = Math.max(0, Number((targetProd.stock - otherCartQty).toFixed(2)));
      if (cleanQty > maxAllowed) {
        playSound('error');
        setStockLimitNotice(
          isAr
            ? `نفذ - المتوفر من ${item.productName} هو ${maxAllowed}`
            : isFr
            ? `Stock max pour ${item.productNameEn || item.productName}: ${maxAllowed}`
            : `Max available for ${item.productNameEn || item.productName}: ${maxAllowed}`
        );
        if (stockNoticeTimerRef.current) window.clearTimeout(stockNoticeTimerRef.current);
        stockNoticeTimerRef.current = window.setTimeout(() => setStockLimitNotice(null), 2600);
        if (maxAllowed > 0) {
          setCartItemQuantity(item.id, maxAllowed);
        }
        return;
      }
    }
    setCartItemQuantity(item.id, cleanQty);
  };

  // F8 = 1-tap Quick Cash, F9 = Detailed Checkout when cart has items
  useEffect(() => {
    const handleCheckoutShortcuts = (e: KeyboardEvent) => {
      if (cart.length === 0) return;
      if (
        showAddCustomerModal ||
        showDiscountModal ||
        showHoldModal ||
        showQuickCreditModal ||
        showPriceOverrideModal ||
        showRegisterQuickModal
      ) {
        return;
      }
      if (e.key === 'F8') {
        e.preventDefault();
        handleInstantCashCheckout();
      } else if (e.key === 'F9') {
        e.preventDefault();
        onOpenCheckout();
      }
    };
    window.addEventListener('keydown', handleCheckoutShortcuts);
    return () => window.removeEventListener('keydown', handleCheckoutShortcuts);
  });

  return (
    <div className="w-full lg:w-96 xl:w-[420px] flex flex-col h-full min-h-0 overflow-hidden bg-white dark:bg-slate-900 border-l rtl:border-l-0 rtl:border-r border-slate-200 dark:border-slate-800 shrink-0">
      {/* Ticket Header & Customer Selection */}
      <div className="p-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 shrink-0 relative z-30 space-y-2">
        {showHeaderTitle && (
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200/70 dark:border-slate-700/70">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-black text-xs sm:text-sm text-slate-900 dark:text-white whitespace-nowrap">
                {isAr ? 'الفاتورة الحالية' : isFr ? 'Facture en cours' : 'Current Order'}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (onOpenAllInvoices) {
                    onOpenAllInvoices();
                  } else {
                    window.dispatchEvent(new CustomEvent('kadi:open-all-invoices'));
                  }
                }}
                className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black flex items-center gap-1 shadow-2xs transition-colors shrink-0"
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>فواتير</span>
                {orders.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-[10px] font-mono tabular-nums">
                    {orders.length}
                  </span>
                )}
              </button>
            </div>
            <span className="text-[11px] font-mono font-bold text-slate-400 tabular-nums shrink-0">
              {cart.reduce((s, i) => s + i.quantity, 0)} {isAr ? 'سلع' : 'items'}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          {/* Customer button */}
          <div className="relative flex-1">
            <button
              onClick={() => setShowCustomerDropdown(!showCustomerDropdown)}
              className="w-full flex items-center justify-between px-3 py-1.5 text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl hover:border-emerald-500 text-slate-800 dark:text-slate-200 transition-colors shadow-2xs"
            >
              <div className="flex items-center gap-2 truncate">
                <User className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="truncate">
                  {selectedCustomer ? `${selectedCustomer.name} (${selectedCustomer.points} pts)` : t.guest_customer}
                </span>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>

            {/* Customer Dropdown */}
            {showCustomerDropdown && (
              <div className="absolute top-full left-0 right-0 z-40 mt-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl overflow-hidden max-h-72 overflow-y-auto">
                <div className="p-2 border-b border-slate-100 dark:border-slate-700 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-500">{t.select_customer}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const q = custDropdownSearch.trim();
                        const looksLikePhone = /^[\d+\s\-().]{4,}$/.test(q);
                        setNewCustName(looksLikePhone ? '' : q);
                        setNewCustPhone(looksLikePhone ? q : '');
                        setShowAddCustomerModal(true);
                        setShowCustomerDropdown(false);
                      }}
                      className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{isAr ? '+ زبون جديد' : isFr ? '+ Nouveau' : '+ New'}</span>
                    </button>
                  </div>
                  <div className="relative">
                    <Search className="w-3 h-3 text-slate-400 absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      inputMode="search"
                      dir="auto"
                      data-barcode-allow-input="true"
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      value={custDropdownSearch}
                      onChange={(e) => setCustDropdownSearch(e.target.value)}
                      placeholder={isAr ? 'بحث بالاسم أو رقم الهاتف...' : 'Search name or phone...'}
                      className="w-full ps-7 pe-2 py-1 text-[11px] bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
                {custDropdownSearch.trim().length > 0 && filteredDropdownCustomers.length === 0 && (
                  <div className="p-2.5 bg-amber-50/70 dark:bg-amber-950/30 border-b border-amber-200 dark:border-amber-800 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 truncate">
                      {isAr ? 'لم يتم العثور عليه' : 'Customer not found'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const q = custDropdownSearch.trim();
                        const looksLikePhone = /^[\d+\s\-().]{4,}$/.test(q);
                        setNewCustName(looksLikePhone ? '' : q);
                        setNewCustPhone(looksLikePhone ? q : '');
                        setShowAddCustomerModal(true);
                        setShowCustomerDropdown(false);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black flex items-center gap-1 shrink-0"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{isAr ? 'إضافة زبون جديد' : 'Add Customer'}</span>
                    </button>
                  </div>
                )}
                <button
                  onClick={() => {
                    setSelectedCustomer(null);
                    setShowCustomerDropdown(false);
                  }}
                  className="w-full px-3 py-2 text-xs text-left rtl:text-right hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 font-medium"
                >
                  {t.guest_customer}
                </button>
                {filteredDropdownCustomers.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => {
                      setSelectedCustomer(c);
                      setCustDropdownSearch('');
                      setShowCustomerDropdown(false);
                    }}
                    className="w-full px-3 py-2 text-xs text-left rtl:text-right hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-between border-t border-slate-100 dark:border-slate-700/60"
                  >
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">{c.name}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{c.phone}</div>
                    </div>
                    <div className="text-right rtl:text-left">
                      <span className="px-1.5 py-0.5 text-[9px] font-bold rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                        {c.tier} · {c.points} pts
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Customer Display dual-screen trigger */}
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('kadi:open-customer-display'))}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 rounded-xl hover:bg-sky-100 dark:hover:bg-sky-900/60 text-sky-700 dark:text-sky-300 transition-colors shadow-2xs"
            title={isAr ? 'فتح شاشة عرض العميل (شاشة ثانية)' : 'Open Customer Display'}
          >
            <Monitor className="w-3.5 h-3.5" />
          </button>

          {/* Held tickets toggle button */}
          <button
            onClick={onOpenHeldTickets}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl hover:border-amber-500 text-slate-700 dark:text-slate-300 transition-colors shadow-2xs"
            title={t.hold_ticket}
          >
            <PauseCircle className="w-3.5 h-3.5 text-amber-500" />
            <span className="text-[11px] font-bold">{heldTickets.length}</span>
          </button>

          {/* Clear cart */}
          {cart.length > 0 && (
            <button
              onClick={() => clearCart(true)}
              className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition-colors"
              title={t.clear_cart}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Body: Today KPI, Custom Quick Item, Cart Items, Totals, Discount & Hold */}
      <div className="flex-1 min-h-0 overflow-y-auto bg-slate-50/40 dark:bg-slate-950/30">
        <div className="px-2.5 pt-2 pb-1.5 border-b border-slate-200/70 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40">
          {/* Subtle Visual Alert: Open Invoice > 10 minutes without checkout */}
          {showOpenInvoiceWarning && (
            <div
              role="status"
              aria-live="polite"
              className="mb-2 px-2.5 py-2 rounded-xl border border-amber-200/90 dark:border-amber-800/70 bg-amber-50/85 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2 text-[11px] animate-in fade-in duration-200"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="font-bold leading-snug truncate">
                  {isAr
                    ? `فاتورة مفتوحة منذ ${openInvoiceAlert.elapsedMinutes} دقيقة — لا تنسَ إتمام الدفع`
                    : isFr
                    ? `Facture ouverte depuis ${openInvoiceAlert.elapsedMinutes} min sans paiement`
                    : `Invoice open for ${openInvoiceAlert.elapsedMinutes}m without payment`}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={onOpenCheckout}
                  className="px-2 py-0.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-950 dark:text-amber-100 font-extrabold text-[10px] transition-colors whitespace-nowrap"
                >
                  {isAr ? 'الدفع' : isFr ? 'Payer' : 'Pay'}
                </button>
                <button
                  type="button"
                  onClick={() => setDismissedOverdueAt(openInvoiceAlert.startedAt)}
                  aria-label={isAr ? 'إخفاء التنبيه' : 'Dismiss alert'}
                  className="p-0.5 rounded-md text-amber-700/70 hover:text-amber-900 dark:text-amber-300/70 dark:hover:text-amber-100"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Selected Customer Visit History & 15-Day Win-Back Alert */}
          {selectedCustomer && selectedCustomerInsight && (selectedCustomerInsight.isAbsent15Days || selectedCustomerInsight.isReturningCustomer) && (
            <div
              className={`mb-2 px-3 py-2 rounded-xl border text-[11px] font-bold flex items-center justify-between gap-2 ${
                selectedCustomerInsight.isAbsent15Days
                  ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                  : 'bg-slate-100 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              <div className="flex items-start gap-1.5 min-w-0">
                {selectedCustomerInsight.isAbsent15Days && (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                )}
                <span className="leading-snug">
                  {selectedCustomerInsight.isAbsent15Days
                    ? isAr
                      ? `هاد الزبون غبر عليك ${selectedCustomerInsight.daysSinceLastVisit} يوم! سيفط ليه مساج: توحشناك، عندنا سلعة جديدة`
                      : `Absent for ${selectedCustomerInsight.daysSinceLastVisit} days — send a win-back message`
                    : isAr
                    ? `هاد الزبون شرى عندك ${selectedCustomerInsight.visits} مرات من قبل، مجموع ${selectedCustomerInsight.totalSpent.toFixed(0)} ${currencySymbol}`
                    : `Visited ${selectedCustomerInsight.visits} times · Total ${selectedCustomerInsight.totalSpent.toFixed(0)} ${currencySymbol}`}
                </span>
              </div>
              {selectedCustomerInsight.isAbsent15Days && selectedCustomerInsight.whatsappWinBackHref && (
                <a
                  href={selectedCustomerInsight.whatsappWinBackHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="w-3 h-3" />
                  <span>{isAr ? 'واتساب' : 'WhatsApp'}</span>
                </a>
              )}
            </div>
          )}

          {/* 1-Tap Repeat Customer Last Order */}
          {selectedCustomer && lastCustomerOrder && (
            <div className="mb-2 px-3 py-1.5 rounded-xl border border-indigo-200 dark:border-indigo-800/70 bg-indigo-50/70 dark:bg-indigo-950/35 flex items-center justify-between gap-2 text-[11px]">
              <span className="font-bold text-indigo-900 dark:text-indigo-200 truncate">
                {isAr
                  ? `آخر طلبية: ${lastCustomerOrder.items.length} سلع · ${lastCustomerOrder.grandTotal.toFixed(2)} ${currencySymbol}`
                  : `Last order: ${lastCustomerOrder.items.length} items · ${lastCustomerOrder.grandTotal.toFixed(2)} ${currencySymbol}`}
              </span>
              <button
                type="button"
                onClick={handleRepeatLastOrder}
                className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-black flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{isAr ? 'تكرار آخر طلبية' : 'Repeat Order'}</span>
              </button>
            </div>
          )}

          {/* Today's Sales Quick KPI & Recent Invoices Bar */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowTodaySalesList((prev) => !prev)}
              className="w-full px-2.5 py-1.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 flex items-center justify-between text-[11px] hover:bg-emerald-100/70 dark:hover:bg-emerald-900/40 transition-colors"
            >
              <div className="flex items-center gap-1.5 font-extrabold text-emerald-800 dark:text-emerald-300">
                <Receipt className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>{isAr ? 'مبيعات اليوم:' : isFr ? "Ventes du jour:" : "Today's Sales:"}</span>
                <span className="font-mono font-black tabular-nums">
                  {todaySalesSummary.total.toFixed(2)} {currencySymbol}
                </span>
              </div>
              <div className="flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                <span className="px-1.5 py-0.5 rounded-md bg-white/80 dark:bg-slate-800 tabular-nums">
                  {todaySalesSummary.count} {isAr ? 'فاتورة' : 'inv'}
                </span>
                <ChevronDown className={`w-3 h-3 transition-transform ${showTodaySalesList ? 'rotate-180' : ''}`} />
              </div>
            </button>

            {showTodaySalesList && (
              <div className="mt-1.5 p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg space-y-1.5 text-[11px]">
                {todaySalesSummary.recentOrders.length === 0 ? (
                  <div className="text-center py-2 text-slate-400 font-semibold">
                    {isAr ? 'لا توجد مبيعات مسجلة اليوم بعد' : 'No sales recorded today yet'}
                  </div>
                ) : (
                  todaySalesSummary.recentOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="flex items-center justify-between py-1 px-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/70"
                    >
                      <div className="min-w-0 truncate">
                        <span className="font-bold text-slate-800 dark:text-slate-200">{ord.orderNumber}</span>
                        <span className="text-slate-400 mx-1">·</span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {ord.paymentMethod === 'credit'
                            ? isAr
                              ? `كريدي (${ord.customerName || 'زبون'})`
                              : 'Credit'
                            : isAr
                            ? 'كاش'
                            : 'Cash'}
                        </span>
                      </div>
                      <span className="font-mono font-black text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                        {ord.grandTotal.toFixed(2)} {currencySymbol}
                      </span>
                    </div>
                  ))
                )}
                <button
                  type="button"
                  onClick={() => {
                    setShowTodaySalesList(false);
                    setCurrentTab('orders');
                  }}
                  className="w-full py-1 text-center text-[11px] font-black text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  {isAr ? 'عرض كل مبيعات اليوم ➔' : 'View all orders ➔'}
                </button>
              </div>
            )}
          </div>

          {/* Inline Quick-Add Box for Products ("+ زيد في الفاتورة") */}
          <form
            onSubmit={handleAddUnlistedItem}
            className="mt-1.5 p-1.5 rounded-xl bg-white dark:bg-slate-900 border border-dashed border-emerald-300 dark:border-emerald-800/80 space-y-1"
          >
            <div className="flex items-center justify-between text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300 px-0.5">
              <span>
                {isAr
                  ? '+ زيد في الفاتورة (إلا ما مسجلاش كتسجلها)'
                  : isFr
                  ? '+ Ajouter à la facture'
                  : '+ Add to invoice'}
              </span>
              {customItemError && (
                <span className="text-rose-600 dark:text-rose-400 font-bold">
                  {customItemError}
                </span>
              )}
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-1">
                <input
                  ref={customItemNameRef}
                  type="text"
                  value={customItemName}
                  onChange={(e) => {
                    setCustomItemName(e.target.value);
                    if (customItemError) setCustomItemError(null);
                  }}
                  placeholder={isAr ? 'كتب اسم السلعة... مثال: فول غليظ' : 'Item name'}
                  className="flex-1 min-w-0 px-2 py-1 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-0.5 shrink-0 transition-colors"
                  title={isAr ? '+ زيد في الفاتورة' : 'Add to invoice'}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isAr ? 'زيد' : 'Add'}</span>
                </button>
              </div>
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  inputMode="decimal"
                  value={customItemPrice}
                  onChange={(e) => {
                    setCustomItemPrice(sanitizeDecimalInput(e.target.value));
                    if (customItemError) setCustomItemError(null);
                  }}
                  placeholder={isAr ? `ثمن البيع (${currencySymbol})` : 'Price'}
                  className="flex-1 min-w-0 px-2 py-1 text-xs font-mono tabular-nums bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white text-center focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  value={customItemQty}
                  onChange={(e) => setCustomItemQty(sanitizeDecimalInput(e.target.value))}
                  placeholder="1"
                  title={isAr ? 'الكمية' : 'Quantity'}
                  className="w-14 px-1.5 py-1 text-xs font-mono tabular-nums bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white text-center focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                />
                <select
                  value={customItemUnit}
                  onChange={(e) => setCustomItemUnit(e.target.value as QuickUnit)}
                  aria-label={isAr ? 'الوحدة' : 'Unit'}
                  className="w-24 px-1.5 py-1 text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="piece">{isAr ? 'حبة' : 'pcs'}</option>
                  <option value="kg">{isAr ? 'كيلوغرام' : 'kg'}</option>
                  <option value="liter">{isAr ? 'لتر' : 'L'}</option>
                </select>
              </div>
            </div>
          </form>
        </div>

        {/* Cart Items List */}
        <div className="p-2.5 space-y-2">
        {cart.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-6 text-slate-400">
            <ShoppingBag className="w-12 h-12 mb-3 stroke-1 text-slate-300 dark:text-slate-700" />
            <p className="text-xs font-semibold leading-relaxed max-w-[220px]">
              {t.empty_cart}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {heldTickets.length > 0 && (
                <button
                  type="button"
                  onClick={onOpenHeldTickets}
                  className="px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-[11px] font-extrabold flex items-center gap-1.5 hover:bg-amber-100 transition-colors"
                >
                  <PauseCircle className="w-3.5 h-3.5" />
                  <span>
                    {isAr ? `فواتير معلقة (${heldTickets.length})` : `Held (${heldTickets.length})`}
                  </span>
                </button>
              )}
              {todaySalesSummary.count > 0 && (
                <button
                  type="button"
                  onClick={() => setCurrentTab('orders')}
                  className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-extrabold flex items-center gap-1.5 hover:bg-emerald-100 transition-colors"
                >
                  <Receipt className="w-3.5 h-3.5" />
                  <span>{isAr ? `سجل اليوم (${todaySalesSummary.count})` : `Today (${todaySalesSummary.count})`}</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Stock limit alert if user tries to exceed stock */}
            {stockLimitNotice && (
              <div
                role="alert"
                className="px-3 py-2 rounded-xl bg-red-600 text-white text-xs font-extrabold text-center shadow-md animate-in fade-in duration-150"
              >
                {stockLimitNotice}
              </div>
            )}

            {/* Visual hint for staff on long-press */}
            <div className="flex items-center justify-between px-1 pb-1 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="font-semibold">{isAr ? 'العناصر المضافة' : 'Cart Items'} ({cart.length})</span>
              <span className="text-[10px] text-amber-700 dark:text-amber-400 font-medium flex items-center gap-1 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-md border border-amber-200/60 dark:border-amber-900/40">
                <Tag className="w-3 h-3 shrink-0" />
                {t.long_press_hint}
              </span>
            </div>

            {cart.map((item) => {
              const isWeighted =
                item.unitType === 'kg' ||
                item.unitType === 'gram' ||
                item.unitType === 'liter';
              const step =
                item.unitType === 'gram' ? 10 : isWeighted ? 0.25 : 1;
              const lineBase = item.price * item.quantity;
              let lineDiscount = 0;
              if (item.itemDiscount) {
                if (item.itemDiscount.type === 'percent') {
                  lineDiscount = (lineBase * item.itemDiscount.value) / 100;
                } else {
                  lineDiscount = item.itemDiscount.value;
                }
              }
              const lineTotal = lineBase - lineDiscount;
              const lineCost = item.costPrice * item.quantity;
              const lineProfit = lineTotal - lineCost;
              const profitMargin = lineTotal > 0 ? ((lineProfit / lineTotal) * 100).toFixed(0) : '0';
              const isPressing = pressingItemId === item.id;

              return (
                <div
                  key={item.id}
                  onMouseDown={() => handleStartLongPress(item)}
                  onMouseUp={handleCancelLongPress}
                  onMouseLeave={handleCancelLongPress}
                  onTouchStart={() => handleStartLongPress(item)}
                  onTouchEnd={handleCancelLongPress}
                  onTouchMove={handleCancelLongPress}
                  className={`p-2.5 rounded-xl border transition-all relative select-none cursor-pointer group ${
                    isPressing
                      ? 'ring-2 ring-amber-500 bg-amber-50/80 dark:bg-amber-950/50 border-amber-400 scale-[0.98]'
                      : item.isPriceOverridden
                      ? 'border-amber-300 dark:border-amber-700/80 bg-amber-50/20 dark:bg-amber-950/20 shadow-2xs hover:border-amber-400'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs hover:border-slate-300'
                  }`}
                  title={t.long_press_hint}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                        {isAr ? item.productName : item.productNameEn}
                      </div>

                      {/* Variant & Modifiers tags */}
                      {(item.variantName || (item.modifiers && item.modifiers.length > 0)) && (
                        <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                          {item.variantName}
                          {item.modifiers && item.modifiers.length > 0 && (
                            <span> · {item.modifiers.map((m) => m.name).join(', ')}</span>
                          )}
                        </div>
                      )}

                      {/* Overridden Price Details Badge */}
                      {item.isPriceOverridden && (
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                            <Tag className="w-2.5 h-2.5" />
                            {t.custom_price}
                          </span>
                          {item.originalPrice !== undefined && (
                            <span className="text-[10px] text-slate-400 line-through tabular-nums">
                              {item.originalPrice.toFixed(2)} {currencySymbol}
                            </span>
                          )}
                          {item.priceOverrideReason && (
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 italic truncate max-w-[180px]">
                              ({item.priceOverrideReason})
                            </span>
                          )}
                        </div>
                      )}

                      {/* Wholesale / Semi-Wholesale Automatic Tier Feedback */}
                      {!item.isPriceOverridden &&
                        item.appliedPriceTier &&
                        item.appliedPriceTier !== 'retail' && (
                          <div className="flex items-center gap-1.5 mt-1 flex-wrap text-[10px]">
                            <span className="font-extrabold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.5 rounded-md border border-blue-200 dark:border-blue-800">
                              {item.appliedPriceTier === 'wholesale'
                                ? isAr
                                  ? 'سعر الجملة التلقائي'
                                  : 'Prix Gros Auto'
                                : isAr
                                ? 'نصف الجملة التلقائي'
                                : 'Demi-Gros Auto'}
                            </span>
                            {item.baseRetailPrice !== undefined &&
                              item.baseRetailPrice > item.price && (
                                <span className="text-slate-400 line-through font-mono tabular-nums">
                                  {item.baseRetailPrice.toFixed(2)} {currencySymbol}
                                </span>
                              )}
                          </div>
                        )}

                      <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                        {item.price.toFixed(2)} {currencySymbol}{' '}
                        {isWeighted
                          ? `/ ${
                              item.unitType === 'gram'
                                ? isAr
                                  ? 'غ'
                                  : 'g'
                                : item.unitType === 'kg'
                                ? isAr
                                  ? 'كغ'
                                  : 'kg'
                                : isAr
                                ? 'لتر'
                                : 'L'
                            }`
                          : ''}
                        {item.unitType === 'kg' && item.quantity > 0 && item.quantity < 1 && (
                          <span className="mx-1 text-amber-600 dark:text-amber-400 font-bold">
                            ({Math.round(item.quantity * 1000)} {isAr ? 'غ' : 'g'})
                          </span>
                        )}
                        <span className="mx-1 text-slate-300">·</span>
                        {item.productId.startsWith('custom-') ? (
                          <span className="text-sky-600 dark:text-sky-400 font-semibold">
                            {isAr ? 'سلعة حرة (غير مسجلة)' : 'Custom item'}
                          </span>
                        ) : (
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold" title={`${t.profit}: ${lineProfit.toFixed(2)}`}>
                            +{profitMargin}% {t.profit}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Line Total */}
                    <div className="text-right rtl:text-left shrink-0">
                      <div className="font-extrabold text-sm text-slate-900 dark:text-white tabular-nums">
                        {lineTotal.toFixed(2)} {currencySymbol}
                      </div>
                      {lineDiscount > 0 && (
                        <div className="text-[10px] text-rose-500 font-bold tabular-nums">
                          -{lineDiscount.toFixed(2)}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Quantity Stepper & Actions */}
                  <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onMouseDown={(e) => e.stopPropagation()}
                        onTouchStart={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          removeCartItem(item.id);
                        }}
                        className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                        title={isAr ? 'حذف' : 'Remove'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>

                      {/* Price override button */}
                      <button
                        type="button"
                        onMouseDown={(e) => e.stopPropagation()}
                        onTouchStart={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          setPriceOverrideItem(item);
                          setShowPriceOverrideModal(true);
                        }}
                        className={`p-1 rounded transition-colors flex items-center gap-1 text-[11px] font-medium ${
                          item.isPriceOverridden
                            ? 'text-amber-700 bg-amber-100 dark:bg-amber-900/40 dark:text-amber-300 hover:bg-amber-200'
                            : 'text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                        }`}
                        title={t.override_price}
                      >
                        <Tag className="w-3.5 h-3.5" />
                        {item.isPriceOverridden && (
                          <span className="text-[10px] hidden sm:inline">{isAr ? 'تعديل' : 'Edit'}</span>
                        )}
                      </button>
                    </div>

                    {/* Stepper with step depending on unit */}
                    <div
                      onMouseDown={(e) => e.stopPropagation()}
                      onTouchStart={(e) => e.stopPropagation()}
                      className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg"
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          updateCartItemQuantity(item.id, -step);
                        }}
                        className="w-6 h-6 rounded-md bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold flex items-center justify-center hover:bg-slate-200 shadow-2xs text-xs"
                      >
                        -
                      </button>
                      {editingQtyId === item.id ? (
                        <input
                          type="text"
                          inputMode="decimal"
                          autoFocus
                          value={editingQtyDraft}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => setEditingQtyDraft(e.target.value)}
                          onBlur={() => commitInlineQuantity(item)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              commitInlineQuantity(item);
                            } else if (e.key === 'Escape') {
                              setEditingQtyId(null);
                            }
                          }}
                          className="w-12 h-6 text-center font-bold text-xs tabular-nums bg-white dark:bg-slate-900 border border-emerald-500 rounded-md text-slate-900 dark:text-white focus:outline-none"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingQtyId(item.id);
                            setEditingQtyDraft(String(item.quantity));
                          }}
                          className="min-w-10 px-1.5 h-6 rounded-md text-center font-bold text-xs tabular-nums text-slate-900 dark:text-white hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-text whitespace-nowrap"
                          title={isAr ? 'اضغط لتعديل الكمية مباشرة' : 'Click to edit quantity'}
                        >
                          {item.quantity}
                          {item.unitType === 'gram'
                            ? isAr
                              ? ' غ'
                              : ' g'
                            : item.unitType === 'kg'
                            ? isAr
                              ? ' كغ'
                              : ' kg'
                            : item.unitType === 'liter'
                            ? isAr
                              ? ' لتر'
                              : ' L'
                            : ''}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const targetProd = products.find((p) => p.id === item.productId);
                          if (targetProd) {
                            const totalInCart = cart
                              .filter((ci) => ci.productId === item.productId)
                              .reduce((sum, ci) => sum + ci.quantity, 0);
                            if (totalInCart + step > targetProd.stock) {
                              playSound('error');
                              setStockLimitNotice(
                                isAr
                                  ? `نفذ - ${item.productName} ما بقاش`
                                  : isFr
                                  ? `Rupture de stock - ${item.productNameEn || item.productName}`
                                  : `Out of stock - ${item.productNameEn || item.productName}`
                              );
                              if (stockNoticeTimerRef.current) window.clearTimeout(stockNoticeTimerRef.current);
                              stockNoticeTimerRef.current = window.setTimeout(() => setStockLimitNotice(null), 2600);
                              return;
                            }
                          }
                          updateCartItemQuantity(item.id, step);
                        }}
                        className="w-6 h-6 rounded-md bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold flex items-center justify-center hover:bg-slate-200 shadow-2xs text-xs"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </>
        )}
        </div>

        {/* Scrollable Financial Summary + Discount / Hold Ticket */}
        {cart.length > 0 && (
          <div className="px-3 py-2.5 border-t border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-slate-900/50 space-y-2">
            {/* Compact Totals Rows */}
            <div className="space-y-1 text-xs leading-tight">
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                <span>{t.subtotal}</span>
                <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-200">
                  {cartSubtotal.toFixed(2)} {currencySymbol}
                </span>
              </div>

              {cartDiscountTotal > 0 && (
                <div className="flex items-center justify-between text-rose-600 dark:text-rose-400 font-medium">
                  <span>{t.discount}</span>
                  <span className="font-bold tabular-nums">-{cartDiscountTotal.toFixed(2)} {currencySymbol}</span>
                </div>
              )}

              {(() => {
                const tierSavings = cart.reduce((sum, ci) => {
                  if (
                    !ci.isPriceOverridden &&
                    ci.appliedPriceTier &&
                    ci.appliedPriceTier !== 'retail' &&
                    ci.baseRetailPrice !== undefined &&
                    ci.baseRetailPrice > ci.price
                  ) {
                    return sum + (ci.baseRetailPrice - ci.price) * ci.quantity;
                  }
                  return sum;
                }, 0);
                if (tierSavings <= 0.005) return null;
                return (
                  <div className="flex items-center justify-between text-blue-700 dark:text-blue-400 font-semibold">
                    <span>{isAr ? 'توفير الجملة' : 'Économie Gros'}</span>
                    <span className="font-mono font-bold tabular-nums">
                      -{tierSavings.toFixed(2)} {currencySymbol}
                    </span>
                  </div>
                );
              })()}

              {settings.showTaxOnInvoice === true && (
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                  <span>{t.vat_tax} ({settings.taxRate}%)</span>
                  <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-200">
                    {cartTaxTotal.toFixed(2)} {currencySymbol}
                  </span>
                </div>
              )}

              {/* Final Total */}
              <div className="flex items-center justify-between text-xs font-extrabold text-slate-900 dark:text-white pt-1.5 border-t border-slate-200 dark:border-slate-800">
                <span>{t.total_to_pay}</span>
                <span className="text-base font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {cartGrandTotal.toFixed(2)} {currencySymbol}
                </span>
              </div>
            </div>

            {/* Slim 1-Line Profit & Margin Bar */}
            <div className="px-2 py-1 rounded-lg bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/60 text-[11px] leading-tight flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0 truncate text-emerald-900 dark:text-emerald-200 font-semibold">
                <TrendingUp className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="truncate tabular-nums">
                  {t.total_cost}: {cartCostTotal.toFixed(2)} | {t.net_profit}: +{cartProfitTotal.toFixed(2)} {currencySymbol}
                </span>
              </div>
              <span className="px-1.5 py-0.5 text-[10px] font-extrabold bg-emerald-600 text-white rounded-md shrink-0 tabular-nums">
                {cartProfitMarginPercent}% {isAr ? 'هامش' : isFr ? 'Marge' : 'Margin'}
              </span>
            </div>

            {/* Hold Ticket + Add Discount (scrolls with invoice content) */}
            <div className="grid grid-cols-2 gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => setShowDiscountModal(true)}
                className="py-2 px-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors flex items-center justify-center gap-1"
              >
                <Percent className="w-3.5 h-3.5 text-amber-500" />
                <span>{orderDiscount ? `${orderDiscount.value}${orderDiscount.type === 'percent' ? '%' : currencySymbol}` : t.add_discount}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowHoldModal(true)}
                className="py-2 px-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors flex items-center justify-center gap-1"
              >
                <PauseCircle className="w-3.5 h-3.5 text-slate-400" />
                <span>{t.hold_ticket}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Fixed Bottom Action Bar: كاش / كريدي / إتمام البيع (always pinned, never hidden) */}
      <div className="shrink-0 p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shadow-[0_-6px_18px_rgba(15,23,42,0.08)] dark:shadow-[0_-6px_18px_rgba(0,0,0,0.45)] space-y-2 z-20">
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={cart.length === 0}
            onClick={handleInstantCashCheckout}
            className="py-3.5 px-3 rounded-xl font-black text-base text-white bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none transition-all flex items-center justify-center gap-1.5 shadow-sm shadow-emerald-600/20"
            title={isAr ? 'دفع نقدي فوري (F8)' : 'Quick Cash (F8)'}
          >
            <Banknote className="w-4 h-4 shrink-0" />
            <span>{isAr ? '💵 كاش' : isFr ? '💵 Cash' : '💵 Cash'}</span>
            <kbd className="hidden xl:inline-block px-1 py-0.5 text-[9px] font-mono rounded bg-emerald-700/80 text-emerald-100">F8</kbd>
          </button>

          <button
            type="button"
            disabled={cart.length === 0}
            onClick={handleInstantCreditCheckout}
            className="py-3.5 px-3 rounded-xl font-black text-base text-white bg-amber-500 hover:bg-amber-600 active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none transition-all flex items-center justify-center gap-1.5 shadow-sm shadow-amber-500/20"
          >
            <BookOpen className="w-4 h-4 shrink-0" />
            <span>{isAr ? '📒 كريدي' : isFr ? '📒 Crédit' : '📒 Credit'}</span>
          </button>
        </div>

        <button
          type="button"
          disabled={cart.length === 0}
          onClick={onOpenCheckout}
          className="w-full py-2.5 px-4 rounded-xl font-black text-sm text-white bg-slate-900 hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-700 active:scale-[0.99] disabled:opacity-45 disabled:pointer-events-none transition-all flex items-center justify-between shadow-sm"
          title={isAr ? 'إتمام البيع (F9)' : 'Complete Sale (F9)'}
        >
          <div className="flex items-center gap-1.5">
            <CreditCard className="w-4 h-4 text-emerald-400 dark:text-white" />
            <span>{isAr ? 'إتمام البيع' : isFr ? 'Finaliser la vente' : 'Complete Sale'}</span>
            <kbd className="hidden xl:inline-block px-1 py-0.5 text-[9px] font-mono rounded bg-slate-800 dark:bg-sky-700 text-slate-300 dark:text-sky-100">F9</kbd>
          </div>
          <span className="tabular-nums font-mono text-sm font-black tracking-wide text-emerald-400 dark:text-white">
            {cartGrandTotal.toFixed(2)} {currencySymbol}
          </span>
        </button>
      </div>

      {/* Add Quick Customer Modal */}
      {showAddCustomerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <form
            onSubmit={handleQuickAddCustomer}
            className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 dark:text-white">
                {isAr ? 'إضافة عميل جديد' : isFr ? 'Nouveau Client' : 'New Customer'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddCustomerModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {t.customer_name}
              </label>
              <input
                type="text"
                required
                value={newCustName}
                onChange={(e) => setNewCustName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                placeholder={isAr ? 'مثال: محمد العمري' : 'e.g. John Doe'}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {t.phone}
              </label>
              <input
                type="tel"
                required
                value={newCustPhone}
                onChange={(e) => setNewCustPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-mono"
                placeholder="05xxxxxxxx"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors"
            >
              {isAr ? 'حفظ وتعيين للفاتورة' : 'Save & Assign'}
            </button>
          </form>
        </div>
      )}

      {/* Order Discount Modal */}
      {showDiscountModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-xs bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 dark:text-white">{t.discount}</h3>
              <button onClick={() => setShowDiscountModal(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDiscountType('percent')}
                className={`flex-1 py-1.5 text-xs font-bold rounded-lg border transition-colors ${
                  discountType === 'percent'
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                % نسبة
              </button>
              <button
                type="button"
                onClick={() => setDiscountType('fixed')}
                className={`flex-1 py-1.5 text-xs font-bold rounded-lg border transition-colors ${
                  discountType === 'fixed'
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {currencySymbol} مبلغ ثابت
              </button>
            </div>
            <div>
              <input
                type="number"
                min="0"
                step="any"
                value={discountVal}
                onChange={(e) => setDiscountVal(e.target.value)}
                className="w-full px-3 py-2 text-center text-xl font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setOrderDiscount(null);
                  setShowDiscountModal(false);
                }}
                className="flex-1 py-2 text-xs font-bold text-rose-600 bg-rose-50 dark:bg-rose-950/40 rounded-xl"
              >
                {isAr ? 'إلغاء الخصم' : 'Remove'}
              </button>
              <button
                type="button"
                onClick={handleApplyOrderDiscount}
                className="flex-1 py-2 text-xs font-bold text-white bg-emerald-600 rounded-xl"
              >
                {isAr ? 'تطبيق الخصم' : 'Apply'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hold Ticket Modal */}
      {showHoldModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-xs bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4">
            <h3 className="font-bold text-slate-900 dark:text-white">{t.hold_ticket}</h3>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {isAr ? 'اسم الفاتورة أو رقم الطاولة' : 'Ticket title / Table #'}
              </label>
              <input
                type="text"
                value={holdTitle}
                onChange={(e) => setHoldTitle(e.target.value)}
                placeholder={isAr ? 'مثال: طاولة 4 أو طلب سيارة' : 'e.g. Table 4'}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowHoldModal(false)}
                className="flex-1 py-2 text-xs font-bold text-slate-600 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleConfirmHold}
                className="flex-1 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-xl"
              >
                {isAr ? 'تعليق' : 'Hold'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Price Override Modal for Authorized Staff */}
      <PriceOverrideModal
        isOpen={showPriceOverrideModal}
        onClose={() => {
          setShowPriceOverrideModal(false);
          setPriceOverrideItem(null);
        }}
        item={priceOverrideItem}
        currencySymbol={currencySymbol}
        managerPin={settings.managerPin}
        onConfirmOverride={handleConfirmPriceOverride}
        onResetPrice={handleResetPriceOverride}
        language={language}
      />

      {/* Quick Credit Customer Selection / Creation Modal */}
      {showQuickCreditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-amber-500" />
                <span>{isAr ? 'تسجيل الفاتورة في الكريدي' : 'Record Credit Sale'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowQuickCreditModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-center justify-between text-xs font-black">
              <span className="text-amber-800 dark:text-amber-300">{isAr ? 'مبلغ الكريدي:' : 'Credit Amount:'}</span>
              <span className="font-mono text-amber-700 dark:text-amber-300">
                {cartGrandTotal.toFixed(2)} {currencySymbol}
              </span>
            </div>

            {customers.length > 0 && (
              <div className="space-y-1.5">
                <input
                  type="text"
                  inputMode="search"
                  dir="auto"
                  data-barcode-allow-input="true"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  value={quickCreditSearch}
                  onChange={(e) => setQuickCreditSearch(e.target.value)}
                  placeholder={isAr ? 'ابحث عن زبون مسجل...' : 'Search existing customer...'}
                  className="w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
                <div className="max-h-36 overflow-y-auto space-y-1">
                  {customers
                    .filter((c) => {
                      const q = quickCreditSearch.trim().toLowerCase();
                      if (!q) return true;
                      return c.name.toLowerCase().includes(q) || c.phone.includes(q);
                    })
                    .slice(0, 8)
                    .map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setSelectedCustomer(c);
                          setShowQuickCreditModal(false);
                          setPendingQuickCredit(true);
                        }}
                        className="w-full px-3 py-2 text-xs text-start rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-amber-50 dark:hover:bg-amber-950/50 border border-slate-200 dark:border-slate-700 flex items-center justify-between transition-colors"
                      >
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white">{c.name}</div>
                          <div className="text-[10px] text-slate-400">{c.phone}</div>
                        </div>
                        <span className="text-[11px] font-black text-amber-600 dark:text-amber-400">
                          {isAr ? 'سجل عليه ➔' : 'Select'}
                        </span>
                      </button>
                    ))}
                </div>
              </div>
            )}

            <form onSubmit={handleConfirmQuickCreditNewCustomer} className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="text-[11px] font-extrabold text-slate-600 dark:text-slate-400">
                {isAr ? 'أو سجل زبون جديد فوراً:' : 'Or create quick customer:'}
              </div>
              <input
                type="text"
                required
                value={quickCreditCustName}
                onChange={(e) => setQuickCreditCustName(e.target.value)}
                placeholder={isAr ? 'اسم الزبون (مثال: الحاج محمد)' : 'Customer name'}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
              <input
                type="tel"
                value={quickCreditCustPhone}
                onChange={(e) => setQuickCreditCustPhone(e.target.value)}
                placeholder={isAr ? 'رقم الهاتف (اختياري)' : 'Phone (optional)'}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-mono"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl font-black text-xs text-white bg-amber-600 hover:bg-amber-700 transition-colors"
              >
                {isAr ? 'حفظ الزبون وتسجيل الكريدي' : 'Save & Record Credit'}
              </button>
            </form>
          </div>
        </div>
      )}
      {/* Register New Product or Pass Without Saving Popup */}
      {showRegisterQuickModal && pendingQuickItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs"
          onClick={() => {
            setShowRegisterQuickModal(false);
            setPendingQuickItem(null);
          }}
        >
          <form
            onSubmit={handleSaveAndPassQuickItem}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-2xl border border-emerald-200 dark:border-emerald-800/70 space-y-4 animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <PackagePlus className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-black text-base text-slate-900 dark:text-white">
                    {isAr ? 'تسجيل سلعة جديدة' : 'Register New Product'}
                  </h3>
                  <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300 truncate">
                    {pendingQuickItem.name} · {pendingQuickItem.price.toFixed(2)} {currencySymbol} /{' '}
                    {getQuickUnitLabel(pendingQuickItem.unitType)}
                    {pendingQuickItem.qty !== 1 ? ` × ${pendingQuickItem.qty}` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowRegisterQuickModal(false);
                  setPendingQuickItem(null);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? `ثمن الشراء - باش يتحسب الربح (${currencySymbol})` : `Purchase Price (${currencySymbol})`}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  autoFocus
                  value={quickCostInput}
                  onChange={(e) => {
                    setQuickCostInput(sanitizeDecimalInput(e.target.value));
                    if (quickModalError) setQuickModalError(null);
                  }}
                  placeholder={isAr ? 'ثمن الشراء - باش يتحسب الربح' : 'Cost price (optional)'}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-mono font-bold text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-hidden"
                />
                {(() => {
                  const parsedCost = parseMoroccanNumber(quickCostInput);
                  if (quickCostInput.trim() === '' || parsedCost === null || parsedCost < 0) return null;
                  const unitProfit = pendingQuickItem.price - parsedCost;
                  const marginPct =
                    pendingQuickItem.price > 0
                      ? ((unitProfit / pendingQuickItem.price) * 100).toFixed(0)
                      : '0';
                  return (
                    <div
                      className={`mt-1 text-[11px] font-bold ${
                        unitProfit >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {isAr
                        ? `الربح للوحدة: ${unitProfit >= 0 ? '+' : ''}${unitProfit.toFixed(2)} ${currencySymbol} (${marginPct}%)`
                        : `Profit/unit: ${unitProfit >= 0 ? '+' : ''}${unitProfit.toFixed(2)} ${currencySymbol} (${marginPct}%)`}
                    </div>
                  );
                })()}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? 'شحال عندك في المخزون؟' : 'Current Stock Quantity'}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={quickStockInput}
                    onChange={(e) => {
                      setQuickStockInput(sanitizeDecimalInput(e.target.value));
                      if (quickModalError) setQuickModalError(null);
                    }}
                    placeholder={isAr ? 'شحال عندك في المخزون؟' : 'Stock quantity'}
                    className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-mono font-bold text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-hidden"
                  />
                  <select
                    value={quickStockUnit}
                    onChange={(e) => setQuickStockUnit(e.target.value as QuickUnit)}
                    aria-label={isAr ? 'وحدة المخزون' : 'Stock unit'}
                    className="w-28 px-2.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-hidden"
                  >
                    <option value="piece">{isAr ? 'حبة' : 'pcs'}</option>
                    <option value="kg">{isAr ? 'كيلوغرام' : 'kg'}</option>
                    <option value="liter">{isAr ? 'لتر' : 'L'}</option>
                  </select>
                </div>
              </div>
            </div>

            {quickModalError && (
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-300">
                {quickModalError}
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
                onClick={handlePassWithoutRegisterQuickItem}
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
});
