import type { Product } from '../types';

export const CLOUDFLARE_PUBLISH_WORKER_URL = 'https://souk-publish.kadilahcen.workers.dev/';
export const CLOUDFLARE_PUBLISH_KEY_STORAGE = 'cle_publication';

export function getStoredPublishKey(): string {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(CLOUDFLARE_PUBLISH_KEY_STORAGE) || '';
    }
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(CLOUDFLARE_PUBLISH_KEY_STORAGE) || '';
    }
  } catch {
    // ignore storage access errors
  }
  return '';
}

export function saveStoredPublishKey(key: string): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(CLOUDFLARE_PUBLISH_KEY_STORAGE, key);
      return;
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CLOUDFLARE_PUBLISH_KEY_STORAGE, key);
    }
  } catch {
    // ignore storage access errors
  }
}

export interface CloudflarePublishResult {
  ok: boolean;
  status: number;
  message: string;
}

export async function publishProductsToCloudflareWorker(
  products: Product[],
  secretKeyOverride?: string
): Promise<CloudflarePublishResult> {
  const secretKey =
    secretKeyOverride !== undefined ? secretKeyOverride : getStoredPublishKey();

  try {
    const response = await fetch(CLOUDFLARE_PUBLISH_WORKER_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-cle': secretKey
      },
      body: JSON.stringify(products)
    });

    if (response.status === 403) {
      return {
        ok: false,
        status: 403,
        message: 'Clé incorrecte'
      };
    }

    if (response.ok) {
      return {
        ok: true,
        status: response.status,
        message: 'Publication réussie'
      };
    }

    return {
      ok: false,
      status: response.status,
      message: `Erreur (${response.status})`
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      message: err instanceof Error ? err.message : 'Erreur réseau'
    };
  }
}
