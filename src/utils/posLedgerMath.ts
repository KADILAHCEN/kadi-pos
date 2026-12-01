import { CreditTransaction, Customer, Order, SupplierInvoice } from '../types';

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
  productId?: string;
  quantity?: number;
  returnedQty?: number;
  costPrice?: number;
  cost?: number;
  price?: number;
  total?: number;
}

export interface SalesReportInvoiceInput {
  id?: string;
  status?: 'completed' | 'refunded' | 'partially_refunded';
  totalAmount?: number;
  grandTotal?: number;
  total?: number;
  costTotal?: number;
  totalCost?: number;
  cost?: number;
  profitTotal?: number;
  totalProfit?: number;
  profit?: number;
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
    const parsed = Number(product.costPrice);
    map.set(product.id, Number.isFinite(parsed) && parsed >= 0 ? parsed : 0);
  }
  return map;
}

/**
 * Resolves the actual unit purchase price (costPrice) of a sold order item:
 * 1. Always prefers the unit costPrice/cost captured on the order item at the moment of sale.
 * 2. Falls back to the product catalog's costPrice ONLY when the order item lacks a valid costPrice.
 * Never depends on unsold stock quantities.
 */
export function resolveOrderItemUnitCost(
  item: SalesReportItemInput,
  productCostMap?: Map<string, number>
): number {
  const rawItemCost = item.costPrice ?? item.cost;
  if (rawItemCost !== undefined && rawItemCost !== null) {
    const parsed = Number(rawItemCost);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return parsed;
    }
  }
  if (item.productId && productCostMap) {
    const catalogCost = productCostMap.get(item.productId);
    if (catalogCost !== undefined && Number.isFinite(catalogCost) && catalogCost >= 0) {
      return catalogCost;
    }
  }
  return 0;
}

export function calculateOrderSalesMetrics(
  invoice: SalesReportInvoiceInput,
  productCostMap?: Map<string, number>
): {
  amount: number;
  cost: number;
  profit: number;
  itemsCount: number;
} {
  if (invoice.status === 'refunded') {
    return { amount: 0, cost: 0, profit: 0, itemsCount: 0 };
  }

  // 1. Net sales revenue from the invoice itself
  const rawAmount = Math.max(
    0,
    Number(invoice.grandTotal ?? invoice.totalAmount ?? invoice.total ?? 0) || 0
  );
  const refunded =
    invoice.status === 'partially_refunded'
      ? Math.max(0, Number(invoice.refundedAmount) || 0)
      : 0;
  const amount = Math.max(0, rawAmount - refunded);

  // 2. COGS = sum(sold item qty * item purchase price at sale time)
  const items = Array.isArray(invoice.items) ? invoice.items : [];
  let itemsCount = 0;
  let itemsCost = 0;
  let totalReturnedQty = 0;

  for (const item of items) {
    const origQty = Math.max(0, Number(item.quantity ?? 1) || 0);
    const returnedQty = Math.min(origQty, Math.max(0, Number(item.returnedQty) || 0));
    const soldQty = Math.max(0, origQty - returnedQty);
    const unitCost = resolveOrderItemUnitCost(item, productCostMap);
    itemsCost += unitCost * soldQty;
    itemsCount += soldQty;
    totalReturnedQty += returnedQty;
  }

  let cost = 0;
  if (items.length > 0) {
    // Always trust line-item COGS over stored costTotal so corrupted/stock-polluted totals cannot inflate COGS
    if (
      invoice.status === 'partially_refunded' &&
      refunded > 0 &&
      totalReturnedQty <= 0 &&
      rawAmount > 0
    ) {
      cost = Math.max(0, itemsCost * (amount / rawAmount));
    } else {
      cost = Math.max(0, itemsCost);
    }
  } else {
    // Legacy summary invoice without item lines
    const storedCost = invoice.costTotal ?? invoice.totalCost ?? invoice.cost;
    const baseCost =
      storedCost !== undefined && storedCost !== null
        ? Math.max(0, Number(storedCost) || 0)
        : 0;
    if (invoice.status === 'partially_refunded' && refunded > 0 && rawAmount > 0) {
      cost = Math.max(0, baseCost * (amount / rawAmount));
    } else {
      cost = baseCost;
    }
  }

  // 3. Gross Profit = Sales - COGS of sold items
  const profit = amount - cost;

  return {
    amount: Number(amount.toFixed(2)),
    cost: Number(cost.toFixed(2)),
    profit: Number(profit.toFixed(2)),
    itemsCount: Number(itemsCount.toFixed(3))
  };
}

/**
 * Normalizes an Order's item costPrice and costTotal / profitTotal strictly from its sold items.
 * Preserves stable object identity if already consistent.
 */
export function normalizeOrderFinancials<T extends Order>(
  order: T,
  productCostMap?: Map<string, number>
): T {
  const items = Array.isArray(order.items) ? order.items : [];
  let itemsChanged = false;
  const nextItems = items.map((item) => {
    const resolvedCost = Number(resolveOrderItemUnitCost(item, productCostMap).toFixed(2));
    const currentCost = Number(item.costPrice);
    if (!Number.isFinite(currentCost) || currentCost < 0 || currentCost !== resolvedCost) {
      itemsChanged = true;
      return { ...item, costPrice: resolvedCost };
    }
    return item;
  });

  const metrics = calculateOrderSalesMetrics(
    itemsChanged ? { ...order, items: nextItems } : order,
    productCostMap
  );
  const currentCostTotal = Number(order.costTotal);
  const currentProfitTotal = Number(order.profitTotal);
  const totalsChanged =
    !Number.isFinite(currentCostTotal) ||
    !Number.isFinite(currentProfitTotal) ||
    Math.abs(currentCostTotal - metrics.cost) > 0.009 ||
    Math.abs(currentProfitTotal - metrics.profit) > 0.009;

  if (!itemsChanged && !totalsChanged) {
    return order;
  }

  return {
    ...order,
    items: itemsChanged ? nextItems : order.items,
    costTotal: metrics.cost,
    profitTotal: metrics.profit
  };
}

export function normalizeOrdersList(
  orders: Order[],
  products?: SalesReportProductInput[]
): Order[] {
  const costMap = products && products.length > 0 ? buildProductCostMap(products) : undefined;
  let anyChanged = false;
  const next = orders.map((order) => {
    const normalized = normalizeOrderFinancials(order, costMap);
    if (normalized !== order) anyChanged = true;
    return normalized;
  });
  return anyChanged ? next : orders;
}

/**
 * Canonical Sales Report Calculator:
 * Aggregates revenue, COGS, and gross profit strictly from sold items per invoice (never from unsold stock).
 */
export function calculateSalesReport(
  invoices: SalesReportInvoiceInput[],
  products?: SalesReportProductInput[]
): SalesReportResult {
  const productCostMap =
    products && products.length > 0 ? buildProductCostMap(products) : undefined;
  let totalAmount = 0;
  let totalCost = 0;
  let totalProfit = 0;
  let totalItems = 0;
  let activeInvoicesCount = 0;

  for (const invoice of invoices) {
    if (invoice.status === 'refunded') continue;
    activeInvoicesCount++;

    const metrics = calculateOrderSalesMetrics(invoice, productCostMap);
    totalAmount += metrics.amount;
    totalCost += metrics.cost;
    totalProfit += metrics.profit;
    totalItems += metrics.itemsCount;
  }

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
    const costPrice = Math.max(0, Number(product.costPrice) || 0);
    const salePrice = Math.max(0, Number(product.salePrice ?? product.price) || 0);
    const rawMin = product.minStock ?? product.lowStockThreshold ?? 5;
    const minStock = Math.max(0, Number(rawMin) || 0);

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

