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

export interface StoreIntelligenceHubProps {
  onSelectAction?: (actionText: string) => void;
}

export const StoreIntelligenceHub: React.FC<StoreIntelligenceHubProps> = ({ onSelectAction }) => {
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
    <div className="space-y-4 text-slate-900 dark:text-slate-100 pb-16">
      {/* Top Banner: Quick Summary & Filter */}
      <div className="p-4 rounded-3xl bg-gradient-to-r from-emerald-600 via-teal-700 to-slate-900 text-white shadow-md space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20">
              <Bot className="w-6 h-6 text-emerald-300" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black tracking-tight">عقل التجارة والذكاء المالي</h2>
              <p className="text-xs text-emerald-100/90 font-medium">
                20 أداة ذكية + دورة الفلوس واستثمار الربح الحقيقي
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={expandAll}
              className="px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-[11px] font-bold border border-white/15 transition-all"
            >
              فتح الكل
            </button>
            <button
              type="button"
              onClick={collapseAll}
              className="px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-[11px] font-bold border border-white/15 transition-all"
            >
              طي الكل
            </button>
          </div>
        </div>

        {/* Quick Search */}
        <div className="relative">
          <Search className="w-4 h-4 absolute start-3 top-3 text-white/60" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث في الأدوات الـ 20 (مثلاً: دورة الفلوس، ساعة الربح، تصنيف ABC)..."
            className="w-full ps-9 pe-3 py-2 bg-white/10 hover:bg-white/15 focus:bg-white/20 border border-white/20 rounded-2xl text-xs text-white placeholder-white/60 focus:outline-hidden"
          />
        </div>
      </div>

      {/* TOP FOCAL CARD 1: فين يدور الربح (أهم واحدة) */}
      <div className="p-4 rounded-3xl bg-emerald-500/10 border-2 border-emerald-500/30 dark:border-emerald-500/40 space-y-3 shadow-xs">
        <div
          onClick={() => toggleSection('profit_reinvestment')}
          className="flex items-center justify-between gap-2 cursor-pointer select-none"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-black shadow-xs">
              <Flame className="w-4 h-4 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black px-2 py-0.5 rounded-lg bg-emerald-600 text-white">
                  أهم وحدة
                </span>
                <h3 className="font-black text-sm sm:text-base text-emerald-950 dark:text-emerald-200">
                  فين يدور الربح: استثمار أرباح السلع الأكثر طلباً
                </h3>
              </div>
              <p className="text-[11px] text-emerald-800 dark:text-emerald-300 font-medium">
                الربح الناتج بالسلعة والأصناف المربحة اللي عليها طلب، واقتراح فين تستثمر الربح باش تبدا الدورة من جديد
              </p>
            </div>
          </div>
          {expandedSections['profit_reinvestment'] ? (
            <ChevronUp className="w-5 h-5 text-emerald-700" />
          ) : (
            <ChevronDown className="w-5 h-5 text-emerald-700" />
          )}
        </div>

        {expandedSections['profit_reinvestment'] && (
          <div className="space-y-3 pt-2 border-t border-emerald-200 dark:border-emerald-800/60">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800">
                <div className="text-[10px] text-slate-500 font-bold">الربح الصافي المحقق في المتجر</div>
                <div className="text-xl font-black text-emerald-600">
                  {report.profitReinvestment.totalNetProfitGenerated.toFixed(2)} {currencySymbol}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">جاهز للدوران في سلع جديدة</div>
              </div>
              <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800">
                <div className="text-[10px] text-slate-500 font-bold">المبلغ المقترح لإعادة الاستثمار فـ السلعة</div>
                <div className="text-xl font-black text-slate-900 dark:text-white">
                  {report.profitReinvestment.totalSuggestedReinvest.toFixed(2)} {currencySymbol}
                </div>
                <div className="text-[10px] text-emerald-600 font-bold mt-0.5">
                  مع إبقاء 20% كاحتياطي أمان في الكيس
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-black text-slate-800 dark:text-slate-200">
                الأصناف المقترحة لتدوير الربح فيها الآن (أعلى عائد دوران):
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {report.profitReinvestment.highDemandWinningProducts.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/80 space-y-1"
                  >
                    <div className="font-black text-xs text-slate-900 dark:text-white truncate">
                      {item.product.name}
                    </div>
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-bold">
                      مبلغ الاستثمار: {item.suggestedReinvestAmount} {currencySymbol}
                    </div>
                    <p className="text-[10px] text-slate-500 leading-relaxed">{item.reason}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-emerald-100/60 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 text-xs font-bold leading-relaxed">
              💡 {report.profitReinvestment.strategicAdvice}
            </div>
          </div>
        )}
      </div>

      {/* TOP FOCAL CARD 2: السلعة الحابسة */}
      <div className="p-4 rounded-3xl bg-rose-500/10 border-2 border-rose-500/30 dark:border-rose-500/40 space-y-3 shadow-xs">
        <div
          onClick={() => toggleSection('stagnant_capital')}
          className="flex items-center justify-between gap-2 cursor-pointer select-none"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-rose-600 text-white flex items-center justify-center font-black shadow-xs">
              <PackageMinus className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black px-2 py-0.5 rounded-lg bg-rose-600 text-white">
                  تجميد رأس المال
                </span>
                <h3 className="font-black text-sm sm:text-base text-rose-950 dark:text-rose-200">
                  السلعة الحابسة: السلعة الراقدة اللي حابسة رأس المال
                </h3>
              </div>
              <p className="text-[11px] text-rose-800 dark:text-rose-300 font-medium">
                رأس مال معطل في الرف بدون دوران لأكثر من 45 يوماً؛ خطة تحرير السيولة فوراً
              </p>
            </div>
          </div>
          {expandedSections['stagnant_capital'] ? (
            <ChevronUp className="w-5 h-5 text-rose-700" />
          ) : (
            <ChevronDown className="w-5 h-5 text-rose-700" />
          )}
        </div>

        {expandedSections['stagnant_capital'] && (
          <div className="space-y-3 pt-2 border-t border-rose-200 dark:border-rose-800/60">
            <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 flex items-center justify-between">
              <div>
                <div className="text-[10px] text-slate-500 font-bold">إجمالي رأس المال المحبوس</div>
                <div className="text-xl font-black text-rose-600">
                  {report.stagnantCapital.totalFrozenCapital.toFixed(2)} {currencySymbol}
                </div>
              </div>
              <span className="text-xs font-bold px-3 py-1 rounded-xl bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300">
                {report.stagnantCapital.items.length} سلع راقدة
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {report.stagnantCapital.items.slice(0, 4).map((it, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-rose-100 dark:border-rose-900/60 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-xs text-slate-900 dark:text-white truncate">
                      {it.product.name}
                    </span>
                    <span className="text-xs font-mono font-bold text-rose-600 shrink-0">
                      {it.frozenValue.toFixed(2)} {currencySymbol}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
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
          isExpanded={Boolean(expandedSections['item_1'])}
          onToggle={() => toggleSection('item_1')}
        >
          <div className="space-y-2.5">
            <div className="text-xs text-slate-600 dark:text-slate-300">
              أفضل السلع المشتراة معاً في نفس التذكرة وترتيبها المقترح في المحل:
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {report.basketAnalysis.map((b, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1.5"
                >
                  <div className="flex items-center gap-2 font-black text-xs text-slate-900 dark:text-white">
                    <span>{b.productA.name}</span>
                    <span className="text-emerald-600 font-bold">+</span>
                    <span>{b.productB.name}</span>
                  </div>
                  <div className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold">
                    تم شراؤهما معاً {b.pairCount} مرات ({b.togetherRatio}% من السلات)
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed bg-white/70 dark:bg-slate-900/60 p-2 rounded-xl">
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
          isExpanded={Boolean(expandedSections['item_2'])}
          onToggle={() => toggleSection('item_2')}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {report.priceElasticity.slice(0, 4).map((pe, idx) => (
              <div
                key={idx}
                className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-black text-xs text-slate-900 dark:text-white truncate">
                    {pe.product.name}
                  </span>
                  <span className="text-xs font-bold text-slate-500">
                    الحالي: {pe.currentPrice.toFixed(2)} {currencySymbol}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>السعر الأمثل للربح:</span>
                  <span className="text-emerald-600 font-black">
                    {pe.optimalPrice.toFixed(2)} {currencySymbol}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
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
          isExpanded={Boolean(expandedSections['item_3'])}
          onToggle={() => toggleSection('item_3')}
        >
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700">
                <div className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300">صنف A (ما خاصهاش تسالي)</div>
                <div className="text-lg font-black text-emerald-600">{report.abcClassification.summary.countA} سلع</div>
                <div className="text-[10px] text-slate-400">75% من المداخيل</div>
              </div>
              <div className="p-2.5 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-300 dark:border-blue-700">
                <div className="text-[10px] font-bold text-blue-800 dark:text-blue-300">صنف B (متوسطة)</div>
                <div className="text-lg font-black text-blue-600">{report.abcClassification.summary.countB} سلع</div>
                <div className="text-[10px] text-slate-400">17% من المداخيل</div>
              </div>
              <div className="p-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700">
                <div className="text-[10px] font-bold text-amber-800 dark:text-amber-300">صنف C (شادة البلاصة)</div>
                <div className="text-lg font-black text-amber-600">{report.abcClassification.summary.countC} سلع</div>
                <div className="text-[10px] text-slate-400">8% من المداخيل</div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-bold">عينة من سلع الصنف A ذات الأولوية القصوى:</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {report.abcClassification.itemsA.slice(0, 3).map((it, idx) => (
                  <div key={idx} className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
                    <div className="font-black truncate">{it.product.name}</div>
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
          isExpanded={Boolean(expandedSections['item_4'])}
          onToggle={() => toggleSection('item_4')}
        >
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300">
                <div className="text-xs font-bold text-emerald-800 dark:text-emerald-300">فلوسك خدامة وكتدور (رأس مال نشط)</div>
                <div className="text-xl font-black text-emerald-600 mt-1">
                  {report.cashVelocity.activeCapital.toFixed(2)} {currencySymbol}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300">
                <div className="text-xs font-bold text-rose-800 dark:text-rose-300">فلوس ناعسة ومجمدة فـ الستوك</div>
                <div className="text-xl font-black text-rose-600 mt-1">
                  {report.cashVelocity.sleepingCapital.toFixed(2)} {currencySymbol}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {report.cashVelocity.items.slice(0, 4).map((it, idx) => (
                <div key={idx} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-xs flex items-center justify-between">
                  <div className="min-w-0">
                    <div className="font-bold truncate">{it.product.name}</div>
                    <div className="text-[10px] text-slate-500">رأس المال: {it.frozenCapital.toFixed(2)} {currencySymbol}</div>
                  </div>
                  <span className={`text-[10px] font-black px-2 py-0.5 rounded-md ${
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
          isExpanded={Boolean(expandedSections['item_5'])}
          onToggle={() => toggleSection('item_5')}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {report.customerSegmentation.map((seg) => (
              <div key={seg.id} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-black text-xs text-slate-900 dark:text-white">{seg.labelAr}</span>
                  <span className="text-xs font-bold text-emerald-600">{seg.count} زبون</span>
                </div>
                <div className="text-[11px] text-slate-500">
                  إجمالي الشراء: {seg.totalSpend.toFixed(0)} {currencySymbol} · الكريدي: {seg.totalBalance.toFixed(0)} {currencySymbol}
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 bg-white/70 dark:bg-slate-900/60 p-2 rounded-xl">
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
          isExpanded={Boolean(expandedSections['item_7'])}
          onToggle={() => toggleSection('item_7')}
        >
          <div className="space-y-3">
            <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 text-amber-950 dark:text-amber-200 text-xs font-bold">
              ⭐ {report.goldenHour.summary}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {report.goldenHour.peakHours.map((h, idx) => (
                <div key={idx} className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-300 text-center space-y-1">
                  <div className="text-[11px] font-bold text-slate-500">{h.hourLabel}</div>
                  <div className="text-sm font-black text-emerald-600">+{h.profit.toFixed(0)} {currencySymbol} ربح</div>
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
          isExpanded={Boolean(expandedSections['item_8'])}
          onToggle={() => toggleSection('item_8')}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {report.creditEvaluation.map((ce, idx) => (
              <div key={idx} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-black text-slate-900 dark:text-white">{ce.customer.name}</span>
                  <span className={`text-[10px] font-black px-2 py-0.5 rounded-md ${
                    ce.riskLevel === 'safe' ? 'bg-emerald-100 text-emerald-800' : ce.riskLevel === 'warning' ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800'
                  }`}>
                    {ce.riskLabel}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400">
                  <span>الكريدي الحالي: <b>{ce.currentBalance.toFixed(2)} {currencySymbol}</b></span>
                  <span>السقف الآمن: <b>{ce.safeCreditLimit.toFixed(2)} {currencySymbol}</b></span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 bg-white/70 dark:bg-slate-900/60 p-2 rounded-xl">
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
          isExpanded={Boolean(expandedSections['item_9'])}
          onToggle={() => toggleSection('item_9')}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {report.optimalOrderQuantities.map((item, idx) => (
              <div key={idx} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-black text-slate-900 dark:text-white truncate">{item.product.name}</span>
                  <span className="text-xs font-black text-emerald-600">طلب: {item.suggestedQty} حبة</span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">{item.reasoning}</p>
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
          isExpanded={Boolean(expandedSections['item_10'])}
          onToggle={() => toggleSection('item_10')}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {report.salesDipDiagnosis.map((item, idx) => (
              <div key={idx} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-black text-slate-900 dark:text-white truncate">{item.product.name}</span>
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300">
                    {item.rootCauseLabel}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed bg-white/70 dark:bg-slate-900/60 p-2 rounded-xl">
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
          isExpanded={Boolean(expandedSections['item_11'])}
          onToggle={() => toggleSection('item_11')}
        >
          <div className="space-y-2.5">
            {report.top3DailyPriorities.map((p) => (
              <div key={p.rank} className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-slate-900 dark:bg-emerald-600 text-white flex items-center justify-center font-black text-xs">
                      {p.rank}
                    </span>
                    <span className="font-black text-slate-900 dark:text-white text-sm">{p.title}</span>
                  </div>
                  <span className="text-xs font-black text-emerald-600 font-mono">
                    ~{p.monetaryValue} {currencySymbol}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200">
                    <b>شنو نربح إلا درتها:</b> {p.whatYouGain}
                  </div>
                  <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200">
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
          isExpanded={Boolean(expandedSections['item_12'])}
          onToggle={() => toggleSection('item_12')}
        >
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border">
                <div className="text-[10px] text-slate-400">متوسط السعر الرابح</div>
                <div className="text-base font-black text-slate-900 dark:text-white">{report.winningFingerprint.avgPrice.toFixed(2)} {currencySymbol}</div>
              </div>
              <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border">
                <div className="text-[10px] text-slate-400">نطاق السعر السريع</div>
                <div className="text-base font-black text-slate-900 dark:text-white">{report.winningFingerprint.priceRange[0]} - {report.winningFingerprint.priceRange[1]} {currencySymbol}</div>
              </div>
              <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border">
                <div className="text-[10px] text-slate-400">متوسط الهامش</div>
                <div className="text-base font-black text-emerald-600">{report.winningFingerprint.avgMarginPercent}%</div>
              </div>
              <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border">
                <div className="text-[10px] text-slate-400">أقوى تصنيف</div>
                <div className="text-base font-black text-slate-900 dark:text-white">{report.winningFingerprint.topCategories[0] || 'عام'}</div>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-emerald-100/60 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 leading-relaxed font-bold">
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
          isExpanded={Boolean(expandedSections['item_13'])}
          onToggle={() => toggleSection('item_13')}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {report.promotionEffectiveness.map((pe, idx) => (
              <div key={idx} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
                <div className="flex items-center justify-between font-black">
                  <span>{pe.productName}</span>
                  <span className={pe.isProfitable ? 'text-emerald-600' : 'text-rose-600'}>
                    {pe.netProfitDifference > 0 ? `+${pe.netProfitDifference}` : pe.netProfitDifference} {currencySymbol}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 bg-white/70 dark:bg-slate-900/60 p-2 rounded-xl">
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
          isExpanded={Boolean(expandedSections['item_14'])}
          onToggle={() => toggleSection('item_14')}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {report.supplierCreep.map((sc, idx) => (
              <div key={idx} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-amber-300 dark:border-amber-800 space-y-1.5 text-xs">
                <div className="flex items-center justify-between font-black">
                  <span>{sc.product.name}</span>
                  <span className="text-rose-600 font-bold">+{sc.costIncrease.toFixed(2)} {currencySymbol} شراء</span>
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                  سعر الشراء ارتفع من {sc.previousCost.toFixed(2)} إلى {sc.latestCost.toFixed(2)} {currencySymbol}.
                </div>
                <p className="text-[11px] text-amber-800 dark:text-amber-300 font-medium">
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
          isExpanded={Boolean(expandedSections['item_15'])}
          onToggle={() => toggleSection('item_15')}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {report.customerMagnets.map((cm, idx) => (
              <div key={idx} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1 text-xs">
                <div className="font-black text-slate-900 dark:text-white truncate">{cm.magnetProduct.name}</div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed bg-white/70 dark:bg-slate-900/60 p-2 rounded-xl">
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
          isExpanded={Boolean(expandedSections['item_16'])}
          onToggle={() => toggleSection('item_16')}
        >
          {report.pricingAnomalies.length === 0 ? (
            <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 text-emerald-800 dark:text-emerald-300 text-xs font-bold">
              ✅ جميع الأثمان والكود بارات مضبوطة بدون أخطاء بيع بخسارة أو باركود مكرر.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {report.pricingAnomalies.map((pa, idx) => (
                <div key={idx} className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-black text-rose-950 dark:text-rose-200 truncate">{pa.product.name}</span>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-rose-600 text-white">
                      {pa.anomalyLabel}
                    </span>
                  </div>
                  <p className="text-[11px] text-rose-800 dark:text-rose-300 leading-relaxed">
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
          isExpanded={Boolean(expandedSections['item_18'])}
          onToggle={() => toggleSection('item_18')}
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {report.anchorEssentials.map((ae) => (
              <div
                key={ae.product.id}
                className={`p-3 rounded-2xl border space-y-1.5 text-xs ${
                  ae.isUrgent
                    ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 text-rose-950 dark:text-rose-200'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="font-black truncate">{ae.product.name}</div>
                <div className="text-[11px]">
                  المخزون: <b>{ae.currentStock} {ae.product.unitType}</b> (يكفي لـ {ae.daysRemaining} أيام)
                </div>
                <div className={`text-[10px] font-black ${ae.isUrgent ? 'text-rose-600' : 'text-emerald-600'}`}>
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
          isExpanded={Boolean(expandedSections['item_19'])}
          onToggle={() => toggleSection('item_19')}
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {report.highReturnProducts.map((hr, idx) => (
              <div key={idx} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1 text-xs">
                <div className="font-black truncate">{hr.product.name}</div>
                <div className="text-[11px] text-slate-500">
                  كمية الإرجاع: {hr.totalReturnedQty} حبات ({hr.returnRatePercent}%)
                </div>
                <p className="text-[10px] text-slate-600 dark:text-slate-400">{hr.actionAdvice}</p>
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
          isExpanded={Boolean(expandedSections['item_20'])}
          onToggle={() => toggleSection('item_20')}
        >
          <div className="p-4 rounded-3xl bg-slate-900 text-white space-y-3 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div className="p-2.5 rounded-xl bg-white/10 border border-white/10">
                <div className="text-[10px] text-white/60">المبيعات الإجمالية</div>
                <div className="text-base font-black text-white">{report.cashFlowCycle.periodSales.toFixed(0)} {currencySymbol}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-white/10 border border-white/10">
                <div className="text-[10px] text-amber-300">الكريدي الممنوح</div>
                <div className="text-base font-black text-amber-400">-{report.cashFlowCycle.periodCreditGiven.toFixed(0)} {currencySymbol}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-white/10 border border-white/10">
                <div className="text-[10px] text-emerald-300">دخل نقداً للكيس</div>
                <div className="text-base font-black text-emerald-400">{report.cashFlowCycle.cashReceivedInDrawer.toFixed(0)} {currencySymbol}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-white/10 border border-white/10">
                <div className="text-[10px] text-white/60">سلعة جديدة دخلت للتطبيق</div>
                <div className="text-base font-black text-white">{report.cashFlowCycle.newInventoryPurchased.toFixed(0)} {currencySymbol}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-white/10 border border-white/10">
                <div className="text-[10px] text-white/60">المتبقي في الكيس</div>
                <div className="text-base font-black text-white">{report.cashFlowCycle.cashLeftInDrawer.toFixed(0)} {currencySymbol}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-600/30 border border-emerald-400/30">
                <div className="text-[10px] text-emerald-300 font-bold">الفرق (زدتيه من عندك)</div>
                <div className="text-base font-black text-emerald-300">+{report.cashFlowCycle.capitalInjectionDifference.toFixed(0)} {currencySymbol}</div>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-white/10 leading-relaxed font-medium text-emerald-100 text-xs">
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
  isExpanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

const IdeaCard: React.FC<IdeaCardProps> = ({
  index,
  title,
  subtitle,
  icon: Icon,
  isExpanded,
  onToggle,
  children
}) => {
  return (
    <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs transition-all">
      <div
        onClick={onToggle}
        className="p-3.5 sm:p-4 flex items-center justify-between gap-3 cursor-pointer select-none hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 flex items-center justify-center font-black text-xs shrink-0 border border-slate-200 dark:border-slate-700">
            {index}
          </div>
          <div className="min-w-0">
            <h4 className="font-black text-xs sm:text-sm text-slate-900 dark:text-white truncate">
              {title}
            </h4>
            <p className="text-[10px] sm:text-[11px] text-slate-500 truncate">{subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="w-7 h-7 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300">
            <Icon className="w-4 h-4" />
          </div>
          {isExpanded ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </div>
      </div>

      {isExpanded && (
        <div className="p-3.5 sm:p-4 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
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
