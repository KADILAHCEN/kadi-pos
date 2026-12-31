import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Image as ImageIcon,
  Loader2,
  Package,
  Save,
  SkipForward
} from 'lucide-react';
import { usePos } from '../../context/PosContext';
import type { Product, UnitType } from '../../types';
import type { AiAssistantThemeDefinition } from '../../utils/aiAssistantTheme';
import {
  buildAssistantEditConfirmationMessage,
  detectProductMissingFields,
  findDuplicateBarcodeProduct,
  getPrimaryProductImageSrc,
  hasAnyProductImage,
  parseFlexibleDecimalInput,
  type MissingProductField
} from '../../utils/assistantProductEditor';
import { resolveCategoryNames } from '../../utils/categoryNames';
import { playSound } from '../../utils/audio';
import { ProductImagePicker } from '../pos/ProductImagePicker';
import { DroitDeTimbreCalculator } from '../pos/DroitDeTimbreCalculator';

const BarcodeScannerModal = lazy(() =>
  import('../pos/BarcodeScannerModal').then((m) => ({ default: m.BarcodeScannerModal }))
);

export interface AssistantProductEditCardProps {
  productQueueIds: string[];
  highlightFields?: MissingProductField[];
  criteriaLabelsAr?: string[];
  themeTokens: AiAssistantThemeDefinition['tokens'];
  onEditConfirmed?: (confirmationText: string, updatedProduct: Product) => void;
}

const MISSING_FIELD_LABELS: Record<MissingProductField, string> = {
  costPrice: 'ثمن الشراء',
  barcode: 'الباركود',
  stock: 'الكمية',
  image: 'الصورة',
  price: 'ثمن البيع'
};

export const AssistantProductEditCard: React.FC<AssistantProductEditCardProps> = ({
  productQueueIds,
  highlightFields = [],
  criteriaLabelsAr = [],
  themeTokens,
  onEditConfirmed
}) => {
  const { products, categories, currencySymbol, updateProductAndSync } = usePos();
  const sym = (currencySymbol || 'د.م').trim();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [savedCount, setSavedCount] = useState(0);
  const [skippedCount, setSkippedCount] = useState(0);
  const [lastConfirmation, setLastConfirmation] = useState<string | null>(null);

  const totalCount = productQueueIds.length;
  const activeProductId = currentIndex < totalCount ? productQueueIds[currentIndex] : '';

  const liveProduct = useMemo(
    () => (activeProductId ? products.find((p) => p.id === activeProductId && !p.deleted) || null : null),
    [products, activeProductId]
  );

  // Editable draft state — initialized strictly from the active product when activeProductId changes
  const [nameDraft, setNameDraft] = useState('');
  const [nameEnDraft, setNameEnDraft] = useState('');
  const [costDraft, setCostDraft] = useState('');
  const [priceDraft, setPriceDraft] = useState('');
  const [stockDraft, setStockDraft] = useState('');
  const [barcodeDraft, setBarcodeDraft] = useState('');
  const [categoryIdDraft, setCategoryIdDraft] = useState('');
  const [unitTypeDraft, setUnitTypeDraft] = useState<UnitType>('piece');
  const [expiryDraft, setExpiryDraft] = useState('');
  const [isPublishedDraft, setIsPublishedDraft] = useState(false);
  const [imageDraft, setImageDraft] = useState('');
  const [imageChanged, setImageChanged] = useState(false);
  const previousImageUrlRef = useRef('');

  const [showImagePicker, setShowImagePicker] = useState(false);
  const [showExtraFields, setShowExtraFields] = useState(false);
  const [showCameraScanner, setShowCameraScanner] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [imgBroken, setImgBroken] = useState(false);

  const lastLoadedIdRef = useRef<string>('');

  useEffect(() => {
    if (!liveProduct) {
      lastLoadedIdRef.current = '';
      return;
    }
    if (lastLoadedIdRef.current === liveProduct.id) return;
    lastLoadedIdRef.current = liveProduct.id;

    setNameDraft(liveProduct.name || '');
    setNameEnDraft(liveProduct.nameEn || '');
    setCostDraft(
      liveProduct.costPrice !== undefined && liveProduct.costPrice !== null && Number(liveProduct.costPrice) > 0
        ? String(liveProduct.costPrice)
        : ''
    );
    setPriceDraft(
      liveProduct.price !== undefined && liveProduct.price !== null ? String(liveProduct.price) : ''
    );
    setStockDraft(String(liveProduct.stock ?? 0));
    setBarcodeDraft(liveProduct.barcode || '');
    setCategoryIdDraft(liveProduct.categoryId || categories.find((c) => c.id !== 'cat-all')?.id || '');
    setUnitTypeDraft(liveProduct.unitType || 'piece');
    setExpiryDraft(liveProduct.expiryDate || liveProduct.expiry_date || '');
    setIsPublishedDraft(Boolean(liveProduct.is_published ?? liveProduct.published ?? false));

    const initialImg = getPrimaryProductImageSrc(liveProduct);
    setImageDraft(initialImg);
    previousImageUrlRef.current = initialImg;
    setImageChanged(false);
    setImgBroken(false);
    setSaveError(null);

    const missingOnProd = detectProductMissingFields(liveProduct);
    const shouldFocusImage = highlightFields.includes('image') || missingOnProd.includes('image');
    setShowImagePicker(shouldFocusImage && !hasAnyProductImage(liveProduct));
    setShowExtraFields(false);
  }, [liveProduct, categories, highlightFields]);

  const duplicateOther = useMemo(() => {
    if (!liveProduct) return null;
    return findDuplicateBarcodeProduct(products, barcodeDraft, liveProduct.id);
  }, [products, barcodeDraft, liveProduct]);

  const effectiveMissingFields = useMemo(() => {
    if (!liveProduct) return new Set<MissingProductField>();
    const combined = new Set<MissingProductField>([
      ...highlightFields,
      ...detectProductMissingFields(liveProduct)
    ]);
    return combined;
  }, [liveProduct, highlightFields]);

  const advanceToNext = (wasSaved: boolean) => {
    if (wasSaved) {
      setSavedCount((c) => c + 1);
    } else {
      setSkippedCount((c) => c + 1);
    }
    lastLoadedIdRef.current = '';
    setCurrentIndex((idx) => idx + 1);
  };

  const handleSaveAndNext = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveProduct || isSaving || isUploadingImage) return;

    const cleanName = nameDraft.trim();
    if (!cleanName) {
      setSaveError('اسم السلعة إجباري قبل الحفظ.');
      playSound('error');
      return;
    }

    if (duplicateOther) {
      setSaveError(
        `هاد الباركود مسجل ديجا عند "${duplicateOther.name}". بدّلو باش ما يوقعش تكرار.`
      );
      playSound('error');
      return;
    }

    const nextCost = Math.max(0, parseFlexibleDecimalInput(costDraft));
    const nextPrice = Math.max(0, parseFlexibleDecimalInput(priceDraft));
    const nextStock = Math.max(0, parseFlexibleDecimalInput(stockDraft));
    const cleanBarcode = barcodeDraft.trim();

    const targetCategoryId =
      categoryIdDraft && categoryIdDraft !== 'cat-all'
        ? categoryIdDraft
        : liveProduct.categoryId || categories.find((c) => c.id !== 'cat-all')?.id || '';
    const selectedCat = categories.find((c) => c.id === targetCategoryId);
    const resolvedCat = resolveCategoryNames({
      categoryId: targetCategoryId,
      categories,
      explicitName: selectedCat?.name,
      explicitNameEn: selectedCat?.nameEn
    });

    const patch: Partial<Product> = {
      name: cleanName,
      nameEn: nameEnDraft.trim() || cleanName,
      costPrice: nextCost,
      price: nextPrice,
      stock: nextStock,
      barcode: cleanBarcode,
      sku:
        liveProduct.sku?.trim() ||
        (cleanBarcode ? `SKU-${cleanBarcode.slice(-4)}` : `SKU-${liveProduct.id.slice(-4)}`),
      unitType: unitTypeDraft,
      expiryDate: expiryDraft.trim(),
      expiry_date: expiryDraft.trim(),
      published: isPublishedDraft,
      is_published: isPublishedDraft,
      ...(resolvedCat.categoryId
        ? {
            categoryId: resolvedCat.categoryId,
            categoryName: resolvedCat.categoryName,
            categoryNameFr: resolvedCat.categoryNameFr,
            categoryNameEn: resolvedCat.categoryNameEn
          }
        : {}),
      ...(imageChanged
        ? {
            image: imageDraft,
            ...(imageDraft && /^https?:\/\//i.test(imageDraft)
              ? { imageUrl: imageDraft, image_url: imageDraft }
              : !imageDraft
              ? { imageUrl: '', image_url: '' }
              : {})
          }
        : {})
    };

    const beforeSnapshot: Product = { ...liveProduct };

    setIsSaving(true);
    setSaveError(null);
    try {
      const res = await updateProductAndSync(liveProduct.id, patch, {
        imageChanged,
        previousImageUrl: previousImageUrlRef.current
      });

      if (!res.success || (!res.cloudSynced && !res.queuedOffline)) {
        setSaveError(res.error || 'تعذر الحفظ والمزامنة دابا. حاول مرة أخرى.');
        playSound('error');
        return;
      }

      const confirmedMsg = buildAssistantEditConfirmationMessage(beforeSnapshot, patch, sym);
      setLastConfirmation(confirmedMsg);
      playSound(res.cloudSynced ? 'success' : 'beep');

      if (onEditConfirmed && res.product) {
        onEditConfirmed(confirmedMsg, res.product);
      }

      if (totalCount > 1) {
        advanceToNext(true);
      } else {
        setSavedCount((c) => c + 1);
        setImageChanged(false);
        previousImageUrlRef.current = imageDraft;
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'وقع خطأ أثناء الحفظ.');
      playSound('error');
    } finally {
      setIsSaving(false);
    }
  };

  if (totalCount === 0) return null;

  // Completed / End of Queue State
  if (currentIndex >= totalCount || !liveProduct) {
    return (
      <div
        data-testid="assistant-edit-queue-done"
        style={{
          backgroundColor: themeTokens.cardBg,
          borderColor: themeTokens.cardStrongBorder,
          color: themeTokens.textPrimary
        }}
        className="ai-card-contain rounded-2xl border p-3.5 space-y-2.5 text-xs"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="font-black flex items-center gap-1.5" style={{ color: themeTokens.positive }}>
            <Check className="w-4 h-4 shrink-0" />
            <span>سالات مراجعة القائمة ({totalCount} منتوج)</span>
          </div>
          <span className="font-mono font-bold tabular-nums text-[11px]" style={{ color: themeTokens.textSecondary }}>
            تحفظ: {savedCount} · تخطى: {skippedCount}
          </span>
        </div>

        {lastConfirmation && (
          <div
            style={{
              backgroundColor: themeTokens.accentSoftBg,
              borderColor: themeTokens.cardBorder,
              color: themeTokens.textPrimary
            }}
            className="px-3 py-2 rounded-xl border text-[11px] font-bold"
          >
            آخر تعديل: {lastConfirmation}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            lastLoadedIdRef.current = '';
            setCurrentIndex(0);
          }}
          style={{
            backgroundColor: themeTokens.cardSubtleBg,
            borderColor: themeTokens.cardBorder,
            color: themeTokens.textPrimary
          }}
          className="px-3 py-2 rounded-xl border text-xs font-bold hover:opacity-85 transition-opacity"
        >
          رجع لأول منتوج فالقائمة
        </button>
      </div>
    );
  }

  const parsedCost = parseFlexibleDecimalInput(costDraft);
  const parsedPrice = parseFlexibleDecimalInput(priceDraft);
  const sellingBelowCost = parsedCost > 0 && parsedPrice > 0 && parsedPrice + 0.0001 < parsedCost;

  const missingHighlightList = Array.from(effectiveMissingFields).filter((f) => {
    if (f === 'costPrice') return parseFlexibleDecimalInput(costDraft) <= 0;
    if (f === 'barcode') return !barcodeDraft.trim();
    if (f === 'stock') return parseFlexibleDecimalInput(stockDraft) <= 0;
    if (f === 'image') return !imageDraft.trim();
    if (f === 'price') return parseFlexibleDecimalInput(priceDraft) <= 0;
    return false;
  });

  const activeCategories = categories.filter((c) => c.id !== 'cat-all');

  return (
    <form
      onSubmit={handleSaveAndNext}
      data-testid="assistant-product-edit-card"
      style={{
        backgroundColor: themeTokens.cardBg,
        borderColor: themeTokens.cardStrongBorder,
        color: themeTokens.textPrimary
      }}
      className="ai-card-contain rounded-2xl border p-3 sm:p-4 space-y-3 text-xs shadow-xs"
    >
      {/* Top Progress Header — Clean unboxed metadata + prev/next controls */}
      <div
        style={{ borderColor: themeTokens.cardBorder }}
        className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b"
      >
        <div className="min-w-0 flex items-center gap-2 text-[11px] font-bold" style={{ color: themeTokens.textSecondary }}>
          <span className="font-black tabular-nums text-xs" style={{ color: themeTokens.accentBright }}>
            {totalCount > 1 ? `${currentIndex + 1} من ${totalCount}` : 'تعديل مباشر'}
          </span>
          {criteriaLabelsAr.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate">{criteriaLabelsAr.join(' + ')}</span>
            </>
          )}
          {savedCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums" style={{ color: themeTokens.positive }}>
                تحفظ {savedCount}
              </span>
            </>
          )}
        </div>

        {totalCount > 1 && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={currentIndex <= 0 || isSaving}
              onClick={() => {
                lastLoadedIdRef.current = '';
                setCurrentIndex((i) => Math.max(0, i - 1));
              }}
              aria-label="السلعة السابقة"
              style={{
                backgroundColor: themeTokens.cardSubtleBg,
                borderColor: themeTokens.cardBorder,
                color: themeTokens.textPrimary
              }}
              className="w-8 h-8 rounded-lg border flex items-center justify-center disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={currentIndex >= totalCount - 1 || isSaving}
              onClick={() => {
                lastLoadedIdRef.current = '';
                setCurrentIndex((i) => Math.min(totalCount - 1, i + 1));
              }}
              aria-label="السلعة التالية"
              style={{
                backgroundColor: themeTokens.cardSubtleBg,
                borderColor: themeTokens.cardBorder,
                color: themeTokens.textPrimary
              }}
              className="w-8 h-8 rounded-lg border flex items-center justify-center disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Inline confirmation of last saved edit (e.g. "شاي النسمة: ثمن الشراء ولى 12 د.م") */}
      {lastConfirmation && (
        <div
          data-testid="assistant-last-edit-confirmation"
          style={{
            backgroundColor: themeTokens.accentSoftBg,
            borderColor: themeTokens.cardStrongBorder,
            color: themeTokens.accentBright
          }}
          className="px-3 py-2 rounded-xl border text-[11px] font-extrabold flex items-center gap-1.5"
        >
          <Check className="w-3.5 h-3.5 shrink-0" />
          <span className="break-words">{lastConfirmation}</span>
        </div>
      )}

      {/* Missing fields highlight line (unboxed clean metadata) */}
      {missingHighlightList.length > 0 && (
        <div
          style={{ color: themeTokens.warning }}
          className="text-[11px] font-extrabold flex items-center gap-1.5"
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>
            ناقص: {missingHighlightList.map((f) => MISSING_FIELD_LABELS[f]).join(' · ')}
          </span>
        </div>
      )}

      {/* Row 1: Image + Product Name */}
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={() => setShowImagePicker((v) => !v)}
          className={`w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 flex flex-col items-center justify-center transition-colors cursor-pointer ${
            effectiveMissingFields.has('image') && !imageDraft.trim()
              ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40'
              : 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800'
          }`}
          title="تعديل أو إضافة صورة السلعة"
        >
          {imageDraft.trim() && !imgBroken ? (
            <img
              src={imageDraft}
              alt={nameDraft || liveProduct.name}
              referrerPolicy="no-referrer"
              onError={() => setImgBroken(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="flex flex-col items-center justify-center gap-0.5 text-amber-700 dark:text-amber-300 px-1 text-center">
              <ImageIcon className="w-5 h-5" />
              <span className="text-[9px] font-black leading-none">صورة</span>
            </div>
          )}
        </button>

        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={`ai-prod-name-${liveProduct.id}`}
              className="text-[11px] font-bold"
              style={{ color: themeTokens.textSecondary }}
            >
              اسم السلعة
            </label>
            <button
              type="button"
              onClick={() => setShowImagePicker((v) => !v)}
              className="text-[11px] font-extrabold hover:underline cursor-pointer"
              style={{ color: themeTokens.accentBright }}
            >
              {showImagePicker
                ? 'إخفاء محرر الصورة'
                : imageDraft.trim()
                ? 'تغيير الصورة'
                : 'إضافة صورة'}
            </button>
          </div>
          <input
            id={`ai-prod-name-${liveProduct.id}`}
            type="text"
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            style={{
              backgroundColor: themeTokens.inputBg,
              borderColor: themeTokens.cardBorder,
              color: themeTokens.textPrimary
            }}
            className="w-full px-3 py-2 rounded-xl border text-xs sm:text-sm font-extrabold focus:outline-hidden"
            placeholder="اسم السلعة..."
          />
        </div>
      </div>

      {/* Inline Photo Uploader/Editor (highlighted when missing photo or toggled) */}
      {showImagePicker && (
        <div
          style={{
            backgroundColor: themeTokens.cardSubtleBg,
            borderColor:
              effectiveMissingFields.has('image') && !imageDraft.trim()
                ? themeTokens.warning
                : themeTokens.cardBorder
          }}
          className="rounded-xl border p-2.5"
        >
          <ProductImagePicker
            imageSrc={imageDraft}
            productId={liveProduct.id}
            barcode={barcodeDraft}
            productName={nameDraft}
            isAr={true}
            compact
            slotSuffix="slot_1"
            slotNumber={1}
            titleLabel="صورة السلعة الرئيسية"
            subtitle="صور بالكاميرا أو اختار من المعرض"
            onUploadingChange={setIsUploadingImage}
            onImageChange={(nextUrl) => {
              setImageDraft(nextUrl);
              setImageChanged(true);
              setImgBroken(false);
              playSound('beep');
            }}
            onClearImage={() => {
              setImageDraft('');
              setImageChanged(true);
              setImgBroken(false);
            }}
            fallbackIcon={<Package className="w-6 h-6 opacity-70" />}
          />
        </div>
      )}

      {/* Row 2: Purchase Cost & Selling Price (2 columns cleanly) */}
      <div className="ai-two-col-grid">
        <div className="space-y-1 min-w-0">
          <label
            htmlFor={`ai-prod-cost-${liveProduct.id}`}
            className="flex items-center justify-between gap-1 text-[11px] font-bold"
            style={{
              color:
                effectiveMissingFields.has('costPrice') && parsedCost <= 0
                  ? themeTokens.warning
                  : themeTokens.textSecondary
            }}
          >
            <span>ثمن الشراء ({sym})</span>
            {effectiveMissingFields.has('costPrice') && parsedCost <= 0 && (
              <span className="text-[10px] font-black">ناقص</span>
            )}
          </label>
          <input
            id={`ai-prod-cost-${liveProduct.id}`}
            type="text"
            inputMode="decimal"
            dir="ltr"
            value={costDraft}
            onChange={(e) => setCostDraft(e.target.value)}
            placeholder="0.00"
            style={{
              backgroundColor: themeTokens.inputBg,
              borderColor:
                effectiveMissingFields.has('costPrice') && parsedCost <= 0
                  ? themeTokens.warning
                  : themeTokens.cardBorder,
              color: themeTokens.textPrimary
            }}
            className={`w-full px-3 py-2 rounded-xl border font-mono font-bold text-xs tabular-nums focus:outline-hidden ${
              effectiveMissingFields.has('costPrice') && parsedCost <= 0
                ? 'ring-2 ring-amber-500/30'
                : ''
            }`}
          />
        </div>

        <div className="space-y-1 min-w-0">
          <label
            htmlFor={`ai-prod-price-${liveProduct.id}`}
            className="flex items-center justify-between gap-1 text-[11px] font-bold"
            style={{
              color:
                effectiveMissingFields.has('price') && parsedPrice <= 0
                  ? themeTokens.warning
                  : themeTokens.textSecondary
            }}
          >
            <span>ثمن البيع ({sym})</span>
            {effectiveMissingFields.has('price') && parsedPrice <= 0 && (
              <span className="text-[10px] font-black">ناقص</span>
            )}
          </label>
          <input
            id={`ai-prod-price-${liveProduct.id}`}
            type="text"
            inputMode="decimal"
            dir="ltr"
            value={priceDraft}
            onChange={(e) => setPriceDraft(e.target.value)}
            placeholder="0.00"
            style={{
              backgroundColor: themeTokens.inputBg,
              borderColor:
                sellingBelowCost || (effectiveMissingFields.has('price') && parsedPrice <= 0)
                  ? themeTokens.warning
                  : themeTokens.cardBorder,
              color: themeTokens.textPrimary
            }}
            className={`w-full px-3 py-2 rounded-xl border font-mono font-bold text-xs tabular-nums focus:outline-hidden ${
              effectiveMissingFields.has('price') && parsedPrice <= 0
                ? 'ring-2 ring-amber-500/30'
                : ''
            }`}
          />
        </div>
      </div>

      {/* Droit de Timbre (حساب تمبر الفاتورة وقسمته على العدد) */}
      <DroitDeTimbreCalculator
        currentCost={costDraft}
        onApplyRealCost={(realCost) => {
          setCostDraft(realCost.toFixed(2));
        }}
        currencySymbol={sym}
        isAr={true}
        compact
      />

      {sellingBelowCost && (
        <div className="px-2.5 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-[11px] font-bold text-amber-800 dark:text-amber-300">
          تنبيه: ثمن البيع ({parsedPrice} {sym}) أقل من ثمن الشراء ({parsedCost} {sym}).
        </div>
      )}

      {/* Row 3: Stock Quantity */}
      <div className="space-y-1">
        <label
          htmlFor={`ai-prod-stock-${liveProduct.id}`}
          className="flex items-center justify-between gap-1 text-[11px] font-bold"
          style={{
            color:
              effectiveMissingFields.has('stock') && parseFlexibleDecimalInput(stockDraft) <= 0
                ? themeTokens.warning
                : themeTokens.textSecondary
          }}
        >
          <span>الكمية فالمخزون ({unitTypeDraft})</span>
          {effectiveMissingFields.has('stock') && parseFlexibleDecimalInput(stockDraft) <= 0 && (
            <span className="text-[10px] font-black">الكمية = 0</span>
          )}
        </label>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const cur = Math.max(0, parseFlexibleDecimalInput(stockDraft) - 1);
              setStockDraft(String(cur));
            }}
            style={{
              backgroundColor: themeTokens.cardSubtleBg,
              borderColor: themeTokens.cardBorder,
              color: themeTokens.textPrimary
            }}
            className="w-10 h-10 rounded-xl border font-black text-sm flex items-center justify-center shrink-0 cursor-pointer"
            aria-label="نقص الكمية"
          >
            -
          </button>
          <input
            id={`ai-prod-stock-${liveProduct.id}`}
            type="text"
            inputMode="decimal"
            dir="ltr"
            value={stockDraft}
            onChange={(e) => setStockDraft(e.target.value)}
            placeholder="0"
            style={{
              backgroundColor: themeTokens.inputBg,
              borderColor:
                effectiveMissingFields.has('stock') && parseFlexibleDecimalInput(stockDraft) <= 0
                  ? themeTokens.warning
                  : themeTokens.cardBorder,
              color: themeTokens.textPrimary
            }}
            className={`flex-1 min-w-0 h-10 px-3 rounded-xl border font-mono font-bold text-xs text-center tabular-nums focus:outline-hidden ${
              effectiveMissingFields.has('stock') && parseFlexibleDecimalInput(stockDraft) <= 0
                ? 'ring-2 ring-amber-500/30'
                : ''
            }`}
          />
          <button
            type="button"
            onClick={() => {
              const cur = Math.max(0, parseFlexibleDecimalInput(stockDraft) + 1);
              setStockDraft(String(cur));
            }}
            style={{
              backgroundColor: themeTokens.cardSubtleBg,
              borderColor: themeTokens.cardBorder,
              color: themeTokens.textPrimary
            }}
            className="w-10 h-10 rounded-xl border font-black text-sm flex items-center justify-center shrink-0 cursor-pointer"
            aria-label="زيد الكمية"
          >
            +
          </button>
        </div>
      </div>

      {/* Row 4: Barcode + Camera Scan Button */}
      <div className="space-y-1">
        <label
          htmlFor={`ai-prod-barcode-${liveProduct.id}`}
          className="flex items-center justify-between gap-1 text-[11px] font-bold"
          style={{
            color:
              effectiveMissingFields.has('barcode') && !barcodeDraft.trim()
                ? themeTokens.warning
                : themeTokens.textSecondary
          }}
        >
          <span>الباركود</span>
          {effectiveMissingFields.has('barcode') && !barcodeDraft.trim() && (
            <span className="text-[10px] font-black">ناقص</span>
          )}
        </label>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            id={`ai-prod-barcode-${liveProduct.id}`}
            type="text"
            dir="ltr"
            data-barcode-allow-input="true"
            value={barcodeDraft}
            onChange={(e) => {
              setBarcodeDraft(e.target.value);
              setSaveError(null);
            }}
            placeholder="دخل الباركود باليد ولا بالكاميرا..."
            style={{
              backgroundColor: themeTokens.inputBg,
              borderColor: duplicateOther
                ? '#e11d48'
                : effectiveMissingFields.has('barcode') && !barcodeDraft.trim()
                ? themeTokens.warning
                : themeTokens.cardBorder,
              color: themeTokens.textPrimary
            }}
            className={`flex-1 min-w-0 h-10 px-3 rounded-xl border font-mono font-bold text-xs focus:outline-hidden ${
              duplicateOther
                ? 'ring-2 ring-rose-500/30'
                : effectiveMissingFields.has('barcode') && !barcodeDraft.trim()
                ? 'ring-2 ring-amber-500/30'
                : ''
            }`}
          />
          <button
            type="button"
            onClick={() => setShowCameraScanner(true)}
            data-testid="card-scan-barcode-btn"
            style={{
              backgroundColor: themeTokens.accentSoftBg,
              borderColor: themeTokens.cardStrongBorder,
              color: themeTokens.accentBright
            }}
            className="h-10 px-3.5 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer hover:opacity-85 transition-opacity"
          >
            <Camera className="w-4 h-4 shrink-0" />
            <span>سكان بالكاميرا</span>
          </button>
        </div>

        {duplicateOther && (
          <div
            role="alert"
            data-testid="duplicate-barcode-warning"
            className="mt-1 px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 text-[11px] font-extrabold text-rose-700 dark:text-rose-300 flex items-start gap-1.5"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              هاد الباركود مسجل ديجا عند السلعة «{duplicateOther.name}» — بدّلو باش تقدر تحفظ بلا تكرار.
            </span>
          </div>
        )}
      </div>

      {/* Expandable Extra Fields: Category, Unit, English/French Name, Expiry, Website Publish */}
      <div
        style={{ borderColor: themeTokens.cardBorder }}
        className="pt-1 border-t"
      >
        <button
          type="button"
          onClick={() => setShowExtraFields((v) => !v)}
          style={{ color: themeTokens.textSecondary }}
          className="w-full py-1.5 flex items-center justify-between text-[11px] font-bold hover:opacity-85 cursor-pointer"
        >
          <span>تعديلات إضافية (الصنف، الوحدة، الصلاحية، النشر)</span>
          {showExtraFields ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showExtraFields && (
          <div className="pt-2 space-y-2.5">
            <div className="ai-two-col-grid">
              <div className="space-y-1 min-w-0">
                <label className="block text-[11px] font-bold" style={{ color: themeTokens.textSecondary }}>
                  الصنف
                </label>
                <select
                  value={categoryIdDraft}
                  onChange={(e) => setCategoryIdDraft(e.target.value)}
                  style={{
                    backgroundColor: themeTokens.inputBg,
                    borderColor: themeTokens.cardBorder,
                    color: themeTokens.textPrimary
                  }}
                  className="w-full h-9 px-2.5 rounded-xl border text-xs font-bold focus:outline-hidden"
                >
                  {activeCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1 min-w-0">
                <label className="block text-[11px] font-bold" style={{ color: themeTokens.textSecondary }}>
                  الوحدة
                </label>
                <select
                  value={unitTypeDraft}
                  onChange={(e) => setUnitTypeDraft(e.target.value as UnitType)}
                  style={{
                    backgroundColor: themeTokens.inputBg,
                    borderColor: themeTokens.cardBorder,
                    color: themeTokens.textPrimary
                  }}
                  className="w-full h-9 px-2.5 rounded-xl border text-xs font-bold focus:outline-hidden"
                >
                  <option value="piece">حبة (piece)</option>
                  <option value="kg">كيلو (kg)</option>
                  <option value="liter">لتر (liter)</option>
                  <option value="box">كرتون (box)</option>
                </select>
              </div>
            </div>

            <div className="ai-two-col-grid">
              <div className="space-y-1 min-w-0">
                <label className="block text-[11px] font-bold" style={{ color: themeTokens.textSecondary }}>
                  الاسم بالفرنسية / الإنجليزية
                </label>
                <input
                  type="text"
                  value={nameEnDraft}
                  onChange={(e) => setNameEnDraft(e.target.value)}
                  style={{
                    backgroundColor: themeTokens.inputBg,
                    borderColor: themeTokens.cardBorder,
                    color: themeTokens.textPrimary
                  }}
                  className="w-full h-9 px-2.5 rounded-xl border text-xs focus:outline-hidden"
                />
              </div>

              <div className="space-y-1 min-w-0">
                <label className="block text-[11px] font-bold" style={{ color: themeTokens.textSecondary }}>
                  تاريخ الصلاحية
                </label>
                <input
                  type="date"
                  dir="ltr"
                  value={expiryDraft}
                  onChange={(e) => setExpiryDraft(e.target.value)}
                  style={{
                    backgroundColor: themeTokens.inputBg,
                    borderColor: themeTokens.cardBorder,
                    color: themeTokens.textPrimary
                  }}
                  className="w-full h-9 px-2.5 rounded-xl border text-xs font-mono focus:outline-hidden"
                />
              </div>
            </div>

            <label
              style={{
                backgroundColor: themeTokens.cardSubtleBg,
                borderColor: themeTokens.cardBorder
              }}
              className="flex items-center justify-between px-3 py-2 rounded-xl border cursor-pointer"
            >
              <span className="text-[11px] font-bold">منشور في الموقع الإلكتروني</span>
              <input
                type="checkbox"
                checked={isPublishedDraft}
                onChange={(e) => setIsPublishedDraft(e.target.checked)}
                className="w-4 h-4 accent-emerald-600 cursor-pointer"
              />
            </label>
          </div>
        )}
      </div>

      {saveError && (
        <div
          role="alert"
          className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 text-[11px] font-bold text-rose-700 dark:text-rose-300"
        >
          {saveError}
        </div>
      )}

      {/* Action Buttons: Save (explicit manual action) & Skip */}
      <div className="flex items-center gap-2 pt-1">
        <button
          type="submit"
          disabled={isSaving || isUploadingImage || Boolean(duplicateOther)}
          data-testid="card-save-product-btn"
          style={{
            backgroundColor: themeTokens.accent,
            color: themeTokens.accentTextOnFill
          }}
          className="flex-1 h-11 px-4 rounded-xl text-xs font-black flex items-center justify-center gap-2 disabled:opacity-50 hover:opacity-90 transition-opacity cursor-pointer"
        >
          {isSaving ? (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          ) : (
            <Save className="w-4 h-4 shrink-0" />
          )}
          <span>
            {isSaving
              ? 'جاري الحفظ والمزامنة...'
              : isUploadingImage
              ? 'انتظر رفع الصورة...'
              : totalCount > 1
              ? 'حفظ والانتقال للتالية'
              : 'حفظ ومزامنة'}
          </span>
        </button>

        {totalCount > 1 && (
          <button
            type="button"
            disabled={isSaving}
            onClick={() => advanceToNext(false)}
            data-testid="card-skip-product-btn"
            style={{
              backgroundColor: themeTokens.cardSubtleBg,
              borderColor: themeTokens.cardBorder,
              color: themeTokens.textPrimary
            }}
            className="h-11 px-3.5 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-50 hover:opacity-85 transition-opacity shrink-0 cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5 shrink-0" />
            <span>تخطي</span>
          </button>
        )}
      </div>

      {/* Camera Barcode Scanner Modal for filling this product's barcode */}
      {showCameraScanner && (
        <Suspense fallback={null}>
          <BarcodeScannerModal
            mode="field"
            title={`سكان باركود: ${nameDraft || liveProduct.name}`}
            onClose={() => setShowCameraScanner(false)}
            onScanned={(scannedCode) => {
              const clean = String(scannedCode || '').trim();
              setBarcodeDraft(clean);
              setSaveError(null);
              setShowCameraScanner(false);
              playSound('beep');
            }}
          />
        </Suspense>
      )}
    </form>
  );
};
