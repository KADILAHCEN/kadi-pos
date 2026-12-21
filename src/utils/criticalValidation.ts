/**
 * Authoritative Critical Business & Financial Validation Engine
 * Used BOTH on the Node/Express backend (/api/validate/*, /api/products, /api/orders)
 * AND for fast pre-checks in the browser POS. The server never trusts client-calculated totals or prices.
 */

export const LOSS_SALE_VALIDATION_MSG = 'خطأ: لا يمكن البيع بثمن أقل من ثمن الشراء (خسارة)!';
export const MAX_MONETARY_VALUE = 10_000_000;
export const MAX_QUANTITY_VALUE = 100_000;
export const MAX_IMAGE_DATA_URL_CHARS = 350_000;

export const ALLOWED_UNIT_TYPES = new Set(['piece', 'kg', 'gram', 'liter', 'box']);
export const ALLOWED_PAYMENT_METHODS = new Set(['cash', 'card', 'apple_pay', 'split', 'credit']);

export interface ValidationFailure {
  ok: false;
  code:
    | 'INVALID_PAYLOAD'
    | 'INVALID_PRODUCT_NAME'
    | 'INVALID_PRICE'
    | 'INVALID_COST_PRICE'
    | 'BELOW_COST_PRICE'
    | 'INVALID_STOCK'
    | 'INVALID_UNIT_TYPE'
    | 'INVALID_IMAGE'
    | 'EMPTY_CART'
    | 'INVALID_QUANTITY'
    | 'TOTAL_MISMATCH'
    | 'INVALID_DISCOUNT'
    | 'INSUFFICIENT_PAYMENT'
    | 'CUSTOMER_REQUIRED'
    | 'REASON_REQUIRED';
  error: string;
}

export interface ProductValidationSuccess {
  ok: true;
  sanitized: {
    name: string;
    nameEn: string;
    price: number;
    costPrice: number;
    stock: number;
    lowStockThreshold: number;
    unitType: 'piece' | 'kg' | 'gram' | 'liter' | 'box';
    categoryId: string;
    categoryName?: string;
    categoryNameFr?: string;
    categoryNameEn?: string;
    sku: string;
    barcode: string;
    image?: string;
    imageProduct?: string;
    imageUsage?: string;
    wholesalePrice?: number;
    semiWholesalePrice?: number;
  };
}

export function roundMoney(value: number): number {
  return Number((Number.isFinite(value) ? value : 0).toFixed(2));
}

export function isSafeProductImageValue(raw?: unknown): boolean {
  if (raw === undefined || raw === null || raw === '') return true;
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return true;
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('data:text/html') ||
    lower.startsWith('data:image/svg+xml')
  ) {
    return false;
  }
  return (
    lower.startsWith('data:image/jpeg;base64,') ||
    lower.startsWith('data:image/jpg;base64,') ||
    lower.startsWith('data:image/png;base64,') ||
    lower.startsWith('data:image/webp;base64,') ||
    lower.startsWith('data:image/gif;base64,') ||
    lower.startsWith('blob:') ||
    /^https?:\/\//i.test(trimmed) ||
    trimmed.startsWith('/')
  );
}

export function validateProductPayload(
  rawInput: unknown
): ProductValidationSuccess | ValidationFailure {
  if (!rawInput || typeof rawInput !== 'object' || Array.isArray(rawInput)) {
    return {
      ok: false,
      code: 'INVALID_PAYLOAD',
      error: 'بيانات المنتج غير صالحة'
    };
  }

  const input = rawInput as Record<string, unknown>;
  const name = typeof input.name === 'string' ? input.name.trim().slice(0, 200) : '';
  if (!name) {
    return {
      ok: false,
      code: 'INVALID_PRODUCT_NAME',
      error: 'اسم المنتج إجباري'
    };
  }

  const price = Number(input.price);
  if (!Number.isFinite(price) || price < 0 || price > MAX_MONETARY_VALUE) {
    return {
      ok: false,
      code: 'INVALID_PRICE',
      error: 'ثمن البيع غير صالح أو سالب'
    };
  }

  const costPrice =
    input.costPrice === undefined || input.costPrice === null || input.costPrice === ''
      ? 0
      : Number(input.costPrice);
  if (!Number.isFinite(costPrice) || costPrice < 0 || costPrice > MAX_MONETARY_VALUE) {
    return {
      ok: false,
      code: 'INVALID_COST_PRICE',
      error: 'ثمن الشراء غير صالح أو سالب'
    };
  }

  if (costPrice > 0 && price > 0 && price + 1e-6 < costPrice) {
    return {
      ok: false,
      code: 'BELOW_COST_PRICE',
      error: LOSS_SALE_VALIDATION_MSG
    };
  }

  const stock =
    input.stock === undefined || input.stock === null || input.stock === '' ? 0 : Number(input.stock);
  if (!Number.isFinite(stock) || stock < 0 || stock > MAX_QUANTITY_VALUE * 10) {
    return {
      ok: false,
      code: 'INVALID_STOCK',
      error: 'كمية المخزون غير صالحة'
    };
  }

  const lowStockThreshold =
    input.lowStockThreshold === undefined ||
    input.lowStockThreshold === null ||
    input.lowStockThreshold === ''
      ? 5
      : Number(input.lowStockThreshold);
  if (!Number.isFinite(lowStockThreshold) || lowStockThreshold < 0) {
    return {
      ok: false,
      code: 'INVALID_STOCK',
      error: 'حد التنبيه للمخزون غير صالح'
    };
  }

  const rawUnit = typeof input.unitType === 'string' ? input.unitType.trim() : 'piece';
  const unitType = ALLOWED_UNIT_TYPES.has(rawUnit)
    ? (rawUnit as 'piece' | 'kg' | 'gram' | 'liter' | 'box')
    : 'piece';

  const rawAdditional = Array.isArray(input.additionalImages) ? input.additionalImages : undefined;
  const allAdditionalSafe =
    !rawAdditional || rawAdditional.every((img) => isSafeProductImageValue(img));

  if (
    !isSafeProductImageValue(input.image) ||
    !isSafeProductImageValue(input.imageProduct ?? input.image_2) ||
    !isSafeProductImageValue(input.imageUsage ?? input.image_3) ||
    !allAdditionalSafe
  ) {
    return {
      ok: false,
      code: 'INVALID_IMAGE',
      error: 'صيغة أو حجم الصورة غير مسموح به'
    };
  }

  let wholesalePrice: number | undefined;
  if (input.wholesalePrice !== undefined && input.wholesalePrice !== null && input.wholesalePrice !== '') {
    const wp = Number(input.wholesalePrice);
    if (!Number.isFinite(wp) || wp < 0 || wp > MAX_MONETARY_VALUE) {
      return { ok: false, code: 'INVALID_PRICE', error: 'ثمن الجملة غير صالح' };
    }
    if (costPrice > 0 && wp > 0 && wp + 1e-6 < costPrice) {
      return { ok: false, code: 'BELOW_COST_PRICE', error: LOSS_SALE_VALIDATION_MSG };
    }
    wholesalePrice = roundMoney(wp);
  }

  let semiWholesalePrice: number | undefined;
  if (
    input.semiWholesalePrice !== undefined &&
    input.semiWholesalePrice !== null &&
    input.semiWholesalePrice !== ''
  ) {
    const swp = Number(input.semiWholesalePrice);
    if (!Number.isFinite(swp) || swp < 0 || swp > MAX_MONETARY_VALUE) {
      return { ok: false, code: 'INVALID_PRICE', error: 'ثمن نصف الجملة غير صالح' };
    }
    if (costPrice > 0 && swp > 0 && swp + 1e-6 < costPrice) {
      return { ok: false, code: 'BELOW_COST_PRICE', error: LOSS_SALE_VALIDATION_MSG };
    }
    semiWholesalePrice = roundMoney(swp);
  }

  const nameEn =
    typeof input.nameEn === 'string' && input.nameEn.trim()
      ? input.nameEn.trim().slice(0, 200)
      : name;
  const categoryId =
    typeof input.categoryId === 'string' && input.categoryId.trim()
      ? input.categoryId.trim().slice(0, 128)
      : 'cat-1';
  const categoryName =
    typeof input.categoryName === 'string' && input.categoryName.trim()
      ? input.categoryName.trim().slice(0, 160)
      : undefined;
  const rawCategoryFr = input.categoryNameFr ?? input.categoryNameEn;
  const categoryNameFr =
    typeof rawCategoryFr === 'string' && rawCategoryFr.trim()
      ? rawCategoryFr.trim().slice(0, 160)
      : undefined;
  const categoryNameEn =
    typeof input.categoryNameEn === 'string' && input.categoryNameEn.trim()
      ? input.categoryNameEn.trim().slice(0, 160)
      : categoryNameFr;
  const sku = typeof input.sku === 'string' ? input.sku.trim().slice(0, 80) : '';
  const barcode = typeof input.barcode === 'string' ? input.barcode.trim().slice(0, 80) : '';
  const image = typeof input.image === 'string' && input.image.trim() ? input.image.trim() : undefined;
  const rawImg2 = input.imageProduct ?? input.image_2;
  const imageProduct = typeof rawImg2 === 'string' && rawImg2.trim() ? rawImg2.trim() : undefined;
  const rawImg3 = input.imageUsage ?? input.image_3;
  const imageUsage = typeof rawImg3 === 'string' && rawImg3.trim() ? rawImg3.trim() : undefined;
  const additionalImages = rawAdditional
    ? rawAdditional
        .filter((img): img is string => typeof img === 'string' && Boolean(img.trim()))
        .map((img) => img.trim())
    : undefined;

  return {
    ok: true,
    sanitized: {
      name,
      nameEn,
      price: roundMoney(price),
      costPrice: roundMoney(costPrice),
      stock: Number(stock.toFixed(3)),
      lowStockThreshold: Number(lowStockThreshold.toFixed(3)),
      unitType,
      categoryId,
      ...(categoryName ? { categoryName } : {}),
      ...(categoryNameFr ? { categoryNameFr } : {}),
      ...(categoryNameEn ? { categoryNameEn } : {}),
      sku,
      barcode,
      ...(image ? { image } : {}),
      ...(imageProduct ? { imageProduct } : {}),
      ...(imageUsage ? { imageUsage } : {}),
      ...(additionalImages ? { additionalImages } : {}),
      ...(wholesalePrice !== undefined ? { wholesalePrice } : {}),
      ...(semiWholesalePrice !== undefined ? { semiWholesalePrice } : {})
    }
  };
}

export interface OrderValidationSuccess {
  ok: true;
  computed: {
    items: Array<{
      productId: string;
      productName: string;
      price: number;
      costPrice: number;
      quantity: number;
      discount: number;
      total: number;
    }>;
    subtotal: number;
    discountTotal: number;
    taxTotal: number;
    grandTotal: number;
    costTotal: number;
    profitTotal: number;
    paymentMethod: 'cash' | 'card' | 'apple_pay' | 'split' | 'credit';
  };
}

export function validateAndComputeOrderPayload(
  rawInput: unknown
): OrderValidationSuccess | ValidationFailure {
  if (!rawInput || typeof rawInput !== 'object' || Array.isArray(rawInput)) {
    return {
      ok: false,
      code: 'INVALID_PAYLOAD',
      error: 'بيانات الفاتورة غير صالحة'
    };
  }

  const input = rawInput as Record<string, unknown>;
  const rawItems = Array.isArray(input.items) ? input.items : [];
  if (rawItems.length === 0 || rawItems.length > 500) {
    return {
      ok: false,
      code: 'EMPTY_CART',
      error: 'لا يمكن تسجيل فاتورة فارغة'
    };
  }

  const computedItems: OrderValidationSuccess['computed']['items'] = [];
  let recomputedLinesSubtotal = 0;
  let recomputedItemDiscounts = 0;
  let recomputedCostTotal = 0;

  for (const rawItem of rawItems) {
    if (!rawItem || typeof rawItem !== 'object') {
      return { ok: false, code: 'INVALID_PAYLOAD', error: 'عنصر فاتورة غير صالح' };
    }
    const item = rawItem as Record<string, unknown>;
    const productId = typeof item.productId === 'string' ? item.productId.trim().slice(0, 128) : '';
    const productName =
      typeof item.productName === 'string' && item.productName.trim()
        ? item.productName.trim().slice(0, 200)
        : productId;
    const price = Number(item.price);
    const costPrice =
      item.costPrice === undefined || item.costPrice === null ? 0 : Number(item.costPrice);
    const quantity = Number(item.quantity);

    if (!productId || !productName) {
      return { ok: false, code: 'INVALID_PRODUCT_NAME', error: 'بيانات المنتج في السلة ناقصة' };
    }
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > MAX_QUANTITY_VALUE) {
      return { ok: false, code: 'INVALID_QUANTITY', error: 'الكمية يجب أن تكون أكبر من صفر' };
    }
    if (!Number.isFinite(price) || price < 0 || price > MAX_MONETARY_VALUE) {
      return { ok: false, code: 'INVALID_PRICE', error: 'ثمن الوحدة غير صالح' };
    }
    if (!Number.isFinite(costPrice) || costPrice < 0 || costPrice > MAX_MONETARY_VALUE) {
      return { ok: false, code: 'INVALID_COST_PRICE', error: 'تكلفة الشراء غير صالحة' };
    }
    if (costPrice > 0 && price + 1e-6 < costPrice) {
      return { ok: false, code: 'BELOW_COST_PRICE', error: LOSS_SALE_VALIDATION_MSG };
    }

    const lineBase = price * quantity;
    const itemDiscount = Math.max(0, Number(item.discount || 0));
    if (!Number.isFinite(itemDiscount) || itemDiscount > lineBase + 0.05) {
      return { ok: false, code: 'INVALID_DISCOUNT', error: 'قيمة الخصم تتجاوز ثمن السطر' };
    }
    const clampedLineDiscount = Math.min(lineBase, itemDiscount);
    const lineTotal = roundMoney(lineBase - clampedLineDiscount);

    recomputedLinesSubtotal += lineBase;
    recomputedItemDiscounts += clampedLineDiscount;
    recomputedCostTotal += costPrice * quantity;

    computedItems.push({
      productId,
      productName,
      price: roundMoney(price),
      costPrice: roundMoney(costPrice),
      quantity: Number(quantity.toFixed(3)),
      discount: roundMoney(clampedLineDiscount),
      total: lineTotal
    });
  }

  const subtotal = roundMoney(recomputedLinesSubtotal);
  const netAfterLineDiscounts = Math.max(0, subtotal - roundMoney(recomputedItemDiscounts));
  const rawOrderDiscount =
    input.discountTotal !== undefined ? Number(input.discountTotal) : roundMoney(recomputedItemDiscounts);

  if (!Number.isFinite(rawOrderDiscount) || rawOrderDiscount < 0 || rawOrderDiscount > subtotal + 0.05) {
    return {
      ok: false,
      code: 'INVALID_DISCOUNT',
      error: 'مجموع الخصم يتجاوز المجموع الفرعي للفاتورة'
    };
  }

  const discountTotal = roundMoney(Math.max(roundMoney(recomputedItemDiscounts), rawOrderDiscount));
  const taxTotal = input.taxTotal !== undefined ? Number(input.taxTotal) : 0;
  if (!Number.isFinite(taxTotal) || taxTotal < 0 || taxTotal > MAX_MONETARY_VALUE) {
    return {
      ok: false,
      code: 'INVALID_PRICE',
      error: 'قيمة الضريبة غير صالحة'
    };
  }

  const authoritativeGrandTotal = roundMoney(
    Math.max(0, subtotal - discountTotal + roundMoney(taxTotal))
  );
  const clientGrandTotal =
    input.grandTotal !== undefined
      ? Number(input.grandTotal)
      : input.total !== undefined
      ? Number(input.total)
      : undefined;

  if (
    clientGrandTotal !== undefined &&
    (!Number.isFinite(clientGrandTotal) || Math.abs(clientGrandTotal - authoritativeGrandTotal) > 0.1)
  ) {
    return {
      ok: false,
      code: 'TOTAL_MISMATCH',
      error: 'تم رفض الطلب: المبلغ الإجمالي المرسل لا يطابق حساب الخادم'
    };
  }

  const clientSubtotal = input.subtotal !== undefined ? Number(input.subtotal) : undefined;
  if (
    clientSubtotal !== undefined &&
    (!Number.isFinite(clientSubtotal) ||
      (Math.abs(clientSubtotal - subtotal) > 0.1 &&
        Math.abs(clientSubtotal - netAfterLineDiscounts) > 0.1))
  ) {
    return {
      ok: false,
      code: 'TOTAL_MISMATCH',
      error: 'تم رفض الطلب: المجموع الفرعي لا يطابق أسعار المنتجات'
    };
  }

  const rawMethod = typeof input.paymentMethod === 'string' ? input.paymentMethod.trim() : 'cash';
  if (!ALLOWED_PAYMENT_METHODS.has(rawMethod)) {
    return { ok: false, code: 'INVALID_PAYLOAD', error: 'طريقة الدفع غير صالحة' };
  }
  const paymentMethod = rawMethod as 'cash' | 'card' | 'apple_pay' | 'split' | 'credit';

  const paymentStatus = typeof input.paymentStatus === 'string' ? input.paymentStatus : undefined;

  if (paymentMethod === 'credit' && paymentStatus !== 'partial') {
    const hasCustomer =
      (typeof input.customerId === 'string' && input.customerId.trim().length > 0) ||
      (typeof input.customerName === 'string' && input.customerName.trim().length > 0);
    if (!hasCustomer) {
      return {
        ok: false,
        code: 'CUSTOMER_REQUIRED',
        error: 'يجب تحديد الزبون لإتمام عملية البيع بالكريدي'
      };
    }
  }

  if (paymentMethod === 'cash' && input.amountTendered !== undefined && paymentStatus !== 'partial' && paymentStatus !== 'credit') {
    const tendered = Number(input.amountTendered);
    if (!Number.isFinite(tendered) || tendered + 0.05 < authoritativeGrandTotal) {
      return {
        ok: false,
        code: 'INSUFFICIENT_PAYMENT',
        error: 'المبلغ المدفوع نقداً أقل من صافي الفاتورة المطلوب'
      };
    }
  }

  if (paymentMethod === 'split') {
    const split = input.splitDetails as Record<string, unknown> | undefined;
    const cashPart = Number(split?.cash ?? NaN);
    const cardPart = Number(split?.card ?? NaN);
    if (
      !Number.isFinite(cashPart) ||
      !Number.isFinite(cardPart) ||
      cashPart < 0 ||
      cardPart < 0 ||
      Math.abs(cashPart + cardPart - authoritativeGrandTotal) > 0.1
    ) {
      return {
        ok: false,
        code: 'INSUFFICIENT_PAYMENT',
        error: 'مجموع الدفع المجزأ لا يطابق صافي الفاتورة'
      };
    }
  }

  const costTotal = roundMoney(recomputedCostTotal);
  const netRevenue = Math.max(0, authoritativeGrandTotal - roundMoney(taxTotal));
  const profitTotal = roundMoney(netRevenue - costTotal);

  return {
    ok: true,
    computed: {
      items: computedItems,
      subtotal,
      discountTotal: roundMoney(discountTotal),
      taxTotal: roundMoney(taxTotal),
      grandTotal: authoritativeGrandTotal,
      costTotal,
      profitTotal,
      paymentMethod
    }
  };
}

export function validatePriceOverridePayload(rawInput: unknown):
  | {
      ok: true;
      sanitized: { productId: string; newPrice: number; costPrice: number; reason: string };
    }
  | ValidationFailure {
  if (!rawInput || typeof rawInput !== 'object' || Array.isArray(rawInput)) {
    return { ok: false, code: 'INVALID_PAYLOAD', error: 'بيانات تعديل السعر غير صالحة' };
  }
  const input = rawInput as Record<string, unknown>;
  const productId = typeof input.productId === 'string' ? input.productId.trim().slice(0, 128) : '';
  if (!productId) {
    return { ok: false, code: 'INVALID_PRODUCT_NAME', error: 'معرف المنتج مطلوب' };
  }
  const newPrice = Number(input.newPrice);
  const costPrice = input.costPrice !== undefined ? Number(input.costPrice) : 0;
  if (!Number.isFinite(newPrice) || newPrice < 0 || newPrice > MAX_MONETARY_VALUE) {
    return { ok: false, code: 'INVALID_PRICE', error: 'السعر الجديد غير صالح' };
  }
  if (!Number.isFinite(costPrice) || costPrice < 0) {
    return { ok: false, code: 'INVALID_COST_PRICE', error: 'ثمن التكلفة غير صالح' };
  }
  if (costPrice > 0 && newPrice + 1e-6 < costPrice) {
    return { ok: false, code: 'BELOW_COST_PRICE', error: LOSS_SALE_VALIDATION_MSG };
  }
  const reason = typeof input.reason === 'string' ? input.reason.trim().slice(0, 240) : '';
  if (!reason) {
    return { ok: false, code: 'REASON_REQUIRED', error: 'يرجى تحديد سبب تعديل السعر' };
  }
  return {
    ok: true,
    sanitized: {
      productId,
      newPrice: roundMoney(newPrice),
      costPrice: roundMoney(costPrice),
      reason
    }
  };
}
