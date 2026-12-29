/**
 * Shared strictly READ-ONLY Local Database Search Tool (`search_products`).
 *
 * Used identically in BOTH modes:
 * 1. OFFLINE mode (zero internet): executes directly in the browser against `kadi_db` (IndexedDB)
 *    and/or the live in-memory POS products catalog.
 * 2. ONLINE mode: executed by the server tool-calling loop against the exact same local products
 *    catalog sent from the app (AI understands natural language; search executes with this same tool).
 *
 * Strict permissions: READ & SEARCH ONLY. Zero create / edit / delete / execute capability.
 */

import type { Category, Product } from '../types';
import type { ProductsDBImageEntry } from './productsDb';

function getEarliestBatchExpiry(batches?: unknown[]): string | undefined {
  if (!Array.isArray(batches) || batches.length === 0) return undefined;
  const active = batches
    .filter((b): b is Record<string, unknown> => Boolean(b && typeof b === 'object' && Number((b as Record<string, unknown>).quantity) > 0.0001))
    .sort((a, b) => {
      const aExp = String(a.expiryDate || '9999-12-31');
      const bExp = String(b.expiryDate || '9999-12-31');
      if (aExp !== bExp) return aExp.localeCompare(bExp);
      return String(a.receivedAt || '').localeCompare(String(b.receivedAt || ''));
    });
  return typeof active[0]?.expiryDate === 'string' && active[0].expiryDate ? active[0].expiryDate : undefined;
}

export interface LocalSearchProductsArgs {
  query?: string;
  barcode?: string;
  sku?: string;
  category?: string;
  missing_cost?: boolean;
  missing_price?: boolean;
  missing_image?: boolean;
  has_image?: boolean;
  missing_barcode?: boolean;
  zero_stock?: boolean;
  low_stock?: boolean;
  low_stock_threshold?: number;
  expiring_within_days?: number;
  expired_only?: boolean;
  selling_below_cost?: boolean;
  is_published?: boolean;
  min_price?: number;
  max_price?: number;
  min_cost?: number;
  max_cost?: number;
  min_stock?: number;
  max_stock?: number;
  include_deleted?: boolean;
  sort_by?: 'name' | 'price' | 'cost' | 'stock' | 'expiry_date' | 'updated_at';
  sort_dir?: 'asc' | 'desc';
  limit?: number;
}

export interface LocalProductSearchItem {
  id: string;
  name: string;
  barcode: string;
  sku: string;
  cost_price: number | null;
  selling_price: number | null;
  stock: number;
  unit: string;
  category: string;
  has_image: boolean;
  image_status: 'كاينة' | 'ما كايناش';
  image_url: string | null;
  is_published: boolean;
  expiry_date: string | null;
  deleted: boolean;
  match_type?: 'exact' | 'similar';
  similarity_score?: number;
  match_reason?: string;
}

export interface LocalSearchProductsResult {
  tool: 'search_products';
  source: string;
  permissions: 'read_only';
  criteria_used: Record<string, unknown>;
  criteria_labels_ar: string[];
  total_scanned: number;
  total_matched: number;
  returned_count: number;
  has_more: boolean;
  items: LocalProductSearchItem[];
  message?: string;
}

export interface LocalToolReceipt {
  tool: string;
  source: string;
  total_scanned: number;
  total_matched: number;
  args?: Record<string, unknown>;
}

const STOP_WORDS = new Set([
  'جيب',
  'ليا',
  'لي',
  'عطيني',
  'اعطيني',
  'وريني',
  'قلب',
  'ابحث',
  'بحث',
  'على',
  'عن',
  'في',
  'من',
  'ديال',
  'ديالها',
  'ديالو',
  'ديالهم',
  'اللي',
  'لي',
  'اش',
  'شنو',
  'شحال',
  'واش',
  'كاين',
  'كاينين',
  'عندك',
  'عندي',
  'فالتطبيق',
  'التطبيق',
  'محليا',
  'قاعده',
  'البيانات',
  'السلعه',
  'سلعه',
  'المنتوجات',
  'منتوجات',
  'المنتجات',
  'منتجات',
  'المنتج',
  'منتج',
  'المنتوج',
  'منتوج',
  'هاد',
  'هادي',
  'هادو',
  'باش',
  'عافاك',
  'ممكن',
  'قولي',
  'خبرني',
  'هل',
  'فيه',
  'فيها',
  'كلشي',
  'كامل',
  'بغيت',
  'اريد',
  'المخزون',
  'الستوك',
  'جميع'
]);

export function normalizeArabicSearchText(value: unknown): string {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[ؤئ]/g, 'ء')
    .replace(/[ًٌٍَُِّْـ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// ---------------------------------------------------------------------------
// Shared Fuzzy / Phonetic / Cross-Lingual Product Similarity Engine
// Handles Moroccan Darija / Arabic / French / English variants & typos
// (e.g. "فرماج hollande" <-> "hollandaids" <-> "fromage hollandais")
// ---------------------------------------------------------------------------

const CROSS_LINGUAL_SYNONYM_GROUPS: string[][] = [
  ['فرماج', 'جبن', 'جبنه', 'fromage', 'cheese', 'formage'],
  ['حليب', 'lait', 'milk', 'lben', 'لبن'],
  ['زيت', 'huile', 'oil'],
  ['اتاي', 'شاي', 'the', 'tea', 'atay'],
  ['قهوه', 'cafe', 'coffee'],
  ['سكر', 'sucre', 'sugar'],
  ['ماء', 'ما', 'eau', 'water'],
  ['زبده', 'beurre', 'butter'],
  ['عصير', 'jus', 'juice'],
  ['دقيق', 'فرينه', 'طحين', 'farine', 'flour'],
  ['خبز', 'pain', 'bread'],
  ['بسكويت', 'بيسكوي', 'بسكوي', 'biscuit', 'biskwi', 'cookie'],
  ['شوكولا', 'شوكولاته', 'شكلاط', 'chocolat', 'chocolate'],
  ['ياغورت', 'دانون', 'رايبي', 'yaourt', 'yogurt', 'danone'],
  ['معكرونه', 'مقرونيه', 'مقرونه', 'ليباط', 'pates', 'pasta'],
  ['طماطم', 'مطيشه', 'tomate', 'tomato'],
  ['تونه', 'تون', 'طون', 'thon', 'tuna'],
  ['سردين', 'sardine', 'sardines'],
  ['صابون', 'savon', 'soap'],
  ['شامبو', 'شامبوان', 'shampoo', 'shampoing'],
  ['بيض', 'oeuf', 'oeufs', 'egg', 'eggs'],
  ['رز', 'روز', 'ارز', 'riz', 'rice'],
  ['عسل', 'miel', 'honey'],
  ['مربي', 'كونفيتير', 'confiture', 'jam'],
  ['هولندا', 'هولند', 'هولندي', 'هولنديه', 'hollande', 'hollandais', 'hollandaise', 'hollandaids', 'holland', 'dutch']
];

const GENERIC_CATEGORY_TOKENS = new Set<string>([
  'فرماج', 'جبن', 'جبنه', 'fromage', 'cheese', 'formage',
  'حليب', 'lait', 'milk',
  'زيت', 'huile', 'oil',
  'اتاي', 'شاي', 'the', 'tea', 'atay',
  'قهوه', 'cafe', 'coffee',
  'سكر', 'sucre', 'sugar',
  'ماء', 'ما', 'eau', 'water',
  'زبده', 'beurre', 'butter',
  'عصير', 'jus', 'juice',
  'دقيق', 'فرينه', 'طحين', 'farine', 'flour',
  'خبز', 'pain', 'bread',
  'بسكويت', 'بيسكوي', 'بسكوي', 'biscuit', 'biskwi',
  'شوكولا', 'شوكولاته', 'شكلاط', 'chocolat', 'chocolate',
  'ياغورت', 'yaourt', 'yogurt',
  'معكرونه', 'مقرونيه', 'مقرونه', 'ليباط', 'pates', 'pasta',
  'طماطم', 'مطيشه', 'tomate', 'tomato',
  'تونه', 'تون', 'طون', 'thon', 'tuna',
  'سردين', 'sardine', 'sardines',
  'صابون', 'savon', 'soap',
  'شامبو', 'شامبوان', 'shampoo', 'shampoing',
  'بيض', 'oeuf', 'oeufs', 'egg', 'eggs',
  'رز', 'روز', 'ارز', 'riz', 'rice',
  'عسل', 'miel', 'honey',
  'مربي', 'كونفيتير', 'confiture', 'jam',
  'كبير', 'صغير', 'متوسط', 'عادي', 'ممتاز', 'جديد', 'اصل', 'اصلي',
  'grand', 'petit', 'moyen', 'pack', 'lot', 'boite', 'sachet', 'bouteille',
  'علبه', 'باك', 'كيس', 'قرعه', 'قنينه', 'حبه', 'قطع', 'قطعه',
  'de', 'du', 'la', 'le', 'les', 'des', 'et', 'en', 'au', 'aux', 'a', 'of', 'with', 'مع', 'في', 'من', 'ديال'
]);

const TOKEN_SYNONYM_INDEX = new Map<string, Set<string>>();
for (const group of CROSS_LINGUAL_SYNONYM_GROUPS) {
  const normGroup = group.map((w) => normalizeArabicSearchText(w)).filter(Boolean);
  for (const word of normGroup) {
    let set = TOKEN_SYNONYM_INDEX.get(word);
    if (!set) {
      set = new Set<string>();
      TOKEN_SYNONYM_INDEX.set(word, set);
    }
    for (const peer of normGroup) {
      if (peer !== word) set.add(peer);
    }
  }
}

const SIZE_UNIT_TOKEN_RE = /^(?:\d+(?:[.,]\d+)?\s*(?:l|ml|cl|dl|kg|g|gr|mg|pcs|pc|x|u|un|unit|لتر|كلغ|كغ|غ|غرام|مل|حبه|حبات)|x\d+)$/i;

export function areNormalizedTokensSynonyms(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  const setA = TOKEN_SYNONYM_INDEX.get(a);
  if (setA && setA.has(b)) return true;
  return false;
}

function tokenizeProductIdentity(raw: string): {
  distinctive: string[];
  generic: string[];
  sizeTokens: string[];
  all: string[];
} {
  const norm = normalizeArabicSearchText(raw)
    .replace(/[^\p{L}\p{N}\s.,]/gu, ' ')
    .replace(/(?<![\d])[.,]|[.,](?![\d])/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!norm) return { distinctive: [], generic: [], sizeTokens: [], all: [] };

  const rawTokens = norm.split(' ').filter(Boolean);
  const distinctive: string[] = [];
  const generic: string[] = [];
  const sizeTokens: string[] = [];
  const all: string[] = [];

  for (let i = 0; i < rawTokens.length; i++) {
    let tok = rawTokens[i];
    if (tok.startsWith('ال') && tok.length > 3 && /^[\u0600-\u06FF]+$/.test(tok)) {
      tok = tok.slice(2);
    }
    if (!tok) continue;
    // Detect number + unit split across 2 tokens (e.g. "500 g")
    if (/^\d+(?:[.,]\d+)?$/.test(tok) && i + 1 < rawTokens.length) {
      const next = rawTokens[i + 1];
      if (/^(?:l|ml|cl|dl|kg|g|gr|mg|pcs|pc|u|لتر|كلغ|كغ|غ|غرام|مل|حبه|حبات)$/i.test(next)) {
        sizeTokens.push(`${tok.replace(',', '.')}${next}`);
        i++;
        continue;
      }
    }
    if (SIZE_UNIT_TOKEN_RE.test(tok)) {
      sizeTokens.push(tok.replace(',', '.'));
      continue;
    }
    if (tok.length < 2) continue;
    all.push(tok);
    if (GENERIC_CATEGORY_TOKENS.has(tok)) {
      generic.push(tok);
    } else {
      distinctive.push(tok);
    }
  }

  return {
    distinctive: Array.from(new Set(distinctive)),
    generic: Array.from(new Set(generic)),
    sizeTokens: Array.from(new Set(sizeTokens)),
    all: Array.from(new Set(all))
  };
}

function buildPhoneticStem(token: string): string {
  if (!token) return '';
  // Arabic phonetic simplification
  if (/[\u0600-\u06FF]/.test(token)) {
    let s = token;
    s = s.replace(/[\u064B-\u065F\u0670\u0640]/g, '');
    s = s.replace(/^(?:ال|و)/, (m) => (s.length > m.length + 2 ? '' : m));
    s = s.replace(/(?:يه|ين|ات|ون|ي|ه)$/g, (m) => (s.length - m.length >= 3 ? '' : m));
    return s;
  }
  // Latin phonetic simplification (French/English retail names)
  let s = token
    .replace(/ph/g, 'f')
    .replace(/qu/g, 'k')
    .replace(/ck/g, 'k')
    .replace(/y/g, 'i')
    .replace(/c([aou])/g, 'k$1')
    .replace(/([a-z])\1+/g, '$1');
  // Strip common French/English noun/adjective/typo suffixes (e.g. hollande / hollandaids / hollandais / hollandaise)
  const suffixes = ['aids', 'aise', 'ais', 'oise', 'ois', 'euse', 'eux', 'ique', 'ment', 'tion', 'es', 'ed', 'er', 'e', 's'];
  for (const suf of suffixes) {
    if (s.length - suf.length >= 4 && s.endsWith(suf)) {
      s = s.slice(0, -suf.length);
      break;
    }
  }
  return s;
}

function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= b.length; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

function bigramDiceSimilarity(a: string, b: string): number {
  if (a.length < 2 || b.length < 2) return a === b ? 1 : 0;
  const bigramsA = new Map<string, number>();
  for (let i = 0; i < a.length - 1; i++) {
    const bg = a.slice(i, i + 2);
    bigramsA.set(bg, (bigramsA.get(bg) || 0) + 1);
  }
  let overlap = 0;
  for (let i = 0; i < b.length - 1; i++) {
    const bg = b.slice(i, i + 2);
    const count = bigramsA.get(bg) || 0;
    if (count > 0) {
      overlap++;
      bigramsA.set(bg, count - 1);
    }
  }
  return (2 * overlap) / (a.length - 1 + (b.length - 1));
}

function commonPrefixLength(a: string, b: string): number {
  const max = Math.min(a.length, b.length);
  let i = 0;
  while (i < max && a.charCodeAt(i) === b.charCodeAt(i)) i++;
  return i;
}

export interface TokenSimilarityMatch {
  score: number; // 0..1
  reason?: 'exact' | 'synonym' | 'stem' | 'prefix' | 'fuzzy';
}

export function computeTokenSimilarity(rawA: string, rawB: string): TokenSimilarityMatch {
  const a = normalizeArabicSearchText(rawA);
  const b = normalizeArabicSearchText(rawB);
  if (!a || !b) return { score: 0 };
  if (a === b) return { score: 1, reason: 'exact' };
  if (areNormalizedTokensSynonyms(a, b)) return { score: 0.96, reason: 'synonym' };

  // Avoid false positives on very short tokens (e.g. "bio" vs "big", "10" vs "12")
  const minLen = Math.min(a.length, b.length);
  const maxLen = Math.max(a.length, b.length);
  if (minLen < 4 || /^\d+$/.test(a) || /^\d+$/.test(b)) {
    return { score: 0 };
  }

  const stemA = buildPhoneticStem(a);
  const stemB = buildPhoneticStem(b);
  if (stemA.length >= 4 && stemA === stemB) {
    return { score: 0.92, reason: 'stem' };
  }

  // Stem prefix/containment (e.g. holland vs hollandaid)
  const minStem = Math.min(stemA.length, stemB.length);
  if (minStem >= 5 && (stemA.startsWith(stemB) || stemB.startsWith(stemA))) {
    const ratio = minStem / Math.max(stemA.length, stemB.length);
    if (ratio >= 0.6) {
      return { score: 0.8 + ratio * 0.12, reason: 'prefix' };
    }
  }

  // Strong common prefix on original normalized token (e.g. "hollande" vs "hollandaids" => "holland" = 7/8)
  const prefixLen = commonPrefixLength(a, b);
  if (prefixLen >= 5 && prefixLen / minLen >= 0.72) {
    return { score: Math.min(0.9, 0.72 + (prefixLen / maxLen) * 0.22), reason: 'prefix' };
  }

  // Combined Levenshtein + character bigram Dice similarity
  const lev = 1 - levenshteinDistance(a, b) / maxLen;
  const dice = bigramDiceSimilarity(a, b);
  const combined = Math.max(dice, lev * 0.5 + dice * 0.5);
  if (dice >= 0.62 || lev >= 0.68 || combined >= 0.66) {
    return { score: Math.min(0.9, combined), reason: 'fuzzy' };
  }

  return { score: 0 };
}

export interface ProductNameSimilarityResult {
  score: number; // 0..100
  isSimilar: boolean;
  reasons: string[];
  matchedPairs: Array<{ tokenA: string; tokenB: string; score: number; reason: string }>;
  sizeConflict: boolean;
}

/**
 * Compares two product names with Darija/Arabic/French normalization,
 * cross-lingual synonyms, phonetic stemming, prefix & fuzzy edit distance.
 * Prevents false positives when two items only share a generic category word
 * like "حليب" ("حليب جودة" vs "حليب سنطرال").
 */
export function computeProductNameSimilarity(
  rawA: string,
  rawB: string,
  options?: { minScore?: number }
): ProductNameSimilarityResult {
  const minScore = options?.minScore ?? 60;
  const normA = normalizeArabicSearchText(rawA);
  const normB = normalizeArabicSearchText(rawB);
  if (!normA || !normB) {
    return { score: 0, isSimilar: false, reasons: [], matchedPairs: [], sizeConflict: false };
  }

  if (normA === normB) {
    return {
      score: 100,
      isSimilar: true,
      reasons: ['تطابق تام في الاسم'],
      matchedPairs: [{ tokenA: normA, tokenB: normB, score: 1, reason: 'exact' }],
      sizeConflict: false
    };
  }

  const tA = tokenizeProductIdentity(rawA);
  const tB = tokenizeProductIdentity(rawB);
  const sizeConflict =
    tA.sizeTokens.length > 0 &&
    tB.sizeTokens.length > 0 &&
    tA.sizeTokens.join('|') !== tB.sizeTokens.join('|');

  const matchedPairs: Array<{ tokenA: string; tokenB: string; score: number; reason: string }> = [];
  const reasons = new Set<string>();

  // 1. Match distinctive/brand tokens first (most important!)
  let bestDistinctiveScore = 0;
  let matchedDistinctiveA = 0;
  let matchedDistinctiveB = 0;
  const distBMatched = new Set<number>();

  if (tA.distinctive.length > 0 && tB.distinctive.length > 0) {
    for (const tokA of tA.distinctive) {
      let best = 0;
      let bestIdx = -1;
      let bestReason = '';
      for (let j = 0; j < tB.distinctive.length; j++) {
        const res = computeTokenSimilarity(tokA, tB.distinctive[j]);
        if (res.score > best) {
          best = res.score;
          bestIdx = j;
          bestReason = res.reason || '';
        }
      }
      if (best >= 0.65 && bestIdx >= 0) {
        matchedDistinctiveA++;
        distBMatched.add(bestIdx);
        if (best > bestDistinctiveScore) bestDistinctiveScore = best;
        matchedPairs.push({
          tokenA: tokA,
          tokenB: tB.distinctive[bestIdx],
          score: Number(best.toFixed(2)),
          reason: bestReason
        });
      }
    }
    matchedDistinctiveB = distBMatched.size;
  }

  // 2. Match generic category tokens (فرماج <-> fromage, حليب <-> lait, etc.)
  let genericMatched = 0;
  if (tA.generic.length > 0 && tB.generic.length > 0) {
    for (const ga of tA.generic) {
      const hit = tB.generic.find((gb) => areNormalizedTokensSynonyms(ga, gb) || ga === gb);
      if (hit) {
        genericMatched++;
        matchedPairs.push({ tokenA: ga, tokenB: hit, score: 0.95, reason: ga === hit ? 'exact' : 'synonym' });
      }
    }
  }

  // 3. Also check if a distinctive token in one name matches a generic-synonym in the other
  // (e.g. single-word name edge case)
  const totalDistinctive = tA.distinctive.length + tB.distinctive.length;
  let score = 0;

  if (matchedDistinctiveA > 0) {
    const recallA = matchedDistinctiveA / Math.max(1, tA.distinctive.length);
    const recallB = matchedDistinctiveB / Math.max(1, tB.distinctive.length);
    const f1Distinctive = (2 * recallA * recallB) / Math.max(0.0001, recallA + recallB);
    // Weighted blend: best distinctive token similarity + coverage across distinctive tokens + bonus for matching category
    score = Math.round(
      bestDistinctiveScore * 55 +
      f1Distinctive * 35 +
      (genericMatched > 0 ? 10 : 0)
    );
    // Boost clean brand-variant matches like "فرماج hollande" <-> "hollandaids"
    if (
      matchedDistinctiveA === tA.distinctive.length &&
      matchedDistinctiveB === tB.distinctive.length &&
      bestDistinctiveScore >= 0.8
    ) {
      score = Math.max(score, Math.round(bestDistinctiveScore * 96));
    }
  } else if (totalDistinctive === 0 && genericMatched > 0) {
    // Both names consist ONLY of generic words (e.g. "فرماج" vs "fromage")
    const ratio = (2 * genericMatched) / Math.max(1, tA.generic.length + tB.generic.length);
    score = Math.round(ratio * 85);
  } else {
    // Check whole-string similarity as last resort (e.g. compound words written without spaces: "cocacola" vs "coca cola")
    const compactA = normA.replace(/\s+/g, '');
    const compactB = normB.replace(/\s+/g, '');
    if (Math.min(compactA.length, compactB.length) >= 5) {
      const dice = bigramDiceSimilarity(compactA, compactB);
      const lev = 1 - levenshteinDistance(compactA, compactB) / Math.max(compactA.length, compactB.length);
      const whole = Math.max(dice, lev * 0.55 + dice * 0.45);
      // Only allow whole-string fallback if they don't contradict on distinct brand tokens
      if (whole >= 0.78 && (tA.distinctive.length <= 1 || tB.distinctive.length <= 1)) {
        score = Math.round(whole * 92);
        reasons.add('تشابه كتابي عالي في الاسم كامل');
      }
    }
  }

  // Slight note if sizes differ (e.g. 500g vs 1kg)
  if (sizeConflict && score > 0) {
    score = Math.max(0, score - 12);
    reasons.add('نفس الاسم/الماركة بحجم مختلف');
  }

  score = Math.min(100, Math.max(0, score));

  for (const p of matchedPairs) {
    if (p.reason === 'synonym') {
      reasons.add(`ترادف لغوي (${p.tokenA} ↔ ${p.tokenB})`);
    } else if (p.reason === 'stem') {
      reasons.add(`تشابه في الجذر الصوتي (${p.tokenA} ↔ ${p.tokenB})`);
    } else if (p.reason === 'prefix') {
      reasons.add(`تشابه قوي في بداية الكلمة (${p.tokenA} ↔ ${p.tokenB})`);
    } else if (p.reason === 'fuzzy') {
      reasons.add(`تشابه إملائي (${p.tokenA} ↔ ${p.tokenB})`);
    } else if (p.reason === 'exact' && matchedDistinctiveA > 0) {
      reasons.add(`كلمة مشتركة (${p.tokenA})`);
    }
  }

  return {
    score,
    isSimilar: score >= minScore,
    reasons: Array.from(reasons),
    matchedPairs,
    sizeConflict
  };
}

export interface FindSimilarProductsArgs {
  query?: string;
  min_score?: number;
  limit?: number;
}

export interface SimilarProductPair {
  product_a: LocalProductSearchItem;
  product_b: LocalProductSearchItem;
  similarity_score: number;
  reasons: string[];
  same_barcode: boolean;
  size_conflict: boolean;
}

export interface SimilarProductsResult {
  tool: 'find_similar_products';
  source: string;
  permissions: 'read_only';
  query: string | null;
  min_score: number;
  total_scanned: number;
  total_matches: number;
  pairs: SimilarProductPair[];
  items: LocalProductSearchItem[];
  message?: string;
}

function mapRawProductToLocalItem(
  p: Record<string, unknown>,
  categoriesById: Map<string, string>,
  imageVault?: Record<string, ProductsDBImageEntry>
): LocalProductSearchItem {
  const rawCat = String(p.categoryId || p.category || '').trim();
  const resolvedCategory = categoriesById.get(rawCat) || rawCat || 'غير مصنف';
  const cost = toNullableNum(p.costPrice !== undefined ? p.costPrice : p.cost);
  const price = toNullableNum(p.price);
  const stock = toNullableNum(p.stock) ?? 0;
  const barcode = String(p.barcode ?? '').trim();
  const sku = String(p.sku ?? '').trim();
  const unit = String(p.unitType || p.unit || 'piece').trim();
  const isPublished = Boolean(p.published === true || p.is_published === true);
  const batchExpiry = Array.isArray(p.batches) ? getEarliestBatchExpiry(p.batches) : undefined;
  const rawExpiry = batchExpiry || (p.expiryDate ? String(p.expiryDate) : p.expiry_date ? String(p.expiry_date) : '');
  const expiryDate = rawExpiry ? rawExpiry.slice(0, 10) : null;
  const imgInfo = doesLocalProductHaveImage(p, imageVault);

  return {
    id: String(p.id || ''),
    name: String(p.name || '').trim(),
    barcode: barcode || 'بدون باركود',
    sku,
    cost_price: cost,
    selling_price: price,
    stock,
    unit,
    category: resolvedCategory,
    has_image: imgInfo.hasImage,
    image_status: imgInfo.hasImage ? 'كاينة' : 'ما كايناش',
    image_url: imgInfo.safeUrl,
    is_published: isPublished,
    expiry_date: expiryDate,
    deleted: Boolean(p.deleted)
  };
}

/**
 * Strictly READ-ONLY similarity scanner across local products.
 * - If `args.query` is provided: finds products similar to that name (e.g. "فرماج hollande" finds "hollandaids").
 * - If `args.query` is omitted: scans the catalog and returns pairs of similar/possible-duplicate products.
 */
export function findSimilarProductsLocal(
  products: Array<Partial<Product> | Record<string, unknown>>,
  categories: Array<Partial<Category> | Record<string, unknown>> = [],
  args: FindSimilarProductsArgs = {},
  options?: { source?: string; imageVault?: Record<string, ProductsDBImageEntry> }
): SimilarProductsResult {
  const source = options?.source || 'LocalAppDB:kadi_db.products';
  const minScoreRaw = Number(args.min_score);
  const minScore = Number.isFinite(minScoreRaw) ? Math.min(95, Math.max(45, Math.round(minScoreRaw))) : 60;
  const limitRaw = Number(args.limit);
  const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(100, Math.floor(limitRaw)) : 30;
  const cleanQuery = String(args.query || '').trim();

  const categoriesById = new Map<string, string>();
  for (const rawCat of categories || []) {
    const c = rawCat as Record<string, unknown>;
    const id = String(c?.id || '').trim();
    const name = String(c?.name || c?.name_fr || c?.nameFr || c?.name_en || c?.nameEn || '').trim();
    if (id && name) categoriesById.set(id, name);
  }

  const scannable = (Array.isArray(products) ? products : []).filter(
    (p): p is Record<string, unknown> =>
      Boolean(p && typeof p === 'object' && !(p as Record<string, unknown>).deleted)
  );
  const totalScanned = scannable.length;
  const mapped = scannable.map((p) => mapRawProductToLocalItem(p, categoriesById, options?.imageVault));

  if (cleanQuery) {
    const scored: Array<{ item: LocalProductSearchItem; score: number; reasons: string[] }> = [];
    for (let i = 0; i < scannable.length; i++) {
      const p = scannable[i];
      const item = mapped[i];
      const resA = computeProductNameSimilarity(cleanQuery, item.name, { minScore });
      const altName = String(p.nameEn || '').trim();
      const resB = altName
        ? computeProductNameSimilarity(cleanQuery, altName, { minScore })
        : { score: 0, isSimilar: false, reasons: [], matchedPairs: [], sizeConflict: false };
      const best = resB.score > resA.score ? resB : resA;
      if (best.isSimilar) {
        scored.push({ item, score: best.score, reasons: best.reasons });
      }
    }
    scored.sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name, 'ar'));
    const topItems = scored.slice(0, limit).map((entry) => ({
      ...entry.item,
      match_type: entry.score === 100 ? ('exact' as const) : ('similar' as const),
      similarity_score: entry.score,
      match_reason: entry.reasons.join(' · ')
    }));

    return {
      tool: 'find_similar_products',
      source,
      permissions: 'read_only',
      query: cleanQuery,
      min_score: minScore,
      total_scanned: totalScanned,
      total_matches: scored.length,
      pairs: [],
      items: topItems,
      ...(scored.length === 0 ? { message: 'قلبت محلياً وما لقيت حتى سلعة متشابهة' } : {})
    };
  }

  // Catalog-wide duplicate / similarity pairs scan (indexed lightly for speed)
  const pairs: SimilarProductPair[] = [];
  const cap = Math.min(scannable.length, 2500);
  const meta = scannable.slice(0, cap).map((p, idx) => {
    const rawBarcode = String(p.barcode || '').trim().toLowerCase();
    const idTokens = tokenizeProductIdentity(String(p.name || ''));
    return {
      idx,
      rawBarcode,
      name: String(p.name || ''),
      nameEn: String(p.nameEn || ''),
      stems: idTokens.distinctive.map((t) => buildPhoneticStem(t)),
      firstChar: idTokens.distinctive[0]?.slice(0, 2) || ''
    };
  });

  // Fast pre-filter: only run full similarity if barcode matches, OR any distinctive stem shares first 2 chars,
  // OR both have empty distinctive tokens (generic-only).
  for (let i = 0; i < cap; i++) {
    const a = meta[i];
    for (let j = i + 1; j < cap; j++) {
      const b = meta[j];
      const sameBarcode = Boolean(a.rawBarcode && b.rawBarcode && a.rawBarcode === b.rawBarcode);

      if (!sameBarcode) {
        const sharePrefix =
          a.stems.length === 0 && b.stems.length === 0
            ? true
            : a.stems.some((sa) =>
                b.stems.some((sb) => sa.length >= 2 && sb.length >= 2 && sa.slice(0, 2) === sb.slice(0, 2))
              );
        const shareGenericSyn =
          !sharePrefix && a.stems.length > 0 && b.stems.length > 0
            ? a.stems.some((sa) => b.stems.some((sb) => areNormalizedTokensSynonyms(sa, sb)))
            : false;
        if (!sharePrefix && !shareGenericSyn) continue;
      }

      const nameRes = computeProductNameSimilarity(a.name, b.name, { minScore });
      const bestScore = sameBarcode ? Math.max(100, nameRes.score) : nameRes.score;
      if (bestScore >= minScore) {
        const reasons = sameBarcode
          ? ['نفس الباركود', ...nameRes.reasons]
          : nameRes.reasons;
        pairs.push({
          product_a: mapped[a.idx],
          product_b: mapped[b.idx],
          similarity_score: bestScore,
          reasons,
          same_barcode: sameBarcode,
          size_conflict: nameRes.sizeConflict
        });
      }
    }
  }

  pairs.sort((x, y) => y.similarity_score - x.similarity_score);
  const topPairs = pairs.slice(0, limit);

  return {
    tool: 'find_similar_products',
    source,
    permissions: 'read_only',
    query: null,
    min_score: minScore,
    total_scanned: totalScanned,
    total_matches: pairs.length,
    pairs: topPairs,
    items: [],
    ...(pairs.length === 0 ? { message: 'قلبت محلياً وما لقيت حتى سلع متشابهة أو مكررة' } : {})
  };
}

/**
 * Detects if a user question asks about similarity between products or duplicate products,
 * and extracts either two compared names ("فرماج hollande و hollandaids") or a single target name.
 */
export function parseSimilarityQuestion(rawQuestion: string): {
  isSimilarityQuestion: boolean;
  compareA?: string;
  compareB?: string;
  targetQuery?: string;
} {
  const raw = String(rawQuestion || '').trim();
  const q = normalizeArabicSearchText(raw);

  const hasSimilarityKeyword =
    /(متشابه|تشابه|السلع المتشابهه|المنتجات المتشابهه|سلع مكرره|منتجات مكرره|منتجات متكرره|السلع المكرره|المتكرره|المكرره|بحال\s+|شبيه|مشابه|مقارب|نفس السلعه|نفس المنتوج|doublon|similaire|similar|duplicate)/.test(
      q
    );

  if (!hasSimilarityKeyword) {
    return { isSimilarityQuestion: false };
  }

  // Case 1: Comparing two specific product names ("تشابه بين فرماج hollande و hollandaids")
  const pairMatch = raw.match(/(?:بين|ما\s*بين)\s+(.+?)\s+(?:و|مع|ou|vs|et|and)\s+(.+?)(?:[؟?!.]|$)/i);
  if (pairMatch && pairMatch[1]?.trim() && pairMatch[2]?.trim()) {
    const cleanA = pairMatch[1].replace(/^(?:السلع[هة]?|المنتوج|المنتج)\s+/i, '').trim();
    const cleanB = pairMatch[2].replace(/^(?:السلع[هة]?|المنتوج|المنتج)\s+/i, '').trim();
    if (cleanA.length >= 2 && cleanB.length >= 2) {
      return { isSimilarityQuestion: true, compareA: cleanA, compareB: cleanB };
    }
  }

  // Case 2: Similar to a specific target product ("واش عندي سلعة متشابهة لـ فرماج hollande" / "بحال hollandaids")
  const targetMatch = raw.match(
    /(?:متشابه[هة]?\s*(?:لـ?|ل|مع|ب)|مشابه[هة]?\s*(?:لـ?|ل|مع|ب)|شبيه[هة]?\s*(?:لـ?|ل|ب)|بحال|similaire\s+[àa]|similar\s+to)\s+(.+?)(?:[؟?!.]|$)/i
  );
  if (targetMatch && targetMatch[1]?.trim()) {
    const target = targetMatch[1].replace(/^(?:هاد\s+|السلع[هة]?\s+|المنتوج\s+)/i, '').trim();
    if (target.length >= 2 && !/(بين|السلع|المنتوجات|المنتجات|فالتطبيق|كلشي)/.test(normalizeArabicSearchText(target))) {
      return { isSimilarityQuestion: true, targetQuery: target };
    }
  }

  // Case 3: Catalog-wide scan ("السلع المتشابهة" / "المنتجات المكررة")
  return { isSimilarityQuestion: true };
}

export function formatSimilarProductsReply(
  result: SimilarProductsResult,
  options?: { currencySymbol?: string; maxDisplay?: number }
): string {
  const sym = options?.currencySymbol || 'د.م';
  const maxDisplay = options?.maxDisplay ?? 20;

  if (result.query) {
    if (result.total_matches === 0) {
      return (
        `قلبت محلياً وما لقيت حتى سلعة متشابهة مع «${result.query}» ` +
        `(تم فحص ${result.total_scanned} منتوج في قاعدة البيانات المحلية).`
      );
    }
    const lines = result.items.slice(0, maxDisplay).map((p) => {
      const costLabel = p.cost_price === null ? 'خاوي (NULL)' : `${p.cost_price} ${sym}`;
      const priceLabel = p.selling_price === null ? 'خاوي (NULL)' : `${p.selling_price} ${sym}`;
      const reason = p.match_reason ? ` | السبب: ${p.match_reason}` : '';
      return (
        `• ${p.name} (تشابه ${p.similarity_score ?? 0}%)${reason}\n` +
        `  الباركود: ${p.barcode} | ثمن الشراء: ${costLabel} | ثمن البيع: ${priceLabel} | الكمية: ${p.stock} | الصورة: ${p.image_status}`
      );
    });
    return (
      `لقيت ${result.total_matches} سلعة متشابهة مع «${result.query}» من أصل ${result.total_scanned} منتوج:\n` +
      lines.join('\n')
    );
  }

  if (result.total_matches === 0) {
    return (
      `قلبت محلياً وما لقيت حتى سلع متشابهة أو مكررة (تم فحص ${result.total_scanned} منتوج بنِسبة تشابه ≥ ${result.min_score}%).`
    );
  }

  const lines = result.pairs.slice(0, maxDisplay).map((pair, idx) => {
    const a = pair.product_a;
    const b = pair.product_b;
    const aCost = a.cost_price === null ? 'خاوي' : `${a.cost_price} ${sym}`;
    const bCost = b.cost_price === null ? 'خاوي' : `${b.cost_price} ${sym}`;
    const reasonText = pair.reasons.length > 0 ? pair.reasons.join(' · ') : 'تشابه في الاسم';
    return (
      `${idx + 1}. «${a.name}» ↔ «${b.name}» — تشابه ${pair.similarity_score}% (${reasonText})\n` +
      `   • ${a.name} | باركود: ${a.barcode} | شراء: ${aCost} | بيع: ${a.selling_price ?? 'خاوي'} ${sym} | كمية: ${a.stock} | صورة: ${a.image_status}\n` +
      `   • ${b.name} | باركود: ${b.barcode} | شراء: ${bCost} | بيع: ${b.selling_price ?? 'خاوي'} ${sym} | كمية: ${b.stock} | صورة: ${b.image_status}`
    );
  });

  const moreLine =
    result.total_matches > maxDisplay
      ? `\n… معروضة أول ${maxDisplay} زوج من أصل ${result.total_matches}.`
      : '';

  return (
    `لقيت ${result.total_matches} زوج من السلع المتشابهة/المحتمل تكرارها (تم فحص ${result.total_scanned} منتوج):\n` +
    lines.join('\n') +
    moreLine +
    '\n(صلاحية البحث والقراءة فقط — الدمج أو التعديل كيكون بيدك.)'
  );
}

function toNullableNum(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function isValidImageString(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const s = value.trim();
  if (!s || s === 'null' || s === 'undefined') return false;
  return true;
}

/**
 * Checks whether a local product record has ANY valid image across all image fields
 * (primary image, gallery images, image_url, hasImage flag, or IndexedDB image vault).
 */
export function doesLocalProductHaveImage(
  product: Partial<Product> & Record<string, unknown>,
  imageVault?: Record<string, ProductsDBImageEntry>
): { hasImage: boolean; safeUrl: string | null } {
  if (product.hasImage === true) {
    const raw = typeof product.image === 'string' ? product.image.trim() : '';
    const url = isValidImageString(raw) && !raw.startsWith('data:') ? raw : null;
    return { hasImage: true, safeUrl: url };
  }

  const candidates = [
    product.image,
    product.image_url,
    product.imageProduct,
    product.image_2,
    product.imageUsage,
    product.image_3
  ];

  for (const c of candidates) {
    if (isValidImageString(c)) {
      const s = String(c).trim();
      return { hasImage: true, safeUrl: s.startsWith('data:') ? null : s };
    }
  }

  const id = String(product.id || '');
  if (id && imageVault && imageVault[id] && !imageVault[id].deletedAt && isValidImageString(imageVault[id].image)) {
    const s = String(imageVault[id].image).trim();
    return { hasImage: true, safeUrl: s.startsWith('data:') ? null : s };
  }

  return { hasImage: false, safeUrl: null };
}

/**
 * Builds a combined normalized haystack across ALL searchable fields of a product.
 */
function buildAllFieldsHaystack(
  product: Partial<Product> & Record<string, unknown>,
  resolvedCategoryName: string
): string {
  const parts: unknown[] = [
    product.id,
    product.name,
    product.nameEn,
    product.barcode,
    product.sku,
    product.categoryId,
    product.category,
    resolvedCategoryName,
    product.unitType,
    product.unit,
    product.price,
    product.costPrice,
    product.cost,
    product.stock,
    product.lowStockThreshold,
    product.expiryDate,
    product.expiry_date,
    product.notes,
    product.description,
    product.brand,
    product.supplierName
  ];
  if (Array.isArray(product.batches)) {
    for (const b of product.batches) {
      if (b && typeof b === 'object') {
        const br = b as unknown as Record<string, unknown>;
        parts.push(br.lotNumber, br.batchNumber, br.expiryDate, br.supplierName);
      }
    }
  }
  return normalizeArabicSearchText(parts.filter((v) => v !== undefined && v !== null && v !== '').join(' '));
}

function buildCriteriaMetadata(args: LocalSearchProductsArgs): {
  clean: Record<string, unknown>;
  labelsAr: string[];
} {
  const clean: Record<string, unknown> = {};
  const labelsAr: string[] = [];

  for (const [k, v] of Object.entries(args)) {
    if (v === undefined || v === null || v === '' || v === false) continue;
    if (k === 'limit' || k === 'sort_by' || k === 'sort_dir') continue;
    clean[k] = v;
  }

  if (args.missing_cost) labelsAr.push('ثمن الشراء = 0 أو خاوي (NULL)');
  if (args.missing_price) labelsAr.push('ثمن البيع = 0 أو خاوي (NULL)');
  if (args.missing_image) labelsAr.push('بدون صورة');
  if (args.has_image) labelsAr.push('عندها صورة');
  if (args.missing_barcode) labelsAr.push('بدون باركود');
  if (args.zero_stock) labelsAr.push('الكمية = 0 أو أقل');
  if (args.low_stock) labelsAr.push('الكمية قربات تسالي');
  if (typeof args.low_stock_threshold === 'number') {
    labelsAr.push(`الكمية بين 1 و ${args.low_stock_threshold}`);
  }
  if (args.expired_only) labelsAr.push('منتهية الصلاحية');
  if (typeof args.expiring_within_days === 'number') {
    labelsAr.push(`قربات صلاحيتها (≤ ${args.expiring_within_days} يوم)`);
  }
  if (args.selling_below_cost) labelsAr.push('ثمن البيع أقل من ثمن الشراء');
  if (args.is_published === true) labelsAr.push('منشورة فالموقع');
  if (args.is_published === false) labelsAr.push('غير منشورة فالموقع');
  if (args.barcode) labelsAr.push(`الباركود يحتوي على "${args.barcode}"`);
  if (args.sku) labelsAr.push(`SKU يحتوي على "${args.sku}"`);
  if (args.category) labelsAr.push(`الصنف يحتوي على "${args.category}"`);
  if (args.query) labelsAr.push(`بحث شامل بـ "${args.query}"`);
  if (typeof args.min_price === 'number') labelsAr.push(`ثمن البيع >= ${args.min_price}`);
  if (typeof args.max_price === 'number') labelsAr.push(`ثمن البيع <= ${args.max_price}`);
  if (typeof args.min_cost === 'number') labelsAr.push(`ثمن الشراء >= ${args.min_cost}`);
  if (typeof args.max_cost === 'number') labelsAr.push(`ثمن الشراء <= ${args.max_cost}`);
  if (typeof args.min_stock === 'number') labelsAr.push(`الكمية >= ${args.min_stock}`);
  if (typeof args.max_stock === 'number') labelsAr.push(`الكمية <= ${args.max_stock}`);

  return { clean, labelsAr };
}

/**
 * Pure, synchronous, strictly READ-ONLY local `search_products` tool.
 * Searches across ALL fields of local products without requiring any network access.
 */
export function searchProductsLocal(
  products: Array<Partial<Product> | Record<string, unknown>>,
  categories: Array<Partial<Category> | Record<string, unknown>> = [],
  args: LocalSearchProductsArgs = {},
  options?: {
    source?: string;
    imageVault?: Record<string, ProductsDBImageEntry>;
    defaultLimit?: number;
    maxLimit?: number;
  }
): LocalSearchProductsResult {
  const source = options?.source || 'LocalAppDB:kadi_db.products';
  const imageVault = options?.imageVault;
  const limitRaw = Number(args.limit);
  const defaultLimit = options?.defaultLimit ?? 50;
  const maxLimit = options?.maxLimit && options.maxLimit > 0 ? options.maxLimit : 200;
  const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(maxLimit, Math.floor(limitRaw)) : defaultLimit;

  const categoriesById = new Map<string, string>();
  for (const rawCat of categories || []) {
    const c = rawCat as Record<string, unknown>;
    const id = String(c?.id || '').trim();
    const name = String(c?.name || c?.name_fr || c?.nameFr || c?.name_en || c?.nameEn || '').trim();
    if (id && name) categoriesById.set(id, name);
  }

  const includeDeleted = args.include_deleted === true;
  const scannable = (Array.isArray(products) ? products : []).filter(
    (p): p is Record<string, unknown> =>
      Boolean(p && typeof p === 'object' && (includeDeleted || !(p as Record<string, unknown>).deleted))
  );
  const totalScanned = scannable.length;

  const { clean: criteriaUsed, labelsAr: criteriaLabelsAr } = buildCriteriaMetadata(args);
  const qNorm = normalizeArabicSearchText(args.query);
  const qTokens = qNorm ? qNorm.split(' ').filter((t) => t.length >= 2) : [];
  const barcodeFilter = String(args.barcode || '').trim().toLowerCase();
  const skuFilter = String(args.sku || '').trim().toLowerCase();
  const catNorm = normalizeArabicSearchText(args.category);
  const minPrice = toNullableNum(args.min_price);
  const maxPrice = toNullableNum(args.max_price);
  const minCost = toNullableNum(args.min_cost);
  const maxCost = toNullableNum(args.max_cost);
  const minStock = toNullableNum(args.min_stock);
  const maxStock = toNullableNum(args.max_stock);
  const lowThreshOverride = toNullableNum(args.low_stock_threshold);
  const expiringDays = toNullableNum(args.expiring_within_days);
  const todayMs = new Date().setHours(0, 0, 0, 0);

  const normalized = scannable.map((p) => {
    const rawCat = String(p.categoryId || p.category || '').trim();
    const resolvedCategory = categoriesById.get(rawCat) || rawCat || 'غير مصنف';
    const cost = toNullableNum(p.costPrice !== undefined ? p.costPrice : p.cost);
    const price = toNullableNum(p.price);
    const stock = toNullableNum(p.stock);
    const barcode = String(p.barcode ?? '').trim();
    const sku = String(p.sku ?? '').trim();
    const unit = String(p.unitType || p.unit || 'piece').trim();
    const isPublished = Boolean(p.published === true || p.is_published === true);
    const batchExpiry = Array.isArray(p.batches)
      ? getEarliestBatchExpiry(p.batches)
      : undefined;
    const rawExpiry = batchExpiry || (p.expiryDate ? String(p.expiryDate) : p.expiry_date ? String(p.expiry_date) : '');
    const expiryDate = rawExpiry ? rawExpiry.slice(0, 10) : null;
    const imgInfo = doesLocalProductHaveImage(p, imageVault);
    const lowStockThreshold = Number(p.lowStockThreshold) > 0 ? Number(p.lowStockThreshold) : 5;
    const updatedAt = String(p.updatedAt ?? p.updated_at ?? '');
    const haystack = buildAllFieldsHaystack(p, resolvedCategory);

    return {
      id: String(p.id || ''),
      name: String(p.name || '').trim(),
      barcode,
      sku,
      cost,
      price,
      stock,
      unit,
      category: resolvedCategory,
      hasImage: imgInfo.hasImage,
      imageUrl: imgInfo.safeUrl,
      isPublished,
      expiryDate,
      lowStockThreshold,
      deleted: Boolean(p.deleted),
      updatedAt,
      haystack
    };
  });

  const fuzzyMetaById = new Map<string, { score: number; reason: string }>();

  let matched = normalized.filter((item) => {
    if (qNorm) {
      let exactHit = item.haystack.includes(qNorm);
      if (!exactHit && qTokens.length >= 2 && qTokens.every((t) => item.haystack.includes(t))) {
        exactHit = true;
      }
      if (!exactHit) {
        const sim = computeProductNameSimilarity(args.query || '', item.name, { minScore: 60 });
        if (!sim.isSimilar) {
          return false;
        }
        fuzzyMetaById.set(item.id, {
          score: sim.score,
          reason: sim.reasons.join(' · ')
        });
      }
    }
    if (barcodeFilter && !item.barcode.toLowerCase().includes(barcodeFilter)) return false;
    if (skuFilter && !item.sku.toLowerCase().includes(skuFilter)) return false;
    if (catNorm && !normalizeArabicSearchText(item.category).includes(catNorm)) return false;
    if (args.missing_cost === true && !(item.cost === null || item.cost <= 0)) return false;
    if (args.missing_price === true && !(item.price === null || item.price <= 0)) return false;
    if (args.missing_image === true && item.hasImage) return false;
    if (args.has_image === true && !item.hasImage) return false;
    if (args.missing_barcode === true && item.barcode.length > 0) return false;
    if (args.zero_stock === true && !((item.stock ?? 0) <= 0)) return false;
    if (args.low_stock === true) {
      const s = item.stock ?? 0;
      if (!(s > 0 && s <= item.lowStockThreshold)) return false;
    }
    if (lowThreshOverride !== null) {
      const s = item.stock ?? 0;
      if (!(s > 0 && s <= lowThreshOverride)) return false;
    }
    if (args.expired_only === true) {
      if (!item.expiryDate) return false;
      const expMs = new Date(`${item.expiryDate}T00:00:00`).getTime();
      if (Number.isNaN(expMs) || expMs >= todayMs) return false;
    }
    if (expiringDays !== null) {
      if (!item.expiryDate) return false;
      const expMs = new Date(`${item.expiryDate}T00:00:00`).getTime();
      if (Number.isNaN(expMs)) return false;
      const diffDays = Math.ceil((expMs - todayMs) / 86_400_000);
      if (diffDays > expiringDays) return false;
    }
    if (args.selling_below_cost === true) {
      if (!(item.cost !== null && item.cost > 0 && item.price !== null && item.price > 0 && item.price < item.cost)) {
        return false;
      }
    }
    if (typeof args.is_published === 'boolean' && item.isPublished !== args.is_published) return false;
    if (minPrice !== null && (item.price === null || item.price < minPrice)) return false;
    if (maxPrice !== null && (item.price === null || item.price > maxPrice)) return false;
    if (minCost !== null && (item.cost === null || item.cost < minCost)) return false;
    if (maxCost !== null && (item.cost === null || item.cost > maxCost)) return false;
    if (minStock !== null && (item.stock === null || item.stock < minStock)) return false;
    if (maxStock !== null && (item.stock === null || item.stock > maxStock)) return false;
    return true;
  });

  const sortBy = args.sort_by || 'name';
  const dir = args.sort_dir === 'desc' ? -1 : 1;
  matched = [...matched].sort((a, b) => {
    // When searching by query, exact matches always appear before fuzzy/similar matches
    if (qNorm && !args.sort_by) {
      const aFuzzy = fuzzyMetaById.get(a.id);
      const bFuzzy = fuzzyMetaById.get(b.id);
      if (!aFuzzy && bFuzzy) return -1;
      if (aFuzzy && !bFuzzy) return 1;
      if (aFuzzy && bFuzzy && bFuzzy.score !== aFuzzy.score) return bFuzzy.score - aFuzzy.score;
    }
    if (sortBy === 'price') return ((a.price ?? 0) - (b.price ?? 0)) * dir;
    if (sortBy === 'cost') return ((a.cost ?? 0) - (b.cost ?? 0)) * dir;
    if (sortBy === 'stock') return ((a.stock ?? 0) - (b.stock ?? 0)) * dir;
    if (sortBy === 'expiry_date') {
      return String(a.expiryDate || '9999').localeCompare(String(b.expiryDate || '9999')) * dir;
    }
    if (sortBy === 'updated_at') return a.updatedAt.localeCompare(b.updatedAt) * dir;
    return a.name.localeCompare(b.name, 'ar') * dir;
  });

  const items: LocalProductSearchItem[] = matched.slice(0, limit).map((it) => {
    const fuzzy = fuzzyMetaById.get(it.id);
    return {
      id: it.id,
      name: it.name,
      barcode: it.barcode || 'بدون باركود',
      sku: it.sku,
      cost_price: it.cost,
      selling_price: it.price,
      stock: it.stock ?? 0,
      unit: it.unit,
      category: it.category,
      has_image: it.hasImage,
      image_status: it.hasImage ? 'كاينة' : 'ما كايناش',
      image_url: it.imageUrl,
      is_published: it.isPublished,
      expiry_date: it.expiryDate,
      deleted: it.deleted,
      ...(fuzzy
        ? {
            match_type: 'similar' as const,
            similarity_score: fuzzy.score,
            match_reason: fuzzy.reason
          }
        : {})
    };
  });

  const result: LocalSearchProductsResult = {
    tool: 'search_products',
    source,
    permissions: 'read_only',
    criteria_used: criteriaUsed,
    criteria_labels_ar: criteriaLabelsAr,
    total_scanned: totalScanned,
    total_matched: matched.length,
    returned_count: items.length,
    has_more: matched.length > items.length,
    items
  };

  if (matched.length === 0) {
    result.message = 'قلبت محلياً وما لقيت حتى نتيجة';
  }

  return result;
}

/**
 * Reads directly from IndexedDB `kadi_db` (products + offline image vault) in the browser
 * so offline searches always inspect the true persisted local database.
 */
export async function searchProductsLocalFromKadiDB(
  fallbackProducts: Product[],
  categories: Category[],
  args: LocalSearchProductsArgs = {},
  options?: { defaultLimit?: number; maxLimit?: number }
): Promise<LocalSearchProductsResult> {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return searchProductsLocal(
      fallbackProducts as Array<Partial<Product> & Record<string, unknown>>,
      categories as Array<Partial<Category> & Record<string, unknown>>,
      args,
      { source: 'LocalAppDB:memory', defaultLimit: options?.defaultLimit, maxLimit: options?.maxLimit }
    );
  }

  try {
    const { loadAllProductsFromProductsDB, loadImageVaultFromProductsDB } = await import('./productsDb');
    const [dbProducts, imageVault] = await Promise.all([
      loadAllProductsFromProductsDB(),
      loadImageVaultFromProductsDB()
    ]);

    const useDb = Array.isArray(dbProducts) && dbProducts.length > 0;
    const targetProducts = useDb ? dbProducts : fallbackProducts;
    return searchProductsLocal(
      targetProducts as Array<Partial<Product> & Record<string, unknown>>,
      categories as Array<Partial<Category> & Record<string, unknown>>,
      args,
      {
        source: useDb ? 'LocalAppDB:kadi_db.products' : 'LocalAppDB:memory',
        imageVault,
        defaultLimit: options?.defaultLimit,
        maxLimit: options?.maxLimit
      }
    );
  } catch {
    return searchProductsLocal(
      fallbackProducts as Array<Partial<Product> & Record<string, unknown>>,
      categories as Array<Partial<Category> & Record<string, unknown>>,
      args,
      { source: 'LocalAppDB:memory', defaultLimit: options?.defaultLimit, maxLimit: options?.maxLimit }
    );
  }
}

/**
 * Strips common Darija/Arabic filler words to extract a meaningful product search query.
 */
export function extractSearchQueryKeywords(rawQuestion: string): string {
  const norm = normalizeArabicSearchText(rawQuestion)
    .replace(/[؟?!.,،:;()[\]"'`]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!norm) return '';
  const tokens = norm.split(' ').filter((tok) => {
    if (!tok || tok.length < 2) return false;
    if (STOP_WORDS.has(tok)) return false;
    const stripped = tok.startsWith('ال') && tok.length > 3 ? tok.slice(2) : tok;
    if (STOP_WORDS.has(stripped)) return false;
    return true;
  });
  return tokens.join(' ').trim();
}

/**
 * Parses simple Moroccan Darija / Arabic / French product questions into structured
 * `search_products` filter arguments — works 100% OFFLINE with zero internet.
 */
export function parseOfflineProductQuery(rawQuestion: string): {
  args: LocalSearchProductsArgs;
  isExplicitFilter: boolean;
} {
  const raw = String(rawQuestion || '').trim();
  const q = normalizeArabicSearchText(raw);
  const args: LocalSearchProductsArgs = {};
  let isExplicitFilter = false;

  // Missing purchase cost / prix_achat = 0 or NULL
  if (
    /(ما عندهاش ثمن الشراء|ما عندوش ثمن الشراء|ما عندهمش ثمن الشراء|بلا ثمن الشراء|بدون ثمن الشراء|بلا ثمن شراء|بدون ثمن شراء|ناقص.*ثمن الشراء|ما فيهاش ثمن الشراء|ثمن الشراء.*(?:0|صفر|خاوي|فارغ|null|ما كاينش|ناقص|بدون|غير مسجل)|(?:prix[_\s]?achat|prix d'achat|cost).*(?:0|null|vide|missing|sans))/.test(
      q
    ) ||
    /(ما عندهاش|ما عندوش|بلا|بدون)\s+(?:تكلفه|ثمن\s*الشرا)/.test(q)
  ) {
    args.missing_cost = true;
    isExplicitFilter = true;
  }

  // Missing image / photo
  if (
    /(ما عندهاش صور|ما عندوش صور|ما عندهمش صور|ما فيهاش صور|بلا صور|بدون صور|بلا تصوي|بدون تصوي|ما عندهاش تصوي|ما عندوش تصوي|missing image|sans photo|sans image|no image)/.test(
      q
    )
  ) {
    args.missing_image = true;
    isExplicitFilter = true;
  }

  // Missing barcode
  if (
    /(ما عندهاش باركود|ما عندوش باركود|ما عندهمش باركود|بلا باركود|بدون باركود|باركود خاوي|بلا كود بار|بدون كود بار|ما عندهاش كود بار|missing barcode|sans code)/.test(
      q
    )
  ) {
    args.missing_barcode = true;
    isExplicitFilter = true;
  }

  // Missing selling price
  if (
    /(ما عندهاش ثمن البيع|ما عندوش ثمن البيع|بلا ثمن البيع|بدون ثمن البيع|ثمن البيع.*(?:0|صفر|خاوي|فارغ|null|ما كاينش)|missing price|sans prix)/.test(
      q
    )
  ) {
    args.missing_price = true;
    isExplicitFilter = true;
  }

  // Zero stock / out of stock
  if (
    /(الكميه.*(?:0|صفر)|كميه ديالها\s*0|كميتها\s*0|ستوك.*(?:0|صفر)|مخزون.*(?:0|صفر)|سالات|ما بقاتش|zero stock|out of stock|rupture)/.test(
      q
    )
  ) {
    args.zero_stock = true;
    isExplicitFilter = true;
  }

  // Low stock
  if (/(قربات تسالي|قريب يسالي|ستوك قليل|مخزون قليل|ناقصه فالمخزون|low stock)/.test(q)) {
    args.low_stock = true;
    isExplicitFilter = true;
  }

  // Selling below cost
  if (/(اقل من ثمن الشراء|تحت التكلفه|بيع بالخساره|selling below cost|vente a perte)/.test(q)) {
    args.selling_below_cost = true;
    isExplicitFilter = true;
  }

  // Expired / soon expiring
  if (/(منتهيه الصلاحيه|منتهي الصلاحيه|فايت صلاحيت|expired)/.test(q)) {
    args.expired_only = true;
    isExplicitFilter = true;
  } else if (/(قربات صلاحيت|قريب ينتهي|قرب يخسر|expir)/.test(q)) {
    args.expiring_within_days = 30;
    isExplicitFilter = true;
  }

  // Published / unpublished
  if (/(غير منشور|ما منشور|مش منشور|unpublished)/.test(q)) {
    args.is_published = false;
    isExplicitFilter = true;
  } else if (/(المنتجات المنشوره|السلعه المنشوره|المنشوره فالموقع|published)/.test(q)) {
    args.is_published = true;
    isExplicitFilter = true;
  }

  // Direct barcode lookup (6-14 digits)
  const barcodeMatch = raw.match(/\b\d{6,14}\b/);
  if (barcodeMatch && !isExplicitFilter) {
    args.barcode = barcodeMatch[0];
    isExplicitFilter = true;
  }

  return { args, isExplicitFilter };
}

/**
 * Formats a `LocalSearchProductsResult` into crisp Darija/Arabic text with exact fields:
 * الاسم، الباركود، ثمن الشراء، ثمن البيع، الكمية (plus الصورة status).
 * On 0 matches, strictly outputs: "قلبت محلياً وما لقيت حتى نتيجة".
 */
export function formatLocalSearchProductsReply(
  result: LocalSearchProductsResult,
  options?: { maxDisplay?: number; currencySymbol?: string }
): string {
  const maxDisplay = options?.maxDisplay ?? 25;
  const sym = options?.currencySymbol || 'د.م';
  const criteriaText =
    result.criteria_labels_ar.length > 0 ? result.criteria_labels_ar.join(' + ') : 'كل المنتجات';

  if (result.total_matched === 0) {
    return (
      `قلبت محلياً وما لقيت حتى نتيجة (تم فحص ${result.total_scanned} منتوج في قاعدة البيانات المحلية).\n` +
      `المعايير اللي قلبت عليها: ${criteriaText}.`
    );
  }

  const shown = result.items.slice(0, maxDisplay);
  const lines = shown.map((p) => {
    const costLabel = p.cost_price === null ? 'خاوي (NULL)' : `${p.cost_price} ${sym}`;
    const priceLabel = p.selling_price === null ? 'خاوي (NULL)' : `${p.selling_price} ${sym}`;
    const similarTag =
      p.match_type === 'similar' && p.similarity_score
        ? ` [متشابه ${p.similarity_score}%${p.match_reason ? `: ${p.match_reason}` : ''}]`
        : '';
    return (
      `• ${p.name}${similarTag} | الباركود: ${p.barcode} | ثمن الشراء: ${costLabel} | ` +
      `ثمن البيع: ${priceLabel} | الكمية: ${p.stock} | الصورة: ${p.image_status}`
    );
  });

  const moreLine =
    result.total_matched > shown.length
      ? `\n… معروضة أول ${shown.length} نتيجة من أصل ${result.total_matched}.`
      : '';

  return (
    `نتيجة البحث المحلي (${result.total_matched} من أصل ${result.total_scanned} منتوج — ${criteriaText}):\n` +
    lines.join('\n') +
    moreLine
  );
}
