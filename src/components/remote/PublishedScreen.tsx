import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePos } from '../../context/PosContext';
import { Product } from '../../types';
import {
  detectImageFormatLabel,
  formatImageTypeLabelMessage,
  SAFE_RASTER_IMAGE_ACCEPT
} from '../../utils/imageUtils';
import {
  CloudinaryPublicConfig,
  DEFAULT_CLOUDINARY_FOLDER,
  DEFAULT_CLOUDINARY_UPLOAD_PRESET,
  fetchCloudinaryConfig,
  getCloudinaryEnvStatus,
  uploadProductImageToCloudinary
} from '../../utils/cloudinaryUpload';
import {
  getStoredPublishKey,
  retrySingleProductImageUpload
} from '../../utils/cloudflarePublish';
import { publishProductsUnified } from '../../utils/dualCloudSync';
import { invalidateCloudflareWorkerCatalogCache } from '../../website/catalogService';
import {
  getImageRetryQueue,
  removeImageRetryItem,
  upsertImageRetryItem,
  type ImageRetryQueueItem
} from '../../utils/imageRetryQueue';
import { playSound } from '../../utils/audio';
import {
  OFFICIAL_WEBSITE_URL,
  openExternalLinkSafely
} from '../../utils/remoteCatalog';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  ExternalLink,
  Eye,
  Globe,
  Loader2,
  RefreshCw,
  Star,
  Trash2,
  Upload
} from 'lucide-react';
import {
  getProductSoldCount,
  isProductManualBestseller
} from '../../utils/bestsellers';
import { setProductBestsellerInSupabase } from '../../utils/supabaseSync';

export interface PublishedScreenProps {
  mode?: 'section' | 'page';
  onBack?: () => void;
  onSelectProduct?: (product: Product) => void;
  onProductPhotoUpdated?: (productId: string, compressedImage: string) => void;
  onNotify?: (message: string, ok?: boolean) => void;
  onOpenPreview?: () => void;
  liveWebsiteUrl?: string;
}

export function PublishedScreen({
  mode = 'section',
  onBack,
  onSelectProduct,
  onProductPhotoUpdated,
  onNotify,
  onOpenPreview,
  liveWebsiteUrl = `${OFFICIAL_WEBSITE_URL}/`
}: PublishedScreenProps) {
  const {
    products,
    categories,
    settings,
    liveWebsiteProducts,
    liveWebsiteCatalogSynced,
    isSyncingPublishedFromWeb,
    refreshPublishedCatalogFromWebsite,
    currencySymbol,
    language,
    updateProduct,
    updateProductAndSync,
    bulkUpdateProducts,
    publishProductsToWeb,
    unpublishProductFromWeb
  } = usePos();

  const isAr = language === 'ar';

  const [compressingProductId, setCompressingProductId] = useState<string | null>(null);
  const [retryingProductId, setRetryingProductId] = useState<string | null>(null);
  const [isRepublishingAll, setIsRepublishingAll] = useState(false);
  const [imageRetryQueue, setImageRetryQueue] = useState<ImageRetryQueueItem[]>(() =>
    getImageRetryQueue()
  );
  const [pendingUnpublishProduct, setPendingUnpublishProduct] = useState<Product | null>(null);
  const [isUnpublishingProduct, setIsUnpublishingProduct] = useState(false);
  const [togglingBestsellerId, setTogglingBestsellerId] = useState<string | null>(null);
  const [cloudinaryConfig, setCloudinaryConfig] = useState<CloudinaryPublicConfig | null>(null);
  const [cloudinaryConfigLoaded, setCloudinaryConfigLoaded] = useState(false);

  const [localToast, setLocalToast] = useState<{ ok: boolean; text: string } | null>(null);
  const localToastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    void fetchCloudinaryConfig()
      .then((cfg) => {
        if (active) setCloudinaryConfig(cfg);
      })
      .finally(() => {
        if (active) setCloudinaryConfigLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const cloudinaryEnvStatus = getCloudinaryEnvStatus({
    cloudNameOverride: settings.cloudinaryCloudName,
    uploadPresetOverride: settings.cloudinaryUploadPreset,
    folderOverride: settings.cloudinaryFolder,
    serverConfig: cloudinaryConfig
  });
  const effectiveCloudName = cloudinaryEnvStatus.cloudName;
  const effectiveUploadPreset =
    settings.cloudinaryUploadPreset || cloudinaryConfig?.uploadPreset || DEFAULT_CLOUDINARY_UPLOAD_PRESET;
  const effectiveFolder =
    settings.cloudinaryFolder || cloudinaryConfig?.folder || DEFAULT_CLOUDINARY_FOLDER;

  const notify = useCallback(
    (text: string, ok = true) => {
      if (onNotify) {
        onNotify(text, ok);
        return;
      }
      setLocalToast({ ok, text });
      if (localToastTimerRef.current) {
        window.clearTimeout(localToastTimerRef.current);
      }
      localToastTimerRef.current = window.setTimeout(() => {
        setLocalToast(null);
      }, 3600);
    },
    [onNotify]
  );

  useEffect(() => {
    if (!liveWebsiteCatalogSynced) {
      void refreshPublishedCatalogFromWebsite();
    }
  }, [liveWebsiteCatalogSynced, refreshPublishedCatalogFromWebsite]);

  useEffect(() => {
    return () => {
      if (localToastTimerRef.current) {
        window.clearTimeout(localToastTimerRef.current);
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

  const publishedProductsList = useMemo(() => {
    return liveWebsiteProducts.map((wp) => {
      const localMatch = productsById.get(wp.id);
      if (!localMatch) return wp;
      const mergedSoldCount = Math.max(getProductSoldCount(localMatch), getProductSoldCount(wp));
      const mergedIsBestseller =
        localMatch.isBestseller !== undefined || localMatch.is_bestseller !== undefined
          ? isProductManualBestseller(localMatch)
          : isProductManualBestseller(wp);
      return {
        ...localMatch,
        image: localMatch.image || wp.image,
        price: Number.isFinite(Number(localMatch.price)) ? localMatch.price : wp.price,
        name: localMatch.name || wp.name,
        published: true,
        soldCount: mergedSoldCount,
        sold_count: mergedSoldCount,
        isBestseller: mergedIsBestseller,
        is_bestseller: mergedIsBestseller
      };
    });
  }, [liveWebsiteProducts, productsById]);

  const handlePhotoUpload = async (
    productId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressingProductId(productId);
    const detectedType = await detectImageFormatLabel(file);
    try {
      const existingProd =
        productsById.get(productId) ||
        publishedProductsList.find((p) => p.id === productId);
      const prevPublicRaw = (
        existingProd?.image_url ||
        existingProd?.imageUrl ||
        existingProd?.image ||
        ''
      ).trim();
      const keptOldImageUrl = /^https?:\/\//i.test(prevPublicRaw) ? prevPublicRaw : '';
      let cloudinaryUrl = '';
      let uploadedFileName = '';
      let imageErrorDetail = '';

      try {
        const uploaded = await uploadProductImageToCloudinary({
          fileOrDataUrl: file,
          barcode: existingProd?.barcode,
          productId,
          previousImageUrl: keptOldImageUrl || undefined,
          cloudNameOverride: effectiveCloudName,
          uploadPresetOverride: effectiveUploadPreset,
          folderOverride: effectiveFolder
        });
        cloudinaryUrl = uploaded.image_url;
        uploadedFileName = uploaded.fileName;
        setImageRetryQueue(removeImageRetryItem(productId));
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
        setImageRetryQueue(
          upsertImageRetryItem({
            productId,
            productName: existingProd?.name || productId,
            barcode: existingProd?.barcode,
            reason: imageErrorDetail,
            cloudName: effectiveCloudName,
            uploadPreset: effectiveUploadPreset,
            previousImageUrl: keptOldImageUrl || undefined,
            localImageSource: fileAsDataUrl,
            slotSuffix: 'slot_1'
          })
        );
      }

      const finalImageUrl = cloudinaryUrl || keptOldImageUrl;
      let cloudErr: string | undefined;
      let productSavedOk = true;
      if (cloudinaryUrl && productsById.has(productId)) {
        const syncRes = await updateProductAndSync(productId, {
          image: cloudinaryUrl,
          imageUrl: cloudinaryUrl,
          image_url: cloudinaryUrl
        });
        productSavedOk = syncRes.cloudSynced;
        cloudErr = syncRes.error;
      }
      if (cloudinaryUrl) {
        onProductPhotoUpdated?.(productId, cloudinaryUrl);
      }

      const mergedById = new Map<string, Product>();
      for (const wp of liveWebsiteProducts) {
        mergedById.set(wp.id, wp);
      }
      for (const lp of products) {
        mergedById.set(lp.id, lp);
      }
      const nextProductsOverride = Array.from(mergedById.values()).map((p) =>
        p.id === productId
          ? {
              ...p,
              image: finalImageUrl,
              imageUrl: finalImageUrl,
              image_url: finalImageUrl,
              updatedAt: Date.now()
            }
          : p
      );

      const res = await publishProductsToWeb([productId], {
        mode: 'merge',
        productsOverride: nextProductsOverride
      });

      if (!productSavedOk || !res.cloudSynced) {
        playSound('error');
        notify(
          isAr
            ? `فشل النشر: ${cloudErr || res.error || 'خطأ في Supabase'}`
            : `Publish failed: ${cloudErr || res.error || 'Supabase error'}`,
          false
        );
        return;
      }

      if (!cloudinaryUrl) {
        playSound('beep');
        notify(
          isAr
            ? `تحذير: تم نشر السلعة ${keptOldImageUrl ? 'بالصورة القديمة' : 'بدون صورة'} — ${imageErrorDetail}`
            : `Published ${keptOldImageUrl ? 'with old photo' : 'without photo'} (${imageErrorDetail})`
        );
        return;
      }

      playSound('beep');
      notify(
        isAr
          ? `تم النشر: رُفعت الصورة الجديدة (${uploadedFileName}) إلى Cloudinary وحُفظت في image_url`
          : `Published: uploaded ${uploadedFileName} to Cloudinary!`
      );
    } catch (err) {
      playSound('error');
      const errMsg = err instanceof Error ? err.message : '';
      notify(
        isAr
          ? `فشل النشر (${formatImageTypeLabelMessage(detectedType)}): ${errMsg || 'تعذر النشر'}`
          : `Failed (${detectedType}): ${errMsg || 'Error'}`,
        false
      );
    } finally {
      setCompressingProductId((prev) => (prev === productId ? null : prev));
      if (e.target) e.target.value = '';
    }
  };

  const handleRetryImageOnly = async (prod: Product, queueItem?: ImageRetryQueueItem) => {
    setRetryingProductId(prod.id);
    try {
      const res = await retrySingleProductImageUpload({
        product: prod,
        localImageSource: queueItem?.localImageSource,
        previousImageUrl: queueItem?.previousImageUrl,
        slotSuffix: queueItem?.slotSuffix || 'slot_1',
        allProducts: products,
        cloudinaryConfig: {
          cloudNameOverride: effectiveCloudName,
          uploadPresetOverride: effectiveUploadPreset,
          folderOverride: effectiveFolder
        }
      });
      setImageRetryQueue(getImageRetryQueue());
      if (!res.ok || !res.imageUrl) {
        playSound('error');
        notify(res.error || 'تعذر إعادة رفع الصورة', false);
        return;
      }
      if (productsById.has(prod.id)) {
        await updateProductAndSync(prod.id, {
          image: res.imageUrl,
          imageUrl: res.imageUrl,
          image_url: res.imageUrl,
          ...(res.slot ? { publishSlot: res.slot } : {})
        });
      }
      onProductPhotoUpdated?.(prod.id, res.imageUrl);
      playSound('beep');
      notify(isAr ? `تمت إعادة رفع صورة "${prod.name}" بنجاح!` : `Image uploaded for "${prod.name}"`, true);
    } finally {
      setRetryingProductId(null);
    }
  };

  const handleRepublishAllToCloudflare = async () => {
    if (isRepublishingAll || publishedProductsList.length === 0) return;
    setIsRepublishingAll(true);
    try {
      const publishKey = getStoredPublishKey();
      const dualRes = await publishProductsUnified(publishedProductsList, {
        categories,
        allProducts: products,
        cloudinaryConfig: {
          cloudNameOverride: effectiveCloudName,
          uploadPresetOverride: effectiveUploadPreset,
          folderOverride: effectiveFolder
        },
        secretKeyOverride: publishKey
      });
      setImageRetryQueue(getImageRetryQueue());
      const cfInvalidKey = dualRes.cloudflare.enabled && dualRes.cloudflare.status === 403;
      const failedCount = dualRes.failedProducts?.length || 0;
      const syncedCount = dualRes.products.length;
      if (!cfInvalidKey && dualRes.anyOk && syncedCount > 0) {
        for (const resolved of dualRes.products) {
          if (!productsById.has(resolved.id)) continue;
          updateProduct(
            resolved.id,
            {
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
            },
            { skipAutoCloudPush: true }
          );
        }
        invalidateCloudflareWorkerCatalogCache();
        const cfStatus = dualRes.cloudflare.ok
          ? 'Cloudflare ✓'
          : dualRes.cloudflare.queued
          ? 'Cloudflare (في الانتظار)'
          : 'Cloudflare ✗';
        const supaStatus = dualRes.supabase.ok
          ? 'Supabase ✓'
          : dualRes.supabase.queued
          ? 'Supabase (في الانتظار)'
          : 'Supabase ✗';
        const failNote =
          failedCount > 0
            ? isAr
              ? ` · توقف ${failedCount} بسبب الصورة`
              : ` · ${failedCount} skipped (image)`
            : '';
        playSound('beep');
        notify(
          isAr
            ? `تمت مزامنة ${syncedCount} منتج${failNote} · ${cfStatus} · ${supaStatus}`
            : `Synced ${syncedCount} products${failNote} · ${cfStatus} · ${supaStatus}`,
          failedCount === 0
        );
      } else {
        playSound('error');
        const failedReason =
          dualRes.failedProducts && dualRes.failedProducts.length > 0
            ? dualRes.failedProducts.map((f) => `${f.name}: ${f.reason}`).slice(0, 3).join(' · ')
            : '';
        notify(
          cfInvalidKey
            ? 'Clé incorrecte'
            : failedReason ||
                dualRes.cloudflare.error ||
                dualRes.supabase.error ||
                `نجح: 0 · فشل: ${publishedProductsList.length}`,
          false
        );
      }
    } finally {
      setIsRepublishingAll(false);
    }
  };

  const handleConfirmUnpublish = async () => {
    if (!pendingUnpublishProduct || isUnpublishingProduct) return;
    const targetProduct = pendingUnpublishProduct;
    setIsUnpublishingProduct(true);
    try {
      const res = await unpublishProductFromWeb(targetProduct.id);
      if (!res.cloudSynced) {
        playSound('error');
        notify(
          isAr
            ? `فشل إخفاء المنتوج سحابياً: ${res.error || 'خطأ غير معروف'}`
            : `Failed to hide product: ${res.error || 'Unknown error'}`,
          false
        );
        return;
      }
      playSound('click');
      notify(
        isAr
          ? 'تم إخفاء المنتوج من الموقع بنجاح (Supabase + Cloudflare)'
          : 'Hidden from website (Supabase + Cloudflare)'
      );
      setPendingUnpublishProduct(null);
    } catch {
      notify(isAr ? 'تعذر حذف السلعة من الموقع' : 'Failed to remove from website', false);
    } finally {
      setIsUnpublishingProduct(false);
    }
  };

  const cardContent = (
    <section
      dir={isAr ? 'rtl' : 'ltr'}
      className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-stone-100 dark:border-slate-800 pb-3">
        <div className="flex items-center gap-3 min-w-0">
          {mode === 'page' && onBack && (
            <button
              type="button"
              onClick={onBack}
              className="px-3 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-extrabold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
            >
              {isAr ? (
                <ArrowRight className="w-4 h-4 text-orange-400 shrink-0" />
              ) : (
                <ArrowLeft className="w-4 h-4 text-orange-400 shrink-0" />
              )}
              <span>{isAr ? 'رجوع' : 'Back'}</span>
            </button>
          )}
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Globe className="w-4 h-4 text-orange-500 shrink-0" />
              <span>
                {mode === 'page'
                  ? isAr
                    ? `المنشورة (${publishedProductsList.length})`
                    : `Published (${publishedProductsList.length})`
                  : isAr
                  ? `السلع المنشورة حالياً في الموقع (${publishedProductsList.length})`
                  : `Currently Published on Website (${publishedProductsList.length})`}
              </span>
              {isSyncingPublishedFromWeb && (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-orange-500 shrink-0" />
              )}
            </h2>
            <p className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
              {isAr
                ? 'المنتجات المنشورة فقط — بدل الصورة من الهاتف أو الكاميرا أو ألغِ السلعة من الموقع.'
                : 'Published items only — update photo or remove from website.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            disabled={isRepublishingAll || publishedProductsList.length === 0}
            onClick={() => void handleRepublishAllToCloudflare()}
            className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-extrabold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {isRepublishingAll ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            <span>{isAr ? `إعادة نشر الكل (${publishedProductsList.length})` : `Republish All (${publishedProductsList.length})`}</span>
          </button>

          <button
            type="button"
            disabled={isSyncingPublishedFromWeb}
            onClick={() => void refreshPublishedCatalogFromWebsite()}
            title={isAr ? 'تحديث من الموقع' : 'Sync from website'}
            className="px-3 py-2 rounded-xl bg-stone-100 dark:bg-slate-800 hover:bg-stone-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-orange-500 ${isSyncingPublishedFromWeb ? 'animate-spin' : ''}`} />
            <span>{isAr ? 'مزامنة' : 'Sync'}</span>
          </button>

          <button
            type="button"
            onClick={() => openExternalLinkSafely(liveWebsiteUrl)}
            className="px-3.5 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 dark:bg-orange-500 dark:hover:bg-orange-600 text-xs font-extrabold text-white flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5 text-orange-400 dark:text-white" />
            <span dir="ltr">kadi-pos-website-v2.vercel.app</span>
          </button>

          {onOpenPreview && (
            <button
              type="button"
              onClick={onOpenPreview}
              className="px-3.5 py-2 rounded-xl bg-stone-100 dark:bg-slate-800 hover:bg-stone-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-orange-500" />
              <span>{isAr ? 'معاينة هنا' : 'Preview'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Clear Missing Cloudinary Env Error */}
      {cloudinaryConfigLoaded && !cloudinaryEnvStatus.isReady && (
        <div
          role="alert"
          className="px-3.5 py-2.5 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 text-xs font-bold flex items-start gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <span>
            {isAr ? cloudinaryEnvStatus.errorMessageAr : cloudinaryEnvStatus.errorMessageEn}
          </span>
        </div>
      )}

      {/* Standalone Toast (only when parent did not pass onNotify) */}
      {localToast && (
        <div
          className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 ${
            localToast.ok
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-200'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{localToast.text}</span>
        </div>
      )}

      {/* Product Cards */}
      {publishedProductsList.length === 0 ? (
        <div className="py-8 text-center text-xs text-stone-500 dark:text-slate-400">
          {isAr
            ? 'مازال ما نشرت حتى سلعة من هنا — سكاني أو اختار سلعة لفوق وضغط على "نشر".'
            : 'No products published yet. Select an item above and click Publish.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {publishedProductsList.map((prod) => {
            const isUploadingPhoto = compressingProductId === prod.id;
            const inputBase = `published-photo-${prod.id}`;
            return (
              <div
                key={prod.id}
                className="p-3 rounded-xl bg-stone-50 dark:bg-slate-800/70 border border-stone-200 dark:border-slate-700 flex flex-col justify-between gap-2.5"
              >
                <button
                  type="button"
                  onClick={() => onSelectProduct?.(prod)}
                  className="flex items-center gap-2.5 min-w-0 w-full text-start cursor-pointer"
                >
                  <div className="relative w-14 h-14 rounded-xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 overflow-hidden shrink-0 flex items-center justify-center">
                    <img
                      src={(prod.image_url || prod.imageUrl || prod.image || prod.imageBase64 || '').trim() || '/no-image.png'}
                      alt={prod.name}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      onError={(e) => {
                        const target = e.currentTarget;
                        if (!target.dataset.fallbackApplied) {
                          target.dataset.fallbackApplied = '1';
                          target.src = '/no-image.png';
                        }
                      }}
                      className="w-full h-full object-cover"
                    />
                    {isUploadingPhoto && (
                      <div className="absolute inset-0 bg-slate-950/60 flex items-center justify-center">
                        <Loader2 className="w-4 h-4 animate-spin text-orange-400" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                      {prod.name}
                    </div>
                    <div className="text-xs font-mono font-black tabular-nums text-orange-600 dark:text-orange-400 mt-0.5 flex items-center gap-2">
                      <span>{Number(prod.price || 0).toFixed(2)} {currencySymbol}</span>
                      {getProductSoldCount(prod) > 0 && (
                        <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400">
                          · {getProductSoldCount(prod)} {isAr ? 'مبيع' : 'sold'}
                        </span>
                      )}
                    </div>
                  </div>
                </button>

                {/* Inline Camera / Phone Gallery / Remove from Website Buttons */}
                <div className="pt-2 border-t border-stone-200/80 dark:border-slate-700/80 space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <div className="relative overflow-hidden flex-1 py-1.5 px-2 rounded-lg bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-700 hover:border-orange-500 text-[11px] font-extrabold text-slate-800 dark:text-slate-100 flex items-center justify-center gap-1 cursor-pointer">
                      <Upload className="w-3 h-3 text-orange-500 shrink-0" />
                      <span className="truncate">{isAr ? 'بدل الصورة · الهاتف' : 'Photo · Phone'}</span>
                      <input
                        id={`${inputBase}-gallery`}
                        type="file"
                        disabled={isUploadingPhoto}
                        aria-label={isAr ? `بدل صورة ${prod.name} من الهاتف` : `Change ${prod.name} photo from phone`}
                        accept={SAFE_RASTER_IMAGE_ACCEPT}
                        onClick={(e) => {
                          e.currentTarget.value = '';
                        }}
                        onChange={(e) => void handlePhotoUpload(prod.id, e)}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10 disabled:cursor-not-allowed"
                      />
                    </div>

                    <div className="relative overflow-hidden flex-1 py-1.5 px-2 rounded-lg bg-slate-950 hover:bg-slate-800 dark:bg-orange-500 dark:hover:bg-orange-600 text-white text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer">
                      <Camera className="w-3 h-3 text-orange-400 dark:text-white shrink-0" />
                      <span className="truncate">{isAr ? 'كاميرا' : 'Camera'}</span>
                      <input
                        id={`${inputBase}-cam`}
                        type="file"
                        disabled={isUploadingPhoto}
                        aria-label={isAr ? `بدل صورة ${prod.name} بالكاميرا` : `Capture ${prod.name} photo`}
                        accept={SAFE_RASTER_IMAGE_ACCEPT}
                        capture="environment"
                        onClick={(e) => {
                          e.currentTarget.value = '';
                        }}
                        onChange={(e) => void handlePhotoUpload(prod.id, e)}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10 disabled:cursor-not-allowed"
                      />
                    </div>
                  </div>

                  {(() => {
                    const retryEntry = imageRetryQueue.find((q) => q.productId === prod.id);
                    if (!retryEntry) return null;
                    const isRetrying = retryingProductId === prod.id;
                    return (
                      <button
                        type="button"
                        disabled={isRetrying}
                        onClick={() => void handleRetryImageOnly(prod, retryEntry)}
                        className="w-full py-1.5 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                        title={retryEntry.reason}
                      >
                        {isRetrying ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        ) : (
                          <Upload className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>{isAr ? 'إعادة رفع الصورة فقط' : 'Retry image only'}</span>
                      </button>
                    );
                  })()}

                  {(() => {
                    const isBest = isProductManualBestseller(prod);
                    const isBusy = togglingBestsellerId === prod.id;
                    return (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          const nextVal = !isBest;
                          setTogglingBestsellerId(prod.id);
                          try {
                            await updateProductAndSync(prod.id, {
                              isBestseller: nextVal,
                              is_bestseller: nextVal
                            });
                            const sbRes = await setProductBestsellerInSupabase(prod.id, nextVal);
                            if (sbRes.success) {
                              playSound('click');
                              notify(
                                nextVal
                                  ? isAr
                                    ? `تمت إضافة "${prod.name}" للأكثر مبيعاً`
                                    : `Added "${prod.name}" to Bestsellers`
                                  : isAr
                                  ? `تم حذف "${prod.name}" من الأكثر مبيعاً`
                                  : `Removed "${prod.name}" from Bestsellers`,
                                true
                              );
                            } else {
                              notify(
                                isAr
                                  ? `تعذر تحديث الأكثر مبيعاً في Supabase: ${sbRes.error || 'خطأ'}`
                                  : `Failed to update bestseller in Supabase: ${sbRes.error || 'Error'}`,
                                false
                              );
                            }
                          } finally {
                            setTogglingBestsellerId(null);
                          }
                        }}
                        className={`w-full py-1.5 px-2.5 rounded-lg border text-[11px] font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 ${
                          isBest
                            ? 'bg-amber-500 hover:bg-amber-600 border-amber-500 text-white'
                            : 'bg-amber-50/70 dark:bg-amber-950/30 hover:bg-amber-100 dark:hover:bg-amber-950/60 border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-300'
                        }`}
                      >
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        ) : (
                          <Star className={`w-3.5 h-3.5 shrink-0 ${isBest ? 'fill-white' : 'text-amber-500'}`} />
                        )}
                        <span>
                          {isBest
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

                  <button
                    type="button"
                    onClick={() => setPendingUnpublishProduct(prod)}
                    title={isAr ? 'إخفاء من الموقع' : 'Hide from website'}
                    aria-label={isAr ? `إخفاء ${prod.name} من الموقع` : `Hide ${prod.name} from website`}
                    className="w-full py-1.5 px-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/70 border border-amber-200 dark:border-amber-900/60 text-[11px] font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{isAr ? 'إخفاء من الموقع' : 'Hide from website'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* In-App Confirmation Dialog (Replaces window.confirm for Android WebView compatibility) */}
      {pendingUnpublishProduct && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          onClick={() => {
            if (!isUnpublishingProduct) setPendingUnpublishProduct(null);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 shadow-lg p-5 space-y-4"
          >
            <div className="space-y-1.5">
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                {isAr ? 'إخفاء من الموقع' : 'Hide from Website'}
              </h3>
              <p className="text-xs sm:text-sm text-stone-600 dark:text-slate-300 leading-relaxed">
                {isAr
                  ? `واش بغيتي تخفي "${pendingUnpublishProduct.name}" من الموقع؟ (غتبقى مسجلة في التطبيق)`
                  : `Are you sure you want to hide "${pendingUnpublishProduct.name}" from the website?`}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isUnpublishingProduct}
                onClick={() => setPendingUnpublishProduct(null)}
                className="px-4 py-2 rounded-xl bg-stone-100 dark:bg-slate-800 hover:bg-stone-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer disabled:opacity-50"
              >
                {isAr ? 'لا' : 'No'}
              </button>
              <button
                type="button"
                disabled={isUnpublishingProduct}
                onClick={() => void handleConfirmUnpublish()}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                {isUnpublishingProduct && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{isAr ? 'آه، أخفيها' : 'Yes, hide'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );

  if (mode === 'page') {
    return (
      <div className="flex-1 h-full overflow-y-auto bg-stone-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 pb-24 lg:pb-10">
          {cardContent}
        </div>
      </div>
    );
  }

  return cardContent;
}

export default PublishedScreen;
