import { collection, doc, getDoc, getDocs } from 'firebase/firestore';
import type {
  Category,
  CloudSecurityConfig,
  CreditTransaction,
  Customer,
  EmergencyOpeningSession,
  Expense,
  HeldTicket,
  Order,
  Product,
  Shift,
  ShopEarRequest,
  StockMovement,
  StoreSettings,
  SupplierInvoice,
  SupplierProfile
} from '../types';
import { auth, db, runWithTimeout } from '../firebase';
import { isSyntheticOrDemoProduct } from './defaultProductsCleanup';
import {
  addDisallowedProductColumn,
  buildProductSelectString,
  type DeletedProductNameEntry,
  extractMissingColumnFromSupabaseError,
  fetchCategoriesFromSupabase,
  formatSupabaseSyncError,
  getSupabaseClient,
  isSupabaseEnabled,
  mapSupabaseRowToProduct,
  SUPABASE_DELTA_PAGE_SIZE,
  SUPABASE_PRODUCTS_TABLE
} from './supabaseSync';
import { recordSupabaseOperationBytes } from './supabaseUsageGuard';
import type { RemiseBoxData } from './remiseVault';

export interface RecoveredProductsMergeResult {
  merged: Product[];
  addedCount: number;
  updatedCount: number;
}

export function mergeRecoveredProductsNonDestructively(
  localProducts: Product[],
  remoteProducts: Product[]
): RecoveredProductsMergeResult {
  const byId = new Map<string, Product>();
  for (const prod of localProducts || []) {
    if (!prod || !prod.id || isSyntheticOrDemoProduct(prod)) continue;
    byId.set(prod.id, prod);
  }

  let addedCount = 0;
  let updatedCount = 0;

  for (const rem of remoteProducts || []) {
    if (!rem || !rem.id || isSyntheticOrDemoProduct(rem)) continue;
    const existing = byId.get(rem.id);
    if (!existing) {
      byId.set(rem.id, rem);
      addedCount += 1;
      continue;
    }
    const existingTs = Number(existing.updatedAt) || 0;
    const remTs = Number(rem.updatedAt) || 0;
    if (remTs > existingTs) {
      const preservedImage = rem.image || existing.image;
      const preservedUrl = rem.imageUrl || rem.image_url || existing.imageUrl || existing.image_url;
      const preservedLocalPath = existing.localImagePath || rem.localImagePath;
      byId.set(rem.id, {
        ...existing,
        ...rem,
        ...(preservedLocalPath ? { localImagePath: preservedLocalPath } : {}),
        ...(preservedImage ? { image: preservedImage } : {}),
        ...(preservedUrl ? { imageUrl: preservedUrl, image_url: preservedUrl } : {})
      });
      updatedCount += 1;
    } else if (!existing.image && (rem.image || rem.imageUrl || rem.image_url)) {
      byId.set(rem.id, {
        ...existing,
        image: rem.image || rem.imageUrl || rem.image_url,
        ...(rem.imageUrl ? { imageUrl: rem.imageUrl } : {}),
        ...(rem.image_url ? { image_url: rem.image_url } : {})
      });
      updatedCount += 1;
    }
  }

  return {
    merged: Array.from(byId.values()),
    addedCount,
    updatedCount
  };
}

export interface SupabaseReadOnlyDownloadProgress {
  page: number;
  fetchedCount: number;
  estimatedTotal: number | null;
}

export interface SupabaseReadOnlyRecoveryResult {
  success: boolean;
  products: Product[];
  totalRows: number;
  deletedItems?: DeletedProductNameEntry[];
  error?: string;
}

/**
 * Strictly READ-ONLY pull of all active products from Supabase `kadi_products`.
 * - Respects `isSupabaseEnabled()` unconditionally (zero network traffic when OFF).
 * - Never writes, upserts, deletes, or pushes local tombstones.
 * - Paginates in `SUPABASE_DELTA_PAGE_SIZE` chunks, handles missing columns adaptively,
 *   and records bytes via `recordSupabaseOperationBytes`.
 */
export async function pullProductsFromSupabaseReadOnly(options?: {
  onProgress?: (progress: SupabaseReadOnlyDownloadProgress) => void;
}): Promise<SupabaseReadOnlyRecoveryResult> {
  if (!isSupabaseEnabled()) {
    return {
      success: false,
      products: [],
      totalRows: 0,
      deletedItems: [],
      error: 'مزامنة Supabase متوقفة (OFF). فعّل الزر مؤقتاً لاسترجاع السلع ثم أعد إيقافه إذا أردت.'
    };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      success: false,
      products: [],
      totalRows: 0,
      deletedItems: [],
      error: 'لا يوجد اتصال بالإنترنت.'
    };
  }

  const client = getSupabaseClient();
  if (!client) {
    return {
      success: false,
      products: [],
      totalRows: 0,
      deletedItems: [],
      error: 'إعدادات Supabase غير مكتملة في هذه النسخة.'
    };
  }

  const rowsById = new Map<string, Record<string, unknown>>();
  const rowsNoId: Record<string, unknown>[] = [];
  let fetchedCount = 0;
  let estimatedTotal: number | null = null;
  let offset = 0;
  const MAX_PAGES = 100;

  try {
    for (let page = 0; page < MAX_PAGES; page++) {
      let pageRows: Record<string, unknown>[] = [];
      let pageError: { message?: string; code?: string } | null = null;
      let supportsRange = false;

      for (let attempt = 0; attempt < 20; attempt++) {
        const selectStr = buildProductSelectString(true);
        let query = client.from(SUPABASE_PRODUCTS_TABLE).select(
          selectStr,
          page === 0 ? { count: 'exact' } : undefined
        );
        if (typeof (query as any).order === 'function') {
          query = (query as any).order('updated_at', { ascending: true });
          if (typeof (query as any).order === 'function') {
            query = (query as any).order('id', { ascending: true });
          }
        }
        if (typeof (query as any).range === 'function') {
          supportsRange = true;
          query = (query as any).range(offset, offset + SUPABASE_DELTA_PAGE_SIZE - 1);
        }

        const res = await query;
        if (!res.error) {
          pageRows = Array.isArray(res.data)
            ? (res.data as unknown as Record<string, unknown>[])
            : [];
          if (page === 0 && typeof (res as { count?: unknown }).count === 'number') {
            const c = Number((res as { count?: number }).count);
            if (Number.isFinite(c) && c >= 0) {
              estimatedTotal = c;
            }
          }
          pageError = null;
          break;
        }
        pageError = res.error;
        const missingCol = extractMissingColumnFromSupabaseError(
          res.error.message || '',
          res.error.code || ''
        );
        if (missingCol) {
          addDisallowedProductColumn(missingCol);
          continue;
        }
        break;
      }

      if (pageError) {
        return {
          success: false,
          products: [],
          totalRows: fetchedCount,
          deletedItems: [],
          error: formatSupabaseSyncError(pageError.message || pageError.code, true)
        };
      }

      fetchedCount += pageRows.length;
      for (const row of pageRows) {
        const rid = String(row?.id ?? '').trim();
        if (rid) rowsById.set(rid, row);
        else rowsNoId.push(row);
      }

      try {
        recordSupabaseOperationBytes(JSON.stringify(pageRows).length);
      } catch {
        // ignore usage tracking errors
      }

      options?.onProgress?.({
        page: page + 1,
        fetchedCount,
        estimatedTotal
      });

      if (pageRows.length < SUPABASE_DELTA_PAGE_SIZE || !supportsRange) {
        break;
      }
      offset += SUPABASE_DELTA_PAGE_SIZE;
    }
  } catch (err) {
    return {
      success: false,
      products: [],
      totalRows: fetchedCount,
      deletedItems: [],
      error: formatSupabaseSyncError(err, true)
    };
  }

  const allRows = [...Array.from(rowsById.values()), ...rowsNoId];
  const activeProducts: Product[] = [];
  const deletedItems: DeletedProductNameEntry[] = [];
  for (const row of allRows) {
    const parsed = mapSupabaseRowToProduct(row);
    const id = String(row?.id ?? parsed.product?.id ?? '').trim();
    const rawName = String(row?.name ?? parsed.product?.name ?? '').trim() || id;
    if (parsed.deleted && id) {
      deletedItems.push({ id, name: rawName });
      continue;
    }
    if (!parsed.deleted && parsed.product && parsed.product.id && !isSyntheticOrDemoProduct(parsed.product)) {
      activeProducts.push(parsed.product);
    }
  }

  return {
    success: true,
    products: activeProducts,
    totalRows: allRows.length,
    deletedItems
  };
}

/**
 * Strictly READ-ONLY pull of categories from Supabase `kadi_categories`,
 * honoring `isSupabaseEnabled()` unconditionally (zero network calls when OFF).
 */
export async function pullCategoriesFromSupabaseReadOnly(): Promise<Category[]> {
  if (!isSupabaseEnabled()) return [];
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return [];
  try {
    const rows = await fetchCategoriesFromSupabase();
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      nameEn: row.name_en || row.name_fr || row.name,
      ...(row.name_fr ? { nameFr: row.name_fr } : {}),
      ...(row.color ? { color: row.color } : {}),
      ...(row.image_url ? { image: row.image_url } : {})
    }));
  } catch {
    return [];
  }
}

export function mergeCategoriesNonDestructively(
  localCategories: Category[],
  remoteCategories: Category[]
): { merged: Category[]; addedCount: number; updatedCount: number } {
  const byId = new Map<string, Category>();
  for (const cat of localCategories || []) {
    if (cat && cat.id) byId.set(cat.id, cat);
  }
  let addedCount = 0;
  let updatedCount = 0;
  for (const rem of remoteCategories || []) {
    if (!rem || !rem.id || rem.id === 'cat-all') continue;
    const existing = byId.get(rem.id);
    if (!existing) {
      byId.set(rem.id, rem);
      addedCount += 1;
    } else {
      const next: Category = {
        ...existing,
        name: rem.name || existing.name,
        nameEn: rem.nameEn || existing.nameEn,
        ...(rem.nameFr ? { nameFr: rem.nameFr } : {}),
        ...(rem.color ? { color: rem.color } : {}),
        ...(rem.image || existing.image ? { image: rem.image || existing.image } : {}),
        ...(existing.localImagePath ? { localImagePath: existing.localImagePath } : {})
      };
      if (
        next.name !== existing.name ||
        next.nameEn !== existing.nameEn ||
        next.nameFr !== existing.nameFr ||
        next.color !== existing.color ||
        next.image !== existing.image
      ) {
        updatedCount += 1;
      }
      byId.set(rem.id, next);
    }
  }
  return {
    merged: Array.from(byId.values()),
    addedCount,
    updatedCount
  };
}

export interface FirestoreRecoveredSnapshot {
  sourceDocId: string;
  products: Product[];
  orders: Order[];
  customers: Customer[];
  creditTransactions: CreditTransaction[];
  categories: Category[];
  expenses: Expense[];
  supplierInvoices: SupplierInvoice[];
  suppliers: SupplierProfile[];
  remiseBox?: RemiseBoxData;
  settings?: Partial<StoreSettings>;
  shopEarRequests: ShopEarRequest[];
  stockMovements: StockMovement[];
  heldTickets: HeldTicket[];
  currentShift?: Shift;
  shiftsHistory: Shift[];
  emergencySessions: EmergencyOpeningSession[];
  dailyVisitorsByDate?: Record<string, number>;
  securityConfig?: CloudSecurityConfig;
  lastUpdated: number;
}

export interface FirestoreReadOnlyRecoveryResult {
  success: boolean;
  snapshot?: FirestoreRecoveredSnapshot;
  productsCount: number;
  ordersCount: number;
  customersCount: number;
  creditTransactionsCount: number;
  error?: string;
}

function toTimestampMs(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: unknown }).toMillis === 'function') {
    try {
      return Number((val as { toMillis: () => number }).toMillis()) || 0;
    } catch {
      return 0;
    }
  }
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function normalizeFirestoreProductDoc(docId: string, raw: Record<string, unknown>): Product | null {
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : docId;
  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  if (!id || !name) return null;
  const imageUrl =
    typeof raw.imageUrl === 'string' && raw.imageUrl
      ? raw.imageUrl
      : typeof raw.image_url === 'string' && raw.image_url
      ? raw.image_url
      : typeof raw.image === 'string' && raw.image
      ? raw.image
      : '';
  const imageBase64 = typeof raw.imageBase64 === 'string' ? raw.imageBase64 : '';
  const updatedAt = toTimestampMs(raw.updatedAt) || toTimestampMs(raw.updatedAtServer) || 0;
  return {
    ...(raw as unknown as Product),
    id,
    name,
    image: imageUrl || imageBase64 || (raw.image as string) || undefined,
    ...(imageUrl ? { imageUrl, image_url: imageUrl } : {}),
    updatedAt
  };
}

/**
 * Strictly READ-ONLY scan of Firebase Firestore (`kadi_pos/store_<uid>` and `kadi_pos/store` + their `/products` subcollection).
 * Never writes, updates, or deletes any document in Firestore.
 */
export async function fetchBestFirestoreBackupReadOnly(
  explicitUser?: { uid: string } | null
): Promise<FirestoreReadOnlyRecoveryResult> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      success: false,
      productsCount: 0,
      ordersCount: 0,
      customersCount: 0,
      creditTransactionsCount: 0,
      error: 'لا يوجد اتصال بالإنترنت.'
    };
  }

  const user = explicitUser ?? auth.currentUser;
  if (!user) {
    return {
      success: false,
      productsCount: 0,
      ordersCount: 0,
      customersCount: 0,
      creditTransactionsCount: 0,
      error: 'خاصك تدخل أولاً بحساب Google (في قسم الأجهزة والمزامنة) باش نقدر نقلب فـ Firebase.'
    };
  }

  const candidateDocIds = Array.from(
    new Set([`store_${user.uid}`, 'store'])
  );

  let bestSnapshot: FirestoreRecoveredSnapshot | undefined;
  let bestScore = 0;

  for (const docId of candidateDocIds) {
    let storeData: Record<string, unknown> | null = null;
    const subProducts: Product[] = [];

    try {
      const snap = await runWithTimeout(
        getDoc(doc(db, 'kadi_pos', docId)),
        12_000,
        `timeout reading kadi_pos/${docId}`
      );
      if (snap.exists()) {
        storeData = snap.data() as Record<string, unknown>;
      }
    } catch {
      // ignore individual doc permission error so we can still check the other candidate
    }

    try {
      const prodSnap = await runWithTimeout(
        getDocs(collection(db, 'kadi_pos', docId, 'products')),
        15_000,
        `timeout reading kadi_pos/${docId}/products`
      );
      prodSnap.forEach((docSnap) => {
        const normalized = normalizeFirestoreProductDoc(
          docSnap.id,
          docSnap.data() as Record<string, unknown>
        );
        if (normalized && !isSyntheticOrDemoProduct(normalized)) {
          subProducts.push(normalized);
        }
      });
    } catch {
      // ignore subcollection read error
    }

    if (!storeData && subProducts.length === 0) continue;

    const embeddedProducts = Array.isArray(storeData?.products)
      ? (storeData!.products as Product[]).filter(
          (p) => p && p.id && !isSyntheticOrDemoProduct(p)
        )
      : [];

    const { merged: combinedProducts } = mergeRecoveredProductsNonDestructively(
      embeddedProducts,
      subProducts
    );

    const cash =
      storeData?.cash && typeof storeData.cash === 'object'
        ? (storeData.cash as Record<string, unknown>)
        : {};

    const orders = Array.isArray(storeData?.sales) ? (storeData!.sales as Order[]) : [];
    const customers = Array.isArray(storeData?.customers) ? (storeData!.customers as Customer[]) : [];
    const creditTransactions = Array.isArray(storeData?.creditTransactions)
      ? (storeData!.creditTransactions as CreditTransaction[])
      : [];
    const categories = Array.isArray(storeData?.categories) ? (storeData!.categories as Category[]) : [];
    const expenses = Array.isArray(storeData?.expenses) ? (storeData!.expenses as Expense[]) : [];
    const supplierInvoices = Array.isArray(storeData?.supplierInvoices)
      ? (storeData!.supplierInvoices as SupplierInvoice[])
      : [];
    const suppliers = Array.isArray(storeData?.suppliers) ? (storeData!.suppliers as SupplierProfile[]) : [];
    const shopEarRequests = Array.isArray(storeData?.shopEarRequests)
      ? (storeData!.shopEarRequests as ShopEarRequest[])
      : [];
    const stockMovements = Array.isArray(storeData?.stockMovements)
      ? (storeData!.stockMovements as StockMovement[])
      : [];
    const heldTickets = Array.isArray(storeData?.heldTickets)
      ? (storeData!.heldTickets as HeldTicket[])
      : [];
    const shiftsHistory = Array.isArray(cash.shiftsHistory) ? (cash.shiftsHistory as Shift[]) : [];
    const emergencySessions = Array.isArray(cash.emergencySessions)
      ? (cash.emergencySessions as EmergencyOpeningSession[])
      : [];

    const score =
      combinedProducts.length * 10 +
      orders.length * 2 +
      customers.length * 2 +
      creditTransactions.length * 2 +
      categories.length;

    if (score > bestScore) {
      bestScore = score;
      bestSnapshot = {
        sourceDocId: docId,
        products: combinedProducts,
        orders,
        customers,
        creditTransactions,
        categories,
        expenses,
        supplierInvoices,
        suppliers,
        remiseBox:
          storeData?.remiseBox && typeof storeData.remiseBox === 'object'
            ? (storeData.remiseBox as RemiseBoxData)
            : undefined,
        settings:
          storeData?.settings && typeof storeData.settings === 'object'
            ? (storeData.settings as Partial<StoreSettings>)
            : undefined,
        shopEarRequests,
        stockMovements,
        heldTickets,
        currentShift:
          cash.currentShift && typeof cash.currentShift === 'object'
            ? (cash.currentShift as Shift)
            : undefined,
        shiftsHistory,
        emergencySessions,
        dailyVisitorsByDate:
          cash.dailyVisitorsByDate && typeof cash.dailyVisitorsByDate === 'object'
            ? (cash.dailyVisitorsByDate as Record<string, number>)
            : undefined,
        securityConfig:
          storeData?.securityConfig && typeof storeData.securityConfig === 'object'
            ? (storeData.securityConfig as CloudSecurityConfig)
            : undefined,
        lastUpdated: toTimestampMs(storeData?.lastUpdated)
      };
    }
  }

  if (!bestSnapshot) {
    return {
      success: false,
      productsCount: 0,
      ordersCount: 0,
      customersCount: 0,
      creditTransactionsCount: 0,
      error: 'ما لقيناش بيانات محفوظة فـ Firebase Firestore بهاد الحساب (store أو store_<uid>).'
    };
  }

  return {
    success: true,
    snapshot: bestSnapshot,
    productsCount: bestSnapshot.products.length,
    ordersCount: bestSnapshot.orders.length,
    customersCount: bestSnapshot.customers.length,
    creditTransactionsCount: bestSnapshot.creditTransactions.length
  };
}
