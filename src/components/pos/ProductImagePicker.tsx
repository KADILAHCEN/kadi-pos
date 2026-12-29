import React, { useId, useRef, useState } from 'react';
import { AlertTriangle, Image as ImageIcon, Loader2, RefreshCw, Smartphone, Upload, X } from 'lucide-react';
import { ProductImageThumb } from './ProductImageThumb';
import {
  compressImageDataUrl,
  MAX_PRODUCT_IMAGE_BYTES,
  MAX_PRODUCT_IMAGE_DIM,
  SAFE_RASTER_IMAGE_ACCEPT
} from '../../utils/imageUtils';
import {
  type SafeProductImageUploadResult,
  uploadAnyProductImageSafe
} from '../../utils/cloudinaryUpload';
import { saveCachedProductImageToIDB } from '../../utils/storage';

export interface ProductImagePickerProps {
  imageSrc: string;
  productId?: string;
  barcode?: string;
  productName?: string;
  color?: string;
  isAr?: boolean;
  slotSuffix?: string;
  slotNumber?: number | string;
  titleLabel?: string;
  subtitle?: string;
  compact?: boolean;
  onUploadingChange?: (uploading: boolean) => void;
  onImageChange: (nextImageUrl: string, meta?: SafeProductImageUploadResult) => void;
  onClearImage: () => void;
  fallbackIcon?: React.ReactNode;
  galleryInputId?: string;
  cameraInputId?: string;
}

export const ProductImagePicker: React.FC<ProductImagePickerProps> = ({
  imageSrc,
  productId,
  barcode,
  productName,
  color = '#059669',
  isAr = true,
  slotSuffix,
  slotNumber,
  titleLabel,
  subtitle,
  compact = false,
  onUploadingChange,
  onImageChange,
  onClearImage,
  fallbackIcon,
  galleryInputId,
  cameraInputId
}) => {
  const reactUid = useId();
  const resolvedGalleryInputId = galleryInputId || `kadi-product-gallery-upload-${reactUid}`;
  const resolvedCameraInputId = cameraInputId || `kadi-product-camera-upload-${reactUid}`;
  const isPrimarySlot = !slotSuffix || slotSuffix === 'box' || slotSuffix === 'slot_1';
  const [isUploading, setIsUploading] = useState(false);
  const [uploadSizeKb, setUploadSizeKb] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const lastFileRef = useRef<File | null>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const handleSelectedFile = async (file?: File | null) => {
    if (!file) return;
    lastFileRef.current = file;

    setIsUploading(true);
    setUploadError(null);
    onUploadingChange?.(true);

    try {
      const result = await uploadAnyProductImageSafe({
        fileOrDataUrl: file,
        barcode: barcode?.trim() || undefined,
        productId: productId || `prod-${Date.now()}`,
        previousImageUrl: isPrimarySlot ? imageSrc || undefined : undefined,
        slotSuffix: slotSuffix || 'slot_1'
      });

      const resolvedUrl = result.cloudUrl || result.previewDataUrl || result.displayUrl;
      if (result.byteLength > 0) {
        setUploadSizeKb(Math.max(1, Math.round(result.byteLength / 1024)));
      } else {
        setUploadSizeKb(null);
      }

      if (result.uploadedToCloud && result.cloudUrl) {
        setUploadError(null);
        lastFileRef.current = null;
      } else if (result.uploadError) {
        setUploadError(result.uploadError);
      }

      if (result.previewDataUrl && result.previewDataUrl.startsWith('data:image/')) {
        void saveCachedProductImageToIDB({
          productId: isPrimarySlot ? productId : undefined,
          sourceUrl: result.cloudUrl,
          dataUrl: result.previewDataUrl
        });
      }

      if (resolvedUrl && !resolvedUrl.startsWith('blob:')) {
        onImageChange(resolvedUrl, result);
      } else {
        // Ensure a persistent data:image URL rather than an ephemeral blob: URL
        const objUrl =
          resolvedUrl && resolvedUrl.startsWith('blob:')
            ? resolvedUrl
            : typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
            ? URL.createObjectURL(file)
            : '';
        let fallbackDataUrl = '';
        if (objUrl) {
          try {
            fallbackDataUrl = await compressImageDataUrl(
              objUrl,
              MAX_PRODUCT_IMAGE_DIM,
              MAX_PRODUCT_IMAGE_DIM,
              0.65,
              MAX_PRODUCT_IMAGE_BYTES
            );
          } catch {
            fallbackDataUrl = '';
          } finally {
            if (!resolvedUrl && objUrl.startsWith('blob:')) {
              URL.revokeObjectURL(objUrl);
            }
          }
        }
        if (!fallbackDataUrl && typeof FileReader !== 'undefined') {
          fallbackDataUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
            reader.onerror = () => resolve('');
            reader.readAsDataURL(file);
          });
        }
        if (fallbackDataUrl) {
          void saveCachedProductImageToIDB({
            productId: isPrimarySlot ? productId : undefined,
            dataUrl: fallbackDataUrl
          });
          onImageChange(fallbackDataUrl, result);
        } else if (resolvedUrl) {
          onImageChange(resolvedUrl, result);
        }
      }
    } finally {
      setIsUploading(false);
      onUploadingChange?.(false);
      if (galleryInputRef.current) galleryInputRef.current.value = '';
      if (cameraInputRef.current) cameraInputRef.current.value = '';
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleSelectedFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      void handleSelectedFile(file);
    }
  };

  return (
    <div
      className={`p-3 rounded-2xl border transition-colors ${
        isDragging
          ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-500'
          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
    >
      {titleLabel && (
        <div className="mb-2.5 flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-700/70">
          <div className="flex items-center gap-2 min-w-0">
            {slotNumber !== undefined && (
              <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[11px] font-black flex items-center justify-center shrink-0">
                {slotNumber}
              </span>
            )}
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                {titleLabel}
              </div>
              {subtitle && (
                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  {subtitle}
                </div>
              )}
            </div>
          </div>
          {imageSrc && !isUploading && (
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 ${
                uploadError || imageSrc.startsWith('data:image/')
                  ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                  : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              {uploadError || imageSrc.startsWith('data:image/')
                ? isAr
                  ? 'محلية فقط'
                  : 'Local only'
                : isAr
                ? 'مرفوعة'
                : 'Ready'}
            </span>
          )}
        </div>
      )}

      <div className="flex items-center gap-3">
        {/* Live Product Image Thumbnail */}
        <div
          className={`relative ${
            compact ? 'w-16 h-16' : 'w-20 h-20'
          } rounded-2xl overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 flex items-center justify-center`}
        >
          {isUploading ? (
            <div className="flex flex-col items-center justify-center gap-1 text-emerald-600 p-1">
              <Loader2 className="w-6 h-6 animate-spin" />
              <span className="text-[9px] font-bold leading-tight text-center">JPG</span>
            </div>
          ) : imageSrc ? (
            <ProductImageThumb
              src={imageSrc}
              productId={
                isPrimarySlot && imageSrc && !imageSrc.startsWith('data:image/')
                  ? productId
                  : undefined
              }
              alt={productName || titleLabel || 'Product photo'}
              color={color}
              fallbackIcon={fallbackIcon || <ImageIcon className="w-6 h-6 text-slate-400" />}
              className="w-full h-full object-cover"
            />
          ) : (
            <ImageIcon className="w-6 h-6 text-slate-400" />
          )}

          {imageSrc && !isUploading && (
            <button
              type="button"
              onClick={() => {
                setUploadSizeKb(null);
                setUploadError(null);
                lastFileRef.current = null;
                onClearImage();
              }}
              title={isAr ? 'حذف الصورة' : 'Remove photo'}
              aria-label={isAr ? 'حذف الصورة' : 'Remove photo'}
              className="absolute top-1 right-1 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center shadow hover:bg-rose-700 z-10"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Upload Actions */}
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200 truncate">
              {isUploading ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  <span>{isAr ? 'جاري رفع الصورة...' : 'Uploading image...'}</span>
                </span>
              ) : imageSrc ? (
                <span>{isAr ? 'تم تجهيز الصورة (JPG)' : 'Image ready (JPG)'}</span>
              ) : (
                <span>
                  {isAr
                    ? 'اختر أي صورة (JPG, PNG, WEBP, HEIC)'
                    : 'Choose image (JPG, PNG, WEBP, HEIC)'}
                </span>
              )}
            </div>

            {uploadSizeKb !== null && !isUploading && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 shrink-0">
                JPG {uploadSizeKb}KB
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label
              htmlFor={resolvedGalleryInputId}
              className={`relative overflow-hidden py-2 px-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer select-none ${
                isUploading ? 'opacity-60 pointer-events-none' : ''
              }`}
              title={isAr ? 'اختيار صورة من الهاتف أو الحاسوب' : 'Choose image from device'}
            >
              <Upload className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{isAr ? 'اختيار صورة' : 'Choose Photo'}</span>
              <input
                ref={galleryInputRef}
                id={resolvedGalleryInputId}
                type="file"
                aria-label={isAr ? 'اختيار صورة' : 'Choose image'}
                accept={SAFE_RASTER_IMAGE_ACCEPT}
                onClick={(e) => {
                  e.currentTarget.value = '';
                }}
                onChange={handleInputChange}
                className="sr-only"
              />
            </label>

            <label
              htmlFor={resolvedCameraInputId}
              className={`relative overflow-hidden py-2 px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer select-none ${
                isUploading ? 'opacity-60 pointer-events-none' : ''
              }`}
              title={isAr ? 'التقاط عبر كاميرا الهاتف' : 'Take photo with camera'}
            >
              <Smartphone className="w-4 h-4 shrink-0" />
              <span>{isAr ? 'كاميرا الهاتف' : 'Camera'}</span>
              <input
                ref={cameraInputRef}
                id={resolvedCameraInputId}
                type="file"
                aria-label={isAr ? 'التقاط صورة بالكاميرا' : 'Take photo with camera'}
                accept="image/*,.jpg,.jpeg,.png,.webp,.heic,.heif,.avif"
                capture="environment"
                onClick={(e) => {
                  e.currentTarget.value = '';
                }}
                onChange={handleInputChange}
                className="sr-only"
              />
            </label>
          </div>
        </div>
      </div>

      {isUploading && (
        <div
          role="status"
          aria-live="polite"
          className="mt-2 py-1.5 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center justify-center gap-2"
        >
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
          <span>{isAr ? 'جاري معالجة ورفع الصورة...' : 'Uploading image...'}</span>
        </div>
      )}

      {!isUploading && uploadError && (
        <div
          role="alert"
          className="mt-2 py-2 px-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-[11px] font-bold text-amber-800 dark:text-amber-200 flex items-start justify-between gap-2"
        >
          <div className="flex items-start gap-1.5 min-w-0">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <span className="break-words">{uploadError}</span>
          </div>
          {lastFileRef.current && (
            <button
              type="button"
              onClick={() => void handleSelectedFile(lastFileRef.current)}
              className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-bold cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>{isAr ? 'إعادة' : 'Retry'}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
