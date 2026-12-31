/**
 * Droit de Timbre (حساب تمبر الفاتورة للسلعة الواحدة)
 * 
 * في الإدخال اليدوي للسلعة، يكتب المستخدم سعر الشراء قبل droit de timbre وعدد السلعة
 * وقيمة droit de timbre، فيقوم التطبيق بقسمة قيمة droit de timbre على العدد وإضافة النتيجة
 * إلى سعر الشراء قبل droit de timbre، ليخرج سعر السلعة الحقيقي بـ droit de timbre،
 * وهذا السعر الحقيقي هو الذي يدخل إلى التطبيق والمخزون ويعتمد في حساب الربح.
 */

export function round2(value: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

export function sanitizePositiveNumber(value: unknown): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? value : 0;
  }
  if (typeof value === 'string') {
    const cleaned = value.replace(/,/g, '.').replace(/[^\d.]/g, '');
    const parsed = parseFloat(cleaned);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }
  return 0;
}

export interface TimbreCalculationInput {
  costBeforeTimbre: number | string;
  quantity: number | string;
  totalTimbre: number | string;
}

export interface TimbreCalculationResult {
  costBeforeTimbre: number;
  quantity: number;
  totalTimbre: number;
  timbrePerUnit: number;
  timbrePerUnitExact: number;
  realCostPrice: number;
  hasTimbre: boolean;
  isValid: boolean;
  breakdownAr: string;
}

/**
 * Computes the real purchase cost with Droit de Timbre:
 * 1. Divides totalTimbre by quantity (timbrePerUnit)
 * 2. Adds timbrePerUnit to costBeforeTimbre
 * 3. Returns the real cost to enter inventory and profit calculations.
 */
export function calculateRealCostWithTimbre(
  input: TimbreCalculationInput
): TimbreCalculationResult {
  const costBefore = round2(sanitizePositiveNumber(input.costBeforeTimbre));
  const qty = sanitizePositiveNumber(input.quantity);
  const totalTimbre = round2(sanitizePositiveNumber(input.totalTimbre));

  if (qty <= 0 || totalTimbre <= 0) {
    return {
      costBeforeTimbre: costBefore,
      quantity: qty,
      totalTimbre,
      timbrePerUnit: 0,
      timbrePerUnitExact: 0,
      realCostPrice: costBefore,
      hasTimbre: false,
      isValid: costBefore > 0,
      breakdownAr: `${costBefore.toFixed(2)} د.م (بدون تمبر)`
    };
  }

  const timbrePerUnitExact = totalTimbre / qty;
  const timbrePerUnit = round2(timbrePerUnitExact);
  const realCostPrice = round2(costBefore + timbrePerUnit);

  const breakdownAr = `${costBefore.toFixed(2)} + (${totalTimbre.toFixed(2)} ÷ ${qty} = ${timbrePerUnit.toFixed(2)}) = ${realCostPrice.toFixed(2)} د.م`;

  return {
    costBeforeTimbre: costBefore,
    quantity: qty,
    totalTimbre,
    timbrePerUnit,
    timbrePerUnitExact,
    realCostPrice,
    hasTimbre: true,
    isValid: true,
    breakdownAr
  };
}
