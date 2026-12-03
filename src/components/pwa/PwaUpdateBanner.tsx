import React, { useEffect, useState } from 'react';
import { RefreshCw, X, CheckCircle2, Download, ExternalLink } from 'lucide-react';
import { usePos } from '../../context/PosContext';
import {
  applyPendingPwaUpdate,
  dismissPwaUpdateBanner,
  PwaUpdateState,
  subscribePwaUpdateState
} from '../../utils/pwaUpdater';

export const PwaUpdateBanner: React.FC = () => {
  const { language, currentTab } = usePos();
  const isAr = language === 'ar';
  const [state, setState] = useState<PwaUpdateState | null>(null);

  useEffect(() => {
    return subscribePwaUpdateState(setState);
  }, []);

  if (
    currentTab === 'pos' ||
    !state ||
    state.dismissed ||
    (state.status !== 'available' && state.status !== 'updating' && state.status !== 'updated')
  ) {
    return null;
  }

  const isNativeUpdate = state.isNativeApk && state.status === 'available';
  const hasDirectApkUrl = Boolean(state.apkDownloadUrl);
  const nativeActionUrl = hasDirectApkUrl ? state.apkDownloadUrl : state.webUpdateUrl;
  const versionBadge = state.remoteVersion ? `v${state.remoteVersion}` : '';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 start-4 z-[80] max-w-sm rounded-2xl bg-slate-900 dark:bg-slate-800 text-white border border-emerald-500/40 shadow-2xl p-3.5 flex items-center gap-3"
    >
      <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
        {state.status === 'updated' ? (
          <CheckCircle2 className="w-4 h-4" />
        ) : isNativeUpdate ? (
          <Download className="w-4 h-4" />
        ) : (
          <RefreshCw className={`w-4 h-4 ${state.status === 'updating' ? 'animate-spin' : ''}`} />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="text-xs font-black text-white flex items-center gap-1.5 flex-wrap">
          <span>
            {state.status === 'updated'
              ? isAr
                ? 'تم تحديث التطبيق بنجاح'
                : 'App updated'
              : state.status === 'updating'
              ? isAr
                ? 'جاري تطبيق التحديث...'
                : 'Applying update...'
              : isNativeUpdate
              ? isAr
                ? 'يتوفر تحديث جديد لتطبيق APK'
                : 'New APK update available'
              : isAr
              ? 'يتوفر تحديث جديد للتطبيق'
              : 'New version available'}
          </span>
          {versionBadge && isNativeUpdate && (
            <span
              dir="ltr"
              className="px-1.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 font-mono text-[10px]"
            >
              {versionBadge}
            </span>
          )}
        </div>
        <div className="text-[11px] text-slate-300 mt-0.5">
          {isNativeUpdate
            ? hasDirectApkUrl
              ? isAr
                ? 'نزّل التحديث وثبّته فوق التطبيق الحالي مع بقاء بياناتك محفوظة.'
                : 'Download and install over the current app without losing data.'
              : isAr
              ? 'تتوفر نسخة أحدث على الموقع الرسمي؛ أضف رابط GitHub في الإعدادات للتحميل المباشر.'
              : 'Newer version is live; set your GitHub APK repo in Settings for direct downloads.'
            : isAr
            ? 'اضغط لتفعيل أحدث نسخة دون التأثير على بياناتك.'
            : 'Tap to activate the latest version safely.'}
        </div>
      </div>

      {state.status === 'available' &&
        (isNativeUpdate ? (
          <a
            href={nativeActionUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black transition-colors shrink-0 flex items-center gap-1"
          >
            {hasDirectApkUrl ? (
              <>
                <Download className="w-3.5 h-3.5" />
                <span>{isAr ? 'تحميل APK' : 'Get APK'}</span>
              </>
            ) : (
              <>
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{isAr ? 'فتح التحديث' : 'Open'}</span>
              </>
            )}
          </a>
        ) : (
          <button
            type="button"
            onClick={() => void applyPendingPwaUpdate()}
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black transition-colors shrink-0"
          >
            {isAr ? 'تحديث' : 'Update'}
          </button>
        ))}

      <button
        type="button"
        onClick={dismissPwaUpdateBanner}
        aria-label={isAr ? 'إغلاق' : 'Close'}
        className="w-7 h-7 rounded-lg text-slate-400 hover:text-white flex items-center justify-center shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
