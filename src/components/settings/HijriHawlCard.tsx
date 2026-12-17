import React, { useMemo, useRef, useState } from 'react';
import { Calendar, CheckCircle2, Clock } from 'lucide-react';
import { StoreSettings } from '../../types';
import {
  HIJRI_HAWL_DAYS,
  HIJRI_MONTHS,
  calculateHawlStatus,
  clampHijriParts,
  formatHijriPartsAr,
  hijriToGregorianUtcDate,
  formatUtcDateIso,
  pad2
} from '../../utils/hijriHawl';
import { pushZakatHawlStartToSupabase } from '../../utils/supabaseSync';

interface HijriHawlCardProps {
  settings: StoreSettings;
  updateSettings: (next: Partial<StoreSettings>) => void;
  language: 'ar' | 'fr' | 'en';
}

export const HijriHawlCard: React.FC<HijriHawlCardProps> = ({
  settings,
  updateSettings,
  language
}) => {
  const isAr = language === 'ar';
  const [syncState, setSyncState] = useState<'idle' | 'saving' | 'saved' | 'local_only'>('idle');
  const saveTimeoutRef = useRef<number | null>(null);

  const hawl = useMemo(
    () =>
      calculateHawlStatus({
        startHijri: settings.zakatHawlStartHijri,
        startIso: settings.zakatHawlStartDate
      }),
    [settings.zakatHawlStartHijri, settings.zakatHawlStartDate]
  );

  const [yearDraft, setYearDraft] = useState<string>(String(hawl.startParts.year));
  React.useEffect(() => {
    setYearDraft(String(hawl.startParts.year));
  }, [hawl.startParts.year]);

  const handlePartsChange = (patch: { day?: number; month?: number; year?: number }) => {
    const nextParts = clampHijriParts({
      day: patch.day ?? hawl.startParts.day,
      month: patch.month ?? hawl.startParts.month,
      year: patch.year ?? hawl.startParts.year
    });
    const formattedHijri = formatHijriPartsAr(nextParts);
    const startGregorianIso = formatUtcDateIso(hijriToGregorianUtcDate(nextParts));

    updateSettings({
      zakatHawlStartHijri: formattedHijri,
      zakatHawlStartDate: startGregorianIso
    });

    if (saveTimeoutRef.current) {
      window.clearTimeout(saveTimeoutRef.current);
    }

    setSyncState('saving');
    saveTimeoutRef.current = window.setTimeout(() => {
      void pushZakatHawlStartToSupabase({
        hawlStartHijri: formattedHijri,
        hawlStartDate: startGregorianIso,
        fallbackStoreSettings: settings
      }).then((res) => {
        if (res.success && res.persistedInSupabase) {
          setSyncState('saved');
        } else {
          setSyncState('local_only');
        }
      });
    }, 350);
  };

  const daysOptions = useMemo(() => Array.from({ length: 30 }, (_, i) => i + 1), []);

  return (
    <div className="p-4 rounded-2xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 space-y-3.5">
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          <h4 className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white">
            {isAr ? 'الحول الهجري' : language === 'fr' ? 'Année Hégire (Hawl)' : 'Hijri Hawl (Lunar Year)'}
          </h4>
        </div>

        <div className="flex items-center gap-2">
          {syncState === 'saving' && (
            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
              {isAr ? 'جاري الحفظ...' : 'Saving...'}
            </span>
          )}
          {syncState === 'saved' && (
            <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
              {isAr ? '✓ محفوظ في Supabase' : '✓ Saved to Supabase'}
            </span>
          )}
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-black border tabular-nums ${
              hawl.isHawlComplete
                ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border-emerald-300/80 dark:border-emerald-800'
                : 'bg-yellow-100 dark:bg-yellow-950/60 text-yellow-900 dark:text-yellow-300 border-yellow-300/80 dark:border-yellow-700'
            }`}
          >
            {isAr
              ? hawl.statusTextAr
              : language === 'fr'
              ? hawl.statusTextFr
              : hawl.statusTextEn}
          </span>
        </div>
      </div>

      {/* Start Hijri Date (Editable) + Auto End Date (+354 days) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* بداية الحول */}
        <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-amber-200/90 dark:border-amber-800/70 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
              {isAr ? 'بداية الحول (تاريخ هجري)' : 'Hawl Start (Hijri Date)'}
            </label>
            <span className="text-[10px] font-semibold text-slate-400">
              {isAr ? 'مثلاً: 01 رجب 1447' : 'e.g. 01 Rajab 1447'}
            </span>
          </div>

          <div className="grid grid-cols-12 gap-1.5">
            <select
              aria-label={isAr ? 'اليوم الهجري' : 'Hijri Day'}
              value={hawl.startParts.day}
              onChange={(e) => handlePartsChange({ day: Number(e.target.value) })}
              className="col-span-3 px-2 py-2 text-xs font-mono font-black bg-amber-50/50 dark:bg-slate-800 border border-amber-300 dark:border-amber-800 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-amber-500 tabular-nums"
            >
              {daysOptions.map((d) => (
                <option key={d} value={d}>
                  {pad2(d)}
                </option>
              ))}
            </select>

            <select
              aria-label={isAr ? 'الشهر الهجري' : 'Hijri Month'}
              value={hawl.startParts.month}
              onChange={(e) => handlePartsChange({ month: Number(e.target.value) })}
              className="col-span-5 px-2 py-2 text-xs font-bold bg-amber-50/50 dark:bg-slate-800 border border-amber-300 dark:border-amber-800 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-amber-500"
            >
              {HIJRI_MONTHS.map((m) => (
                <option key={m.month} value={m.month}>
                  {isAr ? m.ar : language === 'fr' ? m.fr : m.en}
                </option>
              ))}
            </select>

            <input
              type="number"
              min={1400}
              max={1550}
              aria-label={isAr ? 'السنة الهجرية' : 'Hijri Year'}
              value={yearDraft}
              onChange={(e) => {
                const raw = e.target.value;
                setYearDraft(raw);
                const yr = Number(raw);
                if (raw.length === 4 && Number.isFinite(yr) && yr >= 1350 && yr <= 1600) {
                  handlePartsChange({ year: yr });
                }
              }}
              onBlur={() => {
                const yr = Number(yearDraft);
                if (!Number.isFinite(yr) || yr < 1350 || yr > 1600) {
                  setYearDraft(String(hawl.startParts.year));
                } else if (yr !== hawl.startParts.year) {
                  handlePartsChange({ year: yr });
                }
              }}
              className="col-span-4 px-2 py-2 text-xs font-mono font-black bg-amber-50/50 dark:bg-slate-800 border border-amber-300 dark:border-amber-800 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-amber-500 tabular-nums text-center"
            />
          </div>

          <div className="text-[11px] font-bold text-amber-800 dark:text-amber-300 flex items-center justify-between">
            <span>{hawl.startHijriFormatted}</span>
            <span className="font-mono text-[10px] text-slate-400" dir="ltr">
              {hawl.startGregorianIso}
            </span>
          </div>
        </div>

        {/* نهاية الحول */}
        <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 flex flex-col justify-between space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
              {isAr ? 'نهاية الحول (تلقائياً)' : 'Hawl End (Auto)'}
            </span>
            <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400">
              {isAr ? `+${HIJRI_HAWL_DAYS} يوم` : `+${HIJRI_HAWL_DAYS} days`}
            </span>
          </div>

          <div className="py-1.5 px-3 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 flex items-center justify-between gap-2">
            <span className="text-sm font-black text-slate-900 dark:text-white">
              {hawl.endHijriFormatted}
            </span>
            <span className="font-mono text-[11px] font-bold text-slate-500 dark:text-slate-400" dir="ltr">
              {hawl.endGregorianIso}
            </span>
          </div>

          <div className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
            {isAr
              ? `بداية الحول + ${HIJRI_HAWL_DAYS} يوم (سنة هجرية كاملة)`
              : `Hawl Start + ${HIJRI_HAWL_DAYS} days (1 Hijri lunar year)`}
          </div>
        </div>
      </div>

      {/* Yellow Progress Bar */}
      <div className="space-y-1.5 pt-0.5">
        <div className="flex items-center justify-between text-xs font-bold">
          <span className="text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            {hawl.isHawlComplete ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Clock className="w-3.5 h-3.5 text-yellow-600 dark:text-yellow-400" />
            )}
            <span>
              {isAr ? hawl.statusTextAr : language === 'fr' ? hawl.statusTextFr : hawl.statusTextEn}
            </span>
          </span>
          <span className="font-mono text-[11px] font-black text-amber-800 dark:text-amber-300 tabular-nums">
            {Math.min(hawl.elapsedDays, HIJRI_HAWL_DAYS)} / {HIJRI_HAWL_DAYS}{' '}
            {isAr ? 'يوم' : language === 'fr' ? 'j' : 'd'} ({hawl.progressPct}%)
          </span>
        </div>

        <div
          className="w-full h-3 bg-white dark:bg-slate-800 rounded-full overflow-hidden border border-yellow-300/90 dark:border-yellow-700/70"
          role="progressbar"
          aria-valuenow={Math.round(hawl.progressPct)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full bg-yellow-400 dark:bg-yellow-500 transition-all duration-500 rounded-full"
            style={{ width: `${hawl.progressPct}%` }}
          />
        </div>
      </div>
    </div>
  );
};
