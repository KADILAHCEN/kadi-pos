import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { Branch, CartItem, Customer, Order, Product, StoreSettings } from '../../types';

vi.mock('../../firebase', () => ({
  db: {},
  auth: { currentUser: null },
  ensureFirebaseAuthSession: vi.fn().mockResolvedValue({ uid: 'mock_uid' }),
  OperationType: {
    CREATE: 'create',
    UPDATE: 'update',
    DELETE: 'delete',
    LIST: 'list',
    GET: 'get',
    WRITE: 'write'
  },
  handleFirestoreError: (err: unknown) => {
    throw err instanceof Error ? err : new Error(String(err));
  }
}));

import {
  buildCheckoutOrderPayload,
  computeCheckoutStockDeductions,
  computeRefundRestock,
  computeUpdatedCartOnAdd,
  resolveCartTierPricing
} from '../posSalesWorkflows';
import {
  hasCuratedWebCatalog,
  loadPublishedWebProductIds,
  PUBLISHED_WEB_IDS_KEY,
  resolvePublishedProductsList,
  savePublishedWebProductIds,
  syncPublishedWebCatalog,
  writeLocalPublicCatalogSnapshot
} from '../webPublishSync';
import {
  buildCatalogLink,
  DEFAULT_DELIVERY_ZONES,
  OFFICIAL_APP_URL,
  OFFICIAL_WEBSITE_URL,
  PUBLIC_CATALOG_SNAPSHOT_KEY
} from '../remoteCatalog';
import {
  compressImageFile,
  hasImageMagicBytes,
  isCanvasFrameSolidBlackOrEmpty,
  isImageFileCandidate,
  MAX_WEB_PRODUCT_IMAGE_BYTES,
  MAX_WEB_PRODUCT_IMAGE_DIM,
  MAX_WEBSITE_IMAGE_BYTES,
  MAX_WEBSITE_IMAGE_DIM,
  withTimeout
} from '../imageUtils';
import { initialSettings } from '../../data/initialData';

const createLocalStorageMock = () => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => (key in store ? store[key] : null),
    setItem: (key: string, value: string) => {
      store[key] = String(value);
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
    get length() {
      return Object.keys(store).length;
    },
    key: (idx: number) => Object.keys(store)[idx] ?? null
  };
};

const makeProduct = (overrides: Partial<Product> & { id: string; name: string }): Product => ({
  nameEn: overrides.name,
  sku: `SKU-${overrides.id}`,
  barcode: `61112345${overrides.id}`,
  categoryId: 'cat_groceries',
  price: 15,
  costPrice: 10,
  stock: 20,
  lowStockThreshold: 5,
  unitType: 'piece',
  ...overrides
});

const baseBranch: Branch = {
  id: 'branch-main',
  name: 'المتجر الرئيسي',
  nameEn: 'Main Store',
  code: 'MAIN',
  address: 'Casablanca',
  city: 'Casablanca',
  phone: '0600000000',
  managerName: 'لحسن',
  status: 'active',
  isMain: true,
  createdAt: '2026-01-01T00:00:00.000Z'
};

const baseSettings: StoreSettings = {
  ...initialSettings,
  storeName: 'متجر الكادي',
  currencySymbol: 'د.م',
  loyaltyEnabled: true,
  loyaltyPointsPer100: 10,
  loyaltyPointValue: 1
};

describe('POS Sales Workflows (Cart Tier Pricing, Checkout, Stock Deduction & Refund)', () => {
  it('resolves retail, semi-wholesale, and wholesale pricing tiers accurately', () => {
    const prod = makeProduct({
      id: 'p-tier',
      name: 'زيت المائدة',
      price: 20,
      semiWholesaleMinQty: 5,
      semiWholesalePrice: 18.5,
      wholesaleMinQty: 12,
      wholesalePrice: 17
    });

    expect(resolveCartTierPricing(prod, 2, 20)).toEqual({
      price: 20,
      baseRetailPrice: 20,
      appliedPriceTier: 'retail'
    });
    expect(resolveCartTierPricing(prod, 5, 20)).toEqual({
      price: 18.5,
      baseRetailPrice: 20,
      appliedPriceTier: 'semi_wholesale'
    });
    expect(resolveCartTierPricing(prod, 12, 20)).toEqual({
      price: 17,
      baseRetailPrice: 20,
      appliedPriceTier: 'wholesale'
    });
  });

  it('adds items to cart, increments by unitType step, switches to wholesale, and preserves overridden prices', () => {
    const sugar = makeProduct({
      id: 'p-sugar',
      name: 'سكر',
      unitType: 'kg',
      price: 12,
      wholesaleMinQty: 2,
      wholesalePrice: 10.5
    });

    let cart = computeUpdatedCartOnAdd([], sugar);
    expect(cart).toHaveLength(1);
    expect(cart[0].quantity).toBe(1);
    expect(cart[0].price).toBe(12);

    // Weighted kg item increments by 0.5 each tap -> reaches 2.0 on 3rd tap and activates wholesale
    cart = computeUpdatedCartOnAdd(cart, sugar);
    expect(cart[0].quantity).toBe(1.5);
    expect(cart[0].price).toBe(12);

    cart = computeUpdatedCartOnAdd(cart, sugar);
    expect(cart[0].quantity).toBe(2);
    expect(cart[0].price).toBe(10.5);
    expect(cart[0].appliedPriceTier).toBe('wholesale');

    // Manual override must not be overwritten on subsequent adds
    const overriddenCart: CartItem[] = [{ ...cart[0], price: 9.75, isPriceOverridden: true }];
    const nextCart = computeUpdatedCartOnAdd(overriddenCart, sugar);
    expect(nextCart[0].quantity).toBe(2.5);
    expect(nextCart[0].price).toBe(9.75);
  });

  it('builds checkout order with loyalty redemption, partial credit debt, profit math, and offline sync flag', () => {
    const customer: Customer = {
      id: 'cust-1',
      name: 'عبد الله',
      phone: '0612345678',
      points: 30,
      balance: 50,
      creditLimit: 500,
      tier: 'Silver',
      totalSpent: 400,
      ordersCount: 3,
      createdAt: '2026-01-10T10:00:00.000Z'
    };

    const cart: CartItem[] = [
      {
        id: 'p1_base_',
        productId: 'p1',
        productName: 'أتاي سلطان',
        productNameEn: 'Atay Sultan',
        sku: 'SKU-1',
        barcode: '611001',
        price: 25,
        costPrice: 18,
        quantity: 4,
        unitType: 'piece'
      }
    ];

    const res = buildCheckoutOrderPayload({
      cart,
      orderNumber: 'FAC-2026-0001',
      orderDate: '2026-12-08T10:00:00.000Z',
      nowMs: 1765188000000,
      cartSubtotal: 100,
      cartDiscountTotal: 0,
      cartTaxTotal: 0,
      cartGrandTotal: 100,
      paymentMethod: 'cash',
      options: {
        pointsToRedeem: 20,
        paymentStatus: 'partial',
        paidAmount: 50
      },
      settings: baseSettings,
      activeBranch: baseBranch,
      cashierName: 'لحسن',
      selectedCustomer: customer,
      onlineNow: false,
      isEmergencyOvertimeSale: false
    });

    expect(res.pointsRedeemed).toBe(20);
    expect(res.newOrder.grandTotal).toBe(80);
    expect(res.newOrder.discountTotal).toBe(20);
    expect(res.newOrder.costTotal).toBe(72);
    expect(res.newOrder.profitTotal).toBe(8);
    expect(res.checkoutPaidAmount).toBe(50);
    expect(res.checkoutUnpaidDebt).toBe(30);
    expect(res.pointsEarned).toBe(8);
    expect(res.newOrder.syncStatus).toBe('pending_sync');
    expect(res.newOrder.createdOffline).toBe(true);
    expect(res.newOrder.zatcaQrString).toBeTruthy();
  });

  it('deducts product, branch, variant, and FEFO batch stock on checkout and flags critical <20% drops', () => {
    const milk = makeProduct({
      id: 'p-milk',
      name: 'حليب طازج',
      stock: 5,
      lowStockThreshold: 10, // 20% = 2 -> selling 4 brings stock from 5 to 1 (<=2)
      branchStocks: { [baseBranch.id]: 5 },
      batches: [
        {
          id: 'b-soon',
          quantity: 2,
          expiryDate: '2026-12-10',
          receivedAt: '2026-12-01'
        },
        {
          id: 'b-later',
          quantity: 3,
          expiryDate: '2026-12-25',
          receivedAt: '2026-12-02'
        }
      ],
      expiryDate: '2026-12-10'
    });

    const cart: CartItem[] = [
      {
        id: 'p-milk_base_',
        productId: 'p-milk',
        productName: 'حليب طازج',
        productNameEn: 'Fresh Milk',
        sku: milk.sku,
        barcode: milk.barcode,
        price: 10,
        costPrice: 8,
        quantity: 4,
        unitType: 'piece'
      }
    ];

    const deduction = computeCheckoutStockDeductions({
      products: [milk],
      cart,
      activeBranch: baseBranch,
      orderNumber: 'FAC-100',
      orderDate: '2026-12-08T12:00:00.000Z',
      nowMs: 1765195200000
    });

    expect(deduction.soldUpdatedProducts).toHaveLength(1);
    const updatedMilk = deduction.nextProducts[0];
    expect(updatedMilk.stock).toBe(1);
    expect(updatedMilk.branchStocks?.[baseBranch.id]).toBe(1);
    expect(updatedMilk.expiryDate).toBe('2026-12-25'); // b-soon depleted by FEFO
    expect(deduction.newlyCriticalItems).toHaveLength(1);
    expect(deduction.newlyCriticalItems[0].name).toBe('حليب طازج');
    expect(deduction.newMovements[0].quantityChange).toBe(-4);
  });

  it('restores summed quantities when refunding an order that has multiple lines for the same product', () => {
    const coffee = makeProduct({ id: 'p-coffee', name: 'قهوة', stock: 10 });
    const order: Order = {
      id: 'ord-refund-1',
      orderNumber: 'FAC-200',
      date: '2026-12-08T14:00:00.000Z',
      branchId: baseBranch.id,
      branchName: baseBranch.name,
      items: [
        {
          productId: 'p-coffee',
          productName: 'قهوة (كبير)',
          price: 20,
          costPrice: 12,
          quantity: 2,
          total: 40,
          discount: 0
        },
        {
          productId: 'p-coffee',
          productName: 'قهوة (صغير)',
          price: 10,
          costPrice: 6,
          quantity: 3,
          total: 30,
          discount: 0
        }
      ],
      subtotal: 70,
      discountTotal: 0,
      taxTotal: 0,
      grandTotal: 70,
      costTotal: 36,
      profitTotal: 34,
      paymentMethod: 'cash',
      cashierName: 'لحسن',
      status: 'completed'
    };

    const restock = computeRefundRestock({
      products: [coffee],
      order,
      nowMs: 1765200000000
    });

    expect(restock.restockedProducts).toHaveLength(1);
    expect(restock.nextProducts[0].stock).toBe(15); // 10 + 2 + 3
  });
});

describe('Scan & Publish Website Catalog Sync (webPublishSync)', () => {
  beforeEach(() => {
    const ls = createLocalStorageMock();
    vi.stubGlobal('window', {
      localStorage: ls,
      dispatchEvent: vi.fn(),
      CustomEvent: class CustomEventMock {
        type: string;
        detail: unknown;
        constructor(type: string, init?: { detail?: unknown }) {
          this.type = type;
          this.detail = init?.detail;
        }
      }
    });
  });

  it('deduplicates IDs without writing localStorage, excludes deleted products, and removes legacy demo items', () => {
    expect(hasCuratedWebCatalog()).toBe(false);
    const savedIds = savePublishedWebProductIds(['p-1', ' ', 'p-2', 'p-1', '1']);
    expect(savedIds).toEqual(['p-1', 'p-2', '1']);
    expect(hasCuratedWebCatalog()).toBe(false);
    expect(loadPublishedWebProductIds()).toEqual([]);

    // Simulate product p-2 was deleted from inventory; id '1' is an actual legacy default demo product
    const catalog = [
      makeProduct({ id: 'p-1', name: 'عسل حر', price: 95 }),
      makeProduct({ id: '1', name: 'حليب سنترال معقم طازج UHT', price: 10 }),
      makeProduct({ id: 'p-3', name: 'غير منشور', price: 22 })
    ];

    const resolved = resolvePublishedProductsList(catalog, savedIds);
    expect(resolved.map((p) => p.id)).toEqual(['p-1']);
    expect(resolved[0].price).toBe(95);
    expect(window.localStorage.getItem(PUBLISHED_WEB_IDS_KEY)).toBeNull();
  });

  it('preserves live website products via fallbackRemoteProducts after app reinstall when local inventory is empty or partial', () => {
    const remoteItems = [
      makeProduct({ id: 'web-1', name: 'شيتة أسنان كولكاط', price: 64, image: 'https://example.com/1.jpg' }),
      makeProduct({ id: 'web-2', name: 'صابون دوف', price: 18, image: 'https://example.com/2.jpg' }),
      makeProduct({ id: 'web-3', name: 'عطر الورد', price: 120, image: 'https://example.com/3.jpg' })
    ];

    const resolvedAfterReinstall = resolvePublishedProductsList(
      [],
      remoteItems.map((p) => p.id),
      remoteItems
    );
    expect(resolvedAfterReinstall.map((p) => p.id)).toEqual(['web-1', 'web-2', 'web-3']);

    const localUpdated = makeProduct({ id: 'web-1', name: 'شيتة أسنان كولكاط', price: 70, image: 'https://example.com/new.jpg' });
    const resolvedAfterEdit = resolvePublishedProductsList(
      [localUpdated],
      ['web-1', 'web-2', 'web-3'],
      remoteItems
    );
    expect(resolvedAfterEdit).toHaveLength(3);
    expect(resolvedAfterEdit[0].price).toBe(70);
    expect(resolvedAfterEdit[0].image).toBe('https://example.com/new.jpg');
    expect(resolvedAfterEdit.slice(1).map((p) => p.id)).toEqual(['web-2', 'web-3']);
  });

  it('builds share payload in memory without touching localStorage', () => {
    const p1 = makeProduct({
      id: 'p-oil',
      name: 'زيت أركان',
      price: 120,
      image: 'data:image/jpeg;base64,HUGEBASE64DATA'
    });

    const payload = writeLocalPublicCatalogSnapshot({
      publishedProducts: [p1],
      categories: [],
      zones: DEFAULT_DELIVERY_ZONES,
      settings: baseSettings,
      currencySymbol: 'د.م'
    });

    expect(payload.products).toHaveLength(1);
    expect(payload.products[0].price).toBe(120);
    expect(window.localStorage.getItem(PUBLIC_CATALOG_SNAPSHOT_KEY)).toBeNull();
  });

  it('builds Edit Website profile payload fields in memory without writing localStorage', () => {
    const editedSettings: StoreSettings = {
      ...baseSettings,
      storeName: 'محال الأمانة',
      phone: '0661223344',
      whatsappBusinessPhone: '0661223344',
      address: 'حي الحسني، الدار البيضاء',
      storeDescription: 'مواد غذائية طرية وتوصيل سريع يومياً',
      websiteImage: 'data:image/jpeg;base64,ABC123WEBSITEPHOTO'
    };

    const payload = writeLocalPublicCatalogSnapshot({
      publishedProducts: [makeProduct({ id: 'p-10', name: 'كسكس تريا', price: 14 })],
      categories: [],
      zones: DEFAULT_DELIVERY_ZONES,
      settings: editedSettings,
      currencySymbol: 'د.م'
    });

    expect(payload.storeName).toBe('محال الأمانة');
    expect(payload.phone).toBe('0661223344');
    expect(payload.whatsappPhone).toBe('0661223344');
    expect(payload.storeAddress).toBe('حي الحسني، الدار البيضاء');
    expect(payload.storeDescription).toBe('مواد غذائية طرية وتوصيل سريع يومياً');
    expect(payload.storeImage).toBe('data:image/jpeg;base64,ABC123WEBSITEPHOTO');
    expect(window.localStorage.getItem(PUBLIC_CATALOG_SNAPSHOT_KEY)).toBeNull();
  });

  it('targets https://kadi-pos-website-v2.vercel.app for storefront links without localStorage snapshot', () => {
    const { url } = buildCatalogLink(
      [makeProduct({ id: 'p-tea', name: 'شاي أخضر', price: 15, stock: 10 })],
      DEFAULT_DELIVERY_ZONES,
      { ...baseSettings, publicAppUrl: OFFICIAL_APP_URL },
      'د.م'
    );
    expect(url.startsWith(`${OFFICIAL_WEBSITE_URL}?`)).toBe(true);
    expect(window.localStorage.getItem(PUBLIC_CATALOG_SNAPSHOT_KEY)).toBeNull();
  });
});

describe('imageUtils Android gallery & black-frame safeguards', () => {
  it('accepts Android images with empty file.type by extension and checks magic bytes', async () => {
    expect(isImageFileCandidate({ type: '', name: 'IMG_2026.jpg' })).toBe(true);
    expect(isImageFileCandidate({ type: '', name: 'photo.HEIC' })).toBe(true);
    expect(isImageFileCandidate({ type: 'image/webp', name: 'blob' })).toBe(true);
    expect(isImageFileCandidate({ type: 'application/pdf', name: 'invoice.pdf' })).toBe(false);

    const jpegBlob = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])]);
    expect(await hasImageMagicBytes(jpegBlob)).toBe(true);

    const pngBlob = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a])]);
    expect(await hasImageMagicBytes(pngBlob)).toBe(true);

    const pdfBlob = new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])]);
    expect(await hasImageMagicBytes(pdfBlob)).toBe(false);
  });

  it('detects solid opaque black GPU frames & empty frames without rejecting valid colored or logo images', () => {
    const makeCtx = (fillFn: (x: number, y: number) => [number, number, number, number]) => {
      const w = 24;
      const h = 24;
      const data = new Uint8ClampedArray(w * h * 4);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const [r, g, b, a] = fillFn(x, y);
          const idx = (y * w + x) * 4;
          data[idx] = r;
          data[idx + 1] = g;
          data[idx + 2] = b;
          data[idx + 3] = a;
        }
      }
      return {
        getImageData: () => ({ data })
      } as unknown as CanvasRenderingContext2D;
    };

    const solidBlackCtx = makeCtx(() => [0, 0, 0, 255]);
    expect(isCanvasFrameSolidBlackOrEmpty(solidBlackCtx, 24, 24)).toBe(true);

    const emptyTransparentCtx = makeCtx(() => [0, 0, 0, 0]);
    expect(isCanvasFrameSolidBlackOrEmpty(emptyTransparentCtx, 24, 24)).toBe(true);

    const validPhotoCtx = makeCtx((x) => [x * 10, 120, 90, 255]);
    expect(isCanvasFrameSolidBlackOrEmpty(validPhotoCtx, 24, 24)).toBe(false);

    const blackLogoOnTransparentCtx = makeCtx((x, y) =>
      x > 8 && x < 16 && y > 8 && y < 16 ? [0, 0, 0, 255] : [0, 0, 0, 0]
    );
    expect(isCanvasFrameSolidBlackOrEmpty(blackLogoOnTransparentCtx, 24, 24)).toBe(false);
  });

  it('bounds async image operations with withTimeout and rejects empty files cleanly', async () => {
    const fast = await withTimeout(Promise.resolve('ok'), 500, 'timeout error');
    expect(fast).toBe('ok');

    const neverResolving = new Promise<string>(() => {});
    await expect(withTimeout(neverResolving, 25, 'image-op-timed-out')).rejects.toThrow(
      'image-op-timed-out'
    );

    const emptyFile = new File([], 'empty.jpg', { type: 'image/jpeg' });
    await expect(compressImageFile(emptyFile)).rejects.toThrow();

    const nonImageFile = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], 'doc.pdf', {
      type: 'application/pdf'
    });
    await expect(compressImageFile(nonImageFile)).rejects.toThrow();
  });

  it('keeps Scan & Publish web product and website photo budgets lightweight without localStorage writes', async () => {
    expect(MAX_WEB_PRODUCT_IMAGE_DIM).toBeLessThanOrEqual(300);
    expect(MAX_WEB_PRODUCT_IMAGE_BYTES).toBeLessThanOrEqual(45 * 1024);
    expect(MAX_WEBSITE_IMAGE_DIM).toBeLessThanOrEqual(360);
    expect(MAX_WEBSITE_IMAGE_BYTES).toBeLessThanOrEqual(48 * 1024);

    const origFetch = globalThis.fetch;
    const savedRows: Array<Record<string, unknown>> = [];
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      const method = (init?.method || 'GET').toUpperCase();
      if (url.includes('/rest/v1/kadi_products') && (method === 'POST' || method === 'PATCH')) {
        const body = typeof init?.body === 'string' ? JSON.parse(init.body) : {};
        const list = Array.isArray(body) ? body : [body];
        savedRows.splice(0, savedRows.length, ...list.map((r) => ({ ...r, is_published: true })));
        return new Response(JSON.stringify(savedRows), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      }
      if (url.includes('/rest/v1/kadi_products') && method === 'GET') {
        return new Response(JSON.stringify(savedRows), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      }
      if (url.includes('/rest/v1/store_settings')) {
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      }
      return new Response(JSON.stringify({ configured: false }), { status: 404 });
    }) as unknown as typeof fetch;

    try {
      const cloudinaryUrl = 'https://res.cloudinary.com/demo/image/upload/v1/kadi/p-cam-1.jpg';
      const p1 = makeProduct({ id: 'p-cam-1', name: 'حليب طازج', price: 9.5, image: cloudinaryUrl, image_url: cloudinaryUrl });
      const res = await syncPublishedWebCatalog({
        allProducts: [p1],
        categories: [],
        zones: DEFAULT_DELIVERY_ZONES,
        settings: { ...baseSettings, websiteImage: cloudinaryUrl },
        currencySymbol: 'د.م',
        publishedIds: ['p-cam-1']
      });

      expect(res.publishedProducts).toHaveLength(1);
      expect(res.publishedProducts[0].image).toBe(cloudinaryUrl);
      expect(res.publishedProducts[0].image_url).toBe(cloudinaryUrl);
      expect(window.localStorage.getItem(PUBLIC_CATALOG_SNAPSHOT_KEY)).toBeNull();
      expect(window.localStorage.getItem(PUBLISHED_WEB_IDS_KEY)).toBeNull();
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});
