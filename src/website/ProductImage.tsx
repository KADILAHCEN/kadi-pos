import React, { useEffect, useState } from 'react';
import {
  getCanonicalCloudinaryUrl,
  optimizeCloudinaryThumbnailUrl,
  resolveCloudinaryImageUrl
} from '../utils/productImages';

export const NO_IMAGE_FALLBACK_SRC = '/no-image.png';

export function resolveProductImageSrc(src?: string, hasError = false): string {
  const resolved = resolveCloudinaryImageUrl(src);
  if (!resolved || hasError) {
    return NO_IMAGE_FALLBACK_SRC;
  }
  return resolved;
}

interface ProductImageProps {
  src?: string;
  alt: string;
  accentColor?: string;
  className?: string;
  maxWidth?: number;
}

export const ProductImage: React.FC<ProductImageProps> = ({
  src,
  alt,
  accentColor,
  className = '',
  maxWidth = 400
}) => {
  const rawSrc = (src || '').trim();
  const resolvedUrl = resolveCloudinaryImageUrl(rawSrc);
  const optimizedSrc = resolvedUrl ? optimizeCloudinaryThumbnailUrl(resolvedUrl, maxWidth) : '';
  const canonicalSrc = resolvedUrl ? getCanonicalCloudinaryUrl(resolvedUrl) : '';

  // Deduplicated fallback chain: optimized -> raw unmodified -> canonical untransformed -> /no-image.png
  const candidateUrls = Array.from(
    new Set([optimizedSrc, resolvedUrl, canonicalSrc].filter(Boolean))
  );
  const [stage, setStage] = useState(0);

  useEffect(() => {
    setStage(0);
    if (!resolvedUrl) {
      console.warn('[ProductImage] Empty or invalid Cloudinary image_url:', {
        product: alt || '(unnamed)',
        rawSrc: rawSrc || '(empty)'
      });
    }
  }, [resolvedUrl, rawSrc, alt]);

  const activeSrc = stage < candidateUrls.length ? candidateUrls[stage] : '';

  if (activeSrc) {
    return (
      <img
        src={activeSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        decoding="async"
        onError={() => {
          console.error('[ProductImage] Failed to load image:', {
            product: alt || '(unnamed)',
            rawSrc,
            failedUrl: activeSrc,
            stage
          });
          setStage((prev) => prev + 1);
        }}
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  return (
    <div
      className={`relative w-full h-full overflow-hidden bg-slate-100 dark:bg-slate-800 flex items-center justify-center ${className}`}
      style={accentColor ? { borderBottom: `2px solid ${accentColor}` } : undefined}
    >
      <img
        src={NO_IMAGE_FALLBACK_SRC}
        alt={alt || 'no-image'}
        loading="lazy"
        decoding="async"
        className="w-full h-full object-cover"
      />
    </div>
  );
};
