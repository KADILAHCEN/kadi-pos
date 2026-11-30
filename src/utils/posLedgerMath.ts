import { CreditTransaction, Customer, SupplierInvoice } from '../types';

export interface ExpectedDrawerResult {
  expectedCash: number;
  discrepancy: number;
  retainedFloatForNextDay: number;
  merchantWithdrawnCash: number;
}

export function calculateExpectedCashDrawer(params: {
  startingCash: number;
  cashSales: number;
  payIns: number;
  payOuts: number;
  creditCollectionsCash?: number;
  includeCreditCollections?: boolean;
  actualCashCounted: number;
  retainedFloatForNextDay?: number;
}): ExpectedDrawerResult {
  const expectedCash = Number(
    (
      (Number(params.startingCash) || 0) +
      (Number(params.cashSales) || 0) +
      (Number(params.payIns) || 0) -
      (Number(params.payOuts) || 0) +
      (params.includeCreditCollections ? Number(params.creditCollectionsCash) || 0 : 0)
    ).toFixed(2)
  );
  const actual = Number(params.actualCashCounted) || 0;
  const discrepancy = Number((actual - expectedCash).toFixed(2));
  const retainedFloatForNextDay = Number(
    Math.max(0, Number(params.retainedFloatForNextDay) || 0).toFixed(2)
  );
  const merchantWithdrawnCash = Number(
    Math.max(0, actual - retainedFloatForNextDay).toFixed(2)
  );
  return {
    expectedCash,
    discrepancy,
    retainedFloatForNextDay,
    merchantWithdrawnCash
  };
}

export interface FifoInvoiceAllocation {
  invoiceId: string;
  invoiceNumber: string;
  appliedAmount: number;
  nextPaidAmount: number;
  nextStatus: 'unpaid' | 'partial' | 'paid';
}

export function allocateSupplierFifoPayment(
  invoices: SupplierInvoice[],
  paymentAmount: number
): {
  allocations: FifoInvoiceAllocation[];
  totalApplied: number;
  unallocatedRemainder: number;
} {
  let remainingBudget = Math.max(0, Number(paymentAmount) || 0);
  const sorted = [...invoices]
    .filter((inv) => inv.status !== 'paid' && inv.totalAmount - inv.paidAmount > 0.001)
    .sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.createdAt || '').localeCompare(b.createdAt || ''));

  const allocations: FifoInvoiceAllocation[] = [];
  let totalApplied = 0;

  for (const inv of sorted) {
    if (remainingBudget <= 0.001) break;
    const due = Math.max(0, Number((inv.totalAmount - inv.paidAmount).toFixed(2)));
    const apply = Number(Math.min(due, remainingBudget).toFixed(2));
    if (apply <= 0) continue;

    const nextPaidAmount = Number((inv.paidAmount + apply).toFixed(2));
    const nextStatus: 'unpaid' | 'partial' | 'paid' =
      nextPaidAmount >= inv.totalAmount - 0.01 ? 'paid' : nextPaidAmount > 0 ? 'partial' : 'unpaid';

    allocations.push({
      invoiceId: inv.id,
      invoiceNumber: inv.invoiceNumber,
      appliedAmount: apply,
      nextPaidAmount,
      nextStatus
    });
    totalApplied = Number((totalApplied + apply).toFixed(2));
    remainingBudget = Number((remainingBudget - apply).toFixed(2));
  }

  return {
    allocations,
    totalApplied,
    unallocatedRemainder: remainingBudget
  };
}

export function calculateCustomerCreditBalance(
  customer: Pick<Customer, 'balance'>,
  transactions: CreditTransaction[],
  customerId: string
): {
  totalDebtRecorded: number;
  totalPaymentsRecorded: number;
  computedNetBalance: number;
  storedBalance: number;
  repaymentRatePct: number;
} {
  let totalDebtRecorded = 0;
  let totalPaymentsRecorded = 0;
  for (const tx of transactions) {
    if (tx.customerId !== customerId) continue;
    if (tx.type === 'debt') totalDebtRecorded += Number(tx.amount) || 0;
    else if (tx.type === 'payment') totalPaymentsRecorded += Number(tx.amount) || 0;
  }
  totalDebtRecorded = Number(totalDebtRecorded.toFixed(2));
  totalPaymentsRecorded = Number(totalPaymentsRecorded.toFixed(2));
  const computedNetBalance = Number(Math.max(0, totalDebtRecorded - totalPaymentsRecorded).toFixed(2));
  const repaymentRatePct =
    totalDebtRecorded > 0
      ? Math.min(100, Math.round((totalPaymentsRecorded / totalDebtRecorded) * 100))
      : 100;

  return {
    totalDebtRecorded,
    totalPaymentsRecorded,
    computedNetBalance,
    storedBalance: Number((customer.balance || 0).toFixed(2)),
    repaymentRatePct
  };
}

export interface SalesReportItemInput {
  productId: string;
  quantity?: number;
  returnedQty?: number;
  costPrice?: number;
  price?: number;
  total?: number;
}

export interface SalesReportInvoiceInput {
  id?: string;
  status?: 'completed' | 'refunded' | 'partially_refunded';
  totalAmount?: number;
  grandTotal?: number;
  refundedAmount?: number;
  items?: SalesReportItemInput[];
}

export interface SalesReportProductInput {
  id: string;
  costPrice?: number;
}

export interface SalesReportResult {
  totalAmount: number;
  totalCost: number;
  totalProfit: number;
  profitRatio: number;
  totalItems: number;
  totalInvoices: number;
}

export function buildProductCostMap(products: SalesReportProductInput[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const product of products) {
    if (!product || !product.id) continue;
    map.set(product.id, Number(product.costPrice) || 0);
  }
  return map;
}

export function calculateOrderSalesMetrics(
  invoice: SalesReportInvoiceInput,
  productCostMap: Map<string, number>
): {
  amount: number;
  cost: number;
  profit: number;
  itemsCount: number;
} {
  if (invoice.status === 'refunded') {
    return { amount: 0, cost: 0, profit: 0, itemsCount: 0 };
  }

  const rawAmount = Number(invoice.totalAmount ?? invoice.grandTotal ?? 0) || 0;
  const refunded =
    invoice.status === 'partially_refunded'
      ? Math.max(0, Number(invoice.refundedAmount) || 0)
      : 0;
  const amount = Math.max(0, rawAmount - refunded);

  let cost = 0;
  let itemsCount = 0;

  for (const item of invoice.items || []) {
    const qty = Math.max(0, (Number(item.quantity) || 0) - (Number(item.returnedQty) || 0));
    const catalogCost = productCostMap.get(item.productId);
    // Use per-sold-item purchase cost only (never total inventory stock value)
    const unitCost = catalogCost !== undefined ? catalogCost : Number(item.costPrice) || 0;
    cost += qty * unitCost;
    itemsCount += qty;
  }

  return {
    amount: Number(amount.toFixed(2)),
    cost: Number(cost.toFixed(2)),
    profit: Number((amount - cost).toFixed(2)),
    itemsCount: Number(itemsCount.toFixed(3))
  };
}

/**
 * Canonical Sales Report Calculator:
 * Sums each invoice's revenue and computes COGS strictly per sold item
 * (qty * product.costPrice), completely isolated from stock capital.
 */
export function calculateSalesReport(
  invoices: SalesReportInvoiceInput[],
  products: SalesReportProductInput[]
): SalesReportResult {
  const productCostMap = buildProductCostMap(products);

  let totalAmount = 0;
  let totalCost = 0;
  let totalItems = 0;
  let activeInvoicesCount = 0;

  for (const invoice of invoices) {
    if (invoice.status === 'refunded') continue;
    activeInvoicesCount++;

    const rawAmount = Number(invoice.totalAmount ?? invoice.grandTotal ?? 0) || 0;
    const refunded =
      invoice.status === 'partially_refunded'
        ? Math.max(0, Number(invoice.refundedAmount) || 0)
        : 0;
    totalAmount += Math.max(0, rawAmount - refunded);

    for (const item of invoice.items || []) {
      const qty = Math.max(0, (Number(item.quantity) || 0) - (Number(item.returnedQty) || 0));
      const liveCost = productCostMap.get(item.productId);
      const costPrice = liveCost !== undefined ? liveCost : Number(item.costPrice) || 0;

      totalCost += qty * costPrice;
      totalItems += qty;
    }
  }

  const totalProfit = totalAmount - totalCost;
  const profitRatio = totalAmount > 0 ? (totalProfit / totalAmount) * 100 : 0;

  return {
    totalAmount: Number(totalAmount.toFixed(2)),
    totalCost: Number(totalCost.toFixed(2)),
    totalProfit: Number(totalProfit.toFixed(2)),
    profitRatio: Number(profitRatio.toFixed(1)),
    totalItems: Number(totalItems.toFixed(3)),
    totalInvoices: activeInvoicesCount
  };
}

export interface InventoryReportProductInput {
  stock?: number;
  costPrice?: number;
  price?: number;
  salePrice?: number;
  lowStockThreshold?: number;
  minStock?: number;
}

export interface InventoryReportResult {
  totalItems: number;
  totalCostValue: number;
  totalSaleValue: number;
  expectedProfit: number;
  inventoryMargin: number;
  lowStock: number;
  outOfStock: number;
}

/**
 * Canonical Inventory Valuation Calculator:
 * Evaluates current stock capital, retail value, expected stock profit, and stock alerts.
 */
export function calculateInventoryReport(
  products: InventoryReportProductInput[]
): InventoryReportResult {
  let totalItems = 0;
  let totalCostValue = 0;
  let totalSaleValue = 0;
  let lowStock = 0;
  let outOfStock = 0;

  for (const product of products) {
    const qty = Math.max(0, Number(product.stock) || 0);
    const costPrice = Number(product.costPrice) || 0;
    const salePrice = Number(product.salePrice ?? product.price) || 0;
    const minStock = product.minStock ?? product.lowStockThreshold ?? 5;

    totalItems += qty;
    totalCostValue += qty * costPrice;
    totalSaleValue += qty * salePrice;

    if (qty === 0) outOfStock++;
    else if (qty <= minStock) lowStock++;
  }

  const expectedProfit = totalSaleValue - totalCostValue;
  const inventoryMargin = totalSaleValue > 0 ? (expectedProfit / totalSaleValue) * 100 : 0;

  return {
    totalItems: Number(totalItems.toFixed(3)),
    totalCostValue: Number(totalCostValue.toFixed(2)),
    totalSaleValue: Number(totalSaleValue.toFixed(2)),
    expectedProfit: Number(expectedProfit.toFixed(2)),
    inventoryMargin: Number(inventoryMargin.toFixed(1)),
    lowStock,
    outOfStock
  };
}

