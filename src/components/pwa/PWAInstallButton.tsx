import React, { useEffect, useState } from 'react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import {
  Download,
  Share2,
  PlusSquare,
  Smartphone,
  CheckCircle,
  X,
  Copy,
  Check,
  MoreVertical,
  RefreshCw,
  RotateCcw
} from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { OFFICIAL_APP_URL, buildQrImageUrl } from '../../utils/remoteCatalog';
import {
  checkForPwaUpdateNow,
  forceRepairAndReloadPwa,
  getApkUpdateConfig,
  getAppBuildVersionLabel,
  normalizeGithubRepoSlug,
  PwaUpdateState,
  saveApkUpdateConfig,
  subscribePwaUpdateState
} from '../../utils/pwaUpdater';

interface PWAInstallButtonProps {
  variant?: 'navbar' | 'banner' | 'settings';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'navbar' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { language, settings } = usePos();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [pwaUpdateState, setPwaUpdateState] = useState<PwaUpdateState | null>(null);
  const [updateFeedback, setUpdateFeedback] = useState<string | null>(null);
  const [isForcingRepair, setIsForcingRepair] = useState(false);
  const [showApkConfig, setShowApkConfig] = useState(false);
  const [githubRepoInput, setGithubRepoInput] = useState(() => getApkUpdateConfig().githubRepo || '');
  const [directApkUrlInput, setDirectApkUrlInput] = useState(() => getApkUpdateConfig().apkDownloadUrl || '');
  const [apkConfigSaved, setApkConfigSaved] = useState(false);
  const isAr = language === 'ar';
  const isFr = language === 'fr';

  useEffect(() => {
    if (variant !== 'settings') return;
    return subscribePwaUpdateState(setPwaUpdateState);
  }, [variant]);

  const rawPublicUrl = settings.publicAppUrl?.trim() || '';
  const shareUrl =
    rawPublicUrl && !rawPublicUrl.includes('kadi-pos-r433')
      ? rawPublicUrl
      : OFFICIAL_APP_URL;
  const qrImageUrl = buildQrImageUrl(shareUrl, 300);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2200);
    } catch {
      // ignore clipboard errors in restricted frames
    }
  };

  const handleCheckUpdateNow = async () => {
    setUpdateFeedback(null);
    const res = await checkForPwaUpdateNow();
    if (res.status === 'updated') {
      setUpdateFeedback(
        pwaUpdateState?.isNativeApk
          ? isAr
            ? 'تم العثور على تحديث جديد لتطبيق APK! اضغط تحميل بالأسفل.'
            : 'New APK update found! Tap Download below.'
          : isAr
          ? 'تم العثور على نسخة جديدة، جاري التحديث...'
          : 'Update found, applying now...'
      );
    } else if (res.status === 'offline') {
      setUpdateFeedback(
        isAr ? 'لا يوجد اتصال بالإنترنت حالياً' : 'Offline — connect to check updates'
      );
    } else if (res.status === 'error') {
      setUpdateFeedback(
        isAr ? 'تعذر الاتصال بسيرفر التحديثات حالياً' : 'Could not reach update server'
      );
    } else {
      setUpdateFeedback(
        isAr ? 'التطبيق يعمل على أحدث نسخة متوفرة ✓' : 'You are running the latest version ✓'
      );
    }
  };

  const handleSaveApkConfig = () => {
    const normalizedRepo = normalizeGithubRepoSlug(githubRepoInput);
    saveApkUpdateConfig({
      githubRepo: normalizedRepo,
      apkDownloadUrl: directApkUrlInput.trim()
    });
    setGithubRepoInput(normalizedRepo);
    setApkConfigSaved(true);
    setTimeout(() => setApkConfigSaved(false), 2500);
  };

  const handleForceCacheRefresh = async () => {
    setIsForcingRepair(true);
    setUpdateFeedback(
      isAr ? 'جاري مسح كاش الواجهة وجلب أحدث نسخة...' : 'Refreshing app shell from server...'
    );
    await forceRepairAndReloadPwa();
  };

  // If already running inside standalone app, show active badge in navbar
  if (isInstalled && variant === 'navbar') {
    return (
      <div className="hidden xl:flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold border border-emerald-500/20">
        <CheckCircle className="w-3 h-3" />
        <span>{isAr ? 'مثبت' : 'Installed'}</span>
      </div>
    );
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (!ok) {
        setShowGuideModal(true);
      }
    } else {
      setShowGuideModal(true);
    }
  };

  const buttonText = isAr ? 'تثبيت بالهاتف' : isFr ? 'Installer' : 'Install App';
  const buildLabel = getAppBuildVersionLabel(isAr ? 'ar-MA' : isFr ? 'fr-FR' : 'en-US');
  const isChecking = pwaUpdateState?.status === 'checking' || pwaUpdateState?.status === 'updating';
  const hasNativeApkUpdate =
    Boolean(pwaUpdateState?.isNativeApk) && pwaUpdateState?.status === 'available';
  const resolvedApkLink = pwaUpdateState?.apkDownloadUrl || '';

  return (
    <>
      {variant === 'navbar' && (
        <button
          type="button"
          onClick={handleInstallClick}
          className="relative p-2 sm:px-2.5 sm:py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black shadow-2xs transition-all active:scale-95 shrink-0 flex items-center gap-1.5"
          title={isAr ? 'نشر وتنزيل التطبيق على الهاتف (Android / iPhone)' : 'Install App on Phone'}
        >
          <Smartphone className="w-4 h-4" />
          <span className="hidden xl:inline">{buttonText}</span>
        </button>
      )}

      {variant === 'settings' && (
        <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-md">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white">
                  {isAr ? 'نشر وتثبيت kadi pos على الهاتف (Android & iPhone)' : 'Install kadi pos as Native Mobile App'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {isAr
                    ? 'يعمل بكامل الشاشة وبدون إنترنت ويتحقق تلقائياً من التحديثات الجديدة'
                    : 'Works standalone, offline, and checks for updates automatically'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleInstallClick}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md transition-all active:scale-95 shrink-0 flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              <span>{isInstalled ? (isAr ? 'مشاركة / إعادة تثبيت' : 'Share / Reinstall') : buttonText}</span>
            </button>
          </div>

          {/* Native APK Update Available Card */}
          {hasNativeApkUpdate && (
            <div className="p-3 rounded-xl bg-emerald-600 text-white flex flex-wrap items-center justify-between gap-3 shadow-sm">
              <div className="text-xs space-y-0.5">
                <div className="font-black">
                  {isAr
                    ? `يتوفر تحديث جديد لتطبيق APK ${pwaUpdateState?.remoteVersion ? `(v${pwaUpdateState.remoteVersion})` : ''}`
                    : `New APK Update Available ${pwaUpdateState?.remoteVersion ? `(v${pwaUpdateState.remoteVersion})` : ''}`}
                </div>
                <div className="text-[11px] text-emerald-100">
                  {isAr
                    ? 'ثبّت التحديث فوق النسخة الحالية للاحتفاظ بجميع السلع والفواتير والكريدي.'
                    : 'Install over current app to keep all store products, sales, and credit.'}
                </div>
              </div>

              {resolvedApkLink ? (
                <a
                  href={resolvedApkLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-xl bg-white text-emerald-700 text-xs font-black hover:bg-emerald-50 transition-colors flex items-center gap-1.5 shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>{isAr ? 'تنزيل التحديث APK' : 'Download APK'}</span>
                </a>
              ) : (
                <a
                  href={pwaUpdateState?.webUpdateUrl || OFFICIAL_APP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-xl bg-white text-emerald-700 text-xs font-black hover:bg-emerald-50 transition-colors flex items-center gap-1.5 shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>{isAr ? 'فتح النسخة المحدثة' : 'Open Updated Web'}</span>
                </a>
              )}
            </div>
          )}

          {/* App Auto-Update & Safe Cache Refresh Bar */}
          <div className="pt-3 border-t border-emerald-200/70 dark:border-emerald-800/50 flex flex-wrap items-center justify-between gap-2">
            <div className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
              <div>
                <span className="font-bold">{isAr ? 'النسخة المثبتة: ' : 'Build: '}</span>
                <span dir="ltr" className="font-mono text-slate-700 dark:text-slate-200">
                  {buildLabel}
                </span>
              </div>
              {updateFeedback && (
                <div className="text-emerald-700 dark:text-emerald-300 font-bold">
                  {updateFeedback}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isChecking || isForcingRepair}
                onClick={() => void handleCheckUpdateNow()}
                className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold hover:bg-emerald-50 dark:hover:bg-emerald-950/60 transition-colors flex items-center gap-1.5 disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`} />
                <span>{isAr ? 'تحقق من التحديث الآن' : 'Check for Update'}</span>
              </button>

              {resolvedApkLink && (
                <a
                  href={resolvedApkLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تحميل آخر APK' : 'Latest APK'}</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => setShowApkConfig((v) => !v)}
                className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                {isAr ? 'مصدر تحديث APK' : 'APK Update Source'}
              </button>

              <button
                type="button"
                disabled={isForcingRepair}
                onClick={() => void handleForceCacheRefresh()}
                title={
                  isAr
                    ? 'يمسح كاش الواجهة فقط دون المساس ببيانات المبيعات أو السلع أو الكريدي'
                    : 'Clears app shell cache only without touching sales, products, or credit data'
                }
                className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-[11px] font-bold hover:bg-slate-800 dark:hover:bg-slate-700 transition-colors flex items-center gap-1.5 disabled:opacity-60"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${isForcingRepair ? 'animate-spin' : ''}`} />
                <span>{isAr ? 'تحديث إجباري (مسح كاش الواجهة)' : 'Force Refresh Shell'}</span>
              </button>
            </div>
          </div>

          {showApkConfig && (
            <div className="p-3 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-emerald-200 dark:border-emerald-800/60 space-y-2.5 text-[11px]">
              <div className="font-black text-slate-800 dark:text-slate-100">
                {isAr
                  ? 'ربط تحديثات تطبيق Android APK التلقائية (GitHub Releases أو رابط مباشر)'
                  : 'Connect Android APK Auto-Updates (GitHub Releases or Direct URL)'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">
                    {isAr ? 'مستودع GitHub (مثال: username/kadi-pos)' : 'GitHub Repo (e.g. username/kadi-pos)'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={githubRepoInput}
                    onChange={(e) => setGithubRepoInput(e.target.value)}
                    placeholder="username/kadi-pos"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono text-slate-800 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">
                    {isAr ? 'أو رابط تحميل APK مباشر (اختياري)' : 'Or Direct APK URL (optional)'}
                  </label>
                  <input
                    type="url"
                    dir="ltr"
                    value={directApkUrlInput}
                    onChange={(e) => setDirectApkUrlInput(e.target.value)}
                    placeholder="https://.../kadi-pos.apk"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono text-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] text-slate-500 dark:text-slate-400">
                  {isAr
                    ? 'يتم التحقق عبر kadi-pos.vercel.app/app-version.json وإصدارات GitHub بدون التأثير على العمل بدون إنترنت.'
                    : 'Checks kadi-pos.vercel.app/app-version.json & GitHub Releases while staying 100% offline-safe.'}
                </span>
                <button
                  type="button"
                  onClick={handleSaveApkConfig}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[11px] flex items-center gap-1"
                >
                  {apkConfigSaved ? <Check className="w-3.5 h-3.5" /> : null}
                  <span>{apkConfigSaved ? (isAr ? 'تم الحفظ!' : 'Saved!') : isAr ? 'حفظ الإعداد' : 'Save'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Installation & Phone Publishing Guide Modal */}
      {showGuideModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 my-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-600 flex items-center justify-center">
                  <Smartphone className="w-4 h-4" />
                </div>
                <h3 className="font-black text-slate-900 dark:text-white text-sm">
                  {isAr ? 'تثبيت وتشغيل التطبيق على الهاتف' : 'Install App on Your Phone'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-600 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Direct Chrome Install button if available */}
            {isInstallable && (
              <button
                type="button"
                onClick={async () => {
                  await install();
                  setShowGuideModal(false);
                }}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-md transition-all active:scale-95 flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>{isAr ? 'تثبيت فوري بضغطة واحدة' : 'Install Immediately (1-Tap)'}</span>
              </button>
            )}

            {/* Scannable Store QR Code Card */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col items-center text-center gap-2.5">
              <div className="p-2.5 bg-white rounded-2xl border border-slate-200 shadow-xs">
                <img
                  src={qrImageUrl}
                  alt="Kadi POS QR Code"
                  className="w-36 h-36 object-contain"
                />
              </div>
              <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                {isAr
                  ? 'امسح رمز QR بكاميرا الهاتف لفتح التطبيق فوراً'
                  : 'Scan this QR code with your phone camera to open the app'}
              </div>
            </div>

            {/* Step 1: Copy link to open directly on phone */}
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
              <div className="text-[11px] font-black text-slate-700 dark:text-slate-200">
                {isAr ? '1. رابط التطبيق الرسمي (أو أرسله عبر واتساب):' : '1. Official app link:'}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  dir="ltr"
                  className="flex-1 px-2.5 py-1.5 text-[11px] font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300"
                />
                <button
                  type="button"
                  onClick={() => void handleCopyUrl()}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-emerald-600 text-white text-[11px] font-bold flex items-center gap-1 shrink-0"
                >
                  {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedUrl ? (isAr ? 'تم النسخ!' : 'Copied!') : isAr ? 'نسخ الرابط' : 'Copy'}</span>
                </button>
              </div>
            </div>

            {/* Android & iPhone step-by-step instructions */}
            <div className="space-y-2.5 text-[11px] text-slate-600 dark:text-slate-300">
              <div className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/50 space-y-1.5">
                <div className="font-black text-emerald-800 dark:text-emerald-300">
                  {isAr ? '📱 لهواتف أندرويد (Google Chrome):' : '📱 Android (Chrome):'}
                </div>
                <ol className="list-decimal list-inside space-y-1 leading-relaxed">
                  <li>
                    {isAr ? 'اضغط على النقاط الثلاث ' : 'Tap the menu icon '}
                    <MoreVertical className="inline w-3.5 h-3.5 text-slate-700 dark:text-slate-200" />
                    {isAr ? ' في أعلى متصفح Chrome.' : ' in top-right Chrome.'}
                  </li>
                  <li>
                    {isAr ? 'اختر ' : 'Select '}
                    <strong className="text-emerald-700 dark:text-emerald-300">
                      {isAr ? '«تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»' : '«Install app» or «Add to Home screen»'}
                    </strong>
                    .
                  </li>
                </ol>
              </div>

              <div className="p-3 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/50 space-y-1.5">
                <div className="font-black text-blue-800 dark:text-blue-300">
                  {isAr ? '🍏 لهواتف آيفون وآيباد (Safari):' : '🍏 iPhone & iPad (Safari):'}
                </div>
                <ol className="list-decimal list-inside space-y-1 leading-relaxed">
                  <li>
                    {isAr ? 'اضغط على زر المشاركة ' : 'Tap the Share icon '}
                    <Share2 className="inline w-3.5 h-3.5 text-blue-600 mx-0.5" />
                    {isAr ? ' في أسفل متصفح Safari.' : ' in Safari toolbar.'}
                  </li>
                  <li>
                    {isAr ? 'اختر ' : 'Tap '}
                    <strong className="text-blue-700 dark:text-blue-300">
                      {isAr ? '«إضافة إلى الصفحة الرئيسية»' : '«Add to Home Screen»'}
                    </strong>
                    <PlusSquare className="inline w-3.5 h-3.5 text-blue-600 mx-0.5" />
                    {isAr ? ' ثم اضغط «إضافة».' : ' then «Add».'}
                  </li>
                </ol>
              </div>
            </div>

            {isIOS && (
              <p className="text-[10px] text-center text-slate-400">
                {isAr
                  ? 'سيعمل التطبيق بأيقونة خاصة على الشاشة الرئيسية وبدون إنترنت.'
                  : 'App will run full-screen from your Home Screen with offline support.'}
              </p>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-200 transition-colors"
            >
              {isAr ? 'إغلاق' : 'Close'}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
