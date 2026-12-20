/* רגע — לוגיקה טהורה: תאריכים, חיכוך, סטטיסטיקה ותובנות.
   אין כאן DOM ואין שמירה, כדי שאפשר יהיה לבדוק הכול ב-node --test.
   עובד גם כסקריפט רגיל בדפדפן (window.Rega.logic) וגם כמודול CommonJS. */
(function (root) {
  'use strict';

  var L = {};

  /* ---------- תאריכים (תמיד לפי השעון המקומי של הטלפון) ---------- */

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  L.dayKey = function (ts) {
    var d = new Date(ts);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  };

  function keyParts(key) {
    var p = key.split('-');
    return [+p[0], +p[1] - 1, +p[2]];
  }

  L.parseDay = function (key) {
    var p = keyParts(key);
    return new Date(p[0], p[1], p[2]);
  };

  // חישוב לפי UTC כדי ששינוי שעון קיץ/חורף לא יזיז יום.
  function utcDays(key) {
    var p = keyParts(key);
    return Math.round(Date.UTC(p[0], p[1], p[2]) / 86400000);
  }

  L.addDays = function (key, n) {
    var d = new Date((utcDays(key) + n) * 86400000);
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  };

  L.daysBetween = function (a, b) { return utcDays(b) - utcDays(a); };

  L.lastDays = function (todayKey, n) {
    var out = [];
    for (var i = n - 1; i >= 0; i--) out.push(L.addDays(todayKey, -i));
    return out;
  };

  /* ---------- חיכוך ---------- */

  // כמה שניות לנשום לפני שמופיעה האפשרות להיכנס. כל ניסיון נוסף באותו יום מאריך.
  L.delayFor = function (attemptsBefore, opts) {
    var o = opts || {};
    var base = o.base == null ? 8 : o.base;
    var step = o.step == null ? 2 : o.step;
    var max = o.max == null ? 20 : o.max;
    return Math.min(max, base + step * Math.max(0, attemptsBefore | 0));
  };

  function minutesOf(hhmm) {
    var p = String(hhmm || '0:0').split(':');
    return (+p[0] || 0) * 60 + (+p[1] || 0);
  }

  // האם השעה בתוך "שעות שקטות". תומך גם בחלון שחוצה חצות (23:00 עד 07:00).
  L.isQuiet = function (date, from, to) {
    var f = minutesOf(from), t = minutesOf(to);
    if (f === t) return false;
    var m = date.getHours() * 60 + date.getMinutes();
    return f < t ? (m >= f && m < t) : (m >= f || m < t);
  };

  /* ---------- סיכומים ---------- */

  function emptySummary() {
    return { attempts: 0, skipped: 0, opened: 0, chosenMinutes: 0, stops: 0, extends: 0, surfs: 0, alts: 0 };
  }

  function addEvent(s, e) {
    if (e.type === 'pause') {
      s.attempts++;
      if (e.decision === 'skip') s.skipped++;
      else if (e.decision === 'open') { s.opened++; s.chosenMinutes += e.minutes | 0; }
    } else if (e.type === 'timeup') {
      if (e.decision === 'stop') s.stops++;
      else if (e.decision === 'extend') { s.extends++; s.chosenMinutes += e.minutes | 0; }
    } else if (e.type === 'surf') s.surfs++;
    else if (e.type === 'alt') s.alts++;
    return s;
  }

  function inRange(e, fromKey, toKey) {
    var k = L.dayKey(e.t);
    return (!fromKey || k >= fromKey) && (!toKey || k <= toKey);
  }

  L.daySummary = function (events, key) { return L.rangeSummary(events, key, key); };

  L.rangeSummary = function (events, fromKey, toKey) {
    var s = emptySummary();
    for (var i = 0; i < events.length; i++) if (inRange(events[i], fromKey, toKey)) addEvent(s, events[i]);
    return s;
  };

  // כל ויתור "מחזיר" כניסה אחת באורך הרגיל שהמשתמש העריך.
  L.reclaimedMinutes = function (events, minutesPerOpen, fromKey, toKey) {
    return L.rangeSummary(events, fromKey, toKey).skipped * (minutesPerOpen | 0);
  };

  // דקות בפועל ביום: מדידה של הטלפון אם יש, אחרת הדקות שנבחרו במסך העצירה.
  L.usedMinutes = function (events, key, nativeDay) {
    if (nativeDay && nativeDay.ms != null) return Math.floor(nativeDay.ms / 60000);
    return L.daySummary(events, key).chosenMinutes;
  };

  L.budgetStatus = function (used, budget) {
    var ratio = budget > 0 ? Math.round((used / budget) * 100) / 100 : 1;
    return { used: used, budget: budget, left: Math.max(0, budget - used), over: used > budget, ratio: ratio };
  };

  // רצף: ימים רצופים בתוך התקציב, מהיום אחורה. יום בלי שימוש בכלל הוא יום טוב.
  L.streak = function (events, todayKey, opts) {
    var o = opts || {};
    var budget = o.budget == null ? 30 : o.budget;
    var native = o.native || {};
    var start = o.startKey || todayKey;
    var n = L.daysBetween(start, todayKey) + 1;
    if (n <= 0) return { current: 0, best: 0 };
    var run = 0, best = 0, good = [];
    for (var i = 0; i < n; i++) {
      var k = L.addDays(start, i);
      var ok = L.usedMinutes(events, k, native[k]) <= budget;
      good.push(ok);
      run = ok ? run + 1 : 0;
      if (run > best) best = run;
    }
    var current = 0;
    for (var j = good.length - 1; j >= 0 && good[j]; j--) current++;
    return { current: current, best: best };
  };

  /* ---------- דפוסים ---------- */

  function pausesIn(events, fromKey, toKey) {
    return events.filter(function (e) { return e.type === 'pause' && inRange(e, fromKey, toKey); });
  }

  L.hourHistogram = function (events, fromKey, toKey) {
    var h = [];
    for (var i = 0; i < 24; i++) h.push(0);
    pausesIn(events, fromKey, toKey).forEach(function (e) { h[new Date(e.t).getHours()]++; });
    return h;
  };

  // חלון של שעתיים עם הכי הרבה ניסיונות. בתיקו: החלון שמתחיל בשעה העמוסה יותר.
  L.peakWindow = function (hist, width) {
    var w = width || 2, best = null;
    for (var s = 0; s < 24; s++) {
      var c = 0;
      for (var k = 0; k < w; k++) c += hist[(s + k) % 24];
      if (c > 0 && (!best || c > best.count || (c === best.count && hist[s] > hist[best.start]))) {
        best = { start: s, end: (s + w) % 24, count: c };
      }
    }
    return best;
  };

  L.topReasons = function (events, fromKey, toKey) {
    var m = {};
    pausesIn(events, fromKey, toKey).forEach(function (e) { if (e.reason) m[e.reason] = (m[e.reason] || 0) + 1; });
    return Object.keys(m).map(function (r) { return { reason: r, count: m[r] }; })
      .sort(function (a, b) { return b.count - a.count || (a.reason < b.reason ? -1 : 1); });
  };

  function round1(x) { return Math.round(x * 10) / 10; }

  L.surfStats = function (events, fromKey, toKey) {
    var s = events.filter(function (e) {
      return e.type === 'surf' && typeof e.before === 'number' && typeof e.after === 'number' && inRange(e, fromKey, toKey);
    });
    if (!s.length) return { count: 0, avgBefore: null, avgAfter: null, avgDrop: null };
    var b = 0, a = 0;
    s.forEach(function (e) { b += e.before; a += e.after; });
    return { count: s.length, avgBefore: round1(b / s.length), avgAfter: round1(a / s.length), avgDrop: round1((b - a) / s.length) };
  };

  L.weekCompare = function (events, todayKey) {
    return {
      cur: L.rangeSummary(events, L.addDays(todayKey, -6), todayKey),
      prev: L.rangeSummary(events, L.addDays(todayKey, -13), L.addDays(todayKey, -7)),
    };
  };

  // כל החיכוך ביחד: השהיה מסתגלת, ובשעות שקטות או אחרי התקציב גם תוספת זמן ולחיצה ארוכה.
  L.friction = function (ctx) {
    var p = ctx.profile || {};
    var quiet = !!p.quietOn && L.isQuiet(ctx.now, p.quietFrom, p.quietTo);
    var budget = p.budget == null ? 30 : p.budget;
    var overBudget = (ctx.usedToday || 0) >= budget;
    var extra = quiet || overBudget ? 5 : 0;
    return {
      delay: L.delayFor(ctx.attemptsBefore, { base: p.baseDelay == null ? 8 : p.baseDelay }) + extra,
      quiet: quiet, overBudget: overBudget, hold: quiet || overBudget,
    };
  };

  L.programDay = function (startKey, todayKey, total) {
    if (!startKey) return 0;
    var d = L.daysBetween(startKey, todayKey) + 1;
    return d < 1 ? 0 : Math.min(total || 21, d);
  };

  L.prune = function (events, nowTs, keepDays) {
    var min = nowTs - (keepDays || 180) * 86400000;
    return events.filter(function (e) { return e.t >= min; });
  };

  L.formatMinutes = function (min) {
    var m = Math.max(0, Math.round(min || 0));
    if (m < 60) return m + " דק'";
    return Math.floor(m / 60) + ':' + pad(m % 60) + " שע'";
  };

  function whenScore(when, hour) {
    if (!when || when === 'any') return 0;
    var isDay = hour >= 7 && hour < 21;
    return (when === 'day') === isDay ? 1 : -10;
  }

  // רעיונות במקום לגלול: מה שמתאים לסיבה ולשעה עולה למעלה, מועדפים מקבלים דחיפה, וקצת אקראיות לגיוון.
  L.suggestAlts = function (alts, ctx, n, rnd) {
    var c = ctx || {}, r = rnd || Math.random;
    var hidden = c.hidden || [], favs = c.favs || [];
    var hour = c.hour == null ? new Date().getHours() : c.hour;
    return alts
      .filter(function (a) { return hidden.indexOf(a.id) < 0; })
      .map(function (a, i) {
        var s = 1 + ((a.good || []).indexOf(c.reason) >= 0 ? 3 : 0) + (favs.indexOf(a.id) >= 0 ? 2 : 0) + whenScore(a.when, hour);
        return { a: a, s: s + r() * 2, i: i };
      })
      .sort(function (x, y) { return y.s - x.s || x.i - y.i; })
      .slice(0, n || 3)
      .map(function (x) { return x.a; });
  };

  function hh(h) { return pad(h % 24) + ':00'; }

  // משפטי תובנה קצרים, רק כשיש מספיק נתונים כדי שיהיו נכונים.
  L.insights = function (ctx) {
    var ev = ctx.events || [], today = ctx.todayKey, labels = ctx.labels || {};
    var from14 = L.addDays(today, -13), out = [];
    var pauses = pausesIn(ev, from14, today);
    if (pauses.length >= 5) {
      var pk = L.peakWindow(L.hourHistogram(ev, from14, today));
      if (pk) out.push({ id: 'peak', text: 'רוב הדחפים מגיעים בין ' + hh(pk.start) + ' ל-' + hh(pk.end) + '. זו השעה לשים את הטלפון בצד.' });
      var tr = L.topReasons(ev, from14, today)[0];
      if (tr) out.push({ id: 'reason', text: 'הסיבה הנפוצה ביותר: ' + (labels[tr.reason] || tr.reason) + ' (' + tr.count + ' פעמים בשבועיים).' });
    }
    var w = L.weekCompare(ev, today);
    if (w.cur.attempts >= 3) {
      var pct = Math.round((w.cur.skipped / w.cur.attempts) * 100);
      out.push({ id: 'skips', text: 'השבוע ויתרת על ' + w.cur.skipped + ' מתוך ' + w.cur.attempts + ' ניסיונות פתיחה (' + pct + '%).' });
    }
    if (w.prev.attempts > 0 && w.cur.attempts !== w.prev.attempts) {
      out.push({ id: 'trend', text: 'השבוע ' + w.cur.attempts + ' ניסיונות פתיחה, לעומת ' + w.prev.attempts + ' בשבוע שלפני' + (w.cur.attempts < w.prev.attempts ? '. מגמה טובה.' : '.') });
    }
    var sf = L.surfStats(ev, L.addDays(today, -29), today);
    if (sf.count >= 2) out.push({ id: 'surf', text: 'בגלישה על הגל, הדחף ירד בממוצע מ-' + sf.avgBefore + ' ל-' + sf.avgAfter + '. הגל באמת עובר.' });
    return out;
  };

  /* ---------- מספרים עבריים ---------- */

  var ONES = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'];
  var TENS = ['', 'י', 'כ', 'ל', 'מ', 'נ', 'ס', 'ע', 'פ', 'צ'];
  var HUNDREDS = ['', 'ק', 'ר', 'ש', 'ת'];

  // גימטריה: 15 ו-16 נכתבים ט"ו וט"ז, והאלפים נשמטים כמו בשנים.
  L.gematria = function (num) {
    var n = num % 1000, s = '';
    while (n >= 400) { s += 'ת'; n -= 400; }
    if (n >= 100) { s += HUNDREDS[Math.floor(n / 100)]; n %= 100; }
    if (n === 15) s += 'טו';
    else if (n === 16) s += 'טז';
    else { s += TENS[Math.floor(n / 10)] + ONES[n % 10]; }
    return s.length === 1 ? s + '׳' : s.slice(0, -1) + '״' + s.slice(-1);
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = L;
  else { root.Rega = root.Rega || {}; root.Rega.logic = L; }
})(typeof window !== 'undefined' ? window : this);
