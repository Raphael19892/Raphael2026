/* רגע — שמירה וגשר לאנדרואיד.
   באפליקציית האנדרואיד הנתונים נשמרים דרך RegaNative (משותף למסך העצירה ולאפליקציה),
   בדפדפן ב-localStorage, ואם גם הוא חסום (למשל בתצוגה מקדימה) בזיכרון בלבד. */
(function (root) {
  'use strict';
  var R = root.Rega = root.Rega || {};
  var KEY = 'rega.v1';
  var bridge = root.RegaNative;

  /* ---------- הגשר לאנדרואיד ---------- */
  var N = R.native = { ok: !!bridge };

  function call(name, args, json) {
    if (!bridge || typeof bridge[name] !== 'function') return undefined;
    try {
      var v = bridge[name].apply(bridge, args || []);
      if (!json) return v;
      return v ? JSON.parse(v) : null;
    } catch (e) {
      if (root.console) console.warn('RegaNative.' + name, e);
      return undefined;
    }
  }

  N.info = function () { return call('info', [], true) || {}; };            // {version, guard, passUntil, targets}
  N.launch = function () { return call('launchInfo', [], true) || null; };  // {mode: 'pause'|'timeup', pkg, label}
  N.stats = function (days) { return call('stats', [days || 60], true) || {}; }; // {'2026-12-20': {ms, opens, scrolls, intercepts}}
  N.allow = function (minutes, pkg) { return call('allow', [minutes | 0, pkg || '']); };
  N.goHome = function () { return call('goHome'); };
  N.openAccessibility = function () { return call('openAccessibilitySettings'); };
  N.openAppInfo = function () { return call('openAppInfo'); };
  N.setTargets = function (pkgs) { return call('setTargets', [pkgs.join(',')]); };
  N.installed = function (pkgs) { return call('installed', [pkgs.join(',')], true) || []; };
  N.share = function (text) { return call('share', [text]); };
  N.vibrate = function (ms) { return call('vibrate', [ms | 0]); };
  N.openApp = function (pkg) { return call('openApp', [pkg]); };
  N.setPass = function (minutes) { return call('setPass', [minutes | 0]); };

  /* ---------- מצב ברירת מחדל ---------- */
  function defaults() {
    return {
      v: 1,
      profile: {
        name: '', why: '',
        sessionMin: 10,      // כמה דקות נמשכת "כניסה קטנה" (הערכה של המשתמש)
        budget: 30,          // דקות ביום
        baseDelay: 8,        // שניות נשימה לפני שאפשר להיכנס
        quietOn: true, quietFrom: '23:00', quietTo: '07:00',
        startKey: null, onboarded: false, theme: 'auto',
      },
      events: [],
      program: { startKey: null, done: {} },
      alts: { custom: [], hidden: [], favs: [] },
      plans: [],
      apps: ['com.instagram.android'],
    };
  }

  function migrate(st) {
    var d = defaults();
    if (!st || typeof st !== 'object' || st.v !== 1) return d;
    var p = st.profile && typeof st.profile === 'object' ? st.profile : {};
    Object.keys(d.profile).forEach(function (k) { if (!(k in p)) p[k] = d.profile[k]; });
    st.profile = p;
    st.events = Array.isArray(st.events) ? st.events.filter(function (e) { return e && typeof e.t === 'number'; }) : [];
    st.program = st.program && typeof st.program === 'object' ? st.program : d.program;
    st.program.done = st.program.done || {};
    st.alts = st.alts && typeof st.alts === 'object' ? st.alts : d.alts;
    ['custom', 'hidden', 'favs'].forEach(function (k) { if (!Array.isArray(st.alts[k])) st.alts[k] = []; });
    st.plans = Array.isArray(st.plans) ? st.plans : [];
    st.apps = Array.isArray(st.apps) && st.apps.length ? st.apps : d.apps;
    if (R.logic) st.events = R.logic.prune(st.events, Date.now(), 400);
    return st;
  }

  function backend() {
    if (bridge && typeof bridge.load === 'function') {
      return { kind: 'native', get: function () { return call('load', [KEY]); }, set: function (v) { call('save', [KEY, v]); } };
    }
    try {
      var t = '__rega_test';
      root.localStorage.setItem(t, '1');
      root.localStorage.removeItem(t);
      return {
        kind: 'local',
        get: function () { return root.localStorage.getItem(KEY); },
        set: function (v) { root.localStorage.setItem(KEY, v); },
      };
    } catch (e) { /* חסום: נמשיך בזיכרון */ }
    var mem = null;
    return { kind: 'memory', get: function () { return mem; }, set: function (v) { mem = v; } };
  }

  /* ---------- ממשק השמירה ---------- */
  var S = R.store = { state: defaults(), kind: 'memory', failed: false };
  var b = null;

  S.load = function () {
    if (!b) b = backend();   // פעם אחת: בזיכרון, יצירה מחדש הייתה מוחקת הכול
    S.kind = b.kind;
    var raw = null, st = null;
    try { raw = b.get(); } catch (e) { raw = null; }
    try { st = raw ? JSON.parse(raw) : null; } catch (e) { st = null; }
    S.state = migrate(st);
    return S.state;
  };

  S.save = function () {
    try { b.set(JSON.stringify(S.state)); S.failed = false; }
    catch (e) { S.failed = true; }
  };

  S.log = function (ev) {
    if (typeof ev.t !== 'number') ev.t = Date.now();
    S.state.events.push(ev);
    S.save();
    return ev;
  };

  S.update = function (fn) { fn(S.state); S.save(); };

  S.exportJSON = function () { return JSON.stringify(S.state); };

  S.importJSON = function (text) {
    var st = JSON.parse(text);
    if (!st || st.v !== 1 || !Array.isArray(st.events) || !st.profile) throw new Error('not a Rega backup');
    S.state = migrate(st);
    S.save();
  };

  S.reset = function () { S.state = defaults(); S.save(); };
  S.defaults = defaults;
})(typeof window !== 'undefined' ? window : this);
