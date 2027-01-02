import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addDailyTask,
  advanceDateByRepeat,
  buildTaskAlarmOccurrences,
  type DailyTask,
  deleteCompletedDailyTask,
  getTodayTasks,
  rolloverTasks,
  TASK_ALARM_ID_BASE,
  toggleDailyTaskDone
} from '../dailyTasks';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    }
  };
}

describe('dailyTasks engine', () => {
  beforeEach(() => {
    const localStorage = createMemoryStorage();
    vi.stubGlobal('window', {
      localStorage,
      dispatchEvent: () => true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined
    });
  });

  it('sorts today tasks ascending by time', () => {
    const tasks: DailyTask[] = [
      {
        id: 't1',
        title: 'المساء',
        date: '2027-01-01',
        time: '18:30',
        repeat: 'none',
        done: false,
        createdAt: '2027-01-01T08:00:00.000Z',
        updatedAt: '2027-01-01T08:00:00.000Z'
      },
      {
        id: 't2',
        title: 'الصباح',
        date: '2027-01-01',
        time: '08:15',
        repeat: 'daily',
        done: false,
        createdAt: '2027-01-01T08:01:00.000Z',
        updatedAt: '2027-01-01T08:01:00.000Z'
      },
      {
        id: 't3',
        title: 'الظهر',
        date: '2027-01-01',
        time: '12:00',
        repeat: 'weekly',
        done: true,
        createdAt: '2027-01-01T08:02:00.000Z',
        updatedAt: '2027-01-01T08:02:00.000Z'
      },
      {
        id: 't4',
        title: 'غداً',
        date: '2027-01-02',
        time: '07:00',
        repeat: 'none',
        done: false,
        createdAt: '2027-01-01T08:03:00.000Z',
        updatedAt: '2027-01-01T08:03:00.000Z'
      }
    ];

    const today = getTodayTasks(tasks, '2027-01-01');
    expect(today.map((t) => t.id)).toEqual(['t2', 't3', 't1']);
  });

  it('automatically moves unfinished past tasks to today and never deletes them', () => {
    const tasks: DailyTask[] = [
      {
        id: 'u1',
        title: 'طلب الزيت',
        date: '2026-12-30',
        time: '10:00',
        repeat: 'none',
        done: false,
        createdAt: '2026-12-30T07:00:00.000Z',
        updatedAt: '2026-12-30T07:00:00.000Z'
      }
    ];

    const res = rolloverTasks(tasks, '2027-01-01', '2027-01-01T00:05:00.000Z');
    expect(res.changed).toBe(true);
    expect(res.tasks).toHaveLength(1);
    expect(res.tasks[0].date).toBe('2027-01-01');
    expect(res.tasks[0].done).toBe(false);
    expect(res.tasks[0].originalDate).toBe('2026-12-30');
    expect(res.tasks[0].rolledOverCount).toBe(2);
  });

  it('advances completed recurring tasks to their next due date and clamps month-end', () => {
    expect(advanceDateByRepeat('2027-01-31', 'monthly')).toBe('2027-02-28');
    expect(advanceDateByRepeat('2027-01-01', 'weekly')).toBe('2027-01-08');
    expect(advanceDateByRepeat('2027-01-01', 'daily')).toBe('2027-01-02');

    const tasks: DailyTask[] = [
      {
        id: 'r1',
        title: 'جرد الصندوق',
        date: '2026-12-31',
        time: '21:00',
        repeat: 'daily',
        done: true,
        completedAt: '2026-12-31',
        createdAt: '2026-12-30T08:00:00.000Z',
        updatedAt: '2026-12-31T21:10:00.000Z'
      }
    ];

    const res = rolloverTasks(tasks, '2027-01-01', '2027-01-01T00:05:00.000Z');
    expect(res.changed).toBe(true);
    expect(res.tasks[0].date).toBe('2027-01-01');
    expect(res.tasks[0].done).toBe(false);
  });

  it('strictly refuses to delete unfinished tasks and allows deleting done tasks', () => {
    const task = addDailyTask({
      title: 'مراجعة الفواتير',
      date: '2027-01-01',
      time: '15:00',
      repeat: 'none'
    });

    const attempt1 = deleteCompletedDailyTask(task.id);
    expect(attempt1.deleted).toBe(false);
    expect(attempt1.tasks).toHaveLength(1);

    toggleDailyTaskDone(task.id, new Date('2027-01-01T15:05:00'));

    const attempt2 = deleteCompletedDailyTask(task.id);
    expect(attempt2.deleted).toBe(true);
    expect(attempt2.tasks).toHaveLength(0);
  });

  it('builds exact native alarm occurrences using disjoint IDs >= 25000', () => {
    const now = new Date(2027, 0, 1, 9, 0, 0, 0);
    const tasks: DailyTask[] = [
      {
        id: 'done_once',
        title: 'مهمة منتهية',
        date: '2027-01-01',
        time: '11:00',
        repeat: 'none',
        done: true,
        createdAt: '2027-01-01T08:00:00.000Z',
        updatedAt: '2027-01-01T08:30:00.000Z'
      },
      {
        id: 'done_daily',
        title: 'مهمة يومية منجزة اليوم',
        date: '2027-01-01',
        time: '10:00',
        repeat: 'daily',
        done: true,
        createdAt: '2027-01-01T08:00:00.000Z',
        updatedAt: '2027-01-01T08:30:00.000Z'
      },
      {
        id: 'pending_today',
        title: 'اتصال بالمورد',
        date: '2027-01-01',
        time: '12:30',
        repeat: 'none',
        done: false,
        createdAt: '2027-01-01T08:00:00.000Z',
        updatedAt: '2027-01-01T08:00:00.000Z'
      }
    ];

    const alarms = buildTaskAlarmOccurrences(tasks, now, 60);
    expect(alarms.some((a) => a.taskId === 'done_once')).toBe(false);
    expect(alarms[0].taskId).toBe('pending_today');
    expect(alarms[0].id).toBe(TASK_ALARM_ID_BASE);
    expect(alarms.every((a) => a.id >= 25000 && a.id < 26000)).toBe(true);
    // Done daily task skips today (Jan 1) and starts tomorrow (Jan 2)
    const firstDaily = alarms.find((a) => a.taskId === 'done_daily');
    expect(firstDaily).toBeDefined();
    expect(new Date(firstDaily!.atMs).getDate()).toBe(2);
  });
});
