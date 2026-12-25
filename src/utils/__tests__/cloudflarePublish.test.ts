import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Category, Product } from '../../types';
import {
  CLOUDFLARE_PUBLISH_KEY_STORAGE,
  CLOUDFLARE_PUBLISH_WORKER_URL,
  getStoredPublishKey,
  publishProductsToCloudflareWorker,
  saveStoredPublishKey
} from '../cloudflarePublish';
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

describe('Cloudflare Worker publication (souk-publish)', () => {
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

  it('uploads slot_1 -> slot_2 -> slot_3 sequentially to Cloudinary, sends images[], sets first imageUrl, strips all data:image base64, and sets exact category', async () => {
    saveStoredPublishKey('secret-xyz');

    const callOrder: string[] = [];
    const uploadSpy = vi
      .spyOn(cloudinaryUpload, 'uploadProductImageToCloudinary')
      .mockImplementation(async (params) => {
        const slot = params.slotSuffix || 'slot_1';
        callOrder.push(slot);
        return {
          ok: true,
          image_url: `https://res.cloudinary.com/demo/image/upload/v1/kadi-pos/${params.productId}_${slot}.jpg`,
          previewDataUrl: '',
          public_id: `kadi-pos/${params.productId}_${slot}`,
          fileName: `${params.productId}_${slot}.jpg`,
          folder: 'kadi-pos',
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
      categories: SAMPLE_CATEGORIES
    });

    expect(result.ok).toBe(true);
    expect(result.status).toBe(200);
    expect(result.message).toBe('Publication réussie');

    // Uploaded in exact sequential order: slot_1 -> slot_2 -> slot_3
    expect(uploadSpy).toHaveBeenCalledTimes(3);
    expect(callOrder).toEqual(['slot_1', 'slot_2', 'slot_3']);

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

    const sent = JSON.parse(rawBody);
    expect(sent).toHaveLength(1);
    expect(sent[0].images).toEqual([
      'https://res.cloudinary.com/demo/image/upload/v1/kadi-pos/p3_slot_1.jpg',
      'https://res.cloudinary.com/demo/image/upload/v1/kadi-pos/p3_slot_2.jpg',
      'https://res.cloudinary.com/demo/image/upload/v1/kadi-pos/p3_slot_3.jpg'
    ]);
    expect(sent[0].imageUrl).toBe(
      'https://res.cloudinary.com/demo/image/upload/v1/kadi-pos/p3_slot_1.jpg'
    );
    expect(sent[0].image_url).toBe(
      'https://res.cloudinary.com/demo/image/upload/v1/kadi-pos/p3_slot_1.jpg'
    );
    expect(sent[0].image).toBe(
      'https://res.cloudinary.com/demo/image/upload/v1/kadi-pos/p3_slot_1.jpg'
    );
    expect(sent[0].imageBase64).toBeUndefined();
    expect(sent[0].category).toBe('عطور ومستحضرات خاصة');
  });

  it('strips base64 from image even when slot_1 already has imageUrl, and sends 1 link in images[] when 1 photo is chosen', async () => {
    saveStoredPublishKey('secret-xyz');

    const onePhotoWithStaleBase64 = makeProduct('p1', 'شاي أخضر', {
      categoryId: 'cat-1',
      imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/kadi-pos/tea_slot1.jpg',
      image_url: 'https://res.cloudinary.com/demo/image/upload/v1/kadi-pos/tea_slot1.jpg',
      image: 'data:image/png;base64,STALE_LONG_BASE64_SHOULD_BE_REMOVED',
      imageBase64: 'data:image/png;base64,ANOTHER_BASE64'
    });

    const uploadSpy = vi.spyOn(cloudinaryUpload, 'uploadProductImageToCloudinary');
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    const result = await publishProductsToCloudflareWorker([onePhotoWithStaleBase64], undefined, {
      categories: SAMPLE_CATEGORIES
    });

    expect(result.ok).toBe(true);
    expect(uploadSpy).not.toHaveBeenCalled();

    const rawBody = String(fetchSpy.mock.calls[0][1]?.body || '');
    expect(rawBody).not.toContain('data:image');

    const sent = JSON.parse(rawBody);
    expect(sent[0].images).toEqual([
      'https://res.cloudinary.com/demo/image/upload/v1/kadi-pos/tea_slot1.jpg'
    ]);
    expect(sent[0].imageUrl).toBe(
      'https://res.cloudinary.com/demo/image/upload/v1/kadi-pos/tea_slot1.jpg'
    );
    expect(sent[0].image).toBe(
      'https://res.cloudinary.com/demo/image/upload/v1/kadi-pos/tea_slot1.jpg'
    );
    expect(sent[0].category).toBe('مواد غذائية عامة');
  });

  it('aborts and does NOT POST to Worker when any selected image upload fails', async () => {
    saveStoredPublishKey('secret-xyz');

    vi.spyOn(cloudinaryUpload, 'uploadProductImageToCloudinary').mockImplementation(
      async (params) => {
        if (params.slotSuffix === 'slot_2') {
          throw new Error('Cloudinary timeout');
        }
        return {
          ok: true,
          image_url: `https://res.cloudinary.com/demo/image/upload/v1/${params.productId}_${params.slotSuffix}.jpg`,
          previewDataUrl: '',
          public_id: `${params.productId}_${params.slotSuffix}`,
          fileName: 'img.jpg',
          folder: 'kadi-pos',
          width: 800,
          height: 800,
          byteLength: 500,
          mode: 'unsigned-preset'
        };
      }
    );

    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    const failingProduct = makeProduct('p-fail', 'عسل حر', {
      image: 'data:image/jpeg;base64,VALID_SLOT1',
      imageProduct: 'data:image/jpeg;base64,BROKEN_SLOT2',
      imageUsage: 'data:image/jpeg;base64,VALID_SLOT3'
    });

    const result = await publishProductsToCloudflareWorker([failingProduct], undefined, {
      categories: SAMPLE_CATEGORIES
    });

    expect(result.ok).toBe(false);
    expect(result.message).toContain('slot_2');
    expect(result.message).toContain('Cloudinary timeout');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('returns "Clé incorrecte" when Worker responds with HTTP 403', async () => {
    saveStoredPublishKey('wrong-key');
    const products = [makeProduct('1', 'Produit 1'), makeProduct('2', 'Produit 2')];

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('Forbidden', { status: 403 }));

    const result = await publishProductsToCloudflareWorker(products, undefined, {
      categories: SAMPLE_CATEGORIES
    });

    expect(result).toEqual({
      ok: false,
      status: 403,
      message: 'Clé incorrecte'
    });
  });
});
