import { Capacitor } from '@capacitor/core';
import { LocalNotifications, type ScheduleOptions } from '@capacitor/local-notifications';
import type { PrayerSettings } from './adhanAudio';
import { getSefrouPrayerSchedule } from './prayerTimes';

const PRAYER_NOTIF_CHANNEL_ID = 'kadi_adhan_alerts';
const PRAYER_NOTIF_ID_BASE = 14000;

let channelInitialized = false;

function buildAllScheduledIds(): Array<{ id: number }> {
  const ids: Array<{ id: number }> = [];
  // 2 days * 5 prayers * 2 (adhan + pre10) = 20 deterministic slots
  for (let i = 0; i < 24; i++) {
    ids.push({ id: PRAYER_NOTIF_ID_BASE + i });
  }
  return ids;
}

export async function ensureNativeAdhanChannelAndPermission(requestPrompt = false): Promise<boolean> {
  if (typeof window === 'undefined' || !Capacitor.isNativePlatform()) {
    return false;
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
      await LocalNotifications.createChannel({
        id: PRAYER_NOTIF_CHANNEL_ID,
        name: 'الأذان وأوقات الصلاة (صفرو)',
        description: 'تنبيهات أوقات الصلوات الخمس وتذكير قبل الصلاة بـ 10 دقائق',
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
  try {
    await LocalNotifications.cancel({ notifications: buildAllScheduledIds() });
  } catch {
    // ignore native plugin errors
  }
}

/**
 * Schedules today's and tomorrow's remaining Sefrou prayer notifications on Android/iOS APK
 * using Capacitor LocalNotifications (`allowWhileIdle: true`) so alerts arrive even when app is closed.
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

  const permitted = await ensureNativeAdhanChannelAndPermission(false);
  if (!permitted) {
    return 0;
  }

  const notifications: ScheduleOptions['notifications'] = [];
  const nowMs = now.getTime();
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
