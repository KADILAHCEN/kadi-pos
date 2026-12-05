import { InvoicePaymentStatus, Order } from '../types';
import {
  calculateOrderSalesMetrics,
  extractInvoiceLocalDateYMD
} from './posLedgerMath';

export const ARABIC_MONTHS: ReadonlyArray<{ month: number; nameAr: string; nameFr: string }> = [
  { month: 1, nameAr: 'يناير', nameFr: 'Janvier' },
  { month: 2, nameAr: 'فبراير', nameFr: 'Février' },
  { month: 3, nameAr: 'مارس', nameFr: 'Mars' },
  { month: 4, nameAr: 'أبريل', nameFr: 'Avril' },
  { month: 5, nameAr: 'ماي', nameFr: 'Mai' },
  { month: 6, nameAr: 'يونيو', nameFr: 'Juin' },
  { month: 7, nameAr: 'يوليوز', nameFr: 'Juillet' },
  { month: 8, nameAr: 'غشت', nameFr: 'Août' },
  { month: 9, nameAr: 'شتنبر', nameFr: 'Septembre' },
  { month: 10, nameAr: 'أكتوبر', nameFr: 'Octobre' },
  { month: 11, nameAr: 'نونبر', nameFr: 'Novembre' },
  { month: 12, nameAr: 'دجنبر', nameFr: 'Décembre' }
];

export const ARABIC_WEEKDAYS = [
  'الأحد',
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت'
] as const;

export const ENGLISH_WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday'
] as const;

// Calendar columns Monday -> Sunday for RTL grid display
export const CALENDAR_WEEKDAY_HEADERS_AR = [
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
  'الأحد'
] as const;

export interface ResolvedPaymentStatus {
  status: InvoicePaymentStatus;
  paidAmount: number;
  remainingAmount: number;
}

export function resolveOrderPaymentStatus(order: Order): ResolvedPaymentStatus {
  const netTotal = Math.max(
    0,
    Number(
      (
        (Number(order.grandTotal) || 0) -
        (order.status === 'partially_refunded' ? Number(order.refundedAmount) || 0 : 0)
      ).toFixed(2)
    )
  );

  if (order.status === 'refunded') {
    return { status: 'paid', paidAmount: 0, remainingAmount: 0 };
  }

  if (order.paymentStatus === 'partial') {
    const rawPaid = Number(order.paidAmount ?? 0);
    const paidAmount = Number(Math.min(netTotal, Math.max(0, Number.isFinite(rawPaid) ? rawPaid : 0)).toFixed(2));
    const remainingAmount = Number(Math.max(0, netTotal - paidAmount).toFixed(2));
    if (remainingAmount <= 0.005) {
      return { status: 'paid', paidAmount: netTotal, remainingAmount: 0 };
    }
    if (paidAmount <= 0.005) {
      return { status: 'credit', paidAmount: 0, remainingAmount: netTotal };
    }
    return { status: 'partial', paidAmount, remainingAmount };
  }

  if (order.paymentStatus === 'credit' || (!order.paymentStatus && order.paymentMethod === 'credit')) {
    return { status: 'credit', paidAmount: 0, remainingAmount: netTotal };
  }

  return { status: 'paid', paidAmount: netTotal, remainingAmount: 0 };
}

export function formatOrderTimeHM(isoDate: string | undefined | null): string {
  if (!isoDate) return '00:00';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '00:00';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatYMDToDisplayDMY(ymd: string): string {
  const parts = ymd.split('-');
  if (parts.length !== 3) return ymd;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function getWeekdayIndexFromYMD(ymd: string): number {
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return 0;
  return new Date(y, m - 1, d).getDay();
}

export function formatYMDWithArabicDay(ymd: string): string {
  const idx = getWeekdayIndexFromYMD(ymd);
  const weekday = ARABIC_WEEKDAYS[idx] || '';
  return `${weekday} ${formatYMDToDisplayDMY(ymd)}`;
}

export function formatYMDWithEnglishDay(ymd: string): string {
  const idx = getWeekdayIndexFromYMD(ymd);
  const weekday = ENGLISH_WEEKDAYS[idx] || '';
  return `${weekday} ${formatYMDToDisplayDMY(ymd)}`;
}

export function toLocalDateYMD(isoOrDate?: string | null): string {
  const extracted = extractInvoiceLocalDateYMD(isoOrDate);
  if (extracted) return extracted;
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

export function toLocalTimeHM(isoOrDate?: string | null): string {
  if (isoOrDate) {
    const d = new Date(isoOrDate);
    if (!Number.isNaN(d.getTime())) {
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
  }
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function combineLocalDateAndTimeToIso(dateYmd: string, timeHm?: string): string {
  const parts = (dateYmd || '').trim().split('-').map(Number);
  if (parts.length === 3 && parts[0] > 1900 && parts[1] >= 1 && parts[1] <= 12 && parts[2] >= 1 && parts[2] <= 31) {
    let hh = 12;
    let mm = 0;
    if (timeHm && /^\d{1,2}:\d{2}$/.test(timeHm.trim())) {
      const [hStr, mStr] = timeHm.trim().split(':');
      hh = Math.min(23, Math.max(0, Number(hStr) || 0));
      mm = Math.min(59, Math.max(0, Number(mStr) || 0));
    } else {
      const now = new Date();
      hh = now.getHours();
      mm = now.getMinutes();
    }
    const localDate = new Date(parts[0], parts[1] - 1, parts[2], hh, mm, 0, 0);
    if (!Number.isNaN(localDate.getTime())) {
      return localDate.toISOString();
    }
  }
  return new Date().toISOString();
}

export function parseCustomDateSearchQuery(rawQuery: string): string | null {
  const q = rawQuery.trim();
  if (!q) return null;

  // Match YYYY-MM-DD anywhere in query
  const isoMatch = q.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // Match DD/MM/YYYY or D/M/YYYY or DD-MM-YYYY (e.g. "03/12/2026" or "Wednesday 03/12/2026")
  const dmyMatch = q.match(/(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmyMatch) {
    const d = Number(dmyMatch[1]);
    const m = Number(dmyMatch[2]);
    const y = Number(dmyMatch[3]);
    if (y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  return null;
}

export interface YearSummary {
  year: number;
  totalSales: number;
  totalProfit: number;
  invoiceCount: number;
  creditTotal: number;
}

export function buildYearSummaries(
  orders: Order[],
  productCostMap?: Map<string, number>,
  fallbackYear = new Date().getFullYear()
): YearSummary[] {
  const byYear = new Map<number, YearSummary>();

  const ensureYear = (y: number) => {
    if (!byYear.has(y)) {
      byYear.set(y, {
        year: y,
        totalSales: 0,
        totalProfit: 0,
        invoiceCount: 0,
        creditTotal: 0
      });
    }
    return byYear.get(y)!;
  };

  ensureYear(fallbackYear);

  for (const ord of orders) {
    const ymd = extractInvoiceLocalDateYMD(ord.date);
    const y = Number(ymd.slice(0, 4));
    if (!y || Number.isNaN(y)) continue;
    const entry = ensureYear(y);

    if (ord.status === 'refunded') continue;
    const metrics = calculateOrderSalesMetrics(ord, productCostMap);
    const payment = resolveOrderPaymentStatus(ord);

    entry.invoiceCount += 1;
    entry.totalSales += metrics.amount;
    entry.totalProfit += metrics.profit;
    entry.creditTotal += payment.remainingAmount;
  }

  return Array.from(byYear.values())
    .map((y) => ({
      ...y,
      totalSales: Number(y.totalSales.toFixed(2)),
      totalProfit: Number(y.totalProfit.toFixed(2)),
      creditTotal: Number(y.creditTotal.toFixed(2))
    }))
    .sort((a, b) => b.year - a.year);
}

export interface MonthSummary {
  year: number;
  month: number; // 1..12
  nameAr: string;
  nameFr: string;
  totalSales: number;
  totalProfit: number;
  invoiceCount: number;
  creditTotal: number;
}

export function buildMonthSummaries(
  orders: Order[],
  year: number,
  productCostMap?: Map<string, number>
): MonthSummary[] {
  const byMonth = new Map<number, MonthSummary>();
  for (const m of ARABIC_MONTHS) {
    byMonth.set(m.month, {
      year,
      month: m.month,
      nameAr: m.nameAr,
      nameFr: m.nameFr,
      totalSales: 0,
      totalProfit: 0,
      invoiceCount: 0,
      creditTotal: 0
    });
  }

  const yearPrefix = `${year}-`;
  for (const ord of orders) {
    if (ord.status === 'refunded') continue;
    const ymd = extractInvoiceLocalDateYMD(ord.date);
    if (!ymd.startsWith(yearPrefix)) continue;
    const m = Number(ymd.slice(5, 7));
    const entry = byMonth.get(m);
    if (!entry) continue;

    const metrics = calculateOrderSalesMetrics(ord, productCostMap);
    const payment = resolveOrderPaymentStatus(ord);

    entry.invoiceCount += 1;
    entry.totalSales += metrics.amount;
    entry.totalProfit += metrics.profit;
    entry.creditTotal += payment.remainingAmount;
  }

  return Array.from(byMonth.values()).map((m) => ({
    ...m,
    totalSales: Number(m.totalSales.toFixed(2)),
    totalProfit: Number(m.totalProfit.toFixed(2)),
    creditTotal: Number(m.creditTotal.toFixed(2))
  }));
}

export interface CalendarDaySummary {
  day: number;
  ymd: string;
  totalSales: number;
  totalProfit: number;
  invoiceCount: number;
  creditTotal: number;
  hasSales: boolean;
}

export interface MonthCalendarGrid {
  year: number;
  month: number;
  leadingEmptySlots: number; // 0..6 (Monday=0 ... Sunday=6)
  days: CalendarDaySummary[];
}

export function buildDayCalendar(
  orders: Order[],
  year: number,
  month: number,
  productCostMap?: Map<string, number>
): MonthCalendarGrid {
  const daysInMonth = new Date(year, month, 0).getDate();
  const firstDayJs = new Date(year, month - 1, 1).getDay(); // 0=Sun..6=Sat
  const leadingEmptySlots = (firstDayJs + 6) % 7; // Convert to Monday=0..Sunday=6

  const monthPrefix = `${year}-${String(month).padStart(2, '0')}-`;
  const dayMap = new Map<number, CalendarDaySummary>();

  for (let d = 1; d <= daysInMonth; d++) {
    const ymd = `${monthPrefix}${String(d).padStart(2, '0')}`;
    dayMap.set(d, {
      day: d,
      ymd,
      totalSales: 0,
      totalProfit: 0,
      invoiceCount: 0,
      creditTotal: 0,
      hasSales: false
    });
  }

  for (const ord of orders) {
    const ymd = extractInvoiceLocalDateYMD(ord.date);
    if (!ymd.startsWith(monthPrefix)) continue;
    const d = Number(ymd.slice(8, 10));
    const cell = dayMap.get(d);
    if (!cell) continue;

    if (ord.status === 'refunded') continue;
    const metrics = calculateOrderSalesMetrics(ord, productCostMap);
    const payment = resolveOrderPaymentStatus(ord);

    cell.invoiceCount += 1;
    cell.totalSales += metrics.amount;
    cell.totalProfit += metrics.profit;
    cell.creditTotal += payment.remainingAmount;
    cell.hasSales = true;
  }

  const days = Array.from(dayMap.values()).map((c) => ({
    ...c,
    totalSales: Number(c.totalSales.toFixed(2)),
    totalProfit: Number(c.totalProfit.toFixed(2)),
    creditTotal: Number(c.creditTotal.toFixed(2))
  }));

  return {
    year,
    month,
    leadingEmptySlots,
    days
  };
}

export function getDayInvoicesSortedMorningToNight(orders: Order[], ymd: string): Order[] {
  return orders
    .filter((o) => extractInvoiceLocalDateYMD(o.date) === ymd)
    .slice()
    .sort((a, b) => {
      const ta = new Date(a.date).getTime();
      const tb = new Date(b.date).getTime();
      const safeA = Number.isNaN(ta) ? 0 : ta;
      const safeB = Number.isNaN(tb) ? 0 : tb;
      if (safeA !== safeB) return safeA - safeB; // Morning -> Night ascending
      return (a.orderNumber || '').localeCompare(b.orderNumber || '');
    });
}

export interface InvoiceSearchResultItem {
  type: 'invoice' | 'day';
  ymd: string;
  order?: Order;
  dayInvoiceCount?: number;
  dayTotal?: number;
}

export function searchInvoicesAndDays(
  orders: Order[],
  rawQuery: string,
  productCostMap?: Map<string, number>
): InvoiceSearchResultItem[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return [];

  const parsedDateYmd = parseCustomDateSearchQuery(rawQuery);
  const results: InvoiceSearchResultItem[] = [];
  const seenDays = new Set<string>();

  if (parsedDateYmd) {
    const dayOrders = getDayInvoicesSortedMorningToNight(orders, parsedDateYmd).filter(
      (o) => o.status !== 'refunded'
    );
    const dayTotal = dayOrders.reduce(
      (sum, o) => sum + calculateOrderSalesMetrics(o, productCostMap).amount,
      0
    );
    seenDays.add(parsedDateYmd);
    results.push({
      type: 'day',
      ymd: parsedDateYmd,
      dayInvoiceCount: dayOrders.length,
      dayTotal: Number(dayTotal.toFixed(2))
    });
  }

  const matchedOrders = orders
    .filter((ord) => {
      const ymd = extractInvoiceLocalDateYMD(ord.date);
      if (parsedDateYmd && ymd === parsedDateYmd) {
        return true;
      }

      const dmy = formatYMDToDisplayDMY(ymd);
      const arFull = formatYMDWithArabicDay(ymd).toLowerCase();
      const enFull = formatYMDWithEnglishDay(ymd).toLowerCase();

      const numMatch = (ord.orderNumber || '').toLowerCase().includes(query);
      const custMatch = (ord.customerName || '').toLowerCase().includes(query);
      const phoneMatch = (ord.customerPhone || '').toLowerCase().includes(query);
      const dateMatch =
        ymd.includes(query) ||
        dmy.includes(query) ||
        arFull.includes(query) ||
        enFull.includes(query);
      const itemsMatch = Array.isArray(ord.items)
        ? ord.items.some((it) => (it.productName || '').toLowerCase().includes(query))
        : false;

      return numMatch || custMatch || phoneMatch || dateMatch || itemsMatch;
    })
    .slice()
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 40);

  for (const ord of matchedOrders) {
    const ymd = extractInvoiceLocalDateYMD(ord.date);
    results.push({
      type: 'invoice',
      ymd,
      order: ord
    });
  }

  return results;
}
