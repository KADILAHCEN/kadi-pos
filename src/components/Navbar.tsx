import React, { useEffect, useState } from 'react';
import {
  usePosSales,
  usePosSync,
  usePosUi
} from '../context/PosContext';
import {
  Sun,
  Moon,
  Globe,
  PauseCircle,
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
  RefreshCw,
  User,
  AlertTriangle,
  Volume2,
  ShoppingBag,
  BellRing
} from 'lucide-react';
import { PinGateModal } from './auth/PinGateModal';
import { KExecutivePanel } from './KExecutivePanel';
import { PWAInstallButton } from './pwa/PWAInstallButton';
import { BellAlertsButton } from './alerts/BellAlertsButton';
import {
  FOCUSED_CASHIER_TAB_IDS,
  POS_TAB_CATALOG,
  resolveTabVisual
} from '../utils/tabCustomization';
import { formatConnectedAccountName, formatFriendlySyncError } from '../utils/firestoreSync';
import {
  getWorkspaceAccessToken,
  signInWithGoogleWorkspace,
  WORKSPACE_AUTH_CHANGED_EVENT
} from '../utils/googleWorkspace';
import { QuickActionFloatingMenu } from './pos/QuickActionFloatingMenu';
import { checkPinRateLimit } from '../utils/pinSecurity';
import {
  formatUnsyncedInvoicesBadge,
  getPendingScannedInvoicesCount,
  PENDING_SCANNED_INVOICES_CHANGED_EVENT,
  PENDING_SCANNED_INVOICES_KEY,
  syncPendingScannedInvoices
} from '../utils/scanInvoiceService';
import {
  isSupabaseEnabled,
  getPendingSyncStats
} from '../utils/supabaseSync';
import {
  isCloudflareEnabled,
  getCloudflarePendingStats,
  getCloudflareUsageSummary,
  CLOUDFLARE_ENABLED_CHANGED_EVENT,
  CLOUDFLARE_STATE_CHANGED_EVENT
} from '../utils/cloudflareSyncControl';

export const Navbar = React.memo(() => {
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
    currentShift,
    heldTickets,
    currentEmergencySession,
    openEmergencySession,
    closeEmergencySession,
    shopEarRequests,
    unseenRemoteOrdersCount,
    unconfirmedRemoteOrdersCount,
    isOrderSoundActivated,
    activateOrderRingSound
  } = usePosSales();
  const {
    cloudSyncEnabled,
    setCloudSyncEnabled,
    cloudSyncState,
    signInCloudSync,
    continueWithoutGoogleAccount,
    isSyncingOfflineSales,
    forceCloudSyncNow,
    supabaseSyncState
  } = usePosSync();

  const [isSupabaseOn, setIsSupabaseOn] = useState(() => isSupabaseEnabled());
  const [pendingSyncStats, setPendingSyncStats] = useState(() => getPendingSyncStats());
  const [isCloudflareOn, setIsCloudflareOn] = useState(() => isCloudflareEnabled());
  const [cfPendingCount, setCfPendingCount] = useState(() => getCloudflarePendingStats().count);
  const [cfLastError, setCfLastError] = useState<string | null>(() => getCloudflareUsageSummary().lastError);

  useEffect(() => {
    const handleSync = () => {
      const nextSupabase = isSupabaseEnabled();
      setIsSupabaseOn((prev) => (prev === nextSupabase ? prev : nextSupabase));
      const nextStats = getPendingSyncStats();
      setPendingSyncStats((prev) =>
        prev.count === nextStats.count &&
        prev.oldestQueuedAt === nextStats.oldestQueuedAt &&
        prev.hasOlderThanTwoDays === nextStats.hasOlderThanTwoDays
          ? prev
          : nextStats
      );

      const nextCf = isCloudflareEnabled();
      setIsCloudflareOn((prev) => (prev === nextCf ? prev : nextCf));
      const nextCfPending = getCloudflarePendingStats().count;
      setCfPendingCount((prev) => (prev === nextCfPending ? prev : nextCfPending));
      const nextCfErr = getCloudflareUsageSummary().lastError;
      setCfLastError((prev) => (prev === nextCfErr ? prev : nextCfErr));
    };
    window.addEventListener('kadi:supabase-enabled-changed', handleSync);
    window.addEventListener(CLOUDFLARE_ENABLED_CHANGED_EVENT, handleSync);
    window.addEventListener(CLOUDFLARE_STATE_CHANGED_EVENT, handleSync);
    const interval = window.setInterval(() => {
      if (document.hidden) return;
      handleSync();
    }, 5000);
    return () => {
      window.removeEventListener('kadi:supabase-enabled-changed', handleSync);
      window.removeEventListener(CLOUDFLARE_ENABLED_CHANGED_EVENT, handleSync);
      window.removeEventListener(CLOUDFLARE_STATE_CHANGED_EVENT, handleSync);
      window.clearInterval(interval);
    };
  }, []);

  const arrivedShopEarCount = shopEarRequests.filter((r) => r.status === 'arrived').length;
  const pendingShopEarCount = shopEarRequests.filter((r) => r.status === 'pending').length;

  const isAr = language === 'ar';
  const isFr = language === 'fr';

  const [showKPanel, setShowKPanel] = useState(false);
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
  const [pendingInvoicesCount, setPendingInvoicesCount] = useState<number>(() =>
    getPendingScannedInvoicesCount()
  );
  const [isSyncingPendingInvoices, setIsSyncingPendingInvoices] = useState(false);

  useEffect(() => {
    const syncDriveToken = () => setHasDriveToken(Boolean(getWorkspaceAccessToken()));
    window.addEventListener(WORKSPACE_AUTH_CHANGED_EVENT, syncDriveToken);
    return () => window.removeEventListener(WORKSPACE_AUTH_CHANGED_EVENT, syncDriveToken);
  }, []);

  useEffect(() => {
    const refreshCount = () => setPendingInvoicesCount(getPendingScannedInvoicesCount());
    const handleStorage = (e: StorageEvent) => {
      if (e.key === PENDING_SCANNED_INVOICES_KEY) refreshCount();
    };
    window.addEventListener(PENDING_SCANNED_INVOICES_CHANGED_EVENT, refreshCount);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(PENDING_SCANNED_INVOICES_CHANGED_EVENT, refreshCount);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const handleUnsyncedBadgeClick = async () => {
    if (isOnline && !isSyncingPendingInvoices) {
      setIsSyncingPendingInvoices(true);
      try {
        await syncPendingScannedInvoices();
      } finally {
        setIsSyncingPendingInvoices(false);
        setPendingInvoicesCount(getPendingScannedInvoicesCount());
      }
      return;
    }
    handleTabClick('invoice_ocr');
  };

  const handleTabClick = (tabId: typeof currentTab) => {
    if (isTabProtected(tabId)) {
      setPendingTab(tabId);
      setShowPinModal(true);
    } else {
      setCurrentTab(tabId);
    }
  };

  const handleOpenWebsiteOrdersInbox = () => {
    setShowKPanel(false);
    try {
      sessionStorage.setItem('kadi_remote_open_orders', '1');
    } catch {
      // ignore
    }
    window.dispatchEvent(new CustomEvent('kadi:open-remote-orders'));
    handleTabClick('remote_sales');
  };

  const isFocusedCashierMode = Boolean(settings.simpleCashierMode);
  const navItems = POS_TAB_CATALOG.filter(
    (t) =>
      t.showInTopNav !== false &&
      t.adminOnly !== true &&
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
        isAr
          ? 'هذا القسم محمي بكلمة مرور. المرجو إدخال الرقم السري للمدير للمتابعة.'
          : 'Manager authorization required. Enter Manager PIN to continue.'
      }
    />
  );

  // Ultra-compact, text-free top bar on Home POS screen: ON/OFF + Star + Bell
  if (currentTab === 'pos') {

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
                <WifiOff className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
              )}
            </button>

            {/* Supabase Status Dot (POS Bar) */}
            <button
              type="button"
              onClick={() => handleTabClick('settings')}
              aria-label="Supabase Status"
              title={
                !isSupabaseOn
                  ? isAr
                    ? `Supabase: متوقف يدوياً (${pendingSyncStats.count} في الانتظار)`
                    : `Supabase: Paused (${pendingSyncStats.count} pending)`
                  : !isOnline
                  ? isAr
                    ? `Supabase: لا يوجد إنترنت (${pendingSyncStats.count} في الانتظار)`
                    : `Supabase: Offline (${pendingSyncStats.count} pending)`
                  : supabaseSyncState.lastError
                  ? isAr
                    ? `Supabase: ${supabaseSyncState.lastError}`
                    : `Supabase: ${supabaseSyncState.lastError}`
                  : isAr
                  ? 'Supabase: نشط ومتصل'
                  : 'Supabase: Active & Connected'
              }
              className="relative w-6 h-6 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  !isSupabaseOn
                    ? 'bg-slate-400'
                    : !isOnline || Boolean(supabaseSyncState.lastError)
                    ? 'bg-rose-500'
                    : 'bg-emerald-500'
                }`}
              />
            </button>

            {/* Cloudflare Status Dot (POS Bar) */}
            <button
              type="button"
              onClick={() => handleTabClick('settings')}
              aria-label="Cloudflare Status"
              title={
                !isCloudflareOn
                  ? isAr
                    ? `Cloudflare: متوقف يدوياً (${cfPendingCount} في الانتظار)`
                    : `Cloudflare: Paused (${cfPendingCount} pending)`
                  : !isOnline
                  ? isAr
                    ? `Cloudflare: لا يوجد إنترنت (${cfPendingCount} في الانتظار)`
                    : `Cloudflare: Offline (${cfPendingCount} pending)`
                  : cfLastError
                  ? `Cloudflare: ${cfLastError}`
                  : isAr
                  ? 'Cloudflare: نشط ومتصل'
                  : 'Cloudflare: Active & Connected'
              }
              className="relative w-5 h-6 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              <span
                className={`w-2 h-2 rounded-full ring-1 ring-orange-400/40 ${
                  !isCloudflareOn
                    ? 'bg-slate-400'
                    : !isOnline || Boolean(cfLastError)
                    ? 'bg-rose-500'
                    : 'bg-orange-500'
                }`}
              />
            </button>

            <button
              type="button"
              onClick={() => {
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

          {/* Right: Unseen Website Orders + Single Startup Sound Button + Unsynced Invoices + Dream Star + Clean Bell */}
          <div className="flex items-center gap-1.5 relative">
            {!isOrderSoundActivated && (
              <button
                type="button"
                onClick={() => {
                  void activateOrderRingSound();
                }}
                aria-label={isAr ? 'تفعيل صوت رنين الطلبات' : 'Enable order sound'}
                title={isAr ? 'تفعيل رنين صوتي عند وصول طلبات جديدة من الموقع' : 'Enable audio ringtone for incoming website orders'}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] sm:text-[11px] font-black whitespace-nowrap shrink-0 shadow-2xs transition-colors"
              >
                <Volume2 className="w-3.5 h-3.5 shrink-0" />
                <span>{isAr ? 'تفعيل الصوت' : 'Enable Sound'}</span>
              </button>
            )}

            {(unseenRemoteOrdersCount > 0 || unconfirmedRemoteOrdersCount > 0) && (
              <button
                type="button"
                onClick={handleOpenWebsiteOrdersInbox}
                aria-label={
                  isAr
                    ? `طلبات الموقع الجديدة (${unseenRemoteOrdersCount})`
                    : `New website orders (${unseenRemoteOrdersCount})`
                }
                title={
                  isAr
                    ? unseenRemoteOrdersCount > 0
                      ? `${unseenRemoteOrdersCount} طلب جديد من الموقع لم يُشاهد بعد — اضغط للعرض والتأكيد`
                      : `${unconfirmedRemoteOrdersCount} طلب بانتظار التأكيد لإيقاف الرنين`
                    : `${unseenRemoteOrdersCount || unconfirmedRemoteOrdersCount} incoming order(s)`
                }
                className={`relative inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-black whitespace-nowrap shrink-0 transition-colors ${
                  unconfirmedRemoteOrdersCount > 0
                    ? 'bg-amber-100 hover:bg-amber-200 dark:bg-amber-950/80 dark:hover:bg-amber-900/80 border-amber-400 dark:border-amber-600 text-amber-900 dark:text-amber-200 animate-pulse'
                    : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                }`}
              >
                {unconfirmedRemoteOrdersCount > 0 ? (
                  <BellRing className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300 shrink-0" />
                ) : (
                  <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                )}
                {unseenRemoteOrdersCount > 0 ? (
                  <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-md bg-rose-600 text-white text-[10px] font-black tabular-nums">
                    {unseenRemoteOrdersCount}
                  </span>
                ) : (
                  <span className="text-[10px] font-black">
                    {isAr ? 'تأكيد' : 'Confirm'}
                  </span>
                )}
              </button>
            )}

            {pendingInvoicesCount > 0 && (
              <button
                type="button"
                onClick={handleUnsyncedBadgeClick}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 dark:bg-amber-950/70 dark:hover:bg-amber-900/70 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-[10px] sm:text-[11px] font-black whitespace-nowrap shrink-0 transition-colors"
                title={
                  isOnline
                    ? 'اضغط لمزامنة الفواتير المعلقة الآن'
                    : 'محفوظ محلياً — سيتم المزامنة تلقائياً عند عودة الإنترنت'
                }
              >
                {isSyncingPendingInvoices ? (
                  <RefreshCw className="w-3 h-3 animate-spin shrink-0" />
                ) : (
                  <WifiOff className="w-3 h-3 shrink-0" />
                )}
                <span>{formatUnsyncedInvoicesBadge(pendingInvoicesCount)}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setShowKPanel(false);
                handleTabClick('dream');
              }}
              aria-label={isAr ? 'لوحة الحلم' : 'Dream Board'}
              title={isAr ? 'لوحة الحلم والأرباح' : 'Dream & Profit Board'}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/50 transition-colors"
            >
              <Sparkles className="w-4 h-4" />
            </button>

            <BellAlertsButton
              onNavigateTab={handleTabClick}
              buttonClassName="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            />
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
            <div className="absolute top-full start-0 z-50 mt-1 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg overflow-hidden animate-in fade-in">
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
              {item.id === 'remote_sales' && unseenRemoteOrdersCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-md bg-rose-600 text-white text-[10px] font-black tabular-nums">
                  {unseenRemoteOrdersCount}
                </span>
              )}
              {isProtected && (
                <Lock className="w-3 h-3 text-amber-500 opacity-80" />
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
                aria-label={isCloudSynced ? (isAr ? 'متصل بالسحابة' : 'Synced') : (isAr ? 'المزامنة والأجهزة' : 'Sync & Devices')}
                title={
                  isSyncPaused
                    ? isAr
                      ? 'التطبيق يعمل 100% محلياً من الجهاز. المزامنة السحابية متوقفة اختيارياً — اضغط لتفعيلها.'
                      : '100% Local Offline-First mode.'
                    : isCloudSynced
                    ? isAr
                      ? `متصل: ${formatConnectedAccountName(cloudSyncState, isAr)} · متزامن مع ${count} أجهزة`
                      : `${formatConnectedAccountName(cloudSyncState, isAr)} · Synced across ${count} devices`
                    : !isOnline
                    ? isAr
                      ? 'لا يوجد إنترنت — العمل محفوظ محلياً'
                      : 'Offline — working from local cache'
                    : hasSyncError
                    ? formatFriendlySyncError(cloudSyncState.lastError, isAr)
                    : isAr
                    ? 'إعدادات المزامنة والأجهزة'
                    : 'Sync & Connected Devices'
                }
                className="p-2 rounded-lg text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors shrink-0"
              >
                {isCloudSynced ? (
                  <Wifi className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <WifiOff className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                )}
              </button>

              {cloudSyncState.enabled && isOnline && (!cloudSyncState.isSignedIn || hasSyncError) && (
                <>
                  {!cloudSyncState.isSignedIn && cloudSyncState.googleRedirectFailed && (
                    <button
                      type="button"
                      disabled={isSigningInGoogle}
                      onClick={async () => {
                        setIsSigningInGoogle(true);
                        try {
                          await continueWithoutGoogleAccount();
                        } finally {
                          setIsSigningInGoogle(false);
                        }
                      }}
                      className="px-2.5 py-1 text-[11px] font-black rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white shadow-xs transition-colors whitespace-nowrap shrink-0"
                    >
                      {isAr ? 'متابعة بدون حساب' : 'Continue without account'}
                    </button>
                  )}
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
                    className="px-2.5 py-1 text-[11px] font-black rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 disabled:opacity-60 text-white shadow-xs transition-colors whitespace-nowrap shrink-0"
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
                </>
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

        {/* Supabase Status Dot (Zone 3) */}
        <button
          type="button"
          onClick={() => {
            handleTabClick('settings');
          }}
          aria-label="Supabase Status"
          title={
            !isSupabaseOn
              ? isAr
                ? `Supabase: متوقف يدوياً (${pendingSyncStats.count} في الانتظار)`
                : `Supabase: Paused (${pendingSyncStats.count} pending)`
              : !isOnline
              ? isAr
                ? `Supabase: لا يوجد إنترنت (${pendingSyncStats.count} في الانتظار)`
                : `Supabase: Offline (${pendingSyncStats.count} pending)`
              : supabaseSyncState.lastError
              ? isAr
                ? `Supabase: ${supabaseSyncState.lastError}`
                : `Supabase: ${supabaseSyncState.lastError}`
              : isAr
              ? 'Supabase: نشط ومتصل'
              : 'Supabase: Active & Connected'
          }
          className="p-1.5 sm:p-2 rounded-lg text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors shrink-0 flex items-center gap-1.5"
        >
          <span
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              !isSupabaseOn
                ? 'bg-slate-400'
                : !isOnline || Boolean(supabaseSyncState.lastError)
                ? 'bg-rose-500'
                : 'bg-emerald-500'
            }`}
          />
          <span className="hidden sm:inline font-mono text-[10px] font-black">S</span>
          {pendingSyncStats.count > 0 && (
            <span className="px-1 py-0.2 rounded text-[9px] font-bold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-200">
              {pendingSyncStats.count}
            </span>
          )}
        </button>

        {/* تنبيه أحمر إلا بقى OFF وفيه انتظار أكثر من يومين */}
        {!isSupabaseOn && pendingSyncStats.hasOlderThanTwoDays && (
          <button
            type="button"
            onClick={() => handleTabClick('settings')}
            className="px-2.5 py-1 rounded-lg bg-rose-100 hover:bg-rose-200 dark:bg-rose-950/80 border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-[10px] font-black flex items-center gap-1 shrink-0 animate-pulse"
            title={isAr ? 'اضغط للإعدادات لتفعيل Supabase' : 'Go to settings to enable Supabase'}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            <span className="whitespace-nowrap">
              {isAr
                ? `Supabase موقف، ${pendingSyncStats.count} تغيير ما ترفعش`
                : `Supabase paused (${pendingSyncStats.count} unsynced)`}
            </span>
          </button>
        )}

        {/* Pending Offline Scanned Invoices Badge */}
        {pendingInvoicesCount > 0 && (
          <button
            type="button"
            onClick={handleUnsyncedBadgeClick}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 dark:bg-amber-950/70 dark:hover:bg-amber-900/70 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-[11px] font-black whitespace-nowrap shrink-0 transition-colors"
            title={
              isOnline
                ? 'اضغط لمزامنة الفواتير المعلقة مع Supabase الآن'
                : 'محفوظ محلياً — سيتم المزامنة تلقائياً عند عودة الإنترنت'
            }
          >
            {isSyncingPendingInvoices ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : (
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{formatUnsyncedInvoicesBadge(pendingInvoicesCount)}</span>
          </button>
        )}

        {/* Single Startup Order Ringtone Activation Button */}
        {!isOrderSoundActivated && (
          <button
            type="button"
            onClick={() => {
              void activateOrderRingSound();
            }}
            aria-label={isAr ? 'تفعيل صوت رنين الطلبات' : 'Enable order sound'}
            title={isAr ? 'تفعيل رنين صوتي عند وصول طلبات جديدة من الموقع' : 'Enable audio ringtone for incoming website orders'}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black whitespace-nowrap shrink-0 shadow-2xs transition-colors"
          >
            <Volume2 className="w-3.5 h-3.5 shrink-0" />
            <span>{isAr ? 'تفعيل الصوت' : 'Enable Sound'}</span>
          </button>
        )}

        {/* Unseen / Unconfirmed Website Orders Shortcut Badge */}
        {(unseenRemoteOrdersCount > 0 || unconfirmedRemoteOrdersCount > 0) && (
          <button
            type="button"
            onClick={handleOpenWebsiteOrdersInbox}
            aria-label={
              isAr
                ? `طلبات الموقع الجديدة (${unseenRemoteOrdersCount})`
                : `New website orders (${unseenRemoteOrdersCount})`
            }
            title={
              isAr
                ? unseenRemoteOrdersCount > 0
                  ? `${unseenRemoteOrdersCount} طلب جديد من الموقع لم يُشاهد بعد`
                  : `${unconfirmedRemoteOrdersCount} طلب بانتظار التأكيد لإيقاف الرنين`
                : `${unseenRemoteOrdersCount || unconfirmedRemoteOrdersCount} incoming order(s)`
            }
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-black whitespace-nowrap shrink-0 transition-colors ${
              unconfirmedRemoteOrdersCount > 0
                ? 'bg-amber-100 hover:bg-amber-200 dark:bg-amber-950/80 dark:hover:bg-amber-900/80 border-amber-400 dark:border-amber-600 text-amber-900 dark:text-amber-200 animate-pulse'
                : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
            }`}
          >
            {unconfirmedRemoteOrdersCount > 0 ? (
              <BellRing className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300 shrink-0" />
            ) : (
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="hidden sm:inline">
              {isAr ? 'طلبات الموقع' : 'Web Orders'}
            </span>
            {unseenRemoteOrdersCount > 0 && (
              <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-md bg-rose-600 text-white text-[10px] font-black tabular-nums">
                {unseenRemoteOrdersCount}
              </span>
            )}
          </button>
        )}

        {/* Clean Bell Alerts Button (all alerts grouped strictly inside popover) */}
        <BellAlertsButton onNavigateTab={handleTabClick} />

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
            <User className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
            <span className="hidden xl:inline max-w-[85px] truncate">{currentUser.name}</span>
            <span
              className={`px-1.5 py-0.2 rounded-md text-[9px] font-bold ${
                currentUser.role === 'manager'
                  ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                  : currentUser.role === 'courier'
                  ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                  : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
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
            <div className="absolute top-full end-0 z-50 mt-1.5 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg overflow-hidden animate-in fade-in">
              <div className="p-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                <div className="text-[11px] font-bold text-slate-400">
                  {isAr ? 'المستخدم الحالي' : 'Current User'}
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <span className="w-7 h-7 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
                    <User className="w-4 h-4" />
                  </span>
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
                          <span className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
                            <User className="w-3.5 h-3.5" />
                          </span>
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
                      const scope = `user:${pendingSwitchUserId}`;
                      const preCheck = checkPinRateLimit(scope);
                      if (!preCheck.allowed) {
                        setSwitchPinError(
                          isAr
                            ? `تم القفل مؤقتاً (${preCheck.retryAfterSeconds} ث)`
                            : `Locked (${preCheck.retryAfterSeconds}s)`
                        );
                        return;
                      }
                      if (verifyUserPin(pendingSwitchUserId, switchPinInput)) {
                        setCurrentUserId(pendingSwitchUserId);
                        setPendingSwitchUserId(null);
                        setSwitchPinInput('');
                        setSwitchPinError(null);
                        setShowUserDropdown(false);
                      } else {
                        const afterCheck = checkPinRateLimit(scope);
                        setSwitchPinError(
                          !afterCheck.allowed
                            ? isAr
                              ? `تم القفل مؤقتاً (${afterCheck.retryAfterSeconds} ث)`
                              : `Locked (${afterCheck.retryAfterSeconds}s)`
                            : isAr
                            ? `الرمز غير صحيح (باقي ${afterCheck.remainingAttempts})`
                            : `Invalid PIN (${afterCheck.remainingAttempts} left)`
                        );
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
            <div className="absolute top-full end-0 z-50 mt-1.5 w-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg overflow-hidden animate-in fade-in">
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
          title={isAr ? 'مركز تنبيهات السرقة والأمان' : 'Anti-Theft Security'}
          className="hidden sm:inline-flex p-2 rounded-lg text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
        >
          <ShieldAlert className="w-4 h-4" />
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
          className="hidden md:inline-flex p-2 rounded-lg text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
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
        </button>

        {/* Quick 1-Tap Purchase Invoice Camera Scanner (صور الفاتورة) */}
        <button
          type="button"
          onClick={() => {
            setShowPaletteDropdown(false);
            setShowBranchDropdown(false);
            setShowUserDropdown(false);
            setShowKPanel(false);
            setCurrentTab('invoice_ocr');
          }}
          aria-label={isAr ? 'استيراد فاتورة ذكي' : 'Smart Invoice Import'}
          title={isAr ? 'استيراد فاتورة ذكي (صورة، PDF، أو نص واتساب)' : 'Smart invoice import'}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black transition-colors shadow-2xs shrink-0 whitespace-nowrap"
        >
          <Camera className="w-3.5 h-3.5 shrink-0" />
          <span className="sm:hidden">{isAr ? 'استيراد' : 'Import'}</span>
          <span className="hidden sm:inline">{isAr ? 'استيراد فاتورة ذكي' : 'Smart Import'}</span>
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
          className="p-2 rounded-lg text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors shrink-0"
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
          className="hidden sm:inline-flex relative p-2 rounded-lg text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/70 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors"
        >
          <MessageSquare className="w-4 h-4" />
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
});
