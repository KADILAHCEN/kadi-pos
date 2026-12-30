import { describe, expect, it } from 'vitest';
import type { Product } from '../../types';
import {
  annotateAndSortTrendItems,
  isMoroccoTrendQuery,
  matchTrendItemToStoreInventory,
  type MoroccoTrendItem
} from '../moroccoTrendsMatcher';
import {
  extractGroundedWebSourcesFromSteps,
  sanitizeMoroccoTrendItems,
  sanitizeMoroccoTrendItemsWithStats
} from '../../../server/moroccoTrendsService';

const makeProd = (overrides: Partial<Product> & { id: string; name: string }): Product => ({
  nameEn: overrides.nameEn ?? overrides.name,
  barcode: '',
  sku: '',
  categoryId: 'cat-1',
  price: 15,
  costPrice: 11,
  stock: 10,
  lowStockThreshold: 5,
  unitType: 'piece',
  image: '',
  ...overrides
});

const makeThreeSourceVerification = (opts?: {
  instagram?: boolean;
  facebook?: boolean;
  google?: boolean;
}) => ({
  instagram: {
    detected: opts?.instagram ?? true,
    signalSummaryAr: opts?.instagram === false ? 'غير مؤكد فهاد المصدر.' : 'رواج مبكر فـ Reels المغرب.'
  },
  facebook: {
    detected: opts?.facebook ?? true,
    signalSummaryAr: opts?.facebook === false ? 'غير مؤكد فهاد المصدر.' : 'إعلانات نشطة ومبيعات فالمغرب.'
  },
  google: {
    detected: opts?.google ?? true,
    signalSummaryAr: opts?.google === false ? 'غير مؤكد فهاد المصدر.' : 'بحث مستمر على الثمن فجوجل المغرب.'
  },
  comparisonConclusionAr: 'مؤكد عبر مقارنة المصادر الثلاثة.'
});

describe('moroccoTrendsService & moroccoTrendsMatcher (3-source verification)', () => {
  it('filters out slow/expensive items (> 220 DH), rejects single-source hype, and normalizes all 5 FMCG categories', () => {
    const rawItems = [
      {
        nameAr: 'بسكويت دبي بالكنافة والبيستاش ميني',
        nameFr: 'Mini Dubai Kunafa Biscuit',
        category: 'food',
        trendReasonAr: 'طندونس إنستغرام وفيسبوك وجوجل المغرب',
        whyFastMovingSmallShopAr: 'ثمن اقتصادي وكيتباع فالكيس الصغير',
        turnoverSpeed: 'very_fast',
        suggestedSellPriceMin: 10,
        suggestedSellPriceMax: 15,
        estimatedCostMin: 7.5,
        estimatedCostMax: 11,
        packSizeHint: 'باكية 60غ',
        sourcingHintAr: 'درب عمر',
        sourceVerification: makeThreeSourceVerification({ instagram: true, facebook: true, google: true })
      },
      {
        nameAr: 'منتوج ضجة إنستغرام فقط بلا بيع أو بحث',
        nameFr: 'Single Source Hype Item',
        category: 'beauty',
        turnoverSpeed: 'very_fast',
        suggestedSellPriceMin: 25,
        suggestedSellPriceMax: 35,
        estimatedCostMin: 15,
        estimatedCostMax: 20,
        sourceVerification: makeThreeSourceVerification({ instagram: true, facebook: false, google: false })
      },
      {
        nameAr: 'تلفاز ذكي 55 بوصة',
        nameFr: 'Smart TV 55 inch',
        category: 'home_baby',
        suggestedSellPriceMin: 3500,
        suggestedSellPriceMax: 4200,
        estimatedCostMin: 3000,
        estimatedCostMax: 3600,
        sourceVerification: makeThreeSourceVerification({ instagram: true, facebook: true, google: true })
      },
      {
        nameAr: 'سيروم فيتامين سي اقتصادي',
        nameFr: 'Vitamin C Serum 30ml',
        category: 'care',
        turnoverSpeed: 'fast',
        suggestedSellPriceMin: 35,
        suggestedSellPriceMax: 55,
        estimatedCostMin: 24,
        estimatedCostMax: 38,
        sourceVerification: makeThreeSourceVerification({ instagram: true, facebook: true, google: false })
      },
      {
        nameAr: 'ليپ أويل مرطب الشفاه',
        nameFr: 'Gloss Lip Oil Mini',
        category: 'beauty',
        turnoverSpeed: 'very_fast',
        suggestedSellPriceMin: 15,
        suggestedSellPriceMax: 25,
        estimatedCostMin: 10,
        estimatedCostMax: 16,
        sourceVerification: makeThreeSourceVerification({ instagram: true, facebook: true, google: true })
      },
      {
        nameAr: 'سائل الأواني المركز بالليمون',
        nameFr: 'Liquide Vaisselle Concentré Citron',
        category: 'cleaning',
        turnoverSpeed: 'very_fast',
        suggestedSellPriceMin: 8,
        suggestedSellPriceMax: 13,
        estimatedCostMin: 6,
        estimatedCostMax: 9.5,
        sourceVerification: makeThreeSourceVerification({ instagram: false, facebook: true, google: true })
      },
      {
        nameAr: 'حفاضات أطفال باك اقتصادي',
        nameFr: 'Couches Bébé Pack Eco',
        category: 'home_baby',
        turnoverSpeed: 'very_fast',
        suggestedSellPriceMin: 18,
        suggestedSellPriceMax: 28,
        estimatedCostMin: 14,
        estimatedCostMax: 22,
        sourceVerification: makeThreeSourceVerification({ instagram: true, facebook: true, google: true })
      }
    ];

    const outcome = sanitizeMoroccoTrendItemsWithStats(rawItems, 'all');
    expect(outcome.rejectedSingleSourceCount).toBe(1);
    expect(outcome.items).toHaveLength(5);

    const categories = outcome.items.map((i) => i.category).sort();
    expect(categories).toEqual(['beauty', 'care', 'cleaning', 'food', 'home_baby']);

    // 3/3 confirmed items must rank ahead of 2/3 confirmed items
    const counts = outcome.items.map((i) => i.sourceVerification.confirmedSourcesCount);
    expect(counts.slice(0, 3)).toEqual([3, 3, 3]);
    expect(counts.slice(3)).toEqual([2, 2]);

    expect(outcome.items.find((i) => i.nameFr.includes('Smart TV'))).toBeUndefined();
    expect(outcome.items.find((i) => i.nameFr.includes('Single Source'))).toBeUndefined();

    const beautyOnly = sanitizeMoroccoTrendItems(rawItems, 'beauty');
    expect(beautyOnly).toHaveLength(1);
    expect(beautyOnly[0].category).toBe('beauty');
    expect(beautyOnly[0].sourceVerification.confirmedSourcesCount).toBe(3);
  });

  it('extracts, deduplicates, and channel-tags grounded Google Search url_citation sources', () => {
    const steps = [
      {
        type: 'model_output',
        content: [
          {
            type: 'text',
            text: 'Summary',
            annotations: [
              { type: 'url_citation', url: 'https://www.instagram.com/reel/abc', title: 'IG Maroc Reel' },
              { type: 'url_citation', url: 'https://www.instagram.com/reel/abc', title: 'Duplicate' },
              { type: 'url_citation', url: 'https://jumia.ma/bestsellers', title: 'Jumia Top Sellers' }
            ]
          }
        ]
      }
    ];

    const sources = extractGroundedWebSourcesFromSteps(steps, 'instagram');
    expect(sources).toEqual([
      { url: 'https://www.instagram.com/reel/abc', title: 'IG Maroc Reel', sourceChannel: 'instagram' },
      { url: 'https://jumia.ma/bestsellers', title: 'Jumia Top Sellers', sourceChannel: 'instagram' }
    ]);
  });

  it('matches trending products against store catalog, sorts opportunities + 3/3 confirmation first, and supports 3/3 filter', () => {
    const storeProducts: Product[] = [
      makeProd({ id: 'p1', name: 'أومو منظف الملابس 1كغ', nameEn: 'Omo Matic', stock: 18 }),
      makeProd({ id: 'p2', name: 'سيروم فيتامين سي Garnier', nameEn: 'Garnier Vitamin C Serum', stock: 2, lowStockThreshold: 5 }),
      makeProd({ id: 'p3', name: 'منتوج محذوف قديما', nameEn: 'Lip Oil Viral', stock: 50, deleted: true })
    ];

    const trends: MoroccoTrendItem[] = [
      {
        id: 't1',
        nameAr: 'مسحوق أومو ماتيك',
        nameFr: 'Omo Matic',
        category: 'cleaning',
        categoryLabelAr: 'مواد النظافة والغسيل',
        trendReasonAr: 'طلب يومي',
        whyFastMovingSmallShopAr: 'دوران سريع',
        turnoverSpeed: 'very_fast',
        suggestedSellPriceMin: 20,
        suggestedSellPriceMax: 25,
        estimatedCostMin: 16,
        estimatedCostMax: 20,
        estimatedMarginPct: 20,
        packSizeHint: '1 كغ',
        sourcingHintAr: 'الموزع',
        searchKeywords: ['Omo Matic', 'أومو'],
        sourceVerification: { ...makeThreeSourceVerification(), confirmedSourcesCount: 3 }
      },
      {
        id: 't2',
        nameAr: 'سيروم فيتامين سي Garnier',
        nameFr: 'Garnier Vitamin C Serum',
        category: 'care',
        categoryLabelAr: 'العناية الشخصية',
        trendReasonAr: 'رائج عند البنات',
        whyFastMovingSmallShopAr: 'هامش ممتاز',
        turnoverSpeed: 'fast',
        suggestedSellPriceMin: 45,
        suggestedSellPriceMax: 60,
        estimatedCostMin: 32,
        estimatedCostMax: 42,
        estimatedMarginPct: 28,
        packSizeHint: '30 مل',
        sourcingHintAr: 'درب عمر',
        searchKeywords: ['Garnier Vitamin C Serum'],
        sourceVerification: {
          ...makeThreeSourceVerification({ instagram: true, facebook: true, google: false }),
          confirmedSourcesCount: 2
        }
      },
      {
        id: 't3',
        nameAr: 'ليپ أويل فيرال اقتصادي',
        nameFr: 'Lip Oil Viral',
        category: 'beauty',
        categoryLabelAr: 'التجميل والعطور الاقتصادية',
        trendReasonAr: 'إنستغرام وفيسبوك وجوجل المغرب',
        whyFastMovingSmallShopAr: 'ثمن مناسب وصغير',
        turnoverSpeed: 'very_fast',
        suggestedSellPriceMin: 15,
        suggestedSellPriceMax: 20,
        estimatedCostMin: 9,
        estimatedCostMax: 12,
        estimatedMarginPct: 40,
        packSizeHint: 'قطعة',
        sourcingHintAr: 'درب عمر',
        searchKeywords: ['Lip Oil Viral'],
        sourceVerification: { ...makeThreeSourceVerification(), confirmedSourcesCount: 3 }
      }
    ];

    expect(matchTrendItemToStoreInventory(trends[0], storeProducts).inventoryStatus).toBe('in_stock');
    expect(matchTrendItemToStoreInventory(trends[1], storeProducts).inventoryStatus).toBe('low_stock');
    expect(matchTrendItemToStoreInventory(trends[2], storeProducts).inventoryStatus).toBe('missing');

    const sorted = annotateAndSortTrendItems(trends, storeProducts);
    expect(sorted.map((s) => s.id)).toEqual(['t3', 't2', 't1']);

    const onlyAllThree = annotateAndSortTrendItems(trends, storeProducts, { onlyAllThreeSources: true });
    expect(onlyAllThree.map((s) => s.id)).toEqual(['t3', 't1']);
  });

  it('detects 3-source Moroccan internet trend questions without misclassifying normal product queries', () => {
    expect(isMoroccoTrendQuery('يقلب في الإنترنت على الطندونس الحالي في المغرب')).toBe(true);
    expect(isMoroccoTrendQuery('قلب في إنستغرام وفيسبوك وجوجل على نية الشراء في المغرب')).toBe(true);
    expect(isMoroccoTrendQuery('شنو الطندونس دابا في المغرب لمحل صغير؟')).toBe(true);
    expect(isMoroccoTrendQuery('جيب ليا السلعة اللي ما عندهاش ثمن الشراء')).toBe(false);
    expect(isMoroccoTrendQuery('جيب ليا المنتوجات اللي ما عندهاش باركود')).toBe(false);
  });
});
