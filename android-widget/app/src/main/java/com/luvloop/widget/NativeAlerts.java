package com.luvloop.widget;

import android.app.job.JobScheduler;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

final class NativeAlerts {
    static final int JOB_ID = 683205;
    private static final String CHANNEL = "luvloop_updates";
    private NativeAlerts() {}

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences("luvloop_alerts", Context.MODE_PRIVATE);
    }

    static boolean enabled(Context context) { return prefs(context).getBoolean("enabled", false); }

    static void enable(Context context) throws Exception {
        String cookie = SessionStore.read(context);
        if (cookie == null) throw new IllegalStateException("Sign in to LuvLoop first.");
        long latest = WidgetApi.notifications(cookie, null).getLong("latest");
        createChannel(context);
        prefs(context).edit().putLong("cursor", latest).putBoolean("enabled", true).apply();
        JobScheduler scheduler = context.getSystemService(JobScheduler.class);
        JobInfo job = new JobInfo.Builder(JOB_ID, new ComponentName(context, WidgetRefreshJobService.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true)
                .setPeriodic(15 * 60 * 1000L).build();
        if (scheduler == null || scheduler.schedule(job) != JobScheduler.RESULT_SUCCESS) {
            prefs(context).edit().putBoolean("enabled", false).apply();
            throw new IllegalStateException("Android could not schedule notification checks.");
        }
    }

    static void disable(Context context) {
        prefs(context).edit().clear().apply();
        JobScheduler scheduler = context.getSystemService(JobScheduler.class);
        if (scheduler != null) scheduler.cancel(JOB_ID);
    }

    static void check(Context context) {
        if (!enabled(context)) return;
        String cookie = SessionStore.read(context);
        if (cookie == null) return;
        try {
            long cursor = prefs(context).getLong("cursor", 0);
            JSONObject result = WidgetApi.notifications(cookie, cursor);
            JSONArray items = result.getJSONArray("items");
            for (int i = 0; i < items.length(); i++) {
                JSONObject item = items.getJSONObject(i);
                show(context, item.getInt("id"), item.getString("title"), item.getString("body"));
            }
            prefs(context).edit().putLong("cursor", result.getLong("latest")).apply();
        } catch (Exception ignored) { }
    }

    private static void createChannel(Context context) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager manager = context.getSystemService(NotificationManager.class);
            if (manager != null) manager.createNotificationChannel(new NotificationChannel(CHANNEL, "LuvLoop updates", NotificationManager.IMPORTANCE_DEFAULT));
        }
    }

    private static void show(Context context, int id, String title, String body) {
        createChannel(context);
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager == null || !manager.areNotificationsEnabled() && Build.VERSION.SDK_INT >= 24) return;
        PendingIntent open = PendingIntent.getActivity(context, 5000, new Intent(context, MainActivity.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder builder = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(context, CHANNEL) : new Notification.Builder(context);
        builder.setSmallIcon(R.drawable.notification_heart).setContentTitle(title).setContentText(body)
                .setStyle(new Notification.BigTextStyle().bigText(body)).setContentIntent(open).setAutoCancel(true);
        try { manager.notify(id, builder.build()); } catch (SecurityException ignored) { }
    }
}
