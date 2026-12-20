import React, { useEffect, useState } from 'react';
import { optimizeCloudinaryThumbnailUrl } from '../utils/productImages';

export const NO_IMAGE_FALLBACK_SRC = '/no-image.png';

export function resolveProductImageSrc(src?: string, hasError = false): string {
  const clean = (src || '').trim();
  if (!clean || hasError) {
    return NO_IMAGE_FALLBACK_SRC;
  }
  return clean;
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
  const [hasError, setHasError] = useState(false);
  const rawSrc = (src || '').trim();
  const cleanSrc = rawSrc ? optimizeCloudinaryThumbnailUrl(rawSrc, maxWidth) : '';

  useEffect(() => {
    setHasError(false);
  }, [cleanSrc]);

  const showRealImage = Boolean(cleanSrc) && !hasError;

  if (showRealImage) {
    return (
      <img
        src={cleanSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        loading={cleanSrc.startsWith('data:') ? 'eager' : 'lazy'}
        decoding="async"
        onError={() => setHasError(true)}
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

