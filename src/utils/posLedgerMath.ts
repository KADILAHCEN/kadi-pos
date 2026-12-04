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

export interface SaleLineInput {
  productId?: string | number;
  qty?: number;
  quantity?: number;
  returnedQty?: number;
  sellPrice?: number;
  price?: number;
  buyPrice?: number;
  costPrice?: number;
  cost?: number;
}

export interface SalesOnlyReportResult {
  totalSales: string;
  totalCost: string;
  totalProfit: string;
  profitPercent: string;
  totalQty: number;
  invoices: number;
}

export interface ProductProfitInput {
  sellPrice?: number;
  price?: number;
  buyPrice?: number;
  costPrice?: number;
  cost?: number;
}

export interface ProductProfitResult {
  sales: number;
  cost: number;
  profit: number;
  percent: string;
}

/**
 * Sales-only profit report calculator:
 * Computes totalSales, totalCost (COGS of sold items only), totalProfit, profitPercent, totalQty, and invoices
 * strictly from sold lines without ever reading unsold inventory stock.
 */
export function calculateReport(salesList: SaleLineInput[]): SalesOnlyReportResult {
  let totalSales = 0;
  let totalCost = 0;
  let totalProfit = 0;
  let totalQty = 0;

  for (const sale of salesList) {
    if (!sale) continue;
    const rawQty = Math.max(0, Number(sale.qty ?? sale.quantity ?? 0) || 0);
    const returnedQty = Math.min(rawQty, Math.max(0, Number(sale.returnedQty) || 0));
    const qty = Math.max(0, rawQty - returnedQty);
    const sellPrice = Math.max(0, Number(sale.sellPrice ?? sale.price ?? 0) || 0);
    const buyPrice = Math.max(0, Number(sale.buyPrice ?? sale.costPrice ?? sale.cost ?? 0) || 0);

    const saleTotal = qty * sellPrice;
    const costTotal = qty * buyPrice;
    const profit = saleTotal - costTotal;

    totalSales += saleTotal;
    totalCost += costTotal;
    totalProfit += profit;
    totalQty += qty;
  }

  const profitPercent = totalSales > 0 ? (totalProfit / totalSales) * 100 : 0;

  return {
    totalSales: totalSales.toFixed(2),
    totalCost: totalCost.toFixed(2),
    totalProfit: totalProfit.toFixed(2),
    profitPercent: `${profitPercent.toFixed(1)}%`,
    totalQty: Number(totalQty.toFixed(3)),
    invoices: salesList.length
  };
}

export const calculateSalesOnlyReport = calculateReport;

/**
 * Computes sales revenue, sold-item cost, profit, and profit margin percentage for a single product & sold quantity.
 */
export function getProductProfit(
  product: ProductProfitInput,
  qtySold: number
): ProductProfitResult {
  const qty = Math.max(0, Number(qtySold) || 0);
  const sellPrice = Math.max(0, Number(product?.sellPrice ?? product?.price ?? 0) || 0);
  const buyPrice = Math.max(0, Number(product?.buyPrice ?? product?.costPrice ?? product?.cost ?? 0) || 0);

  const salesAmount = qty * sellPrice;
  const costAmount = qty * buyPrice;
  const profit = salesAmount - costAmount;
  const percent = salesAmount > 0 ? (profit / salesAmount) * 100 : 0;

  return {
    sales: Number(salesAmount.toFixed(2)),
    cost: Number(costAmount.toFixed(2)),
    profit: Number(profit.toFixed(2)),
    percent: `${percent.toFixed(1)}%`
  };
}

export interface OrderItemBreakdown {
  productId: string;
  productName: string;
  qty: number;
  sales: number;
  cost: number;
  profit: number;
}

/**
 * Canonical Per-Line Sales/COGS/Profit Breakdown:
 * Distributes order-level discounts and money-only partial refunds proportionally across sold items
 * so that summing all item breakdowns strictly equals `calculateOrderSalesMetrics(invoice)`.
 */
export function calculateOrderItemBreakdowns(
  invoice: SalesReportInvoiceInput,
  productCostMap?: Map<string, number>
): OrderItemBreakdown[] {
  if (invoice.status === 'refunded') return [];
  const items = Array.isArray(invoice.items) ? invoice.items : [];
  if (items.length === 0) return [];

  const orderMetrics = calculateOrderSalesMetrics(invoice, productCostMap);
  const rawLines: Array<{
    productId: string;
    productName: string;
    qty: number;
    rawRevenue: number;
    rawCost: number;
  }> = [];

  for (const item of items) {
    const origQty = Math.max(0, Number(item.quantity ?? 1) || 0);
    const returnedQty = Math.min(origQty, Math.max(0, Number(item.returnedQty) || 0));
    const soldQty = Math.max(0, origQty - returnedQty);
    if (soldQty <= 0) continue;

    const unitPrice = Math.max(0, Number(item.price) || 0);
    const hasExplicitTotal = item.total !== undefined && item.total !== null && Number.isFinite(Number(item.total));
    const origLineTotal = hasExplicitTotal ? Math.max(0, Number(item.total) || 0) : unitPrice * origQty;
    const rawRevenue = origQty > 0 ? (origLineTotal * soldQty) / origQty : origLineTotal;
    const unitCost = resolveOrderItemUnitCost(item, productCostMap);
    const rawCost = unitCost * soldQty;

    rawLines.push({
      productId: item.productId || '',
      productName: (item as SalesReportItemInput & { productName?: string }).productName || '',
      qty: soldQty,
      rawRevenue,
      rawCost
    });
  }

  if (rawLines.length === 0) return [];

  const totalRawRevenue = rawLines.reduce((sum, l) => sum + l.rawRevenue, 0);
  const totalRawCost = rawLines.reduce((sum, l) => sum + l.rawCost, 0);
  const salesScale =
    totalRawRevenue > 0 ? orderMetrics.amount / totalRawRevenue : 0;
  const costScale =
    totalRawCost > 0 ? orderMetrics.cost / totalRawCost : 0;

  return rawLines.map((line) => {
    const sales =
      totalRawRevenue > 0
        ? line.rawRevenue * salesScale
        : orderMetrics.amount / rawLines.length;
    const cost = totalRawCost > 0 ? line.rawCost * costScale : 0;
    const profit = sales - cost;
    return {
      productId: line.productId,
      productName: line.productName,
      qty: Number(line.qty.toFixed(3)),
      sales: Number(sales.toFixed(4)),
      cost: Number(cost.toFixed(4)),
      profit: Number(profit.toFixed(4))
    };
  });
}

export interface InventoryReportProductInput {
  stock?: number;
  costPrice?: number;
  price?: number;
  salePrice?: number;
  lowStockThreshold?: number;
  minStock?: number;
}

export type ProductStockStatus = 'out_of_stock' | 'low_stock' | 'healthy';

/**
 * Canonical Stock Alert Classifier shared across POS, Inventory, K-Menu, Analytics & Home Summary:
 * - out_of_stock: stock <= 0
 * - low_stock: 0 < stock < 5 OR (minStock > 0 && stock <= minStock)
 * - healthy: everything else
 */
export function classifyProductStock(
  product: InventoryReportProductInput
): ProductStockStatus {
  const qty = Math.max(0, Number(product.stock) || 0);
  if (qty <= 0) return 'out_of_stock';
  const rawMin = product.minStock ?? product.lowStockThreshold ?? 5;
  const minStock = Math.max(0, Number(rawMin) || 0);
  if (qty < 5 || (minStock > 0 && qty <= minStock)) return 'low_stock';
  return 'healthy';
}

export interface InventoryReportResult {
  totalItems: number;
  totalCostValue: number;
  totalSaleValue: number;
  expectedProfit: number;
  inventoryMargin: number;
  lowStock: number;
  outOfStock: number;
  healthyCount: number;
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
  let healthyCount = 0;

  for (const product of products) {
    const qty = Math.max(0, Number(product.stock) || 0);
    const costPrice = Math.max(0, Number(product.costPrice) || 0);
    const salePrice = Math.max(0, Number(product.salePrice ?? product.price) || 0);

    totalItems += qty;
    totalCostValue += qty * costPrice;
    totalSaleValue += qty * salePrice;

    const status = classifyProductStock(product);
    if (status === 'out_of_stock') outOfStock++;
    else if (status === 'low_stock') lowStock++;
    else healthyCount++;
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
    outOfStock,
    healthyCount
  };
}

export interface InvoiceFilterOptions {
  query?: string;
  date?: string; // YYYY-MM-DD
  startDate?: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  paymentMethod?: string; // 'all' | PaymentMethod
}

export function extractInvoiceLocalDateYMD(isoOrDate: string | undefined | null): string {
  if (!isoOrDate) return '';
  const trimmed = String(isoOrDate).trim();
  if (!trimmed) return '';
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : '';
}

export function filterAndSortInvoices<T extends Order>(
  orders: T[],
  options: InvoiceFilterOptions = {}
): T[] {
  const query = (options.query || '').trim().toLowerCase();
  const exactDate = (options.date || '').trim();
  const startDate = (options.startDate || '').trim();
  const endDate = (options.endDate || '').trim();
  const method = (options.paymentMethod || 'all').trim();

  return orders
    .filter((o) => {
      if (method && method !== 'all' && o.paymentMethod !== method) {
        return false;
      }

      if (exactDate || startDate || endDate) {
        const ordDay = extractInvoiceLocalDateYMD(o.date);
        const isoDay = typeof o.date === 'string' ? o.date.slice(0, 10) : '';
        if (exactDate && ordDay !== exactDate && isoDay !== exactDate) {
          return false;
        }
        const comparableDay = ordDay || isoDay;
        if (startDate && (!comparableDay || comparableDay < startDate)) {
          return false;
        }
        if (endDate && (!comparableDay || comparableDay > endDate)) {
          return false;
        }
      }

      if (!query) return true;

      const numMatch = (o.orderNumber || '').toLowerCase().includes(query);
      const custMatch = (o.customerName || '').toLowerCase().includes(query);
      const phoneMatch = (o.customerPhone || '').toLowerCase().includes(query);
      const itemMatch = Array.isArray(o.items)
        ? o.items.some((it) => (it.productName || '').toLowerCase().includes(query))
        : false;

      return numMatch || custMatch || phoneMatch || itemMatch;
    })
    .slice()
    .sort((a, b) => {
      const ta = new Date(a.date).getTime();
      const tb = new Date(b.date).getTime();
      const safeA = Number.isNaN(ta) ? 0 : ta;
      const safeB = Number.isNaN(tb) ? 0 : tb;
      return safeB - safeA;
    });
}


