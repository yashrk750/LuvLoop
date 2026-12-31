package com.luvloop.widget;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.LinearLayout;
import android.widget.Toast;
import android.webkit.CookieManager;

public final class MainActivity extends Activity {
    private static final int PICK_PHOTO = 601;
    private WebView web;
    private ValueCallback<Uri[]> fileChoice;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final java.util.concurrent.atomic.AtomicBoolean checkingAlerts = new java.util.concurrent.atomic.AtomicBoolean(false);
    private final Runnable checkAlerts = new Runnable() {
        @Override public void run() {
            if (NativeAlerts.enabled(MainActivity.this) && checkingAlerts.compareAndSet(false, true)) {
                new Thread(() -> {
                    try { NativeAlerts.check(getApplicationContext()); }
                    finally { checkingAlerts.set(false); }
                }).start();
            }
            handler.postDelayed(this, 8000);
        }
    };

    @Override protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.rgb(255, 245, 247));
        getWindow().setNavigationBarColor(Color.rgb(255, 245, 247));
        int flags = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        if (android.os.Build.VERSION.SDK_INT >= 26) flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        getWindow().getDecorView().setSystemUiVisibility(flags);

        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setBackgroundColor(Color.rgb(255, 245, 247));
        page.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });

        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        long versionCode = 0;
        try {
            android.content.pm.PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), 0);
            versionCode = android.os.Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode;
        } catch (android.content.pm.PackageManager.NameNotFoundException ignored) { }
        web.getSettings().setUserAgentString(web.getSettings().getUserAgentString() + " LuvLoopAndroid/1 LuvLoopVersion/" + versionCode);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if ("luvloop-app".equalsIgnoreCase(uri.getScheme())) {
                    if ("signout".equals(uri.getHost())) {
                        SessionStore.clear(MainActivity.this);
                        NativeAlerts.disable(MainActivity.this);
                        WidgetUpdater.update(MainActivity.this, null, "Open LuvLoop and sign in to connect this widget.");
                        return true;
                    }
                    if ("theme".equals(uri.getHost())) {
                        new Thread(() -> WidgetUpdater.refresh(getApplicationContext())).start();
                        return true;
                    }
                    if ("widget".equals(uri.getHost()) || "notifications".equals(uri.getHost())) {
                        try {
                            String cookies = CookieManager.getInstance().getCookie(WidgetApi.BASE_URL);
                            boolean connected = false;
                            if (cookies != null) {
                                for (String part : cookies.split(";")) {
                                    String cookie = part.trim();
                                    if (cookie.startsWith("luvloop=")) { SessionStore.save(MainActivity.this, cookie); connected = true; }
                                }
                            }
                            if (!connected) { Toast.makeText(MainActivity.this, "Please sign in to LuvLoop again.", Toast.LENGTH_SHORT).show(); return true; }
                            Intent destination = new Intent(MainActivity.this, "notifications".equals(uri.getHost()) ? NotificationsActivity.class : WidgetSettingsActivity.class);
                            startActivity(destination);
                        } catch (Exception error) {
                            Toast.makeText(MainActivity.this, "Please sign in to LuvLoop again.", Toast.LENGTH_SHORT).show();
                        }
                    }
                    return true;
                }
                if ("https".equalsIgnoreCase(uri.getScheme()) && "luvloop-me.vercel.app".equalsIgnoreCase(uri.getHost())) return false;
                if ("https".equalsIgnoreCase(uri.getScheme()) || "http".equalsIgnoreCase(uri.getScheme())) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
                    catch (ActivityNotFoundException error) { Toast.makeText(MainActivity.this, "No browser available.", Toast.LENGTH_SHORT).show(); }
                }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileChoice != null) fileChoice.onReceiveValue(null);
                fileChoice = callback;
                try { startActivityForResult(params.createIntent(), PICK_PHOTO); }
                catch (ActivityNotFoundException error) { fileChoice = null; callback.onReceiveValue(null); }
                return true;
            }
        });
        page.addView(web, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        setContentView(page);
        if (savedInstanceState == null || web.restoreState(savedInstanceState) == null) web.loadUrl(WidgetApi.BASE_URL);
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == PICK_PHOTO && fileChoice != null) {
            fileChoice.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
            fileChoice = null;
        }
    }

    @Override protected void onResume() {
        super.onResume();
        handler.post(checkAlerts);
        if (SessionStore.read(this) != null) new Thread(() -> WidgetUpdater.refresh(getApplicationContext())).start();
    }

    @Override protected void onPause() {
        handler.removeCallbacks(checkAlerts);
        super.onPause();
    }

    @Override protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (web != null) web.saveState(outState);
    }

    @Override public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        if (fileChoice != null) fileChoice.onReceiveValue(null);
        if (web != null) { ((ViewGroup) web.getParent()).removeView(web); web.destroy(); }
        super.onDestroy();
    }

    private int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }
}
