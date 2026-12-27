import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../../types';
import {
  getCanonicalCloudinaryUrl,
  optimizeCloudinaryThumbnailUrl
} from '../productImages';
import {
  applyVaultUpsertInMemory,
  getMemoryCachedProductImage,
  hydrateProductsWithImageVault,
  type ProductImagesVault
} from '../storage';
import {
  applyRemoteProductImagesToProducts,
  mergeLocalAndSupabaseProducts,
  resetSupabaseSyncStateForTests
} from '../supabaseSync';

const SAMPLE_DATA_IMG_1 = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA==';
const SAMPLE_DATA_IMG_2 = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAA==';
const SAMPLE_DATA_IMG_3 = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAWgBaAAD/2wBDAA==';
const SAMPLE_DATA_EXTRA = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEARwBHAAD/2wBDAA==';

function makeProduct(overrides: Partial<Product> & { id: string }): Product {
  return {
    name: `سلعة ${overrides.id}`,
    nameEn: `Product ${overrides.id}`,
    sku: `SKU-${overrides.id}`,
    barcode: `611000${overrides.id}`,
    categoryId: 'cat-1',
    price: 35,
    costPrice: 22,
    stock: 15,
    lowStockThreshold: 5,
    unitType: 'piece',
    updatedAt: 1_760_000_000_000,
    ...overrides
  };
}

describe('local product image persistence & empty server image protection', () => {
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
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('matches resized Cloudinary thumbnail URLs back to cached local images', () => {
    const rawUrl = 'https://res.cloudinary.com/demo/image/upload/v1234567/kadi/prod_1.jpg';
    const w800Url = 'https://res.cloudinary.com/demo/image/upload/c_limit,w_800,h_800,q_75,f_jpg/v1234567/kadi/prod_1.jpg';
    const w320Url = optimizeCloudinaryThumbnailUrl(w800Url, 320);

    expect(getCanonicalCloudinaryUrl(w320Url)).toBe(rawUrl);
    expect(getCanonicalCloudinaryUrl(w800Url)).toBe(rawUrl);

    const vault: ProductImagesVault = {};
    const { nextVault } = applyVaultUpsertInMemory(vault, [
      {
        productId: 'prod-thumb-1',
        image: SAMPLE_DATA_IMG_1,
        sourceUrl: w800Url,
        updatedAt: 1_760_000_100_000
      }
    ]);

    expect(nextVault['prod-thumb-1']?.image).toBe(SAMPLE_DATA_IMG_1);
    expect(getMemoryCachedProductImage('prod-thumb-1', w320Url)).toBe(SAMPLE_DATA_IMG_1);
    expect(getMemoryCachedProductImage(undefined, w320Url)).toBe(SAMPLE_DATA_IMG_1);
  });

  it('never replaces an existing local data:image in vault with a bare HTTPS URL on sync (even with forceReplace)', () => {
    const cloudUrl = 'https://res.cloudinary.com/demo/image/upload/c_limit,w_800,h_800,q_75,f_jpg/v12345/kadi/item.jpg';
    const initialVault: ProductImagesVault = {
      'prod-keep-1': {
        image: SAMPLE_DATA_IMG_1,
        imageProduct: SAMPLE_DATA_IMG_2,
        imageUsage: SAMPLE_DATA_IMG_3,
        additionalImages: [SAMPLE_DATA_EXTRA],
        updatedAt: 1_760_000_100_000
      }
    };

    const { nextVault } = applyVaultUpsertInMemory(initialVault, [
      {
        productId: 'prod-keep-1',
        image: cloudUrl,
        sourceUrl: cloudUrl,
        updatedAt: 1_760_000_200_000,
        forceReplace: true
      }
    ]);

    expect(nextVault['prod-keep-1']?.image).toBe(SAMPLE_DATA_IMG_1);
    expect(nextVault['prod-keep-1']?.sourceUrl).toBe(cloudUrl);
    expect(nextVault['prod-keep-1']?.imageProduct).toBe(SAMPLE_DATA_IMG_2);
    expect(nextVault['prod-keep-1']?.imageUsage).toBe(SAMPLE_DATA_IMG_3);
    expect(nextVault['prod-keep-1']?.additionalImages).toEqual([SAMPLE_DATA_EXTRA]);
  });

  it('hydrates primary + secondary + additional images from vault when a product reloads without image URLs', () => {
    const cloudUrl = 'https://res.cloudinary.com/demo/image/upload/c_limit,w_800,h_800,q_75,f_jpg/v99/kadi/rehydrate.jpg';
    const vault: ProductImagesVault = {
      'prod-rehydrate': {
        image: SAMPLE_DATA_IMG_1,
        sourceUrl: cloudUrl,
        imageProduct: SAMPLE_DATA_IMG_2,
        imageUsage: SAMPLE_DATA_IMG_3,
        additionalImages: [SAMPLE_DATA_EXTRA],
        updatedAt: 1_760_000_200_000
      }
    };

    const strippedFromDisk = makeProduct({
      id: 'prod-rehydrate',
      image: optimizeCloudinaryThumbnailUrl(cloudUrl, 320)
    });

    const hydrated = hydrateProductsWithImageVault([strippedFromDisk], vault);
    expect(hydrated[0].image).toBe(SAMPLE_DATA_IMG_1);
    expect(hydrated[0].image_url).toBe(cloudUrl);
    expect(hydrated[0].imageProduct).toBe(SAMPLE_DATA_IMG_2);
    expect(hydrated[0].imageUsage).toBe(SAMPLE_DATA_IMG_3);
    expect(hydrated[0].additionalImages).toEqual([SAMPLE_DATA_EXTRA]);
  });

  it('preserves all local photos when Supabase returns empty or null images even with a newer server timestamp', () => {
    const localProd = makeProduct({
      id: 'prod-sync-protect',
      name: 'زيت أركان أصلي',
      price: 120,
      image: SAMPLE_DATA_IMG_1,
      imageProduct: SAMPLE_DATA_IMG_2,
      image_2: SAMPLE_DATA_IMG_2,
      imageUsage: SAMPLE_DATA_IMG_3,
      image_3: SAMPLE_DATA_IMG_3,
      additionalImages: [SAMPLE_DATA_EXTRA],
      localImagePath: 'product-images/prod-sync-protect.jpg',
      updatedAt: 1_760_000_100_000
    });

    const newerEmptyRemoteRow = {
      id: 'prod-sync-protect',
      name: 'زيت أركان أصلي',
      price: 125,
      stock: 9,
      image_url: null,
      image: null,
      image_2: null,
      image_3: null,
      is_published: false,
      deleted: false,
      updated_at: new Date(1_760_000_500_000).toISOString()
    };

    const merged = mergeLocalAndSupabaseProducts({
      localProducts: [localProd],
      remoteRows: [newerEmptyRemoteRow]
    });

    expect(merged.mergedProducts).toHaveLength(1);
    const out = merged.mergedProducts[0];
    expect(out.price).toBe(125);
    expect(out.image).toBe(SAMPLE_DATA_IMG_1);
    expect(out.imageProduct).toBe(SAMPLE_DATA_IMG_2);
    expect(out.imageUsage).toBe(SAMPLE_DATA_IMG_3);
    expect(out.additionalImages).toEqual([SAMPLE_DATA_EXTRA]);
    expect(out.localImagePath).toBe('product-images/prod-sync-protect.jpg');
  });

  it('keeps existing additionalImages intact when remote child table returns only partial slot rows', () => {
    const prod = makeProduct({
      id: 'prod-child-img',
      image: SAMPLE_DATA_IMG_1,
      additionalImages: [SAMPLE_DATA_EXTRA]
    });

    const updated = applyRemoteProductImagesToProducts([prod], [
      {
        product_id: 'prod-child-img',
        image_url: 'https://res.cloudinary.com/demo/image/upload/v1/slot2.jpg',
        sort_order: 1,
        slot: 'product'
      }
    ]);

    expect(updated[0].imageProduct).toBe('https://res.cloudinary.com/demo/image/upload/v1/slot2.jpg');
    expect(updated[0].additionalImages).toEqual([SAMPLE_DATA_EXTRA]);
  });
});
