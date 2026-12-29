import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SUPABASE_BESTSELLERS_CACHE_KEY,
  SUPABASE_CATEGORIES_CACHE_KEY,
  SUPABASE_EAR_REQUESTS_CACHE_KEY,
  SUPABASE_IMAGE_FETCH_CHUNK_SIZE,
  SUPABASE_LAST_SYNCED_AT_KEY,
  SUPABASE_PRODUCTS_CACHE_KEY,
  SUPABASE_PRODUCTS_CACHE_TTL_MS,
  SUPABASE_PRODUCTS_PAGE_SIZE,
  SUPABASE_SETTINGS_CACHE_KEY,
  buildProductSelectString,
  clearSupabaseLastSyncedAt,
  fetchBestsellerProductsFromSupabase,
  fetchCategoriesFromSupabase,
  fetchProductImagesFromSupabase,
  fetchProductsFromSupabase,
  fetchProductsPageFromSupabase,
  fetchPublishedProductsFromSupabase,
  fetchRawEarRequestsFromSupabase,
  fetchStoreSettingsFromSupabase,
  getSupabaseLastSyncedAt,
  invalidateSupabaseProductsCache,
  mapProductToSupabaseRow,
  mergeLocalAndSupabaseProducts,
  resetSupabaseSyncStateForTests,
  setSupabaseLastSyncedAt,
  subscribeShopEarRequestsFromSupabase,
  subscribeWebsiteEyeFromSupabase,
  syncProductsWithSupabase,
  toCloudinaryOnlyImageUrl,
  unpublishSingleProductInSupabase
} from '../supabaseSync';
import { loadSupabaseUsageState } from '../supabaseUsageGuard';
import {
  CLOUDFLARE_WORKER_CACHE_TTL_MS,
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
  const prevUrl = process.env.VITE_SUPABASE_URL;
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
    process.env.VITE_SUPABASE_URL = 'https://bievmhnziumddtwmmgyz.supabase.co';
    process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key';
  });

  afterEach(() => {
    vi.restoreAllMocks();
    mockOnline = true;
    process.env.VITE_SUPABASE_URL = prevUrl;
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

  it('runs Full Sync on first run and Delta Sync with 5-minute overlap afterwards, advancing watermark only from server max updated_at', async () => {
    clearSupabaseLastSyncedAt();
    expect(getSupabaseLastSyncedAt()).toBeNull();

    const capturedUrls: string[] = [];
    const serverTime1 = '2026-12-20T10:00:00.000Z';
    const serverTime2 = '2026-12-20T10:30:00.000Z';

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      capturedUrls.push(url);
      if (url.includes('updated_at=gt.')) {
        return new Response(
          JSON.stringify([
            {
              id: 'p2',
              name: 'سكر معدل',
              price: 11,
              cost: 8,
              stock: 20,
              updated_at: serverTime2,
              is_published: true
            }
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify([
          {
            id: 'p1',
            name: 'أتاي',
            price: 15,
            cost: 10,
            stock: 10,
            updated_at: serverTime1,
            is_published: true
          }
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const first = await syncProductsWithSupabase({
      localProducts: [],
      localDeletedMap: {}
    });
    expect(first.success).toBe(true);
    expect(first.syncMode).toBe('full');
    expect(getSupabaseLastSyncedAt()).toBe(serverTime1);
    expect(localStorageMock.getItem(SUPABASE_LAST_SYNCED_AT_KEY)).toBe(serverTime1);

    // Second sync should use Delta mode with 5-minute overlap before serverTime1 (09:55:00Z)
    const oldLocal = makeProduct({
      id: 'p-old',
      name: 'قديم',
      updatedAt: Date.parse('2026-12-19T00:00:00.000Z')
    });
    const delta = await syncProductsWithSupabase({
      localProducts: [oldLocal],
      localDeletedMap: {}
    });
    expect(delta.success).toBe(true);
    expect(delta.syncMode).toBe('delta');
    expect(delta.pushedCount).toBe(0); // oldLocal must NOT be re-pushed in delta mode
    expect(getSupabaseLastSyncedAt()).toBe(serverTime2);

    const deltaUrl = capturedUrls.find((u) => u.includes('updated_at=gt.'));
    expect(deltaUrl).toBeDefined();
    expect(decodeURIComponent(deltaUrl!)).toContain('2026-12-20T09:55:00.000Z');

    // Explicit fullSync ignores watermark
    const explicitFull = await syncProductsWithSupabase({
      localProducts: [],
      localDeletedMap: {},
      fullSync: true
    });
    expect(explicitFull.syncMode).toBe('full');

    // Usage Guard should have recorded real bytes from the requests above
    expect(loadSupabaseUsageState().usedBytes).toBeGreaterThan(125 * 1024 * 1024);
  });

  it('does not push unchanged local products during delta merge', () => {
    const cutoffMs = Date.parse('2026-12-20T09:55:00.000Z');
    const oldLocal = makeProduct({
      id: 'old-1',
      updatedAt: Date.parse('2026-12-19T08:00:00.000Z')
    });
    const newLocal = makeProduct({
      id: 'new-1',
      updatedAt: Date.parse('2026-12-20T09:58:00.000Z')
    });
    const res = mergeLocalAndSupabaseProducts({
      localProducts: [oldLocal, newLocal],
      remoteRows: [],
      isDelta: true,
      deltaCutoffMs: cutoffMs
    });
    expect(res.mergedProducts.map((p) => p.id)).toEqual(['old-1', 'new-1']);
    expect(res.productsToPush.map((p) => p.id)).toEqual(['new-1']);
  });

  it('chunks fetchProductImagesFromSupabase instead of dropping filter when >100 IDs', async () => {
    const ids = Array.from({ length: 160 }, (_, i) => `prod-${i}`);
    const urls: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      urls.push(String(input));
      return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
    });

    await fetchProductImagesFromSupabase(ids);
    const expectedChunks = Math.ceil(ids.length / SUPABASE_IMAGE_FETCH_CHUNK_SIZE);
    expect(urls).toHaveLength(expectedChunks);
    for (const u of urls) {
      expect(u).toContain('product_id=in.');
    }
  });

  it('unpublishes a single product via direct PATCH with updated_at and return=minimal', async () => {
    let capturedUrl = '';
    let capturedInit: RequestInit | undefined;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      capturedUrl = String(input);
      capturedInit = init;
      return new Response(null, { status: 204 });
    });

    const res = await unpublishSingleProductInSupabase('prod-xyz');
    expect(res.success).toBe(true);
    expect(capturedUrl).toContain('id=eq.prod-xyz');
    expect(capturedInit?.method).toBe('PATCH');
    const body = JSON.parse(String(capturedInit?.body || '{}')) as Record<string, unknown>;
    expect(body.is_published).toBe(false);
    expect(typeof body.updated_at).toBe('string');
    const headers = capturedInit?.headers as Record<string, string>;
    expect(headers?.Prefer).toBe('return=minimal');
  });

  it('caches ear_requests for 10 minutes and applies limit=200', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      expect(String(input)).toContain('limit=200');
      expect(String(input)).toContain('order=created_at.desc');
      return new Response(JSON.stringify([{ id: 1, search_term: 'أتاي', count: 3 }]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    });

    const first = await fetchRawEarRequestsFromSupabase();
    expect(first.rows).toHaveLength(1);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(localStorageMock.getItem(SUPABASE_EAR_REQUESTS_CACHE_KEY)).not.toBeNull();

    const second = await fetchRawEarRequestsFromSupabase();
    expect(second.fromCache).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    setSupabaseLastSyncedAt('2026-12-20T10:00:00.000Z');
    await fetchRawEarRequestsFromSupabase({ forceRefresh: true });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('excludes cost and cost_price on public website Supabase queries while keeping POS queries intact', async () => {
    const requestedUrls: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      requestedUrls.push(url);
      if (url.includes('/rest/v1/kadi_product_images')) {
        return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response(
        JSON.stringify([
          {
            id: 'pub-1',
            name: 'أتاي سلطان',
            price: 25,
            stock: 12,
            image_url: 'https://res.cloudinary.com/demo/image/upload/tea.jpg',
            is_published: true,
            sold_count: 5,
            is_bestseller: true
          }
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const pubPage = await fetchProductsPageFromSupabase({
      page: 0,
      pageSize: 20,
      publishedOnly: true,
      forceRefresh: true
    });
    const pubAll = await fetchPublishedProductsFromSupabase({ forceRefresh: true });
    const pubBest = await fetchBestsellerProductsFromSupabase({ forceRefresh: true });
    const posPage = await fetchProductsPageFromSupabase({
      page: 0,
      pageSize: 20,
      publishedOnly: false,
      forceRefresh: true
    });

    const prodUrls = requestedUrls.filter((u) => u.includes('/rest/v1/kadi_products'));
    expect(prodUrls.length).toBeGreaterThanOrEqual(4);

    // First 3 URLs are public storefront paths: must NEVER request cost or cost_price
    for (const u of prodUrls.slice(0, 3)) {
      const selectParam = decodeURIComponent(new URL(u).searchParams.get('select') || '');
      const cols = selectParam.split(',').map((c) => c.trim());
      expect(cols).not.toContain('cost');
      expect(cols).not.toContain('cost_price');
      expect(cols).toContain('price');
      expect(cols).toContain('image_url');
    }

    // 4th URL is POS path: keeps cost column untouched
    const posCols = decodeURIComponent(new URL(prodUrls[3]).searchParams.get('select') || '')
      .split(',')
      .map((c) => c.trim());
    expect(posCols).toContain('cost');

    // Public products still display name, price, and image cleanly
    for (const res of [pubPage, pubAll, pubBest]) {
      expect(res.success).toBe(true);
      expect(res.products[0].name).toBe('أتاي سلطان');
      expect(res.products[0].price).toBe(25);
      expect(res.products[0].imageUrl).toBe('https://res.cloudinary.com/demo/image/upload/tea.jpg');
    }
    expect(posPage.success).toBe(true);
  });

  it('caches Worker catalog, bestsellers, and categories for 10 minutes and deduplicates concurrent in-flight requests', async () => {
    expect(CLOUDFLARE_WORKER_CACHE_TTL_MS).toBe(SUPABASE_PRODUCTS_CACHE_TTL_MS);

    let settingsHits = 0;
    let categoriesHits = 0;
    let bestsellersHits = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/rest/v1/store_settings')) {
        settingsHits += 1;
        await new Promise((r) => setTimeout(r, 15));
        return new Response(JSON.stringify([{ id: 1, store_name: 'Kadi' }]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      }
      if (url.includes('/rest/v1/kadi_categories')) {
        categoriesHits += 1;
        await new Promise((r) => setTimeout(r, 15));
        return new Response(JSON.stringify([{ id: 'cat-1', name: 'تجميل' }]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      }
      if (url.includes('/rest/v1/kadi_products')) {
        bestsellersHits += 1;
        return new Response(
          JSON.stringify([
            {
              id: 'b-1',
              name: 'كريم',
              price: 20,
              stock: 5,
              is_published: true,
              is_bestseller: true,
              sold_count: 3
            }
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
    });

    // Concurrent calls share a single in-flight request
    await Promise.all([
      fetchStoreSettingsFromSupabase(),
      fetchStoreSettingsFromSupabase()
    ]);
    expect(settingsHits).toBe(1);

    await Promise.all([
      fetchCategoriesFromSupabase(),
      fetchCategoriesFromSupabase()
    ]);
    expect(categoriesHits).toBe(1);
    expect(localStorageMock.getItem(SUPABASE_CATEGORIES_CACHE_KEY)).not.toBeNull();

    // Cached repeat call triggers 0 extra hits
    await fetchCategoriesFromSupabase();
    expect(categoriesHits).toBe(1);

    // Bestsellers cached for 10 min independently when published cache is absent
    const b1 = await fetchBestsellerProductsFromSupabase();
    expect(b1.success).toBe(true);
    expect(bestsellersHits).toBe(1);
    expect(localStorageMock.getItem(SUPABASE_BESTSELLERS_CACHE_KEY)).not.toBeNull();

    const b2 = await fetchBestsellerProductsFromSupabase();
    expect(b2.fromCache).toBe(true);
    expect(bestsellersHits).toBe(1);
  });
});
