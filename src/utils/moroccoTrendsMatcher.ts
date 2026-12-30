import type { Product } from '../types';
import { normalizeArabicSearchText } from './localSearchTools';

export type MoroccoTrendCategoryId =
  | 'all'
  | 'food'
  | 'cleaning'
  | 'beauty'
  | 'care'
  | 'home_baby';

export type MoroccoTrendSpecificCategory = Exclude<MoroccoTrendCategoryId, 'all'>;

export interface TrendSingleSourceSignal {
  detected: boolean;
  signalSummaryAr: string;
}

export interface TrendThreeSourceVerification {
  instagram: TrendSingleSourceSignal;
  facebook: TrendSingleSourceSignal;
  google: TrendSingleSourceSignal;
  confirmedSourcesCount: number;
  comparisonConclusionAr: string;
}

export interface MoroccoTrendItem {
  id: string;
  nameAr: string;
  nameFr: string;
  category: MoroccoTrendSpecificCategory;
  categoryLabelAr: string;
  trendReasonAr: string;
  whyFastMovingSmallShopAr: string;
  turnoverSpeed: 'very_fast' | 'fast';
  suggestedSellPriceMin: number;
  suggestedSellPriceMax: number;
  estimatedCostMin: number;
  estimatedCostMax: number;
  estimatedMarginPct: number;
  packSizeHint: string;
  sourcingHintAr: string;
  searchKeywords: string[];
  sourceVerification?: TrendThreeSourceVerification;
}

export interface GroundedWebSource {
  url: string;
  title?: string;
  sourceChannel?: 'instagram' | 'facebook' | 'google';
}

export interface ThreeSourceChannelBreakdown {
  instagram: {
    labelAr: string;
    roleAr: string;
    sources: GroundedWebSource[];
  };
  facebook: {
    labelAr: string;
    roleAr: string;
    sources: GroundedWebSource[];
  };
  google: {
    labelAr: string;
    roleAr: string;
    sources: GroundedWebSource[];
  };
}

export interface MoroccoTrendsSearchResult {
  generatedAt: string;
  focusCategory: MoroccoTrendCategoryId;
  summaryAr: string;
  comparisonNoteAr?: string;
  rejectedSingleSourceCount?: number;
  items: MoroccoTrendItem[];
  webSources: GroundedWebSource[];
  sourceBreakdown?: ThreeSourceChannelBreakdown;
}

export interface MoroccoTrendCategoryMeta {
  id: MoroccoTrendCategoryId;
  labelAr: string;
  shortAr: string;
  examplesAr: string;
}

export const MOROCCO_TREND_CATEGORIES: MoroccoTrendCategoryMeta[] = [
  {
    id: 'all',
    labelAr: 'جميع الفئات الاستهلاكية',
    shortAr: 'الكل',
    examplesAr: 'غذائية · نظافة · تجميل · عناية · دار وأطفال'
  },
  {
    id: 'food',
    labelAr: 'المنتجات الغذائية والمشروبات',
    shortAr: 'غذائية',
    examplesAr: 'سناك، بسكويت، عصائر، قهوة، شوكولا، شاي'
  },
  {
    id: 'cleaning',
    labelAr: 'مواد النظافة والغسيل',
    shortAr: 'النظافة',
    examplesAr: 'سائل أواني، مسحوق غسيل، جافيل معطر، منظف أرضيات'
  },
  {
    id: 'beauty',
    labelAr: 'التجميل والعطور الاقتصادية',
    shortAr: 'التجميل',
    examplesAr: 'غلوس/ليب أويل، بودي ميست، عطور صغيرة، ماسكارا'
  },
  {
    id: 'care',
    labelAr: 'العناية الشخصية (الشعر والبشرة)',
    shortAr: 'العناية',
    examplesAr: 'سيروم، واقي شمس، ماسك شعر، مزيل عرق، معجون أسنان'
  },
  {
    id: 'home_baby',
    labelAr: 'منتجات الدار والأطفال',
    shortAr: 'الدار والأطفال',
    examplesAr: 'حفاضات، مناديل مبللة، معطر جو، أكياس قمامة، سناك أطفال'
  }
];

export type TrendStoreInventoryStatus = 'missing' | 'low_stock' | 'in_stock';

export interface AnnotatedMoroccoTrendItem extends MoroccoTrendItem {
  inventoryStatus: TrendStoreInventoryStatus;
  matchedProduct?: Product;
}

export function isMoroccoTrendQuery(rawQuestion: string): boolean {
  const q = normalizeArabicSearchText(rawQuestion);
  if (!q) return false;
  return /(طندونس|ترند|رائج|انترنت|النت|جوجل|انستغرام|انستقرام|نيه الشراء|السوق المغربي|شنو نجيب|سلعه جديده|تجميل|عنايه|نظافه.*دار|اطفال.*دار|trending|trend|tendance|maroc|internet|google|instagram)/.test(
    q
  );
}

const GENERIC_TREND_MATCH_TOKENS = new Set([
  'كريم',
  'زيت',
  'صابون',
  'عصير',
  'ماء',
  'بسكويت',
  'شوكولا',
  'عطر',
  'منظف',
  'حفاضات',
  'سيروم',
  'شامبو',
  'جل',
  'علبه',
  'قرعه',
  'صغير',
  'كبير',
  'اقتصادي',
  'creme',
  'huile',
  'savon',
  'gel',
  'serum',
  'pack',
  'mini',
  'ml',
  'g',
  'kg'
]);

function extractMatchTokens(raw: string): string[] {
  const norm = normalizeArabicSearchText(raw)
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!norm) return [];
  return norm.split(' ').filter((tok) => tok.length >= 3);
}

export function matchTrendItemToStoreInventory(
  item: MoroccoTrendItem,
  products: Product[]
): { inventoryStatus: TrendStoreInventoryStatus; matchedProduct?: Product } {
  const activeProducts = (products || []).filter((p) => p && !p.deleted);
  if (activeProducts.length === 0) {
    return { inventoryStatus: 'missing' };
  }

  const candidateStrings = [item.nameAr, item.nameFr, ...(item.searchKeywords || [])]
    .map((s) => normalizeArabicSearchText(s))
    .filter((s) => s.length >= 3);

  const distinctiveTokens = Array.from(
    new Set(
      candidateStrings
        .flatMap((s) => extractMatchTokens(s))
        .filter((t) => !GENERIC_TREND_MATCH_TOKENS.has(t))
    )
  );

  let bestProduct: Product | undefined;
  let bestScore = 0;

  for (const prod of activeProducts) {
    const pNorm = normalizeArabicSearchText(`${prod.name} ${prod.nameEn || ''}`);
    if (!pNorm) continue;

    if (
      candidateStrings.some(
        (cand) =>
          cand.length >= 5 &&
          (pNorm.includes(cand) || (pNorm.length >= 5 && cand.includes(pNorm)))
      )
    ) {
      bestProduct = prod;
      bestScore = 100;
      break;
    }

    if (distinctiveTokens.length > 0) {
      const pTokens = new Set(extractMatchTokens(pNorm));
      let hits = 0;
      for (const tok of distinctiveTokens) {
        if (pTokens.has(tok) || pNorm.includes(tok)) {
          hits += 1;
        }
      }
      const ratio = hits / Math.min(distinctiveTokens.length, 3);
      if (hits >= 1 && ratio >= 0.5 && hits * 30 > bestScore) {
        const minRequired = distinctiveTokens.length >= 2 ? 2 : 1;
        if (hits >= minRequired) {
          bestScore = hits * 30;
          bestProduct = prod;
        }
      }
    }
  }

  if (!bestProduct) {
    return { inventoryStatus: 'missing' };
  }

  const stock = Number(bestProduct.stock ?? 0);
  const lowThresh = Number(bestProduct.lowStockThreshold ?? 5);
  if (stock <= 0 || stock <= lowThresh) {
    return { inventoryStatus: 'low_stock', matchedProduct: bestProduct };
  }
  return { inventoryStatus: 'in_stock', matchedProduct: bestProduct };
}

export function annotateAndSortTrendItems(
  items: MoroccoTrendItem[],
  products: Product[],
  options?: {
    onlyMissingOrLow?: boolean;
    onlyAllThreeSources?: boolean;
    categoryFilter?: MoroccoTrendCategoryId;
  }
): AnnotatedMoroccoTrendItem[] {
  const categoryFilter = options?.categoryFilter || 'all';
  const onlyMissingOrLow = Boolean(options?.onlyMissingOrLow);
  const onlyAllThreeSources = Boolean(options?.onlyAllThreeSources);

  const annotated: AnnotatedMoroccoTrendItem[] = (items || [])
    .filter((it) => categoryFilter === 'all' || it.category === categoryFilter)
    .filter((it) =>
      onlyAllThreeSources ? (it.sourceVerification?.confirmedSourcesCount ?? 0) >= 3 : true
    )
    .map((it) => {
      const match = matchTrendItemToStoreInventory(it, products);
      return {
        ...it,
        inventoryStatus: match.inventoryStatus,
        matchedProduct: match.matchedProduct
      };
    })
    .filter((it) =>
      onlyMissingOrLow ? it.inventoryStatus === 'missing' || it.inventoryStatus === 'low_stock' : true
    );

  const statusRank: Record<TrendStoreInventoryStatus, number> = {
    missing: 0,
    low_stock: 1,
    in_stock: 2
  };
  const speedRank: Record<'very_fast' | 'fast', number> = {
    very_fast: 0,
    fast: 1
  };

  return annotated.sort((a, b) => {
    const sr = statusRank[a.inventoryStatus] - statusRank[b.inventoryStatus];
    if (sr !== 0) return sr;
    const sc =
      (b.sourceVerification?.confirmedSourcesCount ?? 0) -
      (a.sourceVerification?.confirmedSourcesCount ?? 0);
    if (sc !== 0) return sc;
    const sp = speedRank[a.turnoverSpeed] - speedRank[b.turnoverSpeed];
    if (sp !== 0) return sp;
    return b.estimatedMarginPct - a.estimatedMarginPct;
  });
}

const TRENDS_STORAGE_KEY = 'kadi_morocco_trends_cache_v2';

export function loadSavedMoroccoTrends(): MoroccoTrendsSearchResult | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(TRENDS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MoroccoTrendsSearchResult;
    if (!parsed || !Array.isArray(parsed.items)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveMoroccoTrendsResult(result: MoroccoTrendsSearchResult): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(TRENDS_STORAGE_KEY, JSON.stringify(result));
  } catch {
    // ignore storage quota errors
  }
}
