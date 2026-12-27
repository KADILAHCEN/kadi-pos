import { describe, expect, it } from 'vitest';
import {
  buildMoroccoCalculationParams,
  formatCountdownAr,
  getSefrouPrayerSchedule,
  SEFROU_PRAYER_CONFIG
} from '../prayerTimes';
import { FAJR_ADHAN_VOICES, REGULAR_ADHAN_VOICES } from '../adhanAudio';

describe('Sefrou Morocco prayer times calculator', () => {
  it('uses exact requested Sefrou coordinates, angles, madhab, and adjustments', () => {
    expect(SEFROU_PRAYER_CONFIG.latitude).toBe(33.83186);
    expect(SEFROU_PRAYER_CONFIG.longitude).toBe(-4.828);
    expect(SEFROU_PRAYER_CONFIG.elevationMeters).toBe(809);
    expect(SEFROU_PRAYER_CONFIG.timezone).toBe('Africa/Casablanca');

    const params = buildMoroccoCalculationParams();
    expect(params.fajrAngle).toBe(19);
    expect(params.ishaAngle).toBe(17);
    expect(params.madhab).toBe('shafi'); // shadow factor 1 (Maliki)
    expect(params.adjustments.dhuhr).toBe(5);
    expect(params.adjustments.maghrib).toBe(5);
  });

  it('returns all 5 daily prayers in chronological order with Sefrou Habous accuracy', () => {
    const schedule = getSefrouPrayerSchedule(new Date('2026-12-26T10:00:00Z'));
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

    // At 10:00 UTC (10:00 GMT+0), Fajr has passed and Dhuhr is next
    expect(schedule.prayers[0].isPassed).toBe(true);
    expect(schedule.prayers[1].isNext).toBe(true);
    expect(schedule.nextPrayer.key).toBe('dhuhr');
  });

  it('switches automatically for Africa/Casablanca Ramadan / DST rules', () => {
    const inRamadan = getSefrouPrayerSchedule(new Date('2026-02-20T10:00:00Z'));
    const inSummer = getSefrouPrayerSchedule(new Date('2026-06-21T10:00:00Z'));
    expect(inRamadan.timezoneLabel).toBe('GMT+0');
    expect(inSummer.timezoneLabel).toBe('GMT+1');
  });

  it('rolls over next prayer to tomorrow Fajr after Isha has passed', () => {
    const lateNight = getSefrouPrayerSchedule(new Date('2026-12-26T22:00:00Z'));
    expect(lateNight.prayers.every((p) => p.isPassed)).toBe(true);
    expect(lateNight.nextPrayer.key).toBe('fajr');
    expect(lateNight.nextPrayer.isTomorrow).toBe(true);
    expect(lateNight.nextPrayer.isFajr).toBe(true);
  });

  it('formats Arabic countdown clearly and detects 10-minute warning window', () => {
    expect(formatCountdownAr('العصر', (1 * 60 + 20) * 60_000)).toBe('العصر بعد 1 ساعة و20 دقيقة');
    expect(formatCountdownAr('المغرب', 10 * 60_000)).toBe('المغرب بعد 10 دقائق');
    expect(formatCountdownAr('الفجر', 0)).toBe('الفجر الآن');

    const base = getSefrouPrayerSchedule(new Date('2026-12-26T10:00:00Z'));
    const asrTime = base.prayers.find((p) => p.key === 'asr')!.time.getTime();
    const eightMinBeforeAsr = getSefrouPrayerSchedule(new Date(asrTime - 8 * 60_000));
    expect(eightMinBeforeAsr.nextPrayer.key).toBe('asr');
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
