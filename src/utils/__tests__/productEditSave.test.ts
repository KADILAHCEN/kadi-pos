import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import {
  PENDING_SYNC_STORAGE_KEY,
  flushPendingSyncQueue,
  loadPendingSyncQueue,
  mapSupabaseRowToProduct,
  resetSupabaseSyncStateForTests,
  savePendingSyncQueue,
  saveProductEditDirectToSupabase
} from '../supabaseSync';
import type { Product } from '../../types';

vi.mock('../imageUtils', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../imageUtils')>();
  return {
    ...actual,
    convertAndCompressAnyProductImage: vi.fn(async () => ({
      blob: new Blob(['fake-jpeg-bytes'], { type: 'image/jpeg' }),
      dataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA==',
      byteLength: 16,
      width: 400,
      height: 400,
      detectedType: 'JPEG' as const,
      convertedFromHeic: false,
      needsServerConversion: false
    }))
  };
});

function makeLocalStorageMock() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    }
  };
}

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'prod-101',
    name: 'زيت أركان',
    nameEn: 'Argan Oil',
    sku: 'SKU-101',
    barcode: '6281234567890',
    categoryId: 'oils',
    price: 95,
    costPrice: 70,
    stock: 14,
    lowStockThreshold: 5,
    unitType: 'liter',
    image: 'https://res.cloudinary.com/demo/image/upload/v1/old-argan.jpg',
    imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/old-argan.jpg',
    image_url: 'https://res.cloudinary.com/demo/image/upload/v1/old-argan.jpg',
    expiryDate: '2027-06-30',
    expiry_date: '2027-06-30',
    updatedAt: 1734500000000,
    ...overrides
  };
}

describe('Direct Product Edit Save, Image Storage Wait, Pending Sync & Expiry Date', () => {
  const origLocalStorage = (globalThis as Record<string, unknown>).localStorage;
  const origFetch = globalThis.fetch;
  const origNavigator = globalThis.navigator;

  beforeEach(() => {
    resetSupabaseSyncStateForTests();
    (globalThis as Record<string, unknown>).localStorage = makeLocalStorageMock();
    savePendingSyncQueue([]);
  });

  afterEach(() => {
    (globalThis as Record<string, unknown>).localStorage = origLocalStorage;
    globalThis.fetch = origFetch;
    Object.defineProperty(globalThis, 'navigator', {
      value: origNavigator,
      configurable: true
    });
    vi.restoreAllMocks();
  });

  it('maps Supabase products columns (cost, category, unit, expiry_date, image_url) accurately without resetting costPrice to 0', () => {
    const mapped = mapSupabaseRowToProduct({
      id: 'prod-55',
      name: 'أتاي السبع',
      barcode: '6111000222333',
      price: 22.5,
      cost: 17.25,
      stock: 40,
      category: 'tea',
      unit: 'box',
      image_url: 'https://res.cloudinary.com/demo/image/upload/atay.jpg',
      expiry_date: '2027-12-01',
      updated_at: '2026-12-19T10:00:00.000Z'
    });

    expect(mapped.product).not.toBeNull();
    expect(mapped.product?.price).toBe(22.5);
    expect(mapped.product?.costPrice).toBe(17.25);
    expect(mapped.product?.stock).toBe(40);
    expect(mapped.product?.categoryId).toBe('tea');
    expect(mapped.product?.unitType).toBe('box');
    expect(mapped.product?.image_url).toBe('https://res.cloudinary.com/demo/image/upload/atay.jpg');
    expect(mapped.product?.expiryDate).toBe('2027-12-01');
  });

  it('sends ONE PATCH update on products with .eq(id), keeps unchanged image_url, and re-reads the fresh row from Supabase', async () => {
    Object.defineProperty(globalThis, 'navigator', {
      value: { onLine: true },
      configurable: true
    });

    const calls: Array<{ url: string; method: string; body: unknown }> = [];
    const serverUpdatedRow = {
      id: 'prod-101',
      name: 'زيت أركان',
      barcode: '6281234567890',
      price: 110,
      cost: 82,
      stock: 25,
      category: 'oils',
      unit: 'liter',
      image_url: 'https://res.cloudinary.com/demo/image/upload/v1/old-argan.jpg',
      expiry_date: '2028-01-15',
      updated_at: '2026-12-19T11:00:00.000Z'
    };

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      const method = (init?.method || 'GET').toUpperCase();
      const parsedBody = typeof init?.body === 'string' ? JSON.parse(init.body) : null;
      calls.push({ url, method, body: parsedBody });

      if (url.includes('/rest/v1/products') && method === 'PATCH') {
        expect(url).toContain('id=eq.prod-101');
        return new Response(JSON.stringify([serverUpdatedRow]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      }

      if (url.includes('/rest/v1/products') && method === 'GET') {
        expect(url).toContain('id=eq.prod-101');
        return new Response(JSON.stringify(serverUpdatedRow), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      }

      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }) as unknown as typeof fetch;

    const edited = makeProduct({
      price: 110,
      costPrice: 82,
      stock: 25,
      expiryDate: '2028-01-15',
      expiry_date: '2028-01-15'
    });

    const res = await saveProductEditDirectToSupabase({
      product: edited,
      imageChanged: false,
      previousImageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/old-argan.jpg'
    });

    expect(res.success).toBe(true);
    expect(res.cloudSynced).toBe(true);
    expect(res.queuedOffline).toBe(false);

    // Verify ONE PATCH to /rest/v1/products?id=eq.prod-101 followed by a GET re-read
    const patchCalls = calls.filter((c) => c.url.includes('/rest/v1/products') && c.method === 'PATCH');
    const getCalls = calls.filter((c) => c.url.includes('/rest/v1/products') && c.method === 'GET');
    expect(patchCalls).toHaveLength(1);
    expect(getCalls).toHaveLength(1);

    const sentPayload = patchCalls[0].body as Record<string, unknown>;
    expect(sentPayload.price).toBe(110);
    expect(sentPayload.cost).toBe(82);
    expect(sentPayload.stock).toBe(25);
    expect(sentPayload.expiry_date).toBe('2028-01-15');
    expect(sentPayload.image_url).toBe('https://res.cloudinary.com/demo/image/upload/v1/old-argan.jpg');
    expect(sentPayload).not.toHaveProperty('shape');
    expect(sentPayload).not.toHaveProperty('color');

    // Returned product reflects fresh Supabase values
    expect(res.product.price).toBe(110);
    expect(res.product.costPrice).toBe(82);
    expect(res.product.stock).toBe(25);
    expect(res.product.expiryDate).toBe('2028-01-15');
    expect(loadPendingSyncQueue()).toHaveLength(0);
  });

  it('awaits Storage upload when image is changed before sending the products PATCH update', async () => {
    Object.defineProperty(globalThis, 'navigator', {
      value: { onLine: true },
      configurable: true
    });

    const timeline: string[] = [];
    const uploadedUrl = 'https://res.cloudinary.com/demo/image/upload/c_limit,w_800,h_800,q_75,f_jpg/v123/new-argan.jpg';

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      const method = (init?.method || 'GET').toUpperCase();

      if (url.includes('/api/cloudinary/upload')) {
        timeline.push('cloudinary_signed_probe');
        return new Response(JSON.stringify({ configured: false }), { status: 404 });
      }
      if (url.includes('api.cloudinary.com')) {
        timeline.push('storage_upload_complete');
        return new Response(
          JSON.stringify({
            secure_url: 'https://res.cloudinary.com/demo/image/upload/v123/new-argan.png',
            public_id: 'new-argan'
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/storage/v1/bucket')) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (url.includes('/rest/v1/products') && method === 'PATCH') {
        timeline.push('supabase_products_patch');
        const body = JSON.parse(String(init?.body || '{}'));
        expect(body.image_url).toBe(uploadedUrl);
        return new Response(
          JSON.stringify([{ id: 'prod-101', name: 'زيت أركان', price: 115, cost: 80, stock: 12, image_url: uploadedUrl, expiry_date: '2027-09-01' }]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/rest/v1/products') && method === 'GET') {
        timeline.push('supabase_products_reread');
        return new Response(
          JSON.stringify({ id: 'prod-101', name: 'زيت أركان', price: 115, cost: 80, stock: 12, image_url: uploadedUrl, expiry_date: '2027-09-01' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify([]), { status: 200 });
    }) as unknown as typeof fetch;

    const tinyBase64 = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA==';
    const res = await saveProductEditDirectToSupabase({
      product: makeProduct({
        price: 115,
        costPrice: 80,
        stock: 12,
        image: tinyBase64,
        imageUrl: undefined,
        image_url: undefined,
        expiryDate: '2027-09-01'
      }),
      imageChanged: true,
      previousImageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/old-argan.jpg'
    });

    expect(res.cloudSynced).toBe(true);
    expect(res.product.image_url).toBe(uploadedUrl);
    expect(timeline.indexOf('storage_upload_complete')).toBeLessThan(
      timeline.indexOf('supabase_products_patch')
    );
    expect(timeline.indexOf('supabase_products_patch')).toBeLessThan(
      timeline.indexOf('supabase_products_reread')
    );
  });

  it('queues offline edits in pending_sync and automatically flushes & removes them when online returns', async () => {
    // 1. Offline edit
    Object.defineProperty(globalThis, 'navigator', {
      value: { onLine: false },
      configurable: true
    });

    const offlineProduct = makeProduct({
      price: 130,
      costPrice: 92,
      stock: 8,
      expiryDate: '2027-11-20',
      expiry_date: '2027-11-20'
    });

    const offlineRes = await saveProductEditDirectToSupabase({
      product: offlineProduct,
      imageChanged: false,
      previousImageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/old-argan.jpg'
    });

    expect(offlineRes.success).toBe(true);
    expect(offlineRes.cloudSynced).toBe(false);
    expect(offlineRes.queuedOffline).toBe(true);

    const rawStored = globalThis.localStorage.getItem(PENDING_SYNC_STORAGE_KEY);
    expect(rawStored).toBeTruthy();
    const queue = loadPendingSyncQueue();
    expect(queue).toHaveLength(1);
    expect(queue[0].id).toBe('prod-101');
    expect(queue[0].price).toBe(130);
    expect(queue[0].cost).toBe(92);
    expect(queue[0].stock).toBe(8);
    expect(queue[0].expiry_date).toBe('2027-11-20');

    // 2. Back online -> automatic flush sends to `products` & clears `pending_sync`
    Object.defineProperty(globalThis, 'navigator', {
      value: { onLine: true },
      configurable: true
    });

    const flushedRow = {
      id: 'prod-101',
      name: 'زيت أركان',
      barcode: '6281234567890',
      price: 130,
      cost: 92,
      stock: 8,
      category: 'oils',
      unit: 'liter',
      image_url: 'https://res.cloudinary.com/demo/image/upload/v1/old-argan.jpg',
      expiry_date: '2027-11-20',
      updated_at: new Date().toISOString()
    };

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      const method = (init?.method || 'GET').toUpperCase();

      if (url.includes('/rest/v1/products') && method === 'PATCH') {
        expect(url).toContain('id=eq.prod-101');
        return new Response(JSON.stringify([flushedRow]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      }
      if (url.includes('/rest/v1/products') && method === 'GET') {
        return new Response(JSON.stringify(flushedRow), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      }
      return new Response(JSON.stringify([]), { status: 200 });
    }) as unknown as typeof fetch;

    const flushRes = await flushPendingSyncQueue([offlineProduct]);
    expect(flushRes.syncedCount).toBe(1);
    expect(flushRes.remainingCount).toBe(0);
    expect(flushRes.updatedProducts[0].price).toBe(130);
    expect(flushRes.updatedProducts[0].costPrice).toBe(92);
    expect(flushRes.updatedProducts[0].expiryDate).toBe('2027-11-20');
    expect(loadPendingSyncQueue()).toHaveLength(0);
    expect(globalThis.localStorage.getItem(PENDING_SYNC_STORAGE_KEY)).toBeNull();
  });

  it('removes الشكل / لون وشكل from Edit & Add modals and adds expiry_date while dropping shape in SQL migration', () => {
    const editModalCode = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/pos/EditProductModal.tsx'),
      'utf8'
    );
    const addModalCode = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/pos/AddProductModal.tsx'),
      'utf8'
    );
    const migrationSql = fs.readFileSync(
      path.resolve(process.cwd(), 'supabase/migrations/010_products_expiry_and_remove_shape.sql'),
      'utf8'
    );

    expect(editModalCode).not.toContain('لون وشكل');
    expect(addModalCode).not.toContain('لون وشكل');
    expect(editModalCode).toContain('expiryDate');
    expect(migrationSql).toContain('ADD COLUMN IF NOT EXISTS expiry_date');
    expect(migrationSql).toContain('DROP COLUMN IF EXISTS shape');
  });
});
