import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../../types';
import {
  CLOUDFLARE_PUBLISH_KEY_STORAGE,
  CLOUDFLARE_PUBLISH_WORKER_URL,
  getStoredPublishKey,
  publishProductsToCloudflareWorker,
  saveStoredPublishKey
} from '../cloudflarePublish';

function makeProduct(id: string, name: string): Product {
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
    unitType: 'piece'
  };
}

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

  it('posts full products JSON array with Content-Type and x-cle headers and returns "Publication réussie" when OK', async () => {
    saveStoredPublishKey('secret-xyz');
    const products = [makeProduct('1', 'Produit 1'), makeProduct('2', 'Produit 2')];

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    const result = await publishProductsToCloudflareWorker(products);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy).toHaveBeenCalledWith(CLOUDFLARE_PUBLISH_WORKER_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-cle': 'secret-xyz'
      },
      body: JSON.stringify(products)
    });
    expect(result).toEqual({
      ok: true,
      status: 200,
      message: 'Publication réussie'
    });
  });

  it('returns "Clé incorrecte" when Worker responds with HTTP 403', async () => {
    saveStoredPublishKey('wrong-key');
    const products = [makeProduct('1', 'Produit 1')];

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('Forbidden', { status: 403 }));

    const result = await publishProductsToCloudflareWorker(products);

    expect(result).toEqual({
      ok: false,
      status: 403,
      message: 'Clé incorrecte'
    });
  });
});
