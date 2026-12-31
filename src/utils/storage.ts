/**
 * High-Capacity IndexedDB Storage Engine for Kadi POS
 * Unlimited offline client storage capacity for 2,000+ to 50,000+ products,
 * high-res camera photos, stock movements, and receipts.
 */

import { getCanonicalCloudinaryUrl, resolveProductImageUrl } from './productImages';
import {
  compressImageDataUrl,
  estimateDataUrlBytes,
  fetchAndCompressImageToDataUrl,
  MAX_PRODUCT_IMAGE_BYTES,
  MAX_PRODUCT_IMAGE_DIM
} from './imageUtils';
import {
  clearProductsDB,
  computeDiffIdsToDelete,
  getProductImageRecordFromProductsDB,
  getProductImageStoreKey,
  getProductsDB,
  getProductsDBMeta,
  getUrlImageStoreKey,
  loadAllProductsFromProductsDB,
  loadDeletedProductSnapshotsFromKadiDB,
  loadImageVaultFromProductsDB,
  loadLegacyProductsDBSnapshot,
  mergeProductListsNonDestructively,
  PRODUCTS_DB_META_KEYS,
  PRODUCTS_DB_STORES,
  putProductImageRecordInProductsDB,
  recordDeletedProductSnapshotInKadiDB,
  saveAllProductsToProductsDB,
  saveImageVaultToProductsDB,
  setProductsDBMeta
} from './productsDb';
import {
  isSyntheticOrDemoProduct,
  isProductDeletedByTombstones,
  mergeProductTombstones,
  type MinimalDeletedProductTombstoneMap
} from './defaultProductsCleanup';
import {
  Product,
  Category,
  Order,
  Customer,
  Shift,
  StockMovement,
  StoreSettings,
  Branch,
  BranchTransfer,
  HeldTicket,
  CartItem,
  OfflineSaleQueueItem,
  Expense,
  RemoteOrder,
  DeliveryZone,
  CpuQuarterRecord,
  SupplierInvoice,
  CreditTransaction
} from '../types';

const DB_NAME = 'kadi_pos_indexed_db';
const DB_VERSION = 7;

export const STORES = {
  PRODUCTS: 'products',
  CATEGORIES: 'categories',
  ORDERS: 'orders',
  OFFLINE_SALES_QUEUE: 'offline_sales_queue',
  STOCK_MOVEMENTS: 'stock_movements',
  CUSTOMERS: 'customers',
  CREDIT_TRANSACTIONS: 'credit_transactions',
  SHIFTS_HISTORY: 'shifts_history',
  BRANCHES: 'branches',
  BRANCH_TRANSFERS: 'branch_transfers',
  EXPENSES: 'expenses',
  REMOTE_ORDERS: 'remote_orders',
  DELIVERY_ZONES: 'delivery_zones',
  CPU_RECORDS: 'cpu_records',
  SUPPLIER_INVOICES: 'supplier_invoices',
  KEYVAL: 'keyval'
} as const;

let dbPromise: Promise<IDBDatabase> | null = null;

export function getDB(): Promise<IDBDatabase> {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return Promise.reject(new Error('IndexedDB is not supported in this environment'));
  }

  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        const listStores = [
          STORES.PRODUCTS,
          STORES.CATEGORIES,
          STORES.ORDERS,
          STORES.OFFLINE_SALES_QUEUE,
          STORES.STOCK_MOVEMENTS,
          STORES.CUSTOMERS,
          STORES.CREDIT_TRANSACTIONS,
          STORES.SHIFTS_HISTORY,
          STORES.BRANCHES,
          STORES.BRANCH_TRANSFERS,
          STORES.EXPENSES,
          STORES.REMOTE_ORDERS,
          STORES.DELIVERY_ZONES,
          STORES.CPU_RECORDS,
          STORES.SUPPLIER_INVOICES
        ];

        listStores.forEach((storeName) => {
          if (!db.objectStoreNames.contains(storeName)) {
            db.createObjectStore(storeName, { keyPath: 'id' });
          }
        });

        if (!db.objectStoreNames.contains(STORES.KEYVAL)) {
          db.createObjectStore(STORES.KEYVAL);
        }
      };

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = () => {
        console.error('IndexedDB open error:', request.error);
        reject(request.error);
      };
    });
  }

  return dbPromise;
}

const storeWriteQueues = new Map<string, Promise<boolean>>();

/**
 * Save array of entities with 'id' to an object store atomically (diff delete + put in 1 transaction),
 * strictly serialized per storeName so rapid consecutive writes never overwrite newer state
 * and never wipe the store with clear() before writes complete.
 */
export function saveList<T extends { id: string }>(
  storeName: string,
  items: T[]
): Promise<boolean> {
  const snapshot = Array.isArray(items)
    ? items.filter((it): it is T => Boolean(it && typeof it === 'object' && typeof it.id === 'string' && it.id))
    : [];
  const prev = storeWriteQueues.get(storeName) ?? Promise.resolve(true);
  const run = prev
    .catch(() => true)
    .then(async () => {
      try {
        const db = await getDB();
        return await new Promise<boolean>((resolve, reject) => {
          const transaction = db.transaction([storeName], 'readwrite');
          const store = transaction.objectStore(storeName);

          const keysReq = store.getAllKeys();
          keysReq.onsuccess = () => {
            const existingKeys = Array.isArray(keysReq.result)
              ? keysReq.result.map((k) => String(k))
              : [];
            const idsToDelete = computeDiffIdsToDelete(existingKeys, snapshot);
            for (const staleId of idsToDelete) {
              store.delete(staleId);
            }
            for (const item of snapshot) {
              store.put(item);
            }
          };

          transaction.oncomplete = () => resolve(true);
          transaction.onerror = () => {
            console.error(`Error saving to store ${storeName}:`, transaction.error);
            reject(transaction.error);
          };
          transaction.onabort = () => reject(transaction.error || new Error('Transaction aborted'));
        });
      } catch (err) {
        console.warn(`IndexedDB saveList failed for ${storeName}:`, err);
        return false;
      }
    });
  storeWriteQueues.set(storeName, run);
  return run;
}

/**
 * Load all items from an entity object store
 */
export async function loadList<T>(storeName: string): Promise<T[] | null> {
  try {
    const db = await getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([storeName], 'readonly');
      const store = transaction.objectStore(storeName);
      const request = store.getAll();

      request.onsuccess = () => {
        const raw = request.result;
        const results = Array.isArray(raw)
          ? (raw.filter((item) => item !== null && typeof item === 'object') as T[])
          : [];
        if (results.length > 0) {
          resolve(results);
        } else {
          resolve(null);
        }
      };

      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.warn(`IndexedDB loadList failed for ${storeName}:`, err);
    return null;
  }
}

/**
 * Set a key-value pair in the KEYVAL store
 */
export async function setKeyVal<T>(key: string, value: T): Promise<boolean> {
  try {
    const db = await getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORES.KEYVAL], 'readwrite');
      const store = transaction.objectStore(STORES.KEYVAL);
      const request = store.put(value, key);

      request.onsuccess = () => resolve(true);
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.warn(`IndexedDB setKeyVal failed for ${key}:`, err);
    return false;
  }
}

/**
 * Get a key-value pair from the KEYVAL store
 */
export async function getKeyVal<T>(key: string): Promise<T | null> {
  try {
    const db = await getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORES.KEYVAL], 'readonly');
      const store = transaction.objectStore(STORES.KEYVAL);
      const request = store.get(key);

      request.onsuccess = () => {
        if (request.result !== undefined) {
          resolve(request.result as T);
        } else {
          resolve(null);
        }
      };

      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.warn(`IndexedDB getKeyVal failed for ${key}:`, err);
    return null;
  }
}

/**
 * Safe localStorage setter that never crashes if quota is exceeded
 */
export function safeLocalStorageSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch (e) {
    // QuotaExceededError is expected on large catalogs; IndexedDB acts as the authoritative store
  }
}

/**
 * Safe localStorage getter
 */
export function safeLocalStorageGet<T>(key: string, fallback: T): T {
  try {
    const item = localStorage.getItem(key);
    if (!item) return fallback;
    const parsed = JSON.parse(item);
    if (parsed === null || parsed === undefined) return fallback;
    if (Array.isArray(fallback)) {
      return (Array.isArray(parsed) ? parsed : fallback) as T;
    }
    if (typeof fallback === 'object' && fallback !== null) {
      return (typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : fallback) as T;
    }
    return parsed as T;
  } catch {
    return fallback;
  }
}

/**
 * Migrate legacy localStorage data into IndexedDB on first load
 */
export async function migrateFromLocalStorage(): Promise<boolean> {
  try {
    await getDB();
    const existingProducts = await loadProductsFromIndexedDB();

    // If products already exist in productsDB, migration is complete
    if (existingProducts && existingProducts.length > 0) {
      return true;
    }

    // Attempt migration from legacy localStorage keys into productsDB
    const lsProducts = safeLocalStorageGet<Product[]>('kadi_pos_products_v3', []);
    if (lsProducts.length > 0) {
      await saveAllProductsToProductsDB(lsProducts);
    }

    const lsCategories = safeLocalStorageGet<Category[]>('kadi_pos_categories_v3', []);
    if (lsCategories.length > 0) {
      await saveList(STORES.CATEGORIES, lsCategories);
    }

    const lsOrders = safeLocalStorageGet<Order[]>('kadi_pos_orders', []);
    if (lsOrders.length > 0) {
      await saveList(STORES.ORDERS, lsOrders);
    }

    const lsCustomers = safeLocalStorageGet<Customer[]>('kadi_pos_customers', []);
    if (lsCustomers.length > 0) {
      await saveList(STORES.CUSTOMERS, lsCustomers);
    }

    const lsCreditTxs = safeLocalStorageGet<CreditTransaction[]>('kadi_pos_credit_transactions_v1', []);
    if (lsCreditTxs.length > 0) {
      await saveList(STORES.CREDIT_TRANSACTIONS, lsCreditTxs);
    }

    const lsMovements = safeLocalStorageGet<StockMovement[]>('kadi_pos_stock_movements_v3', []);
    if (lsMovements.length > 0) {
      await saveList(STORES.STOCK_MOVEMENTS, lsMovements);
    }

    const lsBranches = safeLocalStorageGet<Branch[]>('kadi_pos_branches_v1', []);
    if (lsBranches.length > 0) {
      await saveList(STORES.BRANCHES, lsBranches);
    }

    const lsTransfers = safeLocalStorageGet<BranchTransfer[]>('kadi_pos_branch_transfers', []);
    if (lsTransfers.length > 0) {
      await saveList(STORES.BRANCH_TRANSFERS, lsTransfers);
    }

    const lsSettings = safeLocalStorageGet<StoreSettings | null>('kadi_pos_settings_v3', null);
    if (lsSettings) {
      await setKeyVal('settings', lsSettings);
    }

    const lsCurrentShift = safeLocalStorageGet<Shift | null>('kadi_pos_current_shift', null);
    if (lsCurrentShift) {
      await setKeyVal('current_shift', lsCurrentShift);
    }

    const lsShiftsHistory = safeLocalStorageGet<Shift[]>('kadi_pos_shifts_history', []);
    if (lsShiftsHistory.length > 0) {
      await saveList(STORES.SHIFTS_HISTORY, lsShiftsHistory);
    }

    const lsHeld = safeLocalStorageGet<HeldTicket[]>('kadi_pos_held_tickets', []);
    if (lsHeld.length > 0) {
      await setKeyVal('held_tickets', lsHeld);
    }

    const lsCart = safeLocalStorageGet<CartItem[]>('kadi_pos_cart', []);
    if (lsCart.length > 0) {
      await setKeyVal('cart', lsCart);
    }

    return true;
  } catch (err) {
    console.warn('Migration from localStorage to IndexedDB encountered an error:', err);
    return false;
  }
}

/**
 * Get storage estimate (available in modern browsers)
 */
export async function getStorageEstimate(): Promise<{
  quotaMB: number;
  usageMB: number;
  percentage: number;
}> {
  if (navigator.storage && navigator.storage.estimate) {
    try {
      const estimate = await navigator.storage.estimate();
      const quotaMB = estimate.quota ? Math.round(estimate.quota / (1024 * 1024)) : 0;
      const usageMB = estimate.usage ? Number((estimate.usage / (1024 * 1024)).toFixed(2)) : 0;
      const percentage = quotaMB > 0 ? Number(((usageMB / quotaMB) * 100).toFixed(1)) : 0;
      return { quotaMB, usageMB, percentage };
    } catch {
      return { quotaMB: 1024, usageMB: 5, percentage: 0.5 };
    }
  }
  return { quotaMB: 1024, usageMB: 5, percentage: 0.5 };
}

/**
 * Clear all data in IndexedDB
 */
export async function clearIndexedDB(): Promise<boolean> {
  try {
    await clearProductsDB();
    const db = await getDB();
    const storeNames = Array.from(db.objectStoreNames);
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeNames, 'readwrite');
      storeNames.forEach((name) => {
        transaction.objectStore(name).clear();
      });

      transaction.oncomplete = () => {
        localStorage.clear();
        resolve(true);
      };
      transaction.onerror = () => reject(transaction.error);
    });
  } catch (err) {
    console.error('Failed to clear IndexedDB:', err);
    return false;
  }
}

export async function saveProductsToIndexedDB(products: Product[]): Promise<boolean> {
  return saveAllProductsToProductsDB(products);
}

export async function loadProductsFromIndexedDB(): Promise<Product[] | null> {
  const fromProductsDb = await loadAllProductsFromProductsDB();
  if (fromProductsDb !== null) {
    return fromProductsDb;
  }
  const legacyRows = await loadList<Product>(STORES.PRODUCTS);
  if (legacyRows && legacyRows.length > 0) {
    await saveAllProductsToProductsDB(legacyRows);
    return legacyRows;
  }
  return null;
}

/**
 * Migrates any legacy products & product images from old IndexedDB (`kadi_pos_indexed_db`)
 * and legacy localStorage (`kadi_pos_products_v3` / `localCloudBackup`) into dedicated `productsDB`.
 * Runs safely once and preserves all existing items and inline compressed images.
 */
function readLocalDeletedProductTombstonesSafe(): MinimalDeletedProductTombstoneMap {
  try {
    if (typeof localStorage === 'undefined') return { byId: {}, byBarcode: {} };
    const raw = localStorage.getItem('kadi_pos_deleted_products_v1');
    if (!raw) return { byId: {}, byBarcode: {} };
    const parsed = JSON.parse(raw) as Partial<MinimalDeletedProductTombstoneMap>;
    const byId: Record<string, number> = {};
    const byBarcode: Record<string, number> = {};
    if (parsed.byId && typeof parsed.byId === 'object') {
      Object.entries(parsed.byId).forEach(([k, v]) => {
        if (typeof v === 'number' && v > 0) byId[k] = v;
      });
    }
    if (parsed.byBarcode && typeof parsed.byBarcode === 'object') {
      Object.entries(parsed.byBarcode).forEach(([k, v]) => {
        if (typeof v === 'number' && v > 0) byBarcode[k] = v;
      });
    }
    return { byId, byBarcode };
  } catch {
    return { byId: {}, byBarcode: {} };
  }
}

export async function migrateLegacyProductsIntoProductsDB(params?: {
  legacyBackupProducts?: Product[];
}): Promise<{ products: Product[] | null; vault: ProductImagesVault; migratedNow: boolean }> {
  const alreadyMigrated = await getProductsDBMeta<boolean>(
    PRODUCTS_DB_META_KEYS.MIGRATED_KADI_DB_V1
  );
  const currentVault = await loadProductImagesVault();

  if (alreadyMigrated) {
    const existing = await loadAllProductsFromProductsDB();
    return {
      products: existing,
      vault: currentVault,
      migratedNow: false
    };
  }

  const [productsDbRows, legacyIdbRows, priorProductsDbSnapshot, kadiDeletedSnapshots] =
    await Promise.all([
      loadAllProductsFromProductsDB(),
      loadList<Product>(STORES.PRODUCTS),
      loadLegacyProductsDBSnapshot(),
      loadDeletedProductSnapshotsFromKadiDB()
    ]);

  const combinedTombstones = mergeProductTombstones(
    readLocalDeletedProductTombstonesSafe(),
    kadiDeletedSnapshots
  );

  let mergedVault: ProductImagesVault = { ...currentVault };
  if (priorProductsDbSnapshot.vault && Object.keys(priorProductsDbSnapshot.vault).length > 0) {
    for (const [prodId, entry] of Object.entries(priorProductsDbSnapshot.vault)) {
      const existing = mergedVault[prodId];
      if (!existing || (entry.updatedAt || 0) > (existing.updatedAt || 0)) {
        mergedVault[prodId] = entry;
      }
    }
    await saveImageVaultToProductsDB(mergedVault);
    primeProductImageMemoryCache(mergedVault);
  }

  let lsLegacyProducts: Product[] = [];
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem('kadi_pos_products_v3');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          lsLegacyProducts = parsed.filter(
            (p): p is Product => Boolean(p && typeof p === 'object' && typeof p.id === 'string' && p.id)
          );
        }
      }
    }
  } catch {
    lsLegacyProducts = [];
  }

  const backupLegacyProducts = Array.isArray(params?.legacyBackupProducts)
    ? params.legacyBackupProducts.filter(
        (p): p is Product => Boolean(p && typeof p === 'object' && typeof p.id === 'string' && p.id)
      )
    : [];

  let combined: Product[] = Array.isArray(productsDbRows) ? [...productsDbRows] : [];
  if (priorProductsDbSnapshot.products.length > 0) {
    combined = mergeProductListsNonDestructively(combined, priorProductsDbSnapshot.products);
  }
  if (legacyIdbRows && legacyIdbRows.length > 0) {
    combined = mergeProductListsNonDestructively(combined, legacyIdbRows);
  }
  if (lsLegacyProducts.length > 0) {
    combined = mergeProductListsNonDestructively(combined, lsLegacyProducts);
  }
  if (combined.length === 0 && backupLegacyProducts.length > 0) {
    combined = mergeProductListsNonDestructively(combined, backupLegacyProducts);
  }

  const filteredCombined: Product[] = [];
  for (const prod of combined) {
    if (isSyntheticOrDemoProduct(prod)) {
      void recordDeletedProductSnapshotInKadiDB(prod, Date.now());
      continue;
    }
    if (isProductDeletedByTombstones(prod, combinedTombstones)) {
      continue;
    }
    filteredCombined.push(prod);
  }

  const hydratedCombined = hydrateProductsWithImageVault(filteredCombined, mergedVault);

  if (hydratedCombined.length > 0 || productsDbRows !== null) {
    const savedOk = await saveAllProductsToProductsDB(hydratedCombined);
    if (savedOk) {
      await setProductsDBMeta(PRODUCTS_DB_META_KEYS.MIGRATED_V1, true);
      await setProductsDBMeta(PRODUCTS_DB_META_KEYS.MIGRATED_KADI_DB_V1, true);
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem('kadi_pos_products_v3');
        }
      } catch {
        // ignore
      }
    }
    return {
      products: hydratedCombined,
      vault: mergedVault,
      migratedNow: true
    };
  }

  // Nothing existed anywhere (brand-new device)
  await setProductsDBMeta(PRODUCTS_DB_META_KEYS.MIGRATED_V1, true);
  await setProductsDBMeta(PRODUCTS_DB_META_KEYS.MIGRATED_KADI_DB_V1, true);
  return {
    products: null,
    vault: mergedVault,
    migratedNow: true
  };
}

export async function saveOrdersToIndexedDB(orders: Order[]): Promise<boolean> {
  return saveList(STORES.ORDERS, orders);
}

export async function loadOrdersFromIndexedDB(): Promise<Order[] | null> {
  const rows = await loadList<Order>(STORES.ORDERS);
  if (!rows) return null;
  return rows.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

export async function enqueueOfflineSale(item: OfflineSaleQueueItem): Promise<boolean> {
  try {
    const db = await getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORES.OFFLINE_SALES_QUEUE], 'readwrite');
      const store = transaction.objectStore(STORES.OFFLINE_SALES_QUEUE);
      store.put(item);
      transaction.oncomplete = () => resolve(true);
      transaction.onerror = () => reject(transaction.error);
    });
  } catch (err) {
    console.warn('IndexedDB enqueueOfflineSale failed:', err);
    return false;
  }
}

export async function loadOfflineSalesQueue(): Promise<OfflineSaleQueueItem[]> {
  const rows = await loadList<OfflineSaleQueueItem>(STORES.OFFLINE_SALES_QUEUE);
  if (!rows) return [];
  return rows.sort((a, b) => new Date(b.queuedAt).getTime() - new Date(a.queuedAt).getTime());
}

export async function saveOfflineSalesQueue(items: OfflineSaleQueueItem[]): Promise<boolean> {
  return saveList(STORES.OFFLINE_SALES_QUEUE, items);
}

export async function removeOfflineSaleFromQueue(orderId: string): Promise<boolean> {
  try {
    const db = await getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORES.OFFLINE_SALES_QUEUE], 'readwrite');
      const store = transaction.objectStore(STORES.OFFLINE_SALES_QUEUE);
      store.delete(orderId);
      transaction.oncomplete = () => resolve(true);
      transaction.onerror = () => reject(transaction.error);
    });
  } catch (err) {
    console.warn('IndexedDB removeOfflineSaleFromQueue failed:', err);
    return false;
  }
}

export async function clearOfflineSalesQueue(): Promise<boolean> {
  return saveList<OfflineSaleQueueItem>(STORES.OFFLINE_SALES_QUEUE, []);
}

export async function saveExpensesToIndexedDB(expenses: Expense[]): Promise<boolean> {
  return saveList(STORES.EXPENSES, expenses);
}

export async function loadExpensesFromIndexedDB(): Promise<Expense[] | null> {
  const rows = await loadList<Expense>(STORES.EXPENSES);
  if (!rows) return null;
  return rows.sort(
    (a, b) =>
      String(b.date || '').localeCompare(String(a.date || '')) ||
      String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
  );
}

export async function saveRemoteOrdersToIndexedDB(orders: RemoteOrder[]): Promise<boolean> {
  return saveList(STORES.REMOTE_ORDERS, orders);
}

export async function loadRemoteOrdersFromIndexedDB(): Promise<RemoteOrder[] | null> {
  const rows = await loadList<RemoteOrder>(STORES.REMOTE_ORDERS);
  if (!rows) return null;
  return rows.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
}

export async function saveDeliveryZonesToIndexedDB(zones: DeliveryZone[]): Promise<boolean> {
  return saveList(STORES.DELIVERY_ZONES, zones);
}

export async function loadDeliveryZonesFromIndexedDB(): Promise<DeliveryZone[] | null> {
  return loadList<DeliveryZone>(STORES.DELIVERY_ZONES);
}

export async function saveCpuRecordsToIndexedDB(records: CpuQuarterRecord[]): Promise<boolean> {
  return saveList(STORES.CPU_RECORDS, records);
}

export async function loadCpuRecordsFromIndexedDB(): Promise<CpuQuarterRecord[] | null> {
  const rows = await loadList<CpuQuarterRecord>(STORES.CPU_RECORDS);
  if (!rows) return null;
  return rows.sort(
    (a, b) =>
      (Number(b.year) || 0) - (Number(a.year) || 0) ||
      String(b.quarter || '').localeCompare(String(a.quarter || ''))
  );
}

export async function saveSupplierInvoicesToIndexedDB(invoices: SupplierInvoice[]): Promise<boolean> {
  return saveList(STORES.SUPPLIER_INVOICES, invoices);
}

export async function loadSupplierInvoicesFromIndexedDB(): Promise<SupplierInvoice[] | null> {
  const rows = await loadList<SupplierInvoice>(STORES.SUPPLIER_INVOICES);
  if (!rows) return null;
  return rows.sort(
    (a, b) =>
      String(b.date || '').localeCompare(String(a.date || '')) ||
      String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
  );
}

export async function saveCustomersToIndexedDB(customers: Customer[]): Promise<boolean> {
  return saveList(STORES.CUSTOMERS, customers);
}

export async function loadCustomersFromIndexedDB(): Promise<Customer[] | null> {
  return loadList<Customer>(STORES.CUSTOMERS);
}

export async function saveCreditTransactionsToIndexedDB(
  txs: CreditTransaction[]
): Promise<boolean> {
  return saveList(STORES.CREDIT_TRANSACTIONS, txs);
}

export async function loadCreditTransactionsFromIndexedDB(): Promise<CreditTransaction[] | null> {
  const rows = await loadList<CreditTransaction>(STORES.CREDIT_TRANSACTIONS);
  if (!rows) return null;
  return rows.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

export async function saveStockMovementsToIndexedDB(movements: StockMovement[]): Promise<boolean> {
  return saveList(STORES.STOCK_MOVEMENTS, movements);
}

export async function loadStockMovementsFromIndexedDB(): Promise<StockMovement[] | null> {
  const rows = await loadList<StockMovement>(STORES.STOCK_MOVEMENTS);
  if (!rows) return null;
  return rows.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

export interface SavedCompressedOcrScan {
  id: string;
  createdAt: string;
  supplierName: string;
  invoiceNumber?: string;
  date: string;
  totalAmount: number;
  itemsCount: number;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
  imageDataUrl: string;
  thumbnailDataUrl: string;
  extractedTextPreview?: string;
}

const OCR_SCANS_KEYVAL_KEY = 'kadi_ocr_compressed_scans_v1';
const MAX_SAVED_OCR_SCANS = 40;

export async function loadCompressedOcrScansFromIndexedDB(): Promise<SavedCompressedOcrScan[]> {
  try {
    const existing = await getKeyVal<SavedCompressedOcrScan[]>(OCR_SCANS_KEYVAL_KEY);
    if (!Array.isArray(existing)) return [];
    return existing.filter(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.imageDataUrl === 'string'
    );
  } catch {
    return [];
  }
}

export async function saveCompressedOcrScanToIndexedDB(
  scan: SavedCompressedOcrScan
): Promise<SavedCompressedOcrScan[]> {
  const existing = await loadCompressedOcrScansFromIndexedDB();
  const next = [scan, ...existing.filter((item) => item.id !== scan.id)].slice(
    0,
    MAX_SAVED_OCR_SCANS
  );
  await setKeyVal(OCR_SCANS_KEYVAL_KEY, next);
  return next;
}

export async function deleteCompressedOcrScanFromIndexedDB(
  id: string
): Promise<SavedCompressedOcrScan[]> {
  const existing = await loadCompressedOcrScansFromIndexedDB();
  const next = existing.filter((item) => item.id !== id);
  await setKeyVal(OCR_SCANS_KEYVAL_KEY, next);
  return next;
}

export async function pruneOldCompressedOcrScans(
  keepLatest: number = 10
): Promise<SavedCompressedOcrScan[]> {
  const existing = await loadCompressedOcrScansFromIndexedDB();
  const next = existing.slice(0, Math.max(0, keepLatest));
  await setKeyVal(OCR_SCANS_KEYVAL_KEY, next);
  return next;
}

export async function saveAllCompressedOcrScansToIndexedDB(
  scans: SavedCompressedOcrScan[]
): Promise<boolean> {
  if (!Array.isArray(scans)) return false;
  const cleaned = scans
    .filter(
      (item): item is SavedCompressedOcrScan =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.imageDataUrl === 'string'
    )
    .slice(0, MAX_SAVED_OCR_SCANS);
  return setKeyVal(OCR_SCANS_KEYVAL_KEY, cleaned);
}

export async function saveShiftsHistoryToIndexedDB(shifts: Shift[]): Promise<boolean> {
  return saveList(STORES.SHIFTS_HISTORY, shifts);
}

const SUPPLIERS_KEYVAL_KEY = 'kadi_pos_suppliers_v1';
const CATEGORIES_KEYVAL_KEY = 'kadi_pos_categories_v3';

export async function saveSuppliersToIndexedDB<T>(suppliers: T[]): Promise<boolean> {
  return setKeyVal(SUPPLIERS_KEYVAL_KEY, suppliers);
}

export async function loadSuppliersFromIndexedDB<T>(): Promise<T[] | null> {
  const data = await getKeyVal<T[]>(SUPPLIERS_KEYVAL_KEY);
  return Array.isArray(data) ? data : null;
}

export async function saveCategoriesToIndexedDB(categories: Category[]): Promise<boolean> {
  return saveList(STORES.CATEGORIES, categories);
}

export async function loadCategoriesFromIndexedDB(): Promise<Category[] | null> {
  const rows = await loadList<Category>(STORES.CATEGORIES);
  if (rows && rows.length > 0) return rows;
  const fallback = await getKeyVal<Category[]>(CATEGORIES_KEYVAL_KEY);
  return Array.isArray(fallback) && fallback.length > 0 ? fallback : null;
}

const LOCAL_SNAPSHOT_IDB_KEY = 'kadi_pos_local_snapshot_idb_v1';
const LOCAL_SNAPSHOT_AT_IDB_KEY = 'kadi_pos_local_snapshot_at_idb_v1';
const CLOUD_BACKUP_IDB_KEY = 'kadi_pos_cloud_backup_idb_v1';

export interface PersistentStorageStatus {
  supported: boolean;
  persisted: boolean;
  usageMB?: number;
  quotaMB?: number;
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
      const persisted = await navigator.storage.persisted?.();
      if (persisted) return true;
      return await navigator.storage.persist();
    }
  } catch {
    // ignore unsupported environments
  }
  return false;
}

export async function getPersistentStorageStatus(): Promise<PersistentStorageStatus> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage) {
      return { supported: false, persisted: false };
    }
    const persisted = navigator.storage.persisted
      ? Boolean(await navigator.storage.persisted())
      : false;
    let usageMB: number | undefined;
    let quotaMB: number | undefined;
    if (navigator.storage.estimate) {
      const est = await navigator.storage.estimate();
      if (typeof est.usage === 'number') {
        usageMB = Number((est.usage / (1024 * 1024)).toFixed(2));
      }
      if (typeof est.quota === 'number') {
        quotaMB = Number((est.quota / (1024 * 1024)).toFixed(0));
      }
    }
    return {
      supported: Boolean(navigator.storage.persist),
      persisted,
      usageMB,
      quotaMB
    };
  } catch {
    return { supported: false, persisted: false };
  }
}

const SETTINGS_IDB_KEY = 'kadi_pos_settings_idb_v3';
const USERS_IDB_KEY = 'kadi_pos_users_idb_v3';
const CURRENT_SHIFT_IDB_KEY = 'kadi_pos_current_shift_idb_v1';

export async function saveSettingsToIndexedDB(settings: StoreSettings): Promise<boolean> {
  try {
    return await setKeyVal(SETTINGS_IDB_KEY, settings);
  } catch {
    return false;
  }
}

export async function loadSettingsFromIndexedDB(): Promise<StoreSettings | null> {
  try {
    const val = await getKeyVal<StoreSettings>(SETTINGS_IDB_KEY);
    return val && typeof val === 'object' ? val : null;
  } catch {
    return null;
  }
}

export async function saveUsersToIndexedDB<T>(users: T[]): Promise<boolean> {
  try {
    return await setKeyVal(USERS_IDB_KEY, users);
  } catch {
    return false;
  }
}

export async function loadUsersFromIndexedDB<T>(): Promise<T[] | null> {
  try {
    const val = await getKeyVal<T[]>(USERS_IDB_KEY);
    return Array.isArray(val) && val.length > 0 ? val : null;
  } catch {
    return null;
  }
}

export async function saveCurrentShiftToIndexedDB(shift: Shift): Promise<boolean> {
  try {
    return await setKeyVal(CURRENT_SHIFT_IDB_KEY, shift);
  } catch {
    return false;
  }
}

export async function loadCurrentShiftFromIndexedDB(): Promise<Shift | null> {
  try {
    const val = await getKeyVal<Shift>(CURRENT_SHIFT_IDB_KEY);
    return val && typeof val === 'object' && typeof val.id === 'string' ? val : null;
  } catch {
    return null;
  }
}

export async function saveLocalSnapshotToIDB(
  snapshotObj: unknown,
  timestampIso: string
): Promise<boolean> {
  try {
    const raw = typeof snapshotObj === 'string' ? snapshotObj : JSON.stringify(snapshotObj);
    const okData = await setKeyVal(LOCAL_SNAPSHOT_IDB_KEY, raw);
    const okAt = await setKeyVal(LOCAL_SNAPSHOT_AT_IDB_KEY, timestampIso);
    return okData && okAt;
  } catch {
    return false;
  }
}

export async function loadLocalSnapshotFromIDB(): Promise<{
  raw: string | null;
  timestamp: string | null;
}> {
  try {
    const rawVal = await getKeyVal<unknown>(LOCAL_SNAPSHOT_IDB_KEY);
    const tsVal = await getKeyVal<string>(LOCAL_SNAPSHOT_AT_IDB_KEY);
    const raw =
      typeof rawVal === 'string'
        ? rawVal
        : rawVal && typeof rawVal === 'object'
        ? JSON.stringify(rawVal)
        : null;
    return {
      raw,
      timestamp: typeof tsVal === 'string' ? tsVal : null
    };
  } catch {
    return { raw: null, timestamp: null };
  }
}

export async function saveCloudBackupToIDB(payload: unknown): Promise<boolean> {
  try {
    return await setKeyVal(CLOUD_BACKUP_IDB_KEY, payload);
  } catch {
    return false;
  }
}

export async function loadCloudBackupFromIDB<T>(): Promise<T | null> {
  try {
    return await getKeyVal<T>(CLOUD_BACKUP_IDB_KEY);
  } catch {
    return null;
  }
}

// ======================================================
// Dedicated Per-Product Image Vault (IndexedDB KEYVAL)
// Keeps every product's image strictly bound to its unique product.id,
// protects local/camera photos from being stripped by Firestore compaction
// or initial mount races, and honors intentional removal timestamps.
// ======================================================

export interface ProductImageVaultEntry {
  image?: string;
  sourceUrl?: string;
  imageProduct?: string;
  imageUsage?: string;
  additionalImages?: string[];
  updatedAt: number;
  deletedAt?: number;
}

export type ProductImagesVault = Record<string, ProductImageVaultEntry>;

const PRODUCT_IMAGES_VAULT_KEY = 'kadi_pos_product_images_vault_v1';
const PRODUCT_IMAGE_URL_CACHE_PREFIX = 'kadi_pos_img_url_v1:';

const memoryProductImagesById = new Map<string, string>();
const memoryProductImageSourceUrl = new Map<string, string>();
const memoryImagesByUrl = new Map<string, string>();
let vaultWriteQueue: Promise<boolean> = Promise.resolve(true);

function isInlineDataImage(src?: string | null): boolean {
  return typeof src === 'string' && src.trim().startsWith('data:image/');
}

function isRemoteHttpImage(src?: string | null): boolean {
  return typeof src === 'string' && /^https?:\/\//i.test(src.trim());
}

function getUrlCacheKey(url: string): string {
  return `${PRODUCT_IMAGE_URL_CACHE_PREFIX}${url.trim()}`;
}

function isSameRemoteImageSource(a?: string | null, b?: string | null): boolean {
  const cleanA = resolveProductImageUrl(a);
  const cleanB = resolveProductImageUrl(b);
  if (!cleanA || !cleanB) return false;
  if (cleanA === cleanB) return true;
  return getCanonicalCloudinaryUrl(cleanA) === getCanonicalCloudinaryUrl(cleanB);
}

function setMemoryUrlCache(url: string, dataUrl: string): void {
  const clean = resolveProductImageUrl(url);
  if (!clean || !isInlineDataImage(dataUrl)) return;
  memoryImagesByUrl.set(clean, dataUrl);
  const canonical = getCanonicalCloudinaryUrl(clean);
  if (canonical && canonical !== clean) {
    memoryImagesByUrl.set(canonical, dataUrl);
  }
}

function getMemoryUrlCache(url: string): string | undefined {
  const clean = resolveProductImageUrl(url);
  if (!clean) return undefined;
  const exact = memoryImagesByUrl.get(clean);
  if (exact && isInlineDataImage(exact)) return exact;
  const canonical = getCanonicalCloudinaryUrl(clean);
  if (canonical && canonical !== clean) {
    const canonHit = memoryImagesByUrl.get(canonical);
    if (canonHit && isInlineDataImage(canonHit)) return canonHit;
  }
  return undefined;
}

export function primeProductImageMemoryCache(vault: ProductImagesVault): void {
  for (const [productId, entry] of Object.entries(vault)) {
    if (!productId || !entry) continue;
    if (entry.deletedAt && (!entry.updatedAt || entry.deletedAt >= entry.updatedAt)) {
      memoryProductImagesById.delete(productId);
      memoryProductImageSourceUrl.delete(productId);
      continue;
    }
    const img = resolveProductImageUrl(entry.image);
    if (entry.sourceUrl && isRemoteHttpImage(entry.sourceUrl)) {
      memoryProductImageSourceUrl.set(productId, entry.sourceUrl.trim());
    } else if (isRemoteHttpImage(img)) {
      memoryProductImageSourceUrl.set(productId, img);
    } else {
      memoryProductImageSourceUrl.delete(productId);
    }
    if (isInlineDataImage(img)) {
      memoryProductImagesById.set(productId, img);
      if (entry.sourceUrl && isRemoteHttpImage(entry.sourceUrl)) {
        setMemoryUrlCache(entry.sourceUrl, img);
      }
    } else if (!isRemoteHttpImage(img)) {
      memoryProductImagesById.delete(productId);
    }
  }
}

export function getMemoryCachedProductImage(productId?: string, srcUrl?: string): string | null {
  const cleanSrc = resolveProductImageUrl(srcUrl);
  if (cleanSrc && isInlineDataImage(cleanSrc)) {
    return cleanSrc;
  }
  if (cleanSrc) {
    const byUrl = getMemoryUrlCache(cleanSrc);
    if (byUrl) return byUrl;
  }
  if (productId) {
    const byId = memoryProductImagesById.get(productId);
    if (byId && isInlineDataImage(byId)) {
      const boundSourceUrl = memoryProductImageSourceUrl.get(productId);
      if (
        !cleanSrc ||
        !isRemoteHttpImage(cleanSrc) ||
        !boundSourceUrl ||
        isSameRemoteImageSource(boundSourceUrl, cleanSrc)
      ) {
        return byId;
      }
    }
  }
  return null;
}

export async function loadCachedProductImageFromIDB(
  productId?: string,
  srcUrl?: string
): Promise<string | null> {
  const memHit = getMemoryCachedProductImage(productId, srcUrl);
  if (memHit) return memHit;

  const cleanSrc = resolveProductImageUrl(srcUrl);
  const canonicalSrc = cleanSrc ? getCanonicalCloudinaryUrl(cleanSrc) : '';
  const urlCandidates = Array.from(
    new Set([cleanSrc, canonicalSrc].filter((u) => Boolean(u) && isRemoteHttpImage(u)))
  );

  // 1. Check URL cache inside `productsDB` first (then migrate legacy keyval fallback if found)
  for (const candidateUrl of urlCandidates) {
    try {
      const rec = await getProductImageRecordFromProductsDB(getUrlImageStoreKey(candidateUrl));
      if (rec?.image && isInlineDataImage(rec.image)) {
        setMemoryUrlCache(cleanSrc || candidateUrl, rec.image);
        if (productId) memoryProductImagesById.set(productId, rec.image);
        return rec.image;
      }
      const legacyUrlImg = await getKeyVal<string>(getUrlCacheKey(candidateUrl));
      if (legacyUrlImg && isInlineDataImage(legacyUrlImg)) {
        setMemoryUrlCache(cleanSrc || candidateUrl, legacyUrlImg);
        if (productId) memoryProductImagesById.set(productId, legacyUrlImg);
        void putProductImageRecordInProductsDB({
          key: getUrlImageStoreKey(candidateUrl),
          sourceUrl: candidateUrl,
          image: legacyUrlImg,
          updatedAt: Date.now()
        });
        return legacyUrlImg;
      }
    } catch {
      // ignore IndexedDB lookup failure
    }
  }

  // 2. Check `productsDB.images` (vault) & `productsDB.products` by productId
  if (productId) {
    try {
      const vault = await loadProductImagesVault();
      primeProductImageMemoryCache(vault);
      const entry = vault[productId];
      if (entry && (!entry.deletedAt || entry.updatedAt > entry.deletedAt)) {
        const vaultImg = resolveProductImageUrl(entry.image);
        const sameSourceOrLocal =
          !cleanSrc ||
          !isRemoteHttpImage(cleanSrc) ||
          !entry.sourceUrl ||
          isSameRemoteImageSource(entry.sourceUrl, cleanSrc);
        if (isInlineDataImage(vaultImg) && sameSourceOrLocal) {
          memoryProductImagesById.set(productId, vaultImg);
          if (cleanSrc && isRemoteHttpImage(cleanSrc)) {
            setMemoryUrlCache(cleanSrc, vaultImg);
          }
          return vaultImg;
        }
      }

      if (!cleanSrc || !isRemoteHttpImage(cleanSrc)) {
        // Direct fallback to product record in `productsDB.products`
        const db = await getProductsDB();
        const prodImg = await new Promise<string | null>((resolve) => {
          try {
            const tx = db.transaction([PRODUCTS_DB_STORES.PRODUCTS], 'readonly');
            const req = tx.objectStore(PRODUCTS_DB_STORES.PRODUCTS).get(productId);
            req.onsuccess = () => {
              const prod = req.result as Product | undefined;
              const img = resolveProductImageUrl(prod?.image);
              resolve(isInlineDataImage(img) ? img : null);
            };
            req.onerror = () => resolve(null);
          } catch {
            resolve(null);
          }
        });
        if (prodImg) {
          memoryProductImagesById.set(productId, prodImg);
          return prodImg;
        }
      }
    } catch {
      // ignore
    }
  }

  return null;
}

export async function saveCachedProductImageToIDB(params: {
  productId?: string;
  sourceUrl?: string;
  dataUrl: string;
  updatedAt?: number;
}): Promise<string> {
  let finalDataUrl = (params.dataUrl || '').trim();
  if (!finalDataUrl) return '';

  // Ensure <= 300x300 and < 100KB whenever running with DOM canvas available
  if (
    isInlineDataImage(finalDataUrl) &&
    typeof document !== 'undefined' &&
    (estimateDataUrlBytes(finalDataUrl) > MAX_PRODUCT_IMAGE_BYTES ||
      !finalDataUrl.startsWith('data:image/jpeg'))
  ) {
    try {
      const compressed = await compressImageDataUrl(
        finalDataUrl,
        MAX_PRODUCT_IMAGE_DIM,
        MAX_PRODUCT_IMAGE_DIM,
        0.65,
        MAX_PRODUCT_IMAGE_BYTES
      );
      if (compressed && isInlineDataImage(compressed)) {
        finalDataUrl = compressed;
      }
    } catch {
      // keep existing dataUrl
    }
  }

  const nowTs = params.updatedAt || Date.now();
  const cleanSrc = resolveProductImageUrl(params.sourceUrl);
  if (cleanSrc && isRemoteHttpImage(cleanSrc) && isInlineDataImage(finalDataUrl)) {
    setMemoryUrlCache(cleanSrc, finalDataUrl);
    const canonical = getCanonicalCloudinaryUrl(cleanSrc);
    const urlKeysToSave = Array.from(new Set([cleanSrc, canonical].filter(Boolean)));
    for (const urlToSave of urlKeysToSave) {
      try {
        await putProductImageRecordInProductsDB({
          key: getUrlImageStoreKey(urlToSave),
          sourceUrl: urlToSave,
          image: finalDataUrl,
          updatedAt: nowTs
        });
      } catch {
        // non-fatal
      }
    }
  }

  if (params.productId && isInlineDataImage(finalDataUrl)) {
    memoryProductImagesById.set(params.productId, finalDataUrl);
    try {
      await upsertProductImagesInVault([
        {
          productId: params.productId,
          image: finalDataUrl,
          sourceUrl: cleanSrc && isRemoteHttpImage(cleanSrc) ? cleanSrc : undefined,
          updatedAt: nowTs
        }
      ]);
    } catch {
      // non-fatal
    }
  }

  return finalDataUrl;
}

const inFlightEnsureImageCache = new Map<string, Promise<string | null>>();

/**
 * Offline-first image resolver & phone cache:
 * 1. Always checks IndexedDB (phone storage) first.
 * 2. Only fetches from the internet if NOT present in IndexedDB and device is online.
 * 3. Compresses fetched/local images to max 300x300 & < 100KB and saves them to IndexedDB.
 */
export async function ensureProductImageCachedOffline(params: {
  productId?: string;
  src: string;
  updatedAt?: number;
}): Promise<string | null> {
  const cleanSrc = resolveProductImageUrl(params.src);
  if (!cleanSrc) return null;

  // 1. Check IndexedDB first
  const idbHit = await loadCachedProductImageFromIDB(params.productId, cleanSrc);
  if (idbHit && estimateDataUrlBytes(idbHit) <= MAX_PRODUCT_IMAGE_BYTES) {
    return idbHit;
  }

  // 2. If already an inline data image (or blob URL), compress <= 300x300 < 100KB & persist in IndexedDB
  if (isInlineDataImage(cleanSrc) || cleanSrc.startsWith('blob:')) {
    try {
      const compressed = await compressImageDataUrl(
        cleanSrc,
        MAX_PRODUCT_IMAGE_DIM,
        MAX_PRODUCT_IMAGE_DIM,
        0.65,
        MAX_PRODUCT_IMAGE_BYTES
      );
      const saved = await saveCachedProductImageToIDB({
        productId: params.productId,
        dataUrl: compressed || cleanSrc,
        updatedAt: params.updatedAt
      });
      return saved || cleanSrc;
    } catch {
      if (isInlineDataImage(cleanSrc)) {
        return saveCachedProductImageToIDB({
          productId: params.productId,
          dataUrl: cleanSrc,
          updatedAt: params.updatedAt
        });
      }
      return null;
    }
  }

  // 3. Only hit network when image is missing from IndexedDB & device is online
  if (!isRemoteHttpImage(cleanSrc) && !cleanSrc.startsWith('/')) {
    return null;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false && isRemoteHttpImage(cleanSrc)) {
    return null;
  }

  const dedupeKey = `${params.productId || ''}|${cleanSrc}`;
  const existingTask = inFlightEnsureImageCache.get(dedupeKey);
  if (existingTask) return existingTask;

  const task = (async (): Promise<string | null> => {
    // Also warm persistent Service Worker Cache Storage for Cloudinary/remote images in background
    if (
      typeof window !== 'undefined' &&
      'caches' in window &&
      isRemoteHttpImage(cleanSrc) &&
      (typeof navigator === 'undefined' || navigator.onLine !== false)
    ) {
      void window.caches
        .open('kadi-cloudinary-images')
        .then(async (cache) => {
          const hit = await cache.match(cleanSrc);
          if (!hit) {
            await cache.add(cleanSrc).catch(() => {});
          }
        })
        .catch(() => {});
    }

    const compressedDataUrl = await fetchAndCompressImageToDataUrl(
      cleanSrc,
      MAX_PRODUCT_IMAGE_DIM,
      MAX_PRODUCT_IMAGE_BYTES
    );
    if (!compressedDataUrl || !isInlineDataImage(compressedDataUrl)) {
      return null;
    }
    return saveCachedProductImageToIDB({
      productId: params.productId,
      sourceUrl: cleanSrc,
      dataUrl: compressedDataUrl,
      updatedAt: params.updatedAt
    });
  })().finally(() => {
    inFlightEnsureImageCache.delete(dedupeKey);
  });

  inFlightEnsureImageCache.set(dedupeKey, task);
  return task;
}

export async function loadProductImagesVault(): Promise<ProductImagesVault> {
  try {
    // 1. Read from dedicated `productsDB.images` first
    const dbVault = await loadImageVaultFromProductsDB();
    const sanitized: ProductImagesVault = { ...dbVault };

    // 2. Merge any legacy vault entries from old `kadi_pos_indexed_db` once if needed
    const legacyRaw = await getKeyVal<ProductImagesVault>(PRODUCT_IMAGES_VAULT_KEY);
    let legacyMerged = false;
    if (legacyRaw && typeof legacyRaw === 'object' && !Array.isArray(legacyRaw)) {
      for (const [productId, entry] of Object.entries(legacyRaw)) {
        if (!productId || !entry || typeof entry !== 'object') continue;
        const img = typeof entry.image === 'string' ? resolveProductImageUrl(entry.image) : undefined;
        const ts = Number(entry.updatedAt) || 0;
        const existing = sanitized[productId];
        if (!existing || ts > existing.updatedAt) {
          sanitized[productId] = {
            image: img || undefined,
            updatedAt: ts,
            deletedAt: entry.deletedAt ? Number(entry.deletedAt) : undefined
          };
          legacyMerged = true;
        }
      }
    }

    if (legacyMerged) {
      void saveImageVaultToProductsDB(sanitized);
    }

    primeProductImageMemoryCache(sanitized);
    return sanitized;
  } catch {
    return {};
  }
}

export function saveProductImagesVault(vault: ProductImagesVault): Promise<boolean> {
  primeProductImageMemoryCache(vault);
  const run = vaultWriteQueue
    .catch(() => true)
    .then(async () => {
      try {
        return await saveImageVaultToProductsDB(vault);
      } catch {
        return false;
      }
    });
  vaultWriteQueue = run;
  return run;
}

export interface ProductVaultUpsertInput {
  productId: string;
  image?: string;
  sourceUrl?: string;
  imageProduct?: string;
  imageUsage?: string;
  additionalImages?: string[];
  updatedAt?: number;
  forceReplace?: boolean;
}

export function applyVaultUpsertInMemory(
  vault: ProductImagesVault,
  entries: ProductVaultUpsertInput[]
): { nextVault: ProductImagesVault; changed: boolean } {
  let changed = false;
  const nextVault: ProductImagesVault = { ...vault };
  for (const item of entries) {
    if (!item.productId) continue;
    const resolved = item.image ? resolveProductImageUrl(item.image) : '';
    const resolvedImg2 = item.imageProduct ? resolveProductImageUrl(item.imageProduct) : '';
    const resolvedImg3 = item.imageUsage ? resolveProductImageUrl(item.imageUsage) : '';
    const resolvedExtras = Array.isArray(item.additionalImages)
      ? item.additionalImages.map((u) => resolveProductImageUrl(u)).filter(Boolean)
      : undefined;

    if (!resolved && !resolvedImg2 && !resolvedImg3 && (!resolvedExtras || resolvedExtras.length === 0)) {
      continue;
    }

    const ts = Number(item.updatedAt) || Date.now();
    const prev = nextVault[item.productId];
    if (!item.forceReplace && prev && prev.deletedAt && prev.deletedAt >= ts) {
      // Honor a newer intentional deletion
      continue;
    }

    // Ignore stale external URL downgrades when a local inline copy already exists and no explicit sourceUrl/forceReplace was provided
    if (
      !item.forceReplace &&
      !item.sourceUrl &&
      prev &&
      isInlineDataImage(prev.image) &&
      isRemoteHttpImage(resolved) &&
      !resolvedImg2 &&
      !resolvedImg3 &&
      (!resolvedExtras || resolvedExtras.length === 0) &&
      (!prev.sourceUrl || isSameRemoteImageSource(prev.sourceUrl, resolved))
    ) {
      continue;
    }

    const resolvedSourceUrl =
      item.sourceUrl ||
      (resolved && isRemoteHttpImage(resolved) ? resolved : undefined) ||
      prev?.sourceUrl;

    // Preserve an existing inline offline data:image copy when uploading/syncing yields an HTTP URL
    // for the SAME image (even when `forceReplace: true` is passed by sync callers).
    const prevInlineImg = prev?.image && isInlineDataImage(prev.image) ? resolveProductImageUrl(prev.image) : '';
    const isSameOrInitialCloudPromotion =
      Boolean(prevInlineImg) &&
      Boolean(resolved) &&
      isRemoteHttpImage(resolved) &&
      (!prev?.sourceUrl || isSameRemoteImageSource(prev.sourceUrl, resolved));

    const nextPrimaryImage = isSameOrInitialCloudPromotion
      ? prevInlineImg
      : resolved || prev?.image || undefined;

    const nextImg2 = resolvedImg2 || prev?.imageProduct || undefined;
    const nextImg3 = resolvedImg3 || prev?.imageUsage || undefined;
    const nextExtras =
      resolvedExtras && resolvedExtras.length > 0
        ? resolvedExtras
        : prev?.additionalImages && prev.additionalImages.length > 0
        ? prev.additionalImages
        : undefined;

    const nextEntry: ProductImageVaultEntry = {
      ...(nextPrimaryImage ? { image: nextPrimaryImage } : {}),
      ...(resolvedSourceUrl ? { sourceUrl: resolvedSourceUrl } : {}),
      ...(nextImg2 ? { imageProduct: nextImg2 } : {}),
      ...(nextImg3 ? { imageUsage: nextImg3 } : {}),
      ...(nextExtras ? { additionalImages: nextExtras } : {}),
      updatedAt: ts
    };

    const extrasEqual =
      (prev?.additionalImages || []).join('|') === (nextEntry.additionalImages || []).join('|');
    const isDifferent =
      !prev ||
      prev.image !== nextEntry.image ||
      prev.sourceUrl !== nextEntry.sourceUrl ||
      prev.imageProduct !== nextEntry.imageProduct ||
      prev.imageUsage !== nextEntry.imageUsage ||
      !extrasEqual ||
      Boolean(prev.deletedAt);

    if (isDifferent || item.forceReplace) {
      nextVault[item.productId] = nextEntry;
      if (nextPrimaryImage && isInlineDataImage(nextPrimaryImage)) {
        memoryProductImagesById.set(item.productId, nextPrimaryImage);
        if (resolvedSourceUrl && isRemoteHttpImage(resolvedSourceUrl)) {
          memoryProductImageSourceUrl.set(item.productId, resolvedSourceUrl);
          setMemoryUrlCache(resolvedSourceUrl, nextPrimaryImage);
        }
      } else if (nextPrimaryImage && isRemoteHttpImage(nextPrimaryImage)) {
        memoryProductImagesById.delete(item.productId);
        memoryProductImageSourceUrl.set(item.productId, nextPrimaryImage);
      }
      if (isDifferent) {
        changed = true;
      }
    }
  }
  return { nextVault, changed };
}

export async function upsertProductImagesInVault(
  entries: ProductVaultUpsertInput[],
  existingVault?: ProductImagesVault
): Promise<ProductImagesVault> {
  const base = existingVault ?? (await loadProductImagesVault());
  const { nextVault, changed } = applyVaultUpsertInMemory(base, entries);
  if (changed) {
    await saveProductImagesVault(nextVault);
  }
  return nextVault;
}

export function applyVaultRemovalInMemory(
  vault: ProductImagesVault,
  productId: string,
  removedAt: number = Date.now()
): ProductImagesVault {
  if (!productId) return vault;
  memoryProductImagesById.delete(productId);
  return {
    ...vault,
    [productId]: {
      updatedAt: removedAt,
      deletedAt: removedAt
    }
  };
}

export async function markProductImageRemovedInVault(
  productId: string,
  removedAt: number = Date.now(),
  existingVault?: ProductImagesVault
): Promise<ProductImagesVault> {
  if (!productId) return existingVault ?? {};
  const base = existingVault ?? (await loadProductImagesVault());
  const nextVault = applyVaultRemovalInMemory(base, productId, removedAt);
  await saveProductImagesVault(nextVault);
  return nextVault;
}

export async function purgeProductImageFromVault(
  productId: string,
  existingVault?: ProductImagesVault
): Promise<ProductImagesVault> {
  if (!productId) return existingVault ?? {};
  memoryProductImagesById.delete(productId);
  const base = existingVault ?? (await loadProductImagesVault());
  if (!(productId in base)) return base;
  const nextVault = { ...base };
  delete nextVault[productId];
  await saveProductImagesVault(nextVault);
  return nextVault;
}

/**
 * Hydrates products from the dedicated vault strictly by product.id and resolves
 * any legacy persisted asset paths into bundled Vite URLs.
 * Prefers offline IndexedDB data:image copies over external http(s) URLs.
 */
export function hydrateProductsWithImageVault(
  products: Product[],
  vault: ProductImagesVault
): Product[] {
  primeProductImageMemoryCache(vault);
  let anyChanged = false;
  const next = products.map((p) => {
    const resolvedOwn = resolveProductImageUrl(p.image);
    const resolvedOwnImgUrl = resolveProductImageUrl(p.image_url || p.imageUrl);
    const entry = vault[p.id];
    const prodTs = Number(p.updatedAt) || 0;

    // Respect intentional local removal if newer than the product's image update
    if (entry?.deletedAt && entry.deletedAt >= prodTs) {
      if (p.image) {
        anyChanged = true;
        const { image: _dropped, ...rest } = p;
        return rest as Product;
      }
      return p;
    }

    const activeEntry = entry && (!entry.deletedAt || entry.updatedAt > entry.deletedAt) ? entry : undefined;
    const vaultImg = activeEntry?.image ? resolveProductImageUrl(activeEntry.image) : '';

    // Resolve slot 1 (primary)
    let targetPrimaryImg = resolvedOwn;
    if (
      isInlineDataImage(vaultImg) &&
      (!resolvedOwn ||
        (isRemoteHttpImage(resolvedOwn) &&
          (!activeEntry?.sourceUrl || isSameRemoteImageSource(activeEntry.sourceUrl, resolvedOwn))))
    ) {
      targetPrimaryImg = vaultImg;
    } else if (!resolvedOwn && vaultImg) {
      targetPrimaryImg = vaultImg;
    }

    // Preserve HTTPS cloud URL metadata in imageUrl/image_url even while displaying local data:image
    const preservedCloudUrl =
      (isRemoteHttpImage(resolvedOwnImgUrl) ? resolvedOwnImgUrl : '') ||
      (activeEntry?.sourceUrl && isRemoteHttpImage(activeEntry.sourceUrl) ? activeEntry.sourceUrl : '') ||
      (isRemoteHttpImage(resolvedOwn) ? resolvedOwn : '');

    // Resolve secondary slots (slot 2, 3, extras) from product or vault backup
    const ownImg2 = resolveProductImageUrl(p.imageProduct ?? p.image_2);
    const ownImg3 = resolveProductImageUrl(p.imageUsage ?? p.image_3);
    const ownExtras = Array.isArray(p.additionalImages)
      ? p.additionalImages.map((u) => resolveProductImageUrl(u)).filter(Boolean)
      : [];

    const targetImg2 = ownImg2 || (activeEntry?.imageProduct ? resolveProductImageUrl(activeEntry.imageProduct) : '');
    const targetImg3 = ownImg3 || (activeEntry?.imageUsage ? resolveProductImageUrl(activeEntry.imageUsage) : '');
    const vaultExtras = Array.isArray(activeEntry?.additionalImages)
      ? activeEntry.additionalImages.map((u) => resolveProductImageUrl(u)).filter(Boolean)
      : [];
    const targetExtras = ownExtras.length > 0 ? ownExtras : vaultExtras;

    const imgChanged = targetPrimaryImg !== (p.image || '');
    const urlMetaChanged = Boolean(
      preservedCloudUrl && (p.imageUrl !== preservedCloudUrl || p.image_url !== preservedCloudUrl)
    );
    const img2Changed = Boolean(targetImg2 && (p.imageProduct !== targetImg2 || p.image_2 !== targetImg2));
    const img3Changed = Boolean(targetImg3 && (p.imageUsage !== targetImg3 || p.image_3 !== targetImg3));
    const extrasChanged = targetExtras.length > 0 && ownExtras.length === 0;

    if (!imgChanged && !urlMetaChanged && !img2Changed && !img3Changed && !extrasChanged) {
      if (!targetPrimaryImg && p.image) {
        anyChanged = true;
        const { image: _droppedLegacy, ...rest } = p;
        return rest as Product;
      }
      return p;
    }

    anyChanged = true;
    const nextProd: Product = {
      ...p,
      ...(targetPrimaryImg ? { image: targetPrimaryImg } : {}),
      ...(preservedCloudUrl ? { imageUrl: preservedCloudUrl, image_url: preservedCloudUrl } : {}),
      ...(targetImg2 ? { imageProduct: targetImg2, image_2: targetImg2 } : {}),
      ...(targetImg3 ? { imageUsage: targetImg3, image_3: targetImg3 } : {}),
      ...(targetExtras.length > 0 ? { additionalImages: targetExtras } : {})
    };
    if (!targetPrimaryImg && 'image' in nextProd) {
      delete nextProd.image;
    }
    return nextProd;
  });

  return anyChanged ? next : products;
}

const IDB_BOOTSTRAP_KEY = 'kadi_pos_bootstrapped_v1';

export async function isAppBootstrappedInIDB(): Promise<boolean> {
  try {
    const val = await getKeyVal<boolean>(IDB_BOOTSTRAP_KEY);
    return val === true;
  } catch {
    return false;
  }
}

export async function markAppBootstrappedInIDB(): Promise<boolean> {
  try {
    return await setKeyVal(IDB_BOOTSTRAP_KEY, true);
  } catch {
    return false;
  }
}

export interface PersistedDamagedGoodsLedger {
  damagedRecords: import('../types').DamagedGoodsRecord[];
  damageReversals: import('../types').DamageReversalRecord[];
  damageExchanges: import('../types').DamageExchangeRecord[];
}

const DAMAGED_GOODS_LEDGER_IDB_KEY = 'kadi_pos_damaged_exchange_ledger_v1';

export async function saveDamagedGoodsLedgerToIndexedDB(
  ledger: PersistedDamagedGoodsLedger
): Promise<boolean> {
  try {
    return await setKeyVal(DAMAGED_GOODS_LEDGER_IDB_KEY, ledger);
  } catch {
    return false;
  }
}

export async function loadDamagedGoodsLedgerFromIndexedDB(): Promise<PersistedDamagedGoodsLedger | null> {
  try {
    const val = await getKeyVal<PersistedDamagedGoodsLedger>(DAMAGED_GOODS_LEDGER_IDB_KEY);
    if (!val || typeof val !== 'object') return null;
    return {
      damagedRecords: Array.isArray(val.damagedRecords) ? val.damagedRecords : [],
      damageReversals: Array.isArray(val.damageReversals) ? val.damageReversals : [],
      damageExchanges: Array.isArray(val.damageExchanges) ? val.damageExchanges : []
    };
  } catch {
    return null;
  }
}
