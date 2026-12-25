import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Category, Product } from '../../types';
import {
  buildOfflineCatalogSnapshotPayload,
  getOfflineCatalogStorageStats,
  saveOfflineCatalogSnapshotToDirectoryData
} from '../capacitorOfflineCatalogStorage';
import {
  mergeCategoriesNonDestructively,
  pullCategoriesFromSupabaseReadOnly,
  pullProductsFromSupabaseReadOnly,
  type SupabaseReadOnlyDownloadProgress
} from '../cloudRecovery';
import {
  clearSupabaseLastSyncedAt,
  resetSupabaseSyncStateForTests,
  setSupabaseEnabled
} from '../supabaseSync';

function makeProduct(overrides: Partial<Product> & { id: string }): Product {
  return {
    name: `سلعة ${overrides.id}`,
    nameEn: `Item ${overrides.id}`,
    sku: `SKU-${overrides.id}`,
    barcode: `611000${overrides.id}`,
    description: 'وصف السلعة الكامل أوفلاين',
    categoryId: 'cat-1',
    price: 25,
    semiWholesalePrice: 23,
    wholesalePrice: 20,
    costPrice: 16,
    stock: 40,
    lowStockThreshold: 5,
    unitType: 'piece',
    updatedAt: 1_760_000_000_000,
    ...overrides
  };
}

const SAMPLE_CATEGORIES: Category[] = [
  { id: 'cat-1', name: 'المشروبات', nameEn: 'Beverages', color: '#059669' },
  { id: 'cat-2', name: 'الحلويات', nameEn: 'Sweets', color: '#d97706' }
];

describe('offline internal catalog storage & manual cloud download (1.0.146)', () => {
  const storageMap = new Map<string, string>();
  const mockLocalStorage = {
    getItem: (key: string) => storageMap.get(key) ?? null,
    setItem: (key: string, value: string) => {
      storageMap.set(key, String(value));
    },
    removeItem: (key: string) => {
      storageMap.delete(key);
    },
    clear: () => {
      storageMap.clear();
    }
  };

  beforeEach(() => {
    storageMap.clear();
    vi.stubGlobal('localStorage', mockLocalStorage);
    resetSupabaseSyncStateForTests();
    clearSupabaseLastSyncedAt();
    vi.stubEnv('VITE_SUPABASE_URL', 'https://bievmhnziumddtwmmgyz.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'test-anon-key-placeholder');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('includes complete product fields (name, prices, stock, categoryName, description) + categories in snapshot and reacts live on add/delete', async () => {
    const p1 = makeProduct({ id: 'p-1', name: 'أتاي بلدي', price: 15, stock: 120, updatedAt: 1_760_000_100_000 });
    const p2 = makeProduct({ id: 'p-2', name: 'سكر قالب', price: 22, stock: 55, updatedAt: 1_760_000_200_000 });

    const payload = buildOfflineCatalogSnapshotPayload([p1, p2], SAMPLE_CATEGORIES, 1_760_000_200_000);
    expect(payload.productCount).toBe(2);
    expect(payload.categoryCount).toBe(2);
    expect(payload.products[0]).toMatchObject({
      id: 'p-1',
      name: 'أتاي بلدي',
      price: 15,
      stock: 120,
      categoryId: 'cat-1',
      categoryName: 'المشروبات',
      description: 'وصف السلعة الكامل أوفلاين'
    });

    await saveOfflineCatalogSnapshotToDirectoryData([p1, p2], SAMPLE_CATEGORIES, 1_760_000_200_000);
    const statsBefore = await getOfflineCatalogStorageStats([p1, p2], SAMPLE_CATEGORIES);
    expect(statsBefore.productCount).toBe(2);
    expect(statsBefore.categoryCount).toBe(2);
    expect(statsBefore.catalogFileBytes).toBeGreaterThan(0);
    expect(statsBefore.lastUpdatedAt).toBe(1_760_000_200_000);

    // Add a product -> stats update immediately
    const p3 = makeProduct({ id: 'p-3', name: 'قهوة', price: 30, stock: 18, updatedAt: 1_760_000_500_000 });
    await saveOfflineCatalogSnapshotToDirectoryData([p1, p2, p3], SAMPLE_CATEGORIES, 1_760_000_500_000);
    const statsAfterAdd = await getOfflineCatalogStorageStats([p1, p2, p3], SAMPLE_CATEGORIES);
    expect(statsAfterAdd.productCount).toBe(3);
    expect(statsAfterAdd.catalogFileBytes).toBeGreaterThan(statsBefore.catalogFileBytes);
    expect(statsAfterAdd.lastUpdatedAt).toBe(1_760_000_500_000);

    // Delete a product -> stats decrease immediately
    await saveOfflineCatalogSnapshotToDirectoryData([p1, p3], SAMPLE_CATEGORIES, 1_760_000_600_000);
    const statsAfterDelete = await getOfflineCatalogStorageStats([p1, p3], SAMPLE_CATEGORIES);
    expect(statsAfterDelete.productCount).toBe(2);
    expect(statsAfterDelete.lastUpdatedAt).toBe(1_760_000_600_000);
  });

  it('refuses cloud download and warns before starting when Supabase switch is OFF', async () => {
    setSupabaseEnabled(false);
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    const prodRes = await pullProductsFromSupabaseReadOnly();
    const catRes = await pullCategoriesFromSupabaseReadOnly();

    expect(prodRes.success).toBe(false);
    expect(prodRes.error).toContain('OFF');
    expect(catRes).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('reports live download progress across pages and aborts atomically without overwriting existing data if interrupted mid-download', async () => {
    setSupabaseEnabled(true);
    const page1Rows = Array.from({ length: 100 }, (_, i) => ({
      id: `remote-${i + 1}`,
      name: `سلعة سحابية ${i + 1}`,
      price: 10 + i,
      cost: 7,
      stock: 5,
      category: 'cat-1',
      unit: 'piece',
      updated_at: '2026-12-24T10:00:00.000Z'
    }));

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const urlObj = new URL(String(input));
      const offsetParam = Number(urlObj.searchParams.get('offset') || '0');
      if (offsetParam === 0) {
        return new Response(JSON.stringify(page1Rows), {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            'Content-Range': '0-99/250'
          }
        });
      }
      // Simulate mid-download interruption on page 2 cleanly without supabase-js retry backoff
      return new Response(
        JSON.stringify({ code: '57014', message: 'Network connection interrupted during page 2' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    });

    // Existing local snapshot must stay intact if page 2 interrupts
    const existingLocal = [makeProduct({ id: 'keep-local-1', name: 'سلعة أصلية محفوظة' })];
    await saveOfflineCatalogSnapshotToDirectoryData(existingLocal, SAMPLE_CATEGORIES, 1_760_000_999_000);

    const progressEvents: SupabaseReadOnlyDownloadProgress[] = [];
    const res = await pullProductsFromSupabaseReadOnly({
      onProgress: (p) => progressEvents.push(p)
    });

    expect(res.success).toBe(false);
    expect(res.products).toEqual([]);
    expect(progressEvents.length).toBeGreaterThanOrEqual(1);
    expect(progressEvents[0]).toMatchObject({
      page: 1,
      fetchedCount: 100,
      estimatedTotal: 250
    });

    // Existing snapshot metadata remained untouched
    const stats = await getOfflineCatalogStorageStats(existingLocal, SAMPLE_CATEGORIES);
    expect(stats.productCount).toBe(1);
    expect(stats.lastUpdatedAt).toBe(1_760_000_999_000);
  });

  it('merges categories non-destructively while keeping localImagePath and local-only categories', () => {
    const localCats: Category[] = [
      { id: 'cat-1', name: 'مشروبات محلية', nameEn: 'Drinks', localImagePath: 'categories/cat-1.jpg' },
      { id: 'cat-local', name: 'قسم محلي فقط', nameEn: 'Local Only' }
    ];
    const remoteCats: Category[] = [
      { id: 'cat-1', name: 'المشروبات', nameEn: 'Beverages', image: 'https://cdn.example/cat-1.jpg' },
      { id: 'cat-3', name: 'الألبان', nameEn: 'Dairy' }
    ];

    const res = mergeCategoriesNonDestructively(localCats, remoteCats);
    expect(res.addedCount).toBe(1);
    expect(res.updatedCount).toBe(1);
    expect(res.merged).toHaveLength(3);
    const mergedCat1 = res.merged.find((c) => c.id === 'cat-1');
    expect(mergedCat1?.name).toBe('المشروبات');
    expect(mergedCat1?.localImagePath).toBe('categories/cat-1.jpg');
    expect(res.merged.some((c) => c.id === 'cat-local')).toBe(true);
  });
});
