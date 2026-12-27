import React, { useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import { getSavedScrollTop, setSavedScrollTop } from '../../utils/viewStateMemory';

export type SemanticTone = 'green' | 'amber' | 'red' | 'blue' | 'slate';

const ICON_TONE_CLASSES: Record<SemanticTone, string> = {
  green: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400',
  amber: 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400',
  red: 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400',
  blue: 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400',
  slate: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
};

const STATUS_TONE_CLASSES: Record<SemanticTone, string> = {
  green: 'text-emerald-700 dark:text-emerald-400',
  amber: 'text-amber-700 dark:text-amber-400',
  red: 'text-rose-700 dark:text-rose-400',
  blue: 'text-blue-700 dark:text-blue-400',
  slate: 'text-slate-500 dark:text-slate-400'
};

const CARD_BORDER_CLASSES: Record<'default' | 'danger', string> = {
  default:
    'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700',
  danger:
    'border-rose-200 dark:border-rose-900/70 hover:border-rose-400 dark:hover:border-rose-700 bg-rose-50/40 dark:bg-rose-950/20'
};

export interface StickyPageHeaderProps {
  title: string;
  subtitle?: string;
  subtitleTone?: SemanticTone;
  isAr?: boolean;
  onBack?: () => void;
  backLabel?: string;
  rightSlot?: React.ReactNode;
  bleed?: boolean;
}

/**
 * Unified sticky top header with RTL-aware back button, clear page title,
 * and optional quiet subtitle/status or single right action.
 */
export const StickyPageHeader: React.FC<StickyPageHeaderProps> = ({
  title,
  subtitle,
  subtitleTone = 'slate',
  isAr = true,
  onBack,
  backLabel,
  rightSlot,
  bleed = true
}) => {
  return (
    <header
      dir={isAr ? 'rtl' : 'ltr'}
      className={`sticky top-0 z-20 ${
        bleed ? '-mx-3 sm:-mx-5 ' : ''
      }px-3 sm:px-5 py-2.5 bg-white/95 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 sm:gap-3 shrink-0 min-w-0 max-w-full w-full box-border`}
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 flex items-center justify-center gap-1.5 text-xs font-extrabold transition-colors active:scale-[0.98] shrink-0"
            aria-label={backLabel || (isAr ? 'رجوع' : 'Back')}
          >
            {isAr ? (
              <ArrowRight className="w-4 h-4 shrink-0" />
            ) : (
              <ArrowLeft className="w-4 h-4 shrink-0" />
            )}
            <span className="hidden sm:inline whitespace-nowrap">
              {backLabel || (isAr ? 'رجوع' : 'Back')}
            </span>
          </button>
        )}
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate leading-tight">
            {title}
          </h2>
          {subtitle && (
            <p
              className={`text-[11px] sm:text-xs font-semibold truncate mt-0.5 tabular-nums ${STATUS_TONE_CLASSES[subtitleTone]}`}
            >
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {rightSlot && <div className="flex items-center gap-2 shrink-0">{rightSlot}</div>}
    </header>
  );
};

export interface HubGroupProps {
  title: string;
  count?: number;
  tone?: 'default' | 'danger';
  children: React.ReactNode;
}

/**
 * Clean titled group container for hub navigation cards.
 */
export const HubGroup: React.FC<HubGroupProps> = ({
  title,
  count,
  tone = 'default',
  children
}) => {
  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between px-1">
        <h3
          className={`text-xs sm:text-sm font-black ${
            tone === 'danger'
              ? 'text-rose-700 dark:text-rose-400'
              : 'text-slate-700 dark:text-slate-300'
          }`}
        >
          {title}
        </h3>
        {typeof count === 'number' && (
          <span className="text-[11px] font-mono font-bold tabular-nums text-slate-400 dark:text-slate-500">
            {count}
          </span>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">{children}</div>
    </section>
  );
};

export interface HubSectionCardProps {
  title: string;
  status: string;
  icon: React.FC<{ className?: string }>;
  tone?: SemanticTone;
  statusTone?: SemanticTone;
  locked?: boolean;
  variant?: 'default' | 'danger';
  isAr?: boolean;
  onClick: () => void;
}

/**
 * Unified white rounded hub card:
 * - Colored square icon box
 * - Bold title
 * - Quiet small status text directly below the title (zero pill boxes)
 * - Touch-friendly height (>= 68px)
 */
export const HubSectionCard: React.FC<HubSectionCardProps> = ({
  title,
  status,
  icon: Icon,
  tone = 'green',
  statusTone = 'slate',
  locked = false,
  variant = 'default',
  isAr = true,
  onClick
}) => {
  const effectiveBorder = CARD_BORDER_CLASSES[variant];
  const effectiveIconTone = variant === 'danger' ? ICON_TONE_CLASSES.red : ICON_TONE_CLASSES[tone];
  const effectiveStatusTone =
    variant === 'danger' ? STATUS_TONE_CLASSES.red : STATUS_TONE_CLASSES[statusTone];

  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full min-h-[68px] p-3.5 rounded-2xl bg-white dark:bg-slate-900 border ${effectiveBorder} flex items-center justify-between gap-3 text-start transition-colors active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${effectiveIconTone}`}
        >
          <Icon className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className={`text-sm font-extrabold truncate ${
                variant === 'danger'
                  ? 'text-rose-700 dark:text-rose-300'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {title}
            </span>
            {locked && (
              <Lock className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-hidden="true" />
            )}
          </div>
          <p className={`text-[11px] font-semibold truncate mt-0.5 tabular-nums ${effectiveStatusTone}`}>
            {status}
          </p>
        </div>
      </div>

      {isAr ? (
        <ChevronLeft className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />
      ) : (
        <ChevronRight className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />
      )}
    </button>
  );
};

export interface EmptyStateCardProps {
  icon: React.FC<{ className?: string }>;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  tone?: SemanticTone;
}

/**
 * Clean empty-state card with icon and message (replaces blank white areas).
 */
export const EmptyStateCard: React.FC<EmptyStateCardProps> = ({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  tone = 'slate'
}) => {
  return (
    <div className="w-full py-10 px-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center text-center gap-3">
      <div
        className={`w-14 h-14 rounded-2xl flex items-center justify-center ${ICON_TONE_CLASSES[tone]}`}
      >
        <Icon className="w-7 h-7" />
      </div>
      <div className="space-y-1 max-w-sm">
        <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">{title}</h3>
        {description && (
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-1 min-h-[44px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors active:scale-[0.98]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};

/**
 * Hook that attaches to a scrollable container and automatically saves/restores
 * its scrollTop position across tab/sub-page switches.
 */
export function useScrollRestore(scrollKey: string, restoreDependency?: unknown) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const saved = getSavedScrollTop(scrollKey);
    if (saved > 0) {
      requestAnimationFrame(() => {
        if (ref.current) ref.current.scrollTop = saved;
      });
    } else {
      el.scrollTop = 0;
    }
  }, [scrollKey, restoreDependency]);

  const onScroll = (e: React.UIEvent<HTMLDivElement>) => {
    setSavedScrollTop(scrollKey, e.currentTarget.scrollTop);
  };

  return { ref, onScroll };
}
