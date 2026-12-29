import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Category, Product } from '../../types';
import * as cloudinaryUpload from '../cloudinaryUpload';
import {
  CLOUDFLARE_PUBLISH_WORKER_URL,
  saveStoredPublishKey
} from '../cloudflarePublish';
import {
  CLOUDFLARE_PENDING_QUEUE_KEY,
  flushCloudflarePendingQueue,
  getCloudflarePendingStats,
  getCloudflareUsageSummary,
  isCloudflareEnabled,
  loadCloudflarePendingQueue,
  setCloudflareEnabled
} from '../cloudflareSyncControl';
import {
  flushAllCloudQueues,
  publishProductsUnified,
  testSingleProductDualSync,
  unpublishProductUnified,
  updateProductUnified
} from '../dualCloudSync';
import {
  deduplicateProductsByCanonicalIdentity,
  resolveCanonicalProductId
} from '../productSyncMetadata';
import {
  PENDING_SYNC_STORAGE_KEY,
  getPendingSyncStats,
  isSupabaseEnabled,
  loadPendingSyncQueue,
  loadSupabasePendingSyncIds,
  mergeLocalAndSupabaseProducts,
  resetSupabaseSyncStateForTests,
  savePendingSyncQueue,
  saveProductEditDirectToSupabase,
  enqueueSupabasePendingSyncIds,
  setSupabaseEnabled,
  type PendingProductSyncItem
} from '../supabaseSync';
import {
  fetchPublicStorefrontCatalog,
  invalidateCloudflareWorkerCatalogCache
} from '../../website/catalogService';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => {
      map.set(k, String(v));
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    clear: () => {
      map.clear();
    }
  };
}

function makeProduct(id: string, overrides: Partial<Product> = {}): Product {
  return {
    id,
    name: `منتج ${id}`,
    nameEn: `Product ${id}`,
    sku: `SKU-${id}`,
    barcode: `6111000${id}`,
    categoryId: 'cat-food',
    price: 45,
    costPrice: 30,
    stock: 20,
    lowStockThreshold: 4,
    unitType: 'piece',
    updatedAt: 1760000000000,
    ...overrides
  };
}

function makePendingItem(id: string, idx: number): PendingProductSyncItem {
  return {
    id,
    canonicalId: `cid-${id}`,
    syncVersion: 1,
    changedFields: ['price'],
    name: `سلعة معلقة ${idx}`,
    barcode: `611999${String(idx).padStart(4, '0')}`,
    price: 10 + idx,
    cost: 7 + idx,
    stock: 5 + idx,
    category: 'general',
    unit: 'piece',
    image_url: '',
    imageChanged: false,
    expiry_date: null,
    updated_at: new Date(1760000000000 + idx * 1000).toISOString(),
    queuedAt: 1760000000000 + idx * 1000
  };
}

const SAMPLE_CATEGORIES: Category[] = [
  { id: 'cat-all', name: 'الكل', nameEn: 'All', color: '#000000' },
  { id: 'cat-food', name: 'مواد غذائية', nameEn: 'Alimentation', color: '#10b981' }
];

describe('Dual Supabase + Cloudflare harmonious integration', () => {
  const origWindow = (globalThis as Record<string, unknown>).window;
  const origFetch = globalThis.fetch;
  const origNavigator = globalThis.navigator;
  let storage: ReturnType<typeof createMemoryStorage>;

  beforeEach(() => {
    storage = createMemoryStorage();
    vi.stubGlobal('localStorage', storage);
    vi.stubGlobal('window', {
      localStorage: storage,
      dispatchEvent: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      location: { origin: 'https://kadi-pos.pages.dev', hostname: 'kadi-pos.pages.dev' }
    });
    Object.defineProperty(globalThis, 'navigator', {
      value: { onLine: true },
      configurable: true
    });

    resetSupabaseSyncStateForTests();
    setSupabaseEnabled(true);
    setCloudflareEnabled(true);
    saveStoredPublishKey('secret-cf-test-key');
    invalidateCloudflareWorkerCatalogCache();
  });

  afterEach(() => {
    if (origWindow !== undefined) {
      (globalThis as Record<string, unknown>).window = origWindow;
    } else {
      delete (globalThis as Record<string, unknown>).window;
    }
    globalThis.fetch = origFetch;
    Object.defineProperty(globalThis, 'navigator', {
      value: origNavigator,
      configurable: true
    });
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('1) controls Supabase and Cloudflare independently (ON/OFF, queues, usage counters)', () => {
    expect(isSupabaseEnabled()).toBe(true);
    expect(isCloudflareEnabled()).toBe(true);

    setCloudflareEnabled(false);
    expect(isCloudflareEnabled()).toBe(false);
    expect(isSupabaseEnabled()).toBe(true);

    setSupabaseEnabled(false);
    setCloudflareEnabled(true);
    expect(isSupabaseEnabled()).toBe(false);
    expect(isCloudflareEnabled()).toBe(true);

    expect(getCloudflareUsageSummary().writesToday).toBe(0);
    expect(getPendingSyncStats().count).toBe(0);
    expect(getCloudflarePendingStats().count).toBe(0);
  });

  it('2) uploads image ONCE to Cloudinary with kadi_pos/{productId}/img_1 (no slot_) and sends the identical HTTPS image_url + canonical metadata to BOTH Supabase & Cloudflare', async () => {
    const sharedCloudinaryUrl =
      'https://res.cloudinary.com/demo/image/upload/v1/kadi_pos/p-single-img/img_1.jpg';

    const cloudinarySpy = vi
      .spyOn(cloudinaryUpload, 'uploadProductImageToCloudinary')
      .mockResolvedValue({
        ok: true,
        image_url: sharedCloudinaryUrl,
        previewDataUrl: '',
        public_id: 'kadi_pos/p-single-img/img_1',
        fileName: 'img_1.jpg',
        folder: 'kadi_pos/p-single-img',
        width: 800,
        height: 800,
        byteLength: 1024,
        mode: 'unsigned-preset'
      });

    let supabaseBody: Record<string, unknown> | null = null;
    let cloudflareBody: Array<Record<string, unknown>> | null = null;

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/rest/v1/kadi_products')) {
        const rawParsed = JSON.parse(String(init?.body || '{}'));
        supabaseBody = Array.isArray(rawParsed) ? rawParsed[0] : rawParsed;
        return new Response(JSON.stringify([supabaseBody]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      }
      if (url.startsWith(CLOUDFLARE_PUBLISH_WORKER_URL)) {
        cloudflareBody = JSON.parse(String(init?.body || '[]'));
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    }) as unknown as typeof fetch;

    const prod = makeProduct('p-single-img', {
      image: 'data:image/jpeg;base64,LOCAL_PHONE_DATA',
      barcode: '628000111222'
    });

    const res = await publishProductsUnified([prod], {
      categories: SAMPLE_CATEGORIES,
      allProducts: [prod]
    });

    // Uploaded ONCE only to kadi_pos/{productId}/img_1 (no slot_)!
    expect(cloudinarySpy).toHaveBeenCalledTimes(1);
    expect(cloudinarySpy.mock.calls[0][0].exactPublicId).toBe('kadi_pos/p-single-img/img_1');
    expect(cloudinarySpy.mock.calls[0][0].exactPublicId).not.toContain('slot_');
    expect(res.anyOk).toBe(true);
    expect(res.allEnabledOk).toBe(true);
    expect(res.sharedImageUrl).toBe(sharedCloudinaryUrl);
    expect(res.products[0].image_url).toBe(sharedCloudinaryUrl);

    expect(supabaseBody).not.toBeNull();
    expect(cloudflareBody).not.toHaveLength(0);

    // Same Cloudinary URL and zero base64 in both targets
    expect(supabaseBody!['image_url']).toBe(sharedCloudinaryUrl);
    expect(cloudflareBody![0]['image_url']).toBe(sharedCloudinaryUrl);
    expect(cloudflareBody![0]['imageUrl']).toBe(sharedCloudinaryUrl);
    expect(cloudflareBody![0]['images']).toEqual([sharedCloudinaryUrl]);
    expect(JSON.stringify(supabaseBody)).not.toContain('data:image');
    expect(JSON.stringify(cloudflareBody)).not.toContain('data:image');

    // Canonical identity & monotonic syncVersion match identically
    expect(cloudflareBody![0]['canonicalId']).toBe(resolveCanonicalProductId(res.products[0]));
    expect(cloudflareBody![0]['syncVersion']).toBe(res.products[0].syncVersion);
    expect(getCloudflareUsageSummary().writesToday).toBe(1);
  });

  it('2b) stops publishing product when Cloudinary upload fails and never sends empty image_url to Supabase or Cloudflare', async () => {
    vi.spyOn(cloudinaryUpload, 'uploadProductImageToCloudinary').mockRejectedValue(
      new Error('Cloudinary network error')
    );
    const fetchSpy = vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }));
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    const prod = makeProduct('p-fa-shaving', {
      name: 'كريم للحلاقة فا',
      image: 'data:image/jpeg;base64,FA_LOCAL_PHOTO'
    });

    const res = await publishProductsUnified([prod], {
      categories: SAMPLE_CATEGORIES,
      allProducts: [prod]
    });

    expect(res.anyOk).toBe(false);
    expect(res.products).toHaveLength(0);
    expect(res.failedProducts).toHaveLength(1);
    expect(res.failedProducts?.[0]?.id).toBe('p-fa-shaving');
    expect(res.failedProducts?.[0]?.reason).toContain('Cloudinary network error');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('3) stays resilient: Cloudflare completes publish/unpublish/price-update while Supabase is OFF (preserving 31 queued items), then catches up in batches of <=25 when back ON', async () => {
    // Seed 31 real existing pending changes in Supabase
    const existing31 = Array.from({ length: 31 }, (_, i) =>
      makePendingItem(`existing-${i + 1}`, i + 1)
    );
    savePendingSyncQueue(existing31);
    enqueueSupabasePendingSyncIds(existing31.map((p) => p.id));
    expect(loadPendingSyncQueue()).toHaveLength(31);

    setSupabaseEnabled(false);

    const workerCalls: Array<{ url: string; method: string; body: Record<string, unknown>[] }> = [];
    const supaBatchSizes: number[] = [];

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = (init?.method || 'GET').toUpperCase();

      if (url.startsWith(CLOUDFLARE_PUBLISH_WORKER_URL)) {
        const payload = JSON.parse(String(init?.body || '[]')) as Record<string, unknown>[];
        workerCalls.push({ url, method, body: payload });
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }

      if (url.includes('/rest/v1/kadi_products') && method === 'POST') {
        const body = JSON.parse(String(init?.body || '[]'));
        const rows = Array.isArray(body) ? body : [body];
        supaBatchSizes.push(rows.length);
        return new Response(JSON.stringify(rows), { status: 200 });
      }

      if (url.includes('/rest/v1/kadi_products') && method === 'PATCH') {
        const body = JSON.parse(String(init?.body || '{}'));
        supaBatchSizes.push(1);
        return new Response(JSON.stringify([{ id: 'p-edit', ...body }]), { status: 200 });
      }

      return new Response(JSON.stringify([]), { status: 200 });
    }) as unknown as typeof fetch;

    const pPub = makeProduct('p-pub', {
      image_url: 'https://res.cloudinary.com/demo/image/upload/p-pub.jpg'
    });
    const pHide = makeProduct('p-hide', { published: true, is_published: true });
    const pEdit = makeProduct('p-edit', { published: true, is_published: true, price: 80 });

    const pubRes = await publishProductsUnified([pPub], { categories: SAMPLE_CATEGORIES });
    const hideRes = await unpublishProductUnified(pHide, { categories: SAMPLE_CATEGORIES });
    const editRes = await updateProductUnified({
      product: { ...pEdit, price: 99 },
      patch: { price: 99 },
      categories: SAMPLE_CATEGORIES
    });

    // Cloudflare completed all 3 immediately while Supabase stayed OFF
    expect(pubRes.cloudflare.ok).toBe(true);
    expect(hideRes.cloudflare.ok).toBe(true);
    expect(editRes.cloudflare.ok).toBe(true);
    expect(workerCalls).toHaveLength(3);
    expect(workerCalls[1].url).toBe(`${CLOUDFLARE_PUBLISH_WORKER_URL}products/unpublish`);
    expect(workerCalls[1].method).toBe('POST');
    expect(workerCalls[1].body[0]['action']).toBe('unpublish');
    expect(workerCalls[2].url).toBe(`${CLOUDFLARE_PUBLISH_WORKER_URL}products/update`);
    expect(workerCalls[2].method).toBe('PATCH');
    expect(workerCalls[2].body[0]['price']).toBe(99);
    // Delta price update did NOT bloat Worker with unrelated fields like cost/stock
    expect(workerCalls[2].body[0]).not.toHaveProperty('cost');

    // Supabase queued all 3 WITHOUT deleting any of the 31 pre-existing pending items (31 + 3 = 34)
    const queueIdsWhileOff = new Set(loadPendingSyncQueue().map((i) => i.id));
    expect(queueIdsWhileOff.size).toBe(34);
    for (const item of existing31) {
      expect(queueIdsWhileOff.has(item.id)).toBe(true);
    }
    expect(storage.getItem(PENDING_SYNC_STORAGE_KEY)).toBeTruthy();

    // Turn Supabase back ON -> flush sends batches (34 = 25 + 9) and drains queue cleanly
    setSupabaseEnabled(true);
    const flushRes = await flushAllCloudQueues({
      allProducts: [
        ...existing31.map((item) => makeProduct(item.id, { price: item.price })),
        pPub,
        pHide,
        pEdit
      ],
      categories: SAMPLE_CATEGORIES
    });

    expect(flushRes.supabase.syncedCount).toBe(34);
    expect(flushRes.supabase.remainingCount).toBe(0);
    // All batches stayed <= 25 items!
    expect(supaBatchSizes.every((sz) => sz <= 25)).toBe(true);
    expect(Math.max(...supaBatchSizes)).toBe(25);
  });

  it('4) resolves conflicts deterministically via Last-Write-Wins (updatedAt, syncVersion) and deduplicates canonicalId', () => {
    const olderLocal = makeProduct('dup-local', {
      barcode: '6111555999',
      price: 50,
      updatedAt: 1000,
      syncVersion: 1
    });
    const merged = mergeLocalAndSupabaseProducts({
      localProducts: [olderLocal],
      remoteRows: [
        {
          id: 'dup-local',
          name: 'منتج dup-local',
          barcode: '6111555999',
          price: 65,
          cost: 30,
          stock: 20,
          category: 'cat-food',
          unit: 'piece',
          updated_at: new Date(2000).toISOString(),
          sync_version: 2,
          is_published: true
        }
      ],
      localDeletedMap: {}
    });
    expect(merged.mergedProducts).toHaveLength(1);
    expect(merged.mergedProducts[0].price).toBe(65);
    expect(merged.mergedProducts[0].syncVersion).toBe(2);

    // Same updatedAt timestamp tie -> higher syncVersion wins across shared canonicalId
    const tieLowerVersion = makeProduct('same-ts-a', {
      canonicalId: 'canon-6111888000',
      barcode: '6111888000',
      price: 11,
      updatedAt: 5000,
      syncVersion: 2
    });
    const tieHigherVersion = makeProduct('same-ts-b', {
      canonicalId: 'canon-6111888000',
      barcode: '6111888000',
      price: 14,
      updatedAt: 5000,
      syncVersion: 5
    });

    const deduped = deduplicateProductsByCanonicalIdentity([tieLowerVersion, tieHigherVersion]);
    expect(deduped).toHaveLength(1);
    expect(deduped[0].price).toBe(14);
    expect(deduped[0].syncVersion).toBe(5);
  });

  it('5) coalesces multiple edits of the same product into ONE delta item per queue and sends only changed fields', async () => {
    setSupabaseEnabled(false);
    setCloudflareEnabled(false);

    const baseProd = makeProduct('p-coal', {
      published: true,
      is_published: true,
      price: 40,
      stock: 10,
      updatedAt: 1000,
      syncVersion: 1
    });

    const afterEdit1 = await updateProductUnified({
      product: { ...baseProd, price: 45 },
      patch: { price: 45 },
      categories: SAMPLE_CATEGORIES
    });
    const afterEdit2 = await updateProductUnified({
      product: { ...afterEdit1.product, stock: 28 },
      patch: { stock: 28 },
      categories: SAMPLE_CATEGORIES
    });
    await updateProductUnified({
      product: { ...afterEdit2.product, name: 'فرماج كيري جديد' },
      patch: { name: 'فرماج كيري جديد' },
      categories: SAMPLE_CATEGORIES
    });

    const supaQ = loadPendingSyncQueue();
    const cfQ = loadCloudflarePendingQueue();

    // Only ONE coalesced entry in each queue!
    expect(supaQ).toHaveLength(1);
    expect(cfQ).toHaveLength(1);
    expect(supaQ[0].changedFields).toEqual(expect.arrayContaining(['price', 'stock', 'name']));
    expect(cfQ[0].changedFields).toEqual(expect.arrayContaining(['price', 'stock', 'name']));
    expect(cfQ[0].payload['price']).toBe(45);
    expect(cfQ[0].payload['stock']).toBe(28);
    expect(cfQ[0].payload['name']).toBe('فرماج كيري جديد');
    expect(storage.getItem(CLOUDFLARE_PENDING_QUEUE_KEY)).toBeTruthy();

    // Now test direct PATCH delta-only transmission on price-only edit when online & ON
    setSupabaseEnabled(true);
    let sentPatchBody: Record<string, unknown> = {};
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/rest/v1/kadi_products') && init?.method === 'PATCH') {
        sentPatchBody = JSON.parse(String(init.body || '{}'));
        return new Response(JSON.stringify([{ id: 'p-delta', ...sentPatchBody }]), { status: 200 });
      }
      return new Response(JSON.stringify([]), { status: 200 });
    }) as unknown as typeof fetch;

    await saveProductEditDirectToSupabase({
      product: makeProduct('p-delta', { price: 77, updatedAt: Date.now(), syncVersion: 3 }),
      imageChanged: false,
      patch: { price: 77 }
    });

    expect(sentPatchBody['price']).toBe(77);
    expect(sentPatchBody['updated_at']).toBeTruthy();
    // Unchanged columns omitted for minimum egress!
    expect(sentPatchBody).not.toHaveProperty('cost');
    expect(sentPatchBody).not.toHaveProperty('stock');
    expect(sentPatchBody).not.toHaveProperty('name');
  });

  it('6) storefront reads from Cloudflare Worker FIRST, and automatically falls back to Supabase when Cloudflare fails or is OFF', async () => {
    const cfProductPayload = [
      {
        id: 'cf-1',
        canonicalId: 'barcode:611000111',
        syncVersion: 3,
        name: 'عسل السدر (Cloudflare)',
        price: 180,
        stock: 9,
        categoryId: 'cat-food',
        category: 'مواد غذائية',
        imageUrl: 'https://res.cloudinary.com/demo/image/upload/honey-cf.jpg',
        published: true,
        updatedAt: 1760000005000
      }
    ];

    const supabaseRows = [
      {
        id: 'sb-1',
        name: 'زيت الزيتون (Supabase Fallback)',
        barcode: '611000222',
        price: 95,
        cost: 70,
        stock: 15,
        category: 'cat-food',
        unit: 'liter',
        image_url: 'https://res.cloudinary.com/demo/image/upload/olive-sb.jpg',
        is_published: true,
        updated_at: '2026-12-27T01:00:00.000Z'
      }
    ];

    let workerHealthy = true;
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.startsWith(CLOUDFLARE_PUBLISH_WORKER_URL)) {
        if (!workerHealthy) {
          return new Response('Worker Error', { status: 500 });
        }
        return new Response(JSON.stringify(cfProductPayload), { status: 200 });
      }
      if (url.includes('/rest/v1/kadi_products')) {
        return new Response(JSON.stringify(supabaseRows), { status: 200 });
      }
      return new Response(JSON.stringify([]), { status: 200 });
    }) as unknown as typeof fetch;

    // A) Healthy Cloudflare Worker -> served directly from Cloudflare!
    const primaryCatalog = await fetchPublicStorefrontCatalog(undefined, { forceRefresh: true });
    expect(primaryCatalog?.sourceDocId).toBe('cloudflare:worker');
    expect(primaryCatalog?.products).toHaveLength(1);
    expect(primaryCatalog?.products[0].id).toBe('cf-1');
    expect(primaryCatalog?.products[0].image).toBe(
      'https://res.cloudinary.com/demo/image/upload/honey-cf.jpg'
    );

    // B) Worker returns HTTP 500 -> transparent fallback to Supabase!
    workerHealthy = false;
    invalidateCloudflareWorkerCatalogCache();
    const fallbackCatalog = await fetchPublicStorefrontCatalog(undefined, { forceRefresh: true });
    expect(fallbackCatalog?.sourceDocId).toBe('supabase:kadi_products');
    expect(fallbackCatalog?.products).toHaveLength(1);
    expect(fallbackCatalog?.products[0].id).toBe('sb-1');

    // C) Even if Cloudflare switch is OFF -> reads from Supabase cleanly!
    setCloudflareEnabled(false);
    invalidateCloudflareWorkerCatalogCache();
    const offFallback = await fetchPublicStorefrontCatalog(undefined, { forceRefresh: true });
    expect(offFallback?.sourceDocId).toBe('supabase:kadi_products');
  });

  it('7) verifies safe 1-product test helper without deleting any of 31 existing pending Supabase changes', async () => {
    const existing31 = Array.from({ length: 31 }, (_, i) =>
      makePendingItem(`pending-31-${i + 1}`, i + 1)
    );
    savePendingSyncQueue(existing31);
    enqueueSupabasePendingSyncIds(existing31.map((i) => i.id));

    // Pause Supabase so the 31 existing changes stay queued while Cloudflare executes live
    setSupabaseEnabled(false);

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.startsWith(CLOUDFLARE_PUBLISH_WORKER_URL)) {
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      return new Response(JSON.stringify([]), { status: 200 });
    }) as unknown as typeof fetch;

    const oneTestProduct = makeProduct('test-1-prod', {
      name: 'منتج تجربة واحد',
      image_url: 'https://res.cloudinary.com/demo/image/upload/test-1.jpg'
    });

    const report = await testSingleProductDualSync({
      product: oneTestProduct,
      categories: SAMPLE_CATEGORIES,
      allProducts: [oneTestProduct]
    });

    expect(report.ok).toBe(true);
    expect(report.testedProductId).toBe('test-1-prod');
    expect(report.preservedExistingPending).toBe(true);
    expect(report.supabasePendingBefore).toBe(31);
    expect(report.result.cloudflare.ok).toBe(true);

    const remainingIds = new Set(loadPendingSyncQueue().map((i) => i.id));
    for (const item of existing31) {
      expect(remainingIds.has(item.id)).toBe(true);
    }
    const remainingIdSet = new Set(loadSupabasePendingSyncIds());
    for (const item of existing31) {
      expect(remainingIdSet.has(item.id)).toBe(true);
    }
  });

  it('8) unpublishProductUnified with skipSupabase + mode:delete removes from Cloudflare without Supabase upsert race', async () => {
    const calledUrls: Array<{ url: string; body: unknown }> = [];
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      calledUrls.push({
        url,
        body: init?.body ? JSON.parse(String(init.body)) : null
      });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as unknown as typeof fetch;

    const deletedProd = makeProduct('tgacher-1', {
      name: 'تقاشر',
      published: true,
      is_published: true
    });

    const res = await unpublishProductUnified(deletedProd, {
      categories: SAMPLE_CATEGORIES,
      skipSupabase: true,
      mode: 'delete'
    });

    expect(res.cloudflare.ok).toBe(true);
    expect(calledUrls.some((c) => c.url.includes('/rest/v1/kadi_products'))).toBe(false);
    const cfCall = calledUrls.find((c) => c.url.includes('/products/unpublish'));
    expect(cfCall).toBeDefined();
    const cfPayload = (cfCall!.body as Array<Record<string, unknown>>)[0];
    expect(cfPayload['deleted']).toBe(true);
    expect(cfPayload['is_published']).toBe(false);
  });
});
