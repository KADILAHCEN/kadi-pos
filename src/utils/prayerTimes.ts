import { CalculationMethod, Coordinates, Madhab, PrayerTimes } from 'adhan';

export type PrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export const SEFROU_PRAYER_CONFIG = {
  cityNameAr: 'صفرو',
  cityNameFr: 'Sefrou',
  cityNameEn: 'Sefrou',
  countryAr: 'المغرب',
  latitude: 33.83186,
  longitude: -4.828,
  elevationMeters: 809,
  timezone: 'Africa/Casablanca',
  methodNameAr: 'وزارة الأوقاف المغربية (Morocco)',
  fajrAngle: 19,
  ishaAngle: 17,
  madhabNameAr: 'المذهب المالكي (shadow factor 1)',
  dhuhrAdjustmentMin: 5,
  maghribAdjustmentMin: 5
} as const;

export interface ComputedPrayerItem {
  key: PrayerKey;
  nameAr: string;
  nameFr: string;
  nameEn: string;
  time: Date;
  timeFormatted: string; // HH:mm in Africa/Casablanca
  isFajr: boolean;
  isPassed: boolean;
  isNext: boolean;
  isTomorrow?: boolean;
}

export interface SefrouPrayerSchedule {
  dateYmd: string; // YYYY-MM-DD in Africa/Casablanca
  gregorianDateAr: string; // e.g. الأحد 27 دجنبر 2026
  hijriDateAr: string; // e.g. 17 رجب 1448
  isAfterMaghrib: boolean;
  hijriOffsetDays: number;
  timezoneLabel: string; // e.g. GMT+0 or GMT+1
  sunriseFormatted: string;
  prayers: ComputedPrayerItem[];
  nextPrayer: ComputedPrayerItem;
  msUntilNext: number;
  minutesUntilNext: number;
  countdownTextAr: string;
  countdownTextFr: string;
  countdownTextEn: string;
  inTenMinWarningWindow: boolean;
}

const ARABIC_WEEKDAYS = [
  'الأحد',
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت'
];

const MOROCCAN_GREGORIAN_MONTHS = [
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

const HIJRI_MONTHS_AR = [
  'محرم',
  'صفر',
  'ربيع الأول',
  'ربيع الثاني',
  'جمادى الأولى',
  'جمادى الثانية',
  'رجب',
  'شعبان',
  'رمضان',
  'شوال',
  'ذو القعدة',
  'ذو الحجة'
];

const PRAYER_META: Array<{
  key: PrayerKey;
  nameAr: string;
  nameFr: string;
  nameEn: string;
}> = [
  { key: 'fajr', nameAr: 'الفجر', nameFr: 'Fajr', nameEn: 'Fajr' },
  { key: 'dhuhr', nameAr: 'الظهر', nameFr: 'Dhuhr', nameEn: 'Dhuhr' },
  { key: 'asr', nameAr: 'العصر', nameFr: 'Asr', nameEn: 'Asr' },
  { key: 'maghrib', nameAr: 'المغرب', nameFr: 'Maghrib', nameEn: 'Maghrib' },
  { key: 'isha', nameAr: 'العشاء', nameFr: 'Isha', nameEn: 'Isha' }
];

/**
 * Extract year, month (1-12), day (1-31) in Africa/Casablanca timezone
 * so calculations are accurate even if the device's system timezone differs.
 */
export function getCasablancaDateParts(date: Date): {
  year: number;
  month: number;
  day: number;
  dateYmd: string;
} {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: SEFROU_PRAYER_CONFIG.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);

  const year = Number(parts.find((p) => p.type === 'year')?.value || date.getUTCFullYear());
  const month = Number(parts.find((p) => p.type === 'month')?.value || date.getUTCMonth() + 1);
  const day = Number(parts.find((p) => p.type === 'day')?.value || date.getUTCDate());
  const dateYmd = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { year, month, day, dateYmd };
}

export function formatTimeCasablanca(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: SEFROU_PRAYER_CONFIG.timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(date);
}

export function getCasablancaTimezoneLabel(date: Date): string {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: SEFROU_PRAYER_CONFIG.timezone,
      timeZoneName: 'shortOffset'
    }).formatToParts(date);
    return parts.find((p) => p.type === 'timeZoneName')?.value || 'GMT';
  } catch {
    return 'GMT';
  }
}

/**
 * Build official Moroccan Ministry of Awqaf parameters via `adhan`.
 * Note: `adhan` does not expose a built-in `CalculationMethod.Morocco()` preset,
 * so we configure `CalculationMethod.Other()` with Morocco's exact parameters:
 * - Fajr angle: 19°
 * - Isha angle: 17°
 * - Asr Madhab: Maliki (shadow factor 1 = Madhab.Shafi)
 * - Adjustments: Dhuhr +5 min, Maghrib +5 min after sunset
 *   (Morocco's official +5m Maghrib precaution already accounts for Sefrou's 809m elevation).
 */
export function buildMoroccoCalculationParams() {
  const params = CalculationMethod.Other();
  params.fajrAngle = SEFROU_PRAYER_CONFIG.fajrAngle;
  params.ishaAngle = SEFROU_PRAYER_CONFIG.ishaAngle;
  params.madhab = Madhab.Shafi; // shadow factor = 1 (Maliki / Shafi / Hanbali)
  params.adjustments.dhuhr = SEFROU_PRAYER_CONFIG.dhuhrAdjustmentMin;
  params.adjustments.maghrib = SEFROU_PRAYER_CONFIG.maghribAdjustmentMin;
  return params;
}

export function computeRawPrayerTimesForYmd(year: number, month: number, day: number): PrayerTimes {
  const coords = new Coordinates(SEFROU_PRAYER_CONFIG.latitude, SEFROU_PRAYER_CONFIG.longitude);
  const params = buildMoroccoCalculationParams();
  // Use local noon-equivalent date so adhan resolves the exact calendar day without DST slip
  const targetDate = new Date(year, month - 1, day, 12, 0, 0);
  return new PrayerTimes(coords, targetDate, params);
}

export function formatCountdownAr(prayerNameAr: string, diffMs: number): string {
  if (diffMs <= 0) return `${prayerNameAr} الآن`;
  const totalMinutes = Math.max(1, Math.ceil(diffMs / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) {
    return `${prayerNameAr} بعد ${minutes} ${minutes === 1 ? 'دقيقة' : minutes === 2 ? 'دقيقتين' : minutes <= 10 ? 'دقائق' : 'دقيقة'}`;
  }
  const hourPart =
    hours === 1
      ? '1 ساعة'
      : hours === 2
      ? 'ساعتين'
      : `${hours} ${hours <= 10 ? 'ساعات' : 'ساعة'}`;
  if (minutes === 0) {
    return `${prayerNameAr} بعد ${hourPart}`;
  }
  return `${prayerNameAr} بعد ${hourPart} و${minutes} دقيقة`;
}

export function formatCountdownEn(prayerName: string, diffMs: number): string {
  if (diffMs <= 0) return `${prayerName} now`;
  const totalMinutes = Math.max(1, Math.ceil(diffMs / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${prayerName} in ${minutes}m`;
  if (minutes === 0) return `${prayerName} in ${hours}h`;
  return `${prayerName} in ${hours}h ${minutes}m`;
}

export function formatGregorianDateMaAr(year: number, month: number, day: number): string {
  const utcNoon = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const weekday = ARABIC_WEEKDAYS[utcNoon.getUTCDay()] || '';
  const monthName = MOROCCAN_GREGORIAN_MONTHS[month - 1] || String(month);
  return `${weekday} ${day} ${monthName} ${year}`;
}

export function formatHijriDateMaAr(
  year: number,
  month: number,
  day: number,
  isAfterMaghrib: boolean,
  hijriOffsetDays = 0
): string {
  const clampedOffset = Math.max(-2, Math.min(2, Math.round(hijriOffsetDays || 0)));
  const dayShift = (isAfterMaghrib ? 1 : 0) + clampedOffset;
  const effectiveDate = new Date(Date.UTC(year, month - 1, day + dayShift, 12, 0, 0));

  let hDay = 0;
  let hMonth = 0;
  let hYear = 0;

  try {
    const parts = new Intl.DateTimeFormat('en-u-ca-islamic-civil', {
      timeZone: 'UTC',
      day: 'numeric',
      month: 'numeric',
      year: 'numeric'
    }).formatToParts(effectiveDate);
    hDay = Number(parts.find((p) => p.type === 'day')?.value || 0);
    hMonth = Number(parts.find((p) => p.type === 'month')?.value || 0);
    hYear = Number(parts.find((p) => p.type === 'year')?.value || 0);
  } catch {
    // Fallback if runtime lacks islamic-civil calendar support
    const fallback = new Intl.DateTimeFormat('en-u-ca-islamic', {
      timeZone: 'UTC',
      day: 'numeric',
      month: 'numeric',
      year: 'numeric'
    }).formatToParts(effectiveDate);
    hDay = Number(fallback.find((p) => p.type === 'day')?.value || 0);
    hMonth = Number(fallback.find((p) => p.type === 'month')?.value || 0);
    hYear = Number(fallback.find((p) => p.type === 'year')?.value || 0);
  }

  const hMonthName = HIJRI_MONTHS_AR[hMonth - 1] || String(hMonth);
  return `${hDay} ${hMonthName} ${hYear}`;
}

/**
 * Compute full 5-prayer schedule for Sefrou, Morocco for the given instant `now`
 * completely offline using `adhan` + `Africa/Casablanca` timezone rules (auto Ramadan DST).
 * Hijri date advances at Maghrib prayer time (NOT midnight) + optional moon-sighting offset.
 */
export function getSefrouPrayerSchedule(
  now: Date = new Date(),
  options?: { hijriOffsetDays?: number }
): SefrouPrayerSchedule {
  const hijriOffsetDays = Math.max(-2, Math.min(2, Math.round(options?.hijriOffsetDays || 0)));
  const { year, month, day, dateYmd } = getCasablancaDateParts(now);
  const todayTimes = computeRawPrayerTimesForYmd(year, month, day);
  const nowMs = now.getTime();
  const isAfterMaghrib = nowMs >= todayTimes.maghrib.getTime();
  const gregorianDateAr = formatGregorianDateMaAr(year, month, day);
  const hijriDateAr = formatHijriDateMaAr(year, month, day, isAfterMaghrib, hijriOffsetDays);

  const rawItems: Array<Omit<ComputedPrayerItem, 'isPassed' | 'isNext'>> = PRAYER_META.map((meta) => {
    const time = todayTimes[meta.key];
    return {
      ...meta,
      time,
      timeFormatted: formatTimeCasablanca(time),
      isFajr: meta.key === 'fajr'
    };
  });

  // Find first prayer whose time is strictly after `now`
  const nextIndex = rawItems.findIndex((item) => item.time.getTime() > nowMs);

  const prayers: ComputedPrayerItem[] = rawItems.map((item, idx) => ({
    ...item,
    isPassed: nextIndex === -1 ? true : idx < nextIndex,
    isNext: idx === nextIndex
  }));

  let nextPrayer: ComputedPrayerItem;
  if (nextIndex !== -1) {
    nextPrayer = prayers[nextIndex];
  } else {
    // All 5 prayers passed today -> next prayer is tomorrow's Fajr
    const tomorrowUtc = new Date(Date.UTC(year, month - 1, day + 1, 12, 0, 0));
    const tomorrowParts = getCasablancaDateParts(tomorrowUtc);
    const tomorrowTimes = computeRawPrayerTimesForYmd(
      tomorrowParts.year,
      tomorrowParts.month,
      tomorrowParts.day
    );
    const fajrTime = tomorrowTimes.fajr;
    nextPrayer = {
      key: 'fajr',
      nameAr: 'الفجر',
      nameFr: 'Fajr',
      nameEn: 'Fajr',
      time: fajrTime,
      timeFormatted: formatTimeCasablanca(fajrTime),
      isFajr: true,
      isPassed: false,
      isNext: true,
      isTomorrow: true
    };
  }

  const msUntilNext = Math.max(0, nextPrayer.time.getTime() - nowMs);
  const minutesUntilNext = Math.max(0, Math.ceil(msUntilNext / 60_000));

  return {
    dateYmd,
    gregorianDateAr,
    hijriDateAr,
    isAfterMaghrib,
    hijriOffsetDays,
    timezoneLabel: getCasablancaTimezoneLabel(now),
    sunriseFormatted: formatTimeCasablanca(todayTimes.sunrise),
    prayers,
    nextPrayer,
    msUntilNext,
    minutesUntilNext,
    countdownTextAr: formatCountdownAr(nextPrayer.nameAr, msUntilNext),
    countdownTextFr: formatCountdownEn(nextPrayer.nameFr, msUntilNext),
    countdownTextEn: formatCountdownEn(nextPrayer.nameEn, msUntilNext),
    inTenMinWarningWindow: msUntilNext > 0 && msUntilNext <= 10 * 60_000
  };
}
