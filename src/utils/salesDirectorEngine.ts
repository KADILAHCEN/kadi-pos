import type { Order, Product } from '../types';

export const SALES_DIRECTOR_CONFIG_KEY = 'kadi_sales_director_config_v1';
export const DEFAULT_MONTHLY_PROFIT_TARGET = 6000;
export const DEFAULT_MIN_LEARNING_DAYS = 30;
const MAX_ARCHIVED_PLANS = 24;

export type ProductDemandStatus =
  | 'rising'
  | 'steady'
  | 'dormant_seasonal'
  | 'learning'
  | 'missing_cost';

export type PriceSuggestionAction =
  | 'raise_for_target'
  | 'raise_high_demand'
  | 'keep_steady'
  | 'protect_seasonal'
  | 'fix_cost_first';

export type PlanItemMerchantStatus = 'pending' | 'done' | 'later' | 'ignored';

export interface MonthlyProfitSummary {
  monthKey: string; // YYYY-MM
  labelAr: string;
  year: number;
  monthIndex: number; // 0..11
  ordersCount: number;
  revenue: number;
  validCostRevenue: number;
  cost: number;
  profit: number;
  marginPct: number;
  missingCostLines: number;
  target: number;
  deltaFromTarget: number;
  momProfitGrowthPct: number | null;
}

export interface DayOfWeekInsight {
  dayIndex: number; // 0=Sunday .. 6=Saturday
  labelAr: string;
  activeDaysCount: number;
  totalRevenue: number;
  totalProfit: number;
  avgRevenue: number;
  avgProfit: number;
  ordersCount: number;
}

export interface DailyTrendPoint {
  dateKey: string; // YYYY-MM-DD
  labelAr: string;
  ordersCount: number;
  revenue: number;
  profit: number;
}

export interface YearComparisonSummary {
  currentYear: number;
  previousYear: number | null;
  currentYearRevenue: number;
  currentYearProfit: number;
  currentYearMonths: number;
  previousYearRevenue: number;
  previousYearProfit: number;
  previousYearMonths: number;
  yoyProfitGrowthPct: number | null;
  annualizedProjectedProfit: number;
  annualTarget: number;
}

export interface ProductDirectorAnalysis {
  productId: string;
  name: string;
  categoryId?: string;
  currentPrice: number;
  costPrice: number;
  hasValidCost: boolean;
  stock: number;
  totalQtySold: number;
  recent30Qty: number;
  prev60Qty: number;
  expectedMonthlyQty: number;
  activeMonthsCount: number;
  peakMonthLabel: string | null;
  lastSoldAt: string | null;
  daysSinceLastSale: number | null;
  unitProfit: number;
  marginPct: number;
  totalProfit: number;
  demandStatus: ProductDemandStatus;
  demandReasonAr: string;
}

export interface PriceSuggestionItem {
  productId: string;
  name: string;
  demandStatus: ProductDemandStatus;
  action: PriceSuggestionAction;
  currentPrice: number;
  costPrice: number;
  hasValidCost: boolean;
  suggestedPrice: number;
  deltaPrice: number;
  deltaPct: number;
  currentUnitProfit: number;
  newUnitProfit: number;
  expectedMonthlyQty: number;
  estimatedExtraMonthlyProfit: number;
  peakMonthLabel: string | null;
  daysSinceLastSale: number | null;
  reasonAr: string;
}

export interface SalesDirectorPlan {
  id: string;
  monthKey: string; // YYYY-MM
  planType: 'first_plan' | 'monthly_plan' | 'preview';
  scheduledDay: number; // 24 for first, 30 (or last day of Feb) for monthly
  generatedAt: string;
  monthlyProfitTarget: number;
  cumulativeAvgProfit: number;
  cumulativeDelta: number;
  nextMonthNeededProfit: number;
  projectedMonthlyProfit: number;
  monthlyGapBeforePlan: number;
  estimatedExtraProfitFromPlan: number;
  projectedMonthlyProfitAfterPlan: number;
  goalStatus: 'learning' | 'on_track' | 'below_target' | 'exceeding';
  headlineAr: string;
  summaryAr: string;
  suggestions: PriceSuggestionItem[];
}

export interface PlanScheduleStatus {
  nextPlanType: 'first_plan' | 'monthly_plan';
  nextScheduledDay: number;
  nextScheduledMonthKey: string;
  nextScheduledDateLabelAr: string;
  daysUntilNextPlan: number;
  isDueNow: boolean;
  hasUnreadNotification: boolean;
  activeNotificationPlanId: string | null;
}

export interface SalesDirectorConfig {
  monthlyProfitTarget: number;
  minLearningDays: number;
  hasDeliveredFirstPlan: boolean;
  firstPlanDeliveredMonthKey: string | null;
  lastScheduledPlanMonthKey: string | null;
  lastAcknowledgedPlanId: string | null;
  archivedPlans: SalesDirectorPlan[];
  itemStatuses: Record<string, Record<string, PlanItemMerchantStatus>>;
}

export interface SalesDirectorReport {
  generatedAt: string;
  config: SalesDirectorConfig;
  learning: {
    distinctSalesDays: number;
    monthsTracked: number;
    totalOrdersAnalyzed: number;
    validCostLinesCount: number;
    missingCostLinesCount: number;
    missingCostProductsCount: number;
    progressPct: number;
    isReady: boolean;
    firstSaleDateKey: string | null;
    latestSaleDateKey: string | null;
    statusLabelAr: string;
  };
  goalTracking: {
    monthlyProfitTarget: number;
    monthsTracked: number;
    totalProfitAllMonths: number;
    cumulativeAvgProfit: number;
    targetCumulativeTotal: number;
    cumulativeSurplusOrDeficit: number;
    nextMonthNeededProfit: number;
    projectedCurrentMonthlyProfit: number;
    monthlyGap: number;
    attainmentPct: number;
    goalStatus: 'learning' | 'on_track' | 'below_target' | 'exceeding';
  };
  monthlySummaries: MonthlyProfitSummary[];
  dailyTrend14: DailyTrendPoint[];
  dayOfWeekInsights: DayOfWeekInsight[];
  strongestDayAr: string | null;
  weakestDayAr: string | null;
  yearComparison: YearComparisonSummary;
  productAnalyses: ProductDirectorAnalysis[];
  risingProducts: ProductDirectorAnalysis[];
  dormantSeasonalProducts: ProductDirectorAnalysis[];
  missingCostProducts: ProductDirectorAnalysis[];
  schedule: PlanScheduleStatus;
  livePlan: SalesDirectorPlan;
}

const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'ماي',
  'يونيو',
  'يوليوز',
  'غشت',
  'شتنبر',
  'أكتوبر',
  'نونبر',
  'دجنبر'
];

const ARABIC_WEEKDAYS = [
  'الأحد',
  'الاثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'جمعة',
  'السبت'
];

function round2(n: number): number {
  return Number((Number.isFinite(n) ? n : 0).toFixed(2));
}

function getMonthKey(year: number, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
}

function getDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function formatMonthLabelAr(year: number, monthIndex: number): string {
  return `${ARABIC_MONTHS[monthIndex] || String(monthIndex + 1)} ${year}`;
}

function getLastDayOfMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

function getScheduledDayForMonth(
  planType: 'first_plan' | 'monthly_plan',
  year: number,
  monthIndex: number
): number {
  const lastDay = getLastDayOfMonth(year, monthIndex);
  return planType === 'first_plan' ? Math.min(24, lastDay) : Math.min(30, lastDay);
}

export function createDefaultSalesDirectorConfig(): SalesDirectorConfig {
  return {
    monthlyProfitTarget: DEFAULT_MONTHLY_PROFIT_TARGET,
    minLearningDays: DEFAULT_MIN_LEARNING_DAYS,
    hasDeliveredFirstPlan: false,
    firstPlanDeliveredMonthKey: null,
    lastScheduledPlanMonthKey: null,
    lastAcknowledgedPlanId: null,
    archivedPlans: [],
    itemStatuses: {}
  };
}

export function loadSalesDirectorConfig(): SalesDirectorConfig {
  const fallback = createDefaultSalesDirectorConfig();
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(SALES_DIRECTOR_CONFIG_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SalesDirectorConfig> | null;
    if (!parsed || typeof parsed !== 'object') return fallback;
    const target = Number(parsed.monthlyProfitTarget);
    const minDays = Number(parsed.minLearningDays);
    return {
      monthlyProfitTarget:
        Number.isFinite(target) && target > 0 ? round2(target) : fallback.monthlyProfitTarget,
      minLearningDays:
        Number.isFinite(minDays) && minDays >= 7
          ? Math.round(minDays)
          : fallback.minLearningDays,
      hasDeliveredFirstPlan: Boolean(parsed.hasDeliveredFirstPlan),
      firstPlanDeliveredMonthKey:
        typeof parsed.firstPlanDeliveredMonthKey === 'string' &&
        parsed.firstPlanDeliveredMonthKey.trim()
          ? parsed.firstPlanDeliveredMonthKey.trim()
          : null,
      lastScheduledPlanMonthKey:
        typeof parsed.lastScheduledPlanMonthKey === 'string' &&
        parsed.lastScheduledPlanMonthKey.trim()
          ? parsed.lastScheduledPlanMonthKey.trim()
          : null,
      lastAcknowledgedPlanId:
        typeof parsed.lastAcknowledgedPlanId === 'string' && parsed.lastAcknowledgedPlanId.trim()
          ? parsed.lastAcknowledgedPlanId.trim()
          : null,
      archivedPlans: Array.isArray(parsed.archivedPlans)
        ? parsed.archivedPlans.slice(0, MAX_ARCHIVED_PLANS)
        : [],
      itemStatuses:
        parsed.itemStatuses && typeof parsed.itemStatuses === 'object'
          ? parsed.itemStatuses
          : {}
    };
  } catch {
    return fallback;
  }
}

export function saveSalesDirectorConfig(config: SalesDirectorConfig): SalesDirectorConfig {
  const normalized: SalesDirectorConfig = {
    ...config,
    monthlyProfitTarget:
      Number.isFinite(config.monthlyProfitTarget) && config.monthlyProfitTarget > 0
        ? round2(config.monthlyProfitTarget)
        : DEFAULT_MONTHLY_PROFIT_TARGET,
    minLearningDays:
      Number.isFinite(config.minLearningDays) && config.minLearningDays >= 7
        ? Math.round(config.minLearningDays)
        : DEFAULT_MIN_LEARNING_DAYS,
    archivedPlans: Array.isArray(config.archivedPlans)
      ? config.archivedPlans.slice(0, MAX_ARCHIVED_PLANS)
      : []
  };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SALES_DIRECTOR_CONFIG_KEY, JSON.stringify(normalized));
    }
  } catch {
    // ignore quota errors
  }
  return normalized;
}

export function updateSalesDirectorPlanItemStatus(
  config: SalesDirectorConfig,
  planId: string,
  productId: string,
  status: PlanItemMerchantStatus
): SalesDirectorConfig {
  const prevPlanMap = config.itemStatuses[planId] || {};
  const next: SalesDirectorConfig = {
    ...config,
    itemStatuses: {
      ...config.itemStatuses,
      [planId]: {
        ...prevPlanMap,
        [productId]: status
      }
    }
  };
  return saveSalesDirectorConfig(next);
}

/**
 * Computes a realistic, customer-friendly Moroccan Dirham price nudge.
 * Example: 6.50 -> 7.00 (+0.50 DH, ~7.7%). Never proposes exaggerated jumps.
 */
export function computeSubtlePriceIncrease(
  currentPrice: number,
  demandStatus: ProductDemandStatus
): { suggestedPrice: number; deltaPrice: number; deltaPct: number } {
  const price = Math.max(0, Number(currentPrice) || 0);
  if (price <= 0) {
    return { suggestedPrice: 0, deltaPrice: 0, deltaPct: 0 };
  }

  let rawStep: number;
  if (price < 5) {
    rawStep = 0.25;
  } else if (price <= 20) {
    rawStep = 0.5;
  } else if (price <= 60) {
    rawStep = 1.0;
  } else if (price <= 150) {
    rawStep = demandStatus === 'rising' ? 2.0 : 1.0;
  } else {
    rawStep = demandStatus === 'rising' ? 5.0 : 2.0;
  }

  const maxPct = demandStatus === 'rising' ? 0.12 : 0.1;
  const maxAllowedDelta = price * maxPct;

  let chosenDelta = rawStep;
  if (chosenDelta > maxAllowedDelta) {
    if (price >= 2.5 && maxAllowedDelta >= 0.25) {
      chosenDelta = 0.25;
    } else if (maxAllowedDelta >= 0.1) {
      chosenDelta = Math.floor(maxAllowedDelta * 10) / 10;
    } else {
      chosenDelta = 0;
    }
  }

  const suggestedPrice = round2(price + chosenDelta);
  const deltaPrice = round2(suggestedPrice - price);
  const deltaPct = price > 0 ? round2((deltaPrice / price) * 100) : 0;

  return { suggestedPrice, deltaPrice, deltaPct };
}

export function computePlanScheduleStatus(
  config: SalesDirectorConfig,
  nowDate: Date = new Date(),
  isLearningReady: boolean = true
): PlanScheduleStatus {
  const year = nowDate.getFullYear();
  const monthIdx = nowDate.getMonth();
  const dayOfMonth = nowDate.getDate();
  const currentMonthKey = getMonthKey(year, monthIdx);

  if (!config.hasDeliveredFirstPlan) {
    const scheduledDay = getScheduledDayForMonth('first_plan', year, monthIdx);
    const calendarDue =
      config.firstPlanDeliveredMonthKey !== currentMonthKey && dayOfMonth >= scheduledDay;
    const isDueNow = isLearningReady && calendarDue;
    const nextYear = calendarDue
      ? year
      : dayOfMonth > scheduledDay
      ? monthIdx === 11
        ? year + 1
        : year
      : year;
    const nextMonthIdx = calendarDue
      ? monthIdx
      : dayOfMonth > scheduledDay
      ? (monthIdx + 1) % 12
      : monthIdx;
    const nextDay = getScheduledDayForMonth('first_plan', nextYear, nextMonthIdx);
    const nextDate = new Date(nextYear, nextMonthIdx, nextDay);
    const startOfToday = new Date(year, monthIdx, dayOfMonth);
    const daysUntil = calendarDue
      ? 0
      : Math.max(0, Math.round((nextDate.getTime() - startOfToday.getTime()) / 86_400_000));

    const latestUnreadArchived = config.archivedPlans.find(
      (p) => p.planType !== 'preview' && p.id !== config.lastAcknowledgedPlanId
    );

    return {
      nextPlanType: 'first_plan',
      nextScheduledDay: nextDay,
      nextScheduledMonthKey: getMonthKey(nextYear, nextMonthIdx),
      nextScheduledDateLabelAr: `${nextDay} ${ARABIC_MONTHS[nextMonthIdx]} ${nextYear}`,
      daysUntilNextPlan: daysUntil,
      isDueNow,
      hasUnreadNotification: isDueNow || Boolean(latestUnreadArchived),
      activeNotificationPlanId: latestUnreadArchived?.id ?? null
    };
  }

  // Subsequent monthly plans: day 30 of every month (safely clamped to last day of Feb).
  // Skip the exact same month where the first plan was delivered on day 24.
  const sameMonthAsFirstPlan = config.firstPlanDeliveredMonthKey === currentMonthKey;
  const scheduledDayThisMonth = getScheduledDayForMonth('monthly_plan', year, monthIdx);
  const alreadyDeliveredThisMonth = config.lastScheduledPlanMonthKey === currentMonthKey;

  const calendarDue =
    !sameMonthAsFirstPlan && !alreadyDeliveredThisMonth && dayOfMonth >= scheduledDayThisMonth;
  const isDueNow = isLearningReady && calendarDue;

  let nextYear = year;
  let nextMonthIdx = monthIdx;
  if (!calendarDue && (sameMonthAsFirstPlan || alreadyDeliveredThisMonth || dayOfMonth > scheduledDayThisMonth)) {
    nextMonthIdx = (monthIdx + 1) % 12;
    if (nextMonthIdx === 0) nextYear = year + 1;
  }

  const nextDay = getScheduledDayForMonth('monthly_plan', nextYear, nextMonthIdx);
  const nextDate = new Date(nextYear, nextMonthIdx, nextDay);
  const startOfToday = new Date(year, monthIdx, dayOfMonth);
  const daysUntil = calendarDue
    ? 0
    : Math.max(0, Math.round((nextDate.getTime() - startOfToday.getTime()) / 86_400_000));

  const latestUnreadArchived = config.archivedPlans.find(
    (p) => p.planType !== 'preview' && p.id !== config.lastAcknowledgedPlanId
  );

  return {
    nextPlanType: 'monthly_plan',
    nextScheduledDay: nextDay,
    nextScheduledMonthKey: getMonthKey(nextYear, nextMonthIdx),
    nextScheduledDateLabelAr: `${nextDay} ${ARABIC_MONTHS[nextMonthIdx]} ${nextYear}`,
    daysUntilNextPlan: daysUntil,
    isDueNow,
    hasUnreadNotification: isDueNow || Boolean(latestUnreadArchived),
    activeNotificationPlanId: latestUnreadArchived?.id ?? null
  };
}

function parseOrderDate(order: Order): Date | null {
  const o = order as Order & { createdAt?: string; updatedAt?: string };
  const raw = o.date || o.createdAt || o.updatedAt;
  if (!raw) return null;
  const ms = Date.parse(String(raw));
  if (!Number.isFinite(ms)) return null;
  return new Date(ms);
}

function buildPlanFromAnalysis(params: {
  monthKey: string;
  planType: 'first_plan' | 'monthly_plan' | 'preview';
  scheduledDay: number;
  nowDate: Date;
  monthlyProfitTarget: number;
  cumulativeAvgProfit: number;
  cumulativeSurplusOrDeficit: number;
  nextMonthNeededProfit: number;
  projectedMonthlyProfit: number;
  goalStatus: 'learning' | 'on_track' | 'below_target' | 'exceeding';
  productAnalyses: ProductDirectorAnalysis[];
}): SalesDirectorPlan {
  const monthlyGap = Math.max(0, round2(params.nextMonthNeededProfit - params.projectedMonthlyProfit));
  const suggestions: PriceSuggestionItem[] = [];

  // 1. Flag missing-cost items first (never fabricate profit on 0 cost)
  const missingCostItems = params.productAnalyses.filter((p) => p.demandStatus === 'missing_cost');
  for (const p of missingCostItems.slice(0, 12)) {
    suggestions.push({
      productId: p.productId,
      name: p.name,
      demandStatus: p.demandStatus,
      action: 'fix_cost_first',
      currentPrice: p.currentPrice,
      costPrice: 0,
      hasValidCost: false,
      suggestedPrice: p.currentPrice,
      deltaPrice: 0,
      deltaPct: 0,
      currentUnitProfit: 0,
      newUnitProfit: 0,
      expectedMonthlyQty: p.expectedMonthlyQty,
      estimatedExtraMonthlyProfit: 0,
      peakMonthLabel: p.peakMonthLabel,
      daysSinceLastSale: p.daysSinceLastSale,
      reasonAr: 'ثمن الشراء ناقص أو 0.00 — صلّحو قبل أي تعديل ثمن باش يبقى حساب الربح حقيقي.'
    });
  }

  // 2. Protect dormant / seasonal items (can sleep 3 months and return!)
  const dormantItems = params.productAnalyses.filter((p) => p.demandStatus === 'dormant_seasonal');
  for (const p of dormantItems.slice(0, 15)) {
    suggestions.push({
      productId: p.productId,
      name: p.name,
      demandStatus: p.demandStatus,
      action: 'protect_seasonal',
      currentPrice: p.currentPrice,
      costPrice: p.costPrice,
      hasValidCost: true,
      suggestedPrice: p.currentPrice,
      deltaPrice: 0,
      deltaPct: 0,
      currentUnitProfit: p.unitProfit,
      newUnitProfit: p.unitProfit,
      expectedMonthlyQty: p.expectedMonthlyQty,
      estimatedExtraMonthlyProfit: 0,
      peakMonthLabel: p.peakMonthLabel,
      daysSinceLastSale: p.daysSinceLastSale,
      reasonAr: p.peakMonthLabel
        ? `في راحة مؤقتة (${p.daysSinceLastSale ?? 0} يوم) — ممكن تكون موسمية (ذروتها: ${p.peakMonthLabel})، ما تنزلش ثمنها.`
        : `في راحة مؤقتة (${p.daysSinceLastSale ?? 0} يوم) — السلعة تقدر ترقد 3 أشهر وترجع مطلوبة، خليه ثابت.`
    });
  }

  // 3. Eligible active items with valid costPrice > 0
  const risingEligible = params.productAnalyses
    .filter((p) => p.demandStatus === 'rising' && p.hasValidCost && p.currentPrice > 0)
    .sort((a, b) => b.recent30Qty - a.recent30Qty || b.totalProfit - a.totalProfit);

  const steadyEligible = params.productAnalyses
    .filter((p) => p.demandStatus === 'steady' && p.hasValidCost && p.currentPrice > 0)
    .sort((a, b) => b.expectedMonthlyQty - a.expectedMonthlyQty || b.totalProfit - a.totalProfit);

  let accumulatedExtra = 0;

  // NEVER rush price-increase suggestions while still learning and gathering data!
  if (params.goalStatus !== 'learning') {
    // Always check rising-demand products first:
    // If demand is surging now, suggest a subtle upward nudge to capitalize & beat target!
    for (const p of risingEligible) {
      const nudge = computeSubtlePriceIncrease(p.currentPrice, 'rising');
      if (nudge.deltaPrice > 0) {
        const qtyForImpact = Math.max(1, p.expectedMonthlyQty);
        const extraProfit = round2(nudge.deltaPrice * qtyForImpact);
        accumulatedExtra = round2(accumulatedExtra + extraProfit);
        suggestions.push({
          productId: p.productId,
          name: p.name,
          demandStatus: 'rising',
          action: 'raise_high_demand',
          currentPrice: p.currentPrice,
          costPrice: p.costPrice,
          hasValidCost: true,
          suggestedPrice: nudge.suggestedPrice,
          deltaPrice: nudge.deltaPrice,
          deltaPct: nudge.deltaPct,
          currentUnitProfit: p.unitProfit,
          newUnitProfit: round2(nudge.suggestedPrice - p.costPrice),
          expectedMonthlyQty: qtyForImpact,
          estimatedExtraMonthlyProfit: extraProfit,
          peakMonthLabel: p.peakMonthLabel,
          daysSinceLastSale: p.daysSinceLastSale,
          reasonAr:
            params.goalStatus === 'below_target'
              ? `الطلب طالع دابا — زيادة خفيفة (+${nudge.deltaPrice.toFixed(2)}) ما كتبانش للزبون وكتعاون تسد فارق الهدف.`
              : `الطلب طالع دابا — فرصة لزيادة صغيرة (+${nudge.deltaPrice.toFixed(2)}) باش تفوت الهدف وتخلي احتياطي للأشهر الهادئة.`
        });
      }
    }

    // Steady products: raise subtly ONLY if we still have a gap to reach target
    for (const p of steadyEligible) {
      const needsMore =
        params.goalStatus === 'below_target' && accumulatedExtra < monthlyGap;
      if (needsMore) {
        const nudge = computeSubtlePriceIncrease(p.currentPrice, 'steady');
        if (nudge.deltaPrice > 0) {
          const qtyForImpact = Math.max(1, p.expectedMonthlyQty);
          const extraProfit = round2(nudge.deltaPrice * qtyForImpact);
          accumulatedExtra = round2(accumulatedExtra + extraProfit);
          suggestions.push({
            productId: p.productId,
            name: p.name,
            demandStatus: 'steady',
            action: 'raise_for_target',
            currentPrice: p.currentPrice,
            costPrice: p.costPrice,
            hasValidCost: true,
            suggestedPrice: nudge.suggestedPrice,
            deltaPrice: nudge.deltaPrice,
            deltaPct: nudge.deltaPct,
            currentUnitProfit: p.unitProfit,
            newUnitProfit: round2(nudge.suggestedPrice - p.costPrice),
            expectedMonthlyQty: qtyForImpact,
            estimatedExtraMonthlyProfit: extraProfit,
            peakMonthLabel: p.peakMonthLabel,
            daysSinceLastSale: p.daysSinceLastSale,
            reasonAr: `بهذا الربح الحالي ما غاديش يوصل للهدف — زيادة خفيفة (+${nudge.deltaPrice.toFixed(2)} / ${nudge.deltaPct.toFixed(1)}%) ما كتبانش مبالغ فيها للزبون.`
          });
          continue;
        }
      }

      suggestions.push({
        productId: p.productId,
        name: p.name,
        demandStatus: 'steady',
        action: 'keep_steady',
        currentPrice: p.currentPrice,
        costPrice: p.costPrice,
        hasValidCost: true,
        suggestedPrice: p.currentPrice,
        deltaPrice: 0,
        deltaPct: 0,
        currentUnitProfit: p.unitProfit,
        newUnitProfit: p.unitProfit,
        expectedMonthlyQty: p.expectedMonthlyQty,
        estimatedExtraMonthlyProfit: 0,
        peakMonthLabel: p.peakMonthLabel,
        daysSinceLastSale: p.daysSinceLastSale,
        reasonAr:
          params.goalStatus === 'below_target'
            ? 'الفارق تغطى من الزيادات المقترحة الأخرى — خلي هاد الثمن مستقر.'
            : 'بهذا الربح غادي توصل للهدف — ما كاين لاش تبدل هاد الثمن.'
      });
    }
  }

  const projectedAfter = round2(params.projectedMonthlyProfit + accumulatedExtra);

  let headlineAr = '';
  let summaryAr = '';
  const raisesCount = suggestions.filter(
    (s) => s.action === 'raise_for_target' || s.action === 'raise_high_demand'
  ).length;

  if (params.goalStatus === 'learning') {
    headlineAr = 'المايسترو ما زال كيتعلم — ما غاديش يعطي خطة دابا';
    summaryAr =
      'ما زال كنجمعو معطيات حقيقية ديال المبيعات والأيام والأشهر باش تكون الخطة مضبوطة وماشي مزروبة. حتى يكمل جمع المعطيات عاد غادي يعطيك أول خطة (إشعار يوم 24، ومن بعد كل شهر يوم 30).';
  } else if (params.goalStatus === 'below_target') {
    headlineAr = `خطة تعديل خفيفة لسد فارق ${monthlyGap.toFixed(0)} درهم`;
    summaryAr =
      raisesCount > 0
        ? `معدل الربح الشهري الحالي (${params.cumulativeAvgProfit.toFixed(0)}) تحت الهدف (${params.monthlyProfitTarget.toFixed(0)}). مقترح ${raisesCount} تعديلات زيادة صغيرة تزيد تقريباً +${accumulatedExtra.toFixed(0)} درهم/شهر.`
        : `كاين فارق ${monthlyGap.toFixed(0)} درهم على الهدف — تأكد من إصلاح أثمان الشراء الناقصة باش تخرج خطة زيادة دقيقة.`;
  } else {
    headlineAr =
      raisesCount > 0
        ? 'وصلت للهدف + فرصة لزيادة احتياطية على السلع المطلوبة'
        : 'ممتاز — بهاد الأثمنة غادي توصل للهدف ديالك';
    summaryAr =
      raisesCount > 0
        ? `معدل الربح الشهري (${params.cumulativeAvgProfit.toFixed(0)}) مزيان مع الهدف (${params.monthlyProfitTarget.toFixed(0)}). مقترح ${raisesCount} زيادات خفيفة غير فـ السلع اللي الطلب عليها طالع دابا (+${accumulatedExtra.toFixed(0)} درهم إضافية).`
        : `معدل الربح الشهري (${params.cumulativeAvgProfit.toFixed(0)}) محقق الهدف (${params.monthlyProfitTarget.toFixed(0)}) — ما كاين لاش تغلي على الزبناء دابا.`;
  }

  return {
    id: `${params.planType}-${params.monthKey}-${params.scheduledDay}`,
    monthKey: params.monthKey,
    planType: params.planType,
    scheduledDay: params.scheduledDay,
    generatedAt: params.nowDate.toISOString(),
    monthlyProfitTarget: round2(params.monthlyProfitTarget),
    cumulativeAvgProfit: round2(params.cumulativeAvgProfit),
    cumulativeDelta: round2(params.cumulativeSurplusOrDeficit),
    nextMonthNeededProfit: round2(params.nextMonthNeededProfit),
    projectedMonthlyProfit: round2(params.projectedMonthlyProfit),
    monthlyGapBeforePlan: monthlyGap,
    estimatedExtraProfitFromPlan: accumulatedExtra,
    projectedMonthlyProfitAfterPlan: projectedAfter,
    goalStatus: params.goalStatus,
    headlineAr,
    summaryAr,
    suggestions
  };
}

/**
 * Pure read-only analytics & pricing plan engine.
 * NEVER mutates products, prices, orders, or stock.
 */
export function computeSalesDirectorReport(params: {
  products: Product[];
  orders: Order[];
  config?: SalesDirectorConfig;
  now?: Date;
}): SalesDirectorReport {
  const nowDate = params.now ?? new Date();
  const nowMs = nowDate.getTime();
  const config = params.config ?? createDefaultSalesDirectorConfig();
  const monthlyProfitTarget = Math.max(100, Number(config.monthlyProfitTarget) || DEFAULT_MONTHLY_PROFIT_TARGET);

  const activeProducts = (params.products || []).filter((p) => p && !p.deleted);
  const productById = new Map<string, Product>();
  const productCostMap = new Map<string, number>();
  for (const p of activeProducts) {
    productById.set(p.id, p);
    const cp = Number(p.costPrice);
    if (Number.isFinite(cp) && cp > 0) {
      productCostMap.set(p.id, cp);
    }
  }

  // Accumulators
  const monthlyMap = new Map<
    string,
    {
      year: number;
      monthIndex: number;
      ordersCount: number;
      revenue: number;
      validCostRevenue: number;
      cost: number;
      profit: number;
      missingCostLines: number;
    }
  >();
  const dailyMap = new Map<string, { ordersCount: number; revenue: number; profit: number }>();
  const weekdayMap = new Map<
    number,
    { activeDates: Set<string>; ordersCount: number; revenue: number; profit: number }
  >();
  for (let d = 0; d < 7; d++) {
    weekdayMap.set(d, { activeDates: new Set(), ordersCount: 0, revenue: 0, profit: 0 });
  }

  const prodStats = new Map<
    string,
    {
      totalQty: number;
      recent30Qty: number;
      prev60Qty: number;
      totalProfit: number;
      lastSoldMs: number;
      monthQty: Map<string, number>;
    }
  >();

  let validCostLinesCount = 0;
  let missingCostLinesCount = 0;
  let totalOrdersAnalyzed = 0;
  let firstSaleMs = Infinity;
  let latestSaleMs = -Infinity;

  const validOrders = (params.orders || []).filter((o) => o && o.status !== 'refunded');

  for (const order of validOrders) {
    const oDate = parseOrderDate(order);
    if (!oDate) continue;
    const oMs = oDate.getTime();
    totalOrdersAnalyzed += 1;
    if (oMs < firstSaleMs) firstSaleMs = oMs;
    if (oMs > latestSaleMs) latestSaleMs = oMs;

    const year = oDate.getFullYear();
    const monthIndex = oDate.getMonth();
    const mKey = getMonthKey(year, monthIndex);
    const dKey = getDateKey(oDate);
    const dayAge = Math.max(0, (nowMs - oMs) / 86_400_000);

    let mBucket = monthlyMap.get(mKey);
    if (!mBucket) {
      mBucket = {
        year,
        monthIndex,
        ordersCount: 0,
        revenue: 0,
        validCostRevenue: 0,
        cost: 0,
        profit: 0,
        missingCostLines: 0
      };
      monthlyMap.set(mKey, mBucket);
    }

    let dBucket = dailyMap.get(dKey);
    if (!dBucket) {
      dBucket = { ordersCount: 0, revenue: 0, profit: 0 };
      dailyMap.set(dKey, dBucket);
    }

    const wBucket = weekdayMap.get(oDate.getDay())!;
    wBucket.activeDates.add(dKey);

    const orderRec = order as Order & { total?: number; totalAmount?: number };
    const rawGrandTotal = Math.max(
      0,
      Number(orderRec.grandTotal ?? orderRec.totalAmount ?? orderRec.total ?? 0) || 0
    );
    const refundedAmt =
      order.status === 'partially_refunded'
        ? Math.max(0, Number(order.refundedAmount) || 0)
        : 0;
    const netOrderRevenue = Math.max(0, rawGrandTotal - refundedAmt);

    mBucket.ordersCount += 1;
    mBucket.revenue += netOrderRevenue;
    dBucket.ordersCount += 1;
    dBucket.revenue += netOrderRevenue;
    wBucket.ordersCount += 1;
    wBucket.revenue += netOrderRevenue;

    const items = Array.isArray(order.items) ? order.items : [];
    const orderGrossBeforeRefund =
      items.reduce(
        (sum, it) => sum + Math.max(0, (Number(it.price) || 0) * Math.max(0, Number(it.quantity) || 0)),
        0
      ) || rawGrandTotal;
    const discountFactor =
      orderGrossBeforeRefund > 0 && rawGrandTotal > 0
        ? Math.min(1, rawGrandTotal / orderGrossBeforeRefund)
        : 1;

    for (const item of items) {
      const origQty = Math.max(0, Number(item.quantity ?? 1) || 0);
      const retQty = Math.min(origQty, Math.max(0, Number(item.returnedQty) || 0));
      const soldQty = Math.max(0, origQty - retQty);
      if (soldQty <= 0) continue;

      const unitPrice = Math.max(0, Number(item.price) || 0);
      const lineRevenue = round2(unitPrice * soldQty * discountFactor);

      // STRICT real cost lookup — NEVER treat missing/0 costPrice as 100% profit
      const itemCostRaw = Number(item.costPrice);
      const catalogCostRaw = item.productId ? productCostMap.get(item.productId) : undefined;
      const validUnitCost =
        Number.isFinite(itemCostRaw) && itemCostRaw > 0
          ? itemCostRaw
          : catalogCostRaw !== undefined && catalogCostRaw > 0
          ? catalogCostRaw
          : null;

      let ps = item.productId ? prodStats.get(item.productId) : undefined;
      if (item.productId && !ps) {
        ps = {
          totalQty: 0,
          recent30Qty: 0,
          prev60Qty: 0,
          totalProfit: 0,
          lastSoldMs: 0,
          monthQty: new Map()
        };
        prodStats.set(item.productId, ps);
      }
      if (ps) {
        ps.totalQty += soldQty;
        if (dayAge <= 30) ps.recent30Qty += soldQty;
        else if (dayAge <= 90) ps.prev60Qty += soldQty;
        if (oMs > ps.lastSoldMs) ps.lastSoldMs = oMs;
        ps.monthQty.set(mKey, (ps.monthQty.get(mKey) || 0) + soldQty);
      }

      if (validUnitCost === null) {
        missingCostLinesCount += 1;
        mBucket.missingCostLines += 1;
        continue;
      }

      validCostLinesCount += 1;
      const lineCost = validUnitCost * soldQty;
      const lineProfit = lineRevenue - lineCost;

      mBucket.validCostRevenue += lineRevenue;
      mBucket.cost += lineCost;
      mBucket.profit += lineProfit;
      dBucket.profit += lineProfit;
      wBucket.profit += lineProfit;

      if (ps) {
        ps.totalProfit += lineProfit;
      }
    }
  }

  // Monthly summaries sorted ascending
  const sortedMonthKeys = Array.from(monthlyMap.keys()).sort();
  const monthlySummaries: MonthlyProfitSummary[] = [];
  for (let i = 0; i < sortedMonthKeys.length; i++) {
    const k = sortedMonthKeys[i];
    const mb = monthlyMap.get(k)!;
    const prevProfit = i > 0 ? monthlySummaries[i - 1].profit : null;
    const momProfitGrowthPct =
      prevProfit !== null && Math.abs(prevProfit) > 1
        ? round2(((mb.profit - prevProfit) / Math.abs(prevProfit)) * 100)
        : null;
    monthlySummaries.push({
      monthKey: k,
      labelAr: formatMonthLabelAr(mb.year, mb.monthIndex),
      year: mb.year,
      monthIndex: mb.monthIndex,
      ordersCount: mb.ordersCount,
      revenue: round2(mb.revenue),
      validCostRevenue: round2(mb.validCostRevenue),
      cost: round2(mb.cost),
      profit: round2(mb.profit),
      marginPct:
        mb.validCostRevenue > 0 ? round2((mb.profit / mb.validCostRevenue) * 100) : 0,
      missingCostLines: mb.missingCostLines,
      target: monthlyProfitTarget,
      deltaFromTarget: round2(mb.profit - monthlyProfitTarget),
      momProfitGrowthPct
    });
  }

  // Cumulative multi-month goal math (e.g. Month 1: 4500, Month 2: 7000 -> Avg: 5750)
  const monthsTracked = monthlySummaries.length;
  const totalProfitAllMonths = round2(monthlySummaries.reduce((s, m) => s + m.profit, 0));
  const cumulativeAvgProfit = monthsTracked > 0 ? round2(totalProfitAllMonths / monthsTracked) : 0;
  const targetCumulativeTotal = round2(monthlyProfitTarget * monthsTracked);
  const cumulativeSurplusOrDeficit = round2(totalProfitAllMonths - targetCumulativeTotal);
  const nextMonthNeededProfit =
    monthsTracked > 0
      ? round2(Math.max(0, monthlyProfitTarget - cumulativeSurplusOrDeficit))
      : monthlyProfitTarget;

  // Projected current monthly profit: blend recent cumulative avg & latest 30 days
  const last30Profit = Array.from(dailyMap.entries()).reduce((sum, [dk, dv]) => {
    const ms = Date.parse(`${dk}T00:00:00`);
    if (Number.isFinite(ms) && (nowMs - ms) / 86_400_000 <= 30) {
      return sum + dv.profit;
    }
    return sum;
  }, 0);
  const projectedCurrentMonthlyProfit =
    monthsTracked > 0
      ? round2(cumulativeAvgProfit * 0.65 + last30Profit * 0.35)
      : round2(last30Profit);

  const distinctSalesDays = dailyMap.size;
  const progressPct = Math.min(
    100,
    Math.round((distinctSalesDays / Math.max(1, config.minLearningDays)) * 100)
  );
  // Strict readiness gate: requires full minLearningDays distinct sales days AND real cost data.
  // Never rush a plan just because 2 orders happened in 2 different months.
  const isReady = distinctSalesDays >= config.minLearningDays && validCostLinesCount > 0;

  let goalStatus: 'learning' | 'on_track' | 'below_target' | 'exceeding';
  if (!isReady || totalOrdersAnalyzed === 0) {
    goalStatus = 'learning';
  } else if (cumulativeAvgProfit >= monthlyProfitTarget * 1.05) {
    goalStatus = 'exceeding';
  } else if (cumulativeAvgProfit >= monthlyProfitTarget * 0.97) {
    goalStatus = 'on_track';
  } else {
    goalStatus = 'below_target';
  }

  const monthlyGap = Math.max(0, round2(nextMonthNeededProfit - projectedCurrentMonthlyProfit));
  const attainmentPct =
    monthlyProfitTarget > 0
      ? Math.min(200, Math.round((cumulativeAvgProfit / monthlyProfitTarget) * 100))
      : 0;

  // Daily trend (last 14 days)
  const dailyTrend14: DailyTrendPoint[] = [];
  for (let i = 13; i >= 0; i--) {
    const dt = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate() - i);
    const dk = getDateKey(dt);
    const entry = dailyMap.get(dk);
    dailyTrend14.push({
      dateKey: dk,
      labelAr: `${dt.getDate()}/${dt.getMonth() + 1}`,
      ordersCount: entry?.ordersCount || 0,
      revenue: round2(entry?.revenue || 0),
      profit: round2(entry?.profit || 0)
    });
  }

  // Day-of-week insights
  const dayOfWeekInsights: DayOfWeekInsight[] = [];
  for (let d = 0; d < 7; d++) {
    const wb = weekdayMap.get(d)!;
    const count = wb.activeDates.size;
    dayOfWeekInsights.push({
      dayIndex: d,
      labelAr: ARABIC_WEEKDAYS[d],
      activeDaysCount: count,
      totalRevenue: round2(wb.revenue),
      totalProfit: round2(wb.profit),
      avgRevenue: count > 0 ? round2(wb.revenue / count) : 0,
      avgProfit: count > 0 ? round2(wb.profit / count) : 0,
      ordersCount: wb.ordersCount
    });
  }
  const activeWeekdays = dayOfWeekInsights.filter((w) => w.activeDaysCount > 0);
  const strongestDayAr =
    activeWeekdays.length > 0
      ? [...activeWeekdays].sort((a, b) => b.avgProfit - a.avgProfit || b.avgRevenue - a.avgRevenue)[0]
          .labelAr
      : null;
  const weakestDayAr =
    activeWeekdays.length > 1
      ? [...activeWeekdays].sort((a, b) => a.avgProfit - b.avgProfit || a.avgRevenue - b.avgRevenue)[0]
          .labelAr
      : null;

  // Year-over-Year comparison
  const curYear = nowDate.getFullYear();
  const prevYear = curYear - 1;
  const curYearMonths = monthlySummaries.filter((m) => m.year === curYear);
  const prevYearMonths = monthlySummaries.filter((m) => m.year === prevYear);
  const currentYearRevenue = round2(curYearMonths.reduce((s, m) => s + m.revenue, 0));
  const currentYearProfit = round2(curYearMonths.reduce((s, m) => s + m.profit, 0));
  const previousYearRevenue = round2(prevYearMonths.reduce((s, m) => s + m.revenue, 0));
  const previousYearProfit = round2(prevYearMonths.reduce((s, m) => s + m.profit, 0));
  const yoyProfitGrowthPct =
    prevYearMonths.length > 0 && Math.abs(previousYearProfit) > 1
      ? round2(((currentYearProfit - previousYearProfit) / Math.abs(previousYearProfit)) * 100)
      : null;

  const yearComparison: YearComparisonSummary = {
    currentYear: curYear,
    previousYear: prevYearMonths.length > 0 ? prevYear : null,
    currentYearRevenue,
    currentYearProfit,
    currentYearMonths: curYearMonths.length,
    previousYearRevenue,
    previousYearProfit,
    previousYearMonths: prevYearMonths.length,
    yoyProfitGrowthPct,
    annualizedProjectedProfit: round2(cumulativeAvgProfit * 12),
    annualTarget: round2(monthlyProfitTarget * 12)
  };

  // Product-level seasonal & demand analysis
  const productAnalyses: ProductDirectorAnalysis[] = [];
  for (const p of activeProducts) {
    const currentPrice = Math.max(0, Number(p.price) || 0);
    const cpRaw = Number(p.costPrice);
    const hasValidCost = Number.isFinite(cpRaw) && cpRaw > 0;
    const costPrice = hasValidCost ? round2(cpRaw) : 0;
    const unitProfit = hasValidCost ? round2(currentPrice - costPrice) : 0;
    const marginPct =
      hasValidCost && currentPrice > 0 ? round2((unitProfit / currentPrice) * 100) : 0;

    const ps = prodStats.get(p.id);
    const totalQtySold = ps?.totalQty || 0;
    const recent30Qty = ps?.recent30Qty || 0;
    const prev60Qty = ps?.prev60Qty || 0;
    const activeMonthsCount = ps?.monthQty.size || 0;
    const lastSoldAt = ps && ps.lastSoldMs > 0 ? new Date(ps.lastSoldMs).toISOString() : null;
    const daysSinceLastSale =
      ps && ps.lastSoldMs > 0 ? Math.max(0, Math.floor((nowMs - ps.lastSoldMs) / 86_400_000)) : null;

    let peakMonthLabel: string | null = null;
    if (ps && ps.monthQty.size > 0) {
      let bestK = '';
      let bestQ = -1;
      for (const [mk, mq] of ps.monthQty.entries()) {
        if (mq > bestQ) {
          bestQ = mq;
          bestK = mk;
        }
      }
      if (bestK) {
        const [yy, mm] = bestK.split('-').map(Number);
        if (Number.isFinite(yy) && Number.isFinite(mm)) {
          peakMonthLabel = formatMonthLabelAr(yy, mm - 1);
        }
      }
    }

    const prevAvgMonthly = prev60Qty / 2;
    const expectedMonthlyQty =
      activeMonthsCount > 0
        ? Math.max(1, Math.round(totalQtySold / Math.max(1, activeMonthsCount)))
        : recent30Qty;

    let demandStatus: ProductDemandStatus;
    let demandReasonAr: string;

    if (!hasValidCost) {
      demandStatus = 'missing_cost';
      demandReasonAr = 'ثمن الشراء ناقص أو 0.00 — مستثناة من حساب الربح حتى تتصلح.';
    } else if (totalQtySold === 0) {
      demandStatus = 'learning';
      demandReasonAr = 'ما زال ما عندهاش مبيعات كافية للتصنيف.';
    } else if (
      daysSinceLastSale !== null &&
      daysSinceLastSale >= 30 &&
      recent30Qty === 0
    ) {
      demandStatus = 'dormant_seasonal';
      demandReasonAr = peakMonthLabel
        ? `في راحة منذ ${daysSinceLastSale} يوم (ذروة سابقة: ${peakMonthLabel}) — ممكن تكون موسمية وترجع بعد 3 أشهر.`
        : `في راحة منذ ${daysSinceLastSale} يوم — السلعة تقدر ترقد 3 أشهر وترجع مطلوبة.`;
    } else if (
      recent30Qty >= 2 &&
      ((prevAvgMonthly > 0 && recent30Qty >= prevAvgMonthly * 1.25) ||
        (prev60Qty === 0 && recent30Qty >= 4))
    ) {
      demandStatus = 'rising';
      demandReasonAr =
        prevAvgMonthly > 0
          ? `الطلب طالع دابا (${recent30Qty} فآخر 30 يوم مقابل معدل ${prevAvgMonthly.toFixed(1)}).`
          : `طلب جديد وقوي دابا (${recent30Qty} فآخر 30 يوم).`;
    } else {
      demandStatus = 'steady';
      demandReasonAr = `مبيعات مستقرة (حوالي ${expectedMonthlyQty} في الشهر).`;
    }

    productAnalyses.push({
      productId: p.id,
      name: p.name,
      categoryId: p.categoryId,
      currentPrice: round2(currentPrice),
      costPrice,
      hasValidCost,
      stock: Number(p.stock) || 0,
      totalQtySold,
      recent30Qty,
      prev60Qty,
      expectedMonthlyQty,
      activeMonthsCount,
      peakMonthLabel,
      lastSoldAt,
      daysSinceLastSale,
      unitProfit,
      marginPct,
      totalProfit: round2(ps?.totalProfit || 0),
      demandStatus,
      demandReasonAr
    });
  }

  const risingProducts = productAnalyses.filter((p) => p.demandStatus === 'rising');
  const dormantSeasonalProducts = productAnalyses.filter(
    (p) => p.demandStatus === 'dormant_seasonal'
  );
  const missingCostProducts = productAnalyses.filter((p) => p.demandStatus === 'missing_cost');

  const schedule = computePlanScheduleStatus(config, nowDate, isReady);
  const livePlan = buildPlanFromAnalysis({
    monthKey: getMonthKey(nowDate.getFullYear(), nowDate.getMonth()),
    planType: schedule.isDueNow ? schedule.nextPlanType : 'preview',
    scheduledDay: schedule.isDueNow
      ? getScheduledDayForMonth(schedule.nextPlanType, nowDate.getFullYear(), nowDate.getMonth())
      : schedule.nextScheduledDay,
    nowDate,
    monthlyProfitTarget,
    cumulativeAvgProfit,
    cumulativeSurplusOrDeficit,
    nextMonthNeededProfit,
    projectedMonthlyProfit: projectedCurrentMonthlyProfit,
    goalStatus,
    productAnalyses
  });

  return {
    generatedAt: nowDate.toISOString(),
    config: { ...config, monthlyProfitTarget },
    learning: {
      distinctSalesDays,
      monthsTracked,
      totalOrdersAnalyzed,
      validCostLinesCount,
      missingCostLinesCount,
      missingCostProductsCount: missingCostProducts.length,
      progressPct,
      isReady,
      firstSaleDateKey: Number.isFinite(firstSaleMs) ? getDateKey(new Date(firstSaleMs)) : null,
      latestSaleDateKey: Number.isFinite(latestSaleMs) ? getDateKey(new Date(latestSaleMs)) : null,
      statusLabelAr: isReady
        ? 'المعطيات جاهزة للتحليل واقتراح الخطة'
        : `في مرحلة التعلم (${distinctSalesDays}/${config.minLearningDays} يوم)`
    },
    goalTracking: {
      monthlyProfitTarget,
      monthsTracked,
      totalProfitAllMonths,
      cumulativeAvgProfit,
      targetCumulativeTotal,
      cumulativeSurplusOrDeficit,
      nextMonthNeededProfit,
      projectedCurrentMonthlyProfit,
      monthlyGap,
      attainmentPct,
      goalStatus
    },
    monthlySummaries,
    dailyTrend14,
    dayOfWeekInsights,
    strongestDayAr,
    weakestDayAr,
    yearComparison,
    productAnalyses,
    risingProducts,
    dormantSeasonalProducts,
    missingCostProducts,
    schedule,
    livePlan
  };
}

/**
 * Checks whether a scheduled plan (day 24 for first plan, day 30 for subsequent months)
 * is due now and archives/persists it as a notification WITHOUT mutating any product prices.
 */
export function deliverScheduledSalesDirectorPlanIfDue(params: {
  products: Product[];
  orders: Order[];
  config: SalesDirectorConfig;
  now?: Date;
}): { updatedConfig: SalesDirectorConfig; deliveredPlan: SalesDirectorPlan | null } {
  const nowDate = params.now ?? new Date();
  const report = computeSalesDirectorReport({
    products: params.products,
    orders: params.orders,
    config: params.config,
    now: nowDate
  });

  if (!report.schedule.isDueNow || !report.learning.isReady) {
    return { updatedConfig: params.config, deliveredPlan: null };
  }

  const currentMonthKey = getMonthKey(nowDate.getFullYear(), nowDate.getMonth());
  const planType = report.schedule.nextPlanType;
  const officialPlan: SalesDirectorPlan = {
    ...report.livePlan,
    planType,
    monthKey: currentMonthKey,
    scheduledDay: getScheduledDayForMonth(planType, nowDate.getFullYear(), nowDate.getMonth())
  };

  const existingWithoutDup = params.config.archivedPlans.filter((p) => p.id !== officialPlan.id);
  const nextConfig = saveSalesDirectorConfig({
    ...params.config,
    hasDeliveredFirstPlan: true,
    firstPlanDeliveredMonthKey:
      planType === 'first_plan'
        ? currentMonthKey
        : params.config.firstPlanDeliveredMonthKey,
    lastScheduledPlanMonthKey:
      planType === 'monthly_plan'
        ? currentMonthKey
        : params.config.lastScheduledPlanMonthKey,
    archivedPlans: [officialPlan, ...existingWithoutDup].slice(0, MAX_ARCHIVED_PLANS)
  });

  return { updatedConfig: nextConfig, deliveredPlan: officialPlan };
}

export function formatSalesDirectorPlanCopyText(
  plan: SalesDirectorPlan,
  currencySymbol: string = 'درهم'
): string {
  const lines: string[] = [
    `📊 خطة المايسترو — مدير المبيعات والربح (${plan.monthKey})`,
    `${plan.headlineAr}`,
    `• الهدف الشهري (معدل): ${plan.monthlyProfitTarget.toFixed(0)} ${currencySymbol}`,
    `• المعدل الشهري الفعلي: ${plan.cumulativeAvgProfit.toFixed(0)} ${currencySymbol}`,
    `• الفارق / الفائض التراكمي: ${plan.cumulativeDelta >= 0 ? '+' : ''}${plan.cumulativeDelta.toFixed(0)} ${currencySymbol}`,
    `• المطلوب الشهر الجاي: ${plan.nextMonthNeededProfit.toFixed(0)} ${currencySymbol}`,
    `• الربح الإضافي المتوقع من الخطة: +${plan.estimatedExtraProfitFromPlan.toFixed(0)} ${currencySymbol}`,
    ''
  ];

  const raises = plan.suggestions.filter(
    (s) => s.action === 'raise_for_target' || s.action === 'raise_high_demand'
  );
  if (raises.length > 0) {
    lines.push('التعديلات المقترحة (التنفيذ عند صاحب المحال فقط):');
    for (const s of raises) {
      const tag = s.action === 'raise_high_demand' ? '[طلب طالع]' : '[سد الهدف]';
      lines.push(
        `- ${s.name} ${tag}: ${s.currentPrice.toFixed(2)} ← ${s.suggestedPrice.toFixed(2)} ${currencySymbol} (+${s.deltaPrice.toFixed(2)} | ربح إضافي ≈ +${s.estimatedExtraMonthlyProfit.toFixed(0)})`
      );
    }
  } else {
    lines.push('لا توجد زيادات مطلوبة حالياً — الأثمنة الحالية مناسبة.');
  }

  const seasonal = plan.suggestions.filter((s) => s.action === 'protect_seasonal');
  if (seasonal.length > 0) {
    lines.push('', `سلع في راحة / موسمية (${seasonal.length}) — ما تنزلش ثمنها:`);
    for (const s of seasonal.slice(0, 8)) {
      lines.push(`- ${s.name}: ${s.reasonAr}`);
    }
  }

  const missing = plan.suggestions.filter((s) => s.action === 'fix_cost_first');
  if (missing.length > 0) {
    lines.push('', `سلع ناقصها ثمن الشراء (${missing.length}) — خاصها إصلاح قبل التسعير.`);
  }

  return lines.join('\n');
}

export function isSalesDirectorQuestion(question: string): boolean {
  const q = String(question || '')
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .trim();
  const keywords = [
    'مايسترو',
    'مدير المبيعات',
    'مدير الربح',
    'خطة الاسعار',
    'خطه الاسعار',
    'خطة الربح',
    'خطه الربح',
    'هدف الربح',
    'معدل الربح',
    'المعدل الشهري',
    'يوم 24',
    'يوم 30',
    'تعديل الزيادة',
    'تعديل الزياده',
    'نزيد الثمن',
    'زياده خفيفه',
    'زيادة خفيفة',
    'السلع الراقدة',
    'السلعه الراكده',
    'السلع الموسمية',
    'الطلب طالع'
  ];
  return keywords.some((k) => q.includes(k));
}

export function buildSalesDirectorChatReply(
  report: SalesDirectorReport,
  currencySymbol: string = 'درهم'
): string {
  const g = report.goalTracking;
  const plan = report.livePlan;
  const raises = plan.suggestions.filter(
    (s) => s.action === 'raise_for_target' || s.action === 'raise_high_demand'
  );

  const lines: string[] = [
    `📊 **المايسترو — مدير المبيعات والربح** (اقتراح فقط، ما كنبدل حتى ثمن تلقائياً):`,
    `• الهدف (معدل شهري): ${g.monthlyProfitTarget.toFixed(0)} ${currencySymbol}`,
    `• المعدل الفعلي (${g.monthsTracked} شهر): ${g.cumulativeAvgProfit.toFixed(0)} ${currencySymbol} (${g.cumulativeSurplusOrDeficit >= 0 ? 'فائض +' : 'عجز '}${g.cumulativeSurplusOrDeficit.toFixed(0)})`,
    `• المطلوب الشهر الجاي باش يتعادل المعدل: ${g.nextMonthNeededProfit.toFixed(0)} ${currencySymbol}`,
    `• الموعد الرسمي القادم للخطة: **${report.schedule.nextScheduledDateLabelAr}** (${report.schedule.nextPlanType === 'first_plan' ? 'أول خطة — يوم 24' : 'خطة شهرية — يوم 30'}، باقي ${report.schedule.daysUntilNextPlan} يوم).`
  ];

  if (!report.learning.isReady) {
    const remainingDays = Math.max(
      0,
      report.config.minLearningDays - report.learning.distinctSalesDays
    );
    lines.push(
      '',
      `• حالة المايسترو: ما زال كيتعلم ويجمع المعطيات (${report.learning.distinctSalesDays}/${report.config.minLearningDays} يوم مبيعات).`,
      remainingDays > 0
        ? `• باقي ${remainingDays} يوم مبيعات حقيقية قبل ما يخرج أي اقتراح زيادة أو خطة أثمنة (ما كيزربش).`
        : '• خاص مبيعات بثمن شراء حقيقي (ماشي 0.00) قبل ما يعطي خطة أثمنة مضبوطة.'
    );
    if (report.missingCostProducts.length > 0) {
      lines.push(
        `• تنبيه مهم دابا: ${report.missingCostProducts.length} سلعة ثمن شرائها ناقص/0.00 — صلّحهم باش يتعلم على أرباح صحيحة.`
      );
    }
    return lines.join('\n');
  }

  if (raises.length > 0) {
    lines.push('', `**أهم التعديلات الصغيرة المقترحة (+${plan.estimatedExtraProfitFromPlan.toFixed(0)} ${currencySymbol}/شهر متوقعة):**`);
    for (const s of raises.slice(0, 5)) {
      const badge = s.action === 'raise_high_demand' ? '🔥 طلب طالع' : '🎯 لسد الفارق';
      lines.push(
        `- ${s.name} (${badge}): ${s.currentPrice.toFixed(2)} ← ${s.suggestedPrice.toFixed(2)} ${currencySymbol} (+${s.deltaPrice.toFixed(2)})`
      );
    }
  } else {
    lines.push('', `• الأثمنة الحالية مزيانة مع الهدف دابا — ما كاين حتى زيادة مقترحة حالياً.`);
  }

  if (report.dormantSeasonalProducts.length > 0) {
    lines.push(
      `• كاينة ${report.dormantSeasonalProducts.length} سلعة فـ راحة مؤقتة/موسمية — خليتها محمية حيت ممكن ترجع مطلوبة بعد 3 أشهر.`
    );
  }
  if (report.missingCostProducts.length > 0) {
    lines.push(
      `• تنبيه: ${report.missingCostProducts.length} سلعة ثمن شرائها ناقص/0.00، مستثناة من حساب الربح حتى تصلحو.`
    );
  }

  return lines.join('\n');
}
