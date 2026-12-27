import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  BadgeAlert,
  BarChart3,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleDollarSign,
  Clock,
  Coins,
  CreditCard,
  Flame,
  HelpCircle,
  Layers,
  LineChart,
  MoveRight,
  Package,
  PackageCheck,
  PackageMinus,
  Percent,
  RefreshCw,
  Repeat,
  Scale,
  Search,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  TrendingDown,
  TrendingUp,
  Truck,
  Users,
  Wallet
} from 'lucide-react';
import { usePos } from '../../context/PosContext';
import {
  computeStoreIntelligenceReport,
  StoreIntelligenceReport
} from '../../utils/storeIntelligenceEngine';
import {
  AI_ASSISTANT_THEMES,
  AiAssistantThemeDefinition,
  computeAssistantVisualCockpit,
  loadAiAssistantThemePrefs,
  resolveEffectiveAiThemeId
} from '../../utils/aiAssistantTheme';
import { AssistantVisualCockpit } from './AssistantVisualCockpit';

export interface StoreIntelligenceHubProps {
  onSelectAction?: (actionText: string) => void;
  theme?: AiAssistantThemeDefinition;
  monthlyTargetOverride?: number;
  onUpdateMonthlyTarget?: (newTarget: number) => void;
}

export const StoreIntelligenceHub: React.FC<StoreIntelligenceHubProps> = ({
  onSelectAction,
  theme: propTheme,
  monthlyTargetOverride,
  onUpdateMonthlyTarget
}) => {
  const {
    products,
    categories,
    orders,
    customers,
    creditTransactions,
    supplierInvoices,
    expenses,
    currentShift,
    currencySymbol
  } = usePos();

  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    'profit_reinvestment': true,
    'stagnant_capital': true,
    'item_1': true,
    'item_11': true,
    'item_20': true
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [filterTag, setFilterTag] = useState<'all' | 'money' | 'stock' | 'customers' | 'pricing'>('all');

  const report: StoreIntelligenceReport = useMemo(() => {
    return computeStoreIntelligenceReport({
      products,
      categories,
      orders,
      customers,
      creditTransactions,
      supplierInvoices,
      expenses,
      currentShift,
      currencySymbol
    });
  }, [
    products,
    categories,
    orders,
    customers,
    creditTransactions,
    supplierInvoices,
    expenses,
    currentShift,
    currencySymbol
  ]);

  const theme = useMemo(() => {
    if (propTheme) return propTheme;
    const prefs = loadAiAssistantThemePrefs();
    return AI_ASSISTANT_THEMES[resolveEffectiveAiThemeId(prefs)];
  }, [propTheme]);
  const t = theme.tokens;

  const cockpit = useMemo(() => {
    return computeAssistantVisualCockpit({
      products,
      orders,
      customers,
      report,
      monthlyTargetOverride
    });
  }, [products, orders, customers, report, monthlyTargetOverride]);

  const toggleSection = (key: string) => {
    setExpandedSections((prev) => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const expandAll = () => {
    const allKeys: Record<string, boolean> = {
      profit_reinvestment: true,
      stagnant_capital: true
    };
    for (let i = 1; i <= 20; i++) {
      allKeys[`item_${i}`] = true;
    }
    setExpandedSections(allKeys);
  };

  const collapseAll = () => {
    setExpandedSections({});
  };

  return (
    <div className="space-y-3.5 sm:space-y-4 pb-16 w-full max-w-full min-w-0" style={{ color: t.textPrimary }}>
      {/* Top Banner: Quick Summary & Filter */}
      <div
        className="ai-card-contain p-3 sm:p-4 rounded-3xl border shadow-sm space-y-3 transition-colors"
        style={{
          backgroundColor: t.cardBg,
          borderColor: t.cardStrongBorder,
          color: t.textPrimary
        }}
      >
        <div className="flex items-center justify-between gap-2 flex-wrap min-w-0">
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <div
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl flex items-center justify-center border shrink-0"
              style={{
                backgroundColor: t.accentSoftBg,
                borderColor: t.cardStrongBorder,
                color: t.accentBright
              }}
            >
              <Bot className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-sm sm:text-lg font-black tracking-tight break-words" style={{ color: t.textPrimary }}>
                عقل التجارة والذكاء المالي
              </h2>
              <p className="text-[11px] sm:text-xs font-medium break-words" style={{ color: t.textSecondary }}>
                20 أداة ذكية + دورة الفلوس واستثمار الربح الحقيقي · ستايل: {theme.nameAr}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={expandAll}
              className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all"
              style={{
                backgroundColor: t.cardSubtleBg,
                borderColor: t.cardBorder,
                color: t.textPrimary
              }}
            >
              فتح الكل
            </button>
            <button
              type="button"
              onClick={collapseAll}
              className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all"
              style={{
                backgroundColor: t.cardSubtleBg,
                borderColor: t.cardBorder,
                color: t.textPrimary
              }}
            >
              طي الكل
            </button>
          </div>
        </div>

        {/* Quick Search */}
        <div className="relative">
          <Search className="w-4 h-4 absolute start-3 top-3" style={{ color: t.textMuted }} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث في الأدوات الـ 20 (مثلاً: دورة الفلوس، ساعة الربح، تصنيف ABC)..."
            className="w-full ps-9 pe-3 py-2 border rounded-2xl text-xs focus:outline-hidden"
            style={{
              backgroundColor: t.inputBg,
              borderColor: t.cardBorder,
              color: t.textPrimary
            }}
          />
        </div>
      </div>

      {/* NEW VISUAL COCKPIT: Curves, Store Health, Tomorrow Forecast, Heatmap, Monthly Target, Riskiest Debt, Stagnant Goods */}
      <AssistantVisualCockpit
        theme={theme}
        cockpit={cockpit}
        currencySymbol={currencySymbol}
        onUpdateMonthlyTarget={(val) => onUpdateMonthlyTarget?.(val)}
        onAskAi={onSelectAction}
      />

      {/* TOP FOCAL CARD 1: فين يدور الربح (أهم واحدة) */}
      <div
        className="ai-card-contain p-3 sm:p-4 rounded-3xl border-2 space-y-3 shadow-xs transition-colors"
        style={{
          backgroundColor: t.cardBg,
          borderColor: t.cardStrongBorder,
          color: t.textPrimary
        }}
      >
        <div
          onClick={() => toggleSection('profit_reinvestment')}
          className="flex items-center justify-between gap-2 cursor-pointer select-none min-w-0"
        >
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-black shadow-xs shrink-0">
              <Flame className="w-4 h-4 text-amber-300" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
                <span className="text-[11px] font-black px-2 py-0.5 rounded-lg bg-emerald-600 text-white shrink-0">
                  أهم وحدة
                </span>
                <h3 className="font-black text-xs sm:text-base leading-snug break-words" style={{ color: t.textPrimary }}>
                  فين يدور الربح: استثمار أرباح السلع الأكثر طلباً
                </h3>
              </div>
              <p className="text-[10.5px] sm:text-[11px] font-medium break-words mt-0.5" style={{ color: t.accentBright }}>
                الربح الناتج بالسلعة والأصناف المربحة اللي عليها طلب، واقتراح فين تستثمر الربح باش تبدا الدورة من جديد
              </p>
            </div>
          </div>
          {expandedSections['profit_reinvestment'] ? (
            <ChevronUp className="w-5 h-5 shrink-0" style={{ color: t.accentBright }} />
          ) : (
            <ChevronDown className="w-5 h-5 shrink-0" style={{ color: t.accentBright }} />
          )}
        </div>

        {expandedSections['profit_reinvestment'] && (
          <div className="space-y-3 pt-2 border-t min-w-0" style={{ borderColor: t.cardBorder }}>
            <div className="ai-two-col-grid sm:gap-2.5">
              <div
                className="ai-card-contain p-2.5 sm:p-3 rounded-2xl border"
                style={{ backgroundColor: t.cardSubtleBg, borderColor: t.cardBorder }}
              >
                <div className="text-[10px] font-bold break-words" style={{ color: t.textMuted }}>الربح الصافي المحقق في المتجر</div>
                <div className="ai-fluid-number font-black tabular-nums mt-0.5" style={{ color: t.accentBright }}>
                  {report.profitReinvestment.totalNetProfitGenerated.toFixed(2)} {currencySymbol}
                </div>
                <div className="text-[10px] mt-0.5 break-words" style={{ color: t.textMuted }}>جاهز للدوران في سلع جديدة</div>
              </div>
              <div
                className="ai-card-contain p-2.5 sm:p-3 rounded-2xl border"
                style={{ backgroundColor: t.cardSubtleBg, borderColor: t.cardBorder }}
              >
                <div className="text-[10px] font-bold break-words" style={{ color: t.textMuted }}>المبلغ المقترح لإعادة الاستثمار</div>
                <div className="ai-fluid-number font-black tabular-nums mt-0.5" style={{ color: t.textPrimary }}>
                  {report.profitReinvestment.totalSuggestedReinvest.toFixed(2)} {currencySymbol}
                </div>
                <div className="text-[10px] font-bold mt-0.5 break-words" style={{ color: t.accentBright }}>
                  مع إبقاء 20% كاحتياطي أمان في الكيس
                </div>
              </div>
            </div>

            <div className="space-y-1.5 min-w-0">
              <div className="text-xs font-black break-words" style={{ color: t.textSecondary }}>
                الأصناف المقترحة لتدوير الربح فيها الآن (أعلى عائد دوران):
              </div>
              <div className="ai-two-col-grid sm:grid-cols-3">
                {report.profitReinvestment.highDemandWinningProducts.map((item, idx) => (
                  <div
                    key={idx}
                    className="ai-card-contain p-2.5 sm:p-3 rounded-2xl border space-y-1"
                    style={{ backgroundColor: t.cardSubtleBg, borderColor: t.cardBorder }}
                  >
                    <div className="font-black text-xs break-words" style={{ color: t.textPrimary }}>
                      {item.product.name}
                    </div>
                    <div className="text-[11px] font-bold tabular-nums break-words" style={{ color: t.accentBright }}>
                      مبلغ الاستثمار: {item.suggestedReinvestAmount} {currencySymbol}
                    </div>
                    <p className="text-[10px] leading-relaxed break-words" style={{ color: t.textMuted }}>{item.reason}</p>
                  </div>
                ))}
              </div>
            </div>

            <div
              className="p-3 rounded-2xl text-xs font-bold leading-relaxed break-words"
              style={{ backgroundColor: t.accentSoftBg, color: t.textPrimary }}
            >
              💡 {report.profitReinvestment.strategicAdvice}
            </div>
          </div>
        )}
      </div>

      {/* TOP FOCAL CARD 2: السلعة الحابسة */}
      <div
        className="ai-card-contain p-3 sm:p-4 rounded-3xl border-2 space-y-3 shadow-xs transition-colors"
        style={{
          backgroundColor: t.cardBg,
          borderColor: t.danger,
          color: t.textPrimary
        }}
      >
        <div
          onClick={() => toggleSection('stagnant_capital')}
          className="flex items-center justify-between gap-2 cursor-pointer select-none min-w-0"
        >
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-rose-600 text-white flex items-center justify-center font-black shadow-xs shrink-0">
              <PackageMinus className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
                <span className="text-[11px] font-black px-2 py-0.5 rounded-lg bg-rose-600 text-white shrink-0">
                  تجميد رأس المال
                </span>
                <h3 className="font-black text-xs sm:text-base leading-snug break-words" style={{ color: t.textPrimary }}>
                  السلعة الحابسة: السلعة الراقدة اللي حابسة رأس المال
                </h3>
              </div>
              <p className="text-[10.5px] sm:text-[11px] font-medium break-words mt-0.5" style={{ color: t.danger }}>
                رأس مال معطل في الرف بدون دوران لأكثر من 45 يوماً؛ خطة تحرير السيولة فوراً
              </p>
            </div>
          </div>
          {expandedSections['stagnant_capital'] ? (
            <ChevronUp className="w-5 h-5 text-rose-700 shrink-0" />
          ) : (
            <ChevronDown className="w-5 h-5 text-rose-700 shrink-0" />
          )}
        </div>

        {expandedSections['stagnant_capital'] && (
          <div className="space-y-3 pt-2 border-t border-rose-200 dark:border-rose-800/60 min-w-0">
            <div className="ai-card-contain p-2.5 sm:p-3 rounded-2xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] text-slate-500 font-bold">إجمالي رأس المال المحبوس</div>
                <div className="ai-fluid-number font-black text-rose-600 tabular-nums">
                  {report.stagnantCapital.totalFrozenCapital.toFixed(2)} {currencySymbol}
                </div>
              </div>
              <span className="text-xs font-bold px-2.5 py-1 rounded-xl bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 shrink-0">
                {report.stagnantCapital.items.length} سلع راقدة
              </span>
            </div>

            <div className="ai-two-col-grid">
              {report.stagnantCapital.items.slice(0, 4).map((it, idx) => (
                <div
                  key={idx}
                  className="ai-card-contain p-2.5 sm:p-3 rounded-2xl bg-white dark:bg-slate-900 border border-rose-100 dark:border-rose-900/60 space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1 min-w-0">
                    <span className="font-black text-xs text-slate-900 dark:text-white break-words min-w-0">
                      {it.product.name}
                    </span>
                    <span className="text-[11px] font-mono font-bold text-rose-600 shrink-0">
                      {it.frozenValue.toFixed(2)} {currencySymbol}
                    </span>
                  </div>
                  <p className="text-[10.5px] sm:text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed break-words">
                    {it.actionPlan}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* THE 20 NUMBERED IDEAS IN EXACT ORDER */}
      <div className="space-y-3">
        {/* 1. تحليل السلة */}
        <IdeaCard
          index={1}
          title="تحليل السلة: شنو كيتشرى مع شنو، واقترح تحطهم قراب"
          subtitle="تحليل الفواتير لمعرفة المنتجات المتلازمة واقتراح ترتيب الرفوف"
          icon={ShoppingBag}
          theme={theme}
          isExpanded={Boolean(expandedSections['item_1'])}
          onToggle={() => toggleSection('item_1')}
        >
          <div className="space-y-2.5">
            <div className="text-xs text-slate-600 dark:text-slate-300">
              أفضل السلع المشتراة معاً في نفس التذكرة وترتيبها المقترح في المحل:
            </div>
            <div className="ai-two-col-grid sm:gap-2.5">
              {report.basketAnalysis.map((b, idx) => (
                <div
                  key={idx}
                  className="ai-card-contain p-2.5 sm:p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center gap-1 font-black text-xs text-slate-900 dark:text-white">
                    <span className="break-words">{b.productA.name}</span>
                    <span className="text-emerald-600 font-bold">+</span>
                    <span className="break-words">{b.productB.name}</span>
                  </div>
                  <div className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold break-words">
                    تم شراؤهما معاً {b.pairCount} مرات ({b.togetherRatio}% من السلات)
                  </div>
                  <p className="text-[10.5px] sm:text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed bg-white/70 dark:bg-slate-900/60 p-2 rounded-xl break-words">
                    🎯 <b>خطة العرض:</b> {b.placementAdvice}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </IdeaCard>

        {/* 2. تجربة الثمن */}
        <IdeaCard
          index={2}
          title="تجربة الثمن: الثمن اللي يعطي أكبر ربح، ماشي أكبر مبيعات"
          subtitle="حساب مرونة السعر لتحديد السعر الذي يعظم الربح الصافي الإجمالي"
          icon={CircleDollarSign}
          theme={theme}
          isExpanded={Boolean(expandedSections['item_2'])}
          onToggle={() => toggleSection('item_2')}
        >
          <div className="ai-two-col-grid sm:gap-2.5">
            {report.priceElasticity.slice(0, 4).map((pe, idx) => (
              <div
                key={idx}
                className="ai-card-contain p-2.5 sm:p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-1 min-w-0">
                  <span className="font-black text-xs text-slate-900 dark:text-white break-words min-w-0">
                    {pe.product.name}
                  </span>
                  <span className="text-[10.5px] font-bold text-slate-500 shrink-0">
                    الحالي: {pe.currentPrice.toFixed(2)} {currencySymbol}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-bold">
                  <span>السعر الأمثل للربح:</span>
                  <span className="text-emerald-600 font-black tabular-nums">
                    {pe.optimalPrice.toFixed(2)} {currencySymbol}
                  </span>
                </div>
                <p className="text-[10.5px] sm:text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed break-words">
                  {pe.recommendation}
                </p>
              </div>
            ))}
          </div>
        </IdeaCard>

        {/* 3. تصنيف ABC */}
        <IdeaCard
          index={3}
          title="تصنيف ABC: A ما خاصهاش تسالي، B متوسطة، C شادة البلاصة والفلوس وربحها قليل"
          subtitle="تقسيم المخزون حسب العائد لتركيز رأس المال على المنتجات الحيوية"
          icon={Layers}
          theme={theme}
          isExpanded={Boolean(expandedSections['item_3'])}
          onToggle={() => toggleSection('item_3')}
        >
          <div className="space-y-3 min-w-0">
            <div className="ai-two-col-grid sm:grid-cols-3 text-center">
              <div className="ai-card-contain p-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700">
                <div className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300">صنف A (ما خاصهاش تسالي)</div>
                <div className="ai-fluid-number font-black text-emerald-600 mt-0.5">{report.abcClassification.summary.countA} سلع</div>
                <div className="text-[10px] text-slate-400">75% من المداخيل</div>
              </div>
              <div className="ai-card-contain p-2.5 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-300 dark:border-blue-700">
                <div className="text-[10px] font-bold text-blue-800 dark:text-blue-300">صنف B (متوسطة)</div>
                <div className="ai-fluid-number font-black text-blue-600 mt-0.5">{report.abcClassification.summary.countB} سلع</div>
                <div className="text-[10px] text-slate-400">17% من المداخيل</div>
              </div>
              <div className="ai-card-contain p-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 col-span-2 sm:col-span-1">
                <div className="text-[10px] font-bold text-amber-800 dark:text-amber-300">صنف C (شادة البلاصة)</div>
                <div className="ai-fluid-number font-black text-amber-600 mt-0.5">{report.abcClassification.summary.countC} سلع</div>
                <div className="text-[10px] text-slate-400">8% من المداخيل</div>
              </div>
            </div>

            <div className="space-y-1.5 min-w-0">
              <div className="text-xs font-bold">عينة من سلع الصنف A ذات الأولوية القصوى:</div>
              <div className="ai-two-col-grid sm:grid-cols-3">
                {report.abcClassification.itemsA.slice(0, 3).map((it, idx) => (
                  <div key={idx} className="ai-card-contain p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
                    <div className="font-black break-words">{it.product.name}</div>
                    <div className="text-[10px] text-emerald-600 font-bold mt-1">المساهمة: {it.sharePercent}%</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </IdeaCard>

        {/* 4. سرعة دوران الفلوس */}
        <IdeaCard
          index={4}
          title="سرعة دوران الفلوس: الربح في شحال من نهار وبشحال من فلوس مجمدة، وفين فلوسك خدامة وفين ناعسة"
          subtitle="قياس حركة رأس المال وتحديد أين تتحرك السيولة بسرعة وأين ترقد"
          icon={Coins}
          theme={theme}
          isExpanded={Boolean(expandedSections['item_4'])}
          onToggle={() => toggleSection('item_4')}
        >
          <div className="space-y-3 min-w-0">
            <div className="ai-two-col-grid">
              <div className="ai-card-contain p-2.5 sm:p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300">
                <div className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">فلوسك خدامة وكتدور</div>
                <div className="ai-fluid-number font-black text-emerald-600 mt-1 tabular-nums">
                  {report.cashVelocity.activeCapital.toFixed(2)} {currencySymbol}
                </div>
              </div>
              <div className="ai-card-contain p-2.5 sm:p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300">
                <div className="text-[11px] font-bold text-rose-800 dark:text-rose-300">فلوس ناعسة ومجمدة</div>
                <div className="ai-fluid-number font-black text-rose-600 mt-1 tabular-nums">
                  {report.cashVelocity.sleepingCapital.toFixed(2)} {currencySymbol}
                </div>
              </div>
            </div>

            <div className="ai-two-col-grid">
              {report.cashVelocity.items.slice(0, 4).map((it, idx) => (
                <div key={idx} className="ai-card-contain p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-xs flex flex-wrap items-center justify-between gap-1.5">
                  <div className="min-w-0 flex-1">
                    <div className="font-bold break-words">{it.product.name}</div>
                    <div className="text-[10px] text-slate-500">رأس المال: {it.frozenCapital.toFixed(2)} {currencySymbol}</div>
                  </div>
                  <span className={`text-[10px] font-black px-2 py-0.5 rounded-md shrink-0 ${
                    it.status === 'active' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300' : 'bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-300'
                  }`}>
                    {it.statusLabel}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </IdeaCard>

        {/* 5. تقسيم الزبناء */}
        <IdeaCard
          index={5}
          title="تقسيم الزبناء"
          subtitle="تصنيف الزبناء حسب الشراء والتردد والكريدي لتقديم المعاملة المناسبة"
          icon={Users}
          theme={theme}
          isExpanded={Boolean(expandedSections['item_5'])}
          onToggle={() => toggleSection('item_5')}
        >
          <div className="ai-two-col-grid sm:gap-2.5">
            {report.customerSegmentation.map((seg) => (
              <div key={seg.id} className="ai-card-contain p-2.5 sm:p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="font-black text-xs text-slate-900 dark:text-white break-words">{seg.labelAr}</span>
                  <span className="text-xs font-bold text-emerald-600 shrink-0">{seg.count} زبون</span>
                </div>
                <div className="text-[10.5px] sm:text-[11px] text-slate-500 break-words">
                  إجمالي الشراء: {seg.totalSpend.toFixed(0)} {currencySymbol} · الكريدي: {seg.totalBalance.toFixed(0)} {currencySymbol}
                </div>
                <p className="text-[10.5px] sm:text-[11px] text-slate-600 dark:text-slate-400 bg-white/70 dark:bg-slate-900/60 p-2 rounded-xl break-words">
                  {seg.advice}
                </p>
              </div>
            ))}
          </div>
        </IdeaCard>

        {/* 6. المنتوجات اللي كياكلو بعضياتهم */}
        <IdeaCard
          index={6}
          title="المنتوجات اللي كياكلو بعضياتهم: واش الجديد زاد البيع الكلي ولا غير خدا بلاصة لاخر"
          subtitle="كشف التآكل الداخلي بين منتجات نفس الصنف لضمان نمو البيع الإجمالي"
          icon={Repeat}
          theme={theme}
          isExpanded={Boolean(expandedSections['item_6'])}
          onToggle={() => toggleSection('item_6')}
        >
          <div className="space-y-2">
            {report.cannibalization.map((c, idx) => (
              <div key={idx} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
                <div className="font-black text-slate-900 dark:text-white">الصنف: {c.categoryName}</div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                  السلعة القديمة: <b>{c.establishedProduct.name}</b> ↔ السلعة الجديدة: <b>{c.newProduct.name}</b>
                </div>
                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 font-medium leading-relaxed">
                  {c.verdict}
                </div>
              </div>
            ))}
          </div>
        </IdeaCard>

        {/* 7. ساعة الربح */}
        <IdeaCard
          index={7}
          title="ساعة الربح"
          subtitle="تحديد الساعات الذهبية الأكثر ربحية خلال اليوم وتوزيع النشاط"
          icon={Clock}
          theme={theme}
          isExpanded={Boolean(expandedSections['item_7'])}
          onToggle={() => toggleSection('item_7')}
        >
          <div className="space-y-3">
            <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 text-amber-950 dark:text-amber-200 text-xs font-bold">
              ⭐ {report.goldenHour.summary}
            </div>
            <div className="ai-two-col-grid sm:grid-cols-4">
              {report.goldenHour.peakHours.map((h, idx) => (
                <div key={idx} className="ai-card-contain p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-300 text-center space-y-1">
                  <div className="text-[11px] font-bold text-slate-500">{h.hourLabel}</div>
                  <div className="text-xs sm:text-sm font-black text-emerald-600 tabular-nums">+{h.profit.toFixed(0)} {currencySymbol} ربح</div>
                  <div className="text-[10px] text-slate-400">{h.ordersCount} عمليات بيع</div>
                </div>
              ))}
            </div>
          </div>
        </IdeaCard>

        {/* 8. تقييم الكريدي */}
        <IdeaCard
          index={8}
          title="تقييم الكريدي: واش كيخلص في الوقت، أقصى مبلغ بلا خطر، وواش الكريدي كيجيب ربح ولا مجمد الفلوس"
          subtitle="تقييم أمان الدين لكل زبون ومقارنة الربح المحقق برأس المال المعطل"
          icon={CreditCard}
          theme={theme}
          isExpanded={Boolean(expandedSections['item_8'])}
          onToggle={() => toggleSection('item_8')}
        >
          <div className="ai-two-col-grid sm:gap-2.5">
            {report.creditEvaluation.map((ce, idx) => (
              <div key={idx} className="ai-card-contain p-2.5 sm:p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="font-black text-slate-900 dark:text-white break-words">{ce.customer.name}</span>
                  <span className={`text-[10px] font-black px-2 py-0.5 rounded-md shrink-0 ${
                    ce.riskLevel === 'safe' ? 'bg-emerald-100 text-emerald-800' : ce.riskLevel === 'warning' ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800'
                  }`}>
                    {ce.riskLabel}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-1 text-[10.5px] sm:text-[11px] text-slate-600 dark:text-slate-400">
                  <span>الكريدي: <b>{ce.currentBalance.toFixed(2)} {currencySymbol}</b></span>
                  <span>السقف: <b>{ce.safeCreditLimit.toFixed(2)} {currencySymbol}</b></span>
                </div>
                <p className="text-[10.5px] sm:text-[11px] text-slate-600 dark:text-slate-400 bg-white/70 dark:bg-slate-900/60 p-2 rounded-xl break-words">
                  {ce.verdict}
                </p>
              </div>
            ))}
          </div>
        </IdeaCard>

        {/* 9. الكمية الصحيحة للطلب */}
        <IdeaCard
          index={9}
          title="الكمية الصحيحة للطلب: العدد اللي يربحني، ماشي اللي يبغي المورد يبيعو ليا، مع حساب الخسارة والصلاحية"
          subtitle="حساب الحجم الاقتصادي للطلبية لمنع التكدس والتلف وانتهاء الصلاحية"
          icon={PackageCheck}
          theme={theme}
          isExpanded={Boolean(expandedSections['item_9'])}
          onToggle={() => toggleSection('item_9')}
        >
          <div className="ai-two-col-grid sm:gap-2.5">
            {report.optimalOrderQuantities.map((item, idx) => (
              <div key={idx} className="ai-card-contain p-2.5 sm:p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-1 min-w-0">
                  <span className="font-black text-slate-900 dark:text-white break-words min-w-0">{item.product.name}</span>
                  <span className="text-[11px] font-black text-emerald-600 shrink-0">طلب: {item.suggestedQty} حبة</span>
                </div>
                <p className="text-[10.5px] sm:text-[11px] text-slate-600 dark:text-slate-400 break-words">{item.reasoning}</p>
              </div>
            ))}
          </div>
        </IdeaCard>

        {/* 10. علاش نقص البيع */}
        <IdeaCard
          index={10}
          title="علاش نقص البيع: واش سالات السلعة، زدت الثمن، دخل منتوج آخر، ولا نهار ضعيف"
          subtitle="تشخيص الأسباب الحقيقية وراء تراجع مبيعات أي صنف"
          icon={TrendingDown}
          theme={theme}
          isExpanded={Boolean(expandedSections['item_10'])}
          onToggle={() => toggleSection('item_10')}
        >
          <div className="ai-two-col-grid sm:gap-2.5">
            {report.salesDipDiagnosis.map((item, idx) => (
              <div key={idx} className="ai-card-contain p-2.5 sm:p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-1 min-w-0">
                  <span className="font-black text-slate-900 dark:text-white break-words min-w-0">{item.product.name}</span>
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 shrink-0">
                    {item.rootCauseLabel}
                  </span>
                </div>
                <p className="text-[10.5px] sm:text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed bg-white/70 dark:bg-slate-900/60 p-2 rounded-xl break-words">
                  {item.explanation}
                </p>
              </div>
            ))}
          </div>
        </IdeaCard>

        {/* 11. أهم 3 حاجات اليوم */}
        <IdeaCard
          index={11}
          title="أهم 3 حاجات اليوم: مرتبين بالفلوس، شنو نربح إلا درتها وشنو نخسر إلا ما درتهاش"
          subtitle="الأولويات الثلاث الكبرى اليوم مرتبة بالأثر المالي المباشر"
          icon={Flame}
          theme={theme}
          isExpanded={Boolean(expandedSections['item_11'])}
          onToggle={() => toggleSection('item_11')}
        >
          <div className="space-y-2.5 min-w-0">
            {report.top3DailyPriorities.map((p) => (
              <div key={p.rank} className="ai-card-contain p-3 sm:p-3.5 rounded-2xl bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-slate-900 dark:bg-emerald-600 text-white flex items-center justify-center font-black text-xs shrink-0">
                      {p.rank}
                    </span>
                    <span className="font-black text-slate-900 dark:text-white text-xs sm:text-sm break-words min-w-0">{p.title}</span>
                  </div>
                  <span className="text-xs font-black text-emerald-600 font-mono shrink-0">
                    ~{p.monetaryValue} {currencySymbol}
                  </span>
                </div>
                <div className="ai-two-col-grid text-[10.5px] sm:text-[11px]">
                  <div className="ai-card-contain p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200">
                    <b>شنو نربح إلا درتها:</b> {p.whatYouGain}
                  </div>
                  <div className="ai-card-contain p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200">
                    <b>شنو نخسر إلا ما درتهاش:</b> {p.whatYouLose}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </IdeaCard>

        {/* 12. بصمة المنتوج الرابح */}
        <IdeaCard
          index={12}
          title="بصمة المنتوج الرابح: شنو مشترك بين الرابحين، باش السلعة الجديدة تشبه ليهم"
          subtitle="الخصائص المشتركة لأفضل المنتجات مبيعاً لاختيار السلع الجديدة بنجاح"
          icon={Sparkles}
          theme={theme}
          isExpanded={Boolean(expandedSections['item_12'])}
          onToggle={() => toggleSection('item_12')}
        >
          <div className="ai-card-contain p-3 sm:p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
            <div className="ai-two-col-grid sm:grid-cols-4 text-center">
              <div className="ai-card-contain p-2 rounded-xl bg-white dark:bg-slate-900 border">
                <div className="text-[10px] text-slate-400">متوسط السعر الرابح</div>
                <div className="ai-fluid-number font-black text-slate-900 dark:text-white mt-0.5">{report.winningFingerprint.avgPrice.toFixed(2)} {currencySymbol}</div>
              </div>
              <div className="ai-card-contain p-2 rounded-xl bg-white dark:bg-slate-900 border">
                <div className="text-[10px] text-slate-400">نطاق السعر السريع</div>
                <div className="ai-fluid-number font-black text-slate-900 dark:text-white mt-0.5">{report.winningFingerprint.priceRange[0]} - {report.winningFingerprint.priceRange[1]} {currencySymbol}</div>
              </div>
              <div className="ai-card-contain p-2 rounded-xl bg-white dark:bg-slate-900 border">
                <div className="text-[10px] text-slate-400">متوسط الهامش</div>
                <div className="ai-fluid-number font-black text-emerald-600 mt-0.5">{report.winningFingerprint.avgMarginPercent}%</div>
              </div>
              <div className="ai-card-contain p-2 rounded-xl bg-white dark:bg-slate-900 border">
                <div className="text-[10px] text-slate-400">أقوى تصنيف</div>
                <div className="text-xs sm:text-base font-black text-slate-900 dark:text-white break-words mt-0.5">{report.winningFingerprint.topCategories[0] || 'عام'}</div>
              </div>
            </div>
            <div className="p-2.5 sm:p-3 rounded-xl bg-emerald-100/60 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 leading-relaxed font-bold break-words">
              💡 {report.winningFingerprint.ruleOfThumb}
            </div>
          </div>
        </IdeaCard>

        {/* 13. واش العرض نفع بصح */}
        <IdeaCard
          index={13}
          title="واش العرض نفع بصح: قارن قبل العرض وبعدو والربح الصافي من بعد التخفيض"
          subtitle="تقييم حقيقي للعروض والتخفيضات للتأكد من نمو الربح الصافي وليس الهدر"
          icon={Percent}
          theme={theme}
          isExpanded={Boolean(expandedSections['item_13'])}
          onToggle={() => toggleSection('item_13')}
        >
          <div className="ai-two-col-grid sm:gap-2.5">
            {report.promotionEffectiveness.map((pe, idx) => (
              <div key={idx} className="ai-card-contain p-2.5 sm:p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-1 font-black">
                  <span className="break-words">{pe.productName}</span>
                  <span className={`shrink-0 ${pe.isProfitable ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {pe.netProfitDifference > 0 ? `+${pe.netProfitDifference}` : pe.netProfitDifference} {currencySymbol}
                  </span>
                </div>
                <p className="text-[10.5px] sm:text-[11px] text-slate-600 dark:text-slate-400 bg-white/70 dark:bg-slate-900/60 p-2 rounded-xl break-words">
                  {pe.verdict}
                </p>
              </div>
            ))}
          </div>
        </IdeaCard>

        {/* 14. المورد كيزيد عليك بشوية */}
        <IdeaCard
          index={14}
          title="المورد كيزيد عليك بشوية"
          subtitle="كشف الزيادات الخفية والتدريجية في فواتير الشراء لحماية هامش الربح"
          icon={Truck}
          theme={theme}
          isExpanded={Boolean(expandedSections['item_14'])}
          onToggle={() => toggleSection('item_14')}
        >
          <div className="ai-two-col-grid sm:gap-2.5">
            {report.supplierCreep.map((sc, idx) => (
              <div key={idx} className="ai-card-contain p-2.5 sm:p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-amber-300 dark:border-amber-800 space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-1 font-black">
                  <span className="break-words">{sc.product.name}</span>
                  <span className="text-rose-600 font-bold shrink-0">+{sc.costIncrease.toFixed(2)} {currencySymbol} شراء</span>
                </div>
                <div className="text-[10.5px] sm:text-[11px] text-slate-600 dark:text-slate-400 break-words">
                  سعر الشراء ارتفع من {sc.previousCost.toFixed(2)} إلى {sc.latestCost.toFixed(2)} {currencySymbol}.
                </div>
                <p className="text-[10.5px] sm:text-[11px] text-amber-800 dark:text-amber-300 font-medium break-words">
                  {sc.warningText}
                </p>
              </div>
            ))}
          </div>
        </IdeaCard>

        {/* 15. السلعة اللي كتجيب الزبون */}
        <IdeaCard
          index={15}
          title="السلعة اللي كتجيب الزبون: ربحها قليل بوحدها ولكن كتجيب بيع آخر رابح معاها"
          subtitle="حماية السلع الجاذبة للزبائن (Loss Leaders) التي تدفع مبيعات سلع أخرى مربحة"
          icon={MagnetIcon}
          theme={theme}
          isExpanded={Boolean(expandedSections['item_15'])}
          onToggle={() => toggleSection('item_15')}
        >
          <div className="ai-two-col-grid sm:gap-2.5">
            {report.customerMagnets.map((cm, idx) => (
              <div key={idx} className="ai-card-contain p-2.5 sm:p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1 text-xs">
                <div className="font-black text-slate-900 dark:text-white break-words">{cm.magnetProduct.name}</div>
                <p className="text-[10.5px] sm:text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed bg-white/70 dark:bg-slate-900/60 p-2 rounded-xl break-words">
                  {cm.verdict}
                </p>
              </div>
            ))}
          </div>
        </IdeaCard>

        {/* 16. الثمن الغلط */}
        <IdeaCard
          index={16}
          title="الثمن الغلط: ثمن قديم، كود مبدل، بيع بأقل من ثمن الشراء، ثمن تبدل فجأة، جوج منتوجات بنفس الكود"
          subtitle="حماية فورية من أخطاء التسعير وتكرار الباركود لتفادي النزيف المالي"
          icon={ShieldAlert}
          theme={theme}
          isExpanded={Boolean(expandedSections['item_16'])}
          onToggle={() => toggleSection('item_16')}
        >
          {report.pricingAnomalies.length === 0 ? (
            <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 text-emerald-800 dark:text-emerald-300 text-xs font-bold break-words">
              ✅ جميع الأثمان والكود بارات مضبوطة بدون أخطاء بيع بخسارة أو باركود مكرر.
            </div>
          ) : (
            <div className="ai-two-col-grid sm:gap-2.5">
              {report.pricingAnomalies.map((pa, idx) => (
                <div key={idx} className="ai-card-contain p-2.5 sm:p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 space-y-1.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-1 min-w-0">
                    <span className="font-black text-rose-950 dark:text-rose-200 break-words min-w-0">{pa.product.name}</span>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-rose-600 text-white shrink-0">
                      {pa.anomalyLabel}
                    </span>
                  </div>
                  <p className="text-[10.5px] sm:text-[11px] text-rose-800 dark:text-rose-300 leading-relaxed break-words">
                    {pa.detail}
                  </p>
                </div>
              ))}
            </div>
          )}
        </IdeaCard>

        {/* 17. علاش نقص البيع بصيغة أخرى */}
        <IdeaCard
          index={17}
          title="علاش نقص البيع بصيغة أخرى: واش دخلو ناس قلال، ولا شراو قل، ولا السلعة اللي كيبغيو ما كانتش"
          subtitle="تحليل محاور المبيعات الثلاثة: حركة الزوار، حجم السلة، ونواقص المخزون"
          icon={BarChart3}
          theme={theme}
          isExpanded={Boolean(expandedSections['item_17'])}
          onToggle={() => toggleSection('item_17')}
        >
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
            <div className="font-black text-sm text-slate-900 dark:text-white">
              {report.salesDeclineDiagnosis.primaryDiagnosis}
            </div>
            <div className="whitespace-pre-line text-slate-600 dark:text-slate-300 leading-relaxed font-medium bg-white/70 dark:bg-slate-900/60 p-2.5 rounded-xl">
              {report.salesDeclineDiagnosis.breakdownText}
            </div>
          </div>
        </IdeaCard>

        {/* 18. السلعة الضرورية اللي ممنوع تسالي */}
        <IdeaCard
          index={18}
          title="السلعة الضرورية اللي ممنوع تسالي: هي محور البيع، تنبيه قبل ما تسالي وتكون الأولى في الطلبية"
          subtitle="الأصناف الحيوية التي يقصدها الزبون دائماً ويجب أن لا تنفد من المتجر أبداً"
          icon={BadgeAlert}
          theme={theme}
          isExpanded={Boolean(expandedSections['item_18'])}
          onToggle={() => toggleSection('item_18')}
        >
          <div className="ai-two-col-grid sm:grid-cols-3">
            {report.anchorEssentials.map((ae) => (
              <div
                key={ae.product.id}
                className={`ai-card-contain p-2.5 sm:p-3 rounded-2xl border space-y-1.5 text-xs ${
                  ae.isUrgent
                    ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 text-rose-950 dark:text-rose-200'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="font-black break-words">{ae.product.name}</div>
                <div className="text-[10.5px] sm:text-[11px] break-words">
                  المخزون: <b>{ae.currentStock} {ae.product.unitType}</b> (يكفي لـ {ae.daysRemaining} أيام)
                </div>
                <div className={`text-[10px] font-black break-words ${ae.isUrgent ? 'text-rose-600' : 'text-emerald-600'}`}>
                  {ae.isUrgent ? '🚨 اطلبها فوراً — قربات تسالي!' : '✅ المستوى آمن حالياً'}
                </div>
              </div>
            ))}
          </div>
        </IdeaCard>

        {/* 19. السلعة اللي كترجع */}
        <IdeaCard
          index={19}
          title="السلعة اللي كترجع: كترجع بزاف ولا كتخسر ولا الزبناء كيتشكاو منها"
          subtitle="رصد المرتجعات والسلع سريعة التلف لمراجعة الجودة ومطالبة المورد بالتعويض"
          icon={ArrowLeftRight}
          theme={theme}
          isExpanded={Boolean(expandedSections['item_19'])}
          onToggle={() => toggleSection('item_19')}
        >
          <div className="ai-two-col-grid sm:grid-cols-3">
            {report.highReturnProducts.map((hr, idx) => (
              <div key={idx} className="ai-card-contain p-2.5 sm:p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1 text-xs">
                <div className="font-black break-words">{hr.product.name}</div>
                <div className="text-[10.5px] sm:text-[11px] text-slate-500 break-words">
                  كمية الإرجاع: {hr.totalReturnedQty} حبات ({hr.returnRatePercent}%)
                </div>
                <p className="text-[10px] text-slate-600 dark:text-slate-400 break-words">{hr.actionAdvice}</p>
              </div>
            ))}
          </div>
        </IdeaCard>

        {/* 20. فين مشات الفلوس، وسميتها دورة الفلوس */}
        <IdeaCard
          index={20}
          title="فين مشات الفلوس، وسميتها دورة الفلوس: تحسب من الكيس والسلعة الجديدة اللي دخلت في التطبيق والبيع والكريدي، ويكون الفرق واضح"
          subtitle="المعادلة المالية الحقيقية: المبيعات، الكريدي، الكيس، السلعة الجديدة، والفرق المستثمر"
          icon={Wallet}
          theme={theme}
          isExpanded={Boolean(expandedSections['item_20'])}
          onToggle={() => toggleSection('item_20')}
        >
          <div
            className="ai-card-contain p-3 sm:p-4 rounded-3xl border space-y-3 text-xs"
            style={{
              backgroundColor: t.cardSubtleBg,
              borderColor: t.cardStrongBorder,
              color: t.textPrimary
            }}
          >
            <div className="ai-two-col-grid sm:grid-cols-3">
              <div
                className="ai-card-contain p-2.5 rounded-xl border"
                style={{ backgroundColor: t.cardBg, borderColor: t.cardBorder }}
              >
                <div className="text-[10px]" style={{ color: t.textMuted }}>المبيعات الإجمالية</div>
                <div className="ai-fluid-number font-black tabular-nums mt-0.5" style={{ color: t.textPrimary }}>
                  {report.cashFlowCycle.periodSales.toFixed(0)} {currencySymbol}
                </div>
              </div>
              <div
                className="ai-card-contain p-2.5 rounded-xl border"
                style={{ backgroundColor: t.cardBg, borderColor: t.cardBorder }}
              >
                <div className="text-[10px]" style={{ color: t.warning }}>الكريدي الممنوح</div>
                <div className="ai-fluid-number font-black tabular-nums mt-0.5" style={{ color: t.warning }}>
                  -{report.cashFlowCycle.periodCreditGiven.toFixed(0)} {currencySymbol}
                </div>
              </div>
              <div
                className="ai-card-contain p-2.5 rounded-xl border"
                style={{ backgroundColor: t.cardBg, borderColor: t.cardBorder }}
              >
                <div className="text-[10px]" style={{ color: t.accentBright }}>دخل نقداً للكيس</div>
                <div className="ai-fluid-number font-black tabular-nums mt-0.5" style={{ color: t.accentBright }}>
                  {report.cashFlowCycle.cashReceivedInDrawer.toFixed(0)} {currencySymbol}
                </div>
              </div>
              <div
                className="ai-card-contain p-2.5 rounded-xl border"
                style={{ backgroundColor: t.cardBg, borderColor: t.cardBorder }}
              >
                <div className="text-[10px]" style={{ color: t.textMuted }}>سلعة جديدة دخلت</div>
                <div className="ai-fluid-number font-black tabular-nums mt-0.5" style={{ color: t.textPrimary }}>
                  {report.cashFlowCycle.newInventoryPurchased.toFixed(0)} {currencySymbol}
                </div>
              </div>
              <div
                className="ai-card-contain p-2.5 rounded-xl border"
                style={{ backgroundColor: t.cardBg, borderColor: t.cardBorder }}
              >
                <div className="text-[10px]" style={{ color: t.textMuted }}>المتبقي في الكيس</div>
                <div className="ai-fluid-number font-black tabular-nums mt-0.5" style={{ color: t.textPrimary }}>
                  {report.cashFlowCycle.cashLeftInDrawer.toFixed(0)} {currencySymbol}
                </div>
              </div>
              <div
                className="ai-card-contain p-2.5 rounded-xl border"
                style={{ backgroundColor: t.accentSoftBg, borderColor: t.cardStrongBorder }}
              >
                <div className="text-[10px] font-bold" style={{ color: t.accentBright }}>الفرق (زدتيه من عندك)</div>
                <div className="ai-fluid-number font-black tabular-nums mt-0.5" style={{ color: t.accentBright }}>
                  +{report.cashFlowCycle.capitalInjectionDifference.toFixed(0)} {currencySymbol}
                </div>
              </div>
            </div>

            <div
              className="p-2.5 sm:p-3 rounded-2xl leading-relaxed font-medium text-xs break-words"
              style={{ backgroundColor: t.cardBg, color: t.textSecondary }}
            >
              💰 <b>تحليل دورة الفلوس:</b> {report.cashFlowCycle.explanation}
            </div>
          </div>
        </IdeaCard>
      </div>
    </div>
  );
};

interface IdeaCardProps {
  index: number;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  theme: AiAssistantThemeDefinition;
  isExpanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

const IdeaCard: React.FC<IdeaCardProps> = ({
  index,
  title,
  subtitle,
  icon: Icon,
  theme,
  isExpanded,
  onToggle,
  children
}) => {
  const t = theme.tokens;
  return (
    <div
      className="ai-card-contain rounded-3xl border overflow-hidden shadow-xs transition-all"
      style={{
        backgroundColor: t.cardBg,
        borderColor: isExpanded ? t.cardStrongBorder : t.cardBorder,
        color: t.textPrimary
      }}
    >
      <div
        onClick={onToggle}
        className="p-3 sm:p-4 flex items-center justify-between gap-2.5 sm:gap-3 cursor-pointer select-none transition-colors min-w-0"
      >
        <div className="flex items-center gap-2.5 sm:gap-3 flex-1 min-w-0">
          <div
            className="w-8 h-8 rounded-2xl flex items-center justify-center font-black text-xs shrink-0 border tabular-nums"
            style={{
              backgroundColor: t.accentSoftBg,
              borderColor: t.cardStrongBorder,
              color: t.accentBright
            }}
          >
            {index}
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="font-black text-xs sm:text-sm break-words leading-snug" style={{ color: t.textPrimary }}>
              {title}
            </h4>
            <p className="text-[10px] sm:text-[11px] break-words leading-snug mt-0.5" style={{ color: t.textMuted }}>
              {subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div
            className="w-7 h-7 rounded-xl flex items-center justify-center"
            style={{ backgroundColor: t.cardSubtleBg, color: t.accentBright }}
          >
            <Icon className="w-4 h-4" />
          </div>
          {isExpanded ? (
            <ChevronUp className="w-4 h-4" style={{ color: t.textMuted }} />
          ) : (
            <ChevronDown className="w-4 h-4" style={{ color: t.textMuted }} />
          )}
        </div>
      </div>

      {isExpanded && (
        <div
          className="p-3 sm:p-4 border-t min-w-0 max-w-full overflow-hidden"
          style={{
            borderColor: t.cardBorder,
            backgroundColor: t.cardBg
          }}
        >
          {children}
        </div>
      )}
    </div>
  );
};

const MagnetIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="m6 15-4-4 6.75-6.77a7.79 7.79 0 0 1 11 11L13 22l-4-4 6.36-6.36a4.06 4.06 0 0 0-5.72-5.72L6 15Z" />
    <line x1="5" x2="9" y1="6" y2="10" />
    <line x1="15" x2="19" y1="16" y2="20" />
  </svg>
);
