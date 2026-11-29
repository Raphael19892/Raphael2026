package com.raphael.chargemeter;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.BatteryManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.Editable;
import android.text.InputType;
import android.text.TextWatcher;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.GridLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.Locale;

/**
 * Reads the real battery current (BatteryManager.BATTERY_PROPERTY_CURRENT_NOW) and
 * voltage (ACTION_BATTERY_CHANGED) once a second and shows the charging power in watts.
 */
public class MainActivity extends Activity {

    private static final int BG = 0xFF0F172A, CARD = 0xFF1E293B, LINE = 0xFF334155;
    private static final int TEXT = 0xFFF1F5F9, MUTED = 0xFF94A3B8;
    private static final int DEFAULT_CAPACITY_MAH = 4900;
    private static final int AVG_SAMPLES = 10; // 10 s moving average

    private BatteryManager bm;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private SharedPreferences prefs;

    private TextView wattsView, badgeView, statusView;
    private TextView currentView, voltageView, levelView, tempView, etaView, peakView, sourceView, avgView;
    private EditText capacityInput;
    private ChartView chart;

    private final ArrayList<Double> recent = new ArrayList<>();
    private double peakW = 0;
    /** null = not yet decided; true = device reports mA instead of µA. */
    private Boolean reportsMilliamps = null;

    private final Runnable tick = new Runnable() {
        @Override public void run() {
            update();
            handler.postDelayed(this, 1000);
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        bm = (BatteryManager) getSystemService(Context.BATTERY_SERVICE);
        prefs = getPreferences(MODE_PRIVATE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().setStatusBarColor(BG);
        getWindow().setNavigationBarColor(BG);
        setContentView(buildUi());
    }

    @Override protected void onResume() { super.onResume(); handler.post(tick); }
    @Override protected void onPause() { super.onPause(); handler.removeCallbacks(tick); }

    // ------------------------------------------------------------------ measurement

    private void update() {
        Intent b = registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        if (b == null) return;

        int level = b.getIntExtra(BatteryManager.EXTRA_LEVEL, -1);
        int scale = b.getIntExtra(BatteryManager.EXTRA_SCALE, 100);
        int voltageMv = b.getIntExtra(BatteryManager.EXTRA_VOLTAGE, 0);
        int tempTenths = b.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, Integer.MIN_VALUE);
        int plugged = b.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0);
        int status = b.getIntExtra(BatteryManager.EXTRA_STATUS, -1);
        boolean charging = plugged != 0;
        double pct = level >= 0 && scale > 0 ? level * 100.0 / scale : -1;

        // Some devices report voltage in volts instead of millivolts.
        double volts = voltageMv > 100 ? voltageMv / 1000.0 : voltageMv;

        int raw = bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CURRENT_NOW);
        boolean currentAvailable = raw != Integer.MIN_VALUE && raw != 0;
        double amps = 0;
        if (currentAvailable) {
            // Spec says µA, but several vendors (e.g. older Samsung) report mA.
            // A phone never draws < 10 mA or > 10 A, so magnitude tells us the unit.
            if (reportsMilliamps == null && Math.abs(raw) > 0) {
                reportsMilliamps = Math.abs(raw) < 10_000;
            }
            amps = Math.abs(raw) / (Boolean.TRUE.equals(reportsMilliamps) ? 1_000.0 : 1_000_000.0);
        }
        // Sign convention also varies by vendor, so direction comes from the plug state.
        double watts = amps * volts;

        levelView.setText(pct >= 0 ? String.format(Locale.US, "%.0f%%", pct) : "--");
        voltageView.setText(volts > 0 ? String.format(Locale.US, "%.2f V", volts) : "--");
        currentView.setText(currentAvailable ? String.format(Locale.US, "%.0f mA", amps * 1000) : "לא זמין");
        tempView.setText(tempTenths != Integer.MIN_VALUE
                ? String.format(Locale.US, "%.1f°C", tempTenths / 10.0) : "--");
        sourceView.setText(plugSource(plugged));

        if (!currentAvailable) {
            show(null, "המכשיר לא מדווח זרם", 0xFF475569,
                    "היצרן של המכשיר הזה חוסם את קריאת הזרם (CURRENT_NOW).");
            return;
        }

        if (!charging) {
            recent.clear();
            show(watts, "פריקה – הטלפון צורך", 0xFF475569,
                    "חבר מטען כדי למדוד את הספק הטעינה. כרגע מוצגת צריכת החשמל של הטלפון.");
            etaView.setText("--");
            avgView.setText("--");
            chart.add((float) -watts);
            return;
        }

        recent.add(watts);
        if (recent.size() > AVG_SAMPLES) recent.remove(0);
        double avg = 0;
        for (double w : recent) avg += w;
        avg /= recent.size();
        if (watts > peakW) peakW = watts;

        show(watts, "", categoryColor(watts),
                status == BatteryManager.BATTERY_STATUS_FULL ? "הסוללה מלאה" :
                        "מדידה אמיתית מחיישן הסוללה – מתעדכן כל שנייה");
        avgView.setText(String.format(Locale.US, "%.1f W", avg));
        peakView.setText(String.format(Locale.US, "%.1f W", peakW));

        int capacity = capacityMah();
        if (pct >= 100 || status == BatteryManager.BATTERY_STATUS_FULL) {
            etaView.setText("מלא");
        } else if (amps > 0.05 && pct >= 0) {
            double hours = capacity * (100 - pct) / 100.0 / (amps * 1000);
            etaView.setText(formatHours(hours));
        } else {
            etaView.setText("--");
        }
        chart.add((float) watts);
    }

    private static int categoryColor(double w) {
        return w < 7.5 ? 0xFFEF4444 : w < 15 ? 0xFFF59E0B : w < 25 ? 0xFF22C55E
                : w < 45 ? 0xFF38BDF8 : 0xFFA78BFA;
    }

    private String categoryName(double w) {
        if (w < 7.5) return "טעינה איטית";
        if (w < 15) return "טעינה רגילה";
        if (w < 25) return "טעינה מהירה";
        if (w < 45) return "סופר מהירה";
        return "אולטרה מהירה";
    }

    private void show(Double watts, String badge, int color, String status) {
        if (watts != null) {
            wattsView.setText(String.format(Locale.US, "%.1f", watts));
            if (badge.isEmpty()) badge = categoryName(watts);
        } else {
            wattsView.setText("--");
        }
        badgeView.setText(badge);
        ((GradientDrawable) badgeView.getBackground()).setColor(color);
        statusView.setText(status);
    }

    private static String plugSource(int plugged) {
        switch (plugged) {
            case BatteryManager.BATTERY_PLUGGED_AC: return "מטען קיר";
            case BatteryManager.BATTERY_PLUGGED_USB: return "USB";
            case BatteryManager.BATTERY_PLUGGED_WIRELESS: return "אלחוטי";
            case 8: return "Dock";
            default: return "לא מחובר";
        }
    }

    private static String formatHours(double h) {
        int totalMin = (int) Math.round(h * 60);
        return totalMin >= 60 ? String.format(Locale.US, "%d:%02d ש'", totalMin / 60, totalMin % 60)
                : totalMin + " דק'";
    }

    private int capacityMah() {
        try {
            int v = Integer.parseInt(capacityInput.getText().toString().trim());
            return v >= 500 && v <= 30000 ? v : DEFAULT_CAPACITY_MAH;
        } catch (NumberFormatException e) {
            return DEFAULT_CAPACITY_MAH;
        }
    }

    // ------------------------------------------------------------------ UI

    private int dp(float v) {
        return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics());
    }

    private GradientDrawable rounded(int color, float radiusDp) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(color);
        d.setCornerRadius(dp(radiusDp));
        return d;
    }

    private TextView text(String s, float sp, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(sp);
        t.setTextColor(color);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    private LinearLayout card() {
        LinearLayout c = new LinearLayout(this);
        c.setOrientation(LinearLayout.VERTICAL);
        c.setBackground(rounded(CARD, 16));
        c.setPadding(dp(16), dp(16), dp(16), dp(16));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2);
        lp.bottomMargin = dp(12);
        c.setLayoutParams(lp);
        return c;
    }

    private TextView stat(GridLayout grid, String label) {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setBackground(rounded(BG, 12));
        box.setPadding(dp(12), dp(10), dp(12), dp(10));
        box.addView(text(label, 12, MUTED, false));
        TextView v = text("--", 19, TEXT, true);
        box.addView(v);
        GridLayout.LayoutParams lp = new GridLayout.LayoutParams(
                GridLayout.spec(GridLayout.UNDEFINED, 1f), GridLayout.spec(GridLayout.UNDEFINED, 1f));
        lp.width = 0;
        lp.setMargins(dp(4), dp(4), dp(4), dp(4));
        grid.addView(box, lp);
        return v;
    }

    private View buildUi() {
        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(BG);
        scroll.setFillViewport(true);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        root.setPadding(dp(16), dp(20), dp(16), dp(16));
        scroll.addView(root);

        root.addView(text("⚡ מד הספק טעינה", 24, TEXT, true));
        TextView sub = text("מדידת זרם ומתח אמיתיים מחיישן הסוללה", 14, MUTED, false);
        sub.setPadding(0, 0, 0, dp(12));
        root.addView(sub);

        // Hero
        LinearLayout hero = card();
        hero.setGravity(Gravity.CENTER_HORIZONTAL);
        LinearLayout row = new LinearLayout(this);
        row.setGravity(Gravity.BOTTOM);
        row.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
        wattsView = text("--", 64, TEXT, true);
        row.addView(wattsView);
        TextView unit = text(" W", 24, MUTED, true);
        unit.setPadding(0, 0, 0, dp(14));
        row.addView(unit);
        hero.addView(row);
        badgeView = text("", 15, 0xFF000000, true);
        badgeView.setBackground(rounded(LINE, 999));
        badgeView.setPadding(dp(14), dp(4), dp(14), dp(4));
        hero.addView(badgeView);
        statusView = text("", 13, MUTED, false);
        statusView.setGravity(Gravity.CENTER);
        statusView.setPadding(0, dp(10), 0, 0);
        hero.addView(statusView);
        root.addView(hero);

        // Stats
        LinearLayout statsCard = card();
        statsCard.setPadding(dp(12), dp(12), dp(12), dp(12));
        GridLayout grid = new GridLayout(this);
        grid.setColumnCount(2);
        currentView = stat(grid, "זרם");
        voltageView = stat(grid, "מתח");
        avgView = stat(grid, "ממוצע 10 שניות");
        peakView = stat(grid, "הספק שיא");
        levelView = stat(grid, "סוללה");
        etaView = stat(grid, "זמן עד 100%");
        tempView = stat(grid, "טמפרטורה");
        sourceView = stat(grid, "מקור");
        statsCard.addView(grid);
        root.addView(statsCard);

        // Chart
        LinearLayout chartCard = card();
        chartCard.addView(text("הספק ב-5 הדקות האחרונות (W)", 12, MUTED, false));
        chart = new ChartView(this);
        chartCard.addView(chart, new LinearLayout.LayoutParams(-1, dp(160)));
        root.addView(chartCard);

        // Settings
        LinearLayout settings = card();
        settings.addView(text("קיבולת סוללה (mAh) – לחישוב זמן עד מלא", 12, MUTED, false));
        capacityInput = new EditText(this);
        capacityInput.setInputType(InputType.TYPE_CLASS_NUMBER);
        capacityInput.setTextColor(TEXT);
        capacityInput.setText(String.valueOf(prefs.getInt("capacity", DEFAULT_CAPACITY_MAH)));
        capacityInput.addTextChangedListener(new TextWatcher() {
            public void beforeTextChanged(CharSequence s, int a, int b, int c) {}
            public void onTextChanged(CharSequence s, int a, int b, int c) {}
            public void afterTextChanged(Editable s) {
                prefs.edit().putInt("capacity", capacityMah()).apply();
            }
        });
        settings.addView(capacityInput);
        Button reset = new Button(this);
        reset.setText("איפוס שיא וגרף");
        reset.setTextColor(TEXT);
        reset.setAllCaps(false);
        reset.setBackground(rounded(LINE, 12));
        reset.setOnClickListener(v -> { peakW = 0; recent.clear(); chart.clear(); peakView.setText("--"); });
        LinearLayout.LayoutParams blp = new LinearLayout.LayoutParams(-1, dp(48));
        blp.topMargin = dp(8);
        settings.addView(reset, blp);
        root.addView(settings);

        TextView note = text("ההספק מחושב כזרם × מתח הסוללה – זה מה שנכנס לסוללה בפועל. " +
                "המטען עצמו מוציא בערך 10–20% יותר (איבודי חום). " +
                "הזרם נטו: מה שהטלפון צורך באותו רגע מקוזז, אז לקריאה מקסימלית כבה את המסך לכמה שניות או הורד בהירות. " +
                "מעל ~80% הטלפון מאט את הטעינה בכוונה.", 12, MUTED, false);
        root.addView(note);
        return scroll;
    }

    /** Minimal scrolling line chart of the last 300 samples (5 minutes at 1 Hz). */
    private static class ChartView extends View {
        private static final int MAX = 300;
        private final float[] data = new float[MAX];
        private int count = 0, start = 0;
        private final Paint line = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint grid = new Paint();
        private final Paint label = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path path = new Path();

        ChartView(Context c) {
            super(c);
            float d = c.getResources().getDisplayMetrics().density;
            line.setColor(0xFF22C55E);
            line.setStrokeWidth(2 * d);
            line.setStyle(Paint.Style.STROKE);
            grid.setColor(LINE);
            grid.setStrokeWidth(d);
            label.setColor(MUTED);
            label.setTextSize(11 * d);
        }

        void add(float v) {
            if (count < MAX) data[(start + count++) % MAX] = v;
            else { data[start] = v; start = (start + 1) % MAX; }
            line.setColor(v < 0 ? 0xFFEF4444 : 0xFF22C55E);
            invalidate();
        }

        void clear() { count = 0; start = 0; invalidate(); }

        @Override protected void onDraw(Canvas c) {
            float w = getWidth(), h = getHeight(), padL = 30 * getResources().getDisplayMetrics().density;
            float max = 10;
            for (int i = 0; i < count; i++) max = Math.max(max, Math.abs(data[(start + i) % MAX]));
            max *= 1.15f;
            for (int i = 0; i <= 4; i++) {
                float y = h - 4 - (h - 16) * i / 4f;
                c.drawLine(padL, y, w, y, grid);
                c.drawText(String.format(Locale.US, "%.0f", max * i / 4), 0, y + 4, label);
            }
            if (count < 2) return;
            path.reset();
            for (int i = 0; i < count; i++) {
                float x = padL + (w - padL) * i / (MAX - 1f);
                float y = h - 4 - (h - 16) * Math.abs(data[(start + i) % MAX]) / max;
                if (i == 0) path.moveTo(x, y); else path.lineTo(x, y);
            }
            c.drawPath(path, line);
        }
    }
}
