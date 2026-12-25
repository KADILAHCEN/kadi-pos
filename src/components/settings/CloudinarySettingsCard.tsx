import React, { useEffect, useState } from 'react';
import { Cloud, CheckCircle2, AlertTriangle, Save } from 'lucide-react';
import { usePos } from '../../context/PosContext';
import {
  DEFAULT_CLOUDINARY_FOLDER,
  DEFAULT_CLOUDINARY_UPLOAD_PRESET,
  getCloudinaryEnvStatus,
  getEnvCloudinaryConfig
} from '../../utils/cloudinaryUpload';

export const CloudinarySettingsCard: React.FC = () => {
  const { settings, updateSettings, language } = usePos();
  const isAr = language === 'ar';

  const envCfg = getEnvCloudinaryConfig();
  const [cloudName, setCloudName] = useState(
    settings.cloudinaryCloudName || envCfg.cloudName || ''
  );
  const [uploadPreset, setUploadPreset] = useState(
    settings.cloudinaryUploadPreset || envCfg.uploadPreset || ''
  );
  const [folder, setFolder] = useState(
    settings.cloudinaryFolder || envCfg.folder || DEFAULT_CLOUDINARY_FOLDER
  );
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (settings.cloudinaryCloudName !== undefined) setCloudName(settings.cloudinaryCloudName);
  }, [settings.cloudinaryCloudName]);
  useEffect(() => {
    if (settings.cloudinaryUploadPreset !== undefined) setUploadPreset(settings.cloudinaryUploadPreset);
  }, [settings.cloudinaryUploadPreset]);
  useEffect(() => {
    if (settings.cloudinaryFolder !== undefined) setFolder(settings.cloudinaryFolder);
  }, [settings.cloudinaryFolder]);

  const status = getCloudinaryEnvStatus({
    cloudNameOverride: cloudName,
    uploadPresetOverride: uploadPreset,
    folderOverride: folder
  });

  const handleSave = () => {
    const cleanCloud = cloudName.trim();
    const cleanPreset = uploadPreset.trim();
    const cleanFolder = folder.trim() || DEFAULT_CLOUDINARY_FOLDER;
    updateSettings({
      cloudinaryCloudName: cleanCloud,
      cloudinaryUploadPreset: cleanPreset,
      cloudinaryFolder: cleanFolder
    });
    setSavedNotice(
      isAr
        ? `تم حفظ إعدادات Cloudinary بنجاح: ${cleanCloud} · ${cleanPreset}`
        : `Saved Cloudinary: ${cleanCloud} · ${cleanPreset}`
    );
    window.setTimeout(() => setSavedNotice(null), 3500);
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="mb-4 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Cloud className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              {isAr ? 'إعدادات صور النشر (Cloudinary)' : 'Image Publishing Settings (Cloudinary)'}
            </h3>
            <p className="text-[11px] text-stone-500 dark:text-slate-400">
              {isAr
                ? 'عدّل Cloud Name و Unsigned Upload Preset مباشرة من هنا بدون تعديل الكود.'
                : 'Edit Cloud Name and Unsigned Upload Preset directly here.'}
            </p>
          </div>
        </div>
      </div>

      {!status.isReady && (
        <div className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-800 dark:text-rose-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
          <span>{isAr ? status.errorMessageAr : status.errorMessageEn}</span>
        </div>
      )}

      {savedNotice && (
        <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{savedNotice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1">
          <label className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300">
            Cloud Name
          </label>
          <input
            type="text"
            dir="ltr"
            value={cloudName}
            onChange={(e) => setCloudName(e.target.value)}
            placeholder="e.g. jrrehjj6"
            className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:outline-hidden focus:border-sky-600"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300">
            Unsigned Upload Preset
          </label>
          <input
            type="text"
            dir="ltr"
            value={uploadPreset}
            onChange={(e) => setUploadPreset(e.target.value)}
            placeholder={DEFAULT_CLOUDINARY_UPLOAD_PRESET}
            className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:outline-hidden focus:border-sky-600"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300">
            Folder
          </label>
          <input
            type="text"
            dir="ltr"
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
            placeholder={DEFAULT_CLOUDINARY_FOLDER}
            className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:outline-hidden focus:border-sky-600"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSave}
          className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{isAr ? 'حفظ إعدادات Cloudinary' : 'Save Cloudinary'}</span>
        </button>
      </div>
    </div>
  );
};
