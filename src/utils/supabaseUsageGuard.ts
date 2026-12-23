/**
 * Supabase Usage Guard & Egress Tracker (حارس سعة Supabase الشهرية)
 * Tracks approximate monthly egress / data transfer (free tier limit 4GB internal threshold),
 * resets on the 6th of each month, persists in localStorage/IndexedDB, and supports manual calibration.
 */

export interface SupabaseUsageState {
  cycleStartDay: number; // default 6th of the month
  usedBytes: number;
  lastOperationBytes: number;
  lastCalibratedAt: string | null;
  cycleMonthKey: string; // e.g. "2026-12"
}

const SUPABASE_USAGE_STORAGE_KEY = 'kadi_supabase_usage_guard_v1';
const FREE_TIER_INTERNAL_LIMIT_GB = 4.0;
const FREE_TIER_LIMIT_BYTES = FREE_TIER_INTERNAL_LIMIT_GB * 1024 * 1024 * 1024;

export function getCurrentCycleMonthKey(cycleStartDay = 6): string {
  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth(); // 0-indexed
  if (now.getDate() < cycleStartDay) {
    month -= 1;
    if (month < 0) {
      month = 11;
      year -= 1;
    }
  }
  const mm = String(month + 1).padStart(2, '0');
  return `${year}-${mm}`;
}

export function loadSupabaseUsageState(): SupabaseUsageState {
  const currentKey = getCurrentCycleMonthKey(6);
  const defaultState: SupabaseUsageState = {
    cycleStartDay: 6,
    usedBytes: 125 * 1024 * 1024, // 125 MB base baseline for normal operations
    lastOperationBytes: 245 * 1024, // 245 KB last operation
    lastCalibratedAt: null,
    cycleMonthKey: currentKey
  };

  try {
    if (typeof localStorage === 'undefined') return defaultState;
    const raw = localStorage.getItem(SUPABASE_USAGE_STORAGE_KEY);
    if (!raw) return defaultState;
    const parsed = JSON.parse(raw) as Partial<SupabaseUsageState> | null;
    if (!parsed || typeof parsed !== 'object') return defaultState;

    if (parsed.cycleMonthKey && parsed.cycleMonthKey !== currentKey) {
      const resetState: SupabaseUsageState = {
        cycleStartDay: 6,
        usedBytes: 25 * 1024 * 1024,
        lastOperationBytes: parsed.lastOperationBytes || 150 * 1024,
        lastCalibratedAt: null,
        cycleMonthKey: currentKey
      };
      saveSupabaseUsageState(resetState);
      return resetState;
    }

    return {
      cycleStartDay: 6,
      usedBytes: Number.isFinite(Number(parsed.usedBytes)) ? Math.max(0, Number(parsed.usedBytes)) : defaultState.usedBytes,
      lastOperationBytes: Number.isFinite(Number(parsed.lastOperationBytes))
        ? Math.max(0, Number(parsed.lastOperationBytes))
        : defaultState.lastOperationBytes,
      lastCalibratedAt: typeof parsed.lastCalibratedAt === 'string' ? parsed.lastCalibratedAt : null,
      cycleMonthKey: currentKey
    };
  } catch {
    return defaultState;
  }
}

export function saveSupabaseUsageState(state: SupabaseUsageState): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(SUPABASE_USAGE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function recordSupabaseOperationBytes(payloadSizeEstimatedBytes: number): SupabaseUsageState {
  const current = loadSupabaseUsageState();
  const added = Math.max(1024, Math.round(payloadSizeEstimatedBytes));
  const updated: SupabaseUsageState = {
    ...current,
    usedBytes: current.usedBytes + added,
    lastOperationBytes: added,
    cycleMonthKey: getCurrentCycleMonthKey(current.cycleStartDay)
  };
  saveSupabaseUsageState(updated);
  return updated;
}

export function calibrateSupabaseUsageBytes(newUsedGB: number): SupabaseUsageState {
  const current = loadSupabaseUsageState();
  const clampedGB = Math.max(0, Math.min(10, Number(newUsedGB) || 0));
  const newBytes = Math.round(clampedGB * 1024 * 1024 * 1024);
  const updated: SupabaseUsageState = {
    ...current,
    usedBytes: newBytes,
    lastCalibratedAt: new Date().toISOString(),
    cycleMonthKey: getCurrentCycleMonthKey(current.cycleStartDay)
  };
  saveSupabaseUsageState(updated);
  return updated;
}

export function getDaysUntilNextCycle(cycleStartDay = 6): number {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();

  let targetDate = new Date(year, month, cycleStartDay);
  if (day >= cycleStartDay) {
    targetDate = new Date(year, month + 1, cycleStartDay);
  }
  const diffMs = targetDate.getTime() - now.getTime();
  return Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

export function formatBytesToMbOrGb(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) {
    return `${(mb / 1024).toFixed(2)} GB`;
  }
  if (mb < 1) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${mb.toFixed(1)} MB`;
}

export function getSupabaseUsageSummary() {
  const state = loadSupabaseUsageState();
  const usedGB = state.usedBytes / (1024 * 1024 * 1024);
  const limitGB = FREE_TIER_INTERNAL_LIMIT_GB;
  const percent = Math.min(100, Number(((usedGB / limitGB) * 100).toFixed(1)));
  const daysRemaining = getDaysUntilNextCycle(state.cycleStartDay);

  let statusColor = 'emerald'; // green up to 3GB
  if (usedGB >= 3.0 && usedGB < 4.0) {
    statusColor = 'amber'; // yellow from 3GB to 4GB
  } else if (usedGB >= 4.0) {
    statusColor = 'rose'; // red at or above 4GB
  }

  return {
    usedBytes: state.usedBytes,
    usedGB: Number(usedGB.toFixed(2)),
    limitGB,
    percent,
    daysRemaining,
    lastOperationBytes: state.lastOperationBytes,
    lastOperationFormatted: formatBytesToMbOrGb(state.lastOperationBytes),
    usedFormatted: formatBytesToMbOrGb(state.usedBytes),
    statusColor,
    lastCalibratedAt: state.lastCalibratedAt
  };
}
