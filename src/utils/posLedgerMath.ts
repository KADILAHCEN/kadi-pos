import { CreditTransaction, Customer, Order, Product, SupplierInvoice } from '../types';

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
    map.set(product.id, Number(product.costPrice) || 0);
  }
  return map;
}

export function calculateOrderSalesMetrics(
  invoice: SalesReportInvoiceInput,
  _productCostMap?: Map<string, number>
): {
  amount: number;
  cost: number;
  profit: number;
  itemsCount: number;
} {
  if (invoice.status === 'refunded') {
    return { amount: 0, cost: 0, profit: 0, itemsCount: 0 };
  }

  // 1. Amount from the invoice itself
  const rawAmount = Number(invoice.grandTotal ?? invoice.totalAmount ?? invoice.total ?? 0) || 0;
  const refunded =
    invoice.status === 'partially_refunded'
      ? Math.max(0, Number(invoice.refundedAmount) || 0)
      : 0;
  const amount = Math.max(0, rawAmount - refunded);

  // 2. Cost from the invoice itself (never recalculated from products inventory table)
  let itemsCount = 0;
  let returnedCostFromItems = 0;
  let fallbackItemsCost = 0;

  for (const item of invoice.items || []) {
    const origQty = Number(item.quantity ?? 1) || 0;
    const returnedQty = Math.min(origQty, Math.max(0, Number(item.returnedQty) || 0));
    const soldQty = Math.max(0, origQty - returnedQty);
    const itemCost = Number(item.costPrice ?? item.cost ?? 0) || 0;
    fallbackItemsCost += itemCost * soldQty;
    returnedCostFromItems += itemCost * returnedQty;
    itemsCount += soldQty;
  }

  const storedCost = invoice.costTotal ?? invoice.totalCost ?? invoice.cost;
  let cost = 0;
  if (storedCost !== undefined && storedCost !== null) {
    const baseCost = Number(storedCost) || 0;
    if (invoice.status === 'partially_refunded' && refunded > 0) {
      if (returnedCostFromItems > 0) {
        cost = Math.max(0, baseCost - returnedCostFromItems);
      } else if (rawAmount > 0) {
        cost = Math.max(0, baseCost * (amount / rawAmount));
      } else {
        cost = baseCost;
      }
    } else {
      cost = baseCost;
    }
  } else {
    cost = fallbackItemsCost;
  }

  // 3. Profit from the invoice itself, or amount - cost
  let profit = 0;
  const storedProfit = invoice.profitTotal ?? invoice.totalProfit ?? invoice.profit;
  if (
    invoice.status !== 'partially_refunded' &&
    storedProfit !== undefined &&
    storedProfit !== null
  ) {
    profit = Number(storedProfit) || 0;
  } else {
    profit = amount - cost;
  }

  return {
    amount: Number(amount.toFixed(2)),
    cost: Number(cost.toFixed(2)),
    profit: Number(profit.toFixed(2)),
    itemsCount: Number(itemsCount.toFixed(3))
  };
}

/**
 * Canonical Sales Report Calculator:
 * Aggregates revenue, cost, and profit directly from the invoices (never from the products inventory table).
 */
export function calculateSalesReport(
  invoices: SalesReportInvoiceInput[],
  _products?: SalesReportProductInput[]
): SalesReportResult {
  let totalAmount = 0;
  let totalCost = 0;
  let totalProfit = 0;
  let totalItems = 0;
  let activeInvoicesCount = 0;

  for (const invoice of invoices) {
    if (invoice.status === 'refunded') continue;
    activeInvoicesCount++;

    const metrics = calculateOrderSalesMetrics(invoice);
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

export type InvoiceAuditIssueType =
  | 'excessive_cost'
  | 'missing_cost'
  | 'profit_mismatch'
  | 'zero_amount';

export interface InvoiceAuditItemDetail {
  productId: string;
  productName: string;
  qty: number;
  lineTotal: number;
  recordedUnitCost: number;
  catalogUnitCost: number;
}

export interface InvoiceAuditFinding {
  orderId: string;
  orderNumber: string;
  date: string;
  customerName?: string;
  issueType: InvoiceAuditIssueType;
  currentAmount: number;
  currentCost: number;
  currentProfit: number;
  suggestedAmount: number;
  suggestedCost: number;
  suggestedProfit: number;
  reasonAr: string;
  reasonEn: string;
  itemsSummary: string;
  itemDetails: InvoiceAuditItemDetail[];
}

export interface InvoiceAuditReport {
  totalScanned: number;
  cleanCount: number;
  flaggedCount: number;
  estimatedProfitDelta: number;
  findings: InvoiceAuditFinding[];
}

/**
 * Historical Invoice Auditor:
 * Scans completed / partially_refunded invoices to detect missing costs,
 * inflated/illogical costs exceeding sale revenue, or profit mismatches,
 * and suggests safe one-click repairs without modifying clean records.
 */
export function auditHistoricalInvoices(
  orders: Order[],
  products: Product[]
): InvoiceAuditReport {
  const productMap = new Map<string, Product>();
  for (const p of products) {
    if (p?.id) productMap.set(p.id, p);
  }

  const activeOrders = orders.filter((o) => o.status !== 'refunded');
  const findings: InvoiceAuditFinding[] = [];
  let estimatedProfitDelta = 0;

  for (const o of activeOrders) {
    const rawAmount = Number(o.grandTotal ?? 0) || 0;
    const refunded =
      o.status === 'partially_refunded' ? Math.max(0, Number(o.refundedAmount) || 0) : 0;
    const currentAmount = Number(Math.max(0, rawAmount - refunded).toFixed(2));
    const currentCost = Number((Number(o.costTotal) || 0).toFixed(2));
    const currentProfit = Number((Number(o.profitTotal) || 0).toFixed(2));

    let itemsSumTotal = 0;
    let itemsRecordedCost = 0;
    let itemsCatalogCost = 0;
    let hasPositiveCatalogCost = false;
    const itemDetails: InvoiceAuditItemDetail[] = [];

    for (const it of o.items || []) {
      const origQty = Number(it.quantity) || 0;
      const soldQty = Math.max(0, origQty - (Number(it.returnedQty) || 0));
      if (soldQty <= 0) continue;

      const rawLineTotal = Number(it.total) || (Number(it.price) || 0) * origQty;
      const lineTotal = origQty > 0 ? (rawLineTotal * soldQty) / origQty : rawLineTotal;
      const recordedUnitCost = Number(it.costPrice) || 0;
      const prod = productMap.get(it.productId);
      const catalogUnitCost = prod ? Number(prod.costPrice) || 0 : 0;

      if (catalogUnitCost > 0) hasPositiveCatalogCost = true;
      itemsSumTotal += lineTotal;
      itemsRecordedCost += recordedUnitCost * soldQty;

      // For unit/catalog estimation, avoid picking a wholesale carton price if it exceeds line sale price
      const safeCatalogUnit =
        catalogUnitCost > 0 && (lineTotal <= 0 || catalogUnitCost * soldQty <= lineTotal * 1.1)
          ? catalogUnitCost
          : recordedUnitCost > 0 && (lineTotal <= 0 || recordedUnitCost * soldQty <= lineTotal * 1.1)
          ? recordedUnitCost
          : 0;
      itemsCatalogCost += safeCatalogUnit * soldQty;

      itemDetails.push({
        productId: it.productId,
        productName: it.productName,
        qty: soldQty,
        lineTotal: Number(lineTotal.toFixed(2)),
        recordedUnitCost: Number(recordedUnitCost.toFixed(2)),
        catalogUnitCost: Number(catalogUnitCost.toFixed(2))
      });
    }

    const itemsSummary = (o.items || [])
      .slice(0, 3)
      .map((it) => `${it.productName} ×${Math.max(0, (it.quantity || 0) - (it.returnedQty || 0))}`)
      .join('، ');

    let issueType: InvoiceAuditIssueType | null = null;
    let suggestedAmount = currentAmount;
    let suggestedCost = currentCost;
    let reasonAr = '';
    let reasonEn = '';

    // 1. Zero invoice amount despite priced items
    if (currentAmount <= 0 && itemsSumTotal > 0.01) {
      issueType = 'zero_amount';
      suggestedAmount = Number(itemsSumTotal.toFixed(2));
      suggestedCost =
        currentCost > 0 && currentCost <= suggestedAmount * 1.1
          ? currentCost
          : Number((itemsCatalogCost > 0 ? itemsCatalogCost : suggestedAmount * 0.8).toFixed(2));
      reasonAr = 'مبلغ الفاتورة يساوي 0 رغم وجود سلع مسعرة بداخلها';
      reasonEn = 'Invoice total is 0 despite priced line items';
    }
    // 2. Excessive / illogical cost (cost > sale total * 1.15, or far above sum of item costs)
    else if (
      currentAmount > 0 &&
      (currentCost > currentAmount * 1.15 ||
        (itemsRecordedCost > 0 && currentCost > itemsRecordedCost * 1.5 && currentCost - itemsRecordedCost > 5))
    ) {
      issueType = 'excessive_cost';
      if (itemsRecordedCost > 0 && itemsRecordedCost <= currentAmount * 1.05) {
        suggestedCost = Number(itemsRecordedCost.toFixed(2));
      } else if (itemsCatalogCost > 0 && itemsCatalogCost <= currentAmount * 1.05) {
        suggestedCost = Number(itemsCatalogCost.toFixed(2));
      } else {
        // Fallback estimate (18% typical retail margin) editable by merchant
        suggestedCost = Number((currentAmount * 0.82).toFixed(2));
      }
      reasonAr =
        currentCost > currentAmount
          ? `التكلفة المسجلة (${currentCost.toFixed(2)}) أكبر من مبلغ البيع (${currentAmount.toFixed(2)}) وتُظهر خسارة وهمية`
          : `إجمالي تكلفة الفاتورة (${currentCost.toFixed(2)}) لا يطابق مجموع تكاليف السلع (${itemsRecordedCost.toFixed(2)})`;
      reasonEn = `Recorded cost (${currentCost.toFixed(2)}) exceeds normal range vs sale amount (${currentAmount.toFixed(2)})`;
    }
    // 3. Missing / zero cost on positive revenue invoice when catalog or item cost is known
    else if (
      currentAmount > 0 &&
      (o.costTotal === undefined || o.costTotal === null || currentCost <= 0) &&
      (itemsRecordedCost > 0 || hasPositiveCatalogCost)
    ) {
      issueType = 'missing_cost';
      if (itemsRecordedCost > 0 && itemsRecordedCost <= currentAmount * 1.1) {
        suggestedCost = Number(itemsRecordedCost.toFixed(2));
      } else if (itemsCatalogCost > 0 && itemsCatalogCost <= currentAmount * 1.1) {
        suggestedCost = Number(itemsCatalogCost.toFixed(2));
      } else {
        suggestedCost = Number((currentAmount * 0.82).toFixed(2));
      }
      reasonAr = 'تكلفة الفاتورة مفقودة (0) مما يظهر كامل المبلغ كربح صافٍ';
      reasonEn = 'Invoice cost is missing (0), inflating gross profit';
    }
    // 4. Stored profit mismatches (netAmount - costTotal) on completed invoice
    else if (
      o.status === 'completed' &&
      Math.abs(currentProfit - (currentAmount - currentCost)) > 0.5
    ) {
      issueType = 'profit_mismatch';
      suggestedCost = currentCost;
      reasonAr = `الربح المخزن (${currentProfit.toFixed(2)}) يختلف عن (المبلغ − التكلفة = ${(currentAmount - currentCost).toFixed(2)})`;
      reasonEn = `Stored profit (${currentProfit.toFixed(2)}) differs from amount − cost (${(currentAmount - currentCost).toFixed(2)})`;
    }

    if (issueType) {
      const suggestedProfit = Number((suggestedAmount - suggestedCost).toFixed(2));
      estimatedProfitDelta += suggestedProfit - currentProfit;
      findings.push({
        orderId: o.id,
        orderNumber: o.orderNumber,
        date: o.date,
        customerName: o.customerName,
        issueType,
        currentAmount,
        currentCost,
        currentProfit,
        suggestedAmount,
        suggestedCost,
        suggestedProfit,
        reasonAr,
        reasonEn,
        itemsSummary,
        itemDetails
      });
    }
  }

  // Sort most severe negative distortion / newest first
  findings.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return {
    totalScanned: activeOrders.length,
    cleanCount: Math.max(0, activeOrders.length - findings.length),
    flaggedCount: findings.length,
    estimatedProfitDelta: Number(estimatedProfitDelta.toFixed(2)),
    findings
  };
}


