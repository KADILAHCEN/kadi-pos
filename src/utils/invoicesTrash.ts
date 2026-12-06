import { CreditTransaction, Customer, Order } from '../types';
import { resolveOrderPaymentStatus } from './invoiceArchive';
import { getKeyVal, safeLocalStorageGet, safeLocalStorageSet, setKeyVal } from './storage';

export const INVOICES_TRASH_STORAGE_KEY = 'kadi_pos_invoices_trash_v1';
export const TRASH_RETENTION_DAYS = 30;
export const TRASH_RETENTION_MS = TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000;

export interface InvoicesTrashBatch {
  id: string;
  trashedAt: string;
  trashedAtMs: number;
  expiresAt: string;
  expiresAtMs: number;
  ordersCount: number;
  totalAmount: number;
  creditTotal: number;
  backupFilename: string;
  orders: Order[];
  creditTransactionsSnapshot: CreditTransaction[];
  customerBalancesSnapshot: Array<{ customerId: string; balance: number }>;
}

export interface InvoicesTrashState {
  batches: InvoicesTrashBatch[];
  sequenceStartFromOne: boolean;
  permanentlyPurgedAt?: string;
}

export const DEFAULT_INVOICES_TRASH_STATE: InvoicesTrashState = {
  batches: [],
  sequenceStartFromOne: false
};

export interface OutstandingCreditSummary {
  customerCreditTotal: number;
  unpaidOrdersCreditTotal: number;
  totalOutstandingCredit: number;
  customersWithCreditCount: number;
  unpaidInvoicesCount: number;
  hasAnyCredit: boolean;
}

function roundMoney(n: number): number {
  return Number((Number.isFinite(n) ? n : 0).toFixed(2));
}

/**
 * Checks whether all credit is settled (0) across both customers and invoices.
 * Clearing invoices is only permitted when totalOutstandingCredit === 0.
 */
export function computeOutstandingCreditSummary(
  orders: Order[],
  customers: Customer[]
): OutstandingCreditSummary {
  let customerCreditTotal = 0;
  let customersWithCreditCount = 0;
  for (const c of customers) {
    const bal = Number(c.balance) || 0;
    if (bal > 0.005) {
      customerCreditTotal += bal;
      customersWithCreditCount += 1;
    }
  }

  let unpaidOrdersCreditTotal = 0;
  let unpaidInvoicesCount = 0;
  for (const ord of orders) {
    if (ord.status === 'refunded') continue;
    const pay = resolveOrderPaymentStatus(ord);
    if (pay.remainingAmount > 0.005) {
      unpaidOrdersCreditTotal += pay.remainingAmount;
      unpaidInvoicesCount += 1;
    }
  }

  const roundedCustomerCredit = roundMoney(customerCreditTotal);
  const roundedOrdersCredit = roundMoney(unpaidOrdersCreditTotal);
  const totalOutstandingCredit = roundMoney(
    Math.max(roundedCustomerCredit, roundedOrdersCredit)
  );

  return {
    customerCreditTotal: roundedCustomerCredit,
    unpaidOrdersCreditTotal: roundedOrdersCredit,
    totalOutstandingCredit,
    customersWithCreditCount,
    unpaidInvoicesCount,
    hasAnyCredit: totalOutstandingCredit > 0.005
  };
}

export function normalizeInvoicesTrashState(raw: unknown): InvoicesTrashState {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_INVOICES_TRASH_STATE, batches: [] };
  }
  const obj = raw as Partial<InvoicesTrashState>;
  const batches: InvoicesTrashBatch[] = Array.isArray(obj.batches)
    ? obj.batches
        .filter((b): b is InvoicesTrashBatch => Boolean(b && typeof b === 'object' && Array.isArray(b.orders)))
        .map((b) => {
          const trashedAtMs = Number.isFinite(b.trashedAtMs)
            ? Number(b.trashedAtMs)
            : Date.parse(b.trashedAt || '') || Date.now();
          const expiresAtMs = Number.isFinite(b.expiresAtMs)
            ? Number(b.expiresAtMs)
            : trashedAtMs + TRASH_RETENTION_MS;
          return {
            id: String(b.id || `trash_${trashedAtMs}`),
            trashedAt: b.trashedAt || new Date(trashedAtMs).toISOString(),
            trashedAtMs,
            expiresAt: b.expiresAt || new Date(expiresAtMs).toISOString(),
            expiresAtMs,
            ordersCount: Number(b.ordersCount) || b.orders.length,
            totalAmount: roundMoney(Number(b.totalAmount) || 0),
            creditTotal: roundMoney(Number(b.creditTotal) || 0),
            backupFilename: String(b.backupFilename || ''),
            orders: b.orders,
            creditTransactionsSnapshot: Array.isArray(b.creditTransactionsSnapshot)
              ? b.creditTransactionsSnapshot
              : [],
            customerBalancesSnapshot: Array.isArray(b.customerBalancesSnapshot)
              ? b.customerBalancesSnapshot
              : []
          };
        })
    : [];

  return {
    batches,
    sequenceStartFromOne: Boolean(obj.sequenceStartFromOne),
    permanentlyPurgedAt: typeof obj.permanentlyPurgedAt === 'string' ? obj.permanentlyPurgedAt : undefined
  };
}

export function createTrashBatch(params: {
  orders: Order[];
  customers: Customer[];
  creditTransactions: CreditTransaction[];
  backupFilename: string;
  nowMs?: number;
}): InvoicesTrashBatch {
  const nowMs = typeof params.nowMs === 'number' && Number.isFinite(params.nowMs) ? params.nowMs : Date.now();
  const expiresAtMs = nowMs + TRASH_RETENTION_MS;
  const totalAmount = roundMoney(
    params.orders.reduce((sum, ord) => {
      if (ord.status === 'refunded') return sum;
      const refundDed = ord.status === 'partially_refunded' ? Number(ord.refundedAmount) || 0 : 0;
      return sum + Math.max(0, (Number(ord.grandTotal) || 0) - refundDed);
    }, 0)
  );
  const creditSummary = computeOutstandingCreditSummary(params.orders, params.customers);

  return {
    id: `trash_${nowMs}_${Math.random().toString(36).slice(2, 7)}`,
    trashedAt: new Date(nowMs).toISOString(),
    trashedAtMs: nowMs,
    expiresAt: new Date(expiresAtMs).toISOString(),
    expiresAtMs,
    ordersCount: params.orders.length,
    totalAmount,
    creditTotal: creditSummary.totalOutstandingCredit,
    backupFilename: params.backupFilename,
    orders: params.orders.map((ord) => ({
      ...ord,
      items: Array.isArray(ord.items) ? ord.items.map((it) => ({ ...it })) : [],
      editHistory: Array.isArray(ord.editHistory) ? ord.editHistory.map((eh) => ({ ...eh })) : undefined
    })),
    creditTransactionsSnapshot: params.creditTransactions.map((tx) => ({ ...tx })),
    customerBalancesSnapshot: params.customers.map((c) => ({
      customerId: c.id,
      balance: roundMoney(Number(c.balance) || 0)
    }))
  };
}

export function getTrashBatchRemainingDays(batch: InvoicesTrashBatch, nowMs: number = Date.now()): number {
  const diff = batch.expiresAtMs - nowMs;
  if (diff <= 0) return 0;
  return Math.min(TRASH_RETENTION_DAYS, Math.ceil(diff / (24 * 60 * 60 * 1000)));
}

/**
 * Permanently deletes any trash batch that has reached 30 days.
 * When a batch is permanently purged and no un-expired trash remains,
 * invoice numbering resets so new invoices start from #KD-1.
 */
export function purgeExpiredTrashBatches(
  state: InvoicesTrashState,
  nowMs: number = Date.now()
): { nextState: InvoicesTrashState; purgedCount: number; purgedOrdersCount: number } {
  const normalized = normalizeInvoicesTrashState(state);
  if (normalized.batches.length === 0) {
    return { nextState: normalized, purgedCount: 0, purgedOrdersCount: 0 };
  }

  const surviving: InvoicesTrashBatch[] = [];
  let purgedCount = 0;
  let purgedOrdersCount = 0;

  for (const batch of normalized.batches) {
    if (nowMs >= batch.expiresAtMs) {
      purgedCount += 1;
      purgedOrdersCount += batch.orders.length;
    } else {
      surviving.push(batch);
    }
  }

  if (purgedCount === 0) {
    return { nextState: normalized, purgedCount: 0, purgedOrdersCount: 0 };
  }

  return {
    nextState: {
      batches: surviving,
      sequenceStartFromOne: surviving.length === 0 ? true : normalized.sequenceStartFromOne,
      permanentlyPurgedAt: new Date(nowMs).toISOString()
    },
    purgedCount,
    purgedOrdersCount
  };
}

/**
 * Restores all orders from a trash batch cleanly, merging with any newly created orders
 * without overwriting or losing either set.
 */
export function restoreTrashBatchOrders(
  currentOrders: Order[],
  batch: InvoicesTrashBatch,
  nowMs: number = Date.now()
): Order[] {
  const map = new Map<string, Order>();
  currentOrders.forEach((o) => map.set(o.id, o));
  batch.orders.forEach((o) => {
    map.set(o.id, {
      ...o,
      updatedAt: Math.max(nowMs, Number(o.updatedAt) || 0)
    });
  });
  return Array.from(map.values()).sort(
    (a, b) => Date.parse(b.date || '') - Date.parse(a.date || '')
  );
}

function extractKdSequenceNumber(orderNumber: string | undefined): number {
  if (!orderNumber) return 0;
  const match = String(orderNumber).match(/^#?KD-(\d+)$/i);
  if (!match) return 0;
  const n = Number(match[1]);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/**
 * Generates the next invoice number (`#KD-...`):
 * - After 30-day permanent trash purge (`sequenceStartFromOne === true` and no active trash batches),
 *   numbering starts from `#KD-1`, `#KD-2`, ...
 * - While un-expired batches exist in the 30-day Trash, avoids colliding with trashed numbers so "استرجاع"
 *   can restore exact invoice numbers cleanly.
 * - Otherwise follows standard `#KD-${1000 + ...}` progression.
 */
export function generateNextInvoiceNumber(
  orders: Order[],
  trashState?: InvoicesTrashState | null,
  nowMs: number = Date.now()
): string {
  const { nextState: effectiveTrash } = trashState
    ? purgeExpiredTrashBatches(trashState, nowMs)
    : { nextState: DEFAULT_INVOICES_TRASH_STATE };

  let maxActiveSeq = 0;
  for (const ord of orders) {
    const seq = extractKdSequenceNumber(ord.orderNumber);
    if (seq > maxActiveSeq) maxActiveSeq = seq;
  }

  let maxTrashedSeq = 0;
  for (const batch of effectiveTrash.batches) {
    for (const ord of batch.orders) {
      const seq = extractKdSequenceNumber(ord.orderNumber);
      if (seq > maxTrashedSeq) maxTrashedSeq = seq;
    }
  }

  if (effectiveTrash.sequenceStartFromOne && effectiveTrash.batches.length === 0) {
    return `#KD-${maxActiveSeq + 1}`;
  }

  const baseSeq = Math.max(1000 + orders.length, maxActiveSeq, maxTrashedSeq);
  return `#KD-${baseSeq + 1}`;
}

export function loadInvoicesTrashStateSync(): InvoicesTrashState {
  const raw = safeLocalStorageGet<unknown>(INVOICES_TRASH_STORAGE_KEY, DEFAULT_INVOICES_TRASH_STATE);
  const { nextState } = purgeExpiredTrashBatches(normalizeInvoicesTrashState(raw), Date.now());
  return nextState;
}

export async function loadInvoicesTrashStateFromStorage(): Promise<InvoicesTrashState> {
  const idbVal = await getKeyVal<unknown>(INVOICES_TRASH_STORAGE_KEY);
  const raw =
    idbVal !== null
      ? idbVal
      : safeLocalStorageGet<unknown>(INVOICES_TRASH_STORAGE_KEY, DEFAULT_INVOICES_TRASH_STATE);
  const { nextState, purgedCount } = purgeExpiredTrashBatches(
    normalizeInvoicesTrashState(raw),
    Date.now()
  );
  if (purgedCount > 0) {
    await saveInvoicesTrashStateToStorage(nextState);
  }
  return nextState;
}

export async function saveInvoicesTrashStateToStorage(state: InvoicesTrashState): Promise<void> {
  const normalized = normalizeInvoicesTrashState(state);
  safeLocalStorageSet(INVOICES_TRASH_STORAGE_KEY, JSON.stringify(normalized));
  await setKeyVal(INVOICES_TRASH_STORAGE_KEY, normalized);
}
