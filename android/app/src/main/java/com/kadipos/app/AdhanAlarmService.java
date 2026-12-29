package com.kadipos.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;

public class AdhanAlarmService extends Service {
    public static final String ACTION_PLAY = "com.kadipos.app.action.PLAY_ADHAN";
    public static final String ACTION_STOP = "com.kadipos.app.action.STOP_ADHAN";

    public static final String EXTRA_ALARM_ID = "alarm_id";
    public static final String EXTRA_TITLE = "title";
    public static final String EXTRA_BODY = "body";
    public static final String EXTRA_VOICE = "voice";
    public static final String EXTRA_KIND = "kind";
    public static final String EXTRA_VOLUME = "volume";

    public static final String CHANNEL_ID = "kadi_adhan_native_alarm";
    private static final int FOREGROUND_NOTIF_ID = 14999;

    private MediaPlayer mediaPlayer;
    private PowerManager.WakeLock wakeLock;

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

        ensureNotificationChannel();

        String title = intent.getStringExtra(EXTRA_TITLE);
        String body = intent.getStringExtra(EXTRA_BODY);
        String voice = intent.getStringExtra(EXTRA_VOICE);
        String kind = intent.getStringExtra(EXTRA_KIND);
        float volume = intent.getFloatExtra(EXTRA_VOLUME, 0.9f);
        if (title == null || title.isEmpty()) {
            title = "حان وقت الصلاة — صفرو";
        }
        if (body == null || body.isEmpty()) {
            body = "حي على الصلاة";
        }
        if (voice == null || voice.isEmpty()) {
            voice = "pre_alert".equals(kind) ? "short_alert" : "morocco";
        }

        Notification notification = buildNotification(title, body, !"silent".equals(voice));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                FOREGROUND_NOTIF_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
            );
        } else {
            startForeground(FOREGROUND_NOTIF_ID, notification);
        }

        if ("silent".equals(voice)) {
            return START_NOT_STICKY;
        }

        acquireWakeLock();
        playRawAdhan(voice, Math.max(0.1f, Math.min(1.0f, volume)));
        return START_NOT_STICKY;
    }

    private void ensureNotificationChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;
        NotificationChannel existing = manager.getNotificationChannel(CHANNEL_ID);
        if (existing != null) return;

        NotificationChannel channel = new NotificationChannel(
            CHANNEL_ID,
            "الأذان الكامل (في الخلفية)",
            NotificationManager.IMPORTANCE_HIGH
        );
        channel.setDescription("تشغيل الأذان حتى عند إغلاق التطبيق أو قفل الشاشة");
        channel.enableVibration(true);
        channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        // Channel stays silent because MediaPlayer plays the full MP3 on USAGE_ALARM stream
        channel.setSound(null, null);
        manager.createNotificationChannel(channel);
    }

    private Notification buildNotification(String title, String body, boolean showStopAction) {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT |
            (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
        PendingIntent openPending = PendingIntent.getActivity(this, 0, openIntent, piFlags);

        Intent stopIntent = new Intent(this, AdhanAlarmService.class);
        stopIntent.setAction(ACTION_STOP);
        PendingIntent stopPending = PendingIntent.getService(this, 1, stopIntent, piFlags);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(getApplicationInfo().icon)
            .setContentTitle(title)
            .setContentText(body)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(openPending)
            .setAutoCancel(!showStopAction)
            .setOngoing(showStopAction);

        if (showStopAction) {
            builder.addAction(0, "إيقاف الأذان", stopPending);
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

    private void playRawAdhan(String voice, float volume) {
        releasePlayer();
        try {
            int rawResId = resolveRawResource(voice);
            Uri uri = Uri.parse("android.resource://" + getPackageName() + "/" + rawResId);
            MediaPlayer mp = new MediaPlayer();
            mp.setAudioAttributes(
                new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    .build()
            );
            mp.setDataSource(this, uri);
            mp.setVolume(volume, volume);
            mp.setLooping(false);
            mp.setOnCompletionListener(player -> stopPlaybackAndSelf());
            mp.setOnErrorListener((player, what, extra) -> {
                stopPlaybackAndSelf();
                return true;
            });
            mp.prepare();
            mp.start();
            this.mediaPlayer = mp;
        } catch (Exception ignored) {
            stopPlaybackAndSelf();
        }
    }

    private void acquireWakeLock() {
        releaseWakeLock();
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "kadipos:adhan_wakelock");
                wakeLock.acquire(4 * 60 * 1000L);
            }
        } catch (Exception ignored) {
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
            try {
                if (mediaPlayer.isPlaying()) {
                    mediaPlayer.stop();
                }
            } catch (Exception ignored) {
                // ignore
            }
            try {
                mediaPlayer.release();
            } catch (Exception ignored) {
                // ignore
            }
            mediaPlayer = null;
        }
    }

    private void stopPlaybackAndSelf() {
        releasePlayer();
        releaseWakeLock();
        try {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } catch (Exception ignored) {
            try {
                stopForeground(true);
            } catch (Exception ignored2) {
                // ignore
            }
        }
        stopSelf();
    }

    @Override
    public void onDestroy() {
        releasePlayer();
        releaseWakeLock();
        super.onDestroy();
    }
}
