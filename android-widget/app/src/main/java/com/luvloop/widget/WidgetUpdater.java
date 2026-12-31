package com.luvloop.widget;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.view.View;
import android.widget.RemoteViews;

final class WidgetUpdater {
    private WidgetUpdater() {}

    static void refresh(Context context) {
        String cookie = SessionStore.read(context);
        if (cookie == null) {
            update(context, null, "Open LuvLoop and sign in to connect this widget.");
            return;
        }
        try {
            WidgetApi.ScoreSnapshot score = WidgetApi.fetch(cookie);
            Bitmap photo = score.photo == null ? null : WidgetApi.themePhoto(cookie, score.photo, score.themeUpdated);
            update(context, score, null, photo);
        }
        catch (Exception error) { update(context, null, error.getMessage() == null ? "Could not refresh. Tap to try again." : error.getMessage()); }
    }

    static void update(Context context, WidgetApi.ScoreSnapshot score, String message) {
        update(context, score, message, null);
    }

    private static void update(Context context, WidgetApi.ScoreSnapshot score, String message, Bitmap photo) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName provider = new ComponentName(context, LuvLoopWidgetProvider.class);
        int[] ids = manager.getAppWidgetIds(provider);
        if (ids.length == 0) return;
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.score_widget);
        String accent = score == null ? "rose" : score.accent;
        int background = Color.parseColor("#fff7fa"), ink = Color.parseColor("#3a2430"), muted = Color.parseColor("#7a6170"), primary = Color.parseColor("#b31d5c");
        if ("magenta".equals(accent)) { background = Color.parseColor("#fff4fa"); ink = Color.parseColor("#48213a"); muted = Color.parseColor("#755168"); primary = Color.parseColor("#c00064"); }
        if ("plum".equals(accent)) { background = Color.parseColor("#1b1520"); ink = Color.parseColor("#f3eaf3"); muted = Color.parseColor("#c5b5c7"); primary = Color.parseColor("#e6a1ef"); }
        if ("sunset".equals(accent)) { background = Color.parseColor("#fff8e9"); ink = Color.parseColor("#482e20"); muted = Color.parseColor("#775d43"); primary = Color.parseColor("#a94818"); }
        views.setInt(R.id.widget_root, "setBackgroundColor", Color.TRANSPARENT);
        views.setImageViewBitmap(R.id.widget_photo, backgroundImage(background, photo));
        views.setViewVisibility(R.id.widget_photo, View.VISIBLE);
        views.setTextColor(R.id.widget_title, primary);
        views.setTextColor(R.id.widget_refresh, primary);
        views.setTextColor(R.id.widget_open, primary);
        views.setTextColor(R.id.widget_user_score, primary);
        views.setTextColor(R.id.widget_partner_score, primary);
        views.setTextColor(R.id.widget_user_name, ink);
        views.setTextColor(R.id.widget_partner_name, ink);
        views.setTextColor(R.id.widget_month, muted);
        views.setTextColor(R.id.widget_leader, muted);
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
        Intent openIntent = new Intent(context, MainActivity.class);
        PendingIntent open = PendingIntent.getActivity(context, 4101, openIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Intent refreshIntent = new Intent(context, WidgetUpdateReceiver.class).setAction(WidgetUpdateReceiver.ACTION_REFRESH);
        PendingIntent refresh = PendingIntent.getBroadcast(context, 4102, refreshIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        views.setOnClickPendingIntent(R.id.widget_open, open);
        views.setOnClickPendingIntent(R.id.widget_root, open);
        views.setOnClickPendingIntent(R.id.widget_refresh, refresh);
        manager.updateAppWidget(provider, views);
    }

    private static Bitmap backgroundImage(int color, Bitmap photo) {
        int width = 480, height = 280;
        Bitmap bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        RectF bounds = new RectF(0, 0, width, height);
        if (photo != null) {
            float scale = Math.max((float) width / photo.getWidth(), (float) height / photo.getHeight());
            float w = photo.getWidth() * scale, h = photo.getHeight() * scale;
            RectF image = new RectF((width-w)/2, (height-h)/2, (width+w)/2, (height+h)/2);
            canvas.save();
            android.graphics.Path clip = new android.graphics.Path();
            clip.addRoundRect(bounds, 24, 24, android.graphics.Path.Direction.CW);
            canvas.clipPath(clip);
            canvas.drawBitmap(photo, null, image, paint);
            paint.setColor(color); paint.setAlpha(220);
            canvas.drawRect(bounds, paint);
            canvas.restore();
        } else {
            paint.setColor(color);
            canvas.drawRoundRect(bounds, 24, 24, paint);
        }
        return bitmap;
    }
}
