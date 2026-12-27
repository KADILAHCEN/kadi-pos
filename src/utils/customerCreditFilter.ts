import { CreditTransaction, Order } from '../types';

export type CustomerCreditFilterTab = 'all' | 'debt' | 'payment' | 'invoices' | 'activity';
export type LedgerSettlementStatus = 'paid' | 'unpaid';

/**
 * Determines paid vs unpaid status for each CreditTransaction of a customer.
 * Walks debt transactions from newest to oldest against the customer's current balance:
 * the newest `customerBalance` worth of debt remains 'unpaid' (باقي),
 * while older settled debts are 'paid' (تخلص ✅).
 */
export function computeCreditTransactionPaidStatusMap(
  transactions: CreditTransaction[],
  customerBalance: number
): Map<string, LedgerSettlementStatus> {
  const statusMap = new Map<string, LedgerSettlementStatus>();
  let unpaidPool = Math.max(0, Number(customerBalance) || 0);

  const indexedDebts = transactions
    .map((tx, index) => ({ tx, index, ts: tx.date ? Date.parse(tx.date) || 0 : 0 }))
    .filter(({ tx }) => tx.type === 'debt')
    .sort((a, b) => {
      const diff = b.ts - a.ts;
      return diff !== 0 ? diff : a.index - b.index;
    });

  for (const { tx } of indexedDebts) {
    if (unpaidPool > 0.005) {
      statusMap.set(tx.id, 'unpaid');
      unpaidPool = Number(Math.max(0, unpaidPool - Math.max(0, Number(tx.amount) || 0)).toFixed(2));
    } else {
      statusMap.set(tx.id, 'paid');
    }
  }

  for (const tx of transactions) {
    if (tx.type === 'payment') {
      statusMap.set(tx.id, 'paid');
    }
  }

  return statusMap;
}

/**
 * Determines paid vs unpaid status for customer orders/invoices.
 * Cash/card/split or refunded orders are 'paid'; credit orders follow their linked debt status
 * or the remaining customer balance.
 */
export function computeCustomerOrderPaidStatusMap(
  customerOrders: Order[],
  transactions: CreditTransaction[],
  txStatusMap: Map<string, LedgerSettlementStatus>,
  customerBalance: number
): Map<string, LedgerSettlementStatus> {
  const orderStatusMap = new Map<string, LedgerSettlementStatus>();
  const debtByReceipt = new Map<string, CreditTransaction>();

  for (const tx of transactions) {
    if (tx.type === 'debt' && tx.receiptNumber && !debtByReceipt.has(tx.receiptNumber)) {
      debtByReceipt.set(tx.receiptNumber, tx);
    }
  }

  let fallbackUnpaidPool = Math.max(0, Number(customerBalance) || 0);
  const sortedOrders = customerOrders
    .map((ord) => ({ ord, ts: ord.date ? Date.parse(ord.date) || 0 : 0 }))
    .sort((a, b) => b.ts - a.ts)
    .map((e) => e.ord);

  for (const ord of sortedOrders) {
    if (ord.paymentMethod !== 'credit' || ord.status === 'refunded') {
      orderStatusMap.set(ord.id, 'paid');
      continue;
    }

    const linkedDebt = debtByReceipt.get(ord.orderNumber);
    if (linkedDebt) {
      orderStatusMap.set(ord.id, txStatusMap.get(linkedDebt.id) ?? 'unpaid');
      continue;
    }

    if (fallbackUnpaidPool > 0.005) {
      orderStatusMap.set(ord.id, 'unpaid');
      const net = Math.max(0, (Number(ord.grandTotal) || 0) - Math.max(0, Number(ord.refundedAmount) || 0));
      fallbackUnpaidPool = Number(Math.max(0, fallbackUnpaidPool - net).toFixed(2));
    } else {
      orderStatusMap.set(ord.id, 'paid');
    }
  }

  return orderStatusMap;
}

export function filterTransactionsByTab(
  transactions: CreditTransaction[],
  txStatusMap: Map<string, LedgerSettlementStatus>,
  filter: CustomerCreditFilterTab
): CreditTransaction[] {
  return transactions.filter((t) => {
    if (filter === 'all') return true;
    if (filter === 'debt') return t.type === 'debt' && txStatusMap.get(t.id) !== 'paid';
    if (filter === 'payment') return t.type === 'payment';
    return true;
  });
}

export function filterUnpaidInvoices(
  customerOrders: Order[],
  orderStatusMap: Map<string, LedgerSettlementStatus>
): Order[] {
  return customerOrders.filter((ord) => orderStatusMap.get(ord.id) !== 'paid');
}
