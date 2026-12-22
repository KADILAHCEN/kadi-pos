import { describe, it, expect } from 'vitest';
import {
  parsePastedInvoiceText,
  detectPersonNameInItem,
  isEmptyOrPlaceholderItemName,
  mergeImportedInvoiceLines,
  normalizeImportedUnit
} from '../invoiceImportParser';
import { parseTesseractInvoiceText } from '../offlineInvoiceOcr';

describe('invoiceImportParser', () => {
  it('separates labeled Arabic/French customer and supplier names from product lines', () => {
    const raw = [
      'المورد: محمد الادريسي',
      'الزبون: أحمد التازي',
      'الهاتف: 0612345678',
      'التاريخ: 20/12/2026',
      'السلعة | الكمية | الوحدة | الثمن | المجموع',
      'سكر 2 كيس x 85',
      'حليب سنطرال 12 pcs x 4.50',
      'زيت لوسيور 1 كرتون x 210',
      'المجموع: 434'
    ].join('\n');

    const result = parsePastedInvoiceText(raw);

    expect(result.partyName).toBe('محمد الادريسي');
    expect(result.partyPhone).toBe('0612345678');
    expect(result.invoiceDate).toBe('2026-12-20');
    expect(result.detectedTotal).toBe(434);
    expect(result.items).toHaveLength(3);

    const names = result.items.map((i) => i.name);
    expect(names).not.toContain('محمد الادريسي');
    expect(names).not.toContain('أحمد التازي');

    expect(result.items[0]).toMatchObject({
      name: 'سكر',
      quantity: 2,
      unit: 'bag',
      unitLabel: 'كيس',
      unitPrice: 85,
      total: 170
    });
    expect(result.items[1]).toMatchObject({
      name: 'حليب سنطرال',
      quantity: 12,
      unit: 'pcs',
      unitLabel: 'pcs',
      unitPrice: 4.5,
      total: 54
    });
    expect(result.items[2]).toMatchObject({
      name: 'زيت لوسيور',
      quantity: 1,
      unit: 'box',
      unitLabel: 'كرتون',
      unitPrice: 210,
      total: 210
    });
  });

  it('routes French Client label into partyName and excludes it from items', () => {
    const raw = [
      'Client: Khalid Benali',
      '0655443322',
      'دقيق فورص | 3 | كيس | 90 | 270',
      'Total TTC: 270'
    ].join('\n');

    const result = parsePastedInvoiceText(raw);
    expect(result.partyName).toBe('Khalid Benali');
    expect(result.partyPhone).toBe('0655443322');
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({
      name: 'دقيق فورص',
      quantity: 3,
      unit: 'bag',
      unitPrice: 90,
      total: 270
    });
  });

  it('parses pipe-delimited and unit-rich table rows accurately', () => {
    const raw = [
      'فول غليظ | 3 | كيس | 18 | 54',
      'عدس | 2 | كغ | 16 | 32',
      'ماء معدني | 6 | لتر | 5 | 30'
    ].join('\n');

    const result = parsePastedInvoiceText(raw);
    expect(result.items).toHaveLength(3);
    expect(result.items[0]).toMatchObject({
      name: 'فول غليظ',
      quantity: 3,
      unit: 'bag',
      unitPrice: 18,
      total: 54
    });
    expect(result.items[1]).toMatchObject({
      name: 'عدس',
      quantity: 2,
      unit: 'kg',
      unitPrice: 16,
      total: 32
    });
    expect(result.items[2]).toMatchObject({
      name: 'ماء معدني',
      quantity: 6,
      unit: 'liter',
      unitPrice: 5,
      total: 30
    });
  });

  it('normalizes unit tokens consistently', () => {
    expect(normalizeImportedUnit('pcs')).toBe('pcs');
    expect(normalizeImportedUnit('كيس')).toBe('bag');
    expect(normalizeImportedUnit('sac')).toBe('bag');
    expect(normalizeImportedUnit('كرتون')).toBe('box');
    expect(normalizeImportedUnit('carton')).toBe('box');
    expect(normalizeImportedUnit('كغ')).toBe('kg');
    expect(normalizeImportedUnit('لتر')).toBe('liter');
    expect(normalizeImportedUnit('غ')).toBe('gram');
  });

  it('detects person names inside item fields while allowing real products and catalog matches', () => {
    // Matches invoice's own partyName
    expect(
      detectPersonNameInItem('كريم العمراني', { partyName: 'كريم العمراني' }).isPerson
    ).toBe(true);

    // Matches known customer or supplier
    expect(
      detectPersonNameInItem('مخبزة الأمل', { knownSupplierNames: ['مخبزة الأمل'] }).isPerson
    ).toBe(true);
    expect(
      detectPersonNameInItem('سعيد بنعلي', { knownCustomerNames: ['سعيد بنعلي'] }).isPerson
    ).toBe(true);

    // Honorific or explicit label prefix
    expect(detectPersonNameInItem('السيد محمد').isPerson).toBe(true);
    expect(detectPersonNameInItem('Client Ali').isPerson).toBe(true);

    // Moroccan 2-word names and compound "عبد ..." names
    expect(detectPersonNameInItem('أحمد التازي').isPerson).toBe(true);
    expect(detectPersonNameInItem('عبد الله الإدريسي').isPerson).toBe(true);

    // Real products must pass
    expect(detectPersonNameInItem('زيت لوسيور').isPerson).toBe(false);
    expect(detectPersonNameInItem('خبز طاكوس').isPerson).toBe(false);
    expect(detectPersonNameInItem('فول غليظ').isPerson).toBe(false);

    // Exact catalog match must pass even if it looks like a person name
    expect(
      detectPersonNameInItem('علي بابا', { catalogProductNames: ['علي بابا'] }).isPerson
    ).toBe(false);
  });

  it('flags empty and placeholder item names', () => {
    expect(isEmptyOrPlaceholderItemName('')).toBe(true);
    expect(isEmptyOrPlaceholderItemName('   ')).toBe(true);
    expect(isEmptyOrPlaceholderItemName('سلعة جديدة')).toBe(true);
    expect(isEmptyOrPlaceholderItemName('سلعة جديدة 1')).toBe(true);
    expect(isEmptyOrPlaceholderItemName('new item')).toBe(true);
    expect(isEmptyOrPlaceholderItemName('12345')).toBe(true);
    expect(isEmptyOrPlaceholderItemName('زيت لوسيور')).toBe(false);
  });

  it('merges duplicate imported lines and recomputes totals', () => {
    const merged = mergeImportedInvoiceLines([
      {
        id: '1',
        name: 'سكر',
        quantity: 2,
        unit: 'bag',
        unitType: 'piece',
        unitLabel: 'كيس',
        unitPrice: 85,
        total: 170
      },
      {
        id: '2',
        name: 'سكر',
        quantity: 3,
        unit: 'bag',
        unitType: 'piece',
        unitLabel: 'كيس',
        unitPrice: 85,
        total: 255
      }
    ]);

    expect(merged).toHaveLength(1);
    expect(merged[0].quantity).toBe(5);
    expect(merged[0].total).toBe(425);
  });
});

describe('offlineInvoiceOcr party/item separation', () => {
  it('routes labeled customer/supplier lines to supplierHint and never into items', () => {
    const text = [
      'الزبون: أحمد التازي',
      'المورد: محمد الإدريسي',
      '0612345678',
      'سكر سنيدة 2 15 30',
      'المجموع 30'
    ].join('\n');

    const parsed = parseTesseractInvoiceText(text);
    expect(parsed.supplierHint).toBe('أحمد التازي');
    expect(parsed.items).toHaveLength(1);
    expect(parsed.items[0].name).toContain('سكر');
    expect(parsed.items.some((i) => /أحمد|التازي|محمد|الإدريسي|0612/.test(i.name))).toBe(false);
  });
});
