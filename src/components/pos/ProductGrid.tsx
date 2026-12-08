import React, { useState, useEffect, useRef, useMemo, useDeferredValue, useCallback } from 'react';
import { Product, ProductModifier, Category } from '../../types';
import {
  usePosCart,
  usePosCatalog,
  usePosSales,
  usePosUi
} from '../../context/PosContext';
import { getT } from '../../utils/translations';
import { ScaleModal } from './ScaleModal';
import { VariantModal } from './VariantModal';
import { AddProductModal } from './AddProductModal';
import { EditProductModal } from './EditProductModal';
import { DeleteConfirmModal } from './DeleteConfirmModal';
import { AddCategoryModal } from '../inventory/AddCategoryModal';
import { WeeklyTopProductsWidget } from './WeeklyTopProductsWidget';
import { MahaliUnitSellModal } from './MahaliUnitSellModal';
import { ProductGridCard } from './ProductGridCard';
import { bluetoothScanner, ScannedBarcodePayload } from '../../utils/bluetoothScanner';
import { playSound } from '../../utils/audio';
import { parseScaleBarcode } from '../../utils/scaleBarcode';
import { PriceAlertAdvisor } from '../alerts/PriceAlertAdvisor';
import {
  buildProductCostMap,
  calculateOrderSalesMetrics,
  extractInvoiceLocalDateYMD
} from '../../utils/posLedgerMath';
import { getLocalTodayYMD } from '../../utils/expenses';
import { ProductImageThumb } from './ProductImageThumb';
import {
  TberkikaEntry,
  readTberkikaList
} from './TberkikaButton';
import {
  LOSS_SALE_ERROR_MSG,
  auditOldStockPrices,
  isPriceBelowCost,
  markPriceAlertFixed,
  OldStockPriceIssue,
  parseMoroccanNumber,
  recordPriceAlert,
  sanitizeDecimalInput
} from '../../utils/priceAlerts';
import {
  Search,
  Barcode,
  Layers,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Tag,
  Zap,
  PackagePlus,
  Plus,
  Camera,
  Scale,
  Trash2,
  Calendar,
  ScanLine,
  BookOpen,
  Ear,
  Wrench,
  PackageCheck,
  ArrowUpDown
} from 'lucide-react';

interface ProductGridProps {
  onOpenBarcodeScanner: () => void;
}

export const ProductGrid: React.FC<ProductGridProps> = ({ onOpenBarcodeScanner }) => {
  const { currencySymbol, language, settings, setCurrentTab } = usePosUi();
  const {
    products,
    categories,
    deleteCategory,
    adjustStock,
    updateProduct,
    deleteProduct
  } = usePosCatalog();
  const { cart, addToCart } = usePosCart();
  const { customers, orders, shopEarRequests } = usePosSales();

  const cartQtyByProductId = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of cart) {
      map.set(item.productId, Number(((map.get(item.productId) ?? 0) + item.quantity).toFixed(2)));
    }
    return map;
  }, [cart]);

  const cartQtyRef = useRef(cartQtyByProductId);
  cartQtyRef.current = cartQtyByProductId;

  const getRemainingStock = useCallback((prod: Product) => {
    const inCart = cartQtyRef.current.get(prod.id) ?? 0;
    return Math.max(0, Number((prod.stock - inCart).toFixed(2)));
  }, []);

  const activeShopEarCount = useMemo(
    () => shopEarRequests.filter((r) => r.status !== 'notified').length,
    [shopEarRequests]
  );

  const totalCreditDebt = useMemo(
    () => customers.reduce((sum, c) => sum + (c.balance > 0 ? c.balance : 0), 0),
    [customers]
  );

  const t = getT(language);
  const isAr = language === 'ar';
  const isFr = language === 'fr';

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('cat-all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Modals state
  const [scaleProduct, setScaleProduct] = useState<Product | null>(null);
  const [variantProduct, setVariantProduct] = useState<Product | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<Category | null>(null);
  const [showAddProductModal, setShowAddProductModal] = useState(false);
  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);
  const [showMonthlySummary, setShowMonthlySummary] = useState(false);
  const [mahaliModalTarget, setMahaliModalTarget] = useState<{
    product?: Product | null;
    initialName?: string;
  } | null>(null);

  useEffect(() => {
    const handleEditFromAlert = (evt: Event) => {
      const detail = (evt as CustomEvent<Product>).detail;
      if (detail?.id) {
        setEditingProduct(detail);
      }
    };
    window.addEventListener('kadi:edit-product-price', handleEditFromAlert);
    return () => window.removeEventListener('kadi:edit-product-price', handleEditFromAlert);
  }, []);

  const { todaySummary, monthlySummary } = useMemo(() => {
    const todayStr = getLocalTodayYMD();
    const monthStr = todayStr.slice(0, 7);
    const productCostMap = buildProductCostMap(products);
    let tTotal = 0;
    let tProfit = 0;
    let tCredit = 0;
    let mTotal = 0;
    let mProfit = 0;
    let mCount = 0;

    for (const ord of orders) {
      if (ord.status === 'refunded') continue;
      const ordDate = extractInvoiceLocalDateYMD(ord.date);
      const metrics = calculateOrderSalesMetrics(ord, productCostMap);
      if (ordDate === todayStr) {
        tTotal += metrics.amount;
        tProfit += metrics.profit;
        if (ord.paymentMethod === 'credit') {
          tCredit += metrics.amount;
        }
      }
      if (ordDate.startsWith(monthStr)) {
        mTotal += metrics.amount;
        mProfit += metrics.profit;
        mCount++;
      }
    }

    return {
      todaySummary: {
        total: Number(tTotal.toFixed(2)),
        profit: Number(tProfit.toFixed(2)),
        credit: Number(tCredit.toFixed(2))
      },
      monthlySummary: {
        month: monthStr,
        total: Number(mTotal.toFixed(2)),
        profit: Number(mProfit.toFixed(2)),
        count: mCount
      }
    };
  }, [orders, products]);

  // Barcode quick test feedback
  const [barcodeToast, setBarcodeToast] = useState<string | null>(null);

  // Quick Expiry filter state (تصفية المنتجات المنتهية أو القريبة من الانتهاء)
  const [showOnlyExpiring, setShowOnlyExpiring] = useState(false);

  // Quick In-Stock filter & Sort state
  const [showOnlyInStock, setShowOnlyInStock] = useState(false);
  const [sortBy, setSortBy] = useState<'default' | 'lowest_stock' | 'price_asc' | 'price_desc'>('default');

  // Quick Negative / Loss Price filter state (تصفية المنتجات اللي فيها خسارة أو بلا ربح)
  const [showOnlyPriceIssues, setShowOnlyPriceIssues] = useState(false);

  // Quick Price Fix Modal state (نافذة تصحيح الأثمنة السلبية)
  const [quickFixIssue, setQuickFixIssue] = useState<OldStockPriceIssue | null>(null);
  const [quickFixCostInput, setQuickFixCostInput] = useState<string>('');
  const [quickFixPriceInput, setQuickFixPriceInput] = useState<string>('');

  // High-capacity pagination state (handles 2,000+ to 10,000+ items smoothly at 60fps)
  const [visibleCount, setVisibleCount] = useState<number>(36);

  // Quick Restock ("شريت +") modal state
  const [buyModalProduct, setBuyModalProduct] = useState<Product | null>(null);
  const [buyQtyInput, setBuyQtyInput] = useState<string>('');
  const [buyPriceInput, setBuyPriceInput] = useState<string>('');
  const [buyModalError, setBuyModalError] = useState<string | null>(null);
  const buyInputRef = useRef<HTMLInputElement | null>(null);

  // Out-of-stock snackbar toast state
  const [outOfStockToast, setOutOfStockToast] = useState<string | null>(null);
  const outOfStockTimerRef = useRef<number | null>(null);

  // Tactile feedback state for tablet touch animation
  const [tappedProductId, setTappedProductId] = useState<string | null>(null);
  const tapTimerRef = useRef<number | null>(null);

  // Market intel rumors ("الودن / تبركيكة") per product
  const [tberkikaList, setTberkikaList] = useState<TberkikaEntry[]>(() => readTberkikaList());
  const tberkikaByProductId = useMemo(() => {
    const map = new Map<string, TberkikaEntry>();
    for (const entry of tberkikaList) {
      const existing = map.get(entry.id);
      if (!existing || entry.date > existing.date) {
        map.set(entry.id, entry);
      }
    }
    return map;
  }, [tberkikaList]);

  useEffect(() => {
    const syncTberkika = () => setTberkikaList(readTberkikaList());
    window.addEventListener('kadi:tberkika-updated', syncTberkika);
    window.addEventListener('storage', syncTberkika);
    return () => {
      window.removeEventListener('kadi:tberkika-updated', syncTberkika);
      window.removeEventListener('storage', syncTberkika);
      if (tapTimerRef.current) window.clearTimeout(tapTimerRef.current);
      if (outOfStockTimerRef.current) window.clearTimeout(outOfStockTimerRef.current);
    };
  }, []);

  // Reset pagination when category, search, or filters change
  useEffect(() => {
    setVisibleCount(36);
  }, [selectedCategoryId, searchQuery, showOnlyExpiring, showOnlyPriceIssues, showOnlyInStock, sortBy]);

  // Global "/" or "F2" keyboard shortcut to focus POS search immediately
  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const activeEl = document.activeElement as HTMLElement | null;
      const isTyping =
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.tagName === 'SELECT' ||
          activeEl.isContentEditable);

      if (e.key === 'F2' || (e.key === '/' && !isTyping)) {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, []);

  // Pre-compute category counts in a single O(N) pass instead of filtering inside categories.map
  const categoryCountsMap = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) {
      counts.set(p.categoryId, (counts.get(p.categoryId) ?? 0) + 1);
    }
    return counts;
  }, [products]);

  // Audit all products for loss / zero-profit / decimal-mismatch price issues
  const priceIssues = useMemo(() => auditOldStockPrices(products), [products]);
  const priceIssuesByProductId = useMemo(() => {
    const map = new Map<string, OldStockPriceIssue>();
    for (const issue of priceIssues) {
      map.set(issue.product.id, issue);
    }
    return map;
  }, [priceIssues]);

  useEffect(() => {
    if (priceIssues.length === 0 && showOnlyPriceIssues) {
      setShowOnlyPriceIssues(false);
    }
  }, [priceIssues.length, showOnlyPriceIssues]);

  // Pre-compute start-of-day timestamp once per render cycle instead of allocating Date() in loops
  const todayStartMs = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }, [products]);

  // Count expiring soon or expired products
  const expiringCount = useMemo(() => {
    return products.filter((p) => {
      if (!p.expiryDate) return false;
      const exp = new Date(p.expiryDate);
      if (isNaN(exp.getTime())) return false;
      return exp.getTime() - todayStartMs <= 30 * 24 * 3600 * 1000;
    }).length;
  }, [products, todayStartMs]);

  // Gate cart-driven re-filtering: only recompute on cart change when stock filtering/sorting is active
  const activeCartFilterKey =
    showOnlyInStock || sortBy === 'lowest_stock' ? cartQtyByProductId : null;

  // Fast memoized filtering & optional sorting across thousands of products
  const filteredProducts = useMemo(() => {
    const query = deferredSearchQuery.trim().toLowerCase();

    const list = products.filter((prod) => {
      const matchesCat = selectedCategoryId === 'cat-all' || prod.categoryId === selectedCategoryId;
      if (!matchesCat) return false;

      if (showOnlyInStock && getRemainingStock(prod) <= 0) {
        return false;
      }

      if (showOnlyPriceIssues && !priceIssuesByProductId.has(prod.id)) {
        return false;
      }

      // Expiry filter
      if (showOnlyExpiring) {
        if (!prod.expiryDate) return false;
        const exp = new Date(prod.expiryDate);
        if (isNaN(exp.getTime())) return false;
        if (exp.getTime() - todayStartMs > 30 * 24 * 3600 * 1000) return false;
      }

      if (!query) return true;

      return (
        prod.name.toLowerCase().includes(query) ||
        prod.nameEn.toLowerCase().includes(query) ||
        prod.sku.toLowerCase().includes(query) ||
        prod.barcode.toLowerCase().includes(query)
      );
    });

    if (sortBy === 'default') return list;

    return [...list].sort((a, b) => {
      if (sortBy === 'lowest_stock') {
        return getRemainingStock(a) - getRemainingStock(b);
      }
      if (sortBy === 'price_asc') {
        return a.price - b.price;
      }
      return b.price - a.price;
    });
  }, [
    products,
    selectedCategoryId,
    deferredSearchQuery,
    showOnlyExpiring,
    showOnlyPriceIssues,
    showOnlyInStock,
    sortBy,
    priceIssuesByProductId,
    activeCartFilterKey,
    todayStartMs,
    getRemainingStock
  ]);

  const displayedProducts = useMemo(() => {
    return filteredProducts.slice(0, visibleCount);
  }, [filteredProducts, visibleCount]);

  // Listen for Bluetooth Barcode Scanner (HID Mode) while on Sale Screen
  useEffect(() => {
    bluetoothScanner.init({
      enabled: settings.bluetoothScannerEnabled ?? true
    });

    const unsubscribe = bluetoothScanner.onScan((payload: ScannedBarcodePayload) => {
      // Yield if a priority modal (Invoice Scan, Bluetooth Settings, or Quick New Barcode) is open
      if (bluetoothScanner.getActiveScope() !== null) return;
      handleScannedBarcode(payload.barcode, payload.speedMsPerChar);
    });

    return () => {
      unsubscribe();
    };
  }, [products, cartQtyByProductId, settings.bluetoothScannerEnabled, settings.bluetoothSoundFeedback, settings.bluetoothAutoAddToCart]);

  const showNafedSnackBar = useCallback((productName: string) => {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([30, 40, 30]);
    }
    playSound('error');
    setOutOfStockToast(
      isAr
        ? `نفذ - ${productName} ما بقاش`
        : isFr
        ? `Rupture de stock - ${productName}`
        : `Out of stock - ${productName}`
    );
    if (outOfStockTimerRef.current) window.clearTimeout(outOfStockTimerRef.current);
    outOfStockTimerRef.current = window.setTimeout(() => {
      setOutOfStockToast(null);
    }, 2800);
  }, [isAr, isFr]);

  const openBuyProductDialog = useCallback((prod: Product) => {
    setBuyModalProduct(prod);
    setBuyQtyInput('');
    setBuyPriceInput(String(prod.price));
    setBuyModalError(null);
    window.setTimeout(() => {
      buyInputRef.current?.focus();
    }, 60);
  }, []);

  const handleConfirmBuyProduct = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!buyModalProduct) return;

    const rawQty = parseFloat(buyQtyInput.replace(',', '.'));
    if (!Number.isFinite(rawQty) || rawQty <= 0) {
      setBuyModalError(
        isAr ? 'كتب الكمية' : isFr ? 'Saisissez la quantité' : 'Please enter quantity'
      );
      return;
    }

    const rawPrice = parseMoroccanNumber(buyPriceInput);
    if (!Number.isFinite(rawPrice) || rawPrice <= 0) {
      setBuyModalError(
        isAr ? 'كتب الثمن الصحيح' : isFr ? 'Saisissez un prix valide' : 'Please enter a valid price'
      );
      return;
    }

    if (isPriceBelowCost(rawPrice, buyModalProduct.costPrice)) {
      playSound('error');
      setBuyModalError(LOSS_SALE_ERROR_MSG);
      return;
    }

    const cleanQty = Number(rawQty.toFixed(2));
    const cleanPrice = Number(rawPrice.toFixed(4));

    adjustStock(
      buyModalProduct.id,
      cleanQty,
      isAr ? 'شراء سريع من شاشة البيع (شريت +)' : 'Quick restock from POS',
      'restock'
    );

    if (Math.abs(cleanPrice - buyModalProduct.price) > 0.001) {
      updateProduct(buyModalProduct.id, { price: cleanPrice });
      if (buyModalProduct.costPrice > 0 && cleanPrice <= buyModalProduct.costPrice) {
        recordPriceAlert({
          productId: buyModalProduct.id,
          productName: buyModalProduct.name,
          costPrice: buyModalProduct.costPrice,
          sellPrice: cleanPrice,
          type: cleanPrice < buyModalProduct.costPrice ? 'loss' : 'zero_profit'
        });
      } else {
        markPriceAlertFixed(buyModalProduct.id);
      }
    }

    if (settings.enableSoundEffects !== false) {
      playSound('success');
    }
    const updatedName = isAr ? buyModalProduct.name : buyModalProduct.nameEn || buyModalProduct.name;
    const newStock = Number((buyModalProduct.stock + cleanQty).toFixed(2));
    setBarcodeToast(
      isAr
        ? `✅ تزادت +${cleanQty} لـ ${updatedName} (المخزون: ${newStock} | الثمن: ${cleanPrice.toFixed(2)} ${currencySymbol})`
        : `✅ +${cleanQty} ${updatedName} (Stock: ${newStock} | Price: ${cleanPrice.toFixed(2)} ${currencySymbol})`
    );
    setTimeout(() => setBarcodeToast(null), 2800);
    setBuyModalProduct(null);
    setBuyQtyInput('');
    setBuyPriceInput('');
    setBuyModalError(null);
  };

  const openQuickFixModal = useCallback((issue: OldStockPriceIssue) => {
    setQuickFixIssue(issue);
    setQuickFixCostInput(String(issue.product.costPrice));
    setQuickFixPriceInput(String(issue.product.price));
  }, []);

  const handleConfirmQuickFix = (useSuggested = false) => {
    if (!quickFixIssue) return;
    const nextPrice = useSuggested
      ? quickFixIssue.suggestedPrice
      : Number(parseMoroccanNumber(quickFixPriceInput).toFixed(2));
    const nextCost = useSuggested
      ? quickFixIssue.suggestedCostPrice
      : Number(parseMoroccanNumber(quickFixCostInput).toFixed(2));

    if (isPriceBelowCost(nextPrice, nextCost)) {
      playSound('error');
      return;
    }

    updateProduct(quickFixIssue.product.id, {
      price: nextPrice,
      costPrice: nextCost
    });

    if (nextCost > 0 && nextPrice <= nextCost) {
      recordPriceAlert({
        productId: quickFixIssue.product.id,
        productName: quickFixIssue.product.name,
        costPrice: nextCost,
        sellPrice: nextPrice,
        type: nextPrice < nextCost ? 'loss' : 'zero_profit'
      });
    } else {
      markPriceAlertFixed(quickFixIssue.product.id);
    }

    if (settings.enableSoundEffects !== false) playSound('success');
    setBarcodeToast(
      isAr
        ? `✅ تم تصحيح ثمن "${quickFixIssue.product.name}" إلى ${nextPrice.toFixed(2)} ${currencySymbol}`
        : `✅ Updated "${quickFixIssue.product.name}" to ${nextPrice.toFixed(2)} ${currencySymbol}`
    );
    setTimeout(() => setBarcodeToast(null), 2800);
    setQuickFixIssue(null);
  };

  const handleFixAllLossProducts = () => {
    if (priceIssues.length === 0) return;
    let fixedCount = 0;
    for (const issue of priceIssues) {
      updateProduct(issue.product.id, {
        price: issue.suggestedPrice,
        costPrice: issue.suggestedCostPrice
      });
      markPriceAlertFixed(issue.product.id);
      fixedCount++;
    }
    if (settings.enableSoundEffects !== false) playSound('success');
    setBarcodeToast(
      isAr
        ? `🛠️ تم تصحيح ${fixedCount} منتوجات اللي فيهم خسارة بنجاح!`
        : `🛠️ Fixed ${fixedCount} loss-priced products successfully!`
    );
    setTimeout(() => setBarcodeToast(null), 3200);
    setShowOnlyPriceIssues(false);
  };

  const handleScannedBarcode = (code: string, _speedMs?: number) => {
    const clean = code.trim();
    const scaleParsed = parseScaleBarcode(clean, products, settings.scaleBarcodeConfig);
    if (scaleParsed?.product) {
      const targetProd = scaleParsed.product;
      const remaining = getRemainingStock(targetProd);
      if (remaining <= 0 || scaleParsed.quantity > remaining) {
        showNafedSnackBar(isAr ? targetProd.name : targetProd.nameEn || targetProd.name);
        return;
      }
      if (settings.bluetoothSoundFeedback !== false) {
        playSound('beep');
      }
      addToCart(targetProd, undefined, undefined, scaleParsed.quantity);
      setBarcodeToast(
        isAr
          ? `⚖️ الميزان: ${targetProd.name} (${targetProd.unitType === 'gram' ? scaleParsed.quantity : scaleParsed.quantity.toFixed(3)} ${
              targetProd.unitType === 'liter'
                ? 'لتر'
                : targetProd.unitType === 'gram'
                ? 'غ'
                : 'كغ'
            })`
          : `⚖️ Scale: ${targetProd.name} (${scaleParsed.quantity})`
      );
      setTimeout(() => setBarcodeToast(null), 2600);
      return;
    }

    const matched = products.find(
      (p) => p.barcode === clean || p.sku.toLowerCase() === clean.toLowerCase()
    );
    if (matched) {
      if (settings.bluetoothAutoAddToCart !== false) {
        if (getRemainingStock(matched) <= 0) {
          handleProductClick(matched);
          return;
        }
        if (settings.bluetoothSoundFeedback !== false) {
          playSound('beep');
        }
        handleProductClick(matched);
      } else {
        if (settings.bluetoothSoundFeedback !== false) {
          playSound('beep');
        }
        setSearchQuery(clean);
      }
      setBarcodeToast(
        isAr ? `🔊 بيب! تزادت للسلة: ${matched.name}` : isFr ? `🔊 Scanné: ${matched.name}` : `🔊 Scanned: ${matched.name}`
      );
      setTimeout(() => setBarcodeToast(null), 2500);
    } else {
      playSound('error');
      setBarcodeToast(
        isAr ? `🆕 سلعة جديدة — دخل اسمها و ثمنها (${clean})` : `🆕 New barcode: ${clean}`
      );
      setTimeout(() => setBarcodeToast(null), 2500);
      window.dispatchEvent(
        new CustomEvent('kadi:open-quick-new-barcode', {
          detail: { barcode: clean, sourceContext: 'pos' }
        })
      );
    }
  };

  const handleProductClick = useCallback((product: Product) => {
    const remaining = getRemainingStock(product);
    if (remaining <= 0) {
      showNafedSnackBar(isAr ? product.name : product.nameEn || product.name);
      return;
    }

    // Tactile haptic pulse + visual spring micro-feedback for tablet POS use
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(15);
    }
    setTappedProductId(product.id);
    if (tapTimerRef.current) window.clearTimeout(tapTimerRef.current);
    tapTimerRef.current = window.setTimeout(() => {
      setTappedProductId((curr) => (curr === product.id ? null : curr));
    }, 260);

    // If weighted / volumetric product (kg, gram, or liter), open digital scale modal
    if (product.unitType === 'kg' || product.unitType === 'gram' || product.unitType === 'liter') {
      setScaleProduct(product);
      return;
    }

    // If product has size variants or modifiers, open variant selection
    if (product.hasVariants || (product.availableModifiers && product.availableModifiers.length > 0)) {
      setVariantProduct(product);
      return;
    }

    // Otherwise add directly
    addToCart(product);
  }, [getRemainingStock, showNafedSnackBar, isAr, addToCart]);

  const handleEditProduct = useCallback((prod: Product) => {
    setEditingProduct(prod);
  }, []);

  const handleDeleteProduct = useCallback((prod: Product) => {
    setDeletingProduct(prod);
  }, []);

  const getUnitBadge = useCallback((unit?: string) => {
    switch (unit) {
      case 'kg':
        return t.unit_kg;
      case 'gram':
        return t.unit_gram;
      case 'liter':
        return t.unit_liter;
      case 'box':
        return t.unit_box;
      default:
        return t.unit_piece;
    }
  }, [t.unit_kg, t.unit_gram, t.unit_liter, t.unit_box, t.unit_piece]);

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-slate-100/60 dark:bg-slate-950/60 p-2 sm:p-2.5">
      {/* Barcode scanner toast */}
      {barcodeToast && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 bg-slate-900 text-white rounded-xl shadow-xl flex items-center gap-2 text-xs font-bold animate-in fade-in slide-in-from-top duration-150">
          <Zap className="w-3.5 h-3.5 text-emerald-400" />
          <span>{barcodeToast}</span>
        </div>
      )}

      {/* Out-of-stock red SnackBar */}
      {outOfStockToast && (
        <div
          role="alert"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 bg-red-600 text-white rounded-xl shadow-2xl border border-red-400/50 flex items-center gap-2 text-sm sm:text-base font-extrabold animate-in fade-in slide-in-from-bottom-3 duration-150 whitespace-nowrap max-w-[92vw] truncate"
        >
          <span>{outOfStockToast}</span>
        </div>
      )}

      {/* Compact Daily & Monthly Summary Strip — Clean iOS / iPhone Frosted Style */}
      <div className="mb-1.5 shrink-0">
        <div className="px-3 py-2 rounded-2xl bg-white/90 dark:bg-slate-900/85 backdrop-blur-md border border-slate-200/85 dark:border-slate-700/80 text-slate-900 dark:text-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold shadow-[0_2px_10px_rgba(15,23,42,0.05)]">
          <div className="flex flex-wrap items-center gap-2 tabular-nums">
            <span>
              📊 {isAr ? 'اليوم:' : 'Today:'}{' '}
              <strong className="font-black text-slate-950 dark:text-white">
                {todaySummary.total.toFixed(2)} {currencySymbol}
              </strong>
            </span>
            <span className="text-slate-300 dark:text-slate-700">|</span>
            <span>
              {isAr ? 'الربح:' : 'Profit:'}{' '}
              <strong className="font-black text-emerald-600 dark:text-emerald-400">
                {todaySummary.profit.toFixed(2)} {currencySymbol}
              </strong>
            </span>
            <span className="text-slate-300 dark:text-slate-700">|</span>
            <span>
              {isAr ? 'الكريدي:' : 'Credit:'}{' '}
              <strong className="font-black text-amber-600 dark:text-amber-400">
                {todaySummary.credit.toFixed(2)} {currencySymbol}
              </strong>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowMonthlySummary((prev) => !prev)}
            className={`px-2.5 py-1 rounded-xl border text-[10px] font-bold transition-colors shrink-0 ${
              showMonthlySummary
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                : 'bg-slate-100/90 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 border-slate-200/80 dark:border-slate-700'
            }`}
          >
            📅 {isAr ? 'شوف الفاتورة الشهرية' : 'Monthly Summary'}
          </button>
        </div>

        {showMonthlySummary && (
          <div className="mt-1.5 px-3 py-2.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/85 dark:border-slate-700/80 text-xs text-slate-800 dark:text-slate-100 flex flex-wrap items-center justify-between gap-2 shadow-[0_4px_14px_rgba(15,23,42,0.06)]">
            <span className="font-black text-slate-900 dark:text-white">
              📅 {isAr ? `فاتورة شهر ${monthlySummary.month}` : `Month ${monthlySummary.month}`}
            </span>
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold tabular-nums">
              <span>
                {isAr ? 'المبيعات:' : 'Sales:'} {monthlySummary.total.toFixed(2)} {currencySymbol}
              </span>
              <span className="text-emerald-600 dark:text-emerald-400">
                {isAr ? 'الربح:' : 'Profit:'} {monthlySummary.profit.toFixed(2)} {currencySymbol}
              </span>
              <span>
                {isAr ? 'عدد البيعات:' : 'Orders:'} {monthlySummary.count}
              </span>
              <span className="text-amber-600 dark:text-amber-400">
                {isAr ? 'مجموع الكريدي:' : 'Total Credit:'} {totalCreditDebt.toFixed(2)} {currencySymbol}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Compact Search & Narrow Single-Line Add-Product Strip */}
      <div className="flex items-center gap-1.5 mb-1.5 shrink-0">
        <div className="relative flex-1 min-w-[115px]">
          <Search className="absolute right-2.5 rtl:right-2.5 rtl:left-auto left-2.5 rtl:right-auto top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && searchQuery.trim()) {
                const rawQ = searchQuery.trim();
                const scaleParsed = parseScaleBarcode(rawQ, products, settings.scaleBarcodeConfig);
                if (scaleParsed?.product) {
                  e.preventDefault();
                  const remaining = getRemainingStock(scaleParsed.product);
                  if (remaining <= 0 || scaleParsed.quantity > remaining) {
                    showNafedSnackBar(isAr ? scaleParsed.product.name : scaleParsed.product.nameEn || scaleParsed.product.name);
                  } else {
                    addToCart(scaleParsed.product, undefined, undefined, scaleParsed.quantity);
                    if (settings.enableSoundEffects !== false) playSound('beep');
                  }
                  setSearchQuery('');
                  return;
                }
                const q = rawQ.toLowerCase();
                const exactMatch = products.find(
                  (p) => p.barcode.toLowerCase() === q || p.sku.toLowerCase() === q
                );
                const target = exactMatch || (filteredProducts.length === 1 ? filteredProducts[0] : null);
                if (target) {
                  e.preventDefault();
                  handleProductClick(target);
                  setSearchQuery('');
                  if (settings.enableSoundEffects !== false) playSound('beep');
                }
              } else if (e.key === 'Escape' && searchQuery) {
                setSearchQuery('');
              }
            }}
            placeholder={isAr ? `${t.search_placeholder} (/ أو F2)` : `${t.search_placeholder} (/ or F2)`}
            className="w-full h-8 py-1 ps-8 pe-11 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 text-slate-900 dark:text-white transition-all shadow-2xs"
          />
          <div className="absolute end-1 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="p-0.5 text-xs font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                title={isAr ? 'مسح البحث' : 'Clear search'}
              >
                ×
              </button>
            )}
            <button
              type="button"
              onClick={onOpenBarcodeScanner}
              className="p-1 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors"
              title={isAr ? 'مسح الباركود بالكاميرا' : 'Scan barcode with camera'}
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Narrow Compact Action Strip */}
        <div className="inline-flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setShowAddProductModal(true)}
            className="h-8 flex items-center justify-center gap-1 px-2 text-[11px] font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-2xs transition-all active:scale-95 whitespace-nowrap shrink-0"
            title={isAr ? 'إضافة سلعة جديدة بالاسم والثمن والصورة' : 'Add New Product'}
          >
            <PackagePlus className="w-3.5 h-3.5 shrink-0" />
            <span>{isAr ? '+ سلعة' : isFr ? '+ Prod.' : '+ Item'}</span>
          </button>

          <button
            type="button"
            onClick={() => setCurrentTab('customers')}
            className="h-8 flex items-center justify-center gap-1 px-2 text-[11px] font-extrabold bg-amber-500 hover:bg-amber-600 text-white rounded-lg shadow-2xs transition-all active:scale-95 whitespace-nowrap shrink-0"
            title={
              isAr
                ? `فتح دفتر الكريدي المغربي (مجموع الكريدي: ${totalCreditDebt.toFixed(2)} ${currencySymbol})`
                : `Open Moroccan Credit Ledger (${totalCreditDebt.toFixed(2)} ${currencySymbol})`
            }
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">{isAr ? 'الكريدي' : isFr ? 'Crédit' : 'Credit'}</span>
          </button>

          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('kadi:open-shop-ear-modal'))}
            className="relative h-8 flex items-center justify-center gap-1 px-2 text-[11px] font-extrabold bg-orange-500 hover:bg-orange-600 text-white rounded-lg shadow-2xs transition-all active:scale-95 whitespace-nowrap shrink-0"
            title={isAr ? 'ودن الحانوت — سجل سلعة سول عليها زبون وما لقيتهاش' : 'Shop Ear — Log Requested Item'}
          >
            <Ear className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden md:inline">{isAr ? 'ودن الحانوت' : 'Shop Ear'}</span>
            {activeShopEarCount > 0 && (
              <span className="px-1 py-0.2 rounded-full bg-slate-950 text-white text-[9px] font-black tabular-nums">
                {activeShopEarCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Live Search Quick Suggestion for Existing or Unlisted Bulk/Unit Sale */}
      {searchQuery.trim().length >= 2 && (
        <div className="mb-1.5 shrink-0">
          {filteredProducts.length > 0 ? (
            <button
              type="button"
              onClick={() => setMahaliModalTarget({ product: filteredProducts[0] })}
              className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-800 hover:bg-sky-50 dark:hover:bg-sky-950/40 text-right rtl:text-right text-xs font-extrabold text-slate-800 dark:text-slate-100 flex items-center justify-between gap-2 transition-colors"
            >
              <span>
                👉 {filteredProducts[0].name} —{' '}
                {isAr ? 'ورك للبيع بالعبار / الكيلو / اللتر / الحبة' : 'Sell by Abar / Kg / Liter'}
              </span>
              <Scale className="w-3.5 h-3.5 text-sky-600 shrink-0" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                setMahaliModalTarget({ product: null, initialName: searchQuery.trim() })
              }
              className="w-full px-3 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 hover:bg-amber-200/80 text-right rtl:text-right text-xs font-black text-amber-950 dark:text-amber-200 flex items-center justify-between gap-2 transition-colors"
            >
              <span>
                ➕ "{searchQuery.trim()}" {isAr ? 'مكايناش — ورك هنا: غتتسجل وتتباع بالعبار والوحدات' : 'not found — click to register & sell'}
              </span>
              <Plus className="w-3.5 h-3.5 shrink-0" />
            </button>
          )}
        </div>
      )}

      {/* Slim Single-Line Category Chips Strip */}
      <div className="mb-1.5 shrink-0">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {categories.map((cat) => {
            const isSelected = selectedCategoryId === cat.id;
            const catCount =
              cat.id === 'cat-all' ? products.length : (categoryCountsMap.get(cat.id) ?? 0);

            return (
              <div
                key={cat.id}
                onClick={() => setSelectedCategoryId(cat.id)}
                className={`relative h-8 flex items-center gap-1.5 px-2 rounded-lg border transition-all shrink-0 select-none overflow-hidden cursor-pointer ${
                  isSelected
                    ? 'border-emerald-600 bg-white dark:bg-slate-900 shadow-xs ring-1 ring-emerald-600/30'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <ProductImageThumb
                  src={cat.image}
                  alt={cat.name}
                  color={cat.color || '#059669'}
                  fallbackIcon={<Layers className="w-3 h-3" />}
                  className="w-5 h-5 object-cover rounded shrink-0 border border-slate-100 dark:border-slate-800"
                  fallbackClassName="w-5 h-5 rounded flex items-center justify-center text-white shrink-0 font-bold"
                />
                <span className={`text-[11px] font-bold whitespace-nowrap ${isSelected ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-800 dark:text-slate-200'}`}>
                  {isAr ? cat.name : (isFr ? (cat.nameEn || cat.name) : cat.nameEn)}
                </span>
                <span className="text-[10px] text-slate-400 font-semibold tabular-nums">
                  ({catCount})
                </span>

                {isSelected && cat.id !== 'cat-all' && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeletingCategory(cat);
                    }}
                    className="ms-0.5 p-0.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-colors"
                    title={isAr ? `إلغاء وحذف فئة ${cat.name}` : `Delete category ${cat.name}`}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}

          {/* Quick In-Stock Filter Chip */}
          <button
            type="button"
            onClick={() => setShowOnlyInStock((prev) => !prev)}
            className={`relative h-8 flex items-center gap-1 px-2 rounded-lg border transition-all shrink-0 select-none text-[11px] font-bold whitespace-nowrap ${
              showOnlyInStock
                ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-emerald-400'
            }`}
            title={isAr ? 'عرض السلع المتوفرة في المخزون فقط' : 'Show in-stock items only'}
          >
            <PackageCheck className="w-3 h-3" />
            <span>{isAr ? 'المتوفر فقط' : 'In Stock'}</span>
          </button>

          {/* Quick Expiry Filter Chip */}
          <button
            type="button"
            onClick={() => setShowOnlyExpiring((prev) => !prev)}
            className={`relative h-8 flex items-center gap-1 px-2 rounded-lg border transition-all shrink-0 select-none text-[11px] font-bold whitespace-nowrap ${
              showOnlyExpiring
                ? 'border-amber-500 bg-amber-500 text-white shadow-xs'
                : 'border-amber-200 dark:border-amber-800/80 bg-amber-50/70 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 hover:bg-amber-100/60'
            }`}
            title={isAr ? 'تصفية المنتجات المنتهية أو القريبة من انتهاء الصلاحية' : 'Filter Expiring Products'}
          >
            <Calendar className="w-3 h-3" />
            <span>{isAr ? 'الصلاحية' : 'Expiry'}</span>
            {expiringCount > 0 && (
              <span className={`px-1 rounded-full text-[9px] font-black ${showOnlyExpiring ? 'bg-white text-amber-700' : 'bg-amber-500 text-white'}`}>
                {expiringCount}
              </span>
            )}
          </button>

          {/* Negative / Loss Price Filter Chip */}
          {priceIssues.length > 0 && (
            <button
              type="button"
              onClick={() => setShowOnlyPriceIssues((prev) => !prev)}
              className={`relative h-8 flex items-center gap-1 px-2 rounded-lg border transition-all shrink-0 select-none text-[11px] font-extrabold whitespace-nowrap ${
                showOnlyPriceIssues
                  ? 'border-rose-600 bg-rose-600 text-white shadow-xs'
                  : 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100'
              }`}
              title={isAr ? 'عرض المنتجات اللي فيهم خسارة أو بلا ربح فقط' : 'Filter loss/zero-profit products'}
            >
              <AlertTriangle className="w-3 h-3" />
              <span>{isAr ? 'أثمنة سلبية' : 'Loss Price'}</span>
              <span className={`px-1 rounded-full text-[9px] font-black tabular-nums ${showOnlyPriceIssues ? 'bg-white text-rose-700' : 'bg-rose-600 text-white'}`}>
                {priceIssues.length}
              </span>
            </button>
          )}

          {/* Compact Sort Selector */}
          <div className="relative h-8 flex items-center shrink-0">
            <ArrowUpDown className="w-3 h-3 text-slate-400 absolute start-2 pointer-events-none" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              aria-label={isAr ? 'ترتيب المنتجات' : 'Sort products'}
              className="h-8 ps-6 pe-2 text-[11px] font-bold rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="default">{isAr ? 'الترتيب الافتراضي' : 'Default Sort'}</option>
              <option value="lowest_stock">{isAr ? 'الأقل مخزوناً' : 'Lowest Stock'}</option>
              <option value="price_asc">{isAr ? 'الأرخص أولاً' : 'Price: Low-High'}</option>
              <option value="price_desc">{isAr ? 'الأغلى أولاً' : 'Price: High-Low'}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Bulk Fix Negative / Loss Prices Action Bar on Sales Screen */}
      {priceIssues.length > 0 && (
        <div className="mb-1.5 shrink-0 px-2.5 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/45 border border-rose-300 dark:border-rose-800/80 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-rose-800 dark:text-rose-200">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
            <span>
              {isAr
                ? `كاين ${priceIssues.length} منتج بأثمنة فيها خسارة أو بلا ربح`
                : `${priceIssues.length} products selling at loss or zero profit`}
            </span>
          </div>
          <button
            type="button"
            onClick={handleFixAllLossProducts}
            className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black flex items-center gap-1 shadow-2xs transition-all active:scale-95 whitespace-nowrap"
          >
            <Wrench className="w-3 h-3 shrink-0" />
            <span>
              {isAr
                ? '🛠️ صحح جميع المنتجات اللي فيهم خسارة'
                : `Fix All Loss Products (${priceIssues.length})`}
            </span>
          </button>
        </div>
      )}

      {/* Quick Weekly Top 5 Best-Selling Products Dashboard Widget */}
      <WeeklyTopProductsWidget onQuickAddProduct={handleProductClick} />

      {/* Products Grid */}
      <div className="flex-1 overflow-y-auto pr-1 rtl:pr-0 rtl:pl-1 pb-20 lg:pb-2">
        {filteredProducts.length === 0 ? (
          products.length === 0 && !searchQuery.trim() ? (
            <div className="flex flex-col items-center justify-center h-64 text-center p-6 text-slate-500 dark:text-slate-400">
              <Layers className="w-10 h-10 mb-2.5 stroke-1.5 text-slate-300 dark:text-slate-600" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                {isAr
                  ? 'المخزون فارغ حالياً — أضف أول سلعة للبدء بالبيع'
                  : isFr
                  ? 'Catalogue vide — ajoutez votre premier article'
                  : 'Store is empty — add your first product'}
              </p>
              <p className="text-xs text-slate-400 mt-1 max-w-xs">
                {isAr
                  ? 'ابدأ بإضافة منتجاتك بالباركود أو الاسم وستحفظ محلياً فوراً'
                  : isFr
                  ? 'Ajoutez vos articles par code-barres ou par nom'
                  : 'Add products by barcode or name to get started'}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddProductModal(true)}
                  className="px-4 py-2.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs flex items-center gap-1.5 transition-all active:scale-95"
                >
                  <PackagePlus className="w-4 h-4" />
                  <span>{isAr ? 'إضافة منتوج جديد' : isFr ? 'Ajouter un produit' : 'Add Product'}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-64 text-center p-6 text-slate-400">
              <Search className="w-8 h-8 mb-2 stroke-1 text-slate-300 dark:text-slate-600" />
              <p className="text-sm font-semibold">{isAr ? 'لا توجد منتجات مطابقة للبحث' : isFr ? 'Aucun article trouvé' : 'No matching products'}</p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                <button
                  onClick={() => setShowAddProductModal(true)}
                  className="px-3.5 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs flex items-center gap-1.5 transition-all active:scale-95"
                >
                  <PackagePlus className="w-3.5 h-3.5" />
                  <span>{isAr ? 'إضافة هذا الصنف الآن' : 'Add Item Now'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    window.dispatchEvent(
                      new CustomEvent('kadi:open-shop-ear-modal', {
                        detail: { initialQuery: searchQuery.trim() }
                      })
                    )
                  }
                  className="px-3.5 py-2 text-xs font-bold bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl shadow-xs flex items-center gap-1.5 transition-all active:scale-95"
                >
                  <Ear className="w-3.5 h-3.5" />
                  <span>{isAr ? 'سجلها في ودن الحانوت' : 'Log in Shop Ear'}</span>
                </button>
              </div>
            </div>
          )
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-3">
            {displayedProducts.map((prod) => (
              <ProductGridCard
                key={prod.id}
                prod={prod}
                remainingStock={getRemainingStock(prod)}
                todayStartMs={todayStartMs}
                isAr={isAr}
                isFr={isFr}
                currencySymbol={currencySymbol}
                stockOutLabel={t.stock_out}
                costLabel={t.cost}
                isJustTapped={tappedProductId === prod.id}
                tberkika={tberkikaByProductId.get(prod.id)}
                priceIssue={priceIssuesByProductId.get(prod.id)}
                getUnitBadge={getUnitBadge}
                onCardClick={handleProductClick}
                onEdit={handleEditProduct}
                onDelete={handleDeleteProduct}
                onQuickFix={openQuickFixModal}
                onBuy={openBuyProductDialog}
              />
            ))}

            {/* Load More Button for 2,000+ products */}
            {filteredProducts.length > visibleCount && (
              <div className="col-span-full py-4 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + 36)}
                  className="px-6 py-2.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs shadow-2xs transition-all active:scale-95 inline-flex items-center gap-2"
                >
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                  <span>
                    {isAr
                      ? `عرض المزيد (+36 صنف) - يُعرض الآن ${displayedProducts.length} من أصل ${filteredProducts.length} منتج`
                      : `Load More (+36) - Showing ${displayedProducts.length} of ${filteredProducts.length}`}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Desktop Bottom Quick Bar inside Main POS View (lg+) */}
      <div className="hidden lg:flex items-center justify-between gap-3 pt-2 mt-1 border-t border-slate-200/80 dark:border-slate-800/80 shrink-0">
        <div className="text-xs text-slate-500 dark:text-slate-400 font-semibold tabular-nums flex items-center gap-2">
          <span>
            {isAr
              ? `${displayedProducts.length} من ${filteredProducts.length} سلعة`
              : `${displayedProducts.length} of ${filteredProducts.length} items`}
          </span>
          <span aria-hidden="true">·</span>
          <span>{isAr ? 'البيع السريع' : 'Quick Sale'}</span>
        </div>

        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent('kadi:open-price-checker'))}
          className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-black flex items-center gap-2 shadow-2xs transition-colors active:scale-95 whitespace-nowrap shrink-0"
        >
          <Tag className="w-4 h-4 shrink-0" />
          <span>{isAr ? 'شحال الثمن' : isFr ? 'Vérifier le prix' : 'Price Check'}</span>
        </button>
      </div>

      {/* Digital Scale Modal for kg / gram / liter */}
      {scaleProduct && (
        <ScaleModal
          product={scaleProduct}
          remainingStock={getRemainingStock(scaleProduct)}
          onClose={() => setScaleProduct(null)}
          onConfirm={(qty) => {
            const remaining = getRemainingStock(scaleProduct);
            if (remaining <= 0 || qty > remaining) {
              showNafedSnackBar(isAr ? scaleProduct.name : scaleProduct.nameEn || scaleProduct.name);
              return;
            }
            addToCart(scaleProduct, undefined, undefined, qty);
          }}
        />
      )}

      {/* Variant Modal */}
      {variantProduct && (
        <VariantModal
          product={variantProduct}
          onClose={() => setVariantProduct(null)}
          onConfirm={(varId, mods) => {
            if (getRemainingStock(variantProduct) <= 0) {
              showNafedSnackBar(isAr ? variantProduct.name : variantProduct.nameEn || variantProduct.name);
              return;
            }
            addToCart(variantProduct, varId, mods);
          }}
        />
      )}

      {/* Quick Purchase / Restock Modal ("شريت +") */}
      {buyModalProduct && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setBuyModalProduct(null)}
        >
          <form
            onSubmit={handleConfirmBuyProduct}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4 animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {isAr
                    ? `شريت ${buyModalProduct.name}`
                    : isFr
                    ? `Achat : ${buyModalProduct.nameEn || buyModalProduct.name}`
                    : `Restock ${buyModalProduct.nameEn || buyModalProduct.name}`}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  {isAr ? `المخزون الحالي: ${buyModalProduct.stock}` : `Current stock: ${buyModalProduct.stock}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBuyModalProduct(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                {isAr
                  ? 'شحال شريتي؟ - الكمية'
                  : isFr
                  ? 'Quantité achetée ?'
                  : 'Quantity purchased?'}
              </label>
              <input
                ref={buyInputRef}
                type="number"
                step={
                  buyModalProduct.unitType === 'kg' || buyModalProduct.unitType === 'liter'
                    ? '0.1'
                    : buyModalProduct.unitType === 'gram'
                    ? '1'
                    : '1'
                }
                min="0.01"
                value={buyQtyInput}
                onChange={(e) => {
                  setBuyQtyInput(e.target.value);
                  if (buyModalError) setBuyModalError(null);
                }}
                placeholder={isAr ? 'مثلاً: 10' : 'e.g. 10'}
                className="w-full px-3.5 py-2.5 text-base font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 tabular-nums"
              />
              <div className="flex items-center gap-1.5 mt-2">
                {[5, 10, 20, 50].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      const curr = parseFloat(buyQtyInput) || 0;
                      setBuyQtyInput(String(curr + preset));
                      if (buyModalError) setBuyModalError(null);
                    }}
                    className="flex-1 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 border border-slate-200 dark:border-slate-700 text-xs font-extrabold text-slate-700 dark:text-slate-200 tabular-nums"
                  >
                    +{preset}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  {isAr
                    ? `الثمن الجديد (${currencySymbol})`
                    : isFr
                    ? `Nouveau prix (${currencySymbol})`
                    : `New Price (${currencySymbol})`}
                </label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-[11px] font-extrabold text-amber-900 dark:text-amber-200 tabular-nums">
                    {isAr
                      ? `الشراء: ${(buyModalProduct.costPrice || 0).toFixed(2)} ${currencySymbol}`
                      : `Achat: ${(buyModalProduct.costPrice || 0).toFixed(2)} ${currencySymbol}`}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {isAr
                      ? `الحالي: ${buyModalProduct.price.toFixed(2)} ${currencySymbol}`
                      : `Actuel: ${buyModalProduct.price.toFixed(2)} ${currencySymbol}`}
                  </span>
                </div>
              </div>
              <input
                type="text"
                inputMode="decimal"
                value={buyPriceInput}
                onChange={(e) => {
                  setBuyPriceInput(sanitizeDecimalInput(e.target.value));
                  if (buyModalError) setBuyModalError(null);
                }}
                placeholder={String(buyModalProduct.price)}
                className={`w-full px-3.5 py-2.5 text-base font-bold rounded-xl border bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 tabular-nums ${
                  isPriceBelowCost(parseMoroccanNumber(buyPriceInput), buyModalProduct.costPrice)
                    ? 'border-rose-600 focus:ring-rose-500 text-rose-700 dark:text-rose-300'
                    : 'border-slate-300 dark:border-slate-700 focus:ring-emerald-500'
                }`}
              />
            </div>

            {(buyModalError ||
              isPriceBelowCost(parseMoroccanNumber(buyPriceInput), buyModalProduct.costPrice)) && (
              <div
                role="alert"
                className="px-3.5 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-black flex items-center gap-2 shadow-sm"
              >
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  {isPriceBelowCost(parseMoroccanNumber(buyPriceInput), buyModalProduct.costPrice)
                    ? LOSS_SALE_ERROR_MSG
                    : buyModalError}
                </span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setBuyModalProduct(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {isAr ? 'إلغاء' : isFr ? 'Annuler' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={isPriceBelowCost(parseMoroccanNumber(buyPriceInput), buyModalProduct.costPrice)}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs font-extrabold shadow-sm transition-all active:scale-95"
              >
                {isAr ? 'زيد' : isFr ? 'Ajouter' : 'Add'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Item / Product Modal */}
      <AddProductModal
        isOpen={showAddProductModal}
        onClose={() => setShowAddProductModal(false)}
        defaultCategoryId={selectedCategoryId}
        onProductAdded={(newProd) => {
          setSelectedCategoryId('cat-all');
          setSearchQuery('');
          setBarcodeToast(isAr ? `✅ تمت إضافة سلعة "${newProd.name}" بنجاح!` : `Item "${newProd.name}" added successfully!`);
          setTimeout(() => setBarcodeToast(null), 3000);
        }}
        onAddedAndAddToCart={(createdProduct) => {
          handleProductClick(createdProduct);
        }}
      />

      {/* Edit Product Modal (تعديل الاسم والثمن والمميزة والصورة) */}
      <EditProductModal
        product={editingProduct}
        isOpen={!!editingProduct}
        onClose={() => setEditingProduct(null)}
      />

      {/* Delete Product Confirmation Modal (واش متأكد باغي تمسح) */}
      <DeleteConfirmModal
        product={deletingProduct}
        isOpen={!!deletingProduct}
        onClose={() => setDeletingProduct(null)}
        onConfirm={(id) => deleteProduct(id)}
      />

      {/* Quick Negative / Loss Price Correction Modal */}
      {quickFixIssue && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setQuickFixIssue(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4 animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  {isAr
                    ? `تصحيح ثمن: ${quickFixIssue.product.name}`
                    : `Fix Price: ${quickFixIssue.product.name}`}
                </h3>
                <p className="text-xs font-bold text-rose-600 dark:text-rose-400 mt-0.5">
                  {quickFixIssue.message}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQuickFixIssue(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? `ثمن الشراء (${currencySymbol})` : `Cost (${currencySymbol})`}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={quickFixCostInput}
                  onChange={(e) => setQuickFixCostInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono font-bold text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? `ثمن البيع (${currencySymbol})` : `Sell Price (${currencySymbol})`}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={quickFixPriceInput}
                  onChange={(e) => setQuickFixPriceInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono font-bold text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <PriceAlertAdvisor
              costPrice={parseMoroccanNumber(quickFixCostInput)}
              sellPrice={parseMoroccanNumber(quickFixPriceInput)}
              currencySymbol={currencySymbol}
              isAr={isAr}
              onApplyChoice={(patch) => {
                if (typeof patch.price === 'number') setQuickFixPriceInput(String(patch.price));
                if (typeof patch.costPrice === 'number') setQuickFixCostInput(String(patch.costPrice));
              }}
            />

            {isPriceBelowCost(
              parseMoroccanNumber(quickFixPriceInput),
              parseMoroccanNumber(quickFixCostInput)
            ) && (
              <div
                role="alert"
                className="px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-black flex items-center gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{LOSS_SALE_ERROR_MSG}</span>
              </div>
            )}

            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleConfirmQuickFix(true)}
                className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-sm transition-all active:scale-95"
              >
                {isAr
                  ? `✅ نعم، صحح تلقائياً (${quickFixIssue.fixLabel})`
                  : `✅ Auto-Fix (${quickFixIssue.fixLabel})`}
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isPriceBelowCost(
                    parseMoroccanNumber(quickFixPriceInput),
                    parseMoroccanNumber(quickFixCostInput)
                  )}
                  onClick={() => handleConfirmQuickFix(false)}
                  className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 disabled:opacity-45 text-white text-xs font-extrabold transition-colors"
                >
                  {isAr ? 'حفظ الأثمنة المكتوبة' : 'Save Entered Prices'}
                </button>
                <button
                  type="button"
                  onClick={() => setQuickFixIssue(null)}
                  className="px-4 min-h-[40px] py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Category Modal (إضافة وإدارة الأصناف) */}
      <AddCategoryModal
        isOpen={showAddCategoryModal}
        onClose={() => setShowAddCategoryModal(false)}
        initialTab="create"
        onCategoryCreated={(cat) => {
          setSelectedCategoryId(cat.id);
          setBarcodeToast(
            isAr
              ? `✅ تمت إضافة صنف "${cat.name}" بنجاح!`
              : `Category "${cat.name}" added successfully!`
          );
          setTimeout(() => setBarcodeToast(null), 3000);
        }}
      />

      {/* Delete Category Confirmation Modal */}
      {deletingCategory && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs"
          onClick={() => setDeletingCategory(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                  {isAr ? 'حذف الفئة / الصنف' : 'Delete Category'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                  {isAr
                    ? `هل أنت متأكد من حذف فئة "${deletingCategory.name}"؟ سيتم نقل منتجاتها (${categoryCountsMap.get(deletingCategory.id) ?? 0} منتج) تلقائياً إلى فئة أخرى.`
                    : `Delete category "${deletingCategory.name}"? ${categoryCountsMap.get(deletingCategory.id) ?? 0} products will be safely moved.`}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeletingCategory(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteCategory(deletingCategory.id);
                  setSelectedCategoryId('cat-all');
                  setDeletingCategory(null);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-xs"
              >
                {isAr ? 'تأكيد الحذف' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mahali Quick Unit / Abar / Kilo / Liter Sale Modal */}
      <MahaliUnitSellModal
        isOpen={!!mahaliModalTarget}
        product={mahaliModalTarget?.product}
        initialName={mahaliModalTarget?.initialName}
        onClose={() => setMahaliModalTarget(null)}
        onSaleComplete={(msg) => {
          setBarcodeToast(msg);
          setTimeout(() => setBarcodeToast(null), 3200);
          setSearchQuery('');
        }}
      />
    </div>
  );
};
