import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SUPABASE_PRODUCTS_CACHE_KEY,
  SUPABASE_PRODUCTS_CACHE_TTL_MS,
  SUPABASE_PRODUCTS_PAGE_SIZE,
  SUPABASE_SETTINGS_CACHE_KEY,
  buildProductSelectString,
  fetchProductsFromSupabase,
  fetchProductsPageFromSupabase,
  fetchPublishedProductsFromSupabase,
  fetchStoreSettingsFromSupabase,
  invalidateSupabaseProductsCache,
  mapProductToSupabaseRow,
  resetSupabaseSyncStateForTests,
  subscribeShopEarRequestsFromSupabase,
  subscribeWebsiteEyeFromSupabase,
  toCloudinaryOnlyImageUrl
} from '../supabaseSync';
import {
  WEBSITE_CATALOG_CACHE_KEY,
  WEBSITE_PAGE_SIZE,
  isSavedWebsiteCatalogFresh,
  saveWebsiteCatalogSnapshot,
  subscribePublicStorefrontCatalog
} from '../../website/catalogService';
import { fetchLiveSupabaseStoreMetrics } from '../supabaseAssistantData';
import type { Product } from '../../types';
import type { StorefrontCatalog } from '../../website/types';

function createLocalStorageMock() {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => (key in store ? store[key] : null),
    setItem: (key: string, value: string) => {
      store[key] = String(value);
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
    get length() {
      return Object.keys(store).length;
    },
    key: (idx: number) => Object.keys(store)[idx] ?? null
  };
}

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: overrides.id || 'prod-1',
    name: overrides.name || 'حليب سليم',
    nameEn: overrides.nameEn || 'Lait Salim',
    sku: overrides.sku || 'SKU-1',
    barcode: overrides.barcode || '611100000001',
    categoryId: overrides.categoryId || 'cat-dairy',
    price: overrides.price ?? 10,
    costPrice: overrides.costPrice ?? 8,
    stock: overrides.stock ?? 24,
    lowStockThreshold: overrides.lowStockThreshold ?? 5,
    unitType: overrides.unitType || 'piece',
    published: overrides.published ?? true,
    updatedAt: overrides.updatedAt ?? Date.now(),
    ...overrides
  };
}

describe('Supabase Egress Optimization (Cloudinary-only, Zero Realtime, 20-item Pagination, 10m Cache)', () => {
  const prevKey = process.env.VITE_SUPABASE_ANON_KEY;
  const origWindow = globalThis.window;
  const origNavigator = globalThis.navigator;
  const localStorageMock = createLocalStorageMock();
  let mockOnline = true;

  beforeAll(() => {
    const fakeWindow = {
      localStorage: localStorageMock,
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => true
    };
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      writable: true,
      value: fakeWindow
    });
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      writable: true,
      value: localStorageMock
    });
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      writable: true,
      value: {
        get onLine() {
          return mockOnline;
        }
      }
    });
  });

  afterAll(() => {
    if (origWindow !== undefined) {
      Object.defineProperty(globalThis, 'window', { configurable: true, writable: true, value: origWindow });
    } else {
      delete (globalThis as { window?: unknown }).window;
    }
    if (origNavigator !== undefined) {
      Object.defineProperty(globalThis, 'navigator', { configurable: true, writable: true, value: origNavigator });
    }
  });

  beforeEach(() => {
    mockOnline = true;
    localStorageMock.clear();
    resetSupabaseSyncStateForTests();
    process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key';
  });

  afterEach(() => {
    vi.restoreAllMocks();
    mockOnline = true;
    process.env.VITE_SUPABASE_ANON_KEY = prevKey;
  });

  it('keeps images in Cloudinary only and never sends Base64 data:image blobs to Supabase', () => {
    const cloudinaryUrl = 'https://res.cloudinary.com/kadi/image/upload/v1/milk.jpg';
    const dataUrl = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/';

    expect(toCloudinaryOnlyImageUrl(cloudinaryUrl)).toBe(cloudinaryUrl);
    expect(toCloudinaryOnlyImageUrl(dataUrl)).toBeNull();

    const rowWithBase64Only = mapProductToSupabaseRow(
      makeProduct({
        image: dataUrl,
        imageBase64: dataUrl,
        imageUrl: dataUrl
      })
    );
    expect(rowWithBase64Only.image_url).toBeNull();
    expect(JSON.stringify(rowWithBase64Only)).not.toContain('data:image/');

    const rowWithCloudinary = mapProductToSupabaseRow(
      makeProduct({
        image: dataUrl,
        imageBase64: dataUrl,
        imageUrl: cloudinaryUrl
      })
    );
    expect(rowWithCloudinary.image_url).toBe(cloudinaryUrl);
    expect(JSON.stringify(rowWithCloudinary)).not.toContain('data:image/');
  });

  it('uses explicit column projections everywhere and never sends select=*', async () => {
    const selectStr = buildProductSelectString();
    expect(selectStr).not.toContain('*');
    expect(selectStr).toContain('id');
    expect(selectStr).toContain('name');
    expect(selectStr).toContain('price');
    expect(selectStr).toContain('cost');
    expect(selectStr).toContain('stock');
    expect(selectStr).toContain('barcode');
    expect(selectStr).toContain('image_url');
    expect(selectStr).toContain('expiry_date');

    const requestedUrls: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      requestedUrls.push(url);
      if (url.includes('/rest/v1/store_settings')) {
        return new Response(JSON.stringify([{ id: 1, store_name: 'Kadi Grocery' }]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      }
      return new Response(
        JSON.stringify([
          {
            id: 'p1',
            name: 'أتاي',
            price: 15,
            cost: 12,
            stock: 10,
            barcode: '111',
            image_url: 'https://res.cloudinary.com/kadi/image/upload/tea.jpg',
            is_published: true
          }
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    await fetchProductsFromSupabase({ forceRefresh: true });
    await fetchPublishedProductsFromSupabase({ forceRefresh: true });
    await fetchStoreSettingsFromSupabase({ forceRefresh: true });
    await fetchLiveSupabaseStoreMetrics({ forceRefresh: true });

    expect(requestedUrls.length).toBeGreaterThanOrEqual(4);
    for (const url of requestedUrls) {
      expect(url).not.toContain('select=*');
      expect(url).toContain('select=');
    }
  });

  it('removes Supabase Realtime and recurring setInterval polling completely', () => {
    const intervalSpy = vi.spyOn(globalThis, 'setInterval');
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } })
    );

    const unsubEar = subscribeShopEarRequestsFromSupabase(() => {});
    const unsubEye = subscribeWebsiteEyeFromSupabase(() => {});
    const unsubWeb = subscribePublicStorefrontCatalog('storefront', () => {});

    expect(intervalSpy).not.toHaveBeenCalled();

    unsubEar();
    unsubEye();
    unsubWeb();
  });

  it('paginates exactly 20 products per page (limit=20 & offset=page*20)', async () => {
    expect(SUPABASE_PRODUCTS_PAGE_SIZE).toBe(20);
    expect(WEBSITE_PAGE_SIZE).toBe(20);

    const urls: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      urls.push(String(input));
      const rows = Array.from({ length: 20 }, (_, i) => ({
        id: `p_${urls.length}_${i}`,
        name: `سلعة ${i}`,
        price: 10,
        cost: 7,
        stock: 5,
        is_published: true
      }));
      return new Response(JSON.stringify(rows), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    });

    const p0 = await fetchProductsPageFromSupabase({ page: 0, pageSize: 20, forceRefresh: true });
    const p1 = await fetchProductsPageFromSupabase({ page: 1, pageSize: 20, forceRefresh: true });

    const productUrls = urls.filter((u) => u.includes('/rest/v1/kadi_products'));
    expect(p0.success).toBe(true);
    expect(p0.products).toHaveLength(20);
    expect(p0.hasMore).toBe(true);
    expect(productUrls[0]).toContain('limit=20');
    expect(productUrls[0]).not.toContain('offset=20');

    expect(p1.success).toBe(true);
    expect(p1.products).toHaveLength(20);
    expect(productUrls[1]).toContain('limit=20');
    expect(productUrls[1]).toContain('offset=20');
  });

  it('caches products & store_settings in localStorage for 10 minutes and invalidates on mutation', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/rest/v1/store_settings')) {
        return new Response(JSON.stringify([{ id: 1, store_name: 'متجر القاضي' }]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      }
      return new Response(
        JSON.stringify([
          {
            id: 'cached-1',
            name: 'سكر',
            price: 12,
            cost: 10,
            stock: 30,
            is_published: true
          }
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    // First call hits network (kadi_products + kadi_product_images)
    const first = await fetchProductsFromSupabase();
    expect(first.success).toBe(true);
    const countAfterFirstFetch = fetchSpy.mock.calls.length;
    expect(countAfterFirstFetch).toBeGreaterThan(0);
    expect(localStorageMock.getItem(SUPABASE_PRODUCTS_CACHE_KEY)).not.toBeNull();

    // Second call within 10 minutes returns from cache with 0 additional network calls
    const second = await fetchProductsFromSupabase();
    expect(second.success).toBe(true);
    expect(second.fromCache).toBe(true);
    expect(second.products[0].id).toBe('cached-1');
    expect(fetchSpy).toHaveBeenCalledTimes(countAfterFirstFetch);

    // Same for store_settings
    await fetchStoreSettingsFromSupabase();
    const countAfterSettingsFetch = fetchSpy.mock.calls.length;
    expect(countAfterSettingsFetch).toBe(countAfterFirstFetch + 1);
    expect(localStorageMock.getItem(SUPABASE_SETTINGS_CACHE_KEY)).not.toBeNull();
    await fetchStoreSettingsFromSupabase();
    expect(fetchSpy).toHaveBeenCalledTimes(countAfterSettingsFetch);

    // Invalidating cache triggers fresh fetch on next read
    invalidateSupabaseProductsCache();
    await fetchProductsFromSupabase();
    expect(fetchSpy.mock.calls.length).toBeGreaterThan(countAfterSettingsFetch);
  });

  it('serves stale cache when offline without failing', async () => {
    const stalePayload = {
      products: [makeProduct({ id: 'offline-1', name: 'دقيق' })],
      fetchedAt: Date.now() - (SUPABASE_PRODUCTS_CACHE_TTL_MS + 60_000),
      complete: true,
      hasMore: false
    };
    localStorageMock.setItem(SUPABASE_PRODUCTS_CACHE_KEY, JSON.stringify(stalePayload));
    mockOnline = false;

    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const res = await fetchProductsFromSupabase();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(res.success).toBe(true);
    expect(res.products).toHaveLength(1);
    expect(res.products[0].id).toBe('offline-1');
  });

  it('treats static website catalog cache as fresh for 10 minutes', () => {
    const catalog: StorefrontCatalog = {
      catalogId: 'storefront',
      storeName: 'متجر Kadi',
      currency: 'د.م',
      categories: [],
      products: [
        {
          id: 'w1',
          name: 'زيت',
          categoryId: 'general',
          price: 25,
          stock: 8,
          unitType: 'piece',
          published: true
        }
      ],
      sourceDocId: 'supabase:kadi_products',
      sourceLastUpdated: Date.now(),
      isPublished: true
    };
    saveWebsiteCatalogSnapshot(catalog);
    expect(localStorageMock.getItem(WEBSITE_CATALOG_CACHE_KEY)).not.toBeNull();
    expect(isSavedWebsiteCatalogFresh(catalog)).toBe(true);
    expect(
      isSavedWebsiteCatalogFresh({
        ...catalog,
        sourceLastUpdated: Date.now() - (SUPABASE_PRODUCTS_CACHE_TTL_MS + 5_000)
      })
    ).toBe(false);
  });
});
