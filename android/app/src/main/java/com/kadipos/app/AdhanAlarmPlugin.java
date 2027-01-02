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
import android.util.Log;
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
    private static final String TAG = "AdhanAlarmPlugin";
    private static final String PREFS_NAME = "kadi_adhan_native_prefs";
    private static final String KEY_ALARMS_JSON = "scheduled_alarms_json";
    private static final String KEY_YEAR_ALARMS_JSON = "scheduled_year_alarms_json";
    private static final String KEY_ARMED_IDS_JSON = "armed_prayer_alarm_ids_json";
    private static final String KEY_TASK_ALARMS_JSON = "scheduled_task_alarms_json";
    private static final int TEST_ALARM_ID = 19999;
    private static final int MAX_ARMED_PRAYER_ALARMS = 12;

    @Override
    public void load() {
        super.load();
        AdhanAlarmService.migrateNotificationChannels(getContext());
    }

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
    public void scheduleYearAlarms(PluginCall call) {
        JSArray alarms = call.getArray("alarms");
        if (alarms == null) {
            call.reject("Missing alarms array");
            return;
        }
        Context ctx = getContext();
        cancelAllStoredAlarms(ctx);

        try {
            SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            prefs.edit().putString(KEY_YEAR_ALARMS_JSON, alarms.toString()).apply();
            int count = scheduleNextFromYearStorage(ctx);
            JSObject ret = new JSObject();
            ret.put("scheduled", count);
            ret.put("storedYearEvents", alarms.length());
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to schedule full-year Adhan alarms: " + e.getMessage());
        }
    }

    @PluginMethod
    public void refreshUpcomingFromYear(PluginCall call) {
        int count = scheduleNextFromYearStorage(getContext());
        JSObject ret = new JSObject();
        ret.put("scheduled", count);
        call.resolve(ret);
    }

    @PluginMethod
    public void scheduleTestAlarm(PluginCall call) {
        Context ctx = getContext();
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) {
            call.reject("AlarmManager unavailable");
            return;
        }

        int delaySeconds = call.getInt("delaySeconds", 60);
        if (delaySeconds < 5) delaySeconds = 5;
        if (delaySeconds > 3600) delaySeconds = 3600;

        String title = call.getString("title", "أذان تجريبي — Kadi POS");
        String body = call.getString("body", "اختبار تشغيل الأذان في الخلفية والتطبيق مغلق");
        String voice = call.getString("voice", "morocco");
        if (voice == null || voice.isEmpty() || "silent".equals(voice)) {
            voice = "morocco";
        }
        double rawVolume = call.getDouble("volume", 0.9);
        float volume = (float) Math.max(0.1, Math.min(1.0, rawVolume));

        cancelTestAlarmInternal(ctx);

        long triggerAtMs = System.currentTimeMillis() + (delaySeconds * 1000L);
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT |
            (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);

        Intent intent = new Intent(ctx, AdhanAlarmReceiver.class);
        intent.setAction(AdhanAlarmService.ACTION_PLAY);
        intent.setPackage(ctx.getPackageName());
        intent.setData(Uri.parse("kadipos://adhan/test"));
        intent.putExtra(AdhanAlarmService.EXTRA_ALARM_ID, TEST_ALARM_ID);
        intent.putExtra(AdhanAlarmService.EXTRA_TITLE, title);
        intent.putExtra(AdhanAlarmService.EXTRA_BODY, body);
        intent.putExtra(AdhanAlarmService.EXTRA_VOICE, voice);
        intent.putExtra(AdhanAlarmService.EXTRA_KIND, "adhan");
        intent.putExtra(AdhanAlarmService.EXTRA_VOLUME, volume);

        PendingIntent pendingIntent = PendingIntent.getBroadcast(ctx, TEST_ALARM_ID, intent, piFlags);

        boolean usedExactAlarm = false;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                Intent showIntent = new Intent(ctx, MainActivity.class);
                showIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                PendingIntent showPi = PendingIntent.getActivity(ctx, TEST_ALARM_ID, showIntent, piFlags);
                AlarmManager.AlarmClockInfo info = new AlarmManager.AlarmClockInfo(triggerAtMs, showPi);
                am.setAlarmClock(info, pendingIntent);
                usedExactAlarm = true;
            } else {
                am.setExact(AlarmManager.RTC_WAKEUP, triggerAtMs, pendingIntent);
                usedExactAlarm = true;
            }
            Log.i(TAG, "Scheduled native test Adhan in " + delaySeconds + "s (voice=" + voice + ")");
        } catch (SecurityException se) {
            Log.w(TAG, "Exact alarm permission revoked; falling back for test alarm", se);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pendingIntent);
            } else {
                am.set(AlarmManager.RTC_WAKEUP, triggerAtMs, pendingIntent);
            }
        } catch (Exception e) {
            call.reject("Failed to schedule test Adhan: " + e.getMessage());
            return;
        }

        JSObject ret = new JSObject();
        ret.put("ok", true);
        ret.put("triggerAtMs", triggerAtMs);
        ret.put("usedExactAlarm", usedExactAlarm);
        ret.put("voice", voice);
        call.resolve(ret);
    }

    @PluginMethod
    public void cancelTestAlarm(PluginCall call) {
        cancelTestAlarmInternal(getContext());
        call.resolve(new JSObject().put("ok", true));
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
    public void scheduleTaskAlarms(PluginCall call) {
        JSArray alarms = call.getArray("alarms");
        if (alarms == null) {
            call.reject("Missing alarms array");
            return;
        }
        Context ctx = getContext();
        cancelAllStoredTaskAlarms(ctx);

        try {
            SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            prefs.edit().putString(KEY_TASK_ALARMS_JSON, alarms.toString()).apply();
            int count = applyTaskAlarmsFromJsonArray(ctx, alarms);
            JSObject ret = new JSObject();
            ret.put("scheduled", count);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to schedule task alarms: " + e.getMessage());
        }
    }

    @PluginMethod
    public void cancelTaskAlarms(PluginCall call) {
        cancelAllStoredTaskAlarms(getContext());
        JSObject ret = new JSObject();
        ret.put("ok", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void playAdhanNow(PluginCall call) {
        Context ctx = getContext();
        AdhanAlarmService.migrateNotificationChannels(ctx);

        String title = call.getString("title", "حان وقت الصلاة — صفرو");
        String body = call.getString("body", "حي على الصلاة");
        String voice = call.getString("voice", "morocco");
        String kind = call.getString("kind", "adhan");
        if (voice == null || voice.isEmpty() || "silent".equals(voice)) {
            voice = "pre_alert".equals(kind) ? "short_alert" : "morocco";
        }
        double rawVolume = call.getDouble("volume", 0.9);
        float volume = (float) Math.max(0.1, Math.min(1.0, rawVolume));

        AdhanAlarmService.acquireHandoffWakeLock(ctx);
        try {
            Intent serviceIntent = new Intent(ctx, AdhanAlarmService.class);
            serviceIntent.setAction(AdhanAlarmService.ACTION_PLAY);
            serviceIntent.putExtra(AdhanAlarmService.EXTRA_ALARM_ID, 0);
            serviceIntent.putExtra(AdhanAlarmService.EXTRA_TITLE, title);
            serviceIntent.putExtra(AdhanAlarmService.EXTRA_BODY, body);
            serviceIntent.putExtra(AdhanAlarmService.EXTRA_VOICE, voice);
            serviceIntent.putExtra(AdhanAlarmService.EXTRA_KIND, kind);
            serviceIntent.putExtra(AdhanAlarmService.EXTRA_VOLUME, volume);
            ContextCompat.startForegroundService(ctx, serviceIntent);
            call.resolve(new JSObject().put("ok", true));
        } catch (Exception e) {
            AdhanAlarmService.releaseHandoffWakeLock();
            Log.e(TAG, "playAdhanNow failed", e);
            call.resolve(new JSObject().put("ok", false));
        }
    }

    @PluginMethod
    public void isPlaying(PluginCall call) {
        call.resolve(new JSObject().put("playing", AdhanAlarmService.isCurrentlyPlaying()));
    }

    @PluginMethod
    public void stopAdhan(PluginCall call) {
        AdhanAlarmService.stopServiceSafely(getContext());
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
        int fromYear = scheduleNextFromYearStorage(ctx);
        if (fromYear <= 0) {
            try {
                SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                String raw = prefs.getString(KEY_ALARMS_JSON, "[]");
                JSONArray arr = new JSONArray(raw);
                applyAlarmsFromJsonArray(ctx, arr);
            } catch (Exception ignored) {
                // ignore corrupted prefs
            }
        }
        try {
            SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String rawTasks = prefs.getString(KEY_TASK_ALARMS_JSON, "[]");
            JSONArray taskArr = new JSONArray(rawTasks);
            applyTaskAlarmsFromJsonArray(ctx, taskArr);
        } catch (Exception ignored) {
            // ignore corrupted prefs
        }
    }

    public static int scheduleNextFromYearStorage(Context ctx) {
        if (ctx == null) return 0;
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return 0;

        cancelArmedPrayerAlarmsOnly(ctx);

        try {
            SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String rawYear = prefs.getString(KEY_YEAR_ALARMS_JSON, "[]");
            JSONArray yearArr = new JSONArray(rawYear);
            if (yearArr.length() == 0) return 0;

            long nowMs = System.currentTimeMillis();
            int scheduledCount = 0;
            JSONArray armedIds = new JSONArray();
            int piFlags = PendingIntent.FLAG_UPDATE_CURRENT |
                (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);

            for (int i = 0; i < yearArr.length() && scheduledCount < MAX_ARMED_PRAYER_ALARMS; i++) {
                JSONObject obj = yearArr.optJSONObject(i);
                if (obj == null) continue;
                long atMs = obj.optLong("atMs", obj.optLong("t", 0L));
                if (atMs <= nowMs + 1_000L) continue;

                int id = 15000 + scheduledCount;
                String kind = obj.optString("kind", "a".equals(obj.optString("k", "a")) ? "adhan" : "pre_alert");
                String title = obj.optString("title", obj.optString("n", "حان وقت الصلاة"));
                String body = obj.optString("body", obj.optString("b", "حي على الصلاة"));
                String voice = obj.optString("voice", obj.optString("v", "pre_alert".equals(kind) ? "short_alert" : "morocco"));
                float volume = (float) obj.optDouble("volume", obj.optDouble("vol", 0.9));

                Intent intent = new Intent(ctx, AdhanAlarmReceiver.class);
                intent.setAction(AdhanAlarmService.ACTION_PLAY);
                intent.setPackage(ctx.getPackageName());
                intent.setData(Uri.parse("kadipos://adhan/" + id));
                intent.putExtra(AdhanAlarmService.EXTRA_ALARM_ID, id);
                intent.putExtra(AdhanAlarmService.EXTRA_TRIGGER_AT_MS, atMs);
                intent.putExtra(AdhanAlarmService.EXTRA_TITLE, title);
                intent.putExtra(AdhanAlarmService.EXTRA_BODY, body);
                intent.putExtra(AdhanAlarmService.EXTRA_VOICE, voice);
                intent.putExtra(AdhanAlarmService.EXTRA_KIND, kind);
                intent.putExtra(AdhanAlarmService.EXTRA_VOLUME, volume);

                PendingIntent pendingIntent = PendingIntent.getBroadcast(ctx, id, intent, piFlags);

                try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                        Intent showIntent = new Intent(ctx, MainActivity.class);
                        showIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                        PendingIntent showPi = PendingIntent.getActivity(ctx, id, showIntent, piFlags);
                        AlarmManager.AlarmClockInfo info = new AlarmManager.AlarmClockInfo(atMs, showPi);
                        am.setAlarmClock(info, pendingIntent);
                    } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                        am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMs, pendingIntent);
                    } else {
                        am.setExact(AlarmManager.RTC_WAKEUP, atMs, pendingIntent);
                    }
                    armedIds.put(id);
                    scheduledCount++;
                } catch (SecurityException se) {
                    Log.w(TAG, "Exact alarm permission denied; using fallback for id=" + id, se);
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMs, pendingIntent);
                    } else {
                        am.set(AlarmManager.RTC_WAKEUP, atMs, pendingIntent);
                    }
                    armedIds.put(id);
                    scheduledCount++;
                }
            }

            prefs.edit().putString(KEY_ARMED_IDS_JSON, armedIds.toString()).apply();
            Log.i(TAG, "Armed next " + scheduledCount + " exact prayer alarms from full-year schedule");
            return scheduledCount;
        } catch (Exception e) {
            Log.e(TAG, "Failed chaining next alarms from year storage", e);
            return 0;
        }
    }

    private static void cancelArmedPrayerAlarmsOnly(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        try {
            SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String rawIds = prefs.getString(KEY_ARMED_IDS_JSON, "[]");
            JSONArray ids = new JSONArray(rawIds);
            int piFlags = PendingIntent.FLAG_NO_CREATE |
                (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
            for (int i = 0; i < ids.length(); i++) {
                int id = ids.optInt(i, 0);
                if (id <= 0) continue;
                Intent intent = new Intent(ctx, AdhanAlarmReceiver.class);
                intent.setAction(AdhanAlarmService.ACTION_PLAY);
                intent.setPackage(ctx.getPackageName());
                intent.setData(Uri.parse("kadipos://adhan/" + id));
                PendingIntent pi = PendingIntent.getBroadcast(ctx, id, intent, piFlags);
                if (pi != null) {
                    am.cancel(pi);
                    pi.cancel();
                }
            }
            prefs.edit().remove(KEY_ARMED_IDS_JSON).apply();
        } catch (Exception ignored) {
            // ignore
        }
    }

    private static void cancelTestAlarmInternal(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        try {
            int piFlags = PendingIntent.FLAG_NO_CREATE |
                (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
            Intent intent = new Intent(ctx, AdhanAlarmReceiver.class);
            intent.setAction(AdhanAlarmService.ACTION_PLAY);
            intent.setPackage(ctx.getPackageName());
            intent.setData(Uri.parse("kadipos://adhan/test"));
            PendingIntent pi = PendingIntent.getBroadcast(ctx, TEST_ALARM_ID, intent, piFlags);
            if (pi != null) {
                am.cancel(pi);
                pi.cancel();
            }
        } catch (Exception ignored) {
            // ignore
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
                    intent.setAction(AdhanAlarmService.ACTION_PLAY);
                    intent.setPackage(ctx.getPackageName());
                    intent.setData(Uri.parse("kadipos://adhan/" + id));
                    PendingIntent pi = PendingIntent.getBroadcast(ctx, id, intent, piFlags);
                    if (pi != null) {
                        am.cancel(pi);
                        pi.cancel();
                    }
                    // Also cancel legacy PendingIntent without data URI from older app builds
                    Intent legacyIntent = new Intent(ctx, AdhanAlarmReceiver.class);
                    legacyIntent.setAction(AdhanAlarmService.ACTION_PLAY);
                    legacyIntent.setPackage(ctx.getPackageName());
                    PendingIntent legacyPi = PendingIntent.getBroadcast(ctx, id, legacyIntent, piFlags);
                    if (legacyPi != null) {
                        am.cancel(legacyPi);
                        legacyPi.cancel();
                    }
                }
            } catch (Exception ignored) {
                // ignore
            }
        }
        cancelArmedPrayerAlarmsOnly(ctx);
        ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .remove(KEY_ALARMS_JSON)
            .remove(KEY_YEAR_ALARMS_JSON)
            .remove(KEY_ARMED_IDS_JSON)
            .apply();
    }

    private static void cancelAllStoredTaskAlarms(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am != null) {
            try {
                SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                String raw = prefs.getString(KEY_TASK_ALARMS_JSON, "[]");
                JSONArray arr = new JSONArray(raw);
                int piFlags = PendingIntent.FLAG_NO_CREATE |
                    (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject obj = arr.optJSONObject(i);
                    if (obj == null) continue;
                    int id = obj.optInt("id", 0);
                    if (id <= 0) continue;
                    Intent intent = new Intent(ctx, AdhanAlarmReceiver.class);
                    intent.setAction(AdhanAlarmService.ACTION_PLAY);
                    intent.setPackage(ctx.getPackageName());
                    intent.setData(Uri.parse("kadipos://task/" + id));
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
            .remove(KEY_TASK_ALARMS_JSON)
            .apply();
    }

    private static int applyTaskAlarmsFromJsonArray(Context ctx, JSONArray alarms) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return 0;

        long nowMs = System.currentTimeMillis();
        int scheduledCount = 0;
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT |
            (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);

        for (int i = 0; i < alarms.length(); i++) {
            JSONObject obj = alarms.optJSONObject(i);
            if (obj == null) continue;
            int id = obj.optInt("id", 25000 + i);
            long atMs = obj.optLong("atMs", 0L);
            if (atMs <= nowMs + 5_000L) continue;

            Intent intent = new Intent(ctx, AdhanAlarmReceiver.class);
            intent.setAction(AdhanAlarmService.ACTION_PLAY);
            intent.setPackage(ctx.getPackageName());
            intent.setData(Uri.parse("kadipos://task/" + id));
            intent.putExtra(AdhanAlarmService.EXTRA_ALARM_ID, id);
            intent.putExtra(AdhanAlarmService.EXTRA_TITLE, obj.optString("title", "تذكير مهمة — مهام اليوم"));
            intent.putExtra(AdhanAlarmService.EXTRA_BODY, obj.optString("body", "حان وقت المهمة"));
            intent.putExtra(AdhanAlarmService.EXTRA_VOICE, "short_alert");
            intent.putExtra(AdhanAlarmService.EXTRA_KIND, AdhanAlarmService.KIND_TASK);
            intent.putExtra(AdhanAlarmService.EXTRA_VOLUME, (float) obj.optDouble("volume", 0.9));

            PendingIntent pendingIntent = PendingIntent.getBroadcast(ctx, id, intent, piFlags);

            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                    Intent showIntent = new Intent(ctx, MainActivity.class);
                    showIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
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
                Log.w(TAG, "Exact alarm permission denied; using fallback for task id=" + id, se);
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
            intent.setAction(AdhanAlarmService.ACTION_PLAY);
            intent.setPackage(ctx.getPackageName());
            intent.setData(Uri.parse("kadipos://adhan/" + id));
            intent.putExtra(AdhanAlarmService.EXTRA_ALARM_ID, id);
            intent.putExtra(AdhanAlarmService.EXTRA_TRIGGER_AT_MS, atMs);
            intent.putExtra(AdhanAlarmService.EXTRA_TITLE, obj.optString("title", "حان وقت الصلاة"));
            intent.putExtra(AdhanAlarmService.EXTRA_BODY, obj.optString("body", "حي على الصلاة"));
            intent.putExtra(AdhanAlarmService.EXTRA_VOICE, obj.optString("voice", "morocco"));
            intent.putExtra(AdhanAlarmService.EXTRA_KIND, obj.optString("kind", "adhan"));
            intent.putExtra(AdhanAlarmService.EXTRA_VOLUME, (float) obj.optDouble("volume", 0.9));

            PendingIntent pendingIntent = PendingIntent.getBroadcast(ctx, id, intent, piFlags);

            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP && "adhan".equals(obj.optString("kind", "adhan"))) {
                    Intent showIntent = new Intent(ctx, MainActivity.class);
                    showIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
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
                Log.w(TAG, "Exact alarm permission denied; using fallback for id=" + id, se);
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
