package com.luvloop.widget;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public final class WidgetUpdateReceiver extends BroadcastReceiver {
    static final String ACTION_REFRESH = "com.luvloop.widget.ACTION_REFRESH";

    static void request(Context context) {
        context.sendBroadcast(new Intent(context, WidgetUpdateReceiver.class).setAction(ACTION_REFRESH));
    }

    @Override public void onReceive(Context context, Intent intent) {
        PendingResult result = goAsync();
        Context app = context.getApplicationContext();
        new Thread(() -> {
            try { WidgetUpdater.refresh(app); }
            finally { result.finish(); }
        }, "luvloop-widget-refresh").start();
    }
}
