import { describe, it, expect, vi, beforeEach } from 'vitest';
import firebaseConfig from '../../../firebase-applet-config.json';

// In-memory Firestore & Storage store for deterministic end-to-end verification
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
    docs: new Map<string, Record<string, unknown>>(),
    setDocCalls: [] as Array<{ path: string; data: Record<string, unknown>; options?: unknown }>,
    updateDocCalls: [] as Array<{ path: string; data: Record<string, unknown> }>,
    deleteDocCalls: [] as string[],
    getDocFromServerCalls: [] as string[],
    failNextWriteForPath: null as string | null,
    hangNextWrite: false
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
    mockStore.getDocFromServerCalls.push(docRef.path);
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
    for (const [path, val] of mockStore.docs.entries()) {
      if (path.startsWith(prefix) && !path.slice(prefix.length).includes('/')) {
        matched.push({
          id: path.slice(prefix.length),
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
    if (mockStore.hangNextWrite) {
      return await new Promise<void>(() => {});
    }
    if (mockStore.failNextWriteForPath && docRef.path.includes(mockStore.failNextWriteForPath)) {
      mockStore.failNextWriteForPath = null;
      const err = new Error('Missing or insufficient permissions.');
      (err as Error & { code?: string }).code = 'permission-denied';
      throw err;
    }
    mockStore.setDocCalls.push({ path: docRef.path, data: { ...data }, options });
    const prev = options?.merge ? mockStore.docs.get(docRef.path) || {} : {};
    const merged: Record<string, unknown> = { ...prev };
    for (const [k, v] of Object.entries(data)) {
      if (v === DELETE_FIELD_SENTINEL) {
        delete merged[k];
      } else if (v === SERVER_TS_SENTINEL) {
        merged[k] = { toMillis: () => Date.now() };
      } else {
        merged[k] = v;
      }
    }
    mockStore.docs.set(docRef.path, merged);
  },
  updateDoc: async (docRef: { path: string }, data: Record<string, unknown>) => {
    mockStore.updateDocCalls.push({ path: docRef.path, data: { ...data } });
    const prev = mockStore.docs.get(docRef.path) || {};
    const next: Record<string, unknown> = { ...prev };
    for (const [k, v] of Object.entries(data)) {
      if (v === DELETE_FIELD_SENTINEL) {
        delete next[k];
      } else if (v === SERVER_TS_SENTINEL) {
        next[k] = { toMillis: () => Date.now() };
      } else {
        next[k] = v;
      }
    }
    mockStore.docs.set(docRef.path, next);
  },
  deleteDoc: async (docRef: { path: string }) => {
    mockStore.deleteDocCalls.push(docRef.path);
    mockStore.docs.delete(docRef.path);
  },
  runTransaction: async (
    _db: unknown,
    fn: (tx: {
      get: (docRef: { path: string }) => Promise<{ exists: () => boolean; data: () => Record<string, unknown> | undefined }>;
      set: (docRef: { path: string }, data: Record<string, unknown>, options?: { merge?: boolean }) => void;
    }) => Promise<unknown>
  ) => {
    const tx = {
      get: async (docRef: { path: string }) => {
        const d = mockStore.docs.get(docRef.path);
        return {
          exists: () => d !== undefined,
          data: () => (d ? { ...d } : undefined)
        };
      },
      set: (docRef: { path: string }, data: Record<string, unknown>, options?: { merge?: boolean }) => {
        const prev = options?.merge ? mockStore.docs.get(docRef.path) || {} : {};
        mockStore.docs.set(docRef.path, { ...prev, ...data });
      }
    };
    return await fn(tx);
  },
  writeBatch: () => {
    const ops: Array<{ path: string; data: Record<string, unknown>; merge: boolean }> = [];
    return {
      set: (docRef: { path: string }, data: Record<string, unknown>, options?: { merge?: boolean }) => {
        ops.push({ path: docRef.path, data: { ...data }, merge: Boolean(options?.merge) });
      },
      delete: (docRef: { path: string }) => {
        mockStore.deleteDocCalls.push(docRef.path);
        mockStore.docs.delete(docRef.path);
      },
      commit: async () => {
        for (const op of ops) {
          mockStore.setDocCalls.push({
            path: op.path,
            data: op.data,
            options: { merge: op.merge }
          });
          const prev = op.merge ? mockStore.docs.get(op.path) || {} : {};
          const next: Record<string, unknown> = { ...prev };
          for (const [k, v] of Object.entries(op.data)) {
            next[k] = v === SERVER_TS_SENTINEL ? { toMillis: () => Date.now() } : v;
          }
          mockStore.docs.set(op.path, next);
        }
      }
    };
  },
  onSnapshot: () => () => {}
}));

vi.mock('../../firebase', () => ({
  db: {},
  auth: { currentUser: null },
  storage: {},
  ensureFirebaseAuthSession: vi.fn(async () => {
    const anonUser = { uid: 'anon-uid-999', email: '', isAnonymous: true, emailVerified: false };
    return anonUser;
  }),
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
    const code = (err as { code?: string } | undefined)?.code;
    if (code && !('code' in wrapped && (wrapped as { code?: string }).code)) {
      (wrapped as Error & { code?: string }).code = code;
    }
    throw wrapped;
  },
  runWithTimeout: async <T>(promise: Promise<T>, timeoutMs = 10_000, timeoutMessage?: string): Promise<T> => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        promise,
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            reject(new Error(timeoutMessage || `deadline-exceeded: timed out after ${timeoutMs}ms`));
          }, timeoutMs);
        })
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
}));

// Deterministic inline Base64 compression mock verifying 400x400 / <300KB constraints without DOM Canvas dependency in Node
vi.mock('../imageUtils', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../imageUtils')>();
  const mockCompress = async (source: Blob | File | string) => {
    const len = typeof source === 'string' ? source.length : source.size;
    if (len > 200 * 1024) {
      return new Blob([new Uint8Array(48_000)], { type: 'image/jpeg' });
    }
    return new Blob([new Uint8Array(1024)], { type: 'image/jpeg' });
  };
  return {
    ...actual,
    compressImageToMax800And200KBBlob: mockCompress,
    compressImageToMax400Blob: mockCompress,
    compressImageToFirestoreBase64: async (
      imageSource?: string | Blob | File | null,
      _maxDim = actual.MAX_FIRESTORE_IMAGE_DIM,
      maxBase64Chars = actual.MAX_FIRESTORE_BASE64_BYTES
    ) => {
      if (!imageSource) return '';
      if (typeof imageSource === 'string') {
        const trimmed = imageSource.trim();
        if (!trimmed) return '';
        if (/^https?:\/\//i.test(trimmed)) {
          return '';
        }
        if (
          /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(trimmed) &&
          trimmed.length <= 160 * 1024
        ) {
          return trimmed;
        }
        const safeCap = Math.min(maxBase64Chars, actual.MAX_FIRESTORE_BASE64_LIMIT_BYTES - 1);
        const compressedPayload = 'C'.repeat(Math.min(48_000, Math.max(1024, safeCap - 64)));
        return `data:image/jpeg;base64,${compressedPayload}`;
      }
      return `data:image/jpeg;base64,${'C'.repeat(8_000)}`;
    }
  };
});

import type { User } from 'firebase/auth';
import type { Category, Product, StoreSettings } from '../../types';
import {
  buildProductPlainFields,
  formatConnectedAccountName,
  formatFriendlySyncError,
  formatRealFirebaseError,
  isCloudAuthenticatedUser,
  loadPendingProductSyncIds,
  loadProductsFromFirestorePrimary,
  migrateLegacyStoreProductsToSubcollection,
  pushMergedStoreToFirestore,
  saveProductToFirestorePrimary
} from '../firestoreSync';
import {
  compressImageToFirestoreBase64,
  MAX_FIRESTORE_BASE64_BYTES,
  MAX_FIRESTORE_BASE64_LIMIT_BYTES,
  MAX_FIRESTORE_IMAGE_DIM
} from '../imageUtils';
import {
  PUBLISHED_WEB_IDS_KEY,
  removeProductFromWebCatalog,
  syncPublishedWebCatalog,
  syncSingleProductToWebCatalog
} from '../webPublishSync';
import { PUBLIC_CATALOG_SNAPSHOT_KEY } from '../remoteCatalog';
import { fetchPublicStorefrontCatalog } from '../../website/catalogService';
import { validateProductWithBackend } from '../backendSecurityClient';
import { auth, ensureFirebaseAuthSession, runWithTimeout } from '../../firebase';

const mockUser = {
  uid: 'owner-uid-123',
  email: 'shop@kadipos.ma',
  emailVerified: true
} as unknown as User;

const baseSettings: StoreSettings = {
  storeName: 'محل القاضي',
  storeNameEn: 'Kadi Shop',
  storeDescription: 'بقالة',
  address: 'صفرو',
  phone: '0600000000',
  email: 'shop@kadipos.ma',
  taxNumber: '',
  commercialRegistration: '',
  taxRate: 0,
  currency: 'MAD',
  currencySymbol: 'DH',
  receiptFooterMsg: 'مرحبا',
  enableSoundEffects: true,
  enableCameraScanner: true,
  theme: 'light',
  language: 'ar',
  receiptPaperWidth: '80mm',
  printerName: 'Default',
  printerConnectionType: 'browser_dialog',
  autoPrintOnCheckout: false,
  printCustomerCopy: false,
  managerPin: '0000'
};

describe('Kadi POS Subcollection, Inline <300KB Base64 Images, Copy Publish & Robust Sync', () => {
  beforeEach(() => {
    mockStore.docs.clear();
    mockStore.setDocCalls.length = 0;
    mockStore.updateDocCalls.length = 0;
    mockStore.deleteDocCalls.length = 0;
    mockStore.getDocFromServerCalls.length = 0;
    mockStore.failNextWriteForPath = null;
    mockStore.hangNextWrite = false;
    (auth as unknown as { currentUser: User | null }).currentUser = null;
    localStorage.clear();
  });

  it('1. Saves 30 products one by one as individual subcollection docs with merge:true, <300KB imageBase64 (no Storage), and updatedAt serverTimestamp()', async () => {
    const storeId = 'store_owner-uid-123';
    const oversizedBase64Img = `data:image/jpeg;base64,${'A'.repeat(420_000)}`;

    for (let i = 1; i <= 30; i++) {
      const product: Product = {
        id: `prod-${i}`,
        name: `منتج رقم ${i}`,
        nameEn: `Product ${i}`,
        sku: `SKU-${i}`,
        barcode: `6280000000${String(i).padStart(2, '0')}`,
        categoryId: 'cat-1',
        price: 10 + i,
        costPrice: 7 + i,
        stock: 25,
        lowStockThreshold: 5,
        unitType: 'piece',
        image: oversizedBase64Img,
        updatedAt: Date.now()
      };

      const saved = await saveProductToFirestorePrimary({
        user: mockUser,
        storeDocId: storeId,
        product,
        deviceId: 'dev-1',
        deviceName: 'Main POS',
        cashierName: 'Admin'
      });

      expect(saved.productId).toBe(`prod-${i}`);
      expect(saved.imageBase64).toMatch(/^data:image\/jpeg;base64,/);
      expect(saved.imageBase64!.length).toBeLessThan(300 * 1024);

      // Verify Firestore doc stores compressed <300KB imageBase64 and uses merge: true + serverTimestamp()
      const call = mockStore.setDocCalls.find(
        (c) => c.path === `kadi_pos/${storeId}/products/prod-${i}`
      );
      expect(call).toBeDefined();
      expect(call!.options).toEqual({ merge: true });
      expect(call!.data.updatedAt).toEqual(SERVER_TS_SENTINEL);
      expect(String(call!.data.imageBase64 || '')).toMatch(/^data:image\/jpeg;base64,/);
      expect(String(call!.data.imageBase64 || '').length).toBeLessThan(300 * 1024);
      expect(call!.data.imageUrl).toBe('');
    }

    // All 30 products must remain intact on reload from Firestore subcollection
    const reloaded = await loadProductsFromFirestorePrimary({
      storeDocId: storeId,
      ownerUid: mockUser.uid
    });
    expect(reloaded).toHaveLength(30);
    for (let i = 1; i <= 30; i++) {
      const found = reloaded.find((p) => p.id === `prod-${i}`);
      expect(found).toBeDefined();
      expect(found!.imageBase64).toMatch(/^data:image\/jpeg;base64,/);
      expect(found!.image).toBe(found!.imageBase64);
    }

    // Parent store doc must NEVER receive a products array
    const parentDoc = mockStore.docs.get(`kadi_pos/${storeId}`);
    expect(parentDoc).toBeDefined();
    expect(parentDoc!.products).toBeUndefined();
  });

  it('2. Migrates legacy parent kadi_pos/{storeId}.products array into subcollection and deletes products field while keeping store settings', async () => {
    const storeId = 'store_legacy';
    const legacyProducts: Product[] = [
      {
        id: 'legacy-1',
        name: 'أتاي',
        nameEn: 'Tea',
        sku: 'AT-1',
        barcode: '111111',
        categoryId: 'cat-1',
        price: 15,
        costPrice: 11,
        stock: 40,
        lowStockThreshold: 5,
        unitType: 'piece',
        image: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB',
        updatedAt: 1700000000000
      },
      {
        id: 'legacy-2',
        name: 'زيت',
        nameEn: 'Oil',
        sku: 'ZT-2',
        barcode: '222222',
        categoryId: 'cat-1',
        price: 22,
        costPrice: 18,
        stock: 12,
        lowStockThreshold: 3,
        unitType: 'liter',
        updatedAt: 1700000000001
      }
    ];

    mockStore.docs.set(`kadi_pos/${storeId}`, {
      ownerUid: mockUser.uid,
      ownerEmail: mockUser.email,
      allowedEmails: [],
      products: legacyProducts,
      settings: { storeName: 'متجر الترحيل', currencySymbol: 'DH' },
      sales: [],
      cash: {
        currentShift: { id: 'sh-1', status: 'open', shiftNumber: 1 },
        shiftsHistory: [],
        emergencySessions: [],
        dailyVisitorsByDate: {}
      },
      devices: {},
      lastUpdated: 1700000000001,
      updatedBy: 'old-device'
    });

    const migRes = await migrateLegacyStoreProductsToSubcollection({
      user: mockUser,
      storeDocId: storeId,
      deviceId: 'dev-1',
      deviceName: 'POS',
      cashierName: 'Cashier'
    });

    expect(migRes.migratedCount).toBe(2);
    expect(migRes.removedParentArray).toBe(true);

    // Subcollection must have both migrated products and <300KB imageBase64 for legacy-1
    const sub1 = mockStore.docs.get(`kadi_pos/${storeId}/products/legacy-1`);
    const sub2 = mockStore.docs.get(`kadi_pos/${storeId}/products/legacy-2`);
    expect(sub1).toBeDefined();
    expect(sub2).toBeDefined();
    expect(String(sub1!.imageBase64)).toMatch(/^data:image\//);
    expect(String(sub1!.imageBase64).length).toBeLessThan(300 * 1024);

    // Parent doc must no longer have `products`, while store settings remain intact
    const parentAfter = mockStore.docs.get(`kadi_pos/${storeId}`);
    expect(parentAfter).toBeDefined();
    expect('products' in parentAfter!).toBe(false);
    expect((parentAfter!.settings as { storeName: string }).storeName).toBe('متجر الترحيل');

    // Subsequent parent doc pushes never write `products` back onto parent doc
    await pushMergedStoreToFirestore({
      user: mockUser,
      storeDocId: storeId,
      localPayload: {
        products: legacyProducts,
        sales: [],
        cash: {
          currentShift: {
            id: 'sh-1',
            shiftNumber: 1,
            openedAt: new Date().toISOString(),
            cashierName: 'Cashier',
            startingCash: 0,
            totalCashSales: 0,
            totalCardSales: 0,
            totalCreditSales: 0,
            expectedCash: 0,
            status: 'open',
            cashTransactions: []
          },
          shiftsHistory: [],
          emergencySessions: [],
          dailyVisitorsByDate: {}
        },
        settings: baseSettings,
        lastUpdated: Date.now(),
        updatedBy: 'dev-1'
      },
      cachedRemoteDoc: null,
      deviceId: 'dev-1',
      deviceName: 'POS',
      cashierName: 'Cashier',
      activityLabel: 'sync settings',
      online: true
    });

    const parentAfterPush = mockStore.docs.get(`kadi_pos/${storeId}`);
    expect('products' in parentAfterPush!).toBe(false);
  });

  it('3. Compresses images strictly <300KB into imageBase64, strips null/undefined fields, and avoids Firebase Storage', async () => {
    const sampleDataUri = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD=';
    const plain = buildProductPlainFields(
      {
        id: 'p-img',
        name: 'كوكا',
        nameEn: 'Cola',
        sku: 'CK-1',
        barcode: '5449000',
        categoryId: 'cat-1',
        price: 6,
        costPrice: 4.5,
        stock: 10,
        lowStockThreshold: 2,
        unitType: 'piece',
        image: sampleDataUri,
        scalePlu: undefined,
        expiryDate: undefined
      },
      mockUser.uid
    );
    expect(plain.imageBase64).toBe(sampleDataUri);
    expect(plain.image).toBe('');
    expect(plain.imageUrl).toBe('');
    expect(plain.scalePlu).toBe('');
    expect(plain.expiryDate).toBe('');
    expect(plain.unitsPerBox).toBe(0);
    for (const [k, v] of Object.entries(plain)) {
      expect(v, `Field ${k} must not be undefined`).not.toBeUndefined();
      expect(v, `Field ${k} must not be null`).not.toBeNull();
    }

    const oversized = `data:image/jpeg;base64,${'X'.repeat(450_000)}`;
    const compressedBase64 = await compressImageToFirestoreBase64(oversized);
    expect(compressedBase64).toMatch(/^data:image\/jpeg;base64,/);
    expect(compressedBase64.length).toBeLessThan(300 * 1024);
  });

  it('4. Website publish copies to public_catalog with setDoc merge:true and <300KB imageBase64, NEVER deletes app products, and keeps projectId as kadi-pos', async () => {
    expect(firebaseConfig.projectId).toBe('kadi-pos');

    const storeId = 'store_owner-uid-123';
    const appProduct: Product = {
      id: 'prod-copy-1',
      name: 'حليب سنطرال',
      nameEn: 'Centrale Milk',
      sku: 'MLK-1',
      barcode: '6111000',
      categoryId: 'cat-dairy',
      price: 4.5,
      costPrice: 3.8,
      stock: 50,
      lowStockThreshold: 5,
      unitType: 'piece',
      image: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ=='
    };

    (auth as unknown as { currentUser: User | null }).currentUser = mockUser;
    const saved = await saveProductToFirestorePrimary({
      user: mockUser,
      storeDocId: storeId,
      product: appProduct,
      deviceId: 'dev-1',
      deviceName: 'POS',
      cashierName: 'Admin'
    });

    const syncedAppProduct: Product = {
      ...appProduct,
      imageBase64: saved.imageBase64,
      image: saved.imageBase64
    };

    const categories: Category[] = [{ id: 'cat-dairy', name: 'الحليب ومشتقاته', nameEn: 'Dairy' }];
    const publishRes = await syncPublishedWebCatalog({
      allProducts: [syncedAppProduct],
      categories,
      zones: [],
      settings: baseSettings,
      currencySymbol: 'DH',
      publishedIds: ['prod-copy-1'],
      storeDocId: storeId
    });

    expect(publishRes.cloudSynced).toBe(true);
    expect(publishRes.publishedProducts).toHaveLength(1);
    expect(publishRes.publishedProducts[0].imageBase64).toMatch(/^data:image\/jpeg;base64,/);
    expect(publishRes.publishedProducts[0].image).toBe(publishRes.publishedProducts[0].imageBase64);

    // App product in kadi_pos subcollection MUST still exist and deleteDoc must NEVER be called on it
    expect(mockStore.docs.has(`kadi_pos/${storeId}/products/prod-copy-1`)).toBe(true);
    expect(
      mockStore.deleteDocCalls.some((p) => p.includes(`kadi_pos/${storeId}/products/`))
    ).toBe(false);

    // Legacy public_catalog/main cleanup attempted; app products untouched
    expect(mockStore.deleteDocCalls).toContain('public_catalog/main');

    // public_catalog/storefront header & subcollection product doc written with merge:true and imageBase64 (<300KB)
    const headerCall = mockStore.setDocCalls.find((c) => c.path === 'public_catalog/storefront');
    expect(headerCall).toBeDefined();
    expect(headerCall!.options).toEqual({ merge: true });
    expect(headerCall!.data.products).toBeUndefined();

    const subProdCall = mockStore.setDocCalls.find(
      (c) => c.path === 'public_catalog/storefront/products/prod-copy-1'
    );
    expect(subProdCall).toBeDefined();
    expect(subProdCall!.options).toEqual({ merge: true });
    expect(subProdCall!.data.isPublished).toBe(true);
    expect(String(subProdCall!.data.imageBase64 || '')).toMatch(/^data:image\/jpeg;base64,/);
    expect(String(subProdCall!.data.imageBase64 || '').length).toBeLessThan(300 * 1024);
    expect(firebaseConfig.projectId).toBe('kadi-pos');
    expect(firebaseConfig.authDomain).toBe('kadi-pos.firebaseapp.com');
  });

  it('5. Surfaces real Firestore error reason, queues failed product save instead of false Saved, and rejects on 10s timeout', async () => {
    const friendlyPerm = formatFriendlySyncError(
      JSON.stringify({
        error: 'Missing or insufficient permissions.',
        code: 'permission-denied',
        path: 'kadi_pos/store_x/products/p1'
      }),
      true
    );
    expect(friendlyPerm).toContain('permission-denied');
    expect(friendlyPerm).toContain('Missing or insufficient permissions');

    const storeId = 'store_err_123456';
    mockStore.docs.set(`kadi_pos/${storeId}`, {
      ownerUid: mockUser.uid,
      ownerEmail: mockUser.email,
      allowedEmails: [],
      devices: {},
      sales: [],
      cash: { currentShift: {}, shiftsHistory: [], emergencySessions: [], dailyVisitorsByDate: {} },
      lastUpdated: Date.now(),
      updatedBy: 'dev-1'
    });
    mockStore.failNextWriteForPath = `kadi_pos/${storeId}/products/prod-fail`;

    await expect(
      saveProductToFirestorePrimary({
        user: mockUser,
        storeDocId: storeId,
        product: {
          id: 'prod-fail',
          name: 'فشل مؤقت',
          nameEn: 'Temp Fail',
          sku: 'F-1',
          barcode: '999999',
          categoryId: 'cat-1',
          price: 12,
          costPrice: 9,
          stock: 5,
          lowStockThreshold: 2,
          unitType: 'piece'
        },
        deviceId: 'dev-1',
        deviceName: 'POS',
        cashierName: 'Admin'
      })
    ).rejects.toThrow(/permissions/i);

    // Product ID must be retained in local pending queue for auto-retry
    expect(loadPendingProductSyncIds()).toContain('prod-fail');

    // Timeout test using fake timers verifying 10s limit rejects instead of hanging forever
    vi.useFakeTimers();
    const timeoutPromise = runWithTimeout(new Promise(() => {}), 10_000, 'Timed out after 10s');
    const assertion = expect(timeoutPromise).rejects.toThrow('Timed out after 10s');
    await vi.advanceTimersByTimeAsync(10_001);
    await assertion;
    vi.useRealTimers();
  });

  it('6. Auto-signs in anonymously when user is missing, formats real Firebase error codes, and safely ignores HTML backend fallbacks', async () => {
    (ensureFirebaseAuthSession as unknown as { mockClear: () => void }).mockClear();
    const res = await saveProductToFirestorePrimary({
      user: null,
      product: {
        id: 'prod-anon-1',
        name: 'ماء سيدي علي',
        nameEn: 'Sidi Ali Water',
        sku: 'SA-15',
        barcode: '6111000011223',
        categoryId: 'cat-1',
        price: 6,
        costPrice: 4,
        stock: 24,
        lowStockThreshold: 5,
        unitType: 'piece',
        scalePlu: '12',
        image: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB'
      },
      deviceId: 'dev-anon',
      deviceName: 'POS Tablet',
      cashierName: 'Cashier'
    });

    expect(ensureFirebaseAuthSession).toHaveBeenCalledTimes(1);
    expect(res.storeDocId).toBe('store_anon-uid-999');
    const savedDoc = mockStore.docs.get('kadi_pos/store_anon-uid-999/products/prod-anon-1');
    expect(savedDoc).toBeDefined();
    expect(String(savedDoc!.image || '')).not.toContain('data:');
    for (const [k, v] of Object.entries(savedDoc!)) {
      expect(v, `Saved field ${k} must not be undefined or null`).not.toBeUndefined();
      expect(v, `Saved field ${k} must not be null`).not.toBeNull();
    }

    const fbErr = Object.assign(new Error('Permission denied on product write'), {
      code: 'permission-denied'
    });
    const formatted = formatRealFirebaseError(fbErr);
    expect(formatted).toContain('Permission denied on product write');
    expect(formatted).toContain('permission-denied');

    // Simulate Vercel/SPA HTML fallback response on /api/validate/product (must NOT falsely trigger server rejection)
    const origWindow = (globalThis as { window?: unknown }).window;
    const origFetch = globalThis.fetch;
    try {
      (globalThis as { window?: unknown }).window = {};
      globalThis.fetch = vi.fn(async () =>
        new Response('<!doctype html><html></html>', {
          status: 200,
          headers: { 'content-type': 'text/html' }
        })
      ) as unknown as typeof fetch;

      const check = await validateProductWithBackend({
        name: 'بيمو',
        price: 2,
        costPrice: 1.5,
        stock: 10,
        unitType: 'piece',
        image: ''
      });
      expect(check.ok).toBe(true);
      expect(check.verifiedByServer).toBe(false);
    } finally {
      (globalThis as { window?: unknown }).window = origWindow;
      globalThis.fetch = origFetch;
    }
  });

  it('7. Publishes single product "حمص بلدي" (15 DH) with <300KB imageBase64, deletes legacy public_catalog/main, and validates auth helpers', async () => {
    expect(MAX_FIRESTORE_IMAGE_DIM).toBe(400);
    expect(MAX_FIRESTORE_BASE64_BYTES).toBeLessThan(MAX_FIRESTORE_BASE64_LIMIT_BYTES);
    expect(firebaseConfig.authDomain).toBe('kadi-pos.firebaseapp.com');

    expect(
      formatConnectedAccountName({
        isSignedIn: true,
        userEmail: 'kadilahcen@gmail.com',
        isAnonymous: false
      })
    ).toBe('kadilahcen@gmail.com');
    expect(
      formatConnectedAccountName({
        isSignedIn: true,
        userEmail: '',
        isAnonymous: true
      })
    ).toBe('متابعة بدون حساب (مزامنة تلقائية)');
    expect(formatConnectedAccountName({ isSignedIn: false })).toBe('غير متصل بحساب Google');

    expect(isCloudAuthenticatedUser({ uid: 'anon-1', isAnonymous: true, emailVerified: false } as User)).toBe(true);

    // Seed legacy public_catalog/main AND a legacy-shaped public_catalog/storefront doc
    mockStore.docs.set('public_catalog/main', {
      storeName: 'Old Monolithic Catalog',
      products: [{ id: 'stale', name: 'Old', price: 1 }],
      isPublished: true
    });
    mockStore.docs.set('public_catalog/storefront', {
      storeName: 'Old Storefront',
      currency: 'MAD',
      categories: [],
      products: [{ id: 'old-1', name: 'Old Item', price: 5 }],
      storeImage: 'data:image/jpeg;base64,/9j/legacybase64',
      zones: [{ id: 'z1', name: 'Zone 1', fee: 10 }],
      createdAt: '2025-01-01T00:00:00Z',
      ownerUid: 'previous-uid-abc',
      isPublished: false
    });

    const hummusProduct: Product = {
      id: 'hummus-baladi',
      name: 'حمص بلدي',
      nameEn: 'Hummus Baladi',
      sku: 'HB-15',
      barcode: '6111222333444',
      categoryId: 'cat-grains',
      price: 15,
      costPrice: 11,
      stock: 25,
      lowStockThreshold: 5,
      unitType: 'kg',
      image: `data:image/jpeg;base64,${'B'.repeat(420_000)}`,
      updatedAt: Date.now()
    };

    const categories: Category[] = [{ id: 'cat-grains', name: 'القطاني', nameEn: 'Grains' }];

    const singleRes = await syncSingleProductToWebCatalog({
      product: hummusProduct,
      allPublishedProducts: [hummusProduct],
      categories,
      zones: [],
      settings: baseSettings,
      currencySymbol: 'د.م'
    });

    expect(singleRes.cloudSynced).toBe(true);
    expect(singleRes.error).toBeUndefined();
    expect(singleRes.catalogId).toBe('storefront');
    expect(singleRes.publishedProduct.name).toBe('حمص بلدي');
    expect(singleRes.publishedProduct.price).toBe(15);
    expect(singleRes.publishedProduct.imageBase64).toMatch(/^data:image\/jpeg;base64,/);
    expect(singleRes.publishedProduct.imageBase64!.length).toBeLessThan(300 * 1024);

    // Legacy public_catalog/main MUST be deleted
    expect(mockStore.docs.has('public_catalog/main')).toBe(false);
    expect(mockStore.deleteDocCalls).toContain('public_catalog/main');

    const headerDoc = mockStore.docs.get('public_catalog/storefront');
    expect(headerDoc).toBeDefined();
    expect(headerDoc!.products).toBeUndefined();
    expect(headerDoc!.zones).toBeUndefined();
    expect(headerDoc!.isPublished).toBe(true);
    expect(headerDoc!.ownerUid).toBe('anon-uid-999');
    expect(typeof (headerDoc!.createdAt as { toMillis?: unknown })?.toMillis).toBe('function');

    const prodDoc = mockStore.docs.get('public_catalog/storefront/products/hummus-baladi');
    expect(prodDoc).toBeDefined();
    expect(prodDoc!.name).toBe('حمص بلدي');
    expect(prodDoc!.price).toBe(15);
    expect(prodDoc!.isPublished).toBe(true);
    expect(String(prodDoc!.imageBase64 || '')).toMatch(/^data:image\/jpeg;base64,/);
    expect(String(prodDoc!.imageBase64 || '').length).toBeLessThan(300 * 1024);

    // Public storefront fetch merges header + subcollection products cleanly
    const fetchedCatalog = await fetchPublicStorefrontCatalog();
    expect(fetchedCatalog).not.toBeNull();
    expect(fetchedCatalog!.products).toHaveLength(1);
    expect(fetchedCatalog!.products[0].name).toBe('حمص بلدي');
    expect(fetchedCatalog!.products[0].price).toBe(15);
    expect(fetchedCatalog!.products[0].imageBase64).toMatch(/^data:image\/jpeg;base64,/);
    expect(fetchedCatalog!.products[0].image).toBe(fetchedCatalog!.products[0].imageBase64);
  });

  it('8. Publishes "فرشاة أسنان sensodyne" with >500KB image compressed <300KB directly in Firestore imageBase64 (zero Firebase Storage) and displays on live website', async () => {
    expect(MAX_FIRESTORE_BASE64_BYTES).toBeLessThan(300 * 1024);

    // Simulate oversized > 500KB camera photo on POS product
    const oversizedBase64 = `data:image/jpeg;base64,${'S'.repeat(680_000)}`;
    const sensodyneProduct: Product = {
      id: 'sensodyne-brush',
      name: 'فرشاة أسنان sensodyne',
      nameEn: 'Sensodyne Toothbrush',
      sku: 'SENS-01',
      barcode: '3054080054012',
      categoryId: 'cat-hygiene',
      price: 35,
      costPrice: 22,
      stock: 18,
      lowStockThreshold: 4,
      unitType: 'piece',
      image: oversizedBase64,
      updatedAt: Date.now()
    };

    const categories: Category[] = [{ id: 'cat-hygiene', name: 'العناية الشخصية', nameEn: 'Personal Care' }];

    const res = await syncSingleProductToWebCatalog({
      product: sensodyneProduct,
      allPublishedProducts: [sensodyneProduct],
      categories,
      zones: [],
      settings: baseSettings,
      currencySymbol: 'د.م'
    });

    expect(res.cloudSynced).toBe(true);
    expect(res.error).toBeUndefined();
    expect(res.publishedProduct.imageBase64).toMatch(/^data:image\/jpeg;base64,/);
    expect(res.publishedProduct.imageBase64!.length).toBeLessThan(300 * 1024);
    expect(res.publishedProduct.image).toBe(res.publishedProduct.imageBase64);

    // Verify imageBase64 (< 300KB) is stored directly inside Firestore `products` collection & mirror
    const topDoc = mockStore.docs.get('products/sensodyne-brush');
    expect(topDoc).toBeDefined();
    expect(topDoc!.published).toBe(true);
    expect(topDoc!.name).toBe('فرشاة أسنان sensodyne');
    expect(topDoc!.price).toBe(35);
    expect(String(topDoc!.imageBase64 || '')).toMatch(/^data:image\/jpeg;base64,/);
    expect(String(topDoc!.imageBase64 || '').length).toBeLessThan(300 * 1024);
    expect(topDoc!.imageUrl).toBeUndefined();

    // Verify read-after-write server confirmation was executed on `products/sensodyne-brush`
    expect(mockStore.getDocFromServerCalls).toContain('products/sensodyne-brush');

    const savedDoc = mockStore.docs.get('public_catalog/storefront/products/sensodyne-brush');
    expect(savedDoc).toBeDefined();
    expect(savedDoc!.name).toBe('فرشاة أسنان sensodyne');
    expect(savedDoc!.price).toBe(35);
    expect(String(savedDoc!.imageBase64 || '')).toMatch(/^data:image\/jpeg;base64,/);
    expect(String(savedDoc!.imageBase64 || '').length).toBeLessThan(300 * 1024);
    expect(savedDoc!.imageUrl).toBeUndefined();

    // Live website catalog reader receives imageBase64 directly and sets display image without Storage
    const liveCatalog = await fetchPublicStorefrontCatalog('storefront');
    expect(liveCatalog).not.toBeNull();
    const liveSensodyne = liveCatalog!.products.find((p) => p.id === 'sensodyne-brush');
    expect(liveSensodyne).toBeDefined();
    expect(liveSensodyne!.name).toBe('فرشاة أسنان sensodyne');
    expect(liveSensodyne!.imageBase64).toBe(savedDoc!.imageBase64);
    expect(liveSensodyne!.image).toBe(savedDoc!.imageBase64);
  });

  it('9. Saves published products permanently in Firestore `products` collection with `published = true`, zero localStorage, confirms via getDocFromServer, and removes only on explicit delete', async () => {
    const product: Product = {
      id: 'perm-olive-oil',
      name: 'زيت الزيتون البكر',
      nameEn: 'Virgin Olive Oil',
      sku: 'OIL-01',
      barcode: '6111999888777',
      categoryId: 'cat-oils',
      price: 85,
      costPrice: 70,
      stock: 15,
      lowStockThreshold: 3,
      unitType: 'liter',
      image: `data:image/jpeg;base64,${'O'.repeat(350_000)}`,
      updatedAt: Date.now()
    };

    const categories: Category[] = [{ id: 'cat-oils', name: 'الزيوت', nameEn: 'Oils' }];
    const publishRes = await syncSingleProductToWebCatalog({
      product,
      allPublishedProducts: [product],
      categories,
      zones: [],
      settings: baseSettings,
      currencySymbol: 'د.م'
    });

    expect(publishRes.cloudSynced).toBe(true);
    expect(publishRes.verified).toBe(true);
    expect(publishRes.publishedProduct.published).toBe(true);

    // Zero localStorage usage for published IDs or catalog snapshots
    expect(localStorage.getItem(PUBLISHED_WEB_IDS_KEY)).toBeNull();
    expect(localStorage.getItem(PUBLIC_CATALOG_SNAPSHOT_KEY)).toBeNull();

    // Saved directly in top-level Firestore `products/perm-olive-oil` and read back from server
    const topDoc = mockStore.docs.get('products/perm-olive-oil');
    expect(topDoc).toBeDefined();
    expect(topDoc!.published).toBe(true);
    expect(mockStore.getDocFromServerCalls).toContain('products/perm-olive-oil');

    // Subsequent update (e.g. price change) keeps published = true
    const updateRes = await syncSingleProductToWebCatalog({
      product: { ...product, price: 92 },
      allPublishedProducts: [{ ...product, price: 92 }],
      categories,
      zones: [],
      settings: baseSettings,
      currencySymbol: 'د.م'
    });
    expect(updateRes.cloudSynced).toBe(true);
    expect(updateRes.verified).toBe(true);
    expect(mockStore.docs.get('products/perm-olive-oil')!.price).toBe(92);
    expect(mockStore.docs.get('products/perm-olive-oil')!.published).toBe(true);

    // Removed ONLY when explicitly deleted by the merchant
    const delRes = await removeProductFromWebCatalog({
      productId: 'perm-olive-oil',
      remainingPublishedProducts: [],
      categories,
      zones: [],
      settings: baseSettings,
      currencySymbol: 'د.م'
    });
    expect(delRes.cloudSynced).toBe(true);
    expect(mockStore.docs.has('products/perm-olive-oil')).toBe(false);
    expect(mockStore.deleteDocCalls).toContain('products/perm-olive-oil');
    expect(localStorage.getItem(PUBLISHED_WEB_IDS_KEY)).toBeNull();
    expect(localStorage.getItem(PUBLIC_CATALOG_SNAPSHOT_KEY)).toBeNull();
  });

  it('10. Formats auth/admin-restricted-operation and auth/requires-google with clear actionable Google/Anonymous guidance', () => {
    const rawFirebaseErr = 'FirebaseError: Firebase: Error (auth/admin-restricted-operation).';
    const arMsg = formatFriendlySyncError(rawFirebaseErr, true);
    const enMsg = formatFriendlySyncError(rawFirebaseErr, false);

    expect(arMsg).toContain('auth/admin-restricted-operation');
    expect(arMsg).toContain('Google');
    expect(arMsg).toContain('Anonymous');
    expect(enMsg).toContain('auth/admin-restricted-operation');
    expect(enMsg).toContain('Google');
    expect(enMsg).toContain('Firebase Console > Authentication > Sign-in method');

    const requiresGoogleAr = formatFriendlySyncError('auth/requires-google', true);
    const requiresGoogleEn = formatFriendlySyncError('auth/requires-google', false);
    expect(requiresGoogleAr).toContain('Google');
    expect(requiresGoogleEn).toContain('Google');

    const netErrAr = formatFriendlySyncError(
      'FirebaseError: Firebase: Error (auth/network-request-failed).',
      true
    );
    const netErrEn = formatFriendlySyncError(
      'FirebaseError: Firebase: Error (auth/network-request-failed).',
      false
    );
    expect(netErrAr).toContain('auth/network-request-failed');
    expect(netErrEn).toContain('auth/network-request-failed');
  });
});
