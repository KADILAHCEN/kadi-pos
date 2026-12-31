import React, { Suspense, lazy, useState, useEffect, useRef } from 'react';
import { Product, ProductBatch, UnitType } from '../../types';
import { usePos } from '../../context/PosContext';
import { getT } from '../../utils/translations';
import {
  Pencil,
  X,
  Check,
  Tag,
  Barcode,
  Layers,
  Sparkles,
  Camera,
  Image as ImageIcon,
  Scale,
  DollarSign,
  Calendar,
  AlertTriangle,
  Search,
  Loader2,
  Globe,
  EyeOff,
  Plus,
  Trash2
} from 'lucide-react';
import { playSound } from '../../utils/audio';
import { ProductImagePicker } from './ProductImagePicker';

const BarcodeScannerModal = lazy(() =>
  import('./BarcodeScannerModal').then((m) => ({ default: m.BarcodeScannerModal }))
);
import { ShelfLabelPrintModal } from '../inventory/ShelfLabelPrintModal';
import { lookupProductByBarcode } from '../../utils/openFoodFacts';
import { bluetoothScanner } from '../../utils/bluetoothScanner';
import { PriceAlertAdvisor } from '../alerts/PriceAlertAdvisor';
import { DroitDeTimbreCalculator } from './DroitDeTimbreCalculator';
import { markPriceAlertFixed, parseMoroccanNumber, recordPriceAlert, sanitizeDecimalInput } from '../../utils/priceAlerts';
import {
  addBatchFefo,
  getEarliestExpiryFromBatches,
  sortBatchesFefo
} from '../../utils/fefoBatches';
import { RetailProductSearchSelect } from './RetailProductSearchSelect';
import { resolveProductImageUrl } from '../../utils/productImages';
import {
  ensureProductImageCachedOffline,
  getMemoryCachedProductImage,
  loadCachedProductImageFromIDB
} from '../../utils/storage';
import {
  compressImageDataUrl,
  MAX_PRODUCT_IMAGE_BYTES,
  MAX_PRODUCT_IMAGE_DIM
} from '../../utils/imageUtils';
import { validateProductWithBackend } from '../../utils/backendSecurityClient';
import { resolveCategoryNames } from '../../utils/categoryNames';
import { AddCategoryModal } from '../inventory/AddCategoryModal';

interface EditProductModalProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
}

export const EditProductModal: React.FC<EditProductModalProps> = ({
  product,
  isOpen,
  onClose
}) => {
  const { products, categories, updateProductAndSync, currencySymbol, language, settings, isOnline } = usePos();
  const [isSaving, setIsSaving] = useState(false);
  const t = getT(language);
  const isAr = language === 'ar';

  // Form Fields
  const [name, setName] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [priceInput, setPriceInput] = useState<string>('0');
  const [costPriceInput, setCostPriceInput] = useState<string>('0');
  const price = parseMoroccanNumber(priceInput);
  const costPrice = parseMoroccanNumber(costPriceInput);
  const [categoryId, setCategoryId] = useState('');
  const [showCategoryEditModal, setShowCategoryEditModal] = useState(false);
  const [unitType, setUnitType] = useState<UnitType>('piece');
  const [stockInput, setStockInput] = useState<string>('0');
  const [barcode, setBarcode] = useState('');
  const [sku, setSku] = useState('');
  const [expiryDate, setExpiryDate] = useState<string>('');
  const [batches, setBatches] = useState<ProductBatch[]>([]);
  const [newBatchQty, setNewBatchQty] = useState<string>('');
  const [newBatchExpiry, setNewBatchExpiry] = useState<string>('');
  const [newBatchLot, setNewBatchLot] = useState<string>('');
  const [image, setImage] = useState<string>('');
  const [imageProduct, setImageProduct] = useState<string>('');
  const [imageUsage, setImageUsage] = useState<string>('');
  const [additionalImages, setAdditionalImages] = useState<string[]>([]);
  const [scalePlu, setScalePlu] = useState('');
  const [boxChildProductId, setBoxChildProductId] = useState('');
  const [unitsPerBox, setUnitsPerBox] = useState('');
  const [semiWholesaleMinQty, setSemiWholesaleMinQty] = useState('');
  const [semiWholesalePrice, setSemiWholesalePrice] = useState('');
  const [wholesaleMinQty, setWholesaleMinQty] = useState('');
  const [wholesalePrice, setWholesalePrice] = useState('');
  const [isPublished, setIsPublished] = useState<boolean>(false);
  const [showLabelPrintModal, setShowLabelPrintModal] = useState(false);

  // Camera, Lookup & File Upload
  const [showBarcodeScanner, setShowBarcodeScanner] = useState(false);
  const [uploadingSlots, setUploadingSlots] = useState<{
    box: boolean;
    product: boolean;
    usage: boolean;
    extra?: boolean;
  }>({ box: false, product: false, usage: false });
  const isProcessingImage =
    uploadingSlots.box || uploadingSlots.product || uploadingSlots.usage || Boolean(uploadingSlots.extra);
  const [editFormError, setEditFormError] = useState<string | null>(null);
  const [isLookingUpBarcode, setIsLookingUpBarcode] = useState(false);
  const [barcodeLookupNote, setBarcodeLookupNote] = useState<{
    type: 'searching' | 'found' | 'not_found' | 'offline';
    text: string;
    imageUrl?: string;
  } | null>(null);
  const lastInitKeyRef = useRef<string | null>(null);
  const pendingImageFileRef = useRef<File | null>(null);
  const initialImageUrlRef = useRef<string>('');
  const hasUserChangedImageRef = useRef<boolean>(false);
  const hasUserChangedImg2Ref = useRef<boolean>(false);
  const hasUserChangedImg3Ref = useRef<boolean>(false);
  const hasUserChangedExtrasRef = useRef<boolean>(false);

  useEffect(() => {
    if (!isOpen || !product) {
      lastInitKeyRef.current = null;
      return;
    }
    if (lastInitKeyRef.current === product.id) return;
    lastInitKeyRef.current = product.id;

    setName(product.name || '');
    setNameEn(product.nameEn || '');
    setPriceInput(product.price !== undefined && product.price !== null ? String(product.price) : '');
    setCostPriceInput(product.costPrice !== undefined && product.costPrice !== null ? String(product.costPrice) : '');
    setCategoryId(product.categoryId || categories[0]?.id || 'cat-all');
    setUnitType(product.unitType || 'piece');
    setStockInput(String(product.stock ?? 0));
    setBarcode(product.barcode || '');
    setSku(product.sku || '');
    const sortedExistingBatches = product.batches ? sortBatchesFefo(product.batches) : [];
    setBatches(sortedExistingBatches);
    setExpiryDate(
      getEarliestExpiryFromBatches(sortedExistingBatches) ||
        product.expiryDate ||
        product.expiry_date ||
        ''
    );
    setNewBatchQty('');
    setNewBatchExpiry('');
    setNewBatchLot('');
    const originalImgUrl = (
      product.image_url ||
      product.imageUrl ||
      resolveProductImageUrl(product.image) ||
      ''
    ).trim();
    initialImageUrlRef.current = originalImgUrl;
    hasUserChangedImageRef.current = false;
    hasUserChangedImg2Ref.current = false;
    hasUserChangedImg3Ref.current = false;
    hasUserChangedExtrasRef.current = false;
    const immediateImg = getMemoryCachedProductImage(product.id, originalImgUrl) || originalImgUrl;
    setImage(immediateImg);
    setImageProduct(resolveProductImageUrl(product.imageProduct || product.image_2) || '');
    setImageUsage(resolveProductImageUrl(product.imageUsage || product.image_3) || '');
    setAdditionalImages(
      Array.isArray(product.additionalImages)
        ? product.additionalImages.map((u) => resolveProductImageUrl(u)).filter(Boolean)
        : []
    );
    setScalePlu(product.scalePlu || '');
    setBoxChildProductId(product.boxChildProductId || '');
    setUnitsPerBox(product.unitsPerBox ? String(product.unitsPerBox) : '');
    setSemiWholesaleMinQty(product.semiWholesaleMinQty ? String(product.semiWholesaleMinQty) : '');
    setSemiWholesalePrice(product.semiWholesalePrice ? String(product.semiWholesalePrice) : '');
    setWholesaleMinQty(product.wholesaleMinQty ? String(product.wholesaleMinQty) : '');
    setWholesalePrice(product.wholesalePrice ? String(product.wholesalePrice) : '');
    setIsPublished(Boolean(product.is_published ?? product.published ?? false));
    setUploadingSlots({ box: false, product: false, usage: false });
    pendingImageFileRef.current = null;
    setIsLookingUpBarcode(false);
    setBarcodeLookupNote(null);

    let active = true;
    void loadCachedProductImageFromIDB(product.id, originalImgUrl).then((idbImg) => {
      if (!active || !idbImg || hasUserChangedImageRef.current) return;
      setImage((curr) => {
        if (!curr || /^https?:\/\//i.test(curr)) {
          return idbImg;
        }
        return curr;
      });
    });
    return () => {
      active = false;
    };
  }, [isOpen, product, categories]);

  const handleLookupBarcode = async (targetCode?: string, forceFillName = false) => {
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
      if (forceFillName || !name.trim()) setName(res.name);
      if (forceFillName || !nameEn.trim()) setNameEn(res.nameEn || res.name);
      const srcTag = res.fromCache
        ? isAr
          ? 'من الذاكرة أوفلاين'
          : 'Offline Cache'
        : res.sourceLabel || 'OpenFacts';
      const cachedImg = res.imageUrl
        ? getMemoryCachedProductImage(product?.id, res.imageUrl) || res.imageUrl
        : undefined;
      setBarcodeLookupNote({
        type: 'found',
        text: isAr ? `لقيتو (${srcTag}): ${res.name}` : `Found (${srcTag}): ${res.name}`,
        imageUrl: cachedImg
      });
      if (res.imageUrl && !res.imageUrl.startsWith('data:image/')) {
        void ensureProductImageCachedOffline({ productId: product?.id, src: res.imageUrl }).then(
          (localDataUrl) => {
            if (localDataUrl) {
              setBarcodeLookupNote((prev) =>
                prev && prev.imageUrl === res.imageUrl ? { ...prev, imageUrl: localDataUrl } : prev
              );
            }
          }
        );
      }
      if (settings.enableSoundEffects) playSound('beep');
      return;
    }

    if (res.offline) {
      setBarcodeLookupNote({
        type: 'offline',
        text: isAr ? 'ما كاينش أنترنت — كتب البيانات يدوي' : 'Offline — enter details manually'
      });
      return;
    }

    setBarcodeLookupNote({
      type: 'not_found',
      text: isAr ? 'ما لقيتوش، احتفظ بالاسم الحالي' : 'Not found — keep current name'
    });
  };

  useEffect(() => {
    if (!isOpen || !product || showBarcodeScanner) {
      bluetoothScanner.popScope('edit_product_modal');
      return;
    }
    bluetoothScanner.pushScope('edit_product_modal');
    const unsubscribe = bluetoothScanner.onScan((payload) => {
      if (bluetoothScanner.getActiveScope() !== 'edit_product_modal') return;
      const clean = payload.barcode.trim();
      if (!clean) return;
      setBarcode(clean);
      setSku((prev) => prev || `SKU-${clean.slice(-4)}`);
      if (settings.bluetoothSoundFeedback !== false) playSound('beep');
      if (clean.length >= 6) {
        void handleLookupBarcode(clean, !name.trim());
      }
    });
    return () => {
      unsubscribe();
      bluetoothScanner.popScope('edit_product_modal');
    };
  }, [isOpen, product, showBarcodeScanner, settings.bluetoothSoundFeedback, name]);

  if (!isOpen || !product) return null;

  const duplicateOtherProduct = barcode.trim()
    ? products.find(
        (p) =>
          p.id !== product.id &&
          p.barcode &&
          p.barcode.trim().toLowerCase() === barcode.trim().toLowerCase()
      )
    : undefined;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setEditFormError(null);
    if (!name.trim()) return;

    const parsedStock = parseFloat(stockInput.replace(',', '.'));
    const safeStock = Number.isFinite(parsedStock) && parsedStock >= 0 ? parsedStock : 0;

    const nextPrice = Math.max(0, parseMoroccanNumber(priceInput));
    const nextCost = Math.max(0, parseMoroccanNumber(costPriceInput));

    if (nextCost > 0 && nextPrice + 0.0001 < nextCost) {
      setEditFormError(
        isAr
          ? 'ثمن البيع أقل من ثمن الشراء. المرجو تعديله قبل الحفظ.'
          : 'Sell price cannot be lower than cost price.'
      );
      playSound('error');
      return;
    }

    const parsedUnitsPerBox = parseInt(unitsPerBox, 10);
    const parsedSemiQty = parseFloat(semiWholesaleMinQty.replace(',', '.'));
    const parsedSemiPrice = parseMoroccanNumber(semiWholesalePrice);
    const parsedWsQty = parseFloat(wholesaleMinQty.replace(',', '.'));
    const parsedWsPrice = parseMoroccanNumber(wholesalePrice);

    const sortedBatches = batches.length > 0 ? sortBatchesFefo(batches) : [];
    const resolvedExpiry = (expiryDate || '').trim();

    const ensureCompactImg = async (raw?: string): Promise<string> => {
      const clean = raw ? resolveProductImageUrl(raw) : '';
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

    const imageChanged = hasUserChangedImageRef.current;
    const keptOldImage = initialImageUrlRef.current;
    const nextImageVal = imageChanged
      ? await ensureCompactImg(image)
      : keptOldImage || (image ? resolveProductImageUrl(image) : '');

    const nextImg2Val = hasUserChangedImg2Ref.current
      ? await ensureCompactImg(imageProduct)
      : imageProduct
      ? resolveProductImageUrl(imageProduct)
      : '';
    const nextImg3Val = hasUserChangedImg3Ref.current
      ? await ensureCompactImg(imageUsage)
      : imageUsage
      ? resolveProductImageUrl(imageUsage)
      : '';
    const nextAdditionalImages = hasUserChangedExtrasRef.current
      ? (await Promise.all(additionalImages.map((u) => ensureCompactImg(u)))).filter(Boolean)
      : additionalImages.map((u) => resolveProductImageUrl(u)).filter(Boolean);

    const targetCategoryId =
      categoryId && categoryId !== 'cat-all'
        ? categoryId
        : categories.find((c) => c.id !== 'cat-all')?.id || 'cat-oils-grains';
    const selectedCategoryObj = categories.find((c) => c.id === targetCategoryId);
    const resolvedCategory = resolveCategoryNames({
      categoryId: targetCategoryId,
      categories,
      explicitName: selectedCategoryObj?.name,
      explicitNameEn: selectedCategoryObj?.nameEn
    });

    const updatedPayload: Partial<Product> = {
      name: name.trim(),
      nameEn: nameEn.trim() || name.trim(),
      price: nextPrice,
      costPrice: nextCost,
      categoryId: resolvedCategory.categoryId,
      categoryName: resolvedCategory.categoryName,
      categoryNameFr: resolvedCategory.categoryNameFr,
      categoryNameEn: resolvedCategory.categoryNameEn,
      unitType,
      stock: safeStock,
      barcode: barcode.trim(),
      sku: sku.trim() || (barcode.trim() ? `SKU-${barcode.trim().slice(-4)}` : `SKU-${product.id.slice(-4)}`),
      ...(imageChanged
        ? {
            image: nextImageVal,
            ...(nextImageVal && /^https?:\/\//i.test(nextImageVal)
              ? { imageUrl: nextImageVal, image_url: nextImageVal }
              : !nextImageVal
              ? { imageUrl: '', image_url: '' }
              : {})
          }
        : {}),
      ...(hasUserChangedImg2Ref.current
        ? { imageProduct: nextImg2Val, image_2: nextImg2Val }
        : {}),
      ...(hasUserChangedImg3Ref.current
        ? { imageUsage: nextImg3Val, image_3: nextImg3Val }
        : {}),
      ...(hasUserChangedExtrasRef.current
        ? { additionalImages: nextAdditionalImages }
        : {}),
      batches: sortedBatches,
      expiryDate: resolvedExpiry,
      expiry_date: resolvedExpiry,
      scalePlu: scalePlu.trim() || '',
      boxChildProductId: unitType === 'box' && boxChildProductId ? boxChildProductId : '',
      unitsPerBox:
        unitType === 'box' && Number.isFinite(parsedUnitsPerBox) && parsedUnitsPerBox > 0
          ? parsedUnitsPerBox
          : 0,
      semiWholesaleMinQty: Number.isFinite(parsedSemiQty) && parsedSemiQty > 0 ? parsedSemiQty : 0,
      semiWholesalePrice: Number.isFinite(parsedSemiPrice) && parsedSemiPrice > 0 ? parsedSemiPrice : 0,
      wholesaleMinQty: Number.isFinite(parsedWsQty) && parsedWsQty > 0 ? parsedWsQty : 0,
      wholesalePrice: Number.isFinite(parsedWsPrice) && parsedWsPrice > 0 ? parsedWsPrice : 0,
      published: isPublished,
      is_published: isPublished
    };

    setIsSaving(true);
    try {
      const targetProductId = duplicateOtherProduct ? duplicateOtherProduct.id : product.id;

      const serverValidation = await validateProductWithBackend(updatedPayload);
      if (!serverValidation.ok) {
        console.error('Product edit validation error:', serverValidation.error);
        setEditFormError(serverValidation.error || 'بيانات المنتج غير صالحة');
        playSound('error');
        return;
      }

      const res = await updateProductAndSync(targetProductId, updatedPayload, {
        imageChanged,
        previousImageUrl: keptOldImage,
        pendingFile: pendingImageFileRef.current
      });
      if (!res.success || (!res.cloudSynced && !res.queuedOffline)) {
        console.error('Product edit save error:', res);
        setEditFormError(res.error || 'تعذر الحفظ في Supabase');
        playSound('error');
        return;
      }

      pendingImageFileRef.current = null;
      hasUserChangedImageRef.current = false;
      hasUserChangedImg2Ref.current = false;
      hasUserChangedImg3Ref.current = false;

      if (nextCost > 0 && nextPrice <= nextCost) {
        recordPriceAlert({
          productId: targetProductId,
          productName: name.trim(),
          costPrice: nextCost,
          sellPrice: nextPrice,
          type: nextPrice < nextCost ? 'loss' : 'zero_profit'
        });
      } else if (nextPrice > nextCost) {
        markPriceAlertFixed(targetProductId);
      }

      if (res.cloudSynced) {
        playSound('success');
      } else {
        playSound('beep');
      }
      onClose();
    } catch (err: unknown) {
      const fbErr = err as { message?: string; code?: string } | undefined;
      console.error('Unexpected product edit error:', fbErr?.message, fbErr?.code, err);
      const errText = fbErr?.code
        ? `${fbErr.message || String(err)} (${fbErr.code})`
        : fbErr?.message || String(err);
      setEditFormError(errText);
      playSound('error');
    } finally {
      setIsSaving(false);
    }
  };

  const profit = price - costPrice;
  const marginPercent = price > 0 ? ((profit / price) * 100).toFixed(1) : '0';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75">
      <div className="relative w-full max-w-2xl max-h-[92vh] bg-white dark:bg-slate-900 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden text-slate-900 dark:text-white">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-emerald-50/40 dark:bg-emerald-950/20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-600/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shadow-2xs">
              <Pencil className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <h3 className="font-black text-base text-slate-900 dark:text-white">
                {isAr ? 'تعديل بيانات المنتج والمميزة والصورة' : 'Edit Product, Pricing & Photo'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isAr ? 'تحديث الاسم، ثمن البيع، الفئة، الوحدة والصورة' : 'Update name, price, category, unit and photo'}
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

        {/* Form Body */}
        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 text-xs">
          {editFormError && (
            <div
              role="alert"
              className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500 text-rose-700 dark:text-rose-300 font-bold flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{editFormError}</span>
            </div>
          )}
          {/* Section 1: Barcode & SKU (Top for Instant Scan / Lookup) */}
          <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border-2 border-emerald-200 dark:border-emerald-800/80 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <Barcode className="w-4 h-4 text-emerald-600" />
                <span>{isAr ? 'الكود بار (الباركود) ورمز SKU' : 'Barcode & SKU'}</span>
              </div>
              <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                {isAr ? 'اسكاني بالبلوتوث أو الكاميرا لتحديث الباركود' : 'Scan via Bluetooth or Camera'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1 gap-1.5 flex-wrap">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {isAr ? 'الكود بار (الباركود)' : t.barcode}
                  </label>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      disabled={isLookingUpBarcode}
                      onClick={() => void handleLookupBarcode(barcode, true)}
                      className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600 disabled:opacity-60 text-white text-[10px] font-bold flex items-center gap-1 transition-colors"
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
                      onClick={() => {
                        const code = '628' + Math.floor(100000000 + Math.random() * 900000000).toString();
                        setBarcode(code);
                        if (!sku) setSku('SKU-' + code.slice(-4));
                        setBarcodeLookupNote(null);
                      }}
                      className="px-2 py-0.5 rounded-lg bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold hover:bg-emerald-200 flex items-center gap-1 transition-colors"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{isAr ? 'توليد' : 'Generate'}</span>
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  data-barcode-allow-input="true"
                  value={barcode}
                  onChange={(e) => {
                    setBarcode(e.target.value);
                    if (barcodeLookupNote) setBarcodeLookupNote(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && barcode.trim().length >= 6) {
                      e.preventDefault();
                      void handleLookupBarcode(barcode.trim(), false);
                    }
                  }}
                  placeholder={isAr ? 'اسكاني أو كتب الباركود...' : 'Scan or enter barcode...'}
                  className={`w-full px-3 py-2 bg-white dark:bg-slate-800 border rounded-xl font-mono text-sm font-bold text-slate-900 dark:text-white ${
                    duplicateOtherProduct
                      ? 'border-rose-500 ring-2 ring-rose-500/30'
                      : 'border-emerald-300 dark:border-emerald-700'
                  }`}
                />
                {barcodeLookupNote && (
                  <div className="mt-2 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-bold flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Globe className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <span className="truncate">{barcodeLookupNote.text}</span>
                    </div>
                    {barcodeLookupNote.imageUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          const targetUrl = barcodeLookupNote.imageUrl;
                          if (!targetUrl) return;
                          const localReady =
                            getMemoryCachedProductImage(product.id, targetUrl) || targetUrl;
                          hasUserChangedImageRef.current = true;
                          setImage(localReady);
                          pendingImageFileRef.current = null;
                          if (!localReady.startsWith('data:image/')) {
                            void ensureProductImageCachedOffline({
                              productId: product.id,
                              src: targetUrl
                            }).then((localDataUrl) => {
                              if (localDataUrl) {
                                setImage(localDataUrl);
                              }
                            });
                          }
                        }}
                        className="px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-[10px] font-black shrink-0"
                      >
                        {isAr ? 'اعتماد الصورة' : 'Use Photo'}
                      </button>
                    )}
                  </div>
                )}
                {duplicateOtherProduct && (
                  <p className="mt-1.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                    {isAr
                      ? `هذا الباركود موجود بالفعل للمنتج "${duplicateOtherProduct.name}" — الحفظ سيحدث بياناته.`
                      : `Barcode already exists for "${duplicateOtherProduct.name}" — saving will update it.`}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t.sku}
                </label>
                <input
                  type="text"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-slate-900 dark:text-white"
                />
                <div className="mt-2">
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isAr ? 'رمز الميزان الإلكتروني (Scale PLU)' : 'Scale PLU'}
                  </label>
                  <input
                    type="text"
                    value={scalePlu}
                    onChange={(e) => setScalePlu(e.target.value)}
                    placeholder="00105"
                    dir="ltr"
                    className="w-full px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Names (الاسم) */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-3">
            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Tag className="w-4 h-4 text-emerald-600" />
              <span>{isAr ? 'اسم المنتج' : 'Product Name'}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? 'اسم المنتج بالعربية *' : 'Name (Arabic) *'}
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-medium text-sm focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? 'الاسم بالفرنسية / الإنجليزية' : 'Name (French / English)'}
                </label>
                <input
                  type="text"
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-sm focus:border-emerald-500"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Pricing (الثمن والتكلفة) */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-3">
            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <DollarSign className="w-4 h-4 text-emerald-600" />
              <span>{isAr ? 'الثمن والأسعار' : 'Pricing & Margin'}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {isAr ? 'ثمن البيع بالدرهم *' : 'Selling Price *'}
                  </label>
                  <span className="text-[11px] font-extrabold font-mono text-amber-800 dark:text-amber-300">
                    {isAr ? 'الشراء:' : "Prix d'achat:"} {costPrice.toFixed(2)} {currencySymbol}
                  </span>
                </div>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={priceInput}
                    placeholder="0.00"
                    onChange={(e) => setPriceInput(sanitizeDecimalInput(e.target.value))}
                    className={`w-full px-3 py-2 bg-white dark:bg-slate-800 border rounded-xl font-mono font-bold text-sm focus:border-emerald-500 ${
                      costPrice > 0 && price + 0.0001 < costPrice
                        ? 'border-rose-600 ring-2 ring-rose-500/30 text-rose-700 dark:text-rose-300'
                        : 'border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white'
                    }`}
                  />
                  <span className="absolute end-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold">
                    {currencySymbol}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? 'ثمن الشراء / التكلفة' : 'Cost Price'}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={costPriceInput}
                    placeholder="0.00"
                    onChange={(e) => setCostPriceInput(sanitizeDecimalInput(e.target.value))}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono font-bold text-sm focus:border-emerald-500"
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

            {costPrice > 0 && price + 0.0001 < costPrice && (
              <div
                role="alert"
                className="p-2.5 rounded-xl bg-rose-600 text-white text-xs font-black"
              >
                IMPOSSIBLE, PRIX INFÉRIEUR AU PRIX D'ACHAT - VENTE À PERTE INTERDITE
              </div>
            )}

            <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 flex items-center justify-between text-xs">
              <span className="text-emerald-900 dark:text-emerald-300 font-medium">
                {isAr ? 'هامش الربح لكل وحدة:' : 'Profit per unit:'}
              </span>
              <span className="font-extrabold text-emerald-800 dark:text-emerald-300 tabular-nums">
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

            {/* Wholesale & Semi-Wholesale Quantity Tiers */}
            <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70 space-y-2">
              <div className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300">
                {isAr ? 'تسعيرة الجملة ونصف الجملة التلقائية (اختياري)' : 'Wholesale & Semi-Wholesale Tiers'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5">
                    {isAr ? 'كمية نصف الجملة' : 'Semi-WS Qty'}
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
                    {isAr ? 'كمية الجملة' : 'Wholesale Qty'}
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

          {/* Section 3: Feature / Unit & Category (المميزة والفئة) */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-3">
            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Scale className="w-4 h-4 text-emerald-600" />
              <span>{isAr ? 'المميزة / الوحدة والفئة' : 'Feature / Unit & Category'}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? 'المميزة / وحدة القياس *' : 'Unit Type *'}
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { id: 'piece' as UnitType, label: isAr ? 'حبة / قطعة' : 'Piece' },
                    { id: 'kg' as UnitType, label: isAr ? 'كيلوغرام (وزن)' : 'Kg' },
                    { id: 'gram' as UnitType, label: isAr ? 'غرام (غ)' : 'Gram (g)' },
                    { id: 'liter' as UnitType, label: isAr ? 'لتر (سائل)' : 'Liter' },
                    { id: 'box' as UnitType, label: isAr ? 'كرتون / صندوق' : 'Box' }
                  ].map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => setUnitType(u.id)}
                      className={`py-2 px-2.5 rounded-xl border text-xs font-bold transition-all ${
                        unitType === u.id
                          ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-emerald-400'
                      }`}
                    >
                      {u.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? 'الفئة / الصنف *' : 'Category *'}
                </label>
                <div className="flex gap-1.5 items-center">
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="flex-1 px-3 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-semibold"
                  >
                    {categories
                      .filter((c) => c.id !== 'cat-all')
                      .map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {isAr ? cat.name : cat.nameEn}
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setShowCategoryEditModal(true)}
                    className="px-2.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-emerald-600 hover:border-emerald-500 text-xs font-bold transition-colors flex items-center gap-1 shrink-0 shadow-2xs"
                    title={isAr ? 'تعديل هذا الصنف (الصورة والاسم واللون والحذف)' : 'Edit selected category'}
                  >
                    <Pencil className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="hidden sm:inline">{isAr ? 'تعديل الصنف' : 'Edit'}</span>
                  </button>
                </div>

                <div className="mt-3">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {isAr ? 'الكمية في المخزون' : 'Current Stock'}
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
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono font-bold"
                  />
                </div>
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
                    excludeProductId={product.id}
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

          {/* Section: Expiry Date (تاريخ انتهاء الصلاحية) */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>{isAr ? 'تاريخ انتهاء الصلاحية (Date d’expiration)' : 'Expiration Date'}</span>
              </div>
              <span className="text-[10px] text-slate-400">
                {isAr ? 'تنبيه ذكي عند اقتراب الانتهاء' : 'Smart alerts before expiry'}
              </span>
            </div>

            <div className="space-y-2">
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-white focus:border-amber-500"
              />

              {/* Quick Preset Buttons */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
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
                    className="px-2.5 py-1 text-[11px] font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-amber-500 hover:text-amber-600 transition-colors shadow-2xs"
                  >
                    {p.label}
                  </button>
                ))}
                {expiryDate && (
                  <button
                    type="button"
                    onClick={() => setExpiryDate('')}
                    className="px-2.5 py-1 text-[11px] font-bold rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                  >
                    {isAr ? 'مسح التاريخ' : 'Clear Date'}
                  </button>
                )}
              </div>

              {/* Manual FEFO Batches Management */}
              <div className="pt-3 mt-2 border-t border-slate-200/80 dark:border-slate-700/70 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold text-slate-800 dark:text-slate-200">
                    {isAr ? 'تتبع الدفعات حسب الصلاحية (FEFO)' : 'Expiry Batches (FEFO)'}
                  </span>
                  <span className="text-[10px] font-mono text-slate-500">
                    {batches.length} {isAr ? 'دفعة' : 'batches'}
                  </span>
                </div>

                {batches.length > 0 && (
                  <div className="space-y-1.5 max-h-36 overflow-y-auto pe-1">
                    {batches.map((b, idx) => (
                      <div
                        key={b.id}
                        className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border text-[11px] ${
                          idx === 0
                            ? 'bg-amber-50/90 dark:bg-amber-950/35 border-amber-200 dark:border-amber-800/70'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-2 font-mono">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {b.expiryDate}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold">
                            ×{b.quantity}
                          </span>
                          {b.lotNumber && (
                            <span className="text-[10px] text-slate-500">Lot: {b.lotNumber}</span>
                          )}
                          {idx === 0 && (
                            <span className="font-sans text-[10px] font-bold text-amber-700 dark:text-amber-300">
                              {isAr ? 'تُصرف أولاً' : 'Next out'}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const remaining = batches.filter((item) => item.id !== b.id);
                            setBatches(remaining);
                            const nextEarliest = getEarliestExpiryFromBatches(remaining);
                            setExpiryDate(nextEarliest || '');
                          }}
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          title={isAr ? 'حذف الدفعة' : 'Remove batch'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-12 gap-1.5 items-center">
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={newBatchQty}
                    onChange={(e) => setNewBatchQty(e.target.value)}
                    placeholder={isAr ? 'الكمية' : 'Qty'}
                    className="col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                  />
                  <input
                    type="date"
                    value={newBatchExpiry}
                    onChange={(e) => setNewBatchExpiry(e.target.value)}
                    className="col-span-5 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-mono"
                  />
                  <input
                    type="text"
                    value={newBatchLot}
                    onChange={(e) => setNewBatchLot(e.target.value)}
                    placeholder={isAr ? 'رقم الدفعة' : 'Lot #'}
                    className="col-span-2 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const q = Number(newBatchQty);
                      if (!Number.isFinite(q) || q <= 0 || !newBatchExpiry) return;
                      const { nextBatches, nextExpiryDate } = addBatchFefo(batches, {
                        quantity: q,
                        expiryDate: newBatchExpiry,
                        lotNumber: newBatchLot.trim() || undefined,
                        costPrice
                      });
                      setBatches(nextBatches);
                      if (nextExpiryDate) setExpiryDate(nextExpiryDate);
                      setNewBatchQty('');
                      setNewBatchExpiry('');
                      setNewBatchLot('');
                    }}
                    className="col-span-2 py-1.5 px-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isAr ? 'دفعة' : 'Add'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Section 4: 3 Product Photos (صور المنتج الثلاث) */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-emerald-600" />
                <span>{isAr ? 'صور المنتج (3 صور للعرض)' : 'Product Photos (3 Slots)'}</span>
              </div>
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                {[image, imageProduct, imageUsage, ...additionalImages].filter(Boolean).length} / {3 + additionalImages.length}
              </span>
            </div>

            <div className="space-y-2.5">
              <ProductImagePicker
                imageSrc={image}
                productId={product.id}
                barcode={barcode}
                productName={name}
                isAr={isAr}
                compact
                slotSuffix="slot_1"
                slotNumber={1}
                titleLabel={isAr ? '1 - التصويرة الرئيسية ديال العلبة' : '1 - Main Box / Packaging Photo'}
                subtitle={isAr ? 'تظهر كصورة رئيسية في المتجر والكتالوج' : 'Primary storefront & catalog image'}
                galleryInputId="kadi-edit-product-gallery-upload"
                cameraInputId="kadi-edit-product-phone-snap"
                onUploadingChange={(uploading) =>
                  setUploadingSlots((prev) => ({ ...prev, box: uploading }))
                }
                onImageChange={(nextImageUrl) => {
                  pendingImageFileRef.current = null;
                  hasUserChangedImageRef.current = true;
                  setImage(nextImageUrl);
                  playSound('beep');
                }}
                onClearImage={() => {
                  hasUserChangedImageRef.current = true;
                  setImage('');
                  pendingImageFileRef.current = null;
                }}
                fallbackIcon={<Tag className="w-8 h-8 opacity-80" />}
              />

              <ProductImagePicker
                imageSrc={imageProduct}
                productId={product.id}
                barcode={barcode}
                productName={name}
                isAr={isAr}
                compact
                slotSuffix="slot_2"
                slotNumber={2}
                titleLabel={isAr ? '2 - تصويرة المنتج بوحدو' : '2 - Product Alone Photo'}
                subtitle={isAr ? 'المنتج خارج العلبة أو عن قرب (اختياري)' : 'Unboxed / standalone product view (optional)'}
                galleryInputId="kadi-edit-product-gallery-upload-slot2"
                cameraInputId="kadi-edit-product-phone-snap-slot2"
                onUploadingChange={(uploading) =>
                  setUploadingSlots((prev) => ({ ...prev, product: uploading }))
                }
                onImageChange={(nextImageUrl) => {
                  hasUserChangedImg2Ref.current = true;
                  setImageProduct(nextImageUrl);
                  playSound('beep');
                }}
                onClearImage={() => {
                  hasUserChangedImg2Ref.current = true;
                  setImageProduct('');
                }}
                fallbackIcon={<Tag className="w-8 h-8 opacity-80" />}
              />

              <ProductImagePicker
                imageSrc={imageUsage}
                productId={product.id}
                barcode={barcode}
                productName={name}
                isAr={isAr}
                compact
                slotSuffix="slot_3"
                slotNumber={3}
                titleLabel={isAr ? '3 - تصويرة كيفاش كتلبس / كتستعمل' : '3 - How It Is Worn / Used Photo'}
                subtitle={isAr ? 'المنتج أثناء اللبس أو الاستعمال (اختياري)' : 'Lifestyle / usage view (optional)'}
                galleryInputId="kadi-edit-product-gallery-upload-slot3"
                cameraInputId="kadi-edit-product-phone-snap-slot3"
                onUploadingChange={(uploading) =>
                  setUploadingSlots((prev) => ({ ...prev, usage: uploading }))
                }
                onImageChange={(nextImageUrl) => {
                  hasUserChangedImg3Ref.current = true;
                  setImageUsage(nextImageUrl);
                  playSound('beep');
                }}
                onClearImage={() => {
                  hasUserChangedImg3Ref.current = true;
                  setImageUsage('');
                }}
                fallbackIcon={<Tag className="w-8 h-8 opacity-80" />}
              />

              {additionalImages.map((extraUrl, idx) => (
                <ProductImagePicker
                  key={`edit-extra-photo-${idx}`}
                  imageSrc={extraUrl}
                  productId={product.id}
                  barcode={barcode}
                  productName={name}
                  isAr={isAr}
                  compact
                  slotSuffix={`extra_${idx + 4}`}
                  slotNumber={idx + 4}
                  titleLabel={isAr ? `${idx + 4} - صورة إضافية` : `${idx + 4} - Extra Photo`}
                  subtitle={isAr ? 'تُسجل وتُحدث مباشرة في Supabase' : 'Synced directly with Supabase'}
                  galleryInputId={`kadi-edit-product-gallery-upload-extra-${idx}`}
                  cameraInputId={`kadi-edit-product-phone-snap-extra-${idx}`}
                  onUploadingChange={(uploading) =>
                    setUploadingSlots((prev) => ({ ...prev, extra: uploading }))
                  }
                  onImageChange={(nextImageUrl) => {
                    hasUserChangedExtrasRef.current = true;
                    setAdditionalImages((prev) =>
                      prev.map((item, i) => (i === idx ? nextImageUrl : item))
                    );
                    playSound('beep');
                  }}
                  onClearImage={() => {
                    hasUserChangedExtrasRef.current = true;
                    setAdditionalImages((prev) => prev.filter((_, i) => i !== idx));
                  }}
                  fallbackIcon={<Tag className="w-8 h-8 opacity-80" />}
                />
              ))}

              <button
                type="button"
                onClick={() => {
                  hasUserChangedExtrasRef.current = true;
                  setAdditionalImages((prev) => [...prev, '']);
                }}
                className="w-full py-2 px-3 rounded-xl border border-dashed border-emerald-400 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isAr ? 'إضافة صورة أخرى' : 'Add Another Photo'}</span>
              </button>
            </div>
          </div>

          {/* Website Publish Control (Supabase `is_published`) */}
          <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  isPublished
                    ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {isPublished ? <Globe className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </div>
              <div>
                <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                  {isAr ? 'الظهور في الموقع الإلكتروني' : 'Website Visibility'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isPublished
                    ? isAr
                      ? 'منشور حالياً في الموقع (is_published = true)'
                      : 'Published on website (is_published = true)'
                    : isAr
                    ? 'مخفي حالياً من الموقع (is_published = false)'
                    : 'Hidden from website (is_published = false)'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsPublished((prev) => !prev)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer ${
                isPublished
                  ? 'bg-amber-100 hover:bg-amber-200 dark:bg-amber-950/60 dark:hover:bg-amber-900/70 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white'
              }`}
            >
              {isPublished ? <EyeOff className="w-3.5 h-3.5" /> : <Globe className="w-3.5 h-3.5" />}
              <span>
                {isPublished
                  ? isAr
                    ? 'إخفاء من الموقع'
                    : 'Hide from Website'
                  : isAr
                  ? 'نشر في الموقع'
                  : 'Publish to Website'}
              </span>
            </button>
          </div>

          {/* Submit Footer */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => setShowLabelPrintModal(true)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors flex items-center gap-1.5"
            >
              <Barcode className="w-4 h-4 text-emerald-600" />
              <span>{isAr ? 'طباعة ملصق / باركود' : 'Print Label'}</span>
            </button>
            <div className="flex items-center gap-2.5 ms-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={isSaving || isProcessingImage || (costPrice > 0 && price + 0.0001 < costPrice)}
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-extrabold shadow-sm hover:shadow transition-all flex items-center gap-2 active:scale-95"
              >
                {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4 stroke-[3]" />}
                <span>
                  {isSaving
                    ? isAr
                      ? 'جاري الحفظ...'
                      : 'Saving...'
                    : isAr
                    ? 'حفظ التعديلات'
                    : 'Save Changes'}
                </span>
              </button>
            </div>
          </div>
        </form>

        {/* Camera Barcode Scanner Modal */}
        {showBarcodeScanner && (
          <Suspense fallback={null}>
            <BarcodeScannerModal
              mode="field"
              title={isAr ? 'تحديث باركود المنتج بالكاميرا' : 'Scan Product Barcode'}
              onClose={() => setShowBarcodeScanner(false)}
              onScanned={(code) => {
                setBarcode(code);
                if (!sku) setSku('SKU-' + code.slice(-4));
                if (code.trim().length >= 6) {
                  void handleLookupBarcode(code, !name.trim());
                }
              }}
            />
          </Suspense>
        )}

        {/* Shelf Label Print Modal */}
        <ShelfLabelPrintModal
          isOpen={showLabelPrintModal}
          onClose={() => setShowLabelPrintModal(false)}
          initialProducts={product ? [product] : []}
        />

        {/* Quick Edit Selected Category Modal */}
        <AddCategoryModal
          isOpen={showCategoryEditModal}
          onClose={() => setShowCategoryEditModal(false)}
          initialCategoryId={categoryId}
          initialTab="create"
        />
      </div>
    </div>
  );
};
