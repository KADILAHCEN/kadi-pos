import { Expense, ExpenseCategory } from '../types';

export interface ExpenseCategoryMeta {
  id: ExpenseCategory;
  labelAr: string;
  labelFr: string;
  labelEn: string;
  badgeClass: string;
  barClass: string;
}

export const EXPENSE_CATEGORIES: ExpenseCategoryMeta[] = [
  {
    id: 'rent',
    labelAr: 'كراء',
    labelFr: 'Loyer',
    labelEn: 'Rent',
    badgeClass:
      'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800',
    barClass: 'bg-indigo-500'
  },
  {
    id: 'electricity',
    labelAr: 'كهرباء',
    labelFr: 'Électricité',
    labelEn: 'Electricity',
    badgeClass:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    barClass: 'bg-amber-500'
  },
  {
    id: 'transport',
    labelAr: 'نقل',
    labelFr: 'Transport',
    labelEn: 'Transport',
    badgeClass:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
    barClass: 'bg-sky-500'
  },
  {
    id: 'merchandise',
    labelAr: 'شراء بضاعة',
    labelFr: 'Achat marchandise',
    labelEn: 'Merchandise Purchase',
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    barClass: 'bg-emerald-500'
  },
  {
    id: 'other',
    labelAr: 'أخرى',
    labelFr: 'Autre',
    labelEn: 'Other',
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    barClass: 'bg-slate-500'
  }
];

export function getExpenseCategoryLabel(
  cat: ExpenseCategory,
  language: 'ar' | 'fr' | 'en'
): string {
  const found = EXPENSE_CATEGORIES.find((c) => c.id === cat) || EXPENSE_CATEGORIES[4];
  if (language === 'ar') return found.labelAr;
  if (language === 'fr') return found.labelFr;
  return found.labelEn;
}

export function getExpenseCategoryMeta(cat: ExpenseCategory): ExpenseCategoryMeta {
  return EXPENSE_CATEGORIES.find((c) => c.id === cat) || EXPENSE_CATEGORIES[4];
}

export function toLocalDateYMD(dateInput?: string | Date | null): string {
  if (!dateInput) return '';
  if (typeof dateInput === 'string') {
    const trimmed = dateInput.trim();
    if (!trimmed) return '';
    // Keep bare YYYY-MM-DD calendar strings intact without UTC timezone drift
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) {
      return /^\d{4}-\d{2}-\d{2}/.test(trimmed) ? trimmed.slice(0, 10) : '';
    }
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  if (Number.isNaN(dateInput.getTime())) return '';
  const y = dateInput.getFullYear();
  const m = String(dateInput.getMonth() + 1).padStart(2, '0');
  const d = String(dateInput.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLocalTodayYMD(): string {
  return toLocalDateYMD(new Date());
}

export interface ExpenseMetrics {
  todayTotal: number;
  monthTotal: number;
  allTimeTotal: number;
  operatingTodayTotal: number;
  operatingMonthTotal: number;
  operatingAllTimeTotal: number;
  merchandiseTodayTotal: number;
  merchandiseMonthTotal: number;
  merchandiseAllTimeTotal: number;
  todayCount: number;
  monthCount: number;
  allCount: number;
  operatingTodayCount: number;
  operatingMonthCount: number;
  operatingAllCount: number;
  byCategory: Record<ExpenseCategory, number>;
}

export function computeExpenseMetrics(expenses: Expense[]): ExpenseMetrics {
  const todayStr = getLocalTodayYMD();
  const monthPrefix = todayStr.slice(0, 7); // YYYY-MM

  const byCategory: Record<ExpenseCategory, number> = {
    rent: 0,
    electricity: 0,
    transport: 0,
    merchandise: 0,
    other: 0
  };

  let todayTotal = 0;
  let monthTotal = 0;
  let allTimeTotal = 0;
  let operatingTodayTotal = 0;
  let operatingMonthTotal = 0;
  let operatingAllTimeTotal = 0;
  let merchandiseTodayTotal = 0;
  let merchandiseMonthTotal = 0;
  let merchandiseAllTimeTotal = 0;
  let todayCount = 0;
  let monthCount = 0;
  let operatingTodayCount = 0;
  let operatingMonthCount = 0;
  let operatingAllCount = 0;

  expenses.forEach((exp) => {
    const amt = Number(exp.amount) || 0;
    const dayStr = exp.date ? exp.date.slice(0, 10) : '';
    const isMerchandise = exp.category === 'merchandise';

    allTimeTotal += amt;
    if (isMerchandise) {
      merchandiseAllTimeTotal += amt;
    } else {
      operatingAllTimeTotal += amt;
      operatingAllCount++;
    }

    if (dayStr === todayStr) {
      todayTotal += amt;
      if (isMerchandise) {
        merchandiseTodayTotal += amt;
      } else {
        operatingTodayTotal += amt;
        operatingTodayCount++;
      }
      todayCount++;
    }
    if (dayStr.startsWith(monthPrefix)) {
      monthTotal += amt;
      if (isMerchandise) {
        merchandiseMonthTotal += amt;
      } else {
        operatingMonthTotal += amt;
        operatingMonthCount++;
      }
      monthCount++;
    }
    const catKey: ExpenseCategory = byCategory[exp.category] !== undefined ? exp.category : 'other';
    byCategory[catKey] += amt;
  });

  return {
    todayTotal: Number(todayTotal.toFixed(2)),
    monthTotal: Number(monthTotal.toFixed(2)),
    allTimeTotal: Number(allTimeTotal.toFixed(2)),
    operatingTodayTotal: Number(operatingTodayTotal.toFixed(2)),
    operatingMonthTotal: Number(operatingMonthTotal.toFixed(2)),
    operatingAllTimeTotal: Number(operatingAllTimeTotal.toFixed(2)),
    merchandiseTodayTotal: Number(merchandiseTodayTotal.toFixed(2)),
    merchandiseMonthTotal: Number(merchandiseMonthTotal.toFixed(2)),
    merchandiseAllTimeTotal: Number(merchandiseAllTimeTotal.toFixed(2)),
    todayCount,
    monthCount,
    allCount: expenses.length,
    operatingTodayCount,
    operatingMonthCount,
    operatingAllCount,
    byCategory
  };
}
