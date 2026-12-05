import { Expense, Order, SupplierInvoice } from '../types';

export interface DueItem {
  id: string;
  name: string;
  amount: number;
  date: string; // YYYY-MM-DD
  paid: boolean;
}

export const DUES_STORAGE_KEY = 'kadi_pos_dues_v1';

export const DEFAULT_DUES: DueItem[] = [
  { id: '1', name: 'الكهرباء', amount: 306, date: '2026-12-15', paid: false },
  { id: '2', name: 'الماء', amount: 144, date: '2026-12-18', paid: false },
  { id: '3', name: 'الإنترنت', amount: 98, date: '2026-12-20', paid: false },
  { id: '4', name: 'التليفون', amount: 53, date: '2026-12-25', paid: false }
];

export function loadSavedDues(): DueItem[] {
  try {
    if (typeof localStorage === 'undefined') {
      return DEFAULT_DUES.map((d) => ({ ...d }));
    }
    const raw = localStorage.getItem(DUES_STORAGE_KEY);
    if (!raw) {
      return DEFAULT_DUES.map((d) => ({ ...d }));
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return DEFAULT_DUES.map((d) => ({ ...d }));
    }
    return parsed
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item, idx) => ({
        id: String(item.id ?? idx + 1),
        name: String(item.name ?? '').trim() || 'استحقاق',
        amount: Math.max(0, Number(item.amount) || 0),
        date: typeof item.date === 'string' && item.date.trim() ? item.date.trim() : '2026-12-05',
        paid: Boolean(item.paid)
      }));
  } catch {
    return DEFAULT_DUES.map((d) => ({ ...d }));
  }
}

export function saveDuesToStorage(dues: DueItem[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(DUES_STORAGE_KEY, JSON.stringify(dues));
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
