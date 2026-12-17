export const HIJRI_HAWL_DAYS = 354;

export interface HijriDateParts {
  day: number;
  month: number; // 1..12
  year: number;
}

export interface HijriMonthOption {
  month: number;
  ar: string;
  en: string;
  fr: string;
}

export const HIJRI_MONTHS: readonly HijriMonthOption[] = [
  { month: 1, ar: 'محرم', en: 'Muharram', fr: 'Mouharram' },
  { month: 2, ar: 'صفر', en: 'Safar', fr: 'Safar' },
  { month: 3, ar: 'ربيع الأول', en: 'Rabi al-Awwal', fr: 'Rabia al-Awal' },
  { month: 4, ar: 'ربيع الثاني', en: 'Rabi al-Thani', fr: 'Rabia ath-Thani' },
  { month: 5, ar: 'جمادى الأولى', en: 'Jumada al-Ula', fr: 'Joumada al-Oula' },
  { month: 6, ar: 'جمادى الآخرة', en: 'Jumada al-Akhirah', fr: 'Joumada ath-Thania' },
  { month: 7, ar: 'رجب', en: 'Rajab', fr: 'Rajab' },
  { month: 8, ar: 'شعبان', en: 'Shaban', fr: 'Chaabane' },
  { month: 9, ar: 'رمضان', en: 'Ramadan', fr: 'Ramadan' },
  { month: 10, ar: 'شوال', en: 'Shawwal', fr: 'Chawwal' },
  { month: 11, ar: 'ذو القعدة', en: 'Dhu al-Qidah', fr: 'Dhou al-Qi`da' },
  { month: 12, ar: 'ذو الحجة', en: 'Dhu al-Hijjah', fr: 'Dhou al-Hijja' }
] as const;

export interface HawlStatusSummary {
  startParts: HijriDateParts;
  startHijriFormatted: string; // e.g. "01 رجب 1447"
  startHijriKey: string; // e.g. "1447-07-01"
  startGregorianIso: string; // YYYY-MM-DD
  endParts: HijriDateParts;
  endHijriFormatted: string; // e.g. "30 جمادى الآخرة 1448"
  endHijriKey: string;
  endGregorianIso: string; // YYYY-MM-DD (= start + 354 days)
  totalDays: number; // 354
  elapsedDays: number; // >= 0
  remainingDays: number; // 0..354
  progressPct: number; // 0..100
  isHawlComplete: boolean;
  statusTextAr: string; // "باقي 120 يوم" or "الحول اكتمل"
  statusTextEn: string;
  statusTextFr: string;
}

const MS_PER_DAY = 86_400_000;

function normalizeArabicDigits(input: string): string {
  return input
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

function normalizeArabicText(input: string): string {
  return normalizeArabicDigits(input)
    .trim()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ');
}

export function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

export function clampHijriParts(parts: Partial<HijriDateParts>): HijriDateParts {
  const year = Math.min(1600, Math.max(1350, Math.round(Number(parts.year) || 1447)));
  const month = Math.min(12, Math.max(1, Math.round(Number(parts.month) || 1)));
  const day = Math.min(30, Math.max(1, Math.round(Number(parts.day) || 1)));
  return { day, month, year };
}

export function formatHijriPartsAr(parts: HijriDateParts): string {
  const safe = clampHijriParts(parts);
  const monthLabel = HIJRI_MONTHS[safe.month - 1]?.ar || String(safe.month);
  return `${pad2(safe.day)} ${monthLabel} ${safe.year}`;
}

export function formatHijriPartsLocalized(
  parts: HijriDateParts,
  language: 'ar' | 'fr' | 'en' = 'ar'
): string {
  const safe = clampHijriParts(parts);
  const entry = HIJRI_MONTHS[safe.month - 1];
  const monthLabel = entry
    ? language === 'ar'
      ? entry.ar
      : language === 'fr'
      ? entry.fr
      : entry.en
    : String(safe.month);
  return `${pad2(safe.day)} ${monthLabel} ${safe.year}`;
}

export function formatHijriKey(parts: HijriDateParts): string {
  const safe = clampHijriParts(parts);
  return `${safe.year}-${pad2(safe.month)}-${pad2(safe.day)}`;
}

/**
 * Parses either:
 * - "1447-07-01" or "1447/07/01"
 * - "01/07/1447" or "01-07-1447"
 * - "01 رجب 1447" or "1 ربيع الأول 1447"
 */
export function parseHijriDateInput(raw?: string | null): HijriDateParts | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = normalizeArabicDigits(raw).trim();
  if (!cleaned) return null;

  // Pattern 1: YYYY-MM-DD or YYYY/MM/DD
  const ymd = cleaned.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (ymd) {
    return clampHijriParts({
      year: Number(ymd[1]),
      month: Number(ymd[2]),
      day: Number(ymd[3])
    });
  }

  // Pattern 2: DD-MM-YYYY or DD/MM/YYYY
  const dmy = cleaned.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmy) {
    return clampHijriParts({
      day: Number(dmy[1]),
      month: Number(dmy[2]),
      year: Number(dmy[3])
    });
  }

  // Pattern 3: "<day> <month name> <year>"
  const norm = normalizeArabicText(cleaned);
  const textMatch = norm.match(/^(\d{1,2})\s+(.+?)\s+(\d{4})(?:\s*(?:هـ|ه|ah))?$/i);
  if (textMatch) {
    const day = Number(textMatch[1]);
    const monthToken = textMatch[2].trim().toLowerCase();
    const year = Number(textMatch[3]);
    const matchedMonth = HIJRI_MONTHS.find((m) => {
      return (
        normalizeArabicText(m.ar) === monthToken ||
        m.en.toLowerCase() === monthToken ||
        m.fr.toLowerCase() === monthToken ||
        normalizeArabicText(m.ar).includes(monthToken)
      );
    });
    if (matchedMonth) {
      return clampHijriParts({ day, month: matchedMonth.month, year });
    }
  }

  return null;
}

// Kuwaiti/Civil Islamic tabular JD <-> Gregorian UTC approximations (fallback & search anchor)
function hijriToApproxJulianDay(parts: HijriDateParts): number {
  const { year: y, month: m, day: d } = clampHijriParts(parts);
  return (
    Math.floor((11 * y + 3) / 30) +
    354 * y +
    30 * m -
    Math.floor((m - 1) / 2) +
    d +
    1948440 -
    385
  );
}

function julianDayToUtcDate(jd: number): Date {
  let l = jd + 68569;
  const n = Math.floor((4 * l) / 146097);
  l = l - Math.floor((146097 * n + 3) / 4);
  const i = Math.floor((4000 * (l + 1)) / 1461001);
  l = l - Math.floor((1461 * i) / 4) + 31;
  const j = Math.floor((80 * l) / 2447);
  const day = l - Math.floor((2447 * j) / 80);
  l = Math.floor(j / 11);
  const month = j + 2 - 12 * l;
  const year = 100 * (n - 49) + i + l;
  return new Date(Date.UTC(year, month - 1, day, 12, 0, 0, 0));
}

function gregorianUtcDateToApproxHijri(utcDate: Date): HijriDateParts {
  const year = utcDate.getUTCFullYear();
  const month = utcDate.getUTCMonth() + 1;
  const day = utcDate.getUTCDate();
  let jd =
    Math.floor((1461 * (year + 4800 + Math.floor((month - 14) / 12))) / 4) +
    Math.floor((367 * (month - 2 - 12 * Math.floor((month - 14) / 12))) / 12) -
    Math.floor((3 * Math.floor((year + 4900 + Math.floor((month - 14) / 12)) / 100)) / 4) +
    day -
    32075;

  let l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j =
    Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) +
    Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l =
    l -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const hMonth = Math.floor((24 * l) / 709);
  const hDay = l - Math.floor((709 * hMonth) / 24);
  const hYear = 30 * n + j - 30;
  return clampHijriParts({ day: hDay, month: hMonth, year: hYear });
}

let cachedUmmAlQuraFormatter: Intl.DateTimeFormat | null | undefined;

function getUmmAlQuraFormatter(): Intl.DateTimeFormat | null {
  if (cachedUmmAlQuraFormatter !== undefined) return cachedUmmAlQuraFormatter;
  try {
    const fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
      timeZone: 'UTC'
    });
    const resolvedCal = fmt.resolvedOptions().calendar;
    if (resolvedCal && resolvedCal.includes('islamic')) {
      cachedUmmAlQuraFormatter = fmt;
      return fmt;
    }
  } catch {
    // fallback to arithmetic Kuwaiti calendar
  }
  cachedUmmAlQuraFormatter = null;
  return null;
}

export function gregorianToHijriParts(dateInput: Date | string): HijriDateParts {
  const utc =
    typeof dateInput === 'string'
      ? parseGregorianIsoToUtcNoon(dateInput) || toUtcNoonDate(new Date())
      : toUtcNoonDate(dateInput);

  const fmt = getUmmAlQuraFormatter();
  if (fmt) {
    try {
      const parts = fmt.formatToParts(utc);
      const day = Number(parts.find((p) => p.type === 'day')?.value);
      const month = Number(parts.find((p) => p.type === 'month')?.value);
      const year = Number(parts.find((p) => p.type === 'year')?.value);
      if (Number.isFinite(day) && Number.isFinite(month) && Number.isFinite(year)) {
        return clampHijriParts({ day, month, year });
      }
    } catch {
      // fall through
    }
  }
  return gregorianUtcDateToApproxHijri(utc);
}

export function hijriToGregorianUtcDate(parts: HijriDateParts): Date {
  const safe = clampHijriParts(parts);
  const approxJd = hijriToApproxJulianDay(safe);
  const approxUtc = julianDayToUtcDate(approxJd);

  const fmt = getUmmAlQuraFormatter();
  if (!fmt) {
    return approxUtc;
  }

  // Search +/- 5 days around tabular approximation for exact Umm al-Qura match
  let fallbackDay29: Date | null = null;
  for (let offset = -5; offset <= 5; offset++) {
    const candidate = new Date(approxUtc.getTime() + offset * MS_PER_DAY);
    const hijri = gregorianToHijriParts(candidate);
    if (hijri.year === safe.year && hijri.month === safe.month) {
      if (hijri.day === safe.day) {
        return candidate;
      }
      if (safe.day === 30 && hijri.day === 29) {
        fallbackDay29 = candidate;
      }
    }
  }

  return fallbackDay29 || approxUtc;
}

export function parseGregorianIsoToUtcNoon(iso?: string | null): Date | null {
  if (!iso || typeof iso !== 'string') return null;
  const m = iso.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (!y || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return new Date(Date.UTC(y, mo - 1, d, 12, 0, 0, 0));
}

export function toUtcNoonDate(date: Date): Date {
  return new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0, 0)
  );
}

export function formatUtcDateIso(utcDate: Date): string {
  const y = utcDate.getUTCFullYear();
  const m = pad2(utcDate.getUTCMonth() + 1);
  const d = pad2(utcDate.getUTCDate());
  return `${y}-${m}-${d}`;
}

export function getTodayHijriParts(now: Date = new Date()): HijriDateParts {
  return gregorianToHijriParts(toUtcNoonDate(now));
}

export function calculateHawlStatus(params: {
  startHijri?: string | null;
  startIso?: string | null;
  referenceDate?: Date;
}): HawlStatusSummary {
  const todayUtc = toUtcNoonDate(params.referenceDate || new Date());

  let parsedHijri = parseHijriDateInput(params.startHijri);
  let startUtc: Date | null = null;

  if (parsedHijri) {
    startUtc = hijriToGregorianUtcDate(parsedHijri);
  } else if (params.startIso) {
    const isoUtc = parseGregorianIsoToUtcNoon(params.startIso);
    if (isoUtc) {
      startUtc = isoUtc;
      parsedHijri = gregorianToHijriParts(isoUtc);
    }
  }

  if (!parsedHijri || !startUtc) {
    startUtc = todayUtc;
    parsedHijri = gregorianToHijriParts(startUtc);
  }

  const endUtc = new Date(startUtc.getTime() + HIJRI_HAWL_DAYS * MS_PER_DAY);
  const endParts = gregorianToHijriParts(endUtc);

  const rawElapsed = Math.floor((todayUtc.getTime() - startUtc.getTime()) / MS_PER_DAY);
  const elapsedDays = Math.max(0, rawElapsed);
  const remainingDays = Math.max(0, HIJRI_HAWL_DAYS - elapsedDays);
  const progressPct = Math.min(
    100,
    Math.max(0, Number(((elapsedDays / HIJRI_HAWL_DAYS) * 100).toFixed(1)))
  );
  const isHawlComplete = elapsedDays >= HIJRI_HAWL_DAYS;

  const statusTextAr = isHawlComplete ? 'الحول اكتمل' : `باقي ${remainingDays} يوم`;
  const statusTextEn = isHawlComplete ? 'Hawl Completed' : `${remainingDays} days remaining`;
  const statusTextFr = isHawlComplete ? 'Hawl complété' : `${remainingDays} jours restants`;

  return {
    startParts: parsedHijri,
    startHijriFormatted: formatHijriPartsAr(parsedHijri),
    startHijriKey: formatHijriKey(parsedHijri),
    startGregorianIso: formatUtcDateIso(startUtc),
    endParts,
    endHijriFormatted: formatHijriPartsAr(endParts),
    endHijriKey: formatHijriKey(endParts),
    endGregorianIso: formatUtcDateIso(endUtc),
    totalDays: HIJRI_HAWL_DAYS,
    elapsedDays,
    remainingDays,
    progressPct,
    isHawlComplete,
    statusTextAr,
    statusTextEn,
    statusTextFr
  };
}
