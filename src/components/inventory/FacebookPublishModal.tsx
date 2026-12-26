import React, { useEffect, useState } from 'react';
import {
  Facebook,
  X,
  Copy,
  Check,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  Download,
  RotateCcw,
  Settings,
  ImageOff,
  Clock
} from 'lucide-react';
import { Product } from '../../types';
import { usePos } from '../../context/PosContext';
import { ProductImageThumb } from '../pos/ProductImageThumb';
import { resolveProductImageUrl } from '../../utils/productImages';
import { getMemoryCachedProductImage, loadCachedProductImageFromIDB } from '../../utils/storage';
import {
  DEFAULT_FACEBOOK_PAGE_NAME,
  FACEBOOK_POST_TYPE_OPTIONS,
  FacebookPostType,
  FacebookPublishRecord,
  buildFacebookPostText,
  formatFacebookPublishDate,
  getEffectiveFacebookPageUrl,
  hasValidFacebookPublishPrice,
  isProductZeroStock,
  recordFacebookPublish,
  removeFacebookPublishForProduct
} from '../../utils/facebookPublishUtils';

interface FacebookPublishModalProps {
  product: Product | null;
  lastPublishRecord: FacebookPublishRecord | null;
  onClose: () => void;
  onPublished: (record: FacebookPublishRecord) => void;
  onUnpublished?: (productId: string, productName: string) => void;
  onOpenSettings?: () => void;
}

export const FacebookPublishModal: React.FC<FacebookPublishModalProps> = ({
  product,
  lastPublishRecord,
  onClose,
  onPublished,
  onUnpublished,
  onOpenSettings
}) => {
  const { settings, language } = usePos();
  const isAr = language === 'ar';

  const [postType, setPostType] = useState<FacebookPostType>('new_arrival');
  const [postText, setPostText] = useState<string>('');
  const [isTextEdited, setIsTextEdited] = useState<boolean>(false);
  const [zeroStockConfirmed, setZeroStockConfirmed] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [missingUrlNotice, setMissingUrlNotice] = useState<boolean>(false);
  const [downloadableSrc, setDownloadableSrc] = useState<string>('');
  const [downloadingImage, setDownloadingImage] = useState<boolean>(false);

  useEffect(() => {
    if (!product) return;
    setPostType('new_arrival');
    setPostText(buildFacebookPostText(product, 'new_arrival'));
    setIsTextEdited(false);
    setZeroStockConfirmed(false);
    setCopied(false);
    setCopyError(null);
    setMissingUrlNotice(false);
  }, [product?.id]);

  // Resolve local/cached image source for optional image download (never re-uploads to Cloudinary)
  useEffect(() => {
    if (!product) {
      setDownloadableSrc('');
      return;
    }
    let active = true;
    const raw = resolveProductImageUrl(product.image);
    const immediate = getMemoryCachedProductImage(product.id, raw);
    if (immediate) {
      setDownloadableSrc(immediate);
      return;
    }
    if (raw && /^data:image\//i.test(raw)) {
      setDownloadableSrc(raw);
      return;
    }
    setDownloadableSrc(raw || '');
    void loadCachedProductImageFromIDB(product.id, raw).then((idbSrc) => {
      if (active && idbSrc) {
        setDownloadableSrc(idbSrc);
      }
    });
    return () => {
      active = false;
    };
  }, [product?.id, product?.image]);

  if (!product) return null;

  const priceValid = hasValidFacebookPublishPrice(product);
  const zeroStock = isProductZeroStock(product);
  const isBlocked = !priceValid || (zeroStock && !zeroStockConfirmed);

  const effectiveFbUrl = getEffectiveFacebookPageUrl(settings.facebookPageUrl);
  const hasValidFbUrl = Boolean(effectiveFbUrl);

  const handleSelectPostType = (nextType: FacebookPostType) => {
    setPostType(nextType);
    setPostText(buildFacebookPostText(product, nextType));
    setIsTextEdited(false);
    setCopied(false);
  };

  const handleResetTemplate = () => {
    setPostText(buildFacebookPostText(product, postType));
    setIsTextEdited(false);
    setCopied(false);
  };

  const handleCopyText = async () => {
    if (isBlocked) return;
    setCopyError(null);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(postText);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = postText;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 3000);
    } catch {
      setCopyError(isAr ? 'تعذّر النسخ تلقائياً. انسخ النص يدوياً من المربع.' : 'Could not copy automatically. Copy manually from the box.');
    }
  };

  const handleDownloadImage = async () => {
    if (!downloadableSrc || downloadingImage) return;
    setDownloadingImage(true);
    try {
      const safeName = (product.name || 'product').replace(/[^\w\u0600-\u06FF-]+/g, '_').slice(0, 40);
      if (/^data:image\//i.test(downloadableSrc)) {
        const a = document.createElement('a');
        a.href = downloadableSrc;
        a.download = `${safeName}.jpg`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      } else {
        const res = await fetch(downloadableSrc);
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${safeName}.jpg`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
    } catch {
      // Fallback: silent no-op if CORS blocks cross-origin download
    } finally {
      setDownloadingImage(false);
    }
  };

  const handleConfirmPublished = () => {
    if (isBlocked) return;
    const saved = recordFacebookPublish(product, postType);
    onPublished(saved);
    onClose();
  };

  const hasImage = Boolean(downloadableSrc || product.image);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div
        className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-4 sm:p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Facebook className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                {isAr ? `نشر في الصفحة: ${DEFAULT_FACEBOOK_PAGE_NAME}` : `Publish to ${DEFAULT_FACEBOOK_PAGE_NAME}`}
              </h3>
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400 truncate">
                {product.name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
            aria-label={isAr ? 'إغلاق' : 'Close'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Previous Publish Warning */}
        {lastPublishRecord && (
          <div className="px-3.5 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
            <Clock className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            <div className="min-w-0">
              <p className="font-black">
                {isAr ? 'تم نشر هاد المنتج في فيسبوك من قبل' : 'Previously published to Facebook'}
              </p>
              <p className="text-[11px] opacity-90 mt-0.5 break-words">
                {isAr
                  ? `آخر نشر: ${formatFacebookPublishDate(lastPublishRecord.publishedAt, true)} (${lastPublishRecord.postTypeLabel}) — تأكد ما تعاودش تنشرو بالغلط.`
                  : `Last published: ${formatFacebookPublishDate(lastPublishRecord.publishedAt, false)} (${lastPublishRecord.postTypeLabel})`}
              </p>
            </div>
          </div>
        )}

        {/* HARD BLOCK: Price empty or 0 */}
        {!priceValid && (
          <div className="px-3.5 py-3 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 text-xs font-bold text-rose-900 dark:text-rose-200 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <div className="space-y-0.5">
              <p className="font-black">
                {isAr ? 'ممنوع النشر: ثمن المنتج فارغ أو 0 درهم' : 'Cannot publish: product price is missing or 0'}
              </p>
              <p className="text-[11px] opacity-90">
                {isAr
                  ? 'عدّل ثمن البيع ديال المنتج فالمخزون أولاً، عاد ارجع لنشرو في فيسبوك.'
                  : 'Update the selling price in Inventory first, then return to publish.'}
              </p>
            </div>
          </div>
        )}

        {/* WARNING: Zero stock requires explicit confirmation */}
        {priceValid && zeroStock && (
          <div className="px-3.5 py-3 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-xs font-bold text-amber-900 dark:text-amber-200 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <div className="space-y-0.5">
                <p className="font-black">
                  {isAr ? 'تنبيه: مخزون هاد المنتج هو 0 حالياً' : 'Warning: this product has 0 stock'}
                </p>
                <p className="text-[11px] opacity-90">
                  {isAr
                    ? 'المنتج نافذ من المخزون. تأكد قبل ما تنشرو باش ما يطلبوهش الزبائن وما يلقاوهش.'
                    : 'This product is out of stock. Confirm before posting.'}
                </p>
              </div>
            </div>
            <label className="flex items-center gap-2 cursor-pointer select-none pt-1 border-t border-amber-200/80 dark:border-amber-800/70">
              <input
                type="checkbox"
                checked={zeroStockConfirmed}
                onChange={(e) => setZeroStockConfirmed(e.target.checked)}
                className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 border-amber-400"
              />
              <span className="text-xs font-black">
                {isAr ? 'أفهم أن المخزون 0 وأريد المتابعة للنشر' : 'I understand stock is 0 and want to continue'}
              </span>
            </label>
          </div>
        )}

        {/* Product Image Preview */}
        <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3 flex items-center gap-3">
          <div className="w-20 h-20 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shrink-0 flex items-center justify-center">
            {hasImage ? (
              <ProductImageThumb
                src={product.image}
                productId={product.id}
                alt={product.name}
                color={product.color || '#2563eb'}
                fallbackText={product.name.slice(0, 2)}
                className="w-full h-full object-cover"
                lazy={false}
                maxWidth={600}
              />
            ) : (
              <ImageOff className="w-6 h-6 text-slate-400" />
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-xs font-black text-slate-900 dark:text-white truncate">
              {product.name}
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              <span>
                {isAr ? 'الثمن:' : 'Price:'}{' '}
                <strong className={priceValid ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'}>
                  {priceValid ? `${product.price} ${isAr ? 'درهم' : 'MAD'}` : isAr ? 'غير محدد' : 'Missing'}
                </strong>
              </span>
              <span>
                {isAr ? 'المخزون:' : 'Stock:'}{' '}
                <strong className={zeroStock ? 'text-amber-700 dark:text-amber-400' : 'text-slate-800 dark:text-slate-100'}>
                  {product.stock ?? 0}
                </strong>
              </span>
            </div>
            {hasImage ? (
              <button
                type="button"
                onClick={() => void handleDownloadImage()}
                disabled={downloadingImage}
                className="mt-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-extrabold text-slate-700 dark:text-slate-200 hover:bg-slate-100 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3 h-3" />
                <span>{isAr ? 'تحميل الصورة لإرفاقها' : 'Download image'}</span>
              </button>
            ) : (
              <p className="text-[11px] text-slate-400">
                {isAr ? 'لا توجد صورة لهذا المنتج' : 'No image for this product'}
              </p>
            )}
          </div>
        </div>

        {/* Post Type Selector */}
        <div className="space-y-2">
          <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
            {isAr ? 'نوع المنشور' : 'Post Type'}
          </label>
          <div className="grid grid-cols-2 gap-2">
            {FACEBOOK_POST_TYPE_OPTIONS.map((opt) => {
              const active = postType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectPostType(opt.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-extrabold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {isAr ? opt.label : opt.labelEn}
                </button>
              );
            })}
          </div>
        </div>

        {/* Editable Post Text */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
              {isAr ? 'النص الجاهز (قابل للتعديل)' : 'Ready Post Text (editable)'}
            </label>
            {isTextEdited && (
              <button
                type="button"
                onClick={handleResetTemplate}
                className="text-[11px] font-bold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{isAr ? 'رجوع للقالب' : 'Reset template'}</span>
              </button>
            )}
          </div>
          <textarea
            rows={6}
            value={postText}
            onChange={(e) => {
              setPostText(e.target.value);
              setIsTextEdited(true);
              if (copied) setCopied(false);
            }}
            className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-bold leading-relaxed text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-600 resize-y"
          />
        </div>

        {copyError && (
          <p className="text-[11px] font-bold text-rose-600">{copyError}</p>
        )}

        {copied && (
          <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{isAr ? 'تم نسخ النص بنجاح. دابا افتح فيسبوك والصق النص وأرفق الصورة.' : 'Text copied! Now open Facebook, paste, and attach the image.'}</span>
          </div>
        )}

        {missingUrlNotice && !hasValidFbUrl && (
          <div className="px-3 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-bold text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
            <span>
              {isAr
                ? 'ما زال ما حفظتيش رابط صفحة فيسبوك فالإعدادات.'
                : 'No Facebook Page URL saved in Settings yet.'}
            </span>
            {onOpenSettings && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="px-2.5 py-1 rounded-lg bg-amber-600 text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
              >
                <Settings className="w-3 h-3" />
                <span>{isAr ? 'افتح الإعدادات' : 'Open Settings'}</span>
              </button>
            )}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            disabled={isBlocked}
            onClick={() => void handleCopyText()}
            className="flex-1 min-w-[110px] px-3.5 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-black inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400 dark:text-emerald-600" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ النص' : 'Copy Text'}</span>
          </button>

          {hasValidFbUrl && !isBlocked ? (
            <a
              href={effectiveFbUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => void handleCopyText()}
              className="flex-1 min-w-[115px] px-3.5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black inline-flex items-center justify-center gap-1.5"
            >
              <ExternalLink className="w-4 h-4" />
              <span>{isAr ? 'فتح فيسبوك' : 'Open Facebook'}</span>
            </a>
          ) : (
            <button
              type="button"
              disabled={isBlocked}
              onClick={() => setMissingUrlNotice(true)}
              className="flex-1 min-w-[115px] px-3.5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <ExternalLink className="w-4 h-4" />
              <span>{isAr ? 'فتح فيسبوك' : 'Open Facebook'}</span>
            </button>
          )}

          {lastPublishRecord && (
            <a
              href={effectiveFbUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                removeFacebookPublishForProduct(product.id);
                if (onUnpublished) onUnpublished(product.id, product.name);
                onClose();
              }}
              className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 text-rose-700 dark:text-rose-200 border border-rose-200 dark:border-rose-800 text-xs font-black inline-flex items-center justify-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{isAr ? 'إلغاء من الصفحة' : 'Remove from Page'}</span>
            </a>
          )}

          <button
            type="button"
            disabled={isBlocked}
            onClick={handleConfirmPublished}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{isAr ? 'تم النشر' : 'Mark Published'}</span>
          </button>
        </div>

        <p className="text-[11px] text-center text-slate-400">
          {isAr
            ? `اضغط «فتح فيسبوك» باش يتنسخ النص وتتفتح صفحة «${DEFAULT_FACEBOOK_PAGE_NAME}»، أرفق الصورة ثم اضغط نشر، ورجع ضغط «تم النشر».`
            : `Tap "Open Facebook" to copy text & open ${DEFAULT_FACEBOOK_PAGE_NAME}, attach the image and post, then tap "Mark Published".`}
        </p>
      </div>
    </div>
  );
};
