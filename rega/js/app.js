/* רגע — הפעלה, ניווט וחיווט אירועים. */
(function (root) {
  'use strict';
  var R = root.Rega, U = R.ui, S = R.store, N = R.native, F = R.flows, L = R.logic;
  var A = R.acts;
  var app = R.app = R.app || {};
  var ROUTES = ['home', 'alts', 'insights', 'program', 'prefs', 'guide', 'why'];
  var TAB_OF = { guide: 'prefs', why: 'prefs' };

  /* נתוני השומר באנדרואיד (דקות, פתיחות, גלילות), עם מטמון קצר */
  var cache = null, cachedAt = 0, themeSet = false, viewerTheme = null;
  app.nativeStats = function () {
    if (!N.ok) return {};
    var now = Date.now();
    if (!cache || now - cachedAt > 4000) { cache = N.stats(60) || {}; cachedAt = now; }
    return cache;
  };
  app.nativeDay = function (key) { return N.ok ? app.nativeStats()[key] : undefined; };

  app.applyTheme = function () {
    var t = S.state && S.state.profile.theme;
    // באנדרואיד ה-WebView לא תמיד יודע אם הטלפון במצב כהה, אז שואלים את האפליקציה.
    if (t !== 'light' && t !== 'dark' && N.ok) {
      var night = N.info().night;
      if (typeof night === 'boolean') t = night ? 'dark' : 'light';
    }
    // מי שמציג את הדף (למשל claude.ai) אולי קבע בהיר או כהה בעצמו. זוכרים את זה ומחזירים כשחוזרים ל"לפי הטלפון".
    var el = document.documentElement;
    if (!themeSet) viewerTheme = el.getAttribute('data-theme');
    if (t === 'light' || t === 'dark') { el.setAttribute('data-theme', t); themeSet = true; return; }
    if (!themeSet) return;
    if (viewerTheme) el.setAttribute('data-theme', viewerTheme); else el.removeAttribute('data-theme');
    themeSet = false;
  };

  app.route = function () {
    var h = (location.hash || '').replace('#', '');
    return ROUTES.indexOf(h) >= 0 ? h : 'home';
  };

  app.render = function () {
    if (F.isOpen()) return;
    var r = app.route();
    var main = document.getElementById('app');
    try {
      main.innerHTML = R.screens[r]();
    } catch (e) {
      main.innerHTML = '<div class="wrap view"><h1 class="t2">משהו השתבש בהצגת המסך</h1>' +
        '<p>הנתונים שלך שמורים. אפשר לחזור למסך הבית.</p><a class="btn sun" href="#home">למסך הבית</a></div>';
      if (root.console) console.error(e);
    }
    var tab = TAB_OF[r] || r;
    document.querySelectorAll('#tabs a').forEach(function (a) {
      if (a.getAttribute('href') === '#' + tab) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  };

  app.go = function (r) {
    if (location.hash === '#' + r) app.render();
    else location.hash = r;
    root.scrollTo(0, 0);
  };

  // נקרא מהאנדרואיד כשמסך העצירה נפתח מחדש (למשל כשאינסטגרם נפתח שוב).
  R.onLaunch = function () {
    var info = N.launch();
    if (!info || !info.mode) return;
    cache = null;
    U.closeSheet();
    S.load();
    app.applyTheme();
    F.pause({ src: 'native', mode: info.mode, pkg: info.pkg, label: info.label });
  };

  // חזרה לאפליקציה: אולי מסך העצירה רשם בינתיים אירועים, אז טוענים מחדש.
  R.onResume = function () {
    cache = null;
    app.applyTheme();
    if (!F.isOpen()) { S.load(); app.render(); }
    else if (F.step === 3 && document.querySelector('#flow .onb')) F.welcome(3);
  };

  // מקש "חזרה" באנדרואיד. מחזיר false כשאין לאן לחזור, ואז האפליקציה נסגרת.
  R.onBack = function () {
    if (document.getElementById('sheet').innerHTML) { U.closeSheet(); return true; }
    if (F.isOpen()) { F.back(); return true; }
    if (app.route() !== 'home') { app.go('home'); return true; }
    return false;
  };

  /* claude.ai טוען את הדף מחדש כשיוצאת גרסה חדשה. טיוטות שעוד לא נשמרו חוזרות למקומן. */
  var hot = root.claude && root.claude.hot;
  function drafts() {
    var out = {};
    document.querySelectorAll('#app input[id], #app textarea[id], #flow textarea[id], #flow input[id]').forEach(function (e) {
      if (!e.hasAttribute('data-pf') && (e.type === 'text' || e.tagName === 'TEXTAREA') && e.value) out[e.id] = e.value;
    });
    return out;
  }
  function restore(data) {
    if (!data || typeof data !== 'object') return;
    if (typeof data.step === 'number' && !S.state.profile.onboarded) F.welcome(data.step);
    var d = data.drafts || {};
    Object.keys(d).forEach(function (id) {
      var e = document.getElementById(id);
      if (e && !e.value && typeof d[id] === 'string') e.value = d[id];
    });
  }

  function boot() {
    S.load();
    app.applyTheme();
    if (N.ok) {
      var info = N.launch();
      if (info && info.mode) {
        F.pause({ src: 'native', mode: info.mode, pkg: info.pkg, label: info.label });
        return;
      }
    }
    app.render();
    if (!S.state.profile.onboarded) F.welcome(0);
    else if (location.hash === '#pause') F.pause({ src: 'web' });
    else if (location.hash === '#surf') F.surf('app');
    if (hot && typeof hot.snapshot === 'function') {
      hot.snapshot(function () {
        return { drafts: drafts(), step: document.querySelector('#flow .onb') ? F.step : null };
      });
    }
    if (hot && typeof hot.ready === 'function') hot.ready(restore);
  }

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) {
      if (e.target.id === 'sheet') U.closeSheet();
      return;
    }
    var fn = A[el.getAttribute('data-act')];
    if (fn) { e.preventDefault(); fn(el, e); }
  });

  root.addEventListener('hashchange', function () {
    if (location.hash === '#pause') { if (!F.isOpen()) F.pause({ src: 'manual' }); return; }
    if (location.hash === '#surf') { if (!F.isOpen()) F.surf('app'); return; }
    app.render();
    root.scrollTo(0, 0);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && document.getElementById('sheet').innerHTML) U.closeSheet();
  });

  // חזרה מהגדרות הטלפון או מאפליקציה אחרת: לרענן את מצב השומר ואת הנתונים.
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') R.onResume();
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(typeof window !== 'undefined' ? window : this);
