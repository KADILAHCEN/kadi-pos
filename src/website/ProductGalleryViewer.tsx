import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { ProductImage } from './ProductImage';
import type { ProductGallerySlide } from '../utils/productImages';

export interface ProductGalleryViewerProps {
  slides: ProductGallerySlide[];
  alt: string;
  accentColor?: string;
  isAr?: boolean;
  maxWidth?: number;
  onClose?: () => void;
  className?: string;
}

export const ProductGalleryViewer: React.FC<ProductGalleryViewerProps> = ({
  slides,
  alt,
  accentColor,
  isAr = true,
  maxWidth = 800,
  onClose,
  className = ''
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const touchStartXRef = useRef<number | null>(null);

  const slidesSignature = useMemo(
    () => slides.map((s) => `${s.role}:${s.url}`).join('|'),
    [slides]
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [slidesSignature]);

  const safeIndex = slides.length > 0 ? Math.min(activeIndex, slides.length - 1) : 0;
  const activeSlide = slides[safeIndex];
  const hasMultiple = slides.length > 1;

  const goPrev = () => {
    if (!hasMultiple) return;
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const goNext = () => {
    if (!hasMultiple) return;
    setActiveIndex((prev) => (prev + 1) % slides.length);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!hasMultiple || touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const deltaX = endX - touchStartXRef.current;
    touchStartXRef.current = null;

    if (Math.abs(deltaX) < 36) return;
    if (isAr) {
      if (deltaX > 0) {
        goNext();
      } else {
        goPrev();
      }
    } else if (deltaX < 0) {
      goNext();
    } else {
      goPrev();
    }
  };

  return (
    <div className={`w-full flex flex-col ${className}`}>
      {/* Main Interactive Stage */}
      <div
        className="aspect-[4/3] w-full bg-stone-100 dark:bg-slate-800 relative overflow-hidden flex items-center justify-center select-none"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <ProductImage
          src={activeSlide?.url || ''}
          alt={activeSlide ? `${alt} - ${isAr ? activeSlide.labelAr : activeSlide.labelFr}` : alt}
          accentColor={accentColor}
          maxWidth={maxWidth}
        />

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="absolute top-3 end-3 w-9 h-9 rounded-full bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 flex items-center justify-center shadow-sm hover:bg-white cursor-pointer z-20"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {hasMultiple && activeSlide && (
          <>
            <button
              type="button"
              onClick={isAr ? goNext : goPrev}
              aria-label={isAr ? 'الصورة التالية' : 'Previous photo'}
              className="absolute start-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center shadow-md backdrop-blur-xs transition-colors cursor-pointer z-10"
            >
              {isAr ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={isAr ? goPrev : goNext}
              aria-label={isAr ? 'الصورة السابقة' : 'Next photo'}
              className="absolute end-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center shadow-md backdrop-blur-xs transition-colors cursor-pointer z-10"
            >
              {isAr ? <ChevronLeft className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
            </button>

            <div className="absolute bottom-2.5 start-2.5 px-2.5 py-1 rounded-lg bg-black/65 text-white text-[11px] font-bold backdrop-blur-xs flex items-center gap-1.5 z-10">
              <span className="font-mono tabular-nums">
                {safeIndex + 1}/{slides.length}
              </span>
              <span aria-hidden="true">·</span>
              <span>{isAr ? activeSlide.labelAr : activeSlide.labelFr}</span>
            </div>
          </>
        )}
      </div>

      {/* Clickable Slot Thumbnail Strip */}
      {hasMultiple && (
        <div
          className={`p-2.5 bg-white dark:bg-slate-900 border-t border-stone-200 dark:border-slate-800 grid gap-2 ${
            slides.length > 3 ? 'grid-cols-4' : 'grid-cols-3'
          }`}
        >
          {slides.map((slide, idx) => {
            const isSelected = idx === safeIndex;
            const roleTitle = isAr ? slide.labelAr : slide.labelFr;
            return (
              <button
                key={`${slide.role}-${idx}`}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={roleTitle}
                aria-pressed={isSelected}
                className={`group rounded-lg overflow-hidden border text-start transition-all cursor-pointer flex flex-col bg-stone-50 dark:bg-slate-800 ${
                  isSelected
                    ? 'border-emerald-600 ring-2 ring-emerald-500/30'
                    : 'border-stone-200 dark:border-slate-700 opacity-80 hover:opacity-100'
                }`}
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-stone-100 dark:bg-slate-800">
                  <ProductImage
                    src={slide.url}
                    alt={`${alt} - ${roleTitle}`}
                    maxWidth={200}
                    className="group-hover:scale-105 transition-transform duration-200"
                  />
                </div>
                <span
                  className={`px-1.5 py-1 text-[10px] font-bold truncate w-full text-center ${
                    isSelected
                      ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/40'
                      : 'text-stone-600 dark:text-slate-300'
                  }`}
                >
                  {roleTitle}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
