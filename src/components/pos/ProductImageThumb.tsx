import React, { useState } from 'react';
import { resolveProductImageUrl } from '../../utils/productImages';

interface ProductImageThumbProps {
  src?: string | null;
  alt: string;
  color?: string;
  fallbackText?: string;
  fallbackIcon?: React.ReactNode;
  className?: string;
  fallbackClassName?: string;
  lazy?: boolean;
}

/**
 * Resilient product/category thumbnail that:
 * 1. Resolves legacy `/src/assets/images/...` paths into bundled Vite URLs.
 * 2. Falls back gracefully to the product's color badge & initials/icon if the image fails to load.
 */
export const ProductImageThumb: React.FC<ProductImageThumbProps> = ({
  src,
  alt,
  color = '#059669',
  fallbackText,
  fallbackIcon,
  className = 'w-full h-full object-cover',
  fallbackClassName,
  lazy = false
}) => {
  const resolvedSrc = resolveProductImageUrl(src);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!resolvedSrc || failedSrc === resolvedSrc) {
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
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={lazy ? 'lazy' : undefined}
      onError={() => setFailedSrc(resolvedSrc)}
      className={className}
    />
  );
};
