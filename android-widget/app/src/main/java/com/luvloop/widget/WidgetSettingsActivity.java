package com.luvloop.widget;

import android.app.Activity;
import android.graphics.Color;
import android.content.Intent;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class WidgetSettingsActivity extends Activity {
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private LinearLayout page;
    private EditText email, password;
    private TextView status;
    private Button action;

    @Override protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.rgb(255, 245, 247));
        getWindow().setNavigationBarColor(Color.rgb(255, 245, 247));
        int systemUiFlags = android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        if (android.os.Build.VERSION.SDK_INT >= 26) systemUiFlags |= android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        getWindow().getDecorView().setSystemUiVisibility(systemUiFlags);
        showLogin();
        if (SessionStore.read(this) != null) showConnected("Signed in. Your widget is ready to refresh.");
    }

    private void showLogin() {
        page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setGravity(Gravity.CENTER_VERTICAL);
        page.setPadding(dp(28), dp(24), dp(28), dp(24));
        page.setBackgroundColor(Color.rgb(255, 245, 247));

        TextView title = new TextView(this);
        title.setText("LuvLoop widget");
        title.setTextColor(Color.rgb(141, 32, 74));
        title.setTextSize(28);
        title.setTypeface(null, android.graphics.Typeface.BOLD);
        page.addView(title, matchWrap());

        TextView intro = new TextView(this);
        intro.setText("Sign in to pin your shared monthly scores to your Android home screen.");
        intro.setTextColor(Color.rgb(119, 87, 99));
        intro.setTextSize(15);
        intro.setPadding(0, dp(8), 0, dp(18));
        page.addView(intro, matchWrap());

        email = new EditText(this);
        email.setSingleLine(true);
        email.setHint("Email");
        email.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        if (android.os.Build.VERSION.SDK_INT >= 26) email.setAutofillHints("emailAddress");
        page.addView(email, matchWrap());

        password = new EditText(this);
        password.setSingleLine(true);
        password.setHint("Password");
        password.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        if (android.os.Build.VERSION.SDK_INT >= 26) password.setAutofillHints("password");
        page.addView(password, matchWrap());

        status = new TextView(this);
        status.setTextColor(Color.rgb(141, 32, 74));
        status.setTextSize(14);
        status.setPadding(0, dp(8), 0, dp(8));
        page.addView(status, matchWrap());

        action = new Button(this);
        action.setText("Sign in");
        action.setOnClickListener(view -> signIn());
        page.addView(action, matchWrap());
        setContentView(page);
    }

    private void showConnected(String message) {
        page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setGravity(Gravity.CENTER_VERTICAL);
        page.setPadding(dp(28), dp(24), dp(28), dp(24));
        page.setBackgroundColor(Color.rgb(255, 245, 247));

        TextView title = new TextView(this);
        title.setText("Your widget is connected 💗");
        title.setTextColor(Color.rgb(141, 32, 74));
        title.setTextSize(24);
        title.setTypeface(null, android.graphics.Typeface.BOLD);
        page.addView(title, matchWrap());

        status = new TextView(this);
        status.setText(message + "\n\nTo add it: long-press an empty spot on your home screen, choose Widgets, find LuvLoop, then drag the score widget into place.");
        status.setTextColor(Color.rgb(119, 87, 99));
        status.setTextSize(15);
        status.setPadding(0, dp(12), 0, dp(20));
        page.addView(status, matchWrap());

        Button refresh = new Button(this);
        refresh.setText("Refresh score");
        refresh.setOnClickListener(view -> {
            status.setText("Refreshing your score…");
            worker.execute(() -> {
                WidgetUpdater.refresh(this);
                runOnUiThread(() -> status.setText("Score refreshed. The home-screen widget can take a moment to redraw."));
            });
        });
        page.addView(refresh, matchWrap());

        Button openSite = new Button(this);
        openSite.setText("Open LuvLoop website");
        openSite.setOnClickListener(view -> openWebsite());
        page.addView(openSite, matchWrap());

        Button signOut = new Button(this);
        signOut.setText("Sign out of widget");
        signOut.setOnClickListener(view -> {
            NativeAlerts.disable(this);
            SessionStore.clear(this);
            WidgetUpdater.update(this, null, "Open LuvLoop and sign in to connect this widget.");
            showLogin();
        });
        page.addView(signOut, matchWrap());
        setContentView(page);
        worker.execute(() -> WidgetUpdater.refresh(this));
    }

    private void signIn() {
        String typedEmail = email.getText().toString().trim();
        String typedPassword = password.getText().toString();
        if (typedEmail.isEmpty() || typedPassword.isEmpty()) {
            status.setText("Enter your email and password.");
            return;
        }
        action.setEnabled(false);
        status.setText("Signing in securely…");
        worker.execute(() -> {
            try {
                String cookie = WidgetApi.login(typedEmail, typedPassword);
                SessionStore.save(this, cookie);
                WidgetUpdater.refresh(this);
                runOnUiThread(() -> showConnected("Signed in. Your score is ready."));
            } catch (Exception error) {
                runOnUiThread(() -> {
                    status.setText(error.getMessage() == null ? "Could not sign in. Try again." : error.getMessage());
                    action.setEnabled(true);
                });
            }
        });
    }

    private void openWebsite() {
        startActivity(new Intent(this, MainActivity.class));
    }

    private LinearLayout.LayoutParams matchWrap() { return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT); }
    private int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }
}
