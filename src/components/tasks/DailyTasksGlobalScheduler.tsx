import React, { useEffect, useRef, useState } from 'react';
import { Bell, Check, X } from 'lucide-react';
import {
  type DailyTask,
  getRepeatLabelAr,
  hasTaskEventFired,
  loadAndRolloverDailyTasks,
  markTaskEventFired,
  parseLocalDateTime,
  subscribeDailyTasks,
  toggleDailyTaskDone,
  toLocalDateYmd
} from '../../utils/dailyTasks';
import {
  showWebTaskNotification,
  syncNativeTaskAlarms
} from '../../utils/taskNativeScheduler';

interface ActiveTaskAlert {
  taskId: string;
  title: string;
  time: string;
  repeatLabel: string;
}

/**
 * Global daily tasks scheduler mounted once at app root alongside AdhanGlobalScheduler.
 * - Rolls over unfinished past tasks automatically to today (on load, focus, and midnight tick).
 * - Syncs exact native Android alarms (`AdhanAlarm` plugin) so reminders fire even when closed.
 * - Shows a compact top alert banner when a task time arrives while the app is open.
 */
export const DailyTasksGlobalScheduler: React.FC = () => {
  const [tasks, setTasks] = useState<DailyTask[]>(() => loadAndRolloverDailyTasks());
  const [alert, setAlert] = useState<ActiveTaskAlert | null>(null);
  const lastDayRef = useRef<string>(toLocalDateYmd());

  useEffect(() => {
    return subscribeDailyTasks(setTasks);
  }, []);

  // Re-sync exact native alarms whenever tasks change
  useEffect(() => {
    void syncNativeTaskAlarms(tasks);
  }, [tasks]);

  // Check for due tasks and midnight rollover every 15s + on focus/visibility
  useEffect(() => {
    const checkNow = () => {
      const now = new Date();
      const todayYmd = toLocalDateYmd(now);

      // Handle rollover on startup, focus, or when crossing midnight
      const freshTasks =
        todayYmd !== lastDayRef.current
          ? loadAndRolloverDailyTasks(now)
          : loadAndRolloverDailyTasks(now);

      if (todayYmd !== lastDayRef.current) {
        lastDayRef.current = todayYmd;
        setTasks(freshTasks);
      }

      const nowMs = now.getTime();
      for (const task of freshTasks) {
        if (task.done || task.date !== todayYmd) continue;
        const dueAt = parseLocalDateTime(task.date, task.time);
        if (!dueAt) continue;
        const diffMs = dueAt.getTime() - nowMs;

        if (diffMs <= 0 && diffMs >= -120_000) {
          const eventKey = `${task.id}:${todayYmd}:${task.time}`;
          if (!hasTaskEventFired(eventKey)) {
            markTaskEventFired(eventKey);
            const repeatLabel = getRepeatLabelAr(task.repeat);
            setAlert({
              taskId: task.id,
              title: task.title,
              time: task.time,
              repeatLabel
            });
            void showWebTaskNotification(
              `مهمة: ${task.title}`,
              `الساعة ${task.time} · ${task.repeat === 'none' ? 'مهام اليوم' : repeatLabel}`,
              `kadi-task-${eventKey}`
            );
          }
        }
      }
    };

    checkNow();
    const intervalId = window.setInterval(checkNow, 15_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') checkNow();
    };
    window.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', checkNow);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', checkNow);
    };
  }, []);

  if (!alert) return null;

  return (
    <div
      dir="rtl"
      role="alertdialog"
      aria-live="assertive"
      className="fixed top-3 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-[min(94vw,440px)] z-[96] rounded-2xl bg-emerald-900 text-white border-2 border-emerald-400 shadow-2xl p-4 flex flex-col gap-3 animate-in fade-in slide-in-from-top-3"
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-emerald-500/25 border border-emerald-300/40 flex items-center justify-center shrink-0">
          <Bell className="w-5 h-5 text-emerald-200" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-emerald-200">تذكير مهام اليوم</span>
            <span className="px-2 py-0.5 rounded-lg bg-emerald-800 text-emerald-100 text-[11px] font-mono font-bold tabular-nums">
              {alert.time}
            </span>
          </div>
          <div className="text-base font-black mt-0.5 break-words">{alert.title}</div>
          <div className="text-[11px] text-emerald-100/85 mt-0.5">{alert.repeatLabel}</div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            toggleDailyTaskDone(alert.taskId);
            setAlert(null);
          }}
          className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-sm font-black flex items-center justify-center gap-2 transition-colors"
        >
          <Check className="w-4 h-4 shrink-0" />
          <span>تم الإنجاز</span>
        </button>
        <button
          type="button"
          onClick={() => setAlert(null)}
          className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-emerald-800 hover:bg-emerald-700 text-emerald-100 text-xs font-bold flex items-center justify-center gap-1 transition-colors"
          aria-label="إغلاق"
        >
          <X className="w-4 h-4 shrink-0" />
          <span>إغلاق</span>
        </button>
      </div>
    </div>
  );
};
