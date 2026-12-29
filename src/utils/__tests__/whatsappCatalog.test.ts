import { describe, expect, it } from 'vitest';
import type { Category, Product } from '../../types';
import {
  buildWhatsAppCatalogUrl,
  formatWhatsAppProductCopyText,
  groupPublishedProductsForWhatsApp,
  isValidWhatsAppCatalogPhone,
  loadWhatsAppAddedIds,
  normalizeWhatsAppCatalogPhone,
  prepareWhatsAppCatalogPhoneForSave,
  toggleWhatsAppAddedId,
  WHATSAPP_CATALOG_ADDED_STORAGE_KEY
} from '../whatsappCatalog';

function makeProduct(overrides: Partial<Product> & { id: string; name: string }): Product {
  return {
    id: overrides.id,
    name: overrides.name,
    nameEn: overrides.nameEn || overrides.name,
    sku: overrides.sku || overrides.id,
    barcode: overrides.barcode || '123456',
    categoryId: overrides.categoryId || 'cat-1',
    price: overrides.price ?? 25,
    costPrice: overrides.costPrice ?? 15,
    stock: overrides.stock ?? 10,
    lowStockThreshold: overrides.lowStockThreshold ?? 2,
    unitType: overrides.unitType || 'piece',
    description: overrides.description,
    imageUrl: overrides.imageUrl,
    image_url: overrides.image_url,
    published: overrides.published,
    is_published: overrides.is_published,
    deleted: overrides.deleted
  };
}

function makeMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    }
  };
}

describe('whatsappCatalog phone validation and URL building', () => {
  it('normalizes international numbers without + or spaces', () => {
    expect(normalizeWhatsAppCatalogPhone('+212 6 12-34-56-78')).toBe('212612345678');
    expect(normalizeWhatsAppCatalogPhone('00212612345678')).toBe('212612345678');
    expect(normalizeWhatsAppCatalogPhone('0612345678')).toBe('212612345678');
    expect(normalizeWhatsAppCatalogPhone('(212) 712.345.678')).toBe('212712345678');
  });

  it('rejects empty and invalid numbers', () => {
    expect(normalizeWhatsAppCatalogPhone('')).toBe('');
    expect(normalizeWhatsAppCatalogPhone('   ')).toBe('');
    expect(normalizeWhatsAppCatalogPhone('12345')).toBe('');
    expect(normalizeWhatsAppCatalogPhone('2126abc45678')).toBe('');
    expect(normalizeWhatsAppCatalogPhone('0123456789')).toBe('');
    expect(normalizeWhatsAppCatalogPhone('1234567890123456')).toBe('');
    expect(isValidWhatsAppCatalogPhone('abc')).toBe(false);
    expect(isValidWhatsAppCatalogPhone('212612345678')).toBe(true);
  });

  it('returns empty URL when phone is empty or invalid and wa.me/c link when valid', () => {
    expect(buildWhatsAppCatalogUrl('')).toBe('');
    expect(buildWhatsAppCatalogUrl('invalid')).toBe('');
    expect(buildWhatsAppCatalogUrl('+212 612 345 678')).toBe('https://wa.me/c/212612345678');
    expect(buildWhatsAppCatalogUrl('0612345678')).toBe('https://wa.me/c/212612345678');
  });

  it('prepares phone edits safely for saving and clearing', () => {
    expect(prepareWhatsAppCatalogPhoneForSave('  0612-34-56-78 ')).toEqual({
      ok: true,
      raw: '0612-34-56-78',
      normalized: '212612345678',
      catalogUrl: 'https://wa.me/c/212612345678',
      isCleared: false
    });

    expect(prepareWhatsAppCatalogPhoneForSave('   ')).toEqual({
      ok: true,
      raw: '',
      normalized: '',
      catalogUrl: '',
      isCleared: true
    });

    const invalid = prepareWhatsAppCatalogPhoneForSave('abc-123');
    expect(invalid.ok).toBe(false);
    expect(invalid.normalized).toBe('');
    expect(invalid.error).toBeTruthy();
  });
});

describe('formatWhatsAppProductCopyText', () => {
  it('copies name, clear sale price, and description without costPrice', () => {
    const text = formatWhatsAppProductCopyText(
      {
        name: 'زيت زيتون بكر',
        price: 85.5,
        description: 'إنتاج جديد ممتاز'
      },
      'د.م'
    );
    expect(text).toBe('زيت زيتون بكر\nالثمن: 85.5 د.م\nإنتاج جديد ممتاز');
  });

  it('omits description line when empty', () => {
    const text = formatWhatsAppProductCopyText(
      {
        name: 'شاي أخضر',
        price: 20,
        description: '   '
      },
      'د.م'
    );
    expect(text).toBe('شاي أخضر\nالثمن: 20 د.م');
  });
});

describe('groupPublishedProductsForWhatsApp', () => {
  const categories: Category[] = [
    { id: 'cat-a', name: 'زيوت', nameEn: 'Oils', color: '#059669' },
    { id: 'cat-b', name: 'مشروبات', nameEn: 'Drinks', color: '#0284C7' }
  ];

  const products: Product[] = [
    makeProduct({
      id: 'p1',
      name: 'زيت أركان',
      categoryId: 'cat-a',
      price: 120,
      costPrice: 70,
      is_published: true,
      image_url: 'https://example.com/1.jpg',
      description: 'أصلي'
    }),
    makeProduct({
      id: 'p2',
      name: 'زيت زيتون',
      categoryId: 'cat-a',
      price: 80,
      costPrice: 50,
      published: true,
      imageUrl: 'https://example.com/2.jpg'
    }),
    makeProduct({
      id: 'p3',
      name: 'منتج غير منشور',
      categoryId: 'cat-a',
      price: 30,
      costPrice: 10,
      is_published: false,
      published: false
    }),
    makeProduct({
      id: 'p4',
      name: 'منتج محذوف',
      categoryId: 'cat-b',
      price: 40,
      is_published: true,
      deleted: true
    }),
    makeProduct({
      id: 'p5',
      name: 'قهوة عربية',
      categoryId: 'cat-b',
      price: 35,
      costPrice: 20,
      is_published: true
    })
  ];

  it('includes published non-deleted products only, preserves category order, and strips costPrice', () => {
    const result = groupPublishedProductsForWhatsApp(products, categories, new Set(['p1']));
    expect(result.totalPublished).toBe(3);
    expect(result.totalAdded).toBe(1);
    expect(result.groups.map((g) => g.title)).toEqual(['زيوت', 'مشروبات']);
    expect(result.groups[0].totalCount).toBe(2);
    expect(result.groups[0].addedCount).toBe(1);
    expect(result.groups[1].totalCount).toBe(1);
    expect(result.groups[1].addedCount).toBe(0);

    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain('costPrice');
    expect(serialized).not.toContain('"cost"');
    expect(serialized).not.toContain('منتج غير منشور');
    expect(serialized).not.toContain('منتج محذوف');
  });

  it('filters by name search and hideAdded while keeping accurate total progress', () => {
    const hidden = groupPublishedProductsForWhatsApp(products, categories, new Set(['p1']), {
      hideAdded: true
    });
    expect(hidden.totalPublished).toBe(3);
    expect(hidden.totalAdded).toBe(1);
    expect(hidden.visibleCount).toBe(2);
    expect(hidden.groups[0].items.map((i) => i.id)).toEqual(['p2']);
    expect(hidden.groups[0].addedCount).toBe(1);
    expect(hidden.groups[0].totalCount).toBe(2);

    const searched = groupPublishedProductsForWhatsApp(products, categories, new Set(['p1']), {
      search: 'قهوه'
    });
    expect(searched.groups).toHaveLength(1);
    expect(searched.groups[0].items.map((i) => i.id)).toEqual(['p5']);
  });
});

describe('localStorage persistence for added WhatsApp items', () => {
  it('persists toggle state across reloads', () => {
    const storage = makeMemoryStorage();
    let added = loadWhatsAppAddedIds(storage);
    expect(added.size).toBe(0);

    added = toggleWhatsAppAddedId(added, 'p1', storage);
    added = toggleWhatsAppAddedId(added, 'p2', storage);
    expect(JSON.parse(storage.getItem(WHATSAPP_CATALOG_ADDED_STORAGE_KEY) || '[]')).toEqual([
      'p1',
      'p2'
    ]);

    const reloaded = loadWhatsAppAddedIds(storage);
    expect(reloaded.has('p1')).toBe(true);
    expect(reloaded.has('p2')).toBe(true);

    const afterUncheck = toggleWhatsAppAddedId(reloaded, 'p1', storage);
    expect(afterUncheck.has('p1')).toBe(false);
    expect(loadWhatsAppAddedIds(storage).has('p1')).toBe(false);
  });
});
