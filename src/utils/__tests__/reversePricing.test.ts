import { describe, expect, it } from 'vitest';
import {
  calculateReversePricing,
  convertCurrencyUnitToDh,
  convertDhToCurrencyUnit,
  formatMoroccanSubUnit
} from '../reversePricing';

describe('Reverse Pricing Calculator ("حاسبة التسعير العكسي")', () => {
  it('converts accurately between Dirham, Centime (x100), and Rial (x20)', () => {
    expect(convertCurrencyUnitToDh(10, 'dh')).toBe(10);
    expect(convertCurrencyUnitToDh(1000, 'centime')).toBe(10);
    expect(convertCurrencyUnitToDh(200, 'rial')).toBe(10);

    expect(convertDhToCurrencyUnit(12.5, 'centime')).toBe(1250);
    expect(convertDhToCurrencyUnit(12.5, 'rial')).toBe(250);
    expect(formatMoroccanSubUnit(1250)).toBe('1250');
    expect(formatMoroccanSubUnit(250)).toBe('250');
  });

  it('calculates selling price when all inputs are in Dirham/Centime/Rial: purchase + profit + expenses', () => {
    const res = calculateReversePricing({
      purchaseValue: 200, // 200 rials = 10 DH
      purchaseUnit: 'rial',
      profitValue: 300, // 300 centimes = 3 DH
      profitUnit: 'centime',
      expenseValue: 2, // 2 DH
      expenseUnit: 'dh'
    });

    expect(res.valid).toBe(true);
    expect(res.purchaseDh).toBe(10);
    expect(res.sellingPriceDh).toBe(15);
    expect(res.sellingPriceCentimes).toBe(1500);
    expect(res.sellingPriceRials).toBe(300);
  });

  it('calculates selling price when profit and expenses are percentages: purchase / (100% - profit% - expense%)', () => {
    const res = calculateReversePricing({
      purchaseValue: 70,
      purchaseUnit: 'dh',
      profitValue: 20,
      profitUnit: 'percent',
      expenseValue: 10,
      expenseUnit: 'percent'
    });

    expect(res.valid).toBe(true);
    expect(res.sellingPriceDh).toBe(100);
    expect(res.sellingPriceCentimes).toBe(10000);
    expect(res.sellingPriceRials).toBe(2000);
  });

  it('calculates selling price with mixed fixed amount + percentage: (purchase + fixed) / (100% - pct%)', () => {
    const res = calculateReversePricing({
      purchaseValue: 1000, // 1000 centimes = 10 DH
      purchaseUnit: 'centime',
      profitValue: 40, // 40 rials = 2 DH
      profitUnit: 'rial',
      expenseValue: 20, // 20%
      expenseUnit: 'percent'
    });

    // (10 + 2 + 0) / (1 - 0.20) = 12 / 0.80 = 15 DH
    expect(res.valid).toBe(true);
    expect(res.sellingPriceDh).toBe(15);
    expect(res.sellingPriceCentimes).toBe(1500);
    expect(res.sellingPriceRials).toBe(300);
  });

  it('returns invalid state when profit% + expense% >= 100%', () => {
    const res = calculateReversePricing({
      purchaseValue: 50,
      purchaseUnit: 'dh',
      profitValue: 60,
      profitUnit: 'percent',
      expenseValue: 40,
      expenseUnit: 'percent'
    });

    expect(res.valid).toBe(false);
    expect(res.sellingPriceDh).toBeNull();
    expect(res.error).toBeTruthy();
  });
});
