import { Capacitor, registerPlugin } from '@capacitor/core';
import { LocalNotifications, type ScheduleOptions } from '@capacitor/local-notifications';
import type { PrayerSettings } from './adhanAudio';
import { getSefrouPrayerSchedule } from './prayerTimes';

const PRAYER_NOTIF_CHANNEL_ID = 'kadi_adhan_alerts_v2';
const LEGACY_PRAYER_NOTIF_CHANNEL_ID = 'kadi_adhan_alerts';
const PRAYER_NOTIF_ID_BASE = 14000;
const NATIVE_ALARM_ID_BASE = 15000;
const SCHEDULE_DAYS_AHEAD = 7;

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

interface AdhanAlarmPluginInterface {
  scheduleAlarms(opts: { alarms: NativeAlarmPayload[] }): Promise<{ scheduled: number }>;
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
  for (let i = 0; i < 24; i++) {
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

  try {
    const res = await AdhanAlarmNative.scheduleTestAlarm({
      delaySeconds,
      title: 'أذان تجريبي — صفرو',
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

  if (isNativeAndroidPlatform()) {
    try {
      const current = await AdhanAlarmNative.getStatus();
      if (current.notificationGranted) return true;
      if (requestPrompt) {
        const requested = await AdhanAlarmNative.requestPermissions();
        if (requested.notificationGranted) return true;
      }
    } catch {
      // fall through to LocalNotifications plugin fallback
    }
  }

  try {
    let perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted' && requestPrompt) {
      perm = await LocalNotifications.requestPermissions();
    }
    if (perm.display !== 'granted') {
      return false;
    }

    if (!channelInitialized && Capacitor.getPlatform() === 'android') {
      await LocalNotifications.deleteChannel({ id: LEGACY_PRAYER_NOTIF_CHANNEL_ID }).catch(() => undefined);
      await LocalNotifications.createChannel({
        id: PRAYER_NOTIF_CHANNEL_ID,
        name: 'الأذان وأوقات الصلاة (صامت)',
        description: 'تنبيهات صامتة لأوقات الصلوات الخمس وتذكير قبل الصلاة بـ 10 دقائق',
        importance: 5,
        visibility: 1,
        vibration: true
      }).catch(() => undefined);
      channelInitialized = true;
    }

    return true;
  } catch {
    return false;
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
  try {
    await LocalNotifications.cancel({ notifications: buildAllScheduledIds() });
  } catch {
    // ignore native plugin errors
  }
}

/**
 * Schedules the next 7 days of Sefrou prayers on Android APK using exact AlarmManager + Foreground
 * MediaPlayer service (`AdhanAlarm`) so the FULL Adhan MP3 plays even when the app is completely closed,
 * the screen is locked, or after phone reboot. Falls back to LocalNotifications on iOS / older builds.
 */
export async function syncNativeAdhanNotifications(
  settings: PrayerSettings,
  now: Date = new Date()
): Promise<number> {
  if (typeof window === 'undefined' || !Capacitor.isNativePlatform()) {
    return 0;
  }

  await cancelNativeAdhanNotifications();

  if (!settings.enabled && !settings.preAlertEnabled) {
    return 0;
  }

  const nowMs = now.getTime();

  // Primary path on Android APK: Exact AlarmManager + native full-MP3 ForegroundService
  if (isNativeAndroidPlatform()) {
    const alarms: NativeAlarmPayload[] = [];
    let alarmOffset = 0;

    for (let dayOffset = 0; dayOffset < SCHEDULE_DAYS_AHEAD; dayOffset++) {
      const targetDay = new Date(nowMs + dayOffset * 86_400_000);
      const schedule = getSefrouPrayerSchedule(targetDay, {
        hijriOffsetDays: settings.hijriOffsetDays
      });

      for (const p of schedule.prayers) {
        const prayerAtMs = p.time.getTime();

        if (settings.enabled && prayerAtMs > nowMs + 15_000) {
          alarms.push({
            id: NATIVE_ALARM_ID_BASE + alarmOffset++,
            atMs: prayerAtMs,
            title: `حان وقت صلاة ${p.nameAr} — صفرو`,
            body: p.isFajr
              ? `الساعة ${p.timeFormatted} · الصلاة خير من النوم`
              : `الساعة ${p.timeFormatted} · حي على الصلاة`,
            voice: resolveNativeVoiceKey(p.isFajr ? settings.fajrVoice : settings.regularVoice, p.isFajr),
            kind: 'adhan',
            volume: Math.max(0.1, Math.min(1, settings.volume))
          });
        }

        const preAtMs = prayerAtMs - 10 * 60_000;
        if (settings.preAlertEnabled && preAtMs > nowMs + 15_000) {
          alarms.push({
            id: NATIVE_ALARM_ID_BASE + alarmOffset++,
            atMs: preAtMs,
            title: `تذكير: ${p.nameAr} بعد 10 دقائق`,
            body: `مدينة صفرو · الساعة ${p.timeFormatted}`,
            voice: 'short_alert',
            kind: 'pre_alert',
            volume: Math.min(0.85, Math.max(0.1, settings.volume))
          });
        }
      }
    }

    if (alarms.length === 0) return 0;

    try {
      const res = await AdhanAlarmNative.scheduleAlarms({ alarms });
      if (res && typeof res.scheduled === 'number' && res.scheduled > 0) {
        return res.scheduled;
      }
    } catch {
      // Fall through cleanly to LocalNotifications on older APK builds lacking AdhanAlarmPlugin
    }
  }

  // Fallback path (iOS / older Android builds without native AdhanAlarmPlugin)
  const permitted = await ensureNativeAdhanChannelAndPermission(false);
  if (!permitted) {
    return 0;
  }

  const notifications: ScheduleOptions['notifications'] = [];
  let slotOffset = 0;

  for (let dayOffset = 0; dayOffset < 2; dayOffset++) {
    const targetDay = new Date(nowMs + dayOffset * 86_400_000);
    const schedule = getSefrouPrayerSchedule(targetDay, {
      hijriOffsetDays: settings.hijriOffsetDays
    });

    for (const p of schedule.prayers) {
      const prayerAtMs = p.time.getTime();

      if (settings.enabled && prayerAtMs > nowMs + 15_000) {
        const id = PRAYER_NOTIF_ID_BASE + slotOffset++;
        notifications.push({
          id,
          title: `حان وقت صلاة ${p.nameAr} — صفرو`,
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
            prayerKey: p.key
          }
        });
      }

      const preAtMs = prayerAtMs - 10 * 60_000;
      if (settings.preAlertEnabled && preAtMs > nowMs + 15_000) {
        const id = PRAYER_NOTIF_ID_BASE + slotOffset++;
        notifications.push({
          id,
          title: `تذكير: ${p.nameAr} بعد 10 دقائق`,
          body: `مدينة صفرو · الساعة ${p.timeFormatted}`,
          channelId: PRAYER_NOTIF_CHANNEL_ID,
          schedule: {
            at: new Date(preAtMs),
            allowWhileIdle: true
          },
          extra: {
            kind: 'pre_alert',
            prayerKey: p.key
          }
        });
      }
    }
  }

  if (notifications.length === 0) {
    return 0;
  }

  try {
    await LocalNotifications.schedule({ notifications });
    return notifications.length;
  } catch {
    return 0;
  }
}
