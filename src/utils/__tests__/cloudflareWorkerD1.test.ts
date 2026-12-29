import { beforeEach, describe, expect, it, vi } from 'vitest';
import workerDefault, {
  handleWorkerRequest,
  resetWorkerSchemaCacheForTests,
  sanitizeCloudImageUrl
} from '../../../cloudflare/worker.js';
import {
  CLOUDFLARE_PUBLISH_WORKER_URL,
  saveStoredPublishKey
} from '../cloudflarePublish';
import {
  getCloudflareUsageSummary,
  resetCloudflareUsageError,
  setCloudflareEnabled
} from '../cloudflareSyncControl';
import {
  unpublishProductUnified,
  updateProductUnified
} from '../dualCloudSync';
import { setSupabaseEnabled } from '../supabaseSync';
import type { Product } from '../../types';

interface D1Row {
  id: string;
  canonical_id: string;
  name: string;
  name_en: string;
  sku: string;
  barcode: string;
  price: number;
  cost: number;
  stock: number;
  low_stock_threshold: number;
  category: string;
  category_name: string;
  category_name_fr: string;
  category_name_en: string;
  unit: string;
  image_url: string;
  image_2: string;
  image_3: string;
  publish_slot: number | null;
  sold_count: number;
  is_bestseller: number;
  is_published: number;
  deleted: number;
  expiry_date: string | null;
  sync_version: number;
  updated_at: string;
  updated_at_ms: number;
  created_at: string;
}

/**
 * In-memory Cloudflare D1 binding simulator (`env.DB`) matching every query used in `cloudflare/worker.js`.
 */
function createMockD1Database() {
  const rows = new Map<string, D1Row>();

  return {
    rows,
    prepare(sql: string) {
      let args: unknown[] = [];
      const stmt = {
        bind(...values: unknown[]) {
          args = values;
          return stmt;
        },
        async run() {
          const cleanSql = sql.replace(/\s+/g, ' ').trim();

          if (cleanSql.startsWith('CREATE TABLE IF NOT EXISTS kadi_products')) {
            return { success: true };
          }

          if (cleanSql.startsWith('DELETE FROM kadi_products WHERE id = ?')) {
            rows.delete(String(args[0]));
            return { success: true };
          }

          if (cleanSql.startsWith('INSERT INTO kadi_products')) {
            const incoming: D1Row = {
              id: String(args[0]),
              canonical_id: String(args[1] || ''),
              name: String(args[2] || ''),
              name_en: String(args[3] || ''),
              sku: String(args[4] || ''),
              barcode: String(args[5] || ''),
              price: Number(args[6]) || 0,
              cost: Number(args[7]) || 0,
              stock: Number(args[8]) || 0,
              low_stock_threshold: Number(args[9]) || 5,
              category: String(args[10] || 'general'),
              category_name: String(args[11] || ''),
              category_name_fr: String(args[12] || ''),
              category_name_en: String(args[13] || ''),
              unit: String(args[14] || 'piece'),
              image_url: String(args[15] || ''),
              image_2: String(args[16] || ''),
              image_3: String(args[17] || ''),
              publish_slot: args[18] == null ? null : Number(args[18]),
              sold_count: Number(args[19]) || 0,
              is_bestseller: Number(args[20]) || 0,
              is_published: Number(args[21]) || 0,
              deleted: Number(args[22]) || 0,
              expiry_date: args[23] == null ? null : String(args[23]),
              sync_version: Number(args[24]) || 1,
              updated_at: String(args[25]),
              updated_at_ms: Number(args[26]) || 0,
              created_at: String(args[27])
            };
            const cur = rows.get(incoming.id);
            if (!cur) {
              rows.set(incoming.id, incoming);
            } else {
              const allowed =
                incoming.updated_at_ms > cur.updated_at_ms ||
                (incoming.updated_at_ms === cur.updated_at_ms &&
                  incoming.sync_version >= cur.sync_version);
              if (allowed) {
                rows.set(incoming.id, {
                  ...incoming,
                  publish_slot: incoming.publish_slot ?? cur.publish_slot,
                  created_at: cur.created_at
                });
              }
            }
            return { success: true };
          }

          if (cleanSql.startsWith('UPDATE kadi_products SET is_published = 0')) {
            const shouldDelete = Number(args[0]) === 1;
            const canonical = String(args[1] || '');
            const syncVersion = Number(args[3]) || 1;
            const updatedAt = String(args[4]);
            const updatedAtMs = Number(args[5]) || 0;
            const id = String(args[6]);
            const cur = rows.get(id);
            if (
              cur &&
              (cur.updated_at_ms < updatedAtMs ||
                (cur.updated_at_ms === updatedAtMs && cur.sync_version <= syncVersion))
            ) {
              rows.set(id, {
                ...cur,
                is_published: 0,
                deleted: shouldDelete ? 1 : cur.deleted,
                canonical_id: canonical || cur.canonical_id,
                sync_version: syncVersion,
                updated_at: updatedAt,
                updated_at_ms: updatedAtMs
              });
            }
            return { success: true };
          }

          if (cleanSql.startsWith('UPDATE kadi_products SET sync_version = ?')) {
            // Dynamic SET columns in updatePartialProduct
            const setMatch = cleanSql.match(/^UPDATE kadi_products SET (.+) WHERE id = \?/);
            if (!setMatch) return { success: true };
            const setParts = setMatch[1].split(',').map((s) => s.trim());
            const id = String(args[setParts.length]);
            const incomingMs = Number(args[setParts.length + 1]) || 0;
            const incomingVer = Number(args[setParts.length + 3]) || 1;
            const cur = rows.get(id);
            if (!cur) return { success: true };
            if (
              cur.updated_at_ms > incomingMs ||
              (cur.updated_at_ms === incomingMs && cur.sync_version > incomingVer)
            ) {
              return { success: true };
            }
            const next: Record<string, unknown> = { ...cur };
            setParts.forEach((part, idx) => {
              const col = part.split('=')[0].trim();
              next[col] = args[idx];
            });
            rows.set(id, next as unknown as D1Row);
            return { success: true };
          }

          return { success: true };
        },
        async all() {
          const cleanSql = sql.replace(/\s+/g, ' ').trim();
          if (cleanSql.includes("WHERE id = ? OR (canonical_id != '' AND canonical_id = ?)")) {
            const id = String(args[0] || '');
            const canonical = String(args[1] || '');
            const matched = Array.from(rows.values()).filter(
              (r) => r.id === id || (canonical !== '' && r.canonical_id === canonical)
            );
            return { results: matched };
          }
          if (cleanSql.includes('WHERE is_published = 1 AND deleted = 0')) {
            const matched = Array.from(rows.values())
              .filter((r) => r.is_published === 1 && r.deleted === 0)
              .sort((a, b) => b.updated_at_ms - a.updated_at_ms);
            return { results: matched };
          }
          if (cleanSql.includes('WHERE deleted = 0')) {
            const matched = Array.from(rows.values())
              .filter((r) => r.deleted === 0)
              .sort((a, b) => b.updated_at_ms - a.updated_at_ms);
            return { results: matched };
          }
          return { results: Array.from(rows.values()) };
        },
        async first() {
          const allRows = Array.from(rows.values());
          return {
            totalCount: allRows.length,
            publishedCount: allRows.filter((r) => r.is_published === 1 && r.deleted === 0).length
          };
        }
      };
      return stmt;
    }
  };
}

describe('Existing souk-publish Cloudflare Worker + D1 parity', () => {
  beforeEach(() => {
    resetWorkerSchemaCacheForTests();
  });

  it('rejects data:image/, blob:, and shared kadi_pos/slot_ URLs while preserving valid unique Cloudinary HTTPS URLs', () => {
    expect(sanitizeCloudImageUrl('data:image/jpeg;base64,ABC')).toBe('');
    expect(sanitizeCloudImageUrl('blob:https://kadi.ma/1234')).toBe('');
    expect(sanitizeCloudImageUrl('http://localhost:3000/img.png')).toBe('');
    expect(
      sanitizeCloudImageUrl('https://res.cloudinary.com/demo/image/upload/v1/kadi_pos/slot_001/img_1.jpg')
    ).toBe('');
    expect(
      sanitizeCloudImageUrl('https://res.cloudinary.com/demo/image/upload/v1/slot_009/img_2.jpg')
    ).toBe('');
    expect(
      sanitizeCloudImageUrl('https://res.cloudinary.com/demo/image/upload/v1/kadi_pos/publish_slot_1.jpg')
    ).toBe('');
    expect(
      sanitizeCloudImageUrl(
        'https://res.cloudinary.com/jrrehjj6/image/upload/c_limit,w_800,h_800,q_75,f_jpg/v1797946888/kadi-pos/prod-1797946886442_slot_1_1797946886839_41.jpg'
      )
    ).toBe(
      'https://res.cloudinary.com/jrrehjj6/image/upload/c_limit,w_800,h_800,q_75,f_jpg/v1797946888/kadi-pos/prod-1797946886442_slot_1_1797946886839_41.jpg'
    );
    expect(
      sanitizeCloudImageUrl('https://res.cloudinary.com/demo/image/upload/v1/products/tea.jpg')
    ).toBe('https://res.cloudinary.com/demo/image/upload/v1/products/tea.jpg');
  });

  it('handles publish, partial update, unpublish, LWW conflict guard, Cloudinary-only images, and POS vs public reads on D1', async () => {
    const db = createMockD1Database();
    const env = { DB: db, CLE_PUBLICATION: 'secret-cf-test-key' };

    // 1) Reject unauthorized write
    const unauthRes = await workerDefault.fetch(
      new Request('https://souk-publish.kadilahcen.workers.dev/products/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-cle': 'wrong-key' },
        body: JSON.stringify([{ id: 'p1', name: 'Test', price: 10 }])
      }),
      env
    );
    expect(unauthRes.status).toBe(403);

    // 2) Publish single product via POST /products/publish with slot image rejection and base64 injection attempt on image_2
    const pubRes = await handleWorkerRequest(
      new Request('https://souk-publish.kadilahcen.workers.dev/products/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-cle': 'secret-cf-test-key' },
        body: JSON.stringify([
          {
            id: 'p-1',
            canonicalId: 'barcode:61110001',
            name: 'فرماج هولاند',
            price: 45,
            cost: 32,
            stock: 15,
            lowStockThreshold: 4,
            categoryId: 'cat-dairy',
            categoryName: 'أجبان',
            imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/kadi_pos/slot_001/img_1.jpg',
            image_2: 'data:image/jpeg;base64,MUST_BE_STRIPPED',
            updatedAt: 10000,
            syncVersion: 2
          }
        ])
      }),
      env
    );
    expect(pubRes.status).toBe(200);
    const stored = db.rows.get('p-1');
    expect(stored).toBeDefined();
    expect(stored?.cost).toBe(32);
    expect(stored?.low_stock_threshold).toBe(4);
    expect(stored?.image_url).toBe(''); // kadi_pos/slot_001 rejected!
    expect(stored?.image_2).toBe(''); // data:image stripped!
    expect(stored?.is_published).toBe(0); // never published without valid image!

    // Re-publish with valid non-slot Cloudinary URL -> now is_published=1 and visible publicly without `cost`
    await handleWorkerRequest(
      new Request('https://souk-publish.kadilahcen.workers.dev/products/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-cle': 'secret-cf-test-key' },
        body: JSON.stringify([
          {
            id: 'p-1',
            canonicalId: 'barcode:61110001',
            name: 'فرماج هولاند',
            price: 45,
            cost: 32,
            stock: 15,
            lowStockThreshold: 4,
            categoryId: 'cat-dairy',
            categoryName: 'أجبان',
            imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/kadi_pos/p-1/img_1.jpg',
            updatedAt: 10001,
            syncVersion: 3
          }
        ])
      }),
      env
    );

    // 3) Public GET / omits `cost` wholesale price, while GET /products?scope=pos includes `cost`
    const publicRes = await handleWorkerRequest(
      new Request('https://souk-publish.kadilahcen.workers.dev/products', { method: 'GET' }),
      env
    );
    const publicList = (await publicRes.json()) as Array<Record<string, unknown>>;
    expect(publicList).toHaveLength(1);
    expect(publicList[0]).not.toHaveProperty('cost');
    expect(publicList[0]['price']).toBe(45);

    const posRes = await handleWorkerRequest(
      new Request('https://souk-publish.kadilahcen.workers.dev/products?scope=pos', {
        method: 'GET',
        headers: { 'x-cle': 'secret-cf-test-key' }
      }),
      env
    );
    const posList = (await posRes.json()) as Array<Record<string, unknown>>;
    expect(posList[0]['cost']).toBe(32);

    // 4) PATCH /products/update applies delta price update ONLY & preserves name/cost/stock/image
    const patchRes = await handleWorkerRequest(
      new Request('https://souk-publish.kadilahcen.workers.dev/products/update', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-cle': 'secret-cf-test-key' },
        body: JSON.stringify([
          {
            id: 'p-1',
            canonicalId: 'barcode:61110001',
            price: 59,
            updatedAt: 12000,
            syncVersion: 3
          }
        ])
      }),
      env
    );
    expect(patchRes.status).toBe(200);
    expect(db.rows.get('p-1')?.price).toBe(59);
    expect(db.rows.get('p-1')?.name).toBe('فرماج هولاند');
    expect(db.rows.get('p-1')?.cost).toBe(32);

    // 5) Older stale write (updatedAt=11000 or updatedAt=12000 with syncVersion=2) MUST be skipped
    const staleRes = await handleWorkerRequest(
      new Request('https://souk-publish.kadilahcen.workers.dev/products/update', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-cle': 'secret-cf-test-key' },
        body: JSON.stringify([
          { id: 'p-1', canonicalId: 'barcode:61110001', price: 11, updatedAt: 12000, syncVersion: 2 }
        ])
      }),
      env
    );
    const staleJson = (await staleRes.json()) as { skippedConflictCount: number };
    expect(staleJson.skippedConflictCount).toBe(1);
    expect(db.rows.get('p-1')?.price).toBe(59);

    // 6) Unpublish via POST /products/unpublish hides from public GET while preserving D1 row
    const hideRes = await handleWorkerRequest(
      new Request('https://souk-publish.kadilahcen.workers.dev/products/unpublish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-cle': 'secret-cf-test-key' },
        body: JSON.stringify([{ id: 'p-1', updatedAt: 15000, syncVersion: 4 }])
      }),
      env
    );
    expect(hideRes.status).toBe(200);
    expect(db.rows.get('p-1')?.is_published).toBe(0);

    const publicAfterHide = (await (
      await handleWorkerRequest(
        new Request('https://souk-publish.kadilahcen.workers.dev/', { method: 'GET' }),
        env
      )
    ).json()) as Array<Record<string, unknown>>;
    expect(publicAfterHide).toHaveLength(0);

    // 6b) Delete via POST /products/delete marks deleted=1 and is_published=0 cleanly
    const delRes = await handleWorkerRequest(
      new Request('https://souk-publish.kadilahcen.workers.dev/products/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-cle': 'secret-cf-test-key' },
        body: JSON.stringify([{ id: 'p-1', updatedAt: 16000, syncVersion: 5 }])
      }),
      env
    );
    expect(delRes.status).toBe(200);
    expect(db.rows.get('p-1')?.is_published).toBe(0);
    expect(db.rows.get('p-1')?.deleted).toBe(1);

    // 7) Health check reports D1 engine, KV status & counts
    const healthJson = (await (
      await handleWorkerRequest(
        new Request('https://souk-publish.kadilahcen.workers.dev/health', { method: 'GET' }),
        env
      )
    ).json()) as Record<string, unknown>;
    expect(healthJson).toMatchObject({
      ok: true,
      worker: 'souk-publish',
      engine: 'd1',
      supabaseConfigured: false,
      cloudinaryConfigured: true,
      d1Bound: true,
      kvPreserved: false,
      secretConfigured: true,
      totalCount: 1,
      publishedCount: 0
    });
    expect(typeof healthJson['version']).toBe('string');
    expect(String(healthJson['version']).length).toBeGreaterThan(0);
  });

  it('recognizes CLE-PUBLICTION secret and preserves/mirrors PRODUITS KV cleanly alongside D1 DB', async () => {
    const db = createMockD1Database();
    const kvMap = new Map<string, string>([
      ['products', JSON.stringify([{ id: 'kv-legacy-1', name: 'منتج KV قديم', price: 20 }])]
    ]);
    const produitsKv = {
      async get(key: string, type?: string) {
        const raw = kvMap.get(key);
        if (!raw) return null;
        return type === 'json' ? JSON.parse(raw) : raw;
      },
      async put(key: string, val: string) {
        kvMap.set(key, val);
      },
      async list() {
        return { keys: Array.from(kvMap.keys()).map((name) => ({ name })) };
      }
    };
    const env = { DB: db, PRODUITS: produitsKv, 'CLE-PUBLICTION': 'my-cle-secret' };

    // Before first D1 publish, GET / gracefully falls back to existing PRODUITS KV items
    const initialGet = (await (
      await handleWorkerRequest(
        new Request('https://souk-publish.kadilahcen.workers.dev/', { method: 'GET' }),
        env
      )
    ).json()) as Array<Record<string, unknown>>;
    expect(initialGet).toHaveLength(1);
    expect(initialGet[0]['id']).toBe('kv-legacy-1');

    // Publishing with x-cle matching CLE-PUBLICTION writes to D1 DB AND mirrors to PRODUITS KV
    const pubRes = await handleWorkerRequest(
      new Request('https://souk-publish.kadilahcen.workers.dev/products/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-cle': 'my-cle-secret' },
        body: JSON.stringify([
          {
            id: 'd1-new-1',
            name: 'أتاي بلدي',
            price: 35,
            imageUrl: 'https://res.cloudinary.com/demo/image/upload/tea.jpg',
            updatedAt: 50000,
            syncVersion: 1
          }
        ])
      }),
      env
    );
    expect(pubRes.status).toBe(200);
    expect(db.rows.get('d1-new-1')?.name).toBe('أتاي بلدي');
    const mirroredKv = JSON.parse(kvMap.get('products') || '[]') as Array<Record<string, unknown>>;
    expect(mirroredKv[0]['id']).toBe('d1-new-1');
  });

  it('routes app unpublish & update calls to explicit souk-publish routes with 404 fallback and updates D1 limits', async () => {
    const storeMap = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => storeMap.get(k) ?? null,
      setItem: (k: string, v: string) => storeMap.set(k, String(v)),
      removeItem: (k: string) => storeMap.delete(k),
      clear: () => storeMap.clear()
    });
    Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });
    setSupabaseEnabled(false);
    setCloudflareEnabled(true);
    saveStoredPublishKey('secret-cf-test-key');
    resetCloudflareUsageError(null);

    const calls: Array<{ url: string; method: string }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input.toString();
        const method = (init?.method || 'GET').toUpperCase();
        calls.push({ url, method });
        // Simulate 404 on first route only during update to verify transparent fallback to POST /
        if (url.endsWith('/products/update')) {
          return new Response('Not Found', { status: 404 });
        }
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      })
    );

    const prod: Product = {
      id: 'prod-d1-route',
      name: 'زيت العود',
      nameEn: 'Olive Oil',
      sku: 'SKU-D1-1',
      barcode: '611777888',
      categoryId: 'cat-1',
      price: 90,
      costPrice: 65,
      stock: 10,
      lowStockThreshold: 3,
      unitType: 'liter',
      published: true,
      is_published: true,
      updatedAt: 1760000001000,
      syncVersion: 1
    };

    const unpubRes = await unpublishProductUnified(prod);
    expect(unpubRes.cloudflare.ok).toBe(true);
    expect(calls[0]).toEqual({
      url: `${CLOUDFLARE_PUBLISH_WORKER_URL}products/unpublish`,
      method: 'POST'
    });

    const updRes = await updateProductUnified({
      product: { ...prod, price: 95 },
      patch: { price: 95 },
      syncToCloudflare: true
    });
    expect(updRes.cloudflare.ok).toBe(true);
    expect(calls[1]).toEqual({
      url: `${CLOUDFLARE_PUBLISH_WORKER_URL}products/update`,
      method: 'PATCH'
    });
    // Transparent fallback to root POST / on 404
    expect(calls[2]).toEqual({
      url: CLOUDFLARE_PUBLISH_WORKER_URL,
      method: 'POST'
    });

    const summary = getCloudflareUsageSummary();
    expect(summary.dailyWriteLimit).toBe(100_000);
    expect(summary.dailyReadLimit).toBe(5_000_000);
    expect(summary.writesToday).toBe(2);
    expect(summary.requestsToday).toBe(2);

    vi.unstubAllGlobals();
  });

  it('strips cost, costPrice, and cost_price from legacy PRODUITS KV fallback responses', async () => {
    const db = createMockD1Database();
    const primaryKv = {
      async get(key: string, type?: string) {
        if (key !== 'products') return null;
        const val = [
          {
            id: 'kv-cost-1',
            name: 'زيت نباتي',
            price: 42,
            cost: 30,
            costPrice: 30,
            cost_price: 30,
            imageUrl: 'https://res.cloudinary.com/demo/image/upload/oil.jpg'
          }
        ];
        return type === 'json' ? val : JSON.stringify(val);
      }
    };
    const resPrimary = (await (
      await handleWorkerRequest(
        new Request('https://souk-publish.kadilahcen.workers.dev/', { method: 'GET' }),
        { DB: db, PRODUITS: primaryKv, 'CLE-PUBLICTION': 'secret' }
      )
    ).json()) as Array<Record<string, unknown>>;

    expect(resPrimary).toHaveLength(1);
    expect(resPrimary[0]['name']).toBe('زيت نباتي');
    expect(resPrimary[0]['price']).toBe(42);
    expect(resPrimary[0]['imageUrl']).toBe('https://res.cloudinary.com/demo/image/upload/oil.jpg');
    expect('cost' in resPrimary[0]).toBe(false);
    expect('costPrice' in resPrimary[0]).toBe(false);
    expect('cost_price' in resPrimary[0]).toBe(false);

    const listKv = {
      async get(key: string, type?: string) {
        if (key !== 'legacy:item-2') return null;
        const val = {
          id: 'kv-list-2',
          name: 'سكر قالب',
          price: 18,
          cost: 13,
          costPrice: 13,
          cost_price: 13,
          image_url: 'https://res.cloudinary.com/demo/image/upload/sugar.jpg'
        };
        return type === 'json' ? val : JSON.stringify(val);
      },
      async list() {
        return { keys: [{ name: 'legacy:item-2' }] };
      }
    };
    const resList = (await (
      await handleWorkerRequest(
        new Request('https://souk-publish.kadilahcen.workers.dev/products', { method: 'GET' }),
        { DB: db, PRODUITS: listKv, 'CLE-PUBLICTION': 'secret' }
      )
    ).json()) as Array<Record<string, unknown>>;

    expect(resList).toHaveLength(1);
    expect(resList[0]['name']).toBe('سكر قالب');
    expect(resList[0]['price']).toBe(18);
    expect(resList[0]['image_url']).toBe('https://res.cloudinary.com/demo/image/upload/sugar.jpg');
    expect('cost' in resList[0]).toBe(false);
    expect('costPrice' in resList[0]).toBe(false);
    expect('cost_price' in resList[0]).toBe(false);
  });

  it('serves all published products live from Supabase (no 9-item cap, no cost column, short revalidate, null image_url logged) and falls back to D1 on error', async () => {
    const db = createMockD1Database();
    const env = {
      DB: db,
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_ANON_KEY: 'sb_publishable_test_key',
      CLOUDINARY_CLOUD_NAME: 'jrrehjj6',
      CLE_PUBLICATION: 'secret-cf-test-key'
    };

    // Seed 1 fallback row in D1 with a valid non-slot image URL to verify fallback path on Supabase failure
    await handleWorkerRequest(
      new Request('https://souk-publish.kadilahcen.workers.dev/products/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-cle': 'secret-cf-test-key' },
        body: JSON.stringify([
          {
            id: 'd1-fb-1',
            name: 'D1 Fallback Item',
            price: 99,
            imageUrl: 'https://res.cloudinary.com/jrrehjj6/image/upload/v1/kadi_pos/d1-fb-1/img_1.jpg',
            updatedAt: 1000
          }
        ])
      }),
      env
    );

    const thirtyRows = Array.from({ length: 30 }, (_, idx) => ({
      id: `prod-${idx + 1}`,
      name: idx < 5 ? `No Image ${idx + 1}` : `Product ${idx + 1}`,
      barcode: `611000${idx + 1}`,
      price: 10 + idx,
      stock: 5,
      category: 'general',
      unit: 'piece',
      image_url:
        idx < 5
          ? null
          : `https://res.cloudinary.com/jrrehjj6/image/upload/v1/kadi-pos/p_${idx + 1}.jpg`,
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: `2026-01-02T00:00:${String(30 - idx).padStart(2, '0')}.000Z`,
      expiry_date: null,
      is_published: true
    }));

    const seenUrls: string[] = [];
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const u = typeof input === 'string' ? input : input.toString();
        seenUrls.push(u);
        if (u.includes('/rest/v1/kadi_product_images?')) {
          return new Response(
            JSON.stringify([
              {
                product_id: 'prod-6',
                image_url: 'https://res.cloudinary.com/jrrehjj6/image/upload/v1/kadi_pos/prod-6/img_2.jpg',
                sort_order: 2,
                slot: 'product'
              },
              {
                product_id: 'prod-6',
                image_url: 'https://res.cloudinary.com/jrrehjj6/image/upload/v1/kadi_pos/prod-6/img_3.jpg',
                sort_order: 3,
                slot: 'usage'
              },
              {
                product_id: 'prod-6',
                image_url: 'https://res.cloudinary.com/jrrehjj6/image/upload/v1/kadi_pos/slot_009/img_2.jpg',
                sort_order: 4,
                slot: 'extra'
              },
              {
                product_id: 'prod-7',
                image_url: 'https://res.cloudinary.com/jrrehjj6/image/upload/v1/kadi_pos/shared/dup.jpg',
                sort_order: 2,
                slot: 'product'
              },
              {
                product_id: 'prod-8',
                image_url: 'https://res.cloudinary.com/jrrehjj6/image/upload/v1/kadi_pos/shared/dup.jpg',
                sort_order: 2,
                slot: 'product'
              }
            ]),
            {
              status: 200,
              headers: { 'Content-Type': 'application/json' }
            }
          );
        }
        return new Response(JSON.stringify(thirtyRows), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      })
    );

    const liveRes = await handleWorkerRequest(
      new Request('https://souk-publish.kadilahcen.workers.dev/', { method: 'GET' }),
      env
    );
    expect(liveRes.status).toBe(200);
    expect(liveRes.headers.get('X-Data-Source')).toBe('supabase-live');
    expect(liveRes.headers.get('X-Product-Count')).toBe('30');
    expect(liveRes.headers.get('Cache-Control')).toContain('s-maxage=10');
    expect(seenUrls[0]).toContain('/rest/v1/kadi_products?');
    expect(seenUrls[0]).toContain('is_published=eq.true');
    expect(seenUrls[0]).not.toMatch(/cost/i);
    expect(seenUrls.some((u) => u.includes('/rest/v1/kadi_product_images?'))).toBe(true);

    const liveItems = (await liveRes.json()) as Array<Record<string, unknown>>;
    expect(liveItems).toHaveLength(30);
    expect(liveItems[0]['name']).toBe('No Image 1');
    expect(liveItems[0]['image_url']).toBe('');
    expect(liveItems[5]['image_url']).toBe(
      'https://res.cloudinary.com/jrrehjj6/image/upload/v1/kadi-pos/p_6.jpg'
    );
    expect(liveItems[5]['image_2']).toBe(
      'https://res.cloudinary.com/jrrehjj6/image/upload/v1/kadi_pos/prod-6/img_2.jpg'
    );
    expect(liveItems[5]['imageProduct']).toBe(
      'https://res.cloudinary.com/jrrehjj6/image/upload/v1/kadi_pos/prod-6/img_2.jpg'
    );
    expect(liveItems[5]['image_3']).toBe(
      'https://res.cloudinary.com/jrrehjj6/image/upload/v1/kadi_pos/prod-6/img_3.jpg'
    );
    expect(liveItems[5]['imageUsage']).toBe(
      'https://res.cloudinary.com/jrrehjj6/image/upload/v1/kadi_pos/prod-6/img_3.jpg'
    );
    expect(liveItems[5]['images']).toEqual([
      'https://res.cloudinary.com/jrrehjj6/image/upload/v1/kadi-pos/p_6.jpg',
      'https://res.cloudinary.com/jrrehjj6/image/upload/v1/kadi_pos/prod-6/img_2.jpg',
      'https://res.cloudinary.com/jrrehjj6/image/upload/v1/kadi_pos/prod-6/img_3.jpg'
    ]);
    // Shared secondary image stripped across prod-7 and prod-8
    expect(liveItems[6]['image_2']).toBeUndefined();
    expect(liveItems[7]['image_2']).toBeUndefined();
    expect('cost' in liveItems[0]).toBe(false);
    expect('costPrice' in liveItems[0]).toBe(false);
    expect('cost_price' in liveItems[0]).toBe(false);
    expect(warnSpy).toHaveBeenCalledWith(
      '[souk-publish] Published products with empty/null image_url:',
      ['No Image 1', 'No Image 2', 'No Image 3', 'No Image 4', 'No Image 5']
    );

    // /health reports live Supabase engine when configured
    const healthJson = (await (
      await handleWorkerRequest(
        new Request('https://souk-publish.kadilahcen.workers.dev/health', { method: 'GET' }),
        env
      )
    ).json()) as Record<string, unknown>;
    expect(healthJson['engine']).toBe('supabase-live+d1-fallback');
    expect(healthJson['supabaseConfigured']).toBe(true);

    // Supabase HTTP 500 falls back cleanly to D1
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('Server Error', { status: 500 }))
    );
    const fbRes = await handleWorkerRequest(
      new Request('https://souk-publish.kadilahcen.workers.dev/products', { method: 'GET' }),
      env
    );
    expect(fbRes.status).toBe(200);
    expect(fbRes.headers.get('X-Data-Source')).toBe('d1-fallback');
    const fbItems = (await fbRes.json()) as Array<Record<string, unknown>>;
    expect(fbItems).toHaveLength(1);
    expect(fbItems[0]['id']).toBe('d1-fb-1');

    warnSpy.mockRestore();
    vi.unstubAllGlobals();
  });

  it('enforces CLE_PUBLICATION -> CLE-PUBLICTION -> CLE secret priority, trims both sides of x-cle, and serves /health with version even without D1 binding', async () => {
    const db = createMockD1Database();

    // 1) When both CLE_PUBLICATION and CLE-PUBLICTION exist, CLE_PUBLICATION wins and trims whitespace on both sides
    const bothEnv = {
      DB: db,
      CLE_PUBLICATION: '  primary-secret  ',
      'CLE-PUBLICTION': 'legacy-secret',
      CLE: 'short-secret'
    };
    const oldRejected = await handleWorkerRequest(
      new Request('https://souk-publish.kadilahcen.workers.dev/products/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-cle': 'legacy-secret' },
        body: JSON.stringify([{ id: 'p-prio', name: 'P', price: 10 }])
      }),
      bothEnv
    );
    expect(oldRejected.status).toBe(403);

    const trimmedAccepted = await handleWorkerRequest(
      new Request('https://souk-publish.kadilahcen.workers.dev/products/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-cle': '  primary-secret\n' },
        body: JSON.stringify([{ id: 'p-prio', name: 'P', price: 10, updatedAt: 1000 }])
      }),
      bothEnv
    );
    expect(trimmedAccepted.status).toBe(200);
    const pubJson = (await trimmedAccepted.json()) as Record<string, unknown>;
    expect(pubJson['worker']).toBe('souk-publish');
    expect(typeof pubJson['version']).toBe('string');

    // 2) Falls back to env.CLE when others are absent
    const cleOnlyRes = await handleWorkerRequest(
      new Request('https://souk-publish.kadilahcen.workers.dev/products/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-cle': ' fallback-cle ' },
        body: JSON.stringify([{ id: 'p-cle', name: 'P2', price: 20, updatedAt: 2000 }])
      }),
      { DB: db, CLE: ' fallback-cle ' }
    );
    expect(cleOnlyRes.status).toBe(200);

    // 3) /health returns 200 with worker, version, and engine=supabase-live even if D1 binding is absent
    const noDbHealth = await handleWorkerRequest(
      new Request('https://souk-publish.kadilahcen.workers.dev/health', { method: 'GET' }),
      {
        SUPABASE_URL: 'https://example.supabase.co',
        SUPABASE_ANON_KEY: 'sb_publishable_test',
        CLOUDINARY_CLOUD_NAME: 'jrrehjj6',
        CLE_PUBLICATION: 'primary-secret'
      }
    );
    expect(noDbHealth.status).toBe(200);
    expect(noDbHealth.headers.get('X-Worker-Name')).toBe('souk-publish');
    expect(noDbHealth.headers.get('X-Worker-Engine')).toBe('supabase-live');
    const noDbJson = (await noDbHealth.json()) as Record<string, unknown>;
    expect(noDbJson['ok']).toBe(true);
    expect(noDbJson['engine']).toBe('supabase-live');
    expect(noDbJson['d1Bound']).toBe(false);
    expect(noDbJson['supabaseConfigured']).toBe(true);
    expect(noDbJson['cloudinaryConfigured']).toBe(true);
    expect(noDbJson['secretConfigured']).toBe(true);
  });

  it('serves cost ONLY on GET /products?scope=pos with valid x-cle when Worker reads Supabase live (without D1 binding), and blocks unauthorized requests with 403', async () => {
    const requestedSupabaseUrls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const u = typeof input === 'string' ? input : input.toString();
        requestedSupabaseUrls.push(u);
        return new Response(
          JSON.stringify([
            {
              id: 'sb-1',
              name: 'أتاي',
              price: 25,
              cost: 16,
              stock: 30,
              is_published: true,
              image_url: 'https://res.cloudinary.com/jrrehjj6/image/upload/tea.jpg'
            }
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      })
    );

    const supabaseOnlyEnv = {
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_ANON_KEY: 'sb_publishable_test',
      CLOUDINARY_CLOUD_NAME: 'jrrehjj6',
      CLE_PUBLICATION: 'pos-secret-key'
    };

    // 1) Public GET / must NOT select or return cost
    const publicRes = await handleWorkerRequest(
      new Request('https://souk-publish.kadilahcen.workers.dev/', { method: 'GET' }),
      supabaseOnlyEnv
    );
    expect(publicRes.status).toBe(200);
    const publicItems = (await publicRes.json()) as Array<Record<string, unknown>>;
    expect(publicItems).toHaveLength(1);
    expect(publicItems[0]).not.toHaveProperty('cost');
    expect(publicItems[0]).not.toHaveProperty('costPrice');
    expect(decodeURIComponent(requestedSupabaseUrls[0])).not.toContain('cost');

    // 2) Unauthenticated GET /products?scope=pos must return 403 (never 500 or 200)
    const rejectedPos = await handleWorkerRequest(
      new Request('https://souk-publish.kadilahcen.workers.dev/products?scope=pos', { method: 'GET' }),
      supabaseOnlyEnv
    );
    expect(rejectedPos.status).toBe(403);

    // 3) Authenticated GET /products?scope=pos with valid x-cle returns cost
    const authedPos = await handleWorkerRequest(
      new Request('https://souk-publish.kadilahcen.workers.dev/products?scope=pos', {
        method: 'GET',
        headers: { 'x-cle': '  pos-secret-key ' }
      }),
      supabaseOnlyEnv
    );
    expect(authedPos.status).toBe(200);
    expect(authedPos.headers.get('Cache-Control')).toContain('no-store');
    const posItems = (await authedPos.json()) as Array<Record<string, unknown>>;
    expect(posItems).toHaveLength(1);
    expect(posItems[0]['cost']).toBe(16);
    expect(posItems[0]['costPrice']).toBe(16);

    vi.unstubAllGlobals();
  });
});
