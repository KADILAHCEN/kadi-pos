import { Customer, Product, UnitType } from '../types';
import { normalizeInvoiceToken } from './invoiceAiMemory';

export type ImportedInvoiceUnit = 'pcs' | 'bag' | 'box' | 'kg' | 'liter' | 'gram';

export interface ImportedUnitOption {
  id: ImportedInvoiceUnit;
  shortLabel: string;
  labelAr: string;
  posUnitType: UnitType;
}

export const IMPORTED_UNIT_OPTIONS: ImportedUnitOption[] = [
  { id: 'pcs', shortLabel: 'pcs', labelAr: 'pcs / حبة', posUnitType: 'piece' },
  { id: 'bag', shortLabel: 'كيس', labelAr: 'كيس', posUnitType: 'piece' },
  { id: 'box', shortLabel: 'كرتون', labelAr: 'كرتون', posUnitType: 'box' },
  { id: 'kg', shortLabel: 'كغ', labelAr: 'كغ (kg)', posUnitType: 'kg' },
  { id: 'liter', shortLabel: 'لتر', labelAr: 'لتر (L)', posUnitType: 'liter' },
  { id: 'gram', shortLabel: 'غ', labelAr: 'غ (g)', posUnitType: 'gram' }
];

export function getImportedUnitMeta(unit: ImportedInvoiceUnit): ImportedUnitOption {
  return IMPORTED_UNIT_OPTIONS.find((u) => u.id === unit) || IMPORTED_UNIT_OPTIONS[0];
}

export function normalizeImportedUnit(raw?: string | null): ImportedInvoiceUnit {
  const s = normalizeInvoiceToken(raw || '');
  if (!s) return 'pcs';
  if (/(?:^|\s)(كيس|خنشة|خنشه|شكارة|شكاره|كيسه|كيسة|sac|sacs|bag|bags)(?:\s|$)/i.test(s)) {
    return 'bag';
  }
  if (/(?:^|\s)(كرتون|كرتونة|كرتونه|كرطون|كرطونة|صندوق|باكي|باكية|علبة كبيره|carton|cartons|caisse|caisses|box|boxes|ctn|pack)(?:\s|$)/i.test(s)) {
    return 'box';
  }
  if (/(?:^|\s)(kg|kgs|kilo|kilos|كيلو|كلغ|كغ|كيلوغرام)(?:\s|$)/i.test(s)) {
    return 'kg';
  }
  if (/(?:^|\s)(l|lt|ltr|litre|litres|liter|liters|لتر|ليتر|ل)(?:\s|$)/i.test(s)) {
    return 'liter';
  }
  if (/(?:^|\s)(g|gr|gram|grams|gramme|grammes|غرام|غ)(?:\s|$)/i.test(s)) {
    return 'gram';
  }
  return 'pcs';
}

export function posUnitToImportedUnit(unitType?: UnitType, unitLabel?: string): ImportedInvoiceUnit {
  if (unitLabel) {
    const fromLabel = normalizeImportedUnit(unitLabel);
    if (fromLabel !== 'pcs') return fromLabel;
  }
  if (unitType === 'box') return 'box';
  if (unitType === 'kg') return 'kg';
  if (unitType === 'liter') return 'liter';
  if (unitType === 'gram') return 'gram';
  return 'pcs';
}

export interface ImportedInvoiceLine {
  id: string;
  name: string;
  quantity: number;
  unit: ImportedInvoiceUnit;
  unitType: UnitType;
  unitLabel: string;
  unitPrice: number;
  total: number;
}

export interface ParsedInvoiceImportResult {
  partyName: string;
  partyPhone?: string;
  invoiceNumber?: string;
  invoiceDate?: string;
  items: ImportedInvoiceLine[];
  detectedTotal?: number;
  warnings: string[];
  source: 'ai' | 'local';
}

const PLACEHOLDER_ITEM_NAMES = new Set([
  'سلعه جديده',
  'سلعه',
  'منتوج جديد',
  'منتج جديد',
  'منتوج',
  'منتج',
  'بضاعه',
  'ماده',
  'item',
  'new item',
  'product',
  'new product',
  'produit',
  'nouveau produit',
  'article',
  'designation',
  'السلعه',
  'المنتوج',
  'المنتج',
  'الاسم',
  'المجموع',
  'الاجمالي',
  'الصافي',
  'total',
  'ttc',
  'ht',
  'tva'
]);

export function isEmptyOrPlaceholderItemName(name: string | undefined | null): boolean {
  const norm = normalizeInvoiceToken(name);
  if (!norm || norm.length < 2) return true;
  if (/^[\d\s]+$/.test(norm)) return true;
  if (PLACEHOLDER_ITEM_NAMES.has(norm)) return true;
  if (/^(?:سلعه جديده|منتوج جديد|منتج جديد|new item|produit)\s*\d*$/i.test(norm)) return true;
  return false;
}

const PARTY_PREFIX_REGEX =
  /^(?:الزبون|الزبونة|الزبونه|المورد|الموردة|المورده|العميل|العميلة|العميله|المشتري|البائع|الاسم|اسم\s+(?:الزبون|المورد|العميل|الشخص)|السيد|السيدة|السيده|الحاج|الحاجة|الحاجه|مولاة|مول|الاخ|الأخ|الاخت|الأخت|client|clt|customer|fournisseur|frns|supplier|acheteur|vendeur|nom(?:\s+et\s+pr[eé]nom)?|mr|mme|mlle|m\.|dr|ste|sarl|societe|société)\s*[:\-–—.]*\s*/i;

const PRODUCT_KEYWORD_REGEX =
  /(?:زيت|سكر|دقيق|فرينة|فرينه|فورص|فينو|سميد|سميدة|فول|عدس|حمص|لوبيا|أتاي|اتاي|شاي|قهوة|قهوه|حليب|دانون|ياغورت|رايب|لبن|جبن|فرماج|زبدة|زبده|سمن|خبز|طماطم|مطيشة|مطيشه|بطاطا|بطاطس|بصل|ثوم|جزر|بيض|دجاج|لحم|كفتة|سردين|تونة|تون|صابون|تيد|جافيل|شامبو|سائل|منظف|سيدي|عين|كوكا|فانتا|سبرايت|بيبسي|مشروب|عصير|بيسكوي|بسكويت|شوكولاتة|شوكولا|كاطو|حلوى|ملح|إبزار|ابزار|كمون|خرقوم|فلفل|معكرونة|مقرونية|سباكيتي|شعرية|كسكس|أرز|ارز|روز|معلب|معلبة|مربى|كونفيتير|عسل|خل|موطارد|مايونيز|كاتشاب|مناديل|ورق|بلاستيك|أكياس|علبة|قنينة|قرعة|كيس|خنشة|كرتون|كرطون|باكية|صندوق|شمع|بطارية|ولاعة|كأس|كوب|صحن|طاجين|لوز|كركاع|زبيب|تمر|زيتون|تصبيرة|مياه|قارورة|huile|sucre|farine|semoule|feve|lentille|pois|haricot|the|cafe|lait|yaourt|fromage|beurre|pain|tomate|pomme|oignon|oeuf|poulet|viande|thon|sardine|savon|javel|lessive|shampoing|eau|soda|jus|biscuit|chocolat|sel|poivre|pates|couscous|riz|conserve|miel|confiture|vinaigre|mayo|ketchup|papier|plastique|sac|carton|boite|pack|caisse|bouteille|brik|sachet|litre|kilo|kg|gr|pcs|pc|piece)|(?:^|\s)(?:ماء|الماء)(?:\s|$)/i;

const COMMON_PERSON_FIRST_NAMES = new Set([
  'محمد', 'احمد', 'يوسف', 'خالد', 'رشيد', 'حسن', 'حسين', 'علي', 'عمر', 'ابراهيم',
  'مصطفى', 'مصطفي', 'امين', 'سعيد', 'كريم', 'طارق', 'ياسين', 'حمزه', 'بلال', 'ايوب',
  'زكرياء', 'زكريا', 'ادريس', 'عادل', 'سمير', 'محسن', 'رضوان', 'المهدي', 'مهدي', 'اسماعيل',
  'عثمان', 'انس', 'وليد', 'نور', 'فؤاد', 'جمال', 'كمال', 'صلاح', 'هشام', 'عزيز',
  'نبيل', 'منير', 'بدر', 'سفيان', 'توفيق', 'يونس', 'عصام', 'عمران', 'معاد', 'معاذ',
  'مراد', 'حكيم', 'لطفي', 'حميد', 'المختار', 'مختار', 'العربي', 'بوشعيب', 'الحسين',
  'عبد', 'عبدالله', 'عبدالرحمن', 'عبدالكريم', 'عبدالعزيز', 'عبدالرحيم', 'عبدالحق', 'عبداللطيف',
  'فاطمه', 'خديجه', 'مريم', 'سلمي', 'زينب', 'ناديه', 'عائشه', 'امينه', 'حنان', 'سميره',
  'لطيفه', 'سناء', 'حياه', 'رجاء', 'هند', 'ليلي', 'ياسمين', 'اسماء', 'هاجر', 'شيماء',
  'ساره', 'وفاء', 'كريمه', 'نعيمه', 'رشيده', 'مليكه', 'سعاد', 'نجاه', 'زهره', 'حسناء',
  'mohamed', 'mohammed', 'ahmed', 'youssef', 'khalid', 'rachid', 'hassan', 'hussein',
  'ali', 'omar', 'ibrahim', 'mustapha', 'mostafa', 'amine', 'amin', 'said', 'karim',
  'tarik', 'tariq', 'yassine', 'yassin', 'hamza', 'bilal', 'ayoub', 'zakaria', 'driss',
  'adil', 'samir', 'mohcine', 'redouane', 'mehdi', 'ismail', 'othmane', 'anas', 'walid',
  'fouad', 'jamal', 'kamal', 'salah', 'hicham', 'aziz', 'nabil', 'mounir', 'soufiane',
  'younes', 'issam', 'mourad', 'hakim', 'hamid', 'lahcen', 'fatima', 'khadija', 'meriem',
  'mariam', 'salma', 'zineb', 'nadia', 'aicha', 'amina', 'hanane', 'samira', 'latifa',
  'sanaa', 'rajae', 'hind', 'leila', 'asmaa', 'hajar', 'chaimaa', 'sara', 'wafaa', 'karima',
  'naima', 'rachida', 'malika', 'souad', 'najat', 'zahra', 'hassnae', 'abdel', 'abdellah',
  'abdelkrim', 'abderrahim', 'abderrahmane', 'abdelaziz', 'si', 'haj', 'haja', 'ben', 'ould'
]);

const KNOWN_PERSON_SURNAME_MARKERS = new Set([
  'بن', 'ولد', 'بنت', 'الادريسي', 'العلمي', 'التازي', 'الفاسي', 'المراكشي', 'الرباطي',
  'الطنجاوي', 'الوجدي', 'السوسي', 'المكناسي', 'القاسمي', 'العلوي', 'القادري', 'الكادي',
  'بنعلي', 'بناني', 'بنشقرون', 'الزهراوي', 'المنصوري', 'الشرقاوي', 'الغزواني', 'المصباحي',
  'ben', 'bennani', 'benali', 'el', 'al', 'alaoui', 'idrissi', 'tazi', 'fassi', 'mansouri',
  'kadiri', 'kadi', 'cherkaoui', 'marrakchi', 'soussi', 'meknassi'
]);

export interface PersonNameCheckResult {
  isPerson: boolean;
  reason?: string;
  matchedName?: string;
}

export function detectPersonNameInItem(
  itemName: string,
  options: {
    partyName?: string;
    knownCustomerNames?: string[];
    knownSupplierNames?: string[];
    catalogProductNames?: string[];
  } = {}
): PersonNameCheckResult {
  const raw = String(itemName || '').trim();
  const norm = normalizeInvoiceToken(raw);
  if (!norm) return { isPerson: false };

  // If it's an exact match with an existing catalog product, let it pass
  if (options.catalogProductNames && options.catalogProductNames.length > 0) {
    const exactProd = options.catalogProductNames.some(
      (p) => normalizeInvoiceToken(p) === norm
    );
    if (exactProd) {
      return { isPerson: false };
    }
  }

  // 1. Explicit match with the invoice's own customer / supplier name
  const normParty = normalizeInvoiceToken(options.partyName);
  if (normParty && normParty.length >= 2) {
    if (
      norm === normParty ||
      (normParty.length >= 4 && norm.includes(normParty)) ||
      (norm.length >= 4 && normParty.includes(norm) && !PRODUCT_KEYWORD_REGEX.test(raw))
    ) {
      return {
        isPerson: true,
        matchedName: options.partyName!.trim(),
        reason: `السلعة "${raw}" مطابقة لاسم الزبون/المورد "${options.partyName!.trim()}"`
      };
    }
  }

  // 2. Explicit customer / supplier / honorific prefix label inside item field
  if (
    /^(?:الزبون|الزبونة|الزبونه|المورد|الموردة|المورده|العميل|العميلة|المشتري|البائع|الاسم|السيد|السيدة|السيده|الحاج|الحاجة|client|fournisseur|supplier|customer|acheteur|vendeur|nom|mr|mme|mlle|m\.)\s*[:\-–—\s]+/i.test(
      raw
    )
  ) {
    return {
      isPerson: true,
      matchedName: raw,
      reason: `حقل السلعة يحتوي على تسمية شخص / زبون / مورد ("${raw}")`
    };
  }

  // 3. Exact match with any known customer or supplier stored in Kadi POS
  const knownPeople = [
    ...(options.knownCustomerNames || []),
    ...(options.knownSupplierNames || [])
  ];
  for (const person of knownPeople) {
    const normPerson = normalizeInvoiceToken(person);
    if (normPerson && normPerson.length >= 3 && norm === normPerson) {
      return {
        isPerson: true,
        matchedName: person.trim(),
        reason: `حقل السلعة يحتوي على اسم زبون/مورد مسجل ("${person.trim()}")`
      };
    }
  }

  // 4. Heuristic: 2–3 word Arabic/French personal name with NO product keywords
  if (!PRODUCT_KEYWORD_REGEX.test(raw) && !/\d{2,}/.test(raw)) {
    const tokens = norm.split(' ').filter(Boolean);
    if (tokens.length >= 2 && tokens.length <= 4) {
      const first = tokens[0];
      const second = tokens[1];
      const hasPersonFirst = COMMON_PERSON_FIRST_NAMES.has(first);
      const hasCompoundAbd = first === 'عبد' && second && second.length >= 3;
      const hasSurnameMarker = tokens.slice(1).some((t) => KNOWN_PERSON_SURNAME_MARKERS.has(t));
      const allAlpha = tokens.every((t) => /^[\p{L}]+$/u.test(t) && t.length >= 2);
      if (allAlpha && (hasCompoundAbd || (hasPersonFirst && (tokens.length === 2 || hasSurnameMarker)))) {
        return {
          isPerson: true,
          matchedName: raw,
          reason: `حقل السلعة يبدو أنه اسم شخص ("${raw}") — المرجو تصحيحه باسم السلعة`
        };
      }
    }
  }

  return { isPerson: false };
}

const IGNORED_TOTAL_OR_META_LINE =
  /(?:المجموع|الاجمالي|الإجمالي|الاجمالى|الصافي|الباقي|الضريبة|الضريبه|التاريخ|تاريخ|توصيل|هاتف|رقم\s+الهاتف|العنوان|المدينة|شكراً|شكرا|توقيع|طابع|السجل|الرقم\s+الضريبي|total|sous[\s-]*total|net\s*[aà]\s*payer|tva|ttc|\bht\b|\bdate\b|remise|esp[eè]ces|monnaie|rendu|merci|signature|cachet|adresse|\btel\b|\bgsm\b|\bice\b|cnss|patente|\brc\b|\bif\b|rib)/i;

const TABLE_HEADER_REGEX =
  /^(?=.*(?:السلعة|السلعه|المنتوج|المنتج|designation|désignation|produit|article|libelle|libellé))(?=.*(?:الكمية|الكميه|الثمن|السعر|المجموع|الوحدة|qte|qté|quantit|prix|pu|total|montant|unite|unité))/i;

const PHONE_REGEX = /(?:\+212|00212|0)[567]\d(?:[\s\-]?\d){7}/;

function extractDateYmd(line: string): string | undefined {
  const ymd = line.match(/\b(20\d{2})[\/\-](\d{1,2})[\/\-](\d{1,2})\b/);
  if (ymd) {
    return `${ymd[1]}-${ymd[2].padStart(2, '0')}-${ymd[3].padStart(2, '0')}`;
  }
  const dmy = line.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](20\d{2}|\d{2})\b/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }
  return undefined;
}

function parseLocalizedNumber(raw: string): number {
  const cleaned = String(raw || '')
    .replace(/[^\d.,\-]/g, '')
    .replace(/,/g, '.');
  const val = parseFloat(cleaned);
  return Number.isFinite(val) ? val : NaN;
}

export function extractUnitTokenFromText(text: string): {
  unit: ImportedInvoiceUnit;
  cleanedText: string;
} {
  let cleaned = text;
  const patterns: Array<{ unit: ImportedInvoiceUnit; regex: RegExp }> = [
    {
      unit: 'bag',
      regex: /(?:^|\s)(?:كيس|خنشة|خنشه|شكارة|شكاره|كيسة|كيسه|sacs?|bags?)(?=\s|$|[.,;:|×x*])/gi
    },
    {
      unit: 'box',
      regex: /(?:^|\s)(?:كرتون|كرتونة|كرتونه|كرطون|كرطونة|صندوق|باكي|باكية|cartons?|caisses?|boxes?|box|ctn|packs?)(?=\s|$|[.,;:|×x*])/gi
    },
    {
      unit: 'kg',
      regex: /(?:^|\s)(?:kg|kgs|kilos?|كيلوغرام|كيلو|كلغ|كغ)(?=\s|$|[.,;:|×x*])/gi
    },
    {
      unit: 'liter',
      regex: /(?:^|\s)(?:litres?|liters?|ltr|lt|لتر|ليتر)(?=\s|$|[.,;:|×x*])/gi
    },
    {
      unit: 'gram',
      regex: /(?:^|\s)(?:grammes?|grams?|gr|غرام)(?=\s|$|[.,;:|×x*])/gi
    },
    {
      unit: 'pcs',
      regex: /(?:^|\s)(?:pcs?|pi[eè]ces?|pieces?|قطعة|قطعه|حبة|حبه|وحدة|وحده|u)(?=\s|$|[.,;:|×x*])/gi
    }
  ];

  for (const p of patterns) {
    if (p.regex.test(cleaned)) {
      cleaned = cleaned.replace(p.regex, ' ');
      return { unit: p.unit, cleanedText: cleaned.replace(/\s+/g, ' ').trim() };
    }
  }
  return { unit: 'pcs', cleanedText: cleaned.replace(/\s+/g, ' ').trim() };
}

function makeLineId(idx: number): string {
  return `imp-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Cleanly merges duplicate lines (same normalized product name + unit + unitPrice).
 */
export function mergeImportedInvoiceLines(lines: ImportedInvoiceLine[]): ImportedInvoiceLine[] {
  const map = new Map<string, ImportedInvoiceLine>();
  for (const line of lines) {
    const cleanName = line.name.trim();
    if (isEmptyOrPlaceholderItemName(cleanName)) continue;
    const qty = Math.max(0.01, Number(Number(line.quantity || 1).toFixed(3)));
    const price = Math.max(0, Number(Number(line.unitPrice || 0).toFixed(2)));
    const key = `${normalizeInvoiceToken(cleanName)}__${line.unit}__${price.toFixed(2)}`;
    const existing = map.get(key);
    if (existing) {
      existing.quantity = Number((existing.quantity + qty).toFixed(3));
      existing.total = Number((existing.quantity * existing.unitPrice).toFixed(2));
    } else {
      const meta = getImportedUnitMeta(line.unit);
      map.set(key, {
        ...line,
        name: cleanName,
        quantity: qty,
        unitType: meta.posUnitType,
        unitLabel: meta.shortLabel,
        unitPrice: price,
        total: Number((qty * price).toFixed(2))
      });
    }
  }
  return Array.from(map.values());
}

/**
 * Deterministic local parser for pasted Moroccan/Arabic/French invoices.
 * Strictly separates supplier/customer names from product line items.
 */
export function parsePastedInvoiceText(
  rawText: string,
  options: {
    knownCustomerNames?: string[];
    knownSupplierNames?: string[];
    catalogProductNames?: string[];
  } = {}
): ParsedInvoiceImportResult {
  const lines = String(rawText || '')
    .replace(/\u200f|\u200e/g, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let partyName = '';
  let partyPhone: string | undefined;
  let invoiceNumber: string | undefined;
  let invoiceDate: string | undefined;
  let detectedTotal: number | undefined;
  const warnings: string[] = [];
  const extractedItems: ImportedInvoiceLine[] = [];

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];

    // Skip obvious decorative separators
    if (/^[\-_=*~•·|/\\]{3,}$/.test(rawLine)) continue;

    // Skip table header rows
    if (TABLE_HEADER_REGEX.test(rawLine)) continue;

    // Extract phone number if present
    const phoneMatch = rawLine.match(PHONE_REGEX);
    if (phoneMatch && !partyPhone) {
      partyPhone = phoneMatch[0].replace(/[\s\-]/g, '');
    }

    // Extract invoice date
    if (!invoiceDate) {
      const dt = extractDateYmd(rawLine);
      if (dt) invoiceDate = dt;
    }

    // Extract invoice number
    if (!invoiceNumber) {
      const invNoMatch = rawLine.match(
        /(?:فاتورة\s*(?:رقم|ن°)?|رقم\s*الفاتورة|facture\s*(?:n[°o#]|num[eé]ro)?|bon\s*(?:n[°o#])?|bl\s*(?:n[°o#])?)\s*[:\-–—#]?\s*([A-Za-z0-9\-\/]{2,24})/i
      );
      if (invNoMatch) {
        invoiceNumber = invNoMatch[1].trim();
        if (!/\d{2,}/.test(rawLine.replace(invNoMatch[0], ''))) continue;
      }
    }

    // Explicit labeled supplier / customer / person line -> ALWAYS goes to partyName, NEVER to items!
    if (PARTY_PREFIX_REGEX.test(rawLine)) {
      const afterLabel = rawLine
        .replace(PARTY_PREFIX_REGEX, '')
        .replace(PHONE_REGEX, '')
        .replace(/^(?:[:\-–—]+)\s*/, '')
        .trim();
      if (afterLabel && !partyName && afterLabel.length >= 2) {
        partyName = afterLabel.slice(0, 80);
      }
      continue;
    }

    // Total / Footer line
    if (/(?:المجموع|الاجمالي|الإجمالي|الصافي|total\s*(?:ttc|ht|g[eé]n[eé]ral)?|net\s*[aà]\s*payer)/i.test(rawLine)) {
      const totalNums = rawLine.replace(/(\d),(\d)/g, '$1.$2').match(/\d+(?:\.\d+)?/g);
      if (totalNums && totalNums.length > 0) {
        const candidate = parseLocalizedNumber(totalNums[totalNums.length - 1]);
        if (Number.isFinite(candidate) && candidate > 0) {
          detectedTotal = Math.max(detectedTotal || 0, Number(candidate.toFixed(2)));
        }
      }
      continue;
    }

    // Other ignored metadata lines (ICE, RC, address, tel, thank-you, signature)
    if (IGNORED_TOTAL_OR_META_LINE.test(rawLine)) {
      continue;
    }

    // Pure phone or pure date line
    const withoutPhone = rawLine.replace(PHONE_REGEX, '').trim();
    if (!withoutPhone) continue;
    if (extractDateYmd(rawLine) && rawLine.replace(/\d{1,4}[\/\-]\d{1,2}[\/\-]\d{1,4}/g, '').replace(/(?:(?:ال)?تاريخ|date|يوم|le|[:\-])/gi, '').trim().length < 2) {
      continue;
    }

    // Check if line has NO numbers (likely supplier/customer name in header, or non-item note)
    const normalizedForNums = rawLine
      .replace(/^\s*(?:\d{1,2}\s*[.\)\-:]|[-•*+])\s+/, '') // strip list bullet/numbering
      .replace(/(\d),(\d)/g, '$1.$2');
    const numericMatches = normalizedForNums.match(/\d+(?:\.\d+)?/g);

    if (!numericMatches || numericMatches.length === 0) {
      const personCheck = detectPersonNameInItem(rawLine, {
        partyName,
        knownCustomerNames: options.knownCustomerNames,
        knownSupplierNames: options.knownSupplierNames,
        catalogProductNames: options.catalogProductNames
      });
      if (!partyName && (i <= 3 || personCheck.isPerson)) {
        const candidate = rawLine.replace(/[|:;_~`#*]+/g, ' ').trim();
        if (candidate.length >= 2 && !isEmptyOrPlaceholderItemName(candidate)) {
          partyName = candidate.slice(0, 80);
        }
      }
      continue;
    }

    // Try structured delimiter split first (tab, pipe, semicolon)
    let parsedLine: ImportedInvoiceLine | null = null;
    if (/[|\t;]/.test(rawLine)) {
      const parts = rawLine
        .split(/[|\t;]/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (parts.length >= 2) {
        const numsIdx: number[] = [];
        let foundUnit: ImportedInvoiceUnit | null = null;
        const textParts: string[] = [];
        for (let pIdx = 0; pIdx < parts.length; pIdx++) {
          const part = parts[pIdx];
          if (/^\d+(?:[.,]\d+)?(?:\s*(?:dh|dhs|mad|درهم|د\.م))?$/i.test(part)) {
            numsIdx.push(parseLocalizedNumber(part));
          } else if (
            /^(?:pcs?|pi[eè]ces?|قطعة|قطعه|حبة|حبه|كيس|خنشة|خنشه|sac|كرتون|كرتونة|كرطون|صندوق|carton|caisse|box|kg|كلغ|كغ|كيلو|l|ltr|litre|لتر|g|gr|غرام)$/i.test(
              part
            )
          ) {
            foundUnit = normalizeImportedUnit(part);
          } else {
            // Strip embedded leading numbering like "1"
            if (pIdx === 0 && /^\d{1,2}$/.test(part)) continue;
            const unitExtract = extractUnitTokenFromText(part);
            if (!foundUnit && unitExtract.unit !== 'pcs') foundUnit = unitExtract.unit;
            textParts.push(unitExtract.cleanedText || part);
          }
        }
        const candName = textParts.join(' ').trim();
        const validNums = numsIdx.filter((n) => Number.isFinite(n) && n >= 0);
        if (candName && !isEmptyOrPlaceholderItemName(candName) && validNums.length >= 1) {
          let qty = 1;
          let price = 0;
          if (validNums.length >= 3) {
            const [a, b, c] = validNums.slice(-3);
            if (Math.abs(a * b - c) <= Math.max(1, c * 0.1)) {
              qty = a > 0 ? a : 1;
              price = b;
            } else {
              qty = a > 0 ? a : 1;
              price = b > 0 ? b : c / qty;
            }
          } else if (validNums.length === 2) {
            qty = validNums[0] > 0 && validNums[0] < 1000 ? validNums[0] : 1;
            price = validNums[1];
          } else {
            qty = 1;
            price = validNums[0];
          }
          const finalUnit = foundUnit || normalizeImportedUnit(candName);
          const meta = getImportedUnitMeta(finalUnit);
          parsedLine = {
            id: makeLineId(extractedItems.length),
            name: candName,
            quantity: Number(qty.toFixed(3)),
            unit: finalUnit,
            unitType: meta.posUnitType,
            unitLabel: meta.shortLabel,
            unitPrice: Number(price.toFixed(2)),
            total: Number((qty * price).toFixed(2))
          };
        }
      }
    }

    // General free-form Moroccan invoice line parsing
    if (!parsedLine) {
      const strippedBullet = rawLine
        .replace(/^\s*(?:\d{1,2}\s*[.\)\-:]|[-•*+])\s+/, '')
        .replace(/(\d),(\d)/g, '$1.$2')
        .replace(PHONE_REGEX, '')
        .trim();

      const explicitNums = (strippedBullet.match(/\d+(?:\.\d+)?/g) || [])
        .map((n) => parseFloat(n))
        .filter((n) => Number.isFinite(n) && n > 0 && n < 1_000_000);

      if (explicitNums.length === 0) continue;

      // Remove numbers, currency words, and math operators to recover the clean product name
      const rawNameCandidate = strippedBullet
        .replace(/\d+(?:\.\d+)?/g, ' ')
        .replace(/\b(?:dh|dhs|mad|x)\b/gi, ' ')
        .replace(/(?:^|\s)(?:درهم|دراهم|د\.م|بـ|ب|ثمن|سعر|كمية|كميه|الكمية|المجموع)(?=\s|$)/gi, ' ')
        .replace(/[×*=:|\\\/(),;]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      const { unit, cleanedText } = extractUnitTokenFromText(rawNameCandidate);
      const cleanName = cleanedText.replace(/^[\-–—\s]+|[\-–—\s]+$/g, '').trim();

      if (isEmptyOrPlaceholderItemName(cleanName)) continue;

      let qty = 1;
      let price = 0;

      if (explicitNums.length >= 3) {
        const tail = explicitNums.slice(-3);
        const [a, b, c] = tail;
        if (Math.abs(a * b - c) <= Math.max(1, c * 0.12)) {
          qty = a;
          price = b;
        } else if (Math.abs(b * c - a) <= Math.max(1, a * 0.12)) {
          qty = b;
          price = c;
        } else {
          qty = a < 500 ? a : 1;
          price = b;
        }
      } else if (explicitNums.length === 2) {
        const [a, b] = explicitNums;
        // Look for explicit "qty x price" or "= total"
        if (/[=]|المجموع/.test(strippedBullet)) {
          qty = a < 500 ? a : 1;
          price = Number((b / qty).toFixed(2));
        } else if (a < 500 && b >= a) {
          qty = a;
          price = b;
        } else if (b < 200 && Number.isInteger(b) && a > b) {
          qty = b;
          price = a;
        } else {
          qty = a;
          price = b;
        }
      } else {
        qty = 1;
        price = explicitNums[0];
      }

      const meta = getImportedUnitMeta(unit);
      parsedLine = {
        id: makeLineId(extractedItems.length),
        name: cleanName,
        quantity: Number(Math.max(0.01, qty).toFixed(3)),
        unit,
        unitType: meta.posUnitType,
        unitLabel: meta.shortLabel,
        unitPrice: Number(Math.max(0, price).toFixed(2)),
        total: Number((Math.max(0.01, qty) * Math.max(0, price)).toFixed(2))
      };
    }

    // CRITICAL: Check whether extracted line is actually a customer/supplier/person name!
    const personCheck = detectPersonNameInItem(parsedLine.name, {
      partyName,
      knownCustomerNames: options.knownCustomerNames,
      knownSupplierNames: options.knownSupplierNames,
      catalogProductNames: options.catalogProductNames
    });
    if (personCheck.isPerson) {
      if (!partyName && parsedLine.name.length >= 2) {
        partyName = parsedLine.name.slice(0, 80);
      } else {
        warnings.push(
          `تم استبعاد السطر "${parsedLine.name}" من السلع لأنه يبدو كاسم شخص / زبون / مورد.`
        );
      }
      continue;
    }

    extractedItems.push(parsedLine);
  }

  return {
    partyName,
    partyPhone,
    invoiceNumber,
    invoiceDate,
    items: mergeImportedInvoiceLines(extractedItems),
    detectedTotal,
    warnings,
    source: 'local'
  };
}

export function findMatchingCatalogProduct(
  itemName: string,
  products: Product[]
): Product | undefined {
  const norm = normalizeInvoiceToken(itemName);
  if (!norm) return undefined;
  return products.find(
    (p) =>
      normalizeInvoiceToken(p.name) === norm ||
      (p.nameEn && normalizeInvoiceToken(p.nameEn) === norm) ||
      (p.barcode && normalizeInvoiceToken(p.barcode) === norm)
  );
}

export function buildKnownPartyNameLists(
  customers: Customer[],
  supplierNames: string[]
): { knownCustomerNames: string[]; knownSupplierNames: string[] } {
  return {
    knownCustomerNames: customers.map((c) => c.name).filter(Boolean),
    knownSupplierNames: supplierNames.filter(Boolean)
  };
}
