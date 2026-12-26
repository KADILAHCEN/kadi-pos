import type { Category, Product } from '../types';

export type CategoryDuplicateReason = 'exact' | 'synonym' | 'similar' | 'typo';

export interface DuplicateCategoryMember {
  category: Category;
  productCount: number;
}

export interface DuplicateCategoryGroup {
  id: string;
  reason: CategoryDuplicateReason;
  reasonLabelAr: string;
  confidence: number;
  recommendedKeepId: string;
  members: DuplicateCategoryMember[];
  totalProducts: number;
}

export interface CategoryMergePreview {
  keepCategory: Category;
  sourceCategories: Category[];
  movedProductsCount: number;
  keepProductsCount: number;
  finalProductsCount: number;
  inheritedImage?: string;
  inheritedNameFr?: string;
  inheritedNameEn?: string;
}

export interface SimilarCategoryMatch {
  category: Category;
  productCount: number;
  reason: CategoryDuplicateReason;
  reasonLabelAr: string;
  confidence: number;
}

const CATEGORY_SYNONYM_GROUPS: string[][] = [
  ['حليب', 'البان', 'اجبان', 'جبن', 'ياغورت', 'زبادي', 'lait', 'laitier', 'laitiers', 'produits laitiers', 'fromage', 'fromages', 'yaourt', 'dairy', 'milk', 'cheese'],
  ['مشروبات', 'مشروب', 'عصائر', 'عصير', 'مونادا', 'غازوز', 'boisson', 'boissons', 'jus', 'soda', 'drinks', 'beverages'],
  ['مياه', 'ماء', 'eau', 'eaux', 'water', 'minerale'],
  ['خضر', 'خضروات', 'خضار', 'legume', 'legumes', 'vegetables'],
  ['فواكه', 'فواكة', 'غلال', 'fruit', 'fruits'],
  ['مخبوزات', 'خبز', 'باتيسري', 'boulangerie', 'pain', 'patisserie', 'bakery', 'bread'],
  ['حلويات', 'بسكويت', 'شكلاطة', 'شوكولاتة', 'كيك', 'biscuit', 'biscuits', 'chocolat', 'confiserie', 'gateaux', 'bonbons', 'sweets', 'snacks', 'سناكس'],
  ['تنظيف', 'منظفات', 'نظافة', 'مواد التنظيف', 'nettoyage', 'entretien', 'detergent', 'detergents', 'lessive', 'javel', 'cleaning'],
  ['تجميل', 'عناية', 'نظافة شخصية', 'شامبو', 'صابون', 'hygiene', 'cosmetique', 'cosmetiques', 'soin', 'soins', 'beaute', 'shampoo', 'savon', 'beauty'],
  ['زيوت', 'زيت', 'huile', 'huiles', 'oil', 'oils'],
  ['حبوب', 'قطاني', 'معجنات', 'دقيق', 'طحين', 'epicerie', 'cereales', 'pates', 'farine', 'legumineuses', 'grains', 'pasta', 'flour'],
  ['مصبرات', 'معلبات', 'conserve', 'conserves', 'canned'],
  ['شاي', 'قهوة', 'اتاي', 'مشروبات ساخنة', 'the', 'cafe', 'coffee', 'tea', 'atay'],
  ['توابل', 'بهارات', 'عطرية', 'epice', 'epices', 'spices'],
  ['لحوم', 'لحم', 'دواجن', 'دجاج', 'viande', 'viandes', 'volaille', 'poulet', 'meat', 'chicken'],
  ['اسماك', 'سمك', 'حوت', 'poisson', 'poissons', 'fish', 'seafood'],
  ['بيض', 'oeuf', 'oeufs', 'eggs'],
  ['اطفال', 'رضع', 'حفاضات', 'bebe', 'bebes', 'couches', 'baby'],
  ['سكر', 'sucre', 'sugar'],
  ['صلصات', 'صوص', 'sauce', 'sauces'],
  ['مجمدات', 'مبردات', 'surgele', 'surgeles', 'frozen'],
  ['تمور', 'فواكه جافة', 'مكسرات', 'datte', 'dattes', 'fruits secs', 'nuts', 'dates'],
  ['لوازم مدرسية', 'قرطاسية', 'مكتبة', 'papeterie', 'fournitures', 'stationery']
];

const STOP_WORDS = new Set([
  'و',
  'et',
  'and',
  'de',
  'des',
  'du',
  'la',
  'le',
  'les',
  'مواد',
  'منتجات',
  'منتوجات',
  'سلع',
  'produits',
  'produit',
  'general',
  'عام',
  'اخرى',
  'divers',
  'autres'
]);

export function normalizeCategoryText(raw?: string): string {
  if (!raw) return '';
  let s = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

  // Arabic normalization: diacritics, hamzas, ta marbuta, alif maqsura
  s = s
    .replace(/[\u064B-\u065F\u0670ـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Remove leading definite article "ال" (and conjunction "وال") per Arabic word
  s = s
    .split(' ')
    .map((w) => {
      if (w.length > 4 && w.startsWith('وال')) return `و${w.slice(3)}`;
      if (w.length > 3 && w.startsWith('ال')) return w.slice(2);
      return w;
    })
    .join(' ');

  return s.replace(/\s+/g, ' ').trim();
}

function singularizeToken(token: string): string {
  if (token.length >= 5 && token.endsWith('ات')) return token.slice(0, -2);
  if (token.length >= 5 && token.endsWith('ين')) return token.slice(0, -2);
  if (token.length >= 4 && /^[a-z]+s$/.test(token)) return token.slice(0, -1);
  return token;
}

function getCategoryTokens(cat: { name?: string; nameEn?: string; nameFr?: string }): string[] {
  const combined = [cat.name, cat.nameFr, cat.nameEn]
    .filter(Boolean)
    .map((t) => normalizeCategoryText(t))
    .join(' ');
  const tokens = combined
    .split(' ')
    .map((t) => singularizeToken(t.trim()))
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
  return Array.from(new Set(tokens));
}

function getCategorySynonymGroupIndices(cat: {
  name?: string;
  nameEn?: string;
  nameFr?: string;
}): Set<number> {
  const indices = new Set<number>();
  const labels = [cat.name, cat.nameFr, cat.nameEn]
    .filter(Boolean)
    .map((x) => normalizeCategoryText(x));
  const tokens = getCategoryTokens(cat);

  CATEGORY_SYNONYM_GROUPS.forEach((group, idx) => {
    const normalizedTerms = group.map((term) => normalizeCategoryText(term));
    const singleTerms = new Set(normalizedTerms.map(singularizeToken));

    const labelHit = labels.some((label) =>
      normalizedTerms.some((term) => term && (label === term || label.includes(term)))
    );
    const tokenHit = tokens.some((tok) => singleTerms.has(tok));
    if (labelHit || tokenHit) {
      indices.add(idx);
    }
  });

  return indices;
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
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

function compareTwoCategoryLabels(
  a: { name?: string; nameEn?: string; nameFr?: string },
  b: { name?: string; nameEn?: string; nameFr?: string }
): { matched: boolean; reason: CategoryDuplicateReason; reasonLabelAr: string; confidence: number } {
  const aNames = [a.name, a.nameFr, a.nameEn]
    .map((x) => normalizeCategoryText(x))
    .filter((x) => x.length >= 2);
  const bNames = [b.name, b.nameFr, b.nameEn]
    .map((x) => normalizeCategoryText(x))
    .filter((x) => x.length >= 2);

  // 1. Exact normalized match (Arabic, French, or English)
  for (const an of aNames) {
    for (const bn of bNames) {
      if (an === bn) {
        return {
          matched: true,
          reason: 'exact',
          reasonLabelAr: 'نفس الاسم',
          confidence: 98
        };
      }
      if (singularizeToken(an) === singularizeToken(bn)) {
        return {
          matched: true,
          reason: 'exact',
          reasonLabelAr: 'مفرد/جمع لنفس القسم',
          confidence: 95
        };
      }
    }
  }

  // 2. Bilingual synonym match (e.g. حليب / ألبان / Lait / Produits laitiers)
  const synA = getCategorySynonymGroupIndices(a);
  const synB = getCategorySynonymGroupIndices(b);
  let sharedSynCount = 0;
  synA.forEach((idx) => {
    if (synB.has(idx)) sharedSynCount++;
  });
  if (sharedSynCount > 0 && synA.size === 1 && synB.size === 1) {
    return {
      matched: true,
      reason: 'synonym',
      reasonLabelAr: 'نفس المعنى (عربي/فرنسي)',
      confidence: 88
    };
  }
  if (sharedSynCount > 0 && sharedSynCount >= Math.min(synA.size, synB.size)) {
    return {
      matched: true,
      reason: 'synonym',
      reasonLabelAr: 'نفس المعنى تقريباً',
      confidence: 80
    };
  }

  // 3. Token overlap (one contains the other's meaningful words)
  const tokensA = getCategoryTokens(a);
  const tokensB = getCategoryTokens(b);
  if (tokensA.length > 0 && tokensB.length > 0) {
    const setB = new Set(tokensB);
    const overlap = tokensA.filter((t) => setB.has(t)).length;
    const minLen = Math.min(tokensA.length, tokensB.length);
    const unionLen = new Set([...tokensA, ...tokensB]).size;
    const jaccard = unionLen > 0 ? overlap / unionLen : 0;
    if (overlap >= 1 && (jaccard >= 0.5 || (minLen === 1 && overlap === 1 && tokensA.length + tokensB.length <= 4))) {
      return {
        matched: true,
        reason: 'similar',
        reasonLabelAr: 'أسماء متشابهة بزاف',
        confidence: Math.round(70 + jaccard * 20)
      };
    }
  }

  // 4. Small typo similarity (Levenshtein distance) on primary Arabic/French names
  for (const an of aNames) {
    for (const bn of bNames) {
      const maxLen = Math.max(an.length, bn.length);
      if (maxLen < 4 || Math.abs(an.length - bn.length) > 2) continue;
      const dist = levenshteinDistance(an, bn);
      const ratio = 1 - dist / maxLen;
      if ((dist === 1 && maxLen >= 4) || (dist === 2 && maxLen >= 7) || ratio >= 0.82) {
        return {
          matched: true,
          reason: 'typo',
          reasonLabelAr: 'تشابه كبير (ربما خطأ إملائي صغير)',
          confidence: Math.round(ratio * 92)
        };
      }
    }
  }

  return {
    matched: false,
    reason: 'similar',
    reasonLabelAr: '',
    confidence: 0
  };
}

function buildProductCountMap(products: Product[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const p of products) {
    if (!p || p.deleted || !p.categoryId) continue;
    counts.set(p.categoryId, (counts.get(p.categoryId) || 0) + 1);
  }
  return counts;
}

function pickRecommendedKeepId(members: DuplicateCategoryMember[]): string {
  const sorted = [...members].sort((a, b) => {
    if (b.productCount !== a.productCount) return b.productCount - a.productCount;
    const imgScore = (b.category.image ? 1 : 0) - (a.category.image ? 1 : 0);
    if (imgScore !== 0) return imgScore;
    const frScore =
      (b.category.nameFr || (b.category.nameEn && b.category.nameEn !== b.category.name) ? 1 : 0) -
      (a.category.nameFr || (a.category.nameEn && a.category.nameEn !== a.category.name) ? 1 : 0);
    if (frScore !== 0) return frScore;
    return a.category.id.localeCompare(b.category.id);
  });
  return sorted[0]?.category.id || '';
}

const REASON_PRIORITY: Record<CategoryDuplicateReason, number> = {
  exact: 4,
  synonym: 3,
  typo: 2,
  similar: 1
};

export function findDuplicateCategoryGroups(
  categories: Category[],
  products: Product[]
): DuplicateCategoryGroup[] {
  const customCategories = (categories || []).filter((c) => c && c.id && c.id !== 'cat-all');
  if (customCategories.length < 2) return [];

  const productCounts = buildProductCountMap(products || []);

  // Union-Find to cluster transitively duplicate categories into clean groups
  const parent = new Map<string, string>();
  const find = (id: string): string => {
    let curr = id;
    while (parent.get(curr) !== curr) {
      curr = parent.get(curr) || curr;
    }
    return curr;
  };
  const union = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(rb, ra);
  };
  customCategories.forEach((c) => parent.set(c.id, c.id));

  const pairMeta = new Map<
    string,
    { reason: CategoryDuplicateReason; reasonLabelAr: string; confidence: number }
  >();

  for (let i = 0; i < customCategories.length; i++) {
    for (let j = i + 1; j < customCategories.length; j++) {
      const a = customCategories[i];
      const b = customCategories[j];
      const cmp = compareTwoCategoryLabels(a, b);
      if (cmp.matched) {
        union(a.id, b.id);
        pairMeta.set(`${a.id}::${b.id}`, {
          reason: cmp.reason,
          reasonLabelAr: cmp.reasonLabelAr,
          confidence: cmp.confidence
        });
      }
    }
  }

  const buckets = new Map<string, Category[]>();
  customCategories.forEach((c) => {
    const root = find(c.id);
    const list = buckets.get(root) || [];
    list.push(c);
    buckets.set(root, list);
  });

  const groups: DuplicateCategoryGroup[] = [];
  buckets.forEach((cats) => {
    if (cats.length < 2) return;

    let bestReason: CategoryDuplicateReason = 'similar';
    let bestLabel = 'أسماء متشابهة بزاف';
    let bestConfidence = 0;

    for (let i = 0; i < cats.length; i++) {
      for (let j = i + 1; j < cats.length; j++) {
        const meta =
          pairMeta.get(`${cats[i].id}::${cats[j].id}`) ||
          pairMeta.get(`${cats[j].id}::${cats[i].id}`);
        if (!meta) continue;
        if (
          meta.confidence > bestConfidence ||
          (meta.confidence === bestConfidence &&
            REASON_PRIORITY[meta.reason] > REASON_PRIORITY[bestReason])
        ) {
          bestConfidence = meta.confidence;
          bestReason = meta.reason;
          bestLabel = meta.reasonLabelAr;
        }
      }
    }

    const members: DuplicateCategoryMember[] = cats
      .map((category) => ({
        category,
        productCount: productCounts.get(category.id) || 0
      }))
      .sort((a, b) => b.productCount - a.productCount || a.category.name.localeCompare(b.category.name));

    const sortedIds = cats.map((c) => c.id).sort();
    const totalProducts = members.reduce((sum, m) => sum + m.productCount, 0);

    groups.push({
      id: `cat-dup:${sortedIds.join('|')}`,
      reason: bestReason,
      reasonLabelAr: bestLabel,
      confidence: bestConfidence,
      recommendedKeepId: pickRecommendedKeepId(members),
      members,
      totalProducts
    });
  });

  return groups.sort(
    (a, b) =>
      b.confidence - a.confidence ||
      b.members.length - a.members.length ||
      b.totalProducts - a.totalProducts
  );
}

export function findSimilarCategoriesForInput(
  input: { name?: string; nameEn?: string; nameFr?: string },
  existingCategories: Category[],
  products: Product[],
  excludeId?: string | null
): SimilarCategoryMatch[] {
  const hasText = [input.name, input.nameEn, input.nameFr].some(
    (t) => normalizeCategoryText(t).length >= 2
  );
  if (!hasText) return [];

  const counts = buildProductCountMap(products || []);
  const matches: SimilarCategoryMatch[] = [];

  for (const cat of existingCategories || []) {
    if (!cat || cat.id === 'cat-all' || (excludeId && cat.id === excludeId)) continue;
    const cmp = compareTwoCategoryLabels(input, cat);
    if (cmp.matched) {
      matches.push({
        category: cat,
        productCount: counts.get(cat.id) || 0,
        reason: cmp.reason,
        reasonLabelAr: cmp.reasonLabelAr,
        confidence: cmp.confidence
      });
    }
  }

  return matches.sort((a, b) => b.confidence - a.confidence || b.productCount - a.productCount);
}

export function computeCategoryMergePreview(
  categories: Category[],
  products: Product[],
  keepId: string,
  sourceIds: string[]
): CategoryMergePreview | null {
  const keepCategory = categories.find((c) => c.id === keepId && c.id !== 'cat-all');
  if (!keepCategory) return null;

  const uniqueSourceIds = Array.from(
    new Set(sourceIds.filter((id) => id && id !== keepId && id !== 'cat-all'))
  );
  const sourceCategories = uniqueSourceIds
    .map((id) => categories.find((c) => c.id === id))
    .filter((c): c is Category => Boolean(c));

  if (sourceCategories.length === 0) return null;

  const sourceIdSet = new Set(sourceCategories.map((c) => c.id));
  const activeProducts = (products || []).filter((p) => p && !p.deleted);
  const keepProductsCount = activeProducts.filter((p) => p.categoryId === keepId).length;
  const movedProductsCount = activeProducts.filter((p) => sourceIdSet.has(p.categoryId)).length;

  const inheritedImage = !keepCategory.image
    ? sourceCategories.find((c) => c.image)?.image
    : undefined;
  const inheritedNameFr = !keepCategory.nameFr
    ? sourceCategories.find((c) => c.nameFr)?.nameFr
    : undefined;
  const inheritedNameEn =
    !keepCategory.nameEn || keepCategory.nameEn === keepCategory.name
      ? sourceCategories.find((c) => c.nameEn && c.nameEn !== c.name)?.nameEn
      : undefined;

  return {
    keepCategory,
    sourceCategories,
    movedProductsCount,
    keepProductsCount,
    finalProductsCount: keepProductsCount + movedProductsCount,
    inheritedImage,
    inheritedNameFr,
    inheritedNameEn
  };
}
