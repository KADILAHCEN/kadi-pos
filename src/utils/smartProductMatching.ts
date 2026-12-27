import { Product } from '../types';
import { computeProductNameSimilarity, computeTokenSimilarity } from './localSearchTools';

const TRANSLATION_SYNONYMS: Record<string, string[]> = {
  'حليب': ['lait', 'milk'],
  'lait': ['حليب', 'milk'],
  'milk': ['حليب', 'lait'],
  'شاي': ['the', 'tea', 'atay'],
  'the': ['شاي', 'tea', 'atay'],
  'tea': ['شاي', 'the', 'atay'],
  'قهوة': ['cafe', 'coffee'],
  'cafe': ['قهوة', 'coffee'],
  'coffee': ['قهوة', 'cafe'],
  'زيت': ['huile', 'oil'],
  'huile': ['زيت', 'oil'],
  'oil': ['زيت', 'huile'],
  'سكر': ['sucre', 'sugar'],
  'sucre': ['سكر', 'sugar'],
  'sugar': ['سكر', 'sucre'],
  'ماء': ['eau', 'water', 'ma'],
  'eau': ['ماء', 'water'],
  'water': ['ماء', 'eau'],
  'جبن': ['fromage', 'cheese'],
  'fromage': ['جبن', 'cheese'],
  'cheese': ['جبن', 'fromage'],
  'زبدة': ['beurre', 'butter'],
  'beurre': ['زبدة', 'butter'],
  'butter': ['زبدة', 'beurre'],
  'عصير': ['jus', 'juice'],
  'jus': ['عصير', 'juice'],
  'juice': ['عصير', 'jus'],
  'دقيق': ['farine', 'flour'],
  'farine': ['دقيق', 'flour'],
  'flour': ['دقيق', 'farine'],
  'خبز': ['pain', 'bread'],
  'pain': ['خبز', 'bread'],
  'bread': ['خبز', 'pain']
};

export function normalizeProductName(str: string): string {
  if (!str) return '';
  let s = str.toLowerCase().trim();
  // Remove diacritics
  s = s.replace(/[\u064b-\u065f]/g, '');
  // Normalize Arabic letters (hamzas, ta marbuta, etc.)
  s = s.replace(/[أإآٱ]/g, 'ا');
  s = s.replace(/ة/g, 'ه');
  s = s.replace(/ى/g, 'ي');
  // Remove leading 'ال' from words
  s = s.replace(/(?:^|\s)ال/g, ' ');
  // Remove non-alphanumeric except spaces
  s = s.replace(/[^\p{L}\p{N}\s]/gu, ' ');
  // Collapse whitespace
  s = s.replace(/\s+/g, ' ').trim();
  return s;
}

export function areTokensEquivalent(tokenA: string, tokenB: string): boolean {
  if (tokenA === tokenB) return true;
  const synsA = TRANSLATION_SYNONYMS[tokenA];
  if (synsA && synsA.includes(tokenB)) return true;
  const synsB = TRANSLATION_SYNONYMS[tokenB];
  if (synsB && synsB.includes(tokenA)) return true;
  const sim = computeTokenSimilarity(tokenA, tokenB);
  return sim.score >= 0.72;
}

export interface ProductMatchResult {
  product: Product;
  score: number;
  matchReasons: string[];
}

export function findSimilarExistingProducts(
  newInput: {
    name?: string;
    barcode?: string;
    brand?: string;
    weightOrVolume?: string;
  },
  existingProducts: Product[]
): ProductMatchResult[] {
  const cleanBarcode = (newInput.barcode || '').trim().toLowerCase();
  const cleanNameNorm = normalizeProductName(newInput.name || '');
  const nameTokens = cleanNameNorm.split(' ').filter(Boolean);

  const results: ProductMatchResult[] = [];

  for (const p of existingProducts) {
    if (!p || p.deleted) continue;
    let score = 0;
    const reasons: string[] = [];

    // 1. Barcode match
    const pBarcode = (p.barcode || '').trim().toLowerCase();
    if (cleanBarcode && pBarcode && cleanBarcode === pBarcode) {
      score += 100;
      reasons.push('تطابق تام في الكود بار');
    }

    // 2. Name matching
    const pNameNorm = normalizeProductName(p.name || '');
    const pNameEnNorm = normalizeProductName(p.nameEn || '');
    if (cleanNameNorm && (pNameNorm === cleanNameNorm || pNameEnNorm === cleanNameNorm)) {
      score += 85;
      reasons.push('تطابق تام في الاسم');
    } else if (nameTokens.length > 0) {
      const pTokens = [...pNameNorm.split(' '), ...pNameEnNorm.split(' ')].filter(Boolean);
      let matchedTokens = 0;
      for (const t of nameTokens) {
        if (pTokens.some((pt) => areTokensEquivalent(t, pt))) {
          matchedTokens++;
        }
      }
      if (matchedTokens > 0) {
        const tokenRatio = matchedTokens / Math.max(1, nameTokens.length);
        const tokenScore = Math.round(tokenRatio * 60);
        score += tokenScore;
        if (tokenScore >= 30) {
          reasons.push(`تشابه في الكلمات (${matchedTokens}/${nameTokens.length})`);
        }
      }
      // Fuzzy / phonetic / cross-lingual similarity (e.g. "فرماج hollande" <-> "hollandaids")
      const fuzzyA = computeProductNameSimilarity(newInput.name || '', p.name || '', { minScore: 60 });
      const fuzzyB = p.nameEn
        ? computeProductNameSimilarity(newInput.name || '', p.nameEn, { minScore: 60 })
        : { score: 0, isSimilar: false, reasons: [], matchedPairs: [], sizeConflict: false };
      const bestFuzzy = fuzzyB.score > fuzzyA.score ? fuzzyB : fuzzyA;
      if (bestFuzzy.isSimilar && bestFuzzy.score > score) {
        score = Math.max(score, bestFuzzy.score);
        for (const r of bestFuzzy.reasons) {
          if (!reasons.includes(r)) reasons.push(r);
        }
      }
    }

    // 3. Brand / Weight matching if available
    if (score >= 40 || (cleanBarcode && score >= 100)) {
      results.push({
        product: p,
        score,
        matchReasons: reasons
      });
    }
  }

  // Sort by score descending
  results.sort((a, b) => b.score - a.score);
  return results;
}
