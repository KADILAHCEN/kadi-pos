import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  Edit3,
  Flame,
  HeartPulse,
  Moon,
  PackageMinus,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  X
} from 'lucide-react';
import type {
  AiAssistantThemeDefinition,
  AssistantVisualCockpitData
} from '../../utils/aiAssistantTheme';

export interface AssistantVisualCockpitProps {
  theme: AiAssistantThemeDefinition;
  cockpit: AssistantVisualCockpitData;
  currencySymbol: string;
  onUpdateMonthlyTarget: (newTarget: number) => void;
  onAskAi?: (prompt: string) => void;
  onOpenStyleSettings?: () => void;
}

function formatMoney(val: number): string {
  return val.toLocaleString('fr-MA', { maximumFractionDigits: 2 });
}

function buildSmoothSvgPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M${points[0].x},${points[0].y}`;
  let d = `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C${cx.toFixed(1)},${p0.y.toFixed(1)} ${cx.toFixed(1)},${p1.y.toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)}`;
  }
  return d;
}

export const AssistantVisualCockpit: React.FC<AssistantVisualCockpitProps> = ({
  theme,
  cockpit,
  currencySymbol,
  onUpdateMonthlyTarget,
  onAskAi
}) => {
  const t = theme.tokens;
  const [chartMode, setChartMode] = useState<'curve' | 'bars'>('curve');
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(cockpit.dailySeries.length - 1);
  const [selectedHeatCell, setSelectedHeatCell] = useState<{
    dayLabel: string;
    slotLabel: string;
    revenue: number;
    ordersCount: number;
  } | null>(null);
  const [editingTarget, setEditingTarget] = useState(false);
  const [targetDraft, setTargetDraft] = useState(String(cockpit.monthlyTarget.targetRevenue));

  const gradId = `cockpit-area-${theme.id}`;

  const chartGeometry = useMemo(() => {
    const width = 420;
    const height = 148;
    const padX = 16;
    const padTop = 16;
    const padBottom = 18;
    const usableW = width - padX * 2;
    const usableH = height - padTop - padBottom;

    const maxVal = Math.max(
      100,
      ...cockpit.dailySeries.map((d) => Math.max(d.revenue, d.profit))
    );

    const revPoints = cockpit.dailySeries.map((d, idx) => {
      const x =
        cockpit.dailySeries.length > 1
          ? padX + (idx / (cockpit.dailySeries.length - 1)) * usableW
          : width / 2;
      const y = padTop + usableH - (Math.max(0, d.revenue) / maxVal) * usableH;
      return { x, y };
    });

    const profitPoints = cockpit.dailySeries.map((d, idx) => {
      const x =
        cockpit.dailySeries.length > 1
          ? padX + (idx / (cockpit.dailySeries.length - 1)) * usableW
          : width / 2;
      const y = padTop + usableH - (Math.max(0, d.profit) / maxVal) * usableH;
      return { x, y };
    });

    const revPath = buildSmoothSvgPath(revPoints);
    const profitPath = buildSmoothSvgPath(profitPoints);
    const areaPath =
      revPoints.length > 0
        ? `${revPath} L${revPoints[revPoints.length - 1].x.toFixed(1)},${(height - padBottom).toFixed(1)} L${revPoints[0].x.toFixed(1)},${(height - padBottom).toFixed(1)} Z`
        : '';

    return { width, height, padBottom, maxVal, revPoints, profitPoints, revPath, profitPath, areaPath };
  }, [cockpit.dailySeries]);

  const activeDay =
    cockpit.dailySeries[selectedDayIdx] || cockpit.dailySeries[cockpit.dailySeries.length - 1];

  const healthCircumference = 2 * Math.PI * 36;
  const healthDashOffset =
    healthCircumference - (cockpit.storeHealth.score / 100) * healthCircumference;

  const targetCircumference = 2 * Math.PI * 34;
  const targetDashOffset =
    targetCircumference - (cockpit.monthlyTarget.percent / 100) * targetCircumference;

  const handleSaveTarget = () => {
    const num = Number(targetDraft);
    if (Number.isFinite(num) && num >= 100) {
      onUpdateMonthlyTarget(Math.round(num));
    }
    setEditingTarget(false);
  };

  return (
    <div className="space-y-3 sm:space-y-3.5 w-full max-w-full min-w-0" dir="rtl">
      {/* 1. قرار اليوم الذكي (Smart Daily Decision Banner) */}
      <div
        className="ai-card-contain p-3 sm:p-4 rounded-3xl border transition-colors"
        style={{
          backgroundColor: t.cardBg,
          borderColor: t.cardStrongBorder,
          color: t.textPrimary
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 min-w-0">
          <div className="flex items-start gap-2.5 sm:gap-3 flex-1 min-w-0">
            <div
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: t.accentSoftBg, color: t.accentBright }}
            >
              <Sparkles className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
                <span
                  className="text-[10px] font-black px-2 py-0.5 rounded-lg shrink-0"
                  style={{ backgroundColor: t.accent, color: t.accentTextOnFill }}
                >
                  قرار اليوم الذكي
                </span>
                {cockpit.smartDailyDecision.monetaryValue > 0 && (
                  <span
                    className="text-[11px] font-black tabular-nums break-words"
                    style={{ color: t.accentBright }}
                  >
                    أثر مالي: ~{formatMoney(cockpit.smartDailyDecision.monetaryValue)} {currencySymbol}
                  </span>
                )}
              </div>
              <h3 className="font-black text-sm sm:text-base leading-snug break-words" style={{ color: t.textPrimary }}>
                {cockpit.smartDailyDecision.title}
              </h3>
              <p className="text-xs leading-relaxed break-words" style={{ color: t.textSecondary }}>
                {cockpit.smartDailyDecision.detail}
              </p>
            </div>
          </div>

          {onAskAi && (
            <button
              type="button"
              onClick={() =>
                onAskAi(`فصّل ليا هاد القرار اليومي: ${cockpit.smartDailyDecision.title}`)
              }
              className="min-h-[42px] px-3.5 py-2 rounded-2xl text-xs font-black shrink-0 whitespace-nowrap transition-opacity hover:opacity-90"
              style={{
                backgroundColor: t.accentSoftBg,
                color: t.accentBright,
                border: `1px solid ${t.cardStrongBorder}`
              }}
            >
              تفاصيل القرار
            </button>
          )}
        </div>
      </div>

      {/* 2. Top Row: Revenue & Profit Curve + Store Health + Tomorrow Forecast */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-3.5 w-full min-w-0">
        {/* منحنى الربح والمبيعات (7-Day Revenue & Profit Curve / Bars) */}
        <div
          className="lg:col-span-7 ai-card-contain p-3 sm:p-4 rounded-3xl border flex flex-col justify-between space-y-3 transition-colors"
          style={{
            backgroundColor: t.cardBg,
            borderColor: t.cardBorder,
            color: t.textPrimary
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-2 min-w-0">
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
                <span className="text-xs font-bold break-words" style={{ color: t.textMuted }}>
                  منحنى الربح والمبيعات (آخر 7 أيام)
                </span>
                <span
                  className="text-[10px] font-black px-2 py-0.5 rounded-lg tabular-nums inline-flex items-center gap-1 max-w-full"
                  style={{
                    backgroundColor:
                      cockpit.todayVsYesterdayPercent >= 0 ? t.positiveSoft : t.dangerSoft,
                    color: cockpit.todayVsYesterdayPercent >= 0 ? t.positive : t.danger
                  }}
                >
                  {cockpit.todayVsYesterdayPercent >= 0 ? (
                    <TrendingUp className="w-3 h-3 shrink-0" />
                  ) : (
                    <TrendingDown className="w-3 h-3 shrink-0" />
                  )}
                  {cockpit.todayVsYesterdayPercent >= 0 ? '+' : ''}
                  {cockpit.todayVsYesterdayPercent}% مقارنة بالبارح
                </span>
              </div>
              <div className="flex flex-wrap items-baseline gap-2 sm:gap-3 mt-1 min-w-0">
                <div className="ai-fluid-number font-black tabular-nums break-words" style={{ color: t.textPrimary }}>
                  {formatMoney(cockpit.weekRevenue)}{' '}
                  <span className="text-xs font-bold" style={{ color: t.textMuted }}>
                    {currencySymbol} مبيعات
                  </span>
                </div>
                <div className="text-xs sm:text-sm font-black tabular-nums break-words" style={{ color: t.chartProfitStroke }}>
                  +{formatMoney(cockpit.weekProfit)} {currencySymbol} ربح صافي
                </div>
              </div>
            </div>

            <div
              className="inline-flex rounded-xl p-1 border shrink-0"
              style={{ backgroundColor: t.cardSubtleBg, borderColor: t.cardBorder }}
            >
              <button
                type="button"
                onClick={() => setChartMode('curve')}
                className="px-2.5 py-1 rounded-lg text-[11px] font-black transition-colors"
                style={{
                  backgroundColor: chartMode === 'curve' ? t.accent : 'transparent',
                  color: chartMode === 'curve' ? t.accentTextOnFill : t.textSecondary
                }}
              >
                منحنى
              </button>
              <button
                type="button"
                onClick={() => setChartMode('bars')}
                className="px-2.5 py-1 rounded-lg text-[11px] font-black transition-colors"
                style={{
                  backgroundColor: chartMode === 'bars' ? t.accent : 'transparent',
                  color: chartMode === 'bars' ? t.accentTextOnFill : t.textSecondary
                }}
              >
                أعمدة
              </button>
            </div>
          </div>

          {/* Chart Visualization */}
          {chartMode === 'curve' ? (
            <div className="space-y-1.5 w-full max-w-full min-w-0 overflow-hidden">
              <svg
                viewBox={`0 0 ${chartGeometry.width} ${chartGeometry.height}`}
                className="w-full max-w-full h-32 sm:h-40 overflow-hidden block"
              >
                <defs>
                  <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={t.chartProfitStroke} stopOpacity="0.42" />
                    <stop offset="100%" stopColor={t.chartRevenueStroke} stopOpacity="0.02" />
                  </linearGradient>
                </defs>

                {/* Horizontal subtle grid lines */}
                {[0.25, 0.5, 0.75].map((ratio, idx) => {
                  const y = 16 + (chartGeometry.height - 34) * ratio;
                  return (
                    <line
                      key={idx}
                      x1="12"
                      y1={y}
                      x2={chartGeometry.width - 12}
                      y2={y}
                      stroke={t.chartGrid}
                      strokeDasharray="4 4"
                      strokeWidth="1"
                    />
                  );
                })}

                {chartGeometry.areaPath && (
                  <path d={chartGeometry.areaPath} fill={`url(#${gradId})`} />
                )}

                {chartGeometry.revPath && (
                  <path
                    d={chartGeometry.revPath}
                    fill="none"
                    stroke={t.chartRevenueStroke}
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                )}

                {chartGeometry.profitPath && (
                  <path
                    d={chartGeometry.profitPath}
                    fill="none"
                    stroke={t.chartProfitStroke}
                    strokeWidth="2.4"
                    strokeDasharray="5 3"
                    strokeLinecap="round"
                  />
                )}

                {chartGeometry.revPoints.map((pt, idx) => {
                  const isSel = idx === selectedDayIdx;
                  return (
                    <g
                      key={idx}
                      onClick={() => setSelectedDayIdx(idx)}
                      className="cursor-pointer"
                    >
                      <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isSel ? 5.5 : 3.5}
                        fill={isSel ? t.accentBright : t.cardBg}
                        stroke={t.chartRevenueStroke}
                        strokeWidth="2.2"
                      />
                      <circle
                        cx={chartGeometry.profitPoints[idx].x}
                        cy={chartGeometry.profitPoints[idx].y}
                        r={isSel ? 4.5 : 2.8}
                        fill={t.chartProfitStroke}
                      />
                    </g>
                  );
                })}
              </svg>

              {/* X-axis Day Labels */}
              <div className="grid grid-cols-7 gap-0.5 sm:gap-1 text-center w-full min-w-0">
                {cockpit.dailySeries.map((day, idx) => {
                  const active = idx === selectedDayIdx;
                  return (
                    <button
                      key={day.dateKey}
                      type="button"
                      onClick={() => setSelectedDayIdx(idx)}
                      className="py-1 rounded-lg text-[9px] sm:text-[10px] font-bold transition-colors truncate min-w-0"
                      style={{
                        backgroundColor: active ? t.accentSoftBg : 'transparent',
                        color: active ? t.accentBright : t.textMuted
                      }}
                    >
                      {day.isToday ? 'اليوم' : day.dayShortAr}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-1 sm:gap-2 items-end h-36 sm:h-40 pt-4 pb-1 w-full min-w-0">
              {cockpit.dailySeries.map((day, idx) => {
                const heightPct =
                  chartGeometry.maxVal > 0
                    ? Math.max(8, Math.round((day.revenue / chartGeometry.maxVal) * 100))
                    : 8;
                const active = idx === selectedDayIdx;
                return (
                  <button
                    key={day.dateKey}
                    type="button"
                    onClick={() => setSelectedDayIdx(idx)}
                    className="h-full min-w-0 flex flex-col items-center justify-end gap-1 group"
                  >
                    <span className="text-[8.5px] sm:text-[9px] font-black tabular-nums truncate max-w-full" style={{ color: active ? t.accentBright : t.textMuted }}>
                      {day.revenue > 0 ? Math.round(day.revenue) : 0}
                    </span>
                    <div
                      className="w-full max-w-[30px] rounded-t-xl transition-all"
                      style={{
                        height: `${heightPct}%`,
                        backgroundColor: active || day.isToday ? t.barActive : t.barInactive
                      }}
                    />
                    <span className="text-[9px] sm:text-[10px] font-bold truncate max-w-full" style={{ color: active ? t.textPrimary : t.textMuted }}>
                      {day.isToday ? 'اليوم' : day.dayShortAr}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Selected Day Strip + Legend */}
          <div
            className="px-2.5 sm:px-3 py-2 rounded-2xl flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 text-xs min-w-0"
            style={{ backgroundColor: t.cardSubtleBg }}
          >
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 min-w-0">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold" style={{ color: t.textSecondary }}>
                <span className="w-2.5 h-2.5 rounded-full inline-block shrink-0" style={{ backgroundColor: t.chartRevenueStroke }} />
                المبيعات
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold" style={{ color: t.textSecondary }}>
                <span className="w-2.5 h-2.5 rounded-full inline-block shrink-0" style={{ backgroundColor: t.chartProfitStroke }} />
                الربح الصافي
              </span>
            </div>

            {activeDay && (
              <div className="text-[11px] font-bold tabular-nums break-words min-w-0" style={{ color: t.textPrimary }}>
                {activeDay.isToday ? 'اليوم' : activeDay.dayShortAr}:{' '}
                <span>{formatMoney(activeDay.revenue)} {currencySymbol}</span>
                <span className="mx-1 opacity-40">·</span>
                <span style={{ color: t.chartProfitStroke }}>
                  ربح +{formatMoney(activeDay.profit)} {currencySymbol}
                </span>
                <span className="mx-1 opacity-40">·</span>
                <span style={{ color: t.textMuted }}>{activeDay.ordersCount} بيعة</span>
              </div>
            )}
          </div>
        </div>

        {/* Right Stack: صحة المحال + توقعات غدا (Strict 2-col grid on mobile, stacked on lg) */}
        <div className="lg:col-span-5 ai-two-col-grid lg:grid-cols-1 lg:gap-3.5">
          {/* صحة المحال (Store Health Gauge) */}
          <div
            className="ai-card-contain p-2.5 sm:p-4 rounded-3xl border space-y-2.5 sm:space-y-3 flex flex-col justify-between"
            style={{ backgroundColor: t.cardBg, borderColor: t.cardBorder }}
          >
            <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <HeartPulse className="w-4 h-4 shrink-0" style={{ color: t.accentBright }} />
                <h4 className="font-black text-xs sm:text-sm break-words" style={{ color: t.textPrimary }}>
                  صحة المحال
                </h4>
              </div>
              <span
                className="text-[10px] sm:text-[11px] font-black px-2 py-0.5 rounded-lg shrink-0"
                style={{
                  backgroundColor:
                    cockpit.storeHealth.statusTone === 'positive'
                      ? t.positiveSoft
                      : cockpit.storeHealth.statusTone === 'warning'
                      ? t.warningSoft
                      : t.dangerSoft,
                  color:
                    cockpit.storeHealth.statusTone === 'positive'
                      ? t.positive
                      : cockpit.storeHealth.statusTone === 'warning'
                      ? t.warning
                      : t.danger
                }}
              >
                {cockpit.storeHealth.labelAr}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-2.5 sm:gap-4 min-w-0">
              <div className="relative w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center shrink-0">
                <svg viewBox="0 0 84 84" className="w-full h-full max-w-full -rotate-90 block">
                  <circle cx="42" cy="42" r="36" fill="none" stroke={t.ringTrack} strokeWidth="7" />
                  <circle
                    cx="42"
                    cy="42"
                    r="36"
                    fill="none"
                    stroke={t.ringFill}
                    strokeWidth="7"
                    strokeDasharray={healthCircumference}
                    strokeDashoffset={healthDashOffset}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-base sm:text-xl font-black tabular-nums leading-none" style={{ color: t.textPrimary }}>
                    {cockpit.storeHealth.score}
                  </span>
                  <span className="text-[8.5px] sm:text-[9px] font-bold" style={{ color: t.textMuted }}>
                    / 100
                  </span>
                </div>
              </div>

              <div className="w-full flex-1 space-y-1.5 min-w-0">
                {cockpit.storeHealth.factors.map((f) => {
                  const pct = Math.round((f.score / f.maxScore) * 100);
                  return (
                    <div key={f.labelAr} className="space-y-0.5 min-w-0">
                      <div className="flex items-center justify-between gap-1 text-[9.5px] sm:text-[10px] font-bold min-w-0">
                        <span className="truncate min-w-0" style={{ color: t.textSecondary }}>
                          {f.labelAr}
                        </span>
                        <span className="tabular-nums shrink-0" style={{ color: t.textMuted }}>
                          {f.detailAr}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full overflow-hidden w-full" style={{ backgroundColor: t.ringTrack }}>
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${pct}%`, backgroundColor: t.accentBright }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* توقعات غدا (Tomorrow Forecast) */}
          <div
            className="ai-card-contain p-2.5 sm:p-4 rounded-3xl border flex flex-col justify-between space-y-2 sm:space-y-2.5"
            style={{ backgroundColor: t.cardBg, borderColor: t.cardBorder }}
          >
            <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <Moon className="w-4 h-4 shrink-0" style={{ color: t.secondaryAccent }} />
                <h4 className="font-black text-xs sm:text-sm break-words" style={{ color: t.textPrimary }}>
                  توقعات غدا
                </h4>
              </div>
              <span
                className="text-[9.5px] sm:text-[10px] font-black px-2 py-0.5 rounded-lg shrink-0"
                style={{ backgroundColor: t.accentSoftBg, color: t.accentBright }}
              >
                {cockpit.tomorrowForecast.confidenceLabelAr}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5 min-w-0">
              <div className="min-w-0">
                <div className="text-[10px] sm:text-[11px] font-bold break-words" style={{ color: t.textMuted }}>
                  المداخيل المتوقعة لغدا
                </div>
                <div className="ai-fluid-number font-black tabular-nums mt-0.5 break-words" style={{ color: t.textPrimary }}>
                  {formatMoney(cockpit.tomorrowForecast.expectedRevenue)}{' '}
                  <span className="text-[10px] sm:text-xs font-bold" style={{ color: t.textMuted }}>
                    {currencySymbol}
                  </span>
                </div>
              </div>
              <div className="text-start sm:text-end min-w-0">
                <div className="text-[10px] font-bold" style={{ color: t.textMuted }}>
                  الربح التقديري
                </div>
                <div className="text-xs sm:text-sm font-black tabular-nums break-words" style={{ color: t.chartProfitStroke }}>
                  +{formatMoney(cockpit.tomorrowForecast.expectedProfit)} {currencySymbol}
                </div>
              </div>
            </div>

            <div
              className="px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl flex flex-wrap items-center justify-between gap-1 text-[10px] sm:text-[11px] font-bold min-w-0"
              style={{ backgroundColor: t.cardSubtleBg, color: t.textSecondary }}
            >
              <span className="break-words">متوسط نفس النهار</span>
              <span className="tabular-nums font-black shrink-0" style={{ color: t.textPrimary }}>
                {formatMoney(cockpit.tomorrowForecast.sameWeekdayRevenue)} {currencySymbol}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Middle Row: خريطة حرارة المبيعات بالساعات + هدف الشهر */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-3.5 w-full min-w-0">
        {/* خريطة حرارة المبيعات بالساعات (Hourly Sales Heatmap) */}
        <div
          className="lg:col-span-7 ai-card-contain p-3 sm:p-4 rounded-3xl border space-y-2.5 sm:space-y-3"
          style={{ backgroundColor: t.cardBg, borderColor: t.cardBorder }}
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <Clock className="w-4 h-4 shrink-0" style={{ color: t.accentBright }} />
              <h4 className="font-black text-xs sm:text-sm break-words" style={{ color: t.textPrimary }}>
                خريطة حرارة المبيعات بالساعات
              </h4>
            </div>
            <div
              className="text-[10px] sm:text-[11px] font-black px-2 py-1 rounded-xl flex items-center gap-1 max-w-full min-w-0"
              style={{ backgroundColor: t.accentSoftBg, color: t.accentBright }}
            >
              <Flame className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span className="break-words">
                أفضل ساعة: {cockpit.heatmap.bestDayLabel} ({cockpit.heatmap.bestSlotLabel})
              </span>
            </div>
          </div>

          <div className="space-y-1 sm:space-y-1.5 w-full max-w-full min-w-0 overflow-hidden">
            {/* Slot Headers */}
            <div
              className="grid grid-cols-[36px_repeat(6,minmax(0,1fr))] sm:grid-cols-[52px_repeat(6,minmax(0,1fr))] gap-1 sm:gap-1.5 items-center text-[8.5px] sm:text-[10px] font-bold w-full min-w-0"
              style={{ color: t.textMuted }}
            >
              <span />
              {cockpit.heatmap.slotLabels.map((lbl) => (
                <span key={lbl} className="text-center tabular-nums truncate min-w-0">
                  {lbl}
                </span>
              ))}
            </div>

            {/* 7 Day Rows */}
            {cockpit.heatmap.rows.map((row) => (
              <div
                key={row.dayIndex}
                className="grid grid-cols-[36px_repeat(6,minmax(0,1fr))] sm:grid-cols-[52px_repeat(6,minmax(0,1fr))] gap-1 sm:gap-1.5 items-center w-full min-w-0"
              >
                <span className="text-[9.5px] sm:text-[11px] font-bold truncate min-w-0" style={{ color: t.textSecondary }}>
                  {row.dayLabelAr}
                </span>
                {row.slots.map((slot) => (
                  <button
                    key={slot.slotIndex}
                    type="button"
                    onClick={() =>
                      setSelectedHeatCell({
                        dayLabel: row.dayLabelAr,
                        slotLabel: slot.label,
                        revenue: slot.revenue,
                        ordersCount: slot.ordersCount
                      })
                    }
                    title={`${row.dayLabelAr} (${slot.label}): ${formatMoney(slot.revenue)} ${currencySymbol}`}
                    className="h-5 sm:h-7 w-full min-w-0 rounded-md sm:rounded-lg transition-transform hover:scale-[1.03] focus:outline-hidden"
                    style={{
                      backgroundColor: t.heatmapLevels[slot.level],
                      border: `1px solid ${t.cardBorder}`
                    }}
                  />
                ))}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[10px] font-bold min-w-0">
            <div className="flex items-center gap-1" style={{ color: t.textMuted }}>
              <span>أقل</span>
              {t.heatmapLevels.map((c, idx) => (
                <span
                  key={idx}
                  className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-xs inline-block"
                  style={{ backgroundColor: c }}
                />
              ))}
              <span>أعلى ذروة</span>
            </div>

            {selectedHeatCell ? (
              <span className="tabular-nums break-words" style={{ color: t.accentBright }}>
                {selectedHeatCell.dayLabel} ({selectedHeatCell.slotLabel}):{' '}
                {formatMoney(selectedHeatCell.revenue)} {currencySymbol} · {selectedHeatCell.ordersCount} بيعة
              </span>
            ) : (
              <span className="break-words" style={{ color: t.textMuted }}>
                اضغط على أي خانة باش تشوف تفاصيل المبيعات
              </span>
            )}
          </div>
        </div>

        {/* هدف الشهر (Monthly Target Progress) */}
        <div
          className="lg:col-span-5 ai-card-contain p-3 sm:p-4 rounded-3xl border flex flex-col justify-between space-y-3"
          style={{ backgroundColor: t.cardBg, borderColor: t.cardBorder }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <Target className="w-4 h-4 shrink-0" style={{ color: t.accentBright }} />
              <div className="min-w-0">
                <h4 className="font-black text-sm break-words" style={{ color: t.textPrimary }}>
                  هدف الشهر
                </h4>
                <span className="text-[10px] font-bold" style={{ color: t.textMuted }}>
                  {cockpit.monthlyTarget.monthNameAr}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setTargetDraft(String(cockpit.monthlyTarget.targetRevenue));
                setEditingTarget((prev) => !prev);
              }}
              className="px-2.5 py-1 rounded-xl text-[11px] font-bold flex items-center gap-1 transition-colors shrink-0"
              style={{ backgroundColor: t.cardSubtleBg, color: t.textSecondary }}
            >
              <Edit3 className="w-3 h-3 shrink-0" />
              <span>تعديل الهدف</span>
            </button>
          </div>

          {editingTarget && (
            <div
              className="p-2.5 rounded-2xl border flex items-center gap-2 min-w-0"
              style={{ backgroundColor: t.cardSubtleBg, borderColor: t.cardStrongBorder }}
            >
              <input
                type="number"
                min={100}
                value={targetDraft}
                onChange={(e) => setTargetDraft(e.target.value)}
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl text-xs font-black tabular-nums focus:outline-hidden border"
                style={{
                  backgroundColor: t.inputBg,
                  color: t.textPrimary,
                  borderColor: t.cardBorder
                }}
                placeholder="مبلغ الهدف الشهري"
              />
              <button
                type="button"
                onClick={handleSaveTarget}
                className="p-2 rounded-xl shrink-0"
                style={{ backgroundColor: t.accent, color: t.accentTextOnFill }}
                title="حفظ الهدف"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setEditingTarget(false)}
                className="p-2 rounded-xl shrink-0"
                style={{ backgroundColor: t.cardBg, color: t.textMuted }}
                title="إلغاء"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 sm:gap-4 min-w-0">
            <div className="relative w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center shrink-0">
              <svg viewBox="0 0 80 80" className="w-full h-full max-w-full -rotate-90 block">
                <circle cx="40" cy="40" r="34" fill="none" stroke={t.ringTrack} strokeWidth="7" />
                <circle
                  cx="40"
                  cy="40"
                  r="34"
                  fill="none"
                  stroke={t.accentBright}
                  strokeWidth="7"
                  strokeDasharray={targetCircumference}
                  strokeDashoffset={targetDashOffset}
                  strokeLinecap="round"
                />
              </svg>
              <span className="absolute text-sm sm:text-base font-black tabular-nums" style={{ color: t.textPrimary }}>
                {cockpit.monthlyTarget.percent}%
              </span>
            </div>

            <div className="flex-1 min-w-[140px] space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <span className="shrink-0" style={{ color: t.textMuted }}>المحقق دابا</span>
                <span className="font-black tabular-nums break-words text-end" style={{ color: t.textPrimary }}>
                  {formatMoney(cockpit.monthlyTarget.currentRevenue)} {currencySymbol}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 min-w-0">
                <span className="shrink-0" style={{ color: t.textMuted }}>الهدف</span>
                <span className="font-black tabular-nums break-words text-end" style={{ color: t.accentBright }}>
                  {formatMoney(cockpit.monthlyTarget.targetRevenue)} {currencySymbol}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 min-w-0">
                <span className="shrink-0" style={{ color: t.textMuted }}>الباقي</span>
                <span className="font-bold tabular-nums break-words text-end" style={{ color: t.textSecondary }}>
                  {formatMoney(cockpit.monthlyTarget.remainingAmount)} {currencySymbol} ({cockpit.monthlyTarget.daysLeft} يوم)
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Bottom Row: أخطر دين + السلعة الراكدة (Strict 2-col grid on 360px+) */}
      <div className="ai-two-col-grid lg:gap-3.5">
        {/* أخطر دين (Riskiest Debt) */}
        <div
          className="ai-card-contain p-2.5 sm:p-4 rounded-3xl border flex flex-col justify-between space-y-2 sm:space-y-2.5"
          style={{ backgroundColor: t.cardBg, borderColor: t.cardBorder }}
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <AlertTriangle
                className="w-4 h-4 shrink-0"
                style={{
                  color:
                    cockpit.riskiestDebt.riskLevel === 'high_risk'
                      ? t.danger
                      : cockpit.riskiestDebt.riskLevel === 'warning'
                      ? t.warning
                      : t.positive
                }}
              />
              <h4 className="font-black text-xs sm:text-sm break-words" style={{ color: t.textPrimary }}>
                أخطر دين
              </h4>
            </div>
            <span
              className="text-[9.5px] sm:text-[10px] font-black px-2 py-0.5 rounded-lg shrink-0"
              style={{
                backgroundColor:
                  cockpit.riskiestDebt.riskLevel === 'high_risk'
                    ? t.dangerSoft
                    : cockpit.riskiestDebt.riskLevel === 'warning'
                    ? t.warningSoft
                    : t.positiveSoft,
                color:
                  cockpit.riskiestDebt.riskLevel === 'high_risk'
                    ? t.danger
                    : cockpit.riskiestDebt.riskLevel === 'warning'
                    ? t.warning
                    : t.positive
              }}
            >
              {cockpit.riskiestDebt.riskLabel}
            </span>
          </div>

          {cockpit.riskiestDebt.hasDebt ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 min-w-0">
                <div className="font-black text-xs sm:text-sm break-words min-w-0" style={{ color: t.textPrimary }}>
                  {cockpit.riskiestDebt.customerName}
                </div>
                <div
                  className="ai-fluid-number font-black tabular-nums break-words"
                  style={{
                    color: cockpit.riskiestDebt.riskLevel === 'high_risk' ? t.danger : t.warning
                  }}
                >
                  {formatMoney(cockpit.riskiestDebt.currentBalance)} {currencySymbol}
                </div>
              </div>
              <div
                className="px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl flex flex-wrap items-center justify-between gap-1 text-[10px] sm:text-[11px] font-bold min-w-0"
                style={{ backgroundColor: t.cardSubtleBg, color: t.textSecondary }}
              >
                <span className="break-words">السقف: {formatMoney(cockpit.riskiestDebt.safeLimit)} {currencySymbol}</span>
                <span className="tabular-nums break-words">
                  {cockpit.riskiestDebt.totalDebtors} زبون ({formatMoney(cockpit.riskiestDebt.totalDebtBalance)} {currencySymbol})
                </span>
              </div>
            </>
          ) : (
            <p className="text-[11px] sm:text-xs font-bold py-1.5 break-words" style={{ color: t.positive }}>
              ما كاين حتى زبون متأخر فالدين حالياً — الكريدي مضبوط.
            </p>
          )}
        </div>

        {/* السلعة الراكدة (Stagnant / Frozen Capital) */}
        <div
          className="ai-card-contain p-2.5 sm:p-4 rounded-3xl border flex flex-col justify-between space-y-2 sm:space-y-2.5"
          style={{ backgroundColor: t.cardBg, borderColor: t.cardBorder }}
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <PackageMinus
                className="w-4 h-4 shrink-0"
                style={{ color: cockpit.stagnantItem.hasStagnant ? t.danger : t.positive }}
              />
              <h4 className="font-black text-xs sm:text-sm break-words" style={{ color: t.textPrimary }}>
                السلعة الراكدة
              </h4>
            </div>
            <span
              className="text-[9.5px] sm:text-[10px] font-black px-2 py-0.5 rounded-lg tabular-nums shrink-0"
              style={{
                backgroundColor: cockpit.stagnantItem.hasStagnant ? t.dangerSoft : t.positiveSoft,
                color: cockpit.stagnantItem.hasStagnant ? t.danger : t.positive
              }}
            >
              {cockpit.stagnantItem.stagnantCount} سلع راقدة
            </span>
          </div>

          {cockpit.stagnantItem.hasStagnant ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 min-w-0">
                <div className="font-black text-xs sm:text-sm break-words min-w-0" style={{ color: t.textPrimary }}>
                  {cockpit.stagnantItem.topProductName}
                </div>
                <div className="ai-fluid-number font-black tabular-nums break-words" style={{ color: t.danger }}>
                  {formatMoney(cockpit.stagnantItem.totalFrozenCapital)} {currencySymbol}
                </div>
              </div>
              <div
                className="px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl flex flex-wrap items-center justify-between gap-1 text-[10px] sm:text-[11px] font-bold min-w-0"
                style={{ backgroundColor: t.cardSubtleBg, color: t.textSecondary }}
              >
                <span className="break-words">الأكثر تجميداً: {formatMoney(cockpit.stagnantItem.topFrozenValue)} {currencySymbol}</span>
                <span className="shrink-0">واقفة {cockpit.stagnantItem.daysWithoutSale} يوم</span>
              </div>
            </>
          ) : (
            <p className="text-[11px] sm:text-xs font-bold py-1.5 break-words" style={{ color: t.positive }}>
              ممتاز — كل السلع كتدور مزيان وما كايناش سلعة راقدة أكثر من 45 يوم.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
