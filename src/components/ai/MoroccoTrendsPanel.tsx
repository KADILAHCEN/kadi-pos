import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ExternalLink,
  Globe,
  Loader2,
  Minus,
  PackagePlus,
  RefreshCw,
  Search,
  ShoppingBag,
  TrendingUp
} from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { safeParseJsonResponse } from '../../utils/aiVoice';
import type { AiAssistantThemeDefinition } from '../../utils/aiAssistantTheme';
import { playSound } from '../../utils/audio';
import {
  annotateAndSortTrendItems,
  loadSavedMoroccoTrends,
  MOROCCO_TREND_CATEGORIES,
  saveMoroccoTrendsResult,
  type AnnotatedMoroccoTrendItem,
  type MoroccoTrendCategoryId,
  type MoroccoTrendsSearchResult
} from '../../utils/moroccoTrendsMatcher';

export interface MoroccoTrendsPanelProps {
  themeTokens?: AiAssistantThemeDefinition['tokens'];
  initialQuery?: string;
}

export const MoroccoTrendsPanel: React.FC<MoroccoTrendsPanelProps> = ({
  themeTokens,
  initialQuery = ''
}) => {
  const {
    products,
    categories,
    currencySymbol,
    addShopEarRequest,
    addProductAndSync
  } = usePos();

  const sym = (currencySymbol || 'د.م').trim();

  const [selectedCategory, setSelectedCategory] = useState<MoroccoTrendCategoryId>('all');
  const [customQuery, setCustomQuery] = useState(initialQuery);
  const [onlyMissingOrLow, setOnlyMissingOrLow] = useState(false);
  const [onlyAllThreeSources, setOnlyAllThreeSources] = useState(false);

  const [result, setResult] = useState<MoroccoTrendsSearchResult | null>(() =>
    loadSavedMoroccoTrends()
  );
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [addedShopEarIds, setAddedShopEarIds] = useState<Record<string, boolean>>({});
  const [addedProductIds, setAddedProductIds] = useState<Record<string, boolean>>({});
  const [quickAddTarget, setQuickAddTarget] = useState<AnnotatedMoroccoTrendItem | null>(null);
  const [draftSellPrice, setDraftSellPrice] = useState('');
  const [draftCostPrice, setDraftCostPrice] = useState('');
  const [draftStockQty, setDraftStockQty] = useState('12');
  const [isSavingProduct, setIsSavingProduct] = useState(false);
  const [actionToast, setActionToast] = useState<string | null>(null);

  const colors = themeTokens
    ? {
        cardBg: themeTokens.cardBg,
        subtleBg: themeTokens.cardSubtleBg,
        border: themeTokens.cardBorder,
        strongBorder: themeTokens.cardStrongBorder,
        textPrimary: themeTokens.textPrimary,
        textSecondary: themeTokens.textSecondary,
        textMuted: themeTokens.textMuted,
        accent: themeTokens.accent,
        accentBright: themeTokens.accentBright,
        accentSoftBg: themeTokens.accentSoftBg,
        accentTextOnFill: themeTokens.accentTextOnFill,
        inputBg: themeTokens.inputBg,
        positive: themeTokens.positive,
        warning: themeTokens.warning
      }
    : {
        cardBg: '#ffffff',
        subtleBg: '#f8fafc',
        border: '#e2e8f0',
        strongBorder: '#cbd5e1',
        textPrimary: '#0f172a',
        textSecondary: '#475569',
        textMuted: '#64748b',
        accent: '#059669',
        accentBright: '#047857',
        accentSoftBg: '#ecfdf5',
        accentTextOnFill: '#ffffff',
        inputBg: '#ffffff',
        positive: '#16a34a',
        warning: '#d97706'
      };

  const handleRunLiveInternetSearch = async (categoryOverride?: MoroccoTrendCategoryId) => {
    if (isSearching) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setSearchError(
        'الإنترنت مقطوعة دابا. خاص الاتصال باش نقلبو في إنستغرام وفيسبوك وجوجل ونقارنو بيناتهم.'
      );
      return;
    }

    const categoryToSearch = categoryOverride ?? selectedCategory;
    setIsSearching(true);
    setSearchError(null);
    setQuickAddTarget(null);

    try {
      const existingNames = (products || [])
        .filter((p) => p && !p.deleted && p.name)
        .slice(0, 45)
        .map((p) => p.name);

      const res = await fetch('/api/ai/morocco-trends', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        },
        body: JSON.stringify({
          category: categoryToSearch,
          customQuery: customQuery.trim(),
          existingProductNames: existingNames
        })
      });

      const parsed = await safeParseJsonResponse<
        MoroccoTrendsSearchResult & { error?: string }
      >(res);

      if (!res.ok || !parsed.data) {
        const msg =
          parsed.data?.error ||
          'تعذر البحث والمقارنة بين المصادر دابا. تأكد من الاتصال وحاول مرة أخرى.';
        setSearchError(msg);
        playSound('error');
        return;
      }

      if (!Array.isArray(parsed.data.items)) {
        setSearchError('الرد اللي رجع ما فيهش قائمة منتجات صالحة. عاود المحاولة.');
        playSound('error');
        return;
      }

      setResult(parsed.data);
      saveMoroccoTrendsResult(parsed.data);
      playSound('success');
    } catch (err) {
      setSearchError(
        err instanceof Error ? err.message : 'وقع خطأ أثناء الاتصال بخدمة البحث في الإنترنت.'
      );
      playSound('error');
    } finally {
      setIsSearching(false);
    }
  };

  const annotatedItems = useMemo(() => {
    if (!result?.items) return [];
    return annotateAndSortTrendItems(result.items, products, {
      onlyMissingOrLow,
      onlyAllThreeSources,
      categoryFilter: selectedCategory
    });
  }, [result, products, onlyMissingOrLow, onlyAllThreeSources, selectedCategory]);

  const missingOpportunityCount = useMemo(() => {
    if (!result?.items) return 0;
    return annotateAndSortTrendItems(result.items, products, {
      onlyMissingOrLow: true
    }).length;
  }, [result, products]);

  const allThreeCount = useMemo(() => {
    if (!result?.items) return 0;
    return result.items.filter(
      (it) => (it.sourceVerification?.confirmedSourcesCount ?? 0) >= 3
    ).length;
  }, [result]);

  const handleAddToShopEar = (item: AnnotatedMoroccoTrendItem) => {
    const avgSell = Number(
      ((item.suggestedSellPriceMin + item.suggestedSellPriceMax) / 2).toFixed(2)
    );
    const verifNote = item.sourceVerification
      ? `تأكيد ${item.sourceVerification.confirmedSourcesCount}/3 مصادر: ${item.sourceVerification.comparisonConclusionAr}`
      : '';
    addShopEarRequest({
      itemName: item.nameAr,
      estimatedUnitPrice: avgSell > 0 ? avgSell : undefined,
      inputSource: 'manual',
      notes: `طندونس المغرب (${item.categoryLabelAr}) — ${item.packSizeHint} · ${item.sourcingHintAr}${
        verifNote ? ` · ${verifNote}` : ''
      }`
    });
    setAddedShopEarIds((prev) => ({ ...prev, [item.id]: true }));
    setActionToast(`تزاد «${item.nameAr}» لقائمة الجملة (ودن الحانوت).`);
    playSound('beep');
    window.setTimeout(() => setActionToast(null), 3500);
  };

  const openQuickAddForm = (item: AnnotatedMoroccoTrendItem) => {
    const avgSell = Number(
      ((item.suggestedSellPriceMin + item.suggestedSellPriceMax) / 2).toFixed(2)
    );
    const avgCost = Number(((item.estimatedCostMin + item.estimatedCostMax) / 2).toFixed(2));
    setQuickAddTarget(item);
    setDraftSellPrice(String(avgSell > 0 ? avgSell : 10));
    setDraftCostPrice(String(avgCost > 0 ? avgCost : 7));
    setDraftStockQty('12');
  };

  const handleConfirmAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickAddTarget || isSavingProduct) return;

    const sell = Number(draftSellPrice);
    const cost = Number(draftCostPrice);
    const qty = Math.max(0, Number(draftStockQty) || 0);
    if (!Number.isFinite(sell) || sell <= 0) {
      setActionToast('دخل ثمن البيع صحيح قبل الإضافة.');
      return;
    }

    const fallbackCat = categories.find((c) => c.id !== 'cat-all')?.id || '';
    setIsSavingProduct(true);
    try {
      const res = await addProductAndSync({
        name: quickAddTarget.nameAr,
        nameEn: quickAddTarget.nameFr || quickAddTarget.nameAr,
        sku: `TRD-${Date.now().toString().slice(-5)}`,
        barcode: '',
        price: Number(sell.toFixed(2)),
        costPrice: Number.isFinite(cost) && cost >= 0 ? Number(cost.toFixed(2)) : 0,
        categoryId: fallbackCat,
        unitType: 'piece',
        stock: qty,
        lowStockThreshold: 5,
        color: '#059669',
        image: '',
        hasVariants: false
      });

      if (res.success) {
        setAddedProductIds((prev) => ({ ...prev, [quickAddTarget.id]: true }));
        setActionToast(`تزادت «${quickAddTarget.nameAr}» للمحل والمزامنة (${qty} حبة).`);
        setQuickAddTarget(null);
        playSound('success');
        window.setTimeout(() => setActionToast(null), 4000);
      } else {
        setActionToast(res.error || res.message || 'تعذر إضافة المنتوج دابا.');
        playSound('error');
      }
    } finally {
      setIsSavingProduct(false);
    }
  };

  const channelLabel = (ch?: 'instagram' | 'facebook' | 'google') => {
    if (ch === 'instagram') return 'إنستغرام';
    if (ch === 'facebook') return 'فيسبوك';
    if (ch === 'google') return 'جوجل';
    return 'ويب';
  };

  return (
    <div dir="rtl" className="space-y-3.5 w-full max-w-full min-w-0">
      {/* Control Card: Live 3-Source Search Header + Categories + Refinement */}
      <section
        style={{
          backgroundColor: colors.cardBg,
          borderColor: colors.strongBorder,
          color: colors.textPrimary
        }}
        className="ai-card-contain rounded-2xl border p-3.5 sm:p-4 space-y-3"
      >
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 shrink-0" style={{ color: colors.accentBright }} />
              <h2 className="text-sm sm:text-base font-black break-words">
                طندونس المغرب الحالي (مقارنة 3 مصادر حية)
              </h2>
            </div>
            <p className="text-xs leading-relaxed break-words" style={{ color: colors.textSecondary }}>
              كيقلب في 3 مصادر حية: إنستغرام (الطندونس المبكر) + فيسبوك (الإعلانات والبيع في المغرب) +
              جوجل (تأكيد نية الشراء)، ويقارن بيناتهم قبل ما يقترح أي سلعة سريعة الدوران لمحل صغير.
            </p>
          </div>

          <button
            type="button"
            disabled={isSearching}
            onClick={() => void handleRunLiveInternetSearch()}
            data-testid="morocco-trends-search-btn"
            style={{
              backgroundColor: colors.accent,
              color: colors.accentTextOnFill
            }}
            className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 disabled:opacity-60 hover:opacity-90 transition-opacity shrink-0 cursor-pointer"
          >
            {isSearching ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            ) : result ? (
              <RefreshCw className="w-4 h-4 shrink-0" />
            ) : (
              <Search className="w-4 h-4 shrink-0" />
            )}
            <span>
              {isSearching
                ? 'جاري الفحص والمقارنة...'
                : result
                ? 'تحديث المقارنة من 3 مصادر'
                : 'قلب وقارن في 3 مصادر دابا'}
            </span>
          </button>
        </div>

        {/* 3-Source Pipeline Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
          <div
            style={{ backgroundColor: colors.subtleBg, borderColor: colors.border }}
            className="rounded-xl border px-3 py-2 flex items-center justify-between gap-2"
          >
            <div className="min-w-0">
              <div className="font-black">1. إنستغرام المغرب</div>
              <div style={{ color: colors.textMuted }}>طندونس مبكر وReels</div>
            </div>
            {result?.sourceBreakdown?.instagram && (
              <span className="font-mono tabular-nums font-bold shrink-0" style={{ color: colors.accentBright }}>
                {result.sourceBreakdown.instagram.sources.length} مصدر
              </span>
            )}
          </div>

          <div
            style={{ backgroundColor: colors.subtleBg, borderColor: colors.border }}
            className="rounded-xl border px-3 py-2 flex items-center justify-between gap-2"
          >
            <div className="min-w-0">
              <div className="font-black">2. فيسبوك المغرب</div>
              <div style={{ color: colors.textMuted }}>إعلانات ممولة وبيع فعلي</div>
            </div>
            {result?.sourceBreakdown?.facebook && (
              <span className="font-mono tabular-nums font-bold shrink-0" style={{ color: colors.accentBright }}>
                {result.sourceBreakdown.facebook.sources.length} مصدر
              </span>
            )}
          </div>

          <div
            style={{ backgroundColor: colors.subtleBg, borderColor: colors.border }}
            className="rounded-xl border px-3 py-2 flex items-center justify-between gap-2"
          >
            <div className="min-w-0">
              <div className="font-black">3. جوجل المغرب</div>
              <div style={{ color: colors.textMuted }}>تأكيد نية الشراء والأثمنة</div>
            </div>
            {result?.sourceBreakdown?.google && (
              <span className="font-mono tabular-nums font-bold shrink-0" style={{ color: colors.accentBright }}>
                {result.sourceBreakdown.google.sources.length} مصدر
              </span>
            )}
          </div>
        </div>

        {/* 5 Categories + All Filter Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5">
          {MOROCCO_TREND_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                style={{
                  backgroundColor: active ? colors.accent : colors.subtleBg,
                  borderColor: active ? colors.accent : colors.border,
                  color: active ? colors.accentTextOnFill : colors.textPrimary
                }}
                className="min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-extrabold text-center break-words transition-colors cursor-pointer"
              >
                {cat.shortAr}
              </button>
            );
          })}
        </div>

        {/* Optional Custom Focus + Cross-Comparison / Missing Filters */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2">
          <input
            type="text"
            value={customQuery}
            onChange={(e) => setCustomQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleRunLiveInternetSearch();
              }
            }}
            placeholder="تخصيص اختياري: مثلاً حلويات أطفال بـ 5 دراهم، سيروم، منظف..."
            style={{
              backgroundColor: colors.inputBg,
              borderColor: colors.border,
              color: colors.textPrimary
            }}
            className="flex-1 min-w-0 h-10 px-3 rounded-xl border text-xs focus:outline-hidden"
          />

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <label
              style={{
                backgroundColor: colors.subtleBg,
                borderColor: colors.border,
                color: colors.textPrimary
              }}
              className="h-10 px-3 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={onlyAllThreeSources}
                onChange={(e) => setOnlyAllThreeSources(e.target.checked)}
                className="w-4 h-4 accent-emerald-600 cursor-pointer"
              />
              <span>مؤكد في 3/3 فقط ({allThreeCount})</span>
            </label>

            <label
              style={{
                backgroundColor: colors.subtleBg,
                borderColor: colors.border,
                color: colors.textPrimary
              }}
              className="h-10 px-3 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={onlyMissingOrLow}
                onChange={(e) => setOnlyMissingOrLow(e.target.checked)}
                className="w-4 h-4 accent-emerald-600 cursor-pointer"
              />
              <span>غير الناقص فالمحل ({missingOpportunityCount})</span>
            </label>
          </div>
        </div>

        {result && (
          <div
            className="flex flex-wrap items-center gap-2 text-[11px] pt-1"
            style={{ color: colors.textMuted }}
          >
            <span>
              آخر مقارنة حية:{' '}
              {new Date(result.generatedAt).toLocaleString('ar-MA', {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              })}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums font-bold">
              المقترحات المعروضة: {annotatedItems.length} من أصل {result.items.length}
            </span>
            {typeof result.rejectedSingleSourceCount === 'number' &&
              result.rejectedSingleSourceCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums font-bold" style={{ color: colors.warning }}>
                    استُبعدت {result.rejectedSingleSourceCount} سلعة ضعيفة بمصدر واحد فقط
                  </span>
                </>
              )}
          </div>
        )}
      </section>

      {actionToast && (
        <div
          role="status"
          style={{
            backgroundColor: colors.accentSoftBg,
            borderColor: colors.strongBorder,
            color: colors.accentBright
          }}
          className="px-3.5 py-2.5 rounded-xl border text-xs font-extrabold flex items-center gap-2"
        >
          <Check className="w-4 h-4 shrink-0" />
          <span>{actionToast}</span>
        </div>
      )}

      {searchError && (
        <div
          role="alert"
          className="p-3.5 rounded-2xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 text-xs flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span className="font-bold break-words">{searchError}</span>
          </div>
          <button
            type="button"
            onClick={() => void handleRunLiveInternetSearch()}
            className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs shrink-0 cursor-pointer"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* Loading State */}
      {isSearching && (
        <div
          style={{
            backgroundColor: colors.cardBg,
            borderColor: colors.border,
            color: colors.textSecondary
          }}
          className="rounded-2xl border p-6 flex flex-col items-center justify-center gap-2.5 text-center"
        >
          <Loader2 className="w-6 h-6 animate-spin" style={{ color: colors.accentBright }} />
          <div className="text-xs sm:text-sm font-black" style={{ color: colors.textPrimary }}>
            جاري البحث والمقارنة بين إنستغرام وفيسبوك وجوجل في المغرب...
          </div>
          <div className="text-[11px] max-w-lg leading-relaxed">
            1) رصد الطندونس المبكر فـ إنستغرام · 2) فحص الإعلانات والبيع الفعلي فـ فيسبوك · 3) تأكيد نية
            الشراء فـ جوجل، ثم استبعاد أي منتوج بلا تقاطع مصادر.
          </div>
        </div>
      )}

      {/* Empty Initial State */}
      {!isSearching && !result && !searchError && (
        <div
          style={{
            backgroundColor: colors.cardBg,
            borderColor: colors.border,
            color: colors.textPrimary
          }}
          className="rounded-2xl border p-6 text-center space-y-3"
        >
          <div className="flex justify-center">
            <TrendingUp className="w-8 h-8" style={{ color: colors.accentBright }} />
          </div>
          <div className="space-y-1 max-w-lg mx-auto">
            <h3 className="text-sm font-black">تحقق 3 مصادر قبل ما تشري أي سلعة طندونس</h3>
            <p className="text-xs leading-relaxed" style={{ color: colors.textSecondary }}>
              كنقلبو فنفس الوقت فـ إنستغرام (الطندونس المبكر)، فيسبوك (الإعلانات والبيع فالمغرب)، وجوجل
              (نية الشراء)، وكنقارنو بيناتهم باش نقترحو غير السلع المؤكدة والسريعة الدوران لمحل صغير.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleRunLiveInternetSearch()}
            style={{
              backgroundColor: colors.accent,
              color: colors.accentTextOnFill
            }}
            className="min-h-[40px] px-5 py-2 rounded-xl text-xs font-black inline-flex items-center gap-2 hover:opacity-90 cursor-pointer"
          >
            <Search className="w-4 h-4" />
            <span>ابدأ المقارنة في 3 مصادر</span>
          </button>
        </div>
      )}

      {/* Executive Summary + Comparison Verdict Banner */}
      {!isSearching && result && (result.summaryAr || result.comparisonNoteAr) && (
        <div
          style={{
            backgroundColor: colors.subtleBg,
            borderColor: colors.border,
            color: colors.textPrimary
          }}
          className="rounded-2xl border p-3.5 text-xs leading-relaxed space-y-1.5 break-words"
        >
          {result.summaryAr && <div className="font-bold">{result.summaryAr}</div>}
          {result.comparisonNoteAr && (
            <div className="text-[11px]" style={{ color: colors.textSecondary }}>
              {result.comparisonNoteAr}
            </div>
          )}
        </div>
      )}

      {/* Populated Trend Cards Grid */}
      {!isSearching && result && (
        <>
          {annotatedItems.length === 0 ? (
            <div
              style={{
                backgroundColor: colors.cardBg,
                borderColor: colors.border,
                color: colors.textSecondary
              }}
              className="rounded-2xl border p-5 text-center text-xs space-y-2"
            >
              <p className="font-bold">
                ما كايناش نتائج فهاد التصفية. تقدر تحيّد قيد 3/3 أو تبدل الفئة لـ «الكل» أو تعاود البحث.
              </p>
              <button
                type="button"
                onClick={() => void handleRunLiveInternetSearch(selectedCategory)}
                style={{
                  backgroundColor: colors.accentSoftBg,
                  borderColor: colors.strongBorder,
                  color: colors.accentBright
                }}
                className="px-4 py-2 rounded-xl border text-xs font-black cursor-pointer"
              >
                عاود الفحص والمقارنة للفئة المختارة
              </button>
            </div>
          ) : (
            <div className="ai-two-col-grid">
              {annotatedItems.map((item) => {
                const isQuickAdding = quickAddTarget?.id === item.id;
                const isAddedEar = Boolean(addedShopEarIds[item.id]);
                const isAddedProd = Boolean(addedProductIds[item.id]);
                const verif = item.sourceVerification;

                const statusLabel =
                  item.inventoryStatus === 'missing'
                    ? 'ناقص عندك فالمحل'
                    : item.inventoryStatus === 'low_stock'
                    ? `قليل فالمحل (${item.matchedProduct?.stock ?? 0})`
                    : `موجود فالمحل (${item.matchedProduct?.stock ?? 0})`;

                const statusColor =
                  item.inventoryStatus === 'missing'
                    ? colors.warning
                    : item.inventoryStatus === 'low_stock'
                    ? '#dc2626'
                    : colors.positive;

                return (
                  <article
                    key={item.id}
                    data-testid="morocco-trend-card"
                    style={{
                      backgroundColor: colors.cardBg,
                      borderColor:
                        verif && verif.confirmedSourcesCount >= 3
                          ? colors.strongBorder
                          : colors.border,
                      color: colors.textPrimary
                    }}
                    className="ai-card-contain rounded-2xl border p-3.5 flex flex-col justify-between gap-2.5 text-xs"
                  >
                    <div className="space-y-2.5 min-w-0">
                      {/* Clean Unboxed Metadata Line (Zero Pills) */}
                      <div
                        className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold"
                        style={{ color: colors.textMuted }}
                      >
                        <span style={{ color: colors.accentBright }}>{item.categoryLabelAr}</span>
                        <span aria-hidden="true">·</span>
                        {verif && (
                          <>
                            <span
                              className="tabular-nums font-black"
                              style={{
                                color:
                                  verif.confirmedSourcesCount >= 3
                                    ? colors.positive
                                    : colors.accentBright
                              }}
                            >
                              مؤكد {verif.confirmedSourcesCount}/3 مصادر
                            </span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <span>
                          {item.turnoverSpeed === 'very_fast' ? 'دوران فائق السرعة' : 'دوران سريع'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-extrabold" style={{ color: statusColor }}>
                          {statusLabel}
                        </span>
                      </div>

                      {/* Product Name + Commercial Name */}
                      <div className="min-w-0">
                        <h3 className="text-sm font-black leading-snug break-words">
                          {item.nameAr}
                        </h3>
                        {item.nameFr && item.nameFr !== item.nameAr && (
                          <div
                            className="text-[11px] font-mono break-words"
                            style={{ color: colors.textMuted }}
                          >
                            {item.nameFr}
                          </div>
                        )}
                      </div>

                      {/* 3-Source Cross-Comparison Matrix (Instagram vs Facebook vs Google) */}
                      {verif && (
                        <div
                          style={{
                            backgroundColor: colors.subtleBg,
                            borderColor: colors.border
                          }}
                          data-testid="three-source-comparison-box"
                          className="rounded-xl border p-2.5 space-y-1.5 text-[11px]"
                        >
                          <div className="font-black text-[11px]" style={{ color: colors.textPrimary }}>
                            مقارنة المصادر الثلاثة:
                          </div>

                          <div className="space-y-1">
                            {(
                              [
                                { key: 'instagram', label: 'إنستغرام (طندونس مبكر)', sig: verif.instagram },
                                { key: 'facebook', label: 'فيسبوك (إعلانات وبيع)', sig: verif.facebook },
                                { key: 'google', label: 'جوجل (نية الشراء)', sig: verif.google }
                              ] as const
                            ).map((row) => (
                              <div key={row.key} className="flex items-start gap-1.5 min-w-0">
                                {row.sig.detected ? (
                                  <CheckCircle2
                                    className="w-3.5 h-3.5 shrink-0 mt-0.5"
                                    style={{ color: colors.positive }}
                                  />
                                ) : (
                                  <Minus
                                    className="w-3.5 h-3.5 shrink-0 mt-0.5"
                                    style={{ color: colors.textMuted }}
                                  />
                                )}
                                <div className="min-w-0 flex-1 break-words">
                                  <span
                                    className="font-extrabold"
                                    style={{
                                      color: row.sig.detected ? colors.textPrimary : colors.textMuted
                                    }}
                                  >
                                    {row.label} ({row.sig.detected ? 'مؤكد' : 'غير كافٍ'}):{' '}
                                  </span>
                                  <span style={{ color: colors.textSecondary }}>
                                    {row.sig.signalSummaryAr}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>

                          {verif.comparisonConclusionAr && (
                            <div
                              style={{ borderColor: colors.border, color: colors.accentBright }}
                              className="pt-1.5 border-t font-bold leading-relaxed break-words"
                            >
                              خلاصة المقارنة: {verif.comparisonConclusionAr}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Small-Shop Turnover Fit */}
                      <div className="space-y-1 text-[11px] leading-relaxed break-words">
                        <div>
                          <span className="font-black">علاش يصلح لمحل صغير: </span>
                          <span style={{ color: colors.textSecondary }}>
                            {item.whyFastMovingSmallShopAr}
                          </span>
                        </div>
                      </div>

                      {/* Pricing & Margin Tabular Line */}
                      <div
                        style={{
                          backgroundColor: colors.subtleBg,
                          borderColor: colors.border
                        }}
                        className="rounded-xl border p-2.5 space-y-1 text-[11px]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 font-mono tabular-nums font-bold">
                          <span>
                            البيع: {item.suggestedSellPriceMin}–{item.suggestedSellPriceMax} {sym}
                          </span>
                          <span style={{ color: colors.textSecondary }}>
                            الجملة: {item.estimatedCostMin}–{item.estimatedCostMax} {sym}
                          </span>
                          <span style={{ color: colors.positive }}>
                            الربح ~{item.estimatedMarginPct}%
                          </span>
                        </div>
                        <div className="text-[11px] break-words" style={{ color: colors.textMuted }}>
                          {item.packSizeHint} · {item.sourcingHintAr}
                        </div>
                      </div>
                    </div>

                    {/* Inline Quick Add Form OR Manual Action Buttons */}
                    {isQuickAdding ? (
                      <form
                        onSubmit={handleConfirmAddProduct}
                        style={{
                          backgroundColor: colors.subtleBg,
                          borderColor: colors.strongBorder
                        }}
                        className="rounded-xl border p-2.5 space-y-2"
                      >
                        <div className="font-black text-[11px]">
                          إضافة «{item.nameAr}» للمحل:
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          <div>
                            <label className="block text-[10px] font-bold mb-0.5">الشراء ({sym})</label>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              dir="ltr"
                              value={draftCostPrice}
                              onChange={(e) => setDraftCostPrice(e.target.value)}
                              style={{ backgroundColor: colors.inputBg, borderColor: colors.border }}
                              className="w-full h-8 px-2 rounded-lg border font-mono text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold mb-0.5">البيع ({sym})</label>
                            <input
                              type="number"
                              step="0.01"
                              min="0.1"
                              dir="ltr"
                              value={draftSellPrice}
                              onChange={(e) => setDraftSellPrice(e.target.value)}
                              style={{ backgroundColor: colors.inputBg, borderColor: colors.border }}
                              className="w-full h-8 px-2 rounded-lg border font-mono text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold mb-0.5">الكمية</label>
                            <input
                              type="number"
                              step="1"
                              min="0"
                              dir="ltr"
                              value={draftStockQty}
                              onChange={(e) => setDraftStockQty(e.target.value)}
                              style={{ backgroundColor: colors.inputBg, borderColor: colors.border }}
                              className="w-full h-8 px-2 rounded-lg border font-mono text-xs"
                            />
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="submit"
                            disabled={isSavingProduct}
                            style={{ backgroundColor: colors.accent, color: colors.accentTextOnFill }}
                            className="flex-1 h-8 px-3 rounded-lg text-[11px] font-black cursor-pointer disabled:opacity-60"
                          >
                            {isSavingProduct ? 'جاري الحفظ...' : 'حفظ فالمخزون'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setQuickAddTarget(null)}
                            style={{ backgroundColor: colors.cardBg, borderColor: colors.border }}
                            className="h-8 px-3 rounded-lg border text-[11px] font-bold cursor-pointer"
                          >
                            إلغاء
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => handleAddToShopEar(item)}
                          disabled={isAddedEar}
                          style={{
                            backgroundColor: isAddedEar ? colors.accentSoftBg : colors.subtleBg,
                            borderColor: colors.border,
                            color: isAddedEar ? colors.positive : colors.textPrimary
                          }}
                          className="flex-1 min-h-[36px] px-2.5 py-1.5 rounded-xl border text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-80"
                        >
                          {isAddedEar ? (
                            <Check className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>{isAddedEar ? 'فودن الحانوت' : 'زيدو لقائمة الجملة'}</span>
                        </button>

                        {item.inventoryStatus === 'missing' && (
                          <button
                            type="button"
                            onClick={() => openQuickAddForm(item)}
                            disabled={isAddedProd}
                            style={{
                              backgroundColor: isAddedProd ? colors.accentSoftBg : colors.accent,
                              color: isAddedProd ? colors.positive : colors.accentTextOnFill
                            }}
                            className="flex-1 min-h-[36px] px-2.5 py-1.5 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-80"
                          >
                            {isAddedProd ? (
                              <Check className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <PackagePlus className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span>{isAddedProd ? 'تزاد فالمحل' : 'أضف للمحل'}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {/* Grounded Google Search Web Citations across Instagram, Facebook & Google */}
          {result.webSources && result.webSources.length > 0 && (
            <section
              style={{
                backgroundColor: colors.cardBg,
                borderColor: colors.border,
                color: colors.textPrimary
              }}
              className="rounded-2xl border p-3.5 space-y-2 text-xs"
            >
              <div className="font-black flex items-center gap-1.5 text-[11px]">
                <Globe className="w-3.5 h-3.5 shrink-0" style={{ color: colors.accentBright }} />
                <span>
                  روابط المصادر الحية المفحوصة عبر إنستغرام وفيسبوك وجوجل ({result.webSources.length})
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {result.webSources.map((src, idx) => (
                  <a
                    key={idx}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      backgroundColor: colors.subtleBg,
                      borderColor: colors.border,
                      color: colors.accentBright
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold hover:underline max-w-full"
                  >
                    <ExternalLink className="w-3 h-3 shrink-0" />
                    <span style={{ color: colors.textMuted }} className="shrink-0">
                      [{channelLabel(src.sourceChannel)}]
                    </span>
                    <span className="truncate max-w-[220px]">
                      {src.title || src.url.replace(/^https?:\/\/(www\.)?/i, '').split('/')[0]}
                    </span>
                  </a>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};
