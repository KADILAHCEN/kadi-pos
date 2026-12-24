import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../../types';
import {
  clearSupabaseLastSyncedAt,
  extractMissingColumnFromSupabaseError,
  fetchProductsFromSupabase,
  fetchSupabaseProductCountsAudit,
  mergeLocalAndSupabaseProducts,
  resetSupabaseSyncStateForTests,
  setSupabaseLastSyncedAt,
  syncProductsWithSupabase
} from '../supabaseSync';
import { pullProductsFromSupabaseReadOnly } from '../cloudRecovery';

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

describe('supabase product download & bidirectional merge fixes (1.0.145)', () => {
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

  it('extracts missing column names cleanly from PostgREST PGRST204 and Postgres 42703 errors', () => {
    expect(
      extractMissingColumnFromSupabaseError('column kadi_products.sold_count does not exist', '42703')
    ).toBe('sold_count');
    expect(
      extractMissingColumnFromSupabaseError(
        "Could not find the 'deleted' column of 'kadi_products' in the schema cache",
        'PGRST204'
      )
    ).toBe('deleted');
    expect(extractMissingColumnFromSupabaseError('column "image_2" does not exist', '42703')).toBe('image_2');
  });

  it('downloads all 402 products across 5 paginated requests even when live table lacks optional columns', async () => {
    const LIVE_COLUMNS = new Set([
      'id',
      'name',
      'barcode',
      'price',
      'cost',
      'stock',
      'category',
      'unit',
      'image_url',
      'created_at',
      'updated_at',
      'expiry_date',
      'is_published'
    ]);

    const allRemoteRows = Array.from({ length: 402 }, (_, idx) => ({
      id: `uuid-${String(idx + 1).padStart(4, '0')}`,
      name: `سلعة ${idx + 1}`,
      barcode: `611${String(idx + 1).padStart(10, '0')}`,
      price: 15 + (idx % 20),
      cost: 10,
      stock: 12,
      category: 'general',
      unit: 'piece',
      image_url: `https://res.cloudinary.com/demo/image/upload/p-${idx + 1}.jpg`,
      updated_at: '2026-12-20T10:00:00.000Z',
      is_published: idx < 24
    }));

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const rawUrl = String(input);
      const urlObj = new URL(rawUrl);

      if (urlObj.pathname.endsWith('/kadi_product_images')) {
        return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
      }

      const selectRaw = urlObj.searchParams.get('select') || '';
      const requestedCols = selectRaw
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);
      const missingCol = requestedCols.find((c) => !LIVE_COLUMNS.has(c));
      if (missingCol) {
        return new Response(
          JSON.stringify({
            code: '42703',
            details: null,
            hint: null,
            message: `column kadi_products.${missingCol} does not exist`
          }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }

      const offsetParam = Number(urlObj.searchParams.get('offset') || '0');
      const limitParam = Number(urlObj.searchParams.get('limit') || '100');
      const slice = allRemoteRows.slice(offsetParam, offsetParam + limitParam);
      return new Response(JSON.stringify(slice), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    });

    const syncRes = await syncProductsWithSupabase({
      localProducts: [
        makeProduct({
          id: 'local-only-uuid',
          name: 'سلعة محلية خاصة',
          updatedAt: Date.parse('2026-12-19T12:00:00.000Z')
        })
      ],
      localDeletedMap: {}
    });

    expect(syncRes.success).toBe(true);
    expect(syncRes.syncMode).toBe('full');
    expect(syncRes.pulledCount).toBe(402);
    expect(syncRes.newlyAddedCount).toBe(402);
    // All 402 remote items downloaded AND 1 local-only item preserved
    expect(syncRes.mergedProducts).toHaveLength(403);
    expect(syncRes.mergedProducts.some((p) => p.id === 'local-only-uuid')).toBe(true);
    expect(syncRes.mergedProducts.some((p) => p.id === 'uuid-0402')).toBe(true);

    // Also verify read-only pull & fetchProductsFromSupabase return all 402 without truncation
    resetSupabaseSyncStateForTests();
    const readOnlyRes = await pullProductsFromSupabaseReadOnly();
    expect(readOnlyRes.success).toBe(true);
    expect(readOnlyRes.products).toHaveLength(402);

    const fetchRes = await fetchProductsFromSupabase({ forceRefresh: true });
    expect(fetchRes.success).toBe(true);
    expect(fetchRes.products).toHaveLength(402);
  });

  it('automatically escalates stale delta watermark after upgrade until full catalog is verified', async () => {
    // Simulate older version watermark before v145 verification flag
    setSupabaseLastSyncedAt('2026-12-23T12:00:00.000Z');
    const seenUrls: string[] = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      seenUrls.push(url);
      if (url.includes('kadi_product_images')) {
        return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response(
        JSON.stringify([
          {
            id: 'old-remote-1',
            name: 'سلعة قديمة من 14 دجنبر',
            price: 18,
            cost: 12,
            stock: 5,
            updated_at: '2026-12-14T08:45:48.670Z',
            is_published: false
          }
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const res = await syncProductsWithSupabase({
      localProducts: [
        makeProduct({
          id: 'local-1',
          name: 'محلي 1',
          updatedAt: Date.parse('2026-12-23T10:00:00.000Z')
        })
      ],
      localDeletedMap: {}
    });

    expect(res.success).toBe(true);
    expect(res.syncMode).toBe('full');
    expect(res.mergedProducts.some((p) => p.id === 'old-remote-1')).toBe(true);
    expect(seenUrls.some((u) => u.includes('updated_at=gt.'))).toBe(false);
  });

  it('hides soft-deleted items while extracting their names & counts and preserving localImagePath on updates', () => {
    const res = mergeLocalAndSupabaseProducts({
      localProducts: [
        makeProduct({
          id: 'p-update',
          name: 'حليب قديم',
          price: 4,
          localImagePath: 'images/products/p-update.jpg',
          updatedAt: 1_700_000_000_000
        }),
        makeProduct({
          id: 'p-soft-del-local',
          name: 'بسكويت منتهي',
          updatedAt: 1_700_000_000_000
        })
      ],
      remoteRows: [
        {
          id: 'p-update',
          name: 'حليب محدث',
          price: 4.5,
          image_url: 'https://res.cloudinary.com/demo/image/upload/milk.jpg',
          updated_at: 1_700_000_500_000
        },
        {
          id: 'p-soft-del-local',
          name: 'بسكويت منتهي',
          deleted: true,
          updated_at: 1_700_000_500_000
        },
        {
          id: 'p-soft-del-remote-only',
          name: 'شيبس محذوف في السحابة',
          deleted: true,
          updated_at: 1_700_000_500_000
        },
        {
          id: 'p-new',
          name: 'عصير جديد',
          price: 12,
          updated_at: 1_700_000_500_000
        }
      ],
      localDeletedMap: {}
    });

    expect(res.mergedProducts.map((p) => p.id).sort()).toEqual(['p-new', 'p-update']);
    expect(res.mergedProducts.find((p) => p.id === 'p-update')?.localImagePath).toBe(
      'images/products/p-update.jpg'
    );
    expect(res.newlyAddedIds).toEqual(['p-new']);
    expect(res.updatedIds).toEqual(['p-update']);
    expect(res.newlyDeletedItems).toEqual([
      { id: 'p-soft-del-local', name: 'بسكويت منتهي' },
      { id: 'p-soft-del-remote-only', name: 'شيبس محذوف في السحابة' }
    ]);
  });

  it('audit helper respects supabaseEnabled OFF without making network requests', async () => {
    mockLocalStorage.setItem('supabaseEnabled', 'false');
    mockLocalStorage.setItem('kadi_supabase_enabled_v1', 'false');
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    const audit = await fetchSupabaseProductCountsAudit();
    expect(audit.enabled).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
