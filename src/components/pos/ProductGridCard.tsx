import React from 'react';
import {
  Calendar,
  CheckCircle2,
  Ear,
  EyeOff,
  Globe,
  Loader2,
  PackagePlus,
  Pencil,
  Scale,
  Tag,
  Trash2
} from 'lucide-react';
import { Product } from '../../types';
import { ProductImageThumb } from './ProductImageThumb';
import { TberkikaButton, TberkikaEntry } from './TberkikaButton';

export interface ProductGridCardProps {
  prod: Product;
  remainingStock: number;
  todayStartMs: number;
  isAr: boolean;
  isFr: boolean;
  currencySymbol: string;
  stockOutLabel: string;
  costLabel: string;
  isJustTapped: boolean;
  isPublished?: boolean;
  isTogglingPublish?: boolean;
  tberkika?: TberkikaEntry;
  getUnitBadge: (unit: Product['unitType']) => string;
  onCardClick: (prod: Product) => void;
  onEdit: (prod: Product) => void;
  onDelete: (prod: Product) => void;
  onBuy: (prod: Product) => void;
  onTogglePublish?: (prod: Product) => void;
}

const DAY_MS = 86_400_000;

export const ProductGridCard: React.FC<ProductGridCardProps> = React.memo(
  ({
    prod,
    remainingStock,
    todayStartMs,
    isAr,
    isFr,
    currencySymbol,
    stockOutLabel,
    costLabel,
    isJustTapped,
    isPublished,
    isTogglingPublish,
    tberkika,
    getUnitBadge,
    onCardClick,
    onEdit,
    onDelete,
    onBuy,
    onTogglePublish
  }) => {
    const safePrice = prod?.price ?? 0;
    const safeCost = prod?.costPrice ?? 0;
    const profit = safePrice - safeCost;
    const profitMargin = safePrice > 0 ? ((profit / safePrice) * 100).toFixed(0) : '0';
    const isLowStock = remainingStock > 0 && remainingStock <= prod.lowStockThreshold;
    const isOutOfStock = remainingStock <= 0;
    const isWeighted =
      prod.unitType === 'kg' || prod.unitType === 'gram' || prod.unitType === 'liter';

    let expiryStatus: { label: string; isExpired: boolean; isWarning: boolean } | null = null;
    if (prod.expiryDate) {
      const exp = new Date(prod.expiryDate);
      exp.setHours(0, 0, 0, 0);
      const expMs = exp.getTime();
      if (!Number.isNaN(expMs)) {
        const diffDays = Math.ceil((expMs - todayStartMs) / DAY_MS);
        if (diffDays < 0) {
          expiryStatus = {
            label: isAr
              ? `منتهي (${Math.abs(diffDays)}ي)`
              : isFr
              ? `Expiré (${Math.abs(diffDays)}j)`
              : `Expired (${Math.abs(diffDays)}d)`,
            isExpired: true,
            isWarning: false
          };
        } else if (diffDays <= 30) {
          expiryStatus = {
            label: isAr
              ? `ينتهي بعد ${diffDays} يوم`
              : isFr
              ? `${diffDays}j rest.`
              : `${diffDays}d left`,
            isExpired: false,
            isWarning: true
          };
        } else {
          expiryStatus = {
            label: prod.expiryDate,
            isExpired: false,
            isWarning: false
          };
        }
      }
    }

    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => onCardClick(prod)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onCardClick(prod);
          }
        }}
        className={`group relative flex flex-col justify-between p-2.5 bg-white dark:bg-slate-900 rounded-2xl border transition-all duration-150 text-left rtl:text-right overflow-hidden focus:outline-none cursor-pointer select-none touch-manipulation ${
          isJustTapped
            ? 'scale-[0.94] border-emerald-500 ring-2 ring-emerald-500/40 bg-emerald-50/60 dark:bg-emerald-950/35 shadow-lg shadow-emerald-500/15'
            : 'border-slate-200 dark:border-slate-800 hover:border-emerald-500/80 dark:hover:border-emerald-500/60 hover:shadow-md active:scale-[0.94] active:ring-2 active:ring-emerald-500/30'
        }`}
      >
        {isJustTapped && (
          <div className="absolute inset-0 z-20 pointer-events-none flex items-center justify-center bg-emerald-500/10 animate-in fade-in duration-100">
            <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-black shadow-md flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>+1</span>
            </span>
          </div>
        )}

        {/* Top Image & Badges */}
        <div className="relative aspect-4/3 w-full rounded-xl overflow-hidden mb-2.5 bg-slate-100 dark:bg-slate-800 border border-slate-100 dark:border-slate-800">
          <ProductImageThumb
            src={prod.image}
            productId={prod.id}
            alt={prod.name}
            color={prod.color || '#059669'}
            fallbackIcon={<Tag className="w-6 h-6 opacity-75" />}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            fallbackClassName="w-full h-full flex items-center justify-center text-white"
            lazy
          />

          {/* Unit tag top-left */}
          <div className="absolute top-2 left-2 rtl:left-auto rtl:right-2 px-1.5 py-0.5 text-[10px] font-bold bg-slate-900/80 backdrop-blur-xs text-white rounded-md flex items-center gap-1 shadow-xs">
            {isWeighted && <Scale className="w-2 h-2 text-emerald-400" />}
            <span>{getUnitBadge(prod.unitType)}</span>
          </div>

          {/* Stock status tag top-right */}
          <div className="absolute top-2 right-2 rtl:right-auto rtl:left-2">
            {isOutOfStock ? (
              <span className="px-2 py-0.5 text-[11px] font-extrabold bg-red-600 text-white rounded-lg shadow-xs">
                {isAr ? 'نفذ' : stockOutLabel}
              </span>
            ) : isLowStock ? (
              <span className="px-2 py-0.5 text-[11px] font-bold bg-amber-500 text-white rounded-lg shadow-xs tabular-nums">
                {remainingStock} {getUnitBadge(prod.unitType)}
              </span>
            ) : (
              <span className="px-2 py-0.5 text-[11px] font-bold bg-emerald-600 text-white rounded-lg shadow-xs tabular-nums">
                {remainingStock}
              </span>
            )}
          </div>

          {/* Action Buttons: Edit (Name, Price, Unit, Expiry, Photo) & Delete */}
          <div className="absolute bottom-2 start-2 flex items-center gap-1 z-10">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEdit(prod);
              }}
              className="p-1 rounded-lg bg-white/95 dark:bg-slate-900/95 hover:bg-emerald-600 hover:text-white text-slate-700 dark:text-slate-200 shadow-sm backdrop-blur-xs transition-all active:scale-90"
              title={isAr ? 'تعديل الاسم، الثمن، المميزة، الصلاحية والصورة' : 'Edit item & photo'}
            >
              <Pencil className="w-3 h-3 stroke-[2]" />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(prod);
              }}
              className="p-1 rounded-lg bg-white/95 dark:bg-slate-900/95 hover:bg-rose-600 hover:text-white text-rose-600 dark:text-rose-400 shadow-sm backdrop-blur-xs transition-all active:scale-90"
              title={isAr ? 'مسح المنتج' : 'Delete Product'}
            >
              <Trash2 className="w-3 h-3 stroke-[2]" />
            </button>

            <TberkikaButton
              productId={prod.id}
              productName={isAr ? prod.name : prod.nameEn}
            />

            {onTogglePublish && (
              <button
                type="button"
                disabled={isTogglingPublish}
                onClick={(e) => {
                  e.stopPropagation();
                  onTogglePublish(prod);
                }}
                className={`px-1.5 py-1 rounded-lg shadow-sm backdrop-blur-xs transition-all active:scale-90 flex items-center gap-1 text-[10px] font-extrabold disabled:opacity-60 ${
                  isPublished
                    ? 'bg-emerald-600 text-white hover:bg-amber-600'
                    : 'bg-white/95 dark:bg-slate-900/95 text-slate-700 dark:text-slate-200 hover:bg-emerald-600 hover:text-white'
                }`}
                title={
                  isPublished
                    ? isAr
                      ? 'منشور — اضغط للإخفاء من الموقع'
                      : 'Published — Click to hide'
                    : isAr
                    ? 'مخفي — اضغط للنشر في الموقع'
                    : 'Hidden — Click to publish'
                }
              >
                {isTogglingPublish ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : isPublished ? (
                  <EyeOff className="w-3 h-3 stroke-[2]" />
                ) : (
                  <Globe className="w-3 h-3 stroke-[2]" />
                )}
                <span className="hidden sm:inline">
                  {isPublished
                    ? isAr
                      ? 'إخفاء'
                      : 'Hide'
                    : isAr
                    ? 'نشر'
                    : 'Publish'}
                </span>
              </button>
            )}
          </div>

          {/* Expiry date tag / badge */}
          {expiryStatus && (
            <div
              className={`absolute bottom-2 end-2 px-1.5 py-0.5 rounded-md text-[9px] font-bold flex items-center gap-1 shadow-xs backdrop-blur-xs z-10 ${
                expiryStatus.isExpired
                  ? 'bg-rose-600/95 text-white ring-1 ring-white/50'
                  : expiryStatus.isWarning
                  ? 'bg-amber-500/95 text-white ring-1 ring-white/40'
                  : 'bg-slate-900/80 text-slate-200'
              }`}
              title={`${isAr ? 'تاريخ الصلاحية' : 'Expiry Date'}: ${prod.expiryDate}`}
            >
              <Calendar className="w-2.5 h-2.5 shrink-0" />
              <span className="tabular-nums font-semibold">{expiryStatus.label}</span>
            </div>
          )}
        </div>

        {/* Body Content */}
        <div className="flex-1 flex flex-col justify-between w-full">
          <div>
            <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white line-clamp-2 leading-tight mb-1">
              {isAr ? (prod?.name ?? '') : (prod?.nameEn || prod?.name || '')}
            </h4>
            <div className="text-[10px] text-slate-400 font-mono tracking-tight mb-1">
              {prod.barcode || prod.sku}
            </div>
            {tberkika && (
              <div
                className={`text-[10px] font-bold flex items-center gap-1 mb-1 truncate ${
                  tberkika.type === 'غادي يزيد'
                    ? 'text-amber-600 dark:text-amber-400'
                    : tberkika.type === 'زاد'
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
                title={tberkika.note || `${tberkika.type} · ${tberkika.source}`}
              >
                <Ear className="w-2.5 h-2.5 shrink-0" />
                <span className="truncate">
                  {tberkika.type} · {tberkika.source}
                </span>
              </div>
            )}

            {/* Stock count (non-faded, bold red/green) + out-of-stock label */}
            <div className="mb-1.5 flex items-center justify-between gap-1.5 flex-wrap">
              <span
                className={`font-bold text-sm sm:text-base tabular-nums ${
                  isOutOfStock
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {isAr ? `المخزون: ${remainingStock}` : `Stock: ${remainingStock}`}
              </span>
              {isOutOfStock && (
                <span className="text-red-600 dark:text-red-400 font-extrabold text-xs sm:text-sm">
                  {isAr ? 'نفذ' : isFr ? 'Épuisé' : 'Out'}
                </span>
              )}
            </div>
          </div>

          {/* Price and Profit Margin % / Negative Price Correction Pill */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-end justify-between gap-1">
            <div>
              <div className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
                {(prod?.price ?? 0).toFixed(2)}{' '}
                <span className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                  {currencySymbol}
                </span>
              </div>
              {prod.wholesaleMinQty && prod.wholesalePrice ? (
                <div className="text-[10px] font-bold text-blue-700 dark:text-blue-400 tabular-nums">
                  {isAr
                    ? `جملة +${prod.wholesaleMinQty}: ${prod.wholesalePrice.toFixed(2)} ${currencySymbol}`
                    : `WS +${prod.wholesaleMinQty}: ${prod.wholesalePrice.toFixed(2)}`}
                </div>
              ) : prod.semiWholesaleMinQty && prod.semiWholesalePrice ? (
                <div className="text-[10px] font-bold text-blue-700 dark:text-blue-400 tabular-nums">
                  {isAr
                    ? `نصف جملة +${prod.semiWholesaleMinQty}: ${prod.semiWholesalePrice.toFixed(2)} ${currencySymbol}`
                    : `S-WS +${prod.semiWholesaleMinQty}: ${prod.semiWholesalePrice.toFixed(2)}`}
                </div>
              ) : null}
            </div>

            <div className="text-right rtl:text-left">
              <span
                className="inline-block px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 rounded tabular-nums"
                title={`${costLabel}: ${prod.costPrice} ${currencySymbol}`}
              >
                +{profitMargin}%
              </span>
            </div>
          </div>

          {/* Quick Restock Button ("شريت +") */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onBuy(prod);
            }}
            className={`mt-2 w-full py-1.5 px-2.5 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1 transition-all active:scale-95 ${
              isOutOfStock
                ? 'border-red-500 text-red-600 dark:text-red-400 bg-red-50/70 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/50'
                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 bg-slate-50/80 dark:bg-slate-800/60 hover:border-emerald-500 hover:text-emerald-700 dark:hover:text-emerald-400'
            }`}
          >
            <PackagePlus className="w-3.5 h-3.5 shrink-0" />
            <span>{isAr ? 'شريت +' : isFr ? 'Achat +' : 'Buy +'}</span>
          </button>
        </div>
      </div>
    );
  }
);

ProductGridCard.displayName = 'ProductGridCard';
