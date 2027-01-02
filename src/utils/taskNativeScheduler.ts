import { Capacitor } from '@capacitor/core';
import { LocalNotifications, type ScheduleOptions } from '@capacitor/local-notifications';
import {
  AdhanAlarmNative,
  ensureNativeAdhanChannelAndPermission,
  isNativeAndroidPlatform
} from './adhanNativeScheduler';
import { buildTaskAlarmOccurrences, type DailyTask } from './dailyTasks';

const TASK_FALLBACK_CHANNEL_ID = 'kadi_daily_tasks_alerts_v2';
const LEGACY_TASK_FALLBACK_CHANNEL_ID = 'kadi_daily_tasks_alerts';
const TASK_FALLBACK_ID_BASE = 24000;
const TASK_FALLBACK_MAX_IDS = 60;

let fallbackChannelReady = false;

function buildFallbackIds(): Array<{ id: number }> {
  const ids: Array<{ id: number }> = [];
  for (let i = 0; i < TASK_FALLBACK_MAX_IDS; i++) {
    ids.push({ id: TASK_FALLBACK_ID_BASE + i });
  }
  return ids;
}

export async function cancelNativeTaskAlarms(): Promise<void> {
  if (typeof window === 'undefined' || !Capacitor.isNativePlatform()) return;
  if (isNativeAndroidPlatform()) {
    try {
      await AdhanAlarmNative.cancelTaskAlarms();
    } catch {
      // ignore if older APK build lacks task alarm methods
    }
  }
  try {
    await LocalNotifications.cancel({ notifications: buildFallbackIds() });
  } catch {
    // ignore
  }
}

/**
 * Syncs daily task reminders to the same native Android exact AlarmManager + ForegroundService
 * pipeline used by the adhan (`AdhanAlarm`), completely isolated from adhan alarm storage/IDs.
 * Falls back to LocalNotifications on iOS or older APKs.
 */
export async function syncNativeTaskAlarms(
  tasks: DailyTask[],
  now: Date = new Date()
): Promise<number> {
  if (typeof window === 'undefined' || !Capacitor.isNativePlatform()) {
    return 0;
  }

  await cancelNativeTaskAlarms();

  const occurrences = buildTaskAlarmOccurrences(tasks, now, TASK_FALLBACK_MAX_IDS);
  if (occurrences.length === 0) {
    return 0;
  }

  if (isNativeAndroidPlatform()) {
    try {
      const res = await AdhanAlarmNative.scheduleTaskAlarms({
        alarms: occurrences.map((item) => ({
          id: item.id,
          atMs: item.atMs,
          title: item.title,
          body: item.body,
          volume: item.volume
        }))
      });
      if (res && typeof res.scheduled === 'number') {
        return res.scheduled;
      }
    } catch {
      // Fall through cleanly to LocalNotifications on older APKs
    }
  }

  const permitted = await ensureNativeAdhanChannelAndPermission(false);
  if (!permitted) return 0;

  try {
    if (!fallbackChannelReady && Capacitor.getPlatform() === 'android') {
      await LocalNotifications.deleteChannel({ id: LEGACY_TASK_FALLBACK_CHANNEL_ID }).catch(() => undefined);
      await LocalNotifications.createChannel({
        id: TASK_FALLBACK_CHANNEL_ID,
        name: 'تذكيرات مهام اليوم (صامت)',
        description: 'تنبيهات صامتة للمهام اليومية في وقتها المحدد',
        importance: 5,
        visibility: 1,
        vibration: true
      }).catch(() => undefined);
      fallbackChannelReady = true;
    }

    const notifications: ScheduleOptions['notifications'] = occurrences.map((item, idx) => ({
      id: TASK_FALLBACK_ID_BASE + idx,
      title: item.title,
      body: item.body,
      channelId: TASK_FALLBACK_CHANNEL_ID,
      schedule: {
        at: new Date(item.atMs),
        allowWhileIdle: true
      },
      extra: {
        kind: 'task',
        taskId: item.taskId
      }
    }));

    await LocalNotifications.schedule({ notifications });
    return notifications.length;
  } catch {
    return 0;
  }
}

export async function showWebTaskNotification(
  title: string,
  body: string,
  tag: string
): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    new Notification(title, {
      body,
      tag,
      requireInteraction: false
    });
  } catch {
    // ignore WebView Notification constructor restrictions
  }
}
