import { describe, expect, it } from 'vitest';
import { Product } from '../../types';
import {
  buildStage2ConfirmationItems,
  computeDroitTimbreAllocation,
  isBuyPriceCloseToSellPrice,
  round2
} from '../invoiceTimbre';

const makeProduct = (overrides: Partial<Product>): Product => ({
  id: 'prod-1',
  name: 'ميونيز',
  nameEn: 'Mayonnaise',
  sku: 'SKU-1',
  barcode: '611100000001',
  categoryId: 'cat-1',
  price: 15,
  costPrice: 10,
  stock: 5,
  lowStockThreshold: 2,
  unitType: 'piece',
  ...overrides
});

describe('Droit Timbre Allocation & Stage 2 Confirmation Prompts', () => {
  it('splits Droit Timbre evenly across active products and divides by quantity rounded to 2 decimals', () => {
    // Exact user example: Droit Timbre 0.62 / 2 products = 0.31 each; 0.31 / 12 = 0.0258 -> 0.03 DH
    const lines = [
      {
        id: 'l-1',
        include: true,
        rawName: 'ميونيز',
        matchedProductId: 'prod-1',
        quantity: 12,
        unitCost: 10
      },
      {
        id: 'l-2',
        include: true,
        rawName: 'كتشاب',
        matchedProductId: '',
        quantity: 10,
        unitCost: 8
      }
    ];

    const summary = computeDroitTimbreAllocation(lines, 0.62);

    expect(summary.droitTimbre).toBe(0.62);
    expect(summary.activeProductsCount).toBe(2);
    expect(summary.perProductShare).toBe(0.31);

    expect(summary.byLineId['l-1'].oldBuyPrice).toBe(10);
    expect(summary.byLineId['l-1'].productShare).toBe(0.31);
    expect(summary.byLineId['l-1'].timbrePerUnit).toBe(0.03);
    expect(summary.byLineId['l-1'].newBuyPrice).toBe(10.03);

    expect(summary.byLineId['l-2'].oldBuyPrice).toBe(8);
    expect(summary.byLineId['l-2'].timbrePerUnit).toBe(0.03); // 0.31 / 10 = 0.031 -> 0.03
    expect(summary.byLineId['l-2'].newBuyPrice).toBe(8.03);
  });

  it('defaults Droit Timbre to 0 cleanly when absent or disabled', () => {
    const lines = [
      {
        id: 'l-1',
        include: true,
        rawName: 'شاي',
        quantity: 6,
        unitCost: 12.5
      },
      {
        id: 'l-excluded',
        include: false,
        rawName: 'ملغي',
        quantity: 4,
        unitCost: 5
      }
    ];

    const summary = computeDroitTimbreAllocation(lines, 0);
    expect(summary.activeProductsCount).toBe(1);
    expect(summary.byLineId['l-1'].timbrePerUnit).toBe(0);
    expect(summary.byLineId['l-1'].newBuyPrice).toBe(12.5);
    expect(summary.byLineId['l-excluded'].isActive).toBe(false);
    expect(summary.byLineId['l-excluded'].timbrePerUnit).toBe(0);
  });

  it('builds Stage 2 Darija confirmation prompts for existing, new, and close-sell-price items', () => {
    const products: Product[] = [
      makeProduct({ id: 'p-mayo', name: 'ميونيز', stock: 5, costPrice: 9, price: 15 }),
      makeProduct({ id: 'p-oil', name: 'زيت', stock: 2, costPrice: 18, price: 20 })
    ];

    const lines = [
      {
        id: 'l-mayo',
        include: true,
        rawName: 'ميونيز',
        matchedProductId: 'p-mayo',
        quantity: 10,
        unitCost: 10
      },
      {
        id: 'l-ketchup',
        include: true,
        rawName: 'كتشاب',
        matchedProductId: '',
        quantity: 5,
        unitCost: 10,
        sellPrice: 0
      },
      {
        id: 'l-oil',
        include: true,
        rawName: 'زيت',
        matchedProductId: 'p-oil',
        quantity: 4,
        unitCost: 19
      }
    ];

    const alloc = computeDroitTimbreAllocation(lines, 0);
    const stage2 = buildStage2ConfirmationItems(lines, products, alloc, 1.5);

    expect(stage2).toHaveLength(3);

    // Existing item prompt: "ميونيز كاينة، عندك 5، غادي نزيد 10 تولي 15، واش نأكد؟"
    expect(stage2[0].kind).toBe('existing');
    expect(stage2[0].oldStock).toBe(5);
    expect(stage2[0].qtyToAdd).toBe(10);
    expect(stage2[0].projectedStock).toBe(15);
    expect(stage2[0].isCloseToSellPrice).toBe(false);
    expect(stage2[0].confirmationPromptAr).toContain('ميونيز كاينة');
    expect(stage2[0].confirmationPromptAr).toContain('عندك 5');
    expect(stage2[0].confirmationPromptAr).toContain('غادي نزيد 10 تولي 15');

    // New item prompt: "كتشاب ما كايناش، واش نزيدها؟ ثمن الشراء 10، ثمن البيع المقترح 15 (هامش 1.5)"
    expect(stage2[1].kind).toBe('new');
    expect(stage2[1].newBuyPrice).toBe(10);
    expect(stage2[1].suggestedSellPrice).toBe(15);
    expect(stage2[1].confirmationPromptAr).toContain('كتشاب ما كايناش');
    expect(stage2[1].confirmationPromptAr).toContain('ثمن الشراء 10');
    expect(stage2[1].confirmationPromptAr).toContain('ثمن البيع المقترح 15');

    // Close-to-sell-price alert: buy 19 vs sell 20 (>= 90%)
    expect(stage2[2].isCloseToSellPrice).toBe(true);
    expect(stage2[2].closePricePromptAr).toBeTruthy();
    expect(stage2[2].suggestedSellPrice).toBeGreaterThanOrEqual(round2(19 * 1.5));
  });

  it('flags buy prices close to or exceeding sell price accurately', () => {
    expect(isBuyPriceCloseToSellPrice(9.2, 10)).toBe(true);
    expect(isBuyPriceCloseToSellPrice(10.5, 10)).toBe(true);
    expect(isBuyPriceCloseToSellPrice(7.5, 10)).toBe(false);
    expect(isBuyPriceCloseToSellPrice(0, 10)).toBe(false);
  });
});
