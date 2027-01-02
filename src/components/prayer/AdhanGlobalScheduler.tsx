import React, { useEffect, useRef, useState } from 'react';
import { Bell, Play, Square, Volume2, X } from 'lucide-react';
import { MosqueIcon } from '../icons/MosqueIcon';
import {
  adhanPlayer,
  type AdhanPlaybackState,
  type AnyAdhanVoiceId,
  type CustomAudioSlot,
  hasPrayerEventFired,
  loadPrayerSettings,
  markPrayerEventFired,
  type PrayerSettings,
  prewarmSelectedAdhanVoices,
  showPrayerNotification,
  subscribePrayerSettings
} from '../../utils/adhanAudio';
import {
  isNativeAdhanPlaying,
  isNativeAndroidPlatform,
  playNativeAdhanNow,
  stopNativeAdhanPlayback,
  syncNativeAdhanNotifications
} from '../../utils/adhanNativeScheduler';
import { getSefrouPrayerSchedule, type PrayerKey } from '../../utils/prayerTimes';

interface ActiveAlertBanner {
  kind: 'adhan' | 'pre_alert';
  prayerKey: PrayerKey;
  prayerNameAr: string;
  timeFormatted: string;
  voiceId?: AnyAdhanVoiceId;
  slot?: CustomAudioSlot;
  dismissed: boolean;
}

/**
 * Global Adhan scheduler mounted once at app root.
 * Renders NOTHING on the POS screen during normal selling — only displays
 * a clear alert + prominent "إيقاف الأذان" button when prayer time arrives
 * or during the optional 10-minute pre-prayer reminder.
 */
export const AdhanGlobalScheduler: React.FC = () => {
  const [settings, setSettings] = useState<PrayerSettings>(() => loadPrayerSettings());
  const [playback, setPlayback] = useState<AdhanPlaybackState>(() => adhanPlayer.getState());
  const [banner, setBanner] = useState<ActiveAlertBanner | null>(null);
  const [nativePlaying, setNativePlaying] = useState(false);
  const settingsRef = useRef<PrayerSettings>(settings);
  settingsRef.current = settings;

  useEffect(() => {
    const unsubSettings = subscribePrayerSettings(setSettings);
    const unsubPlayer = adhanPlayer.subscribe(setPlayback);
    const onGesture = () => adhanPlayer.unlockOnUserGesture();
    window.addEventListener('pointerdown', onGesture, { once: true, passive: true });
    window.addEventListener('keydown', onGesture, { once: true, passive: true });
    return () => {
      unsubSettings();
      unsubPlayer();
      window.removeEventListener('pointerdown', onGesture);
      window.removeEventListener('keydown', onGesture);
    };
  }, []);

  // Pre-warm only the selected offline MP3 voices & sync native APK exact alarms
  useEffect(() => {
    void prewarmSelectedAdhanVoices(settings);
    void syncNativeAdhanNotifications(settings);
  }, [
    settings.enabled,
    settings.preAlertEnabled,
    settings.regularVoice,
    settings.fajrVoice,
    settings.volume,
    settings.hijriOffsetDays
  ]);

  // Main scheduler loop — checks every 15s and immediately when tab regains focus
  useEffect(() => {
    const checkNow = () => {
      const cfg = settingsRef.current;
      const now = new Date();
      const nowMs = now.getTime();
      const schedule = getSefrouPrayerSchedule(now, { hijriOffsetDays: cfg.hijriOffsetDays });

      for (const p of schedule.prayers) {
        const diffMs = p.time.getTime() - nowMs;

        // 1) Exact prayer window (0 to 2m after prayer) + silent/banner wake catch-up up to 5m late
        if (cfg.enabled && diffMs <= 0 && diffMs >= -300_000) {
          const eventId = `${schedule.dateYmd}:${p.key}:adhan`;
          if (!hasPrayerEventFired(eventId)) {
            markPrayerEventFired(eventId);
            const voiceId = p.isFajr ? cfg.fajrVoice : cfg.regularVoice;
            const slot: CustomAudioSlot = p.isFajr ? 'fajr' : 'regular';
            const isWithinImmediateAudioWindow = diffMs >= -120_000;

            setBanner({
              kind: 'adhan',
              prayerKey: p.key,
              prayerNameAr: p.nameAr,
              timeFormatted: p.timeFormatted,
              voiceId,
              slot,
              dismissed: false
            });

            // On native Android APK, AlarmManager -> AdhanAlarmReceiver -> AdhanAlarmService
            // is the SINGLE authoritative playback & silent notification path (open or closed).
            if (!isNativeAndroidPlatform()) {
              void showPrayerNotification(
                `حان وقت صلاة ${p.nameAr} — صفرو`,
                p.isFajr
                  ? `الساعة ${p.timeFormatted} · الصلاة خير من النوم`
                  : `الساعة ${p.timeFormatted} · حي على الصلاة`,
                `kadi-adhan-${eventId}`
              );

              if (voiceId !== 'silent' && isWithinImmediateAudioWindow) {
                void adhanPlayer.playVoice({
                  voiceId,
                  slot,
                  mode: 'adhan',
                  prayerKey: p.key,
                  prayerNameAr: p.nameAr,
                  volume: cfg.volume
                });
              }
            }
          }
        }

        // 2) 10-minute pre-prayer reminder (window: 8.5m to 10.5m before prayer)
        if (cfg.preAlertEnabled && diffMs > 0 && diffMs <= 10 * 60_000 + 30_000 && diffMs >= 8.5 * 60_000) {
          const preEventId = `${schedule.dateYmd}:${p.key}:pre10`;
          if (!hasPrayerEventFired(preEventId)) {
            markPrayerEventFired(preEventId);
            setBanner({
              kind: 'pre_alert',
              prayerKey: p.key,
              prayerNameAr: p.nameAr,
              timeFormatted: p.timeFormatted,
              dismissed: false
            });
            if (!isNativeAndroidPlatform()) {
              void showPrayerNotification(
                `تذكير: ${p.nameAr} بعد 10 دقائق`,
                `مدينة صفرو · الساعة ${p.timeFormatted}`,
                `kadi-pre-${preEventId}`
              );
              if (!adhanPlayer.getState().isPlaying) {
                void adhanPlayer.playShortPreAlert(p.key, p.nameAr, Math.min(0.85, cfg.volume));
              }
            }
          }
        }
      }
    };

    checkNow();
    const intervalId = window.setInterval(checkNow, 15_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') checkNow();
    };
    window.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', checkNow);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', checkNow);
    };
  }, []);

  // Auto-hide 10-minute reminder banner after 45s (Adhan banner stays until stopped/closed)
  useEffect(() => {
    if (!banner || banner.kind !== 'pre_alert' || banner.dismissed) return;
    const t = window.setTimeout(() => setBanner(null), 45_000);
    return () => window.clearTimeout(t);
  }, [banner]);

  useEffect(() => {
    if (!isNativeAndroidPlatform() || !banner || banner.dismissed) {
      setNativePlaying(false);
      return;
    }
    let active = true;
    const poll = () => {
      void isNativeAdhanPlaying().then((playing) => {
        if (active) setNativePlaying(playing);
      });
    };
    poll();
    const id = window.setInterval(poll, 1500);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [banner]);

  const isAdhanPlaying = (playback.isPlaying && playback.mode === 'adhan') || nativePlaying;
  const showAdhanBanner = isAdhanPlaying || (banner?.kind === 'adhan' && !banner.dismissed);
  const showPreBanner = !showAdhanBanner && banner?.kind === 'pre_alert' && !banner.dismissed;

  if (!showAdhanBanner && !showPreBanner) {
    return null;
  }

  const handleStopAdhan = () => {
    adhanPlayer.stop();
    setNativePlaying(false);
    void stopNativeAdhanPlayback();
    setBanner((prev) => (prev ? { ...prev, dismissed: true } : null));
  };

  const handleManualPlayAdhan = () => {
    if (!banner || banner.voiceId === 'silent') return;
    const voiceId = banner.voiceId || settingsRef.current.regularVoice;
    const slot = banner.slot || (banner.prayerKey === 'fajr' ? 'fajr' : 'regular');
    if (isNativeAndroidPlatform() && voiceId !== 'custom') {
      void playNativeAdhanNow({
        title: `حان وقت صلاة ${banner.prayerNameAr} — صفرو`,
        body: `الساعة ${banner.timeFormatted} · حي على الصلاة`,
        voice: voiceId,
        isFajr: slot === 'fajr',
        kind: 'adhan',
        volume: settingsRef.current.volume
      }).then((ok) => {
        if (ok) setNativePlaying(true);
      });
      return;
    }
    void adhanPlayer.playVoice({
      voiceId,
      slot,
      mode: 'adhan',
      prayerKey: banner.prayerKey,
      prayerNameAr: banner.prayerNameAr,
      volume: settingsRef.current.volume
    });
  };

  if (showAdhanBanner) {
    const pName = playback.prayerNameAr || banner?.prayerNameAr || 'الصلاة';
    const pTime = banner?.timeFormatted || '';
    const canManualPlay =
      !isAdhanPlaying &&
      banner?.kind === 'adhan' &&
      banner.voiceId !== 'silent';

    return (
      <div
        dir="rtl"
        role="alertdialog"
        aria-live="assertive"
        className="fixed top-3 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-[min(94vw,460px)] z-[100] rounded-2xl bg-emerald-900 text-white border-2 border-emerald-400 shadow-2xl p-4 flex flex-col gap-3 animate-in fade-in slide-in-from-top-3"
      >
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-emerald-500/25 border border-emerald-300/40 flex items-center justify-center shrink-0">
            <MosqueIcon className="w-6 h-6 text-emerald-200" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-base font-black">حان وقت صلاة {pName}</span>
              {pTime && (
                <span className="px-2 py-0.5 rounded-lg bg-emerald-800 text-emerald-100 text-xs font-mono font-bold tabular-nums">
                  {pTime}
                </span>
              )}
            </div>
            <p className="text-xs text-emerald-100/90 mt-0.5 flex items-center gap-1.5">
              {isAdhanPlaying ? (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-emerald-300 shrink-0 animate-pulse" />
                  <span>الأذان يشتغل الآن — مدينة صفرو</span>
                </>
              ) : playback.error ? (
                <span className="text-amber-200">{playback.error}</span>
              ) : (
                <span>مدينة صفرو · حي على الصلاة</span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {canManualPlay && (
            <button
              type="button"
              onClick={handleManualPlayAdhan}
              className="flex-1 min-h-[48px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] text-white text-sm font-black flex items-center justify-center gap-2 shadow-md transition-colors"
            >
              <Play className="w-4 h-4 fill-current shrink-0" />
              <span>تشغيل الأذان</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleStopAdhan}
            className={`${canManualPlay ? 'flex-1' : 'w-full'} min-h-[48px] px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 active:scale-[0.99] text-white text-sm font-black flex items-center justify-center gap-2 shadow-md transition-colors`}
          >
            <Square className="w-4 h-4 fill-current shrink-0" />
            <span>{isAdhanPlaying ? 'إيقاف الأذان' : 'إغلاق التنبيه'}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      role="status"
      className="fixed top-3 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-[min(94vw,420px)] z-[95] rounded-2xl bg-amber-50 dark:bg-amber-950/95 text-amber-950 dark:text-amber-50 border border-amber-300 dark:border-amber-700 shadow-xl px-4 py-3 flex items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-9 h-9 rounded-xl bg-amber-200/80 dark:bg-amber-900 flex items-center justify-center shrink-0">
          <Bell className="w-4.5 h-4.5 text-amber-800 dark:text-amber-200" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-black truncate">
            {banner?.prayerNameAr} بعد 10 دقائق
          </div>
          <div className="text-[11px] text-amber-800 dark:text-amber-200/80 font-mono tabular-nums">
            الساعة {banner?.timeFormatted} · صفرو
          </div>
        </div>
      </div>
      <button
        type="button"
        onClick={() => {
          adhanPlayer.stop();
          setBanner(null);
        }}
        className="min-w-[36px] min-h-[36px] rounded-xl bg-amber-200/70 dark:bg-amber-900/80 hover:bg-amber-300 dark:hover:bg-amber-800 text-amber-900 dark:text-amber-100 flex items-center justify-center shrink-0"
        aria-label="إغلاق"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
