import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../../types';
import {
  clearSupabaseLastSyncedAt,
  comparePendingItemsWithSupabaseReadOnly,
  discardPendingSyncItem,
  enqueuePendingSyncItem,
  enqueueSupabasePendingSyncIds,
  flushPendingSyncQueue,
  getPendingSyncInspectionList,
  getPendingSyncStats,
  loadPendingSyncQueue,
  loadSupabasePendingSyncIds,
  mergeLocalAndSupabaseProducts,
  pushProductsBatchToSupabase,
  resetSupabaseSyncStateForTests,
  setSupabaseEnabled,
  setSupabaseLastSyncedAt,
  syncProductsWithSupabase
} from '../supabaseSync';

function makeProduct(overrides: Partial<Product> & { id: string }): Product {
  return {
    name: `منتج ${overrides.id}`,
    nameEn: `Product ${overrides.id}`,
    sku: '',
    barcode: '',
    categoryId: 'general',
    price: 10,
    costPrice: 7,
    stock: 20,
    lowStockThreshold: 5,
    unitType: 'piece',
    updatedAt: 1_700_000_000_000,
    ...overrides
  };
}

describe('Safe Supabase Sync Direction, Pull-First & Stale Queue Protection', () => {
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
    vi.stubGlobal('navigator', { onLine: true });
    resetSupabaseSyncStateForTests();
    clearSupabaseLastSyncedAt();
    setSupabaseEnabled(true);
    vi.stubEnv('VITE_SUPABASE_URL', 'https://bievmhnziumddtwmmgyz.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'test-anon-key-placeholder');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('1) flushPendingSyncQueue skips stale queued items when Supabase has a newer updated_at and updates local instead', async () => {
    const staleTs = 1_700_000_100_000;
    const newerRemoteTs = 1_700_000_900_000;

    enqueuePendingSyncItem({
      id: 'p-stale',
      name: 'زيت قديم',
      barcode: '111',
      price: 40,
      cost: 30,
      stock: 3,
      category: 'oils',
      unit: 'liter',
      image_url: null,
      imageChanged: false,
      expiry_date: null,
      updated_at: new Date(staleTs).toISOString(),
      queuedAt: staleTs
    });

    const methodsCalled: string[] = [];
    globalThis.fetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const method = (init?.method || 'GET').toUpperCase();
      methodsCalled.push(method);
      if (method === 'GET') {
        return new Response(
          JSON.stringify([
            {
              id: 'p-stale',
              name: 'زيت محدث في Supabase',
              barcode: '111',
              price: 65,
              cost: 45,
              stock: 18,
              category: 'oils',
              unit: 'liter',
              deleted: false,
              updated_at: new Date(newerRemoteTs).toISOString()
            }
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      throw new Error(`Unexpected write method ${method} for stale pending item!`);
    }) as unknown as typeof fetch;

    const flushRes = await flushPendingSyncQueue([
      makeProduct({ id: 'p-stale', name: 'زيت قديم', price: 40, updatedAt: staleTs })
    ]);

    expect(methodsCalled).toEqual(['GET']);
    expect(flushRes.syncedCount).toBe(0);
    expect(flushRes.skippedStaleCount).toBe(1);
    expect(flushRes.remainingCount).toBe(0);
    expect(flushRes.updatedProducts).toHaveLength(1);
    expect(flushRes.updatedProducts[0].price).toBe(65);
    expect(flushRes.updatedProducts[0].name).toBe('زيت محدث في Supabase');
    expect(loadPendingSyncQueue()).toHaveLength(0);
    expect(loadSupabasePendingSyncIds()).toHaveLength(0);
  });

  it('2) syncProductsWithSupabase pulls FIRST, skips stale phone queue/IDs, and NEVER deletes products in Supabase by default', async () => {
    const staleTs = 1_700_000_100_000;
    const newerRemoteTs = 1_700_000_900_000;
    const newerLocalTs = 1_700_001_500_000;

    setSupabaseLastSyncedAt(new Date(staleTs).toISOString());
    enqueuePendingSyncItem({
      id: 'p-stale-queued',
      name: 'سعر قديم بالهاتف',
      barcode: '222',
      price: 12,
      cost: 8,
      stock: 1,
      category: 'general',
      unit: 'piece',
      image_url: null,
      imageChanged: false,
      expiry_date: null,
      updated_at: new Date(staleTs).toISOString(),
      queuedAt: staleTs
    });
    enqueueSupabasePendingSyncIds(['p-stale-bare', 'p-fresh-local']);

    const requestLog: Array<{ method: string; url: string; body?: string }> = [];
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = (init?.method || 'GET').toUpperCase();
      requestLog.push({
        method,
        url,
        body: typeof init?.body === 'string' ? init.body : undefined
      });

      if (method === 'GET') {
        return new Response(
          JSON.stringify([
            {
              id: 'p-stale-queued',
              name: 'نسخة Supabase الأحدث',
              price: 25,
              stock: 50,
              deleted: false,
              updated_at: new Date(newerRemoteTs).toISOString()
            },
            {
              id: 'p-stale-bare',
              name: 'معرف قديم أحدث في Supabase',
              price: 99,
              stock: 14,
              deleted: false,
              updated_at: new Date(newerRemoteTs).toISOString()
            },
            {
              id: 'p-fresh-local',
              name: 'تعديل جديد بالهاتف',
              price: 30,
              stock: 9,
              deleted: false,
              updated_at: new Date(staleTs).toISOString()
            }
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (method === 'POST' || method === 'PATCH') {
        return new Response(
          JSON.stringify([
            {
              id: 'p-fresh-local',
              name: 'تعديل جديد بالهاتف',
              price: 30,
              stock: 9,
              deleted: false,
              updated_at: new Date(newerLocalTs).toISOString()
            }
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      throw new Error(`Unexpected HTTP method ${method}`);
    }) as unknown as typeof fetch;

    const syncRes = await syncProductsWithSupabase({
      localProducts: [
        makeProduct({ id: 'p-stale-queued', name: 'سعر قديم بالهاتف', price: 12, updatedAt: staleTs }),
        makeProduct({ id: 'p-stale-bare', name: 'معرف قديم', price: 15, updatedAt: staleTs }),
        makeProduct({ id: 'p-fresh-local', name: 'تعديل جديد بالهاتف', price: 30, updatedAt: newerLocalTs })
      ],
      localDeletedMap: {
        'p-locally-deleted': {
          id: 'p-locally-deleted',
          deletedAt: newerLocalTs,
          name: 'منتج محذوف محلياً'
        }
      }
    });

    // First network request MUST be GET (pull-first), never PATCH/POST/DELETE
    expect(requestLog[0].method).toBe('GET');
    expect(requestLog.some((r) => r.method === 'DELETE')).toBe(false);

    // Only p-fresh-local may be pushed; neither p-stale-queued nor p-stale-bare may be pushed!
    const writeBodies = requestLog
      .filter((r) => r.method === 'POST' || r.method === 'PATCH')
      .map((r) => r.body || '')
      .join('\n');
    expect(writeBodies).toContain('p-fresh-local');
    expect(writeBodies).not.toContain('p-stale-queued');
    expect(writeBodies).not.toContain('p-stale-bare');

    expect(syncRes.success).toBe(true);
    expect(syncRes.deletedPushedCount).toBe(0);
    expect(syncRes.pushedCount).toBe(1);
    expect((syncRes.skippedStaleCount ?? 0)).toBeGreaterThanOrEqual(2);
    expect(syncRes.mergedProducts.find((p) => p.id === 'p-stale-queued')?.price).toBe(25);
    expect(syncRes.mergedProducts.find((p) => p.id === 'p-stale-bare')?.price).toBe(99);
    expect(syncRes.mergedProducts.find((p) => p.id === 'p-fresh-local')?.price).toBe(30);
    expect(loadPendingSyncQueue()).toHaveLength(0);
    expect(loadSupabasePendingSyncIds()).toHaveLength(0);
  });

  it('3) pushProductsBatchToSupabase with guardAgainstNewerRemote skips stale local items', async () => {
    const staleTs = 1_700_000_100_000;
    const newerRemoteTs = 1_700_000_900_000;
    enqueueSupabasePendingSyncIds(['p-old', 'p-new']);

    const pushedBodies: string[] = [];
    globalThis.fetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const method = (init?.method || 'GET').toUpperCase();
      if (method === 'GET') {
        return new Response(
          JSON.stringify([
            { id: 'p-old', name: 'أحدث', price: 80, deleted: false, updated_at: new Date(newerRemoteTs).toISOString() },
            { id: 'p-new', name: 'قديم عن بعد', price: 10, deleted: false, updated_at: new Date(staleTs).toISOString() }
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (method === 'POST') {
        pushedBodies.push(String(init?.body || ''));
        return new Response(String(init?.body || '[]'), { status: 200 });
      }
      return new Response('[]', { status: 200 });
    }) as unknown as typeof fetch;

    const batchRes = await pushProductsBatchToSupabase(
      [
        makeProduct({ id: 'p-old', price: 20, updatedAt: staleTs }),
        makeProduct({ id: 'p-new', price: 55, updatedAt: newerRemoteTs })
      ],
      { guardAgainstNewerRemote: true }
    );

    expect(batchRes.cloudSynced).toBe(true);
    expect(batchRes.savedCount).toBe(1);
    expect(batchRes.skippedStaleCount).toBe(1);
    expect(pushedBodies.join('')).toContain('p-new');
    expect(pushedBodies.join('')).not.toContain('p-old');
    expect(loadSupabasePendingSyncIds()).toEqual([]);
  });

  it('4) mergeLocalAndSupabaseProducts never pushes stale HTTP image or categoryName back when remote row is newer', () => {
    const merged = mergeLocalAndSupabaseProducts({
      localProducts: [
        makeProduct({
          id: 'p-remote-newer',
          name: 'اسم قديم',
          price: 10,
          categoryId: 'cat_oils',
          categoryName: 'الزيوت القديمة',
          image: 'https://res.cloudinary.com/demo/image/upload/stale-local.jpg',
          image_url: 'https://res.cloudinary.com/demo/image/upload/stale-local.jpg',
          updatedAt: 1000
        })
      ],
      remoteRows: [
        {
          id: 'p-remote-newer',
          name: 'اسم جديد في Supabase',
          price: 45,
          category: 'cat_oils',
          image_url: '',
          deleted: false,
          updated_at: 5000
        }
      ]
    });

    expect(merged.productsToPush).toEqual([]);
    const item = merged.mergedProducts.find((p) => p.id === 'p-remote-newer');
    expect(item?.name).toBe('اسم جديد في Supabase');
    expect(item?.price).toBe(45);
  });

  it('5) Pending inspector & read-only Supabase comparison work even when Supabase sync is OFF', async () => {
    setSupabaseEnabled(false);

    const oldTs = 1_700_000_100_000;
    const newerTs = 1_700_000_900_000;

    enqueuePendingSyncItem({
      id: 'item-1',
      name: 'أملو قديم',
      barcode: '101',
      price: 70,
      cost: 50,
      stock: 4,
      category: 'honey',
      unit: 'piece',
      image_url: null,
      imageChanged: false,
      expiry_date: null,
      updated_at: new Date(oldTs).toISOString(),
      queuedAt: oldTs,
      changedFields: ['price', 'stock']
    });
    enqueueSupabasePendingSyncIds(['item-2', 'item-3']);

    const localCatalog: Product[] = [
      makeProduct({ id: 'item-1', name: 'أملو قديم', price: 70, stock: 4, updatedAt: oldTs }),
      makeProduct({ id: 'item-2', name: 'عسل جديد محلياً', price: 180, stock: 12, updatedAt: newerTs }),
      makeProduct({ id: 'item-3', name: 'منتج مطابق', price: 30, stock: 5, updatedAt: newerTs })
    ];

    const entries = getPendingSyncInspectionList(localCatalog);
    expect(entries).toHaveLength(3);
    expect(entries.map((e) => e.id)).toEqual(['item-1', 'item-2', 'item-3']);
    expect(entries[0].localSource).toBe('both');
    expect(entries[1].localSource).toBe('pending_ids_only');

    const methodsCalled: string[] = [];
    globalThis.fetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      methodsCalled.push((init?.method || 'GET').toUpperCase());
      return new Response(
        JSON.stringify([
          {
            id: 'item-1',
            name: 'أملو جديد في Supabase',
            price: 95,
            stock: 20,
            deleted: false,
            updated_at: new Date(newerTs).toISOString()
          },
          {
            id: 'item-2',
            name: 'عسل قديم في Supabase',
            price: 150,
            stock: 2,
            deleted: false,
            updated_at: new Date(oldTs).toISOString()
          },
          {
            id: 'item-3',
            name: 'منتج مطابق',
            price: 30,
            stock: 5,
            deleted: false,
            updated_at: new Date(newerTs).toISOString()
          }
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as unknown as typeof fetch;

    const cmp = await comparePendingItemsWithSupabaseReadOnly(entries);
    expect(cmp.ok).toBe(true);
    expect(methodsCalled).toEqual(['GET']);
    expect(cmp.results['item-1'].status).toBe('older_local');
    expect(cmp.results['item-1'].differences).toEqual(expect.arrayContaining(['الاسم', 'السعر', 'المخزون']));
    expect(cmp.results['item-2'].status).toBe('newer_local');
    expect(cmp.results['item-3'].status).toBe('equal');

    // Discarding one stale pending item leaves remaining count at 2 and never touches products
    const statsAfterDiscard = discardPendingSyncItem('item-1');
    expect(statsAfterDiscard.count).toBe(2);
    expect(getPendingSyncStats().count).toBe(2);
  });
});
