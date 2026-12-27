import React, { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Edit3,
  Laptop,
  LogIn,
  LogOut,
  Mail,
  Plus,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserCheck,
  Wifi,
  WifiOff,
  Activity,
  Database,
  AlertTriangle,
  Link2,
  Archive,
  Download
} from 'lucide-react';
import { usePos } from '../../context/PosContext';
import {
  MonthlyArchiveSummary,
  DEVICE_ACTIVE_WINDOW_MS,
  FIRESTORE_COLLECTION,
  formatConnectedAccountName,
  formatFriendlySyncError
} from '../../utils/firestoreSync';
import {
  getStorageEstimate,
  loadCompressedOcrScansFromIndexedDB,
  pruneOldCompressedOcrScans
} from '../../utils/storage';
import { formatCompactBytes } from '../../utils/imageUtils';
import {
  getFirebaseAuthorizedDomainInfo,
  isCapacitorNativeOrWebView
} from '../../firebase';
import {
  getSupabaseUsageSummary,
  calibrateSupabaseUsageBytes
} from '../../utils/supabaseUsageGuard';
import {
  getCloudflareUsageSummary,
  CLOUDFLARE_STATE_CHANGED_EVENT
} from '../../utils/cloudflareSyncControl';
import {
  getAppImageFilesystemStats,
  downloadAllImagesOffline
} from '../../utils/capacitorProductImageFilesystem';

function formatRelativeTime(ms: number, nowMs: number, isAr: boolean): string {
  if (!ms || ms <= 0) return isAr ? 'غير متوفر' : 'N/A';
  const diffSec = Math.max(0, Math.floor((nowMs - ms) / 1000));
  if (diffSec < 15) return isAr ? 'الآن (مباشر)' : 'Just now';
  if (diffSec < 60) return isAr ? `منذ ${diffSec} ثانية` : `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return isAr ? `منذ ${diffMin} دقيقة` : `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return isAr ? `منذ ${diffHr} ساعة` : `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return isAr ? `منذ ${diffDays} يوم` : `${diffDays}d ago`;
}

function formatSyncDateTime(iso: string, isAr: boolean): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(isAr ? 'ar-MA' : 'en-GB', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

function isMobileAgent(ua: string): boolean {
  return /Android|iOS|iPhone|iPad/i.test(ua || '');
}

export const ConnectedDevicesSection: React.FC = () => {
  const {
    cloudSyncEnabled,
    setCloudSyncEnabled,
    cloudSyncState,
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
    estimateFirestoreSnapshotUsage,
    getArchivablePastMonths,
    archiveOlderMonthsToCloud,
    fetchCloudMonthlyArchivesList,
    restoreMonthFromCloudArchive,
    products,
    isOnline,
    language
  } = usePos();

  const isAr = language === 'ar';
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [isEditingName, setIsEditingName] = useState(false);
  const [draftDeviceName, setDraftDeviceName] = useState(cloudSyncState.deviceName);
  const [copiedId, setCopiedId] = useState(false);
  const [copiedStoreId, setCopiedStoreId] = useState(false);
  const [joinStoreInput, setJoinStoreInput] = useState('');
  const [copiedStoreUrl, setCopiedStoreUrl] = useState(false);
  const [isAuthBusy, setIsAuthBusy] = useState(false);
  const [isSyncBusy, setIsSyncBusy] = useState(false);
  const [isCleaningDevices, setIsCleaningDevices] = useState(false);
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [actionMsg, setActionMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [idbStats, setIdbStats] = useState<{
    usageMB: number;
    quotaMB: number;
    percentage: number;
    ocrCount: number;
    ocrTotalBytes: number;
  } | null>(null);
  const [cloudUsage, setCloudUsage] = useState<{
    rawBytes: number;
    compactBytes: number;
    maxBytes: number;
    usagePercent: number;
  } | null>(null);
  const [isPruningScans, setIsPruningScans] = useState(false);
  const [archivableMonths, setArchivableMonths] = useState<Array<{ monthKey: string; ordersCount: number; expensesCount: number; invoicesCount: number; shiftsCount: number }>>([]);
  const [cloudArchives, setCloudArchives] = useState<MonthlyArchiveSummary[]>([]);
  const [isArchivingCloud, setIsArchivingCloud] = useState(false);
  const [isLoadingArchives, setIsLoadingArchives] = useState(false);
  const [restoringMonthKey, setRestoringMonthKey] = useState<string | null>(null);
  const [supabaseUsage, setSupabaseUsage] = useState(() => getSupabaseUsageSummary());
  const [cloudflareUsage, setCloudflareUsage] = useState(() => getCloudflareUsageSummary());
  const [isCalibratingSupabase, setIsCalibratingSupabase] = useState(false);
  const [calibrateInput, setCalibrateInput] = useState('');
  const [apkImageStats, setApkImageStats] = useState<{ count: number; totalSizeBytes: number; formattedSize: string } | null>(null);
  const [isDownloadingAllImages, setIsDownloadingAllImages] = useState(false);

  const refreshStorageHealth = async () => {
    try {
      const [est, scans, imgStats] = await Promise.all([
        getStorageEstimate(),
        loadCompressedOcrScansFromIndexedDB(),
        getAppImageFilesystemStats()
      ]);
      const ocrTotalBytes = scans.reduce((s, item) => s + (item.compressedBytes || 0), 0);
      setIdbStats({
        usageMB: est.usageMB,
        quotaMB: est.quotaMB,
        percentage: est.percentage,
        ocrCount: scans.length,
        ocrTotalBytes
      });
      setCloudUsage(estimateFirestoreSnapshotUsage());
      setArchivableMonths(getArchivablePastMonths());
      setSupabaseUsage(getSupabaseUsageSummary());
      setCloudflareUsage(getCloudflareUsageSummary());
      setApkImageStats(imgStats);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    setDraftDeviceName(cloudSyncState.deviceName);
  }, [cloudSyncState.deviceName]);

  useEffect(() => {
    const refreshCf = () => setCloudflareUsage(getCloudflareUsageSummary());
    window.addEventListener(CLOUDFLARE_STATE_CHANGED_EVENT, refreshCf);
    return () => window.removeEventListener(CLOUDFLARE_STATE_CHANGED_EVENT, refreshCf);
  }, []);

  useEffect(() => {
    void refreshStorageHealth();
    const t = setInterval(() => setNowMs(Date.now()), 10_000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloudSyncState.lastSyncedAtIso]);

  const isConnectedAndSynced =
    cloudSyncEnabled &&
    isOnline &&
    cloudSyncState.isSignedIn &&
    (cloudSyncState.status === 'synced' || cloudSyncState.status === 'syncing');

  const hasSyncError =
    cloudSyncEnabled && isOnline && cloudSyncState.isSignedIn && cloudSyncState.status === 'error';

  const connectedAccountLabel = formatConnectedAccountName(cloudSyncState, isAr);
  const authDomainInfo = getFirebaseAuthorizedDomainInfo();
  const count = cloudSyncState.activeDevicesCount;
  const statusHeadline = !cloudSyncEnabled
    ? isAr
      ? 'وضع محلي 100% — المزامنة متوقفة (OFF)'
      : '100% Local Offline-First (Sync OFF)'
    : isConnectedAndSynced
    ? isAr
      ? `${connectedAccountLabel} · متصل ومزامن مع ${count} أجهزة`
      : `${connectedAccountLabel} · Synced (${count})`
    : !isOnline
    ? isAr
      ? 'لا يوجد إنترنت (وضع محلي)'
      : 'Offline (Local Mode)'
    : hasSyncError
    ? isAr
      ? `توقف المزامنة: ${formatFriendlySyncError(cloudSyncState.lastError, true) || 'خطأ في الاتصال بـ Firestore'}`
      : `Sync Error: ${formatFriendlySyncError(cloudSyncState.lastError, false) || 'Firestore sync error'}`
    : isAr
    ? 'غير متصل بحساب Google'
    : 'Google Sign-In Required';

  const handleSignIn = async () => {
    setIsAuthBusy(true);
    setActionMsg(null);
    const res = await signInCloudSync();
    setIsAuthBusy(false);
    if (!res.success && res.error) {
      setActionMsg({ type: 'err', text: formatFriendlySyncError(res.error, isAr) });
    } else if (res.redirected) {
      setActionMsg({
        type: 'ok',
        text: isAr
          ? 'جاري التحويل لصفحة تسجيل الدخول بحساب Google...'
          : 'Redirecting to Google Sign-In...'
      });
    } else if (res.success) {
      setActionMsg({
        type: 'ok',
        text: isAr
          ? 'تم ربط حسابك وتفعيل المزامنة الفورية مع Firestore بنجاح'
          : 'Signed in & Firestore real-time sync active'
      });
    }
  };

  const handleContinueWithoutAccount = async () => {
    setIsAuthBusy(true);
    setActionMsg(null);
    const res = await continueWithoutGoogleAccount();
    setIsAuthBusy(false);
    if (!res.success && res.error) {
      setActionMsg({ type: 'err', text: formatFriendlySyncError(res.error, isAr) });
    } else if (res.success) {
      setActionMsg({
        type: 'ok',
        text: isAr
          ? 'تم تفعيل المزامنة التلقائية بدون حساب Google بنجاح'
          : 'Anonymous sync activated successfully'
      });
    }
  };

  const handleManualSync = async () => {
    setIsSyncBusy(true);
    setActionMsg(null);
    try {
      const res = await forceCloudSyncNow(
        isAr ? 'مزامنة يدوية من إدارة الأجهزة' : 'Manual sync'
      );
      if (res.success) {
        setActionMsg({
          type: 'ok',
          text: isAr ? 'تمت المزامنة الفورية ودمج البيانات مع السحابة' : 'Synced & merged successfully'
        });
      } else if (res.error) {
        setActionMsg({ type: 'err', text: formatFriendlySyncError(res.error, isAr) });
      }
    } finally {
      setIsSyncBusy(false);
    }
  };

  const handleCleanInactiveDevices = async () => {
    setIsCleaningDevices(true);
    setActionMsg(null);
    try {
      const res = await removeInactiveDevices();
      if (res.error) {
        setActionMsg({ type: 'err', text: formatFriendlySyncError(res.error, isAr) });
      } else {
        setActionMsg({
          type: 'ok',
          text:
            res.removedCount > 0
              ? isAr
                ? `تمت إزالة ${res.removedCount} أجهزة خاملة/قديمة من القائمة بنجاح`
                : `Removed ${res.removedCount} inactive devices`
              : isAr
              ? 'جميع الأجهزة المسجلة حالياً نشطة ولا توجد أجهزة خاملة'
              : 'All registered devices are currently active'
        });
      }
    } finally {
      setIsCleaningDevices(false);
    }
  };

  const handleCopyStoreLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedStoreUrl(true);
      setTimeout(() => setCopiedStoreUrl(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleSaveDeviceName = async () => {
    if (!draftDeviceName.trim()) return;
    await renameCurrentDevice(draftDeviceName.trim());
    setIsEditingName(false);
    setActionMsg({
      type: 'ok',
      text: isAr ? 'تم تحديث اسم هذا الجهاز على جميع الأجهزة' : 'Device name updated across all terminals'
    });
  };

  const handleCopyDeviceId = async () => {
    try {
      await navigator.clipboard.writeText(cloudSyncState.deviceId);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleAddEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaffEmail.trim()) return;
    const res = await addAllowedSyncEmail(newStaffEmail.trim());
    if (res.success) {
      setNewStaffEmail('');
      setActionMsg({
        type: 'ok',
        text: isAr ? 'تمت إضافة البريد الإلكتروني لقائمة الأجهزة المصرح لها' : 'Authorized email added'
      });
    } else if (res.error) {
      setActionMsg({ type: 'err', text: res.error });
    }
  };

  return (
    <section
      id="connected-devices"
      className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5 max-w-4xl"
    >
      {/* Top Header & Live Connection Pill */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                isConnectedAndSynced
                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                  : 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
              }`}
            >
              {isConnectedAndSynced ? <Wifi className="w-5 h-5" /> : <WifiOff className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="font-black text-base text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                <span>{isAr ? 'إدارة الأجهزة المتصلة والمزامنة الفورية' : 'Connected Devices & Real-time Sync'}</span>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  {FIRESTORE_COLLECTION}/{cloudSyncState.storeDocId}
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isAr
                  ? 'التطبيق يعمل 100% محلياً من الهاتف (IndexedDB / localStorage) أولاً، وFirestore اختياري للنسخ الاحتياطي أو المزامنة بين الأجهزة.'
                  : '100% Offline-First local persistence (IndexedDB / localStorage); Firestore cloud sync is optional.'}
              </p>
            </div>
          </div>
        </div>

        {/* Exact live status indicator */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className={`px-3.5 py-2 rounded-2xl border text-xs font-black flex items-center gap-2 shadow-2xs ${
              !cloudSyncEnabled
                ? 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                : isConnectedAndSynced
                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                : 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300'
            }`}
          >
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                !cloudSyncEnabled
                  ? 'bg-slate-400'
                  : isConnectedAndSynced
                  ? 'bg-emerald-500'
                  : 'bg-amber-500'
              }`}
            />
            <span>{statusHeadline}</span>
          </div>

          {cloudSyncState.isSignedIn ? (
            <>
              <button
                type="button"
                disabled={!isOnline || isSyncBusy}
                onClick={() => void handleManualSync()}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-2xs"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncBusy ? 'animate-spin' : ''}`} />
                <span>
                  {cloudSyncEnabled
                    ? isAr
                      ? 'مزامنة الآن'
                      : 'Sync Now'
                    : isAr
                    ? 'رفع نسخة للسحابة الآن'
                    : 'Backup to Cloud Now'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => void signOutCloudSync()}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5 text-rose-500" />
                <span>{isAr ? 'خروج' : 'Sign Out'}</span>
              </button>
            </>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!isOnline || isAuthBusy}
                onClick={() => void handleSignIn()}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1.5 transition-colors shadow-sm"
              >
                <LogIn className="w-4 h-4" />
                <span>
                  {isAuthBusy
                    ? isAr
                      ? 'جاري الربط...'
                      : 'Connecting...'
                    : isAr
                    ? 'ربط حساب Google (Redirect)'
                    : 'Sign In with Google'}
                </span>
              </button>
              <button
                type="button"
                disabled={!isOnline || isAuthBusy}
                onClick={() => void handleContinueWithoutAccount()}
                className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 text-slate-800 dark:text-slate-100 text-xs font-black flex items-center gap-1.5 transition-colors"
              >
                <UserCheck className="w-4 h-4 text-emerald-600" />
                <span>{isAr ? 'متابعة بدون حساب' : 'Continue without account'}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Offline-First & Optional Cloud Backup Toggle */}
      <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/60 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5 max-w-2xl">
          <div className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-2">
            <span>
              {isAr
                ? 'المزامنة السحابية التلقائية (نسخة احتياطية اختيارية في Firestore)'
                : 'Automatic Cloud Sync (Optional Firestore Backup)'}
            </span>
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                cloudSyncEnabled
                  ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              {cloudSyncEnabled ? 'ON' : 'OFF'}
            </span>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">
            {isAr
              ? 'جميع المنتجات والمبيعات والزبناء تُحفظ فوراً على الهاتف (IndexedDB + localStorage) وتُقرأ منه أولاً حتى بدون إنترنت. فعّل هذا الخيار فقط إذا أردت النسخ الاحتياطي السحابي أو الربط بين عدة أجهزة.'
              : 'All data saves locally first on device storage. Enable only if you want cloud backup or multi-device sync.'}
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={cloudSyncEnabled}
          onClick={() => setCloudSyncEnabled(!cloudSyncEnabled)}
          className={`px-4 py-2 rounded-xl text-xs font-black transition-colors shrink-0 border ${
            cloudSyncEnabled
              ? 'bg-emerald-600 hover:bg-emerald-700 border-emerald-500 text-white'
              : 'bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100'
          }`}
        >
          {cloudSyncEnabled
            ? isAr
              ? 'مفعّلة (ON) — اضغط للإيقاف'
              : 'Enabled (ON) — Turn OFF'
            : isAr
            ? 'متوقفة (OFF) — وضع محلي 100%'
            : 'Disabled (OFF) — 100% Local'}
        </button>
      </div>

      {/* Connection Diagnostics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
        <div
          className={`px-3 py-2 rounded-xl border flex items-center justify-between font-bold ${
            isOnline
              ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300'
              : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-300'
          }`}
        >
          <span>{isAr ? '1. اتصال الإنترنت' : '1. Internet'}</span>
          <span>{isOnline ? (isAr ? 'متصل' : 'Online') : isAr ? 'منقطع' : 'Offline'}</span>
        </div>

        <div
          className={`px-3 py-2 rounded-xl border flex items-center justify-between font-bold ${
            cloudSyncState.isSignedIn
              ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300'
              : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-300'
          }`}
        >
          <span>{isAr ? '2. الحساب المتصل' : '2. Account'}</span>
          <span
            className="truncate max-w-[180px]"
            title={`${connectedAccountLabel} · authDomain: ${authDomainInfo.authDomain}`}
          >
            {cloudSyncState.isSignedIn
              ? `${connectedAccountLabel}`
              : isAr
              ? 'غير متصل بحساب Google'
              : 'Not connected'}
          </span>
        </div>

        <div
          className={`px-3 py-2 rounded-xl border flex items-center justify-between font-bold ${
            isConnectedAndSynced
              ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300'
              : hasSyncError
              ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300'
              : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
          }`}
        >
          <span>{isAr ? '3. حالة المزامنة' : '3. Cloud Sync'}</span>
          <span
            className="truncate max-w-[180px]"
            title={hasSyncError ? formatFriendlySyncError(cloudSyncState.lastError, isAr) : ''}
          >
            {cloudSyncState.status === 'syncing'
              ? isAr
                ? 'جاري الرفع...'
                : 'Syncing...'
              : isConnectedAndSynced
              ? isAr
                ? 'متزامن لحظياً'
                : 'Live'
              : hasSyncError
              ? formatFriendlySyncError(cloudSyncState.lastError, isAr) ||
                (isAr ? 'خطأ غير معروف في المزامنة' : 'Unknown sync error')
              : isAr
              ? 'في الانتظار'
              : 'Standby'}
          </span>
        </div>
      </div>

      {/* Firebase Authorized Domain Status */}
      <div className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-bold text-slate-600 dark:text-slate-300">
          {isAr ? 'نطاق المصادقة المعتمد (Authorized domain):' : 'Firebase Auth Domain:'}
        </span>
        <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400" dir="ltr">
          {authDomainInfo.authDomain}
        </span>
      </div>

      {/* Firestore Snapshot Budget Card */}
      {cloudUsage && (
        <div className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 space-y-1.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-emerald-600" />
              <span>{isAr ? 'سعة مستند Firestore السحابي' : 'Firestore Snapshot Budget'}</span>
            </span>
            <span className="font-mono font-black text-[11px] tabular-nums text-slate-800 dark:text-slate-100" dir="ltr">
              {formatCompactBytes(cloudUsage.compactBytes)} / {formatCompactBytes(cloudUsage.maxBytes)} ({cloudUsage.usagePercent}%)
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                cloudUsage.usagePercent >= 85
                  ? 'bg-rose-500'
                  : cloudUsage.usagePercent >= 65
                  ? 'bg-amber-500'
                  : 'bg-emerald-500'
              }`}
              style={{ width: `${Math.max(4, cloudUsage.usagePercent)}%` }}
            />
          </div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400">
            {isAr
              ? 'محمي تلقائياً بضغط الصور وحفظ الأرشيف محلياً قبل المزامنة'
              : 'Auto-compacted before cloud sync to stay well under 1 MiB ceiling'}
          </div>
        </div>
      )}

      {/* Supabase Monthly Egress Guard Card */}
      {supabaseUsage && (
        <div className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-blue-600" />
              <span>{isAr ? 'سعة Supabase الشهرية Egress (تقريبية)' : 'Supabase Monthly Egress (Approx)'}</span>
            </span>
            <div className="flex items-center gap-2">
              <span className="font-mono font-black text-[11px] tabular-nums text-slate-800 dark:text-slate-100" dir="ltr">
                {supabaseUsage.usedFormatted} / {supabaseUsage.limitGB}.00 GB ({supabaseUsage.percent}%)
              </span>
              <button
                type="button"
                onClick={() => setIsCalibratingSupabase(!isCalibratingSupabase)}
                className="px-2 py-0.5 rounded-lg bg-blue-100 hover:bg-blue-200 dark:bg-blue-950/60 dark:hover:bg-blue-900 text-blue-800 dark:text-blue-200 text-[10px] font-black"
              >
                {isAr ? 'صحح الرقم' : 'Calibrate'}
              </button>
            </div>
          </div>

          <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                supabaseUsage.statusColor === 'rose'
                  ? 'bg-rose-500'
                  : supabaseUsage.statusColor === 'amber'
                  ? 'bg-amber-500'
                  : 'bg-emerald-500'
              }`}
              style={{ width: `${Math.max(4, supabaseUsage.percent)}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400">
            <span>
              {isAr
                ? `باقي ${supabaseUsage.daysRemaining} يوم حتى تصفير العداد في 6 من الشهر القادم`
                : `${supabaseUsage.daysRemaining} days remaining until cycle reset on the 6th`}
            </span>
            <span className="font-mono">
              {isAr
                ? `آخر عملية نشرت كلفت: ${supabaseUsage.lastOperationFormatted}`
                : `Last operation cost: ${supabaseUsage.lastOperationFormatted}`}
            </span>
          </div>

          {isCalibratingSupabase && (
            <div className="pt-2 flex items-center gap-2 border-t border-slate-200 dark:border-slate-700/80">
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                {isAr ? 'أدخل الاستهلاك الحالي بـ GB (مثال 2.4):' : 'Enter current GB (e.g. 2.4):'}
              </span>
              <input
                type="number"
                step="0.01"
                min="0"
                max="10"
                value={calibrateInput}
                onChange={(e) => setCalibrateInput(e.target.value)}
                placeholder="2.4"
                className="w-20 px-2 py-1 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={() => {
                  const val = parseFloat(calibrateInput);
                  if (!Number.isNaN(val)) {
                    calibrateSupabaseUsageBytes(val);
                    setSupabaseUsage(getSupabaseUsageSummary());
                    setIsCalibratingSupabase(false);
                    setCalibrateInput('');
                    setActionMsg({
                      type: 'ok',
                      text: isAr ? 'تم تصحيح عداد سعة Supabase بنجاح' : 'Supabase usage calibrated successfully'
                    });
                  }
                }}
                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
              >
                {isAr ? 'حفظ' : 'Save'}
              </button>
              <button
                type="button"
                onClick={() => setIsCalibratingSupabase(false)}
                className="px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Cloudflare Worker (souk-publish) & D1 Usage Guard Card */}
      {cloudflareUsage && (
        <div className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-orange-500" />
              <span>{isAr ? 'عداد استهلاك Cloudflare Worker و D1' : 'Cloudflare Worker & D1 Usage'}</span>
            </span>
            <span className="font-mono font-black text-[11px] tabular-nums text-slate-800 dark:text-slate-100" dir="ltr">
              D1 {cloudflareUsage.writesToday}/{cloudflareUsage.dailyWriteLimit.toLocaleString('en-US')} ({cloudflareUsage.dailyPercent}%)
            </span>
          </div>

          <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                cloudflareUsage.statusColor === 'rose'
                  ? 'bg-rose-500'
                  : cloudflareUsage.statusColor === 'amber'
                  ? 'bg-amber-500'
                  : 'bg-emerald-500'
              }`}
              style={{ width: `${Math.max(4, cloudflareUsage.dailyPercent)}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400">
            <span>
              {isAr
                ? `قراءة D1 اليوم: ${cloudflareUsage.readsToday.toLocaleString('en-US')} · طلبات Worker اليوم: ${cloudflareUsage.requestsToday} · انتظار: ${cloudflareUsage.pendingCount}`
                : `D1 reads today: ${cloudflareUsage.readsToday.toLocaleString('en-US')} · Worker reqs today: ${cloudflareUsage.requestsToday} · Pending: ${cloudflareUsage.pendingCount}`}
            </span>
            <span className="font-mono">
              {isAr
                ? `حجم منقول بالشهر: ${formatCompactBytes(cloudflareUsage.bytesTransferredMonth)}`
                : `Monthly transfer: ${formatCompactBytes(cloudflareUsage.bytesTransferredMonth)}`}
            </span>
          </div>
        </div>
      )}

      {/* Capacitor Internal Filesystem Images Card */}
      {apkImageStats && (
        <div className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-emerald-600" />
              <span>{isAr ? 'صور المنتجات في ذاكرة التطبيق الداخلية (APK)' : 'App Internal Storage Images (APK)'}</span>
            </span>
            <span className="font-mono font-black text-[11px] tabular-nums text-slate-800 dark:text-slate-100" dir="ltr">
              {apkImageStats.count} {isAr ? 'صورة' : 'images'} · {apkImageStats.formattedSize}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] text-slate-500 dark:text-slate-400">
              {isAr
                ? 'محفوظة بأمان في Directory.Data (لا تُمحى بمسح كاش المتصفح)'
                : 'Secured in Directory.Data (survives browser cache clearing)'}
            </span>
            <button
              type="button"
              disabled={!isOnline || isDownloadingAllImages}
              onClick={async () => {
                setIsDownloadingAllImages(true);
                setActionMsg(null);
                try {
                  const res = await downloadAllImagesOffline(products || []);
                  const updatedStats = await getAppImageFilesystemStats();
                  setApkImageStats(updatedStats);
                  setActionMsg({
                    type: 'ok',
                    text: isAr
                      ? `تم تحميل ${res.successCount} من ${res.totalCount} صورة أوفلاين بنجاح`
                      : `Successfully downloaded ${res.successCount} of ${res.totalCount} images offline`
                  });
                } finally {
                  setIsDownloadingAllImages(false);
                }
              }}
              className="px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black text-[11px] flex items-center gap-1"
            >
              <RefreshCw className={`w-3 h-3 ${isDownloadingAllImages ? 'animate-spin' : ''}`} />
              <span>{isAr ? 'تحميل كل التصاور أوفلاين' : 'Download All Images Offline'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Local IndexedDB + OCR Archive Card */}
      {idbStats && (
        <div className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 space-y-1.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-slate-700 dark:text-slate-200">
              {isAr ? 'التخزين المحلي (IndexedDB + صور OCR)' : 'Local IndexedDB + OCR Archive'}
            </span>
            <span className="font-mono font-black text-[11px] tabular-nums text-slate-800 dark:text-slate-100" dir="ltr">
              {idbStats.usageMB} MB · {idbStats.ocrCount} {isAr ? 'فاتورة' : 'scans'} ({formatCompactBytes(idbStats.ocrTotalBytes)})
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] text-slate-500 dark:text-slate-400">
              {isAr
                ? `السعة المتاحة بالمتصفح: ${idbStats.quotaMB} MB`
                : `Browser quota: ${idbStats.quotaMB} MB`}
            </span>
            {idbStats.ocrCount > 10 && (
              <button
                type="button"
                disabled={isPruningScans}
                onClick={async () => {
                  setIsPruningScans(true);
                  try {
                    await pruneOldCompressedOcrScans(10);
                    await refreshStorageHealth();
                    setActionMsg({
                      type: 'ok',
                      text: isAr
                        ? 'تم الاحتفاظ بآخر 10 صور مضغوطة للفواتير وتنظيف القديم بنجاح'
                        : 'Kept latest 10 compressed scans and cleared older copies'
                    });
                  } finally {
                    setIsPruningScans(false);
                  }
                }}
                className="px-2 py-0.5 rounded-lg bg-amber-100 hover:bg-amber-200 dark:bg-amber-950/60 dark:hover:bg-amber-900 text-amber-800 dark:text-amber-200 text-[10px] font-black"
              >
                {isAr ? 'تنظيف الأرشيف القديم (>10)' : 'Keep Latest 10'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Monthly Cloud Archives Card (Subcollection /archives/month_YYYY_MM) */}
      <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Archive className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>{isAr ? 'الأرشيف السحابي الشهري (تخفيف ضغط Firestore)' : 'Monthly Cloud Archives'}</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {isAr
                ? 'نقل مبيعات ومصاريف وفواتير الأشهر الماضية لمجموعات شهرية مستقلة للحفاظ على سرعة المزامنة واستعادتها عند الحاجة.'
                : 'Archive past months into dedicated subcollections to keep live Firestore sync fast and restore any month anytime.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {cloudSyncState.isOwner && archivableMonths.length > 0 && (
              <button
                type="button"
                disabled={!isOnline || !cloudSyncState.isSignedIn || isArchivingCloud}
                onClick={async () => {
                  setIsArchivingCloud(true);
                  setActionMsg(null);
                  try {
                    const res = await archiveOlderMonthsToCloud();
                    await refreshStorageHealth();
                    if (res.error) {
                      setActionMsg({ type: 'err', text: res.error });
                    } else {
                      setActionMsg({
                        type: 'ok',
                        text: isAr
                          ? `تمت أرشفة ${res.archivedCount} شهر سحابياً وتقليص حجم المستند المباشر بنجاح.`
                          : `Archived ${res.archivedCount} month(s) to cloud subcollection.`
                      });
                      const listRes = await fetchCloudMonthlyArchivesList();
                      setCloudArchives(listRes);
                    }
                  } finally {
                    setIsArchivingCloud(false);
                  }
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 dark:bg-emerald-600 dark:hover:bg-emerald-700 disabled:opacity-50 text-white font-black text-[11px] flex items-center gap-1.5"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>
                  {isArchivingCloud
                    ? isAr
                      ? 'جاري الأرشفة...'
                      : 'Archiving...'
                    : isAr
                    ? `أرشفة الأشهر السابقة (${archivableMonths.length})`
                    : `Archive Past Months (${archivableMonths.length})`}
                </span>
              </button>
            )}
            <button
              type="button"
              disabled={!isOnline || !cloudSyncState.isSignedIn || isLoadingArchives}
              onClick={async () => {
                setIsLoadingArchives(true);
                setActionMsg(null);
                try {
                  const archives = await fetchCloudMonthlyArchivesList();
                  setCloudArchives(archives);
                  if (archives.length === 0) {
                    setActionMsg({
                      type: 'ok',
                      text: isAr ? 'لا توجد أشهر مؤرشفة سحابياً بعد.' : 'No cloud monthly archives found yet.'
                    });
                  }
                } catch (err) {
                  setActionMsg({
                    type: 'err',
                    text: err instanceof Error ? err.message : (isAr ? 'تعذر جلب الأرشيف' : 'Failed to load archives')
                  });
                } finally {
                  setIsLoadingArchives(false);
                }
              }}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 disabled:opacity-50 text-slate-700 dark:text-slate-200 font-bold text-[11px] flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingArchives ? 'animate-spin' : ''}`} />
              <span>{isAr ? 'جلب الأرشيف السحابي' : 'Load Cloud Archives'}</span>
            </button>
          </div>
        </div>

        {archivableMonths.length > 0 && (
          <div className="flex flex-wrap gap-1.5 text-[10px]">
            <span className="font-bold text-slate-600 dark:text-slate-300 self-center">
              {isAr ? 'أشهر قديمة جاهزة للأرشفة:' : 'Ready to archive:'}
            </span>
            {archivableMonths.slice(0, 6).map((m) => (
              <span
                key={m.monthKey}
                className="px-2 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-slate-700 dark:text-slate-300"
              >
                {m.monthKey} ({m.ordersCount + m.expensesCount + m.invoicesCount + m.shiftsCount})
              </span>
            ))}
          </div>
        )}

        {cloudArchives.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            {cloudArchives.map((arch) => (
              <div
                key={arch.id}
                className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-mono font-black text-slate-900 dark:text-white">
                    {arch.monthKey}
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono tabular-nums">
                    {arch.ordersCount} {isAr ? 'طلب' : 'orders'} · {arch.totalRevenue.toFixed(0)} / {arch.totalExpenses.toFixed(0)}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={restoringMonthKey === arch.monthKey}
                  onClick={async () => {
                    setRestoringMonthKey(arch.monthKey);
                    setActionMsg(null);
                    try {
                      const res = await restoreMonthFromCloudArchive(arch.monthKey);
                      setActionMsg({
                        type: res.success ? 'ok' : 'err',
                        text: res.message
                      });
                    } finally {
                      setRestoringMonthKey(null);
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-bold text-[11px] flex items-center gap-1 shrink-0"
                >
                  <Download className="w-3 h-3" />
                  <span>
                    {restoringMonthKey === arch.monthKey
                      ? isAr
                        ? 'جاري الدمج...'
                        : 'Restoring...'
                      : isAr
                      ? 'استعادة ودمج'
                      : 'Restore'}
                  </span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Offline or Pending Sync Banner */}
      {(!isOnline || cloudSyncState.hasPendingLocalChanges) && (
        <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold">
            <Database className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              {!isOnline
                ? isAr
                  ? 'أنت تعمل الآن من النسخة الاحتياطية المحلية (localStorage + IndexedDB). ستتم المزامنة والدمج التلقائي فور عودة الإنترنت.'
                  : 'Operating from offline localStorage/IndexedDB fallback. Auto-sync will merge changes when internet returns.'
                : isAr
                ? 'توجد تعديلات محلية محفوظة أوفلاين جاهزة للدمج والرفع نحو Firestore.'
                : 'Offline local changes ready to merge & upload to Firestore.'}
            </span>
          </div>
          {isOnline && cloudSyncState.isSignedIn && (
            <button
              type="button"
              onClick={() => void handleManualSync()}
              className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-black text-[11px]"
            >
              {isAr ? 'رفع ومزامنة الآن' : 'Sync Pending'}
            </button>
          )}
        </div>
      )}

      {/* Auth / Error Feedback Banner */}
      {(cloudSyncState.googleRedirectFailed || cloudSyncState.lastError || actionMsg) && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-bold flex flex-wrap items-center justify-between gap-3 ${
            cloudSyncState.googleRedirectFailed || cloudSyncState.lastError || actionMsg?.type === 'err'
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          <div className="flex items-start gap-2 flex-1 min-w-[200px]">
            {(cloudSyncState.googleRedirectFailed || cloudSyncState.lastError || actionMsg?.type === 'err') && (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>
              {cloudSyncState.googleRedirectError
                ? formatFriendlySyncError(cloudSyncState.googleRedirectError, isAr)
                : cloudSyncState.lastError
                ? formatFriendlySyncError(cloudSyncState.lastError, isAr)
                : actionMsg?.text}
            </span>
          </div>
          {(cloudSyncState.googleRedirectFailed || cloudSyncState.lastError || actionMsg?.type === 'err') && isOnline && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {!cloudSyncState.isSignedIn && (
                <button
                  type="button"
                  disabled={isAuthBusy}
                  onClick={() => void handleContinueWithoutAccount()}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black"
                >
                  {isAr ? 'متابعة بدون حساب' : 'Continue without account'}
                </button>
              )}
              {cloudSyncState.isSignedIn && (
                <button
                  type="button"
                  disabled={isSyncBusy}
                  onClick={() => void handleManualSync()}
                  className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black"
                >
                  {isAr ? 'إعادة المحاولة' : 'Retry Sync'}
                </button>
              )}
              <button
                type="button"
                disabled={isAuthBusy}
                onClick={() => void handleSignIn()}
                className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 text-[11px] font-black"
              >
                {isAr ? 'إعادة الدخول بـ Google' : 'Try Google Again'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70">
          <div className="text-[11px] text-slate-500 font-semibold">
            {isAr ? 'الأجهزة النشطة الآن' : 'Active Synced Devices'}
          </div>
          <div className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
            {cloudSyncState.activeDevicesCount}
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70">
          <div className="text-[11px] text-slate-500 font-semibold">
            {isAr ? 'إجمالي الأجهزة المسجلة' : 'Registered Devices'}
          </div>
          <div className="text-xl font-black text-slate-900 dark:text-white mt-0.5 tabular-nums">
            {cloudSyncState.devices.length}
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70">
          <div className="text-[11px] text-slate-500 font-semibold">
            {isAr ? 'آخر تحديث مشترك' : 'Last Store Update'}
          </div>
          <div className="text-xs font-extrabold text-slate-900 dark:text-white mt-1.5">
            {cloudSyncState.lastUpdated
              ? formatRelativeTime(cloudSyncState.lastUpdated, nowMs, isAr)
              : isAr
              ? 'بانتظار المزامنة'
              : 'Pending'}
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70">
          <div className="text-[11px] text-slate-500 font-semibold">
            {isAr ? 'آخر تعديل بواسطة' : 'Last Updated By'}
          </div>
          <div className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-1.5 truncate" title={cloudSyncState.updatedBy || ''}>
            {cloudSyncState.updatedBy || (isAr ? 'محلي' : 'Local')}
          </div>
        </div>
      </div>

      {/* Store Workspace Isolation Card (عزل بيانات كل تاجر أو الانضمام لمتجر زميل) */}
      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>
                {isAr
                  ? 'مساحة المتجر السحابية المعزولة (Store Workspace ID)'
                  : 'Isolated Store Cloud Workspace'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {isAr
                ? 'كل حساب تاجر يحصل تلقائياً على مساحة مستقلة (store_<uid>). شارك هذا المعرف مع أجهزتك الأخرى أو انضم لمعرف متجر زميل.'
                : 'Each merchant account gets an isolated store_<uid> workspace. Share this ID across your terminals or join a colleague store.'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <code className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-mono font-bold text-slate-800 dark:text-slate-200">
              {cloudSyncState.storeDocId}
            </code>
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(cloudSyncState.storeDocId);
                  setCopiedStoreId(true);
                  setTimeout(() => setCopiedStoreId(false), 1800);
                } catch {
                  // ignore
                }
              }}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1"
            >
              {copiedStoreId ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedStoreId ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <input
            type="text"
            value={joinStoreInput}
            onChange={(e) => setJoinStoreInput(e.target.value)}
            placeholder={isAr ? 'أدخل معرف متجر للانضمام (مثال: store_abc123...)' : 'Enter store ID to join (e.g. store_abc123)'}
            className="flex-1 min-w-[200px] px-3 py-1.5 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
            dir="ltr"
          />
          <button
            type="button"
            onClick={() => {
              const res = joinCloudStore(joinStoreInput.trim());
              setActionMsg({ type: res.success ? 'ok' : 'err', text: res.message });
              if (res.success) setJoinStoreInput('');
            }}
            className="px-3.5 py-1.5 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-700 text-white text-xs font-bold whitespace-nowrap transition-colors"
          >
            {isAr ? 'انضمام لمتجر زميل' : 'Join Store'}
          </button>
          {cloudSyncState.customStoreDocId && (
            <button
              type="button"
              onClick={() => {
                usePersonalCloudStore();
                setActionMsg({
                  type: 'ok',
                  text: isAr
                    ? 'تمت العودة إلى مساحة متجرك الشخصي المستقل بنجاح'
                    : 'Switched back to your personal store workspace'
                });
              }}
              className="px-3.5 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-300 text-xs font-bold whitespace-nowrap"
            >
              {isAr ? 'العودة لمتجري المستقل' : 'Back to My Store'}
            </button>
          )}
        </div>
      </div>

      {/* Current Terminal Identity Card */}
      <div className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-900/60 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-black">
              {isAr ? 'هذا الجهاز' : 'THIS DEVICE'}
            </span>
            {isEditingName ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={draftDeviceName}
                  onChange={(e) => setDraftDeviceName(e.target.value)}
                  className="px-2.5 py-1 text-xs font-bold rounded-lg bg-white dark:bg-slate-900 border border-emerald-400 text-slate-900 dark:text-white"
                  placeholder={isAr ? 'مثال: كاشير 1 - الباب' : 'Terminal name'}
                />
                <button
                  type="button"
                  onClick={() => void handleSaveDeviceName()}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold"
                >
                  {isAr ? 'حفظ' : 'Save'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraftDeviceName(cloudSyncState.deviceName);
                    setIsEditingName(false);
                  }}
                  className="px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-[11px] font-bold"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-black text-slate-900 dark:text-white">
                  {cloudSyncState.deviceName}
                </span>
                <button
                  type="button"
                  onClick={() => setIsEditingName(true)}
                  className="p-1 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-white dark:hover:bg-slate-800"
                  title={isAr ? 'تعديل اسم الجهاز' : 'Rename Device'}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 dark:text-slate-400">
            <span className="font-mono bg-white dark:bg-slate-900 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
              ID: {cloudSyncState.deviceId}
            </span>
            <button
              type="button"
              onClick={() => void handleCopyDeviceId()}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              {copiedId ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              <span>{copiedId ? (isAr ? 'تم النسخ' : 'Copied') : (isAr ? 'نسخ المعرف' : 'Copy ID')}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopyStoreLink()}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50"
            >
              {copiedStoreUrl ? <Check className="w-3 h-3" /> : <Link2 className="w-3 h-3" />}
              <span>
                {copiedStoreUrl
                  ? isAr
                    ? 'تم نسخ رابط الربط'
                    : 'Link Copied'
                  : isAr
                  ? 'نسخ رابط فتح المتجر على جهاز آخر'
                  : 'Copy Join Link'}
              </span>
            </button>
            <span className="font-bold text-slate-700 dark:text-slate-300">
              · {connectedAccountLabel}
            </span>
          </div>
        </div>
      </div>

      {/* Real-time Connected Devices Table / List */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
            <Activity className="w-4 h-4 text-emerald-600" />
            <span>
              {isAr
                ? `قائمة الأجهزة المتزامنة مع Firestore (${cloudSyncState.devices.length})`
                : `Firestore Synced Devices (${cloudSyncState.devices.length})`}
            </span>
          </h4>
          <div className="flex items-center gap-2">
            {cloudSyncState.isOwner &&
              cloudSyncState.devices.some(
                (d) =>
                  d.deviceId !== cloudSyncState.deviceId &&
                  (d.online === false || nowMs - (d.lastUpdatedMs || 0) >= DEVICE_ACTIVE_WINDOW_MS)
              ) && (
                <button
                  type="button"
                  disabled={isCleaningDevices}
                  onClick={() => void handleCleanInactiveDevices()}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/40 text-slate-600 hover:text-rose-600 dark:text-slate-300 text-[11px] font-bold transition-colors"
                >
                  {isCleaningDevices
                    ? isAr
                      ? 'جاري التنظيف...'
                      : 'Cleaning...'
                    : isAr
                    ? 'تنظيف الأجهزة الخاملة'
                    : 'Remove Inactive'}
                </button>
              )}
            <span className="text-[11px] text-slate-500">
              {isAr ? 'يتم تحديث القائمة تلقائياً في نفس الثانية' : 'Auto-updated live via onSnapshot'}
            </span>
          </div>
        </div>

        {!cloudSyncState.isSignedIn ? (
          <div className="p-6 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/30 text-center space-y-2">
            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
              {isAr
                ? 'قم بربط حساب Google على هذا الجهاز وعلى باقي الأجهزة (بنفس البريد أو عبر قائمة المصرح لهم) لعرض ومزامنة جميع الأجهزة فوراً.'
                : 'Sign in with Google on this terminal and other POS devices to view & sync all connected devices in real time.'}
            </p>
            {isCapacitorNativeOrWebView() && (
              <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                {isAr
                  ? 'ملاحظة APK: جميع المبيعات والكريدي تُحفظ تلقائياً في ذاكرة الهاتف الدائمة (IndexedDB). إذا رفضت Google تسجيل الدخول داخل WebView، افتح التطبيق عبر متصفح Chrome أو TWA للمزامنة السحابية.'
                  : 'APK Note: All sales and credit records are persisted locally on your phone (IndexedDB). If Google blocks WebView OAuth, use Chrome PWA / TWA for cloud sync.'}
              </p>
            )}
          </div>
        ) : cloudSyncState.devices.length === 0 ? (
          <div className="p-6 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/30 text-center text-xs text-slate-500">
            {isAr
              ? 'جاري تسجيل هذا الجهاز ومزامنة البيانات مع السحابة...'
              : 'Registering this device and fetching connected terminals...'}
          </div>
        ) : (
          <div className="space-y-2">
            {cloudSyncState.devices.map((dev) => {
              const isMe = dev.deviceId === cloudSyncState.deviceId;
              const ageMs = nowMs - (dev.lastUpdatedMs || 0);
              const isWithinWindow = dev.online && (isMe || ageMs < DEVICE_ACTIVE_WINDOW_MS);
              const isFresh = dev.online && (isMe || ageMs < 120_000);
              const MobileOrDesktopIcon = isMobileAgent(dev.userAgent) ? Smartphone : Laptop;

              return (
                <div
                  key={dev.deviceId}
                  className={`p-3.5 rounded-2xl border transition-colors flex flex-wrap items-center justify-between gap-3 ${
                    isMe
                      ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
                      : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/80'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        isWithinWindow
                          ? isFresh
                            ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400'
                            : 'bg-sky-100 dark:bg-sky-950 text-sky-600 dark:text-sky-400'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                      }`}
                    >
                      <MobileOrDesktopIcon className="w-5 h-5" />
                    </div>

                    <div className="min-w-0 space-y-1 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                          {dev.deviceName}
                        </span>
                        {isMe && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-black">
                            {isAr ? 'هذا الجهاز' : 'This Device'}
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold inline-flex items-center gap-1 ${
                            isWithinWindow
                              ? isFresh
                                ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300'
                                : 'bg-sky-100 dark:bg-sky-950/80 text-sky-700 dark:text-sky-300'
                              : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isWithinWindow
                                ? isFresh
                                  ? 'bg-emerald-500'
                                  : 'bg-sky-500'
                                : 'bg-slate-400'
                            }`}
                          />
                          {isWithinWindow
                            ? isFresh
                              ? isAr
                                ? 'متصل الآن'
                                : 'Active Now'
                              : isAr
                              ? 'متزامن'
                              : 'Synced'
                            : isAr
                            ? 'خامل / غير متصل'
                            : 'Offline / Idle'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <UserCheck className="w-3 h-3 text-slate-400" />
                          <span>{dev.cashierName}</span>
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">
                          {dev.userAgent}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">
                          #{dev.deviceId}
                        </span>
                      </div>

                      {/* Last Activity & Exact Sync Date */}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-[11px]">
                        <span className="inline-flex items-center gap-1 font-bold text-slate-800 dark:text-slate-200">
                          <Activity className="w-3 h-3 text-emerald-600 shrink-0" />
                          <span>{isAr ? 'آخر نشاط:' : 'Last activity:'}</span>
                          <span className="text-emerald-700 dark:text-emerald-400">
                            {dev.lastActivity}
                          </span>
                        </span>

                        <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                          <Clock className="w-3 h-3 shrink-0" />
                          <span>{isAr ? 'تاريخ المزامنة:' : 'Sync date:'}</span>
                          <span className="font-mono font-semibold text-slate-700 dark:text-slate-300" dir="ltr">
                            {formatSyncDateTime(dev.lastSyncAt, isAr)}
                          </span>
                          <span className="text-[10px] font-bold text-slate-400">
                            ({formatRelativeTime(dev.lastUpdatedMs, nowMs, isAr)})
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Owner can remove stale devices */}
                  {cloudSyncState.isOwner && !isMe && (
                    <div className="shrink-0">
                      {confirmRemoveId === dev.deviceId ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              void removeConnectedDevice(dev.deviceId);
                              setConfirmRemoveId(null);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-black"
                          >
                            {isAr ? 'تأكيد الإزالة' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveId(null)}
                            className="px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-[11px] font-bold"
                          >
                            {isAr ? 'إلغاء' : 'Cancel'}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveId(dev.deviceId)}
                          className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                          title={isAr ? 'إزالة الجهاز من القائمة' : 'Remove Device'}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Multi-Staff Authorized Google Accounts (Owner Only) */}
      {cloudSyncState.isSignedIn && (
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                {isAr ? 'صلاحية ربط أجهزة إضافية بحسابات Google أخرى' : 'Authorized Staff Google Accounts'}
              </span>
            </div>
            {cloudSyncState.ownerEmail && (
              <span className="text-[11px] font-mono font-bold text-slate-500">
                {isAr ? 'مالك المتجر:' : 'Owner:'} {cloudSyncState.ownerEmail}
              </span>
            )}
          </div>

          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {isAr
              ? 'أي جهاز مسجل بنفس حساب المالك يتزامن تلقائياً (حتى 10 أجهزة أو أكثر). إذا أردت ربط جهاز كاشير ببريد Google مختلف، أضف بريده هنا:'
              : 'Any device using the owner account syncs automatically (10+ devices). Add extra cashier Google emails below if needed:'}
          </p>

          {cloudSyncState.isOwner && (
            <form onSubmit={(e) => void handleAddEmail(e)} className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Mail className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
                <input
                  type="email"
                  dir="ltr"
                  value={newStaffEmail}
                  onChange={(e) => setNewStaffEmail(e.target.value)}
                  placeholder="cashier@gmail.com"
                  className="w-full ps-9 pe-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isAr ? 'منح صلاحية المزامنة' : 'Authorize Email'}</span>
              </button>
            </form>
          )}

          {cloudSyncState.allowedEmails.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {cloudSyncState.allowedEmails.map((em) => (
                <div
                  key={em}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono"
                >
                  <span>{em}</span>
                  {cloudSyncState.isOwner && (
                    <button
                      type="button"
                      onClick={() => void removeAllowedSyncEmail(em)}
                      className="text-rose-500 hover:text-rose-700 font-black"
                      title={isAr ? 'سحب الصلاحية' : 'Revoke'}
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
