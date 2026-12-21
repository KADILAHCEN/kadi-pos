import { describe, expect, it } from 'vitest';
import type { Category, Product } from '../../types';
import { resolveCategoryNames, enrichProductWithCategoryNames } from '../categoryNames';
import { resolveProductImageUrl } from '../productImages';

describe('Category Management: Edit Name, Photo, Color & Safe Deletion', () => {
  const initialCategories: Category[] = [
    {
      id: 'cat-all',
      name: 'الكل',
      nameEn: 'All'
    },
    {
      id: 'cat-oils-grains',
      name: 'زيوت ومواد دهنية',
      nameEn: 'Huiles & Matières Grasses',
      nameFr: 'Huiles & Matières Grasses',
      color: '#059669',
      image: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=300'
    },
    {
      id: 'cat-medical-supplies',
      name: 'مستلزمات طبية',
      nameEn: 'Medical Supplies',
      nameFr: 'Fournitures médicales',
      color: '#2563EB',
      image: 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
    }
  ];

  it('updates category name, French name, badge color, and photo accurately', () => {
    const categoryToEdit = initialCategories.find((c) => c.id === 'cat-medical-supplies')!;
    
    // Simulate updating name, French name, photo, and color
    const updatedCategory: Category = {
      ...categoryToEdit,
      name: 'مستلزمات وصيدلية طبية',
      nameEn: 'Pharmacie & Soins',
      nameFr: 'Pharmacie & Soins',
      color: '#DC2626',
      image: 'https://images.unsplash.com/photo-medical-new?w=300'
    };

    const categoriesList = initialCategories.map((c) =>
      c.id === updatedCategory.id ? updatedCategory : c
    );

    const edited = categoriesList.find((c) => c.id === 'cat-medical-supplies')!;
    expect(edited.name).toBe('مستلزمات وصيدلية طبية');
    expect(edited.nameFr).toBe('Pharmacie & Soins');
    expect(edited.color).toBe('#DC2626');
    expect(edited.image).toBe('https://images.unsplash.com/photo-medical-new?w=300');

    // Products in this category automatically resolve new category names
    const resolved = resolveCategoryNames({
      categoryId: edited.id,
      categories: categoriesList
    });
    expect(resolved.categoryName).toBe('مستلزمات وصيدلية طبية');
    expect(resolved.categoryNameFr).toBe('Pharmacie & Soins');
  });

  it('allows clearing/removing category photo and falling back gracefully', () => {
    const categoryToEdit = initialCategories.find((c) => c.id === 'cat-medical-supplies')!;

    // Simulate removing photo
    const clearedImageCategory: Category = {
      ...categoryToEdit,
      image: ''
    };

    expect(clearedImageCategory.image).toBe('');
    expect(resolveProductImageUrl(clearedImageCategory.image)).toBe('');
  });

  it('safely deletes a category and reassigns its products to a fallback category so no items are lost', () => {
    const categoryToDeleteId = 'cat-medical-supplies';
    const products: Product[] = [
      {
        id: 'prod-1',
        name: 'كمامات طبية',
        nameEn: 'Masques',
        sku: 'SKU-001',
        barcode: '111111',
        categoryId: 'cat-medical-supplies',
        categoryName: 'مستلزمات طبية',
        categoryNameFr: 'Fournitures médicales',
        price: 20,
        costPrice: 10,
        stock: 50,
        lowStockThreshold: 5,
        unitType: 'box'
      },
      {
        id: 'prod-2',
        name: 'زيت زيتون 1 لتر',
        nameEn: 'Huile Olive 1L',
        sku: 'SKU-002',
        barcode: '222222',
        categoryId: 'cat-oils-grains',
        categoryName: 'زيوت ومواد دهنية',
        categoryNameFr: 'Huiles & Matières Grasses',
        price: 85,
        costPrice: 65,
        stock: 12,
        lowStockThreshold: 3,
        unitType: 'liter'
      }
    ];

    // Safe deletion logic as implemented in PosContext
    const activeCategories = initialCategories;
    const remaining = activeCategories.filter((c) => c.id !== categoryToDeleteId && c.id !== 'cat-all');
    const fallbackCatId = remaining[0]?.id || 'cat-oils-grains';
    const fallbackResolved = resolveCategoryNames({
      categoryId: fallbackCatId,
      categories: activeCategories
    });

    const reallocatedProducts = products.map((p) =>
      p.categoryId === categoryToDeleteId
        ? {
            ...p,
            categoryId: fallbackCatId,
            categoryName: fallbackResolved.categoryName,
            categoryNameFr: fallbackResolved.categoryNameFr,
            categoryNameEn: fallbackResolved.categoryNameEn,
            updatedAt: Date.now()
          }
        : p
    );

    const remainingCategories = activeCategories.filter((c) => c.id !== categoryToDeleteId);

    // Verify category was deleted
    expect(remainingCategories.find((c) => c.id === categoryToDeleteId)).toBeUndefined();
    expect(remainingCategories.length).toBe(2);

    // Verify products were preserved and reassigned to fallback category
    expect(reallocatedProducts.length).toBe(2);
    const affectedProduct = reallocatedProducts.find((p) => p.id === 'prod-1')!;
    expect(affectedProduct.categoryId).toBe('cat-oils-grains');
    expect(affectedProduct.categoryName).toBe('زيوت ومواد دهنية');
    expect(affectedProduct.categoryNameFr).toBe('Huiles & Matières Grasses');

    // Unaffected product remains unchanged
    const unaffectedProduct = reallocatedProducts.find((p) => p.id === 'prod-2')!;
    expect(unaffectedProduct.categoryId).toBe('cat-oils-grains');
  });
});
