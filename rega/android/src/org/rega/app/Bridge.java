package org.rega.app;

import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Build;
import android.os.Vibrator;
import android.provider.Settings;
import android.webkit.JavascriptInterface;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * window.RegaNative: what the web app can ask of the phone.
 * Methods run on a WebView background thread; anything that touches the screen goes to the UI thread.
 */
final class Bridge {
    private final WebHost act;
    private final Context app;

    Bridge(WebHost act) {
        this.act = act;
        this.app = act.getApplicationContext();
    }

    private void ui(Runnable r) {
        act.runOnUiThread(r);
    }

    /* ---------- state ---------- */

    @JavascriptInterface
    public String info() {
        JSONObject o = new JSONObject();
        try {
            o.put("version", versionName());
            o.put("guard", GuardService.running || guardEnabledInSettings());
            o.put("passUntil", NativeStore.passUntil(app));
            o.put("passPkg", NativeStore.passPkg(app));
            o.put("targets", new JSONArray(NativeStore.targets(app)));
            o.put("night", (act.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES);
            o.put("sdk", Build.VERSION.SDK_INT);
        } catch (JSONException e) {
            // plain values only
        }
        return o.toString();
    }

    @JavascriptInterface
    public String launchInfo() {
        return act instanceof PauseActivity ? ((PauseActivity) act).launchJson() : "{}";
    }

    @JavascriptInterface
    public String stats(int days) {
        return NativeStore.statsJson(app, days, GuardService.fgPkg, GuardService.fgSince);
    }

    @JavascriptInterface
    public String load(String key) {
        return NativeStore.loadData(app, key);
    }

    @JavascriptInterface
    public boolean save(String key, String value) {
        return NativeStore.saveData(app, key, value);
    }

    /* ---------- the pass ---------- */

    /** "Let me in for N minutes": grant the pass, open the app, close the pause screen. */
    @JavascriptInterface
    public void allow(int minutes, String pkg) {
        final String p = pkg == null || pkg.length() == 0 ? NativeStore.firstTarget(app) : pkg;
        long until = System.currentTimeMillis() + Math.max(1, Math.min(minutes, 120)) * 60000L;
        NativeStore.setPass(app, p, until);
        ui(new Runnable() {
            @Override public void run() {
                PauseActivity.visible = false;
                openPackage(p);
                if (act instanceof PauseActivity) {
                    act.finish();
                    act.overridePendingTransition(0, 0);
                }
            }
        });
    }

    @JavascriptInterface
    public void setPass(int minutes) {
        NativeStore.setPass(app, "", System.currentTimeMillis() + Math.max(0, Math.min(minutes, 120)) * 60000L);
    }

    @JavascriptInterface
    public void goHome() {
        ui(new Runnable() {
            @Override public void run() {
                if (act instanceof PauseActivity) {
                    ((PauseActivity) act).leave();
                } else {
                    act.moveTaskToBack(true);
                }
            }
        });
    }

    /* ---------- settings ---------- */

    @JavascriptInterface
    public String targets() {
        return new JSONArray(NativeStore.targets(app)).toString();
    }

    @JavascriptInterface
    public void setTargets(String csv) {
        NativeStore.setTargets(app, csv);
    }

    @JavascriptInterface
    public String installed(String csv) {
        JSONArray out = new JSONArray();
        PackageManager pm = app.getPackageManager();
        for (String p : NativeStore.parseCsv(csv)) {
            try {
                PackageInfo pi = pm.getPackageInfo(p, 0);
                if (pi != null) out.put(p);
            } catch (PackageManager.NameNotFoundException e) {
                // not installed (or not visible)
            }
        }
        return out.toString();
    }

    @JavascriptInterface
    public void openAccessibilitySettings() {
        ui(new Runnable() {
            @Override public void run() {
                // Android 12+ can open Rega's own page in the accessibility settings.
                if (Build.VERSION.SDK_INT >= 31) {
                    Intent d = new Intent("android.settings.ACCESSIBILITY_DETAILS_SETTINGS")
                            .putExtra("android.intent.extra.COMPONENT_NAME", new ComponentName(app, GuardService.class).flattenToString())
                            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    if (start(d)) return;
                }
                start(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            }
        });
    }

    @JavascriptInterface
    public void openAppInfo() {
        ui(new Runnable() {
            @Override public void run() {
                start(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", app.getPackageName(), null))
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            }
        });
    }

    /* ---------- small things ---------- */

    @JavascriptInterface
    public void openApp(final String pkg) {
        ui(new Runnable() {
            @Override public void run() { openPackage(pkg); }
        });
    }

    @JavascriptInterface
    public void share(final String text) {
        ui(new Runnable() {
            @Override public void run() {
                Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text == null ? "" : text);
                start(Intent.createChooser(send, "גיבוי של רגע").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            }
        });
    }

    @JavascriptInterface
    @SuppressWarnings("deprecation")
    public void vibrate(int ms) {
        try {
            Vibrator v = (Vibrator) app.getSystemService(Context.VIBRATOR_SERVICE);
            if (v != null && v.hasVibrator()) v.vibrate(Math.max(5, Math.min(ms, 400)));
        } catch (RuntimeException e) {
            // no vibrator
        }
    }

    /* ---------- helpers ---------- */

    private void openPackage(String pkg) {
        if (pkg == null) return;
        Intent i = app.getPackageManager().getLaunchIntentForPackage(pkg);
        if (i == null) return;
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        start(i);
    }

    private boolean start(Intent i) {
        try {
            act.startActivity(i);
            return true;
        } catch (ActivityNotFoundException e) {
            return false;
        } catch (RuntimeException e) {
            return false;
        }
    }

    private String versionName() {
        try {
            return app.getPackageManager().getPackageInfo(app.getPackageName(), 0).versionName;
        } catch (PackageManager.NameNotFoundException e) {
            return "1.0";
        }
    }

    private boolean guardEnabledInSettings() {
        try {
            String list = Settings.Secure.getString(app.getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
            if (list == null) return false;
            String me = new ComponentName(app, GuardService.class).flattenToString();
            String meShort = new ComponentName(app, GuardService.class).flattenToShortString();
            for (String s : list.split(":")) {
                if (s.equalsIgnoreCase(me) || s.equalsIgnoreCase(meShort)) return true;
            }
        } catch (RuntimeException e) {
            // settings not readable
        }
        return false;
    }
}
