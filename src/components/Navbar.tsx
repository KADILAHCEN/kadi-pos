import React, { useEffect, useState } from 'react';
import {
  usePosCatalog,
  usePosSales,
  usePosSync,
  usePosUi
} from '../context/PosContext';
import {
  auditOldStockPrices,
  loadPriceAlerts,
  PRICE_ALERTS_CHANGED_EVENT
} from '../utils/priceAlerts';
import {
  Sun,
  Moon,
  Globe,
  PauseCircle,
  Bell,
  Building2,
  ChevronDown,
  Check,
  Lock,
  Palette,
  Plus,
  MessageSquare,
  Mic,
  Monitor,
  ShieldAlert,
  Zap,
  Unlock,
  Ear,
  Wifi,
  WifiOff,
  Camera,
  Tag,
  SlidersHorizontal,
  Calculator,
  ClipboardList,
  Sparkles,
  AlertTriangle,
  VolumeX,
  Calendar,
  X,
  RefreshCw,
  Package
} from 'lucide-react';
import {
  NOTEBOOK_UPDATED_EVENT,
  readShopNotebookItems
} from './pos/DailyShopNotebookModal';
import { PinGateModal } from './auth/PinGateModal';
import { KExecutivePanel } from './KExecutivePanel';
import { PWAInstallButton } from './pwa/PWAInstallButton';
import {
  FOCUSED_CASHIER_TAB_IDS,
  POS_TAB_CATALOG,
  resolveTabVisual
} from '../utils/tabCustomization';
import { formatFriendlySyncError } from '../utils/firestoreSync';
import {
  getWorkspaceAccessToken,
  signInWithGoogleWorkspace,
  WORKSPACE_AUTH_CHANGED_EVENT
} from '../utils/googleWorkspace';
import { QuickActionFloatingMenu } from './pos/QuickActionFloatingMenu';

export const Navbar: React.FC = () => {
  const {
    currentTab,
    setCurrentTab,
    branches,
    activeBranch,
    setActiveBranchId,
    isDark,
    toggleTheme,
    language,
    toggleLanguage,
    users,
    currentUser,
    setCurrentUserId,
    verifyUserPin,
    isTabProtected,
    settings,
    updateSettings,
    allPalettes,
    activePalette,
    selectPalette,
    isOnline
  } = usePosUi();
  const {
    lowStockProducts,
    expiringSoonProducts,
    products,
    criticalLowStockProducts
  } = usePosCatalog();
  const {
    currentShift,
    heldTickets,
    zakatSummary,
    remoteOrders,
    cpuAlerts,
    unresolvedTheftAlerts,
    isSirenActive,
    currentEmergencySession,
    openEmergencySession,
    closeEmergencySession,
    shopEarRequests,
    stopActiveSecuritySiren
  } = usePosSales();
  const {
    cloudSyncEnabled,
    setCloudSyncEnabled,
    cloudSyncState,
    signInCloudSync,
    offlineSalesQueue,
    isSyncingOfflineSales,
    forceCloudSyncNow
  } = usePosSync();

  const arrivedShopEarCount = shopEarRequests.filter((r) => r.status === 'arrived').length;
  const pendingShopEarCount = shopEarRequests.filter((r) => r.status === 'pending').length;

  const isAr = language === 'ar';
  const isFr = language === 'fr';

  const newRemoteOrdersCount = remoteOrders.filter((r) => r.status === 'new').length;

  const [showKPanel, setShowKPanel] = useState(false);
  const [showNotificationsPopover, setShowNotificationsPopover] = useState(false);
  const [isManualSyncing, setIsManualSyncing] = useState(false);
  const [showBranchDropdown, setShowBranchDropdown] = useState(false);
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [showPaletteDropdown, setShowPaletteDropdown] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [pendingTab, setPendingTab] = useState<typeof currentTab | null>(null);
  const [pendingSwitchUserId, setPendingSwitchUserId] = useState<string | null>(null);
  const [switchPinInput, setSwitchPinInput] = useState('');
  const [switchPinError, setSwitchPinError] = useState<string | null>(null);
  const [isSigningInGoogle, setIsSigningInGoogle] = useState(false);
  const [hasDriveToken, setHasDriveToken] = useState(() => Boolean(getWorkspaceAccessToken()));
  const [isReconnectingDrive, setIsReconnectingDrive] = useState(false);
  const [loggedPriceAlertsCount, setLoggedPriceAlertsCount] = useState(() => loadPriceAlerts().length);
  const [pendingNotebookCount, setPendingNotebookCount] = useState(
    () => readShopNotebookItems().filter((i) => !i.done).length
  );

  useEffect(() => {
    const syncDriveToken = () => setHasDriveToken(Boolean(getWorkspaceAccessToken()));
    window.addEventListener(WORKSPACE_AUTH_CHANGED_EVENT, syncDriveToken);
    return () => window.removeEventListener(WORKSPACE_AUTH_CHANGED_EVENT, syncDriveToken);
  }, []);

  useEffect(() => {
    const syncPriceAlerts = () => setLoggedPriceAlertsCount(loadPriceAlerts().length);
    const syncNotebook = () =>
      setPendingNotebookCount(readShopNotebookItems().filter((i) => !i.done).length);
    window.addEventListener(PRICE_ALERTS_CHANGED_EVENT, syncPriceAlerts);
    window.addEventListener(NOTEBOOK_UPDATED_EVENT, syncNotebook);
    window.addEventListener('storage', syncPriceAlerts);
    window.addEventListener('storage', syncNotebook);
    return () => {
      window.removeEventListener(PRICE_ALERTS_CHANGED_EVENT, syncPriceAlerts);
      window.removeEventListener(NOTEBOOK_UPDATED_EVENT, syncNotebook);
      window.removeEventListener('storage', syncPriceAlerts);
      window.removeEventListener('storage', syncNotebook);
    };
  }, []);

  const handleTabClick = (tabId: typeof currentTab) => {
    if (isTabProtected(tabId)) {
      setPendingTab(tabId);
      setShowPinModal(true);
    } else {
      setCurrentTab(tabId);
    }
  };

  const isFocusedCashierMode = Boolean(settings.simpleCashierMode);
  const navItems = POS_TAB_CATALOG.filter(
    (t) =>
      t.showInTopNav !== false &&
      (!isFocusedCashierMode || FOCUSED_CASHIER_TAB_IDS.has(t.id) || t.id === currentTab)
  );

  const isEpicerieGold = activePalette.id === 'epicerie_gold';

  const pinGateModalNode = (
    <PinGateModal
      isOpen={showPinModal}
      onClose={() => {
        setShowPinModal(false);
        setPendingTab(null);
      }}
      onSuccess={() => {
        if (pendingTab) {
          setCurrentTab(pendingTab);
          if (pendingTab === 'shifts' && sessionStorage.getItem('kadi_open_eod_modal') === '1') {
            window.setTimeout(() => {
              window.dispatchEvent(new CustomEvent('kadi:open-eod-closing'));
            }, 80);
          } else if (pendingTab === 'shifts' && sessionStorage.getItem('kadi_open_daily_report') === '1') {
            window.setTimeout(() => {
              window.dispatchEvent(new CustomEvent('kadi:open-daily-report'));
            }, 80);
          } else if (pendingTab === 'settings' && sessionStorage.getItem('kadi_settings_subtab') === 'devices') {
            window.setTimeout(() => {
              window.dispatchEvent(new CustomEvent('kadi:open-connected-devices'));
            }, 80);
          }
          setPendingTab(null);
        }
      }}
      title={
        pendingTab === 'inventory'
          ? (isAr ? 'المخزون محمي برقم سري' : 'Inventory Protected')
          : pendingTab === 'shifts'
          ? (isAr ? 'الصندوق محمي برقم سري' : 'Cash Drawer Protected')
          : (isAr ? 'الإعدادات محمية برقم سري' : 'Settings Protected')
      }
      description={
        !settings.managerPin || settings.managerPin === '1234'
          ? isAr
            ? 'هذا القسم محمي بكلمة مرور. أدخل الرقم السري للمدير (الافتراضي: 1234) للمتابعة.'
            : 'Manager authorization required. Enter PIN (Default: 1234).'
          : isAr
          ? 'هذا القسم محمي بكلمة مرور. المرجو إدخال الرقم السري المخصص للمدير للمتابعة.'
          : 'Manager authorization required. Enter custom Manager PIN.'
      }
    />
  );

  // Ultra-compact, text-free top bar on Home POS screen: ON/OFF + Star ✨ + Bell 🔔
  if (currentTab === 'pos') {
    const needsPriceProducts = products.filter((p) => p.needsPriceSetup);
    const oldStockIssues = auditOldStockPrices(products);
    const zakatAlertCount = zakatSummary.hasReachedNisab ? 1 : 0;
    const syncIssueCount =
      (offlineSalesQueue.length > 0 ? 1 : 0) +
      (isOnline && cloudSyncState.enabled && cloudSyncState.isSignedIn && cloudSyncState.status === 'error' ? 1 : 0);
    const emergencyAlertCount = currentShift.status === 'closed' && currentEmergencySession?.status === 'open' ? 1 : 0;
    const arrivedShopEarAlertCount = arrivedShopEarCount > 0 ? 1 : 0;
    const totalHomeAlerts =
      oldStockIssues.length +
      loggedPriceAlertsCount +
      needsPriceProducts.length +
      lowStockProducts.length +
      expiringSoonProducts.length +
      zakatAlertCount +
      cpuAlerts.length +
      unresolvedTheftAlerts.length +
      syncIssueCount +
      emergencyAlertCount +
      arrivedShopEarAlertCount;

    const isOnlineSynced =
      cloudSyncState.enabled &&
      isOnline &&
      cloudSyncState.isSignedIn &&
      cloudSyncState.status !== 'error' &&
      !cloudSyncState.fromCache;
    const isSyncingNow =
      isSyncingOfflineSales ||
      (cloudSyncState.enabled && cloudSyncState.status === 'syncing') ||
      isManualSyncing;

    return (
      <>
        <header
          className={`sticky top-0 z-30 h-11 sm:h-12 px-2.5 sm:px-3.5 flex items-center justify-between border-b transition-colors ${
            isEpicerieGold
              ? 'bg-[#FDFBF7] dark:bg-slate-900 border-[#D4AF37]/35'
              : 'bg-white/95 dark:bg-slate-900/95 border-slate-200/80 dark:border-slate-800/80'
          }`}
        >
          {/* Start: ON / OFF sync icon + Big Green K + kadi pos */}
          <div className="flex items-center gap-1.5 sm:gap-2 relative">
            <button
              type="button"
              onClick={async () => {
                setShowNotificationsPopover(false);
                if (!isOnline || !cloudSyncState.isSignedIn) {
                  try {
                    sessionStorage.setItem('kadi_settings_subtab', 'devices');
                  } catch {
                    // ignore
                  }
                  handleTabClick('settings');
                  return;
                }
                if (cloudSyncEnabled) {
                  setCloudSyncEnabled(false);
                  return;
                }
                setCloudSyncEnabled(true);
                setIsManualSyncing(true);
                try {
                  await forceCloudSyncNow('Quick icon sync');
                } finally {
                  setIsManualSyncing(false);
                }
              }}
              aria-label={isOnlineSynced ? 'ON' : 'OFF'}
              title={
                isOnlineSynced
                  ? isAr ? 'ON — متصل ومتزامن (اضغط للإيقاف)' : 'ON — Synced (Click to pause)'
                  : !cloudSyncState.enabled
                  ? isAr ? 'OFF — وضع محلي 100% (المزامنة متوقفة اختيارياً)' : 'OFF — 100% Local Offline-First'
                  : !isOnline
                  ? isAr ? 'OFF — بدون أنترنت (يعمل محلياً)' : 'OFF — Offline (Local mode)'
                  : isAr ? 'OFF — المزامنة السحابية غير مفعلة' : 'OFF — Cloud sync not connected'
              }
              className="relative w-7 h-7 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              {isSyncingNow || isSigningInGoogle ? (
                <RefreshCw className="w-3.5 h-3.5 text-blue-500 animate-spin" />
              ) : isOnlineSynced ? (
                <Wifi className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <WifiOff
                  className={`w-3.5 h-3.5 ${
                    !cloudSyncState.enabled
                      ? 'text-slate-400 dark:text-slate-500'
                      : !isOnline
                      ? 'text-rose-500'
                      : 'text-amber-500'
                  }`}
                />
              )}
              <span
                className={`absolute top-1 end-1 w-1.5 h-1.5 rounded-full ${
                  isOnlineSynced
                    ? 'bg-emerald-500'
                    : !cloudSyncState.enabled
                    ? 'bg-slate-400'
                    : !isOnline
                    ? 'bg-rose-500'
                    : 'bg-amber-500'
                }`}
              />
            </button>

            <button
              type="button"
              onClick={() => {
                setShowNotificationsPopover(false);
                setShowKPanel((prev) => !prev);
              }}
              aria-expanded={showKPanel}
              aria-label={isAr ? 'ملخص المخزون والمبيعات والأرباح' : 'Inventory, Sales & Profit Summary'}
              title={isAr ? 'ملخص المخزون، المبيعات والأرباح' : 'Inventory, Sales & Profit Summary'}
              className={`inline-flex items-center justify-center w-9 h-9 rounded-xl font-black text-2xl sm:text-[26px] leading-none transition-colors shrink-0 ${
                showKPanel
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 ring-2 ring-emerald-500/40'
                  : 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
              }`}
            >
              <span>K</span>
            </button>

            <QuickActionFloatingMenu placement="topbar" />

            <button
              type="button"
              onClick={() => {
                setShowNotificationsPopover(false);
                setShowKPanel(false);
                setCurrentTab('pos');
              }}
              dir="ltr"
              className="whitespace-nowrap text-base sm:text-lg font-black tracking-tight text-slate-900 dark:text-white font-sans leading-none select-none"
            >
              kadi <span className="text-emerald-600 dark:text-emerald-400">pos</span>
            </button>

            <KExecutivePanel
              isOpen={showKPanel}
              onClose={() => setShowKPanel(false)}
              onNavigate={handleTabClick}
            />
          </div>

          {/* Right: Tiny Star ✨ (Dream Board) + Bell 🔔 (All Alerts Popover) */}
          <div className="flex items-center gap-1.5 relative">
            <button
              type="button"
              onClick={() => {
                setShowNotificationsPopover(false);
                setShowKPanel(false);
                handleTabClick('dream');
              }}
              aria-label={isAr ? 'لوحة الحلم' : 'Dream Board'}
              title={isAr ? 'لوحة الحلم والأرباح' : 'Dream & Profit Board'}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/50 transition-colors"
            >
              <Sparkles className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setShowKPanel(false);
                setShowNotificationsPopover((prev) => !prev);
              }}
              aria-label={isAr ? 'التنبيهات' : 'Notifications'}
              title={isAr ? 'التنبيهات والإشعارات' : 'Notifications'}
              className={`relative w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
                showNotificationsPopover
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Bell className={`w-4 h-4 ${isSirenActive ? 'text-rose-500 animate-bounce' : ''}`} />
              {(totalHomeAlerts > 0 || isSirenActive) && (
                <span className="absolute top-1 end-1 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-900" />
              )}
            </button>

            {showNotificationsPopover && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowNotificationsPopover(false)}
                />
                <div className="absolute top-full end-0 mt-1.5 z-50 w-[min(92vw,340px)] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in">
                  <div className="px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-black text-slate-900 dark:text-white">
                      <Bell className="w-4 h-4 text-rose-500" />
                      <span>
                        {isAr
                          ? `الإشعارات والتنبيهات (${totalHomeAlerts})`
                          : isFr
                          ? `Notifications (${totalHomeAlerts})`
                          : `Notifications (${totalHomeAlerts})`}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowNotificationsPopover(false)}
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="max-h-[65vh] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {totalHomeAlerts === 0 && !isSirenActive && (
                      <div className="p-6 text-center text-slate-500 dark:text-slate-400 font-bold">
                        {isAr
                          ? '✅ لا توجد تنبيهات حالياً — كل شيء على ما يرام'
                          : isFr
                          ? '✅ Aucune alerte pour le moment'
                          : '✅ No alerts right now'}
                      </div>
                    )}

                    {isSirenActive && (
                      <div className="p-3 bg-rose-50 dark:bg-rose-950/50 flex items-center justify-between gap-2">
                        <span className="font-black text-rose-700 dark:text-rose-300">
                          {isAr ? '🚨 صافرة إنذار السرقة مفعّلة!' : '🚨 Anti-theft siren active!'}
                        </span>
                        <button
                          type="button"
                          onClick={() => stopActiveSecuritySiren()}
                          className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-black text-[11px] flex items-center gap-1"
                        >
                          <VolumeX className="w-3.5 h-3.5" />
                          <span>{isAr ? 'إيقاف' : 'Mute'}</span>
                        </button>
                      </div>
                    )}

                    {unresolvedTheftAlerts.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowNotificationsPopover(false);
                          window.dispatchEvent(new CustomEvent('kadi:open-theft-security'));
                        }}
                        className="w-full p-3 text-start hover:bg-rose-50/70 dark:hover:bg-rose-950/30 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                          <div className="truncate font-bold text-slate-900 dark:text-white">
                            {isAr
                              ? `تنبيهات الأمان والسرقة (${unresolvedTheftAlerts.length})`
                              : `Security alerts (${unresolvedTheftAlerts.length})`}
                          </div>
                        </div>
                        <span className="text-[10px] font-black text-rose-600 shrink-0">
                          {isAr ? 'فتح' : 'Open'}
                        </span>
                      </button>
                    )}

                    {needsPriceProducts.map((np) => (
                      <button
                        key={np.id}
                        type="button"
                        onClick={() => {
                          setShowNotificationsPopover(false);
                          window.dispatchEvent(new CustomEvent('kadi:edit-product-price', { detail: np }));
                        }}
                        className="w-full p-3 text-start hover:bg-rose-50/70 dark:hover:bg-rose-950/30 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Tag className="w-4 h-4 text-rose-600 shrink-0" />
                          <div className="truncate font-bold text-slate-900 dark:text-white">
                            {np.name} — {isAr ? 'تحتاج ضبط الثمن' : 'Needs price setup'}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-black shrink-0">
                          {isAr ? 'تعديل' : 'Fix'}
                        </span>
                      </button>
                    ))}

                    {(oldStockIssues.length > 0 || loggedPriceAlertsCount > 0) && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowNotificationsPopover(false);
                          setCurrentTab('alerts');
                        }}
                        className="w-full p-3 text-start hover:bg-amber-50/70 dark:hover:bg-amber-950/30 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                          <div className="truncate font-bold text-slate-900 dark:text-white">
                            {isAr
                              ? `تنبيهات الأثمنة والخسارة (${oldStockIssues.length + loggedPriceAlertsCount})`
                              : `Price & loss alerts (${oldStockIssues.length + loggedPriceAlertsCount})`}
                          </div>
                        </div>
                        <span className="text-[10px] font-black text-amber-600 shrink-0">
                          {isAr ? 'عرض' : 'View'}
                        </span>
                      </button>
                    )}

                    {lowStockProducts.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowNotificationsPopover(false);
                          handleTabClick('inventory');
                        }}
                        className="w-full p-3 text-start hover:bg-amber-50/70 dark:hover:bg-amber-950/30 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                            <Package className="w-4 h-4 text-amber-600 shrink-0" />
                            <span>
                              {isAr
                                ? `تنبيه المخزون (${lowStockProducts.length} منتجات)`
                                : isFr
                                ? `Alerte Stock (${lowStockProducts.length} produits)`
                                : `Low Stock (${lowStockProducts.length} items)`}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5 ps-6">
                            {lowStockProducts.slice(0, 3).map((p) => `${p.name} (${p.stock})`).join(' · ')}
                          </div>
                        </div>
                        <span className="text-[10px] font-black text-amber-600 shrink-0">
                          {isAr ? 'المخزون' : 'Stock'}
                        </span>
                      </button>
                    )}

                    {expiringSoonProducts.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowNotificationsPopover(false);
                          setCurrentTab('alerts');
                        }}
                        className="w-full p-3 text-start hover:bg-amber-50/70 dark:hover:bg-amber-950/30 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Calendar className="w-4 h-4 text-amber-600 shrink-0" />
                          <span className="truncate font-bold text-slate-900 dark:text-white">
                            {isAr
                              ? `قرب انتهاء الصلاحية (${expiringSoonProducts.length})`
                              : `Expiring soon (${expiringSoonProducts.length})`}
                          </span>
                        </div>
                        <span className="text-[10px] font-black text-amber-600 shrink-0">
                          {isAr ? 'عرض' : 'View'}
                        </span>
                      </button>
                    )}

                    {cpuAlerts.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowNotificationsPopover(false);
                          handleTabClick('cpu_tax');
                        }}
                        className="w-full p-3 text-start hover:bg-amber-50/70 dark:hover:bg-amber-950/30 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                          <span className="truncate font-bold text-slate-900 dark:text-white">
                            {isAr ? `تنبيهات الضريبة CPU (${cpuAlerts.length})` : `CPU Tax Alerts (${cpuAlerts.length})`}
                          </span>
                        </div>
                        <span className="text-[10px] font-black text-amber-600 shrink-0">
                          {isAr ? 'عرض' : 'View'}
                        </span>
                      </button>
                    )}

                    {zakatAlertCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowNotificationsPopover(false);
                          setCurrentTab('alerts');
                        }}
                        className="w-full p-3 text-start hover:bg-emerald-50/70 dark:hover:bg-emerald-950/30 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span className="truncate font-bold text-slate-900 dark:text-white">
                            {isAr ? 'بلغ المال نصاب الزكاة' : 'Zakat Nisab Reached'}
                          </span>
                        </div>
                        <span className="text-[10px] font-black text-emerald-600 shrink-0">
                          {isAr ? 'عرض' : 'View'}
                        </span>
                      </button>
                    )}

                    {arrivedShopEarCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowNotificationsPopover(false);
                          handleTabClick('shop_ear');
                        }}
                        className="w-full p-3 text-start hover:bg-emerald-50/70 dark:hover:bg-emerald-950/30 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Ear className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span className="truncate font-bold text-slate-900 dark:text-white">
                            {isAr
                              ? `ودن الحانوت: وصلت ${arrivedShopEarCount} سلع`
                              : `Shop Ear: ${arrivedShopEarCount} arrived`}
                          </span>
                        </div>
                        <span className="text-[10px] font-black text-emerald-600 shrink-0">
                          {isAr ? 'فتح' : 'Open'}
                        </span>
                      </button>
                    )}

                    {emergencyAlertCount > 0 && (
                      <div className="p-3 bg-amber-50/60 dark:bg-amber-950/40 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Zap className="w-4 h-4 text-amber-600 shrink-0" />
                          <span className="truncate font-bold text-amber-900 dark:text-amber-200">
                            {isAr ? 'الفتح الاستعجالي للصندوق مفعّل' : 'Emergency open active'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            closeEmergencySession();
                            setShowNotificationsPopover(false);
                          }}
                          className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-black shrink-0"
                        >
                          {isAr ? 'إغلاق' : 'Close'}
                        </button>
                      </div>
                    )}

                    {syncIssueCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowNotificationsPopover(false);
                          try {
                            sessionStorage.setItem('kadi_settings_subtab', 'devices');
                          } catch {
                            // ignore
                          }
                          handleTabClick('settings');
                        }}
                        className="w-full p-3 text-start hover:bg-blue-50/70 dark:hover:bg-blue-950/30 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <WifiOff className="w-4 h-4 text-amber-600 shrink-0" />
                          <span className="truncate font-bold text-slate-900 dark:text-white">
                            {offlineSalesQueue.length > 0
                              ? isAr
                                ? `${offlineSalesQueue.length} فواتير بانتظار المزامنة`
                                : `${offlineSalesQueue.length} queued offline sales`
                              : isAr
                              ? 'تحتاج مراجعة مزامنة السحابة'
                              : 'Cloud sync attention needed'}
                          </span>
                        </div>
                        <span className="text-[10px] font-black text-blue-600 shrink-0">
                          {isAr ? 'تفاصيل' : 'Details'}
                        </span>
                      </button>
                    )}
                  </div>

                  <div className="p-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
                    <button
                      type="button"
                      onClick={() => {
                        setShowNotificationsPopover(false);
                        setCurrentTab('alerts');
                      }}
                      className="w-full py-2 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-700 text-white text-xs font-black transition-colors"
                    >
                      {isAr ? 'فتح مركز التنبيهات الكامل' : isFr ? 'Voir toutes les alertes' : 'Open Full Alerts Center'}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </header>
        {pinGateModalNode}
      </>
    );
  }

  return (
    <header
      className={`sticky top-0 z-30 flex flex-nowrap items-center justify-between gap-2 xl:gap-3 px-2.5 sm:px-4 py-1.5 transition-colors border-b ${
        isEpicerieGold
          ? 'bg-[#FDFBF7] dark:bg-slate-900 border-[#D4AF37]/45 dark:border-[#D4AF37]/30'
          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
      }`}
    >
      {/* Zone 1: K Quick Overview Button, Wordmark, Always-Visible Red EOD Close Button & Branch Switcher */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 relative">
        <button
          type="button"
          onClick={() => {
            setShowKPanel((prev) => !prev);
            setShowBranchDropdown(false);
            setShowUserDropdown(false);
            setShowPaletteDropdown(false);
          }}
          aria-expanded={showKPanel}
          aria-label={isAr ? 'ملخص إدارة المخزون والمبلغ الإجمالي ونسبة الأرباح والأكثر مبيعاً' : 'Inventory, Total Sales, Profit & Best Sellers'}
          title={isAr ? 'إدارة المخزون، المبلغ الإجمالي، نسبة الأرباح والمنتوجات الأكثر مبيعاً' : 'Inventory, Total Sales, Profit % & Top Products'}
          className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center font-black text-2xl sm:text-[26px] leading-none transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 shrink-0 ${
            showKPanel
              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 ring-2 ring-emerald-500/40'
              : 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
          }`}
        >
          <span>K</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setShowKPanel(false);
            setCurrentTab('pos');
          }}
          className="flex items-center text-left rtl:text-right group focus:outline-none"
        >
          <div className="whitespace-nowrap" dir="ltr">
            <span className="text-base sm:text-lg xl:text-xl font-black tracking-tight text-slate-900 dark:text-white font-sans">
              kadi <span className="text-emerald-600 dark:text-emerald-400">pos</span>
            </span>
          </div>
        </button>

        <KExecutivePanel
          isOpen={showKPanel}
          onClose={() => setShowKPanel(false)}
          onNavigate={handleTabClick}
        />

        {/* Branch Switcher Dropdown */}
        <div className="relative hidden sm:block">
          <button
            type="button"
            onClick={() => setShowBranchDropdown(!showBranchDropdown)}
            className="flex items-center gap-1 px-2 py-1 text-xs font-bold rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 transition-colors shadow-2xs"
            title={isAr ? 'تبديل الفرع النشط' : 'Switch active branch'}
          >
            <Building2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="max-w-[72px] sm:max-w-[120px] truncate">{activeBranch.name}</span>
            <ChevronDown className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
          </button>

          {showBranchDropdown && (
            <div className="absolute top-full start-0 z-50 mt-1 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden animate-in fade-in">
              <div className="p-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500">
                  {isAr ? 'اختر الفرع للبيع والعمليات' : 'Select Active Branch'}
                </span>
                <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                  {branches.length} {isAr ? 'فروع' : 'branches'}
                </span>
              </div>
              <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {branches.map((b) => {
                  const isCurrent = b.id === activeBranch.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        setActiveBranchId(b.id);
                        setShowBranchDropdown(false);
                      }}
                      className={`w-full p-2.5 text-start flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors ${
                        isCurrent ? 'bg-emerald-50/60 dark:bg-emerald-950/30' : ''
                      }`}
                    >
                      <div className="min-w-0 pe-2">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[10px] font-black px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {b.code}
                          </span>
                          <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {b.name}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                          {b.city} · {b.managerName}
                        </div>
                      </div>
                      {isCurrent && (
                        <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="p-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setCurrentTab('settings');
                    setShowBranchDropdown(false);
                  }}
                  className="text-[11px] font-bold text-emerald-600 hover:underline"
                >
                  {isAr ? 'إدارة ونقل المخزون بين الفروع ←' : 'Manage Branches & Transfers →'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Zone 2: Scrollable single-line navigation links */}
      <nav className="hidden lg:flex flex-1 min-w-0 items-center gap-1 overflow-x-auto py-0.5">
        {navItems.map((item) => {
          const { IconComponent, colorPreset } = resolveTabVisual(item.id, settings.tabCustomizations);
          const isActive = currentTab === item.id;
          const isProtected = isTabProtected(item.id);
          const label = isAr ? item.labelAr : isFr ? item.labelFr : item.labelEn;
          return (
            <button
              key={item.id}
              onClick={() => handleTabClick(item.id)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? colorPreset.activeNavClass
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/80'
              }`}
            >
              <IconComponent className={`w-3.5 h-3.5 shrink-0 ${isActive ? '' : colorPreset.iconTintClass}`} />
              <span>{label}</span>
              {item.id === 'bourse' && (
                <span
                  className="relative flex h-2 w-2 shrink-0"
                  title={isAr ? 'بث مباشر لحظي للبورصة' : 'Live Bourse Market Feed'}
                >
                  <span
                    className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                      isActive ? 'bg-white' : 'bg-emerald-400'
                    }`}
                  />
                  <span
                    className={`relative inline-flex rounded-full h-2 w-2 ${
                      isActive ? 'bg-white' : 'bg-emerald-500'
                    }`}
                  />
                </span>
              )}
              {isProtected && (
                <Lock className="w-3 h-3 text-amber-500 opacity-80" />
              )}
              {item.id === 'pos' && heldTickets.length > 0 && (
                <span className="px-1.5 py-0.2 text-[10px] bg-amber-500 text-white rounded-full font-bold">
                  {heldTickets.length}
                </span>
              )}
              {item.id === 'remote_sales' && newRemoteOrdersCount > 0 && (
                <span className="px-1.5 py-0.2 text-[10px] bg-rose-500 text-white rounded-full font-black animate-pulse">
                  {newRemoteOrdersCount}
                </span>
              )}
              {item.id === 'cpu_tax' && cpuAlerts.length > 0 && (
                <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Shift Status & Utilities */}
      <div className="flex flex-nowrap items-center justify-end gap-1.5 sm:gap-2 shrink-0">
        {/* Live Firestore Multi-Device Sync Indicator (Optional Backup) */}
        {(() => {
          const isCloudSynced =
            cloudSyncState.enabled &&
            isOnline &&
            cloudSyncState.isSignedIn &&
            (cloudSyncState.status === 'synced' || cloudSyncState.status === 'syncing');
          const hasSyncError =
            cloudSyncState.enabled && isOnline && cloudSyncState.isSignedIn && cloudSyncState.status === 'error';
          const isSyncPaused = !cloudSyncState.enabled;
          const count = cloudSyncState.activeDevicesCount;
          const shortEmail = cloudSyncState.userEmail ? cloudSyncState.userEmail.split('@')[0] : '';
          const label = isSyncPaused
            ? isAr
              ? 'محلي 100% (OFF)'
              : 'Local 100% (OFF)'
            : isCloudSynced
            ? isAr
              ? `متصل (${count} ${count > 1 ? 'أجهزة' : shortEmail || 'جهاز'}) ✅`
              : `Synced (${count}) ✅`
            : !isOnline
            ? isAr
              ? 'أوفلاين ⚠️'
              : 'Offline ⚠️'
            : hasSyncError
            ? isAr
              ? 'خطأ مزامنة ⚠️'
              : 'Sync Error ⚠️'
            : isAr
            ? 'غير متصل ⚠️'
            : 'Not signed in ⚠️';
          return (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setShowKPanel(false);
                  setShowBranchDropdown(false);
                  setShowUserDropdown(false);
                  setShowPaletteDropdown(false);
                  try {
                    sessionStorage.setItem('kadi_settings_subtab', 'devices');
                  } catch {
                    // ignore
                  }
                  handleTabClick('settings');
                  window.setTimeout(() => {
                    window.dispatchEvent(new CustomEvent('kadi:open-connected-devices'));
                  }, 40);
                }}
                title={
                  isSyncPaused
                    ? isAr
                      ? 'التطبيق يعمل 100% محلياً من الجهاز. المزامنة السحابية متوقفة اختيارياً — اضغط لتفعيلها أو رفع نسخة احتياطية.'
                      : '100% Local Offline-First mode — Cloud sync is optionally OFF.'
                    : isCloudSynced
                    ? isAr
                      ? `متصل: ${cloudSyncState.userEmail || cloudSyncState.deviceName} · متزامن مع ${count} أجهزة`
                      : `Synced live across ${count} devices`
                    : !isOnline
                    ? isAr
                      ? 'لا يوجد إنترنت — العمل محفوظ محلياً. اضغط لإدارة الأجهزة'
                      : 'Offline — working from local cache'
                    : hasSyncError
                    ? formatFriendlySyncError(cloudSyncState.lastError, isAr)
                    : isAr
                    ? 'غير متصل بالسحابة — سجل الدخول بـ Google لتفعيل المزامنة'
                    : 'Click to connect Google & enable live Firestore sync'
                }
                className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-extrabold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  isSyncPaused
                    ? 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    : isCloudSynced
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100'
                    : hasSyncError
                    ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-100'
                    : 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 hover:bg-amber-100'
                }`}
              >
                {isCloudSynced ? (
                  <Wifi className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <WifiOff
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isSyncPaused
                        ? 'text-slate-500 dark:text-slate-400'
                        : hasSyncError
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  />
                )}
                <span>{label}</span>
              </button>

              {cloudSyncState.enabled && isOnline && (!cloudSyncState.isSignedIn || hasSyncError) && (
                <button
                  type="button"
                  disabled={isSigningInGoogle}
                  onClick={async () => {
                    setIsSigningInGoogle(true);
                    try {
                      await signInCloudSync();
                    } finally {
                      setIsSigningInGoogle(false);
                    }
                  }}
                  className="px-2.5 py-1 text-[11px] font-black rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white shadow-xs transition-colors whitespace-nowrap shrink-0"
                  title={
                    hasSyncError
                      ? isAr
                        ? 'تبديل حساب Google المصرح له بالمزامنة'
                        : 'Switch Google Account'
                      : isAr
                      ? 'تسجيل الدخول بحساب Google للمزامنة الفورية'
                      : 'Sign in with Google'
                  }
                >
                  {isSigningInGoogle
                    ? isAr
                      ? 'جاري الدخول...'
                      : 'Signing in...'
                    : hasSyncError
                    ? isAr
                      ? 'تبديل Google'
                      : 'Switch Google'
                    : isAr
                    ? 'دخول بـ Google'
                    : 'Google Login'}
                </button>
              )}

              {isOnline &&
                cloudSyncState.isSignedIn &&
                !hasSyncError &&
                settings.scheduledReportAutoDrive &&
                !hasDriveToken && (
                  <button
                    type="button"
                    disabled={isReconnectingDrive}
                    onClick={async () => {
                      setIsReconnectingDrive(true);
                      try {
                        await signInWithGoogleWorkspace();
                      } catch {
                        // User cancelled popup
                      } finally {
                        setIsReconnectingDrive(false);
                      }
                    }}
                    className="hidden sm:inline-flex items-center gap-1 px-2 py-1 text-[10px] font-black rounded-lg bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-slate-950 shadow-2xs transition-colors whitespace-nowrap shrink-0"
                    title={
                      isAr
                        ? 'اضغط لتجديد صلاحية النسخ التلقائي إلى Google Drive بعد إعادة تحميل الصفحة'
                        : 'Click to reconnect Google Drive auto-backup session'
                    }
                  >
                    <span>
                      {isReconnectingDrive
                        ? isAr
                          ? 'جاري الربط...'
                          : 'Linking...'
                        : isAr
                        ? 'ربط Drive'
                        : 'Link Drive'}
                    </span>
                  </button>
                )}
            </div>
          );
        })()}

        {/* Alerts Center Button -> Navigates directly to in-app AlertsView page */}
        {(() => {
          const zakatAlertCount = zakatSummary.hasReachedNisab ? 1 : 0;
          const oldStockIssuesCount = auditOldStockPrices(products).length;
          const priceAlertsCount = oldStockIssuesCount + loggedPriceAlertsCount;
          const totalAlerts =
            priceAlertsCount +
            lowStockProducts.length +
            expiringSoonProducts.length +
            zakatAlertCount +
            cpuAlerts.length +
            unresolvedTheftAlerts.length;
          const hasAlerts = totalAlerts > 0;
          const hasCritical = criticalLowStockProducts.length > 0 || oldStockIssuesCount > 0;
          const alertsVisual = resolveTabVisual('alerts', settings.tabCustomizations);
          const AlertsIcon = alertsVisual.IconComponent;
          const isAlertsActive = currentTab === 'alerts';

          return (
            <button
              type="button"
              onClick={() => {
                setShowKPanel(false);
                setShowBranchDropdown(false);
                setShowUserDropdown(false);
                setShowPaletteDropdown(false);
                setCurrentTab('alerts');
              }}
              aria-current={isAlertsActive ? 'page' : undefined}
              className={`relative p-2 rounded-xl transition-all ${
                isAlertsActive
                  ? `${alertsVisual.colorPreset.activeNavClass} ${alertsVisual.colorPreset.ringClass}`
                  : hasCritical
                  ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 ring-2 ring-rose-400/25'
                  : hasAlerts
                  ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800 ring-2 ring-amber-400/20'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title={isAr ? `مركز التنبيهات (${totalAlerts})` : `Alerts Center (${totalAlerts})`}
            >
              <AlertsIcon className="w-4 h-4" />
              {hasAlerts && (
                <span className="absolute -top-1 -end-1 px-1.5 py-0.2 text-[9px] font-black bg-rose-500 text-white rounded-full shadow-xs tabular-nums">
                  {totalAlerts}
                </span>
              )}
            </button>
          );
        })()}

        {/* Held Orders quick trigger */}
        {heldTickets.length > 0 && (
          <button
            onClick={() => setCurrentTab('pos')}
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-900/60 rounded-lg hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors whitespace-nowrap shrink-0"
            title={isAr ? 'الطلبات المعلقة' : 'Held Tickets'}
          >
            <PauseCircle className="w-3.5 h-3.5" />
            <span>{heldTickets.length} {isAr ? 'معلق' : 'held'}</span>
          </button>
        )}

        {/* Shift status pill */}
        <button
          onClick={() => handleTabClick('shifts')}
          className="hidden sm:flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors whitespace-nowrap shrink-0"
        >
          <span
            className={`w-2 h-2 rounded-full ${
              currentShift.status === 'open'
                ? 'bg-emerald-500'
                : currentEmergencySession?.status === 'open'
                ? 'bg-amber-500'
                : 'bg-slate-400'
            }`}
          ></span>
          <span>
            {currentShift.status === 'open'
              ? isAr
                ? `وردية #${currentShift.shiftNumber}`
                : `Shift #${currentShift.shiftNumber}`
              : currentEmergencySession?.status === 'open'
              ? isAr
                ? `استعجالي (${currentEmergencySession.ordersCount})`
                : `Emergency (${currentEmergencySession.ordersCount})`
              : isAr
              ? 'الصندوق مسدود'
              : 'Drawer Closed'}
          </span>
        </button>

        {/* User Profile & Role Switcher */}
        <div className="relative hidden md:block">
          <button
            type="button"
            onClick={() => setShowUserDropdown(!showUserDropdown)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-700/80 transition-colors shadow-2xs shrink-0"
            title={isAr ? `المستخدم: ${currentUser.name}` : `User: ${currentUser.name}`}
          >
            <span className="text-sm">
              {currentUser.avatar ||
                (currentUser.role === 'manager' ? '👨‍💼' : currentUser.role === 'courier' ? '🛵' : '🧑‍💻')}
            </span>
            <span className="hidden xl:inline max-w-[85px] truncate">{currentUser.name}</span>
            <span
              className={`px-1.5 py-0.2 rounded-md text-[9px] font-black ${
                currentUser.role === 'manager'
                  ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                  : currentUser.role === 'courier'
                  ? 'bg-violet-100 dark:bg-violet-950 text-violet-700 dark:text-violet-300'
                  : 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300'
              }`}
            >
              {currentUser.role === 'manager'
                ? isAr ? 'مدير' : 'Manager'
                : currentUser.role === 'courier'
                ? isAr ? 'موزّع' : 'Courier'
                : isAr ? 'كاشير' : 'Cashier'}
            </span>
            <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
          </button>

          {showUserDropdown && (
            <div className="absolute top-full end-0 z-50 mt-1.5 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in">
              <div className="p-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                <div className="text-[11px] font-bold text-slate-400">
                  {isAr ? 'المستخدم الحالي' : 'Current User'}
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xl">{currentUser.avatar || '👤'}</span>
                  <div>
                    <div className="font-extrabold text-xs text-slate-900 dark:text-white">
                      {currentUser.name}
                    </div>
                    <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                      {currentUser.role === 'manager'
                        ? isAr ? 'صلاحيات المدير الكاملة' : 'Manager (Full Access)'
                        : currentUser.role === 'courier'
                        ? isAr ? 'صلاحيات التوصيل والتحصيل (Livreur)' : 'Courier (Delivery Only)'
                        : isAr ? 'صلاحيات الكاشير' : 'Cashier'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-2 border-b border-slate-100 dark:border-slate-800">
                <div className="text-[10px] font-bold text-slate-400 px-2 py-1">
                  {isAr ? 'تبديل المستخدم:' : 'Switch User:'}
                </div>
                <div className="space-y-1">
                  {users.map((u) => {
                    const isSelected = u.id === currentUser.id;
                    const needsPinPrompt =
                      !isSelected && u.role === 'manager' && currentUser.role !== 'manager';
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => {
                          if (needsPinPrompt) {
                            setPendingSwitchUserId(u.id);
                            setSwitchPinInput('');
                            setSwitchPinError(null);
                            return;
                          }
                          setPendingSwitchUserId(null);
                          setCurrentUserId(u.id);
                          setShowUserDropdown(false);
                        }}
                        className={`w-full p-2 rounded-xl text-start flex items-center justify-between text-xs transition-colors ${
                          isSelected
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-bold'
                            : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-base">{u.avatar || '👤'}</span>
                          <div>
                            <div>{u.name}</div>
                            <div className="text-[10px] opacity-70">
                              {u.role === 'manager'
                                ? isAr
                                  ? 'مدير (محمي برقم سري)'
                                  : 'Manager (PIN protected)'
                                : u.role === 'courier'
                                ? isAr ? 'موزّع / توصيل (Livreur)' : 'Courier'
                                : isAr ? 'كاشير' : 'Cashier'}
                            </div>
                          </div>
                        </div>
                        {isSelected ? (
                          <Check className="w-4 h-4 text-emerald-600" />
                        ) : needsPinPrompt ? (
                          <Lock className="w-3.5 h-3.5 text-amber-500" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
                {pendingSwitchUserId && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (verifyUserPin(pendingSwitchUserId, switchPinInput)) {
                        setCurrentUserId(pendingSwitchUserId);
                        setPendingSwitchUserId(null);
                        setSwitchPinInput('');
                        setSwitchPinError(null);
                        setShowUserDropdown(false);
                      } else {
                        setSwitchPinError(isAr ? 'الرمز السري غير صحيح' : 'Invalid PIN');
                      }
                    }}
                    className="mt-2 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-2"
                  >
                    <div className="text-[11px] font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1">
                      <Lock className="w-3.5 h-3.5 text-amber-600" />
                      <span>{isAr ? 'أدخل رمز المدير للتحويل:' : 'Enter Manager PIN:'}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={8}
                        value={switchPinInput}
                        onChange={(e) => {
                          setSwitchPinInput(e.target.value);
                          setSwitchPinError(null);
                        }}
                        placeholder="••••"
                        className="w-full px-2.5 py-1 text-xs font-mono text-center bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-lg"
                        autoFocus
                      />
                      <button
                        type="submit"
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold shrink-0"
                      >
                        {isAr ? 'دخول' : 'OK'}
                      </button>
                    </div>
                    {switchPinError && (
                      <div className="text-[10px] font-bold text-rose-600 dark:text-rose-400">
                        {switchPinError}
                      </div>
                    )}
                  </form>
                )}
              </div>

              <div className="p-2 bg-slate-50 dark:bg-slate-800/30 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setShowUserDropdown(false);
                    handleTabClick('settings');
                  }}
                  className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                >
                  {isAr ? 'إدارة المستخدمين والأذونات ←' : 'Manage Users & Permissions →'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Language switch */}
        <button
          onClick={toggleLanguage}
          className="hidden sm:flex p-2 text-xs font-medium rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors items-center gap-1"
          title={isAr ? 'تغيير اللغة' : 'Switch Language'}
        >
          <Globe className="w-4 h-4" />
          <span className="font-bold">{language === 'ar' ? 'EN' : 'عربي'}</span>
        </button>

        {/* App Palette Quick Switcher */}
        <div className="relative hidden md:block">
          <button
            type="button"
            onClick={() => {
              setShowPaletteDropdown((prev) => !prev);
              setShowBranchDropdown(false);
              setShowUserDropdown(false);
              setShowKPanel(false);
            }}
            className="p-2 rounded-lg text-slate-600 dark:text-slate-200 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors flex items-center gap-1.5"
            title={isAr ? `الباليت النشطة: ${activePalette.name}` : `Active Palette: ${activePalette.nameEn || activePalette.name}`}
          >
            <Palette className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span
              className="w-2.5 h-2.5 rounded-full border border-white/60 dark:border-slate-900 shadow-2xs shrink-0"
              style={{ backgroundColor: activePalette.primaryColor }}
            />
          </button>

          {showPaletteDropdown && (
            <div className="absolute top-full end-0 z-50 mt-1.5 w-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in">
              <div className="p-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                    {isAr ? 'لوحات الألوان (الباليت)' : 'App Color Palettes'}
                  </span>
                </div>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                  {allPalettes.length}
                </span>
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {allPalettes.map((pal) => {
                  const isCurrent = pal.id === activePalette.id;
                  return (
                    <button
                      key={pal.id}
                      type="button"
                      onClick={() => {
                        selectPalette(pal.id);
                        setShowPaletteDropdown(false);
                      }}
                      className={`w-full p-2.5 text-start flex items-center justify-between gap-2 transition-colors ${
                        isCurrent
                          ? 'bg-emerald-50/80 dark:bg-emerald-950/40'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex items-center -space-x-1 rtl:space-x-reverse shrink-0">
                          <span
                            className="w-4 h-4 rounded-full border border-white dark:border-slate-900 shadow-2xs"
                            style={{ backgroundColor: pal.primaryColor }}
                          />
                          <span
                            className="w-4 h-4 rounded-full border border-white dark:border-slate-900 shadow-2xs"
                            style={{ backgroundColor: pal.accentColor }}
                          />
                          <span
                            className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-600 shadow-2xs"
                            style={{ backgroundColor: pal.darkBgColor }}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {isAr ? pal.name : pal.nameEn || pal.name}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            {pal.isBuiltIn
                              ? isAr ? 'باليت جاهزة' : 'Preset'
                              : isAr ? 'مخصصة من إنشائك' : 'Custom Palette'}
                          </div>
                        </div>
                      </div>
                      {isCurrent && (
                        <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="p-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30">
                <button
                  type="button"
                  onClick={() => {
                    setShowPaletteDropdown(false);
                    handleTabClick('settings');
                    setTimeout(() => {
                      document.getElementById('palette-studio')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }, 120);
                  }}
                  className="w-full py-1.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isAr ? 'إنشاء وتخصيص باليت جديدة' : 'Create / Customize Palette'}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Compact Top Install on Phone (PWA) Trigger */}
        <div className="hidden md:block">
          <PWAInstallButton variant="navbar" />
        </div>

        {/* Anti-Theft & Loss Prevention Security Center Button */}
        <button
          type="button"
          onClick={() => {
            setShowPaletteDropdown(false);
            setShowBranchDropdown(false);
            setShowUserDropdown(false);
            setShowKPanel(false);
            window.dispatchEvent(new CustomEvent('kadi:open-theft-security'));
          }}
          aria-label={isAr ? 'مركز تنبيهات السرقة والأمان' : 'Anti-Theft Security Center'}
          title={
            isAr
              ? `مركز تنبيهات السرقة (${unresolvedTheftAlerts.length} غير مراجعة)`
              : `Anti-Theft Security (${unresolvedTheftAlerts.length} open)`
          }
          className={`relative p-2 rounded-lg border transition-colors ${
            isSirenActive || unresolvedTheftAlerts.length > 0
              ? 'text-white bg-rose-600 border-rose-500 hover:bg-rose-700 ring-2 ring-rose-500/40 animate-pulse'
              : 'hidden sm:inline-flex text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border-rose-200/80 dark:border-rose-800/70 hover:bg-rose-100 dark:hover:bg-rose-900/50'
          }`}
        >
          <ShieldAlert className="w-4 h-4" />
          {unresolvedTheftAlerts.length > 0 && (
            <span className="absolute -top-1 -end-1 px-1.5 py-0.2 text-[9px] font-black bg-slate-950 text-white border border-rose-300 rounded-full tabular-nums">
              {unresolvedTheftAlerts.length}
            </span>
          )}
        </button>

        {/* Compact Top Customer Display (Dual Screen) Launcher */}
        <button
          type="button"
          onClick={() => {
            setShowPaletteDropdown(false);
            setShowBranchDropdown(false);
            setShowUserDropdown(false);
            setShowKPanel(false);
            window.dispatchEvent(new CustomEvent('kadi:open-customer-display'));
          }}
          aria-label={isAr ? 'شاشة عرض العميل' : 'Customer Display'}
          title={isAr ? 'شاشة عرض العميل (شاشة ثانية مباشرة)' : 'Customer Display (Dual Screen)'}
          className="hidden md:inline-flex p-2 rounded-lg text-sky-600 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/50 border border-sky-200/80 dark:border-sky-800/70 hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-colors"
        >
          <Monitor className="w-4 h-4" />
        </button>

        {/* Compact Top Shop Ear Trigger (ودن الحانوت) */}
        <button
          type="button"
          onClick={() => {
            setShowPaletteDropdown(false);
            setShowBranchDropdown(false);
            setShowUserDropdown(false);
            setShowKPanel(false);
            if (arrivedShopEarCount > 0) {
              handleTabClick('shop_ear');
            } else {
              window.dispatchEvent(new CustomEvent('kadi:open-shop-ear-modal'));
            }
          }}
          aria-label={isAr ? 'ودن الحانوت — السلعة المطلوبة' : 'Shop Ear'}
          title={
            isAr
              ? arrivedShopEarCount > 0
                ? `ودن الحانوت: ${arrivedShopEarCount} سلع جات كتسنى واتساب للزبناء`
                : `ودن الحانوت (${pendingShopEarCount} سلعة مطلوبة للجملة)`
              : 'Shop Ear'
          }
          className="relative p-2 rounded-lg text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200/80 dark:border-amber-800/70 hover:bg-amber-100 dark:hover:bg-amber-900/60 transition-colors"
        >
          <Ear className="w-4 h-4" />
          {(arrivedShopEarCount > 0 || pendingShopEarCount > 0) && (
            <span
              className={`absolute -top-1 -end-1 px-1 py-0.2 text-[9px] font-black rounded-full tabular-nums ${
                arrivedShopEarCount > 0
                  ? 'bg-emerald-600 text-white'
                  : 'bg-amber-500 text-slate-950'
              }`}
            >
              {arrivedShopEarCount > 0 ? arrivedShopEarCount : pendingShopEarCount}
            </span>
          )}
        </button>

        {/* Quick 1-Tap Purchase Invoice Camera Scanner (صور الفاتورة) */}
        <button
          type="button"
          onClick={() => {
            setShowPaletteDropdown(false);
            setShowBranchDropdown(false);
            setShowUserDropdown(false);
            setShowKPanel(false);
            window.dispatchEvent(new CustomEvent('kadi:open-purchase-invoice-scanner'));
          }}
          aria-label={isAr ? 'صور الفاتورة بالذكاء الاصطناعي' : 'Scan Purchase Invoice'}
          title={isAr ? 'صور الفاتورة (أتقداو، الحليبة، جملة) ودخلها للستوك' : 'Snap invoice to add stock'}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 text-[11px] font-black transition-colors shadow-2xs shrink-0 whitespace-nowrap"
        >
          <Camera className="w-3.5 h-3.5 shrink-0" />
          <span className="sm:hidden">{isAr ? 'فاتورة' : 'Invoice'}</span>
          <span className="hidden sm:inline">{isAr ? 'صور الفاتورة' : 'Scan Invoice'}</span>
        </button>

        {/* Quick 1-Tap Price Checker ("شحال الثمن") */}
        <button
          type="button"
          onClick={() => {
            setShowPaletteDropdown(false);
            setShowBranchDropdown(false);
            setShowUserDropdown(false);
            setShowKPanel(false);
            window.dispatchEvent(new CustomEvent('kadi:open-price-checker'));
          }}
          aria-label={isAr ? 'شحال الثمن - فحص السعر بالكاميرا' : 'Price Checker'}
          title={isAr ? 'شحال الثمن (فحص سريع بالباركود أو الكاميرا)' : 'Price Checker (Scan Barcode)'}
          className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 border border-slate-700 text-amber-400 text-[11px] font-black transition-colors shadow-2xs shrink-0 whitespace-nowrap"
        >
          <Tag className="w-3.5 h-3.5 shrink-0" />
          <span>{isAr ? 'شحال الثمن' : 'Price Check'}</span>
        </button>

        {/* Quick 1-Tap Moroccan Change & Riyal Calculator */}
        <button
          type="button"
          onClick={() => {
            setShowPaletteDropdown(false);
            setShowBranchDropdown(false);
            setShowUserDropdown(false);
            setShowKPanel(false);
            window.dispatchEvent(new CustomEvent('kadi:open-quick-calculator'));
          }}
          aria-label={isAr ? 'حاسبة الصرف والدرهم والريال' : 'Change & Riyal Calculator'}
          title={isAr ? 'حاسبة الصرف وتقطيع الفكة والريال' : 'Change & Riyal Calculator'}
          className="p-2 rounded-lg text-blue-600 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 border border-blue-200/80 dark:border-blue-800/70 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors shrink-0"
        >
          <Calculator className="w-4 h-4" />
        </button>

        {/* Daily Shop Notebook & Reminders Trigger */}
        <button
          type="button"
          onClick={() => {
            setShowPaletteDropdown(false);
            setShowBranchDropdown(false);
            setShowUserDropdown(false);
            setShowKPanel(false);
            window.dispatchEvent(new CustomEvent('kadi:open-daily-notebook'));
          }}
          aria-label={isAr ? 'مفكرة البقال اليومية' : 'Daily Shop Notebook'}
          title={isAr ? 'مفكرة البقال والمهام اليومية' : 'Daily Shop Notebook & Tasks'}
          className="relative p-2 rounded-lg text-amber-600 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200/80 dark:border-amber-800/70 hover:bg-amber-100 dark:hover:bg-amber-900/60 transition-colors shrink-0"
        >
          <ClipboardList className="w-4 h-4" />
          {pendingNotebookCount > 0 && (
            <span className="absolute -top-1 -end-1 px-1 py-0.2 text-[9px] font-black rounded-full bg-amber-500 text-slate-950 tabular-nums">
              {pendingNotebookCount}
            </span>
          )}
        </button>

        {/* Compact Top Voice Assistant Trigger */}
        <button
          type="button"
          onClick={() => {
            setShowPaletteDropdown(false);
            setShowBranchDropdown(false);
            setShowUserDropdown(false);
            setShowKPanel(false);
            window.dispatchEvent(new CustomEvent('kadi:toggle-voice-assistant'));
          }}
          aria-label={isAr ? 'التسجيل الصوتي الذكي' : 'Kadi Voice POS'}
          title={isAr ? 'التسجيل الصوتي الذكي (بالدارجة والريال)' : 'Voice POS (Darija & Riyal)'}
          className="relative p-2 rounded-lg text-emerald-600 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/70 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors"
        >
          <Mic className="w-4 h-4" />
          <span className="absolute -top-0.5 -end-0.5 w-2 h-2 rounded-full bg-rose-500 border border-white dark:border-slate-900" />
        </button>

        {/* Compact Top AI Chat Trigger */}
        <button
          type="button"
          onClick={() => {
            setShowPaletteDropdown(false);
            setShowBranchDropdown(false);
            setShowUserDropdown(false);
            setShowKPanel(false);
            window.dispatchEvent(new CustomEvent('kadi:toggle-ai-chat'));
          }}
          aria-label={isAr ? 'محادثة الذكاء الاصطناعي' : 'AI Chat'}
          title={isAr ? 'محادثة الذكاء الاصطناعي' : 'Quick AI Chat'}
          className="hidden sm:inline-flex relative p-2 rounded-lg text-violet-600 dark:text-violet-300 bg-violet-50 dark:bg-violet-950/50 border border-violet-200/80 dark:border-violet-800/70 hover:bg-violet-100 dark:hover:bg-violet-900/60 transition-colors"
        >
          <MessageSquare className="w-4 h-4" />
          <span className="absolute -top-0.5 -end-0.5 w-2 h-2 rounded-full bg-emerald-500 border border-white dark:border-slate-900" />
        </button>

        {/* Focused Cashier Mode vs Full Manager Mode Toggle */}
        <button
          type="button"
          onClick={() => updateSettings({ simpleCashierMode: !isFocusedCashierMode })}
          className={`hidden md:inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-extrabold border transition-colors whitespace-nowrap shrink-0 ${
            isFocusedCashierMode
              ? 'bg-emerald-600 hover:bg-emerald-700 border-emerald-600 text-white shadow-2xs'
              : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200/70 dark:border-slate-700 text-slate-600 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
          }`}
          title={
            isFocusedCashierMode
              ? isAr
                ? 'وضع الكاشير المبسط مفعّل — اضغط لعرض جميع الأقسام'
                : 'Simple Cashier Mode active — click for all modules'
              : isAr
              ? 'تفعيل وضع الكاشير المبسط (إخفاء الأقسام المتقدمة)'
              : 'Switch to Simple Cashier Mode'
          }
        >
          <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden xl:inline">
            {isFocusedCashierMode
              ? isAr
                ? 'مبسط'
                : 'Simple'
              : isAr
              ? 'شامل'
              : 'Full'}
          </span>
        </button>

        {/* Dark/Light mode toggle */}
        <button
          onClick={toggleTheme}
          className="p-2 rounded-lg text-slate-600 dark:text-slate-200 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          title={isDark ? (isAr ? 'الوضع الليلي الحقيقي مفعّل — اضغط للوضع الفاتح' : 'True Dark Active — Switch to Light') : (isAr ? 'تفعيل الوضع الليلي الحقيقي' : 'Enable True Dark Mode')}
        >
          {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* Compact Red End-of-Day Cash Closing Button (Left side in RTL) */}
        {currentShift.status === 'open' ? (
          <button
            type="button"
            onClick={() => {
              setShowKPanel(false);
              setShowBranchDropdown(false);
              sessionStorage.setItem('kadi_open_eod_modal', '1');
              handleTabClick('shifts');
              window.setTimeout(() => {
                window.dispatchEvent(new CustomEvent('kadi:open-eod-closing'));
              }, 60);
            }}
            className="flex items-center gap-1 px-1.5 py-0.5 text-[10px] leading-tight font-bold rounded-md bg-rose-600 hover:bg-rose-700 text-white shadow-2xs transition-colors whitespace-nowrap shrink-0"
            title={isAr ? 'إغلاق صندوق التاجر في آخر النهار' : 'Merchant End-of-Day Cash Closing'}
          >
            <Lock className="w-2.5 h-2.5 shrink-0" />
            <span>{isAr ? 'إغلاق' : 'Close'}</span>
          </button>
        ) : (
          <div className="flex items-center gap-1 shrink-0">
            {currentEmergencySession?.status === 'open' ? (
              <button
                type="button"
                onClick={() => closeEmergencySession()}
                className="flex items-center gap-1 px-2 py-0.5 text-[10px] leading-tight font-black rounded-md bg-rose-600 hover:bg-rose-700 text-white shadow-2xs transition-colors whitespace-nowrap shrink-0"
                title={isAr ? 'إغلاق الفتح الاستعجالي يدوياً' : 'Close Emergency Opening'}
              >
                <Lock className="w-2.5 h-2.5 shrink-0" />
                <span>{isAr ? 'إغلاق استعجالي' : 'End Emg.'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openEmergencySession()}
                className="flex items-center gap-1 px-2 py-0.5 text-[10px] leading-tight font-black rounded-md bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-2xs transition-colors whitespace-nowrap shrink-0"
                title={isAr ? 'فتح استعجالي للصندوق بلا مدة محدودة' : 'Emergency Open (No Timer)'}
              >
                <Zap className="w-2.5 h-2.5 shrink-0" />
                <span>{isAr ? 'فتح استعجالي' : 'Emergency'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setShowKPanel(false);
                handleTabClick('shifts');
              }}
              className="flex items-center gap-1 px-1.5 py-0.5 text-[10px] leading-tight font-bold rounded-md bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs transition-colors whitespace-nowrap shrink-0"
              title={isAr ? 'فتح الصندوق' : 'Open Drawer'}
            >
              <Unlock className="w-2.5 h-2.5 shrink-0" />
              <span>{isAr ? 'فتح' : 'Open'}</span>
            </button>
          </div>
        )}
      </div>

      {pinGateModalNode}
    </header>
  );
};
