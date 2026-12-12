import React, { useEffect, useState } from 'react';
import { Package } from 'lucide-react';
import emptyShelfImg from '../assets/images/catalog_empty_shelf_1796573053200.jpg';

interface ProductImageProps {
  src?: string;
  alt: string;
  accentColor?: string;
  className?: string;
}

export const ProductImage: React.FC<ProductImageProps> = ({
  src,
  alt,
  accentColor,
  className = ''
}) => {
  const [hasError, setHasError] = useState(false);
  const cleanSrc = (src || '').trim();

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
        onError={() => setHasError(true)}
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  return (
    <div className={`relative w-full h-full overflow-hidden bg-stone-100 dark:bg-slate-800 ${className}`}>
      <img
        src={emptyShelfImg}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        className="w-full h-full object-cover opacity-55 dark:opacity-35"
      />
      <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center bg-gradient-to-t from-stone-900/55 via-stone-900/15 to-transparent">
        <div
          className="w-11 h-11 rounded-lg flex items-center justify-center mb-2 bg-white/90 dark:bg-slate-900/90 text-stone-700 dark:text-slate-200 border border-stone-200/80 dark:border-slate-700/80"
          style={accentColor ? { borderColor: accentColor } : undefined}
        >
          <Package className="w-5 h-5" />
        </div>
        <span className="text-xs font-semibold text-white drop-shadow-sm line-clamp-2 max-w-[18ch]">
          {alt}
        </span>
      </div>
    </div>
  );
};
