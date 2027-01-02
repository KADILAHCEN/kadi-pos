import { describe, expect, it } from 'vitest';
import {
  buildMoroccoCalculationParams,
  buildYearPrayerSchedule,
  DEFAULT_MOROCCO_CITY_ID,
  formatCountdownAr,
  getCityPrayerSchedule,
  getMoroccoCityById,
  getMsUntilNextCasablancaMidnight,
  getSefrouPrayerSchedule,
  MOROCCO_CITIES,
  PRE_ALERT_MINUTES,
  SEFROU_PRAYER_CONFIG
} from '../prayerTimes';
import { FAJR_ADHAN_VOICES, REGULAR_ADHAN_VOICES } from '../adhanAudio';

describe('Morocco prayer times calculator', () => {
  it('defaults to Sefrou and uses exact Awqaf Morocco angles, Maliki madhab, and adjustments (including sunrise -3m)', () => {
    expect(DEFAULT_MOROCCO_CITY_ID).toBe('sefrou');
    expect(MOROCCO_CITIES[0].id).toBe('sefrou');
    expect(MOROCCO_CITIES[0].nameAr).toBe('صفرو');
    expect(getMoroccoCityById('unknown-city').id).toBe('sefrou');
    expect(getMoroccoCityById('casablanca').nameAr).toBe('الدار البيضاء');

    expect(SEFROU_PRAYER_CONFIG.latitude).toBe(33.83186);
    expect(SEFROU_PRAYER_CONFIG.longitude).toBe(-4.828);
    expect(SEFROU_PRAYER_CONFIG.elevationMeters).toBe(809);
    expect(SEFROU_PRAYER_CONFIG.timezone).toBe('Africa/Casablanca');
    expect(SEFROU_PRAYER_CONFIG.sunriseAdjustmentMin).toBe(-3);
    expect(PRE_ALERT_MINUTES).toBe(5);

    const params = buildMoroccoCalculationParams();
    expect(params.fajrAngle).toBe(19);
    expect(params.ishaAngle).toBe(17);
    expect(params.madhab).toBe('shafi'); // shadow factor 1 (Maliki)
    expect(params.adjustments.sunrise).toBe(-3);
    expect(params.adjustments.dhuhr).toBe(5);
    expect(params.adjustments.maghrib).toBe(5);
  });

  it('returns all 5 daily prayers in chronological order with Sefrou Habous accuracy', () => {
    const schedule = getSefrouPrayerSchedule(new Date('2026-12-26T10:00:00Z'));
    expect(schedule.city.id).toBe('sefrou');
    expect(schedule.prayers).toHaveLength(5);
    expect(schedule.prayers.map((p) => p.key)).toEqual(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']);

    for (let i = 1; i < schedule.prayers.length; i++) {
      expect(schedule.prayers[i].time.getTime()).toBeGreaterThan(
        schedule.prayers[i - 1].time.getTime()
      );
    }

    // Dec 26 Sefrou 2026 (within ~2 min of official Habous Morocco schedule)
    const map = Object.fromEntries(schedule.prayers.map((p) => [p.key, p.timeFormatted]));
    expect(map.fajr).toBe('05:48');
    expect(map.dhuhr).toBe('12:25');
    expect(map.asr).toBe('14:59');
    expect(map.maghrib).toBe('17:22');
    expect(map.isha).toBe('18:42');

    // Exact minute alignment (zero seconds/ms drift)
    for (const p of schedule.prayers) {
      expect(p.time.getSeconds()).toBe(0);
      expect(p.time.getMilliseconds()).toBe(0);
    }

    // At 10:00 UTC (10:00 GMT+0), Fajr has passed and Dhuhr is next
    expect(schedule.prayers[0].isPassed).toBe(true);
    expect(schedule.prayers[1].isNext).toBe(true);
    expect(schedule.nextPrayer.key).toBe('dhuhr');
  });

  it('computes distinct accurate times for different Moroccan cities', () => {
    const date = new Date('2026-12-26T10:00:00Z');
    const sefrou = getCityPrayerSchedule('sefrou', date);
    const casablanca = getCityPrayerSchedule('casablanca', date);
    const oujda = getCityPrayerSchedule('oujda', date);

    const sMaghrib = sefrou.prayers.find((p) => p.key === 'maghrib')!.time.getTime();
    const cMaghrib = casablanca.prayers.find((p) => p.key === 'maghrib')!.time.getTime();
    const oMaghrib = oujda.prayers.find((p) => p.key === 'maghrib')!.time.getTime();

    // Oujda (east) has earlier Maghrib than Sefrou, which is earlier than Casablanca (west)
    expect(oMaghrib).toBeLessThan(sMaghrib);
    expect(sMaghrib).toBeLessThan(cMaghrib);
  });

  it('builds a full 365-day year schedule with per-day varying times', () => {
    const yearSchedule = buildYearPrayerSchedule('sefrou', 2026);
    expect(yearSchedule.cityId).toBe('sefrou');
    expect(yearSchedule.year).toBe(2026);
    expect(Object.keys(yearSchedule.days)).toHaveLength(365);

    const jan1 = yearSchedule.days['2026-01-01'];
    const jun21 = yearSchedule.days['2026-06-21'];
    expect(jan1).toBeDefined();
    expect(jun21).toBeDefined();
    expect(jan1.prayers.maghrib.timeFormatted).not.toBe(jun21.prayers.maghrib.timeFormatted);
    expect(jan1.prayers.fajr.timeFormatted).not.toBe(jun21.prayers.fajr.timeFormatted);
  });

  it('switches automatically for Africa/Casablanca Ramadan / DST rules', () => {
    const inRamadan = getSefrouPrayerSchedule(new Date('2026-02-20T10:00:00Z'));
    const inSummer = getSefrouPrayerSchedule(new Date('2026-06-21T10:00:00Z'));
    expect(inRamadan.timezoneLabel).toBe('GMT+0');
    expect(inSummer.timezoneLabel).toBe('GMT+1');
  });

  it('rolls over next prayer to tomorrow Fajr after Isha has passed and computes midnight delay', () => {
    const lateNight = getSefrouPrayerSchedule(new Date('2026-12-26T22:00:00Z'));
    expect(lateNight.prayers.every((p) => p.isPassed)).toBe(true);
    expect(lateNight.nextPrayer.key).toBe('fajr');
    expect(lateNight.nextPrayer.isTomorrow).toBe(true);
    expect(lateNight.nextPrayer.isFajr).toBe(true);

    const msToMidnight = getMsUntilNextCasablancaMidnight(new Date('2026-12-26T22:00:00Z'));
    expect(msToMidnight).toBeGreaterThan(0);
    expect(msToMidnight).toBeLessThanOrEqual(86_402_000);
  });

  it('formats Arabic countdown clearly and detects exact 5-minute warning window', () => {
    expect(formatCountdownAr('العصر', (1 * 60 + 20) * 60_000)).toBe('العصر بعد 1 ساعة و20 دقيقة');
    expect(formatCountdownAr('المغرب', 5 * 60_000)).toBe('المغرب بعد 5 دقائق');
    expect(formatCountdownAr('الفجر', 0)).toBe('الفجر الآن');

    const base = getSefrouPrayerSchedule(new Date('2026-12-26T10:00:00Z'));
    const asrTime = base.prayers.find((p) => p.key === 'asr')!.time.getTime();
    const fourMinBeforeAsr = getSefrouPrayerSchedule(new Date(asrTime - 4 * 60_000));
    expect(fourMinBeforeAsr.nextPrayer.key).toBe('asr');
    expect(fourMinBeforeAsr.inFiveMinWarningWindow).toBe(true);

    const eightMinBeforeAsr = getSefrouPrayerSchedule(new Date(asrTime - 8 * 60_000));
    expect(eightMinBeforeAsr.inFiveMinWarningWindow).toBe(false);
    expect(eightMinBeforeAsr.inTenMinWarningWindow).toBe(true);
  });

  it('provides all requested regular and dedicated Fajr voice options including custom phone MP3', () => {
    expect(REGULAR_ADHAN_VOICES.map((v) => v.id)).toEqual([
      'morocco',
      'makkah',
      'madinah',
      'short_alert',
      'silent',
      'custom'
    ]);
    expect(FAJR_ADHAN_VOICES.some((v) => v.id === 'fajr_makkah')).toBe(true);
    expect(FAJR_ADHAN_VOICES.some((v) => v.id === 'fajr_madinah')).toBe(true);
    expect(FAJR_ADHAN_VOICES.some((v) => v.id === 'custom')).toBe(true);
  });

  it('formats Moroccan Gregorian and Hijri date, rolls over at Maghrib (not midnight), and applies -1/0/+1 offset', () => {
    // Sunday 27 Dec 2026 before Maghrib (12:00 UTC)
    const beforeMaghrib = getSefrouPrayerSchedule(new Date('2026-12-27T12:00:00Z'));
    expect(beforeMaghrib.isAfterMaghrib).toBe(false);
    expect(beforeMaghrib.gregorianDateAr).toBe('الأحد 27 دجنبر 2026');
    expect(beforeMaghrib.hijriDateAr).toBe('17 رجب 1448');

    // Sunday 27 Dec 2026 1 minute after Maghrib -> Hijri advances to 18 Rajab 1448 while Gregorian stays Sunday 27
    const sunMaghribMs = beforeMaghrib.prayers.find((p) => p.key === 'maghrib')!.time.getTime();
    const afterMaghrib = getSefrouPrayerSchedule(new Date(sunMaghribMs + 60_000));
    expect(afterMaghrib.isAfterMaghrib).toBe(true);
    expect(afterMaghrib.gregorianDateAr).toBe('الأحد 27 دجنبر 2026');
    expect(afterMaghrib.hijriDateAr).toBe('18 رجب 1448');

    // Monday 28 Dec 2026 at 01:00 AM (after midnight, before Maghrib) -> Gregorian is Monday 28, Hijri STAYS 18 Rajab 1448
    const afterMidnight = getSefrouPrayerSchedule(new Date('2026-12-28T01:00:00Z'));
    expect(afterMidnight.isAfterMaghrib).toBe(false);
    expect(afterMidnight.gregorianDateAr).toBe('الإثنين 28 دجنبر 2026');
    expect(afterMidnight.hijriDateAr).toBe('18 رجب 1448');

    // Moon-sighting offset: -1 / +1
    expect(
      getSefrouPrayerSchedule(new Date('2026-12-27T12:00:00Z'), { hijriOffsetDays: -1 }).hijriDateAr
    ).toBe('16 رجب 1448');
    expect(
      getSefrouPrayerSchedule(new Date('2026-12-27T12:00:00Z'), { hijriOffsetDays: 1 }).hijriDateAr
    ).toBe('18 رجب 1448');
  });
});
