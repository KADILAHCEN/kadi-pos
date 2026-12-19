export type CurrencyInputUnit = 'dh' | 'centime' | 'rial';
export type PricingComponentUnit = CurrencyInputUnit | 'percent';

export interface ReversePricingInput {
  purchaseValue: number;
  purchaseUnit: CurrencyInputUnit;
  profitValue: number;
  profitUnit: PricingComponentUnit;
  expenseValue: number;
  expenseUnit: PricingComponentUnit;
}

export interface ReversePricingResult {
  valid: boolean;
  error?: string;
  purchaseDh: number;
  profitDhPart: number;
  profitPercentPart: number;
  expenseDhPart: number;
  expensePercentPart: number;
  totalPercent: number;
  sellingPriceDh: number | null;
  sellingPriceCentimes: number | null;
  sellingPriceRials: number | null;
}

/**
 * 1 Dirham = 100 Centimes = 20 Rials
 */
export function convertCurrencyUnitToDh(value: number, unit: CurrencyInputUnit): number {
  const safeVal = Number.isFinite(value) && value >= 0 ? value : 0;
  switch (unit) {
    case 'centime':
      return safeVal / 100;
    case 'rial':
      return safeVal / 20;
    case 'dh':
    default:
      return safeVal;
  }
}

export function convertDhToCurrencyUnit(dh: number, unit: CurrencyInputUnit): number {
  const safeDh = Number.isFinite(dh) && dh >= 0 ? dh : 0;
  switch (unit) {
    case 'centime':
      return safeDh * 100;
    case 'rial':
      return safeDh * 20;
    case 'dh':
    default:
      return safeDh;
  }
}

export function calculateReversePricing(input: ReversePricingInput): ReversePricingResult {
  const purchaseDh = convertCurrencyUnitToDh(input.purchaseValue, input.purchaseUnit);

  const safeProfitVal =
    Number.isFinite(input.profitValue) && input.profitValue >= 0 ? input.profitValue : 0;
  const safeExpenseVal =
    Number.isFinite(input.expenseValue) && input.expenseValue >= 0 ? input.expenseValue : 0;

  const profitPercentPart = input.profitUnit === 'percent' ? safeProfitVal : 0;
  const profitDhPart =
    input.profitUnit === 'percent' ? 0 : convertCurrencyUnitToDh(safeProfitVal, input.profitUnit);

  const expensePercentPart = input.expenseUnit === 'percent' ? safeExpenseVal : 0;
  const expenseDhPart =
    input.expenseUnit === 'percent' ? 0 : convertCurrencyUnitToDh(safeExpenseVal, input.expenseUnit);

  const totalPercent = profitPercentPart + expensePercentPart;

  if (totalPercent >= 100) {
    return {
      valid: false,
      error: 'مجموع نسبة الربح والمصاريف خاصو يكون أقل من 100%',
      purchaseDh,
      profitDhPart,
      profitPercentPart,
      expenseDhPart,
      expensePercentPart,
      totalPercent,
      sellingPriceDh: null,
      sellingPriceCentimes: null,
      sellingPriceRials: null
    };
  }

  const denominator = 1 - totalPercent / 100;
  const rawSellingDh = (purchaseDh + profitDhPart + expenseDhPart) / denominator;

  if (!Number.isFinite(rawSellingDh) || rawSellingDh < 0) {
    return {
      valid: false,
      error: 'تعذر حساب ثمن البيع بالقيم المدخلة',
      purchaseDh,
      profitDhPart,
      profitPercentPart,
      expenseDhPart,
      expensePercentPart,
      totalPercent,
      sellingPriceDh: null,
      sellingPriceCentimes: null,
      sellingPriceRials: null
    };
  }

  const sellingPriceDh = Number(rawSellingDh.toFixed(2));
  const sellingPriceCentimes = Number((rawSellingDh * 100).toFixed(2));
  const sellingPriceRials = Number((rawSellingDh * 20).toFixed(2));

  return {
    valid: true,
    purchaseDh,
    profitDhPart,
    profitPercentPart,
    expenseDhPart,
    expensePercentPart,
    totalPercent,
    sellingPriceDh,
    sellingPriceCentimes,
    sellingPriceRials
  };
}

export function formatMoroccanSubUnit(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '0';
  if (Math.abs(value - Math.round(value)) < 0.005) {
    return String(Math.round(value));
  }
  return value.toFixed(2).replace(/\.?0+$/, '');
}
