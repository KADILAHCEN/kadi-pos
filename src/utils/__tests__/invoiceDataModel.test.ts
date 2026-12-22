import { describe, it, expect, beforeEach } from 'vitest';
import {
  normalizeSmartUnit,
  extractBarcodeFromText,
  sanitizeGeminiSmartInvoiceResult,
  validateSmartInvoiceLine,
  matchCatalogProductStrict,
  normalizeBarcodeKey,
  normalizeProductNameForFuzzy,
  computeProductNameSimilarity,
  FUZZY_DUPLICATE_THRESHOLD_PCT,
  resolveInvoiceProductMatch,
  buildNormalizedInvoiceRecord,
  saveNormalizedInvoiceToStorage,
  loadNormalizedInvoicesFromStorage
} from '../invoiceDataModel';
import { Product } from '../../types';

const makeProduct = (overrides: Partial<Product>): Product => ({
  id: 'p-1',
  name: 'حليب سنطرال',
  nameEn: 'Lait Centrale',
  sku: 'SKU-1',
  barcode: '6111245678901',
  categoryId: 'cat-1',
  price: 5,
  costPrice: 4,
  stock: 10,
  lowStockThreshold: 2,
  unitType: 'piece',
  ...overrides
});

describe('invoiceDataModel', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, String(v));
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
        clear: () => {
          store.clear();
        }
      }
    });
  });

  it('normalizes universal Arabic/French/English units into the 4 strict values', () => {
    expect(normalizeSmartUnit('كرطونة')).toBe('كرتونة');
    expect(normalizeSmartUnit('carton')).toBe('كرتونة');
    expect(normalizeSmartUnit('caisse')).toBe('كرتونة');
    expect(normalizeSmartUnit('CRT')).toBe('كرتونة');
    expect(normalizeSmartUnit('كيلو')).toBe('كيلو');
    expect(normalizeSmartUnit('kg')).toBe('كيلو');
    expect(normalizeSmartUnit('كلغ')).toBe('كيلو');
    expect(normalizeSmartUnit('لتر')).toBe('لتر');
    expect(normalizeSmartUnit('L')).toBe('لتر');
    expect(normalizeSmartUnit('litre')).toBe('لتر');
    expect(normalizeSmartUnit('pcs')).toBe('حبات');
    expect(normalizeSmartUnit('حبة')).toBe('حبات');
    expect(normalizeSmartUnit('قطعة')).toBe('حبات');
  });

  it('extracts long barcodes cleanly from product text', () => {
    const res = extractBarcodeFromText('6111245678901 حليب كامل الدسم');
    expect(res.barcode).toBe('6111245678901');
    expect(res.cleanedText).toBe('حليب كامل الدسم');

    const res2 = extractBarcodeFromText('سكر سنيدة بدون باركود');
    expect(res2.barcode).toBe('');
    expect(res2.cleanedText).toBe('سكر سنيدة بدون باركود');
  });

  it('sanitizes Gemini JSON strictly separating supplier, customer, deliveryPerson, and items', () => {
    const sanitized = sanitizeGeminiSmartInvoiceResult({
      supplierName: 'الشركة: أطلس للتوزيع',
      customerName: 'الزبون: محل الكادي',
      deliveryPerson: 'الموزع: كريم بنعلي',
      invoiceNumber: 'FAC-2026-88',
      date: '2026-12-22',
      items: [
        // Valid item with embedded barcode
        {
          barcode: '',
          productName: '6111000111222 زيت المائدة 5L',
          qty: 2,
          unit: 'carton',
          priceWithVAT: 360
        },
        // Valid item with explicit barcode
        {
          barcode: '6111245678901',
          productName: 'حليب سنطرال 1L',
          qty: 6,
          unit: 'لتر',
          priceWithVAT: 10.5
        },
        // MUST BE DROPPED: deliveryPerson leaked into items
        { barcode: '', productName: 'كريم بنعلي', qty: 1, unit: 'حبات', priceWithVAT: 50 },
        // MUST BE DROPPED: supplierName leaked into items
        { barcode: '', productName: 'أطلس للتوزيع', qty: 1, unit: 'حبات', priceWithVAT: 100 },
        // MUST BE DROPPED: customerName leaked into items
        { barcode: '', productName: 'محل الكادي', qty: 1, unit: 'حبات', priceWithVAT: 20 },
        // MUST BE DROPPED: placeholder name
        { barcode: '', productName: 'سلعة جديدة', qty: 1, unit: 'حبات', priceWithVAT: 10 },
        // MUST BE DROPPED: generic personal name
        { barcode: '', productName: 'محمد الإدريسي', qty: 1, unit: 'حبات', priceWithVAT: 10 }
      ]
    });

    expect(sanitized.supplierName).toBe('أطلس للتوزيع');
    expect(sanitized.customerName).toBe('محل الكادي');
    expect(sanitized.deliveryPerson).toBe('كريم بنعلي');
    expect(sanitized.invoiceNumber).toBe('FAC-2026-88');
    expect(sanitized.date).toBe('2026-12-22');
    expect(sanitized.items).toHaveLength(2);
    expect(sanitized.items[0]).toEqual({
      barcode: '6111000111222',
      productName: 'زيت المائدة 5L',
      qty: 2,
      unit: 'كرتونة',
      priceWithVAT: 360
    });
    expect(sanitized.items[1]).toEqual({
      barcode: '6111245678901',
      productName: 'حليب سنطرال 1L',
      qty: 6,
      unit: 'لتر',
      priceWithVAT: 10.5
    });
  });

  it('prevents deliveryPerson from being kept as supplierName', () => {
    const sanitized = sanitizeGeminiSmartInvoiceResult({
      supplierName: 'يوسف العلوي',
      customerName: '',
      deliveryPerson: 'يوسف العلوي',
      invoiceNumber: '',
      date: '',
      items: []
    });
    expect(sanitized.supplierName).toBe('');
    expect(sanitized.deliveryPerson).toBe('يوسف العلوي');
  });

  it('validates invoice lines strictly against supplier, customer, deliveryPerson, and person names', () => {
    const ctx = {
      supplierName: 'شركة النور',
      customerName: 'بقالي السلام',
      deliveryPerson: 'رشيد التازي',
      knownCustomerNames: ['سعيد بنعلي'],
      catalogProductNames: ['زيت لوسيور']
    };

    expect(validateSmartInvoiceLine({ productName: 'زيت لوسيور', qty: 3, price: 20 }, ctx).isValid).toBe(true);
    expect(validateSmartInvoiceLine({ productName: 'رشيد التازي', qty: 1, price: 20 }, ctx).isValid).toBe(false);
    expect(validateSmartInvoiceLine({ productName: 'شركة النور', qty: 1, price: 20 }, ctx).isValid).toBe(false);
    expect(validateSmartInvoiceLine({ productName: 'بقالي السلام', qty: 1, price: 20 }, ctx).isValid).toBe(false);
    expect(validateSmartInvoiceLine({ productName: 'سعيد بنعلي', qty: 1, price: 20 }, ctx).isValid).toBe(false);
    expect(validateSmartInvoiceLine({ productName: 'سلعة جديدة', qty: 1, price: 20 }, ctx).isValid).toBe(false);
    expect(validateSmartInvoiceLine({ productName: 'سكر', qty: 0, price: 10 }, ctx).isValid).toBe(false);
  });

  it('matches catalog products by barcode first, then normalized name', () => {
    const catalog = [
      makeProduct({ id: 'p-1', name: 'حليب كامل', barcode: '6111245678901' }),
      makeProduct({ id: 'p-2', name: 'سكر سنيدة', barcode: '' })
    ];

    expect(matchCatalogProductStrict('6111245678901', 'اسم مختلف', catalog)?.id).toBe('p-1');
    expect(matchCatalogProductStrict('', 'سكر سنيده', catalog)?.id).toBe('p-2');
    expect(matchCatalogProductStrict('9999999999999', 'منتوج غير موجود', catalog)).toBeUndefined();
  });

  it('builds and persists normalized Invoice and InvoiceLine records with relational IDs', () => {
    const { invoice, lines } = buildNormalizedInvoiceRecord({
      id: 'inv-100',
      supplier: { id: 'sup-1', name: 'شركة الفجر' },
      customer: {
        id: 'cust-1',
        name: 'محل الكادي',
        phone: '0612345678',
        points: 0,
        balance: 0,
        tier: 'Silver',
        totalSpent: 0,
        ordersCount: 0,
        createdAt: '2026-12-22T00:00:00.000Z'
      },
      deliveryPerson: 'خالد الموزع',
      invoiceNumber: 'F-2026-100',
      date: '2026-12-22',
      lines: [
        { barcode: '6111000222333', productName: 'دقيق ممتاز', qty: 3, unit: 'كرتونة', price: 120 },
        { barcode: '', productName: 'زيت عافية', qty: 5, unit: 'لتر', price: 22 }
      ]
    });

    expect(invoice.supplierId).toBe('sup-1');
    expect(invoice.customerId).toBe('cust-1');
    expect(invoice.deliveryPerson).toBe('خالد الموزع');
    expect(invoice.total).toBe(470);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatchObject({
      invoiceId: 'inv-100',
      barcode: '6111000222333',
      productName: 'دقيق ممتاز',
      qty: 3,
      unit: 'كرتونة',
      price: 120,
      total: 360
    });

    saveNormalizedInvoiceToStorage(invoice, lines);
    const loaded = loadNormalizedInvoicesFromStorage();
    expect(loaded.invoices).toHaveLength(1);
    expect(loaded.invoices[0].id).toBe('inv-100');
    expect(loaded.lines).toHaveLength(2);
    expect(loaded.lines.every((l) => l.invoiceId === 'inv-100')).toBe(true);
  });

  describe('barcode-first and fuzzy anti-duplication rules', () => {
    it('normalizes barcode keys ignoring spaces, dashes, underscores, and case', () => {
      expect(normalizeBarcodeKey('6111 2456-78901')).toBe('6111245678901');
      expect(normalizeBarcodeKey('  6111_2456 78901  ')).toBe('6111245678901');
      expect(normalizeBarcodeKey('ABC-123_x')).toBe('abc123x');
      expect(normalizeBarcodeKey('')).toBe('');
      expect(normalizeBarcodeKey('   ')).toBe('');
    });

    it('normalizes product names ignoring hamza, spaces, and redundant soap/liquid words', () => {
      expect(normalizeProductNameForFuzzy('صابون سائل أوني')).toBe('اوني');
      expect(normalizeProductNameForFuzzy('أوني')).toBe('اوني');
      expect(normalizeProductNameForFuzzy('أَتَايْ سُلْطَان')).toBe('اتاي سلطان');
      expect(normalizeProductNameForFuzzy('صابون سائل')).toBe('صابون سايل');
    });

    it('computes fuzzy similarity > 85% for hamza, space, and noise-word variations', () => {
      expect(FUZZY_DUPLICATE_THRESHOLD_PCT).toBe(85);
      expect(computeProductNameSimilarity('صابون سائل أوني', 'أوني')).toBe(100);
      expect(computeProductNameSimilarity('حليب سنطرال', 'حليبسنطرال')).toBe(100);
      expect(computeProductNameSimilarity('أتاي سلطان', 'اتاي سلطان')).toBe(100);
      expect(computeProductNameSimilarity('مايونيز ستار', 'مايونيزستار')).toBe(100);
      expect(computeProductNameSimilarity('زيت لوسيور', 'سكر سنيدة')).toBeLessThan(85);
    });

    it('Rule 1: barcode match ALWAYS wins even when the invoice name is completely different', () => {
      const catalog = [
        makeProduct({ id: 'p-1', name: 'حليب سنطرال 1L', barcode: '6111245678901' }),
        makeProduct({ id: 'p-2', name: 'صابون سائل أوني', barcode: '6111999888777' })
      ];

      // Barcode matches p-1 even though name closely matches p-2!
      const match = resolveInvoiceProductMatch('6111 2456-78901', 'صابون سائل أوني', catalog);
      expect(match.mode).toBe('barcode_exact');
      if (match.mode === 'barcode_exact') {
        expect(match.product.id).toBe('p-1');
        expect(match.similarity).toBe(100);
        expect(match.nameDiffers).toBe(true);
      }

      // Same name and barcode -> nameDiffers is false
      const exactSame = resolveInvoiceProductMatch('6111245678901', 'حليب سنطرال 1L', catalog);
      expect(exactSame.mode).toBe('barcode_exact');
      if (exactSame.mode === 'barcode_exact') {
        expect(exactSame.product.id).toBe('p-1');
        expect(exactSame.nameDiffers).toBe(false);
      }
    });

    it('Rule 2: fuzzy name match > 85% returns fuzzy_suggestion when barcode is not found', () => {
      const catalog = [
        makeProduct({ id: 'p-10', name: 'أوني', barcode: '6111000000001' }),
        makeProduct({ id: 'p-11', name: 'حليب سنطرال', barcode: '6111000000002' }),
        makeProduct({ id: 'p-12', name: 'أتاي سلطان', barcode: '6111000000003' })
      ];

      const soapMatch = resolveInvoiceProductMatch('', 'صابون سائل اوني', catalog);
      expect(soapMatch.mode).toBe('fuzzy_suggestion');
      if (soapMatch.mode === 'fuzzy_suggestion') {
        expect(soapMatch.product.id).toBe('p-10');
        expect(soapMatch.similarity).toBeGreaterThan(85);
      }

      const spaceMatch = resolveInvoiceProductMatch('9999999999999', 'حليبسنطرال', catalog);
      expect(spaceMatch.mode).toBe('fuzzy_suggestion');
      if (spaceMatch.mode === 'fuzzy_suggestion') {
        expect(spaceMatch.product.id).toBe('p-11');
        expect(spaceMatch.similarity).toBeGreaterThan(85);
      }

      const hamzaMatch = resolveInvoiceProductMatch('', 'اتاي سلطان', catalog);
      expect(hamzaMatch.mode).toBe('fuzzy_suggestion');
      if (hamzaMatch.mode === 'fuzzy_suggestion') {
        expect(hamzaMatch.product.id).toBe('p-12');
        expect(hamzaMatch.similarity).toBeGreaterThan(85);
      }
    });

    it('Rule 3: returns new_product when neither barcode nor >85% fuzzy name matches', () => {
      const catalog = [
        makeProduct({ id: 'p-1', name: 'زيت لوسيور', barcode: '6111245678901' })
      ];

      const fresh = resolveInvoiceProductMatch('6111555666777', 'سكر سنيدة 2kg', catalog);
      expect(fresh.mode).toBe('new_product');

      const freshNoBarcode = resolveInvoiceProductMatch('', 'قهوة أستة', catalog);
      expect(freshNoBarcode.mode).toBe('new_product');
    });
  });
});
