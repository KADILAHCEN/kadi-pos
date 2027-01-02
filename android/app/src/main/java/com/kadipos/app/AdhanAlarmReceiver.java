package com.kadipos.app;

import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Log;
import androidx.core.content.ContextCompat;

public class AdhanAlarmReceiver extends BroadcastReceiver {
    private static final String TAG = "AdhanAlarmReceiver";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;

        String action = intent.getAction();
        if (AdhanAlarmService.ACTION_STOP.equals(action)) {
            Log.i(TAG, "Stop action received from notification/receiver");
            AdhanAlarmService.stopServiceSafely(context);
            return;
        }
        if (AdhanAlarmService.ACTION_DISMISS_TASK.equals(action)) {
            int notifId = intent.getIntExtra(AdhanAlarmService.EXTRA_ALARM_ID, 0);
            if (notifId > 0) {
                try {
                    NotificationManager nm = (NotificationManager) context.getApplicationContext()
                        .getSystemService(Context.NOTIFICATION_SERVICE);
                    if (nm != null) {
                        nm.cancel(notifId);
                    }
                } catch (Exception ignored) {
                    // ignore
                }
            }
            return;
        }

        String kind = intent.getStringExtra(AdhanAlarmService.EXTRA_KIND);
        int alarmId = intent.getIntExtra(AdhanAlarmService.EXTRA_ALARM_ID, 0);
        boolean isTask = AdhanAlarmService.KIND_TASK.equals(kind);
        boolean isTestAlarm = alarmId == 19999;

        // Always start playback when the alarm fires (do not skip late prayers)

        // Hold a handoff WakeLock until AdhanAlarmService takes over and starts MediaPlayer.
        // Do NOT release it here in finally{} to avoid Doze CPU sleep before onStartCommand runs.
        AdhanAlarmService.acquireHandoffWakeLock(context);

        try {
            Intent serviceIntent = new Intent(context, AdhanAlarmService.class);
            serviceIntent.setAction(AdhanAlarmService.ACTION_PLAY);
            serviceIntent.putExtra(AdhanAlarmService.EXTRA_ALARM_ID, alarmId);
            serviceIntent.putExtra(
                AdhanAlarmService.EXTRA_TITLE,
                intent.getStringExtra(AdhanAlarmService.EXTRA_TITLE)
            );
            serviceIntent.putExtra(
                AdhanAlarmService.EXTRA_BODY,
                intent.getStringExtra(AdhanAlarmService.EXTRA_BODY)
            );
            serviceIntent.putExtra(
                AdhanAlarmService.EXTRA_VOICE,
                intent.getStringExtra(AdhanAlarmService.EXTRA_VOICE)
            );
            serviceIntent.putExtra(AdhanAlarmService.EXTRA_KIND, kind);
            serviceIntent.putExtra(
                AdhanAlarmService.EXTRA_VOLUME,
                intent.getFloatExtra(AdhanAlarmService.EXTRA_VOLUME, 0.9f)
            );

            ContextCompat.startForegroundService(context, serviceIntent);
            Log.i(TAG, "Started AdhanAlarmService for alarmId=" + alarmId);
        } catch (Exception e) {
            Log.e(TAG, "Failed to start AdhanAlarmService foreground service", e);
            AdhanAlarmService.releaseHandoffWakeLock();
        }

        // Rule 6: Immediately schedule the next prayer from the full-year stored schedule
        if (!isTask && !isTestAlarm) {
            AdhanAlarmPlugin.scheduleNextFromYearStorage(context);
        }
    }
}
