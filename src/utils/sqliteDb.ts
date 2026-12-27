/**
 * Real Local SQLite Database (`kadi_pos.db`) via `@capacitor-community/sqlite`.
 *
 * Design guarantees:
 * - Single SQLite database containing 8 normalized tables:
 *   `products`, `orders`, `order_items`, `customers`, `credit_transactions`,
 *   `stock_movements`, `sync_queue`, `meta`.
 * - Non-destructive first-run migration from existing IndexedDB (`kadi_db` + `kadi_pos_indexed_db`).
 * - NEVER deletes IndexedDB or `localStorage`.
 * - If SQLite is unavailable (web browser) or migration fails, the app continues seamlessly on IndexedDB.
 * - Produces a durable migration report comparing record counts before (IndexedDB) vs after (SQLite).
 */

import { Capacitor } from '@capacitor/core';
import {
  CapacitorSQLite,
  SQLiteConnection,
  type SQLiteDBConnection
} from '@capacitor-community/sqlite';
import type {
  CreditTransaction,
  Customer,
  Order,
  Product,
  StockMovement
} from '../types';
import { loadAllProductsFromProductsDB } from './productsDb';
import {
  loadCreditTransactionsFromIndexedDB,
  loadCustomersFromIndexedDB,
  loadOfflineSalesQueue,
  loadOrdersFromIndexedDB,
  loadStockMovementsFromIndexedDB
} from './storage';
import { loadPendingSyncQueue } from './supabaseSync';

export const SQLITE_DB_NAME = 'kadi_pos';
export const SQLITE_DB_FILE_NAME = 'kadi_pos.db';
export const SQLITE_MIGRATION_REPORT_STORAGE_KEY = 'kadi_sqlite_migration_report_v1';
export const SQLITE_MIGRATION_META_KEY = 'idb_migration_v1_completed';
export const SQLITE_REPORT_META_KEY = 'migration_report_v1';

export const SQLITE_TABLES = [
  'products',
  'orders',
  'order_items',
  'customers',
  'credit_transactions',
  'stock_movements',
  'sync_queue',
  'meta'
] as const;

export interface SqliteTableCounts {
  products: number;
  orders: number;
  order_items: number;
  customers: number;
  credit_transactions: number;
  stock_movements: number;
  sync_queue: number;
}

export interface SqliteMigrationReport {
  status: 'migrated' | 'already_migrated' | 'failed_fallback_idb' | 'web_not_supported';
  dbName: string;
  migratedAt: string;
  before: SqliteTableCounts;
  after: SqliteTableCounts;
  allMatched: boolean;
  error?: string;
}

export interface ExtractedOrderItemRow {
  id: string;
  order_id: string;
  product_id: string;
  product_name: string;
  qty: number;
  price: number;
  total: number;
  data_json: string;
}

export interface NormalizedSyncQueueRow {
  id: string;
  entity_type: string;
  action: string;
  queued_at: number;
  payload_json: string;
}

export const SQLITE_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT,
  barcode TEXT,
  price REAL,
  cost_price REAL,
  stock REAL,
  category_id TEXT,
  local_image_path TEXT,
  sync_status TEXT,
  deleted INTEGER DEFAULT 0,
  updated_at INTEGER,
  data_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY NOT NULL,
  invoice_number TEXT,
  customer_id TEXT,
  total REAL,
  date TEXT,
  updated_at INTEGER,
  data_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY NOT NULL,
  order_id TEXT NOT NULL,
  product_id TEXT,
  product_name TEXT,
  qty REAL,
  price REAL,
  total REAL,
  data_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT,
  phone TEXT,
  balance REAL,
  updated_at INTEGER,
  data_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS credit_transactions (
  id TEXT PRIMARY KEY NOT NULL,
  customer_id TEXT,
  type TEXT,
  amount REAL,
  date TEXT,
  updated_at INTEGER,
  data_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS stock_movements (
  id TEXT PRIMARY KEY NOT NULL,
  product_id TEXT,
  type TEXT,
  qty REAL,
  date TEXT,
  data_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sync_queue (
  id TEXT PRIMARY KEY NOT NULL,
  entity_type TEXT,
  action TEXT,
  queued_at INTEGER,
  payload_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL,
  updated_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_orders_date ON orders(date);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_credit_tx_customer_id ON credit_transactions(customer_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_product_id ON stock_movements(product_id);
`;

export function extractOrderItemRows(orders: Order[]): ExtractedOrderItemRow[] {
  const rows: ExtractedOrderItemRow[] = [];
  for (const order of orders || []) {
    if (!order || !order.id || !Array.isArray(order.items)) continue;
    order.items.forEach((item, idx) => {
      if (!item) return;
      const productObj = (item as unknown as { product?: { id?: string; name?: string; price?: number } }).product;
      const qty = Number((item as unknown as { quantity?: number; qty?: number }).quantity ?? (item as unknown as { qty?: number }).qty ?? 0) || 0;
      const price = Number((item as unknown as { unitPrice?: number; price?: number }).unitPrice ?? productObj?.price ?? 0) || 0;
      const total = Number((item as unknown as { total?: number; subtotal?: number }).total ?? (item as unknown as { subtotal?: number }).subtotal ?? qty * price) || 0;
      const productId = String((item as unknown as { productId?: string }).productId ?? productObj?.id ?? '');
      const productName = String((item as unknown as { productName?: string; name?: string }).productName ?? (item as unknown as { name?: string }).name ?? productObj?.name ?? '');
      rows.push({
        id: `${order.id}__${idx}`,
        order_id: String(order.id),
        product_id: productId,
        product_name: productName,
        qty,
        price,
        total,
        data_json: JSON.stringify(item)
      });
    });
  }
  return rows;
}

export function buildCountsMatchCheck(before: SqliteTableCounts, after: SqliteTableCounts): boolean {
  return (
    after.products >= before.products &&
    after.orders >= before.orders &&
    after.order_items >= before.order_items &&
    after.customers >= before.customers &&
    after.credit_transactions >= before.credit_transactions &&
    after.stock_movements >= before.stock_movements &&
    after.sync_queue >= before.sync_queue
  );
}

export function createEmptyCounts(): SqliteTableCounts {
  return {
    products: 0,
    orders: 0,
    order_items: 0,
    customers: 0,
    credit_transactions: 0,
    stock_movements: 0,
    sync_queue: 0
  };
}

export function loadSavedSqliteMigrationReport(): SqliteMigrationReport | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(SQLITE_MIGRATION_REPORT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SqliteMigrationReport;
    if (!parsed || typeof parsed !== 'object' || !parsed.before || !parsed.after) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveMigrationReportToLocalStorage(report: SqliteMigrationReport): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(SQLITE_MIGRATION_REPORT_STORAGE_KEY, JSON.stringify(report));
  } catch {
    // ignore quota error
  }
}

let sqliteConnection: SQLiteConnection | null = null;
let dbInstance: SQLiteDBConnection | null = null;
let dbReadyPromise: Promise<SQLiteDBConnection | null> | null = null;
let activeOnNative = false;

export function isSqliteNativeActive(): boolean {
  return activeOnNative && dbInstance !== null;
}

function isNativePlatform(): boolean {
  try {
    return Boolean(Capacitor.isNativePlatform());
  } catch {
    return false;
  }
}

async function openKadiSqliteConnection(): Promise<SQLiteDBConnection | null> {
  if (!isNativePlatform()) {
    return null;
  }
  if (dbInstance) return dbInstance;
  if (dbReadyPromise) return dbReadyPromise;

  dbReadyPromise = (async () => {
    try {
      sqliteConnection = sqliteConnection ?? new SQLiteConnection(CapacitorSQLite);
      const isConn = await sqliteConnection.isConnection(SQLITE_DB_NAME, false);
      let conn: SQLiteDBConnection;
      if (isConn.result) {
        conn = await sqliteConnection.retrieveConnection(SQLITE_DB_NAME, false);
      } else {
        conn = await sqliteConnection.createConnection(
          SQLITE_DB_NAME,
          false,
          'no-encryption',
          1,
          false
        );
      }
      await conn.open();
      await conn.execute(SQLITE_SCHEMA_SQL);
      // Safe additive migrations for existing kadi_pos.db installs from 1.0.142
      const safeAlterStmts = [
        'ALTER TABLE products ADD COLUMN local_image_path TEXT;',
        'ALTER TABLE products ADD COLUMN sync_status TEXT;',
        'ALTER TABLE products ADD COLUMN deleted INTEGER DEFAULT 0;'
      ];
      for (const stmt of safeAlterStmts) {
        try {
          await conn.execute(stmt);
        } catch {
          // column already exists
        }
      }
      dbInstance = conn;
      activeOnNative = true;
      return conn;
    } catch (err) {
      console.warn('[kadi_pos.db] SQLite init failed, falling back to IndexedDB:', err);
      dbInstance = null;
      activeOnNative = false;
      return null;
    }
  })();

  return dbReadyPromise;
}

async function countTableRows(db: SQLiteDBConnection, table: string): Promise<number> {
  const res = await db.query(`SELECT COUNT(*) AS cnt FROM ${table};`);
  const first = res.values?.[0] as { cnt?: number } | undefined;
  return Number(first?.cnt ?? 0) || 0;
}

async function readAllSqliteTableCounts(db: SQLiteDBConnection): Promise<SqliteTableCounts> {
  return {
    products: await countTableRows(db, 'products'),
    orders: await countTableRows(db, 'orders'),
    order_items: await countTableRows(db, 'order_items'),
    customers: await countTableRows(db, 'customers'),
    credit_transactions: await countTableRows(db, 'credit_transactions'),
    stock_movements: await countTableRows(db, 'stock_movements'),
    sync_queue: await countTableRows(db, 'sync_queue')
  };
}

export function generateProductUuid(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // fallback below
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function productToParams(p: Product): unknown[] {
  return [
    String(p.id),
    String(p.name || ''),
    String(p.barcode || ''),
    Number(p.price) || 0,
    Number(p.costPrice) || 0,
    Number(p.stock) || 0,
    String(p.categoryId || ''),
    String(p.localImagePath || ''),
    String(p.syncStatus || 'synced'),
    p.deleted ? 1 : 0,
    Number(p.updatedAt) || 0,
    JSON.stringify(p)
  ];
}

function orderToParams(o: Order): unknown[] {
  return [
    String(o.id),
    String((o as unknown as { invoiceNumber?: string }).invoiceNumber || ''),
    String(o.customerId || ''),
    Number(o.grandTotal ?? (o as unknown as { total?: number }).total ?? 0) || 0,
    String(o.date || ''),
    Number(o.updatedAt) || 0,
    JSON.stringify(o)
  ];
}

function customerToParams(c: Customer): unknown[] {
  return [
    String(c.id),
    String(c.name || ''),
    String(c.phone || ''),
    Number(c.balance) || 0,
    Number(c.updatedAt) || 0,
    JSON.stringify(c)
  ];
}

function creditTxToParams(tx: CreditTransaction): unknown[] {
  return [
    String(tx.id),
    String(tx.customerId || ''),
    String(tx.type || ''),
    Number(tx.amount) || 0,
    String(tx.date || ''),
    Number(tx.updatedAt) || 0,
    JSON.stringify(tx)
  ];
}

function stockMovementToParams(m: StockMovement): unknown[] {
  return [
    String(m.id),
    String(m.productId || ''),
    String(m.type || ''),
    Number((m as unknown as { quantityChange?: number; quantity?: number }).quantityChange ?? (m as unknown as { quantity?: number }).quantity ?? 0) || 0,
    String(m.date || ''),
    JSON.stringify(m)
  ];
}

function syncQueueRowToParams(row: NormalizedSyncQueueRow): unknown[] {
  return [row.id, row.entity_type, row.action, row.queued_at, row.payload_json];
}

async function execBatchInChunks(
  db: SQLiteDBConnection,
  statement: string,
  rows: unknown[][],
  chunkSize = 100
): Promise<void> {
  if (rows.length === 0) return;
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    await db.executeSet(
      chunk.map((values) => ({ statement, values })),
      true
    );
  }
}

export async function runOneTimeIndexedDbToSqliteMigration(): Promise<SqliteMigrationReport> {
  const nowIso = new Date().toISOString();

  // Read current IndexedDB counts regardless of platform so the report is always informative
  const [
    idbProducts,
    idbOrders,
    idbCustomers,
    idbCreditTxs,
    idbStockMoves,
    idbOfflineSalesQueue
  ] = await Promise.all([
    loadAllProductsFromProductsDB().catch(() => null),
    loadOrdersFromIndexedDB().catch(() => null),
    loadCustomersFromIndexedDB().catch(() => null),
    loadCreditTransactionsFromIndexedDB().catch(() => null),
    loadStockMovementsFromIndexedDB().catch(() => null),
    loadOfflineSalesQueue().catch(() => [])
  ]);

  const products = idbProducts ?? [];
  const orders = idbOrders ?? [];
  const orderItems = extractOrderItemRows(orders);
  const customers = idbCustomers ?? [];
  const creditTxs = idbCreditTxs ?? [];
  const stockMoves = idbStockMoves ?? [];

  const pendingSupabaseQueue = loadPendingSyncQueue();
  const syncQueueRows: NormalizedSyncQueueRow[] = [
    ...pendingSupabaseQueue.map((item) => ({
      id: `sup_${item.id}`,
      entity_type: 'product',
      action: 'upsert',
      queued_at: Number(item.updated_at) || Date.now(),
      payload_json: JSON.stringify(item)
    })),
    ...(idbOfflineSalesQueue || []).map((item, idx) => ({
      id: `sale_${(item as unknown as { id?: string }).id || idx}`,
      entity_type: 'order',
      action: 'sale',
      queued_at: Date.now(),
      payload_json: JSON.stringify(item)
    }))
  ];

  const before: SqliteTableCounts = {
    products: products.length,
    orders: orders.length,
    order_items: orderItems.length,
    customers: customers.length,
    credit_transactions: creditTxs.length,
    stock_movements: stockMoves.length,
    sync_queue: syncQueueRows.length
  };

  if (!isNativePlatform()) {
    const report: SqliteMigrationReport = {
      status: 'web_not_supported',
      dbName: SQLITE_DB_FILE_NAME,
      migratedAt: nowIso,
      before,
      after: createEmptyCounts(),
      allMatched: false,
      error: 'SQLite الأصلي يشتغل داخل تطبيق Android APK فقط — المتصفح يستمر على IndexedDB.'
    };
    saveMigrationReportToLocalStorage(report);
    return report;
  }

  try {
    const db = await openKadiSqliteConnection();
    if (!db) {
      const report: SqliteMigrationReport = {
        status: 'failed_fallback_idb',
        dbName: SQLITE_DB_FILE_NAME,
        migratedAt: nowIso,
        before,
        after: createEmptyCounts(),
        allMatched: false,
        error: 'تعذر فتح قاعدة kadi_pos.db — التطبيق مستمر بأمان على IndexedDB.'
      };
      saveMigrationReportToLocalStorage(report);
      return report;
    }

    // Check if migration already completed once
    const existingMeta = await db.query(
      'SELECT value FROM meta WHERE key = ? LIMIT 1;',
      [SQLITE_MIGRATION_META_KEY]
    );
    const alreadyDone = Boolean(existingMeta.values && existingMeta.values.length > 0);
    if (alreadyDone) {
      const after = await readAllSqliteTableCounts(db);
      const savedReportRes = await db.query(
        'SELECT value FROM meta WHERE key = ? LIMIT 1;',
        [SQLITE_REPORT_META_KEY]
      );
      let priorBefore = before;
      const savedRaw = (savedReportRes.values?.[0] as { value?: string } | undefined)?.value;
      if (savedRaw) {
        try {
          const parsed = JSON.parse(savedRaw) as SqliteMigrationReport;
          if (parsed?.before) priorBefore = parsed.before;
        } catch {
          // ignore
        }
      }
      const report: SqliteMigrationReport = {
        status: 'already_migrated',
        dbName: SQLITE_DB_FILE_NAME,
        migratedAt: nowIso,
        before: priorBefore,
        after,
        allMatched: buildCountsMatchCheck(priorBefore, after)
      };
      saveMigrationReportToLocalStorage(report);
      return report;
    }

    // Perform non-destructive INSERT OR REPLACE migration in chunks
    await execBatchInChunks(
      db,
      'INSERT OR REPLACE INTO products (id, name, barcode, price, cost_price, stock, category_id, local_image_path, sync_status, deleted, updated_at, data_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);',
      products.filter((p) => p && p.id).map(productToParams)
    );

    await execBatchInChunks(
      db,
      'INSERT OR REPLACE INTO orders (id, invoice_number, customer_id, total, date, updated_at, data_json) VALUES (?, ?, ?, ?, ?, ?, ?);',
      orders.filter((o) => o && o.id).map(orderToParams)
    );

    await execBatchInChunks(
      db,
      'INSERT OR REPLACE INTO order_items (id, order_id, product_id, product_name, qty, price, total, data_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?);',
      orderItems.map((it) => [
        it.id,
        it.order_id,
        it.product_id,
        it.product_name,
        it.qty,
        it.price,
        it.total,
        it.data_json
      ])
    );

    await execBatchInChunks(
      db,
      'INSERT OR REPLACE INTO customers (id, name, phone, balance, updated_at, data_json) VALUES (?, ?, ?, ?, ?, ?);',
      customers.filter((c) => c && c.id).map(customerToParams)
    );

    await execBatchInChunks(
      db,
      'INSERT OR REPLACE INTO credit_transactions (id, customer_id, type, amount, date, updated_at, data_json) VALUES (?, ?, ?, ?, ?, ?, ?);',
      creditTxs.filter((tx) => tx && tx.id).map(creditTxToParams)
    );

    await execBatchInChunks(
      db,
      'INSERT OR REPLACE INTO stock_movements (id, product_id, type, qty, date, data_json) VALUES (?, ?, ?, ?, ?, ?);',
      stockMoves.filter((m) => m && m.id).map(stockMovementToParams)
    );

    await execBatchInChunks(
      db,
      'INSERT OR REPLACE INTO sync_queue (id, entity_type, action, queued_at, payload_json) VALUES (?, ?, ?, ?, ?);',
      syncQueueRows.map(syncQueueRowToParams)
    );

    const after = await readAllSqliteTableCounts(db);
    const report: SqliteMigrationReport = {
      status: 'migrated',
      dbName: SQLITE_DB_FILE_NAME,
      migratedAt: nowIso,
      before,
      after,
      allMatched: buildCountsMatchCheck(before, after)
    };

    const nowMs = Date.now();
    await db.executeSet(
      [
        {
          statement: 'INSERT OR REPLACE INTO meta (key, value, updated_at) VALUES (?, ?, ?);',
          values: [SQLITE_MIGRATION_META_KEY, '1', nowMs]
        },
        {
          statement: 'INSERT OR REPLACE INTO meta (key, value, updated_at) VALUES (?, ?, ?);',
          values: [SQLITE_REPORT_META_KEY, JSON.stringify(report), nowMs]
        }
      ],
      true
    );

    saveMigrationReportToLocalStorage(report);
    return report;
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err || 'Unknown SQLite error');
    const report: SqliteMigrationReport = {
      status: 'failed_fallback_idb',
      dbName: SQLITE_DB_FILE_NAME,
      migratedAt: nowIso,
      before,
      after: createEmptyCounts(),
      allMatched: false,
      error: `فشل الترحيل إلى SQLite (${errMsg}) — البيانات محفوظة والتطبيق مستمر على IndexedDB كما هو.`
    };
    saveMigrationReportToLocalStorage(report);
    return report;
  }
}

// Non-blocking dual-write mirrors (called after IndexedDB writes; never wipe IndexedDB or fail the caller)
export async function loadProductsFromSqlite(): Promise<Product[] | null> {
  if (!isNativePlatform()) return null;
  try {
    const db = await openKadiSqliteConnection();
    if (!db) return null;
    const res = await db.query(
      'SELECT data_json, deleted FROM products WHERE COALESCE(deleted, 0) = 0;'
    );
    const values = res.values || [];
    if (values.length === 0) return [];
    const parsed: Product[] = [];
    for (const row of values) {
      try {
        const rawJson = (row as { data_json?: string }).data_json;
        if (rawJson) {
          const item = JSON.parse(rawJson) as Product;
          if (item && item.id && !item.deleted) parsed.push(item);
        }
      } catch {
        // skip corrupted row safely
      }
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function enqueueSyncQueueRowToSqlite(row: NormalizedSyncQueueRow): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    const db = await openKadiSqliteConnection();
    if (!db) return;
    await db.run(
      'INSERT OR REPLACE INTO sync_queue (id, entity_type, action, queued_at, payload_json) VALUES (?, ?, ?, ?, ?);',
      syncQueueRowToParams(row)
    );
  } catch {
    // ignore safely
  }
}

export async function markProductSoftDeletedInSqlite(product: Product, deletedAt: number): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    const db = await openKadiSqliteConnection();
    if (!db) return;
    const softDeleted: Product = {
      ...product,
      deleted: true,
      deletedAt,
      syncStatus: 'pending',
      updatedAt: deletedAt
    };
    await db.run(
      'INSERT OR REPLACE INTO products (id, name, barcode, price, cost_price, stock, category_id, local_image_path, sync_status, deleted, updated_at, data_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);',
      productToParams(softDeleted)
    );
  } catch {
    // ignore safely
  }
}

export async function mirrorProductsToSqlite(products: Product[]): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    const db = await openKadiSqliteConnection();
    if (!db) return;
    await execBatchInChunks(
      db,
      'INSERT OR REPLACE INTO products (id, name, barcode, price, cost_price, stock, category_id, local_image_path, sync_status, deleted, updated_at, data_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);',
      products.filter((p) => p && p.id).map(productToParams)
    );
  } catch {
    // keep IndexedDB authoritative on failure
  }
}

export async function mirrorOrdersToSqlite(orders: Order[]): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    const db = await openKadiSqliteConnection();
    if (!db) return;
    await execBatchInChunks(
      db,
      'INSERT OR REPLACE INTO orders (id, invoice_number, customer_id, total, date, updated_at, data_json) VALUES (?, ?, ?, ?, ?, ?, ?);',
      orders.filter((o) => o && o.id).map(orderToParams)
    );
    const items = extractOrderItemRows(orders);
    await execBatchInChunks(
      db,
      'INSERT OR REPLACE INTO order_items (id, order_id, product_id, product_name, qty, price, total, data_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?);',
      items.map((it) => [
        it.id,
        it.order_id,
        it.product_id,
        it.product_name,
        it.qty,
        it.price,
        it.total,
        it.data_json
      ])
    );
  } catch {
    // keep IndexedDB authoritative on failure
  }
}

export async function mirrorCustomersToSqlite(customers: Customer[]): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    const db = await openKadiSqliteConnection();
    if (!db) return;
    const valid = customers.filter((c) => c && c.id);
    if (valid.length === 0) {
      await db.execute('DELETE FROM customers;');
      return;
    }
    const placeholders = valid.map(() => '?').join(', ');
    await db.run(
      `DELETE FROM customers WHERE id NOT IN (${placeholders});`,
      valid.map((c) => c.id)
    );
    await execBatchInChunks(
      db,
      'INSERT OR REPLACE INTO customers (id, name, phone, balance, updated_at, data_json) VALUES (?, ?, ?, ?, ?, ?);',
      valid.map(customerToParams)
    );
  } catch {
    // keep IndexedDB authoritative on failure
  }
}

export async function deleteCustomerFromSqlite(customerId: string): Promise<void> {
  if (!isNativePlatform() || !customerId) return;
  try {
    const db = await openKadiSqliteConnection();
    if (!db) return;
    await db.run('DELETE FROM customers WHERE id = ?;', [customerId]);
  } catch {
    // keep IndexedDB authoritative on failure
  }
}

export async function mirrorCreditTransactionsToSqlite(txs: CreditTransaction[]): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    const db = await openKadiSqliteConnection();
    if (!db) return;
    await execBatchInChunks(
      db,
      'INSERT OR REPLACE INTO credit_transactions (id, customer_id, type, amount, date, updated_at, data_json) VALUES (?, ?, ?, ?, ?, ?, ?);',
      txs.filter((tx) => tx && tx.id).map(creditTxToParams)
    );
  } catch {
    // keep IndexedDB authoritative on failure
  }
}

export async function mirrorStockMovementsToSqlite(moves: StockMovement[]): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    const db = await openKadiSqliteConnection();
    if (!db) return;
    await execBatchInChunks(
      db,
      'INSERT OR REPLACE INTO stock_movements (id, product_id, type, qty, date, data_json) VALUES (?, ?, ?, ?, ?, ?);',
      moves.filter((m) => m && m.id).map(stockMovementToParams)
    );
  } catch {
    // keep IndexedDB authoritative on failure
  }
}

export async function getLiveSqliteTableCountsReport(): Promise<SqliteMigrationReport | null> {
  const saved = loadSavedSqliteMigrationReport();
  if (!isNativePlatform()) return saved;
  try {
    const db = await openKadiSqliteConnection();
    if (!db) return saved;
    const after = await readAllSqliteTableCounts(db);
    if (saved) {
      const updated: SqliteMigrationReport = {
        ...saved,
        after,
        allMatched: buildCountsMatchCheck(saved.before, after)
      };
      saveMigrationReportToLocalStorage(updated);
      return updated;
    }
    return null;
  } catch {
    return saved;
  }
}

export interface SqliteProductAudit {
  nativeActive: boolean;
  totalRows: number;
  activeCount: number;
  deletedCount: number;
  deletedNames: Array<{ id: string; name: string }>;
}

export async function readSqliteProductAudit(): Promise<SqliteProductAudit | null> {
  if (!isNativePlatform()) return null;
  try {
    const db = await openKadiSqliteConnection();
    if (!db) return null;
    const activeCountRes = await db.query(
      'SELECT COUNT(*) AS cnt FROM products WHERE COALESCE(deleted, 0) = 0;'
    );
    const activeCount = Number((activeCountRes.values?.[0] as { cnt?: number } | undefined)?.cnt ?? 0) || 0;
    const deletedRowsRes = await db.query(
      'SELECT id, name FROM products WHERE COALESCE(deleted, 0) = 1;'
    );
    const deletedNames = (deletedRowsRes.values || []).map((r) => {
      const row = r as { id?: string; name?: string };
      const id = String(row?.id || '').trim();
      const name = String(row?.name || '').trim() || id;
      return { id, name };
    });
    return {
      nativeActive: true,
      totalRows: activeCount + deletedNames.length,
      activeCount,
      deletedCount: deletedNames.length,
      deletedNames
    };
  } catch {
    return null;
  }
}

export interface SqliteCatalogStorageMetrics {
  nativeActive: boolean;
  activeProductCount: number;
  deletedProductCount: number;
  lastUpdatedAt: number | null;
  sqliteBytes: number;
  payloadBytes: number;
}

export async function readSqliteCatalogStorageMetrics(): Promise<SqliteCatalogStorageMetrics | null> {
  if (!isNativePlatform()) return null;
  try {
    const db = await openKadiSqliteConnection();
    if (!db) return null;

    const summaryRes = await db.query(
      'SELECT COUNT(*) AS active_cnt, MAX(COALESCE(updated_at, 0)) AS max_updated_at, COALESCE(SUM(LENGTH(data_json)), 0) AS payload_bytes FROM products WHERE COALESCE(deleted, 0) = 0;'
    );
    const summaryRow = (summaryRes.values?.[0] || {}) as {
      active_cnt?: number;
      max_updated_at?: number;
      payload_bytes?: number;
    };
    const activeProductCount = Number(summaryRow.active_cnt ?? 0) || 0;
    const maxProductUpdatedAt = Number(summaryRow.max_updated_at ?? 0) || 0;
    const payloadBytes = Number(summaryRow.payload_bytes ?? 0) || 0;

    const delRes = await db.query(
      'SELECT COUNT(*) AS del_cnt FROM products WHERE COALESCE(deleted, 0) = 1;'
    );
    const deletedProductCount = Number((delRes.values?.[0] as { del_cnt?: number } | undefined)?.del_cnt ?? 0) || 0;

    let metaUpdatedAt = 0;
    try {
      const metaRes = await db.query(
        'SELECT updated_at FROM meta WHERE key = ? LIMIT 1;',
        ['offline_catalog_last_updated_at']
      );
      metaUpdatedAt = Number((metaRes.values?.[0] as { updated_at?: number } | undefined)?.updated_at ?? 0) || 0;
    } catch {
      // ignore meta query failure
    }

    let sqliteBytes = 0;
    try {
      const [pageCountRes, pageSizeRes] = await Promise.all([
        db.query('PRAGMA page_count;'),
        db.query('PRAGMA page_size;')
      ]);
      const pageCount = Number(Object.values((pageCountRes.values?.[0] as Record<string, unknown>) || {})[0] ?? 0) || 0;
      const pageSize = Number(Object.values((pageSizeRes.values?.[0] as Record<string, unknown>) || {})[0] ?? 0) || 0;
      if (pageCount > 0 && pageSize > 0) {
        sqliteBytes = pageCount * pageSize;
      }
    } catch {
      // ignore pragma failure on older webview/driver
    }

    const bestUpdatedAt = Math.max(maxProductUpdatedAt, metaUpdatedAt);
    return {
      nativeActive: true,
      activeProductCount,
      deletedProductCount,
      lastUpdatedAt: bestUpdatedAt > 0 ? bestUpdatedAt : null,
      sqliteBytes: sqliteBytes > 0 ? sqliteBytes : payloadBytes,
      payloadBytes
    };
  } catch {
    return null;
  }
}

export async function recordOfflineCatalogMetaInSqlite(meta: {
  productCount: number;
  categoryCount: number;
  updatedAt: number;
}): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    const db = await openKadiSqliteConnection();
    if (!db) return;
    await db.run(
      'INSERT OR REPLACE INTO meta (key, value, updated_at) VALUES (?, ?, ?);',
      [
        'offline_catalog_last_updated_at',
        JSON.stringify({
          productCount: meta.productCount,
          categoryCount: meta.categoryCount,
          updatedAt: meta.updatedAt
        }),
        meta.updatedAt
      ]
    );
  } catch {
    // ignore safely
  }
}

