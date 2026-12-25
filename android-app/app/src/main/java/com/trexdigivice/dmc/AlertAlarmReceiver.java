package com.trexdigivice.dmc;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import org.json.JSONObject;

/**
 * Periodic background check (every 15 min) that refreshes the Home Screen Widget
 * and sends a phone notification whenever the Digimon calls for attention.
 */
public class AlertAlarmReceiver extends BroadcastReceiver {
    public static final String CHANNEL_ID = "digivice_calls";
    private static final int NOTIF_ID = 2039;

    public static void ensureChannel(Context ctx) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            NotificationChannel ch = new NotificationChannel(
                    CHANNEL_ID, "數碼獸呼叫提醒", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("肚餓、筋力空、未關燈、受傷或便便堆積時發送通知");
            nm.createNotificationChannel(ch);
        }
    }

    public static void schedule(Context ctx) {
        try {
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            Intent intent = new Intent(ctx, AlertAlarmReceiver.class);
            PendingIntent pi = PendingIntent.getBroadcast(
                    ctx, 8801, intent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            long interval = 15L * 60L * 1000L;
            am.setInexactRepeating(
                    AlarmManager.RTC_WAKEUP,
                    System.currentTimeMillis() + interval,
                    interval,
                    pi);
        } catch (Exception ignored) {}
    }

    @Override
    public void onReceive(Context ctx, Intent intent) {
        ensureChannel(ctx);
        JSONObject state = DigiviceStateStore.loadOrCreate(ctx);
        DigiviceStateStore.lightTick(state, System.currentTimeMillis());
        DigiviceStateStore.saveRaw(ctx, state.toString());
        DigiviceWidgetProvider.refreshAll(ctx);

        String alert = DigiviceStateStore.getAlertSummary(state);
        SharedPreferences p = DigiviceStateStore.prefs(ctx);
        if (alert.isEmpty()) {
            p.edit().putString(DigiviceStateStore.KEY_LAST_ALERT_NOTIF, "").apply();
            return;
        }
        String last = p.getString(DigiviceStateStore.KEY_LAST_ALERT_NOTIF, "");
        if (alert.equals(last) || alert.contains("熟睡")) {
            return;
        }
        p.edit().putString(DigiviceStateStore.KEY_LAST_ALERT_NOTIF, alert).apply();

        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            JSONObject pet = state.optJSONObject("active");
            String speciesId = pet != null ? pet.optString("speciesId", "egg_v1") : "egg_v1";
            DigiviceStateStore.SpMeta sp = DigiviceStateStore.getMeta(speciesId);

            Intent launch = new Intent(ctx, MainActivity.class);
            PendingIntent pi = PendingIntent.getActivity(
                    ctx, 200, launch,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

            Notification n = new Notification.Builder(ctx, CHANNEL_ID)
                    .setSmallIcon(R.drawable.ic_stat_digivice)
                    .setContentTitle("暴龍機呼叫：" + sp.nameZh)
                    .setContentText(alert)
                    .setContentIntent(pi)
                    .setAutoCancel(true)
                    .build();
            nm.notify(NOTIF_ID, n);
        } catch (Exception ignored) {}
    }
}
