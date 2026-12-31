import { describe, it, expect } from 'vitest';
import { calculateRealCostWithTimbre, round2 } from '../timbreCalculator';

describe('timbreCalculator', () => {
  it('correctly divides total timbre by item count and adds to cost before timbre', () => {
    // 10 DH cost before timbre, 12 items, 0.60 DH total timbre
    // timbre per unit = 0.60 / 12 = 0.05 DH
    // real cost = 10 + 0.05 = 10.05 DH
    const result = calculateRealCostWithTimbre({
      costBeforeTimbre: 10,
      quantity: 12,
      totalTimbre: 0.60
    });

    expect(result.costBeforeTimbre).toBe(10);
    expect(result.quantity).toBe(12);
    expect(result.totalTimbre).toBe(0.60);
    expect(result.timbrePerUnit).toBe(0.05);
    expect(result.realCostPrice).toBe(10.05);
    expect(result.hasTimbre).toBe(true);
    expect(result.breakdownAr).toContain('10.00');
    expect(result.breakdownAr).toContain('0.05');
    expect(result.breakdownAr).toContain('10.05');
  });

  it('handles fractional timbre per unit with standard rounding to 2 decimals', () => {
    // 25 DH before timbre, 24 items, 0.62 DH timbre
    // 0.62 / 24 = 0.025833... -> 0.03 DH
    // 25 + 0.03 = 25.03 DH
    const result = calculateRealCostWithTimbre({
      costBeforeTimbre: 25,
      quantity: 24,
      totalTimbre: 0.62
    });

    expect(result.timbrePerUnit).toBe(0.03);
    expect(result.realCostPrice).toBe(25.03);
    expect(result.hasTimbre).toBe(true);
  });

  it('handles zero or missing timbre gracefully', () => {
    const result = calculateRealCostWithTimbre({
      costBeforeTimbre: 15.5,
      quantity: 10,
      totalTimbre: 0
    });

    expect(result.timbrePerUnit).toBe(0);
    expect(result.realCostPrice).toBe(15.5);
    expect(result.hasTimbre).toBe(false);
  });

  it('handles zero or invalid quantity gracefully without dividing by zero', () => {
    const result = calculateRealCostWithTimbre({
      costBeforeTimbre: 18,
      quantity: 0,
      totalTimbre: 1.2
    });

    expect(result.timbrePerUnit).toBe(0);
    expect(result.realCostPrice).toBe(18);
    expect(result.hasTimbre).toBe(false);
  });

  it('handles string inputs and comma decimals (Moroccan format)', () => {
    const result = calculateRealCostWithTimbre({
      costBeforeTimbre: '14,50',
      quantity: '10',
      totalTimbre: '1,20'
    });

    expect(result.costBeforeTimbre).toBe(14.50);
    expect(result.quantity).toBe(10);
    expect(result.totalTimbre).toBe(1.20);
    expect(result.timbrePerUnit).toBe(0.12);
    expect(result.realCostPrice).toBe(14.62);
  });
});
