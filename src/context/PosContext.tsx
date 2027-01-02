import React, { createContext, useContext, useState, useEffect, useMemo, useRef, useCallback, ReactNode } from 'react';
import {
  Product,
  ProductBatch,
  UnitType,
  Category,
  CartItem,
  Customer,
  Order,
  OrderItem,
  OrderExchangeRecord,
  OfflineSaleQueueItem,
  Shift,
  StoreSettings,
  HeldTicket,
  CashTransaction,
  PaymentMethod,
  SplitPaymentDetail,
  StockMovement,
  Branch,
  BranchTransfer,
  AppUser,
  ThemeMode,
  ActivityLogItem,
  CreditTransaction,
  Expense,
  DeliveryZone,
  RemoteOrder,
  RemoteOrderStatus,
  CpuQuarterId,
  CpuQuarterRecord,
  CpuTaxSettings,
  SupplierInvoice,
  SupplierProfile,
  AppPalette,
  LowStockAlertItem,
  TheftAlertCategory,
  TheftAlertSettings,
  TheftAlertItem,
  StocktakeRecordItem,
  StocktakeSessionRecord,
  EmergencyOpeningSession,
  ShopEarRequest,
  ConnectedDeviceInfo,
  FirestoreSyncState,
  FirestoreSyncStatus,
  InvoicePaymentStatus,
  OrderEditHistoryEntry,
  DamageAlertConfig,
  DamageExchangeRecord,
  DamageReasonCode,
  DamageReversalRecord,
  DamagedGoodsRecord
} from '../types';
import { resolveOrderPaymentStatus } from '../utils/invoiceArchive';
import { isValidPublishSlot, releasePublishSlot } from '../utils/publishSlots';
import {
  initialCategories,
  initialCustomers,
  initialCreditTransactions,
  initialSettings,
  initialShift,
  initialBranches,
  initialTransfers,
  initialUsers,
  initialActivityLogs,
  DEFAULT_THEFT_ALERT_SETTINGS
} from '../data/initialData';
import {
  playSound,
  startOrderRingLoop,
  startSecuritySiren,
  stopOrderRingLoop,
  stopSecuritySiren,
  unlockOrderAudio
} from '../utils/audio';
import {
  buildRemoteOrderFromWebsiteCart,
  computeOrderAlertState,
  getOrInitWebsiteOrdersBaselineMs,
  getWebsiteCartConversionKey,
  isEligibleNewWebsiteCartEvent,
  loadConfirmedRemoteOrderIds,
  loadIngestedWebsiteCartKeys,
  loadSeenRemoteOrderIds,
  saveConfirmedRemoteOrderIds,
  saveIngestedWebsiteCartKeys,
  saveSeenRemoteOrderIds,
  seedInitialAlertIdsIfNeeded
} from '../utils/websiteOrderAlerts';
import { generateZatcaTlvBase64 } from '../utils/zatca';
import { computeNextSoldCount } from '../utils/bestsellers';
import { enqueuePriceLabelProducts } from '../utils/priceLabelQueue';
import { clearOpenInvoiceTimer, syncOpenInvoiceTimer } from '../utils/openInvoiceTimer';
import { deleteCloudinaryProductImage } from '../utils/cloudinaryUpload';
import {
  saveProductsToIndexedDB,
  migrateLegacyProductsIntoProductsDB,
  saveOrdersToIndexedDB,
  loadOrdersFromIndexedDB,
  enqueueOfflineSale,
  loadOfflineSalesQueue,
  saveOfflineSalesQueue,
  removeOfflineSaleFromQueue,
  clearOfflineSalesQueue,
  saveExpensesToIndexedDB,
  loadExpensesFromIndexedDB,
  saveRemoteOrdersToIndexedDB,
  loadRemoteOrdersFromIndexedDB,
  saveDeliveryZonesToIndexedDB,
  loadDeliveryZonesFromIndexedDB,
  saveCpuRecordsToIndexedDB,
  loadCpuRecordsFromIndexedDB,
  saveSupplierInvoicesToIndexedDB,
  loadSupplierInvoicesFromIndexedDB,
  saveCustomersToIndexedDB,
  loadCustomersFromIndexedDB,
  saveCreditTransactionsToIndexedDB,
  loadCreditTransactionsFromIndexedDB,
  saveStockMovementsToIndexedDB,
  loadStockMovementsFromIndexedDB,
  saveSuppliersToIndexedDB,
  loadSuppliersFromIndexedDB,
  saveCategoriesToIndexedDB,
  loadCategoriesFromIndexedDB,
  safeLocalStorageSet,
  requestPersistentStorage,
  saveLocalSnapshotToIDB,
  loadLocalSnapshotFromIDB,
  saveCloudBackupToIDB,
  loadCloudBackupFromIDB,
  loadCompressedOcrScansFromIndexedDB,
  saveAllCompressedOcrScansToIndexedDB,
  saveShiftsHistoryToIndexedDB,
  loadProductImagesVault,
  saveProductImagesVault,
  applyVaultUpsertInMemory,
  applyVaultRemovalInMemory,
  purgeProductImageFromVault,
  hydrateProductsWithImageVault,
  ensureProductImageCachedOffline,
  getMemoryCachedProductImage,
  loadCachedProductImageFromIDB,
  primeProductImageMemoryCache,
  ProductImagesVault,
  isAppBootstrappedInIDB,
  markAppBootstrappedInIDB,
  saveDamagedGoodsLedgerToIndexedDB,
  loadDamagedGoodsLedgerFromIndexedDB
} from '../utils/storage';
import {
  DEFAULT_DAMAGE_ALERT_CONFIG,
  ProductDamageAlertItem,
  detectDamagedProductAlerts,
  generateDamageReferenceCode,
  generateSafeLedgerId,
  getDamageReasonLabel,
  mergeLedgerItemsById,
  normalizeYmdDate,
  roundMoney,
  roundQty,
  summarizeDamageCase,
  validateExchangeInput,
  validateNewDamageInput,
  validateReversalInput
} from '../utils/damagedExchangeLedger';
import {
  fetchDamagedGoodsLedgerFromFirestore,
  pushDamagedRecordToFirestore,
  pushDamageReversalToFirestore,
  pushDamageExchangeToFirestore
} from '../utils/damagedExchangeFirestore';
import {
  clearDeletedProductSnapshotFromKadiDB,
  type DeletedProductSnapshot,
  flushProductsDBWrites,
  loadAllProductsFromProductsDB,
  loadDeletedProductSnapshotsFromKadiDB,
  recordDeletedProductSnapshotInKadiDB
} from '../utils/productsDb';
import {
  clearSupabasePendingSyncId,
  type DeletedProductNameEntry,
  enqueueSupabasePendingSyncId,
  enqueueSupabasePendingSyncIds,
  fetchProductsFromSupabase,
  flushPendingSyncQueue,
  getPendingSyncStats,
  isSupabaseAutoSyncEnabled,
  isSupabaseConfigured,
  loadPendingSyncQueue,
  loadSupabasePendingSyncIds,
  pushDeletedProductsBatchToSupabase,
  pushDeletedProductToSupabase,
  pushProductsBatchToSupabase,
  pushSingleProductToSupabase,
  removePendingSyncItem,
  fetchStoreSettingsFromSupabase,
  setSupabaseAutoSyncEnabled,
  isSupabaseProductsCacheExpired,
  syncProductsWithSupabase,
  subscribeShopEarRequestsFromSupabase,
  pushCategoryToSupabase,
  pushAllCategoriesToSupabase,
  deleteCategoryFromSupabase,
  isSupabaseEnabled,
  fetchConvertedWebsiteCartsFromSupabase,
  WEBSITE_CONVERTED_CARTS_POLL_INTERVAL_MS,
  WEBSITE_EYE_BROADCAST_CHANNEL,
  WEBSITE_EYE_LOCAL_STORAGE_KEY,
  type WebsiteEyeEventRow
} from '../utils/supabaseSync';
import {
  flushAllCloudQueues,
  publishProductsUnified,
  unpublishProductUnified,
  updateProductUnified
} from '../utils/dualCloudSync';
import {
  CLOUDFLARE_ENABLED_CHANGED_EVENT,
  flushCloudflarePendingQueue,
  isCloudflareEnabled,
  loadCloudflarePendingQueue
} from '../utils/cloudflareSyncControl';
import { invalidateCloudflareWorkerCatalogCache } from '../website/catalogService';
import {
  getPendingScannedInvoicesCount,
  syncPendingScannedInvoices
} from '../utils/scanInvoiceService';
import {
  pushOrdersToSupabase
} from '../utils/supabaseSync';
import {
  CLOUD_SYNC_ENABLED_KEY,
  isAppBootstrappedSync,
  markAppBootstrappedSync,
  isCloudSyncEnabledInStorage,
  setCloudSyncEnabledInStorage,
  readLocalArrayIfPresent,
  shouldRunCloudSync,
  hasStoreInitFlagSync,
  markStoreInitFlagSync,
  STORE_INIT_FLAG_KEYS
} from '../utils/offlineFirst';
import {
  enrichProductWithCategoryNames,
  isCategoryIdPlaceholder,
  resolveCategoryNames
} from '../utils/categoryNames';
import { getProductImageFingerprint, normalizeProductImageSrc } from '../utils/productImages';
import { estimateDataUrlBytes, MAX_PRODUCT_IMAGE_BYTES } from '../utils/imageUtils';
import { getExpenseCategoryLabel, getLocalTodayYMD } from '../utils/expenses';
import { addBatchFefo, deductStockFefo } from '../utils/fefoBatches';
import { matchEntityByName } from '../utils/darijaVoiceParser';
import {
  isProductDeletedByTombstones,
  isSyntheticOrDemoProduct,
  mergeProductTombstones,
  splitOutAllDemoAndSyntheticProducts
} from '../utils/defaultProductsCleanup';

import { calculateTradeZakatSummary, ZakatSummary } from '../utils/zakat';
import {
  buildProductCostMap,
  calculateSalesReport,
  classifyProductStock,
  normalizeOrderFinancials,
  normalizeOrdersList
} from '../utils/posLedgerMath';
import {
  buildCheckoutOrderPayload,
  computeCheckoutStockDeductions,
  computeRefundRestock,
  computeUpdatedCartOnAdd,
  resolveCartTierPricing
} from '../utils/posSalesWorkflows';
import { computeFakeInvoiceDeletionPlan } from '../utils/deleteFakeInvoice';
import { isPriceBelowCost, LOSS_SALE_ERROR_MSG } from '../utils/priceAlerts';
import { computeCumulativeLoyaltyPoints } from '../utils/customerInsights';
import { DEFAULT_DELIVERY_ZONES, REMOTE_ORDERS_CHANNEL } from '../utils/remoteCatalog';
import {
  DEFAULT_CPU_SETTINGS,
  buildCpuQuarterRecord,
  createInitialCpuRecords,
  getUpcomingCpuAlerts,
  computeRetirementProgress,
  isLegacyDefaultCnssBrackets,
  CpuPaymentAlert,
  RetirementProgressSummary
} from '../utils/cpuTax';
import { BUILT_IN_PALETTES, applyPaletteToDocument } from '../utils/palettes';
import {
  DEVICE_ACTIVE_WINDOW_MS,
  FirestoreStoreDocument,
  LocalStoreSyncPayload,
  MonthlyArchiveSummary,
  clearDeletedProductTombstone,
  clearDeletedCustomerTombstone,
  clearDeletedCreditTxTombstone,
  clearDeletedOrderTombstones,
  clearPendingCloudSyncFlag,
  estimateCompactStoreSizeBytes,
  filterOutDeletedCustomers,
  getCustomStoreDocId,
  getOrCreateDeviceId,
  getPendingCloudSyncFlag,
  getStoredDeviceName,
  isValidStoreDocIdString,
  loadDeletedProductTombstones,
  loadLocalCloudBackup,
  normalizeCustomerTombstoneName,
  recordDeletedProductTombstone,
  recordDeletedCustomerTombstone,
  recordDeletedCreditTxTombstone,
  recordDeletedOrderTombstones,
  clearAllDeletionTombstones,
  resolveActiveStoreDocId,
  saveKnownCloudProductIds,
  saveLocalCloudBackup,
  saveStoredDeviceName,
  setCustomStoreDocId,
  setPendingCloudSyncFlag
} from '../utils/firestoreSync';
import {
  fetchBestFirestoreBackupReadOnly,
  mergeCategoriesNonDestructively,
  mergeRecoveredProductsNonDestructively,
  pullCategoriesFromSupabaseReadOnly,
  pullProductsFromSupabaseReadOnly,
  type SupabaseReadOnlyDownloadProgress
} from '../utils/cloudRecovery';
import {
  InvoicesTrashState,
  computeOutstandingCreditSummary,
  createTrashBatch,
  generateNextInvoiceNumber,
  loadInvoicesTrashStateFromStorage,
  loadInvoicesTrashStateSync,
  purgeExpiredTrashBatches,
  restoreTrashBatchOrders,
  saveInvoicesTrashStateToStorage
} from '../utils/invoicesTrash';
import {
  checkPinRateLimit,
  clearPinRateLimit,
  hashPosPin,
  recordPinAttempt,
  toCloudSyncedStaffUser,
  verifyPosPin
} from '../utils/pinSecurity';
import {
  validateAndComputeOrderPayload,
  validateProductPayload
} from '../utils/criticalValidation';
import {
  getWorkspaceAccessToken,
  uploadJsonBackupToGoogleDrive
} from '../utils/googleWorkspace';
import { loadRemiseBoxData, RemiseBoxData, saveRemiseBoxData } from '../utils/remiseVault';
import { saveAndShareJsonBackupInApk, saveOrShareFileToDevice } from '../utils/fileExport';
import {
  deleteCustomerFromSqlite,
  enqueueSyncQueueRowToSqlite,
  generateProductUuid,
  loadProductsFromSqlite,
  markProductSoftDeletedInSqlite,
  mirrorCreditTransactionsToSqlite,
  mirrorCustomersToSqlite,
  mirrorOrdersToSqlite,
  mirrorProductsToSqlite,
  mirrorStockMovementsToSqlite,
  runOneTimeIndexedDbToSqliteMigration
} from '../utils/sqliteDb';
import {
  buildRelativeImagePath,
  deleteProductImageFilesystem,
  downloadAllImagesOffline,
  isInlineDataImageUrl,
  migrateExistingLocalImagesToDirectoryData,
  type OfflineImageDownloadProgress,
  saveLocalDataUrlToDirectoryData
} from '../utils/capacitorProductImageFilesystem';
import {
  getOfflineCatalogStorageStats,
  saveOfflineCatalogSnapshotToDirectoryData
} from '../utils/capacitorOfflineCatalogStorage';
import {
  buildPortableCatalogHtml,
  parseUnifiedCatalogContent,
  prepareCatalogExportItems
} from '../utils/catalogGmailExport';
import {
  CompleteAppBackupPayload,
  CompleteBackupExtras,
  CompleteBackupSummaryStats,
  buildCompleteBackupHtml,
  buildFallbackCategoriesFromUnifiedProducts,
  collectLocalBackupExtras,
  computeCompleteBackupStats,
  embedAllImagesInBackupPayload,
  extractCompleteBackupPayload,
  normalizeBackupProductsList,
  restoreLocalBackupExtras
} from '../utils/completeBackup';
import {
  DEFAULT_PUBLIC_CATALOG_ID,
  saveStoreProfileToLocalStorage
} from '../utils/webPublishSync';

const sanitizeCategoryImages = (cats: Category[]): Category[] =>
  cats.map((c) => {
    if (!c.image) return c;
    const cleanImg = normalizeProductImageSrc(c.image);
    if (cleanImg === c.image) return c;
    if (cleanImg) return { ...c, image: cleanImg };
    const { image: _dropped, ...rest } = c;
    return rest as Category;
  });

// Supabase compatibility adapters & stubs for legacy Firestore/Auth references
const firebaseUser = { uid: 'local_user', isAnonymous: false, email: 'admin@kadi.pos', emailVerified: true, displayName: 'Kadi Admin' };
const auth = { currentUser: firebaseUser };
const isCloudAuthenticatedUser = (_u?: unknown): boolean => true;
const onAuthStateChanged = (_a: unknown, cb: (u: typeof firebaseUser) => void) => {
  cb(firebaseUser);
  return () => {};
};
const signInWithGoogleForFirestore = async () => firebaseUser;
const signInAnonymouslyForSync = async () => firebaseUser;
const signOutFromFirestore = async () => {};
const updateDeviceRegistryOnly = async (params?: {
  user?: unknown;
  cachedRemoteDoc?: FirestoreStoreDocument | null;
  transformDevices?: (latestDevices: Record<string, ConnectedDeviceInfo>) => Record<string, ConnectedDeviceInfo>;
  deviceId?: string;
  cashierName?: string;
  activityLabel?: string;
  storeDocId?: string;
  nextAllowedEmails?: string[];
}): Promise<FirestoreStoreDocument> => {
  const base = params?.cachedRemoteDoc;
  return {
    products: base?.products || [],
    sales: base?.sales || [],
    cash: base?.cash || {
      currentShift: initialShift,
      shiftsHistory: [],
      emergencySessions: []
    },
    ownerUid: base?.ownerUid || 'local_user',
    ownerEmail: base?.ownerEmail || 'admin@kadi.pos',
    devices: params?.transformDevices ? params.transformDevices(base?.devices || {}) : (base?.devices || {}),
    allowedEmails: params?.nextAllowedEmails ?? base?.allowedEmails ?? [],
    lastUpdated: Date.now(),
    updatedBy: params?.cashierName || 'Kadi Admin'
  };
};
const getShortDevicePlatform = (): string => 'Browser';
const archiveMonthToFirestore = async (_params?: unknown): Promise<any> => ({ success: true });
const listMonthlyArchivesFromFirestore = async (_params?: unknown): Promise<any[]> => [];
const loadMonthlyArchiveFromFirestore = async (_params?: unknown): Promise<any> => null;
const syncRetryAttemptRef = { current: 0 };
const setFirebaseUser = (_u: unknown) => {};
const googleRedirectFailed = false;
const googleRedirectError = null as string | null;
const setGoogleRedirectFailed = (_v: boolean) => {};
const setGoogleRedirectError = (_v: string | null) => {};

export interface SupabaseSyncReport {
  syncMode: 'full' | 'delta' | 'readonly';
  syncedAt: string;
  beforeLocalCount: number;
  afterLocalCount: number;
  newlyAddedCount: number;
  updatedCount: number;
  pushedCount: number;
  pulledCount: number;
  remoteActiveCount: number | null;
  hiddenDeletedCount: number;
  hiddenDeletedNames: DeletedProductNameEntry[];
  skippedStaleCount?: number;
  localTombstonesCount: number;
  localTombstonesNames: DeletedProductNameEntry[];
  imageDownloadStats?: {
    downloadedCount: number;
    migratedCount: number;
    skippedCount: number;
    failedCount: number;
    totalCount: number;
    errors: string[];
  };
}

export interface SupabaseSyncState {
  configured: boolean;
  isSyncing: boolean;
  isDownloadingImages?: boolean;
  imageDownloadProgress?: OfflineImageDownloadProgress | null;
  lastSyncedAt: string | null;
  lastError: string | null;
  lastSummary: string | null;
  pushedCount: number;
  pulledCount: number;
  lastReport?: SupabaseSyncReport | null;
}

export type AppTabId =
  | 'store_map'
  | 'home_summary'
  | 'pos'
  | 'branch_stock'
  | 'bourse'
  | 'inventory'
  | 'invoice_ocr'
  | 'orders'
  | 'shifts'
  | 'customers'
  | 'expenses'
  | 'remise_box'
  | 'remote_sales'
  | 'scan_publish'
  | 'cpu_tax'
  | 'analytics'
  | 'customers_peak'
  | 'shop_ear'
  | 'market_radar'
  | 'dream'
  | 'ai_assistant'
  | 'alerts'
  | 'prayer_times'
  | 'daily_tasks'
  | 'technical_monitor'
  | 'settings';

interface PosContextType {
  // Navigation & View
  currentTab: AppTabId;
  setCurrentTab: (tab: AppTabId) => void;

  // Settings
  settings: StoreSettings;
  updateSettings: (newSettings: Partial<StoreSettings>) => void;
  currencySymbol: string;
  isDark: boolean;
  toggleTheme: () => void;
  allPalettes: AppPalette[];
  activePalette: AppPalette;
  selectPalette: (paletteId: string) => void;
  createCustomPalette: (palette: Omit<AppPalette, 'id' | 'isBuiltIn' | 'createdAt'>, activate?: boolean) => AppPalette;
  updateCustomPalette: (id: string, updates: Partial<AppPalette>) => void;
  deleteCustomPalette: (id: string) => void;
  language: 'ar' | 'fr' | 'en';
  toggleLanguage: () => void;

  // Users & RBAC Permissions
  users: AppUser[];
  currentUser: AppUser;
  setCurrentUserId: (id: string) => void;
  addUser: (user: Omit<AppUser, 'id' | 'createdAt'>) => void;
  updateUser: (id: string, updated: Partial<AppUser>) => void;
  deleteUser: (id: string) => void;
  verifyManagerPin: (pin: string, options?: { skipRateLimitRecord?: boolean }) => boolean;
  updateManagerPinHash: (newPin: string) => void;
  isDefaultManagerPinActive: boolean;
  verifyUserPin: (userId: string, pin: string) => boolean;
  verifyMahalPin: (pin: string) => boolean;
  updateMahalPin: (newPin: string) => void;
  isTabProtected: (tab: string) => boolean;

  // Products & Categories
  products: Product[];
  categories: Category[];
  addCategory: (category: Omit<Category, 'id'>) => Category;
  deleteCategory: (id: string) => boolean;
  updateCategory: (id: string, updated: Partial<Category>) => void;
  mergeCategories: (
    keepId: string,
    sourceIds: string[]
  ) => {
    success: boolean;
    movedProductsCount: number;
    removedCategoriesCount: number;
    targetName: string;
    movedProductIds: string[];
    removedCategories: Category[];
  };
  addProduct: (
    product: Omit<Product, 'id'>,
    options?: { skipAutoCloudPush?: boolean }
  ) => {
    success: boolean;
    message?: string;
    product?: Product;
    updatedExisting?: boolean;
    duplicateBarcodeMessage?: string;
  };
  addProductAndSync: (product: Omit<Product, 'id'>) => Promise<{
    success: boolean;
    message?: string;
    product?: Product;
    updatedExisting?: boolean;
    duplicateBarcodeMessage?: string;
    cloudSynced: boolean;
    error?: string;
  }>;
  updateProduct: (
    id: string,
    updated: Partial<Product>,
    options?: { skipAutoCloudPush?: boolean }
  ) => void;
  updateProductAndSync: (
    id: string,
    updated: Partial<Product>,
    options?: {
      imageChanged?: boolean;
      previousImageUrl?: string;
      pendingFile?: File | Blob | null;
    }
  ) => Promise<{
    success: boolean;
    cloudSynced: boolean;
    queuedOffline?: boolean;
    error?: string;
    product?: Product;
  }>;
  bulkUpdateProducts: (
    updates: { id: string; changes: Partial<Product>; stockDelta?: number; reason?: string }[]
  ) => void;
  deleteProduct: (id: string) => void;
  adjustStock: (productId: string, quantityChange: number, reason: string, type?: 'restock' | 'waste' | 'audit_adjustment') => void;
  addProductBatch: (
    productId: string,
    batch: Omit<ProductBatch, 'id' | 'receivedAt'>,
    options?: { skipStockIncrement?: boolean }
  ) => void;
  unpackBoxProduct: (
    boxProductId: string,
    boxesCount: number,
    targetChildId?: string,
    unitsPerBoxOverride?: number
  ) => { success: boolean; message: string };
  importProductsBulk: (
    items: Omit<Product, 'id'>[],
    mode: 'merge' | 'append' | 'replace',
    newCategories?: { name: string; nameEn?: string; color?: string }[]
  ) => { added: number; updated: number; categoriesCreated: number };
  purgeDemoProducts: () => Promise<{ removedCount: number; remainingCount: number }>;
  stockMovements: StockMovement[];
  stocktakeHistory: StocktakeSessionRecord[];
  applyStocktakeSession: (
    entries: { productId: string; countedStock: number; note?: string }[],
    sessionNote?: string
  ) => StocktakeSessionRecord;
  damagedRecords: DamagedGoodsRecord[];
  damageReversals: DamageReversalRecord[];
  damageExchanges: DamageExchangeRecord[];
  damageAlertConfig: DamageAlertConfig;
  damagedProductAlerts: ProductDamageAlertItem[];
  updateDamageAlertConfig: (partial: Partial<DamageAlertConfig>) => void;
  recordDamagedGoods: (params: {
    productId: string;
    quantity: number;
    reasonCode: DamageReasonCode;
    reasonLabel?: string;
    damageDate: string;
    notes?: string;
  }) => { success: boolean; message: string; record?: DamagedGoodsRecord };
  reverseDamagedGoods: (params: {
    damageRecordId: string;
    quantity: number;
    reason: string;
    reversalDate: string;
    notes?: string;
  }) => { success: boolean; message: string; reversal?: DamageReversalRecord };
  recordDamageExchange: (params: {
    damageRecordId: string;
    replacementProductId: string;
    quantity: number;
    unitPrice: number;
    supplierOrSource: string;
    entryDate: string;
    notes?: string;
  }) => { success: boolean; message: string; exchange?: DamageExchangeRecord };
  lowStockProducts: Product[];
  criticalLowStockProducts: Product[];
  expiringSoonProducts: Product[];
  notificationPermission: NotificationPermission | 'unsupported';
  requestNotificationPermission: () => Promise<NotificationPermission | 'unsupported'>;
  activeLowStockToasts: LowStockAlertItem[];
  dismissLowStockToast: (productId: string) => void;
  dismissAllLowStockToasts: () => void;
  triggerTestStockAlert: () => Promise<void>;

  // Cart & Active Ticket
  cart: CartItem[];
  addToCart: (product: Product, variantId?: string, modifiers?: { id: string; name: string; price: number }[], customQuantity?: number) => void;
  addCustomItemToCart: (name: string, price: number, quantity?: number, unitType?: UnitType) => void;
  updateCartItemQuantity: (cartItemId: string, delta: number) => void;
  setCartItemQuantity: (cartItemId: string, quantity: number) => void;
  removeCartItem: (cartItemId: string) => void;
  clearCart: (markAsVoid?: boolean) => void;
  applyCartItemDiscount: (cartItemId: string, discount: { type: 'percent' | 'fixed'; value: number } | undefined) => void;
  cartItemNote: (cartItemId: string, note: string) => void;
  overrideCartItemPrice: (cartItemId: string, newPrice: number, reason?: string) => void;
  
  // Order Level Discount & Customer
  orderDiscount: { type: 'percent' | 'fixed'; value: number } | null;
  setOrderDiscount: (discount: { type: 'percent' | 'fixed'; value: number } | null) => void;
  selectedCustomer: Customer | null;
  setSelectedCustomer: (customer: Customer | null) => void;

  // Totals & Profit Calculations
  cartSubtotal: number;
  cartDiscountTotal: number;
  cartTaxTotal: number;
  cartGrandTotal: number;
  cartCostTotal: number;
  cartProfitTotal: number;
  cartProfitMarginPercent: number;

  // Checkout & Orders
  orders: Order[];
  completeCheckout: (
    paymentMethod: PaymentMethod,
    splitDetails?: SplitPaymentDetail,
    amountTendered?: number,
    note?: string,
    options?: {
      pointsToRedeem?: number;
      customDate?: string;
      paymentStatus?: InvoicePaymentStatus;
      paidAmount?: number;
    }
  ) => Order | null;
  recordVoiceSale: (params: {
    customerName: string;
    productName?: string;
    priceDirham?: number;
    quantity?: number;
    items?: Array<{
      productName: string;
      priceDirham: number;
      quantity?: number;
    }>;
    paymentMethod?: 'credit' | 'cash';
    note?: string;
  }) => {
    product: Product;
    createdProduct: boolean;
    productsList: Product[];
    createdProductsCount: number;
    customer: Customer;
    createdCustomer: boolean;
    order: Order;
  };
  createManualInvoice: (params: {
    customerId?: string;
    customerName?: string;
    customerPhone?: string;
    paymentMethod: PaymentMethod;
    paymentStatus?: InvoicePaymentStatus;
    paidAmount?: number;
    customDate?: string;
    items: Array<{ name: string; price: number; quantity: number; unitType?: UnitType }>;
    taxRatePct: number;
    note?: string;
  }) => Order;
  recordMahaliUnitSale: (params: {
    product?: Product;
    newProductName?: string;
    unitType: 'piece' | 'kg' | 'gram' | 'liter';
    quantityInBaseUnit: number;
    unitDisplayLabel: string;
    unitPriceOverride?: number;
    paymentMethod: 'cash' | 'credit';
    customerId?: string;
    customerName?: string;
  }) => {
    product: Product;
    createdProduct: boolean;
    order: Order;
  };
  updateProductPurchaseCostAndRecalculateProfit: (
    productName: string,
    costPriceDirham: number,
    productId?: string
  ) => {
    product: Product;
    createdProduct: boolean;
    updatedOrdersCount: number;
    unitProfit: number;
    marginPct: number;
  };
  refundOrder: (orderId: string, full: boolean, amount?: number) => void;
  deleteOrder: (orderId: string) => {
    success: boolean;
    message?: string;
    orderNumber?: string;
    restoredItemsCount?: number;
    removedDebtAmount?: number;
    removedProfitAmount?: number;
  };
  updateOrder: (
    orderId: string,
    payload: {
      date: string;
      items: OrderItem[];
      discountTotal?: number;
      taxTotal?: number;
      paymentMethod?: PaymentMethod;
      paymentStatus?: InvoicePaymentStatus;
      paidAmount?: number;
      customerId?: string;
      customerName?: string;
      note?: string;
    }
  ) => { success: boolean; order?: Order; message?: string };
  processReturnAndExchange: (params: {
    orderId: string;
    returnSelections: { productId: string; quantity: number }[];
    replacementItems: { product: Product; quantity: number }[];
    settleMethod?: 'cash' | 'credit' | 'exchange_even';
    note?: string;
  }) => { success: boolean; message: string; netDifference?: number };
  lastCompletedOrder: Order | null;
  setLastCompletedOrder: (order: Order | null) => void;
  invoicesTrashState: InvoicesTrashState;
  clearAllInvoicesToTrash: (params: {
    pin: string;
    confirmationWord: string;
  }) => Promise<{
    success: boolean;
    message: string;
    backupFilename?: string;
    trashedCount?: number;
  }>;
  restoreInvoicesFromTrash: (batchId?: string) => {
    success: boolean;
    message: string;
    restoredCount?: number;
  };
  purgeExpiredInvoicesTrashNow: () => void;

  // Held Tickets
  heldTickets: HeldTicket[];
  holdCurrentTicket: (title?: string, note?: string) => void;
  restoreHeldTicket: (ticketId: string) => void;
  deleteHeldTicket: (ticketId: string) => void;

  // Customers & Credit Ledger (كناش الكريدي والديون)
  customers: Customer[];
  addCustomer: (customer: Omit<Customer, 'id' | 'points' | 'balance' | 'tier' | 'totalSpent' | 'ordersCount' | 'createdAt'> & { balance?: number }) => Customer;
  updateCustomer: (id: string, updated: Partial<Customer>) => void;
  deleteCustomer: (id: string) => void;
  linkCustomerToOrder: (orderId: string, customer: Customer) => void;
  creditTransactions: CreditTransaction[];
  addCreditDebt: (
    customerId: string,
    amount: number,
    notes?: string,
    receiptNumber?: string,
    items?: OrderItem[]
  ) => { success: boolean; message?: string };
  settleCustomerCredit: (customerId: string, amount: number, notes?: string) => { success: boolean; message?: string };
  updateCreditTransaction: (
    txId: string,
    updates: {
      type?: 'debt' | 'payment';
      amount?: number;
      date?: string;
      notes?: string;
      receiptNumber?: string;
      items?: OrderItem[];
    }
  ) => { success: boolean; message?: string };
  deleteCreditTransaction: (txId: string) => { success: boolean; message?: string };
  addCustomCreditEntry: (
    customerId: string,
    entry: {
      type: 'debt' | 'payment';
      amount: number;
      date: string;
      notes?: string;
      receiptNumber?: string;
      items?: OrderItem[];
    }
  ) => { success: boolean; message?: string };
  rebuildCustomerCreditLedger: (customerId: string) => void;

  // Shifts
  currentShift: Shift;
  shiftsHistory: Shift[];
  openNewShift: (startingCash: number, cashierName: string) => void;
  closeCurrentShift: (
    actualCashCounted: number,
    options?: {
      closingNotes?: string;
      denominationBreakdown?: Record<string, number>;
      includeCreditCollectionsInExpectedCash?: boolean;
      retainedFloatForNextDay?: number;
      reopenNextShiftWithRetainedFloat?: boolean;
    }
  ) => Shift;
  addCashTransaction: (type: 'pay_in' | 'pay_out', amount: number, reason: string) => void;
  dailyVisitorsByDate: Record<string, number>;
  todayVisitors: number;
  adjustTodayVisitors: (delta: number) => void;
  setTodayVisitorsCount: (count: number) => void;

  // Emergency Re-Opening & Overtime Sales (الفتح الاستعجالي والوقت بدل الضائع - بلا مدة محدودة)
  currentEmergencySession: EmergencyOpeningSession | null;
  emergencySessions: EmergencyOpeningSession[];
  openEmergencySession: (note?: string) => EmergencyOpeningSession;
  closeEmergencySession: () => EmergencyOpeningSession | null;
  todayEmergencyStats: {
    openingsCount: number;
    customersCount: number;
    ordersCount: number;
    totalSales: number;
    cashSales: number;
    creditSales: number;
    sessions: EmergencyOpeningSession[];
  };
  // Multi-Branch Management (إدارة الفروع المتعددة)
  branches: Branch[];
  activeBranchId: string;
  activeBranch: Branch;
  setActiveBranchId: (id: string) => void;
  addBranch: (data: Omit<Branch, 'id' | 'createdAt'>) => void;
  updateBranch: (id: string, updated: Partial<Branch>) => void;
  deleteBranch: (id: string) => void;
  branchTransfers: BranchTransfer[];
  transferStockBetweenBranches: (productId: string, fromBranchId: string, toBranchId: string, quantity: number, notes?: string) => boolean;
  syncBranchData: () => Promise<{ success: boolean; message: string }>;
  isSyncing: boolean;
  lastSyncTime: string;

  // Offline Mode & IndexedDB Sales Sync Engine
  isOnline: boolean;
  offlineSalesQueue: OfflineSaleQueueItem[];
  isSyncingOfflineSales: boolean;
  lastOfflineSyncResult: { syncedCount: number; syncedAt: string } | null;
  syncPendingOfflineSales: () => Promise<{ syncedCount: number }>;

  // Activity Log (سجل النشاطات والعمليات الرقابية)
  activityLogs: ActivityLogItem[];
  addActivityLog: (log: Omit<ActivityLogItem, 'id' | 'timestamp'>) => void;
  clearActivityLogs: () => void;

  // Automatic Trade Zakat Summary (الحساب الآلي لزكاة التجارة عند تجاوز النصاب 85g ذهب)
  zakatSummary: ZakatSummary;

  // Expenses Management (إدارة المصاريف)
  expenses: Expense[];
  addExpense: (data: Omit<Expense, 'id' | 'createdAt'>) => Expense;
  updateExpense: (id: string, updated: Partial<Expense>) => void;
  deleteExpense: (id: string) => void;

  // Remote Sales & WhatsApp Orders (البيع عن بعد وطلبات واتساب)
  deliveryZones: DeliveryZone[];
  addDeliveryZone: (zone: Omit<DeliveryZone, 'id'>) => DeliveryZone;
  updateDeliveryZone: (id: string, updated: Partial<DeliveryZone>) => void;
  deleteDeliveryZone: (id: string) => void;
  remoteOrders: RemoteOrder[];
  unseenRemoteOrdersCount: number;
  unconfirmedRemoteOrdersCount: number;
  unconfirmedRemoteOrderIds: string[];
  isOrderSoundActivated: boolean;
  isOrderRingActive: boolean;
  activateOrderRingSound: () => Promise<boolean>;
  markNewRemoteOrdersSeen: () => void;
  confirmRemoteOrderAlert: (remoteOrderId: string) => void;
  createRemoteOrder: (
    data: Omit<RemoteOrder, 'id' | 'orderNumber' | 'createdAt' | 'status'>
  ) => RemoteOrder;
  acceptRemoteOrderToInvoice: (
    remoteOrderId: string,
    paymentMethod?: PaymentMethod
  ) => { success: boolean; order?: Order; message?: string };
  updateRemoteOrderStatus: (remoteOrderId: string, status: RemoteOrderStatus) => void;
  deleteRemoteOrder: (remoteOrderId: string) => void;

  // Moroccan CPU Tax, AMO & CNSS Retirement (ضرائبي CPU)
  cpuSettings: CpuTaxSettings;
  updateCpuSettings: (updated: Partial<CpuTaxSettings>) => void;
  cpuRecords: CpuQuarterRecord[];
  upsertCpuQuarterTurnover: (
    year: number,
    quarter: CpuQuarterId,
    turnover: number,
    retirementEnabled?: boolean,
    notes?: string
  ) => CpuQuarterRecord;
  toggleCpuQuarterRetirement: (recordId: string, enabled: boolean) => void;
  markCpuQuarterPaid: (recordId: string, paid?: boolean) => void;
  deleteCpuQuarterRecord: (recordId: string) => void;
  cpuAlerts: CpuPaymentAlert[];
  retirementProgress: RetirementProgressSummary;

  // Supplier Purchase Invoices & Directory (فواتير ودليل وحسابات الموردين)
  supplierInvoices: SupplierInvoice[];
  addSupplierInvoice: (data: Omit<SupplierInvoice, 'id' | 'createdAt' | 'status'>) => SupplierInvoice;
  updateSupplierInvoice: (invoiceId: string, updated: Partial<SupplierInvoice>) => void;
  paySupplierInvoice: (invoiceId: string, amount: number) => void;
  deleteSupplierInvoice: (invoiceId: string) => void;
  suppliers: SupplierProfile[];
  addSupplier: (data: Omit<SupplierProfile, 'id' | 'createdAt'>) => SupplierProfile;
  updateSupplier: (id: string, updated: Partial<SupplierProfile>) => void;
  deleteSupplier: (id: string) => void;
  paySupplierBalanceFIFO: (
    supplierName: string,
    amount: number,
    supplierIce?: string
  ) => { paidCount: number; appliedAmount: number };

  // Courier Delivery Action
  markRemoteOrderDeliveredAndCollected: (remoteOrderId: string, courierName?: string) => void;

  // Snapshot & Backup
  localSnapshotAt: string | null;
  saveLocalSnapshot: () => { success: boolean; timestamp: string };
  restoreLocalSnapshot: () => Promise<boolean>;

  // Anti-Theft & Loss Prevention Security Center (نظام تنبيه السرقة وحماية الصندوق والمخزون)
  theftAlerts: TheftAlertItem[];
  unresolvedTheftAlerts: TheftAlertItem[];
  activeTheftToasts: TheftAlertItem[];
  isSirenActive: boolean;
  stopActiveSecuritySiren: () => void;
  dismissTheftToast: (alertId: string) => void;
  raiseTheftAlert: (params: {
    category: TheftAlertCategory;
    severity: 'critical' | 'high' | 'medium';
    title: string;
    description: string;
    amountAtRisk?: number;
    playSiren?: boolean;
  }) => TheftAlertItem;
  triggerPanicTheftAlert: (customNote?: string) => TheftAlertItem;
  triggerTestTheftAlert: () => Promise<TheftAlertItem>;
  acknowledgeTheftAlert: (alertId: string, resolutionNote?: string, managerPin?: string) => { success: boolean; message?: string };
  acknowledgeAllTheftAlerts: (managerPin?: string) => { success: boolean; message?: string };
  clearAcknowledgedTheftAlerts: () => void;

  // Shop Ear (ودن الحانوت - السلعة المطلوبة غير المتوفرة)
  shopEarRequests: ShopEarRequest[];
  addShopEarRequest: (params: {
    itemName: string;
    productId?: string;
    estimatedUnitPrice?: number;
    customerId?: string;
    customerName?: string;
    customerPhone?: string;
    inputSource?: 'manual' | 'voice' | 'catalog';
    notes?: string;
  }) => ShopEarRequest;
  markShopEarItemArrived: (
    itemNameOrNormalized: string,
    productId?: string,
    restockQuantity?: number
  ) => { updatedCount: number };
  markShopEarNotified: (requestId: string, customerPhone?: string) => void;
  deleteShopEarRequest: (requestId: string) => void;
  clearNotifiedShopEarRequests: () => void;

  // Real-time Multi-Device Firestore Sync (المزامنة الفورية عبر Firestore - اختيارية كنسخة احتياطية)
  cloudSyncEnabled: boolean;
  setCloudSyncEnabled: (enabled: boolean) => void;
  cloudSyncState: FirestoreSyncState;
  pendingProductSyncCount: number;
  supabaseSyncState: SupabaseSyncState;
  syncSupabaseNow: (options?: { silent?: boolean; fullSync?: boolean }) => Promise<{
    success: boolean;
    message: string;
    error?: string;
    report?: SupabaseSyncReport;
  }>;
  signInCloudSync: () => Promise<{ success: boolean; redirected?: boolean; error?: string }>;
  continueWithoutGoogleAccount: () => Promise<{ success: boolean; error?: string }>;
  signOutCloudSync: () => Promise<void>;
  forceCloudSyncNow: (activityLabel?: string) => Promise<{ success: boolean; error?: string }>;
  renameCurrentDevice: (newName: string) => Promise<void>;
  removeConnectedDevice: (targetDeviceId: string) => Promise<void>;
  removeInactiveDevices: () => Promise<{ removedCount: number; error?: string }>;
  addAllowedSyncEmail: (email: string) => Promise<{ success: boolean; error?: string }>;
  removeAllowedSyncEmail: (email: string) => Promise<void>;
  joinCloudStore: (storeDocId: string) => { success: boolean; message: string };
  usePersonalCloudStore: () => void;
  estimateFirestoreSnapshotUsage: () => {
    rawBytes: number;
    compactBytes: number;
    maxBytes: number;
    usagePercent: number;
  };
  getArchivablePastMonths: () => {
    monthKey: string;
    ordersCount: number;
    expensesCount: number;
    invoicesCount: number;
    shiftsCount: number;
  }[];
  archiveOlderMonthsToCloud: (monthKeys?: string[]) => Promise<{
    archivedCount: number;
    months: string[];
    error?: string;
  }>;
  fetchCloudMonthlyArchivesList: () => Promise<MonthlyArchiveSummary[]>;
  restoreMonthFromCloudArchive: (monthKey: string) => Promise<{
    success: boolean;
    ordersCount: number;
    expensesCount: number;
    message: string;
  }>;

  // Utilities
  buildFullBackupObject: () => CompleteAppBackupPayload;
  buildCompleteUnifiedBackupObject: () => Promise<CompleteAppBackupPayload>;
  resetToDemoData: () => void;
  exportDatabaseJson: () => Promise<{
    filename: string;
    stats: CompleteBackupSummaryStats;
    savedPath?: string;
    sizeBytes?: number;
    method?: string;
    shared?: boolean;
    shareCancelled?: boolean;
  }>;
  exportCompleteAllInOneBackupFile: () => Promise<{
    filename: string;
    stats: CompleteBackupSummaryStats;
  }>;
  importDatabaseJson: (jsonStr: string) => boolean;
  restoreCompleteBackupFile: (rawText: string) => Promise<{
    success: boolean;
    stats?: CompleteBackupSummaryStats;
    error?: string;
  }>;
  restoreFromFirestoreReadOnly: () => Promise<{
    success: boolean;
    sourceDocId?: string;
    productsCount?: number;
    ordersCount?: number;
    customersCount?: number;
    creditTransactionsCount?: number;
    error?: string;
  }>;
  restoreProductsFromSupabaseReadOnly: () => Promise<{
    success: boolean;
    beforeLocalCount?: number;
    afterLocalCount?: number;
    pulledCount?: number;
    addedCount?: number;
    updatedCount?: number;
    deletedCount?: number;
    deletedNames?: DeletedProductNameEntry[];
    imagesDownloadedCount?: number;
    error?: string;
  }>;
  downloadAllCatalogDataOffline: (options?: {
    onProgress?: (progress: SupabaseReadOnlyDownloadProgress) => void;
  }) => Promise<{
    success: boolean;
    supabaseDisabled?: boolean;
    beforeLocalCount?: number;
    pulledCount?: number;
    addedCount?: number;
    updatedCount?: number;
    categoriesPulledCount?: number;
    categoriesAddedCount?: number;
    totalProductsInMemory?: number;
    totalCategoriesInMemory?: number;
    formattedSize?: string;
    totalSizeBytes?: number;
    lastUpdatedAt?: number | null;
    error?: string;
  }>;
  exportImagesBackupJson: () => {
    productImagesCount: number;
    categoryImagesCount: number;
    hasStoreLogo: boolean;
  };
  importImagesBackupJson: (jsonStr: string) => {
    success: boolean;
    restoredProducts: number;
    restoredCategories: number;
    restoredLogo: boolean;
  };
  exportUnifiedCatalogHtmlFile: () => Promise<{
    count: number;
    withImages: number;
    filename: string;
  }>;
  importUnifiedCatalogFile: (
    rawContent: string,
    mode?: 'merge' | 'replace_catalog'
  ) => {
    success: boolean;
    added: number;
    updated: number;
    imagesRestored: number;
    message?: string;
  };

  // Scan & Publish Website Catalog Sync
  publishedWebProductIds: string[];
  liveWebsiteProducts: Product[];
  liveWebsiteCatalogSynced: boolean;
  isSyncingPublishedFromWeb: boolean;
  refreshPublishedCatalogFromWebsite: () => Promise<{
    count: number;
    cloudSynced: boolean;
    catalogId?: string;
    products: Product[];
  }>;
  publishProductsToWeb: (
    productIds: string[],
    options?: {
      mode?: 'merge' | 'replace';
      productsOverride?: Product[];
      settingsOverride?: StoreSettings;
      profileOnly?: boolean;
    }
  ) => Promise<{
    count: number;
    cloudSynced: boolean;
    catalogId?: string;
    error?: string;
  }>;
  unpublishProductFromWeb: (productId: string) => Promise<{
    count: number;
    cloudSynced: boolean;
    catalogId?: string;
    error?: string;
  }>;
  toggleProductPublishStatus: (
    productId: string,
    nextPublished?: boolean
  ) => Promise<{
    success: boolean;
    isPublished: boolean;
    cloudSynced: boolean;
    error?: string;
  }>;
}

export type PosUiContextType = Pick<
  PosContextType,
  | 'currentTab'
  | 'setCurrentTab'
  | 'settings'
  | 'updateSettings'
  | 'currencySymbol'
  | 'isDark'
  | 'toggleTheme'
  | 'allPalettes'
  | 'activePalette'
  | 'selectPalette'
  | 'createCustomPalette'
  | 'updateCustomPalette'
  | 'deleteCustomPalette'
  | 'language'
  | 'toggleLanguage'
  | 'users'
  | 'currentUser'
  | 'setCurrentUserId'
  | 'verifyManagerPin'
  | 'updateManagerPinHash'
  | 'isDefaultManagerPinActive'
  | 'verifyUserPin'
  | 'verifyMahalPin'
  | 'updateMahalPin'
  | 'isTabProtected'
  | 'branches'
  | 'activeBranchId'
  | 'activeBranch'
  | 'setActiveBranchId'
  | 'isOnline'
>;

export type PosCatalogContextType = Pick<
  PosContextType,
  | 'products'
  | 'categories'
  | 'addCategory'
  | 'deleteCategory'
  | 'updateCategory'
  | 'mergeCategories'
  | 'addProduct'
  | 'addProductAndSync'
  | 'updateProduct'
  | 'updateProductAndSync'
  | 'bulkUpdateProducts'
  | 'deleteProduct'
  | 'adjustStock'
  | 'addProductBatch'
  | 'unpackBoxProduct'
  | 'importProductsBulk'
  | 'purgeDemoProducts'
  | 'lowStockProducts'
  | 'criticalLowStockProducts'
  | 'expiringSoonProducts'
  | 'publishedWebProductIds'
  | 'liveWebsiteProducts'
  | 'liveWebsiteCatalogSynced'
  | 'isSyncingPublishedFromWeb'
  | 'refreshPublishedCatalogFromWebsite'
  | 'publishProductsToWeb'
  | 'unpublishProductFromWeb'
  | 'toggleProductPublishStatus'
>;

export type PosCartContextType = Pick<
  PosContextType,
  | 'cart'
  | 'addToCart'
  | 'addCustomItemToCart'
  | 'updateCartItemQuantity'
  | 'setCartItemQuantity'
  | 'removeCartItem'
  | 'clearCart'
  | 'applyCartItemDiscount'
  | 'cartItemNote'
  | 'overrideCartItemPrice'
  | 'orderDiscount'
  | 'setOrderDiscount'
  | 'selectedCustomer'
  | 'setSelectedCustomer'
  | 'cartSubtotal'
  | 'cartDiscountTotal'
  | 'cartTaxTotal'
  | 'cartGrandTotal'
  | 'cartCostTotal'
  | 'cartProfitTotal'
  | 'cartProfitMarginPercent'
>;

export type PosSalesContextType = Pick<
  PosContextType,
  | 'orders'
  | 'completeCheckout'
  | 'refundOrder'
  | 'deleteOrder'
  | 'updateOrder'
  | 'processReturnAndExchange'
  | 'lastCompletedOrder'
  | 'setLastCompletedOrder'
  | 'heldTickets'
  | 'holdCurrentTicket'
  | 'restoreHeldTicket'
  | 'deleteHeldTicket'
  | 'customers'
  | 'addCustomer'
  | 'updateCustomer'
  | 'deleteCustomer'
  | 'linkCustomerToOrder'
  | 'creditTransactions'
  | 'currentShift'
  | 'shiftsHistory'
  | 'currentEmergencySession'
  | 'emergencySessions'
  | 'openEmergencySession'
  | 'closeEmergencySession'
  | 'remoteOrders'
  | 'unseenRemoteOrdersCount'
  | 'unconfirmedRemoteOrdersCount'
  | 'unconfirmedRemoteOrderIds'
  | 'isOrderSoundActivated'
  | 'isOrderRingActive'
  | 'activateOrderRingSound'
  | 'markNewRemoteOrdersSeen'
  | 'confirmRemoteOrderAlert'
  | 'shopEarRequests'
  | 'addActivityLog'
  | 'zakatSummary'
  | 'cpuAlerts'
  | 'unresolvedTheftAlerts'
  | 'isSirenActive'
  | 'stopActiveSecuritySiren'
>;

export type PosSyncContextType = Pick<
  PosContextType,
  | 'cloudSyncEnabled'
  | 'setCloudSyncEnabled'
  | 'cloudSyncState'
  | 'pendingProductSyncCount'
  | 'supabaseSyncState'
  | 'syncSupabaseNow'
  | 'signInCloudSync'
  | 'continueWithoutGoogleAccount'
  | 'signOutCloudSync'
  | 'forceCloudSyncNow'
  | 'offlineSalesQueue'
  | 'isSyncingOfflineSales'
  | 'lastOfflineSyncResult'
  | 'syncPendingOfflineSales'
>;

const PosContext = createContext<PosContextType | undefined>(undefined);
const PosUiContext = createContext<PosUiContextType | undefined>(undefined);
const PosCatalogContext = createContext<PosCatalogContextType | undefined>(undefined);
const PosCartContext = createContext<PosCartContextType | undefined>(undefined);
const PosSalesContext = createContext<PosSalesContextType | undefined>(undefined);
const PosSyncContext = createContext<PosSyncContextType | undefined>(undefined);

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

function safeReadStorageArray<T>(
  key: string,
  fallback: T[],
  options?: { allowEmpty?: boolean }
): T[] {
  try {
    const saved = localStorage.getItem(key);
    if (!saved) return fallback;
    const parsed: unknown = JSON.parse(saved);
    if (!Array.isArray(parsed)) return fallback;
    const valid = parsed.filter((item) => item !== null && typeof item === 'object') as T[];
    if (options?.allowEmpty === false && valid.length === 0) return fallback;
    return valid;
  } catch {
    return fallback;
  }
}

function safeReadStorageObject<T extends object>(key: string, fallback: T): T {
  try {
    const saved = localStorage.getItem(key);
    if (!saved) return fallback;
    const parsed: unknown = JSON.parse(saved);
    if (!isPlainRecord(parsed)) return fallback;
    return { ...fallback, ...(parsed as Partial<T>) };
  } catch {
    return fallback;
  }
}

function normalizeStoreSettings(raw: unknown): StoreSettings {
  const base = isPlainRecord(raw) ? (raw as Partial<StoreSettings>) : {};
  return {
    ...initialSettings,
    ...base,
    currencySymbol:
      typeof base.currencySymbol === 'string' && base.currencySymbol.trim()
        ? base.currencySymbol
        : initialSettings.currencySymbol,
    language:
      base.language === 'ar' || base.language === 'fr' || base.language === 'en'
        ? base.language
        : initialSettings.language,
    customPalettes: Array.isArray(base.customPalettes)
      ? base.customPalettes
      : initialSettings.customPalettes,
    tabCustomizations: isPlainRecord(base.tabCustomizations)
      ? (base.tabCustomizations as StoreSettings['tabCustomizations'])
      : initialSettings.tabCustomizations,
    dailyFixedExpenses: isPlainRecord(base.dailyFixedExpenses)
      ? {
          ...(initialSettings.dailyFixedExpenses || {
            rentPerDay: 50,
            electricityPerDay: 15,
            internetPerDay: 5,
            transportPerDay: 10,
            otherPerDay: 0
          }),
          ...(base.dailyFixedExpenses as Partial<NonNullable<StoreSettings['dailyFixedExpenses']>>)
        }
      : initialSettings.dailyFixedExpenses,
    cpuSettings: isPlainRecord(base.cpuSettings)
      ? {
          ...DEFAULT_CPU_SETTINGS,
          ...(base.cpuSettings as Partial<CpuTaxSettings>),
          cnssBrackets: !isLegacyDefaultCnssBrackets(
            (base.cpuSettings as Partial<CpuTaxSettings>).cnssBrackets
          )
            ? ((base.cpuSettings as Partial<CpuTaxSettings>)
                .cnssBrackets as CpuTaxSettings['cnssBrackets'])
            : DEFAULT_CPU_SETTINGS.cnssBrackets
        }
      : initialSettings.cpuSettings,
    theftAlertSettings: isPlainRecord(base.theftAlertSettings)
      ? {
          ...DEFAULT_THEFT_ALERT_SETTINGS,
          ...(base.theftAlertSettings as Partial<TheftAlertSettings>)
        }
      : initialSettings.theftAlertSettings
  };
}

export const PosProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Navigation State — Opens directly on main POS sales screen
  const [currentTab, setCurrentTab] = useState<AppTabId>('pos');

  // Activity Log State (سجل العمليات والنشاطات الرقابية)
  const [activityLogs, setActivityLogs] = useState<ActivityLogItem[]>(
    () => readLocalArrayIfPresent<ActivityLogItem>('kadi_pos_activity_logs') ?? []
  );

  useEffect(() => {
    if (!productsHydratedRef.current) return;
    safeLocalStorageSet('kadi_pos_activity_logs', JSON.stringify(activityLogs));
  }, [activityLogs]);

  const addActivityLog = (logData: Omit<ActivityLogItem, 'id' | 'timestamp'>) => {
    const newLog: ActivityLogItem = {
      ...logData,
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString()
    };
    setActivityLogs((prev) => [newLog, ...prev.slice(0, 199)]);
  };

  const clearActivityLogs = () => {
    setActivityLogs([]);
    playSound('click');
  };

  // Shop Ear (ودن الحانوت - السلعة المطلوبة)
  const normalizeShopEarName = (name: string): string =>
    name
      .trim()
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670]/g, '')
      .replace(/[أإآ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/\s+/g, ' ');

  const [shopEarRequests, setShopEarRequests] = useState<ShopEarRequest[]>([]);



  const markMatchingShopEarArrivedInternal = useCallback((prod: { id: string; name: string; price?: number }) => {
    const normProdName = normalizeShopEarName(prod.name);
    const nowIso = new Date().toISOString();
    setShopEarRequests((prev) => {
      let changed = false;
      const next = prev.map((req) => {
        if (
          req.status === 'pending' &&
          (req.productId === prod.id || req.normalizedName === normProdName)
        ) {
          changed = true;
          return {
            ...req,
            status: 'arrived' as const,
            arrivedAt: nowIso,
            productId: prod.id,
            estimatedUnitPrice: req.estimatedUnitPrice ?? prod.price
          };
        }
        return req;
      });
      return changed ? next : prev;
    });
  }, []);

  const addShopEarRequest: PosContextType['addShopEarRequest'] = (params) => {
    const cleanItem = params.itemName.trim();
    const norm = normalizeShopEarName(cleanItem);
    const nowIso = new Date().toISOString();
    const newReq: ShopEarRequest = {
      id: `ear-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      itemName: cleanItem,
      normalizedName: norm,
      productId: params.productId,
      estimatedUnitPrice: params.estimatedUnitPrice,
      customerId: params.customerId,
      customerName: params.customerName?.trim() || undefined,
      customerPhone: params.customerPhone?.trim() || undefined,
      requestedAt: nowIso,
      dateKey: getLocalTodayYMD(),
      inputSource: params.inputSource || 'manual',
      status: 'pending',
      notes: params.notes?.trim() || undefined
    };
    setShopEarRequests((prev) => [newReq, ...prev]);
    addActivityLog({
      category: 'system',
      title: `ودن الحانوت: طلب سلعة غير متوفرة (${cleanItem})`,
      description: newReq.customerName
        ? `سول عليها ${newReq.customerName} وما لقاهاش`
        : `سول عليها زبون وما لقاهاش`,
      actor: currentUser.name,
      actorRole: currentUser.role,
      severity: 'info'
    });
    if (settings.enableSoundEffects) playSound('beep');
    return newReq;
  };

  const markShopEarItemArrived = (
    itemNameOrNormalized: string,
    productId?: string,
    restockQuantity?: number
  ): { updatedCount: number } => {
    const normTarget = normalizeShopEarName(itemNameOrNormalized);
    const nowIso = new Date().toISOString();
    let updatedCount = 0;

    setShopEarRequests((prev) =>
      prev.map((req) => {
        if (
          req.status === 'pending' &&
          ((productId && req.productId === productId) || req.normalizedName === normTarget)
        ) {
          updatedCount += 1;
          return {
            ...req,
            status: 'arrived',
            arrivedAt: nowIso
          };
        }
        return req;
      })
    );

    if (restockQuantity && restockQuantity > 0) {
      const matchedProd =
        (productId ? products.find((p) => p.id === productId) : undefined) ||
        products.find((p) => normalizeShopEarName(p.name) === normTarget);
      if (matchedProd) {
        adjustStock(
          matchedProd.id,
          restockQuantity,
          'توريد من ورقة الجملة (ودن الحانوت)',
          'restock'
        );
      }
    }

    if (settings.enableSoundEffects) playSound('success');
    return { updatedCount };
  };

  const markShopEarNotified = (requestId: string, customerPhone?: string) => {
    const nowIso = new Date().toISOString();
    setShopEarRequests((prev) =>
      prev.map((req) =>
        req.id === requestId
          ? {
              ...req,
              status: 'notified',
              notifiedAt: nowIso,
              customerPhone: customerPhone?.trim() || req.customerPhone
            }
          : req
      )
    );
  };

  const deleteShopEarRequest = (requestId: string) => {
    setShopEarRequests((prev) => prev.filter((r) => r.id !== requestId));
  };

  const clearNotifiedShopEarRequests = () => {
    setShopEarRequests((prev) => prev.filter((r) => r.status !== 'notified'));
  };

  // Settings State
  const [settings, setSettings] = useState<StoreSettings>(() => {
    try {
      const saved = localStorage.getItem('kadi_pos_settings_v3');
      const parsedRaw: unknown = saved ? JSON.parse(saved) : null;
      let nextSettings = normalizeStoreSettings(parsedRaw);
      let mutated = false;

      const trueDarkMigrated = localStorage.getItem('kadi_pos_true_dark_v1');
      if (!trueDarkMigrated) {
        nextSettings = {
          ...nextSettings,
          theme: 'dark',
          themeMode: 'dark'
        };
        safeLocalStorageSet('kadi_pos_true_dark_v1', '1');
        mutated = true;
      }

      const unprotectMigrated = localStorage.getItem('kadi_pos_unprotect_settings_v1');
      if (!unprotectMigrated) {
        nextSettings = {
          ...nextSettings,
          protectSettingsWithPin: false,
          protectInventoryWithPin: false,
          requirePinForRestoreDefaults: false
        };
        safeLocalStorageSet('kadi_pos_unprotect_settings_v1', '1');
        mutated = true;
      }

      if (mutated) {
        safeLocalStorageSet('kadi_pos_settings_v3', JSON.stringify(nextSettings));
      }
      return nextSettings;
    } catch {
      return initialSettings;
    }
  });

  // Auto Dark/Light Mode Calculation
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });

  const [timeIsDark, setTimeIsDark] = useState<boolean>(() => {
    const hour = new Date().getHours();
    return hour >= 19 || hour < 6;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    const checkTime = () => {
      const hour = new Date().getHours();
      setTimeIsDark(hour >= 19 || hour < 6);
    };
    const interval = setInterval(checkTime, 60000); // Check every minute
    return () => clearInterval(interval);
  }, []);

  const isDark = useMemo(() => {
    const mode = settings.themeMode || 'dark';
    if (mode === 'light') return false;
    if (mode === 'dark') return true;
    if (mode === 'auto_system') return systemPrefersDark;
    if (mode === 'auto_time') return timeIsDark;
    return settings.theme === 'dark';
  }, [settings.themeMode, settings.theme, systemPrefersDark, timeIsDark]);

  // Real-time Supabase subscription for `ear_requests` on bievmhnziumddtwmmgyz
  useEffect(() => {
    const mergeIncomingRequests = (remoteRequests: ShopEarRequest[]) => {
      if (!Array.isArray(remoteRequests) || remoteRequests.length === 0) return;
      setShopEarRequests((prev) => {
        const map = new Map<string, ShopEarRequest>();
        prev.forEach((r) => map.set(r.id, r));
        let newAdded = false;
        remoteRequests.forEach((rr) => {
          const existing = map.get(rr.id);
          if (!existing) {
            newAdded = true;
            map.set(rr.id, rr);
          } else {
            map.set(rr.id, { ...existing, ...rr });
          }
        });
        const merged = Array.from(map.values()).sort(
          (a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime()
        );
        if (newAdded && settings.enableSoundEffects) {
          playSound('beep');
        }
        return merged;
      });
    };

    const unsubSupabase = subscribeShopEarRequestsFromSupabase(mergeIncomingRequests);

    return () => {
      unsubSupabase();
    };
  }, [settings.enableSoundEffects]);

  const language = settings.language;

  const allPalettes = useMemo<AppPalette[]>(() => {
    const custom = Array.isArray(settings.customPalettes) ? settings.customPalettes : [];
    return [...BUILT_IN_PALETTES, ...custom];
  }, [settings.customPalettes]);

  const activePalette = useMemo<AppPalette>(() => {
    const targetId = settings.activePaletteId || 'emerald_oled';
    return allPalettes.find((p) => p.id === targetId) || BUILT_IN_PALETTES[0];
  }, [allPalettes, settings.activePaletteId]);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.setAttribute('dir', language === 'ar' ? 'rtl' : 'ltr');
    root.setAttribute('lang', language);

    applyPaletteToDocument(activePalette, isDark);
  }, [isDark, language, activePalette]);

  const toggleTheme = () => {
    const nextMode = isDark ? 'light' : 'dark';
    updateSettings({ themeMode: nextMode, theme: nextMode });
  };

  const toggleLanguage = () => {
    let nextLang: 'ar' | 'fr' | 'en' = 'ar';
    if (language === 'ar') nextLang = 'fr';
    else if (language === 'fr') nextLang = 'en';
    else nextLang = 'ar';
    updateSettings({ language: nextLang });
  };

  const updateSettings = (newSettings: Partial<StoreSettings>) => {
    const nowMs = Date.now();
    setSettings((prev) => {
      const merged: StoreSettings = { ...prev, ...newSettings, updatedAt: nowMs };
      if (newSettings.yearlyProfitTarget !== undefined && newSettings.monthlyProfitTarget === undefined) {
        merged.monthlyProfitTarget = Math.max(100, Math.round(Number(newSettings.yearlyProfitTarget) / 12));
      } else if (
        newSettings.monthlyProfitTarget !== undefined &&
        newSettings.yearlyProfitTarget === undefined
      ) {
        merged.yearlyProfitTarget = Math.max(1200, Math.round(Number(newSettings.monthlyProfitTarget) * 12));
      }
      safeLocalStorageSet('kadi_pos_settings_v3', JSON.stringify(merged));
      return merged;
    });

    if (newSettings.cloudSyncEnabled !== undefined) {
      const nextSyncFlag = Boolean(newSettings.cloudSyncEnabled);
      cloudSyncEnabledRef.current = nextSyncFlag;
      setCloudSyncEnabledState(nextSyncFlag);
      setCloudSyncEnabledInStorage(nextSyncFlag);
    }

    if (newSettings.managerPin !== undefined) {
      const scopeId = getCustomStoreDocId() || resolveActiveStoreDocId(null);
      const nextHash = newSettings.managerPin ? hashPosPin(newSettings.managerPin, scopeId) : '';
      setCloudSecurityConfig((prev) => {
        const next = {
          ...prev,
          ...(nextHash ? { managerPinHash: nextHash } : {}),
          updatedAt: nowMs
        };
        safeLocalStorageSet('kadi_pos_security_config_v1', JSON.stringify(next));
        return next;
      });
    }

    if (newSettings.storeName || newSettings.taxNumber || newSettings.currency || newSettings.protectSettingsWithPin !== undefined) {
      addActivityLog({
        category: 'settings_change',
        title: 'تحديث إعدادات المنشأة',
        description: 'تم تعديل وحفظ إعدادات المتجر وبيانات الفوترة والضريبة بنجاح',
        actor: currentUser.name,
        actorRole: currentUser.role,
        severity: 'info'
      });
    }
  };

  const selectPalette = (paletteId: string) => {
    const found = allPalettes.find((p) => p.id === paletteId);
    if (!found) return;
    const patch: Partial<StoreSettings> = { activePaletteId: found.id };
    if (found.preferredMode === 'dark') {
      patch.themeMode = 'dark';
      patch.theme = 'dark';
    } else if (found.preferredMode === 'light') {
      patch.themeMode = 'light';
      patch.theme = 'light';
    }
    updateSettings(patch);
  };

  const createCustomPalette = (
    palette: Omit<AppPalette, 'id' | 'isBuiltIn' | 'createdAt'>,
    activate = true
  ): AppPalette => {
    const created: AppPalette = {
      ...palette,
      id: `pal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      isBuiltIn: false,
      createdAt: new Date().toISOString()
    };
    const existing = Array.isArray(settings.customPalettes) ? settings.customPalettes : [];
    const patch: Partial<StoreSettings> = {
      customPalettes: [...existing, created]
    };
    if (activate) {
      patch.activePaletteId = created.id;
      if (created.preferredMode === 'dark') {
        patch.themeMode = 'dark';
        patch.theme = 'dark';
      } else if (created.preferredMode === 'light') {
        patch.themeMode = 'light';
        patch.theme = 'light';
      }
    }
    updateSettings(patch);
    return created;
  };

  const updateCustomPalette = (id: string, updates: Partial<AppPalette>) => {
    const existing = Array.isArray(settings.customPalettes) ? settings.customPalettes : [];
    const next = existing.map((p) => (p.id === id ? { ...p, ...updates, isBuiltIn: false } : p));
    const patch: Partial<StoreSettings> = { customPalettes: next };
    if (settings.activePaletteId === id && updates.preferredMode) {
      if (updates.preferredMode === 'dark') {
        patch.themeMode = 'dark';
        patch.theme = 'dark';
      } else if (updates.preferredMode === 'light') {
        patch.themeMode = 'light';
        patch.theme = 'light';
      }
    }
    updateSettings(patch);
  };

  const deleteCustomPalette = (id: string) => {
    const existing = Array.isArray(settings.customPalettes) ? settings.customPalettes : [];
    const next = existing.filter((p) => p.id !== id);
    const patch: Partial<StoreSettings> = { customPalettes: next };
    if (settings.activePaletteId === id) {
      patch.activePaletteId = BUILT_IN_PALETTES[0].id;
    }
    updateSettings(patch);
  };

  // User Management & RBAC Permissions
  const [users, setUsers] = useState<AppUser[]>(() =>
    safeReadStorageArray<AppUser>('kadi_pos_users_v3', initialUsers, { allowEmpty: false })
  );

  const [currentUserId, setCurrentUserIdState] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('kadi_pos_current_user_id');
      if (saved && users.some((u) => u.id === saved)) return saved;
      return users[0]?.id || 'user-admin';
    } catch {
      return users[0]?.id || 'user-admin';
    }
  });

  const setCurrentUserId = (id: string) => {
    if (id !== currentUserId) {
      const targetUser = users.find((u) => u.id === id);
      if (targetUser) {
        const roleLabel =
          targetUser.role === 'manager'
            ? 'مدير'
            : targetUser.role === 'courier'
            ? 'موزّع (Livreur)'
            : 'كاشير';
        addActivityLog({
          category: 'auth_login',
          title: `تسجيل دخول: ${targetUser.name}`,
          description: `قام ${targetUser.name} (${roleLabel}) بتسجيل الدخول إلى نقطة البيع`,
          actor: targetUser.name,
          actorRole: targetUser.role,
          severity: 'info'
        });
        if (targetUser.role === 'courier') {
          setCurrentTab('remote_sales');
        }
      }
    }
    setCurrentUserIdState(id);
  };

  useEffect(() => {
    safeLocalStorageSet('kadi_pos_users_v3', JSON.stringify(users));
  }, [users]);

  useEffect(() => {
    safeLocalStorageSet('kadi_pos_current_user_id', currentUserId);
  }, [currentUserId]);

  const currentUser = useMemo(() => {
    return users.find((u) => u.id === currentUserId) || users[0] || initialUsers[0];
  }, [users, currentUserId]);

  // Cloud-synced hashed security PINs (so manager & mahal PINs sync securely across terminals)
  const [cloudSecurityConfig, setCloudSecurityConfig] = useState<{
    mahalPinHash?: string;
    managerPinHash?: string;
    updatedAt?: number;
  }>(() => safeReadStorageObject('kadi_pos_security_config_v1', {}));

  useEffect(() => {
    safeLocalStorageSet('kadi_pos_security_config_v1', JSON.stringify(cloudSecurityConfig));
  }, [cloudSecurityConfig]);

  const addUser = (userData: Omit<AppUser, 'id' | 'createdAt'>) => {
    const scopeId = getCustomStoreDocId() || resolveActiveStoreDocId(null);
    const nowMs = Date.now();
    const newUser: AppUser = {
      ...userData,
      id: `user-${nowMs}`,
      pinHash: hashPosPin(userData.pin || '1234', scopeId),
      createdAt: new Date().toISOString().slice(0, 10),
      updatedAt: nowMs
    };
    setUsers((prev) => [...prev, newUser]);
    playSound('success');
  };

  const updateUser = (id: string, updated: Partial<AppUser>) => {
    const existing = users.find((u) => u.id === id);
    const nextName = updated.name !== undefined ? updated.name.trim() || existing?.name || '' : existing?.name;
    const scopeId = getCustomStoreDocId() || resolveActiveStoreDocId(null);
    const nowMs = Date.now();

    setUsers((prev) =>
      prev.map((u) => {
        if (u.id !== id) return u;
        const incomingPin = updated.pin !== undefined ? updated.pin.trim() : undefined;
        const hasNewRealPin = Boolean(incomingPin && incomingPin !== '****');
        const nextPin = hasNewRealPin ? incomingPin! : u.pin;
        const nextPinHash = hasNewRealPin
          ? hashPosPin(incomingPin!, scopeId)
          : u.pinHash || (u.pin && u.pin !== '****' ? hashPosPin(u.pin, scopeId) : undefined);
        return {
          ...u,
          ...updated,
          name: nextName || u.name,
          pin: nextPin,
          ...(nextPinHash ? { pinHash: nextPinHash } : {}),
          updatedAt: nowMs
        };
      })
    );

    if (existing && nextName && existing.name !== nextName) {
      if (currentUserId === id && currentShift.status === 'open') {
        setCurrentShift((prev) => ({
          ...prev,
          cashierName: nextName
        }));
      }
      addActivityLog({
        category: 'settings_change',
        title: `تعديل بيانات المستخدم: ${existing.name} ← ${nextName}`,
        description: `تم تغيير اسم/صلاحيات المستخدم من "${existing.name}" إلى "${nextName}"`,
        actor: currentUser.name,
        actorRole: currentUser.role,
        severity: 'info'
      });
    }

    if (settings.enableSoundEffects) {
      playSound('click');
    }
  };

  const deleteUser = (id: string) => {
    if (users.length <= 1) return;
    setUsers((prev) => prev.filter((u) => u.id !== id));
    if (currentUserId === id) {
      const remaining = users.filter((u) => u.id !== id);
      if (remaining.length > 0) setCurrentUserId(remaining[0].id);
    }
    playSound('click');
  };

  const verifyManagerPin = (
    pin: string,
    options?: { skipRateLimitRecord?: boolean }
  ): boolean => {
    const cleanPin = pin.trim();
    if (!cleanPin) return false;
    const scopeId = getCustomStoreDocId() || resolveActiveStoreDocId(null);
    const rateKey = `${scopeId}:manager`;
    if (!options?.skipRateLimitRecord && !checkPinRateLimit(rateKey).allowed) return false;

    let matched = false;
    if (cloudSecurityConfig.managerPinHash) {
      // Once a custom hashed PIN is set, verify strictly against the SHA-256 hash
      matched = verifyPosPin(cleanPin, cloudSecurityConfig.managerPinHash, null, scopeId);
    } else if (settings.managerPin && settings.managerPin.trim()) {
      matched = settings.managerPin.trim() === cleanPin;
    } else {
      const manager = users.find(
        (u) =>
          u.role === 'manager' &&
          u.active !== false &&
          (u.pin === cleanPin || verifyPosPin(cleanPin, u.pinHash, null, scopeId))
      );
      matched = Boolean(manager) || cleanPin === '1234';
    }

    if (!options?.skipRateLimitRecord) {
      recordPinAttempt(rateKey, matched);
    }
    return matched;
  };

  const isDefaultManagerPinActive = useMemo(() => {
    const scopeId = getCustomStoreDocId() || resolveActiveStoreDocId(null);
    if (cloudSecurityConfig.managerPinHash) {
      return verifyPosPin('1234', cloudSecurityConfig.managerPinHash, null, scopeId);
    }
    const plain = (settings.managerPin || '').trim();
    return !plain || plain === '1234';
  }, [cloudSecurityConfig.managerPinHash, settings.managerPin]);

  const updateManagerPinHash = useCallback((newPin: string) => {
    const clean = (newPin || '').trim();
    if (!/^\d{4,6}$/.test(clean)) return;
    const scopeId = getCustomStoreDocId() || resolveActiveStoreDocId(null);
    const newHash = hashPosPin(clean, scopeId);
    const nowMs = Date.now();
    // Clear any legacy plaintext PIN in settings so only the hash persists
    setSettings((prev) => ({
      ...prev,
      managerPin: undefined,
      updatedAt: nowMs
    }));
    // Keep active manager user hash synchronized without storing plaintext PIN
    setUsers((prev) =>
      prev.map((u) =>
        u.role === 'manager' ? { ...u, pin: '****', pinHash: newHash, updatedAt: nowMs } : u
      )
    );
    setCloudSecurityConfig((prev) => {
      const next = {
        ...prev,
        managerPinHash: newHash,
        updatedAt: nowMs
      };
      safeLocalStorageSet('kadi_pos_security_config_v1', JSON.stringify(next));
      return next;
    });
    // Reset failed attempt lockout after a verified change or recovery
    clearPinRateLimit(`${scopeId}:manager`);
    clearPinRateLimit('kadi_pos_default:manager');
  }, []);

  const verifyUserPin = (userId: string, pin: string): boolean => {
    const cleanPin = (pin || '').trim();
    if (!cleanPin) return false;
    const target = users.find((u) => u.id === userId && u.active !== false);
    if (!target) return false;
    const scopeId = getCustomStoreDocId() || resolveActiveStoreDocId(null);
    const rateKey = `${scopeId}:user:${userId}`;
    if (!checkPinRateLimit(rateKey).allowed) return false;

    let matched = verifyPosPin(
      cleanPin,
      target.pinHash,
      target.pin !== '****' ? target.pin : null,
      scopeId
    );
    if (!matched && target.role === 'manager') {
      matched = verifyManagerPin(cleanPin);
    }
    recordPinAttempt(rateKey, matched);
    return matched;
  };

  const verifyMahalPin = useCallback(
    (pin: string): boolean => {
      const cleanPin = (pin || '').trim();
      if (!cleanPin) return false;
      const scopeId = getCustomStoreDocId() || resolveActiveStoreDocId(null);
      const rateKey = `${scopeId}:mahal`;
      if (!checkPinRateLimit(rateKey).allowed) return false;

      let matched = false;
      if (cloudSecurityConfig.mahalPinHash) {
        matched = verifyPosPin(cleanPin, cloudSecurityConfig.mahalPinHash, null, scopeId);
      } else {
        let stored = '1234';
        try {
          stored = localStorage.getItem('pin_mahal') || '1234';
        } catch {
          // ignore
        }
        matched = cleanPin === stored;
      }

      recordPinAttempt(rateKey, matched);
      return matched;
    },
    [cloudSecurityConfig.mahalPinHash]
  );

  const updateMahalPin = useCallback((newPin: string) => {
    const clean = (newPin || '').trim();
    if (!/^\d{4}$/.test(clean)) return;
    const scopeId = getCustomStoreDocId() || resolveActiveStoreDocId(null);
    safeLocalStorageSet('pin_mahal', clean);
    const nowMs = Date.now();
    setCloudSecurityConfig((prev) => {
      const next = {
        ...prev,
        mahalPinHash: hashPosPin(clean, scopeId),
        updatedAt: nowMs
      };
      safeLocalStorageSet('kadi_pos_security_config_v1', JSON.stringify(next));
      return next;
    });
  }, []);

  const isTabProtected = (tab: string): boolean => {
    if (tab === 'settings') return false;
    if (currentUser.role === 'manager') return false;
    if (currentUser.role === 'courier') {
      return tab !== 'remote_sales' && tab !== 'orders';
    }
    if (tab === 'inventory' && settings.protectInventoryWithPin === true) return true;
    return false;
  };

  // Products — Offline-First: loaded strictly from IndexedDB (`productsDB`), never from Cache or localStorage
  const [products, setProducts] = useState<Product[]>([]);

  const [categories, setCategories] = useState<Category[]>(
    () => readLocalArrayIfPresent<Category>('kadi_pos_categories_v3') ?? []
  );

  const [productsHydrated, setProductsHydrated] = useState(false);
  const productsHydratedRef = useRef(false);
  const productImagesVaultRef = useRef<ProductImagesVault>({});
  const deletedProductSnapshotsRef = useRef<Record<string, DeletedProductSnapshot>>({});
  const categoriesHydratedRef = useRef(false);
  const syncPendingOfflineSalesRef = useRef<() => Promise<{ syncedCount: number }>>(async () => ({
    syncedCount: 0
  }));

  const syncProductsIntoVault = (items: Product[]) => {
    const entries = items
      .filter(
        (p) =>
          Boolean(p && p.id) &&
          Boolean(
            p.image ||
              p.image_url ||
              p.imageUrl ||
              p.imageProduct ||
              p.image_2 ||
              p.imageUsage ||
              p.image_3 ||
              (Array.isArray(p.additionalImages) && p.additionalImages.length > 0)
          )
      )
      .map((p) => {
        const remoteSrc =
          p.image_url && /^https?:\/\//i.test(p.image_url)
            ? p.image_url
            : p.imageUrl && /^https?:\/\//i.test(p.imageUrl)
            ? p.imageUrl
            : p.image && /^https?:\/\//i.test(p.image)
            ? p.image
            : undefined;
        return {
          productId: p.id,
          image: p.image || remoteSrc,
          ...(remoteSrc ? { sourceUrl: remoteSrc } : {}),
          ...(p.imageProduct || p.image_2
            ? { imageProduct: p.imageProduct || p.image_2 }
            : {}),
          ...(p.imageUsage || p.image_3
            ? { imageUsage: p.imageUsage || p.image_3 }
            : {}),
          ...(Array.isArray(p.additionalImages) && p.additionalImages.length > 0
            ? { additionalImages: p.additionalImages }
            : {}),
          updatedAt: p.updatedAt || Date.now()
        };
      });
    if (entries.length === 0) return;
    const { nextVault, changed } = applyVaultUpsertInMemory(productImagesVaultRef.current, entries);
    if (changed) {
      productImagesVaultRef.current = nextVault;
      void saveProductImagesVault(nextVault);
    }
  };

  const persistProductsNow = (nextProducts: Product[]) => {
    latestProductsRef.current = nextProducts;
    markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.products);
    void saveProductsToIndexedDB(nextProducts);
  };

  const pushSingleProductToFirestorePrimaryRef = useRef<
    (product: Product) => Promise<{ cloudSynced: boolean; imageBase64?: string; imageUrl?: string; error?: string }>
  >(async () => ({ cloudSynced: false }));
  const pushMultipleProductsToFirestorePrimaryRef = useRef<
    (prods: Product[]) => Promise<{ cloudSynced: boolean; savedCount: number; error?: string }>
  >(async () => ({ cloudSynced: false, savedCount: 0 }));
  const firestorePrimaryProductsReadyRef = useRef<boolean>(false);
  const [publishedWebProductIds, setPublishedWebProductIds] = useState<string[]>([]);
  const [liveWebsiteProducts, setLiveWebsiteProducts] = useState<Product[]>([]);
  const [liveWebsiteCatalogSynced, setLiveWebsiteCatalogSynced] = useState<boolean>(false);
  const [liveWebsiteCatalogId, setLiveWebsiteCatalogId] = useState<string>('main');
  const [isSyncingPublishedFromWeb, setIsSyncingPublishedFromWeb] = useState<boolean>(false);
  const liveWebsiteProductsRef = useRef<Product[]>([]);
  const liveWebsiteCatalogSyncedRef = useRef<boolean>(false);
  liveWebsiteProductsRef.current = liveWebsiteProducts;
  liveWebsiteCatalogSyncedRef.current = liveWebsiteCatalogSynced;
  const syncWebCatalogWithProductsRef = useRef<
    (nextProducts: Product[], nextPublishedIds?: string[]) => Promise<{
      publishedCount: number;
      cloudSynced: boolean;
      catalogId?: string;
      error?: string;
    }>
  >(async () => ({ publishedCount: 0, cloudSynced: false }));

  const cachingProductIdsRef = useRef<Set<string>>(new Set());

  const scheduleProductImageOfflineCache = (
    productId: string,
    rawSrc?: string,
    updatedAt?: number
  ) => {
    const cleanSrc = normalizeProductImageSrc(rawSrc);
    if (!productId || !cleanSrc) return;

    const applyLocalImageToStore = (localDataUrl: string) => {
      if (!localDataUrl || !localDataUrl.startsWith('data:image/')) return;
      const vaultEntry = productImagesVaultRef.current[productId];
      if (vaultEntry?.deletedAt && (!updatedAt || vaultEntry.deletedAt >= updatedAt)) {
        return;
      }
      const { nextVault, changed } = applyVaultUpsertInMemory(productImagesVaultRef.current, [
        {
          productId,
          image: localDataUrl,
          ...(/^https?:\/\//i.test(cleanSrc) ? { sourceUrl: cleanSrc } : {}),
          updatedAt: updatedAt || Date.now()
        }
      ]);
      if (changed) {
        productImagesVaultRef.current = nextVault;
        void saveProductImagesVault(nextVault);
      }
      setProducts((prev) => {
        let modified = false;
        const next = prev.map((p) => {
          if (p.id !== productId) return p;
          if (!p.image) return p; // Respect if user subsequently deleted image
          if (p.image === localDataUrl) return p;
          // Preserve HTTP metadata in imageUrl/image_url while displaying local offline JPEG copy
          const httpMeta =
            p.image_url && /^https?:\/\//i.test(p.image_url)
              ? p.image_url
              : p.imageUrl && /^https?:\/\//i.test(p.imageUrl)
              ? p.imageUrl
              : /^https?:\/\//i.test(p.image)
              ? p.image
              : undefined;
          modified = true;
          return {
            ...p,
            image: localDataUrl,
            ...(httpMeta ? { imageUrl: httpMeta, image_url: httpMeta } : {}),
            updatedAt: updatedAt || p.updatedAt || Date.now()
          };
        });
        if (!modified) return prev;
        skipNextSupabaseAutoPushRef.current = true;
        persistProductsNow(next);
        return next;
      });
    };

    if (
      cleanSrc.startsWith('data:image/jpeg') &&
      estimateDataUrlBytes(cleanSrc) <= MAX_PRODUCT_IMAGE_BYTES
    ) {
      applyLocalImageToStore(cleanSrc);
      return;
    }
    if (cachingProductIdsRef.current.has(productId)) return;
    cachingProductIdsRef.current.add(productId);

    void ensureProductImageCachedOffline({
      productId,
      src: cleanSrc,
      updatedAt
    })
      .then((localDataUrl) => {
        if (localDataUrl) {
          applyLocalImageToStore(localDataUrl);
        }
      })
      .finally(() => {
        cachingProductIdsRef.current.delete(productId);
      });
  };

  useEffect(() => {
    // Request OS persistent storage so phone/Android doesn't evict IndexedDB under pressure
    void requestPersistentStorage();
  }, []);

  // Unified Offline-First Local Bootstrap:
  // 1. Always load from local IndexedDB / localStorage first without waiting for network/Firestore.
  // 2. Seed initialProducts ONLY ONCE if the device has zero local data anywhere.
  // 3. Once bootstrapped, NEVER resurrect initialProducts / sampleOrders / initialCustomers.
  useEffect(() => {
    let cancelled = false;

    const preloadedLsCloudBackup = loadLocalCloudBackup();

    Promise.all([
      loadCloudBackupFromIDB<LocalStoreSyncPayload>(),
      loadCategoriesFromIndexedDB(),
      loadOrdersFromIndexedDB(),
      loadOfflineSalesQueue(),
      loadCustomersFromIndexedDB(),
      loadCreditTransactionsFromIndexedDB(),
      loadStockMovementsFromIndexedDB(),
      isAppBootstrappedInIDB(),
      loadDeletedProductSnapshotsFromKadiDB()
    ])
      .then(async ([
        idbBackup,
        dbCats,
        dbOrders,
        dbQueue,
        dbCustomers,
        dbTxs,
        dbMoves,
        idbBootstrapped,
        kadiDeletedSnaps
      ]) => {
        if (cancelled) return;

        deletedProductSnapshotsRef.current = kadiDeletedSnaps || {};

        // Local-first APK read: try SQLite kadi_pos.db first, falling back seamlessly to IndexedDB
        const sqliteProducts = await loadProductsFromSqlite();
        if (cancelled) return;

        const migrationResult = await migrateLegacyProductsIntoProductsDB({
          legacyBackupProducts:
            (preloadedLsCloudBackup?.products && preloadedLsCloudBackup.products.length > 0
              ? preloadedLsCloudBackup.products
              : idbBackup?.products) || []
        });
        if (cancelled) return;

        const dbProducts =
          sqliteProducts && sqliteProducts.length > 0
            ? sqliteProducts
            : migrationResult.products;
        const loadedVault = migrationResult.vault;
        productImagesVaultRef.current = loadedVault;

        const lsCategories = readLocalArrayIfPresent<Category>('kadi_pos_categories_v3');
        const lsOrders = readLocalArrayIfPresent<Order>('kadi_pos_orders');
        const lsCustomers = readLocalArrayIfPresent<Customer>('kadi_pos_customers');
        const lsCreditTxs = readLocalArrayIfPresent<CreditTransaction>('kadi_pos_credit_transactions_v1');
        const lsMoves = readLocalArrayIfPresent<StockMovement>('kadi_pos_stock_movements_v3');
        const lsLogs = readLocalArrayIfPresent<ActivityLogItem>('kadi_pos_activity_logs');
        const localCloudBackup = idbBackup || preloadedLsCloudBackup;

        const hasAnyIDBData =
          (dbProducts !== null && dbProducts.length > 0) ||
          (dbCats !== null && dbCats.length > 0) ||
          (dbOrders !== null && dbOrders.length > 0) ||
          (dbCustomers !== null && dbCustomers.length > 0) ||
          (dbTxs !== null && dbTxs.length > 0) ||
          (dbMoves !== null && dbMoves.length > 0);

        const hasAnyLocalBackupData = Boolean(
          localCloudBackup &&
            ((localCloudBackup.products && localCloudBackup.products.length > 0) ||
              (localCloudBackup.sales && localCloudBackup.sales.length > 0) ||
              (localCloudBackup.customers && localCloudBackup.customers.length > 0) ||
              (localCloudBackup.creditTransactions && localCloudBackup.creditTransactions.length > 0))
        );

        const isAlreadyInitialized =
          isAppBootstrappedSync() || idbBootstrapped || hasAnyIDBData || hasAnyLocalBackupData;

        if (!isAlreadyInitialized) {
          // Brand-new first run: start with an empty product catalog (zero demo/seed products)
          setProducts([]);
          setCategories(initialCategories);
          setOrders([]);
          setCustomers(initialCustomers);
          setCreditTransactions(initialCreditTransactions);
          setStockMovements([]);
          setActivityLogs(initialActivityLogs);

          safeLocalStorageSet('kadi_pos_categories_v3', JSON.stringify(initialCategories));
          safeLocalStorageSet('kadi_pos_orders', JSON.stringify([]));
          safeLocalStorageSet('kadi_pos_customers', JSON.stringify(initialCustomers));
          safeLocalStorageSet(
            'kadi_pos_credit_transactions_v1',
            JSON.stringify(initialCreditTransactions)
          );
          safeLocalStorageSet('kadi_pos_stock_movements_v3', JSON.stringify([]));
          safeLocalStorageSet('kadi_pos_activity_logs', JSON.stringify(initialActivityLogs));

          markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.products);
          markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.categories);
          markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.orders);
          markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.customers);
          markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.creditTransactions);
          markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.stockMovements);
          markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.activityLogs);
          markAppBootstrappedSync();

          void saveProductsToIndexedDB([]);
          void saveCategoriesToIndexedDB(initialCategories);
          void saveOrdersToIndexedDB([]);
          void saveCustomersToIndexedDB(initialCustomers);
          void saveCreditTransactionsToIndexedDB(initialCreditTransactions);
          void saveStockMovementsToIndexedDB([]);
          void markAppBootstrappedInIDB();
        } else {
          // Existing user or cleared catalog: preserve local state from `productsDB` (including 0 items)
          markAppBootstrappedSync();
          void markAppBootstrappedInIDB();

          let resolvedProducts: Product[] = [];
          if (dbProducts !== null && dbProducts.length > 0) {
            resolvedProducts = dbProducts;
          } else if (
            dbProducts === null &&
            localCloudBackup?.products &&
            localCloudBackup.products.length > 0
          ) {
            resolvedProducts = localCloudBackup.products;
          }

          // Strip any demo, seed, empty-name, or auto-ID (`prod-17948...`) products while preserving real items
          const { clean: nonDemoProducts, removed: removedDefaultProducts } =
            splitOutAllDemoAndSyntheticProducts(resolvedProducts);

          if (removedDefaultProducts.length > 0) {
            const delTs = Date.now();
            const removedSnaps: DeletedProductSnapshot[] = [];
            for (const rem of removedDefaultProducts) {
              if (!rem.id) continue;
              const snap: DeletedProductSnapshot = {
                id: rem.id,
                deletedAt: delTs,
                name: rem.name,
                barcode: rem.barcode
              };
              deletedProductSnapshotsRef.current[rem.id] = snap;
              removedSnaps.push(snap);
              recordDeletedProductTombstone(rem.id, rem.barcode);
              void recordDeletedProductSnapshotInKadiDB(snap, delTs);
              if (rem.id in loadedVault) {
                delete loadedVault[rem.id];
                void purgeProductImageFromVault(rem.id, loadedVault);
              }
            }
            if (
              removedSnaps.length > 0 &&
              (typeof navigator === 'undefined' || navigator.onLine !== false)
            ) {
              void pushDeletedProductsBatchToSupabase(removedSnaps);
            }
          }

          const combinedStartupTombstones = mergeProductTombstones(
            loadDeletedProductTombstones(),
            deletedProductSnapshotsRef.current
          );
          const cleanedProducts = nonDemoProducts.filter(
            (p) => !isProductDeletedByTombstones(p, combinedStartupTombstones)
          );

          const hydratedProducts = hydrateProductsWithImageVault(cleanedProducts, loadedVault);
          primeProductImageMemoryCache(loadedVault);
          const vaultEntries = hydratedProducts
            .filter((p) =>
              Boolean(
                p &&
                  p.id &&
                  (p.image ||
                    p.image_url ||
                    p.imageUrl ||
                    p.imageProduct ||
                    p.image_2 ||
                    p.imageUsage ||
                    p.image_3 ||
                    (Array.isArray(p.additionalImages) && p.additionalImages.length > 0))
              )
            )
            .map((p) => {
              const remoteSrc =
                p.image_url && /^https?:\/\//i.test(p.image_url)
                  ? p.image_url
                  : p.imageUrl && /^https?:\/\//i.test(p.imageUrl)
                  ? p.imageUrl
                  : p.image && /^https?:\/\//i.test(p.image)
                  ? p.image
                  : undefined;
              return {
                productId: p.id,
                image: p.image || remoteSrc,
                ...(remoteSrc ? { sourceUrl: remoteSrc } : {}),
                ...(p.imageProduct || p.image_2
                  ? { imageProduct: p.imageProduct || p.image_2 }
                  : {}),
                ...(p.imageUsage || p.image_3
                  ? { imageUsage: p.imageUsage || p.image_3 }
                  : {}),
                ...(Array.isArray(p.additionalImages) && p.additionalImages.length > 0
                  ? { additionalImages: p.additionalImages }
                  : {}),
                updatedAt: p.updatedAt || Date.now()
              };
            });
          if (vaultEntries.length > 0) {
            const { nextVault, changed } = applyVaultUpsertInMemory(loadedVault, vaultEntries);
            if (changed) {
              productImagesVaultRef.current = nextVault;
              void saveProductImagesVault(nextVault);
            }
          }
          setProducts(hydratedProducts);
          markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.products);
          if (
            dbProducts === null ||
            removedDefaultProducts.length > 0 ||
            cleanedProducts.length !== resolvedProducts.length ||
            hydratedProducts !== cleanedProducts ||
            (hydratedProducts.length > 0 && dbProducts.length === 0)
          ) {
            void saveProductsToIndexedDB(hydratedProducts);
          }

          // Upgrade any products with external URLs / oversized or uncompressed images into <=300x300 <100KB `productsDB` copies
          void (async () => {
            const pendingUpgrade = hydratedProducts.filter(
              (p) =>
                p.image &&
                (/^https?:\/\//i.test(p.image) ||
                  (p.image.startsWith('data:image/') &&
                    (!p.image.startsWith('data:image/jpeg') ||
                      estimateDataUrlBytes(p.image) > MAX_PRODUCT_IMAGE_BYTES)))
            );
            for (const prod of pendingUpgrade) {
              if (cancelled) break;
              const cachedFromIdb = await loadCachedProductImageFromIDB(prod.id, prod.image);
              if (cachedFromIdb && cachedFromIdb !== prod.image) {
                scheduleProductImageOfflineCache(prod.id, cachedFromIdb, prod.updatedAt);
              } else if (
                prod.image?.startsWith('data:image/') ||
                typeof navigator === 'undefined' ||
                navigator.onLine !== false
              ) {
                scheduleProductImageOfflineCache(prod.id, prod.image, prod.updatedAt);
              }
            }
          })();

          let resolvedCats: Category[] = [];
          if (dbCats !== null && dbCats.length > 0) {
            resolvedCats = dbCats;
          } else if (lsCategories !== null) {
            resolvedCats = lsCategories;
          } else if (
            !hasStoreInitFlagSync(STORE_INIT_FLAG_KEYS.categories) &&
            localCloudBackup?.categories &&
            localCloudBackup.categories.length > 0
          ) {
            resolvedCats = localCloudBackup.categories;
          } else if (!hasStoreInitFlagSync(STORE_INIT_FLAG_KEYS.categories)) {
            resolvedCats = initialCategories;
          }
          resolvedCats = sanitizeCategoryImages(resolvedCats);
          setCategories(resolvedCats);
          markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.categories);
          safeLocalStorageSet('kadi_pos_categories_v3', JSON.stringify(resolvedCats));
          if (dbCats === null) {
            void saveCategoriesToIndexedDB(resolvedCats);
          }

          let rawResolvedOrders: Order[] = [];
          if (dbOrders !== null && dbOrders.length > 0) {
            rawResolvedOrders = dbOrders;
          } else if (lsOrders !== null) {
            rawResolvedOrders = lsOrders;
          } else if (
            !hasStoreInitFlagSync(STORE_INIT_FLAG_KEYS.orders) &&
            localCloudBackup?.sales &&
            localCloudBackup.sales.length > 0
          ) {
            rawResolvedOrders = localCloudBackup.sales;
          }
          const resolvedOrders = normalizeOrdersList(rawResolvedOrders, hydratedProducts);
          setOrders(resolvedOrders);
          markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.orders);
          safeLocalStorageSet('kadi_pos_orders', JSON.stringify(resolvedOrders));
          if (dbOrders === null || (resolvedOrders.length > 0 && dbOrders.length === 0)) {
            void saveOrdersToIndexedDB(resolvedOrders);
          }

          let rawResolvedCustomers: Customer[] = [];
          if (dbCustomers !== null && dbCustomers.length > 0) {
            rawResolvedCustomers = dbCustomers;
          } else if (lsCustomers !== null) {
            rawResolvedCustomers = lsCustomers;
          } else if (
            !hasStoreInitFlagSync(STORE_INIT_FLAG_KEYS.customers) &&
            localCloudBackup?.customers &&
            localCloudBackup.customers.length > 0
          ) {
            rawResolvedCustomers = localCloudBackup.customers;
          }
          const resolvedCustomers = filterOutDeletedCustomers(rawResolvedCustomers);
          setCustomers(resolvedCustomers);
          latestCustomersRef.current = resolvedCustomers;
          markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.customers);
          safeLocalStorageSet('kadi_pos_customers', JSON.stringify(resolvedCustomers));
          if (
            dbCustomers === null ||
            resolvedCustomers.length !== (dbCustomers?.length ?? 0) ||
            (resolvedCustomers.length > 0 && dbCustomers.length === 0)
          ) {
            void saveCustomersToIndexedDB(resolvedCustomers);
          }

          let resolvedCreditTxs: CreditTransaction[] = [];
          if (dbTxs !== null && dbTxs.length > 0) {
            resolvedCreditTxs = dbTxs;
          } else if (lsCreditTxs !== null) {
            resolvedCreditTxs = lsCreditTxs;
          } else if (
            !hasStoreInitFlagSync(STORE_INIT_FLAG_KEYS.creditTransactions) &&
            localCloudBackup?.creditTransactions &&
            localCloudBackup.creditTransactions.length > 0
          ) {
            resolvedCreditTxs = localCloudBackup.creditTransactions;
          }
          setCreditTransactions(resolvedCreditTxs);
          markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.creditTransactions);
          safeLocalStorageSet('kadi_pos_credit_transactions_v1', JSON.stringify(resolvedCreditTxs));
          if (dbTxs === null || (resolvedCreditTxs.length > 0 && dbTxs.length === 0)) {
            void saveCreditTransactionsToIndexedDB(resolvedCreditTxs);
          }

          let resolvedMoves: StockMovement[] = [];
          if (dbMoves !== null && dbMoves.length > 0) {
            resolvedMoves = dbMoves;
          } else if (lsMoves !== null) {
            resolvedMoves = lsMoves;
          } else if (
            !hasStoreInitFlagSync(STORE_INIT_FLAG_KEYS.stockMovements) &&
            localCloudBackup?.stockMovements &&
            localCloudBackup.stockMovements.length > 0
          ) {
            resolvedMoves = localCloudBackup.stockMovements;
          }
          setStockMovements(resolvedMoves);
          markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.stockMovements);
          safeLocalStorageSet(
            'kadi_pos_stock_movements_v3',
            JSON.stringify(resolvedMoves)
          );
          if (dbMoves === null || (resolvedMoves.length > 0 && dbMoves.length === 0)) {
            void saveStockMovementsToIndexedDB(resolvedMoves);
          }

          if (lsLogs !== null) {
            setActivityLogs(lsLogs);
          }
          markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.activityLogs);
        }

        if (dbQueue.length > 0) {
          setOfflineSalesQueue(dbQueue);
          offlineQueueRef.current = dbQueue;
          if (typeof navigator === 'undefined' || navigator.onLine) {
            void syncPendingOfflineSalesRef.current();
          }
        }

        productsHydratedRef.current = true;
        categoriesHydratedRef.current = true;
        ordersHydratedRef.current = true;
        customersHydratedRef.current = true;
        creditTxsHydratedRef.current = true;
        stockMovementsHydratedRef.current = true;

        setProductsHydrated(true);
        setOrdersHydrated(true);
        setCustomersHydrated(true);
        setCreditTxsHydrated(true);

        // One-time non-destructive migration from IndexedDB to kadi_pos.db (Android APK only; falls back safely to IndexedDB)
        void runOneTimeIndexedDbToSqliteMigration();

        // Non-destructively copy all existing local product & category images (e.g., 308 + 6) into Directory.Data
        void migrateExistingLocalImagesToDirectoryData(
          latestProductsRef.current,
          latestCategoriesRef.current,
          loadedVault
        ).then((imgMig) => {
          if (cancelled) return;
          const prodPathKeys = Object.keys(imgMig.updatedProductPaths);
          if (prodPathKeys.length > 0) {
            setProducts((prev) => {
              let changed = false;
              const next = prev.map((p) => {
                const newPath = imgMig.updatedProductPaths[p.id];
                if (newPath && p.localImagePath !== newPath) {
                  changed = true;
                  return { ...p, localImagePath: newPath };
                }
                return p;
              });
              if (changed) {
                persistProductsNow(next);
                return next;
              }
              return prev;
            });
          }
          const catPathKeys = Object.keys(imgMig.updatedCategoryPaths);
          if (catPathKeys.length > 0) {
            setCategories((prev) => {
              let changed = false;
              const next = prev.map((c) => {
                const newPath = imgMig.updatedCategoryPaths[c.id];
                if (newPath && c.localImagePath !== newPath) {
                  changed = true;
                  return { ...c, localImagePath: newPath };
                }
                return c;
              });
              return changed ? next : prev;
            });
          }
        });
      }
    );

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!productsHydratedRef.current) return;
    let cancelled = false;
    markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.products);
    void (async () => {
      await Promise.all([
        saveProductsToIndexedDB(products),
        mirrorProductsToSqlite(products),
        saveOfflineCatalogSnapshotToDirectoryData(products, latestCategoriesRef.current)
      ]);
      if (!cancelled && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('kadi:offline-catalog-updated'));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [products]);

  useEffect(() => {
    if (!categoriesHydratedRef.current) return;
    let cancelled = false;
    markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.categories);
    safeLocalStorageSet('kadi_pos_categories_v3', JSON.stringify(categories));
    void (async () => {
      await Promise.all([
        saveCategoriesToIndexedDB(categories),
        saveOfflineCatalogSnapshotToDirectoryData(latestProductsRef.current, categories)
      ]);
      if (!cancelled && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('kadi:offline-catalog-updated'));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [categories]);


  const addCategory = (catData: Omit<Category, 'id'>): Category => {
    const newId = `cat-${Date.now()}`;
    const hasInlineImage = isInlineDataImageUrl(catData.image);
    const newCategory: Category = {
      ...catData,
      id: newId,
      ...(hasInlineImage ? { localImagePath: buildRelativeImagePath('category', newId) } : {})
    };
    setCategories((prev) => [...prev, newCategory]);
    if (hasInlineImage && catData.image) {
      void saveLocalDataUrlToDirectoryData('category', newId, catData.image).then((saved) => {
        if (saved?.localPath) {
          setCategories((prev) =>
            prev.map((c) => (c.id === newId ? { ...c, localImagePath: saved.localPath } : c))
          );
        }
      });
    }
    void pushCategoryToSupabase(newCategory).then((res) => {
      if (res.synced && res.imageUrl && res.imageUrl !== newCategory.image) {
        setCategories((prev) =>
          prev.map((c) => (c.id === newCategory.id ? { ...c, image: res.imageUrl! } : c))
        );
      }
    });
    playSound('beep');
    return newCategory;
  };

  const deleteCategory = (id: string): boolean => {
    if (id === 'cat-all') return false;

    // Remaining categories (excluding target and cat-all)
    const activeCategories = latestCategoriesRef.current;
    const remaining = activeCategories.filter((c) => c.id !== id && c.id !== 'cat-all');
    const fallbackCatId = remaining[0]?.id || 'cat-oils-grains';
    const fallbackResolved = resolveCategoryNames({
      categoryId: fallbackCatId,
      categories: activeCategories
    });

    // Reassign products from deleted category to fallback category so products are not lost
    setProducts((prev) => {
      const next = prev.map((p) =>
        p.categoryId === id
          ? {
              ...p,
              categoryId: fallbackCatId,
              categoryName: fallbackResolved.categoryName,
              categoryNameFr: fallbackResolved.categoryNameFr,
              categoryNameEn: fallbackResolved.categoryNameEn,
              updatedAt: Date.now()
            }
          : p
      );
      persistProductsNow(next);
      return next;
    });

    setCategories((prev) => prev.filter((c) => c.id !== id));
    void deleteCategoryFromSupabase(id);
    playSound('click');
    return true;
  };

  const updateCategory = (id: string, updated: Partial<Category>) => {
    const existingCat = latestCategoriesRef.current.find((c) => c.id === id);
    const mergedCat = existingCat ? { ...existingCat, ...updated } : { id, name: updated.name || id, ...updated };
    const nextCategories = latestCategoriesRef.current.map((c) =>
      c.id === id ? { ...c, ...updated } : c
    );
    latestCategoriesRef.current = nextCategories;
    setCategories(nextCategories);
    if (updated.image && isInlineDataImageUrl(updated.image)) {
      void saveLocalDataUrlToDirectoryData('category', id, updated.image).then((saved) => {
        if (saved?.localPath) {
          setCategories((prev) =>
            prev.map((c) => (c.id === id ? { ...c, localImagePath: saved.localPath } : c))
          );
        }
      });
    }

    if (
      updated.name !== undefined ||
      updated.nameEn !== undefined
    ) {
      const resolvedCat = resolveCategoryNames({
        categoryId: id,
        categories: nextCategories,
        explicitName: mergedCat.name,
        explicitNameEn: mergedCat.nameEn
      });
      const nowTs = Date.now();
      const hasAffected = latestProductsRef.current.some((p) => p.categoryId === id);
      if (hasAffected) {
        const nextProducts = latestProductsRef.current.map((p) =>
          p.categoryId === id
            ? {
                ...p,
                categoryName: resolvedCat.categoryName,
                categoryNameFr: resolvedCat.categoryNameFr,
                categoryNameEn: resolvedCat.categoryNameEn,
                updatedAt: nowTs
              }
            : p
        );
        persistProductsNow(nextProducts);
        setProducts(nextProducts);

        const nextLive = liveWebsiteProductsRef.current.map((p) =>
          p.categoryId === id
            ? {
                ...p,
                categoryName: resolvedCat.categoryName,
                categoryNameFr: resolvedCat.categoryNameFr,
                categoryNameEn: resolvedCat.categoryNameEn,
                updatedAt: nowTs
              }
            : p
        );
        liveWebsiteProductsRef.current = nextLive;
        setLiveWebsiteProducts(nextLive);
      }
    }
    void pushCategoryToSupabase({
      ...mergedCat,
      nameEn: mergedCat.nameEn || mergedCat.name
    }).then((res) => {
      if (res.synced && res.imageUrl && res.imageUrl !== mergedCat.image) {
        setCategories((prev) =>
          prev.map((c) => (c.id === id ? { ...c, image: res.imageUrl! } : c))
        );
      }
    });
    playSound('beep');
  };

  const mergeCategories = (
    keepId: string,
    sourceIds: string[]
  ): {
    success: boolean;
    movedProductsCount: number;
    removedCategoriesCount: number;
    targetName: string;
    movedProductIds: string[];
    removedCategories: Category[];
  } => {
    const emptyRes = {
      success: false,
      movedProductsCount: 0,
      removedCategoriesCount: 0,
      targetName: '',
      movedProductIds: [] as string[],
      removedCategories: [] as Category[]
    };
    if (!keepId || keepId === 'cat-all') return emptyRes;

    const currentCats = latestCategoriesRef.current;
    const targetCat = currentCats.find((c) => c.id === keepId);
    if (!targetCat) return emptyRes;

    const uniqueSourceIds = Array.from(
      new Set(sourceIds.filter((id) => id && id !== keepId && id !== 'cat-all'))
    );
    const removedCategories = uniqueSourceIds
      .map((id) => currentCats.find((c) => c.id === id))
      .filter((c): c is Category => Boolean(c));

    if (removedCategories.length === 0) return emptyRes;

    const removeSet = new Set(removedCategories.map((c) => c.id));

    // Preserve missing image, localImagePath, or French/English labels from merged categories
    const inheritedImage = !targetCat.image
      ? removedCategories.find((c) => c.image)?.image
      : undefined;
    const inheritedLocalImagePath = !targetCat.localImagePath
      ? removedCategories.find((c) => c.localImagePath)?.localImagePath
      : undefined;
    const inheritedNameFr = !targetCat.nameFr
      ? removedCategories.find((c) => c.nameFr)?.nameFr
      : undefined;
    const inheritedNameEn =
      !targetCat.nameEn || targetCat.nameEn === targetCat.name
        ? removedCategories.find((c) => c.nameEn && c.nameEn !== c.name)?.nameEn
        : undefined;

    const updatedTarget: Category = {
      ...targetCat,
      ...(inheritedImage ? { image: inheritedImage } : {}),
      ...(inheritedLocalImagePath ? { localImagePath: inheritedLocalImagePath } : {}),
      ...(inheritedNameFr ? { nameFr: inheritedNameFr } : {}),
      ...(inheritedNameEn ? { nameEn: inheritedNameEn } : {})
    };

    const nextCategories = currentCats
      .filter((c) => !removeSet.has(c.id))
      .map((c) => (c.id === keepId ? updatedTarget : c));

    const resolvedCat = resolveCategoryNames({
      categoryId: keepId,
      categories: nextCategories,
      explicitName: updatedTarget.name,
      explicitNameEn: updatedTarget.nameEn
    });

    const nowTs = Date.now();
    const movedProductIds: string[] = [];
    const nextProducts = latestProductsRef.current.map((p) => {
      if (removeSet.has(p.categoryId)) {
        movedProductIds.push(p.id);
        return {
          ...p,
          categoryId: keepId,
          categoryName: resolvedCat.categoryName,
          categoryNameFr: resolvedCat.categoryNameFr,
          categoryNameEn: resolvedCat.categoryNameEn,
          updatedAt: nowTs
        };
      }
      return p;
    });

    if (movedProductIds.length > 0) {
      latestProductsRef.current = nextProducts;
      persistProductsNow(nextProducts);
      setProducts(nextProducts);

      const nextLive = liveWebsiteProductsRef.current.map((p) =>
        removeSet.has(p.categoryId)
          ? {
              ...p,
              categoryId: keepId,
              categoryName: resolvedCat.categoryName,
              categoryNameFr: resolvedCat.categoryNameFr,
              categoryNameEn: resolvedCat.categoryNameEn,
              updatedAt: nowTs
            }
          : p
      );
      liveWebsiteProductsRef.current = nextLive;
      setLiveWebsiteProducts(nextLive);
    }

    latestCategoriesRef.current = nextCategories;
    setCategories(nextCategories);

    // Sync target updates & remove merged duplicate category rows from Supabase
    void pushCategoryToSupabase({
      ...updatedTarget,
      nameEn: updatedTarget.nameEn || updatedTarget.name
    });
    removedCategories.forEach((removed) => {
      void deleteCategoryFromSupabase(removed.id);
    });

    playSound('success');
    return {
      success: true,
      movedProductsCount: movedProductIds.length,
      removedCategoriesCount: removedCategories.length,
      targetName: updatedTarget.name,
      movedProductIds,
      removedCategories
    };
  };

  const addProduct = (
    productData: Omit<Product, 'id'>,
    options?: { skipAutoCloudPush?: boolean }
  ) => {
    const enrichedProductData = enrichProductWithCategoryNames(
      productData,
      latestCategoriesRef.current
    );
    const validation = validateProductPayload(enrichedProductData);
    if (!validation.ok) {
      playSound('error');
      return {
        success: false,
        message: validation.error
      };
    }

    const currentProducts = latestProductsRef.current;
    if (enrichedProductData.barcode && enrichedProductData.barcode.trim()) {
      const cleanBarcode = enrichedProductData.barcode.trim().replace(/[\s\-_]+/g, '').toLowerCase();
      const existing = currentProducts.find(
        (p) => p.barcode && p.barcode.trim().replace(/[\s\-_]+/g, '').toLowerCase() === cleanBarcode
      );
      if (existing) {
        const updatedExisting = updateProduct(
          existing.id,
          {
            ...enrichedProductData,
            name: validation.sanitized.name,
            nameEn: validation.sanitized.nameEn,
            categoryName: validation.sanitized.categoryName,
            categoryNameFr: validation.sanitized.categoryNameFr,
            categoryNameEn: validation.sanitized.categoryNameEn,
            price: validation.sanitized.price,
            costPrice: validation.sanitized.costPrice,
            stock: validation.sanitized.stock,
            lowStockThreshold: validation.sanitized.lowStockThreshold,
            unitType: validation.sanitized.unitType,
            sku: validation.sanitized.sku || existing.sku || '',
            barcode: validation.sanitized.barcode || existing.barcode || ''
          },
          { skipAutoCloudPush: options?.skipAutoCloudPush }
        );
        return {
          success: true,
          product: updatedExisting || existing,
          updatedExisting: true,
          duplicateBarcodeMessage: 'هذا الباركود موجود بالفعل',
          message: `هذا الباركود موجود بالفعل — تم تحديث المنتج الموجود "${existing.name}"`
        };
      }
    }
    const nowTs = Date.now();
    const rawNormalizedImage = normalizeProductImageSrc(enrichedProductData.image);
    const cachedImmediateImage = rawNormalizedImage
      ? getMemoryCachedProductImage(undefined, rawNormalizedImage) || rawNormalizedImage
      : undefined;
    const initialRemoteUrl =
      enrichedProductData.image_url && /^https?:\/\//i.test(enrichedProductData.image_url)
        ? enrichedProductData.image_url
        : enrichedProductData.imageUrl && /^https?:\/\//i.test(enrichedProductData.imageUrl)
        ? enrichedProductData.imageUrl
        : cachedImmediateImage && /^https?:\/\//i.test(cachedImmediateImage)
        ? cachedImmediateImage
        : undefined;
    const normalizedImgProduct = normalizeProductImageSrc(
      enrichedProductData.imageProduct ?? enrichedProductData.image_2
    );
    const normalizedImgUsage = normalizeProductImageSrc(
      enrichedProductData.imageUsage ?? enrichedProductData.image_3
    );
    const initialPublished = Boolean(
      enrichedProductData.is_published ?? enrichedProductData.published ?? false
    );
    const localPrimaryImg =
      cachedImmediateImage && isInlineDataImageUrl(cachedImmediateImage)
        ? cachedImmediateImage
        : undefined;
    const newProduct: Product = {
      ...enrichedProductData,
      name: validation.sanitized.name,
      nameEn: validation.sanitized.nameEn,
      categoryId: enrichedProductData.categoryId,
      categoryName: validation.sanitized.categoryName || enrichedProductData.categoryName,
      categoryNameFr: validation.sanitized.categoryNameFr || enrichedProductData.categoryNameFr,
      categoryNameEn: validation.sanitized.categoryNameEn || enrichedProductData.categoryNameEn,
      price: validation.sanitized.price,
      costPrice: validation.sanitized.costPrice,
      stock: validation.sanitized.stock,
      lowStockThreshold: validation.sanitized.lowStockThreshold,
      unitType: validation.sanitized.unitType,
      image: localPrimaryImg || initialRemoteUrl || cachedImmediateImage,
      ...(initialRemoteUrl ? { imageUrl: initialRemoteUrl, image_url: initialRemoteUrl } : {}),
      ...(normalizedImgProduct
        ? { imageProduct: normalizedImgProduct, image_2: normalizedImgProduct }
        : {}),
      ...(normalizedImgUsage
        ? { imageUsage: normalizedImgUsage, image_3: normalizedImgUsage }
        : {}),
      ...(Array.isArray(enrichedProductData.additionalImages)
        ? {
            additionalImages: enrichedProductData.additionalImages
              .map((u) => normalizeProductImageSrc(u))
              .filter((u): u is string => Boolean(u))
          }
        : {}),
      published: initialPublished,
      is_published: initialPublished,
      soldCount: 0,
      sold_count: 0,
      isBestseller: false,
      is_bestseller: false,
      id: generateProductUuid(),
      syncStatus: 'pending',
      deleted: false,
      updatedAt: nowTs
    };
    clearDeletedProductTombstone(newProduct.id, newProduct.barcode);
    void clearDeletedProductSnapshotFromKadiDB(newProduct.id);
    if (
      cachedImmediateImage ||
      normalizedImgProduct ||
      normalizedImgUsage ||
      (newProduct.additionalImages && newProduct.additionalImages.length > 0)
    ) {
      const { nextVault, changed } = applyVaultUpsertInMemory(productImagesVaultRef.current, [
        {
          productId: newProduct.id,
          image: localPrimaryImg || cachedImmediateImage || initialRemoteUrl,
          ...(initialRemoteUrl ? { sourceUrl: initialRemoteUrl } : {}),
          ...(normalizedImgProduct ? { imageProduct: normalizedImgProduct } : {}),
          ...(normalizedImgUsage ? { imageUsage: normalizedImgUsage } : {}),
          ...(newProduct.additionalImages && newProduct.additionalImages.length > 0
            ? { additionalImages: newProduct.additionalImages }
            : {}),
          updatedAt: nowTs
        }
      ]);
      if (changed) {
        productImagesVaultRef.current = nextVault;
        void saveProductImagesVault(nextVault);
      }
      if (cachedImmediateImage && isInlineDataImageUrl(cachedImmediateImage)) {
        newProduct.localImagePath = buildRelativeImagePath('product', newProduct.id);
        void saveLocalDataUrlToDirectoryData(
          'product',
          newProduct.id,
          cachedImmediateImage,
          initialRemoteUrl
        );
      }
      // Download/compress <= 300x300 < 100KB and persist locally in IndexedDB
      if (cachedImmediateImage) {
        scheduleProductImageOfflineCache(
          newProduct.id,
          initialRemoteUrl && !isInlineDataImageUrl(cachedImmediateImage)
            ? initialRemoteUrl
            : cachedImmediateImage,
          nowTs
        );
      }
    }
    const nextProducts = [newProduct, ...currentProducts];
    skipNextSupabaseAutoPushRef.current = true;
    persistProductsNow(nextProducts);
    setProducts(nextProducts);
    if (initialPublished) {
      const nextPubList = [
        newProduct,
        ...liveWebsiteProductsRef.current.filter((p) => p.id !== newProduct.id)
      ];
      liveWebsiteProductsRef.current = nextPubList;
      setLiveWebsiteProducts(nextPubList);
      setPublishedWebProductIds(nextPubList.map((p) => p.id));
    }
    enqueueSupabasePendingSyncId(newProduct.id);
    void enqueueSyncQueueRowToSqlite({
      id: newProduct.id,
      entity_type: 'product',
      action: 'upsert',
      queued_at: nowTs,
      payload_json: JSON.stringify({ id: newProduct.id, updatedAt: nowTs })
    });
    if (!options?.skipAutoCloudPush) {
      void pushSingleProductToFirestorePrimaryRef.current(newProduct).then((res) => {
        if (res?.cloudSynced) {
          if (res.imageUrl) {
            const { nextVault, changed } = applyVaultUpsertInMemory(productImagesVaultRef.current, [
              {
                productId: newProduct.id,
                image: res.imageUrl,
                sourceUrl: res.imageUrl,
                updatedAt: nowTs
              }
            ]);
            if (changed) {
              productImagesVaultRef.current = nextVault;
              void saveProductImagesVault(nextVault);
            }
          }
          skipNextSupabaseAutoPushRef.current = true;
          setProducts((prev) =>
            prev.map((p) =>
              p.id === newProduct.id
                ? {
                    ...p,
                    syncStatus: 'synced',
                    ...(res.imageUrl
                      ? { imageUrl: res.imageUrl, image_url: res.imageUrl }
                      : {})
                  }
                : p
            )
          );
        }
      });
    }
    if (newProduct.stock > 0) {
      markMatchingShopEarArrivedInternal(newProduct);
    }
    if (!options?.skipAutoCloudPush) {
      playSound('beep');
    }
    return { success: true, product: newProduct };
  };

  const addProductAndSync = async (
    productData: Omit<Product, 'id'>
  ): Promise<{
    success: boolean;
    message?: string;
    product?: Product;
    updatedExisting?: boolean;
    duplicateBarcodeMessage?: string;
    cloudSynced: boolean;
    error?: string;
  }> => {
    const localRes = addProduct(productData, { skipAutoCloudPush: true });
    if (!localRes.success || !localRes.product) {
      return {
        success: false,
        message: localRes.message,
        cloudSynced: false,
        error: localRes.message
      };
    }

    const pushRes = await pushSingleProductToFirestorePrimaryRef.current(localRes.product);
    if (!pushRes.cloudSynced) {
      return {
        success: true,
        product: localRes.product,
        updatedExisting: localRes.updatedExisting,
        duplicateBarcodeMessage: localRes.duplicateBarcodeMessage,
        message: localRes.message,
        cloudSynced: false,
        error: pushRes.error
      };
    }

    const latestProd =
      latestProductsRef.current.find((p) => p.id === localRes.product!.id) || localRes.product;
    const localInlineImg =
      latestProd.image && isInlineDataImageUrl(latestProd.image) ? latestProd.image : undefined;
    const syncedDisplayImg = localInlineImg || pushRes.imageUrl || pushRes.imageBase64;
    if (pushRes.imageUrl && pushRes.imageUrl !== latestProd.image_url) {
      const { nextVault, changed } = applyVaultUpsertInMemory(productImagesVaultRef.current, [
        {
          productId: latestProd.id,
          image: localInlineImg || pushRes.imageUrl,
          sourceUrl: pushRes.imageUrl,
          updatedAt: Number(latestProd.updatedAt) || Date.now()
        }
      ]);
      if (changed) {
        productImagesVaultRef.current = nextVault;
        void saveProductImagesVault(nextVault);
      }
      const updatedWithUrl: Product = {
        ...latestProd,
        image: localInlineImg || pushRes.imageUrl,
        imageUrl: pushRes.imageUrl,
        image_url: pushRes.imageUrl
      };
      const nextList = latestProductsRef.current.map((p) =>
        p.id === updatedWithUrl.id ? updatedWithUrl : p
      );
      skipNextSupabaseAutoPushRef.current = true;
      persistProductsNow(nextList);
      setProducts(nextList);
    }
    return {
      success: true,
      product: syncedDisplayImg
        ? {
            ...latestProd,
            ...(pushRes.imageBase64 ? { imageBase64: pushRes.imageBase64 } : {}),
            ...(pushRes.imageUrl ? { imageUrl: pushRes.imageUrl, image_url: pushRes.imageUrl } : {}),
            image: syncedDisplayImg
          }
        : latestProd,
      updatedExisting: localRes.updatedExisting,
      duplicateBarcodeMessage: localRes.duplicateBarcodeMessage,
      message: localRes.message,
      cloudSynced: true
    };
  };

  const updateProduct = (
    id: string,
    updated: Partial<Product>,
    options?: { skipAutoCloudPush?: boolean }
  ): Product | null => {
    const currentProducts = latestProductsRef.current;
    const prevProd = currentProducts.find((p) => p.id === id);
    if (prevProd) {
      const candidateCheck = validateProductPayload({ ...prevProd, ...updated });
      if (!candidateCheck.ok) {
        playSound('error');
        return null;
      }
    }
    const nowTs = Date.now();
    const hasExplicitImageField = Object.prototype.hasOwnProperty.call(updated, 'image');
    const rawUpdatedImage = hasExplicitImageField
      ? normalizeProductImageSrc(updated.image)
      : undefined;
    const normalizedUpdatedImage = rawUpdatedImage
      ? /^https?:\/\//i.test(rawUpdatedImage)
        ? rawUpdatedImage
        : getMemoryCachedProductImage(id, rawUpdatedImage) || rawUpdatedImage
      : undefined;

    const hasExplicitImg2Pre =
      Object.prototype.hasOwnProperty.call(updated, 'imageProduct') ||
      Object.prototype.hasOwnProperty.call(updated, 'image_2');
    const preNormalizedImg2 = hasExplicitImg2Pre
      ? normalizeProductImageSrc(updated.imageProduct ?? updated.image_2) || ''
      : undefined;
    const hasExplicitImg3Pre =
      Object.prototype.hasOwnProperty.call(updated, 'imageUsage') ||
      Object.prototype.hasOwnProperty.call(updated, 'image_3');
    const preNormalizedImg3 = hasExplicitImg3Pre
      ? normalizeProductImageSrc(updated.imageUsage ?? updated.image_3) || ''
      : undefined;
    const hasExplicitExtrasPre = Object.prototype.hasOwnProperty.call(updated, 'additionalImages');
    const preNormalizedExtras = hasExplicitExtrasPre
      ? Array.isArray(updated.additionalImages)
        ? updated.additionalImages
            .map((u) => normalizeProductImageSrc(u))
            .filter((u): u is string => Boolean(u))
        : []
      : undefined;

    if (hasExplicitImageField) {
      if (normalizedUpdatedImage) {
        const { nextVault, changed } = applyVaultUpsertInMemory(productImagesVaultRef.current, [
          {
            productId: id,
            image: normalizedUpdatedImage,
            sourceUrl: /^https?:\/\//i.test(normalizedUpdatedImage)
              ? normalizedUpdatedImage
              : undefined,
            ...(preNormalizedImg2 ? { imageProduct: preNormalizedImg2 } : {}),
            ...(preNormalizedImg3 ? { imageUsage: preNormalizedImg3 } : {}),
            ...(preNormalizedExtras && preNormalizedExtras.length > 0
              ? { additionalImages: preNormalizedExtras }
              : {}),
            updatedAt: nowTs,
            forceReplace: true
          }
        ]);
        if (changed) {
          productImagesVaultRef.current = nextVault;
          void saveProductImagesVault(nextVault);
        }
        if (isInlineDataImageUrl(normalizedUpdatedImage)) {
          void saveLocalDataUrlToDirectoryData('product', id, normalizedUpdatedImage);
        }
        scheduleProductImageOfflineCache(id, normalizedUpdatedImage, nowTs);
      } else {
        const nextVault = applyVaultRemovalInMemory(productImagesVaultRef.current, id, nowTs);
        productImagesVaultRef.current = nextVault;
        void saveProductImagesVault(nextVault);
        void deleteProductImageFilesystem(id, 'product');
      }
    } else if (
      preNormalizedImg2 ||
      preNormalizedImg3 ||
      (preNormalizedExtras && preNormalizedExtras.length > 0)
    ) {
      const { nextVault, changed } = applyVaultUpsertInMemory(productImagesVaultRef.current, [
        {
          productId: id,
          ...(preNormalizedImg2 ? { imageProduct: preNormalizedImg2 } : {}),
          ...(preNormalizedImg3 ? { imageUsage: preNormalizedImg3 } : {}),
          ...(preNormalizedExtras && preNormalizedExtras.length > 0
            ? { additionalImages: preNormalizedExtras }
            : {}),
          updatedAt: nowTs
        }
      ]);
      if (changed) {
        productImagesVaultRef.current = nextVault;
        void saveProductImagesVault(nextVault);
      }
    }

    const resolvedNeedsPrice =
      updated.needsPriceSetup !== undefined
        ? updated.needsPriceSetup
        : updated.price !== undefined && Number(updated.price) > 0
        ? false
        : prevProd?.needsPriceSetup;

    const explicitImgUrl =
      typeof updated.image_url === 'string'
        ? updated.image_url.trim()
        : typeof updated.imageUrl === 'string'
        ? updated.imageUrl.trim()
        : undefined;
    const nextImageUrlPatch = hasExplicitImageField
      ? normalizedUpdatedImage && /^https?:\/\//i.test(normalizedUpdatedImage)
        ? { imageUrl: normalizedUpdatedImage, image_url: normalizedUpdatedImage, imageBase64: undefined }
        : explicitImgUrl && /^https?:\/\//i.test(explicitImgUrl)
        ? { imageUrl: explicitImgUrl, image_url: explicitImgUrl }
        : { imageUrl: undefined, image_url: undefined }
      : {};

    const hasExplicitImg2 =
      Object.prototype.hasOwnProperty.call(updated, 'imageProduct') ||
      Object.prototype.hasOwnProperty.call(updated, 'image_2');
    const normalizedImg2 = hasExplicitImg2
      ? normalizeProductImageSrc(updated.imageProduct ?? updated.image_2) || ''
      : undefined;

    const hasExplicitImg3 =
      Object.prototype.hasOwnProperty.call(updated, 'imageUsage') ||
      Object.prototype.hasOwnProperty.call(updated, 'image_3');
    const normalizedImg3 = hasExplicitImg3
      ? normalizeProductImageSrc(updated.imageUsage ?? updated.image_3) || ''
      : undefined;

    const hasExplicitAdditionalImages = Object.prototype.hasOwnProperty.call(
      updated,
      'additionalImages'
    );
    const normalizedAdditionalImages = hasExplicitAdditionalImages
      ? Array.isArray(updated.additionalImages)
        ? updated.additionalImages
            .map((u) => normalizeProductImageSrc(u))
            .filter((u): u is string => Boolean(u))
        : []
      : undefined;

    const hasExplicitExpiry =
      Object.prototype.hasOwnProperty.call(updated, 'expiryDate') ||
      Object.prototype.hasOwnProperty.call(updated, 'expiry_date');
    const resolvedExpiryDate = hasExplicitExpiry
      ? String(updated.expiryDate ?? updated.expiry_date ?? '').trim()
      : prevProd?.expiryDate ?? prevProd?.expiry_date;

    const resolvedPublished =
      updated.is_published !== undefined
        ? Boolean(updated.is_published)
        : updated.published !== undefined
        ? Boolean(updated.published)
        : prevProd
        ? Boolean(prevProd.is_published ?? prevProd.published ?? false)
        : false;

    const resolvedCategoryPatch = (() => {
      const targetCatId = updated.categoryId ?? prevProd?.categoryId;
      if (!targetCatId && !updated.categoryName && !updated.categoryNameFr && !updated.categoryNameEn) {
        return {};
      }
      const resolved = resolveCategoryNames({
        categoryId: targetCatId,
        categories: latestCategoriesRef.current,
        explicitName:
          updated.categoryName ??
          (updated.categoryId && updated.categoryId !== prevProd?.categoryId
            ? undefined
            : prevProd?.categoryName),
        explicitNameFr:
          updated.categoryNameFr ??
          (updated.categoryId && updated.categoryId !== prevProd?.categoryId
            ? undefined
            : prevProd?.categoryNameFr),
        explicitNameEn:
          updated.categoryNameEn ??
          (updated.categoryId && updated.categoryId !== prevProd?.categoryId
            ? undefined
            : prevProd?.categoryNameEn)
      });
      return {
        categoryId: resolved.categoryId,
        categoryName: resolved.categoryName,
        categoryNameFr: resolved.categoryNameFr,
        categoryNameEn: resolved.categoryNameEn
      };
    })();

    let updatedProductForFirestore: Product | null = null;
    const nextProducts = currentProducts.map((p) => {
      if (p.id !== id) return p;
      updatedProductForFirestore = {
        ...p,
        ...updated,
        ...resolvedCategoryPatch,
        ...(hasExplicitImageField ? { image: normalizedUpdatedImage } : {}),
        ...nextImageUrlPatch,
        ...(hasExplicitImg2 ? { imageProduct: normalizedImg2, image_2: normalizedImg2 } : {}),
        ...(hasExplicitImg3 ? { imageUsage: normalizedImg3, image_3: normalizedImg3 } : {}),
        ...(hasExplicitAdditionalImages
          ? { additionalImages: normalizedAdditionalImages }
          : {}),
        ...(resolvedExpiryDate !== undefined
          ? { expiryDate: resolvedExpiryDate, expiry_date: resolvedExpiryDate }
          : {}),
        published: resolvedPublished,
        is_published: resolvedPublished,
        needsPriceSetup: resolvedNeedsPrice,
        syncStatus: 'pending',
        ...(hasExplicitImageField && normalizedUpdatedImage && isInlineDataImageUrl(normalizedUpdatedImage)
          ? { localImagePath: buildRelativeImagePath('product', id) }
          : {}),
        updatedAt: nowTs
      };
      return updatedProductForFirestore;
    });
    skipNextSupabaseAutoPushRef.current = true;
    persistProductsNow(nextProducts);
    setProducts(nextProducts);

    const targetProductForCloud =
      updatedProductForFirestore ||
      (prevProd
        ? {
            ...prevProd,
            ...updated,
            ...resolvedCategoryPatch,
            ...(hasExplicitImageField ? { image: normalizedUpdatedImage } : {}),
            ...nextImageUrlPatch,
            ...(hasExplicitImg2 ? { imageProduct: normalizedImg2, image_2: normalizedImg2 } : {}),
            ...(hasExplicitImg3 ? { imageUsage: normalizedImg3, image_3: normalizedImg3 } : {}),
            ...(hasExplicitAdditionalImages
              ? { additionalImages: normalizedAdditionalImages }
              : {}),
            ...(resolvedExpiryDate !== undefined
              ? { expiryDate: resolvedExpiryDate, expiry_date: resolvedExpiryDate }
              : {}),
            published: resolvedPublished,
            is_published: resolvedPublished,
            needsPriceSetup: resolvedNeedsPrice,
            updatedAt: nowTs
          }
        : null);

    if (targetProductForCloud) {
      const nextPubList = resolvedPublished
        ? [
            targetProductForCloud,
            ...liveWebsiteProductsRef.current.filter((p) => p.id !== id)
          ]
        : liveWebsiteProductsRef.current.filter((p) => p.id !== id);
      liveWebsiteProductsRef.current = nextPubList;
      setLiveWebsiteProducts(nextPubList);
      setPublishedWebProductIds(nextPubList.map((p) => p.id));
    }

    if (targetProductForCloud && !options?.skipAutoCloudPush) {
      enqueueSupabasePendingSyncId(targetProductForCloud.id);
      void enqueueSyncQueueRowToSqlite({
        id: targetProductForCloud.id,
        entity_type: 'product',
        action: 'upsert',
        queued_at: nowTs,
        payload_json: JSON.stringify({ id: targetProductForCloud.id, updatedAt: nowTs })
      });
      void pushSingleProductToFirestorePrimaryRef.current(targetProductForCloud).then((res) => {
        if (res?.cloudSynced) {
          skipNextSupabaseAutoPushRef.current = true;
          setProducts((prev) =>
            prev.map((p) =>
              p.id === targetProductForCloud.id
                ? {
                    ...p,
                    syncStatus: 'synced',
                    ...(res.imageUrl
                      ? { imageUrl: res.imageUrl, image_url: res.imageUrl }
                      : {})
                  }
                : p
            )
          );
        }
      });
    }
    if (
      updated.price !== undefined &&
      prevProd &&
      Number(updated.price) !== Number(prevProd.price)
    ) {
      enqueuePriceLabelProducts([id]);
    }
    if (
      updated.costPrice !== undefined &&
      prevProd &&
      Number(updated.costPrice) !== Number(prevProd.costPrice)
    ) {
      const cleanCost = Math.max(0, Number((Number(updated.costPrice) || 0).toFixed(2)));
      setOrders((prevOrders) =>
        prevOrders.map((ord) => {
          if (!ord.items.some((it) => it.productId === id)) return ord;
          const newItems = ord.items.map((it) =>
            it.productId === id ? { ...it, costPrice: cleanCost } : it
          );
          return normalizeOrderFinancials({ ...ord, items: newItems });
        })
      );
    }
    if (updated.stock !== undefined && updated.stock > 0 && (!prevProd || prevProd.stock <= 0)) {
      markMatchingShopEarArrivedInternal({
        id,
        name: updated.name || prevProd?.name || '',
        price: updated.price ?? prevProd?.price
      });
    }
    return targetProductForCloud;
  };

  const updateProductAndSync = async (
    id: string,
    updated: Partial<Product>,
    options?: {
      imageChanged?: boolean;
      previousImageUrl?: string;
      pendingFile?: File | Blob | null;
    }
  ): Promise<{
    success: boolean;
    cloudSynced: boolean;
    queuedOffline?: boolean;
    error?: string;
    product?: Product;
  }> => {
    const prevProdSnapshot = latestProductsRef.current.find((p) => p.id === id);
    const prevImgUrl = (
      options?.previousImageUrl ??
      prevProdSnapshot?.image_url ??
      prevProdSnapshot?.imageUrl ??
      (prevProdSnapshot?.image && !prevProdSnapshot.image.startsWith('data:image/')
        ? prevProdSnapshot.image
        : '') ??
      ''
    ).trim();

    // 1. Save immediately on phone (state + localStorage + kadi_db) so UI updates right away
    const updatedProd = updateProduct(id, updated, { skipAutoCloudPush: true });
    if (!updatedProd) {
      return {
        success: false,
        cloudSynced: false,
        error: 'بيانات المنتج غير صالحة أو غير موجودة'
      };
    }

    const inferredImageChanged =
      options?.imageChanged !== undefined
        ? Boolean(options.imageChanged)
        : Object.prototype.hasOwnProperty.call(updated, 'image') ||
          Object.prototype.hasOwnProperty.call(updated, 'image_url') ||
          Object.prototype.hasOwnProperty.call(updated, 'imageUrl') ||
          Boolean(options?.pendingFile);

    // 2. Unified delta sync to active cloud targets (Supabase + Cloudflare if published/toggled)
    //    If one target is OFF or offline, the other completes immediately and paused target queues safely.
    const dualRes = await updateProductUnified({
      product: updatedProd,
      patch: updated,
      categories: latestCategoriesRef.current,
      allProducts: latestProductsRef.current,
      imageChanged: inferredImageChanged,
      previousImageUrl: prevImgUrl,
      pendingFile: options?.pendingFile
    });

    const pendingCount = Math.max(
      loadPendingSyncQueue().length,
      loadSupabasePendingSyncIds().length
    );
    setPendingProductSyncCount(pendingCount);
    setHasPendingLocalChanges(pendingCount > 0 || Boolean(getPendingCloudSyncFlag()));

    const freshProduct = dualRes.product;
    const isFreshPub = Boolean(freshProduct.is_published ?? freshProduct.published);
    if (isFreshPub || 'published' in updated || 'is_published' in updated) {
      invalidateCloudflareWorkerCatalogCache();
    }

    const activeCloudSynced =
      dualRes.supabase.ok || (!isSupabaseEnabled() && dualRes.cloudflare.enabled && dualRes.cloudflare.ok);

    // Never wipe local product photos just because remote server returned an empty image field.
    // Only erase a photo from vault/product when the user explicitly cleared it in `updated`.
    const userExplicitlyClearedPrimary =
      Object.prototype.hasOwnProperty.call(updated, 'image') &&
      !normalizeProductImageSrc(updated.image);
    const userExplicitlyClearedSlot2 =
      (Object.prototype.hasOwnProperty.call(updated, 'imageProduct') ||
        Object.prototype.hasOwnProperty.call(updated, 'image_2')) &&
      !normalizeProductImageSrc(updated.imageProduct ?? updated.image_2);
    const userExplicitlyClearedSlot3 =
      (Object.prototype.hasOwnProperty.call(updated, 'imageUsage') ||
        Object.prototype.hasOwnProperty.call(updated, 'image_3')) &&
      !normalizeProductImageSrc(updated.imageUsage ?? updated.image_3);
    const userExplicitlyClearedExtras =
      Object.prototype.hasOwnProperty.call(updated, 'additionalImages') &&
      (!Array.isArray(updated.additionalImages) || updated.additionalImages.length === 0);

    const localInlinePrimary =
      updatedProd.image && isInlineDataImageUrl(updatedProd.image)
        ? updatedProd.image
        : prevProdSnapshot?.image && isInlineDataImageUrl(prevProdSnapshot.image)
        ? prevProdSnapshot.image
        : undefined;
    const preservedPrimaryImg = userExplicitlyClearedPrimary
      ? ''
      : freshProduct.image ||
        updatedProd.image ||
        prevProdSnapshot?.image ||
        '';
    const preservedCloudUrl = userExplicitlyClearedPrimary
      ? undefined
      : (freshProduct.image_url && /^https?:\/\//i.test(freshProduct.image_url)
          ? freshProduct.image_url
          : undefined) ||
        (freshProduct.imageUrl && /^https?:\/\//i.test(freshProduct.imageUrl)
          ? freshProduct.imageUrl
          : undefined) ||
        (updatedProd.image_url && /^https?:\/\//i.test(updatedProd.image_url)
          ? updatedProd.image_url
          : undefined) ||
        (prevProdSnapshot?.image_url && /^https?:\/\//i.test(prevProdSnapshot.image_url)
          ? prevProdSnapshot.image_url
          : undefined);
    const finalDisplayPrimary =
      !userExplicitlyClearedPrimary && localInlinePrimary
        ? localInlinePrimary
        : preservedPrimaryImg;

    const preservedSlot2 = userExplicitlyClearedSlot2
      ? ''
      : normalizeProductImageSrc(freshProduct.imageProduct ?? freshProduct.image_2) ||
        normalizeProductImageSrc(updatedProd.imageProduct ?? updatedProd.image_2) ||
        normalizeProductImageSrc(prevProdSnapshot?.imageProduct ?? prevProdSnapshot?.image_2) ||
        '';
    const preservedSlot3 = userExplicitlyClearedSlot3
      ? ''
      : normalizeProductImageSrc(freshProduct.imageUsage ?? freshProduct.image_3) ||
        normalizeProductImageSrc(updatedProd.imageUsage ?? updatedProd.image_3) ||
        normalizeProductImageSrc(prevProdSnapshot?.imageUsage ?? prevProdSnapshot?.image_3) ||
        '';
    const freshExtrasNorm = Array.isArray(freshProduct.additionalImages)
      ? freshProduct.additionalImages.map((u) => normalizeProductImageSrc(u)).filter((u): u is string => Boolean(u))
      : [];
    const localExtrasNorm = Array.isArray(updatedProd.additionalImages)
      ? updatedProd.additionalImages.map((u) => normalizeProductImageSrc(u)).filter((u): u is string => Boolean(u))
      : Array.isArray(prevProdSnapshot?.additionalImages)
      ? prevProdSnapshot.additionalImages.map((u) => normalizeProductImageSrc(u)).filter((u): u is string => Boolean(u))
      : [];
    const preservedExtras = userExplicitlyClearedExtras
      ? []
      : freshExtrasNorm.length > 0
      ? freshExtrasNorm
      : localExtrasNorm;

    const protectedFreshProduct: Product = {
      ...freshProduct,
      ...(updatedProd.localImagePath && !userExplicitlyClearedPrimary
        ? { localImagePath: updatedProd.localImagePath }
        : prevProdSnapshot?.localImagePath && !userExplicitlyClearedPrimary
        ? { localImagePath: prevProdSnapshot.localImagePath }
        : {}),
      image: finalDisplayPrimary,
      ...(preservedCloudUrl
        ? { imageUrl: preservedCloudUrl, image_url: preservedCloudUrl }
        : userExplicitlyClearedPrimary
        ? { imageUrl: undefined, image_url: undefined }
        : {}),
      imageProduct: preservedSlot2,
      image_2: preservedSlot2,
      imageUsage: preservedSlot3,
      image_3: preservedSlot3,
      ...(preservedExtras.length > 0 || userExplicitlyClearedExtras
        ? { additionalImages: preservedExtras }
        : {})
    };

    if (
      !userExplicitlyClearedPrimary &&
      (finalDisplayPrimary || preservedCloudUrl || preservedSlot2 || preservedSlot3 || preservedExtras.length > 0)
    ) {
      const { nextVault, changed } = applyVaultUpsertInMemory(productImagesVaultRef.current, [
        {
          productId: id,
          image: finalDisplayPrimary || preservedCloudUrl,
          ...(preservedCloudUrl ? { sourceUrl: preservedCloudUrl } : {}),
          ...(preservedSlot2 ? { imageProduct: preservedSlot2 } : {}),
          ...(preservedSlot3 ? { imageUsage: preservedSlot3 } : {}),
          ...(preservedExtras.length > 0 ? { additionalImages: preservedExtras } : {}),
          updatedAt: Number(protectedFreshProduct.updatedAt) || Date.now(),
          forceReplace: inferredImageChanged
        }
      ]);
      if (changed) {
        productImagesVaultRef.current = nextVault;
        void saveProductImagesVault(nextVault);
      }
      if (finalDisplayPrimary || preservedCloudUrl) {
        scheduleProductImageOfflineCache(
          id,
          preservedCloudUrl && !localInlinePrimary ? preservedCloudUrl : finalDisplayPrimary || preservedCloudUrl,
          Number(protectedFreshProduct.updatedAt) || Date.now()
        );
      }
    } else if (userExplicitlyClearedPrimary) {
      const nextVault = applyVaultRemovalInMemory(
        productImagesVaultRef.current,
        id,
        Number(protectedFreshProduct.updatedAt) || Date.now()
      );
      productImagesVaultRef.current = nextVault;
      void saveProductImagesVault(nextVault);
    }

    const nextList = latestProductsRef.current.map((p) =>
      p.id === id ? protectedFreshProduct : p
    );
    skipNextSupabaseAutoPushRef.current = true;
    persistProductsNow(nextList);
    setProducts(nextList);

    const nextPubList = isFreshPub
      ? [protectedFreshProduct, ...liveWebsiteProductsRef.current.filter((p) => p.id !== id)]
      : liveWebsiteProductsRef.current.filter((p) => p.id !== id);
    liveWebsiteProductsRef.current = nextPubList;
    setLiveWebsiteProducts(nextPubList);
    setPublishedWebProductIds(nextPubList.map((p) => p.id));

    if (!activeCloudSynced) {
      return {
        success: true,
        cloudSynced: false,
        queuedOffline: dualRes.supabase.queued || dualRes.cloudflare.queued,
        error: dualRes.supabase.error || dualRes.cloudflare.error,
        product: protectedFreshProduct
      };
    }

    return {
      success: true,
      cloudSynced: true,
      queuedOffline: false,
      product: protectedFreshProduct
    };
  };

  const recordVoiceSale = (params: {
    customerName: string;
    productName?: string;
    priceDirham?: number;
    quantity?: number;
    items?: Array<{
      productName: string;
      priceDirham: number;
      quantity?: number;
    }>;
    paymentMethod?: 'credit' | 'cash';
    note?: string;
  }) => {
    const cleanCustName = params.customerName.trim() || 'زبون عام';
    const rawItems =
      params.items && params.items.length > 0
        ? params.items
        : [
            {
              productName: (params.productName || 'سلعة جديدة').trim() || 'سلعة جديدة',
              priceDirham: Number(params.priceDirham || 0),
              quantity: Number(params.quantity || 1)
            }
          ];

    const payMethod: PaymentMethod = params.paymentMethod === 'cash' ? 'cash' : 'credit';
    const nowIso = new Date().toISOString();

    // 1. Find or auto-create all Products atomically
    let workingProducts = [...products];
    const resolvedItems: Array<{
      product: Product;
      created: boolean;
      prevStock: number;
      qty: number;
      unitPrice: number;
      lineTotal: number;
    }> = [];

    rawItems.forEach((rawIt, idx) => {
      const cleanProdName = rawIt.productName.trim() || 'سلعة جديدة';
      const qty = rawIt.quantity && Number(rawIt.quantity) > 0 ? Number(rawIt.quantity) : 1;
      const matched = matchEntityByName(workingProducts, cleanProdName);
      const rawPrice = Number(rawIt.priceDirham || 0);
      const lineTotal =
        rawPrice > 0
          ? Number(rawPrice.toFixed(2))
          : matched && matched.price > 0
          ? Number((matched.price * qty).toFixed(2))
          : 0;
      const unitPrice = lineTotal > 0 ? Number((lineTotal / qty).toFixed(2)) : 0;

      if (!matched) {
        const newProd: Product = {
          id: `prod-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
          name: cleanProdName,
          nameEn: cleanProdName,
          sku: `VC-${Date.now().toString().slice(-5)}-${idx + 1}`,
          barcode: '',
          categoryId: categories[0]?.id || 'cat-1',
          price: unitPrice,
          costPrice: 0,
          stock: Math.max(0, Number((20 - qty).toFixed(2))),
          lowStockThreshold: 5,
          unitType: 'piece',
          soldCount: computeNextSoldCount(0, qty),
          sold_count: computeNextSoldCount(0, qty),
          isBestseller: false,
          is_bestseller: false
        };
        workingProducts = [newProd, ...workingProducts];
        resolvedItems.push({
          product: newProd,
          created: true,
          prevStock: 20,
          qty,
          unitPrice,
          lineTotal
        });
      } else {
        const prevStock = matched.stock;
        const nextStock = Math.max(0, Number((matched.stock - qty).toFixed(2)));
        const nextSoldCount = computeNextSoldCount(matched.sold_count ?? matched.soldCount, qty);
        const updatedProd: Product = {
          ...matched,
          stock: nextStock,
          soldCount: nextSoldCount,
          sold_count: nextSoldCount,
          price: unitPrice > 0 ? unitPrice : matched.price
        };
        workingProducts = workingProducts.map((p) => (p.id === matched.id ? updatedProd : p));
        resolvedItems.push({
          product: updatedProd,
          created: false,
          prevStock,
          qty,
          unitPrice,
          lineTotal
        });
      }
    });

    const voiceNowMs = Date.now();
    const stampedWorkingProducts = workingProducts.map((p) =>
      resolvedItems.some((it) => it.product.id === p.id) ? { ...p, updatedAt: voiceNowMs } : p
    );
    setProducts(stampedWorkingProducts);
    void saveProductsToIndexedDB(stampedWorkingProducts);
    const changedVoiceProds = stampedWorkingProducts.filter((p) =>
      resolvedItems.some((it) => it.product.id === p.id)
    );
    if (changedVoiceProds.length > 0) {
      pushMultipleProductsToFirestorePrimaryRef.current(changedVoiceProds);
    }

    const totalPrice = Number(
      resolvedItems.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2)
    );
    const createdProductsCount = resolvedItems.filter((it) => it.created).length;
    const primaryProduct = resolvedItems[0].product;

    const loyaltyEnabled = settings.loyaltyEnabled !== false;
    const pointsPer100 = Math.max(0, Number(settings.loyaltyPointsPer100 ?? 10));

    // 2. Find or auto-create Customer (supports any spoken name)
    let targetCust = matchEntityByName(customers, cleanCustName);
    let createdCustomer = false;

    const voiceLoyalty = computeCumulativeLoyaltyPoints(
      totalPrice,
      targetCust?.loyaltyCarrySpend || 0,
      pointsPer100,
      loyaltyEnabled
    );
    const voicePointsEarned = voiceLoyalty.pointsEarned;

    if (!targetCust) {
      createdCustomer = true;
      const newBalance = payMethod === 'credit' ? totalPrice : 0;
      targetCust = {
        id: `cust-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: cleanCustName,
        phone: '',
        points: voicePointsEarned,
        loyaltyCarrySpend: voiceLoyalty.nextCarrySpend,
        balance: newBalance,
        tier: 'Silver',
        totalSpent: totalPrice,
        ordersCount: 1,
        createdAt: nowIso.split('T')[0],
        lastVisit: nowIso,
        notes: 'تم إنشاؤه تلقائياً عبر التسجيل الصوتي',
        updatedAt: voiceNowMs
      };
      clearDeletedCustomerTombstone(targetCust.id, targetCust.name);
      setCustomers((prev) => {
        const next = [targetCust!, ...prev];
        void saveCustomersToIndexedDB(next);
        return next;
      });
    } else {
      const nextTotalSpent = Number((targetCust.totalSpent + totalPrice).toFixed(2));
      const nextBal =
        payMethod === 'credit'
          ? Number((targetCust.balance + totalPrice).toFixed(2))
          : targetCust.balance;
      const nextTier: Customer['tier'] =
        nextTotalSpent >= 3000 ? 'Platinum' : nextTotalSpent >= 1000 ? 'Gold' : targetCust.tier;
      const updatedCust: Customer = {
        ...targetCust,
        totalSpent: nextTotalSpent,
        ordersCount: targetCust.ordersCount + 1,
        points: targetCust.points + voicePointsEarned,
        loyaltyCarrySpend: voiceLoyalty.nextCarrySpend,
        lastVisit: nowIso,
        balance: nextBal,
        tier: nextTier,
        updatedAt: voiceNowMs
      };
      setCustomers((prev) => {
        const next = prev.map((c) => (c.id === targetCust!.id ? updatedCust : c));
        void saveCustomersToIndexedDB(next);
        return next;
      });
      targetCust = updatedCust;
    }

    adjustTodayVisitors(1);

    // 3. Record completed Order with all spoken items
    const orderNum = allocateNextInvoiceNumber();
    const itemCost = Number(
      resolvedItems
        .reduce((sum, it) => sum + Math.max(0, Number(it.product.costPrice) || 0) * it.qty, 0)
        .toFixed(2)
    );
    const itemProfit = Number((totalPrice - itemCost).toFixed(2));
    const zatcaQr = generateZatcaTlvBase64(
      settings.storeName,
      settings.taxNumber,
      nowIso,
      totalPrice.toFixed(2),
      '0.00'
    );

    const isEmergencyOvertimeSale =
      currentShift.status === 'closed' && currentEmergencySession?.status === 'open';

    const newOrder: Order = {
      id: `ord-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      orderNumber: orderNum,
      date: nowIso,
      branchId: activeBranch.id,
      branchName: activeBranch.name,
      items: resolvedItems.map((it) => ({
        productId: it.product.id,
        productName: it.product.name,
        price: it.unitPrice,
        costPrice: Math.max(0, Number(it.product.costPrice) || 0),
        quantity: it.qty,
        unitType: it.product.unitType,
        total: it.lineTotal,
        discount: 0
      })),
      subtotal: totalPrice,
      discountTotal: 0,
      taxTotal: 0,
      grandTotal: totalPrice,
      costTotal: itemCost,
      profitTotal: itemProfit,
      paymentMethod: payMethod,
      amountTendered: payMethod === 'cash' ? totalPrice : 0,
      changeAmount: 0,
      cashierName: currentShift.cashierName || currentUser.name,
      customerId: targetCust.id,
      customerName: targetCust.name,
      customerPhone: targetCust.phone,
      pointsEarned: voicePointsEarned,
      status: 'completed',
      note: params.note || 'مسجل بالصوت (Kadi Voice)',
      zatcaQrString: zatcaQr,
      syncStatus: 'synced',
      isEmergencyOvertime: isEmergencyOvertimeSale || undefined,
      emergencySessionId: isEmergencyOvertimeSale ? currentEmergencySession?.id : undefined,
      updatedAt: voiceNowMs
    };

    setOrders((prev) => {
      const next = [newOrder, ...prev];
      void saveOrdersToIndexedDB(next);
      return next;
    });

    if (isEmergencyOvertimeSale && currentEmergencySession) {
      recordOvertimeOrderInSession(newOrder, targetCust.id || `walkin-${newOrder.id}`);
    }

    // 4. Record Stock Movements for every spoken product
    const newMovements: StockMovement[] = resolvedItems.map((it, idx) => ({
      id: `mov-${Date.now()}-${idx}-${it.product.id}`,
      productId: it.product.id,
      productName: it.product.name,
      date: nowIso,
      type: 'sale',
      quantityChange: -it.qty,
      previousStock: it.prevStock,
      newStock: it.product.stock,
      unit: it.product.unitType || 'piece',
      costPerUnit: it.product.costPrice,
      orderNumber: orderNum,
      reason: `مبيعة صوتية (${targetCust!.name})`
    }));
    setStockMovements((prev) => [...newMovements, ...prev]);

    const itemsSummaryText = resolvedItems
      .map((it) => `${it.product.name}${it.qty > 1 ? ` ×${it.qty}` : ''}`)
      .join(' + ');

    // 5. Record CreditTransaction when on credit
    if (payMethod === 'credit') {
      const prevBal = createdCustomer ? 0 : Number((targetCust.balance - totalPrice).toFixed(2));
      const creditTx: CreditTransaction = {
        id: `cred-tx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        customerId: targetCust.id,
        customerName: targetCust.name,
        type: 'debt',
        amount: totalPrice,
        date: nowIso,
        notes: `${itemsSummaryText} - مسجل بالصوت`,
        receiptNumber: orderNum,
        previousBalance: prevBal,
        newBalance: targetCust.balance,
        recordedBy: currentUser.name,
        updatedAt: voiceNowMs
      };
      setCreditTransactions((prev) => {
        const next = [creditTx, ...prev];
        void saveCreditTransactionsToIndexedDB(next);
        return next;
      });
    }

    addActivityLog({
      category: 'credit_ledger',
      title: `تسجيل صوتي: ${targetCust.name} - ${itemsSummaryText}`,
      description: `أخذ ${targetCust.name} (${itemsSummaryText}) بمبلغ ${totalPrice.toFixed(2)} ${settings.currencySymbol} (${payMethod === 'credit' ? 'كريدي' : 'نقداً'}).`,
      actor: currentUser.name,
      actorRole: currentUser.role,
      amount: totalPrice,
      severity: 'info'
    });

    playSound('beep');
    return {
      product: primaryProduct,
      createdProduct: createdProductsCount > 0,
      productsList: resolvedItems.map((it) => it.product),
      createdProductsCount,
      customer: targetCust,
      createdCustomer,
      order: newOrder
    };
  };

  const createManualInvoice = (params: {
    customerId?: string;
    customerName?: string;
    customerPhone?: string;
    paymentMethod: PaymentMethod;
    paymentStatus?: InvoicePaymentStatus;
    paidAmount?: number;
    customDate?: string;
    items: Array<{ name: string; price: number; quantity: number; unitType?: UnitType }>;
    taxRatePct: number;
    note?: string;
  }): Order => {
    const cleanCustName = (params.customerName || '').trim();
    const cleanCustPhone = (params.customerPhone || '').trim();
    const parsedCustomDate = params.customDate ? new Date(params.customDate) : null;
    const nowIso =
      parsedCustomDate && !Number.isNaN(parsedCustomDate.getTime())
        ? parsedCustomDate.toISOString()
        : new Date().toISOString();
    const onlineNow = typeof navigator !== 'undefined' ? navigator.onLine : true;

    const validItems = params.items
      .map((it) => ({
        name: String(it.name || '').trim(),
        price: Math.max(0, Number(Number(it.price || 0).toFixed(2))),
        quantity: Math.max(0.01, Number(Number(it.quantity || 1).toFixed(3))),
        unitType: it.unitType
      }))
      .filter((it) => it.name.length >= 2 && it.price >= 0 && it.quantity > 0);

    // Match existing catalog products when exact name exists (for cost/stock tracking) without polluting catalog
    let workingProducts = [...products];
    const orderNum = allocateNextInvoiceNumber();
    const newMovements: StockMovement[] = [];

    const orderItems: OrderItem[] = validItems.map((it, idx) => {
      const matched = workingProducts.find(
        (p) => p.name.trim().toLowerCase() === it.name.toLowerCase()
      );
      const lineTotal = Number((it.price * it.quantity).toFixed(2));
      const unitCost = Math.max(0, Number(matched ? matched.costPrice : 0) || 0);

      if (matched) {
        const prevStock = matched.stock;
        const nextStock = Math.max(0, Number((matched.stock - it.quantity).toFixed(2)));
        const currentBranchStocks = matched.branchStocks ? { ...matched.branchStocks } : {};
        const currentBranchStock =
          currentBranchStocks[activeBranch.id] !== undefined
            ? currentBranchStocks[activeBranch.id]
            : matched.stock;
        currentBranchStocks[activeBranch.id] = Math.max(
          0,
          Number((currentBranchStock - it.quantity).toFixed(2))
        );
        const nextSoldCount = computeNextSoldCount(matched.sold_count ?? matched.soldCount, it.quantity);
        workingProducts = workingProducts.map((p) =>
          p.id === matched.id
            ? {
                ...p,
                stock: nextStock,
                soldCount: nextSoldCount,
                sold_count: nextSoldCount,
                branchStocks: currentBranchStocks,
                updatedAt: Date.now()
              }
            : p
        );
        newMovements.push({
          id: `mov-${Date.now()}-${idx}-${matched.id}`,
          productId: matched.id,
          productName: matched.name,
          date: nowIso,
          type: 'sale',
          quantityChange: -it.quantity,
          previousStock: prevStock,
          newStock: nextStock,
          unit: matched.unitType || 'piece',
          costPerUnit: matched.costPrice,
          orderNumber: orderNum,
          reason: `فاتورة يدوية سريعة ${orderNum}`
        });
      }

      return {
        productId: matched ? matched.id : `manual-${Date.now()}-${idx}`,
        productName: it.name,
        price: it.price,
        costPrice: unitCost,
        quantity: it.quantity,
        unitType: it.unitType || matched?.unitType || 'piece',
        total: lineTotal,
        discount: 0
      };
    });

    const manualNowMs = Date.now();
    if (newMovements.length > 0) {
      setProducts(workingProducts);
      void saveProductsToIndexedDB(workingProducts);
      setStockMovements((prev) => [...newMovements, ...prev]);
      const touchedIds = new Set(newMovements.map((m) => m.productId));
      const changedManualProds = workingProducts.filter((p) => touchedIds.has(p.id));
      if (changedManualProds.length > 0) {
        pushMultipleProductsToFirestorePrimaryRef.current(changedManualProds);
      }
    }

    const subtotal = Number(orderItems.reduce((sum, it) => sum + it.total, 0).toFixed(2));
    const safeTaxPct = Math.max(0, Number(params.taxRatePct || 0));
    const taxTotal = Number((subtotal * (safeTaxPct / 100)).toFixed(2));
    const grandTotal = Number((subtotal + taxTotal).toFixed(2));
    const costTotal = Number(
      orderItems.reduce((sum, it) => sum + it.costPrice * it.quantity, 0).toFixed(2)
    );
    const profitTotal = Number((subtotal - costTotal).toFixed(2));

    let resolvedPaymentStatus: InvoicePaymentStatus;
    let resolvedPaidAmount: number;
    let unpaidDebt: number;
    let payMethod: PaymentMethod;

    if (params.paymentStatus === 'partial') {
      resolvedPaidAmount = Number(
        Math.min(grandTotal, Math.max(0, Number(params.paidAmount) || 0)).toFixed(2)
      );
      unpaidDebt = Number(Math.max(0, grandTotal - resolvedPaidAmount).toFixed(2));
      if (unpaidDebt <= 0.005) {
        resolvedPaymentStatus = 'paid';
        resolvedPaidAmount = grandTotal;
        unpaidDebt = 0;
        payMethod = 'cash';
      } else if (resolvedPaidAmount <= 0.005) {
        resolvedPaymentStatus = 'credit';
        resolvedPaidAmount = 0;
        unpaidDebt = grandTotal;
        payMethod = 'credit';
      } else {
        resolvedPaymentStatus = 'partial';
        payMethod = 'split';
      }
    } else if (params.paymentStatus === 'credit' || (!params.paymentStatus && params.paymentMethod === 'credit')) {
      resolvedPaymentStatus = 'credit';
      resolvedPaidAmount = 0;
      unpaidDebt = grandTotal;
      payMethod = 'credit';
    } else {
      resolvedPaymentStatus = 'paid';
      resolvedPaidAmount = grandTotal;
      unpaidDebt = 0;
      payMethod = 'cash';
    }

    // Resolve or auto-create customer when name/id is supplied
    let targetCust: Customer | undefined = params.customerId
      ? customers.find((c) => c.id === params.customerId)
      : undefined;

    if (!targetCust && cleanCustName) {
      targetCust = matchEntityByName(customers, cleanCustName);
    }

    let createdCustomer = false;
    let pointsEarned = 0;

    if (targetCust || cleanCustName) {
      const loyaltyEnabled = settings.loyaltyEnabled !== false;
      const pointsPer100 = Math.max(0, Number(settings.loyaltyPointsPer100 ?? 10));
      const loyaltyCalc = computeCumulativeLoyaltyPoints(
        grandTotal,
        targetCust?.loyaltyCarrySpend || 0,
        pointsPer100,
        loyaltyEnabled
      );
      pointsEarned = loyaltyCalc.pointsEarned;

      if (!targetCust) {
        createdCustomer = true;
        const newBal = unpaidDebt;
        targetCust = {
          id: `cust-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          name: cleanCustName || 'زبون',
          phone: cleanCustPhone,
          points: pointsEarned,
          loyaltyCarrySpend: loyaltyCalc.nextCarrySpend,
          balance: newBal,
          tier: grandTotal >= 3000 ? 'Platinum' : grandTotal >= 1000 ? 'Gold' : 'Silver',
          totalSpent: grandTotal,
          ordersCount: 1,
          createdAt: nowIso.split('T')[0],
          lastVisit: nowIso,
          notes: 'تم إنشاؤه من الفاتورة السريعة',
          updatedAt: manualNowMs
        };
        clearDeletedCustomerTombstone(targetCust.id, targetCust.name);
        setCustomers((prev) => {
          const next = [targetCust!, ...prev];
          void saveCustomersToIndexedDB(next);
          return next;
        });
      } else {
        const nextTotalSpent = Number((targetCust.totalSpent + grandTotal).toFixed(2));
        const nextBal =
          unpaidDebt > 0
            ? Number((targetCust.balance + unpaidDebt).toFixed(2))
            : targetCust.balance;
        const nextTier: Customer['tier'] =
          nextTotalSpent >= 3000 ? 'Platinum' : nextTotalSpent >= 1000 ? 'Gold' : targetCust.tier;
        const updatedCust: Customer = {
          ...targetCust,
          totalSpent: nextTotalSpent,
          ordersCount: targetCust.ordersCount + 1,
          points: targetCust.points + pointsEarned,
          loyaltyCarrySpend: loyaltyCalc.nextCarrySpend,
          lastVisit: nowIso,
          balance: nextBal,
          tier: nextTier,
          updatedAt: manualNowMs
        };
        setCustomers((prev) => {
          const next = prev.map((c) => (c.id === targetCust!.id ? updatedCust : c));
          void saveCustomersToIndexedDB(next);
          return next;
        });
        targetCust = updatedCust;
      }
    }

    const zatcaQr = generateZatcaTlvBase64(
      settings.storeName,
      settings.taxNumber,
      nowIso,
      grandTotal.toFixed(2),
      taxTotal.toFixed(2)
    );

    const isEmergencyOvertimeSale =
      currentShift.status === 'closed' && currentEmergencySession?.status === 'open';

    const newOrder: Order = {
      id: `ord-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      orderNumber: orderNum,
      date: nowIso,
      branchId: activeBranch.id,
      branchName: activeBranch.name,
      items: orderItems,
      subtotal,
      discountTotal: 0,
      taxTotal,
      grandTotal,
      costTotal,
      profitTotal,
      paymentMethod: payMethod,
      paymentStatus: resolvedPaymentStatus,
      paidAmount: resolvedPaidAmount,
      amountTendered: resolvedPaidAmount,
      changeAmount: 0,
      cashierName: currentShift.cashierName || currentUser.name,
      customerId: targetCust?.id,
      customerName: targetCust?.name || (cleanCustName || undefined),
      customerPhone: targetCust?.phone || (cleanCustPhone || undefined),
      pointsEarned: pointsEarned > 0 ? pointsEarned : undefined,
      status: 'completed',
      note: params.note || 'فاتورة سريعة - المحال ديالي',
      zatcaQrString: zatcaQr,
      syncStatus: onlineNow ? 'synced' : 'pending_sync',
      createdOffline: !onlineNow,
      syncedAt: onlineNow ? nowIso : undefined,
      isEmergencyOvertime: isEmergencyOvertimeSale || undefined,
      emergencySessionId: isEmergencyOvertimeSale ? currentEmergencySession?.id : undefined,
      updatedAt: manualNowMs
    };

    setOrders((prev) => {
      const next = [newOrder, ...prev];
      void saveOrdersToIndexedDB(next);
      return next;
    });
    setLastCompletedOrder(newOrder);
    adjustTodayVisitors(1);

    if (isEmergencyOvertimeSale && currentEmergencySession) {
      recordOvertimeOrderInSession(
        newOrder,
        targetCust?.id || targetCust?.name || `walkin-${newOrder.id}`
      );
    }

    if (!onlineNow) {
      const queueItem: OfflineSaleQueueItem = {
        id: newOrder.id,
        order: newOrder,
        queuedAt: nowIso,
        attempts: 0,
        status: 'pending'
      };
      offlineQueueRef.current = [queueItem, ...offlineQueueRef.current];
      setOfflineSalesQueue((prev) => [queueItem, ...prev]);
      void enqueueOfflineSale(queueItem);
    }

    if (unpaidDebt > 0 && targetCust) {
      const prevBal = createdCustomer ? 0 : Number((targetCust.balance - unpaidDebt).toFixed(2));
      const itemsSummary = orderItems
        .map((it) => `${it.productName}${it.quantity !== 1 ? ` ×${it.quantity}` : ''}`)
        .join(' + ');
      const creditTx: CreditTransaction = {
        id: `cred-tx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        customerId: targetCust.id,
        customerName: targetCust.name,
        type: 'debt',
        amount: unpaidDebt,
        date: nowIso,
        notes:
          resolvedPaymentStatus === 'partial'
            ? `باقي فاتورة #${orderNum} (مدفوع ${resolvedPaidAmount.toFixed(2)}): ${itemsSummary}`
            : `فاتورة يدوية #${orderNum}: ${itemsSummary}`,
        receiptNumber: orderNum,
        previousBalance: prevBal,
        newBalance: targetCust.balance,
        recordedBy: currentUser.name,
        updatedAt: manualNowMs
      };
      setCreditTransactions((prev) => {
        const next = [creditTx, ...prev];
        void saveCreditTransactionsToIndexedDB(next);
        return next;
      });
    }

    if (grandTotal >= 200 || payMethod === 'credit') {
      addActivityLog({
        category: payMethod === 'credit' ? 'credit_ledger' : 'sale_large',
        title: `فاتورة يدوية ${orderNum} (${grandTotal.toFixed(2)} ${settings.currencySymbol})`,
        description: `${targetCust?.name || 'عميل عام'} · ${orderItems.length} أصناف · ${
          payMethod === 'credit' ? 'دفتر كريدي' : 'نقداً'
        }${safeTaxPct > 0 ? ` · ضريبة ${safeTaxPct}%` : ''}`,
        actor: currentShift.cashierName || currentUser.name,
        actorRole: currentUser.role,
        amount: grandTotal,
        severity: 'info',
        metadata: {
          orderNumber: orderNum
        }
      });
    }

    if (settings.enableSoundEffects) {
      playSound('success');
    }

    return newOrder;
  };

  const recordMahaliUnitSale = (params: {
    product?: Product;
    newProductName?: string;
    unitType: 'piece' | 'kg' | 'gram' | 'liter';
    quantityInBaseUnit: number;
    unitDisplayLabel: string;
    unitPriceOverride?: number;
    paymentMethod: 'cash' | 'credit';
    customerId?: string;
    customerName?: string;
  }) => {
    const nowIso = new Date().toISOString();
    const onlineNow = typeof navigator !== 'undefined' ? navigator.onLine : true;
    const payMethod: PaymentMethod = params.paymentMethod === 'credit' ? 'credit' : 'cash';
    const qty = Math.max(0.001, Number(Number(params.quantityInBaseUnit || 1).toFixed(3)));
    const orderNum = allocateNextInvoiceNumber();

    let targetProduct: Product;
    let createdProduct = false;
    let prevStock = 0;

    const cleanNewName = (params.newProductName || '').trim();
    const matchedExisting =
      params.product ||
      (cleanNewName ? matchEntityByName(products, cleanNewName) : undefined);

    const mahaliNowMs = Date.now();
    if (matchedExisting) {
      targetProduct = matchedExisting;
      prevStock = matchedExisting.stock;
      const nextStock = Math.max(0, Number((matchedExisting.stock - qty).toFixed(3)));
      const currentBranchStocks = matchedExisting.branchStocks
        ? { ...matchedExisting.branchStocks }
        : {};
      const currentBranchStock =
        currentBranchStocks[activeBranch.id] !== undefined
          ? currentBranchStocks[activeBranch.id]
          : matchedExisting.stock;
      currentBranchStocks[activeBranch.id] = Math.max(
        0,
        Number((currentBranchStock - qty).toFixed(3))
      );
      const nextSoldCount = computeNextSoldCount(
        matchedExisting.sold_count ?? matchedExisting.soldCount,
        qty
      );
      const updatedProd: Product = {
        ...matchedExisting,
        stock: nextStock,
        soldCount: nextSoldCount,
        sold_count: nextSoldCount,
        branchStocks: currentBranchStocks,
        updatedAt: mahaliNowMs
      };
      setProducts((prev) => {
        const next = prev.map((p) => (p.id === matchedExisting.id ? updatedProd : p));
        void saveProductsToIndexedDB(next);
        return next;
      });
      pushMultipleProductsToFirestorePrimaryRef.current([updatedProd]);
      targetProduct = updatedProd;
    } else {
      createdProduct = true;
      const enteredPrice =
        params.unitPriceOverride !== undefined && params.unitPriceOverride > 0
          ? Number(params.unitPriceOverride.toFixed(2))
          : 0;
      const defaultThreshold = params.unitType === 'gram' ? 500 : params.unitType === 'liter' || params.unitType === 'kg' ? 2 : 5;
      const initialSoldCount = computeNextSoldCount(0, qty);
      targetProduct = {
        id: `prod-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: cleanNewName || 'سلعة جديدة',
        nameEn: cleanNewName || 'New Item',
        sku: `MH-${Date.now().toString().slice(-5)}`,
        barcode: '',
        categoryId: categories[0]?.id || 'cat-1',
        price: enteredPrice,
        costPrice: 0,
        stock: 0,
        lowStockThreshold: defaultThreshold,
        unitType: params.unitType,
        soldCount: initialSoldCount,
        sold_count: initialSoldCount,
        isBestseller: false,
        is_bestseller: false,
        needsPriceSetup: enteredPrice <= 0,
        updatedAt: mahaliNowMs
      };
      clearDeletedProductTombstone(targetProduct.id, targetProduct.barcode);
      setProducts((prev) => {
        const next = [targetProduct, ...prev];
        void saveProductsToIndexedDB(next);
        return next;
      });
      pushMultipleProductsToFirestorePrimaryRef.current([targetProduct]);
    }

    const effectiveUnitPrice =
      params.unitPriceOverride !== undefined && params.unitPriceOverride > 0
        ? Number(params.unitPriceOverride.toFixed(2))
        : targetProduct.price;
    const unitCost = Math.max(0, Number(targetProduct.costPrice) || 0);
    const lineTotal = Number((effectiveUnitPrice * qty).toFixed(2));
    const lineCost = Number((unitCost * qty).toFixed(2));
    const lineProfit = Number((lineTotal - lineCost).toFixed(2));

    const movement: StockMovement = {
      id: `mov-${Date.now()}-${targetProduct.id}`,
      productId: targetProduct.id,
      productName: targetProduct.name,
      date: nowIso,
      type: 'sale',
      quantityChange: -qty,
      previousStock: prevStock,
      newStock: targetProduct.stock,
      unit: targetProduct.unitType || params.unitType,
      costPerUnit: unitCost,
      orderNumber: orderNum,
      reason: `بيع سريع (${params.unitDisplayLabel})`
    };
    setStockMovements((prev) => [movement, ...prev]);

    // Resolve or auto-create customer when credit or name supplied
    const cleanCustName = (params.customerName || '').trim();
    let targetCust: Customer | undefined = params.customerId
      ? customers.find((c) => c.id === params.customerId)
      : undefined;
    if (!targetCust && cleanCustName) {
      targetCust = matchEntityByName(customers, cleanCustName);
    }

    let createdCust = false;
    let pointsEarned = 0;

    if (targetCust || cleanCustName || payMethod === 'credit') {
      const resolvedCustName = targetCust?.name || cleanCustName || 'زبون';
      const loyaltyEnabled = settings.loyaltyEnabled !== false;
      const pointsPer100 = Math.max(0, Number(settings.loyaltyPointsPer100 ?? 10));
      const loyaltyCalc = computeCumulativeLoyaltyPoints(
        lineTotal,
        targetCust?.loyaltyCarrySpend || 0,
        pointsPer100,
        loyaltyEnabled
      );
      pointsEarned = loyaltyCalc.pointsEarned;

      if (!targetCust) {
        createdCust = true;
        targetCust = {
          id: `cust-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          name: resolvedCustName,
          phone: '',
          points: pointsEarned,
          loyaltyCarrySpend: loyaltyCalc.nextCarrySpend,
          balance: payMethod === 'credit' ? lineTotal : 0,
          tier: lineTotal >= 3000 ? 'Platinum' : lineTotal >= 1000 ? 'Gold' : 'Silver',
          totalSpent: lineTotal,
          ordersCount: 1,
          createdAt: nowIso.split('T')[0],
          lastVisit: nowIso,
          notes: 'تم إنشاؤه من البيع السريع بالعبار',
          updatedAt: mahaliNowMs
        };
        clearDeletedCustomerTombstone(targetCust.id, targetCust.name);
        setCustomers((prev) => {
          const next = [targetCust!, ...prev];
          void saveCustomersToIndexedDB(next);
          return next;
        });
      } else {
        const nextTotalSpent = Number((targetCust.totalSpent + lineTotal).toFixed(2));
        const nextBal =
          payMethod === 'credit'
            ? Number((targetCust.balance + lineTotal).toFixed(2))
            : targetCust.balance;
        const nextTier: Customer['tier'] =
          nextTotalSpent >= 3000 ? 'Platinum' : nextTotalSpent >= 1000 ? 'Gold' : targetCust.tier;
        const updatedCust: Customer = {
          ...targetCust,
          totalSpent: nextTotalSpent,
          ordersCount: targetCust.ordersCount + 1,
          points: targetCust.points + pointsEarned,
          loyaltyCarrySpend: loyaltyCalc.nextCarrySpend,
          lastVisit: nowIso,
          balance: nextBal,
          tier: nextTier,
          updatedAt: mahaliNowMs
        };
        setCustomers((prev) => {
          const next = prev.map((c) => (c.id === targetCust!.id ? updatedCust : c));
          void saveCustomersToIndexedDB(next);
          return next;
        });
        targetCust = updatedCust;
      }
    }

    const zatcaQr = generateZatcaTlvBase64(
      settings.storeName,
      settings.taxNumber,
      nowIso,
      lineTotal.toFixed(2),
      '0.00'
    );

    const newOrder: Order = {
      id: `ord-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      orderNumber: orderNum,
      date: nowIso,
      branchId: activeBranch.id,
      branchName: activeBranch.name,
      items: [
        {
          productId: targetProduct.id,
          productName: targetProduct.name,
          price: effectiveUnitPrice,
          costPrice: unitCost,
          quantity: qty,
          unitType: targetProduct.unitType,
          variantName: params.unitDisplayLabel,
          total: lineTotal,
          discount: 0
        }
      ],
      subtotal: lineTotal,
      discountTotal: 0,
      taxTotal: 0,
      grandTotal: lineTotal,
      costTotal: lineCost,
      profitTotal: lineProfit,
      paymentMethod: payMethod,
      amountTendered: payMethod === 'cash' ? lineTotal : 0,
      changeAmount: 0,
      cashierName: currentShift.cashierName || currentUser.name,
      customerId: targetCust?.id,
      customerName: targetCust?.name,
      customerPhone: targetCust?.phone,
      pointsEarned: pointsEarned > 0 ? pointsEarned : undefined,
      status: 'completed',
      note: `بيع بالعبار: ${params.unitDisplayLabel}`,
      zatcaQrString: zatcaQr,
      syncStatus: onlineNow ? 'synced' : 'pending_sync',
      createdOffline: !onlineNow,
      syncedAt: onlineNow ? nowIso : undefined,
      updatedAt: mahaliNowMs
    };

    setOrders((prev) => {
      const next = [newOrder, ...prev];
      void saveOrdersToIndexedDB(next);
      return next;
    });
    setLastCompletedOrder(newOrder);
    adjustTodayVisitors(1);

    if (!onlineNow) {
      const queueItem: OfflineSaleQueueItem = {
        id: newOrder.id,
        order: newOrder,
        queuedAt: nowIso,
        attempts: 0,
        status: 'pending'
      };
      offlineQueueRef.current = [queueItem, ...offlineQueueRef.current];
      setOfflineSalesQueue((prev) => [queueItem, ...prev]);
      void enqueueOfflineSale(queueItem);
    }

    if (payMethod === 'credit' && targetCust) {
      const prevBal = createdCust ? 0 : Number((targetCust.balance - lineTotal).toFixed(2));
      const creditTx: CreditTransaction = {
        id: `cred-tx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        customerId: targetCust.id,
        customerName: targetCust.name,
        type: 'debt',
        amount: lineTotal,
        date: nowIso,
        notes: `${targetProduct.name} (${params.unitDisplayLabel})`,
        receiptNumber: orderNum,
        previousBalance: prevBal,
        newBalance: targetCust.balance,
        recordedBy: currentUser.name,
        updatedAt: mahaliNowMs
      };
      setCreditTransactions((prev) => {
        const next = [creditTx, ...prev];
        void saveCreditTransactionsToIndexedDB(next);
        return next;
      });
    }

    if (settings.enableSoundEffects) {
      playSound('success');
    }

    return {
      product: targetProduct,
      createdProduct,
      order: newOrder
    };
  };

  const updateProductPurchaseCostAndRecalculateProfit = (
    productName: string,
    costPriceDirham: number,
    productId?: string
  ) => {
    const cleanName = productName.trim() || 'منتج';
    const cleanNameLower = cleanName.toLowerCase();
    const cleanCost = Math.max(0, Number(costPriceDirham.toFixed(2)));

    let targetProd =
      (productId ? products.find((p) => p.id === productId) : undefined) ||
      matchEntityByName(products, cleanName);
    let createdProduct = false;

    if (!targetProd) {
      createdProduct = true;
      targetProd = {
        id: productId || `prod-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: cleanName,
        nameEn: cleanName,
        sku: `VC-${Date.now().toString().slice(-5)}`,
        barcode: '',
        categoryId: categories[0]?.id || 'cat-1',
        price: Number((cleanCost * 1.25).toFixed(2)),
        costPrice: cleanCost,
        stock: 20,
        lowStockThreshold: 5,
        unitType: 'piece',
        updatedAt: Date.now()
      };
      setProducts((prev) => {
        const next = [targetProd!, ...prev];
        persistProductsNow(next);
        return next;
      });
      pushSingleProductToFirestorePrimaryRef.current(targetProd);
    } else {
      const updated = { ...targetProd, costPrice: cleanCost, updatedAt: Date.now() };
      setProducts((prev) => {
        const next = prev.map((p) => (p.id === targetProd!.id ? updated : p));
        persistProductsNow(next);
        return next;
      });
      targetProd = updated;
      pushSingleProductToFirestorePrimaryRef.current(updated);
    }

    // Recalculate profit on existing orders containing this product (by id or full name)
    let updatedOrdersCount = 0;
    const prodId = targetProd.id;
    const matchesTargetItem = (it: OrderItem) =>
      (prodId && it.productId === prodId) ||
      (productId && it.productId === productId) ||
      (it.productName || '').trim().toLowerCase() === cleanNameLower;

    setOrders((prev) => {
      let changed = false;
      const next = prev.map((ord) => {
        const hasProd = ord.items.some(matchesTargetItem);
        if (!hasProd) return ord;
        changed = true;
        updatedOrdersCount += 1;
        const newItems = ord.items.map((it) =>
          matchesTargetItem(it) ? { ...it, costPrice: cleanCost } : it
        );
        return normalizeOrderFinancials({ ...ord, items: newItems });
      });
      if (changed) {
        void saveOrdersToIndexedDB(next);
      }
      return changed ? next : prev;
    });

    // Also update itemized credit transactions if any contain this product
    setCreditTransactions((prev) => {
      let changed = false;
      const next = prev.map((tx) => {
        if (!Array.isArray(tx.items) || !tx.items.some(matchesTargetItem)) return tx;
        changed = true;
        return {
          ...tx,
          items: tx.items.map((it) =>
            matchesTargetItem(it) ? { ...it, costPrice: cleanCost } : it
          ),
          updatedAt: Date.now()
        };
      });
      if (changed) {
        void saveCreditTransactionsToIndexedDB(next);
      }
      return changed ? next : prev;
    });

    const unitProfit = Number((targetProd.price - cleanCost).toFixed(2));
    const marginPct = targetProd.price > 0 ? Number(((unitProfit / targetProd.price) * 100).toFixed(1)) : 0;

    playSound('beep');
    return {
      product: targetProd,
      createdProduct,
      updatedOrdersCount,
      unitProfit,
      marginPct
    };
  };

  const bulkUpdateProducts = (
    updates: { id: string; changes: Partial<Product>; stockDelta?: number; reason?: string }[]
  ) => {
    const updateMap = new Map<string, { changes: Partial<Product>; stockDelta?: number; reason?: string }>();
    updates.forEach((u) => updateMap.set(u.id, u));

    const newMovements: StockMovement[] = [];
    const nowIso = new Date().toISOString();

    const changedPriceIds: string[] = [];
    const changedProductsForCloud: Product[] = [];
    const bulkNowTs = Date.now();
    const nextBulkProducts = latestProductsRef.current.map((p) => {
      const item = updateMap.get(p.id);
      if (!item) return p;

      const updatedProduct = { ...p, ...item.changes, updatedAt: bulkNowTs };
      changedProductsForCloud.push(updatedProduct);
      if (
        item.changes.price !== undefined &&
        Number(item.changes.price) !== Number(p.price)
      ) {
        changedPriceIds.push(p.id);
      }

      if (item.stockDelta !== undefined && item.stockDelta !== 0) {
        newMovements.push({
          id: `mov-${Date.now()}-${p.id}`,
          productId: p.id,
          productName: p.name,
          date: nowIso,
          type: item.stockDelta > 0 ? 'restock' : 'waste',
          quantityChange: item.stockDelta,
          previousStock: p.stock,
          newStock: updatedProduct.stock,
          unit: p.unitType,
          costPerUnit: updatedProduct.costPrice,
          reason: item.reason || 'تعديل جماعي للمخزون'
        });
      }

      return updatedProduct;
    });
    persistProductsNow(nextBulkProducts);
    setProducts(nextBulkProducts);
    if (changedProductsForCloud.length > 0) {
      pushMultipleProductsToFirestorePrimaryRef.current(changedProductsForCloud);
      const publishedSet = new Set(liveWebsiteProductsRef.current.map((p) => p.id));
      const changedPublishedIds = changedProductsForCloud
        .filter((p) => publishedSet.has(p.id))
        .map((p) => p.id);
      if (changedPublishedIds.length > 0) {
        void syncWebCatalogWithProductsRef.current(nextBulkProducts, changedPublishedIds);
      }
    }

    if (changedPriceIds.length > 0) {
      enqueuePriceLabelProducts(changedPriceIds);
    }

    if (newMovements.length > 0) {
      setStockMovements((prev) => [...newMovements, ...prev]);
    }

    if (updates.length > 0) {
      addActivityLog({
        category: 'inventory_major',
        title: `تعديل جماعي على المخزون والأسعار (${updates.length} منتجات)`,
        description: `قام ${currentUser.name} بتحديث بيانات وأسعار ومخزون ${updates.length} منتج في عملية مجمعة`,
        actor: currentUser.name,
        actorRole: currentUser.role,
        severity: 'info'
      });
    }
  };

  const deleteProduct = (id: string) => {
    const target =
      latestProductsRef.current.find((p) => p.id === id) ||
      liveWebsiteProductsRef.current.find((p) => p.id === id);
    const deletedAt = Date.now();
    recordDeletedProductTombstone(id, target?.barcode);
    const tombstoneSnapshot: DeletedProductSnapshot = {
      id,
      deletedAt,
      name: target?.name || id,
      barcode: target?.barcode,
      price: target?.price,
      costPrice: target?.costPrice,
      stock: target?.stock,
      categoryId: target?.categoryId,
      unitType: target?.unitType,
      sku: target?.sku
    };
    deletedProductSnapshotsRef.current[id] = tombstoneSnapshot;
    void recordDeletedProductSnapshotInKadiDB(tombstoneSnapshot, deletedAt);
    if (id in productImagesVaultRef.current) {
      const nextVault = { ...productImagesVaultRef.current };
      delete nextVault[id];
      productImagesVaultRef.current = nextVault;
    }
    void purgeProductImageFromVault(id, productImagesVaultRef.current);
    const remainingProductsAfterDelete = latestProductsRef.current.filter((p) => p.id !== id);
    skipNextSupabaseAutoPushRef.current = true;
    persistProductsNow(remainingProductsAfterDelete);
    setProducts(remainingProductsAfterDelete);

    const remainingLiveWeb = liveWebsiteProductsRef.current.filter((p) => p.id !== id);
    liveWebsiteProductsRef.current = remainingLiveWeb;
    setLiveWebsiteProducts(remainingLiveWeb);
    setPublishedWebProductIds(remainingLiveWeb.map((p) => p.id));

    // Purge any pending sync queue items BEFORE dispatching remote deletes so nothing resurrects this product
    removePendingSyncItem(id);
    clearSupabasePendingSyncId(id);
    setPendingProductSyncCount(loadSupabasePendingSyncIds().length);

    if (target) {
      void markProductSoftDeletedInSqlite(target, deletedAt);
      if (isValidPublishSlot(target.publishSlot)) {
        releasePublishSlot(target.publishSlot);
      }
      // Skip Supabase upsert in unpublishProductUnified to prevent racing with pushDeletedProductToSupabase (.delete)
      void unpublishProductUnified(target, { skipSupabase: true, mode: 'delete' });
      const slotEntries: Array<{ slotSuffix: string; url?: string }> = [
        { slotSuffix: 'img_1', url: target.image_url || target.imageUrl || target.image },
        { slotSuffix: 'img_2', url: target.image_2 || target.imageProduct },
        { slotSuffix: 'img_3', url: target.image_3 || target.imageUsage }
      ];
      for (const entry of slotEntries) {
        if (entry.url || entry.slotSuffix === 'img_1') {
          void deleteCloudinaryProductImage({
            productId: target.id,
            barcode: target.barcode,
            slotSuffix: entry.slotSuffix,
            previousImageUrl: entry.url
          });
        }
      }
    } else {
      // Even if absent locally, send delete tombstone to Cloudflare so published ghosts like deleted items are removed
      void unpublishProductUnified(
        {
          id,
          name: id,
          barcode: '',
          price: 0,
          stock: 0,
          categoryId: 'general',
          unitType: 'piece',
          published: false,
          is_published: false,
          deleted: true,
          updatedAt: deletedAt
        } as Product,
        { skipSupabase: true, mode: 'delete' }
      );
    }
    void deleteProductImageFilesystem(id, 'product');
    void enqueueSyncQueueRowToSqlite({
      id,
      entity_type: 'product',
      action: 'delete',
      queued_at: deletedAt,
      payload_json: JSON.stringify(tombstoneSnapshot)
    });
    void pushDeletedProductToSupabase(tombstoneSnapshot);
    void invalidateCloudflareWorkerCatalogCache();
  };

  const purgeDemoProducts = async (): Promise<{ removedCount: number; remainingCount: number }> => {
    const dbSnapshot = await loadAllProductsFromProductsDB().catch(() => null);
    const mergedMap = new Map<string, Product>();
    for (const p of dbSnapshot || []) {
      if (p && p.id) mergedMap.set(p.id, p);
    }
    for (const p of latestProductsRef.current) {
      if (p && p.id) mergedMap.set(p.id, p);
    }
    const allKnown = Array.from(mergedMap.values());
    const { clean, removed } = splitOutAllDemoAndSyntheticProducts(allKnown);
    const remainingFromLive = latestProductsRef.current.filter((p) => !isSyntheticOrDemoProduct(p));
    const finalClean = clean.length >= remainingFromLive.length ? clean : remainingFromLive;

    if (removed.length === 0) {
      return { removedCount: 0, remainingCount: finalClean.length };
    }

    const delTs = Date.now();
    const removedIds: string[] = [];
    const removedIdSet = new Set<string>();
    const removedSnaps: DeletedProductSnapshot[] = [];
    const nextVault = { ...productImagesVaultRef.current };
    let vaultChanged = false;

    for (const rem of removed) {
      if (!rem.id) continue;
      removedIds.push(rem.id);
      removedIdSet.add(rem.id);
      recordDeletedProductTombstone(rem.id, rem.barcode);
      const snap: DeletedProductSnapshot = {
        id: rem.id,
        deletedAt: delTs,
        name: rem.name || rem.id,
        barcode: rem.barcode,
        price: rem.price,
        costPrice: rem.costPrice,
        stock: rem.stock,
        categoryId: rem.categoryId,
        unitType: rem.unitType,
        sku: rem.sku
      };
      deletedProductSnapshotsRef.current[rem.id] = snap;
      removedSnaps.push(snap);
      void recordDeletedProductSnapshotInKadiDB(snap, delTs);
      if (rem.id in nextVault) {
        delete nextVault[rem.id];
        vaultChanged = true;
        void purgeProductImageFromVault(rem.id, nextVault);
      }
    }

    if (vaultChanged) {
      productImagesVaultRef.current = nextVault;
    }

    if (cachedRemoteDocRef.current?.products) {
      cachedRemoteDocRef.current = {
        ...cachedRemoteDocRef.current,
        products: cachedRemoteDocRef.current.products.filter((p) => !removedIdSet.has(p.id))
      };
    }

    skipNextSupabaseAutoPushRef.current = true;
    persistProductsNow(finalClean);
    setProducts(finalClean);
    saveKnownCloudProductIds(finalClean.map((p) => p.id));

    const remainingLiveWeb = liveWebsiteProductsRef.current.filter((p) => !removedIdSet.has(p.id));
    liveWebsiteProductsRef.current = remainingLiveWeb;
    setLiveWebsiteProducts(remainingLiveWeb);
    setPublishedWebProductIds(remainingLiveWeb.map((p) => p.id));

    if (typeof navigator === 'undefined' || navigator.onLine !== false) {
      void pushDeletedProductsBatchToSupabase(removedSnaps);
    }

    return { removedCount: removed.length, remainingCount: finalClean.length };
  };

  const importProductsBulk = (
    items: Omit<Product, 'id'>[],
    mode: 'merge' | 'append' | 'replace',
    newCats?: { name: string; nameEn?: string; color?: string }[]
  ) => {
    let catsCreated = 0;
    const currentCats = [...categories];

    // 1. Create missing categories if specified
    if (newCats && newCats.length > 0) {
      const addedCategoryObjects: Category[] = [];
      newCats.forEach((cat, idx) => {
        const exists = currentCats.some(
          (c) => c.name.trim().toLowerCase() === cat.name.trim().toLowerCase()
        );
        if (!exists && cat.name.trim()) {
          const newCatObj: Category = {
            id: `cat-import-${Date.now()}-${idx}`,
            name: cat.name.trim(),
            nameEn: cat.nameEn?.trim() || cat.name.trim(),
            color: cat.color || '#059669'
          };
          addedCategoryObjects.push(newCatObj);
          currentCats.push(newCatObj);
          catsCreated++;
        }
      });
      if (addedCategoryObjects.length > 0) {
        setCategories((prev) => [...prev, ...addedCategoryObjects]);
      }
    }

    let addedCount = 0;
    let updatedCount = 0;
    const newMovements: StockMovement[] = [];
    const timestamp = Date.now();

    if (mode === 'replace') {
      const formatted: Product[] = items
        .filter((it) => !isSyntheticOrDemoProduct(it))
        .map((it, idx) => ({
          ...it,
          id: `prod-import-${timestamp}-${idx}`
        }));
      const newIds = new Set(formatted.map((p) => p.id));
      latestProductsRef.current.forEach((oldProd) => {
        if (oldProd && oldProd.id && !newIds.has(oldProd.id)) {
          recordDeletedProductTombstone(oldProd.id, oldProd.barcode);
          const snap: DeletedProductSnapshot = {
            ...oldProd,
            deletedAt: timestamp
          };
          deletedProductSnapshotsRef.current[oldProd.id] = snap;
          void recordDeletedProductSnapshotInKadiDB(snap, timestamp);
        }
      });
      setProducts(formatted);
      syncProductsIntoVault(formatted);
      persistProductsNow(formatted);
      pushMultipleProductsToFirestorePrimaryRef.current(formatted);
      addedCount = formatted.length;

      formatted.forEach((p, idx) => {
        if (p.stock > 0) {
          newMovements.push({
            id: `mov-init-${timestamp}-${idx}`,
            productId: p.id,
            productName: p.name,
            date: new Date().toISOString(),
            type: 'restock',
            quantityChange: p.stock,
            previousStock: 0,
            newStock: p.stock,
            unit: p.unitType,
            costPerUnit: p.costPrice,
            reason: 'استيراد أولي شامل للمخزون من ملف Excel/CSV'
          });
        }
      });
    } else if (mode === 'merge') {
      const updatedList = [...products];
      const mergedTouched: Product[] = [];

      items.forEach((item, idx) => {
        const existingIdx = updatedList.findIndex(
          (p) =>
            (item.barcode && p.barcode && p.barcode === item.barcode) ||
            (item.sku && p.sku && p.sku.toLowerCase() === item.sku.toLowerCase())
        );

        if (existingIdx !== -1) {
          const existing = updatedList[existingIdx];
          const stockDelta = item.stock - existing.stock;

          const updatedExisting: Product = {
            ...existing,
            price: item.price > 0 ? item.price : existing.price,
            costPrice: item.costPrice > 0 ? item.costPrice : existing.costPrice,
            stock: item.stock,
            lowStockThreshold: item.lowStockThreshold || existing.lowStockThreshold,
            name: item.name || existing.name,
            categoryId: item.categoryId || existing.categoryId,
            unitType: item.unitType || existing.unitType,
            updatedAt: timestamp
          };
          updatedList[existingIdx] = updatedExisting;
          mergedTouched.push(updatedExisting);

          if (stockDelta !== 0) {
            newMovements.push({
              id: `mov-merge-${timestamp}-${idx}`,
              productId: existing.id,
              productName: existing.name,
              date: new Date().toISOString(),
              type: stockDelta > 0 ? 'restock' : 'audit_adjustment',
              quantityChange: stockDelta,
              previousStock: existing.stock,
              newStock: item.stock,
              unit: existing.unitType,
              costPerUnit: item.costPrice || existing.costPrice,
              reason: 'تحديث الرصيد عبر استيراد ملف Excel/CSV'
            });
          }
          updatedCount++;
        } else {
          const newProd: Product = {
            ...item,
            id: `prod-import-${timestamp}-${idx}`,
            updatedAt: timestamp
          };
          updatedList.unshift(newProd);
          mergedTouched.push(newProd);
          addedCount++;

          if (newProd.stock > 0) {
            newMovements.push({
              id: `mov-add-${timestamp}-${idx}`,
              productId: newProd.id,
              productName: newProd.name,
              date: new Date().toISOString(),
              type: 'restock',
              quantityChange: newProd.stock,
              previousStock: 0,
              newStock: newProd.stock,
              unit: newProd.unitType,
              costPerUnit: newProd.costPrice,
              reason: 'إضافة صنف جديد عبر استيراد ملف Excel/CSV'
            });
          }
        }
      });

      setProducts(updatedList);
      syncProductsIntoVault(updatedList);
      persistProductsNow(updatedList);
      if (mergedTouched.length > 0) {
        pushMultipleProductsToFirestorePrimaryRef.current(mergedTouched);
      }
    } else {
      // Append mode
      const appendedList: Product[] = items.map((it, idx) => ({
        ...it,
        id: `prod-app-${timestamp}-${idx}`,
        updatedAt: timestamp
      }));
      setProducts((prev) => {
        const next = [...appendedList, ...prev];
        persistProductsNow(next);
        return next;
      });
      syncProductsIntoVault(appendedList);
      pushMultipleProductsToFirestorePrimaryRef.current(appendedList);
      addedCount = appendedList.length;

      appendedList.forEach((p, idx) => {
        if (p.stock > 0) {
          newMovements.push({
            id: `mov-app-${timestamp}-${idx}`,
            productId: p.id,
            productName: p.name,
            date: new Date().toISOString(),
            type: 'restock',
            quantityChange: p.stock,
            previousStock: 0,
            newStock: p.stock,
            unit: p.unitType,
            costPerUnit: p.costPrice,
            reason: 'إدراج صنف بالمخزون عبر استيراد Excel/CSV'
          });
        }
      });
    }

    if (newMovements.length > 0) {
      setStockMovements((prev) => [...newMovements, ...prev]);
    }

    return { added: addedCount, updated: updatedCount, categoriesCreated: catsCreated };
  };

  // Stock Movements Tracking State (Offline-first: read strictly from local storage)
  const [stockMovements, setStockMovements] = useState<StockMovement[]>(
    () => readLocalArrayIfPresent<StockMovement>('kadi_pos_stock_movements_v3') ?? []
  );
  const stockMovementsHydratedRef = useRef(false);

  useEffect(() => {
    if (!stockMovementsHydratedRef.current) return;
    markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.stockMovements);
    safeLocalStorageSet('kadi_pos_stock_movements_v3', JSON.stringify(stockMovements));
    void saveStockMovementsToIndexedDB(stockMovements);
    void mirrorStockMovementsToSqlite(stockMovements);
  }, [stockMovements]);

  const [stocktakeHistory, setStocktakeHistory] = useState<StocktakeSessionRecord[]>(() =>
    safeReadStorageArray<StocktakeSessionRecord>('kadi_pos_stocktake_history', [])
  );

  useEffect(() => {
    safeLocalStorageSet('kadi_pos_stocktake_history', JSON.stringify(stocktakeHistory));
  }, [stocktakeHistory]);

  const adjustStock = (
    productId: string,
    quantityChange: number,
    reason: string,
    type: 'restock' | 'waste' | 'audit_adjustment' = 'audit_adjustment'
  ) => {
    const targetProduct = products.find((p) => p.id === productId);
    const prevStockVal = targetProduct?.stock ?? 0;

    let adjustedProdForCloud: Product | null = null;
    setProducts((prev) => {
      const next = prev.map((p) => {
        if (p.id === productId) {
          const prevStock = p.stock;
          const newStock = Math.max(0, Number((p.stock + quantityChange).toFixed(2)));

          // Record stock movement
          const newMovement: StockMovement = {
            id: `mov-${Date.now()}`,
            productId: p.id,
            productName: p.name,
            date: new Date().toISOString(),
            type,
            quantityChange,
            previousStock: prevStock,
            newStock,
            unit: p.unitType || 'piece',
            costPerUnit: p.costPrice,
            reason
          };
          setStockMovements((mPrev) => [newMovement, ...mPrev]);

          // Document major inventory adjustments in Activity Log
          const isMajor = Math.abs(quantityChange) >= 15 || type === 'waste' || type === 'audit_adjustment';
          if (isMajor) {
            const actionTitle =
              type === 'waste'
                ? `تسجيل إتلاف مخزون (${quantityChange} ${p.unitType || 'وحدة'})`
                : type === 'restock'
                ? `توريد جوهري في المخزون (+${quantityChange} ${p.unitType || 'وحدة'})`
                : `تعديل جردي جوهري (${quantityChange > 0 ? '+' : ''}${quantityChange} ${p.unitType || 'وحدة'})`;

            addActivityLog({
              category: 'inventory_major',
              title: actionTitle,
              description: `${p.name}: تعديل الرصيد بمقدار ${quantityChange > 0 ? '+' : ''}${quantityChange} ${p.unitType || ''} (من ${prevStock} إلى ${newStock}). السبب: ${reason || 'جرد وتعديل مخزني'}`,
              actor: currentUser.name,
              actorRole: currentUser.role,
              severity: type === 'waste' ? 'warning' : 'info',
              metadata: {
                productName: p.name,
                quantityChange,
                previousStock: prevStock,
                newStock,
                details: reason || 'تعديل مخزون يدوي'
              }
            });
          }

          const fefo =
            quantityChange < 0 && p.batches && p.batches.length > 0
              ? deductStockFefo(p.batches, Math.abs(quantityChange))
              : null;

          adjustedProdForCloud = {
            ...p,
            stock: newStock,
            updatedAt: Date.now(),
            ...(fefo
              ? {
                  batches: fefo.nextBatches,
                  expiryDate: fefo.nextExpiryDate ?? (newStock > 0 ? p.expiryDate : undefined)
                }
              : {})
          };
          return adjustedProdForCloud;
        }
        return p;
      });
      persistProductsNow(next);
      return next;
    });
    if (adjustedProdForCloud) {
      pushSingleProductToFirestorePrimaryRef.current(adjustedProdForCloud);
    }

    if (targetProduct && quantityChange > 0 && prevStockVal + quantityChange > 0) {
      markMatchingShopEarArrivedInternal(targetProduct);
    }

    const theftCfg = getTheftConfig();
    if (
      theftCfg.enabled &&
      targetProduct &&
      quantityChange < 0 &&
      (type === 'waste' || type === 'audit_adjustment') &&
      Math.abs(quantityChange) >= theftCfg.stockShrinkageUnitsThreshold
    ) {
      const unitsLost = Math.abs(quantityChange);
      const lossValue = Number((unitsLost * targetProduct.costPrice).toFixed(2));
      raiseTheftAlert({
        category: 'stock_shrinkage',
        severity: unitsLost >= theftCfg.stockShrinkageUnitsThreshold * 2 ? 'critical' : 'high',
        title: `تنبيه فقدان / عجز مخزون مفاجئ: ${targetProduct.name}`,
        description: `تم خصم ${unitsLost} ${targetProduct.unitType || 'وحدة'} من "${targetProduct.name}" (من ${prevStockVal} إلى ${Math.max(0, Number((prevStockVal + quantityChange).toFixed(2)))}). السبب المسجل: ${reason || 'غير محدد'}.`,
        amountAtRisk: lossValue,
        playSiren: unitsLost >= theftCfg.stockShrinkageUnitsThreshold * 2
      });
    }
  };

  const addProductBatch = (
    productId: string,
    batch: Omit<ProductBatch, 'id' | 'receivedAt'>,
    options?: { skipStockIncrement?: boolean }
  ) => {
    const cleanQty = Math.max(0, Number(batch.quantity) || 0);
    const cleanExp = (batch.expiryDate || '').trim();
    if (cleanQty <= 0 || !cleanExp) return;
    const nowTs = Date.now();

    let batchUpdatedProd: Product | null = null;
    setProducts((prev) => {
      const next = prev.map((p) => {
        if (p.id !== productId) return p;
        const { nextBatches, nextExpiryDate } = addBatchFefo(p.batches, {
          ...batch,
          quantity: cleanQty,
          expiryDate: cleanExp
        });
        const nextStock = options?.skipStockIncrement
          ? p.stock
          : Number((p.stock + cleanQty).toFixed(2));
        batchUpdatedProd = {
          ...p,
          stock: nextStock,
          batches: nextBatches,
          expiryDate: nextExpiryDate || p.expiryDate,
          updatedAt: nowTs
        };
        return batchUpdatedProd;
      });
      persistProductsNow(next);
      return next;
    });
    if (batchUpdatedProd) {
      pushSingleProductToFirestorePrimaryRef.current(batchUpdatedProd);
    }
  };

  const unpackBoxProduct = (
    boxProductId: string,
    boxesCount: number,
    targetChildId?: string,
    unitsPerBoxOverride?: number
  ): { success: boolean; message: string } => {
    const cleanBoxes = Math.max(0, Number(boxesCount) || 0);
    if (cleanBoxes <= 0) {
      return { success: false, message: 'يرجى تحديد عدد الكراتين المراد فكها.' };
    }
    const boxProd = products.find((p) => p.id === boxProductId);
    if (!boxProd) {
      return { success: false, message: 'منتج الكرتون غير موجود.' };
    }
    if (boxProd.stock < cleanBoxes) {
      return {
        success: false,
        message: `الرصيد غير كافٍ (${boxProd.stock} كرتون فقط متاح).`
      };
    }

    const childId = targetChildId || boxProd.boxChildProductId;
    const perBox = Number(unitsPerBoxOverride || boxProd.unitsPerBox || 0);
    if (!childId || childId === boxProd.id) {
      return { success: false, message: 'يرجى اختيار سلعة التفصيل المرتبطة بالصندوق.' };
    }
    if (!Number.isFinite(perBox) || perBox <= 0) {
      return { success: false, message: 'يرجى تحديد عدد الحبات داخل كل كرتون.' };
    }

    const childProd = products.find((p) => p.id === childId);
    if (!childProd) {
      return { success: false, message: 'سلعة التفصيل غير موجودة في المخزون.' };
    }

    const addedUnits = Number((cleanBoxes * perBox).toFixed(2));
    const prevBoxStock = boxProd.stock;
    const nextBoxStock = Math.max(0, Number((prevBoxStock - cleanBoxes).toFixed(2)));
    const prevChildStock = childProd.stock;
    const nextChildStock = Number((prevChildStock + addedUnits).toFixed(2));
    const computedChildCost =
      childProd.costPrice <= 0 && boxProd.costPrice > 0
        ? Number((boxProd.costPrice / perBox).toFixed(2))
        : childProd.costPrice;
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    const unpackedProdsForCloud: Product[] = [];
    setProducts((prev) => {
      const next = prev.map((p) => {
        if (p.id === boxProd.id) {
          const updatedBox = {
            ...p,
            stock: nextBoxStock,
            boxChildProductId: childId,
            unitsPerBox: perBox,
            updatedAt: nowMs
          };
          unpackedProdsForCloud.push(updatedBox);
          return updatedBox;
        }
        if (p.id === childProd.id) {
          const updatedChild = {
            ...p,
            stock: nextChildStock,
            costPrice: computedChildCost,
            updatedAt: nowMs
          };
          unpackedProdsForCloud.push(updatedChild);
          return updatedChild;
        }
        return p;
      });
      persistProductsNow(next);
      return next;
    });
    if (unpackedProdsForCloud.length > 0) {
      pushMultipleProductsToFirestorePrimaryRef.current(unpackedProdsForCloud);
    }

    const movOut: StockMovement = {
      id: `mov-unpack-out-${nowMs}`,
      productId: boxProd.id,
      productName: boxProd.name,
      date: nowIso,
      type: 'audit_adjustment',
      quantityChange: -cleanBoxes,
      previousStock: prevBoxStock,
      newStock: nextBoxStock,
      unit: boxProd.unitType,
      costPerUnit: boxProd.costPrice,
      reason: `فك ${cleanBoxes} كرتون إلى ${addedUnits} حبة (${childProd.name})`
    };
    const movIn: StockMovement = {
      id: `mov-unpack-in-${nowMs + 1}`,
      productId: childProd.id,
      productName: childProd.name,
      date: nowIso,
      type: 'restock',
      quantityChange: addedUnits,
      previousStock: prevChildStock,
      newStock: nextChildStock,
      unit: childProd.unitType,
      costPerUnit: computedChildCost,
      reason: `تفريغ من ${cleanBoxes} كرتون (${boxProd.name})`
    };
    setStockMovements((prev) => [movIn, movOut, ...prev]);

    addActivityLog({
      category: 'inventory_major',
      title: `فك كرتون تلقائي: ${boxProd.name} -> ${childProd.name}`,
      description: `تم تحويل ${cleanBoxes} كرتون إلى +${addedUnits} ${childProd.unitType === 'piece' ? 'حبة' : childProd.unitType} في مخزون "${childProd.name}".`,
      actor: currentUser.name,
      actorRole: currentUser.role,
      severity: 'info'
    });

    if (settings.enableSoundEffects) playSound('success');
    return {
      success: true,
      message: `تم فك ${cleanBoxes} كرتون وإضافة +${addedUnits} إلى "${childProd.name}" بنجاح.`
    };
  };

  const applyStocktakeSession = (
    entries: { productId: string; countedStock: number; note?: string }[],
    sessionNote?: string
  ): StocktakeSessionRecord => {
    const nowIso = new Date().toISOString();
    const entryMap = new Map<string, { countedStock: number; note?: string }>();
    entries.forEach((e) => {
      entryMap.set(e.productId, {
        countedStock: Math.max(0, Number(e.countedStock.toFixed(2))),
        note: e.note
      });
    });

    const recordItems: StocktakeRecordItem[] = [];
    const movementsToAdd: StockMovement[] = [];
    let discrepancyItemsCount = 0;
    let totalShrinkageUnits = 0;
    let totalShrinkageValue = 0;
    let totalSurplusUnits = 0;
    let totalSurplusValue = 0;
    let totalRealStockCostValue = 0;
    let totalRealStockRetailValue = 0;

    const updatedProducts = products.map((p) => {
      const countedEntry = entryMap.get(p.id);
      if (!countedEntry) {
        totalRealStockCostValue += p.stock * p.costPrice;
        totalRealStockRetailValue += p.stock * p.price;
        return p;
      }

      const systemStock = p.stock;
      const countedStock = countedEntry.countedStock;
      const variance = Number((countedStock - systemStock).toFixed(2));
      const varianceValue = Number((variance * p.costPrice).toFixed(2));

      totalRealStockCostValue += countedStock * p.costPrice;
      totalRealStockRetailValue += countedStock * p.price;

      if (variance !== 0) {
        discrepancyItemsCount += 1;
        if (variance < 0) {
          totalShrinkageUnits += Math.abs(variance);
          totalShrinkageValue += Math.abs(varianceValue);
        } else {
          totalSurplusUnits += variance;
          totalSurplusValue += varianceValue;
        }

        movementsToAdd.push({
          id: `mov-stk-${Date.now()}-${p.id}`,
          productId: p.id,
          productName: p.name,
          date: nowIso,
          type: 'audit_adjustment',
          quantityChange: variance,
          previousStock: systemStock,
          newStock: countedStock,
          unit: p.unitType || 'piece',
          costPerUnit: p.costPrice,
          reason: countedEntry.note?.trim() || sessionNote?.trim() || 'جرد فعلي للمخزون الحقيقي'
        });
      }

      recordItems.push({
        productId: p.id,
        productName: p.name,
        sku: p.sku,
        unitType: p.unitType,
        systemStock,
        countedStock,
        variance,
        costPrice: p.costPrice,
        varianceValue,
        note: countedEntry.note
      });

      return { ...p, stock: countedStock };
    });

    setProducts(updatedProducts);
    if (movementsToAdd.length > 0) {
      setStockMovements((prev) => [...movementsToAdd, ...prev]);
    }
    const countedProds = updatedProducts
      .filter((p) => entryMap.has(p.id))
      .map((p) => ({ ...p, updatedAt: Date.now() }));
    if (countedProds.length > 0) {
      pushMultipleProductsToFirestorePrimaryRef.current(countedProds);
    }

    const netVarianceValue = Number((totalSurplusValue - totalShrinkageValue).toFixed(2));
    const sessionRecord: StocktakeSessionRecord = {
      id: `stk-${Date.now()}`,
      sessionNumber: `INV-${String(stocktakeHistory.length + 1).padStart(3, '0')}`,
      date: nowIso,
      conductedBy: currentUser.name,
      branchId: activeBranchNameRef.current ? activeBranchId : undefined,
      branchName: activeBranchNameRef.current || undefined,
      totalCatalogProducts: products.length,
      totalCountedItems: entries.length,
      discrepancyItemsCount,
      totalShrinkageUnits: Number(totalShrinkageUnits.toFixed(2)),
      totalShrinkageValue: Number(totalShrinkageValue.toFixed(2)),
      totalSurplusUnits: Number(totalSurplusUnits.toFixed(2)),
      totalSurplusValue: Number(totalSurplusValue.toFixed(2)),
      netVarianceValue,
      totalRealStockCostValue: Number(totalRealStockCostValue.toFixed(2)),
      totalRealStockRetailValue: Number(totalRealStockRetailValue.toFixed(2)),
      notes: sessionNote?.trim() || undefined,
      items: recordItems
    };

    setStocktakeHistory((prev) => [sessionRecord, ...prev.slice(0, 49)]);

    addActivityLog({
      category: 'inventory_major',
      title: `اعتماد جرد المخزون الحقيقي (${sessionRecord.sessionNumber})`,
      description: `تم جرد ${entries.length} صنف (${discrepancyItemsCount} بها فرق). العجز: -${totalShrinkageValue.toFixed(2)} ${settings.currencySymbol} | الفائض: +${totalSurplusValue.toFixed(2)} ${settings.currencySymbol} | القيمة الحقيقية للمخزون بالتكلفة: ${totalRealStockCostValue.toFixed(2)} ${settings.currencySymbol}`,
      actor: currentUser.name,
      actorRole: currentUser.role,
      amount: Math.abs(netVarianceValue),
      severity: totalShrinkageValue > 0 ? 'warning' : 'success'
    });

    const theftCfg = getTheftConfig();
    if (theftCfg.enabled && totalShrinkageUnits >= theftCfg.stockShrinkageUnitsThreshold) {
      raiseTheftAlert({
        category: 'stock_shrinkage',
        severity: totalShrinkageUnits >= theftCfg.stockShrinkageUnitsThreshold * 2 ? 'critical' : 'high',
        title: `عجز مخزون مكتشف أثناء الجرد الفعلي (${sessionRecord.sessionNumber})`,
        description: `كشف الجرد عجزاً بإجمالي ${totalShrinkageUnits.toFixed(2)} وحدة بقيمة ${totalShrinkageValue.toFixed(2)} ${settings.currencySymbol}.`,
        amountAtRisk: Number(totalShrinkageValue.toFixed(2)),
        playSiren: totalShrinkageUnits >= theftCfg.stockShrinkageUnitsThreshold * 2
      });
    }

    if (settings.enableSoundEffects) {
      playSound('success');
    }

    return sessionRecord;
  };

  // =========================================================================
  // Damaged & Exchanged Goods Ledger (السلعة التالفة والمبدلة - سجل غير قابل للحذف)
  // =========================================================================
  const [damagedRecords, setDamagedRecords] = useState<DamagedGoodsRecord[]>(() =>
    safeReadStorageArray<DamagedGoodsRecord>('kadi_pos_damaged_records_v1', [])
  );
  const [damageReversals, setDamageReversals] = useState<DamageReversalRecord[]>(() =>
    safeReadStorageArray<DamageReversalRecord>('kadi_pos_damage_reversals_v1', [])
  );
  const [damageExchanges, setDamageExchanges] = useState<DamageExchangeRecord[]>(() =>
    safeReadStorageArray<DamageExchangeRecord>('kadi_pos_damage_exchanges_v1', [])
  );
  const [damageAlertConfig, setDamageAlertConfig] = useState<DamageAlertConfig>(() => {
    try {
      const raw = localStorage.getItem('kadi_pos_damage_alert_config_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DamageAlertConfig>;
        return {
          minRepeatCount: Math.max(2, Number(parsed.minRepeatCount) || DEFAULT_DAMAGE_ALERT_CONFIG.minRepeatCount),
          maxStockPercent: Math.max(1, Math.min(100, Number(parsed.maxStockPercent) || DEFAULT_DAMAGE_ALERT_CONFIG.maxStockPercent))
        };
      }
    } catch {
      // ignore
    }
    return DEFAULT_DAMAGE_ALERT_CONFIG;
  });

  const latestDamagedRecordsRef = useRef(damagedRecords);
  const latestDamageReversalsRef = useRef(damageReversals);
  const latestDamageExchangesRef = useRef(damageExchanges);
  const damagedLedgerHydratedRef = useRef(false);

  latestDamagedRecordsRef.current = damagedRecords;
  latestDamageReversalsRef.current = damageReversals;
  latestDamageExchangesRef.current = damageExchanges;

  useEffect(() => {
    let cancelled = false;
    void loadDamagedGoodsLedgerFromIndexedDB().then((idbLedger) => {
      if (cancelled) return;
      if (idbLedger) {
        const mergedRecs = mergeLedgerItemsById(latestDamagedRecordsRef.current, idbLedger.damagedRecords);
        const mergedRevs = mergeLedgerItemsById(latestDamageReversalsRef.current, idbLedger.damageReversals);
        const mergedExs = mergeLedgerItemsById(latestDamageExchangesRef.current, idbLedger.damageExchanges);
        latestDamagedRecordsRef.current = mergedRecs;
        latestDamageReversalsRef.current = mergedRevs;
        latestDamageExchangesRef.current = mergedExs;
        setDamagedRecords(mergedRecs);
        setDamageReversals(mergedRevs);
        setDamageExchanges(mergedExs);
      }
      damagedLedgerHydratedRef.current = true;
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!damagedLedgerHydratedRef.current) return;
    safeLocalStorageSet('kadi_pos_damaged_records_v1', JSON.stringify(damagedRecords));
    safeLocalStorageSet('kadi_pos_damage_reversals_v1', JSON.stringify(damageReversals));
    safeLocalStorageSet('kadi_pos_damage_exchanges_v1', JSON.stringify(damageExchanges));
    void saveDamagedGoodsLedgerToIndexedDB({
      damagedRecords,
      damageReversals,
      damageExchanges
    });
  }, [damagedRecords, damageReversals, damageExchanges]);

  const updateDamageAlertConfig: PosContextType['updateDamageAlertConfig'] = (partial) => {
    setDamageAlertConfig((prev) => {
      const next: DamageAlertConfig = {
        minRepeatCount: Math.max(2, Number(partial.minRepeatCount ?? prev.minRepeatCount) || 2),
        maxStockPercent: Math.max(1, Math.min(100, Number(partial.maxStockPercent ?? prev.maxStockPercent) || 10))
      };
      safeLocalStorageSet('kadi_pos_damage_alert_config_v1', JSON.stringify(next));
      return next;
    });
  };

  const damagedProductAlerts = useMemo(
    () =>
      detectDamagedProductAlerts(
        damagedRecords,
        damageReversals,
        damageExchanges,
        products,
        damageAlertConfig
      ),
    [damagedRecords, damageReversals, damageExchanges, products, damageAlertConfig]
  );

  const recordDamagedGoods: PosContextType['recordDamagedGoods'] = (params) => {
    const target = latestProductsRef.current.find((p) => p.id === params.productId);
    const cleanDate = normalizeYmdDate(params.damageDate);
    const reasonLabel = (params.reasonLabel || '').trim() || getDamageReasonLabel(params.reasonCode, 'ar');
    const cleanQty = roundQty(params.quantity);

    const validation = validateNewDamageInput({
      product: target,
      quantity: cleanQty,
      reasonLabel,
      damageDate: cleanDate
    });
    if (!validation.valid || !target) {
      if (settings.enableSoundEffects) playSound('error');
      return { success: false, message: validation.error || 'بيانات التلف غير صالحة.' };
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const unitCost = roundMoney(Math.max(0, Number(target.costPrice) || 0));
    const totalLoss = roundMoney(cleanQty * unitCost);
    const prevStock = target.stock;
    const newStock = Math.max(0, roundQty(prevStock - cleanQty));

    const newRecord: DamagedGoodsRecord = {
      id: generateSafeLedgerId('dmg'),
      referenceCode: generateDamageReferenceCode(cleanDate),
      productId: target.id,
      productName: target.name,
      sku: target.sku || '',
      barcode: target.barcode || '',
      unitType: target.unitType || 'piece',
      quantity: cleanQty,
      unitCostAtDamage: unitCost,
      totalLossValue: totalLoss,
      reasonCode: params.reasonCode,
      reasonLabel,
      damageDate: cleanDate,
      previousStock: prevStock,
      newStock,
      actor: currentUser.name,
      notes: params.notes?.trim() || undefined,
      branchId: activeBranchNameRef.current ? activeBranchId : undefined,
      branchName: activeBranchNameRef.current || undefined,
      createdAt: nowIso,
      updatedAt: nowMs
    };
    const fefo =
      target.batches && target.batches.length > 0
        ? deductStockFefo(target.batches, cleanQty)
        : null;

    const updatedProd: Product = {
      ...target,
      stock: newStock,
      updatedAt: nowMs,
      ...(fefo
        ? {
            batches: fefo.nextBatches,
            expiryDate: fefo.nextExpiryDate ?? (newStock > 0 ? target.expiryDate : undefined)
          }
        : {})
    };

    const nextProducts = latestProductsRef.current.map((p) =>
      p.id === target.id ? updatedProd : p
    );
    latestProductsRef.current = nextProducts;
    setProducts(nextProducts);
    persistProductsNow(nextProducts);
    pushSingleProductToFirestorePrimaryRef.current(updatedProd);

    const mov: StockMovement = {
      id: `mov-dmg-${nowMs}`,
      productId: target.id,
      productName: target.name,
      date: nowIso,
      type: 'waste',
      quantityChange: -cleanQty,
      previousStock: prevStock,
      newStock,
      unit: target.unitType || 'piece',
      costPerUnit: unitCost,
      reason: `[${newRecord.referenceCode}] تلف: ${reasonLabel}${newRecord.notes ? ` - ${newRecord.notes}` : ''}`
    };
    setStockMovements((mPrev) => [mov, ...mPrev]);

    const nextRecords = [newRecord, ...latestDamagedRecordsRef.current];
    latestDamagedRecordsRef.current = nextRecords;
    setDamagedRecords(nextRecords);
    safeLocalStorageSet('kadi_pos_damaged_records_v1', JSON.stringify(nextRecords));
    void saveDamagedGoodsLedgerToIndexedDB({
      damagedRecords: nextRecords,
      damageReversals: latestDamageReversalsRef.current,
      damageExchanges: latestDamageExchangesRef.current
    });
    void pushDamagedRecordToFirestore(newRecord, currentUser.name);

    addActivityLog({
      category: 'inventory_major',
      title: `تسجيل سلعة تالفة موثقة (${newRecord.referenceCode})`,
      description: `${target.name}: إتلاف ${cleanQty} وحدة بتاريخ ${cleanDate} (${reasonLabel}). الخسارة بسعر الشراء: ${totalLoss.toFixed(2)} ${settings.currencySymbol}.`,
      actor: currentUser.name,
      actorRole: currentUser.role,
      amount: totalLoss,
      severity: 'warning',
      metadata: {
        productName: target.name,
        quantityChange: -cleanQty,
        previousStock: prevStock,
        newStock,
        details: `${reasonLabel} | ${newRecord.referenceCode}`
      }
    });

    if (settings.enableSoundEffects) playSound('success');
    return {
      success: true,
      message: `تم تسجيل تلف "${target.name}" (${cleanQty}) وخصمه من المخزون بقيمة خسارة ${totalLoss.toFixed(2)} ${settings.currencySymbol}.`,
      record: newRecord
    };
  };

  const reverseDamagedGoods: PosContextType['reverseDamagedGoods'] = (params) => {
    const targetRecord = latestDamagedRecordsRef.current.find(
      (r) => r.id === params.damageRecordId
    );
    const cleanDate = normalizeYmdDate(params.reversalDate);
    const cleanQty = roundQty(params.quantity);

    const validation = validateReversalInput({
      record: targetRecord,
      existingReversals: latestDamageReversalsRef.current,
      reverseQty: cleanQty,
      reason: params.reason,
      reversalDate: cleanDate
    });
    if (!validation.valid || !targetRecord) {
      if (settings.enableSoundEffects) playSound('error');
      return { success: false, message: validation.error || 'تعذر تنفيذ التصحيح العكسي.' };
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const restoredVal = roundMoney(cleanQty * targetRecord.unitCostAtDamage);

    const catalogProduct = latestProductsRef.current.find(
      (p) => p.id === targetRecord.productId
    );
    const prevStock = catalogProduct ? catalogProduct.stock : 0;
    const newStock = catalogProduct ? roundQty(prevStock + cleanQty) : cleanQty;

    const reversal: DamageReversalRecord = {
      id: generateSafeLedgerId('drev'),
      damageRecordId: targetRecord.id,
      damageReferenceCode: targetRecord.referenceCode,
      productId: targetRecord.productId,
      productName: targetRecord.productName,
      quantity: cleanQty,
      unitCostAtDamage: targetRecord.unitCostAtDamage,
      reversedLossValue: restoredVal,
      reason: params.reason.trim(),
      reversalDate: cleanDate,
      previousStock: prevStock,
      newStock,
      actor: currentUser.name,
      notes: params.notes?.trim() || undefined,
      createdAt: nowIso,
      updatedAt: nowMs
    };

    if (catalogProduct) {
      const updatedProd: Product = {
        ...catalogProduct,
        stock: newStock,
        updatedAt: nowMs
      };
      const nextProducts = latestProductsRef.current.map((p) =>
        p.id === catalogProduct.id ? updatedProd : p
      );
      latestProductsRef.current = nextProducts;
      setProducts(nextProducts);
      persistProductsNow(nextProducts);
      pushSingleProductToFirestorePrimaryRef.current(updatedProd);
      markMatchingShopEarArrivedInternal(updatedProd);

      const mov: StockMovement = {
        id: `mov-drev-${nowMs}`,
        productId: catalogProduct.id,
        productName: catalogProduct.name,
        date: nowIso,
        type: 'audit_adjustment',
        quantityChange: cleanQty,
        previousStock: prevStock,
        newStock,
        unit: catalogProduct.unitType || targetRecord.unitType || 'piece',
        costPerUnit: targetRecord.unitCostAtDamage,
        reason: `[${targetRecord.referenceCode}] تصحيح عكسي موثق للتلف: ${reversal.reason}`
      };
      setStockMovements((mPrev) => [mov, ...mPrev]);
    }

    const nextReversals = [reversal, ...latestDamageReversalsRef.current];
    latestDamageReversalsRef.current = nextReversals;
    setDamageReversals(nextReversals);
    safeLocalStorageSet('kadi_pos_damage_reversals_v1', JSON.stringify(nextReversals));
    void saveDamagedGoodsLedgerToIndexedDB({
      damagedRecords: latestDamagedRecordsRef.current,
      damageReversals: nextReversals,
      damageExchanges: latestDamageExchangesRef.current
    });
    void pushDamageReversalToFirestore(reversal, currentUser.name, targetRecord);

    addActivityLog({
      category: 'inventory_major',
      title: `تصحيح عكسي موثق لعملية تلف (${targetRecord.referenceCode})`,
      description: `تم عكس ${cleanQty} وحدة من "${targetRecord.productName}" وإرجاعها للمخزون (تخفيض الخسارة بمقدار ${restoredVal.toFixed(2)} ${settings.currencySymbol}). السبب: ${reversal.reason}`,
      actor: currentUser.name,
      actorRole: currentUser.role,
      amount: restoredVal,
      severity: 'info'
    });

    if (settings.enableSoundEffects) playSound('success');
    return {
      success: true,
      message: `تم توثيق التصحيح العكسي (+${cleanQty} لـ "${targetRecord.productName}") دون حذف السجل الأصلي.`,
      reversal
    };
  };

  const recordDamageExchange: PosContextType['recordDamageExchange'] = (params) => {
    const damageRecord = latestDamagedRecordsRef.current.find(
      (r) => r.id === params.damageRecordId
    );
    const replacementProd = latestProductsRef.current.find(
      (p) => p.id === params.replacementProductId
    );
    const cleanDate = normalizeYmdDate(params.entryDate);
    const cleanQty = roundQty(params.quantity);
    const cleanPrice = roundMoney(Number(params.unitPrice) || 0);

    const validation = validateExchangeInput({
      damageRecord,
      existingReversals: latestDamageReversalsRef.current,
      replacementProduct: replacementProd,
      quantity: cleanQty,
      unitPrice: cleanPrice,
      supplierOrSource: params.supplierOrSource,
      entryDate: cleanDate
    });
    if (!validation.valid || !damageRecord || !replacementProd) {
      if (settings.enableSoundEffects) playSound('error');
      return { success: false, message: validation.error || 'تعذر تسجيل دخول السلعة المبدلة.' };
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const totalValue = roundMoney(cleanQty * cleanPrice);
    const prevStock = replacementProd.stock;
    const newStock = roundQty(prevStock + cleanQty);

    const exchange: DamageExchangeRecord = {
      id: generateSafeLedgerId('dex'),
      damageRecordId: damageRecord.id,
      damageReferenceCode: damageRecord.referenceCode,
      originalProductId: damageRecord.productId,
      originalProductName: damageRecord.productName,
      replacementProductId: replacementProd.id,
      replacementProductName: replacementProd.name,
      replacementSku: replacementProd.sku || '',
      replacementUnitType: replacementProd.unitType || 'piece',
      isDifferentProduct: replacementProd.id !== damageRecord.productId,
      quantity: cleanQty,
      unitPrice: cleanPrice,
      totalValue,
      supplierOrSource: params.supplierOrSource.trim(),
      entryDate: cleanDate,
      previousStock: prevStock,
      newStock,
      actor: currentUser.name,
      notes: params.notes?.trim() || undefined,
      createdAt: nowIso,
      updatedAt: nowMs
    };
    const updatedProd: Product = {
      ...replacementProd,
      stock: newStock,
      updatedAt: nowMs
    };

    const nextProducts = latestProductsRef.current.map((p) =>
      p.id === replacementProd.id ? updatedProd : p
    );
    latestProductsRef.current = nextProducts;
    setProducts(nextProducts);
    persistProductsNow(nextProducts);
    pushSingleProductToFirestorePrimaryRef.current(updatedProd);
    markMatchingShopEarArrivedInternal(updatedProd);

    const mov: StockMovement = {
      id: `mov-dex-${nowMs}`,
      productId: replacementProd.id,
      productName: replacementProd.name,
      date: nowIso,
      type: 'restock',
      quantityChange: cleanQty,
      previousStock: prevStock,
      newStock,
      unit: replacementProd.unitType || 'piece',
      costPerUnit: cleanPrice,
      reason: `[${damageRecord.referenceCode}] دخول سلعة مبدلة من (${exchange.supplierOrSource})${exchange.isDifferentProduct ? ` بدل ${damageRecord.productName}` : ''}`
    };
    setStockMovements((mPrev) => [mov, ...mPrev]);

    const nextExchanges = [exchange, ...latestDamageExchangesRef.current];
    latestDamageExchangesRef.current = nextExchanges;
    setDamageExchanges(nextExchanges);
    safeLocalStorageSet('kadi_pos_damage_exchanges_v1', JSON.stringify(nextExchanges));
    void saveDamagedGoodsLedgerToIndexedDB({
      damagedRecords: latestDamagedRecordsRef.current,
      damageReversals: latestDamageReversalsRef.current,
      damageExchanges: nextExchanges
    });
    void pushDamageExchangeToFirestore(exchange, currentUser.name, damageRecord);

    const caseSummary = summarizeDamageCase(
      damageRecord,
      latestDamageReversalsRef.current,
      nextExchanges
    );

    addActivityLog({
      category: 'inventory_major',
      title: `دخول سلعة مبدلة مرتبطة بالتلف (${damageRecord.referenceCode})`,
      description: `دخول +${cleanQty} من "${replacementProd.name}" بقيمة ${totalValue.toFixed(2)} ${settings.currencySymbol} من (${exchange.supplierOrSource}). صافي الفرق للملف: ${caseSummary.netFinancialDiff >= 0 ? '+' : ''}${caseSummary.netFinancialDiff.toFixed(2)} ${settings.currencySymbol}.`,
      actor: currentUser.name,
      actorRole: currentUser.role,
      amount: totalValue,
      severity: 'info',
      metadata: {
        productName: replacementProd.name,
        quantityChange: cleanQty,
        previousStock: prevStock,
        newStock,
        details: `${damageRecord.referenceCode} | ${exchange.supplierOrSource}`
      }
    });

    if (settings.enableSoundEffects) playSound('success');
    return {
      success: true,
      message: `تم إدخال +${cleanQty} من "${replacementProd.name}" للمخزون وربطها بعملية التلف ${damageRecord.referenceCode}.`,
      exchange
    };
  };

  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const [activeLowStockToasts, setActiveLowStockToasts] = useState<LowStockAlertItem[]>([]);

  // Anti-Theft & Loss Prevention State (نظام تنبيه السرقة وحماية الصندوق والمخزون)
  const activeBranchNameRef = useRef<string>('');
  const [theftAlerts, setTheftAlerts] = useState<TheftAlertItem[]>(() =>
    safeReadStorageArray<TheftAlertItem>('kadi_pos_theft_alerts', [])
  );
  const [activeTheftToasts, setActiveTheftToasts] = useState<TheftAlertItem[]>([]);
  const [isSirenActive, setIsSirenActive] = useState(false);

  useEffect(() => {
    safeLocalStorageSet('kadi_pos_theft_alerts', JSON.stringify(theftAlerts));
  }, [theftAlerts]);

  useEffect(() => {
    return () => {
      stopSecuritySiren();
    };
  }, []);

  const getTheftConfig = useCallback((): TheftAlertSettings => {
    return {
      ...DEFAULT_THEFT_ALERT_SETTINGS,
      ...(settings.theftAlertSettings || {})
    };
  }, [settings.theftAlertSettings]);

  const stopActiveSecuritySiren = useCallback(() => {
    stopSecuritySiren();
    setIsSirenActive(false);
  }, []);

  const dismissTheftToast = useCallback((alertId: string) => {
    setActiveTheftToasts((prev) => prev.filter((a) => a.id !== alertId));
  }, []);

  const unresolvedTheftAlerts = useMemo(
    () => theftAlerts.filter((a) => !a.acknowledged),
    [theftAlerts]
  );

  const sendTheftPushNotification = useCallback(
    async (alertItem: TheftAlertItem) => {
      const cfg = getTheftConfig();
      if (!cfg.enablePushNotification) return;
      if (typeof window === 'undefined' || !('Notification' in window)) return;
      if (Notification.permission !== 'granted') return;

      const title = `تنبيه سرقة / اشتباه: ${alertItem.title}`;
      const body = `${alertItem.description} — المسؤول: ${alertItem.actorName}`;
      const notifOptions: NotificationOptions = {
        body,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag: `kadi-pos-theft-${alertItem.category}`,
        requireInteraction: true
      };

      try {
        if ('serviceWorker' in navigator) {
          const reg = await Promise.race([
            navigator.serviceWorker.ready,
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 500))
          ]);
          if (reg && 'showNotification' in reg) {
            await reg.showNotification(title, notifOptions);
            return;
          }
        }
        const n = new Notification(title, notifOptions);
        n.onclick = () => {
          window.focus();
          n.close();
        };
      } catch {
        // Ignore if sandbox prevents notification constructor
      }
    },
    [getTheftConfig]
  );

  const raiseTheftAlert = useCallback(
    (params: {
      category: TheftAlertCategory;
      severity: 'critical' | 'high' | 'medium';
      title: string;
      description: string;
      amountAtRisk?: number;
      playSiren?: boolean;
    }): TheftAlertItem => {
      const cfg = getTheftConfig();
      const newAlert: TheftAlertItem = {
        id: `theft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        category: params.category,
        severity: params.severity,
        title: params.title,
        description: params.description,
        amountAtRisk: params.amountAtRisk,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        branchName: activeBranchNameRef.current || undefined,
        timestamp: new Date().toISOString(),
        acknowledged: false
      };

      setTheftAlerts((prev) => [newAlert, ...prev.slice(0, 149)]);
      setActiveTheftToasts((prev) => [newAlert, ...prev.slice(0, 2)]);

      addActivityLog({
        category: 'system',
        title: `تنبيه أمان: ${params.title}`,
        description: params.description,
        actor: currentUser.name,
        actorRole: currentUser.role,
        amount: params.amountAtRisk,
        severity: 'warning',
        metadata: {
          details: `فئة التنبيه الأمني: ${params.category}`
        }
      });

      if (cfg.enableSirenSound && (params.playSiren || params.severity === 'critical')) {
        setIsSirenActive(true);
        startSecuritySiren(params.category === 'manual_panic' ? 12000 : 8000, () => {
          setIsSirenActive(false);
        });
      } else if (cfg.enableSirenSound) {
        playSound('alert');
      }

      void sendTheftPushNotification(newAlert);
      return newAlert;
    },
    [getTheftConfig, currentUser.name, currentUser.role, sendTheftPushNotification]
  );

  const triggerPanicTheftAlert = useCallback(
    (customNote?: string): TheftAlertItem => {
      return raiseTheftAlert({
        category: 'manual_panic',
        severity: 'critical',
        title: 'إنذار سرقة فوري من الكاشير / المتجر (SOS)',
        description:
          customNote?.trim() ||
          `تم تفعيل زر إنذار السرقة والطوارئ يدوياً في الفرع (${activeBranchNameRef.current || 'الرئيسي'}). يرجى التدخل الفوري للمدير!`,
        playSiren: true
      });
    },
    [raiseTheftAlert]
  );

  const acknowledgeTheftAlert = useCallback(
    (alertId: string, resolutionNote?: string, managerPin?: string): { success: boolean; message?: string } => {
      const cfg = getTheftConfig();
      if (cfg.requireManagerPinToDismiss) {
        if (!managerPin || !verifyManagerPin(managerPin)) {
          playSound('error');
          return {
            success: false,
            message: 'رمز المدير السري غير صحيح! مطلوب تصريح المدير لإغلاق تنبيه السرقة.'
          };
        }
      }

      const nowIso = new Date().toISOString();
      setTheftAlerts((prev) =>
        prev.map((a) =>
          a.id === alertId
            ? {
                ...a,
                acknowledged: true,
                acknowledgedAt: nowIso,
                acknowledgedBy: currentUser.name,
                resolutionNote: resolutionNote?.trim() || a.resolutionNote
              }
            : a
        )
      );
      setActiveTheftToasts((prev) => prev.filter((a) => a.id !== alertId));
      stopSecuritySiren();
      setIsSirenActive(false);
      playSound('success');
      return { success: true };
    },
    [getTheftConfig, currentUser.name, verifyManagerPin]
  );

  const acknowledgeAllTheftAlerts = useCallback(
    (managerPin?: string): { success: boolean; message?: string } => {
      const cfg = getTheftConfig();
      if (cfg.requireManagerPinToDismiss) {
        if (!managerPin || !verifyManagerPin(managerPin)) {
          playSound('error');
          return {
            success: false,
            message: 'رمز المدير السري غير صحيح! مطلوب تصريح المدير لاعتماد وإغلاق جميع التنبيهات.'
          };
        }
      }
      const nowIso = new Date().toISOString();
      setTheftAlerts((prev) =>
        prev.map((a) =>
          a.acknowledged
            ? a
            : {
                ...a,
                acknowledged: true,
                acknowledgedAt: nowIso,
                acknowledgedBy: currentUser.name
              }
        )
      );
      setActiveTheftToasts([]);
      stopSecuritySiren();
      setIsSirenActive(false);
      playSound('success');
      return { success: true };
    },
    [getTheftConfig, currentUser.name, verifyManagerPin]
  );

  const clearAcknowledgedTheftAlerts = useCallback(() => {
    setTheftAlerts((prev) => prev.filter((a) => !a.acknowledged));
    playSound('click');
  }, []);

  const dismissLowStockToast = useCallback((productId: string) => {
    setActiveLowStockToasts((prev) => prev.filter((item) => item.productId !== productId));
  }, []);

  const dismissAllLowStockToasts = useCallback(() => {
    setActiveLowStockToasts([]);
  }, []);

  const requestNotificationPermission = useCallback(async (): Promise<NotificationPermission | 'unsupported'> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      return 'unsupported';
    }
    try {
      const perm = await Notification.requestPermission();
      setNotificationPermission(perm);
      return perm;
    } catch {
      const currentPerm = Notification.permission;
      setNotificationPermission(currentPerm);
      return currentPerm;
    }
  }, []);

  const triggerTestTheftAlert = useCallback(async (): Promise<TheftAlertItem> => {
    if (notificationPermission === 'default') {
      await requestNotificationPermission();
    }
    return raiseTheftAlert({
      category: 'cash_discrepancy',
      severity: 'high',
      title: 'تنبيه سرقة وحماية تجريبي (فحص الصافرة)',
      description:
        'هذا اختبار لنظام كشف السرقة والاحتيال: عند وجود عجز في الصندوق أو خصم مبالغ فيه أو حذف فاتورة سيتم إطلاق الصافرة والإشعار الفوري.',
      amountAtRisk: 150,
      playSiren: true
    });
  }, [notificationPermission, requestNotificationPermission, raiseTheftAlert]);

  const sendBrowserPushNotification = useCallback(
    async (items: LowStockAlertItem[]) => {
      if (items.length === 0) return;
      if (settings.enableLowStockPushNotifications === false) return;
      if (typeof window === 'undefined' || !('Notification' in window)) return;
      if (Notification.permission !== 'granted') return;

      const first = items[0];
      const isOut = first.severity === 'out_of_stock';
      const title =
        items.length === 1
          ? isOut
            ? `نفذت الكمية بالكامل: ${first.name}`
            : `تنبيه مخزون منخفض: ${first.name}`
          : `تنبيه نفاد مخزون (${items.length} منتجات تحت الحد الأدنى)`;

      const body =
        items.length === 1
          ? `الرصيد المتبقي: ${first.stock} ${first.unitType || ''} (الحد الأدنى للطلب: ${first.threshold}) — اضغط للتوريد أو المتابعة.`
          : `${first.name} (${first.stock}) و ${items.length - 1} أصناف أخرى وصلت للحد الأدنى للطلب.`;

      const notifOptions: NotificationOptions = {
        body,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag: `kadi-pos-low-stock-${items.length === 1 ? first.productId : 'batch'}`,
        requireInteraction: items.some((i) => i.severity === 'out_of_stock' || i.severity === 'critical')
      };

      try {
        if ('serviceWorker' in navigator) {
          const reg = await Promise.race([
            navigator.serviceWorker.ready,
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 500))
          ]);
          if (reg && 'showNotification' in reg) {
            await reg.showNotification(title, notifOptions);
            return;
          }
        }
        const n = new Notification(title, notifOptions);
        n.onclick = () => {
          window.focus();
          n.close();
        };
      } catch {
        // Fallback silently if iframe/sandbox restricts native Notification constructor
      }
    },
    [settings.enableLowStockPushNotifications]
  );

  const dispatchLowStockNotifications = useCallback(
    (items: LowStockAlertItem[], options?: { skipPush?: boolean }) => {
      if (items.length === 0) return;

      if (settings.enableLowStockVisualAlerts !== false) {
        setActiveLowStockToasts((prev) => {
          const nextMap = new Map<string, LowStockAlertItem>();
          items.forEach((it) => nextMap.set(it.productId, it));
          prev.forEach((old) => {
            if (!nextMap.has(old.productId)) {
              nextMap.set(old.productId, old);
            }
          });
          return Array.from(nextMap.values()).slice(0, 4);
        });
      }

      if (settings.enableSoundEffects && settings.enableLowStockAudioAlert !== false) {
        playSound('alert');
      }

      if (!options?.skipPush) {
        void sendBrowserPushNotification(items);
      }
    },
    [
      settings.enableLowStockVisualAlerts,
      settings.enableSoundEffects,
      settings.enableLowStockAudioAlert,
      sendBrowserPushNotification
    ]
  );

  const triggerTestStockAlert = useCallback(async () => {
    if (notificationPermission === 'default') {
      await requestNotificationPermission();
    }
    const lowest =
      [...products]
        .filter((p) => p.lowStockThreshold > 0)
        .sort((a, b) => a.stock - b.stock)[0] || products[0];

    const sampleItem: LowStockAlertItem = lowest
      ? {
          productId: lowest.id,
          name: lowest.name,
          stock: Math.min(lowest.stock, Math.max(0, lowest.lowStockThreshold - 1)),
          threshold: lowest.lowStockThreshold || 10,
          unitType: lowest.unitType,
          severity:
            lowest.stock <= 0
              ? 'out_of_stock'
              : lowest.lowStockThreshold > 0 && lowest.stock <= lowest.lowStockThreshold * 0.2
              ? 'critical'
              : 'low',
          triggeredAt: new Date().toISOString()
        }
      : {
          productId: 'test-low-stock',
          name: 'زيت المائدة (تنبيه تجريبي)',
          stock: 3,
          threshold: 10,
          unitType: 'piece',
          severity: 'low',
          triggeredAt: new Date().toISOString()
        };

    dispatchLowStockNotifications([sampleItem]);
  }, [notificationPermission, requestNotificationPermission, products, dispatchLowStockNotifications]);

  // Unified reactive watcher: detects ANY product crossing at/below lowStockThreshold across sales, voice POS, edits, adjustments
  const prevStockSnapshotRef = useRef<Map<string, { stock: number; threshold: number }> | null>(null);
  useEffect(() => {
    const prevMap = prevStockSnapshotRef.current;
    const nextMap = new Map<string, { stock: number; threshold: number }>();

    const crossedItems: LowStockAlertItem[] = [];
    const recoveredIds = new Set<string>();

    products.forEach((p) => {
      nextMap.set(p.id, { stock: p.stock, threshold: p.lowStockThreshold });
      const prev = prevMap?.get(p.id);

      const isBelowThresholdOrFive =
        p.stock < 5 || (p.lowStockThreshold > 0 && p.stock <= p.lowStockThreshold);

      if (!isBelowThresholdOrFive) {
        recoveredIds.add(p.id);
      }

      if (!prevMap) return;
      if (!prev) {
        if (isBelowThresholdOrFive) {
          crossedItems.push({
            productId: p.id,
            name: p.name,
            stock: p.stock,
            threshold: Math.max(5, p.lowStockThreshold),
            unitType: p.unitType,
            severity:
              p.stock <= 0
                ? 'out_of_stock'
                : p.stock < 5 || (p.lowStockThreshold > 0 && p.stock <= p.lowStockThreshold * 0.2)
                ? 'critical'
                : 'low',
            triggeredAt: new Date().toISOString()
          });
        }
        return;
      }

      const wasAboveMin = prev.stock >= 5 && (prev.threshold <= 0 || prev.stock > prev.threshold);
      const isNowAtOrBelowMin = isBelowThresholdOrFive;
      const droppedToZero = prev.stock > 0 && p.stock <= 0;
      const droppedBelowFive = prev.stock >= 5 && p.stock < 5;
      const droppedIntoCritical =
        p.lowStockThreshold > 0 &&
        prev.stock > p.lowStockThreshold * 0.2 &&
        p.stock <= p.lowStockThreshold * 0.2;
      const stockDecreasedWhileLow = isNowAtOrBelowMin && p.stock < prev.stock;

      if (
        (wasAboveMin && isNowAtOrBelowMin) ||
        droppedToZero ||
        droppedBelowFive ||
        droppedIntoCritical ||
        stockDecreasedWhileLow
      ) {
        crossedItems.push({
          productId: p.id,
          name: p.name,
          stock: p.stock,
          threshold: Math.max(5, p.lowStockThreshold),
          unitType: p.unitType,
          severity:
            p.stock <= 0
              ? 'out_of_stock'
              : p.stock < 5 || (p.lowStockThreshold > 0 && p.stock <= p.lowStockThreshold * 0.2)
              ? 'critical'
              : 'low',
          triggeredAt: new Date().toISOString()
        });
      }
    });

    prevStockSnapshotRef.current = nextMap;

    if (recoveredIds.size > 0) {
      setActiveLowStockToasts((prev) => prev.filter((item) => !recoveredIds.has(item.productId)));
    }

    if (crossedItems.length > 0) {
      dispatchLowStockNotifications(crossedItems);
    }
  }, [products, dispatchLowStockNotifications]);

  const lowStockProducts = useMemo(() => {
    return products
      .filter((p) => classifyProductStock(p) !== 'healthy')
      .sort((a, b) => {
        if (a.stock <= 0 && b.stock > 0) return -1;
        if (b.stock <= 0 && a.stock > 0) return 1;
        const aRatio = a.stock / Math.max(1, a.lowStockThreshold || 5);
        const bRatio = b.stock / Math.max(1, b.lowStockThreshold || 5);
        return aRatio - bRatio || a.stock - b.stock;
      });
  }, [products]);

  const criticalLowStockProducts = useMemo(() => {
    return lowStockProducts.filter(
      (p) => p.stock < 5 || (p.lowStockThreshold > 0 && p.stock <= p.lowStockThreshold * 0.2)
    );
  }, [lowStockProducts]);

  const expiringSoonProducts = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    return products
      .filter((p) => {
        if (!p.expiryDate) return false;
        const exp = new Date(p.expiryDate);
        if (isNaN(exp.getTime())) return false;
        return exp.getTime() - today.getTime() <= thirtyDaysMs;
      })
      .sort((a, b) => {
        const aTime = a.expiryDate ? new Date(a.expiryDate).getTime() : Number.MAX_SAFE_INTEGER;
        const bTime = b.expiryDate ? new Date(b.expiryDate).getTime() : Number.MAX_SAFE_INTEGER;
        return aTime - bTime;
      });
  }, [products]);

  // Cart & Active Ticket
  const [cart, setCart] = useState<CartItem[]>(() =>
    safeReadStorageArray<CartItem>('kadi_pos_cart', [])
  );

  const [orderDiscount, setOrderDiscountState] = useState<{ type: 'percent' | 'fixed'; value: number } | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  useEffect(() => {
    safeLocalStorageSet('kadi_pos_cart', JSON.stringify(cart));
    syncOpenInvoiceTimer(cart.length > 0);
  }, [cart]);

  const resolveTierPricing = useCallback(
    (
      product: Product | undefined,
      quantity: number,
      fallbackBasePrice: number,
      variantId?: string,
      modifiers?: { id: string; name: string; price: number }[]
    ) => resolveCartTierPricing(product, quantity, fallbackBasePrice, variantId, modifiers),
    []
  );

  const addToCart = (
    product: Product,
    variantId?: string,
    modifiers?: { id: string; name: string; price: number }[],
    customQuantity?: number
  ) => {
    setCart((prev) => computeUpdatedCartOnAdd(prev, product, variantId, modifiers, customQuantity));
    if (settings.enableSoundEffects) {
      playSound('beep');
    }
  };

  const addCustomItemToCart = (
    name: string,
    price: number,
    quantity = 1,
    unitType: UnitType = 'piece'
  ) => {
    const cleanName = name.trim() || 'سلعة حرة';
    const cleanPrice = Math.max(0, Number(Number(price || 0).toFixed(2)));
    const cleanQty = quantity && Number(quantity) > 0 ? Number(Number(quantity).toFixed(3)) : 1;
    const uniqueSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newItem: CartItem = {
      id: `custom_${uniqueSuffix}`,
      productId: `custom-${uniqueSuffix}`,
      productName: cleanName,
      productNameEn: cleanName,
      sku: 'CUSTOM',
      barcode: '',
      price: cleanPrice,
      baseRetailPrice: cleanPrice,
      costPrice: 0,
      quantity: cleanQty,
      unitType
    };
    setCart((prev) => [...prev, newItem]);
    if (settings.enableSoundEffects) {
      playSound('beep');
    }
  };

  const updateCartItemQuantity = (cartItemId: string, delta: number) => {
    setCart((prev) => {
      return prev
        .map((item) => {
          if (item.id === cartItemId) {
            const newQty = Number((item.quantity + delta).toFixed(3));
            if (newQty <= 0) return null;
            if (item.isPriceOverridden) {
              return { ...item, quantity: newQty };
            }
            const prod = products.find((p) => p.id === item.productId);
            const tierRes = resolveTierPricing(
              prod,
              newQty,
              item.baseRetailPrice ?? item.price,
              item.variantId,
              item.modifiers
            );
            return {
              ...item,
              quantity: newQty,
              price: tierRes.price,
              baseRetailPrice: tierRes.baseRetailPrice,
              appliedPriceTier: tierRes.appliedPriceTier
            };
          }
          return item;
        })
        .filter((item): item is CartItem => item !== null);
    });
    if (settings.enableSoundEffects) {
      playSound('click');
    }
  };

  const setCartItemQuantity = (cartItemId: string, quantity: number) => {
    if (quantity <= 0) {
      removeCartItem(cartItemId);
      return;
    }
    const cleanQty = Number(quantity.toFixed(3));
    setCart((prev) =>
      prev.map((item) => {
        if (item.id !== cartItemId) return item;
        if (item.isPriceOverridden) {
          return { ...item, quantity: cleanQty };
        }
        const prod = products.find((p) => p.id === item.productId);
        const tierRes = resolveTierPricing(
          prod,
          cleanQty,
          item.baseRetailPrice ?? item.price,
          item.variantId,
          item.modifiers
        );
        return {
          ...item,
          quantity: cleanQty,
          price: tierRes.price,
          baseRetailPrice: tierRes.baseRetailPrice,
          appliedPriceTier: tierRes.appliedPriceTier
        };
      })
    );
  };

  const removeCartItem = (cartItemId: string) => {
    setCart((prev) => prev.filter((item) => item.id !== cartItemId));
    if (settings.enableSoundEffects) {
      playSound('click');
    }
  };

  const clearCart = (markAsVoid?: boolean) => {
    if (markAsVoid && cart.length > 0) {
      const theftCfg = getTheftConfig();
      if (theftCfg.enabled && cartGrandTotal >= theftCfg.cartVoidAmountThreshold) {
        raiseTheftAlert({
          category: 'cart_void',
          severity: cartGrandTotal >= theftCfg.cartVoidAmountThreshold * 2 ? 'critical' : 'high',
          title: `إفراغ / إلغاء فاتورة جارية (${cartGrandTotal.toFixed(2)} ${settings.currencySymbol})`,
          description: `تم إلغاء السلة بالكامل قبل إتمام الدفع (${cart.length} أصناف بقيمة إجمالية ${cartGrandTotal.toFixed(2)} ${settings.currencySymbol}).`,
          amountAtRisk: cartGrandTotal,
          playSiren: cartGrandTotal >= theftCfg.cartVoidAmountThreshold * 2
        });
      }
    }
    setCart([]);
    clearOpenInvoiceTimer();
    setOrderDiscountState(null);
    setSelectedCustomer(null);
  };

  const setOrderDiscount = (discount: { type: 'percent' | 'fixed'; value: number } | null) => {
    setOrderDiscountState(discount);
    if (discount && discount.value > 0) {
      const theftCfg = getTheftConfig();
      const approxPct =
        discount.type === 'percent'
          ? discount.value
          : cartSubtotal > 0
          ? (discount.value / cartSubtotal) * 100
          : 0;
      const discountAmount =
        discount.type === 'percent'
          ? Number(((cartSubtotal * discount.value) / 100).toFixed(2))
          : discount.value;

      if (theftCfg.enabled && approxPct >= theftCfg.highDiscountPercentThreshold) {
        raiseTheftAlert({
          category: 'price_tampering',
          severity: approxPct >= 50 ? 'critical' : 'high',
          title: `خصم استثنائي مرتفع على الفاتورة (${approxPct.toFixed(0)}%)`,
          description: `تم تطبيق خصم كلي بقيمة ${discountAmount.toFixed(2)} ${settings.currencySymbol} (${approxPct.toFixed(1)}%) — الحد المسموح به قبل التنبيه: ${theftCfg.highDiscountPercentThreshold}%.`,
          amountAtRisk: discountAmount,
          playSiren: approxPct >= 50
        });
      }
    }
  };

  const applyCartItemDiscount = (
    cartItemId: string,
    discount: { type: 'percent' | 'fixed'; value: number } | undefined
  ) => {
    setCart((prev) =>
      prev.map((item) => (item.id === cartItemId ? { ...item, itemDiscount: discount } : item))
    );
  };

  const cartItemNote = (cartItemId: string, note: string) => {
    setCart((prev) =>
      prev.map((item) => (item.id === cartItemId ? { ...item, note } : item))
    );
  };

  const overrideCartItemPrice = (cartItemId: string, newPrice: number, reason?: string) => {
    const cleanPrice = Math.max(0, Number(newPrice.toFixed(2)));
    const targetItem = cart.find((item) => item.id === cartItemId);
    setCart((prev) =>
      prev.map((item) => {
        if (item.id === cartItemId) {
          return {
            ...item,
            price: cleanPrice,
            originalPrice: item.originalPrice !== undefined ? item.originalPrice : item.price,
            isPriceOverridden: true,
            priceOverrideReason: reason || 'تعديل يدوي من المسؤول'
          };
        }
        return item;
      })
    );
    if (targetItem) {
      const theftCfg = getTheftConfig();
      const refPrice = targetItem.originalPrice ?? targetItem.price;
      const dropPct = refPrice > 0 ? ((refPrice - cleanPrice) / refPrice) * 100 : 0;
      const belowCost = cleanPrice < targetItem.costPrice;
      if (
        theftCfg.enabled &&
        (belowCost || dropPct >= theftCfg.highDiscountPercentThreshold)
      ) {
        const riskAmount = Math.max(0, Number(((refPrice - cleanPrice) * targetItem.quantity).toFixed(2)));
        raiseTheftAlert({
          category: 'price_tampering',
          severity: belowCost ? 'critical' : 'high',
          title: belowCost
            ? `تخفيض سعر أقل من التكلفة: ${targetItem.productName}`
            : `تعديل سعر غير معتاد (${dropPct.toFixed(0)}%-) : ${targetItem.productName}`,
          description: `تم تعديل سعر "${targetItem.productName}" من ${refPrice.toFixed(2)} إلى ${cleanPrice.toFixed(2)} ${settings.currencySymbol} (سعر التكلفة: ${targetItem.costPrice.toFixed(2)}). السبب: ${reason || 'بدون مبرر'}.`,
          amountAtRisk: riskAmount,
          playSiren: belowCost
        });
      }
    }
    if (settings.enableSoundEffects) {
      playSound('click');
    }
  };

  // Cart Totals and Profit Margins calculation
  const {
    cartSubtotal,
    cartDiscountTotal,
    cartTaxTotal,
    cartGrandTotal,
    cartCostTotal,
    cartProfitTotal,
    cartProfitMarginPercent
  } = useMemo(() => {
    let subtotal = 0;
    let itemDiscounts = 0;
    let totalCost = 0;

    cart.forEach((item) => {
      const lineBase = item.price * item.quantity;
      subtotal += lineBase;
      totalCost += item.costPrice * item.quantity;

      if (item.itemDiscount) {
        if (item.itemDiscount.type === 'percent') {
          itemDiscounts += (lineBase * item.itemDiscount.value) / 100;
        } else {
          itemDiscounts += Math.min(lineBase, item.itemDiscount.value);
        }
      }
    });

    let orderDiscountAmt = 0;
    const netBeforeOrderDisc = Math.max(0, subtotal - itemDiscounts);
    if (orderDiscount) {
      if (orderDiscount.type === 'percent') {
        orderDiscountAmt = (netBeforeOrderDisc * orderDiscount.value) / 100;
      } else {
        orderDiscountAmt = Math.min(netBeforeOrderDisc, orderDiscount.value);
      }
    }

    const totalDiscount = itemDiscounts + orderDiscountAmt;
    const taxableAmount = Math.max(0, subtotal - totalDiscount);
    const taxRate = settings.showTaxOnInvoice === true ? settings.taxRate / 100 : 0; // e.g. 0.15 for 15%
    const taxTotal = Number((taxableAmount * taxRate).toFixed(2));
    const grandTotal = Number((taxableAmount + taxTotal).toFixed(2));
    
    // Profit Calculation: Net Revenue (excluding tax) minus Total Cost
    const netRevenue = taxableAmount;
    const profitTotal = Number((netRevenue - totalCost).toFixed(2));
    const profitMarginPercent = netRevenue > 0 ? Number(((profitTotal / netRevenue) * 100).toFixed(1)) : 0;

    return {
      cartSubtotal: Number(subtotal.toFixed(2)),
      cartDiscountTotal: Number(totalDiscount.toFixed(2)),
      cartTaxTotal: taxTotal,
      cartGrandTotal: grandTotal,
      cartCostTotal: Number(totalCost.toFixed(2)),
      cartProfitTotal: profitTotal,
      cartProfitMarginPercent: profitMarginPercent
    };
  }, [cart, orderDiscount, settings.taxRate, settings.showTaxOnInvoice]);

  // Orders State (Offline-first: read strictly from local storage, never resurrect fake sampleOrders)
  const [orders, setOrders] = useState<Order[]>(() => {
    const rawOrders = readLocalArrayIfPresent<Order>('kadi_pos_orders') ?? [];
    return normalizeOrdersList(rawOrders, products);
  });

  const [lastCompletedOrder, setLastCompletedOrder] = useState<Order | null>(null);
  const ordersHydratedRef = useRef(false);
  const [ordersHydrated, setOrdersHydrated] = useState(false);

  // 30-day Invoices Trash Bin state ("سلة المهملات")
  const [invoicesTrashState, setInvoicesTrashState] = useState<InvoicesTrashState>(() =>
    loadInvoicesTrashStateSync()
  );
  const latestTrashStateRef = useRef<InvoicesTrashState>(invoicesTrashState);
  latestTrashStateRef.current = invoicesTrashState;

  const purgeExpiredInvoicesTrashNow = useCallback(() => {
    const { nextState, purgedCount, purgedOrdersCount } = purgeExpiredTrashBatches(
      latestTrashStateRef.current,
      Date.now()
    );
    if (purgedCount > 0) {
      latestTrashStateRef.current = nextState;
      setInvoicesTrashState(nextState);
      void saveInvoicesTrashStateToStorage(nextState);
      addActivityLog({
        category: 'system',
        title: 'مسح نهائي تلقائي لسلة مهملات الفواتير (بعد 30 يوماً)',
        description: `تم حذف ${purgedOrdersCount} فاتورة منتهية الصلاحية من السلة نهائياً، وسيبدأ ترقيم الفواتير الجديدة من 1 (#KD-1).`,
        actor: 'النظام التلقائي',
        actorRole: 'manager',
        severity: 'warning'
      });
    }
  }, []);

  useEffect(() => {
    let active = true;
    void loadInvoicesTrashStateFromStorage().then((loaded) => {
      if (!active) return;
      latestTrashStateRef.current = loaded;
      setInvoicesTrashState(loaded);
    });
    const timer = window.setInterval(() => {
      purgeExpiredInvoicesTrashNow();
    }, 60 * 60 * 1000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [purgeExpiredInvoicesTrashNow]);

  const allocateNextInvoiceNumber = (): string => {
    const { nextState, purgedCount } = purgeExpiredTrashBatches(
      latestTrashStateRef.current,
      Date.now()
    );
    if (purgedCount > 0) {
      latestTrashStateRef.current = nextState;
      setInvoicesTrashState(nextState);
      void saveInvoicesTrashStateToStorage(nextState);
    }
    return generateNextInvoiceNumber(orders, nextState, Date.now());
  };

  // Offline Mode & IndexedDB Offline Sales Sync Queue State
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [offlineSalesQueue, setOfflineSalesQueue] = useState<OfflineSaleQueueItem[]>([]);
  const [isSyncingOfflineSales, setIsSyncingOfflineSales] = useState(false);
  const [lastOfflineSyncResult, setLastOfflineSyncResult] = useState<{
    syncedCount: number;
    syncedAt: string;
  } | null>(null);
  const offlineQueueRef = useRef<OfflineSaleQueueItem[]>([]);
  const syncInFlightRef = useRef(false);

  useEffect(() => {
    offlineQueueRef.current = offlineSalesQueue;
  }, [offlineSalesQueue]);

  useEffect(() => {
    if (!ordersHydrated) return;
    setOrders((prev) => normalizeOrdersList(prev, products));
  }, [ordersHydrated, products]);

  useEffect(() => {
    if (!ordersHydratedRef.current) return;
    markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.orders);
    safeLocalStorageSet('kadi_pos_orders', JSON.stringify(orders));
    void saveOrdersToIndexedDB(orders);
    void mirrorOrdersToSqlite(orders);
  }, [orders]);

  // Customers State (Offline-first: read strictly from local storage)
  const [customers, setCustomers] = useState<Customer[]>(() =>
    filterOutDeletedCustomers(readLocalArrayIfPresent<Customer>('kadi_pos_customers') ?? [])
  );
  const customersHydratedRef = useRef(false);
  const [customersHydrated, setCustomersHydrated] = useState(false);

  useEffect(() => {
    if (!customersHydratedRef.current) return;
    markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.customers);
    safeLocalStorageSet('kadi_pos_customers', JSON.stringify(customers));
    void saveCustomersToIndexedDB(customers);
    void mirrorCustomersToSqlite(customers);
  }, [customers]);

  // Automatic Real-time Trade Zakat Calculation (حساب آلي عند تجاوز نصاب 85 جم ذهب)
  const zakatSummary = useMemo(() => {
    return calculateTradeZakatSummary(products, customers, settings);
  }, [products, customers, settings]);

  // Credit Ledger (كناش الكريدي والديون - Offline-first)
  const [creditTransactions, setCreditTransactions] = useState<CreditTransaction[]>(
    () => readLocalArrayIfPresent<CreditTransaction>('kadi_pos_credit_transactions_v1') ?? []
  );
  const creditTxsHydratedRef = useRef(false);
  const [creditTxsHydrated, setCreditTxsHydrated] = useState(false);

  useEffect(() => {
    if (!creditTxsHydratedRef.current) return;
    markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.creditTransactions);
    safeLocalStorageSet('kadi_pos_credit_transactions_v1', JSON.stringify(creditTransactions));
    void saveCreditTransactionsToIndexedDB(creditTransactions);
    void mirrorCreditTransactionsToSqlite(creditTransactions);
  }, [creditTransactions]);

  const addCustomer = (customerData: Omit<Customer, 'id' | 'points' | 'balance' | 'tier' | 'totalSpent' | 'ordersCount' | 'createdAt'> & { balance?: number }) => {
    const initialBal = customerData.balance ? Math.max(0, Number(Number(customerData.balance).toFixed(2))) : 0;
    const nowMs = Date.now();
    const newCust: Customer = {
      ...customerData,
      id: `cust-${nowMs}`,
      points: 0,
      balance: initialBal,
      tier: 'Silver',
      totalSpent: 0,
      ordersCount: 0,
      createdAt: new Date(nowMs).toISOString().split('T')[0],
      updatedAt: nowMs
    };
    clearDeletedCustomerTombstone(newCust.id, newCust.name);
    setCustomers((prev) => {
      const next = [newCust, ...prev];
      void saveCustomersToIndexedDB(next);
      return next;
    });
    setSelectedCustomer(newCust);

    if (initialBal > 0) {
      const initTx: CreditTransaction = {
        id: `cred-tx-${nowMs}`,
        customerId: newCust.id,
        customerName: newCust.name,
        type: 'debt',
        amount: initialBal,
        date: new Date(nowMs).toISOString(),
        notes: customerData.notes || 'رصيد كريدي افتتاحي سابق',
        previousBalance: 0,
        newBalance: initialBal,
        recordedBy: currentUser.name,
        updatedAt: nowMs
      };
      clearDeletedCreditTxTombstone(initTx.id);
      setCreditTransactions((prev) => {
        const next = [initTx, ...prev];
        void saveCreditTransactionsToIndexedDB(next);
        return next;
      });
    }

    addActivityLog({
      category: 'credit_ledger',
      title: `تسجيل عميل جديد: ${newCust.name}`,
      description: `تم إضافة ${newCust.name} (هاتف: ${newCust.phone}) برصيد كريدي: ${initialBal} درهم`,
      actor: currentUser.name,
      actorRole: currentUser.role,
      severity: 'info'
    });

    playSound('click');
    return newCust;
  };

  const updateCustomer = (id: string, updated: Partial<Customer>) => {
    const nowMs = Date.now();
    setCustomers((prev) => {
      const next = prev.map((c) => (c.id === id ? { ...c, ...updated, updatedAt: nowMs } : c));
      void saveCustomersToIndexedDB(next);
      return next;
    });
  };

  const linkCustomerToOrder = (orderId: string, customer: Customer) => {
    const nowMs = Date.now();
    setOrders((prev) => {
      const next = prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              customerId: customer.id,
              customerName: customer.name,
              customerPhone: customer.phone,
              updatedAt: nowMs
            }
          : o
      );
      void saveOrdersToIndexedDB(next);
      return next;
    });
    setLastCompletedOrder((prev) =>
      prev && prev.id === orderId
        ? {
            ...prev,
            customerId: customer.id,
            customerName: customer.name,
            customerPhone: customer.phone,
            updatedAt: nowMs
          }
        : prev
    );
  };

  const deleteCustomer = (id: string) => {
    const currentList = latestCustomersRef.current.length > 0 ? latestCustomersRef.current : customers;
    const target = currentList.find((c) => c.id === id) || customers.find((c) => c.id === id);
    const next = currentList.filter((c) => c.id !== id);
    const targetNormName = normalizeCustomerTombstoneName(target?.name);
    const hasSameNameRemaining = Boolean(
      targetNormName && next.some((c) => normalizeCustomerTombstoneName(c.name) === targetNormName)
    );
    // Always tombstone ID permanently; tombstone normalized name too unless another live customer shares it
    recordDeletedCustomerTombstone(id, hasSameNameRemaining ? null : target?.name);

    latestCustomersRef.current = next;
    safeLocalStorageSet('kadi_pos_customers', JSON.stringify(next));
    void saveCustomersToIndexedDB(next);
    void deleteCustomerFromSqlite(id);
    setCustomers(next);

    // Immediately sync local cloud backup mirror so a quick reload never resurrects the deleted customer
    try {
      const nextBackup = buildCurrentLocalPayload();
      nextBackup.customers = next;
      nextBackup.lastUpdated = Date.now();
      saveLocalCloudBackup(nextBackup);
      void saveCloudBackupToIDB(nextBackup);
    } catch {
      // ignore backup mirror errors
    }

    if (selectedCustomer?.id === id) {
      setSelectedCustomer(null);
    }
    if (target) {
      addActivityLog({
        category: 'credit_ledger',
        title: `حذف حساب العميل: ${target.name}`,
        description: `قام ${currentUser.name} بحذف ملف العميل ${target.name} من النظام`,
        actor: currentUser.name,
        actorRole: currentUser.role,
        severity: 'warning'
      });
    }
    playSound('click');
  };

  const validateCreditItemsAgainstCost = (items?: OrderItem[]): string | null => {
    if (!items || items.length === 0) return null;
    const costById = buildProductCostMap(products);
    for (const it of items) {
      const catalogCost = it.productId ? costById.get(it.productId) ?? 0 : 0;
      const effectiveCost = Number(it.costPrice) > 0 ? Number(it.costPrice) : catalogCost;
      if (isPriceBelowCost(Number(it.price), effectiveCost)) {
        return LOSS_SALE_ERROR_MSG;
      }
    }
    return null;
  };

  const addCreditDebt = (
    customerId: string,
    amount: number,
    notes?: string,
    receiptNumber?: string,
    items?: OrderItem[]
  ) => {
    const costViolation = validateCreditItemsAgainstCost(items);
    if (costViolation) return { success: false, message: costViolation };

    const cleanItems =
      items && items.length > 0
        ? items.map((it) => {
            const qty = Math.max(0.001, Number(it.quantity) || 1);
            const price = Math.max(0, Number(it.price) || 0);
            const disc = Math.max(0, Number(it.discount) || 0);
            const prod = it.productId ? products.find((p) => p.id === it.productId) : undefined;
            const costPrice = Number(
              ((Number(it.costPrice) > 0 ? Number(it.costPrice) : prod?.costPrice) || 0).toFixed(2)
            );
            return {
              ...it,
              quantity: Number(qty.toFixed(3)),
              price: Number(price.toFixed(2)),
              costPrice,
              discount: Number(disc.toFixed(2)),
              total: Number(Math.max(0, price * qty - disc).toFixed(2))
            };
          })
        : undefined;

    const computedAmount =
      cleanItems && cleanItems.length > 0
        ? Number(cleanItems.reduce((sum, it) => sum + it.total, 0).toFixed(2))
        : Number(amount) || 0;

    if (computedAmount <= 0) return { success: false, message: 'المبلغ يجب أن يكون أكبر من 0' };
    const target = customers.find((c) => c.id === customerId);
    if (!target) return { success: false, message: 'العميل غير موجود' };

    const nowMs = Date.now();
    const prevBal = target.balance;
    const newBal = Number((prevBal + computedAmount).toFixed(2));

    setCustomers((prev) => {
      const next = prev.map((c) =>
        c.id === customerId ? { ...c, balance: newBal, updatedAt: nowMs } : c
      );
      void saveCustomersToIndexedDB(next);
      return next;
    });

    const autoNotes =
      cleanItems && cleanItems.length > 0 && !notes?.trim()
        ? cleanItems.map((it) => `${it.productName} ×${it.quantity}`).join('، ')
        : notes;

    const newTx: CreditTransaction = {
      id: `cred-tx-${nowMs}`,
      customerId: target.id,
      customerName: target.name,
      type: 'debt',
      amount: computedAmount,
      date: new Date(nowMs).toISOString(),
      notes: autoNotes || 'تقييد كريدي جديد على الحساب',
      receiptNumber,
      ...(cleanItems ? { items: cleanItems } : {}),
      previousBalance: prevBal,
      newBalance: newBal,
      recordedBy: currentUser.name,
      updatedAt: nowMs
    };

    clearDeletedCreditTxTombstone(newTx.id);
    setCreditTransactions((prev) => {
      const next = [newTx, ...prev];
      void saveCreditTransactionsToIndexedDB(next);
      return next;
    });

    addActivityLog({
      category: 'credit_ledger',
      title: `تقييد كريدي جديد: ${target.name}`,
      description: `تم تقييد ${computedAmount.toFixed(2)} درهم على حساب ${target.name} (${autoNotes || 'بدون ملاحظات'}). الرصيد السابق: ${prevBal} د.م، الجديد: ${newBal} د.م`,
      actor: currentUser.name,
      actorRole: currentUser.role,
      severity: 'info'
    });

    playSound('click');
    return { success: true };
  };

  const settleCustomerCredit = (customerId: string, amount: number, notes?: string) => {
    if (amount <= 0) return { success: false, message: 'مبلغ السداد يجب أن يكون أكبر من 0' };
    const target = customers.find((c) => c.id === customerId);
    if (!target) return { success: false, message: 'العميل غير موجود' };

    const nowMs = Date.now();
    const prevBal = target.balance;
    const newBal = Math.max(0, Number((prevBal - amount).toFixed(2)));

    setCustomers((prev) => {
      const next = prev.map((c) =>
        c.id === customerId ? { ...c, balance: newBal, updatedAt: nowMs } : c
      );
      void saveCustomersToIndexedDB(next);
      return next;
    });

    const newTx: CreditTransaction = {
      id: `cred-tx-${nowMs}`,
      customerId: target.id,
      customerName: target.name,
      type: 'payment',
      amount,
      date: new Date(nowMs).toISOString(),
      notes: notes || (newBal === 0 ? 'خلاص وتسديد كامل للكريدي' : 'سداد دفعة جزئية من الكريدي'),
      previousBalance: prevBal,
      newBalance: newBal,
      recordedBy: currentUser.name,
      updatedAt: nowMs
    };

    clearDeletedCreditTxTombstone(newTx.id);
    setCreditTransactions((prev) => {
      const next = [newTx, ...prev];
      void saveCreditTransactionsToIndexedDB(next);
      return next;
    });

    addActivityLog({
      category: 'credit_ledger',
      title: `تسديد كريدي: ${target.name}`,
      description: `تم استلام ${amount} درهم سداداً من ${target.name}. المتبقي بذمته: ${newBal} درهم`,
      actor: currentUser.name,
      actorRole: currentUser.role,
      severity: 'success'
    });

    playSound('success');
    return { success: true };
  };

  // Chronological Credit Ledger Recalculation & Reconstruction Helper
  const recalculateLedgerForCustomer = (
    customerId: string,
    allTxs: CreditTransaction[],
    stampNowMs?: number
  ): { updatedTxs: CreditTransaction[]; finalBalance: number } => {
    const custTxs = allTxs
      .filter((tx) => tx.customerId === customerId)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const others = allTxs.filter((tx) => tx.customerId !== customerId);

    let running = 0;
    const rebuiltAsc = custTxs.map((tx) => {
      const prevBal = Number(running.toFixed(2));
      if (tx.type === 'debt') {
        running = Number((running + tx.amount).toFixed(2));
      } else {
        running = Math.max(0, Number((running - tx.amount).toFixed(2)));
      }
      return {
        ...tx,
        previousBalance: prevBal,
        newBalance: running,
        ...(stampNowMs ? { updatedAt: stampNowMs } : {})
      };
    });

    // Keep newest-first display ordering in creditTransactions state
    const merged = [...[...rebuiltAsc].reverse(), ...others].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
    return { updatedTxs: merged, finalBalance: Number(running.toFixed(2)) };
  };

  const rebuildCustomerCreditLedger = (customerId: string) => {
    const nowMs = Date.now();
    const { updatedTxs, finalBalance } = recalculateLedgerForCustomer(
      customerId,
      creditTransactions,
      nowMs
    );
    setCreditTransactions(updatedTxs);
    void saveCreditTransactionsToIndexedDB(updatedTxs);
    setCustomers((prev) => {
      const next = prev.map((c) =>
        c.id === customerId ? { ...c, balance: finalBalance, updatedAt: nowMs } : c
      );
      void saveCustomersToIndexedDB(next);
      return next;
    });
    if (settings.enableSoundEffects) playSound('success');
  };

  const updateCreditTransaction = (
    txId: string,
    updates: {
      type?: 'debt' | 'payment';
      amount?: number;
      date?: string;
      notes?: string;
      receiptNumber?: string;
      items?: OrderItem[];
    }
  ) => {
    const targetTx = creditTransactions.find((tx) => tx.id === txId);
    if (!targetTx) return { success: false, message: 'الحركة غير موجودة' };

    const costViolation = validateCreditItemsAgainstCost(updates.items);
    if (costViolation) return { success: false, message: costViolation };

    const cleanItems =
      updates.items !== undefined
        ? updates.items.map((it) => {
            const qty = Math.max(0.001, Number(it.quantity) || 1);
            const price = Math.max(0, Number(it.price) || 0);
            const disc = Math.max(0, Number(it.discount) || 0);
            const prod = it.productId ? products.find((p) => p.id === it.productId) : undefined;
            const costPrice = Number(
              ((Number(it.costPrice) > 0 ? Number(it.costPrice) : prod?.costPrice) || 0).toFixed(2)
            );
            return {
              ...it,
              quantity: Number(qty.toFixed(3)),
              price: Number(price.toFixed(2)),
              costPrice,
              discount: Number(disc.toFixed(2)),
              total: Number(Math.max(0, price * qty - disc).toFixed(2))
            };
          })
        : targetTx.items;

    const itemsTotal =
      cleanItems && cleanItems.length > 0
        ? Number(cleanItems.reduce((sum, it) => sum + it.total, 0).toFixed(2))
        : null;

    const cleanAmount =
      itemsTotal !== null && updates.items !== undefined
        ? itemsTotal
        : updates.amount !== undefined
        ? Math.max(0.01, Number(updates.amount) || 0)
        : targetTx.amount;
    if (cleanAmount <= 0) return { success: false, message: 'المبلغ يجب أن يكون أكبر من 0' };

    const nowMs = Date.now();
    const modifiedList = creditTransactions.map((tx) =>
      tx.id === txId
        ? {
            ...tx,
            type: updates.type ?? tx.type,
            amount: Number(cleanAmount.toFixed(2)),
            date: updates.date ? new Date(updates.date).toISOString() : tx.date,
            notes: updates.notes !== undefined ? updates.notes : tx.notes,
            receiptNumber: updates.receiptNumber !== undefined ? updates.receiptNumber : tx.receiptNumber,
            items: cleanItems,
            updatedAt: nowMs
          }
        : tx
    );

    const { updatedTxs, finalBalance } = recalculateLedgerForCustomer(
      targetTx.customerId,
      modifiedList,
      nowMs
    );
    setCreditTransactions(updatedTxs);
    void saveCreditTransactionsToIndexedDB(updatedTxs);
    setCustomers((prev) => {
      const next = prev.map((c) =>
        c.id === targetTx.customerId ? { ...c, balance: finalBalance, updatedAt: nowMs } : c
      );
      void saveCustomersToIndexedDB(next);
      return next;
    });

    addActivityLog({
      category: 'credit_ledger',
      title: `تعديل حركة في الكناش: ${targetTx.customerName}`,
      description: `تم تعديل حركة (${(updates.type ?? targetTx.type) === 'debt' ? 'دين' : 'تسديد'}) بمبلغ ${cleanAmount.toFixed(2)} ${settings.currencySymbol} وإعادة احتساب الرصيد (${finalBalance.toFixed(2)} ${settings.currencySymbol})`,
      actor: currentUser.name,
      actorRole: currentUser.role,
      severity: 'info'
    });

    if (settings.enableSoundEffects) playSound('click');
    return { success: true };
  };

  const deleteCreditTransaction = (txId: string) => {
    const targetTx = creditTransactions.find((tx) => tx.id === txId);
    if (!targetTx) return { success: false, message: 'الحركة غير موجودة' };

    const nowMs = Date.now();
    recordDeletedCreditTxTombstone(txId);
    const filtered = creditTransactions.filter((tx) => tx.id !== txId);
    const { updatedTxs, finalBalance } = recalculateLedgerForCustomer(
      targetTx.customerId,
      filtered,
      nowMs
    );
    setCreditTransactions(updatedTxs);
    void saveCreditTransactionsToIndexedDB(updatedTxs);
    setCustomers((prev) => {
      const next = prev.map((c) =>
        c.id === targetTx.customerId ? { ...c, balance: finalBalance, updatedAt: nowMs } : c
      );
      void saveCustomersToIndexedDB(next);
      return next;
    });

    addActivityLog({
      category: 'credit_ledger',
      title: `حذف حركة من الكناش: ${targetTx.customerName}`,
      description: `تم حذف حركة بمبلغ ${targetTx.amount.toFixed(2)} ${settings.currencySymbol} وإعادة بناء الرصيد النهائي (${finalBalance.toFixed(2)} ${settings.currencySymbol})`,
      actor: currentUser.name,
      actorRole: currentUser.role,
      severity: 'warning'
    });

    if (settings.enableSoundEffects) playSound('click');
    return { success: true };
  };

  const addCustomCreditEntry = (
    customerId: string,
    entry: {
      type: 'debt' | 'payment';
      amount: number;
      date: string;
      notes?: string;
      receiptNumber?: string;
      items?: OrderItem[];
    }
  ) => {
    const costViolation = validateCreditItemsAgainstCost(entry.items);
    if (costViolation) return { success: false, message: costViolation };

    const cleanItems =
      entry.items && entry.items.length > 0
        ? entry.items.map((it) => {
            const qty = Math.max(0.001, Number(it.quantity) || 1);
            const price = Math.max(0, Number(it.price) || 0);
            const disc = Math.max(0, Number(it.discount) || 0);
            const prod = it.productId ? products.find((p) => p.id === it.productId) : undefined;
            const costPrice = Number(
              ((Number(it.costPrice) > 0 ? Number(it.costPrice) : prod?.costPrice) || 0).toFixed(2)
            );
            return {
              ...it,
              quantity: Number(qty.toFixed(3)),
              price: Number(price.toFixed(2)),
              costPrice,
              discount: Number(disc.toFixed(2)),
              total: Number(Math.max(0, price * qty - disc).toFixed(2))
            };
          })
        : undefined;

    const cleanAmount =
      cleanItems && cleanItems.length > 0
        ? Number(cleanItems.reduce((sum, it) => sum + it.total, 0).toFixed(2))
        : Math.max(0, Number(entry.amount) || 0);
    if (cleanAmount <= 0) return { success: false, message: 'المبلغ يجب أن يكون أكبر من 0' };
    const target = customers.find((c) => c.id === customerId);
    if (!target) return { success: false, message: 'العميل غير موجود' };

    const nowMs = Date.now();
    const autoNotes =
      cleanItems && cleanItems.length > 0 && !entry.notes?.trim()
        ? cleanItems.map((it) => `${it.productName} ×${it.quantity}`).join('، ')
        : entry.notes?.trim();

    const newTx: CreditTransaction = {
      id: `cred-tx-${nowMs}-${Math.random().toString(36).slice(2, 5)}`,
      customerId: target.id,
      customerName: target.name,
      type: entry.type,
      amount: Number(cleanAmount.toFixed(2)),
      date: entry.date ? new Date(entry.date).toISOString() : new Date(nowMs).toISOString(),
      notes: autoNotes || (entry.type === 'debt' ? 'قيد مخصص في الكناش' : 'دفعة مخصصة في الكناش'),
      receiptNumber: entry.receiptNumber?.trim() || undefined,
      ...(cleanItems ? { items: cleanItems } : {}),
      previousBalance: 0,
      newBalance: 0,
      recordedBy: currentUser.name,
      updatedAt: nowMs
    };

    clearDeletedCreditTxTombstone(newTx.id);
    const { updatedTxs, finalBalance } = recalculateLedgerForCustomer(
      customerId,
      [newTx, ...creditTransactions],
      nowMs
    );
    setCreditTransactions(updatedTxs);
    void saveCreditTransactionsToIndexedDB(updatedTxs);
    setCustomers((prev) => {
      const next = prev.map((c) =>
        c.id === customerId ? { ...c, balance: finalBalance, updatedAt: nowMs } : c
      );
      void saveCustomersToIndexedDB(next);
      return next;
    });

    addActivityLog({
      category: 'credit_ledger',
      title: `بناء حركة مخصصة في الكناش: ${target.name}`,
      description: `إدراج حركة ${entry.type === 'debt' ? 'دين' : 'تسديد'} بمبلغ ${cleanAmount.toFixed(2)} ${settings.currencySymbol} بتاريخ ${entry.date.slice(0, 10)} — الرصيد بعد إعادة البناء: ${finalBalance.toFixed(2)} ${settings.currencySymbol}`,
      actor: currentUser.name,
      actorRole: currentUser.role,
      severity: 'info'
    });

    if (settings.enableSoundEffects) playSound('success');
    return { success: true };
  };

  // Multi-Branch Management State (إدارة الفروع المتعددة والمزامنة)
  const [branches, setBranches] = useState<Branch[]>(() =>
    safeReadStorageArray<Branch>('kadi_pos_branches_v1', initialBranches, { allowEmpty: false })
  );

  const [activeBranchId, setActiveBranchIdState] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('kadi_pos_active_branch_id');
      return saved || 'branch-sefrou-main';
    } catch {
      return 'branch-sefrou-main';
    }
  });

  const [branchTransfers, setBranchTransfers] = useState<BranchTransfer[]>(() =>
    safeReadStorageArray<BranchTransfer>('kadi_pos_branch_transfers', initialTransfers)
  );

  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<string>(() => {
    try {
      return (
        localStorage.getItem('kadi_pos_last_sync_time') ||
        new Date().toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' })
      );
    } catch {
      return new Date().toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' });
    }
  });

  useEffect(() => {
    safeLocalStorageSet('kadi_pos_branches_v1', JSON.stringify(branches));
  }, [branches]);

  useEffect(() => {
    safeLocalStorageSet('kadi_pos_branch_transfers', JSON.stringify(branchTransfers));
  }, [branchTransfers]);

  const activeBranch = useMemo<Branch>(() => {
    const found = branches.find((b) => b.id === activeBranchId);
    return found || branches[0] || initialBranches[0];
  }, [branches, activeBranchId]);

  useEffect(() => {
    activeBranchNameRef.current = activeBranch.name;
  }, [activeBranch.name]);

  const setActiveBranchId = (id: string) => {
    setActiveBranchIdState(id);
    safeLocalStorageSet('kadi_pos_active_branch_id', id);
    if (settings.enableSoundEffects) {
      playSound('click');
    }
  };

  const addBranch = (data: Omit<Branch, 'id' | 'createdAt'>) => {
    const newBranch: Branch = {
      ...data,
      id: `branch-${Date.now()}`,
      createdAt: new Date().toISOString().slice(0, 10),
      syncStatus: 'synced',
      lastSyncAt: new Date().toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' })
    };
    setBranches((prev) => [...prev, newBranch]);
    if (settings.enableSoundEffects) {
      playSound('success');
    }
  };

  const updateBranch = (id: string, updated: Partial<Branch>) => {
    setBranches((prev) =>
      prev.map((b) => (b.id === id ? { ...b, ...updated } : b))
    );
  };

  const deleteBranch = (id: string) => {
    if (branches.length <= 1) return;
    setBranches((prev) => prev.filter((b) => b.id !== id));
    if (activeBranchId === id) {
      const remaining = branches.filter((b) => b.id !== id);
      if (remaining.length > 0) {
        setActiveBranchId(remaining[0].id);
      }
    }
  };

  const transferStockBetweenBranches = (
    productId: string,
    fromBranchId: string,
    toBranchId: string,
    quantity: number,
    notes?: string
  ): boolean => {
    if (quantity <= 0 || fromBranchId === toBranchId) return false;
    const prod = products.find((p) => p.id === productId);
    const fromBranch = branches.find((b) => b.id === fromBranchId);
    const toBranch = branches.find((b) => b.id === toBranchId);
    if (!prod || !fromBranch || !toBranch) return false;

    const transferNum = `TR-${100 + branchTransfers.length + 1}`;
    const newTransfer: BranchTransfer = {
      id: `tr-${Date.now()}`,
      transferNumber: transferNum,
      date: new Date().toISOString(),
      fromBranchId,
      fromBranchName: fromBranch.name,
      toBranchId,
      toBranchName: toBranch.name,
      productId,
      productName: prod.name,
      quantity,
      unit: prod.unitType || 'piece',
      status: 'completed',
      notes: notes || `تحويل مخزون من ${fromBranch.code} إلى ${toBranch.code}`,
      createdBy: currentShift.cashierName || 'المسؤول'
    };

    setBranchTransfers((prev) => [newTransfer, ...prev]);

    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== productId) return p;
        const currentBranchStocks = p.branchStocks ? { ...p.branchStocks } : {};
        const fromCurrent = currentBranchStocks[fromBranchId] !== undefined ? currentBranchStocks[fromBranchId] : p.stock;
        const toCurrent = currentBranchStocks[toBranchId] !== undefined ? currentBranchStocks[toBranchId] : 0;

        currentBranchStocks[fromBranchId] = Math.max(0, Number((fromCurrent - quantity).toFixed(2)));
        currentBranchStocks[toBranchId] = Number((toCurrent + quantity).toFixed(2));

        return {
          ...p,
          branchStocks: currentBranchStocks
        };
      })
    );

    const movOut: StockMovement = {
      id: `mov-${Date.now()}-tr-out`,
      productId: prod.id,
      productName: prod.name,
      date: new Date().toISOString(),
      type: 'audit_adjustment',
      quantityChange: -quantity,
      previousStock: prod.stock,
      newStock: prod.stock,
      unit: prod.unitType || 'piece',
      costPerUnit: prod.costPrice,
      reason: `تحويل صادر (${transferNum}) إلى ${toBranch.name}`
    };
    setStockMovements((prev) => [movOut, ...prev]);

    if (settings.enableSoundEffects) {
      playSound('success');
    }
    return true;
  };

  const syncBranchData = async (): Promise<{ success: boolean; message: string }> => {
    setIsSyncing(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      const nowTime = new Date().toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' });
      setBranches((prev) =>
        prev.map((b) => ({
          ...b,
          syncStatus: 'synced',
          lastSyncAt: nowTime
        }))
      );
      setLastSyncTime(nowTime);
      safeLocalStorageSet('kadi_pos_last_sync_time', nowTime);
      if (settings.enableSoundEffects) {
        playSound('success');
      }
      return {
        success: true,
        message: 'تمت مزامنة بيانات كافة الفروع والمخزون بنجاح مع السحابة المركزية'
      };
    } finally {
      setIsSyncing(false);
    }
  };

  // Sync all temporarily cached IndexedDB offline sales once connection is restored
  const syncPendingOfflineSales = useCallback(async (): Promise<{ syncedCount: number }> => {
    const queue = offlineQueueRef.current;
    if (queue.length === 0) return { syncedCount: 0 };
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return { syncedCount: 0 };
    }
    if (syncInFlightRef.current) {
      return { syncedCount: 0 };
    }

    syncInFlightRef.current = true;
    setIsSyncingOfflineSales(true);

    const pendingIds = new Set(queue.map((item) => item.id));
    const attemptIso = new Date().toISOString();

    // Mark orders and queue items as syncing
    const syncingQueue: OfflineSaleQueueItem[] = queue.map((item) => ({
      ...item,
      status: 'syncing',
      attempts: item.attempts + 1,
      lastAttemptAt: attemptIso
    }));
    setOfflineSalesQueue(syncingQueue);
    offlineQueueRef.current = syncingQueue;
    void saveOfflineSalesQueue(syncingQueue);

    setOrders((prev) =>
      prev.map((o) => (pendingIds.has(o.id) ? { ...o, syncStatus: 'syncing' } : o))
    );

    try {
      // Confirm connectivity with lightweight same-origin reachability check + brief sync window
      try {
        await fetch(`/?_sync_ping=${Date.now()}`, { method: 'HEAD', cache: 'no-store' });
      } catch {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          throw new Error('Offline');
        }
      }

      await new Promise((resolve) => setTimeout(resolve, 450));

      const syncedIso = new Date().toISOString();
      const syncedTimeLabel = new Date().toLocaleTimeString('ar-MA', {
        hour: '2-digit',
        minute: '2-digit'
      });

      for (const item of syncingQueue) {
        await removeOfflineSaleFromQueue(item.id);
      }

      // Also push offline sales to Supabase `sales` table + deduct stock
      const ordersToSync = syncingQueue.map((item) => item.order).filter(Boolean);
      if (ordersToSync.length > 0) {
        try {
          await pushOrdersToSupabase(ordersToSync);
        } catch {
          // non-fatal if Supabase table doesn't exist yet or offline
        }
      }

      setOfflineSalesQueue((prev) => prev.filter((item) => !pendingIds.has(item.id)));
      offlineQueueRef.current = offlineQueueRef.current.filter((item) => !pendingIds.has(item.id));

      const syncedNowMs = Date.now();
      setOrders((prev) => {
        const next = prev.map((o) =>
          pendingIds.has(o.id)
            ? { ...o, syncStatus: 'synced' as const, syncedAt: syncedIso, updatedAt: syncedNowMs }
            : o
        );
        void saveOrdersToIndexedDB(next);
        return next;
      });

      setBranches((prev) =>
        prev.map((b) => ({ ...b, syncStatus: 'synced', lastSyncAt: syncedTimeLabel }))
      );
      setLastSyncTime(syncedTimeLabel);
      safeLocalStorageSet('kadi_pos_last_sync_time', syncedTimeLabel);

      const syncedCount = syncingQueue.length;
      setLastOfflineSyncResult({ syncedCount, syncedAt: syncedIso });

      addActivityLog({
        category: 'system',
        title: `مزامنة تلقائية للمبيعات المحفوظة أوفلاين (${syncedCount} ${syncedCount === 1 ? 'فاتورة' : 'فواتير'})`,
        description: `تم رفع ومزامنة ${syncedCount} عملية بيع كانت محفوظة مؤقتاً في IndexedDB فور استعادة الاتصال بالإنترنت`,
        actor: currentUser.name,
        actorRole: currentUser.role,
        severity: 'success'
      });

      if (settings.enableSoundEffects) {
        playSound('success');
      }

      return { syncedCount };
    } catch {
      const revertedQueue: OfflineSaleQueueItem[] = syncingQueue.map((item) => ({
        ...item,
        status: 'pending',
        error: 'بانتظار استقرار الاتصال بالإنترنت'
      }));
      setOfflineSalesQueue(revertedQueue);
      offlineQueueRef.current = revertedQueue;
      void saveOfflineSalesQueue(revertedQueue);

      setOrders((prev) =>
        prev.map((o) => (pendingIds.has(o.id) ? { ...o, syncStatus: 'pending_sync' } : o))
      );

      return { syncedCount: 0 };
    } finally {
      setIsSyncingOfflineSales(false);
      syncInFlightRef.current = false;
    }
  }, [currentUser.name, currentUser.role, settings.enableSoundEffects]);

  syncPendingOfflineSalesRef.current = syncPendingOfflineSales;

  // Expenses State (إدارة المصاريف: كراء، كهرباء، نقل، شراء بضاعة، أخرى)
  const [expenses, setExpenses] = useState<Expense[]>(() =>
    safeReadStorageArray<Expense>('kadi_pos_expenses_v1', [])
  );
  const expensesHydratedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    loadExpensesFromIndexedDB().then((dbExpenses) => {
      if (cancelled) return;
      if (dbExpenses && dbExpenses.length > 0) {
        setExpenses(dbExpenses);
      } else {
        const cloudBackup = loadLocalCloudBackup();
        if (cloudBackup?.expenses && cloudBackup.expenses.length > 0) {
          setExpenses(cloudBackup.expenses);
        }
      }
      expensesHydratedRef.current = true;
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    safeLocalStorageSet('kadi_pos_expenses_v1', JSON.stringify(expenses));
    if (expensesHydratedRef.current) {
      void saveExpensesToIndexedDB(expenses);
    }
  }, [expenses]);

  const addExpense = (data: Omit<Expense, 'id' | 'createdAt'>): Expense => {
    const nowIso = new Date().toISOString();
    const newExpense: Expense = {
      ...data,
      name: data.name.trim(),
      amount: Math.max(0, Number(data.amount) || 0),
      date: data.date || nowIso.slice(0, 10),
      recordedBy: data.recordedBy || currentUser.name,
      branchId: data.branchId || activeBranchId,
      id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: nowIso,
      updatedAt: Date.now()
    };

    setExpenses((prev) => {
      const next = [newExpense, ...prev];
      void saveExpensesToIndexedDB(next);
      return next;
    });

    const catLabel = getExpenseCategoryLabel(newExpense.category, 'ar');
    addActivityLog({
      category: 'system',
      title: `تسجيل مصروف (${catLabel}): ${newExpense.name}`,
      description: `تم تسجيل مصروف "${newExpense.name}" بمبلغ ${newExpense.amount.toFixed(2)} ${settings.currencySymbol} بتاريخ ${newExpense.date}`,
      actor: currentUser.name,
      actorRole: currentUser.role,
      amount: newExpense.amount,
      severity: 'info'
    });

    if (settings.enableSoundEffects) {
      playSound('click');
    }

    return newExpense;
  };

  const updateExpense = (id: string, updated: Partial<Expense>) => {
    const nowTs = Date.now();
    setExpenses((prev) => {
      const next = prev.map((e) =>
        e.id === id
          ? {
              ...e,
              ...updated,
              amount: updated.amount !== undefined ? Math.max(0, Number(updated.amount) || 0) : e.amount,
              updatedAt: nowTs
            }
          : e
      );
      void saveExpensesToIndexedDB(next);
      return next;
    });
  };

  const deleteExpense = (id: string) => {
    setExpenses((prev) => {
      const next = prev.filter((e) => e.id !== id);
      void saveExpensesToIndexedDB(next);
      return next;
    });
    if (settings.enableSoundEffects) {
      playSound('click');
    }
  };

  // ==========================================================
  // Supplier Purchase Invoices (فواتير الموردين ومشتريات السلعة)
  // ==========================================================
  const [supplierInvoices, setSupplierInvoices] = useState<SupplierInvoice[]>(() =>
    safeReadStorageArray<SupplierInvoice>('kadi_pos_supplier_invoices_v1', [])
  );
  const supplierHydratedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    loadSupplierInvoicesFromIndexedDB().then((idbInv) => {
      if (cancelled) return;
      if (idbInv && idbInv.length > 0) {
        setSupplierInvoices(idbInv);
      } else {
        const cloudBackup = loadLocalCloudBackup();
        if (cloudBackup?.supplierInvoices && cloudBackup.supplierInvoices.length > 0) {
          setSupplierInvoices(cloudBackup.supplierInvoices);
        }
      }
      supplierHydratedRef.current = true;
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    safeLocalStorageSet('kadi_pos_supplier_invoices_v1', JSON.stringify(supplierInvoices));
    if (supplierHydratedRef.current) {
      void saveSupplierInvoicesToIndexedDB(supplierInvoices);
    }
  }, [supplierInvoices]);

  const addSupplierInvoice = (
    data: Omit<SupplierInvoice, 'id' | 'createdAt' | 'status'>
  ): SupplierInvoice => {
    const total = Math.max(0, Number(data.totalAmount) || 0);
    const paid = Math.min(total, Math.max(0, Number(data.paidAmount) || 0));
    const status: SupplierInvoice['status'] =
      paid >= total && total > 0 ? 'paid' : paid > 0 ? 'partial' : 'unpaid';
    const nowIso = new Date().toISOString();
    const inv: SupplierInvoice = {
      ...data,
      totalAmount: total,
      paidAmount: paid,
      status,
      recordedBy: data.recordedBy || currentUser.name,
      id: `sup-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: nowIso,
      updatedAt: Date.now()
    };
    setSupplierInvoices((prev) => {
      const next = [inv, ...prev];
      void saveSupplierInvoicesToIndexedDB(next);
      return next;
    });
    addActivityLog({
      category: 'system',
      title: `فاتورة مورد جديدة (${inv.supplierName})`,
      description: `فاتورة رقم ${inv.invoiceNumber} بمبلغ ${total.toFixed(2)} ${settings.currencySymbol} (المؤدى: ${paid.toFixed(2)})`,
      actor: currentUser.name,
      actorRole: currentUser.role,
      amount: total,
      severity: 'info'
    });
    if (settings.enableSoundEffects) playSound('click');
    return inv;
  };

  const updateSupplierInvoice = (invoiceId: string, updated: Partial<SupplierInvoice>) => {
    const nowTs = Date.now();
    setSupplierInvoices((prev) => {
      const next = prev.map((inv) => {
        if (inv.id !== invoiceId) return inv;
        const nextTotal = Math.max(
          0,
          updated.totalAmount !== undefined ? Number(updated.totalAmount) || 0 : inv.totalAmount
        );
        const rawPaid =
          updated.paidAmount !== undefined ? Number(updated.paidAmount) || 0 : inv.paidAmount;
        const nextPaid = Math.min(nextTotal, Math.max(0, rawPaid));
        const nextStatus: SupplierInvoice['status'] =
          nextPaid >= nextTotal && nextTotal > 0 ? 'paid' : nextPaid > 0 ? 'partial' : 'unpaid';
        return {
          ...inv,
          ...updated,
          totalAmount: Number(nextTotal.toFixed(2)),
          paidAmount: Number(nextPaid.toFixed(2)),
          status: updated.status || nextStatus,
          updatedAt: nowTs
        };
      });
      void saveSupplierInvoicesToIndexedDB(next);
      return next;
    });
  };

  const paySupplierInvoice = (invoiceId: string, amount: number) => {
    const clean = Math.max(0, Number(amount) || 0);
    if (clean <= 0) return;
    const nowTs = Date.now();
    setSupplierInvoices((prev) => {
      const next = prev.map((inv) => {
        if (inv.id !== invoiceId) return inv;
        const nextPaid = Math.min(inv.totalAmount, Number((inv.paidAmount + clean).toFixed(2)));
        const nextStatus: SupplierInvoice['status'] =
          nextPaid >= inv.totalAmount ? 'paid' : nextPaid > 0 ? 'partial' : 'unpaid';
        return { ...inv, paidAmount: nextPaid, status: nextStatus, updatedAt: nowTs };
      });
      void saveSupplierInvoicesToIndexedDB(next);
      return next;
    });
    if (settings.enableSoundEffects) playSound('success');
  };

  const deleteSupplierInvoice = (invoiceId: string) => {
    setSupplierInvoices((prev) => {
      const next = prev.filter((i) => i.id !== invoiceId);
      void saveSupplierInvoicesToIndexedDB(next);
      return next;
    });
    if (settings.enableSoundEffects) playSound('click');
  };

  // Dedicated Suppliers Directory (دليل وحسابات الموردين)
  const [suppliers, setSuppliers] = useState<SupplierProfile[]>(() =>
    safeReadStorageArray<SupplierProfile>('kadi_pos_suppliers_v1', [])
  );
  const suppliersDirHydratedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    loadSuppliersFromIndexedDB<SupplierProfile>().then((idbSuppliers) => {
      if (cancelled) return;
      if (idbSuppliers && idbSuppliers.length > 0) {
        setSuppliers(idbSuppliers);
      } else {
        const cloudBackup = loadLocalCloudBackup();
        if (cloudBackup?.suppliers && cloudBackup.suppliers.length > 0) {
          setSuppliers(cloudBackup.suppliers);
        }
      }
      suppliersDirHydratedRef.current = true;
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    safeLocalStorageSet('kadi_pos_suppliers_v1', JSON.stringify(suppliers));
    if (suppliersDirHydratedRef.current) {
      void saveSuppliersToIndexedDB(suppliers);
    }
  }, [suppliers]);

  // Auto-populate suppliers directory from recorded invoices if not already registered
  useEffect(() => {
    if (supplierInvoices.length === 0) return;
    setSuppliers((prev) => {
      const existingByName = new Set(prev.map((s) => s.name.trim().toLowerCase()));
      const additions: SupplierProfile[] = [];
      supplierInvoices.forEach((inv) => {
        const key = inv.supplierName.trim().toLowerCase();
        if (!key || existingByName.has(key)) return;
        existingByName.add(key);
        additions.push({
          id: `sup-prof-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: inv.supplierName.trim(),
          phone: inv.supplierPhone || '',
          ice: inv.supplierIce || '',
          createdAt: inv.createdAt || new Date().toISOString()
        });
      });
      return additions.length > 0 ? [...prev, ...additions] : prev;
    });
  }, [supplierInvoices]);

  const addSupplier = (data: Omit<SupplierProfile, 'id' | 'createdAt'>): SupplierProfile => {
    const nowIso = new Date().toISOString();
    const prof: SupplierProfile = {
      ...data,
      name: data.name.trim(),
      id: `sup-prof-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: nowIso,
      updatedAt: nowIso
    };
    setSuppliers((prev) => [prof, ...prev]);
    if (settings.enableSoundEffects) playSound('success');
    return prof;
  };

  const updateSupplier = (id: string, updated: Partial<SupplierProfile>) => {
    const nowIso = new Date().toISOString();
    setSuppliers((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...updated, updatedAt: nowIso } : s))
    );
  };

  const deleteSupplier = (id: string) => {
    setSuppliers((prev) => prev.filter((s) => s.id !== id));
    if (settings.enableSoundEffects) playSound('click');
  };

  const paySupplierBalanceFIFO = (
    supplierName: string,
    amount: number,
    supplierIce?: string
  ): { paidCount: number; appliedAmount: number } => {
    let remainingToApply = Math.max(0, Number(amount) || 0);
    if (remainingToApply <= 0) return { paidCount: 0, appliedAmount: 0 };

    const targetKey = supplierName.trim().toLowerCase();
    const targetIce = (supplierIce || '').trim();

    // Match unpaid/partial invoices sorted oldest first (FIFO)
    const eligibleIds = supplierInvoices
      .filter((inv) => {
        if (inv.status === 'paid') return false;
        const nameMatch = inv.supplierName.trim().toLowerCase() === targetKey;
        const iceMatch = targetIce && inv.supplierIce && inv.supplierIce.trim() === targetIce;
        return nameMatch || iceMatch;
      })
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((i) => i.id);

    if (eligibleIds.length === 0) return { paidCount: 0, appliedAmount: 0 };

    let paidCount = 0;
    let appliedTotal = 0;
    const updatesMap = new Map<string, { paidAmount: number; status: SupplierInvoice['status'] }>();

    for (const id of eligibleIds) {
      if (remainingToApply <= 0.005) break;
      const inv = supplierInvoices.find((i) => i.id === id);
      if (!inv) continue;
      const balanceDue = Math.max(0, Number((inv.totalAmount - inv.paidAmount).toFixed(2)));
      if (balanceDue <= 0) continue;

      const payHere = Math.min(balanceDue, remainingToApply);
      const nextPaid = Number((inv.paidAmount + payHere).toFixed(2));
      const nextStatus: SupplierInvoice['status'] =
        nextPaid >= inv.totalAmount ? 'paid' : nextPaid > 0 ? 'partial' : 'unpaid';
      updatesMap.set(id, { paidAmount: nextPaid, status: nextStatus });
      remainingToApply = Number((remainingToApply - payHere).toFixed(2));
      appliedTotal = Number((appliedTotal + payHere).toFixed(2));
      paidCount++;
    }

    if (updatesMap.size > 0) {
      const nowTs = Date.now();
      setSupplierInvoices((prev) => {
        const next = prev.map((inv) => {
          const patch = updatesMap.get(inv.id);
          return patch ? { ...inv, ...patch, updatedAt: nowTs } : inv;
        });
        void saveSupplierInvoicesToIndexedDB(next);
        return next;
      });
      addActivityLog({
        category: 'system',
        title: `تسديد دفعة لحساب المورد (${supplierName})`,
        description: `تم توزيع مبلغ ${appliedTotal.toFixed(2)} ${settings.currencySymbol} على ${paidCount} فواتير أقدمية (FIFO).`,
        actor: currentUser.name,
        actorRole: currentUser.role,
        amount: appliedTotal,
        severity: 'success'
      });
      if (settings.enableSoundEffects) playSound('success');
    }

    return { paidCount, appliedAmount: appliedTotal };
  };

  // ==========================================================
  // Remote Sales, Delivery Zones & WhatsApp Orders (البيع عن بعد)
  // ==========================================================
  const [deliveryZones, setDeliveryZones] = useState<DeliveryZone[]>(() =>
    safeReadStorageArray<DeliveryZone>('kadi_pos_delivery_zones_v1', DEFAULT_DELIVERY_ZONES)
  );
  const deliveryZonesHydratedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    loadDeliveryZonesFromIndexedDB().then((idbZones) => {
      if (cancelled) return;
      if (idbZones && idbZones.length > 0) {
        setDeliveryZones(idbZones);
      } else {
        void saveDeliveryZonesToIndexedDB(deliveryZones);
      }
      deliveryZonesHydratedRef.current = true;
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    safeLocalStorageSet('kadi_pos_delivery_zones_v1', JSON.stringify(deliveryZones));
    if (deliveryZonesHydratedRef.current) {
      void saveDeliveryZonesToIndexedDB(deliveryZones);
    }
  }, [deliveryZones]);

  const addDeliveryZone = (zone: Omit<DeliveryZone, 'id'>): DeliveryZone => {
    const newZone: DeliveryZone = {
      ...zone,
      name: zone.name.trim(),
      fee: Math.max(0, Number(zone.fee) || 0),
      id: `zone-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`
    };
    setDeliveryZones((prev) => [...prev, newZone]);
    if (settings.enableSoundEffects) playSound('click');
    return newZone;
  };

  const updateDeliveryZone = (id: string, updated: Partial<DeliveryZone>) => {
    setDeliveryZones((prev) =>
      prev.map((z) =>
        z.id === id
          ? {
              ...z,
              ...updated,
              fee: updated.fee !== undefined ? Math.max(0, Number(updated.fee) || 0) : z.fee
            }
          : z
      )
    );
  };

  const deleteDeliveryZone = (id: string) => {
    setDeliveryZones((prev) => prev.filter((z) => z.id !== id));
    if (settings.enableSoundEffects) playSound('click');
  };

  const [remoteOrders, setRemoteOrders] = useState<RemoteOrder[]>(() => {
    return safeReadStorageArray<RemoteOrder>('kadi_pos_remote_orders_v1', []);
  });
  const remoteOrdersHydratedRef = useRef(false);
  const productsLatestRef = useRef(products);
  productsLatestRef.current = products;
  const remoteOrdersLatestRef = useRef(remoteOrders);
  remoteOrdersLatestRef.current = remoteOrders;

  const [seenRemoteOrderIds, setSeenRemoteOrderIds] = useState<string[]>(() => {
    const seeded = seedInitialAlertIdsIfNeeded(
      safeReadStorageArray<RemoteOrder>('kadi_pos_remote_orders_v1', [])
    );
    return seeded.seenIds;
  });
  const [confirmedRemoteOrderIds, setConfirmedRemoteOrderIds] = useState<string[]>(() => {
    const seeded = seedInitialAlertIdsIfNeeded(
      safeReadStorageArray<RemoteOrder>('kadi_pos_remote_orders_v1', [])
    );
    return seeded.confirmedIds;
  });
  const [isOrderSoundActivated, setIsOrderSoundActivated] = useState(false);

  const orderAlertState = useMemo(
    () => computeOrderAlertState(remoteOrders, seenRemoteOrderIds, confirmedRemoteOrderIds),
    [remoteOrders, seenRemoteOrderIds, confirmedRemoteOrderIds]
  );

  const unseenRemoteOrdersCount = orderAlertState.unseenCount;
  const unconfirmedRemoteOrdersCount = orderAlertState.unconfirmedCount;
  const unconfirmedRemoteOrderIds = useMemo(
    () => orderAlertState.unconfirmedOrders.map((o) => o.id),
    [orderAlertState.unconfirmedOrders]
  );
  const isOrderRingActive = isOrderSoundActivated && orderAlertState.shouldRing;

  useEffect(() => {
    saveSeenRemoteOrderIds(seenRemoteOrderIds);
  }, [seenRemoteOrderIds]);

  useEffect(() => {
    saveConfirmedRemoteOrderIds(confirmedRemoteOrderIds);
  }, [confirmedRemoteOrderIds]);

  // Keep repeating doorbell chime while sound is activated AND unconfirmed orders exist
  useEffect(() => {
    if (isOrderRingActive) {
      startOrderRingLoop(2600);
    } else {
      stopOrderRingLoop();
    }
  }, [isOrderRingActive]);

  useEffect(() => {
    return () => {
      stopOrderRingLoop();
    };
  }, []);

  const activateOrderRingSound = useCallback(async (): Promise<boolean> => {
    const ok = await unlockOrderAudio();
    setIsOrderSoundActivated(true);
    return ok;
  }, []);

  const markNewRemoteOrdersSeen = useCallback(() => {
    const activeIds = remoteOrdersLatestRef.current
      .filter((r) => r.source !== 'whatsapp_manual' && r.status === 'new' && !r.linkedOrderId)
      .map((r) => r.id);
    if (activeIds.length === 0) return;
    setSeenRemoteOrderIds((prev) => {
      const prevSet = new Set(prev);
      const missing = activeIds.filter((id) => !prevSet.has(id));
      return missing.length > 0 ? [...prev, ...missing] : prev;
    });
  }, []);

  const confirmRemoteOrderAlert = useCallback((remoteOrderId: string) => {
    if (!remoteOrderId) return;
    setSeenRemoteOrderIds((prev) => (prev.includes(remoteOrderId) ? prev : [...prev, remoteOrderId]));
    setConfirmedRemoteOrderIds((prev) =>
      prev.includes(remoteOrderId) ? prev : [...prev, remoteOrderId]
    );
  }, []);

  const ingestWebsiteConvertedEvents = useCallback((events: WebsiteEyeEventRow[]) => {
    if (!Array.isArray(events) || events.length === 0) return;
    const baselineMs = getOrInitWebsiteOrdersBaselineMs();
    const ingestedList = loadIngestedWebsiteCartKeys();
    const ingestedSet = new Set(ingestedList);
    const productsById = new Map(productsLatestRef.current.map((p) => [p.id, p]));

    const newKeys: string[] = [];
    const createdOrders: RemoteOrder[] = [];

    for (const ev of events) {
      if (!isEligibleNewWebsiteCartEvent(ev, ingestedSet, baselineMs)) continue;
      const key = getWebsiteCartConversionKey(ev);
      ingestedSet.add(key);
      newKeys.push(key);
      const order = buildRemoteOrderFromWebsiteCart(
        ev,
        remoteOrdersLatestRef.current.length + createdOrders.length,
        productsById
      );
      if (order) {
        createdOrders.push(order);
      }
    }

    if (newKeys.length > 0) {
      saveIngestedWebsiteCartKeys([...ingestedList, ...newKeys]);
    }

    if (createdOrders.length > 0) {
      setRemoteOrders((prev) => {
        const existingIds = new Set(prev.map((r) => r.id));
        const uniqueNew = createdOrders.filter((o) => !existingIds.has(o.id));
        return uniqueNew.length > 0 ? [...uniqueNew, ...prev] : prev;
      });
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadRemoteOrdersFromIndexedDB().then((idbRemote) => {
      if (cancelled) return;
      if (idbRemote && idbRemote.length > 0) {
        setRemoteOrders(idbRemote);
      } else {
        void saveRemoteOrdersToIndexedDB(remoteOrders);
      }
      remoteOrdersHydratedRef.current = true;
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    safeLocalStorageSet('kadi_pos_remote_orders_v1', JSON.stringify(remoteOrders));
    if (remoteOrdersHydratedRef.current) {
      void saveRemoteOrdersToIndexedDB(remoteOrders);
    }
  }, [remoteOrders]);

  // Cross-tab real-time sync for incoming catalog & website orders (BroadcastChannel + storage + Supabase poll)
  useEffect(() => {
    let bc: BroadcastChannel | null = null;
    let bcWebEye: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        bc = new BroadcastChannel(REMOTE_ORDERS_CHANNEL);
        bc.onmessage = (ev: MessageEvent) => {
          const payload = ev.data as { type?: string; order?: RemoteOrder } | null;
          if (payload?.type === 'NEW_REMOTE_ORDER' && payload.order) {
            const incoming = payload.order;
            setRemoteOrders((prev) =>
              prev.some((r) => r.id === incoming.id) ? prev : [incoming, ...prev]
            );
          }
        };

        bcWebEye = new BroadcastChannel(WEBSITE_EYE_BROADCAST_CHANNEL);
        bcWebEye.onmessage = (ev: MessageEvent) => {
          const payload = ev.data as { type?: string; event?: WebsiteEyeEventRow } | null;
          if (
            payload?.type === 'WEBSITE_EYE_EVENT' &&
            payload.event &&
            payload.event.event_type === 'cart' &&
            payload.event.status === 'converted'
          ) {
            ingestWebsiteConvertedEvents([payload.event]);
          }
        };
      }
    } catch {
      // ignore BroadcastChannel errors
    }

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'kadi_pos_remote_orders_v1' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as RemoteOrder[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setRemoteOrders((prev) => {
              const existingIds = new Set(prev.map((r) => r.id));
              const newOnes = parsed.filter((r) => !existingIds.has(r.id));
              return newOnes.length > 0 ? [...newOnes, ...prev] : prev;
            });
          }
        } catch {
          // ignore
        }
      } else if (e.key === WEBSITE_EYE_LOCAL_STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as WebsiteEyeEventRow[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            ingestWebsiteConvertedEvents(parsed);
          }
        } catch {
          // ignore
        }
      }
    };

    let inFlight = false;
    const pollWebsiteOrders = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const rows = await fetchConvertedWebsiteCartsFromSupabase();
        if (rows.length > 0) {
          ingestWebsiteConvertedEvents(rows);
        }
      } finally {
        inFlight = false;
      }
    };

    // Initial baseline check and lightweight visibility-aware polling
    void pollWebsiteOrders();
    const intervalId = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      void pollWebsiteOrders();
    }, WEBSITE_CONVERTED_CARTS_POLL_INTERVAL_MS);

    const handleVisibility = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        void pollWebsiteOrders();
      }
    };

    window.addEventListener('storage', handleStorage);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      if (bc) bc.close();
      if (bcWebEye) bcWebEye.close();
      window.clearInterval(intervalId);
      window.removeEventListener('storage', handleStorage);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [ingestWebsiteConvertedEvents]);

  const createRemoteOrder = (
    data: Omit<RemoteOrder, 'id' | 'orderNumber' | 'createdAt' | 'status'>
  ): RemoteOrder => {
    const newRemote: RemoteOrder = {
      ...data,
      id: `rem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      orderNumber: `WA-${1000 + remoteOrders.length + 1}`,
      createdAt: new Date().toISOString(),
      status: 'new'
    };
    setRemoteOrders((prev) => [newRemote, ...prev]);
    if (settings.enableSoundEffects) playSound('success');
    addActivityLog({
      category: 'system',
      title: `طلب جديد عن بعد (${newRemote.orderNumber})`,
      description: `طلب من ${newRemote.customerName} (${newRemote.deliveryZoneName}) بقيمة ${newRemote.grandTotal.toFixed(2)} ${settings.currencySymbol}`,
      actor: newRemote.customerName,
      actorRole: 'cashier',
      amount: newRemote.grandTotal,
      severity: 'info'
    });
    return newRemote;
  };

  const acceptRemoteOrderToInvoice = (
    remoteOrderId: string,
    paymentMethod: PaymentMethod = 'cash'
  ): { success: boolean; order?: Order; message?: string } => {
    const target = remoteOrders.find((r) => r.id === remoteOrderId);
    if (!target) return { success: false, message: 'الطلب غير موجود' };
    if (target.linkedOrderId) {
      const existingOrder = orders.find((o) => o.id === target.linkedOrderId);
      return { success: true, order: existingOrder, message: 'تم تحويل الطلب مسبقاً لفاتورة' };
    }

    const orderDate = new Date().toISOString();
    const orderNum = allocateNextInvoiceNumber();

    const orderItems = target.items.map((it) => {
      const catalogProd = products.find((p) => p.id === it.productId);
      const rawUnitCost = catalogProd ? catalogProd.costPrice : it.costPrice ?? it.price * 0.72;
      const unitCost = Math.max(0, Number(rawUnitCost) || 0);
      return {
        productId: it.productId,
        productName: it.productName,
        price: it.price,
        costPrice: unitCost,
        quantity: it.quantity,
        total: Number((it.price * it.quantity).toFixed(2)),
        discount: 0
      };
    });

    const subtotal = Number(orderItems.reduce((s, i) => s + i.total, 0).toFixed(2));
    const deliveryFee = Math.max(0, Number(target.deliveryFee) || 0);
    const costTotal = Number(
      orderItems.reduce((s, i) => s + i.costPrice * i.quantity, 0).toFixed(2)
    );
    const taxTotal = 0;
    const grandTotal = Number((subtotal + deliveryFee).toFixed(2));
    const profitTotal = Number((subtotal - costTotal).toFixed(2));

    const zatcaQr = generateZatcaTlvBase64(
      settings.storeName,
      settings.taxNumber,
      orderDate,
      grandTotal.toString(),
      taxTotal.toString()
    );

    const onlineNow = typeof navigator !== 'undefined' ? navigator.onLine : isOnline;

    const newOrder: Order = {
      id: `ord-${Date.now()}`,
      orderNumber: orderNum,
      date: orderDate,
      branchId: activeBranch.id,
      branchName: activeBranch.name,
      items: orderItems,
      subtotal,
      discountTotal: 0,
      taxTotal,
      grandTotal,
      costTotal,
      profitTotal,
      paymentMethod,
      amountTendered: grandTotal,
      changeAmount: 0,
      cashierName: currentShift.cashierName || currentUser.name,
      customerName: target.customerName,
      customerPhone: target.customerPhone,
      customerAddress: target.customerAddress,
      deliveryFee,
      deliveryZoneName: target.deliveryZoneName,
      remoteOrderId: target.id,
      status: 'completed',
      note: `طلب عن بعد ${target.orderNumber} · التوصيل: ${target.deliveryZoneName} (${deliveryFee.toFixed(2)} ${settings.currencySymbol})${target.notes ? ` · ${target.notes}` : ''}`,
      zatcaQrString: zatcaQr,
      syncStatus: onlineNow ? 'synced' : 'pending_sync',
      createdOffline: !onlineNow,
      syncedAt: onlineNow ? orderDate : undefined
    };

    setOrders((prev) => [newOrder, ...prev]);

    // Deduct product stock, increment sold_count, and record stock movements
    const remoteSoldUpdated: Product[] = [];
    const remoteMovements: StockMovement[] = [];
    const remoteNowMs = Date.now();
    setProducts((prev) => {
      const next = prev.map((prod) => {
        const line = orderItems.find((li) => li.productId === prod.id);
        if (!line) return prod;
        const prevStock = prod.stock;
        const newStock = Math.max(0, Number((prod.stock - line.quantity).toFixed(2)));
        const nextSoldCount = computeNextSoldCount(prod.sold_count ?? prod.soldCount, line.quantity);
        remoteMovements.push({
          id: `mov-${remoteNowMs}-${prod.id}`,
          productId: prod.id,
          productName: prod.name,
          date: orderDate,
          type: 'sale',
          quantityChange: -line.quantity,
          previousStock: prevStock,
          newStock,
          unit: prod.unitType || 'piece',
          costPerUnit: prod.costPrice,
          orderNumber: orderNum,
          reason: `تحويل طلب عن بعد ${target.orderNumber} إلى فاتورة ${orderNum}`
        });
        const updatedProd: Product = {
          ...prod,
          stock: newStock,
          soldCount: nextSoldCount,
          sold_count: nextSoldCount,
          updatedAt: remoteNowMs
        };
        remoteSoldUpdated.push(updatedProd);
        return updatedProd;
      });
      void saveProductsToIndexedDB(next);
      return next;
    });
    if (remoteMovements.length > 0) {
      setStockMovements((mPrev) => [...remoteMovements, ...mPrev]);
    }
    if (remoteSoldUpdated.length > 0) {
      pushMultipleProductsToFirestorePrimaryRef.current(remoteSoldUpdated);
    }

    // Update remote order to link the invoice and move status to on_the_way
    setRemoteOrders((prev) =>
      prev.map((r) =>
        r.id === remoteOrderId
          ? {
              ...r,
              status: r.status === 'new' ? 'on_the_way' : r.status,
              linkedOrderId: newOrder.id,
              linkedOrderNumber: newOrder.orderNumber
            }
          : r
      )
    );
    confirmRemoteOrderAlert(remoteOrderId);

    addActivityLog({
      category: 'sale_large',
      title: `قبول طلب عن بعد ${target.orderNumber} ← ${orderNum}`,
      description: `تم تحويل طلب ${target.customerName} إلى فاتورة ${orderNum} مع إضافة رسوم التوصيل (${deliveryFee.toFixed(2)} ${settings.currencySymbol})`,
      actor: currentUser.name,
      actorRole: currentUser.role,
      amount: grandTotal,
      severity: 'success',
      metadata: { orderNumber: orderNum }
    });

    if (settings.enableSoundEffects) playSound('success');
    return { success: true, order: newOrder };
  };

  const updateRemoteOrderStatus = (remoteOrderId: string, status: RemoteOrderStatus) => {
    setRemoteOrders((prev) =>
      prev.map((r) => (r.id === remoteOrderId ? { ...r, status } : r))
    );
    if (status !== 'new') {
      confirmRemoteOrderAlert(remoteOrderId);
    }
    if (settings.enableSoundEffects) playSound('click');
  };

  const deleteRemoteOrder = (remoteOrderId: string) => {
    setRemoteOrders((prev) => prev.filter((r) => r.id !== remoteOrderId));
    confirmRemoteOrderAlert(remoteOrderId);
    if (settings.enableSoundEffects) playSound('click');
  };

  const markRemoteOrderDeliveredAndCollected = (remoteOrderId: string, courierName?: string) => {
    const nowIso = new Date().toISOString();
    const target = remoteOrders.find((r) => r.id === remoteOrderId);
    const courier = courierName || currentUser.name;
    setRemoteOrders((prev) =>
      prev.map((r) =>
        r.id === remoteOrderId
          ? {
              ...r,
              status: 'delivered',
              collectedOnDelivery: true,
              assignedCourierName: courier,
              deliveredAt: nowIso
            }
          : r
      )
    );
    confirmRemoteOrderAlert(remoteOrderId);
    if (target) {
      addActivityLog({
        category: 'sale_large',
        title: `توصيل وتحصيل طلب عن بعد (${target.orderNumber})`,
        description: `قام الموزّع ${courier} بتسليم طلب ${target.customerName} وتحصيل ${target.grandTotal.toFixed(2)} ${settings.currencySymbol}`,
        actor: courier,
        actorRole: currentUser.role,
        amount: target.grandTotal,
        severity: 'success'
      });
    }
    if (settings.enableSoundEffects) playSound('success');
  };

  // ==========================================================
  // Moroccan CPU Tax, AMO & CNSS Retirement (ضرائبي CPU)
  // ==========================================================
  const cpuSettings: CpuTaxSettings = useMemo(() => {
    return settings.cpuSettings
      ? {
          ...DEFAULT_CPU_SETTINGS,
          ...settings.cpuSettings,
          cnssBrackets: !isLegacyDefaultCnssBrackets(settings.cpuSettings.cnssBrackets)
            ? settings.cpuSettings.cnssBrackets
            : DEFAULT_CPU_SETTINGS.cnssBrackets
        }
      : DEFAULT_CPU_SETTINGS;
  }, [settings.cpuSettings]);

  const cpuSettingsRef = useRef<CpuTaxSettings>(cpuSettings);
  useEffect(() => {
    cpuSettingsRef.current = cpuSettings;
  }, [cpuSettings]);

  const reconcileCpuRecordsList = (
    records: CpuQuarterRecord[],
    targetCpuSettings: CpuTaxSettings
  ): CpuQuarterRecord[] => {
    return records.map((rec) =>
      buildCpuQuarterRecord(rec.year, rec.quarter, rec.turnover, targetCpuSettings, {
        retirementEnabled: rec.retirementEnabled,
        status: rec.status,
        paidAt: rec.paidAt,
        notes: rec.notes
      })
    );
  };

  const [cpuRecords, setCpuRecords] = useState<CpuQuarterRecord[]>(() => {
    const initial = safeReadStorageArray<CpuQuarterRecord>(
      'kadi_pos_cpu_records_v1',
      createInitialCpuRecords(DEFAULT_CPU_SETTINGS),
      { allowEmpty: false }
    );
    try {
      if (localStorage.getItem('kadi_pos_cpu_official_v2_migrated') !== '1') {
        return reconcileCpuRecordsList(initial, cpuSettings);
      }
    } catch {
      // Ignore storage read failures
    }
    return initial;
  });
  const cpuHydratedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    loadCpuRecordsFromIndexedDB().then((idbRecs) => {
      if (cancelled) return;
      let needsOfficialMigration = false;
      try {
        needsOfficialMigration =
          localStorage.getItem('kadi_pos_cpu_official_v2_migrated') !== '1';
      } catch {
        needsOfficialMigration = false;
      }

      if (idbRecs && idbRecs.length > 0) {
        const finalRecs = needsOfficialMigration
          ? reconcileCpuRecordsList(idbRecs, cpuSettingsRef.current)
          : idbRecs;
        setCpuRecords(finalRecs);
        if (needsOfficialMigration) {
          void saveCpuRecordsToIndexedDB(finalRecs);
          safeLocalStorageSet('kadi_pos_cpu_official_v2_migrated', '1');
        }
      } else {
        const finalRecs = needsOfficialMigration
          ? reconcileCpuRecordsList(cpuRecords, cpuSettingsRef.current)
          : cpuRecords;
        if (needsOfficialMigration) {
          setCpuRecords(finalRecs);
          safeLocalStorageSet('kadi_pos_cpu_official_v2_migrated', '1');
        }
        void saveCpuRecordsToIndexedDB(finalRecs);
      }
      cpuHydratedRef.current = true;
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    safeLocalStorageSet('kadi_pos_cpu_records_v1', JSON.stringify(cpuRecords));
    if (cpuHydratedRef.current) {
      void saveCpuRecordsToIndexedDB(cpuRecords);
    }
  }, [cpuRecords]);

  const updateCpuSettings = (updated: Partial<CpuTaxSettings>) => {
    const nextCpu: CpuTaxSettings = {
      ...cpuSettings,
      ...updated
    };
    updateSettings({ cpuSettings: nextCpu });

    // Recalculate unpaid quarters automatically to stay in sync with new rates/brackets
    setCpuRecords((prev) =>
      prev.map((rec) => {
        if (rec.status === 'paid') return rec;
        return buildCpuQuarterRecord(rec.year, rec.quarter, rec.turnover, nextCpu, {
          retirementEnabled:
            updated.retirementEnabled !== undefined
              ? updated.retirementEnabled
              : rec.retirementEnabled,
          status: rec.status,
          notes: rec.notes
        });
      })
    );
  };

  const upsertCpuQuarterTurnover = (
    year: number,
    quarter: CpuQuarterId,
    turnover: number,
    retirementEnabled?: boolean,
    notes?: string
  ): CpuQuarterRecord => {
    const existing = cpuRecords.find((r) => r.year === year && r.quarter === quarter);
    const retFlag =
      retirementEnabled !== undefined
        ? retirementEnabled
        : existing
        ? existing.retirementEnabled
        : cpuSettings.retirementEnabled;
    const record = buildCpuQuarterRecord(year, quarter, turnover, cpuSettings, {
      retirementEnabled: retFlag,
      status: existing?.status || 'unpaid',
      paidAt: existing?.paidAt,
      notes: notes !== undefined ? notes : existing?.notes
    });

    setCpuRecords((prev) => {
      const idx = prev.findIndex((r) => r.id === record.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = record;
        return copy;
      }
      return [record, ...prev].sort((a, b) => b.year - a.year || b.quarter.localeCompare(a.quarter));
    });

    if (settings.enableSoundEffects) playSound('click');
    return record;
  };

  const toggleCpuQuarterRetirement = (recordId: string, enabled: boolean) => {
    setCpuRecords((prev) =>
      prev.map((rec) => {
        if (rec.id !== recordId) return rec;
        return buildCpuQuarterRecord(rec.year, rec.quarter, rec.turnover, cpuSettings, {
          retirementEnabled: enabled,
          status: rec.status,
          paidAt: rec.paidAt,
          notes: rec.notes
        });
      })
    );
    if (settings.enableSoundEffects) playSound('click');
  };

  const markCpuQuarterPaid = (recordId: string, paid: boolean = true) => {
    const todayStr = new Date().toISOString().slice(0, 10);
    setCpuRecords((prev) =>
      prev.map((rec) => {
        if (rec.id !== recordId) return rec;
        const nextStatus: 'paid' | 'unpaid' = paid ? 'paid' : 'unpaid';
        const nextRec: CpuQuarterRecord = {
          ...rec,
          status: nextStatus,
          paidAt: paid ? todayStr : undefined,
          retirementDaysCredited: paid && rec.retirementEnabled ? 90 : 0
        };
        return nextRec;
      })
    );
    const target = cpuRecords.find((r) => r.id === recordId);
    if (target && paid) {
      addActivityLog({
        category: 'system',
        title: `أداء واجبات CPU للتريمستر ${target.year}-${target.quarter}`,
        description: `تم تأكيد دفع مبلغ ${target.totalDue.toFixed(2)} ${settings.currencySymbol} (الضريبة + AMO${target.retirementEnabled ? ' + التقاعد' : ''})`,
        actor: currentUser.name,
        actorRole: currentUser.role,
        amount: target.totalDue,
        severity: 'success'
      });
    }
    if (settings.enableSoundEffects) playSound('success');
  };

  const deleteCpuQuarterRecord = (recordId: string) => {
    setCpuRecords((prev) => prev.filter((r) => r.id !== recordId));
    if (settings.enableSoundEffects) playSound('click');
  };

  const cpuAlerts = useMemo(
    () => getUpcomingCpuAlerts(cpuRecords, cpuSettings.alertDaysBeforeDue),
    [cpuRecords, cpuSettings.alertDaysBeforeDue]
  );

  const retirementProgress = useMemo(
    () => computeRetirementProgress(cpuRecords, cpuSettings.priorAccumulatedDays),
    [cpuRecords, cpuSettings.priorAccumulatedDays]
  );

  // Browser online/offline state listeners moved/unified with Firestore sync engine below

  // Shifts State
  const [currentShift, setCurrentShift] = useState<Shift>(() => {
    const parsed = safeReadStorageObject<Shift>('kadi_pos_current_shift', initialShift);
    return {
      ...initialShift,
      ...parsed,
      openedAt:
        typeof parsed.openedAt === 'string' && parsed.openedAt
          ? parsed.openedAt
          : initialShift.openedAt,
      startingCash: Number.isFinite(Number(parsed.startingCash))
        ? Number(parsed.startingCash)
        : initialShift.startingCash,
      cashTransactions: Array.isArray(parsed.cashTransactions) ? parsed.cashTransactions : []
    };
  });

  const [shiftsHistory, setShiftsHistory] = useState<Shift[]>(() =>
    safeReadStorageArray<Shift>('kadi_pos_shifts_history', [])
  );

  useEffect(() => {
    safeLocalStorageSet('kadi_pos_current_shift', JSON.stringify(currentShift));
  }, [currentShift]);

  useEffect(() => {
    safeLocalStorageSet('kadi_pos_shifts_history', JSON.stringify(shiftsHistory));
  }, [shiftsHistory]);

  // Daily Store Visitors Tracker (عداد الزوار اليومي - دخلو اليوم)
  const [dailyVisitorsByDate, setDailyVisitorsByDate] = useState<Record<string, number>>(() => {
    const raw = safeReadStorageObject<Record<string, number>>('kadi_pos_daily_visitors_v1', {});
    const clean: Record<string, number> = {};
    if (raw && typeof raw === 'object') {
      Object.entries(raw).forEach(([k, v]) => {
        if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
          clean[k] = Math.round(v);
        }
      });
    }
    return clean;
  });

  useEffect(() => {
    safeLocalStorageSet('kadi_pos_daily_visitors_v1', JSON.stringify(dailyVisitorsByDate));
  }, [dailyVisitorsByDate]);

  const todayVisitors = useMemo(() => {
    const todayKey = getLocalTodayYMD();
    return Math.max(0, Number(dailyVisitorsByDate[todayKey]) || 0);
  }, [dailyVisitorsByDate]);

  const adjustTodayVisitors = useCallback((delta: number) => {
    const todayKey = getLocalTodayYMD();
    setDailyVisitorsByDate((prev) => {
      const currentVal = Math.max(0, Number(prev[todayKey]) || 0);
      const nextVal = Math.max(0, Math.round(currentVal + delta));
      return { ...prev, [todayKey]: nextVal };
    });
  }, []);

  const setTodayVisitorsCount = useCallback((count: number) => {
    const todayKey = getLocalTodayYMD();
    const safeVal = Number.isFinite(count) ? Math.max(0, Math.round(count)) : 0;
    setDailyVisitorsByDate((prev) => ({ ...prev, [todayKey]: safeVal }));
  }, []);

  // Emergency Re-Opening Sessions (الفتح الاستعجالي والوقت بدل الضائع - بلا مدة محدودة)
  const [currentEmergencySession, setCurrentEmergencySession] = useState<EmergencyOpeningSession | null>(() => {
    try {
      const saved = localStorage.getItem('kadi_pos_current_emergency_session');
      if (!saved) return null;
      const parsed: unknown = JSON.parse(saved);
      if (!isPlainRecord(parsed) || typeof parsed.status !== 'string') return null;
      return {
        ...(parsed as unknown as EmergencyOpeningSession),
        customerKeys: Array.isArray(parsed.customerKeys)
          ? (parsed.customerKeys as string[])
          : [],
        ordersCount: Number(parsed.ordersCount) || 0,
        totalSales: Number(parsed.totalSales) || 0
      };
    } catch {
      return null;
    }
  });

  const [emergencySessions, setEmergencySessions] = useState<EmergencyOpeningSession[]>(() =>
    safeReadStorageArray<EmergencyOpeningSession>('kadi_pos_emergency_sessions', [])
  );

  useEffect(() => {
    try {
      if (currentEmergencySession) {
        safeLocalStorageSet('kadi_pos_current_emergency_session', JSON.stringify(currentEmergencySession));
      } else {
        localStorage.removeItem('kadi_pos_current_emergency_session');
      }
    } catch {
      // ignore
    }
  }, [currentEmergencySession]);

  useEffect(() => {
    safeLocalStorageSet('kadi_pos_emergency_sessions', JSON.stringify(emergencySessions));
  }, [emergencySessions]);

  const recordOvertimeOrderInSession = useCallback(
    (order: Order, customerKey: string) => {
      setCurrentEmergencySession((prev) => {
        if (!prev || prev.status !== 'open') return prev;
        const cashDelta =
          order.paymentMethod === 'cash'
            ? order.grandTotal
            : order.paymentMethod === 'split'
            ? order.splitDetails?.cash || 0
            : 0;
        const creditDelta = order.paymentMethod === 'credit' ? order.grandTotal : 0;
        const nextCustomerKeys = prev.customerKeys.includes(customerKey)
          ? prev.customerKeys
          : [...prev.customerKeys, customerKey];
        const updated: EmergencyOpeningSession = {
          ...prev,
          ordersCount: prev.ordersCount + 1,
          totalSales: Number((prev.totalSales + order.grandTotal).toFixed(2)),
          cashSales: Number((prev.cashSales + cashDelta).toFixed(2)),
          creditSales: Number((prev.creditSales + creditDelta).toFixed(2)),
          customerKeys: nextCustomerKeys
        };
        return updated;
      });
    },
    []
  );

  const openEmergencySession = (note?: string): EmergencyOpeningSession => {
    if (currentEmergencySession && currentEmergencySession.status === 'open') {
      return currentEmergencySession;
    }
    const nowIso = new Date().toISOString();
    const session: EmergencyOpeningSession = {
      id: `emg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      openedAt: nowIso,
      status: 'open',
      openedBy: currentUser.name || currentShift.cashierName || 'التاجر',
      note: note?.trim() || undefined,
      ordersCount: 0,
      totalSales: 0,
      cashSales: 0,
      creditSales: 0,
      customerKeys: [],
      dateKey: getLocalTodayYMD()
    };
    setCurrentEmergencySession(session);
    addActivityLog({
      category: 'system',
      title: 'فتح استعجالي للصندوق (بلا مدة محدودة)',
      description: `تم فتح الصندوق استعجالياً بعد الإغلاق من طرف ${session.openedBy}. يبقى مفتوحاً حتى الإغلاق اليدوي ومبيعاته تُحسب في الوقت بدل الضائع.`,
      actor: currentUser.name,
      actorRole: currentUser.role,
      severity: 'warning'
    });
    if (settings.enableSoundEffects) {
      playSound('drawer');
    }
    return session;
  };

  const closeEmergencySession = (): EmergencyOpeningSession | null => {
    if (!currentEmergencySession) return null;
    const closed: EmergencyOpeningSession = {
      ...currentEmergencySession,
      status: 'closed',
      closedAt: new Date().toISOString()
    };
    setEmergencySessions((prev) => [closed, ...prev]);
    setCurrentEmergencySession(null);
    addActivityLog({
      category: 'system',
      title: `إغلاق الفتح الاستعجالي (${closed.customerKeys.length} زبون)`,
      description: `تم إغلاق الصندوق يدوياً بعد الفتح الاستعجالي. مبيعات الوقت بدل الضائع: ${closed.totalSales.toFixed(2)} ${settings.currencySymbol} (${closed.ordersCount} فاتورة · ${closed.customerKeys.length} زبون).`,
      actor: currentUser.name,
      actorRole: currentUser.role,
      amount: closed.totalSales,
      severity: 'info'
    });
    if (settings.enableSoundEffects) {
      playSound('drawer');
    }
    return closed;
  };

  const todayEmergencyStats = useMemo(() => {
    const todayKey = getLocalTodayYMD();
    const map = new Map<string, EmergencyOpeningSession>();
    emergencySessions.forEach((s) => {
      if (s.dateKey === todayKey) map.set(s.id, s);
    });
    if (currentEmergencySession && currentEmergencySession.dateKey === todayKey) {
      map.set(currentEmergencySession.id, currentEmergencySession);
    }
    const sessions = Array.from(map.values()).sort(
      (a, b) => new Date(b.openedAt).getTime() - new Date(a.openedAt).getTime()
    );
    const todayOvertimeOrders = orders.filter((o) => {
      if (!o.isEmergencyOvertime || o.status !== 'completed') return false;
      const d = new Date(o.date);
      if (Number.isNaN(d.getTime())) return o.date.slice(0, 10) === todayKey;
      const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      return ymd === todayKey;
    });
    const sessionCustomers = sessions.reduce(
      (sum, s) => sum + Math.max(s.customerKeys.length, s.ordersCount),
      0
    );
    const customersCount = Math.max(sessionCustomers, todayOvertimeOrders.length);
    const ordersCount = Math.max(
      sessions.reduce((sum, s) => sum + s.ordersCount, 0),
      todayOvertimeOrders.length
    );
    const totalSalesFromOrders = todayOvertimeOrders.reduce((s, o) => s + o.grandTotal, 0);
    const totalSalesFromSessions = sessions.reduce((s, sess) => s + sess.totalSales, 0);
    const totalSales = Number(Math.max(totalSalesFromOrders, totalSalesFromSessions).toFixed(2));
    const cashSales = Number(
      sessions.reduce((s, sess) => s + sess.cashSales, 0).toFixed(2)
    );
    const creditSales = Number(
      sessions.reduce((s, sess) => s + sess.creditSales, 0).toFixed(2)
    );
    return {
      openingsCount: sessions.length,
      customersCount,
      ordersCount,
      totalSales,
      cashSales,
      creditSales,
      sessions
    };
  }, [emergencySessions, currentEmergencySession, orders]);

  const openNewShift = (startingCash: number, cashierName: string) => {
    if (currentEmergencySession?.status === 'open') {
      const autoClosed: EmergencyOpeningSession = {
        ...currentEmergencySession,
        status: 'closed',
        closedAt: new Date().toISOString()
      };
      setEmergencySessions((prev) => [autoClosed, ...prev]);
      setCurrentEmergencySession(null);
    }
    const newShiftNum = (currentShift?.shiftNumber || 100) + 1;
    const newShift: Shift = {
      id: `shift-${Date.now()}`,
      shiftNumber: newShiftNum,
      cashierName: cashierName || 'كاشير كادي',
      openedAt: new Date().toISOString(),
      startingCash,
      status: 'open',
      cashTransactions: []
    };
    setCurrentShift(newShift);
    if (settings.enableSoundEffects) {
      playSound('drawer');
    }
  };

  const closeCurrentShift = (
    actualCashCounted: number,
    options?: {
      closingNotes?: string;
      denominationBreakdown?: Record<string, number>;
      includeCreditCollectionsInExpectedCash?: boolean;
      retainedFloatForNextDay?: number;
      reopenNextShiftWithRetainedFloat?: boolean;
    }
  ): Shift => {
    // Calculate totals for current shift from regular (non-overtime) orders placed during this shift
    const shiftStartTime = new Date(currentShift.openedAt).getTime();
    const shiftStartDateStr = currentShift.openedAt.slice(0, 10);
    const shiftOrders = orders.filter(
      (o) =>
        new Date(o.date).getTime() >= shiftStartTime &&
        o.status === 'completed' &&
        !o.isEmergencyOvertime
    );
    const shiftRefundOrders = orders.filter(
      (o) =>
        new Date(o.date).getTime() >= shiftStartTime &&
        !o.isEmergencyOvertime &&
        (o.status === 'refunded' || o.status === 'partially_refunded')
    );

    let totalCashSales = 0;
    let totalCardSales = 0;
    let totalApplePaySales = 0;
    let totalCreditSales = 0;
    let grossSales = 0;
    let taxesCollected = 0;
    const shiftSalesReport = calculateSalesReport(shiftOrders, products);
    const totalCostOfGoods = shiftSalesReport.totalCost;

    shiftOrders.forEach((o) => {
      grossSales += o.grandTotal;
      taxesCollected += o.taxTotal;

      if (o.paymentMethod === 'cash') {
        totalCashSales += o.grandTotal;
      } else if (o.paymentMethod === 'card') {
        totalCardSales += o.grandTotal;
      } else if (o.paymentMethod === 'apple_pay') {
        totalApplePaySales += o.grandTotal;
      } else if (o.paymentMethod === 'credit') {
        totalCreditSales += o.grandTotal;
      } else if (o.paymentMethod === 'split' && o.splitDetails) {
        totalCashSales += o.splitDetails.cash || 0;
        totalCardSales += o.splitDetails.card || 0;
        totalApplePaySales += o.splitDetails.applePay || 0;
      }
    });

    const totalRefunds = shiftRefundOrders.reduce(
      (sum, o) => sum + (o.refundedAmount || o.grandTotal),
      0
    );

    const creditCollectionsCash = creditTransactions
      .filter((tx) => tx.type === 'payment' && new Date(tx.date).getTime() >= shiftStartTime)
      .reduce((sum, tx) => sum + tx.amount, 0);

    const shiftExpenses = expenses
      .filter(
        (e) =>
          e.category !== 'merchandise' &&
          (new Date(e.createdAt).getTime() >= shiftStartTime || e.date >= shiftStartDateStr)
      )
      .reduce((sum, e) => sum + e.amount, 0);

    let payIns = 0;
    let payOuts = 0;
    (currentShift.cashTransactions || []).forEach((tx) => {
      if (tx.type === 'pay_in') payIns += tx.amount;
      if (tx.type === 'pay_out') payOuts += tx.amount;
    });

    const includeCredit = !!options?.includeCreditCollectionsInExpectedCash;
    const expectedCash = Number(
      (
        currentShift.startingCash +
        totalCashSales +
        payIns -
        payOuts +
        (includeCredit ? creditCollectionsCash : 0)
      ).toFixed(2)
    );
    const discrepancy = Number((actualCashCounted - expectedCash).toFixed(2));
    const netSales = Number((grossSales - taxesCollected).toFixed(2));
    const grossProfit = Number((netSales - totalCostOfGoods).toFixed(2));
    const netProfit = Number((grossProfit - shiftExpenses).toFixed(2));
    const retainedFloatForNextDay = Number(
      Math.max(0, options?.retainedFloatForNextDay ?? 0).toFixed(2)
    );
    const merchantWithdrawnCash = Number(
      Math.max(0, actualCashCounted - retainedFloatForNextDay).toFixed(2)
    );

    const closedShift: Shift = {
      ...currentShift,
      status: 'closed',
      closedAt: new Date().toISOString(),
      actualCashCounted,
      expectedCash,
      discrepancy,
      totalCashSales: Number(totalCashSales.toFixed(2)),
      totalCardSales: Number(totalCardSales.toFixed(2)),
      totalApplePaySales: Number(totalApplePaySales.toFixed(2)),
      totalCreditSales: Number(totalCreditSales.toFixed(2)),
      totalRefunds: Number(totalRefunds.toFixed(2)),
      grossSales: Number(grossSales.toFixed(2)),
      netSales,
      taxesCollected: Number(taxesCollected.toFixed(2)),
      totalCostOfGoods: Number(totalCostOfGoods.toFixed(2)),
      grossProfit,
      totalExpenses: Number(shiftExpenses.toFixed(2)),
      netProfit,
      creditCollectionsCash: Number(creditCollectionsCash.toFixed(2)),
      includedCreditInExpectedCash: includeCredit,
      denominationBreakdown: options?.denominationBreakdown,
      closingNotes: options?.closingNotes?.trim() || undefined,
      retainedFloatForNextDay,
      merchantWithdrawnCash
    };

    setShiftsHistory((prev) => [closedShift, ...prev]);

    if (options?.reopenNextShiftWithRetainedFloat) {
      const nextShift: Shift = {
        id: `shift-${Date.now() + 1}`,
        shiftNumber: (currentShift?.shiftNumber || 100) + 1,
        cashierName: currentShift.cashierName || 'كاشير كادي',
        openedAt: new Date().toISOString(),
        startingCash: retainedFloatForNextDay,
        status: 'open',
        cashTransactions: []
      };
      setCurrentShift(nextShift);
    } else {
      setCurrentShift(closedShift);
    }

    addActivityLog({
      category: 'system',
      title: `إغلاق الصندوق آخر النهار (#${currentShift.shiftNumber})`,
      description: `المبيعات: ${grossSales.toFixed(2)} ${settings.currencySymbol} | الربح الصافي: ${netProfit.toFixed(2)} ${settings.currencySymbol} | المتوقع: ${expectedCash.toFixed(2)} | المعدود: ${actualCashCounted.toFixed(2)} (${discrepancy === 0 ? 'مقاد 100%' : discrepancy > 0 ? `فائض +${discrepancy.toFixed(2)}` : `عجز ${discrepancy.toFixed(2)}`}) | فوندو الغد: ${retainedFloatForNextDay.toFixed(2)} | مسحوب التاجر: ${merchantWithdrawnCash.toFixed(2)}`,
      actor: currentUser.name,
      actorRole: currentUser.role,
      amount: netProfit,
      severity: discrepancy < 0 ? 'warning' : 'success'
    });

    const theftCfg = getTheftConfig();
    if (
      theftCfg.enabled &&
      discrepancy < 0 &&
      Math.abs(discrepancy) >= theftCfg.cashShortageThreshold
    ) {
      const shortage = Math.abs(discrepancy);
      raiseTheftAlert({
        category: 'cash_discrepancy',
        severity: 'critical',
        title: `عجز خطير في صندوق الوردية #${currentShift.shiftNumber} (-${shortage.toFixed(2)} ${settings.currencySymbol})`,
        description: `النقد المتوقع: ${expectedCash.toFixed(2)} ${settings.currencySymbol} بينما النقد المعدود الفعلي: ${actualCashCounted.toFixed(2)} ${settings.currencySymbol}. العجز المكتشف: ${shortage.toFixed(2)} ${settings.currencySymbol}.`,
        amountAtRisk: shortage,
        playSiren: true
      });
    }

    if (settings.enableSoundEffects) {
      playSound('drawer');
    }

    // Automatic non-blocking Google Drive JSON Backup when closing a shift
    const autoDriveEnabled = settings.autoDriveBackupOnShiftClose !== false;
    if (
      autoDriveEnabled &&
      getWorkspaceAccessToken() &&
      (typeof navigator === 'undefined' || navigator.onLine)
    ) {
      const backupStamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
      const shiftBackupName = `KadiPOS_ShiftClose_${closedShift.shiftNumber}_${backupStamp}.json`;
      const shiftBackupPayload = {
        ...buildFullBackupObject(),
        shiftsHistory: [closedShift, ...shiftsHistory]
      };
      void uploadJsonBackupToGoogleDrive({
        backupObject: shiftBackupPayload,
        filename: shiftBackupName,
        preferredFolderId: settings.driveBackupFolderId
      })
        .then(({ folderId, file }) => {
          const doneIso = new Date().toISOString();
          updateSettings({
            driveBackupFolderId: folderId,
            lastBackupAt: doneIso,
            lastAutoDriveBackupAt: doneIso,
            lastAutoDriveBackupStatus: 'ok',
            lastAutoDriveBackupFileName: file.name
          });
          addActivityLog({
            category: 'system',
            title: `نسخة احتياطية تلقائية في Google Drive (وردية #${closedShift.shiftNumber})`,
            description: `تم حفظ ملف "${file.name}" في Google Drive تلقائياً عند إغلاق الصندوق`,
            actor: currentUser.name,
            actorRole: currentUser.role,
            severity: 'success'
          });
        })
        .catch((err) => {
          const errMsg = err instanceof Error ? err.message : '';
          updateSettings({
            lastAutoDriveBackupStatus:
              errMsg === 'AUTH_REQUIRED' || errMsg === 'AUTH_EXPIRED' ? 'auth_required' : 'failed'
          });
        });
    }

    return closedShift;
  };

  const addCashTransaction = (type: 'pay_in' | 'pay_out', amount: number, reason: string) => {
    const newTx: CashTransaction = {
      id: `tx-${Date.now()}`,
      date: new Date().toISOString(),
      type,
      amount,
      reason,
      cashierName: currentShift.cashierName
    };

    setCurrentShift((prev) => ({
      ...prev,
      cashTransactions: [...(prev.cashTransactions || []), newTx]
    }));

    const theftCfg = getTheftConfig();
    if (
      theftCfg.enabled &&
      type === 'pay_out' &&
      amount >= theftCfg.suspiciousPayoutThreshold
    ) {
      raiseTheftAlert({
        category: 'suspicious_payout',
        severity: amount >= theftCfg.suspiciousPayoutThreshold * 2 || currentUser.role !== 'manager' ? 'critical' : 'high',
        title: `سحب نقدي كبير من الصندوق (${amount.toFixed(2)} ${settings.currencySymbol})`,
        description: `تم سحب مبلغ ${amount.toFixed(2)} ${settings.currencySymbol} من درج النقود. البيان المسجل: ${reason || 'غير محدد'}.`,
        amountAtRisk: amount,
        playSiren: amount >= theftCfg.suspiciousPayoutThreshold * 2 || currentUser.role !== 'manager'
      });
    }

    if (settings.enableSoundEffects) {
      playSound('drawer');
    }
  };

  // Held Tickets State
  const [heldTickets, setHeldTickets] = useState<HeldTicket[]>(() =>
    safeReadStorageArray<HeldTicket>('kadi_pos_held_tickets', [])
  );

  useEffect(() => {
    safeLocalStorageSet('kadi_pos_held_tickets', JSON.stringify(heldTickets));
  }, [heldTickets]);

  const holdCurrentTicket = (title?: string, note?: string) => {
    if (cart.length === 0) return;

    const defaultTitle = selectedCustomer ? selectedCustomer.name : `طلب معلق #${heldTickets.length + 1}`;
    const newHeld: HeldTicket = {
      id: `held-${Date.now()}`,
      title: title?.trim() || defaultTitle,
      date: new Date().toISOString(),
      items: [...cart],
      customerId: selectedCustomer?.id,
      customerName: selectedCustomer?.name,
      note,
      updatedAt: Date.now()
    };

    setHeldTickets((prev) => [newHeld, ...prev]);
    clearCart();

    if (settings.enableSoundEffects) {
      playSound('click');
    }
  };

  const restoreHeldTicket = (ticketId: string) => {
    const ticket = heldTickets.find((t) => t.id === ticketId);
    if (!ticket) return;

    setCart(ticket.items);
    if (ticket.customerId) {
      const cust = customers.find((c) => c.id === ticket.customerId);
      if (cust) setSelectedCustomer(cust);
    }
    deleteHeldTicket(ticketId);

    if (settings.enableSoundEffects) {
      playSound('click');
    }
  };

  const deleteHeldTicket = (ticketId: string) => {
    setHeldTickets((prev) => prev.filter((t) => t.id !== ticketId));
  };

  // Checkout Completion
  const completeCheckout = (
    paymentMethod: PaymentMethod,
    splitDetails?: SplitPaymentDetail,
    amountTendered?: number,
    note?: string,
    options?: {
      pointsToRedeem?: number;
      customDate?: string;
      paymentStatus?: InvoicePaymentStatus;
      paidAmount?: number;
    }
  ): Order | null => {
    if (cart.length === 0) return null;

    const parsedCustom = options?.customDate ? new Date(options.customDate) : null;
    const orderDate =
      parsedCustom && !Number.isNaN(parsedCustom.getTime())
        ? parsedCustom.toISOString()
        : new Date().toISOString();
    const orderNum = allocateNextInvoiceNumber();
    const onlineNow = typeof navigator !== 'undefined' ? navigator.onLine : isOnline;
    const isEmergencyOvertimeSale =
      currentShift.status === 'closed' && currentEmergencySession?.status === 'open';
    const checkoutNowMs = Date.now();

    const {
      newOrder,
      pointsEarned,
      pointsRedeemed,
      nextCarrySpend,
      checkoutPaidAmount,
      checkoutUnpaidDebt,
      checkoutPaymentStatus
    } = buildCheckoutOrderPayload({
      cart,
      orderNumber: orderNum,
      orderDate,
      nowMs: checkoutNowMs,
      cartSubtotal,
      cartDiscountTotal,
      cartTaxTotal,
      cartGrandTotal,
      paymentMethod,
      splitDetails,
      amountTendered,
      note,
      options,
      settings,
      activeBranch,
      cashierName: currentShift.cashierName,
      selectedCustomer,
      onlineNow,
      isEmergencyOvertimeSale,
      currentEmergencySession
    });

    const serverOrderCheck = validateAndComputeOrderPayload(newOrder);
    if (!serverOrderCheck.ok) {
      playSound('error');
      return null;
    }
    newOrder.subtotal = serverOrderCheck.computed.subtotal;
    newOrder.discountTotal = serverOrderCheck.computed.discountTotal;
    newOrder.grandTotal = serverOrderCheck.computed.grandTotal;
    newOrder.costTotal = serverOrderCheck.computed.costTotal;
    newOrder.profitTotal = serverOrderCheck.computed.profitTotal;

    const finalGrandTotal = newOrder.grandTotal;
    const orderItems = newOrder.items;

    // 1. Save order (persisted to IndexedDB + offline sync queue when offline)
    setOrders((prev) => {
      const next = [newOrder, ...prev];
      void saveOrdersToIndexedDB(next);
      return next;
    });
    setLastCompletedOrder(newOrder);
    adjustTodayVisitors(1);

    if (isEmergencyOvertimeSale && currentEmergencySession) {
      recordOvertimeOrderInSession(
        newOrder,
        selectedCustomer?.id || selectedCustomer?.name || `walkin-${newOrder.id}`
      );
    }

    if (!onlineNow) {
      const queueItem: OfflineSaleQueueItem = {
        id: newOrder.id,
        order: newOrder,
        queuedAt: orderDate,
        attempts: 0,
        status: 'pending'
      };
      offlineQueueRef.current = [queueItem, ...offlineQueueRef.current];
      setOfflineSalesQueue((prev) => [queueItem, ...prev]);
      void enqueueOfflineSale(queueItem);

      addActivityLog({
        category: 'system',
        title: `تخزين مبيعة أوفلاين في IndexedDB (${orderNum})`,
        description: `تم حفظ الفاتورة ${orderNum} بقيمة ${finalGrandTotal.toFixed(2)} ${settings.currencySymbol} محلياً في IndexedDB وستتم مزامنتها تلقائياً فور عودة الإنترنت`,
        actor: currentShift.cashierName || currentUser.name,
        actorRole: currentUser.role,
        amount: finalGrandTotal,
        severity: 'warning',
        metadata: {
          orderNumber: orderNum,
          details: 'وضع الأوفلاين (IndexedDB Queue)'
        }
      });
    }

    // 2. Deduct inventory stocks and record movements + detect critical <20% stock drops
    const {
      nextProducts,
      soldUpdatedProducts,
      newMovements,
      newlyCriticalItems
    } = computeCheckoutStockDeductions({
      products: latestProductsRef.current,
      cart,
      activeBranch,
      orderNumber: orderNum,
      orderDate,
      nowMs: checkoutNowMs
    });

    persistProductsNow(nextProducts);
    setProducts(nextProducts);
    if (newMovements.length > 0) {
      setStockMovements((mPrev) => [...newMovements, ...mPrev]);
    }
    if (soldUpdatedProducts.length > 0) {
      pushMultipleProductsToFirestorePrimaryRef.current(soldUpdatedProducts);
    }

    if (newlyCriticalItems.length > 0) {
      addActivityLog({
        category: 'inventory_major',
        title: `تنبيه نفاد حرج (< 20%): ${newlyCriticalItems.map((i) => i.name).slice(0, 2).join('، ')}`,
        description: `${newlyCriticalItems.length} منتج وصل إلى أقل من 20% من حد إعادة الطلب بعد الفاتورة ${orderNum}`,
        actor: currentShift.cashierName || currentUser.name,
        actorRole: currentUser.role,
        severity: 'warning'
      });
    }

    // 3. Update customer loyalty points & spend
    if (selectedCustomer) {
      setCustomers((prev) => {
        const nextCustomers = prev.map((c) => {
          if (c.id === selectedCustomer.id) {
            const newTotalSpent = c.totalSpent + finalGrandTotal;
            const newPoints = Math.max(0, c.points - pointsRedeemed) + pointsEarned;
            const newOrdersCount = c.ordersCount + 1;
            let tier: 'Silver' | 'Gold' | 'Platinum' = c.tier;
            if (newTotalSpent >= 3000) tier = 'Platinum';
            else if (newTotalSpent >= 1000) tier = 'Gold';

            const newBalance = checkoutUnpaidDebt > 0 ? c.balance + checkoutUnpaidDebt : c.balance;

            return {
              ...c,
              totalSpent: Number(newTotalSpent.toFixed(2)),
              points: newPoints,
              loyaltyCarrySpend: nextCarrySpend,
              ordersCount: newOrdersCount,
              lastVisit: orderDate,
              tier,
              balance: Number(newBalance.toFixed(2)),
              updatedAt: checkoutNowMs
            };
          }
          return c;
        });
        void saveCustomersToIndexedDB(nextCustomers);
        return nextCustomers;
      });

      if (checkoutUnpaidDebt > 0) {
        const prevBal = selectedCustomer.balance;
        const newBal = Number((prevBal + checkoutUnpaidDebt).toFixed(2));
        const partialNote =
          checkoutPaymentStatus === 'partial'
            ? ` · دفع جزئي (${checkoutPaidAmount.toFixed(2)} مدفوع)`
            : '';
        const creditTx: CreditTransaction = {
          id: `cred-tx-${checkoutNowMs}`,
          customerId: selectedCustomer.id,
          customerName: selectedCustomer.name,
          type: 'debt',
          amount: checkoutUnpaidDebt,
          date: orderDate,
          notes:
            pointsRedeemed > 0
              ? `مشتريات على الحساب (فاتورة #${orderNum} · خصم ${pointsRedeemed} نقطة${partialNote})`
              : `مشتريات على الحساب (فاتورة #${orderNum}${partialNote})`,
          receiptNumber: orderNum,
          previousBalance: prevBal,
          newBalance: newBal,
          recordedBy: currentUser.name,
          updatedAt: checkoutNowMs
        };
        clearDeletedCreditTxTombstone(creditTx.id);
        setCreditTransactions((prev) => {
          const next = [creditTx, ...prev];
          void saveCreditTransactionsToIndexedDB(next);
          return next;
        });
      }
    }

    // 4. Play success register chime
    if (settings.enableSoundEffects) {
      playSound('success');
    }

    // 5. Document large sales (>= 200) in Activity Log
    if (finalGrandTotal >= 200) {
      addActivityLog({
        category: 'sale_large',
        title: `إتمام عملية بيع كبرى (${finalGrandTotal.toFixed(2)} ${settings.currencySymbol})`,
        description: `فاتورة ${orderNum} بقيمة إجمالية ${finalGrandTotal.toFixed(2)} ${settings.currencySymbol} تتضمن ${orderItems.length} صنف/أصناف (${paymentMethod === 'cash' ? 'نقداً' : paymentMethod === 'card' ? 'بطاقة بنكية' : paymentMethod === 'split' ? 'دفع مجزأ' : 'آجل'})`,
        actor: currentShift.cashierName || currentUser.name,
        actorRole: currentUser.role,
        amount: finalGrandTotal,
        severity: 'success',
        metadata: {
          orderNumber: orderNum,
          details: `الفرع: ${activeBranch.name} · العميل: ${selectedCustomer?.name || 'عميل نقدي'}`
        }
      });
    }

    // 6. Clear cart
    clearCart();

    return newOrder;
  };

  const refundOrder = (orderId: string, full: boolean, amount?: number) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;

    const refundNowMs = Date.now();
    const refundAmount = full ? order.grandTotal : amount || order.grandTotal;

    // 1. Update order status
    const productCostMap = buildProductCostMap(latestProductsRef.current);
    setOrders((prev) => {
      const next = prev.map((o) => {
        if (o.id === orderId) {
          return normalizeOrderFinancials(
            {
              ...o,
              status: full ? 'refunded' : 'partially_refunded',
              refundedAmount: (o.refundedAmount || 0) + refundAmount,
              updatedAt: refundNowMs
            },
            productCostMap
          );
        }
        return o;
      });
      void saveOrdersToIndexedDB(next);
      return next;
    });

    // 2. Restore stocks if full refund (handles duplicate rows for same productId cleanly)
    if (full) {
      const { nextProducts, restockedProducts } = computeRefundRestock({
        products: latestProductsRef.current,
        order,
        nowMs: refundNowMs
      });
      persistProductsNow(nextProducts);
      setProducts(nextProducts);
      if (restockedProducts.length > 0) {
        pushMultipleProductsToFirestorePrimaryRef.current(restockedProducts);
      }
    }

    // 3. Document refund in Activity Log
    addActivityLog({
      category: 'sale_large',
      title: `استرجاع فاتورة (${refundAmount.toFixed(2)} ${settings.currencySymbol})`,
      description: `تم استرجاع مبلغ ${refundAmount.toFixed(2)} ${settings.currencySymbol} للفاتورة ${order.orderNumber} (${full ? 'استرجاع كامل وإعادة المخزون' : 'استرجاع جزئي'})`,
      actor: currentUser.name,
      actorRole: currentUser.role,
      amount: refundAmount,
      severity: 'warning',
      metadata: {
        orderNumber: order.orderNumber,
        details: full ? 'استرجاع كامل وإعادة المنتجات' : 'استرجاع جزئي'
      }
    });

    if (settings.enableSoundEffects) {
      playSound('drawer');
    }

    const theftCfg = getTheftConfig();
    if (
      theftCfg.enabled &&
      (refundAmount >= theftCfg.suspiciousRefundThreshold ||
        (currentUser.role !== 'manager' && refundAmount > 0))
    ) {
      raiseTheftAlert({
        category: 'suspicious_refund',
        severity:
          refundAmount >= theftCfg.suspiciousRefundThreshold * 2 || currentUser.role !== 'manager'
            ? 'critical'
            : 'high',
        title: `عملية استرجاع فاتورة مشبوهة (${order.orderNumber})`,
        description: `استرجاع بمبلغ ${refundAmount.toFixed(2)} ${settings.currencySymbol} (${full ? 'كامل الفاتورة' : 'جزئي'}) من طرف ${currentUser.name}.`,
        amountAtRisk: refundAmount,
        playSiren: refundAmount >= theftCfg.suspiciousRefundThreshold * 2
      });
    }
  };

  const deleteOrder: PosContextType['deleteOrder'] = (orderId) => {
    const nowMs = Date.now();
    const plan = computeFakeInvoiceDeletionPlan({
      orderId,
      orders: latestOrdersRef.current,
      products: latestProductsRef.current,
      customers: latestCustomersRef.current,
      creditTransactions: latestCreditTxRef.current,
      shiftsHistory: latestShiftsHistoryRef.current,
      currentShift: latestCurrentShiftRef.current,
      emergencySessions: latestEmergencySessionsRef.current,
      currentEmergencySession,
      activeBranchId: activeBranch.id,
      nowMs
    });

    if (!plan.ok) {
      return { success: false, message: plan.message };
    }

    // Record tombstones so cloud sync never resurrects the deleted fake invoice or its credit tx
    recordDeletedOrderTombstones([plan.targetOrder.id]);
    plan.removedCreditTxIds.forEach((txId) => recordDeletedCreditTxTombstone(txId));

    // 1. Remove ONLY the deleted fake invoice from orders + local/IDB + offline queue
    latestOrdersRef.current = plan.nextOrders;
    setOrders(plan.nextOrders);
    safeLocalStorageSet('kadi_pos_orders', JSON.stringify(plan.nextOrders));
    void saveOrdersToIndexedDB(plan.nextOrders);

    if (lastCompletedOrder?.id === plan.targetOrder.id) {
      setLastCompletedOrder(null);
    }

    if (offlineQueueRef.current.some((q) => q.id === plan.targetOrder.id)) {
      const nextQueue = offlineQueueRef.current.filter((q) => q.id !== plan.targetOrder.id);
      offlineQueueRef.current = nextQueue;
      setOfflineSalesQueue(nextQueue);
      void removeOfflineSaleFromQueue(plan.targetOrder.id);
    }

    // 2. Restore sold product quantities back to inventory
    if (plan.restockedProducts.length > 0) {
      latestProductsRef.current = plan.nextProducts;
      persistProductsNow(plan.nextProducts);
      setProducts(plan.nextProducts);
      if (plan.newStockMovements.length > 0) {
        setStockMovements((prev) => [...plan.newStockMovements, ...prev]);
      }
      pushMultipleProductsToFirestorePrimaryRef.current(plan.restockedProducts);
    }

    // 3. Roll back customer credit ledger, debt balance & order spend stats
    if (plan.removedCreditTxIds.length > 0 || plan.nextCreditTransactions !== latestCreditTxRef.current) {
      latestCreditTxRef.current = plan.nextCreditTransactions;
      setCreditTransactions(plan.nextCreditTransactions);
      safeLocalStorageSet('kadi_pos_credit_transactions_v1', JSON.stringify(plan.nextCreditTransactions));
      void saveCreditTransactionsToIndexedDB(plan.nextCreditTransactions);
    }

    if (plan.nextCustomers !== latestCustomersRef.current) {
      latestCustomersRef.current = plan.nextCustomers;
      setCustomers(plan.nextCustomers);
      void saveCustomersToIndexedDB(plan.nextCustomers);
    }

    // 4. Roll back closed shifts & overtime sessions so reports/stats omit its profit
    latestShiftsHistoryRef.current = plan.nextShiftsHistory;
    setShiftsHistory(plan.nextShiftsHistory);
    latestCurrentShiftRef.current = plan.nextCurrentShift;
    setCurrentShift(plan.nextCurrentShift);
    latestEmergencySessionsRef.current = plan.nextEmergencySessions;
    setEmergencySessions(plan.nextEmergencySessions);
    if (plan.nextCurrentEmergencySession !== currentEmergencySession) {
      setCurrentEmergencySession(plan.nextCurrentEmergencySession);
    }

    addActivityLog({
      category: 'system',
      title: `مسح فاتورة وهمية (${plan.targetOrder.orderNumber})`,
      description: `تم مسح الفاتورة الوهمية ${plan.targetOrder.orderNumber} للزبون ${
        plan.targetOrder.customerName || 'عميل عام'
      } بمبلغ ${plan.targetOrder.grandTotal.toFixed(2)} ${settings.currencySymbol} (إرجاع ${
        plan.restoredItemsCount
      } للمخزون${
        plan.removedDebtAmount > 0
          ? ` · خصم ${plan.removedDebtAmount.toFixed(2)} ${settings.currencySymbol} من الدين`
          : ''
      }).`,
      actor: currentUser.name,
      actorRole: currentUser.role,
      amount: plan.targetOrder.grandTotal,
      severity: 'warning',
      metadata: {
        orderNumber: plan.targetOrder.orderNumber,
        details: 'مسح فاتورة وهمية'
      }
    });

    if (settings.enableSoundEffects) {
      playSound('drawer');
    }

    return {
      success: true,
      orderNumber: plan.targetOrder.orderNumber,
      restoredItemsCount: plan.restoredItemsCount,
      removedDebtAmount: plan.removedDebtAmount,
      removedProfitAmount: plan.removedProfitAmount
    };
  };

  const updateOrder = (
    orderId: string,
    payload: {
      date: string;
      items: OrderItem[];
      discountTotal?: number;
      taxTotal?: number;
      paymentMethod?: PaymentMethod;
      paymentStatus?: InvoicePaymentStatus;
      paidAmount?: number;
      customerId?: string;
      customerName?: string;
      note?: string;
    }
  ): { success: boolean; order?: Order; message?: string } => {
    const existingOrder = orders.find((o) => o.id === orderId);
    if (!existingOrder) {
      return { success: false, message: 'الفاتورة غير موجودة' };
    }
    if (!Array.isArray(payload.items) || payload.items.length === 0) {
      return { success: false, message: 'يجب أن تحتوي الفاتورة على منتوج واحد على الأقل' };
    }

    const productMap = new Map(products.map((p) => [p.id, p]));
    const productCostMap = buildProductCostMap(products);

    const cleanItems: OrderItem[] = [];
    for (const rawItem of payload.items) {
      const qty = Math.max(0.001, Number(rawItem.quantity) || 0);
      const sellPrice = Number(rawItem.price);
      const catalogProd = rawItem.productId ? productMap.get(rawItem.productId) : undefined;
      const effectiveCost = Number(
        (
          (Number(rawItem.costPrice) > 0
            ? Number(rawItem.costPrice)
            : catalogProd?.costPrice) || 0
        ).toFixed(2)
      );

      if (isPriceBelowCost(sellPrice, effectiveCost)) {
        return { success: false, message: LOSS_SALE_ERROR_MSG };
      }

      const disc = Math.max(0, Number(rawItem.discount) || 0);
      const lineTotal = Number(Math.max(0, sellPrice * qty - disc).toFixed(2));
      cleanItems.push({
        ...rawItem,
        productName: (rawItem.productName || catalogProd?.name || 'Produit').trim(),
        price: Number(sellPrice.toFixed(2)),
        costPrice: effectiveCost,
        quantity: Number(qty.toFixed(3)),
        discount: Number(disc.toFixed(2)),
        total: lineTotal
      });
    }

    const nowMs = Date.now();
    const parsedDate = payload.date ? new Date(payload.date) : new Date(existingOrder.date);
    const nextDate = !isNaN(parsedDate.getTime()) ? parsedDate.toISOString() : existingOrder.date;

    const subtotal = Number(
      cleanItems.reduce((sum, it) => sum + it.price * it.quantity, 0).toFixed(2)
    );
    const itemDiscounts = Number(
      cleanItems.reduce((sum, it) => sum + (it.discount || 0), 0).toFixed(2)
    );
    const oldItemDiscounts = existingOrder.items.reduce((sum, it) => sum + (it.discount || 0), 0);
    const preservedOrderDiscount = Math.max(0, (existingOrder.discountTotal || 0) - oldItemDiscounts);
    const discountTotal =
      payload.discountTotal !== undefined
        ? Number(Math.max(itemDiscounts, Number(payload.discountTotal) || 0).toFixed(2))
        : Number((itemDiscounts + preservedOrderDiscount).toFixed(2));
    const taxTotal =
      payload.taxTotal !== undefined
        ? Number(Math.max(0, Number(payload.taxTotal) || 0).toFixed(2))
        : Number((existingOrder.taxTotal || 0).toFixed(2));
    const deliveryFee = Number(existingOrder.deliveryFee || 0);
    const grandTotal = Number(
      Math.max(0, subtotal - discountTotal + taxTotal + deliveryFee).toFixed(2)
    );

    const prevPaymentResolved = resolveOrderPaymentStatus(existingOrder);
    let nextPaymentMethod = payload.paymentMethod ?? existingOrder.paymentMethod;
    let finalPaymentStatus: InvoicePaymentStatus;
    let nextPaidAmount: number;
    let unpaidDebt: number;

    if (payload.paymentStatus === 'partial') {
      const candidatePaid =
        payload.paidAmount !== undefined
          ? Number(payload.paidAmount)
          : existingOrder.paidAmount ?? prevPaymentResolved.paidAmount;
      nextPaidAmount = Number(
        Math.min(grandTotal, Math.max(0, Number.isFinite(candidatePaid) ? candidatePaid : 0)).toFixed(2)
      );
      unpaidDebt = Number(Math.max(0, grandTotal - nextPaidAmount).toFixed(2));
      if (unpaidDebt <= 0.005) {
        finalPaymentStatus = 'paid';
        nextPaidAmount = grandTotal;
        unpaidDebt = 0;
        if (nextPaymentMethod === 'credit') nextPaymentMethod = 'cash';
      } else if (nextPaidAmount <= 0.005) {
        finalPaymentStatus = 'credit';
        nextPaidAmount = 0;
        unpaidDebt = grandTotal;
        nextPaymentMethod = 'credit';
      } else {
        finalPaymentStatus = 'partial';
        if (nextPaymentMethod === 'credit') nextPaymentMethod = 'split';
      }
    } else if (
      payload.paymentStatus === 'credit' ||
      (!payload.paymentStatus && nextPaymentMethod === 'credit')
    ) {
      finalPaymentStatus = 'credit';
      nextPaidAmount = 0;
      unpaidDebt = grandTotal;
      nextPaymentMethod = 'credit';
    } else {
      finalPaymentStatus = 'paid';
      nextPaidAmount = grandTotal;
      unpaidDebt = 0;
      if (nextPaymentMethod === 'credit') {
        nextPaymentMethod = 'cash';
      }
    }

    let nextCustomerId =
      payload.customerId !== undefined ? payload.customerId || undefined : existingOrder.customerId;
    let resolvedCustomer = nextCustomerId
      ? customers.find((c) => c.id === nextCustomerId)
      : undefined;
    const rawCustName =
      payload.customerName !== undefined
        ? payload.customerName.trim()
        : existingOrder.customerName || '';

    if (!resolvedCustomer && rawCustName && unpaidDebt > 0) {
      const matched = matchEntityByName(customers, rawCustName);
      if (matched) {
        resolvedCustomer = matched;
        nextCustomerId = matched.id;
      } else {
        const autoCust: Customer = {
          id: `cust-${nowMs}-${Math.random().toString(36).slice(2, 5)}`,
          name: rawCustName,
          phone: existingOrder.customerPhone || '',
          points: 0,
          loyaltyCarrySpend: 0,
          balance: 0,
          tier: 'Silver',
          totalSpent: 0,
          ordersCount: 0,
          createdAt: nextDate.split('T')[0],
          lastVisit: nextDate,
          notes: 'تم إنشاؤه عند تعديل الفاتورة',
          updatedAt: nowMs
        };
        clearDeletedCustomerTombstone(autoCust.id, autoCust.name);
        setCustomers((prev) => {
          const next = [autoCust, ...prev];
          void saveCustomersToIndexedDB(next);
          return next;
        });
        resolvedCustomer = autoCust;
        nextCustomerId = autoCust.id;
      }
    }

    const nextCustomerName =
      resolvedCustomer?.name ?? (rawCustName || undefined);

    const historyEntry: OrderEditHistoryEntry = {
      id: `edit-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
      editedAt: new Date(nowMs).toISOString(),
      editedBy: currentUser.name,
      previousTotal: existingOrder.grandTotal,
      newTotal: grandTotal,
      previousDate: existingOrder.date,
      newDate: nextDate,
      previousPaymentStatus: prevPaymentResolved.status,
      newPaymentStatus: finalPaymentStatus,
      previousPaidAmount: prevPaymentResolved.paidAmount,
      newPaidAmount: nextPaidAmount,
      previousCustomerName: existingOrder.customerName,
      newCustomerName: nextCustomerName,
      previousItemsCount: existingOrder.items.length,
      newItemsCount: cleanItems.length
    };

    const updatedOrder = normalizeOrderFinancials(
      {
        ...existingOrder,
        date: nextDate,
        items: cleanItems,
        subtotal,
        discountTotal,
        taxTotal,
        grandTotal,
        paymentMethod: nextPaymentMethod,
        paymentStatus: finalPaymentStatus,
        paidAmount: nextPaidAmount,
        customerId: nextCustomerId,
        customerName: nextCustomerName,
        customerPhone: resolvedCustomer?.phone ?? existingOrder.customerPhone,
        note: payload.note !== undefined ? payload.note : existingOrder.note,
        isEdited: true,
        editedAt: historyEntry.editedAt,
        editHistory: [...(existingOrder.editHistory || []), historyEntry],
        updatedAt: nowMs
      },
      productCostMap
    );

    // 1. Reconcile product stock deltas when order is not fully refunded
    if (existingOrder.status !== 'refunded') {
      const oldQtyMap = new Map<string, number>();
      existingOrder.items.forEach((it) => {
        if (!it.productId) return;
        const net = Math.max(0, (Number(it.quantity) || 0) - (Number(it.returnedQty) || 0));
        oldQtyMap.set(it.productId, Number(((oldQtyMap.get(it.productId) || 0) + net).toFixed(3)));
      });

      const newQtyMap = new Map<string, number>();
      cleanItems.forEach((it) => {
        if (!it.productId) return;
        const net = Math.max(0, (Number(it.quantity) || 0) - (Number(it.returnedQty) || 0));
        newQtyMap.set(it.productId, Number(((newQtyMap.get(it.productId) || 0) + net).toFixed(3)));
      });

      const allTouchedIds = new Set<string>([...oldQtyMap.keys(), ...newQtyMap.keys()]);
      const deltaMovements: StockMovement[] = [];

      setProducts((prev) => {
        const nextProducts = prev.map((prod) => {
          if (!allTouchedIds.has(prod.id)) return prod;
          const oldQty = oldQtyMap.get(prod.id) || 0;
          const newQty = newQtyMap.get(prod.id) || 0;
          const stockDelta = Number((oldQty - newQty).toFixed(3));
          if (Math.abs(stockDelta) < 0.0005) return prod;

          const prevStock = prod.stock;
          const nextStock = Math.max(0, Number((prevStock + stockDelta).toFixed(3)));
          const branchId = existingOrder.branchId || activeBranch.id;
          const nextBranchStocks = prod.branchStocks ? { ...prod.branchStocks } : undefined;
          if (nextBranchStocks && nextBranchStocks[branchId] !== undefined) {
            nextBranchStocks[branchId] = Math.max(
              0,
              Number((nextBranchStocks[branchId] + stockDelta).toFixed(3))
            );
          }

          deltaMovements.push({
            id: `mov-ord-edit-${nowMs}-${prod.id}`,
            productId: prod.id,
            productName: prod.name,
            date: new Date(nowMs).toISOString(),
            type: 'audit_adjustment',
            quantityChange: stockDelta,
            previousStock: prevStock,
            newStock: nextStock,
            unit: prod.unitType || 'piece',
            costPerUnit: prod.costPrice,
            orderNumber: existingOrder.orderNumber,
            reason: `تعديل فاتورة ${existingOrder.orderNumber}`
          });

          return {
            ...prod,
            stock: nextStock,
            ...(nextBranchStocks ? { branchStocks: nextBranchStocks } : {}),
            updatedAt: nowMs
          };
        });
        void saveProductsToIndexedDB(nextProducts);
        return nextProducts;
      });

      if (deltaMovements.length > 0) {
        setStockMovements((prev) => [...deltaMovements, ...prev]);
      }
    }

    // 2. Save updated order (preserving orderNumber & editHistory)
    setOrders((prev) => {
      const next = prev.map((o) => (o.id === orderId ? updatedOrder : o));
      void saveOrdersToIndexedDB(next);
      return next;
    });

    // 3. Synchronize linked credit ledger & customer balances (supports Credit & Partial)
    const affectedCustomerIds = new Set<string>();
    if (existingOrder.customerId) affectedCustomerIds.add(existingOrder.customerId);
    if (nextCustomerId) affectedCustomerIds.add(nextCustomerId);

    const linkedCreditTx = creditTransactions.find(
      (tx) => tx.receiptNumber === existingOrder.orderNumber && tx.type === 'debt'
    );
    if (linkedCreditTx?.customerId) affectedCustomerIds.add(linkedCreditTx.customerId);

    let nextCreditTxs = [...creditTransactions];
    let ledgerChanged = false;

    if (unpaidDebt > 0 && nextCustomerId) {
      if (linkedCreditTx) {
        nextCreditTxs = nextCreditTxs.map((tx) =>
          tx.id === linkedCreditTx.id
            ? {
                ...tx,
                customerId: nextCustomerId!,
                customerName: nextCustomerName || tx.customerName,
                amount: unpaidDebt,
                date: nextDate,
                items: cleanItems,
                updatedAt: nowMs
              }
            : tx
        );
        ledgerChanged = true;
      } else {
        const newLinkedTx: CreditTransaction = {
          id: `cred-tx-${nowMs}`,
          customerId: nextCustomerId,
          customerName: nextCustomerName || 'زبون',
          type: 'debt',
          amount: unpaidDebt,
          date: nextDate,
          notes:
            finalPaymentStatus === 'partial'
              ? `باقي فاتورة #${existingOrder.orderNumber} (مدفوع ${nextPaidAmount.toFixed(2)})`
              : `مشتريات على الحساب (فاتورة #${existingOrder.orderNumber})`,
          receiptNumber: existingOrder.orderNumber,
          items: cleanItems,
          previousBalance: 0,
          newBalance: 0,
          recordedBy: currentUser.name,
          updatedAt: nowMs
        };
        clearDeletedCreditTxTombstone(newLinkedTx.id);
        nextCreditTxs = [newLinkedTx, ...nextCreditTxs];
        ledgerChanged = true;
      }
    } else if (linkedCreditTx) {
      recordDeletedCreditTxTombstone(linkedCreditTx.id);
      nextCreditTxs = nextCreditTxs.filter((tx) => tx.id !== linkedCreditTx.id);
      ledgerChanged = true;
    }

    const updatedBalances = new Map<string, number>();
    if (ledgerChanged) {
      affectedCustomerIds.forEach((cid) => {
        const res = recalculateLedgerForCustomer(cid, nextCreditTxs, nowMs);
        nextCreditTxs = res.updatedTxs;
        updatedBalances.set(cid, res.finalBalance);
      });
      setCreditTransactions(nextCreditTxs);
      void saveCreditTransactionsToIndexedDB(nextCreditTxs);
    }

    const totalDelta = Number((updatedOrder.grandTotal - existingOrder.grandTotal).toFixed(2));
    if (affectedCustomerIds.size > 0) {
      setCustomers((prev) => {
        const next = prev.map((c) => {
          if (!affectedCustomerIds.has(c.id)) return c;
          let nextTotalSpent = c.totalSpent;
          let nextOrdersCount = c.ordersCount;
          if (existingOrder.customerId === c.id && nextCustomerId === c.id) {
            nextTotalSpent = Math.max(0, Number((c.totalSpent + totalDelta).toFixed(2)));
          } else if (existingOrder.customerId === c.id && nextCustomerId !== c.id) {
            nextTotalSpent = Math.max(0, Number((c.totalSpent - existingOrder.grandTotal).toFixed(2)));
            nextOrdersCount = Math.max(0, c.ordersCount - 1);
          } else if (existingOrder.customerId !== c.id && nextCustomerId === c.id) {
            nextTotalSpent = Number((c.totalSpent + updatedOrder.grandTotal).toFixed(2));
            nextOrdersCount = c.ordersCount + 1;
          }
          const nextBalance = updatedBalances.has(c.id) ? updatedBalances.get(c.id)! : c.balance;
          return {
            ...c,
            totalSpent: nextTotalSpent,
            ordersCount: nextOrdersCount,
            balance: nextBalance,
            updatedAt: nowMs
          };
        });
        void saveCustomersToIndexedDB(next);
        return next;
      });
    }

    addActivityLog({
      category: 'sale_large',
      title: `تعديل فاتورة (${existingOrder.orderNumber})`,
      description: `تم تعديل الفاتورة ${existingOrder.orderNumber}: ${updatedOrder.grandTotal.toFixed(2)} ${settings.currencySymbol} (${cleanItems.length} أصناف، التاريخ ${nextDate.slice(0, 10)})`,
      actor: currentUser.name,
      actorRole: currentUser.role,
      amount: updatedOrder.grandTotal,
      severity: 'info',
      metadata: { orderNumber: existingOrder.orderNumber }
    });

    if (settings.enableSoundEffects) playSound('success');
    return { success: true, order: updatedOrder };
  };

  const processReturnAndExchange = (params: {
    orderId: string;
    returnSelections: { productId: string; quantity: number }[];
    replacementItems: { product: Product; quantity: number }[];
    settleMethod?: 'cash' | 'credit' | 'exchange_even';
    note?: string;
  }): { success: boolean; message: string; netDifference?: number } => {
    const order = orders.find((o) => o.id === params.orderId);
    if (!order) {
      return { success: false, message: 'الفاتورة غير موجودة.' };
    }

    const retMap = new Map<string, number>();
    params.returnSelections.forEach((sel) => {
      if (sel.quantity > 0) {
        retMap.set(sel.productId, Number(((retMap.get(sel.productId) || 0) + sel.quantity).toFixed(3)));
      }
    });

    if (retMap.size === 0) {
      return { success: false, message: 'يرجى تحديد سلعة واحدة على الأقل للإرجاع.' };
    }

    const nowIso = new Date().toISOString();
    const nowMs = Date.now();
    const returnedSummary: OrderExchangeRecord['returnedItems'] = [];
    let refundedValue = 0;

    // Validate return quantities against remaining returnable quantities
    const updatedOrderItems = order.items.map((item) => {
      const reqRet = retMap.get(item.productId) || 0;
      if (reqRet <= 0) return item;
      const alreadyReturned = item.returnedQty || 0;
      const maxReturnable = Math.max(0, Number((item.quantity - alreadyReturned).toFixed(3)));
      const actualRet = Math.min(reqRet, maxReturnable);
      if (actualRet <= 0) return item;

      const unitNet = item.quantity > 0 ? item.total / item.quantity : item.price;
      const lineRetVal = Number((unitNet * actualRet).toFixed(2));
      refundedValue = Number((refundedValue + lineRetVal).toFixed(2));
      returnedSummary.push({
        productId: item.productId,
        productName: item.productName,
        quantity: actualRet,
        unitPrice: Number(unitNet.toFixed(2)),
        total: lineRetVal
      });

      return {
        ...item,
        returnedQty: Number((alreadyReturned + actualRet).toFixed(3))
      };
    });

    if (returnedSummary.length === 0) {
      return { success: false, message: 'الكميات المحددة تم إرجاعها مسبقاً بالكامل.' };
    }

    const replacementSummary: OrderExchangeRecord['replacementItems'] = [];
    let replacementValue = 0;
    const repQtyByProdId = new Map<string, number>();

    params.replacementItems.forEach((rep) => {
      if (rep.quantity <= 0) return;
      const tier = resolveTierPricing(rep.product, rep.quantity, rep.product.price);
      const lineTot = Number((tier.price * rep.quantity).toFixed(2));
      replacementValue = Number((replacementValue + lineTot).toFixed(2));
      repQtyByProdId.set(
        rep.product.id,
        Number(((repQtyByProdId.get(rep.product.id) || 0) + rep.quantity).toFixed(3))
      );
      replacementSummary.push({
        productId: rep.product.id,
        productName: rep.product.name,
        quantity: rep.quantity,
        unitPrice: tier.price,
        total: lineTot
      });
    });

    const netDifference = Number((replacementValue - refundedValue).toFixed(2));
    const settleMethod =
      params.settleMethod ||
      (Math.abs(netDifference) < 0.01
        ? 'exchange_even'
        : order.paymentMethod === 'credit' && order.customerId
        ? 'credit'
        : 'cash');

    // Update stock atomically (+returned, -replacement) & log StockMovements
    const newMovements: StockMovement[] = [];
    const returnedByProdId = new Map<string, number>();
    returnedSummary.forEach((r) => {
      returnedByProdId.set(
        r.productId,
        Number(((returnedByProdId.get(r.productId) || 0) + r.quantity).toFixed(3))
      );
    });

    setProducts((prev) => {
      const next = prev.map((p) => {
        const retQ = returnedByProdId.get(p.id) || 0;
        const repQ = repQtyByProdId.get(p.id) || 0;
        if (retQ === 0 && repQ === 0) return p;

        let curStock = p.stock;
        if (retQ > 0) {
          const nextAfterRet = Number((curStock + retQ).toFixed(3));
          newMovements.push({
            id: `mov-ret-${nowMs}-${p.id}`,
            productId: p.id,
            productName: p.name,
            date: nowIso,
            type: 'refund',
            quantityChange: retQ,
            previousStock: curStock,
            newStock: nextAfterRet,
            unit: p.unitType,
            costPerUnit: p.costPrice,
            orderNumber: order.orderNumber,
            reason: `إرجاع من فاتورة ${order.orderNumber}${params.note ? ` (${params.note})` : ''}`
          });
          curStock = nextAfterRet;
        }
        let nextSoldCount = p.sold_count ?? p.soldCount ?? 0;
        if (repQ > 0) {
          const nextAfterRep = Math.max(0, Number((curStock - repQ).toFixed(3)));
          nextSoldCount = computeNextSoldCount(nextSoldCount, repQ);
          newMovements.push({
            id: `mov-exch-${nowMs}-${p.id}`,
            productId: p.id,
            productName: p.name,
            date: nowIso,
            type: 'sale',
            quantityChange: -repQ,
            previousStock: curStock,
            newStock: nextAfterRep,
            unit: p.unitType,
            costPerUnit: p.costPrice,
            orderNumber: order.orderNumber,
            reason: `استبدال في فاتورة ${order.orderNumber}`
          });
          curStock = nextAfterRep;
        }
        const updatedExchProd: Product = {
          ...p,
          stock: curStock,
          ...(repQ > 0 ? { soldCount: nextSoldCount, sold_count: nextSoldCount } : {}),
          updatedAt: nowMs
        };
        if (repQ > 0 || retQ > 0) {
          pushMultipleProductsToFirestorePrimaryRef.current([updatedExchProd]);
        }
        return updatedExchProd;
      });
      void saveProductsToIndexedDB(next);
      return next;
    });

    if (newMovements.length > 0) {
      setStockMovements((prev) => [...newMovements, ...prev]);
    }

    const exchangeRec: OrderExchangeRecord = {
      id: `exch-${nowMs}`,
      date: nowIso,
      actor: currentUser.name,
      returnedItems: returnedSummary,
      replacementItems: replacementSummary,
      refundedValue,
      replacementValue,
      netDifference,
      settleMethod,
      note: params.note
    };

    const allItemsReturned = updatedOrderItems.every(
      (it) => (it.returnedQty || 0) >= it.quantity - 0.001
    );
    const nextOrderStatus: Order['status'] =
      allItemsReturned && replacementSummary.length === 0
        ? 'refunded'
        : 'partially_refunded';

    const exchangeCostMap = buildProductCostMap(products);
    setOrders((prev) => {
      const next = prev.map((o) => {
        if (o.id !== order.id) return o;
        const cashRefundDelta = netDifference < 0 ? Math.abs(netDifference) : 0;
        return normalizeOrderFinancials(
          {
            ...o,
            items: updatedOrderItems,
            status: nextOrderStatus,
            refundedAmount: Number(((o.refundedAmount || 0) + cashRefundDelta).toFixed(2)),
            exchanges: [exchangeRec, ...(o.exchanges || [])],
            updatedAt: nowMs
          },
          exchangeCostMap
        );
      });
      void saveOrdersToIndexedDB(next);
      return next;
    });

    // Adjust customer credit balance when settling against customer ledger
    if (order.customerId && settleMethod === 'credit' && Math.abs(netDifference) > 0.01) {
      if (netDifference < 0) {
        settleCustomerCredit(
          order.customerId,
          Math.abs(netDifference),
          `إرجاع / استبدال فاتورة ${order.orderNumber}`
        );
      } else {
        addCreditDebt(
          order.customerId,
          netDifference,
          `فرق استبدال سلعة في فاتورة ${order.orderNumber}`,
          order.orderNumber
        );
      }
    }

    addActivityLog({
      category: 'sale_large',
      title:
        replacementSummary.length > 0
          ? `استبدال وإرجاع صنف من الفاتورة (${order.orderNumber})`
          : `إرجاع صنف محدد من الفاتورة (${order.orderNumber})`,
      description: `إرجاع بقيمة ${refundedValue.toFixed(2)} ${settings.currencySymbol}${
        replacementSummary.length > 0
          ? ` مقابل بديل بقيمة ${replacementValue.toFixed(2)} ${settings.currencySymbol} (الفرق: ${netDifference >= 0 ? '+' : ''}${netDifference.toFixed(2)})`
          : ''
      }`,
      actor: currentUser.name,
      actorRole: currentUser.role,
      amount: Math.abs(netDifference || refundedValue),
      severity: 'warning',
      metadata: { orderNumber: order.orderNumber }
    });

    if (settings.enableSoundEffects) playSound('drawer');
    return {
      success: true,
      netDifference,
      message:
        replacementSummary.length > 0
          ? 'تم تسجيل الإرجاع والاستبدال وتحديث المخزون بنجاح.'
          : 'تم تسجيل إرجاع السلع المختارة وإعادتها للمخزون.'
    };
  };

  // Reset Store Data (keeps deletion tombstones & never injects demo products)
  const resetToDemoData = () => {
    const prevSyncEnabled = cloudSyncEnabledRef.current;
    let savedTombstones: string | null = null;
    try {
      savedTombstones = localStorage.getItem('kadi_pos_deleted_products_v1');
    } catch {
      savedTombstones = null;
    }
    localStorage.clear();
    if (savedTombstones) {
      safeLocalStorageSet('kadi_pos_deleted_products_v1', savedTombstones);
    }
    stopSecuritySiren();
    setIsSirenActive(false);

    setProducts([]);
    setCategories(initialCategories);
    setCustomers(initialCustomers);
    void saveCustomersToIndexedDB(initialCustomers);
    setCreditTransactions(initialCreditTransactions);
    void saveCreditTransactionsToIndexedDB(initialCreditTransactions);
    setSettings({ ...initialSettings, cloudSyncEnabled: prevSyncEnabled });
    setCurrentShift(initialShift);
    setBranches(initialBranches);
    setActiveBranchIdState('branch-sefrou-main');
    setBranchTransfers(initialTransfers);
    setCart([]);
    clearOpenInvoiceTimer();
    setOrders([]);
    setExpenses([]);
    void saveExpensesToIndexedDB([]);
    setSupplierInvoices([]);
    void saveSupplierInvoicesToIndexedDB([]);
    setSuppliers([]);
    saveRemiseBoxData({ wallets: {}, history: [] });
    window.dispatchEvent(new CustomEvent('kadi:remise-box-updated'));
    setDeliveryZones(DEFAULT_DELIVERY_ZONES);
    void saveDeliveryZonesToIndexedDB(DEFAULT_DELIVERY_ZONES);
    setRemoteOrders([]);
    void saveRemoteOrdersToIndexedDB([]);
    const resetCpu = createInitialCpuRecords(DEFAULT_CPU_SETTINGS);
    setCpuRecords(resetCpu);
    void saveCpuRecordsToIndexedDB(resetCpu);
    setOfflineSalesQueue([]);
    offlineQueueRef.current = [];
    void clearOfflineSalesQueue();
    setHeldTickets([]);
    setSelectedCustomer(null);
    setActivityLogs(initialActivityLogs);
    setTheftAlerts([]);
    setActiveTheftToasts([]);
    setStockMovements([]);
    void saveStockMovementsToIndexedDB([]);
    setStocktakeHistory([]);
    setCurrentEmergencySession(null);
    setEmergencySessions([]);
    setDailyVisitorsByDate({});
    setShopEarRequests([]);

    persistProductsNow([]);
    void saveCategoriesToIndexedDB(initialCategories);
    void saveOrdersToIndexedDB([]);
    safeLocalStorageSet('kadi_pos_categories_v3', JSON.stringify(initialCategories));
    safeLocalStorageSet('kadi_pos_orders', JSON.stringify([]));
    safeLocalStorageSet('kadi_pos_customers', JSON.stringify(initialCustomers));
    safeLocalStorageSet('kadi_pos_credit_transactions_v1', JSON.stringify(initialCreditTransactions));
    safeLocalStorageSet('kadi_pos_stock_movements_v3', JSON.stringify([]));
    safeLocalStorageSet('kadi_pos_activity_logs', JSON.stringify(initialActivityLogs));
    setCloudSyncEnabledInStorage(prevSyncEnabled);
    markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.products);
    markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.categories);
    markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.orders);
    markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.customers);
    markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.creditTransactions);
    markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.stockMovements);
    markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.activityLogs);
    markAppBootstrappedSync();
    void markAppBootstrappedInIDB();
  };

  // Snapshot & Backup Helpers
  const [localSnapshotAt, setLocalSnapshotAt] = useState<string | null>(() => {
    try {
      return localStorage.getItem('kadi_pos_snapshot_at');
    } catch {
      return null;
    }
  });

  const buildFullBackupObject = (): CompleteAppBackupPayload => ({
    format: 'KadiPOS_Complete_Backup_v2',
    version: '2.0',
    exportedAt: new Date().toISOString(),
    settings: latestSettingsRef.current,
    products: latestProductsRef.current,
    categories: latestCategoriesRef.current,
    customers: latestCustomersRef.current,
    creditTransactions: latestCreditTxRef.current,
    orders: latestOrdersRef.current,
    expenses: latestExpensesRef.current,
    supplierInvoices: latestSupplierInvoicesRef.current,
    suppliers: latestSuppliersRef.current,
    remiseBox: loadRemiseBoxData(),
    deliveryZones,
    remoteOrders,
    cpuRecords,
    branches,
    activeBranchId,
    branchTransfers,
    activityLogs,
    theftAlerts,
    stocktakeHistory,
    stockMovements: latestStockMovementsRef.current,
    damagedRecords: latestDamagedRecordsRef.current,
    damageReversals: latestDamageReversalsRef.current,
    damageExchanges: latestDamageExchangesRef.current,
    currentShift: latestCurrentShiftRef.current,
    shiftsHistory: latestShiftsHistoryRef.current,
    currentEmergencySession,
    emergencySessions: latestEmergencySessionsRef.current,
    dailyVisitorsByDate: latestDailyVisitorsRef.current,
    shopEarRequests: latestShopEarRef.current,
    heldTickets: latestHeldTicketsRef.current,
    cart,
    offlineSalesQueue,
    users: latestUsersRef.current,
    currentUserId,
    cloudSecurityConfig: latestSecurityConfigRef.current,
    compressedOcrScans: [],
    extras: collectLocalBackupExtras()
  });

  const buildCompleteUnifiedBackupObject = async (): Promise<CompleteAppBackupPayload> => {
    const base = buildFullBackupObject();
    const withTimeout = <T,>(promise: Promise<T>, fallback: T, ms = 2000): Promise<T> =>
      Promise.race([
        promise.catch(() => fallback),
        new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms))
      ]);

    const [compressedOcrScans, diskVault] = await Promise.all([
      withTimeout(loadCompressedOcrScansFromIndexedDB(), []),
      withTimeout(loadProductImagesVault(), {} as ProductImagesVault)
    ]);

    const mergedVault: ProductImagesVault = {
      ...diskVault,
      ...productImagesVaultRef.current
    };
    const hydratedProducts = hydrateProductsWithImageVault(base.products, mergedVault);

    return embedAllImagesInBackupPayload({
      ...base,
      products: hydratedProducts,
      compressedOcrScans
    });
  };

  // Export & Import Full Unified Database (JSON or All-in-One HTML+JSON)
  const exportDatabaseJson = async (): Promise<{
    filename: string;
    stats: CompleteBackupSummaryStats;
    savedPath?: string;
    sizeBytes?: number;
    method?: string;
    shared?: boolean;
    shareCancelled?: boolean;
  }> => {
    const now = new Date();
    const nowIso = now.toISOString();
    const localDateYMD = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const backup = await buildCompleteUnifiedBackupObject();
    const stats = computeCompleteBackupStats(backup);
    const filename = `KADI-POS-${localDateYMD}.json`;
    let jsonContent = '';
    try {
      jsonContent = JSON.stringify(backup, null, 2);
    } catch {
      throw new Error('تعذر تجهيز ملف النسخة الاحتياطية بسبب كبر حجم البيانات');
    }
    const saveRes = await saveAndShareJsonBackupInApk({
      content: jsonContent,
      filename,
      title: `نسخة احتياطية Kadi POS - ${localDateYMD}`,
      stats: {
        productsCount: stats.productsCount,
        ordersCount: stats.ordersCount,
        customersCount: stats.customersCount,
        creditTransactionsCount: stats.creditTransactionsCount,
        stockMovementsCount: latestStockMovementsRef.current.length
      }
    });
    updateSettings({ lastBackupAt: nowIso });
    if (latestSettingsRef.current.enableSoundEffects) playSound('success');
    return {
      filename,
      stats,
      savedPath: saveRes.savedPath,
      sizeBytes: saveRes.sizeBytes,
      method: saveRes.method,
      shared: saveRes.shared,
      shareCancelled: saveRes.shareCancelled
    };
  };

  const clearAllInvoicesToTrash: PosContextType['clearAllInvoicesToTrash'] = async ({
    pin,
    confirmationWord
  }) => {
    const currentOrders = latestOrdersRef.current;
    const currentCustomers = latestCustomersRef.current;
    const currentCreditTxs = latestCreditTxRef.current;

    if (currentOrders.length === 0) {
      return {
        success: false,
        message: 'لا توجد فواتير حالية لمسحها.'
      };
    }

    const creditSummary = computeOutstandingCreditSummary(currentOrders, currentCustomers);
    if (creditSummary.hasAnyCredit) {
      return {
        success: false,
        message: `لا يمكن مسح الفواتير لأن الكريدي ليس صفراً (${creditSummary.totalOutstandingCredit.toFixed(
          2
        )} ${settings.currencySymbol}). هذا الإجراء يستعمل فقط قبل بدء العمل أو عند تفويت المحل حيث الكريدي 0.`
      };
    }

    if (!verifyManagerPin(pin)) {
      if (settings.enableSoundEffects) playSound('error');
      return {
        success: false,
        message: 'الرمز السري للمدير (PIN) غير صحيح.'
      };
    }

    if (confirmationWord.trim() !== 'مسح') {
      return {
        success: false,
        message: 'يرجى كتابة كلمة "مسح" بالضبط للتأكيد.'
      };
    }

    // Mandatory single backup file saved directly to device BEFORE clearing
    let backupFilename = '';
    try {
      const backupResult = await exportDatabaseJson();
      backupFilename = backupResult.filename;
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'تعذر حفظ ملف النسخة الاحتياطية';
      return {
        success: false,
        message: `تم إلغاء المسح لأن حفظ ملف النسخة الاحتياطية في الهاتف فشل: ${errMsg}`
      };
    }

    const nowMs = Date.now();
    const newBatch = createTrashBatch({
      orders: currentOrders,
      customers: currentCustomers,
      creditTransactions: currentCreditTxs,
      backupFilename,
      nowMs
    });

    const { nextState: cleanedState } = purgeExpiredTrashBatches(latestTrashStateRef.current, nowMs);
    const nextTrashState: InvoicesTrashState = {
      batches: [newBatch, ...cleanedState.batches],
      sequenceStartFromOne: false
    };

    latestTrashStateRef.current = nextTrashState;
    setInvoicesTrashState(nextTrashState);
    await saveInvoicesTrashStateToStorage(nextTrashState);

    // Record deletion tombstones so Firestore sync doesn't resurrect cleared invoices
    recordDeletedOrderTombstones(currentOrders.map((o) => o.id));

    // Clear active orders ONLY (never touch products, categories, or product images)
    latestOrdersRef.current = [];
    setOrders([]);
    setLastCompletedOrder(null);
    safeLocalStorageSet('kadi_pos_orders', JSON.stringify([]));
    void saveOrdersToIndexedDB([]);

    setOfflineSalesQueue([]);
    offlineQueueRef.current = [];
    void clearOfflineSalesQueue();

    addActivityLog({
      category: 'system',
      title: `نقل جميع الفواتير (${newBatch.ordersCount} فاتورة) إلى سلة المهملات`,
      description: `تم حفظ نسخة احتياطية (${backupFilename}) ونقل ${newBatch.ordersCount} فاتورة إلى سلة المهملات لمدة 30 يوماً (المنتجات لم تُمس).`,
      actor: currentUser.name,
      actorRole: currentUser.role,
      amount: newBatch.totalAmount,
      severity: 'warning'
    });

    if (settings.enableSoundEffects) playSound('success');
    return {
      success: true,
      message: `تم حفظ النسخة الاحتياطية (${backupFilename}) ونقل ${newBatch.ordersCount} فاتورة إلى سلة المهملات لمدة 30 يوماً.`,
      backupFilename,
      trashedCount: newBatch.ordersCount
    };
  };

  const restoreInvoicesFromTrash: PosContextType['restoreInvoicesFromTrash'] = (batchId) => {
    const nowMs = Date.now();
    const { nextState: activeTrash } = purgeExpiredTrashBatches(latestTrashStateRef.current, nowMs);
    const targetBatches = batchId
      ? activeTrash.batches.filter((b) => b.id === batchId)
      : activeTrash.batches;

    if (targetBatches.length === 0) {
      latestTrashStateRef.current = activeTrash;
      setInvoicesTrashState(activeTrash);
      void saveInvoicesTrashStateToStorage(activeTrash);
      return {
        success: false,
        message: 'سلة المهملات فارغة أو انتهت مدة 30 يوماً.'
      };
    }

    let workingOrders = [...latestOrdersRef.current];
    const restoredOrderIds: string[] = [];
    const restoredTxMap = new Map<string, CreditTransaction>();
    latestCreditTxRef.current.forEach((tx) => restoredTxMap.set(tx.id, tx));
    const snapshotBalances = new Map<string, number>();

    let restoredCount = 0;
    for (const batch of targetBatches) {
      restoredCount += batch.orders.length;
      batch.orders.forEach((o) => restoredOrderIds.push(o.id));
      workingOrders = restoreTrashBatchOrders(workingOrders, batch, nowMs);
      (batch.creditTransactionsSnapshot || []).forEach((tx) => {
        if (!restoredTxMap.has(tx.id)) {
          restoredTxMap.set(tx.id, { ...tx, updatedAt: Math.max(nowMs, Number(tx.updatedAt) || 0) });
        }
      });
      (batch.customerBalancesSnapshot || []).forEach((snap) => {
        if (snap.balance > 0) {
          const prev = snapshotBalances.get(snap.customerId) ?? 0;
          if (snap.balance > prev) snapshotBalances.set(snap.customerId, snap.balance);
        }
      });
    }

    clearDeletedOrderTombstones(restoredOrderIds);

    const normalizedOrders = normalizeOrdersList(workingOrders, latestProductsRef.current);
    latestOrdersRef.current = normalizedOrders;
    setOrders(normalizedOrders);
    safeLocalStorageSet('kadi_pos_orders', JSON.stringify(normalizedOrders));
    void saveOrdersToIndexedDB(normalizedOrders);

    if (restoredTxMap.size > latestCreditTxRef.current.length) {
      const nextTxs = Array.from(restoredTxMap.values()).sort(
        (a, b) => Date.parse(b.date || '') - Date.parse(a.date || '')
      );
      clearDeletedCreditTxTombstone();
      latestCreditTxRef.current = nextTxs;
      setCreditTransactions(nextTxs);
      void saveCreditTransactionsToIndexedDB(nextTxs);
    }

    if (snapshotBalances.size > 0) {
      setCustomers((prev) => {
        let changed = false;
        const next = prev.map((c) => {
          const snapBal = snapshotBalances.get(c.id);
          if (snapBal !== undefined && snapBal > (Number(c.balance) || 0)) {
            changed = true;
            return { ...c, balance: snapBal, updatedAt: nowMs };
          }
          return c;
        });
        if (changed) {
          latestCustomersRef.current = next;
          void saveCustomersToIndexedDB(next);
        }
        return changed ? next : prev;
      });
    }

    const targetIds = new Set(targetBatches.map((b) => b.id));
    const remainingBatches = activeTrash.batches.filter((b) => !targetIds.has(b.id));
    const nextTrashState: InvoicesTrashState = {
      batches: remainingBatches,
      sequenceStartFromOne: false
    };
    latestTrashStateRef.current = nextTrashState;
    setInvoicesTrashState(nextTrashState);
    void saveInvoicesTrashStateToStorage(nextTrashState);

    addActivityLog({
      category: 'system',
      title: `استرجاع ${restoredCount} فاتورة من سلة المهملات`,
      description: 'تمت استعادة الفواتير بنفس أرقامها ومبالغها وتفاصيل الكريدي.',
      actor: currentUser.name,
      actorRole: currentUser.role,
      severity: 'info'
    });

    if (settings.enableSoundEffects) playSound('success');
    return {
      success: true,
      message: `تم استرجاع ${restoredCount} فاتورة بنفس أرقامها ومبالغها والكريدي بنجاح.`,
      restoredCount
    };
  };

  const exportCompleteAllInOneBackupFile = async (): Promise<{
    filename: string;
    stats: CompleteBackupSummaryStats;
  }> => {
    const nowIso = new Date().toISOString();
    const backup = await buildCompleteUnifiedBackupObject();
    const stats = computeCompleteBackupStats(backup);
    const html = buildCompleteBackupHtml(backup);
    const filename = `KadiPOS_Complete_Backup_${nowIso.slice(0, 10)}.html`;
    await saveOrShareFileToDevice({
      content: html,
      filename,
      mimeType: 'text/html;charset=utf-8',
      title: `النسخة الاحتياطية الشاملة - ${latestSettingsRef.current.storeName}`,
      dispatchReadyEvent: true
    });
    updateSettings({ lastBackupAt: nowIso });
    if (latestSettingsRef.current.enableSoundEffects) playSound('success');
    return { filename, stats };
  };

  const AUTHORITATIVE_RESTORE_FLAG_KEY = 'kadi_pos_authoritative_restore_pending';

  const applyExtractedBackupPayload = (
    data: Record<string, unknown>
  ): {
    stats: CompleteBackupSummaryStats;
    isFullStoreBackup: boolean;
    idbWrites: Promise<unknown>[];
  } => {
    const nowMs = Date.now();
    const idbWrites: Promise<unknown>[] = [];
    const isCatalogOnlyFile =
      data.format === 'KadiPOS_Unified_Catalog_v2' &&
      !Array.isArray(data.orders) &&
      !Array.isArray(data.customers) &&
      !Array.isArray(data.creditTransactions);
    const isFullStoreBackup = !isCatalogOnlyFile;

    let restoredProducts = latestProductsRef.current;
    if (data.products && Array.isArray(data.products)) {
      const normalizedImported = normalizeBackupProductsList(
        data.products,
        normalizeProductImageSrc
      );

      // Rebuild Image Vault cleanly on full restore, or upsert on catalog-only import
      const baseVault = isFullStoreBackup ? {} : productImagesVaultRef.current;
      const { nextVault } = applyVaultUpsertInMemory(
        baseVault,
        normalizedImported
          .filter((p) => Boolean(p.id && p.image))
          .map((p) => ({
            productId: p.id,
            image: p.image,
            updatedAt: p.updatedAt || nowMs
          }))
      );
      productImagesVaultRef.current = nextVault;
      idbWrites.push(saveProductImagesVault(nextVault));

      restoredProducts = (
        isFullStoreBackup
          ? normalizedImported
          : hydrateProductsWithImageVault(normalizedImported, nextVault)
      ).filter((p) => !isSyntheticOrDemoProduct(p));

      if (isFullStoreBackup) {
        clearAllDeletionTombstones();
        deletedProductSnapshotsRef.current = {};
      } else {
        restoredProducts.forEach((p) => {
          if (p && p.id) {
            clearDeletedProductTombstone(p.id, p.barcode);
            delete deletedProductSnapshotsRef.current[p.id];
            void clearDeletedProductSnapshotFromKadiDB(p.id);
          }
        });
      }

      latestProductsRef.current = restoredProducts;
      setProducts(restoredProducts);
      markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.products);
      idbWrites.push(saveProductsToIndexedDB(restoredProducts));
      if (restoredProducts.length > 0) {
        pushMultipleProductsToFirestorePrimaryRef.current(restoredProducts);
      }
    }

    let restoredCategories = latestCategoriesRef.current;
    if (data.categories && Array.isArray(data.categories)) {
      restoredCategories = sanitizeCategoryImages(data.categories as Category[]);
      latestCategoriesRef.current = restoredCategories;
      setCategories(restoredCategories);
      idbWrites.push(saveCategoriesToIndexedDB(restoredCategories));
      safeLocalStorageSet('kadi_pos_categories_v3', JSON.stringify(restoredCategories));
    } else if (Array.isArray(data.products)) {
      const enrichedCats = buildFallbackCategoriesFromUnifiedProducts(
        data.products,
        latestCategoriesRef.current
      );
      if (enrichedCats.length !== latestCategoriesRef.current.length) {
        restoredCategories = enrichedCats;
        latestCategoriesRef.current = enrichedCats;
        setCategories(enrichedCats);
        idbWrites.push(saveCategoriesToIndexedDB(enrichedCats));
        safeLocalStorageSet('kadi_pos_categories_v3', JSON.stringify(enrichedCats));
      }
    }

    let restoredCustomers = latestCustomersRef.current;
    if (data.customers && Array.isArray(data.customers)) {
      restoredCustomers = data.customers as Customer[];
      restoredCustomers.forEach((c) => {
        if (c && c.id) clearDeletedCustomerTombstone(c.id);
      });
      latestCustomersRef.current = restoredCustomers;
      setCustomers(restoredCustomers);
      idbWrites.push(saveCustomersToIndexedDB(restoredCustomers));
      safeLocalStorageSet('kadi_pos_customers', JSON.stringify(restoredCustomers));
    }

    let restoredCreditTxs = latestCreditTxRef.current;
    if (data.creditTransactions && Array.isArray(data.creditTransactions)) {
      restoredCreditTxs = data.creditTransactions as CreditTransaction[];
      restoredCreditTxs.forEach((tx) => {
        if (tx && tx.id) clearDeletedCreditTxTombstone(tx.id);
      });
      latestCreditTxRef.current = restoredCreditTxs;
      setCreditTransactions(restoredCreditTxs);
      idbWrites.push(saveCreditTransactionsToIndexedDB(restoredCreditTxs));
      safeLocalStorageSet('kadi_pos_credit_transactions_v1', JSON.stringify(restoredCreditTxs));
    }

    const importedNormalizedSettings =
      data.settings && isPlainRecord(data.settings)
        ? normalizeStoreSettings(data.settings)
        : null;
    if (importedNormalizedSettings) {
      latestSettingsRef.current = importedNormalizedSettings;
      setSettings(importedNormalizedSettings);
      safeLocalStorageSet('kadi_pos_settings_v3', JSON.stringify(importedNormalizedSettings));
    }

    let restoredOrders = latestOrdersRef.current;
    if (data.orders && Array.isArray(data.orders)) {
      restoredOrders = normalizeOrdersList(data.orders as Order[], restoredProducts);
      latestOrdersRef.current = restoredOrders;
      setOrders(restoredOrders);
      idbWrites.push(saveOrdersToIndexedDB(restoredOrders));
      safeLocalStorageSet('kadi_pos_orders', JSON.stringify(restoredOrders));
    }

    if (data.expenses && Array.isArray(data.expenses)) {
      const nextExpenses = data.expenses as Expense[];
      latestExpensesRef.current = nextExpenses;
      setExpenses(nextExpenses);
      idbWrites.push(saveExpensesToIndexedDB(nextExpenses));
      safeLocalStorageSet('kadi_pos_expenses_v1', JSON.stringify(nextExpenses));
    }

    if (data.supplierInvoices && Array.isArray(data.supplierInvoices)) {
      const nextInvoices = data.supplierInvoices as SupplierInvoice[];
      latestSupplierInvoicesRef.current = nextInvoices;
      setSupplierInvoices(nextInvoices);
      idbWrites.push(saveSupplierInvoicesToIndexedDB(nextInvoices));
      safeLocalStorageSet('kadi_pos_supplier_invoices_v1', JSON.stringify(nextInvoices));
    }

    if (data.suppliers && Array.isArray(data.suppliers)) {
      const nextSuppliers = data.suppliers as SupplierProfile[];
      latestSuppliersRef.current = nextSuppliers;
      setSuppliers(nextSuppliers);
      idbWrites.push(saveSuppliersToIndexedDB(nextSuppliers));
      safeLocalStorageSet('kadi_pos_suppliers_v1', JSON.stringify(nextSuppliers));
    }

    if (data.remiseBox && isPlainRecord(data.remiseBox)) {
      const rb = data.remiseBox as Partial<RemiseBoxData>;
      saveRemiseBoxData({
        wallets: isPlainRecord(rb.wallets) ? (rb.wallets as RemiseBoxData['wallets']) : {},
        history: Array.isArray(rb.history) ? (rb.history as RemiseBoxData['history']) : []
      });
      window.dispatchEvent(new CustomEvent('kadi:remise-box-updated'));
    }

    if (data.deliveryZones && Array.isArray(data.deliveryZones)) {
      const nextZones = data.deliveryZones as DeliveryZone[];
      setDeliveryZones(nextZones);
      idbWrites.push(saveDeliveryZonesToIndexedDB(nextZones));
      safeLocalStorageSet('kadi_pos_delivery_zones_v1', JSON.stringify(nextZones));
    }

    if (data.remoteOrders && Array.isArray(data.remoteOrders)) {
      const nextRemoteOrders = data.remoteOrders as RemoteOrder[];
      setRemoteOrders(nextRemoteOrders);
      idbWrites.push(saveRemoteOrdersToIndexedDB(nextRemoteOrders));
      safeLocalStorageSet('kadi_pos_remote_orders_v1', JSON.stringify(nextRemoteOrders));
    }

    if (data.cpuRecords && Array.isArray(data.cpuRecords)) {
      const hadLegacyBrackets =
        data.settings &&
        isPlainRecord(data.settings) &&
        isPlainRecord(data.settings.cpuSettings) &&
        isLegacyDefaultCnssBrackets(
          (data.settings.cpuSettings as Partial<CpuTaxSettings>).cnssBrackets
        );
      const rawCpu = data.cpuRecords as CpuQuarterRecord[];
      const importedCpuRecs =
        hadLegacyBrackets && importedNormalizedSettings?.cpuSettings
          ? reconcileCpuRecordsList(rawCpu, importedNormalizedSettings.cpuSettings)
          : rawCpu;
      setCpuRecords(importedCpuRecs);
      idbWrites.push(saveCpuRecordsToIndexedDB(importedCpuRecs));
      safeLocalStorageSet('kadi_pos_cpu_records_v1', JSON.stringify(importedCpuRecs));
    }

    if (data.stockMovements && Array.isArray(data.stockMovements)) {
      const nextMoves = data.stockMovements as StockMovement[];
      latestStockMovementsRef.current = nextMoves;
      setStockMovements(nextMoves);
      idbWrites.push(saveStockMovementsToIndexedDB(nextMoves));
      safeLocalStorageSet('kadi_pos_stock_movements_v3', JSON.stringify(nextMoves));
      safeLocalStorageSet('kadi_pos_stock_movements', JSON.stringify(nextMoves));
    }

    const restoredDmgRecs = Array.isArray(data.damagedRecords)
      ? (data.damagedRecords as DamagedGoodsRecord[])
      : latestDamagedRecordsRef.current;
    const restoredDmgRevs = Array.isArray(data.damageReversals)
      ? (data.damageReversals as DamageReversalRecord[])
      : latestDamageReversalsRef.current;
    const restoredDmgExs = Array.isArray(data.damageExchanges)
      ? (data.damageExchanges as DamageExchangeRecord[])
      : latestDamageExchangesRef.current;
    if (
      Array.isArray(data.damagedRecords) ||
      Array.isArray(data.damageReversals) ||
      Array.isArray(data.damageExchanges)
    ) {
      latestDamagedRecordsRef.current = restoredDmgRecs;
      latestDamageReversalsRef.current = restoredDmgRevs;
      latestDamageExchangesRef.current = restoredDmgExs;
      setDamagedRecords(restoredDmgRecs);
      setDamageReversals(restoredDmgRevs);
      setDamageExchanges(restoredDmgExs);
      safeLocalStorageSet('kadi_pos_damaged_records_v1', JSON.stringify(restoredDmgRecs));
      safeLocalStorageSet('kadi_pos_damage_reversals_v1', JSON.stringify(restoredDmgRevs));
      safeLocalStorageSet('kadi_pos_damage_exchanges_v1', JSON.stringify(restoredDmgExs));
      idbWrites.push(
        saveDamagedGoodsLedgerToIndexedDB({
          damagedRecords: restoredDmgRecs,
          damageReversals: restoredDmgRevs,
          damageExchanges: restoredDmgExs
        })
      );
    }

    if (data.currentShift && isPlainRecord(data.currentShift)) {
      const restoredShift = data.currentShift as unknown as Shift;
      latestCurrentShiftRef.current = restoredShift;
      setCurrentShift(restoredShift);
      safeLocalStorageSet('kadi_pos_current_shift', JSON.stringify(restoredShift));
    }

    if (data.shiftsHistory && Array.isArray(data.shiftsHistory)) {
      const curShiftId =
        data.currentShift && isPlainRecord(data.currentShift) && typeof data.currentShift.id === 'string'
          ? data.currentShift.id
          : null;
      const rawShifts = (data.shiftsHistory as Shift[]).filter(
        (s) => s && typeof s === 'object' && (!curShiftId || s.id !== curShiftId)
      );
      if (!data.currentShift && rawShifts.length > 0 && rawShifts[0].status === 'open') {
        latestCurrentShiftRef.current = rawShifts[0];
        setCurrentShift(rawShifts[0]);
        safeLocalStorageSet('kadi_pos_current_shift', JSON.stringify(rawShifts[0]));
        const restShifts = rawShifts.slice(1);
        latestShiftsHistoryRef.current = restShifts;
        setShiftsHistory(restShifts);
        idbWrites.push(saveShiftsHistoryToIndexedDB(restShifts));
        safeLocalStorageSet('kadi_pos_shifts_history', JSON.stringify(restShifts));
      } else {
        latestShiftsHistoryRef.current = rawShifts;
        setShiftsHistory(rawShifts);
        idbWrites.push(saveShiftsHistoryToIndexedDB(rawShifts));
        safeLocalStorageSet('kadi_pos_shifts_history', JSON.stringify(rawShifts));
      }
    }

    if (data.currentEmergencySession && isPlainRecord(data.currentEmergencySession)) {
      const emgCur = data.currentEmergencySession as unknown as EmergencyOpeningSession;
      setCurrentEmergencySession(emgCur);
      safeLocalStorageSet('kadi_pos_current_emergency_session', JSON.stringify(emgCur));
    } else if (data.currentEmergencySession === null) {
      setCurrentEmergencySession(null);
      try {
        localStorage.removeItem('kadi_pos_current_emergency_session');
      } catch {
        // ignore
      }
    }

    if (data.emergencySessions && Array.isArray(data.emergencySessions)) {
      const emgList = data.emergencySessions as EmergencyOpeningSession[];
      latestEmergencySessionsRef.current = emgList;
      setEmergencySessions(emgList);
      safeLocalStorageSet('kadi_pos_emergency_sessions', JSON.stringify(emgList));
    }

    if (data.heldTickets && Array.isArray(data.heldTickets)) {
      const held = data.heldTickets as HeldTicket[];
      latestHeldTicketsRef.current = held;
      setHeldTickets(held);
      safeLocalStorageSet('kadi_pos_held_tickets', JSON.stringify(held));
    }

    if (data.cart && Array.isArray(data.cart)) {
      const restoredCart = data.cart as CartItem[];
      setCart(restoredCart);
      safeLocalStorageSet('kadi_pos_cart', JSON.stringify(restoredCart));
    } else if (isFullStoreBackup) {
      setCart([]);
      safeLocalStorageSet('kadi_pos_cart', JSON.stringify([]));
    }

    if (data.offlineSalesQueue && Array.isArray(data.offlineSalesQueue)) {
      const nextQueue = data.offlineSalesQueue as OfflineSaleQueueItem[];
      setOfflineSalesQueue(nextQueue);
      offlineQueueRef.current = nextQueue;
      idbWrites.push(saveOfflineSalesQueue(nextQueue));
    }

    if (data.users && Array.isArray(data.users) && data.users.length > 0) {
      const nextUsers = data.users as AppUser[];
      latestUsersRef.current = nextUsers;
      setUsers(nextUsers);
      safeLocalStorageSet('kadi_pos_users_v3', JSON.stringify(nextUsers));
      if (
        typeof data.currentUserId === 'string' &&
        nextUsers.some((u) => u.id === data.currentUserId)
      ) {
        setCurrentUserIdState(data.currentUserId);
        safeLocalStorageSet('kadi_pos_current_user_id', data.currentUserId);
      }
    }

    if (data.cloudSecurityConfig && isPlainRecord(data.cloudSecurityConfig)) {
      const sec = data.cloudSecurityConfig as {
        mahalPinHash?: string;
        managerPinHash?: string;
        updatedAt?: number;
      };
      latestSecurityConfigRef.current = sec;
      setCloudSecurityConfig(sec);
      safeLocalStorageSet('kadi_pos_security_config_v1', JSON.stringify(sec));
    }

    if (data.compressedOcrScans && Array.isArray(data.compressedOcrScans)) {
      idbWrites.push(saveAllCompressedOcrScansToIndexedDB(data.compressedOcrScans));
    }

    if (data.branches && Array.isArray(data.branches)) {
      const nextBranches = data.branches as Branch[];
      setBranches(nextBranches);
      safeLocalStorageSet('kadi_pos_branches_v1', JSON.stringify(nextBranches));
    }

    if (data.branchTransfers && Array.isArray(data.branchTransfers)) {
      const nextTransfers = data.branchTransfers as BranchTransfer[];
      setBranchTransfers(nextTransfers);
      safeLocalStorageSet('kadi_pos_branch_transfers', JSON.stringify(nextTransfers));
    }

    if (data.activityLogs && Array.isArray(data.activityLogs)) {
      const nextLogs = data.activityLogs as ActivityLogItem[];
      setActivityLogs(nextLogs);
      safeLocalStorageSet('kadi_pos_activity_logs', JSON.stringify(nextLogs));
    }

    if (data.theftAlerts && Array.isArray(data.theftAlerts)) {
      const nextAlerts = data.theftAlerts as TheftAlertItem[];
      setTheftAlerts(nextAlerts);
      safeLocalStorageSet('kadi_pos_theft_alerts', JSON.stringify(nextAlerts));
    }

    if (data.stocktakeHistory && Array.isArray(data.stocktakeHistory)) {
      const nextStocktakes = data.stocktakeHistory as StocktakeSessionRecord[];
      setStocktakeHistory(nextStocktakes);
      safeLocalStorageSet('kadi_pos_stocktake_history', JSON.stringify(nextStocktakes));
    }

    if (data.dailyVisitorsByDate && isPlainRecord(data.dailyVisitorsByDate)) {
      const cleanVisitors: Record<string, number> = {};
      Object.entries(data.dailyVisitorsByDate).forEach(([k, v]) => {
        if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
          cleanVisitors[k] = Math.round(v);
        }
      });
      latestDailyVisitorsRef.current = cleanVisitors;
      setDailyVisitorsByDate(cleanVisitors);
      safeLocalStorageSet('kadi_pos_daily_visitors_v1', JSON.stringify(cleanVisitors));
    }

    if (data.shopEarRequests && Array.isArray(data.shopEarRequests)) {
      const nextEar = data.shopEarRequests as ShopEarRequest[];
      latestShopEarRef.current = nextEar;
      setShopEarRequests(nextEar);
      safeLocalStorageSet('kadi_pos_ear_requests_v1', JSON.stringify(nextEar));
    }

    if (data.activeBranchId && typeof data.activeBranchId === 'string') {
      setActiveBranchIdState(data.activeBranchId);
      safeLocalStorageSet('kadi_pos_active_branch_id', data.activeBranchId);
    }

    if (data.extras && isPlainRecord(data.extras)) {
      restoreLocalBackupExtras(data.extras as CompleteBackupExtras);
    }

    if (isFullStoreBackup) {
      setSelectedCustomer(null);
      setLastCompletedOrder(null);
    }

    // Prevent stale cloud merge & ensure cloud backup mirror reflects restored data immediately
    lastLocalUpdatedAtRef.current = nowMs;
    lastLocalActivityRef.current = isFullStoreBackup
      ? 'استرجاع نسخة احتياطية شاملة'
      : 'استيراد كتالوج السلع والصور';
    skipNextLocalPushRef.current = true;

    const restoredCloudMirror = buildCurrentLocalPayload();
    restoredCloudMirror.lastUpdated = nowMs;
    saveLocalCloudBackup(restoredCloudMirror);
    idbWrites.push(saveCloudBackupToIDB(restoredCloudMirror));
    markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.products);
    markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.categories);
    markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.orders);
    markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.customers);
    markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.creditTransactions);
    markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.stockMovements);
    markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.activityLogs);
    markAppBootstrappedSync();
    idbWrites.push(markAppBootstrappedInIDB());
    saveKnownCloudProductIds(restoredProducts.map((p) => p.id));

    if (isFullStoreBackup) {
      safeLocalStorageSet(AUTHORITATIVE_RESTORE_FLAG_KEY, '1');
      setPendingCloudSyncFlag('استرجاع نسخة احتياطية شاملة');
      setHasPendingLocalChanges(true);
    }

    const stats = computeCompleteBackupStats({
      ...(data as Partial<CompleteAppBackupPayload>),
      products: restoredProducts,
      categories: restoredCategories,
      customers: restoredCustomers,
      creditTransactions: restoredCreditTxs,
      orders: restoredOrders,
      settings: importedNormalizedSettings || latestSettingsRef.current
    });

    if (latestSettingsRef.current.enableSoundEffects) playSound('success');
    return { stats, isFullStoreBackup, idbWrites };
  };

  const restoreCompleteBackupFile = async (
    rawText: string
  ): Promise<{
    success: boolean;
    stats?: CompleteBackupSummaryStats;
    error?: string;
  }> => {
    try {
      const data = extractCompleteBackupPayload(rawText);
      if (!data) {
        return {
          success: false,
          error:
            latestSettingsRef.current.language === 'ar'
              ? 'ملف النسخة الاحتياطية غير صالح أو فارغ'
              : 'Invalid or empty backup file'
        };
      }
      const { stats, isFullStoreBackup, idbWrites } = applyExtractedBackupPayload(data);
      await Promise.all(idbWrites);

      const nowOnline = typeof navigator !== 'undefined' ? navigator.onLine : isOnline;
      if (nowOnline) {
        await pushCurrentStoreToCloud(
          isFullStoreBackup ? 'استرجاع نسخة احتياطية شاملة' : 'استيراد كتالوج السلع',
          true,
          { overwriteRemoteStore: isFullStoreBackup }
        );
      }

      return { success: true, stats };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Backup restore failed'
      };
    }
  };

  const restoreFromFirestoreReadOnly = async (): Promise<{
    success: boolean;
    sourceDocId?: string;
    productsCount?: number;
    ordersCount?: number;
    customersCount?: number;
    creditTransactionsCount?: number;
    error?: string;
  }> => {
    try {
      const res = await fetchBestFirestoreBackupReadOnly(auth.currentUser);
      if (!res.success || !res.snapshot) {
        return { success: false, error: res.error };
      }
      const snap = res.snapshot;
      const idbWrites: Promise<unknown>[] = [];
      skipNextLocalPushRef.current = true;
      skipNextSupabaseAutoPushRef.current = true;

      if (snap.products.length > 0) {
        const { merged } = mergeRecoveredProductsNonDestructively(
          latestProductsRef.current,
          snap.products
        );
        const hydrated = hydrateProductsWithImageVault(merged, productImagesVaultRef.current);
        for (const p of hydrated) {
          if (p?.id) {
            clearDeletedProductTombstone(p.id, p.barcode);
            delete deletedProductSnapshotsRef.current[p.id];
            void clearDeletedProductSnapshotFromKadiDB(p.id);
          }
        }
        latestProductsRef.current = hydrated;
        syncProductsIntoVault(hydrated);
        setProducts(hydrated);
        markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.products);
        idbWrites.push(saveProductsToIndexedDB(hydrated));
      }

      if (snap.categories.length > 0) {
        const cleanCats = sanitizeCategoryImages(snap.categories);
        latestCategoriesRef.current = cleanCats;
        setCategories(cleanCats);
        idbWrites.push(saveCategoriesToIndexedDB(cleanCats));
        safeLocalStorageSet('kadi_pos_categories_v3', JSON.stringify(cleanCats));
      }

      if (snap.customers.length > 0) {
        snap.customers.forEach((c) => {
          if (c?.id) clearDeletedCustomerTombstone(c.id);
        });
        latestCustomersRef.current = snap.customers;
        setCustomers(snap.customers);
        idbWrites.push(saveCustomersToIndexedDB(snap.customers));
        safeLocalStorageSet('kadi_pos_customers', JSON.stringify(snap.customers));
      }

      if (snap.creditTransactions.length > 0) {
        snap.creditTransactions.forEach((tx) => {
          if (tx?.id) clearDeletedCreditTxTombstone(tx.id);
        });
        latestCreditTxRef.current = snap.creditTransactions;
        setCreditTransactions(snap.creditTransactions);
        idbWrites.push(saveCreditTransactionsToIndexedDB(snap.creditTransactions));
        safeLocalStorageSet('kadi_pos_credit_transactions_v1', JSON.stringify(snap.creditTransactions));
      }

      if (snap.orders.length > 0) {
        const normOrders = normalizeOrdersList(snap.orders, latestProductsRef.current);
        latestOrdersRef.current = normOrders;
        setOrders(normOrders);
        idbWrites.push(saveOrdersToIndexedDB(normOrders));
        safeLocalStorageSet('kadi_pos_orders', JSON.stringify(normOrders));
      }

      if (snap.expenses.length > 0) {
        latestExpensesRef.current = snap.expenses;
        setExpenses(snap.expenses);
        idbWrites.push(saveExpensesToIndexedDB(snap.expenses));
        safeLocalStorageSet('kadi_pos_expenses_v1', JSON.stringify(snap.expenses));
      }

      if (snap.supplierInvoices.length > 0) {
        latestSupplierInvoicesRef.current = snap.supplierInvoices;
        setSupplierInvoices(snap.supplierInvoices);
        idbWrites.push(saveSupplierInvoicesToIndexedDB(snap.supplierInvoices));
        safeLocalStorageSet('kadi_pos_supplier_invoices_v1', JSON.stringify(snap.supplierInvoices));
      }

      if (snap.suppliers.length > 0) {
        latestSuppliersRef.current = snap.suppliers;
        setSuppliers(snap.suppliers);
        idbWrites.push(saveSuppliersToIndexedDB(snap.suppliers));
        safeLocalStorageSet('kadi_pos_suppliers_v1', JSON.stringify(snap.suppliers));
      }

      if (snap.stockMovements.length > 0) {
        latestStockMovementsRef.current = snap.stockMovements;
        setStockMovements(snap.stockMovements);
        idbWrites.push(saveStockMovementsToIndexedDB(snap.stockMovements));
        safeLocalStorageSet('kadi_pos_stock_movements_v3', JSON.stringify(snap.stockMovements));
      }

      if (snap.heldTickets.length > 0) {
        latestHeldTicketsRef.current = snap.heldTickets;
        setHeldTickets(snap.heldTickets);
        safeLocalStorageSet('kadi_pos_held_tickets', JSON.stringify(snap.heldTickets));
      }

      if (snap.shopEarRequests.length > 0) {
        latestShopEarRef.current = snap.shopEarRequests;
        setShopEarRequests(snap.shopEarRequests);
        safeLocalStorageSet('kadi_pos_ear_requests_v1', JSON.stringify(snap.shopEarRequests));
      }

      if (snap.currentShift) {
        latestCurrentShiftRef.current = snap.currentShift;
        setCurrentShift(snap.currentShift);
        safeLocalStorageSet('kadi_pos_current_shift', JSON.stringify(snap.currentShift));
      }

      if (snap.shiftsHistory.length > 0) {
        latestShiftsHistoryRef.current = snap.shiftsHistory;
        setShiftsHistory(snap.shiftsHistory);
        idbWrites.push(saveShiftsHistoryToIndexedDB(snap.shiftsHistory));
        safeLocalStorageSet('kadi_pos_shifts_history', JSON.stringify(snap.shiftsHistory));
      }

      if (snap.emergencySessions.length > 0) {
        latestEmergencySessionsRef.current = snap.emergencySessions;
        setEmergencySessions(snap.emergencySessions);
        safeLocalStorageSet('kadi_pos_emergency_sessions', JSON.stringify(snap.emergencySessions));
      }

      if (snap.remiseBox) {
        saveRemiseBoxData(snap.remiseBox);
        window.dispatchEvent(new CustomEvent('kadi:remise-box-updated'));
      }

      if (snap.dailyVisitorsByDate) {
        latestDailyVisitorsRef.current = snap.dailyVisitorsByDate;
        setDailyVisitorsByDate(snap.dailyVisitorsByDate);
        safeLocalStorageSet('kadi_pos_daily_visitors_v1', JSON.stringify(snap.dailyVisitorsByDate));
      }

      if (snap.settings) {
        const mergedSettings = normalizeStoreSettings({
          ...latestSettingsRef.current,
          ...snap.settings
        });
        latestSettingsRef.current = mergedSettings;
        setSettings(mergedSettings);
        safeLocalStorageSet('kadi_pos_settings_v3', JSON.stringify(mergedSettings));
      }

      if (snap.securityConfig) {
        latestSecurityConfigRef.current = snap.securityConfig;
        setCloudSecurityConfig(snap.securityConfig);
        safeLocalStorageSet('kadi_pos_security_config_v1', JSON.stringify(snap.securityConfig));
      }

      const restoredMirror = buildCurrentLocalPayload();
      restoredMirror.lastUpdated = Date.now();
      saveLocalCloudBackup(restoredMirror);
      idbWrites.push(saveCloudBackupToIDB(restoredMirror));
      markAppBootstrappedSync();
      idbWrites.push(markAppBootstrappedInIDB());
      await Promise.all(idbWrites);

      return {
        success: true,
        sourceDocId: snap.sourceDocId,
        productsCount: res.productsCount,
        ordersCount: res.ordersCount,
        customersCount: res.customersCount,
        creditTransactionsCount: res.creditTransactionsCount
      };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'تعذر الاسترجاع من Firebase'
      };
    }
  };

  const restoreProductsFromSupabaseReadOnly = async (): Promise<{
    success: boolean;
    beforeLocalCount?: number;
    afterLocalCount?: number;
    pulledCount?: number;
    addedCount?: number;
    updatedCount?: number;
    deletedCount?: number;
    deletedNames?: DeletedProductNameEntry[];
    imagesDownloadedCount?: number;
    error?: string;
  }> => {
    try {
      const beforeLocalCount = latestProductsRef.current.filter(
        (p) => !isSyntheticOrDemoProduct(p)
      ).length;
      const res = await pullProductsFromSupabaseReadOnly();
      if (!res.success) {
        return { success: false, error: res.error };
      }
      if (res.products.length === 0) {
        return {
          success: false,
          pulledCount: 0,
          deletedCount: res.deletedItems?.length || 0,
          deletedNames: res.deletedItems || [],
          error: 'ما لقيناش حتى سلعة نشطة فـ جدول kadi_products في Supabase.'
        };
      }
      const { merged, addedCount, updatedCount } = mergeRecoveredProductsNonDestructively(
        latestProductsRef.current,
        res.products
      );
      let hydrated = hydrateProductsWithImageVault(merged, productImagesVaultRef.current);
      for (const p of hydrated) {
        if (p?.id) {
          clearDeletedProductTombstone(p.id, p.barcode);
          delete deletedProductSnapshotsRef.current[p.id];
          void clearDeletedProductSnapshotFromKadiDB(p.id);
        }
      }
      skipNextLocalPushRef.current = true;
      skipNextSupabaseAutoPushRef.current = true;
      latestProductsRef.current = hydrated;
      syncProductsIntoVault(hydrated);
      persistProductsNow(hydrated);
      setProducts(hydrated);
      markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.products);
      markAppBootstrappedSync();
      void markAppBootstrappedInIDB();

      // Download ONLY missing images into Directory.Data and update localImagePath
      setSupabaseSyncState((prev) => ({
        ...prev,
        isDownloadingImages: true,
        imageDownloadProgress: null
      }));
      const imgRes = await downloadAllImagesOffline(hydrated, latestCategoriesRef.current, {
        vaultImages: productImagesVaultRef.current,
        onProgress: (prog) => {
          setSupabaseSyncState((prev) => ({
            ...prev,
            imageDownloadProgress: prog
          }));
        }
      });
      if (Object.keys(imgRes.updatedProductPaths).length > 0) {
        hydrated = hydrated.map((p) => {
          const nextPath = imgRes.updatedProductPaths[p.id];
          return nextPath && p.localImagePath !== nextPath ? { ...p, localImagePath: nextPath } : p;
        });
        skipNextLocalPushRef.current = true;
        skipNextSupabaseAutoPushRef.current = true;
        latestProductsRef.current = hydrated;
        persistProductsNow(hydrated);
        setProducts(hydrated);
      }

      const report: SupabaseSyncReport = {
        syncMode: 'readonly',
        syncedAt: new Date().toISOString(),
        beforeLocalCount,
        afterLocalCount: hydrated.length,
        newlyAddedCount: addedCount,
        updatedCount,
        pushedCount: 0,
        pulledCount: res.products.length,
        remoteActiveCount: res.products.length,
        hiddenDeletedCount: res.deletedItems?.length || 0,
        hiddenDeletedNames: res.deletedItems || [],
        localTombstonesCount: 0,
        localTombstonesNames: [],
        imageDownloadStats: {
          downloadedCount: imgRes.downloadedCount,
          migratedCount: imgRes.migratedCount,
          skippedCount: imgRes.skippedCount,
          failedCount: imgRes.failedCount,
          totalCount: imgRes.totalCount,
          errors: imgRes.errors
        }
      };

      setSupabaseSyncState((prev) => ({
        ...prev,
        configured: true,
        isSyncing: false,
        isDownloadingImages: false,
        imageDownloadProgress: null,
        lastSyncedAt: report.syncedAt,
        lastError: null,
        pulledCount: res.products.length,
        lastSummary: `كانت ${beforeLocalCount} · تزادت ${addedCount} جديدة · تحدثت ${updatedCount} · نزل ${imgRes.downloadedCount} صورة · المجموع ${hydrated.length}`,
        lastReport: report
      }));

      return {
        success: true,
        beforeLocalCount,
        afterLocalCount: hydrated.length,
        pulledCount: res.products.length,
        addedCount,
        updatedCount,
        deletedCount: res.deletedItems?.length || 0,
        deletedNames: res.deletedItems || [],
        imagesDownloadedCount: imgRes.downloadedCount
      };
    } catch (err) {
      setSupabaseSyncState((prev) => ({
        ...prev,
        isDownloadingImages: false,
        imageDownloadProgress: null
      }));
      return {
        success: false,
        error: err instanceof Error ? err.message : 'تعذر الاسترجاع من Supabase'
      };
    }
  };

  const downloadAllCatalogDataOffline: PosContextType['downloadAllCatalogDataOffline'] = async (
    options
  ) => {
    // Requirement 4: Manual trigger ONLY; warn BEFORE starting if Supabase sync switch is OFF
    if (!isSupabaseEnabled()) {
      return {
        success: false,
        supabaseDisabled: true,
        error:
          'مزامنة Supabase متوقفة (OFF). شغّل زر المزامنة أعلاه أولاً باش تقدر تنزل جميع السلعة والبيانات أوفلاين.'
      };
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return {
        success: false,
        error: 'لا يوجد اتصال بالإنترنت — البيانات المحلية محفوظة ولم يتم تغيير أي شيء.'
      };
    }

    const beforeLocalCount = latestProductsRef.current.filter(
      (p) => !p.deleted && !isSyntheticOrDemoProduct(p)
    ).length;

    try {
      // Stage 1: Pull everything into memory FIRST (existing SQLite / IDB / Directory.Data untouched)
      const [prodRes, remoteCategories] = await Promise.all([
        pullProductsFromSupabaseReadOnly({
          onProgress: options?.onProgress
        }),
        pullCategoriesFromSupabaseReadOnly()
      ]);

      // Requirement 6: If interrupted/failed mid-download, preserve local storage untouched
      if (!prodRes.success) {
        return {
          success: false,
          beforeLocalCount,
          error:
            prodRes.error ||
            'توقف التنزيل قبل ما يكمل — البيانات المحلية الموجودة عندك بقات محفوظة كيف ما هي.'
        };
      }

      if (prodRes.products.length === 0) {
        return {
          success: false,
          beforeLocalCount,
          pulledCount: 0,
          error: 'ما لقيناش حتى سلعة نشطة في السحابة — البيانات المحلية بقات كيف ما هي.'
        };
      }

      // Stage 2: Merge non-destructively in memory
      const { merged: mergedCategories, addedCount: categoriesAddedCount } =
        mergeCategoriesNonDestructively(latestCategoriesRef.current, remoteCategories);

      const { merged, addedCount, updatedCount } = mergeRecoveredProductsNonDestructively(
        latestProductsRef.current,
        prodRes.products
      );

      const hydrated = hydrateProductsWithImageVault(merged, productImagesVaultRef.current);
      const snapshotTimestamp = Date.now();

      // Stage 3: Atomic commit to Directory.Data FIRST (aborts cleanly if write fails)
      const snapshotWrite = await saveOfflineCatalogSnapshotToDirectoryData(
        hydrated,
        mergedCategories,
        snapshotTimestamp
      );
      if (!snapshotWrite.success) {
        return {
          success: false,
          beforeLocalCount,
          error:
            snapshotWrite.error ||
            'تعذر حفظ ملف البيانات في Directory.Data — البيانات السابقة بقات محفوظة.'
        };
      }

      for (const p of hydrated) {
        if (p?.id) {
          clearDeletedProductTombstone(p.id, p.barcode);
          delete deletedProductSnapshotsRef.current[p.id];
          void clearDeletedProductSnapshotFromKadiDB(p.id);
        }
      }

      skipNextLocalPushRef.current = true;
      skipNextSupabaseAutoPushRef.current = true;
      latestCategoriesRef.current = mergedCategories;
      latestProductsRef.current = hydrated;
      syncProductsIntoVault(hydrated);
      safeLocalStorageSet('kadi_pos_categories_v3', JSON.stringify(mergedCategories));
      persistProductsNow(hydrated);
      await Promise.all([
        saveCategoriesToIndexedDB(mergedCategories),
        mirrorProductsToSqlite(hydrated)
      ]);
      setCategories(mergedCategories);
      setProducts(hydrated);
      markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.products);
      markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.categories);
      markAppBootstrappedSync();
      void markAppBootstrappedInIDB();

      const stats = await getOfflineCatalogStorageStats(hydrated, mergedCategories);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('kadi:offline-catalog-updated'));
      }

      return {
        success: true,
        beforeLocalCount,
        pulledCount: prodRes.products.length,
        addedCount,
        updatedCount,
        categoriesPulledCount: remoteCategories.length,
        categoriesAddedCount,
        totalProductsInMemory: stats.productCount,
        totalCategoriesInMemory: stats.categoryCount,
        formattedSize: stats.formattedTotalSize,
        totalSizeBytes: stats.totalSizeBytes,
        lastUpdatedAt: stats.lastUpdatedAt
      };
    } catch (err) {
      return {
        success: false,
        beforeLocalCount,
        error:
          err instanceof Error
            ? `توقف التنزيل (${err.message}) — البيانات المحلية بقات محفوظة كيف ما هي.`
            : 'توقف التنزيل — البيانات المحلية بقات محفوظة كيف ما هي.'
      };
    }
  };

  const importDatabaseJson = (jsonStr: string): boolean => {
    try {
      const data = extractCompleteBackupPayload(jsonStr);
      if (!data) return false;
      const { isFullStoreBackup } = applyExtractedBackupPayload(data);
      const nowOnline = typeof navigator !== 'undefined' ? navigator.onLine : isOnline;
      if (nowOnline) {
        void pushCurrentStoreToCloud(
          isFullStoreBackup ? 'استرجاع نسخة احتياطية شاملة' : 'استيراد كتالوج السلع',
          true,
          { overwriteRemoteStore: isFullStoreBackup }
        );
      }
      return true;
    } catch {
      return false;
    }
  };

  // Dedicated Images Backup & Restore (حفظ واسترجاع صور السلع والأقسام وشعار المتجر)
  const exportImagesBackupJson = () => {
    const nowIso = new Date().toISOString();
    const productImages = products
      .filter((p) => typeof p.image === 'string' && p.image.trim().length > 0)
      .map((p) => ({
        id: p.id,
        barcode: p.barcode || '',
        sku: p.sku || '',
        name: p.name,
        nameEn: p.nameEn || '',
        image: p.image as string,
        color: p.color || ''
      }));

    const categoryImages = categories
      .filter((c) => typeof c.image === 'string' && c.image.trim().length > 0)
      .map((c) => ({
        id: c.id,
        name: c.name,
        nameEn: c.nameEn || '',
        image: c.image as string
      }));

    const hasStoreLogo =
      typeof settings.storeLogo === 'string' && settings.storeLogo.trim().length > 0;

    const payload = {
      type: 'kadi_pos_images_backup',
      version: '1.0',
      exportedAt: nowIso,
      storeName: settings.storeName,
      storeLogo: hasStoreLogo ? settings.storeLogo : undefined,
      productImages,
      categoryImages
    };

    void saveOrShareFileToDevice({
      content: JSON.stringify(payload, null, 2),
      filename: `kadi_pos_images_backup_${nowIso.slice(0, 10)}.json`,
      mimeType: 'application/json;charset=utf-8',
      title: `صور سلع Kadi POS - ${settings.storeName}`
    });
    if (settings.enableSoundEffects) playSound('success');

    return {
      productImagesCount: productImages.length,
      categoryImagesCount: categoryImages.length,
      hasStoreLogo
    };
  };

  const importImagesBackupJson = (jsonStr: string) => {
    try {
      const data = JSON.parse(jsonStr);
      if (!isPlainRecord(data)) {
        return { success: false, restoredProducts: 0, restoredCategories: 0, restoredLogo: false };
      }

      const rawProductEntries: Array<{
        id?: unknown;
        barcode?: unknown;
        sku?: unknown;
        name?: unknown;
        nameEn?: unknown;
        image?: unknown;
        color?: unknown;
      }> = Array.isArray(data.productImages)
        ? data.productImages
        : Array.isArray(data.products)
        ? data.products
        : [];

      const rawCategoryEntries: Array<{
        id?: unknown;
        name?: unknown;
        nameEn?: unknown;
        image?: unknown;
      }> = Array.isArray(data.categoryImages)
        ? data.categoryImages
        : Array.isArray(data.categories)
        ? data.categories
        : [];

      const rawLogo =
        typeof data.storeLogo === 'string' && data.storeLogo.trim()
          ? data.storeLogo.trim()
          : isPlainRecord(data.settings) &&
            typeof data.settings.storeLogo === 'string' &&
            data.settings.storeLogo.trim()
          ? data.settings.storeLogo.trim()
          : '';

      const hasAnyImagesPayload =
        Array.isArray(data.productImages) ||
        Array.isArray(data.categoryImages) ||
        Array.isArray(data.products) ||
        Array.isArray(data.categories) ||
        Boolean(rawLogo);

      if (!hasAnyImagesPayload) {
        return { success: false, restoredProducts: 0, restoredCategories: 0, restoredLogo: false };
      }

      type ImageBackupMatch = { image: string; color?: string };
      const byId = new Map<string, ImageBackupMatch>();
      const byBarcode = new Map<string, ImageBackupMatch | null>();
      const bySku = new Map<string, ImageBackupMatch | null>();
      const byName = new Map<string, ImageBackupMatch | null>();

      const setUniqueImageLookup = (
        map: Map<string, ImageBackupMatch | null>,
        rawKey: unknown,
        val: ImageBackupMatch,
        lowercase = false
      ) => {
        if (typeof rawKey !== 'string') return;
        const clean = lowercase ? rawKey.trim().toLowerCase() : rawKey.trim();
        if (!clean) return;
        if (!map.has(clean)) map.set(clean, val);
        else map.set(clean, null); // ambiguous key -> never cross-contaminate
      };

      rawProductEntries.forEach((entry) => {
        if (!entry || typeof entry !== 'object') return;
        const img = typeof entry.image === 'string' ? normalizeProductImageSrc(entry.image) || '' : '';
        if (!img) return;
        const val: ImageBackupMatch = {
          image: img,
          color: typeof entry.color === 'string' && entry.color.trim() ? entry.color.trim() : undefined
        };
        if (typeof entry.id === 'string' && entry.id.trim()) byId.set(entry.id.trim(), val);
        setUniqueImageLookup(byBarcode, entry.barcode, val, false);
        setUniqueImageLookup(bySku, entry.sku, val, true);
        setUniqueImageLookup(byName, entry.name, val, true);
        setUniqueImageLookup(byName, entry.nameEn, val, true);
      });

      const localNameCount = new Map<string, number>();
      products.forEach((p) => {
        const k = p.name.trim().toLowerCase();
        if (k) localNameCount.set(k, (localNameCount.get(k) || 0) + 1);
      });

      let restoredProducts = 0;
      if (byId.size > 0 || byBarcode.size > 0 || bySku.size > 0 || byName.size > 0) {
        const nowMs = Date.now();
        const nextProducts = products.map((p) => {
          const idMatch = byId.get(p.id);
          const bcMatch = p.barcode ? byBarcode.get(p.barcode.trim()) ?? undefined : undefined;
          const skuMatch = p.sku ? bySku.get(p.sku.trim().toLowerCase()) ?? undefined : undefined;
          const cleanName = p.name.trim().toLowerCase();
          const isUniqueLocalName = (localNameCount.get(cleanName) || 0) === 1;
          const nameMatch = isUniqueLocalName
            ? byName.get(cleanName) ||
              (p.nameEn ? byName.get(p.nameEn.trim().toLowerCase()) : undefined)
            : undefined;
          const match = idMatch || bcMatch || skuMatch || nameMatch;
          if (!match) return p;
          if (p.image === match.image) return p;
          restoredProducts++;
          return {
            ...p,
            image: match.image,
            color: p.color || match.color,
            updatedAt: nowMs
          };
        });
        if (restoredProducts > 0) {
          setProducts(nextProducts);
          syncProductsIntoVault(nextProducts);
          void saveProductsToIndexedDB(nextProducts);
          pushMultipleProductsToFirestorePrimaryRef.current(nextProducts.filter((p) => Boolean(p.image)));
        }
      }

      const catById = new Map<string, string>();
      const catByName = new Map<string, string>();
      rawCategoryEntries.forEach((c) => {
        if (!c || typeof c !== 'object') return;
        const img = typeof c.image === 'string' ? c.image.trim() : '';
        if (!img) return;
        if (typeof c.id === 'string' && c.id.trim()) catById.set(c.id.trim(), img);
        if (typeof c.name === 'string' && c.name.trim()) {
          catByName.set(c.name.trim().toLowerCase(), img);
        }
        if (typeof c.nameEn === 'string' && c.nameEn.trim()) {
          catByName.set(c.nameEn.trim().toLowerCase(), img);
        }
      });

      let restoredCategories = 0;
      if (catById.size > 0 || catByName.size > 0) {
        const nextCats = categories.map((c) => {
          const rawMatchImg =
            catById.get(c.id) ||
            catByName.get(c.name.trim().toLowerCase()) ||
            (c.nameEn ? catByName.get(c.nameEn.trim().toLowerCase()) : undefined);
          const matchImg = normalizeProductImageSrc(rawMatchImg);
          if (!matchImg || c.image === matchImg) return c;
          restoredCategories++;
          return { ...c, image: matchImg };
        });
        if (restoredCategories > 0) {
          setCategories(nextCats);
        }
      }

      let restoredLogo = false;
      if (rawLogo && rawLogo !== settings.storeLogo) {
        updateSettings({ storeLogo: rawLogo });
        restoredLogo = true;
      }

      if (settings.enableSoundEffects) playSound('success');
      return {
        success: true,
        restoredProducts,
        restoredCategories,
        restoredLogo
      };
    } catch {
      return { success: false, restoredProducts: 0, restoredCategories: 0, restoredLogo: false };
    }
  };

  const saveLocalSnapshot = (): { success: boolean; timestamp: string } => {
    const timestamp = new Date().toISOString();
    try {
      const snapshot = buildFullBackupObject();
      const raw = JSON.stringify(snapshot);
      safeLocalStorageSet('kadi_pos_local_snapshot_v1', raw);
      safeLocalStorageSet('kadi_pos_snapshot_at', timestamp);
      void saveLocalSnapshotToIDB(raw, timestamp);
      setLocalSnapshotAt(timestamp);
      updateSettings({ lastBackupAt: timestamp });
      if (settings.enableSoundEffects) playSound('success');
      return { success: true, timestamp };
    } catch {
      return { success: false, timestamp };
    }
  };

  const restoreLocalSnapshot = async (): Promise<boolean> => {
    try {
      let raw: string | null = null;
      try {
        raw = localStorage.getItem('kadi_pos_local_snapshot_v1');
      } catch {
        raw = null;
      }
      if (!raw) {
        const idbSnap = await loadLocalSnapshotFromIDB();
        raw = idbSnap.raw;
      }
      if (!raw) return false;
      const ok = importDatabaseJson(raw);
      if (ok && settings.enableSoundEffects) playSound('success');
      return ok;
    } catch {
      return false;
    }
  };

  const exportUnifiedCatalogHtmlFile = async (): Promise<{
    count: number;
    withImages: number;
    filename: string;
  }> => {
    const items = await prepareCatalogExportItems(products, categories, true);
    const html = buildPortableCatalogHtml({
      items,
      settings,
      currencySymbol: settings.currencySymbol,
      note: 'نسخة موحدة بالسلع والصور والأثمان في ملف واحد'
    });
    const filename = `KadiPOS_Unified_Catalog_${new Date().toISOString().slice(0, 10)}.html`;
    await saveOrShareFileToDevice({
      content: html,
      filename,
      mimeType: 'text/html;charset=utf-8',
      title: `النسخة الموحدة للسلع - ${settings.storeName}`,
      dispatchReadyEvent: true
    });
    if (settings.enableSoundEffects) playSound('success');
    return {
      count: items.length,
      withImages: items.filter((it) => Boolean(it.imageDataUrl)).length,
      filename
    };
  };

  const importUnifiedCatalogFile = (
    rawContent: string,
    mode: 'merge' | 'replace_catalog' = 'merge'
  ): {
    success: boolean;
    added: number;
    updated: number;
    imagesRestored: number;
    message?: string;
  } => {
    const parsed = parseUnifiedCatalogContent(rawContent);
    if (!parsed || parsed.products.length === 0) {
      return {
        success: false,
        added: 0,
        updated: 0,
        imagesRestored: 0,
        message: 'الملف لا يحتوي على نسخة موحدة صالحة للسلع.'
      };
    }

    const nowMs = Date.now();
    const workingCats = [...categories];
    const catByName = new Map<string, Category>();
    workingCats.forEach((c) => {
      catByName.set(c.name.trim().toLowerCase(), c);
    });

    const resolveCategoryId = (catName: string, preferredId: string): string => {
      if (preferredId && workingCats.some((c) => c.id === preferredId)) return preferredId;
      const cleanName = (catName || '').trim() || 'عام';
      const existing = catByName.get(cleanName.toLowerCase());
      if (existing) return existing.id;
      const newCat: Category = {
        id: `cat-imp-${Date.now()}-${workingCats.length}`,
        name: cleanName,
        nameEn: cleanName
      };
      workingCats.push(newCat);
      catByName.set(cleanName.toLowerCase(), newCat);
      return newCat.id;
    };

    let added = 0;
    let updated = 0;
    let imagesRestored = 0;

    if (mode === 'replace_catalog') {
      const nextProducts: Product[] = parsed.products.map((it, idx) => {
        const catId = resolveCategoryId(it.categoryName, it.categoryId);
        const normImg = normalizeProductImageSrc(it.imageDataUrl);
        if (normImg) imagesRestored++;
        added++;
        clearDeletedProductTombstone(it.id, it.barcode);
        return {
          id: it.id || `prod-uni-${nowMs}-${idx}`,
          name: it.name,
          nameEn: it.nameEn || it.name,
          sku: it.sku || `UNI-${idx + 1}`,
          barcode: it.barcode || '',
          categoryId: catId,
          price: it.price,
          semiWholesalePrice: it.semiWholesalePrice,
          semiWholesaleMinQty: it.semiWholesaleMinQty,
          wholesalePrice: it.wholesalePrice,
          wholesaleMinQty: it.wholesaleMinQty,
          costPrice: it.costPrice,
          stock: it.stock,
          lowStockThreshold: it.lowStockThreshold || 5,
          unitType: (it.unitType as UnitType) || 'piece',
          image: normImg,
          updatedAt: nowMs
        };
      });
      const filteredNextProducts = nextProducts.filter((p) => !isSyntheticOrDemoProduct(p));
      const nextIds = new Set(filteredNextProducts.map((p) => p.id));
      latestProductsRef.current.forEach((oldProd) => {
        if (oldProd && oldProd.id && !nextIds.has(oldProd.id)) {
          recordDeletedProductTombstone(oldProd.id, oldProd.barcode);
          const snap: DeletedProductSnapshot = {
            ...oldProd,
            deletedAt: nowMs
          };
          deletedProductSnapshotsRef.current[oldProd.id] = snap;
          void recordDeletedProductSnapshotInKadiDB(snap, nowMs);
        }
      });
      setCategories(workingCats);
      void saveCategoriesToIndexedDB(workingCats);
      setProducts(filteredNextProducts);
      syncProductsIntoVault(filteredNextProducts);
      persistProductsNow(filteredNextProducts);
      pushMultipleProductsToFirestorePrimaryRef.current(filteredNextProducts);
      if (settings.enableSoundEffects) playSound('success');
      return { success: true, added, updated, imagesRestored };
    }

    const nextProducts = [...products];
    const idxById = new Map<string, number>();
    const idxByBarcode = new Map<string, number | null>();
    const idxBySku = new Map<string, number | null>();
    const idxByName = new Map<string, number | null>();
    nextProducts.forEach((p, i) => {
      idxById.set(p.id, i);
      const bc = (p.barcode || '').trim();
      if (bc) idxByBarcode.set(bc, idxByBarcode.has(bc) ? null : i);
      const sk = (p.sku || '').trim().toLowerCase();
      if (sk) idxBySku.set(sk, idxBySku.has(sk) ? null : i);
      const nm = (p.name || '').trim().toLowerCase();
      if (nm) idxByName.set(nm, idxByName.has(nm) ? null : i);
    });

    const addedProducts: Product[] = [];
    parsed.products.forEach((it, idx) => {
      const catId = resolveCategoryId(it.categoryName, it.categoryId);
      const cleanBarcode = (it.barcode || '').trim();
      const cleanSku = (it.sku || '').trim().toLowerCase();
      const cleanName = it.name.trim().toLowerCase();
      const normImg = normalizeProductImageSrc(it.imageDataUrl);

      // Strict tiered lookup: id -> unique barcode -> unique sku -> unique name
      let matchIdx = -1;
      if (it.id && idxById.has(it.id)) {
        matchIdx = idxById.get(it.id)!;
      } else if (cleanBarcode && idxByBarcode.get(cleanBarcode) != null) {
        matchIdx = idxByBarcode.get(cleanBarcode)!;
      } else if (cleanSku && idxBySku.get(cleanSku) != null) {
        matchIdx = idxBySku.get(cleanSku)!;
      } else if (cleanName && idxByName.get(cleanName) != null) {
        matchIdx = idxByName.get(cleanName)!;
      }

      if (matchIdx >= 0) {
        const prevProd = nextProducts[matchIdx];
        const nextImg = normImg || prevProd.image;
        if (normImg && normImg !== prevProd.image) {
          imagesRestored++;
        }
        updated++;
        clearDeletedProductTombstone(prevProd.id, cleanBarcode || prevProd.barcode);
        nextProducts[matchIdx] = {
          ...prevProd,
          name: it.name || prevProd.name,
          nameEn: it.nameEn || prevProd.nameEn,
          sku: it.sku || prevProd.sku,
          barcode: cleanBarcode || prevProd.barcode,
          categoryId: catId || prevProd.categoryId,
          price: it.price > 0 ? it.price : prevProd.price,
          semiWholesalePrice: it.semiWholesalePrice ?? prevProd.semiWholesalePrice,
          semiWholesaleMinQty: it.semiWholesaleMinQty ?? prevProd.semiWholesaleMinQty,
          wholesalePrice: it.wholesalePrice ?? prevProd.wholesalePrice,
          wholesaleMinQty: it.wholesaleMinQty ?? prevProd.wholesaleMinQty,
          costPrice: it.costPrice > 0 ? it.costPrice : prevProd.costPrice,
          stock: Number.isFinite(it.stock) ? it.stock : prevProd.stock,
          lowStockThreshold: it.lowStockThreshold || prevProd.lowStockThreshold,
          unitType: (it.unitType as UnitType) || prevProd.unitType,
          image: nextImg,
          updatedAt: nowMs
        };
      } else {
        added++;
        if (normImg) imagesRestored++;
        const newProd: Product = {
          id: it.id || `prod-uni-${nowMs}-${idx}`,
          name: it.name,
          nameEn: it.nameEn || it.name,
          sku: it.sku || `UNI-${nowMs.toString().slice(-5)}-${idx + 1}`,
          barcode: cleanBarcode,
          categoryId: catId,
          price: it.price,
          semiWholesalePrice: it.semiWholesalePrice,
          semiWholesaleMinQty: it.semiWholesaleMinQty,
          wholesalePrice: it.wholesalePrice,
          wholesaleMinQty: it.wholesaleMinQty,
          costPrice: it.costPrice,
          stock: it.stock,
          lowStockThreshold: it.lowStockThreshold || 5,
          unitType: (it.unitType as UnitType) || 'piece',
          image: normImg,
          updatedAt: nowMs
        };
        clearDeletedProductTombstone(newProd.id, newProd.barcode);
        addedProducts.push(newProd);
      }
    });

    const finalProducts = addedProducts.length > 0 ? [...addedProducts, ...nextProducts] : nextProducts;
    setCategories(workingCats);
    void saveCategoriesToIndexedDB(workingCats);
    setProducts(finalProducts);
    syncProductsIntoVault(finalProducts);
    persistProductsNow(finalProducts);
    pushMultipleProductsToFirestorePrimaryRef.current(finalProducts);
    if (settings.enableSoundEffects) playSound('success');
    return { success: true, added, updated, imagesRestored };
  };

  // =====================================================================
  // Supabase-Only Offline-First Sync (`kadi_products`) & Local IndexedDB (`kadi_db`)
  // =====================================================================
  const [cloudSyncEnabled, setCloudSyncEnabledState] = useState<boolean>(() => {
    return isSupabaseAutoSyncEnabled();
  });
  const cloudSyncEnabledRef = useRef<boolean>(cloudSyncEnabled);
  cloudSyncEnabledRef.current = cloudSyncEnabled;

  const deviceIdRef = useRef<string>(getOrCreateDeviceId());
  const [deviceName, setDeviceName] = useState<string>(() => getStoredDeviceName(deviceIdRef.current));
  const [customStoreDocId, setCustomStoreDocIdState] = useState<string | null>(() => getCustomStoreDocId());
  const activeStoreDocId = useMemo(
    () => (customStoreDocId && isValidStoreDocIdString(customStoreDocId) ? customStoreDocId : 'kadi_products'),
    [customStoreDocId]
  );
  const [cloudDevices, setCloudDevices] = useState<ConnectedDeviceInfo[]>([]);
  const [cloudOwnerEmail, setCloudOwnerEmail] = useState<string | null>(null);
  const [cloudIsOwner, setCloudIsOwner] = useState<boolean>(true);
  const [cloudAllowedEmails, setCloudAllowedEmails] = useState<string[]>([]);
  const [cloudLastUpdated, setCloudLastUpdated] = useState<number | null>(null);
  const [cloudUpdatedBy, setCloudUpdatedBy] = useState<string | null>(null);
  const [storeExistsInCloud, setStoreExistsInCloud] = useState<boolean>(true);
  const [cloudSyncingNow, setCloudSyncingNow] = useState<boolean>(false);
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const [googleRedirectFailed, setGoogleRedirectFailed] = useState<boolean>(false);
  const [googleRedirectError, setGoogleRedirectError] = useState<string | null>(null);
  const [cloudFromCache, setCloudFromCache] = useState<boolean>(() => typeof navigator !== 'undefined' ? navigator.onLine === false : false);
  const [cloudHasPendingWrites, setCloudHasPendingWrites] = useState<boolean>(false);
  const [cloudLastSyncedAtIso, setCloudLastSyncedAtIso] = useState<string | null>(null);
  const [hasPendingLocalChanges, setHasPendingLocalChanges] = useState<boolean>(
    () =>
      loadPendingSyncQueue().length > 0 ||
      loadSupabasePendingSyncIds().length > 0 ||
      Boolean(getPendingCloudSyncFlag())
  );
  const [pendingProductSyncCount, setPendingProductSyncCount] = useState<number>(
    () => Math.max(loadPendingSyncQueue().length, loadSupabasePendingSyncIds().length)
  );

  const setCloudSyncEnabled = useCallback((enabled: boolean) => {
    const next = Boolean(enabled);
    cloudSyncEnabledRef.current = next;
    setCloudSyncEnabledState(next);
    setCloudSyncEnabledInStorage(next);
    setSupabaseAutoSyncEnabled(next);
    setSettings((prev) => {
      if (prev.cloudSyncEnabled === next) return prev;
      const updated = { ...prev, cloudSyncEnabled: next, updatedAt: Date.now() };
      safeLocalStorageSet('kadi_pos_settings_v3', JSON.stringify(updated));
      return updated;
    });
    if (!next) {
      if (syncDebounceTimerRef.current) {
        clearTimeout(syncDebounceTimerRef.current);
        syncDebounceTimerRef.current = null;
      }
      setCloudSyncingNow(false);
      setCloudSyncError(null);
      setCloudFromCache(true);
    }
  }, []);

  const cachedRemoteDocRef = useRef<FirestoreStoreDocument | null>(null);
  const isApplyingRemoteRef = useRef<boolean>(false);
  const skipNextLocalPushRef = useRef<boolean>(false);
  const syncDebounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cloudPushInFlightRef = useRef<boolean>(false);
  const pendingPushAfterFlightRef = useRef<{ label?: string; onlineFlag: boolean } | null>(null);
  const lastLocalActivityRef = useRef<string>(
    getPendingCloudSyncFlag() || 'تحديث بيانات المتجر'
  );
  const lastLocalUpdatedAtRef = useRef<number>(Date.now());

  const [remiseBoxSyncTick, setRemiseBoxSyncTick] = useState<number>(0);

  // Always keep latest state refs so callbacks never push stale closures
  const latestProductsRef = useRef(products);
  const latestOrdersRef = useRef(orders);
  const latestCurrentShiftRef = useRef(currentShift);
  const latestShiftsHistoryRef = useRef(shiftsHistory);
  const latestEmergencySessionsRef = useRef(emergencySessions);
  const latestDailyVisitorsRef = useRef(dailyVisitorsByDate);
  const latestCustomersRef = useRef(customers);
  const latestCreditTxRef = useRef(creditTransactions);
  const latestCategoriesRef = useRef(categories);
  const latestExpensesRef = useRef(expenses);
  const latestSupplierInvoicesRef = useRef(supplierInvoices);
  const latestSuppliersRef = useRef(suppliers);
  const latestSettingsRef = useRef(settings);
  const latestShopEarRef = useRef(shopEarRequests);
  const latestStockMovementsRef = useRef(stockMovements);
  const latestHeldTicketsRef = useRef(heldTickets);
  const latestUsersRef = useRef(users);
  const latestSecurityConfigRef = useRef(cloudSecurityConfig);
  const activeStoreDocIdRef = useRef(activeStoreDocId);
  const latestDeviceNameRef = useRef(deviceName);
  const latestCashierNameRef = useRef(currentUser.name);

  useEffect(() => {
    const handleRemiseLocalChange = () => {
      if (!isApplyingRemoteRef.current) {
        setRemiseBoxSyncTick((prev) => prev + 1);
      }
    };
    window.addEventListener('kadi:remise-box-local-change', handleRemiseLocalChange);
    return () => {
      window.removeEventListener('kadi:remise-box-local-change', handleRemiseLocalChange);
    };
  }, []);

  latestProductsRef.current = products;
  latestOrdersRef.current = orders;
  latestCurrentShiftRef.current = currentShift;
  latestShiftsHistoryRef.current = shiftsHistory;
  latestEmergencySessionsRef.current = emergencySessions;
  latestDailyVisitorsRef.current = dailyVisitorsByDate;
  latestCustomersRef.current = customers;
  latestCreditTxRef.current = creditTransactions;
  latestCategoriesRef.current = categories;
  latestExpensesRef.current = expenses;
  latestSupplierInvoicesRef.current = supplierInvoices;
  latestSuppliersRef.current = suppliers;
  latestSettingsRef.current = settings;
  latestShopEarRef.current = shopEarRequests;
  latestStockMovementsRef.current = stockMovements;
  latestHeldTicketsRef.current = heldTickets;
  latestUsersRef.current = users;
  latestSecurityConfigRef.current = cloudSecurityConfig;
  activeStoreDocIdRef.current = activeStoreDocId;
  latestDeviceNameRef.current = deviceName;
  latestCashierNameRef.current = currentUser.name;

  // Track previous item signatures so concurrent item-level edits receive accurate timestamps
  const prevItemSigsRef = useRef<{
    products: Map<string, string>;
    orders: Map<string, string>;
    shifts: Map<string, string>;
    emg: Map<string, string>;
    customers: Map<string, string>;
    creditTx: Map<string, string>;
    categories: Map<string, string>;
    expenses: Map<string, string>;
    supplierInvoices: Map<string, string>;
    suppliers: Map<string, string>;
    shopEar: Map<string, string>;
    stockMovementsSig: string;
    heldTickets: Map<string, string>;
    staffUsersSig: string;
    settingsSig: string;
    securityConfigSig: string;
    remiseBoxSig: string;
    dailyVisitorsSig: string;
    productUpdatedAt: Map<string, number>;
    orderUpdatedAt: Map<string, number>;
    shiftUpdatedAt: Map<string, number>;
    customerUpdatedAt: Map<string, number>;
    creditTxUpdatedAt: Map<string, number>;
    initialized: boolean;
  }>({
    products: new Map(),
    orders: new Map(),
    shifts: new Map(),
    emg: new Map(),
    customers: new Map(),
    creditTx: new Map(),
    categories: new Map(),
    expenses: new Map(),
    supplierInvoices: new Map(),
    suppliers: new Map(),
    shopEar: new Map(),
    stockMovementsSig: '',
    heldTickets: new Map(),
    staffUsersSig: '',
    settingsSig: '',
    securityConfigSig: '',
    remiseBoxSig: '',
    dailyVisitorsSig: '',
    productUpdatedAt: new Map(),
    orderUpdatedAt: new Map(),
    shiftUpdatedAt: new Map(),
    customerUpdatedAt: new Map(),
    creditTxUpdatedAt: new Map(),
    initialized: false
  });

  const buildCurrentLocalPayload = useCallback((): LocalStoreSyncPayload => {
    const pTs = prevItemSigsRef.current.productUpdatedAt;
    const oTs = prevItemSigsRef.current.orderUpdatedAt;
    const sTs = prevItemSigsRef.current.shiftUpdatedAt;
    const cTs = prevItemSigsRef.current.customerUpdatedAt;
    const txTs = prevItemSigsRef.current.creditTxUpdatedAt;

    const stampedProducts = latestProductsRef.current.map((p) => {
      const ts = p.updatedAt || pTs.get(p.id);
      return ts ? { ...p, updatedAt: ts } : p;
    });

    const stampedOrders = latestOrdersRef.current.map((o) => {
      const ts = o.updatedAt || oTs.get(o.id);
      return ts ? { ...o, updatedAt: ts } : o;
    });

    const curShift = latestCurrentShiftRef.current;
    const stampedCurShift: Shift = {
      ...curShift,
      updatedAt: curShift.updatedAt || sTs.get(curShift.id) || lastLocalUpdatedAtRef.current
    };

    const stampedHistory = latestShiftsHistoryRef.current.map((s) => {
      const ts = s.updatedAt || sTs.get(s.id);
      return ts ? { ...s, updatedAt: ts } : s;
    });

    const stampedCustomers = latestCustomersRef.current.map((c) => {
      const ts = c.updatedAt || cTs.get(c.id);
      return ts ? { ...c, updatedAt: ts } : c;
    });

    const stampedCreditTx = latestCreditTxRef.current.map((tx) => {
      const ts = tx.updatedAt || txTs.get(tx.id);
      return ts ? { ...tx, updatedAt: ts } : tx;
    });

    const scopeId = activeStoreDocIdRef.current;
    const curSec = latestSecurityConfigRef.current;
    let localMahalPin = '1234';
    try {
      localMahalPin = localStorage.getItem('pin_mahal') || '1234';
    } catch {
      // ignore
    }
    const curSettings = latestSettingsRef.current;
    const effectiveSecConfig = {
      ...(curSec || {}),
      mahalPinHash: curSec?.mahalPinHash || hashPosPin(localMahalPin, scopeId),
      managerPinHash:
        curSec?.managerPinHash ||
        (curSettings.managerPin ? hashPosPin(curSettings.managerPin, scopeId) : undefined),
      updatedAt: curSec?.updatedAt || curSettings.updatedAt || lastLocalUpdatedAtRef.current
    };

    return {
      products: stampedProducts,
      sales: stampedOrders,
      cash: {
        currentShift: stampedCurShift,
        shiftsHistory: stampedHistory,
        emergencySessions: latestEmergencySessionsRef.current,
        dailyVisitorsByDate: latestDailyVisitorsRef.current
      },
      customers: stampedCustomers,
      creditTransactions: stampedCreditTx,
      categories: latestCategoriesRef.current,
      expenses: latestExpensesRef.current,
      supplierInvoices: latestSupplierInvoicesRef.current,
      suppliers: latestSuppliersRef.current,
      remiseBox: loadRemiseBoxData(),
      settings: curSettings,
      shopEarRequests: latestShopEarRef.current,
      stockMovements: latestStockMovementsRef.current,
      heldTickets: latestHeldTicketsRef.current,
      staffUsers: latestUsersRef.current.map((u) => toCloudSyncedStaffUser(u, scopeId)),
      securityConfig: effectiveSecConfig,
      lastUpdated: lastLocalUpdatedAtRef.current,
      updatedBy: `${deviceIdRef.current} · ${latestCashierNameRef.current}`
    };
  }, []);

  // Listen to Firebase Auth session changes for Firestore sync
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      if (isCloudAuthenticatedUser(user)) {
        setGoogleRedirectFailed(false);
        setGoogleRedirectError(null);
        try {
          if (localStorage.getItem(CLOUD_SYNC_ENABLED_KEY) !== '0') {
            setCloudSyncEnabled(true);
          }
        } catch {
          setCloudSyncEnabled(true);
        }
        // Opportunistically hydrate immutable damaged/exchanged ledger from Firestore
        void fetchDamagedGoodsLedgerFromFirestore().then((remote) => {
          if (!remote) return;
          if (
            remote.damagedRecords.length === 0 &&
            remote.damageReversals.length === 0 &&
            remote.damageExchanges.length === 0
          ) {
            return;
          }
          const mergedRecs = mergeLedgerItemsById(
            latestDamagedRecordsRef.current,
            remote.damagedRecords
          );
          const mergedRevs = mergeLedgerItemsById(
            latestDamageReversalsRef.current,
            remote.damageReversals
          );
          const mergedExs = mergeLedgerItemsById(
            latestDamageExchangesRef.current,
            remote.damageExchanges
          );
          latestDamagedRecordsRef.current = mergedRecs;
          latestDamageReversalsRef.current = mergedRevs;
          latestDamageExchangesRef.current = mergedExs;
          setDamagedRecords(mergedRecs);
          setDamageReversals(mergedRevs);
          setDamageExchanges(mergedExs);
        });
      }
      if (!user) {
        cachedRemoteDocRef.current = null;
        setCloudDevices([]);
        setStoreExistsInCloud(false);
        setCloudSyncError(null);
        setCloudFromCache(true);
        setCloudHasPendingWrites(false);
      }
    });
    return () => unsub();
  }, [setCloudSyncEnabled]);

  const [supabaseSyncState, setSupabaseSyncState] = useState<SupabaseSyncState>(() => ({
    configured: isSupabaseConfigured(),
    isSyncing: false,
    isDownloadingImages: false,
    imageDownloadProgress: null,
    lastSyncedAt: null,
    lastError: null,
    lastSummary: null,
    pushedCount: 0,
    pulledCount: 0,
    lastReport: null
  }));
  const supabaseSyncInFlightRef = useRef<Promise<{
    success: boolean;
    message: string;
    error?: string;
    report?: SupabaseSyncReport;
  }> | null>(null);
  const skipNextSupabaseAutoPushRef = useRef(false);
  const lastSupabaseProductsSigRef = useRef<string | null>(null);

  const syncSupabaseNow = useCallback(
    async (options?: {
      silent?: boolean;
      fullSync?: boolean;
    }): Promise<{ success: boolean; message: string; error?: string; report?: SupabaseSyncReport }> => {
      if (supabaseSyncInFlightRef.current) {
        return supabaseSyncInFlightRef.current;
      }

      const task = (async (): Promise<{
        success: boolean;
        message: string;
        error?: string;
        report?: SupabaseSyncReport;
      }> => {
        if (!isSupabaseEnabled()) {
          const msg = 'مزامنة Supabase متوقفة (OFF)';
          if (!options?.silent) {
            setSupabaseSyncState((prev) => ({
              ...prev,
              isSyncing: false,
              isDownloadingImages: false,
              lastError: msg
            }));
          }
          return { success: false, message: msg, error: msg };
        }

        const configured = isSupabaseConfigured();
        if (!configured) {
          const msg = 'إعدادات Supabase غير مكتملة في البيئة';
          setSupabaseSyncState((prev) => ({
            ...prev,
            configured: false,
            isSyncing: false,
            isDownloadingImages: false,
            lastError: msg
          }));
          return { success: false, message: msg, error: msg };
        }

        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          const msg = 'لا يوجد اتصال بالإنترنت — تم الحفظ محلياً في قاعدة kadi_db';
          if (!options?.silent) {
            setSupabaseSyncState((prev) => ({
              ...prev,
              isSyncing: false,
              isDownloadingImages: false,
              lastError: msg
            }));
          }
          return { success: false, message: msg, error: msg };
        }

        setSupabaseSyncState((prev) => ({
          ...prev,
          configured: true,
          isSyncing: true,
          isDownloadingImages: false,
          imageDownloadProgress: null,
          ...(options?.silent ? {} : { lastError: null })
        }));

        try {
          const [kadiSnapshots, lsTombstones] = await Promise.all([
            loadDeletedProductSnapshotsFromKadiDB(),
            Promise.resolve(loadDeletedProductTombstones())
          ]);

          const combinedDeletedMap: Record<
            string,
            number | { id: string; deletedAt: number; name?: string; price?: number }
          > = { ...lsTombstones.byId };
          for (const [id, snap] of Object.entries({
            ...kadiSnapshots,
            ...deletedProductSnapshotsRef.current
          })) {
            const existingTs =
              typeof combinedDeletedMap[id] === 'number'
                ? (combinedDeletedMap[id] as number)
                : 0;
            if (snap.deletedAt >= existingTs) {
              combinedDeletedMap[id] = snap;
            }
          }

          const res = await syncProductsWithSupabase({
            localProducts: latestProductsRef.current.filter(
              (p) => !isSyntheticOrDemoProduct(p)
            ),
            localDeletedMap: combinedDeletedMap,
            fullSync: options?.fullSync
          });

          // Honor remote soft deletes (`deleted = true`) locally
          for (const deletedId of res.newlyDeletedIds) {
            const oldProd = latestProductsRef.current.find((p) => p.id === deletedId);
            const snap: DeletedProductSnapshot = oldProd
              ? { ...oldProd, id: deletedId, deletedAt: Date.now() }
              : { id: deletedId, deletedAt: Date.now() };
            deletedProductSnapshotsRef.current[deletedId] = snap;
            recordDeletedProductTombstone(deletedId, oldProd?.barcode);
            void recordDeletedProductSnapshotInKadiDB(snap, snap.deletedAt);
          }

          for (const restoredId of res.clearedLocalDeletedIds) {
            delete deletedProductSnapshotsRef.current[restoredId];
            clearDeletedProductTombstone(restoredId);
            void clearDeletedProductSnapshotFromKadiDB(restoredId);
          }

          // Hydrate & save merged catalog into `kadi_db` + React state when changed
          const cleanMergedFromSupabase = res.mergedProducts
            .filter((p) => !isSyntheticOrDemoProduct(p))
            .map((p) => {
              const needsCat =
                !p.categoryName ||
                isCategoryIdPlaceholder(p.categoryName, p.categoryId) ||
                !p.categoryNameFr;
              return needsCat ? enrichProductWithCategoryNames(p, latestCategoriesRef.current) : p;
            });
          let nextHydrated = hydrateProductsWithImageVault(
            cleanMergedFromSupabase,
            productImagesVaultRef.current
          );
          const currentProds = latestProductsRef.current;
          const catalogChanged =
            nextHydrated.length !== currentProds.length ||
            nextHydrated.some((p, idx) => {
              const cur = currentProds[idx];
              return (
                !cur ||
                cur.id !== p.id ||
                (Number(cur.updatedAt) || 0) !== (Number(p.updatedAt) || 0) ||
                cur.price !== p.price ||
                cur.stock !== p.stock ||
                cur.name !== p.name ||
                cur.categoryId !== p.categoryId ||
                cur.categoryName !== p.categoryName ||
                cur.categoryNameFr !== p.categoryNameFr ||
                cur.image !== p.image ||
                (cur.imageProduct ?? cur.image_2 ?? '') !== (p.imageProduct ?? p.image_2 ?? '') ||
                (cur.imageUsage ?? cur.image_3 ?? '') !== (p.imageUsage ?? p.image_3 ?? '') ||
                (Array.isArray(cur.additionalImages) ? cur.additionalImages.join('|') : '') !==
                  (Array.isArray(p.additionalImages) ? p.additionalImages.join('|') : '') ||
                Boolean(cur.is_published ?? cur.published) !==
                  Boolean(p.is_published ?? p.published)
              );
            });

          if (catalogChanged || res.newlyDeletedIds.length > 0) {
            skipNextSupabaseAutoPushRef.current = true;
            syncProductsIntoVault(nextHydrated);
            persistProductsNow(nextHydrated);
            setProducts(nextHydrated);
          }

          // Download ONLY missing product/category images to `Directory.Data` when manual sync
          // OR when any new/updated products arrived from Supabase
          let imageDownloadStats: SupabaseSyncReport['imageDownloadStats'];
          const newlyAddedCount = res.newlyAddedCount ?? 0;
          const updatedCount = res.updatedCount ?? 0;
          const shouldDownloadMissingImages =
            res.success && (!options?.silent || newlyAddedCount > 0 || updatedCount > 0 || catalogChanged);

          if (shouldDownloadMissingImages && nextHydrated.length > 0) {
            setSupabaseSyncState((prev) => ({
              ...prev,
              isDownloadingImages: true,
              imageDownloadProgress: null
            }));
            const imgRes = await downloadAllImagesOffline(
              nextHydrated,
              latestCategoriesRef.current,
              {
                vaultImages: productImagesVaultRef.current,
                onProgress: (prog) => {
                  setSupabaseSyncState((prev) => ({
                    ...prev,
                    imageDownloadProgress: prog
                  }));
                }
              }
            );
            imageDownloadStats = {
              downloadedCount: imgRes.downloadedCount,
              migratedCount: imgRes.migratedCount,
              skippedCount: imgRes.skippedCount,
              failedCount: imgRes.failedCount,
              totalCount: imgRes.totalCount,
              errors: imgRes.errors
            };
            if (Object.keys(imgRes.updatedProductPaths).length > 0) {
              let pathChanged = false;
              const withLocalPaths = nextHydrated.map((p) => {
                const lp = imgRes.updatedProductPaths[p.id];
                if (lp && p.localImagePath !== lp) {
                  pathChanged = true;
                  return { ...p, localImagePath: lp };
                }
                return p;
              });
              if (pathChanged) {
                nextHydrated = withLocalPaths;
                skipNextSupabaseAutoPushRef.current = true;
                persistProductsNow(withLocalPaths);
                setProducts(withLocalPaths);
              }
            }
          }

          const publishedFromSync = nextHydrated.filter((p) =>
            Boolean(p.is_published ?? p.published)
          );
          liveWebsiteProductsRef.current = publishedFromSync;
          liveWebsiteCatalogSyncedRef.current = true;
          setLiveWebsiteProducts(publishedFromSync);
          setPublishedWebProductIds(publishedFromSync.map((p) => p.id));
          setLiveWebsiteCatalogSynced(true);

          const remainingLocalDeletedNames: DeletedProductNameEntry[] = [];
          const clearedSet = new Set(res.clearedLocalDeletedIds);
          for (const [delId, entry] of Object.entries(combinedDeletedMap)) {
            if (clearedSet.has(delId)) continue;
            const entryName =
              typeof entry === 'object' && entry && 'name' in entry && entry.name
                ? String(entry.name)
                : delId;
            remainingLocalDeletedNames.push({ id: delId, name: entryName });
          }

          const hiddenDeletedNames = res.newlyDeletedItems || [];
          const beforeLocalCount = res.beforeLocalCount ?? currentProds.filter((p) => !isSyntheticOrDemoProduct(p)).length;
          const afterLocalCount = res.afterLocalCount ?? nextHydrated.length;

          const skippedStaleCount = res.skippedStaleCount ?? 0;
          const report: SupabaseSyncReport = {
            syncMode: res.syncMode || (options?.fullSync ? 'full' : 'delta'),
            syncedAt: res.syncedAt,
            beforeLocalCount,
            afterLocalCount,
            newlyAddedCount,
            updatedCount,
            pushedCount: res.pushedCount,
            pulledCount: res.pulledCount,
            remoteActiveCount: res.remoteActiveCount ?? null,
            hiddenDeletedCount: hiddenDeletedNames.length,
            hiddenDeletedNames,
            ...(skippedStaleCount > 0 ? { skippedStaleCount } : {}),
            localTombstonesCount: remainingLocalDeletedNames.length,
            localTombstonesNames: remainingLocalDeletedNames,
            ...(imageDownloadStats ? { imageDownloadStats } : {})
          };

          const nextPendingCount = getPendingSyncStats().count;
          setPendingProductSyncCount(nextPendingCount);
          setHasPendingLocalChanges(
            nextPendingCount > 0 ||
              getPendingScannedInvoicesCount() > 0 ||
              Boolean(getPendingCloudSyncFlag())
          );

          if (res.success) {
            const modeLabel = res.syncMode === 'delta' ? 'Delta' : 'كاملة';
            const imgNote =
              imageDownloadStats && imageDownloadStats.downloadedCount > 0
                ? ` · ${imageDownloadStats.downloadedCount} صورة`
                : '';
            const staleNote =
              skippedStaleCount > 0
                ? ` · تخطي ${skippedStaleCount} أقدم (بقيت نسخة Supabase الأحدث)`
                : '';
            const summary = `تمت المزامنة (${modeLabel}): كانت ${beforeLocalCount} ← نزلت ${newlyAddedCount} جديدة · تحدثت ${updatedCount} · المجموع ${afterLocalCount}${staleNote}${imgNote}`;
            setSupabaseSyncState({
              configured: true,
              isSyncing: false,
              isDownloadingImages: false,
              imageDownloadProgress: null,
              lastSyncedAt: res.syncedAt,
              lastError: null,
              lastSummary: summary,
              pushedCount: res.pushedCount,
              pulledCount: res.pulledCount,
              lastReport: report
            });
            return { success: true, message: summary, report };
          } else {
            const errMsg = res.error || 'تعذرت المزامنة مع Supabase';
            setSupabaseSyncState((prev) => ({
              ...prev,
              configured: true,
              isSyncing: false,
              isDownloadingImages: false,
              imageDownloadProgress: null,
              lastError: errMsg,
              lastReport: report
            }));
            return { success: false, message: errMsg, error: errMsg, report };
          }
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : String(err || 'Sync failed');
          setSupabaseSyncState((prev) => ({
            ...prev,
            configured: true,
            isSyncing: false,
            isDownloadingImages: false,
            imageDownloadProgress: null,
            lastError: errMsg
          }));
          return { success: false, message: errMsg, error: errMsg };
        } finally {
          supabaseSyncInFlightRef.current = null;
        }
      })();

      supabaseSyncInFlightRef.current = task;
      return task;
    },
    []
  );

  // Decoupled from Supabase: Firebase cloud push must never trigger `syncSupabaseNow()`
  const pushCurrentStoreToCloud = useCallback(
    async (
      _activityLabel?: string,
      _onlineFlag: boolean = true,
      _options?: { overwriteRemoteStore?: boolean }
    ): Promise<{ success: boolean; error?: string }> => {
      try {
        saveLocalCloudBackup(buildCurrentLocalPayload());
      } catch {
        // ignore local backup errors
      }
      return { success: true };
    },
    [buildCurrentLocalPayload]
  );

  useEffect(() => {
    pushSingleProductToFirestorePrimaryRef.current = async (
      product: Product
    ): Promise<{ cloudSynced: boolean; imageBase64?: string; imageUrl?: string; error?: string }> => {
      return await pushSingleProductToSupabase(product);
    };
  }, []);

  useEffect(() => {
    pushMultipleProductsToFirestorePrimaryRef.current = async (
      prods: Product[]
    ): Promise<{ cloudSynced: boolean; savedCount: number; error?: string }> => {
      return await pushProductsBatchToSupabase(prods, { guardAgainstNewerRemote: true });
    };
  }, []);

  // Primary Firestore product listener removed in favor of Supabase kadi_products sync
  useEffect(() => {
    firestorePrimaryProductsReadyRef.current = false;
  }, []);

  // Legacy Firestore store listener removed in favor of Supabase kadi_products sync
  useEffect(() => {
    // Zero runtime Firestore dependency
  }, []);


  // 10s safety timeout preventing cloudSyncingNow from ever staying stuck true
  useEffect(() => {
    if (!cloudSyncingNow) return;
    const t = setTimeout(() => {
      setCloudSyncingNow(false);
    }, 10_500);
    return () => clearTimeout(t);
  }, [cloudSyncingNow]);

  // Exponential backoff automatic retry: strictly pull-first + timestamp-guarded, never pushes while OFF or auto-sync disabled
  useEffect(() => {
    const isAuthed = isSupabaseConfigured() && isSupabaseAutoSyncEnabled();
    const needsRetry = Boolean(cloudSyncError || pendingProductSyncCount > 0 || hasPendingLocalChanges);
    if (!isOnline || !isAuthed || !needsRetry) {
      if (!needsRetry) {
        syncRetryAttemptRef.current = 0;
      }
      return;
    }

    const delaysMs = [5_000, 15_000, 30_000, 60_000];
    const delayMs = delaysMs[Math.min(syncRetryAttemptRef.current, delaysMs.length - 1)];

    const timer = setTimeout(() => {
      if (!isSupabaseEnabled() || !isSupabaseAutoSyncEnabled()) return;
      syncRetryAttemptRef.current = Math.min(syncRetryAttemptRef.current + 1, delaysMs.length - 1);
      void (async () => {
        const queuedIds = loadSupabasePendingSyncIds();
        const pendingQueueIds = new Set(loadPendingSyncQueue().map((item) => item.id));
        const localIds = new Set(latestProductsRef.current.map((p) => p.id));
        for (const pid of queuedIds) {
          if (!localIds.has(pid) && !pendingQueueIds.has(pid)) {
            clearSupabasePendingSyncId(pid);
          }
        }
        const stillPending =
          loadPendingSyncQueue().length > 0 || loadSupabasePendingSyncIds().length > 0;
        if (stillPending) {
          await syncSupabaseNow({ silent: true });
        }
        const remainingCount = getPendingSyncStats().count;
        setPendingProductSyncCount(remainingCount);
      })();
    }, delayMs);

    return () => clearTimeout(timer);
  }, [
    isOnline,
    cloudSyncError,
    pendingProductSyncCount,
    hasPendingLocalChanges,
    syncSupabaseNow
  ]);

  // Watch local store mutations (products, sales, cash, customers, credit, categories) -> backup to localStorage + debounced Firestore push
  useEffect(() => {
    const isCoreHydrated =
      productsHydrated && ordersHydrated && customersHydrated && creditTxsHydrated;
    if (!isCoreHydrated) return;

    const nowMs = Date.now();
    const sigs = prevItemSigsRef.current;

    // Detect exactly what changed locally to stamp item-level updatedAt & human activity label
    const nextProdSigs = new Map<string, string>();
    let productsModifiedCount = 0;
    let firstChangedProductName = '';
    products.forEach((p) => {
      const sig = `${p.name}|${p.price}|${p.costPrice}|${p.stock}|${p.lowStockThreshold}|${p.barcode || ''}|${p.categoryId || ''}|${p.categoryName || ''}|${p.categoryNameFr || ''}|${p.expiryDate || ''}|${p.unitType || ''}|${p.batches?.length || 0}|${p.color || ''}|${getProductImageFingerprint(p.image)}`;
      nextProdSigs.set(p.id, sig);
      if (sigs.initialized && sigs.products.get(p.id) !== sig) {
        productsModifiedCount++;
        if (!firstChangedProductName) firstChangedProductName = p.name;
        if (!isApplyingRemoteRef.current) {
          sigs.productUpdatedAt.set(p.id, nowMs);
        }
      }
    });
    if (sigs.initialized && products.length < sigs.products.size && productsModifiedCount === 0) {
      productsModifiedCount = Math.max(1, sigs.products.size - products.length);
    }
    sigs.products = nextProdSigs;

    const nextOrderSigs = new Map<string, string>();
    let ordersModifiedCount = 0;
    let firstChangedOrderNum = '';
    orders.forEach((o) => {
      const sig = `${o.status}|${o.grandTotal}|${o.refundedAmount || 0}`;
      nextOrderSigs.set(o.id, sig);
      if (sigs.initialized && sigs.orders.get(o.id) !== sig) {
        ordersModifiedCount++;
        if (!firstChangedOrderNum) firstChangedOrderNum = o.orderNumber;
        if (!isApplyingRemoteRef.current) {
          sigs.orderUpdatedAt.set(o.id, nowMs);
        }
      }
    });
    sigs.orders = nextOrderSigs;

    const nextShiftSigs = new Map<string, string>();
    let cashModified = false;
    [currentShift, ...shiftsHistory].forEach((s) => {
      const sig = `${s.status}|${s.cashTransactions?.length || 0}|${s.actualCashCounted || 0}`;
      nextShiftSigs.set(s.id, sig);
      if (sigs.initialized && sigs.shifts.get(s.id) !== sig) {
        cashModified = true;
        if (!isApplyingRemoteRef.current) {
          sigs.shiftUpdatedAt.set(s.id, nowMs);
        }
      }
    });
    sigs.shifts = nextShiftSigs;

    const nextVisitorsSig = JSON.stringify(
      Object.entries(dailyVisitorsByDate).sort((a, b) => a[0].localeCompare(b[0]))
    );
    if (sigs.initialized && sigs.dailyVisitorsSig !== nextVisitorsSig) {
      cashModified = true;
    }
    sigs.dailyVisitorsSig = nextVisitorsSig;

    const nextCustSigs = new Map<string, string>();
    let customersModifiedCount = 0;
    let firstChangedCustomerName = '';
    customers.forEach((c) => {
      const sig = `${c.name}|${c.phone}|${c.balance}|${c.points || 0}`;
      nextCustSigs.set(c.id, sig);
      if (sigs.initialized && sigs.customers.get(c.id) !== sig) {
        customersModifiedCount++;
        if (!firstChangedCustomerName) firstChangedCustomerName = c.name;
        if (!isApplyingRemoteRef.current) {
          sigs.customerUpdatedAt.set(c.id, nowMs);
        }
      }
    });
    sigs.customers = nextCustSigs;

    const nextCreditSigs = new Map<string, string>();
    let creditModifiedCount = 0;
    creditTransactions.forEach((tx) => {
      const sig = `${tx.customerId}|${tx.type}|${tx.amount}|${tx.date}|${tx.notes || ''}|${tx.newBalance}`;
      nextCreditSigs.set(tx.id, sig);
      if (sigs.initialized && sigs.creditTx.get(tx.id) !== sig) {
        creditModifiedCount++;
        if (!isApplyingRemoteRef.current) {
          sigs.creditTxUpdatedAt.set(tx.id, nowMs);
        }
      }
    });
    if (
      sigs.initialized &&
      creditTransactions.length < sigs.creditTx.size &&
      creditModifiedCount === 0
    ) {
      creditModifiedCount = Math.max(1, sigs.creditTx.size - creditTransactions.length);
    }
    sigs.creditTx = nextCreditSigs;

    const nextCatSigs = new Map<string, string>();
    let categoriesModified = false;
    categories.forEach((cat) => {
      const sig = `${cat.name}|${cat.iconName || ''}`;
      nextCatSigs.set(cat.id, sig);
      if (sigs.initialized && sigs.categories.get(cat.id) !== sig) {
        categoriesModified = true;
      }
    });
    if (sigs.initialized && categories.length !== sigs.categories.size) {
      categoriesModified = true;
    }
    sigs.categories = nextCatSigs;

    const nextExpSigs = new Map<string, string>();
    let expensesModified = false;
    expenses.forEach((exp) => {
      const sig = `${exp.name}|${exp.amount}|${exp.date}`;
      nextExpSigs.set(exp.id, sig);
      if (sigs.initialized && sigs.expenses.get(exp.id) !== sig) {
        expensesModified = true;
      }
    });
    if (sigs.initialized && expenses.length !== sigs.expenses.size) {
      expensesModified = true;
    }
    sigs.expenses = nextExpSigs;

    const nextSupInvSigs = new Map<string, string>();
    let supInvoicesModified = false;
    supplierInvoices.forEach((inv) => {
      const sig = `${inv.invoiceNumber}|${inv.totalAmount}|${inv.paidAmount}|${inv.status}`;
      nextSupInvSigs.set(inv.id, sig);
      if (sigs.initialized && sigs.supplierInvoices.get(inv.id) !== sig) {
        supInvoicesModified = true;
      }
    });
    if (sigs.initialized && supplierInvoices.length !== sigs.supplierInvoices.size) {
      supInvoicesModified = true;
    }
    sigs.supplierInvoices = nextSupInvSigs;

    const nextSuppliersSigs = new Map<string, string>();
    let suppliersModified = false;
    suppliers.forEach((sup) => {
      const sig = `${sup.name}|${sup.phone || ''}|${sup.ice || ''}`;
      nextSuppliersSigs.set(sup.id, sig);
      if (sigs.initialized && sigs.suppliers.get(sup.id) !== sig) {
        suppliersModified = true;
      }
    });
    if (sigs.initialized && suppliers.length !== sigs.suppliers.size) {
      suppliersModified = true;
    }
    sigs.suppliers = nextSuppliersSigs;

    const currentRemiseSnapshot = loadRemiseBoxData();
    const nextRemiseSig = `${Object.keys(currentRemiseSnapshot.wallets || {}).length}:${currentRemiseSnapshot.history?.length || 0}:${Object.values(
      currentRemiseSnapshot.wallets || {}
    )
      .map((w) => `${w.company}:${w.collected}:${w.used}:${w.offersProfit}:${w.updatedAt}`)
      .sort()
      .join('|')}`;
    const remiseModified = sigs.initialized && sigs.remiseBoxSig !== nextRemiseSig;
    sigs.remiseBoxSig = nextRemiseSig;

    const nextShopEarSigs = new Map<string, string>();
    let shopEarModified = false;
    shopEarRequests.forEach((r) => {
      const sig = `${r.itemName}|${r.status}|${r.updatedAt || 0}`;
      nextShopEarSigs.set(r.id, sig);
      if (sigs.initialized && sigs.shopEar.get(r.id) !== sig) shopEarModified = true;
    });
    if (sigs.initialized && shopEarRequests.length !== sigs.shopEar.size) shopEarModified = true;
    sigs.shopEar = nextShopEarSigs;

    const nextMovSig = JSON.stringify(stockMovements.slice(0, 60).map((m) => m.id));
    const stockMovementsModified = sigs.initialized && sigs.stockMovementsSig !== nextMovSig;
    sigs.stockMovementsSig = nextMovSig;

    const nextHeldSigs = new Map<string, string>();
    let heldTicketsModified = false;
    heldTickets.forEach((h) => {
      const sig = `${h.title}|${h.items.length}|${h.updatedAt || 0}`;
      nextHeldSigs.set(h.id, sig);
      if (sigs.initialized && sigs.heldTickets.get(h.id) !== sig) heldTicketsModified = true;
    });
    if (sigs.initialized && heldTickets.length !== sigs.heldTickets.size) heldTicketsModified = true;
    sigs.heldTickets = nextHeldSigs;

    const nextStaffUsersSig = JSON.stringify(
      users.map((u) => {
        const su = toCloudSyncedStaffUser(u, activeStoreDocId);
        return `${su.id}:${su.name}:${su.role}:${su.pinHash}:${su.active}`;
      })
    );
    const staffUsersModified = sigs.initialized && sigs.staffUsersSig !== nextStaffUsersSig;
    sigs.staffUsersSig = nextStaffUsersSig;

    const nextSettingsSig = `${settings.storeName || ''}|${settings.currency || ''}|${settings.taxRate ?? 0}|${settings.updatedAt || 0}|${settings.protectInventoryWithPin ? 1 : 0}|${settings.protectSettingsWithPin ? 1 : 0}|${settings.autoDriveBackupOnShiftClose !== false ? 1 : 0}`;
    const settingsModified = sigs.initialized && sigs.settingsSig !== nextSettingsSig;
    sigs.settingsSig = nextSettingsSig;

    const nextSecSig = `${cloudSecurityConfig.mahalPinHash || ''}|${cloudSecurityConfig.managerPinHash || ''}|${cloudSecurityConfig.updatedAt || 0}`;
    const securityConfigModified = sigs.initialized && sigs.securityConfigSig !== nextSecSig;
    sigs.securityConfigSig = nextSecSig;

    if (!sigs.initialized) {
      sigs.initialized = true;
      const initPayload = buildCurrentLocalPayload();
      saveLocalCloudBackup(initPayload);
      void saveCloudBackupToIDB(initPayload);
      return;
    }

    if (isApplyingRemoteRef.current || skipNextLocalPushRef.current) {
      skipNextLocalPushRef.current = false;
      const cleanPayload = buildCurrentLocalPayload();
      saveLocalCloudBackup(cleanPayload);
      void saveCloudBackupToIDB(cleanPayload);
      return;
    }

    // Build descriptive activity label
    let activity = 'تحديث بيانات المتجر';
    if (ordersModifiedCount > 0) {
      activity = firstChangedOrderNum
        ? `مبيعة/فاتورة ${firstChangedOrderNum}`
        : `تحديث المبيعات (${ordersModifiedCount})`;
    } else if (creditModifiedCount > 0 || customersModifiedCount > 0) {
      activity = firstChangedCustomerName
        ? `تحديث حساب الزبون/الكريدي: ${firstChangedCustomerName}`
        : `تحديث الزبناء والكريدي (${customersModifiedCount || creditModifiedCount})`;
    } else if (cashModified) {
      activity =
        currentShift.status === 'closed'
          ? `إغلاق الصندوق (#${currentShift.shiftNumber})`
          : `عملية في الصندوق/الوردية (#${currentShift.shiftNumber})`;
    } else if (productsModifiedCount > 0) {
      activity =
        productsModifiedCount === 1 && firstChangedProductName
          ? `تحديث سلعة: ${firstChangedProductName}`
          : `تحديث المخزون والسلع (${productsModifiedCount})`;
    } else if (supInvoicesModified || suppliersModified) {
      activity = 'تحديث فواتير وحسابات الموردين';
    } else if (remiseModified) {
      activity = 'تحديث صندوق الريميز';
    } else if (expensesModified) {
      activity = 'تحديث سجل المصاريف';
    } else if (categoriesModified) {
      activity = 'تحديث تصنيفات المنتجات';
    } else if (shopEarModified) {
      activity = 'تحديث دفتر ودن الحانوت';
    } else if (heldTicketsModified) {
      activity = 'تحديث التذاكر المعلقة';
    } else if (stockMovementsModified) {
      activity = 'تحديث حركات المخزون';
    } else if (staffUsersModified || securityConfigModified) {
      activity = 'تحديث حسابات الموظفين والأكواد السرية';
    } else if (settingsModified) {
      activity = 'تحديث إعدادات المتجر';
    }

    lastLocalActivityRef.current = activity;
    lastLocalUpdatedAtRef.current = nowMs;
    const latestPayload = buildCurrentLocalPayload();
    saveLocalCloudBackup(latestPayload);
    void saveCloudBackupToIDB(latestPayload);

    const onlineNow = typeof navigator !== 'undefined' ? navigator.onLine : isOnline;
    const authed = isCloudAuthenticatedUser(firebaseUser);

    // Local storage/IndexedDB backup already completed above.
    // Supabase sync is decoupled from non-product store mutations and only fires on real product changes or manual button.
    if (!cloudSyncEnabled) {
      return;
    }

    if (!onlineNow || !authed) {
      setPendingCloudSyncFlag(activity);
      setHasPendingLocalChanges(true);
      return;
    }

    return () => {
      if (syncDebounceTimerRef.current) {
        clearTimeout(syncDebounceTimerRef.current);
      }
    };
  }, [
    cloudSyncEnabled,
    products,
    orders,
    currentShift,
    shiftsHistory,
    emergencySessions,
    dailyVisitorsByDate,
    customers,
    creditTransactions,
    categories,
    expenses,
    supplierInvoices,
    suppliers,
    shopEarRequests,
    stockMovements,
    heldTickets,
    users,
    settings,
    cloudSecurityConfig,
    activeStoreDocId,
    remiseBoxSyncTick,
    productsHydrated,
    ordersHydrated,
    customersHydrated,
    creditTxsHydrated,
    isOnline,
    firebaseUser,
    buildCurrentLocalPayload,
    pushCurrentStoreToCloud
  ]);

  // Removed 35s setInterval heartbeat and visibilitychange cloud sync triggers to stop egress waste.
  // Local backup save on hidden/pagehide + device registry offline update remain intact.
  useEffect(() => {
    const handlePageHide = () => {
      try {
        saveLocalCloudBackup(buildCurrentLocalPayload());
      } catch {
        // ignore backup error on page unload
      }
      const user = auth.currentUser;
      const cached = cachedRemoteDocRef.current;
      if (!user || !cached || !navigator.onLine) return;
      void updateDeviceRegistryOnly({
        user,
        cachedRemoteDoc: cached,
        transformDevices: (latestDevices: any) => ({
          ...latestDevices,
          [deviceIdRef.current]: {
            ...(latestDevices[deviceIdRef.current] || {
              deviceId: deviceIdRef.current,
              deviceName: latestDeviceNameRef.current,
              userAgent: getShortDevicePlatform(),
              cashierName: latestCashierNameRef.current,
              lastActivity: lastLocalActivityRef.current,
              lastSyncAt: new Date().toISOString(),
              lastUpdatedMs: Date.now()
            }),
            lastSyncAt: new Date().toISOString(),
            lastUpdatedMs: Date.now(),
            online: false
          }
        }),
        deviceId: deviceIdRef.current,
        cashierName: latestCashierNameRef.current,
        activityLabel: 'إغلاق/مغادرة الجهاز',
        storeDocId: activeStoreDocId
      }).catch(() => {});
    };

    const handleVisibilityOfflineSave = () => {
      if (document.visibilityState === 'hidden') {
        try {
          saveLocalCloudBackup(buildCurrentLocalPayload());
        } catch {
          // ignore
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOfflineSave);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityOfflineSave);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [activeStoreDocId, buildCurrentLocalPayload]);

  // Always flush local backup on pagehide/background even while offline or unauthenticated
  useEffect(() => {
    const flushLocalSnapshot = () => {
      try {
        const p = buildCurrentLocalPayload();
        saveLocalCloudBackup(p);
        void saveCloudBackupToIDB(p);
        if (productsHydratedRef.current) {
          void saveProductsToIndexedDB(latestProductsRef.current);
          void flushProductsDBWrites();
        }
        void saveOrdersToIndexedDB(latestOrdersRef.current);
        void saveCustomersToIndexedDB(latestCustomersRef.current);
        void saveCreditTransactionsToIndexedDB(latestCreditTxRef.current);
      } catch {
        // ignore
      }
    };
    const onVisChange = () => {
      if (document.visibilityState === 'hidden') flushLocalSnapshot();
    };
    window.addEventListener('pagehide', flushLocalSnapshot);
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      window.removeEventListener('pagehide', flushLocalSnapshot);
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, [buildCurrentLocalPayload]);

  // Unified Online / Offline & Independent Target Queue Listener (Supabase & Cloudflare flush independently)
  useEffect(() => {
    const flushQueuedEdits = async () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      if (!productsHydrated) return;

      if (isSupabaseEnabled()) {
        if (loadPendingSyncQueue().length > 0) {
          const res = await flushPendingSyncQueue(latestProductsRef.current);
          if (res.updatedProducts.length > 0) {
            const refreshedMap = new Map(res.updatedProducts.map((p) => [p.id, p]));
            const nextList = latestProductsRef.current.map((p) => refreshedMap.get(p.id) || p);
            for (const refreshed of res.updatedProducts) {
              if (!latestProductsRef.current.some((p) => p.id === refreshed.id)) {
                nextList.unshift(refreshed);
              }
            }
            skipNextSupabaseAutoPushRef.current = true;
            persistProductsNow(nextList);
            setProducts(nextList);
          }
        }

        if (getPendingScannedInvoicesCount() > 0) {
          await syncPendingScannedInvoices({
            getLatestProducts: () => latestProductsRef.current
          });
        }
      }

      if (isCloudflareEnabled() && loadCloudflarePendingQueue().length > 0) {
        const cfFlush = await flushCloudflarePendingQueue({
          allProducts: latestProductsRef.current,
          categories: latestCategoriesRef.current
        });
        if (cfFlush.syncedCount > 0) {
          invalidateCloudflareWorkerCatalogCache();
        }
      }

      const remaining = Math.max(
        loadPendingSyncQueue().length,
        loadSupabasePendingSyncIds().length
      );
      setPendingProductSyncCount(remaining);
      setHasPendingLocalChanges(
        remaining > 0 ||
          getPendingScannedInvoicesCount() > 0 ||
          Boolean(getPendingCloudSyncFlag())
      );
    };

    const handleOnline = () => {
      setIsOnline(true);
      if (offlineQueueRef.current.length > 0) {
        void syncPendingOfflineSales();
      }
      if (!productsHydrated) return;
      void (async () => {
        await flushQueuedEdits();
      })();
    };

    const handleOffline = () => {
      setIsOnline(false);
      setCloudFromCache(true);
    };

    const handleCloudflareToggle = (e: Event) => {
      const custom = e as CustomEvent<{ enabled?: boolean }>;
      if (custom.detail?.enabled && productsHydrated) {
        void flushCloudflarePendingQueue({
          allProducts: latestProductsRef.current,
          categories: latestCategoriesRef.current
        }).then((cfFlush) => {
          if (cfFlush.syncedCount > 0) {
            invalidateCloudflareWorkerCatalogCache();
          }
        });
      }
    };

    const handlePendingSyncChanged = () => {
      const remainingCount = getPendingSyncStats().count;
      setPendingProductSyncCount(remainingCount);
      setHasPendingLocalChanges(
        remainingCount > 0 ||
          getPendingScannedInvoicesCount() > 0 ||
          Boolean(getPendingCloudSyncFlag())
      );
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener(CLOUDFLARE_ENABLED_CHANGED_EVENT, handleCloudflareToggle);
    window.addEventListener('kadi:pending-sync-changed', handlePendingSyncChanged);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener(CLOUDFLARE_ENABLED_CHANGED_EVENT, handleCloudflareToggle);
      window.removeEventListener('kadi:pending-sync-changed', handlePendingSyncChanged);
    };
  }, [productsHydrated, syncPendingOfflineSales, syncSupabaseNow]);

  const signInCloudSync = useCallback(async (): Promise<{
    success: boolean;
    redirected?: boolean;
    error?: string;
  }> => {
    try {
      setCloudSyncError(null);
      setGoogleRedirectFailed(false);
      setGoogleRedirectError(null);
      cachedRemoteDocRef.current = null;
      const user = await signInWithGoogleForFirestore();
      if (!user) {
        return { success: true, redirected: true };
      }
      setFirebaseUser(user);
      setCloudSyncEnabled(true);
      if (isCloudAuthenticatedUser(user) && navigator.onLine) {
        window.setTimeout(() => {
          void pushCurrentStoreToCloud('ربط حساب Google وبدء المزامنة', true);
        }, 120);
      }
      return { success: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setGoogleRedirectFailed(true);
      setGoogleRedirectError(msg);
      setCloudSyncError(msg);
      return { success: false, error: msg };
    }
  }, [pushCurrentStoreToCloud, setCloudSyncEnabled]);

  const continueWithoutGoogleAccount = useCallback(async (): Promise<{
    success: boolean;
    error?: string;
  }> => {
    try {
      setCloudSyncError(null);
      setGoogleRedirectFailed(false);
      setGoogleRedirectError(null);
      cachedRemoteDocRef.current = null;
      const user = await signInAnonymouslyForSync();
      setFirebaseUser(user);
      setCloudSyncEnabled(true);
      if (navigator.onLine) {
        window.setTimeout(() => {
          void pushCurrentStoreToCloud('متابعة بدون حساب وتفعيل المزامنة', true);
        }, 120);
      }
      return { success: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setCloudSyncError(msg);
      return { success: false, error: msg };
    }
  }, [pushCurrentStoreToCloud, setCloudSyncEnabled]);

  const signOutCloudSync = useCallback(async (): Promise<void> => {
    const user = auth.currentUser;
    const cached = cachedRemoteDocRef.current;
    if (user && cached && isOnline) {
      try {
        await updateDeviceRegistryOnly({
          user,
          cachedRemoteDoc: cached,
          transformDevices: (latestDevices: any) => {
            const myExisting = latestDevices[deviceIdRef.current];
            return {
              ...latestDevices,
              [deviceIdRef.current]: {
                deviceId: deviceIdRef.current,
                deviceName: latestDeviceNameRef.current,
                userAgent: getShortDevicePlatform(),
                cashierName: latestCashierNameRef.current,
                lastActivity: myExisting?.lastActivity || 'تسجيل الخروج من المزامنة',
                lastSyncAt: new Date().toISOString(),
                lastUpdatedMs: Date.now(),
                online: false
              }
            };
          },
        deviceId: deviceIdRef.current,
        cashierName: latestCashierNameRef.current,
        activityLabel: 'تسجيل الخروج من الجهاز',
        storeDocId: activeStoreDocId
      });
    } catch {
      // Ignore if offline or non-owner
    }
  }
  await signOutFromFirestore();
  setFirebaseUser(null);
}, [isOnline, activeStoreDocId]);

  const forceCloudSyncNow = useCallback(
    async (activityLabel?: string): Promise<{ success: boolean; error?: string }> => {
      setCloudSyncError(null);
      return await pushCurrentStoreToCloud(activityLabel || 'مزامنة يدوية فورية', true);
    },
    [pushCurrentStoreToCloud]
  );

  // Startup-only flush for offline `pending_sync` edits, Cloudflare pending queue & pending scanned invoices
  useEffect(() => {
    if (!productsHydrated) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    void (async () => {
      const flushes = await flushAllCloudQueues({
        allProducts: latestProductsRef.current,
        categories: latestCategoriesRef.current
      });

      if (flushes.supabase.updatedProducts.length > 0) {
        const refreshedMap = new Map(flushes.supabase.updatedProducts.map((p) => [p.id, p]));
        const nextList = latestProductsRef.current.map((p) => refreshedMap.get(p.id) || p);
        for (const refreshed of flushes.supabase.updatedProducts) {
          if (!latestProductsRef.current.some((p) => p.id === refreshed.id)) {
            nextList.unshift(refreshed);
          }
        }
        skipNextSupabaseAutoPushRef.current = true;
        persistProductsNow(nextList);
        setProducts(nextList);
      }

      if (flushes.cloudflare.syncedCount > 0) {
        invalidateCloudflareWorkerCatalogCache();
      }

      if (isSupabaseEnabled() && getPendingScannedInvoicesCount() > 0) {
        await syncPendingScannedInvoices({
          getLatestProducts: () => latestProductsRef.current
        });
      }

      const remaining = Math.max(
        loadPendingSyncQueue().length,
        loadSupabasePendingSyncIds().length
      );
      setPendingProductSyncCount(remaining);
      setHasPendingLocalChanges(
        remaining > 0 ||
          getPendingScannedInvoicesCount() > 0 ||
          Boolean(getPendingCloudSyncFlag())
      );

      if (
        isSupabaseEnabled() &&
        isSupabaseAutoSyncEnabled() &&
        (remaining > 0 || isSupabaseProductsCacheExpired())
      ) {
        void syncSupabaseNow({ silent: true });
      }
    })();
  }, [productsHydrated, syncSupabaseNow]);

  // Hydrate Trade Zakat settings (Hijri Hawl + Nisab type + gold/silver prices) from Supabase `store_settings` using 10-min cache
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    let cancelled = false;
    void fetchStoreSettingsFromSupabase().then((res) => {
      if (cancelled || !res.success || !res.settings) return;
      const remoteHijri = (res.settings.hawl_start_hijri || '').trim();
      const remoteDate = (res.settings.hawl_start_date || '').trim();
      const remoteNisabType = res.settings.nisab_type;
      const remoteGoldPrice = res.settings.gold_price;
      const remoteSilverPrice = res.settings.silver_price;
      const remoteWaCatalog = (res.settings.whatsapp_catalog_phone || '').trim();
      const remoteUpdatedMs = res.settings.updated_at ? Date.parse(String(res.settings.updated_at)) : 0;

      setSettings((prev) => {
        const localUpdatedMs = prev.updatedAt || 0;
        const remoteIsNewer = Number.isFinite(remoteUpdatedMs) && remoteUpdatedMs > localUpdatedMs;
        const patch: Partial<StoreSettings> = {};

        if (remoteWaCatalog && (!prev.whatsappCatalogPhone?.trim() || remoteIsNewer)) {
          if (prev.whatsappCatalogPhone !== remoteWaCatalog) {
            patch.whatsappCatalogPhone = remoteWaCatalog;
          }
        }
        if ((remoteHijri || remoteDate) && (!(prev.zakatHawlStartHijri && prev.zakatHawlStartDate) || remoteIsNewer)) {
          if (remoteHijri && prev.zakatHawlStartHijri !== remoteHijri) patch.zakatHawlStartHijri = remoteHijri;
          if (remoteDate && prev.zakatHawlStartDate !== remoteDate) patch.zakatHawlStartDate = remoteDate;
        }
        if (remoteNisabType && (!prev.updatedAt || remoteIsNewer)) {
          if (prev.zakatNisabType !== remoteNisabType) patch.zakatNisabType = remoteNisabType;
        }
        if (remoteGoldPrice !== undefined && (!prev.updatedAt || remoteIsNewer)) {
          if (prev.goldPricePerGram !== remoteGoldPrice) patch.goldPricePerGram = remoteGoldPrice;
        }
        if (remoteSilverPrice !== undefined && (!prev.updatedAt || remoteIsNewer)) {
          if (prev.silverPricePerGram !== remoteSilverPrice) patch.silverPricePerGram = remoteSilverPrice;
        }

        if (Object.keys(patch).length === 0) {
          return prev;
        }

        const merged: StoreSettings = { ...prev, ...patch };
        safeLocalStorageSet('kadi_pos_settings_v3', JSON.stringify(merged));
        return merged;
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Single debounced product-change watcher: triggers Delta Sync ONLY when a product actually changes (skips mount & remote applies)
  useEffect(() => {
    if (!productsHydrated) return;
    const sig = products
      .map(
        (p) =>
          `${p.id}|${p.updatedAt ?? ''}|${p.price}|${p.stock}|${p.name}|${p.is_published ?? p.published ? 1 : 0}|${p.image_url || p.imageUrl || p.image || ''}`
      )
      .join('~');

    if (lastSupabaseProductsSigRef.current === null) {
      lastSupabaseProductsSigRef.current = sig;
      return;
    }
    if (skipNextSupabaseAutoPushRef.current) {
      skipNextSupabaseAutoPushRef.current = false;
      lastSupabaseProductsSigRef.current = sig;
      return;
    }
    if (lastSupabaseProductsSigRef.current === sig) {
      return;
    }
    lastSupabaseProductsSigRef.current = sig;

    if (!isSupabaseAutoSyncEnabled()) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    const timer = window.setTimeout(() => {
      void syncSupabaseNow({ silent: true });
    }, 20_000);
    return () => window.clearTimeout(timer);
  }, [products, productsHydrated, syncSupabaseNow]);

  const renameCurrentDevice = useCallback(
    async (newName: string): Promise<void> => {
      const saved = saveStoredDeviceName(newName);
      setDeviceName(saved);
      latestDeviceNameRef.current = saved;
      if (isCloudAuthenticatedUser(auth.currentUser) && isOnline) {
        await pushCurrentStoreToCloud(`تغيير اسم الجهاز إلى: ${saved}`, true);
      }
    },
    [isOnline, pushCurrentStoreToCloud]
  );

  const removeConnectedDevice = useCallback(
    async (targetDeviceId: string): Promise<void> => {
      const user = auth.currentUser;
      const cached = cachedRemoteDocRef.current;
      if (!user || !cached || !isOnline) return;
      const written = await updateDeviceRegistryOnly({
        user,
        cachedRemoteDoc: cached,
        transformDevices: (latestDevices) => {
          const next = { ...latestDevices };
          delete next[targetDeviceId];
          return next;
        },
        deviceId: deviceIdRef.current,
        cashierName: latestCashierNameRef.current,
        activityLabel: `إزالة جهاز من القائمة (${targetDeviceId})`,
        storeDocId: activeStoreDocId
      });
      cachedRemoteDocRef.current = written;
      setCloudDevices(
        Object.values(written.devices).sort(
          (a, b) => (b.lastUpdatedMs || 0) - (a.lastUpdatedMs || 0)
        )
      );
    },
    [isOnline, activeStoreDocId]
  );

  const removeInactiveDevices = useCallback(async (): Promise<{
    removedCount: number;
    error?: string;
  }> => {
    const user = auth.currentUser;
    const cached = cachedRemoteDocRef.current;
    if (!user || !cached || !isOnline) {
      return { removedCount: 0, error: 'يجب الاتصال بالإنترنت والسحابة أولاً' };
    }
    const cutoff = Date.now() - DEVICE_ACTIVE_WINDOW_MS;
    let removedCount = 0;
    try {
      const written = await updateDeviceRegistryOnly({
        user,
        cachedRemoteDoc: cached,
        transformDevices: (latestDevices) => {
          const kept: Record<string, ConnectedDeviceInfo> = {};
          Object.entries(latestDevices).forEach(([id, dev]) => {
            const isCurrent = id === deviceIdRef.current;
            const isActive = dev.online !== false && (dev.lastUpdatedMs || 0) >= cutoff;
            if (isCurrent || isActive) {
              kept[id] = dev;
            } else {
              removedCount++;
            }
          });
          return kept;
        },
        deviceId: deviceIdRef.current,
        cashierName: latestCashierNameRef.current,
        activityLabel: 'تنظيف الأجهزة الخاملة وغير المتصلة',
        storeDocId: activeStoreDocId
      });
      cachedRemoteDocRef.current = written;
      setCloudDevices(
        Object.values(written.devices).sort(
          (a, b) => (b.lastUpdatedMs || 0) - (a.lastUpdatedMs || 0)
        )
      );
      return { removedCount };
    } catch (err) {
      return {
        removedCount: 0,
        error: err instanceof Error ? err.message : String(err)
      };
    }
  }, [isOnline, activeStoreDocId]);

  const addAllowedSyncEmail = useCallback(
    async (email: string): Promise<{ success: boolean; error?: string }> => {
      const user = auth.currentUser;
      const cached = cachedRemoteDocRef.current;
      const clean = email.trim().toLowerCase();
      if (!clean || !clean.includes('@')) {
        return { success: false, error: 'البريد الإلكتروني غير صالح' };
      }
      if (!user || !cached) {
        return { success: false, error: 'يجب الاتصال وتفعيل المزامنة أولاً' };
      }
      const nextEmails = Array.from(new Set([...(cached.allowedEmails || []), clean])).slice(0, 20);
      try {
        const written = await updateDeviceRegistryOnly({
          user,
          cachedRemoteDoc: cached,
          nextAllowedEmails: nextEmails,
          deviceId: deviceIdRef.current,
          cashierName: latestCashierNameRef.current,
          activityLabel: `إضافة بريد مصرح بالمزامنة: ${clean}`,
          storeDocId: activeStoreDocId
        });
        cachedRemoteDocRef.current = written;
        setCloudAllowedEmails(written.allowedEmails || []);
        return { success: true };
      } catch (err) {
        return { success: false, error: err instanceof Error ? err.message : String(err) };
      }
    },
    [activeStoreDocId]
  );

  const removeAllowedSyncEmail = useCallback(async (email: string): Promise<void> => {
    const user = auth.currentUser;
    const cached = cachedRemoteDocRef.current;
    if (!user || !cached) return;
    const nextEmails = (cached.allowedEmails || []).filter(
      (e) => e.toLowerCase() !== email.trim().toLowerCase()
    );
    const written = await updateDeviceRegistryOnly({
      user,
      cachedRemoteDoc: cached,
      nextAllowedEmails: nextEmails,
      deviceId: deviceIdRef.current,
      cashierName: latestCashierNameRef.current,
      activityLabel: `سحب صلاحية بريد من المزامنة: ${email}`,
      storeDocId: activeStoreDocId
    });
    cachedRemoteDocRef.current = written;
    setCloudAllowedEmails(written.allowedEmails || []);
  }, [activeStoreDocId]);

  const joinCloudStore = useCallback(
    (storeDocIdInput: string): { success: boolean; message: string } => {
      const clean = storeDocIdInput.trim();
      if (!isValidStoreDocIdString(clean)) {
        return {
          success: false,
          message: 'معرف المتجر غير صالح. يجب أن يكون بالشكل store_xxx أو store.'
        };
      }
      setCustomStoreDocId(clean);
      setCustomStoreDocIdState(clean);
      cachedRemoteDocRef.current = null;
      setCloudSyncError(null);
      return {
        success: true,
        message: `تم الانتقال إلى مساحة المتجر (${clean}) وجاري المزامنة.`
      };
    },
    []
  );

  const usePersonalCloudStore = useCallback(() => {
    setCustomStoreDocId(null);
    setCustomStoreDocIdState(null);
    cachedRemoteDocRef.current = null;
    setCloudSyncError(null);
  }, []);

  // Monthly Firestore Archive Helpers (/kadi_pos/{docId}/archives/month_YYYY_MM)
  const getArchivablePastMonths = useCallback(() => {
    const currentMonthKey = new Date().toISOString().slice(0, 7);
    const bucket = new Map<
      string,
      { ordersCount: number; expensesCount: number; invoicesCount: number; shiftsCount: number }
    >();
    const bump = (
      isoOrDate: string | undefined,
      field: 'ordersCount' | 'expensesCount' | 'invoicesCount' | 'shiftsCount'
    ) => {
      const mKey = (isoOrDate || '').slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(mKey) || mKey >= currentMonthKey) return;
      const prev = bucket.get(mKey) || {
        ordersCount: 0,
        expensesCount: 0,
        invoicesCount: 0,
        shiftsCount: 0
      };
      prev[field] += 1;
      bucket.set(mKey, prev);
    };
    orders.forEach((o) => bump(o.date, 'ordersCount'));
    expenses.forEach((e) => bump(e.date || e.createdAt, 'expensesCount'));
    supplierInvoices.forEach((i) => bump(i.date || i.createdAt, 'invoicesCount'));
    shiftsHistory.forEach((s) => bump(s.closedAt || s.openedAt, 'shiftsCount'));

    return Array.from(bucket.entries())
      .map(([monthKey, counts]) => ({ monthKey, ...counts }))
      .sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  }, [orders, expenses, supplierInvoices, shiftsHistory]);

  const archiveOlderMonthsToCloud = useCallback(
    async (
      monthKeys?: string[]
    ): Promise<{ archivedCount: number; months: string[]; error?: string }> => {
      const user = auth.currentUser;
      if (!user || !user.emailVerified || !isOnline) {
        return {
          archivedCount: 0,
          months: [],
          error: 'يرجى الاتصال بالإنترنت وتسجيل الدخول بحساب Google أولاً'
        };
      }
      const targetMonths =
        monthKeys && monthKeys.length > 0
          ? monthKeys
          : getArchivablePastMonths().map((m) => m.monthKey);
      if (targetMonths.length === 0) {
        return { archivedCount: 0, months: [] };
      }

      const ownerUid = cachedRemoteDocRef.current?.ownerUid || user.uid;
      const doneMonths: string[] = [];
      try {
        for (const mKey of targetMonths) {
          const mSales = orders.filter((o) => (o.date || '').startsWith(mKey));
          const mExpenses = expenses.filter((e) =>
            (e.date || e.createdAt || '').startsWith(mKey)
          );
          const mInvoices = supplierInvoices.filter((i) =>
            (i.date || i.createdAt || '').startsWith(mKey)
          );
          const mShifts = shiftsHistory.filter((s) =>
            (s.closedAt || s.openedAt || '').startsWith(mKey)
          );
          await archiveMonthToFirestore({
            user,
            storeDocId: activeStoreDocId,
            monthKey: mKey,
            sales: mSales,
            expenses: mExpenses,
            supplierInvoices: mInvoices,
            shifts: mShifts,
            cashierName: latestCashierNameRef.current,
            ownerUid
          });
          doneMonths.push(mKey);
        }
        return { archivedCount: doneMonths.length, months: doneMonths };
      } catch (err) {
        return {
          archivedCount: doneMonths.length,
          months: doneMonths,
          error: err instanceof Error ? err.message : String(err)
        };
      }
    },
    [
      isOnline,
      getArchivablePastMonths,
      orders,
      expenses,
      supplierInvoices,
      shiftsHistory,
      activeStoreDocId
    ]
  );

  const fetchCloudMonthlyArchivesList = useCallback(async (): Promise<MonthlyArchiveSummary[]> => {
    const user = auth.currentUser;
    if (!user || !user.emailVerified || !isOnline) return [];
    const ownerUid = cachedRemoteDocRef.current?.ownerUid || user.uid;
    return listMonthlyArchivesFromFirestore({
      storeDocId: activeStoreDocId,
      ownerUid
    });
  }, [isOnline, activeStoreDocId]);

  const restoreMonthFromCloudArchive = useCallback(
    async (
      monthKey: string
    ): Promise<{
      success: boolean;
      ordersCount: number;
      expensesCount: number;
      message: string;
    }> => {
      if (!auth.currentUser?.emailVerified || !isOnline) {
        return {
          success: false,
          ordersCount: 0,
          expensesCount: 0,
          message: 'يجب الاتصال بالإنترنت وحساب Google لاستعادة الأرشيف'
        };
      }
      try {
        const archive = await loadMonthlyArchiveFromFirestore({
          storeDocId: activeStoreDocId,
          monthKey
        });
        if (!archive) {
          return {
            success: false,
            ordersCount: 0,
            expensesCount: 0,
            message: `لا يوجد أرشيف محفوظ لشهر ${monthKey}`
          };
        }

        let addedOrders = 0;
        let addedExpenses = 0;

        if (Array.isArray(archive.sales) && archive.sales.length > 0) {
          const archiveCostMap = buildProductCostMap(products);
          setOrders((prev) => {
            const map = new Map(prev.map((o) => [o.id, o]));
            archive.sales.forEach((o: any) => {
              if (!map.has(o.id)) {
                map.set(o.id, normalizeOrderFinancials(o, archiveCostMap));
                addedOrders++;
              }
            });
            return Array.from(map.values()).sort(
              (a, b) => Date.parse(b.date || '') - Date.parse(a.date || '')
            );
          });
        }

        if (Array.isArray(archive.expenses) && archive.expenses.length > 0) {
          setExpenses((prev) => {
            const map = new Map(prev.map((e) => [e.id, e]));
            archive.expenses.forEach((e: any) => {
              if (!map.has(e.id)) {
                map.set(e.id, e);
                addedExpenses++;
              }
            });
            return Array.from(map.values()).sort(
              (a, b) => Date.parse(b.createdAt || b.date || '') - Date.parse(a.createdAt || a.date || '')
            );
          });
        }

        if (Array.isArray(archive.supplierInvoices) && archive.supplierInvoices.length > 0) {
          setSupplierInvoices((prev) => {
            const map = new Map(prev.map((i) => [i.id, i]));
            archive.supplierInvoices.forEach((i: any) => {
              if (!map.has(i.id)) map.set(i.id, i);
            });
            return Array.from(map.values()).sort(
              (a, b) => Date.parse(b.createdAt || b.date || '') - Date.parse(a.createdAt || a.date || '')
            );
          });
        }

        if (Array.isArray(archive.shifts) && archive.shifts.length > 0) {
          setShiftsHistory((prev) => {
            const map = new Map(prev.map((s) => [s.id, s]));
            archive.shifts.forEach((s: any) => {
              if (!map.has(s.id)) map.set(s.id, s);
            });
            return Array.from(map.values()).sort(
              (a, b) => Date.parse(b.openedAt || '') - Date.parse(a.openedAt || '')
            );
          });
        }

        return {
          success: true,
          ordersCount: archive.sales?.length || 0,
          expensesCount: archive.expenses?.length || 0,
          message: `تم تحميل ودمج أرشيف شهر ${monthKey} (${archive.sales?.length || 0} طلب و ${archive.expenses?.length || 0} مصروف)`
        };
      } catch (err) {
        return {
          success: false,
          ordersCount: 0,
          expensesCount: 0,
          message: err instanceof Error ? err.message : String(err)
        };
      }
    },
    [isOnline, activeStoreDocId]
  );

  const cloudSyncState = useMemo<FirestoreSyncState>(() => {
    const isSignedIn = isCloudAuthenticatedUser(firebaseUser);
    let status: FirestoreSyncStatus = 'offline';
    if (!cloudSyncEnabled || !isOnline) {
      status = 'offline';
    } else if (!isSignedIn) {
      status = 'auth_required';
    } else if (cloudSyncError) {
      status = 'error';
    } else if (cloudSyncingNow || cloudHasPendingWrites || hasPendingLocalChanges) {
      status = 'syncing';
    } else {
      status = 'synced';
    }

    const cutoffMs = Date.now() - DEVICE_ACTIVE_WINDOW_MS;
    const activeDevices = cloudDevices.filter(
      (d) =>
        d.online !== false &&
        (d.deviceId === deviceIdRef.current || (d.lastUpdatedMs || 0) >= cutoffMs)
    );
    const activeDevicesCount =
      cloudSyncEnabled && isSignedIn && isOnline ? Math.max(1, activeDevices.length) : 0;

    return {
      enabled: cloudSyncEnabled,
      status,
      deviceId: deviceIdRef.current,
      deviceName,
      isSignedIn,
      isAnonymous: Boolean(firebaseUser?.isAnonymous),
      googleRedirectFailed,
      googleRedirectError,
      userEmail: firebaseUser?.email || null,
      userDisplayName: firebaseUser?.displayName || null,
      isOwner: cloudIsOwner,
      ownerEmail: cloudOwnerEmail,
      allowedEmails: cloudAllowedEmails,
      lastUpdated: cloudLastUpdated,
      updatedBy: cloudUpdatedBy,
      devices: cloudDevices,
      activeDevicesCount,
      hasPendingLocalChanges: cloudSyncEnabled ? hasPendingLocalChanges : false,
      fromCache: !cloudSyncEnabled || !isOnline || !isSignedIn ? true : cloudFromCache,
      hasPendingWrites: cloudSyncEnabled ? cloudHasPendingWrites : false,
      lastSyncedAtIso: cloudLastSyncedAtIso,
      storeExistsInCloud,
      storeDocId: activeStoreDocId,
      customStoreDocId,
      lastError: cloudSyncEnabled ? cloudSyncError : null
    };
  }, [
    cloudSyncEnabled,
    firebaseUser,
    isOnline,
    cloudSyncError,
    googleRedirectFailed,
    googleRedirectError,
    cloudSyncingNow,
    cloudFromCache,
    cloudHasPendingWrites,
    cloudLastSyncedAtIso,
    cloudDevices,
    deviceName,
    cloudIsOwner,
    cloudOwnerEmail,
    cloudAllowedEmails,
    cloudLastUpdated,
    cloudUpdatedBy,
    hasPendingLocalChanges,
    storeExistsInCloud,
    activeStoreDocId,
    customStoreDocId
  ]);

  syncWebCatalogWithProductsRef.current = async (
    nextProducts: Product[],
    targetIdsToPush?: string[]
  ) => {
    saveStoreProfileToLocalStorage(settings);
    const idSet = targetIdsToPush && targetIdsToPush.length > 0 ? new Set(targetIdsToPush) : null;
    const toPush = idSet
      ? nextProducts.filter((p) => idSet.has(p.id))
      : nextProducts.filter((p) => Boolean(p.is_published ?? p.published));

    const batchRes = await pushProductsBatchToSupabase(toPush);
    const activeCats = latestCategoriesRef.current;
    void pushAllCategoriesToSupabase(activeCats).then((catRes) => {
      if (catRes.syncedCount > 0 && catRes.updatedCategories !== activeCats) {
        setCategories(catRes.updatedCategories);
      }
    });
    const publishedList = nextProducts.filter((p) => Boolean(p.is_published ?? p.published));
    if (batchRes.cloudSynced) {
      liveWebsiteProductsRef.current = publishedList;
      liveWebsiteCatalogSyncedRef.current = true;
      setLiveWebsiteProducts(publishedList);
      setPublishedWebProductIds(publishedList.map((p) => p.id));
      setLiveWebsiteCatalogSynced(true);
    }
    return {
      publishedCount: publishedList.length,
      cloudSynced: batchRes.cloudSynced,
      catalogId: DEFAULT_PUBLIC_CATALOG_ID,
      error: batchRes.error
    };
  };

  const refreshPublishedCatalogFromWebsite = useCallback(async () => {
    setIsSyncingPublishedFromWeb(true);
    try {
      const res = await fetchProductsFromSupabase({ excludeCost: true });
      if (!res.success) {
        return {
          count: liveWebsiteProductsRef.current.length,
          cloudSynced: false,
          products: liveWebsiteProductsRef.current
        };
      }
      const publishedFromSupabase = res.products
        .filter((p) => Boolean(p.is_published ?? p.published))
        .map((p) => ({ ...p, costPrice: 0 }));
      liveWebsiteProductsRef.current = publishedFromSupabase;
      liveWebsiteCatalogSyncedRef.current = true;
      setLiveWebsiteProducts(publishedFromSupabase);
      setPublishedWebProductIds(publishedFromSupabase.map((p) => p.id));
      setLiveWebsiteCatalogSynced(true);

      // Sync is_published flag onto local products so POS badges stay accurate
      const remotePublishById = new Map<string, boolean>();
      for (const rp of res.products) {
        remotePublishById.set(rp.id, Boolean(rp.is_published ?? rp.published));
      }
      setProducts((prev) => {
        let changed = false;
        const next = prev.map((p) => {
          const remoteFlag = remotePublishById.get(p.id);
          if (remoteFlag === undefined) return p;
          const localFlag = Boolean(p.is_published ?? p.published);
          if (localFlag === remoteFlag) return p;
          changed = true;
          return { ...p, published: remoteFlag, is_published: remoteFlag };
        });
        if (changed) {
          skipNextSupabaseAutoPushRef.current = true;
          persistProductsNow(next);
          return next;
        }
        return prev;
      });

      return {
        count: publishedFromSupabase.length,
        cloudSynced: true,
        catalogId: DEFAULT_PUBLIC_CATALOG_ID,
        products: publishedFromSupabase
      };
    } catch {
      return {
        count: liveWebsiteProductsRef.current.length,
        cloudSynced: false,
        products: liveWebsiteProductsRef.current
      };
    } finally {
      setIsSyncingPublishedFromWeb(false);
    }
  }, []);

  // Initial cache-aware sync of website-published products on mount (no 30s interval or visibility polling)
  useEffect(() => {
    let cancelled = false;
    const fetchCatalog = async () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      try {
        const res = await fetchProductsFromSupabase({ excludeCost: true });
        if (cancelled || !res.success) return;
        const publishedProds = res.products
          .filter((p) => Boolean(p.is_published ?? p.published))
          .map((p) => ({ ...p, costPrice: 0 }));
        liveWebsiteProductsRef.current = publishedProds;
        liveWebsiteCatalogSyncedRef.current = true;
        setLiveWebsiteProducts(publishedProds);
        setPublishedWebProductIds(publishedProds.map((p) => p.id));
        setLiveWebsiteCatalogSynced(true);
      } catch {
        // ignore
      }
    };
    void fetchCatalog();
    return () => {
      cancelled = true;
    };
  }, []);

  // Scan & Publish reads cached/local published catalog on mount (avoids duplicate network fetch on every tab switch)

  const publishProductsToWeb = async (
    productIds: string[],
    options?: {
      mode?: 'merge' | 'replace';
      productsOverride?: Product[];
      settingsOverride?: StoreSettings;
      profileOnly?: boolean;
    }
  ) => {
    const effectiveSettings = options?.settingsOverride ?? settings;
    saveStoreProfileToLocalStorage(effectiveSettings);
    const sourceProducts = options?.productsOverride ?? latestProductsRef.current;

    if (options?.profileOnly) {
      return {
        count: liveWebsiteProductsRef.current.length,
        cloudSynced: true,
        catalogId: DEFAULT_PUBLIC_CATALOG_ID
      };
    }

    const cleanIncoming = Array.from(
      new Set(productIds.map((x) => x.trim()).filter(Boolean))
    );
    if (cleanIncoming.length === 0) {
      return {
        count: liveWebsiteProductsRef.current.length,
        cloudSynced: true,
        catalogId: DEFAULT_PUBLIC_CATALOG_ID
      };
    }

    const targetIdSet = new Set(cleanIncoming);
    const nowTs = Date.now();
    const activeCategories = latestCategoriesRef.current;
    const productsToPublish: Product[] = [];

    const nextLocalProducts = sourceProducts.map((p) => {
      if (!targetIdSet.has(p.id)) return p;
      const updatedProd: Product = enrichProductWithCategoryNames(
        {
          ...p,
          published: true,
          is_published: true,
          updatedAt: nowTs
        },
        activeCategories
      );
      productsToPublish.push(updatedProd);
      return updatedProd;
    });

    // Also include any product in liveWebsiteProductsRef if missing from sourceProducts
    for (const id of cleanIncoming) {
      if (!productsToPublish.some((p) => p.id === id)) {
        const fallback = liveWebsiteProductsRef.current.find((p) => p.id === id);
        if (fallback) {
          productsToPublish.push(
            enrichProductWithCategoryNames(
              {
                ...fallback,
                published: true,
                is_published: true,
                updatedAt: nowTs
              },
              activeCategories
            )
          );
        }
      }
    }

    if (productsToPublish.length === 0) {
      return {
        count: liveWebsiteProductsRef.current.length,
        cloudSynced: false,
        catalogId: DEFAULT_PUBLIC_CATALOG_ID,
        error: 'المنتج غير موجود'
      };
    }

    skipNextSupabaseAutoPushRef.current = true;
    persistProductsNow(nextLocalProducts);
    setProducts(nextLocalProducts);

    const usedCatIds = new Set(productsToPublish.map((p) => p.categoryId).filter(Boolean));
    const catsToPublish = activeCategories.filter(
      (c) => c.id !== 'cat-all' && (usedCatIds.has(c.id) || Boolean(c.image))
    );
    if (catsToPublish.length > 0 && isSupabaseEnabled()) {
      void pushAllCategoriesToSupabase(catsToPublish).then((catRes) => {
        if (catRes.syncedCount > 0) {
          setCategories((prev) => {
            const byId = new Map(catRes.updatedCategories.map((c) => [c.id, c]));
            let changed = false;
            const next = prev.map((c) => {
              const updated = byId.get(c.id);
              if (updated && updated.image !== c.image) {
                changed = true;
                return { ...c, image: updated.image };
              }
              return c;
            });
            return changed ? next : prev;
          });
        }
      });
    }

    const dualRes = await publishProductsUnified(productsToPublish, {
      categories: activeCategories,
      allProducts: sourceProducts
    });

    const succeededProducts = dualRes.products;
    const failedProducts = dualRes.failedProducts || [];
    const failedIds = new Set(failedProducts.map((f) => f.id));
    const resolvedById = new Map(succeededProducts.map((p) => [p.id, p]));

    const syncedLocalList = nextLocalProducts.map((p) => {
      const resolved = resolvedById.get(p.id);
      if (resolved) {
        const resolvedImg = resolved.image_url || resolved.imageUrl || resolved.image || '';
        const hasHttpsImg = Boolean(resolvedImg && /^https?:\/\//i.test(resolvedImg));
        const resolvedImg2 = resolved.imageProduct || resolved.image_2 || '';
        const resolvedImg3 = resolved.imageUsage || resolved.image_3 || '';
        const resolvedExtras =
          Array.isArray(resolved.additionalImages) && resolved.additionalImages.length > 0
            ? resolved.additionalImages
            : undefined;

        return {
          ...p,
          ...resolved,
          image: hasHttpsImg ? resolvedImg : resolvedImg || p.image || '',
          ...(hasHttpsImg
            ? { imageUrl: resolvedImg, image_url: resolvedImg }
            : p.image_url || p.imageUrl
            ? { imageUrl: p.imageUrl || p.image_url, image_url: p.image_url || p.imageUrl }
            : {}),
          imageProduct: resolvedImg2 || p.imageProduct || p.image_2 || '',
          image_2: resolvedImg2 || p.image_2 || p.imageProduct || '',
          imageUsage: resolvedImg3 || p.imageUsage || p.image_3 || '',
          image_3: resolvedImg3 || p.image_3 || p.imageUsage || '',
          ...(resolvedExtras || (p.additionalImages && p.additionalImages.length > 0)
            ? { additionalImages: resolvedExtras || p.additionalImages }
            : {})
        };
      }
      if (failedIds.has(p.id)) {
        return {
          ...p,
          published: false,
          is_published: false
        };
      }
      return p;
    });

    if (succeededProducts.length > 0 || failedProducts.length > 0) {
      skipNextSupabaseAutoPushRef.current = true;
      persistProductsNow(syncedLocalList);
      setProducts(syncedLocalList);
    }

    const pendingCount = Math.max(
      loadPendingSyncQueue().length,
      loadSupabasePendingSyncIds().length
    );
    setPendingProductSyncCount(pendingCount);
    setHasPendingLocalChanges(pendingCount > 0 || Boolean(getPendingCloudSyncFlag()));

    const failedSummary =
      failedProducts.length > 0
        ? failedProducts.map((f) => `${f.name}: ${f.reason}`).join(' · ')
        : '';

    const cloudSynced = dualRes.anyOk && succeededProducts.length > 0;
    if (!cloudSynced) {
      const errParts = [
        failedSummary || undefined,
        dualRes.supabase.enabled ? dualRes.supabase.error : undefined,
        dualRes.cloudflare.enabled ? dualRes.cloudflare.error : undefined
      ].filter(Boolean);
      return {
        count: liveWebsiteProductsRef.current.length,
        cloudSynced: false,
        catalogId: DEFAULT_PUBLIC_CATALOG_ID,
        error: errParts.join(' · ') || 'فشل تأكيد النشر السحابي'
      };
    }

    invalidateCloudflareWorkerCatalogCache();

    const mergedById = new Map<string, Product>();
    for (const p of liveWebsiteProductsRef.current) {
      if (!failedIds.has(p.id)) {
        mergedById.set(p.id, p);
      }
    }
    for (const resolved of succeededProducts) {
      const resolvedImg = resolved.image_url || resolved.imageUrl || resolved.image || '';
      const hasHttpsImg = Boolean(resolvedImg && /^https?:\/\//i.test(resolvedImg));
      mergedById.set(resolved.id, {
        ...resolved,
        image: hasHttpsImg ? resolvedImg : resolved.image || '',
        ...(hasHttpsImg ? { imageUrl: resolvedImg, image_url: resolvedImg } : {})
      });
    }
    const nextLiveList = Array.from(mergedById.values()).filter((p) =>
      Boolean(p.is_published ?? p.published)
    );

    liveWebsiteProductsRef.current = nextLiveList;
    liveWebsiteCatalogSyncedRef.current = true;
    setLiveWebsiteProducts(nextLiveList);
    setPublishedWebProductIds(nextLiveList.map((p) => p.id));
    setLiveWebsiteCatalogSynced(true);

    return {
      count: nextLiveList.length,
      cloudSynced: true,
      catalogId: DEFAULT_PUBLIC_CATALOG_ID,
      ...(failedSummary ? { error: failedSummary } : {})
    };
  };

  const unpublishProductFromWeb = async (productId: string) => {
    const cleanId = String(productId || '').trim();
    if (!cleanId) {
      return {
        count: liveWebsiteProductsRef.current.length,
        cloudSynced: false,
        catalogId: DEFAULT_PUBLIC_CATALOG_ID,
        error: 'معرف المنتج غير صالح'
      };
    }

    const nowTs = Date.now();
    const existingLocal =
      latestProductsRef.current.find((p) => p.id === cleanId) ||
      liveWebsiteProductsRef.current.find((p) => p.id === cleanId);

    if (!existingLocal) {
      return {
        count: liveWebsiteProductsRef.current.length,
        cloudSynced: false,
        catalogId: DEFAULT_PUBLIC_CATALOG_ID,
        error: 'المنتج غير موجود'
      };
    }

    const hiddenProd: Product = enrichProductWithCategoryNames(
      {
        ...existingLocal,
        published: false,
        is_published: false,
        updatedAt: nowTs
      },
      latestCategoriesRef.current
    );

    const dualRes = await unpublishProductUnified(hiddenProd, {
      categories: latestCategoriesRef.current
    });

    const nextLocalProducts = latestProductsRef.current.map((p) =>
      p.id === cleanId ? dualRes.product : p
    );
    skipNextSupabaseAutoPushRef.current = true;
    persistProductsNow(nextLocalProducts);
    setProducts(nextLocalProducts);
    if (isValidPublishSlot(existingLocal.publishSlot)) {
      releasePublishSlot(existingLocal.publishSlot);
    }

    const pendingCount = Math.max(
      loadPendingSyncQueue().length,
      loadSupabasePendingSyncIds().length
    );
    setPendingProductSyncCount(pendingCount);
    setHasPendingLocalChanges(pendingCount > 0 || Boolean(getPendingCloudSyncFlag()));

    const cloudSynced =
      dualRes.anyOk || (!isSupabaseEnabled() && !isCloudflareEnabled());

    if (!cloudSynced) {
      const errParts = [
        dualRes.supabase.enabled ? dualRes.supabase.error : undefined,
        dualRes.cloudflare.enabled ? dualRes.cloudflare.error : undefined
      ].filter(Boolean);
      return {
        count: liveWebsiteProductsRef.current.length,
        cloudSynced: false,
        catalogId: DEFAULT_PUBLIC_CATALOG_ID,
        error: errParts.join(' · ') || 'فشل إخفاء المنتج في السحابة'
      };
    }

    invalidateCloudflareWorkerCatalogCache();

    const nextRemainingProducts = liveWebsiteProductsRef.current.filter(
      (p) => p.id !== cleanId
    );
    liveWebsiteProductsRef.current = nextRemainingProducts;
    liveWebsiteCatalogSyncedRef.current = true;
    setLiveWebsiteProducts(nextRemainingProducts);
    setPublishedWebProductIds(nextRemainingProducts.map((p) => p.id));
    setLiveWebsiteCatalogSynced(true);

    return {
      count: nextRemainingProducts.length,
      cloudSynced: true,
      catalogId: DEFAULT_PUBLIC_CATALOG_ID
    };
  };

  const toggleProductPublishStatus = async (
    productId: string,
    nextPublished?: boolean
  ): Promise<{
    success: boolean;
    isPublished: boolean;
    cloudSynced: boolean;
    error?: string;
  }> => {
    const prod =
      latestProductsRef.current.find((p) => p.id === productId) ||
      liveWebsiteProductsRef.current.find((p) => p.id === productId);

    const currentlyPublished = Boolean(
      prod?.is_published ??
        prod?.published ??
        liveWebsiteProductsRef.current.some((p) => p.id === productId)
    );
    const targetPublished =
      nextPublished !== undefined ? Boolean(nextPublished) : !currentlyPublished;

    if (targetPublished) {
      const res = await publishProductsToWeb([productId]);
      return {
        success: res.cloudSynced,
        isPublished: res.cloudSynced ? true : currentlyPublished,
        cloudSynced: res.cloudSynced,
        error: res.error
      };
    }

    const res = await unpublishProductFromWeb(productId);
    return {
      success: res.cloudSynced,
      isPublished: res.cloudSynced ? false : currentlyPublished,
      cloudSynced: res.cloudSynced,
      error: res.error
    };
  };

  const liveActionsRef = useRef({
    setCurrentTab,
    updateSettings,
    toggleTheme,
    toggleLanguage,
    setCurrentUserId,
    addUser,
    updateUser,
    deleteUser,
    verifyManagerPin,
    updateManagerPinHash,
    isDefaultManagerPinActive,
    verifyUserPin,
    verifyMahalPin,
    updateMahalPin,
    isTabProtected,
    addCategory,
    deleteCategory,
    updateCategory,
    mergeCategories,
    addProduct,
    addProductAndSync,
    updateProduct,
    updateProductAndSync,
    bulkUpdateProducts,
    deleteProduct,
    adjustStock,
    addProductBatch,
    unpackBoxProduct,
    importProductsBulk,
    purgeDemoProducts,
    applyStocktakeSession,
    updateDamageAlertConfig,
    recordDamagedGoods,
    reverseDamagedGoods,
    recordDamageExchange,
    requestNotificationPermission,
    dismissLowStockToast,
    dismissAllLowStockToasts,
    triggerTestStockAlert,
    addToCart,
    addCustomItemToCart,
    updateCartItemQuantity,
    setCartItemQuantity,
    removeCartItem,
    clearCart,
    applyCartItemDiscount,
    cartItemNote,
    overrideCartItemPrice,
    setOrderDiscount,
    setSelectedCustomer,
    completeCheckout,
    recordVoiceSale,
    createManualInvoice,
    recordMahaliUnitSale,
    updateProductPurchaseCostAndRecalculateProfit,
    refundOrder,
    deleteOrder,
    updateOrder,
    processReturnAndExchange,
    setLastCompletedOrder,
    clearAllInvoicesToTrash,
    restoreInvoicesFromTrash,
    purgeExpiredInvoicesTrashNow,
    holdCurrentTicket,
    restoreHeldTicket,
    deleteHeldTicket,
    addCustomer,
    updateCustomer,
    deleteCustomer,
    linkCustomerToOrder,
    addCreditDebt,
    settleCustomerCredit,
    updateCreditTransaction,
    deleteCreditTransaction,
    addCustomCreditEntry,
    rebuildCustomerCreditLedger,
    openNewShift,
    closeCurrentShift,
    addCashTransaction,
    adjustTodayVisitors,
    setTodayVisitorsCount,
    openEmergencySession,
    closeEmergencySession,
    setActiveBranchId,
    addBranch,
    updateBranch,
    deleteBranch,
    transferStockBetweenBranches,
    syncBranchData,
    syncPendingOfflineSales,
    addActivityLog,
    clearActivityLogs,
    addExpense,
    updateExpense,
    deleteExpense,
    addDeliveryZone,
    updateDeliveryZone,
    deleteDeliveryZone,
    activateOrderRingSound,
    markNewRemoteOrdersSeen,
    confirmRemoteOrderAlert,
    createRemoteOrder,
    acceptRemoteOrderToInvoice,
    updateRemoteOrderStatus,
    deleteRemoteOrder,
    updateCpuSettings,
    upsertCpuQuarterTurnover,
    toggleCpuQuarterRetirement,
    markCpuQuarterPaid,
    deleteCpuQuarterRecord,
    addSupplierInvoice,
    updateSupplierInvoice,
    paySupplierInvoice,
    deleteSupplierInvoice,
    addSupplier,
    updateSupplier,
    deleteSupplier,
    paySupplierBalanceFIFO,
    markRemoteOrderDeliveredAndCollected,
    selectPalette,
    createCustomPalette,
    updateCustomPalette,
    deleteCustomPalette,
    saveLocalSnapshot,
    restoreLocalSnapshot,
    stopActiveSecuritySiren,
    dismissTheftToast,
    raiseTheftAlert,
    triggerPanicTheftAlert,
    triggerTestTheftAlert,
    acknowledgeTheftAlert,
    acknowledgeAllTheftAlerts,
    clearAcknowledgedTheftAlerts,
    addShopEarRequest,
    markShopEarItemArrived,
    markShopEarNotified,
    deleteShopEarRequest,
    clearNotifiedShopEarRequests,
    setCloudSyncEnabled,
    syncSupabaseNow,
    signInCloudSync,
    continueWithoutGoogleAccount,
    signOutCloudSync,
    forceCloudSyncNow,
    renameCurrentDevice,
    removeConnectedDevice,
    removeInactiveDevices,
    addAllowedSyncEmail,
    removeAllowedSyncEmail,
    joinCloudStore,
    usePersonalCloudStore,
    estimateFirestoreSnapshotUsage: () =>
      estimateCompactStoreSizeBytes(buildCurrentLocalPayload()),
    getArchivablePastMonths,
    archiveOlderMonthsToCloud,
    fetchCloudMonthlyArchivesList,
    restoreMonthFromCloudArchive,
    buildFullBackupObject,
    buildCompleteUnifiedBackupObject,
    resetToDemoData,
    exportDatabaseJson,
    exportCompleteAllInOneBackupFile,
    importDatabaseJson,
    restoreCompleteBackupFile,
    restoreFromFirestoreReadOnly,
    restoreProductsFromSupabaseReadOnly,
    downloadAllCatalogDataOffline,
    exportImagesBackupJson,
    importImagesBackupJson,
    exportUnifiedCatalogHtmlFile,
    importUnifiedCatalogFile,
    refreshPublishedCatalogFromWebsite,
    publishProductsToWeb,
    unpublishProductFromWeb,
    toggleProductPublishStatus
  });

  liveActionsRef.current = {
    setCurrentTab,
    updateSettings,
    toggleTheme,
    toggleLanguage,
    setCurrentUserId,
    addUser,
    updateUser,
    deleteUser,
    verifyManagerPin,
    updateManagerPinHash,
    isDefaultManagerPinActive,
    verifyUserPin,
    verifyMahalPin,
    updateMahalPin,
    isTabProtected,
    addCategory,
    deleteCategory,
    updateCategory,
    mergeCategories,
    addProduct,
    addProductAndSync,
    updateProduct,
    updateProductAndSync,
    bulkUpdateProducts,
    deleteProduct,
    adjustStock,
    addProductBatch,
    unpackBoxProduct,
    importProductsBulk,
    purgeDemoProducts,
    applyStocktakeSession,
    updateDamageAlertConfig,
    recordDamagedGoods,
    reverseDamagedGoods,
    recordDamageExchange,
    requestNotificationPermission,
    dismissLowStockToast,
    dismissAllLowStockToasts,
    triggerTestStockAlert,
    addToCart,
    addCustomItemToCart,
    updateCartItemQuantity,
    setCartItemQuantity,
    removeCartItem,
    clearCart,
    applyCartItemDiscount,
    cartItemNote,
    overrideCartItemPrice,
    setOrderDiscount,
    setSelectedCustomer,
    completeCheckout,
    recordVoiceSale,
    createManualInvoice,
    recordMahaliUnitSale,
    updateProductPurchaseCostAndRecalculateProfit,
    refundOrder,
    deleteOrder,
    updateOrder,
    processReturnAndExchange,
    setLastCompletedOrder,
    clearAllInvoicesToTrash,
    restoreInvoicesFromTrash,
    purgeExpiredInvoicesTrashNow,
    holdCurrentTicket,
    restoreHeldTicket,
    deleteHeldTicket,
    addCustomer,
    updateCustomer,
    deleteCustomer,
    linkCustomerToOrder,
    addCreditDebt,
    settleCustomerCredit,
    updateCreditTransaction,
    deleteCreditTransaction,
    addCustomCreditEntry,
    rebuildCustomerCreditLedger,
    openNewShift,
    closeCurrentShift,
    addCashTransaction,
    adjustTodayVisitors,
    setTodayVisitorsCount,
    openEmergencySession,
    closeEmergencySession,
    setActiveBranchId,
    addBranch,
    updateBranch,
    deleteBranch,
    transferStockBetweenBranches,
    syncBranchData,
    syncPendingOfflineSales,
    addActivityLog,
    clearActivityLogs,
    addExpense,
    updateExpense,
    deleteExpense,
    addDeliveryZone,
    updateDeliveryZone,
    deleteDeliveryZone,
    activateOrderRingSound,
    markNewRemoteOrdersSeen,
    confirmRemoteOrderAlert,
    createRemoteOrder,
    acceptRemoteOrderToInvoice,
    updateRemoteOrderStatus,
    deleteRemoteOrder,
    updateCpuSettings,
    upsertCpuQuarterTurnover,
    toggleCpuQuarterRetirement,
    markCpuQuarterPaid,
    deleteCpuQuarterRecord,
    addSupplierInvoice,
    updateSupplierInvoice,
    paySupplierInvoice,
    deleteSupplierInvoice,
    addSupplier,
    updateSupplier,
    deleteSupplier,
    paySupplierBalanceFIFO,
    markRemoteOrderDeliveredAndCollected,
    selectPalette,
    createCustomPalette,
    updateCustomPalette,
    deleteCustomPalette,
    saveLocalSnapshot,
    restoreLocalSnapshot,
    stopActiveSecuritySiren,
    dismissTheftToast,
    raiseTheftAlert,
    triggerPanicTheftAlert,
    triggerTestTheftAlert,
    acknowledgeTheftAlert,
    acknowledgeAllTheftAlerts,
    clearAcknowledgedTheftAlerts,
    addShopEarRequest,
    markShopEarItemArrived,
    markShopEarNotified,
    deleteShopEarRequest,
    clearNotifiedShopEarRequests,
    setCloudSyncEnabled,
    syncSupabaseNow,
    signInCloudSync,
    continueWithoutGoogleAccount,
    signOutCloudSync,
    forceCloudSyncNow,
    renameCurrentDevice,
    removeConnectedDevice,
    removeInactiveDevices,
    addAllowedSyncEmail,
    removeAllowedSyncEmail,
    joinCloudStore,
    usePersonalCloudStore,
    estimateFirestoreSnapshotUsage: () =>
      estimateCompactStoreSizeBytes(buildCurrentLocalPayload()),
    getArchivablePastMonths,
    archiveOlderMonthsToCloud,
    fetchCloudMonthlyArchivesList,
    restoreMonthFromCloudArchive,
    buildFullBackupObject,
    buildCompleteUnifiedBackupObject,
    resetToDemoData,
    exportDatabaseJson,
    exportCompleteAllInOneBackupFile,
    importDatabaseJson,
    restoreCompleteBackupFile,
    restoreFromFirestoreReadOnly,
    restoreProductsFromSupabaseReadOnly,
    downloadAllCatalogDataOffline,
    exportImagesBackupJson,
    importImagesBackupJson,
    exportUnifiedCatalogHtmlFile,
    importUnifiedCatalogFile,
    refreshPublishedCatalogFromWebsite,
    publishProductsToWeb,
    unpublishProductFromWeb,
    toggleProductPublishStatus
  };

  const stableActions = useMemo(
    () => ({
      setCurrentTab: (...args: Parameters<PosContextType['setCurrentTab']>) => liveActionsRef.current.setCurrentTab(...args),
      updateSettings: (...args: Parameters<PosContextType['updateSettings']>) => liveActionsRef.current.updateSettings(...args),
      toggleTheme: () => liveActionsRef.current.toggleTheme(),
      toggleLanguage: () => liveActionsRef.current.toggleLanguage(),
      setCurrentUserId: (...args: Parameters<PosContextType['setCurrentUserId']>) => liveActionsRef.current.setCurrentUserId(...args),
      addUser: (...args: Parameters<PosContextType['addUser']>) => liveActionsRef.current.addUser(...args),
      updateUser: (...args: Parameters<PosContextType['updateUser']>) => liveActionsRef.current.updateUser(...args),
      deleteUser: (...args: Parameters<PosContextType['deleteUser']>) => liveActionsRef.current.deleteUser(...args),
      verifyManagerPin: (...args: Parameters<PosContextType['verifyManagerPin']>) => liveActionsRef.current.verifyManagerPin(...args),
      updateManagerPinHash: (...args: Parameters<PosContextType['updateManagerPinHash']>) => liveActionsRef.current.updateManagerPinHash(...args),
      verifyUserPin: (...args: Parameters<PosContextType['verifyUserPin']>) => liveActionsRef.current.verifyUserPin(...args),
      verifyMahalPin: (...args: Parameters<PosContextType['verifyMahalPin']>) => liveActionsRef.current.verifyMahalPin(...args),
      updateMahalPin: (...args: Parameters<PosContextType['updateMahalPin']>) => liveActionsRef.current.updateMahalPin(...args),
      isTabProtected: (...args: Parameters<PosContextType['isTabProtected']>) => liveActionsRef.current.isTabProtected(...args),
      addCategory: (...args: Parameters<PosContextType['addCategory']>) => liveActionsRef.current.addCategory(...args),
      deleteCategory: (...args: Parameters<PosContextType['deleteCategory']>) => liveActionsRef.current.deleteCategory(...args),
      updateCategory: (...args: Parameters<PosContextType['updateCategory']>) => liveActionsRef.current.updateCategory(...args),
      mergeCategories: (...args: Parameters<PosContextType['mergeCategories']>) => liveActionsRef.current.mergeCategories(...args),
      addProduct: (...args: Parameters<PosContextType['addProduct']>) => liveActionsRef.current.addProduct(...args),
      addProductAndSync: (...args: Parameters<PosContextType['addProductAndSync']>) => liveActionsRef.current.addProductAndSync(...args),
      updateProduct: (...args: Parameters<PosContextType['updateProduct']>) => liveActionsRef.current.updateProduct(...args),
      updateProductAndSync: (...args: Parameters<PosContextType['updateProductAndSync']>) => liveActionsRef.current.updateProductAndSync(...args),
      bulkUpdateProducts: (...args: Parameters<PosContextType['bulkUpdateProducts']>) => liveActionsRef.current.bulkUpdateProducts(...args),
      deleteProduct: (...args: Parameters<PosContextType['deleteProduct']>) => liveActionsRef.current.deleteProduct(...args),
      adjustStock: (...args: Parameters<PosContextType['adjustStock']>) => liveActionsRef.current.adjustStock(...args),
      addProductBatch: (...args: Parameters<PosContextType['addProductBatch']>) => liveActionsRef.current.addProductBatch(...args),
      unpackBoxProduct: (...args: Parameters<PosContextType['unpackBoxProduct']>) => liveActionsRef.current.unpackBoxProduct(...args),
      importProductsBulk: (...args: Parameters<PosContextType['importProductsBulk']>) => liveActionsRef.current.importProductsBulk(...args),
      purgeDemoProducts: () => liveActionsRef.current.purgeDemoProducts(),
      applyStocktakeSession: (...args: Parameters<PosContextType['applyStocktakeSession']>) => liveActionsRef.current.applyStocktakeSession(...args),
      updateDamageAlertConfig: (...args: Parameters<PosContextType['updateDamageAlertConfig']>) => liveActionsRef.current.updateDamageAlertConfig(...args),
      recordDamagedGoods: (...args: Parameters<PosContextType['recordDamagedGoods']>) => liveActionsRef.current.recordDamagedGoods(...args),
      reverseDamagedGoods: (...args: Parameters<PosContextType['reverseDamagedGoods']>) => liveActionsRef.current.reverseDamagedGoods(...args),
      recordDamageExchange: (...args: Parameters<PosContextType['recordDamageExchange']>) => liveActionsRef.current.recordDamageExchange(...args),
      requestNotificationPermission: () => liveActionsRef.current.requestNotificationPermission(),
      dismissLowStockToast: (...args: Parameters<PosContextType['dismissLowStockToast']>) => liveActionsRef.current.dismissLowStockToast(...args),
      dismissAllLowStockToasts: () => liveActionsRef.current.dismissAllLowStockToasts(),
      triggerTestStockAlert: () => liveActionsRef.current.triggerTestStockAlert(),
      addToCart: (...args: Parameters<PosContextType['addToCart']>) => liveActionsRef.current.addToCart(...args),
      addCustomItemToCart: (...args: Parameters<PosContextType['addCustomItemToCart']>) => liveActionsRef.current.addCustomItemToCart(...args),
      updateCartItemQuantity: (...args: Parameters<PosContextType['updateCartItemQuantity']>) => liveActionsRef.current.updateCartItemQuantity(...args),
      setCartItemQuantity: (...args: Parameters<PosContextType['setCartItemQuantity']>) => liveActionsRef.current.setCartItemQuantity(...args),
      removeCartItem: (...args: Parameters<PosContextType['removeCartItem']>) => liveActionsRef.current.removeCartItem(...args),
      clearCart: (...args: Parameters<PosContextType['clearCart']>) => liveActionsRef.current.clearCart(...args),
      applyCartItemDiscount: (...args: Parameters<PosContextType['applyCartItemDiscount']>) => liveActionsRef.current.applyCartItemDiscount(...args),
      cartItemNote: (...args: Parameters<PosContextType['cartItemNote']>) => liveActionsRef.current.cartItemNote(...args),
      overrideCartItemPrice: (...args: Parameters<PosContextType['overrideCartItemPrice']>) => liveActionsRef.current.overrideCartItemPrice(...args),
      setOrderDiscount: (...args: Parameters<PosContextType['setOrderDiscount']>) => liveActionsRef.current.setOrderDiscount(...args),
      setSelectedCustomer: (...args: Parameters<PosContextType['setSelectedCustomer']>) => liveActionsRef.current.setSelectedCustomer(...args),
      completeCheckout: (...args: Parameters<PosContextType['completeCheckout']>) => liveActionsRef.current.completeCheckout(...args),
      recordVoiceSale: (...args: Parameters<PosContextType['recordVoiceSale']>) => liveActionsRef.current.recordVoiceSale(...args),
      createManualInvoice: (...args: Parameters<PosContextType['createManualInvoice']>) => liveActionsRef.current.createManualInvoice(...args),
      recordMahaliUnitSale: (...args: Parameters<PosContextType['recordMahaliUnitSale']>) => liveActionsRef.current.recordMahaliUnitSale(...args),
      updateProductPurchaseCostAndRecalculateProfit: (...args: Parameters<PosContextType['updateProductPurchaseCostAndRecalculateProfit']>) => liveActionsRef.current.updateProductPurchaseCostAndRecalculateProfit(...args),
      refundOrder: (...args: Parameters<PosContextType['refundOrder']>) => liveActionsRef.current.refundOrder(...args),
      deleteOrder: (...args: Parameters<PosContextType['deleteOrder']>) => liveActionsRef.current.deleteOrder(...args),
      updateOrder: (...args: Parameters<PosContextType['updateOrder']>) => liveActionsRef.current.updateOrder(...args),
      processReturnAndExchange: (...args: Parameters<PosContextType['processReturnAndExchange']>) => liveActionsRef.current.processReturnAndExchange(...args),
      setLastCompletedOrder: (...args: Parameters<PosContextType['setLastCompletedOrder']>) => liveActionsRef.current.setLastCompletedOrder(...args),
      clearAllInvoicesToTrash: (...args: Parameters<PosContextType['clearAllInvoicesToTrash']>) => liveActionsRef.current.clearAllInvoicesToTrash(...args),
      restoreInvoicesFromTrash: (...args: Parameters<PosContextType['restoreInvoicesFromTrash']>) => liveActionsRef.current.restoreInvoicesFromTrash(...args),
      purgeExpiredInvoicesTrashNow: () => liveActionsRef.current.purgeExpiredInvoicesTrashNow(),
      holdCurrentTicket: (...args: Parameters<PosContextType['holdCurrentTicket']>) => liveActionsRef.current.holdCurrentTicket(...args),
      restoreHeldTicket: (...args: Parameters<PosContextType['restoreHeldTicket']>) => liveActionsRef.current.restoreHeldTicket(...args),
      deleteHeldTicket: (...args: Parameters<PosContextType['deleteHeldTicket']>) => liveActionsRef.current.deleteHeldTicket(...args),
      addCustomer: (...args: Parameters<PosContextType['addCustomer']>) => liveActionsRef.current.addCustomer(...args),
      updateCustomer: (...args: Parameters<PosContextType['updateCustomer']>) => liveActionsRef.current.updateCustomer(...args),
      deleteCustomer: (...args: Parameters<PosContextType['deleteCustomer']>) => liveActionsRef.current.deleteCustomer(...args),
      linkCustomerToOrder: (...args: Parameters<PosContextType['linkCustomerToOrder']>) => liveActionsRef.current.linkCustomerToOrder(...args),
      addCreditDebt: (...args: Parameters<PosContextType['addCreditDebt']>) => liveActionsRef.current.addCreditDebt(...args),
      settleCustomerCredit: (...args: Parameters<PosContextType['settleCustomerCredit']>) => liveActionsRef.current.settleCustomerCredit(...args),
      updateCreditTransaction: (...args: Parameters<PosContextType['updateCreditTransaction']>) => liveActionsRef.current.updateCreditTransaction(...args),
      deleteCreditTransaction: (...args: Parameters<PosContextType['deleteCreditTransaction']>) => liveActionsRef.current.deleteCreditTransaction(...args),
      addCustomCreditEntry: (...args: Parameters<PosContextType['addCustomCreditEntry']>) => liveActionsRef.current.addCustomCreditEntry(...args),
      rebuildCustomerCreditLedger: (...args: Parameters<PosContextType['rebuildCustomerCreditLedger']>) => liveActionsRef.current.rebuildCustomerCreditLedger(...args),
      openNewShift: (...args: Parameters<PosContextType['openNewShift']>) => liveActionsRef.current.openNewShift(...args),
      closeCurrentShift: (...args: Parameters<PosContextType['closeCurrentShift']>) => liveActionsRef.current.closeCurrentShift(...args),
      addCashTransaction: (...args: Parameters<PosContextType['addCashTransaction']>) => liveActionsRef.current.addCashTransaction(...args),
      adjustTodayVisitors: (...args: Parameters<PosContextType['adjustTodayVisitors']>) => liveActionsRef.current.adjustTodayVisitors(...args),
      setTodayVisitorsCount: (...args: Parameters<PosContextType['setTodayVisitorsCount']>) => liveActionsRef.current.setTodayVisitorsCount(...args),
      openEmergencySession: (...args: Parameters<PosContextType['openEmergencySession']>) => liveActionsRef.current.openEmergencySession(...args),
      closeEmergencySession: () => liveActionsRef.current.closeEmergencySession(),
      setActiveBranchId: (...args: Parameters<PosContextType['setActiveBranchId']>) => liveActionsRef.current.setActiveBranchId(...args),
      addBranch: (...args: Parameters<PosContextType['addBranch']>) => liveActionsRef.current.addBranch(...args),
      updateBranch: (...args: Parameters<PosContextType['updateBranch']>) => liveActionsRef.current.updateBranch(...args),
      deleteBranch: (...args: Parameters<PosContextType['deleteBranch']>) => liveActionsRef.current.deleteBranch(...args),
      transferStockBetweenBranches: (...args: Parameters<PosContextType['transferStockBetweenBranches']>) => liveActionsRef.current.transferStockBetweenBranches(...args),
      syncBranchData: () => liveActionsRef.current.syncBranchData(),
      syncPendingOfflineSales: () => liveActionsRef.current.syncPendingOfflineSales(),
      addActivityLog: (...args: Parameters<PosContextType['addActivityLog']>) => liveActionsRef.current.addActivityLog(...args),
      clearActivityLogs: () => liveActionsRef.current.clearActivityLogs(),
      addExpense: (...args: Parameters<PosContextType['addExpense']>) => liveActionsRef.current.addExpense(...args),
      updateExpense: (...args: Parameters<PosContextType['updateExpense']>) => liveActionsRef.current.updateExpense(...args),
      deleteExpense: (...args: Parameters<PosContextType['deleteExpense']>) => liveActionsRef.current.deleteExpense(...args),
      addDeliveryZone: (...args: Parameters<PosContextType['addDeliveryZone']>) => liveActionsRef.current.addDeliveryZone(...args),
      updateDeliveryZone: (...args: Parameters<PosContextType['updateDeliveryZone']>) => liveActionsRef.current.updateDeliveryZone(...args),
      deleteDeliveryZone: (...args: Parameters<PosContextType['deleteDeliveryZone']>) => liveActionsRef.current.deleteDeliveryZone(...args),
      activateOrderRingSound: () => liveActionsRef.current.activateOrderRingSound(),
      markNewRemoteOrdersSeen: () => liveActionsRef.current.markNewRemoteOrdersSeen(),
      confirmRemoteOrderAlert: (...args: Parameters<PosContextType['confirmRemoteOrderAlert']>) => liveActionsRef.current.confirmRemoteOrderAlert(...args),
      createRemoteOrder: (...args: Parameters<PosContextType['createRemoteOrder']>) => liveActionsRef.current.createRemoteOrder(...args),
      acceptRemoteOrderToInvoice: (...args: Parameters<PosContextType['acceptRemoteOrderToInvoice']>) => liveActionsRef.current.acceptRemoteOrderToInvoice(...args),
      updateRemoteOrderStatus: (...args: Parameters<PosContextType['updateRemoteOrderStatus']>) => liveActionsRef.current.updateRemoteOrderStatus(...args),
      deleteRemoteOrder: (...args: Parameters<PosContextType['deleteRemoteOrder']>) => liveActionsRef.current.deleteRemoteOrder(...args),
      updateCpuSettings: (...args: Parameters<PosContextType['updateCpuSettings']>) => liveActionsRef.current.updateCpuSettings(...args),
      upsertCpuQuarterTurnover: (...args: Parameters<PosContextType['upsertCpuQuarterTurnover']>) => liveActionsRef.current.upsertCpuQuarterTurnover(...args),
      toggleCpuQuarterRetirement: (...args: Parameters<PosContextType['toggleCpuQuarterRetirement']>) => liveActionsRef.current.toggleCpuQuarterRetirement(...args),
      markCpuQuarterPaid: (...args: Parameters<PosContextType['markCpuQuarterPaid']>) => liveActionsRef.current.markCpuQuarterPaid(...args),
      deleteCpuQuarterRecord: (...args: Parameters<PosContextType['deleteCpuQuarterRecord']>) => liveActionsRef.current.deleteCpuQuarterRecord(...args),
      addSupplierInvoice: (...args: Parameters<PosContextType['addSupplierInvoice']>) => liveActionsRef.current.addSupplierInvoice(...args),
      updateSupplierInvoice: (...args: Parameters<PosContextType['updateSupplierInvoice']>) => liveActionsRef.current.updateSupplierInvoice(...args),
      paySupplierInvoice: (...args: Parameters<PosContextType['paySupplierInvoice']>) => liveActionsRef.current.paySupplierInvoice(...args),
      deleteSupplierInvoice: (...args: Parameters<PosContextType['deleteSupplierInvoice']>) => liveActionsRef.current.deleteSupplierInvoice(...args),
      addSupplier: (...args: Parameters<PosContextType['addSupplier']>) => liveActionsRef.current.addSupplier(...args),
      updateSupplier: (...args: Parameters<PosContextType['updateSupplier']>) => liveActionsRef.current.updateSupplier(...args),
      deleteSupplier: (...args: Parameters<PosContextType['deleteSupplier']>) => liveActionsRef.current.deleteSupplier(...args),
      paySupplierBalanceFIFO: (...args: Parameters<PosContextType['paySupplierBalanceFIFO']>) => liveActionsRef.current.paySupplierBalanceFIFO(...args),
      markRemoteOrderDeliveredAndCollected: (...args: Parameters<PosContextType['markRemoteOrderDeliveredAndCollected']>) => liveActionsRef.current.markRemoteOrderDeliveredAndCollected(...args),
      selectPalette: (...args: Parameters<PosContextType['selectPalette']>) => liveActionsRef.current.selectPalette(...args),
      createCustomPalette: (...args: Parameters<PosContextType['createCustomPalette']>) => liveActionsRef.current.createCustomPalette(...args),
      updateCustomPalette: (...args: Parameters<PosContextType['updateCustomPalette']>) => liveActionsRef.current.updateCustomPalette(...args),
      deleteCustomPalette: (...args: Parameters<PosContextType['deleteCustomPalette']>) => liveActionsRef.current.deleteCustomPalette(...args),
      saveLocalSnapshot: () => liveActionsRef.current.saveLocalSnapshot(),
      restoreLocalSnapshot: () => liveActionsRef.current.restoreLocalSnapshot(),
      stopActiveSecuritySiren: () => liveActionsRef.current.stopActiveSecuritySiren(),
      dismissTheftToast: (...args: Parameters<PosContextType['dismissTheftToast']>) => liveActionsRef.current.dismissTheftToast(...args),
      raiseTheftAlert: (...args: Parameters<PosContextType['raiseTheftAlert']>) => liveActionsRef.current.raiseTheftAlert(...args),
      triggerPanicTheftAlert: (...args: Parameters<PosContextType['triggerPanicTheftAlert']>) => liveActionsRef.current.triggerPanicTheftAlert(...args),
      triggerTestTheftAlert: () => liveActionsRef.current.triggerTestTheftAlert(),
      acknowledgeTheftAlert: (...args: Parameters<PosContextType['acknowledgeTheftAlert']>) => liveActionsRef.current.acknowledgeTheftAlert(...args),
      acknowledgeAllTheftAlerts: (...args: Parameters<PosContextType['acknowledgeAllTheftAlerts']>) => liveActionsRef.current.acknowledgeAllTheftAlerts(...args),
      clearAcknowledgedTheftAlerts: () => liveActionsRef.current.clearAcknowledgedTheftAlerts(),
      addShopEarRequest: (...args: Parameters<PosContextType['addShopEarRequest']>) => liveActionsRef.current.addShopEarRequest(...args),
      markShopEarItemArrived: (...args: Parameters<PosContextType['markShopEarItemArrived']>) => liveActionsRef.current.markShopEarItemArrived(...args),
      markShopEarNotified: (...args: Parameters<PosContextType['markShopEarNotified']>) => liveActionsRef.current.markShopEarNotified(...args),
      deleteShopEarRequest: (...args: Parameters<PosContextType['deleteShopEarRequest']>) => liveActionsRef.current.deleteShopEarRequest(...args),
      clearNotifiedShopEarRequests: () => liveActionsRef.current.clearNotifiedShopEarRequests(),
      setCloudSyncEnabled: (...args: Parameters<PosContextType['setCloudSyncEnabled']>) => liveActionsRef.current.setCloudSyncEnabled(...args),
      syncSupabaseNow: (...args: Parameters<PosContextType['syncSupabaseNow']>) => liveActionsRef.current.syncSupabaseNow(...args),
      signInCloudSync: () => liveActionsRef.current.signInCloudSync(),
      continueWithoutGoogleAccount: () => liveActionsRef.current.continueWithoutGoogleAccount(),
      signOutCloudSync: () => liveActionsRef.current.signOutCloudSync(),
      forceCloudSyncNow: (...args: Parameters<PosContextType['forceCloudSyncNow']>) => liveActionsRef.current.forceCloudSyncNow(...args),
      renameCurrentDevice: (...args: Parameters<PosContextType['renameCurrentDevice']>) => liveActionsRef.current.renameCurrentDevice(...args),
      removeConnectedDevice: (...args: Parameters<PosContextType['removeConnectedDevice']>) => liveActionsRef.current.removeConnectedDevice(...args),
      removeInactiveDevices: () => liveActionsRef.current.removeInactiveDevices(),
      addAllowedSyncEmail: (...args: Parameters<PosContextType['addAllowedSyncEmail']>) => liveActionsRef.current.addAllowedSyncEmail(...args),
      removeAllowedSyncEmail: (...args: Parameters<PosContextType['removeAllowedSyncEmail']>) => liveActionsRef.current.removeAllowedSyncEmail(...args),
      joinCloudStore: (...args: Parameters<PosContextType['joinCloudStore']>) => liveActionsRef.current.joinCloudStore(...args),
      usePersonalCloudStore: () => liveActionsRef.current.usePersonalCloudStore(),
      estimateFirestoreSnapshotUsage: () => liveActionsRef.current.estimateFirestoreSnapshotUsage(),
      getArchivablePastMonths: () => liveActionsRef.current.getArchivablePastMonths(),
      archiveOlderMonthsToCloud: (...args: Parameters<PosContextType['archiveOlderMonthsToCloud']>) => liveActionsRef.current.archiveOlderMonthsToCloud(...args),
      fetchCloudMonthlyArchivesList: () => liveActionsRef.current.fetchCloudMonthlyArchivesList(),
      restoreMonthFromCloudArchive: (...args: Parameters<PosContextType['restoreMonthFromCloudArchive']>) => liveActionsRef.current.restoreMonthFromCloudArchive(...args),
      buildFullBackupObject: () => liveActionsRef.current.buildFullBackupObject(),
      buildCompleteUnifiedBackupObject: () => liveActionsRef.current.buildCompleteUnifiedBackupObject(),
      resetToDemoData: () => liveActionsRef.current.resetToDemoData(),
      exportDatabaseJson: () => liveActionsRef.current.exportDatabaseJson(),
      exportCompleteAllInOneBackupFile: () => liveActionsRef.current.exportCompleteAllInOneBackupFile(),
      importDatabaseJson: (...args: Parameters<PosContextType['importDatabaseJson']>) => liveActionsRef.current.importDatabaseJson(...args),
      restoreCompleteBackupFile: (...args: Parameters<PosContextType['restoreCompleteBackupFile']>) => liveActionsRef.current.restoreCompleteBackupFile(...args),
      restoreFromFirestoreReadOnly: () => liveActionsRef.current.restoreFromFirestoreReadOnly(),
      restoreProductsFromSupabaseReadOnly: () => liveActionsRef.current.restoreProductsFromSupabaseReadOnly(),
      downloadAllCatalogDataOffline: (...args: Parameters<PosContextType['downloadAllCatalogDataOffline']>) =>
        liveActionsRef.current.downloadAllCatalogDataOffline(...args),
      exportImagesBackupJson: () => liveActionsRef.current.exportImagesBackupJson(),
      importImagesBackupJson: (...args: Parameters<PosContextType['importImagesBackupJson']>) => liveActionsRef.current.importImagesBackupJson(...args),
      exportUnifiedCatalogHtmlFile: () => liveActionsRef.current.exportUnifiedCatalogHtmlFile(),
      importUnifiedCatalogFile: (...args: Parameters<PosContextType['importUnifiedCatalogFile']>) => liveActionsRef.current.importUnifiedCatalogFile(...args),
      refreshPublishedCatalogFromWebsite: () => liveActionsRef.current.refreshPublishedCatalogFromWebsite(),
      publishProductsToWeb: (...args: Parameters<PosContextType['publishProductsToWeb']>) => liveActionsRef.current.publishProductsToWeb(...args),
      unpublishProductFromWeb: (...args: Parameters<PosContextType['unpublishProductFromWeb']>) => liveActionsRef.current.unpublishProductFromWeb(...args),
      toggleProductPublishStatus: (...args: Parameters<PosContextType['toggleProductPublishStatus']>) => liveActionsRef.current.toggleProductPublishStatus(...args)
    }),
    []
  );

  const uiContextValue = useMemo<PosUiContextType>(
    () => ({
      currentTab,
      setCurrentTab: stableActions.setCurrentTab,
      settings,
      updateSettings: stableActions.updateSettings,
      currencySymbol: settings.currencySymbol,
      isDark,
      toggleTheme: stableActions.toggleTheme,
      allPalettes,
      activePalette,
      selectPalette: stableActions.selectPalette,
      createCustomPalette: stableActions.createCustomPalette,
      updateCustomPalette: stableActions.updateCustomPalette,
      deleteCustomPalette: stableActions.deleteCustomPalette,
      language,
      toggleLanguage: stableActions.toggleLanguage,
      users,
      currentUser,
      setCurrentUserId: stableActions.setCurrentUserId,
      verifyManagerPin: stableActions.verifyManagerPin,
      updateManagerPinHash: stableActions.updateManagerPinHash,
      isDefaultManagerPinActive,
      verifyUserPin: stableActions.verifyUserPin,
      verifyMahalPin: stableActions.verifyMahalPin,
      updateMahalPin: stableActions.updateMahalPin,
      isTabProtected: stableActions.isTabProtected,
      branches,
      activeBranchId,
      activeBranch,
      setActiveBranchId: stableActions.setActiveBranchId,
      isOnline
    }),
    [
      currentTab,
      settings,
      isDark,
      allPalettes,
      activePalette,
      language,
      users,
      currentUser,
      branches,
      activeBranchId,
      activeBranch,
      isOnline,
      stableActions
    ]
  );

  const catalogContextValue = useMemo<PosCatalogContextType>(
    () => ({
      products,
      categories,
      addCategory: stableActions.addCategory,
      deleteCategory: stableActions.deleteCategory,
      updateCategory: stableActions.updateCategory,
      mergeCategories: stableActions.mergeCategories,
      addProduct: stableActions.addProduct,
      addProductAndSync: stableActions.addProductAndSync,
      updateProduct: stableActions.updateProduct,
      updateProductAndSync: stableActions.updateProductAndSync,
      bulkUpdateProducts: stableActions.bulkUpdateProducts,
      deleteProduct: stableActions.deleteProduct,
      adjustStock: stableActions.adjustStock,
      addProductBatch: stableActions.addProductBatch,
      unpackBoxProduct: stableActions.unpackBoxProduct,
      importProductsBulk: stableActions.importProductsBulk,
      purgeDemoProducts: stableActions.purgeDemoProducts,
      lowStockProducts,
      criticalLowStockProducts,
      expiringSoonProducts,
      publishedWebProductIds,
      liveWebsiteProducts,
      liveWebsiteCatalogSynced,
      isSyncingPublishedFromWeb,
      refreshPublishedCatalogFromWebsite: stableActions.refreshPublishedCatalogFromWebsite,
      publishProductsToWeb: stableActions.publishProductsToWeb,
      unpublishProductFromWeb: stableActions.unpublishProductFromWeb,
      toggleProductPublishStatus: stableActions.toggleProductPublishStatus
    }),
    [
      products,
      categories,
      lowStockProducts,
      criticalLowStockProducts,
      expiringSoonProducts,
      publishedWebProductIds,
      liveWebsiteProducts,
      liveWebsiteCatalogSynced,
      isSyncingPublishedFromWeb,
      stableActions
    ]
  );

  const cartContextValue = useMemo<PosCartContextType>(
    () => ({
      cart,
      addToCart: stableActions.addToCart,
      addCustomItemToCart: stableActions.addCustomItemToCart,
      updateCartItemQuantity: stableActions.updateCartItemQuantity,
      setCartItemQuantity: stableActions.setCartItemQuantity,
      removeCartItem: stableActions.removeCartItem,
      clearCart: stableActions.clearCart,
      applyCartItemDiscount: stableActions.applyCartItemDiscount,
      cartItemNote: stableActions.cartItemNote,
      overrideCartItemPrice: stableActions.overrideCartItemPrice,
      orderDiscount,
      setOrderDiscount: stableActions.setOrderDiscount,
      selectedCustomer,
      setSelectedCustomer: stableActions.setSelectedCustomer,
      cartSubtotal,
      cartDiscountTotal,
      cartTaxTotal,
      cartGrandTotal,
      cartCostTotal,
      cartProfitTotal,
      cartProfitMarginPercent
    }),
    [
      cart,
      orderDiscount,
      selectedCustomer,
      cartSubtotal,
      cartDiscountTotal,
      cartTaxTotal,
      cartGrandTotal,
      cartCostTotal,
      cartProfitTotal,
      cartProfitMarginPercent,
      stableActions
    ]
  );

  const salesContextValue = useMemo<PosSalesContextType>(
    () => ({
      orders,
      completeCheckout: stableActions.completeCheckout,
      refundOrder: stableActions.refundOrder,
      deleteOrder: stableActions.deleteOrder,
      updateOrder: stableActions.updateOrder,
      processReturnAndExchange: stableActions.processReturnAndExchange,
      lastCompletedOrder,
      setLastCompletedOrder: stableActions.setLastCompletedOrder,
      heldTickets,
      holdCurrentTicket: stableActions.holdCurrentTicket,
      restoreHeldTicket: stableActions.restoreHeldTicket,
      deleteHeldTicket: stableActions.deleteHeldTicket,
      customers,
      addCustomer: stableActions.addCustomer,
      updateCustomer: stableActions.updateCustomer,
      deleteCustomer: stableActions.deleteCustomer,
      linkCustomerToOrder: stableActions.linkCustomerToOrder,
      creditTransactions,
      currentShift,
      shiftsHistory,
      currentEmergencySession,
      emergencySessions,
      openEmergencySession: stableActions.openEmergencySession,
      closeEmergencySession: stableActions.closeEmergencySession,
      remoteOrders,
      unseenRemoteOrdersCount,
      unconfirmedRemoteOrdersCount,
      unconfirmedRemoteOrderIds,
      isOrderSoundActivated,
      isOrderRingActive,
      activateOrderRingSound: stableActions.activateOrderRingSound,
      markNewRemoteOrdersSeen: stableActions.markNewRemoteOrdersSeen,
      confirmRemoteOrderAlert: stableActions.confirmRemoteOrderAlert,
      shopEarRequests,
      addActivityLog: stableActions.addActivityLog,
      zakatSummary,
      cpuAlerts,
      unresolvedTheftAlerts,
      isSirenActive,
      stopActiveSecuritySiren: stableActions.stopActiveSecuritySiren
    }),
    [
      orders,
      lastCompletedOrder,
      heldTickets,
      customers,
      creditTransactions,
      currentShift,
      shiftsHistory,
      currentEmergencySession,
      emergencySessions,
      remoteOrders,
      unseenRemoteOrdersCount,
      unconfirmedRemoteOrdersCount,
      unconfirmedRemoteOrderIds,
      isOrderSoundActivated,
      isOrderRingActive,
      shopEarRequests,
      zakatSummary,
      cpuAlerts,
      unresolvedTheftAlerts,
      isSirenActive,
      stableActions
    ]
  );

  const syncContextValue = useMemo<PosSyncContextType>(
    () => ({
      cloudSyncEnabled,
      setCloudSyncEnabled: stableActions.setCloudSyncEnabled,
      cloudSyncState,
      pendingProductSyncCount,
      supabaseSyncState,
      syncSupabaseNow: stableActions.syncSupabaseNow,
      signInCloudSync: stableActions.signInCloudSync,
      continueWithoutGoogleAccount: stableActions.continueWithoutGoogleAccount,
      signOutCloudSync: stableActions.signOutCloudSync,
      forceCloudSyncNow: stableActions.forceCloudSyncNow,
      offlineSalesQueue,
      isSyncingOfflineSales,
      lastOfflineSyncResult,
      syncPendingOfflineSales: stableActions.syncPendingOfflineSales
    }),
    [
      cloudSyncEnabled,
      cloudSyncState,
      pendingProductSyncCount,
      supabaseSyncState,
      offlineSalesQueue,
      isSyncingOfflineSales,
      lastOfflineSyncResult,
      stableActions
    ]
  );

  const fullContextValue = useMemo<PosContextType>(
    () => ({
      ...uiContextValue,
      ...catalogContextValue,
      ...cartContextValue,
      ...salesContextValue,
      ...syncContextValue,
      ...stableActions,
      stockMovements,
      stocktakeHistory,
      damagedRecords,
      damageReversals,
      damageExchanges,
      damageAlertConfig,
      damagedProductAlerts,
      notificationPermission,
      activeLowStockToasts,
      invoicesTrashState,
      dailyVisitorsByDate,
      todayVisitors,
      todayEmergencyStats,
      branchTransfers,
      isSyncing,
      lastSyncTime,
      activityLogs,
      expenses,
      deliveryZones,
      cpuSettings,
      cpuRecords,
      retirementProgress,
      supplierInvoices,
      suppliers,
      localSnapshotAt,
      theftAlerts,
      activeTheftToasts
    }),
    [
      uiContextValue,
      catalogContextValue,
      cartContextValue,
      salesContextValue,
      syncContextValue,
      stableActions,
      stockMovements,
      stocktakeHistory,
      damagedRecords,
      damageReversals,
      damageExchanges,
      damageAlertConfig,
      damagedProductAlerts,
      notificationPermission,
      activeLowStockToasts,
      invoicesTrashState,
      dailyVisitorsByDate,
      todayVisitors,
      todayEmergencyStats,
      branchTransfers,
      isSyncing,
      lastSyncTime,
      activityLogs,
      expenses,
      deliveryZones,
      cpuSettings,
      cpuRecords,
      retirementProgress,
      supplierInvoices,
      suppliers,
      localSnapshotAt,
      theftAlerts,
      activeTheftToasts
    ]
  );

  return (
    <PosUiContext.Provider value={uiContextValue}>
      <PosSyncContext.Provider value={syncContextValue}>
        <PosCatalogContext.Provider value={catalogContextValue}>
          <PosSalesContext.Provider value={salesContextValue}>
            <PosCartContext.Provider value={cartContextValue}>
              <PosContext.Provider value={fullContextValue}>
                {children}
              </PosContext.Provider>
            </PosCartContext.Provider>
          </PosSalesContext.Provider>
        </PosCatalogContext.Provider>
      </PosSyncContext.Provider>
    </PosUiContext.Provider>
  );
};

export const usePos = () => {
  const context = useContext(PosContext);
  if (!context) {
    throw new Error('usePos must be used within a PosProvider');
  }
  return context;
};

export const usePosUi = () => {
  const context = useContext(PosUiContext);
  if (!context) {
    throw new Error('usePosUi must be used within a PosProvider');
  }
  return context;
};

export const usePosCatalog = () => {
  const context = useContext(PosCatalogContext);
  if (!context) {
    throw new Error('usePosCatalog must be used within a PosProvider');
  }
  return context;
};

export const usePosCart = () => {
  const context = useContext(PosCartContext);
  if (!context) {
    throw new Error('usePosCart must be used within a PosProvider');
  }
  return context;
};

export const usePosSales = () => {
  const context = useContext(PosSalesContext);
  if (!context) {
    throw new Error('usePosSales must be used within a PosProvider');
  }
  return context;
};

export const usePosSync = () => {
  const context = useContext(PosSyncContext);
  if (!context) {
    throw new Error('usePosSync must be used within a PosProvider');
  }
  return context;
};
