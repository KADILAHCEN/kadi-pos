import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Package,
  TrendingUp,
  X
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import type { Category, Order, Product } from '../../types';
import {
  calculateCategorySeasonProfits,
  type CategoryProfitRow
} from '../../utils/categorySeasonProfit';

interface CategorySeasonProfitTabProps {
  orders: Order[];
  products: Product[];
  categories: Category[];
  currencySymbol: string;
  isAr: boolean;
  isDark: boolean;
  onOpenInventory?: () => void;
}

function fmtMoney(n: number, sym: string): string {
  const safe = Number.isFinite(n) ? n : 0;
  return `${safe.toFixed(2).replace(/\.00$/, '')} ${sym}`;
}

function fmtQty(n: number): string {
  const safe = Number.isFinite(n) ? n : 0;
  return Number.isInteger(safe) ? String(safe) : safe.toFixed(2).replace(/\.?0+$/, '');
}

export const CategorySeasonProfitTab: React.FC<CategorySeasonProfitTabProps> = ({
  orders,
  products,
  categories,
  currencySymbol,
  isAr,
  isDark,
  onOpenInventory
}) => {
  const report = useMemo(
    () => calculateCategorySeasonProfits(orders, products, categories),
    [orders, products, categories]
  );

  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [showMissingDetails, setShowMissingDetails] = useState(false);

  const selectedCategory: CategoryProfitRow | null = useMemo(() => {
    if (!selectedCategoryId) return null;
    return report.categories.find((c) => c.categoryId === selectedCategoryId) || null;
  }, [report.categories, selectedCategoryId]);

  const handleToggleCategory = (catId: string) => {
    setSelectedCategoryId((prev) => (prev === catId ? null : catId));
  };

  if (report.categories.length === 0) {
    return (
      <div className="max-w-4xl w-full mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 text-center space-y-2">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
          <BarChart3 className="w-6 h-6" />
        </div>
        <h3 className="text-sm font-black text-slate-900 dark:text-white">
          {isAr ? 'ما كايناش مبيعات مسجلة لحد الساعة' : 'No sales recorded yet'}
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {isAr
            ? 'ملي تبدأ تسجل المبيعات، غادي يبانو هنا الأرباح حسب كل صنف والرسم الموسمي ديال 12 شهر.'
            : 'Once sales are recorded, category profits and 12-month seasonality will appear here.'}
        </p>
      </div>
    );
  }

  const axisColor = isDark ? '#94a3b8' : '#64748b';
  const gridColor = isDark ? '#1e293b' : '#e2e8f0';

  return (
    <div className="max-w-4xl w-full mx-auto space-y-3.5 sm:space-y-4 pb-8">
      {/* Compact Summary Strip (Mobile 2-col -> Desktop 3-col) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3">
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
            {isAr ? 'مجموع المبيعات (دخل)' : 'Total Revenue'}
          </div>
          <div className="text-base sm:text-lg font-black text-slate-900 dark:text-white tabular-nums">
            {fmtMoney(report.totals.revenue, currencySymbol)}
          </div>
          <div className="text-[10px] font-semibold text-slate-400 mt-0.5 tabular-nums">
            {isAr ? `${fmtQty(report.totals.soldQty)} وحدة تباعت` : `${fmtQty(report.totals.soldQty)} sold`}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-900/60 rounded-2xl p-3">
          <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 mb-1 flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5 shrink-0" />
            <span>{isAr ? 'الربح الصافي المحسوب' : 'Calculated Net Profit'}</span>
          </div>
          <div
            className={`text-base sm:text-lg font-black tabular-nums ${
              report.totals.netProfit >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {report.totals.netProfit > 0 ? '+' : ''}
            {fmtMoney(report.totals.netProfit, currencySymbol)}
          </div>
          <div className="text-[10px] font-semibold text-slate-400 mt-0.5">
            {isAr ? 'ثمن البيع ناقص ثمن الشراء' : 'Sell price − Cost price'}
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 flex sm:block items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1">
              <Award className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>{isAr ? 'الأكثر ربحاً' : 'Top Category'}</span>
            </div>
            <div className="text-sm font-black text-slate-900 dark:text-white truncate">
              {report.overallBestCategory?.categoryName || '—'}
            </div>
          </div>
          {report.overallBestCategory && report.overallBestCategory.netProfit > 0 && (
            <div className="text-xs font-black text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0 sm:mt-0.5">
              +{fmtMoney(report.overallBestCategory.netProfit, currencySymbol)}
            </div>
          )}
        </div>
      </div>

      {/* Warning Banner: Sold Products Missing Purchase Cost (Excluded from Profit) */}
      {report.allMissingCostProducts.length > 0 && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-2xl overflow-hidden">
          <div className="p-3 sm:p-3.5 flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0 space-y-1">
              <div className="text-xs sm:text-sm font-black text-amber-900 dark:text-amber-200">
                {isAr
                  ? `تنبيه: ${report.allMissingCostProducts.length} سلعة مباعة ما عندهاش ثمن الشراء — ما تحسباتش في الربح`
                  : `${report.allMissingCostProducts.length} sold items missing cost price — excluded from profit`}
              </div>
              <p className="text-[11px] text-amber-800/90 dark:text-amber-300/90 leading-relaxed">
                {isAr
                  ? `المبيعات ديالها (${fmtMoney(report.totals.missingCostRevenue, currencySymbol)}) داخلة في المجموع، ولكن ربحها غير محسوب حتى تزيد ليها ثمن الشراء.`
                  : `Their sales (${fmtMoney(report.totals.missingCostRevenue, currencySymbol)}) are included in revenue, but excluded from profit until purchase cost is added.`}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowMissingDetails((v) => !v)}
                  className="min-h-[36px] px-3 py-1 rounded-xl bg-amber-200/80 dark:bg-amber-900/70 hover:bg-amber-300/80 text-amber-950 dark:text-amber-100 text-[11px] font-bold flex items-center gap-1 transition-colors"
                >
                  <span>
                    {showMissingDetails
                      ? isAr
                        ? 'إخفاء اللائحة'
                        : 'Hide list'
                      : isAr
                      ? 'وريني السلعة اللي ناقصها ثمن الشراء'
                      : 'Show missing-cost items'}
                  </span>
                  {showMissingDetails ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
                {onOpenInventory && (
                  <button
                    type="button"
                    onClick={onOpenInventory}
                    className="min-h-[36px] px-3 py-1 rounded-xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-[11px] font-bold flex items-center gap-1 hover:bg-amber-100/60 transition-colors"
                  >
                    <Package className="w-3.5 h-3.5" />
                    <span>{isAr ? 'افتح المخزون للتعديل' : 'Open Inventory'}</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {showMissingDetails && (
            <div className="border-t border-amber-200/80 dark:border-amber-800/80 bg-white/70 dark:bg-slate-950/40 divide-y divide-amber-100 dark:divide-amber-900/50 max-h-60 overflow-y-auto">
              {report.allMissingCostProducts.map((mp, idx) => (
                <div
                  key={`${mp.productId || mp.productName}-${idx}`}
                  className="px-3.5 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-slate-900 dark:text-white truncate">{mp.productName}</div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      {mp.categoryName}
                      {mp.barcode ? ` · ${mp.barcode}` : ''}
                    </div>
                  </div>
                  <div className="text-end tabular-nums shrink-0">
                    <div className="font-bold text-amber-800 dark:text-amber-300">
                      {fmtMoney(mp.revenue, currencySymbol)}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {isAr ? `${fmtQty(mp.soldQty)} مباعة` : `${fmtQty(mp.soldQty)} sold`}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Selected Category 12-Month Seasonal Profit Chart Panel */}
      {selectedCategory && (
        <div className="bg-white dark:bg-slate-900 border-2 border-emerald-500/80 dark:border-emerald-600/80 rounded-2xl p-3.5 sm:p-5 space-y-3.5 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: selectedCategory.color }}
                />
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                  {isAr
                    ? `ربح «${selectedCategory.categoryName}» في 12 شهر`
                    : `${selectedCategory.categoryName} — 12-Month Profit`}
                </h3>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {isAr
                  ? `المباع: ${fmtQty(selectedCategory.soldQty)} · الدخل: ${fmtMoney(selectedCategory.revenue, currencySymbol)} · الربح الصافي: ${fmtMoney(selectedCategory.netProfit, currencySymbol)}`
                  : `Sold: ${fmtQty(selectedCategory.soldQty)} · Rev: ${fmtMoney(selectedCategory.revenue, currencySymbol)} · Profit: ${fmtMoney(selectedCategory.netProfit, currencySymbol)}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedCategoryId(null)}
              className="min-w-[36px] min-h-[36px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0"
              aria-label={isAr ? 'إغلاق الرسم البياني' : 'Close chart'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Best Month Callout */}
          {selectedCategory.bestMonth ? (
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-3 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Award className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                    {isAr ? 'أحسن شهر في هذا الصنف' : 'Best Month'}
                  </div>
                  <div className="text-sm font-black text-emerald-950 dark:text-emerald-100 truncate">
                    {selectedCategory.bestMonth.labelAr}
                  </div>
                </div>
              </div>
              <div className="text-end tabular-nums shrink-0">
                <div className="text-sm sm:text-base font-black text-emerald-700 dark:text-emerald-300">
                  +{fmtMoney(selectedCategory.bestMonth.profit, currencySymbol)}
                </div>
                <div className="text-[10px] font-semibold text-emerald-700/80 dark:text-emerald-400/80">
                  {isAr
                    ? `${fmtQty(selectedCategory.bestMonth.soldQty)} مباعة`
                    : `${fmtQty(selectedCategory.bestMonth.soldQty)} sold`}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-600 dark:text-slate-300">
              {isAr
                ? 'ما كاينش ربح موجب مسجل في آخر 12 شهر لهذا الصنف (تأكد من ثمن الشراء).'
                : 'No positive profit recorded in the last 12 months for this category.'}
            </div>
          )}

          {/* 12-Month Recharts BarChart */}
          <div className="w-full h-[220px] sm:h-[260px]" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={selectedCategory.monthly}
                margin={{ top: 8, right: 8, left: -12, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
                <XAxis
                  dataKey="shortLabelAr"
                  tick={{ fill: axisColor, fontSize: 10, fontWeight: 700 }}
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                  angle={-35}
                  textAnchor="end"
                  height={44}
                />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: isDark ? 'rgba(148,163,184,0.1)' : 'rgba(15,23,42,0.05)' }}
                  contentStyle={{
                    borderRadius: '12px',
                    border: `1px solid ${gridColor}`,
                    backgroundColor: isDark ? '#0f172a' : '#ffffff',
                    color: isDark ? '#f8fafc' : '#0f172a',
                    fontSize: '12px',
                    direction: isAr ? 'rtl' : 'ltr'
                  }}
                  formatter={(value: unknown) => [fmtMoney(Number(value) || 0, currencySymbol), isAr ? 'الربح الصافي' : 'Net Profit']}
                  labelFormatter={(_, payload) => {
                    const row = payload?.[0]?.payload as { labelAr?: string; soldQty?: number } | undefined;
                    if (!row) return '';
                    return isAr
                      ? `${row.labelAr} (${fmtQty(row.soldQty || 0)} وحدة)`
                      : `${row.labelAr} (${fmtQty(row.soldQty || 0)} sold)`;
                  }}
                />
                <Bar dataKey="profit" radius={[6, 6, 0, 0]} maxBarSize={32}>
                  {selectedCategory.monthly.map((entry) => {
                    const isBest = selectedCategory.bestMonth?.monthKey === entry.monthKey;
                    const fill = isBest
                      ? '#059669'
                      : entry.profit < 0
                      ? '#ef4444'
                      : entry.profit > 0
                      ? '#38bdf8'
                      : isDark
                      ? '#334155'
                      : '#cbd5e1';
                    return <Cell key={entry.monthKey} fill={fill} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Missing cost notice specifically for this category */}
          {selectedCategory.missingCostProducts.length > 0 && (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-3 py-2 text-[11px] text-amber-900 dark:text-amber-200">
              <span className="font-black">
                {isAr ? 'سلع هاد الصنف اللي بلا ثمن الشراء: ' : 'Missing cost in this category: '}
              </span>
              {selectedCategory.missingCostProducts.map((p) => p.productName).join('، ')}
            </div>
          )}
        </div>
      )}

      {/* Ranked Categories Profit Table / Mobile Cards */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-3.5 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
              {isAr ? 'الأرباح حسب الصنف (من الأكثر ربحاً للأقل)' : 'Profit by Category (Highest to Lowest)'}
            </h3>
            <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400">
              {isAr
                ? 'اضغط على أي صنف باش يبان رسم 12 شهر وأحسن شهر عندو'
                : 'Tap any category to view its 12-month chart & best month'}
            </p>
          </div>
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
            {report.categories.length} {isAr ? 'أصناف' : 'categories'}
          </span>
        </div>

        {/* Desktop Table */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 font-bold">
              <tr>
                <th className="text-start py-2.5 px-3.5">#</th>
                <th className="text-start py-2.5 px-3">{isAr ? 'الصنف' : 'Category'}</th>
                <th className="text-center py-2.5 px-3">{isAr ? 'شحال تباع' : 'Sold'}</th>
                <th className="text-end py-2.5 px-3">{isAr ? 'شحال دخل' : 'Revenue'}</th>
                <th className="text-end py-2.5 px-3">{isAr ? 'الربح الصافي' : 'Net Profit'}</th>
                <th className="text-center py-2.5 px-3">{isAr ? 'أحسن شهر' : 'Best Month'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {report.categories.map((cat, idx) => {
                const isSelected = selectedCategoryId === cat.categoryId;
                return (
                  <tr
                    key={cat.categoryId}
                    onClick={() => handleToggleCategory(cat.categoryId)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/40'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="py-3 px-3.5 font-black text-slate-400 tabular-nums">{idx + 1}</td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span className="font-bold text-slate-900 dark:text-white truncate">
                          {cat.categoryName}
                        </span>
                        {cat.missingCostCount > 0 && (
                          <span
                            className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 px-1.5 py-0.5 rounded-md shrink-0"
                            title={
                              isAr
                                ? `${cat.missingCostCount} سلعة بلا ثمن الشراء`
                                : `${cat.missingCostCount} missing cost`
                            }
                          >
                            <AlertTriangle className="w-3 h-3" />
                            <span>{cat.missingCostCount}</span>
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-center font-bold text-slate-700 dark:text-slate-300 tabular-nums">
                      {fmtQty(cat.soldQty)}
                    </td>
                    <td className="py-3 px-3 text-end font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                      {fmtMoney(cat.revenue, currencySymbol)}
                    </td>
                    <td className="py-3 px-3 text-end tabular-nums">
                      <span
                        className={`font-black ${
                          cat.netProfit > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : cat.netProfit < 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-400'
                        }`}
                      >
                        {cat.netProfit > 0 ? '+' : ''}
                        {fmtMoney(cat.netProfit, currencySymbol)}
                      </span>
                      {cat.marginPct !== null && (
                        <span className="block text-[10px] text-slate-400 font-semibold">
                          {cat.marginPct}%
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      {cat.bestMonth ? cat.bestMonth.shortLabelAr : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Card Rows (super clear & easy to tap on phones!) */}
        <div className="sm:hidden divide-y divide-slate-100 dark:divide-slate-800">
          {report.categories.map((cat, idx) => {
            const isSelected = selectedCategoryId === cat.categoryId;
            return (
              <button
                key={cat.categoryId}
                type="button"
                onClick={() => handleToggleCategory(cat.categoryId)}
                className={`w-full text-start p-3.5 transition-colors flex flex-col gap-2 active:bg-slate-100 dark:active:bg-slate-800 ${
                  isSelected ? 'bg-emerald-50/80 dark:bg-emerald-950/40' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className="text-[11px] font-black text-slate-400 tabular-nums w-5 shrink-0">
                      {idx + 1}.
                    </span>
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: cat.color }}
                    />
                    <span className="text-sm font-black text-slate-900 dark:text-white truncate">
                      {cat.categoryName}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`text-sm font-black tabular-nums ${
                        cat.netProfit > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : cat.netProfit < 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-400'
                      }`}
                    >
                      {cat.netProfit > 0 ? '+' : ''}
                      {fmtMoney(cat.netProfit, currencySymbol)}
                    </span>
                    {isSelected ? (
                      <ChevronUp className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 ps-7 text-[11px]">
                  <div>
                    <div className="text-[10px] text-slate-400">{isAr ? 'تباع' : 'Sold'}</div>
                    <div className="font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                      {fmtQty(cat.soldQty)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">{isAr ? 'دخل' : 'Revenue'}</div>
                    <div className="font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                      {fmtMoney(cat.revenue, currencySymbol)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">{isAr ? 'أحسن شهر' : 'Best'}</div>
                    <div className="font-bold text-emerald-700 dark:text-emerald-400 truncate">
                      {cat.bestMonth ? cat.bestMonth.shortLabelAr : '—'}
                    </div>
                  </div>
                </div>

                {cat.missingCostCount > 0 && (
                  <div className="ps-7 flex items-center gap-1 text-[10px] font-bold text-amber-700 dark:text-amber-400">
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    <span>
                      {isAr
                        ? `${cat.missingCostCount} سلعة بلا ثمن الشراء (ما تحسباتش في الربح)`
                        : `${cat.missingCostCount} items missing cost (excluded from profit)`}
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
