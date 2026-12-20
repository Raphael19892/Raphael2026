package org.rega.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.ValueCallback;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** A screen that shows the Rega web app from the APK's assets, with the RegaNative bridge. */
abstract class WebHost extends Activity {
    static final String START = "file:///android_asset/www/index.html";

    WebView web;
    private boolean loaded;

    abstract int backgroundColor();

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(backgroundColor());
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(false);
        s.setGeolocationEnabled(false);
        s.setSupportZoom(false);
        s.setMediaPlaybackRequiresUserGesture(true);
        web.addJavascriptInterface(new Bridge(this), "RegaNative");
        web.setWebViewClient(new WebViewClient() {
            @SuppressWarnings("deprecation")
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return openOutside(url);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                loaded = true;
            }
        });
        setContentView(web);
        web.loadUrl(START);
    }

    /** Links to research papers or GitHub open in the browser; the app itself never leaves its assets. */
    boolean openOutside(String url) {
        if (url == null || url.startsWith("file:///android_asset/")) return false;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (ActivityNotFoundException e) {
            // nothing to open it with
        } catch (RuntimeException e) {
            // malformed link
        }
        return true;
    }

    void js(String code) {
        js(code, null);
    }

    void js(String code, ValueCallback<String> cb) {
        if (web != null) web.evaluateJavascript(code, cb);
    }

    boolean isLoaded() {
        return loaded;
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) {
            web.onResume();
            if (loaded) js("window.Rega && Rega.onResume && Rega.onResume()");
        }
    }

    @Override
    protected void onPause() {
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        // dark/light mode changed while open
        if (loaded) js("window.Rega && Rega.onResume && Rega.onResume()");
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.removeJavascriptInterface("RegaNative");
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
