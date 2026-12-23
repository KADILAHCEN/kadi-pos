import { jsPDF } from 'jspdf';
import { Product } from '../types';
import { computeSmartSellPrice, DEFAULT_SELL_MULTIPLIER, sanitizeSellMultiplier } from './invoiceAiMemory';

export function round2(value: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

export interface TimbreAllocatableLine {
  id: string;
  include?: boolean;
  rawName?: string;
  matchedProductId?: string;
  quantity: number;
  unitCost: number;
  sellPrice?: number;
}

export interface TimbreLineAllocation {
  lineId: string;
  isActive: boolean;
  oldBuyPrice: number;
  productShare: number;
  timbrePerUnit: number;
  newBuyPrice: number;
}

export interface DroitTimbreAllocationSummary {
  droitTimbre: number;
  activeProductsCount: number;
  perProductShare: number;
  byLineId: Record<string, TimbreLineAllocation>;
}

/**
 * Splits invoice-level Droit Timbre evenly across active invoice products (N),
 * then divides each product's share by its quantity to obtain the per-unit increase
 * rounded to 2 decimal places (e.g. 0.62 / 2 = 0.31 -> 0.31 / 12 = 0.0258 -> 0.03 DH).
 */
export function computeDroitTimbreAllocation<T extends TimbreAllocatableLine>(
  lines: T[],
  droitTimbreRaw: number
): DroitTimbreAllocationSummary {
  const droitTimbre = Math.max(0, round2(Number(droitTimbreRaw) || 0));

  const isLineActive = (line: T): boolean =>
    line.include !== false &&
    Number(line.quantity) > 0 &&
    (Boolean((line.rawName || '').trim()) || Boolean(line.matchedProductId));

  const activeLines = lines.filter(isLineActive);
  const activeProductsCount = activeLines.length;
  const perProductShareRaw =
    activeProductsCount > 0 && droitTimbre > 0 ? droitTimbre / activeProductsCount : 0;
  const perProductShare = round2(perProductShareRaw);

  const byLineId: Record<string, TimbreLineAllocation> = {};
  for (const line of lines) {
    const active = isLineActive(line);
    const oldBuyPrice = round2(Math.max(0, Number(line.unitCost) || 0));
    if (!active || droitTimbre <= 0) {
      byLineId[line.id] = {
        lineId: line.id,
        isActive: active,
        oldBuyPrice,
        productShare: 0,
        timbrePerUnit: 0,
        newBuyPrice: oldBuyPrice
      };
      continue;
    }

    const qty = Math.max(0.01, Number(line.quantity) || 1);
    const timbrePerUnit = round2(perProductShareRaw / qty);
    const newBuyPrice = round2(oldBuyPrice + timbrePerUnit);

    byLineId[line.id] = {
      lineId: line.id,
      isActive: true,
      oldBuyPrice,
      productShare: perProductShare,
      timbrePerUnit,
      newBuyPrice
    };
  }

  return {
    droitTimbre,
    activeProductsCount,
    perProductShare,
    byLineId
  };
}

export interface Stage2ConfirmationItem {
  lineId: string;
  name: string;
  kind: 'existing' | 'new';
  matchedProductId: string;
  oldStock: number;
  qtyToAdd: number;
  projectedStock: number;
  oldBuyPrice: number;
  timbrePerUnit: number;
  newBuyPrice: number;
  currentSellPrice: number;
  suggestedSellPrice: number;
  sellMultiplier: number;
  isCloseToSellPrice: boolean;
  closePricePromptAr: string | null;
  confirmationPromptAr: string;
}

function formatQtyDisplay(qty: number): string {
  return Number.isInteger(qty) ? String(qty) : String(Number(qty.toFixed(2)));
}

function formatMoneyDisplay(val: number): string {
  return Number.isInteger(val) ? String(val) : val.toFixed(2);
}

/**
 * Checks whether the new buy cost (after Droit Timbre) comes dangerously close to
 * or exceeds the retail sell price (< 10% margin or newBuyPrice >= currentSell * 0.9).
 */
export function isBuyPriceCloseToSellPrice(newBuyPrice: number, sellPrice: number): boolean {
  if (!(newBuyPrice > 0) || !(sellPrice > 0)) return false;
  return newBuyPrice >= sellPrice * 0.9 || sellPrice - newBuyPrice <= 0;
}

/**
 * Builds interactive Stage 2 stock-entry confirmation items & Darija prompts
 * for every active product before touching store inventory.
 */
export function buildStage2ConfirmationItems<T extends TimbreAllocatableLine>(
  lines: T[],
  products: Product[],
  allocationSummary: DroitTimbreAllocationSummary,
  sellMultiplierRaw: number = DEFAULT_SELL_MULTIPLIER
): Stage2ConfirmationItem[] {
  const sellMultiplier = sanitizeSellMultiplier(sellMultiplierRaw);
  const productById = new Map(products.map((p) => [p.id, p]));
  const result: Stage2ConfirmationItem[] = [];

  for (const line of lines) {
    const alloc = allocationSummary.byLineId[line.id];
    if (alloc && !alloc.isActive) continue;
    if (
      line.include === false ||
      !(Number(line.quantity) > 0) ||
      (!(line.rawName || '').trim() && !line.matchedProductId)
    ) {
      continue;
    }

    const existing = line.matchedProductId ? productById.get(line.matchedProductId) : undefined;
    const qtyToAdd = Number(Math.max(0.01, Number(line.quantity) || 1).toFixed(3));
    const oldBuyPrice = alloc ? alloc.oldBuyPrice : round2(Math.max(0, Number(line.unitCost) || 0));
    const timbrePerUnit = alloc ? alloc.timbrePerUnit : 0;
    const newBuyPrice = alloc ? alloc.newBuyPrice : oldBuyPrice;
    const displayName = (existing?.name || line.rawName || '').trim() || 'سلعة';

    if (existing) {
      const oldStock = Math.max(0, Number(existing.stock) || 0);
      const projectedStock = Number((oldStock + qtyToAdd).toFixed(3));
      const currentSellPrice = round2(Math.max(0, Number(line.sellPrice) > 0 ? Number(line.sellPrice) : existing.price));
      const suggestedSellPrice = computeSmartSellPrice(newBuyPrice, sellMultiplier, [
        currentSellPrice
      ]);
      const recommendedWhenClose =
        newBuyPrice > 0
          ? round2(Math.max(suggestedSellPrice, newBuyPrice * sellMultiplier))
          : currentSellPrice;
      const closeToSell = isBuyPriceCloseToSellPrice(newBuyPrice, currentSellPrice);

      result.push({
        lineId: line.id,
        name: displayName,
        kind: 'existing',
        matchedProductId: existing.id,
        oldStock,
        qtyToAdd,
        projectedStock,
        oldBuyPrice,
        timbrePerUnit,
        newBuyPrice,
        currentSellPrice,
        suggestedSellPrice: closeToSell ? recommendedWhenClose : currentSellPrice,
        sellMultiplier,
        isCloseToSellPrice: closeToSell,
        closePricePromptAr: closeToSell
          ? `ثمن الشراء الجديد (${formatMoneyDisplay(newBuyPrice)}) قرب لثمن البيع (${formatMoneyDisplay(currentSellPrice)}) — واش نزيد فثمن البيع لـ ${formatMoneyDisplay(recommendedWhenClose)} ولا نخليه؟`
          : null,
        confirmationPromptAr: `${displayName} كاينة، عندك ${formatQtyDisplay(oldStock)}، غادي نزيد ${formatQtyDisplay(qtyToAdd)} تولي ${formatQtyDisplay(projectedStock)}، واش نأكد؟`
      });
    } else {
      const defaultSuggested = newBuyPrice > 0 ? round2(newBuyPrice * sellMultiplier) : 0;
      const targetSell =
        Number(line.sellPrice) > 0 ? round2(Number(line.sellPrice)) : defaultSuggested;
      const closeToSell = isBuyPriceCloseToSellPrice(newBuyPrice, targetSell);
      const recommendedWhenClose =
        newBuyPrice > 0 ? round2(Math.max(targetSell, newBuyPrice * sellMultiplier)) : targetSell;

      result.push({
        lineId: line.id,
        name: displayName,
        kind: 'new',
        matchedProductId: '',
        oldStock: 0,
        qtyToAdd,
        projectedStock: qtyToAdd,
        oldBuyPrice,
        timbrePerUnit,
        newBuyPrice,
        currentSellPrice: targetSell,
        suggestedSellPrice: defaultSuggested > 0 ? defaultSuggested : targetSell,
        sellMultiplier,
        isCloseToSellPrice: closeToSell,
        closePricePromptAr: closeToSell
          ? `ثمن الشراء الجديد (${formatMoneyDisplay(newBuyPrice)}) قرب لثمن البيع (${formatMoneyDisplay(targetSell)}) — واش نزيد فثمن البيع لـ ${formatMoneyDisplay(recommendedWhenClose)} ولا نخليه؟`
          : null,
        confirmationPromptAr: `${displayName} ما كايناش، واش نزيدها؟ ثمن الشراء ${formatMoneyDisplay(newBuyPrice)}، ثمن البيع المقترح ${formatMoneyDisplay(defaultSuggested > 0 ? defaultSuggested : targetSell)} (هامش ${sellMultiplier})، واش نأكد ولا تبدل الثمن؟`
      });
    }
  }

  return result;
}

export interface InvoicePdfArchiveInput {
  imageDataUrl?: string | null;
  supplierName: string;
  supplierIce?: string;
  supplierPhone?: string;
  invoiceNumber: string;
  invoiceDate: string;
  totalBrut: number;
  tvaAmount: number;
  droitTimbre: number;
  netAPayer: number;
}

function loadImgDims(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        width: Math.max(1, img.naturalWidth || img.width || 800),
        height: Math.max(1, img.naturalHeight || img.height || 1000)
      });
    };
    img.onerror = () => reject(new Error('Image load failed'));
    img.src = dataUrl;
  });
}

/**
 * Generates an archivable A4 PDF Blob containing the scanned supplier invoice image
 * (with clean fallback metadata summary if no raster preview is available) for Google Drive Stage 1 upload.
 */
export async function generateInvoiceArchivePdfBlob(
  input: InvoicePdfArchiveInput
): Promise<Blob> {
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4'
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 24;
  const maxW = pageWidth - margin * 2;
  const maxH = pageHeight - margin * 2 - 42;

  const cleanVendor = (input.supplierName || 'Fournisseur').replace(/[^\x20-\x7E]/g, ' ').trim() || 'Fournisseur';
  const cleanNum = (input.invoiceNumber || '-').replace(/[^\x20-\x7E]/g, '').trim() || '-';
  const cleanDate = (input.invoiceDate || '-').replace(/[^\x20-\x7E]/g, '').trim() || '-';
  const cleanIce = (input.supplierIce || '').replace(/[^0-9]/g, '');

  pdf.setFontSize(10);
  pdf.text(
    `Kadi POS | Facture #${cleanNum} | Date: ${cleanDate}${cleanIce ? ` | ICE: ${cleanIce}` : ''}`,
    margin,
    24
  );
  pdf.setFontSize(9);
  pdf.text(
    `${cleanVendor} | BRUT: ${round2(input.totalBrut).toFixed(2)} | TVA: ${round2(input.tvaAmount).toFixed(2)} | Timbre: ${round2(input.droitTimbre).toFixed(2)} | NET: ${round2(input.netAPayer).toFixed(2)}`,
    margin,
    38
  );

  if (input.imageDataUrl && input.imageDataUrl.startsWith('data:image/')) {
    try {
      const dims = await loadImgDims(input.imageDataUrl);
      const scale = Math.min(maxW / dims.width, maxH / dims.height);
      const drawW = Math.max(40, dims.width * scale);
      const drawH = Math.max(40, dims.height * scale);
      const drawX = margin + (maxW - drawW) / 2;
      const drawY = 50;
      const imgType = input.imageDataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
      pdf.addImage(input.imageDataUrl, imgType, drawX, drawY, drawW, drawH);
    } catch {
      // Summary header already rendered above cleanly
    }
  }

  return pdf.output('blob');
}
