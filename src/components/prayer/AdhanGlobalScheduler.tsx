import React, { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications';
import { Bell, Play, Square, Volume2, X } from 'lucide-react';
import { MosqueIcon } from '../icons/MosqueIcon';
import {
  adhanPlayer,
  type AdhanPlaybackState,
  type AnyAdhanVoiceId,
  type CustomAudioSlot,
  loadPrayerSettings,
  type PrayerSettings,
  prewarmSelectedAdhanVoices,
  subscribePrayerSettings
} from '../../utils/adhanAudio';
import {
  isNativeAdhanPlaying,
  isNativeAndroidPlatform,
  playNativeAdhanNow,
  stopNativeAdhanPlayback,
  syncNativeAdhanNotifications
} from '../../utils/adhanNativeScheduler';
import {
  PRE_ALERT_MINUTES,
  type PrayerKey
} from '../../utils/prayerTimes';

interface ActiveAlertBanner {
  kind: 'adhan' | 'pre_alert';
  prayerKey: PrayerKey;
  prayerNameAr: string;
  cityNameAr: string;
  timeFormatted: string;
  voiceId?: AnyAdhanVoiceId;
  slot?: CustomAudioSlot;
  dismissed: boolean;
}

/**
 * Global Adhan scheduler mounted once at app root.
 * - Uses Capacitor LocalNotifications (plus native Android AlarmManager -> AdhanAlarmService
 *   for full-volume USAGE_ALARM MP3 playback even when the app is completely closed).
 * - Zero in-app JS scheduling timers (no setTimeout/setInterval waiting for prayer times).
 * - Zero late-adhan blocking or missed-prayer skipping.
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

  // Re-sync Capacitor LocalNotifications & native Android full-year alarms whenever settings/city change
  useEffect(() => {
    void prewarmSelectedAdhanVoices(settings);
    void syncNativeAdhanNotifications(settings, new Date(), { forceRebuild: true });
  }, [
    settings.cityId,
    settings.enabled,
    settings.preAlertEnabled,
    settings.regularVoice,
    settings.fajrVoice,
    settings.volume,
    settings.hijriOffsetDays
  ]);

  // Refresh scheduled window when app returns to foreground (event-driven, no polling timers)
  useEffect(() => {
    const refreshSchedule = () => {
      void syncNativeAdhanNotifications(settingsRef.current, new Date());
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshSchedule();
      }
    };
    window.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', refreshSchedule);
    return () => {
      window.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', refreshSchedule);
    };
  }, []);

  // React directly to Capacitor LocalNotifications events (no JS prayer timers)
  useEffect(() => {
    if (typeof window === 'undefined' || !Capacitor.isNativePlatform()) {
      return;
    }

    const handleNotification = (notification: LocalNotificationSchema) => {
      const extra = (notification?.extra || {}) as Record<string, unknown>;
      const kind = extra.kind;
      if (kind !== 'adhan' && kind !== 'pre_alert') return;

      const prayerKey = (typeof extra.prayerKey === 'string' ? extra.prayerKey : 'dhuhr') as PrayerKey;
      const prayerNameAr = typeof extra.prayerNameAr === 'string' ? extra.prayerNameAr : 'الصلاة';
      const cityNameAr = typeof extra.cityNameAr === 'string' ? extra.cityNameAr : 'المغرب';
      const timeFormatted = typeof extra.timeFormatted === 'string' ? extra.timeFormatted : '';
      const cfg = settingsRef.current;
      const slot: CustomAudioSlot = prayerKey === 'fajr' ? 'fajr' : 'regular';
      const voiceId = prayerKey === 'fajr' ? cfg.fajrVoice : cfg.regularVoice;

      setBanner({
        kind,
        prayerKey,
        prayerNameAr,
        cityNameAr,
        timeFormatted,
        voiceId,
        slot,
        dismissed: false
      });

      // On Android APK, AdhanAlarmService owns audio playback for adhan on USAGE_ALARM.
      // Only play in WebView on non-Android native platforms when the notification fires.
      if (!isNativeAndroidPlatform() && kind === 'adhan' && voiceId !== 'silent') {
        void adhanPlayer.playVoice({
          voiceId,
          slot,
          mode: 'adhan',
          prayerKey,
          prayerNameAr,
          volume: cfg.volume
        });
      }
    };

    let disposed = false;
    let receivedHandle: { remove: () => Promise<void> } | null = null;
    let actionHandle: { remove: () => Promise<void> } | null = null;

    void LocalNotifications.addListener('localNotificationReceived', handleNotification)
      .then((h) => {
        if (disposed) {
          void h.remove();
        } else {
          receivedHandle = h;
        }
      })
      .catch(() => undefined);

    void LocalNotifications.addListener('localNotificationActionPerformed', (ev) => {
      handleNotification(ev.notification);
    })
      .then((h) => {
        if (disposed) {
          void h.remove();
        } else {
          actionHandle = h;
        }
      })
      .catch(() => undefined);

    return () => {
      disposed = true;
      void receivedHandle?.remove();
      void actionHandle?.remove();
    };
  }, []);

  // Auto-hide 5-minute reminder banner after 45s (Adhan banner stays until stopped/closed)
  useEffect(() => {
    if (!banner || banner.kind !== 'pre_alert' || banner.dismissed) return;
    const t = window.setTimeout(() => setBanner(null), 45_000);
    return () => window.clearTimeout(t);
  }, [banner]);

  // Keep Stop button synchronized while native AdhanAlarmService is playing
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
        title: `حان وقت صلاة ${banner.prayerNameAr} — ${banner.cityNameAr}`,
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
    const cityLabel = banner?.cityNameAr || 'المغرب';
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
                  <span>الأذان يشتغل الآن — مدينة {cityLabel}</span>
                </>
              ) : playback.error ? (
                <span className="text-amber-200">{playback.error}</span>
              ) : (
                <span>مدينة {cityLabel} · حي على الصلاة</span>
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
            {banner?.prayerNameAr} بعد {PRE_ALERT_MINUTES} دقائق
          </div>
          <div className="text-[11px] text-amber-800 dark:text-amber-200/80 font-mono tabular-nums">
            الساعة {banner?.timeFormatted} · {banner?.cityNameAr || 'المغرب'}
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
