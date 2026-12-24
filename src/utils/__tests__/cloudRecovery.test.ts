import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import {
  mergeRecoveredProductsNonDestructively,
  pullProductsFromSupabaseReadOnly
} from '../cloudRecovery';
import type { Product } from '../../types';

function makeProduct(overrides: Partial<Product> & { id: string; name: string }): Product {
  return {
    categoryId: 'cat-1',
    price: 10,
    costPrice: 6,
    stock: 5,
    lowStockThreshold: 2,
    unitType: 'piece',
    ...overrides
  } as Product;
}

describe('cloudRecovery', () => {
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
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('keeps local products and adds missing remote products without deleting anything', () => {
    const local = [
      makeProduct({ id: 'p1', name: 'سكر', price: 12, updatedAt: 200 }),
      makeProduct({ id: 'p2', name: 'شاي', price: 25, updatedAt: 100 })
    ];
    const remote = [
      makeProduct({ id: 'p1', name: 'سكر قديم', price: 10, updatedAt: 150 }),
      makeProduct({
        id: 'p2',
        name: 'شاي جديد',
        price: 28,
        updatedAt: 250,
        imageUrl: 'https://res.cloudinary.com/demo/image/upload/tea.jpg'
      }),
      makeProduct({ id: 'p3', name: 'زيت', price: 22, updatedAt: 300 })
    ];

    const result = mergeRecoveredProductsNonDestructively(local, remote);
    expect(result.merged).toHaveLength(3);
    expect(result.addedCount).toBe(1);
    expect(result.updatedCount).toBe(1);
    expect(result.merged.find((p) => p.id === 'p1')?.price).toBe(12);
    expect(result.merged.find((p) => p.id === 'p2')?.price).toBe(28);
    expect(result.merged.find((p) => p.id === 'p3')?.name).toBe('زيت');
  });

  it('never calls Supabase when supabaseEnabled is false', async () => {
    mockLocalStorage.setItem('supabaseEnabled', 'false');
    mockLocalStorage.setItem('kadi_supabase_enabled_v1', 'false');
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    const res = await pullProductsFromSupabaseReadOnly();
    expect(res.success).toBe(false);
    expect(res.products).toHaveLength(0);
    expect(res.error).toContain('OFF');
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
