import React, { useEffect, useMemo, useState } from 'react';
import { usePos } from '../../context/PosContext';
import { formatConnectedAccountName } from '../../utils/firestoreSync';
import { getT } from '../../utils/translations';
import { AppPalette, CurrencyCode, ThemeMode, TheftAlertSettings, UserRole } from '../../types';
import { DEFAULT_THEFT_ALERT_SETTINGS } from '../../data/initialData';
import { playSound } from '../../utils/audio';
import {
  Settings,
  Store,
  FileText,
  Volume2,
  VolumeX,
  Globe,
  Download,
  Upload,
  RefreshCw,
  Check,
  AlertTriangle,
  Printer,
  Lock,
  Shield,
  Bluetooth,
  FileSpreadsheet,
  Sun,
  Moon,
  Users,
  Plus,
  Trash2,
  UserCheck,
  Sparkles,
  KeyRound,
  Scale,
  Coins,
  Edit3,
  Landmark,
  RotateCcw,
  ShieldCheck,
  Clock,
  Palette,
  Copy,
  ImagePlus,
  BellRing,
  ShieldAlert,
  Siren,
  QrCode,
  ExternalLink,
  Gift,
  Wifi,
  WifiOff,
  SlidersHorizontal,
  PackageCheck,
  Database,
  MessageCircle,
  Loader2,
  Save,
  X
} from 'lucide-react';
import { OFFICIAL_APP_URL, buildQrImageUrl, openExternalLinkSafely } from '../../utils/remoteCatalog';
import {
  buildWhatsAppCatalogUrl,
  normalizeWhatsAppCatalogPhone,
  prepareWhatsAppCatalogPhoneForSave
} from '../../utils/whatsappCatalog';
import {
  compressImageFile,
  detectImageFormatLabel,
  formatImageTypeLabelMessage,
  SAFE_RASTER_IMAGE_ACCEPT
} from '../../utils/imageUtils';
import { saveOrShareFileToDevice } from '../../utils/fileExport';
import { PWAInstallButton } from '../pwa/PWAInstallButton';
import { BluetoothScannerModal } from '../scanner/BluetoothScannerModal';
import { BluetoothPrinterModal } from '../printer/BluetoothPrinterModal';
import { bluetoothPrinter, BluetoothPrinterState } from '../../utils/bluetoothPrinter';
import { ImportProductsModal } from '../inventory/ImportProductsModal';
import { BranchManagementSection } from './BranchManagementSection';
import { ActivityLogSection } from './ActivityLogSection';
import { GoogleWorkspaceSyncSection } from './GoogleWorkspaceSyncSection';
import { DailySalesEmailPdfCard } from './DailySalesEmailPdfCard';
import { TabCustomizationSection } from './TabCustomizationSection';
import { ConnectedDevicesSection } from './ConnectedDevicesSection';
import { CloudinarySettingsCard } from './CloudinarySettingsCard';
import { FacebookPageSettingsCard } from './FacebookPageSettingsCard';
import { ClearAllInvoicesModal } from '../orders/ClearAllInvoicesModal';
import { InvoicesTrashModal } from '../orders/InvoicesTrashModal';
import { checkPinRateLimit } from '../../utils/pinSecurity';
import { verifyPinWithRateLimit } from '../../utils/backendSecurityClient';
import { formatLockoutDuration, isValidNewPinFormat } from '../../utils/pinRecovery';
import { recordAuditEvent } from '../../utils/auditLog';
import { HijriHawlCard } from './HijriHawlCard';
import { AiAssistantThemeSettingsCard } from './AiAssistantThemeSettingsCard';
import {
  AI_ASSISTANT_THEME_EVENT,
  AI_ASSISTANT_THEMES,
  loadAiAssistantThemePrefs,
  OPEN_AI_THEME_SETTINGS_EVENT,
  resolveEffectiveAiThemeId
} from '../../utils/aiAssistantTheme';
import {
  pushStoreSettingsToSupabase,
  pushZakatNisabToSupabase,
  isSupabaseEnabled,
  setSupabaseEnabled,
  getPendingSyncStats,
  getPendingSyncInspectionList,
  comparePendingItemsWithSupabaseReadOnly,
  discardPendingSyncItem,
  discardPendingSyncIds,
  discardAllPendingSyncItems,
  getSupabaseLastSyncedAt,
  fetchSupabaseProductCountsAudit,
  type PendingSyncComparisonResult,
  type PendingSyncInspectionEntry,
  type SupabaseProductCountsAudit
} from '../../utils/supabaseSync';
import {
  isCloudflareEnabled,
  setCloudflareEnabled,
  getCloudflarePendingStats,
  getCloudflareUsageSummary,
  flushCloudflarePendingQueue,
  CLOUDFLARE_ENABLED_CHANGED_EVENT,
  CLOUDFLARE_STATE_CHANGED_EVENT
} from '../../utils/cloudflareSyncControl';
import { testSingleProductDualSync } from '../../utils/dualCloudSync';
import {
  getAppImageFilesystemStats,
  downloadAllImagesOffline,
  type AppImageFilesystemStats,
  type OfflineImageDownloadProgress
} from '../../utils/capacitorProductImageFilesystem';
import {
  getOfflineCatalogStorageStats,
  type OfflineCatalogStorageStats
} from '../../utils/capacitorOfflineCatalogStorage';
import type { SupabaseReadOnlyDownloadProgress } from '../../utils/cloudRecovery';
import { formatCompactBytes } from '../../utils/imageUtils';
import {
  getLiveSqliteTableCountsReport,
  loadSavedSqliteMigrationReport,
  readSqliteProductAudit,
  runOneTimeIndexedDbToSqliteMigration,
  type SqliteMigrationReport,
  type SqliteProductAudit
} from '../../utils/sqliteDb';
import {
  loadAllProductsFromProductsDB,
  loadDeletedProductSnapshotsFromKadiDB
} from '../../utils/productsDb';
import { loadDeletedProductTombstones } from '../../utils/firestoreSync';
import {
  HubGroup,
  HubSectionCard,
  StickyPageHeader,
  useScrollRestore
} from '../ui/UnifiedLayout';
import { getSavedViewState, setSavedViewState } from '../../utils/viewStateMemory';

type SettingsPageId =
  | 'hub'
  | 'store'
  | 'currency_tax'
  | 'theme_palettes'
  | 'tabs_pwa'
  | 'printer'
  | 'scanner_scale'
  | 'users'
  | 'branches_logs'
  | 'zakat'
  | 'cpu_remote'
  | 'reports_drive'
  | 'devices'
  | 'backup'
  | 'danger';

export const SettingsView: React.FC = () => {
  const {
    settings,
    updateSettings,
    resetToDemoData,
    exportDatabaseJson,
    restoreCompleteBackupFile,
    restoreFromFirestoreReadOnly,
    restoreProductsFromSupabaseReadOnly,
    downloadAllCatalogDataOffline,
    buildFullBackupObject,
    buildCompleteUnifiedBackupObject,
    exportImagesBackupJson,
    importImagesBackupJson,
    exportUnifiedCatalogHtmlFile,
    importUnifiedCatalogFile,
    exportCompleteAllInOneBackupFile,
    localSnapshotAt,
    saveLocalSnapshot,
    restoreLocalSnapshot,
    products,
    categories,
    orders,
    creditTransactions,
    supplierInvoices,
    remoteOrders,
    invoicesTrashState,
    language,
    users,
    addUser,
    updateUser,
    deleteUser,
    zakatSummary,
    cpuSettings,
    updateCpuSettings,
    allPalettes,
    activePalette,
    selectPalette,
    createCustomPalette,
    updateCustomPalette,
    deleteCustomPalette,
    notificationPermission,
    requestNotificationPermission,
    triggerTestStockAlert,
    triggerTestTheftAlert,
    unresolvedTheftAlerts,
    currentUser,
    verifyManagerPin,
    updateManagerPinHash,
    isDefaultManagerPinActive,
    verifyUserPin,
    verifyMahalPin,
    updateMahalPin,
    cloudSyncState,
    supabaseSyncState,
    syncSupabaseNow,
    isOnline
  } = usePos();

  const t = getT(language);
  const isAr = language === 'ar';
  const isFr = language === 'fr';

  const [settingsSubTab, setSettingsSubTab] = useState<'all' | 'devices'>(() => {
    try {
      if (sessionStorage.getItem('kadi_settings_subtab') === 'devices') {
        sessionStorage.removeItem('kadi_settings_subtab');
        return 'devices';
      }
    } catch {
      // ignore
    }
    return 'all';
  });

  const [settingsPage, setSettingsPageState] = useState<SettingsPageId>(() => {
    try {
      if (sessionStorage.getItem('kadi_open_ai_theme_settings') === '1') {
        sessionStorage.removeItem('kadi_open_ai_theme_settings');
        return 'theme_palettes';
      }
      if (sessionStorage.getItem('kadi_settings_subtab') === 'devices') {
        return 'devices';
      }
      const requestedPage = sessionStorage.getItem('kadi_settings_open_page');
      if (requestedPage === 'store') {
        sessionStorage.removeItem('kadi_settings_open_page');
        return 'store';
      }
    } catch {
      // ignore
    }
    return getSavedViewState<SettingsPageId>('settings_active_page', 'hub');
  });

  const [aiThemeLabel, setAiThemeLabel] = useState<string>(() => {
    const prefs = loadAiAssistantThemePrefs();
    return AI_ASSISTANT_THEMES[resolveEffectiveAiThemeId(prefs)].nameAr;
  });

  const setSettingsPage = (next: SettingsPageId) => {
    setSettingsPageState(next);
    setSavedViewState('settings_active_page', next);
    setSettingsSubTab(next === 'devices' ? 'devices' : 'all');
  };

  const settingsScroll = useScrollRestore(
    `settings_scroll_${settingsPage}`,
    settingsPage
  );

  useEffect(() => {
    const handleOpenDevices = () => {
      setSettingsPage('devices');
      try {
        sessionStorage.removeItem('kadi_settings_subtab');
      } catch {
        // ignore
      }
    };
    const handleOpenAiThemeSettings = () => {
      setSettingsPage('theme_palettes');
      try {
        sessionStorage.removeItem('kadi_open_ai_theme_settings');
      } catch {
        // ignore
      }
    };
    const handleOpenStoreWhatsappSettings = () => {
      setSettingsPage('store');
      setIsEditingWaCatalogPhone(true);
      try {
        sessionStorage.removeItem('kadi_settings_open_page');
      } catch {
        // ignore
      }
    };
    const handleAiThemeChanged = () => {
      const prefs = loadAiAssistantThemePrefs();
      setAiThemeLabel(AI_ASSISTANT_THEMES[resolveEffectiveAiThemeId(prefs)].nameAr);
    };
    window.addEventListener('kadi:open-connected-devices', handleOpenDevices);
    window.addEventListener(OPEN_AI_THEME_SETTINGS_EVENT, handleOpenAiThemeSettings);
    window.addEventListener('kadi:open-store-whatsapp-settings', handleOpenStoreWhatsappSettings);
    window.addEventListener(AI_ASSISTANT_THEME_EVENT, handleAiThemeChanged);
    return () => {
      window.removeEventListener('kadi:open-connected-devices', handleOpenDevices);
      window.removeEventListener(OPEN_AI_THEME_SETTINGS_EVENT, handleOpenAiThemeSettings);
      window.removeEventListener('kadi:open-store-whatsapp-settings', handleOpenStoreWhatsappSettings);
      window.removeEventListener(AI_ASSISTANT_THEME_EVENT, handleAiThemeChanged);
    };
  }, []);

  const [savedToast, setSavedToast] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [isExportingAllInOne, setIsExportingAllInOne] = useState(false);
  const [isExportingJson, setIsExportingJson] = useState(false);
  const [isRestoringBackup, setIsRestoringBackup] = useState(false);
  const [isRecoveringFirestore, setIsRecoveringFirestore] = useState(false);
  const [isRecoveringSupabase, setIsRecoveringSupabase] = useState(false);
  const [restoredTick, setRestoredTick] = useState(0);
  const [mahalPin, setMahalPin] = useState<string>(() => {
    try {
      return localStorage.getItem('pin_mahal') || '1234';
    } catch {
      return '1234';
    }
  });
  const [restorePinModalStep, setRestorePinModalStep] = useState<'closed' | 'pin' | 'confirm'>('closed');
  const [isRestoreButtonUnlocked, setIsRestoreButtonUnlocked] = useState(false);
  const [snapshotPinInput, setSnapshotPinInput] = useState('');
  const [snapshotPinError, setSnapshotPinError] = useState<string | null>(null);
  const [showChangeMahalPinModal, setShowChangeMahalPinModal] = useState(false);
  const [currentMahalPinInput, setCurrentMahalPinInput] = useState('');
  const [newMahalPinInput, setNewMahalPinInput] = useState('');
  const [newMahalPinError, setNewMahalPinError] = useState<string | null>(null);
  const [mahalPinSuccessMsg, setMahalPinSuccessMsg] = useState<string | null>(null);
  const [showBluetoothModal, setShowBluetoothModal] = useState(false);
  const [showBluetoothPrinterModal, setShowBluetoothPrinterModal] = useState(false);
  const [btPrinterState, setBtPrinterState] = useState<BluetoothPrinterState>(() =>
    bluetoothPrinter.getState()
  );
  const [printerToast, setPrinterToast] = useState<string | null>(null);
  const [showImportProductsModal, setShowImportProductsModal] = useState(false);
  const [showClearAllInvoicesModal, setShowClearAllInvoicesModal] = useState(false);
  const [showInvoicesTrashModal, setShowInvoicesTrashModal] = useState(false);

  // Data Base Backups PIN-locked modal state
  const [dbBackupsModalStep, setDbBackupsModalStep] = useState<'closed' | 'pin' | 'unlocked'>('closed');
  const [dbBackupsPinInput, setDbBackupsPinInput] = useState('');
  const [dbBackupsPinError, setDbBackupsPinError] = useState<string | null>(null);

  const [supabaseEnabled, setSupabaseEnabledState] = useState<boolean>(() => isSupabaseEnabled());
  const [pendingSyncStats, setPendingSyncStats] = useState(() => getPendingSyncStats());
  const [pendingInspectionList, setPendingInspectionList] = useState<PendingSyncInspectionEntry[]>(() =>
    getPendingSyncInspectionList(products)
  );
  const [pendingComparisons, setPendingComparisons] = useState<
    Record<string, PendingSyncComparisonResult>
  >({});
  const [isComparingPending, setIsComparingPending] = useState(false);
  const [pendingCompareError, setPendingCompareError] = useState<string | null>(null);
  const [cloudflareEnabled, setCloudflareEnabledState] = useState<boolean>(() => isCloudflareEnabled());
  const [cfPendingStats, setCfPendingStats] = useState(() => getCloudflarePendingStats());
  const [cfUsageSummary, setCfUsageSummary] = useState(() => getCloudflareUsageSummary());
  const [isTestingSingleDual, setIsTestingSingleDual] = useState(false);
  const [singleDualTestResult, setSingleDualTestResult] = useState<{
    ok: boolean;
    summary: string;
  } | null>(null);
  const [apkImageStats, setApkImageStats] = useState<AppImageFilesystemStats | null>(null);
  const [isDownloadingAllImages, setIsDownloadingAllImages] = useState(false);
  const [imageDownloadProgress, setImageDownloadProgress] = useState<OfflineImageDownloadProgress | null>(null);
  const [offlineCatalogStats, setOfflineCatalogStats] = useState<OfflineCatalogStorageStats | null>(null);
  const [isDownloadingAllCatalogData, setIsDownloadingAllCatalogData] = useState(false);
  const [catalogDownloadProgress, setCatalogDownloadProgress] =
    useState<SupabaseReadOnlyDownloadProgress | null>(null);
  const [catalogDownloadError, setCatalogDownloadError] = useState<string | null>(null);
  const [catalogDownloadResult, setCatalogDownloadResult] = useState<{
    totalProducts: number;
    totalCategories: number;
    formattedSize: string;
    addedCount: number;
    updatedCount: number;
  } | null>(null);
  const [sqliteReport, setSqliteReport] = useState<SqliteMigrationReport | null>(() =>
    loadSavedSqliteMigrationReport()
  );
  const [isRefreshingSqliteReport, setIsRefreshingSqliteReport] = useState(false);
  const [localCatalogAudit, setLocalCatalogAudit] = useState<{
    idbActiveCount: number;
    sqliteAudit: SqliteProductAudit | null;
    localDeletedCount: number;
    localDeletedNames: Array<{ id: string; name: string }>;
  } | null>(null);
  const [supabaseCountsAudit, setSupabaseCountsAudit] = useState<SupabaseProductCountsAudit | null>(null);
  const [isCheckingSupabaseAudit, setIsCheckingSupabaseAudit] = useState(false);

  const refreshLocalCatalogAudit = async () => {
    try {
      const [idbProds, sqliteAudit, kadiSnaps] = await Promise.all([
        loadAllProductsFromProductsDB().catch(() => null),
        readSqliteProductAudit().catch(() => null),
        loadDeletedProductSnapshotsFromKadiDB().catch(
          (): Record<string, { id?: string; name?: string }> => ({})
        )
      ]);
      const lsTombstones = loadDeletedProductTombstones();
      const deletedMap = new Map<string, string>();
      for (const [id, ts] of Object.entries(lsTombstones.byId || {})) {
        if (ts > 0) deletedMap.set(id, id);
      }
      for (const [id, snap] of Object.entries(kadiSnaps || {})) {
        if (snap && snap.id) {
          deletedMap.set(id, snap.name || id);
        }
      }
      if (sqliteAudit?.deletedNames) {
        for (const entry of sqliteAudit.deletedNames) {
          if (entry.id) deletedMap.set(entry.id, entry.name || entry.id);
        }
      }
      setLocalCatalogAudit({
        idbActiveCount: Array.isArray(idbProds) ? idbProds.length : (products || []).length,
        sqliteAudit,
        localDeletedCount: deletedMap.size,
        localDeletedNames: Array.from(deletedMap.entries()).map(([id, name]) => ({ id, name }))
      });
    } catch {
      // ignore audit failure
    }
  };

  useEffect(() => {
    void getAppImageFilesystemStats().then(setApkImageStats);
    void getLiveSqliteTableCountsReport().then((rep) => {
      if (rep) setSqliteReport(rep);
    });
    void refreshLocalCatalogAudit();
    setPendingSyncStats(getPendingSyncStats());
    setPendingInspectionList(getPendingSyncInspectionList(products));
    setCfPendingStats(getCloudflarePendingStats());
    setCfUsageSummary(getCloudflareUsageSummary());
    const refreshPendingState = () => {
      setPendingSyncStats(getPendingSyncStats());
      setPendingInspectionList(getPendingSyncInspectionList(products));
    };
    const onEnabledChange = (e: Event) => {
      const custom = e as CustomEvent<{ enabled: boolean }>;
      if (typeof custom.detail?.enabled === 'boolean') {
        setSupabaseEnabledState(custom.detail.enabled);
      }
      refreshPendingState();
    };
    const onCloudflareChanged = () => {
      setCloudflareEnabledState(isCloudflareEnabled());
      setCfPendingStats(getCloudflarePendingStats());
      setCfUsageSummary(getCloudflareUsageSummary());
    };
    const onCatalogUpdated = () => {
      void getOfflineCatalogStorageStats(products, categories).then(setOfflineCatalogStats);
      refreshPendingState();
    };
    window.addEventListener('kadi:supabase-enabled-changed', onEnabledChange);
    window.addEventListener('kadi:pending-sync-changed', refreshPendingState);
    window.addEventListener(CLOUDFLARE_ENABLED_CHANGED_EVENT, onCloudflareChanged);
    window.addEventListener(CLOUDFLARE_STATE_CHANGED_EVENT, onCloudflareChanged);
    window.addEventListener('kadi:offline-catalog-updated', onCatalogUpdated);
    const interval = window.setInterval(() => {
      refreshPendingState();
      setCfPendingStats(getCloudflarePendingStats());
      setCfUsageSummary(getCloudflareUsageSummary());
    }, 4000);
    return () => {
      window.removeEventListener('kadi:supabase-enabled-changed', onEnabledChange);
      window.removeEventListener('kadi:pending-sync-changed', refreshPendingState);
      window.removeEventListener(CLOUDFLARE_ENABLED_CHANGED_EVENT, onCloudflareChanged);
      window.removeEventListener(CLOUDFLARE_STATE_CHANGED_EVENT, onCloudflareChanged);
      window.removeEventListener('kadi:offline-catalog-updated', onCatalogUpdated);
      window.clearInterval(interval);
    };
  }, [products]);

  // Reactive real DB stats update whenever a product or category is added/edited/deleted
  useEffect(() => {
    let active = true;
    void getOfflineCatalogStorageStats(products, categories).then((stats) => {
      if (active) setOfflineCatalogStats(stats);
    });
    return () => {
      active = false;
    };
  }, [products, categories, sqliteReport]);

  useEffect(() => {
    return bluetoothPrinter.subscribe(setBtPrinterState);
  }, []);

  // Local form state
  const [storeName, setStoreName] = useState(settings.storeName);
  const [storeLogo, setStoreLogo] = useState<string | undefined>(settings.storeLogo);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [taxNumber, setTaxNumber] = useState(settings.taxNumber);
  const [commercialRegistration, setCommercialRegistration] = useState(settings.commercialRegistration);
  const [phone, setPhone] = useState(settings.phone);
  const [whatsappCatalogPhone, setWhatsappCatalogPhone] = useState(
    settings.whatsappCatalogPhone || ''
  );
  const [isEditingWaCatalogPhone, setIsEditingWaCatalogPhone] = useState<boolean>(
    () => !String(settings.whatsappCatalogPhone || '').trim()
  );
  const [isSavingWaCatalogPhone, setIsSavingWaCatalogPhone] = useState(false);
  const [waCatalogSyncNote, setWaCatalogSyncNote] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [address, setAddress] = useState(settings.address);
  const [publicAppUrl, setPublicAppUrl] = useState(() => {
    const raw = settings.publicAppUrl?.trim() || '';
    return raw && !raw.includes('kadi-pos-r433') ? raw : OFFICIAL_APP_URL;
  });
  const [showJsonTransferModal, setShowJsonTransferModal] = useState(false);
  const [jsonTransferMode, setJsonTransferMode] = useState<'copy' | 'paste'>('paste');
  const [jsonTransferText, setJsonTransferText] = useState('');
  const [copiedJsonTransfer, setCopiedJsonTransfer] = useState(false);
  const [copiedStoreQr, setCopiedStoreQr] = useState(false);
  const [currency, setCurrency] = useState<CurrencyCode>(settings.currency);
  const [currencySymbol, setCurrencySymbol] = useState(settings.currencySymbol);

  const latestMovementsSummary = useMemo(() => {
    const formatTs = (ts: number | string) => {
      try {
        return new Date(ts).toLocaleString(isAr ? 'ar-MA' : 'fr-FR', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit'
        });
      } catch {
        return new Date(ts).toISOString();
      }
    };

    const parseTime = (raw: unknown): number => {
      if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
      if (typeof raw === 'string' && raw.trim()) {
        const parsed = Date.parse(raw);
        if (Number.isFinite(parsed)) return parsed;
      }
      return 0;
    };

    let lastSale: { ts: number; label: string } | null = null;
    for (const o of orders || []) {
      const ts = Math.max(parseTime(o.updatedAt), parseTime(o.date));
      if (ts > (lastSale?.ts ?? 0)) {
        lastSale = {
          ts,
          label: `${o.orderNumber || o.id} · ${Number(o.grandTotal || 0).toFixed(2)} ${currencySymbol}`
        };
      }
    }

    let lastPurchase: { ts: number; label: string } | null = null;
    for (const inv of supplierInvoices || []) {
      const ts = Math.max(parseTime(inv.updatedAt), parseTime(inv.createdAt), parseTime(inv.date));
      if (ts > (lastPurchase?.ts ?? 0)) {
        lastPurchase = {
          ts,
          label: `${inv.supplierName || 'مورد'} · ${inv.invoiceNumber || inv.id} · ${Number(inv.totalAmount || 0).toFixed(2)} ${currencySymbol}`
        };
      }
    }

    let lastProduct: { ts: number; label: string; kind: 'إضافة' | 'تعديل' } | null = null;
    for (const p of products || []) {
      const ts = parseTime(p.updatedAt);
      if (ts > (lastProduct?.ts ?? 0)) {
        lastProduct = {
          ts,
          kind: 'تعديل',
          label: `${p.name} · ${Number(p.price || 0).toFixed(2)} ${currencySymbol} (${p.stock})`
        };
      }
    }

    let lastCredit: { ts: number; label: string } | null = null;
    for (const tx of creditTransactions || []) {
      const ts = Math.max(parseTime(tx.updatedAt), parseTime(tx.date));
      if (ts > (lastCredit?.ts ?? 0)) {
        const kindLabel = tx.type === 'payment' ? 'دفعة' : 'دين';
        lastCredit = {
          ts,
          label: `${tx.customerName || 'زبون'} (${kindLabel}) · ${Number(tx.amount || 0).toFixed(2)} ${currencySymbol}`
        };
      }
    }

    const candidates: Array<{ ts: number; kindAr: string; detail: string }> = [];
    if (lastSale) candidates.push({ ts: lastSale.ts, kindAr: 'بيع', detail: lastSale.label });
    if (lastPurchase) candidates.push({ ts: lastPurchase.ts, kindAr: 'شراء', detail: lastPurchase.label });
    if (lastProduct) candidates.push({ ts: lastProduct.ts, kindAr: lastProduct.kind, detail: lastProduct.label });
    if (lastCredit) candidates.push({ ts: lastCredit.ts, kindAr: 'كريدي', detail: lastCredit.label });

    candidates.sort((a, b) => b.ts - a.ts);
    const overall = candidates[0] || null;
    const overallHeadline = overall
      ? `آخر حركة: ${formatTs(overall.ts)} - ${overall.kindAr}`
      : localSnapshotAt
      ? `آخر حركة: ${formatTs(localSnapshotAt)} - نقطة حفظ`
      : 'آخر حركة: لا توجد حركات مسجلة بعد';

    return {
      formatTs,
      lastSale,
      lastPurchase,
      lastProduct,
      lastCredit,
      overall,
      overallHeadline
    };
  }, [orders, supplierInvoices, products, creditTransactions, currencySymbol, isAr, localSnapshotAt]);
  const [taxRate, setTaxRate] = useState(settings.taxRate);
  const [loyaltyEnabled, setLoyaltyEnabled] = useState<boolean>(settings.loyaltyEnabled ?? true);
  const [loyaltyPointsPer100, setLoyaltyPointsPer100] = useState<number>(settings.loyaltyPointsPer100 ?? 10);
  const [loyaltyPointValue, setLoyaltyPointValue] = useState<number>(settings.loyaltyPointValue ?? 1);
  const [receiptHeaderMsg, setReceiptHeaderMsg] = useState(
    settings.receiptHeaderMsg ?? 'أهلاً وسهلاً بكم! نتمنى لكم تسوقاً سعيداً ومباركاً.'
  );
  const [showReceiptHeaderMsg, setShowReceiptHeaderMsg] = useState<boolean>(
    settings.showReceiptHeaderMsg ?? true
  );
  const [receiptFooterMsg, setReceiptFooterMsg] = useState(settings.receiptFooterMsg);
  const [showReceiptFooterMsg, setShowReceiptFooterMsg] = useState<boolean>(
    settings.showReceiptFooterMsg ?? true
  );
  const [showSimplifiedTaxInvoiceLabel, setShowSimplifiedTaxInvoiceLabel] = useState<boolean>(
    settings.showSimplifiedTaxInvoiceLabel ?? false
  );
  const [showTaxOnInvoice, setShowTaxOnInvoice] = useState<boolean>(
    settings.showTaxOnInvoice ?? false
  );
  const [enableSoundEffects, setEnableSoundEffects] = useState(settings.enableSoundEffects);
  const [enableLowStockPushNotifications, setEnableLowStockPushNotifications] = useState(
    settings.enableLowStockPushNotifications ?? true
  );
  const [enableLowStockVisualAlerts, setEnableLowStockVisualAlerts] = useState(
    settings.enableLowStockVisualAlerts ?? true
  );
  const [enableLowStockAudioAlert, setEnableLowStockAudioAlert] = useState(
    settings.enableLowStockAudioAlert ?? true
  );
  const [theftSettings, setTheftSettings] = useState<TheftAlertSettings>(() => ({
    ...DEFAULT_THEFT_ALERT_SETTINGS,
    ...(settings.theftAlertSettings || {})
  }));
  const [selectedLang, setSelectedLang] = useState(settings.language);

  // Theme & Auto Switching Settings
  const [themeMode, setThemeMode] = useState<ThemeMode>(settings.themeMode || 'auto_system');

  // RBAC & PIN Protection Settings
  const [protectInventoryWithPin, setProtectInventoryWithPin] = useState<boolean>(
    settings.protectInventoryWithPin ?? false
  );
  const [protectSettingsWithPin, setProtectSettingsWithPin] = useState<boolean>(
    settings.protectSettingsWithPin ?? false
  );
  const [requirePinForRestoreDefaults, setRequirePinForRestoreDefaults] = useState<boolean>(
    settings.requirePinForRestoreDefaults ?? false
  );
  const [allowCashierRestoreDefaults, setAllowCashierRestoreDefaults] = useState<boolean>(
    settings.allowCashierRestoreDefaults ?? false
  );
  const [showRestoreDefaultsModal, setShowRestoreDefaultsModal] = useState(false);
  const [restorePinInput, setRestorePinInput] = useState('');
  const [restorePermissionError, setRestorePermissionError] = useState<string | null>(null);
  const [showChangeManagerPinForm, setShowChangeManagerPinForm] = useState(false);
  const [oldManagerPinInput, setOldManagerPinInput] = useState('');
  const [newManagerPinInput, setNewManagerPinInput] = useState('');
  const [confirmNewManagerPinInput, setConfirmNewManagerPinInput] = useState('');
  const [managerPinChangeError, setManagerPinChangeError] = useState<string | null>(null);
  const [managerPinChangeSuccess, setManagerPinChangeSuccess] = useState<string | null>(null);
  const [isChangingManagerPin, setIsChangingManagerPin] = useState(false);
  const [managerPinLockSeconds, setManagerPinLockSeconds] = useState(0);

  // Sync controlled SettingsView form fields after restoring a backup
  useEffect(() => {
    if (restoredTick === 0) return;
    setStoreName(settings.storeName);
    setStoreLogo(settings.storeLogo);
    setTaxNumber(settings.taxNumber);
    setCommercialRegistration(settings.commercialRegistration);
    setPhone(settings.phone);
    setAddress(settings.address);
    const rawUrl = settings.publicAppUrl?.trim() || '';
    setPublicAppUrl(rawUrl && !rawUrl.includes('kadi-pos-r433') ? rawUrl : OFFICIAL_APP_URL);
    setCurrency(settings.currency);
    setCurrencySymbol(settings.currencySymbol);
    setTaxRate(settings.taxRate);
    setLoyaltyEnabled(settings.loyaltyEnabled ?? true);
    setLoyaltyPointsPer100(settings.loyaltyPointsPer100 ?? 10);
    setLoyaltyPointValue(settings.loyaltyPointValue ?? 1);
    setReceiptHeaderMsg(
      settings.receiptHeaderMsg ?? 'أهلاً وسهلاً بكم! نتمنى لكم تسوقاً سعيداً ومباركاً.'
    );
    setShowReceiptHeaderMsg(settings.showReceiptHeaderMsg ?? true);
    setReceiptFooterMsg(settings.receiptFooterMsg);
    setShowReceiptFooterMsg(settings.showReceiptFooterMsg ?? true);
    setShowSimplifiedTaxInvoiceLabel(settings.showSimplifiedTaxInvoiceLabel ?? false);
    setShowTaxOnInvoice(settings.showTaxOnInvoice ?? false);
    setEnableSoundEffects(settings.enableSoundEffects);
    setEnableLowStockPushNotifications(settings.enableLowStockPushNotifications ?? true);
    setEnableLowStockVisualAlerts(settings.enableLowStockVisualAlerts ?? true);
    setEnableLowStockAudioAlert(settings.enableLowStockAudioAlert ?? true);
    setTheftSettings({
      ...DEFAULT_THEFT_ALERT_SETTINGS,
      ...(settings.theftAlertSettings || {})
    });
    setSelectedLang(settings.language);
    setThemeMode(settings.themeMode || 'auto_system');
    setProtectInventoryWithPin(settings.protectInventoryWithPin ?? false);
    setProtectSettingsWithPin(settings.protectSettingsWithPin ?? false);
    setRequirePinForRestoreDefaults(settings.requirePinForRestoreDefaults ?? false);
    setAllowCashierRestoreDefaults(settings.allowCashierRestoreDefaults ?? false);
    try {
      setMahalPin(localStorage.getItem('pin_mahal') || '1234');
    } catch {
      // ignore
    }
  }, [restoredTick, settings]);

  // New User Form State
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newUserRole, setNewUserRole] = useState<UserRole>('cashier');
  const [newUserPin, setNewUserPin] = useState('0000');
  const [newUserAvatar, setNewUserAvatar] = useState('M');

  // Edit Existing User Inline State
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editUserName, setEditUserName] = useState('');
  const [editUserRole, setEditUserRole] = useState<UserRole>('cashier');
  const [editUserPin, setEditUserPin] = useState('');
  const [editUserAvatar, setEditUserAvatar] = useState('U');

  // Palette Studio State (إنشاء وتعديل لوحات الألوان)
  const [showPaletteCreator, setShowPaletteCreator] = useState(false);
  const [editingPaletteId, setEditingPaletteId] = useState<string | null>(null);
  const [palName, setPalName] = useState('');
  const [palPrimary, setPalPrimary] = useState('#2563eb');
  const [palAccent, setPalAccent] = useState('#38bdf8');
  const [palDarkBg, setPalDarkBg] = useState('#04070f');
  const [palDarkCard, setPalDarkCard] = useState('#0a1120');
  const [palPreferredMode, setPalPreferredMode] = useState<'keep' | 'dark' | 'light'>('keep');
  const [paletteToast, setPaletteToast] = useState<string | null>(null);

  const openNewPaletteCreator = (template?: AppPalette) => {
    setEditingPaletteId(null);
    setPalName(
      template
        ? `${isAr ? 'نسخة من' : 'Copy of'} ${isAr ? template.name : template.nameEn || template.name}`
        : isAr
        ? 'باليت متجري الخاصة'
        : 'My Store Palette'
    );
    setPalPrimary(template?.primaryColor || '#0ea5e9');
    setPalAccent(template?.accentColor || '#38bdf8');
    setPalDarkBg(template?.darkBgColor || '#04070f');
    setPalDarkCard(template?.darkCardColor || '#0a1120');
    setPalPreferredMode(template?.preferredMode || 'keep');
    setShowPaletteCreator(true);
  };

  const openEditPalette = (pal: AppPalette) => {
    setEditingPaletteId(pal.id);
    setPalName(pal.name);
    setPalPrimary(pal.primaryColor);
    setPalAccent(pal.accentColor);
    setPalDarkBg(pal.darkBgColor);
    setPalDarkCard(pal.darkCardColor);
    setPalPreferredMode(pal.preferredMode || 'keep');
    setShowPaletteCreator(true);
  };

  const handleSavePalette = () => {
    const cleanName = palName.trim();
    if (!cleanName) return;

    if (editingPaletteId) {
      updateCustomPalette(editingPaletteId, {
        name: cleanName,
        nameEn: cleanName,
        primaryColor: palPrimary,
        accentColor: palAccent,
        darkBgColor: palDarkBg,
        darkCardColor: palDarkCard,
        preferredMode: palPreferredMode
      });
      selectPalette(editingPaletteId);
      setPaletteToast(isAr ? `تم تحديث وتفعيل الباليت "${cleanName}" بنجاح` : `Updated & activated "${cleanName}"`);
    } else {
      createCustomPalette(
        {
          name: cleanName,
          nameEn: cleanName,
          primaryColor: palPrimary,
          accentColor: palAccent,
          darkBgColor: palDarkBg,
          darkCardColor: palDarkCard,
          preferredMode: palPreferredMode
        },
        true
      );
      setPaletteToast(isAr ? `تم إنشاء وتفعيل الباليت "${cleanName}" بنجاح` : `Created & activated "${cleanName}"`);
    }

    setShowPaletteCreator(false);
    setEditingPaletteId(null);
    setTimeout(() => setPaletteToast(null), 3500);
  };

  // CPU Tax & WhatsApp Store Phone Local State
  const [whatsappBusinessPhone, setWhatsappBusinessPhone] = useState(
    settings.whatsappBusinessPhone || settings.phone || ''
  );
  const [cpuTaxRatePct, setCpuTaxRatePct] = useState<number>(cpuSettings.taxRatePct);
  const [cpuProfCoeffPct, setCpuProfCoeffPct] = useState<number>(cpuSettings.professionCoeffPct);
  const [cpuRetCoeff, setCpuRetCoeff] = useState<number>(cpuSettings.retirementCoeff);
  const [cpuRetEnabled, setCpuRetEnabled] = useState<boolean>(cpuSettings.retirementEnabled);
  const [cpuAlertDays, setCpuAlertDays] = useState<number>(cpuSettings.alertDaysBeforeDue);
  const [cpuPriorDays, setCpuPriorDays] = useState<number>(cpuSettings.priorAccumulatedDays);
  const [cpuBracketsDraft, setCpuBracketsDraft] = useState(cpuSettings.cnssBrackets);

  // Thermal Printer & Paper Settings
  const [receiptPaperWidth, setReceiptPaperWidth] = useState<'80mm' | '58mm'>(settings.receiptPaperWidth || '80mm');
  const [printerName, setPrinterName] = useState(settings.printerName || 'طابعة إيصالات افتراضية (80mm / 58mm)');
  const [printerConnectionType, setPrinterConnectionType] = useState<'browser_dialog' | 'bluetooth' | 'network'>(settings.printerConnectionType || 'browser_dialog');
  const [autoPrintOnCheckout, setAutoPrintOnCheckout] = useState(settings.autoPrintOnCheckout || false);

  useEffect(() => {
    if (settings.printerName) setPrinterName(settings.printerName);
    if (settings.printerConnectionType) setPrinterConnectionType(settings.printerConnectionType);
  }, [settings.printerName, settings.printerConnectionType]);

  useEffect(() => {
    setProtectInventoryWithPin(settings.protectInventoryWithPin ?? false);
    setProtectSettingsWithPin(settings.protectSettingsWithPin ?? false);
    setRequirePinForRestoreDefaults(settings.requirePinForRestoreDefaults ?? false);
    setAllowCashierRestoreDefaults(settings.allowCashierRestoreDefaults ?? false);
    setShowSimplifiedTaxInvoiceLabel(settings.showSimplifiedTaxInvoiceLabel ?? false);
    setShowTaxOnInvoice(settings.showTaxOnInvoice ?? false);
    setWhatsappCatalogPhone(settings.whatsappCatalogPhone || '');
  }, [
    settings.protectInventoryWithPin,
    settings.protectSettingsWithPin,
    settings.requirePinForRestoreDefaults,
    settings.allowCashierRestoreDefaults,
    settings.showSimplifiedTaxInvoiceLabel,
    settings.showTaxOnInvoice,
    settings.whatsappCatalogPhone
  ]);

  useEffect(() => {
    if (!showChangeManagerPinForm) return;
    const rate = checkPinRateLimit('kadi_pos_default:manager');
    setManagerPinLockSeconds(rate.allowed ? 0 : rate.retryAfterSeconds);
  }, [showChangeManagerPinForm]);

  useEffect(() => {
    if (!showChangeManagerPinForm || managerPinLockSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setManagerPinLockSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [showChangeManagerPinForm, managerPinLockSeconds]);

  // Zakat al-Tijarah & 85g Gold / 595g Silver Nisab Settings
  const [zakatNisabType, setZakatNisabType] = useState<'gold' | 'silver'>(
    settings.zakatNisabType === 'silver' ? 'silver' : 'gold'
  );
  const [goldPricePerGram, setGoldPricePerGram] = useState<number>(settings.goldPricePerGram ?? 750);
  const [silverPricePerGram, setSilverPricePerGram] = useState<number>(
    settings.silverPricePerGram ?? 12
  );
  const [zakatCashOnHand, setZakatCashOnHand] = useState<number>(settings.zakatCashOnHand ?? 5000);
  const [zakatPayableDebts, setZakatPayableDebts] = useState<number>(settings.zakatPayableDebts ?? 0);
  const zakatSupabaseTimerRef = React.useRef<number | null>(null);

  useEffect(() => {
    setZakatNisabType(settings.zakatNisabType === 'silver' ? 'silver' : 'gold');
    if (settings.goldPricePerGram !== undefined) setGoldPricePerGram(settings.goldPricePerGram);
    if (settings.silverPricePerGram !== undefined) setSilverPricePerGram(settings.silverPricePerGram);
  }, [settings.zakatNisabType, settings.goldPricePerGram, settings.silverPricePerGram]);

  const scheduleZakatSupabaseSync = (next: {
    nisabType: 'gold' | 'silver';
    goldPrice: number;
    silverPrice: number;
  }) => {
    if (zakatSupabaseTimerRef.current) {
      window.clearTimeout(zakatSupabaseTimerRef.current);
    }
    zakatSupabaseTimerRef.current = window.setTimeout(() => {
      void pushZakatNisabToSupabase({
        nisabType: next.nisabType,
        goldPrice: next.goldPrice,
        silverPrice: next.silverPrice,
        fallbackStoreSettings: settings
      });
    }, 350);
  };

  const handleToggleNisabType = (nextType: 'gold' | 'silver') => {
    setZakatNisabType(nextType);
    updateSettings({
      zakatNisabType: nextType,
      goldPricePerGram: Math.max(0, Number(goldPricePerGram) || 0),
      silverPricePerGram: Math.max(0, Number(silverPricePerGram) || 0)
    });
    scheduleZakatSupabaseSync({
      nisabType: nextType,
      goldPrice: Math.max(0, Number(goldPricePerGram) || 0),
      silverPrice: Math.max(0, Number(silverPricePerGram) || 0)
    });
  };

  const activeNisabGrams = zakatNisabType === 'silver' ? 595 : 85;
  const activeMetalPricePerGram = zakatNisabType === 'silver' ? silverPricePerGram : goldPricePerGram;
  const dynamicNisabValue = Math.max(0, (activeMetalPricePerGram || 0) * activeNisabGrams);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const safeGold = Math.max(0, Number(goldPricePerGram) || 0);
    const safeSilver = Math.max(0, Number(silverPricePerGram) || 0);
    updateSettings({
      storeName,
      storeLogo,
      taxNumber,
      commercialRegistration,
      phone,
      address,
      currency,
      currencySymbol,
      taxRate: Number(taxRate),
      loyaltyEnabled,
      loyaltyPointsPer100: Math.max(0, Number(loyaltyPointsPer100) || 0),
      loyaltyPointValue: Math.max(0, Number(loyaltyPointValue) || 0),
      receiptHeaderMsg: receiptHeaderMsg.trim(),
      showReceiptHeaderMsg,
      receiptFooterMsg: receiptFooterMsg.trim(),
      showReceiptFooterMsg,
      showSimplifiedTaxInvoiceLabel,
      showTaxOnInvoice,
      enableSoundEffects,
      enableLowStockPushNotifications,
      enableLowStockVisualAlerts,
      enableLowStockAudioAlert,
      theftAlertSettings: theftSettings,
      language: selectedLang,
      themeMode,
      protectInventoryWithPin,
      protectSettingsWithPin,
      requirePinForRestoreDefaults,
      allowCashierRestoreDefaults,
      receiptPaperWidth,
      printerName,
      printerConnectionType,
      autoPrintOnCheckout,
      zakatNisabType,
      goldPricePerGram: safeGold,
      silverPricePerGram: safeSilver,
      zakatCashOnHand: Math.max(0, Number(zakatCashOnHand) || 0),
      zakatPayableDebts: Math.max(0, Number(zakatPayableDebts) || 0),
      whatsappBusinessPhone: whatsappBusinessPhone.trim(),
      whatsappCatalogPhone: whatsappCatalogPhone.trim(),
      publicAppUrl: publicAppUrl.trim() || OFFICIAL_APP_URL
    });

    const cleanWaRaw = whatsappCatalogPhone.trim();
    const normalizedWa = normalizeWhatsAppCatalogPhone(cleanWaRaw);
    const waToSave = cleanWaRaw ? (normalizedWa || cleanWaRaw) : '';

    void pushStoreSettingsToSupabase({
      whatsappCatalogPhone: waToSave
    }).then((res) => {
      if (!res.success) {
        setWaCatalogSyncNote({
          ok: false,
          text: isAr
            ? `تحفظ محلياً فقط — فشل التزامن مع store_settings: ${res.error || 'خطأ'}`
            : `Saved locally only — Supabase sync failed: ${res.error || 'error'}`
        });
      } else if (res.settings?.whatsapp_catalog_phone === undefined && waToSave) {
        setWaCatalogSyncNote({
          ok: false,
          text: isAr
            ? 'تحفظ محلياً فقط — عمود whatsapp_catalog_phone مازال ناقص فـ store_settings.'
            : 'Saved locally only — column whatsapp_catalog_phone missing in store_settings.'
        });
      } else {
        setWaCatalogSyncNote({
          ok: true,
          text: isAr
            ? 'تم حفظ ومزامنة رقم واتساب الكتالوج فـ Supabase بنجاح.'
            : 'Catalog WhatsApp number synced to Supabase.'
        });
      }
    });

    void pushZakatNisabToSupabase({
      nisabType: zakatNisabType,
      goldPrice: safeGold,
      silverPrice: safeSilver,
      fallbackStoreSettings: settings
    });

    updateCpuSettings({
      taxRatePct: Math.max(0, Number(cpuTaxRatePct) || 0),
      professionCoeffPct: Math.max(0, Number(cpuProfCoeffPct) || 0),
      retirementCoeff: Math.max(0, Number(cpuRetCoeff) || 0),
      retirementEnabled: cpuRetEnabled,
      alertDaysBeforeDue: Math.max(1, Number(cpuAlertDays) || 7),
      priorAccumulatedDays: Math.max(0, Number(cpuPriorDays) || 0),
      cnssBrackets: cpuBracketsDraft
    });

    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2500);
  };

  const handleQuickSaveWaCatalogPhone = async () => {
    const prepared = prepareWhatsAppCatalogPhoneForSave(whatsappCatalogPhone);
    if (!prepared.ok) {
      setWaCatalogSyncNote({
        ok: false,
        text: isAr
          ? prepared.error || 'صيغة الرقم غير صالحة.'
          : 'Invalid WhatsApp phone format.'
      });
      return;
    }

    setIsSavingWaCatalogPhone(true);
    setWaCatalogSyncNote(null);
    try {
      setWhatsappCatalogPhone(prepared.normalized);
      updateSettings({ whatsappCatalogPhone: prepared.normalized });

      const res = await pushStoreSettingsToSupabase({
        whatsappCatalogPhone: prepared.normalized
      });

      if (!res.success) {
        setWaCatalogSyncNote({
          ok: false,
          text: isAr
            ? `تحفظ محلياً فقط — فشل التزامن مع store_settings: ${res.error || 'خطأ'}`
            : `Saved locally only — Supabase sync failed: ${res.error || 'error'}`
        });
      } else if (res.settings?.whatsapp_catalog_phone === undefined && prepared.normalized) {
        setWaCatalogSyncNote({
          ok: false,
          text: isAr
            ? 'تحفظ محلياً فقط — عمود whatsapp_catalog_phone مازال ناقص فـ store_settings.'
            : 'Saved locally only — column whatsapp_catalog_phone missing in store_settings.'
        });
      } else {
        setIsEditingWaCatalogPhone(prepared.isCleared);
        setWaCatalogSyncNote({
          ok: true,
          text: prepared.isCleared
            ? isAr
              ? 'تم مسح رقم واتساب الكتالوج ومزامنته مع Supabase.'
              : 'Catalog WhatsApp number cleared and synced to Supabase.'
            : isAr
            ? 'تم تعديل وحفظ رقم واتساب الكتالوج ومزامنته مع Supabase بنجاح.'
            : 'Catalog WhatsApp number updated and synced to Supabase.'
        });
      }
    } finally {
      setIsSavingWaCatalogPhone(false);
    }
  };

  const handleAddNewUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserName.trim()) return;
    addUser({
      name: newUserName.trim(),
      role: newUserRole,
      pin: newUserPin.trim() || '0000',
      avatar: newUserAvatar,
      active: true
    });
    setNewUserName('');
    setNewUserPin('0000');
    setShowAddUserModal(false);
  };

  const handleTestPrint = async () => {
    if (printerConnectionType === 'bluetooth') {
      if (!bluetoothPrinter.isConnected()) {
        setShowBluetoothPrinterModal(true);
        return;
      }
      const res = await bluetoothPrinter.printTestPage(storeName, receiptPaperWidth, language);
      if (res.success) {
        setPrinterToast(
          isAr
            ? `تمت الطباعة التجريبية عبر البلوتوث (${receiptPaperWidth})`
            : `Bluetooth test page sent (${receiptPaperWidth})`
        );
        setTimeout(() => setPrinterToast(null), 3000);
      } else if (res.error) {
        setPrinterToast(res.error);
        setTimeout(() => setPrinterToast(null), 4000);
      }
      return;
    }
    window.print();
  };

  const handleCurrencyChange = (curr: CurrencyCode) => {
    setCurrency(curr);
    if (curr === 'SAR') setCurrencySymbol('ر.س');
    else if (curr === 'MAD') setCurrencySymbol('د.م');
    else if (curr === 'AED') setCurrencySymbol('د.إ');
    else if (curr === 'KWD') setCurrencySymbol('د.ك');
    else if (curr === 'USD') setCurrencySymbol('$');
    else if (curr === 'EUR') setCurrencySymbol('€');
  };

  const readFileTextSafe = (file: File): Promise<string> => {
    if (typeof file.text === 'function') {
      return file.text();
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (evt) => resolve(String(evt.target?.result || ''));
      reader.onerror = () => reject(reader.error || new Error('Failed to read file'));
      reader.readAsText(file);
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || isRestoringBackup) return;

    setIsRestoringBackup(true);
    setImportError(null);
    setImportSuccess(null);
    try {
      const content = await readFileTextSafe(file);
      const res = await restoreCompleteBackupFile(content);
      if (res.success) {
        setRestoredTick((t) => t + 1);
        const s = res.stats;
        setImportError(null);
        setImportSuccess(
          isAr
            ? s
              ? `تم استرجاع النسخة الاحتياطية وكلشي رجع كيفما كان (${s.productsCount} سلعة · ${s.productImagesCount} صورة · ${s.ordersCount} فاتورة · ${s.creditTransactionsCount} عملية كريدي · ${s.customersCount} زبون)`
              : 'تم استيراد واسترجاع النسخة الشاملة وكافة البيانات بنجاح!'
            : s
            ? `Everything restored cleanly (${s.productsCount} products · ${s.productImagesCount} photos · ${s.ordersCount} invoices · ${s.creditTransactionsCount} credit entries · ${s.customersCount} customers)`
            : 'Complete backup & database restored successfully!'
        );
        setTimeout(() => setImportSuccess(null), 8000);
      } else {
        setImportSuccess(null);
        setImportError(
          res.error ||
            (isAr
              ? 'ملف النسخة الاحتياطية غير صالح أو تالف (اختر ملف JSON أو HTML من Kadi POS)'
              : 'Invalid backup file (please select a valid JSON or HTML Kadi POS backup)')
        );
      }
    } catch {
      setImportSuccess(null);
      setImportError(
        isAr
          ? 'تعذر قراءة الملف المختار. جرب اختيار الملف من الذاكرة المحلية.'
          : 'Failed to read the selected file.'
      );
    } finally {
      setIsRestoringBackup(false);
    }
  };

  const handleImportImagesFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const content = evt.target?.result as string;
      const res = importImagesBackupJson(content);
      if (res.success) {
        setImportError(null);
        const total = res.restoredProducts + res.restoredCategories + (res.restoredLogo ? 1 : 0);
        setImportSuccess(
          total > 0
            ? isAr
              ? `تم استرجاع الصور بنجاح (${res.restoredProducts} صورة منتج · ${res.restoredCategories} صورة قسم${res.restoredLogo ? ' · شعار المتجر' : ''})`
              : `Images restored (${res.restoredProducts} products, ${res.restoredCategories} categories${res.restoredLogo ? ', store logo' : ''})`
            : isAr
            ? 'ملف الصور مقروء ولكن جميع الصور المطابقة موجودة مسبقاً'
            : 'Images file read; all matching images are already up to date'
        );
        setTimeout(() => setImportSuccess(null), 5000);
      } else {
        setImportSuccess(null);
        setImportError(isAr ? 'ملف نسخ الصور غير صالح أو تالف' : 'Invalid images backup JSON file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleImportUnifiedCatalogFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const content = String(evt.target?.result || '');
      const res = importUnifiedCatalogFile(content, 'merge');
      if (res.success) {
        setImportError(null);
        setImportSuccess(
          isAr
            ? `تم استيراد النسخة الموحدة: +${res.added} سلعة جديدة · تحديث ${res.updated} سلعة (${res.imagesRestored} صورة مستعادة)`
            : `Unified catalog imported: +${res.added} added, ${res.updated} updated (${res.imagesRestored} photos)`
        );
        setTimeout(() => setImportSuccess(null), 5500);
      } else {
        setImportSuccess(null);
        setImportError(
          res.message ||
            (isAr
              ? 'الملف لا يحتوي على نسخة موحدة صالحة للسلع (HTML/JSON)'
              : 'Invalid unified catalog file (HTML/JSON)')
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setLogoError(isAr ? 'حجم الصورة كبير جداً (الحد الأقصى 15 ميغابايت)' : 'Image too large (max 15MB)');
      if (e.target) e.target.value = '';
      return;
    }
    setLogoError(null);
    const detectedType = await detectImageFormatLabel(file);
    try {
      const compressed = await compressImageFile(file, 320, 320, 0.7, 62 * 1024);
      setStoreLogo(compressed);
      updateSettings({ storeLogo: compressed });
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      setLogoError(
        rawMsg.includes('نوع الصورة:')
          ? rawMsg
          : formatImageTypeLabelMessage(detectedType, 'تعذر قراءة الصورة المختارة')
      );
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  const handleRemoveLogo = () => {
    setStoreLogo(undefined);
    setLogoError(null);
    updateSettings({ storeLogo: undefined });
  };

  const settingsPageTitleMap: Record<SettingsPageId, string> = {
    hub: t.settings_title,
    store: isAr ? 'معلومات المتجر والمنشأة' : 'Store Information',
    currency_tax: isAr ? 'اللغة والعملة والضريبة' : 'Language, Currency & Tax',
    theme_palettes: isAr ? 'المظهر والألوان' : 'Theme & Color Palettes',
    tabs_pwa: isAr ? 'تخصيص الأقسام والتطبيق' : 'Tabs & App Install',
    printer: isAr ? 'الطابعة الحرارية وحجم الورق' : 'Thermal Printer & Paper',
    scanner_scale: isAr ? 'قارئ الباركود والميزان' : 'Barcode Scanner & Scale',
    users: isAr ? 'المستخدمين والصلاحيات والـ PIN' : 'Users, Roles & PIN',
    branches_logs: isAr ? 'الفروع وسجل النشاطات' : 'Branches & Activity Log',
    zakat: isAr ? 'زكاة التجارة والنصاب' : 'Trade Zakat & Nisab',
    cpu_remote: isAr ? 'ضرائبي CPU والبيع عن بعد' : 'CPU Tax & Remote Sales',
    reports_drive: isAr ? 'التقارير اليومية و Google Drive' : 'Daily Reports & Drive',
    devices: isAr ? 'الأجهزة المتصلة والمزامنة' : 'Connected Devices & Sync',
    backup: isAr ? 'النسخ الاحتياطي والصور و SQLite' : 'Backup, Images & SQLite',
    danger: isAr ? 'منطقة الخطر' : 'Danger Zone'
  };

  const isFormPage =
    settingsPage === 'store' ||
    settingsPage === 'currency_tax' ||
    settingsPage === 'theme_palettes' ||
    settingsPage === 'tabs_pwa' ||
    settingsPage === 'printer' ||
    settingsPage === 'scanner_scale' ||
    settingsPage === 'users' ||
    settingsPage === 'zakat' ||
    settingsPage === 'cpu_remote';

  return (
    <div
      ref={settingsScroll.ref}
      onScroll={settingsScroll.onScroll}
      dir={isAr ? 'rtl' : 'ltr'}
      className="flex-1 flex flex-col h-full overflow-y-auto bg-slate-50 dark:bg-slate-950 px-3 sm:px-5 pb-8 space-y-4"
    >
      <StickyPageHeader
        title={settingsPageTitleMap[settingsPage]}
        subtitle={
          settingsPage === 'hub'
            ? isAr
              ? `${settings.storeName} · ${users.length} مستخدم · ${isOnline ? 'متصل' : 'أوفلاين'}`
              : `${settings.storeName} · ${users.length} users · ${isOnline ? 'Online' : 'Offline'}`
            : undefined
        }
        subtitleTone={settingsPage === 'hub' ? (isOnline ? 'green' : 'amber') : 'slate'}
        isAr={isAr}
        onBack={settingsPage !== 'hub' ? () => setSettingsPage('hub') : undefined}
        backLabel={isAr ? 'الإعدادات' : 'Settings'}
        rightSlot={
          savedToast ? (
            <div className="px-3 py-1.5 bg-emerald-600 text-white rounded-xl text-xs font-bold flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" />
              <span>{isAr ? 'تم الحفظ' : 'Saved'}</span>
            </div>
          ) : undefined
        }
      />

      {settingsPage === 'hub' ? (
        <div className="max-w-4xl w-full mx-auto space-y-6 pt-1">
          <HubGroup title={isAr ? 'المتجر والعرض' : 'Store & Display'} count={4}>
            <HubSectionCard
              isAr={isAr}
              title={isAr ? 'معلومات المتجر والمنشأة' : 'Store Information'}
              status={settings.storeName || (isAr ? 'غير محدد' : 'Not set')}
              icon={Store}
              tone="green"
              statusTone="slate"
              onClick={() => setSettingsPage('store')}
            />
            <HubSectionCard
              isAr={isAr}
              title={isAr ? 'اللغة والعملة والضريبة' : 'Language, Currency & Tax'}
              status={`${language.toUpperCase()} · ${settings.currency || 'MAD'} · TVA ${settings.taxRate ?? 0}%`}
              icon={Globe}
              tone="blue"
              statusTone="slate"
              onClick={() => setSettingsPage('currency_tax')}
            />
            <HubSectionCard
              isAr={isAr}
              title={isAr ? 'المظهر وستايل المساعد الذكي' : 'Theme, Palettes & AI Style'}
              status={`${aiThemeLabel} · ${activePalette.name || activePalette.nameEn || ''}`}
              icon={Palette}
              tone="blue"
              statusTone="slate"
              onClick={() => setSettingsPage('theme_palettes')}
            />
            <HubSectionCard
              isAr={isAr}
              title={isAr ? 'تخصيص الأقسام وتثبيت التطبيق' : 'Tabs & App Install'}
              status={settings.simpleCashierMode ? (isAr ? 'وضع الكاشير المبسط' : 'Simple mode') : isAr ? 'جميع الأقسام ظاهرة' : 'All modules visible'}
              icon={SlidersHorizontal}
              tone="slate"
              statusTone="slate"
              onClick={() => setSettingsPage('tabs_pwa')}
            />
          </HubGroup>

          <HubGroup title={isAr ? 'الأجهزة والطباعة والباركود' : 'Hardware & Peripherals'} count={2}>
            <HubSectionCard
              isAr={isAr}
              title={isAr ? 'الطابعة الحرارية وحجم الورق' : 'Thermal Printer & Paper'}
              status={`${settings.receiptPaperWidth || '80mm'} · ${settings.printerConnectionType || 'browser_dialog'}`}
              icon={Printer}
              tone="green"
              statusTone="slate"
              onClick={() => setSettingsPage('printer')}
            />
            <HubSectionCard
              isAr={isAr}
              title={isAr ? 'قارئ الباركود وباركود الميزان' : 'Scanner & EAN-13 Scale'}
              status={`${isAr ? 'الباركود' : 'Scanner'}: ${(settings.bluetoothScannerEnabled ?? true) ? (isAr ? 'شغال' : 'ON') : isAr ? 'موقف' : 'OFF'} · ${isAr ? 'الميزان' : 'Scale'}: ${(settings.scaleBarcodeConfig?.enabled ?? true) ? (isAr ? 'شغال' : 'ON') : isAr ? 'موقف' : 'OFF'}`}
              icon={Bluetooth}
              tone="blue"
              statusTone={(settings.bluetoothScannerEnabled ?? true) ? 'green' : 'amber'}
              onClick={() => setSettingsPage('scanner_scale')}
            />
          </HubGroup>

          <HubGroup title={isAr ? 'الأمان والفريق والفروع' : 'Security, Team & Branches'} count={2}>
            <HubSectionCard
              isAr={isAr}
              title={isAr ? 'المستخدمين والصلاحيات والـ PIN' : 'Users, Roles & PIN'}
              status={isAr ? `${users.length} حساب · حماية الأقسام بالرقم السري` : `${users.length} users · PIN protection`}
              icon={Users}
              tone="amber"
              statusTone="slate"
              locked
              onClick={() => setSettingsPage('users')}
            />
            <HubSectionCard
              isAr={isAr}
              title={isAr ? 'الفروع وسجل النشاطات' : 'Branches & Activity Log'}
              status={isAr ? 'إدارة الفروع والرقابة والتغييرات' : 'Multi-branch & audit log'}
              icon={ShieldCheck}
              tone="blue"
              statusTone="slate"
              onClick={() => setSettingsPage('branches_logs')}
            />
          </HubGroup>

          <HubGroup title={isAr ? 'المالية والضرائب والتقارير' : 'Finance, Tax & Reports'} count={3}>
            <HubSectionCard
              isAr={isAr}
              title={isAr ? 'زكاة التجارة والنصاب' : 'Trade Zakat & Nisab'}
              status={zakatNisabType === 'silver' ? (isAr ? 'نصاب الفضة (595 غرام)' : 'Silver Nisab 595g') : isAr ? 'نصاب الذهب (85 غرام)' : 'Gold Nisab 85g'}
              icon={Scale}
              tone="amber"
              statusTone="slate"
              onClick={() => setSettingsPage('zakat')}
            />
            <HubSectionCard
              isAr={isAr}
              title={isAr ? 'ضرائبي CPU و CNSS والبيع عن بعد' : 'CPU Tax, CNSS & WhatsApp'}
              status={settings.whatsappBusinessPhone ? settings.whatsappBusinessPhone : isAr ? 'أضف رقم واتساب للتوصيل' : 'Set WhatsApp number'}
              icon={Landmark}
              tone="green"
              statusTone={settings.whatsappBusinessPhone ? 'green' : 'amber'}
              onClick={() => setSettingsPage('cpu_remote')}
            />
            <HubSectionCard
              isAr={isAr}
              title={isAr ? 'التقارير اليومية و Google Drive' : 'Daily Reports & Google Drive'}
              status={isAr ? 'تقرير المبيعات PDF والمزامنة مع Drive' : 'PDF email report & Drive sync'}
              icon={FileText}
              tone="blue"
              statusTone="slate"
              onClick={() => setSettingsPage('reports_drive')}
            />
          </HubGroup>

          <HubGroup title={isAr ? 'السحابة والنسخ الاحتياطي' : 'Cloud, Devices & Backup'} count={2}>
            <HubSectionCard
              isAr={isAr}
              title={isAr ? 'الأجهزة المتصلة والمزامنة' : 'Connected Devices & Sync'}
              status={`${cloudSyncState.devices.length} ${isAr ? 'أجهزة' : 'devices'} · Supabase: ${supabaseEnabled ? 'ON' : 'OFF'} · ${pendingSyncStats.count} ${isAr ? 'في الانتظار' : 'pending'}`}
              icon={isOnline ? Wifi : WifiOff}
              tone={supabaseEnabled ? 'green' : 'amber'}
              statusTone={supabaseEnabled && isOnline ? 'green' : 'amber'}
              onClick={() => setSettingsPage('devices')}
            />
            <HubSectionCard
              isAr={isAr}
              title={isAr ? 'النسخ الاحتياطي والصور و SQLite' : 'Backup, Images & SQLite'}
              status={
                apkImageStats
                  ? `${apkImageStats.count} ${isAr ? 'صورة' : 'images'} · ${apkImageStats.formattedSize}`
                  : isAr
                  ? 'حماية كاملة ونسخ JSON مشفرة بالـ PIN'
                  : 'Full backup & PIN-locked JSON'
              }
              icon={Database}
              tone="green"
              statusTone="slate"
              locked
              onClick={() => setSettingsPage('backup')}
            />
          </HubGroup>

          <HubGroup title={isAr ? 'منطقة الخطر' : 'Danger Zone'} tone="danger">
            <HubSectionCard
              isAr={isAr}
              variant="danger"
              title={isAr ? 'الاستعادة والحذف وسلة المهملات' : 'Reset, Clear Invoices & Trash'}
              status={isAr ? 'عمليات حساسة محمية بالرقم السري' : 'Sensitive PIN-protected actions'}
              icon={AlertTriangle}
              locked
              onClick={() => setSettingsPage('danger')}
            />
          </HubGroup>
        </div>
      ) : settingsPage === 'devices' || settingsSubTab === 'devices' ? (
        <div className="max-w-4xl w-full mx-auto pt-1">
          <CloudinarySettingsCard />
          <ConnectedDevicesSection />
        </div>
      ) : (
        <>
          <form
            onSubmit={handleSave}
            className={`space-y-6 max-w-4xl w-full mx-auto pt-1 ${isFormPage ? '' : 'hidden'}`}
          >
        {/* Store Profile Card */}
        <div className={`${settingsPage === 'store' ? '' : 'hidden'} p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4`}>
          <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <Store className="w-4 h-4 text-emerald-600" />
            <span>{isAr ? 'معلومات المنشأة والمتجر' : 'Store Information'}</span>
          </h3>

          {/* Store Logo Upload & Preview */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-16 h-16 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
                {storeLogo ? (
                  <img src={storeLogo} alt="Store Logo" className="w-full h-full object-contain p-1" />
                ) : (
                  <ImagePlus className="w-6 h-6 text-slate-400" />
                )}
              </div>
              <div>
                <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                  {isAr ? 'شعار المتجر (Logo)' : 'Store Brand Logo'}
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {isAr
                    ? 'يظهر في فواتير البيع، كناش الكريدي، وتقارير PDF (يتم ضغطه تلقائياً حتى 320px).'
                    : 'Printed on receipts, debt invoices, and PDF reports (auto-scaled to 320px).'}
                </p>
                {logoError && <p className="text-[11px] font-bold text-rose-600 mt-1">{logoError}</p>}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div
                className="relative overflow-hidden px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{storeLogo ? (isAr ? 'تغيير الشعار' : 'Change Logo') : (isAr ? 'رفع شعار' : 'Upload Logo')}</span>
                <input
                  type="file"
                  aria-label={isAr ? 'رفع شعار المتجر' : 'Upload store logo'}
                  accept={SAFE_RASTER_IMAGE_ACCEPT}
                  onClick={(e) => {
                    e.currentTarget.value = '';
                  }}
                  onChange={handleLogoUpload}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                />
              </div>
              {storeLogo && (
                <button
                  type="button"
                  onClick={handleRemoveLogo}
                  className="px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-1.5 hover:bg-rose-100"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isAr ? 'حذف' : 'Remove'}</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {t.store_name}
              </label>
              <input
                type="text"
                required
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {t.tax_no} (ZATCA Fatoora)
              </label>
              <input
                type="text"
                required
                value={taxNumber}
                onChange={(e) => setTaxNumber(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {t.cr_no}
              </label>
              <input
                type="text"
                value={commercialRegistration}
                onChange={(e) => setCommercialRegistration(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {t.phone}
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
            </div>
            <div className="md:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <label
                  htmlFor="whatsapp-catalog-phone-input"
                  className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{isAr ? 'رقم واتساب الكتالوج' : 'Catalog WhatsApp Number'}</span>
                </label>
                {!isEditingWaCatalogPhone && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingWaCatalogPhone(true);
                      setWaCatalogSyncNote(null);
                    }}
                    data-testid="settings-edit-whatsapp-phone-btn"
                    className="px-3 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-[11px] font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>{isAr ? 'تعديل رقم الواتساب' : 'Edit WhatsApp Number'}</span>
                  </button>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="whatsapp-catalog-phone-input"
                  type="tel"
                  dir="ltr"
                  readOnly={!isEditingWaCatalogPhone}
                  value={whatsappCatalogPhone}
                  onChange={(e) => {
                    setWhatsappCatalogPhone(e.target.value);
                    setWaCatalogSyncNote(null);
                  }}
                  placeholder="2126XXXXXXXX"
                  className={`flex-1 px-3.5 py-2.5 text-xs font-mono border rounded-xl text-slate-900 dark:text-white ${
                    isEditingWaCatalogPhone
                      ? 'bg-slate-50 dark:bg-slate-800 border-emerald-300 dark:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/40'
                      : 'bg-slate-100/80 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                />
                {isEditingWaCatalogPhone ? (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleQuickSaveWaCatalogPhone()}
                      disabled={isSavingWaCatalogPhone}
                      data-testid="settings-save-whatsapp-phone-btn"
                      className="px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {isSavingWaCatalogPhone ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isSavingWaCatalogPhone
                          ? isAr
                            ? 'جاري الحفظ...'
                            : 'Saving...'
                          : isAr
                          ? 'حفظ ومزامنة'
                          : 'Save & Sync'}
                      </span>
                    </button>
                    {Boolean(String(settings.whatsappCatalogPhone || '').trim()) && (
                      <button
                        type="button"
                        onClick={() => {
                          setWhatsappCatalogPhone(settings.whatsappCatalogPhone || '');
                          setIsEditingWaCatalogPhone(false);
                          setWaCatalogSyncNote(null);
                        }}
                        disabled={isSavingWaCatalogPhone}
                        className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>{isAr ? 'إلغاء' : 'Cancel'}</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingWaCatalogPhone(true);
                      setWaCatalogSyncNote(null);
                    }}
                    className="sm:hidden px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تعديل رقم الواتساب' : 'Edit WhatsApp Number'}</span>
                  </button>
                )}
              </div>

              {waCatalogSyncNote && (
                <p
                  className={`mt-1 text-[11px] font-semibold ${
                    waCatalogSyncNote.ok
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {waCatalogSyncNote.text}
                </p>
              )}
              {(() => {
                const raw = whatsappCatalogPhone.trim();
                const normalized = normalizeWhatsAppCatalogPhone(raw);
                const catalogUrl = buildWhatsAppCatalogUrl(raw);
                if (!raw) {
                  return (
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      {isAr
                        ? 'كيتزامن مباشرة مع store_settings في Supabase، وكيستعملو الموقع في زر الطلب عبر واتساب ومشاركة الكتالوج. إذا بقي خاوي كيبقى الزر مخبي.'
                        : 'Synced directly to Supabase store_settings and used by the storefront for WhatsApp order & catalog share buttons.'}
                    </p>
                  );
                }
                if (!normalized) {
                  return (
                    <p className="mt-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                      {isAr
                        ? 'صيغة الرقم غير صالحة. أدخل رقماً دولياً بالأرقام فقط دون + أو مسافات (مثال: 2126XXXXXXXX أو 06XXXXXXXX).'
                        : 'Invalid number format. Use international digits without + or spaces.'}
                    </p>
                  );
                }
                return (
                  <p className="mt-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 flex flex-wrap items-center gap-1.5">
                    <span>{isAr ? 'الصيغة الدولية المعتمدة:' : 'Normalized:'}</span>
                    <span dir="ltr" className="font-mono">{normalized}</span>
                    <span className="text-slate-400">·</span>
                    <span dir="ltr" className="font-mono break-all">{catalogUrl}</span>
                  </p>
                );
              })()}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {isAr ? 'العنوان' : 'Address'}
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
            />
          </div>

          {/* Store Official App URL & Scannable QR Code */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            <div className="md:col-span-8 space-y-2.5">
              <label className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800 dark:text-slate-200">
                <QrCode className="w-4 h-4 text-emerald-600" />
                <span>{isAr ? 'رابط التطبيق الرسمي ورمز QR المتجر' : 'Official Store App URL & QR Code'}</span>
              </label>
              <input
                type="url"
                dir="ltr"
                value={publicAppUrl}
                onChange={(e) => setPublicAppUrl(e.target.value)}
                placeholder={OFFICIAL_APP_URL}
                className="w-full px-3.5 py-2.5 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {isAr
                  ? 'يُستخدم هذا الرابط لتوليد رمز QR الحقيقي ومشاركة التطبيق وفتح الكتالوج على هواتف الزبائن.'
                  : 'Used to generate your scannable store QR code, phone install link, and shared customer catalog.'}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(buildQrImageUrl(publicAppUrl || OFFICIAL_APP_URL, 300));
                      setCopiedStoreQr(true);
                      setTimeout(() => setCopiedStoreQr(false), 2000);
                    } catch {
                      // ignore
                    }
                  }}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
                >
                  {copiedStoreQr ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedStoreQr ? (isAr ? 'تم نسخ رابط QR' : 'QR URL Copied') : (isAr ? 'نسخ رابط صورة QR' : 'Copy QR Image URL')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openExternalLinkSafely(buildQrImageUrl(publicAppUrl || OFFICIAL_APP_URL, 300))}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{isAr ? 'فتح / تحميل QR' : 'Open / Download QR'}</span>
                </button>
              </div>
            </div>

            <div className="md:col-span-4 flex flex-col items-center justify-center">
              <div className="p-2.5 rounded-2xl bg-white border border-slate-200 shadow-xs">
                <img
                  src={buildQrImageUrl(publicAppUrl || OFFICIAL_APP_URL, 300)}
                  alt={isAr ? 'رمز QR المتجر' : 'Store QR Code'}
                  width={128}
                  height={128}
                  className="w-32 h-32 object-contain rounded-lg"
                />
              </div>
              <span className="mt-1.5 text-[10px] font-bold text-slate-500">300 × 300 QR</span>
            </div>
          </div>
        </div>

        {/* Thermal Printer & Paper Size Configuration Card */}
        <div className={`${settingsPage === 'printer' ? '' : 'hidden'} p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4`}>
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <Printer className="w-4 h-4 text-emerald-600" />
              <span>{isAr ? 'إعدادات الطابعة الحرارية وتخصيص حجم الورق' : 'Thermal Printer & Paper Size'}</span>
            </h3>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
              {receiptPaperWidth} {isAr ? 'محدد' : 'selected'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Paper Size Customization (80mm vs 58mm) */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                {isAr ? 'حجم رول الورق الحراري (Paper Roll Width):' : 'Paper Roll Width:'}
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setReceiptPaperWidth('80mm')}
                  className={`p-3.5 rounded-2xl border text-left rtl:text-right transition-all flex flex-col justify-between ${
                    receiptPaperWidth === '80mm'
                      ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 ring-2 ring-emerald-600/30'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-extrabold text-sm font-mono">80mm (قياسي)</span>
                    {receiptPaperWidth === '80mm' && <Check className="w-4 h-4 text-emerald-600" />}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                    {isAr ? 'لطابعات الكاشير والمطاعم القياسية (عرض الفاتورة 76-80 مم)' : 'Standard POS receipt printer (76-80mm print width)'}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setReceiptPaperWidth('58mm')}
                  className={`p-3.5 rounded-2xl border text-left rtl:text-right transition-all flex flex-col justify-between ${
                    receiptPaperWidth === '58mm'
                      ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 ring-2 ring-emerald-600/30'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-extrabold text-sm font-mono">58mm (مدمج)</span>
                    {receiptPaperWidth === '58mm' && <Check className="w-4 h-4 text-emerald-600" />}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                    {isAr ? 'للطابعات المحمولة والبلوتوث الصغير (عرض الفاتورة 48-58 مم)' : 'Compact & mobile Bluetooth printer (48-58mm print width)'}
                  </p>
                </button>
              </div>
            </div>

            {/* Printer Model / Name */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'اسم أو طراز الطابعة الحرارية:' : 'Thermal Printer Model:'}
              </label>
              <input
                type="text"
                value={printerName}
                onChange={(e) => setPrinterName(e.target.value)}
                placeholder="Xprinter, Epson TM-T20, Sunmi, Bixolon, Star..."
                className="w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl mb-3"
              />

              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'نوع التوصيل بالـ POS:' : 'Connection Method:'}
              </label>
              <select
                value={printerConnectionType}
                onChange={(e) => setPrinterConnectionType(e.target.value as 'browser_dialog' | 'bluetooth' | 'network')}
                className="w-full px-3.5 py-2.5 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              >
                <option value="browser_dialog">{isAr ? 'طابعة النظام الافتراضية / حوار الطباعة (USB / Driver)' : 'System Default / Print Dialog (USB/Driver)'}</option>
                <option value="bluetooth">{isAr ? 'طابعة بلوتوث لاسلكية مدمجة (Bluetooth Thermal)' : 'Bluetooth Thermal Printer'}</option>
                <option value="network">{isAr ? 'طابعة شبكة محلية LAN / Wi-Fi (Network Thermal)' : 'Network Thermal Printer (LAN/Wi-Fi)'}</option>
              </select>
            </div>
          </div>

          {/* Bluetooth Thermal Printer Pairing & Status Bar */}
          <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                btPrinterState.status === 'connected' || btPrinterState.status === 'printing'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-800 dark:bg-slate-700 text-white'
              }`}>
                <Bluetooth className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <span>{isAr ? 'طابعة الإيصالات اللاسلكية بالبلوتوث (ESC/POS)' : 'Bluetooth ESC/POS Thermal Printer'}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    btPrinterState.status === 'connected' || btPrinterState.status === 'printing'
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                      : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                  }`}>
                    {btPrinterState.status === 'connected' || btPrinterState.status === 'printing'
                      ? (isAr ? `متصلة: ${btPrinterState.deviceName || 'Printer'}` : `Connected: ${btPrinterState.deviceName || 'Printer'}`)
                      : (isAr ? 'غير مقترنة' : 'Not paired')}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {isAr
                    ? 'تدعم اللغة العربية ورموز QR مباشرة لطابعات 58mm و 80mm عبر Web Bluetooth.'
                    : 'Direct Arabic RTL & QR ESC/POS printing for 58mm and 80mm BLE thermal printers.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowBluetoothPrinterModal(true)}
              className="px-3.5 py-2 text-xs font-extrabold rounded-xl bg-slate-800 hover:bg-slate-900 dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white transition-colors flex items-center gap-1.5 shadow-2xs shrink-0"
            >
              <Bluetooth className="w-3.5 h-3.5" />
              <span>
                {btPrinterState.status === 'connected' || btPrinterState.status === 'printing'
                  ? (isAr ? 'إدارة الطابعة واختبارها' : 'Manage & Test Printer')
                  : (isAr ? 'ربط طابعة بلوتوث' : 'Pair Bluetooth Printer')}
              </span>
            </button>
          </div>

          {printerToast && (
            <div className="px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-300">
              {printerToast}
            </div>
          )}

          {/* Additional Print Options & Test Print */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="autoPrintCheckbox"
                checked={autoPrintOnCheckout}
                onChange={(e) => setAutoPrintOnCheckout(e.target.checked)}
                className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
              />
              <label htmlFor="autoPrintCheckbox" className="text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                {isAr ? 'طباعة الفاتورة تلقائياً بمجرد إتمام عملية البيع' : 'Auto-print receipt immediately upon checkout'}
              </label>
            </div>

            <button
              type="button"
              onClick={handleTestPrint}
              className="px-3.5 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-700 dark:text-slate-200 transition-colors flex items-center gap-1.5 shadow-2xs"
            >
              <Printer className="w-3.5 h-3.5 text-emerald-600" />
              <span>
                {printerConnectionType === 'bluetooth'
                  ? (isAr ? `طباعة تجريبية بالبلوتوث (${receiptPaperWidth})` : `Bluetooth Test Print (${receiptPaperWidth})`)
                  : (isAr ? `طباعة تجريبية لمعاينة مقاس (${receiptPaperWidth})` : `Test Print (${receiptPaperWidth})`)}
              </span>
            </button>
          </div>
        </div>

        {/* Currency & Tax & Regional */}
        <div className={`${settingsPage === 'currency_tax' ? '' : 'hidden'} p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4`}>
          <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <Globe className="w-4 h-4 text-emerald-600" />
            <span>{isAr ? 'العملة واللغة والضريبة' : 'Currency, Tax & Language'}</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Currency selector */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {t.currency}
              </label>
              <select
                value={currency}
                onChange={(e) => handleCurrencyChange(e.target.value as CurrencyCode)}
                className="w-full px-3.5 py-2.5 text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              >
                <option value="SAR">SAR (ر.س - ريال سعودي)</option>
                <option value="MAD">MAD (د.م - درهم مغربي)</option>
                <option value="AED">AED (د.إ - درهم إماراتي)</option>
                <option value="KWD">KWD (د.ك - دينار كويتي)</option>
                <option value="USD">USD ($ - US Dollar)</option>
                <option value="EUR">EUR (€ - Euro)</option>
              </select>
            </div>

            {/* Language Selector: Arabic, French, English */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {t.language_lbl}
              </label>
              <select
                value={selectedLang}
                onChange={(e) => setSelectedLang(e.target.value as 'ar' | 'fr' | 'en')}
                className="w-full px-3.5 py-2.5 text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              >
                <option value="ar">العربية (Arabic - RTL)</option>
                <option value="fr">Français (French - LTR)</option>
                <option value="en">English (English - LTR)</option>
              </select>
            </div>

            {/* VAT Rate */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {t.vat_rate}
              </label>
              <input
                type="number"
                step="any"
                disabled={!showTaxOnInvoice}
                value={taxRate}
                onChange={(e) => setTaxRate(parseFloat(e.target.value) || 0)}
                className="w-full px-3.5 py-2.5 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl disabled:opacity-50"
              />
            </div>
          </div>

          {/* Tax Toggle on Invoice (إظهار وحساب الضريبة في الفاتورة ON / OFF) */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                {isAr ? 'الضريبة (في الفاتورة)' : 'Tax / VAT on Invoice'}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {showTaxOnInvoice
                  ? isAr
                    ? `مفعلة (ON): يظهر سطر الضريبة (${taxRate}%) في الفاتورة والمطبوعات`
                    : `ON: Tax (${taxRate}%) is shown on invoices`
                  : isAr
                  ? 'معطلة (OFF): الفاتورة تخرج بالمجموع الفرعي والخصم والمجموع النهائي بدون سطر الضريبة'
                  : 'OFF: Tax row is hidden from invoices and not added'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const next = !showTaxOnInvoice;
                setShowTaxOnInvoice(next);
                updateSettings({ showTaxOnInvoice: next });
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 shrink-0 border ${
                showTaxOnInvoice
                  ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                  : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  showTaxOnInvoice ? 'bg-white' : 'bg-slate-400'
                }`}
              />
              <span>{showTaxOnInvoice ? 'ON' : 'OFF'}</span>
            </button>
          </div>

          {/* Loyalty Points Program Configuration */}
          <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-emerald-600 text-white">
                  <Gift className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                    {isAr
                      ? 'برنامج نقاط الولاء للزبناء (كسب واستبدال عند الدفع)'
                      : isFr
                      ? 'Programme de Points de Fidélité'
                      : 'Customer Loyalty Points Program'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {isAr
                      ? `كل 100 ${currencySymbol} مشتريات = ${loyaltyPointsPer100} نقطة · كل 1 نقطة = ${loyaltyPointValue} ${currencySymbol} خصم`
                      : `Every 100 ${currencySymbol} spent = ${loyaltyPointsPer100} pts · 1 pt = ${loyaltyPointValue} ${currencySymbol} discount`}
                  </div>
                </div>
              </div>

              <label className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={loyaltyEnabled}
                  onChange={(e) => setLoyaltyEnabled(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 rounded"
                />
                <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  {isAr ? 'تفعيل نظام النقاط' : 'Enable Loyalty'}
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? `النقاط المكتسبة لكل 100 ${currencySymbol}` : `Points Earned per 100 ${currencySymbol}`}
                </label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  disabled={!loyaltyEnabled}
                  value={loyaltyPointsPer100}
                  onChange={(e) => setLoyaltyPointsPer100(Math.max(0, parseFloat(e.target.value) || 0))}
                  className="w-full px-3.5 py-2.5 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 rounded-xl disabled:opacity-50"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? `قيمة الخصم لكل 1 نقطة (${currencySymbol})` : `Discount Value per 1 Point (${currencySymbol})`}
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  disabled={!loyaltyEnabled}
                  value={loyaltyPointValue}
                  onChange={(e) => setLoyaltyPointValue(Math.max(0, parseFloat(e.target.value) || 0))}
                  className="w-full px-3.5 py-2.5 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 rounded-xl disabled:opacity-50"
                />
              </div>
            </div>
          </div>

          {/* Receipt Welcome Message & Footer Notes (رسالة ترحيبية وملاحظات أسفل الفاتورة) */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Printer className="w-4 h-4 text-emerald-600" />
                <div>
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                    {isAr
                      ? 'رسالة ترحيبية وملاحظات أسفل الفاتورة (تظهر تلقائياً في الإيصالات)'
                      : 'Receipt Welcome Message & Footer Notes'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {isAr
                      ? 'تُطبع تلقائياً في الإيصالات الحرارية (80mm/58mm)، الفواتير المفصلة، وملفات PDF'
                      : 'Automatically included in thermal prints, detailed invoices, and PDFs'}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Inputs Column */}
              <div className="lg:col-span-2 space-y-3">
                {/* Simplified Tax Invoice Label ON/OFF Toggle */}
                <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                      {isAr ? 'إظهار عبارة "فاتورة ضريبية مبسطة"' : 'Show "Simplified Tax Invoice" Label'}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {showSimplifiedTaxInvoiceLabel
                        ? isAr
                          ? 'مفعل (ON): تظهر عبارة "فاتورة ضريبية مبسطة" أعلى الفاتورة'
                          : 'ON: "Simplified Tax Invoice" appears on receipts'
                        : isAr
                        ? 'معطل (OFF): تخرج الفاتورة بالاسم، العنوان، الهاتف، و ICE بدون جملة الضريبة'
                        : 'OFF: Receipts show Store Name, Address, Phone & ICE without tax invoice label'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !showSimplifiedTaxInvoiceLabel;
                      setShowSimplifiedTaxInvoiceLabel(next);
                      updateSettings({ showSimplifiedTaxInvoiceLabel: next });
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 shrink-0 border ${
                      showSimplifiedTaxInvoiceLabel
                        ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        showSimplifiedTaxInvoiceLabel ? 'bg-white' : 'bg-slate-400'
                      }`}
                    />
                    <span>{showSimplifiedTaxInvoiceLabel ? 'ON' : 'OFF'}</span>
                  </button>
                </div>

                {/* Welcome / Header Message */}
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      {isAr ? 'رسالة ترحيبية (أعلى الفاتورة)' : 'Welcome Message (Receipt Header)'}
                    </label>
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showReceiptHeaderMsg}
                        onChange={(e) => setShowReceiptHeaderMsg(e.target.checked)}
                        className="rounded border-slate-300 text-emerald-600"
                      />
                      <span>{isAr ? 'تفعيل في المطبوعات' : 'Show on receipts'}</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    value={receiptHeaderMsg}
                    onChange={(e) => setReceiptHeaderMsg(e.target.value)}
                    disabled={!showReceiptHeaderMsg}
                    placeholder={
                      isAr
                        ? 'مثال: أهلاً وسهلاً بكم! نتمنى لكم تسوقاً سعيداً...'
                        : 'e.g. Welcome to our store!'
                    }
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl disabled:opacity-50"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {(isAr
                      ? [
                          'أهلاً وسهلاً بكم! تسوقاً سعيداً ومباركاً',
                          'مرحباً بكم في متجرنا · الجودة والخدمة أولاً',
                          'تخفيضات وعروض جديدة في انتظاركم يومياً'
                        ]
                      : [
                          'Welcome! Thank you for shopping with us.',
                          'Fresh quality & best prices every day!'
                        ]
                    ).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        disabled={!showReceiptHeaderMsg}
                        onClick={() => setReceiptHeaderMsg(preset)}
                        className="px-2 py-1 rounded-lg text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-emerald-950/40 transition-colors disabled:opacity-40"
                      >
                        + {preset}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Footer Message / Notes */}
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      {isAr ? 'ملاحظات أسفل الفاتورة (تذييل الإيصال)' : 'Footer Notes (Bottom of Receipt)'}
                    </label>
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showReceiptFooterMsg}
                        onChange={(e) => setShowReceiptFooterMsg(e.target.checked)}
                        className="rounded border-slate-300 text-emerald-600"
                      />
                      <span>{isAr ? 'تفعيل في المطبوعات' : 'Show on receipts'}</span>
                    </label>
                  </div>
                  <textarea
                    rows={2}
                    value={receiptFooterMsg}
                    onChange={(e) => setReceiptFooterMsg(e.target.value)}
                    disabled={!showReceiptFooterMsg}
                    placeholder={
                      isAr
                        ? 'مثال: شكراً لزيارتكم! السلعة المشتراة تُبدّل خلال 48 ساعة مع إحضار الوصل.'
                        : 'e.g. Thank you for your visit! Returns accepted within 48h with receipt.'
                    }
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl disabled:opacity-50"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {(isAr
                      ? [
                          'شكراً لزيارتكم! مرحباً بكم دائماً.',
                          'يمكن استبدال المنتجات خلال 48 ساعة بإحضار الوصل.',
                          'للطلب والتوصيل تواصلوا معنا عبر واتساب.'
                        ]
                      : [
                          'Thank you for visiting! See you again.',
                          'Exchanges accepted within 48 hours with receipt.'
                        ]
                    ).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        disabled={!showReceiptFooterMsg}
                        onClick={() =>
                          setReceiptFooterMsg((prev) =>
                            prev.trim() ? `${prev.trim()}\n${preset}` : preset
                          )
                        }
                        className="px-2 py-1 rounded-lg text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-emerald-950/40 transition-colors disabled:opacity-40"
                      >
                        + {preset}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Live Mini Receipt Preview */}
              <div className="p-3 rounded-2xl bg-white text-slate-900 border border-slate-200 shadow-2xs flex flex-col justify-between text-center text-[10px] font-sans">
                <div>
                  <div className="text-[9px] font-black text-emerald-700 uppercase tracking-wider mb-1.5">
                    {isAr ? 'معاينة الإيصال المطبوع' : 'Live Receipt Preview'}
                  </div>
                  <div className="font-black text-xs text-slate-900 truncate">
                    {storeName || settings.storeName}
                  </div>
                  <div className="text-[9px] text-slate-500 truncate">{address || settings.address}</div>
                  <div className="text-[9px] text-slate-500 font-mono">{phone || settings.phone}</div>
                  {(taxNumber || settings.taxNumber) && (
                    <div className="text-[8px] text-slate-500 font-mono truncate">
                      {taxNumber || settings.taxNumber}
                    </div>
                  )}

                  {showSimplifiedTaxInvoiceLabel && (
                    <div className="mt-1.5 inline-block px-2 py-0.5 rounded bg-slate-100 text-[9px] font-bold text-slate-800">
                      {t.tax_invoice}
                    </div>
                  )}

                  {showReceiptHeaderMsg && receiptHeaderMsg.trim() && (
                    <div className="mt-2 px-2 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold text-[10px] leading-snug">
                      {receiptHeaderMsg}
                    </div>
                  )}

                  <div className="my-2.5 border-y border-dashed border-slate-300 py-2 space-y-1 text-[9px] text-slate-500">
                    <div className="flex justify-between">
                      <span>{isAr ? 'حليب × 2' : 'Item × 2'}</span>
                      <span className="font-mono font-bold text-slate-800">
                        16.00 {currencySymbol}
                      </span>
                    </div>
                    {showTaxOnInvoice && (
                      <div className="flex justify-between text-slate-500">
                        <span>{isAr ? 'الضريبة:' : 'Tax:'}</span>
                        <span className="font-mono font-bold">
                          {(16 * ((Number(taxRate) || 0) / 100)).toFixed(2)} {currencySymbol}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between font-black text-slate-900 pt-1 border-t border-slate-100">
                      <span>{isAr ? 'المجموع النهائي' : 'Total'}</span>
                      <span className="font-mono">
                        {(showTaxOnInvoice ? 16 * (1 + (Number(taxRate) || 0) / 100) : 16).toFixed(2)} {currencySymbol}
                      </span>
                    </div>
                  </div>
                </div>

                {showReceiptFooterMsg && receiptFooterMsg.trim() ? (
                  <div className="text-[10px] text-slate-600 whitespace-pre-line leading-relaxed pt-1">
                    {receiptFooterMsg}
                  </div>
                ) : (
                  <div className="text-[9px] text-slate-400 italic pt-1">
                    {isAr ? '(لا توجد ملاحظات سفلية مفعّلة)' : '(Footer notes hidden)'}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Sound Effects Toggle */}
          <div className="pt-2 flex items-center justify-between">
            <div className="flex items-center gap-2">
              {enableSoundEffects ? (
                <Volume2 className="w-5 h-5 text-emerald-600" />
              ) : (
                <VolumeX className="w-5 h-5 text-slate-400 dark:text-slate-300" />
              )}
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  {t.sounds}
                </div>
                <div className="text-[11px] text-slate-400">
                  {isAr ? 'صوت مسح الباركود، رنين إتمام الدفع وفتح الدرج' : 'Tactile audio beeps and payment chimes'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setEnableSoundEffects(!enableSoundEffects)}
              className={`w-12 h-6 rounded-full transition-colors relative ${
                enableSoundEffects ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <div
                className={`w-5 h-5 bg-white rounded-full absolute top-0.5 transition-transform ${
                  enableSoundEffects ? 'translate-x-6.5 rtl:-translate-x-6.5' : 'translate-x-0.5 rtl:-translate-x-0.5'
                }`}
              />
            </button>
          </div>

          {/* Low-Stock Push & Visual Alerts Configuration */}
          <div className="pt-4 mt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BellRing className="w-5 h-5 text-amber-500" />
                <div>
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                    {isAr
                      ? 'تنبيهات نفاد المخزون (Push Notifications & إشعارات بصرية)'
                      : 'Low-Stock Push & Visual Notifications'}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {isAr
                      ? 'تنبيهات فورية عند نزول أي منتج تحت الحد الأدنى حتى خارج شاشة المخزون'
                      : 'Instant alerts whenever any item drops below reorder threshold on any screen'}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {notificationPermission !== 'unsupported' && notificationPermission !== 'granted' && (
                  <button
                    type="button"
                    onClick={() => void requestNotificationPermission()}
                    className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black transition-colors"
                  >
                    {notificationPermission === 'denied'
                      ? isAr
                        ? 'الإشعارات محظورة بالمتصفح'
                        : 'Blocked in Browser'
                      : isAr
                      ? 'تفعيل إشعارات المتصفح (Push)'
                      : 'Allow Browser Push'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void triggerTestStockAlert()}
                  className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-black transition-colors"
                >
                  {isAr ? 'إرسال تنبيه تجريبي الآن' : 'Test Stock Alert'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              <label className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {isAr ? 'الإشعارات البصرية العائمة' : 'Floating Visual Alerts'}
                </span>
                <input
                  type="checkbox"
                  checked={enableLowStockVisualAlerts}
                  onChange={(e) => setEnableLowStockVisualAlerts(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 rounded"
                />
              </label>

              <label className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {isAr ? 'إشعارات الدفع (Push)' : 'Browser Push Alerts'}
                </span>
                <input
                  type="checkbox"
                  checked={enableLowStockPushNotifications}
                  onChange={(e) => setEnableLowStockPushNotifications(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 rounded"
                />
              </label>

              <label className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {isAr ? 'نغمة تنبيه عند النقص' : 'Audio Chime on Low Stock'}
                </span>
                <input
                  type="checkbox"
                  checked={enableLowStockAudioAlert}
                  onChange={(e) => setEnableLowStockAudioAlert(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 rounded"
                />
              </label>
            </div>
          </div>

          {/* Anti-Theft & Loss Prevention Configuration */}
          <div className="pt-4 mt-2 border-t border-rose-200/80 dark:border-rose-900/50 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                <div>
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                    {isAr
                      ? 'نظام تنبيه السرقة وحماية الصندوق والمخزون (Anti-Theft)'
                      : 'Anti-Theft, Shrinkage & Cash Fraud Alert System'}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {isAr
                      ? 'كشف تلقائي لعجز الصندوق، السحوبات النقدية الكبيرة، الخصومات المفرطة، الاسترجاعات المشبوهة وإفراغ الفاتورة'
                      : 'Auto-detects drawer shortage, large pay-outs, excessive discounts, refunds & cart voids'}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void triggerTestTheftAlert()}
                  className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black flex items-center gap-1.5 transition-colors"
                >
                  <Siren className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تجربة تنبيه السرقة والصافرة' : 'Test Theft Siren'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent('kadi:open-theft-security'))}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-[11px] font-bold transition-colors"
                >
                  {isAr
                    ? `مركز الأمان (${unresolvedTheftAlerts.length})`
                    : `Security Center (${unresolvedTheftAlerts.length})`}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <label className="p-3 rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  {isAr ? 'تفعيل مراقبة السرقة' : 'Enable Anti-Theft'}
                </span>
                <input
                  type="checkbox"
                  checked={theftSettings.enabled}
                  onChange={(e) =>
                    setTheftSettings((prev) => ({ ...prev, enabled: e.target.checked }))
                  }
                  className="w-4 h-4 text-rose-600 rounded"
                />
              </label>

              <label className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {isAr ? 'تشغيل صافرة الإنذار' : 'Enable Siren Sound'}
                </span>
                <input
                  type="checkbox"
                  checked={theftSettings.enableSirenSound}
                  onChange={(e) =>
                    setTheftSettings((prev) => ({ ...prev, enableSirenSound: e.target.checked }))
                  }
                  className="w-4 h-4 text-rose-600 rounded"
                />
              </label>

              <label className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {isAr ? 'إشعار دفع فوري (Push)' : 'Push Notification'}
                </span>
                <input
                  type="checkbox"
                  checked={theftSettings.enablePushNotification}
                  onChange={(e) =>
                    setTheftSettings((prev) => ({
                      ...prev,
                      enablePushNotification: e.target.checked
                    }))
                  }
                  className="w-4 h-4 text-rose-600 rounded"
                />
              </label>

              <label className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {isAr ? 'قفل الإغلاق برمز المدير' : 'Require Manager PIN'}
                </span>
                <input
                  type="checkbox"
                  checked={theftSettings.requireManagerPinToDismiss}
                  onChange={(e) =>
                    setTheftSettings((prev) => ({
                      ...prev,
                      requireManagerPinToDismiss: e.target.checked
                    }))
                  }
                  className="w-4 h-4 text-rose-600 rounded"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  {isAr
                    ? `حد عجز الصندوق (${currencySymbol})`
                    : `Cash Shortage Threshold (${currencySymbol})`}
                </label>
                <input
                  type="number"
                  min="1"
                  value={theftSettings.cashShortageThreshold}
                  onChange={(e) =>
                    setTheftSettings((prev) => ({
                      ...prev,
                      cashShortageThreshold: Math.max(1, Number(e.target.value) || 0)
                    }))
                  }
                  className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-900 dark:text-white"
                />
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  {isAr
                    ? `حد السحب النقدي المشبوه (${currencySymbol})`
                    : `Large Cash Pay-Out (${currencySymbol})`}
                </label>
                <input
                  type="number"
                  min="1"
                  value={theftSettings.suspiciousPayoutThreshold}
                  onChange={(e) =>
                    setTheftSettings((prev) => ({
                      ...prev,
                      suspiciousPayoutThreshold: Math.max(1, Number(e.target.value) || 0)
                    }))
                  }
                  className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-900 dark:text-white"
                />
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  {isAr
                    ? `حد تنبيه الاسترجاع (${currencySymbol})`
                    : `Suspicious Refund (${currencySymbol})`}
                </label>
                <input
                  type="number"
                  min="1"
                  value={theftSettings.suspiciousRefundThreshold}
                  onChange={(e) =>
                    setTheftSettings((prev) => ({
                      ...prev,
                      suspiciousRefundThreshold: Math.max(1, Number(e.target.value) || 0)
                    }))
                  }
                  className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-900 dark:text-white"
                />
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  {isAr ? 'حد الخصم المفرط (%)' : 'Excessive Discount (%)'}
                </label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={theftSettings.highDiscountPercentThreshold}
                  onChange={(e) =>
                    setTheftSettings((prev) => ({
                      ...prev,
                      highDiscountPercentThreshold: Math.min(100, Math.max(1, Number(e.target.value) || 0))
                    }))
                  }
                  className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-900 dark:text-white"
                />
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  {isAr ? 'حد عجز المخزون (وحدات)' : 'Stock Shrinkage (Units)'}
                </label>
                <input
                  type="number"
                  min="1"
                  value={theftSettings.stockShrinkageUnitsThreshold}
                  onChange={(e) =>
                    setTheftSettings((prev) => ({
                      ...prev,
                      stockShrinkageUnitsThreshold: Math.max(1, Number(e.target.value) || 0)
                    }))
                  }
                  className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-900 dark:text-white"
                />
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  {isAr
                    ? `حد إلغاء السلة الجارية (${currencySymbol})`
                    : `Cart Void Threshold (${currencySymbol})`}
                </label>
                <input
                  type="number"
                  min="1"
                  value={theftSettings.cartVoidAmountThreshold}
                  onChange={(e) =>
                    setTheftSettings((prev) => ({
                      ...prev,
                      cartVoidAmountThreshold: Math.max(1, Number(e.target.value) || 0)
                    }))
                  }
                  className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-900 dark:text-white"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Zakat al-Tijarah & 85g Gold / 595g Silver Nisab Settings (إعدادات زكاة التجارة والنصاب) */}
        <div className={`${settingsPage === 'zakat' ? '' : 'hidden'} p-6 rounded-3xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/60 shadow-xs space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <Scale className="w-4 h-4 text-amber-500" />
              <span>
                {zakatNisabType === 'silver'
                  ? (isAr ? 'إعدادات زكاة التجارة ونصاب الفضة (595 جرام)' : 'Trade Zakat & 595g Silver Nisab Settings')
                  : (isAr ? 'إعدادات زكاة التجارة ونصاب الذهب (85 جرام)' : 'Trade Zakat & 85g Gold Nisab Settings')}
              </span>
            </h3>

            <div className="flex flex-wrap items-center gap-2">
              {/* Compact [ الذهب | الفضة ] Toggle (الذهب في اليسار والفضة في اليمين) */}
              <div
                dir="ltr"
                role="group"
                aria-label={isAr ? 'نوع النصاب: الذهب أو الفضة' : 'Nisab Type: Gold or Silver'}
                className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-amber-200/80 dark:border-amber-800/70"
              >
                <button
                  type="button"
                  onClick={() => handleToggleNisabType('gold')}
                  className={`px-3 py-1 rounded-lg text-xs font-extrabold transition-colors ${
                    zakatNisabType === 'gold'
                      ? 'bg-amber-500 text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {isAr ? 'الذهب' : 'Gold'}
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleNisabType('silver')}
                  className={`px-3 py-1 rounded-lg text-xs font-extrabold transition-colors ${
                    zakatNisabType === 'silver'
                      ? 'bg-amber-500 text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {isAr ? 'الفضة' : 'Silver'}
                </button>
              </div>

              <span className="px-3 py-1 rounded-full text-xs font-black bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-300/70 dark:border-amber-800 tabular-nums">
                {isAr ? 'النصاب الحالي:' : 'Current Nisab:'} {dynamicNisabValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {currencySymbol}
              </span>
            </div>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {zakatNisabType === 'silver'
              ? (isAr
                  ? 'حدّث سعر غرام الفضة وفق السعر الجاري في السوق ليتم احتساب قيمة النصاب الشرعي لزكاة عروض التجارة (595 جرام × سعر الفضة) تلقائياً في التقارير.'
                  : 'Update the current price per gram of silver so the 595g Nisab threshold for trade Zakat updates dynamically in Analytics.')
              : (isAr
                  ? 'حدّث سعر غرام الذهب (عيار 24) وفق السعر الجاري في السوق ليتم احتساب قيمة النصاب الشرعي لزكاة عروض التجارة (85 جرام × سعر الذهب) تلقائياً في التقارير.'
                  : 'Update the current price per gram of 24K gold so the 85g Nisab threshold for trade Zakat updates dynamically in Analytics.')}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Single Active Metal Price per Gram (Gold OR Silver — keeps both stored in background) */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {zakatNisabType === 'silver'
                  ? (isAr ? `سعر غرام الفضة (${currencySymbol} / جم) *` : `Silver Price per Gram (${currencySymbol}/g) *`)
                  : (isAr ? `سعر غرام الذهب (${currencySymbol} / جم) *` : `Gold Price per Gram (${currencySymbol}/g) *`)}
              </label>
              <div className="relative">
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={activeMetalPricePerGram === 0 ? '' : activeMetalPricePerGram}
                  placeholder={zakatNisabType === 'silver' ? '12' : '750'}
                  onChange={(e) => {
                    const val = e.target.value === '' ? 0 : Math.max(0, parseFloat(e.target.value) || 0);
                    if (zakatNisabType === 'silver') {
                      setSilverPricePerGram(val);
                      updateSettings({ zakatNisabType: 'silver', silverPricePerGram: val });
                      scheduleZakatSupabaseSync({
                        nisabType: 'silver',
                        goldPrice: goldPricePerGram,
                        silverPrice: val
                      });
                    } else {
                      setGoldPricePerGram(val);
                      updateSettings({ zakatNisabType: 'gold', goldPricePerGram: val });
                      scheduleZakatSupabaseSync({
                        nisabType: 'gold',
                        goldPrice: val,
                        silverPrice: silverPricePerGram
                      });
                    }
                  }}
                  className="w-full px-3.5 py-2.5 text-sm font-mono font-black bg-amber-50/50 dark:bg-amber-950/20 border border-amber-300 dark:border-amber-800 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:border-amber-500 tabular-nums"
                />
                <span className="absolute end-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-amber-600">
                  {currencySymbol}/g
                </span>
              </div>
              <div className="text-[10px] text-slate-400 mt-1">
                {zakatNisabType === 'silver'
                  ? (isAr ? 'يتحدث النصاب (595 جم) مباشرة عند التعديل' : 'Updates 595g Nisab immediately')
                  : (isAr ? 'يتحدث النصاب (85 جم) مباشرة عند التعديل' : 'Updates 85g Nisab immediately')}
              </div>
            </div>

            {/* Cash Reserve on Hand / Bank for Zakat */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? `السيولة النقدية التجارية (${currencySymbol})` : `Business Cash Liquidity (${currencySymbol})`}
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={zakatCashOnHand === 0 ? '' : zakatCashOnHand}
                placeholder="0.00"
                onChange={(e) => {
                  const val = e.target.value === '' ? 0 : Math.max(0, parseFloat(e.target.value) || 0);
                  setZakatCashOnHand(val);
                  updateSettings({ zakatCashOnHand: val });
                }}
                className="w-full px-3.5 py-2.5 text-sm font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl tabular-nums"
              />
              <div className="text-[10px] text-slate-400 mt-1">
                {isAr ? 'النقد في الصندوق والبنك المخصص للتجارة' : 'Cash in register/bank for trade'}
              </div>
            </div>

            {/* Deductible Supplier Debts */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? `ديون الموردين المستحقة عليك (${currencySymbol})` : `Supplier Payables to Deduct (${currencySymbol})`}
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={zakatPayableDebts === 0 ? '' : zakatPayableDebts}
                placeholder="0.00"
                onChange={(e) => {
                  const val = e.target.value === '' ? 0 : Math.max(0, parseFloat(e.target.value) || 0);
                  setZakatPayableDebts(val);
                  updateSettings({ zakatPayableDebts: val });
                }}
                className="w-full px-3.5 py-2.5 text-sm font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl tabular-nums"
              />
              <div className="text-[10px] text-slate-400 mt-1">
                {isAr ? 'تُخصم من وعاء الزكاة قبل الحساب' : 'Subtracted from Zakatable base'}
              </div>
            </div>
          </div>

          {/* Live Dynamic Formula Banner */}
          <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-xs shrink-0">
                <Coins className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-extrabold text-amber-950 dark:text-amber-200">
                  {isAr ? 'معادلة النصاب الشرعي لزكاة التجارة:' : 'Dynamic Trade Zakat Nisab Formula:'}
                </div>
                <div className="text-[11px] font-mono font-bold text-amber-800 dark:text-amber-300 mt-0.5 tabular-nums">
                  {activeNisabGrams} g × {Number(activeMetalPricePerGram || 0).toFixed(2)} {currencySymbol} ={' '}
                  <span className="text-sm font-black underline">
                    {dynamicNisabValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {currencySymbol}
                  </span>
                </div>
              </div>
            </div>

            <div className="text-[11px] font-bold text-amber-900 dark:text-amber-200 bg-white/80 dark:bg-slate-900/80 px-3 py-1.5 rounded-xl border border-amber-200/80 dark:border-amber-800">
              {isAr ? 'نسبة الزكاة الواجبة: 2.5% (ربع العشر)' : 'Zakat Rate: 2.5% (1/40)'}
            </div>
          </div>

          {/* Middle Card: Hijri Hawl Tracking (الحول الهجري) */}
          <HijriHawlCard
            settings={settings}
            updateSettings={updateSettings}
            language={language}
          />

          {/* Live Automatic Zakat Calculation When BOTH Hawl Completed AND Nisab Exceeded */}
          <div
            className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              zakatSummary.isZakatDueNow
                ? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800'
                : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
            }`}
          >
            <div className="space-y-1">
              <div className="text-xs font-black text-slate-900 dark:text-white">
                {zakatSummary.isZakatDueNow
                  ? (isAr
                      ? 'الحساب الآلي: اكتمل الحول وتجاوز الوعاء النصاب — الزكاة المستحقة (2.5%)'
                      : 'Auto Calculation: Hawl Complete & Nisab Exceeded — Zakat Due (2.5%)')
                  : zakatSummary.hasReachedNisab
                  ? (isAr
                      ? `الوعاء تجاوز النصاب، بانتظار اكتمال الحول الهجري (${zakatSummary.hawl?.statusTextAr || ''})`
                      : `Nisab Reached, Awaiting Hijri Hawl (${zakatSummary.hawl?.statusTextEn || ''})`)
                  : (isAr
                      ? `الحساب الآلي: الوعاء الزكوي لم يبلغ نصاب ${activeNisabGrams} جرام بعد`
                      : `Auto Calculation: Zakatable Base Below ${activeNisabGrams}g Nisab`)}
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-400 font-medium flex flex-wrap gap-2">
                <span>
                  {isAr ? 'المخزون:' : 'Stock:'}{' '}
                  <strong className="font-mono">{zakatSummary.selectedInventoryValue.toFixed(2)}</strong>
                </span>
                <span>+</span>
                <span>
                  {isAr ? 'الكريدي:' : 'Credit:'}{' '}
                  <strong className="font-mono">{zakatSummary.receivablesTotal.toFixed(2)}</strong>
                </span>
                <span>+</span>
                <span>
                  {isAr ? 'السيولة:' : 'Cash:'}{' '}
                  <strong className="font-mono">{zakatSummary.cashOnHand.toFixed(2)}</strong>
                </span>
                <span>−</span>
                <span>
                  {isAr ? 'الديون:' : 'Debts:'}{' '}
                  <strong className="font-mono">{zakatSummary.payableDebts.toFixed(2)}</strong>
                </span>
                <span>=</span>
                <strong className="font-mono text-slate-900 dark:text-white">
                  {zakatSummary.zakatableBase.toFixed(2)} {currencySymbol}
                </strong>
              </div>
            </div>

            {zakatSummary.isZakatDueNow ? (
              <div className="text-end shrink-0">
                <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                  {isAr ? 'الزكاة الواجبة آلياً (2.5%):' : 'Auto Zakat Due (2.5%):'}
                </div>
                <div className="text-xl font-black font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                  {zakatSummary.zakatDue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {currencySymbol}
                </div>
                <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 font-mono">
                  +{zakatSummary.excessOverNisab.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {isAr ? 'فوق النصاب' : 'over Nisab'}
                </div>
              </div>
            ) : (
              <div className="text-end shrink-0">
                <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                  {isAr ? 'حالة الزكاة:' : 'Zakat Status:'}
                </div>
                <div className="text-sm font-black text-slate-500 dark:text-slate-400">
                  {isAr ? 'غير مستحقة حالياً' : 'Not Due Yet'}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Smart Assistant 4-Style Theme Switcher (ستايل المساعد الذكي) */}
        <div className={settingsPage === 'theme_palettes' ? '' : 'hidden'}>
          <AiAssistantThemeSettingsCard />
        </div>

        {/* Theme Mode & Auto Eye Comfort Switching (الوضع الليلي الحقيقي وراحة العين) */}
        <div className={`${settingsPage === 'theme_palettes' ? '' : 'hidden'} p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4`}>
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <Moon className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
              <span>{isAr ? 'مظهر التطبيق — الوضع الليلي الحقيقي وراحة العين' : 'Theme & True Dark Eye Comfort'}</span>
            </h3>
            <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800/70 px-2.5 py-0.5 rounded-full">
              {themeMode === 'auto_system'
                ? (isAr ? 'تلقائي حسب الجهاز' : 'Auto System')
                : themeMode === 'auto_time'
                ? (isAr ? 'ليلي تلقائي (19:00 - 06:00)' : 'Auto Night Comfort')
                : themeMode === 'dark'
                ? (isAr ? 'وضع ليلي حقيقي (مفعل)' : 'True Dark Mode')
                : (isAr ? 'وضع فاتح دائم' : 'Light')}
            </span>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {isAr
              ? 'الوضع الليلي الحقيقي (True Dark Mode) يوفر خلفية داكنة عميقة مع تباين محسّن للنصوص والأيقونات لتقليل إجهاد العين في بيئات العمل المظلمة، مع إمكانية التبديل في أي وقت.'
              : 'True Dark Mode provides deep OLED charcoal surfaces with high-contrast text and icons to reduce eye strain in dark work environments.'}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            {[
              {
                id: 'auto_system' as ThemeMode,
                title: isAr ? 'تلقائي حسب نظام الجهاز' : 'Device System',
                desc: isAr ? 'يتطابق مع مظهر الهاتف/الكمبيوتر' : 'Matches device dark/light setting',
                icon: Sparkles
              },
              {
                id: 'auto_time' as ThemeMode,
                title: isAr ? 'تلقائي ليلي لراحة العين' : 'Night Eye Comfort',
                desc: isAr ? 'مظلم ليلاً (19:00 - 06:00)' : 'Dark from 19:00 to 06:00',
                icon: Moon
              },
              {
                id: 'light' as ThemeMode,
                title: isAr ? 'وضع فاتح دائم' : 'Light Mode',
                desc: isAr ? 'مظهر ناصع ومشرق دائماً' : 'Always bright light theme',
                icon: Sun
              },
              {
                id: 'dark' as ThemeMode,
                title: isAr ? 'الوضع الليلي الحقيقي (موصى به)' : 'True Dark Mode',
                desc: isAr ? 'داكن عميق مع تباين عالٍ للنصوص والأيقونات' : 'Deep dark OLED + high-contrast text & icons',
                icon: Moon
              }
            ].map((mode) => {
              const isSelected = themeMode === mode.id;
              const Icon = mode.icon;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setThemeMode(mode.id)}
                  className={`p-3.5 rounded-2xl border text-start transition-all ${
                    isSelected
                      ? 'border-emerald-600 dark:border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/50 shadow-xs ring-2 ring-emerald-500/25'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/70 hover:border-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 flex items-center justify-center shadow-2xs">
                      <Icon className={`w-4 h-4 ${isSelected ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-300'}`} />
                    </div>
                    {isSelected && (
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    )}
                  </div>
                  <div className="font-extrabold text-xs text-slate-900 dark:text-white">
                    {mode.title}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {mode.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* App Palettes Studio & Custom Color Switcher (إنشاء والتبديل بين لوحات الألوان) */}
        <div
          id="palette-studio"
          className={`${settingsPage === 'theme_palettes' ? '' : 'hidden'} p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <Palette className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>{isAr ? 'استوديو الباليت — إنشاء لوحات ألوان للتطبيق والتبديل بينها' : 'App Color Palettes & Custom Theme Studio'}</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isAr
                  ? 'بدّل بضغطة واحدة بين لوحات الألوان الجاهزة أو أنشئ باليت خاصة بك بألوانك المفضلة للأزرار والخلفيات الليلية.'
                  : 'Switch instantly between built-in palettes or create your own custom color palette.'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => (showPaletteCreator ? setShowPaletteCreator(false) : openNewPaletteCreator())}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-all active:scale-95 shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{showPaletteCreator ? (isAr ? 'إغلاق الاستوديو' : 'Close Studio') : (isAr ? 'إنشاء باليت جديدة' : 'New Palette')}</span>
            </button>
          </div>

          {paletteToast && (
            <div className="px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>{paletteToast}</span>
            </div>
          )}

          {/* Create / Edit Palette Studio Form */}
          {showPaletteCreator && (
            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-emerald-300/70 dark:border-emerald-700/70 space-y-4 animate-in fade-in">
              <div className="flex items-center justify-between">
                <div className="font-extrabold text-xs text-slate-900 dark:text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>
                    {editingPaletteId
                      ? (isAr ? 'تعديل الباليت المخصصة' : 'Edit Custom Palette')
                      : (isAr ? 'تصميم باليت ألوان جديدة للتطبيق' : 'Design New App Palette')}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Controls */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        {isAr ? 'اسم الباليت *' : 'Palette Name *'}
                      </label>
                      <input
                        type="text"
                        value={palName}
                        onChange={(e) => setPalName(e.target.value)}
                        placeholder={isAr ? 'مثال: باليت متجري الليلي' : 'e.g. Store Midnight'}
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        {isAr ? 'وضع الإضاءة المفضل عند التفعيل' : 'Preferred Mode on Switch'}
                      </label>
                      <select
                        value={palPreferredMode}
                        onChange={(e) => setPalPreferredMode(e.target.value as 'keep' | 'dark' | 'light')}
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white"
                      >
                        <option value="keep">{isAr ? 'الحفاظ على الوضع الحالي (ليلي/فاتح)' : 'Keep Current Light/Dark'}</option>
                        <option value="dark">{isAr ? 'تفعيل الوضع الليلي الحقيقي تلقائياً' : 'Force True Dark Mode'}</option>
                        <option value="light">{isAr ? 'تفعيل الوضع الفاتح تلقائياً' : 'Force Light Mode'}</option>
                      </select>
                    </div>
                  </div>

                  {/* Brand Quick Swatches */}
                  <div>
                    <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                      {isAr ? 'اختيار سريع للألوان الرئيسية:' : 'Quick Brand Swatches:'}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {[
                        { p: '#059669', a: '#10b981', label: 'زمردي' },
                        { p: '#2563eb', a: '#38bdf8', label: 'أزرق' },
                        { p: '#7c3aed', a: '#c084fc', label: 'بنفسجي' },
                        { p: '#d97706', a: '#fbbf24', label: 'ذهبي' },
                        { p: '#e11d48', a: '#fb7185', label: 'ياقوتي' },
                        { p: '#0d9488', a: '#2dd4bf', label: 'تركواز' },
                        { p: '#ea580c', a: '#fb923c', label: 'برتقالي' },
                        { p: '#4f46e5', a: '#818cf8', label: 'نيلي' }
                      ].map((sw) => (
                        <button
                          key={sw.p}
                          type="button"
                          onClick={() => {
                            setPalPrimary(sw.p);
                            setPalAccent(sw.a);
                          }}
                          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-all ${
                            palPrimary.toLowerCase() === sw.p
                              ? 'border-emerald-500 bg-white dark:bg-slate-900 shadow-2xs ring-2 ring-emerald-500/20'
                              : 'border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/60 hover:border-slate-400'
                          }`}
                        >
                          <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: sw.p }} />
                          <span className="text-slate-700 dark:text-slate-200">{sw.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 4 Fine Color Pickers */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <label className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 cursor-pointer block">
                      <span className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1.5">
                        {isAr ? 'اللون الرئيسي' : 'Primary Color'}
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={palPrimary}
                          onChange={(e) => setPalPrimary(e.target.value)}
                          className="w-8 h-8 rounded-lg cursor-pointer border-0 bg-transparent p-0"
                        />
                        <span className="font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200 uppercase">
                          {palPrimary}
                        </span>
                      </div>
                    </label>

                    <label className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 cursor-pointer block">
                      <span className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1.5">
                        {isAr ? 'اللون المميز' : 'Accent Color'}
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={palAccent}
                          onChange={(e) => setPalAccent(e.target.value)}
                          className="w-8 h-8 rounded-lg cursor-pointer border-0 bg-transparent p-0"
                        />
                        <span className="font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200 uppercase">
                          {palAccent}
                        </span>
                      </div>
                    </label>

                    <label className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 cursor-pointer block">
                      <span className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1.5">
                        {isAr ? 'الخلفية الليلية' : 'Dark Canvas'}
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={palDarkBg}
                          onChange={(e) => setPalDarkBg(e.target.value)}
                          className="w-8 h-8 rounded-lg cursor-pointer border-0 bg-transparent p-0"
                        />
                        <span className="font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200 uppercase">
                          {palDarkBg}
                        </span>
                      </div>
                    </label>

                    <label className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 cursor-pointer block">
                      <span className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1.5">
                        {isAr ? 'لون البطاقات' : 'Dark Card'}
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={palDarkCard}
                          onChange={(e) => setPalDarkCard(e.target.value)}
                          className="w-8 h-8 rounded-lg cursor-pointer border-0 bg-transparent p-0"
                        />
                        <span className="font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200 uppercase">
                          {palDarkCard}
                        </span>
                      </div>
                    </label>
                  </div>

                  {/* Quick Dark Surface Presets */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                      {isAr ? 'خلفيات ليلية جاهزة:' : 'Dark Surfaces:'}
                    </span>
                    {[
                      { bg: '#04060a', card: '#0a0f18', label: 'OLED أسود عميق' },
                      { bg: '#04070f', card: '#0a1120', label: 'كحلي ليلي' },
                      { bg: '#06050e', card: '#100c1f', label: 'ليلكي غامق' },
                      { bg: '#090704', card: '#14100a', label: 'إسبريسو دافئ' },
                      { bg: '#040907', card: '#091410', label: 'غابة داكنة' }
                    ].map((surf) => (
                      <button
                        key={surf.label}
                        type="button"
                        onClick={() => {
                          setPalDarkBg(surf.bg);
                          setPalDarkCard(surf.card);
                        }}
                        className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:border-emerald-500 flex items-center gap-1.5"
                      >
                        <span className="w-2.5 h-2.5 rounded-full border border-slate-500" style={{ backgroundColor: surf.card }} />
                        <span>{surf.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Mini Preview */}
                <div className="lg:col-span-5 flex flex-col justify-between gap-3">
                  <div
                    className="p-4 rounded-2xl border shadow-sm space-y-3"
                    style={{
                      backgroundColor: palDarkBg,
                      borderColor: `${palPrimary}44`
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-300">
                        {isAr ? 'معاينة فورية للباليت' : 'Live Palette Preview'}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-extrabold"
                        style={{ backgroundColor: `${palPrimary}26`, color: palAccent }}
                      >
                        {palName || (isAr ? 'باليت جديدة' : 'New Palette')}
                      </span>
                    </div>

                    <div
                      className="p-3 rounded-xl border space-y-2.5"
                      style={{
                        backgroundColor: palDarkCard,
                        borderColor: `${palAccent}33`
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-extrabold text-white">
                          {settings.storeName}
                        </div>
                        <div className="font-mono text-xs font-black" style={{ color: palAccent }}>
                          245.00 {currencySymbol}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className="flex-1 py-1.5 rounded-lg text-center text-[11px] font-extrabold text-white"
                          style={{ backgroundColor: palPrimary }}
                        >
                          {isAr ? 'إتمام البيع' : 'Checkout'}
                        </span>
                        <span
                          className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border"
                          style={{ borderColor: palAccent, color: palAccent }}
                        >
                          {isAr ? 'فاتورة' : 'Receipt'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowPaletteCreator(false);
                        setEditingPaletteId(null);
                      }}
                      className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      {isAr ? 'إلغاء' : 'Cancel'}
                    </button>
                    <button
                      type="button"
                      onClick={handleSavePalette}
                      disabled={!palName.trim()}
                      className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs"
                    >
                      <Check className="w-4 h-4" />
                      <span>
                        {editingPaletteId
                          ? (isAr ? 'حفظ التعديلات وتفعيل' : 'Save & Apply')
                          : (isAr ? 'إنشاء وتفعيل الباليت الآن' : 'Create & Activate')}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Palette Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {allPalettes.map((pal) => {
              const isCurrent = pal.id === activePalette.id;
              return (
                <div
                  key={pal.id}
                  onClick={() => selectPalette(pal.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      selectPalette(pal.id);
                    }
                  }}
                  className={`p-3.5 rounded-2xl border text-start cursor-pointer transition-all flex flex-col justify-between gap-3 ${
                    isCurrent
                      ? 'border-emerald-600 dark:border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 ring-2 ring-emerald-500/25 shadow-xs'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/60 hover:border-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-extrabold text-xs text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                        <span>{isAr ? pal.name : pal.nameEn || pal.name}</span>
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {pal.isBuiltIn
                          ? isAr ? 'باليت أساسية' : 'Built-in Preset'
                          : isAr ? 'باليت مخصصة' : 'Custom Palette'}
                      </div>
                    </div>

                    {isCurrent ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black shrink-0 flex items-center gap-1">
                        <Check className="w-3 h-3" />
                        <span>{isAr ? 'مفعّلة' : 'Active'}</span>
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-bold shrink-0">
                        {isAr ? 'تبديل' : 'Apply'}
                      </span>
                    )}
                  </div>

                  {/* Color Swatch Strip */}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-6 h-6 rounded-lg border border-white/50 dark:border-slate-900 shadow-2xs"
                        style={{ backgroundColor: pal.primaryColor }}
                        title="Primary"
                      />
                      <span
                        className="w-6 h-6 rounded-lg border border-white/50 dark:border-slate-900 shadow-2xs"
                        style={{ backgroundColor: pal.accentColor }}
                        title="Accent"
                      />
                      <span
                        className="w-6 h-6 rounded-lg border border-slate-300 dark:border-slate-600 shadow-2xs"
                        style={{ backgroundColor: pal.darkCardColor }}
                        title="Dark Card"
                      />
                      <span
                        className="w-6 h-6 rounded-lg border border-slate-300 dark:border-slate-600 shadow-2xs"
                        style={{ backgroundColor: pal.darkBgColor }}
                        title="Dark Background"
                      />
                    </div>

                    <div
                      className="flex items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => openNewPaletteCreator(pal)}
                        className="p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors"
                        title={isAr ? 'نسخ وتخصيص باليت جديدة' : 'Duplicate & customize'}
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>

                      {!pal.isBuiltIn && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditPalette(pal)}
                            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 transition-colors"
                            title={isAr ? 'تعديل الباليت' : 'Edit palette'}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteCustomPalette(pal.id)}
                            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-colors"
                            title={isAr ? 'حذف الباليت' : 'Delete palette'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* User Management & Security PIN Protection (إدارة المستخدمين والصلاحيات وحماية الأقسام) */}
        <div className={`${settingsPage === 'users' ? '' : 'hidden'} p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-600" />
                <span>{isAr ? 'إدارة المستخدمين والصلاحيات وحماية الأقسام' : 'User Management, Roles & PIN Protection'}</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {isAr
                  ? 'إضافة مستخدمين بصلاحيات (مدير / كاشير)، وتفعيل حماية الدخول للمخزون والإعدادات برمز PIN.'
                  : 'Manage staff roles (Manager / Cashier) and protect Inventory & Settings with a PIN.'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAddUserModal(!showAddUserModal)}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-2xs transition-all active:scale-95 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isAr ? '+ إضافة مستخدم جديد' : '+ Add User'}</span>
            </button>
          </div>

          {/* Section Protection Toggles */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-500" />
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {isAr ? 'حماية المخزون برمز PIN' : 'Protect Inventory with PIN'}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {isAr ? 'طلب الرمز السري عند الدخول للمخزون' : 'Require PIN to view/adjust stock'}
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={protectInventoryWithPin}
                onChange={(e) => {
                  const val = e.target.checked;
                  setProtectInventoryWithPin(val);
                  updateSettings({ protectInventoryWithPin: val });
                }}
                className="w-4 h-4 text-emerald-600 rounded cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-emerald-500" />
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {isAr ? 'إلغاء الحماية على الإعدادات والكود السري' : 'Settings & Secret Code Open Access'}
                  </div>
                  <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                    {isAr
                      ? 'تم إلغاء القفل برقم سري على الإعدادات للوصول المباشر والتعديل'
                      : 'PIN lock on Settings & Secret Code is disabled for direct access'}
                  </div>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px] font-black shrink-0">
                {isAr ? 'مفتوح' : 'Open'}
              </span>
            </div>

            <div className="flex items-center justify-between p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-rose-500" />
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {isAr ? 'إذن استعادة البيانات الافتراضية برمز PIN' : 'Require PIN to Restore Default Data'}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {isAr ? 'طلب إذن المدير (PIN) قبل مسح المعطيات وإرجاع الافتراضي' : 'Require Manager PIN approval before reset'}
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={requirePinForRestoreDefaults}
                onChange={(e) => {
                  const val = e.target.checked;
                  setRequirePinForRestoreDefaults(val);
                  updateSettings({ requirePinForRestoreDefaults: val });
                }}
                className="w-4 h-4 text-rose-600 rounded cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {isAr ? 'منح إذن الاستعادة للكاشير' : 'Allow Cashier Restore Permission'}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {isAr ? 'السماح لغير المدير بطلب استعادة البيانات الافتراضية' : 'Permit non-manager staff to restore defaults'}
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={allowCashierRestoreDefaults}
                onChange={(e) => {
                  const val = e.target.checked;
                  setAllowCashierRestoreDefaults(val);
                  updateSettings({ allowCashierRestoreDefaults: val });
                }}
                className="w-4 h-4 text-emerald-600 rounded cursor-pointer"
              />
            </div>
          </div>

          {/* Manager PIN Section (Hashed storage, optional change: Old -> New x2, never displayed) */}
          <div className="max-w-md space-y-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>{isAr ? 'الرقم السري للمدير' : 'Manager Security PIN'}</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  {isDefaultManagerPinActive
                    ? isAr
                      ? 'الرقم الافتراضي خدام عادي دابا (اختياري تغييره).'
                      : 'Default PIN is active (changing is optional).'
                    : isAr
                    ? 'رقم سري مخصص ومشفّر مفعّل (ما كيبانش فـ الواجهة).'
                    : 'Custom encrypted PIN is active (never displayed).'}
                </p>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                  isDefaultManagerPinActive
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                }`}
              >
                {isDefaultManagerPinActive
                  ? isAr
                    ? 'افتراضي'
                    : 'Default'
                  : isAr
                  ? 'مشفّر'
                  : 'Hashed'}
              </span>
            </div>

            {managerPinChangeSuccess && (
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>{managerPinChangeSuccess}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setShowChangeManagerPinForm((prev) => !prev);
                setOldManagerPinInput('');
                setNewManagerPinInput('');
                setConfirmNewManagerPinInput('');
                setManagerPinChangeError(null);
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-2 transition-colors shadow-2xs"
            >
              <KeyRound className="w-4 h-4 shrink-0" />
              <span>{isAr ? 'تبديل الرقم السري' : 'Change Manager PIN'}</span>
            </button>

            {showChangeManagerPinForm && (
              <div className="pt-2 space-y-2.5 border-t border-slate-200 dark:border-slate-700/70">
                {managerPinLockSeconds > 0 && (
                  <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-[11px] font-bold text-rose-700 dark:text-rose-300">
                    {isAr
                      ? `تسد الدخول مؤقتاً بعد 5 محاولات غلاطة. انتظر ${formatLockoutDuration(managerPinLockSeconds, true)}.`
                      : `Locked after 5 failed attempts. Wait ${formatLockoutDuration(managerPinLockSeconds, false)}.`}
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isAr ? 'الرقم السري القديم' : 'Current PIN'}
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={6}
                    disabled={managerPinLockSeconds > 0 || isChangingManagerPin}
                    value={oldManagerPinInput}
                    onChange={(e) => {
                      setOldManagerPinInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                      setManagerPinChangeError(null);
                    }}
                    placeholder="••••"
                    className="w-full px-3.5 py-2 text-sm font-mono font-bold tracking-widest bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:border-emerald-500 disabled:opacity-50"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isAr ? 'الرقم السري الجديد (4 إلى 6 أرقام)' : 'New PIN (4–6 digits)'}
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    autoComplete="new-password"
                    maxLength={6}
                    disabled={managerPinLockSeconds > 0 || isChangingManagerPin}
                    value={newManagerPinInput}
                    onChange={(e) => {
                      setNewManagerPinInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                      setManagerPinChangeError(null);
                    }}
                    placeholder="••••"
                    className="w-full px-3.5 py-2 text-sm font-mono font-bold tracking-widest bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:border-emerald-500 disabled:opacity-50"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isAr ? 'عاود الرقم السري الجديد' : 'Confirm New PIN'}
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    autoComplete="new-password"
                    maxLength={6}
                    disabled={managerPinLockSeconds > 0 || isChangingManagerPin}
                    value={confirmNewManagerPinInput}
                    onChange={(e) => {
                      setConfirmNewManagerPinInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                      setManagerPinChangeError(null);
                    }}
                    placeholder="••••"
                    className="w-full px-3.5 py-2 text-sm font-mono font-bold tracking-widest bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:border-emerald-500 disabled:opacity-50"
                  />
                </div>

                {managerPinChangeError && (
                  <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-[11px] font-bold text-rose-600 dark:text-rose-400">
                    {managerPinChangeError}
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={managerPinLockSeconds > 0 || isChangingManagerPin}
                    onClick={async () => {
                      setManagerPinChangeError(null);
                      setManagerPinChangeSuccess(null);

                      if (!oldManagerPinInput.trim()) {
                        setManagerPinChangeError(
                          isAr ? 'دخل الرقم السري القديم الأول.' : 'Enter your current PIN first.'
                        );
                        return;
                      }
                      if (!isValidNewPinFormat(newManagerPinInput)) {
                        setManagerPinChangeError(
                          isAr
                            ? 'الرقم الجديد خاص يكون من 4 إلى 6 أرقام فقط.'
                            : 'New PIN must be 4 to 6 digits.'
                        );
                        return;
                      }
                      if (newManagerPinInput !== confirmNewManagerPinInput) {
                        setManagerPinChangeError(
                          isAr
                            ? 'الرقمين الجداد ما متطابقينش. عاود دخلهم بنفس الشكل.'
                            : 'New PIN entries do not match.'
                        );
                        return;
                      }

                      setIsChangingManagerPin(true);
                      try {
                        const outcome = await verifyPinWithRateLimit({
                          pin: oldManagerPinInput,
                          scope: 'manager',
                          storeId: 'kadi_pos_default',
                          localCheck: (candidate) =>
                            verifyManagerPin(candidate, { skipRateLimitRecord: true })
                        });
                        if (!outcome.ok) {
                          playSound('error');
                          if (outcome.retryAfterSeconds && outcome.retryAfterSeconds > 0) {
                            setManagerPinLockSeconds(outcome.retryAfterSeconds);
                            setManagerPinChangeError(
                              isAr
                                ? `تسد التحقق مؤقتاً بعد 5 محاولات غلاطة. انتظر ${formatLockoutDuration(outcome.retryAfterSeconds, true)}.`
                                : `Locked after 5 failed attempts. Wait ${formatLockoutDuration(outcome.retryAfterSeconds, false)}.`
                            );
                          } else {
                            const leftMsg =
                              typeof outcome.remainingAttempts === 'number'
                                ? isAr
                                  ? ` (باقي ${outcome.remainingAttempts} محاولات)`
                                  : ` (${outcome.remainingAttempts} left)`
                                : '';
                            setManagerPinChangeError(
                              `${isAr ? 'الرقم السري القديم غير صحيح.' : 'Current PIN is incorrect.'}${leftMsg}`
                            );
                          }
                          return;
                        }

                        updateManagerPinHash(newManagerPinInput);
                        void recordAuditEvent({
                          action: 'security_change',
                          details: 'تم تبديل الرقم السري للمدير (مشفّر)'
                        });
                        playSound('success');
                        setOldManagerPinInput('');
                        setNewManagerPinInput('');
                        setConfirmNewManagerPinInput('');
                        setShowChangeManagerPinForm(false);
                        setManagerPinChangeSuccess(
                          isAr
                            ? 'تم تبديل الرقم السري وحفظه مشفّر بنجاح.'
                            : 'Manager PIN updated and saved encrypted.'
                        );
                        window.setTimeout(() => setManagerPinChangeSuccess(null), 4000);
                      } finally {
                        setIsChangingManagerPin(false);
                      }
                    }}
                    className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{isAr ? 'حفظ الرقم الجديد' : 'Save New PIN'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowChangeManagerPinForm(false);
                      setOldManagerPinInput('');
                      setNewManagerPinInput('');
                      setConfirmNewManagerPinInput('');
                      setManagerPinChangeError(null);
                    }}
                    className="px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold"
                  >
                    {isAr ? 'إلغاء' : 'Cancel'}
                  </button>
                </div>

                <p className="text-[10px] text-slate-400">
                  {isAr
                    ? 'الحفظ كيدوز مشفّر (SHA-256). بعد 5 محاولات غلاطة كيتسد الدخول 15 دقيقة.'
                    : 'Stored as SHA-256 hash. Locks for 15 minutes after 5 failed attempts.'}
                </p>
              </div>
            )}

            <div className="pt-2 border-t border-slate-200 dark:border-slate-700/70 space-y-2">
              <button
                type="button"
                onClick={() => {
                  setCurrentMahalPinInput('');
                  setNewMahalPinInput('');
                  setNewMahalPinError(null);
                  setShowChangeMahalPinModal(true);
                }}
                className="w-full py-2 px-4 rounded-xl bg-slate-700 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-[11px] font-bold flex items-center justify-center gap-2 transition-colors shadow-2xs"
              >
                <KeyRound className="w-3.5 h-3.5 shrink-0" />
                <span>{isAr ? 'تبديل رقم اللقطة الاحتياطية (Snapshot)' : 'Change Snapshot PIN'}</span>
              </button>
              {mahalPinSuccessMsg && (
                <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                  {mahalPinSuccessMsg}
                </div>
              )}
            </div>
          </div>

          {/* Add New User Inline Form */}
          {showAddUserModal && (
            <div className="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/80 space-y-3 animate-in fade-in">
              <div className="font-bold text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-emerald-600" />
                <span>{isAr ? 'بيانات المستخدم الجديد' : 'New User Credentials'}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isAr ? 'اسم المستخدم *' : 'Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={newUserName}
                    onChange={(e) => setNewUserName(e.target.value)}
                    placeholder={isAr ? 'مثال: يوسف الإدريسي' : 'e.g. Youssef'}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isAr ? 'الصلاحية / الدور *' : 'Role *'}
                  </label>
                  <select
                    value={newUserRole}
                    onChange={(e) => setNewUserRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold"
                  >
                    <option value="cashier">{isAr ? 'كاشير (مبيعات فقط)' : 'Cashier'}</option>
                    <option value="courier">{isAr ? 'موزّع / توصيل (Livreur)' : 'Courier (Delivery)'}</option>
                    <option value="manager">{isAr ? 'مدير (كامل الصلاحيات)' : 'Manager'}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isAr ? 'رمز PIN السري (4 أرقام)' : 'PIN (4 digits)'}
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    value={newUserPin}
                    onChange={(e) => setNewUserPin(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-mono font-bold"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-500">{isAr ? 'الرمز:' : 'Badge:'}</span>
                  {['A', 'B', 'C', 'D', 'K', 'M', 'S'].map((av) => (
                    <button
                      key={av}
                      type="button"
                      onClick={() => setNewUserAvatar(av)}
                      className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black border transition-all ${
                        newUserAvatar === av
                          ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-400'
                      }`}
                    >
                      {av}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddUserModal(false)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300"
                  >
                    {isAr ? 'إلغاء' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    onClick={handleAddNewUser}
                    className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-xs shadow-xs"
                  >
                    {isAr ? 'حفظ المستخدم' : 'Save User'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Users Table / Cards with Inline Edit */}
          <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            {users.map((u) => {
              const isEditingThis = editingUserId === u.id;
              return (
                <div
                  key={u.id}
                  className="p-3.5 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                >
                  {isEditingThis ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                        <div className="sm:col-span-2">
                          <label className="block text-[10px] font-bold text-slate-500 mb-1">
                            {isAr ? 'الاسم الجديد للمستخدم *' : 'User Name *'}
                          </label>
                          <input
                            type="text"
                            value={editUserName}
                            onChange={(e) => setEditUserName(e.target.value)}
                            className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-emerald-400 rounded-xl text-xs font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 mb-1">
                            {isAr ? 'الصلاحية' : 'Role'}
                          </label>
                          <select
                            value={editUserRole}
                            onChange={(e) => setEditUserRole(e.target.value as UserRole)}
                            className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold"
                          >
                            <option value="cashier">{isAr ? 'كاشير' : 'Cashier'}</option>
                            <option value="courier">{isAr ? 'موزّع / توصيل (Livreur)' : 'Courier (Delivery)'}</option>
                            <option value="manager">{isAr ? 'مدير' : 'Manager'}</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 mb-1">
                            {isAr ? 'رمز PIN' : 'PIN'}
                          </label>
                          <input
                            type="text"
                            maxLength={4}
                            value={editUserPin}
                            onChange={(e) => setEditUserPin(e.target.value)}
                            className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-mono font-bold"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1">
                          {['A', 'B', 'C', 'D', 'K', 'M', 'S'].map((av) => (
                            <button
                              key={av}
                              type="button"
                              onClick={() => setEditUserAvatar(av)}
                              className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black border ${
                                editUserAvatar === av
                                  ? 'border-emerald-600 bg-emerald-600 text-white'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {av}
                            </button>
                          ))}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingUserId(null)}
                            className="px-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold"
                          >
                            {isAr ? 'إلغاء' : 'Cancel'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (!editUserName.trim()) return;
                              const cleanPin = editUserPin.trim();
                              updateUser(u.id, {
                                name: editUserName.trim(),
                                role: editUserRole,
                                ...(cleanPin && cleanPin !== '****' ? { pin: cleanPin } : {}),
                                avatar: editUserAvatar
                              });
                              setEditingUserId(null);
                            }}
                            className="px-3.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{isAr ? 'حفظ التعديل' : 'Save'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center text-sm font-black shadow-2xs">
                          {u.avatar && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(u.avatar)
                            ? u.avatar
                            : (u.name || 'U').trim().charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-2">
                            <span>{u.name}</span>
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                                u.role === 'manager'
                                  ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                                  : u.role === 'courier'
                                  ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                                  : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {u.role === 'manager'
                                ? isAr ? 'مدير' : 'Manager'
                                : u.role === 'courier'
                                ? isAr ? 'موزّع (Livreur)' : 'Courier'
                                : isAr ? 'كاشير' : 'Cashier'}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                            PIN: {u.pin ? '••••' : 'لا يوجد'} · تاريخ الإضافة: {u.createdAt}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingUserId(u.id);
                            setEditUserName(u.name);
                            setEditUserRole(u.role);
                            setEditUserPin(u.pin === '****' ? '' : u.pin);
                            setEditUserAvatar(
                              u.avatar && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(u.avatar)
                                ? u.avatar
                                : (u.name || 'U').trim().charAt(0).toUpperCase()
                            );
                          }}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 transition-colors flex items-center gap-1"
                          title={isAr ? 'تعديل اسم وصلاحيات المستخدم' : 'Edit User'}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>{isAr ? 'تعديل' : 'Edit'}</span>
                        </button>

                        {users.length > 1 && (
                          <button
                            type="button"
                            onClick={() => deleteUser(u.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                            title={isAr ? 'حذف المستخدم' : 'Delete User'}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Moroccan CPU Tax, CNSS AMO & Retirement Settings + WhatsApp Business Phone */}
        <div className={`${settingsPage === 'cpu_remote' ? '' : 'hidden'} p-6 rounded-3xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900/60 shadow-xs space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <Landmark className="w-4 h-4 text-emerald-600" />
                <span>{isAr ? 'إعدادات ضرائبي CPU وجدول CNSS والبيع عن بعد' : 'CPU Tax, CNSS & Remote WhatsApp Settings'}</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {isAr
                  ? 'كلشي قابل للتعديل: نسبة الضريبة 10%، معامل المهنة 6%، معامل التقاعد 1.57، جدول CNSS، ورقم واتساب الكتالوج.'
                  : 'Customize tax %, profession %, retirement multiplier, CNSS brackets & catalog WhatsApp phone.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                {isAr ? 'نسبة الضريبة CPU (%)' : 'CPU Tax Rate (%)'}
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={cpuTaxRatePct}
                onChange={(e) => setCpuTaxRatePct(parseFloat(e.target.value) || 0)}
                className="w-full px-3.5 py-2 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                {isAr ? 'معامل المهنة (%)' : 'Profession Coeff (%)'}
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={cpuProfCoeffPct}
                onChange={(e) => setCpuProfCoeffPct(parseFloat(e.target.value) || 0)}
                className="w-full px-3.5 py-2 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                {isAr ? 'معامل التقاعد (× AMO)' : 'Retirement Coeff (× AMO)'}
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={cpuRetCoeff}
                onChange={(e) => setCpuRetCoeff(parseFloat(e.target.value) || 0)}
                className="w-full px-3.5 py-2 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                {isAr ? 'أيام CNSS المجمعة سابقاً' : 'Prior CNSS Days'}
              </label>
              <input
                type="number"
                min="0"
                value={cpuPriorDays}
                onChange={(e) => setCpuPriorDays(parseInt(e.target.value, 10) || 0)}
                className="w-full px-3.5 py-2 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                {isAr ? 'التنبيه قبل موعد الدفع (أيام)' : 'Alert Before Due (days)'}
              </label>
              <input
                type="number"
                min="1"
                value={cpuAlertDays}
                onChange={(e) => setCpuAlertDays(parseInt(e.target.value, 10) || 7)}
                className="w-full px-3.5 py-2 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                {isAr ? 'رقم واتساب لاستقبال الطلبات' : 'WhatsApp Orders Phone'}
              </label>
              <input
                type="tel"
                value={whatsappBusinessPhone}
                onChange={(e) => setWhatsappBusinessPhone(e.target.value)}
                placeholder="06XXXXXXXX"
                className="w-full px-3.5 py-2 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
            </div>
          </div>

          <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                {isAr ? 'تفعيل بريم التقاعد CNSS افتراضياً' : 'Enable CNSS Retirement by Default'}
              </div>
              <div className="text-[11px] text-slate-500">
                {isAr ? 'يمكن تشغيله أو إيقافه أيضاً من صفحة ضرائبي CPU' : 'Can also be toggled directly inside CPU Tax view'}
              </div>
            </div>
            <input
              type="checkbox"
              checked={cpuRetEnabled}
              onChange={(e) => setCpuRetEnabled(e.target.checked)}
              className="w-4 h-4 text-emerald-600 rounded cursor-pointer"
            />
          </div>

          {/* Quick CNSS AMO Brackets Table inside Settings */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
                {isAr ? 'جدول بريمات CNSS (AMO الشهري حسب شريحة الضريبة السنوية):' : 'CNSS Monthly AMO Brackets:'}
              </span>
              <button
                type="button"
                onClick={() => setCpuBracketsDraft(cpuSettings.cnssBrackets)}
                className="text-[11px] font-bold text-emerald-600 hover:underline flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{isAr ? 'تحديث' : 'Sync'}</span>
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {cpuBracketsDraft.map((br, bIdx) => (
                <div
                  key={br.id}
                  className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] space-y-1"
                >
                  <div className="font-bold text-slate-700 dark:text-slate-200 truncate" title={br.label}>
                    {br.label.split('(')[0].trim()}
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono">
                    {br.minAnnualTax} - {br.maxAnnualTax ?? '∞'}
                  </div>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={br.monthlyAmo}
                    onChange={(e) => {
                      const val = Math.max(0, parseFloat(e.target.value) || 0);
                      setCpuBracketsDraft((prev) =>
                        prev.map((item, idx) => (idx === bIdx ? { ...item, monthlyAmo: val } : item))
                      );
                    }}
                    className="w-full px-2 py-1 text-xs font-mono font-black bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800 rounded-lg"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* POS Tab Icons & Colors Customization */}
        <div className={settingsPage === 'tabs_pwa' ? 'space-y-4' : 'hidden'}>
          <TabCustomizationSection />

          {/* PWA Application Installation (تحميل التطبيق على الهاتف والكمبيوتر) */}
          <div className="space-y-2">
            <PWAInstallButton variant="settings" />
          </div>
        </div>

        {/* Bluetooth Barcode Scanner Integration (HID Mode) */}
        <div className={`${settingsPage === 'scanner_scale' ? '' : 'hidden'} p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <Bluetooth className="w-4 h-4 text-blue-600" />
              <span>{isAr ? 'قارئ الباركود الخارجي بالبلوتوث (HID Mode)' : 'External Bluetooth Barcode Scanner (HID)'}</span>
            </h3>
            <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>
                {(settings.bluetoothScannerEnabled ?? true)
                  ? isAr
                    ? 'شغال بلا أنترنت (HID)'
                    : 'Active Offline (HID)'
                  : isAr
                  ? 'موقف مؤقتاً'
                  : 'Paused'}
              </span>
            </span>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {isAr
              ? 'اربط أي قارئ باركود بلوتوث (Eyoyo, Netum, Tera, Zebra, Inateck) فـ وضع HID. خدام 100% بلا أنترنت: كيعمر السلعة أوتوماتيك فـ شاشة البيع، المخزون، وفواتير الشراء مع صوت "بيب"، وإلا كانت سلعة جديدة كيسجّل الباركود ديالها للمرات الجاية.'
              : 'Pair any Bluetooth barcode scanner in HID mode. Works 100% offline in Sale, Inventory, and Invoice Scan screens with beep feedback and auto-save for new barcodes.'}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => setShowBluetoothModal(true)}
              className="px-4 py-2.5 text-xs font-black rounded-xl bg-blue-600 hover:bg-blue-700 text-white transition-colors flex items-center gap-2 shadow-2xs"
            >
              <Bluetooth className="w-4 h-4" />
              <span>{isAr ? 'ربط قارئ باركود بلوتوث' : 'Pair Bluetooth Barcode Scanner'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playSound('beep');
                setPrinterToast(
                  isAr ? 'بيب! صوت قارئ الباركود خدام مزيان بلا أنترنت.' : 'Scanner beep tested offline!'
                );
                setTimeout(() => setPrinterToast(null), 2500);
              }}
              className="px-3.5 py-2.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-slate-700 dark:text-slate-200 transition-colors flex items-center gap-1.5"
            >
              <span>{isAr ? 'تجربة صوت "بيب"' : 'Test Beep'}</span>
            </button>

            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer ms-auto">
              <input
                type="checkbox"
                checked={settings.bluetoothScannerEnabled ?? true}
                onChange={(e) => updateSettings({ bluetoothScannerEnabled: e.target.checked })}
                className="w-4 h-4 accent-blue-600 rounded"
              />
              <span>{isAr ? 'تفعيل المسح السريع بالبلوتوث' : 'Enable Bluetooth Scanning'}</span>
            </label>
          </div>
        </div>

        {/* Electronic Scale EAN-13 Barcode Configuration (باركود الميزان الإلكتروني) */}
        <div className={`${settingsPage === 'scanner_scale' ? '' : 'hidden'} p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <Scale className="w-4 h-4 text-emerald-600" />
              <span>{isAr ? 'باركود الميزان الإلكتروني (EAN-13 للوزن والثمن)' : 'Electronic Scale Barcode (EAN-13 Weight & Price)'}</span>
            </h3>
            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.scaleBarcodeConfig?.enabled ?? true}
                onChange={(e) =>
                  updateSettings({
                    scaleBarcodeConfig: {
                      enabled: e.target.checked,
                      weightPrefixes: settings.scaleBarcodeConfig?.weightPrefixes ?? ['20', '21', '25', '26'],
                      pricePrefixes: settings.scaleBarcodeConfig?.pricePrefixes ?? ['22', '23', '24', '27', '28', '29']
                    }
                  })
                }
                className="w-4 h-4 accent-emerald-600 rounded"
              />
              <span>{isAr ? 'تفعيل قراءة باركود الميزان تلقائياً' : 'Enable Auto Scale Parsing'}</span>
            </label>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {isAr
              ? 'قراءة ملصقات الميزان (13 رقماً: بادئة 2x + رمز PLU من 5 أرقام + الوزن بالغرام أو الثمن بالسنتيم). اربط كل سلعة برمز PLU الخاص بها لإضافتها بالسلة تلقائياً.'
              : 'Decode 13-digit scale barcodes (2-digit prefix + 5-digit PLU + weight/price). Match products by PLU for instant cart addition.'}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'بادئات الوزن بالغرام (مفصولة بفاصلة)' : 'Weight Prefixes (grams)'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={(settings.scaleBarcodeConfig?.weightPrefixes ?? ['20', '21', '25', '26']).join(',')}
                onChange={(e) => {
                  const arr = e.target.value
                    .split(/[,\s]+/)
                    .map((s) => s.replace(/\D/g, '').slice(0, 2))
                    .filter((s) => s.length === 2);
                  updateSettings({
                    scaleBarcodeConfig: {
                      enabled: settings.scaleBarcodeConfig?.enabled ?? true,
                      weightPrefixes: arr.length > 0 ? arr : ['20', '21', '25', '26'],
                      pricePrefixes: settings.scaleBarcodeConfig?.pricePrefixes ?? ['22', '23', '24', '27', '28', '29']
                    }
                  });
                }}
                placeholder="20,21,25,26"
                className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'بادئات الثمن الإجمالي (مفصولة بفاصلة)' : 'Price Prefixes (centimes)'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={(settings.scaleBarcodeConfig?.pricePrefixes ?? ['22', '23', '24', '27', '28', '29']).join(',')}
                onChange={(e) => {
                  const arr = e.target.value
                    .split(/[,\s]+/)
                    .map((s) => s.replace(/\D/g, '').slice(0, 2))
                    .filter((s) => s.length === 2);
                  updateSettings({
                    scaleBarcodeConfig: {
                      enabled: settings.scaleBarcodeConfig?.enabled ?? true,
                      weightPrefixes: settings.scaleBarcodeConfig?.weightPrefixes ?? ['20', '21', '25', '26'],
                      pricePrefixes: arr.length > 0 ? arr : ['22', '23', '24', '27', '28', '29']
                    }
                  });
                }}
                placeholder="22,23,24,27,28,29"
                className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
              />
            </div>
          </div>
        </div>

        {/* Save button */}
        <button
          type="submit"
          className="px-6 py-3 rounded-2xl font-extrabold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors shadow-sm"
        >
          {isAr ? 'حفظ كافة التعديلات' : 'Save Changes'}
        </button>
      </form>

      {/* Manual Facebook Page URL (Stage 1: saved once locally, no token/auto-post) */}
      <div className={`${settingsPage === 'store' ? '' : 'hidden'} max-w-4xl w-full mx-auto pt-4`}>
        <FacebookPageSettingsCard />
      </div>

      {/* Multi-Branch Management Section (إدارة الفروع المتعددة والمزامنة السحابية) */}
      <div className={`${settingsPage === 'branches_logs' ? '' : 'hidden'} space-y-6 max-w-4xl w-full mx-auto pt-1`}>
        <BranchManagementSection />

        {/* Audit Activity Log (سجل النشاطات والعمليات الرقابية) */}
        <ActivityLogSection />
      </div>

      {/* Bluetooth Scanner Modal */}
      <BluetoothScannerModal
        isOpen={showBluetoothModal}
        onClose={() => setShowBluetoothModal(false)}
      />

      {/* Bluetooth Thermal Printer Modal */}
      <BluetoothPrinterModal
        isOpen={showBluetoothPrinterModal}
        onClose={() => setShowBluetoothPrinterModal(false)}
      />

      {/* Daily Sales Summary PDF Email Report & Google Drive Cloud Sync */}
      <div className={`${settingsPage === 'reports_drive' ? '' : 'hidden'} space-y-6 max-w-4xl w-full mx-auto pt-1`}>
        <DailySalesEmailPdfCard />
        <GoogleWorkspaceSyncSection />
      </div>

      {/* Backup, Restore & Reset Section */}
      {(() => {
        const latestAt = settings.lastBackupAt || localSnapshotAt;
        const daysSinceBackup = latestAt
          ? Math.floor((Date.now() - new Date(latestAt).getTime()) / (1000 * 60 * 60 * 24))
          : null;
        const needsBackupAlert = daysSinceBackup === null || daysSinceBackup >= 7;

        const handleExportRemoteOrdersCsv = () => {
          const headers = ['OrderNumber', 'Date', 'Customer', 'Phone', 'Zone', 'DeliveryFee', 'GrandTotal', 'Status'];
          const rows = remoteOrders.map((r) => [
            r.orderNumber,
            r.createdAt.slice(0, 10),
            `"${r.customerName}"`,
            r.customerPhone,
            `"${r.deliveryZoneName}"`,
            r.deliveryFee,
            r.grandTotal,
            r.status
          ]);
          const csv = '\uFEFF' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
          void saveOrShareFileToDevice({
            content: csv,
            filename: `kadi_remote_orders_${new Date().toISOString().slice(0, 10)}.csv`,
            mimeType: 'text/csv;charset=utf-8',
            title: isAr ? 'طلبات التوصيل CSV' : 'Remote Orders CSV'
          });
        };

        const handleExportProductsCsv = () => {
          const headers = ['ID', 'Name', 'SKU', 'Barcode', 'Cost', 'Price', 'Stock'];
          const rows = products.map((p) => [
            p.id,
            `"${p.name}"`,
            p.sku,
            p.barcode,
            p.costPrice,
            p.price,
            p.stock
          ]);
          const csv = '\uFEFF' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
          void saveOrShareFileToDevice({
            content: csv,
            filename: `kadi_catalog_${new Date().toISOString().slice(0, 10)}.csv`,
            mimeType: 'text/csv;charset=utf-8',
            title: isAr ? 'كتالوج السلع CSV' : 'Catalog CSV'
          });
        };

        return (
          <div className={`${settingsPage === 'backup' || settingsPage === 'danger' ? '' : 'hidden'} p-6 rounded-3xl bg-white dark:bg-slate-900 border ${settingsPage === 'danger' ? 'border-rose-300 dark:border-rose-800 bg-rose-50/30 dark:bg-rose-950/15' : 'border-slate-200 dark:border-slate-800'} shadow-xs space-y-4 max-w-4xl w-full mx-auto pt-6`}>
            {settingsPage === 'danger' ? (
              <div className="flex items-start gap-3 pb-3 border-b border-rose-200 dark:border-rose-900/60">
                <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-rose-700 dark:text-rose-300">
                    {isAr ? 'منطقة الخطر وإعادة الضبط' : 'Danger Zone & Reset'}
                  </h3>
                  <p className="text-[11px] text-rose-600/80 dark:text-rose-400/80 mt-0.5">
                    {isAr
                      ? 'إجراءات حساسة محمية بالرمز السري — خذ نسخة احتياطية قبل أي مسح أو إعادة ضبط.'
                      : 'Sensitive PIN-protected actions — take a backup before clearing or resetting data.'}
                  </p>
                </div>
              </div>
            ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>{isAr ? 'النسخ الاحتياطي الذكي ونقاط الاستعادة' : 'Smart Backup & Snapshot Restore'}</span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {isAr
                    ? 'حماية كاملة للمبيعات، كناش الكريدي، ضرائبي CPU، وفواتير الموردين'
                    : 'Full protection for sales, credit ledger, CPU records, and supplier invoices'}
                </p>
              </div>

              <div
                className={`px-3 py-1.5 rounded-xl text-[11px] font-black border flex items-center gap-1.5 ${
                  needsBackupAlert
                    ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                    : 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                }`}
              >
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {latestAt
                    ? isAr
                      ? `آخر نسخة: ${new Date(latestAt).toLocaleString('ar-MA')} ${daysSinceBackup !== null && daysSinceBackup >= 7 ? '(مضى +7 أيام!)' : ''}`
                      : `Last backup: ${new Date(latestAt).toLocaleDateString()}`
                    : isAr
                    ? 'تنبيه: لم يتم أخذ نسخة احتياطية بعد'
                    : 'Alert: No backup taken yet'}
                </span>
              </div>
            </div>
            )}

            <div className={settingsPage === 'backup' ? 'space-y-4' : 'hidden'}>

            {/* Primary Complete Backup & Restore Actions (تصدير واسترجاع في ملف واحد) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={isExportingJson || isRestoringBackup}
                onClick={async () => {
                  if (isExportingJson) return;
                  setIsExportingJson(true);
                  setImportError(null);
                  setImportSuccess(null);
                  try {
                    const res = await exportDatabaseJson();
                    const sizeText =
                      typeof res.sizeBytes === 'number' && res.sizeBytes > 0
                        ? formatCompactBytes(res.sizeBytes)
                        : '';
                    const pathText = res.savedPath || res.filename;
                    const shareNote = res.shared
                      ? ' · جاهز للمشاركة إلى Drive'
                      : res.shareCancelled
                      ? ' · محفوظ محلياً (تم إلغاء المشاركة)'
                      : '';
                    setImportSuccess(
                      `تم حفظ النسخة الاحتياطية في: ${pathText}${sizeText ? ` (${sizeText})` : ''} · ${res.stats.productsCount} منتج · ${res.stats.ordersCount} طلب · ${res.stats.customersCount} زبون · ${res.stats.creditTransactionsCount} كريدي${shareNote}`
                    );
                    setTimeout(() => setImportSuccess(null), 12000);
                  } catch (err) {
                    setImportSuccess(null);
                    const rawMsg = err instanceof Error ? err.message : String(err || '');
                    const arabicErr = !rawMsg
                      ? 'تعذر حفظ ملف النسخة الاحتياطية في مجلد التنزيلات'
                      : /[\u0600-\u06FF]/.test(rawMsg)
                      ? rawMsg
                      : `حدث خطأ أثناء حفظ النسخة الاحتياطية: ${rawMsg}`;
                    setImportError(arabicErr);
                  } finally {
                    setIsExportingJson(false);
                  }
                }}
                className="w-full p-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white transition-all flex items-center justify-between gap-3 shadow-sm active:scale-[0.99] text-start"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                    <Download className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-black leading-tight">
                      {isExportingJson
                        ? isAr
                          ? 'جاري حفظ النسخة الاحتياطية...'
                          : 'Saving backup...'
                        : isAr
                        ? 'حفظ نسخة احتياطية'
                        : 'Save Backup'}
                    </div>
                    <div className="text-[11px] text-emerald-50/90 mt-0.5 truncate">
                      {isAr
                        ? 'ملف شامل فيه كلشي: السلعة، الصور، الفواتير والكريدي (محفوظ محلياً)'
                        : 'Complete backup with products, photos, invoices & credit'}
                    </div>
                  </div>
                </div>
              </button>

              <label
                className={`w-full p-3.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white transition-all flex items-center justify-between gap-3 shadow-sm cursor-pointer active:scale-[0.99] text-start ${
                  isRestoringBackup ? 'opacity-60 pointer-events-none' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-black leading-tight">
                      {isRestoringBackup
                        ? isAr
                          ? 'جاري استرجاع النسخة...'
                          : 'Restoring backup...'
                        : isAr
                        ? 'استرجاع النسخة'
                        : 'Restore Backup'}
                    </div>
                    <div className="text-[11px] text-blue-50/90 mt-0.5 truncate">
                      {isAr
                        ? 'اختر الملف (JSON أو HTML) ليرجع كلشي كيفما كان'
                        : 'Choose backup file (JSON or HTML) to restore everything'}
                    </div>
                  </div>
                </div>
                <input
                  type="file"
                  accept="*/*"
                  disabled={isRestoringBackup}
                  onChange={handleImportFile}
                  className="hidden"
                />
              </label>
            </div>

            {/* Safe Read-Only Cloud Recovery (Zero writes/deletes to Firestore or Supabase) */}
            <div className="p-3 rounded-2xl bg-amber-50/80 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/50 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-black text-amber-900 dark:text-amber-200">
                    {isAr
                      ? 'استرجاع آمن من السحابة (قراءة فقط)'
                      : 'Safe Cloud Recovery (Read-Only)'}
                  </div>
                  <div className="text-[10px] font-medium text-amber-800/80 dark:text-amber-300/80 mt-0.5">
                    {isAr
                      ? 'يجيب البيانات الناقصة فقط بلا ما يحذف ولا يرفع حتى حاجة للسحابة.'
                      : 'Pulls missing data without deleting or uploading anything to the cloud.'}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isRecoveringFirestore || isRecoveringSupabase}
                  onClick={async () => {
                    if (isRecoveringFirestore) return;
                    setIsRecoveringFirestore(true);
                    setImportError(null);
                    setImportSuccess(null);
                    try {
                      const res = await restoreFromFirestoreReadOnly();
                      if (res.success) {
                        setImportSuccess(
                          isAr
                            ? `تم الاسترجاع الآمن من Firebase (${res.sourceDocId || 'store'}): ${res.productsCount || 0} سلعة · ${res.ordersCount || 0} فاتورة · ${res.customersCount || 0} زبون · ${res.creditTransactionsCount || 0} كريدي`
                            : `Recovered from Firebase (${res.sourceDocId || 'store'}): ${res.productsCount || 0} products · ${res.ordersCount || 0} orders`
                        );
                      } else {
                        setImportError(res.error || (isAr ? 'ما لقيناش بيانات في Firebase' : 'No data found in Firebase'));
                      }
                    } finally {
                      setIsRecoveringFirestore(false);
                    }
                  }}
                  className="px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-[11px] font-black transition-colors flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isRecoveringFirestore ? 'animate-spin' : ''}`} />
                  <span>
                    {isRecoveringFirestore
                      ? isAr
                        ? 'جاري الفحص في Firebase...'
                        : 'Checking Firebase...'
                      : isAr
                      ? 'استرجاع كل البيانات من Firebase'
                      : 'Restore All from Firebase'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={!supabaseEnabled || isRecoveringSupabase || isRecoveringFirestore}
                  onClick={async () => {
                    if (isRecoveringSupabase) return;
                    setIsRecoveringSupabase(true);
                    setImportError(null);
                    setImportSuccess(null);
                    try {
                      const res = await restoreProductsFromSupabaseReadOnly();
                      await refreshLocalCatalogAudit();
                      await getAppImageFilesystemStats().then(setApkImageStats);
                      if (res.success) {
                        const delNote =
                          res.deletedCount && res.deletedCount > 0
                            ? ` · مخفية (deleted): ${res.deletedCount}`
                            : '';
                        const imgNote =
                          res.imagesDownloadedCount && res.imagesDownloadedCount > 0
                            ? ` · نزلت ${res.imagesDownloadedCount} صورة`
                            : '';
                        setImportSuccess(
                          isAr
                            ? `تم استرجاع السلع من Supabase: كانت ${res.beforeLocalCount ?? '-'} ← نزلت ${res.addedCount || 0} جديدة · تحدثت ${res.updatedCount || 0}${delNote}${imgNote} · المجموع الآن ${res.afterLocalCount ?? res.pulledCount ?? 0}`
                            : `Recovered ${res.pulledCount || 0} products from Supabase (added ${res.addedCount || 0}, updated ${res.updatedCount || 0})`
                        );
                      } else {
                        setImportError(res.error || (isAr ? 'تعذر استرجاع السلع من Supabase' : 'Failed to recover products from Supabase'));
                      }
                    } finally {
                      setIsRecoveringSupabase(false);
                    }
                  }}
                  className={`px-3 py-2 rounded-xl text-[11px] font-black transition-colors flex items-center justify-center gap-1.5 border ${
                    !supabaseEnabled
                      ? 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-400 dark:text-slate-500 cursor-not-allowed opacity-60'
                      : 'bg-sky-600 hover:bg-sky-700 border-sky-700 text-white'
                  }`}
                >
                  <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isRecoveringSupabase ? 'animate-spin' : ''}`} />
                  <span>
                    {isRecoveringSupabase
                      ? isAr
                        ? 'جاري سحب السلع...'
                        : 'Pulling products...'
                      : !supabaseEnabled
                      ? isAr
                        ? 'استرجاع السلع من Supabase (موقف OFF)'
                        : 'Restore from Supabase (OFF)'
                      : isAr
                      ? 'استرجاع السلع من Supabase'
                      : 'Restore Products from Supabase'}
                  </span>
                </button>
              </div>
            </div>

            {/* Compact Read-Only SQLite Migration Report (IndexedDB Before vs kadi_pos.db After) */}
            {sqliteReport && (
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700/70 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[11px] font-black text-slate-800 dark:text-slate-100">
                    {isAr
                      ? `تقرير SQLite (${sqliteReport.dbName}) — قبل وبعد الترحيل`
                      : `SQLite Report (${sqliteReport.dbName}) — Before vs After`}
                  </div>
                  <button
                    type="button"
                    disabled={isRefreshingSqliteReport}
                    onClick={async () => {
                      setIsRefreshingSqliteReport(true);
                      try {
                        const updated = await runOneTimeIndexedDbToSqliteMigration();
                        setSqliteReport(updated);
                      } finally {
                        setIsRefreshingSqliteReport(false);
                      }
                    }}
                    className="px-2 py-1 rounded-lg text-[10px] font-bold bg-slate-200/80 dark:bg-slate-800 hover:bg-slate-300/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors flex items-center gap-1"
                  >
                    <RefreshCw className={`w-3 h-3 ${isRefreshingSqliteReport ? 'animate-spin' : ''}`} />
                    <span>{isAr ? 'تحديث' : 'Refresh'}</span>
                  </button>
                </div>
                <div className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
                  {sqliteReport.status === 'migrated' || sqliteReport.status === 'already_migrated'
                    ? isAr
                      ? `الحالة: مفعّل (${sqliteReport.allMatched ? 'جميع السجلات مطابقة' : 'يوجد فرق — تحقق من الجدول'}) · IndexedDB محفوظ ولم يُحذف`
                      : `Status: Active (${sqliteReport.allMatched ? 'All matched' : 'Check counts'}) · IndexedDB preserved`
                    : sqliteReport.status === 'failed_fallback_idb'
                    ? isAr
                      ? `الحالة: استمرار آمن على IndexedDB — ${sqliteReport.error || ''}`
                      : `Status: Fallback to IndexedDB — ${sqliteReport.error || ''}`
                    : isAr
                    ? 'الحالة: متصفح ويب — SQLite الأصلي يشتغل داخل APK فقط (المتصفح يستمر على IndexedDB)'
                    : 'Status: Web browser — Native SQLite runs inside Android APK only'}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-[10px] border-collapse">
                    <thead>
                      <tr className="text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700">
                        <th className="py-1 text-start font-bold">{isAr ? 'الجدول' : 'Table'}</th>
                        <th className="py-1 text-center font-bold">{isAr ? 'قبل (IndexedDB)' : 'Before (IDB)'}</th>
                        <th className="py-1 text-center font-bold">{isAr ? 'بعد (SQLite)' : 'After (SQLite)'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800 text-slate-700 dark:text-slate-200">
                      {([
                        ['products', isAr ? 'المنتجات' : 'products'],
                        ['orders', isAr ? 'الطلبات' : 'orders'],
                        ['order_items', isAr ? 'بنود الطلبات' : 'order_items'],
                        ['customers', isAr ? 'الزبائن' : 'customers'],
                        ['credit_transactions', isAr ? 'الكريدي' : 'credit_transactions'],
                        ['stock_movements', isAr ? 'حركات المخزون' : 'stock_movements'],
                        ['sync_queue', isAr ? 'قائمة المزامنة' : 'sync_queue']
                      ] as const).map(([key, label]) => (
                        <tr key={key}>
                          <td className="py-1 font-bold">{label}</td>
                          <td className="py-1 text-center font-mono">{sqliteReport.before[key]}</td>
                          <td className="py-1 text-center font-mono font-black">{sqliteReport.after[key]}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!supabaseEnabled || supabaseSyncState.isSyncing}
                  onClick={async () => {
                    setImportError(null);
                    setImportSuccess(null);
                    const res = await syncSupabaseNow();
                    setPendingSyncStats(getPendingSyncStats());
                    await refreshLocalCatalogAudit();
                    await getAppImageFilesystemStats().then(setApkImageStats);
                    if (res.success) {
                      setImportSuccess(res.message);
                      setTimeout(() => setImportSuccess(null), 9000);
                    } else {
                      setImportError(res.error || res.message);
                    }
                  }}
                  className={`px-4 py-2 text-xs font-black rounded-xl border transition-colors flex items-center gap-2 shadow-2xs ${
                    !supabaseEnabled
                      ? 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-400 dark:text-slate-500 cursor-not-allowed opacity-60'
                      : 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 shrink-0 ${supabaseSyncState.isSyncing ? 'animate-spin' : ''}`}
                  />
                  <span>
                    {supabaseSyncState.isSyncing
                      ? isAr
                        ? 'جاري المزامنة مع Supabase...'
                        : 'Syncing with Supabase...'
                      : !supabaseEnabled
                      ? isAr
                        ? 'مزامنة الآن (Supabase معطل)'
                        : 'Sync Now (Disabled)'
                      : isAr
                      ? 'مزامنة الآن (Supabase)'
                      : 'Sync Now (Supabase)'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={!supabaseEnabled || supabaseSyncState.isSyncing}
                  onClick={async () => {
                    setImportError(null);
                    setImportSuccess(null);
                    const res = await syncSupabaseNow({ fullSync: true });
                    setPendingSyncStats(getPendingSyncStats());
                    await refreshLocalCatalogAudit();
                    await getAppImageFilesystemStats().then(setApkImageStats);
                    if (res.success) {
                      setImportSuccess(res.message);
                      setTimeout(() => setImportSuccess(null), 9000);
                    } else {
                      setImportError(res.error || res.message);
                    }
                  }}
                  title={
                    isAr
                      ? 'يسحب جدول المنتجات كامل (مفيد لالتقاط الحذف من جهاز آخر)'
                      : 'Pulls the entire products table (detects remote deletes)'
                  }
                  className={`px-3 py-2 text-xs font-black rounded-xl border transition-colors flex items-center gap-1.5 shadow-2xs ${
                    !supabaseEnabled
                      ? 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-400 dark:text-slate-500 cursor-not-allowed opacity-60'
                      : 'border-sky-300 dark:border-sky-700 bg-sky-50 dark:bg-sky-950/40 hover:bg-sky-100 dark:hover:bg-sky-900/50 text-sky-700 dark:text-sky-300'
                  }`}
                >
                  <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${supabaseSyncState.isSyncing ? 'animate-spin' : ''}`} />
                  <span>{isAr ? 'مزامنة كاملة' : 'Full Sync'}</span>
                </button>
              </div>
              <div className="flex flex-col items-end gap-0.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                <span>
                  {supabaseSyncState.lastSyncedAt
                    ? isAr
                      ? `آخر مزامنة (Delta عند التغيير أو يدوياً): ${new Date(supabaseSyncState.lastSyncedAt).toLocaleTimeString('ar-MA')}`
                      : `Last sync (Delta on change / manual): ${new Date(supabaseSyncState.lastSyncedAt).toLocaleTimeString()}`
                    : isAr
                    ? 'حفظ محلي في kadi_db + مزامنة Delta عند تغيير منتج أو يدوياً'
                    : 'Saved in kadi_db + Delta sync on product change or manual'}
                </span>
                {getSupabaseLastSyncedAt() && (
                  <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500">
                    {isAr
                      ? `علامة Delta من السيرفر: ${new Date(getSupabaseLastSyncedAt()!).toLocaleString('ar-MA')}`
                      : `Server Delta watermark: ${new Date(getSupabaseLastSyncedAt()!).toLocaleString()}`}
                  </span>
                )}
              </div>
            </div>

            {/* تقدم تحميل الصور الناقصة أثناء المزامنة */}
            {supabaseSyncState.isDownloadingImages && supabaseSyncState.imageDownloadProgress && (
              <div className="p-3 rounded-2xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold text-sky-900 dark:text-sky-200 font-mono tabular-nums">
                  <span>
                    {isAr ? 'تحميل الصور الناقصة إلى Directory.Data:' : 'Downloading missing images:'}{' '}
                    {supabaseSyncState.imageDownloadProgress.processedCount} /{' '}
                    {supabaseSyncState.imageDownloadProgress.totalCount}
                  </span>
                  <span>
                    {isAr
                      ? `نزل: ${supabaseSyncState.imageDownloadProgress.downloadedCount} · متخطى: ${supabaseSyncState.imageDownloadProgress.skippedCount}`
                      : `DL: ${supabaseSyncState.imageDownloadProgress.downloadedCount} · Skip: ${supabaseSyncState.imageDownloadProgress.skippedCount}`}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-sky-100 dark:bg-sky-900 overflow-hidden">
                  <div
                    className="h-full bg-sky-600 transition-all duration-150"
                    style={{
                      width: `${
                        supabaseSyncState.imageDownloadProgress.totalCount > 0
                          ? Math.min(
                              100,
                              Math.round(
                                (supabaseSyncState.imageDownloadProgress.processedCount /
                                  supabaseSyncState.imageDownloadProgress.totalCount) *
                                  100
                              )
                            )
                          : 0
                      }%`
                    }}
                  />
                </div>
              </div>
            )}

            {/* تقرير آخر مزامنة / تنزيل من السحابة */}
            {supabaseSyncState.lastReport && (
              <div className="p-3.5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/70 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-black text-emerald-900 dark:text-emerald-200">
                    {isAr
                      ? `تقرير المزامنة (${
                          supabaseSyncState.lastReport.syncMode === 'delta'
                            ? 'Delta'
                            : supabaseSyncState.lastReport.syncMode === 'readonly'
                            ? 'استرجاع آمن'
                            : 'كاملة'
                        })`
                      : `Sync Report (${supabaseSyncState.lastReport.syncMode})`}
                  </div>
                  <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-300">
                    {new Date(supabaseSyncState.lastReport.syncedAt).toLocaleString('ar-MA')}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                  <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800">
                    <div className="text-slate-500 dark:text-slate-400">{isAr ? 'كانت محلياً' : 'Local Before'}</div>
                    <div className="font-mono font-black text-slate-900 dark:text-white text-sm">
                      {supabaseSyncState.lastReport.beforeLocalCount}
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800">
                    <div className="text-slate-500 dark:text-slate-400">{isAr ? 'نزلت جديدة' : 'Newly Added'}</div>
                    <div className="font-mono font-black text-emerald-600 dark:text-emerald-400 text-sm">
                      +{supabaseSyncState.lastReport.newlyAddedCount}
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800">
                    <div className="text-slate-500 dark:text-slate-400">{isAr ? 'تحدثت' : 'Updated'}</div>
                    <div className="font-mono font-black text-sky-600 dark:text-sky-400 text-sm">
                      {supabaseSyncState.lastReport.updatedCount}
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800">
                    <div className="text-slate-500 dark:text-slate-400">{isAr ? 'المجموع الآن محلياً' : 'Local Total Now'}</div>
                    <div className="font-mono font-black text-slate-900 dark:text-white text-sm">
                      {supabaseSyncState.lastReport.afterLocalCount}
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800">
                    <div className="text-slate-500 dark:text-slate-400">{isAr ? 'في Supabase' : 'In Supabase'}</div>
                    <div className="font-mono font-black text-slate-900 dark:text-white text-sm">
                      {supabaseSyncState.lastReport.remoteActiveCount ?? '-'}
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800">
                    <div className="text-slate-500 dark:text-slate-400">{isAr ? 'معلمة deleted / مخفية' : 'Hidden Deleted'}</div>
                    <div className="font-mono font-black text-amber-600 dark:text-amber-400 text-sm">
                      {supabaseSyncState.lastReport.hiddenDeletedCount +
                        supabaseSyncState.lastReport.localTombstonesCount}
                    </div>
                  </div>
                </div>

                {supabaseSyncState.lastReport.imageDownloadStats && (
                  <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300 pt-1">
                    {isAr
                      ? `الصور في Directory.Data: نزل ${supabaseSyncState.lastReport.imageDownloadStats.downloadedCount} صورة جديدة · نُقل ${supabaseSyncState.lastReport.imageDownloadStats.migratedCount} · متخطى (موجود) ${supabaseSyncState.lastReport.imageDownloadStats.skippedCount}${
                          supabaseSyncState.lastReport.imageDownloadStats.failedCount > 0
                            ? ` · تعذر ${supabaseSyncState.lastReport.imageDownloadStats.failedCount}`
                            : ''
                        }`
                      : `Directory.Data images: ${supabaseSyncState.lastReport.imageDownloadStats.downloadedCount} downloaded · ${supabaseSyncState.lastReport.imageDownloadStats.skippedCount} skipped`}
                  </div>
                )}

                {supabaseSyncState.lastReport.remoteActiveCount !== null &&
                  supabaseSyncState.lastReport.afterLocalCount !==
                    supabaseSyncState.lastReport.remoteActiveCount && (
                    <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-[11px] font-bold text-amber-900 dark:text-amber-200">
                      {isAr
                        ? `سبب الفرق بين المحلي (${supabaseSyncState.lastReport.afterLocalCount}) والسحابة (${supabaseSyncState.lastReport.remoteActiveCount}): ${
                            supabaseSyncState.lastReport.localTombstonesCount > 0
                              ? `توجد ${supabaseSyncState.lastReport.localTombstonesCount} سلعة محذوفة محلياً`
                              : supabaseSyncState.lastReport.afterLocalCount >
                                supabaseSyncState.lastReport.remoteActiveCount
                              ? 'توجد سلع محلية جديدة لم تُرفع للسحابة بعد'
                              : 'اضغط "مزامنة كاملة" لتحديث جميع الصفوف من السيرفر'
                          }`
                        : `Difference explained: local=${supabaseSyncState.lastReport.afterLocalCount} vs cloud=${supabaseSyncState.lastReport.remoteActiveCount}`}
                    </div>
                  )}

                {(supabaseSyncState.lastReport.hiddenDeletedNames.length > 0 ||
                  supabaseSyncState.lastReport.localTombstonesNames.length > 0) && (
                  <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800/70 space-y-1">
                    <div className="text-[11px] font-black text-amber-800 dark:text-amber-300">
                      {isAr ? 'أسماء السلع المعلمة deleted والمخفية:' : 'Hidden deleted product names:'}
                    </div>
                    <div className="max-h-28 overflow-y-auto text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
                      {[
                        ...supabaseSyncState.lastReport.hiddenDeletedNames,
                        ...supabaseSyncState.lastReport.localTombstonesNames
                      ]
                        .map((item) => item.name)
                        .join(' · ')}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* بطاقة جرد السلع: التخزين المحلي مقابل السحابة */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700/70 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-black text-slate-900 dark:text-white">
                  {isAr ? 'جرد السلع (المحلي مقابل السحابة)' : 'Catalog Audit (Local vs Cloud)'}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void refreshLocalCatalogAudit()}
                    className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-slate-200/80 dark:bg-slate-800 hover:bg-slate-300/80 text-slate-700 dark:text-slate-200"
                  >
                    {isAr ? 'تحديث المحلي' : 'Refresh Local'}
                  </button>
                  <button
                    type="button"
                    disabled={!supabaseEnabled || isCheckingSupabaseAudit}
                    onClick={async () => {
                      setIsCheckingSupabaseAudit(true);
                      try {
                        const audit = await fetchSupabaseProductCountsAudit();
                        setSupabaseCountsAudit(audit);
                      } finally {
                        setIsCheckingSupabaseAudit(false);
                      }
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-colors ${
                      !supabaseEnabled
                        ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                        : 'bg-sky-600 hover:bg-sky-700 text-white'
                    }`}
                  >
                    {isCheckingSupabaseAudit
                      ? isAr
                        ? 'جاري الفحص...'
                        : 'Checking...'
                      : isAr
                      ? 'فحص أعداد Supabase'
                      : 'Check Supabase Counts'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <span className="font-bold text-slate-600 dark:text-slate-300">
                    {isAr ? 'IndexedDB (kadi_db)' : 'IndexedDB (kadi_db)'}
                  </span>
                  <span className="font-mono font-black text-slate-900 dark:text-white">
                    {localCatalogAudit ? `${localCatalogAudit.idbActiveCount} سلعة` : `${products.length} سلعة`}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <span className="font-bold text-slate-600 dark:text-slate-300">
                    {isAr ? 'SQLite (kadi_pos.db)' : 'SQLite (kadi_pos.db)'}
                  </span>
                  <span className="font-mono font-black text-slate-900 dark:text-white">
                    {localCatalogAudit?.sqliteAudit
                      ? `${localCatalogAudit.sqliteAudit.activeCount} نشطة · ${localCatalogAudit.sqliteAudit.deletedCount} محذوفة`
                      : sqliteReport?.status === 'web_not_supported'
                      ? isAr
                        ? 'داخل APK فقط'
                        : 'APK only'
                      : `${sqliteReport?.after?.products ?? '-'} سطر`}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <span className="font-bold text-slate-600 dark:text-slate-300">
                    {isAr ? 'Supabase (kadi_products)' : 'Supabase (kadi_products)'}
                  </span>
                  <span className="font-mono font-black text-slate-900 dark:text-white">
                    {supabaseCountsAudit
                      ? supabaseCountsAudit.error
                        ? supabaseCountsAudit.error
                        : `${supabaseCountsAudit.activeCount} نشطة · ${supabaseCountsAudit.deletedCount} deleted`
                      : !supabaseEnabled
                      ? isAr
                        ? 'موقف (OFF)'
                        : 'OFF'
                      : isAr
                      ? 'اضغط فحص أعداد Supabase'
                      : 'Tap Check Supabase'}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <span className="font-bold text-slate-600 dark:text-slate-300">
                    {isAr ? 'Firestore (السلع)' : 'Firestore (Products)'}
                  </span>
                  <span className="font-bold text-slate-500 dark:text-slate-400 text-[10px]">
                    {isAr ? 'معطل للسلع (الاعتماد على Supabase)' : 'Disabled for products (Supabase active)'}
                  </span>
                </div>
              </div>

              {((localCatalogAudit?.localDeletedNames?.length || 0) > 0 ||
                (supabaseCountsAudit?.deletedNames?.length || 0) > 0) && (
                <div className="p-2.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-1">
                  <div className="text-[11px] font-black text-amber-900 dark:text-amber-200">
                    {isAr
                      ? `السلع المحذوفة / المعلمة deleted (${
                          (localCatalogAudit?.localDeletedCount || 0) +
                          (supabaseCountsAudit?.deletedCount || 0)
                        }):`
                      : 'Soft-deleted / Tombstoned Products:'}
                  </div>
                  <div className="max-h-24 overflow-y-auto text-[10px] text-amber-900/90 dark:text-amber-200/90">
                    {[
                      ...(localCatalogAudit?.localDeletedNames || []),
                      ...(supabaseCountsAudit?.deletedNames || [])
                    ]
                      .map((entry) => entry.name)
                      .join(' · ')}
                  </div>
                </div>
              )}
            </div>

            {/* سطر: مزامنة Supabase التلقائية [ON/OFF] وتحتو الحالة وعدد التغييرات في الانتظار */}
            <div className="pt-2.5 pb-1 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-slate-900 dark:text-white">
                    {isAr ? 'مزامنة Supabase التلقائية' : 'Supabase Automatic Sync'}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                      supabaseEnabled
                        ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {supabaseEnabled ? 'ON' : 'OFF'}
                  </span>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={supabaseEnabled}
                  onClick={async () => {
                    const next = !supabaseEnabled;
                    setSupabaseEnabled(next);
                    setSupabaseEnabledState(next);
                    if (next) {
                      setImportError(null);
                      setImportSuccess(
                        isAr
                          ? 'تم تفعيل المزامنة الآمنة — جاري السحب من Supabase أولاً ومقارنة التواريخ بلا حذف...'
                          : 'Safe Supabase sync turned ON — pulling first and comparing timestamps...'
                      );
                      const res = await syncSupabaseNow();
                      setPendingSyncStats(getPendingSyncStats());
                      setPendingInspectionList(getPendingSyncInspectionList(products));
                      if (res.success) {
                        setImportSuccess(res.message);
                        setTimeout(() => setImportSuccess(null), 6000);
                      } else {
                        setImportError(res.error || res.message);
                      }
                    } else {
                      setImportSuccess(isAr ? 'تم إيقاف مزامنة Supabase يدوياً (OFF) — لا يتم إرسال أي طلب' : 'Supabase sync turned OFF');
                      setTimeout(() => setImportSuccess(null), 4000);
                    }
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition-colors border shadow-2xs ${
                    supabaseEnabled
                      ? 'bg-emerald-600 hover:bg-emerald-700 border-emerald-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {supabaseEnabled
                    ? isAr
                      ? 'مفعلة (ON) — اضغط للإيقاف'
                      : 'Enabled (ON) — Turn OFF'
                    : isAr
                    ? 'متوقفة (OFF) — اضغط للتفعيل'
                    : 'Disabled (OFF) — Turn ON'}
                </button>
              </div>

              {/* وتحتو الحالة وعدد التغييرات في الانتظار */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      !supabaseEnabled
                        ? 'bg-slate-400'
                        : !isOnline || Boolean(supabaseSyncState.lastError)
                        ? 'bg-rose-500'
                        : 'bg-emerald-500'
                    }`}
                  />
                  <span className="font-bold">
                    {!supabaseEnabled
                      ? isAr
                        ? 'الحالة: Supabase متوقف يدوياً'
                        : 'Status: Supabase paused manually'
                      : supabaseSyncState.isSyncing
                      ? isAr
                        ? `جاري المزامنة... (${pendingSyncStats.count} في الانتظار)`
                        : `Syncing... (${pendingSyncStats.count} pending)`
                      : !isOnline
                      ? isAr
                        ? 'الحالة: غير متصل بالإنترنت'
                        : 'Status: Offline'
                      : supabaseSyncState.lastError
                      ? isAr
                        ? `الحالة: ${supabaseSyncState.lastError}`
                        : `Status: ${supabaseSyncState.lastError}`
                      : isAr
                      ? `الحالة: نشط ومتصل (${supabaseSyncState.lastSyncedAt ? new Date(supabaseSyncState.lastSyncedAt).toLocaleTimeString('ar-MA') : 'متزامن'})`
                      : `Status: Active & connected`}
                  </span>
                </div>

                <span className="font-mono font-bold">
                  {isAr
                    ? `التغييرات في الانتظار: ${pendingSyncStats.count}`
                    : `Pending changes: ${pendingSyncStats.count}`}
                </span>
              </div>

              {/* تنبيه أحمر إلا بقى OFF وفيه انتظار أكثر من يومين */}
              {!supabaseEnabled && pendingSyncStats.hasOlderThanTwoDays && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-bold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>
                    {isAr
                      ? `Supabase موقف، ${pendingSyncStats.count} تغيير ما ترفعش لأكثر من يومين!`
                      : `Supabase paused, ${pendingSyncStats.count} changes unsynced for >2 days!`}
                  </span>
                </div>
              )}

              {/* لوحة فحص ومقارنة التغييرات في الانتظار قبل التفعيل (قراءة فقط) */}
              {(pendingSyncStats.count > 0 || pendingInspectionList.length > 0) && (
                <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>
                          {isAr
                            ? `تفاصيل التغييرات في الانتظار (${pendingInspectionList.length})`
                            : `Pending Sync Inspector (${pendingInspectionList.length})`}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {isAr
                          ? 'فحص ومقارنة مع Supabase قراءة فقط — حتى عند إيقاف المزامنة (OFF)، وبلا دفع أو حذف لأي بيانات قديمة.'
                          : 'Read-only inspection against Supabase even while sync is OFF. No stale overwrite or remote delete.'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isComparingPending || pendingInspectionList.length === 0}
                        onClick={async () => {
                          if (isComparingPending || pendingInspectionList.length === 0) return;
                          setIsComparingPending(true);
                          setPendingCompareError(null);
                          try {
                            const list = getPendingSyncInspectionList(products);
                            setPendingInspectionList(list);
                            const cmpRes = await comparePendingItemsWithSupabaseReadOnly(list);
                            setPendingComparisons(cmpRes.results);
                            if (!cmpRes.ok && cmpRes.error) {
                              setPendingCompareError(cmpRes.error);
                            }
                          } finally {
                            setIsComparingPending(false);
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-black bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white flex items-center gap-1.5"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isComparingPending ? 'animate-spin' : ''}`} />
                        <span>
                          {isComparingPending
                            ? isAr
                              ? 'جاري المقارنة...'
                              : 'Comparing...'
                            : isAr
                            ? 'فحص مقارنة مع Supabase (قراءة فقط)'
                            : 'Compare with Supabase (Read-Only)'}
                        </span>
                      </button>

                      {Object.values(pendingComparisons).some(
                        (c) =>
                          c.status === 'older_local' ||
                          c.status === 'equal' ||
                          c.status === 'remote_deleted'
                      ) && (
                        <button
                          type="button"
                          onClick={() => {
                            const staleIds = Object.values(pendingComparisons)
                              .filter(
                                (c) =>
                                  c.status === 'older_local' ||
                                  c.status === 'equal' ||
                                  c.status === 'remote_deleted'
                              )
                              .map((c) => c.id);
                            setPendingSyncStats(discardPendingSyncIds(staleIds));
                            setPendingInspectionList(getPendingSyncInspectionList(products));
                          }}
                          className="px-2.5 py-1.5 rounded-lg text-[11px] font-black bg-amber-100 hover:bg-amber-200 dark:bg-amber-950/60 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-700"
                        >
                          {isAr ? 'تجاهل الأقدم والمطابق فقط' : 'Discard Older/Equal'}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setPendingSyncStats(discardAllPendingSyncItems());
                          setPendingInspectionList([]);
                          setPendingComparisons({});
                          setPendingCompareError(null);
                        }}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                        title={
                          isAr
                            ? 'يمسح قائمة الانتظار فقط ولا يمسح أي منتج من الهاتف أو Supabase'
                            : 'Clears pending retry list only; never deletes products'
                        }
                      >
                        {isAr ? 'مسح قائمة الانتظار فقط' : 'Clear Queue Only'}
                      </button>
                    </div>
                  </div>

                  {pendingCompareError && (
                    <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-[11px] font-bold text-rose-700 dark:text-rose-200">
                      {pendingCompareError}
                    </div>
                  )}

                  <div className="space-y-2 max-h-72 overflow-y-auto">
                    {pendingInspectionList.map((entry) => {
                      const cmp = pendingComparisons[entry.id];
                      const statusBadge = cmp
                        ? cmp.status === 'older_local'
                          ? {
                              label: isAr
                                ? 'أقدم من Supabase (محمي: لن يتم دفعه)'
                                : 'Older than Supabase (Protected)',
                              cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                            }
                          : cmp.status === 'equal'
                          ? {
                              label: isAr ? 'مطابق لـ Supabase' : 'Matches Supabase',
                              cls: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }
                          : cmp.status === 'newer_local'
                          ? {
                              label: isAr ? 'أحدث محلياً' : 'Newer locally',
                              cls: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200'
                            }
                          : cmp.status === 'remote_deleted'
                          ? {
                              label: isAr ? 'محذوف في Supabase' : 'Deleted in Supabase',
                              cls: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200'
                            }
                          : cmp.status === 'new_local_only'
                          ? {
                              label: isAr ? 'منتج جديد محلياً فقط' : 'New local only',
                              cls: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200'
                            }
                          : {
                              label: isAr ? 'تاريخ غير محدد' : 'Unknown timestamp',
                              cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200'
                            }
                        : null;

                      return (
                        <div
                          key={entry.id}
                          className="p-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-wrap items-start justify-between gap-2 text-[11px]"
                        >
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-black text-slate-900 dark:text-white truncate">
                                {entry.name}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px] text-slate-600 dark:text-slate-300">
                                {entry.id}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                                {entry.localSource === 'pending_ids_only'
                                  ? isAr
                                    ? 'معرّف انتظار فقط'
                                    : 'Pending ID only'
                                  : entry.localSource === 'both'
                                  ? 'pending_sync + ID'
                                  : 'pending_sync'}
                              </span>
                              {statusBadge && (
                                <span className={`px-1.5 py-0.5 rounded text-[10px] font-black ${statusBadge.cls}`}>
                                  {statusBadge.label}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-300">
                              {entry.price !== undefined && (
                                <span>
                                  {isAr ? 'محلي:' : 'Local:'} <b>{entry.price} DH</b>
                                </span>
                              )}
                              {entry.stock !== undefined && (
                                <span>
                                  {isAr ? 'المخزون:' : 'Stock:'} <b>{entry.stock}</b>
                                </span>
                              )}
                              {entry.published !== undefined && (
                                <span>
                                  {entry.published
                                    ? isAr
                                      ? 'منشور'
                                      : 'Published'
                                    : isAr
                                    ? 'غير منشور'
                                    : 'Hidden'}
                                </span>
                              )}
                              {entry.localUpdatedAtIso && (
                                <span className="font-mono text-[10px] text-slate-400">
                                  {new Date(entry.localUpdatedAtIso).toLocaleString('ar-MA')}
                                </span>
                              )}
                            </div>

                            {entry.changedFields.length > 0 && (
                              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                {isAr ? 'الحقول المعدلة:' : 'Changed fields:'}{' '}
                                <span className="font-mono">{entry.changedFields.join(', ')}</span>
                              </div>
                            )}

                            {cmp && cmp.remoteExists && (
                              <div className="text-[10px] text-indigo-700 dark:text-indigo-300 flex flex-wrap items-center gap-2">
                                <span>
                                  {isAr ? 'في Supabase:' : 'In Supabase:'}{' '}
                                  {cmp.remotePrice !== undefined ? `${cmp.remotePrice} DH` : '—'}
                                  {cmp.remoteStock !== undefined ? ` · مخزون ${cmp.remoteStock}` : ''}
                                </span>
                                {cmp.remoteUpdatedAtIso && (
                                  <span className="font-mono">
                                    ({new Date(cmp.remoteUpdatedAtIso).toLocaleString('ar-MA')})
                                  </span>
                                )}
                                {cmp.differences.length > 0 && (
                                  <span className="font-bold">
                                    {isAr ? 'الفرق:' : 'Diff:'} {cmp.differences.join(' · ')}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setPendingSyncStats(discardPendingSyncItem(entry.id));
                              setPendingInspectionList(getPendingSyncInspectionList(products));
                              setPendingComparisons((prev) => {
                                const next = { ...prev };
                                delete next[entry.id];
                                return next;
                              });
                            }}
                            className="px-2 py-1 rounded-md text-[10px] font-bold bg-slate-100 hover:bg-rose-100 dark:bg-slate-800 dark:hover:bg-rose-950 text-slate-700 hover:text-rose-700 dark:text-slate-300 dark:hover:text-rose-200 flex items-center gap-1 shrink-0"
                            title={
                              isAr
                                ? 'إزالة من قائمة الانتظار فقط بدون حذف المنتج'
                                : 'Remove from pending queue only'
                            }
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>{isAr ? 'تجاهل' : 'Discard'}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* سطر: مزامنة Cloudflare Worker [ON/OFF] + طابور الانتظار + تجربة على منتج واحد */}
            <div className="pt-2.5 pb-1 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-slate-900 dark:text-white">
                    {isAr ? 'مزامنة Cloudflare Worker للموقع' : 'Cloudflare Worker Storefront Sync'}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                      cloudflareEnabled
                        ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {cloudflareEnabled ? 'ON' : 'OFF'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isTestingSingleDual}
                    onClick={async () => {
                      if (isTestingSingleDual) return;
                      const candidate =
                        products.find((p) => !p.deleted && (p.published || p.is_published)) ||
                        products.find((p) => !p.deleted);
                      if (!candidate) {
                        setSingleDualTestResult({
                          ok: false,
                          summary: isAr ? 'لا يوجد منتج محلي للاختبار حالياً' : 'No local product available'
                        });
                        return;
                      }
                      setIsTestingSingleDual(true);
                      setSingleDualTestResult(null);
                      try {
                        const res = await testSingleProductDualSync({
                          product: candidate,
                          categories,
                          allProducts: products
                        });
                        setPendingSyncStats(getPendingSyncStats());
                        setCfPendingStats(getCloudflarePendingStats());
                        setCfUsageSummary(getCloudflareUsageSummary());
                        const cfTxt = res.result.cloudflare.ok
                          ? 'Cloudflare ✓'
                          : res.result.cloudflare.queued
                          ? 'Cloudflare (انتظار)'
                          : 'Cloudflare ✗';
                        const supaTxt = res.result.supabase.ok
                          ? 'Supabase ✓'
                          : res.result.supabase.queued
                          ? 'Supabase (انتظار)'
                          : 'Supabase ✗';
                        setSingleDualTestResult({
                          ok: res.ok,
                          summary: isAr
                            ? `اختبار "${candidate.name}" (v${res.syncVersion}) · ${cfTxt} · ${supaTxt} · قائمة الانتظار قبل/بعد: ${res.supabasePendingBefore} ← ${res.supabasePendingAfter} (${res.preservedExistingPending ? 'تم الحفاظ على كل التغييرات المعلقة' : 'تنبيه'})`
                            : `Tested "${candidate.name}" (v${res.syncVersion}) · ${cfTxt} · ${supaTxt} · Pending: ${res.supabasePendingBefore} -> ${res.supabasePendingAfter}`
                        });
                      } finally {
                        setIsTestingSingleDual(false);
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-xl text-[11px] font-black bg-orange-50 hover:bg-orange-100 dark:bg-orange-950/40 dark:hover:bg-orange-900/50 border border-orange-200 dark:border-orange-800 text-orange-700 dark:text-orange-300 transition-colors disabled:opacity-50"
                  >
                    {isTestingSingleDual
                      ? isAr
                        ? 'جاري الاختبار...'
                        : 'Testing...'
                      : isAr
                      ? 'تجربة على منتج واحد الآن'
                      : 'Test 1 Product Now'}
                  </button>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={cloudflareEnabled}
                    onClick={async () => {
                      const next = !cloudflareEnabled;
                      setCloudflareEnabled(next);
                      setCloudflareEnabledState(next);
                      if (next) {
                        setImportError(null);
                        setImportSuccess(
                          isAr
                            ? 'تم تفعيل Cloudflare Worker — جاري إرسال التغييرات المعلقة...'
                            : 'Cloudflare sync turned ON — flushing pending changes...'
                        );
                        const res = await flushCloudflarePendingQueue({
                          allProducts: products,
                          categories
                        });
                        setCfPendingStats(getCloudflarePendingStats());
                        setCfUsageSummary(getCloudflareUsageSummary());
                        if (res.error && res.remainingCount > 0) {
                          setImportError(res.error);
                        } else {
                          setImportSuccess(
                            isAr
                              ? `Cloudflare ON — تمت مزامنة ${res.syncedCount} تغيير (في الانتظار: ${res.remainingCount})`
                              : `Cloudflare ON — synced ${res.syncedCount} changes (${res.remainingCount} remaining)`
                          );
                          setTimeout(() => setImportSuccess(null), 5000);
                        }
                      } else {
                        setCfPendingStats(getCloudflarePendingStats());
                        setImportSuccess(
                          isAr
                            ? 'تم إيقاف Cloudflare Worker يدوياً (OFF) — ستُحفظ التعديلات في طابوره المستقل'
                            : 'Cloudflare turned OFF — updates will queue independently'
                        );
                        setTimeout(() => setImportSuccess(null), 4000);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black transition-colors border shadow-2xs ${
                      cloudflareEnabled
                        ? 'bg-emerald-600 hover:bg-emerald-700 border-emerald-500 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {cloudflareEnabled
                      ? isAr
                        ? 'مفعل (ON) — اضغط للإيقاف'
                        : 'Enabled (ON) — Turn OFF'
                      : isAr
                      ? 'متوقف (OFF) — اضغط للتفعيل'
                      : 'Disabled (OFF) — Turn ON'}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      !cloudflareEnabled
                        ? 'bg-slate-400'
                        : !isOnline || Boolean(cfUsageSummary.lastError)
                        ? 'bg-rose-500'
                        : 'bg-emerald-500'
                    }`}
                  />
                  <span className="font-bold">
                    {!cloudflareEnabled
                      ? isAr
                        ? 'الحالة: Cloudflare متوقف يدوياً (الموقع يقرأ من Supabase)'
                        : 'Status: Cloudflare paused (Storefront falls back to Supabase)'
                      : !isOnline
                      ? isAr
                        ? 'الحالة: غير متصل بالإنترنت'
                        : 'Status: Offline'
                      : cfUsageSummary.lastError
                      ? `${isAr ? 'الحالة:' : 'Status:'} ${cfUsageSummary.lastError}`
                      : isAr
                      ? `الحالة: نشط ومتصل (souk-publish + D1) · كتابة D1 اليوم: ${cfUsageSummary.writesToday}/${cfUsageSummary.dailyWriteLimit.toLocaleString('en-US')}`
                      : `Status: Active (souk-publish + D1) · D1 writes today: ${cfUsageSummary.writesToday}/${cfUsageSummary.dailyWriteLimit.toLocaleString('en-US')}`}
                  </span>
                </div>

                <span className="font-mono font-bold">
                  {isAr
                    ? `في انتظار Cloudflare: ${cfPendingStats.count}`
                    : `Cloudflare pending: ${cfPendingStats.count}`}
                </span>
              </div>

              {!cloudflareEnabled && cfPendingStats.hasOlderThanTwoDays && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-bold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>
                    {isAr
                      ? `Cloudflare موقف، ${cfPendingStats.count} تغيير للموقع ما ترفعش لأكثر من يومين!`
                      : `Cloudflare paused, ${cfPendingStats.count} changes unsynced for >2 days!`}
                  </span>
                </div>
              )}

              {singleDualTestResult && (
                <div
                  className={`p-2.5 rounded-xl border text-xs font-bold ${
                    singleDualTestResult.ok
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {singleDualTestResult.summary}
                </div>
              )}
            </div>

            {importSuccess && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 font-bold">
                {importSuccess}
              </div>
            )}
            {importError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-bold">
                {importError}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5 pt-1 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                disabled={isExportingAllInOne}
                onClick={async () => {
                  if (isExportingAllInOne) return;
                  setIsExportingAllInOne(true);
                  setImportError(null);
                  try {
                    const res = await exportCompleteAllInOneBackupFile();
                    setImportSuccess(
                      isAr
                        ? `تم حفظ النسخة الاحتياطية HTML الشاملة في ملف واحد (${res.stats.ordersCount} فاتورة · ${res.stats.productsCount} سلعة · ${res.stats.productImagesCount} صورة منتج · ${res.stats.creditTransactionsCount} عملية كريدي): ${res.filename}`
                        : `Complete HTML backup saved (${res.stats.ordersCount} invoices, ${res.stats.productsCount} products, ${res.stats.productImagesCount} photos, ${res.stats.creditTransactionsCount} credit entries)`
                    );
                    setTimeout(() => setImportSuccess(null), 7000);
                  } catch (err) {
                    setImportSuccess(null);
                    setImportError(
                      err instanceof Error
                        ? err.message
                        : isAr
                        ? 'تعذر إنشاء النسخة الاحتياطية الشاملة'
                        : 'Complete backup export failed'
                    );
                  } finally {
                    setIsExportingAllInOne(false);
                  }
                }}
                className="px-4 py-2.5 text-xs font-black rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white transition-colors flex items-center gap-2 shadow-2xs whitespace-nowrap shrink-0"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>
                  {isExportingAllInOne
                    ? isAr
                      ? 'جاري تجميع كل البيانات والصور...'
                      : 'Building complete backup...'
                    : isAr
                    ? 'نسخة HTML للعرض والطباعة (ملف واحد)'
                    : 'Printable HTML Archive (All-in-One)'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const res = saveLocalSnapshot();
                  setImportError(null);
                  setImportSuccess(
                    res.success
                      ? isAr
                        ? `تم حفظ نقطة استعادة سريعة في المتصفح (${new Date(res.timestamp).toLocaleTimeString('ar-MA')})`
                        : 'Local snapshot saved!'
                      : isAr
                      ? 'تعذر حفظ نقطة الاستعادة'
                      : 'Snapshot failed'
                  );
                }}
                className="px-4 py-2.5 text-xs font-bold rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 text-emerald-800 dark:text-emerald-200 transition-colors flex items-center gap-2 shadow-2xs"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{isAr ? 'نقطة استعادة سريعة' : 'Save Quick Snapshot'}</span>
              </button>

              <div className="w-full sm:w-auto flex flex-wrap items-center gap-2 p-2 rounded-2xl border-2 border-amber-300/90 dark:border-amber-700/80 bg-amber-50/70 dark:bg-amber-950/30">
                <span
                  className={`px-2 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 ${
                    isRestoreButtonUnlocked
                      ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                      : 'bg-amber-200/80 dark:bg-amber-900/70 text-amber-900 dark:text-amber-200'
                  }`}
                >
                  <Shield className="w-3 h-3 shrink-0" />
                  <span>
                    {isRestoreButtonUnlocked
                      ? isAr
                        ? 'مفتوح مؤقتاً'
                        : 'Unlocked'
                      : isAr
                      ? 'زر محمي ومقفل'
                      : 'Protected & Locked'}
                  </span>
                </span>

                {!isRestoreButtonUnlocked ? (
                  <>
                    <button
                      type="button"
                      disabled
                      title={
                        isAr
                          ? 'الزر مقفول للحماية — اضغط على فتح الحماية بالرقم السري أولاً'
                          : 'Locked for protection — unlock with PIN first'
                      }
                      className="px-3.5 py-2 text-xs font-black rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-700 flex items-center gap-1.5 cursor-not-allowed opacity-85"
                    >
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span>{isAr ? 'استعادة آخر نقطة حفظ' : 'Restore Last Snapshot'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSnapshotPinInput('');
                        setSnapshotPinError(null);
                        setRestorePinModalStep('pin');
                      }}
                      className="px-4 py-2 text-xs font-black rounded-xl bg-[#e67e22] hover:bg-[#d35400] text-white transition-colors flex items-center gap-1.5 shadow-sm active:scale-95"
                    >
                      <KeyRound className="w-3.5 h-3.5 shrink-0" />
                      <span>{isAr ? 'فك قفل الاستعادة بالرقم السري' : 'Unlock Restore with PIN'}</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setRestorePinModalStep('confirm')}
                      className="px-4 py-2 text-xs font-black rounded-xl bg-[#e67e22] hover:bg-[#d35400] text-white transition-colors flex items-center gap-1.5 shadow-sm active:scale-95"
                    >
                      <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                      <span>{isAr ? 'استعادة آخر نقطة حفظ الآن' : 'Restore Last Snapshot Now'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsRestoreButtonUnlocked(false)}
                      className="px-3 py-2 text-xs font-bold rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors flex items-center gap-1"
                    >
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span>{isAr ? 'قفل الزر' : 'Lock'}</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setDbBackupsPinInput('');
                    setDbBackupsPinError(null);
                    setDbBackupsModalStep('pin');
                  }}
                  className="px-4 py-2 text-xs font-black rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition-colors flex items-center gap-1.5 shadow-sm active:scale-95"
                  title="Data Base Backups"
                >
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>Data Base Backups</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setCurrentMahalPinInput('');
                  setNewMahalPinInput('');
                  setNewMahalPinError(null);
                  setShowChangeMahalPinModal(true);
                }}
                className="px-4 py-2.5 text-xs font-extrabold rounded-xl bg-slate-700 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 text-white transition-colors flex items-center gap-2 shadow-2xs"
              >
                <KeyRound className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'بدل الرقم السري' : 'Change Snapshot PIN'}</span>
              </button>

              <button
                type="button"
                onClick={async () => {
                  setJsonTransferMode('copy');
                  setCopiedJsonTransfer(false);
                  setShowJsonTransferModal(true);
                  try {
                    const unified = await buildCompleteUnifiedBackupObject();
                    setJsonTransferText(JSON.stringify(unified));
                  } catch {
                    setJsonTransferText(JSON.stringify(buildFullBackupObject()));
                  }
                }}
                className="px-4 py-2.5 text-xs font-black rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 text-emerald-800 dark:text-emerald-200 transition-colors flex items-center gap-2 shadow-2xs whitespace-nowrap shrink-0"
              >
                <Copy className="w-4 h-4" />
                <span>{isAr ? 'نقل سريع JSON (نسخ / لصق للأجهزة و APK)' : 'Quick Copy / Paste JSON Transfer'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const res = exportImagesBackupJson();
                  setImportError(null);
                  setImportSuccess(
                    isAr
                      ? `تم حفظ ملف الصور بنجاح (${res.productImagesCount} صورة منتج · ${res.categoryImagesCount} صورة قسم)`
                      : `Images backup saved (${res.productImagesCount} products, ${res.categoryImagesCount} categories)`
                  );
                  setTimeout(() => setImportSuccess(null), 5000);
                }}
                className="px-4 py-2.5 text-xs font-black rounded-xl bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white transition-colors flex items-center gap-2 shadow-2xs whitespace-nowrap shrink-0"
              >
                <ImagePlus className="w-4 h-4" />
                <span>{isAr ? 'حفظ الصور' : 'Save Images'}</span>
              </button>

              <label className="px-4 py-2.5 text-xs font-black rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 transition-colors flex items-center gap-2 shadow-2xs cursor-pointer whitespace-nowrap shrink-0">
                <Upload className="w-4 h-4" />
                <span>{isAr ? 'استرجاع الصور' : 'Restore Images'}</span>
                <input
                  type="file"
                  accept="*/*"
                  onChange={handleImportImagesFile}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={async () => {
                  try {
                    const res = await exportUnifiedCatalogHtmlFile();
                    setImportError(null);
                    setImportSuccess(
                      isAr
                        ? `تم إنشاء النسخة الموحدة في ملف واحد (${res.count} سلعة · ${res.withImages} صورة): ${res.filename}`
                        : `Unified single-file catalog saved (${res.count} products, ${res.withImages} photos)`
                    );
                    setTimeout(() => setImportSuccess(null), 6000);
                  } catch (err) {
                    setImportSuccess(null);
                    setImportError(err instanceof Error ? err.message : 'Unified export failed');
                  }
                }}
                className="px-4 py-2.5 text-xs font-black rounded-xl bg-teal-600 hover:bg-teal-700 text-white transition-colors flex items-center gap-2 shadow-2xs whitespace-nowrap shrink-0"
              >
                <PackageCheck className="w-4 h-4" />
                <span>
                  {isAr
                    ? 'نسخة موحدة: السلع + الصور + الأثمان (ملف واحد)'
                    : 'Unified Catalog File (HTML + Photos + Prices)'}
                </span>
              </button>

              <label className="px-4 py-2.5 text-xs font-black rounded-xl border border-teal-300 dark:border-teal-700 bg-teal-50 dark:bg-teal-950/40 hover:bg-teal-100 text-teal-800 dark:text-teal-200 transition-colors flex items-center gap-2 shadow-2xs cursor-pointer whitespace-nowrap shrink-0">
                <Upload className="w-4 h-4" />
                <span>
                  {isAr ? 'استيراد النسخة الموحدة (HTML / JSON)' : 'Import Unified Catalog (HTML / JSON)'}
                </span>
                <input
                  type="file"
                  accept="*/*"
                  onChange={handleImportUnifiedCatalogFile}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={handleExportProductsCsv}
                className="px-3.5 py-2.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-700 dark:text-slate-200 transition-colors flex items-center gap-1.5"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <span>{isAr ? 'تصدير الكتالوج CSV' : 'Catalog CSV'}</span>
              </button>

              <button
                type="button"
                onClick={handleExportRemoteOrdersCsv}
                className="px-3.5 py-2.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-700 dark:text-slate-200 transition-colors flex items-center gap-1.5"
              >
                <FileSpreadsheet className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                <span>{isAr ? 'تصدير طلبات التوصيل CSV' : 'Orders CSV'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowImportProductsModal(true)}
                className="px-4 py-2.5 text-xs font-bold rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 transition-colors flex items-center gap-2 shadow-2xs"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <span>{isAr ? 'استيراد قائمة المنتجات من إكسل / CSV' : 'Import Products (Excel/CSV)'}</span>
              </button>
            </div>

            {/* بطاقتا الذاكرة الداخلية في التطبيق: صور المنتجات + السلعة والبيانات الكاملة */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {/* بطاقة ذاكرة صور المنتجات الداخلية في التطبيق وزر تحميل كل الصور أوفلاين */}
              <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-3 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <Database className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-black text-slate-900 dark:text-white flex flex-wrap items-center gap-1.5">
                          <span>{isAr ? 'ذاكرة صور المنتجات الداخلية (APK Storage)' : 'Internal App Image Storage (APK)'}</span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                            Directory.Data
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                          {isAr
                            ? 'تُخزن الصور في مساحة التطبيق الداخلية الدائمة، ولا تُمسح أبداً عند مسح كاش المتصفح أو التاريخ.'
                            : 'Permanently saved in internal app files (Directory.Data), never wiped on cache clear.'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-800 text-xs font-black text-emerald-700 dark:text-emerald-300 font-mono tabular-nums">
                      {apkImageStats
                        ? `${apkImageStats.count} ${isAr ? 'صورة' : 'images'} (${apkImageStats.productCount} ${isAr ? 'سلعة' : 'P'} + ${apkImageStats.categoryCount} ${isAr ? 'قسم' : 'C'}) · ${apkImageStats.formattedSize}`
                        : isAr
                        ? 'جاري الفحص...'
                        : 'Scanning...'}
                    </div>
                    <button
                      type="button"
                      disabled={isDownloadingAllImages}
                      onClick={async () => {
                        setIsDownloadingAllImages(true);
                        setImageDownloadProgress(null);
                        setImportError(null);
                        setImportSuccess(null);
                        try {
                          // Migrates local Base64 first (works offline) and downloads ONLY missing Cloudinary images
                          const res = await downloadAllImagesOffline(
                            products || [],
                            categories || [],
                            {
                              onProgress: (p) => setImageDownloadProgress(p)
                            }
                          );
                          const updated = await getAppImageFilesystemStats();
                          setApkImageStats(updated);
                          if (res.failedCount > 0) {
                            setImportError(
                              isAr
                                ? `نُفذ ${res.downloadedCount} تنزيل · ${res.migratedCount} نقل · ${res.skippedCount} متخطى · أخطاء: ${res.failedCount}`
                                : `Downloaded: ${res.downloadedCount} · Migrated: ${res.migratedCount} · Skipped: ${res.skippedCount} · Failed: ${res.failedCount}`
                            );
                          } else {
                            setImportSuccess(
                              isAr
                                ? `جاهز! ${res.downloadedCount} نزل · ${res.migratedCount} اتنقل لـ Directory.Data · ${res.skippedCount} كان موجود وتخطيناه.`
                                : `Done! ${res.downloadedCount} downloaded · ${res.migratedCount} migrated · ${res.skippedCount} skipped.`
                            );
                            setTimeout(() => setImportSuccess(null), 7000);
                          }
                        } catch {
                          setImportError(isAr ? 'حدث خطأ أثناء حفظ الصور' : 'Failed to store images');
                        } finally {
                          setIsDownloadingAllImages(false);
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black text-xs flex items-center gap-1.5 shadow-sm transition-colors"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isDownloadingAllImages ? 'animate-spin' : ''}`} />
                      <span>{isAr ? 'تحميل كل التصاور أوفلاين' : 'Download All Images Offline'}</span>
                    </button>
                  </div>
                </div>

                {imageDownloadProgress && (
                  <div className="space-y-1.5 pt-2 border-t border-emerald-200/80 dark:border-emerald-800/70">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-700 dark:text-slate-300 font-mono tabular-nums">
                      <span>
                        {imageDownloadProgress.processedCount} / {imageDownloadProgress.totalCount}
                        {imageDownloadProgress.currentLabel ? ` · ${imageDownloadProgress.currentLabel}` : ''}
                      </span>
                      <span>
                        {isAr
                          ? `نزل: ${imageDownloadProgress.downloadedCount} · نقل: ${imageDownloadProgress.migratedCount} · متخطى: ${imageDownloadProgress.skippedCount} · أخطاء: ${imageDownloadProgress.failedCount}`
                          : `DL: ${imageDownloadProgress.downloadedCount} · Mig: ${imageDownloadProgress.migratedCount} · Skip: ${imageDownloadProgress.skippedCount} · Err: ${imageDownloadProgress.failedCount}`}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-emerald-100 dark:bg-emerald-950 overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 transition-all duration-150"
                        style={{
                          width: `${
                            imageDownloadProgress.totalCount > 0
                              ? Math.min(
                                  100,
                                  Math.round(
                                    (imageDownloadProgress.processedCount / imageDownloadProgress.totalCount) * 100
                                  )
                                )
                              : 0
                          }%`
                        }}
                      />
                    </div>
                    {imageDownloadProgress.errors.length > 0 && (
                      <p className="text-[10px] font-bold text-rose-600 dark:text-rose-400">
                        {isAr ? 'آخر الأخطاء: ' : 'Recent errors: '}
                        {imageDownloadProgress.errors.join('، ')}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* بطاقة ذاكرة السلعة والبيانات الداخلية (APK Storage) */}
              <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-3 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <PackageCheck className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-black text-slate-900 dark:text-white flex flex-wrap items-center gap-1.5">
                          <span>{isAr ? 'ذاكرة السلعة والبيانات الداخلية (APK Storage)' : 'Internal Catalog & Data Storage (APK)'}</span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                            SQLite + Directory.Data
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                          {isAr
                            ? 'جميع معلومات التطبيق مسجلة أوفلاين في هاد الذاكرة: السلعة بالاسم والثمن والعدد في المخزون والقسم والوصف، والأقسام، والأثمان.'
                            : 'All catalog data stored offline: products (name, price, stock, category, description), categories, and prices.'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* إحصائيات حقيقية حية من SQLite و Directory.Data */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800">
                      <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                        {isAr ? 'السلع المسجلة' : 'Stored Products'}
                      </div>
                      <div className="text-xs font-black text-emerald-700 dark:text-emerald-300 font-mono tabular-nums mt-0.5">
                        {offlineCatalogStats
                          ? `${offlineCatalogStats.productCount} ${isAr ? 'سلعة' : 'items'}`
                          : '...'}
                      </div>
                      <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {offlineCatalogStats
                          ? `${offlineCatalogStats.categoryCount} ${isAr ? 'قسم' : 'cats'}`
                          : ''}
                      </div>
                    </div>

                    <div className="px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800">
                      <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                        {isAr ? 'حجم SQLite' : 'SQLite Size'}
                      </div>
                      <div className="text-xs font-black text-emerald-700 dark:text-emerald-300 font-mono tabular-nums mt-0.5">
                        {offlineCatalogStats ? offlineCatalogStats.formattedSqliteSize : '...'}
                      </div>
                      <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {offlineCatalogStats
                          ? `${isAr ? 'الملف:' : 'File:'} ${offlineCatalogStats.formattedCatalogFileSize}`
                          : ''}
                      </div>
                    </div>

                    <div className="px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800">
                      <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                        {isAr ? 'آخر تحديث' : 'Last Updated'}
                      </div>
                      <div className="text-[11px] font-black text-slate-800 dark:text-slate-200 font-mono tabular-nums mt-0.5 leading-tight">
                        {offlineCatalogStats?.lastUpdatedAt
                          ? new Date(offlineCatalogStats.lastUpdatedAt).toLocaleString(
                              isAr ? 'ar-MA' : 'fr-MA',
                              {
                                month: '2-digit',
                                day: '2-digit',
                                hour: '2-digit',
                                minute: '2-digit'
                              }
                            )
                          : '—'}
                      </div>
                    </div>
                  </div>

                  {!supabaseEnabled && (
                    <div className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-[11px] font-bold text-amber-800 dark:text-amber-300 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                      <span>
                        {isAr
                          ? 'مزامنة Supabase طافية بزر الإيقاف (OFF) — شغّلها أولاً باش تقدر تنزل البيانات.'
                          : 'Supabase sync is switched OFF — turn it ON first before downloading.'}
                      </span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                      {isAr ? 'التحميل يدوي بضغطة زر فقط (لا يبدأ تلقائياً)' : 'Manual button trigger only'}
                    </span>
                    <button
                      type="button"
                      disabled={isDownloadingAllCatalogData}
                      onClick={async () => {
                        setCatalogDownloadError(null);
                        setCatalogDownloadResult(null);
                        if (!isSupabaseEnabled()) {
                          const offWarning = isAr
                            ? 'تنبيه: مزامنة Supabase متوقفة بزر الإيقاف (OFF). شغّل زر المزامنة أعلاه أولاً قبل بدء تحميل السلعة والبيانات.'
                            : 'Warning: Supabase sync is OFF. Enable sync above first before downloading catalog data.';
                          setCatalogDownloadError(offWarning);
                          setImportError(offWarning);
                          return;
                        }
                        setIsDownloadingAllCatalogData(true);
                        setCatalogDownloadProgress({ page: 0, fetchedCount: 0, estimatedTotal: null });
                        setImportError(null);
                        setImportSuccess(null);
                        try {
                          const res = await downloadAllCatalogDataOffline({
                            onProgress: (p) => setCatalogDownloadProgress(p)
                          });
                          const refreshedStats = await getOfflineCatalogStorageStats();
                          setOfflineCatalogStats(refreshedStats);
                          if (!res.success) {
                            const errMsg =
                              res.error ||
                              (isAr
                                ? 'توقف التنزيل قبل ما يكمل — بياناتك المحلية بقات محفوظة كيف ما هي.'
                                : 'Download interrupted — existing local data remained intact.');
                            setCatalogDownloadError(errMsg);
                            setImportError(errMsg);
                          } else {
                            setCatalogDownloadResult({
                              totalProducts: res.totalProductsInMemory ?? refreshedStats.productCount,
                              totalCategories: res.totalCategoriesInMemory ?? refreshedStats.categoryCount,
                              formattedSize: res.formattedSize ?? refreshedStats.formattedTotalSize,
                              addedCount: res.addedCount ?? 0,
                              updatedCount: res.updatedCount ?? 0
                            });
                            setImportSuccess(
                              isAr
                                ? `تم تحميل وحفظ ${res.totalProductsInMemory ?? refreshedStats.productCount} سلعة و ${res.totalCategoriesInMemory ?? refreshedStats.categoryCount} قسم في الذاكرة الداخلية (${res.formattedSize ?? refreshedStats.formattedTotalSize})`
                                : `Saved ${res.totalProductsInMemory ?? refreshedStats.productCount} products & ${res.totalCategoriesInMemory ?? refreshedStats.categoryCount} categories offline (${res.formattedSize ?? refreshedStats.formattedTotalSize})`
                            );
                            setTimeout(() => setImportSuccess(null), 8000);
                          }
                        } catch {
                          const fallbackErr = isAr
                            ? 'توقف التنزيل — البيانات المحلية بقات محفوظة كيف ما هي.'
                            : 'Download failed — existing local data preserved.';
                          setCatalogDownloadError(fallbackErr);
                          setImportError(fallbackErr);
                        } finally {
                          setIsDownloadingAllCatalogData(false);
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black text-xs flex items-center gap-1.5 shadow-sm transition-colors"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isDownloadingAllCatalogData ? 'animate-spin' : ''}`} />
                      <span>
                        {isAr ? 'تحميل جميع السلعة والبيانات أوفلاين' : 'Download All Catalog Data Offline'}
                      </span>
                    </button>
                  </div>
                </div>

                {isDownloadingAllCatalogData && catalogDownloadProgress && (
                  <div className="space-y-1.5 pt-2 border-t border-emerald-200/80 dark:border-emerald-800/70">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-700 dark:text-slate-300 font-mono tabular-nums">
                      <span>
                        {catalogDownloadProgress.estimatedTotal && catalogDownloadProgress.estimatedTotal > 0
                          ? `${catalogDownloadProgress.fetchedCount} / ${catalogDownloadProgress.estimatedTotal} ${isAr ? 'سلعة' : 'products'}`
                          : `${catalogDownloadProgress.fetchedCount} ${isAr ? 'سلعة نزلت' : 'fetched'}`}
                      </span>
                      <span>
                        {catalogDownloadProgress.page > 0
                          ? `${isAr ? 'دفعة' : 'Page'} ${catalogDownloadProgress.page}`
                          : isAr
                          ? 'جاري الاتصال...'
                          : 'Connecting...'}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-emerald-100 dark:bg-emerald-950 overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 transition-all duration-150"
                        style={{
                          width: `${
                            catalogDownloadProgress.estimatedTotal && catalogDownloadProgress.estimatedTotal > 0
                              ? Math.min(
                                  100,
                                  Math.round(
                                    (catalogDownloadProgress.fetchedCount /
                                      catalogDownloadProgress.estimatedTotal) *
                                      100
                                  )
                                )
                              : catalogDownloadProgress.fetchedCount > 0
                              ? 65
                              : 15
                          }%`
                        }}
                      />
                    </div>
                  </div>
                )}

                {catalogDownloadResult && !isDownloadingAllCatalogData && (
                  <div className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-[11px] font-black text-emerald-800 dark:text-emerald-300 space-y-0.5">
                    <div>
                      {isAr
                        ? `النتيجة: ${catalogDownloadResult.totalProducts} سلعة مسجلة في الذاكرة · ${catalogDownloadResult.totalCategories} قسم · الحجم: ${catalogDownloadResult.formattedSize}`
                        : `Result: ${catalogDownloadResult.totalProducts} products stored · ${catalogDownloadResult.totalCategories} categories · Size: ${catalogDownloadResult.formattedSize}`}
                    </div>
                    <div className="text-[10px] font-bold text-slate-600 dark:text-slate-400">
                      {isAr
                        ? `تزادت ${catalogDownloadResult.addedCount} جديدة · تحدثت ${catalogDownloadResult.updatedCount}`
                        : `Added ${catalogDownloadResult.addedCount} · Updated ${catalogDownloadResult.updatedCount}`}
                    </div>
                  </div>
                )}

                {catalogDownloadError && !isDownloadingAllCatalogData && (
                  <div className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-[11px] font-bold text-rose-700 dark:text-rose-300">
                    {catalogDownloadError}
                  </div>
                )}
              </div>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {isAr
                ? `الصور المحفوظة محلياً حالياً: ${products.filter((p) => Boolean(p.image || p.localImagePath)).length} صورة سلعة · ${categories.filter((c) => Boolean(c.image || c.localImagePath)).length} صورة قسم`
                : `Local images stored: ${products.filter((p) => Boolean(p.image || p.localImagePath)).length} products · ${categories.filter((c) => Boolean(c.image || c.localImagePath)).length} categories`}
            </p>
            </div>

            {settingsPage === 'danger' && (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setRestorePinInput('');
                    setRestorePermissionError(null);
                    setShowRestoreDefaultsModal(true);
                  }}
                  className="min-h-[44px] px-4 py-2.5 text-xs font-black rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 hover:bg-rose-100 transition-colors flex items-center gap-2 shadow-2xs"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <RefreshCw className="w-4 h-4" />
                  <span>{t.reset_demo}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowClearAllInvoicesModal(true)}
                  className="min-h-[44px] px-4 py-2.5 text-xs font-black rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-600 hover:bg-rose-700 text-white transition-colors flex items-center gap-2 shadow-2xs"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{isAr ? 'مسح جميع الفواتير' : 'Clear All Invoices'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowInvoicesTrashModal(true)}
                  className="min-h-[44px] px-4 py-2.5 text-xs font-bold rounded-xl border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100 transition-colors flex items-center gap-2 shadow-2xs"
                >
                  <Trash2 className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span>
                    {isAr ? 'سلة المهملات (30 يوم)' : 'Invoices Trash (30d)'}
                    {invoicesTrashState.batches.length > 0
                      ? ` (${invoicesTrashState.batches.reduce((s, b) => s + b.orders.length, 0)})`
                      : ''}
                  </span>
                </button>
              </div>
            )}

            {/* Permission-Gated Modal for Restoring Default Data (إذن استعادة البيانات الافتراضية) */}
            {showRestoreDefaultsModal && (() => {
              const hasRolePermission = currentUser.role === 'manager' || allowCashierRestoreDefaults;
              const needsManagerPin = requirePinForRestoreDefaults || !hasRolePermission;

              return (
                <div
                  className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4"
                  dir={isAr ? 'rtl' : 'ltr'}
                >
                  <div className="bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 rounded-3xl shadow-lg w-full max-w-md p-6 space-y-4">
                    <div className="flex items-start gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                        <AlertTriangle className="w-6 h-6" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-base font-black text-slate-900 dark:text-white">
                          {isAr ? 'إذن استعادة البيانات الافتراضية' : 'Default Data Restore Permission'}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                          {isAr
                            ? 'هاد العملية غادي تمسح المبيعات، الكريدي، والمصاريف الحالية وترجع البيانات الافتراضية من جديد.'
                            : 'This action will erase current sales, credit ledger, and changes and restore initial default data.'}
                        </p>
                      </div>
                    </div>

                    {/* Active User Permission Status Badge */}
                    <div
                      className={`p-3 rounded-2xl border text-xs font-bold flex items-center justify-between gap-2 ${
                        hasRolePermission
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                          : 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-300'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        <span>
                          {hasRolePermission
                            ? isAr
                              ? `الحساب الحالي (${currentUser.name}): عندو صلاحية الطلب`
                              : `Account (${currentUser.name}): Authorized`
                            : isAr
                            ? `تنبيه: حساب (${currentUser.name}) ما عندوش إذن الاستعادة بلا كود المدير`
                            : `Restricted: ${currentUser.name} needs Manager PIN override`}
                        </span>
                      </div>
                    </div>

                    {needsManagerPin && (
                      <div className="space-y-1.5">
                        <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                          {isAr
                            ? 'أدخل رمز المدير السري (Manager PIN) للموافقة ومنح الإذن:'
                            : 'Enter Manager PIN to authorize restore:'}
                        </label>
                        <input
                          type="password"
                          maxLength={6}
                          value={restorePinInput}
                          onChange={(e) => {
                            setRestorePinInput(e.target.value);
                            setRestorePermissionError(null);
                          }}
                          placeholder="••••"
                          autoFocus
                          className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-center font-mono text-base font-black tracking-widest text-slate-900 dark:text-white focus:border-rose-500 focus:outline-hidden"
                        />
                      </div>
                    )}

                    {restorePermissionError && (
                      <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-xs font-black text-rose-700 dark:text-rose-300">
                        {restorePermissionError}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => {
                          const res = saveLocalSnapshot();
                          setImportSuccess(
                            res.success
                              ? isAr
                                ? 'تم حفظ نسخة احتياطية سريعة قبل الاستعادة'
                                : 'Safety snapshot saved!'
                              : null
                          );
                        }}
                        className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-black"
                      >
                        {isAr ? 'حفظ نسخة أمان أولاً' : 'Backup First'}
                      </button>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowRestoreDefaultsModal(false)}
                          className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold"
                        >
                          {isAr ? 'إلغاء' : 'Cancel'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (needsManagerPin) {
                              const preCheck = checkPinRateLimit('kadi_pos_default:manager');
                              if (!preCheck.allowed) {
                                setRestorePermissionError(
                                  isAr
                                    ? `تم القفل مؤقتاً بعد محاولات متكررة. انتظر ${preCheck.retryAfterSeconds} ثانية.`
                                    : `Locked due to failed attempts. Wait ${preCheck.retryAfterSeconds}s.`
                                );
                                return;
                              }
                              if (!verifyManagerPin(restorePinInput)) {
                                const afterCheck = checkPinRateLimit('kadi_pos_default:manager');
                                setRestorePermissionError(
                                  !afterCheck.allowed
                                    ? isAr
                                      ? `تم القفل مؤقتاً (${afterCheck.retryAfterSeconds} ث).`
                                      : `Locked for ${afterCheck.retryAfterSeconds}s.`
                                    : isAr
                                    ? `رمز المدير غير صحيح (باقي ${afterCheck.remainingAttempts} محاولات).`
                                    : `Invalid Manager PIN (${afterCheck.remainingAttempts} attempts left).`
                                );
                                return;
                              }
                            }
                            resetToDemoData();
                            setShowRestoreDefaultsModal(false);
                            setRestorePinInput('');
                            setImportError(null);
                            setImportSuccess(
                              isAr
                                ? 'تمت استعادة البيانات الافتراضية بإذن المدير بنجاح.'
                                : 'Default data restored successfully.'
                            );
                          }}
                          className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black flex items-center gap-1.5"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>{isAr ? 'منح الإذن والاستعادة الآن' : 'Authorize & Restore'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        );
      })()}

      {/* Bulk Products Excel / CSV Modal */}
      <ImportProductsModal
        isOpen={showImportProductsModal}
        onClose={() => setShowImportProductsModal(false)}
      />

      {/* Snapshot Restore PIN Gate & Confirmation Modal */}
      {restorePinModalStep !== 'closed' && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4"
          dir={isAr ? 'rtl' : 'ltr'}
        >
          <div className="bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800/70 rounded-3xl shadow-lg w-full max-w-sm p-6 space-y-4">
            {restorePinModalStep === 'pin' ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const preCheck = checkPinRateLimit('kadi_pos_default:mahal');
                  if (!preCheck.allowed) {
                    playSound('error');
                    setSnapshotPinError(
                      isAr
                        ? `تم القفل مؤقتاً للحماية. انتظر ${preCheck.retryAfterSeconds} ثانية.`
                        : `Locked for security. Wait ${preCheck.retryAfterSeconds}s.`
                    );
                    return;
                  }
                  if (verifyMahalPin(snapshotPinInput.trim())) {
                    playSound('beep');
                    setSnapshotPinError(null);
                    setIsRestoreButtonUnlocked(true);
                    setRestorePinModalStep('closed');
                    setSnapshotPinInput('');
                  } else {
                    const afterCheck = checkPinRateLimit('kadi_pos_default:mahal');
                    playSound('error');
                    setSnapshotPinError(
                      !afterCheck.allowed
                        ? isAr
                          ? `تم القفل مؤقتاً بعد 5 محاولات خاطئة (${afterCheck.retryAfterSeconds} ث).`
                          : `Locked for ${afterCheck.retryAfterSeconds}s after 5 failed attempts.`
                        : isAr
                        ? `الرقم السري غالط (باقي ${afterCheck.remainingAttempts} محاولات)!`
                        : `Wrong PIN (${afterCheck.remainingAttempts} attempts left)!`
                    );
                  }
                }}
                className="space-y-4"
              >
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-amber-100 dark:bg-amber-950/70 text-[#e67e22] flex items-center justify-center shrink-0">
                    <Lock className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-base font-black text-slate-900 dark:text-white">
                      {isAr ? 'زر الاستعادة محمي ومقفل' : 'Protected Restore Button'}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {isAr
                        ? 'أدخل الرقم السري باش تفك القفل على زر استعادة آخر نقطة حفظ:'
                        : 'Enter your 4-digit PIN to unlock the Restore Last Snapshot button:'}
                    </p>
                  </div>
                </div>

                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={snapshotPinInput}
                  onChange={(e) => {
                    setSnapshotPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                    setSnapshotPinError(null);
                  }}
                  placeholder="••••"
                  autoFocus
                  className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-center font-mono text-lg font-black tracking-widest text-slate-900 dark:text-white focus:border-[#e67e22] focus:outline-hidden"
                />

                {snapshotPinError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-xs font-black text-rose-700 dark:text-rose-300 text-center">
                    {snapshotPinError}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setRestorePinModalStep('closed');
                      setSnapshotPinInput('');
                      setSnapshotPinError(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold"
                  >
                    {isAr ? 'إلغاء' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#e67e22] hover:bg-[#d35400] text-white text-xs font-black flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{isAr ? 'فك قفل الزر' : 'Unlock Button'}</span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-amber-100 dark:bg-amber-950/70 text-amber-600 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-base font-black text-slate-900 dark:text-white">
                      {isAr ? 'واش متأكد؟' : 'Are you sure?'}
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                      {isAr
                        ? 'غادي ترجع لآخر حفظ و غتمسح اللي زدتي من بعد.'
                        : 'You will restore the last saved snapshot and erase changes made afterwards.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setRestorePinModalStep('closed');
                      setSnapshotPinInput('');
                    }}
                    className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold"
                  >
                    {isAr ? 'إلغاء' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await restoreLocalSnapshot();
                      setRestorePinModalStep('closed');
                      setIsRestoreButtonUnlocked(false);
                      setSnapshotPinInput('');
                      if (ok) {
                        setImportError(null);
                        setImportSuccess(isAr ? 'صافي، تمت الاستعادة وأُعيد قفل الزر للحماية' : 'Snapshot restored & button re-locked!');
                      } else {
                        setImportError(
                          isAr
                            ? 'لا توجد نقطة حفظ محفوظة بعد — اضغط على حفظ نقطة استعادة سريعة أولاً.'
                            : 'No local snapshot saved yet.'
                        );
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-[#e67e22] hover:bg-[#d35400] text-white text-xs font-black flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تأكيد الاستعادة' : 'Confirm Restore'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PIN-Locked Data Base Backups Modal */}
      {dbBackupsModalStep !== 'closed' && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4"
          dir={isAr ? 'rtl' : 'ltr'}
        >
          <div className="bg-white dark:bg-slate-900 border border-emerald-400 dark:border-emerald-800 rounded-3xl shadow-lg w-full max-w-md p-6 space-y-4">
            {dbBackupsModalStep === 'pin' ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const cleanPin = dbBackupsPinInput.trim();
                  const isValidUserPin = currentUser
                    ? verifyUserPin(currentUser.id, cleanPin)
                    : users.some((u) => u.active !== false && verifyUserPin(u.id, cleanPin));
                  if (isValidUserPin) {
                    playSound('beep');
                    setDbBackupsPinError(null);
                    setDbBackupsModalStep('unlocked');
                  } else {
                    playSound('error');
                    setDbBackupsPinError('الكود غالط');
                  }
                }}
                className="space-y-4"
              >
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Lock className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-base font-black text-slate-900 dark:text-white">
                      Data Base Backups
                    </h4>
                    <p className="text-xs font-bold text-slate-600 dark:text-slate-300 mt-1">
                      دخل الكود باش تحل القفل
                    </p>
                  </div>
                </div>

                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  value={dbBackupsPinInput}
                  onChange={(e) => {
                    setDbBackupsPinInput(e.target.value.replace(/\D/g, '').slice(0, 8));
                    setDbBackupsPinError(null);
                  }}
                  placeholder="••••"
                  autoFocus
                  className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-center font-mono text-lg font-black tracking-widest text-slate-900 dark:text-white focus:border-emerald-600 focus:outline-hidden"
                />

                {dbBackupsPinError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-xs font-black text-rose-700 dark:text-rose-300 text-center">
                    {dbBackupsPinError}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setDbBackupsModalStep('closed');
                      setDbBackupsPinInput('');
                      setDbBackupsPinError(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>حل القفل</span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-base font-black text-slate-900 dark:text-white">
                      Data Base Backups
                    </h4>
                    <p className="text-xs font-black text-emerald-700 dark:text-emerald-300 mt-1">
                      {latestMovementsSummary.overallHeadline}
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-500 dark:text-slate-400">آخر بيع:</span>
                    <span className="font-bold text-slate-900 dark:text-white truncate">
                      {latestMovementsSummary.lastSale
                        ? `${latestMovementsSummary.formatTs(latestMovementsSummary.lastSale.ts)} · ${latestMovementsSummary.lastSale.label}`
                        : 'لا يوجد'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-500 dark:text-slate-400">آخر شراء:</span>
                    <span className="font-bold text-slate-900 dark:text-white truncate">
                      {latestMovementsSummary.lastPurchase
                        ? `${latestMovementsSummary.formatTs(latestMovementsSummary.lastPurchase.ts)} · ${latestMovementsSummary.lastPurchase.label}`
                        : 'لا يوجد'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-500 dark:text-slate-400">آخر سلعة / آخر تعديل:</span>
                    <span className="font-bold text-slate-900 dark:text-white truncate">
                      {latestMovementsSummary.lastProduct
                        ? `${latestMovementsSummary.formatTs(latestMovementsSummary.lastProduct.ts)} · ${latestMovementsSummary.lastProduct.label}`
                        : 'لا يوجد'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-500 dark:text-slate-400">آخر كريدي:</span>
                    <span className="font-bold text-slate-900 dark:text-white truncate">
                      {latestMovementsSummary.lastCredit
                        ? `${latestMovementsSummary.formatTs(latestMovementsSummary.lastCredit.ts)} · ${latestMovementsSummary.lastCredit.label}`
                        : 'لا يوجد'}
                    </span>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-black text-amber-900 dark:text-amber-200">
                  واش متأكد بغيتي ترجع لآخر حركة؟
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setDbBackupsModalStep('closed');
                      setDbBackupsPinInput('');
                      setDbBackupsPinError(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold"
                  >
                    لا
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await restoreLocalSnapshot();
                      setDbBackupsModalStep('closed');
                      setDbBackupsPinInput('');
                      setDbBackupsPinError(null);
                      if (ok) {
                        playSound('success');
                        setImportError(null);
                        setImportSuccess('تم الرجوع لآخر نقطة حفظ بنجاح');
                      } else {
                        playSound('error');
                        setImportError('لا توجد نقطة حفظ محفوظة بعد — اضغط على نقطة استعادة سريعة أولاً.');
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>آه، رجع لآخر حركة</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Change 4-Digit Snapshot PIN Modal */}
      {showChangeMahalPinModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4"
          dir={isAr ? 'rtl' : 'ltr'}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const preCheck = checkPinRateLimit('kadi_pos_default:mahal');
              if (!preCheck.allowed) {
                playSound('error');
                setNewMahalPinError(
                  isAr
                    ? `تم القفل مؤقتاً. انتظر ${preCheck.retryAfterSeconds} ثانية.`
                    : `Locked temporarily. Wait ${preCheck.retryAfterSeconds}s.`
                );
                return;
              }
              if (!verifyMahalPin(currentMahalPinInput.trim())) {
                const afterCheck = checkPinRateLimit('kadi_pos_default:mahal');
                playSound('error');
                setNewMahalPinError(
                  !afterCheck.allowed
                    ? isAr
                      ? `تم القفل مؤقتاً (${afterCheck.retryAfterSeconds} ث).`
                      : `Locked for ${afterCheck.retryAfterSeconds}s.`
                    : isAr
                    ? `الرقم السري الحالي غالط (باقي ${afterCheck.remainingAttempts} محاولات)!`
                    : `Current PIN is incorrect (${afterCheck.remainingAttempts} attempts left)!`
                );
                return;
              }
              const cleanPin = newMahalPinInput.trim();
              if (/^\d{4}$/.test(cleanPin)) {
                updateMahalPin(cleanPin);
                setMahalPin(cleanPin);
                setShowChangeMahalPinModal(false);
                setCurrentMahalPinInput('');
                setNewMahalPinInput('');
                setNewMahalPinError(null);
                const msg = isAr
                  ? `تبدل الرقم السري، الجديد هو: ${cleanPin} — ما تنساهش`
                  : `PIN updated to: ${cleanPin}`;
                setMahalPinSuccessMsg(msg);
                setImportError(null);
                setImportSuccess(msg);
                playSound('success');
              } else {
                playSound('error');
                setNewMahalPinError(isAr ? 'خصو يكون 4 أرقام' : 'Must be exactly 4 digits');
              }
            }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl shadow-lg w-full max-w-sm p-6 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
                <KeyRound className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h4 className="text-base font-black text-slate-900 dark:text-white">
                  {isAr ? 'بدل الرقم السري' : 'Change Snapshot PIN'}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {isAr
                    ? 'كتب الرقم السري الحالي ثم دير رقم جديد من 4 أرقام'
                    : 'Enter current PIN then set a new 4-digit PIN'}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  {isAr ? 'الرقم السري الحالي' : 'Current PIN'}
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={currentMahalPinInput}
                  onChange={(e) => {
                    setCurrentMahalPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                    setNewMahalPinError(null);
                  }}
                  placeholder="••••"
                  autoFocus
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-center font-mono text-base font-black tracking-widest text-slate-900 dark:text-white focus:border-amber-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  {isAr ? 'الرقم السري الجديد (4 أرقام)' : 'New PIN (4 digits)'}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={newMahalPinInput}
                  onChange={(e) => {
                    setNewMahalPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                    setNewMahalPinError(null);
                  }}
                  placeholder="••••"
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-center font-mono text-base font-black tracking-widest text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-hidden"
                />
              </div>
            </div>

            {newMahalPinError && (
              <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 text-xs font-black text-amber-800 dark:text-amber-300 text-center">
                {newMahalPinError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowChangeMahalPinModal(false);
                  setCurrentMahalPinInput('');
                  setNewMahalPinInput('');
                  setNewMahalPinError(null);
                }}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{isAr ? 'حفظ الرقم الجديد' : 'Save New PIN'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {showJsonTransferModal && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-950/75">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-5 shadow-lg border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  {isAr ? 'نقل سريع لبيانات المتجر (Chrome ↔ APK)' : 'Quick Store Data Transfer (JSON)'}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {isAr
                    ? 'انسخ بياناتك من kadi-pos.vercel.app في Chrome والصقها داخل تطبيق الأندرويد APK لاستعادة السلع والمخزون والأرباح فوراً.'
                    : 'Copy your JSON backup from Chrome and paste it inside the APK or another device.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setJsonTransferMode('copy');
                  setJsonTransferText(JSON.stringify(buildFullBackupObject()));
                }}
                className={`flex-1 py-2 rounded-xl text-xs font-black transition-colors ${
                  jsonTransferMode === 'copy'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {isAr ? '1. نسخ بيانات هذا الجهاز' : '1. Copy This Device'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setJsonTransferMode('paste');
                  setJsonTransferText('');
                }}
                className={`flex-1 py-2 rounded-xl text-xs font-black transition-colors ${
                  jsonTransferMode === 'paste'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {isAr ? '2. لصق واستيراد من جهاز آخر' : '2. Paste & Restore'}
              </button>
            </div>

            <textarea
              dir="ltr"
              value={jsonTransferText}
              onChange={(e) => setJsonTransferText(e.target.value)}
              readOnly={jsonTransferMode === 'copy'}
              rows={7}
              placeholder={
                jsonTransferMode === 'paste'
                  ? isAr
                    ? 'الصق نص JSON المنسوخ من متصفح Chrome هنا...'
                    : 'Paste JSON backup text here...'
                  : ''
              }
              className="w-full rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 p-3 text-[11px] font-mono text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-emerald-500"
            />

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowJsonTransferModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold"
              >
                {isAr ? 'إغلاق' : 'Close'}
              </button>

              {jsonTransferMode === 'copy' ? (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(jsonTransferText);
                      setCopiedJsonTransfer(true);
                      setTimeout(() => setCopiedJsonTransfer(false), 2500);
                    } catch {
                      // fallback silently
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5"
                >
                  {copiedJsonTransfer ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>
                    {copiedJsonTransfer
                      ? isAr
                        ? 'تم النسخ!'
                        : 'Copied!'
                      : isAr
                      ? 'نسخ جميع البيانات'
                      : 'Copy All Data'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isRestoringBackup}
                  onClick={async () => {
                    const res = await restoreCompleteBackupFile(jsonTransferText.trim());
                    if (res.success) {
                      setRestoredTick((t) => t + 1);
                      setImportError(null);
                      setImportSuccess(
                        isAr
                          ? 'تم استيراد واسترجاع كافة بيانات المتجر بنجاح!'
                          : 'Store data imported successfully!'
                      );
                      setShowJsonTransferModal(false);
                      setTimeout(() => setImportSuccess(null), 5000);
                    } else {
                      setImportError(
                        res.error || (isAr ? 'نص JSON غير صالح أو ناقص' : 'Invalid JSON backup text')
                      );
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-black flex items-center gap-1.5"
                >
                  <Upload className="w-4 h-4" />
                  <span>{isAr ? 'استيراد البيانات الآن' : 'Import Now'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
        </>
      )}

      {showClearAllInvoicesModal && (
        <ClearAllInvoicesModal
          onClose={() => setShowClearAllInvoicesModal(false)}
          onSuccess={(message) => {
            setImportError(null);
            setImportSuccess(message);
            setTimeout(() => setImportSuccess(null), 6000);
          }}
        />
      )}

      {showInvoicesTrashModal && (
        <InvoicesTrashModal
          onClose={() => setShowInvoicesTrashModal(false)}
          onSuccess={(message) => {
            setImportError(null);
            setImportSuccess(message);
            setTimeout(() => setImportSuccess(null), 6000);
          }}
        />
      )}
    </div>
  );
};
