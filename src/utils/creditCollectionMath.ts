import { CreditTransaction, Customer } from '../types';

/**
 * Checks whether a CreditTransaction is explicitly tied to a specific invoice/order number,
 * either via `receiptNumber` or as a bounded token inside `notes`
 * (e.g. "إرجاع / استبدال فاتورة #KD-9002" or "فاتورة #KD-9002").
 */
export function isCreditTxLinkedToOrderNumber(
  tx: Pick<CreditTransaction, 'receiptNumber' | 'notes'>,
  orderNumber: string | undefined | null
): boolean {
  const cleanNum = String(orderNumber || '').trim();
  if (!cleanNum) return false;

  if (tx.receiptNumber && tx.receiptNumber.trim() === cleanNum) {
    return true;
  }

  const notes = String(tx.notes || '');
  if (!notes) return false;

  const escaped = cleanNum.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const boundaryRe = new RegExp(`(^|[^0-9A-Za-z_-])${escaped}($|[^0-9A-Za-z_-])`);
  return boundaryRe.test(notes);
}

export interface RealCreditCollectionSummary {
  totalCollected: number;
  collectionRatePct: number;
  totalDebtRecorded: number;
  rawPaymentsTotal: number;
}

/**
 * Dynamically recomputes real credit collections strictly from remaining valid
 * payment transactions backed by active customers and remaining real debts.
 *
 * Safeguards:
 * - Ignores orphaned transactions belonging to deleted customers.
 * - Ignores non-finite / non-positive amounts.
 * - Caps each active customer's counted collection at `max(0, totalDebtRecorded - currentBalance)`
 *   so stale/ghost payments left behind after deleting a fake invoice or fake debt
 *   never inflate the collected total or rate.
 * - Never mutates `customer.balance` (current debt).
 * - Returns `0` (`0.00`) and `0%` when no real collections remain.
 */
export function computeRealCreditCollectionSummary(
  customers: Array<Pick<Customer, 'id' | 'balance'>>,
  creditTransactions: Array<Pick<CreditTransaction, 'customerId' | 'type' | 'amount'>>
): RealCreditCollectionSummary {
  const balanceByCustomerId = new Map<string, number>();
  let totalOutstandingDebt = 0;

  for (let i = 0; i < customers.length; i++) {
    const c = customers[i];
    if (!c || !c.id) continue;
    const bal = Math.max(0, Number(c.balance) || 0);
    balanceByCustomerId.set(c.id, bal);
    if (bal > 0) {
      totalOutstandingDebt += bal;
    }
  }

  const debtByCustomer = new Map<string, number>();
  const payByCustomer = new Map<string, number>();

  for (let i = 0; i < creditTransactions.length; i++) {
    const tx = creditTransactions[i];
    if (!tx || !tx.customerId || !balanceByCustomerId.has(tx.customerId)) continue;
    const amt = Number(tx.amount);
    if (!Number.isFinite(amt) || amt <= 0) continue;

    if (tx.type === 'debt') {
      debtByCustomer.set(tx.customerId, (debtByCustomer.get(tx.customerId) || 0) + amt);
    } else if (tx.type === 'payment') {
      payByCustomer.set(tx.customerId, (payByCustomer.get(tx.customerId) || 0) + amt);
    }
  }

  let totalCollectedRaw = 0;
  let totalDebtRecordedRaw = 0;
  let rawPaymentsTotalRaw = 0;

  balanceByCustomerId.forEach((currentBalance, customerId) => {
    const customerDebt = debtByCustomer.get(customerId) || 0;
    const customerPay = payByCustomer.get(customerId) || 0;

    totalDebtRecordedRaw += customerDebt;
    rawPaymentsTotalRaw += customerPay;

    // A real payment can only cover the portion of remaining recorded debts that is no longer owed.
    const paidAgainstRemainingDebts = Math.max(0, customerDebt - currentBalance);
    const realCustomerCollected = Math.min(customerPay, paidAgainstRemainingDebts);
    if (realCustomerCollected > 0) {
      totalCollectedRaw += realCustomerCollected;
    }
  });

  const totalCollected =
    totalCollectedRaw < 0.005 ? 0 : Number(totalCollectedRaw.toFixed(2));
  const totalDebtRecorded = Number(totalDebtRecordedRaw.toFixed(2));
  const rawPaymentsTotal = Number(rawPaymentsTotalRaw.toFixed(2));

  const collectionDenominator = totalOutstandingDebt + totalCollected;
  const collectionRatePct =
    totalCollected <= 0 || collectionDenominator <= 0
      ? 0
      : Math.min(100, Math.round((totalCollected / collectionDenominator) * 100));

  return {
    totalCollected,
    collectionRatePct,
    totalDebtRecorded,
    rawPaymentsTotal
  };
}
