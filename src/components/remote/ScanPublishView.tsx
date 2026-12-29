import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePos } from '../../context/PosContext';
import { Product } from '../../types';
import {
  compressImageFile,
  detectImageFormatLabel,
  formatImageTypeLabelMessage,
  MAX_WEB_PRODUCT_IMAGE_BYTES,
  MAX_WEB_PRODUCT_IMAGE_DIM,
  MAX_WEBSITE_IMAGE_BYTES,
  MAX_WEBSITE_IMAGE_DIM,
  SAFE_RASTER_IMAGE_ACCEPT
} from '../../utils/imageUtils';
import { bluetoothScanner } from '../../utils/bluetoothScanner';
import { parseScaleBarcode } from '../../utils/scaleBarcode';
import { playSound } from '../../utils/audio';
import { matchesProductSearch } from '../../utils/searchUtils';
import {
  OFFICIAL_WEBSITE_URL,
  openExternalLinkSafely
} from '../../utils/remoteCatalog';
import { PublicCatalogView } from './PublicCatalogView';
import PublishedScreen from './PublishedScreen';

const BarcodeScannerModal = lazy(() =>
  import('../pos/BarcodeScannerModal').then((m) => ({ default: m.BarcodeScannerModal }))
);
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  ImagePlus,
  KeyRound,
  Layers,
  Loader2,
  MapPin,
  Package,
  Phone,
  Plus,
  Rocket,
  Save,
  ScanLine,
  Search,
  Sparkles,
  Star,
  Store,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import {
  CloudinaryPublicConfig,
  DEFAULT_CLOUDINARY_FOLDER,
  DEFAULT_CLOUDINARY_UPLOAD_PRESET,
  fetchCloudinaryConfig,
  getCloudinaryEnvStatus,
  getEnvCloudinaryConfig,
  resolveCloudinaryFilename,
  uploadProductImageToCloudinary
} from '../../utils/cloudinaryUpload';
import {
  fetchPublishedProductsFromSupabase,
  pushStoreSettingsToSupabase,
  setProductBestsellerInSupabase
} from '../../utils/supabaseSync';
import {
  getStoredPublishKey,
  retrySingleProductImageUpload,
  saveStoredPublishKey
} from '../../utils/cloudflarePublish';
import { publishProductsUnified } from '../../utils/dualCloudSync';
import { invalidateCloudflareWorkerCatalogCache } from '../../website/catalogService';
import {
  getImageRetryQueue,
  removeImageRetryItem,
  upsertImageRetryItem,
  type ImageRetryQueueItem
} from '../../utils/imageRetryQueue';
import {
  getProductSoldCount,
  isProductManualBestseller
} from '../../utils/bestsellers';
import { enrichProductWithCategoryNames } from '../../utils/categoryNames';
import {
  HubGroup,
  HubSectionCard,
  StickyPageHeader,
  useScrollRestore
} from '../ui/UnifiedLayout';
import { getSavedViewState, setSavedViewState } from '../../utils/viewStateMemory';
import { AgentSuggestionsPanel } from '../ai/AgentSuggestionsPanel';

type ScanPublishSection = 'hub' | 'spotlight' | 'batch' | 'website_profile' | 'cloudinary';

const DEFAULT_BATCH_SLOT_COUNT = 30;
const BATCH_SLOTS_STORAGE_KEY = 'kadi_pos_scan_publish_slots_v1';

interface BatchSlotItem {
  slotKey: string;
  productId: string | null;
  priceDraft: string;
}

function createEmptySlots(count: number, startIndex = 0): BatchSlotItem[] {
  return Array.from({ length: count }, (_, idx) => ({
    slotKey: `slot-${startIndex + idx + 1}-${Math.random().toString(36).slice(2, 6)}`,
    productId: null,
    priceDraft: ''
  }));
}

function loadInitialSlots(): BatchSlotItem[] {
  if (typeof window === 'undefined') {
    return createEmptySlots(DEFAULT_BATCH_SLOT_COUNT);
  }
  try {
    const raw = window.localStorage.getItem(BATCH_SLOTS_STORAGE_KEY);
    if (!raw) return createEmptySlots(DEFAULT_BATCH_SLOT_COUNT);
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length < DEFAULT_BATCH_SLOT_COUNT) {
      const base = Array.isArray(parsed) ? parsed : [];
      const mapped = base.map((it: unknown, idx: number) => {
        const obj = it && typeof it === 'object' ? (it as Record<string, unknown>) : {};
        return {
          slotKey: typeof obj.slotKey === 'string' ? obj.slotKey : `slot-${idx + 1}`,
          productId: typeof obj.productId === 'string' ? obj.productId : null,
          priceDraft: typeof obj.priceDraft === 'string' ? obj.priceDraft : ''
        };
      });
      return [
        ...mapped,
        ...createEmptySlots(
          Math.max(0, DEFAULT_BATCH_SLOT_COUNT - mapped.length),
          mapped.length
        )
      ];
    }
    return parsed.map((it: unknown, idx: number) => {
      const obj = it && typeof it === 'object' ? (it as Record<string, unknown>) : {};
      return {
        slotKey: typeof obj.slotKey === 'string' ? obj.slotKey : `slot-${idx + 1}`,
        productId: typeof obj.productId === 'string' ? obj.productId : null,
        priceDraft: typeof obj.priceDraft === 'string' ? obj.priceDraft : ''
      };
    });
  } catch {
    return createEmptySlots(DEFAULT_BATCH_SLOT_COUNT);
  }
}

function parsePriceNumber(raw: string): number {
  const normalized = (raw || '').replace(/,/g, '.').replace(/[^\d.]/g, '');
  const val = Number.parseFloat(normalized);
  if (!Number.isFinite(val) || val < 0) return 0;
  return Number(val.toFixed(2));
}

function formatUnitArabic(unitType?: string): string {
  switch (unitType) {
    case 'kg':
      return 'كغ';
    case 'gram':
      return 'غ';
    case 'liter':
      return 'لتر';
    case 'box':
      return 'صندوق';
    default:
      return 'حبة';
  }
}

export const ScanPublishView: React.FC = () => {
  const {
    products,
    categories,
    deliveryZones,
    settings,
    updateSettings,
    currencySymbol,
    language,
    updateProduct,
    updateProductAndSync,
    cloudSyncState,
    isOnline,
    bulkUpdateProducts,
    publishedWebProductIds,
    liveWebsiteProducts,
    liveWebsiteCatalogSynced,
    isSyncingPublishedFromWeb,
    refreshPublishedCatalogFromWebsite,
    publishProductsToWeb,
    unpublishProductFromWeb
  } = usePos();

  // Cached (10-min TTL) published count & IDs from Supabase unless forceRefresh is true
  const [livePublishedIds, setLivePublishedIds] = useState<Set<string>>(() => new Set());
  const [livePublishedCount, setLivePublishedCount] = useState<number | null>(null);
  const [isLoadingLivePublished, setIsLoadingLivePublished] = useState<boolean>(true);
  const [isPublishingAll, setIsPublishingAll] = useState<boolean>(false);
  const [publishKey, setPublishKey] = useState<string>(() => getStoredPublishKey());
  const [showPublishKey, setShowPublishKey] = useState<boolean>(false);
  const [cloudflarePublishStatus, setCloudflarePublishStatus] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const prevShowPublishedPageRef = useRef<boolean>(false);

  const loadLivePublishedFromSupabase = useCallback(async (forceRefresh = false): Promise<number | null> => {
    setIsLoadingLivePublished(true);
    try {
      const res = await fetchPublishedProductsFromSupabase({ forceRefresh });
      if (res.success) {
        const ids = new Set(res.products.map((p) => p.id));
        setLivePublishedIds(ids);
        setLivePublishedCount(res.count);
        return res.count;
      }
      return null;
    } finally {
      setIsLoadingLivePublished(false);
    }
  }, []);

  const markPublishedLocally = useCallback((productIds: string[]) => {
    setLivePublishedIds((prev) => {
      const next = new Set(prev);
      let added = 0;
      for (const rawId of productIds) {
        const id = String(rawId || '').trim();
        if (id && !next.has(id)) {
          next.add(id);
          added += 1;
        }
      }
      if (added > 0) {
        setLivePublishedCount((count) => (count ?? prev.size) + added);
      }
      return next;
    });
  }, []);

  const markUnpublishedLocally = useCallback((productId: string) => {
    const id = String(productId || '').trim();
    if (!id) return;
    setLivePublishedIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      setLivePublishedCount((count) => Math.max(0, (count ?? prev.size) - 1));
      return next;
    });
  }, []);

  useEffect(() => {
    void loadLivePublishedFromSupabase();
  }, [loadLivePublishedFromSupabase]);

  useEffect(() => {
    void refreshPublishedCatalogFromWebsite();
  }, [refreshPublishedCatalogFromWebsite]);

  const isAr = language === 'ar';

  // Edit Website ("تعديل الموقع") Top Section State
  const savedWebsiteImage = settings.websiteImage || settings.storeLogo || '';
  const savedStoreName = settings.storeName || '';
  const savedStorePhone = settings.whatsappBusinessPhone || settings.phone || '';
  const savedStoreAddress = settings.address || '';
  const savedStoreDescription = settings.storeDescription || '';

  const [draftWebsiteImage, setDraftWebsiteImage] = useState<string>(savedWebsiteImage);
  const [draftStoreName, setDraftStoreName] = useState<string>(savedStoreName);
  const [draftStorePhone, setDraftStorePhone] = useState<string>(savedStorePhone);
  const [draftStoreAddress, setDraftStoreAddress] = useState<string>(savedStoreAddress);
  const [draftStoreDescription, setDraftStoreDescription] = useState<string>(savedStoreDescription);
  const [isWebsiteDraftDirty, setIsWebsiteDraftDirty] = useState(false);
  const [isCompressingWebsiteImage, setIsCompressingWebsiteImage] = useState(false);
  const [isSavingWebsiteProfile, setIsSavingWebsiteProfile] = useState(false);
  const [activeSection, setActiveSectionState] = useState<ScanPublishSection>(() =>
    getSavedViewState<ScanPublishSection>('scanPublish.activeSection', 'hub')
  );
  const activeSectionRef = useRef<ScanPublishSection>(activeSection);
  activeSectionRef.current = activeSection;

  const setActiveSection = useCallback((section: ScanPublishSection) => {
    setActiveSectionState(section);
    setSavedViewState('scanPublish.activeSection', section);
  }, []);

  const { ref: scanPublishScrollRef, onScroll: handleScanPublishScroll } = useScrollRestore(
    `scan_publish_${activeSection}`
  );

  useEffect(() => {
    if (isWebsiteDraftDirty) return;
    setDraftWebsiteImage(savedWebsiteImage);
    setDraftStoreName(savedStoreName);
    setDraftStorePhone(savedStorePhone);
    setDraftStoreAddress(savedStoreAddress);
    setDraftStoreDescription(savedStoreDescription);
  }, [
    isWebsiteDraftDirty,
    savedWebsiteImage,
    savedStoreName,
    savedStorePhone,
    savedStoreAddress,
    savedStoreDescription
  ]);

  // Top Search & Suggestions
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Active Spotlight Product
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [draftPrice, setDraftPrice] = useState<string>('');
  const [pendingPhoto, setPendingPhoto] = useState<string>('');
  const [isCompressingPhoto, setIsCompressingPhoto] = useState(false);
  const [compressingSlotProductId, setCompressingSlotProductId] = useState<string | null>(null);
  const [isPublishingSingle, setIsPublishingSingle] = useState(false);
  const [isTogglingBestseller, setIsTogglingBestseller] = useState(false);
  const [isSavingPhoto, setIsSavingPhoto] = useState(false);
  const [publishResultStatus, setPublishResultStatus] = useState<{
    ok: boolean;
    message: string;
    imageUrl?: string;
    canRetryImage?: boolean;
  } | null>(null);

  // Cloudinary Auto-Publish Config (editable Cloud Name, Upload Preset, and Folder)
  const [cloudinaryConfig, setCloudinaryConfig] = useState<CloudinaryPublicConfig | null>(null);
  const [cloudinaryConfigLoaded, setCloudinaryConfigLoaded] = useState(false);
  const [cloudinaryCloudNameDraft, setCloudinaryCloudNameDraft] = useState<string>(
    () => settings.cloudinaryCloudName || getEnvCloudinaryConfig().cloudName || ''
  );
  const [cloudinaryUploadPresetDraft, setCloudinaryUploadPresetDraft] = useState<string>(
    () => settings.cloudinaryUploadPreset || getEnvCloudinaryConfig().uploadPreset || ''
  );
  const [cloudinaryFolderDraft, setCloudinaryFolderDraft] = useState<string>(
    () => settings.cloudinaryFolder || getEnvCloudinaryConfig().folder || DEFAULT_CLOUDINARY_FOLDER
  );
  const [imageRetryQueue, setImageRetryQueue] = useState<ImageRetryQueueItem[]>(() =>
    getImageRetryQueue()
  );
  const [retryingImageProductId, setRetryingImageProductId] = useState<string | null>(null);
  const [showCloudinaryPanel, setShowCloudinaryPanel] = useState(false);

  const refreshImageRetryQueue = useCallback(() => {
    setImageRetryQueue(getImageRetryQueue());
  }, []);

  useEffect(() => {
    let active = true;
    void fetchCloudinaryConfig()
      .then((cfg) => {
        if (!active) return;
        setCloudinaryConfig(cfg);
        if (!settings.cloudinaryCloudName && cfg.cloudName) {
          setCloudinaryCloudNameDraft(cfg.cloudName);
        }
        if (!settings.cloudinaryUploadPreset && cfg.uploadPreset) {
          setCloudinaryUploadPresetDraft(cfg.uploadPreset);
        }
        if (!settings.cloudinaryFolder && cfg.folder) {
          setCloudinaryFolderDraft(cfg.folder);
        }
      })
      .finally(() => {
        if (active) setCloudinaryConfigLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [settings.cloudinaryCloudName, settings.cloudinaryUploadPreset, settings.cloudinaryFolder]);

  useEffect(() => {
    if (settings.cloudinaryCloudName) {
      setCloudinaryCloudNameDraft(settings.cloudinaryCloudName);
    }
  }, [settings.cloudinaryCloudName]);

  useEffect(() => {
    if (settings.cloudinaryUploadPreset) {
      setCloudinaryUploadPresetDraft(settings.cloudinaryUploadPreset);
    }
  }, [settings.cloudinaryUploadPreset]);

  useEffect(() => {
    if (settings.cloudinaryFolder) {
      setCloudinaryFolderDraft(settings.cloudinaryFolder);
    }
  }, [settings.cloudinaryFolder]);

  const cloudinaryEnvStatus = getCloudinaryEnvStatus({
    cloudNameOverride: settings.cloudinaryCloudName || cloudinaryCloudNameDraft,
    uploadPresetOverride: settings.cloudinaryUploadPreset || cloudinaryUploadPresetDraft,
    folderOverride: settings.cloudinaryFolder || cloudinaryFolderDraft,
    serverConfig: cloudinaryConfig
  });
  const effectiveCloudinaryCloudName = cloudinaryEnvStatus.cloudName;
  const effectiveCloudinaryUploadPreset = cloudinaryEnvStatus.uploadPreset;
  const effectiveCloudinaryFolder = cloudinaryEnvStatus.folder;

  // Batch Publishing Grid (30 slots default + "زيد بلاصة")
  const [slots, setSlots] = useState<BatchSlotItem[]>(() => loadInitialSlots());
  const [autoFillOnScan, setAutoFillOnScan] = useState<boolean>(true);
  const [isPublishingBatch, setIsPublishingBatch] = useState(false);
  const [activeSlotPickerIndex, setActiveSlotPickerIndex] = useState<number | null>(null);
  const [slotPickerQuery, setSlotPickerQuery] = useState('');

  // Scanners & Modals
  const [showBarcodeModal, setShowBarcodeModal] = useState(false);
  const [barcodeScanTarget, setBarcodeScanTarget] = useState<'spotlight' | number>('spotlight');
  const [showWebsitePreview, setShowWebsitePreview] = useState(false);
  const [showPublishedPage, setShowPublishedPage] = useState(false);

  // Keep live count local when returning from the Published page (no redundant full refetch)
  useEffect(() => {
    prevShowPublishedPageRef.current = showPublishedPage;
  }, [showPublishedPage]);
  const [copiedLink, setCopiedLink] = useState(false);

  // Clean feedback banner
  const [feedbackBanner, setFeedbackBanner] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, ok = true) => {
    setFeedbackBanner({ ok, text });
    if (feedbackTimerRef.current) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedbackBanner(null);
    }, 3800);
  }, []);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const productsById = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) {
      map.set(p.id, p);
    }
    return map;
  }, [products]);

  const categoriesById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) {
      map.set(c.id, isAr ? c.name : c.nameEn || c.name);
    }
    return map;
  }, [categories, isAr]);

  const publishedIdSet = livePublishedIds;
  const displayedPublishedCount = livePublishedCount ?? livePublishedIds.size;

  const activeProduct = useMemo(
    () => (selectedProductId ? productsById.get(selectedProductId) || null : null),
    [selectedProductId, productsById]
  );

  // Keep draft price & photo synced when selecting a new product
  useEffect(() => {
    setPublishResultStatus(null);
    if (activeProduct) {
      setDraftPrice(String(activeProduct.price ?? ''));
      setPendingPhoto(
        activeProduct.image_url || activeProduct.imageUrl || activeProduct.image || ''
      );
    } else {
      setDraftPrice('');
      setPendingPhoto('');
    }
  }, [activeProduct?.id]);

  // Keep spotlight price synced if edited elsewhere while active
  useEffect(() => {
    if (activeProduct) {
      setDraftPrice(String(activeProduct.price ?? ''));
    }
  }, [activeProduct?.price]);

  // Keep spotlight photo synced if updated externally when no unsaved local edit pending
  useEffect(() => {
    if (activeProduct && !pendingPhoto && activeProduct.image) {
      setPendingPhoto(activeProduct.image);
    }
  }, [activeProduct?.image, pendingPhoto]);

  // Persist slots & prune deleted products cleanly
  useEffect(() => {
    setSlots((prev) => {
      let changed = false;
      const cleaned = prev.map((s) => {
        if (s.productId && !productsById.has(s.productId)) {
          changed = true;
          return { ...s, productId: null, priceDraft: '' };
        }
        return s;
      });
      return changed ? cleaned : prev;
    });
  }, [productsById]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(BATCH_SLOTS_STORAGE_KEY, JSON.stringify(slots));
    } catch {
      // ignore storage quota errors
    }
  }, [slots]);

  const assignProductToSlot = useCallback(
    (product: Product, targetSlotIdx?: number) => {
      setSlots((prev) => {
        // Avoid duplicates across batch slots unless user explicitly targets an index
        const alreadyIdx = prev.findIndex((s) => s.productId === product.id);
        if (alreadyIdx !== -1 && targetSlotIdx === undefined) {
          return prev.map((s, idx) =>
            idx === alreadyIdx
              ? { ...s, priceDraft: String(product.price ?? '') }
              : s
          );
        }

        const idxToUse =
          targetSlotIdx !== undefined
            ? targetSlotIdx
            : prev.findIndex((s) => s.productId === null);

        if (idxToUse === -1) {
          // Auto-expand cleanly if user scans past current slot count
          return [
            ...prev,
            {
              slotKey: `slot-${prev.length + 1}-${Date.now()}`,
              productId: product.id,
              priceDraft: String(product.price ?? '')
            }
          ];
        }

        return prev.map((s, idx) =>
          idx === idxToUse
            ? { ...s, productId: product.id, priceDraft: String(product.price ?? '') }
            : s
        );
      });
    },
    []
  );

  const selectSpotlightProduct = useCallback(
    (product: Product, options?: { alsoAddToBatch?: boolean; slotIndex?: number }) => {
      setSelectedProductId(product.id);
      setPublishResultStatus(null);
      setDraftPrice(String(product.price ?? ''));
      setPendingPhoto(product.image_url || product.imageUrl || product.image || '');
      setShowSearchDropdown(false);
      if (options?.slotIndex !== undefined) {
        assignProductToSlot(product, options.slotIndex);
      } else if (options?.alsoAddToBatch) {
        assignProductToSlot(product);
      }
      if (activeSectionRef.current !== 'batch' && activeSectionRef.current !== 'spotlight') {
        setActiveSection('spotlight');
      }
    },
    [assignProductToSlot, setActiveSection]
  );

  // Listen if a brand-new product was saved from the unknown-barcode popup
  useEffect(() => {
    const handleQuickCreated = (evt: Event) => {
      const detail = (evt as CustomEvent<{ product?: Product }>).detail;
      if (detail?.product) {
        selectSpotlightProduct(detail.product, { alsoAddToBatch: autoFillOnScan });
        showToast(
          isAr
            ? `تسجلات "${detail.product.name}" وتزادت دابا باش تنشرها`
            : `Added "${detail.product.name}" ready to publish`
        );
      }
    };
    window.addEventListener('kadi:quick-barcode-product-created', handleQuickCreated);
    return () =>
      window.removeEventListener('kadi:quick-barcode-product-created', handleQuickCreated);
  }, [selectSpotlightProduct, autoFillOnScan, isAr, showToast]);

  const handleBarcodeLookup = useCallback(
    (rawCode: string, target: 'spotlight' | number = 'spotlight') => {
      const clean = (rawCode || '').trim();
      if (!clean) return;

      const scaleParsed = parseScaleBarcode(clean, products, settings.scaleBarcodeConfig);
      const matched =
        scaleParsed?.product ||
        products.find(
          (p) =>
            (p.barcode && p.barcode.trim() === clean) ||
            (p.sku && p.sku.trim().toLowerCase() === clean.toLowerCase())
        );

      if (matched) {
        if (settings.bluetoothSoundFeedback !== false) {
          playSound('beep');
        }
        if (typeof target === 'number') {
          selectSpotlightProduct(matched, { slotIndex: target });
          setShowBarcodeModal(false);
          showToast(
            isAr
              ? `تم وضع "${matched.name}" في البلاصة #${target + 1}`
              : `Placed "${matched.name}" in slot #${target + 1}`
          );
        } else {
          selectSpotlightProduct(matched, { alsoAddToBatch: autoFillOnScan });
          showToast(
            isAr
              ? `لقينا "${matched.name}" (${Number(matched.price || 0).toFixed(2)} ${currencySymbol})`
              : `Found "${matched.name}"`
          );
        }
        return;
      }

      playSound('error');
      setShowBarcodeModal(false);
      window.dispatchEvent(
        new CustomEvent('kadi:open-quick-new-barcode', {
          detail: {
            barcode: clean,
            sourceContext: 'inventory'
          }
        })
      );
    },
    [
      products,
      settings.scaleBarcodeConfig,
      settings.bluetoothSoundFeedback,
      selectSpotlightProduct,
      autoFillOnScan,
      currencySymbol,
      isAr,
      showToast
    ]
  );

  // Capture physical USB / Bluetooth HID scanner while Scan & Publish is active
  useEffect(() => {
    if (showBarcodeModal || activeSlotPickerIndex !== null) {
      bluetoothScanner.popScope('scan_publish');
      return;
    }
    bluetoothScanner.pushScope('scan_publish');
    const unsub = bluetoothScanner.onScan((payload) => {
      if (bluetoothScanner.getActiveScope() !== 'scan_publish') return;
      handleBarcodeLookup(payload.barcode, 'spotlight');
    });
    return () => {
      unsub();
      bluetoothScanner.popScope('scan_publish');
    };
  }, [showBarcodeModal, activeSlotPickerIndex, handleBarcodeLookup]);

  const categorySearchTextById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) {
      map.set(c.id, `${c.name ?? ''} ${c.nameEn ?? ''}`.trim());
    }
    return map;
  }, [categories]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) {
      return products.slice(0, 12);
    }
    return products
      .filter((p) => matchesProductSearch(p, q, categorySearchTextById.get(p.categoryId)))
      .slice(0, 24);
  }, [products, searchQuery, categorySearchTextById]);

  const missingPhotoSuggestions = useMemo(
    () => products.filter((p) => !p.image).slice(0, 6),
    [products]
  );

  // Spotlight photo upload ("اختيار صورة" / "كاميرا"):
  // auto-resizes to 800x800 (<= 2MB), deletes old Cloudinary asset if replacing,
  // uploads to kadi-pos/<barcode>.png, stores `image_url`, and updates live preview.
  const handleSpotlightFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeProduct) return;
    setIsCompressingPhoto(true);
    setPublishResultStatus(null);

    const detectedType = await detectImageFormatLabel(file);
    const objectPreviewUrl =
      typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
        ? URL.createObjectURL(file)
        : '';
    if (objectPreviewUrl) {
      setPendingPhoto(objectPreviewUrl);
    }

    try {
      let cloudinaryUrl = '';
      let imageErrorDetail = '';
      let uploadedFileName = '';

      const previousSavedPublicImage = (
        activeProduct.image_url ||
        activeProduct.imageUrl ||
        activeProduct.image ||
        ''
      ).trim();
      const keptOldImageUrl = /^https?:\/\//i.test(previousSavedPublicImage)
        ? previousSavedPublicImage
        : '';

      try {
        const uploaded = await uploadProductImageToCloudinary({
          fileOrDataUrl: file,
          barcode: activeProduct.barcode,
          productId: activeProduct.id,
          previousImageUrl: keptOldImageUrl || undefined,
          cloudNameOverride: effectiveCloudinaryCloudName,
          uploadPresetOverride: effectiveCloudinaryUploadPreset,
          folderOverride: effectiveCloudinaryFolder
        });
        cloudinaryUrl = uploaded.image_url;
        uploadedFileName = uploaded.fileName;
        setPendingPhoto(cloudinaryUrl);
        removeImageRetryItem(activeProduct.id);
        refreshImageRetryQueue();
      } catch (imgErr) {
        const rawMsg = imgErr instanceof Error ? imgErr.message : '';
        imageErrorDetail = rawMsg.includes('نوع الصورة:')
          ? rawMsg
          : formatImageTypeLabelMessage(detectedType, rawMsg || 'تعذر معالجة الصورة');
        setPendingPhoto(keptOldImageUrl);
        // Save product to retry queue so user can retry image upload ONLY later
        const fileAsDataUrl = await new Promise<string | undefined>((resolve) => {
          try {
            const reader = new FileReader();
            reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : undefined);
            reader.onerror = () => resolve(undefined);
            reader.readAsDataURL(file);
          } catch {
            resolve(undefined);
          }
        });
        upsertImageRetryItem({
          productId: activeProduct.id,
          productName: activeProduct.name || activeProduct.id,
          barcode: activeProduct.barcode,
          reason: imageErrorDetail,
          cloudName: effectiveCloudinaryCloudName,
          uploadPreset: effectiveCloudinaryUploadPreset,
          previousImageUrl: keptOldImageUrl || undefined,
          localImageSource: fileAsDataUrl,
          slotSuffix: 'slot_1'
        });
        refreshImageRetryQueue();
      }

      const finalImageUrl = cloudinaryUrl || keptOldImageUrl;
      const cleanPrice = parsePriceNumber(draftPrice);
      const shouldUpdatePrice = cleanPrice > 0 && Number(cleanPrice) !== Number(activeProduct.price);
      const updates: Partial<Product> = cloudinaryUrl
        ? {
            image: cloudinaryUrl,
            imageUrl: cloudinaryUrl,
            image_url: cloudinaryUrl,
            ...(shouldUpdatePrice ? { price: cleanPrice } : {})
          }
        : {
            ...(shouldUpdatePrice ? { price: cleanPrice } : {})
          };

      const syncRes =
        Object.keys(updates).length > 0
          ? await updateProductAndSync(activeProduct.id, updates)
          : { cloudSynced: true, error: undefined };

      if (shouldUpdatePrice) {
        setSlots((prev) =>
          prev.map((s) =>
            s.productId === activeProduct.id ? { ...s, priceDraft: String(cleanPrice) } : s
          )
        );
      }

      const nextProductsOverride = products.map((p) =>
        p.id === activeProduct.id
          ? {
              ...p,
              image: finalImageUrl,
              imageUrl: finalImageUrl,
              image_url: finalImageUrl,
              ...(shouldUpdatePrice ? { price: cleanPrice } : {}),
              updatedAt: Date.now()
            }
          : p
      );

      const res = await publishProductsToWeb([activeProduct.id], {
        mode: 'merge',
        productsOverride: nextProductsOverride
      });

      if (!syncRes.cloudSynced || !res.cloudSynced) {
        playSound('error');
        const errText = isAr
          ? `فشل النشر في Supabase: ${syncRes.error || res.error || 'خطأ'}${imageErrorDetail ? ` (${imageErrorDetail})` : ''}`
          : `Publish failed: save error`;
        setPublishResultStatus({
          ok: false,
          message: errText,
          ...(finalImageUrl ? { imageUrl: finalImageUrl } : {}),
          canRetryImage: Boolean(imageErrorDetail)
        });
        showToast(errText, false);
        return;
      }

      markPublishedLocally([activeProduct.id]);
      if (!cloudinaryUrl) {
        playSound('beep');
        const warnPublishedMsg = isAr
          ? keptOldImageUrl
            ? `تحذير: تم نشر "${activeProduct.name}" بالصورة القديمة — فشل رفع الصورة الجديدة. ${imageErrorDetail}`
            : `تحذير: تم نشر "${activeProduct.name}" بدون صورة — ${imageErrorDetail}`
          : `Published "${activeProduct.name}" ${keptOldImageUrl ? 'with old photo' : 'without photo'} (${imageErrorDetail})`;
        setPublishResultStatus({
          ok: true,
          message: warnPublishedMsg,
          ...(keptOldImageUrl ? { imageUrl: keptOldImageUrl } : {}),
          canRetryImage: true
        });
        showToast(warnPublishedMsg, true);
        return;
      }

      playSound('beep');
      const okText = isAr
        ? `تم النشر: رُفعت الصورة (${uploadedFileName}) وحُفظت في image_url على الموقع`
        : `Published: uploaded ${uploadedFileName} & saved image_url`;
      setPublishResultStatus({ ok: true, message: okText, imageUrl: cloudinaryUrl });
      showToast(okText, true);
    } catch (err) {
      playSound('error');
      const errMsg = err instanceof Error ? err.message : '';
      const failText = isAr
        ? `فشل النشر (${formatImageTypeLabelMessage(detectedType)}): ${errMsg || 'خطأ غير متوقع'}`
        : `Publish failed (${detectedType}): ${errMsg || 'Unexpected error'}`;
      setPublishResultStatus({ ok: false, message: failText });
      showToast(failText, false);
    } finally {
      if (objectPreviewUrl && typeof URL !== 'undefined') {
        setTimeout(() => URL.revokeObjectURL(objectPreviewUrl), 3000);
      }
      setIsCompressingPhoto(false);
      if (e.target) e.target.value = '';
    }
  };

  // Spotlight save photo permanently into app & Firestore
  const handleSaveSpotlightPhotoOnly = async () => {
    if (!activeProduct || !pendingPhoto) return;
    setIsSavingPhoto(true);
    try {
      const syncRes = await updateProductAndSync(activeProduct.id, { image: pendingPhoto });
      if (isOnline && cloudSyncState.isSignedIn && !syncRes.cloudSynced) {
        playSound('error');
        showToast(
          isAr
            ? `فشل حفظ الصورة في Firestore: ${syncRes.error || 'خطأ غير معروف'}`
            : `Firestore image save failed: ${syncRes.error || 'Unknown error'}`,
          false
        );
        return;
      }
      playSound('beep');
      showToast(
        isAr
          ? `تحفظات صورة "${activeProduct.name}" في التطبيق بنجاح`
          : `Photo saved to app for "${activeProduct.name}"`
      );
    } finally {
      setIsSavingPhoto(false);
    }
  };

  // Spotlight save edited price into app
  const handleSaveSpotlightPriceOnly = async () => {
    if (!activeProduct) return;
    const cleanPrice = parsePriceNumber(draftPrice);
    if (cleanPrice <= 0) {
      showToast(isAr ? 'دخل ثمن صحيح أكبر من 0' : 'Enter a valid price > 0', false);
      return;
    }
    const syncRes = await updateProductAndSync(activeProduct.id, { price: cleanPrice });
    // Sync batch slot draft if this product is also in batch list
    setSlots((prev) =>
      prev.map((s) =>
        s.productId === activeProduct.id ? { ...s, priceDraft: String(cleanPrice) } : s
      )
    );
      if (isOnline && !syncRes.cloudSynced) {
        if (syncRes.queuedOffline) {
          playSound('beep');
          showToast(
            isAr
              ? `تم حفظ ثمن "${activeProduct.name}" (${cleanPrice.toFixed(2)} ${currencySymbol}) محلياً وفي انتظار المزامنة`
              : `Saved price locally & queued for sync`,
            true
          );
          return;
        }
        playSound('error');
        showToast(
          isAr
            ? `حفظ محلياً فقط — فشل تحديث الثمن السحابي: ${syncRes.error || 'خطأ'}`
            : `Kept locally — cloud price save failed: ${syncRes.error || 'Error'}`,
          false
        );
        return;
      }
    playSound('beep');
    showToast(
      isAr
        ? `تبدل ثمن "${activeProduct.name}" إلى ${cleanPrice.toFixed(2)} ${currencySymbol}`
        : `Updated price for "${activeProduct.name}"`
    );
  };

  // Single focal CTA: "نشر في الموقع" — uploads once to Cloudinary & syncs unified payload to Supabase + Cloudflare
  const handlePublishSpotlightNow = async () => {
    if (!activeProduct) return;
    const cleanPrice = parsePriceNumber(draftPrice);
    if (cleanPrice <= 0) {
      const msg = isAr ? 'فشل النشر: المرجو كتابة الثمن قبل النشر' : 'Enter a valid price';
      setPublishResultStatus({ ok: false, message: msg });
      showToast(msg, false);
      return;
    }

    setIsPublishingSingle(true);
    setPublishResultStatus(null);
    try {
      saveStoredPublishKey(publishKey);

      const trimmedPending = (pendingPhoto || '').trim();
      const hasNewHttpPending = Boolean(trimmedPending && /^https?:\/\//i.test(trimmedPending));
      const hasNewLocalPending = Boolean(
        trimmedPending && /^(data:image\/|blob:)/i.test(trimmedPending)
      );
      const pendingDiffersFromSaved =
        Boolean(trimmedPending) &&
        trimmedPending !==
          (activeProduct.image_url || activeProduct.imageUrl || activeProduct.image || '').trim();

      const candidateProduct: Product = {
        ...activeProduct,
        price: cleanPrice,
        updatedAt: Date.now(),
        ...(hasNewHttpPending
          ? {
              image: trimmedPending,
              imageUrl: trimmedPending,
              image_url: trimmedPending
            }
          : hasNewLocalPending && pendingDiffersFromSaved
          ? {
              image: trimmedPending,
              imageUrl: undefined,
              image_url: undefined
            }
          : {})
      };

      const dualRes = await publishProductsUnified([candidateProduct], {
        categories,
        allProducts: products,
        cloudinaryConfig: {
          cloudNameOverride: effectiveCloudinaryCloudName,
          uploadPresetOverride: effectiveCloudinaryUploadPreset,
          folderOverride: effectiveCloudinaryFolder
        },
        secretKeyOverride: publishKey,
        forceUploadSlot1: hasNewLocalPending && pendingDiffersFromSaved
      });
      refreshImageRetryQueue();

      const cfInvalidKey = dualRes.cloudflare.enabled && dualRes.cloudflare.status === 403;
      const singleFailedReason = dualRes.failedProducts?.[0]?.reason;
      if (cfInvalidKey || !dualRes.anyOk || dualRes.products.length === 0) {
        playSound('error');
        const failMsg = cfInvalidKey
          ? 'Clé incorrecte'
          : singleFailedReason ||
            dualRes.cloudflare.error ||
            dualRes.supabase.error ||
            'فشل النشر السحابي';
        setPublishResultStatus({
          ok: false,
          message: failMsg,
          canRetryImage: Boolean(singleFailedReason) || dualRes.cloudflare.status === 0
        });
        showToast(failMsg, false);
        return;
      }

      const resolvedProduct = dualRes.products[0];
      const resolvedPrimaryUrl =
        resolvedProduct.image_url || resolvedProduct.imageUrl || '';

      updateProduct(
        activeProduct.id,
        {
          price: cleanPrice,
          published: true,
          is_published: true,
          canonicalId: resolvedProduct.canonicalId,
          canonical_id: resolvedProduct.canonical_id,
          syncVersion: resolvedProduct.syncVersion,
          sync_version: resolvedProduct.sync_version,
          ...(resolvedProduct.publishSlot ? { publishSlot: resolvedProduct.publishSlot } : {}),
          ...(resolvedPrimaryUrl
            ? {
                image: resolvedPrimaryUrl,
                imageUrl: resolvedPrimaryUrl,
                image_url: resolvedPrimaryUrl
              }
            : {}),
          ...(resolvedProduct.imageProduct ? { imageProduct: resolvedProduct.imageProduct, image_2: resolvedProduct.imageProduct } : {}),
          ...(resolvedProduct.imageUsage ? { imageUsage: resolvedProduct.imageUsage, image_3: resolvedProduct.imageUsage } : {})
        },
        { skipAutoCloudPush: true }
      );
      invalidateCloudflareWorkerCatalogCache();

      setSlots((prev) =>
        prev.map((s) =>
          s.productId === activeProduct.id ? { ...s, priceDraft: String(cleanPrice) } : s
        )
      );

      if (resolvedPrimaryUrl && resolvedPrimaryUrl !== trimmedPending) {
        setPendingPhoto(resolvedPrimaryUrl);
      }

      markPublishedLocally([activeProduct.id]);
      const queueNote =
        dualRes.supabase.queued && dualRes.cloudflare.ok
          ? ' · Supabase في الانتظار'
          : dualRes.cloudflare.queued && dualRes.supabase.ok
          ? ' · Cloudflare في الانتظار'
          : '';
      const okMsg = `Publication réussie${queueNote}`;
      playSound('beep');
      setPublishResultStatus({
        ok: true,
        message: okMsg,
        imageUrl: resolvedPrimaryUrl || undefined
      });
      showToast(okMsg, true);
    } catch (err) {
      playSound('error');
      const failMsg = err instanceof Error && err.message ? err.message : 'Erreur réseau';
      setPublishResultStatus({ ok: false, message: failMsg, canRetryImage: true });
      showToast(failMsg, false);
    } finally {
      setIsPublishingSingle(false);
    }
  };

  // Retry ONLY image upload for a single product without republishing all products
  const handleRetrySingleImageOnly = async (productId: string, queueItem?: ImageRetryQueueItem) => {
    const product = productsById.get(productId);
    if (!product) {
      showToast(isAr ? 'المنتج غير موجود في التطبيق' : 'Product not found', false);
      return;
    }
    setRetryingImageProductId(productId);
    try {
      const res = await retrySingleProductImageUpload({
        product,
        localImageSource: queueItem?.localImageSource,
        previousImageUrl: queueItem?.previousImageUrl,
        slotSuffix: queueItem?.slotSuffix || 'slot_1',
        allProducts: products,
        cloudinaryConfig: {
          cloudNameOverride: effectiveCloudinaryCloudName,
          uploadPresetOverride: effectiveCloudinaryUploadPreset,
          folderOverride: effectiveCloudinaryFolder
        }
      });
      refreshImageRetryQueue();
      if (!res.ok || !res.imageUrl) {
        playSound('error');
        const errMsg = res.error || 'تعذر إعادة رفع الصورة إلى Cloudinary';
        showToast(errMsg, false);
        if (selectedProductId === productId) {
          setPublishResultStatus({
            ok: false,
            message: errMsg,
            canRetryImage: true
          });
        }
        return;
      }
      await updateProductAndSync(productId, {
        image: res.imageUrl,
        imageUrl: res.imageUrl,
        image_url: res.imageUrl,
        ...(res.slot ? { publishSlot: res.slot } : {})
      });
      if (selectedProductId === productId) {
        setPendingPhoto(res.imageUrl);
        setPublishResultStatus({
          ok: true,
          message: isAr ? 'تمت إعادة رفع الصورة بنجاح وحفظ الرابط!' : 'Image uploaded successfully!',
          imageUrl: res.imageUrl,
          canRetryImage: false
        });
      }
      playSound('beep');
      showToast(isAr ? `تْرفْعات صورة "${product.name}" بنجاح!` : `Retried image uploaded for ${product.name}`, true);
    } finally {
      setRetryingImageProductId(null);
    }
  };

  // Batch slot photo upload right inside any of the 30+ cards:
  // auto-resizes to 800x800 (<= 2MB), deletes old image & uploads to Cloudinary, saves `image_url`, pushes live
  const handleSlotFileUpload = async (
    slotIndex: number,
    productId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressingSlotProductId(productId);
    const detectedType = await detectImageFormatLabel(file);
    try {
      const slotEntry = slots[slotIndex];
      const existingProd = productsById.get(productId);
      let cloudinaryUrl = '';
      let uploadedFileName = '';
      let imageErrorDetail = '';

      const prevPublicUrl = (
        existingProd?.image_url ||
        existingProd?.imageUrl ||
        existingProd?.image ||
        ''
      ).trim();
      const keptOldSlotUrl = /^https?:\/\//i.test(prevPublicUrl) ? prevPublicUrl : '';

      try {
        const uploaded = await uploadProductImageToCloudinary({
          fileOrDataUrl: file,
          barcode: existingProd?.barcode,
          productId,
          previousImageUrl: keptOldSlotUrl || undefined,
          cloudNameOverride: effectiveCloudinaryCloudName,
          uploadPresetOverride: effectiveCloudinaryUploadPreset,
          folderOverride: effectiveCloudinaryFolder
        });
        cloudinaryUrl = uploaded.image_url;
        uploadedFileName = uploaded.fileName;
        removeImageRetryItem(productId);
        refreshImageRetryQueue();
      } catch (imgErr) {
        const rawMsg = imgErr instanceof Error ? imgErr.message : '';
        imageErrorDetail = rawMsg.includes('نوع الصورة:')
          ? rawMsg
          : formatImageTypeLabelMessage(detectedType, rawMsg || 'تعذر معالجة الصورة');
        const fileAsDataUrl = await new Promise<string | undefined>((resolve) => {
          try {
            const reader = new FileReader();
            reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : undefined);
            reader.onerror = () => resolve(undefined);
            reader.readAsDataURL(file);
          } catch {
            resolve(undefined);
          }
        });
        upsertImageRetryItem({
          productId,
          productName: existingProd?.name || productId,
          barcode: existingProd?.barcode,
          reason: imageErrorDetail,
          cloudName: effectiveCloudinaryCloudName,
          uploadPreset: effectiveCloudinaryUploadPreset,
          previousImageUrl: keptOldSlotUrl || undefined,
          localImageSource: fileAsDataUrl,
          slotSuffix: 'slot_1'
        });
        refreshImageRetryQueue();
      }

      const finalSlotImageUrl = cloudinaryUrl || keptOldSlotUrl;
      const parsedDraft = slotEntry ? parsePriceNumber(slotEntry.priceDraft) : 0;
      const shouldUpdatePrice =
        Boolean(existingProd) &&
        parsedDraft > 0 &&
        Number(parsedDraft) !== Number(existingProd?.price);

      const patchToSync: Partial<Product> = cloudinaryUrl
        ? {
            image: cloudinaryUrl,
            imageUrl: cloudinaryUrl,
            image_url: cloudinaryUrl,
            ...(shouldUpdatePrice ? { price: parsedDraft } : {})
          }
        : {
            ...(shouldUpdatePrice ? { price: parsedDraft } : {})
          };

      const syncRes =
        Object.keys(patchToSync).length > 0
          ? await updateProductAndSync(productId, patchToSync)
          : { cloudSynced: true, error: undefined };
      if (selectedProductId === productId) {
        setPendingPhoto(finalSlotImageUrl);
      }

      const nextProductsOverride = products.map((p) =>
        p.id === productId
          ? {
              ...p,
              image: finalSlotImageUrl,
              imageUrl: finalSlotImageUrl,
              image_url: finalSlotImageUrl,
              ...(shouldUpdatePrice ? { price: parsedDraft } : {}),
              updatedAt: Date.now()
            }
          : p
      );

      const res = await publishProductsToWeb([productId], {
        mode: 'merge',
        productsOverride: nextProductsOverride
      });

      if (!syncRes.cloudSynced || !res.cloudSynced) {
        playSound('error');
        showToast(
          isAr
            ? `فشل النشر (البلاصة #${slotIndex + 1}): ${syncRes.error || res.error || 'خطأ في Supabase'}`
            : `Cloud save failed (Slot #${slotIndex + 1}): ${syncRes.error || res.error || 'Supabase error'}`,
          false
        );
        return;
      }

      markPublishedLocally([productId]);
      if (!cloudinaryUrl) {
        playSound('beep');
        showToast(
          isAr
            ? `تحذير: تنشرات السلعة ${keptOldSlotUrl ? 'بالصورة القديمة' : 'بدون صورة'} (البلاصة #${slotIndex + 1}) — ${imageErrorDetail}`
            : `Published ${keptOldSlotUrl ? 'with old photo' : 'without photo'} (Slot #${slotIndex + 1}) — ${imageErrorDetail}`
        );
        return;
      }

      playSound('beep');
      showToast(
        isAr
          ? `تم النشر: رُفعت ${uploadedFileName} وحُفظت في image_url (البلاصة #${slotIndex + 1})`
          : `Published ${uploadedFileName} (Slot #${slotIndex + 1})`
      );
    } catch (err) {
      playSound('error');
      const errMsg = err instanceof Error ? err.message : '';
      showToast(
        isAr
          ? `فشل النشر (${formatImageTypeLabelMessage(detectedType)}): ${errMsg || 'خطأ غير متوقع'}`
          : `Publish failed (${detectedType}): ${errMsg || 'Error'}`,
        false
      );
    } finally {
      setCompressingSlotProductId((prev) => (prev === productId ? null : prev));
      if (e.target) e.target.value = '';
    }
  };

  const filledBatchEntries = useMemo(() => {
    const out: Array<{ slotIndex: number; slot: BatchSlotItem; product: Product }> = [];
    slots.forEach((slot, slotIndex) => {
      if (!slot.productId) return;
      const product = productsById.get(slot.productId);
      if (product) {
        out.push({ slotIndex, slot, product });
      }
    });
    return out;
  }, [slots, productsById]);

  const handlePublishBatchNow = async () => {
    if (filledBatchEntries.length === 0) {
      showToast(
        isAr ? 'عمّر على الأقل سلعة وحدة في البلايص قبل النشر' : 'Fill at least one slot first',
        false
      );
      return;
    }

    setIsPublishingBatch(true);
    try {
      const bulkChanges: Array<{ id: string; changes: Partial<Product>; reason: string }> = [];
      const priceOverrideMap = new Map<string, number>();
      const batchIds: string[] = [];

      for (const entry of filledBatchEntries) {
        batchIds.push(entry.product.id);
        const parsed = parsePriceNumber(entry.slot.priceDraft);
        if (parsed > 0 && Number(parsed) !== Number(entry.product.price)) {
          priceOverrideMap.set(entry.product.id, parsed);
          bulkChanges.push({
            id: entry.product.id,
            changes: { price: parsed },
            reason: 'تعديل الثمن قبل النشر في الموقع'
          });
        }
      }

      if (bulkChanges.length > 0) {
        bulkUpdateProducts(bulkChanges);
      }

      const nextProductsOverride = products.map((p) => {
        const nextPrice = priceOverrideMap.get(p.id);
        return nextPrice !== undefined ? { ...p, price: nextPrice, updatedAt: Date.now() } : p;
      });

      const res = await publishProductsToWeb(batchIds, {
        mode: 'merge',
        productsOverride: nextProductsOverride
      });

      if (!res.cloudSynced) {
        playSound('error');
        showToast(
          isAr
            ? `فشل النشر: ${res.error || 'تعذر تأكيد الحفظ'}`
            : `Batch publish failed: ${res.error || 'Verification error'}`,
          false
        );
        return;
      }

      markPublishedLocally(batchIds);
      playSound('beep');
      showToast(
        isAr
          ? `تم نشر وتأكيد حفظ ${batchIds.length} سلعة في الموقع!`
          : `Published & verified ${batchIds.length} items live on website!`
      );
    } catch {
      showToast(isAr ? 'تعذر النشر الجماعي، عاود المحاولة' : 'Batch publish failed', false);
    } finally {
      setIsPublishingBatch(false);
    }
  };

  const handlePublishAllProducts = async () => {
    if (isPublishingAll) return;
    setIsPublishingAll(true);
    setCloudflarePublishStatus(null);
    try {
      saveStoredPublishKey(publishKey);
      // Republish ALL published products to Cloudflare Worker (never just one product).
      // Fallback to all non-deleted products if none are marked published yet.
      const publishedOnly = products.filter(
        (p) => !p.deleted && (p.published === true || p.is_published === true || publishedWebProductIds.includes(p.id))
      );
      const targetProducts =
        publishedOnly.length > 0 ? publishedOnly : products.filter((p) => !p.deleted);
      if (targetProducts.length === 0) {
        showToast(isAr ? 'ما كاين حتى منتج منشور لإعادة نشره' : 'No products to publish', false);
        return;
      }
      const dualRes = await publishProductsUnified(targetProducts, {
        categories,
        allProducts: products,
        cloudinaryConfig: {
          cloudNameOverride: effectiveCloudinaryCloudName,
          uploadPresetOverride: effectiveCloudinaryUploadPreset,
          folderOverride: effectiveCloudinaryFolder
        },
        secretKeyOverride: publishKey
      });
      refreshImageRetryQueue();
      const cfInvalidKey = dualRes.cloudflare.enabled && dualRes.cloudflare.status === 403;
      const failedCount = dualRes.failedProducts?.length || 0;
      const publishedIds = dualRes.products.map((p) => p.id);
      if (!cfInvalidKey && dualRes.anyOk && publishedIds.length > 0) {
        for (const resolved of dualRes.products) {
          const patch: Partial<Product> = {
            published: true,
            is_published: true,
            canonicalId: resolved.canonicalId,
            canonical_id: resolved.canonical_id,
            syncVersion: resolved.syncVersion,
            sync_version: resolved.sync_version,
            ...(resolved.publishSlot ? { publishSlot: resolved.publishSlot } : {}),
            ...(resolved.image_url
              ? { image: resolved.image_url, imageUrl: resolved.image_url, image_url: resolved.image_url }
              : {})
          };
          updateProduct(resolved.id, patch, { skipAutoCloudPush: true });
        }
        invalidateCloudflareWorkerCatalogCache();
        markPublishedLocally(publishedIds);
        const supaStatus = dualRes.supabase.ok
          ? 'Supabase ✓'
          : dualRes.supabase.queued
          ? 'Supabase (في الانتظار)'
          : 'Supabase ✗';
        const cfStatus = dualRes.cloudflare.ok
          ? 'Cloudflare ✓'
          : dualRes.cloudflare.queued
          ? 'Cloudflare (في الانتظار)'
          : 'Cloudflare ✗';
        const failNote =
          failedCount > 0
            ? isAr
              ? ` · توقف ${failedCount} بسبب الصورة`
              : ` · ${failedCount} skipped (image)`
            : '';
        const summaryMsg = isAr
          ? `تم نشر ${publishedIds.length} منتج${failNote} · ${cfStatus} · ${supaStatus}`
          : `Published ${publishedIds.length} items${failNote} · ${cfStatus} · ${supaStatus}`;
        playSound('beep');
        setCloudflarePublishStatus({ ok: failedCount === 0, message: summaryMsg });
        showToast(summaryMsg, failedCount === 0);
      } else {
        playSound('error');
        const failedReason =
          dualRes.failedProducts && dualRes.failedProducts.length > 0
            ? dualRes.failedProducts.map((f) => `${f.name}: ${f.reason}`).slice(0, 3).join(' · ')
            : '';
        const msg = cfInvalidKey
          ? 'Clé incorrecte'
          : failedReason ||
            dualRes.cloudflare.error ||
            dualRes.supabase.error ||
            `نجح: 0 · فشل: ${targetProducts.length}`;
        setCloudflarePublishStatus({ ok: false, message: msg });
        showToast(msg, false);
      }
    } catch (err) {
      playSound('error');
      const msg = err instanceof Error && err.message ? err.message : 'Erreur réseau';
      setCloudflarePublishStatus({ ok: false, message: msg });
      showToast(msg, false);
    } finally {
      setIsPublishingAll(false);
    }
  };

  const handleAddMoreSlots = (countToAdd: number) => {
    setSlots((prev) => [...prev, ...createEmptySlots(countToAdd, prev.length)]);
    playSound('click');
  };

  const handleAutoFillSlots = () => {
    const existingIds = new Set(
      slots.map((s) => s.productId).filter((id): id is string => Boolean(id))
    );
    const availableCandidates = products.filter((p) => !existingIds.has(p.id) && p.price > 0);
    if (availableCandidates.length === 0) {
      showToast(isAr ? 'ما كاينينش سلع أخرى متوفرة للتعبئة' : 'No more available products', false);
      return;
    }

    let cursor = 0;
    setSlots((prev) =>
      prev.map((slot) => {
        if (slot.productId || cursor >= availableCandidates.length) return slot;
        const chosen = availableCandidates[cursor++];
        return {
          ...slot,
          productId: chosen.id,
          priceDraft: String(chosen.price ?? '')
        };
      })
    );
    playSound('click');
    showToast(
      isAr ? `تعمرو ${cursor} بلاصة أوتوماتيكياً من السلع المتوفرة` : `Filled ${cursor} slots`
    );
  };

  const handleClearBatchSlots = () => {
    setSlots(createEmptySlots(DEFAULT_BATCH_SLOT_COUNT));
    playSound('click');
  };

  const liveWebsiteUrl = `${OFFICIAL_WEBSITE_URL}/`;

  const handleWebsitePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsCompressingWebsiteImage(true);
    const detectedType = await detectImageFormatLabel(file);
    try {
      const compressed = await compressImageFile(
        file,
        MAX_WEBSITE_IMAGE_DIM,
        MAX_WEBSITE_IMAGE_DIM,
        0.7,
        MAX_WEBSITE_IMAGE_BYTES
      );
      setDraftWebsiteImage(compressed);
      updateSettings({ websiteImage: compressed, cover_image_url: compressed });

      const storePushRes = await pushStoreSettingsToSupabase({
        storeName: draftStoreName || settings.storeName || 'Kadi POS',
        phone: draftStorePhone || settings.whatsappBusinessPhone || settings.phone || '',
        address: draftStoreAddress || settings.address || '',
        cover_image_url: compressed
      });

      const savedCoverUrl = storePushRes.settings?.cover_image_url || compressed;

      const mergedSettings = {
        ...settings,
        websiteImage: savedCoverUrl,
        cover_image_url: savedCoverUrl,
        updatedAt: Date.now()
      };
      const res = await publishProductsToWeb(publishedWebProductIds, {
        mode: 'merge',
        settingsOverride: mergedSettings,
        profileOnly: true
      });

      if (!storePushRes.success || !res.cloudSynced) {
        playSound('error');
        showToast(
          isAr
            ? `فشل حفظ صورة الغلاف في Supabase store_settings: ${storePushRes.error || res.error || 'خطأ'}`
            : `Failed to save cover image to store_settings: ${storePushRes.error || res.error || 'Error'}`,
          false
        );
        return;
      }

      playSound('beep');
      showToast(
        isAr
          ? `تم الحفظ في store_settings بنجاح!\n• cover_image_url: ${savedCoverUrl.slice(0, 55)}...\n• store_name: ${draftStoreName || settings.storeName || 'Kadi POS'}`
          : `Saved to store_settings!\ncover_image_url: ${savedCoverUrl}`
      );
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      showToast(
        rawMsg.includes('نوع الصورة:')
          ? rawMsg
          : formatImageTypeLabelMessage(detectedType, 'تعذر معالجة الصورة المختارة'),
        false
      );
    } finally {
      setIsCompressingWebsiteImage(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleSaveWebsiteEdits = async () => {
    const cleanName = draftStoreName.trim();
    const cleanPhone = draftStorePhone.trim();
    const cleanAddress = draftStoreAddress.trim();
    const cleanDescription = draftStoreDescription.trim().slice(0, 300);

    if (!cleanName) {
      showToast(
        isAr ? 'عافاك كتب اسم المحال قبل حفظ التعديلات' : 'Please enter a store name first',
        false
      );
      return;
    }

    setIsSavingWebsiteProfile(true);
    try {
      const patch = {
        storeName: cleanName,
        phone: cleanPhone,
        whatsappBusinessPhone: cleanPhone,
        address: cleanAddress,
        storeDescription: cleanDescription,
        websiteImage: draftWebsiteImage,
        cover_image_url: draftWebsiteImage
      };
      updateSettings(patch);

      const storePushRes = await pushStoreSettingsToSupabase({
        storeName: cleanName,
        phone: cleanPhone,
        address: cleanAddress,
        cover_image_url: draftWebsiteImage
      });

      const mergedSettings = {
        ...settings,
        ...patch,
        cover_image_url: storePushRes.settings?.cover_image_url || draftWebsiteImage,
        updatedAt: Date.now()
      };
      const res = await publishProductsToWeb(publishedWebProductIds, {
        mode: 'merge',
        settingsOverride: mergedSettings,
        profileOnly: true
      });

      if (!storePushRes.success || !res.cloudSynced) {
        playSound('error');
        showToast(
          isAr
            ? `فشل حفظ التعديلات في جدول store_settings: ${storePushRes.error || res.error || 'خطأ'}`
            : `Failed to save edits to store_settings: ${storePushRes.error || res.error || 'Error'}`,
          false
        );
        return;
      }

      setIsWebsiteDraftDirty(false);
      playSound('beep');
      const savedVals = storePushRes.settings || {
        store_name: cleanName,
        phone: cleanPhone,
        address: cleanAddress,
        cover_image_url: draftWebsiteImage
      };
      showToast(
        isAr
          ? `تم الحفظ في store_settings بنجاح:\n• store_name: ${savedVals.store_name}\n• phone: ${savedVals.phone || 'غير مسجل'}\n• address: ${savedVals.address || 'غير مسجل'}\n• cover_image_url: ${(savedVals.cover_image_url || '').slice(0, 45)}...`
          : `Saved to store_settings:\nname: ${savedVals.store_name}, phone: ${savedVals.phone}, address: ${savedVals.address}`
      );
    } catch {
      showToast(
        isAr ? 'تعذر حفظ تعديلات الموقع في Supabase، عاود المحاولة' : 'Failed to save store_settings',
        false
      );
    } finally {
      setIsSavingWebsiteProfile(false);
    }
  };

  const handleCopyWebsiteLink = async () => {
    try {
      await navigator.clipboard.writeText(liveWebsiteUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
      showToast(
        isAr
          ? `تنسخ رابط الموقع: ${liveWebsiteUrl}`
          : `Copied: ${liveWebsiteUrl}`
      );
    } catch {
      showToast(isAr ? 'تعذر النسخ التلقائي' : 'Copy failed', false);
    }
  };

  const publishedProductsList = useMemo(() => {
    return liveWebsiteProducts.map((wp) => {
      const localMatch = productsById.get(wp.id);
      if (!localMatch) return wp;
      return {
        ...localMatch,
        image: localMatch.image || wp.image,
        price: Number.isFinite(Number(localMatch.price)) ? localMatch.price : wp.price,
        name: localMatch.name || wp.name,
        published: true
      };
    });
  }, [liveWebsiteProducts, productsById]);

  const slotPickerCandidates = useMemo(() => {
    const q = slotPickerQuery.trim();
    if (!q) return products.slice(0, 30);
    return products
      .filter((p) => matchesProductSearch(p, q, categorySearchTextById.get(p.categoryId)))
      .slice(0, 40);
  }, [products, slotPickerQuery, categorySearchTextById]);

  const activePhotoToShow = activeProduct
    ? pendingPhoto || activeProduct.image_url || activeProduct.imageUrl || activeProduct.image || ''
    : '';
  const hasUnsavedPhoto = Boolean(
    activeProduct &&
      pendingPhoto &&
      pendingPhoto !== (activeProduct.image_url || activeProduct.imageUrl || activeProduct.image || '')
  );
  const parsedDraftPrice = parsePriceNumber(draftPrice);
  const hasUnsavedPrice = Boolean(
    activeProduct && parsedDraftPrice > 0 && parsedDraftPrice !== Number(activeProduct.price)
  );
  const isActiveAlreadyPublished = Boolean(activeProduct && publishedIdSet.has(activeProduct.id));
  const activeCloudinaryFilename = activeProduct
    ? resolveCloudinaryFilename(activeProduct.barcode, activeProduct.id)
    : '';

  if (showPublishedPage) {
    return (
      <>
        <PublishedScreen
          mode="page"
          onBack={() => setShowPublishedPage(false)}
          onSelectProduct={(prod) => {
            selectSpotlightProduct(prod);
            setShowPublishedPage(false);
          }}
          onProductPhotoUpdated={(productId, compressed) => {
            if (selectedProductId === productId) {
              setPendingPhoto(compressed);
            }
          }}
          onOpenPreview={() => setShowWebsitePreview(true)}
          liveWebsiteUrl={liveWebsiteUrl}
        />
        {showWebsitePreview && (
          <div className="fixed inset-0 z-50 bg-slate-950/80 overflow-y-auto">
            <PublicCatalogView
              isPreview={true}
              onClosePreview={() => setShowWebsitePreview(false)}
            />
          </div>
        )}
      </>
    );
  }

  const sectionTitles: Record<ScanPublishSection, string> = {
    hub: isAr ? 'سكان و نشر' : 'Scan & Publish',
    spotlight: isAr ? 'سكان ونشر منتج واحد' : 'Quick Scan & Publish',
    batch: isAr ? `نشر ${slots.length} سلعة دقة وحدة` : `Batch Publish (${slots.length} Slots)`,
    website_profile: isAr ? 'تعديل الموقع الرسمي' : 'Edit Official Website',
    cloudinary: isAr ? 'النشر التلقائي (Cloudinary)' : 'Cloud Upload (Cloudinary)'
  };

  return (
    <div
      ref={scanPublishScrollRef}
      onScroll={handleScanPublishScroll}
      dir={isAr ? 'rtl' : 'ltr'}
      className="flex-1 h-full overflow-y-auto bg-stone-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-5 space-y-5 pb-24 lg:pb-10">
        <StickyPageHeader
          title={sectionTitles[activeSection]}
          subtitle={
            isAr
              ? `فالموقع: ${displayedPublishedCount} منتج · البلايص العامرة: ${filledBatchEntries.length}/${slots.length}`
              : `Live: ${displayedPublishedCount} · Slots: ${filledBatchEntries.length}/${slots.length}`
          }
          subtitleTone={displayedPublishedCount > 0 ? 'green' : 'amber'}
          isAr={isAr}
          onBack={activeSection !== 'hub' ? () => setActiveSection('hub') : undefined}
          backLabel={isAr ? 'سكان و نشر' : 'Scan & Publish'}
          rightSlot={
            <button
              type="button"
              onClick={() => openExternalLinkSafely(liveWebsiteUrl)}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-extrabold text-white flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <ExternalLink className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{isAr ? 'فتح الموقع' : 'Open Site'}</span>
            </button>
          }
        />

        {/* Hub View */}
        {activeSection === 'hub' && (
          <div className="space-y-5 max-w-4xl w-full mx-auto">
            {/* Quick Live Website Actions */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-[200px] max-w-xs">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                  <input
                    type={showPublishKey ? 'text' : 'password'}
                    value={publishKey}
                    onChange={(e) => {
                      const nextKey = e.target.value;
                      setPublishKey(nextKey);
                      saveStoredPublishKey(nextKey);
                    }}
                    placeholder={isAr ? 'مفتاح النشر السري (x-cle)' : 'Clé secrète de publication'}
                    aria-label={isAr ? 'مفتاح النشر السري' : 'Clé secrète de publication'}
                    className="w-full min-h-[42px] ps-9 pe-9 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPublishKey((prev) => !prev)}
                    aria-label={showPublishKey ? 'Hide key' : 'Show key'}
                    className="absolute top-1/2 -translate-y-1/2 end-2.5 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPublishKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void handlePublishAllProducts()}
                  disabled={isPublishingAll}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-emerald-700 dark:hover:bg-emerald-600 text-xs font-extrabold text-white flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isPublishingAll ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  ) : (
                    <Rocket className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {isPublishingAll
                      ? isAr
                        ? 'جاري النشر...'
                        : 'Publication...'
                      : isAr
                      ? 'نشر الكل (Publier)'
                      : 'Publier'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowWebsitePreview(true)}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-emerald-500 text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 transition-colors"
                >
                  <Eye className="w-4 h-4 text-emerald-600" />
                  <span>{isAr ? 'معاينة الموقع' : 'Preview'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyWebsiteLink}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-slate-400 text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 transition-colors"
                >
                  {copiedLink ? (
                    <Check className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <Copy className="w-4 h-4 text-slate-500" />
                  )}
                  <span>
                    {copiedLink
                      ? isAr
                        ? 'تنسخ الرابط'
                        : 'Copied'
                      : isAr
                      ? 'نسخ رابط الموقع'
                      : 'Copy Link'}
                  </span>
                </button>
              </div>

              {cloudflarePublishStatus && (
                <div
                  className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                    cloudflarePublishStatus.ok
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                      : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {cloudflarePublishStatus.ok ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                  )}
                  <span className="break-words">{cloudflarePublishStatus.message}</span>
                </div>
              )}

              {imageRetryQueue.length > 0 && (
                <div className="mt-2 p-3 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs font-black text-amber-900 dark:text-amber-200">
                    <span className="flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>
                        {isAr
                          ? `قائمة إعادة رفع الصور فقط (${imageRetryQueue.length})`
                          : `Image Retry Queue (${imageRetryQueue.length})`}
                      </span>
                    </span>
                  </div>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {imageRetryQueue.map((item) => {
                      const isRetrying = retryingImageProductId === item.productId;
                      return (
                        <div
                          key={item.productId}
                          className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-[11px]"
                        >
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="font-black text-slate-900 dark:text-white truncate">
                              {item.productName}
                            </div>
                            <div className="text-rose-700 dark:text-rose-300 break-words">
                              {item.reason}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={isRetrying}
                            onClick={() => void handleRetrySingleImageOnly(item.productId, item)}
                            className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-black text-[11px] flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                          >
                            {isRetrying ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Upload className="w-3.5 h-3.5" />
                            )}
                            <span>{isAr ? 'عاود رفع الصورة بوحدها' : 'Retry image only'}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <AgentSuggestionsPanel mode="compact" domainFilter="website" maxCompactItems={2} />

            <HubGroup title={isAr ? 'النشر السريع والكتالوج المباشر' : 'Publishing & Live Catalog'} count={3}>
              <HubSectionCard
                title={isAr ? 'سكان ونشر منتج واحد' : 'Quick Scan & Publish'}
                status={
                  activeProduct
                    ? isAr
                      ? `المختار: ${activeProduct.name}`
                      : `Selected: ${activeProduct.name}`
                    : isAr
                    ? `${products.length} سلعة جاهزة للمسح وتعديل الثمن والصورة`
                    : `${products.length} items ready for photo & price edit`
                }
                icon={ScanLine}
                tone="green"
                statusTone="slate"
                isAr={isAr}
                onClick={() => setActiveSection('spotlight')}
              />
              <HubSectionCard
                title={isAr ? `نشر جماعي (${slots.length} بلاصة)` : `Batch Publish (${slots.length} Slots)`}
                status={
                  filledBatchEntries.length > 0
                    ? isAr
                      ? `${filledBatchEntries.length} من ${slots.length} بلاصة عامرة وجاهزة للنشر`
                      : `${filledBatchEntries.length} / ${slots.length} slots filled`
                    : isAr
                    ? `${slots.length} بلاصة فارغة — اضغط للتعمير والنشر`
                    : `${slots.length} slots ready to fill`
                }
                icon={Layers}
                tone={filledBatchEntries.length > 0 ? 'green' : 'amber'}
                statusTone={filledBatchEntries.length > 0 ? 'green' : 'slate'}
                isAr={isAr}
                onClick={() => setActiveSection('batch')}
              />
              <HubSectionCard
                title={isAr ? 'المنتجات المنشورة فالموقع' : 'Published on Website'}
                status={
                  isLoadingLivePublished && livePublishedCount === null
                    ? isAr
                      ? 'جاري التحقق من الموقع...'
                      : 'Checking website...'
                    : isAr
                    ? `${displayedPublishedCount} منتج معروض حالياً للزبناء`
                    : `${displayedPublishedCount} products live on storefront`
                }
                icon={Globe}
                tone={displayedPublishedCount > 0 ? 'green' : 'amber'}
                statusTone={displayedPublishedCount > 0 ? 'green' : 'amber'}
                isAr={isAr}
                onClick={() => {
                  void refreshPublishedCatalogFromWebsite();
                  setShowPublishedPage(true);
                }}
              />
            </HubGroup>

            <HubGroup title={isAr ? 'مظهر الموقع وإعدادات السحابة' : 'Storefront Profile & Cloud'} count={2}>
              <HubSectionCard
                title={isAr ? 'تعديل الموقع الرسمي' : 'Edit Official Website'}
                status={
                  isWebsiteDraftDirty
                    ? isAr
                      ? 'تعديلات غير محفوظة في بيانات أو صورة المتجر'
                      : 'Unsaved storefront changes'
                    : isAr
                    ? `${savedStoreName || 'المتجر'} · بيانات وصورة المتجر جاهزة`
                    : `${savedStoreName || 'Storefront'} · Profile synced`
                }
                icon={Store}
                tone={isWebsiteDraftDirty ? 'amber' : 'green'}
                statusTone={isWebsiteDraftDirty ? 'amber' : 'slate'}
                isAr={isAr}
                onClick={() => setActiveSection('website_profile')}
              />
              <HubSectionCard
                title={isAr ? 'النشر التلقائي في السحابة (Cloudinary)' : 'Cloud Image Storage (Cloudinary)'}
                status={
                  cloudinaryConfigLoaded && !cloudinaryEnvStatus.isReady
                    ? isAr
                      ? 'إعدادات السحابة ناقصة — تحتاج مراجعة'
                      : 'Missing Cloudinary configuration'
                    : effectiveCloudinaryCloudName
                    ? isAr
                      ? `متصل بالسحابة: ${effectiveCloudinaryCloudName}`
                      : `Connected: ${effectiveCloudinaryCloudName}`
                    : isAr
                    ? 'جاري فحص إعدادات السحابة...'
                    : 'Checking cloud config...'
                }
                icon={Cloud}
                tone={cloudinaryConfigLoaded && !cloudinaryEnvStatus.isReady ? 'red' : 'green'}
                statusTone={cloudinaryConfigLoaded && !cloudinaryEnvStatus.isReady ? 'red' : 'green'}
                isAr={isAr}
                onClick={() => setActiveSection('cloudinary')}
              />
            </HubGroup>
          </div>
        )}

        {/* Feedback Toast Banner */}
        {feedbackBanner && (
          <div
            className={`px-4 py-3 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-between gap-3 transition-all ${
              feedbackBanner.ok
                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{feedbackBanner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedbackBanner(null)}
              className="p-1 opacity-70 hover:opacity-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Sub-page 1: "تعديل الموقع الرسمي" (Official Website Store Info & Photo) */}
        <section
          className={
            activeSection === 'website_profile'
              ? 'bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs'
              : 'hidden'
          }
        >
          <div className="px-4 sm:px-5 py-3.5 border-b border-stone-100 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-700 dark:text-emerald-400 shrink-0">
                <Store className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <span>{isAr ? 'تعديل الموقع الرسمي' : 'Edit Official Website'}</span>
                  {isWebsiteDraftDirty && (
                    <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                      · {isAr ? 'تعديلات مازال ما تحفظاتش' : 'Unsaved changes'}
                    </span>
                  )}
                </h2>
                <p className="text-[11px] sm:text-xs text-stone-500 dark:text-slate-400 truncate">
                  {isAr
                    ? 'بدّل صورة الموقع الرسمي والسمية والنمرة والعنوان والوصف وتبان الفوق مباشرة في الموقع.'
                    : 'Customize your official website top banner photo, name, phone, address, and description.'}
                </p>
              </div>
            </div>
          </div>

          <div className="p-4 sm:p-5 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                {/* 1. صورة الموقع الرسمي + أزرار صورة من الهاتف / كاميرا مع معاينة مصغّرة داخل نفس الصفحة */}
                <div className="md:col-span-4 space-y-2.5">
                  <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                    {isAr ? '1. صورة الموقع الرسمي (تبان الفوق)' : '1. Official Website Photo'}
                  </label>

                  <div className="p-3 rounded-2xl border border-stone-200 dark:border-slate-700 bg-stone-50/70 dark:bg-slate-800/50 flex items-center gap-3.5">
                    <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden shrink-0 flex items-center justify-center">
                      {draftWebsiteImage ? (
                        <img
                          src={draftWebsiteImage}
                          alt={draftStoreName || (isAr ? 'صورة الموقع الرسمي' : 'Store Photo')}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Store className="w-7 h-7 text-emerald-600/80" />
                      )}

                      {draftWebsiteImage && !isCompressingWebsiteImage && (
                        <button
                          type="button"
                          onClick={() => {
                            setDraftWebsiteImage('');
                            setIsWebsiteDraftDirty(true);
                            playSound('click');
                          }}
                          title={isAr ? 'مسح الصورة' : 'Remove photo'}
                          aria-label={isAr ? 'مسح الصورة' : 'Remove photo'}
                          className="absolute top-1 end-1 w-6 h-6 rounded-full bg-white/95 dark:bg-slate-900/95 border border-stone-200 dark:border-slate-700 text-rose-600 hover:bg-rose-50 flex items-center justify-center shadow-xs"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>

                    <div className="flex-1 min-w-0 space-y-2">
                      <p className="text-[11px] font-bold text-stone-600 dark:text-slate-300">
                        {isCompressingWebsiteImage
                          ? isAr
                            ? 'جاري تصغير الصورة وحفظها...'
                            : 'Compressing & saving...'
                          : draftWebsiteImage
                          ? isAr
                            ? 'تبديل صورة الموقع الرسمي:'
                            : 'Change website photo:'
                          : isAr
                          ? 'اختار صورة للموقع الرسمي:'
                          : 'Choose website photo:'}
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 xl:grid-cols-2 gap-1.5">
                        <div className="relative overflow-hidden py-2 px-2.5 rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-emerald-500 text-xs font-extrabold text-slate-800 dark:text-slate-100 flex items-center justify-center gap-1.5 cursor-pointer transition-colors">
                          <Upload className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="truncate">{isAr ? 'صورة من الهاتف' : 'Phone Gallery'}</span>
                          <input
                            id="edit-website-photo-input"
                            type="file"
                            aria-label={isAr ? 'صورة من الهاتف' : 'Phone Gallery'}
                            accept={SAFE_RASTER_IMAGE_ACCEPT}
                            onClick={(e) => {
                              e.currentTarget.value = '';
                            }}
                            onChange={(e) => void handleWebsitePhotoUpload(e)}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                          />
                        </div>

                        <div className="relative overflow-hidden py-2 px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors">
                          <Camera className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{isAr ? 'كاميرا' : 'Camera'}</span>
                          <input
                            id="edit-website-camera-input"
                            type="file"
                            aria-label={isAr ? 'كاميرا' : 'Camera'}
                            accept={SAFE_RASTER_IMAGE_ACCEPT}
                            capture="environment"
                            onClick={(e) => {
                              e.currentTarget.value = '';
                            }}
                            onChange={(e) => void handleWebsitePhotoUpload(e)}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                          />
                        </div>
                      </div>

                      {isCompressingWebsiteImage && (
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                          <span>{isAr ? 'تصغير تلقائي للموقع...' : 'Optimizing photo...'}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* 2, 3, 4, 5. اسم المحال + رقم الهاتف + العنوان + وصف قصير */}
                <div className="md:col-span-8 space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label
                        htmlFor="website-store-name-input"
                        className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1.5"
                      >
                        {isAr ? '2. اسم المحال' : '2. Store Name'}
                      </label>
                      <div className="relative">
                        <Store className="w-4 h-4 text-stone-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="website-store-name-input"
                          type="text"
                          maxLength={140}
                          value={draftStoreName}
                          onChange={(e) => {
                            setDraftStoreName(e.target.value);
                            setIsWebsiteDraftDirty(true);
                          }}
                          placeholder={isAr ? 'مثال: محال البركة' : 'Store name...'}
                          className="w-full ps-9 pe-3 py-2.5 rounded-xl bg-stone-50 dark:bg-slate-800/80 border border-stone-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white placeholder:text-stone-400 focus:outline-hidden focus:border-emerald-600"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="website-store-phone-input"
                        className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1.5"
                      >
                        {isAr ? '3. رقم الهاتف' : '3. Phone Number'}
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-stone-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="website-store-phone-input"
                          type="tel"
                          dir="ltr"
                          maxLength={40}
                          value={draftStorePhone}
                          onChange={(e) => {
                            setDraftStorePhone(e.target.value);
                            setIsWebsiteDraftDirty(true);
                          }}
                          placeholder="06XXXXXXXX"
                          className="w-full ps-9 pe-3 py-2.5 rounded-xl bg-stone-50 dark:bg-slate-800/80 border border-stone-200 dark:border-slate-700 text-sm font-mono font-bold text-slate-900 dark:text-white placeholder:text-stone-400 focus:outline-hidden focus:border-emerald-600"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="website-store-address-input"
                      className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      {isAr ? '4. العنوان ديال المحال' : '4. Store Address'}
                    </label>
                    <div className="relative">
                      <MapPin className="w-4 h-4 text-stone-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="website-store-address-input"
                        type="text"
                        maxLength={220}
                        value={draftStoreAddress}
                        onChange={(e) => {
                          setDraftStoreAddress(e.target.value);
                          setIsWebsiteDraftDirty(true);
                        }}
                        placeholder={isAr ? 'الحي، الشارع، المدينة...' : 'Store address...'}
                        className="w-full ps-9 pe-3 py-2.5 rounded-xl bg-stone-50 dark:bg-slate-800/80 border border-stone-200 dark:border-slate-700 text-sm font-semibold text-slate-900 dark:text-white placeholder:text-stone-400 focus:outline-hidden focus:border-emerald-600"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="website-store-desc-input"
                        className="text-xs font-extrabold text-slate-700 dark:text-slate-300"
                      >
                        {isAr ? '5. وصف قصير للمحال' : '5. Short Store Description'}
                      </label>
                      <span className="text-[11px] font-mono tabular-nums text-stone-400">
                        {draftStoreDescription.length}/300
                      </span>
                    </div>
                    <textarea
                      id="website-store-desc-input"
                      rows={2}
                      maxLength={300}
                      value={draftStoreDescription}
                      onChange={(e) => {
                        setDraftStoreDescription(e.target.value);
                        setIsWebsiteDraftDirty(true);
                      }}
                      placeholder={
                        isAr
                          ? 'مثال: مواد غذائية طرية يومياً بأحسن الأثمنة مع التوصيل للدار...'
                          : 'Short description about your shop...'
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-slate-800/80 border border-stone-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-stone-400 focus:outline-hidden focus:border-emerald-600 resize-none"
                    />
                  </div>
                </div>
              </div>

              {/* Big Save Button: "حفظ التعديلات" */}
              <button
                type="button"
                onClick={() => void handleSaveWebsiteEdits()}
                disabled={isSavingWebsiteProfile}
                className="w-full py-4 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white text-base sm:text-lg font-black flex items-center justify-center gap-2.5 shadow-sm transition-all cursor-pointer disabled:opacity-60"
              >
                {isSavingWebsiteProfile ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Save className="w-5 h-5" />
                )}
                <span>
                  {isSavingWebsiteProfile
                    ? isAr
                      ? 'جاري حفظ التعديلات...'
                      : 'Saving...'
                    : isAr
                    ? 'حفظ التعديلات'
                    : 'Save Changes'}
                </span>
              </button>
          </div>
        </section>

        {/* Sub-page 2: Cloudinary Auto-Publish Cloud Bar */}
        <section
          className={
            activeSection === 'cloudinary'
              ? `bg-white dark:bg-slate-900 border rounded-2xl overflow-hidden shadow-2xs ${
                  cloudinaryConfigLoaded && !cloudinaryEnvStatus.isReady
                    ? 'border-rose-300 dark:border-rose-800'
                    : 'border-stone-200 dark:border-slate-800'
                }`
              : 'hidden'
          }
        >
          <div className="w-full px-4 py-3.5 flex items-center justify-between gap-3 border-b border-stone-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5 min-w-0">
              <Cloud
                className={`w-4 h-4 shrink-0 ${
                  cloudinaryConfigLoaded && !cloudinaryEnvStatus.isReady
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-sky-600 dark:text-sky-400'
                }`}
              />
              <span className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
                {isAr ? 'النشر التلقائي في Cloud (Cloudinary)' : 'Auto-Publish to Cloud (Cloudinary)'}
              </span>
              <span
                className={`text-[11px] font-mono truncate ${
                  cloudinaryConfigLoaded && !cloudinaryEnvStatus.isReady
                    ? 'text-rose-600 dark:text-rose-400 font-bold'
                    : 'text-stone-500 dark:text-slate-400'
                }`}
              >
                {effectiveCloudinaryCloudName
                  ? `${effectiveCloudinaryCloudName} · ${cloudinaryEnvStatus.uploadPreset} · ${cloudinaryEnvStatus.folder}`
                  : isAr
                  ? 'إعدادات البيئة (.env) ناقصة'
                  : 'Missing env config'}
              </span>
            </div>
          </div>

          {cloudinaryConfigLoaded && !cloudinaryEnvStatus.isReady && (
            <div
              role="alert"
              className="mx-4 mt-3 px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-bold flex items-start gap-2.5"
            >
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <div className="space-y-1 min-w-0 flex-1">
                <div>{isAr ? cloudinaryEnvStatus.errorMessageAr : cloudinaryEnvStatus.errorMessageEn}</div>
                <div className="text-[11px] font-mono opacity-85" dir="ltr">
                  Required env: VITE_CLOUDINARY_CLOUD_NAME, CLOUDINARY_CLOUD_NAME, CLOUDINARY_UPLOAD_PRESET=kadi-pos-upload, CLOUDINARY_FOLDER=kadi-pos
                </div>
              </div>
            </div>
          )}

          <div className="px-4 pb-4 pt-3 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="cloudinary-cloud-name-input"
                  className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300"
                >
                  Cloudinary Cloud Name
                </label>
                <input
                  id="cloudinary-cloud-name-input"
                  type="text"
                  dir="ltr"
                  placeholder="e.g. jrrehjj6"
                  value={cloudinaryCloudNameDraft}
                  onChange={(e) => setCloudinaryCloudNameDraft(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:outline-hidden focus:border-sky-600"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="cloudinary-upload-preset-input"
                  className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300"
                >
                  Unsigned Upload Preset
                </label>
                <input
                  id="cloudinary-upload-preset-input"
                  type="text"
                  dir="ltr"
                  placeholder="e.g. kadi-pos-upload"
                  value={cloudinaryUploadPresetDraft}
                  onChange={(e) => setCloudinaryUploadPresetDraft(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:outline-hidden focus:border-sky-600"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="cloudinary-folder-input"
                  className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300"
                >
                  Folder (اختياري)
                </label>
                <input
                  id="cloudinary-folder-input"
                  type="text"
                  dir="ltr"
                  placeholder="e.g. kadi-pos"
                  value={cloudinaryFolderDraft}
                  onChange={(e) => setCloudinaryFolderDraft(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:outline-hidden focus:border-sky-600"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] text-stone-600 dark:text-slate-300">
                {!cloudinaryEnvStatus.isReady
                  ? isAr
                    ? 'أدخل Cloud Name و Upload Preset أعلاه واضغط حفظ'
                    : 'Enter Cloud Name and Upload Preset above and click Save'
                  : cloudinaryConfig?.configured
                  ? isAr
                    ? 'مفاتيح API السرية مفعّلة في الخادم (مع احتياطي Unsigned Preset)'
                    : 'Server API Key & Secret active (with Unsigned fallback)'
                  : isAr
                  ? `وضع Unsigned Preset جاهز: ${effectiveCloudinaryCloudName} / ${effectiveCloudinaryUploadPreset}`
                  : `Unsigned Preset ready: ${effectiveCloudinaryCloudName} / ${effectiveCloudinaryUploadPreset}`}
              </div>

              <button
                type="button"
                onClick={() => {
                  const cleanCloud = cloudinaryCloudNameDraft.trim();
                  const cleanPreset = cloudinaryUploadPresetDraft.trim();
                  const cleanFolder = cloudinaryFolderDraft.trim() || DEFAULT_CLOUDINARY_FOLDER;
                  updateSettings({
                    cloudinaryCloudName: cleanCloud,
                    cloudinaryUploadPreset: cleanPreset,
                    cloudinaryFolder: cleanFolder
                  });
                  showToast(
                    isAr
                      ? `تم حفظ إعدادات Cloudinary: ${cleanCloud} · ${cleanPreset}`
                      : `Saved Cloudinary: ${cleanCloud} · ${cleanPreset}`
                  );
                }}
                className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold shrink-0 cursor-pointer"
              >
                {isAr ? 'حفظ إعدادات Cloudinary' : 'Save Cloudinary Settings'}
              </button>
            </div>
          </div>
        </section>

        {/* Sub-page 3: Quick Scan & Spotlight Publishing */}
        <div className={activeSection === 'spotlight' ? 'space-y-5' : 'hidden'}>
        {/* Top Bar: Search by Name + Barcode Scanner Button */}
        <section className="relative z-20 bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl p-3 sm:p-4 shadow-xs">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-5 h-5 text-stone-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                value={searchQuery}
                onFocus={() => setShowSearchDropdown(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowSearchDropdown(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchResults.length > 0) {
                    e.preventDefault();
                    selectSpotlightProduct(searchResults[0], { alsoAddToBatch: false });
                  }
                }}
                placeholder={
                  isAr
                    ? 'قلّب بسمية السلعة أو الكود بار (مثال: أتاي، حليب، زيت...)'
                    : 'Search product by name, barcode, or SKU...'
                }
                className="w-full ps-11 pe-10 py-3 rounded-xl bg-stone-50 dark:bg-slate-800/80 border border-stone-200 dark:border-slate-700 text-sm font-semibold select-text text-slate-900 dark:text-white placeholder:text-stone-400 focus:outline-hidden focus:border-emerald-600 focus:bg-white dark:focus:bg-slate-800 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setShowSearchDropdown(true);
                    searchInputRef.current?.focus();
                  }}
                  aria-label={isAr ? 'مسح البحث' : 'Clear search'}
                  className="absolute end-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-stone-400 hover:text-slate-700 dark:hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setBarcodeScanTarget('spotlight');
                setShowBarcodeModal(true);
              }}
              className="px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white text-sm font-extrabold flex items-center justify-center gap-2.5 shrink-0 transition-colors cursor-pointer"
            >
              <ScanLine className="w-5 h-5 shrink-0" />
              <span>{isAr ? 'سكانير الكود بار' : 'Scan Barcode'}</span>
            </button>
          </div>

          {/* Search Autocomplete Results Dropdown */}
          {showSearchDropdown && (
            <>
              <div
                className="fixed inset-0 z-10"
                onClick={() => setShowSearchDropdown(false)}
              />
              <div className="relative z-20 mt-2 rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg max-h-72 overflow-y-auto divide-y divide-stone-100 dark:divide-slate-800">
                {searchResults.length === 0 ? (
                  <div className="p-6 text-center text-xs text-stone-500">
                    {isAr ? 'ما كاين حتى نتيجة' : 'No matching product found'}
                  </div>
                ) : (
                  searchResults.map((prod) => {
                    const isPublished = publishedIdSet.has(prod.id);
                    return (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() =>
                          selectSpotlightProduct(prod, { alsoAddToBatch: false })
                        }
                        className="w-full px-3.5 py-2.5 text-start hover:bg-stone-50 dark:hover:bg-slate-800/70 flex items-center justify-between gap-3 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-11 h-11 rounded-lg bg-stone-100 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 overflow-hidden shrink-0 flex items-center justify-center">
                            {prod.image ? (
                              <img
                                src={prod.image}
                                alt={prod.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Package className="w-5 h-5 text-stone-400" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                              {prod.name}
                            </div>
                            <div className="text-[11px] text-stone-500 dark:text-slate-400 truncate">
                              {categoriesById.get(prod.categoryId) || (isAr ? 'عام' : 'General')}
                              {' · '}
                              {prod.image
                                ? isAr
                                  ? 'عندها صورة'
                                  : 'Has photo'
                                : isAr
                                ? 'بلا صورة'
                                : 'No photo'}
                              {isPublished ? ` · ${isAr ? 'منشورة' : 'Live'}` : ''}
                            </div>
                          </div>
                        </div>

                        <div className="text-end shrink-0">
                          <div className="text-sm font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                            {Number(prod.price || 0).toFixed(2)} {currencySymbol}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </>
          )}
        </section>

        {/* Active Spotlight Product Inspection & Instant Publish */}
        <section className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
          {!activeProduct ? (
            <div className="p-6 sm:p-8 flex flex-col items-center text-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-stone-100 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 flex items-center justify-center text-emerald-600">
                <ScanLine className="w-7 h-7" />
              </div>
              <div className="max-w-md space-y-1">
                <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                  {isAr ? 'اختار سلعة باش تشوفها وتنشرها' : 'Search or scan a product to begin'}
                </h2>
                <p className="text-xs sm:text-sm text-stone-500 dark:text-slate-400">
                  {isAr
                    ? 'اكتب سمية السلعة لفوق ولا ضغط على "سكانير الكود بار" — ولا اختار وحدة من السلع اللي محتاجين صورة:'
                    : 'Search above, scan a barcode, or pick a quick suggestion below.'}
                </p>
              </div>

              {(missingPhotoSuggestions.length > 0 || products.length > 0) && (
                <div className="w-full max-w-4xl pt-2">
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 text-start">
                    {(missingPhotoSuggestions.length > 0
                      ? missingPhotoSuggestions
                      : products.slice(0, 6)
                    ).map((prod) => (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => selectSpotlightProduct(prod)}
                        className="p-2.5 rounded-xl bg-stone-50 dark:bg-slate-800/70 border border-stone-200 dark:border-slate-700 hover:border-emerald-500 transition-colors flex flex-col gap-2"
                      >
                        <div className="aspect-square rounded-lg bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 overflow-hidden flex items-center justify-center">
                          {prod.image ? (
                            <img
                              src={prod.image}
                              alt={prod.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <ImagePlus className="w-5 h-5 text-stone-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {prod.name}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
                            {Number(prod.price || 0).toFixed(2)} {currencySymbol}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              {/* Compact Product Thumbnail + Preview + "اختيار صورة" / "كاميرا" Controls */}
              <div className="md:col-span-5 space-y-3">
                <div className="p-3.5 rounded-2xl border border-stone-200 dark:border-slate-700 bg-stone-50/70 dark:bg-slate-800/40 flex items-center gap-3.5">
                  <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 overflow-hidden shrink-0 flex items-center justify-center">
                    <img
                      key={`${activeProduct.id}:${activePhotoToShow || 'none'}`}
                      src={activePhotoToShow || '/no-image.png'}
                      alt={activeProduct.name}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const target = e.currentTarget;
                        if (!target.dataset.fallbackApplied) {
                          target.dataset.fallbackApplied = '1';
                          target.src = '/no-image.png';
                        }
                      }}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                      {isCompressingPhoto
                        ? isAr
                          ? 'جاري تصغير الصورة (800×800) والرفع التلقائي لـ Cloudinary...'
                          : 'Resizing (800×800) & uploading to Cloudinary...'
                        : activePhotoToShow
                        ? isAr
                          ? 'Preview الصورة جاهز للرفع والنشر في الموقع'
                          : 'Image preview ready to publish'
                        : isAr
                        ? 'ما كايناش صورة — اختر صورة للرفع التلقائي إلى Cloud:'
                        : 'No photo yet — select an image to auto-upload:'}
                    </div>

                    <div className="text-[11px] font-mono text-stone-500 dark:text-slate-400 truncate" dir="ltr">
                      {DEFAULT_CLOUDINARY_FOLDER}/{activeCloudinaryFilename}
                    </div>

                    {/* Two direct inline buttons: "اختيار صورة" + "كاميرا" */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 xl:grid-cols-2 gap-2">
                      <div
                        className="relative overflow-hidden py-2.5 px-3 rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-emerald-500 text-xs font-extrabold text-slate-800 dark:text-slate-100 flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Upload className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{isAr ? 'اختيار صورة' : 'Choose Image'}</span>
                        <input
                          id="scan-publish-spotlight-gallery"
                          type="file"
                          aria-label={isAr ? 'اختيار صورة' : 'Choose Image'}
                          accept={SAFE_RASTER_IMAGE_ACCEPT}
                          onClick={(e) => {
                            e.currentTarget.value = '';
                          }}
                          onChange={(e) => void handleSpotlightFileUpload(e)}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                        />
                      </div>

                      <div
                        className="relative overflow-hidden py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Camera className="w-4 h-4 shrink-0" />
                        <span>{isAr ? 'كاميرا' : 'Camera'}</span>
                        <input
                          id="scan-publish-spotlight-camera"
                          type="file"
                          aria-label={isAr ? 'كاميرا' : 'Camera'}
                          accept={SAFE_RASTER_IMAGE_ACCEPT}
                          capture="environment"
                          onClick={(e) => {
                            e.currentTarget.value = '';
                          }}
                          onChange={(e) => void handleSpotlightFileUpload(e)}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                        />
                      </div>
                    </div>

                    {isCompressingPhoto && (
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        <span>{isAr ? 'جاري الرفع إلى Cloudinary (800×800)...' : 'Uploading to Cloudinary...'}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Fallback Save Button only if photo hasn't synced yet */}
                {hasUnsavedPhoto && !isCompressingPhoto && (
                  <button
                    type="button"
                    onClick={handleSaveSpotlightPhotoOnly}
                    disabled={isSavingPhoto}
                    className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-extrabold flex items-center justify-center gap-2 transition-colors"
                  >
                    {isSavingPhoto ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    <span>
                      {isAr ? 'حفظ الصورة باش تبقى في التطبيق' : 'Save Photo to App'}
                    </span>
                  </button>
                )}
              </div>

              {/* Name, Quiet Metadata, Price Edit & Big "نشر" Button (7 cols) */}
              <div className="md:col-span-7 flex flex-col justify-between gap-5">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white leading-snug">
                      {activeProduct.name}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSelectedProductId(null)}
                      className="p-1.5 rounded-lg text-stone-400 hover:text-slate-700 dark:hover:text-white shrink-0"
                      title={isAr ? 'إغلاق البطاقة' : 'Close'}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <p className="text-xs sm:text-sm text-stone-500 dark:text-slate-400">
                    {categoriesById.get(activeProduct.categoryId) || (isAr ? 'عام' : 'General')}
                    {' · '}
                    {formatUnitArabic(activeProduct.unitType)}
                    {' · '}
                    <span className="font-mono tabular-nums">
                      {isAr ? 'المخزون:' : 'Stock:'} {Number(activeProduct.stock || 0)}
                    </span>
                    {activeProduct.barcode ? (
                      <span className="font-mono tabular-nums"> · {activeProduct.barcode}</span>
                    ) : null}
                    {isActiveAlreadyPublished
                      ? ` · ${isAr ? 'منشورة حالياً في الموقع' : 'Live on website'}`
                      : ''}
                    {getProductSoldCount(activeProduct) > 0
                      ? ` · ${isAr ? 'المبيعات:' : 'Sold:'} ${getProductSoldCount(activeProduct)}`
                      : ''}
                  </p>
                </div>

                {/* Price Edit Before Publishing */}
                <div className="p-4 rounded-xl bg-stone-50 dark:bg-slate-800/70 border border-stone-200 dark:border-slate-700 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="spotlight-price-input"
                      className="text-xs font-extrabold text-slate-700 dark:text-slate-300"
                    >
                      {isAr ? `ثمن البيع قبل النشر (${currencySymbol}):` : `Selling Price (${currencySymbol}):`}
                    </label>
                    {hasUnsavedPrice && (
                      <span className="text-[11px] font-mono tabular-nums text-stone-400 line-through">
                        {Number(activeProduct.price || 0).toFixed(2)} {currencySymbol}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      id="spotlight-price-input"
                      type="number"
                      step="0.01"
                      min="0"
                      dir="ltr"
                      value={draftPrice}
                      onChange={(e) => setDraftPrice(e.target.value)}
                      className="flex-1 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-600 text-xl font-black font-mono tabular-nums text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-600"
                    />
                    {hasUnsavedPrice && (
                      <button
                        type="button"
                        onClick={handleSaveSpotlightPriceOnly}
                        className="px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-600 hover:border-emerald-600 text-xs font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 shrink-0 transition-colors"
                      >
                        <Save className="w-4 h-4 text-emerald-600" />
                        <span>{isAr ? 'حفظ الثمن' : 'Save Price'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Big Primary "نشر في الموقع" Button + Status + Add to 30-Slot Batch Button */}
                <div className="space-y-2.5">
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      type="button"
                      onClick={handlePublishSpotlightNow}
                      disabled={isPublishingSingle}
                      className="flex-1 py-4 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white text-base sm:text-lg font-black flex items-center justify-center gap-2.5 shadow-sm transition-all cursor-pointer disabled:opacity-60"
                    >
                      {isPublishingSingle ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <Rocket className="w-5 h-5" />
                      )}
                      <span>
                        {isActiveAlreadyPublished
                          ? isAr
                            ? 'تحديث في الموقع'
                            : 'Update on Website'
                          : isAr
                          ? 'نشر في الموقع'
                          : 'Publish to Website'}
                      </span>
                    </button>

                    {isActiveAlreadyPublished && (
                      <button
                        type="button"
                        disabled={isPublishingSingle}
                        onClick={async () => {
                          if (!activeProduct) return;
                          setIsPublishingSingle(true);
                          try {
                            const res = await unpublishProductFromWeb(activeProduct.id);
                            if (res.cloudSynced) {
                              markUnpublishedLocally(activeProduct.id);
                              playSound('click');
                              const okMsg = isAr
                                ? `تم إخفاء "${activeProduct.name}" من الموقع (is_published = false)`
                                : `Hidden "${activeProduct.name}" from website`;
                              setPublishResultStatus({ ok: true, message: okMsg });
                              showToast(okMsg, true);
                            } else {
                              playSound('error');
                              const failMsg = isAr
                                ? `تعذر الإخفاء في Supabase: ${res.error || 'خطأ'}`
                                : `Failed to hide in Supabase: ${res.error || 'Error'}`;
                              setPublishResultStatus({ ok: false, message: failMsg });
                              showToast(failMsg, false);
                            }
                          } finally {
                            setIsPublishingSingle(false);
                          }
                        }}
                        className="py-4 px-5 rounded-2xl bg-amber-100 hover:bg-amber-200 dark:bg-amber-950/70 dark:hover:bg-amber-900/70 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-sm sm:text-base font-black flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 shrink-0"
                      >
                        <EyeOff className="w-5 h-5" />
                        <span>{isAr ? 'إخفاء من الموقع' : 'Hide from Website'}</span>
                      </button>
                    )}
                  </div>

                  {publishResultStatus && (
                    <div
                      role="status"
                      className={`px-3.5 py-2.5 rounded-xl border text-xs font-extrabold flex flex-col gap-2 ${
                        publishResultStatus.ok
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                          : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                      }`}
                    >
                      <span>{publishResultStatus.message}</span>
                      {publishResultStatus.imageUrl && (
                        <span className="font-mono text-[10px] opacity-80 truncate" dir="ltr">
                          image_url: {publishResultStatus.imageUrl}
                        </span>
                      )}
                      {publishResultStatus.canRetryImage && activeProduct && (
                        <button
                          type="button"
                          onClick={() =>
                            void handleRetrySingleImageOnly(
                              activeProduct.id,
                              imageRetryQueue.find((q) => q.productId === activeProduct.id)
                            )
                          }
                          disabled={retryingImageProductId === activeProduct.id}
                          className="mt-1 py-2 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs flex items-center justify-center gap-2 cursor-pointer transition-all shadow-sm disabled:opacity-60"
                        >
                          {retryingImageProductId === activeProduct.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Upload className="w-4 h-4" />
                          )}
                          <span>{isAr ? 'عاود رفع الصورة فقط' : 'Retry Image Only'}</span>
                        </button>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const cleanPrice = parsePriceNumber(draftPrice);
                        const patch: Partial<Product> = {};
                        if (cleanPrice > 0 && cleanPrice !== Number(activeProduct.price)) {
                          patch.price = cleanPrice;
                        }
                        if (pendingPhoto && pendingPhoto !== (activeProduct.image || '')) {
                          patch.image = pendingPhoto;
                        }
                        if (Object.keys(patch).length > 0) {
                          const syncRes = await updateProductAndSync(activeProduct.id, patch);
                          if (isOnline && cloudSyncState.isSignedIn && !syncRes.cloudSynced) {
                            playSound('error');
                            showToast(
                              isAr
                                ? `حفظ محلياً فقط — فشل الحفظ في Firestore: ${syncRes.error || 'خطأ'}`
                                : `Kept locally — Firestore save failed: ${syncRes.error || 'Error'}`,
                              false
                            );
                          }
                        }
                        assignProductToSlot({
                          ...activeProduct,
                          price: cleanPrice > 0 ? cleanPrice : activeProduct.price
                        });
                        playSound('click');
                        showToast(
                          isAr
                            ? `تزادت "${activeProduct.name}" للائحة النشر الجماعي`
                            : `Added "${activeProduct.name}" to batch list`
                        );
                      }}
                      className="flex-1 py-2.5 px-4 rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-stone-50 dark:hover:bg-slate-800 text-xs font-extrabold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Plus className="w-4 h-4 text-emerald-600" />
                      <span>
                        {isAr ? 'زيدها فبلاصة للنشر الجماعي (30+)' : 'Add to Batch Queue'}
                      </span>
                    </button>

                    {(() => {
                      const activeIsManualBest = isProductManualBestseller(activeProduct);
                      return (
                        <button
                          type="button"
                          disabled={isTogglingBestseller}
                          onClick={async () => {
                            const nextVal = !activeIsManualBest;
                            setIsTogglingBestseller(true);
                            try {
                              await updateProductAndSync(activeProduct.id, {
                                isBestseller: nextVal,
                                is_bestseller: nextVal
                              });
                              const sbRes = await setProductBestsellerInSupabase(
                                activeProduct.id,
                                nextVal
                              );
                              if (sbRes.success) {
                                playSound('click');
                                showToast(
                                  nextVal
                                    ? isAr
                                      ? `تمت إضافة "${activeProduct.name}" للأكثر مبيعاً`
                                      : `Added "${activeProduct.name}" to Bestsellers`
                                    : isAr
                                    ? `تم حذف "${activeProduct.name}" من الأكثر مبيعاً`
                                    : `Removed "${activeProduct.name}" from Bestsellers`,
                                  true
                                );
                              } else {
                                showToast(
                                  isAr
                                    ? `تم التحديث محلياً — تعذر التحديث في Supabase: ${sbRes.error || 'خطأ'}`
                                    : `Updated locally — Supabase error: ${sbRes.error || 'Error'}`,
                                  false
                                );
                              }
                            } finally {
                              setIsTogglingBestseller(false);
                            }
                          }}
                          className={`py-2.5 px-4 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 ${
                            activeIsManualBest
                              ? 'bg-amber-500 hover:bg-amber-600 border-amber-500 text-white'
                              : 'bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                          }`}
                        >
                          {isTogglingBestseller ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Star
                              className={`w-4 h-4 ${activeIsManualBest ? 'fill-white' : 'text-amber-500'}`}
                            />
                          )}
                          <span>
                            {activeIsManualBest
                              ? isAr
                                ? 'حذف من الأكثر مبيعاً'
                                : 'Remove from Bestsellers'
                              : isAr
                              ? 'إضافة للأكثر مبيعاً'
                              : 'Add to Bestsellers'}
                          </span>
                        </button>
                      );
                    })()}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
        </div>

        {/* Sub-page 4: Batch Publishing Section (30 Slots + "زيد بلاصة") */}
        <section className={activeSection === 'batch' ? 'space-y-4' : 'hidden'}>
          <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                {isAr
                  ? `نشر ${slots.length} سلعة دقة وحدة`
                  : `Batch Publish (${slots.length} Slots)`}
              </h2>
              <p className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
                {isAr
                  ? `عامرة دابا ${filledBatchEntries.length} من أصل ${slots.length} بلاصة — تقدر تبدل الثمن ولا الصورة فكل بلاصة قبل ما تنشر.`
                  : `${filledBatchEntries.length} of ${slots.length} slots filled. Edit price or photo inline before publishing all.`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setAutoFillOnScan((prev) => !prev)}
                className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors ${
                  autoFillOnScan
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300'
                    : 'bg-stone-50 dark:bg-slate-800 border-stone-200 dark:border-slate-700 text-stone-600 dark:text-slate-300'
                }`}
              >
                <ScanLine className="w-3.5 h-3.5" />
                <span>
                  {autoFillOnScan
                    ? isAr
                      ? 'المسح كيعمر البلايص تلقائياً'
                      : 'Auto-fill on scan: ON'
                    : isAr
                    ? 'المسح للمعاينة فقط'
                    : 'Auto-fill on scan: OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleAutoFillSlots}
                className="px-3 py-2 rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-stone-50 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                <span>{isAr ? 'تعمير سريع من المخزون' : 'Quick Fill'}</span>
              </button>

              {filledBatchEntries.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearBatchSlots}
                  className="px-3 py-2 rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:text-rose-600 text-xs font-bold text-stone-600 dark:text-slate-300 transition-colors"
                >
                  {isAr ? 'تفريغ البلايص' : 'Clear'}
                </button>
              )}

              <button
                type="button"
                onClick={handlePublishBatchNow}
                disabled={isPublishingBatch || filledBatchEntries.length === 0}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-black flex items-center gap-2 transition-colors disabled:opacity-45 cursor-pointer"
              >
                {isPublishingBatch ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Rocket className="w-4 h-4" />
                )}
                <span>
                  {isAr
                    ? `نشر (${filledBatchEntries.length}) دقة وحدة`
                    : `Publish All (${filledBatchEntries.length})`}
                </span>
              </button>
            </div>
          </div>

          {/* 30+ Slot Cards Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {slots.map((slot, slotIdx) => {
              const prod = slot.productId ? productsById.get(slot.productId) || null : null;
              const slotNumLabel = String(slotIdx + 1).padStart(2, '0');
              const inputId = `slot-upload-${slot.slotKey}`;

              if (!prod) {
                return (
                  <div
                    key={slot.slotKey}
                    className="rounded-2xl border border-dashed border-stone-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/50 p-3 flex flex-col justify-between min-h-[210px] hover:border-emerald-500/70 transition-colors"
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-stone-400">
                      <span>#{slotNumLabel}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setBarcodeScanTarget(slotIdx);
                          setShowBarcodeModal(true);
                        }}
                        title={isAr ? 'سكاني كود بار لهاد البلاصة' : 'Scan into slot'}
                        className="p-1 rounded-lg hover:bg-stone-100 dark:hover:bg-slate-800 text-stone-500 hover:text-emerald-600"
                      >
                        <ScanLine className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSlotPickerQuery('');
                        setActiveSlotPickerIndex(slotIdx);
                      }}
                      className="flex-1 flex flex-col items-center justify-center gap-2 text-center py-4 group cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-xl bg-stone-100 dark:bg-slate-800 group-hover:bg-emerald-50 dark:group-hover:bg-emerald-950/60 border border-stone-200 dark:border-slate-700 flex items-center justify-center text-stone-500 group-hover:text-emerald-600 transition-colors">
                        <Plus className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-bold text-stone-500 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white">
                        {isAr ? 'اختار سلعة' : 'Pick product'}
                      </span>
                    </button>
                  </div>
                );
              }

              return (
                <div
                  key={slot.slotKey}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 overflow-hidden flex flex-col justify-between shadow-2xs"
                >
                  {/* Card Compact Thumbnail + Direct Missing Photo Buttons */}
                  <div className="p-2.5 pb-1.5 flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="px-1.5 py-0.5 rounded-md bg-stone-100 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-stone-700 dark:text-slate-300 text-[10px] font-mono tabular-nums font-bold">
                        #{slotNumLabel}
                      </span>
                      {compressingSlotProductId === prod.id && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600 shrink-0" />
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setSlots((prev) =>
                          prev.map((s, i) =>
                            i === slotIdx ? { ...s, productId: null, priceDraft: '' } : s
                          )
                        )
                      }
                      aria-label={isAr ? 'إزالة من البلاصة' : 'Clear slot'}
                      className="w-6 h-6 rounded-md bg-stone-100 dark:bg-slate-800 text-stone-500 hover:text-rose-600 flex items-center justify-center shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="px-2.5">
                    {prod.image ? (
                      <div className="w-16 h-16 mx-auto rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 overflow-hidden flex items-center justify-center">
                        <img
                          src={prod.image}
                          alt={prod.name}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="p-2 rounded-xl bg-stone-50 dark:bg-slate-800/70 border border-stone-200 dark:border-slate-700 flex flex-col items-center gap-1.5 text-center">
                        <div className="flex items-center gap-1 text-[10px] font-bold text-stone-500 dark:text-slate-400">
                          <ImagePlus className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{isAr ? 'بلا صورة' : 'No photo'}</span>
                        </div>
                        <div className="w-full flex flex-col gap-1">
                          <div className="relative overflow-hidden w-full py-1.5 px-2 rounded-lg bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 text-[10px] font-extrabold text-slate-800 dark:text-slate-100 flex items-center justify-center gap-1 cursor-pointer hover:border-emerald-500">
                            <Upload className="w-3 h-3 text-emerald-600 shrink-0" />
                            <span>{isAr ? 'صورة من الهاتف' : 'Gallery'}</span>
                            <input
                              id={inputId}
                              type="file"
                              aria-label={isAr ? 'صورة من الهاتف' : 'Gallery'}
                              accept={SAFE_RASTER_IMAGE_ACCEPT}
                              onClick={(e) => {
                                e.currentTarget.value = '';
                              }}
                              onChange={(e) => void handleSlotFileUpload(slotIdx, prod.id, e)}
                              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                            />
                          </div>
                          <div className="relative overflow-hidden w-full py-1.5 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold flex items-center justify-center gap-1 cursor-pointer">
                            <Camera className="w-3 h-3 shrink-0" />
                            <span>{isAr ? 'كاميرا' : 'Camera'}</span>
                            <input
                              id={`${inputId}-cam`}
                              type="file"
                              aria-label={isAr ? 'كاميرا' : 'Camera'}
                              accept={SAFE_RASTER_IMAGE_ACCEPT}
                              capture="environment"
                              onClick={(e) => {
                                e.currentTarget.value = '';
                              }}
                              onChange={(e) => void handleSlotFileUpload(slotIdx, prod.id, e)}
                              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Card Name & Editable Price */}
                  <div className="p-2.5 space-y-2">
                    <button
                      type="button"
                      onClick={() => selectSpotlightProduct(prod)}
                      className="w-full text-start text-xs font-extrabold text-slate-900 dark:text-white line-clamp-2 hover:text-emerald-600 transition-colors"
                    >
                      {prod.name}
                    </button>

                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        dir="ltr"
                        value={slot.priceDraft}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSlots((prev) =>
                            prev.map((s, i) => (i === slotIdx ? { ...s, priceDraft: val } : s))
                          );
                        }}
                        className="w-full px-2 py-1 rounded-lg bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs font-mono font-black tabular-nums text-emerald-700 dark:text-emerald-400 focus:outline-hidden focus:border-emerald-600"
                      />
                      <span className="text-[10px] font-bold text-stone-500 shrink-0">
                        {currencySymbol}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* "+ زيد بلاصة" & Batch Publish Action Strip */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleAddMoreSlots(1)}
                className="px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-700 hover:border-emerald-600 text-xs sm:text-sm font-black text-slate-900 dark:text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4 text-emerald-600" />
                <span>{isAr ? 'زيد بلاصة' : 'Add Slot'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleAddMoreSlots(5)}
                className="px-3.5 py-3 rounded-xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 hover:border-stone-400 text-xs font-bold text-stone-700 dark:text-slate-300 transition-colors cursor-pointer"
              >
                {isAr ? '+5 بلايص' : '+5 Slots'}
              </button>

              <button
                type="button"
                onClick={() => handleAddMoreSlots(10)}
                className="px-3.5 py-3 rounded-xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 hover:border-stone-400 text-xs font-bold text-stone-700 dark:text-slate-300 transition-colors cursor-pointer"
              >
                {isAr ? '+10 بلايص' : '+10 Slots'}
              </button>
            </div>

            <button
              type="button"
              onClick={handlePublishBatchNow}
              disabled={isPublishingBatch || filledBatchEntries.length === 0}
              className="px-6 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-black flex items-center justify-center gap-2 shadow-sm transition-colors disabled:opacity-45 cursor-pointer"
            >
              {isPublishingBatch ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Rocket className="w-4 h-4" />
              )}
              <span>
                {isAr
                  ? `نشر ${filledBatchEntries.length} سلعة في الموقع دابا`
                  : `Publish ${filledBatchEntries.length} Products Live`}
              </span>
            </button>
          </div>
        </section>
      </div>

      {/* Slot Product Picker Modal */}
      {activeSlotPickerIndex !== null && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          onClick={() => setActiveSlotPickerIndex(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 shadow-lg overflow-hidden flex flex-col max-h-[82vh]"
          >
            <div className="p-4 border-b border-stone-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                {isAr
                  ? `اختيار سلعة للبلاصة #${activeSlotPickerIndex + 1}`
                  : `Pick product for Slot #${activeSlotPickerIndex + 1}`}
              </h3>
              <button
                type="button"
                onClick={() => setActiveSlotPickerIndex(null)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 border-b border-stone-100 dark:border-slate-800 flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-stone-400 absolute start-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  inputMode="search"
                  dir="auto"
                  data-barcode-allow-input="true"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  autoFocus
                  value={slotPickerQuery}
                  onChange={(e) => setSlotPickerQuery(e.target.value)}
                  placeholder={isAr ? 'ابحث بالاسم أو الباركود...' : 'Search product...'}
                  className="w-full ps-9 pe-3 py-2 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs font-semibold select-text focus:outline-hidden focus:border-emerald-600"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  const idx = activeSlotPickerIndex;
                  setActiveSlotPickerIndex(null);
                  setBarcodeScanTarget(idx);
                  setShowBarcodeModal(true);
                }}
                className="px-3 py-2 rounded-xl bg-slate-900 dark:bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
              >
                <ScanLine className="w-3.5 h-3.5" />
                <span>{isAr ? 'سكان' : 'Scan'}</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-stone-100 dark:divide-slate-800">
              {slotPickerCandidates.map((prod) => (
                <button
                  key={prod.id}
                  type="button"
                  onClick={() => {
                    assignProductToSlot(prod, activeSlotPickerIndex);
                    setActiveSlotPickerIndex(null);
                    playSound('click');
                  }}
                  className="w-full p-3 text-start hover:bg-stone-50 dark:hover:bg-slate-800/70 flex items-center justify-between gap-3 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-stone-100 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 overflow-hidden shrink-0 flex items-center justify-center">
                      {prod.image ? (
                        <img
                          src={prod.image}
                          alt={prod.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Package className="w-4 h-4 text-stone-400" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                        {prod.name}
                      </div>
                      <div className="text-[11px] text-stone-500">
                        {prod.image ? (isAr ? 'مصوّرة' : 'Has photo') : isAr ? 'بلا صورة' : 'No photo'}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-mono font-black tabular-nums text-emerald-700 dark:text-emerald-400 shrink-0">
                    {Number(prod.price || 0).toFixed(2)} {currencySymbol}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Barcode Camera Scanner Modal */}
      {showBarcodeModal && (
        <Suspense fallback={null}>
          <BarcodeScannerModal
            mode="field"
            allowContinuous={barcodeScanTarget === 'spotlight' && autoFillOnScan}
            defaultContinuous={false}
            title={isAr ? 'سكان الكود بار للنشر في الموقع' : 'Scan Barcode to Publish'}
            onClose={() => setShowBarcodeModal(false)}
            onScanned={(code) => handleBarcodeLookup(code, barcodeScanTarget)}
          />
        </Suspense>
      )}

      {/* Live Website Storefront Preview Modal */}
      {showWebsitePreview && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 overflow-y-auto">
          <PublicCatalogView
            isPreview={true}
            onClosePreview={() => setShowWebsitePreview(false)}
          />
        </div>
      )}
    </div>
  );
};
