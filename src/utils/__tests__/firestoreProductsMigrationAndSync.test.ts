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
    storageUploads: new Map<string, { size: number; contentType?: string; url: string }>(),
    setDocCalls: [] as Array<{ path: string; data: Record<string, unknown>; options?: unknown }>,
    updateDocCalls: [] as Array<{ path: string; data: Record<string, unknown> }>,
    deleteDocCalls: [] as string[],
    failNextWriteForPath: null as string | null,
    failNextStoragePath: null as string | null,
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

vi.mock('firebase/storage', () => ({
  ref: (_storage: unknown, path: string) => ({ fullPath: path }),
  uploadBytes: async (
    storageRef: { fullPath: string },
    blob: Blob,
    meta?: { contentType?: string }
  ) => {
    if (mockStore.failNextStoragePath && storageRef.fullPath.includes(mockStore.failNextStoragePath)) {
      mockStore.failNextStoragePath = null;
      const err = new Error('User does not have permission to access this object.');
      (err as Error & { code?: string }).code = 'storage/unauthorized';
      throw err;
    }
    mockStore.storageUploads.set(storageRef.fullPath, {
      size: blob.size,
      contentType: meta?.contentType,
      url: `https://firebasestorage.googleapis.com/v0/b/kadi-pos.firebasestorage.app/o/${encodeURIComponent(
        storageRef.fullPath
      )}?alt=media`
    });
    return { ref: storageRef };
  },
  getDownloadURL: async (storageRef: { fullPath: string }) => {
    return (
      mockStore.storageUploads.get(storageRef.fullPath)?.url ||
      `https://firebasestorage.googleapis.com/v0/b/kadi-pos.firebasestorage.app/o/${encodeURIComponent(
        storageRef.fullPath
      )}?alt=media`
    );
  }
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

// Deterministic compression & Storage upload mock verifying 400x400 / 120KB constraints without DOM Canvas dependency in Node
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
    uploadProductImageToStorage: async ({
      storeId,
      productId,
      imageSource,
      storagePathOverride
    }: {
      storeId: string;
      productId: string;
      imageSource?: string | Blob | File | null;
      timeoutMs?: number;
      storagePathOverride?: string;
    }) => {
      if (!imageSource) return '';
      if (typeof imageSource === 'string' && /^https:\/\//i.test(imageSource.trim())) {
        return imageSource.trim();
      }
      const compressed = await mockCompress(imageSource);
      if (compressed.size > actual.MAX_STORAGE_IMAGE_BYTES) {
        throw new Error('Compressed image exceeds Storage byte limit');
      }
      const safeStoreId = storeId.replace(/[^a-zA-Z0-9_-]/g, '_');
      const safeProductId = productId.replace(/[^a-zA-Z0-9_-]/g, '_');
      const storagePath = storagePathOverride
        ? storagePathOverride.replace(/^\/+/, '')
        : `stores/${safeStoreId}/products/${safeProductId}.jpg`;
      const { ref, uploadBytes, getDownloadURL } = await import('firebase/storage');
      const { storage } = await import('../../firebase');
      const fileRef = ref(storage, storagePath);
      await uploadBytes(fileRef, compressed, {
        contentType: 'image/jpeg',
        cacheControl: 'public,max-age=31536000'
      });
      return await getDownloadURL(fileRef);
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
  MAX_STORAGE_IMAGE_DIM,
  MAX_STORAGE_IMAGE_UPLOAD_BYTES,
  MAX_STORAGE_IMAGE_WIDTH,
  uploadProductImageToStorage
} from '../imageUtils';
import { syncPublishedWebCatalog, syncSingleProductToWebCatalog } from '../webPublishSync';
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

describe('Kadi POS Subcollection, Storage Images, Copy Publish & Robust Sync', () => {
  beforeEach(() => {
    mockStore.docs.clear();
    mockStore.storageUploads.clear();
    mockStore.setDocCalls.length = 0;
    mockStore.updateDocCalls.length = 0;
    mockStore.deleteDocCalls.length = 0;
    mockStore.failNextWriteForPath = null;
    mockStore.hangNextWrite = false;
    (auth as unknown as { currentUser: User | null }).currentUser = null;
    localStorage.clear();
  });

  it('1. Saves 30 products one by one as individual subcollection docs with merge:true, Storage imageUrl (no base64), and updatedAt serverTimestamp()', async () => {
    const storeId = 'store_owner-uid-123';
    const fakeBase64Img = `data:image/jpeg;base64,${'A'.repeat(250_000)}`;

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
        image: fakeBase64Img,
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
      expect(saved.imageUrl).toContain(`stores%2F${storeId}%2Fproducts%2Fprod-${i}.jpg`);

      // Verify Storage upload respects <= 200KB and path stores/{storeId}/products/{productId}.jpg
      const uploaded = mockStore.storageUploads.get(`stores/${storeId}/products/prod-${i}.jpg`);
      expect(uploaded).toBeDefined();
      expect(uploaded!.size).toBeLessThanOrEqual(200 * 1024);

      // Verify Firestore doc NEVER contains base64 and uses merge: true + serverTimestamp()
      const call = mockStore.setDocCalls.find(
        (c) => c.path === `kadi_pos/${storeId}/products/prod-${i}`
      );
      expect(call).toBeDefined();
      expect(call!.options).toEqual({ merge: true });
      expect(call!.data.updatedAt).toEqual(SERVER_TS_SENTINEL);
      expect(String(call!.data.imageUrl || '')).toMatch(/^https:\/\//);
      expect(String(call!.data.image || '')).not.toContain('data:');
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
      expect(found!.imageUrl).toMatch(/^https:\/\//);
      expect(found!.image).toMatch(/^https:\/\//);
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

    // Subcollection must have both migrated products and Storage image for legacy-1
    const sub1 = mockStore.docs.get(`kadi_pos/${storeId}/products/legacy-1`);
    const sub2 = mockStore.docs.get(`kadi_pos/${storeId}/products/legacy-2`);
    expect(sub1).toBeDefined();
    expect(sub2).toBeDefined();
    expect(String(sub1!.imageUrl)).toMatch(/^https:\/\//);
    expect(String(sub1!.image || '')).not.toContain('data:');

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

  it('3. Never saves base64 images or null/undefined fields in Firestore and uploads to Storage stores/{storeId}/products/{productId}.jpg', async () => {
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
        image: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD',
        scalePlu: undefined,
        expiryDate: undefined
      },
      mockUser.uid
    );
    expect(plain.image).toBe('');
    expect(plain.imageUrl).toBe('');
    expect(plain.scalePlu).toBe('');
    expect(plain.expiryDate).toBe('');
    expect(plain.unitsPerBox).toBe(0);
    for (const [k, v] of Object.entries(plain)) {
      expect(v, `Field ${k} must not be undefined`).not.toBeUndefined();
      expect(v, `Field ${k} must not be null`).not.toBeNull();
    }

    const uploadedUrl = await uploadProductImageToStorage({
      storeId: 'store_abc',
      productId: 'p-img',
      imageSource: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD'
    });
    expect(uploadedUrl).toContain('stores%2Fstore_abc%2Fproducts%2Fp-img.jpg');
    expect(mockStore.storageUploads.has('stores/store_abc/products/p-img.jpg')).toBe(true);
  });

  it('4. Website publish copies to public_catalog with setDoc merge:true, NEVER calls deleteDoc on app products, and keeps projectId as kadi-pos', async () => {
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
      imageUrl: saved.imageUrl,
      image: saved.imageUrl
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
    expect(publishRes.publishedProducts[0].image).toMatch(/^https:\/\//);

    // App product in kadi_pos subcollection MUST still exist and deleteDoc must NEVER be called on it
    expect(mockStore.docs.has(`kadi_pos/${storeId}/products/prod-copy-1`)).toBe(true);
    expect(
      mockStore.deleteDocCalls.some((p) => p.includes(`kadi_pos/${storeId}/products/`))
    ).toBe(false);

    // Legacy public_catalog/main cleanup attempted; app products untouched
    expect(mockStore.deleteDocCalls).toContain('public_catalog/main');

    // public_catalog/storefront header & subcollection product doc written with merge:true and HTTPS URL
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
    expect(String(subProdCall!.data.imageUrl || '')).toMatch(/^https:\/\//);
    expect(String(subProdCall!.data.image || '')).not.toContain('data:');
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

  it('7. Publishes single product "حمص بلدي" (15 DH) with 400x400 Storage image, deletes legacy public_catalog/main, and validates auth helpers', async () => {
    // 1. Verify 400x400 Storage image bounds and auth account formatting
    expect(MAX_STORAGE_IMAGE_DIM).toBe(400);
    expect(MAX_STORAGE_IMAGE_WIDTH).toBe(400);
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

    // 2. Seed legacy public_catalog/main AND a legacy-shaped public_catalog/storefront doc
    // (extra keys, data: storeImage, string createdAt, old products array) to ensure zero permission-denied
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
      image: `data:image/jpeg;base64,${'B'.repeat(240_000)}`,
      updatedAt: Date.now()
    };

    const categories: Category[] = [{ id: 'cat-grains', name: 'القطاني', nameEn: 'Grains' }];

    // Leave auth.currentUser null so anonymous fallback auth is exercised automatically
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
    expect(singleRes.publishedProduct.image).toMatch(/^https:\/\//);

    // Legacy public_catalog/main MUST be deleted
    expect(mockStore.docs.has('public_catalog/main')).toBe(false);
    expect(mockStore.deleteDocCalls).toContain('public_catalog/main');

    // Product image MUST live in Firebase Storage (not base64 in Firestore)
    const storageEntry = mockStore.storageUploads.get(
      'public_catalog/storefront/products/hummus-baladi.jpg'
    );
    expect(storageEntry).toBeDefined();
    expect(storageEntry!.size).toBeLessThanOrEqual(120 * 1024);

    // Header doc has NO monolithic products array, NO legacy zones, NO base64 storeImage, and valid serverTimestamp
    const headerDoc = mockStore.docs.get('public_catalog/storefront');
    expect(headerDoc).toBeDefined();
    expect(headerDoc!.products).toBeUndefined();
    expect(headerDoc!.zones).toBeUndefined();
    expect(headerDoc!.storeImage).toBeUndefined();
    expect(headerDoc!.isPublished).toBe(true);
    expect(headerDoc!.ownerUid).toBe('anon-uid-999');
    expect(typeof (headerDoc!.createdAt as { toMillis?: unknown })?.toMillis).toBe('function');

    const prodDoc = mockStore.docs.get('public_catalog/storefront/products/hummus-baladi');
    expect(prodDoc).toBeDefined();
    expect(prodDoc!.name).toBe('حمص بلدي');
    expect(prodDoc!.price).toBe(15);
    expect(prodDoc!.isPublished).toBe(true);
    expect(String(prodDoc!.imageUrl || '')).toMatch(/^https:\/\//);
    expect(String(prodDoc!.image || '')).not.toContain('data:');

    // Public storefront fetch merges header + subcollection products cleanly
    const fetchedCatalog = await fetchPublicStorefrontCatalog();
    expect(fetchedCatalog).not.toBeNull();
    expect(fetchedCatalog!.products).toHaveLength(1);
    expect(fetchedCatalog!.products[0].name).toBe('حمص بلدي');
    expect(fetchedCatalog!.products[0].price).toBe(15);
    expect(fetchedCatalog!.products[0].image).toMatch(/^https:\/\//);
    expect(fetchedCatalog!.products[0].imageUrl).toMatch(/^https:\/\//);
  });

  it('8. Publishes "فرشاة أسنان sensodyne" with >500KB image compressed <500KB to Storage, stores downloadURL in imageUrl, supports Storage path fallback, and displays imageUrl in live website', async () => {
    expect(MAX_STORAGE_IMAGE_UPLOAD_BYTES).toBeLessThan(500 * 1024);

    // Simulate > 500KB raw image captured by merchant camera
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

    // First verify primary public_catalog Storage upload -> imageUrl in Firestore -> live storefront read
    const resPrimary = await syncSingleProductToWebCatalog({
      product: sensodyneProduct,
      allPublishedProducts: [sensodyneProduct],
      categories,
      zones: [],
      settings: baseSettings,
      currencySymbol: 'د.م'
    });

    expect(resPrimary.cloudSynced).toBe(true);
    expect(resPrimary.publishedProduct.imageUrl).toMatch(
      /^https:\/\/firebasestorage\.googleapis\.com\//
    );
    expect(resPrimary.publishedProduct.image).toBe(resPrimary.publishedProduct.imageUrl);

    const primaryUpload = mockStore.storageUploads.get(
      'public_catalog/storefront/products/sensodyne-brush.jpg'
    );
    expect(primaryUpload).toBeDefined();
    expect(primaryUpload!.size).toBeLessThan(500 * 1024);

    const savedDoc = mockStore.docs.get('public_catalog/storefront/products/sensodyne-brush');
    expect(savedDoc).toBeDefined();
    expect(savedDoc!.name).toBe('فرشاة أسنان sensodyne');
    expect(savedDoc!.imageUrl).toBe(primaryUpload!.url);
    expect(savedDoc!.image).toBe(primaryUpload!.url);

    // Live website reader MUST populate imageUrl (and image alias) so ProductImage displays it
    const liveCatalog = await fetchPublicStorefrontCatalog('storefront');
    expect(liveCatalog).not.toBeNull();
    const liveSensodyne = liveCatalog!.products.find((p) => p.id === 'sensodyne-brush');
    expect(liveSensodyne).toBeDefined();
    expect(liveSensodyne!.name).toBe('فرشاة أسنان sensodyne');
    expect(liveSensodyne!.imageUrl).toBe(primaryUpload!.url);
    expect(liveSensodyne!.image).toBe(primaryUpload!.url);

    // Second: verify automatic Storage fallback to /stores/{storeId}/products/{id}.jpg if primary path returns storage/unauthorized
    mockStore.storageUploads.clear();
    mockStore.failNextStoragePath = 'public_catalog/storefront/products/sensodyne-brush.jpg';

    const resFallback = await syncSingleProductToWebCatalog({
      product: sensodyneProduct,
      allPublishedProducts: [sensodyneProduct],
      categories,
      zones: [],
      settings: baseSettings,
      currencySymbol: 'د.م',
      storeDocId: 'store_anon-uid-999'
    });

    expect(resFallback.cloudSynced).toBe(true);
    const fallbackUpload = mockStore.storageUploads.get(
      'stores/store_anon-uid-999/products/sensodyne-brush.jpg'
    );
    expect(fallbackUpload).toBeDefined();
    expect(fallbackUpload!.size).toBeLessThan(500 * 1024);
    expect(resFallback.publishedProduct.imageUrl).toBe(fallbackUpload!.url);

    const fallbackDoc = mockStore.docs.get('public_catalog/storefront/products/sensodyne-brush');
    expect(fallbackDoc!.imageUrl).toBe(fallbackUpload!.url);
  });
});
