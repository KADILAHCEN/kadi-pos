import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  Play,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX
} from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { MosqueIcon } from '../icons/MosqueIcon';
import { StickyPageHeader } from '../ui/UnifiedLayout';
import {
  getCityPrayerSchedule,
  getMoroccoCityById,
  getMsUntilNextCasablancaMidnight,
  MOROCCO_CITIES,
  PRE_ALERT_MINUTES,
  SEFROU_PRAYER_CONFIG
} from '../../utils/prayerTimes';
import {
  adhanPlayer,
  type AdhanPlaybackState,
  type AnyAdhanVoiceId,
  type CustomAudioSlot,
  deleteCustomAdhanAudio,
  FAJR_ADHAN_VOICES,
  type FajrAdhanVoiceId,
  loadPrayerSettings,
  type PrayerSettings,
  REGULAR_ADHAN_VOICES,
  type RegularAdhanVoiceId,
  saveCustomAdhanAudio,
  savePrayerSettings,
  subscribePrayerSettings
} from '../../utils/adhanAudio';
import {
  ensureNativeAdhanChannelAndPermission,
  getNativeAdhanBackgroundStatus,
  isNativeAdhanPlaying,
  isNativeAndroidPlatform,
  type NativeAdhanBackgroundStatus,
  openNativeBatteryOptimizationSettings,
  openNativeExactAlarmSettings,
  playNativeAdhanNow,
  scheduleNativeTestAdhan,
  stopNativeAdhanPlayback,
  syncNativeAdhanNotifications
} from '../../utils/adhanNativeScheduler';

export const PrayerTimesView: React.FC = () => {
  const { language, setCurrentTab } = usePos();
  const isAr = language === 'ar';

  const [now, setNow] = useState<Date>(() => new Date());
  const [settings, setSettings] = useState<PrayerSettings>(() => loadPrayerSettings());
  const [playback, setPlayback] = useState<AdhanPlaybackState>(() => adhanPlayer.getState());
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });
  const [nativeBgStatus, setNativeBgStatus] = useState<NativeAdhanBackgroundStatus | null>(null);
  const [uploadFeedback, setUploadFeedback] = useState<string | null>(null);
  const [showCalcDetails, setShowCalcDetails] = useState(false);
  const [isSchedulingNativeTest, setIsSchedulingNativeTest] = useState(false);
  const [nativePlaying, setNativePlaying] = useState(false);
  const [nativePreviewKey, setNativePreviewKey] = useState<string | null>(null);

  const regularFileInputRef = useRef<HTMLInputElement | null>(null);
  const fajrFileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync live countdown every minute (aligned to minute boundary) + instant midnight rollover
  useEffect(() => {
    const tick = () => setNow(new Date());
    let intervalId: number | null = null;
    const msToNextMinute = Math.max(50, 60_000 - (Date.now() % 60_000) + 50);
    const alignId = window.setTimeout(() => {
      tick();
      intervalId = window.setInterval(tick, 60_000);
    }, msToNextMinute);

    let midnightId: number | null = null;
    const armMidnight = () => {
      midnightId = window.setTimeout(() => {
        tick();
        armMidnight();
      }, getMsUntilNextCasablancaMidnight(new Date()));
    };
    armMidnight();

    const safetyId = window.setInterval(tick, 15_000);
    return () => {
      window.clearTimeout(alignId);
      if (intervalId !== null) window.clearInterval(intervalId);
      if (midnightId !== null) window.clearTimeout(midnightId);
      window.clearInterval(safetyId);
    };
  }, []);

  useEffect(() => {
    const unsubSettings = subscribePrayerSettings(setSettings);
    const unsubPlayer = adhanPlayer.subscribe(setPlayback);
    const refreshBgStatus = () => {
      void getNativeAdhanBackgroundStatus().then(setNativeBgStatus);
    };
    refreshBgStatus();
    window.addEventListener('focus', refreshBgStatus);
    const pollNative = () => {
      if (!isNativeAndroidPlatform()) return;
      void isNativeAdhanPlaying().then((playing) => {
        setNativePlaying(playing);
        if (!playing) setNativePreviewKey(null);
      });
    };
    pollNative();
    const pollId = isNativeAndroidPlatform() ? window.setInterval(pollNative, 1500) : 0;
    return () => {
      unsubSettings();
      unsubPlayer();
      window.removeEventListener('focus', refreshBgStatus);
      if (pollId) window.clearInterval(pollId);
    };
  }, []);

  const schedule = useMemo(
    () => getCityPrayerSchedule(settings.cityId, now, { hijriOffsetDays: settings.hijriOffsetDays }),
    [now, settings.cityId, settings.hijriOffsetDays]
  );

  const updateSetting = (patch: Partial<PrayerSettings>) => {
    const next = savePrayerSettings(patch);
    setSettings(next);
    return next;
  };

  const handleCityChange = (nextCityId: string) => {
    const nextCity = getMoroccoCityById(nextCityId);
    const nextSettings = updateSetting({ cityId: nextCity.id });
    void syncNativeAdhanNotifications(nextSettings, new Date(), { forceRebuild: true });
    setUploadFeedback(
      `تم تغيير المدينة إلى ${nextCity.nameAr} وإلغاء الجدولة القديمة وإعادة جدولة أوقات العام كامل`
    );
    window.setTimeout(() => setUploadFeedback(null), 5000);
  };

  const handlePreviewToggle = async (slot: CustomAudioSlot, voiceId: AnyAdhanVoiceId) => {
    const key = `${slot}:${voiceId}`;
    if (isNativeAndroidPlatform() && voiceId !== 'custom' && voiceId !== 'silent') {
      if (nativePlaying && nativePreviewKey === key) {
        setNativePlaying(false);
        setNativePreviewKey(null);
        await stopNativeAdhanPlayback();
        return;
      }
      adhanPlayer.stop();
      const ok = await playNativeAdhanNow({
        title: slot === 'fajr'
          ? `معاينة أذان الفجر — ${schedule.city.nameAr}`
          : `معاينة الأذان — ${schedule.city.nameAr}`,
        body: 'تشغيل عبر قناة المنبّه (USAGE_ALARM)',
        voice: voiceId,
        isFajr: slot === 'fajr',
        kind: 'adhan',
        volume: settings.volume
      });
      if (ok) {
        setNativePlaying(true);
        setNativePreviewKey(key);
      }
      return;
    }

    if (
      playback.isPlaying &&
      playback.slot === slot &&
      playback.voiceId === voiceId &&
      playback.mode === 'preview'
    ) {
      adhanPlayer.stop();
      return;
    }
    await adhanPlayer.playVoice({
      voiceId,
      slot,
      mode: 'preview',
      volume: settings.volume
    });
  };

  const handleCustomFileSelected = async (
    slot: CustomAudioSlot,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const savedName = await saveCustomAdhanAudio(slot, file);
      setUploadFeedback(
        slot === 'fajr'
          ? `تم حفظ صوت الفجر من الهاتف: ${savedName}`
          : `تم حفظ صوت الأذان من الهاتف: ${savedName}`
      );
      window.setTimeout(() => setUploadFeedback(null), 4000);
    } catch {
      setUploadFeedback('تعذر حفظ الملف الصوتي. حاول اختيار ملف MP3 آخر.');
      window.setTimeout(() => setUploadFeedback(null), 4000);
    }
  };

  const handleDeleteCustomFile = async (slot: CustomAudioSlot) => {
    if (playback.isPlaying && playback.slot === slot && playback.voiceId === 'custom') {
      adhanPlayer.stop();
    }
    await deleteCustomAdhanAudio(slot);
    setUploadFeedback(slot === 'fajr' ? 'تم حذف ملف الفجر المخصص.' : 'تم حذف ملف الأذان المخصص.');
    window.setTimeout(() => setUploadFeedback(null), 3000);
  };

  const handleRequestNotifications = async () => {
    try {
      const nativeGranted = await ensureNativeAdhanChannelAndPermission(true);
      if (nativeGranted) {
        setNotifPermission('granted');
        await syncNativeAdhanNotifications(settings);
        return;
      }
    } catch {
      // fall through to web notifications
    }
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const perm = await Notification.requestPermission();
      setNotifPermission(perm);
    } catch {
      setNotifPermission('denied');
    }
  };

  const handleScheduleNativeTestAdhan = async () => {
    if (isSchedulingNativeTest) return;
    setIsSchedulingNativeTest(true);
    try {
      const res = await scheduleNativeTestAdhan(settings, 60);
      void getNativeAdhanBackgroundStatus().then(setNativeBgStatus);
      if (res.ok && res.triggerAtMs) {
        setNotifPermission('granted');
        const atStr = new Date(res.triggerAtMs).toLocaleTimeString('ar-MA', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false
        });
        setUploadFeedback(
          res.usedExactAlarm
            ? `تمت برمجة أذان تجريبي بعد دقيقة (${atStr}) — أغلق التطبيق وامسحه من الخلفية للتجربة`
            : `تمت برمجة أذان تجريبي (${atStr}) لكن المنبّه الدقيق غير مفعّل، فعّله ليأذن في الوقت بالضبط`
        );
        window.setTimeout(() => setUploadFeedback(null), 10_000);
      } else if (res.reason === 'permission_denied') {
        setUploadFeedback('يرجى السماح بصلاحية الإشعارات أولاً لتجربة الأذان في الخلفية.');
        window.setTimeout(() => setUploadFeedback(null), 6000);
      } else {
        setUploadFeedback('تعذرت برمجة الأذان التجريبي. تأكد من تثبيت آخر نسخة APK.');
        window.setTimeout(() => setUploadFeedback(null), 6000);
      }
    } finally {
      setIsSchedulingNativeTest(false);
    }
  };

  const isPreviewPlaying = (slot: CustomAudioSlot, voiceId: string) =>
    (playback.isPlaying &&
      playback.slot === slot &&
      playback.voiceId === voiceId &&
      playback.mode === 'preview') ||
    (nativePlaying && nativePreviewKey === `${slot}:${voiceId}`);

  const isAnyAdhanPlaying = playback.isPlaying || nativePlaying;

  const renderVoiceCard = <T extends AnyAdhanVoiceId>(opts: {
    slot: CustomAudioSlot;
    selectedVoice: T;
    customFileName: string;
    voice: {
      id: T;
      labelAr: string;
      subtitleAr: string;
      isCustom?: boolean;
      isSilent?: boolean;
    };
    onSelect: (id: T) => void;
    onTriggerUpload: () => void;
  }) => {
    const { slot, selectedVoice, customFileName, voice, onSelect, onTriggerUpload } = opts;
    const isSelected = selectedVoice === voice.id;
    const isPlayingThis = isPreviewPlaying(slot, voice.id);
    const hasCustomFile = Boolean(customFileName);

    return (
      <div
        key={`${slot}-${voice.id}`}
        className={`rounded-2xl border p-3 transition-all ${
          isSelected
            ? 'bg-emerald-50/90 dark:bg-emerald-950/50 border-emerald-500 dark:border-emerald-600 shadow-xs'
            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
        }`}
      >
        <div className="flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => {
              if (voice.isCustom && !hasCustomFile) {
                onTriggerUpload();
              } else {
                onSelect(voice.id);
              }
            }}
            className="flex items-center gap-3 flex-1 min-w-0 text-start min-h-[44px]"
          >
            <div
              className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                isSelected
                  ? 'border-emerald-600 bg-emerald-600'
                  : 'border-slate-300 dark:border-slate-600'
              }`}
            >
              {isSelected && <div className="w-2 h-2 rounded-full bg-white" />}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-black text-slate-900 dark:text-white truncate">
                  {voice.labelAr}
                </span>
                {voice.isSilent && <VolumeX className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {voice.isCustom && hasCustomFile ? customFileName : voice.subtitleAr}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            {voice.isCustom && (
              <>
                <button
                  type="button"
                  onClick={onTriggerUpload}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold flex items-center gap-1"
                  title="اختيار ملف MP3"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{hasCustomFile ? 'تغيير' : 'اختر MP3'}</span>
                </button>
                {hasCustomFile && (
                  <button
                    type="button"
                    onClick={() => void handleDeleteCustomFile(slot)}
                    className="min-w-[38px] min-h-[38px] rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 hover:bg-rose-100 flex items-center justify-center"
                    aria-label="حذف الملف الصوتي"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </>
            )}

            {!voice.isSilent && (!voice.isCustom || hasCustomFile) && (
              <button
                type="button"
                onClick={() => void handlePreviewToggle(slot, voice.id)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-[11px] font-black flex items-center gap-1.5 transition-colors ${
                  isPlayingThis
                    ? 'bg-rose-600 text-white hover:bg-rose-500'
                    : 'bg-emerald-600/10 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600/20'
                }`}
              >
                {isPlayingThis ? (
                  <>
                    <Square className="w-3 h-3 fill-current" />
                    <span>إيقاف</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3 fill-current" />
                    <span>استماع</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="flex-1 flex flex-col h-full overflow-y-auto bg-slate-50 dark:bg-slate-950 p-3 sm:p-5 space-y-4 sm:space-y-5 pb-24 lg:pb-8"
    >
      <StickyPageHeader
        title="الأذان وأوقات الصلاة"
        subtitle={`${schedule.city.nameAr}، ${SEFROU_PRAYER_CONFIG.countryAr} · ${schedule.timezoneLabel} · حساب محلي أوفلاين`}
        subtitleTone="green"
        isAr={isAr}
        onBack={() => setCurrentTab('store_map')}
        backLabel="الأقسام"
        rightSlot={
          isAnyAdhanPlaying ? (
            <button
              type="button"
              onClick={() => {
                adhanPlayer.stop();
                setNativePlaying(false);
                setNativePreviewKey(null);
                void stopNativeAdhanPlayback();
              }}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black flex items-center gap-1.5 active:scale-95"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>إيقاف الأذان</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                const voice = schedule.nextPrayer.isFajr ? settings.fajrVoice : settings.regularVoice;
                const slot = schedule.nextPrayer.isFajr ? 'fajr' : 'regular';
                const effectiveVoice = voice === 'silent' ? 'short_alert' : voice;
                if (isNativeAndroidPlatform() && effectiveVoice !== 'custom') {
                  void playNativeAdhanNow({
                    title: `حان وقت صلاة ${schedule.nextPrayer.nameAr} — ${schedule.city.nameAr}`,
                    body: schedule.nextPrayer.isFajr
                      ? `الساعة ${schedule.nextPrayer.timeFormatted} · الصلاة خير من النوم`
                      : `الساعة ${schedule.nextPrayer.timeFormatted} · حي على الصلاة`,
                    voice: effectiveVoice,
                    isFajr: schedule.nextPrayer.isFajr,
                    kind: 'adhan',
                    volume: settings.volume
                  }).then((ok) => {
                    if (ok) {
                      setNativePlaying(true);
                      setNativePreviewKey(null);
                    }
                  });
                  return;
                }
                void adhanPlayer.playVoice({
                  voiceId: effectiveVoice,
                  slot,
                  mode: 'adhan',
                  prayerKey: schedule.nextPrayer.key,
                  prayerNameAr: schedule.nextPrayer.nameAr,
                  volume: settings.volume
                });
              }}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 active:scale-95"
            >
              <Volume2 className="w-4 h-4" />
              <span className="hidden sm:inline">تجربة الأذان</span>
            </button>
          )
        }
      />

      {/* Hidden MP3 file pickers for Regular & Fajr custom phone sounds */}
      <input
        ref={regularFileInputRef}
        type="file"
        accept="audio/mpeg,audio/mp3,audio/*"
        className="hidden"
        onChange={(e) => void handleCustomFileSelected('regular', e)}
      />
      <input
        ref={fajrFileInputRef}
        type="file"
        accept="audio/mpeg,audio/mp3,audio/*"
        className="hidden"
        onChange={(e) => void handleCustomFileSelected('fajr', e)}
      />

      <div className="max-w-3xl w-full mx-auto space-y-4">
        {/* Active Audio Error / Upload Feedback */}
        {(playback.error || uploadFeedback) && (
          <div
            className={`px-4 py-3 rounded-2xl text-xs font-bold flex items-center gap-2 border ${
              playback.error
                ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200'
                : 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{playback.error || uploadFeedback}</span>
          </div>
        )}

        {/* Prominent Stop Button when Adhan is actively ringing */}
        {isAnyAdhanPlaying && (
          <button
            type="button"
            onClick={() => {
              adhanPlayer.stop();
              setNativePlaying(false);
              setNativePreviewKey(null);
              void stopNativeAdhanPlayback();
            }}
            className="w-full min-h-[54px] px-4 py-3 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-black text-sm flex items-center justify-center gap-2 shadow-md active:scale-[0.99] transition-colors"
          >
            <Square className="w-4 h-4 fill-current" />
            <span>
              {playback.mode === 'preview' || nativePreviewKey
                ? 'إيقاف المعاينة الصوتية'
                : `إيقاف الأذان${playback.prayerNameAr ? ` (${playback.prayerNameAr})` : ''}`}
            </span>
          </button>
        )}

        {/* Next Prayer Highlight Card */}
        <div className="rounded-3xl bg-gradient-to-l from-emerald-700 to-teal-800 text-white p-5 sm:p-6 shadow-md">
          {/* Date Bar: Gregorian + Hijri (advances at Maghrib) */}
          <div className="mb-3 pb-3 border-b border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-bold text-emerald-50">
            <div className="flex flex-wrap items-center gap-1.5">
              <span>{schedule.gregorianDateAr}</span>
              <span className="text-emerald-200/70">،</span>
              <span className="text-amber-200 font-black">{schedule.hijriDateAr}</span>
            </div>
            {(schedule.isAfterMaghrib || settings.hijriOffsetDays !== 0) && (
              <span className="text-[10px] font-bold text-emerald-100/90">
                {schedule.isAfterMaghrib ? 'اليوم الهجري بعد المغرب' : ''}
                {schedule.isAfterMaghrib && settings.hijriOffsetDays !== 0 ? ' · ' : ''}
                {settings.hijriOffsetDays !== 0
                  ? `تصحيح: ${settings.hijriOffsetDays > 0 ? '+' : ''}${settings.hijriOffsetDays} يوم`
                  : ''}
              </span>
            )}
          </div>

          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 text-emerald-100 text-xs font-bold">
                <MosqueIcon className="w-4 h-4 text-emerald-200 shrink-0" />
                <span>
                  الصلاة الجاية
                  {schedule.nextPrayer.isTomorrow ? ' (غداً)' : ''}
                </span>
              </div>
              <div className="text-3xl sm:text-4xl font-black tracking-tight">
                {schedule.nextPrayer.nameAr}
              </div>
              <div className="inline-flex items-center gap-1.5 text-sm sm:text-base font-extrabold text-amber-200">
                <Clock className="w-4 h-4 shrink-0" />
                <span>{schedule.countdownTextAr}</span>
              </div>
            </div>

            <div className="text-end shrink-0">
              <div className="text-3xl sm:text-4xl font-mono font-black tabular-nums leading-none">
                {schedule.nextPrayer.timeFormatted}
              </div>
              <div className="text-[11px] text-emerald-100/85 mt-2 font-mono">
                {schedule.dateYmd}
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-100">
            <span>
              الشروق: <strong className="font-mono">{schedule.sunriseFormatted}</strong>
            </span>
            <span>
              مدينة {schedule.city.nameAr} · توقيت المغرب ({schedule.timezoneLabel})
            </span>
          </div>
        </div>

        {/* Moroccan City Selector (persisted + full-year reschedule on change) */}
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-600/10 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                <MapPin className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <label
                  htmlFor="prayer-city-select"
                  className="block text-sm font-black text-slate-900 dark:text-white"
                >
                  اختيار المدينة (المغرب)
                </label>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  تُحفظ المدينة تلقائياً وتُعاد جدولة أوقات العام كامل فور التغيير
                </p>
              </div>
            </div>
            <select
              id="prayer-city-select"
              value={schedule.city.id}
              onChange={(e) => handleCityChange(e.target.value)}
              className="min-h-[44px] min-w-[170px] flex-1 sm:flex-none px-3.5 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-black text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {MOROCCO_CITIES.map((city) => (
                <option key={city.id} value={city.id}>
                  {city.nameAr} ({city.nameFr})
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* Five Daily Prayers List */}
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <MosqueIcon className="w-4 h-4 text-emerald-600" />
              <span>أوقات الصلوات الخمس اليوم</span>
            </h2>
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              العد يتحدث كل دقيقة
            </span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {schedule.prayers.map((prayer) => (
              <div
                key={prayer.key}
                className={`px-4 py-3.5 flex items-center justify-between gap-3 transition-colors ${
                  prayer.isNext
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border-r-4 border-emerald-600'
                    : prayer.isPassed
                    ? 'opacity-60'
                    : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      prayer.isNext
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <MosqueIcon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-base font-black ${
                          prayer.isNext
                            ? 'text-emerald-900 dark:text-emerald-200'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {prayer.nameAr}
                      </span>
                      {prayer.isNext && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black">
                          الجاية
                        </span>
                      )}
                      {prayer.isFajr && (
                        <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300">
                          صوت خاص بالفجر
                        </span>
                      )}
                    </div>
                    {prayer.isNext && (
                      <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">
                        {schedule.countdownTextAr}
                      </div>
                    )}
                  </div>
                </div>

                <div
                  className={`font-mono text-xl font-black tabular-nums shrink-0 ${
                    prayer.isNext
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {prayer.timeFormatted}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Master Switches & Volume */}
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3 shadow-xs">
          <h2 className="text-sm font-black text-slate-900 dark:text-white">
            إعدادات الأذان والتنبيهات
          </h2>

          {/* Adhan Auto-Play Switch */}
          <button
            type="button"
            onClick={() => updateSetting({ enabled: !settings.enabled })}
            className="w-full min-h-[54px] px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between gap-3 text-start"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  settings.enabled
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
                }`}
              >
                {settings.enabled ? <Volume2 className="w-4.5 h-4.5" /> : <VolumeX className="w-4.5 h-4.5" />}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-black text-slate-900 dark:text-white">
                  تشغيل الأذان عند دخول وقت الصلاة
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  يشتغل في الخلفية داخل التطبيق حتى لو كنت في صفحة البيع
                </div>
              </div>
            </div>
            <div
              className={`w-12 h-7 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                settings.enabled ? 'bg-emerald-600 justify-end' : 'bg-slate-300 dark:bg-slate-600 justify-start'
              }`}
            >
              <div className="w-6 h-6 rounded-full bg-white shadow-sm" />
            </div>
          </button>

          {/* 5-minute Pre-Prayer Reminder Switch */}
          <button
            type="button"
            onClick={() => updateSetting({ preAlertEnabled: !settings.preAlertEnabled })}
            className="w-full min-h-[54px] px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between gap-3 text-start"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  settings.preAlertEnabled
                    ? 'bg-amber-500 text-white'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
                }`}
              >
                {settings.preAlertEnabled ? <Bell className="w-4.5 h-4.5" /> : <BellOff className="w-4.5 h-4.5" />}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-black text-slate-900 dark:text-white">
                  تنبيه قبل الصلاة بـ {PRE_ALERT_MINUTES} دقائق
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  تنبيه دقيق في الوقت قبل دخول الصلاة مباشرة
                </div>
              </div>
            </div>
            <div
              className={`w-12 h-7 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                settings.preAlertEnabled
                  ? 'bg-amber-500 justify-end'
                  : 'bg-slate-300 dark:bg-slate-600 justify-start'
              }`}
            >
              <div className="w-6 h-6 rounded-full bg-white shadow-sm" />
            </div>
          </button>

          {/* Volume Slider */}
          <div className="px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex items-center gap-3">
            <Volume2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200 shrink-0">
              مستوى الصوت
            </span>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={settings.volume}
              onChange={(e) => updateSetting({ volume: Number(e.target.value) })}
              className="flex-1 accent-emerald-600"
            />
            <span className="text-xs font-mono font-black text-slate-700 dark:text-slate-200 w-10 text-end tabular-nums">
              {Math.round(settings.volume * 100)}%
            </span>
          </div>

          {/* Hijri Date Moon-Sighting Adjustment */}
          <div className="px-3.5 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                  تصحيح التاريخ الهجري
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  يتبدل اليوم الهجري مع المغرب · عدّل يوم عند اختلاف رؤية الهلال
                </div>
              </div>
              <span className="text-xs font-black text-emerald-700 dark:text-emerald-300 shrink-0">
                {schedule.hijriDateAr}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {([-1, 0, 1] as const).map((offset) => {
                const isSelected = settings.hijriOffsetDays === offset;
                const label =
                  offset === -1 ? 'ناقص يوم (-1)' : offset === 0 ? 'تلقائي (0)' : 'زايد يوم (+1)';
                return (
                  <button
                    key={offset}
                    type="button"
                    onClick={() => updateSetting({ hijriOffsetDays: offset })}
                    className={`min-h-[40px] px-2 py-1.5 rounded-xl text-xs font-black border transition-colors ${
                      isSelected
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Browser / Device Notifications Permission */}
          {notifPermission !== 'unsupported' && (
            <div className="px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                {notifPermission === 'granted'
                  ? 'إشعارات الجهاز مفعّلة'
                  : notifPermission === 'denied'
                  ? 'إشعارات الجهاز محظورة من إعدادات المتصفح'
                  : 'فعّل إشعارات الجهاز ليصلك التنبيه'}
              </div>
              {notifPermission === 'default' && (
                <button
                  type="button"
                  onClick={() => void handleRequestNotifications()}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black"
                >
                  تفعيل الإشعارات
                </button>
              )}
              {notifPermission === 'granted' && (
                <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600 shrink-0" />
              )}
            </div>
          )}

          {/* Native Android Background Adhan Readiness (plays even when app is killed/locked) */}
          {nativeBgStatus?.isNativeAndroid && (
            <div className="px-3.5 py-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 space-y-2.5">
              <div className="text-xs font-black text-emerald-900 dark:text-emerald-200">
                تشغيل الأذان حتى والتطبيق مغلق (APK · منبّه حقيقي)
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  {nativeBgStatus.exactAlarmAllowed
                    ? '✅ المنبّه الدقيق مفعّل (يأذن في الوقت بالضبط)'
                    : '⚠️ فعّل المنبّه الدقيق باش يأذن والتطبيق مغلق'}
                </span>
                {!nativeBgStatus.exactAlarmAllowed && (
                  <button
                    type="button"
                    onClick={() => void openNativeExactAlarmSettings()}
                    className="min-h-[36px] px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black"
                  >
                    تفعيل المنبّه الدقيق
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  {nativeBgStatus.batteryOptimizationIgnored
                    ? '✅ مستثنى من توفير البطارية (ما كيتقتلش فالخلفية)'
                    : '⚠️ استثنِ التطبيق من توفير البطارية باش ما يوقفش الأذان'}
                </span>
                {!nativeBgStatus.batteryOptimizationIgnored && (
                  <button
                    type="button"
                    onClick={() => void openNativeBatteryOptimizationSettings()}
                    className="min-h-[36px] px-3 py-1 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black"
                  >
                    إيقاف التقييد
                  </button>
                )}
              </div>
              <button
                type="button"
                disabled={isSchedulingNativeTest}
                onClick={() => void handleScheduleNativeTestAdhan()}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-black flex items-center justify-center gap-2 active:scale-[0.99] transition-colors"
              >
                <Bell className="w-4 h-4 shrink-0" />
                <span>
                  {isSchedulingNativeTest
                    ? 'جاري برمجة الأذان التجريبي...'
                    : 'تجربة الأذان بعد دقيقة (والتطبيق مغلق)'}
                </span>
              </button>
              <p className="text-[11px] text-emerald-800/90 dark:text-emerald-200/80">
                التنبيه قبل الصلاة بـ {PRE_ALERT_MINUTES} دقائق يُجدول عبر Capacitor Local Notifications، والأذان الكامل يُجدول للعام كامل (365 يوماً) لمدينة {schedule.city.nameAr} ويعمل حتى والتطبيق مغلق دون منع الأذان المتأخر أو تخطي أي صلاة.
              </p>
            </div>
          )}
        </section>

        {/* Voice Selector 1: Regular Prayers (Dhuhr, Asr, Maghrib, Isha) */}
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3 shadow-xs">
          <div>
            <h2 className="text-sm font-black text-slate-900 dark:text-white">
              اختيار صوت المؤذن (الظهر، العصر، المغرب، العشاء)
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              ملفات MP3 مدمجة داخل التطبيق وتعمل بلا أنترنت. اضغط «استماع» لتجربة الصوت قبل الاختيار.
            </p>
          </div>

          <div className="space-y-2">
            {REGULAR_ADHAN_VOICES.map((voice) =>
              renderVoiceCard<RegularAdhanVoiceId>({
                slot: 'regular',
                selectedVoice: settings.regularVoice,
                customFileName: settings.customRegularFileName,
                voice,
                onSelect: (id) => updateSetting({ regularVoice: id }),
                onTriggerUpload: () => regularFileInputRef.current?.click()
              })
            )}
          </div>
        </section>

        {/* Voice Selector 2: Dedicated Fajr Adhan ("الصلاة خير من النوم") */}
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/60 p-4 space-y-3 shadow-xs">
          <div>
            <h2 className="text-sm font-black text-slate-900 dark:text-white">
              صوت أذان الفجر (الصلاة خير من النوم)
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              اختيار مستقل خاص بصلاة الفجر، ويمكنك اختيار ملف MP3 خاص من هاتفك أيضاً.
            </p>
          </div>

          <div className="space-y-2">
            {FAJR_ADHAN_VOICES.map((voice) =>
              renderVoiceCard<FajrAdhanVoiceId>({
                slot: 'fajr',
                selectedVoice: settings.fajrVoice,
                customFileName: settings.customFajrFileName,
                voice,
                onSelect: (id) => updateSetting({ fajrVoice: id }),
                onTriggerUpload: () => fajrFileInputRef.current?.click()
              })
            )}
          </div>
        </section>

        {/* Calculation Method Details & Honest Background Note */}
        <section className="rounded-2xl bg-slate-100/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
          <button
            type="button"
            onClick={() => setShowCalcDetails((v) => !v)}
            className="w-full flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300"
          >
            <span className="flex items-center gap-1.5">
              <Info className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>تفاصيل الحساب لمدينة {schedule.city.nameAr} (أوفلاين)</span>
            </span>
            <span>{showCalcDetails ? 'إخفاء' : 'عرض'}</span>
          </button>

          {showCalcDetails && (
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 space-y-1 font-mono">
              <div>المدينة: {schedule.city.nameAr} ({schedule.city.nameFr})</div>
              <div>الإحداثيات: {schedule.city.latitude}, {schedule.city.longitude}</div>
              {schedule.city.elevationMeters ? (
                <div>الارتفاع: {schedule.city.elevationMeters} متر</div>
              ) : null}
              <div>الطريقة: {SEFROU_PRAYER_CONFIG.methodNameAr}</div>
              <div>زاوية الفجر: {SEFROU_PRAYER_CONFIG.fajrAngle}° · زاوية العشاء: {SEFROU_PRAYER_CONFIG.ishaAngle}°</div>
              <div>العصر: {SEFROU_PRAYER_CONFIG.madhabNameAr}</div>
              <div>
                التصحيحات: الشروق {SEFROU_PRAYER_CONFIG.sunriseAdjustmentMin} د · الظهر +{SEFROU_PRAYER_CONFIG.dhuhrAdjustmentMin} د · المغرب +{SEFROU_PRAYER_CONFIG.maghribAdjustmentMin} د
              </div>
              <div>جدول العام كامل محفوظ محلياً لمدينة {schedule.city.nameAr}</div>
              <div>المنطقة الزمنية: {SEFROU_PRAYER_CONFIG.timezone} ({schedule.timezoneLabel} — تتبدل تلقائياً في رمضان)</div>
            </div>
          )}

          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            {nativeBgStatus?.isNativeAndroid
              ? 'فنسخة الهاتف (APK) الأذان الكامل خدام حتى إلا سدّيتي التطبيق أو قفلتي الشاشة أو طفيتي الإنترنت، وكيتجدد تلقائياً بعد إعادة التشغيل.'
              : 'ملاحظة مهمة: المتصفح العادي (الويب) كيمنع تشغيل صوت MP3 تلقائياً إلا سدّيتي الصفحة بالكامل؛ أما في نسخة الهاتف (APK) زدنا منبّه محلي حقيقي كيأذن بالأذان الكامل حتى والتطبيق مغلق والشاشة مطفية.'}
          </p>
        </section>
      </div>
    </div>
  );
};
