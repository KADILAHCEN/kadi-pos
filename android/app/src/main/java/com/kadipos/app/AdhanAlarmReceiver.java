package com.kadipos.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.PowerManager;

public class AdhanAlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;

        PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        PowerManager.WakeLock wl = null;
        if (pm != null) {
            wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "kadipos:adhan_receiver_wl");
            wl.acquire(10_000L);
        }

        try {
            Intent serviceIntent = new Intent(context, AdhanAlarmService.class);
            serviceIntent.setAction(AdhanAlarmService.ACTION_PLAY);
            serviceIntent.putExtra(AdhanAlarmService.EXTRA_ALARM_ID, intent.getIntExtra(AdhanAlarmService.EXTRA_ALARM_ID, 0));
            serviceIntent.putExtra(AdhanAlarmService.EXTRA_TITLE, intent.getStringExtra(AdhanAlarmService.EXTRA_TITLE));
            serviceIntent.putExtra(AdhanAlarmService.EXTRA_BODY, intent.getStringExtra(AdhanAlarmService.EXTRA_BODY));
            serviceIntent.putExtra(AdhanAlarmService.EXTRA_VOICE, intent.getStringExtra(AdhanAlarmService.EXTRA_VOICE));
            serviceIntent.putExtra(AdhanAlarmService.EXTRA_KIND, intent.getStringExtra(AdhanAlarmService.EXTRA_KIND));
            serviceIntent.putExtra(AdhanAlarmService.EXTRA_VOLUME, intent.getFloatExtra(AdhanAlarmService.EXTRA_VOLUME, 0.9f));

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(serviceIntent);
            } else {
                context.startService(serviceIntent);
            }
        } catch (Exception ignored) {
            // Best-effort wake trigger
        } finally {
            try {
                if (wl != null && wl.isHeld()) {
                    wl.release();
                }
            } catch (Exception ignored) {
                // ignore
            }
        }
    }
}
