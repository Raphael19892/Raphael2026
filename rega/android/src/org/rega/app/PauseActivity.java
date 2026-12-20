package org.rega.app;

import android.content.Intent;
import android.os.Bundle;
import android.webkit.ValueCallback;

import org.json.JSONException;
import org.json.JSONObject;

/**
 * The pause screen the guard opens on top of Instagram. It lives in its own task,
 * stays out of the recent apps list, and closes itself when a choice is made.
 */
public final class PauseActivity extends WebHost {
    /** True while this screen is in front, so the guard ignores late events from the app behind it. */
    static volatile boolean visible;

    @Override
    int backgroundColor() {
        return 0xFF0A2B31;
    }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        visible = true;
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        // Opened again (Instagram was opened again): start the pause over with the new details.
        if (isLoaded()) js("window.Rega && Rega.onLaunch && Rega.onLaunch()");
    }

    @Override
    protected void onResume() {
        visible = true;
        super.onResume();
    }

    @Override
    protected void onPause() {
        visible = false;
        super.onPause();
    }

    /** {"mode": "pause"|"timeup", "pkg": "...", "label": "Instagram"} */
    String launchJson() {
        Intent i = getIntent();
        JSONObject o = new JSONObject();
        try {
            String mode = i == null ? null : i.getStringExtra("mode");
            o.put("mode", "timeup".equals(mode) ? "timeup" : "pause");
            String pkg = i == null ? null : i.getStringExtra("pkg");
            if (pkg == null) pkg = NativeStore.firstTarget(this);
            o.put("pkg", pkg);
            String label = i == null ? null : i.getStringExtra("label");
            o.put("label", label == null ? GuardService.label(this, pkg) : label);
        } catch (JSONException e) {
            // cannot happen with plain strings
        }
        return o.toString();
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        if (!isLoaded()) {
            leave();
            return;
        }
        // The page logs the choice and leaves through RegaNative.goHome(). If it can't, leave anyway.
        js("(window.Rega && Rega.flows) ? (Rega.flows.back(), true) : false", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String handled) {
                if (!"true".equals(handled)) leave();
            }
        });
    }

    /** Back to the phone's home screen. */
    void leave() {
        visible = false;
        Intent home = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            startActivity(home);
        } catch (RuntimeException e) {
            // no launcher? then just close
        }
        finish();
        overridePendingTransition(0, 0);
    }
}
