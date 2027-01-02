package com.kadipos.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.util.Log;
import androidx.core.app.NotificationCompat;

public class AdhanAlarmService extends Service {
    private static final String TAG = "AdhanAlarmService";

    public static final String ACTION_PLAY = "com.kadipos.app.action.PLAY_ADHAN";
    public static final String ACTION_STOP = "com.kadipos.app.action.STOP_ADHAN";
    public static final String ACTION_DISMISS_TASK = "com.kadipos.app.action.DISMISS_TASK";

    public static final String EXTRA_ALARM_ID = "alarm_id";
    public static final String EXTRA_TITLE = "title";
    public static final String EXTRA_BODY = "body";
    public static final String EXTRA_VOICE = "voice";
    public static final String EXTRA_KIND = "kind";
    public static final String EXTRA_VOLUME = "volume";
    public static final String EXTRA_TRIGGER_AT_MS = "trigger_at_ms";

    public static final String KIND_TASK = "task";

    public static final String CHANNEL_ID = "kadi_adhan_native_alarm_v2";
    public static final String TASK_CHANNEL_ID = "kadi_daily_tasks_alarm_v2";
    public static final int FOREGROUND_NOTIF_ID = 14999;

    private static final String[] LEGACY_CHANNEL_IDS = new String[] {
        "kadi_adhan_native_alarm",
        "kadi_adhan_alerts",
        "kadi_daily_tasks_alarm",
        "kadi_daily_tasks_alerts"
    };

    private static final String VOLUME_PREFS_NAME = "kadi_adhan_native_prefs";
    private static final String KEY_HAS_SAVED_ALARM_VOL = "has_saved_stream_alarm_volume";
    private static final String KEY_SAVED_ALARM_VOL = "saved_stream_alarm_volume";

    private static final Object HANDOFF_LOCK = new Object();
    private static final Object VOLUME_LOCK = new Object();
    private static PowerManager.WakeLock handoffWakeLock;
    private static volatile boolean isPlayingNow = false;

    private MediaPlayer mediaPlayer;
    private PowerManager.WakeLock wakeLock;
    private AudioManager audioManager;
    private AudioFocusRequest audioFocusRequest;
    private boolean hasAudioFocus = false;
    private boolean activeKeepNotification = false;

    public static boolean isCurrentlyPlaying() {
        return isPlayingNow;
    }

    public static void migrateNotificationChannels(Context ctx) {
        if (ctx == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        try {
            NotificationManager manager = (NotificationManager) ctx.getApplicationContext()
                .getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager == null) return;

            for (String legacyId : LEGACY_CHANNEL_IDS) {
                try {
                    if (manager.getNotificationChannel(legacyId) != null) {
                        manager.deleteNotificationChannel(legacyId);
                        Log.i(TAG, "Deleted legacy notification channel: " + legacyId);
                    }
                } catch (Exception ignored) {
                    // ignore
                }
            }

            if (manager.getNotificationChannel(CHANNEL_ID) == null) {
                NotificationChannel adhanChannel = new NotificationChannel(
                    CHANNEL_ID,
                    "الأذان الكامل (صامت — الصوت عبر المنبّه)",
                    NotificationManager.IMPORTANCE_HIGH
                );
                adhanChannel.setDescription("إشعار صامت للأذان بينما يُشغَّل الصوت كاملاً عبر قناة المنبّه");
                adhanChannel.enableVibration(true);
                adhanChannel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                adhanChannel.setSound(null, null);
                manager.createNotificationChannel(adhanChannel);
            }

            if (manager.getNotificationChannel(TASK_CHANNEL_ID) == null) {
                NotificationChannel taskChannel = new NotificationChannel(
                    TASK_CHANNEL_ID,
                    "تذكيرات مهام اليوم (صامت — الصوت عبر المنبّه)",
                    NotificationManager.IMPORTANCE_HIGH
                );
                taskChannel.setDescription("إشعارات صامتة للمهام اليومية بينما يُشغَّل التنبيه عبر قناة المنبّه");
                taskChannel.enableVibration(true);
                taskChannel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                taskChannel.setSound(null, null);
                manager.createNotificationChannel(taskChannel);
            }
        } catch (Exception e) {
            Log.w(TAG, "Failed migrating notification channels", e);
        }
    }

    private static void saveAndApplyAlarmStreamVolume(Context ctx, float appVolume) {
        if (ctx == null) return;
        float clamped = Math.max(0.1f, Math.min(1.0f, appVolume));
        synchronized (VOLUME_LOCK) {
            try {
                Context appCtx = ctx.getApplicationContext();
                AudioManager am = (AudioManager) appCtx.getSystemService(Context.AUDIO_SERVICE);
                if (am == null) return;

                SharedPreferences prefs = appCtx.getSharedPreferences(VOLUME_PREFS_NAME, Context.MODE_PRIVATE);
                int maxVol = am.getStreamMaxVolume(AudioManager.STREAM_ALARM);
                if (maxVol <= 0) return;

                if (!prefs.getBoolean(KEY_HAS_SAVED_ALARM_VOL, false)) {
                    int previousVol = am.getStreamVolume(AudioManager.STREAM_ALARM);
                    prefs.edit()
                        .putBoolean(KEY_HAS_SAVED_ALARM_VOL, true)
                        .putInt(KEY_SAVED_ALARM_VOL, previousVol)
                        .apply();
                }

                int targetVol = Math.max(1, Math.min(maxVol, Math.round(maxVol * clamped)));
                am.setStreamVolume(AudioManager.STREAM_ALARM, targetVol, 0);
                Log.i(TAG, "Applied STREAM_ALARM volume=" + targetVol + "/" + maxVol + " (appVol=" + clamped + ")");
            } catch (SecurityException se) {
                Log.w(TAG, "Cannot adjust STREAM_ALARM volume due to DND policy", se);
            } catch (Exception e) {
                Log.w(TAG, "Failed applying STREAM_ALARM volume", e);
            }
        }
    }

    public static void restoreAlarmStreamVolume(Context ctx) {
        if (ctx == null) return;
        synchronized (VOLUME_LOCK) {
            try {
                Context appCtx = ctx.getApplicationContext();
                SharedPreferences prefs = appCtx.getSharedPreferences(VOLUME_PREFS_NAME, Context.MODE_PRIVATE);
                if (!prefs.getBoolean(KEY_HAS_SAVED_ALARM_VOL, false)) return;

                int previousVol = prefs.getInt(KEY_SAVED_ALARM_VOL, -1);
                prefs.edit()
                    .remove(KEY_HAS_SAVED_ALARM_VOL)
                    .remove(KEY_SAVED_ALARM_VOL)
                    .apply();

                if (previousVol < 0) return;
                AudioManager am = (AudioManager) appCtx.getSystemService(Context.AUDIO_SERVICE);
                if (am == null) return;

                int maxVol = am.getStreamMaxVolume(AudioManager.STREAM_ALARM);
                int safePrev = Math.max(0, Math.min(maxVol, previousVol));
                am.setStreamVolume(AudioManager.STREAM_ALARM, safePrev, 0);
                Log.i(TAG, "Restored previous STREAM_ALARM volume=" + safePrev + "/" + maxVol);
            } catch (SecurityException se) {
                Log.w(TAG, "Cannot restore STREAM_ALARM volume due to DND policy", se);
            } catch (Exception e) {
                Log.w(TAG, "Failed restoring STREAM_ALARM volume", e);
            }
        }
    }

    private final AudioManager.OnAudioFocusChangeListener focusChangeListener = focusChange -> {
        if (focusChange == AudioManager.AUDIOFOCUS_LOSS) {
            stopPlaybackAndSelf();
        }
    };

    public static void acquireHandoffWakeLock(Context ctx) {
        if (ctx == null) return;
        synchronized (HANDOFF_LOCK) {
            try {
                if (handoffWakeLock != null && handoffWakeLock.isHeld()) {
                    handoffWakeLock.release();
                }
                PowerManager pm = (PowerManager) ctx.getApplicationContext()
                    .getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    handoffWakeLock = pm.newWakeLock(
                        PowerManager.PARTIAL_WAKE_LOCK,
                        "kadipos:adhan_handoff_wl"
                    );
                    handoffWakeLock.setReferenceCounted(false);
                    handoffWakeLock.acquire(30_000L);
                }
            } catch (Exception e) {
                Log.w(TAG, "Unable to acquire handoff WakeLock", e);
                handoffWakeLock = null;
            }
        }
    }

    public static void releaseHandoffWakeLock() {
        synchronized (HANDOFF_LOCK) {
            try {
                if (handoffWakeLock != null && handoffWakeLock.isHeld()) {
                    handoffWakeLock.release();
                }
            } catch (Exception ignored) {
                // ignore
            }
            handoffWakeLock = null;
        }
    }

    public static void stopServiceSafely(Context ctx) {
        if (ctx == null) return;
        Context appCtx = ctx.getApplicationContext();
        try {
            Intent stopIntent = new Intent(appCtx, AdhanAlarmService.class);
            appCtx.stopService(stopIntent);
        } catch (Exception e) {
            Log.w(TAG, "Failed stopping AdhanAlarmService", e);
        }
        try {
            NotificationManager nm = (NotificationManager) appCtx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.cancel(FOREGROUND_NOTIF_ID);
            }
        } catch (Exception ignored) {
            // ignore
        }
        isPlayingNow = false;
        restoreAlarmStreamVolume(appCtx);
        releaseHandoffWakeLock();
    }

    @Override
    public void onCreate() {
        super.onCreate();
        migrateNotificationChannels(this);
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || ACTION_STOP.equals(intent.getAction())) {
            stopPlaybackAndSelf();
            return START_NOT_STICKY;
        }

        migrateNotificationChannels(this);

        int alarmId = intent.getIntExtra(EXTRA_ALARM_ID, 0);
        String title = intent.getStringExtra(EXTRA_TITLE);
        String body = intent.getStringExtra(EXTRA_BODY);
        String voice = intent.getStringExtra(EXTRA_VOICE);
        String kind = intent.getStringExtra(EXTRA_KIND);
        float volume = intent.getFloatExtra(EXTRA_VOLUME, 0.9f);
        boolean isTask = KIND_TASK.equals(kind);

        if (isTask) {
            if (title == null || title.isEmpty()) {
                title = "تذكير مهمة — مهام اليوم";
            }
            if (body == null || body.isEmpty()) {
                body = "حان وقت المهمة";
            }
            int taskNotifId = alarmId > 0 ? alarmId : 25000;
            Notification taskNotification = buildTaskNotification(title, body, taskNotifId);
            activeKeepNotification = true;

            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    startForeground(
                        taskNotifId,
                        taskNotification,
                        ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
                    );
                } else {
                    startForeground(taskNotifId, taskNotification);
                }
            } catch (Exception e) {
                Log.e(TAG, "startForeground failed for task alarmId=" + taskNotifId, e);
                releaseHandoffWakeLock();
                stopSelf();
                return START_NOT_STICKY;
            }

            acquireWakeLock();
            playRawAdhan("short_alert", Math.max(0.2f, Math.min(1.0f, volume)));
            return START_NOT_STICKY;
        }

        activeKeepNotification = false;
        if (title == null || title.isEmpty()) {
            title = "حان وقت الصلاة — صفرو";
        }
        if (body == null || body.isEmpty()) {
            body = "حي على الصلاة";
        }
        if (voice == null || voice.isEmpty()) {
            voice = "pre_alert".equals(kind) ? "short_alert" : "morocco";
        }

        boolean isSilent = "silent".equals(voice);
        Notification notification = buildNotification(title, body, !isSilent);

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(
                    FOREGROUND_NOTIF_ID,
                    notification,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
                );
            } else {
                startForeground(FOREGROUND_NOTIF_ID, notification);
            }
        } catch (Exception e) {
            Log.e(TAG, "startForeground failed", e);
            releaseHandoffWakeLock();
            stopSelf();
            return START_NOT_STICKY;
        }

        if (isSilent) {
            releaseHandoffWakeLock();
            detachForegroundNotification();
            return START_NOT_STICKY;
        }

        acquireWakeLock();
        playRawAdhan(voice, Math.max(0.1f, Math.min(1.0f, volume)));
        return START_NOT_STICKY;
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        // Intentionally do NOT stop playback when the user removes the app from recents.
        Log.i(TAG, "App removed from recents while AdhanAlarmService active; continuing playback");
        super.onTaskRemoved(rootIntent);
    }

    private void ensureNotificationChannel() {
        migrateNotificationChannels(this);
    }

    private void ensureTaskNotificationChannel() {
        migrateNotificationChannels(this);
    }

    private Notification buildTaskNotification(String title, String body, int notifId) {
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT |
            (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);

        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openPending = PendingIntent.getActivity(this, notifId, openIntent, piFlags);

        Intent dismissIntent = new Intent(this, AdhanAlarmReceiver.class);
        dismissIntent.setAction(ACTION_DISMISS_TASK);
        dismissIntent.setPackage(getPackageName());
        dismissIntent.putExtra(EXTRA_ALARM_ID, notifId);
        PendingIntent dismissPending = PendingIntent.getBroadcast(this, notifId, dismissIntent, piFlags);

        int smallIcon = getApplicationInfo().icon != 0
            ? getApplicationInfo().icon
            : android.R.drawable.ic_lock_idle_alarm;

        return new NotificationCompat.Builder(this, TASK_CHANNEL_ID)
            .setSmallIcon(smallIcon)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(openPending)
            .setSound(null)
            .setDefaults(NotificationCompat.DEFAULT_VIBRATE)
            .setAutoCancel(true)
            .setOngoing(false)
            .addAction(android.R.drawable.ic_menu_close_clear_cancel, "إغلاق", dismissPending)
            .build();
    }

    private Notification buildNotification(String title, String body, boolean showStopAction) {
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT |
            (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);

        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openPending = PendingIntent.getActivity(this, 0, openIntent, piFlags);

        // BroadcastReceiver stop action works reliably on Android 8-15 even when app is closed
        Intent stopIntent = new Intent(this, AdhanAlarmReceiver.class);
        stopIntent.setAction(ACTION_STOP);
        stopIntent.setPackage(getPackageName());
        PendingIntent stopPending = PendingIntent.getBroadcast(this, 19998, stopIntent, piFlags);

        int smallIcon = getApplicationInfo().icon != 0
            ? getApplicationInfo().icon
            : android.R.drawable.ic_lock_idle_alarm;

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(smallIcon)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(openPending)
            .setSound(null)
            .setDefaults(NotificationCompat.DEFAULT_VIBRATE)
            .setAutoCancel(!showStopAction)
            .setOngoing(showStopAction);

        if (showStopAction) {
            builder.addAction(android.R.drawable.ic_media_pause, "إيقاف الأذان", stopPending);
            builder.setDeleteIntent(stopPending);
        }

        return builder.build();
    }

    private int resolveRawResource(String voice) {
        if ("makkah".equals(voice)) return R.raw.adhan_makkah;
        if ("madinah".equals(voice)) return R.raw.adhan_madinah;
        if ("fajr_makkah".equals(voice)) return R.raw.adhan_fajr_makkah;
        if ("fajr_madinah".equals(voice)) return R.raw.adhan_fajr_madinah;
        if ("short_alert".equals(voice)) return R.raw.adhan_short_alert;
        return R.raw.adhan_morocco;
    }

    private void requestAlarmAudioFocus() {
        if (audioManager == null) {
            audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        }
        if (audioManager == null) return;

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    .build();
                audioFocusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
                    .setAudioAttributes(attrs)
                    .setAcceptsDelayedFocusGain(false)
                    .setOnAudioFocusChangeListener(focusChangeListener)
                    .build();
                int result = audioManager.requestAudioFocus(audioFocusRequest);
                hasAudioFocus = result == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
            } else {
                int result = audioManager.requestAudioFocus(
                    focusChangeListener,
                    AudioManager.STREAM_ALARM,
                    AudioManager.AUDIOFOCUS_GAIN_TRANSIENT
                );
                hasAudioFocus = result == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
            }
        } catch (Exception e) {
            Log.w(TAG, "Audio focus request failed; continuing alarm playback", e);
        }
    }

    private void abandonAlarmAudioFocus() {
        if (audioManager == null) return;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (audioFocusRequest != null) {
                    audioManager.abandonAudioFocusRequest(audioFocusRequest);
                }
            } else {
                audioManager.abandonAudioFocus(focusChangeListener);
            }
        } catch (Exception ignored) {
            // ignore
        }
        audioFocusRequest = null;
        hasAudioFocus = false;
    }

    private void playRawAdhan(String voice, float volume) {
        releasePlayer();
        AssetFileDescriptor afd = null;
        MediaPlayer mp = null;
        try {
            int rawResId = resolveRawResource(voice);
            mp = new MediaPlayer();
            mp.setAudioAttributes(
                new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    .build()
            );
            mp.setWakeMode(getApplicationContext(), PowerManager.PARTIAL_WAKE_LOCK);

            afd = getResources().openRawResourceFd(rawResId);
            if (afd != null) {
                mp.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
            } else {
                Uri uri = Uri.parse("android.resource://" + getPackageName() + "/" + rawResId);
                mp.setDataSource(this, uri);
            }

            // Drive exact loudness from STREAM_ALARM so player volume stays at 1.0f (no double attenuation)
            mp.setVolume(1.0f, 1.0f);
            mp.setLooping(false);

            final float requestedVolume = volume;
            mp.setOnPreparedListener(player -> {
                if (this.mediaPlayer != player) return;
                requestAlarmAudioFocus();
                saveAndApplyAlarmStreamVolume(this, requestedVolume);
                try {
                    player.start();
                    isPlayingNow = true;
                    Log.i(TAG, "Native MediaPlayer started on USAGE_ALARM for voice=" + voice);
                } catch (Exception e) {
                    Log.e(TAG, "MediaPlayer start failed", e);
                    stopPlaybackAndSelf();
                } finally {
                    releaseHandoffWakeLock();
                }
            });

            mp.setOnCompletionListener(player -> {
                if (this.mediaPlayer != player) return;
                Log.i(TAG, "Native MediaPlayer completed playback");
                stopPlaybackAndSelf();
            });

            mp.setOnErrorListener((player, what, extra) -> {
                if (this.mediaPlayer != player) return true;
                Log.e(TAG, "Native MediaPlayer error what=" + what + " extra=" + extra);
                stopPlaybackAndSelf();
                return true;
            });

            this.mediaPlayer = mp;
            isPlayingNow = true;
            mp.prepareAsync();
        } catch (Exception e) {
            Log.e(TAG, "Failed preparing raw Adhan MP3 for voice=" + voice, e);
            if (mp != null) {
                try {
                    mp.release();
                } catch (Exception ignored) {
                    // ignore
                }
            }
            stopPlaybackAndSelf();
        } finally {
            if (afd != null) {
                try {
                    afd.close();
                } catch (Exception ignored) {
                    // ignore
                }
            }
        }
    }

    private void acquireWakeLock() {
        releaseWakeLock();
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "kadipos:adhan_wakelock");
                wakeLock.setReferenceCounted(false);
                wakeLock.acquire(5 * 60 * 1000L);
            }
        } catch (Exception e) {
            Log.w(TAG, "Failed to acquire playback WakeLock", e);
            wakeLock = null;
        }
    }

    private void releaseWakeLock() {
        try {
            if (wakeLock != null && wakeLock.isHeld()) {
                wakeLock.release();
            }
        } catch (Exception ignored) {
            // ignore
        }
        wakeLock = null;
    }

    private void releasePlayer() {
        if (mediaPlayer != null) {
            MediaPlayer mp = mediaPlayer;
            mediaPlayer = null;
            try {
                if (mp.isPlaying()) {
                    mp.stop();
                }
            } catch (Exception ignored) {
                // ignore
            }
            try {
                mp.reset();
            } catch (Exception ignored) {
                // ignore
            }
            try {
                mp.release();
            } catch (Exception ignored) {
                // ignore
            }
        }
        abandonAlarmAudioFocus();
    }

    private void detachForegroundNotification() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                stopForeground(STOP_FOREGROUND_DETACH);
            } else {
                stopForeground(false);
            }
        } catch (Exception ignored) {
            // ignore
        }
    }

    private void stopPlaybackAndSelf() {
        isPlayingNow = false;
        releasePlayer();
        restoreAlarmStreamVolume(this);
        releaseWakeLock();
        releaseHandoffWakeLock();
        if (activeKeepNotification) {
            detachForegroundNotification();
        } else {
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                    stopForeground(STOP_FOREGROUND_REMOVE);
                } else {
                    stopForeground(true);
                }
            } catch (Exception ignored) {
                // ignore
            }
        }
        stopSelf();
    }

    @Override
    public void onDestroy() {
        isPlayingNow = false;
        releasePlayer();
        restoreAlarmStreamVolume(this);
        releaseWakeLock();
        releaseHandoffWakeLock();
        super.onDestroy();
    }
}
