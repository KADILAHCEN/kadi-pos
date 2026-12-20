import { Category, Product } from '../types';
import { initialCategories } from '../data/initialData';

export interface ResolvedCategoryNames {
  categoryId: string;
  categoryName: string;
  categoryNameFr: string;
  categoryNameEn: string;
}

export const BUILTIN_CATEGORY_FALLBACKS: Record<
  string,
  { name: string; nameEn: string; color?: string }
> = {
  general: { name: 'عام', nameEn: 'Général' },
  'cat-1': { name: 'مواد غذائية عامة', nameEn: 'Alimentation Générale', color: '#059669' },
  'cat-general': { name: 'عام', nameEn: 'Général' },
  'cat-oils-grains': {
    name: 'زيوت ومواد دهنية',
    nameEn: 'Huiles & Matières Grasses',
    color: '#059669'
  },
  'cat-tea-sugar': {
    name: 'شاي، سكر ومشروبات',
    nameEn: 'Thé, Sucre & Boissons',
    color: '#0284C7'
  },
  'cat-flour-couscous': {
    name: 'دقيق، كسكس وبقوليات',
    nameEn: 'Farines, Couscous & Légumes Secs',
    color: '#D97706'
  },
  'cat-dairy': {
    name: 'ألبان، أجبان ومشتقاتها',
    nameEn: 'Produits Laitiers & Fromages',
    color: '#3B82F6'
  },
  'cat-canned': {
    name: 'معلبات، صلصات وتوابل',
    nameEn: 'Conserves, Sauces & Épices',
    color: '#DC2626'
  }
};

export function isCategoryIdPlaceholder(value?: string | null, categoryId?: string): boolean {
  const clean = typeof value === 'string' ? value.trim() : '';
  if (!clean) return true;
  if (categoryId && clean === categoryId.trim() && /^(cat-|general$)/i.test(clean)) {
    return true;
  }
  return /^cat-[a-z0-9_-]{3,}$/i.test(clean) || clean.toLowerCase() === 'cat-all';
}

function loadCachedCategoriesFromStorage(): Category[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem('kadi_pos_categories_v3');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (c): c is Category =>
        Boolean(c && typeof c.id === 'string' && c.id !== 'cat-all' && typeof c.name === 'string')
    );
  } catch {
    return [];
  }
}

export function resolveCategoryNames(params: {
  categoryId?: string | null;
  categories?: Array<Pick<Category, 'id' | 'name'> & { nameEn?: string; nameFr?: string }>;
  explicitName?: string | null;
  explicitNameFr?: string | null;
  explicitNameEn?: string | null;
}): ResolvedCategoryNames {
  const cid = String(params.categoryId || 'general').trim() || 'general';
  const providedCategories = Array.isArray(params.categories) ? params.categories : [];

  const matchedProvided = providedCategories.find((c) => c && c.id === cid && c.id !== 'cat-all');
  const matchedStorage =
    matchedProvided || providedCategories.length > 0
      ? undefined
      : loadCachedCategoriesFromStorage().find((c) => c && c.id === cid);
  const matchedInitial = initialCategories.find((c) => c.id === cid && c.id !== 'cat-all');
  const builtinFallback = BUILTIN_CATEGORY_FALLBACKS[cid.toLowerCase()];

  const pickValidLabel = (candidate?: string | null): string => {
    const clean = typeof candidate === 'string' ? candidate.trim().slice(0, 160) : '';
    if (!clean || isCategoryIdPlaceholder(clean, cid)) return '';
    return clean;
  };

  const explicitAr = pickValidLabel(params.explicitName);
  const explicitFr = pickValidLabel(params.explicitNameFr) || pickValidLabel(params.explicitNameEn);

  const liveAr = pickValidLabel(matchedProvided?.name) || pickValidLabel(matchedStorage?.name);
  const liveFr =
    pickValidLabel(matchedProvided?.nameFr) ||
    pickValidLabel(matchedProvided?.nameEn) ||
    pickValidLabel(matchedStorage?.nameEn);

  const initialAr = pickValidLabel(matchedInitial?.name) || pickValidLabel(builtinFallback?.name);
  const initialFr =
    pickValidLabel(matchedInitial?.nameEn) || pickValidLabel(builtinFallback?.nameEn);

  const categoryName =
    liveAr ||
    explicitAr ||
    initialAr ||
    (!isCategoryIdPlaceholder(cid, cid) && cid.toLowerCase() !== 'general' ? cid : 'أخرى');

  const categoryNameFr =
    liveFr ||
    explicitFr ||
    initialFr ||
    categoryName;

  return {
    categoryId: cid,
    categoryName,
    categoryNameFr,
    categoryNameEn: categoryNameFr
  };
}

export function enrichProductWithCategoryNames<T extends Partial<Product>>(
  product: T,
  categories?: Array<Pick<Category, 'id' | 'name'> & { nameEn?: string; nameFr?: string }>
): T & {
  categoryName: string;
  categoryNameFr: string;
  categoryNameEn: string;
} {
  const extra = product as Partial<Product> & {
    category_name?: string;
    category_name_fr?: string;
    category_name_en?: string;
  };
  const resolved = resolveCategoryNames({
    categoryId: product.categoryId,
    categories,
    explicitName: product.categoryName ?? extra.category_name,
    explicitNameFr: product.categoryNameFr ?? extra.category_name_fr,
    explicitNameEn: product.categoryNameEn ?? extra.category_name_en
  });

  return {
    ...product,
    categoryId: resolved.categoryId,
    categoryName: resolved.categoryName,
    categoryNameFr: resolved.categoryNameFr,
    categoryNameEn: resolved.categoryNameEn
  };
}

export function formatCategoryDisplayParts(params: {
  categoryId?: string;
  categoryName?: string | null;
  categoryNameFr?: string | null;
  categoryNameEn?: string | null;
}): { primary: string; secondary?: string; combined: string } {
  const cid = String(params.categoryId || 'general').trim() || 'general';
  const resolved = resolveCategoryNames({
    categoryId: cid,
    explicitName: params.categoryName,
    explicitNameFr: params.categoryNameFr,
    explicitNameEn: params.categoryNameEn
  });

  const primary = resolved.categoryName;
  const frCandidate = resolved.categoryNameFr;
  const secondary =
    frCandidate && frCandidate.toLowerCase() !== primary.toLowerCase() ? frCandidate : undefined;

  return {
    primary,
    ...(secondary ? { secondary } : {}),
    combined: secondary ? `${primary} (${secondary})` : primary
  };
}
