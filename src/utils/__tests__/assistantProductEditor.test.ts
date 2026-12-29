import { describe, expect, it } from 'vitest';
import type { Category, Product } from '../../types';
import {
  buildAssistantEditConfirmationMessage,
  detectMissingFieldsForQuery,
  detectProductMissingFields,
  filterVisibleControlShortcuts,
  findDuplicateBarcodeProduct,
  findProductsByScannedBarcode,
  parseFlexibleDecimalInput,
  resolveEditableProductIdsForQuery
} from '../assistantProductEditor';

const categories: Category[] = [
  { id: 'cat-tea', name: 'أتاي والمشروبات', nameEn: 'Tea', color: '#10b981' },
  { id: 'cat-clean', name: 'مواد التنظيف', nameEn: 'Cleaning', color: '#3b82f6' }
];

const makeProduct = (overrides: Partial<Product> & { id: string; name: string }): Product => ({
  nameEn: overrides.nameEn ?? overrides.name,
  barcode: '',
  sku: '',
  categoryId: 'cat-tea',
  price: 15,
  costPrice: 12,
  stock: 10,
  lowStockThreshold: 3,
  unitType: 'piece',
  image: 'https://cdn.example.com/p.jpg',
  ...overrides
});

describe('assistantProductEditor helpers', () => {
  it('parses decimal inputs with comma or dot', () => {
    expect(parseFlexibleDecimalInput('12,5')).toBe(12.5);
    expect(parseFlexibleDecimalInput(' 18.75 ')).toBe(18.75);
    expect(parseFlexibleDecimalInput('')).toBe(0);
  });

  it('hides zero-count shortcuts and keeps positive-count items and active services', () => {
    const shortcuts = [
      { label: 'طلبات الموقع', count: 0, tab: 'remote_sales' },
      { label: 'صور إعادة الرفع', count: 0, tab: 'scan_publish' },
      { label: 'أقسام متكررة', count: 2, tab: 'inventory' },
      { label: 'الضريبة CPU', count: 0, tab: 'cpu_tax' },
      { label: 'مراقب تقني', count: 0, isService: true, tab: 'health' }
    ];

    const visible = filterVisibleControlShortcuts(shortcuts);
    expect(visible.map((s) => s.label)).toEqual(['أقسام متكررة', 'مراقب تقني']);
  });

  it('detects duplicate barcodes on other active products while ignoring current product and deleted items', () => {
    const products: Product[] = [
      makeProduct({ id: 'p-1', name: 'شاي النسمة', barcode: '6111000111' }),
      makeProduct({ id: 'p-2', name: 'سكر النمر', barcode: '6111000222' }),
      makeProduct({ id: 'p-3', name: 'منتوج محذوف', barcode: '6111000333', deleted: true })
    ];

    // Same barcode as own product -> not a duplicate
    expect(findDuplicateBarcodeProduct(products, '6111000111', 'p-1')).toBeNull();
    // Matches another active product (even with whitespace)
    const dup = findDuplicateBarcodeProduct(products, ' 6111000222 ', 'p-1');
    expect(dup?.id).toBe('p-2');
    expect(dup?.name).toBe('سكر النمر');
    // Deleted product barcode does not block
    expect(findDuplicateBarcodeProduct(products, '6111000333', 'p-1')).toBeNull();
  });

  it('matches scanned camera barcodes strictly across active products', () => {
    const products: Product[] = [
      makeProduct({ id: 'p-1', name: 'شاي النسمة', barcode: '6111000111' }),
      makeProduct({ id: 'p-2', name: 'قهوة الصباح', barcode: '', sku: 'COF-99' }),
      makeProduct({ id: 'p-3', name: 'حليب محذوف', barcode: '6111000111', deleted: true })
    ];

    expect(findProductsByScannedBarcode(products, '6111000111').map((p) => p.id)).toEqual(['p-1']);
    expect(findProductsByScannedBarcode(products, 'cof-99').map((p) => p.id)).toEqual(['p-2']);
    expect(findProductsByScannedBarcode(products, '99999999')).toEqual([]);
  });

  it('builds exact Darija confirmation message for changed fields', () => {
    const before = makeProduct({
      id: 'p-1',
      name: 'شاي النسمة',
      costPrice: 0,
      price: 15,
      stock: 4,
      barcode: ''
    });

    expect(
      buildAssistantEditConfirmationMessage(before, { costPrice: 12 }, 'د.م')
    ).toBe('شاي النسمة: ثمن الشراء ولى 12 د.م');

    expect(
      buildAssistantEditConfirmationMessage(
        before,
        { costPrice: 12, barcode: '6111222333', stock: 10 },
        'د.م'
      )
    ).toBe('شاي النسمة: ثمن الشراء ولى 12 د.م · الكمية ولات 10 · الباركود ولى 6111222333');
  });

  it('detects missing product fields and highlights query-requested fields', () => {
    const prod = makeProduct({
      id: 'p-missing',
      name: 'سلعة ناقصة',
      costPrice: 0,
      barcode: '',
      stock: 0,
      image: ''
    });

    expect(detectProductMissingFields(prod)).toEqual([
      'costPrice',
      'barcode',
      'stock',
      'image'
    ]);

    expect(
      detectMissingFieldsForQuery(
        { missing_cost: true },
        'جيب ليا السلعة اللي ما عندهاش ثمن الشراء'
      )
    ).toEqual(['costPrice']);
  });

  it('resolves ALL matching product IDs beyond 25 items (e.g. 328 missing cost) for queue editing', () => {
    const manyProducts: Product[] = Array.from({ length: 330 }, (_, i) =>
      makeProduct({
        id: `prod-${i + 1}`,
        name: `سلعة ${i + 1}`,
        costPrice: i < 328 ? 0 : 10,
        barcode: `611000${i + 1}`
      })
    );

    const res = resolveEditableProductIdsForQuery({
      products: manyProducts,
      categories,
      question: 'جيب ليا السلعة اللي ما عندهاش ثمن الشراء',
      offlineTopic: 'product_filter_search'
    });

    expect(res.productIds).toHaveLength(328);
    expect(res.highlightFields).toContain('costPrice');
  });
});
