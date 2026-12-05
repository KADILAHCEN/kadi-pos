import { Expense, Order, SupplierInvoice } from '../types';

export interface DueItem {
  id: string;
  name: string;
  amount: number;
  date: string; // YYYY-MM-DD
  paid: boolean;
}

export const DUES_STORAGE_KEY = 'kadi_pos_dues_v1';

// Empty by default: user controls all dues manually (D = [])
export const DEFAULT_DUES: DueItem[] = [];

const LEGACY_AUTO_DUES_SIGNATURES = new Set([
  '1:الكهرباء:306:2026-12-15:false',
  '2:الماء:144:2026-12-18:false',
  '3:الإنترنت:98:2026-12-20:false',
  '4:التليفون:53:2026-12-25:false'
]);

function isUntouchedLegacyAutoSeed(items: DueItem[]): boolean {
  if (items.length !== 4) return false;
  return items.every((it) =>
    LEGACY_AUTO_DUES_SIGNATURES.has(`${it.id}:${it.name}:${it.amount}:${it.date}:${it.paid}`)
  );
}

export function loadSavedDues(): DueItem[] {
  try {
    if (typeof localStorage === 'undefined') {
      return [];
    }
    const raw = localStorage.getItem(DUES_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    const normalized = parsed
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item, idx) => ({
        id: String(item.id ?? idx + 1),
        name: String(item.name ?? '').trim() || 'استحقاق',
        amount: Math.max(0, Number(item.amount) || 0),
        date: typeof item.date === 'string' && item.date.trim() ? item.date.trim() : '2026-12-05',
        paid: Boolean(item.paid)
      }));

    if (isUntouchedLegacyAutoSeed(normalized)) {
      localStorage.setItem(DUES_STORAGE_KEY, JSON.stringify([]));
      return [];
    }

    return normalized;
  } catch {
    return [];
  }
}

export function saveDuesToStorage(dues: DueItem[]): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DUES_STORAGE_KEY, JSON.stringify(dues));
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('kadi:dues-updated'));
    }
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Marks a due item as paid WITHOUT adding anything to daily expenses.
 */
export function markDueAsPaid(dues: DueItem[], id: string): DueItem[] {
  return dues.map((d) => (d.id === id ? { ...d, paid: true } : d));
}

export interface MonthlyDueBillRow {
  name: string;
  amount: number;
  dueDate: string;
  paid: boolean;
}

export function buildMonthlyBillsFromDues(dues: DueItem[]): {
  rows: MonthlyDueBillRow[];
  totalBillsToPay: number;
  totalBillsAll: number;
} {
  const rows: MonthlyDueBillRow[] = dues.map((d) => ({
    name: d.name,
    amount: Number((Number(d.amount) || 0).toFixed(2)),
    dueDate: d.date,
    paid: Boolean(d.paid)
  }));

  const totalBillsToPay = Number(
    rows
      .filter((r) => !r.paid)
      .reduce((s, r) => s + r.amount, 0)
      .toFixed(2)
  );

  const totalBillsAll = Number(
    rows.reduce((s, r) => s + r.amount, 0).toFixed(2)
  );

  return {
    rows,
    totalBillsToPay,
    totalBillsAll
  };
}

export interface DueAndNetSummary {
  totalSales: number;
  totalExp: number;
  totalSup: number;
  totalDues: number;
  totalPaidDue: number;
  dueRemaining: number;
  totalAll: number;
  netProfit: number;
}

export function computeDueAndNetSummary(params: {
  orders: Order[];
  expenses: Expense[];
  supplierInvoices: SupplierInvoice[];
  dues: DueItem[];
}): DueAndNetSummary {
  const { orders, expenses, supplierInvoices, dues } = params;

  const totalSales = Number(
    orders
      .filter((o) => o.status !== 'refunded')
      .reduce(
        (sum, o) =>
          sum + Math.max(0, (Number(o.grandTotal) || 0) - Math.max(0, Number(o.refundedAmount) || 0)),
        0
      )
      .toFixed(2)
  );

  const totalExp = Number(
    expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0).toFixed(2)
  );

  const totalSup = Number(
    supplierInvoices.reduce((sum, inv) => sum + (Number(inv.totalAmount) || 0), 0).toFixed(2)
  );

  const totalDues = Number(
    dues.reduce((sum, d) => sum + (Number(d.amount) || 0), 0).toFixed(2)
  );

  const totalPaidDue = Number(
    dues
      .filter((d) => d.paid)
      .reduce((sum, d) => sum + (Number(d.amount) || 0), 0)
      .toFixed(2)
  );

  const dueRemaining = Number(
    dues
      .filter((d) => !d.paid)
      .reduce((sum, d) => sum + (Number(d.amount) || 0), 0)
      .toFixed(2)
  );

  const totalAll = Number((totalExp + totalSup + totalPaidDue).toFixed(2));
  const netProfit = Number((totalSales - totalAll).toFixed(2));

  return {
    totalSales,
    totalExp,
    totalSup,
    totalDues,
    totalPaidDue,
    dueRemaining,
    totalAll,
    netProfit
  };
}
