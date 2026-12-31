import { Customer, CreditTransaction, Order, Product } from '../types';
import { toLocalDateYMD } from './expenses';
import { resolveOrderItemExpiryDate } from './invoiceExpiry';

export interface DebtPurchaseLineItem {
  id: string;
  productId?: string;
  date: string;
  sourceLabel: string;
  description: string;
  expiryDate?: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  total: number;
  isLinkedOrderItem?: boolean;
}

export interface DebtPaymentLineItem {
  id: string;
  date: string;
  amount: number;
  notes: string;
  recordedBy: string;
}

export interface DebtInvoiceOrderGroup {
  id: string;
  orderNumber: string;
  date: string;
  total: number;
  items: DebtPurchaseLineItem[];
  isLinkedOrder: boolean;
}

export interface CustomerDebtInvoicePeriodFilter {
  startDate?: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
}

export interface CustomerDebtInvoiceData {
  customer: Customer;
  purchaseItems: DebtPurchaseLineItem[];
  paymentItems: DebtPaymentLineItem[];
  invoices: DebtInvoiceOrderGroup[];
  totalPurchasesDebt: number;
  totalPayments: number;
  remainingDebt: number;
  customerCurrentBalance: number;
  ordersCount: number;
  periodStart?: string;
  periodEnd?: string;
  isFilteredByPeriod: boolean;
}

function isDateWithinPeriod(
  isoOrDate: string | undefined,
  startDate?: string,
  endDate?: string
): boolean {
  if (!startDate && !endDate) return true;
  const ymd = toLocalDateYMD(isoOrDate);
  if (!ymd) return false;
  if (startDate && ymd < startDate) return false;
  if (endDate && ymd > endDate) return false;
  return true;
}

export function buildCustomerDebtInvoiceData(
  customer: Customer,
  creditTransactions: CreditTransaction[],
  orders: Order[],
  language: 'ar' | 'fr' | 'en' = 'ar',
  period?: CustomerDebtInvoicePeriodFilter,
  products?: Product[]
): CustomerDebtInvoiceData {
  const isAr = language === 'ar';
  const periodStart = period?.startDate?.trim() || undefined;
  const periodEnd = period?.endDate?.trim() || undefined;
  const isFilteredByPeriod = Boolean(periodStart || periodEnd);

  const custTxs = creditTransactions
    .filter((tx) => tx.customerId === customer.id)
    .filter((tx) => isDateWithinPeriod(tx.date, periodStart, periodEnd))
    .slice()
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const debtTxs = custTxs.filter((tx) => tx.type === 'debt');
  const paymentTxs = custTxs.filter((tx) => tx.type === 'payment');

  const purchaseItems: DebtPurchaseLineItem[] = [];
  const invoices: DebtInvoiceOrderGroup[] = [];
  const linkedOrderIds = new Set<string>();

  debtTxs.forEach((tx) => {
    const linkedOrder = tx.receiptNumber
      ? orders.find(
          (o) =>
            o.orderNumber === tx.receiptNumber &&
            (o.status === 'completed' || o.status === 'partially_refunded')
        )
      : undefined;

    if (linkedOrder && linkedOrder.items.length > 0) {
      linkedOrderIds.add(linkedOrder.id);
      const groupItems: DebtPurchaseLineItem[] = [];
      const itemsSubtotalSum = linkedOrder.items.reduce((sum, it) => sum + it.total, 0);

      linkedOrder.items.forEach((it, idx) => {
        const desc = [
          it.productName,
          it.variantName ? `(${it.variantName})` : '',
          it.modifiers && it.modifiers.length > 0 ? `[${it.modifiers.join('، ')}]` : ''
        ]
          .filter(Boolean)
          .join(' ');

        const row: DebtPurchaseLineItem = {
          id: `${tx.id}-ord-${idx}`,
          productId: it.productId,
          date: linkedOrder.date || tx.date,
          sourceLabel: linkedOrder.orderNumber,
          description: desc,
          expiryDate: resolveOrderItemExpiryDate(it, products) || undefined,
          quantity: it.quantity,
          unitPrice: it.price,
          discount: it.discount || 0,
          total: it.total,
          isLinkedOrderItem: true
        };
        purchaseItems.push(row);
        groupItems.push(row);
      });

      // Account for order-level extra tax/discount difference if order grandTotal differs from sum of line totals
      const taxOrAdjDiff = Number((linkedOrder.grandTotal - itemsSubtotalSum).toFixed(2));
      if (Math.abs(taxOrAdjDiff) >= 0.01) {
        const adjRow: DebtPurchaseLineItem = {
          id: `${tx.id}-ord-adj`,
          date: linkedOrder.date || tx.date,
          sourceLabel: linkedOrder.orderNumber,
          description:
            taxOrAdjDiff > 0
              ? isAr
                ? `الضريبة المضافة (${linkedOrder.orderNumber})`
                : `Tax Adjustment (${linkedOrder.orderNumber})`
              : isAr
              ? `خصم إضافي على الفاتورة (${linkedOrder.orderNumber})`
              : `Order Discount (${linkedOrder.orderNumber})`,
          quantity: 1,
          unitPrice: taxOrAdjDiff,
          discount: 0,
          total: taxOrAdjDiff,
          isLinkedOrderItem: true
        };
        purchaseItems.push(adjRow);
        groupItems.push(adjRow);
      }

      invoices.push({
        id: linkedOrder.id,
        orderNumber: linkedOrder.orderNumber,
        date: linkedOrder.date || tx.date,
        total: Number(linkedOrder.grandTotal.toFixed(2)),
        items: groupItems,
        isLinkedOrder: true
      });
    } else if (Array.isArray(tx.items) && tx.items.length > 0) {
      const groupItems: DebtPurchaseLineItem[] = [];
      const refLabel = tx.receiptNumber || (isAr ? 'تقييد مفصل' : 'Détail crédit');
      tx.items.forEach((it, idx) => {
        const lineTotal = Number((it.total ?? it.price * it.quantity - (it.discount || 0)).toFixed(2));
        const row: DebtPurchaseLineItem = {
          id: `${tx.id}-it-${idx}`,
          productId: it.productId,
          date: tx.date,
          sourceLabel: refLabel,
          description: it.variantName ? `${it.productName} (${it.variantName})` : it.productName,
          expiryDate: resolveOrderItemExpiryDate(it, products) || undefined,
          quantity: it.quantity,
          unitPrice: it.price,
          discount: it.discount || 0,
          total: lineTotal,
          isLinkedOrderItem: false
        };
        purchaseItems.push(row);
        groupItems.push(row);
      });
      invoices.push({
        id: tx.id,
        orderNumber: refLabel,
        date: tx.date,
        total: Number(tx.amount.toFixed(2)),
        items: groupItems,
        isLinkedOrder: false
      });
    } else {
      const refLabel = tx.receiptNumber || (isAr ? 'تقييد يدوي' : 'Ledger');
      const row: DebtPurchaseLineItem = {
        id: tx.id,
        date: tx.date,
        sourceLabel: refLabel,
        description:
          tx.notes ||
          (isAr ? 'مشتريات سلع على الحساب (كناش الكريدي)' : 'Credit merchandise purchase'),
        quantity: 1,
        unitPrice: tx.amount,
        discount: 0,
        total: tx.amount,
        isLinkedOrderItem: false
      };
      purchaseItems.push(row);
      invoices.push({
        id: tx.id,
        orderNumber: refLabel,
        date: tx.date,
        total: Number(tx.amount.toFixed(2)),
        items: [row],
        isLinkedOrder: false
      });
    }
  });

  // Also include any completed credit orders belonging to this customer that didn't match a tx.receiptNumber
  const extraCreditOrders = orders.filter(
    (o) =>
      (o.status === 'completed' || o.status === 'partially_refunded') &&
      o.paymentMethod === 'credit' &&
      !linkedOrderIds.has(o.id) &&
      (o.customerId === customer.id || (o.customerName && o.customerName === customer.name)) &&
      isDateWithinPeriod(o.date, periodStart, periodEnd)
  );

  extraCreditOrders.forEach((ord) => {
    linkedOrderIds.add(ord.id);
    const groupItems: DebtPurchaseLineItem[] = [];
    const itemsSum = ord.items.reduce((s, it) => s + it.total, 0);
    ord.items.forEach((it, idx) => {
      const desc = [
        it.productName,
        it.variantName ? `(${it.variantName})` : '',
        it.modifiers && it.modifiers.length > 0 ? `[${it.modifiers.join('، ')}]` : ''
      ]
        .filter(Boolean)
        .join(' ');

      const row: DebtPurchaseLineItem = {
        id: `${ord.id}-extra-${idx}`,
        productId: it.productId,
        date: ord.date,
        sourceLabel: ord.orderNumber,
        description: desc,
        expiryDate: resolveOrderItemExpiryDate(it, products) || undefined,
        quantity: it.quantity,
        unitPrice: it.price,
        discount: it.discount || 0,
        total: it.total,
        isLinkedOrderItem: true
      };
      purchaseItems.push(row);
      groupItems.push(row);
    });

    const diff = Number((ord.grandTotal - itemsSum).toFixed(2));
    if (Math.abs(diff) >= 0.01) {
      const adjRow: DebtPurchaseLineItem = {
        id: `${ord.id}-extra-adj`,
        date: ord.date,
        sourceLabel: ord.orderNumber,
        description:
          diff > 0
            ? isAr
              ? `الضريبة المضافة (${ord.orderNumber})`
              : `Tax Adjustment (${ord.orderNumber})`
            : isAr
            ? `خصم إضافي على الفاتورة (${ord.orderNumber})`
            : `Order Discount (${ord.orderNumber})`,
        quantity: 1,
        unitPrice: diff,
        discount: 0,
        total: diff,
        isLinkedOrderItem: true
      };
      purchaseItems.push(adjRow);
      groupItems.push(adjRow);
    }

    invoices.push({
      id: ord.id,
      orderNumber: ord.orderNumber,
      date: ord.date,
      total: Number(ord.grandTotal.toFixed(2)),
      items: groupItems,
      isLinkedOrder: true
    });
  });

  const paymentItems: DebtPaymentLineItem[] = paymentTxs.map((tx) => ({
    id: tx.id,
    date: tx.date,
    amount: tx.amount,
    notes: tx.notes || (isAr ? 'دفعة سداد دين' : 'Debt repayment'),
    recordedBy: tx.recordedBy || (isAr ? 'الكاشير' : 'Cashier')
  }));

  const recordedPurchasesTotal = Number(
    purchaseItems.reduce((sum, it) => sum + it.total, 0).toFixed(2)
  );
  const totalPayments = Number(
    paymentItems.reduce((sum, it) => sum + it.amount, 0).toFixed(2)
  );

  // Reconcile with customer's live balance only when viewing the full unfiltered statement
  const customerCurrentBalance = Number(Math.max(0, customer.balance).toFixed(2));
  if (!isFilteredByPeriod) {
    const expectedGrossDebt = Number((customerCurrentBalance + totalPayments).toFixed(2));
    const missingPriorBalance = Number((expectedGrossDebt - recordedPurchasesTotal).toFixed(2));

    if (missingPriorBalance > 0.01) {
      const priorRow: DebtPurchaseLineItem = {
        id: `prior-bal-${customer.id}`,
        date: customer.createdAt || new Date().toISOString(),
        sourceLabel: isAr ? 'رصيد سابق' : 'Prior Bal.',
        description: isAr
          ? 'رصيد دين افتتاحي سابق ومشتريات سابقة غير مفصلة'
          : 'Opening / prior unitemized credit balance',
        quantity: 1,
        unitPrice: missingPriorBalance,
        discount: 0,
        total: missingPriorBalance,
        isLinkedOrderItem: false
      };
      purchaseItems.unshift(priorRow);
      invoices.unshift({
        id: priorRow.id,
        orderNumber: priorRow.sourceLabel,
        date: priorRow.date,
        total: missingPriorBalance,
        items: [priorRow],
        isLinkedOrder: false
      });
    }
  }

  const totalPurchasesDebt = Number(
    purchaseItems.reduce((sum, it) => sum + it.total, 0).toFixed(2)
  );

  invoices.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const remainingDebt = isFilteredByPeriod
    ? Number(Math.max(0, totalPurchasesDebt - totalPayments).toFixed(2))
    : customerCurrentBalance;

  return {
    customer,
    purchaseItems,
    paymentItems,
    invoices,
    totalPurchasesDebt,
    totalPayments,
    remainingDebt,
    customerCurrentBalance,
    ordersCount: invoices.length,
    periodStart,
    periodEnd,
    isFilteredByPeriod
  };
}
