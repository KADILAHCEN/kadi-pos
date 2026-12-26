import React, { useEffect, useState } from 'react';
import { Facebook, Save, CheckCircle2, AlertTriangle, ExternalLink } from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { validateFacebookPageUrl } from '../../utils/facebookPublishUtils';

export const FacebookPageSettingsCard: React.FC = () => {
  const { settings, updateSettings, language } = usePos();
  const isAr = language === 'ar';

  const [urlDraft, setUrlDraft] = useState(settings.facebookPageUrl || '');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    setUrlDraft(settings.facebookPageUrl || '');
  }, [settings.facebookPageUrl]);

  const handleSave = () => {
    setSavedNotice(null);
    const check = validateFacebookPageUrl(urlDraft);
    if (!check.valid) {
      setErrorMsg(check.errorAr || 'رابط غير صالح');
      return;
    }
    setErrorMsg(null);
    updateSettings({ facebookPageUrl: check.normalized });
    setUrlDraft(check.normalized);
    setSavedNotice(
      check.normalized
        ? isAr
          ? 'تم حفظ رابط صفحة فيسبوك بنجاح.'
          : 'Facebook Page URL saved.'
        : isAr
        ? 'تم مسح رابط صفحة فيسبوك.'
        : 'Facebook Page URL cleared.'
    );
    window.setTimeout(() => setSavedNotice(null), 3500);
  };

  const savedValidUrl =
    settings.facebookPageUrl && validateFacebookPageUrl(settings.facebookPageUrl).valid
      ? settings.facebookPageUrl
      : '';

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/60 flex items-center justify-center shrink-0">
            <Facebook className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              {isAr ? 'رابط صفحة فيسبوك (النشر اليدوي)' : 'Facebook Page URL (Manual Publishing)'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {isAr
                ? 'المرحلة الأولى: يُحفظ الرابط مرة واحدة فقط، بدون Token وبدون نشر أوتوماتيكي.'
                : 'Stage 1: Saved once locally, no token and no auto-posting.'}
            </p>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-800 dark:text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {savedNotice && (
        <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{savedNotice}</span>
        </div>
      )}

      <div className="space-y-1.5">
        <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
          {isAr ? 'رابط صفحة فيسبوك' : 'Facebook Page URL'}
        </label>
        <input
          type="url"
          dir="ltr"
          value={urlDraft}
          onChange={(e) => {
            setUrlDraft(e.target.value);
            if (errorMsg) setErrorMsg(null);
          }}
          placeholder="https://www.facebook.com/yourstorepage"
          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-600"
        />
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
        {savedValidUrl && (
          <a
            href={savedValidUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 text-blue-700 dark:text-blue-300 text-xs font-extrabold inline-flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{isAr ? 'تجربة فتح الصفحة' : 'Open Page'}</span>
          </a>
        )}
        <button
          type="button"
          onClick={handleSave}
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{isAr ? 'حفظ رابط فيسبوك' : 'Save Facebook URL'}</span>
        </button>
      </div>
    </div>
  );
};
