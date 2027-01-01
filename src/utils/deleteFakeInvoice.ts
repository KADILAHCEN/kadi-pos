import {
  CreditTransaction,
  Customer,
  EmergencyOpeningSession,
  Order,
  Product,
  Shift,
  StockMovement
} from '../types';
import { resolveOrderPaymentStatus } from './invoiceArchive';
import { buildProductCostMap, calculateOrderSalesMetrics } from './posLedgerMath';
import { isCreditTxLinkedToOrderNumber } from './creditCollectionMath';

export function recalculateCustomerLedger(
  customerId: string,
  allTxs: CreditTransaction[],
  stampNowMs?: number
): { updatedTxs: CreditTransaction[]; finalBalance: number } {
  const custTxs = allTxs
    .filter((tx) => tx.customerId === customerId)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const others = allTxs.filter((tx) => tx.customerId !== customerId);

  let running = 0;
  const rebuiltAsc = custTxs.map((tx) => {
    const prevBal = Number(running.toFixed(2));
    if (tx.type === 'debt') {
      running = Number((running + tx.amount).toFixed(2));
    } else {
      running = Math.max(0, Number((running - tx.amount).toFixed(2)));
    }
    return {
      ...tx,
      previousBalance: prevBal,
      newBalance: running,
      ...(stampNowMs ? { updatedAt: stampNowMs } : {})
    };
  });

  const merged = [...[...rebuiltAsc].reverse(), ...others].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );
  return { updatedTxs: merged, finalBalance: Number(running.toFixed(2)) };
}

function rollbackShiftSnapshotForDeletedOrder(
  shift: Shift,
  order: Order,
  metrics: { amount: number; cost: number; profit: number },
  nowMs: number
): Shift {
  if (shift.status !== 'closed' || !shift.closedAt) return shift;
  const ordTs = Date.parse(order.date || '');
  const openTs = Date.parse(shift.openedAt || '');
  const closeTs = Date.parse(shift.closedAt || '');
  if (!Number.isFinite(ordTs) || !Number.isFinite(openTs) || !Number.isFinite(closeTs)) {
    return shift;
  }
  if (ordTs < openTs || ordTs > closeTs) return shift;

  if (order.status === 'refunded') {
    const refundAmt = Number(order.refundedAmount || order.grandTotal || 0);
    return {
      ...shift,
      totalRefunds: Math.max(0, Number(((shift.totalRefunds || 0) - refundAmt).toFixed(2))),
      updatedAt: nowMs
    };
  }

  const netOrderAmount = metrics.amount;
  const netOrderCost = metrics.cost;
  const orderTax = Number(order.taxTotal) || 0;

  let cashSub = 0;
  let cardSub = 0;
  let applePaySub = 0;
  let creditSub = 0;
  const resolvedPay = resolveOrderPaymentStatus(order);

  if (order.paymentMethod === 'cash') {
    cashSub = netOrderAmount;
  } else if (order.paymentMethod === 'card') {
    cardSub = netOrderAmount;
  } else if (order.paymentMethod === 'apple_pay') {
    applePaySub = netOrderAmount;
  } else if (order.paymentMethod === 'credit') {
    creditSub = resolvedPay.remainingAmount;
  } else if (order.paymentMethod === 'split' && order.splitDetails) {
    cashSub = Number(order.splitDetails.cash || 0);
    cardSub = Number(order.splitDetails.card || 0);
    applePaySub = Number(order.splitDetails.applePay || 0);
    creditSub = resolvedPay.remainingAmount;
  }

  const nextGrossSales = Math.max(0, Number(((shift.grossSales || 0) - netOrderAmount).toFixed(2)));
  const nextTaxes = Math.max(0, Number(((shift.taxesCollected || 0) - orderTax).toFixed(2)));
  const nextNetSales = Number((nextGrossSales - nextTaxes).toFixed(2));
  const nextCost = Math.max(0, Number(((shift.totalCostOfGoods || 0) - netOrderCost).toFixed(2)));
  const nextGrossProfit = Number((nextNetSales - nextCost).toFixed(2));
  const nextExpenses = Number(shift.totalExpenses || 0);
  const nextNetProfit = Number((nextGrossProfit - nextExpenses).toFixed(2));

  return {
    ...shift,
    totalCashSales: Math.max(0, Number(((shift.totalCashSales || 0) - cashSub).toFixed(2))),
    totalCardSales: Math.max(0, Number(((shift.totalCardSales || 0) - cardSub).toFixed(2))),
    totalApplePaySales: Math.max(0, Number(((shift.totalApplePaySales || 0) - applePaySub).toFixed(2))),
    totalCreditSales: Math.max(0, Number(((shift.totalCreditSales || 0) - creditSub).toFixed(2))),
    grossSales: nextGrossSales,
    taxesCollected: nextTaxes,
    netSales: nextNetSales,
    totalCostOfGoods: nextCost,
    grossProfit: nextGrossProfit,
    netProfit: nextNetProfit,
    updatedAt: nowMs
  };
}

function rollbackEmergencySessionForDeletedOrder(
  sess: EmergencyOpeningSession,
  order: Order
): EmergencyOpeningSession {
  if (!order.isEmergencyOvertime) return sess;
  const matchesId = order.emergencySessionId && sess.id === order.emergencySessionId;
  let matchesWindow = false;
  if (!order.emergencySessionId) {
    const ordTs = Date.parse(order.date || '');
    const openTs = Date.parse(sess.openedAt || '');
    const closeTs = sess.closedAt ? Date.parse(sess.closedAt) : Infinity;
    matchesWindow = Number.isFinite(ordTs) && Number.isFinite(openTs) && ordTs >= openTs && ordTs <= closeTs;
  }
  if (!matchesId && !matchesWindow) return sess;

  const resolvedPay = resolveOrderPaymentStatus(order);
  const cashDelta =
    order.paymentMethod === 'cash'
      ? order.grandTotal
      : order.paymentMethod === 'split'
      ? order.splitDetails?.cash || 0
      : 0;
  const creditDelta = resolvedPay.remainingAmount;

  return {
    ...sess,
    ordersCount: Math.max(0, (sess.ordersCount || 0) - 1),
    totalSales: Math.max(0, Number(((sess.totalSales || 0) - order.grandTotal).toFixed(2))),
    cashSales: Math.max(0, Number(((sess.cashSales || 0) - cashDelta).toFixed(2))),
    creditSales: Math.max(0, Number(((sess.creditSales || 0) - creditDelta).toFixed(2)))
  };
}

export interface DeleteFakeInvoicePlan {
  ok: true;
  targetOrder: Order;
  nextOrders: Order[];
  nextProducts: Product[];
  restockedProducts: Product[];
  newStockMovements: StockMovement[];
  nextCreditTransactions: CreditTransaction[];
  removedCreditTxIds: string[];
  nextCustomers: Customer[];
  nextShiftsHistory: Shift[];
  nextCurrentShift: Shift;
  nextEmergencySessions: EmergencyOpeningSession[];
  nextCurrentEmergencySession: EmergencyOpeningSession | null;
  restoredItemsCount: number;
  removedDebtAmount: number;
  removedPaymentAmount: number;
  removedProfitAmount: number;
}

export type DeleteFakeInvoiceResult =
  | DeleteFakeInvoicePlan
  | { ok: false; message: string };

export function computeFakeInvoiceDeletionPlan(params: {
  orderId: string;
  orders: Order[];
  products: Product[];
  customers: Customer[];
  creditTransactions: CreditTransaction[];
  shiftsHistory: Shift[];
  currentShift: Shift;
  emergencySessions: EmergencyOpeningSession[];
  currentEmergencySession: EmergencyOpeningSession | null;
  activeBranchId: string;
  nowMs: number;
}): DeleteFakeInvoiceResult {
  const {
    orderId,
    orders,
    products,
    customers,
    creditTransactions,
    shiftsHistory,
    currentShift,
    emergencySessions,
    currentEmergencySession,
    activeBranchId,
    nowMs
  } = params;

  const targetOrder = orders.find((o) => o.id === orderId);
  if (!targetOrder) {
    return { ok: false, message: 'الفاتورة غير موجودة' };
  }

  // 1. Remove ONLY the target fake invoice
  const nextOrders = orders.filter((o) => o.id !== orderId);

  // 2. Restore un-returned sold product quantities to inventory (unless already fully refunded)
  const restoreByProductId = new Map<string, number>();
  const restoreByProductVariant = new Map<string, Map<string, number>>();
  if (targetOrder.status !== 'refunded') {
    for (const item of targetOrder.items || []) {
      if (!item.productId) continue;
      const netQty = Math.max(0, Number(((Number(item.quantity) || 0) - (Number(item.returnedQty) || 0)).toFixed(3)));
      if (netQty <= 0) continue;
      restoreByProductId.set(
        item.productId,
        Number(((restoreByProductId.get(item.productId) || 0) + netQty).toFixed(3))
      );
      if (item.variantName) {
        const vMap = restoreByProductVariant.get(item.productId) || new Map<string, number>();
        vMap.set(item.variantName, Number(((vMap.get(item.variantName) || 0) + netQty).toFixed(3)));
        restoreByProductVariant.set(item.productId, vMap);
      }
    }
  }

  const restockedProducts: Product[] = [];
  const newStockMovements: StockMovement[] = [];
  let restoredItemsCount = 0;

  const nextProducts = products.map((prod) => {
    const restoreQty = restoreByProductId.get(prod.id) || 0;
    if (restoreQty <= 0) return prod;
    restoredItemsCount += restoreQty;

    const prevStock = Number(prod.stock) || 0;
    const nextStock = Number((prevStock + restoreQty).toFixed(3));
    const branchId = targetOrder.branchId || activeBranchId;
    const nextBranchStocks = prod.branchStocks ? { ...prod.branchStocks } : undefined;
    if (nextBranchStocks && nextBranchStocks[branchId] !== undefined) {
      nextBranchStocks[branchId] = Number(
        ((Number(nextBranchStocks[branchId]) || 0) + restoreQty).toFixed(3)
      );
    }

    const variantRestoreMap = restoreByProductVariant.get(prod.id);
    const nextVariants =
      prod.hasVariants && prod.variants && variantRestoreMap
        ? prod.variants.map((v) => {
            const vQty = variantRestoreMap.get(v.name) || 0;
            return vQty > 0 ? { ...v, stock: Number(((Number(v.stock) || 0) + vQty).toFixed(3)) } : v;
          })
        : prod.variants;

    const nextBatches =
      prod.batches && prod.batches.length > 0
        ? prod.batches.map((b, idx) =>
            idx === 0
              ? { ...b, quantity: Number(((Number(b.quantity) || 0) + restoreQty).toFixed(3)) }
              : b
          )
        : prod.batches;

    const prevSold = Number(prod.sold_count ?? prod.soldCount ?? 0) || 0;
    const nextSold = Math.max(0, Number((prevSold - restoreQty).toFixed(3)));

    const updatedProd: Product = {
      ...prod,
      stock: nextStock,
      soldCount: nextSold,
      sold_count: nextSold,
      ...(nextBranchStocks ? { branchStocks: nextBranchStocks } : {}),
      ...(nextVariants ? { variants: nextVariants } : {}),
      ...(nextBatches ? { batches: nextBatches } : {}),
      updatedAt: nowMs
    };
    restockedProducts.push(updatedProd);

    newStockMovements.push({
      id: `mov-del-inv-${nowMs}-${prod.id}`,
      productId: prod.id,
      productName: prod.name,
      date: new Date(nowMs).toISOString(),
      type: 'refund',
      quantityChange: Number(restoreQty.toFixed(3)),
      previousStock: prevStock,
      newStock: nextStock,
      unit: prod.unitType || 'piece',
      costPerUnit: prod.costPrice,
      orderNumber: targetOrder.orderNumber,
      reason: `إرجاع مخزون بعد مسح الفاتورة الوهمية ${targetOrder.orderNumber}`
    });

    return updatedProd;
  });

  // 3. Remove linked debt & payment credit transactions & roll back customer debt + order stats
  const linkedCreditTxs = creditTransactions.filter(
    (tx) =>
      (tx.type === 'debt' || tx.type === 'payment') &&
      isCreditTxLinkedToOrderNumber(tx, targetOrder.orderNumber) &&
      (!targetOrder.customerId || tx.customerId === targetOrder.customerId)
  );
  const linkedDebtTxs = linkedCreditTxs.filter((tx) => tx.type === 'debt');
  const linkedPaymentTxs = linkedCreditTxs.filter((tx) => tx.type === 'payment');
  const removedCreditTxIds = linkedCreditTxs.map((tx) => tx.id);
  const removedTxIdSet = new Set(removedCreditTxIds);
  const removedPaymentAmount = Number(
    linkedPaymentTxs.reduce((s, tx) => s + Math.max(0, Number(tx.amount) || 0), 0).toFixed(2)
  );

  const affectedCustomerIds = new Set<string>();
  if (targetOrder.customerId) affectedCustomerIds.add(targetOrder.customerId);
  linkedCreditTxs.forEach((tx) => {
    if (tx.customerId) affectedCustomerIds.add(tx.customerId);
  });

  const orderPaymentResolved = resolveOrderPaymentStatus(targetOrder);
  const orderUnpaidDebt = orderPaymentResolved.remainingAmount;

  if (affectedCustomerIds.size === 0 && targetOrder.customerName && orderUnpaidDebt > 0) {
    const normTargetName = targetOrder.customerName.trim().toLowerCase();
    const matched = customers.filter(
      (c) => String(c.name || '').trim().toLowerCase() === normTargetName
    );
    if (matched.length === 1) {
      affectedCustomerIds.add(matched[0].id);
    }
  }

  let nextCreditTransactions = creditTransactions.filter((tx) => !removedTxIdSet.has(tx.id));
  const ledgerAfterByCustomer = new Map<string, number>();
  const ledgerBeforeByCustomer = new Map<string, number>();

  affectedCustomerIds.forEach((cid) => {
    const before = recalculateCustomerLedger(cid, creditTransactions);
    ledgerBeforeByCustomer.set(cid, before.finalBalance);
    const after = recalculateCustomerLedger(cid, nextCreditTransactions, nowMs);
    nextCreditTransactions = after.updatedTxs;
    ledgerAfterByCustomer.set(cid, after.finalBalance);
  });

  const orderNetRevenue =
    targetOrder.status === 'refunded'
      ? 0
      : Math.max(
          0,
          Number(
            (
              (Number(targetOrder.grandTotal) || 0) -
              (targetOrder.status === 'partially_refunded'
                ? Number(targetOrder.refundedAmount) || 0
                : 0)
            ).toFixed(2)
          )
        );

  let removedDebtAmount = 0;

  const nextCustomers = customers.map((c) => {
    if (!affectedCustomerIds.has(c.id)) return c;

    const prevBal = Number(c.balance) || 0;
    const ledgerBefore = ledgerBeforeByCustomer.get(c.id) ?? 0;
    const ledgerAfter = ledgerAfterByCustomer.get(c.id) ?? prevBal;
    const txDebtForCust = Number(
      linkedDebtTxs
        .filter((tx) => tx.customerId === c.id)
        .reduce((s, tx) => s + (Number(tx.amount) || 0), 0)
        .toFixed(2)
    );
    const txPaymentForCust = Number(
      linkedPaymentTxs
        .filter((tx) => tx.customerId === c.id)
        .reduce((s, tx) => s + (Number(tx.amount) || 0), 0)
        .toFixed(2)
    );

    let nextBalance = prevBal;
    if (Math.abs(prevBal - ledgerBefore) <= 0.05) {
      nextBalance = ledgerAfter;
    } else {
      const debtDelta =
        txDebtForCust > 0
          ? txDebtForCust
          : c.id === targetOrder.customerId || affectedCustomerIds.size === 1
          ? orderUnpaidDebt
          : 0;
      const netDebtDelta = Math.max(0, Number((debtDelta - txPaymentForCust).toFixed(2)));
      nextBalance = Math.max(0, Number((prevBal - netDebtDelta).toFixed(2)));
    }

    removedDebtAmount = Number((removedDebtAmount + Math.max(0, prevBal - nextBalance)).toFixed(2));

    const isPrimaryOrderCustomer =
      c.id === targetOrder.customerId ||
      (!targetOrder.customerId && affectedCustomerIds.size === 1);

    if (!isPrimaryOrderCustomer) {
      return nextBalance !== prevBal ? { ...c, balance: nextBalance, updatedAt: nowMs } : c;
    }

    const nextTotalSpent = Math.max(
      0,
      Number(((Number(c.totalSpent) || 0) - orderNetRevenue).toFixed(2))
    );
    const nextOrdersCount = Math.max(0, (Number(c.ordersCount) || 0) - 1);
    const nextPoints = Math.max(
      0,
      (Number(c.points) || 0) -
        (Number(targetOrder.pointsEarned) || 0) +
        (Number(targetOrder.pointsRedeemed) || 0)
    );
    const nextTier: Customer['tier'] =
      nextTotalSpent >= 3000 ? 'Platinum' : nextTotalSpent >= 1000 ? 'Gold' : 'Silver';

    return {
      ...c,
      balance: nextBalance,
      totalSpent: nextTotalSpent,
      ordersCount: nextOrdersCount,
      points: nextPoints,
      tier: nextTier,
      updatedAt: nowMs
    };
  });

  // 4. Roll back closed shifts & emergency overtime sessions so ALL reports & stats erase its profit
  const productCostMap = buildProductCostMap(products);
  const metrics = calculateOrderSalesMetrics(targetOrder, productCostMap);
  const removedProfitAmount = targetOrder.status === 'refunded' ? 0 : metrics.profit;

  const nextShiftsHistory = shiftsHistory.map((sh) =>
    rollbackShiftSnapshotForDeletedOrder(sh, targetOrder, metrics, nowMs)
  );
  const nextCurrentShift = rollbackShiftSnapshotForDeletedOrder(
    currentShift,
    targetOrder,
    metrics,
    nowMs
  );

  const nextEmergencySessions = emergencySessions.map((sess) =>
    rollbackEmergencySessionForDeletedOrder(sess, targetOrder)
  );
  const nextCurrentEmergencySession = currentEmergencySession
    ? rollbackEmergencySessionForDeletedOrder(currentEmergencySession, targetOrder)
    : null;

  return {
    ok: true,
    targetOrder,
    nextOrders,
    nextProducts,
    restockedProducts,
    newStockMovements,
    nextCreditTransactions,
    removedCreditTxIds,
    nextCustomers,
    nextShiftsHistory,
    nextCurrentShift,
    nextEmergencySessions,
    nextCurrentEmergencySession,
    restoredItemsCount: Number(restoredItemsCount.toFixed(3)),
    removedDebtAmount,
    removedPaymentAmount,
    removedProfitAmount: Number(removedProfitAmount.toFixed(2))
  };
}
