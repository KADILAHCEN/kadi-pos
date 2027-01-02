import { CalculationMethod, Coordinates, Madhab, PrayerTimes } from 'adhan';

export type PrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export interface MoroccoCity {
  id: string;
  nameAr: string;
  nameFr: string;
  latitude: number;
  longitude: number;
  elevationMeters?: number;
}

export const DEFAULT_MOROCCO_CITY_ID = 'sefrou';

export const MOROCCO_CITIES: MoroccoCity[] = [
  { id: 'sefrou', nameAr: 'صفرو', nameFr: 'Sefrou', latitude: 33.83186, longitude: -4.828, elevationMeters: 809 },
  { id: 'fes', nameAr: 'فاس', nameFr: 'Fès', latitude: 34.0331, longitude: -5.0003, elevationMeters: 410 },
  { id: 'meknes', nameAr: 'مكناس', nameFr: 'Meknès', latitude: 33.8935, longitude: -5.5473, elevationMeters: 552 },
  { id: 'rabat', nameAr: 'الرباط', nameFr: 'Rabat', latitude: 34.0209, longitude: -6.8416, elevationMeters: 42 },
  { id: 'sale', nameAr: 'سلا', nameFr: 'Salé', latitude: 34.0389, longitude: -6.8166, elevationMeters: 30 },
  { id: 'temara', nameAr: 'تمارة', nameFr: 'Témara', latitude: 33.9287, longitude: -6.9066, elevationMeters: 40 },
  { id: 'casablanca', nameAr: 'الدار البيضاء', nameFr: 'Casablanca', latitude: 33.5731, longitude: -7.5898, elevationMeters: 27 },
  { id: 'mohammedia', nameAr: 'المحمدية', nameFr: 'Mohammedia', latitude: 33.6866, longitude: -7.3829, elevationMeters: 15 },
  { id: 'marrakech', nameAr: 'مراكش', nameFr: 'Marrakech', latitude: 31.6295, longitude: -7.9811, elevationMeters: 466 },
  { id: 'tangier', nameAr: 'طنجة', nameFr: 'Tanger', latitude: 35.7595, longitude: -5.834, elevationMeters: 20 },
  { id: 'tetouan', nameAr: 'تطوان', nameFr: 'Tétouan', latitude: 35.5785, longitude: -5.3684, elevationMeters: 90 },
  { id: 'al_hoceima', nameAr: 'الحسيمة', nameFr: 'Al Hoceïma', latitude: 35.2517, longitude: -3.9372, elevationMeters: 55 },
  { id: 'chefchaouen', nameAr: 'شفشاون', nameFr: 'Chefchaouen', latitude: 35.1688, longitude: -5.2636, elevationMeters: 600 },
  { id: 'larache', nameAr: 'العرائش', nameFr: 'Larache', latitude: 35.1932, longitude: -6.1557, elevationMeters: 25 },
  { id: 'ksar_el_kebir', nameAr: 'القصر الكبير', nameFr: 'Ksar El Kébir', latitude: 35.0017, longitude: -5.9053, elevationMeters: 22 },
  { id: 'kenitra', nameAr: 'القنيطرة', nameFr: 'Kénitra', latitude: 34.261, longitude: -6.5802, elevationMeters: 14 },
  { id: 'oujda', nameAr: 'وجدة', nameFr: 'Oujda', latitude: 34.6814, longitude: -1.9086, elevationMeters: 550 },
  { id: 'nador', nameAr: 'الناظور', nameFr: 'Nador', latitude: 35.1681, longitude: -2.9335, elevationMeters: 40 },
  { id: 'berkane', nameAr: 'بركان', nameFr: 'Berkane', latitude: 34.92, longitude: -2.32, elevationMeters: 180 },
  { id: 'taza', nameAr: 'تازة', nameFr: 'Taza', latitude: 34.21, longitude: -4.01, elevationMeters: 550 },
  { id: 'taounate', nameAr: 'تاونات', nameFr: 'Taounate', latitude: 34.5359, longitude: -4.6401, elevationMeters: 600 },
  { id: 'boulemane', nameAr: 'بولمان', nameFr: 'Boulemane', latitude: 33.3625, longitude: -4.7303, elevationMeters: 1900 },
  { id: 'ifrane', nameAr: 'إفران', nameFr: 'Ifrane', latitude: 33.5228, longitude: -5.111, elevationMeters: 1665 },
  { id: 'azrou', nameAr: 'أزرو', nameFr: 'Azrou', latitude: 33.4344, longitude: -5.2213, elevationMeters: 1250 },
  { id: 'khenifra', nameAr: 'خنيفرة', nameFr: 'Khénifra', latitude: 32.9394, longitude: -5.6675, elevationMeters: 860 },
  { id: 'beni_mellal', nameAr: 'بني ملال', nameFr: 'Béni Mellal', latitude: 32.3373, longitude: -6.3498, elevationMeters: 625 },
  { id: 'khouribga', nameAr: 'خريبكة', nameFr: 'Khouribga', latitude: 32.8811, longitude: -6.9063, elevationMeters: 800 },
  { id: 'khemisset', nameAr: 'الخميسات', nameFr: 'Khémisset', latitude: 33.824, longitude: -6.0663, elevationMeters: 400 },
  { id: 'sidi_kacem', nameAr: 'سيدي قاسم', nameFr: 'Sidi Kacem', latitude: 34.2215, longitude: -5.7077, elevationMeters: 65 },
  { id: 'settat', nameAr: 'سطات', nameFr: 'Settat', latitude: 33.001, longitude: -7.6166, elevationMeters: 370 },
  { id: 'berrechid', nameAr: 'برشيد', nameFr: 'Berrechid', latitude: 33.2655, longitude: -7.5875, elevationMeters: 220 },
  { id: 'el_jadida', nameAr: 'الجديدة', nameFr: 'El Jadida', latitude: 33.2316, longitude: -8.5007, elevationMeters: 15 },
  { id: 'safi', nameAr: 'آسفي', nameFr: 'Safi', latitude: 32.2994, longitude: -9.2372, elevationMeters: 45 },
  { id: 'essaouira', nameAr: 'الصويرة', nameFr: 'Essaouira', latitude: 31.5085, longitude: -9.7595, elevationMeters: 10 },
  { id: 'ben_guerir', nameAr: 'بن جرير', nameFr: 'Ben Guerir', latitude: 32.23, longitude: -7.95, elevationMeters: 450 },
  { id: 'kelaa_sraghna', nameAr: 'قلعة السراغنة', nameFr: 'El Kelaâ des Sraghna', latitude: 32.0481, longitude: -7.4083, elevationMeters: 465 },
  { id: 'agadir', nameAr: 'أكادير', nameFr: 'Agadir', latitude: 30.4278, longitude: -9.5981, elevationMeters: 23 },
  { id: 'inezgane', nameAr: 'إنزكان', nameFr: 'Inezgane', latitude: 30.3554, longitude: -9.5364, elevationMeters: 20 },
  { id: 'tiznit', nameAr: 'تيزنيت', nameFr: 'Tiznit', latitude: 29.6974, longitude: -9.7316, elevationMeters: 225 },
  { id: 'taroudant', nameAr: 'تارودانت', nameFr: 'Taroudant', latitude: 30.4703, longitude: -8.877, elevationMeters: 255 },
  { id: 'ouarzazate', nameAr: 'ورزازات', nameFr: 'Ouarzazate', latitude: 30.9335, longitude: -6.937, elevationMeters: 1160 },
  { id: 'errachidia', nameAr: 'الرشيدية', nameFr: 'Errachidia', latitude: 31.9314, longitude: -4.4244, elevationMeters: 1009 },
  { id: 'midelt', nameAr: 'ميدلت', nameFr: 'Midelt', latitude: 32.6852, longitude: -4.7451, elevationMeters: 1508 },
  { id: 'zagora', nameAr: 'زاكورة', nameFr: 'Zagora', latitude: 30.3324, longitude: -5.8384, elevationMeters: 725 },
  { id: 'guelmim', nameAr: 'كلميم', nameFr: 'Guelmim', latitude: 28.987, longitude: -10.0574, elevationMeters: 300 },
  { id: 'laayoune', nameAr: 'العيون', nameFr: 'Laâyoune', latitude: 27.1536, longitude: -13.2033, elevationMeters: 65 },
  { id: 'dakhla', nameAr: 'الداخلة', nameFr: 'Dakhla', latitude: 23.6848, longitude: -15.957, elevationMeters: 11 }
];

export function getMoroccoCityById(cityId?: string | null): MoroccoCity {
  if (cityId) {
    const found = MOROCCO_CITIES.find((c) => c.id === cityId);
    if (found) return found;
  }
  return MOROCCO_CITIES[0]; // Default: صفرو (Sefrou)
}

export const SEFROU_PRAYER_CONFIG = {
  cityId: DEFAULT_MOROCCO_CITY_ID,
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
  sunriseAdjustmentMin: -3,
  dhuhrAdjustmentMin: 5,
  maghribAdjustmentMin: 5,
  preAlertMinutes: 5
} as const;

export const PRE_ALERT_MINUTES = 5;
const YEAR_CACHE_STORAGE_KEY = 'kadi_prayer_year_schedule_v1';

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

export interface YearDayPrayerTimes {
  dateYmd: string;
  sunriseMs: number;
  sunriseFormatted: string;
  prayers: Record<PrayerKey, { timeMs: number; timeFormatted: string }>;
}

export interface YearPrayerSchedule {
  year: number;
  cityId: string;
  generatedAt: string;
  days: Record<string, YearDayPrayerTimes>;
}

export interface SefrouPrayerSchedule {
  city: MoroccoCity;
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
  inFiveMinWarningWindow: boolean;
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
 * Computes exact milliseconds until the next 00:00:01 in Africa/Casablanca
 * so UI and scheduler transition automatically at midnight.
 */
export function getMsUntilNextCasablancaMidnight(now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: SEFROU_PRAYER_CONFIG.timezone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).formatToParts(now);

  const h = Number(parts.find((p) => p.type === 'hour')?.value || 0) % 24;
  const m = Number(parts.find((p) => p.type === 'minute')?.value || 0);
  const s = Number(parts.find((p) => p.type === 'second')?.value || 0);
  const elapsedSec = h * 3600 + m * 60 + s;
  const remainingSec = Math.max(1, 86_400 - elapsedSec);
  return remainingSec * 1000 + 1500;
}

/**
 * Build official Moroccan Ministry of Awqaf parameters via `adhan`:
 * - Fajr angle: 19°
 * - Isha angle: 17°
 * - Asr Madhab: Maliki (shadow factor 1 = Madhab.Shafi)
 * - Adjustments: Sunrise -3 min, Dhuhr +5 min, Maghrib +5 min
 */
export function buildMoroccoCalculationParams() {
  const params = CalculationMethod.Other();
  params.fajrAngle = SEFROU_PRAYER_CONFIG.fajrAngle;
  params.ishaAngle = SEFROU_PRAYER_CONFIG.ishaAngle;
  params.madhab = Madhab.Shafi; // shadow factor = 1 (Maliki / Shafi / Hanbali)
  params.adjustments.sunrise = SEFROU_PRAYER_CONFIG.sunriseAdjustmentMin;
  params.adjustments.dhuhr = SEFROU_PRAYER_CONFIG.dhuhrAdjustmentMin;
  params.adjustments.maghrib = SEFROU_PRAYER_CONFIG.maghribAdjustmentMin;
  return params;
}

export function computeRawPrayerTimesForYmd(
  year: number,
  month: number,
  day: number,
  cityIdOrCity: string | MoroccoCity = DEFAULT_MOROCCO_CITY_ID
): PrayerTimes {
  const city = typeof cityIdOrCity === 'string' ? getMoroccoCityById(cityIdOrCity) : cityIdOrCity;
  const coords = new Coordinates(city.latitude, city.longitude);
  const params = buildMoroccoCalculationParams();
  // Use UTC-anchored noon date so adhan resolves the exact calendar day without DST slip
  const targetDate = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  return new PrayerTimes(coords, targetDate, params);
}

function buildDayEntry(year: number, month: number, day: number, city: MoroccoCity): YearDayPrayerTimes {
  const raw = computeRawPrayerTimesForYmd(year, month, day, city);
  const dateYmd = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return {
    dateYmd,
    sunriseMs: raw.sunrise.getTime(),
    sunriseFormatted: formatTimeCasablanca(raw.sunrise),
    prayers: {
      fajr: { timeMs: raw.fajr.getTime(), timeFormatted: formatTimeCasablanca(raw.fajr) },
      dhuhr: { timeMs: raw.dhuhr.getTime(), timeFormatted: formatTimeCasablanca(raw.dhuhr) },
      asr: { timeMs: raw.asr.getTime(), timeFormatted: formatTimeCasablanca(raw.asr) },
      maghrib: { timeMs: raw.maghrib.getTime(), timeFormatted: formatTimeCasablanca(raw.maghrib) },
      isha: { timeMs: raw.isha.getTime(), timeFormatted: formatTimeCasablanca(raw.isha) }
    }
  };
}

/**
 * Computes the complete 365/366-day prayer schedule for the given Moroccan city and year.
 */
export function buildYearPrayerSchedule(
  cityIdOrCity: string | MoroccoCity,
  year: number
): YearPrayerSchedule {
  const city = typeof cityIdOrCity === 'string' ? getMoroccoCityById(cityIdOrCity) : cityIdOrCity;
  const days: Record<string, YearDayPrayerTimes> = {};
  const cursor = new Date(Date.UTC(year, 0, 1, 12, 0, 0));
  while (cursor.getUTCFullYear() === year) {
    const y = cursor.getUTCFullYear();
    const m = cursor.getUTCMonth() + 1;
    const d = cursor.getUTCDate();
    const entry = buildDayEntry(y, m, d, city);
    days[entry.dateYmd] = entry;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return {
    year,
    cityId: city.id,
    generatedAt: new Date().toISOString(),
    days
  };
}

let inMemoryYearCache: YearPrayerSchedule | null = null;

/**
 * Returns the cached full-year prayer schedule for `cityId` and `year`,
 * building and persisting it locally if missing or after city/year change.
 */
export function getOrBuildYearPrayerSchedule(
  cityId: string = DEFAULT_MOROCCO_CITY_ID,
  year: number = getCasablancaDateParts(new Date()).year
): YearPrayerSchedule {
  const city = getMoroccoCityById(cityId);
  if (inMemoryYearCache && inMemoryYearCache.cityId === city.id && inMemoryYearCache.year === year) {
    return inMemoryYearCache;
  }

  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(YEAR_CACHE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as YearPrayerSchedule;
        if (
          parsed &&
          parsed.cityId === city.id &&
          parsed.year === year &&
          parsed.days &&
          Object.keys(parsed.days).length >= 365
        ) {
          inMemoryYearCache = parsed;
          return parsed;
        }
      }
    } catch {
      // ignore corrupted cache and rebuild
    }
  }

  const built = buildYearPrayerSchedule(city, year);
  inMemoryYearCache = built;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(YEAR_CACHE_STORAGE_KEY, JSON.stringify(built));
    } catch {
      // ignore quota failures; in-memory cache remains active
    }
  }
  return built;
}

/**
 * Reads the exact prayer times for a specific calendar day from the full-year cache.
 */
export function getDailyPrayerTimesFromYear(
  cityId: string,
  year: number,
  month: number,
  day: number
): YearDayPrayerTimes {
  const city = getMoroccoCityById(cityId);
  const dateYmd = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const schedule = getOrBuildYearPrayerSchedule(city.id, year);
  return schedule.days[dateYmd] || buildDayEntry(year, month, day, city);
}

export function clearPrayerYearScheduleCache(): void {
  inMemoryYearCache = null;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(YEAR_CACHE_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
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
 * Compute full 5-prayer schedule for any Moroccan city from its cached full-year schedule,
 * completely offline using Moroccan Ministry of Awqaf parameters + Africa/Casablanca timezone.
 * Hijri date advances at Maghrib prayer time (NOT midnight) + optional moon-sighting offset.
 */
export function getCityPrayerSchedule(
  cityIdOrCity: string | MoroccoCity = DEFAULT_MOROCCO_CITY_ID,
  now: Date = new Date(),
  options?: { hijriOffsetDays?: number }
): SefrouPrayerSchedule {
  const city = typeof cityIdOrCity === 'string' ? getMoroccoCityById(cityIdOrCity) : cityIdOrCity;
  const hijriOffsetDays = Math.max(-2, Math.min(2, Math.round(options?.hijriOffsetDays || 0)));
  const { year, month, day, dateYmd } = getCasablancaDateParts(now);
  const dayTimes = getDailyPrayerTimesFromYear(city.id, year, month, day);
  const nowMs = now.getTime();
  const isAfterMaghrib = nowMs >= dayTimes.prayers.maghrib.timeMs;
  const gregorianDateAr = formatGregorianDateMaAr(year, month, day);
  const hijriDateAr = formatHijriDateMaAr(year, month, day, isAfterMaghrib, hijriOffsetDays);

  const rawItems: Array<Omit<ComputedPrayerItem, 'isPassed' | 'isNext'>> = PRAYER_META.map((meta) => {
    const slot = dayTimes.prayers[meta.key];
    return {
      ...meta,
      time: new Date(slot.timeMs),
      timeFormatted: slot.timeFormatted,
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
    // All 5 prayers passed today -> next prayer is tomorrow's Fajr from the year schedule
    const tomorrowUtc = new Date(Date.UTC(year, month - 1, day + 1, 12, 0, 0));
    const tomorrowParts = getCasablancaDateParts(tomorrowUtc);
    const tomorrowDayTimes = getDailyPrayerTimesFromYear(
      city.id,
      tomorrowParts.year,
      tomorrowParts.month,
      tomorrowParts.day
    );
    const fajrSlot = tomorrowDayTimes.prayers.fajr;
    nextPrayer = {
      key: 'fajr',
      nameAr: 'الفجر',
      nameFr: 'Fajr',
      nameEn: 'Fajr',
      time: new Date(fajrSlot.timeMs),
      timeFormatted: fajrSlot.timeFormatted,
      isFajr: true,
      isPassed: false,
      isNext: true,
      isTomorrow: true
    };
  }

  const msUntilNext = Math.max(0, nextPrayer.time.getTime() - nowMs);
  const minutesUntilNext = Math.max(0, Math.ceil(msUntilNext / 60_000));

  return {
    city,
    dateYmd,
    gregorianDateAr,
    hijriDateAr,
    isAfterMaghrib,
    hijriOffsetDays,
    timezoneLabel: getCasablancaTimezoneLabel(now),
    sunriseFormatted: dayTimes.sunriseFormatted,
    prayers,
    nextPrayer,
    msUntilNext,
    minutesUntilNext,
    countdownTextAr: formatCountdownAr(nextPrayer.nameAr, msUntilNext),
    countdownTextFr: formatCountdownEn(nextPrayer.nameFr, msUntilNext),
    countdownTextEn: formatCountdownEn(nextPrayer.nameEn, msUntilNext),
    inFiveMinWarningWindow: msUntilNext > 0 && msUntilNext <= PRE_ALERT_MINUTES * 60_000,
    inTenMinWarningWindow: msUntilNext > 0 && msUntilNext <= 10 * 60_000
  };
}

/**
 * Backwards-compatible wrapper defaulting to Sefrou, Morocco.
 */
export function getSefrouPrayerSchedule(
  now: Date = new Date(),
  options?: { hijriOffsetDays?: number }
): SefrouPrayerSchedule {
  return getCityPrayerSchedule(DEFAULT_MOROCCO_CITY_ID, now, options);
}
