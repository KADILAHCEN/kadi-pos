import {
  Customer,
  GeminiSmartInvoiceResult,
  Invoice,
  InvoiceLine,
  Product,
  SmartInvoiceUnit,
  Supplier,
  SupplierProfile,
  UnitType
} from '../types';
import {
  detectPersonNameInItem,
  isEmptyOrPlaceholderItemName
} from './invoiceImportParser';
import { normalizeInvoiceToken } from './invoiceAiMemory';
import { safeLocalStorageGet, safeLocalStorageSet } from './storage';

export const SMART_INVOICE_UNITS: SmartInvoiceUnit[] = ['كرتونة', 'حبات', 'كيلو', 'لتر'];

export const NORMALIZED_INVOICES_KEY = 'kadi_pos_normalized_invoices_v1';
export const NORMALIZED_INVOICE_LINES_KEY = 'kadi_pos_normalized_invoice_lines_v1';

/**
 * Normalizes any Arabic / French / Darija / English unit string into one of:
 * 'كرتونة' | 'حبات' | 'كيلو' | 'لتر'
 */
export function normalizeSmartUnit(raw?: string | null): SmartInvoiceUnit {
  const s = normalizeInvoiceToken(raw || '');
  if (!s) return 'حبات';
  if (/(?:كرتون|كرتونه|كرطون|كرطونه|صندوق|علبه كبيره|carton|crt|ctn|caisse|box|pack|fardeau)/i.test(s)) {
    return 'كرتونة';
  }
  if (/(?:كيلو|كلغ|كغ|كيلوغرام|kg|kgs|kilo|kilos)/i.test(s)) {
    return 'كيلو';
  }
  if (/(?:لتر|ليتر|ltr|lt|litre|litres|liter|liters)/i.test(s) || /(?:^|\s)l(?:\s|$)/i.test(s)) {
    return 'لتر';
  }
  return 'حبات';
}

export function smartUnitToPosUnitType(unit: SmartInvoiceUnit): UnitType {
  if (unit === 'كرتونة') return 'box';
  if (unit === 'كيلو') return 'kg';
  if (unit === 'لتر') return 'liter';
  return 'piece';
}

export function posUnitTypeToSmartUnit(unitType?: UnitType): SmartInvoiceUnit {
  if (unitType === 'box') return 'كرتونة';
  if (unitType === 'kg') return 'كيلو';
  if (unitType === 'liter') return 'لتر';
  return 'حبات';
}

/**
 * Extracts a long numeric barcode (8-14 digits) if embedded next to a product name.
 */
export function extractBarcodeFromText(raw: string): { barcode: string; cleanedText: string } {
  const text = String(raw || '').trim();
  const match = text.match(/(?:^|[\s|;,\-])(\d{8,14})(?=[\s|;,\-]|$)/);
  if (!match) {
    return { barcode: '', cleanedText: text };
  }
  const barcode = match[1];
  const cleanedText = text
    .replace(barcode, ' ')
    .replace(/^[\s\-–—|:;,]+|[\s\-–—|:;,]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return { barcode, cleanedText };
}

export function sanitizeSmartBarcode(raw?: string | null): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length >= 6 && digits.length <= 18) return digits;
  return '';
}

export function cleanDeliveryPersonName(raw?: string | null): string {
  return String(raw || '')
    .replace(/^(?:الموزع|عميل\s+التوصيل|عامل\s+التوصيل|السائق|السائقة|livreur|chauffeur|delivery(?:\s+person)?|driver)\s*[:\-–—]?\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
}

export function cleanPartyName(raw?: string | null): string {
  return String(raw || '')
    .replace(/^(?:الشركة|الشركه|المورد|الموردة|الزبون|الزبونة|العميل|العميلة|الاسم|السيد|السيدة|client|clt|customer|fournisseur|frns|supplier|soci[eé]t[eé]|ste)\s*[:\-–—]?\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
}

export interface SmartLineValidationResult {
  isValid: boolean;
  error?: string;
}

/**
 * Strict universal validation rule for every invoice line:
 * - productName cannot be empty, placeholder, or pure digits
 * - productName cannot match supplierName, customerName, or deliveryPerson
 * - productName cannot be a person's name (unless exact match in existing catalog)
 */
export function validateSmartInvoiceLine(
  line: { productName: string; qty: number; price: number },
  context: {
    supplierName?: string;
    customerName?: string;
    deliveryPerson?: string;
    knownCustomerNames?: string[];
    knownSupplierNames?: string[];
    catalogProductNames?: string[];
  }
): SmartLineValidationResult {
  const name = String(line.productName || '').trim();

  if (isEmptyOrPlaceholderItemName(name)) {
    return {
      isValid: false,
      error: 'اسم المنتوج فارغ أو غير صالح — اكتب الاسم الصحيح أو احذف السطر.'
    };
  }

  const normName = normalizeInvoiceToken(name);

  // Explicit guard against deliveryPerson
  const normDelivery = normalizeInvoiceToken(context.deliveryPerson);
  if (
    normDelivery &&
    normDelivery.length >= 2 &&
    (normName === normDelivery ||
      (normDelivery.length >= 4 && normName.includes(normDelivery)) ||
      (normName.length >= 4 && normDelivery.includes(normName)))
  ) {
    return {
      isValid: false,
      error: `لا يمكن حفظ اسم عميل التوصيل "${context.deliveryPerson?.trim()}" كمنتوج.`
    };
  }

  // Explicit guard against supplierName
  const normSupplier = normalizeInvoiceToken(context.supplierName);
  if (
    normSupplier &&
    normSupplier.length >= 2 &&
    (normName === normSupplier ||
      (normSupplier.length >= 4 && normName.includes(normSupplier)))
  ) {
    return {
      isValid: false,
      error: `لا يمكن حفظ اسم المورد "${context.supplierName?.trim()}" داخل اسم المنتوج.`
    };
  }

  // Explicit guard against customerName
  const normCustomer = normalizeInvoiceToken(context.customerName);
  if (
    normCustomer &&
    normCustomer.length >= 2 &&
    (normName === normCustomer ||
      (normCustomer.length >= 4 && normName.includes(normCustomer)))
  ) {
    return {
      isValid: false,
      error: `لا يمكن حفظ اسم الزبون "${context.customerName?.trim()}" داخل اسم المنتوج.`
    };
  }

  // General person-name detector (known customers/suppliers + honorifics + personal name heuristics)
  const personCheck = detectPersonNameInItem(name, {
    knownCustomerNames: context.knownCustomerNames,
    knownSupplierNames: context.knownSupplierNames,
    catalogProductNames: context.catalogProductNames
  });
  if (personCheck.isPerson) {
    return {
      isValid: false,
      error: personCheck.reason || `حقل المنتوج "${name}" يبدو كاسم شخص — صحّحه أو احذف السطر.`
    };
  }

  if (!Number.isFinite(line.qty) || line.qty <= 0) {
    return {
      isValid: false,
      error: 'الكمية يجب أن تكون أكبر من 0.'
    };
  }

  if (!Number.isFinite(line.price) || line.price < 0) {
    return {
      isValid: false,
      error: 'السعر يجب أن يكون رقماً صحيحاً (>= 0).'
    };
  }

  return { isValid: true };
}

/**
 * Sanitizes raw Gemini Vision JSON output enforcing strict separation between:
 * supplierName, customerName, deliveryPerson, and product items.
 */
export function sanitizeGeminiSmartInvoiceResult(
  raw: Omit<Partial<GeminiSmartInvoiceResult>, 'items'> & {
    items?: Array<Record<string, unknown>>;
  },
  knownContext: {
    knownCustomerNames?: string[];
    knownSupplierNames?: string[];
    catalogProductNames?: string[];
  } = {}
): GeminiSmartInvoiceResult {
  const deliveryPerson = cleanDeliveryPersonName(
    typeof raw.deliveryPerson === 'string' ? raw.deliveryPerson : ''
  );
  let supplierName = cleanPartyName(
    typeof raw.supplierName === 'string' ? raw.supplierName : ''
  );
  const customerName = cleanPartyName(
    typeof raw.customerName === 'string' ? raw.customerName : ''
  );

  // Delivery person must NEVER be saved as supplier
  if (
    supplierName &&
    deliveryPerson &&
    normalizeInvoiceToken(supplierName) === normalizeInvoiceToken(deliveryPerson)
  ) {
    supplierName = '';
  }

  const invoiceNumber = String(raw.invoiceNumber || '').trim().slice(0, 64);
  const rawDate = String(raw.date || '').trim();
  const dateMatch = rawDate.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  const date = dateMatch ? `${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}` : '';

  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const items = rawItems
    .map((it) => {
      let barcode = sanitizeSmartBarcode(String(it?.barcode ?? ''));
      let productName = String(it?.productName ?? it?.name ?? '').trim();

      if (!barcode && productName) {
        const extracted = extractBarcodeFromText(productName);
        if (extracted.barcode) {
          barcode = extracted.barcode;
          productName = extracted.cleanedText;
        }
      }

      const qtyRaw = Number(it?.qty ?? it?.quantity);
      const qty = Number.isFinite(qtyRaw) && qtyRaw > 0 ? Number(qtyRaw.toFixed(3)) : 1;

      const priceRaw = Number(it?.priceWithVAT ?? it?.price ?? it?.unitPrice);
      let priceWithVAT = Number.isFinite(priceRaw) && priceRaw >= 0 ? priceRaw : 0;
      const totalRaw = Number(it?.total);
      if (priceWithVAT === 0 && Number.isFinite(totalRaw) && totalRaw > 0 && qty > 0) {
        priceWithVAT = totalRaw / qty;
      }

      const unit = normalizeSmartUnit(String(it?.unit ?? 'حبات'));
      return {
        barcode,
        productName: productName.slice(0, 180),
        qty,
        unit,
        priceWithVAT: Number(priceWithVAT.toFixed(2))
      };
    })
    .filter((it) => {
      if (isEmptyOrPlaceholderItemName(it.productName)) return false;
      const check = validateSmartInvoiceLine(
        { productName: it.productName, qty: it.qty, price: it.priceWithVAT },
        {
          supplierName,
          customerName,
          deliveryPerson,
          knownCustomerNames: knownContext.knownCustomerNames,
          knownSupplierNames: knownContext.knownSupplierNames,
          catalogProductNames: knownContext.catalogProductNames
        }
      );
      return check.isValid;
    });

  return {
    supplierName,
    customerName,
    deliveryPerson,
    invoiceNumber,
    date,
    items
  };
}

const FUZZY_NOISE_WORDS = new Set([
  'صابون',
  'سائل',
  'سايل',
  'مسحوق',
  'منتوج',
  'منتج',
  'سلعه',
  'الاصلي',
  'اصلي',
  'جديد',
  'عادي',
  'نوع',
  'ماركه',
  'علبه',
  'قنينه',
  'قرعه',
  'كيس',
  'باكي',
  'savon',
  'liquide',
  'produit',
  'original',
  'nouveau'
]);

/**
 * Normalizes product name for fuzzy deduplication:
 * - ignores hamza/alif variants, tashkeel, tatweel, ة/ه, ى/ي, ؤ/و, ئ/ي
 * - removes punctuation and redundant filler words like "صابون" / "سائل"
 *   (only if meaningful core tokens remain)
 */
export function normalizeProductNameForFuzzy(raw?: string | null): string {
  const base = String(raw || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!base) return '';

  const tokens = base.split(' ').filter(Boolean);
  const stripped = tokens.filter((tok) => {
    const bare = tok.startsWith('ال') && tok.length > 3 ? tok.slice(2) : tok;
    return !FUZZY_NOISE_WORDS.has(tok) && !FUZZY_NOISE_WORDS.has(bare);
  });

  // Only strip noise words if at least one core token remains
  return (stripped.length > 0 ? stripped : tokens).join(' ');
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[n];
}

function stringSimilarityPct(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 100;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 0;
  const dist = levenshteinDistance(a, b);
  return ((maxLen - dist) / maxLen) * 100;
}

/**
 * Computes fuzzy similarity percentage (0..100) ignoring hamza, spaces,
 * word order, and redundant words like "صابون" / "سائل".
 */
export function computeProductNameSimilarity(nameA: string, nameB: string): number {
  const normA = normalizeProductNameForFuzzy(nameA);
  const normB = normalizeProductNameForFuzzy(nameB);
  if (!normA || !normB) return 0;

  const compactA = normA.replace(/\s+/g, '');
  const compactB = normB.replace(/\s+/g, '');
  if (compactA.length < 3 || compactB.length < 3) {
    return compactA === compactB ? 100 : 0;
  }

  const compactScore = stringSimilarityPct(compactA, compactB);

  const sortedA = normA.split(' ').filter(Boolean).sort().join('');
  const sortedB = normB.split(' ').filter(Boolean).sort().join('');
  const sortedScore = stringSimilarityPct(sortedA, sortedB);

  return Math.max(compactScore, sortedScore);
}

export const FUZZY_DUPLICATE_THRESHOLD_PCT = 85;

export type InvoiceProductMatchResolution =
  | {
      mode: 'barcode_exact';
      product: Product;
      similarity: 100;
      nameDiffers: boolean;
    }
  | {
      mode: 'fuzzy_suggestion';
      product: Product;
      similarity: number;
    }
  | {
      mode: 'new_product';
    };

/**
 * Normalizes a barcode key strictly for uniqueness checks across products.
 * Strips spaces/dashes/underscores and lowercases.
 */
export function normalizeBarcodeKey(barcode?: string | null): string {
  const raw = String(barcode || '').trim();
  if (!raw) return '';
  return raw.replace(/[\s\-_]+/g, '').toLowerCase();
}

/**
 * Strict 3-step anti-duplication rule for every imported invoice line:
 * 1. Barcode FIRST: if barcode matches an existing product, ALWAYS reuse it
 *    (even if the invoice name is completely different). Never create a duplicate.
 * 2. Fuzzy name (> 85%): if no barcode match, look for similar existing product
 *    name (ignoring hamza, spaces, redundant "صابون"/"سائل"). Ask the user
 *    "هل هذه نفس السلعة؟" instead of auto-creating.
 * 3. Otherwise: safe to create a new product with barcode + name.
 */
export function resolveInvoiceProductMatch(
  barcode: string,
  productName: string,
  products: Product[]
): InvoiceProductMatchResolution {
  const barcodeKey = normalizeBarcodeKey(barcode);

  // Rule 1: Barcode is the SINGLE source of truth
  if (barcodeKey) {
    const byBarcode = products.find(
      (p) => normalizeBarcodeKey(p.barcode) === barcodeKey
    );
    if (byBarcode) {
      const normExisting = normalizeInvoiceToken(byBarcode.name);
      const normIncoming = normalizeInvoiceToken(productName);
      return {
        mode: 'barcode_exact',
        product: byBarcode,
        similarity: 100,
        nameDiffers: Boolean(normIncoming && normExisting && normExisting !== normIncoming)
      };
    }
  }

  // Rule 2: Fuzzy name match (> 85%) ONLY when barcode is not found
  const cleanIncomingName = String(productName || '').trim();
  if (cleanIncomingName.length >= 2) {
    let bestProduct: Product | undefined;
    let bestScore = 0;

    for (const prod of products) {
      const scorePrimary = computeProductNameSimilarity(cleanIncomingName, prod.name);
      const scoreSecondary = prod.nameEn
        ? computeProductNameSimilarity(cleanIncomingName, prod.nameEn)
        : 0;
      const bestForProd = Math.max(scorePrimary, scoreSecondary);
      if (bestForProd > bestScore) {
        bestScore = bestForProd;
        bestProduct = prod;
      }
    }

    if (bestProduct && bestScore > FUZZY_DUPLICATE_THRESHOLD_PCT) {
      return {
        mode: 'fuzzy_suggestion',
        product: bestProduct,
        similarity: Math.round(bestScore)
      };
    }
  }

  // Rule 3: Truly new product
  return { mode: 'new_product' };
}

/**
 * Matches a product in the catalog by barcode FIRST, then exact normalized name.
 */
export function matchCatalogProductStrict(
  barcode: string,
  productName: string,
  products: Product[]
): Product | undefined {
  const barcodeKey = normalizeBarcodeKey(barcode);
  if (barcodeKey) {
    const byBarcode = products.find(
      (p) => normalizeBarcodeKey(p.barcode) === barcodeKey
    );
    if (byBarcode) return byBarcode;
  }

  const normName = normalizeInvoiceToken(productName);
  if (!normName || normName.length < 2) return undefined;

  return products.find(
    (p) =>
      normalizeInvoiceToken(p.name) === normName ||
      (p.nameEn && normalizeInvoiceToken(p.nameEn) === normName)
  );
}

/**
 * Matches an existing supplier in directory by normalized name.
 */
export function matchExistingSupplier(
  supplierName: string,
  suppliers: SupplierProfile[]
): SupplierProfile | undefined {
  const norm = normalizeInvoiceToken(supplierName);
  if (!norm) return undefined;
  return suppliers.find((s) => normalizeInvoiceToken(s.name) === norm);
}

/**
 * Matches an existing customer by normalized name.
 */
export function matchExistingCustomer(
  customerName: string,
  customers: Customer[]
): Customer | undefined {
  const norm = normalizeInvoiceToken(customerName);
  if (!norm) return undefined;
  return customers.find((c) => normalizeInvoiceToken(c.name) === norm);
}

export function buildNormalizedInvoiceRecord(params: {
  id: string;
  supplier: Supplier;
  customer?: Customer | null;
  deliveryPerson?: string;
  invoiceNumber: string;
  date: string;
  lines: Array<{
    barcode: string;
    productName: string;
    qty: number;
    unit: SmartInvoiceUnit;
    price: number;
  }>;
  createdAt?: string;
}): { invoice: Invoice; lines: InvoiceLine[] } {
  const createdAt = params.createdAt || new Date().toISOString();
  const normalizedLines: InvoiceLine[] = params.lines.map((l, idx) => {
    const qty = Number(Math.max(0.01, Number(l.qty) || 1).toFixed(3));
    const price = Number(Math.max(0, Number(l.price) || 0).toFixed(2));
    return {
      id: `${params.id}-line-${idx + 1}`,
      invoiceId: params.id,
      barcode: sanitizeSmartBarcode(l.barcode),
      productName: l.productName.trim(),
      qty,
      unit: l.unit,
      price,
      total: Number((qty * price).toFixed(2))
    };
  });

  const total = Number(
    normalizedLines.reduce((sum, line) => sum + line.total, 0).toFixed(2)
  );

  const invoice: Invoice = {
    id: params.id,
    supplierId: params.supplier.id,
    ...(params.customer?.id ? { customerId: params.customer.id } : {}),
    ...(params.deliveryPerson?.trim() ? { deliveryPerson: params.deliveryPerson.trim() } : {}),
    invoiceNumber: params.invoiceNumber.trim() || `INV-${Date.now().toString().slice(-6)}`,
    date: params.date,
    total,
    createdAt
  };

  return { invoice, lines: normalizedLines };
}

export function saveNormalizedInvoiceToStorage(invoice: Invoice, lines: InvoiceLine[]): void {
  try {
    const prevInvs = safeLocalStorageGet<Invoice[]>(NORMALIZED_INVOICES_KEY, []);
    const nextInvs = [
      invoice,
      ...(Array.isArray(prevInvs) ? prevInvs : []).filter((i) => i.id !== invoice.id)
    ].slice(0, 500);
    safeLocalStorageSet(NORMALIZED_INVOICES_KEY, JSON.stringify(nextInvs));

    const prevLines = safeLocalStorageGet<InvoiceLine[]>(NORMALIZED_INVOICE_LINES_KEY, []);
    const filteredPrev = (Array.isArray(prevLines) ? prevLines : []).filter(
      (l) => l.invoiceId !== invoice.id
    );
    const nextLines = [...lines, ...filteredPrev].slice(0, 5000);
    safeLocalStorageSet(NORMALIZED_INVOICE_LINES_KEY, JSON.stringify(nextLines));
  } catch {
    // Non-fatal storage error
  }
}

export function loadNormalizedInvoicesFromStorage(): {
  invoices: Invoice[];
  lines: InvoiceLine[];
} {
  try {
    const invoices = safeLocalStorageGet<Invoice[]>(NORMALIZED_INVOICES_KEY, []);
    const lines = safeLocalStorageGet<InvoiceLine[]>(NORMALIZED_INVOICE_LINES_KEY, []);
    return {
      invoices: Array.isArray(invoices) ? invoices : [],
      lines: Array.isArray(lines) ? lines : []
    };
  } catch {
    return { invoices: [], lines: [] };
  }
}
