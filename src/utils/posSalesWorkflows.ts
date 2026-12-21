import {
  Branch,
  CartItem,
  Customer,
  EmergencyOpeningSession,
  InvoicePaymentStatus,
  Order,
  OrderItem,
  PaymentMethod,
  Product,
  SplitPaymentDetail,
  StockMovement,
  StoreSettings
} from '../types';
import { computeCumulativeLoyaltyPoints } from './customerInsights';
import { computeNextSoldCount } from './bestsellers';
import { deductStockFefo } from './fefoBatches';
import { generateZatcaTlvBase64 } from './zatca';

export interface TierPricingResult {
  price: number;
  baseRetailPrice: number;
  appliedPriceTier: 'retail' | 'semi_wholesale' | 'wholesale';
}

export function resolveCartTierPricing(
  product: Product | undefined,
  quantity: number,
  fallbackBasePrice: number,
  variantId?: string,
  modifiers?: { id: string; name: string; price: number }[]
): TierPricingResult {
  const modTotal = (modifiers || []).reduce((acc, m) => acc + (m.price || 0), 0);
  if (!product || variantId) {
    return {
      price: Number(fallbackBasePrice.toFixed(2)),
      baseRetailPrice: Number(fallbackBasePrice.toFixed(2)),
      appliedPriceTier: 'retail'
    };
  }
  const retail = Number((product.price + modTotal).toFixed(2));
  if (
    product.wholesaleMinQty &&
    product.wholesaleMinQty > 0 &&
    product.wholesalePrice &&
    product.wholesalePrice > 0 &&
    quantity >= product.wholesaleMinQty
  ) {
    return {
      price: Number((product.wholesalePrice + modTotal).toFixed(2)),
      baseRetailPrice: retail,
      appliedPriceTier: 'wholesale'
    };
  }
  if (
    product.semiWholesaleMinQty &&
    product.semiWholesaleMinQty > 0 &&
    product.semiWholesalePrice &&
    product.semiWholesalePrice > 0 &&
    quantity >= product.semiWholesaleMinQty
  ) {
    return {
      price: Number((product.semiWholesalePrice + modTotal).toFixed(2)),
      baseRetailPrice: retail,
      appliedPriceTier: 'semi_wholesale'
    };
  }
  return {
    price: retail,
    baseRetailPrice: retail,
    appliedPriceTier: 'retail'
  };
}

export function computeUpdatedCartOnAdd(
  prevCart: CartItem[],
  product: Product,
  variantId?: string,
  modifiers?: { id: string; name: string; price: number }[],
  customQuantity?: number
): CartItem[] {
  let effectivePrice = product.price;
  let effectiveCost = Math.max(0, Number(product.costPrice) || 0);
  let variantName = '';

  if (variantId && product.variants) {
    const v = product.variants.find((item) => item.id === variantId);
    if (v) {
      effectivePrice = v.price;
      effectiveCost = Math.max(0, Number(v.costPrice ?? product.costPrice) || 0);
      variantName = v.name;
    }
  }

  if (modifiers && modifiers.length > 0) {
    const modTotal = modifiers.reduce((acc, m) => acc + m.price, 0);
    effectivePrice += modTotal;
  }

  const modKey = (modifiers || []).map((m) => m.id).sort().join('_');
  const cartItemId = `${product.id}_${variantId || 'base'}_${modKey}`;
  const initialQty = customQuantity !== undefined ? customQuantity : 1;

  const existing = prevCart.find((item) => item.id === cartItemId);
  if (existing) {
    const step =
      customQuantity !== undefined
        ? customQuantity
        : product.unitType === 'gram'
        ? 50
        : product.unitType === 'kg' || product.unitType === 'liter'
        ? 0.5
        : 1;
    const newQty = Number((existing.quantity + step).toFixed(3));
    const tierRes = resolveCartTierPricing(
      product,
      newQty,
      existing.baseRetailPrice ?? effectivePrice,
      variantId,
      modifiers
    );
    return prevCart.map((item) => {
      if (item.id !== cartItemId) return item;
      if (item.isPriceOverridden) {
        return { ...item, quantity: newQty };
      }
      return {
        ...item,
        quantity: newQty,
        price: tierRes.price,
        baseRetailPrice: tierRes.baseRetailPrice,
        appliedPriceTier: tierRes.appliedPriceTier
      };
    });
  }

  const tierRes = resolveCartTierPricing(product, initialQty, effectivePrice, variantId, modifiers);
  const newItem: CartItem = {
    id: cartItemId,
    productId: product.id,
    productName: product.name,
    productNameEn: product.nameEn,
    sku: product.sku,
    barcode: product.barcode,
    price: tierRes.price,
    baseRetailPrice: tierRes.baseRetailPrice,
    appliedPriceTier: tierRes.appliedPriceTier,
    costPrice: effectiveCost,
    quantity: initialQty,
    unitType: product.unitType,
    variantId,
    variantName: variantName || undefined,
    modifiers,
    image: product.image
  };
  return [...prevCart, newItem];
}

export function buildOrderItemsFromCart(cart: CartItem[]): {
  orderItems: OrderItem[];
  orderCostTotal: number;
} {
  const orderItems: OrderItem[] = cart.map((item) => {
    const lineBase = item.price * item.quantity;
    let lineDiscount = 0;
    if (item.itemDiscount) {
      if (item.itemDiscount.type === 'percent') {
        lineDiscount = (lineBase * item.itemDiscount.value) / 100;
      } else {
        lineDiscount = Math.min(lineBase, item.itemDiscount.value);
      }
    }
    return {
      productId: item.productId,
      productName: item.productName,
      price: item.price,
      costPrice: Math.max(0, Number(item.costPrice) || 0),
      quantity: item.quantity,
      variantName: item.variantName,
      modifiers: item.modifiers?.map((m) => m.name),
      total: Number((lineBase - lineDiscount).toFixed(2)),
      discount: Number(lineDiscount.toFixed(2))
    };
  });

  const orderCostTotal = Number(
    orderItems.reduce((sum, it) => sum + it.costPrice * it.quantity, 0).toFixed(2)
  );
  return { orderItems, orderCostTotal };
}

export interface BuildCheckoutOrderResult {
  newOrder: Order;
  pointsEarned: number;
  pointsRedeemed: number;
  nextCarrySpend: number;
  checkoutPaidAmount: number;
  checkoutUnpaidDebt: number;
  checkoutPaymentStatus: InvoicePaymentStatus;
}

export function buildCheckoutOrderPayload(params: {
  cart: CartItem[];
  orderNumber: string;
  orderDate: string;
  nowMs: number;
  cartSubtotal: number;
  cartDiscountTotal: number;
  cartTaxTotal: number;
  cartGrandTotal: number;
  paymentMethod: PaymentMethod;
  splitDetails?: SplitPaymentDetail;
  amountTendered?: number;
  note?: string;
  options?: {
    pointsToRedeem?: number;
    paymentStatus?: InvoicePaymentStatus;
    paidAmount?: number;
  };
  settings: StoreSettings;
  activeBranch: Pick<Branch, 'id' | 'name'>;
  cashierName: string;
  selectedCustomer: Customer | null;
  onlineNow: boolean;
  isEmergencyOvertimeSale: boolean;
  currentEmergencySession?: EmergencyOpeningSession | null;
}): BuildCheckoutOrderResult {
  const { orderItems, orderCostTotal } = buildOrderItemsFromCart(params.cart);

  const loyaltyEnabled = params.settings.loyaltyEnabled !== false;
  const pointsPer100 = Math.max(0, Number(params.settings.loyaltyPointsPer100 ?? 10));
  const pointValue = Math.max(0, Number(params.settings.loyaltyPointValue ?? 1));

  const requestedRedeem = Math.max(0, Math.floor(Number(params.options?.pointsToRedeem || 0)));
  const maxCustomerPoints =
    loyaltyEnabled && params.selectedCustomer
      ? Math.max(0, Math.floor(params.selectedCustomer.points))
      : 0;
  const maxRedeemableByTotal =
    pointValue > 0 ? Math.floor(params.cartGrandTotal / pointValue + 1e-9) : 0;
  const pointsRedeemed =
    loyaltyEnabled && params.selectedCustomer && pointValue > 0 && requestedRedeem > 0
      ? Math.min(requestedRedeem, maxCustomerPoints, maxRedeemableByTotal)
      : 0;
  const loyaltyDiscount = Number(Math.min(params.cartGrandTotal, pointsRedeemed * pointValue).toFixed(2));
  const finalGrandTotal = Number(Math.max(0, params.cartGrandTotal - loyaltyDiscount).toFixed(2));
  const finalDiscountTotal = Number((params.cartDiscountTotal + loyaltyDiscount).toFixed(2));
  const netProductRevenue = Math.max(0, finalGrandTotal - params.cartTaxTotal);
  const finalProfitTotal = Number((netProductRevenue - orderCostTotal).toFixed(2));

  const zatcaQr = generateZatcaTlvBase64(
    params.settings.storeName,
    params.settings.taxNumber,
    params.orderDate,
    finalGrandTotal.toFixed(2),
    params.cartTaxTotal.toString()
  );

  const loyaltyCalc = params.selectedCustomer
    ? computeCumulativeLoyaltyPoints(
        finalGrandTotal,
        params.selectedCustomer.loyaltyCarrySpend || 0,
        pointsPer100,
        loyaltyEnabled
      )
    : { pointsEarned: 0, nextCarrySpend: 0 };
  const pointsEarned = loyaltyCalc.pointsEarned;

  const resolvedAmountTendered =
    params.amountTendered !== undefined ? params.amountTendered : finalGrandTotal;
  const changeAmount =
    resolvedAmountTendered > finalGrandTotal
      ? Number((resolvedAmountTendered - finalGrandTotal).toFixed(2))
      : 0;

  const checkoutPaymentStatus: InvoicePaymentStatus =
    params.options?.paymentStatus || (params.paymentMethod === 'credit' ? 'credit' : 'paid');
  const checkoutPaidAmount =
    checkoutPaymentStatus === 'credit'
      ? 0
      : checkoutPaymentStatus === 'partial'
      ? Number(
          Math.min(finalGrandTotal, Math.max(0, Number(params.options?.paidAmount) || 0)).toFixed(2)
        )
      : finalGrandTotal;
  const checkoutUnpaidDebt = Number(Math.max(0, finalGrandTotal - checkoutPaidAmount).toFixed(2));

  const newOrder: Order = {
    id: `ord-${params.nowMs}`,
    orderNumber: params.orderNumber,
    date: params.orderDate,
    branchId: params.activeBranch.id,
    branchName: params.activeBranch.name,
    items: orderItems,
    subtotal: params.cartSubtotal,
    discountTotal: finalDiscountTotal,
    taxTotal: params.cartTaxTotal,
    grandTotal: finalGrandTotal,
    costTotal: orderCostTotal,
    profitTotal: finalProfitTotal,
    paymentMethod: params.paymentMethod,
    paymentStatus: checkoutPaymentStatus,
    paidAmount: checkoutPaidAmount,
    splitDetails: params.splitDetails,
    amountTendered: resolvedAmountTendered,
    changeAmount,
    cashierName: params.cashierName,
    customerId: params.selectedCustomer?.id,
    customerName: params.selectedCustomer?.name,
    customerPhone: params.selectedCustomer?.phone,
    pointsEarned,
    pointsRedeemed: pointsRedeemed > 0 ? pointsRedeemed : undefined,
    status: 'completed',
    note: params.note,
    zatcaQrString: zatcaQr,
    syncStatus: params.onlineNow ? 'synced' : 'pending_sync',
    createdOffline: !params.onlineNow,
    syncedAt: params.onlineNow ? params.orderDate : undefined,
    isEmergencyOvertime: params.isEmergencyOvertimeSale || undefined,
    emergencySessionId: params.isEmergencyOvertimeSale
      ? params.currentEmergencySession?.id
      : undefined,
    updatedAt: params.nowMs
  };

  return {
    newOrder,
    pointsEarned,
    pointsRedeemed,
    nextCarrySpend: loyaltyCalc.nextCarrySpend,
    checkoutPaidAmount,
    checkoutUnpaidDebt,
    checkoutPaymentStatus
  };
}

export function computeCheckoutStockDeductions(params: {
  products: Product[];
  cart: CartItem[];
  activeBranch: Pick<Branch, 'id' | 'code'>;
  orderNumber: string;
  orderDate: string;
  nowMs: number;
}): {
  nextProducts: Product[];
  soldUpdatedProducts: Product[];
  newMovements: StockMovement[];
  newlyCriticalItems: { name: string; stock: number; threshold: number; unitType?: string }[];
} {
  const soldUpdatedProducts: Product[] = [];
  const newMovements: StockMovement[] = [];
  const newlyCriticalItems: { name: string; stock: number; threshold: number; unitType?: string }[] = [];

  const cartByProduct = new Map<string, CartItem[]>();
  for (const ci of params.cart) {
    const arr = cartByProduct.get(ci.productId);
    if (arr) arr.push(ci);
    else cartByProduct.set(ci.productId, [ci]);
  }

  const nextProducts = params.products.map((prod) => {
    const cartItemForProd = cartByProduct.get(prod.id);
    if (!cartItemForProd || cartItemForProd.length === 0) return prod;

    const totalDeduction = cartItemForProd.reduce((sum, ci) => sum + ci.quantity, 0);
    const prevStock = prod.stock;
    const newStock = Math.max(0, Number((prod.stock - totalDeduction).toFixed(2)));

    if (
      prod.lowStockThreshold > 0 &&
      newStock <= prod.lowStockThreshold * 0.2 &&
      prevStock > prod.lowStockThreshold * 0.2
    ) {
      newlyCriticalItems.push({
        name: prod.name,
        stock: newStock,
        threshold: prod.lowStockThreshold,
        unitType: prod.unitType
      });
    }

    const currentBranchStocks = prod.branchStocks ? { ...prod.branchStocks } : {};
    const currentBranchStock =
      currentBranchStocks[params.activeBranch.id] !== undefined
        ? currentBranchStocks[params.activeBranch.id]
        : prod.stock;
    currentBranchStocks[params.activeBranch.id] = Math.max(
      0,
      Number((currentBranchStock - totalDeduction).toFixed(2))
    );

    newMovements.push({
      id: `mov-${params.nowMs}-${prod.id}`,
      productId: prod.id,
      productName: prod.name,
      date: params.orderDate,
      type: 'sale',
      quantityChange: -totalDeduction,
      previousStock: prevStock,
      newStock,
      unit: prod.unitType || 'piece',
      costPerUnit: prod.costPrice,
      orderNumber: params.orderNumber,
      reason: `فاتورة بيع ${params.orderNumber} (${params.activeBranch.code})`
    });

    let updatedVariants = prod.variants;
    if (prod.hasVariants && prod.variants) {
      updatedVariants = prod.variants.map((v) => {
        const vCartItem = cartItemForProd.find((ci) => ci.variantId === v.id);
        if (vCartItem) {
          return { ...v, stock: Math.max(0, Number((v.stock - vCartItem.quantity).toFixed(2))) };
        }
        return v;
      });
    }

    const fefo =
      prod.batches && prod.batches.length > 0
        ? deductStockFefo(prod.batches, totalDeduction)
        : null;

    const nextSoldCount = computeNextSoldCount(prod.sold_count ?? prod.soldCount, totalDeduction);
    const updatedSoldProd: Product = {
      ...prod,
      stock: newStock,
      soldCount: nextSoldCount,
      sold_count: nextSoldCount,
      variants: updatedVariants,
      branchStocks: currentBranchStocks,
      updatedAt: params.nowMs,
      ...(fefo
        ? {
            batches: fefo.nextBatches,
            expiryDate: fefo.nextExpiryDate ?? (newStock > 0 ? prod.expiryDate : undefined)
          }
        : {})
    };
    soldUpdatedProducts.push(updatedSoldProd);
    return updatedSoldProd;
  });

  return {
    nextProducts,
    soldUpdatedProducts,
    newMovements,
    newlyCriticalItems
  };
}

export function computeRefundRestock(params: {
  products: Product[];
  order: Order;
  nowMs: number;
}): {
  nextProducts: Product[];
  restockedProducts: Product[];
} {
  const restockQtyByProductId = new Map<string, number>();
  for (const item of params.order.items) {
    restockQtyByProductId.set(
      item.productId,
      Number(((restockQtyByProductId.get(item.productId) || 0) + item.quantity).toFixed(3))
    );
  }

  const restockedProducts: Product[] = [];
  const nextProducts = params.products.map((prod) => {
    const qty = restockQtyByProductId.get(prod.id);
    if (!qty || qty <= 0) return prod;
    const updatedProd: Product = {
      ...prod,
      stock: Number((prod.stock + qty).toFixed(3)),
      updatedAt: params.nowMs
    };
    restockedProducts.push(updatedProd);
    return updatedProd;
  });

  return { nextProducts, restockedProducts };
}
