import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  ArrowDownUp,
  Check,
  Cloud,
  LogIn,
  LogOut,
  Minus,
  Moon,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  Sun,
  Trash2,
  X
} from 'lucide-react';
import {
  auth,
  consumeGoogleRedirectResult,
  signInWithGoogleForFirestore,
  signOutFromFirestore
} from '../firebase';
import heroDisplayImg from '../assets/images/hero_storefront_display_1796573053298.jpg';
import {
  fetchPublicStorefrontCatalog,
  formatUnitLabel,
  publishCatalogSnapshot,
  resolveOwnerKadiPosDocId,
  subscribeOwnerKadiPosCatalog,
  subscribePublicStorefrontCatalog
} from './catalogService';
import { ProductImage } from './ProductImage';
import { CartSelectionItem, StorefrontCatalog, StorefrontProduct } from './types';

type SortOrder = 'default' | 'price_asc' | 'price_desc' | 'stock_desc';

export const WebsiteApp: React.FC = () => {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof document !== 'undefined') {
      return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    }
    return 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.setAttribute('dir', 'rtl');
    root.setAttribute('lang', 'ar');
  }, [theme]);

  const requestedStoreId = useMemo(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    return params.get('store') || params.get('catalog') || null;
  }, []);

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [catalog, setCatalog] = useState<StorefrontCatalog | null>(null);
  const [publicCatalogTimestamp, setPublicCatalogTimestamp] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishNotice, setPublishNotice] = useState<string | null>(null);

  // Filters & search
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [onlyInStock, setOnlyInStock] = useState<boolean>(false);
  const [sortOrder, setSortOrder] = useState<SortOrder>('default');

  // Product Detail Modal & Cart Drawer
  const [activeProduct, setActiveProduct] = useState<StorefrontProduct | null>(null);
  const [detailQty, setDetailQty] = useState<number>(1);
  const [cart, setCart] = useState<CartSelectionItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [orderCopied, setOrderCopied] = useState(false);

  const lastAutoPublishedTsRef = useRef<number>(0);

  // Handle Google redirect sign-in completion if popup was blocked
  useEffect(() => {
    void consumeGoogleRedirectResult();
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Load catalog from Firestore:
  // 1) If signed in with a verified Google account that owns a kadi_pos store, subscribe live to kadi_pos/{docId}.
  // 2) Otherwise (and initially for all visitors), read from public_catalog in Firestore.
  useEffect(() => {
    if (!authReady) return;
    let active = true;
    let unsubFirestore: (() => void) | null = null;

    const loadCatalog = async () => {
      setLoading(true);
      setErrorMessage(null);

      try {
        if (firebaseUser && firebaseUser.emailVerified) {
          const ownerDocId = await resolveOwnerKadiPosDocId(firebaseUser);
          if (!active) return;

          if (ownerDocId) {
            // Also inspect existing public_catalog to know whether it needs sync
            const existingPub = await fetchPublicStorefrontCatalog(requestedStoreId);
            if (active && existingPub) {
              setPublicCatalogTimestamp(existingPub.sourceLastUpdated || 0);
            }

            unsubFirestore = subscribeOwnerKadiPosCatalog(
              ownerDocId,
              (liveCatalog) => {
                if (!active) return;
                setCatalog(liveCatalog);
                setLoading(false);
              },
              (err) => {
                if (!active) return;
                setErrorMessage(err.message);
                setLoading(false);
              }
            );
            return;
          }
        }

        // Public visitor mode: read published storefront catalog from Firestore
        const publicData = await fetchPublicStorefrontCatalog(requestedStoreId);
        if (!active) return;
        setCatalog(publicData);
        setPublicCatalogTimestamp(publicData?.sourceLastUpdated || 0);
        setLoading(false);

        if (publicData?.catalogId) {
          unsubFirestore = subscribePublicStorefrontCatalog(
            publicData.catalogId,
            (updated) => {
              if (!active) return;
              if (updated && updated.isPublished) {
                setCatalog(updated);
                setPublicCatalogTimestamp(updated.sourceLastUpdated || 0);
              }
            },
            () => {
              // Keep already-loaded snapshot if realtime subscription fails
            }
          );
        }
      } catch (err) {
        if (!active) return;
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'تعذر قراءة المنتجات من Firestore. تأكد من الاتصال بالإنترنت.'
        );
        setLoading(false);
      }
    };

    void loadCatalog();

    return () => {
      active = false;
      if (unsubFirestore) unsubFirestore();
    };
  }, [authReady, firebaseUser, requestedStoreId]);

  const handlePublishCatalog = useCallback(
    async (silent = false) => {
      if (!firebaseUser || !catalog || !catalog.ownerUid) return;
      if (catalog.ownerUid !== firebaseUser.uid) return;
      setPublishing(true);
      try {
        await publishCatalogSnapshot({
          user: firebaseUser,
          catalog,
          catalogId: requestedStoreId || 'main'
        });
        setPublicCatalogTimestamp(catalog.sourceLastUpdated || Date.now());
        lastAutoPublishedTsRef.current = catalog.sourceLastUpdated || Date.now();
        if (!silent) {
          setPublishNotice('تم تحديث الكتالوج العام بنجاح ليشاهده جميع الزوار');
          window.setTimeout(() => setPublishNotice(null), 4000);
        }
      } catch (err) {
        if (!silent) {
          setErrorMessage(
            err instanceof Error ? err.message : 'تعذر نشر الكتالوج العام في Firestore'
          );
        }
      } finally {
        setPublishing(false);
      }
    },
    [firebaseUser, catalog, requestedStoreId]
  );

  // Debounced auto-sync to public_catalog ONLY when owner is viewing & sourceLastUpdated changed
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified || !catalog) return;
    if (!catalog.ownerUid || catalog.ownerUid !== firebaseUser.uid) return;
    if (catalog.products.length === 0) return;

    const sourceTs = catalog.sourceLastUpdated || 0;
    if (sourceTs <= publicCatalogTimestamp || sourceTs === lastAutoPublishedTsRef.current) {
      return;
    }

    const timer = window.setTimeout(() => {
      lastAutoPublishedTsRef.current = sourceTs;
      void handlePublishCatalog(true);
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [firebaseUser, catalog, publicCatalogTimestamp, handlePublishCatalog]);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setErrorMessage(null);
    try {
      await signInWithGoogleForFirestore();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر تسجيل الدخول عبر Google';
      if (msg !== 'auth/popup-closed-by-user') {
        setErrorMessage(msg);
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOutFromFirestore();
    } finally {
      setAuthBusy(false);
    }
  };

  const categoryNameMap = useMemo(() => {
    const map = new Map<string, string>();
    (catalog?.categories || []).forEach((c) => {
      map.set(c.id, c.name);
    });
    return map;
  }, [catalog]);

  const filteredProducts = useMemo(() => {
    const list = catalog?.products || [];
    const q = searchQuery.trim().toLowerCase();

    const filtered = list.filter((p) => {
      if (selectedCategoryId !== 'all' && p.categoryId !== selectedCategoryId) {
        return false;
      }
      if (onlyInStock && p.stock <= 0) {
        return false;
      }
      if (q) {
        const catName = (categoryNameMap.get(p.categoryId) || '').toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          (p.nameEn || '').toLowerCase().includes(q) ||
          catName.includes(q)
        );
      }
      return true;
    });

    if (sortOrder === 'price_asc') {
      return [...filtered].sort((a, b) => a.price - b.price);
    }
    if (sortOrder === 'price_desc') {
      return [...filtered].sort((a, b) => b.price - a.price);
    }
    if (sortOrder === 'stock_desc') {
      return [...filtered].sort((a, b) => b.stock - a.stock);
    }
    return filtered;
  }, [catalog, searchQuery, selectedCategoryId, onlyInStock, sortOrder, categoryNameMap]);

  const storeStats = useMemo(() => {
    const all = catalog?.products || [];
    const inStockCount = all.filter((p) => p.stock > 0).length;
    const totalUnits = all.reduce((sum, p) => sum + Math.max(0, p.stock || 0), 0);
    const categoriesCount = (catalog?.categories || []).length;
    return {
      totalProducts: all.length,
      inStockCount,
      totalUnits,
      categoriesCount
    };
  }, [catalog]);

  const addToCart = (product: StorefrontProduct, qty = 1) => {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const idx = prev.findIndex((item) => item.product.id === product.id);
      if (idx >= 0) {
        const next = [...prev];
        const newQty = Math.min(product.stock, Number((next[idx].quantity + qty).toFixed(3)));
        next[idx] = { ...next[idx], quantity: newQty };
        return next;
      }
      return [...prev, { product, quantity: Math.min(product.stock, qty) }];
    });
  };

  const updateCartItemQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id !== productId) return item;
          const nextQty = Number((item.quantity + delta).toFixed(3));
          if (nextQty <= 0) return null;
          return {
            ...item,
            quantity: Math.min(item.product.stock, nextQty)
          };
        })
        .filter((x): x is CartSelectionItem => x !== null)
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const cartTotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    [cart]
  );

  const currency = catalog?.currency || 'د.م';
  const storeName = catalog?.storeName || 'متجر كادي';

  const buildOrderText = () => {
    const lines = cart.map(
      (item, idx) =>
        `${idx + 1}. ${item.product.name} — ${item.quantity} ${formatUnitLabel(
          item.product.unitType
        )} × ${item.product.price.toFixed(2)} = ${(item.product.price * item.quantity).toFixed(
          2
        )} ${currency}`
    );
    const header = `طلب جديد من موقع ${storeName}`;
    const customerBlock = [
      customerName.trim() ? `الاسم: ${customerName.trim()}` : '',
      customerPhone.trim() ? `الهاتف: ${customerPhone.trim()}` : '',
      customerAddress.trim() ? `العنوان: ${customerAddress.trim()}` : ''
    ]
      .filter(Boolean)
      .join('\n');

    return [
      header,
      '---',
      ...lines,
      '---',
      `المجموع الإجمالي: ${cartTotal.toFixed(2)} ${currency}`,
      customerBlock
    ]
      .filter(Boolean)
      .join('\n');
  };

  const handleCopyOrder = async () => {
    try {
      await navigator.clipboard.writeText(buildOrderText());
      setOrderCopied(true);
      window.setTimeout(() => setOrderCopied(false), 2500);
    } catch {
      // Clipboard blocked in sandboxed context
    }
  };

  const whatsappOrderHref = useMemo(() => {
    const rawPhone = (catalog?.storePhone || '').replace(/[^0-9]/g, '');
    if (!rawPhone || cart.length === 0) return null;
    const normalizedPhone = rawPhone.startsWith('0') ? `212${rawPhone.slice(1)}` : rawPhone;
    const text = encodeURIComponent(buildOrderText());
    return `https://wa.me/${normalizedPhone}?text=${text}`;
  }, [catalog?.storePhone, cart, customerName, customerPhone, customerAddress, storeName, currency, cartTotal]);

  const isOwnerSession = Boolean(
    firebaseUser &&
      firebaseUser.emailVerified &&
      catalog?.ownerUid &&
      catalog.ownerUid === firebaseUser.uid
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAF8] dark:bg-slate-950 text-stone-900 dark:text-slate-100 font-sans">
      {/* Top Bar strictly following 3-zone contract */}
      <header className="sticky top-0 z-40 bg-[#FAFAF8]/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-stone-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#hero"
            className="text-lg sm:text-xl font-extrabold tracking-tight text-stone-900 dark:text-white whitespace-nowrap shrink-0"
          >
            {storeName}
          </a>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-stone-600 dark:text-slate-300">
            <a
              href="#hero"
              className="hover:text-stone-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              الرئيسية
            </a>
            <a
              href="#products"
              className="hover:text-stone-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              المنتجات
            </a>
            <a
              href="#categories"
              className="hover:text-stone-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              الأقسام
            </a>
            <a
              href="#store-footer"
              className="hover:text-stone-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              معلومات المتجر
            </a>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span>الطلبية</span>
              <span className="font-mono tabular-nums">({cartCount})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {/* Hero Section */}
        <section id="hero" className="border-b border-stone-200 dark:border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center gap-5">
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  كتالوج المتجر المباشر · متزامن مع Firestore
                </p>
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-tight tracking-tight text-stone-900 dark:text-white [text-wrap:balance]">
                  جميع منتجات {storeName} بالصور والأثمنة والكمية المتوفرة
                </h1>
                <p className="text-base text-stone-600 dark:text-slate-300 leading-relaxed max-w-xl">
                  تصفح المنتجات المعروضة مباشرة من مخزون المحل، وتأكد من الثمن والكمية المتبقية في الوقت الحقيقي قبل تأكيد طلبك.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <a
                    href="#products"
                    className="px-6 py-3 rounded-lg bg-stone-900 hover:bg-stone-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950 text-sm font-bold transition-colors whitespace-nowrap shrink-0"
                  >
                    تصفح المنتجات
                  </a>
                  {!firebaseUser ? (
                    <button
                      type="button"
                      onClick={handleGoogleSignIn}
                      disabled={authBusy}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-stone-100 dark:hover:bg-slate-800 text-stone-800 dark:text-slate-100 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                    >
                      <LogIn className="w-4 h-4 shrink-0" />
                      <span>{authBusy ? 'جاري الدخول...' : 'ربط حساب المتجر'}</span>
                    </button>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      {isOwnerSession && (
                        <button
                          type="button"
                          onClick={() => handlePublishCatalog(false)}
                          disabled={publishing}
                          className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-emerald-600/40 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                        >
                          <RefreshCw
                            className={`w-4 h-4 shrink-0 ${publishing ? 'animate-spin' : ''}`}
                          />
                          <span>{publishing ? 'جاري التحديث...' : 'تحديث الكتالوج للزوار'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleSignOut}
                        disabled={authBusy}
                        className="inline-flex items-center gap-2 px-4 py-3 rounded-lg border border-stone-300 dark:border-slate-700 text-stone-700 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800 text-sm font-medium transition-colors whitespace-nowrap shrink-0"
                      >
                        <LogOut className="w-4 h-4 shrink-0" />
                        <span>خروج</span>
                      </button>
                    </div>
                  )}
                </div>

                {publishNotice && (
                  <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
                    {publishNotice}
                  </p>
                )}
              </div>

              <div className="lg:col-span-6">
                <div className="relative h-64 sm:h-80 lg:h-full min-h-[280px] rounded-xl overflow-hidden border border-stone-200 dark:border-slate-800 bg-stone-100 dark:bg-slate-900">
                  <img
                    src={heroDisplayImg}
                    alt={`عرض منتجات ${storeName}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent flex items-end p-6">
                    <div className="text-white">
                      <p className="text-xs text-stone-200 mb-1">
                        {catalog?.storeAddress || 'عرض مباشر من قاعدة بيانات Firestore'}
                      </p>
                      <p className="text-lg font-bold">
                        {storeStats.totalProducts > 0
                          ? `${storeStats.totalProducts} منتج معروض الآن`
                          : 'منتجات محدثة من التطبيق مباشرة'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Clean full-width KPI strip below hero split */}
            <div className="mt-10 pt-8 border-t border-stone-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-6">
              <div>
                <p className="text-xs text-stone-500 dark:text-slate-400">إجمالي المنتجات</p>
                <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-stone-900 dark:text-white">
                  {storeStats.totalProducts}
                </p>
              </div>
              <div>
                <p className="text-xs text-stone-500 dark:text-slate-400">متوفرة حالياً</p>
                <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  {storeStats.inStockCount}
                </p>
              </div>
              <div>
                <p className="text-xs text-stone-500 dark:text-slate-400">إجمالي الكميات بالمخزون</p>
                <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-stone-900 dark:text-white">
                  {Number(storeStats.totalUnits.toFixed(1))}
                </p>
              </div>
              <div>
                <p className="text-xs text-stone-500 dark:text-slate-400">الأقسام</p>
                <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-stone-900 dark:text-white">
                  {storeStats.categoriesCount}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Products & Category Filter Section */}
        <section id="products" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-white">
                كتالوج المنتجات
              </h2>
              <p className="mt-1 text-sm text-stone-600 dark:text-slate-400">
                كل منتج يعرض التصويرة، الثمن الحالي، والكمية المتوفرة في المخزون.
              </p>
            </div>

            {/* Search & Sort Controls */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-4 h-4 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث عن منتج..."
                  aria-label="ابحث عن منتج"
                  className="w-full pr-9 pl-3 py-2.5 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-stone-900 dark:text-white placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div className="flex items-center gap-2">
                <ArrowDownUp className="w-4 h-4 text-stone-500 dark:text-slate-400 shrink-0" />
                <select
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value as SortOrder)}
                  aria-label="ترتيب المنتجات"
                  className="py-2.5 px-3 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-stone-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  <option value="default">الترتيب الافتراضي</option>
                  <option value="price_asc">الأقل ثمناً</option>
                  <option value="price_desc">الأعلى ثمناً</option>
                  <option value="stock_desc">الأكثر كمية</option>
                </select>
              </div>
            </div>
          </div>

          {/* Categories Filter Bar */}
          <div id="categories" className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-8 border-b border-stone-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-stone-100 dark:bg-slate-900 rounded-lg border border-stone-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setSelectedCategoryId('all')}
                className={`px-3.5 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  selectedCategoryId === 'all'
                    ? 'bg-white dark:bg-slate-800 text-stone-900 dark:text-white shadow-xs'
                    : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
                }`}
              >
                الكل
              </button>
              {(catalog?.categories || []).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={`px-3.5 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    selectedCategoryId === cat.id
                      ? 'bg-white dark:bg-slate-800 text-stone-900 dark:text-white shadow-xs'
                      : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setOnlyInStock((v) => !v)}
              className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium border transition-colors whitespace-nowrap shrink-0 ${
                onlyInStock
                  ? 'bg-emerald-700 border-emerald-700 text-white'
                  : 'bg-white dark:bg-slate-900 border-stone-300 dark:border-slate-700 text-stone-700 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800'
              }`}
            >
              {onlyInStock ? 'عرض المتوفر فقط: مفعل' : 'عرض المتوفر فقط'}
            </button>
          </div>

          {/* Error State */}
          {errorMessage && (
            <div className="mb-8 p-5 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 text-sm">
              <p className="font-bold mb-1">حدث مشكل أثناء قراءة البيانات من Firestore</p>
              <p className="text-xs opacity-90 break-words">{errorMessage}</p>
            </div>
          )}

          {/* Loading State */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
                >
                  <div className="aspect-[4/3] bg-stone-200 dark:bg-slate-800 animate-pulse" />
                  <div className="p-5 space-y-3">
                    <div className="h-3 w-20 bg-stone-200 dark:bg-slate-800 rounded" />
                    <div className="h-5 w-44 bg-stone-200 dark:bg-slate-800 rounded" />
                    <div className="h-4 w-28 bg-stone-200 dark:bg-slate-800 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : !catalog || catalog.products.length === 0 ? (
            /* Empty / Needs Owner Connection State */
            <div className="rounded-xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 sm:p-12 text-center max-w-2xl mx-auto">
              <div className="w-14 h-14 mx-auto mb-4 rounded-xl bg-stone-100 dark:bg-slate-800 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
                <Cloud className="w-7 h-7" />
              </div>
              <h3 className="text-xl font-bold text-stone-900 dark:text-white mb-2">
                لا توجد منتجات منشورة في Firestore بعد
              </h3>
              <p className="text-sm text-stone-600 dark:text-slate-400 leading-relaxed mb-6">
                {firebaseUser
                  ? 'حسابك مسجل حالياً، لكن لم يتم العثور على منتجات في مخزون المتجر السحابي. تأكد من مزامنة المنتجات من تطبيق Kadi POS إلى السحابة أولاً.'
                  : 'إذا كنت صاحب المتجر، سجل الدخول بحساب Google المرتبط بتطبيق Kadi POS لقراءة المنتجات وعرضها هنا مباشرة.'}
              </p>
              {!firebaseUser && (
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={authBusy}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold transition-colors whitespace-nowrap"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{authBusy ? 'جاري الاتصال...' : 'تسجيل الدخول بحساب المتجر'}</span>
                </button>
              )}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
              <p className="text-base font-semibold text-stone-800 dark:text-slate-200">
                ما لقينا حتى منتج يطابق البحث ديالك
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategoryId('all');
                  setOnlyInStock(false);
                }}
                className="mt-4 px-4 py-2 rounded-lg border border-stone-300 dark:border-slate-700 text-sm font-medium text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors"
              >
                إعادة ضبط البحث
              </button>
            </div>
          ) : (
            /* 3-Column Storefront Product Grid */
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
              {filteredProducts.map((product) => {
                const categoryLabel = categoryNameMap.get(product.categoryId) || 'منتجات المتجر';
                const inStock = product.stock > 0;
                const unitLabel = formatUnitLabel(product.unitType);

                return (
                  <article
                    key={product.id}
                    className="group flex flex-col rounded-xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    {/* Product Image (4:3 uniform backdrop) */}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveProduct(product);
                        setDetailQty(1);
                      }}
                      className="relative aspect-[4/3] w-full overflow-hidden bg-stone-100 dark:bg-slate-800 text-right focus:outline-none"
                    >
                      <ProductImage
                        src={product.image}
                        alt={product.name}
                        accentColor={product.color}
                        className="transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                    </button>

                    {/* Clean Unboxed Metadata */}
                    <div className="flex-1 p-5 flex flex-col justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-slate-400">
                          <span className="truncate">{categoryLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              inStock
                                ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                                : 'text-rose-700 dark:text-rose-400 font-medium'
                            }
                          >
                            {inStock ? 'متوفر' : 'نفد من المخزون'}
                          </span>
                        </div>

                        <h3 className="mt-1.5 text-base font-semibold text-stone-900 dark:text-white line-clamp-2">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveProduct(product);
                              setDetailQty(1);
                            }}
                            className="text-right hover:underline"
                          >
                            {product.name}
                          </button>
                        </h3>
                      </div>

                      <div className="pt-3 border-t border-stone-100 dark:border-slate-800 flex items-end justify-between gap-3">
                        <div>
                          <p className="text-lg font-bold font-mono tabular-nums text-stone-900 dark:text-white">
                            {product.price.toFixed(2)}{' '}
                            <span className="text-xs font-sans font-semibold text-stone-500 dark:text-slate-400">
                              {currency}
                            </span>
                          </p>
                          <p className="mt-0.5 text-xs text-stone-600 dark:text-slate-400 font-mono tabular-nums">
                            الكمية: {product.stock} {unitLabel}
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={!inStock}
                          onClick={() => addToCart(product, 1)}
                          className="px-4 py-2 rounded-lg bg-stone-900 hover:bg-stone-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                        >
                          {inStock ? 'أضف للطلبية' : 'غير متوفر'}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Clean Footer */}
      <footer
        id="store-footer"
        className="border-t border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900/60"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="text-sm text-stone-600 dark:text-slate-400 space-y-1">
            <p className="font-bold text-stone-900 dark:text-white">{storeName}</p>
            <p className="text-xs">
              {catalog?.storeAddress || 'متجر متصل بقاعدة بيانات Firestore'}
              {catalog?.storePhone ? ` · ${catalog.storePhone}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-stone-300 dark:border-slate-700 text-xs font-medium text-stone-700 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-4 h-4" />
                  <span>الوضع النهاري</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4" />
                  <span>الوضع الليلي</span>
                </>
              )}
            </button>
          </div>
        </div>
      </footer>

      {/* Product Detail Modal */}
      {activeProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          onClick={() => setActiveProduct(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="grid grid-cols-1 md:grid-cols-2">
              <div className="aspect-[4/3] md:aspect-auto md:min-h-[320px] bg-stone-100 dark:bg-slate-800">
                <ProductImage
                  src={activeProduct.image}
                  alt={activeProduct.name}
                  accentColor={activeProduct.color}
                />
              </div>

              <div className="p-6 flex flex-col justify-between gap-5">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-xs text-stone-500 dark:text-slate-400">
                      {categoryNameMap.get(activeProduct.categoryId) || 'منتجات المتجر'}
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveProduct(null)}
                      aria-label="إغلاق"
                      className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-100 dark:hover:bg-slate-800"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <h3 className="mt-2 text-xl font-bold text-stone-900 dark:text-white">
                    {activeProduct.name}
                  </h3>
                  {activeProduct.nameEn && (
                    <p className="mt-0.5 text-xs text-stone-500 dark:text-slate-400">
                      {activeProduct.nameEn}
                    </p>
                  )}

                  <div className="mt-4 pt-4 border-t border-stone-200 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-stone-600 dark:text-slate-400">الثمن</span>
                      <span className="text-xl font-extrabold font-mono tabular-nums text-stone-900 dark:text-white">
                        {activeProduct.price.toFixed(2)} {currency}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-stone-600 dark:text-slate-400">الكمية المتوفرة</span>
                      <span
                        className={`font-mono tabular-nums font-semibold ${
                          activeProduct.stock > 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {activeProduct.stock > 0
                          ? `${activeProduct.stock} ${formatUnitLabel(activeProduct.unitType)}`
                          : 'نفد من المخزون'}
                      </span>
                    </div>
                  </div>
                </div>

                {activeProduct.stock > 0 ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between border border-stone-300 dark:border-slate-700 rounded-lg px-3 py-2">
                      <span className="text-xs font-medium text-stone-600 dark:text-slate-400">
                        الكمية المطلوبة
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                          className="p-1.5 rounded-md hover:bg-stone-100 dark:hover:bg-slate-800"
                          aria-label="إنقاص الكمية"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="font-mono tabular-nums font-bold text-sm w-8 text-center">
                          {detailQty}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setDetailQty((q) => Math.min(activeProduct.stock, q + 1))
                          }
                          className="p-1.5 rounded-md hover:bg-stone-100 dark:hover:bg-slate-800"
                          aria-label="زيادة الكمية"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        addToCart(activeProduct, detailQty);
                        setActiveProduct(null);
                        setIsCartOpen(true);
                      }}
                      className="w-full py-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold transition-colors"
                    >
                      أضف للطلبية · {(activeProduct.price * detailQty).toFixed(2)} {currency}
                    </button>
                  </div>
                ) : (
                  <div className="py-3 px-4 rounded-lg bg-stone-100 dark:bg-slate-800 text-center text-xs font-semibold text-stone-600 dark:text-slate-400">
                    هذا المنتج غير متوفر حالياً بالمخزون
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Slide-over Cart / Order Drawer */}
      {isCartOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
          onClick={() => setIsCartOpen(false)}
        >
          <aside
            className="w-full max-w-md h-full bg-white dark:bg-slate-900 border-r border-stone-200 dark:border-slate-800 flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-stone-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-stone-900 dark:text-white">
                سلة الطلبية ({cartCount})
              </h3>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                aria-label="إغلاق السلة"
                className="p-2 rounded-lg text-stone-500 hover:bg-stone-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {cart.length === 0 ? (
                <div className="py-16 text-center text-sm text-stone-500 dark:text-slate-400">
                  السلة فارغة حالياً. اختر منتجات من الكتالوج لإضافتها هنا.
                </div>
              ) : (
                <>
                  <div className="divide-y divide-stone-200 dark:divide-slate-800">
                    {cart.map((item) => (
                      <div key={item.product.id} className="py-3.5 flex items-center gap-3">
                        <div className="w-16 h-14 rounded-lg overflow-hidden bg-stone-100 dark:bg-slate-800 shrink-0">
                          <ProductImage src={item.product.image} alt={item.product.name} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-stone-900 dark:text-white truncate">
                            {item.product.name}
                          </p>
                          <p className="text-xs font-mono tabular-nums text-stone-500 dark:text-slate-400">
                            {item.product.price.toFixed(2)} {currency} · المتاح: {item.product.stock}
                          </p>
                          <div className="mt-1.5 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => updateCartItemQty(item.product.id, -1)}
                              className="p-1 rounded border border-stone-300 dark:border-slate-700"
                              aria-label="نقص الكمية"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="font-mono tabular-nums text-xs font-bold px-1">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartItemQty(item.product.id, 1)}
                              className="p-1 rounded border border-stone-300 dark:border-slate-700"
                              aria-label="زد الكمية"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        <div className="text-left shrink-0 space-y-1">
                          <p className="text-sm font-bold font-mono tabular-nums text-stone-900 dark:text-white">
                            {(item.product.price * item.quantity).toFixed(2)} {currency}
                          </p>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.product.id)}
                            className="text-stone-400 hover:text-rose-600 p-1"
                            aria-label="حذف المنتج"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="pt-4 border-t border-stone-200 dark:border-slate-800 space-y-3">
                    <p className="text-xs font-semibold text-stone-700 dark:text-slate-300">
                      معلومات الزبون (اختياري)
                    </p>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="الاسم الكامل"
                      className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                    />
                    <input
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="رقم الهاتف"
                      className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                    />
                    <input
                      type="text"
                      value={customerAddress}
                      onChange={(e) => setCustomerAddress(e.target.value)}
                      placeholder="العنوان أو الحي"
                      className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                    />
                  </div>
                </>
              )}
            </div>

            {cart.length > 0 && (
              <div className="p-5 border-t border-stone-200 dark:border-slate-800 space-y-3 bg-stone-50 dark:bg-slate-950">
                <div className="flex items-center justify-between text-base font-bold">
                  <span>المجموع الإجمالي</span>
                  <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {cartTotal.toFixed(2)} {currency}
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  {whatsappOrderHref && (
                    <a
                      href={whatsappOrderHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold text-center transition-colors"
                    >
                      إرسال الطلب عبر واتساب
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={handleCopyOrder}
                    className="w-full py-2.5 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-stone-800 dark:text-slate-100 hover:bg-stone-100 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    {orderCopied ? <Check className="w-4 h-4 text-emerald-600" /> : null}
                    <span>{orderCopied ? 'تم نسخ تفاصيل الطلب' : 'نسخ تفاصيل الطلب'}</span>
                  </button>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
};
