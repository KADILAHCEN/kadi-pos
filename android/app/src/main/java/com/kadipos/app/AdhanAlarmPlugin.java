package com.kadipos.app;

import android.Manifest;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(
    name = "AdhanAlarm",
    permissions = {
        @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS })
    }
)
public class AdhanAlarmPlugin extends Plugin {
    private static final String PREFS_NAME = "kadi_adhan_native_prefs";
    private static final String KEY_ALARMS_JSON = "scheduled_alarms_json";

    @PluginMethod
    public void scheduleAlarms(PluginCall call) {
        JSArray alarms = call.getArray("alarms");
        if (alarms == null) {
            call.reject("Missing alarms array");
            return;
        }
        Context ctx = getContext();
        cancelAllStoredAlarms(ctx);

        try {
            SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            prefs.edit().putString(KEY_ALARMS_JSON, alarms.toString()).apply();
            int count = applyAlarmsFromJsonArray(ctx, alarms);
            JSObject ret = new JSObject();
            ret.put("scheduled", count);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to schedule Adhan alarms: " + e.getMessage());
        }
    }

    @PluginMethod
    public void cancelAlarms(PluginCall call) {
        Context ctx = getContext();
        cancelAllStoredAlarms(ctx);
        JSObject ret = new JSObject();
        ret.put("ok", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void stopAdhan(PluginCall call) {
        Context ctx = getContext();
        try {
            Intent stopIntent = new Intent(ctx, AdhanAlarmService.class);
            stopIntent.setAction(AdhanAlarmService.ACTION_STOP);
            ctx.startService(stopIntent);
        } catch (Exception ignored) {
            // Service not running
        }
        JSObject ret = new JSObject();
        ret.put("ok", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        call.resolve(buildStatusObject(getContext()));
    }

    @PluginMethod
    public void requestPermissions(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (getPermissionState("notifications") != PermissionState.GRANTED) {
                requestPermissionForAlias("notifications", call, "notificationsPermsCallback");
                return;
            }
        }
        call.resolve(buildStatusObject(getContext()));
    }

    @PermissionCallback
    private void notificationsPermsCallback(PluginCall call) {
        call.resolve(buildStatusObject(getContext()));
    }

    @PluginMethod
    public void openExactAlarmSettings(PluginCall call) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                Intent intent = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM);
                intent.setData(Uri.parse("package:" + getContext().getPackageName()));
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(intent);
            }
            JSObject ret = new JSObject();
            ret.put("ok", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.resolve(new JSObject().put("ok", false));
        }
    }

    @PluginMethod
    public void openBatteryOptimizationSettings(PluginCall call) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                intent.setData(Uri.parse("package:" + getContext().getPackageName()));
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(intent);
            }
            call.resolve(new JSObject().put("ok", true));
        } catch (Exception e) {
            try {
                Intent fallback = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(fallback);
                call.resolve(new JSObject().put("ok", true));
            } catch (Exception ignored) {
                call.resolve(new JSObject().put("ok", false));
            }
        }
    }

    private static JSObject buildStatusObject(Context ctx) {
        boolean notifGranted = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            notifGranted = ContextCompat.checkSelfPermission(
                ctx,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED;
        }

        boolean exactAlarmAllowed = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            exactAlarmAllowed = am != null && am.canScheduleExactAlarms();
        }

        boolean batteryIgnored = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
            batteryIgnored = pm != null && pm.isIgnoringBatteryOptimizations(ctx.getPackageName());
        }

        JSObject status = new JSObject();
        status.put("notificationGranted", notifGranted);
        status.put("exactAlarmAllowed", exactAlarmAllowed);
        status.put("batteryOptimizationIgnored", batteryIgnored);
        return status;
    }

    public static void rescheduleFromStorage(Context ctx) {
        try {
            SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String raw = prefs.getString(KEY_ALARMS_JSON, "[]");
            JSONArray arr = new JSONArray(raw);
            applyAlarmsFromJsonArray(ctx, arr);
        } catch (Exception ignored) {
            // ignore corrupted prefs
        }
    }

    private static void cancelAllStoredAlarms(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am != null) {
            try {
                SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                String raw = prefs.getString(KEY_ALARMS_JSON, "[]");
                JSONArray arr = new JSONArray(raw);
                int piFlags = PendingIntent.FLAG_NO_CREATE |
                    (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject obj = arr.optJSONObject(i);
                    if (obj == null) continue;
                    int id = obj.optInt("id", 0);
                    if (id <= 0) continue;
                    Intent intent = new Intent(ctx, AdhanAlarmReceiver.class);
                    PendingIntent pi = PendingIntent.getBroadcast(ctx, id, intent, piFlags);
                    if (pi != null) {
                        am.cancel(pi);
                        pi.cancel();
                    }
                }
            } catch (Exception ignored) {
                // ignore
            }
        }
        ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .remove(KEY_ALARMS_JSON)
            .apply();
    }

    private static int applyAlarmsFromJsonArray(Context ctx, JSONArray alarms) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return 0;

        long nowMs = System.currentTimeMillis();
        int scheduledCount = 0;
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT |
            (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);

        for (int i = 0; i < alarms.length(); i++) {
            JSONObject obj = alarms.optJSONObject(i);
            if (obj == null) continue;
            int id = obj.optInt("id", 15000 + i);
            long atMs = obj.optLong("atMs", 0L);
            if (atMs <= nowMs + 5_000L) continue;

            Intent intent = new Intent(ctx, AdhanAlarmReceiver.class);
            intent.putExtra(AdhanAlarmService.EXTRA_ALARM_ID, id);
            intent.putExtra(AdhanAlarmService.EXTRA_TITLE, obj.optString("title", "حان وقت الصلاة — صفرو"));
            intent.putExtra(AdhanAlarmService.EXTRA_BODY, obj.optString("body", "حي على الصلاة"));
            intent.putExtra(AdhanAlarmService.EXTRA_VOICE, obj.optString("voice", "morocco"));
            intent.putExtra(AdhanAlarmService.EXTRA_KIND, obj.optString("kind", "adhan"));
            intent.putExtra(AdhanAlarmService.EXTRA_VOLUME, (float) obj.optDouble("volume", 0.9));

            PendingIntent pendingIntent = PendingIntent.getBroadcast(ctx, id, intent, piFlags);

            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP && "adhan".equals(obj.optString("kind", "adhan"))) {
                    Intent showIntent = new Intent(ctx, MainActivity.class);
                    PendingIntent showPi = PendingIntent.getActivity(ctx, id, showIntent, piFlags);
                    AlarmManager.AlarmClockInfo info = new AlarmManager.AlarmClockInfo(atMs, showPi);
                    am.setAlarmClock(info, pendingIntent);
                } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMs, pendingIntent);
                } else {
                    am.setExact(AlarmManager.RTC_WAKEUP, atMs, pendingIntent);
                }
                scheduledCount++;
            } catch (SecurityException se) {
                // Fallback if exact alarm permission was revoked on Android 12+
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMs, pendingIntent);
                } else {
                    am.set(AlarmManager.RTC_WAKEUP, atMs, pendingIntent);
                }
                scheduledCount++;
            }
        }
        return scheduledCount;
    }
}
