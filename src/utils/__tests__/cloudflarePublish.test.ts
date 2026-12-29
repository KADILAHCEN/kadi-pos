import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Category, Product } from '../../types';
import {
  CLOUDFLARE_PUBLISH_KEY_STORAGE,
  CLOUDFLARE_PUBLISH_WORKER_URL,
  fetchPosProductsWithCostFromWorker,
  getStoredPublishKey,
  publishProductsToCloudflareWorker,
  saveStoredPublishKey
} from '../cloudflarePublish';
import {
  FREE_PUBLISH_SLOTS_STORAGE_KEY,
  allocatePublishSlotsForBatch,
  formatPublishSlotPublicId,
  getFreePublishSlots,
  releasePublishSlot,
  saveFreePublishSlots
} from '../publishSlots';
import * as cloudinaryUpload from '../cloudinaryUpload';

function makeProduct(id: string, name: string, overrides?: Partial<Product>): Product {
  return {
    id,
    name,
    nameEn: name,
    sku: `SKU-${id}`,
    barcode: `611000${id}`,
    categoryId: 'cat-1',
    price: 20,
    costPrice: 12,
    stock: 15,
    lowStockThreshold: 5,
    unitType: 'piece',
    ...overrides
  };
}

const SAMPLE_CATEGORIES: Category[] = [
  { id: 'cat-all', name: 'الكل', nameEn: 'All', color: '#000000' },
  { id: 'cat-1', name: 'مواد غذائية عامة', nameEn: 'Alimentation Générale', color: '#059669' },
  { id: 'cat-custom', name: 'عطور ومستحضرات خاصة', nameEn: 'Parfums', color: '#7C3AED' }
];

describe('Cloudflare Worker publication & Cloudinary publishSlot system', () => {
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

  it('never hardcodes a secret key and saves/loads key under cle_publication in localStorage', () => {
    expect(CLOUDFLARE_PUBLISH_KEY_STORAGE).toBe('cle_publication');
    expect(getStoredPublishKey()).toBe('');

    saveStoredPublishKey('ma-cle-secrete-test');
    expect(storageMap.get('cle_publication')).toBe('ma-cle-secrete-test');
    expect(getStoredPublishKey()).toBe('ma-cle-secrete-test');
  });

  it('formats fixed public_ids kadi_pos/slot_045/img_1..3 and supports unlimited slot numbers', () => {
    expect(formatPublishSlotPublicId(1, 1)).toBe('kadi_pos/slot_001/img_1');
    expect(formatPublishSlotPublicId(45, 1)).toBe('kadi_pos/slot_045/img_1');
    expect(formatPublishSlotPublicId(45, 2)).toBe('kadi_pos/slot_045/img_2');
    expect(formatPublishSlotPublicId(45, 3)).toBe('kadi_pos/slot_045/img_3');
    expect(formatPublishSlotPublicId(1250, 2)).toBe('kadi_pos/slot_1250/img_2');
  });

  it('allocates smallest freed slot first, falls back to maxUsed + 1, persists free slots, and reclaims own previous slot on republish if free', () => {
    saveFreePublishSlots([45, 7, 19]);
    expect(JSON.parse(storageMap.get(FREE_PUBLISH_SLOTS_STORAGE_KEY) || '[]')).toEqual([7, 19, 45]);

    const publishedExisting = [
      makeProduct('e1', 'E1', { publishSlot: 1, published: true, is_published: true }),
      makeProduct('e2', 'E2', { publishSlot: 500, published: true, is_published: true })
    ];

    // New product takes smallest freed slot (7)
    const firstNew = makeProduct('n1', 'New 1');
    const alloc1 = allocatePublishSlotsForBatch({
      targetProducts: [firstNew],
      allProducts: [...publishedExisting, firstNew]
    });
    expect(alloc1.assignedSlotsByProductId['n1']).toBe(7);
    expect(alloc1.nextFreeSlots).toEqual([19, 45]);

    // When no freed slots remain, allocates maxUsedSlot + 1 (501, no upper cap)
    saveFreePublishSlots([]);
    const allocUnlimited = allocatePublishSlotsForBatch({
      targetProducts: [firstNew],
      allProducts: [...publishedExisting, firstNew]
    });
    expect(allocUnlimited.assignedSlotsByProductId['n1']).toBe(501);

    // Unpublishing adds slot 45 to freed list and preserves it on disk
    releasePublishSlot(45);
    expect(getFreePublishSlots()).toEqual([45]);

    // Republishing the same unpublished product whose previous slot was 45 reclaims 45
    const republishSelf = makeProduct('r1', 'Republish Self', {
      publishSlot: 45,
      published: false,
      is_published: false
    });
    const allocSelf = allocatePublishSlotsForBatch({
      targetProducts: [republishSelf],
      allProducts: [...publishedExisting, republishSelf]
    });
    expect(allocSelf.assignedSlotsByProductId['r1']).toBe(45);
    expect(allocSelf.nextFreeSlots).toEqual([]);

    // If another published product already took 45, republishing r1 must NOT collide and gets maxUsed + 1
    const otherOwner45 = makeProduct('o45', 'Owner 45', {
      publishSlot: 45,
      published: true,
      is_published: true
    });
    const allocConflict = allocatePublishSlotsForBatch({
      targetProducts: [republishSelf],
      allProducts: [...publishedExisting, otherOwner45, republishSelf]
    });
    expect(allocConflict.assignedSlotsByProductId['r1']).toBe(501);
  });

  it('uploads img_1 -> img_2 -> img_3 sequentially with kadi_pos/{productId}/img_N public_id (no slot_), overwrite=true, invalidate=true, sends images[], first imageUrl, exact category, and strips all base64', async () => {
    saveStoredPublishKey('secret-xyz');
    saveFreePublishSlots([45, 99]);

    const uploadCalls: Array<{
      slotSuffix?: string;
      exactPublicId?: string;
      overwrite?: boolean;
      invalidate?: boolean;
    }> = [];

    const uploadSpy = vi
      .spyOn(cloudinaryUpload, 'uploadProductImageToCloudinary')
      .mockImplementation(async (params) => {
        uploadCalls.push({
          slotSuffix: params.slotSuffix,
          exactPublicId: params.exactPublicId,
          overwrite: params.overwrite,
          invalidate: params.invalidate
        });
        return {
          ok: true,
          image_url: `https://res.cloudinary.com/demo/image/upload/v1/${params.exactPublicId}.jpg`,
          previewDataUrl: '',
          public_id: params.exactPublicId || '',
          fileName: `${params.exactPublicId}.jpg`,
          folder: `kadi_pos/${params.productId}`,
          width: 800,
          height: 800,
          byteLength: 1024,
          mode: 'unsigned-preset'
        };
      });

    const threePhotoProduct = makeProduct('p3', 'زيت أركان', {
      categoryId: 'cat-custom',
      image: 'data:image/jpeg;base64,AAAA_SLOT1_LONG_BASE64',
      imageBase64: 'data:image/jpeg;base64,AAAA_SLOT1_DUP',
      imageProduct: 'data:image/jpeg;base64,BBBB_SLOT2_BASE64',
      image_2: 'data:image/jpeg;base64,BBBB_SLOT2_BASE64',
      imageUsage: 'data:image/jpeg;base64,CCCC_SLOT3_BASE64',
      image_3: 'data:image/jpeg;base64,CCCC_SLOT3_BASE64'
    });

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    const result = await publishProductsToCloudflareWorker([threePhotoProduct], undefined, {
      categories: SAMPLE_CATEGORIES,
      allProducts: [threePhotoProduct]
    });

    expect(result.ok).toBe(true);
    expect(result.status).toBe(200);
    expect(result.message).toBe('Publication réussie');

    // Uploaded sequentially img_1 -> img_2 -> img_3 with product-owned public_id (strictly no slot_)
    expect(uploadSpy).toHaveBeenCalledTimes(3);
    expect(uploadCalls).toEqual([
      {
        slotSuffix: 'img_1',
        exactPublicId: 'kadi_pos/p3/img_1',
        overwrite: true,
        invalidate: true
      },
      {
        slotSuffix: 'img_2',
        exactPublicId: 'kadi_pos/p3/img_2',
        overwrite: true,
        invalidate: true
      },
      {
        slotSuffix: 'img_3',
        exactPublicId: 'kadi_pos/p3/img_3',
        overwrite: true,
        invalidate: true
      }
    ]);

    expect(result.localImageUpdates?.['p3']?.image_url).toBe(
      'https://res.cloudinary.com/demo/image/upload/v1/kadi_pos/p3/img_1.jpg'
    );

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe(CLOUDFLARE_PUBLISH_WORKER_URL);
    expect(init?.method).toBe('POST');
    expect(init?.headers).toEqual({
      'Content-Type': 'application/json',
      'x-cle': 'secret-xyz'
    });

    const rawBody = String(init?.body || '');
    expect(rawBody).not.toContain('data:image');
    expect(rawBody).not.toContain('slot_');

    const sent = JSON.parse(rawBody);
    expect(sent).toHaveLength(1);
    expect(sent[0].images).toEqual([
      'https://res.cloudinary.com/demo/image/upload/v1/kadi_pos/p3/img_1.jpg',
      'https://res.cloudinary.com/demo/image/upload/v1/kadi_pos/p3/img_2.jpg',
      'https://res.cloudinary.com/demo/image/upload/v1/kadi_pos/p3/img_3.jpg'
    ]);
    expect(sent[0].imageUrl).toBe(
      'https://res.cloudinary.com/demo/image/upload/v1/kadi_pos/p3/img_1.jpg'
    );
    expect(sent[0].image_url).toBe(
      'https://res.cloudinary.com/demo/image/upload/v1/kadi_pos/p3/img_1.jpg'
    );
    expect(sent[0].image).toBe(
      'https://res.cloudinary.com/demo/image/upload/v1/kadi_pos/p3/img_1.jpg'
    );
    expect(sent[0].imageBase64).toBeUndefined();
    expect(sent[0].category).toBe('عطور ومستحضرات خاصة');
  });

  it('when product has only 1 image, uploads ONLY kadi_pos/{productId}/img_1, reuses non-slot HTTPS URL cleanly, and strips forbidden slot_ URLs', async () => {
    saveStoredPublishKey('secret-xyz');

    const uploadSpy = vi
      .spyOn(cloudinaryUpload, 'uploadProductImageToCloudinary')
      .mockImplementation(async (params) => ({
        ok: true,
        image_url: `https://res.cloudinary.com/demo/image/upload/v2/${params.exactPublicId}.jpg`,
        previewDataUrl: '',
        public_id: params.exactPublicId || '',
        fileName: 'img_1.jpg',
        folder: `kadi_pos/${params.productId}`,
        width: 800,
        height: 800,
        byteLength: 500,
        mode: 'unsigned-preset'
      }));

    const onePhotoReplacement = makeProduct('p-new', 'شاي أخضر', {
      categoryId: 'cat-1',
      image: 'data:image/png;base64,NEW_SINGLE_IMAGE',
      imageProduct: '',
      image_2: '',
      imageUsage: '',
      image_3: '',
      additionalImages: [
        'https://res.cloudinary.com/demo/image/upload/v1/kadi_pos/slot_045/img_2.jpg',
        'https://res.cloudinary.com/demo/image/upload/v1/kadi_pos/slot_045/img_3.jpg'
      ]
    });

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    const result = await publishProductsToCloudflareWorker([onePhotoReplacement], undefined, {
      categories: SAMPLE_CATEGORIES
    });

    expect(result.ok).toBe(true);
    expect(uploadSpy).toHaveBeenCalledTimes(1);
    expect(uploadSpy.mock.calls[0][0].exactPublicId).toBe('kadi_pos/p-new/img_1');

    const sent = JSON.parse(String(fetchSpy.mock.calls[0][1]?.body || ''));
    expect(sent[0].images).toEqual([
      'https://res.cloudinary.com/demo/image/upload/v2/kadi_pos/p-new/img_1.jpg'
    ]);
    expect(sent[0].imageProduct).toBeUndefined();
    expect(sent[0].imageUsage).toBeUndefined();
    expect(sent[0].additionalImages).toBeUndefined();

    // Subsequent publish of same product whose URL is already a valid non-slot HTTPS URL skips re-upload
    uploadSpy.mockClear();
    const alreadyUploadedProduct = makeProduct('p-new', 'شاي أخضر', {
      published: true,
      is_published: true,
      imageUrl: 'https://res.cloudinary.com/demo/image/upload/v2/kadi_pos/p-new/img_1.jpg',
      image_url: 'https://res.cloudinary.com/demo/image/upload/v2/kadi_pos/p-new/img_1.jpg',
      image: 'data:image/png;base64,CACHED_PREVIEW_STRIPPED'
    });
    const res2 = await publishProductsToCloudflareWorker([alreadyUploadedProduct], undefined, {
      categories: SAMPLE_CATEGORIES
    });
    expect(res2.ok).toBe(true);
    expect(uploadSpy).not.toHaveBeenCalled();
    const rawBody2 = String(fetchSpy.mock.calls[1][1]?.body || '');
    expect(rawBody2).not.toContain('data:image');
  });

  it('publishes product with valid img_1 + img_3 and records retry queue + warning when secondary img_2 fails', async () => {
    saveStoredPublishKey('secret-xyz');

    vi.spyOn(cloudinaryUpload, 'uploadProductImageToCloudinary').mockImplementation(
      async (params) => {
        if (params.slotSuffix === 'img_2') {
          throw new Error('Upload preset not found');
        }
        return {
          ok: true,
          image_url: `https://res.cloudinary.com/demo/image/upload/v1/${params.exactPublicId}.jpg`,
          previewDataUrl: '',
          public_id: params.exactPublicId || '',
          fileName: 'img.jpg',
          folder: `kadi_pos/${params.productId}`,
          width: 800,
          height: 800,
          byteLength: 500,
          mode: 'unsigned-preset'
        };
      }
    );

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    const failingSecondaryProduct = makeProduct('p-fail', 'عسل حر', {
      image: 'data:image/jpeg;base64,VALID_SLOT1',
      imageProduct: 'data:image/jpeg;base64,BROKEN_SLOT2',
      imageUsage: 'data:image/jpeg;base64,VALID_SLOT3'
    });

    const result = await publishProductsToCloudflareWorker([failingSecondaryProduct], undefined, {
      categories: SAMPLE_CATEGORIES
    });

    expect(result.ok).toBe(true);
    expect(result.succeededCount).toBe(1);
    expect(result.failedCount).toBe(0);
    expect(result.imageWarningCount).toBe(1);
    expect(result.imageWarnings?.[0]?.slotSuffix).toBe('slot_2');
    expect(result.imageWarnings?.[0]?.reason).toContain('Upload preset not found');
    expect(result.message).toContain('تحذير صور: 1');
    expect(result.message).toContain('Upload preset not found');
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const sent = JSON.parse(String(fetchSpy.mock.calls[0][1]?.body || ''));
    expect(sent).toHaveLength(1);
    expect(sent[0].id).toBe('p-fail');
    // Still carries valid img_1 and img_3 images while omitting broken img_2
    expect(sent[0].images).toEqual([
      'https://res.cloudinary.com/demo/image/upload/v1/kadi_pos/p-fail/img_1.jpg',
      'https://res.cloudinary.com/demo/image/upload/v1/kadi_pos/p-fail/img_3.jpg'
    ]);
  });

  it('STOPS publishing a product whose primary img_1 upload fails while still publishing healthy products in the batch', async () => {
    saveStoredPublishKey('secret-xyz');

    vi.spyOn(cloudinaryUpload, 'uploadProductImageToCloudinary').mockImplementation(
      async (params) => {
        if (params.productId === 'p-broken-primary') {
          throw new Error('Preset locked');
        }
        return {
          ok: true,
          image_url: `https://res.cloudinary.com/demo/image/upload/v1/${params.exactPublicId}.jpg`,
          previewDataUrl: '',
          public_id: params.exactPublicId || '',
          fileName: 'img.jpg',
          folder: `kadi_pos/${params.productId}`,
          width: 800,
          height: 800,
          byteLength: 500,
          mode: 'unsigned-preset'
        };
      }
    );

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    // Local image upload fails -> MUST STOP publishing p-broken-primary (never publish without image!)
    const p1 = makeProduct('p-broken-primary', 'كريم فا', {
      image: 'data:image/jpeg;base64,NEW_LOCAL'
    });
    const p2 = makeProduct('p-ok', 'شاي', {
      image: 'data:image/jpeg;base64,OK_LOCAL'
    });

    const result = await publishProductsToCloudflareWorker([p1, p2], undefined, {
      categories: SAMPLE_CATEGORIES
    });

    expect(result.ok).toBe(true);
    expect(result.succeededCount).toBe(1);
    expect(result.failedCount).toBe(1);
    expect(result.message).toContain('Preset locked');
    const sent = JSON.parse(String(fetchSpy.mock.calls[0][1]?.body || ''));
    expect(sent).toHaveLength(1);
    expect(sent[0].id).toBe('p-ok');
    expect(sent[0].imageUrl).toBe('https://res.cloudinary.com/demo/image/upload/v1/kadi_pos/p-ok/img_1.jpg');
  });

  it('returns "Clé incorrecte" and keeps freePublishSlots untouched when Worker responds with HTTP 403', async () => {
    saveStoredPublishKey('wrong-key');
    saveFreePublishSlots([8]);
    const products = [
      makeProduct('1', 'Produit 1', { image_url: 'https://res.cloudinary.com/demo/image/upload/v1/kadi_pos/1/img_1.jpg' }),
      makeProduct('2', 'Produit 2', { image_url: 'https://res.cloudinary.com/demo/image/upload/v1/kadi_pos/2/img_1.jpg' })
    ];

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('Forbidden', { status: 403 }));

    const result = await publishProductsToCloudflareWorker(products, undefined, {
      categories: SAMPLE_CATEGORIES
    });

    expect(result.ok).toBe(false);
    expect(result.status).toBe(403);
    expect(result.message).toBe('Clé incorrecte');
    expect(result.succeededCount).toBe(0);
    expect(result.failedCount).toBe(2);
    expect(getFreePublishSlots()).toEqual([8]);
  });

  it('trims whitespace on x-cle header and handles HTTP 401 as "Clé incorrecte"', async () => {
    saveStoredPublishKey('  my-trimmed-key\n ');
    expect(getStoredPublishKey()).toBe('my-trimmed-key');

    const products = [
      makeProduct('401-1', 'Produit 401', { image_url: 'https://res.cloudinary.com/demo/image/upload/v1/kadi_pos/401-1/img_1.jpg' })
    ];
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('Unauthorized', { status: 401 }));

    const result = await publishProductsToCloudflareWorker(products, '  override-key  ', {
      categories: SAMPLE_CATEGORIES
    });

    expect(fetchSpy.mock.calls[0][1]?.headers).toEqual({
      'Content-Type': 'application/json',
      'x-cle': 'override-key'
    });
    expect(result.ok).toBe(false);
    expect(result.status).toBe(401);
    expect(result.message).toBe('Clé incorrecte');
  });

  it('fetches POS costs via Worker ?scope=pos strictly when x-cle key is verified', async () => {
    saveStoredPublishKey('');
    const emptyKeyRes = await fetchPosProductsWithCostFromWorker();
    expect(emptyKeyRes.ok).toBe(false);
    expect(emptyKeyRes.status).toBe(401);

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify([{ id: 'p-1', name: 'Tea', price: 25, cost: 17, costPrice: 17 }]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      })
    );

    const okRes = await fetchPosProductsWithCostFromWorker('  valid-pos-key ');
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(String(fetchSpy.mock.calls[0][0])).toContain('/products?scope=pos');
    expect(fetchSpy.mock.calls[0][1]?.headers).toEqual({
      'x-cle': 'valid-pos-key',
      Accept: 'application/json'
    });
    expect(okRes.ok).toBe(true);
    expect(okRes.costById['p-1']).toBe(17);
  });
});
