import { describe, it, expect, vi } from 'vitest';

vi.mock('../../firebase', () => ({
  db: {},
  auth: { currentUser: null },
  OperationType: {
    CREATE: 'create',
    UPDATE: 'update',
    DELETE: 'delete',
    LIST: 'list',
    GET: 'get',
    WRITE: 'write'
  },
  handleFirestoreError: (err: unknown) => {
    throw err instanceof Error ? err : new Error(String(err));
  }
}));

import { Product, SupplierInvoice, SupplierProfile } from '../../types';
import {
  DEFAULT_SELL_MULTIPLIER,
  MAX_AI_ALIASES,
  buildVisionLearningContext,
  computeSmartSellPrice,
  createEmptyInvoiceAiMemory,
  detectAnomalousLinePriceOrQty,
  detectSupplierPriceChanges,
  detectTtcDiscrepancy,
  matchLearnedProductCorrection,
  mergeDuplicateInvoiceLines,
  mergeInvoiceAiMemories,
  normalizeAiMemoryState,
  recognizeSupplier,
  recordProductCorrection,
  recordSupplierInvoiceMemory
} from '../invoiceAiMemory';

const sampleProducts: Product[] = [
  {
    id: 'p-tomato-paste',
    name: 'مطيشة معلبة عيشة 400g',
    nameEn: 'Concentré de Tomate Aicha 400g',
    sku: 'TOM-400',
    barcode: '6111000011112',
    categoryId: 'cat-1',
    price: 15,
    costPrice: 10,
    stock: 12,
    lowStockThreshold: 4,
    unitType: 'piece'
  },
  {
    id: 'p-mayo',
    name: 'ميونيز طوب 200g',
    nameEn: 'Mayonnaise Top 200g',
    sku: 'MAY-200',
    barcode: '6111000022223',
    categoryId: 'cat-1',
    price: 15,
    costPrice: 10,
    stock: 20,
    lowStockThreshold: 5,
    unitType: 'piece'
  },
  {
    id: 'p-tacos',
    name: 'خبز طاكوس 6 قطع',
    nameEn: 'Pain Tacos 6pcs',
    sku: 'TAC-06',
    barcode: '',
    categoryId: 'cat-1',
    price: 15,
    costPrice: 10,
    stock: 8,
    lowStockThreshold: 3,
    unitType: 'piece'
  }
];

describe('invoiceAiMemory - Self-Learning & Intelligent Invoice Processing', () => {
  it('1. learns user corrections ("هادي ماشي مطيشة، هادي مطيشة معلبة") and resolves future scans automatically', () => {
    let mem = createEmptyInvoiceAiMemory();
    mem = recordProductCorrection(mem, {
      rawInvoiceName: 'مطيشة طوماطيش علبة',
      preferredName: 'مطيشة معلبة عيشة 400g',
      targetProductId: 'p-tomato-paste',
      unitType: 'piece',
      correctedBuyPrice: 10
    });

    const exactMatch = matchLearnedProductCorrection('مطيشة طوماطيش علبة', '', mem, sampleProducts);
    expect(exactMatch).not.toBeNull();
    expect(exactMatch?.product?.id).toBe('p-tomato-paste');
    expect(exactMatch?.preferredName).toBe('مطيشة معلبة عيشة 400g');

    // Also verifies normalized Arabic diacritics & alif variations
    const fuzzyMatch = matchLearnedProductCorrection('مَطِيشَة طوماطيش علبة 400g', '', mem, sampleProducts);
    expect(fuzzyMatch).not.toBeNull();
    expect(fuzzyMatch?.product?.id).toBe('p-tomato-paste');
  });

  it('2. recognizes returning suppliers by ICE/phone/name and auto-fills complete address/city/phone metadata', () => {
    let mem = createEmptyInvoiceAiMemory();
    mem = recordSupplierInvoiceMemory(
      mem,
      {
        name: 'شركة التوزيع الأطلسي',
        rawAliasName: 'STE DISTRIB ATLAS SARL',
        ice: '001234567000089',
        phone: '0661223344',
        address: 'الحي الصناعي عين السبع بلوك B',
        city: 'الدار البيضاء'
      },
      [{ productName: 'ميونيز طوب 200g', matchedProductId: 'p-mayo', unitCost: 10 }]
    );

    const recognizedByIce = recognizeSupplier(
      { name: 'ATLAS DISTRIB', ice: '001234567000089' },
      [] as SupplierProfile[],
      [] as SupplierInvoice[],
      mem
    );
    expect(recognizedByIce.recognized).toBe(true);
    expect(recognizedByIce.matchedBy).toBe('ice');
    expect(recognizedByIce.name).toBe('شركة التوزيع الأطلسي');
    expect(recognizedByIce.phone).toBe('0661223344');
    expect(recognizedByIce.address).toContain('عين السبع');
    expect(recognizedByIce.city).toBe('الدار البيضاء');

    const recognizedByAlias = recognizeSupplier(
      { name: 'STE DISTRIB ATLAS SARL' },
      [] as SupplierProfile[],
      [] as SupplierInvoice[],
      mem
    );
    expect(recognizedByAlias.recognized).toBe(true);
    expect(recognizedByAlias.ice).toBe('001234567000089');
  });

  it('2b. detects supplier wholesale price hikes in Darija ("هاد المورد كان كيبيع ليك... دابا دار 12") + suggests 1.5x sell price & cheaper supplier', () => {
    let mem = createEmptyInvoiceAiMemory();
    // Supplier A used to sell mayonnaise at 10 DH
    mem = recordSupplierInvoiceMemory(
      mem,
      { name: 'مورد الأطلس', ice: '001122334455667' },
      [{ productName: 'ميونيز طوب 200g', matchedProductId: 'p-mayo', unitCost: 10 }]
    );
    // Supplier B in memory sells the same mayonnaise at 9.50 DH
    mem = recordSupplierInvoiceMemory(
      mem,
      { name: 'مورد البركة', ice: '009988776655443' },
      [{ productName: 'ميونيز طوب 200g', matchedProductId: 'p-mayo', unitCost: 9.5 }]
    );

    const alerts = detectSupplierPriceChanges(
      [
        {
          id: 'line-1',
          include: true,
          matchedProductId: 'p-mayo',
          rawName: 'ميونيز طوب 200g',
          unitCost: 12,
          sellPrice: 15
        }
      ],
      'مورد الأطلس',
      '001122334455667',
      sampleProducts,
      [],
      mem,
      1.5
    );

    expect(alerts).toHaveLength(1);
    expect(alerts[0].oldBuyPrice).toBe(10);
    expect(alerts[0].newBuyPrice).toBe(12);
    expect(alerts[0].recommendedSellPrice).toBe(18); // 12 * 1.5 = 18
    expect(alerts[0].bestMarketSupplierName).toBe('مورد البركة');
    expect(alerts[0].bestMarketBuyPrice).toBe(9.5);
    expect(alerts[0].alertMessageAr).toContain('10.00');
    expect(alerts[0].alertMessageAr).toContain('12.00');
  });

  it('3. detects TTC mismatch, decimal/high suspect prices ("خبز طاكوس بـ 100 -> 10؟"), and merges duplicate invoice rows', () => {
    const ttcAlert = detectTtcDiscrepancy(95, 100, 0);
    expect(ttcAlert).not.toBeNull();
    expect(ttcAlert?.diff).toBe(5);
    expect(ttcAlert?.promptAr).toContain('5.00');

    const okTtc = detectTtcDiscrepancy(100, 100, 0);
    expect(okTtc).toBeNull();

    const priceAnomaly = detectAnomalousLinePriceOrQty(
      {
        id: 'line-tacos',
        rawName: 'خبز طاكوس 6 قطع',
        quantity: 2,
        unitCost: 100,
        lineTotal: 200
      },
      sampleProducts[2],
      10
    );
    expect(priceAnomaly).not.toBeNull();
    expect(priceAnomaly?.kind).toBe('suspect_price');
    expect(priceAnomaly?.suggestedValue).toBe(10);

    // Duplicate consolidation
    const { merged, mergedCount } = mergeDuplicateInvoiceLines([
      {
        id: 'r1',
        include: true,
        barcode: '6111000022223',
        rawName: 'ميونيز طوب 200g',
        matchedProductId: 'p-mayo',
        quantity: 3,
        unitCost: 10,
        lineTotal: 30,
        sellPrice: 15,
        unitType: 'piece'
      },
      {
        id: 'r2',
        include: true,
        barcode: '6111000022223',
        rawName: 'ميونيز طوب 200g',
        matchedProductId: 'p-mayo',
        quantity: 2,
        unitCost: 10,
        lineTotal: 20,
        sellPrice: 15,
        unitType: 'piece'
      }
    ]);
    expect(mergedCount).toBe(1);
    expect(merged).toHaveLength(1);
    expect(merged[0].quantity).toBe(5);
    expect(merged[0].lineTotal).toBe(50);
  });

  it('4. calculates smart 1.5x sell price, merges cloud+local memories cleanly, and enforces security rule array limits', () => {
    expect(DEFAULT_SELL_MULTIPLIER).toBe(1.5);
    expect(computeSmartSellPrice(10, 1.5)).toBe(15);
    expect(computeSmartSellPrice(20, 1.5)).toBe(30);

    const local = recordProductCorrection(createEmptyInvoiceAiMemory(), {
      rawInvoiceName: 'Lait UHT',
      preferredName: 'حليب سنطرال 1L'
    });
    const cloud = recordProductCorrection(createEmptyInvoiceAiMemory(), {
      rawInvoiceName: 'Tomate Boite',
      preferredName: 'مطيشة معلبة عيشة 400g'
    });

    const merged = mergeInvoiceAiMemories(local, cloud);
    expect(merged.aliases).toHaveLength(2);

    const ctx = buildVisionLearningContext(merged, sampleProducts, []);
    expect(ctx.sellMultiplier).toBe(1.5);
    expect(ctx.aliases.length).toBeGreaterThanOrEqual(2);
    expect(ctx.preferredCatalogNames).toContain('مطيشة معلبة عيشة 400g');

    // Enforce bounded arrays matching firestore.rules
    const hugeRaw = {
      version: 1,
      sellMultiplier: 1.5,
      aliases: Array.from({ length: 400 }, (_, i) => ({
        rawKey: `raw_${i}`,
        rawLabel: `Raw ${i}`,
        preferredName: `Pref ${i}`,
        count: 1,
        updatedAt: i + 1
      })),
      suppliers: [],
      priceHistory: []
    };
    const bounded = normalizeAiMemoryState(hugeRaw);
    expect(bounded.aliases.length).toBeLessThanOrEqual(MAX_AI_ALIASES);
  });
});
