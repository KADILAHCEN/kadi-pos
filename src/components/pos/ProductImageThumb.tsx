import React, { useEffect, useState } from 'react';
import { optimizeCloudinaryThumbnailUrl, resolveProductImageUrl } from '../../utils/productImages';
import {
  ensureProductImageCachedOffline,
  getMemoryCachedProductImage,
  loadCachedProductImageFromIDB
} from '../../utils/storage';

interface ProductImageThumbProps {
  src?: string | null;
  productId?: string;
  alt: string;
  color?: string;
  fallbackText?: string;
  fallbackIcon?: React.ReactNode;
  className?: string;
  fallbackClassName?: string;
  lazy?: boolean;
  maxWidth?: number;
}

/**
 * Offline-first product/category thumbnail that:
 * 1. Looks up IndexedDB phone storage FIRST (by productId or URL cache).
 * 2. Only falls back to internet URL when missing from IndexedDB, then downloads,
 *    compresses (<=300x300, <100KB), and caches in IndexedDB for future offline use.
 * 3. Falls back gracefully to the product's color badge & initials/icon if unavailable.
 */
export const ProductImageThumb: React.FC<ProductImageThumbProps> = ({
  src,
  productId,
  alt,
  color = '#059669',
  fallbackText,
  fallbackIcon,
  className = 'w-full h-full object-cover',
  fallbackClassName,
  lazy = true,
  maxWidth = 320
}) => {
  const rawResolvedSrc = resolveProductImageUrl(src);
  const resolvedSrc = rawResolvedSrc ? optimizeCloudinaryThumbnailUrl(rawResolvedSrc, maxWidth) : '';
  const initialLocalHit =
    getMemoryCachedProductImage(productId, rawResolvedSrc) ||
    getMemoryCachedProductImage(productId, resolvedSrc);
  const [cachedSrc, setCachedSrc] = useState<string | null>(initialLocalHit);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setFailedSrc(null);

    if (resolvedSrc && /^data:image\//i.test(resolvedSrc)) {
      setCachedSrc(resolvedSrc);
      return;
    }

    const immediate =
      getMemoryCachedProductImage(productId, rawResolvedSrc) ||
      getMemoryCachedProductImage(productId, resolvedSrc);
    if (immediate) {
      setCachedSrc(immediate);
      return;
    }

    setCachedSrc(null);

    if (!rawResolvedSrc && !productId) {
      return;
    }

    const lookupUrl = rawResolvedSrc || resolvedSrc;

    // Step 1: Always look in IndexedDB on the phone first
    void loadCachedProductImageFromIDB(productId, lookupUrl).then((idbImg) => {
      if (!active) return;
      if (idbImg) {
        setCachedSrc(idbImg);
        setFailedSrc(null);
        return;
      }

      // Step 2: Only fetch & compress from internet if not in IndexedDB
      if (lookupUrl && /^https?:\/\//i.test(lookupUrl)) {
        void ensureProductImageCachedOffline({ productId, src: lookupUrl }).then(
          (fetchedDataUrl) => {
            if (!active) return;
            if (fetchedDataUrl) {
              setCachedSrc(fetchedDataUrl);
              setFailedSrc(null);
            }
          }
        );
      }
    });

    return () => {
      active = false;
    };
  }, [productId, rawResolvedSrc, resolvedSrc]);

  // Retry automatically if network comes back after an offline failure
  useEffect(() => {
    if (!failedSrc || typeof window === 'undefined') return;
    const lookupUrl = rawResolvedSrc || resolvedSrc;
    const handleOnline = () => {
      setFailedSrc(null);
      if (lookupUrl && /^https?:\/\//i.test(lookupUrl)) {
        void ensureProductImageCachedOffline({ productId, src: lookupUrl }).then(
          (fetchedDataUrl) => {
            if (fetchedDataUrl) {
              setCachedSrc(fetchedDataUrl);
              setFailedSrc(null);
            }
          }
        );
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [failedSrc, productId, rawResolvedSrc, resolvedSrc]);

  const effectiveSrc = cachedSrc || resolvedSrc;

  if (!effectiveSrc || failedSrc === effectiveSrc) {
    const label = (fallbackText ?? alt ?? '??').trim().slice(0, 2);
    return (
      <div
        className={
          fallbackClassName ||
          `${className} flex items-center justify-center text-white font-bold select-none`
        }
        style={{ backgroundColor: color || '#059669' }}
        aria-label={alt}
      >
        {fallbackIcon || <span>{label}</span>}
      </div>
    );
  }

  return (
    <img
      src={effectiveSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={lazy ? 'lazy' : undefined}
      decoding="async"
      onError={() => {
        if (!/^data:image\//i.test(effectiveSrc)) {
          const fallbackMem =
            getMemoryCachedProductImage(productId, rawResolvedSrc) ||
            getMemoryCachedProductImage(productId, resolvedSrc);
          if (fallbackMem) {
            setCachedSrc(fallbackMem);
            setFailedSrc(null);
            return;
          }
          void loadCachedProductImageFromIDB(productId, rawResolvedSrc || resolvedSrc).then(
            (idbImg) => {
              if (idbImg) {
                setCachedSrc(idbImg);
                setFailedSrc(null);
              } else {
                setFailedSrc(effectiveSrc);
              }
            }
          );
          return;
        }
        setFailedSrc(effectiveSrc);
      }}
      className={className}
    />
  );
};
