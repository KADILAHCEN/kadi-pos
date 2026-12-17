import { Customer, Product, StoreSettings } from '../types';
import { calculateHawlStatus, type HawlStatusSummary } from './hijriHawl';

export const GOLD_NISAB_GRAMS = 85;
export const SILVER_NISAB_GRAMS = 595;

export interface ZakatSummary {
  nisabType?: 'gold' | 'silver';
  goldPricePerGram: number;
  silverPricePerGram?: number;
  activeMetalPricePerGram?: number;
  nisabGrams: number;
  nisabValue: number;
  valuationBasis: 'cost' | 'retail';
  includeReceivables: boolean;
  inventoryCostValue: number;
  inventoryRetailValue: number;
  selectedInventoryValue: number;
  totalUnits: number;
  receivablesTotal: number;
  cashOnHand: number;
  payableDebts: number;
  grossZakatableAssets: number;
  zakatableBase: number;
  hasReachedNisab: boolean;
  excessOverNisab: number;
  remainingToNisab: number;
  nisabProgressPct: number;
  zakatRate: number; // 0.025 (2.5%)
  zakatDue: number;
  monthlyReserve: number;
  hawl?: HawlStatusSummary;
  isHawlComplete?: boolean;
  isZakatDueNow?: boolean;
}

export function calculateTradeZakatSummary(
  products: Product[],
  customers: Customer[],
  settings: StoreSettings,
  referenceDate?: Date
): ZakatSummary {
  const nisabType: 'gold' | 'silver' = settings.zakatNisabType === 'silver' ? 'silver' : 'gold';
  const nisabGrams = nisabType === 'silver' ? SILVER_NISAB_GRAMS : GOLD_NISAB_GRAMS;
  const zakatRate = 0.025;
  const goldPricePerGram = Math.max(0, Number(settings.goldPricePerGram ?? 750));
  const silverPricePerGram = Math.max(0, Number(settings.silverPricePerGram ?? 12));
  const activeMetalPricePerGram =
    nisabType === 'silver' ? silverPricePerGram : goldPricePerGram;
  const nisabValue = Number((activeMetalPricePerGram * nisabGrams).toFixed(2));
  const valuationBasis: 'cost' | 'retail' = settings.zakatValuationBasis || 'cost';
  const includeReceivables = settings.zakatIncludeReceivables ?? true;

  let inventoryCostValue = 0;
  let inventoryRetailValue = 0;
  let totalUnits = 0;

  products.forEach((p) => {
    const qty = Math.max(0, p.stock || 0);
    totalUnits += qty;
    inventoryCostValue += qty * (p.costPrice || 0);
    inventoryRetailValue += qty * (p.price || 0);
  });

  inventoryCostValue = Number(inventoryCostValue.toFixed(2));
  inventoryRetailValue = Number(inventoryRetailValue.toFixed(2));

  const selectedInventoryValue =
    valuationBasis === 'retail' ? inventoryRetailValue : inventoryCostValue;

  const receivablesTotal = Number(
    customers
      .reduce((sum, c) => sum + (c.balance > 0 ? c.balance : 0), 0)
      .toFixed(2)
  );

  const cashOnHand = Math.max(0, Number(settings.zakatCashOnHand ?? 5000));
  const payableDebts = Math.max(0, Number(settings.zakatPayableDebts ?? 0));

  const grossZakatableAssets = Number(
    (
      selectedInventoryValue +
      (includeReceivables ? receivablesTotal : 0) +
      cashOnHand
    ).toFixed(2)
  );

  const zakatableBase = Math.max(
    0,
    Number((grossZakatableAssets - payableDebts).toFixed(2))
  );

  const hasReachedNisab = nisabValue > 0 && zakatableBase >= nisabValue;
  const excessOverNisab = hasReachedNisab
    ? Number((zakatableBase - nisabValue).toFixed(2))
    : 0;
  const remainingToNisab =
    !hasReachedNisab && nisabValue > 0
      ? Number((nisabValue - zakatableBase).toFixed(2))
      : 0;
  const nisabProgressPct =
    nisabValue > 0
      ? Math.min(100, Number(((zakatableBase / nisabValue) * 100).toFixed(1)))
      : 0;

  const hawl = calculateHawlStatus({
    startHijri: settings.zakatHawlStartHijri,
    startIso: settings.zakatHawlStartDate,
    referenceDate
  });
  const isHawlComplete = hawl.isHawlComplete;
  const isZakatDueNow = hasReachedNisab && isHawlComplete;

  // Automatic 2.5% calculation strictly triggered when BOTH Hawl (354 days) is complete AND Nisab is reached/exceeded
  const zakatDue = isZakatDueNow
    ? Number((zakatableBase * zakatRate).toFixed(2))
    : 0;
  const monthlyReserve = Number((zakatDue / 12).toFixed(2));

  return {
    nisabType,
    goldPricePerGram,
    silverPricePerGram,
    activeMetalPricePerGram,
    nisabGrams,
    nisabValue,
    valuationBasis,
    includeReceivables,
    inventoryCostValue,
    inventoryRetailValue,
    selectedInventoryValue,
    totalUnits,
    receivablesTotal,
    cashOnHand,
    payableDebts,
    grossZakatableAssets,
    zakatableBase,
    hasReachedNisab,
    excessOverNisab,
    remainingToNisab,
    nisabProgressPct,
    zakatRate,
    zakatDue,
    monthlyReserve,
    hawl,
    isHawlComplete,
    isZakatDueNow
  };
}
