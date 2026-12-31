package com.luvloop.widget;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

public final class NotificationsActivity extends Activity {
    private static final int PERMISSION = 701;
    private TextView status;
    private Button toggle;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setGravity(Gravity.CENTER_VERTICAL);
        page.setPadding(dp(28), dp(24), dp(28), dp(24));
        page.setBackgroundColor(Color.rgb(255, 245, 247));
        TextView title = new TextView(this);
        title.setText("LuvLoop notifications");
        title.setTextSize(26);
        title.setTextColor(Color.rgb(141, 32, 74));
        page.addView(title);
        status = new TextView(this);
        status.setTextSize(15);
        status.setTextColor(Color.rgb(90, 55, 70));
        status.setPadding(0, dp(12), 0, dp(18));
        page.addView(status);
        toggle = new Button(this);
        toggle.setOnClickListener(view -> toggle());
        page.addView(toggle, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        Button back = new Button(this);
        back.setText("Back to LuvLoop");
        back.setOnClickListener(view -> finish());
        page.addView(back);
        setContentView(page);
        render();
    }

    private void render() {
        boolean enabled = NativeAlerts.enabled(this);
        status.setText(enabled ? "Alerts are on. Android checks for new points, joins and rewards periodically." : "Turn on alerts to receive updates when your partner gives points, joins or responds to rewards. Android checks periodically.");
        toggle.setText(enabled ? "Turn off notifications" : "Turn on notifications");
        toggle.setEnabled(true);
    }

    private void toggle() {
        if (NativeAlerts.enabled(this)) { NativeAlerts.disable(this); render(); return; }
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, PERMISSION);
        } else enable();
    }

    @Override public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(request, permissions, results);
        if (request == PERMISSION && results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) enable();
        else if (request == PERMISSION) status.setText("Notifications were not allowed. You can allow them in Android app settings.");
    }

    private void enable() {
        toggle.setEnabled(false);
        status.setText("Connecting notifications…");
        new Thread(() -> {
            try { NativeAlerts.enable(getApplicationContext()); runOnUiThread(this::render); }
            catch (Exception error) { runOnUiThread(() -> { status.setText(error.getMessage() == null ? "Could not enable notifications." : error.getMessage()); toggle.setEnabled(true); }); }
        }).start();
    }

    private int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }
}
