package org.rega.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.AtomicFile;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Collections;
import java.util.Date;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Everything the guard and the screens share: which apps to stop, the current
 * pass ("you may use Instagram until 21:40"), daily usage, and the app's saved data.
 * All of it stays on the phone.
 */
final class NativeStore {
    static final String DEFAULT_TARGETS = "com.instagram.android";
    private static final String PREFS = "rega";
    private static final String STATS = "rega_stats";
    private static final int KEEP_DAYS = 400;

    private static volatile Set<String> targetsCache;

    private NativeStore() {}

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static SharedPreferences stats(Context c) {
        return c.getSharedPreferences(STATS, Context.MODE_PRIVATE);
    }

    /* ---------- apps to stop ---------- */

    static Set<String> targets(Context c) {
        Set<String> t = targetsCache;
        if (t == null) {
            t = parseCsv(prefs(c).getString("targets", DEFAULT_TARGETS));
            targetsCache = t;
        }
        return t;
    }

    static void setTargets(Context c, String csv) {
        Set<String> t = parseCsv(csv);
        prefs(c).edit().putString("targets", joinCsv(t)).apply();
        targetsCache = t;
    }

    static String firstTarget(Context c) {
        for (String s : targets(c)) return s;
        return DEFAULT_TARGETS;
    }

    static Set<String> parseCsv(String csv) {
        Set<String> out = new LinkedHashSet<String>();
        if (csv != null) {
            for (String s : csv.split(",")) {
                s = s.trim();
                if (s.length() > 0 && s.length() < 200) out.add(s);
            }
        }
        return Collections.unmodifiableSet(out);
    }

    private static String joinCsv(Set<String> set) {
        StringBuilder b = new StringBuilder();
        for (String s : set) {
            if (b.length() > 0) b.append(',');
            b.append(s);
        }
        return b.toString();
    }

    /* ---------- the pass ---------- */

    static long passUntil(Context c) {
        return prefs(c).getLong("passUntil", 0);
    }

    static String passPkg(Context c) {
        return prefs(c).getString("passPkg", "");
    }

    static void setPass(Context c, String pkg, long until) {
        prefs(c).edit().putLong("passUntil", until).putString("passPkg", pkg == null ? "" : pkg).commit();
    }

    static boolean passValid(Context c, String pkg, long now) {
        if (passUntil(c) <= now) return false;
        String p = passPkg(c);
        return p.length() == 0 || p.equals(pkg);
    }

    /* ---------- daily usage ---------- */

    static String day(long ts) {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date(ts));
    }

    static void add(Context c, long ts, String field, long n) {
        if (n <= 0) return;
        String k = day(ts) + ":" + field;
        SharedPreferences s = stats(c);
        s.edit().putLong(k, s.getLong(k, 0) + n).apply();
    }

    private static long nextMidnight(long ts) {
        Calendar cal = Calendar.getInstance();
        cal.setTimeInMillis(ts);
        cal.set(Calendar.HOUR_OF_DAY, 0);
        cal.set(Calendar.MINUTE, 0);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        cal.add(Calendar.DAY_OF_MONTH, 1);
        return cal.getTimeInMillis();
    }

    /** Foreground time, split at midnight so each day gets its own share. */
    static void addTime(Context c, long from, long to) {
        if (to - from > 12L * 3600 * 1000) from = to - 12L * 3600 * 1000; // never trust a gap that long
        while (from < to) {
            long end = Math.min(to, nextMidnight(from));
            add(c, from, "ms", end - from);
            from = end;
        }
    }

    /** {"2026-12-20": {"ms": 0, "opens": 0, "scrolls": 0, "intercepts": 0}, ...}, including the session in progress. */
    static String statsJson(Context c, int days, String livePkg, long liveSince) {
        days = Math.max(1, Math.min(days, KEEP_DAYS));
        long now = System.currentTimeMillis();
        SharedPreferences s = stats(c);
        JSONObject out = new JSONObject();
        try {
            Calendar cal = Calendar.getInstance();
            cal.setTimeInMillis(now);
            for (int i = 0; i < days; i++) {
                String k = day(cal.getTimeInMillis());
                JSONObject d = new JSONObject();
                d.put("ms", s.getLong(k + ":ms", 0));
                d.put("opens", s.getLong(k + ":opens", 0));
                d.put("scrolls", s.getLong(k + ":scrolls", 0));
                d.put("intercepts", s.getLong(k + ":intercepts", 0));
                out.put(k, d);
                cal.add(Calendar.DAY_OF_MONTH, -1);
            }
            if (livePkg != null && liveSince > 0 && liveSince < now) {
                long from = liveSince;
                while (from < now) {
                    long end = Math.min(now, nextMidnight(from));
                    JSONObject d = out.optJSONObject(day(from));
                    if (d != null) d.put("ms", d.optLong("ms") + (end - from));
                    from = end;
                }
            }
        } catch (JSONException e) {
            // JSONObject.put only fails on NaN numbers, which cannot happen here.
        }
        return out.toString();
    }

    /** Drops usage older than KEEP_DAYS. */
    static void prune(Context c) {
        SharedPreferences s = stats(c);
        Calendar cal = Calendar.getInstance();
        cal.add(Calendar.DAY_OF_MONTH, -KEEP_DAYS);
        String cutoff = day(cal.getTimeInMillis());
        SharedPreferences.Editor e = null;
        for (Map.Entry<String, ?> en : s.getAll().entrySet()) {
            String k = en.getKey();
            if (k.length() >= 10 && k.substring(0, 10).compareTo(cutoff) < 0) {
                if (e == null) e = s.edit();
                e.remove(k);
            }
        }
        if (e != null) e.apply();
    }

    /* ---------- the app's own data (one JSON document) ---------- */

    private static AtomicFile dataFile(Context c, String key) {
        String safe = key == null ? "data" : key.replaceAll("[^A-Za-z0-9._-]", "_");
        return new AtomicFile(new File(c.getFilesDir(), safe + ".json"));
    }

    static synchronized String loadData(Context c, String key) {
        AtomicFile f = dataFile(c, key);
        FileInputStream in = null;
        try {
            in = f.openRead();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return new String(out.toByteArray(), "UTF-8");
        } catch (IOException e) {
            return null;
        } finally {
            if (in != null) {
                try { in.close(); } catch (IOException ignored) { }
            }
        }
    }

    static synchronized boolean saveData(Context c, String key, String value) {
        AtomicFile f = dataFile(c, key);
        FileOutputStream out = null;
        try {
            out = f.startWrite();
            out.write((value == null ? "" : value).getBytes("UTF-8"));
            f.finishWrite(out);
            return true;
        } catch (IOException e) {
            if (out != null) f.failWrite(out);
            return false;
        }
    }
}
