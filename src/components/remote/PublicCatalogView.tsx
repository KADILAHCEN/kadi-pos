import React, { useEffect, useMemo, useRef, useState } from 'react';
import { usePos } from '../../context/PosContext';
import {
  DeliveryZone,
  RemoteOrderItem
} from '../../types';
import {
  DEFAULT_DELIVERY_ZONES,
  REMOTE_ORDERS_CHANNEL,
  SharedCatalogPayload,
  buildCustomerWhatsAppOrderUrl,
  decodeCatalogFromHash,
  openExternalLinkSafely
} from '../../utils/remoteCatalog';
import {
  fetchProductsFromSupabase,
  fetchPublishedProductsFromSupabase,
  fetchStoreSettingsFromSupabase
} from '../../utils/supabaseSync';
import {
  DEFAULT_PUBLIC_CATALOG_ID,
  PUBLISHED_WEB_CATALOG_CHANGED_EVENT,
  REMOTE_CATALOG_BROADCAST_CHANNEL,
  loadStoreProfileFromLocalStorage
} from '../../utils/webPublishSync';
import { StorefrontCatalog } from '../../website/types';
import {
  formatUnitLabel as formatSharedUnitLabel
} from '../../website/catalogService';
import {
  formatCategoryDisplayParts,
  resolveCategoryNames
} from '../../utils/categoryNames';
import { playSound } from '../../utils/audio';
import { matchesProductSearch } from '../../utils/searchUtils';
import {
  getProductGallerySlides,
  optimizeCloudinaryThumbnailUrl,
  resolveCloudinaryImageUrl
} from '../../utils/productImages';
import {
  filterAndSortBestsellers,
  getProductSoldCount
} from '../../utils/bestsellers';
import { ProductGalleryViewer } from '../../website/ProductGalleryViewer';
import heroDisplayImg from '../../assets/images/hero_storefront_display_1796573053298.jpg';
import {
  ShoppingBag,
  Search,
  Plus,
  Minus,
  Trash2,
  Truck,
  Send,
  CheckCircle2,
  MapPin,
  Phone,
  User,
  ArrowRight,
  Copy,
  Check,
  Store,
  Package,
  X,
  Loader2,
  RefreshCw,
  Barcode,
  Calendar,
  Layers,
  Images,
  Star
} from 'lucide-react';

interface PublicCatalogViewProps {
  isPreview?: boolean;
  onClosePreview?: () => void;
  onOrderCreated?: (orderNumber: string) => void;
}

export const PublicCatalogView: React.FC<PublicCatalogViewProps> = ({
  isPreview = false,
  onClosePreview,
  onOrderCreated
}) => {
  const {
    products: contextProducts,
    categories,
    deliveryZones: contextZones,
    settings,
    currencySymbol: ctxCurrency,
    language,
    createRemoteOrder,
    liveWebsiteProducts,
    liveWebsiteCatalogSynced
  } = usePos();

  const isAr = language === 'ar';
  const [liveCloudCatalog, setLiveCloudCatalog] = useState<StorefrontCatalog | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState<boolean>(isPreview);
  const [previewLoadError, setPreviewLoadError] = useState<string | null>(null);
  const [selectedPreviewProduct, setSelectedPreviewProduct] = useState<{
    id: string;
    name: string;
    price: number;
    stock: number;
    image?: string;
    image_url?: string;
    imageUrl?: string;
    imageBase64?: string;
    imageProduct?: string;
    image_2?: string;
    imageUsage?: string;
    image_3?: string;
    additionalImages?: string[];
    barcode?: string;
    unitType?: string;
    categoryId?: string;
    categoryName?: string;
    categoryNameFr?: string;
    categoryNameEn?: string;
    expiryDate?: string;
    expiry_date?: string;
  } | null>(null);

  // Decode hash payload (#cat=...) when opened via shared catalog link on any phone/browser
  const hashCatalog: SharedCatalogPayload | null = useMemo(() => {
    if (isPreview) return null;
    return decodeCatalogFromHash();
  }, [isPreview]);

  const loadSupabaseStorefrontCatalog = async (): Promise<{
    catalog: StorefrontCatalog | null;
    error?: string;
  }> => {
    if (isPreview) {
      const [prodRes, settingsRes] = await Promise.all([
        fetchPublishedProductsFromSupabase(),
        fetchStoreSettingsFromSupabase()
      ]);

      if (!prodRes.success) {
        return {
          catalog: null,
          error: prodRes.error || (isAr ? 'تعذر تحميل المنتجات من Supabase' : 'Failed to load products from Supabase')
        };
      }

      const st = settingsRes.success && settingsRes.settings ? settingsRes.settings : null;
      const catMetaMap = new Map<string, { id: string; name: string; nameFr?: string; nameEn?: string }>();
      const publishedOnly = prodRes.products
        .filter((p) => p && p.price != null)
        .map((p) => {
          const resolvedCat = resolveCategoryNames({
            categoryId: p.categoryId || 'general',
            categories,
            explicitName: p.categoryName,
            explicitNameFr: p.categoryNameFr,
            explicitNameEn: p.categoryNameEn
          });
          if (!catMetaMap.has(resolvedCat.categoryId)) {
            catMetaMap.set(resolvedCat.categoryId, {
              id: resolvedCat.categoryId,
              name: resolvedCat.categoryName,
              nameFr: resolvedCat.categoryNameFr,
              nameEn: resolvedCat.categoryNameEn
            });
          }
          return {
            id: p.id,
            name: p.name ?? '',
            nameEn: p.nameEn,
            barcode: p.barcode,
            categoryId: resolvedCat.categoryId,
            categoryName: resolvedCat.categoryName,
            categoryNameFr: resolvedCat.categoryNameFr,
            categoryNameEn: resolvedCat.categoryNameEn,
            price: Number(p.price ?? 0),
            stock: Number(p.stock ?? 0),
            unitType: p.unitType || 'piece',
            published: true,
            image: p.image_url || p.imageUrl || p.image,
            imageUrl: p.image_url || p.imageUrl,
            image_url: p.image_url || p.imageUrl,
            imageProduct: p.imageProduct || p.image_2,
            image_2: p.image_2 || p.imageProduct,
            imageUsage: p.imageUsage || p.image_3,
            image_3: p.image_3 || p.imageUsage,
            ...(Array.isArray(p.additionalImages) ? { additionalImages: p.additionalImages } : {}),
            expiryDate: p.expiryDate || p.expiry_date,
            expiry_date: p.expiry_date || p.expiryDate,
            soldCount: p.soldCount ?? p.sold_count ?? 0,
            sold_count: p.sold_count ?? p.soldCount ?? 0,
            isBestseller: Boolean(p.isBestseller ?? p.is_bestseller),
            is_bestseller: Boolean(p.is_bestseller ?? p.isBestseller)
          };
        });

      return {
        catalog: {
          catalogId: DEFAULT_PUBLIC_CATALOG_ID,
          storeName: st?.store_name || settings.storeName || 'Kadi POS',
          storePhone: st?.phone || settings.whatsappBusinessPhone || settings.phone || '',
          storeAddress: st?.address || settings.address || '',
          storeImage: st?.cover_image_url || st?.logo_url || settings.websiteImage || settings.storeLogo || '',
          storeDescription: settings.storeDescription || '',
          currency: 'د.م',
          categories: Array.from(catMetaMap.values()),
          products: publishedOnly,
          sourceDocId: 'supabase:kadi_products',
          sourceLastUpdated: Date.now(),
          isPublished: true
        }
      };
    }

    const res = await fetchProductsFromSupabase();
    if (!res.success) return { catalog: null, error: res.error };
    const localProfile = loadStoreProfileFromLocalStorage();
    const catMetaMap = new Map<string, { id: string; name: string; nameFr?: string; nameEn?: string }>();
    const publishedOnly = res.products
      .filter((p) => p && p.price != null && Boolean(p.is_published ?? p.published))
      .map((p) => {
        const resolvedCat = resolveCategoryNames({
          categoryId: p.categoryId || 'general',
          categories,
          explicitName: p.categoryName,
          explicitNameFr: p.categoryNameFr,
          explicitNameEn: p.categoryNameEn
        });
        if (!catMetaMap.has(resolvedCat.categoryId)) {
          catMetaMap.set(resolvedCat.categoryId, {
            id: resolvedCat.categoryId,
            name: resolvedCat.categoryName,
            nameFr: resolvedCat.categoryNameFr,
            nameEn: resolvedCat.categoryNameEn
          });
        }
        return {
          id: p.id,
          name: p.name ?? '',
          nameEn: p.nameEn,
          barcode: p.barcode,
          categoryId: resolvedCat.categoryId,
          categoryName: resolvedCat.categoryName,
          categoryNameFr: resolvedCat.categoryNameFr,
          categoryNameEn: resolvedCat.categoryNameEn,
          price: Number(p.price ?? 0),
          stock: Number(p.stock ?? 0),
          unitType: p.unitType || 'piece',
          published: true,
          image: p.image_url || p.imageUrl || p.image,
          imageUrl: p.image_url || p.imageUrl,
          image_url: p.image_url || p.imageUrl,
          imageProduct: p.imageProduct || p.image_2,
          image_2: p.image_2 || p.imageProduct,
          imageUsage: p.imageUsage || p.image_3,
          image_3: p.image_3 || p.imageUsage,
          ...(Array.isArray(p.additionalImages) ? { additionalImages: p.additionalImages } : {}),
          soldCount: p.soldCount ?? p.sold_count ?? 0,
          sold_count: p.sold_count ?? p.soldCount ?? 0,
          isBestseller: Boolean(p.isBestseller ?? p.is_bestseller),
          is_bestseller: Boolean(p.is_bestseller ?? p.isBestseller)
        };
      });

    return {
      catalog: {
        catalogId: DEFAULT_PUBLIC_CATALOG_ID,
        storeName: localProfile.storeName || settings.storeName || 'Kadi POS',
        storePhone: localProfile.storePhone || settings.whatsappBusinessPhone || settings.phone || '',
        storeAddress: localProfile.storeAddress || settings.address || '',
        storeImage: localProfile.storeImage || settings.websiteImage || settings.storeLogo || '',
        storeDescription: localProfile.storeDescription || settings.storeDescription || '',
        currency: localProfile.currency || ctxCurrency || 'د.م',
        categories: Array.from(catMetaMap.values()),
        products: publishedOnly,
        sourceDocId: 'supabase:kadi_products',
        sourceLastUpdated: Date.now(),
        isPublished: true
      }
    };
  };

  // Listen for live BroadcastChannel updates across tabs
  useEffect(() => {
    const refreshFromCloud = () => {
      void loadSupabaseStorefrontCatalog()
        .then(({ catalog, error }) => {
          if (catalog) {
            setLiveCloudCatalog(catalog);
            setPreviewLoadError(null);
          } else if (isPreview && error) {
            setPreviewLoadError(error);
          }
        })
        .catch(() => {});
    };
    window.addEventListener(PUBLISHED_WEB_CATALOG_CHANGED_EVENT, refreshFromCloud);

    let bc: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        bc = new BroadcastChannel(REMOTE_CATALOG_BROADCAST_CHANNEL);
        bc.onmessage = () => refreshFromCloud();
      }
    } catch {
      // ignore BroadcastChannel errors
    }

    return () => {
      window.removeEventListener(PUBLISHED_WEB_CATALOG_CHANGED_EVENT, refreshFromCloud);
      bc?.close();
    };
  }, [categories, settings, ctxCurrency, isPreview]);

  // Fetch directly from Supabase `kadi_products` (no cache in preview)
  useEffect(() => {
    let active = true;
    const loadNow = (showSpinner = false) => {
      if (isPreview && showSpinner) {
        setIsLoadingPreview(true);
        setPreviewLoadError(null);
      }
      void loadSupabaseStorefrontCatalog()
        .then(({ catalog, error }) => {
          if (!active) return;
          if (catalog) {
            setLiveCloudCatalog(catalog);
            setPreviewLoadError(null);
          } else if (isPreview) {
            setPreviewLoadError(
              error || (isAr ? 'تعذر تحميل المنتجات من Supabase' : 'Failed to load products from Supabase')
            );
          }
        })
        .catch(() => {
          if (active && isPreview) {
            setPreviewLoadError(
              isAr ? 'تعذر الاتصال بـ Supabase — تأكد من الأنترنت' : 'Cannot reach Supabase'
            );
          }
        })
        .finally(() => {
          if (active && isPreview) {
            setIsLoadingPreview(false);
          }
        });
    };
    loadNow(true);
    return () => {
      active = false;
    };
  }, [isPreview]);

  const externalPayload = hashCatalog;

  const catalogProducts = useMemo(() => {
    // 1. Live Supabase `kadi_products`
    if (liveCloudCatalog) {
      return liveCloudCatalog.products
        .filter((p) => p && p.price != null)
        .map((p) => {
          const resolvedImg = resolveCloudinaryImageUrl(p.image_url || p.imageUrl || p.image);
          const extra = p as { expiryDate?: string; expiry_date?: string };
          return {
            id: p.id,
            name: p?.name ?? '',
            price: p?.price ?? 0,
            costPrice: 0,
            stock: p?.stock ?? 0,
            image: resolvedImg,
            image_url: p.image_url,
            imageUrl: p.imageUrl,
            imageBase64: p.imageBase64,
            imageProduct: p.imageProduct || p.image_2,
            image_2: p.image_2 || p.imageProduct,
            imageUsage: p.imageUsage || p.image_3,
            image_3: p.image_3 || p.imageUsage,
            ...(Array.isArray(p.additionalImages) ? { additionalImages: p.additionalImages } : {}),
            barcode: p.barcode,
            unitType: p.unitType,
            categoryId: p.categoryId,
            categoryName: p.categoryName,
            categoryNameFr: p.categoryNameFr,
            categoryNameEn: p.categoryNameEn,
            expiryDate: extra.expiryDate || extra.expiry_date,
            expiry_date: extra.expiry_date || extra.expiryDate,
            soldCount: p.soldCount ?? p.sold_count ?? 0,
            sold_count: p.sold_count ?? p.soldCount ?? 0,
            isBestseller: Boolean(p.isBestseller ?? p.is_bestseller),
            is_bestseller: Boolean(p.is_bestseller ?? p.isBestseller)
          };
        });
    }
    if (isPreview) {
      return [];
    }
    if (liveWebsiteCatalogSynced && liveWebsiteProducts.length > 0) {
      return liveWebsiteProducts.filter(
        (p) => p && p.price != null && Boolean(p.is_published ?? p.published)
      );
    }
    if (externalPayload && externalPayload.products.length > 0) {
      return externalPayload.products.filter((p) => p && p.price != null);
    }
    return [];
  }, [
    liveCloudCatalog,
    isPreview,
    liveWebsiteCatalogSynced,
    liveWebsiteProducts,
    externalPayload
  ]);

  const bestsellerProducts = useMemo(
    () =>
      filterAndSortBestsellers(
        catalogProducts as Array<
          (typeof catalogProducts)[number] & {
            sold_count?: number | null;
            soldCount?: number | null;
            is_bestseller?: boolean | null;
            isBestseller?: boolean | null;
            updatedAt?: number | null;
          }
        >
      ),
    [catalogProducts]
  );

  const activeZones: DeliveryZone[] = useMemo(() => {
    const src =
      externalPayload && externalPayload.zones.length > 0
        ? externalPayload.zones
        : contextZones && contextZones.length > 0
        ? contextZones
        : DEFAULT_DELIVERY_ZONES;
    const filtered = src.filter((z) => z.active);
    return filtered.length > 0 ? filtered : DEFAULT_DELIVERY_ZONES;
  }, [externalPayload, contextZones]);

  const preferCloudStoreMeta =
    Boolean(liveCloudCatalog) && (isPreview || contextProducts.length === 0);
  const storeName =
    (preferCloudStoreMeta ? liveCloudCatalog?.storeName : undefined) ||
    externalPayload?.storeName ||
    settings.storeName ||
    liveCloudCatalog?.storeName ||
    'متجر كادي';
  const storeAddress =
    (preferCloudStoreMeta ? liveCloudCatalog?.storeAddress : undefined) ||
    externalPayload?.storeAddress ||
    settings.address ||
    liveCloudCatalog?.storeAddress ||
    '';
  const storeDescription =
    (preferCloudStoreMeta ? liveCloudCatalog?.storeDescription : undefined) ||
    externalPayload?.storeDescription ||
    settings.storeDescription ||
    liveCloudCatalog?.storeDescription ||
    '';
  const storeImage =
    (preferCloudStoreMeta ? liveCloudCatalog?.storeImage : undefined) ||
    externalPayload?.storeImage ||
    settings.websiteImage ||
    settings.storeLogo ||
    liveCloudCatalog?.storeImage ||
    '';
  const currencySymbol =
    (preferCloudStoreMeta ? liveCloudCatalog?.currency : undefined) ||
    externalPayload?.currencySymbol ||
    ctxCurrency ||
    liveCloudCatalog?.currency ||
    'د.م';
  const merchantWa =
    (preferCloudStoreMeta ? liveCloudCatalog?.storePhone : undefined) ||
    externalPayload?.whatsappPhone ||
    settings.whatsappBusinessPhone ||
    settings.phone ||
    liveCloudCatalog?.storePhone ||
    '';

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCatId, setSelectedCatId] = useState<string>('cat-all');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [selectedZoneId, setSelectedZoneId] = useState<string>(activeZones[0]?.id || 'zone-douar');

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [notes, setNotes] = useState('');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedOrderNo, setSubmittedOrderNo] = useState<string | null>(null);
  const [copiedMsg, setCopiedMsg] = useState(false);

  const selectedZone = useMemo(
    () => activeZones.find((z) => z.id === selectedZoneId) || activeZones[0] || DEFAULT_DELIVERY_ZONES[0],
    [activeZones, selectedZoneId]
  );

  const categoryNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) {
      map.set(c.id, `${c.name ?? ''} ${c.nameEn ?? ''}`.trim());
    }
    for (const c of liveCloudCatalog?.categories || []) {
      const prev = map.get(c.id) || '';
      map.set(c.id, `${prev} ${c.name ?? ''} ${c.nameFr ?? ''} ${c.nameEn ?? ''}`.trim());
    }
    for (const p of catalogProducts) {
      const cid = 'categoryId' in p ? String(p.categoryId || '').trim() : '';
      if (!cid) continue;
      const pName = 'categoryName' in p ? String((p as { categoryName?: string }).categoryName || '') : '';
      const pFr = 'categoryNameFr' in p ? String((p as { categoryNameFr?: string }).categoryNameFr || '') : '';
      const pEn = 'categoryNameEn' in p ? String((p as { categoryNameEn?: string }).categoryNameEn || '') : '';
      if (pName || pFr || pEn) {
        const prev = map.get(cid) || '';
        map.set(cid, `${prev} ${pName} ${pFr} ${pEn}`.trim());
      }
    }
    return map;
  }, [categories, liveCloudCatalog, catalogProducts]);

  const categoryFilterChips = useMemo(() => {
    const seen = new Set<string>();
    const chips: Array<{ id: string; primary: string; secondary?: string }> = [
      { id: 'cat-all', primary: isAr ? 'الكل' : 'All' }
    ];
    for (const p of catalogProducts) {
      const cid = ('categoryId' in p ? String(p.categoryId || '').trim() : '') || 'general';
      if (!cid || cid === 'cat-all' || seen.has(cid)) continue;
      seen.add(cid);
      const pExtra = p as {
        categoryName?: string;
        categoryNameFr?: string;
        categoryNameEn?: string;
      };
      const cloudCat = (liveCloudCatalog?.categories || []).find((c) => c.id === cid);
      const localCat = categories.find((c) => c.id === cid);
      const resolved = resolveCategoryNames({
        categoryId: cid,
        categories: [...(localCat ? [localCat] : []), ...(cloudCat ? [cloudCat] : [])],
        explicitName: pExtra.categoryName || cloudCat?.name,
        explicitNameFr: pExtra.categoryNameFr || cloudCat?.nameFr,
        explicitNameEn: pExtra.categoryNameEn || cloudCat?.nameEn
      });
      const parts = formatCategoryDisplayParts({
        categoryId: cid,
        categoryName: resolved.categoryName,
        categoryNameFr: resolved.categoryNameFr,
        categoryNameEn: resolved.categoryNameEn
      });
      chips.push({
        id: cid,
        primary: isAr ? parts.primary : parts.secondary || parts.primary,
        ...(isAr && parts.secondary ? { secondary: parts.secondary } : {})
      });
    }
    return chips;
  }, [catalogProducts, categories, liveCloudCatalog, isAr]);

  const formatUnitLabel = (unitType?: string) => formatSharedUnitLabel(unitType, isAr);

  const resolveCategoryLabel = (prod?: {
    categoryId?: string;
    categoryName?: string;
    categoryNameFr?: string;
    categoryNameEn?: string;
  }) => {
    const cid = prod?.categoryId || 'general';
    const cloudCat = (liveCloudCatalog?.categories || []).find((c) => c.id === cid);
    const localCat = categories.find((c) => c.id === cid);
    const resolved = resolveCategoryNames({
      categoryId: cid,
      categories: [...(localCat ? [localCat] : []), ...(cloudCat ? [cloudCat] : [])],
      explicitName: prod?.categoryName || cloudCat?.name,
      explicitNameFr: prod?.categoryNameFr || cloudCat?.nameFr,
      explicitNameEn: prod?.categoryNameEn || cloudCat?.nameEn
    });
    const parts = formatCategoryDisplayParts({
      categoryId: cid,
      categoryName: resolved.categoryName,
      categoryNameFr: resolved.categoryNameFr,
      categoryNameEn: resolved.categoryNameEn
    });
    return isAr ? parts.combined : parts.secondary || parts.primary;
  };

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim();
    return catalogProducts
      .filter((p) => p && p.price != null)
      .filter((p) => {
        const catId = 'categoryId' in p ? ((p as { categoryId?: string }).categoryId || '') : '';
        const extraCat = [
          categoryNameById.get(catId),
          'categoryName' in p ? (p as { categoryName?: string }).categoryName : '',
          'categoryNameFr' in p ? (p as { categoryNameFr?: string }).categoryNameFr : '',
          'categoryNameEn' in p ? (p as { categoryNameEn?: string }).categoryNameEn : '',
          catId
        ]
          .filter(Boolean)
          .join(' ');
        const matchesSearch = !q || matchesProductSearch(p, q, extraCat);
        const matchesCat =
          selectedCatId === 'cat-all' ||
          !('categoryId' in p) ||
          catId === selectedCatId;
        return matchesSearch && matchesCat;
      });
  }, [catalogProducts, searchTerm, selectedCatId, categoryNameById]);

  const CATALOG_PAGE_SIZE = 36;
  const [visibleCatalogLimit, setVisibleCatalogLimit] = useState<number>(CATALOG_PAGE_SIZE);
  const loadMoreCatalogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setVisibleCatalogLimit(CATALOG_PAGE_SIZE);
  }, [searchTerm, selectedCatId]);

  const visibleCatalogProducts = useMemo(
    () => filteredProducts.slice(0, visibleCatalogLimit),
    [filteredProducts, visibleCatalogLimit]
  );

  useEffect(() => {
    const sentinel = loadMoreCatalogRef.current;
    if (!sentinel || visibleCatalogLimit >= filteredProducts.length) return;
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCatalogLimit((prev) =>
            Math.min(filteredProducts.length, prev + CATALOG_PAGE_SIZE)
          );
        }
      },
      { rootMargin: '240px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [visibleCatalogLimit, filteredProducts.length]);

  const cartItems: RemoteOrderItem[] = useMemo(() => {
    return Object.entries(quantities)
      .filter(([, qty]) => qty > 0)
      .map(([productId, qty]) => {
        const prod = catalogProducts.find((p) => p && p.id === productId);
        if (!prod) return null;
        const unitPrice = prod?.price ?? 0;
        return {
          productId: prod.id,
          productName: prod?.name ?? '',
          price: unitPrice,
          costPrice: prod.costPrice || 0,
          quantity: qty,
          total: Number((unitPrice * qty).toFixed(2)),
          image: prod.image
        } as RemoteOrderItem;
      })
      .filter((it): it is RemoteOrderItem => it !== null);
  }, [quantities, catalogProducts]);

  const itemsSubtotal = useMemo(
    () => Number(cartItems.reduce((s, it) => s + it.total, 0).toFixed(2)),
    [cartItems]
  );
  const deliveryFee = Number(selectedZone?.fee || 0);
  const grandTotal = Number((itemsSubtotal + deliveryFee).toFixed(2));
  const totalItemsCount = useMemo(
    () => cartItems.reduce((s, it) => s + it.quantity, 0),
    [cartItems]
  );

  const changeQty = (productId: string, delta: number) => {
    setQuantities((prev) => {
      const next = Math.max(0, Number(((prev[productId] || 0) + delta).toFixed(2)));
      if (next === 0) {
        const copy = { ...prev };
        delete copy[productId];
        return copy;
      }
      return { ...prev, [productId]: next };
    });
    if (settings.enableSoundEffects) playSound('click');
  };

  const handleSubmitWhatsAppOrder = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (cartItems.length === 0) {
      setErrorMsg(isAr ? 'المرجو اختيار منتج واحد على الأقل من الكتالوج.' : 'Please select at least one product.');
      return;
    }
    if (!customerName.trim()) {
      setErrorMsg(isAr ? 'المرجو إدخال اسم الزبون الكامل.' : 'Please enter your name.');
      return;
    }

    const created = createRemoteOrder({
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim() || 'غير مسجل',
      customerAddress: customerAddress.trim() || undefined,
      deliveryZoneId: selectedZone.id,
      deliveryZoneName: selectedZone.name,
      deliveryFee,
      items: cartItems,
      itemsSubtotal,
      grandTotal,
      notes: notes.trim() || undefined,
      source: isPreview ? 'storefront' : 'catalog_link'
    });

    // Notify any open merchant POS tabs immediately via BroadcastChannel
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel(REMOTE_ORDERS_CHANNEL);
        bc.postMessage({ type: 'NEW_REMOTE_ORDER', order: created });
        bc.close();
      }
    } catch {
      // ignore BroadcastChannel errors
    }

    const { url } = buildCustomerWhatsAppOrderUrl(merchantWa, {
      storeName,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      customerAddress: customerAddress.trim(),
      zone: selectedZone,
      items: cartItems,
      itemsSubtotal,
      grandTotal,
      currencySymbol,
      notes: notes.trim()
    });

    openExternalLinkSafely(url);
    setSubmittedOrderNo(created.orderNumber);
    setQuantities({});
    onOrderCreated?.(created.orderNumber);
  };

  const handleCopyOrderSummary = async () => {
    if (cartItems.length === 0) return;
    const { message } = buildCustomerWhatsAppOrderUrl(merchantWa, {
      storeName,
      customerName: customerName.trim() || (isAr ? 'زبون' : 'Customer'),
      customerPhone: customerPhone.trim(),
      customerAddress: customerAddress.trim(),
      zone: selectedZone,
      items: cartItems,
      itemsSubtotal,
      grandTotal,
      currencySymbol,
      notes: notes.trim()
    });
    try {
      await navigator.clipboard.writeText(message);
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const exitCatalogToPos = () => {
    if (onClosePreview) {
      onClosePreview();
      return;
    }
    if (typeof window !== 'undefined') {
      const cleanUrl = `${window.location.origin}${window.location.pathname}`;
      window.history.replaceState({}, '', cleanUrl);
      window.location.reload();
    }
  };

  return (
    <div className="min-h-screen w-full bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Top Storefront Header */}
      <header className="sticky top-0 z-30 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3.5">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-sm shrink-0 overflow-hidden border border-emerald-500/20">
              {storeImage ? (
                <img
                  src={storeImage}
                  alt={storeName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Store className="w-6 h-6" />
              )}
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-black text-slate-900 dark:text-white leading-tight truncate">
                {storeName}
              </h1>
              <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-0.5">
                {merchantWa && (
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-bold">
                    <Phone className="w-3 h-3 shrink-0" />
                    <span dir="ltr">{merchantWa}</span>
                  </span>
                )}
                {storeAddress && (
                  <span className="inline-flex items-center gap-1 truncate max-w-[220px] sm:max-w-xs">
                    <MapPin className="w-3 h-3 shrink-0 text-slate-400" />
                    <span className="truncate">{storeAddress}</span>
                  </span>
                )}
                {!merchantWa && !storeAddress && (
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    {isAr ? 'كتالوج الطلب المباشر عبر واتساب' : 'Direct WhatsApp Storefront'}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isPreview && (
              <div className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5 font-mono tabular-nums">
                <ShoppingBag className="w-4 h-4 text-emerald-600" />
                <span>{totalItemsCount} {isAr ? 'منتج' : 'items'}</span>
                <span>·</span>
                <span>{grandTotal.toFixed(2)} {currencySymbol}</span>
              </div>
            )}

            <button
              type="button"
              onClick={exitCatalogToPos}
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {isPreview ? <X className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
              <span>
                {isPreview
                  ? isAr
                    ? 'رجوع'
                    : 'Back'
                  : isAr
                  ? 'دخول التاجر / POS'
                  : 'Merchant POS'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Dedicated Top Cover Banner for Official Website Photo */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-4">
        <div className="max-w-6xl mx-auto space-y-3.5">
          <div className="relative w-full h-40 sm:h-52 md:h-60 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 shadow-xs">
            <img
              src={(storeImage ? optimizeCloudinaryThumbnailUrl(storeImage, 1200) : '') || heroDisplayImg}
              alt={storeName}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-black/45 flex items-end p-4 sm:p-5">
              <div className="text-white min-w-0">
                <h2 className="text-base sm:text-xl font-black truncate">{storeName}</h2>
                {(storeAddress || storeDescription) && (
                  <p className="text-xs sm:text-sm text-slate-200 line-clamp-1 mt-0.5">
                    {storeDescription || storeAddress}
                  </p>
                )}
              </div>
            </div>
          </div>

          {(storeDescription || storeAddress || merchantWa) && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
              {merchantWa && (
                <span className="inline-flex items-center gap-1 font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                  <Phone className="w-3.5 h-3.5" />
                  <span dir="ltr">{merchantWa}</span>
                </span>
              )}
              {storeAddress && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <span>{storeAddress}</span>
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Submitted Confirmation Banner */}
      {submittedOrderNo && (
        <div className="bg-emerald-600 text-white px-4 py-3">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>
                {isAr
                  ? `تم إرسال طلبك بنجاح! رقم الطلب: ${submittedOrderNo} — وصل إلى "طلبات جديدة" في المتجر.`
                  : `Order ${submittedOrderNo} sent & registered in New Orders!`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSubmittedOrderNo(null)}
              className="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-[11px]"
            >
              {isAr ? 'إخفاء' : 'Dismiss'}
            </button>
          </div>
        </div>
      )}

      {/* Main Content Grid */}
      <div
        className={`flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 ${
          isPreview ? 'space-y-4' : 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'
        }`}
      >
        {/* Products Catalog */}
        <div className={`${isPreview ? 'w-full' : 'lg:col-span-7'} space-y-4`}>
          {/* Search + Categories */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 shadow-xs">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2" />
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
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={isAr ? 'ابحث عن منتج بالاسم...' : 'Search products...'}
                className="w-full ps-10 pe-4 py-2.5 text-sm select-text bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-hidden focus:border-emerald-500"
              />
            </div>

            {categoryFilterChips.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {categoryFilterChips.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setSelectedCatId(chip.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1 ${
                      selectedCatId === chip.id
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    <span>{chip.primary}</span>
                    {chip.secondary && (
                      <span className="text-[10px] opacity-80 font-sans">· {chip.secondary}</span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Bestsellers Section: strictly sold_count > 0 or is_bestseller = true, sorted by sold_count DESC */}
          {bestsellerProducts.length > 0 && (
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/50 space-y-3 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Star className="w-4 h-4 text-amber-500 fill-amber-500 shrink-0" />
                  <span>{isAr ? 'الأكثر مبيعاً' : 'Bestsellers'}</span>
                </h2>
                <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400 font-mono tabular-nums">
                  {bestsellerProducts.length}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {bestsellerProducts.slice(0, 8).map((prod) => {
                  const soldCount = getProductSoldCount(prod);
                  const rawImgSrc = String(
                    ('image_url' in prod ? prod.image_url : '') ||
                      ('imageUrl' in prod ? prod.imageUrl : '') ||
                      prod.image ||
                      ''
                  ).trim();
                  const resolvedImgSrc = resolveCloudinaryImageUrl(rawImgSrc);
                  const imgSrc = resolvedImgSrc ? optimizeCloudinaryThumbnailUrl(resolvedImgSrc, 320) : '/no-image.png';
                  return (
                    <button
                      key={`best-${prod.id}`}
                      type="button"
                      onClick={() => isPreview && setSelectedPreviewProduct(prod)}
                      className="text-start rounded-xl bg-amber-50/40 dark:bg-slate-800/70 border border-amber-200/80 dark:border-amber-900/40 overflow-hidden hover:border-amber-400 transition-colors cursor-pointer"
                    >
                      <div className="aspect-[4/3] w-full bg-slate-100 dark:bg-slate-800 overflow-hidden relative">
                        <img
                          src={imgSrc}
                          alt={prod.name}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            const target = e.currentTarget;
                            console.error('[PublicCatalogView] Failed to load bestseller image:', {
                              product: prod.name,
                              rawImgSrc,
                              failedUrl: target.currentSrc || target.src
                            });
                            if (!target.dataset.rawRetryApplied && resolvedImgSrc && target.src !== resolvedImgSrc) {
                              target.dataset.rawRetryApplied = '1';
                              target.src = resolvedImgSrc;
                            } else if (!target.dataset.fallbackApplied) {
                              target.dataset.fallbackApplied = '1';
                              target.src = '/no-image.png';
                            }
                          }}
                        />
                        {soldCount > 0 && (
                          <span className="absolute bottom-1.5 end-1.5 px-1.5 py-0.5 rounded bg-amber-500/95 text-white text-[10px] font-bold font-mono tabular-nums">
                            {soldCount} {isAr ? 'مبيع' : 'sold'}
                          </span>
                        )}
                      </div>
                      <div className="p-2">
                        <div className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                          {prod.name}
                        </div>
                        <div className="text-[11px] font-mono font-black tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
                          {Number(prod.price || 0).toFixed(2)} {currencySymbol}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Product Grid */}
          {isPreview && isLoadingPreview ? (
            <div className="p-12 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-3">
              <Loader2 className="w-8 h-8 text-emerald-600 animate-spin mx-auto" />
              <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
                {isAr ? 'جاري تحميل المنتجات الحقيقية من الموقع...' : 'Loading live products...'}
              </p>
            </div>
          ) : isPreview && previewLoadError && catalogProducts.length === 0 ? (
            <div className="p-10 rounded-3xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 text-center space-y-3">
              <Package className="w-10 h-10 text-rose-400 mx-auto" />
              <p className="text-sm font-bold text-rose-700 dark:text-rose-300">
                {previewLoadError}
              </p>
              <button
                type="button"
                onClick={() => {
                  setIsLoadingPreview(true);
                  setPreviewLoadError(null);
                  void loadSupabaseStorefrontCatalog()
                    .then(({ catalog, error }) => {
                      if (catalog) {
                        setLiveCloudCatalog(catalog);
                        setPreviewLoadError(null);
                      } else {
                        setPreviewLoadError(
                          error || (isAr ? 'تعذر تحميل المنتجات' : 'Failed to load products')
                        );
                      }
                    })
                    .finally(() => setIsLoadingPreview(false));
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>{isAr ? 'إعادة المحاولة' : 'Retry'}</span>
              </button>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="p-10 rounded-3xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-2">
              <Package className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-500">
                {isPreview && catalogProducts.length === 0 && !searchTerm.trim()
                  ? isAr
                    ? 'ما كاين حتى منتوج منشور دابا فالموقع'
                    : 'No published products yet'
                  : isAr
                  ? 'ما كاين حتى نتيجة'
                  : 'No matching products available'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
            <div
              className={`grid gap-3.5 ${
                isPreview
                  ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5'
                  : 'grid-cols-2 sm:grid-cols-3'
              }`}
            >
              {visibleCatalogProducts.map((prod) => {
                const qty = quantities[prod.id] || 0;
                const rawImgSrc = String(
                  ('image_url' in prod ? prod.image_url : '') ||
                    ('imageUrl' in prod ? prod.imageUrl : '') ||
                    prod.image ||
                    ''
                ).trim();
                const resolvedImgSrc = resolveCloudinaryImageUrl(rawImgSrc);
                const imgSrc = resolvedImgSrc ? optimizeCloudinaryThumbnailUrl(resolvedImgSrc, 400) : '/no-image.png';
                const slides = getProductGallerySlides(prod);

                if (isPreview) {
                  return (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => setSelectedPreviewProduct(prod)}
                      className="text-start rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 hover:shadow-md overflow-hidden flex flex-col justify-between transition-all shadow-2xs cursor-pointer group"
                    >
                      <div className="aspect-[4/3] w-full bg-slate-100 dark:bg-slate-800 relative overflow-hidden flex items-center justify-center">
                        <img
                          src={imgSrc}
                          alt={prod.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          loading="lazy"
                          decoding="async"
                          onError={(e) => {
                            const target = e.currentTarget;
                            console.error('[PublicCatalogView] Failed to load product image:', {
                              product: prod.name,
                              rawImgSrc,
                              failedUrl: target.currentSrc || target.src
                            });
                            if (!target.dataset.rawRetryApplied && resolvedImgSrc && target.src !== resolvedImgSrc) {
                              target.dataset.rawRetryApplied = '1';
                              target.src = resolvedImgSrc;
                            } else if (!target.dataset.fallbackApplied) {
                              target.dataset.fallbackApplied = '1';
                              target.src = '/no-image.png';
                            }
                          }}
                        />
                        {slides.length > 1 && (
                          <span className="absolute bottom-2 end-2 px-2 py-0.5 rounded-md bg-black/70 text-white text-[10px] font-bold flex items-center gap-1">
                            <Images className="w-3 h-3" />
                            <span>{slides.length} {isAr ? 'صور' : 'photos'}</span>
                          </span>
                        )}
                        {Number(prod.stock ?? 0) <= 0 && (
                          <span className="absolute top-2 end-2 px-2 py-0.5 rounded-lg bg-rose-600/90 text-white text-[10px] font-bold">
                            {isAr ? 'غير متوفر' : 'Out of stock'}
                          </span>
                        )}
                      </div>

                      <div className="p-3 w-full flex-1 flex flex-col justify-between gap-2">
                        <h3 className="text-xs font-extrabold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                          {prod?.name ?? ''}
                        </h3>
                        <div className="flex items-center justify-between gap-1">
                          <div className="text-sm font-black text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
                            {Number(prod?.price ?? 0).toFixed(2)}{' '}
                            <span className="text-[11px] font-bold">{currencySymbol}</span>
                          </div>
                          <span className="text-[10px] font-bold text-slate-400">
                            {formatUnitLabel(prod.unitType)}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                }

                return (
                  <div
                    key={prod.id}
                    className={`rounded-2xl bg-white dark:bg-slate-900 border overflow-hidden flex flex-col justify-between transition-all shadow-2xs ${
                      qty > 0
                        ? 'border-emerald-500 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                    }`}
                  >
                    {/* Clickable Product Image -> opens 3-photo gallery modal */}
                    <button
                      type="button"
                      onClick={() => setSelectedPreviewProduct(prod)}
                      className="aspect-[4/3] w-full bg-slate-100 dark:bg-slate-800 relative overflow-hidden flex items-center justify-center cursor-pointer group focus:outline-none"
                    >
                      <img
                        src={imgSrc}
                        alt={prod.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        loading="lazy"
                        decoding="async"
                        onError={(e) => {
                          const target = e.currentTarget;
                          if (!target.dataset.fallbackApplied) {
                            target.dataset.fallbackApplied = '1';
                            target.src = '/no-image.png';
                          }
                        }}
                      />
                      {slides.length > 1 && (
                        <span className="absolute bottom-2 end-2 px-2 py-0.5 rounded-md bg-black/70 text-white text-[10px] font-bold flex items-center gap-1">
                          <Images className="w-3 h-3" />
                          <span>{slides.length} {isAr ? 'صور' : 'photos'}</span>
                        </span>
                      )}
                      {qty > 0 && (
                        <span className="absolute top-2 end-2 px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-xs font-black font-mono tabular-nums shadow">
                          ×{qty}
                        </span>
                      )}
                    </button>

                    {/* Product Info & Action */}
                    <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
                      <div>
                        <button
                          type="button"
                          onClick={() => setSelectedPreviewProduct(prod)}
                          className="text-start w-full hover:underline cursor-pointer"
                        >
                          <h3 className="text-xs font-extrabold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                            {prod?.name ?? ''}
                          </h3>
                        </button>
                        <div className="text-sm font-black text-emerald-600 dark:text-emerald-400 mt-1 font-mono tabular-nums">
                          {(prod?.price ?? 0).toFixed(2)} <span className="text-[11px] font-bold">{currencySymbol}</span>
                        </div>
                      </div>

                      {qty === 0 ? (
                        <button
                          type="button"
                          onClick={() => changeQty(prod.id, 1)}
                          className="w-full py-2 rounded-xl bg-slate-900 hover:bg-emerald-600 dark:bg-slate-800 dark:hover:bg-emerald-600 text-white text-xs font-bold transition-colors flex items-center justify-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{isAr ? 'أضف للطلب' : 'Add'}</span>
                        </button>
                      ) : (
                        <div className="flex items-center justify-between gap-1 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl p-1">
                          <button
                            type="button"
                            onClick={() => changeQty(prod.id, -1)}
                            className="w-7 h-7 rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center hover:bg-rose-50 hover:text-rose-600 transition-colors"
                          >
                            {qty <= 1 ? <Trash2 className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
                          </button>
                          <span className="font-mono font-black text-xs text-emerald-800 dark:text-emerald-300 tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => changeQty(prod.id, 1)}
                            className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center hover:bg-emerald-700 transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            {filteredProducts.length > visibleCatalogProducts.length && (
              <div
                ref={loadMoreCatalogRef}
                className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <span className="font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                  {isAr
                    ? `عرض ${visibleCatalogProducts.length} من أصل ${filteredProducts.length} منتج`
                    : `Showing ${visibleCatalogProducts.length} of ${filteredProducts.length}`}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setVisibleCatalogLimit((prev) =>
                        Math.min(filteredProducts.length, prev + CATALOG_PAGE_SIZE)
                      )
                    }
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                  >
                    {isAr ? `عرض المزيد (+${CATALOG_PAGE_SIZE})` : `Load +${CATALOG_PAGE_SIZE}`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleCatalogLimit(filteredProducts.length)}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold"
                  >
                    {isAr ? 'عرض الكل' : 'All'}
                  </button>
                </div>
              </div>
            )}
            </div>
          )}
        </div>

        {/* Cart & Delivery Checkout Sidebar (hidden in read-only preview mode) */}
        {!isPreview && (
        <form
          onSubmit={handleSubmitWhatsAppOrder}
          className="lg:col-span-5 p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 lg:sticky lg:top-24"
        >
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-emerald-600" />
              <span>{isAr ? 'سلة طلبك وإرسال واتساب' : 'Your Order & WhatsApp Checkout'}</span>
            </h2>
            {cartItems.length > 0 && (
              <button
                type="button"
                onClick={() => setQuantities({})}
                className="text-[11px] font-bold text-rose-600 hover:underline"
              >
                {isAr ? 'إفراغ السلة' : 'Clear'}
              </button>
            )}
          </div>

          {/* Selected Cart Items */}
          {cartItems.length === 0 ? (
            <div className="py-6 px-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-dashed border-slate-200 dark:border-slate-700 text-center text-xs text-slate-500">
              {isAr
                ? 'اختر المنتجات من الكتالوج لتظهر هنا ويُحسب المجموع تلقائياً.'
                : 'Select items from the catalog to build your order.'}
            </div>
          ) : (
            <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800">
              {cartItems.map((it) => (
                <div key={it.productId} className="p-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 dark:text-white truncate">{it?.productName ?? ''}</div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                      {it.quantity} × {(it?.price ?? 0).toFixed(2)} {currencySymbol}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {(it?.total ?? 0).toFixed(2)} {currencySymbol}
                    </span>
                    <button
                      type="button"
                      onClick={() => changeQty(it.productId, -it.quantity)}
                      className="p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Delivery Zone Selection */}
          <div className="space-y-2">
            <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-emerald-600" />
              <span>{isAr ? 'اختر منطقة التوصيل:' : 'Delivery Zone:'}</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2">
              {activeZones.map((zone) => {
                const isSelected = selectedZone?.id === zone.id;
                return (
                  <button
                    key={zone.id}
                    type="button"
                    onClick={() => setSelectedZoneId(zone.id)}
                    className={`p-2.5 rounded-xl border text-start flex items-center justify-between transition-all ${
                      isSelected
                        ? 'border-emerald-600 bg-emerald-50/80 dark:bg-emerald-950/40 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-extrabold text-slate-900 dark:text-white">{zone.name}</div>
                      {zone.estimatedMinutes !== undefined && (
                        <div className="text-[10px] text-slate-500">
                          {isAr ? `حوالي ${zone.estimatedMinutes} دقيقة` : `~${zone.estimatedMinutes} min`}
                        </div>
                      )}
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-lg text-xs font-black font-mono tabular-nums ${
                        zone.fee === 0
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200'
                      }`}
                    >
                      {zone.fee === 0 ? (isAr ? 'فابور (0)' : 'Free') : `+${zone.fee.toFixed(2)} ${currencySymbol}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Customer Info Inputs */}
          <div className="space-y-2.5">
            <div>
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 flex items-center gap-1 mb-1">
                <User className="w-3.5 h-3.5" />
                <span>{isAr ? 'الاسم الكامل *' : 'Full Name *'}</span>
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={isAr ? 'مثال: كريم بنعلي' : 'Customer Name'}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 flex items-center gap-1 mb-1">
                  <Phone className="w-3.5 h-3.5" />
                  <span>{isAr ? 'رقم الهاتف / واتساب' : 'Phone / WhatsApp'}</span>
                </label>
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="06XXXXXXXX"
                  className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 flex items-center gap-1 mb-1">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{isAr ? 'العنوان / الحي / الدوار' : 'Address'}</span>
                </label>
                <input
                  type="text"
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder={isAr ? 'رقم الدار أو الحي...' : 'Street / Neighborhood'}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>
            </div>

            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={isAr ? 'ملاحظة إضافية للطلب (اختياري)...' : 'Optional delivery note...'}
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
            />
          </div>

          {/* Totals Box */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">{isAr ? 'مجموع المنتجات:' : 'Items Subtotal:'}</span>
              <span className="font-mono font-bold tabular-nums">{itemsSubtotal.toFixed(2)} {currencySymbol}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">{isAr ? `التوصيل (${selectedZone?.name || ''}):` : 'Delivery Fee:'}</span>
              <span className="font-mono font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                {deliveryFee === 0 ? (isAr ? 'فابور (0.00)' : 'Free') : `+${deliveryFee.toFixed(2)} ${currencySymbol}`}
              </span>
            </div>
            <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between items-center text-sm font-black">
              <span>{isAr ? 'المجموع النهائي:' : 'Grand Total:'}</span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400 text-base tabular-nums">
                {grandTotal.toFixed(2)} {currencySymbol}
              </span>
            </div>
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="flex-1 py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              <Send className="w-4 h-4" />
              <span>{isAr ? 'إرسال الطلب واتساب تلقائياً' : 'Send Order via WhatsApp'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyOrderSummary}
              disabled={cartItems.length === 0}
              className="py-3 px-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-xs font-bold flex items-center gap-1.5 disabled:opacity-40"
              title={isAr ? 'نسخ نص الطلب' : 'Copy order message'}
            >
              {copiedMsg ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
        </form>
        )}
      </div>

      {/* Product Details & Swipeable Gallery Modal (Preview + Customer Catalog) */}
      {selectedPreviewProduct && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4"
          onClick={() => setSelectedPreviewProduct(null)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-lg overflow-hidden max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <ProductGalleryViewer
              slides={getProductGallerySlides(selectedPreviewProduct)}
              alt={selectedPreviewProduct.name}
              isAr={isAr}
              maxWidth={800}
              onClose={() => setSelectedPreviewProduct(null)}
            />

            <div className="p-5 space-y-4">
              <div className="space-y-1.5">
                <h2 className="text-lg font-black text-slate-900 dark:text-white leading-snug">
                  {selectedPreviewProduct.name}
                </h2>
                <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
                  {Number(selectedPreviewProduct.price ?? 0).toFixed(2)}{' '}
                  <span className="text-sm font-bold">{currencySymbol}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1">
                  <div className="text-slate-500 flex items-center gap-1 font-bold">
                    <Layers className="w-3.5 h-3.5" />
                    <span>{isAr ? 'القسم' : 'Category'}</span>
                  </div>
                  <div className="font-extrabold text-slate-900 dark:text-white truncate">
                    {resolveCategoryLabel(selectedPreviewProduct)}
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1">
                  <div className="text-slate-500 flex items-center gap-1 font-bold">
                    <Package className="w-3.5 h-3.5" />
                    <span>{isAr ? 'التوفر / المخزون' : 'Stock'}</span>
                  </div>
                  <div
                    className={`font-extrabold font-mono tabular-nums ${
                      Number(selectedPreviewProduct.stock ?? 0) > 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {Number(selectedPreviewProduct.stock ?? 0) > 0
                      ? `${Number(selectedPreviewProduct.stock)} ${formatUnitLabel(selectedPreviewProduct.unitType)}`
                      : isAr
                      ? 'غير متوفر'
                      : 'Out of stock'}
                  </div>
                </div>

                {selectedPreviewProduct.barcode && (
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1 col-span-2">
                    <div className="text-slate-500 flex items-center gap-1 font-bold">
                      <Barcode className="w-3.5 h-3.5" />
                      <span>{isAr ? 'الباركود' : 'Barcode'}</span>
                    </div>
                    <div className="font-mono font-bold text-slate-900 dark:text-white" dir="ltr">
                      {selectedPreviewProduct.barcode}
                    </div>
                  </div>
                )}

                {(selectedPreviewProduct.expiryDate || selectedPreviewProduct.expiry_date) && (
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1 col-span-2">
                    <div className="text-slate-500 flex items-center gap-1 font-bold">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تاريخ الصلاحية' : 'Expiry Date'}</span>
                    </div>
                    <div className="font-mono font-bold text-slate-900 dark:text-white" dir="ltr">
                      {selectedPreviewProduct.expiryDate || selectedPreviewProduct.expiry_date}
                    </div>
                  </div>
                )}
              </div>

              {!isPreview && (
                <div className="pt-1">
                  {(quantities[selectedPreviewProduct.id] || 0) === 0 ? (
                    <button
                      type="button"
                      onClick={() => changeQty(selectedPreviewProduct.id, 1)}
                      className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{isAr ? 'أضف للطلب' : 'Add to Order'}</span>
                    </button>
                  ) : (
                    <div className="flex items-center justify-between gap-2 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl p-1.5">
                      <button
                        type="button"
                        onClick={() => changeQty(selectedPreviewProduct.id, -1)}
                        className="w-9 h-9 rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
                      >
                        {(quantities[selectedPreviewProduct.id] || 0) <= 1 ? (
                          <Trash2 className="w-4 h-4" />
                        ) : (
                          <Minus className="w-4 h-4" />
                        )}
                      </button>
                      <span className="font-mono font-black text-sm text-emerald-800 dark:text-emerald-300 tabular-nums">
                        {quantities[selectedPreviewProduct.id] || 0}
                      </span>
                      <button
                        type="button"
                        onClick={() => changeQty(selectedPreviewProduct.id, 1)}
                        className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center hover:bg-emerald-700 transition-colors cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setSelectedPreviewProduct(null)}
                className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-extrabold transition-colors cursor-pointer"
              >
                {isAr ? 'إغلاق' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
