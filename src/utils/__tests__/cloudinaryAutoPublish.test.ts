import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import firebaseConfig from '../../../firebase-applet-config.json';
import {
  createCloudinaryRouter,
  DEFAULT_CLOUDINARY_FOLDER,
  DEFAULT_CLOUDINARY_UPLOAD_PRESET,
  MAX_CLOUDINARY_IMAGE_BYTES,
  signCloudinaryParams
} from '../../../server/cloudinaryRouter';
import {
  extractCloudinaryPublicIdFromUrl,
  getCloudinaryEnvStatus,
  resolveCloudinaryFilename,
  sanitizeCloudinaryPublicId
} from '../cloudinaryUpload';
import {
  computeResizedDimensions800x800,
  MAX_CLOUDINARY_IMAGE_DIM
} from '../imageUtils';
import { NO_IMAGE_FALLBACK_SRC, resolveProductImageSrc } from '../../website/ProductImage';

// In-memory Firestore store for verifying `name + price + barcode + image_url` round-trip
const mockStore = vi.hoisted(() => {
  const storageMap = new Map<string, string>();
  if (typeof globalThis.localStorage === 'undefined') {
    (globalThis as unknown as { localStorage: Storage }).localStorage = {
      get length() {
        return storageMap.size;
      },
      clear: () => storageMap.clear(),
      getItem: (k: string) => storageMap.get(k) ?? null,
      key: (i: number) => Array.from(storageMap.keys())[i] ?? null,
      removeItem: (k: string) => {
        storageMap.delete(k);
      },
      setItem: (k: string, v: string) => {
        storageMap.set(k, String(v));
      }
    };
  }
  return {
    docs: new Map<string, Record<string, unknown>>()
  };
});

const DELETE_FIELD_SENTINEL = vi.hoisted(() => Symbol('deleteField'));
const SERVER_TS_SENTINEL = vi.hoisted(() => ({ __type: 'serverTimestamp' }));

vi.mock('firebase/firestore', () => ({
  collection: (_db: unknown, ...segments: string[]) => ({
    __kind: 'collection',
    path: segments.join('/')
  }),
  doc: (_db: unknown, ...segments: string[]) => ({
    __kind: 'doc',
    id: segments[segments.length - 1],
    path: segments.join('/')
  }),
  query: (colRef: { path: string }) => ({ __kind: 'query', path: colRef.path }),
  limit: () => ({}),
  where: () => ({}),
  orderBy: () => ({}),
  serverTimestamp: () => SERVER_TS_SENTINEL,
  deleteField: () => DELETE_FIELD_SENTINEL,
  getDoc: async (docRef: { path: string }) => {
    const data = mockStore.docs.get(docRef.path);
    return {
      id: docRef.path.split('/').pop() || '',
      exists: () => data !== undefined,
      data: () => (data ? { ...data } : undefined)
    };
  },
  getDocFromServer: async (docRef: { path: string }) => {
    const data = mockStore.docs.get(docRef.path);
    return {
      id: docRef.path.split('/').pop() || '',
      exists: () => data !== undefined,
      data: () => (data ? { ...data } : undefined)
    };
  },
  getDocs: async (q: { path: string }) => {
    const prefix = `${q.path}/`;
    const matched: Array<{ id: string; data: () => Record<string, unknown> }> = [];
    for (const [docPath, val] of mockStore.docs.entries()) {
      if (docPath.startsWith(prefix) && !docPath.slice(prefix.length).includes('/')) {
        matched.push({
          id: docPath.slice(prefix.length),
          data: () => ({ ...val })
        });
      }
    }
    return {
      docs: matched,
      empty: matched.length === 0,
      size: matched.length
    };
  },
  setDoc: async (
    docRef: { path: string },
    data: Record<string, unknown>,
    options?: { merge?: boolean }
  ) => {
    const existing = options?.merge ? mockStore.docs.get(docRef.path) || {} : {};
    const next: Record<string, unknown> = { ...existing };
    for (const [k, v] of Object.entries(data)) {
      if (v === DELETE_FIELD_SENTINEL) {
        delete next[k];
      } else if (v !== undefined) {
        next[k] = v === SERVER_TS_SENTINEL ? { toMillis: () => Date.now() } : v;
      }
    }
    mockStore.docs.set(docRef.path, next);
  },
  updateDoc: async (docRef: { path: string }, data: Record<string, unknown>) => {
    const existing = mockStore.docs.get(docRef.path) || {};
    const next: Record<string, unknown> = { ...existing };
    for (const [k, v] of Object.entries(data)) {
      if (v === DELETE_FIELD_SENTINEL) {
        delete next[k];
      } else if (v !== undefined) {
        next[k] = v === SERVER_TS_SENTINEL ? { toMillis: () => Date.now() } : v;
      }
    }
    mockStore.docs.set(docRef.path, next);
  },
  deleteDoc: async (docRef: { path: string }) => {
    mockStore.docs.delete(docRef.path);
  },
  writeBatch: () => {
    const ops: Array<() => void> = [];
    return {
      set: (docRef: { path: string }, data: Record<string, unknown>, options?: { merge?: boolean }) => {
        ops.push(() => {
          const existing = options?.merge ? mockStore.docs.get(docRef.path) || {} : {};
          const next: Record<string, unknown> = { ...existing };
          for (const [k, v] of Object.entries(data)) {
            if (v === DELETE_FIELD_SENTINEL) {
              delete next[k];
            } else if (v !== undefined) {
              next[k] = v === SERVER_TS_SENTINEL ? { toMillis: () => Date.now() } : v;
            }
          }
          mockStore.docs.set(docRef.path, next);
        });
      },
      delete: (docRef: { path: string }) => {
        ops.push(() => {
          mockStore.docs.delete(docRef.path);
        });
      },
      commit: async () => {
        for (const fn of ops) fn();
      }
    };
  },
  onSnapshot: () => () => {}
}));

vi.mock('../../firebase', () => ({
  auth: { currentUser: { uid: 'uid-cloudinary-tester', email: 'kadilahcen@gmail.com' } },
  db: { __projectId: firebaseConfig.projectId },
  ensureFirebaseSession: vi.fn(async () => ({ uid: 'uid-cloudinary-tester' })),
  ensureFirebaseAuthSession: vi.fn(async () => ({ uid: 'uid-cloudinary-tester' })),
  OperationType: {
    CREATE: 'create',
    UPDATE: 'update',
    DELETE: 'delete',
    LIST: 'list',
    GET: 'get',
    WRITE: 'write'
  },
  handleFirestoreError: (err: unknown) => {
    const wrapped = err instanceof Error ? err : new Error(String(err));
    throw wrapped;
  },
  runWithTimeout: async <T>(promise: Promise<T>): Promise<T> => await promise
}));

import {
  fetchPublicStorefrontCatalog,
  publishSingleProductToCatalog
} from '../../website/catalogService';

// Tiny valid 1x1 PNG data URL
const TINY_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

describe('Cloudinary Auto-Publish & 800x800 Pipeline', () => {
  let server: http.Server;
  let baseUrl = '';
  const cloudinaryCalls: Array<{ url: string; method: string; bodyText: string }> = [];

  beforeAll(async () => {
    const app = express();
    app.use(express.json({ limit: '5mb' }));
    const router = createCloudinaryRouter({
      fetchImpl: (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        let bodyText = '';
        if (typeof init?.body === 'string') {
          bodyText = init.body;
        } else if (init?.body instanceof FormData) {
          const pairs: string[] = [];
          init.body.forEach((v, k) => {
            pairs.push(`${k}=${typeof v === 'string' ? v : `[Blob:${v.type}:${v.size}]`}`);
          });
          bodyText = pairs.join('&');
        }
        cloudinaryCalls.push({
          url,
          method: init?.method || 'GET',
          bodyText
        });

        if (url.endsWith('/image/destroy')) {
          return new Response(JSON.stringify({ result: 'ok' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' }
          });
        }
        if (url.endsWith('/image/upload')) {
          const match = bodyText.match(/public_id=([^&]+)/);
          const folderMatch = bodyText.match(/folder=([^&]+)/);
          const pid = match?.[1] || '8710912074922';
          const fld = folderMatch?.[1] || DEFAULT_CLOUDINARY_FOLDER;
          return new Response(
            JSON.stringify({
              secure_url: `https://res.cloudinary.com/demo-cloud/image/upload/v1734000000/${fld}/${pid}.png`,
              public_id: `${fld}/${pid}`,
              format: 'png',
              bytes: 14200
            }),
            {
              status: 200,
              headers: { 'Content-Type': 'application/json' }
            }
          );
        }
        return new Response('{}', { status: 404 });
      }) as typeof fetch
    });
    app.use('/api', router);

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => {
      if (!server) return resolve();
      server.close(() => resolve());
    });
  });

  beforeEach(() => {
    cloudinaryCalls.length = 0;
    mockStore.docs.clear();
    delete process.env.CLOUDINARY_CLOUD_NAME;
    delete process.env.CLOUDINARY_API_KEY;
    delete process.env.CLOUDINARY_API_SECRET;
    delete process.env.CLOUDINARY_UPLOAD_PRESET;
    delete process.env.CLOUDINARY_FOLDER;
  });

  it('resizes oversized dimensions proportionally to max 800x800 and leaves smaller ones untouched', () => {
    expect(MAX_CLOUDINARY_IMAGE_DIM).toBe(800);
    expect(MAX_CLOUDINARY_IMAGE_BYTES).toBe(2 * 1024 * 1024);

    expect(computeResizedDimensions800x800(2400, 1600)).toEqual({ width: 800, height: 533 });
    expect(computeResizedDimensions800x800(1200, 2400)).toEqual({ width: 400, height: 800 });
    expect(computeResizedDimensions800x800(800, 800)).toEqual({ width: 800, height: 800 });
    expect(computeResizedDimensions800x800(600, 400)).toEqual({ width: 600, height: 400 });
  });

  it('names uploaded files after product barcode (`<barcode>.png`) and extracts Cloudinary public_id cleanly', () => {
    expect(sanitizeCloudinaryPublicId('8710912074922', 'prod-1')).toBe('8710912074922');
    expect(resolveCloudinaryFilename('8710912074922', 'prod-1')).toBe('8710912074922.png');
    expect(resolveCloudinaryFilename('', 'prod_abc!@#')).toBe('prod_abc.png');

    expect(
      extractCloudinaryPublicIdFromUrl(
        'https://res.cloudinary.com/kadi-shop/image/upload/v1734000000/kadi-pos/8710912074922.png'
      )
    ).toBe('kadi-pos/8710912074922');
    expect(
      extractCloudinaryPublicIdFromUrl(
        'https://res.cloudinary.com/kadi-shop/image/upload/w_800,h_800,c_limit/v123/kadi-pos/8710912074922.png'
      )
    ).toBe('kadi-pos/8710912074922');
    expect(extractCloudinaryPublicIdFromUrl('https://example.com/photo.png')).toBe('');
  });

  it('exposes public preset & folder config without exposing server API key or secret', async () => {
    process.env.CLOUDINARY_CLOUD_NAME = 'my-shop-cloud';
    process.env.CLOUDINARY_API_KEY = 'super-key-123';
    process.env.CLOUDINARY_API_SECRET = 'super-secret-xyz';

    const res = await fetch(`${baseUrl}/api/cloudinary/config`);
    expect(res.status).toBe(200);
    const json = (await res.json()) as Record<string, unknown>;
    expect(json).toEqual({
      ok: true,
      configured: true,
      hasCloudName: true,
      cloudName: 'my-shop-cloud',
      uploadPreset: DEFAULT_CLOUDINARY_UPLOAD_PRESET,
      folder: DEFAULT_CLOUDINARY_FOLDER
    });
    expect(JSON.stringify(json)).not.toContain('super-key-123');
    expect(JSON.stringify(json)).not.toContain('super-secret-xyz');
  });

  it('returns 503 MISSING_CLOUDINARY_CREDENTIALS when server credentials are unset and validates 2MB / raster limits', async () => {
    const missingRes = await fetch(`${baseUrl}/api/cloudinary/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageDataUrl: TINY_PNG_DATA_URL,
        barcode: '8710912074922',
        productId: 'p-1'
      })
    });
    expect(missingRes.status).toBe(503);
    const missingJson = (await missingRes.json()) as { code?: string; fileName?: string };
    expect(missingJson.code).toBe('MISSING_CLOUDINARY_CREDENTIALS');
    expect(missingJson.fileName).toBe('8710912074922.png');

    // Reject oversized (>2MB) image
    const over2MbBase64 = Buffer.alloc(MAX_CLOUDINARY_IMAGE_BYTES + 100, 1).toString('base64');
    const tooBigRes = await fetch(`${baseUrl}/api/cloudinary/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageDataUrl: `data:image/png;base64,${over2MbBase64}`,
        barcode: '8710912074922',
        productId: 'p-1'
      })
    });
    expect(tooBigRes.status).toBe(400);

    // Reject SVG payload
    const svgRes = await fetch(`${baseUrl}/api/cloudinary/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageDataUrl: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
        barcode: '8710912074922',
        productId: 'p-1'
      })
    });
    expect(svgRes.status).toBe(400);
  });

  it('deletes the old image first and uploads the replacement under kadi-pos/<barcode>.png with valid SHA-1 signature', async () => {
    process.env.CLOUDINARY_CLOUD_NAME = 'demo-cloud';
    process.env.CLOUDINARY_API_KEY = 'api_key_test';
    process.env.CLOUDINARY_API_SECRET = 'api_secret_test';

    // Verify deterministic SHA-1 signature helper
    const expectedSig = crypto
      .createHash('sha1')
      .update('folder=kadi-pos&public_id=8710912074922&timestamp=1700000000api_secret_test', 'utf8')
      .digest('hex');
    expect(
      signCloudinaryParams(
        { timestamp: 1700000000, folder: 'kadi-pos', public_id: '8710912074922' },
        'api_secret_test'
      )
    ).toBe(expectedSig);

    const res = await fetch(`${baseUrl}/api/cloudinary/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageDataUrl: TINY_PNG_DATA_URL,
        barcode: '8710912074922',
        productId: 'prod-sensodyne',
        previousPublicId: 'kadi-pos/old-temp-id'
      })
    });

    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      ok: boolean;
      image_url: string;
      public_id: string;
      fileName: string;
      folder: string;
    };
    expect(json).toMatchObject({
      ok: true,
      image_url:
        'https://res.cloudinary.com/demo-cloud/image/upload/v1734000000/kadi-pos/8710912074922.png',
      public_id: 'kadi-pos/8710912074922',
      fileName: '8710912074922.png',
      folder: 'kadi-pos'
    });

    // Ensure destroy happened BEFORE upload: 1) previousPublicId, 2) target barcode public_id, 3) upload
    expect(cloudinaryCalls.map((c) => new URL(c.url).pathname.split('/').slice(-2).join('/'))).toEqual([
      'image/destroy',
      'image/destroy',
      'image/upload'
    ]);
    expect(cloudinaryCalls[0].bodyText).toContain('public_id=kadi-pos%2Fold-temp-id');
    expect(cloudinaryCalls[1].bodyText).toContain('public_id=kadi-pos%2F8710912074922');
    expect(cloudinaryCalls[2].bodyText).toContain('public_id=8710912074922');
    expect(cloudinaryCalls[2].bodyText).toContain('folder=kadi-pos');
    expect(cloudinaryCalls[2].bodyText).toContain('format=png');
  });

  it('publishes name + price + barcode + image_url to Firestore and reads it back on the website, falling back to /no-image.png when empty', async () => {
    const cloudinaryUrl =
      'https://res.cloudinary.com/demo-cloud/image/upload/v1734000000/kadi-pos/8710912074922.png';
    const mockUser = {
      uid: 'uid-cloudinary-tester',
      email: 'kadilahcen@gmail.com'
    } as unknown as import('firebase/auth').User;

    const publishRes = await publishSingleProductToCatalog({
      user: mockUser,
      catalogHeader: {
        storeName: 'Kadi Market',
        currency: 'MAD'
      },
      product: {
        id: 'prod-cloudinary-1',
        name: 'فرشاة أسنان Sensodyne',
        price: 28,
        barcode: '8710912074922',
        categoryId: 'hygiene',
        image_url: cloudinaryUrl,
        image: cloudinaryUrl,
        stock: 15,
        unitType: 'piece',
        published: true
      }
    });

    expect(publishRes.verified).toBe(true);
    const savedDoc = mockStore.docs.get('products/prod-cloudinary-1');
    expect(savedDoc).toBeDefined();
    expect(savedDoc?.name).toBe('فرشاة أسنان Sensodyne');
    expect(savedDoc?.price).toBe(28);
    expect(savedDoc?.barcode).toBe('8710912074922');
    expect(savedDoc?.image_url).toBe(cloudinaryUrl);
    expect(savedDoc?.published).toBe(true);

    // Also publish a product WITHOUT an image to verify `/no-image.png` fallback
    await publishSingleProductToCatalog({
      user: mockUser,
      catalogHeader: { storeName: 'Kadi Market', currency: 'MAD' },
      product: {
        id: 'prod-no-photo',
        name: 'منتوج بدون صورة',
        price: 10,
        barcode: '6111000000012',
        categoryId: 'general',
        stock: 5,
        unitType: 'piece',
        published: true
      }
    });

    const catalog = await fetchPublicStorefrontCatalog();
    expect(catalog).not.toBeNull();
    const withPhoto = catalog?.products.find((p) => p.id === 'prod-cloudinary-1');
    const withoutPhoto = catalog?.products.find((p) => p.id === 'prod-no-photo');

    expect(withPhoto?.image_url).toBe(cloudinaryUrl);
    expect(withPhoto?.barcode).toBe('8710912074922');
    expect(resolveProductImageSrc(withPhoto?.image_url)).toBe(cloudinaryUrl);

    expect(withoutPhoto?.image_url || '').toBe('');
    expect(resolveProductImageSrc(withoutPhoto?.image_url)).toBe(NO_IMAGE_FALLBACK_SRC);
    expect(NO_IMAGE_FALLBACK_SRC).toBe('/no-image.png');

    // Confirm public/no-image.png exists on disk and has PNG magic header
    const noImagePath = path.resolve(process.cwd(), 'public', 'no-image.png');
    expect(fs.existsSync(noImagePath)).toBe(true);
    const header = fs.readFileSync(noImagePath).subarray(0, 4);
    expect(Array.from(header)).toEqual([0x89, 0x50, 0x4e, 0x47]);
  });

  it('validates unsigned preset settings (jrrehjj6 / kadi-pos-upload / kadi-pos) and reports clear missing-env errors', async () => {
    // 1. Missing env yields explicit UI error messages
    vi.stubEnv('VITE_CLOUDINARY_CLOUD_NAME', '');
    try {
      const missingStatus = getCloudinaryEnvStatus({
        serverConfig: {
          configured: false,
          hasCloudName: false,
          cloudName: '',
          uploadPreset: 'kadi-pos-upload',
          folder: 'kadi-pos'
        }
      });
      expect(missingStatus.isReady).toBe(false);
      expect(missingStatus.missingVars).toContain('VITE_CLOUDINARY_CLOUD_NAME');
      expect(missingStatus.missingVars).toContain('CLOUDINARY_CLOUD_NAME');
      expect(missingStatus.errorMessageAr).toContain('VITE_CLOUDINARY_CLOUD_NAME');
      expect(missingStatus.errorMessageEn).toContain('VITE_CLOUDINARY_CLOUD_NAME');
    } finally {
      vi.unstubAllEnvs();
    }

    // 2. Configured unsigned preset env (no API key/secret needed) reports ready in unsigned-preset mode
    process.env.CLOUDINARY_CLOUD_NAME = 'jrrehjj6';
    process.env.CLOUDINARY_UPLOAD_PRESET = 'kadi-pos-upload';
    process.env.CLOUDINARY_FOLDER = 'kadi-pos';

    const cfgRes = await fetch(`${baseUrl}/api/cloudinary/config`);
    expect(cfgRes.status).toBe(200);
    const cfgJson = (await cfgRes.json()) as {
      ok: boolean;
      configured: boolean;
      hasCloudName: boolean;
      cloudName: string;
      uploadPreset: string;
      folder: string;
    };
    expect(cfgJson).toEqual({
      ok: true,
      configured: false,
      hasCloudName: true,
      cloudName: 'jrrehjj6',
      uploadPreset: 'kadi-pos-upload',
      folder: 'kadi-pos'
    });

    const readyStatus = getCloudinaryEnvStatus({ serverConfig: cfgJson });
    expect(readyStatus.isReady).toBe(true);
    expect(readyStatus.mode).toBe('unsigned-preset');
    expect(readyStatus.cloudName).toBe('jrrehjj6');
    expect(readyStatus.uploadPreset).toBe('kadi-pos-upload');
    expect(readyStatus.folder).toBe('kadi-pos');
    expect(readyStatus.missingVars).toEqual([]);
  });
});
