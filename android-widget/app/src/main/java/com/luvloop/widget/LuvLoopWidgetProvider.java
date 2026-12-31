package com.luvloop.widget;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;

public final class LuvLoopWidgetProvider extends AppWidgetProvider {
    private static final int JOB_ID = 683204;
    private static final long REFRESH_MS = 15 * 60 * 1000L;

    @Override public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        scheduleRefresh(context);
        WidgetUpdater.update(context, null, "Refreshing your monthly score…");
        WidgetUpdateReceiver.request(context);
    }

    @Override public void onEnabled(Context context) { scheduleRefresh(context); }

    @Override public void onDisabled(Context context) {
        JobScheduler scheduler = context.getSystemService(JobScheduler.class);
        if (scheduler != null) scheduler.cancel(JOB_ID);
    }

    private static void scheduleRefresh(Context context) {
        JobScheduler scheduler = context.getSystemService(JobScheduler.class);
        if (scheduler == null) return;
        ComponentName service = new ComponentName(context, WidgetRefreshJobService.class);
        JobInfo job = new JobInfo.Builder(JOB_ID, service)
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPersisted(true)
                .setPeriodic(REFRESH_MS)
                .build();
        scheduler.schedule(job);
    }
}
