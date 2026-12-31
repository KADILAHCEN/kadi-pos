import React, { Suspense, lazy, useState, useMemo, useRef } from 'react';
import { usePos } from '../../context/PosContext';
import { getT } from '../../utils/translations';
import { UnitType, Product, ProductVariant } from '../../types';
import {
  Package,
  PackagePlus,
  X,
  Check,
  Tag,
  Barcode,
  Layers,
  Sparkles,
  TrendingUp,
  Image as ImageIcon,
  Palette,
  Plus,
  Trash2,
  Scale,
  ShieldAlert,
  Info,
  Camera,
  RefreshCw,
  Calendar,
  Loader2,
  Search,
  Globe,
  Pencil,
  Upload,
  Bot,
  AlertTriangle,
  Save
} from 'lucide-react';
import { findSimilarExistingProducts, ProductMatchResult } from '../../utils/smartProductMatching';
import { AddCategoryModal } from '../inventory/AddCategoryModal';
import { ProductImageThumb } from './ProductImageThumb';
import {
  compressImageDataUrl,
  compressImageFile,
  detectImageFormatLabel,
  formatImageTypeLabelMessage,
  MAX_PRODUCT_IMAGE_BYTES,
  MAX_PRODUCT_IMAGE_DIM,
  SAFE_RASTER_IMAGE_ACCEPT
} from '../../utils/imageUtils';
import { playSound } from '../../utils/audio';
import { ProductImagePicker } from './ProductImagePicker';

const BarcodeScannerModal = lazy(() =>
  import('./BarcodeScannerModal').then((m) => ({ default: m.BarcodeScannerModal }))
);
import { lookupProductByBarcode } from '../../utils/openFoodFacts';
import { bluetoothScanner } from '../../utils/bluetoothScanner';
import { PriceAlertAdvisor } from '../alerts/PriceAlertAdvisor';
import { ReversePricingCalculator } from './ReversePricingCalculator';
import { DroitDeTimbreCalculator } from './DroitDeTimbreCalculator';
import { parseMoroccanNumber, recordPriceAlert, sanitizeDecimalInput } from '../../utils/priceAlerts';
import { RetailProductSearchSelect } from './RetailProductSearchSelect';
import { resolveProductImageUrl } from '../../utils/productImages';
import {
  ensureProductImageCachedOffline,
  getMemoryCachedProductImage,
  saveCachedProductImageToIDB
} from '../../utils/storage';
import { validateProductWithBackend } from '../../utils/backendSecurityClient';
import {
  getCloudinaryEnvStatus,
  uploadProductImageToCloudinary
} from '../../utils/cloudinaryUpload';
import { resolveCategoryNames } from '../../utils/categoryNames';

interface AddProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultCategoryId?: string;
  onAddedAndAddToCart?: (product: Product) => void;
  onProductAdded?: (
    product: Product,
    syncMeta?: {
      cloudSynced: boolean;
      error?: string;
      updatedExisting?: boolean;
      duplicateBarcodeMessage?: string;
    }
  ) => void;
}

export const AddProductModal: React.FC<AddProductModalProps> = ({
  isOpen,
  onClose,
  defaultCategoryId,
  onAddedAndAddToCart,
  onProductAdded
}) => {
  const {
    products,
    categories,
    addCategory,
    addProductAndSync,
    updateProductAndSync,
    currencySymbol,
    language,
    settings,
    isOnline
  } = usePos();
  const [isSaving, setIsSaving] = useState(false);
  const localDraftProductIdRef = useRef<string | null>(null);
  const pendingImageFileRef = useRef<File | null>(null);
  const t = getT(language);
  const isAr = language === 'ar';
  const isFr = language === 'fr';

  const [barcodeErrorAlert, setBarcodeErrorAlert] = useState<string | null>(null);
  const [isLookingUpBarcode, setIsLookingUpBarcode] = useState(false);
  const [barcodeLookupNote, setBarcodeLookupNote] = useState<{
    type: 'searching' | 'found' | 'not_found' | 'offline';
    text: string;
    imageUrl?: string;
  } | null>(null);


  // Loyverse Form State
  const [name, setName] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [categoryId, setCategoryId] = useState(
    defaultCategoryId && defaultCategoryId !== 'cat-all'
      ? defaultCategoryId
      : categories.find((c) => c.id !== 'cat-all')?.id || categories[0]?.id || ''
  );
  const [showCategoryEditModal, setShowCategoryEditModal] = useState(false);
  const [categoryModalMode, setCategoryModalMode] = useState<'create' | 'edit'>('edit');

  // Loyverse "Sold by" (طريقة البيع: بالحبة / بالوزن)
  const [soldBy, setSoldBy] = useState<'each' | 'weight'>('each');
  const [unitType, setUnitType] = useState<UnitType>('piece');

  // Pricing, Cost & Wholesale Tiers
  const [priceInput, setPriceInput] = useState<string>('');
  const [costPriceInput, setCostPriceInput] = useState<string>('');
  const [reverseCalcEnabled, setReverseCalcEnabled] = useState<boolean>(false);
  const priceInputRef = useRef<HTMLInputElement | null>(null);
  const price = parseMoroccanNumber(priceInput);
  const costPrice = parseMoroccanNumber(costPriceInput);
  const [scalePlu, setScalePlu] = useState<string>('');
  const [boxChildProductId, setBoxChildProductId] = useState<string>('');
  const [unitsPerBox, setUnitsPerBox] = useState<string>('');
  const [semiWholesaleMinQty, setSemiWholesaleMinQty] = useState<string>('');
  const [semiWholesalePrice, setSemiWholesalePrice] = useState<string>('');
  const [wholesaleMinQty, setWholesaleMinQty] = useState<string>('');
  const [wholesalePrice, setWholesalePrice] = useState<string>('');

  // Inventory Tracking
  const [trackStock, setTrackStock] = useState<boolean>(true);
  const [stockInput, setStockInput] = useState<string>('20');
  const [lowStockThreshold, setLowStockThreshold] = useState<number>(5);
  const [expiryDate, setExpiryDate] = useState<string>('');

  // Product Images (1: Box/Main, 2: Product alone, 3: Usage/Worn)
  const [selectedImage, setSelectedImage] = useState<string>('');
  const [imageProduct, setImageProduct] = useState<string>('');
  const [imageUsage, setImageUsage] = useState<string>('');
  const [additionalImages, setAdditionalImages] = useState<string[]>([]);
  const [showBarcodeScanner, setShowBarcodeScanner] = useState<boolean>(false);
  const [customCapturedImage, setCustomCapturedImage] = useState<string | null>(null);
  const [uploadingSlots, setUploadingSlots] = useState<{
    box: boolean;
    product: boolean;
    usage: boolean;
    extra?: boolean;
  }>({ box: false, product: false, usage: false });
  const isProcessingImage =
    uploadingSlots.box || uploadingSlots.product || uploadingSlots.usage || Boolean(uploadingSlots.extra);
  const [publishToWebsite, setPublishToWebsite] = useState<boolean>(false);
  const [fetchedInternalFacts, setFetchedInternalFacts] = useState<{
    ingredients?: string;
    allergens?: string;
    nutriscore?: string;
    nova?: string;
    nutriments?: Record<string, any>;
  } | undefined>(undefined);
  const [confirmedNewProductDespiteSimilar, setConfirmedNewProductDespiteSimilar] = useState(false);
  const [selectedMatchForAdd, setSelectedMatchForAdd] = useState<Product | null>(null);
  const [addStockQty, setAddStockQty] = useState<string>('1');
  const [addStockCostPrice, setAddStockCostPrice] = useState<string>('');
  const [addStockSellPrice, setAddStockSellPrice] = useState<string>('');
  const [isSubmittingAddStock, setIsSubmittingAddStock] = useState<boolean>(false);
  React.useEffect(() => {
    if (isOpen) {
      localDraftProductIdRef.current = null;
      setIsSaving(false);
      setName('');
      setNameEn('');
      setCategoryId(
        defaultCategoryId && defaultCategoryId !== 'cat-all'
          ? defaultCategoryId
          : categories.find((c) => c.id !== 'cat-all')?.id || categories[0]?.id || ''
      );
      setSoldBy('each');
      setUnitType('piece');
      setPriceInput('');
      setCostPriceInput('');
      setReverseCalcEnabled(false);
      setTrackStock(true);
      setStockInput('20');
      setLowStockThreshold(5);
      setExpiryDate('');
      setBarcode('');
      setSku('');
      setScalePlu('');
      setBoxChildProductId('');
      setUnitsPerBox('');
      setSemiWholesaleMinQty('');
      setSemiWholesalePrice('');
      setWholesaleMinQty('');
      setWholesalePrice('');
      setHasVariants(false);
      setBarcodeErrorAlert(null);
      setIsLookingUpBarcode(false);
      setBarcodeLookupNote(null);
      setCustomCapturedImage(null);
      setSelectedImage('');
      setImageProduct('');
      setImageUsage('');
      setAdditionalImages([]);
      setUploadingSlots({ box: false, product: false, usage: false });
      pendingImageFileRef.current = null;
      setPublishToWebsite(false);
      setShowNewCatInput(false);
      setNewCatName('');
      setNewCatNameEn('');
      setNewCatImage('');
      setNewCatImageError(null);
      setIsProcessingNewCatImage(false);
      setSelectedMatchForAdd(null);
      setAddStockQty('1');
      setAddStockCostPrice('');
      setAddStockSellPrice('');
      setIsSubmittingAddStock(false);
      setConfirmedNewProductDespiteSimilar(false);
      setFetchedInternalFacts(undefined);
    }
  }, [isOpen, defaultCategoryId]);

  // Capture Bluetooth/USB HID barcode scans directly inside AddProductModal
  React.useEffect(() => {
    if (!isOpen || showBarcodeScanner) {
      bluetoothScanner.popScope('add_product_modal');
      return;
    }

    bluetoothScanner.pushScope('add_product_modal');
    const unsubscribe = bluetoothScanner.onScan((payload) => {
      if (bluetoothScanner.getActiveScope() !== 'add_product_modal') return;
      const clean = payload.barcode.trim();
      if (!clean) return;

      setBarcode(clean);
      setSku((prev) => prev || `SKU-${clean.slice(-4)}`);
      setBarcodeErrorAlert(null);
      if (settings.bluetoothSoundFeedback !== false) {
        playSound('beep');
      }
      if (clean.length >= 6) {
        void handleLookupBarcode(clean, !name.trim());
      }
    });

    return () => {
      unsubscribe();
      bluetoothScanner.popScope('add_product_modal');
    };
  }, [isOpen, showBarcodeScanner, settings.bluetoothSoundFeedback, name]);

  const formBodyRef = useRef<HTMLFormElement>(null);

  // Barcode & SKU
  const [barcode, setBarcode] = useState('');
  const [sku, setSku] = useState('');

  // Variants (Loyverse multi-size / flavor variants)
  const [hasVariants, setHasVariants] = useState<boolean>(false);
  const [variantsList, setVariantsList] = useState<Array<{ name: string; price: number | string; costPrice: number; stock: number; sku: string }>>([
    { name: isAr ? 'صغير (Small)' : 'Small', price: 20, costPrice: 8, stock: 25, sku: 'VAR-SM' },
    { name: isAr ? 'كبير (Large)' : 'Large', price: 28, costPrice: 11, stock: 25, sku: 'VAR-LG' }
  ]);

  // Inline Category Creator
  const [showNewCatInput, setShowNewCatInput] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatNameEn, setNewCatNameEn] = useState('');
  const [newCatImage, setNewCatImage] = useState('');
  const [isProcessingNewCatImage, setIsProcessingNewCatImage] = useState(false);
  const [newCatImageError, setNewCatImageError] = useState<string | null>(null);

  // Cart option
  const [addToCartNow, setAddToCartNow] = useState(false);

  // Real-time duplicate barcode detection (MUST be called before any conditional return!)
  const duplicateProduct = useMemo(() => {
    if (!barcode.trim()) return null;
    const clean = barcode.trim().toLowerCase();
    return products.find((p) => p.barcode && p.barcode.trim().toLowerCase() === clean);
  }, [barcode, products]);

  const similarMatches = useMemo(() => {
    if (!name.trim() && !barcode.trim()) return [];
    return findSimilarExistingProducts(
      {
        name: name.trim(),
        barcode: barcode.trim()
      },
      products
    );
  }, [name, barcode, products]);

  if (!isOpen) return null;

  // Real-time Profit Margin
  const profit = price - costPrice;
  const marginPercent = price > 0 ? ((profit / price) * 100).toFixed(1) : '0';

  const generateBarcode = () => {
    const code = '628' + Math.floor(100000000 + Math.random() * 900000000).toString();
    setBarcode(code);
    if (!sku) {
      setSku('SKU-' + code.slice(-4));
    }
    setBarcodeLookupNote(null);
  };

  const handleLookupBarcode = async (targetCode?: string, forceFillName = true) => {
    if (isLookingUpBarcode) return;
    const code = (targetCode ?? barcode).trim();
    if (!code) {
      setBarcodeLookupNote({
        type: 'not_found',
        text: isAr ? 'كتب الباركود أولا' : 'Enter a barcode first'
      });
      return;
    }

    setIsLookingUpBarcode(true);
    setBarcodeLookupNote({
      type: 'searching',
      text: isOnline
        ? isAr
          ? 'كنقلب في Open Food / Beauty / Products...'
          : 'Searching Open Food, Beauty & Products...'
        : isAr
        ? 'كنقلب في الذاكرة المحلية (أوفلاين)...'
        : 'Checking offline IndexedDB cache...'
    });

    const res = await lookupProductByBarcode(code);
    setIsLookingUpBarcode(false);

    if (res.found) {
      if (forceFillName || !name.trim()) {
        setName(res.name);
      }
      if (forceFillName || !nameEn.trim()) {
        setNameEn(res.nameEn || res.name);
      }
      const srcTag = res.fromCache
        ? isAr
          ? 'من الذاكرة أوفلاين'
          : 'Offline Cache'
        : res.sourceLabel || 'OpenFacts';
      const cachedLookupImg = res.imageUrl
        ? getMemoryCachedProductImage(undefined, res.imageUrl) || res.imageUrl
        : undefined;
      setBarcodeLookupNote({
        type: 'found',
        text: isAr ? `لقيتو (${srcTag}): ${res.name}` : `Found (${srcTag}): ${res.name}`,
        imageUrl: cachedLookupImg
      });
      if (res.imageUrl && !res.imageUrl.startsWith('data:image/')) {
        void ensureProductImageCachedOffline({ src: res.imageUrl }).then((localDataUrl) => {
          if (localDataUrl) {
            setBarcodeLookupNote((prev) =>
              prev && prev.imageUrl === res.imageUrl ? { ...prev, imageUrl: localDataUrl } : prev
            );
          }
        });
      }
      if (res.ingredients || res.allergens || res.nutriscore || res.nova || res.nutriments) {
        setFetchedInternalFacts({
          ingredients: res.ingredients,
          allergens: res.allergens,
          nutriscore: res.nutriscore,
          nova: res.nova,
          nutriments: res.nutriments
        });
      }
      if (settings.enableSoundEffects) playSound('beep');
      return;
    }

    if (res.offline) {
      setBarcodeLookupNote({
        type: 'offline',
        text: isAr ? 'ما كاينش أنترنت ومامسجلش — كتب الاسم يدوي' : 'Offline & not cached — enter name manually'
      });
      return;
    }

    setBarcodeLookupNote({
      type: 'not_found',
      text: res.error
        ? isAr
          ? 'تعذر الاتصال، كتب الاسم يدوي'
          : 'Lookup failed — enter name manually'
        : isAr
        ? 'ما لقيتوش فـ 3 قواعد، كتب الاسم يدوي'
        : 'Not found in Food/Beauty/Products DBs'
    });
  };

  const handleNewCatImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const detectedType = await detectImageFormatLabel(file);
    try {
      setIsProcessingNewCatImage(true);
      setNewCatImageError(null);
      const dataUrl = await compressImageFile(file, 300, 300, 0.7);
      setNewCatImage(dataUrl);
      if (settings.enableSoundEffects) playSound('beep');
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      setNewCatImageError(
        rawMsg.includes('نوع الصورة:')
          ? rawMsg
          : formatImageTypeLabelMessage(
              detectedType,
              isAr ? 'تعذر قراءة الصورة المختارة' : 'Failed to load selected image'
            )
      );
    } finally {
      setIsProcessingNewCatImage(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const catName = newCatName.trim();
    const catEn = newCatNameEn.trim() || catName;
    const createdCat = addCategory({
      name: catName,
      nameEn: catEn,
      color: '#10B981',
      ...(newCatImage.trim() ? { image: newCatImage } : {})
    });
    if (createdCat?.id) {
      setCategoryId(createdCat.id);
    }
    setNewCatName('');
    setNewCatNameEn('');
    setNewCatImage('');
    setNewCatImageError(null);
    setShowNewCatInput(false);
    if (settings.enableSoundEffects) playSound('click');
  };

  const addVariantRow = () => {
    setVariantsList((prev) => [
      ...prev,
      {
        name: isAr ? `متغير ${prev.length + 1}` : `Variant ${prev.length + 1}`,
        price: Number(price.toFixed(2)),
        costPrice: Number(costPrice.toFixed(2)),
        stock: 20,
        sku: `VAR-${Date.now().toString().slice(-4)}`
      }
    ]);
  };

  const removeVariantRow = (index: number) => {
    setVariantsList((prev) => prev.filter((_, idx) => idx !== index));
  };

  const updateVariantRow = (index: number, field: string, val: any) => {
    setVariantsList((prev) =>
      prev.map((v, idx) => (idx === index ? { ...v, [field]: val } : v))
    );
  };

  const handleConfirmAddStock = async (targetProduct: Product) => {
    const parsedQty = parseFloat(addStockQty.replace(',', '.'));
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      alert(isAr ? 'يرجى إدخال كمية صحيحة أكبر من 0' : 'Enter valid quantity > 0');
      return;
    }
    setIsSubmittingAddStock(true);
    try {
      const newStock = Number((targetProduct.stock + parsedQty).toFixed(3));
      const parsedCost = parseMoroccanNumber(addStockCostPrice);
      const parsedSell = parseMoroccanNumber(addStockSellPrice);

      const patch: Partial<Product> = {
        stock: newStock,
        ...(parsedCost > 0 ? { costPrice: parsedCost } : {}),
        ...(parsedSell > 0 ? { price: parsedSell } : {})
      };

      const res = await updateProductAndSync(targetProduct.id, patch);
      playSound('success');
      onProductAdded?.(
        { ...targetProduct, ...patch },
        { cloudSynced: res.cloudSynced, updatedExisting: true }
      );
      onClose();
    } catch (err) {
      playSound('error');
    } finally {
      setIsSubmittingAddStock(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    if (!name.trim()) {
      playSound('error');
      setBarcodeErrorAlert(isAr ? 'يرجى إدخال اسم السلعة أولاً لحفظها' : 'Please enter item name first');
      formBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (!confirmedNewProductDespiteSimilar && similarMatches.length > 0) {
      playSound('error');
      setBarcodeErrorAlert(
        isAr
          ? `وقف! كاين بحالها ديجا ("${similarMatches[0].product.name}")، باش ما تتسجلش معاودة. تأكد واش هي بيدها ولا اضغط حفظ مرة أخرى كسلعة جديدة.`
          : `Stop! A similar item already exists ("${similarMatches[0].product.name}"). Click Save again to confirm as a new product.`
      );
      setConfirmedNewProductDespiteSimilar(true);
      formBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const finalBarcode = barcode.trim() || '628' + Math.floor(100000000 + Math.random() * 900000000).toString();

    const matchedDuplicate = products.find(
      (p) =>
        p.id !== localDraftProductIdRef.current &&
        p.barcode &&
        p.barcode.trim().toLowerCase() === finalBarcode.toLowerCase()
    );

    const finalSku = sku.trim() || 'SKU-' + finalBarcode.slice(-4);
    const resolvedSelectedImg = selectedImage
      ? getMemoryCachedProductImage(undefined, selectedImage) || resolveProductImageUrl(selectedImage)
      : '';
    const finalImage = resolvedSelectedImg || '';
    const finalImageProduct = imageProduct ? resolveProductImageUrl(imageProduct) : '';
    const finalImageUsage = imageUsage ? resolveProductImageUrl(imageUsage) : '';
    const finalAdditionalImages = additionalImages
      .map((u) => resolveProductImageUrl(u))
      .filter(Boolean);

    // Build ProductVariant array if hasVariants is true (never undefined)
    const parsedVariants: ProductVariant[] = hasVariants && variantsList.length > 0
      ? variantsList.map((v, i) => {
          const parsedVarPrice = parseMoroccanNumber(v.price);
          return {
            id: `var-${Date.now()}-${i}`,
            name: (v.name || '').trim(),
            sku: (v.sku || '').trim() || `SKU-${finalBarcode.slice(-4)}-${i + 1}`,
            price: parsedVarPrice > 0 ? parsedVarPrice : Math.max(0, Number(price) || 0),
            costPrice: Math.max(0, Number(v.costPrice) || costPrice || 0),
            stock: Math.max(0, Number(v.stock) || 0)
          };
        })
      : [];

    const parsedSingleStock = parseFloat(stockInput.replace(',', '.'));
    const safeSingleStock =
      Number.isFinite(parsedSingleStock) && parsedSingleStock >= 0 ? parsedSingleStock : 0;

    const totalStock = hasVariants && parsedVariants.length > 0
      ? parsedVariants.reduce((sum, v) => sum + v.stock, 0)
      : safeSingleStock;

    const finalCategoryId =
      categoryId && categoryId !== 'cat-all'
        ? categoryId
        : categories.find((c) => c.id !== 'cat-all')?.id || 'cat-oils-grains';
    const selectedCategoryObj = categories.find((c) => c.id === finalCategoryId);
    const resolvedCategory = resolveCategoryNames({
      categoryId: finalCategoryId,
      categories,
      explicitName: selectedCategoryObj?.name,
      explicitNameEn: selectedCategoryObj?.nameEn
    });

    const parsedUnitsPerBox = parseInt(unitsPerBox, 10);
    const parsedSemiQty = parseFloat(semiWholesaleMinQty.replace(',', '.'));
    const parsedSemiPrice = parseMoroccanNumber(semiWholesalePrice);
    const parsedWsQty = parseFloat(wholesaleMinQty.replace(',', '.'));
    const parsedWsPrice = parseMoroccanNumber(wholesalePrice);

    const newProductData: Omit<Product, 'id'> = {
      name: name.trim(),
      nameEn: nameEn.trim() || name.trim(),
      sku: finalSku,
      barcode: finalBarcode,
      categoryId: resolvedCategory.categoryId,
      categoryName: resolvedCategory.categoryName,
      categoryNameFr: resolvedCategory.categoryNameFr,
      categoryNameEn: resolvedCategory.categoryNameEn,
      price: Math.max(0, Number(price) || 0),
      costPrice: Math.max(0, Number(costPrice) || 0),
      stock: trackStock ? totalStock : 9999,
      lowStockThreshold: Math.max(1, Number(lowStockThreshold) || 5),
      unitType:
        soldBy === 'weight'
          ? unitType === 'gram'
            ? 'gram'
            : unitType === 'liter'
            ? 'liter'
            : 'kg'
          : unitType === 'box'
          ? 'box'
          : 'piece',
      image: finalImage,
      ...(finalImageProduct ? { imageProduct: finalImageProduct, image_2: finalImageProduct } : {}),
      ...(finalImageUsage ? { imageUsage: finalImageUsage, image_3: finalImageUsage } : {}),
      ...(finalAdditionalImages.length > 0 ? { additionalImages: finalAdditionalImages } : {}),
      ...(fetchedInternalFacts ? { internalFacts: fetchedInternalFacts } : {}),
      hasVariants: Boolean(hasVariants),
      variants: parsedVariants,
      expiryDate: expiryDate ? expiryDate : '',
      expiry_date: expiryDate ? expiryDate : '',
      batches:
        expiryDate && trackStock && totalStock > 0
          ? [
              {
                id: `batch-${Date.now()}`,
                quantity: Number(totalStock.toFixed(3)),
                expiryDate,
                costPrice: Math.max(0, Number(costPrice) || 0),
                receivedAt: new Date().toISOString()
              }
            ]
          : [],
      scalePlu: scalePlu.trim() || '',
      boxChildProductId:
        soldBy === 'each' && unitType === 'box' && boxChildProductId
          ? boxChildProductId
          : '',
      unitsPerBox:
        soldBy === 'each' && unitType === 'box' && Number.isFinite(parsedUnitsPerBox) && parsedUnitsPerBox > 0
          ? parsedUnitsPerBox
          : 0,
      semiWholesaleMinQty: Number.isFinite(parsedSemiQty) && parsedSemiQty > 0 ? parsedSemiQty : 0,
      semiWholesalePrice: Number.isFinite(parsedSemiPrice) && parsedSemiPrice > 0 ? parsedSemiPrice : 0,
      wholesaleMinQty: Number.isFinite(parsedWsQty) && parsedWsQty > 0 ? parsedWsQty : 0,
      wholesalePrice: Number.isFinite(parsedWsPrice) && parsedWsPrice > 0 ? parsedWsPrice : 0,
      published: publishToWebsite,
      is_published: publishToWebsite
    };

    setIsSaving(true);
    try {
      let resolvedCloudImageUrl: string | undefined;
      let resolvedCloudProductUrl: string | undefined =
        finalImageProduct && /^https?:\/\//i.test(finalImageProduct) ? finalImageProduct : undefined;
      let resolvedCloudUsageUrl: string | undefined =
        finalImageUsage && /^https?:\/\//i.test(finalImageUsage) ? finalImageUsage : undefined;
      let imageFallbackWarning: string | undefined;
      const targetProdIdForUpload =
        localDraftProductIdRef.current || matchedDuplicate?.id || `prod-${Date.now()}`;
      const canCloudUpload = isOnline && getCloudinaryEnvStatus().isReady;

      const hasLocalImageToUpload = Boolean(
        pendingImageFileRef.current || (finalImage && finalImage.startsWith('data:image/'))
      );
      const hasLocalProductImgToUpload = Boolean(
        finalImageProduct && finalImageProduct.startsWith('data:image/')
      );
      const hasLocalUsageImgToUpload = Boolean(
        finalImageUsage && finalImageUsage.startsWith('data:image/')
      );

      if (canCloudUpload && (hasLocalImageToUpload || hasLocalProductImgToUpload || hasLocalUsageImgToUpload)) {
        const [primaryRes, productRes, usageRes] = await Promise.allSettled([
          hasLocalImageToUpload
            ? uploadProductImageToCloudinary({
                fileOrDataUrl: pendingImageFileRef.current || finalImage,
                barcode: finalBarcode,
                productId: targetProdIdForUpload,
                slotSuffix: 'slot_1'
              })
            : Promise.resolve(null),
          hasLocalProductImgToUpload
            ? uploadProductImageToCloudinary({
                fileOrDataUrl: finalImageProduct,
                barcode: finalBarcode,
                productId: targetProdIdForUpload,
                slotSuffix: 'slot_2'
              })
            : Promise.resolve(null),
          hasLocalUsageImgToUpload
            ? uploadProductImageToCloudinary({
                fileOrDataUrl: finalImageUsage,
                barcode: finalBarcode,
                productId: targetProdIdForUpload,
                slotSuffix: 'slot_3'
              })
            : Promise.resolve(null)
        ]);

        if (primaryRes.status === 'fulfilled' && primaryRes.value) {
          resolvedCloudImageUrl = primaryRes.value.image_url;
        } else if (primaryRes.status === 'rejected') {
          console.warn('Cloudinary upload failed — publishing product without blocking:', primaryRes.reason);
          const errMsg = primaryRes.reason instanceof Error ? primaryRes.reason.message : '';
          imageFallbackWarning = errMsg.includes('نوع الصورة:')
            ? `${errMsg} — تم نشر السلعة بدون صورة ويمكنك تغييرها لاحقاً`
            : 'تعذر رفع الصورة — تم نشر السلعة بدون صورة ويمكنك تغييرها لاحقاً';
        }
        if (productRes.status === 'fulfilled' && productRes.value) {
          resolvedCloudProductUrl = productRes.value.image_url;
        }
        if (usageRes.status === 'fulfilled' && usageRes.value) {
          resolvedCloudUsageUrl = usageRes.value.image_url;
        }
      }

      // Guarantee every local image (data: or blob:) is compressed cleanly to compact JPEG without ever dropping it
      const ensureCompactOfflineImage = async (rawVal?: string): Promise<string> => {
        const clean = resolveProductImageUrl(rawVal);
        if (!clean) return '';
        if (clean.startsWith('data:image/') || clean.startsWith('blob:')) {
          if (clean.startsWith('data:image/jpeg') && clean.length <= 290_000) {
            return clean;
          }
          try {
            const compressed = await compressImageDataUrl(
              clean,
              MAX_PRODUCT_IMAGE_DIM,
              MAX_PRODUCT_IMAGE_DIM,
              0.65,
              MAX_PRODUCT_IMAGE_BYTES
            );
            if (compressed && compressed.startsWith('data:image/')) {
              return compressed;
            }
          } catch {
            // keep clean data URL if compression fails
          }
          return clean.startsWith('data:image/') ? clean : '';
        }
        return clean;
      };

      const [safeOfflineImage, safeOfflineProductImg, safeOfflineUsageImg] = await Promise.all([
        ensureCompactOfflineImage(finalImage),
        ensureCompactOfflineImage(finalImageProduct),
        ensureCompactOfflineImage(finalImageUsage)
      ]);

      if (resolvedCloudImageUrl && safeOfflineImage.startsWith('data:image/')) {
        void saveCachedProductImageToIDB({
          sourceUrl: resolvedCloudImageUrl,
          dataUrl: safeOfflineImage
        });
      }
      if (resolvedCloudProductUrl && safeOfflineProductImg.startsWith('data:image/')) {
        void saveCachedProductImageToIDB({
          sourceUrl: resolvedCloudProductUrl,
          dataUrl: safeOfflineProductImg
        });
      }
      if (resolvedCloudUsageUrl && safeOfflineUsageImg.startsWith('data:image/')) {
        void saveCachedProductImageToIDB({
          sourceUrl: resolvedCloudUsageUrl,
          dataUrl: safeOfflineUsageImg
        });
      }

      const finalSlot2 =
        resolvedCloudProductUrl ||
        (finalImageProduct && /^https?:\/\//i.test(finalImageProduct) ? finalImageProduct : '') ||
        safeOfflineProductImg;
      const finalSlot3 =
        resolvedCloudUsageUrl ||
        (finalImageUsage && /^https?:\/\//i.test(finalImageUsage) ? finalImageUsage : '') ||
        safeOfflineUsageImg;

      let finalExtras: string[] = [];
      if (finalAdditionalImages.length > 0) {
        finalExtras = (
          await Promise.all(
            finalAdditionalImages.map(async (extraUrl, idx) => {
              const cleanExtra = resolveProductImageUrl(extraUrl);
              if (!cleanExtra) return '';
              const compactLocal = await ensureCompactOfflineImage(cleanExtra);
              if (canCloudUpload && (cleanExtra.startsWith('data:image/') || cleanExtra.startsWith('blob:'))) {
                try {
                  const res = await uploadProductImageToCloudinary({
                    fileOrDataUrl: compactLocal || cleanExtra,
                    barcode: finalBarcode,
                    productId: targetProdIdForUpload,
                    slotSuffix: `extra_${idx + 4}`
                  });
                  if (res?.image_url) {
                    if (compactLocal.startsWith('data:image/')) {
                      void saveCachedProductImageToIDB({
                        sourceUrl: res.image_url,
                        dataUrl: compactLocal
                      });
                    }
                    return res.image_url;
                  }
                } catch {
                  // fall back to compact offline image
                }
              }
              return compactLocal;
            })
          )
        ).filter(Boolean);
      }

      const localPrimaryDisplay = safeOfflineImage.startsWith('data:image/')
        ? safeOfflineImage
        : resolvedCloudImageUrl || safeOfflineImage;

      const payloadToSave: Omit<Product, 'id'> = {
        ...newProductData,
        ...(resolvedCloudImageUrl
          ? {
              image: localPrimaryDisplay,
              imageUrl: resolvedCloudImageUrl,
              image_url: resolvedCloudImageUrl
            }
          : {
              image: localPrimaryDisplay
            }),
        ...(finalSlot2 ? { imageProduct: finalSlot2, image_2: finalSlot2 } : {}),
        ...(finalSlot3 ? { imageUsage: finalSlot3, image_3: finalSlot3 } : {}),
        ...(finalExtras.length > 0 ? { additionalImages: finalExtras } : {})
      };

      const serverValidation = await validateProductWithBackend(payloadToSave);
      if (!serverValidation.ok) {
        console.error('Product validation error:', serverValidation.error);
        playSound('error');
        setBarcodeErrorAlert(serverValidation.error || 'بيانات السلعة غير صالحة');
        formBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const res = localDraftProductIdRef.current
        ? await updateProductAndSync(localDraftProductIdRef.current, payloadToSave)
        : await addProductAndSync(payloadToSave);

      if (!res.success) {
        console.error('Product save error:', res);
        playSound('error');
        const msg = 'message' in res && typeof res.message === 'string' ? res.message : undefined;
        setBarcodeErrorAlert(msg || res.error || 'حدث خطأ في إضافة السلعة');
        formBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const createdItem: Product = res.product || {
        ...payloadToSave,
        id: localDraftProductIdRef.current || matchedDuplicate?.id || `prod-${Date.now()}`
      };
      localDraftProductIdRef.current = createdItem.id;
      pendingImageFileRef.current = null;

      if (settings.enableSoundEffects) playSound('success');

      if (newProductData.costPrice > 0 && newProductData.price <= newProductData.costPrice) {
        recordPriceAlert({
          productId: createdItem.id,
          productName: createdItem.name,
          costPrice: newProductData.costPrice,
          sellPrice: newProductData.price,
          type: newProductData.price < newProductData.costPrice ? 'loss' : 'zero_profit'
        });
      }

      const updatedExistingFlag =
        'updatedExisting' in res ? Boolean(res.updatedExisting) : Boolean(matchedDuplicate);
      const duplicateBarcodeMsg =
        'duplicateBarcodeMessage' in res && typeof res.duplicateBarcodeMessage === 'string'
          ? res.duplicateBarcodeMessage
          : matchedDuplicate
          ? 'هذا الباركود موجود بالفعل'
          : undefined;

      // Notify parent to switch view/category and display success toast
      onProductAdded?.(createdItem, {
        cloudSynced: res.cloudSynced,
        error: res.error || imageFallbackWarning,
        updatedExisting: updatedExistingFlag,
        duplicateBarcodeMessage: duplicateBarcodeMsg
      });

      // Add to cart if checked
      if (addToCartNow && onAddedAndAddToCart) {
        onAddedAndAddToCart(createdItem);
      }

      onClose();
    } catch (err: unknown) {
      const fbErr = err as { message?: string; code?: string } | undefined;
      console.error('Unexpected product save error:', fbErr?.message, fbErr?.code, err);
      playSound('error');
      const errText = fbErr?.code
        ? `${fbErr.message || String(err)} (${fbErr.code})`
        : fbErr?.message || String(err);
      setBarcodeErrorAlert(errText);
      formBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-2xl w-full overflow-hidden shadow-lg border border-slate-200 dark:border-slate-800 flex flex-col max-h-[94vh]">
        {/* Loyverse Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/90 dark:bg-slate-800/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-md">
              <PackagePlus className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-slate-900 dark:text-white text-base">
                  {isAr ? 'إضافة سلعة جديدة' : 'Add New Item'}
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  {isAr ? 'المخزون والبيع' : 'POS & Inventory'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isAr ? 'إضافة بطاقة سلعة متكاملة بالثمن والمخزون والصورة والباركود' : 'Add comprehensive item with pricing, inventory and photo'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <form ref={formBodyRef} noValidate onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-6 text-xs">
          {/* Prominent Validation / Duplicate Barcode Alert Banner */}
          {barcodeErrorAlert && (
            <div className="p-4 rounded-2xl bg-rose-500/15 border-2 border-rose-500 text-rose-950 dark:text-rose-200 text-xs font-bold flex items-start justify-between gap-3 shadow-md">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-6 h-6 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-black text-rose-700 dark:text-rose-300">
                    {isAr ? 'تنبيه قبل حفظ السلعة' : 'Attention'}
                  </div>
                  <div className="text-xs font-semibold mt-1 leading-relaxed">
                    {barcodeErrorAlert}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBarcodeErrorAlert(null)}
                className="p-1 hover:bg-rose-200/50 dark:hover:bg-rose-900/50 rounded-lg text-rose-700 dark:text-rose-300 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Top Big Button & Smart Assistant */}
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => {
                formBodyRef.current?.scrollBy({ top: 320, behavior: 'smooth' });
                playSound('click');
              }}
              className="w-full py-3.5 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white text-sm sm:text-base font-black flex items-center justify-center gap-2.5 shadow-md transition-all cursor-pointer"
            >
              <Sparkles className="w-5 h-5 animate-pulse" />
              <span>{isAr ? 'سلعة جديدة دخل نيشان' : 'Direct New Product Form'}</span>
            </button>

            {/* Smart Assistant Card */}
            <div className="p-4 rounded-2xl bg-blue-50/80 dark:bg-blue-950/30 border-2 border-blue-200 dark:border-blue-800/80 space-y-3 shadow-sm">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="font-black text-blue-950 dark:text-blue-200 flex items-center gap-2 text-xs sm:text-sm">
                  <Bot className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>{isAr ? 'المساعد الذكي: واش عندك بحالها ديجا؟' : 'Smart Assistant: Do you already have this?'}</span>
                </div>
                <span className="text-[10px] font-bold text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-900/60 px-2 py-0.5 rounded-full">
                  {isAr ? 'فحص تلقائي ذكي' : 'Smart Scan'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const fileInput = document.createElement('input');
                    fileInput.type = 'file';
                    fileInput.accept = SAFE_RASTER_IMAGE_ACCEPT;
                    fileInput.onchange = async (ev) => {
                      const file = (ev.target as HTMLInputElement).files?.[0];
                      if (file) {
                        pendingImageFileRef.current = file;
                        const compressed = await compressImageFile(file, 800, 800, 0.7);
                        setSelectedImage(compressed);
                        setCustomCapturedImage(compressed);
                        playSound('beep');
                      }
                    };
                    fileInput.click();
                  }}
                  className="py-2.5 px-3 rounded-xl bg-white dark:bg-slate-800 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200 dark:border-blue-800 text-slate-900 dark:text-white font-bold text-xs flex flex-col items-center justify-center gap-1 transition-all cursor-pointer shadow-xs"
                >
                  <Camera className="w-4 h-4 text-blue-600" />
                  <span>{isAr ? 'صوّر' : 'Take Photo'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowBarcodeScanner(true)}
                  className="py-2.5 px-3 rounded-xl bg-white dark:bg-slate-800 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200 dark:border-blue-800 text-slate-900 dark:text-white font-bold text-xs flex flex-col items-center justify-center gap-1 transition-all cursor-pointer shadow-xs"
                >
                  <Barcode className="w-4 h-4 text-emerald-600" />
                  <span>{isAr ? 'سكاني الكود بار' : 'Scan Barcode'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nameInputEl = document.getElementById('product-name-input');
                    if (nameInputEl) nameInputEl.focus();
                    playSound('click');
                  }}
                  className="py-2.5 px-3 rounded-xl bg-white dark:bg-slate-800 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200 dark:border-blue-800 text-slate-900 dark:text-white font-bold text-xs flex flex-col items-center justify-center gap-1 transition-all cursor-pointer shadow-xs"
                >
                  <Search className="w-4 h-4 text-amber-600" />
                  <span>{isAr ? 'كتب الاسم' : 'Type Name'}</span>
                </button>
              </div>

              {similarMatches.length > 0 && !confirmedNewProductDespiteSimilar && (
                <div className="mt-3 p-3.5 rounded-2xl bg-amber-50/90 dark:bg-amber-950/40 border-2 border-amber-400 dark:border-amber-700 space-y-3 shadow-md">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-amber-950 dark:text-amber-200 font-black text-xs sm:text-sm">
                      <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                      <span>{isAr ? 'واش عندك بحالها ديجا في المخزون؟' : 'Do you already have this in stock?'}</span>
                    </div>
                    <span className="text-[10px] font-black text-amber-800 dark:text-amber-300 bg-amber-200/70 dark:bg-amber-900/60 px-2.5 py-0.5 rounded-full">
                      {similarMatches[0].matchReasons.join(' · ')}
                    </span>
                  </div>

                  {/* Side-by-side: Old Product vs New Product */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {/* Old Product Column */}
                    <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800 space-y-2">
                      <div className="text-[10px] font-black text-amber-700 dark:text-amber-400 uppercase tracking-wider flex items-center gap-1">
                        <Package className="w-3.5 h-3.5" />
                        <span>{isAr ? 'السلعة القديمة في المخزون' : 'Existing in Stock'}</span>
                      </div>
                      <div className="flex items-start gap-2.5">
                        <img
                          src={similarMatches[0].product.image || similarMatches[0].product.imageUrl || similarMatches[0].product.image_url || ''}
                          alt={similarMatches[0].product.name}
                          className="w-12 h-12 rounded-xl object-cover border border-slate-200 bg-slate-100 shrink-0"
                          onError={(e) => {
                            e.currentTarget.src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="%2394a3b8" stroke-width="2"><rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>';
                          }}
                        />
                        <div className="min-w-0 space-y-0.5">
                          <div className="font-black text-slate-900 dark:text-white text-xs truncate">
                            {similarMatches[0].product.name}
                          </div>
                          {similarMatches[0].product.barcode && (
                            <div className="text-[10px] font-mono text-slate-500">
                              {similarMatches[0].product.barcode}
                            </div>
                          )}
                          <div className="text-[11px] text-slate-700 dark:text-slate-300 font-bold flex flex-wrap gap-x-2">
                            <span>{isAr ? 'المخزون:' : 'Stock:'} <b className="text-emerald-700 dark:text-emerald-400 font-black">{similarMatches[0].product.stock} {similarMatches[0].product.unitType}</b></span>
                            <span>{isAr ? 'البيع:' : 'Sell:'} <b>{similarMatches[0].product.price.toFixed(2)} {currencySymbol}</b></span>
                            {similarMatches[0].product.costPrice > 0 && (
                              <span>{isAr ? 'الشراء:' : 'Cost:'} <b>{similarMatches[0].product.costPrice.toFixed(2)} {currencySymbol}</b></span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* New Product Column */}
                    <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-900 space-y-2">
                      <div className="text-[10px] font-black text-blue-700 dark:text-blue-400 uppercase tracking-wider flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{isAr ? 'السلعة الجديدة اللي كتدخل' : 'New Incoming Item'}</span>
                      </div>
                      <div className="flex items-start gap-2.5">
                        <img
                          src={selectedImage || customCapturedImage || ''}
                          alt={name || 'New Item'}
                          className="w-12 h-12 rounded-xl object-cover border border-slate-200 bg-slate-100 shrink-0"
                          onError={(e) => {
                            e.currentTarget.src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="%2394a3b8" stroke-width="2"><rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>';
                          }}
                        />
                        <div className="min-w-0 space-y-0.5">
                          <div className="font-black text-slate-900 dark:text-white text-xs truncate">
                            {name.trim() || (isAr ? 'بدون اسم محدد' : 'No name entered')}
                          </div>
                          <div className="text-[10px] font-mono text-slate-500">
                            {barcode.trim() || '—'}
                          </div>
                          <div className="text-[11px] text-slate-700 dark:text-slate-300 font-bold flex flex-wrap gap-x-2">
                            <span>{isAr ? 'البيع:' : 'Sell:'} <b>{price > 0 ? `${price.toFixed(2)} ${currencySymbol}` : '—'}</b></span>
                            <span>{isAr ? 'الشراء:' : 'Cost:'} <b>{costPrice > 0 ? `${costPrice.toFixed(2)} ${currencySymbol}` : '—'}</b></span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Question & Actions */}
                  {!selectedMatchForAdd ? (
                    <div className="flex flex-col sm:flex-row items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          const oldP = similarMatches[0].product;
                          setSelectedMatchForAdd(oldP);
                          setAddStockQty('1');
                          setAddStockCostPrice(costPriceInput || (oldP.costPrice ? String(oldP.costPrice) : ''));
                          setAddStockSellPrice(priceInput || (oldP.price ? String(oldP.price) : ''));
                          playSound('click');
                        }}
                        className="w-full sm:flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                        <span>{isAr ? 'آه هي هادي زيد عليها' : 'Yes, Add to It'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmedNewProductDespiteSimilar(true);
                          setSelectedMatchForAdd(null);
                          playSound('click');
                        }}
                        className="w-full sm:w-auto py-2.5 px-4 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>{isAr ? 'لا، سلعة جديدة' : 'No, New Product'}</span>
                      </button>
                    </div>
                  ) : (
                    /* Inline Panel to specify quantity added, cost price, and sell price */
                    <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-black text-emerald-900 dark:text-emerald-200 text-xs">
                          {isAr ? `إضافة كمية إلى: "${selectedMatchForAdd.name}"` : `Add stock to: "${selectedMatchForAdd.name}"`}
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedMatchForAdd(null)}
                          className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-white"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                            {isAr
                              ? `شحال زدت (${selectedMatchForAdd.unitType === 'kg' ? 'بالكيلو' : selectedMatchForAdd.unitType === 'liter' ? 'باللتر' : selectedMatchForAdd.unitType === 'gram' ? 'بالغرام' : selectedMatchForAdd.unitType === 'box' ? 'بالكرتون' : 'بالحبة'})`
                              : `Qty to add (${selectedMatchForAdd.unitType})`} *
                          </label>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                const cur = Math.max(1, (parseFloat(addStockQty) || 1) - 1);
                                setAddStockQty(String(cur));
                              }}
                              className="w-8 h-8 rounded-lg bg-slate-200 dark:bg-slate-700 font-black text-slate-700 dark:text-slate-200 flex items-center justify-center"
                            >
                              -
                            </button>
                            <input
                              type="text"
                              value={addStockQty}
                              onChange={(e) => setAddStockQty(e.target.value)}
                              placeholder="1"
                              className="w-full text-center px-2 py-1.5 bg-white dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700 rounded-lg font-black text-xs text-slate-900 dark:text-white"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const cur = (parseFloat(addStockQty) || 0) + 1;
                                setAddStockQty(String(cur));
                              }}
                              className="w-8 h-8 rounded-lg bg-slate-200 dark:bg-slate-700 font-black text-slate-700 dark:text-slate-200 flex items-center justify-center"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                            {isAr ? 'ثمن الشراء الجديد' : 'New Cost Price'} ({currencySymbol})
                          </label>
                          <input
                            type="text"
                            value={addStockCostPrice}
                            onChange={(e) => setAddStockCostPrice(e.target.value)}
                            placeholder={selectedMatchForAdd.costPrice ? String(selectedMatchForAdd.costPrice) : '0.00'}
                            className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700 rounded-lg font-bold text-xs text-slate-900 dark:text-white"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                            {isAr ? 'ثمن البيع (إذا تبدل)' : 'New Sell Price (Optional)'} ({currencySymbol})
                          </label>
                          <input
                            type="text"
                            value={addStockSellPrice}
                            onChange={(e) => setAddStockSellPrice(e.target.value)}
                            placeholder={selectedMatchForAdd.price ? String(selectedMatchForAdd.price) : '0.00'}
                            className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700 rounded-lg font-bold text-xs text-slate-900 dark:text-white"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 dark:text-slate-400 bg-white/70 dark:bg-slate-900/60 p-2 rounded-lg">
                        <span>{isAr ? 'المخزون بعد الزيادة:' : 'Stock after addition:'}</span>
                        <span className="font-black text-emerald-700 dark:text-emerald-400">
                          {selectedMatchForAdd.stock} + {parseFloat(addStockQty) || 0} = {(selectedMatchForAdd.stock + (parseFloat(addStockQty) || 0)).toFixed(2)} {selectedMatchForAdd.unitType}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={isSubmittingAddStock}
                          onClick={() => handleConfirmAddStock(selectedMatchForAdd)}
                          className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer"
                        >
                          {isSubmittingAddStock ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                          <span>{isAr ? 'تأكيد الزيادة في المخزون وحفظ' : 'Confirm & Update Stock'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedMatchForAdd(null)}
                          className="py-2.5 px-3 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold"
                        >
                          {isAr ? 'إلغاء' : 'Cancel'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Section 1: Barcode & SKU (Placed First for Instant Scan / Lookup) */}
          <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border-2 border-emerald-200 dark:border-emerald-800/80 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <Barcode className="w-4 h-4 text-emerald-600" />
                <span>{isAr ? 'الكود بار (الباركود) ورمز SKU' : 'Barcode & SKU'}</span>
              </div>
              <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                {isAr ? 'اسكاني بالبلوتوث أو الكاميرا أو ولّد باركود تلقائي' : 'Scan via Bluetooth, Camera, or Generate'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1 gap-2 flex-wrap">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {isAr ? 'الكود بار (الباركود)' : t.barcode}
                  </label>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      disabled={isLookingUpBarcode}
                      onClick={() => void handleLookupBarcode()}
                      className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600 disabled:opacity-60 text-white text-[10px] font-bold flex items-center gap-1 transition-colors"
                      title={isAr ? 'جلب اسم المنتوج بالباركود من OpenFoodFacts' : 'Lookup product name from OpenFoodFacts'}
                    >
                      {isLookingUpBarcode ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Search className="w-3 h-3" />
                      )}
                      <span>{isAr ? 'قلب بالباركود' : 'Lookup'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowBarcodeScanner(true)}
                      className="px-2 py-0.5 rounded-lg bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white text-[10px] font-bold flex items-center gap-1 transition-colors"
                      title={isAr ? 'قراءة الباركود بالكاميرا' : 'Scan barcode with camera'}
                    >
                      <Camera className="w-3 h-3 text-emerald-400" />
                      <span>{isAr ? 'مسح بالكاميرا' : 'Camera Scan'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={generateBarcode}
                      className="px-2 py-0.5 rounded-lg bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold hover:bg-emerald-200 dark:hover:bg-emerald-900 flex items-center gap-1 transition-colors"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{isAr ? 'توليد تلقائي' : 'Generate'}</span>
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  data-barcode-allow-input="true"
                  value={barcode}
                  onChange={(e) => {
                    const val = e.target.value;
                    setBarcode(val);
                    if (!sku && val.trim().length >= 4) {
                      setSku('SKU-' + val.trim().slice(-4));
                    }
                    if (barcodeErrorAlert) setBarcodeErrorAlert(null);
                    if (barcodeLookupNote) setBarcodeLookupNote(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && barcode.trim().length >= 6) {
                      e.preventDefault();
                      void handleLookupBarcode(barcode.trim(), !name.trim());
                    }
                  }}
                  placeholder={isAr ? 'مثال: 6111035000430 (أو اسكاني دابا)' : 'e.g. 628100000000'}
                  className={`w-full px-3 py-2 bg-white dark:bg-slate-800 border rounded-xl font-mono text-sm font-bold text-slate-900 dark:text-white transition-colors ${
                    duplicateProduct
                      ? 'border-rose-500 ring-2 ring-rose-500/30'
                      : 'border-emerald-300 dark:border-emerald-700 focus:border-emerald-500 focus:outline-hidden'
                  }`}
                />
                {barcodeLookupNote && (
                  <div
                    className={`mt-2 px-3 py-2 rounded-xl border text-[11px] font-bold flex items-center justify-between gap-2 ${
                      barcodeLookupNote.type === 'found'
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300'
                        : barcodeLookupNote.type === 'searching'
                        ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                        : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {barcodeLookupNote.imageUrl ? (
                        <img
                          src={barcodeLookupNote.imageUrl}
                          alt={name || barcode}
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                          className="w-7 h-7 rounded-lg object-cover border border-emerald-300 shrink-0 bg-white"
                        />
                      ) : barcodeLookupNote.type === 'searching' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      ) : (
                        <Globe className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span className="truncate">{barcodeLookupNote.text}</span>
                    </div>
                    {barcodeLookupNote.imageUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          const targetUrl = barcodeLookupNote.imageUrl;
                          if (!targetUrl) return;
                          const localReady =
                            getMemoryCachedProductImage(undefined, targetUrl) || targetUrl;
                          setCustomCapturedImage(localReady);
                          setSelectedImage(localReady);
                          pendingImageFileRef.current = null;
                          if (!localReady.startsWith('data:image/')) {
                            void ensureProductImageCachedOffline({ src: targetUrl }).then(
                              (localDataUrl) => {
                                if (localDataUrl) {
                                  setCustomCapturedImage(localDataUrl);
                                  setSelectedImage(localDataUrl);
                                }
                              }
                            );
                          }
                        }}
                        className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black shrink-0"
                      >
                        {isAr ? 'استعمال الصورة' : 'Use Photo'}
                      </button>
                    )}
                  </div>
                )}

                {fetchedInternalFacts && (
                  <div className="mt-2.5 p-3 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="font-black text-purple-900 dark:text-purple-200 flex items-center gap-1.5">
                        <Info className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                        <span>{isAr ? 'معلومات داخلية من Open Food Facts (خاصة بك فقط، ما كتبانش في الموقع):' : 'Internal Product Facts (Offline/Internal only):'}</span>
                      </div>
                      <span className="text-[10px] font-bold text-purple-700 dark:text-purple-300 bg-purple-100 dark:bg-purple-900/60 px-2 py-0.5 rounded-full">
                        {isAr ? 'للمراجعة قبل الحفظ' : 'Review'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      {fetchedInternalFacts.nutriscore && (
                        <div className="flex items-center gap-1 bg-white dark:bg-slate-900 px-2 py-1 rounded-lg border border-purple-200 dark:border-purple-800 text-[11px] font-bold">
                          <span className="text-slate-500">Nutri-Score:</span>
                          <span className={`px-1.5 py-0.5 rounded font-black text-white ${
                            fetchedInternalFacts.nutriscore === 'A' ? 'bg-emerald-600' :
                            fetchedInternalFacts.nutriscore === 'B' ? 'bg-lime-600' :
                            fetchedInternalFacts.nutriscore === 'C' ? 'bg-amber-500' :
                            fetchedInternalFacts.nutriscore === 'D' ? 'bg-orange-500' : 'bg-rose-600'
                          }`}>
                            {fetchedInternalFacts.nutriscore}
                          </span>
                        </div>
                      )}

                      {fetchedInternalFacts.nova && (
                        <div className="flex items-center gap-1 bg-white dark:bg-slate-900 px-2 py-1 rounded-lg border border-purple-200 dark:border-purple-800 text-[11px] font-bold">
                          <span className="text-slate-500">NOVA:</span>
                          <span className="px-1.5 py-0.5 rounded font-black bg-purple-600 text-white">
                            Group {fetchedInternalFacts.nova}
                          </span>
                        </div>
                      )}
                    </div>

                    {fetchedInternalFacts.ingredients && (
                      <div className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed bg-white/70 dark:bg-slate-900/60 p-2 rounded-lg">
                        <span className="font-bold text-slate-900 dark:text-white">{isAr ? 'المكونات: ' : 'Ingredients: '}</span>
                        <span>{fetchedInternalFacts.ingredients}</span>
                      </div>
                    )}

                    {fetchedInternalFacts.allergens && (
                      <div className="text-[11px] text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 p-2 rounded-lg font-bold">
                        <span>{isAr ? 'مسببات الحساسية: ' : 'Allergens: '}</span>
                        <span>{fetchedInternalFacts.allergens}</span>
                      </div>
                    )}
                  </div>
                )}
                {duplicateProduct && (
                  <div className="mt-2.5 p-3 rounded-xl bg-amber-500/15 border-2 border-amber-500 text-amber-950 dark:text-amber-200 text-xs font-bold shadow-sm flex items-start gap-2.5">
                    <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-black text-amber-700 dark:text-amber-300">
                        هذا الباركود موجود بالفعل
                      </div>
                      <div className="text-[11px] font-semibold mt-0.5">
                        مسجل مسبقاً للمنتج: <span className="underline font-black text-slate-900 dark:text-white">"{duplicateProduct.name}"</span>
                      </div>
                      <div className="text-[10px] opacity-80 mt-0.5">
                        الثمن: {duplicateProduct.price.toFixed(2)} {currencySymbol} · المخزون: {duplicateProduct.stock} {duplicateProduct.unitType}
                      </div>
                      <div className="text-[10px] text-emerald-700 dark:text-emerald-300 font-bold mt-1">
                        عند الضغط على "حفظ" سيتم تحديث بيانات المنتج الموجود تلقائياً دون تكرار.
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t.sku} ({isAr ? 'يتملأ تلقائياً' : 'Auto'})
                </label>
                <input
                  type="text"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="SKU-COF-01"
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-sm text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-hidden"
                />
                <div className="mt-2">
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isAr ? 'رمز الميزان الإلكتروني (Scale PLU - اختياري)' : 'Scale PLU (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={scalePlu}
                    onChange={(e) => setScalePlu(e.target.value)}
                    placeholder="00105"
                    dir="ltr"
                    className="w-full px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-xs text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-hidden"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Name and Category */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-3">
            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Tag className="w-4 h-4 text-emerald-600" />
              <span>{isAr ? 'البيانات الأساسية للصنف' : 'Item Identification'}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? 'اسم الصنف (بالعربية)' : 'Item Name (Arabic)'} *
                </label>
                <input
                  id="product-name-input"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (barcodeErrorAlert) setBarcodeErrorAlert(null);
                  }}
                  placeholder={isAr ? 'مثال: فلات وايت مختص' : 'e.g. Specialty Flat White'}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500 font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? 'الاسم بالإنجليزية / الفرنسية' : 'Item Name (English / French)'}
                </label>
                <input
                  type="text"
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  placeholder="e.g. Flat White Coffee"
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500"
                />
              </div>
            </div>

            {/* Category Selector */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t.category} *
                </label>
                <button
                  type="button"
                  onClick={() => setShowNewCatInput(!showNewCatInput)}
                  className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold hover:underline flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  <span>{isAr ? '+ إنشاء فئة جديدة' : '+ Create Category'}</span>
                </button>
              </div>

              {showNewCatInput ? (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      placeholder={isAr ? 'اسم الفئة (عربي)...' : 'Category Name (AR)...'}
                      className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
                    />
                    <input
                      type="text"
                      value={newCatNameEn}
                      onChange={(e) => setNewCatNameEn(e.target.value)}
                      placeholder={isAr ? 'الاسم بالفرنسية / الإنجليزية...' : 'Category Name (FR / EN)...'}
                      className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
                    />
                  </div>

                  {/* Category Photo Upload (Gallery or Camera) */}
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <div className="relative w-12 h-12 rounded-xl overflow-hidden border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-800 flex items-center justify-center shrink-0">
                      {newCatImage ? (
                        <>
                          <ProductImageThumb
                            src={newCatImage}
                            alt={newCatName || (isAr ? 'صورة الصنف' : 'Category')}
                            className="w-full h-full object-cover"
                            fallbackIcon={<ImageIcon className="w-5 h-5 text-emerald-500" />}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setNewCatImage('');
                              setNewCatImageError(null);
                            }}
                            className="absolute top-0.5 end-0.5 p-0.5 rounded-full bg-rose-600 text-white hover:bg-rose-700"
                            title={isAr ? 'حذف صورة الصنف' : 'Remove photo'}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </>
                      ) : isProcessingNewCatImage ? (
                        <Loader2 className="w-5 h-5 text-emerald-600 animate-spin" />
                      ) : (
                        <ImageIcon className="w-5 h-5 text-emerald-500/70" />
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
                      <label className="cursor-pointer px-2.5 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-800 hover:bg-emerald-100/60 dark:hover:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold flex items-center gap-1 transition-colors">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{isAr ? 'صورة من الهاتف' : 'Gallery'}</span>
                        <input
                          type="file"
                          accept={SAFE_RASTER_IMAGE_ACCEPT}
                          onChange={handleNewCatImageChange}
                          disabled={isProcessingNewCatImage}
                          className="sr-only"
                        />
                      </label>

                      <label className="cursor-pointer px-2.5 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-800 hover:bg-emerald-100/60 dark:hover:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold flex items-center gap-1 transition-colors">
                        <Camera className="w-3.5 h-3.5" />
                        <span>{isAr ? 'تصوير' : 'Camera'}</span>
                        <input
                          type="file"
                          accept={SAFE_RASTER_IMAGE_ACCEPT}
                          capture="environment"
                          onChange={handleNewCatImageChange}
                          disabled={isProcessingNewCatImage}
                          className="sr-only"
                        />
                      </label>

                      <button
                        type="button"
                        onClick={() => {
                          setCategoryModalMode('create');
                          setShowCategoryEditModal(true);
                        }}
                        className="px-2 py-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1"
                      >
                        <Palette className="w-3 h-3" />
                        <span>{isAr ? 'خيارات أكثر (لون / إدارة)' : 'More options'}</span>
                      </button>
                    </div>
                  </div>

                  {newCatImageError && (
                    <p className="text-[11px] text-rose-600 dark:text-rose-400 font-medium">
                      {newCatImageError}
                    </p>
                  )}

                  <div className="flex gap-2 justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setShowNewCatInput(false);
                        setNewCatName('');
                        setNewCatNameEn('');
                        setNewCatImage('');
                        setNewCatImageError(null);
                      }}
                      className="px-3 py-1 text-slate-500 hover:text-slate-700 text-xs"
                    >
                      {isAr ? 'إلغاء' : 'Cancel'}
                    </button>
                    <button
                      type="button"
                      onClick={handleCreateCategory}
                      disabled={isProcessingNewCatImage || !newCatName.trim()}
                      className="px-3 py-1 bg-emerald-600 disabled:opacity-50 text-white rounded-lg text-xs font-bold"
                    >
                      {isAr ? 'إضافة الفئة' : 'Add Category'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-1.5 items-center">
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="flex-1 px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-semibold focus:border-emerald-500"
                  >
                    {categories
                      .filter((c) => c.id !== 'cat-all')
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {isAr ? c.name : c.nameEn}
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryModalMode('edit');
                      setShowCategoryEditModal(true);
                    }}
                    className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-emerald-600 hover:border-emerald-500 text-xs font-bold transition-colors flex items-center gap-1 shrink-0 shadow-2xs"
                    title={isAr ? 'تعديل هذا الصنف (الصورة والاسم واللون والحذف)' : 'Edit selected category'}
                  >
                    <Pencil className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="hidden sm:inline">{isAr ? 'تعديل الصنف' : 'Edit'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Section 2: Loyverse "Sold By" (طريقة البيع: بالحبة / بالوزن) & Unit */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-3">
            <div className="font-bold text-slate-900 dark:text-white flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Scale className="w-4 h-4 text-emerald-600" />
                <span>{isAr ? 'طريقة البيع ووحدة القياس (Sold by)' : 'Sold by & Unit'}</span>
              </div>
              <span className="text-[11px] text-slate-400 font-normal">
                {isAr ? 'الحبة والكيلو واللتر' : 'Each / By Weight'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setSoldBy('each');
                  setUnitType('piece');
                }}
                className={`py-2.5 px-3 rounded-xl border flex items-center justify-center gap-2 font-bold transition-all ${
                  soldBy === 'each'
                    ? 'border-emerald-600 bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 shadow-xs ring-2 ring-emerald-500/20'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                <Package className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'بالحبة / القطعة (Each)' : 'Each (Per item)'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSoldBy('weight');
                  setUnitType('kg');
                }}
                className={`py-2.5 px-3 rounded-xl border flex items-center justify-center gap-2 font-bold transition-all ${
                  soldBy === 'weight'
                    ? 'border-emerald-600 bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 shadow-xs ring-2 ring-emerald-500/20'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                <Scale className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'بالوزن / الحجم (Weight/Volume)' : 'Weight / Volume'}</span>
              </button>
            </div>

            {soldBy === 'each' && (
              <div className="space-y-2 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">
                    {isAr ? 'النوع:' : 'Type:'}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setUnitType('piece')}
                      className={`px-3 py-1 rounded-lg border text-xs font-bold ${
                        unitType === 'piece'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {isAr ? 'حبة / قطعة' : 'Piece'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setUnitType('box')}
                      className={`px-3 py-1 rounded-lg border text-xs font-bold ${
                        unitType === 'box'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {isAr ? 'كرتون / صندوق (قابل للفك)' : 'Box (Unpackable)'}
                    </button>
                  </div>
                </div>

                {unitType === 'box' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-xl bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-800">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {isAr ? 'سلعة التفصيل عند فك الكرتون (اختياري)' : 'Unpack Target Product'}
                      </label>
                      <RetailProductSearchSelect
                        products={products}
                        value={boxChildProductId}
                        onChange={setBoxChildProductId}
                        currencySymbol={currencySymbol}
                        isAr={isAr}
                        placeholder={
                          isAr
                            ? 'ابحث عن السلعة بالحبة بالاسم أو الباركود...'
                            : 'Search retail unit by name or barcode...'
                        }
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {isAr ? 'عدد الحبات داخل الكرتون' : 'Units per Box'}
                      </label>
                      <input
                        type="number"
                        min={1}
                        step={1}
                        value={unitsPerBox}
                        onChange={(e) => setUnitsPerBox(e.target.value)}
                        placeholder="24"
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* If sold by weight, allow picking Kg vs Gram vs Liter */}
            {soldBy === 'weight' && (
              <div className="flex flex-wrap items-center gap-2 pt-1 animate-in fade-in">
                <span className="text-slate-600 dark:text-slate-400 font-medium">
                  {isAr ? 'حدد الوحدة الدقيقة:' : 'Unit of measure:'}
                </span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setUnitType('kg')}
                    className={`px-3 py-1 rounded-lg border text-xs font-bold ${
                      unitType === 'kg'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {t.unit_kg} (kg)
                  </button>
                  <button
                    type="button"
                    onClick={() => setUnitType('gram')}
                    className={`px-3 py-1 rounded-lg border text-xs font-bold ${
                      unitType === 'gram'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {t.unit_gram} (g)
                  </button>
                  <button
                    type="button"
                    onClick={() => setUnitType('liter')}
                    className={`px-3 py-1 rounded-lg border text-xs font-bold ${
                      unitType === 'liter'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {t.unit_liter} (L)
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Section 3: Pricing, Cost & Live Margin ("ونسبة الارباح") */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-3">
            <div className="font-bold text-slate-900 dark:text-white flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-emerald-600" />
                <span>{isAr ? 'التسعير ونسبة الأرباح' : 'Pricing & Profit Margins'}</span>
              </div>
              <span className="text-emerald-600 font-extrabold tabular-nums">
                +{marginPercent}% {t.profit}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t.price} ({currencySymbol}) *{' '}
                  <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                    {unitType === 'gram'
                      ? isAr
                        ? '(ثمن الغرام الواحد)'
                        : '(per gram)'
                      : unitType === 'kg'
                      ? isAr
                        ? '(ثمن الكيلو الواحد)'
                        : '(per kg)'
                      : unitType === 'liter'
                      ? isAr
                        ? '(ثمن اللتر الواحد)'
                        : '(per liter)'
                      : ''}
                  </span>
                </label>
                <div className="relative">
                  <input
                    ref={priceInputRef}
                    type="text"
                    inputMode="decimal"
                    value={priceInput}
                    placeholder="0.00"
                    onChange={(e) => setPriceInput(sanitizeDecimalInput(e.target.value))}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono font-bold tabular-nums text-sm focus:border-emerald-500"
                  />
                  <span className="absolute end-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold">
                    {currencySymbol}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t.cost} ({currencySymbol}) ({isAr ? 'اختياري' : 'Optional'})
                </label>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={costPriceInput}
                    placeholder="0.00"
                    onChange={(e) => setCostPriceInput(sanitizeDecimalInput(e.target.value))}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono font-bold tabular-nums text-sm focus:border-emerald-500"
                  />
                  <span className="absolute end-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold">
                    {currencySymbol}
                  </span>
                </div>
              </div>
            </div>

            {/* Droit de Timbre (حساب تمبر الفاتورة وقسمته على العدد) */}
            <DroitDeTimbreCalculator
              currentCost={costPriceInput}
              onApplyRealCost={(realCost) => {
                setCostPriceInput(realCost.toFixed(2));
              }}
              currencySymbol={currencySymbol}
              isAr={isAr}
            />

            {/* Profit margin banner */}
            <div className="p-2.5 rounded-xl bg-emerald-100/70 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800/80 flex items-center justify-between">
              <span className="text-emerald-900 dark:text-emerald-200 font-medium">
                {isAr ? 'صافي الربح المتوقع لكل وحدة:' : 'Net Profit per unit:'}
              </span>
              <span className="font-black text-emerald-800 dark:text-emerald-300 tabular-nums">
                +{profit.toFixed(2)} {currencySymbol} ({marginPercent}%)
              </span>
            </div>

            <PriceAlertAdvisor
              costPrice={costPrice}
              sellPrice={price}
              currencySymbol={currencySymbol}
              isAr={isAr}
              onApplyChoice={(patch) => {
                if (typeof patch.price === 'number') setPriceInput(String(patch.price));
                if (typeof patch.costPrice === 'number') setCostPriceInput(String(patch.costPrice));
              }}
            />

            <ReversePricingCalculator
              isEnabled={reverseCalcEnabled}
              onToggle={setReverseCalcEnabled}
              initialPurchaseDh={costPrice}
              isAr={isAr}
              currencySymbol={currencySymbol}
              onAcceptPrice={(sellingPriceDh, purchasePriceDh) => {
                setPriceInput(sellingPriceDh.toFixed(2));
                if (purchasePriceDh > 0) {
                  setCostPriceInput(purchasePriceDh.toFixed(2));
                }
              }}
              onRequestManualEdit={() => {
                priceInputRef.current?.focus();
                priceInputRef.current?.select();
              }}
            />

            {/* Wholesale & Semi-Wholesale Quantity Tier Pricing */}
            <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70 space-y-2">
              <div className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300">
                {isAr ? 'تسعيرة الجملة ونصف الجملة التلقائية (اختياري)' : 'Wholesale & Semi-Wholesale Tiers (Optional)'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5">
                    {isAr ? 'كمية نصف الجملة' : 'Semi-WS Min Qty'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={semiWholesaleMinQty}
                    onChange={(e) => setSemiWholesaleMinQty(e.target.value)}
                    placeholder="5"
                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5">
                    {isAr ? `سعر نصف الجملة (${currencySymbol})` : 'Semi-WS Price'}
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={semiWholesalePrice}
                    onChange={(e) => setSemiWholesalePrice(sanitizeDecimalInput(e.target.value))}
                    placeholder="0.00"
                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5">
                    {isAr ? 'كمية الجملة' : 'Wholesale Min Qty'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={wholesaleMinQty}
                    onChange={(e) => setWholesaleMinQty(e.target.value)}
                    placeholder="12"
                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5">
                    {isAr ? `سعر الجملة (${currencySymbol})` : 'Wholesale Price'}
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={wholesalePrice}
                    onChange={(e) => setWholesalePrice(sanitizeDecimalInput(e.target.value))}
                    placeholder="0.00"
                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 4: Inventory Tracking (إدارة المخزون والتتبع) */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-emerald-600" />
                <span>{isAr ? 'إدارة المخزون والتتبع' : 'Inventory Tracking'}</span>
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <span className="text-[11px] text-slate-500">
                  {trackStock ? (isAr ? 'المخزون مفعل' : 'Tracking on') : (isAr ? 'مخزون لا نهائي' : 'Infinite')}
                </span>
                <input
                  type="checkbox"
                  checked={trackStock}
                  onChange={(e) => setTrackStock(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 rounded-sm"
                />
              </label>
            </div>

            {trackStock && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 animate-in fade-in">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {t.stock_available} ({isAr ? 'الكمية الحالية في المتجر' : 'Current Stock'})
                    </label>
                    <button
                      type="button"
                      onClick={() => setStockInput('0')}
                      className="px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-700 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-[10px] font-extrabold text-slate-700 dark:text-slate-200"
                    >
                      0
                    </button>
                  </div>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    placeholder="0"
                    value={stockInput}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setStockInput(e.target.value)}
                    onBlur={() => {
                      if (stockInput.trim() === '') setStockInput('0');
                    }}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono font-bold tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t.min_alert} ({isAr ? 'تنبيه نقص المخزون' : 'Low Stock Alert'})
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={lowStockThreshold}
                    onChange={(e) => setLowStockThreshold(parseFloat(e.target.value) || 5)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono font-bold tabular-nums"
                  />
                </div>
              </div>
            )}

            {/* Expiry Date / تاريخ انتهاء الصلاحية — Always visible regardless of stock tracking */}
            <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-600" />
                  <span>{isAr ? 'تاريخ انتهاء الصلاحية (اختياري)' : 'Expiration Date (Optional)'}</span>
                </label>
                <span className="text-[10px] text-slate-400">
                  {isAr ? 'ينبهك النظام قبل 30 يوماً من انتهائه' : 'Alerts 30 days before expiry'}
                </span>
              </div>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-white"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {[
                  { label: isAr ? '+ أسبوع' : '+ 1 Week', days: 7 },
                  { label: isAr ? '+ شهر' : '+ 1 Month', days: 30 },
                  { label: isAr ? '+ 3 أشهر' : '+ 3 Months', days: 90 },
                  { label: isAr ? '+ 6 أشهر' : '+ 6 Months', days: 180 },
                  { label: isAr ? '+ سنة' : '+ 1 Year', days: 365 },
                  { label: isAr ? '+ سنتين' : '+ 2 Years', days: 730 }
                ].map((p) => (
                  <button
                    key={p.days}
                    type="button"
                    onClick={() => {
                      const d = new Date();
                      d.setDate(d.getDate() + p.days);
                      setExpiryDate(d.toISOString().slice(0, 10));
                    }}
                    className="px-2 py-0.5 text-[10px] font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-emerald-500 hover:text-emerald-600 transition-colors"
                  >
                    {p.label}
                  </button>
                ))}
                {expiryDate && (
                  <button
                    type="button"
                    onClick={() => setExpiryDate('')}
                    className="px-2 py-0.5 text-[10px] font-bold text-rose-500 hover:underline"
                  >
                    {isAr ? 'مسح' : 'Clear'}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Section 5: 3 Product Photos (صور المنتج الثلاث) */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-emerald-600" />
                <span>{isAr ? 'صور المنتج (3 صور للعرض)' : 'Product Photos (3 Slots)'}</span>
              </div>
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                {[customCapturedImage, imageProduct, imageUsage, ...additionalImages].filter(Boolean).length} / {3 + additionalImages.length}
              </span>
            </div>

            <div className="space-y-2.5">
              <ProductImagePicker
                imageSrc={customCapturedImage || ''}
                productId={localDraftProductIdRef.current || undefined}
                barcode={barcode}
                productName={name}
                isAr={isAr}
                compact
                slotSuffix="slot_1"
                slotNumber={1}
                titleLabel={isAr ? '1 - التصويرة الرئيسية ديال العلبة' : '1 - Main Box / Packaging Photo'}
                subtitle={isAr ? 'تظهر كصورة رئيسية في المتجر والكتالوج' : 'Primary storefront & catalog image'}
                galleryInputId="kadi-add-product-gallery-upload"
                cameraInputId="kadi-add-product-phone-snap"
                onUploadingChange={(uploading) =>
                  setUploadingSlots((prev) => ({ ...prev, box: uploading }))
                }
                onImageChange={(nextImageUrl) => {
                  pendingImageFileRef.current = null;
                  setCustomCapturedImage(nextImageUrl);
                  setSelectedImage(nextImageUrl);
                  playSound('beep');
                }}
                onClearImage={() => {
                  setCustomCapturedImage(null);
                  setSelectedImage('');
                  pendingImageFileRef.current = null;
                }}
              />

              <ProductImagePicker
                imageSrc={imageProduct}
                productId={localDraftProductIdRef.current || undefined}
                barcode={barcode}
                productName={name}
                isAr={isAr}
                compact
                slotSuffix="slot_2"
                slotNumber={2}
                titleLabel={isAr ? '2 - تصويرة المنتج بوحدو' : '2 - Product Alone Photo'}
                subtitle={isAr ? 'المنتج خارج العلبة أو عن قرب (اختياري)' : 'Unboxed / standalone product view (optional)'}
                galleryInputId="kadi-add-product-gallery-upload-slot2"
                cameraInputId="kadi-add-product-phone-snap-slot2"
                onUploadingChange={(uploading) =>
                  setUploadingSlots((prev) => ({ ...prev, product: uploading }))
                }
                onImageChange={(nextImageUrl) => {
                  setImageProduct(nextImageUrl);
                  playSound('beep');
                }}
                onClearImage={() => {
                  setImageProduct('');
                }}
              />

              <ProductImagePicker
                imageSrc={imageUsage}
                productId={localDraftProductIdRef.current || undefined}
                barcode={barcode}
                productName={name}
                isAr={isAr}
                compact
                slotSuffix="slot_3"
                slotNumber={3}
                titleLabel={isAr ? '3 - تصويرة كيفاش كتلبس / كتستعمل' : '3 - How It Is Worn / Used Photo'}
                subtitle={isAr ? 'المنتج أثناء اللبس أو الاستعمال (اختياري)' : 'Lifestyle / usage view (optional)'}
                galleryInputId="kadi-add-product-gallery-upload-slot3"
                cameraInputId="kadi-add-product-phone-snap-slot3"
                onUploadingChange={(uploading) =>
                  setUploadingSlots((prev) => ({ ...prev, usage: uploading }))
                }
                onImageChange={(nextImageUrl) => {
                  setImageUsage(nextImageUrl);
                  playSound('beep');
                }}
                onClearImage={() => {
                  setImageUsage('');
                }}
              />

              {additionalImages.map((extraUrl, idx) => (
                <ProductImagePicker
                  key={`add-extra-photo-${idx}`}
                  imageSrc={extraUrl}
                  productId={localDraftProductIdRef.current || undefined}
                  barcode={barcode}
                  productName={name}
                  isAr={isAr}
                  compact
                  slotSuffix={`extra_${idx + 4}`}
                  slotNumber={idx + 4}
                  titleLabel={isAr ? `${idx + 4} - صورة إضافية` : `${idx + 4} - Extra Photo`}
                  subtitle={isAr ? 'تُسجل مباشرة في قاعدة البيانات مع المنتج' : 'Saved directly with the product'}
                  galleryInputId={`kadi-add-product-gallery-upload-extra-${idx}`}
                  cameraInputId={`kadi-add-product-phone-snap-extra-${idx}`}
                  onUploadingChange={(uploading) =>
                    setUploadingSlots((prev) => ({ ...prev, extra: uploading }))
                  }
                  onImageChange={(nextImageUrl) => {
                    setAdditionalImages((prev) =>
                      prev.map((item, i) => (i === idx ? nextImageUrl : item))
                    );
                    playSound('beep');
                  }}
                  onClearImage={() => {
                    setAdditionalImages((prev) => prev.filter((_, i) => i !== idx));
                  }}
                />
              ))}

              <button
                type="button"
                onClick={() => setAdditionalImages((prev) => [...prev, ''])}
                className="w-full py-2 px-3 rounded-xl border border-dashed border-emerald-400 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isAr ? 'إضافة صورة أخرى' : 'Add Another Photo'}</span>
              </button>
            </div>
          </div>


          {/* Section 7: Loyverse Variants Builder (المتغيرات مثل الأحجام: صغير / كبير) */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-emerald-600" />
                <span>{isAr ? 'المتغيرات والأحجام (Variants)' : 'Item Variants'}</span>
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <span className="text-[11px] text-slate-500">
                  {hasVariants ? (isAr ? 'مفعل' : 'Enabled') : (isAr ? 'صنف بدون أحجام' : 'Single Item')}
                </span>
                <input
                  type="checkbox"
                  checked={hasVariants}
                  onChange={(e) => setHasVariants(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 rounded-sm"
                />
              </label>
            </div>

            {hasVariants && (
              <div className="space-y-2 pt-1 animate-in fade-in">
                {variantsList.map((variant, index) => (
                  <div
                    key={index}
                    className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 grid grid-cols-12 gap-2 items-center"
                  >
                    <div className="col-span-4">
                      <input
                        type="text"
                        value={variant.name}
                        onChange={(e) => updateVariantRow(index, 'name', e.target.value)}
                        placeholder="اسم الحجم / المتغير"
                        className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-semibold"
                      />
                    </div>
                    <div className="col-span-3">
                      <div className="relative">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={variant.price}
                          onChange={(e) => updateVariantRow(index, 'price', sanitizeDecimalInput(e.target.value))}
                          placeholder="السعر"
                          className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-mono font-bold tabular-nums"
                        />
                      </div>
                    </div>
                    <div className="col-span-3">
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={variant.stock}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => {
                          const n = parseFloat(e.target.value);
                          updateVariantRow(index, 'stock', Number.isFinite(n) && n >= 0 ? n : 0);
                        }}
                        placeholder="0"
                        className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-mono tabular-nums"
                      />
                    </div>
                    <div className="col-span-2 text-end">
                      <button
                        type="button"
                        onClick={() => removeVariantRow(index)}
                        disabled={variantsList.length <= 1}
                        className="p-1 text-slate-400 hover:text-rose-600 disabled:opacity-30"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={addVariantRow}
                  className="px-3 py-1.5 rounded-xl border border-dashed border-emerald-500 text-emerald-600 dark:text-emerald-400 font-bold hover:bg-emerald-50 dark:hover:bg-emerald-950/40 flex items-center gap-1.5 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isAr ? 'إضافة حجم أو متغير آخر' : 'Add another variant'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Quick checkbox: Add to cart immediately */}
          {onAddedAndAddToCart && (
            <label className="flex items-center gap-2 cursor-pointer select-none px-1">
              <input
                type="checkbox"
                checked={addToCartNow}
                onChange={(e) => setAddToCartNow(e.target.checked)}
                className="w-4 h-4 text-emerald-600 rounded-sm focus:ring-emerald-500"
              />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {isAr ? 'إضافة الصنف فوراً إلى سلة المبيعات بعد الحفظ' : 'Add to cart immediately upon saving'}
              </span>
            </label>
          )}

          {/* Website Publish Toggle (Supabase `is_published`) */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Globe className={`w-4 h-4 ${publishToWebsite ? 'text-emerald-600' : 'text-slate-400'}`} />
              <div>
                <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                  {isAr ? 'النشر في الموقع الإلكتروني' : 'Publish to Website'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {publishToWebsite
                    ? isAr
                      ? 'سيظهر في الموقع مباشرة (is_published = true)'
                      : 'Visible on website (is_published = true)'
                    : isAr
                    ? 'محفوظ في Supabase ومخفي من الموقع (is_published = false)'
                    : 'Saved to Supabase, hidden from website (is_published = false)'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPublishToWebsite((prev) => !prev)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                publishToWebsite
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-500'
              }`}
            >
              {publishToWebsite
                ? isAr
                  ? 'نشر في الموقع (مفعّل)'
                  : 'Publish On'
                : isAr
                ? 'نشر في الموقع / مخفي'
                : 'Hidden (Click to Publish)'}
            </button>
          </div>

          {/* Action Buttons */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>

            <button
              type="submit"
              disabled={isSaving || isProcessingImage}
              className="px-6 py-2.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-xl shadow-md transition-all active:scale-95 flex items-center gap-2"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4 stroke-[3]" />}
              <span>
                {isSaving
                  ? isAr
                    ? 'جاري الحفظ...'
                    : 'Saving...'
                  : isAr
                  ? 'حفظ السلعة في النظام'
                  : 'Save Item'}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* Camera Barcode Scanner Modal */}
      {showBarcodeScanner && (
        <Suspense fallback={null}>
          <BarcodeScannerModal
            mode="field"
            title={isAr ? 'قراءة باركود السلعة بالكاميرا' : 'Scan Item Barcode'}
            onClose={() => setShowBarcodeScanner(false)}
            onScanned={(code) => {
              setBarcode(code);
              if (!sku) {
                setSku('SKU-' + code.slice(-4));
              }
              setBarcodeErrorAlert(null);
              if (code.trim().length >= 6) {
                void handleLookupBarcode(code, !name.trim());
              }
            }}
          />
        </Suspense>
      )}

      {/* Quick Create / Edit Category Modal */}
      <AddCategoryModal
        isOpen={showCategoryEditModal}
        onClose={() => setShowCategoryEditModal(false)}
        initialCategoryId={categoryModalMode === 'edit' ? categoryId : null}
        initialTab="create"
        onCategoryCreated={(created) => {
          if (created?.id) {
            setCategoryId(created.id);
            setShowNewCatInput(false);
            setNewCatName('');
            setNewCatNameEn('');
            setNewCatImage('');
            setNewCatImageError(null);
          }
        }}
      />
    </div>
  );
};
