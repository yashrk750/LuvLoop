package com.luvloop.widget;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.widget.RemoteViews;

final class WidgetUpdater {
    private WidgetUpdater() {}

    static void refresh(Context context) {
        String cookie = SessionStore.read(context);
        if (cookie == null) {
            update(context, null, "Open LuvLoop and sign in to connect this widget.");
            return;
        }
        try { update(context, WidgetApi.fetch(cookie), null); }
        catch (Exception error) { update(context, null, error.getMessage() == null ? "Could not refresh. Tap to try again." : error.getMessage()); }
    }

    static void update(Context context, WidgetApi.ScoreSnapshot score, String message) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName provider = new ComponentName(context, LuvLoopWidgetProvider.class);
        int[] ids = manager.getAppWidgetIds(provider);
        if (ids.length == 0) return;
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.score_widget);
        if (score == null) {
            views.setTextViewText(R.id.widget_month, "LuvLoop · Monthly scoreboard");
            views.setTextViewText(R.id.widget_user_name, "Your score");
            views.setTextViewText(R.id.widget_user_score, "—");
            views.setTextViewText(R.id.widget_partner_name, "Partner score");
            views.setTextViewText(R.id.widget_partner_score, "—");
            views.setTextViewText(R.id.widget_leader, message);
        } else {
            views.setTextViewText(R.id.widget_month, score.month);
            views.setTextViewText(R.id.widget_user_name, score.userName);
            views.setTextViewText(R.id.widget_user_score, score.userScore + " pts");
            views.setTextViewText(R.id.widget_partner_name, score.partnerName);
            views.setTextViewText(R.id.widget_partner_score, score.partnerScore + " pts");
            views.setTextViewText(R.id.widget_leader, score.leader);
        }
        Intent openIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(WidgetApi.BASE_URL));
        PendingIntent open = PendingIntent.getActivity(context, 4101, openIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Intent refreshIntent = new Intent(context, WidgetUpdateReceiver.class).setAction(WidgetUpdateReceiver.ACTION_REFRESH);
        PendingIntent refresh = PendingIntent.getBroadcast(context, 4102, refreshIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        views.setOnClickPendingIntent(R.id.widget_open, open);
        views.setOnClickPendingIntent(R.id.widget_root, open);
        views.setOnClickPendingIntent(R.id.widget_refresh, refresh);
        manager.updateAppWidget(provider, views);
    }
}
