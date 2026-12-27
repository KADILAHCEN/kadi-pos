import { Order, OrderItem, Product } from '../types';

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

export interface CustomerProfitDashboardData {
  totalSales: number;
  totalGrossProfit: number;
  profitMarginPct: number;
  paidInvoicesProfit: number;
  creditInvoicesProfit: number;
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

export const computeCustomerProfitDashboard = (
  orders: Order[],
  products: Product[],
  customerBalance: number,
  lastActivityDate?: string,
  selectedMonthFilter?: string, // e.g. '2026-03' or 'all'
  selectedYearFilter?: string    // e.g. '2026' or 'all'
): CustomerProfitDashboardData => {
  const productCostMap = new Map<string, number>();
  products.forEach((p) => {
    if (typeof p.costPrice === 'number' && p.costPrice > 0) {
      productCostMap.set(p.id, p.costPrice);
    }
  });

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
      const sellingPrice = item.price;
      const costPrice =
        typeof item.costPrice === 'number' && item.costPrice > 0
          ? item.costPrice
          : productCostMap.get(item.productId) ?? 0;

      const hasMissingCost = costPrice <= 0;
      if (hasMissingCost) {
        missingCostItemsCount++;
      }

      let itemProfit = 0;
      let isLossSale = false;

      if (!hasMissingCost) {
        const rawProfit = (sellingPrice - costPrice) * item.quantity;
        // Bounded: profit cannot exceed total sales for the item
        itemProfit = Math.min(item.total, Math.max(0, rawProfit));
        if (sellingPrice < costPrice) {
          isLossSale = true;
          lossSalesCount++;
        }
      }

      if (!hasMissingCost) {
        invoiceProfit += itemProfit;
      }

      itemDetails.push({
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
        sellingPrice,
        costPrice,
        hasMissingCost,
        itemProfit,
        isLossSale
      });

      // Aggregate product profits & counts
      const pId = item.productId || item.productName;
      if (!hasMissingCost) {
        const curProf = productProfitMap.get(pId) || { name: item.productName, profit: 0, qty: 0 };
        curProf.profit += itemProfit;
        curProf.qty += item.quantity;
        productProfitMap.set(pId, curProf);
      }

      const curQty = productQtyMap.get(pId) || { name: item.productName, qty: 0, spent: 0 };
      curQty.qty += item.quantity;
      curQty.spent += item.total;
      productQtyMap.set(pId, curQty);
    });

    totalSales += order.grandTotal;
    totalGrossProfit += invoiceProfit;

    if (order.paymentMethod === 'credit') {
      creditInvoicesProfit += invoiceProfit;
    } else {
      paidInvoicesProfit += invoiceProfit;
    }

    const mBucket = monthlyMap.get(monthStr);
    if (mBucket) {
      mBucket.profit += invoiceProfit;
      mBucket.sales += order.grandTotal;
    } else {
      monthlyMap.set(monthStr, { profit: invoiceProfit, sales: order.grandTotal });
    }

    const marginPct = order.grandTotal > 0 ? Number(((invoiceProfit / order.grandTotal) * 100).toFixed(1)) : 0;
    const status: 'paid' | 'credit' | 'partial' =
      order.paymentMethod === 'credit' ? 'credit' : 'paid';

    invoiceSummaries.push({
      orderId: order.id,
      orderNumber: order.orderNumber,
      date: order.date || new Date().toISOString(),
      total: order.grandTotal,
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
