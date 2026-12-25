import { describe, it, expect } from 'vitest';
import {
  normalizeProductName,
  areTokensEquivalent,
  findSimilarExistingProducts
} from '../smartProductMatching';
import { Product } from '../../types';

describe('smartProductMatching', () => {
  it('normalizes Arabic and French names, removing "ال", diacritics, and symbols', () => {
    expect(normalizeProductName('الحليب')).toBe('حليب');
    expect(normalizeProductName('حَلِيبٌ')).toBe('حليب');
    expect(normalizeProductName('الزَّيْتُ')).toBe('زيت');
    expect(normalizeProductName('Lait Demi-Écrémé')).toContain('lait');
  });

  it('recognizes cross-lingual equivalent tokens like حليب and lait', () => {
    expect(areTokensEquivalent('حليب', 'lait')).toBe(true);
    expect(areTokensEquivalent('lait', 'حليب')).toBe(true);
    expect(areTokensEquivalent('قهوة', 'cafe')).toBe(true);
    expect(areTokensEquivalent('سكر', 'sucre')).toBe(true);
    expect(areTokensEquivalent('تفاح', 'banana')).toBe(false);
  });

  it('finds existing similar product by barcode or name equivalence', () => {
    const existing: Product[] = [
      {
        id: 'p-1',
        name: 'حليب جودة 1 لتر',
        nameEn: 'Lait Jaouda 1L',
        barcode: '61110001',
        sku: 'SKU-001',
        categoryId: 'cat-1',
        price: 9,
        costPrice: 7,
        stock: 12,
        lowStockThreshold: 3,
        unitType: 'piece'
      }
    ];

    // Barcode match
    const byBarcode = findSimilarExistingProducts({ barcode: '61110001' }, existing);
    expect(byBarcode.length).toBe(1);
    expect(byBarcode[0].product.id).toBe('p-1');
    expect(byBarcode[0].score).toBeGreaterThanOrEqual(100);

    // Cross-lingual name match
    const byName = findSimilarExistingProducts({ name: 'Lait Jaouda' }, existing);
    expect(byName.length).toBe(1);
    expect(byName[0].product.id).toBe('p-1');
  });
});
