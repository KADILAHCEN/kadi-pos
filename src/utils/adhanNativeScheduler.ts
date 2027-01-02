import { Capacitor, registerPlugin } from '@capacitor/core';
import { LocalNotifications, type ScheduleOptions } from '@capacitor/local-notifications';
import type { PrayerSettings } from './adhanAudio';
import {
  getCasablancaDateParts,
  getCityPrayerSchedule,
  getDailyPrayerTimesFromYear,
  getMoroccoCityById,
  PRE_ALERT_MINUTES
} from './prayerTimes';

const PRAYER_NOTIF_CHANNEL_ID = 'kadi_adhan_pre_alert_v3';
const LEGACY_PRAYER_NOTIF_CHANNEL_IDS = ['kadi_adhan_alerts', 'kadi_adhan_alerts_v2'];
const PRAYER_NOTIF_ID_BASE = 14000;
const PRAYER_NOTIF_ID_MAX = 14990;
const YEAR_SYNC_SIG_KEY = 'kadi_prayer_year_synced_sig_v2';
const YEAR_SCHEDULE_DAYS = 365;
const LOCAL_NOTIF_DAYS = 14;

interface NativeAlarmPayload {
  id: number;
  atMs: number;
  title: string;
  body: string;
  voice: string;
  kind: 'adhan' | 'pre_alert';
  volume: number;
}

export interface NativeAdhanBackgroundStatus {
  isNativeAndroid: boolean;
  notificationGranted: boolean;
  exactAlarmAllowed: boolean;
  batteryOptimizationIgnored: boolean;
}

export interface NativeTestAdhanResult {
  ok: boolean;
  triggerAtMs?: number;
  usedExactAlarm?: boolean;
  voice?: string;
  reason?: 'not_native' | 'permission_denied' | 'failed';
}

export interface NativeTaskAlarmPayload {
  id: number;
  atMs: number;
  title: string;
  body: string;
  volume: number;
}

interface CompactYearAlarmEvent {
  t: number;
  k: 'a' | 'p';
  n: string;
  b: string;
  v: string;
  vol: number;
}

interface AdhanAlarmPluginInterface {
  scheduleAlarms(opts: { alarms: NativeAlarmPayload[] }): Promise<{ scheduled: number }>;
  scheduleYearAlarms(opts: { alarms: CompactYearAlarmEvent[] }): Promise<{
    scheduled: number;
    storedYearEvents?: number;
  }>;
  refreshUpcomingFromYear(): Promise<{ scheduled: number }>;
  scheduleTaskAlarms(opts: { alarms: NativeTaskAlarmPayload[] }): Promise<{ scheduled: number }>;
  cancelTaskAlarms(): Promise<{ ok: boolean }>;
  scheduleTestAlarm(opts: {
    delaySeconds?: number;
    title?: string;
    body?: string;
    voice?: string;
    volume?: number;
  }): Promise<{
    ok: boolean;
    triggerAtMs: number;
    usedExactAlarm: boolean;
    voice: string;
  }>;
  cancelTestAlarm(): Promise<{ ok: boolean }>;
  cancelAlarms(): Promise<{ ok: boolean }>;
  playAdhanNow(opts: {
    title?: string;
    body?: string;
    voice?: string;
    kind?: 'adhan' | 'pre_alert';
    volume?: number;
  }): Promise<{ ok: boolean }>;
  isPlaying(): Promise<{ playing: boolean }>;
  stopAdhan(): Promise<{ ok: boolean }>;
  getStatus(): Promise<{
    notificationGranted: boolean;
    exactAlarmAllowed: boolean;
    batteryOptimizationIgnored: boolean;
  }>;
  requestPermissions(): Promise<{
    notificationGranted: boolean;
    exactAlarmAllowed: boolean;
    batteryOptimizationIgnored: boolean;
  }>;
  openExactAlarmSettings(): Promise<{ ok: boolean }>;
  openBatteryOptimizationSettings(): Promise<{ ok: boolean }>;
}

export const AdhanAlarmNative = registerPlugin<AdhanAlarmPluginInterface>('AdhanAlarm');

let channelInitialized = false;

export function isNativeAndroidPlatform(): boolean {
  return typeof window !== 'undefined' && Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

function resolveNativeVoiceKey(voice: string, isFajr: boolean): string {
  if (
    voice === 'morocco' ||
    voice === 'makkah' ||
    voice === 'madinah' ||
    voice === 'fajr_makkah' ||
    voice === 'fajr_madinah' ||
    voice === 'short_alert' ||
    voice === 'silent'
  ) {
    return voice;
  }
  // Custom MP3s reside in WebView IndexedDB; fall back to bundled native MP3 when app is killed
  return isFajr ? 'fajr_makkah' : 'morocco';
}

function buildAllScheduledIds(): Array<{ id: number }> {
  const ids: Array<{ id: number }> = [];
  for (let i = 0; i < 160; i++) {
    ids.push({ id: PRAYER_NOTIF_ID_BASE + i });
  }
  return ids;
}

export async function getNativeAdhanBackgroundStatus(): Promise<NativeAdhanBackgroundStatus> {
  if (!isNativeAndroidPlatform()) {
    const webGranted =
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted';
    return {
      isNativeAndroid: false,
      notificationGranted: webGranted,
      exactAlarmAllowed: false,
      batteryOptimizationIgnored: false
    };
  }
  try {
    const status = await AdhanAlarmNative.getStatus();
    return {
      isNativeAndroid: true,
      notificationGranted: Boolean(status.notificationGranted),
      exactAlarmAllowed: Boolean(status.exactAlarmAllowed),
      batteryOptimizationIgnored: Boolean(status.batteryOptimizationIgnored)
    };
  } catch {
    return {
      isNativeAndroid: true,
      notificationGranted: false,
      exactAlarmAllowed: false,
      batteryOptimizationIgnored: false
    };
  }
}

export async function openNativeExactAlarmSettings(): Promise<boolean> {
  if (!isNativeAndroidPlatform()) return false;
  try {
    const res = await AdhanAlarmNative.openExactAlarmSettings();
    return Boolean(res?.ok);
  } catch {
    return false;
  }
}

export async function openNativeBatteryOptimizationSettings(): Promise<boolean> {
  if (!isNativeAndroidPlatform()) return false;
  try {
    const res = await AdhanAlarmNative.openBatteryOptimizationSettings();
    return Boolean(res?.ok);
  } catch {
    return false;
  }
}

export async function playNativeAdhanNow(opts: {
  title: string;
  body: string;
  voice: string;
  isFajr?: boolean;
  kind?: 'adhan' | 'pre_alert';
  volume: number;
}): Promise<boolean> {
  if (!isNativeAndroidPlatform()) return false;
  const resolved = resolveNativeVoiceKey(opts.voice, Boolean(opts.isFajr));
  const kind = opts.kind ?? 'adhan';
  const voice = resolved === 'silent' ? (kind === 'pre_alert' ? 'short_alert' : 'morocco') : resolved;
  try {
    const res = await AdhanAlarmNative.playAdhanNow({
      title: opts.title,
      body: opts.body,
      voice,
      kind,
      volume: Math.max(0.1, Math.min(1, opts.volume))
    });
    return Boolean(res?.ok);
  } catch {
    return false;
  }
}

export async function isNativeAdhanPlaying(): Promise<boolean> {
  if (!isNativeAndroidPlatform()) return false;
  try {
    const res = await AdhanAlarmNative.isPlaying();
    return Boolean(res?.playing);
  } catch {
    return false;
  }
}

export async function stopNativeAdhanPlayback(): Promise<void> {
  if (!isNativeAndroidPlatform()) return;
  try {
    await AdhanAlarmNative.stopAdhan();
  } catch {
    // ignore if plugin unavailable
  }
}

export async function scheduleNativeTestAdhan(
  settings: PrayerSettings,
  delaySeconds = 60
): Promise<NativeTestAdhanResult> {
  if (!isNativeAndroidPlatform()) {
    return { ok: false, reason: 'not_native' };
  }

  const permitted = await ensureNativeAdhanChannelAndPermission(true);
  if (!permitted) {
    return { ok: false, reason: 'permission_denied' };
  }

  const resolvedVoice = resolveNativeVoiceKey(settings.regularVoice, false);
  const voice = resolvedVoice === 'silent' ? 'morocco' : resolvedVoice;

  const city = getMoroccoCityById(settings.cityId);
  try {
    const res = await AdhanAlarmNative.scheduleTestAlarm({
      delaySeconds,
      title: `أذان تجريبي — ${city.nameAr}`,
      body: 'اختبار تشغيل الأذان في الخلفية والتطبيق مغلق',
      voice,
      volume: Math.max(0.1, Math.min(1, settings.volume))
    });
    return {
      ok: Boolean(res?.ok),
      triggerAtMs: res?.triggerAtMs,
      usedExactAlarm: Boolean(res?.usedExactAlarm),
      voice: res?.voice
    };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}

export async function cancelNativeTestAdhan(): Promise<void> {
  if (!isNativeAndroidPlatform()) return;
  try {
    await AdhanAlarmNative.cancelTestAlarm();
  } catch {
    // ignore if plugin unavailable
  }
}

export async function ensureNativeAdhanChannelAndPermission(requestPrompt = false): Promise<boolean> {
  if (typeof window === 'undefined' || !Capacitor.isNativePlatform()) {
    return false;
  }

  let granted = false;

  if (isNativeAndroidPlatform()) {
    try {
      const current = await AdhanAlarmNative.getStatus();
      granted = Boolean(current.notificationGranted);
      if (!granted && requestPrompt) {
        const requested = await AdhanAlarmNative.requestPermissions();
        granted = Boolean(requested.notificationGranted);
      }
    } catch {
      // fall through to LocalNotifications plugin check
    }
  }

  try {
    if (!granted) {
      let perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted' && requestPrompt) {
        perm = await LocalNotifications.requestPermissions();
      }
      granted = perm.display === 'granted';
    }

    if (!granted) {
      return false;
    }

    if (!channelInitialized && Capacitor.getPlatform() === 'android') {
      for (const legacyId of LEGACY_PRAYER_NOTIF_CHANNEL_IDS) {
        await LocalNotifications.deleteChannel({ id: legacyId }).catch(() => undefined);
      }
      await LocalNotifications.createChannel({
        id: PRAYER_NOTIF_CHANNEL_ID,
        name: 'تنبيه قبل الصلاة بـ 5 دقائق',
        description: `تذكير قبل دخول وقت الصلاة بـ ${PRE_ALERT_MINUTES} دقائق حتى والتطبيق مغلق`,
        importance: 5,
        visibility: 1,
        vibration: true,
        sound: 'adhan_short_alert.mp3'
      }).catch(() => undefined);
      channelInitialized = true;
    }

    return true;
  } catch {
    return granted;
  }
}

export async function cancelNativeAdhanNotifications(): Promise<void> {
  if (typeof window === 'undefined' || !Capacitor.isNativePlatform()) return;
  if (isNativeAndroidPlatform()) {
    try {
      await AdhanAlarmNative.cancelAlarms();
    } catch {
      // ignore if older APK build
    }
  }
  await cancelPrayerLocalNotificationsOnly();
}

async function cancelPrayerLocalNotificationsOnly(): Promise<void> {
  if (typeof window === 'undefined' || !Capacitor.isNativePlatform()) return;
  try {
    const pending = await LocalNotifications.getPending();
    const toCancel = pending.notifications
      .filter((n) => n.id >= PRAYER_NOTIF_ID_BASE && n.id <= PRAYER_NOTIF_ID_MAX)
      .map((n) => ({ id: n.id }));
    if (toCancel.length > 0) {
      await LocalNotifications.cancel({ notifications: toCancel });
    }
  } catch {
    try {
      await LocalNotifications.cancel({ notifications: buildAllScheduledIds() });
    } catch {
      // ignore native plugin errors
    }
  }
}

function buildYearSyncSignature(settings: PrayerSettings, year: number): string {
  return [
    settings.cityId,
    year,
    settings.enabled ? 1 : 0,
    settings.preAlertEnabled ? 1 : 0,
    settings.regularVoice,
    settings.fajrVoice,
    Math.round(Math.max(0.1, Math.min(1, settings.volume)) * 100),
    settings.hijriOffsetDays,
    PRE_ALERT_MINUTES
  ].join('|');
}

function buildCompactYearAlarmEvents(
  settings: PrayerSettings,
  now: Date,
  options?: { includeAdhan?: boolean; includePreAlert?: boolean }
): CompactYearAlarmEvent[] {
  const includeAdhan = options?.includeAdhan ?? settings.enabled;
  const includePreAlert = options?.includePreAlert ?? settings.preAlertEnabled;
  const city = getMoroccoCityById(settings.cityId);
  const nowMs = now.getTime();
  const events: CompactYearAlarmEvent[] = [];
  const startParts = getCasablancaDateParts(now);

  const meta: Array<{ key: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'; nameAr: string; isFajr: boolean }> = [
    { key: 'fajr', nameAr: 'الفجر', isFajr: true },
    { key: 'dhuhr', nameAr: 'الظهر', isFajr: false },
    { key: 'asr', nameAr: 'العصر', isFajr: false },
    { key: 'maghrib', nameAr: 'المغرب', isFajr: false },
    { key: 'isha', nameAr: 'العشاء', isFajr: false }
  ];

  const cursor = new Date(Date.UTC(startParts.year, startParts.month - 1, startParts.day, 12, 0, 0));

  for (let dayOffset = 0; dayOffset < YEAR_SCHEDULE_DAYS; dayOffset++) {
    const y = cursor.getUTCFullYear();
    const m = cursor.getUTCMonth() + 1;
    const d = cursor.getUTCDate();
    const dayTimes = getDailyPrayerTimesFromYear(city.id, y, m, d);

    for (const p of meta) {
      const slot = dayTimes.prayers[p.key];
      const prayerAtMs = slot.timeMs;

      if (includePreAlert) {
        const preAtMs = prayerAtMs - PRE_ALERT_MINUTES * 60_000;
        if (preAtMs > nowMs + 1_000) {
          events.push({
            t: preAtMs,
            k: 'p',
            n: `تذكير: ${p.nameAr} بعد ${PRE_ALERT_MINUTES} دقائق`,
            b: `مدينة ${city.nameAr} · الساعة ${slot.timeFormatted}`,
            v: 'short_alert',
            vol: Math.min(0.85, Math.max(0.1, settings.volume))
          });
        }
      }

      if (includeAdhan && prayerAtMs > nowMs + 1_000) {
        events.push({
          t: prayerAtMs,
          k: 'a',
          n: `حان وقت صلاة ${p.nameAr} — ${city.nameAr}`,
          b: p.isFajr
            ? `الساعة ${slot.timeFormatted} · الصلاة خير من النوم`
            : `الساعة ${slot.timeFormatted} · حي على الصلاة`,
          v: resolveNativeVoiceKey(p.isFajr ? settings.fajrVoice : settings.regularVoice, p.isFajr),
          vol: Math.max(0.1, Math.min(1, settings.volume))
        });
      }
    }

    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  events.sort((a, b) => a.t - b.t);
  return events;
}

async function scheduleCapacitorLocalNotifications(
  settings: PrayerSettings,
  now: Date,
  includeAdhan: boolean,
  includePreAlert: boolean
): Promise<number> {
  await cancelPrayerLocalNotificationsOnly();
  if (!includeAdhan && !includePreAlert) return 0;

  const permitted = await ensureNativeAdhanChannelAndPermission(false);
  if (!permitted) return 0;

  const city = getMoroccoCityById(settings.cityId);
  const nowMs = now.getTime();
  const notifications: ScheduleOptions['notifications'] = [];
  let slotOffset = 0;

  for (let dayOffset = 0; dayOffset < LOCAL_NOTIF_DAYS; dayOffset++) {
    const targetDay = new Date(nowMs + dayOffset * 86_400_000);
    const schedule = getCityPrayerSchedule(city.id, targetDay, {
      hijriOffsetDays: settings.hijriOffsetDays
    });

    for (const p of schedule.prayers) {
      const prayerAtMs = p.time.getTime();

      if (includePreAlert) {
        const preAtMs = prayerAtMs - PRE_ALERT_MINUTES * 60_000;
        if (preAtMs > nowMs + 1_000 && slotOffset < 150) {
          const id = PRAYER_NOTIF_ID_BASE + slotOffset++;
          notifications.push({
            id,
            title: `تذكير: ${p.nameAr} بعد ${PRE_ALERT_MINUTES} دقائق`,
            body: `مدينة ${city.nameAr} · الساعة ${p.timeFormatted}`,
            channelId: PRAYER_NOTIF_CHANNEL_ID,
            sound: 'adhan_short_alert.mp3',
            schedule: {
              at: new Date(preAtMs),
              allowWhileIdle: true
            },
            extra: {
              kind: 'pre_alert',
              prayerKey: p.key,
              prayerNameAr: p.nameAr,
              cityNameAr: city.nameAr,
              timeFormatted: p.timeFormatted
            }
          });
        }
      }

      if (includeAdhan && prayerAtMs > nowMs + 1_000 && slotOffset < 150) {
        const id = PRAYER_NOTIF_ID_BASE + slotOffset++;
        notifications.push({
          id,
          title: `حان وقت صلاة ${p.nameAr} — ${city.nameAr}`,
          body: p.isFajr
            ? `الساعة ${p.timeFormatted} · الصلاة خير من النوم`
            : `الساعة ${p.timeFormatted} · حي على الصلاة`,
          channelId: PRAYER_NOTIF_CHANNEL_ID,
          schedule: {
            at: p.time,
            allowWhileIdle: true
          },
          extra: {
            kind: 'adhan',
            prayerKey: p.key,
            prayerNameAr: p.nameAr,
            cityNameAr: city.nameAr,
            timeFormatted: p.timeFormatted
          }
        });
      }
    }
  }

  if (notifications.length === 0) return 0;

  try {
    await LocalNotifications.schedule({ notifications });
    return notifications.length;
  } catch {
    return 0;
  }
}

/**
 * Schedules prayer notifications using Capacitor LocalNotifications (no in-app JS timers):
 * - On Android APK:
 *   • 5-minute pre-alerts are scheduled directly via Capacitor LocalNotifications (14-day rolling window, allowWhileIdle).
 *   • Full-year adhan alarms are scheduled via native AlarmManager -> AdhanAlarmService (USAGE_ALARM MediaPlayer + Stop button, no late skip).
 * - On iOS / older Android builds without AdhanAlarmPlugin:
 *   • Both adhan and 5-minute pre-alerts are scheduled via Capacitor LocalNotifications.
 */
export async function syncNativeAdhanNotifications(
  settings: PrayerSettings,
  now: Date = new Date(),
  options?: { forceRebuild?: boolean }
): Promise<number> {
  if (typeof window === 'undefined' || !Capacitor.isNativePlatform()) {
    return 0;
  }

  const { year } = getCasablancaDateParts(now);

  if (!settings.enabled && !settings.preAlertEnabled) {
    try {
      window.localStorage.removeItem(YEAR_SYNC_SIG_KEY);
    } catch {
      // ignore
    }
    await cancelNativeAdhanNotifications();
    return 0;
  }

  const signature = buildYearSyncSignature(settings, year);

  // On Android APK: Capacitor LocalNotifications handles 5-min pre-alerts,
  // while native AdhanAlarmPlugin handles full-year exact adhan alarms on USAGE_ALARM (no late skip).
  if (isNativeAndroidPlatform()) {
    let preAlertScheduled = 0;
    if (settings.preAlertEnabled) {
      preAlertScheduled = await scheduleCapacitorLocalNotifications(settings, now, false, true);
    } else {
      await cancelPrayerLocalNotificationsOnly();
    }

    if (!settings.enabled) {
      await AdhanAlarmNative.cancelAlarms().catch(() => undefined);
      return preAlertScheduled;
    }

    let lastSig = '';
    try {
      lastSig = window.localStorage.getItem(YEAR_SYNC_SIG_KEY) || '';
    } catch {
      lastSig = '';
    }

    if (!options?.forceRebuild && lastSig === signature) {
      try {
        const refreshed = await AdhanAlarmNative.refreshUpcomingFromYear();
        if (refreshed && typeof refreshed.scheduled === 'number' && refreshed.scheduled > 0) {
          return refreshed.scheduled + preAlertScheduled;
        }
      } catch {
        // fall through to full rebuild below
      }
    }

    await AdhanAlarmNative.cancelAlarms().catch(() => undefined);
    const adhanEvents = buildCompactYearAlarmEvents(settings, now, {
      includeAdhan: true,
      includePreAlert: false
    });
    if (adhanEvents.length === 0) return preAlertScheduled;

    try {
      const res = await AdhanAlarmNative.scheduleYearAlarms({ alarms: adhanEvents });
      if (res && typeof res.scheduled === 'number' && res.scheduled > 0) {
        try {
          window.localStorage.setItem(YEAR_SYNC_SIG_KEY, signature);
        } catch {
          // ignore
        }
        return res.scheduled + preAlertScheduled;
      }
    } catch {
      // Fallback for older APK builds that only have scheduleAlarms
      const fallbackAlarms: NativeAlarmPayload[] = adhanEvents.slice(0, 70).map((ev, idx) => ({
        id: 15000 + idx,
        atMs: ev.t,
        title: ev.n,
        body: ev.b,
        voice: ev.v,
        kind: 'adhan',
        volume: ev.vol
      }));
      try {
        const res = await AdhanAlarmNative.scheduleAlarms({ alarms: fallbackAlarms });
        if (res && typeof res.scheduled === 'number' && res.scheduled > 0) {
          return res.scheduled + preAlertScheduled;
        }
      } catch {
        // Fall through cleanly to scheduling adhan via Capacitor LocalNotifications
      }
    }

    // Final fallback on Android if native AdhanAlarmPlugin is absent
    return scheduleCapacitorLocalNotifications(settings, now, settings.enabled, settings.preAlertEnabled);
  }

  // iOS / non-Android native platforms: Capacitor LocalNotifications schedules both
  return scheduleCapacitorLocalNotifications(settings, now, settings.enabled, settings.preAlertEnabled);
}
