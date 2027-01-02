export type TaskRepeat = 'none' | 'daily' | 'weekly' | 'monthly';

export interface DailyTask {
  id: string;
  title: string;
  /** Local calendar date in YYYY-MM-DD format */
  date: string;
  /** Local 24-hour time in HH:MM format */
  time: string;
  repeat: TaskRepeat;
  done: boolean;
  /** Local calendar date YYYY-MM-DD when last marked done */
  completedAt?: string;
  /** Earliest due date before automatic rollover */
  originalDate?: string;
  /** Number of days this unfinished task was rolled forward */
  rolledOverCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface TaskAlarmOccurrence {
  id: number;
  taskId: string;
  atMs: number;
  title: string;
  body: string;
  volume: number;
}

const TASKS_STORAGE_KEY = 'kadi_daily_tasks_v1';
const TASKS_FIRED_KEY = 'kadi_daily_tasks_fired_v1';
const TASKS_EVENT = 'kadi:daily-tasks-changed';
export const TASK_ALARM_ID_BASE = 25000;

export const REPEAT_OPTIONS: Array<{ value: TaskRepeat; labelAr: string }> = [
  { value: 'none', labelAr: 'بدون تكرار' },
  { value: 'daily', labelAr: 'يومياً' },
  { value: 'weekly', labelAr: 'أسبوعياً' },
  { value: 'monthly', labelAr: 'شهرياً' }
];

export function getRepeatLabelAr(repeat: TaskRepeat): string {
  switch (repeat) {
    case 'daily':
      return 'يومياً';
    case 'weekly':
      return 'أسبوعياً';
    case 'monthly':
      return 'شهرياً';
    default:
      return 'مرة واحدة';
  }
}

export function pad2(n: number): string {
  return String(Math.floor(n)).padStart(2, '0');
}

export function toLocalDateYmd(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getDefaultTaskTime(now: Date = new Date()): string {
  const d = new Date(now.getTime());
  d.setSeconds(0, 0);
  const mins = d.getMinutes();
  const nextFive = Math.ceil((mins + 1) / 5) * 5;
  d.setMinutes(nextFive);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function parseLocalDateYmd(dateYmd: string): { year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateYmd.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

export function parseLocalDateTime(dateYmd: string, timeHm: string): Date | null {
  const parsed = parseLocalDateYmd(dateYmd);
  const tm = /^(\d{2}):(\d{2})$/.exec(timeHm.trim());
  if (!parsed || !tm) return null;
  const hour = Number(tm[1]);
  const minute = Number(tm[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return new Date(parsed.year, parsed.month - 1, parsed.day, hour, minute, 0, 0);
}

export function formatLocalDateYmd(year: number, month1Based: number, day: number): string {
  return `${year}-${pad2(month1Based)}-${pad2(day)}`;
}

function daysBetweenYmd(fromYmd: string, toYmd: string): number {
  const a = parseLocalDateYmd(fromYmd);
  const b = parseLocalDateYmd(toYmd);
  if (!a || !b) return 1;
  const utcA = Date.UTC(a.year, a.month - 1, a.day);
  const utcB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.max(1, Math.round((utcB - utcA) / 86_400_000));
}

export function advanceDateByRepeat(dateYmd: string, repeat: TaskRepeat): string {
  const parsed = parseLocalDateYmd(dateYmd);
  if (!parsed || repeat === 'none') return dateYmd;

  if (repeat === 'daily') {
    const d = new Date(parsed.year, parsed.month - 1, parsed.day + 1);
    return toLocalDateYmd(d);
  }
  if (repeat === 'weekly') {
    const d = new Date(parsed.year, parsed.month - 1, parsed.day + 7);
    return toLocalDateYmd(d);
  }
  // monthly: clamp day to last day of target month (e.g. Jan 31 -> Feb 28/29)
  const targetYear = parsed.month === 12 ? parsed.year + 1 : parsed.year;
  const targetMonth1 = parsed.month === 12 ? 1 : parsed.month + 1;
  const maxDayInTarget = new Date(targetYear, targetMonth1, 0).getDate();
  const clampedDay = Math.min(parsed.day, maxDayInTarget);
  return formatLocalDateYmd(targetYear, targetMonth1, clampedDay);
}

/**
 * Rolls forward any unfinished tasks from past dates to `todayYmd` (never deleting them).
 * Also advances completed recurring tasks to their next due date >= `todayYmd`.
 */
export function rolloverTasks(
  tasks: DailyTask[],
  todayYmd: string,
  nowIso: string = new Date().toISOString()
): { tasks: DailyTask[]; changed: boolean } {
  let changed = false;
  const nextTasks = tasks.map((task) => {
    if (!task.done && task.date < todayYmd) {
      changed = true;
      return {
        ...task,
        originalDate: task.originalDate || task.date,
        rolledOverCount: (task.rolledOverCount || 0) + daysBetweenYmd(task.date, todayYmd),
        date: todayYmd,
        updatedAt: nowIso
      };
    }

    if (task.done && task.repeat !== 'none' && task.date < todayYmd) {
      let nextDate = task.date;
      let guard = 0;
      while (nextDate < todayYmd && guard < 400) {
        nextDate = advanceDateByRepeat(nextDate, task.repeat);
        guard++;
      }
      if (nextDate !== task.date) {
        changed = true;
        return {
          ...task,
          date: nextDate,
          done: false,
          updatedAt: nowIso
        };
      }
    }

    return task;
  });

  return { tasks: nextTasks, changed };
}

export function sortTasksByTime(tasks: DailyTask[]): DailyTask[] {
  return [...tasks].sort((a, b) => {
    if (a.time !== b.time) return a.time.localeCompare(b.time);
    return a.createdAt.localeCompare(b.createdAt);
  });
}

export function getTodayTasks(tasks: DailyTask[], todayYmd: string): DailyTask[] {
  return sortTasksByTime(tasks.filter((t) => t.date === todayYmd));
}

export function getUpcomingTasks(tasks: DailyTask[], todayYmd: string): DailyTask[] {
  return [...tasks]
    .filter((t) => t.date > todayYmd)
    .sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      if (a.time !== b.time) return a.time.localeCompare(b.time);
      return a.createdAt.localeCompare(b.createdAt);
    });
}

/**
 * Generates upcoming exact alarm timestamps for native scheduling.
 * - Unfinished tasks schedule their due date/time (plus recurring horizon).
 * - Completed recurring tasks skip their completed date and schedule the next occurrence.
 */
export function buildTaskAlarmOccurrences(
  tasks: DailyTask[],
  now: Date = new Date(),
  maxAlarms = 60
): TaskAlarmOccurrence[] {
  const nowMs = now.getTime();
  const candidates: Array<{ taskId: string; atMs: number; title: string; body: string; volume: number }> = [];

  for (const task of tasks) {
    if (task.repeat === 'none') {
      if (task.done) continue;
      const dt = parseLocalDateTime(task.date, task.time);
      if (dt && dt.getTime() > nowMs + 5_000) {
        candidates.push({
          taskId: task.id,
          atMs: dt.getTime(),
          title: `مهمة: ${task.title}`,
          body: `الساعة ${task.time} · مهام اليوم`,
          volume: 0.9
        });
      }
      continue;
    }

    const horizon =
      task.repeat === 'daily' ? 7 : task.repeat === 'weekly' ? 4 : 3;
    let cursorDate = task.date;
    if (task.done) {
      cursorDate = advanceDateByRepeat(cursorDate, task.repeat);
    }

    let scheduledForTask = 0;
    let guard = 0;
    while (scheduledForTask < horizon && guard < 400) {
      guard++;
      const dt = parseLocalDateTime(cursorDate, task.time);
      if (dt && dt.getTime() > nowMs + 5_000) {
        candidates.push({
          taskId: task.id,
          atMs: dt.getTime(),
          title: `مهمة: ${task.title}`,
          body: `الساعة ${task.time} · ${getRepeatLabelAr(task.repeat)}`,
          volume: 0.9
        });
        scheduledForTask++;
      }
      cursorDate = advanceDateByRepeat(cursorDate, task.repeat);
    }
  }

  candidates.sort((a, b) => a.atMs - b.atMs);

  return candidates.slice(0, maxAlarms).map((item, idx) => ({
    ...item,
    id: TASK_ALARM_ID_BASE + idx
  }));
}

function generateTaskId(): string {
  return `task_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function emitTasksChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(TASKS_EVENT));
  }
}

export function loadDailyTasks(): DailyTask[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(TASKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is DailyTask =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        typeof item.date === 'string' &&
        typeof item.time === 'string'
    );
  } catch {
    return [];
  }
}

export function saveDailyTasks(tasks: DailyTask[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
    emitTasksChanged();
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Loads tasks and automatically rolls forward unfinished past tasks to today.
 */
export function loadAndRolloverDailyTasks(now: Date = new Date()): DailyTask[] {
  const existing = loadDailyTasks();
  const todayYmd = toLocalDateYmd(now);
  const { tasks, changed } = rolloverTasks(existing, todayYmd, now.toISOString());
  if (changed) {
    saveDailyTasks(tasks);
  }
  return tasks;
}

export function addDailyTask(input: {
  title: string;
  date: string;
  time: string;
  repeat: TaskRepeat;
}): DailyTask {
  const nowIso = new Date().toISOString();
  const task: DailyTask = {
    id: generateTaskId(),
    title: input.title.trim(),
    date: input.date,
    time: input.time,
    repeat: input.repeat,
    done: false,
    createdAt: nowIso,
    updatedAt: nowIso
  };
  const current = loadAndRolloverDailyTasks();
  saveDailyTasks([...current, task]);
  return task;
}

export function toggleDailyTaskDone(taskId: string, now: Date = new Date()): DailyTask[] {
  const todayYmd = toLocalDateYmd(now);
  const nowIso = now.toISOString();
  const current = loadAndRolloverDailyTasks(now);
  const next = current.map((task) => {
    if (task.id !== taskId) return task;
    const nextDone = !task.done;
    return {
      ...task,
      done: nextDone,
      completedAt: nextDone ? todayYmd : undefined,
      updatedAt: nowIso
    };
  });
  saveDailyTasks(next);
  return next;
}

/**
 * Deletes a task ONLY if it is already marked done.
 * Unfinished tasks are strictly protected and never deleted.
 */
export function deleteCompletedDailyTask(taskId: string): { deleted: boolean; tasks: DailyTask[] } {
  const current = loadAndRolloverDailyTasks();
  const target = current.find((t) => t.id === taskId);
  if (!target || !target.done) {
    return { deleted: false, tasks: current };
  }
  const next = current.filter((t) => t.id !== taskId);
  saveDailyTasks(next);
  return { deleted: true, tasks: next };
}

export function subscribeDailyTasks(listener: (tasks: DailyTask[]) => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const handler = () => listener(loadAndRolloverDailyTasks());
  window.addEventListener(TASKS_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(TASKS_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}

export function hasTaskEventFired(eventKey: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem(TASKS_FIRED_KEY);
    if (!raw) return false;
    const log = JSON.parse(raw) as Record<string, number>;
    return Boolean(log && log[eventKey]);
  } catch {
    return false;
  }
}

export function markTaskEventFired(eventKey: string): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(TASKS_FIRED_KEY);
    const log: Record<string, number> = raw ? JSON.parse(raw) : {};
    const nowMs = Date.now();
    log[eventKey] = nowMs;
    // Prune entries older than 7 days to keep localStorage tiny
    for (const key of Object.keys(log)) {
      if (nowMs - log[key] > 7 * 86_400_000) {
        delete log[key];
      }
    }
    window.localStorage.setItem(TASKS_FIRED_KEY, JSON.stringify(log));
  } catch {
    // ignore
  }
}
