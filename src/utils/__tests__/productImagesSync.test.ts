import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../../types';
import {
  getProductAdditionalImageRecords,
  getProductGallerySlides
} from '../productImages';
import {
  applyRemoteProductImagesToProducts,
  buildProductImageRowsForSupabase,
  deleteProductAdditionalImagesFromSupabase,
  fetchProductImagesFromSupabase,
  mergeLocalAndSupabaseProducts,
  resetProductImagesSchemaModeCache,
  syncProductAdditionalImagesToSupabase
} from '../supabaseSync';

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: overrides.id ?? 'prod-img-1',
    name: overrides.name ?? 'زيت أركان',
    nameEn: overrides.nameEn ?? 'Argan Oil',
    sku: overrides.sku ?? 'ARG-1',
    barcode: overrides.barcode ?? '6111000111',
    categoryId: overrides.categoryId ?? 'cat-1',
    price: overrides.price ?? 120,
    costPrice: overrides.costPrice ?? 70,
    stock: overrides.stock ?? 10,
    lowStockThreshold: overrides.lowStockThreshold ?? 2,
    unitType: overrides.unitType ?? 'piece',
    published: overrides.published ?? true,
    is_published: overrides.is_published ?? true,
    ...overrides
  };
}

afterEach(() => {
  resetProductImagesSchemaModeCache();
  vi.restoreAllMocks();
});

describe('Product additional images helpers', () => {
  it('excludes primary image_url and keeps ordered slots 2, 3, and 4+ linked to product_id', () => {
    const product = makeProduct({
      id: 'p-multi',
      image_url: 'https://res.cloudinary.com/demo/image/upload/box.jpg',
      imageProduct: 'https://res.cloudinary.com/demo/image/upload/alone.jpg',
      imageUsage: 'https://res.cloudinary.com/demo/image/upload/usage.jpg',
      additionalImages: [
        'https://res.cloudinary.com/demo/image/upload/extra4.jpg',
        'https://res.cloudinary.com/demo/image/upload/box.jpg', // duplicate of primary should be skipped
        'https://res.cloudinary.com/demo/image/upload/extra5.jpg'
      ]
    });

    const records = getProductAdditionalImageRecords(product);
    expect(records).toEqual([
      {
        image_url: 'https://res.cloudinary.com/demo/image/upload/alone.jpg',
        sort_order: 1,
        slot: 'product'
      },
      {
        image_url: 'https://res.cloudinary.com/demo/image/upload/usage.jpg',
        sort_order: 2,
        slot: 'usage'
      },
      {
        image_url: 'https://res.cloudinary.com/demo/image/upload/extra4.jpg',
        sort_order: 3,
        slot: 'extra'
      },
      {
        image_url: 'https://res.cloudinary.com/demo/image/upload/extra5.jpg',
        sort_order: 4,
        slot: 'extra'
      }
    ]);

    const rows = buildProductImageRowsForSupabase(product);
    expect(rows.every((r) => r.product_id === 'p-multi')).toBe(true);
    expect(rows).toHaveLength(4);
  });

  it('builds gallery slides for 4+ images including extra photos', () => {
    const slides = getProductGallerySlides({
      image_url: 'https://res.cloudinary.com/demo/image/upload/1.jpg',
      image_2: 'https://res.cloudinary.com/demo/image/upload/2.jpg',
      image_3: 'https://res.cloudinary.com/demo/image/upload/3.jpg',
      additionalImages: ['https://res.cloudinary.com/demo/image/upload/4.jpg']
    });
    expect(slides).toHaveLength(4);
    expect(slides.map((s) => s.role)).toEqual(['box', 'product', 'usage', 'extra']);
    expect(slides[3].labelAr).toBe('صورة 4');
  });

  it('hydrates products with rows fetched from kadi_product_images', () => {
    const base = makeProduct({
      id: 'p-hyd',
      image_url: 'https://res.cloudinary.com/demo/image/upload/main.jpg'
    });
    const [hydrated] = applyRemoteProductImagesToProducts(
      [base],
      [
        {
          product_id: 'p-hyd',
          image_url: 'https://res.cloudinary.com/demo/image/upload/extra4.jpg',
          sort_order: 3,
          slot: 'extra'
        },
        {
          product_id: 'p-hyd',
          image_url: 'https://res.cloudinary.com/demo/image/upload/alone.jpg',
          sort_order: 1,
          slot: 'product'
        },
        {
          product_id: 'p-hyd',
          image_url: 'https://res.cloudinary.com/demo/image/upload/usage.jpg',
          sort_order: 2,
          slot: 'usage'
        }
      ]
    );

    expect(hydrated.image_2).toBe('https://res.cloudinary.com/demo/image/upload/alone.jpg');
    expect(hydrated.image_3).toBe('https://res.cloudinary.com/demo/image/upload/usage.jpg');
    expect(hydrated.additionalImages).toEqual([
      'https://res.cloudinary.com/demo/image/upload/extra4.jpg'
    ]);
  });

  it('merges additionalImages and marks product for push when local extras differ', () => {
    const localProd = makeProduct({
      id: 'p-merge-img',
      additionalImages: ['https://res.cloudinary.com/demo/image/upload/extra4.jpg'],
      updatedAt: 2000
    });
    const remoteRow = {
      id: 'p-merge-img',
      name: localProd.name,
      price: localProd.price,
      stock: localProd.stock,
      is_published: true,
      updated_at: new Date(1000).toISOString()
    };
    const merged = mergeLocalAndSupabaseProducts({
      localProducts: [localProd],
      remoteRows: [remoteRow]
    });
    expect(merged.mergedProducts[0].additionalImages).toEqual([
      'https://res.cloudinary.com/demo/image/upload/extra4.jpg'
    ]);
    expect(merged.productsToPush.some((p) => p.id === 'p-merge-img')).toBe(true);
  });
});

describe('Supabase kadi_product_images CRUD sync', () => {
  it('replaces edited additional images by deleting old rows then inserting updated rows', async () => {
    const calls: Array<{ url: string; method: string; body?: unknown }> = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = (init?.method || 'GET').toUpperCase();
      const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
      calls.push({ url, method, body });
      return new Response('', { status: 200 });
    });

    const res = await syncProductAdditionalImagesToSupabase(
      'p-edit-1',
      makeProduct({
        id: 'p-edit-1',
        image_url: 'https://res.cloudinary.com/demo/image/upload/1.jpg',
        imageProduct: 'https://res.cloudinary.com/demo/image/upload/2-new.jpg',
        imageUsage: 'https://res.cloudinary.com/demo/image/upload/3-new.jpg',
        additionalImages: ['https://res.cloudinary.com/demo/image/upload/4-new.jpg']
      })
    );

    expect(res).toEqual({ synced: true, count: 3 });
    expect(calls).toHaveLength(2);
    expect(calls[0].method).toBe('DELETE');
    expect(calls[0].url).toContain('/rest/v1/kadi_product_images?product_id=eq.p-edit-1');
    expect(calls[1].method).toBe('POST');
    expect(calls[1].url).toContain('/rest/v1/kadi_product_images');
    expect(calls[1].body).toMatchObject([
      {
        product_id: 'p-edit-1',
        image_url: 'https://res.cloudinary.com/demo/image/upload/2-new.jpg',
        sort_order: 1,
        slot: 'product'
      },
      {
        product_id: 'p-edit-1',
        image_url: 'https://res.cloudinary.com/demo/image/upload/3-new.jpg',
        sort_order: 2,
        slot: 'usage'
      },
      {
        product_id: 'p-edit-1',
        image_url: 'https://res.cloudinary.com/demo/image/upload/4-new.jpg',
        sort_order: 3,
        slot: 'extra'
      }
    ]);
  });

  it('deletes all additional image rows when all extra images are removed in the app', async () => {
    const calls: Array<{ url: string; method: string }> = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = (init?.method || 'GET').toUpperCase();
      calls.push({ url, method });
      return new Response('', { status: 200 });
    });

    const res = await syncProductAdditionalImagesToSupabase(
      'p-clear-1',
      makeProduct({
        id: 'p-clear-1',
        image_url: 'https://res.cloudinary.com/demo/image/upload/1.jpg',
        imageProduct: '',
        imageUsage: '',
        additionalImages: []
      })
    );

    expect(res).toEqual({ synced: true, count: 0 });
    expect(calls).toHaveLength(1);
    expect(calls[0].method).toBe('DELETE');
    expect(calls[0].url).toContain('product_id=eq.p-clear-1');
  });

  it('returns empty array safely when kadi_product_images table is not created yet', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ code: 'PGRST205' }), { status: 404 })
    );
    const rows = await fetchProductImagesFromSupabase(['p-1']);
    expect(rows).toEqual([]);
  });

  it('deletes linked image rows for deleted product IDs', async () => {
    let calledUrl = '';
    let calledMethod = '';
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      calledUrl = typeof input === 'string' ? input : input.toString();
      calledMethod = (init?.method || 'GET').toUpperCase();
      return new Response('', { status: 200 });
    });

    const res = await deleteProductAdditionalImagesFromSupabase(['p-del-1']);
    expect(res.synced).toBe(true);
    expect(calledMethod).toBe('DELETE');
    expect(calledUrl).toContain('/rest/v1/kadi_product_images?product_id=eq.p-del-1');
  });

  it('falls back to position schema on INSERT and SELECT when sort_order/slot columns do not exist', async () => {
    const calls: Array<{ url: string; method: string; body?: unknown }> = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = (init?.method || 'GET').toUpperCase();
      const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
      calls.push({ url, method, body });
      if (method === 'DELETE') return new Response(null, { status: 204 });
      if (method === 'POST' && Array.isArray(body) && 'sort_order' in body[0]) {
        return new Response(
          JSON.stringify({ code: '42703', message: 'column kadi_product_images.sort_order does not exist' }),
          { status: 400 }
        );
      }
      if (method === 'POST') return new Response('', { status: 201 });
      if (method === 'GET' && url.includes('select=product_id,image_url,position')) {
        return new Response(
          JSON.stringify([
            {
              product_id: 'p-live-1',
              image_url: 'https://res.cloudinary.com/demo/image/upload/2.jpg',
              position: 1,
              created_at: '2026-12-21T10:00:00Z'
            }
          ]),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({ code: '42703', message: 'column kadi_product_images.sort_order does not exist' }),
        { status: 400 }
      );
    });

    const writeRes = await syncProductAdditionalImagesToSupabase(
      'p-live-1',
      makeProduct({
        id: 'p-live-1',
        image_url: 'https://res.cloudinary.com/demo/image/upload/1.jpg',
        imageProduct: 'https://res.cloudinary.com/demo/image/upload/2.jpg'
      })
    );
    expect(writeRes).toEqual({ synced: true, count: 1 });
    expect(calls[2].body).toEqual([
      {
        product_id: 'p-live-1',
        image_url: 'https://res.cloudinary.com/demo/image/upload/2.jpg',
        position: 1
      }
    ]);

    const fetched = await fetchProductImagesFromSupabase(['p-live-1']);
    expect(fetched).toEqual([
      {
        product_id: 'p-live-1',
        image_url: 'https://res.cloudinary.com/demo/image/upload/2.jpg',
        sort_order: 1,
        position: 1,
        created_at: '2026-12-21T10:00:00Z'
      }
    ]);
  });
});
