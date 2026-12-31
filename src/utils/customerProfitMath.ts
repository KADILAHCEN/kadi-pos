import { CreditTransaction, Order, OrderItem, Product } from '../types';

export interface ItemProfitDetail {
  productId: string;
  productName: string;
  quantity: number;
  sellingPrice: number;
  costPrice: number;
  hasMissingCost: boolean;
  itemProfit: number;
  isLossSale: boolean;
}

export interface InvoiceProfitSummary {
  orderId: string;
  orderNumber: string;
  date: string;
  total: number;
  paymentMethod: string;
  status: 'paid' | 'credit' | 'partial';
  profit: number;
  marginPct: number;
  hasMissingCost: boolean;
  hasLossSale: boolean;
  items: ItemProfitDetail[];
}

export interface RemainingDebtProfitResult {
  remainingDebtBalance: number;
  remainingDebtProfit: number;
  remainingDebtProfitPct: number;
  missingCostItemsCount: number;
  hasMissingCost: boolean;
  lossSalesCount: number;
  coveredDebtAmount: number;
}

export interface CustomerProfitDashboardData {
  totalSales: number;
  totalGrossProfit: number;
  profitMarginPct: number;
  paidInvoicesProfit: number;
  creditInvoicesProfit: number;
  remainingDebtBalance: number;
  remainingDebtProfit: number;
  remainingDebtProfitPct: number;
  averageInvoiceValue: number;
  invoicesCount: number;
  missingCostItemsCount: number;
  lossSalesCount: number;
  invoices: InvoiceProfitSummary[];
  topProfitableProducts: Array<{ name: string; profit: number; qty: number }>;
  topBoughtProducts: Array<{ name: string; qty: number; spent: number }>;
  monthlyTrend: Array<{ monthKey: string; label: string; profit: number; sales: number }>;
  thisMonthProfit: number;
  lastMonthProfit: number;
  monthOverMonthGrowthPct: number;
  isDebtOverdue: boolean;
}

function buildProductCostLookups(products: Product[]): {
  byId: Map<string, number>;
  byName: Map<string, number>;
} {
  const byId = new Map<string, number>();
  const byName = new Map<string, number>();
  for (const p of products) {
    if (typeof p.costPrice === 'number' && Number.isFinite(p.costPrice) && p.costPrice > 0) {
      if (p.id) byId.set(p.id, p.costPrice);
      const normName = (p.name || '').trim().toLowerCase();
      if (normName && !byName.has(normName)) {
        byName.set(normName, p.costPrice);
      }
    }
  }
  return { byId, byName };
}

function resolveItemCostPrice(
  item: Pick<OrderItem, 'productId' | 'productName' | 'costPrice'>,
  lookups: { byId: Map<string, number>; byName: Map<string, number> }
): number {
  if (typeof item.costPrice === 'number' && Number.isFinite(item.costPrice) && item.costPrice > 0) {
    return item.costPrice;
  }
  if (item.productId && lookups.byId.has(item.productId)) {
    return lookups.byId.get(item.productId) ?? 0;
  }
  const normName = (item.productName || '').trim().toLowerCase();
  if (normName && lookups.byName.has(normName)) {
    return lookups.byName.get(normName) ?? 0;
  }
  return 0;
}

function computeItemsValidProfit(
  items: OrderItem[],
  netTotal: number,
  rawGrossTotal: number,
  lookups: { byId: Map<string, number>; byName: Map<string, number> }
): {
  validProfit: number;
  missingCostCount: number;
  lossSalesCount: number;
} {
  let validProfit = 0;
  let missingCostCount = 0;
  let lossSalesCount = 0;

  let totalReturnedQty = 0;
  for (const item of items) {
    const origQty = Math.max(0, Number(item.quantity) || 0);
    const returnedQty = Math.min(origQty, Math.max(0, Number(item.returnedQty) || 0));
    totalReturnedQty += returnedQty;
  }

  // Handle money-only partial refunds or order-level discounts proportionally across items
  const netScale =
    rawGrossTotal > 0 && netTotal < rawGrossTotal && totalReturnedQty === 0
      ? Math.max(0, netTotal / rawGrossTotal)
      : 1;

  for (const item of items) {
    const origQty = Math.max(0, Number(item.quantity) || 0);
    const returnedQty = Math.min(origQty, Math.max(0, Number(item.returnedQty) || 0));
    const soldQty = Math.max(0, origQty - returnedQty);
    if (soldQty <= 0) continue;

    const sellingPrice = Math.max(0, Number(item.price) || 0);
    const costPrice = resolveItemCostPrice(item, lookups);

    // CRITICAL: Missing or 0.00 cost price MUST NEVER be treated as 100% profit (sellingPrice - 0).
    if (costPrice <= 0) {
      missingCostCount += 1;
      continue;
    }

    const origLineTotal =
      typeof item.total === 'number' && Number.isFinite(item.total)
        ? Math.max(0, item.total)
        : sellingPrice * origQty;
    const netLineRevenue = (origQty > 0 ? (origLineTotal * soldQty) / origQty : origLineTotal) * netScale;
    const effectiveUnitSell = soldQty > 0 ? netLineRevenue / soldQty : sellingPrice;

    if (effectiveUnitSell < costPrice) {
      lossSalesCount += 1;
    }

    const rawLineProfit = netLineRevenue - costPrice * soldQty;
    // Profit on an item can never exceed its net revenue
    const boundedLineProfit = Math.min(netLineRevenue, rawLineProfit);
    validProfit += boundedLineProfit;
  }

  // Never allow aggregate order profit to exceed its net amount
  validProfit = Math.min(netTotal, validProfit);

  return {
    validProfit,
    missingCostCount,
    lossSalesCount
  };
}

/**
 * Computes customer profit strictly on the customer's CURRENT remaining debt (`customerBalance`).
 * - Walks unpaid credit orders (and itemized debt transactions without an order) newest-to-oldest
 *   against `customerBalance` (matching FIFO settlement in `customerCreditFilter.ts`).
 * - As payments reduce `customerBalance`, the remaining-debt profit shrinks proportionally.
 * - Profit is always <= `customerBalance` (never exceeds remaining debt; 0 when balance <= 0).
 * - Products with missing or 0.00 cost contribute 0 profit (never treated as sellingPrice profit).
 * - Margin percentage is computed directly from `remainingDebtProfit / customerBalance * 100`.
 */
export function computeCustomerRemainingDebtProfit(
  orders: Order[],
  transactions: CreditTransaction[],
  products: Product[],
  customerBalance: number
): RemainingDebtProfitResult {
  const cleanBalance = Math.max(0, Number(customerBalance) || 0);
  if (cleanBalance <= 0.005) {
    return {
      remainingDebtBalance: 0,
      remainingDebtProfit: 0,
      remainingDebtProfitPct: 0,
      missingCostItemsCount: 0,
      hasMissingCost: false,
      lossSalesCount: 0,
      coveredDebtAmount: 0
    };
  }

  const lookups = buildProductCostLookups(products);
  const coveredReceiptNumbers = new Set<string>();

  type DebtEntry = {
    ts: number;
    seq: number;
    netTotal: number;
    validProfit: number;
    missingCostCount: number;
    lossSalesCount: number;
  };

  const debtEntries: DebtEntry[] = [];
  let seq = 0;

  for (const order of orders) {
    if (order.status === 'refunded' || order.paymentMethod !== 'credit') continue;
    if (order.orderNumber) coveredReceiptNumbers.add(order.orderNumber);

    const rawGross = Math.max(0, Number(order.grandTotal) || 0);
    const refunded =
      order.status === 'partially_refunded' ? Math.max(0, Number(order.refundedAmount) || 0) : 0;
    const netTotal = Math.max(0, rawGross - refunded);
    if (netTotal <= 0) continue;

    const items = Array.isArray(order.items) ? order.items : [];
    const { validProfit, missingCostCount, lossSalesCount } = computeItemsValidProfit(
      items,
      netTotal,
      rawGross,
      lookups
    );

    debtEntries.push({
      ts: order.date ? Date.parse(order.date) || 0 : 0,
      seq: seq++,
      netTotal,
      validProfit,
      missingCostCount,
      lossSalesCount
    });
  }

  for (const tx of transactions) {
    if (tx.type !== 'debt') continue;
    if (tx.receiptNumber && coveredReceiptNumbers.has(tx.receiptNumber)) continue;
    const items = Array.isArray(tx.items) ? tx.items : [];
    if (items.length === 0) continue;

    const netTotal = Math.max(0, Number(tx.amount) || 0);
    if (netTotal <= 0) continue;

    const { validProfit, missingCostCount, lossSalesCount } = computeItemsValidProfit(
      items,
      netTotal,
      netTotal,
      lookups
    );

    debtEntries.push({
      ts: tx.date ? Date.parse(tx.date) || 0 : 0,
      seq: seq++,
      netTotal,
      validProfit,
      missingCostCount,
      lossSalesCount
    });
  }

  // Newest debts remain unpaid in FIFO settlement
  debtEntries.sort((a, b) => {
    const diff = b.ts - a.ts;
    return diff !== 0 ? diff : a.seq - b.seq;
  });

  let unpaidPool = cleanBalance;
  let rawRemainingProfit = 0;
  let coveredDebtAmount = 0;
  let missingCostItemsCount = 0;
  let lossSalesCount = 0;

  for (const entry of debtEntries) {
    if (unpaidPool <= 0.005) break;
    const unpaidPortion = Math.min(unpaidPool, entry.netTotal);
    const ratio = entry.netTotal > 0 ? unpaidPortion / entry.netTotal : 0;

    rawRemainingProfit += entry.validProfit * ratio;
    coveredDebtAmount += unpaidPortion;
    missingCostItemsCount += entry.missingCostCount;
    lossSalesCount += entry.lossSalesCount;

    unpaidPool = Math.max(0, unpaidPool - unpaidPortion);
  }

  // Strict invariant: profit is ALWAYS part of current remaining debt and never exceeds it
  const boundedProfit = Number(Math.min(cleanBalance, rawRemainingProfit).toFixed(2));
  const profitPct =
    cleanBalance > 0 ? Number(((boundedProfit / cleanBalance) * 100).toFixed(1)) : 0;

  return {
    remainingDebtBalance: Number(cleanBalance.toFixed(2)),
    remainingDebtProfit: boundedProfit,
    remainingDebtProfitPct: profitPct,
    missingCostItemsCount,
    hasMissingCost: missingCostItemsCount > 0,
    lossSalesCount,
    coveredDebtAmount: Number(coveredDebtAmount.toFixed(2))
  };
}

export const computeCustomerProfitDashboard = (
  orders: Order[],
  products: Product[],
  customerBalance: number,
  lastActivityDate?: string,
  selectedMonthFilter?: string, // e.g. '2026-03' or 'all'
  selectedYearFilter?: string,   // e.g. '2026' or 'all'
  transactions: CreditTransaction[] = []
): CustomerProfitDashboardData => {
  const lookups = buildProductCostLookups(products);

  const completedOrders = orders.filter((o) => o.status !== 'refunded');

  let totalSales = 0;
  let totalGrossProfit = 0;
  let paidInvoicesProfit = 0;
  let creditInvoicesProfit = 0;
  let missingCostItemsCount = 0;
  let lossSalesCount = 0;

  const productProfitMap = new Map<string, { name: string; profit: number; qty: number }>();
  const productQtyMap = new Map<string, { name: string; qty: number; spent: number }>();

  const monthlyMap = new Map<string, { profit: number; sales: number }>();

  // Initialize last 6 months for trend
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    monthlyMap.set(key, { profit: 0, sales: 0 });
  }

  const invoiceSummaries: InvoiceProfitSummary[] = [];

  completedOrders.forEach((order) => {
    const orderDate = order.date ? new Date(order.date) : new Date();
    const yearStr = String(orderDate.getFullYear());
    const monthStr = `${yearStr}-${String(orderDate.getMonth() + 1).padStart(2, '0')}`;

    // Apply filters
    if (selectedYearFilter && selectedYearFilter !== 'all' && yearStr !== selectedYearFilter) {
      return;
    }
    if (selectedMonthFilter && selectedMonthFilter !== 'all' && monthStr !== selectedMonthFilter) {
      return;
    }

    let invoiceProfit = 0;
    let invoiceHasMissingCost = false;
    let invoiceHasLossSale = false;
    const itemDetails: ItemProfitDetail[] = [];

    order.items.forEach((item) => {
      const origQty = Math.max(0, Number(item.quantity) || 0);
      const returnedQty = Math.min(origQty, Math.max(0, Number(item.returnedQty) || 0));
      const soldQty = Math.max(0, origQty - returnedQty);
      const sellingPrice = item.price;
      const costPrice = resolveItemCostPrice(item, lookups);

      const hasMissingCost = costPrice <= 0;
      if (hasMissingCost) {
        missingCostItemsCount++;
        invoiceHasMissingCost = true;
      }

      let itemProfit = 0;
      let isLossSale = false;

      if (!hasMissingCost && soldQty > 0) {
        const rawProfit = (sellingPrice - costPrice) * soldQty;
        const origLineTotal =
          typeof item.total === 'number' && Number.isFinite(item.total)
            ? item.total
            : sellingPrice * origQty;
        const netLineTotal = origQty > 0 ? (origLineTotal * soldQty) / origQty : origLineTotal;
        // Bounded: profit cannot exceed total sales for the item
        itemProfit = Math.min(netLineTotal, rawProfit);
        if (sellingPrice < costPrice) {
          isLossSale = true;
          lossSalesCount++;
          invoiceHasLossSale = true;
        }
      }

      if (!hasMissingCost) {
        invoiceProfit += itemProfit;
      }

      itemDetails.push({
        productId: item.productId,
        productName: item.productName,
        quantity: soldQty > 0 ? soldQty : item.quantity,
        sellingPrice,
        costPrice,
        hasMissingCost,
        itemProfit,
        isLossSale
      });

      // Aggregate product profits & counts
      const pId = item.productId || item.productName;
      if (!hasMissingCost && soldQty > 0) {
        const curProf = productProfitMap.get(pId) || { name: item.productName, profit: 0, qty: 0 };
        curProf.profit += itemProfit;
        curProf.qty += soldQty;
        productProfitMap.set(pId, curProf);
      }

      if (soldQty > 0) {
        const curQty = productQtyMap.get(pId) || { name: item.productName, qty: 0, spent: 0 };
        curQty.qty += soldQty;
        curQty.spent += item.total;
        productQtyMap.set(pId, curQty);
      }
    });

    const netOrderTotal = Math.max(
      0,
      (Number(order.grandTotal) || 0) -
        (order.status === 'partially_refunded' ? Math.max(0, Number(order.refundedAmount) || 0) : 0)
    );
    invoiceProfit = Math.min(netOrderTotal, invoiceProfit);

    totalSales += netOrderTotal;
    totalGrossProfit += invoiceProfit;

    if (order.paymentMethod === 'credit') {
      creditInvoicesProfit += invoiceProfit;
    } else {
      paidInvoicesProfit += invoiceProfit;
    }

    const mBucket = monthlyMap.get(monthStr);
    if (mBucket) {
      mBucket.profit += invoiceProfit;
      mBucket.sales += netOrderTotal;
    } else {
      monthlyMap.set(monthStr, { profit: invoiceProfit, sales: netOrderTotal });
    }

    const marginPct = netOrderTotal > 0 ? Number(((invoiceProfit / netOrderTotal) * 100).toFixed(1)) : 0;
    const status: 'paid' | 'credit' | 'partial' =
      order.paymentMethod === 'credit' ? 'credit' : 'paid';

    invoiceSummaries.push({
      orderId: order.id,
      orderNumber: order.orderNumber,
      date: order.date || new Date().toISOString(),
      total: netOrderTotal,
      paymentMethod: order.paymentMethod,
      status,
      profit: invoiceProfit,
      marginPct,
      hasMissingCost: invoiceHasMissingCost,
      hasLossSale: invoiceHasLossSale,
      items: itemDetails
    });
  });

  const profitMarginPct = totalSales > 0 ? Number(((totalGrossProfit / totalSales) * 100).toFixed(1)) : 0;
  const averageInvoiceValue = completedOrders.length > 0 ? totalSales / completedOrders.length : 0;

  const remainingDebtStats = computeCustomerRemainingDebtProfit(
    orders,
    transactions,
    products,
    customerBalance
  );

  const topProfitableProducts = Array.from(productProfitMap.values())
    .sort((a, b) => b.profit - a.profit)
    .slice(0, 5);

  const topBoughtProducts = Array.from(productQtyMap.values())
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);

  const monthlyTrend = Array.from(monthlyMap.entries()).map(([monthKey, data]) => {
    const [y, m] = monthKey.split('-');
    const dateObj = new Date(parseInt(y), parseInt(m) - 1, 1);
    const label = dateObj.toLocaleDateString(undefined, { month: 'short', year: '2-digit' });
    return {
      monthKey,
      label,
      profit: Number(data.profit.toFixed(2)),
      sales: Number(data.sales.toFixed(2))
    };
  });

  const thisMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonthKey = `${lastMonthDate.getFullYear()}-${String(lastMonthDate.getMonth() + 1).padStart(2, '0')}`;

  const thisMonthProfit = monthlyMap.get(thisMonthKey)?.profit || 0;
  const lastMonthProfit = monthlyMap.get(lastMonthKey)?.profit || 0;

  let monthOverMonthGrowthPct = 0;
  if (lastMonthProfit > 0) {
    monthOverMonthGrowthPct = Number((((thisMonthProfit - lastMonthProfit) / lastMonthProfit) * 100).toFixed(1));
  } else if (thisMonthProfit > 0) {
    monthOverMonthGrowthPct = 100;
  }

  // Debt overdue alert: customer balance > 0 and last activity >= 15 days ago
  let isDebtOverdue = false;
  if (customerBalance > 0 && lastActivityDate) {
    const diffDays = Math.floor((Date.now() - new Date(lastActivityDate).getTime()) / 86_400_000);
    isDebtOverdue = diffDays >= 15;
  }

  return {
    totalSales: Number(totalSales.toFixed(2)),
    totalGrossProfit: Number(totalGrossProfit.toFixed(2)),
    profitMarginPct,
    paidInvoicesProfit: Number(paidInvoicesProfit.toFixed(2)),
    creditInvoicesProfit: Number(creditInvoicesProfit.toFixed(2)),
    remainingDebtBalance: remainingDebtStats.remainingDebtBalance,
    remainingDebtProfit: remainingDebtStats.remainingDebtProfit,
    remainingDebtProfitPct: remainingDebtStats.remainingDebtProfitPct,
    averageInvoiceValue: Number(averageInvoiceValue.toFixed(2)),
    invoicesCount: completedOrders.length,
    missingCostItemsCount,
    lossSalesCount,
    invoices: invoiceSummaries,
    topProfitableProducts,
    topBoughtProducts,
    monthlyTrend,
    thisMonthProfit: Number(thisMonthProfit.toFixed(2)),
    lastMonthProfit: Number(lastMonthProfit.toFixed(2)),
    monthOverMonthGrowthPct,
    isDebtOverdue
  };
};
