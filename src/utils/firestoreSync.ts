import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import {
  Category,
  CloudSecurityConfig,
  CloudSyncedStaffUser,
  ConnectedDeviceInfo,
  CreditTransaction,
  Customer,
  EmergencyOpeningSession,
  Expense,
  FirestoreCashState,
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
import {
  db,
  ensureFirebaseAuthSession,
  handleFirestoreError,
  OperationType,
  runWithTimeout
} from '../firebase';
import { safeLocalStorageSet } from './storage';
import {
  compressImageToFirestoreBase64,
  MAX_FIRESTORE_BASE64_LIMIT_BYTES
} from './imageUtils';
import { RemiseBoxData, RemiseHistoryEntry, RemiseWallet } from './remiseVault';
import { isSyntheticOrDemoProduct, mergeProductTombstones } from './defaultProductsCleanup';

export const FIRESTORE_COLLECTION = 'kadi_pos';
export const FIRESTORE_STORE_DOC_ID = 'store';
export const STORE_DOC_PATH = `${FIRESTORE_COLLECTION}/${FIRESTORE_STORE_DOC_ID}`;

const ACTIVE_STORE_DOC_KEY = 'kadi_pos_active_store_doc_v1';
const DEVICE_ID_STORAGE_KEY = 'kadi_pos_device_id';
const DEVICE_NAME_STORAGE_KEY = 'kadi_pos_device_name';
const LOCAL_CLOUD_BACKUP_KEY = 'kadi_pos_cloud_backup_v1';
const PENDING_SYNC_ACTIVITY_KEY = 'kadi_pos_cloud_pending_activity';
const PENDING_PRODUCT_WRITES_KEY = 'kadi_pending_product_writes_v1';
const DELETED_PRODUCTS_TOMBSTONE_KEY = 'kadi_pos_deleted_products_v1';
const DELETED_CUSTOMERS_TOMBSTONE_KEY = 'kadi_pos_deleted_customers_v1';
const DELETED_CUSTOMER_NAMES_TOMBSTONE_KEY = 'kadi_pos_deleted_customer_names_v1';
const DELETED_CREDIT_TX_TOMBSTONE_KEY = 'kadi_pos_deleted_credit_tx_v1';
const DELETED_ORDERS_TOMBSTONE_KEY = 'kadi_pos_deleted_orders_v1';
const KNOWN_CLOUD_PRODUCT_IDS_KEY = 'kadi_pos_known_cloud_product_ids_v1';

export function isValidStoreDocIdString(id: string): boolean {
  const clean = (id || '').trim();
  return clean === 'store' || /^store_[a-zA-Z0-9_\-]{6,96}$/.test(clean);
}

export function getCustomStoreDocId(): string | null {
  try {
    const raw = localStorage.getItem(ACTIVE_STORE_DOC_KEY);
    if (raw && isValidStoreDocIdString(raw)) {
      return raw.trim();
    }
    return null;
  } catch {
    return null;
  }
}

export function setCustomStoreDocId(docId: string | null): void {
  try {
    if (!docId || !docId.trim()) {
      localStorage.removeItem(ACTIVE_STORE_DOC_KEY);
      return;
    }
    const clean = docId.trim();
    if (isValidStoreDocIdString(clean)) {
      safeLocalStorageSet(ACTIVE_STORE_DOC_KEY, clean);
    }
  } catch {
    // ignore
  }
}

export function isCloudAuthenticatedUser(user?: User | null): user is User {
  return Boolean(user && (user.isAnonymous || user.emailVerified));
}

export function resolveActiveStoreDocId(userUid?: string | null): string {
  const custom = getCustomStoreDocId();
  if (custom) return custom;
  if (userUid && /^[a-zA-Z0-9_\-]{6,96}$/.test(userUid)) {
    return `store_${userUid}`;
  }
  return FIRESTORE_STORE_DOC_ID;
}

export function resolveActiveStoreDocIdForUser(user?: User | null): string {
  return resolveActiveStoreDocId(user?.uid || null);
}

export function formatConnectedAccountName(
  state: {
    isSignedIn: boolean;
    isAnonymous?: boolean;
    userEmail?: string | null;
    userDisplayName?: string | null;
  },
  isAr = true
): string {
  if (!state.isSignedIn) {
    return isAr ? 'غير متصل بحساب Google' : 'Not connected';
  }
  if (state.isAnonymous) {
    return isAr ? 'متابعة بدون حساب (مزامنة تلقائية)' : 'Guest Sync (Anonymous)';
  }
  const email = (state.userEmail || '').trim();
  const name = (state.userDisplayName || '').trim();
  if (name && email && name.toLowerCase() !== email.toLowerCase()) {
    return `${name} (${email})`;
  }
  return email || name || (isAr ? 'حساب Google متصل' : 'Google Connected');
}

// Devices with no heartbeat within this window are treated as idle/offline in counts
export const DEVICE_ACTIVE_WINDOW_MS = 5 * 60 * 1000;

export interface DeletedProductTombstones {
  byId: Record<string, number>;
  byBarcode: Record<string, number>;
}

export interface MergeStoreOptions {
  previouslySyncedProductIds?: Set<string>;
  locallyDeleted?: DeletedProductTombstones;
  kadiDeletedSnapshots?: Record<string, { id: string; deletedAt: number; barcode?: string }>;
  locallyDeletedCustomers?: Record<string, number>;
  locallyDeletedCustomerNames?: Record<string, number>;
  locallyDeletedCreditTxs?: Record<string, number>;
  locallyDeletedOrders?: Record<string, number>;
}

export interface LocalStoreSyncPayload {
  products: Product[];
  sales: Order[];
  cash: FirestoreCashState;
  customers?: Customer[];
  creditTransactions?: CreditTransaction[];
  categories?: Category[];
  expenses?: Expense[];
  supplierInvoices?: SupplierInvoice[];
  suppliers?: SupplierProfile[];
  remiseBox?: RemiseBoxData;
  settings?: Partial<StoreSettings>;
  shopEarRequests?: ShopEarRequest[];
  stockMovements?: StockMovement[];
  heldTickets?: HeldTicket[];
  staffUsers?: CloudSyncedStaffUser[];
  securityConfig?: CloudSecurityConfig;
  lastUpdated: number;
  updatedBy: string;
}

export interface FirestoreStoreDocument extends LocalStoreSyncPayload {
  devices: Record<string, ConnectedDeviceInfo>;
  ownerUid: string;
  ownerEmail: string;
  allowedEmails: string[];
  serverSyncedAt?: unknown;
}

export interface MonthlyArchiveSummary {
  id: string;
  monthKey: string;
  ordersCount: number;
  totalRevenue: number;
  totalExpenses: number;
  archivedAtIso: string;
  archivedBy: string;
}

export interface MonthlyArchiveDocument {
  monthKey: string;
  sales: Order[];
  expenses: Expense[];
  supplierInvoices: SupplierInvoice[];
  shifts: Shift[];
  ordersCount: number;
  totalRevenue: number;
  totalExpenses: number;
  archivedBy: string;
  ownerUid: string;
  archivedAt?: unknown;
  updatedAt?: unknown;
}

export function extractRealSyncErrorDetails(rawError: unknown): {
  code: string;
  message: string;
  path?: string;
} {
  if (!rawError) return { code: '', message: '' };
  const errObj = rawError as { code?: string; message?: string };
  let message =
    typeof rawError === 'string'
      ? rawError
      : errObj?.message || String(rawError);
  let code = typeof errObj?.code === 'string' ? errObj.code : '';
  let path: string | undefined;

  try {
    const parsed = JSON.parse(message) as {
      error?: string;
      code?: string;
      path?: string;
    };
    if (parsed && typeof parsed === 'object') {
      if (typeof parsed.error === 'string' && parsed.error) message = parsed.error;
      if (typeof parsed.code === 'string' && parsed.code) code = parsed.code;
      if (typeof parsed.path === 'string' && parsed.path) path = parsed.path;
    }
  } catch {
    // not JSON
  }

  if (!code) {
    const codeMatch = message.match(/\b([a-z-]+\/[a-z-]+|permission-denied|unavailable|deadline-exceeded|resource-exhausted|failed-precondition|unauthenticated|aborted|cancelled)\b/i);
    if (codeMatch) {
      code = codeMatch[1].toLowerCase();
    }
  }

  return { code, message: message.trim(), path };
}

export function formatRealFirebaseError(err: unknown): string {
  const { code, message, path } = extractRealSyncErrorDetails(err);
  const cleanMsg = message || (err instanceof Error ? err.message : String(err || 'Unknown Firebase error'));
  const codePart = code ? ` [${code}]` : '';
  const pathPart = path ? ` (${path})` : '';
  return `${cleanMsg}${codePart}${pathPart}`;
}

export function formatFriendlySyncError(rawError: string | null | undefined, isAr = true): string {
  if (!rawError) return '';
  const { code, message, path } = extractRealSyncErrorDetails(rawError);
  if (!message) return '';

  const lower = `${code} ${message}`.toLowerCase();
  const detailSuffix = code ? ` [${code}]` : '';
  const rawShort = message.length > 180 ? `${message.slice(0, 177)}...` : message;

  if (lower.includes('permission') || lower.includes('insufficient permissions')) {
    return isAr
      ? `رفض الصلاحية${detailSuffix}: حساب Google الحالي غير مصرح له أو قواعد Firestore رفضت العملية (${rawShort})`
      : `Permission denied${detailSuffix}: ${rawShort}`;
  }
  if (lower.includes('deadline-exceeded') || lower.includes('timed out') || lower.includes('مهلة')) {
    return isAr
      ? `انتهت مهلة الاتصال بـ Firestore (10 ثوانٍ)${detailSuffix}: ${rawShort}`
      : `Firestore request timed out (10s)${detailSuffix}: ${rawShort}`;
  }
  if (lower.includes('network-request-failed')) {
    return isAr
      ? `تعذر الاتصال بخدمة مصادقة Firebase (auth/network-request-failed). تحقق من اتصال الإنترنت أو اسمح بالنوافذ المنبثقة لهذا النطاق.`
      : `Firebase Auth network error (auth/network-request-failed). Check your internet connection or allow popups for this site.`;
  }
  if (lower.includes('offline') || lower.includes('unavailable') || lower.includes('network')) {
    return isAr
      ? `تعذر الوصول إلى خادم Firestore${detailSuffix}: ${rawShort}`
      : `Firestore unreachable${detailSuffix}: ${rawShort}`;
  }
  if (lower.includes('quota') || lower.includes('resource-exhausted')) {
    return isAr
      ? `تم تجاوز الحد المسموح في Firestore${detailSuffix}: ${rawShort}`
      : `Firestore quota exceeded${detailSuffix}: ${rawShort}`;
  }
  if (lower.includes('maximum allowed size') || lower.includes('too large')) {
    return isAr
      ? `حجم المستند تجاوز حد 1MB في Firestore${detailSuffix}: ${rawShort}`
      : `Document exceeded 1MB Firestore limit${detailSuffix}: ${rawShort}`;
  }
  if (lower.includes('failed-precondition') || lower.includes('requires an index')) {
    return isAr
      ? `خطأ شرط مسبق/فهرس في Firestore${detailSuffix}: ${rawShort}`
      : `Firestore precondition/index error${detailSuffix}: ${rawShort}`;
  }
  if (
    lower.includes('disallowed_webview_oauth') ||
    lower.includes('disallowed_useragent') ||
    lower.includes('webview')
  ) {
    return isAr
      ? 'تسجيل الدخول بـ Google محظور داخل WebView. استخدم متصفح Chrome على kadi-pos.vercel.app أو ثبّت التطبيق كـ TWA/PWA.'
      : 'Google sign-in is blocked inside WebView. Open kadi-pos.vercel.app in Chrome or install as TWA/PWA.';
  }
  if (lower.includes('unauthorized_domain') || lower.includes('unauthorized-domain')) {
    const parts = message.split(':');
    const domainHint = parts.length > 1 && parts[1] ? ` (${parts[1]})` : '';
    return isAr
      ? `النطاق الحالي${domainHint} غير مضاف في Authorized domains داخل Firebase Authentication.`
      : `Current domain${domainHint} is not listed in Firebase Authentication Authorized domains.`;
  }
  if (lower.includes('google_redirect_incomplete') || lower.includes('redirect-initiated')) {
    return isAr
      ? 'تعذر إكمال العودة من تسجيل الدخول بحساب Google. يمكنك الضغط على "متابعة بدون حساب" للمزامنة التلقائية فوراً.'
      : 'Could not complete Google redirect sign-in. You can tap "Continue without account" to sync immediately.';
  }
  if (lower.includes('popup-closed-by-user') || lower.includes('cancelled-popup-request')) {
    return isAr ? 'تم إغلاق نافذة تسجيل الدخول بـ Google قبل إكمال الربط.' : 'Google sign-in popup was closed.';
  }
  if (
    lower.includes('admin-restricted-operation') ||
    lower.includes('operation-not-allowed') ||
    lower.includes('anonymous')
  ) {
    return isAr
      ? 'تسجيل الدخول بدون حساب غير مفعّل في مشروع Firebase (auth/admin-restricted-operation). يرجى تسجيل الدخول بحساب Google للمزامنة، أو تفعيل موفر Anonymous في Firebase Console > Authentication > Sign-in method.'
      : 'Guest/anonymous sign-in is disabled in Firebase Console (auth/admin-restricted-operation). Please sign in with Google, or enable the Anonymous provider in Firebase Console > Authentication > Sign-in method.';
  }
  if (lower.includes('requires-google')) {
    return isAr
      ? 'يرجى تسجيل الدخول بحساب Google للمزامنة السحابية مع Firestore.'
      : 'Please sign in with Google to sync with Firestore.';
  }
  const pathHint = path ? ` (${path})` : '';
  return `${rawShort}${detailSuffix}${pathHint}`;
}

export function getShortDevicePlatform(): string {
  if (typeof navigator === 'undefined') return 'POS Terminal';
  const ua = navigator.userAgent || '';
  let os = 'Desktop';
  if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Macintosh|Mac OS/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = 'Safari';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';

  return `${os} · ${browser}`;
}

export function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{6,64}$/.test(existing)) {
      return existing;
    }
    const generated = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `dev_${Date.now().toString(36)}`;
  }
}

export function getStoredDeviceName(deviceId?: string): string {
  try {
    const saved = localStorage.getItem(DEVICE_NAME_STORAGE_KEY);
    if (saved && saved.trim()) return saved.trim().slice(0, 64);
  } catch {
    // ignore
  }
  const idSuffix = (deviceId || getOrCreateDeviceId()).slice(-4).toUpperCase();
  return `${getShortDevicePlatform()} #${idSuffix}`;
}

export function saveStoredDeviceName(name: string): string {
  const clean = name.trim().slice(0, 64) || getStoredDeviceName();
  safeLocalStorageSet(DEVICE_NAME_STORAGE_KEY, clean);
  return clean;
}

function sanitizeDailyVisitorsMap(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const entries = Object.entries(raw as Record<string, unknown>)
    .filter(([k, v]) => /^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0)
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, 90)
    .map(([k, v]) => [k, Math.round(v as number)]);
  return Object.fromEntries(entries);
}

export function sanitizeSettingsForFirestore(
  raw?: Partial<StoreSettings>
): Partial<StoreSettings> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const copy: Record<string, unknown> = {};
  const entries = Object.entries(raw).slice(0, 110);
  for (const [k, v] of entries) {
    if (v === undefined) continue;
    // Never send raw plaintext PINs to Firestore (hashed securityConfig handles cross-device PIN verification)
    if (k === 'managerPin') continue;
    // Strip oversized inline base64 logos/store photos to protect the 1 MiB Firestore document cap
    if (
      (k === 'storeLogo' || k === 'websiteImage') &&
      typeof v === 'string' &&
      v.startsWith('data:') &&
      v.length > 2500
    ) {
      continue;
    }
    copy[k] = v;
  }
  return stripUndefinedDeep(copy) as Partial<StoreSettings>;
}

export function saveLocalCloudBackup(payload: LocalStoreSyncPayload): void {
  try {
    // Products & product images live exclusively in dedicated IndexedDB `productsDB`
    // (never duplicated in localStorage or Cache where quota/eviction drops items).
    const compact: LocalStoreSyncPayload = {
      products: [],
      sales: payload.sales.slice(0, 600),
      cash: {
        currentShift: payload.cash.currentShift,
        shiftsHistory: payload.cash.shiftsHistory.slice(0, 150),
        emergencySessions: payload.cash.emergencySessions.slice(0, 100),
        dailyVisitorsByDate: sanitizeDailyVisitorsMap(payload.cash.dailyVisitorsByDate)
      },
      customers: Array.isArray(payload.customers) ? payload.customers.slice(0, 1000) : undefined,
      creditTransactions: Array.isArray(payload.creditTransactions)
        ? payload.creditTransactions.slice(0, 1000)
        : undefined,
      categories: Array.isArray(payload.categories) ? payload.categories.slice(0, 200) : undefined,
      expenses: Array.isArray(payload.expenses) ? payload.expenses.slice(0, 400) : undefined,
      supplierInvoices: Array.isArray(payload.supplierInvoices)
        ? payload.supplierInvoices.slice(0, 300)
        : undefined,
      suppliers: Array.isArray(payload.suppliers) ? payload.suppliers.slice(0, 200) : undefined,
      remiseBox: payload.remiseBox
        ? {
            wallets: payload.remiseBox.wallets || {},
            history: Array.isArray(payload.remiseBox.history)
              ? payload.remiseBox.history.slice(0, 250)
              : []
          }
        : undefined,
      settings: payload.settings ? sanitizeSettingsForFirestore(payload.settings) : undefined,
      shopEarRequests: Array.isArray(payload.shopEarRequests)
        ? payload.shopEarRequests.slice(0, 200)
        : undefined,
      stockMovements: Array.isArray(payload.stockMovements)
        ? payload.stockMovements.slice(0, 250)
        : undefined,
      heldTickets: Array.isArray(payload.heldTickets)
        ? payload.heldTickets.slice(0, 40)
        : undefined,
      staffUsers: Array.isArray(payload.staffUsers)
        ? payload.staffUsers.slice(0, 30)
        : undefined,
      securityConfig: payload.securityConfig ? { ...payload.securityConfig } : undefined,
      lastUpdated: payload.lastUpdated,
      updatedBy: payload.updatedBy
    };
    safeLocalStorageSet(LOCAL_CLOUD_BACKUP_KEY, JSON.stringify(compact));
  } catch {
    // ignore storage quota errors
  }
}

export function loadLocalCloudBackup(): LocalStoreSyncPayload | null {
  try {
    const raw = localStorage.getItem(LOCAL_CLOUD_BACKUP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalStoreSyncPayload>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (!Array.isArray(parsed.products) || !Array.isArray(parsed.sales) || !parsed.cash) {
      return null;
    }
    return {
      products: parsed.products,
      sales: parsed.sales,
      cash: {
        ...parsed.cash,
        dailyVisitorsByDate: sanitizeDailyVisitorsMap(parsed.cash.dailyVisitorsByDate)
      },
      customers: Array.isArray(parsed.customers) ? parsed.customers : undefined,
      creditTransactions: Array.isArray(parsed.creditTransactions)
        ? parsed.creditTransactions
        : undefined,
      categories: Array.isArray(parsed.categories) ? parsed.categories : undefined,
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : undefined,
      supplierInvoices: Array.isArray(parsed.supplierInvoices) ? parsed.supplierInvoices : undefined,
      suppliers: Array.isArray(parsed.suppliers) ? parsed.suppliers : undefined,
      remiseBox:
        parsed.remiseBox && typeof parsed.remiseBox === 'object'
          ? {
              wallets:
                parsed.remiseBox.wallets && typeof parsed.remiseBox.wallets === 'object'
                  ? parsed.remiseBox.wallets
                  : {},
              history: Array.isArray(parsed.remiseBox.history) ? parsed.remiseBox.history : []
            }
          : undefined,
      settings:
        parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : undefined,
      shopEarRequests: Array.isArray(parsed.shopEarRequests) ? parsed.shopEarRequests : undefined,
      stockMovements: Array.isArray(parsed.stockMovements) ? parsed.stockMovements : undefined,
      heldTickets: Array.isArray(parsed.heldTickets) ? parsed.heldTickets : undefined,
      staffUsers: Array.isArray(parsed.staffUsers) ? parsed.staffUsers : undefined,
      securityConfig:
        parsed.securityConfig && typeof parsed.securityConfig === 'object'
          ? parsed.securityConfig
          : undefined,
      lastUpdated: Number(parsed.lastUpdated) || 0,
      updatedBy: typeof parsed.updatedBy === 'string' ? parsed.updatedBy : ''
    };
  } catch {
    return null;
  }
}

export function setPendingCloudSyncFlag(activity: string): void {
  safeLocalStorageSet(PENDING_SYNC_ACTIVITY_KEY, activity || 'تعديلات أوفلاين');
}

export function getPendingCloudSyncFlag(): string | null {
  try {
    return localStorage.getItem(PENDING_SYNC_ACTIVITY_KEY);
  } catch {
    return null;
  }
}

export function clearPendingCloudSyncFlag(): void {
  try {
    localStorage.removeItem(PENDING_SYNC_ACTIVITY_KEY);
  } catch {
    // ignore
  }
}

const TOMBSTONE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const PRODUCT_TOMBSTONE_TTL_MS = 10 * 365 * 24 * 60 * 60 * 1000;

export function loadDeletedProductTombstones(): DeletedProductTombstones {
  try {
    const raw = localStorage.getItem(DELETED_PRODUCTS_TOMBSTONE_KEY);
    if (!raw) return { byId: {}, byBarcode: {} };
    const parsed = JSON.parse(raw) as Partial<DeletedProductTombstones>;
    const cutoff = Date.now() - PRODUCT_TOMBSTONE_TTL_MS;
    const byId: Record<string, number> = {};
    const byBarcode: Record<string, number> = {};

    if (parsed.byId && typeof parsed.byId === 'object') {
      Object.entries(parsed.byId).forEach(([k, v]) => {
        if (typeof v === 'number' && v >= cutoff) byId[k] = v;
      });
    }
    if (parsed.byBarcode && typeof parsed.byBarcode === 'object') {
      Object.entries(parsed.byBarcode).forEach(([k, v]) => {
        if (typeof v === 'number' && v >= cutoff) byBarcode[k] = v;
      });
    }
    return { byId, byBarcode };
  } catch {
    return { byId: {}, byBarcode: {} };
  }
}

export function recordDeletedProductTombstone(
  productId: string,
  barcode?: string
): DeletedProductTombstones {
  const current = loadDeletedProductTombstones();
  const now = Date.now();
  if (productId) {
    current.byId[productId] = now;
  }
  const cleanBarcode = (barcode || '').trim().toLowerCase();
  if (cleanBarcode) {
    current.byBarcode[cleanBarcode] = now;
  }

  const trimMap = (rec: Record<string, number>): Record<string, number> => {
    const entries = Object.entries(rec).sort((a, b) => b[1] - a[1]).slice(0, 2500);
    return Object.fromEntries(entries);
  };

  const next: DeletedProductTombstones = {
    byId: trimMap(current.byId),
    byBarcode: trimMap(current.byBarcode)
  };
  safeLocalStorageSet(DELETED_PRODUCTS_TOMBSTONE_KEY, JSON.stringify(next));
  return next;
}

export function clearDeletedProductTombstone(productId?: string, barcode?: string): void {
  const current = loadDeletedProductTombstones();
  let changed = false;
  if (productId && productId in current.byId) {
    delete current.byId[productId];
    changed = true;
  }
  const cleanBarcode = (barcode || '').trim().toLowerCase();
  if (cleanBarcode && cleanBarcode in current.byBarcode) {
    delete current.byBarcode[cleanBarcode];
    changed = true;
  }
  if (changed) {
    safeLocalStorageSet(DELETED_PRODUCTS_TOMBSTONE_KEY, JSON.stringify(current));
  }
}

function loadIdTombstoneMap(storageKey: string): Record<string, number> {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const cutoff = Date.now() - TOMBSTONE_TTL_MS;
    const out: Record<string, number> = {};
    Object.entries(parsed).forEach(([id, ts]) => {
      if (typeof ts === 'number' && ts >= cutoff) {
        out[id] = ts;
      }
    });
    return out;
  } catch {
    return {};
  }
}

function recordIdTombstone(storageKey: string, id: string): Record<string, number> {
  const current = loadIdTombstoneMap(storageKey);
  if (id) {
    current[id] = Date.now();
  }
  const trimmed = Object.fromEntries(
    Object.entries(current)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 600)
  );
  safeLocalStorageSet(storageKey, JSON.stringify(trimmed));
  return trimmed;
}

function clearIdTombstone(storageKey: string, id?: string): void {
  if (!id) return;
  const current = loadIdTombstoneMap(storageKey);
  if (id in current) {
    delete current[id];
    safeLocalStorageSet(storageKey, JSON.stringify(current));
  }
}

const CUSTOMER_TOMBSTONE_TTL_MS = 10 * 365 * 24 * 60 * 60 * 1000;
const CUSTOMER_TOMBSTONE_MAX = 5000;

export function normalizeCustomerTombstoneName(name?: string | null): string {
  if (!name) return '';
  return String(name)
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ');
}

function loadPermanentTombstoneMap(storageKey: string): Record<string, number> {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const cutoff = Date.now() - CUSTOMER_TOMBSTONE_TTL_MS;
    const out: Record<string, number> = {};
    Object.entries(parsed).forEach(([id, ts]) => {
      if (typeof ts === 'number' && ts >= cutoff) {
        out[id] = ts;
      }
    });
    return out;
  } catch {
    return {};
  }
}

function recordPermanentTombstone(storageKey: string, key: string): Record<string, number> {
  const current = loadPermanentTombstoneMap(storageKey);
  if (key) {
    current[key] = Date.now();
  }
  const trimmed = Object.fromEntries(
    Object.entries(current)
      .sort((a, b) => b[1] - a[1])
      .slice(0, CUSTOMER_TOMBSTONE_MAX)
  );
  safeLocalStorageSet(storageKey, JSON.stringify(trimmed));
  return trimmed;
}

function clearPermanentTombstone(storageKey: string, key?: string): void {
  if (!key) return;
  const current = loadPermanentTombstoneMap(storageKey);
  if (key in current) {
    delete current[key];
    safeLocalStorageSet(storageKey, JSON.stringify(current));
  }
}

export function loadDeletedCustomerTombstones(): Record<string, number> {
  return loadPermanentTombstoneMap(DELETED_CUSTOMERS_TOMBSTONE_KEY);
}

export function loadDeletedCustomerNameTombstones(): Record<string, number> {
  return loadPermanentTombstoneMap(DELETED_CUSTOMER_NAMES_TOMBSTONE_KEY);
}

export function recordDeletedCustomerTombstone(
  customerId: string,
  customerName?: string | null
): Record<string, number> {
  const idMap = recordPermanentTombstone(DELETED_CUSTOMERS_TOMBSTONE_KEY, customerId);
  const normName = normalizeCustomerTombstoneName(customerName);
  if (normName) {
    recordPermanentTombstone(DELETED_CUSTOMER_NAMES_TOMBSTONE_KEY, normName);
  }
  return idMap;
}

export function clearDeletedCustomerTombstone(
  customerId?: string,
  customerName?: string | null
): void {
  clearPermanentTombstone(DELETED_CUSTOMERS_TOMBSTONE_KEY, customerId);
  const normName = normalizeCustomerTombstoneName(customerName);
  if (normName) {
    clearPermanentTombstone(DELETED_CUSTOMER_NAMES_TOMBSTONE_KEY, normName);
  }
}

export function isCustomerDeletedByTombstones(
  customer: { id?: string; name?: string; updatedAt?: number; createdAt?: string },
  deletedIds?: Record<string, number>,
  deletedNames?: Record<string, number>,
  fallbackTs = 0
): boolean {
  const ids = deletedIds ?? loadDeletedCustomerTombstones();
  const names = deletedNames ?? loadDeletedCustomerNameTombstones();
  const cTs = customer.updatedAt || Date.parse(customer.createdAt || '') || fallbackTs || 0;
  const idDelTs = customer.id ? ids[customer.id] || 0 : 0;
  if (idDelTs > 0 && idDelTs >= cTs) return true;
  const normName = normalizeCustomerTombstoneName(customer.name);
  const nameDelTs = normName ? names[normName] || 0 : 0;
  if (nameDelTs > 0 && nameDelTs >= cTs) return true;
  return false;
}

export function filterOutDeletedCustomers<
  T extends { id?: string; name?: string; updatedAt?: number; createdAt?: string }
>(
  customers: T[],
  deletedIds?: Record<string, number>,
  deletedNames?: Record<string, number>
): T[] {
  if (!Array.isArray(customers) || customers.length === 0) return [];
  const ids = deletedIds ?? loadDeletedCustomerTombstones();
  const names = deletedNames ?? loadDeletedCustomerNameTombstones();
  if (Object.keys(ids).length === 0 && Object.keys(names).length === 0) {
    return customers;
  }
  return customers.filter((c) => c && !isCustomerDeletedByTombstones(c, ids, names));
}

export function loadDeletedCreditTxTombstones(): Record<string, number> {
  return loadIdTombstoneMap(DELETED_CREDIT_TX_TOMBSTONE_KEY);
}

export function recordDeletedCreditTxTombstone(txId: string): Record<string, number> {
  return recordIdTombstone(DELETED_CREDIT_TX_TOMBSTONE_KEY, txId);
}

export function clearDeletedCreditTxTombstone(txId?: string): void {
  clearIdTombstone(DELETED_CREDIT_TX_TOMBSTONE_KEY, txId);
}

const ORDER_TOMBSTONE_TTL_MS = 35 * 24 * 60 * 60 * 1000;

export function loadDeletedOrderTombstones(): Record<string, number> {
  try {
    const raw = localStorage.getItem(DELETED_ORDERS_TOMBSTONE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const cutoff = Date.now() - ORDER_TOMBSTONE_TTL_MS;
    const out: Record<string, number> = {};
    Object.entries(parsed).forEach(([id, ts]) => {
      if (typeof ts === 'number' && ts >= cutoff) {
        out[id] = ts;
      }
    });
    return out;
  } catch {
    return {};
  }
}

export function recordDeletedOrderTombstones(orderIds: string[]): Record<string, number> {
  const current = loadDeletedOrderTombstones();
  const now = Date.now();
  for (const id of orderIds) {
    if (id) current[id] = now;
  }
  const trimmed = Object.fromEntries(
    Object.entries(current)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5000)
  );
  safeLocalStorageSet(DELETED_ORDERS_TOMBSTONE_KEY, JSON.stringify(trimmed));
  return trimmed;
}

export function clearDeletedOrderTombstones(orderIds?: string[]): void {
  if (!orderIds || orderIds.length === 0) {
    try {
      localStorage.removeItem(DELETED_ORDERS_TOMBSTONE_KEY);
    } catch {
      // ignore
    }
    return;
  }
  const current = loadDeletedOrderTombstones();
  let changed = false;
  for (const id of orderIds) {
    if (id && id in current) {
      delete current[id];
      changed = true;
    }
  }
  if (changed) {
    safeLocalStorageSet(DELETED_ORDERS_TOMBSTONE_KEY, JSON.stringify(current));
  }
}

export function clearAllDeletionTombstones(): void {
  try {
    localStorage.removeItem(DELETED_PRODUCTS_TOMBSTONE_KEY);
    localStorage.removeItem(DELETED_CUSTOMERS_TOMBSTONE_KEY);
    localStorage.removeItem(DELETED_CUSTOMER_NAMES_TOMBSTONE_KEY);
    localStorage.removeItem(DELETED_CREDIT_TX_TOMBSTONE_KEY);
    localStorage.removeItem(DELETED_ORDERS_TOMBSTONE_KEY);
  } catch {
    // ignore
  }
}

export function loadKnownCloudProductIds(): Set<string> {
  try {
    const raw = localStorage.getItem(KNOWN_CLOUD_PRODUCT_IDS_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.filter((x): x is string => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

export function saveKnownCloudProductIds(productIds: Iterable<string>): void {
  try {
    const list = Array.from(new Set(productIds)).slice(0, 2600);
    safeLocalStorageSet(KNOWN_CLOUD_PRODUCT_IDS_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

/**
 * Recursively strips `undefined` properties because Firestore rejects undefined values.
 */
function stripUndefinedDeep<T>(input: T): T {
  if (Array.isArray(input)) {
    return input
      .filter((item) => item !== undefined && item !== null)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (input !== null && typeof input === 'object') {
    const out: Record<string, unknown> = {};
    Object.entries(input as Record<string, unknown>).forEach(([k, v]) => {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    });
    return out as T;
  }
  return input;
}

function stripNullAndUndefinedDeep<T>(input: T): T {
  if (Array.isArray(input)) {
    return input
      .filter((item) => item !== undefined && item !== null)
      .map((item) => stripNullAndUndefinedDeep(item)) as unknown as T;
  }
  if (input !== null && typeof input === 'object') {
    const out: Record<string, unknown> = {};
    Object.entries(input as Record<string, unknown>).forEach(([k, v]) => {
      if (v === undefined || v === null) {
        out[k] = '';
      } else if (typeof v === 'number' && !Number.isFinite(v)) {
        out[k] = 0;
      } else {
        out[k] = stripNullAndUndefinedDeep(v);
      }
    });
    return out as T;
  }
  if (input === undefined || input === null) {
    return '' as unknown as T;
  }
  if (typeof input === 'number' && !Number.isFinite(input)) {
    return 0 as unknown as T;
  }
  return input;
}

function estimatePayloadBytes(obj: unknown): number {
  try {
    const json = JSON.stringify(obj);
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(json).length;
    }
    return json.length * 2;
  } catch {
    return 0;
  }
}

/**
 * Ensures outgoing document complies strictly with 1MB Firestore document limit and rule caps:
 * - products <= 2400 (strips huge inline base64 images to keep doc compact; local IndexedDB keeps full images)
 * - sales <= 500 most recent orders
 * - shiftsHistory <= 120 most recent shifts
 * - dynamically trims older history/sales if UTF-8 payload nears 780KB
 */
export function compactStoreForFirestore(
  payload: LocalStoreSyncPayload
): LocalStoreSyncPayload {
  let compactProducts = payload.products.slice(0, 2400).map((p) => {
    const clean = { ...p };
    if (typeof clean.image === 'string' && clean.image.startsWith('data:') && clean.image.length > 2500) {
      delete clean.image;
    }
    return stripUndefinedDeep(clean);
  });

  let compactSales = [...payload.sales]
    .sort((a, b) => (Date.parse(b.date || '') || 0) - (Date.parse(a.date || '') || 0))
    .slice(0, 500)
    .map((o) => stripUndefinedDeep({ ...o }));

  let compactCash: FirestoreCashState = {
    currentShift: stripUndefinedDeep({
      ...payload.cash.currentShift,
      cashTransactions: (payload.cash.currentShift.cashTransactions || []).slice(0, 200)
    }),
    shiftsHistory: payload.cash.shiftsHistory.slice(0, 120).map((s) =>
      stripUndefinedDeep({
        ...s,
        cashTransactions: (s.cashTransactions || []).slice(0, 100)
      })
    ),
    emergencySessions: payload.cash.emergencySessions.slice(0, 80).map((e) => stripUndefinedDeep(e)),
    dailyVisitorsByDate: sanitizeDailyVisitorsMap(payload.cash.dailyVisitorsByDate)
  };

  let compactCustomers = Array.isArray(payload.customers)
    ? payload.customers.slice(0, 950).map((c) => stripUndefinedDeep({ ...c }))
    : undefined;

  let compactCreditTx = Array.isArray(payload.creditTransactions)
    ? [...payload.creditTransactions]
        .sort((a, b) => (Date.parse(b.date || '') || 0) - (Date.parse(a.date || '') || 0))
        .slice(0, 950)
        .map((tx) => stripUndefinedDeep({ ...tx }))
    : undefined;

  const compactCategories = Array.isArray(payload.categories)
    ? payload.categories.slice(0, 180).map((cat) => {
        const clean = { ...cat };
        if (typeof clean.image === 'string' && clean.image.startsWith('data:') && clean.image.length > 2500) {
          delete clean.image;
        }
        return stripUndefinedDeep(clean);
      })
    : undefined;

  let compactExpenses = Array.isArray(payload.expenses)
    ? [...payload.expenses]
        .sort(
          (a, b) =>
            (Date.parse(b.createdAt || b.date || '') || 0) -
            (Date.parse(a.createdAt || a.date || '') || 0)
        )
        .slice(0, 380)
        .map((e) => {
          const clean = { ...e } as Expense & { receiptImage?: string };
          if (typeof clean.receiptImage === 'string' && clean.receiptImage.length > 2500) {
            delete clean.receiptImage;
          }
          return stripUndefinedDeep(clean);
        })
    : undefined;

  let compactSupplierInvoices = Array.isArray(payload.supplierInvoices)
    ? [...payload.supplierInvoices]
        .sort(
          (a, b) =>
            (Date.parse(b.createdAt || b.date || '') || 0) -
            (Date.parse(a.createdAt || a.date || '') || 0)
        )
        .slice(0, 280)
        .map((inv) => {
          const clean = { ...inv };
          if (Array.isArray(clean.itemsSummary) && clean.itemsSummary.length > 60) {
            clean.itemsSummary = clean.itemsSummary.slice(0, 60);
          }
          if (typeof clean.notes === 'string' && clean.notes.length > 500) {
            clean.notes = clean.notes.slice(0, 500);
          }
          return stripUndefinedDeep(clean);
        })
    : undefined;

  let compactSuppliers = Array.isArray(payload.suppliers)
    ? payload.suppliers.slice(0, 190).map((sup) => stripUndefinedDeep({ ...sup }))
    : undefined;

  let compactRemiseBox = payload.remiseBox
    ? stripUndefinedDeep({
        wallets: payload.remiseBox.wallets || {},
        history: Array.isArray(payload.remiseBox.history)
          ? payload.remiseBox.history.slice(0, 220)
          : []
      })
    : undefined;

  const compactSettings = sanitizeSettingsForFirestore(payload.settings);

  let compactShopEar = Array.isArray(payload.shopEarRequests)
    ? payload.shopEarRequests.slice(0, 180).map((r) => stripUndefinedDeep({ ...r }))
    : undefined;

  let compactStockMovements = Array.isArray(payload.stockMovements)
    ? payload.stockMovements.slice(0, 220).map((m) => stripUndefinedDeep({ ...m }))
    : undefined;

  let compactHeldTickets = Array.isArray(payload.heldTickets)
    ? payload.heldTickets.slice(0, 40).map((t) =>
        stripUndefinedDeep({
          ...t,
          items: (t.items || []).map((it) => {
            const copy = { ...it };
            if (typeof copy.image === 'string' && copy.image.startsWith('data:') && copy.image.length > 512) {
              delete copy.image;
            }
            return copy;
          })
        })
      )
    : undefined;

  const compactStaffUsers = Array.isArray(payload.staffUsers)
    ? payload.staffUsers.slice(0, 30).map((u) => {
        const clean = { ...u };
        if (typeof clean.avatar === 'string' && clean.avatar.startsWith('data:') && clean.avatar.length > 2500) {
          delete clean.avatar;
        }
        return stripUndefinedDeep(clean);
      })
    : undefined;

  const compactSecurityConfig: CloudSecurityConfig | undefined = payload.securityConfig
    ? stripUndefinedDeep({
        ...(payload.securityConfig.mahalPinHash
          ? { mahalPinHash: String(payload.securityConfig.mahalPinHash).slice(0, 128) }
          : {}),
        ...(payload.securityConfig.managerPinHash
          ? { managerPinHash: String(payload.securityConfig.managerPinHash).slice(0, 128) }
          : {}),
        ...(typeof payload.securityConfig.updatedAt === 'number'
          ? { updatedAt: payload.securityConfig.updatedAt }
          : {})
      })
    : undefined;

  const buildResult = (): LocalStoreSyncPayload => {
    const res: LocalStoreSyncPayload = {
      products: compactProducts,
      sales: compactSales,
      cash: compactCash,
      lastUpdated: Number(payload.lastUpdated) || Date.now(),
      updatedBy: String(payload.updatedBy || 'device').slice(0, 160)
    };
    if (compactCustomers) res.customers = compactCustomers;
    if (compactCreditTx) res.creditTransactions = compactCreditTx;
    if (compactCategories) res.categories = compactCategories;
    if (compactExpenses) res.expenses = compactExpenses;
    if (compactSupplierInvoices) res.supplierInvoices = compactSupplierInvoices;
    if (compactSuppliers) res.suppliers = compactSuppliers;
    if (compactRemiseBox) res.remiseBox = compactRemiseBox;
    if (compactSettings) res.settings = compactSettings;
    if (compactShopEar) res.shopEarRequests = compactShopEar;
    if (compactStockMovements) res.stockMovements = compactStockMovements;
    if (compactHeldTickets) res.heldTickets = compactHeldTickets;
    if (compactStaffUsers) res.staffUsers = compactStaffUsers;
    if (compactSecurityConfig && Object.keys(compactSecurityConfig).length > 0) {
      res.securityConfig = compactSecurityConfig;
    }
    return res;
  };

  let result = buildResult();
  const MAX_SAFE_BYTES = 780_000;

  if (estimatePayloadBytes(result) > MAX_SAFE_BYTES) {
    // Stage 1: Strip any remaining inline data images & bulky QR strings from older orders
    compactProducts = compactProducts.map((p) => {
      if (typeof p.image === 'string' && p.image.startsWith('data:')) {
        const { image: _omit, ...rest } = p;
        return rest as Product;
      }
      return p;
    });
    compactSales = compactSales.slice(0, 250).map((o) => {
      const { zatcaQrString: _qr, ...rest } = o;
      return rest as Order;
    });
    compactCash = {
      ...compactCash,
      shiftsHistory: compactCash.shiftsHistory.slice(0, 40),
      emergencySessions: compactCash.emergencySessions.slice(0, 30)
    };
    if (compactCreditTx) compactCreditTx = compactCreditTx.slice(0, 450);
    if (compactExpenses) compactExpenses = compactExpenses.slice(0, 220);
    if (compactSupplierInvoices) compactSupplierInvoices = compactSupplierInvoices.slice(0, 150);
    if (compactSuppliers) compactSuppliers = compactSuppliers.slice(0, 150);
    if (compactShopEar) compactShopEar = compactShopEar.slice(0, 120);
    if (compactStockMovements) compactStockMovements = compactStockMovements.slice(0, 100);
    if (compactRemiseBox) {
      compactRemiseBox = {
        ...compactRemiseBox,
        history: compactRemiseBox.history.slice(0, 120)
      };
    }
    result = buildResult();
  }

  if (estimatePayloadBytes(result) > MAX_SAFE_BYTES) {
    // Stage 2: Tighter bounds for huge catalogs (2,000+ demo products)
    compactSales = compactSales.slice(0, 100);
    compactCash = {
      ...compactCash,
      shiftsHistory: compactCash.shiftsHistory.slice(0, 15),
      emergencySessions: compactCash.emergencySessions.slice(0, 10)
    };
    if (compactCustomers) compactCustomers = compactCustomers.slice(0, 500);
    if (compactCreditTx) compactCreditTx = compactCreditTx.slice(0, 200);
    if (compactExpenses) compactExpenses = compactExpenses.slice(0, 100);
    if (compactShopEar) compactShopEar = compactShopEar.slice(0, 80);
    if (compactStockMovements) compactStockMovements = compactStockMovements.slice(0, 40);
    if (compactHeldTickets) compactHeldTickets = compactHeldTickets.slice(0, 20);
    if (compactSupplierInvoices) {
      compactSupplierInvoices = compactSupplierInvoices.slice(0, 80).map((inv) => {
        const { itemsSummary: _sum, ...rest } = inv;
        return rest as SupplierInvoice;
      });
    }
    if (compactSuppliers) compactSuppliers = compactSuppliers.slice(0, 100);
    if (compactRemiseBox) {
      compactRemiseBox = {
        ...compactRemiseBox,
        history: compactRemiseBox.history.slice(0, 60)
      };
    }
    result = buildResult();
  }

  while (estimatePayloadBytes(result) > MAX_SAFE_BYTES && compactProducts.length > 200) {
    compactProducts = compactProducts.slice(0, Math.floor(compactProducts.length * 0.8));
    result = buildResult();
  }

  return result;
}

export function estimateCompactStoreSizeBytes(payload: LocalStoreSyncPayload): {
  rawBytes: number;
  compactBytes: number;
  maxBytes: number;
  usagePercent: number;
} {
  const maxBytes = 780_000;
  // Products live in /kadi_pos/{storeId}/products subcollection, not on the parent store doc
  const parentOnlyPayload: LocalStoreSyncPayload = { ...payload, products: [] };
  const rawBytes = estimatePayloadBytes(parentOnlyPayload);
  const compact = compactStoreForFirestore(parentOnlyPayload);
  const compactBytes = estimatePayloadBytes(compact);
  const usagePercent = Math.min(100, Math.round((compactBytes / maxBytes) * 100));
  return { rawBytes, compactBytes, maxBytes, usagePercent };
}

function getItemTimestamp(item: { updatedAt?: number; syncedAt?: string; date?: string }): number {
  if (typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt)) {
    return item.updatedAt;
  }
  if (typeof item.syncedAt === 'string') {
    const ms = Date.parse(item.syncedAt);
    if (Number.isFinite(ms)) return ms;
  }
  if (typeof item.date === 'string') {
    const ms = Date.parse(item.date);
    if (Number.isFinite(ms)) return ms;
  }
  return 0;
}

/**
 * Concurrent conflict-resolution merge:
 * Never blindly deletes another device's items when 2+ devices edit simultaneously.
 * - Unions products, sales, cash, customers, creditTransactions, and categories by ID.
 */
export function mergePosStoreData(
  local: LocalStoreSyncPayload,
  remote: LocalStoreSyncPayload,
  options?: MergeStoreOptions
): LocalStoreSyncPayload {
  const remoteIsNewerStore = (remote.lastUpdated || 0) >= (local.lastUpdated || 0);
  const baseTombstones = options?.locallyDeleted ?? loadDeletedProductTombstones();
  const tombstones = options?.kadiDeletedSnapshots
    ? mergeProductTombstones(baseTombstones, options.kadiDeletedSnapshots)
    : baseTombstones;
  const knownCloudIds = options?.previouslySyncedProductIds;

  // 1. Merge Products by ID (respecting both local deletions, remote deletions & legacy demo purge)
  const localProductMap = new Map<string, Product>();
  local.products.forEach((p) => {
    if (!isSyntheticOrDemoProduct(p)) {
      localProductMap.set(p.id, p);
    }
  });

  const remoteProductMap = new Map<string, Product>();
  remote.products.forEach((p) => {
    if (!isSyntheticOrDemoProduct(p)) {
      remoteProductMap.set(p.id, p);
    }
  });

  const mergedProductsMap = new Map<string, Product>();

  remote.products.forEach((rp) => {
    if (isSyntheticOrDemoProduct(rp)) {
      return;
    }
    const cleanBc = (rp.barcode || '').trim().toLowerCase();
    const localDelTs = Math.max(
      tombstones.byId[rp.id] || 0,
      cleanBc ? tombstones.byBarcode[cleanBc] || 0 : 0
    );
    // Use ONLY item-level updatedAt for deletion comparison; never let a sale/shift heartbeat
    // bumping remote.lastUpdated resurrect a deleted product!
    const remoteItemTs = Number(rp.updatedAt) || 0;
    if (localDelTs > 0 && localDelTs >= remoteItemTs) {
      return;
    }

    const lp = localProductMap.get(rp.id);
    if (!lp) {
      mergedProductsMap.set(rp.id, rp);
      return;
    }
    const localTs = lp.updatedAt || local.lastUpdated || 0;
    const remoteTs = rp.updatedAt || remote.lastUpdated || 0;
    const winner = remoteTs > localTs ? rp : remoteTs < localTs ? lp : remoteIsNewerStore ? rp : lp;
    const preservedImage = winner.image || lp.image || rp.image;
    mergedProductsMap.set(
      rp.id,
      preservedImage ? { ...winner, image: preservedImage } : winner
    );
  });

  // Preserve local products safely: NEVER drop a local product because of
  // timestamp lag or Firestore 780KB compaction truncation.
  const remoteWasPotentiallyCompacted =
    remote.products.length >= 200 || remote.products.length === 0;

  local.products.forEach((lp) => {
    if (isSyntheticOrDemoProduct(lp)) return;
    if (mergedProductsMap.has(lp.id) || remoteProductMap.has(lp.id)) return;

    const cleanBc = (lp.barcode || '').trim().toLowerCase();
    const localDelTs = Math.max(
      tombstones.byId[lp.id] || 0,
      cleanBc ? tombstones.byBarcode[cleanBc] || 0 : 0
    );
    if (localDelTs > 0) return;

    const lpTs = lp.updatedAt || 0;
    if (
      !remoteWasPotentiallyCompacted &&
      knownCloudIds &&
      knownCloudIds.has(lp.id) &&
      (lpTs === 0 || (remote.lastUpdated || 0) >= lpTs)
    ) {
      return;
    }

    mergedProductsMap.set(lp.id, lp);
  });

  // 2. Merge Sales Orders by ID (respecting local order deletion tombstones)
  const deletedOrders = options?.locallyDeletedOrders ?? loadDeletedOrderTombstones();
  const mergedSalesMap = new Map<string, Order>();
  local.sales.forEach((o) => {
    const delTs = deletedOrders[o.id] || 0;
    const itemTs = getItemTimestamp(o) || local.lastUpdated || 0;
    if (delTs > 0 && delTs >= itemTs) return;
    mergedSalesMap.set(o.id, o);
  });

  remote.sales.forEach((ro) => {
    const delTs = deletedOrders[ro.id] || 0;
    const remoteItemTs = getItemTimestamp(ro) || remote.lastUpdated || 0;
    if (delTs > 0 && delTs >= remoteItemTs) {
      return;
    }
    const lo = mergedSalesMap.get(ro.id);
    if (!lo) {
      mergedSalesMap.set(ro.id, ro);
      return;
    }
    const localTs = getItemTimestamp(lo) || local.lastUpdated || 0;
    const remoteTs = remoteItemTs;
    const winner = remoteTs > localTs ? ro : remoteTs < localTs ? lo : remoteIsNewerStore ? ro : lo;
    if (
      (lo.status !== 'completed' || ro.status !== 'completed') &&
      winner.status === 'completed'
    ) {
      const refundedVer = ro.status !== 'completed' ? ro : lo;
      mergedSalesMap.set(ro.id, refundedVer);
    } else {
      mergedSalesMap.set(ro.id, winner);
    }
  });

  const mergedSales = Array.from(mergedSalesMap.values()).sort(
    (a, b) => Date.parse(b.date || '') - Date.parse(a.date || '')
  );

  // 3. Merge Cash Shifts & Transactions
  const shiftHistoryMap = new Map<string, Shift>();
  const addShiftToMap = (s: Shift, storeTs: number) => {
    const prev = shiftHistoryMap.get(s.id);
    if (!prev) {
      shiftHistoryMap.set(s.id, s);
      return;
    }
    const txMap = new Map<string, Shift['cashTransactions'][number]>();
    (prev.cashTransactions || []).forEach((t) => txMap.set(t.id, t));
    (s.cashTransactions || []).forEach((t) => txMap.set(t.id, t));
    const prevTs = prev.updatedAt || (prev.closedAt ? Date.parse(prev.closedAt) : 0);
    const curTs = s.updatedAt || (s.closedAt ? Date.parse(s.closedAt) : storeTs);
    const base = curTs >= prevTs ? s : prev;
    shiftHistoryMap.set(s.id, {
      ...base,
      cashTransactions: Array.from(txMap.values()).sort(
        (a, b) => Date.parse(b.date || '') - Date.parse(a.date || '')
      )
    });
  };
  (local.cash.shiftsHistory || []).forEach((s) => addShiftToMap(s, local.lastUpdated));
  (remote.cash.shiftsHistory || []).forEach((s) => addShiftToMap(s, remote.lastUpdated));

  const localShift = local.cash.currentShift;
  const remoteShift = remote.cash.currentShift;
  let mergedCurrentShift: Shift;

  if (localShift && remoteShift) {
    if (localShift.id === remoteShift.id) {
      const txMap = new Map<string, Shift['cashTransactions'][number]>();
      (localShift.cashTransactions || []).forEach((t) => txMap.set(t.id, t));
      (remoteShift.cashTransactions || []).forEach((t) => txMap.set(t.id, t));
      const lTs = localShift.updatedAt || local.lastUpdated || 0;
      const rTs = remoteShift.updatedAt || remote.lastUpdated || 0;
      const winner =
        remoteShift.status === 'closed' && localShift.status !== 'closed'
          ? remoteShift
          : localShift.status === 'closed' && remoteShift.status !== 'closed'
          ? localShift
          : rTs >= lTs
          ? remoteShift
          : localShift;
      mergedCurrentShift = {
        ...winner,
        cashTransactions: Array.from(txMap.values()).sort(
          (a, b) => Date.parse(b.date || '') - Date.parse(a.date || '')
        )
      };
    } else {
      const localOpened = Date.parse(localShift.openedAt || '') || 0;
      const remoteOpened = Date.parse(remoteShift.openedAt || '') || 0;
      if (remoteOpened >= localOpened) {
        mergedCurrentShift = remoteShift;
        if (localShift.status === 'closed') addShiftToMap(localShift, local.lastUpdated);
      } else {
        mergedCurrentShift = localShift;
        if (remoteShift.status === 'closed') addShiftToMap(remoteShift, remote.lastUpdated);
      }
    }
  } else {
    mergedCurrentShift = remoteShift || localShift;
  }

  // Merge Emergency Sessions by ID
  const emgMap = new Map<string, EmergencyOpeningSession>();
  (local.cash.emergencySessions || []).forEach((e) => emgMap.set(e.id, e));
  (remote.cash.emergencySessions || []).forEach((e) => {
    const prev = emgMap.get(e.id);
    if (!prev) {
      emgMap.set(e.id, e);
    } else {
      const pick =
        e.status === 'closed' && prev.status !== 'closed'
          ? e
          : (e.ordersCount || 0) >= (prev.ordersCount || 0)
          ? e
          : prev;
      emgMap.set(e.id, pick);
    }
  });

  // Merge Daily Visitors by Date (newer store wins per date key, union across dates, capped to 90 days)
  const localVisitors = sanitizeDailyVisitorsMap(local.cash.dailyVisitorsByDate);
  const remoteVisitors = sanitizeDailyVisitorsMap(remote.cash.dailyVisitorsByDate);
  const mergedVisitorsRaw: Record<string, number> = {};
  const allVisitorDates = new Set([
    ...Object.keys(localVisitors),
    ...Object.keys(remoteVisitors)
  ]);
  allVisitorDates.forEach((dateKey) => {
    const hasL = Object.prototype.hasOwnProperty.call(localVisitors, dateKey);
    const hasR = Object.prototype.hasOwnProperty.call(remoteVisitors, dateKey);
    if (hasL && hasR) {
      mergedVisitorsRaw[dateKey] = remoteIsNewerStore
        ? remoteVisitors[dateKey]
        : localVisitors[dateKey];
    } else if (hasR) {
      mergedVisitorsRaw[dateKey] = remoteVisitors[dateKey];
    } else if (hasL) {
      mergedVisitorsRaw[dateKey] = localVisitors[dateKey];
    }
  });
  const mergedVisitors = sanitizeDailyVisitorsMap(mergedVisitorsRaw);

  // 4. Merge Credit Transactions by ID (respecting deletion tombstones & updatedAt)
  const deletedCreditTxs = options?.locallyDeletedCreditTxs ?? loadDeletedCreditTxTombstones();
  let mergedCreditTx: CreditTransaction[] | undefined;
  if (Array.isArray(local.creditTransactions) || Array.isArray(remote.creditTransactions)) {
    const txMap = new Map<string, CreditTransaction>();
    (local.creditTransactions || []).forEach((tx) => {
      const delTs = deletedCreditTxs[tx.id] || 0;
      const itemTs = tx.updatedAt || Date.parse(tx.date || '') || local.lastUpdated || 0;
      if (delTs > 0 && delTs >= itemTs) return;
      txMap.set(tx.id, tx);
    });
    (remote.creditTransactions || []).forEach((rTx) => {
      const delTs = deletedCreditTxs[rTx.id] || 0;
      const rTs = rTx.updatedAt || Date.parse(rTx.date || '') || remote.lastUpdated || 0;
      if (delTs > 0 && delTs >= rTs) return;
      const lTx = txMap.get(rTx.id);
      if (!lTx) {
        txMap.set(rTx.id, rTx);
        return;
      }
      const lTs = lTx.updatedAt || Date.parse(lTx.date || '') || local.lastUpdated || 0;
      const winner = rTs > lTs ? rTx : rTs < lTs ? lTx : remoteIsNewerStore ? rTx : lTx;
      txMap.set(rTx.id, winner);
    });
    mergedCreditTx = Array.from(txMap.values()).sort(
      (a, b) => (Date.parse(b.date || '') || 0) - (Date.parse(a.date || '') || 0)
    );
  }

  // 5. Merge Customers by ID (respecting deletion tombstones by ID & normalized name & per-customer updatedAt)
  const deletedCustomers = options?.locallyDeletedCustomers ?? loadDeletedCustomerTombstones();
  const deletedCustomerNames =
    options?.locallyDeletedCustomerNames ?? loadDeletedCustomerNameTombstones();
  let mergedCustomers: Customer[] | undefined;
  if (Array.isArray(local.customers) || Array.isArray(remote.customers)) {
    const custMap = new Map<string, Customer>();
    (local.customers || []).forEach((c) => {
      if (isCustomerDeletedByTombstones(c, deletedCustomers, deletedCustomerNames, local.lastUpdated || 0)) {
        return;
      }
      custMap.set(c.id, c);
    });
    (remote.customers || []).forEach((rc) => {
      if (isCustomerDeletedByTombstones(rc, deletedCustomers, deletedCustomerNames, remote.lastUpdated || 0)) {
        return;
      }
      const lc = custMap.get(rc.id);
      if (!lc) {
        custMap.set(rc.id, rc);
        return;
      }
      const rTs = rc.updatedAt || Date.parse(rc.createdAt || '') || remote.lastUpdated || 0;
      const lTs = lc.updatedAt || Date.parse(lc.createdAt || '') || local.lastUpdated || 0;
      const winner = rTs > lTs ? rc : rTs < lTs ? lc : remoteIsNewerStore ? rc : lc;
      custMap.set(rc.id, winner);
    });
    mergedCustomers = Array.from(custMap.values());
  }

  // 6. Merge Categories by ID (preserving local image if remote stripped base64)
  let mergedCategories: Category[] | undefined;
  if (Array.isArray(local.categories) || Array.isArray(remote.categories)) {
    const catMap = new Map<string, Category>();
    (local.categories || []).forEach((c) => catMap.set(c.id, c));
    (remote.categories || []).forEach((rc) => {
      const lc = catMap.get(rc.id);
      if (!lc) {
        catMap.set(rc.id, rc);
        return;
      }
      const winner = remoteIsNewerStore ? rc : lc;
      const preservedImage = winner.image || lc.image || rc.image;
      catMap.set(rc.id, preservedImage ? { ...winner, image: preservedImage } : winner);
    });
    mergedCategories = Array.from(catMap.values());
  }

  // 7. Merge Expenses by ID
  let mergedExpenses: Expense[] | undefined;
  if (Array.isArray(local.expenses) || Array.isArray(remote.expenses)) {
    const expMap = new Map<string, Expense>();
    (local.expenses || []).forEach((e) => expMap.set(e.id, e));
    (remote.expenses || []).forEach((re) => {
      const le = expMap.get(re.id);
      if (!le) {
        expMap.set(re.id, re);
        return;
      }
      const lTs = le.updatedAt || Date.parse(le.createdAt || '') || local.lastUpdated || 0;
      const rTs = re.updatedAt || Date.parse(re.createdAt || '') || remote.lastUpdated || 0;
      const winner = rTs > lTs ? re : rTs < lTs ? le : remoteIsNewerStore ? re : le;
      expMap.set(re.id, winner);
    });
    mergedExpenses = Array.from(expMap.values()).sort(
      (a, b) => Date.parse(b.createdAt || b.date || '') - Date.parse(a.createdAt || a.date || '')
    );
  }

  // 8. Merge Supplier Invoices by ID (preferring latest update or higher paidAmount when timestamps tie)
  let mergedSupplierInvoices: SupplierInvoice[] | undefined;
  if (Array.isArray(local.supplierInvoices) || Array.isArray(remote.supplierInvoices)) {
    const invMap = new Map<string, SupplierInvoice>();
    (local.supplierInvoices || []).forEach((inv) => invMap.set(inv.id, inv));
    (remote.supplierInvoices || []).forEach((ri) => {
      const li = invMap.get(ri.id);
      if (!li) {
        invMap.set(ri.id, ri);
        return;
      }
      const lTs = li.updatedAt || Date.parse(li.createdAt || '') || local.lastUpdated || 0;
      const rTs = ri.updatedAt || Date.parse(ri.createdAt || '') || remote.lastUpdated || 0;
      const winner =
        rTs > lTs
          ? ri
          : rTs < lTs
          ? li
          : (ri.paidAmount || 0) > (li.paidAmount || 0)
          ? ri
          : (li.paidAmount || 0) > (ri.paidAmount || 0)
          ? li
          : remoteIsNewerStore
          ? ri
          : li;
      invMap.set(ri.id, winner);
    });
    mergedSupplierInvoices = Array.from(invMap.values()).sort(
      (a, b) => Date.parse(b.createdAt || b.date || '') - Date.parse(a.createdAt || a.date || '')
    );
  }

  // 9. Merge Suppliers Directory by ID
  let mergedSuppliers: SupplierProfile[] | undefined;
  if (Array.isArray(local.suppliers) || Array.isArray(remote.suppliers)) {
    const supMap = new Map<string, SupplierProfile>();
    (local.suppliers || []).forEach((s) => supMap.set(s.id, s));
    (remote.suppliers || []).forEach((rs) => {
      const ls = supMap.get(rs.id);
      if (!ls) {
        supMap.set(rs.id, rs);
        return;
      }
      const lTs = Date.parse(ls.updatedAt || ls.createdAt || '') || local.lastUpdated || 0;
      const rTs = Date.parse(rs.updatedAt || rs.createdAt || '') || remote.lastUpdated || 0;
      const winner = rTs > lTs ? rs : rTs < lTs ? ls : remoteIsNewerStore ? rs : ls;
      supMap.set(rs.id, winner);
    });
    mergedSuppliers = Array.from(supMap.values());
  }

  // 10. Merge Remise Box wallets & history by ID/timestamp
  let mergedRemiseBox: RemiseBoxData | undefined;
  if (local.remiseBox || remote.remiseBox) {
    const localWallets = local.remiseBox?.wallets || {};
    const remoteWallets = remote.remiseBox?.wallets || {};
    const mergedWallets: Record<string, RemiseWallet> = { ...localWallets };
    Object.entries(remoteWallets).forEach(([company, rw]) => {
      const lw = mergedWallets[company];
      if (!lw) {
        mergedWallets[company] = rw;
        return;
      }
      const lTs = Date.parse(lw.updatedAt || '') || local.lastUpdated || 0;
      const rTs = Date.parse(rw.updatedAt || '') || remote.lastUpdated || 0;
      const winner = rTs > lTs ? rw : rTs < lTs ? lw : remoteIsNewerStore ? rw : lw;
      mergedWallets[company] = {
        ...winner,
        vendors: { ...(lw.vendors || {}), ...(rw.vendors || {}) },
        vendorCodes: { ...(lw.vendorCodes || {}), ...(rw.vendorCodes || {}) },
        goal: winner.goal ?? lw.goal ?? rw.goal
      };
    });

    const histMap = new Map<string, RemiseHistoryEntry>();
    (local.remiseBox?.history || []).forEach((h) => histMap.set(h.id, h));
    (remote.remiseBox?.history || []).forEach((h) => {
      if (!histMap.has(h.id)) histMap.set(h.id, h);
    });
    const mergedHistory = Array.from(histMap.values()).sort(
      (a, b) => Date.parse(b.date || '') - Date.parse(a.date || '')
    );

    mergedRemiseBox = {
      wallets: mergedWallets,
      history: mergedHistory
    };
  }

  // 11. Merge Shop Ear Requests by ID
  let mergedShopEar: ShopEarRequest[] | undefined;
  if (Array.isArray(local.shopEarRequests) || Array.isArray(remote.shopEarRequests)) {
    const earMap = new Map<string, ShopEarRequest>();
    (local.shopEarRequests || []).forEach((r) => earMap.set(r.id, r));
    (remote.shopEarRequests || []).forEach((rr) => {
      const lr = earMap.get(rr.id);
      if (!lr) {
        earMap.set(rr.id, rr);
        return;
      }
      const lTs = lr.updatedAt || Date.parse(lr.notifiedAt || lr.arrivedAt || lr.requestedAt || '') || local.lastUpdated || 0;
      const rTs = rr.updatedAt || Date.parse(rr.notifiedAt || rr.arrivedAt || rr.requestedAt || '') || remote.lastUpdated || 0;
      earMap.set(rr.id, rTs > lTs ? rr : rTs < lTs ? lr : remoteIsNewerStore ? rr : lr);
    });
    mergedShopEar = Array.from(earMap.values()).sort(
      (a, b) => Date.parse(b.requestedAt || '') - Date.parse(a.requestedAt || '')
    );
  }

  // 12. Merge Stock Movements by ID
  let mergedStockMovements: StockMovement[] | undefined;
  if (Array.isArray(local.stockMovements) || Array.isArray(remote.stockMovements)) {
    const movMap = new Map<string, StockMovement>();
    (local.stockMovements || []).forEach((m) => movMap.set(m.id, m));
    (remote.stockMovements || []).forEach((rm) => {
      if (!movMap.has(rm.id)) movMap.set(rm.id, rm);
    });
    mergedStockMovements = Array.from(movMap.values())
      .sort((a, b) => Date.parse(b.date || '') - Date.parse(a.date || ''))
      .slice(0, 250);
  }

  // 13. Merge Held Tickets by ID (newer wins)
  let mergedHeldTickets: HeldTicket[] | undefined;
  if (Array.isArray(local.heldTickets) || Array.isArray(remote.heldTickets)) {
    const heldMap = new Map<string, HeldTicket>();
    (local.heldTickets || []).forEach((h) => heldMap.set(h.id, h));
    (remote.heldTickets || []).forEach((rh) => {
      const lh = heldMap.get(rh.id);
      if (!lh) {
        heldMap.set(rh.id, rh);
        return;
      }
      const lTs = lh.updatedAt || Date.parse(lh.date || '') || local.lastUpdated || 0;
      const rTs = rh.updatedAt || Date.parse(rh.date || '') || remote.lastUpdated || 0;
      heldMap.set(rh.id, rTs >= lTs ? rh : lh);
    });
    mergedHeldTickets = Array.from(heldMap.values()).sort(
      (a, b) => Date.parse(b.date || '') - Date.parse(a.date || '')
    );
  }

  // 14. Merge Staff Users by ID (preserving newer RBAC / PIN hash)
  let mergedStaffUsers: CloudSyncedStaffUser[] | undefined;
  if (Array.isArray(local.staffUsers) || Array.isArray(remote.staffUsers)) {
    const staffMap = new Map<string, CloudSyncedStaffUser>();
    (local.staffUsers || []).forEach((u) => staffMap.set(u.id, u));
    (remote.staffUsers || []).forEach((ru) => {
      const lu = staffMap.get(ru.id);
      if (!lu) {
        staffMap.set(ru.id, ru);
        return;
      }
      const lTs = lu.updatedAt || Date.parse(lu.createdAt || '') || local.lastUpdated || 0;
      const rTs = ru.updatedAt || Date.parse(ru.createdAt || '') || remote.lastUpdated || 0;
      staffMap.set(ru.id, rTs > lTs ? ru : rTs < lTs ? lu : remoteIsNewerStore ? ru : lu);
    });
    mergedStaffUsers = Array.from(staffMap.values()).slice(0, 30);
  }

  // 15. Merge Settings (preserving local storeLogo & local managerPin)
  let mergedSettings: Partial<StoreSettings> | undefined;
  if (local.settings || remote.settings) {
    const lSet = local.settings || {};
    const rSet = remote.settings || {};
    const lTs = Number(lSet.updatedAt) || local.lastUpdated || 0;
    const rTs = Number(rSet.updatedAt) || remote.lastUpdated || 0;
    const winner = rTs > lTs ? { ...lSet, ...rSet } : rTs < lTs ? { ...rSet, ...lSet } : remoteIsNewerStore ? { ...lSet, ...rSet } : { ...rSet, ...lSet };
    const preservedLogo = winner.storeLogo || lSet.storeLogo || rSet.storeLogo;
    const preservedManagerPin = lSet.managerPin || rSet.managerPin;
    mergedSettings = {
      ...winner,
      ...(preservedLogo ? { storeLogo: preservedLogo } : {}),
      ...(preservedManagerPin ? { managerPin: preservedManagerPin } : {})
    };
  }

  // 16. Merge Security Config (mahalPinHash & managerPinHash by updatedAt)
  let mergedSecurityConfig: CloudSecurityConfig | undefined;
  if (local.securityConfig || remote.securityConfig) {
    const lSec = local.securityConfig || {};
    const rSec = remote.securityConfig || {};
    const lTs = Number(lSec.updatedAt) || local.lastUpdated || 0;
    const rTs = Number(rSec.updatedAt) || remote.lastUpdated || 0;
    mergedSecurityConfig = rTs >= lTs ? { ...lSec, ...rSec } : { ...rSec, ...lSec };
  }

  const out: LocalStoreSyncPayload = {
    products: Array.from(mergedProductsMap.values()),
    sales: mergedSales,
    cash: {
      currentShift: mergedCurrentShift,
      shiftsHistory: Array.from(shiftHistoryMap.values()).sort(
        (a, b) => Date.parse(b.openedAt || '') - Date.parse(a.openedAt || '')
      ),
      emergencySessions: Array.from(emgMap.values()).sort(
        (a, b) => Date.parse(b.openedAt || '') - Date.parse(a.openedAt || '')
      ),
      dailyVisitorsByDate: mergedVisitors
    },
    lastUpdated: Math.max(local.lastUpdated || 0, remote.lastUpdated || 0),
    updatedBy: remoteIsNewerStore ? remote.updatedBy : local.updatedBy
  };

  if (mergedCustomers) out.customers = mergedCustomers;
  if (mergedCreditTx) out.creditTransactions = mergedCreditTx;
  if (mergedCategories) out.categories = mergedCategories;
  if (mergedExpenses) out.expenses = mergedExpenses;
  if (mergedSupplierInvoices) out.supplierInvoices = mergedSupplierInvoices;
  if (mergedSuppliers) out.suppliers = mergedSuppliers;
  if (mergedRemiseBox) out.remiseBox = mergedRemiseBox;
  if (mergedSettings) out.settings = mergedSettings;
  if (mergedShopEar) out.shopEarRequests = mergedShopEar;
  if (mergedStockMovements) out.stockMovements = mergedStockMovements;
  if (mergedHeldTickets) out.heldTickets = mergedHeldTickets;
  if (mergedStaffUsers) out.staffUsers = mergedStaffUsers;
  if (mergedSecurityConfig) out.securityConfig = mergedSecurityConfig;

  return out;
}

export function sanitizeDevicesMap(
  rawDevices: unknown
): Record<string, ConnectedDeviceInfo> {
  if (!rawDevices || typeof rawDevices !== 'object' || Array.isArray(rawDevices)) {
    return {};
  }
  const out: Record<string, ConnectedDeviceInfo> = {};
  Object.entries(rawDevices as Record<string, unknown>)
    .slice(0, 48)
    .forEach(([key, val]) => {
      if (!val || typeof val !== 'object') return;
      const d = val as Partial<ConnectedDeviceInfo>;
      out[key] = {
        deviceId: typeof d.deviceId === 'string' ? d.deviceId.slice(0, 64) : key.slice(0, 64),
        deviceName: typeof d.deviceName === 'string' ? d.deviceName.slice(0, 64) : key,
        userAgent: typeof d.userAgent === 'string' ? d.userAgent.slice(0, 64) : 'POS',
        cashierName: typeof d.cashierName === 'string' ? d.cashierName.slice(0, 64) : 'كاشير',
        lastActivity: typeof d.lastActivity === 'string' ? d.lastActivity.slice(0, 120) : 'متصل',
        lastSyncAt:
          typeof d.lastSyncAt === 'string' ? d.lastSyncAt : new Date().toISOString(),
        lastUpdatedMs: Number(d.lastUpdatedMs) || 0,
        online: d.online !== false
      };
    });
  return out;
}

function parseRemoteDocData(
  data: Partial<FirestoreStoreDocument>,
  fallbackOwnerUid = '',
  fallbackOwnerEmail = ''
): FirestoreStoreDocument {
  return {
    products: Array.isArray(data.products) ? data.products : [],
    sales: Array.isArray(data.sales) ? data.sales : [],
    cash:
      data.cash && typeof data.cash === 'object'
        ? {
            ...(data.cash as FirestoreCashState),
            dailyVisitorsByDate: sanitizeDailyVisitorsMap(
              (data.cash as FirestoreCashState).dailyVisitorsByDate
            )
          }
        : ({} as FirestoreCashState),
    customers: Array.isArray(data.customers) ? data.customers : undefined,
    creditTransactions: Array.isArray(data.creditTransactions)
      ? data.creditTransactions
      : undefined,
    categories: Array.isArray(data.categories) ? data.categories : undefined,
    expenses: Array.isArray(data.expenses) ? data.expenses : undefined,
    supplierInvoices: Array.isArray(data.supplierInvoices) ? data.supplierInvoices : undefined,
    suppliers: Array.isArray(data.suppliers) ? data.suppliers : undefined,
    remiseBox:
      data.remiseBox && typeof data.remiseBox === 'object'
        ? {
            wallets:
              data.remiseBox.wallets && typeof data.remiseBox.wallets === 'object'
                ? data.remiseBox.wallets
                : {},
            history: Array.isArray(data.remiseBox.history) ? data.remiseBox.history : []
          }
        : undefined,
    settings:
      data.settings && typeof data.settings === 'object' && !Array.isArray(data.settings)
        ? (data.settings as Partial<StoreSettings>)
        : undefined,
    shopEarRequests: Array.isArray(data.shopEarRequests) ? data.shopEarRequests : undefined,
    stockMovements: Array.isArray(data.stockMovements) ? data.stockMovements : undefined,
    heldTickets: Array.isArray(data.heldTickets) ? data.heldTickets : undefined,
    staffUsers: Array.isArray(data.staffUsers) ? data.staffUsers : undefined,
    securityConfig:
      data.securityConfig && typeof data.securityConfig === 'object'
        ? data.securityConfig
        : undefined,
    lastUpdated: Number(data.lastUpdated) || 0,
    updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : '',
    devices: sanitizeDevicesMap(data.devices),
    ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : fallbackOwnerUid,
    ownerEmail: typeof data.ownerEmail === 'string' ? data.ownerEmail : fallbackOwnerEmail,
    allowedEmails: Array.isArray(data.allowedEmails)
      ? data.allowedEmails.filter((e): e is string => typeof e === 'string').slice(0, 20)
      : []
  };
}

export function subscribeStoreSyncDoc(
  onRemoteData: (
    docData: FirestoreStoreDocument | null,
    meta: { fromCache: boolean; hasPendingWrites: boolean }
  ) => void,
  onSyncError: (errMsg: string) => void,
  storeDocId: string = FIRESTORE_STORE_DOC_ID
): Unsubscribe {
  const targetDocId = isValidStoreDocIdString(storeDocId) ? storeDocId : FIRESTORE_STORE_DOC_ID;
  const targetPath = `${FIRESTORE_COLLECTION}/${targetDocId}`;
  const ref = doc(db, FIRESTORE_COLLECTION, targetDocId);
  return onSnapshot(
    ref,
    { includeMetadataChanges: true },
    (snapshot) => {
      const meta = {
        fromCache: snapshot.metadata.fromCache,
        hasPendingWrites: snapshot.metadata.hasPendingWrites
      };
      if (!snapshot.exists()) {
        onRemoteData(null, meta);
        return;
      }
      const parsed = parseRemoteDocData(snapshot.data() as Partial<FirestoreStoreDocument>);
      onRemoteData(parsed, meta);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, targetPath);
      } catch (wrapped) {
        onSyncError(wrapped instanceof Error ? wrapped.message : String(error));
      }
    }
  );
}

export async function pushMergedStoreToFirestore(params: {
  user: User;
  localPayload: LocalStoreSyncPayload;
  cachedRemoteDoc: FirestoreStoreDocument | null;
  deviceId: string;
  deviceName: string;
  cashierName: string;
  activityLabel: string;
  online?: boolean;
  storeDocId?: string;
  overwriteRemoteStore?: boolean;
  kadiDeletedSnapshots?: Record<string, { id: string; deletedAt: number; barcode?: string }>;
}): Promise<FirestoreStoreDocument> {
  const {
    user,
    localPayload,
    cachedRemoteDoc,
    deviceId,
    deviceName,
    cashierName,
    activityLabel,
    online = true,
    storeDocId,
    overwriteRemoteStore = false,
    kadiDeletedSnapshots
  } = params;

  const targetDocId =
    storeDocId && isValidStoreDocIdString(storeDocId)
      ? storeDocId
      : resolveActiveStoreDocId(user.uid);
  const targetPath = `${FIRESTORE_COLLECTION}/${targetDocId}`;
  const storeRef = doc(db, FIRESTORE_COLLECTION, targetDocId);

  try {
    const written = await runWithTimeout(
      runTransaction(db, async (transaction) => {
        const snap = await transaction.get(storeRef);
        const baseRemote = snap.exists()
          ? parseRemoteDocData(
              snap.data() as Partial<FirestoreStoreDocument>,
              user.uid,
              user.email || ''
            )
          : cachedRemoteDoc;

        const merged =
          baseRemote && !overwriteRemoteStore
            ? mergePosStoreData(localPayload, baseRemote, {
                previouslySyncedProductIds: loadKnownCloudProductIds(),
                locallyDeleted: loadDeletedProductTombstones(),
                kadiDeletedSnapshots,
                locallyDeletedCustomers: loadDeletedCustomerTombstones(),
                locallyDeletedCustomerNames: loadDeletedCustomerNameTombstones(),
                locallyDeletedCreditTxs: loadDeletedCreditTxTombstones(),
                locallyDeletedOrders: loadDeletedOrderTombstones()
              })
            : localPayload;

        const nowMs = Date.now();
        const nowIso = new Date(nowMs).toISOString();
        // NEVER store products array inside parent kadi_pos/{storeId} doc — products live in subcollection
        const compact = compactStoreForFirestore({
          ...merged,
          products: [],
          lastUpdated: Math.max(nowMs, merged.lastUpdated || 0),
          updatedBy: `${deviceId} · ${cashierName}`.slice(0, 160)
        });

        const existingDevices = sanitizeDevicesMap(baseRemote?.devices);
        // Keep max 45 other devices sorted by most recent activity
        const deviceEntries = Object.entries(existingDevices)
          .filter(([k]) => k !== deviceId)
          .sort((a, b) => (b[1].lastUpdatedMs || 0) - (a[1].lastUpdatedMs || 0))
          .slice(0, 45);

        const nextDevices: Record<string, ConnectedDeviceInfo> = Object.fromEntries(deviceEntries);
        nextDevices[deviceId] = {
          deviceId,
          deviceName: deviceName.slice(0, 64),
          userAgent: getShortDevicePlatform().slice(0, 64),
          cashierName: cashierName.slice(0, 64),
          lastActivity: activityLabel.slice(0, 120),
          lastSyncAt: nowIso,
          lastUpdatedMs: nowMs,
          online
        };

        const isOwnerAccount = !baseRemote || baseRemote.ownerUid === user.uid;
        const effectiveSettings = isOwnerAccount ? compact.settings : baseRemote?.settings;
        const effectiveStaffUsers = isOwnerAccount ? compact.staffUsers : baseRemote?.staffUsers;
        const effectiveSecurityConfig = isOwnerAccount
          ? compact.securityConfig
          : baseRemote?.securityConfig;

        const docToWrite: Record<string, unknown> = {
          sales: compact.sales,
          cash: compact.cash,
          ...(compact.customers ? { customers: compact.customers } : {}),
          ...(compact.creditTransactions ? { creditTransactions: compact.creditTransactions } : {}),
          ...(compact.categories ? { categories: compact.categories } : {}),
          ...(compact.expenses ? { expenses: compact.expenses } : {}),
          ...(compact.supplierInvoices ? { supplierInvoices: compact.supplierInvoices } : {}),
          ...(compact.suppliers ? { suppliers: compact.suppliers } : {}),
          ...(compact.remiseBox ? { remiseBox: compact.remiseBox } : {}),
          ...(compact.shopEarRequests ? { shopEarRequests: compact.shopEarRequests } : {}),
          ...(compact.stockMovements ? { stockMovements: compact.stockMovements } : {}),
          ...(compact.heldTickets ? { heldTickets: compact.heldTickets } : {}),
          ...(effectiveSettings ? { settings: effectiveSettings } : {}),
          ...(effectiveStaffUsers ? { staffUsers: effectiveStaffUsers } : {}),
          ...(effectiveSecurityConfig ? { securityConfig: effectiveSecurityConfig } : {}),
          lastUpdated: compact.lastUpdated,
          updatedBy: compact.updatedBy,
          devices: nextDevices,
          ownerUid: baseRemote?.ownerUid || user.uid,
          ownerEmail: baseRemote?.ownerEmail || user.email || '',
          allowedEmails: (baseRemote?.allowedEmails || []).slice(0, 20),
          serverSyncedAt: serverTimestamp()
        };

        // Write parent doc WITHOUT products array so parent stays lightweight under 1MB limit
        transaction.set(storeRef, docToWrite, { merge: false });
        return {
          ...docToWrite,
          products: []
        } as unknown as FirestoreStoreDocument;
      }),
      10_000,
      'انتهت مهلة حفظ بيانات المتجر في Firestore (10 ثوانٍ)'
    );

    clearPendingCloudSyncFlag();
    return written;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, targetPath);
  }
}

export async function updateDeviceRegistryOnly(params: {
  user: User;
  cachedRemoteDoc?: FirestoreStoreDocument | null;
  nextDevices?: Record<string, ConnectedDeviceInfo>;
  transformDevices?: (
    latestDevices: Record<string, ConnectedDeviceInfo>
  ) => Record<string, ConnectedDeviceInfo>;
  nextAllowedEmails?: string[];
  deviceId: string;
  cashierName: string;
  activityLabel: string;
  storeDocId?: string;
}): Promise<FirestoreStoreDocument> {
  const targetDocId =
    params.storeDocId && isValidStoreDocIdString(params.storeDocId)
      ? params.storeDocId
      : resolveActiveStoreDocId(params.user.uid);
  const targetPath = `${FIRESTORE_COLLECTION}/${targetDocId}`;
  const storeRef = doc(db, FIRESTORE_COLLECTION, targetDocId);
  try {
    return await runWithTimeout(
      runTransaction(db, async (transaction) => {
        const snap = await transaction.get(storeRef);
        const base = snap.exists()
          ? parseRemoteDocData(
              snap.data() as Partial<FirestoreStoreDocument>,
              params.user.uid,
              params.user.email || ''
            )
          : params.cachedRemoteDoc;

        if (!base) {
          throw new Error('لا توجد بيانات متجر سحابية بعد لتحديث الأجهزة.');
        }

        const latestDevices = sanitizeDevicesMap(base.devices);
        const computedDevices = params.transformDevices
          ? params.transformDevices(latestDevices)
          : params.nextDevices ?? latestDevices;

        const nowMs = Date.now();
        const payload: Record<string, unknown> = {
          sales: base.sales,
          cash: base.cash,
          ...(base.customers ? { customers: base.customers } : {}),
          ...(base.creditTransactions ? { creditTransactions: base.creditTransactions } : {}),
          ...(base.categories ? { categories: base.categories } : {}),
          ...(base.expenses ? { expenses: base.expenses } : {}),
          ...(base.supplierInvoices ? { supplierInvoices: base.supplierInvoices } : {}),
          ...(base.suppliers ? { suppliers: base.suppliers } : {}),
          ...(base.remiseBox ? { remiseBox: base.remiseBox } : {}),
          ...(base.settings ? { settings: base.settings } : {}),
          ...(base.shopEarRequests ? { shopEarRequests: base.shopEarRequests } : {}),
          ...(base.stockMovements ? { stockMovements: base.stockMovements } : {}),
          ...(base.heldTickets ? { heldTickets: base.heldTickets } : {}),
          ...(base.staffUsers ? { staffUsers: base.staffUsers } : {}),
          ...(base.securityConfig ? { securityConfig: base.securityConfig } : {}),
          lastUpdated: Math.max(nowMs, base.lastUpdated || 0),
          updatedBy: `${params.deviceId} · ${params.cashierName}`.slice(0, 160),
          devices: sanitizeDevicesMap(computedDevices),
          ownerUid: base.ownerUid || params.user.uid,
          ownerEmail: base.ownerEmail || params.user.email || '',
          allowedEmails: (params.nextAllowedEmails ?? base.allowedEmails ?? [])
            .map((e) => e.trim().toLowerCase())
            .filter(Boolean)
            .slice(0, 20),
          serverSyncedAt: serverTimestamp()
        };

        transaction.set(storeRef, payload, { merge: false });
        return {
          ...payload,
          products: []
        } as unknown as FirestoreStoreDocument;
      }),
      10_000,
      'انتهت مهلة تحديث الأجهزة في Firestore'
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, targetPath);
  }
}

export async function fetchRemoteStoreOnce(
  storeDocId: string = FIRESTORE_STORE_DOC_ID
): Promise<FirestoreStoreDocument | null> {
  const targetDocId = isValidStoreDocIdString(storeDocId) ? storeDocId : FIRESTORE_STORE_DOC_ID;
  const targetPath = `${FIRESTORE_COLLECTION}/${targetDocId}`;
  const storeRef = doc(db, FIRESTORE_COLLECTION, targetDocId);
  try {
    const snap = await runWithTimeout(
      getDoc(storeRef),
      10_000,
      'انتهت مهلة قراءة بيانات المتجر من Firestore (10 ثوانٍ)'
    );
    if (!snap.exists()) return null;
    return parseRemoteDocData(snap.data() as Partial<FirestoreStoreDocument>);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, targetPath);
  }
}

// =========================================================================
// Monthly Archive Subcollection: /kadi_pos/{docId}/archives/month_YYYY_MM
// =========================================================================
export function formatMonthlyArchiveDocId(monthKey: string): string {
  const clean = monthKey.trim();
  return `month_${clean.replace(/[^0-9]/g, '_')}`;
}

export async function archiveMonthToFirestore(params: {
  user: User;
  storeDocId: string;
  monthKey: string;
  sales: Order[];
  expenses: Expense[];
  supplierInvoices: SupplierInvoice[];
  shifts: Shift[];
  cashierName: string;
  ownerUid: string;
}): Promise<MonthlyArchiveSummary> {
  if (!/^\d{4}-\d{2}$/.test(params.monthKey)) {
    throw new Error('صيغة الشهر غير صالحة (يجب أن تكون YYYY-MM)');
  }
  const targetDocId = isValidStoreDocIdString(params.storeDocId)
    ? params.storeDocId
    : resolveActiveStoreDocId(params.user.uid);
  const archiveId = formatMonthlyArchiveDocId(params.monthKey);
  const targetPath = `${FIRESTORE_COLLECTION}/${targetDocId}/archives/${archiveId}`;
  const archiveRef = doc(db, FIRESTORE_COLLECTION, targetDocId, 'archives', archiveId);

  const compactSales = params.sales
    .slice(0, 1500)
    .map((o) => {
      const { zatcaQrString: _qr, ...rest } = o;
      return stripUndefinedDeep(rest as Order);
    });
  const compactExpenses = params.expenses
    .slice(0, 600)
    .map((e) => stripUndefinedDeep({ ...e }));
  const compactInvoices = params.supplierInvoices
    .slice(0, 500)
    .map((inv) => stripUndefinedDeep({ ...inv }));
  const compactShifts = params.shifts
    .slice(0, 150)
    .map((s) => stripUndefinedDeep({ ...s }));

  const totalRevenue = Number(
    compactSales
      .filter((o) => o.status === 'completed')
      .reduce((s, o) => s + (o.grandTotal || 0), 0)
      .toFixed(2)
  );
  const totalExpenses = Number(
    compactExpenses.reduce((s, e) => s + (e.amount || 0), 0).toFixed(2)
  );

  try {
    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(archiveRef);
      const existingData = snap.exists() ? (snap.data() as Partial<MonthlyArchiveDocument>) : null;

      // Merge any previously archived records for that same month ID-by-ID
      const mergedSalesMap = new Map<string, Order>();
      (existingData?.sales || []).forEach((o) => mergedSalesMap.set(o.id, o));
      compactSales.forEach((o) => mergedSalesMap.set(o.id, o));

      const mergedExpMap = new Map<string, Expense>();
      (existingData?.expenses || []).forEach((e) => mergedExpMap.set(e.id, e));
      compactExpenses.forEach((e) => mergedExpMap.set(e.id, e));

      const mergedInvMap = new Map<string, SupplierInvoice>();
      (existingData?.supplierInvoices || []).forEach((i) => mergedInvMap.set(i.id, i));
      compactInvoices.forEach((i) => mergedInvMap.set(i.id, i));

      const mergedShiftMap = new Map<string, Shift>();
      (existingData?.shifts || []).forEach((s) => mergedShiftMap.set(s.id, s));
      compactShifts.forEach((s) => mergedShiftMap.set(s.id, s));

      const finalSales = Array.from(mergedSalesMap.values()).slice(0, 1500);
      const finalExpenses = Array.from(mergedExpMap.values()).slice(0, 600);
      const finalInvoices = Array.from(mergedInvMap.values()).slice(0, 500);
      const finalShifts = Array.from(mergedShiftMap.values()).slice(0, 150);

      const mergedRevenue = Number(
        finalSales
          .filter((o) => o.status === 'completed')
          .reduce((s, o) => s + (o.grandTotal || 0), 0)
          .toFixed(2)
      );
      const mergedExpensesTotal = Number(
        finalExpenses.reduce((s, e) => s + (e.amount || 0), 0).toFixed(2)
      );

      const docPayload: MonthlyArchiveDocument = {
        monthKey: params.monthKey,
        sales: finalSales,
        expenses: finalExpenses,
        supplierInvoices: finalInvoices,
        shifts: finalShifts,
        ordersCount: finalSales.length,
        totalRevenue: mergedRevenue,
        totalExpenses: mergedExpensesTotal,
        archivedBy: `${getOrCreateDeviceId()} · ${params.cashierName}`.slice(0, 160),
        ownerUid: existingData?.ownerUid || params.ownerUid || params.user.uid,
        archivedAt: existingData?.archivedAt || serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      transaction.set(archiveRef, docPayload, { merge: false });
    });

    return {
      id: archiveId,
      monthKey: params.monthKey,
      ordersCount: compactSales.length,
      totalRevenue,
      totalExpenses,
      archivedAtIso: new Date().toISOString(),
      archivedBy: params.cashierName
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, targetPath);
  }
}

export async function listMonthlyArchivesFromFirestore(params: {
  storeDocId: string;
  ownerUid: string;
}): Promise<MonthlyArchiveSummary[]> {
  const targetDocId = isValidStoreDocIdString(params.storeDocId)
    ? params.storeDocId
    : FIRESTORE_STORE_DOC_ID;
  const targetPath = `${FIRESTORE_COLLECTION}/${targetDocId}/archives`;
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTION, targetDocId, 'archives'),
      where('ownerUid', '==', params.ownerUid),
      limit(36)
    );
    const snaps = await getDocs(q);
    return snaps.docs
      .map((d) => {
        const data = d.data() as Partial<MonthlyArchiveDocument> & {
          updatedAt?: { toDate?: () => Date };
        };
        const updatedIso =
          data.updatedAt && typeof data.updatedAt.toDate === 'function'
            ? data.updatedAt.toDate().toISOString()
            : '';
        return {
          id: d.id,
          monthKey: String(data.monthKey || ''),
          ordersCount: Number(data.ordersCount) || 0,
          totalRevenue: Number(data.totalRevenue) || 0,
          totalExpenses: Number(data.totalExpenses) || 0,
          archivedAtIso: updatedIso,
          archivedBy: String(data.archivedBy || '')
        };
      })
      .filter((x) => /^\d{4}-\d{2}$/.test(x.monthKey))
      .sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, targetPath);
  }
}

export async function loadMonthlyArchiveFromFirestore(params: {
  storeDocId: string;
  monthKey: string;
}): Promise<MonthlyArchiveDocument | null> {
  const targetDocId = isValidStoreDocIdString(params.storeDocId)
    ? params.storeDocId
    : FIRESTORE_STORE_DOC_ID;
  const archiveId = formatMonthlyArchiveDocId(params.monthKey);
  const targetPath = `${FIRESTORE_COLLECTION}/${targetDocId}/archives/${archiveId}`;
  try {
    const snap = await getDoc(doc(db, FIRESTORE_COLLECTION, targetDocId, 'archives', archiveId));
    if (!snap.exists()) return null;
    return snap.data() as MonthlyArchiveDocument;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, targetPath);
  }
}

// =========================================================================
// Primary Product Subcollection: /kadi_pos/{docId}/products/{productId}
// Firestore is the primary source of truth for products, prices, photos (URL),
// stock levels, and expiry dates across all devices.
// =========================================================================
const VALID_UNIT_TYPES = new Set(['piece', 'kg', 'gram', 'liter', 'box']);

export function normalizeProductDocId(rawId: string): string {
  const cleaned = String(rawId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  return cleaned || `prod_${Date.now()}`;
}

export function loadPendingProductSyncIds(): string[] {
  try {
    const raw = localStorage.getItem(PENDING_PRODUCT_WRITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(
      new Set(parsed.filter((id): id is string => typeof id === 'string' && id.trim().length > 0))
    );
  } catch {
    return [];
  }
}

export function enqueuePendingProductSyncId(productId: string): string[] {
  const cleanId = (productId || '').trim();
  if (!cleanId) return loadPendingProductSyncIds();
  const next = Array.from(new Set([...loadPendingProductSyncIds(), cleanId]));
  safeLocalStorageSet(PENDING_PRODUCT_WRITES_KEY, JSON.stringify(next));
  return next;
}

export function clearPendingProductSyncId(productId: string): string[] {
  const cleanId = (productId || '').trim();
  const next = loadPendingProductSyncIds().filter((id) => id !== cleanId);
  try {
    if (next.length === 0) {
      localStorage.removeItem(PENDING_PRODUCT_WRITES_KEY);
    } else {
      safeLocalStorageSet(PENDING_PRODUCT_WRITES_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore
  }
  return next;
}

function isRemoteHttpUrl(val?: string | null): val is string {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  return /^https?:\/\//i.test(trimmed) && trimmed.length <= 2048;
}

function isValidFirestoreImageBase64(val?: unknown): val is string {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  return (
    trimmed.length > 0 &&
    trimmed.length < MAX_FIRESTORE_BASE64_LIMIT_BYTES &&
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)
  );
}

function parseTimestampMillis(rawValue: unknown, fallbackMs = Date.now()): number {
  if (typeof rawValue === 'number' && Number.isFinite(rawValue)) return rawValue;
  if (
    rawValue &&
    typeof rawValue === 'object' &&
    typeof (rawValue as { toMillis?: () => number }).toMillis === 'function'
  ) {
    return (rawValue as { toMillis: () => number }).toMillis();
  }
  if (
    rawValue &&
    typeof rawValue === 'object' &&
    typeof (rawValue as { seconds?: number }).seconds === 'number'
  ) {
    return (rawValue as { seconds: number }).seconds * 1000;
  }
  return fallbackMs;
}

export function buildProductPlainFields(
  product: Product,
  ownerUid: string,
  resolvedImageSource?: string
): Record<string, unknown> {
  const safeId = normalizeProductDocId(product.id);
  const safeStr = (val: unknown, maxLen: number): string =>
    typeof val === 'string' ? val.trim().slice(0, maxLen) : '';
  const safeNum = (val: unknown, fallback = 0): number => {
    const n = Number(val);
    return Number.isFinite(n) && n >= 0 ? n : fallback;
  };

  const safeName = safeStr(product.name, 200) || safeStr(product.nameEn, 200) || 'منتج';
  const safeNameEn = safeStr(product.nameEn, 200) || safeName;
  const safeCategoryId = safeStr(product.categoryId, 128) || 'cat-oils-grains';
  const safeCategoryName = safeStr(product.categoryName, 160);
  const safeCategoryNameFr = safeStr(product.categoryNameFr ?? product.categoryNameEn, 160);
  const safeCategoryNameEn = safeStr(product.categoryNameEn ?? product.categoryNameFr, 160);
  const safeUnitType = VALID_UNIT_TYPES.has(product.unitType) ? product.unitType : 'piece';

  // Store compressed Base64 (< 300KB) in imageBase64, and optional HTTPS URL in imageUrl/image (no Firebase Storage)
  const finalBase64 = isValidFirestoreImageBase64(resolvedImageSource)
    ? resolvedImageSource.trim()
    : isValidFirestoreImageBase64(product.imageBase64)
    ? product.imageBase64.trim()
    : isValidFirestoreImageBase64(product.image)
    ? product.image.trim()
    : '';

  const finalUrl = isRemoteHttpUrl(resolvedImageSource)
    ? resolvedImageSource.trim().slice(0, 2048)
    : isRemoteHttpUrl(product.image_url)
    ? product.image_url.trim().slice(0, 2048)
    : isRemoteHttpUrl(product.imageUrl)
    ? product.imageUrl.trim().slice(0, 2048)
    : isRemoteHttpUrl(product.image)
    ? product.image.trim().slice(0, 2048)
    : '';

  const effectiveBase64 = finalUrl ? '' : finalBase64;

  const sanitizedVariants = Array.isArray(product.variants)
    ? product.variants.slice(0, 50).map((v, idx) => ({
        id: safeStr(v?.id, 128) || `var-${idx}`,
        name: safeStr(v?.name, 160),
        sku: safeStr(v?.sku, 80),
        price: safeNum(v?.price, 0),
        costPrice: safeNum(v?.costPrice, 0),
        stock: safeNum(v?.stock, 0)
      }))
    : [];

  const sanitizedModifiers = Array.isArray(product.availableModifiers)
    ? product.availableModifiers.slice(0, 50).map((m, idx) => ({
        id: safeStr(m?.id, 128) || `mod-${idx}`,
        name: safeStr(m?.name, 160),
        price: safeNum(m?.price, 0)
      }))
    : [];

  const sanitizedBatches = Array.isArray(product.batches)
    ? product.batches.slice(0, 100).map((b, idx) => ({
        id: safeStr(b?.id, 128) || `batch-${idx}`,
        lotNumber: safeStr(b?.lotNumber, 80),
        quantity: safeNum(b?.quantity, 0),
        expiryDate: safeStr(b?.expiryDate, 32),
        costPrice: safeNum(b?.costPrice, 0),
        receivedAt: safeStr(b?.receivedAt, 64),
        supplierName: safeStr(b?.supplierName, 160)
      }))
    : [];

  const branchEntries =
    product.branchStocks &&
    typeof product.branchStocks === 'object' &&
    !Array.isArray(product.branchStocks)
      ? Object.entries(product.branchStocks)
          .filter(([k, v]) => k && typeof v === 'number' && Number.isFinite(v) && v >= 0)
          .slice(0, 30)
      : [];

  // Every field is explicit non-null, non-undefined ("" for empty strings, 0 for empty numbers)
  const base: Record<string, unknown> = {
    id: safeId,
    name: safeName,
    nameEn: safeNameEn,
    sku: safeStr(product.sku, 80),
    barcode: safeStr(product.barcode, 80),
    categoryId: safeCategoryId,
    ...(safeCategoryName ? { categoryName: safeCategoryName } : {}),
    ...(safeCategoryNameFr ? { categoryNameFr: safeCategoryNameFr } : {}),
    ...(safeCategoryNameEn ? { categoryNameEn: safeCategoryNameEn } : {}),
    price: safeNum(product.price, 0),
    costPrice: safeNum(product.costPrice, 0),
    stock: safeNum(product.stock, 0),
    lowStockThreshold: safeNum(product.lowStockThreshold, 5),
    unitType: safeUnitType,
    imageBase64: effectiveBase64,
    imageUrl: finalUrl,
    image_url: finalUrl,
    image: finalUrl,
    imageProduct: isRemoteHttpUrl(product.imageProduct ?? product.image_2)
      ? (product.imageProduct ?? product.image_2)!.trim().slice(0, 2048)
      : '',
    imageUsage: isRemoteHttpUrl(product.imageUsage ?? product.image_3)
      ? (product.imageUsage ?? product.image_3)!.trim().slice(0, 2048)
      : '',
    color: safeStr(product.color, 32),
    taxExempt: Boolean(product.taxExempt),
    hasVariants: Boolean(product.hasVariants),
    variants: sanitizedVariants,
    availableModifiers: sanitizedModifiers,
    branchStocks: Object.fromEntries(branchEntries),
    expiryDate: safeStr(product.expiryDate, 32),
    batches: sanitizedBatches,
    scalePlu: safeStr(product.scalePlu, 32),
    boxChildProductId: safeStr(product.boxChildProductId, 128),
    unitsPerBox: safeNum(product.unitsPerBox, 0),
    semiWholesaleMinQty: safeNum(product.semiWholesaleMinQty, 0),
    semiWholesalePrice: safeNum(product.semiWholesalePrice, 0),
    wholesaleMinQty: safeNum(product.wholesaleMinQty, 0),
    wholesalePrice: safeNum(product.wholesalePrice, 0),
    needsPriceSetup: Boolean(product.needsPriceSetup),
    ownerUid: safeStr(ownerUid, 128)
  };

  return stripNullAndUndefinedDeep(base);
}

function parseFirestoreProductDoc(raw: Record<string, unknown>, docId: string): Product | null {
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : docId;
  const name = typeof raw.name === 'string' ? raw.name : '';
  if (!id || !name) return null;

  const rawUnit = typeof raw.unitType === 'string' ? raw.unitType : 'piece';
  const unitType = (VALID_UNIT_TYPES.has(rawUnit) ? rawUnit : 'piece') as Product['unitType'];

  const imageBase64 = isValidFirestoreImageBase64(raw.imageBase64)
    ? raw.imageBase64.trim()
    : undefined;

  const remoteImageUrl =
    isRemoteHttpUrl(raw.image_url as string)
      ? (raw.image_url as string).trim()
      : isRemoteHttpUrl(raw.imageUrl as string)
      ? (raw.imageUrl as string).trim()
      : isRemoteHttpUrl(raw.image as string)
      ? (raw.image as string).trim()
      : undefined;

  const displayImg = remoteImageUrl || imageBase64;
  const remoteImgProduct = isRemoteHttpUrl((raw.imageProduct ?? raw.image_2) as string)
    ? String(raw.imageProduct ?? raw.image_2).trim()
    : undefined;
  const remoteImgUsage = isRemoteHttpUrl((raw.imageUsage ?? raw.image_3) as string)
    ? String(raw.imageUsage ?? raw.image_3).trim()
    : undefined;

  const updatedMs = Math.max(
    parseTimestampMillis(raw.updatedAt, 0),
    parseTimestampMillis(raw.updatedAtServer, 0)
  );

  return {
    id,
    name,
    nameEn: typeof raw.nameEn === 'string' ? raw.nameEn : name,
    sku: typeof raw.sku === 'string' ? raw.sku : '',
    barcode: typeof raw.barcode === 'string' ? raw.barcode : '',
    categoryId:
      typeof raw.categoryId === 'string' && raw.categoryId ? raw.categoryId : 'cat-oils-grains',
    ...(typeof raw.categoryName === 'string' && raw.categoryName.trim()
      ? { categoryName: raw.categoryName.trim() }
      : {}),
    ...(typeof (raw.categoryNameFr ?? raw.categoryNameEn) === 'string' &&
    String(raw.categoryNameFr ?? raw.categoryNameEn).trim()
      ? { categoryNameFr: String(raw.categoryNameFr ?? raw.categoryNameEn).trim() }
      : {}),
    ...(typeof (raw.categoryNameEn ?? raw.categoryNameFr) === 'string' &&
    String(raw.categoryNameEn ?? raw.categoryNameFr).trim()
      ? { categoryNameEn: String(raw.categoryNameEn ?? raw.categoryNameFr).trim() }
      : {}),
    price: Math.max(0, Number(raw.price) || 0),
    costPrice: Math.max(0, Number(raw.costPrice) || 0),
    stock: Math.max(0, Number(raw.stock) || 0),
    lowStockThreshold: Math.max(0, Number(raw.lowStockThreshold) || 5),
    unitType,
    ...(imageBase64 ? { imageBase64 } : {}),
    ...(remoteImageUrl ? { imageUrl: remoteImageUrl, image_url: remoteImageUrl } : {}),
    ...(displayImg ? { image: displayImg } : {}),
    ...(remoteImgProduct ? { imageProduct: remoteImgProduct, image_2: remoteImgProduct } : {}),
    ...(remoteImgUsage ? { imageUsage: remoteImgUsage, image_3: remoteImgUsage } : {}),
    ...(typeof raw.color === 'string' && raw.color ? { color: raw.color } : {}),
    ...(typeof raw.taxExempt === 'boolean' ? { taxExempt: raw.taxExempt } : {}),
    ...(typeof raw.hasVariants === 'boolean' ? { hasVariants: raw.hasVariants } : {}),
    ...(Array.isArray(raw.variants) ? { variants: raw.variants as Product['variants'] } : {}),
    ...(Array.isArray(raw.availableModifiers)
      ? { availableModifiers: raw.availableModifiers as Product['availableModifiers'] }
      : {}),
    ...(raw.branchStocks && typeof raw.branchStocks === 'object'
      ? { branchStocks: raw.branchStocks as Record<string, number> }
      : {}),
    ...(typeof raw.expiryDate === 'string' && raw.expiryDate
      ? { expiryDate: raw.expiryDate }
      : {}),
    ...(Array.isArray(raw.batches) ? { batches: raw.batches as Product['batches'] } : {}),
    ...(typeof raw.scalePlu === 'string' && raw.scalePlu ? { scalePlu: raw.scalePlu } : {}),
    ...(typeof raw.boxChildProductId === 'string' && raw.boxChildProductId
      ? { boxChildProductId: raw.boxChildProductId }
      : {}),
    ...(typeof raw.unitsPerBox === 'number' ? { unitsPerBox: raw.unitsPerBox } : {}),
    ...(typeof raw.semiWholesaleMinQty === 'number'
      ? { semiWholesaleMinQty: raw.semiWholesaleMinQty }
      : {}),
    ...(typeof raw.semiWholesalePrice === 'number'
      ? { semiWholesalePrice: raw.semiWholesalePrice }
      : {}),
    ...(typeof raw.wholesaleMinQty === 'number'
      ? { wholesaleMinQty: raw.wholesaleMinQty }
      : {}),
    ...(typeof raw.wholesalePrice === 'number' ? { wholesalePrice: raw.wholesalePrice } : {}),
    ...(typeof raw.needsPriceSetup === 'boolean'
      ? { needsPriceSetup: raw.needsPriceSetup }
      : {}),
    updatedAt: updatedMs || Date.now()
  };
}

export async function ensureStoreParentDocExists(params: {
  user: User;
  storeDocId?: string;
  deviceId: string;
  deviceName: string;
  cashierName: string;
}): Promise<{ storeDocId: string; ownerUid: string }> {
  const targetDocId =
    params.storeDocId && isValidStoreDocIdString(params.storeDocId)
      ? params.storeDocId
      : resolveActiveStoreDocId(params.user.uid);
  const storeRef = doc(db, FIRESTORE_COLLECTION, targetDocId);
  const targetPath = `${FIRESTORE_COLLECTION}/${targetDocId}`;

  try {
    const existingSnap = await runWithTimeout(
      getDoc(storeRef),
      10_000,
      'انتهت مهلة التحقق من وثيقة المتجر (10 ثوانٍ)'
    );
    if (existingSnap.exists()) {
      const data = existingSnap.data() as Partial<FirestoreStoreDocument>;
      return {
        storeDocId: targetDocId,
        ownerUid:
          typeof data.ownerUid === 'string' && data.ownerUid ? data.ownerUid : params.user.uid
      };
    }

    const nowMs = Date.now();
    // Create lightweight parent store settings doc WITHOUT any products array
    const initialDoc: Record<string, unknown> = {
      sales: [],
      cash: {
        currentShift: {
          id: `shift-init-${nowMs}`,
          shiftNumber: 1,
          cashierName: params.cashierName || 'مدير المتجر',
          openedAt: new Date(nowMs).toISOString(),
          startingCash: 0,
          totalCashSales: 0,
          totalCardSales: 0,
          totalCreditSales: 0,
          expectedCash: 0,
          status: 'open',
          cashTransactions: [],
          updatedAt: nowMs
        },
        shiftsHistory: [],
        emergencySessions: [],
        dailyVisitorsByDate: {}
      },
      lastUpdated: nowMs,
      updatedBy: `${params.deviceId} · ${params.cashierName}`.slice(0, 160),
      devices: {
        [params.deviceId]: {
          deviceId: params.deviceId,
          deviceName: params.deviceName.slice(0, 64),
          userAgent: getShortDevicePlatform().slice(0, 64),
          cashierName: params.cashierName.slice(0, 64),
          lastActivity: 'تهيئة قاعدة السلع السحابية',
          lastSyncAt: new Date(nowMs).toISOString(),
          lastUpdatedMs: nowMs,
          online: true
        }
      },
      ownerUid: params.user.uid,
      ownerEmail: params.user.email || '',
      allowedEmails: [],
      serverSyncedAt: serverTimestamp()
    };

    await runWithTimeout(
      runTransaction(db, async (tx) => {
        const snap = await tx.get(storeRef);
        if (!snap.exists()) {
          tx.set(storeRef, initialDoc, { merge: false });
        }
      }),
      10_000,
      'انتهت مهلة إنشاء وثيقة المتجر (10 ثوانٍ)'
    );

    return { storeDocId: targetDocId, ownerUid: params.user.uid };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, targetPath);
  }
}

export async function loadProductsFromFirestorePrimary(params: {
  storeDocId: string;
  ownerUid?: string;
}): Promise<Product[]> {
  const targetDocId = isValidStoreDocIdString(params.storeDocId)
    ? params.storeDocId
    : FIRESTORE_STORE_DOC_ID;
  const targetPath = `${FIRESTORE_COLLECTION}/${targetDocId}/products`;

  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTION, targetDocId, 'products'),
      limit(2500)
    );
    const snap = await runWithTimeout(
      getDocs(q),
      10_000,
      'انتهت مهلة تحميل السلع من Firestore (10 ثوانٍ)'
    );
    const items: Product[] = [];
    snap.docs.forEach((d) => {
      const parsed = parseFirestoreProductDoc(d.data() as Record<string, unknown>, d.id);
      if (parsed && !isSyntheticOrDemoProduct(parsed)) {
        items.push(parsed);
      }
    });
    return items.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, targetPath);
  }
}

export function subscribeProductsSubcollection(params: {
  storeDocId: string;
  ownerUid?: string;
  onProducts: (
    products: Product[],
    meta: { fromCache: boolean; hasPendingWrites: boolean }
  ) => void;
  onError: (errMsg: string) => void;
  onTimeout?: () => void;
}): Unsubscribe {
  const targetDocId = isValidStoreDocIdString(params.storeDocId)
    ? params.storeDocId
    : FIRESTORE_STORE_DOC_ID;
  const targetPath = `${FIRESTORE_COLLECTION}/${targetDocId}/products`;
  const q = query(
    collection(db, FIRESTORE_COLLECTION, targetDocId, 'products'),
    limit(2500)
  );

  let settled = false;
  const initialTimer = setTimeout(() => {
    if (!settled) {
      settled = true;
      params.onTimeout?.();
    }
  }, 10_000);

  const unsub = onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snapshot) => {
      if (!settled) {
        settled = true;
        clearTimeout(initialTimer);
      }
      const items: Product[] = [];
      snapshot.docs.forEach((d) => {
        const parsed = parseFirestoreProductDoc(d.data() as Record<string, unknown>, d.id);
        if (parsed && !isSyntheticOrDemoProduct(parsed)) {
          items.push(parsed);
        }
      });
      items.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      params.onProducts(items, {
        fromCache: snapshot.metadata.fromCache,
        hasPendingWrites: snapshot.metadata.hasPendingWrites
      });
    },
    (error) => {
      if (!settled) {
        settled = true;
        clearTimeout(initialTimer);
      }
      try {
        handleFirestoreError(error, OperationType.LIST, targetPath);
      } catch (wrapped) {
        params.onError(wrapped instanceof Error ? wrapped.message : String(error));
      }
    }
  );

  return () => {
    clearTimeout(initialTimer);
    unsub();
  };
}

export async function saveProductToFirestorePrimary(params: {
  user?: User | null;
  storeDocId?: string;
  product: Product;
  deviceId: string;
  deviceName: string;
  cashierName: string;
  timeoutMs?: number;
}): Promise<{ storeDocId: string; productId: string; imageBase64?: string; imageUrl?: string }> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('unavailable: لا يوجد اتصال بالإنترنت');
  }

  // Ensure user is authenticated (Google OR signInAnonymously fallback) before Firestore write
  const activeUser = params.user || (await ensureFirebaseAuthSession());

  const timeoutMs = params.timeoutMs ?? 10_000;
  const ensured = await ensureStoreParentDocExists({
    user: activeUser,
    storeDocId: params.storeDocId,
    deviceId: params.deviceId,
    deviceName: params.deviceName,
    cashierName: params.cashierName
  });

  const safeId = normalizeProductDocId(params.product.id);
  const targetPath = `${FIRESTORE_COLLECTION}/${ensured.storeDocId}/products/${safeId}`;
  const productRef = doc(db, FIRESTORE_COLLECTION, ensured.storeDocId, 'products', safeId);

  // Compress product image to < 300KB Base64 stored directly in Firestore (`imageBase64`), without Firebase Storage
  let resolvedImageBase64 = isValidFirestoreImageBase64(params.product.imageBase64)
    ? params.product.imageBase64.trim()
    : '';
  let resolvedImageUrl = isRemoteHttpUrl(params.product.imageUrl)
    ? params.product.imageUrl.trim()
    : '';
  const candidateImage = (params.product.imageBase64 || params.product.image || params.product.imageUrl || '').trim();

  if (candidateImage) {
    try {
      const compressed = await compressImageToFirestoreBase64(candidateImage);
      if (isValidFirestoreImageBase64(compressed)) {
        resolvedImageBase64 = compressed;
      } else if (isRemoteHttpUrl(candidateImage)) {
        resolvedImageUrl = candidateImage;
      }
    } catch (compressErr) {
      console.error('Image compression for Firestore failed:', compressErr);
      if (isRemoteHttpUrl(candidateImage)) {
        resolvedImageUrl = candidateImage;
      }
    }
  }

  const resolvedImageSource = resolvedImageBase64 || resolvedImageUrl;

  try {
    const plain = buildProductPlainFields(
      { ...params.product, id: safeId },
      ensured.ownerUid,
      resolvedImageSource
    );

    const payload: Record<string, unknown> = {
      ...plain,
      updatedAt: serverTimestamp()
    };

    await runWithTimeout(
      setDoc(productRef, payload, { merge: true }),
      timeoutMs,
      'انتهت مهلة حفظ المنتج في Firestore (10 ثوانٍ)'
    );

    clearPendingProductSyncId(params.product.id);
    return {
      storeDocId: ensured.storeDocId,
      productId: safeId,
      ...(resolvedImageBase64 ? { imageBase64: resolvedImageBase64 } : {}),
      ...(resolvedImageUrl ? { imageUrl: resolvedImageUrl } : {})
    };
  } catch (err) {
    console.error('Firebase saveProductToFirestorePrimary error:', err);
    enqueuePendingProductSyncId(params.product.id);
    handleFirestoreError(err, OperationType.WRITE, targetPath);
  }
}

export async function syncProductsBatchToFirestore(params: {
  user?: User | null;
  storeDocId?: string;
  products: Product[];
  deviceId: string;
  deviceName: string;
  cashierName: string;
}): Promise<{ savedCount: number; uploadedUrls: Record<string, string> }> {
  if (params.products.length === 0) {
    return { savedCount: 0, uploadedUrls: {} };
  }
  const activeUser = params.user || (await ensureFirebaseAuthSession());
  const ensured = await ensureStoreParentDocExists({
    user: activeUser,
    storeDocId: params.storeDocId,
    deviceId: params.deviceId,
    deviceName: params.deviceName,
    cashierName: params.cashierName
  });

  const targetColPath = `${FIRESTORE_COLLECTION}/${ensured.storeDocId}/products`;
  const uploadedUrls: Record<string, string> = {};

  try {
    const filtered = params.products
      .filter((p) => !isSyntheticOrDemoProduct(p))
      .slice(0, 2500);

    // Compress any inline images to < 300KB Base64 directly for Firestore (no Firebase Storage)
    for (const p of filtered) {
      const src = (p.imageBase64 || p.image || p.imageUrl || '').trim();
      if (!src) continue;
      try {
        const compressed = await compressImageToFirestoreBase64(src);
        if (isValidFirestoreImageBase64(compressed)) {
          uploadedUrls[p.id] = compressed;
        } else if (isRemoteHttpUrl(src)) {
          uploadedUrls[p.id] = src;
        }
      } catch {
        if (isRemoteHttpUrl(src)) {
          uploadedUrls[p.id] = src;
        }
      }
    }

    let saved = 0;
    const CHUNK = 350;
    for (let i = 0; i < filtered.length; i += CHUNK) {
      const batch = writeBatch(db);
      const slice = filtered.slice(i, i + CHUNK);
      slice.forEach((p) => {
        const safeId = normalizeProductDocId(p.id);
        const ref = doc(db, FIRESTORE_COLLECTION, ensured.storeDocId, 'products', safeId);
        const plain = buildProductPlainFields(
          { ...p, id: safeId },
          ensured.ownerUid,
          uploadedUrls[p.id]
        );
        batch.set(
          ref,
          {
            ...plain,
            updatedAt: serverTimestamp()
          },
          { merge: true }
        );
        saved++;
      });
      await runWithTimeout(
        batch.commit(),
        10_000,
        'انتهت مهلة حفظ دفعة المنتجات في Firestore (10 ثوانٍ)'
      );
      slice.forEach((p) => clearPendingProductSyncId(p.id));
    }
    return { savedCount: saved, uploadedUrls };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, targetColPath);
  }
}

/**
 * One-time / automatic migration:
 * If old `kadi_pos/{storeId}` document still contains a `products` array:
 * 1) Splits all products into `/kadi_pos/{storeId}/products/{productId}` via `setDoc(..., { merge: true })`
 * 2) Uploads any inline base64 images to Storage (`stores/{storeId}/products/{productId}.jpg`)
 * 3) Deletes the `products` field from `kadi_pos/{storeId}` (`deleteField()`), preserving all store settings.
 */
export async function migrateLegacyStoreProductsToSubcollection(params: {
  user: User;
  storeDocId: string;
  deviceId: string;
  deviceName: string;
  cashierName: string;
  tombstones?: DeletedProductTombstones;
  localProducts?: Product[];
}): Promise<{
  migratedCount: number;
  removedParentArray: boolean;
  uploadedUrls: Record<string, string>;
}> {
  const targetDocId = isValidStoreDocIdString(params.storeDocId)
    ? params.storeDocId
    : resolveActiveStoreDocId(params.user.uid);
  const storeRef = doc(db, FIRESTORE_COLLECTION, targetDocId);
  const targetPath = `${FIRESTORE_COLLECTION}/${targetDocId}`;

  const parentSnap = await runWithTimeout(
    getDoc(storeRef),
    10_000,
    'انتهت مهلة فحص ترحيل السلع (10 ثوانٍ)'
  );
  if (!parentSnap.exists()) {
    return { migratedCount: 0, removedParentArray: false, uploadedUrls: {} };
  }

  const rawData = parentSnap.data() as Record<string, unknown>;
  const hasProductsField = Object.prototype.hasOwnProperty.call(rawData, 'products');
  if (!hasProductsField) {
    return { migratedCount: 0, removedParentArray: false, uploadedUrls: {} };
  }

  const legacyList = Array.isArray(rawData.products) ? (rawData.products as Product[]) : [];
  const tombstones = params.tombstones ?? loadDeletedProductTombstones();
  const candidatesMap = new Map<string, Product>();

  legacyList.forEach((p) => {
    if (!p || !p.id || isSyntheticOrDemoProduct(p)) return;
    const cleanBc = (p.barcode || '').trim().toLowerCase();
    const delTs = Math.max(
      tombstones.byId[p.id] || 0,
      cleanBc ? tombstones.byBarcode[cleanBc] || 0 : 0
    );
    if (delTs > 0 && delTs >= (Number(p.updatedAt) || 0)) return;
    candidatesMap.set(p.id, p);
  });

  // Preserve any newer local products when splitting into subcollection
  (params.localProducts || []).forEach((lp) => {
    if (!lp || !lp.id || isSyntheticOrDemoProduct(lp)) return;
    const prev = candidatesMap.get(lp.id);
    if (!prev || (Number(lp.updatedAt) || 0) >= (Number(prev.updatedAt) || 0)) {
      candidatesMap.set(lp.id, lp);
    }
  });

  const toMigrate = Array.from(candidatesMap.values());
  let migratedCount = 0;
  let uploadedUrls: Record<string, string> = {};

  if (toMigrate.length > 0) {
    const syncRes = await syncProductsBatchToFirestore({
      user: params.user,
      storeDocId: targetDocId,
      products: toMigrate,
      deviceId: params.deviceId,
      deviceName: params.deviceName,
      cashierName: params.cashierName
    });
    migratedCount = syncRes.savedCount;
    uploadedUrls = syncRes.uploadedUrls;
  }

  try {
    await runWithTimeout(
      updateDoc(storeRef, {
        products: deleteField(),
        lastUpdated: Date.now(),
        updatedBy: `${params.deviceId} · ${params.cashierName}`.slice(0, 160),
        serverSyncedAt: serverTimestamp()
      }),
      10_000,
      'انتهت مهلة حذف مصفوفة السلع القديمة من وثيقة المتجر'
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, targetPath);
  }

  return { migratedCount, removedParentArray: true, uploadedUrls };
}

export async function deleteProductFromFirestorePrimary(params: {
  storeDocId: string;
  productId: string;
}): Promise<void> {
  const targetDocId = isValidStoreDocIdString(params.storeDocId)
    ? params.storeDocId
    : FIRESTORE_STORE_DOC_ID;
  const safeId = normalizeProductDocId(params.productId);
  const targetPath = `${FIRESTORE_COLLECTION}/${targetDocId}/products/${safeId}`;
  try {
    await runWithTimeout(
      deleteDoc(doc(db, FIRESTORE_COLLECTION, targetDocId, 'products', safeId)),
      10_000,
      'انتهت مهلة حذف المنتج من Firestore'
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, targetPath);
  }
}

export async function deleteProductsBatchFromFirestorePrimary(params: {
  storeDocId: string;
  productIds: string[];
}): Promise<number> {
  if (!params.productIds || params.productIds.length === 0) return 0;
  const targetDocId = isValidStoreDocIdString(params.storeDocId)
    ? params.storeDocId
    : FIRESTORE_STORE_DOC_ID;
  const targetColPath = `${FIRESTORE_COLLECTION}/${targetDocId}/products`;
  try {
    let deleted = 0;
    const CHUNK = 350;
    for (let i = 0; i < params.productIds.length; i += CHUNK) {
      const batch = writeBatch(db);
      const slice = params.productIds.slice(i, i + CHUNK);
      slice.forEach((rawId) => {
        const safeId = normalizeProductDocId(rawId);
        batch.delete(doc(db, FIRESTORE_COLLECTION, targetDocId, 'products', safeId));
        deleted++;
      });
      await runWithTimeout(
        batch.commit(),
        10_000,
        'انتهت مهلة حذف دفعة المنتجات من Firestore'
      );
    }
    return deleted;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, targetColPath);
  }
}

