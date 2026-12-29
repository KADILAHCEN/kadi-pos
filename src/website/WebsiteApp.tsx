import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownUp,
  Check,
  Cloud,
  MapPin,
  MessageCircle,
  Minus,
  Moon,
  Phone,
  Plus,
  RefreshCw,
  Scale,
  Search,
  ShoppingBag,
  Star,
  Sun,
  Trash2,
  X,
  Bot,
  Images,
  WifiOff
} from 'lucide-react';
import { isLikelyNetworkFailureError } from '../utils/technicalMonitor';
import { AiAssistantView } from '../components/ai/AiAssistantView';
import heroDisplayImg from '../assets/images/hero_storefront_display_1796573053298.jpg';
import {
  DEFAULT_PUBLIC_CATALOG_ID,
  PUBLISHED_WEB_CATALOG_CHANGED_EVENT,
  REMOTE_CATALOG_BROADCAST_CHANNEL,
  formatUnitLabel
} from '../utils/webPublishSync';
import {
  WEBSITE_PAGE_SIZE,
  fetchBestsellerProductsForWebsite,
  fetchPublishedWebsitePage,
  isSavedWebsiteCatalogFresh,
  loadSavedWebsiteCatalog,
  saveWebsiteCatalogSnapshot,
  logMissingItemSearch,
  trackWebsiteVisitToSupabase,
  syncWebsiteCartToSupabase,
  logWebsiteSearchToSupabase,
  detectWebsiteTrafficSource,
  isWeightedUnit
} from './catalogService';
import { ProductImage } from './ProductImage';
import { ProductGalleryViewer } from './ProductGalleryViewer';
import { CartSelectionItem, StorefrontCatalog, StorefrontProduct } from './types';
import { matchesProductSearch } from '../utils/searchUtils';
import {
  filterAndSortBestsellers,
  getProductSoldCount
} from '../utils/bestsellers';
import {
  getProductGallerySlides,
  optimizeCloudinaryThumbnailUrl
} from '../utils/productImages';
import {
  formatCategoryDisplayParts,
  isCategoryIdPlaceholder,
  resolveCategoryNames
} from '../utils/categoryNames';
import {
  buildWhatsAppCatalogUrl,
  normalizeWhatsAppCatalogPhone
} from '../utils/whatsappCatalog';
import { deduplicateProductsByCanonicalIdentity } from '../utils/productSyncMetadata';

type SortOrder = 'default' | 'price_asc' | 'price_desc';

function isWeightedProduct(product: StorefrontProduct): boolean {
  return isWeightedUnit(product.unitType);
}

interface WeightPresetOption {
  label: string;
  sub?: string;
  qty: number;
  kgDisplay: string;
}

function getWeightPresets(product: StorefrontProduct): WeightPresetOption[] {
  if (product.unitType === 'gram') {
    return [
      { label: '100 غ', qty: 100, kgDisplay: '0.1' },
      { label: '250 غ', sub: 'رابعة', qty: 250, kgDisplay: '0.25' },
      { label: '500 غ', sub: 'نص كيلو', qty: 500, kgDisplay: '0.5' },
      { label: '1 كغ', sub: '1000 غ', qty: 1000, kgDisplay: '1' },
      { label: '2 كغ', sub: '2000 غ', qty: 2000, kgDisplay: '2' }
    ];
  }
  if (product.unitType === 'liter') {
    return [
      { label: '0.5 لتر', sub: 'نص لتر', qty: 0.5, kgDisplay: '0.5' },
      { label: '1 لتر', qty: 1, kgDisplay: '1' },
      { label: '2 لتر', qty: 2, kgDisplay: '2' },
      { label: '5 لتر', qty: 5, kgDisplay: '5' }
    ];
  }
  return [
    { label: '250 غ', sub: 'رابعة', qty: 0.25, kgDisplay: '0.25' },
    { label: '500 غ', sub: 'نص كيلو', qty: 0.5, kgDisplay: '0.5' },
    { label: '1 كغ', qty: 1, kgDisplay: '1' },
    { label: '1.5 كغ', qty: 1.5, kgDisplay: '1.5' },
    { label: '2 كغ', qty: 2, kgDisplay: '2' },
    { label: '5 كغ', qty: 5, kgDisplay: '5' }
  ];
}

function formatSelectedMeasure(product: StorefrontProduct, qty: number): string {
  if (product.unitType === 'kg') {
    if (qty > 0 && qty < 1) {
      return `${qty} كغ (${Math.round(qty * 1000)} غ)`;
    }
    return `${qty} كغ`;
  }
  if (product.unitType === 'gram') {
    if (qty >= 1000) {
      const kgVal = Number((qty / 1000).toFixed(3));
      return `${kgVal} كغ (${qty} غ)`;
    }
    return `${qty} غ`;
  }
  if (product.unitType === 'liter') {
    return `${qty} لتر`;
  }
  return `${qty} ${formatUnitLabel(product.unitType)}`;
}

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

  const [catalog, setCatalog] = useState<StorefrontCatalog | null>(() =>
    loadSavedWebsiteCatalog(requestedStoreId || DEFAULT_PUBLIC_CATALOG_ID)
  );
  const [loading, setLoading] = useState(() => !loadSavedWebsiteCatalog(requestedStoreId || DEFAULT_PUBLIC_CATALOG_ID));
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isOfflineError, setIsOfflineError] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );
  const [refreshing, setRefreshing] = useState(false);
  const [publishNotice, setPublishNotice] = useState<string | null>(null);

  // Filters & search
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [onlyInStock, setOnlyInStock] = useState<boolean>(false);
  const [sortOrder, setSortOrder] = useState<SortOrder>('default');
  const [visibleCount, setVisibleCount] = useState<number>(WEBSITE_PAGE_SIZE);
  const [remotePage, setRemotePage] = useState<number>(0);
  const [hasMoreRemoteProducts, setHasMoreRemoteProducts] = useState<boolean>(true);
  const [isLoadingMoreProducts, setIsLoadingMoreProducts] = useState<boolean>(false);

  // Product Detail Modal & Cart Drawer
  const [activeProduct, setActiveProduct] = useState<StorefrontProduct | null>(null);
  const [detailQty, setDetailQty] = useState<number>(1);
  const [weightInputStr, setWeightInputStr] = useState<string>('1');
  const [cart, setCart] = useState<CartSelectionItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [orderCopied, setOrderCopied] = useState(false);
  const [isAiAssistantOpen, setIsAiAssistantOpen] = useState(false);
  const [remoteBestsellers, setRemoteBestsellers] = useState<StorefrontProduct[] | null>(null);

  // Website Eye session & device identification (same bievmhnziumddtwmmgyz Supabase)
  const websiteSessionId = useMemo(() => {
    if (typeof window === 'undefined') return `web_${Date.now()}`;
    try {
      const existing = window.sessionStorage.getItem('kadi_website_session_id');
      if (existing) return existing;
      const fresh = `web_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      window.sessionStorage.setItem('kadi_website_session_id', fresh);
      return fresh;
    } catch {
      return `web_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    }
  }, []);

  const websiteDeviceType = useMemo<'mobile' | 'pc'>(() => {
    if (typeof navigator === 'undefined') return 'pc';
    const uaMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(
      navigator.userAgent
    );
    const narrow = typeof window !== 'undefined' && window.innerWidth < 768;
    return uaMobile || narrow ? 'mobile' : 'pc';
  }, []);

  const websiteTrafficSource = useMemo(() => detectWebsiteTrafficSource(), []);

  const hasSyncedInitialCartRef = useRef(false);
  const cartConvertedRef = useRef(false);
  const lastMissingSearchRef = useRef<{ term: string; rowId?: string | number; ts: number } | null>(null);
  const lastSiteSearchRef = useRef<{ term: string; ts: number } | null>(null);
  const searchDebounceRef = useRef<number | null>(null);
  const websiteLoadMoreRef = useRef<HTMLDivElement | null>(null);
  const loadingMorePageRef = useRef<boolean>(false);

  // Log visit once per session
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const guardKey = `kadi_website_visit_logged_${websiteSessionId}`;
    try {
      if (window.sessionStorage.getItem(guardKey) === '1') return;
      window.sessionStorage.setItem(guardKey, '1');
    } catch {
      // ignore storage errors
    }
    void trackWebsiteVisitToSupabase({
      sessionId: websiteSessionId,
      deviceType: websiteDeviceType,
      trafficSource: websiteTrafficSource
    });
  }, [websiteSessionId, websiteDeviceType, websiteTrafficSource]);

  // Static + 10-min cached catalog loading with 20-item pagination (zero polling, zero visibilitychange refetch)
  useEffect(() => {
    let active = true;
    const catalogId = requestedStoreId || DEFAULT_PUBLIC_CATALOG_ID;

    const loadCatalog = async (showSpinner: boolean, forceRefresh = false) => {
      const saved = loadSavedWebsiteCatalog(catalogId);
      if (!forceRefresh && saved && isSavedWebsiteCatalogFresh(saved)) {
        setCatalog(saved);
        setHasMoreRemoteProducts(saved.products.length >= WEBSITE_PAGE_SIZE);
        setLoading(false);
        return;
      }

      if (typeof navigator !== 'undefined' && navigator.onLine === false && saved) {
        setCatalog(saved);
        setHasMoreRemoteProducts(false);
        setLoading(false);
        return;
      }

      if (showSpinner && !saved) {
        setLoading(true);
      }
      setErrorMessage(null);
      setIsOfflineError(false);

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setIsOnline(false);
        setIsOfflineError(true);
        setLoading(false);
        return;
      }

      try {
        const pageRes = await fetchPublishedWebsitePage({
          catalogId,
          page: 0,
          pageSize: WEBSITE_PAGE_SIZE,
          forceRefresh
        });
        if (!active) return;
        let resolvedProducts: StorefrontProduct[] = [];
        if (pageRes.catalog) {
          resolvedProducts = pageRes.catalog.products;
          saveWebsiteCatalogSnapshot(pageRes.catalog);
          setCatalog(pageRes.catalog);
          setRemotePage(0);
          setHasMoreRemoteProducts(pageRes.hasMore);
        } else if (saved) {
          resolvedProducts = saved.products;
          setCatalog(saved);
          setHasMoreRemoteProducts(false);
        }
        const localBestsellers = filterAndSortBestsellers(
          resolvedProducts.filter((p) => p && p.price != null)
        );
        if (localBestsellers.length > 0 || (pageRes.source === 'supabase' && !pageRes.hasMore)) {
          setRemoteBestsellers(localBestsellers);
        } else {
          const bestsellersData = await fetchBestsellerProductsForWebsite({ forceRefresh });
          if (!active) return;
          setRemoteBestsellers(bestsellersData);
        }
        setLoading(false);
      } catch (err) {
        if (!active) return;
        const offlineNow =
          (typeof navigator !== 'undefined' && navigator.onLine === false) ||
          isLikelyNetworkFailureError(err);
        if (saved) {
          setCatalog(saved);
          if (offlineNow) setIsOfflineError(true);
          setLoading(false);
          return;
        }
        if (offlineNow) {
          setIsOfflineError(true);
          setErrorMessage(null);
        } else {
          setIsOfflineError(false);
          setErrorMessage(
            err instanceof Error
              ? err.message
              : 'تعذر قراءة المنتجات من المتجر الإلكتروني.'
          );
        }
        setLoading(false);
      }
    };

    void loadCatalog(true, false);

    let broadcastDebounceTimer: number | null = null;
    const handleCatalogChanged = () => {
      if (broadcastDebounceTimer !== null) {
        window.clearTimeout(broadcastDebounceTimer);
      }
      broadcastDebounceTimer = window.setTimeout(() => {
        broadcastDebounceTimer = null;
        void loadCatalog(false, true);
      }, 500);
    };
    window.addEventListener(PUBLISHED_WEB_CATALOG_CHANGED_EVENT, handleCatalogChanged);

    let bc: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        bc = new BroadcastChannel(REMOTE_CATALOG_BROADCAST_CHANNEL);
        bc.onmessage = () => handleCatalogChanged();
      }
    } catch {
      // ignore BroadcastChannel errors
    }

    return () => {
      active = false;
      if (broadcastDebounceTimer !== null) {
        window.clearTimeout(broadcastDebounceTimer);
      }
      window.removeEventListener(PUBLISHED_WEB_CATALOG_CHANGED_EVENT, handleCatalogChanged);
      bc?.close();
    };
  }, [requestedStoreId]);

  const handleRefreshCatalog = useCallback(async () => {
    setRefreshing(true);
    setErrorMessage(null);
    setIsOfflineError(false);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setIsOnline(false);
      setIsOfflineError(true);
      setRefreshing(false);
      return;
    }
    const catalogId = requestedStoreId || DEFAULT_PUBLIC_CATALOG_ID;
    try {
      const pageRes = await fetchPublishedWebsitePage({
        catalogId,
        page: 0,
        pageSize: WEBSITE_PAGE_SIZE,
        forceRefresh: true
      });
      if (pageRes.catalog) {
        saveWebsiteCatalogSnapshot(pageRes.catalog);
        setCatalog(pageRes.catalog);
        setRemotePage(0);
        setVisibleCount(WEBSITE_PAGE_SIZE);
        setHasMoreRemoteProducts(pageRes.hasMore);
        const localBestsellers = filterAndSortBestsellers(
          pageRes.catalog.products.filter((p) => p && p.price != null)
        );
        if (localBestsellers.length > 0 || (pageRes.source === 'supabase' && !pageRes.hasMore)) {
          setRemoteBestsellers(localBestsellers);
        } else {
          const freshBestsellers = await fetchBestsellerProductsForWebsite({ forceRefresh: true });
          setRemoteBestsellers(freshBestsellers);
        }
        setPublishNotice('تم تحديث المنتجات المنشورة');
        window.setTimeout(() => setPublishNotice(null), 4000);
      }
    } catch (err) {
      const offlineNow =
        (typeof navigator !== 'undefined' && navigator.onLine === false) ||
        isLikelyNetworkFailureError(err);
      if (offlineNow) {
        setIsOfflineError(true);
        setErrorMessage(null);
      } else {
        setIsOfflineError(false);
        setErrorMessage(
          err instanceof Error ? err.message : 'تعذر تحديث المنتجات من المتجر الإلكتروني'
        );
      }
    } finally {
      setRefreshing(false);
    }
  }, [requestedStoreId]);

  const wasOfflineRef = useRef<boolean>(false);
  useEffect(() => {
    const onOffline = () => {
      setIsOnline(false);
      wasOfflineRef.current = true;
      setIsOfflineError(true);
      setErrorMessage(null);
    };
    const onOnline = () => {
      setIsOnline(true);
      if (wasOfflineRef.current) {
        wasOfflineRef.current = false;
        void handleRefreshCatalog();
      }
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, [handleRefreshCatalog]);

  const resolvedCategoryMap = useMemo(() => {
    const map = new Map<
      string,
      { id: string; primary: string; secondary?: string; combined: string; searchText: string; image?: string }
    >();

    const upsertCategory = (params: {
      id: string;
      name?: string | null;
      nameFr?: string | null;
      nameEn?: string | null;
      image?: string | null;
    }) => {
      const cid = String(params.id || 'general').trim() || 'general';
      const resolved = resolveCategoryNames({
        categoryId: cid,
        explicitName: params.name,
        explicitNameFr: params.nameFr,
        explicitNameEn: params.nameEn
      });
      const existing = map.get(cid);
      const nextName =
        existing &&
        !isCategoryIdPlaceholder(existing.primary, cid) &&
        isCategoryIdPlaceholder(resolved.categoryName, cid)
          ? existing.primary
          : resolved.categoryName;
      const nextFr =
        resolved.categoryNameFr && resolved.categoryNameFr.toLowerCase() !== nextName.toLowerCase()
          ? resolved.categoryNameFr
          : existing?.secondary;
      const nextImage = (params.image || '').trim() || existing?.image;
      const parts = formatCategoryDisplayParts({
        categoryId: cid,
        categoryName: nextName,
        categoryNameFr: nextFr,
        categoryNameEn: nextFr
      });
      const searchText = [parts.primary, parts.secondary, params.name, params.nameFr, params.nameEn]
        .filter(Boolean)
        .join(' ');
      map.set(cid, {
        id: cid,
        primary: parts.primary,
        ...(parts.secondary ? { secondary: parts.secondary } : {}),
        combined: parts.combined,
        searchText,
        ...(nextImage ? { image: nextImage } : {})
      });
    };

    (catalog?.categories || []).forEach((c) => {
      upsertCategory({
        id: c.id,
        name: c.name,
        nameFr: c.nameFr,
        nameEn: c.nameEn,
        image: c.image || c.image_url
      });
    });

    (catalog?.products || []).forEach((p) => {
      if (!p?.categoryId) return;
      upsertCategory({
        id: p.categoryId,
        name: p.categoryName,
        nameFr: p.categoryNameFr,
        nameEn: p.categoryNameEn
      });
    });

    return map;
  }, [catalog]);

  const displayCategories = useMemo(
    () => Array.from(resolvedCategoryMap.values()),
    [resolvedCategoryMap]
  );

  const categoryNameMap = useMemo(() => {
    const map = new Map<string, string>();
    resolvedCategoryMap.forEach((val, key) => {
      map.set(key, val.primary);
    });
    return map;
  }, [resolvedCategoryMap]);

  const categorySearchTextMap = useMemo(() => {
    const map = new Map<string, string>();
    resolvedCategoryMap.forEach((val, key) => {
      map.set(key, val.searchText);
    });
    return map;
  }, [resolvedCategoryMap]);

  const filteredProducts = useMemo(() => {
    const list = (catalog?.products || []).filter((p) => p && p.price != null);
    const q = searchQuery.trim();

    const filtered = list.filter((p) => {
      const catId = p?.categoryId || 'general';
      if (selectedCategoryId !== 'all' && catId !== selectedCategoryId) {
        return false;
      }
      if (onlyInStock && (p?.stock ?? 0) <= 0) {
        return false;
      }
      if (q) {
        const catText = [categorySearchTextMap.get(catId), p.categoryName, p.categoryNameEn]
          .filter(Boolean)
          .join(' ');
        return matchesProductSearch(p, q, catText);
      }
      return true;
    });

    if (sortOrder === 'price_asc') {
      return [...filtered].sort((a, b) => (a?.price ?? 0) - (b?.price ?? 0));
    }
    if (sortOrder === 'price_desc') {
      return [...filtered].sort((a, b) => (b?.price ?? 0) - (a?.price ?? 0));
    }
    return filtered;
  }, [catalog, searchQuery, selectedCategoryId, onlyInStock, sortOrder, categorySearchTextMap]);

  const bestsellerProducts = useMemo(() => {
    const source = remoteBestsellers !== null ? remoteBestsellers : catalog?.products || [];
    return filterAndSortBestsellers(source.filter((p) => p && p.price != null));
  }, [remoteBestsellers, catalog]);

  useEffect(() => {
    setVisibleCount(WEBSITE_PAGE_SIZE);
  }, [searchQuery, selectedCategoryId, onlyInStock, sortOrder]);

  const visibleProducts = useMemo(
    () => filteredProducts.slice(0, visibleCount),
    [filteredProducts, visibleCount]
  );
  const remainingProductsCount = Math.max(0, filteredProducts.length - visibleProducts.length);

  const handleLoadMoreWebsiteProducts = useCallback(async () => {
    const nextVisible = visibleCount + WEBSITE_PAGE_SIZE;
    setVisibleCount(nextVisible);

    const catalogId = requestedStoreId || DEFAULT_PUBLIC_CATALOG_ID;
    const loadedCount = catalog?.products.length ?? 0;
    const needsRemotePage =
      hasMoreRemoteProducts &&
      nextVisible > loadedCount &&
      !loadingMorePageRef.current &&
      (typeof navigator === 'undefined' || navigator.onLine !== false);

    if (!needsRemotePage) return;

    loadingMorePageRef.current = true;
    setIsLoadingMoreProducts(true);
    try {
      const nextPageIdx = remotePage + 1;
      const pageRes = await fetchPublishedWebsitePage({
        catalogId,
        page: nextPageIdx,
        pageSize: WEBSITE_PAGE_SIZE
      });
      setRemotePage(nextPageIdx);
      setHasMoreRemoteProducts(pageRes.hasMore);
      if (pageRes.products.length > 0) {
        setCatalog((prev) => {
          if (!prev) return prev;
          const mergedProducts = deduplicateProductsByCanonicalIdentity([
            ...prev.products,
            ...pageRes.products
          ]);
          const updatedCatalog: StorefrontCatalog = {
            ...prev,
            products: mergedProducts,
            sourceLastUpdated: Date.now()
          };
          saveWebsiteCatalogSnapshot(updatedCatalog);
          return updatedCatalog;
        });
      }
    } finally {
      loadingMorePageRef.current = false;
      setIsLoadingMoreProducts(false);
    }
  }, [visibleCount, requestedStoreId, catalog?.products.length, hasMoreRemoteProducts, remotePage]);

  useEffect(() => {
    const sentinel = websiteLoadMoreRef.current;
    if (!sentinel) return;
    if (remainingProductsCount <= 0 && !hasMoreRemoteProducts) return;
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          void handleLoadMoreWebsiteProducts();
        }
      },
      { rootMargin: '220px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [remainingProductsCount, hasMoreRemoteProducts, handleLoadMoreWebsiteProducts]);

  const flushWebsiteSearchLog = useCallback(
    async (rawQuery: string) => {
      const q = rawQuery.trim();
      if (q.length < 2) return;

      // Also skip if we just logged this exact word within the last 10s
      const now = Date.now();
      if (filteredProducts.length === 0) {
        const prev = lastMissingSearchRef.current;
        if (prev && prev.term.toLowerCase() === q.toLowerCase() && now - prev.ts < 10_000) {
          return;
        }
        const canReplace =
          prev &&
          now - prev.ts < 60_000 &&
          q.toLowerCase().startsWith(prev.term.toLowerCase()) &&
          q.length > prev.term.length;

        const res = await logMissingItemSearch(
          q,
          requestedStoreId || DEFAULT_PUBLIC_CATALOG_ID,
          canReplace
            ? { replacePreviousTerm: prev.term, replaceRowId: prev.rowId }
            : undefined
        );
        lastMissingSearchRef.current = {
          term: q,
          rowId: res.rowId ?? (canReplace ? prev?.rowId : undefined),
          ts: Date.now()
        };
      } else {
        const prev = lastSiteSearchRef.current;
        if (prev && prev.term.toLowerCase() === q.toLowerCase() && now - prev.ts < 10_000) {
          return;
        }
        const canReplace =
          prev &&
          now - prev.ts < 60_000 &&
          q.toLowerCase().startsWith(prev.term.toLowerCase()) &&
          q.length > prev.term.length;

        await logWebsiteSearchToSupabase({
          sessionId: websiteSessionId,
          deviceType: websiteDeviceType,
          searchTerm: q,
          replacePreviousTerm: canReplace ? prev.term : undefined
        });
        lastSiteSearchRef.current = { term: q, ts: Date.now() };
      }
    },
    [filteredProducts.length, requestedStoreId, websiteSessionId, websiteDeviceType]
  );

  // Wait 2.8s after customer finishes typing before logging search so words like "زنجلان" are NOT split into "زنج" and "زنجلان"
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length === 0) {
      lastMissingSearchRef.current = null;
      lastSiteSearchRef.current = null;
      return;
    }
    if (q.length < 2) return;

    if (searchDebounceRef.current !== null) {
      window.clearTimeout(searchDebounceRef.current);
    }
    searchDebounceRef.current = window.setTimeout(() => {
      searchDebounceRef.current = null;
      void flushWebsiteSearchLog(q);
    }, 2800);

    return () => {
      if (searchDebounceRef.current !== null) {
        window.clearTimeout(searchDebounceRef.current);
        searchDebounceRef.current = null;
      }
    };
  }, [searchQuery, flushWebsiteSearchLog]);

  const storeStats = useMemo(() => {
    const all = catalog?.products || [];
    const inStockCount = all.filter((p) => p.stock > 0).length;
    const weightedCount = all.filter((p) => isWeightedProduct(p)).length;
    const categoriesCount = (catalog?.categories || []).length;
    return {
      totalProducts: all.length,
      inStockCount,
      weightedCount,
      categoriesCount
    };
  }, [catalog]);

  const openProductModal = (product: StorefrontProduct) => {
    setActiveProduct(product);
    if (product.unitType === 'gram') {
      setDetailQty(500);
      setWeightInputStr('0.5');
    } else if (product.unitType === 'kg' || product.unitType === 'liter') {
      setDetailQty(1);
      setWeightInputStr('1');
    } else {
      setDetailQty(1);
      setWeightInputStr('1');
    }
  };

  const addToCart = (product: StorefrontProduct, qty = 1) => {
    if (product.stock <= 0 || qty <= 0) return;
    cartConvertedRef.current = false;
    setCart((prev) => {
      const idx = prev.findIndex((item) => item.product.id === product.id);
      if (idx >= 0) {
        const next = [...prev];
        const newQty = Number((next[idx].quantity + qty).toFixed(3));
        next[idx] = { ...next[idx], quantity: newQty };
        return next;
      }
      return [...prev, { product, quantity: Number(qty.toFixed(3)) }];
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
            quantity: nextQty
          };
        })
        .filter((x): x is CartSelectionItem => x !== null)
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const cartCount = cart.length;

  const cartTotal = useMemo(
    () => cart.reduce((sum, item) => sum + (item?.product?.price ?? 0) * (item?.quantity ?? 0), 0),
    [cart]
  );

  const serializedCartItems = useMemo(
    () =>
      cart.map((item) => {
        const price = Number(item?.product?.price ?? 0);
        const qty = Number(item?.quantity ?? 0);
        return {
          productId: item.product.id,
          name: item?.product?.name || '',
          quantity: qty,
          unitType: item?.product?.unitType || 'piece',
          price,
          lineTotal: Number((price * qty).toFixed(2))
        };
      }),
    [cart]
  );

  // Debounced sync of live cart state to Supabase so rapid +/- clicks send 1 request instead of spamming
  useEffect(() => {
    if (!hasSyncedInitialCartRef.current) {
      if (serializedCartItems.length === 0) return;
      hasSyncedInitialCartRef.current = true;
    }
    if (cartConvertedRef.current) return;

    const timer = window.setTimeout(() => {
      if (cartConvertedRef.current) return;
      void syncWebsiteCartToSupabase({
        sessionId: websiteSessionId,
        deviceType: websiteDeviceType,
        cartItems: serializedCartItems,
        totalPrice: cartTotal,
        status: serializedCartItems.length > 0 ? 'active' : 'cleared'
      });
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [serializedCartItems, cartTotal, websiteSessionId, websiteDeviceType]);

  // Mark non-empty unconverted cart as abandoned if customer switches tabs or closes page
  useEffect(() => {
    const flushAbandoned = () => {
      if (serializedCartItems.length === 0 || cartConvertedRef.current) return;
      void syncWebsiteCartToSupabase({
        sessionId: websiteSessionId,
        deviceType: websiteDeviceType,
        cartItems: serializedCartItems,
        totalPrice: cartTotal,
        status: 'abandoned',
        keepalive: true
      });
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushAbandoned();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', flushAbandoned);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', flushAbandoned);
    };
  }, [serializedCartItems, cartTotal, websiteSessionId, websiteDeviceType]);

  const currency = catalog?.currency || 'د.م';
  const storeName = (catalog?.storeName || '').trim() || 'kadi pos';
  const storeImage = (catalog?.storeImage || '').trim();
  const storeAvatarSrc = storeImage ? optimizeCloudinaryThumbnailUrl(storeImage, 160) : '';
  const storeCoverSrc = storeImage ? optimizeCloudinaryThumbnailUrl(storeImage, 1200) : '';
  const storeDescription = (catalog?.storeDescription || '').trim();
  const storeAddress = (catalog?.storeAddress || '').trim();
  const storePhone = (catalog?.storePhone || '').trim();

  useEffect(() => {
    if (typeof document !== 'undefined' && storeName) {
      document.title = storeName;
    }
  }, [storeName]);

  const buildOrderText = () => {
    const lines = cart.map(
      (item, idx) =>
        `${idx + 1}. ${item?.product?.name ?? ''} — ${formatSelectedMeasure(
          item.product,
          item.quantity
        )} × ${(item?.product?.price ?? 0).toFixed(2)} = ${((item?.product?.price ?? 0) * (item?.quantity ?? 0)).toFixed(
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

  const markWebsiteCartConverted = () => {
    cartConvertedRef.current = true;
    void syncWebsiteCartToSupabase({
      sessionId: websiteSessionId,
      deviceType: websiteDeviceType,
      cartItems: serializedCartItems,
      totalPrice: cartTotal,
      status: 'converted',
      keepalive: true
    });
  };

  const handleCopyOrder = async () => {
    markWebsiteCartConverted();
    try {
      await navigator.clipboard.writeText(buildOrderText());
      setOrderCopied(true);
      window.setTimeout(() => setOrderCopied(false), 2500);
    } catch {
      // Clipboard blocked in sandboxed context
    }
  };

  const normalizedCatalogWaPhone = useMemo(
    () => normalizeWhatsAppCatalogPhone(catalog?.whatsappCatalogPhone),
    [catalog?.whatsappCatalogPhone]
  );

  const whatsappCatalogShareHref = useMemo(() => {
    return normalizedCatalogWaPhone ? buildWhatsAppCatalogUrl(normalizedCatalogWaPhone) : '';
  }, [normalizedCatalogWaPhone]);

  const whatsappOrderHref = useMemo(() => {
    if (!normalizedCatalogWaPhone || cart.length === 0) return null;
    const text = encodeURIComponent(buildOrderText());
    return `https://wa.me/${normalizedCatalogWaPhone}?text=${text}`;
  }, [normalizedCatalogWaPhone, cart, customerName, customerPhone, customerAddress, storeName, currency, cartTotal]);



  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAF8] dark:bg-slate-950 text-stone-900 dark:text-slate-100 font-sans">
      {/* Top Bar strictly following 3-zone contract */}
      <header className="sticky top-0 z-40 bg-[#FAFAF8] dark:bg-slate-950 border-b border-stone-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Store Wordmark + Avatar */}
          <a
            href="#hero"
            className="flex items-center gap-2.5 text-lg sm:text-xl font-extrabold tracking-tight text-stone-900 dark:text-white whitespace-nowrap shrink-0"
          >
            {storeAvatarSrc && (
              <img
                src={storeAvatarSrc}
                alt={storeName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-lg object-cover border border-stone-200 dark:border-slate-700 shrink-0"
              />
            )}
            <span>{storeName}</span>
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

          {/* Zone 3: Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsAiAssistantOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-xs sm:text-sm font-bold transition-colors shadow-2xs whitespace-nowrap"
              title="المساعد الذكي (قراءة أرقام المتجر من Supabase و Gemini)"
            >
              <Bot className="w-4 h-4 shrink-0" />
              <span>المساعد الذكي</span>
            </button>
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
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10 lg:pt-8 lg:pb-14">
            {/* Dedicated Top Slot for Official Website Image (Cover / Storefront Banner) */}
            <div className="relative w-full h-48 sm:h-64 md:h-72 lg:h-80 rounded-2xl overflow-hidden border border-stone-200 dark:border-slate-800 bg-stone-100 dark:bg-slate-900 mb-6 sm:mb-8 shadow-xs">
              <img
                src={storeCoverSrc || heroDisplayImg}
                alt={`صورة ${storeName}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-black/45 flex items-end justify-between gap-4 p-4 sm:p-6">
                <div className="text-white min-w-0">
                  <p className="text-xs text-stone-200 mb-0.5 truncate">
                    {storeAddress || 'عرض مباشر من قاعدة بيانات Supabase'}
                  </p>
                  <p className="text-base sm:text-xl font-extrabold truncate">
                    {storeName}
                  </p>
                </div>
                <div className="text-white/95 text-xs sm:text-sm font-bold bg-black/60 px-3 py-1.5 rounded-xl border border-white/15 shrink-0">
                  {storeStats.totalProducts > 0
                    ? `${storeStats.totalProducts} منتج معروض الآن`
                    : 'منتجات محدثة مباشرة'}
                </div>
              </div>
            </div>

            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="flex flex-col justify-center gap-4 max-w-2xl">
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  كتالوج المتجر المباشر · متزامن مع Supabase
                </p>
                <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold leading-tight tracking-tight text-stone-900 dark:text-white [text-wrap:balance]">
                  جميع منتجات {storeName} بالصور والأثمنة
                </h1>
                <p className="text-sm sm:text-base text-stone-600 dark:text-slate-300 leading-relaxed max-w-xl">
                  {storeDescription ||
                    'تصفح المنتجات المعروضة مباشرة من المتجر، وتأكد من الثمن وخيارات العبار بالكيلو في الوقت الحقيقي قبل تأكيد طلبك.'}
                </p>

                {(storePhone || storeAddress) && (
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-stone-700 dark:text-slate-300">
                    {storePhone && (
                      <a
                        href={`tel:${storePhone}`}
                        className="inline-flex items-center gap-1.5 font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                      >
                        <Phone className="w-4 h-4 shrink-0" />
                        <span dir="ltr">{storePhone}</span>
                      </a>
                    )}
                    {storeAddress && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 shrink-0 text-stone-400" />
                        <span>{storeAddress}</span>
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <a
                  href="#products"
                  className="px-6 py-3 rounded-lg bg-stone-900 hover:bg-stone-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950 text-sm font-bold transition-colors whitespace-nowrap shrink-0"
                >
                  تصفح المنتجات
                </a>
                {whatsappCatalogShareHref && (
                  <a
                    href={whatsappCatalogShareHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold transition-colors whitespace-nowrap shrink-0"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>مشاركة الكتالوج عبر واتساب</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => void handleRefreshCatalog()}
                  disabled={refreshing}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-emerald-600/40 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  <RefreshCw
                    className={`w-4 h-4 shrink-0 ${refreshing ? 'animate-spin' : ''}`}
                  />
                  <span>{refreshing ? 'جاري التحديث...' : 'تحديث المنتجات'}</span>
                </button>
              </div>
            </div>

            {publishNotice && (
              <p className="mt-3 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                {publishNotice}
              </p>
            )}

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
                <p className="text-xs text-stone-500 dark:text-slate-400">منتجات العبار بالكيلو</p>
                <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-stone-900 dark:text-white">
                  {storeStats.weightedCount}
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

        {/* Bestsellers Section: strictly sold_count > 0 or is_bestseller = true, sorted by sold_count DESC */}
        {bestsellerProducts.length > 0 && (
          <section id="bestsellers" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-2">
            <div className="flex items-end justify-between gap-4 mb-5">
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-stone-900 dark:text-white flex items-center gap-2">
                  <Star className="w-5 h-5 text-amber-500 fill-amber-500 shrink-0" />
                  <span>الأكثر مبيعاً</span>
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-stone-600 dark:text-slate-400">
                  المنتجات الأكثر طلباً في المتجر مرتبة حسب المبيعات.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {bestsellerProducts.slice(0, 8).map((product) => {
                const soldCount = getProductSoldCount(product);
                const weighted = isWeightedProduct(product);
                const unitLabel = formatUnitLabel(product.unitType);
                const slides = getProductGallerySlides(product);

                return (
                  <article
                    key={`best-${product.id}`}
                    className="group flex flex-col rounded-xl border border-amber-200 dark:border-amber-900/50 bg-white dark:bg-slate-900 overflow-hidden transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => openProductModal(product)}
                      className="relative aspect-[4/3] w-full overflow-hidden bg-stone-100 dark:bg-slate-800 text-right focus:outline-none"
                    >
                      <ProductImage
                        src={slides[0]?.url || product?.image_url || product?.imageUrl || product?.image}
                        alt={product?.name ?? ''}
                        accentColor={product?.color}
                        maxWidth={800}
                        className="transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                      <span className="absolute top-2 start-2 px-2 py-0.5 rounded-md bg-amber-500 text-white text-[10px] font-bold flex items-center gap-1 shadow-xs">
                        <Star className="w-3 h-3 fill-white" />
                        <span>الأكثر مبيعاً</span>
                      </span>
                    </button>

                    <div className="flex-1 p-3.5 sm:p-4 flex flex-col justify-between gap-2.5">
                      <h3 className="text-sm sm:text-base font-semibold text-stone-900 dark:text-white line-clamp-2">
                        <button
                          type="button"
                          onClick={() => openProductModal(product)}
                          className="text-right hover:underline"
                        >
                          {product?.name ?? ''}
                        </button>
                      </h3>

                      <div className="flex items-end justify-between gap-2 pt-2 border-t border-stone-100 dark:border-slate-800">
                        <p className="text-sm sm:text-base font-bold font-mono tabular-nums text-stone-900 dark:text-white">
                          {(product?.price ?? 0).toFixed(2)}{' '}
                          <span className="text-[11px] font-sans font-semibold text-stone-500 dark:text-slate-400">
                            {currency}
                            {weighted ? ` / ${unitLabel}` : ''}
                          </span>
                        </p>
                        {soldCount > 0 && (
                          <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400 font-mono tabular-nums whitespace-nowrap">
                            {soldCount} مبيع
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* Products & Category Filter Section */}
        <section id="products" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-white">
                كتالوج المنتجات
              </h2>
              <p className="mt-1 text-sm text-stone-600 dark:text-slate-400">
                كل منتج يعرض التصويرة والثمن الحالي، مع إمكانية اختيار الوزن بالكيلو لمنتجات العبار.
              </p>
            </div>

            {/* Search & Sort Controls */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-4 h-4 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  inputMode="search"
                  dir="auto"
                  data-barcode-allow-input="true"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (searchDebounceRef.current !== null) {
                        window.clearTimeout(searchDebounceRef.current);
                        searchDebounceRef.current = null;
                      }
                      void flushWebsiteSearchLog(searchQuery);
                    }
                  }}
                  onBlur={() => {
                    if (searchQuery.trim().length >= 2) {
                      if (searchDebounceRef.current !== null) {
                        window.clearTimeout(searchDebounceRef.current);
                        searchDebounceRef.current = null;
                      }
                      void flushWebsiteSearchLog(searchQuery);
                    }
                  }}
                  placeholder="ابحث عن منتج..."
                  aria-label="ابحث عن منتج"
                  className="w-full pr-9 pl-9 py-2.5 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm select-text text-stone-900 dark:text-white placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="مسح البحث"
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-stone-400 hover:text-stone-700 dark:hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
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
              {displayCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={`px-3.5 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                    selectedCategoryId === cat.id
                      ? 'bg-white dark:bg-slate-800 text-stone-900 dark:text-white shadow-xs'
                      : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  {cat.image && (
                    <img
                      src={cat.image}
                      alt={cat.primary}
                      className="w-5 h-5 rounded-full object-cover shrink-0 border border-stone-200 dark:border-slate-700"
                    />
                  )}
                  <span>{cat.primary}</span>
                  {cat.secondary && (
                    <span className="text-[11px] opacity-75 font-sans">· {cat.secondary}</span>
                  )}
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

          {/* Neutral Offline State (NOT a fault) */}
          {(!isOnline || isOfflineError) && (
            <div className="mb-8 p-4 rounded-xl border border-stone-300 dark:border-slate-700 bg-stone-100 dark:bg-slate-800/70 text-stone-800 dark:text-slate-200 text-sm flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <WifiOff className="w-5 h-5 text-stone-500 dark:text-slate-400 shrink-0" />
                <div className="min-w-0">
                  <p className="font-bold">لا يوجد اتصال</p>
                  <p className="text-xs opacity-80">
                    {catalog && catalog.products.length > 0
                      ? 'أنت غير متصل حالياً — يتم عرض آخر المنتجات المحفوظة.'
                      : 'تحقق من الإنترنت وسيتم تحديث المتجر تلقائياً عند عودة الاتصال.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleRefreshCatalog()}
                disabled={refreshing}
                className="px-3 py-1.5 rounded-lg bg-stone-200 dark:bg-slate-700 hover:bg-stone-300 dark:hover:bg-slate-600 text-xs font-bold shrink-0"
              >
                إعادة المحاولة
              </button>
            </div>
          )}

          {/* Real Server Error State (only when online and server returned an actual fault) */}
          {isOnline && !isOfflineError && errorMessage && (
            <div className="mb-8 p-5 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 text-sm">
              <p className="font-bold mb-1">حدث مشكل أثناء قراءة البيانات من المتجر</p>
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
                  <div className="aspect-[4/3] bg-stone-200 dark:bg-slate-800" />
                  <div className="p-5 space-y-3">
                    <div className="h-3 w-20 bg-stone-200 dark:bg-slate-800 rounded" />
                    <div className="h-5 w-44 bg-stone-200 dark:bg-slate-800 rounded" />
                    <div className="h-4 w-28 bg-stone-200 dark:bg-slate-800 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : !catalog || catalog.products.length === 0 ? (
            /* Empty / Offline State */
            <div className="rounded-xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 sm:p-12 text-center max-w-2xl mx-auto">
              <div className="w-14 h-14 mx-auto mb-4 rounded-xl bg-stone-100 dark:bg-slate-800 flex items-center justify-center text-stone-500 dark:text-slate-400">
                {!isOnline || isOfflineError ? (
                  <WifiOff className="w-7 h-7" />
                ) : (
                  <Cloud className="w-7 h-7 text-emerald-700 dark:text-emerald-400" />
                )}
              </div>
              <h3 className="text-xl font-bold text-stone-900 dark:text-white mb-2">
                {!isOnline || isOfflineError
                  ? 'لا يوجد اتصال'
                  : 'لا توجد منتجات منشورة في المتجر بعد'}
              </h3>
              <p className="text-sm text-stone-600 dark:text-slate-400 leading-relaxed mb-6">
                {!isOnline || isOfflineError
                  ? 'تأكد من تشغيل الواي فاي أو بيانات الهاتف، وغادي يبان المتجر بوحدو منين يرجع الاتصال.'
                  : 'لم يتم العثور على منتجات منشورة بعد. أضف منتجات في تطبيق Kadi POS واضغط على نشر أو تحديث المنتجات عند الاتصال بالإنترنت.'}
              </p>
              <button
                type="button"
                onClick={() => void handleRefreshCatalog()}
                disabled={refreshing}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold transition-colors whitespace-nowrap"
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
                <span>{refreshing ? 'جاري التحديث...' : 'تحديث المنتجات'}</span>
              </button>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
              <p className="text-base font-semibold text-stone-800 dark:text-slate-200">
                ما كاين حتى نتيجة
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
            <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
              {visibleProducts.map((product) => {
                const resolvedCatInfo = resolvedCategoryMap.get(product.categoryId);
                const categoryLabel =
                  resolvedCatInfo?.combined ||
                  formatCategoryDisplayParts({
                    categoryId: product.categoryId,
                    categoryName: product.categoryName || categoryNameMap.get(product.categoryId),
                    categoryNameFr: product.categoryNameFr,
                    categoryNameEn: product.categoryNameEn
                  }).combined;
                const inStock = product.stock > 0;
                const weighted = isWeightedProduct(product);
                const unitLabel = formatUnitLabel(product.unitType);
                const slides = getProductGallerySlides(product);

                return (
                  <article
                    key={product.id}
                    className="group flex flex-col rounded-xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    {/* Product Image (4:3 uniform backdrop) */}
                    <button
                      type="button"
                      onClick={() => openProductModal(product)}
                      className="relative aspect-[4/3] w-full overflow-hidden bg-stone-100 dark:bg-slate-800 text-right focus:outline-none"
                    >
                      <ProductImage
                        src={slides[0]?.url || product?.image_url || product?.imageUrl || product?.image}
                        alt={product?.name ?? ''}
                        accentColor={product?.color}
                        maxWidth={800}
                        className="transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                      {slides.length > 1 && (
                        <span className="absolute bottom-2 end-2 px-2 py-0.5 rounded-md bg-black/70 text-white text-[10px] font-bold flex items-center gap-1">
                          <Images className="w-3 h-3" />
                          <span>{slides.length} صور</span>
                        </span>
                      )}
                    </button>

                    {/* Clean Unboxed Metadata (No Stock Quantity Shown) */}
                    <div className="flex-1 p-5 flex flex-col justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-slate-400">
                          <span className="truncate">{categoryLabel}</span>
                          {weighted && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-amber-700 dark:text-amber-400 font-medium">
                                بالعبار ({unitLabel})
                              </span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              inStock
                                ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                                : 'text-rose-700 dark:text-rose-400 font-medium'
                            }
                          >
                            {inStock ? 'متوفر' : 'غير متوفر'}
                          </span>
                        </div>

                        <h3 className="mt-1.5 text-base font-semibold text-stone-900 dark:text-white line-clamp-2">
                          <button
                            type="button"
                            onClick={() => openProductModal(product)}
                            className="text-right hover:underline"
                          >
                            {product?.name ?? ''}
                          </button>
                        </h3>
                      </div>

                      <div className="pt-3 border-t border-stone-100 dark:border-slate-800 flex items-end justify-between gap-3">
                        <div>
                          <p className="text-lg font-bold font-mono tabular-nums text-stone-900 dark:text-white">
                            {(product?.price ?? 0).toFixed(2)}{' '}
                            <span className="text-xs font-sans font-semibold text-stone-500 dark:text-slate-400">
                              {currency}
                              {weighted ? ` / ${unitLabel}` : ''}
                            </span>
                          </p>
                          {product?.unitType === 'gram' && (
                            <p className="mt-0.5 text-xs text-stone-500 dark:text-slate-400 font-mono tabular-nums">
                              {((product?.price ?? 0) * 1000).toFixed(2)} {currency} / كغ
                            </p>
                          )}
                        </div>

                        {!inStock ? (
                          <button
                            type="button"
                            disabled
                            className="px-4 py-2 rounded-lg bg-stone-200 dark:bg-slate-800 text-stone-500 dark:text-slate-400 text-xs font-semibold cursor-not-allowed whitespace-nowrap shrink-0"
                          >
                            غير متوفر
                          </button>
                        ) : weighted ? (
                          <button
                            type="button"
                            onClick={() => openProductModal(product)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                          >
                            <Scale className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {product.unitType === 'liter' ? 'شحال باللتر' : 'شحال بالكيلو'}
                            </span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => addToCart(product, 1)}
                            className="px-4 py-2 rounded-lg bg-stone-900 hover:bg-stone-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                          >
                            أضف للطلبية
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
            {(remainingProductsCount > 0 || hasMoreRemoteProducts) && (
              <div ref={websiteLoadMoreRef} className="mt-10 flex flex-col items-center gap-2">
                <button
                  type="button"
                  disabled={isLoadingMoreProducts}
                  onClick={() => void handleLoadMoreWebsiteProducts()}
                  className="px-8 py-3 rounded-xl bg-stone-900 hover:bg-stone-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-bold transition-colors shadow-xs disabled:opacity-60"
                >
                  {isLoadingMoreProducts
                    ? 'جاري تحميل 20 منتج إضافي...'
                    : remainingProductsCount > 0
                    ? `عرض 20 منتج إضافي (${remainingProductsCount} متبقي)`
                    : 'تحميل 20 منتج إضافي'}
                </button>
                <p className="text-xs text-stone-500 dark:text-slate-400">
                  معروض {visibleProducts.length} من أصل {filteredProducts.length} منتج
                </p>
              </div>
            )}
            </>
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
            {storeDescription && <p className="text-xs max-w-xl">{storeDescription}</p>}
            <p className="text-xs">
              {storeAddress || 'متجر متصل بقاعدة بيانات Supabase'}
              {storePhone ? ` · ${storePhone}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {whatsappCatalogShareHref && (
              <a
                href={whatsappCatalogShareHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>مشاركة الكتالوج</span>
              </a>
            )}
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

      {/* Product Detail & Weight ("شحال بالكيلو") Modal */}
      {activeProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60"
          onClick={() => setActiveProduct(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 overflow-hidden shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="grid grid-cols-1 md:grid-cols-2">
              <div className="bg-stone-100 dark:bg-slate-800 flex flex-col justify-center">
                <ProductGalleryViewer
                  slides={getProductGallerySlides(activeProduct)}
                  alt={activeProduct.name}
                  accentColor={activeProduct.color}
                  isAr
                  maxWidth={800}
                />
              </div>

              <div className="p-6 flex flex-col justify-between gap-5">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-xs text-stone-500 dark:text-slate-400">
                      {resolvedCategoryMap.get(activeProduct.categoryId)?.combined ||
                        formatCategoryDisplayParts({
                          categoryId: activeProduct.categoryId,
                          categoryName:
                            activeProduct.categoryName || categoryNameMap.get(activeProduct.categoryId),
                          categoryNameFr: activeProduct.categoryNameFr,
                          categoryNameEn: activeProduct.categoryNameEn
                        }).combined}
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
                    {activeProduct?.name ?? ''}
                  </h3>
                  {activeProduct?.nameEn && (
                    <p className="mt-0.5 text-xs text-stone-500 dark:text-slate-400">
                      {activeProduct.nameEn}
                    </p>
                  )}

                  <div className="mt-4 pt-4 border-t border-stone-200 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-stone-600 dark:text-slate-400">
                        {isWeightedProduct(activeProduct)
                          ? `ثمن ${formatUnitLabel(activeProduct.unitType)}`
                          : 'الثمن'}
                      </span>
                      <span className="text-xl font-extrabold font-mono tabular-nums text-stone-900 dark:text-white">
                        {(activeProduct?.price ?? 0).toFixed(2)} {currency}
                      </span>
                    </div>
                    {activeProduct?.unitType === 'gram' && (
                      <div className="flex items-center justify-between text-xs text-stone-500 dark:text-slate-400">
                        <span>ثمن الكيلو (1000 غ)</span>
                        <span className="font-mono tabular-nums font-semibold">
                          {((activeProduct?.price ?? 0) * 1000).toFixed(2)} {currency}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-stone-600 dark:text-slate-400">الحالة</span>
                      <span
                        className={`font-semibold ${
                          activeProduct.stock > 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {activeProduct.stock > 0 ? 'متوفر للطلب' : 'غير متوفر حالياً'}
                      </span>
                    </div>
                  </div>
                </div>

                {activeProduct.stock > 0 ? (
                  isWeightedProduct(activeProduct) ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-stone-700 dark:text-slate-200">
                          {activeProduct.unitType === 'liter'
                            ? 'شحال بغيتي باللتر؟'
                            : 'شحال بغيتي بالكيلو؟'}
                        </span>
                        <span className="text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
                          {formatSelectedMeasure(activeProduct, detailQty)}
                        </span>
                      </div>

                      {/* Quick Weight Preset Buttons */}
                      <div className="grid grid-cols-3 gap-2">
                        {getWeightPresets(activeProduct).map((preset) => {
                          const isSelected = Math.abs(detailQty - preset.qty) < 0.001;
                          return (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() => {
                                setDetailQty(preset.qty);
                                setWeightInputStr(preset.kgDisplay);
                              }}
                              className={`py-2 px-2 rounded-lg border text-xs font-semibold transition-colors flex flex-col items-center justify-center leading-tight ${
                                isSelected
                                  ? 'bg-emerald-700 border-emerald-700 text-white'
                                  : 'bg-stone-50 dark:bg-slate-800 border-stone-200 dark:border-slate-700 text-stone-800 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-700'
                              }`}
                            >
                              <span className="font-mono tabular-nums">{preset.label}</span>
                              {preset.sub && (
                                <span
                                  className={`text-[10px] mt-0.5 ${
                                    isSelected
                                      ? 'text-emerald-100'
                                      : 'text-stone-500 dark:text-slate-400'
                                  }`}
                                >
                                  {preset.sub}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {/* Custom Kilo / Liter Stepper & Input */}
                      <div className="flex items-center justify-between gap-2 border border-stone-300 dark:border-slate-700 rounded-lg px-3 py-2">
                        <label
                          htmlFor="custom-weight-input"
                          className="text-xs font-medium text-stone-600 dark:text-slate-400 whitespace-nowrap"
                        >
                          {activeProduct.unitType === 'liter'
                            ? 'وزن مخصص (لتر)'
                            : 'وزن مخصص (كغ)'}
                        </label>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const currentKg = parseFloat(weightInputStr) || 0;
                              const nextKg = Math.max(0.1, Number((currentKg - 0.25).toFixed(2)));
                              setWeightInputStr(String(nextKg));
                              setDetailQty(
                                activeProduct.unitType === 'gram'
                                  ? Math.round(nextKg * 1000)
                                  : nextKg
                              );
                            }}
                            className="p-1.5 rounded-md hover:bg-stone-100 dark:hover:bg-slate-800"
                            aria-label="إنقاص الوزن"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <input
                            id="custom-weight-input"
                            type="number"
                            min="0.05"
                            step="0.25"
                            value={weightInputStr}
                            onChange={(e) => {
                              const raw = e.target.value;
                              setWeightInputStr(raw);
                              const num = parseFloat(raw);
                              if (Number.isFinite(num) && num > 0) {
                                setDetailQty(
                                  activeProduct.unitType === 'gram'
                                    ? Math.round(num * 1000)
                                    : Number(num.toFixed(3))
                                );
                              }
                            }}
                            className="w-16 text-center font-mono tabular-nums font-bold text-sm py-1 rounded border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const currentKg = parseFloat(weightInputStr) || 0;
                              const nextKg = Number((currentKg + 0.25).toFixed(2));
                              setWeightInputStr(String(nextKg));
                              setDetailQty(
                                activeProduct.unitType === 'gram'
                                  ? Math.round(nextKg * 1000)
                                  : nextKg
                              );
                            }}
                            className="p-1.5 rounded-md hover:bg-stone-100 dark:hover:bg-slate-800"
                            aria-label="زيادة الوزن"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={detailQty <= 0}
                        onClick={() => {
                          addToCart(activeProduct, detailQty);
                          setActiveProduct(null);
                          setIsCartOpen(true);
                        }}
                        className="w-full py-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold transition-colors disabled:opacity-50"
                      >
                        أضف للطلبية · {((activeProduct?.price ?? 0) * detailQty).toFixed(2)} {currency}
                      </button>
                    </div>
                  ) : (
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
                            onClick={() => setDetailQty((q) => q + 1)}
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
                        أضف للطلبية · {((activeProduct?.price ?? 0) * detailQty).toFixed(2)} {currency}
                      </button>
                    </div>
                  )
                ) : (
                  <div className="py-3 px-4 rounded-lg bg-stone-100 dark:bg-slate-800 text-center text-xs font-semibold text-stone-600 dark:text-slate-400">
                    هذا المنتج غير متوفر حالياً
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
          className="fixed inset-0 z-50 flex justify-end bg-black/60"
          onClick={() => setIsCartOpen(false)}
        >
          <aside
            className="w-full max-w-md h-full bg-white dark:bg-slate-900 border-r border-stone-200 dark:border-slate-800 flex flex-col shadow-lg"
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
                    {cart.map((item) => {
                      const stepAmount =
                        item.product.unitType === 'gram'
                          ? 50
                          : isWeightedProduct(item.product)
                          ? 0.25
                          : 1;
                      return (
                        <div key={item.product.id} className="py-3.5 flex items-center gap-3">
                          <div className="w-16 h-14 rounded-lg overflow-hidden bg-stone-100 dark:bg-slate-800 shrink-0">
                            <ProductImage
                              src={item?.product?.image_url || item?.product?.imageUrl || item?.product?.image}
                              alt={item?.product?.name ?? ''}
                              maxWidth={160}
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-stone-900 dark:text-white truncate">
                              {item?.product?.name ?? ''}
                            </p>
                            <p className="text-xs font-mono tabular-nums text-stone-500 dark:text-slate-400">
                              {(item?.product?.price ?? 0).toFixed(2)} {currency} / {formatUnitLabel(item?.product?.unitType)}
                            </p>
                            <div className="mt-1.5 flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => updateCartItemQty(item.product.id, -stepAmount)}
                                className="p-1 rounded border border-stone-300 dark:border-slate-700"
                                aria-label="نقص الكمية"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="font-mono tabular-nums text-xs font-bold px-1">
                                {formatSelectedMeasure(item.product, item.quantity)}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateCartItemQty(item.product.id, stepAmount)}
                                className="p-1 rounded border border-stone-300 dark:border-slate-700"
                                aria-label="زد الكمية"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                          <div className="text-left shrink-0 space-y-1">
                            <p className="text-sm font-bold font-mono tabular-nums text-stone-900 dark:text-white">
                              {((item?.product?.price ?? 0) * (item?.quantity ?? 0)).toFixed(2)} {currency}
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
                      );
                    })}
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
                      onClick={markWebsiteCartConverted}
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

      {/* AI Assistant Modal for Website */}
      {isAiAssistantOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 animate-in fade-in duration-200">
          <div className="w-full max-w-5xl h-[88vh] flex flex-col bg-slate-50 dark:bg-slate-950 rounded-3xl overflow-hidden shadow-lg border border-slate-200 dark:border-slate-800">
            <AiAssistantView isModal publicStorefront onClose={() => setIsAiAssistantOpen(false)} />
          </div>
        </div>
      )}
    </div>
  );
};
