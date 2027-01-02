import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  CalendarDays,
  Check,
  CheckCircle2,
  CheckSquare,
  Clock,
  Plus,
  Repeat,
  RotateCcw,
  Trash2
} from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { StickyPageHeader } from '../ui/UnifiedLayout';
import {
  addDailyTask,
  type DailyTask,
  deleteCompletedDailyTask,
  getDefaultTaskTime,
  getRepeatLabelAr,
  getTodayTasks,
  getUpcomingTasks,
  loadAndRolloverDailyTasks,
  REPEAT_OPTIONS,
  subscribeDailyTasks,
  type TaskRepeat,
  toggleDailyTaskDone,
  toLocalDateYmd
} from '../../utils/dailyTasks';
import {
  ensureNativeAdhanChannelAndPermission,
  getNativeAdhanBackgroundStatus,
  type NativeAdhanBackgroundStatus,
  openNativeBatteryOptimizationSettings,
  openNativeExactAlarmSettings
} from '../../utils/adhanNativeScheduler';

export const DailyTasksView: React.FC = () => {
  const { language, setCurrentTab } = usePos();
  const isAr = language === 'ar';

  const [now, setNow] = useState<Date>(() => new Date());
  const [tasks, setTasks] = useState<DailyTask[]>(() => loadAndRolloverDailyTasks());

  const todayYmd = useMemo(() => toLocalDateYmd(now), [now]);

  // Add-task form state
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(() => toLocalDateYmd());
  const [time, setTime] = useState(() => getDefaultTaskTime());
  const [repeat, setRepeat] = useState<TaskRepeat>('none');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showUpcoming, setShowUpcoming] = useState(false);

  const [nativeBgStatus, setNativeBgStatus] = useState<NativeAdhanBackgroundStatus | null>(null);

  useEffect(() => {
    const unsub = subscribeDailyTasks(setTasks);
    const refreshStatus = () => {
      void getNativeAdhanBackgroundStatus().then(setNativeBgStatus);
    };
    refreshStatus();
    window.addEventListener('focus', refreshStatus);
    const tick = window.setInterval(() => {
      const current = new Date();
      setNow(current);
      setTasks(loadAndRolloverDailyTasks(current));
    }, 30_000);
    return () => {
      unsub();
      window.removeEventListener('focus', refreshStatus);
      window.clearInterval(tick);
    };
  }, []);

  const todayTasks = useMemo(() => getTodayTasks(tasks, todayYmd), [tasks, todayYmd]);
  const upcomingTasks = useMemo(() => getUpcomingTasks(tasks, todayYmd), [tasks, todayYmd]);

  const completedCount = useMemo(
    () => todayTasks.filter((t) => t.done).length,
    [todayTasks]
  );
  const pendingCount = todayTasks.length - completedCount;
  const rolledOverCount = useMemo(
    () => todayTasks.filter((t) => !t.done && (t.rolledOverCount || 0) > 0).length,
    [todayTasks]
  );

  const todayLabelAr = useMemo(() => {
    try {
      return now.toLocaleDateString('ar-MA', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
    } catch {
      return todayYmd;
    }
  }, [now, todayYmd]);

  const flashFeedback = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 4000);
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      flashFeedback('اكتب عنوان المهمة أولاً.');
      return;
    }
    if (!date || !time) {
      flashFeedback('اختر التاريخ والوقت للمهمة.');
      return;
    }

    addDailyTask({ title: trimmed, date, time, repeat });
    setTitle('');
    setRepeat('none');
    setDate(todayYmd);
    setTime(getDefaultTaskTime());

    // Prompt for notification permission once if not granted yet
    try {
      if (nativeBgStatus?.isNativeAndroid) {
        if (!nativeBgStatus.notificationGranted) {
          await ensureNativeAdhanChannelAndPermission(true);
          void getNativeAdhanBackgroundStatus().then(setNativeBgStatus);
        }
      } else if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'default'
      ) {
        await Notification.requestPermission().catch(() => undefined);
      }
    } catch {
      // ignore
    }

    flashFeedback(
      date === todayYmd
        ? `تمت إضافة المهمة الساعة ${time}`
        : `تمت إضافة المهمة ليوم ${date} الساعة ${time}`
    );
  };

  const renderTaskRow = (task: DailyTask, showDateBadge = false) => {
    const isRolledOver = !task.done && (task.rolledOverCount || 0) > 0;
    return (
      <div
        key={task.id}
        className={`px-4 py-3.5 flex items-center justify-between gap-3 transition-colors ${
          task.done
            ? 'bg-slate-50/70 dark:bg-slate-900/50 opacity-70'
            : isRolledOver
            ? 'bg-amber-50/60 dark:bg-amber-950/25 border-r-4 border-amber-500'
            : ''
        }`}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => toggleDailyTaskDone(task.id)}
            aria-label={task.done ? 'إلغاء إنجاز المهمة' : 'تحديد المهمة كمُنجزة'}
            aria-pressed={task.done}
            className="min-w-[44px] min-h-[44px] -m-1.5 flex items-center justify-center rounded-xl shrink-0 active:scale-95 transition-transform"
          >
            <span
              className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-colors ${
                task.done
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600'
              }`}
            >
              {task.done && <Check className="w-4 h-4 stroke-[3]" />}
            </span>
          </button>

          <div className="min-w-0 flex-1">
            <div
              className={`text-sm sm:text-base font-black break-words ${
                task.done
                  ? 'line-through text-slate-500 dark:text-slate-400'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {task.title}
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>{task.time}</span>
              </span>

              {showDateBadge && (
                <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                  <span>{task.date}</span>
                </span>
              )}

              {task.repeat !== 'none' && (
                <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300">
                  <Repeat className="w-3 h-3 shrink-0" />
                  <span>{getRepeatLabelAr(task.repeat)}</span>
                </span>
              )}

              {isRolledOver && (
                <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
                  <RotateCcw className="w-3 h-3 shrink-0" />
                  <span>
                    مرحّلة من {task.originalDate || 'أمس'}
                  </span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Unfinished tasks are strictly protected and can NEVER be deleted */}
        {task.done && (
          <button
            type="button"
            onClick={() => deleteCompletedDailyTask(task.id)}
            aria-label="حذف المهمة المنجزة"
            className="min-w-[38px] min-h-[38px] rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 hover:bg-rose-100 flex items-center justify-center shrink-0"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
    );
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="flex-1 flex flex-col h-full overflow-y-auto bg-slate-50 dark:bg-slate-950 p-3 sm:p-5 space-y-4 sm:space-y-5 pb-24 lg:pb-8"
    >
      <StickyPageHeader
        title="مهام اليوم"
        subtitle={`${todayLabelAr} · تذكير بالمنبّه الدقيق حتى والتطبيق مغلق`}
        subtitleTone="green"
        isAr={isAr}
        onBack={() => setCurrentTab('store_map')}
        backLabel="الأقسام"
      />

      <div className="max-w-3xl w-full mx-auto space-y-4">
        {feedback && (
          <div className="px-4 py-3 rounded-2xl text-xs font-bold flex items-center gap-2 border bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}

        {/* Today Summary Card */}
        <div className="rounded-3xl bg-gradient-to-l from-emerald-700 to-teal-800 text-white p-5 sm:p-6 shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 text-emerald-100 text-xs font-bold">
                <CheckSquare className="w-4 h-4 text-emerald-200 shrink-0" />
                <span>ملخص مهام اليوم</span>
              </div>
              <div className="text-2xl sm:text-3xl font-black tracking-tight">
                {pendingCount === 0 && todayTasks.length > 0
                  ? 'أكملت جميع مهام اليوم'
                  : pendingCount === 0
                  ? 'لا توجد مهام لليوم'
                  : `${pendingCount} ${pendingCount === 1 ? 'مهمة متبقية' : pendingCount === 2 ? 'مهمتان متبقيتان' : pendingCount <= 10 ? 'مهام متبقية' : 'مهمة متبقية'}`}
              </div>
              {rolledOverCount > 0 && (
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-200">
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  <span>{rolledOverCount} مهام غير منجزة رُحّلت تلقائياً إلى اليوم</span>
                </div>
              )}
            </div>

            <div className="text-end shrink-0">
              <div className="text-3xl sm:text-4xl font-mono font-black tabular-nums leading-none">
                {completedCount}/{todayTasks.length}
              </div>
              <div className="text-[11px] text-emerald-100/85 mt-2 font-bold">
                منجزة اليوم
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-100">
            <span>أي مهمة لم تُنجز اليوم تنتقل تلقائياً إلى الغد ولا تُحذف أبداً.</span>
          </div>
        </div>

        {/* Add Task Form */}
        <form
          onSubmit={(e) => void handleAddTask(e)}
          className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3 shadow-xs"
        >
          <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Plus className="w-4 h-4 text-emerald-600" />
            <span>إضافة مهمة جديدة</span>
          </h2>

          <div className="space-y-1.5">
            <label htmlFor="daily-task-title" className="text-xs font-bold text-slate-700 dark:text-slate-300">
              عنوان المهمة
            </label>
            <input
              id="daily-task-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: الاتصال بالموزع أو مراجعة المخزون"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1.5">
              <label htmlFor="daily-task-date" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                التاريخ
              </label>
              <input
                id="daily-task-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="daily-task-time" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                الوقت
              </label>
              <input
                id="daily-task-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
              التكرار
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {REPEAT_OPTIONS.map((opt) => {
                const selected = repeat === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setRepeat(opt.value)}
                    className={`min-h-[40px] px-2.5 py-1.5 rounded-xl text-xs font-black border transition-colors ${
                      selected
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                        : 'bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                    }`}
                  >
                    {opt.labelAr}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-black flex items-center justify-center gap-2 shadow-xs active:scale-[0.99] transition-colors"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>إضافة المهمة</span>
          </button>
        </form>

        {/* Today's Tasks Sorted by Time */}
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-emerald-600" />
              <span>مهام اليوم</span>
            </h2>
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              مرتبة حسب الوقت
            </span>
          </div>

          {todayTasks.length === 0 ? (
            <div className="px-4 py-8 text-center space-y-1.5">
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                لا توجد مهام مسجلة لليوم
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                أضف مهمة أعلاه ليصلك تذكير في وقتها حتى والتطبيق مغلق.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {todayTasks.map((task) => renderTaskRow(task, false))}
            </div>
          )}
        </section>

        {/* Upcoming Tasks (Collapsible) */}
        {upcomingTasks.length > 0 && (
          <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <button
              type="button"
              onClick={() => setShowUpcoming((v) => !v)}
              className="w-full px-4 py-3 flex items-center justify-between text-sm font-black text-slate-900 dark:text-white"
            >
              <span className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-emerald-600" />
                <span>المهام القادمة ({upcomingTasks.length})</span>
              </span>
              <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                {showUpcoming ? 'إخفاء' : 'عرض'}
              </span>
            </button>
            {showUpcoming && (
              <div className="border-t border-slate-100 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {upcomingTasks.map((task) => renderTaskRow(task, true))}
              </div>
            )}
          </section>
        )}

        {/* Native Android Background Readiness (reuses exact Adhan alarm system) */}
        {nativeBgStatus?.isNativeAndroid && (
          <div className="px-3.5 py-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 space-y-2.5">
            <div className="text-xs font-black text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
              <Bell className="w-4 h-4 shrink-0" />
              <span>تذكير المهام حتى والتطبيق مغلق (نفس نظام منبّه الأذان)</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-700 dark:text-slate-200">
                {nativeBgStatus.exactAlarmAllowed
                  ? '✅ المنبّه الدقيق مفعّل للمهام'
                  : '⚠️ فعّل المنبّه الدقيق باش يوصلك التذكير في الوقت بالضبط'}
              </span>
              {!nativeBgStatus.exactAlarmAllowed && (
                <button
                  type="button"
                  onClick={() => void openNativeExactAlarmSettings()}
                  className="min-h-[36px] px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black"
                >
                  تفعيل المنبّه الدقيق
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-700 dark:text-slate-200">
                {nativeBgStatus.batteryOptimizationIgnored
                  ? '✅ مستثنى من توفير البطارية'
                  : '⚠️ استثنِ التطبيق من توفير البطارية باش ما يتأخرش التذكير'}
              </span>
              {!nativeBgStatus.batteryOptimizationIgnored && (
                <button
                  type="button"
                  onClick={() => void openNativeBatteryOptimizationSettings()}
                  className="min-h-[36px] px-3 py-1 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black"
                >
                  إيقاف التقييد
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
