import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Edit3,
  Flame,
  Lock,
  Moon,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  X
} from 'lucide-react';
import type { AiAssistantThemeDefinition } from '../../utils/aiAssistantTheme';
import {
  formatSalesDirectorPlanCopyText,
  type PlanItemMerchantStatus,
  type PriceSuggestionAction,
  type SalesDirectorConfig,
  type SalesDirectorPlan,
  type SalesDirectorReport,
  saveSalesDirectorConfig,
  updateSalesDirectorPlanItemStatus
} from '../../utils/salesDirectorEngine';

export interface SalesDirectorPanelProps {
  theme: AiAssistantThemeDefinition;
  report: SalesDirectorReport;
  currencySymbol: string;
  onConfigChange: (next: SalesDirectorConfig) => void;
  onAcknowledgeNotification?: (planId: string) => void;
}

type PlanFilter = 'all' | 'raises' | 'high_demand' | 'steady' | 'seasonal' | 'missing_cost';
type AnalyticsHorizon = 'months' | 'days' | 'year_seasons';

function fmtMoney(val: number): string {
  return (Number.isFinite(val) ? val : 0).toLocaleString('fr-MA', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  });
}

function fmtPrice(val: number): string {
  return (Number.isFinite(val) ? val : 0).toFixed(2);
}

export const SalesDirectorPanel: React.FC<SalesDirectorPanelProps> = ({
  theme,
  report,
  currencySymbol,
  onConfigChange,
  onAcknowledgeNotification
}) => {
  const t = theme.tokens;
  const { config, goalTracking, learning, schedule, livePlan, monthlySummaries } = report;

  const [editingTarget, setEditingTarget] = useState(false);
  const [targetDraft, setTargetDraft] = useState(String(config.monthlyProfitTarget));
  const [horizon, setHorizon] = useState<AnalyticsHorizon>('months');
  const [planFilter, setPlanFilter] = useState<PlanFilter>('all');
  const [copied, setCopied] = useState(false);
  const [selectedArchiveId, setSelectedArchiveId] = useState<string | null>(null);

  const displayedPlan: SalesDirectorPlan = useMemo(() => {
    if (selectedArchiveId) {
      const found = config.archivedPlans.find((p) => p.id === selectedArchiveId);
      if (found) return found;
    }
    return livePlan;
  }, [selectedArchiveId, config.archivedPlans, livePlan]);

  const itemStatusMap = config.itemStatuses[displayedPlan.id] || {};

  const filteredSuggestions = useMemo(() => {
    return displayedPlan.suggestions.filter((s) => {
      if (planFilter === 'all') return true;
      if (planFilter === 'raises') {
        return s.action === 'raise_for_target' || s.action === 'raise_high_demand';
      }
      if (planFilter === 'high_demand') return s.action === 'raise_high_demand';
      if (planFilter === 'steady') return s.action === 'keep_steady';
      if (planFilter === 'seasonal') return s.action === 'protect_seasonal';
      if (planFilter === 'missing_cost') return s.action === 'fix_cost_first';
      return true;
    });
  }, [displayedPlan.suggestions, planFilter]);

  const raisesCount = useMemo(
    () =>
      displayedPlan.suggestions.filter(
        (s) => s.action === 'raise_for_target' || s.action === 'raise_high_demand'
      ).length,
    [displayedPlan.suggestions]
  );

  const handleSaveTarget = () => {
    const parsed = Number(targetDraft.replace(/,/g, '.').trim());
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    const saved = saveSalesDirectorConfig({
      ...config,
      monthlyProfitTarget: parsed
    });
    onConfigChange(saved);
    setEditingTarget(false);
  };

  const handleToggleItemStatus = (productId: string, nextStatus: PlanItemMerchantStatus) => {
    const current = itemStatusMap[productId] || 'pending';
    const resolved: PlanItemMerchantStatus = current === nextStatus ? 'pending' : nextStatus;
    const saved = updateSalesDirectorPlanItemStatus(config, displayedPlan.id, productId, resolved);
    onConfigChange(saved);
  };

  const handleCopyPlan = async () => {
    const text = formatSalesDirectorPlanCopyText(displayedPlan, currencySymbol);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const maxMonthlyBarValue = Math.max(
    goalTracking.monthlyProfitTarget * 1.15,
    ...monthlySummaries.map((m) => Math.max(0, m.profit)),
    100
  );

  const avgProgressPct =
    goalTracking.monthlyProfitTarget > 0
      ? Math.max(0, Math.min(100, Math.round((goalTracking.cumulativeAvgProfit / goalTracking.monthlyProfitTarget) * 100)))
      : 0;

  const actionMeta: Record<PriceSuggestionAction, { label: string; color: string }> = {
    raise_for_target: {
      label: 'زيادة خفيفة لسد الهدف',
      color: t.accentBright
    },
    raise_high_demand: {
      label: 'طلب طالع — استغلال الفرصة',
      color: t.warning
    },
    keep_steady: {
      label: 'ثابت — يوصل للهدف',
      color: t.positive
    },
    protect_seasonal: {
      label: 'موسمية / راحة مؤقتة',
      color: t.secondaryAccent
    },
    fix_cost_first: {
      label: 'صلّح ثمن الشراء أولاً',
      color: t.danger
    }
  };

  return (
    <div className="space-y-4 pb-16 w-full max-w-full min-w-0" style={{ color: t.textPrimary }}>
      {/* Executive Header */}
      <section
        className="rounded-2xl border overflow-hidden"
        style={{ backgroundColor: t.cardBg, borderColor: t.cardStrongBorder }}
      >
        <div className="p-4 sm:p-5 flex items-start sm:items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center border shrink-0"
              style={{
                backgroundColor: t.accentSoftBg,
                borderColor: t.cardStrongBorder,
                color: t.accentBright
              }}
            >
              <Crown className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-base sm:text-lg font-black tracking-tight">
                المايسترو — مدير المبيعات والربح
              </h2>
              <p
                className="text-[11px] sm:text-xs font-semibold flex items-center gap-1.5 mt-0.5"
                style={{ color: t.textMuted }}
              >
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>يقترح الخطة فقط — ما كيبدل حتى ثمن بوحدو، والتنفيذ عند صاحب المحال</span>
              </p>
            </div>
          </div>

          {(learning.isReady || Boolean(selectedArchiveId)) && (
            <button
              type="button"
              onClick={() => void handleCopyPlan()}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl border text-xs font-black flex items-center gap-1.5 cursor-pointer hover:opacity-85 transition-opacity whitespace-nowrap shrink-0"
              style={{
                backgroundColor: t.cardSubtleBg,
                borderColor: t.cardBorder,
                color: t.textPrimary
              }}
            >
              {copied ? <Check className="w-3.5 h-3.5" style={{ color: t.positive }} /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'تنسخات الخطة' : 'نسخ الخطة'}</span>
            </button>
          )}
        </div>

        {/* Unread Scheduled Notification Row (flat hairline divider) */}
        {schedule.hasUnreadNotification && (
          <div
            className="px-4 sm:px-5 py-3 border-t flex items-center justify-between gap-3 flex-wrap"
            style={{ backgroundColor: t.warningSoft, borderColor: t.cardBorder }}
          >
            <div className="flex items-start gap-2 min-w-0 flex-1">
              <Bell className="w-4 h-4 shrink-0 mt-0.5" style={{ color: t.warning }} />
              <div className="min-w-0">
                <div className="text-xs font-black" style={{ color: t.textPrimary }}>
                  {schedule.nextPlanType === 'first_plan'
                    ? 'وصل موعد أول خطة شهرية (يوم 24)'
                    : 'وصل موعد الخطة الشهرية الجديدة (يوم 30)'}
                </div>
                <div className="text-[11px] font-semibold mt-0.5" style={{ color: t.textSecondary }}>
                  المايسترو جمّع المعطيات وجهّز خطة التعديلات الخفيفة لتوصل لمعدل الربح المطلوب.
                </div>
              </div>
            </div>
            {schedule.activeNotificationPlanId && onAcknowledgeNotification && (
              <button
                type="button"
                onClick={() => onAcknowledgeNotification(schedule.activeNotificationPlanId!)}
                className="min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-black cursor-pointer whitespace-nowrap shrink-0"
                style={{ backgroundColor: t.tabActiveBg, color: t.tabActiveText }}
              >
                تم الاطلاع
              </button>
            )}
          </div>
        )}
      </section>

      {/* Goal & Schedule Grid (Single-Elevation, Hairline-Divided) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Cumulative Goal Card */}
        <section
          className="lg:col-span-2 rounded-2xl border overflow-hidden flex flex-col justify-between"
          style={{ backgroundColor: t.cardBg, borderColor: t.cardBorder }}
        >
          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 min-w-0">
                <Target className="w-4 h-4 shrink-0" style={{ color: t.accentBright }} />
                <h3 className="text-sm font-black">هدف معدل الربح الشهري (تراكمي)</h3>
              </div>

              {!editingTarget ? (
                <button
                  type="button"
                  onClick={() => {
                    setTargetDraft(String(config.monthlyProfitTarget));
                    setEditingTarget(true);
                  }}
                  className="min-h-[36px] px-3 py-1 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:opacity-85 whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: t.cardSubtleBg,
                    borderColor: t.cardBorder,
                    color: t.textPrimary
                  }}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>تعديل الهدف</span>
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={100}
                    step={100}
                    value={targetDraft}
                    onChange={(e) => setTargetDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveTarget();
                      if (e.key === 'Escape') setEditingTarget(false);
                    }}
                    className="w-24 h-9 px-2 rounded-xl border text-xs font-black tabular-nums text-center focus:outline-hidden"
                    style={{
                      backgroundColor: t.inputBg,
                      borderColor: t.cardStrongBorder,
                      color: t.textPrimary
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleSaveTarget}
                    className="w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer"
                    style={{ backgroundColor: t.tabActiveBg, color: t.tabActiveText }}
                    title="حفظ"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingTarget(false)}
                    className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer"
                    style={{ borderColor: t.cardBorder, color: t.textMuted }}
                    title="إلغاء"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Flat 4-Metric Hairline Strip */}
            <div
              className="grid grid-cols-2 sm:grid-cols-4 border rounded-xl overflow-hidden"
              style={{ borderColor: t.cardBorder, backgroundColor: t.cardSubtleBg }}
            >
              <div className="p-3 border-b sm:border-b-0 border-l" style={{ borderColor: t.cardBorder }}>
                <div className="text-[11px] font-semibold" style={{ color: t.textMuted }}>
                  الهدف الشهري
                </div>
                <div className="text-base font-black tabular-nums mt-1">
                  {fmtMoney(goalTracking.monthlyProfitTarget)}{' '}
                  <span className="text-[10px] font-bold" style={{ color: t.textMuted }}>{currencySymbol}</span>
                </div>
              </div>

              <div className="p-3 border-b sm:border-b-0 sm:border-l" style={{ borderColor: t.cardBorder }}>
                <div className="text-[11px] font-semibold" style={{ color: t.textMuted }}>
                  المعدل ({goalTracking.monthsTracked} شهر)
                </div>
                <div
                  className="text-base font-black tabular-nums mt-1"
                  style={{
                    color:
                      goalTracking.cumulativeAvgProfit >= goalTracking.monthlyProfitTarget
                        ? t.positive
                        : t.accentBright
                  }}
                >
                  {fmtMoney(goalTracking.cumulativeAvgProfit)}{' '}
                  <span className="text-[10px] font-bold" style={{ color: t.textMuted }}>{currencySymbol}</span>
                </div>
              </div>

              <div className="p-3 border-l" style={{ borderColor: t.cardBorder }}>
                <div className="text-[11px] font-semibold" style={{ color: t.textMuted }}>
                  {goalTracking.cumulativeSurplusOrDeficit >= 0 ? 'فائض تراكمي' : 'عجز تراكمي'}
                </div>
                <div
                  className="text-base font-black tabular-nums mt-1"
                  style={{
                    color: goalTracking.cumulativeSurplusOrDeficit >= 0 ? t.positive : t.danger
                  }}
                >
                  {goalTracking.cumulativeSurplusOrDeficit >= 0 ? '+' : ''}
                  {fmtMoney(goalTracking.cumulativeSurplusOrDeficit)}
                </div>
              </div>

              <div className="p-3">
                <div className="text-[11px] font-semibold" style={{ color: t.textMuted }}>
                  المطلوب الشهر الجاي
                </div>
                <div className="text-base font-black tabular-nums mt-1">
                  {fmtMoney(goalTracking.nextMonthNeededProfit)}{' '}
                  <span className="text-[10px] font-bold" style={{ color: t.textMuted }}>{currencySymbol}</span>
                </div>
              </div>
            </div>

            {/* Clean Progress Bar toward Monthly Average Target */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span style={{ color: t.textMuted }}>نسبة تحقيق المعدل الشهري</span>
                <span
                  className="tabular-nums"
                  style={{ color: avgProgressPct >= 100 ? t.positive : t.textPrimary }}
                >
                  {avgProgressPct}%
                </span>
              </div>
              <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: t.cardSubtleBg }}>
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${avgProgressPct}%`,
                    backgroundColor: avgProgressPct >= 100 ? t.positive : t.accent
                  }}
                />
              </div>
              <p className="text-[11px] leading-relaxed" style={{ color: t.textMuted }}>
                {goalTracking.monthsTracked > 0
                  ? `حساب تراكمي على الأشهر كاملة · مجموع الربح الحقيقي ${fmtMoney(goalTracking.totalProfitAllMonths)} ${currencySymbol} مقابل هدف ${fmtMoney(goalTracking.targetCumulativeTotal)} ${currencySymbol}.`
                  : 'ما زال ما كايناش أشهر مبيعات مسجلة — بمجرد تسجيل الفواتير كيبدا المايسترو يحسب المعدل التراكمي.'}
              </p>
            </div>
          </div>

          {learning.missingCostProductsCount > 0 && (
            <div
              className="px-4 sm:px-5 py-2.5 border-t text-[11px] font-bold flex items-start gap-2"
              style={{
                backgroundColor: t.warningSoft,
                borderColor: t.cardBorder,
                color: t.textPrimary
              }}
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: t.warning }} />
              <span>
                كاينة <span className="tabular-nums font-black">{learning.missingCostProductsCount}</span> سلعة بلا ثمن شراء — مستثناة من حساب الربح واقتراحات الزيادة باش ما يتحسبش الربح غلط.
              </span>
            </div>
          )}
        </section>

        {/* Learning & Schedule Card */}
        <section
          className="rounded-2xl border overflow-hidden flex flex-col justify-between"
          style={{ backgroundColor: t.cardBg, borderColor: t.cardBorder }}
        >
          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 shrink-0" style={{ color: t.accentBright }} />
              <h3 className="text-sm font-black">موعد الخطة والتعلم</h3>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] font-semibold" style={{ color: t.textMuted }}>
                {schedule.nextPlanType === 'first_plan'
                  ? 'أول خطة رسمية (يوم 24)'
                  : 'الخطة الشهرية القادمة (يوم 30)'}
              </div>
              <div className="text-base font-black">{schedule.nextScheduledDateLabelAr}</div>
              <div
                className="text-xs font-bold flex items-center gap-1.5 pt-0.5"
                style={{ color: !learning.isReady ? t.textSecondary : schedule.isDueNow ? t.warning : t.accentBright }}
              >
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {!learning.isReady
                    ? `ما زال كيتعلم (${learning.distinctSalesDays}/${config.minLearningDays} يوم)`
                    : schedule.isDueNow
                    ? 'مستحقة اليوم!'
                    : `باقي ${schedule.daysUntilNextPlan} يوم للإشعار`}
                </span>
              </div>
            </div>

            <div className="space-y-1.5 pt-3 border-t" style={{ borderColor: t.cardBorder }}>
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span style={{ color: t.textMuted }}>جمع المعطيات والتعلم</span>
                <span className="tabular-nums">{learning.progressPct}%</span>
              </div>
              <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: t.cardSubtleBg }}>
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${learning.progressPct}%`,
                    backgroundColor: learning.isReady ? t.positive : t.accentBright
                  }}
                />
              </div>
              <div className="text-[11px] font-semibold tabular-nums" style={{ color: t.textMuted }}>
                {learning.distinctSalesDays} يوم مبيعات · {learning.monthsTracked} شهر · {learning.totalOrdersAnalyzed} فاتورة
              </div>
            </div>
          </div>

          <div
            className="px-4 sm:px-5 py-2.5 border-t text-[11px] font-semibold flex items-center gap-2"
            style={{ borderColor: t.cardBorder, color: t.textMuted }}
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" style={{ color: t.positive }} />
            <span>أول خطة يوم 24، ومن بعد كل شهر يوم 30.</span>
          </div>
        </section>
      </div>

      {/* Multi-Horizon Analytics */}
      <section
        className="rounded-2xl border overflow-hidden"
        style={{ backgroundColor: t.cardBg, borderColor: t.cardBorder }}
      >
        <div
          className="px-4 sm:px-5 py-3.5 border-b flex items-center justify-between gap-3 flex-wrap"
          style={{ borderColor: t.cardBorder }}
        >
          <h3 className="text-sm font-black flex items-center gap-2">
            <TrendingUp className="w-4 h-4 shrink-0" style={{ color: t.accentBright }} />
            <span>تحليلات الأيام والأشهر والعام</span>
          </h3>

          <div
            className="flex items-center gap-1 p-1 rounded-xl border"
            style={{ backgroundColor: t.cardSubtleBg, borderColor: t.cardBorder }}
          >
            {(
              [
                ['months', 'الأشهر'],
                ['days', 'الأيام'],
                ['year_seasons', 'العام والمواسم']
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setHorizon(key)}
                className="min-h-[32px] px-3 py-1 rounded-lg text-[11px] font-black cursor-pointer transition-colors whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: horizon === key ? t.tabActiveBg : 'transparent',
                  color: horizon === key ? t.tabActiveText : t.tabIdleText
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 sm:p-5">
          {horizon === 'months' && (
            <div className="space-y-4">
              {monthlySummaries.length === 0 ? (
                <div className="text-xs font-semibold text-center py-8" style={{ color: t.textMuted }}>
                  ما زال ما كايناش فواتير كافية لمقارنة الأشهر.
                </div>
              ) : (
                <>
                  {/* Bar Chart vs Target Line */}
                  <div className="overflow-x-auto pb-1">
                    <div
                      className="relative min-w-[280px] h-44 flex items-end gap-2.5 pt-7 pb-6 px-2 border-b"
                      style={{ borderColor: t.cardBorder }}
                    >
                      <div
                        className="absolute inset-x-0 border-t border-dashed pointer-events-none flex justify-end"
                        style={{
                          bottom: `${Math.min(92, (goalTracking.monthlyProfitTarget / maxMonthlyBarValue) * 100)}%`,
                          borderColor: t.warning
                        }}
                      >
                        <span
                          className="text-[10px] font-black px-1.5 -mt-3 rounded tabular-nums"
                          style={{ backgroundColor: t.warningSoft, color: t.warning }}
                        >
                          الهدف {fmtMoney(goalTracking.monthlyProfitTarget)}
                        </span>
                      </div>

                      {monthlySummaries.slice(-12).map((m) => {
                        const pct = Math.max(4, Math.min(100, (Math.max(0, m.profit) / maxMonthlyBarValue) * 100));
                        const met = m.profit >= goalTracking.monthlyProfitTarget;
                        return (
                          <div key={m.monthKey} className="flex-1 min-w-[44px] h-full flex flex-col justify-end items-center gap-1">
                            <span
                              className="text-[10px] font-black tabular-nums"
                              style={{ color: met ? t.positive : t.textMuted }}
                            >
                              {fmtMoney(m.profit)}
                            </span>
                            <div
                              className="w-full max-w-[36px] rounded-t-lg transition-all"
                              style={{
                                height: `${pct}%`,
                                backgroundColor: met ? t.positive : t.accentBright
                              }}
                            />
                            <span className="text-[10px] font-bold truncate max-w-[52px] tabular-nums" style={{ color: t.textMuted }}>
                              {m.monthKey.slice(5)}/{m.monthKey.slice(2, 4)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Flat Hairline-Divided Monthly Rows */}
                  <div className="divide-y max-h-60 overflow-y-auto" style={{ borderColor: t.cardBorder }}>
                    {[...monthlySummaries].reverse().map((m) => (
                      <div key={m.monthKey} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <div className="font-black">{m.labelAr}</div>
                          <div className="text-[11px] font-semibold tabular-nums mt-0.5" style={{ color: t.textMuted }}>
                            {m.ordersCount} فاتورة · مبيعات {fmtMoney(m.revenue)} · هامش {m.marginPct}%
                          </div>
                        </div>
                        <div className="text-end shrink-0">
                          <div
                            className="font-black tabular-nums"
                            style={{ color: m.deltaFromTarget >= 0 ? t.positive : t.danger }}
                          >
                            {fmtMoney(m.profit)} {currencySymbol}
                          </div>
                          <div className="text-[11px] font-bold tabular-nums" style={{ color: t.textMuted }}>
                            {m.deltaFromTarget >= 0 ? `+${fmtMoney(m.deltaFromTarget)}` : fmtMoney(m.deltaFromTarget)} عن الهدف
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {horizon === 'days' && (
            <div className="space-y-4">
              {(report.strongestDayAr || report.weakestDayAr) && (
                <div
                  className="grid grid-cols-2 rounded-xl border overflow-hidden text-xs"
                  style={{ borderColor: t.cardBorder, backgroundColor: t.cardSubtleBg }}
                >
                  <div className="p-3 border-l" style={{ borderColor: t.cardBorder }}>
                    <div className="text-[11px] font-semibold" style={{ color: t.textMuted }}>أقوى يوم ربحاً</div>
                    <div className="font-black mt-0.5" style={{ color: t.positive }}>{report.strongestDayAr || '—'}</div>
                  </div>
                  <div className="p-3">
                    <div className="text-[11px] font-semibold" style={{ color: t.textMuted }}>أهدأ يوم مبيعات</div>
                    <div className="font-black mt-0.5">{report.weakestDayAr || '—'}</div>
                  </div>
                </div>
              )}

              <div className="divide-y" style={{ borderColor: t.cardBorder }}>
                {report.dayOfWeekInsights.map((d) => (
                  <div key={d.dayIndex} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="font-black">{d.labelAr}</div>
                    <div className="flex items-center gap-3 tabular-nums text-[11px]">
                      <span style={{ color: t.textMuted }}>
                        {d.ordersCount} فاتورة · {d.activeDaysCount} يوم
                      </span>
                      <span className="font-black min-w-[78px] text-end" style={{ color: t.accentBright }}>
                        {fmtMoney(d.avgProfit)} {currencySymbol}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {horizon === 'year_seasons' && (
            <div className="space-y-4">
              <div
                className="grid grid-cols-2 sm:grid-cols-3 rounded-xl border overflow-hidden text-xs"
                style={{ borderColor: t.cardBorder, backgroundColor: t.cardSubtleBg }}
              >
                <div className="p-3 border-b sm:border-b-0 border-l" style={{ borderColor: t.cardBorder }}>
                  <div className="text-[11px] font-semibold" style={{ color: t.textMuted }}>التوقع السنوي</div>
                  <div className="text-sm font-black tabular-nums mt-0.5">
                    {fmtMoney(report.yearComparison.annualizedProjectedProfit)} {currencySymbol}
                  </div>
                </div>
                <div className="p-3 border-b sm:border-b-0 sm:border-l" style={{ borderColor: t.cardBorder }}>
                  <div className="text-[11px] font-semibold" style={{ color: t.textMuted }}>الهدف السنوي</div>
                  <div className="text-sm font-black tabular-nums mt-0.5">
                    {fmtMoney(report.yearComparison.annualTarget)} {currencySymbol}
                  </div>
                </div>
                <div className="p-3 col-span-2 sm:col-span-1">
                  <div className="text-[11px] font-semibold" style={{ color: t.textMuted }}>مقارنة العام الماضي</div>
                  <div className="text-sm font-black tabular-nums mt-0.5">
                    {report.yearComparison.yoyProfitGrowthPct !== null
                      ? `${report.yearComparison.yoyProfitGrowthPct >= 0 ? '+' : ''}${report.yearComparison.yoyProfitGrowthPct}%`
                      : 'قيد جمع معطيات السنة'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="space-y-2">
                  <div className="text-xs font-black flex items-center gap-1.5" style={{ color: t.warning }}>
                    <Flame className="w-4 h-4 shrink-0" />
                    <span>سلع الطلب طالع دابا ({report.risingProducts.length})</span>
                  </div>
                  {report.risingProducts.length === 0 ? (
                    <div className="text-xs font-semibold py-2" style={{ color: t.textMuted }}>
                      ما كاينة حتى طفرة طلب حالياً.
                    </div>
                  ) : (
                    <div className="divide-y" style={{ borderColor: t.cardBorder }}>
                      {report.risingProducts.slice(0, 6).map((p) => (
                        <div key={p.productId} className="py-2 text-xs flex items-center justify-between gap-2">
                          <span className="font-bold truncate">{p.name}</span>
                          <span className="tabular-nums font-black shrink-0" style={{ color: t.warning }}>
                            {p.recent30Qty} فآخر شهر
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-black flex items-center gap-1.5" style={{ color: t.secondaryAccent }}>
                    <Moon className="w-4 h-4 shrink-0" />
                    <span>سلع موسمية / راحة مؤقتة ({report.dormantSeasonalProducts.length})</span>
                  </div>
                  {report.dormantSeasonalProducts.length === 0 ? (
                    <div className="text-xs font-semibold py-2" style={{ color: t.textMuted }}>
                      ما كايناش سلع راقدة مؤقتاً حالياً.
                    </div>
                  ) : (
                    <div className="divide-y" style={{ borderColor: t.cardBorder }}>
                      {report.dormantSeasonalProducts.slice(0, 6).map((p) => (
                        <div key={p.productId} className="py-2 text-xs flex items-center justify-between gap-2">
                          <span className="font-bold truncate">{p.name}</span>
                          <span className="tabular-nums font-black shrink-0" style={{ color: t.secondaryAccent }}>
                            {p.daysSinceLastSale} يوم
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Proposed Pricing Plan (Locked while learning so Maestro NEVER rushes a plan!) */}
      {!learning.isReady && !selectedArchiveId ? (
        <section
          className="rounded-2xl border overflow-hidden"
          style={{ backgroundColor: t.cardBg, borderColor: t.cardBorder }}
        >
          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div
                className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: t.accentSoftBg,
                  borderColor: t.cardStrongBorder,
                  color: t.accentBright
                }}
              >
                <Clock className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <h3 className="text-sm sm:text-base font-black">
                  الخطة محبوسة حالياً — المايسترو ما زال كيتعلم
                </h3>
                <p className="text-xs leading-relaxed" style={{ color: t.textSecondary }}>
                  ما كيزربش يعطي حتى خطة ولا اقتراح زيادة قبل ما تتجمع عندو معطيات مبيعات حقيقية وكافية باش يكون الحساب صحيح وماشي تخمين.
                </p>
              </div>
            </div>

            {/* Learning Readiness Checklist */}
            <div
              className="rounded-xl border divide-y text-xs"
              style={{ backgroundColor: t.cardSubtleBg, borderColor: t.cardBorder }}
            >
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {learning.distinctSalesDays >= config.minLearningDays ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: t.positive }} />
                  ) : (
                    <Clock className="w-4 h-4 shrink-0" style={{ color: t.warning }} />
                  )}
                  <span className="font-bold">جمع أيام مبيعات حقيقية</span>
                </div>
                <span className="font-black tabular-nums shrink-0" style={{ color: learning.distinctSalesDays >= config.minLearningDays ? t.positive : t.textPrimary }}>
                  {learning.distinctSalesDays} / {config.minLearningDays} يوم
                </span>
              </div>

              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {learning.validCostLinesCount > 0 ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: t.positive }} />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: t.danger }} />
                  )}
                  <span className="font-bold">مبيعات بثمن شراء حقيقي (ماشي 0.00)</span>
                </div>
                <span className="font-black tabular-nums shrink-0" style={{ color: learning.validCostLinesCount > 0 ? t.positive : t.danger }}>
                  {learning.validCostLinesCount} سطر
                </span>
              </div>

              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Calendar className="w-4 h-4 shrink-0" style={{ color: t.accentBright }} />
                  <span className="font-bold">موعد أول إشعار رسمي بعد التعلم</span>
                </div>
                <span className="font-bold shrink-0" style={{ color: t.textMuted }}>
                  {schedule.nextPlanType === 'first_plan' ? 'يوم 24' : 'يوم 30'}
                </span>
              </div>
            </div>

            {learning.distinctSalesDays < config.minLearningDays && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span style={{ color: t.textMuted }}>
                    باقي {Math.max(0, config.minLearningDays - learning.distinctSalesDays)} يوم مبيعات قبل فتح أول خطة
                  </span>
                  <span className="tabular-nums">{learning.progressPct}%</span>
                </div>
                <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: t.cardSubtleBg }}>
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${learning.progressPct}%`, backgroundColor: t.accent }}
                  />
                </div>
              </div>
            )}
          </div>

          {report.missingCostProducts.length > 0 && (
            <div className="border-t" style={{ borderColor: t.cardBorder }}>
              <div
                className="px-4 sm:px-5 py-2.5 text-[11px] font-black flex items-center gap-1.5"
                style={{ backgroundColor: t.warningSoft, color: t.textPrimary }}
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" style={{ color: t.warning }} />
                <span>باش يتعلم مزيان، صلّح ثمن الشراء لهاد السلع ({report.missingCostProducts.length})</span>
              </div>
              <div className="divide-y max-h-52 overflow-y-auto" style={{ borderColor: t.cardBorder }}>
                {report.missingCostProducts.slice(0, 8).map((p) => (
                  <div key={p.productId} className="px-4 sm:px-5 py-2.5 flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold truncate">{p.name}</span>
                    <span className="tabular-nums font-bold shrink-0" style={{ color: t.danger }}>
                      {fmtPrice(p.currentPrice)} {currencySymbol} · بلا ثمن شراء
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      ) : (
      <section
        className="rounded-2xl border overflow-hidden"
        style={{ backgroundColor: t.cardBg, borderColor: t.cardBorder }}
      >
        <div className="p-4 sm:p-5 space-y-4 border-b" style={{ borderColor: t.cardBorder }}>
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div className="space-y-1 min-w-0 flex-1">
              <h3 className="text-sm font-black flex items-center gap-2">
                <Sparkles className="w-4 h-4 shrink-0" style={{ color: t.accentBright }} />
                <span>
                  {displayedPlan.planType === 'preview'
                    ? 'معاينة خطة الأسعار المقترحة'
                    : displayedPlan.planType === 'first_plan'
                    ? `أول خطة رسمية — يوم 24 (${displayedPlan.monthKey})`
                    : `خطة شهرية رسمية — يوم 30 (${displayedPlan.monthKey})`}
                </span>
              </h3>
              <p className="text-xs leading-relaxed" style={{ color: t.textMuted }}>
                {displayedPlan.summaryAr}
              </p>
            </div>
            {selectedArchiveId && (
              <button
                type="button"
                onClick={() => setSelectedArchiveId(null)}
                className="min-h-[34px] px-3 py-1 rounded-xl border text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                style={{ borderColor: t.cardBorder, color: t.textPrimary }}
              >
                رجوع للمعاينة الحالية
              </button>
            )}
          </div>

          {/* Flat Impact Summary Row */}
          <div
            className="grid grid-cols-3 pt-3 border-t text-start"
            style={{ borderColor: t.cardBorder }}
          >
            <div className="pe-2">
              <div className="text-[11px] font-semibold" style={{ color: t.textMuted }}>تعديلات الزيادة</div>
              <div className="text-base font-black tabular-nums mt-0.5">{raisesCount}</div>
            </div>
            <div className="px-2.5 border-s" style={{ borderColor: t.cardBorder }}>
              <div className="text-[11px] font-semibold" style={{ color: t.textMuted }}>فارق الهدف</div>
              <div className="text-base font-black tabular-nums mt-0.5">
                {fmtMoney(displayedPlan.monthlyGapBeforePlan)}{' '}
                <span className="text-[10px] font-bold" style={{ color: t.textMuted }}>{currencySymbol}</span>
              </div>
            </div>
            <div className="ps-2.5 border-s" style={{ borderColor: t.cardBorder }}>
              <div className="text-[11px] font-semibold" style={{ color: t.textMuted }}>ربح إضافي متوقع</div>
              <div className="text-base font-black tabular-nums mt-0.5" style={{ color: t.positive }}>
                +{fmtMoney(displayedPlan.estimatedExtraProfitFromPlan)}{' '}
                <span className="text-[10px] font-bold" style={{ color: t.textMuted }}>{currencySymbol}</span>
              </div>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                ['all', 'الكل'],
                ['raises', `زيادات (${raisesCount})`],
                ['high_demand', 'طلب طالع'],
                ['steady', 'ثابتة'],
                ['seasonal', 'موسمية'],
                ['missing_cost', 'بلا ثمن شراء']
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPlanFilter(key)}
                className="min-h-[34px] px-3 py-1 rounded-xl border text-[11px] font-black cursor-pointer transition-colors whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: planFilter === key ? t.tabActiveBg : t.cardSubtleBg,
                  color: planFilter === key ? t.tabActiveText : t.tabIdleText,
                  borderColor: planFilter === key ? t.tabActiveBg : t.cardBorder
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Hairline-Divided Suggestions List */}
        {filteredSuggestions.length === 0 ? (
          <div className="text-xs font-semibold text-center py-8 px-4" style={{ color: t.textMuted }}>
            لا توجد اقتراحات مطابقة لهذا الفلتر.
          </div>
        ) : (
          <div className="divide-y max-h-[500px] overflow-y-auto" style={{ borderColor: t.cardBorder }}>
            {filteredSuggestions.map((item) => {
              const meta = actionMeta[item.action];
              const merchantStatus = itemStatusMap[item.productId] || 'pending';
              const isRaise = item.action === 'raise_for_target' || item.action === 'raise_high_demand';

              return (
                <div
                  key={item.productId}
                  className="px-4 sm:px-5 py-3.5 space-y-2 transition-opacity"
                  style={{
                    backgroundColor: merchantStatus === 'done' ? t.positiveSoft : 'transparent',
                    opacity: merchantStatus === 'ignored' ? 0.6 : 1
                  }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-xs sm:text-sm font-black break-words">{item.name}</div>
                      <div className="text-[11px] font-bold mt-0.5 flex items-center gap-1.5" style={{ color: meta.color }}>
                        <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: meta.color }} />
                        <span>{meta.label}</span>
                      </div>
                    </div>

                    {isRaise ? (
                      <div className="text-end shrink-0">
                        <div className="text-xs sm:text-sm font-black tabular-nums flex items-center gap-1.5 justify-end">
                          <span style={{ color: t.textMuted }}>{fmtPrice(item.currentPrice)}</span>
                          <span style={{ color: t.textMuted }}>→</span>
                          <span style={{ color: t.positive }}>
                            {fmtPrice(item.suggestedPrice)} {currencySymbol}
                          </span>
                        </div>
                        <div className="text-[11px] font-bold tabular-nums" style={{ color: t.positive }}>
                          +{fmtPrice(item.deltaPrice)} ({item.deltaPct.toFixed(1)}%) · +{fmtMoney(item.estimatedExtraMonthlyProfit)}/شهر
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs sm:text-sm font-black tabular-nums shrink-0">
                        {fmtPrice(item.currentPrice)} {currencySymbol}
                      </div>
                    )}
                  </div>

                  <p className="text-[11px] sm:text-xs leading-relaxed" style={{ color: t.textSecondary }}>
                    {item.reasonAr}
                  </p>

                  {item.hasValidCost && (
                    <div className="text-[11px] font-semibold flex flex-wrap items-center gap-x-2.5 gap-y-0.5 tabular-nums" style={{ color: t.textMuted }}>
                      <span>الشراء {fmtPrice(item.costPrice)}</span>
                      <span>·</span>
                      <span>الربح الحالي {fmtPrice(item.currentUnitProfit)}</span>
                      {isRaise && (
                        <>
                          <span>·</span>
                          <span className="font-bold" style={{ color: t.positive }}>
                            الربح الجديد {fmtPrice(item.newUnitProfit)}
                          </span>
                        </>
                      )}
                      <span>·</span>
                      <span>المعدل {item.expectedMonthlyQty} وحدة/شهر</span>
                    </div>
                  )}

                  {/* Personal read-only checklist (NEVER mutates product prices!) */}
                  {isRaise && (
                    <div className="flex items-center gap-1.5 pt-1 flex-wrap">
                      <span className="text-[11px] font-semibold me-auto" style={{ color: t.textMuted }}>
                        حالة التنفيذ اليدوي:
                      </span>
                      {(
                        [
                          ['done', 'نفذتها'],
                          ['later', 'لاحقاً'],
                          ['ignored', 'تجاهل']
                        ] as const
                      ).map(([st, label]) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleToggleItemStatus(item.productId, st)}
                          className="min-h-[34px] px-3 py-1 rounded-xl border text-[11px] font-black flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                          style={{
                            backgroundColor: merchantStatus === st ? t.tabActiveBg : t.cardSubtleBg,
                            color: merchantStatus === st ? t.tabActiveText : t.textPrimary,
                            borderColor: merchantStatus === st ? t.tabActiveBg : t.cardBorder
                          }}
                        >
                          {merchantStatus === st && st === 'done' && <CheckCircle2 className="w-3.5 h-3.5" />}
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
      )}

      {/* Archived Monthly Plans */}
      {config.archivedPlans.length > 0 && (
        <section
          className="rounded-2xl border overflow-hidden"
          style={{ backgroundColor: t.cardBg, borderColor: t.cardBorder }}
        >
          <div className="px-4 sm:px-5 py-3 border-b" style={{ borderColor: t.cardBorder }}>
            <h3 className="text-sm font-black flex items-center gap-2">
              <Archive className="w-4 h-4 shrink-0" style={{ color: t.accentBright }} />
              <span>أرشيف الخطط الشهرية ({config.archivedPlans.length})</span>
            </h3>
          </div>
          <div className="divide-y" style={{ borderColor: t.cardBorder }}>
            {config.archivedPlans.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedArchiveId(p.id)}
                className="w-full px-4 sm:px-5 py-3 text-start flex items-center justify-between gap-3 cursor-pointer hover:opacity-85 transition-opacity"
                style={{
                  backgroundColor: selectedArchiveId === p.id ? t.accentSoftBg : 'transparent'
                }}
              >
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-black">
                    {p.planType === 'first_plan' ? 'أول خطة (يوم 24)' : 'خطة شهرية (يوم 30)'} — {p.monthKey}
                  </div>
                  <div className="text-[11px] font-semibold truncate mt-0.5" style={{ color: t.textMuted }}>
                    {p.headlineAr}
                  </div>
                </div>
                <span className="text-xs font-black tabular-nums shrink-0" style={{ color: t.positive }}>
                  +{fmtMoney(p.estimatedExtraProfitFromPlan)} {currencySymbol}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
