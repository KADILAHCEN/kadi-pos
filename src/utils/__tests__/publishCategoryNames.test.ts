import { describe, expect, it } from 'vitest';
import {
  enrichProductWithCategoryNames,
  formatCategoryDisplayParts,
  isCategoryIdPlaceholder,
  resolveCategoryNames
} from '../categoryNames';
import {
  mapProductToSupabaseRow,
  mapSupabaseRowToProduct
} from '../supabaseSync';
import {
  docToStorefrontProduct,
  resolveCategoryLabelFallback
} from '../../website/catalogService';
import type { Category, Product } from '../../types';

describe('Publish Category Names in Arabic and French', () => {
  const customCategories: Category[] = [
    {
      id: 'cat-medical-supplies',
      name: 'مستلزمات طبية',
      nameEn: 'Fournitures médicales',
      color: '#059669'
    },
    {
      id: 'cat-cleaning',
      name: 'مواد التنظيف',
      nameEn: 'Produits de nettoyage',
      color: '#3B82F6'
    }
  ];

  it('correctly detects raw category ID placeholders', () => {
    expect(isCategoryIdPlaceholder('cat-1766123456', 'cat-1766123456')).toBe(true);
    expect(isCategoryIdPlaceholder('cat-medical-supplies', 'cat-medical-supplies')).toBe(true);
    expect(isCategoryIdPlaceholder('cat-all')).toBe(true);
    expect(isCategoryIdPlaceholder('')).toBe(true);
    expect(isCategoryIdPlaceholder(undefined)).toBe(true);
    expect(isCategoryIdPlaceholder('مستلزمات طبية', 'cat-medical-supplies')).toBe(false);
    expect(isCategoryIdPlaceholder('Fournitures médicales', 'cat-medical-supplies')).toBe(false);
  });

  it('resolves full Arabic and French category names for custom categories without leaking cat-... IDs', () => {
    const resolved = resolveCategoryNames({
      categoryId: 'cat-medical-supplies',
      categories: customCategories
    });

    expect(resolved.categoryId).toBe('cat-medical-supplies');
    expect(resolved.categoryName).toBe('مستلزمات طبية');
    expect(resolved.categoryNameFr).toBe('Fournitures médicales');
    expect(resolved.categoryNameEn).toBe('Fournitures médicales');
  });

  it('resolves built-in categories in both Arabic and French when not in custom array', () => {
    const resolved = resolveCategoryNames({
      categoryId: 'cat-oils-grains',
      categories: []
    });

    expect(resolved.categoryId).toBe('cat-oils-grains');
    expect(resolved.categoryName).toBe('زيوت ومواد دهنية');
    expect(resolved.categoryNameFr).toBe('Huiles & Matières Grasses');
  });

  it('formats clean category display parts with primary Arabic and secondary French', () => {
    const parts = formatCategoryDisplayParts({
      categoryId: 'cat-medical-supplies',
      categoryName: 'مستلزمات طبية',
      categoryNameFr: 'Fournitures médicales'
    });

    expect(parts.primary).toBe('مستلزمات طبية');
    expect(parts.secondary).toBe('Fournitures médicales');
    expect(parts.combined).toBe('مستلزمات طبية (Fournitures médicales)');
  });

  it('enriches a product payload with categoryName, categoryNameFr, and categoryNameEn', () => {
    const baseProduct: Partial<Product> = {
      id: 'prod-stethoscope',
      name: 'سماعة طبية',
      categoryId: 'cat-medical-supplies',
      price: 250
    };

    const enriched = enrichProductWithCategoryNames(baseProduct, customCategories);

    expect(enriched.categoryName).toBe('مستلزمات طبية');
    expect(enriched.categoryNameFr).toBe('Fournitures médicales');
    expect(enriched.categoryNameEn).toBe('Fournitures médicales');
  });

  it('maps enriched product to Supabase row including category_name, category_name_fr, and category_name_en', () => {
    const product: Product = {
      id: 'prod-mask',
      name: 'كمامات جراحية',
      nameEn: 'Masques chirurgicaux',
      categoryId: 'cat-medical-supplies',
      categoryName: 'مستلزمات طبية',
      categoryNameFr: 'Fournitures médicales',
      categoryNameEn: 'Fournitures médicales',
      price: 25,
      costPrice: 15,
      stock: 100,
      lowStockThreshold: 10,
      unitType: 'box',
      sku: 'SKU-MASK',
      barcode: '6281112223334',
      published: true,
      is_published: true,
      updatedAt: Date.now()
    };

    const row = mapProductToSupabaseRow(product);

    expect(row.category_id).toBe('cat-medical-supplies');
    expect(row.category_name).toBe('مستلزمات طبية');
    expect(row.category_name_fr).toBe('Fournitures médicales');
    expect(row.category_name_en).toBe('Fournitures médicales');
  });

  it('maps Supabase row to product preserving category_name and category_name_fr even on customer device with zero local categories', () => {
    const rawRow = {
      id: 'prod-remote-1',
      name: 'مقياس حرارة رقمي',
      name_en: 'Thermomètre digital',
      category_id: 'cat-medical-supplies',
      category_name: 'مستلزمات طبية',
      category_name_fr: 'Fournitures médicales',
      category_name_en: 'Fournitures médicales',
      price: 90,
      cost_price: 50,
      stock: 20,
      unit_type: 'piece',
      barcode: '6284445556667',
      is_published: true,
      updated_at: '2026-12-20T12:00:00.000Z'
    };

    const { product } = mapSupabaseRowToProduct(rawRow);

    expect(product).toBeDefined();
    expect(product?.categoryId).toBe('cat-medical-supplies');
    expect(product?.categoryName).toBe('مستلزمات طبية');
    expect(product?.categoryNameFr).toBe('Fournitures médicales');
    expect(product?.categoryNameEn).toBe('Fournitures médicales');
  });

  it('converts Supabase product row into storefront product with full Arabic and French category names', () => {
    const storefrontProd = docToStorefrontProduct('prod-remote-1', {
      name: 'مقياس حرارة رقمي',
      price: 90,
      stock: 20,
      categoryId: 'cat-medical-supplies',
      category_name: 'مستلزمات طبية',
      category_name_fr: 'Fournitures médicales',
      unitType: 'piece'
    });

    expect(storefrontProd.categoryId).toBe('cat-medical-supplies');
    expect(storefrontProd.categoryName).toBe('مستلزمات طبية');
    expect(storefrontProd.categoryNameFr).toBe('Fournitures médicales');
  });

  it('resolves fallback category labels accurately in Arabic and French', () => {
    const arLabel = resolveCategoryLabelFallback('cat-medical-supplies', customCategories, true);
    const frLabel = resolveCategoryLabelFallback('cat-medical-supplies', customCategories, false);

    expect(arLabel).toBe('مستلزمات طبية');
    expect(frLabel).toBe('Fournitures médicales');
  });
});
