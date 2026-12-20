package org.rega.app;

import android.content.res.Configuration;
import android.webkit.ValueCallback;

/** The app itself: home, alternatives, insights, program and settings. */
public final class MainActivity extends WebHost {

    @Override
    int backgroundColor() {
        boolean night = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        return night ? 0xFF081E23 : 0xFFEEF4F2;
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        if (!isLoaded()) {
            super.onBackPressed();
            return;
        }
        // The page decides: close a sheet, step back in a flow, go to the home tab, or leave.
        js("window.Rega && Rega.onBack ? Rega.onBack() : false", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String handled) {
                if (!"true".equals(handled)) moveTaskToBack(true);
            }
        });
    }
}
