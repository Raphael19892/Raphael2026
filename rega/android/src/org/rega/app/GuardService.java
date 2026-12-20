package org.rega.app;

import android.accessibilityservice.AccessibilityService;
import android.app.KeyguardManager;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.os.Handler;
import android.os.Looper;
import android.view.accessibility.AccessibilityEvent;
import android.view.inputmethod.InputMethodInfo;
import android.view.inputmethod.InputMethodManager;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * The guard. It only looks at which app is in front (and whether it is scrolling);
 * it cannot read what is on the screen (canRetrieveWindowContent is false).
 *
 * When a stopped app comes to the front without a valid pass, it opens the pause
 * screen. While a pass is running it counts minutes and scrolls, and when the pass
 * runs out with the app still in front, it opens the pause screen again in "time up" mode.
 */
public final class GuardService extends AccessibilityService {
    static volatile boolean running;
    /** The stopped app that is in front right now, during a pass. Null otherwise. */
    static volatile String fgPkg;
    static volatile long fgSince;

    private static final long FLUSH_MS = 30000;
    private static final long SCROLL_GAP_MS = 900;
    private static final long RELAUNCH_GUARD_MS = 2500;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Set<String> ignored = new HashSet<String>();
    private final Set<String> launchers = new HashSet<String>();
    private final Map<String, Boolean> isActivity = new HashMap<String, Boolean>();
    private String lastFront;
    private long lastScrollEvent;
    private String lastLaunchPkg;
    private long lastLaunchAt;
    private boolean receiverOn;

    private final Runnable timeUp = new Runnable() {
        @Override public void run() { checkTimeUp(); }
    };

    private final Runnable flush = new Runnable() {
        @Override public void run() { flushSession(); }
    };

    private final BroadcastReceiver screen = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            String a = i.getAction();
            long now = System.currentTimeMillis();
            if (Intent.ACTION_SCREEN_OFF.equals(a)) {
                endSession(now);
            } else if (Intent.ACTION_USER_PRESENT.equals(a) || (Intent.ACTION_SCREEN_ON.equals(a) && !locked())) {
                // Back from the lock screen straight into a stopped app: check the pass again.
                String pkg = lastFront;
                if (pkg != null && NativeStore.targets(GuardService.this).contains(pkg)) onTargetInFront(pkg, now);
            }
        }
    };

    @Override
    protected void onServiceConnected() {
        super.onServiceConnected();
        running = true;
        refreshSystemPackages();
        IntentFilter f = new IntentFilter();
        f.addAction(Intent.ACTION_SCREEN_OFF);
        f.addAction(Intent.ACTION_SCREEN_ON);
        f.addAction(Intent.ACTION_USER_PRESENT);
        try {
            registerReceiver(screen, f);
            receiverOn = true;
        } catch (RuntimeException e) {
            receiverOn = false;
        }
        NativeStore.prune(this);
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent e) {
        if (e == null || e.getPackageName() == null) return;
        String pkg = e.getPackageName().toString();
        long now = System.currentTimeMillis();
        int type = e.getEventType();

        if (type == AccessibilityEvent.TYPE_VIEW_SCROLLED) {
            if (pkg.equals(fgPkg)) {
                // One swipe fires many events; count a new one after a short quiet gap.
                if (now - lastScrollEvent > SCROLL_GAP_MS) NativeStore.add(this, now, "scrolls", 1);
                lastScrollEvent = now;
            }
            return;
        }
        if (type != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return;

        if (pkg.equals(getPackageName())) {   // our own pause screen or app is in front
            lastFront = pkg;
            endSession(now);
            return;
        }
        if (ignored.contains(pkg)) return;    // keyboard, notification shade, volume panel

        if (NativeStore.targets(this).contains(pkg)) {
            if (!PauseActivity.visible) lastFront = pkg;
            onTargetInFront(pkg, now);
            return;
        }
        // Another app. Leave the session only if it really took over the screen,
        // not when a small popup or chat bubble appeared on top.
        if (takesOverScreen(pkg, e.getClassName())) {
            lastFront = pkg;
            endSession(now);
        }
    }

    private void onTargetInFront(String pkg, long now) {
        if (PauseActivity.visible) return;  // our screen is on top; late events from behind it don't count
        if (pkg.equals(fgPkg)) return;
        endSession(now);
        if (NativeStore.passValid(this, pkg, now)) {
            fgPkg = pkg;
            fgSince = now;
            NativeStore.add(this, now, "opens", 1);
            handler.removeCallbacks(timeUp);
            handler.postDelayed(timeUp, Math.max(1000, NativeStore.passUntil(this) - now + 300));
            handler.removeCallbacks(flush);
            handler.postDelayed(flush, FLUSH_MS);
        } else {
            openPause(pkg, "pause", now);
        }
    }

    private void checkTimeUp() {
        String pkg = fgPkg;
        if (pkg == null) return;
        long now = System.currentTimeMillis();
        if (NativeStore.passValid(this, pkg, now)) {   // the pass was extended meanwhile
            handler.postDelayed(timeUp, Math.max(1000, NativeStore.passUntil(this) - now + 300));
            return;
        }
        endSession(now);
        openPause(pkg, "timeup", now);
    }

    private void openPause(String pkg, String mode, long now) {
        if (pkg.equals(lastLaunchPkg) && now - lastLaunchAt < RELAUNCH_GUARD_MS) return;
        lastLaunchPkg = pkg;
        lastLaunchAt = now;
        NativeStore.add(this, now, "intercepts", 1);
        Intent i = new Intent(this, PauseActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION)
                .putExtra("mode", mode)
                .putExtra("pkg", pkg)
                .putExtra("label", label(this, pkg))
                .putExtra("at", now);
        try {
            startActivity(i);
        } catch (RuntimeException ex) {
            lastLaunchPkg = null;  // try again on the next event
        }
    }

    private void endSession(long now) {
        handler.removeCallbacks(timeUp);
        handler.removeCallbacks(flush);
        String pkg = fgPkg;
        if (pkg == null) return;
        NativeStore.addTime(this, fgSince, now);
        fgPkg = null;
        fgSince = 0;
    }

    /** Saves the minutes so far every half minute, so nothing is lost if the phone kills the app. */
    private void flushSession() {
        if (fgPkg == null) return;
        long now = System.currentTimeMillis();
        NativeStore.addTime(this, fgSince, now);
        fgSince = now;
        handler.postDelayed(flush, FLUSH_MS);
    }

    private boolean takesOverScreen(String pkg, CharSequence cls) {
        if (launchers.contains(pkg)) return true;
        if (cls == null) return true;
        String c = cls.toString();
        String key = pkg + "/" + c;
        Boolean b = isActivity.get(key);
        if (b == null) {
            try {
                getPackageManager().getActivityInfo(new ComponentName(pkg, c), 0);
                b = Boolean.TRUE;
            } catch (PackageManager.NameNotFoundException ex) {
                b = Boolean.FALSE;          // a popup, a view, or an app we cannot see
            } catch (RuntimeException ex) {
                b = Boolean.TRUE;
            }
            if (isActivity.size() > 400) isActivity.clear();
            isActivity.put(key, b);
        }
        return b;
    }

    private void refreshSystemPackages() {
        ignored.clear();
        ignored.add("com.android.systemui");
        try {
            InputMethodManager imm = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
            if (imm != null) {
                for (InputMethodInfo info : imm.getInputMethodList()) ignored.add(info.getPackageName());
            }
        } catch (RuntimeException ignoredError) { }
        launchers.clear();
        try {
            Intent home = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
            List<ResolveInfo> list = getPackageManager().queryIntentActivities(home, 0);
            for (ResolveInfo r : list) {
                if (r.activityInfo != null) launchers.add(r.activityInfo.packageName);
            }
        } catch (RuntimeException ignoredError) { }
        launchers.remove(getPackageName());
    }

    private boolean locked() {
        try {
            KeyguardManager km = (KeyguardManager) getSystemService(KEYGUARD_SERVICE);
            return km != null && km.isKeyguardLocked();
        } catch (RuntimeException e) {
            return true;
        }
    }

    static String label(Context c, String pkg) {
        try {
            PackageManager pm = c.getPackageManager();
            CharSequence l = pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0));
            if (l != null && l.length() > 0) return l.toString();
        } catch (PackageManager.NameNotFoundException e) {
            // fall through
        } catch (RuntimeException e) {
            // fall through
        }
        return "com.instagram.android".equals(pkg) ? "Instagram" : pkg;
    }

    private void shutDown() {
        endSession(System.currentTimeMillis());
        running = false;
        if (receiverOn) {
            try { unregisterReceiver(screen); } catch (RuntimeException ignoredError) { }
            receiverOn = false;
        }
    }

    @Override
    public void onInterrupt() { }

    @Override
    public boolean onUnbind(Intent intent) {
        shutDown();
        return super.onUnbind(intent);
    }

    @Override
    public void onDestroy() {
        shutDown();
        super.onDestroy();
    }
}
