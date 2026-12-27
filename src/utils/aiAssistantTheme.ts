import type { Customer, Order, Product } from '../types';
import type { StoreIntelligenceReport } from './storeIntelligenceEngine';

export type AiAssistantThemeId =
  | 'emerald_night'
  | 'pro_dark'
  | 'pure_light'
  | 'bento_orange';

export type AiAssistantFontScale = 'sm' | 'md' | 'lg';

export interface AiAssistantThemePrefs {
  themeId: AiAssistantThemeId;
  autoDayNight: boolean;
  fontScale: AiAssistantFontScale;
  monthlyTargetOverride?: number;
}

export interface AiAssistantThemeDefinition {
  id: AiAssistantThemeId;
  nameAr: string;
  subtitleAr: string;
  isDark: boolean;
  tokens: {
    canvasBg: string;
    headerBg: string;
    cardBg: string;
    cardSubtleBg: string;
    cardBorder: string;
    cardStrongBorder: string;
    textPrimary: string;
    textSecondary: string;
    textMuted: string;
    accent: string;
    accentBright: string;
    accentSoftBg: string;
    accentTextOnFill: string;
    secondaryAccent: string;
    chartRevenueStroke: string;
    chartProfitStroke: string;
    chartFillTop: string;
    chartFillBottom: string;
    chartGrid: string;
    barInactive: string;
    barActive: string;
    heatmapLevels: [string, string, string, string, string, string];
    ringTrack: string;
    ringFill: string;
    positive: string;
    positiveSoft: string;
    warning: string;
    warningSoft: string;
    danger: string;
    dangerSoft: string;
    inputBg: string;
    tabActiveBg: string;
    tabActiveText: string;
    tabIdleBg: string;
    tabIdleText: string;
    badgeGlow: string;
  };
}

export const AI_ASSISTANT_THEME_STORAGE_KEY = 'kadi_ai_assistant_theme_v1';
export const AI_ASSISTANT_THEME_EVENT = 'kadi:ai-assistant-theme-changed';
export const OPEN_AI_THEME_SETTINGS_EVENT = 'kadi:open-ai-theme-settings';

export const DEFAULT_AI_THEME_PREFS: AiAssistantThemePrefs = {
  themeId: 'pro_dark',
  autoDayNight: false,
  fontScale: 'md'
};

export const AI_ASSISTANT_THEMES: Record<AiAssistantThemeId, AiAssistantThemeDefinition> = {
  emerald_night: {
    id: 'emerald_night',
    nameAr: 'الأخضر الليلي',
    subtitleAr: 'أخضر نيون على خلفية داكنة',
    isDark: true,
    tokens: {
      canvasBg: '#03120d',
      headerBg: '#051a13',
      cardBg: '#072219',
      cardSubtleBg: '#0b2d21',
      cardBorder: 'rgba(16, 185, 129, 0.24)',
      cardStrongBorder: 'rgba(52, 211, 153, 0.45)',
      textPrimary: '#ecfdf5',
      textSecondary: '#a7f3d0',
      textMuted: '#6ee7b7',
      accent: '#10b981',
      accentBright: '#34d399',
      accentSoftBg: 'rgba(16, 185, 129, 0.14)',
      accentTextOnFill: '#022c22',
      secondaryAccent: '#2dd4bf',
      chartRevenueStroke: '#10b981',
      chartProfitStroke: '#34d399',
      chartFillTop: 'rgba(52, 211, 153, 0.36)',
      chartFillBottom: 'rgba(16, 185, 129, 0.02)',
      chartGrid: 'rgba(52, 211, 153, 0.14)',
      barInactive: '#0f3d2d',
      barActive: '#34d399',
      heatmapLevels: ['#09261c', '#0e412f', '#0f6145', '#10895e', '#10b981', '#34d399'],
      ringTrack: 'rgba(52, 211, 153, 0.16)',
      ringFill: '#34d399',
      positive: '#34d399',
      positiveSoft: 'rgba(16, 185, 129, 0.16)',
      warning: '#fbbf24',
      warningSoft: 'rgba(251, 191, 36, 0.15)',
      danger: '#fb7185',
      dangerSoft: 'rgba(244, 63, 94, 0.16)',
      inputBg: '#061c14',
      tabActiveBg: '#10b981',
      tabActiveText: '#022c22',
      tabIdleBg: '#0c2b20',
      tabIdleText: '#a7f3d0',
      badgeGlow: 'rgba(52, 211, 153, 0.25)'
    }
  },
  pro_dark: {
    id: 'pro_dark',
    nameAr: 'الاحترافي الداكن',
    subtitleAr: 'أزرق غامق وأخضر متوازن',
    isDark: true,
    tokens: {
      canvasBg: '#070f1b',
      headerBg: '#0b1626',
      cardBg: '#0f1d32',
      cardSubtleBg: '#162742',
      cardBorder: 'rgba(148, 163, 184, 0.18)',
      cardStrongBorder: 'rgba(16, 185, 129, 0.42)',
      textPrimary: '#f1f5f9',
      textSecondary: '#cbd5e1',
      textMuted: '#94a3b8',
      accent: '#10b981',
      accentBright: '#34d399',
      accentSoftBg: 'rgba(16, 185, 129, 0.15)',
      accentTextOnFill: '#ffffff',
      secondaryAccent: '#38bdf8',
      chartRevenueStroke: '#38bdf8',
      chartProfitStroke: '#10b981',
      chartFillTop: 'rgba(16, 185, 129, 0.34)',
      chartFillBottom: 'rgba(56, 189, 248, 0.02)',
      chartGrid: 'rgba(148, 163, 184, 0.14)',
      barInactive: '#1b2d4a',
      barActive: '#10b981',
      heatmapLevels: ['#132238', '#153b4f', '#115d66', '#0d8572', '#10b981', '#34d399'],
      ringTrack: 'rgba(56, 189, 248, 0.18)',
      ringFill: '#10b981',
      positive: '#34d399',
      positiveSoft: 'rgba(16, 185, 129, 0.15)',
      warning: '#fbbf24',
      warningSoft: 'rgba(245, 158, 11, 0.15)',
      danger: '#fb7185',
      dangerSoft: 'rgba(244, 63, 94, 0.16)',
      inputBg: '#0b1626',
      tabActiveBg: '#10b981',
      tabActiveText: '#ffffff',
      tabIdleBg: '#162742',
      tabIdleText: '#cbd5e1',
      badgeGlow: 'rgba(16, 185, 129, 0.25)'
    }
  },
  pure_light: {
    id: 'pure_light',
    nameAr: 'الفاتح النقي',
    subtitleAr: 'أبيض نظيف وأخضر هادئ',
    isDark: false,
    tokens: {
      canvasBg: '#f4f7f9',
      headerBg: '#ffffff',
      cardBg: '#ffffff',
      cardSubtleBg: '#f1f5f9',
      cardBorder: 'rgba(15, 23, 42, 0.10)',
      cardStrongBorder: 'rgba(5, 150, 105, 0.35)',
      textPrimary: '#0f172a',
      textSecondary: '#334155',
      textMuted: '#64748b',
      accent: '#059669',
      accentBright: '#10b981',
      accentSoftBg: 'rgba(5, 150, 105, 0.10)',
      accentTextOnFill: '#ffffff',
      secondaryAccent: '#0284c7',
      chartRevenueStroke: '#0284c7',
      chartProfitStroke: '#059669',
      chartFillTop: 'rgba(5, 150, 105, 0.24)',
      chartFillBottom: 'rgba(5, 150, 105, 0.01)',
      chartGrid: 'rgba(15, 23, 42, 0.08)',
      barInactive: '#e2e8f0',
      barActive: '#059669',
      heatmapLevels: ['#e2e8f0', '#bbf7d0', '#86efac', '#4ade80', '#10b981', '#047857'],
      ringTrack: '#e2e8f0',
      ringFill: '#059669',
      positive: '#059669',
      positiveSoft: 'rgba(5, 150, 105, 0.10)',
      warning: '#d97706',
      warningSoft: 'rgba(217, 119, 6, 0.11)',
      danger: '#e11d48',
      dangerSoft: 'rgba(225, 29, 72, 0.10)',
      inputBg: '#f8fafc',
      tabActiveBg: '#059669',
      tabActiveText: '#ffffff',
      tabIdleBg: '#e2e8f0',
      tabIdleText: '#334155',
      badgeGlow: 'rgba(5, 150, 105, 0.16)'
    }
  },
  bento_orange: {
    id: 'bento_orange',
    nameAr: 'البرتقالي بينتو',
    subtitleAr: 'أسود مع لمسة برتقالية قوية',
    isDark: true,
    tokens: {
      canvasBg: '#09090b',
      headerBg: '#101014',
      cardBg: '#141419',
      cardSubtleBg: '#1d1d24',
      cardBorder: 'rgba(249, 115, 22, 0.20)',
      cardStrongBorder: 'rgba(251, 146, 60, 0.45)',
      textPrimary: '#fafafa',
      textSecondary: '#d4d4d8',
      textMuted: '#a1a1aa',
      accent: '#f97316',
      accentBright: '#fb923c',
      accentSoftBg: 'rgba(249, 115, 22, 0.15)',
      accentTextOnFill: '#ffffff',
      secondaryAccent: '#fbbf24',
      chartRevenueStroke: '#fbbf24',
      chartProfitStroke: '#f97316',
      chartFillTop: 'rgba(249, 115, 22, 0.36)',
      chartFillBottom: 'rgba(249, 115, 22, 0.02)',
      chartGrid: 'rgba(255, 255, 255, 0.08)',
      barInactive: '#272220',
      barActive: '#f97316',
      heatmapLevels: ['#1c1917', '#431407', '#7c2d12', '#c2410c', '#ea580c', '#fb923c'],
      ringTrack: 'rgba(249, 115, 22, 0.18)',
      ringFill: '#f97316',
      positive: '#34d399',
      positiveSoft: 'rgba(16, 185, 129, 0.14)',
      warning: '#fbbf24',
      warningSoft: 'rgba(251, 191, 36, 0.16)',
      danger: '#fb7185',
      dangerSoft: 'rgba(244, 63, 94, 0.16)',
      inputBg: '#101014',
      tabActiveBg: '#f97316',
      tabActiveText: '#ffffff',
      tabIdleBg: '#1f1f26',
      tabIdleText: '#e4e4e7',
      badgeGlow: 'rgba(249, 115, 22, 0.25)'
    }
  }
};

export const AI_THEME_ORDER: AiAssistantThemeId[] = [
  'emerald_night',
  'pro_dark',
  'pure_light',
  'bento_orange'
];

export function isValidAiThemeId(val: unknown): val is AiAssistantThemeId {
  return (
    val === 'emerald_night' ||
    val === 'pro_dark' ||
    val === 'pure_light' ||
    val === 'bento_orange'
  );
}

export function loadAiAssistantThemePrefs(): AiAssistantThemePrefs {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_AI_THEME_PREFS };
  }
  try {
    const raw = window.localStorage.getItem(AI_ASSISTANT_THEME_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_AI_THEME_PREFS };
    const parsed = JSON.parse(raw) as Partial<AiAssistantThemePrefs>;
    const themeId = isValidAiThemeId(parsed.themeId)
      ? parsed.themeId
      : DEFAULT_AI_THEME_PREFS.themeId;
    const fontScale: AiAssistantFontScale =
      parsed.fontScale === 'sm' || parsed.fontScale === 'md' || parsed.fontScale === 'lg'
        ? parsed.fontScale
        : DEFAULT_AI_THEME_PREFS.fontScale;
    const autoDayNight = Boolean(parsed.autoDayNight);
    const monthlyTargetOverride =
      typeof parsed.monthlyTargetOverride === 'number' &&
      Number.isFinite(parsed.monthlyTargetOverride) &&
      parsed.monthlyTargetOverride > 0
        ? parsed.monthlyTargetOverride
        : undefined;
    return {
      themeId,
      autoDayNight,
      fontScale,
      ...(monthlyTargetOverride ? { monthlyTargetOverride } : {})
    };
  } catch {
    return { ...DEFAULT_AI_THEME_PREFS };
  }
}

export function saveAiAssistantThemePrefs(prefs: AiAssistantThemePrefs): AiAssistantThemePrefs {
  const sanitized: AiAssistantThemePrefs = {
    themeId: isValidAiThemeId(prefs.themeId) ? prefs.themeId : DEFAULT_AI_THEME_PREFS.themeId,
    autoDayNight: Boolean(prefs.autoDayNight),
    fontScale:
      prefs.fontScale === 'sm' || prefs.fontScale === 'md' || prefs.fontScale === 'lg'
        ? prefs.fontScale
        : DEFAULT_AI_THEME_PREFS.fontScale,
    ...(typeof prefs.monthlyTargetOverride === 'number' &&
    Number.isFinite(prefs.monthlyTargetOverride) &&
    prefs.monthlyTargetOverride > 0
      ? { monthlyTargetOverride: prefs.monthlyTargetOverride }
      : {})
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(AI_ASSISTANT_THEME_STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
      // Ignore storage quota errors
    }
    try {
      window.dispatchEvent(
        new CustomEvent(AI_ASSISTANT_THEME_EVENT, { detail: sanitized })
      );
    } catch {
      // Ignore event dispatch errors
    }
  }
  return sanitized;
}

export function resolveEffectiveAiThemeId(
  prefs: AiAssistantThemePrefs,
  now: Date = new Date()
): AiAssistantThemeId {
  if (!prefs.autoDayNight) {
    return isValidAiThemeId(prefs.themeId) ? prefs.themeId : DEFAULT_AI_THEME_PREFS.themeId;
  }
  const hour = now.getHours();
  const isDaytime = hour >= 7 && hour < 19;
  if (isDaytime) {
    return 'pure_light';
  }
  return prefs.themeId === 'pure_light' ? 'emerald_night' : prefs.themeId;
}

export function getFontScaleConfig(fontScale: AiAssistantFontScale): {
  scale: AiAssistantFontScale;
  labelAr: string;
  zoomFactor: number;
  rootTextClass: string;
} {
  switch (fontScale) {
    case 'sm':
      return { scale: 'sm', labelAr: 'صغير', zoomFactor: 0.92, rootTextClass: 'text-[13px]' };
    case 'lg':
      return { scale: 'lg', labelAr: 'كبير', zoomFactor: 1.09, rootTextClass: 'text-[15.5px]' };
    case 'md':
    default:
      return { scale: 'md', labelAr: 'متوسط', zoomFactor: 1.0, rootTextClass: 'text-sm' };
  }
}

export interface DailySeriesPoint {
  dateKey: string;
  dayShortAr: string;
  revenue: number;
  profit: number;
  ordersCount: number;
  isToday: boolean;
}

export interface HeatmapSlot {
  slotIndex: number;
  label: string;
  revenue: number;
  ordersCount: number;
  level: 0 | 1 | 2 | 3 | 4 | 5;
}

export interface HeatmapDayRow {
  dayIndex: number;
  dayLabelAr: string;
  slots: HeatmapSlot[];
}

export interface AssistantVisualCockpitData {
  todayRevenue: number;
  todayProfit: number;
  todayOrdersCount: number;
  yesterdayRevenue: number;
  todayVsYesterdayPercent: number;
  weekRevenue: number;
  weekProfit: number;
  profitMarginPercent: number;
  dailySeries: DailySeriesPoint[];
  tomorrowForecast: {
    expectedRevenue: number;
    expectedProfit: number;
    sameWeekdayRevenue: number;
    confidenceLabelAr: string;
    trendPercent: number;
  };
  storeHealth: {
    score: number;
    labelAr: string;
    statusTone: 'positive' | 'warning' | 'danger';
    hasData: boolean;
    factors: Array<{ labelAr: string; score: number; maxScore: number; detailAr: string }>;
  };
  heatmap: {
    slotLabels: string[];
    rows: HeatmapDayRow[];
    bestSlotLabel: string;
    bestDayLabel: string;
    bestSlotRevenue: number;
    hasOrders: boolean;
  };
  monthlyTarget: {
    monthNameAr: string;
    currentRevenue: number;
    currentProfit: number;
    targetRevenue: number;
    percent: number;
    remainingAmount: number;
    daysLeft: number;
  };
  riskiestDebt: {
    hasDebt: boolean;
    customerName: string;
    currentBalance: number;
    safeLimit: number;
    riskLevel: 'safe' | 'warning' | 'high_risk';
    riskLabel: string;
    totalDebtors: number;
    totalDebtBalance: number;
  };
  stagnantItem: {
    hasStagnant: boolean;
    totalFrozenCapital: number;
    stagnantCount: number;
    topProductName: string;
    topFrozenValue: number;
    daysWithoutSale: number;
  };
  smartDailyDecision: {
    title: string;
    detail: string;
    monetaryValue: number;
    strategicAdvice: string;
  };
}

const ARABIC_WEEKDAYS_SHORT = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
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
const HEATMAP_SLOT_LABELS = ['06-09', '09-12', '12-15', '15-18', '18-21', '21-00'];

function formatLocalDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getOrderTimestamp(ord: Order): number {
  const raw = ord.date || (ord as unknown as { createdAt?: string }).createdAt;
  if (!raw) return 0;
  const ts = new Date(raw).getTime();
  return Number.isFinite(ts) ? ts : 0;
}

function computeOrderRevenueAndProfit(ord: Order): { revenue: number; profit: number } {
  const revenue = Number(ord.grandTotal ?? (ord as unknown as { total?: number }).total ?? 0);
  if (typeof ord.profitTotal === 'number' && Number.isFinite(ord.profitTotal) && ord.profitTotal !== 0) {
    return { revenue, profit: ord.profitTotal };
  }
  if (Array.isArray(ord.items) && ord.items.length > 0) {
    let costSum = 0;
    let hasAllOrAnyCost = false;
    for (const item of ord.items) {
      const qty = Number(item.quantity || 1);
      const unitCost = Number(item.costPrice || 0);
      if (unitCost > 0) {
        hasAllOrAnyCost = true;
        costSum += unitCost * qty;
      }
    }
    if (hasAllOrAnyCost) {
      return { revenue, profit: revenue - costSum };
    }
  }
  return { revenue, profit: 0 };
}

function getHeatmapSlotIndex(hour: number): number {
  if (hour >= 6 && hour < 9) return 0;
  if (hour >= 9 && hour < 12) return 1;
  if (hour >= 12 && hour < 15) return 2;
  if (hour >= 15 && hour < 18) return 3;
  if (hour >= 18 && hour < 21) return 4;
  return 5;
}

/**
 * Pure read-only cockpit derivation from existing store orders, products, customers & report.
 * Zero mutations and zero alteration of StoreIntelligenceReport calculations.
 */
export function computeAssistantVisualCockpit(params: {
  products: Product[];
  orders: Order[];
  customers: Customer[];
  report: StoreIntelligenceReport;
  monthlyTargetOverride?: number;
  now?: Date;
}): AssistantVisualCockpitData {
  const { products, orders, customers, report, monthlyTargetOverride, now = new Date() } = params;
  const activeProducts = products.filter((p) => !p.deleted);
  const completedOrders = orders.filter((o) => o.status === 'completed');

  // Aggregate by dateKey (YYYY-MM-DD)
  const dailyMap = new Map<string, { revenue: number; profit: number; ordersCount: number }>();
  const weekdayTotals = Array.from({ length: 7 }, () => ({ revenue: 0, days: new Set<string>() }));
  const heatmapMatrix = Array.from({ length: 7 }, () =>
    Array.from({ length: 6 }, () => ({ revenue: 0, ordersCount: 0 }))
  );

  let currentMonthRevenue = 0;
  let currentMonthProfit = 0;
  let totalAllRevenue = 0;
  let totalAllProfit = 0;

  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const last30StartMs = now.getTime() - 30 * 24 * 60 * 60 * 1000;
  let last30Revenue = 0;

  for (const ord of completedOrders) {
    const ts = getOrderTimestamp(ord);
    if (!ts) continue;
    const d = new Date(ts);
    const key = formatLocalDateKey(d);
    const { revenue, profit } = computeOrderRevenueAndProfit(ord);

    totalAllRevenue += revenue;
    totalAllProfit += profit;
    if (ts >= last30StartMs) {
      last30Revenue += revenue;
    }

    const prev = dailyMap.get(key) || { revenue: 0, profit: 0, ordersCount: 0 };
    prev.revenue += revenue;
    prev.profit += profit;
    prev.ordersCount += 1;
    dailyMap.set(key, prev);

    const dow = d.getDay();
    weekdayTotals[dow].revenue += revenue;
    weekdayTotals[dow].days.add(key);

    const slot = getHeatmapSlotIndex(d.getHours());
    heatmapMatrix[dow][slot].revenue += revenue;
    heatmapMatrix[dow][slot].ordersCount += 1;

    if (d.getFullYear() === currentYear && d.getMonth() === currentMonth) {
      currentMonthRevenue += revenue;
      currentMonthProfit += profit;
    }
  }

  // Last 7 days series (oldest -> today)
  const dailySeries: DailySeriesPoint[] = [];
  let weekRevenue = 0;
  let weekProfit = 0;
  let prevWeekRevenue = 0;

  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(now);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - offset);
    const key = formatLocalDateKey(d);
    const stats = dailyMap.get(key) || { revenue: 0, profit: 0, ordersCount: 0 };
    weekRevenue += stats.revenue;
    weekProfit += stats.profit;
    dailySeries.push({
      dateKey: key,
      dayShortAr: ARABIC_WEEKDAYS_SHORT[d.getDay()],
      revenue: stats.revenue,
      profit: stats.profit,
      ordersCount: stats.ordersCount,
      isToday: offset === 0
    });
  }

  for (let offset = 13; offset >= 7; offset--) {
    const d = new Date(now);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - offset);
    const stats = dailyMap.get(formatLocalDateKey(d));
    if (stats) prevWeekRevenue += stats.revenue;
  }

  const todayKey = formatLocalDateKey(now);
  const yestDate = new Date(now);
  yestDate.setDate(yestDate.getDate() - 1);
  const yesterdayKey = formatLocalDateKey(yestDate);

  const todayStats = dailyMap.get(todayKey) || { revenue: 0, profit: 0, ordersCount: 0 };
  const yesterdayStats = dailyMap.get(yesterdayKey) || { revenue: 0, profit: 0, ordersCount: 0 };

  const todayVsYesterdayPercent =
    yesterdayStats.revenue > 0
      ? Math.round(((todayStats.revenue - yesterdayStats.revenue) / yesterdayStats.revenue) * 100)
      : todayStats.revenue > 0
      ? 100
      : 0;

  const profitMarginPercent =
    totalAllRevenue > 0 ? Math.max(0, Math.round((totalAllProfit / totalAllRevenue) * 1000) / 10) : 0;

  // Tomorrow forecast
  const tomorrowDate = new Date(now);
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrowDow = tomorrowDate.getDay();
  const sameDowBucket = weekdayTotals[tomorrowDow];
  const sameWeekdayRevenue =
    sameDowBucket.days.size > 0 ? sameDowBucket.revenue / sameDowBucket.days.size : 0;

  const activeDaysInWeek = dailySeries.filter((d) => d.revenue > 0).length;
  const recent7DailyAvg = weekRevenue / Math.max(1, activeDaysInWeek > 0 ? activeDaysInWeek : 7);
  const trendFactor =
    prevWeekRevenue > 0
      ? Math.max(0.75, Math.min(1.25, weekRevenue / prevWeekRevenue))
      : 1;

  const expectedRevenue =
    completedOrders.length === 0
      ? 0
      : Math.round(
          (sameWeekdayRevenue > 0
            ? sameWeekdayRevenue * 0.55 + recent7DailyAvg * 0.45
            : recent7DailyAvg) * trendFactor
        );
  const avgMarginFraction = totalAllRevenue > 0 ? Math.max(0, totalAllProfit / totalAllRevenue) : 0;
  const expectedProfit = Math.round(expectedRevenue * avgMarginFraction);
  const trendPercent =
    prevWeekRevenue > 0 ? Math.round(((weekRevenue - prevWeekRevenue) / prevWeekRevenue) * 100) : 0;
  const confidenceLabelAr =
    dailyMap.size >= 14 ? 'ثقة عالية' : dailyMap.size >= 4 ? 'ثقة متوسطة' : dailyMap.size > 0 ? 'تقدير أولي' : 'بانتظار المبيعات';

  // Store health (0 - 100 from 4 transparent real store dimensions)
  const hasData = activeProducts.length > 0 || completedOrders.length > 0;
  const marginScore =
    completedOrders.length === 0
      ? 0
      : Math.min(30, Math.round((Math.min(35, Math.max(0, profitMarginPercent)) / 35) * 30));

  const activeCap = report.cashVelocity.activeCapital;
  const sleepingCap = report.cashVelocity.sleepingCapital;
  const totalCap = activeCap + sleepingCap;
  const capitalScore =
    totalCap > 0
      ? Math.round((activeCap / totalCap) * 25)
      : activeProducts.length > 0
      ? 12
      : 0;

  const inStockCount = activeProducts.filter((p) => (p.stock || 0) > 0).length;
  const stockScore =
    activeProducts.length > 0 ? Math.round((inStockCount / activeProducts.length) * 25) : 0;

  const activeDebtors = customers.filter(
    (c) => !(c as unknown as { deleted?: boolean }).deleted && (c.balance || 0) > 0
  );
  const highRiskCount = report.creditEvaluation.filter((c) => c.riskLevel === 'high_risk').length;
  const creditScore = !hasData
    ? 0
    : activeDebtors.length === 0
    ? 20
    : Math.max(4, 20 - highRiskCount * 5 - Math.min(6, Math.floor(activeDebtors.length / 4)));

  const healthScore = hasData
    ? Math.max(0, Math.min(100, marginScore + capitalScore + stockScore + creditScore))
    : 0;

  const healthLabelAr = !hasData
    ? 'بلا معطيات'
    : healthScore >= 80
    ? 'ممتاز'
    : healthScore >= 60
    ? 'جيد جداً'
    : healthScore >= 40
    ? 'متوسط'
    : 'يحتاج انتباه';

  const healthTone: 'positive' | 'warning' | 'danger' =
    healthScore >= 70 ? 'positive' : healthScore >= 45 ? 'warning' : 'danger';

  // Heatmap normalization
  let maxSlotRevenue = 0;
  let bestSlotRevenue = 0;
  let bestSlotIdx = 4; // default 18-21
  let bestDayIdx = now.getDay();

  for (let d = 0; d < 7; d++) {
    for (let s = 0; s < 6; s++) {
      const rev = heatmapMatrix[d][s].revenue;
      if (rev > maxSlotRevenue) {
        maxSlotRevenue = rev;
        bestSlotRevenue = rev;
        bestSlotIdx = s;
        bestDayIdx = d;
      }
    }
  }

  // Order rows starting from Monday or Saturday/Sunday in Arabic calendar; show all 7 days starting Saturday
  const orderedDayIndices = [6, 0, 1, 2, 3, 4, 5];
  const heatmapRows: HeatmapDayRow[] = orderedDayIndices.map((dayIndex) => ({
    dayIndex,
    dayLabelAr: ARABIC_WEEKDAYS_SHORT[dayIndex],
    slots: HEATMAP_SLOT_LABELS.map((label, slotIndex) => {
      const cell = heatmapMatrix[dayIndex][slotIndex];
      let level: 0 | 1 | 2 | 3 | 4 | 5 = 0;
      if (maxSlotRevenue > 0 && cell.revenue > 0) {
        const ratio = cell.revenue / maxSlotRevenue;
        if (ratio >= 0.8) level = 5;
        else if (ratio >= 0.6) level = 4;
        else if (ratio >= 0.4) level = 3;
        else if (ratio >= 0.2) level = 2;
        else level = 1;
      }
      return {
        slotIndex,
        label,
        revenue: cell.revenue,
        ordersCount: cell.ordersCount,
        level
      };
    })
  }));

  // Monthly Target
  const suggestedPaceTarget = Math.max(
    5000,
    Math.ceil((Math.max(currentMonthRevenue, last30Revenue) * 1.15) / 1000) * 1000
  );
  const targetRevenue =
    typeof monthlyTargetOverride === 'number' && monthlyTargetOverride > 0
      ? monthlyTargetOverride
      : completedOrders.length > 0
      ? suggestedPaceTarget
      : 10000;
  const targetPercent =
    targetRevenue > 0 ? Math.min(100, Math.round((currentMonthRevenue / targetRevenue) * 100)) : 0;
  const remainingAmount = Math.max(0, targetRevenue - currentMonthRevenue);
  const lastDayOfMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const daysLeft = Math.max(0, lastDayOfMonth - now.getDate());

  // Riskiest debt (from report.creditEvaluation or fallback to top balance customer)
  const riskPriority = { high_risk: 3, warning: 2, safe: 1 };
  const sortedRisks = [...report.creditEvaluation]
    .filter((c) => c.currentBalance > 0)
    .sort((a, b) => {
      const pDiff = riskPriority[b.riskLevel] - riskPriority[a.riskLevel];
      return pDiff !== 0 ? pDiff : b.currentBalance - a.currentBalance;
    });
  const topRisk = sortedRisks[0];
  const fallbackDebtor = !topRisk
    ? [...activeDebtors].sort((a, b) => (b.balance || 0) - (a.balance || 0))[0]
    : undefined;
  const totalDebtBalance = activeDebtors.reduce((acc, c) => acc + (c.balance || 0), 0);

  const riskiestDebt = topRisk
    ? {
        hasDebt: true,
        customerName: topRisk.customer.name,
        currentBalance: topRisk.currentBalance,
        safeLimit: topRisk.safeCreditLimit,
        riskLevel: topRisk.riskLevel,
        riskLabel: topRisk.riskLabel,
        totalDebtors: activeDebtors.length,
        totalDebtBalance
      }
    : fallbackDebtor
    ? {
        hasDebt: true,
        customerName: fallbackDebtor.name,
        currentBalance: fallbackDebtor.balance || 0,
        safeLimit: fallbackDebtor.creditLimit || 0,
        riskLevel: 'warning' as const,
        riskLabel: 'يحتاج متابعة',
        totalDebtors: activeDebtors.length,
        totalDebtBalance
      }
    : {
        hasDebt: false,
        customerName: 'لا يوجد',
        currentBalance: 0,
        safeLimit: 0,
        riskLevel: 'safe' as const,
        riskLabel: 'الوضعية سليمة',
        totalDebtors: 0,
        totalDebtBalance: 0
      };

  // Stagnant Capital
  const topStagnant = report.stagnantCapital.items[0];
  const stagnantItem = {
    hasStagnant: report.stagnantCapital.items.length > 0 && report.stagnantCapital.totalFrozenCapital > 0,
    totalFrozenCapital: report.stagnantCapital.totalFrozenCapital,
    stagnantCount: report.stagnantCapital.items.length,
    topProductName: topStagnant ? topStagnant.product.name : 'لا توجد سلعة راقدة',
    topFrozenValue: topStagnant ? topStagnant.frozenValue : 0,
    daysWithoutSale: topStagnant ? topStagnant.daysWithoutSale : 0
  };

  // Smart Daily Decision
  const topPriority = report.top3DailyPriorities[0];
  const smartDailyDecision = {
    title: topPriority?.title || 'راقب السلعة الأكثر طلباً اليوم',
    detail: topPriority?.whatYouGain || report.profitReinvestment.strategicAdvice,
    monetaryValue: topPriority?.monetaryValue || 0,
    strategicAdvice: report.profitReinvestment.strategicAdvice
  };

  return {
    todayRevenue: todayStats.revenue,
    todayProfit: todayStats.profit,
    todayOrdersCount: todayStats.ordersCount,
    yesterdayRevenue: yesterdayStats.revenue,
    todayVsYesterdayPercent,
    weekRevenue,
    weekProfit,
    profitMarginPercent,
    dailySeries,
    tomorrowForecast: {
      expectedRevenue,
      expectedProfit,
      sameWeekdayRevenue: Math.round(sameWeekdayRevenue),
      confidenceLabelAr,
      trendPercent
    },
    storeHealth: {
      score: healthScore,
      labelAr: healthLabelAr,
      statusTone: healthTone,
      hasData,
      factors: [
        {
          labelAr: 'هامش الربح',
          score: marginScore,
          maxScore: 30,
          detailAr: `${profitMarginPercent}%`
        },
        {
          labelAr: 'حركية رأس المال',
          score: capitalScore,
          maxScore: 25,
          detailAr: totalCap > 0 ? `${Math.round((activeCap / totalCap) * 100)}% نشط` : '—'
        },
        {
          labelAr: 'توفر المخزون',
          score: stockScore,
          maxScore: 25,
          detailAr: activeProducts.length > 0 ? `${inStockCount}/${activeProducts.length}` : '0'
        },
        {
          labelAr: 'سلامة الكريدي',
          score: creditScore,
          maxScore: 20,
          detailAr: `${highRiskCount} خطر`
        }
      ]
    },
    heatmap: {
      slotLabels: HEATMAP_SLOT_LABELS,
      rows: heatmapRows,
      bestSlotLabel: HEATMAP_SLOT_LABELS[bestSlotIdx],
      bestDayLabel: ARABIC_WEEKDAYS_SHORT[bestDayIdx],
      bestSlotRevenue,
      hasOrders: maxSlotRevenue > 0
    },
    monthlyTarget: {
      monthNameAr: `${ARABIC_MONTHS[currentMonth]} ${currentYear}`,
      currentRevenue: currentMonthRevenue,
      currentProfit: currentMonthProfit,
      targetRevenue,
      percent: targetPercent,
      remainingAmount,
      daysLeft
    },
    riskiestDebt,
    stagnantItem,
    smartDailyDecision
  };
}
