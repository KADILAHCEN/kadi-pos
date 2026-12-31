import { describe, expect, it } from 'vitest';
import type {
  DamageExchangeRecord,
  DamageReversalRecord,
  DamagedGoodsRecord,
  Product
} from '../../types';
import {
  buildDamagedExchangeReport,
  detectDamagedProductAlerts,
  mergeLedgerItemsById,
  summarizeDamageCase,
  validateExchangeInput,
  validateNewDamageInput,
  validateReversalInput
} from '../damagedExchangeLedger';

const makeProduct = (overrides: Partial<Product> = {}): Product => ({
  id: 'prod-1',
  name: 'شاي النسمة 200غ',
  nameEn: 'Tea 200g',
  sku: 'TEA-001',
  barcode: '611100000001',
  categoryId: 'cat-1',
  price: 15,
  costPrice: 10,
  stock: 40,
  lowStockThreshold: 5,
  unitType: 'piece',
  color: '#10B981',
  hasVariants: false,
  ...overrides
});

const makeDamage = (overrides: Partial<DamagedGoodsRecord> = {}): DamagedGoodsRecord => ({
  id: 'dmg_1',
  referenceCode: 'DMG-20261230-1001',
  productId: 'prod-1',
  productName: 'شاي النسمة 200غ',
  sku: 'TEA-001',
  barcode: '611100000001',
  unitType: 'piece',
  quantity: 5,
  unitCostAtDamage: 10,
  totalLossValue: 50,
  reasonCode: 'broken_torn',
  reasonLabel: 'كسر / تمزق العبوة',
  damageDate: '2026-12-30',
  previousStock: 40,
  newStock: 35,
  actor: 'المدير',
  createdAt: '2026-12-30T10:00:00.000Z',
  updatedAt: 1000,
  ...overrides
});

const makeReversal = (overrides: Partial<DamageReversalRecord> = {}): DamageReversalRecord => ({
  id: 'drev_1',
  damageRecordId: 'dmg_1',
  damageReferenceCode: 'DMG-20261230-1001',
  productId: 'prod-1',
  productName: 'شاي النسمة 200غ',
  quantity: 2,
  unitCostAtDamage: 10,
  reversedLossValue: 20,
  reason: 'تبين أن علبتين سليمتان',
  reversalDate: '2026-12-30',
  previousStock: 35,
  newStock: 37,
  actor: 'المدير',
  createdAt: '2026-12-30T11:00:00.000Z',
  updatedAt: 2000,
  ...overrides
});

const makeExchange = (overrides: Partial<DamageExchangeRecord> = {}): DamageExchangeRecord => ({
  id: 'dex_1',
  damageRecordId: 'dmg_1',
  damageReferenceCode: 'DMG-20261230-1001',
  originalProductId: 'prod-1',
  originalProductName: 'شاي النسمة 200غ',
  replacementProductId: 'prod-1',
  replacementProductName: 'شاي النسمة 200غ',
  replacementSku: 'TEA-001',
  replacementUnitType: 'piece',
  isDifferentProduct: false,
  quantity: 3,
  unitPrice: 10,
  totalValue: 30,
  supplierOrSource: 'موزع الشاي بالدار البيضاء',
  entryDate: '2026-12-30',
  previousStock: 35,
  newStock: 38,
  actor: 'المدير',
  createdAt: '2026-12-30T12:00:00.000Z',
  updatedAt: 3000,
  ...overrides
});

describe('damagedExchangeLedger', () => {
  it('validates new damage input against stock, quantity > 0, reason, and date', () => {
    const product = makeProduct({ stock: 10, costPrice: 12 });

    expect(
      validateNewDamageInput({
        product: undefined,
        quantity: 2,
        reasonLabel: 'انتهاء الصلاحية',
        damageDate: '2026-12-30'
      }).valid
    ).toBe(false);

    expect(
      validateNewDamageInput({
        product,
        quantity: 0,
        reasonLabel: 'انتهاء الصلاحية',
        damageDate: '2026-12-30'
      }).valid
    ).toBe(false);

    expect(
      validateNewDamageInput({
        product,
        quantity: 12,
        reasonLabel: 'انتهاء الصلاحية',
        damageDate: '2026-12-30'
      }).valid
    ).toBe(false);

    expect(
      validateNewDamageInput({
        product,
        quantity: 4,
        reasonLabel: '',
        damageDate: '2026-12-30'
      }).valid
    ).toBe(false);

    expect(
      validateNewDamageInput({
        product,
        quantity: 4,
        reasonLabel: 'انتهاء الصلاحية',
        damageDate: '2026-12-30'
      }).valid
    ).toBe(true);
  });

  it('prevents over-reversal and keeps original record immutable while lowering effective loss', () => {
    const damage = makeDamage({ quantity: 5, unitCostAtDamage: 10, totalLossValue: 50 });
    const rev1 = makeReversal({ quantity: 2, reversedLossValue: 20 });

    const invalidOver = validateReversalInput({
      record: damage,
      existingReversals: [rev1],
      reverseQty: 4,
      reason: 'خطأ في الإدخال',
      reversalDate: '2026-12-30'
    });
    expect(invalidOver.valid).toBe(false);

    const summaryPartialRev = summarizeDamageCase(damage, [rev1], []);
    expect(summaryPartialRev.originalQty).toBe(5);
    expect(summaryPartialRev.reversedQty).toBe(2);
    expect(summaryPartialRev.effectiveDamagedQty).toBe(3);
    expect(summaryPartialRev.grossLossValue).toBe(30); // Strictly at costPrice 10 * 3
    expect(summaryPartialRev.netOutcomeType).toBe('loss');
    expect(summaryPartialRev.netFinancialDiff).toBe(-30);
    expect(summaryPartialRev.remainingReversibleQty).toBe(3);

    const rev2 = makeReversal({ id: 'drev_2', quantity: 3, reversedLossValue: 30, updatedAt: 2500 });
    const summaryFullRev = summarizeDamageCase(damage, [rev1, rev2], []);
    expect(summaryFullRev.effectiveDamagedQty).toBe(0);
    expect(summaryFullRev.grossLossValue).toBe(0);
    expect(summaryFullRev.exchangeStatus).toBe('reversed');
    expect(summaryFullRev.netOutcomeType).toBe('break_even');
  });

  it('computes partial, full, and cross-product profit/loss diffs accurately', () => {
    const damage = makeDamage({ quantity: 10, unitCostAtDamage: 10, totalLossValue: 100 });

    // Partial exchange: 4 units @ 10 = 40 -> -6 qty diff, -60 net loss
    const exPartial = makeExchange({ quantity: 4, unitPrice: 10, totalValue: 40 });
    const s1 = summarizeDamageCase(damage, [], [exPartial]);
    expect(s1.exchangeStatus).toBe('partial');
    expect(s1.qtyDifference).toBe(-6);
    expect(s1.netFinancialDiff).toBe(-60);
    expect(s1.netOutcomeType).toBe('loss');

    // Second partial + different product @ 14 MAD (6 * 14 = 84) -> total 124 vs 100 loss => +24 net profit!
    const exCrossProfit = makeExchange({
      id: 'dex_2',
      replacementProductId: 'prod-2',
      replacementProductName: 'قهوة أرابيكا',
      isDifferentProduct: true,
      quantity: 6,
      unitPrice: 14,
      totalValue: 84,
      updatedAt: 4000
    });
    const s2 = summarizeDamageCase(damage, [], [exPartial, exCrossProfit]);
    expect(s2.hasCrossProductExchange).toBe(true);
    expect(s2.totalExchangedQty).toBe(10);
    expect(s2.totalExchangedValue).toBe(124);
    expect(s2.qtyDifference).toBe(0);
    expect(s2.netFinancialDiff).toBe(24);
    expect(s2.netOutcomeType).toBe('profit');
    expect(s2.exchangeStatus).toBe('surplus');
  });

  it('blocks exchanges linked to a fully reversed damage record and requires supplier source', () => {
    const damage = makeDamage({ quantity: 3, unitCostAtDamage: 10, totalLossValue: 30 });
    const fullRev = makeReversal({ quantity: 3, reversedLossValue: 30 });
    const replacement = makeProduct({ id: 'prod-2', name: 'بديل' });

    const resReversed = validateExchangeInput({
      damageRecord: damage,
      existingReversals: [fullRev],
      replacementProduct: replacement,
      quantity: 1,
      unitPrice: 10,
      supplierOrSource: 'المورد',
      entryDate: '2026-12-30'
    });
    expect(resReversed.valid).toBe(false);

    const resNoSupplier = validateExchangeInput({
      damageRecord: damage,
      existingReversals: [],
      replacementProduct: replacement,
      quantity: 1,
      unitPrice: 10,
      supplierOrSource: '  ',
      entryDate: '2026-12-30'
    });
    expect(resNoSupplier.valid).toBe(false);
  });

  it('generates daily and monthly reports with reasons breakdown and net final result', () => {
    const d1 = makeDamage({
      id: 'dmg_d1',
      damageDate: '2026-12-30',
      quantity: 5,
      unitCostAtDamage: 10,
      totalLossValue: 50,
      reasonCode: 'expired',
      reasonLabel: 'انتهاء الصلاحية'
    });
    const d2 = makeDamage({
      id: 'dmg_d2',
      productId: 'prod-2',
      productName: 'حليب 1 لتر',
      damageDate: '2026-12-15',
      quantity: 4,
      unitCostAtDamage: 8,
      totalLossValue: 32,
      reasonCode: 'broken_torn',
      reasonLabel: 'كسر / تمزق العبوة'
    });
    const ex1 = makeExchange({
      id: 'dex_d1',
      damageRecordId: 'dmg_d1',
      entryDate: '2026-12-30',
      quantity: 5,
      unitPrice: 11,
      totalValue: 55
    });

    const dailyReport = buildDamagedExchangeReport([d1, d2], [], [ex1], {
      mode: 'daily',
      dateYmd: '2026-12-30'
    });
    expect(dailyReport.damagedCases).toHaveLength(1);
    expect(dailyReport.totalDamagedQty).toBe(5);
    expect(dailyReport.totalGrossLossValue).toBe(50);
    expect(dailyReport.totalExchangedQty).toBe(5);
    expect(dailyReport.totalExchangedValue).toBe(55);
    expect(dailyReport.netFinalDiff).toBe(5);
    expect(dailyReport.netOutcomeType).toBe('profit');

    const monthlyReport = buildDamagedExchangeReport([d1, d2], [], [ex1], {
      mode: 'monthly',
      monthYm: '2026-12'
    });
    expect(monthlyReport.damagedCases).toHaveLength(2);
    expect(monthlyReport.totalDamagedQty).toBe(9);
    expect(monthlyReport.totalGrossLossValue).toBe(82);
    expect(monthlyReport.totalExchangedValue).toBe(55);
    expect(monthlyReport.netFinalDiff).toBe(-27);
    expect(monthlyReport.netOutcomeType).toBe('loss');
    expect(monthlyReport.reasonBreakdown).toHaveLength(2);
    expect(monthlyReport.reasonBreakdown[0].reasonCode).toBe('expired');
  });

  it('triggers repeated damage and stock-% alerts while ignoring fully reversed cases', () => {
    const prodRepeated = makeProduct({ id: 'p-repeat', name: 'بسكويت', stock: 98 });
    const prodHighPct = makeProduct({ id: 'p-pct', name: 'عصير', stock: 15 });
    const prodReversedOnly = makeProduct({ id: 'p-rev', name: 'زيت', stock: 20 });

    const records: DamagedGoodsRecord[] = [
      makeDamage({ id: 'r1', productId: 'p-repeat', productName: 'بسكويت', quantity: 1, unitCostAtDamage: 5, totalLossValue: 5 }),
      makeDamage({ id: 'r2', productId: 'p-repeat', productName: 'بسكويت', quantity: 1, unitCostAtDamage: 5, totalLossValue: 5 }),
      makeDamage({ id: 'r3', productId: 'p-pct', productName: 'عصير', quantity: 5, unitCostAtDamage: 8, totalLossValue: 40 }),
      makeDamage({ id: 'r4', productId: 'p-rev', productName: 'زيت', quantity: 10, unitCostAtDamage: 20, totalLossValue: 200 })
    ];
    const reversals: DamageReversalRecord[] = [
      makeReversal({ id: 'rev-r4', damageRecordId: 'r4', productId: 'p-rev', quantity: 10, reversedLossValue: 200 })
    ];

    const alerts = detectDamagedProductAlerts(
      records,
      reversals,
      [],
      [prodRepeated, prodHighPct, prodReversedOnly],
      { minRepeatCount: 2, maxStockPercent: 10 }
    );

    expect(alerts.find((a) => a.productId === 'p-rev')).toBeUndefined();

    const repAlert = alerts.find((a) => a.productId === 'p-repeat');
    expect(repAlert).toBeDefined();
    expect(repAlert?.isRepeated).toBe(true);
    expect(repAlert?.exceedsStockPercent).toBe(false); // 2 / (98 + 2) = 2% < 10%

    const pctAlert = alerts.find((a) => a.productId === 'p-pct');
    expect(pctAlert).toBeDefined();
    expect(pctAlert?.isRepeated).toBe(false);
    expect(pctAlert?.exceedsStockPercent).toBe(true); // 5 / (15 + 5) = 25% >= 10%
    expect(pctAlert?.severity).toBe('critical');
  });

  it('merges local and remote ledger entries non-destructively by id', () => {
    const local = [makeDamage({ id: 'dmg_1', updatedAt: 100 })];
    const remote = [
      makeDamage({ id: 'dmg_1', updatedAt: 50 }),
      makeDamage({ id: 'dmg_2', updatedAt: 200 })
    ];
    const merged = mergeLedgerItemsById(local, remote);
    expect(merged).toHaveLength(2);
    expect(merged.find((m) => m.id === 'dmg_1')?.updatedAt).toBe(100);
  });
});
