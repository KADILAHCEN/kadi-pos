import {
  DEFAULT_MOROCCO_CITY_ID,
  MOROCCO_CITIES,
  type PrayerKey
} from './prayerTimes';

export type RegularAdhanVoiceId =
  | 'morocco'
  | 'makkah'
  | 'madinah'
  | 'short_alert'
  | 'silent'
  | 'custom';

export type FajrAdhanVoiceId =
  | 'fajr_makkah'
  | 'fajr_madinah'
  | 'morocco'
  | 'makkah'
  | 'madinah'
  | 'short_alert'
  | 'silent'
  | 'custom';

export type AnyAdhanVoiceId = RegularAdhanVoiceId | FajrAdhanVoiceId;

export interface AdhanVoiceOption<T extends string = string> {
  id: T;
  labelAr: string;
  labelEn: string;
  subtitleAr: string;
  src?: string;
  isCustom?: boolean;
  isSilent?: boolean;
}

export const REGULAR_ADHAN_VOICES: AdhanVoiceOption<RegularAdhanVoiceId>[] = [
  {
    id: 'morocco',
    labelAr: 'مؤذن مغربي',
    labelEn: 'Moroccan Muezzin',
    subtitleAr: 'أذان مغربي (مسجد الحسن الثاني) · أوفلاين',
    src: '/audio/adhan/morocco.mp3'
  },
  {
    id: 'makkah',
    labelAr: 'أذان مكة',
    labelEn: 'Makkah Adhan',
    subtitleAr: 'المسجد الحرام · أوفلاين',
    src: '/audio/adhan/makkah.mp3'
  },
  {
    id: 'madinah',
    labelAr: 'أذان المدينة',
    labelEn: 'Madinah Adhan',
    subtitleAr: 'المسجد النبوي · أوفلاين',
    src: '/audio/adhan/madinah.mp3'
  },
  {
    id: 'short_alert',
    labelAr: 'تنبيه قصير',
    labelEn: 'Short Chime',
    subtitleAr: 'نغمة تنبيه هادئة قصيرة · أوفلاين',
    src: '/audio/adhan/short_alert.mp3'
  },
  {
    id: 'silent',
    labelAr: 'صامت',
    labelEn: 'Silent',
    subtitleAr: 'تنبيه على الشاشة فقط بلا صوت',
    isSilent: true
  },
  {
    id: 'custom',
    labelAr: 'صوت من التيليفون',
    labelEn: 'Custom Phone Audio',
    subtitleAr: 'اختر ملف MP3 من جهازك ويبقى محفوظاً',
    isCustom: true
  }
];

export const FAJR_ADHAN_VOICES: AdhanVoiceOption<FajrAdhanVoiceId>[] = [
  {
    id: 'fajr_makkah',
    labelAr: 'أذان الفجر - مكة',
    labelEn: 'Makkah Fajr Adhan',
    subtitleAr: 'الصلاة خير من النوم · الشيخ علي ملا · أوفلاين',
    src: '/audio/adhan/fajr_makkah.mp3'
  },
  {
    id: 'fajr_madinah',
    labelAr: 'أذان الفجر - المدينة',
    labelEn: 'Madinah Fajr Adhan',
    subtitleAr: 'الصلاة خير من النوم · المسجد النبوي · أوفلاين',
    src: '/audio/adhan/fajr_madinah.mp3'
  },
  {
    id: 'morocco',
    labelAr: 'مؤذن مغربي',
    labelEn: 'Moroccan Muezzin',
    subtitleAr: 'أذان مغربي · أوفلاين',
    src: '/audio/adhan/morocco.mp3'
  },
  {
    id: 'makkah',
    labelAr: 'أذان مكة',
    labelEn: 'Makkah Adhan',
    subtitleAr: 'المسجد الحرام · أوفلاين',
    src: '/audio/adhan/makkah.mp3'
  },
  {
    id: 'madinah',
    labelAr: 'أذان المدينة',
    labelEn: 'Madinah Adhan',
    subtitleAr: 'المسجد النبوي · أوفلاين',
    src: '/audio/adhan/madinah.mp3'
  },
  {
    id: 'short_alert',
    labelAr: 'تنبيه قصير',
    labelEn: 'Short Chime',
    subtitleAr: 'نغمة تنبيه هادئة قصيرة · أوفلاين',
    src: '/audio/adhan/short_alert.mp3'
  },
  {
    id: 'silent',
    labelAr: 'صامت',
    labelEn: 'Silent',
    subtitleAr: 'تنبيه على الشاشة فقط بلا صوت',
    isSilent: true
  },
  {
    id: 'custom',
    labelAr: 'صوت من التيليفون',
    labelEn: 'Custom Phone Audio',
    subtitleAr: 'اختر ملف MP3 خاص بالفجر من جهازك',
    isCustom: true
  }
];

export interface PrayerSettings {
  cityId: string;
  enabled: boolean;
  preAlertEnabled: boolean; // 5 minutes before prayer
  regularVoice: RegularAdhanVoiceId;
  fajrVoice: FajrAdhanVoiceId;
  customRegularFileName: string;
  customFajrFileName: string;
  volume: number; // 0..1
  hijriOffsetDays: number; // -2..+2 moon-sighting adjustment
}

export const DEFAULT_PRAYER_SETTINGS: PrayerSettings = {
  cityId: DEFAULT_MOROCCO_CITY_ID,
  enabled: true,
  preAlertEnabled: true,
  regularVoice: 'morocco',
  fajrVoice: 'fajr_makkah',
  customRegularFileName: '',
  customFajrFileName: '',
  volume: 0.9,
  hijriOffsetDays: 0
};

const SETTINGS_KEY = 'kadi_prayer_settings_v1';
const FIRED_LOG_KEY = 'kadi_prayer_fired_log_v1';
const SETTINGS_EVENT = 'kadi:prayer-settings-changed';

export function loadPrayerSettings(): PrayerSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_PRAYER_SETTINGS };
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_PRAYER_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<PrayerSettings>;
    return {
      cityId:
        typeof parsed.cityId === 'string' && MOROCCO_CITIES.some((c) => c.id === parsed.cityId)
          ? parsed.cityId
          : DEFAULT_PRAYER_SETTINGS.cityId,
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_PRAYER_SETTINGS.enabled,
      preAlertEnabled:
        typeof parsed.preAlertEnabled === 'boolean'
          ? parsed.preAlertEnabled
          : DEFAULT_PRAYER_SETTINGS.preAlertEnabled,
      regularVoice: REGULAR_ADHAN_VOICES.some((v) => v.id === parsed.regularVoice)
        ? (parsed.regularVoice as RegularAdhanVoiceId)
        : DEFAULT_PRAYER_SETTINGS.regularVoice,
      fajrVoice: FAJR_ADHAN_VOICES.some((v) => v.id === parsed.fajrVoice)
        ? (parsed.fajrVoice as FajrAdhanVoiceId)
        : DEFAULT_PRAYER_SETTINGS.fajrVoice,
      customRegularFileName:
        typeof parsed.customRegularFileName === 'string' ? parsed.customRegularFileName : '',
      customFajrFileName:
        typeof parsed.customFajrFileName === 'string' ? parsed.customFajrFileName : '',
      volume:
        typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
          ? Math.min(1, Math.max(0.1, parsed.volume))
          : DEFAULT_PRAYER_SETTINGS.volume,
      hijriOffsetDays:
        typeof parsed.hijriOffsetDays === 'number' && Number.isFinite(parsed.hijriOffsetDays)
          ? Math.max(-2, Math.min(2, Math.round(parsed.hijriOffsetDays)))
          : DEFAULT_PRAYER_SETTINGS.hijriOffsetDays
    };
  } catch {
    return { ...DEFAULT_PRAYER_SETTINGS };
  }
}

export function getSelectedAdhanAudioUrls(settings: PrayerSettings = loadPrayerSettings()): string[] {
  const urls = new Set<string>(['/audio/adhan/short_alert.mp3']);
  const regOpt = REGULAR_ADHAN_VOICES.find((v) => v.id === settings.regularVoice);
  if (regOpt?.src) urls.add(regOpt.src);
  const fajrOpt = FAJR_ADHAN_VOICES.find((v) => v.id === settings.fajrVoice);
  if (fajrOpt?.src) urls.add(fajrOpt.src);
  return Array.from(urls);
}

/**
 * Caches only the user's chosen Adhan voices + short chime in the Cache API (`kadi-adhan-audio`)
 * so offline playback works 100% without forcing a 4.2MB precache of unused voices on initial install.
 */
export async function prewarmSelectedAdhanVoices(
  settings: PrayerSettings = loadPrayerSettings()
): Promise<void> {
  if (typeof window === 'undefined' || typeof caches === 'undefined' || typeof fetch !== 'function') {
    return;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  try {
    const cache = await caches.open('kadi-adhan-audio');
    const urls = getSelectedAdhanAudioUrls(settings);
    await Promise.all(
      urls.map(async (url) => {
        const hit = await cache.match(url);
        if (hit) return;
        const res = await fetch(url, { credentials: 'same-origin' });
        if (res.ok) {
          await cache.put(url, res);
        }
      })
    );
  } catch {
    // ignore storage / offline cache errors
  }
}

export function savePrayerSettings(patch: Partial<PrayerSettings>): PrayerSettings {
  const next = { ...loadPrayerSettings(), ...patch };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(SETTINGS_EVENT, { detail: next }));
    } catch {
      // ignore storage quota failures
    }
    void prewarmSelectedAdhanVoices(next);
  }
  return next;
}

export function subscribePrayerSettings(cb: (settings: PrayerSettings) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => cb(loadPrayerSettings());
  window.addEventListener(SETTINGS_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(SETTINGS_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}

export function hasPrayerEventFired(eventId: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem(FIRED_LOG_KEY);
    if (!raw) return false;
    const map = JSON.parse(raw) as Record<string, number>;
    return Boolean(map[eventId]);
  } catch {
    return false;
  }
}

export function markPrayerEventFired(eventId: string): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(FIRED_LOG_KEY);
    const map = (raw ? JSON.parse(raw) : {}) as Record<string, number>;
    const now = Date.now();
    // Prune entries older than 3 days
    for (const [k, ts] of Object.entries(map)) {
      if (now - ts > 3 * 86_400_000) delete map[k];
    }
    map[eventId] = now;
    window.localStorage.setItem(FIRED_LOG_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

// =========================================================================
// IndexedDB Storage for Custom MP3 Files ("صوت من التيليفون")
// Persists large MP3 files offline across restarts (separate slots for regular & Fajr)
// =========================================================================

const AUDIO_DB_NAME = 'kadi_adhan_audio_db';
const AUDIO_STORE_NAME = 'custom_audio';

export type CustomAudioSlot = 'regular' | 'fajr';

interface StoredCustomAudio {
  slot: CustomAudioSlot;
  fileName: string;
  mimeType: string;
  blob: Blob;
  savedAt: number;
}

function openAudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(AUDIO_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(AUDIO_STORE_NAME)) {
        db.createObjectStore(AUDIO_STORE_NAME, { keyPath: 'slot' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open audio database'));
  });
}

export async function saveCustomAdhanAudio(slot: CustomAudioSlot, file: File): Promise<string> {
  const db = await openAudioDb();
  const record: StoredCustomAudio = {
    slot,
    fileName: file.name || 'custom-adhan.mp3',
    mimeType: file.type || 'audio/mpeg',
    blob: file,
    savedAt: Date.now()
  };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(AUDIO_STORE_NAME, 'readwrite');
    tx.objectStore(AUDIO_STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to save audio file'));
  });

  if (slot === 'regular') {
    savePrayerSettings({ regularVoice: 'custom', customRegularFileName: record.fileName });
  } else {
    savePrayerSettings({ fajrVoice: 'custom', customFajrFileName: record.fileName });
  }
  return record.fileName;
}

export async function loadCustomAdhanAudio(slot: CustomAudioSlot): Promise<StoredCustomAudio | null> {
  try {
    const db = await openAudioDb();
    return await new Promise<StoredCustomAudio | null>((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE_NAME, 'readonly');
      const req = tx.objectStore(AUDIO_STORE_NAME).get(slot);
      req.onsuccess = () => resolve((req.result as StoredCustomAudio) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteCustomAdhanAudio(slot: CustomAudioSlot): Promise<void> {
  try {
    const db = await openAudioDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE_NAME, 'readwrite');
      tx.objectStore(AUDIO_STORE_NAME).delete(slot);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
  if (slot === 'regular') {
    savePrayerSettings({ customRegularFileName: '', regularVoice: 'morocco' });
  } else {
    savePrayerSettings({ customFajrFileName: '', fajrVoice: 'fajr_makkah' });
  }
}

// =========================================================================
// Singleton Audio Playback Engine
// =========================================================================

export interface AdhanPlaybackState {
  isPlaying: boolean;
  mode: 'idle' | 'adhan' | 'preview' | 'pre_alert';
  slot: CustomAudioSlot | null;
  voiceId: string | null;
  prayerKey: PrayerKey | null;
  prayerNameAr: string | null;
  error: string | null;
}

const IDLE_STATE: AdhanPlaybackState = {
  isPlaying: false,
  mode: 'idle',
  slot: null,
  voiceId: null,
  prayerKey: null,
  prayerNameAr: null,
  error: null
};

class AdhanPlayerController {
  private audio: HTMLAudioElement | null = null;
  private activeObjectUrl: string | null = null;
  private state: AdhanPlaybackState = { ...IDLE_STATE };
  private listeners = new Set<(state: AdhanPlaybackState) => void>();

  getState(): AdhanPlaybackState {
    return this.state;
  }

  subscribe(listener: (state: AdhanPlaybackState) => void): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(next: AdhanPlaybackState) {
    this.state = next;
    for (const l of this.listeners) {
      l(next);
    }
  }

  private audioUnlocked = false;

  unlockOnUserGesture() {
    if (this.audioUnlocked || typeof window === 'undefined') return;
    this.audioUnlocked = true;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        if (ctx.state === 'suspended') {
          void ctx.resume().catch(() => undefined);
        }
        window.setTimeout(() => {
          void ctx.close().catch(() => undefined);
        }, 250);
      }
    } catch {
      // ignore
    }
  }

  private registerMediaSession(prayerNameAr: string | null) {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      if (typeof MediaMetadata !== 'undefined') {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: prayerNameAr ? `أذان صلاة ${prayerNameAr}` : 'الأذان — Kadi POS',
          artist: 'صفرو · المغرب',
          album: 'Kadi POS'
        });
      }
      navigator.mediaSession.setActionHandler('stop', () => this.stop());
      navigator.mediaSession.setActionHandler('pause', () => this.stop());
    } catch {
      // ignore unsupported MediaSession handlers
    }
  }

  private cleanupAudio() {
    if (this.audio) {
      try {
        this.audio.pause();
        this.audio.currentTime = 0;
        this.audio.src = '';
      } catch {
        // ignore
      }
      this.audio = null;
    }
    if (this.activeObjectUrl) {
      try {
        URL.revokeObjectURL(this.activeObjectUrl);
      } catch {
        // ignore
      }
      this.activeObjectUrl = null;
    }
    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      try {
        navigator.mediaSession.setActionHandler('stop', null);
        navigator.mediaSession.setActionHandler('pause', null);
      } catch {
        // ignore
      }
    }
  }

  stop() {
    this.cleanupAudio();
    this.emit({ ...IDLE_STATE });
  }

  async playVoice(options: {
    voiceId: AnyAdhanVoiceId;
    slot: CustomAudioSlot;
    mode: 'adhan' | 'preview';
    prayerKey?: PrayerKey;
    prayerNameAr?: string;
    volume?: number;
  }): Promise<boolean> {
    this.cleanupAudio();
    const { voiceId, slot, mode, prayerKey = null, prayerNameAr = null, volume = 0.9 } = options;

    if (voiceId === 'silent') {
      this.emit({ ...IDLE_STATE });
      return false;
    }

    let audioSrc = '';
    if (voiceId === 'custom') {
      const saved = await loadCustomAdhanAudio(slot);
      if (!saved?.blob) {
        this.emit({
          ...IDLE_STATE,
          error:
            slot === 'fajr'
              ? 'لم تقم باختيار ملف صوتي للفجر بعد.'
              : 'لم تقم باختيار ملف صوتي من الهاتف بعد.'
        });
        return false;
      }
      this.activeObjectUrl = URL.createObjectURL(saved.blob);
      audioSrc = this.activeObjectUrl;
    } else {
      const pool = slot === 'fajr' ? FAJR_ADHAN_VOICES : REGULAR_ADHAN_VOICES;
      const found = pool.find((v) => v.id === voiceId) || REGULAR_ADHAN_VOICES.find((v) => v.id === voiceId);
      audioSrc = found?.src || '/audio/adhan/morocco.mp3';
    }

    const audio = new Audio(audioSrc);
    audio.volume = Math.min(1, Math.max(0.05, volume));
    audio.preload = 'auto';
    this.audio = audio;

    audio.onended = () => {
      if (this.audio === audio) {
        this.cleanupAudio();
        this.emit({ ...IDLE_STATE });
      }
    };
    audio.onerror = () => {
      if (this.audio === audio) {
        this.cleanupAudio();
        this.emit({
          ...IDLE_STATE,
          error: 'تعذر تشغيل ملف الصوت. تأكد من صلاحية الملف.'
        });
      }
    };

    this.emit({
      isPlaying: true,
      mode,
      slot,
      voiceId,
      prayerKey,
      prayerNameAr,
      error: null
    });
    this.registerMediaSession(prayerNameAr);

    try {
      await audio.play();
      return true;
    } catch {
      this.cleanupAudio();
      this.emit({
        ...IDLE_STATE,
        error: 'المتصفح منع التشغيل التلقائي — اضغط للتشغيل أو فعّل الصوت.'
      });
      return false;
    }
  }

  async playShortPreAlert(prayerKey: PrayerKey, prayerNameAr: string, volume = 0.75): Promise<boolean> {
    this.cleanupAudio();
    const audio = new Audio('/audio/adhan/short_alert.mp3');
    audio.volume = Math.min(1, Math.max(0.05, volume));
    this.audio = audio;
    audio.onended = () => {
      if (this.audio === audio) {
        this.cleanupAudio();
        this.emit({ ...IDLE_STATE });
      }
    };
    audio.onerror = () => {
      if (this.audio === audio) {
        this.cleanupAudio();
        this.emit({ ...IDLE_STATE });
      }
    };
    this.emit({
      isPlaying: true,
      mode: 'pre_alert',
      slot: null,
      voiceId: 'short_alert',
      prayerKey,
      prayerNameAr,
      error: null
    });
    try {
      await audio.play();
      return true;
    } catch {
      this.cleanupAudio();
      this.emit({ ...IDLE_STATE });
      return false;
    }
  }
}

export const adhanPlayer = new AdhanPlayerController();

/**
 * Show an OS / browser notification using the active Service Worker when available.
 */
export async function showPrayerNotification(title: string, body: string, tag: string): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const opts: NotificationOptions = {
    body,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag,
    silent: true,
    requireInteraction: true
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        try {
          await reg.showNotification(title, {
            ...opts,
            actions: [{ action: 'stop-adhan', title: 'إيقاف الأذان' }]
          } as NotificationOptions);
          return;
        } catch {
          await reg.showNotification(title, opts);
          return;
        }
      }
    }
    new Notification(title, opts);
  } catch {
    // ignore permission / browser restrictions
  }
}
