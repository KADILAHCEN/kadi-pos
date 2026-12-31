export type CurrencyCode = 'SAR' | 'MAD' | 'USD' | 'EUR' | 'AED' | 'KWD';

export type UnitType = 'piece' | 'kg' | 'gram' | 'liter' | 'box';

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  date: string;
  type: 'sale' | 'restock' | 'waste' | 'audit_adjustment' | 'refund';
  quantityChange: number;
  previousStock: number;
  newStock: number;
  unit: UnitType;
  costPerUnit: number;
  reason?: string;
  orderNumber?: string;
  updatedAt?: number;
}

export interface ProductVariant {
  id: string;
  name: string;
  sku: string;
  price: number;
  costPrice?: number;
  stock: number;
}

export interface ProductModifier {
  id: string;
  name: string;
  price: number;
}

export interface ProductBatch {
  id: string;
  lotNumber?: string;
  quantity: number;
  expiryDate: string; // YYYY-MM-DD
  costPrice?: number;
  receivedAt: string; // ISO string
  supplierName?: string;
}

export interface Product {
  id: string;
  name: string;
  nameEn: string;
  sku: string;
  barcode: string;
  description?: string;
  categoryId: string;
  categoryName?: string; // اسم الصنف بالعربية (مثال: مستلزمات طبية)
  categoryNameFr?: string; // اسم الصنف بالفرنسية (مثال: Fournitures médicales)
  categoryNameEn?: string; // اسم ثانوي للصنف (فرنسية / إنجليزية)
  price: number;
  costPrice: number;
  stock: number;
  lowStockThreshold: number;
  unitType: UnitType; // 'piece' (حبة), 'kg' (كيلو), 'liter' (لتر), 'box' (كرتون)
  image?: string;
  imageBase64?: string;
  imageUrl?: string;
  image_url?: string;
  imageProduct?: string;
  image_2?: string;
  imageUsage?: string;
  image_3?: string;
  additionalImages?: string[];
  color?: string;
  taxExempt?: boolean;
  hasVariants?: boolean;
  variants?: ProductVariant[];
  availableModifiers?: ProductModifier[];
  branchStocks?: Record<string, number>; // Specific stock allocated per branch ID
  expiryDate?: string; // YYYY-MM-DD تاريخ انتهاء الصلاحية
  expiry_date?: string; // YYYY-MM-DD (Supabase column alias)
  batches?: ProductBatch[]; // دفعات الصلاحية بنظام FEFO (الأقرب انتهاءً يُباع أولاً)
  scalePlu?: string; // PLU للميزان الإلكتروني (مثال: 00105)
  boxChildProductId?: string; // ربط الكرتون بسلعة التفصيل (الحبة) لفك الكرتون تلقائياً
  unitsPerBox?: number; // عدد الحبات داخل الكرتون الواحد
  semiWholesaleMinQty?: number; // أقل كمية لنصف الجملة
  semiWholesalePrice?: number; // سعر نصف الجملة
  wholesaleMinQty?: number; // أقل كمية لسعر الجملة
  wholesalePrice?: number; // سعر الجملة
  needsPriceSetup?: boolean; // منتج أُضيف بسرعة أثناء البيع ويحتاج تحديد الثمن
  published?: boolean; // محفوظ في جدول kadi_products في Supabase (is_published)
  is_published?: boolean; // حالة النشر في الموقع (true = منشور، false = مخفي)
  publishSlot?: number; // رقم بلاصة الصور الثابتة في Cloudinary (مثال: 45 -> kadi_pos/slot_045/img_1..3)
  soldCount?: number; // عدد المبيعات التراكمي للسلعة
  sold_count?: number; // عدد المبيعات في Supabase (`sold_count INT DEFAULT 0`)
  isBestseller?: boolean; // مضاف يدوياً للأكثر مبيعاً
  is_bestseller?: boolean; // عمود Supabase (`is_bestseller BOOLEAN DEFAULT false`)
  localImagePath?: string; // مسار الصورة المحلي داخل Directory.Data (مثال: images/{uuid}.jpg)
  syncStatus?: 'synced' | 'pending'; // حالة المزامنة المحلية
  deleted?: boolean; // حذف ناعم محلي قبل المزامنة
  deletedAt?: number; // وقت الحذف الناعم
  updatedAt?: number; // Timestamp ms for conflict merge
  canonicalId?: string; // رقم موحد للمنتج بين التطبيق و Supabase و Cloudflare
  canonical_id?: string;
  syncVersion?: number; // رقم نسخة التعديل لمنع التعارض والتكرار
  sync_version?: number;
  internalFacts?: {
    ingredients?: string;
    allergens?: string;
    nutriscore?: string;
    nova?: string;
    nutriments?: Record<string, any>;
  };
}

export interface Branch {
  id: string;
  name: string;
  nameEn: string;
  code: string; // e.g. "SEF-01", "SEF-02", "FES-01"
  city: string;
  address: string;
  phone: string;
  managerName: string;
  isMain: boolean;
  status: 'active' | 'inactive';
  createdAt: string;
  syncStatus?: 'synced' | 'syncing' | 'pending';
  lastSyncAt?: string;
}

export interface BranchTransfer {
  id: string;
  transferNumber: string; // e.g. "TR-101"
  date: string;
  fromBranchId: string;
  fromBranchName: string;
  toBranchId: string;
  toBranchName: string;
  productId: string;
  productName: string;
  quantity: number;
  unit: UnitType;
  status: 'completed' | 'in_transit' | 'cancelled';
  notes?: string;
  createdBy: string;
}

export interface Category {
  id: string;
  name: string;
  nameEn: string;
  nameFr?: string;
  image?: string;
  localImagePath?: string; // مسار صورة القسم داخل Directory.Data (مثال: categories/{id}.jpg)
  iconName?: string;
  color?: string;
}

export interface SelectedModifier {
  id: string;
  name: string;
  price: number;
}

export interface CartItem {
  id: string; // unique cart item id (e.g. product.id + variantId + modifiers)
  productId: string;
  productName: string;
  productNameEn: string;
  sku: string;
  barcode: string;
  price: number;
  originalPrice?: number;
  isPriceOverridden?: boolean;
  priceOverrideReason?: string;
  baseRetailPrice?: number;
  appliedPriceTier?: 'retail' | 'semi_wholesale' | 'wholesale';
  costPrice: number;
  quantity: number;
  unitType?: UnitType;
  variantId?: string;
  variantName?: string;
  modifiers?: SelectedModifier[];
  itemDiscount?: {
    type: 'percent' | 'fixed';
    value: number;
  };
  note?: string;
  image?: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  points: number;
  balance: number; // for credit / on-account purchases (الكريدي)
  tier: 'Silver' | 'Gold' | 'Platinum';
  totalSpent: number;
  ordersCount: number;
  creditLimit?: number; // سقف الكريدي الأقصى
  createdAt: string;
  lastVisit?: string; // ISO timestamp of most recent completed purchase
  loyaltyCarrySpend?: number; // Remaining spend (< threshold) carried forward to next purchase
  notes?: string;
  updatedAt?: number;
}

export interface CreditTransaction {
  id: string;
  customerId: string;
  customerName: string;
  type: 'debt' | 'payment'; // 'debt' = تقييد كريدي جديد, 'payment' = تسديد وخلاص
  amount: number;
  date: string; // ISO string
  notes?: string;
  receiptNumber?: string;
  items?: OrderItem[]; // Optional itemized products attached directly to credit ledger entry
  previousBalance: number;
  newBalance: number;
  recordedBy?: string;
  updatedAt?: number;
}

export type PaymentMethod = 'cash' | 'card' | 'apple_pay' | 'split' | 'credit';

export interface SplitPaymentDetail {
  cash?: number;
  card?: number;
  applePay?: number;
}

export interface OrderItem {
  productId: string;
  productName: string;
  price: number;
  costPrice: number;
  quantity: number;
  returnedQty?: number;
  unitType?: UnitType;
  variantName?: string;
  modifiers?: string[];
  total: number;
  discount: number;
}

export interface OrderExchangeRecord {
  id: string;
  date: string;
  actor: string;
  returnedItems: { productId: string; productName: string; quantity: number; unitPrice: number; total: number }[];
  replacementItems: { productId: string; productName: string; quantity: number; unitPrice: number; total: number }[];
  refundedValue: number;
  replacementValue: number;
  netDifference: number; // positive = customer pays extra, negative = refund to customer
  settleMethod: 'cash' | 'credit' | 'exchange_even';
  note?: string;
}

export type InvoicePaymentStatus = 'paid' | 'credit' | 'partial';

export interface OrderEditHistoryEntry {
  id: string;
  editedAt: string;
  editedBy: string;
  previousTotal: number;
  newTotal: number;
  previousDate: string;
  newDate: string;
  previousPaymentStatus: InvoicePaymentStatus;
  newPaymentStatus: InvoicePaymentStatus;
  previousPaidAmount?: number;
  newPaidAmount?: number;
  previousCustomerName?: string;
  newCustomerName?: string;
  previousItemsCount?: number;
  newItemsCount?: number;
}

export interface Order {
  id: string;
  orderNumber: string; // e.g. #KD-1001
  date: string;
  items: OrderItem[];
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  grandTotal: number;
  costTotal: number;
  profitTotal: number;
  paymentMethod: PaymentMethod;
  paymentStatus?: InvoicePaymentStatus;
  paidAmount?: number;
  splitDetails?: SplitPaymentDetail;
  amountTendered?: number;
  changeAmount?: number;
  cashierName: string;
  customerId?: string;
  customerName?: string;
  pointsEarned?: number;
  pointsRedeemed?: number;
  status: 'completed' | 'refunded' | 'partially_refunded';
  refundedAmount?: number;
  exchanges?: OrderExchangeRecord[];
  note?: string;
  zatcaQrString?: string;
  branchId?: string;
  branchName?: string;
  syncStatus?: 'synced' | 'pending_sync' | 'syncing';
  createdOffline?: boolean;
  syncedAt?: string;
  deliveryFee?: number;
  deliveryZoneName?: string;
  remoteOrderId?: string;
  customerPhone?: string;
  customerAddress?: string;
  isEmergencyOvertime?: boolean;
  emergencySessionId?: string;
  isEdited?: boolean;
  editedAt?: string;
  editHistory?: OrderEditHistoryEntry[];
  updatedAt?: number; // Timestamp ms for Firestore conflict merge
}

export interface OfflineSaleQueueItem {
  id: string; // matches order.id
  order: Order;
  queuedAt: string;
  attempts: number;
  status: 'pending' | 'syncing' | 'failed';
  lastAttemptAt?: string;
  error?: string;
}

export interface HeldTicket {
  id: string;
  title: string; // e.g. "طاولة 4" or "عميل أحمد"
  date: string;
  items: CartItem[];
  customerId?: string;
  customerName?: string;
  note?: string;
  updatedAt?: number;
}

export interface CashTransaction {
  id: string;
  date: string;
  type: 'pay_in' | 'pay_out';
  amount: number;
  reason: string;
  cashierName: string;
}

export interface Shift {
  id: string;
  shiftNumber: number;
  cashierName: string;
  openedAt: string;
  closedAt?: string;
  startingCash: number;
  status: 'open' | 'closed';
  cashTransactions: CashTransaction[];
  actualCashCounted?: number;
  expectedCash?: number;
  discrepancy?: number;
  totalCashSales?: number;
  totalCardSales?: number;
  totalApplePaySales?: number;
  totalCreditSales?: number;
  totalRefunds?: number;
  grossSales?: number;
  netSales?: number;
  taxesCollected?: number;
  totalCostOfGoods?: number;
  grossProfit?: number;
  totalExpenses?: number;
  netProfit?: number;
  creditCollectionsCash?: number;
  includedCreditInExpectedCash?: boolean;
  denominationBreakdown?: Record<string, number>;
  closingNotes?: string;
  retainedFloatForNextDay?: number;
  merchantWithdrawnCash?: number;
  updatedAt?: number; // Timestamp ms for Firestore conflict merge
}

export interface EmergencyOpeningSession {
  id: string;
  openedAt: string;
  closedAt?: string;
  status: 'open' | 'closed';
  openedBy: string;
  note?: string;
  ordersCount: number;
  totalSales: number;
  cashSales: number;
  creditSales: number;
  customerKeys: string[];
  dateKey: string;
}

export interface ShopEarRequest {
  id: string;
  itemName: string;
  normalizedName: string;
  productId?: string;
  estimatedUnitPrice?: number;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  requestedAt: string;
  dateKey: string;
  inputSource: 'manual' | 'voice' | 'catalog';
  status: 'pending' | 'arrived' | 'notified';
  arrivedAt?: string;
  notifiedAt?: string;
  notes?: string;
  updatedAt?: number;
}

export type UserRole = 'manager' | 'cashier' | 'courier';

export interface AppUser {
  id: string;
  name: string;
  role: UserRole;
  pin: string; // 4-digit PIN e.g. '1234' (never pushed raw to Firestore)
  pinHash?: string; // Synced deterministic salted digest for cross-device verification
  avatar?: string;
  active: boolean;
  createdAt: string;
  updatedAt?: number;
}

export interface CloudSyncedStaffUser {
  id: string;
  name: string;
  role: UserRole;
  pinHash: string;
  avatar?: string;
  active: boolean;
  createdAt: string;
  updatedAt?: number;
}

export interface CloudSecurityConfig {
  mahalPinHash?: string;
  managerPinHash?: string;
  updatedAt?: number;
}

export type ThemeMode = 'light' | 'dark' | 'auto_system' | 'auto_time';

export interface AppPalette {
  id: string;
  name: string;
  nameEn?: string;
  isBuiltIn?: boolean;
  primaryColor: string;
  accentColor: string;
  darkBgColor: string;
  darkCardColor: string;
  preferredMode?: 'keep' | 'dark' | 'light';
  createdAt?: string;
}

export type BourseMarketMode = 'normal' | 'high_season' | 'low_season' | 'purchase_increase';

export interface DailyFixedExpenses {
  rentPerDay: number;
  electricityPerDay: number;
  internetPerDay: number;
  transportPerDay: number;
  otherPerDay: number;
}

export interface StoreSettings {
  storeName: string;
  storeNameEn: string;
  taxNumber: string;
  commercialRegistration: string;
  phone: string;
  email: string;
  address: string;
  currency: CurrencyCode;
  currencySymbol: string;
  taxRate: number; // e.g. 15 for 15%
  receiptHeaderMsg?: string;
  showReceiptHeaderMsg?: boolean;
  receiptFooterMsg: string;
  showReceiptFooterMsg?: boolean;
  showSimplifiedTaxInvoiceLabel?: boolean;
  showTaxOnInvoice?: boolean;
  enableSoundEffects: boolean;
  enableCameraScanner: boolean;
  theme: 'light' | 'dark';
  themeMode?: ThemeMode; // 'light' | 'dark' | 'auto_system' | 'auto_time'
  activePaletteId?: string;
  customPalettes?: AppPalette[];
  language: 'ar' | 'fr' | 'en';
  receiptPaperWidth: '80mm' | '58mm';
  printerName: string;
  printerConnectionType: 'browser_dialog' | 'bluetooth' | 'network';
  autoPrintOnCheckout: boolean;
  printCustomerCopy: boolean;
  managerPin?: string;
  protectInventoryWithPin?: boolean;
  protectSettingsWithPin?: boolean;
  requirePinForRestoreDefaults?: boolean;
  allowCashierRestoreDefaults?: boolean;
  // Bluetooth Barcode Scanner (HID Mode) Settings
  bluetoothScannerEnabled?: boolean;
  bluetoothScannerMode?: 'hid_auto' | 'hid_strict' | 'web_bluetooth';
  bluetoothInterKeyDelayMs?: number;
  bluetoothSuffixKey?: 'Enter' | 'Tab' | 'Any';
  bluetoothAutoAddToCart?: boolean;
  bluetoothSoundFeedback?: boolean;
  bluetoothVibrationFeedback?: boolean;
  // Zakat al-Tijarah (زكاة التجارة ونصاب 85g ذهب / 595g فضة)
  zakatNisabType?: 'gold' | 'silver';
  goldPricePerGram?: number;
  silverPricePerGram?: number;
  zakatCashOnHand?: number;
  zakatPayableDebts?: number;
  zakatValuationBasis?: 'cost' | 'retail';
  zakatIncludeReceivables?: boolean;
  zakatHawlStartHijri?: string;
  zakatHawlStartDate?: string;
  // Remote Sales & WhatsApp Catalog Settings
  whatsappBusinessPhone?: string;
  /** Optional WhatsApp Business catalog phone number (empty by default; validated to international digits without + or spaces) */
  whatsappCatalogPhone?: string;
  publicAppUrl?: string;
  /** Manual Facebook Page URL (Stage 1: no token, no auto-post) */
  facebookPageUrl?: string;
  // Backup & Snapshot Tracking
  lastBackupAt?: string;
  autoBackupEnabled?: boolean;
  // CPU Tax & CNSS Settings (ضرائبي CPU)
  cpuSettings?: CpuTaxSettings;
  // Monthly & Yearly Profit Targets + Dynamic Subscriptions % of Sales + Bourse Market Mode & Daily Overhead
  monthlyProfitTarget?: number;
  yearlyProfitTarget?: number;
  subscriptionsSalesPct?: number;
  marketMode?: BourseMarketMode;
  dailyFixedExpenses?: DailyFixedExpenses;
  // Loyalty Points Program (برنامج نقاط الولاء)
  loyaltyEnabled?: boolean;
  loyaltyPointsPer100?: number;
  loyaltyPointValue?: number;
  // Store Branding Logo (base64 Data URL)
  storeLogo?: string;
  logo_url?: string;
  // Website Storefront Custom Profile (Edit Website section)
  websiteImage?: string;
  cover_image_url?: string;
  storeDescription?: string;
  // Google Workspace Drive & Scheduled Gmail Reports
  scheduledReportEnabled?: boolean;
  scheduledReportFrequency?: 'daily' | 'weekly';
  scheduledReportEmail?: string;
  scheduledReportAutoDrive?: boolean;
  lastScheduledReportSentAt?: string;
  driveBackupFolderId?: string;
  driveInvoicesFolderId?: string;
  autoDriveBackupOnShiftClose?: boolean;
  lastAutoDriveBackupAt?: string;
  lastAutoDriveBackupStatus?: 'ok' | 'auth_required' | 'failed';
  lastAutoDriveBackupFileName?: string;
  // Low-Stock Push & Visual Alerts Settings
  enableLowStockPushNotifications?: boolean;
  enableLowStockVisualAlerts?: boolean;
  enableLowStockAudioAlert?: boolean;
  // Anti-Theft & Loss Prevention Alert Settings (تنبيه السرقة وحماية الصندوق والمخزون)
  theftAlertSettings?: TheftAlertSettings;
  // Scale Barcode Config (باركود الميزان الإلكتروني)
  scaleBarcodeConfig?: {
    enabled: boolean;
    weightPrefixes: string[];
    pricePrefixes: string[];
  };
  // Custom Icons & Colors per POS Navigation Tab
  tabCustomizations?: Record<string, { icon?: string; color?: string }>;
  // Focused Cashier Mode (إخفاء الأقسام الإدارية المتقدمة أثناء البيع السريع)
  simpleCashierMode?: boolean;
  // Optional Cloud Backup / Sync Mode (OFF by default — Offline-First 100%)
  cloudSyncEnabled?: boolean;
  cloudinaryCloudName?: string;
  cloudinaryUploadPreset?: string;
  cloudinaryFolder?: string;
  updatedAt?: number;
}

export type TheftAlertCategory =
  | 'cash_discrepancy'
  | 'suspicious_payout'
  | 'suspicious_refund'
  | 'price_tampering'
  | 'stock_shrinkage'
  | 'cart_void'
  | 'manual_panic';

export interface TheftAlertSettings {
  enabled: boolean;
  enableSirenSound: boolean;
  enablePushNotification: boolean;
  requireManagerPinToDismiss: boolean;
  cashShortageThreshold: number;
  suspiciousPayoutThreshold: number;
  suspiciousRefundThreshold: number;
  highDiscountPercentThreshold: number;
  stockShrinkageUnitsThreshold: number;
  cartVoidAmountThreshold: number;
}

export interface TheftAlertItem {
  id: string;
  category: TheftAlertCategory;
  severity: 'critical' | 'high' | 'medium';
  title: string;
  description: string;
  amountAtRisk?: number;
  actorName: string;
  actorRole: UserRole;
  branchName?: string;
  timestamp: string;
  acknowledged: boolean;
  acknowledgedAt?: string;
  acknowledgedBy?: string;
  resolutionNote?: string;
}

export interface LowStockAlertItem {
  productId: string;
  name: string;
  stock: number;
  threshold: number;
  unitType?: string;
  severity: 'out_of_stock' | 'critical' | 'low';
  triggeredAt: string;
}

export type ActivityLogCategory =
  | 'auth_login'
  | 'sale_large'
  | 'inventory_major'
  | 'settings_change'
  | 'credit_ledger'
  | 'system';

export interface ActivityLogItem {
  id: string;
  timestamp: string; // ISO string
  category: ActivityLogCategory;
  title: string;
  description: string;
  actor: string;
  actorRole: UserRole;
  severity?: 'info' | 'warning' | 'success';
  amount?: number;
  metadata?: {
    orderNumber?: string;
    productName?: string;
    quantityChange?: number;
    previousStock?: number;
    newStock?: number;
    details?: string;
  };
}

export type ExpenseCategory =
  | 'rent' // كراء
  | 'electricity' // كهرباء
  | 'transport' // نقل
  | 'merchandise' // شراء بضاعة
  | 'other'; // أخرى

export interface Expense {
  id: string;
  name: string;
  amount: number;
  date: string; // YYYY-MM-DD
  category: ExpenseCategory;
  notes?: string;
  recordedBy?: string;
  branchId?: string;
  createdAt: string;
  updatedAt?: number;
}

// =========================
// Remote Sales & WhatsApp Orders (البيع عن بعد وطلبات واتساب)
// =========================
export interface DeliveryZone {
  id: string;
  name: string;
  fee: number;
  active: boolean;
  estimatedMinutes?: number;
}

export type RemoteOrderStatus = 'new' | 'on_the_way' | 'delivered' | 'rejected';

export interface RemoteOrderItem {
  productId: string;
  productName: string;
  price: number;
  costPrice: number;
  quantity: number;
  total: number;
  image?: string;
}

export interface RemoteOrder {
  id: string;
  orderNumber: string;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  customerAddress?: string;
  deliveryZoneId: string;
  deliveryZoneName: string;
  deliveryFee: number;
  items: RemoteOrderItem[];
  itemsSubtotal: number;
  grandTotal: number;
  status: RemoteOrderStatus;
  notes?: string;
  linkedOrderId?: string;
  linkedOrderNumber?: string;
  source: 'catalog_link' | 'whatsapp_manual' | 'storefront';
  assignedCourierName?: string;
  collectedOnDelivery?: boolean;
  deliveredAt?: string;
}

// =========================
// Supplier Purchase Invoices (فواتير الموردين ومشتريات السلعة)
// =========================
export interface SupplierInvoiceItemSnapshot {
  barcode?: string;
  productName: string;
  quantity: number;
  unitCost: number;
  unitType?: UnitType;
  unitLabel?: string;
}

export interface SupplierInvoice {
  id: string;
  supplierId?: string;
  supplierName: string;
  customerId?: string;
  customerName?: string;
  deliveryPerson?: string; // Metadata only — NEVER saved as product or supplier
  supplierPhone?: string;
  supplierIce?: string;
  supplierAddress?: string;
  supplierCity?: string;
  paymentMethod?: 'cash' | 'cheque' | 'transfer' | 'credit';
  totalHt?: number;
  totalBrut?: number;
  tvaAmount?: number;
  droitTimbre?: number;
  discountAmount?: number;
  invoiceType?: 'official_ice' | 'informal_noir';
  invoiceNumber: string;
  date: string; // YYYY-MM-DD
  dueDate?: string; // YYYY-MM-DD
  totalAmount: number;
  paidAmount: number;
  status: 'unpaid' | 'partial' | 'paid';
  notes?: string;
  itemsCount?: number;
  itemsSummary?: SupplierInvoiceItemSnapshot[];
  scannedViaCamera?: boolean;
  driveFileId?: string;
  driveFileName?: string;
  driveWebViewLink?: string;
  pdfDriveFileId?: string;
  pdfFileName?: string;
  pdfWebViewLink?: string;
  recordedBy?: string;
  createdAt: string;
  updatedAt?: number;
}

export interface SupplierProfile {
  id: string;
  name: string;
  phone?: string;
  ice?: string;
  category?: string;
  address?: string;
  city?: string;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

// =========================
// Normalized Universal Smart Invoice Data Model
// Supplier { id, name }
// Customer { id, name } (reuses Customer interface above)
// Invoice { id, supplierId, customerId, invoiceNumber, date, total }
// InvoiceLine { invoiceId, barcode, productName, qty, unit, price }
// =========================
export type SmartInvoiceUnit = 'كرتونة' | 'حبات' | 'كيلو' | 'لتر';

export interface Supplier {
  id: string;
  name: string;
}

export interface Invoice {
  id: string;
  supplierId: string;
  customerId?: string;
  deliveryPerson?: string; // Metadata only — never saved as product or supplier
  invoiceNumber: string;
  date: string; // YYYY-MM-DD
  total: number;
  createdAt: string;
}

export interface InvoiceLine {
  id: string;
  invoiceId: string;
  barcode: string;
  productName: string;
  qty: number;
  unit: SmartInvoiceUnit;
  price: number; // Unit price WITH VAT (TTC)
  total: number; // qty * price
}

export interface GeminiSmartInvoiceItem {
  barcode: string;
  productName: string;
  qty: number;
  unit: SmartInvoiceUnit;
  priceWithVAT: number;
}

export interface GeminiSmartInvoiceResult {
  supplierName: string;
  customerName: string;
  deliveryPerson: string;
  invoiceNumber: string;
  date: string;
  items: GeminiSmartInvoiceItem[];
}

// =========================
// Moroccan CPU Tax, AMO & CNSS Retirement (ضرائبي CPU)
// =========================
export interface CpuCnssBracket {
  id: string;
  label: string;
  minAnnualTax: number; // الحد الأدنى للضريبة السنوية (د.م)
  maxAnnualTax: number | null; // الحد الأقصى (null = مفتوح)
  monthlyAmo: number; // بريم الصحة الشهري (د.م)
}

export type CpuQuarterId = 'Q1' | 'Q2' | 'Q3' | 'Q4';

export interface CpuQuarterRecord {
  id: string; // e.g. "2026-Q1"
  year: number;
  quarter: CpuQuarterId;
  turnover: number; // رقم المعاملات في التريمستر
  calculatedTax: number; // الضريبة = رقم المعاملات × معامل المهنة% × نسبة الضريبة%
  monthlyAmo: number; // بريم الصحة الشهري
  quarterlyAmo: number; // بريم الصحة للتريمستر (3 أشهر)
  retirementEnabled: boolean; // التقاعد اختياري
  monthlyRetirement: number; // AMO × معامل التقاعد
  quarterlyRetirement: number; // التقاعد للتريمستر (3 أشهر)
  totalDue: number; // الضريبة + AMO للتريمستر + التقاعد للتريمستر
  status: 'unpaid' | 'paid';
  paidAt?: string;
  dueDate: string; // YYYY-MM-DD
  retirementDaysCredited: number; // 90 يوم عند الدفع مع تفعيل التقاعد
  notes?: string;
}

export interface CpuTaxSettings {
  taxRatePct: number; // 10%
  professionCoeffPct: number; // 6%
  retirementCoeff: number; // 1.57
  retirementEnabled: boolean;
  priorAccumulatedDays: number; // أيام CNSS السابقة قبل النظام
  alertDaysBeforeDue: number; // تنبيه قبل 7 أيام من الدفع
  annualPatenteTax?: number; // الرسم المهني السنوي (الباتنتا في السنة - د.م)
  cnssBrackets: CpuCnssBracket[];
}

// =========================
// Physical Inventory Stocktake (جرد المخزون الحقيقي)
// =========================
export interface StocktakeRecordItem {
  productId: string;
  productName: string;
  sku: string;
  unitType: UnitType;
  systemStock: number;
  countedStock: number;
  variance: number; // countedStock - systemStock
  costPrice: number;
  varianceValue: number; // variance * costPrice
  note?: string;
}

export interface StocktakeSessionRecord {
  id: string;
  sessionNumber: string;
  date: string;
  conductedBy: string;
  branchId?: string;
  branchName?: string;
  totalCatalogProducts: number;
  totalCountedItems: number;
  discrepancyItemsCount: number;
  totalShrinkageUnits: number;
  totalShrinkageValue: number;
  totalSurplusUnits: number;
  totalSurplusValue: number;
  netVarianceValue: number;
  totalRealStockCostValue: number;
  totalRealStockRetailValue: number;
  notes?: string;
  items: StocktakeRecordItem[];
}

// =========================
// Real-time Multi-Device Firestore Sync (kadi_pos/store)
// =========================
export interface ConnectedDeviceInfo {
  deviceId: string;
  deviceName: string;
  userAgent: string;
  cashierName: string;
  lastActivity: string;
  lastSyncAt: string;
  lastUpdatedMs: number;
  online: boolean;
}

export interface FirestoreCashState {
  currentShift: Shift;
  shiftsHistory: Shift[];
  emergencySessions: EmergencyOpeningSession[];
  dailyVisitorsByDate?: Record<string, number>;
}

export type FirestoreSyncStatus = 'synced' | 'syncing' | 'offline' | 'auth_required' | 'error';

export interface FirestoreSyncState {
  enabled: boolean;
  status: FirestoreSyncStatus;
  deviceId: string;
  deviceName: string;
  isSignedIn: boolean;
  isAnonymous: boolean;
  userEmail: string | null;
  userDisplayName: string | null;
  isOwner: boolean;
  ownerEmail: string | null;
  allowedEmails: string[];
  lastUpdated: number | null;
  updatedBy: string | null;
  devices: ConnectedDeviceInfo[];
  activeDevicesCount: number;
  hasPendingLocalChanges: boolean;
  fromCache: boolean;
  hasPendingWrites: boolean;
  lastSyncedAtIso: string | null;
  storeExistsInCloud: boolean;
  storeDocId: string;
  customStoreDocId: string | null;
  lastError: string | null;
  googleRedirectFailed: boolean;
  googleRedirectError: string | null;
}

// =========================
// Damaged & Exchanged Goods Ledger (السلعة التالفة والمبدلة - سجل غير قابل للحذف)
// =========================
export type DamageReasonCode =
  | 'expired'
  | 'broken_torn'
  | 'spoiled_humidity'
  | 'transport_supplier'
  | 'pest_contamination'
  | 'other';

export type DamageCaseExchangeStatus =
  | 'pending'
  | 'partial'
  | 'full'
  | 'surplus'
  | 'reversed';

export type DamageNetOutcomeType = 'loss' | 'break_even' | 'profit';

export interface DamagedGoodsRecord {
  id: string;
  referenceCode: string;
  productId: string;
  productName: string;
  sku: string;
  barcode: string;
  unitType: UnitType;
  quantity: number;
  unitCostAtDamage: number;
  totalLossValue: number;
  reasonCode: DamageReasonCode;
  reasonLabel: string;
  damageDate: string; // YYYY-MM-DD
  previousStock: number;
  newStock: number;
  actor: string;
  branchId?: string;
  branchName?: string;
  notes?: string;
  createdAt: string; // ISO string
  updatedAt: number; // epoch ms
}

export interface DamageReversalRecord {
  id: string;
  damageRecordId: string;
  damageReferenceCode?: string;
  productId: string;
  productName: string;
  quantity: number;
  unitCostAtDamage: number;
  reversedLossValue: number;
  reason: string;
  reversalDate: string; // YYYY-MM-DD
  previousStock: number;
  newStock: number;
  actor: string;
  notes?: string;
  createdAt: string; // ISO string
  updatedAt: number;
}

export interface DamageExchangeRecord {
  id: string;
  damageRecordId: string;
  damageReferenceCode?: string;
  originalProductId: string;
  originalProductName: string;
  replacementProductId: string;
  replacementProductName: string;
  replacementSku: string;
  replacementUnitType: UnitType;
  isDifferentProduct: boolean;
  quantity: number;
  unitPrice: number;
  totalValue: number;
  supplierOrSource: string;
  entryDate: string; // YYYY-MM-DD
  previousStock: number;
  newStock: number;
  actor: string;
  notes?: string;
  createdAt: string; // ISO string
  updatedAt: number;
}

export interface DamageAlertConfig {
  minRepeatCount: number;
  maxStockPercent: number;
}

