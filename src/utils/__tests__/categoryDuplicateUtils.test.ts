import { describe, it, expect } from 'vitest';
import {
  computeCategoryMergePreview,
  findDuplicateCategoryGroups,
  findSimilarCategoriesForInput,
  normalizeCategoryText
} from '../categoryDuplicateUtils';
import { answerQuestionOfflineFromAppData } from '../offlineAssistantEngine';
import type { Category, Product } from '../../types';

function makeCat(id: string, name: string, nameEn = '', opts?: Partial<Category>): Category {
  return {
    id,
    name,
    nameEn: nameEn || name,
    ...opts
  };
}

function makeProd(id: string, name: string, categoryId: string): Product {
  return {
    id,
    name,
    nameEn: name,
    sku: `SKU-${id}`,
    barcode: `6111000000${id}`,
    categoryId,
    price: 10,
    costPrice: 7,
    stock: 10,
    lowStockThreshold: 2,
    unitType: 'piece'
  };
}

describe('categoryDuplicateUtils', () => {
  it('normalizes Arabic articles, hamzas, ta marbuta, and French accents', () => {
    expect(normalizeCategoryText('الألبان والأجبان')).toBe('البان واجبان');
    expect(normalizeCategoryText('Épicerie & Pâtes')).toBe('epicerie pates');
    expect(normalizeCategoryText('مشروبة')).toBe(normalizeCategoryText('مشروبه'));
  });

  it('detects exact normalized duplicates and recommends the category with most products', () => {
    const categories: Category[] = [
      makeCat('cat-all', 'الكل', 'All'),
      makeCat('c1', 'المشروبات', 'Drinks'),
      makeCat('c2', 'مشروبات', 'Boissons', { image: 'https://cdn.example.com/drinks.jpg' }),
      makeCat('c3', 'خضر', 'Vegetables')
    ];
    const products: Product[] = [
      makeProd('1', 'كوكا', 'c1'),
      makeProd('2', 'بيبسي', 'c2'),
      makeProd('3', 'سيدي علي', 'c2'),
      makeProd('4', 'مطيشة', 'c3')
    ];

    const groups = findDuplicateCategoryGroups(categories, products);
    expect(groups.length).toBe(1);
    expect(groups[0].reason).toBe('exact');
    expect(groups[0].recommendedKeepId).toBe('c2');
    expect(groups[0].totalProducts).toBe(3);
  });

  it('detects Arabic/French synonym duplicates and ignores unrelated categories', () => {
    const categories: Category[] = [
      makeCat('c1', 'مواد التنظيف', 'Detergents'),
      makeCat('c2', 'Nettoyage', 'Nettoyage', { nameFr: 'Nettoyage & Entretien' }),
      makeCat('c3', 'توابل', 'Spices')
    ];
    const groups = findDuplicateCategoryGroups(categories, []);
    expect(groups.length).toBe(1);
    expect(groups[0].reason).toBe('synonym');
    expect(groups[0].members.map((m) => m.category.id).sort()).toEqual(['c1', 'c2']);
  });

  it('detects small typos between category names', () => {
    const categories: Category[] = [
      makeCat('c1', 'بسكويت', 'CatA'),
      makeCat('c2', 'بسكوت', 'CatB')
    ];
    const groups = findDuplicateCategoryGroups(categories, []);
    expect(groups.length).toBe(1);
    expect(groups[0].reason).toBe('typo');
  });

  it('finds similar existing categories while typing and excludes the edited id', () => {
    const categories: Category[] = [
      makeCat('c1', 'الألبان', 'Laitiers'),
      makeCat('c2', 'القهوة', 'Cafe')
    ];
    const products: Product[] = [makeProd('1', 'حليب', 'c1')];

    const matches = findSimilarCategoriesForInput({ name: 'حليب' }, categories, products);
    expect(matches.length).toBe(1);
    expect(matches[0].category.id).toBe('c1');
    expect(matches[0].productCount).toBe(1);

    const excluded = findSimilarCategoriesForInput({ name: 'حليب' }, categories, products, 'c1');
    expect(excluded.length).toBe(0);
  });

  it('computes merge preview with moved counts and inherited image/French label', () => {
    const categories: Category[] = [
      makeCat('c1', 'المشروبات', 'المشروبات'),
      makeCat('c2', 'Boissons', 'Boissons', {
        image: 'https://cdn.example.com/boissons.jpg',
        nameFr: 'Boissons Fraiches'
      })
    ];
    const products: Product[] = [
      makeProd('1', 'عصير', 'c1'),
      makeProd('2', 'ماء', 'c2'),
      makeProd('3', 'كوكا', 'c2')
    ];

    const preview = computeCategoryMergePreview(categories, products, 'c1', ['c2']);
    expect(preview).not.toBeNull();
    expect(preview?.keepProductsCount).toBe(1);
    expect(preview?.movedProductsCount).toBe(2);
    expect(preview?.finalProductsCount).toBe(3);
    expect(preview?.inheritedImage).toBe('https://cdn.example.com/boissons.jpg');
    expect(preview?.inheritedNameFr).toBe('Boissons Fraiches');
  });

  it('answers offline assistant questions about duplicate categories', () => {
    const res = answerQuestionOfflineFromAppData('واش كاينين أقسام متكررة؟', {
      categories: [
        makeCat('c1', 'مشروبات', 'Drinks'),
        makeCat('c2', 'Boissons', 'Boissons')
      ],
      products: [makeProd('1', 'عصير', 'c1'), makeProd('2', 'ماء', 'c1')],
      orders: [],
      customers: [],
      creditTransactions: [],
      expenses: [],
      supplierInvoices: []
    });
    expect(res.found).toBe(true);
    expect(res.topic).toBe('duplicate_categories');
    expect(res.reply).toContain('مشروبات');
  });
});
