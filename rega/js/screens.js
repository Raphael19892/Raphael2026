/* רגע — המסכים הרגילים: בית, במקום, מגמות, תוכנית, הגדרות, התקנה, ומחקר. */
(function (root) {
  'use strict';
  var R = root.Rega, U = R.ui, L = R.logic, C = R.content, S = R.store, N = R.native;
  var A = R.acts = R.acts || {};
  var esc = U.esc, icon = U.icon;
  var V = R.screens = {};

  function reasonLabel(id) {
    var r = C.reasons.filter(function (x) { return x.id === id; })[0];
    return r ? r.label : id;
  }
  function labels() { var m = {}; C.reasons.forEach(function (r) { m[r.id] = r.label; }); return m; }
  function today() { return L.dayKey(Date.now()); }
  function allAlts() { return C.alts.concat(S.state.alts.custom || []); }
  function guardOn() { return N.ok && !!N.info().guard; }

  function banner() {
    if (S.kind === 'memory') return '<p class="banner">מצב תצוגה: בדפדפן הזה הנתונים לא נשמרים אחרי סגירה.</p>';
    if (S.failed) return '<p class="banner">השמירה נכשלה. כדאי לגבות את הנתונים בהגדרות.</p>';
    return '';
  }

  /* ======================= בית ======================= */

  V.home = function () {
    var st = S.state, p = st.profile, now = new Date(), t = today();
    var day = L.daySummary(st.events, t);
    var weekFrom = L.addDays(t, -6);
    var weekMin = L.reclaimedMinutes(st.events, p.sessionMin, weekFrom, t);
    var allSkips = L.rangeSummary(st.events).skipped;
    var jarNo = allSkips ? Math.floor((allSkips - 1) / U.JAR_CAP) + 1 : 1;
    var inJar = allSkips ? allSkips - (jarNo - 1) * U.JAR_CAP : 0;
    var fresh = R.app.freshSkip === allSkips;
    R.app.freshSkip = null;
    var nd = R.app.nativeDay(t);
    var used = L.usedMinutes(st.events, t, nd);
    var b = L.budgetStatus(used, p.budget);
    var streak = L.streak(st.events, t, { budget: p.budget, startKey: p.startKey || t, native: R.app.nativeStats() });
    var pday = L.programDay(st.program.startKey, t);
    var mission = pday ? C.program[pday - 1] : null;
    var ins = L.insights({ events: st.events, todayKey: t, labels: labels() })[0];
    var big = weekMin >= 60 ? (Math.floor(weekMin / 60) + ':' + ('0' + (weekMin % 60)).slice(-2) + "<small> שע'</small>") : weekMin + "<small> דק'</small>";

    var guard = '';
    if (N.ok) {
      var on = guardOn();
      guard = '<div class="status"><span class="dot ' + (on ? 'on' : 'off') + '"></span><div class="grow">' +
        '<p class="t3">' + (on ? 'השומר פעיל' : 'השומר כבוי') + '</p>' +
        '<p class="muted small">' + (on ? 'בכל פתיחה של אינסטגרם רגע יעצור לכמה נשימות.' : 'בלי השומר, רגע לא יודע מתי אינסטגרם נפתח.') + '</p>' +
        (on ? '' : '<button class="btn sun sm" style="margin-top:10px" data-act="guard-on">הפעלת השומר</button>') +
        '</div></div>';
    }

    return banner() +
      '<div class="band hero"><div class="wrap">' +
        '<div><p class="t3">' + U.greeting(now) + (p.name ? ', ' + esc(p.name) : '') + '</p>' +
        '<p class="muted small">' + esc(U.hebrewDate(now)) + ', ' + esc(U.gregDate(now)) + '</p></div>' +
        '<div class="hero-grid">' + U.jar(inJar, fresh) +
          '<div><p class="bignum num">' + big + '</p><p>חזרו אליך השבוע</p>' +
          '<p class="muted small" style="margin-top:6px">' + (allSkips ? 'צנצנת ' + jarNo + ': ' + inJar + ' מתוך ' + U.JAR_CAP + ' אבנים' : 'כל ויתור מוסיף אבן לצנצנת') + '</p></div>' +
        '</div>' +
        '<div class="today" role="group" aria-label="היום">' +
          '<div><b>' + day.attempts + '</b><span>ניסיונות היום</span></div>' +
          '<div><b>' + day.skipped + '</b><span>ויתורים</span></div>' +
          '<div><b>' + day.opened + '</b><span>כניסות</span></div>' +
        '</div>' +
        '<div class="stack" style="gap:6px"><div class="row spread small"><span>' + (nd ? 'באינסטגרם היום' : 'זמן שנבחר היום') + '</span><span>' + b.used + ' מתוך ' + b.budget + " דק'</span></div>" +
        '<div class="meter' + (b.over ? ' over' : '') + '"><i style="width:' + Math.min(100, Math.round(b.ratio * 100)) + '%"></i></div></div>' +
      '</div></div>' +
      '<div class="wrap view" style="padding-top:22px">' +
        '<div class="stack">' +
          '<button class="btn sun block" data-act="surf">יש לי דחף עכשיו</button>' +
          '<button class="btn line block" data-act="go-pick">רעיון במקום לגלול</button>' +
          (N.ok ? '' : '<button class="btn ghost block" data-act="pause-try">לנסות את מסך העצירה</button>') +
        '</div>' +
        guard +
        (mission ? '<div class="panel stack"><p class="muted small">יום ' + pday + ' מתוך 21</p><p class="t2">' + esc(mission.title) + '</p>' +
          '<p>' + esc(mission.why) + '</p><div><a class="btn line sm" href="#program">למשימה</a></div></div>' : '') +
        '<div class="kpis">' +
          '<div class="kpi"><b>' + streak.current + '</b><span>ימים ברצף בתוך התקציב</span></div>' +
          '<div class="kpi"><b>' + streak.best + '</b><span>השיא שלך</span></div>' +
        '</div>' +
        (ins ? '<p class="insight">' + esc(ins.text) + '</p>' : '') +
      '</div>';
  };

  A['go-pick'] = function () { R.app.go('alts'); V.pickRandom(true); };
  A['pause-try'] = function () { R.flows.pause({ src: 'manual' }); };
  A['guard-on'] = function () { N.openAccessibility(); };

  /* ======================= במקום ======================= */

  var altFilter = 'all', picked = null;

  V.pickRandom = function (scroll) {
    var list = L.suggestAlts(allAlts(), { hour: new Date().getHours(), favs: S.state.alts.favs, hidden: S.state.alts.hidden }, 6);
    var others = list.filter(function (a) { return !picked || a.id !== picked.id; });
    picked = others[Math.floor(Math.random() * others.length)] || list[0] || null;
    var el = document.getElementById('alt-pick');
    if (el) el.outerHTML = pickPanel();
    if (scroll) setTimeout(function () { window.scrollTo(0, 0); }, 0);
  };

  function pickPanel() {
    if (!picked) return '<div id="alt-pick"></div>';
    return '<div class="panel band stack" id="alt-pick" style="border-radius:20px">' +
      '<p class="muted small">אולי עכשיו:</p><p class="t2">' + esc(picked.title) + '</p>' +
      '<p class="muted small">' + (picked.mins | 0) + " דק'</p>" +
      '<div class="row wrap-row"><button class="btn sun sm" data-act="alt-do" data-id="' + esc(picked.id) + '">עשיתי</button>' +
      '<button class="btn line sm" data-act="alt-shuffle">רעיון אחר</button></div></div>';
  }

  V.alts = function () {
    var st = S.state, favs = st.alts.favs, hidden = st.alts.hidden;
    if (!picked) {
      var first = L.suggestAlts(allAlts(), { hour: new Date().getHours(), favs: favs, hidden: hidden }, 1);
      picked = first[0] || null;
    }
    var cats = [{ id: 'all', label: 'הכול' }, { id: 'fav', label: 'מועדפים' }].concat(C.cats);
    var items = allAlts().filter(function (a) {
      if (hidden.indexOf(a.id) >= 0) return false;
      if (altFilter === 'all') return true;
      if (altFilter === 'fav') return favs.indexOf(a.id) >= 0;
      return a.cat === altFilter;
    });
    var done = {};
    st.events.forEach(function (e) { if (e.type === 'alt') done[e.id] = (done[e.id] || 0) + 1; });
    return banner() + '<div class="wrap view">' +
      '<div><h1 class="t1">במקום לגלול</h1>' +
      '<p class="lead muted" style="margin-top:8px">רעיונות של דקה עד רבע שעה. מה שמסומן בכוכב יופיע ראשון במסך העצירה.</p></div>' +
      pickPanel() +
      '<div class="chips" role="group" aria-label="סינון">' + cats.map(function (c) {
        return '<button class="chip" data-act="alt-filter" data-id="' + c.id + '" aria-pressed="' + (altFilter === c.id) + '">' + esc(c.label) + '</button>';
      }).join('') + '</div>' +
      '<div class="list">' + (items.length ? items.map(function (a) {
        var fav = favs.indexOf(a.id) >= 0;
        return '<div class="item"><div class="txt"><p style="font-weight:600">' + esc(a.title) + '</p>' +
          '<p class="meta">' + (a.mins | 0) + " דק'" + (done[a.id] ? ', נעשה ' + done[a.id] + ' פעמים' : '') + '</p></div>' +
          '<button class="iconbtn" data-act="alt-fav" data-id="' + esc(a.id) + '" aria-pressed="' + fav + '" aria-label="מועדף" style="color:' + (fav ? 'var(--sun)' : 'var(--muted)') + '">' +
            '<svg viewBox="0 0 24 24" fill="' + (fav ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="m12 3.8 2.5 5.1 5.6.8-4 3.9 1 5.6-5.1-2.7-5 2.7 1-5.6-4.1-3.9 5.6-.8z"/></svg></button>' +
          '<button class="iconbtn" data-act="alt-menu" data-id="' + esc(a.id) + '" aria-label="אפשרויות">' + icon('more') + '</button></div>';
      }).join('') : '<p class="muted" style="padding:16px 0">אין כאן עדיין רעיונות. הכוכב ליד רעיון מוסיף אותו לכאן.</p>') + '</div>' +
      '<div class="row wrap-row"><button class="btn line" data-act="alt-add">' + icon('plus') + 'רעיון משלי</button>' +
      (hidden.length ? '<button class="btn ghost" data-act="alt-unhide">להחזיר ' + hidden.length + ' מוסתרים</button>' : '') + '</div>' +
      '</div>';
  };

  function findAlt(id) { return allAlts().filter(function (a) { return a.id === id; })[0]; }

  A['alt-filter'] = function (el) { altFilter = el.getAttribute('data-id'); R.app.render(); };
  A['alt-shuffle'] = function () { V.pickRandom(false); };

  A['alt-do'] = function (el) {
    var a = findAlt(el.getAttribute('data-id'));
    if (!a) return;
    S.log({ type: 'alt', id: a.id });
    var inFlow = R.flows.isOpen();
    var native = R.flows.ctx && R.flows.ctx.ctx && R.flows.ctx.ctx.src === 'native';
    if (a.open === 'surf') { R.flows.surf(inFlow ? 'pause' : 'app'); return; }
    if (a.open === 'avot') { V.avot(); return; }
    U.toast('נרשם. בהצלחה עם "' + a.title + '".');
    if (native) { setTimeout(function () { N.goHome(); }, 900); return; }
    if (inFlow) { R.flows.close(); return; }
    V.pickRandom(false);
    R.app.render();
  };

  A['alt-fav'] = function (el) {
    var id = el.getAttribute('data-id');
    S.update(function (st) {
      var i = st.alts.favs.indexOf(id);
      if (i >= 0) st.alts.favs.splice(i, 1); else st.alts.favs.push(id);
    });
    R.app.render();
  };

  A['alt-menu'] = function (el) {
    var a = findAlt(el.getAttribute('data-id'));
    if (!a) return;
    var custom = (S.state.alts.custom || []).some(function (c) { return c.id === a.id; });
    U.sheet('<p class="t3">' + esc(a.title) + '</p><div class="stack">' +
      '<button class="btn block" data-act="alt-do" data-id="' + esc(a.id) + '">עשיתי עכשיו</button>' +
      '<button class="btn block" data-act="alt-hide" data-id="' + esc(a.id) + '">להסתיר מהרשימה</button>' +
      (custom ? '<button class="btn block" data-act="alt-del" data-id="' + esc(a.id) + '">מחיקה</button>' : '') +
      '<button class="btn ghost block" data-act="sheet-close">סגירה</button></div>', a.title);
  };

  A['alt-hide'] = function (el) {
    var id = el.getAttribute('data-id');
    S.update(function (st) { if (st.alts.hidden.indexOf(id) < 0) st.alts.hidden.push(id); });
    U.closeSheet();
    if (picked && picked.id === id) picked = null;
    R.app.render();
    U.toast('הוסתר. אפשר להחזיר בתחתית הרשימה.');
  };

  A['alt-unhide'] = function () { S.update(function (st) { st.alts.hidden = []; }); R.app.render(); };

  A['alt-del'] = function (el) {
    var id = el.getAttribute('data-id');
    S.update(function (st) { st.alts.custom = st.alts.custom.filter(function (c) { return c.id !== id; }); });
    U.closeSheet();
    if (picked && picked.id === id) picked = null;
    R.app.render();
  };

  A['alt-add'] = function () {
    U.sheet('<p class="t3">רעיון משלי</p>' +
      '<form id="alt-form" class="stack">' +
      '<label class="field">מה עושים?<input type="text" id="na-title" maxlength="70" required placeholder="למשל: לנגן חמש דקות בגיטרה"></label>' +
      '<div class="row"><label class="field grow">כמה דקות?<input type="number" id="na-mins" min="1" max="60" value="5" inputmode="numeric"></label>' +
      '<label class="field grow">קטגוריה<select id="na-cat">' + C.cats.map(function (c) { return '<option value="' + c.id + '">' + esc(c.label) + '</option>'; }).join('') + '</select></label></div>' +
      '<button class="btn sun block" type="submit">הוספה</button>' +
      '<button class="btn ghost block" type="button" data-act="sheet-close">ביטול</button></form>', 'רעיון משלי');
  };

  root.addEventListener('submit', function (e) {
    if (e.target.id === 'alt-form') {
      e.preventDefault();
      var title = document.getElementById('na-title').value.trim();
      if (!title) return;
      var mins = Math.max(1, Math.min(60, +document.getElementById('na-mins').value || 5));
      var cat = document.getElementById('na-cat').value;
      S.update(function (st) { st.alts.custom.push({ id: 'c' + Date.now(), title: title, mins: mins, cat: cat, when: 'any', good: [] }); });
      U.closeSheet();
      altFilter = 'all';
      R.app.render();
      U.toast('נוסף לרשימה.');
    } else if (e.target.id === 'plan-form') {
      e.preventDefault();
      var ifv = document.getElementById('pl-if').value.trim(), thenv = document.getElementById('pl-then').value.trim();
      if (!ifv || !thenv) return;
      S.update(function (st) { st.plans.push({ if: ifv, then: thenv }); });
      R.app.render();
      U.toast('התוכנית נשמרה. היא תופיע במסך העצירה.');
    } else if (e.target.id === 'import-form') {
      e.preventDefault();
      try {
        S.importJSON(document.getElementById('imp-text').value);
        R.app.render();
        U.toast('הנתונים שוחזרו.');
      } catch (err) {
        U.toast('זה לא נראה כמו גיבוי של רגע. כדאי להעתיק אותו שוב, במלואו.', 3600);
      }
    }
  });

  V.avot = function () {
    var q = C.quotes[Math.floor(Math.random() * C.quotes.length)];
    U.sheet('<blockquote class="quote" style="margin:12px auto">' + esc(q.text) + '<cite>' + esc(q.src) + '</cite></blockquote>' +
      '<div class="stack"><button class="btn sun block" data-act="avot-next">עוד אחד</button>' +
      '<button class="btn ghost block" data-act="avot-close">סגירה</button></div>', 'פרקי אבות');
  };
  A['avot-next'] = function () { V.avot(); };
  A['avot-close'] = function () {
    U.closeSheet();
    var native = R.flows.ctx && R.flows.ctx.ctx && R.flows.ctx.ctx.src === 'native';
    if (native) N.goHome();
    else if (R.flows.isOpen()) R.flows.close();
  };
  A['sheet-close'] = function () { U.closeSheet(); };

  /* ======================= מגמות ======================= */

  V.insights = function () {
    var st = S.state, p = st.profile, t = today();
    var days = L.lastDays(t, 14);
    var native = R.app.nativeStats();
    var hasNative = N.ok;
    var w = L.weekCompare(st.events, t);
    var total = L.rangeSummary(st.events);
    var head, sub;
    if (!total.attempts && !total.surfs) {
      head = 'עוד אין נתונים';
      sub = 'בפעם הבאה שהיד תיגש לאינסטגרם, הנתונים יתחילו להצטבר כאן.';
    } else if (w.cur.attempts) {
      head = 'השבוע ויתרת על ' + w.cur.skipped + ' מתוך ' + w.cur.attempts;
      sub = 'ניסיונות לפתוח את אינסטגרם בשבעת הימים האחרונים.';
    } else {
      head = 'השבוע אפס ניסיונות';
      sub = 'שבוע בלי ניסיון פתיחה אחד. זה כבר הרגל חדש.';
    }
    var sums = days.map(function (k) { return L.daySummary(st.events, k); });
    var max = Math.max(1, Math.max.apply(null, sums.map(function (s) { return s.attempts; })));
    var bars = sums.map(function (s, i) {
      return '<div class="bar" title="' + days[i] + '">' +
        (s.skipped ? '<i class="s" style="height:' + (s.skipped / max * 100) + '%"></i>' : '') +
        (s.opened ? '<i class="o" style="height:' + (s.opened / max * 100) + '%"></i>' : '') + '</div>';
    }).join('');
    var dayLabels = days.map(function (k) { return '<span>' + U.weekdayLetter(k) + '</span>'; }).join('');

    var minutesSection = '';
    if (hasNative) {
      var mins = days.map(function (k) { return L.usedMinutes(st.events, k, native[k]); });
      var mmax = Math.max(p.budget, Math.max.apply(null, mins), 1);
      var scrolls = days.reduce(function (a, k) { return a + ((native[k] && native[k].scrolls) || 0); }, 0);
      minutesSection = '<section><div class="section-h"><h2 class="t3">דקות באינסטגרם ביום</h2><span class="muted small">הקו: תקציב של ' + p.budget + " דק'</span></div>" +
        '<div style="position:relative"><div class="bars">' + mins.map(function (m, i) {
          return '<div class="bar" title="' + days[i] + ': ' + m + '"><i class="' + (m > p.budget ? 'o' : 's') + '" style="height:' + (m / mmax * 100) + '%"></i></div>';
        }).join('') + '</div><div style="position:absolute;inset-inline:0;bottom:' + (p.budget / mmax * 150) + 'px;border-top:2px dashed var(--muted)"></div></div>' +
        '<div class="barlabels">' + dayLabels + '</div>' +
        (scrolls ? '<p class="muted small" style="margin-top:8px">' + scrolls.toLocaleString('he-IL') + ' החלקות בשבועיים האחרונים.</p>' : '') + '</section>';
    }

    var hist = L.hourHistogram(st.events, L.addDays(t, -29), t);
    var hmax = Math.max(1, Math.max.apply(null, hist));
    var reasons = L.topReasons(st.events, L.addDays(t, -29), t);
    var rmax = reasons.length ? reasons[0].count : 1;
    var surf = L.surfStats(st.events);
    var reclaimedAll = L.reclaimedMinutes(st.events, p.sessionMin);
    var streak = L.streak(st.events, t, { budget: p.budget, startKey: p.startKey || t, native: native });
    var ins = L.insights({ events: st.events, todayKey: t, labels: labels() });

    return banner() + '<div class="wrap view">' +
      '<div><h1 class="t1">' + esc(head) + '</h1><p class="lead muted" style="margin-top:8px">' + esc(sub) + '</p></div>' +
      '<div class="kpis">' +
        '<div class="kpi"><b>' + L.formatMinutes(reclaimedAll) + '</b><span>חזרו אליך מאז ההתחלה (הערכה)</span></div>' +
        '<div class="kpi"><b>' + (total.attempts ? Math.round(total.skipped / total.attempts * 100) : 0) + '%</b><span>מכל הניסיונות מאז ההתחלה הסתיימו בוויתור</span></div>' +
        '<div class="kpi"><b>' + streak.current + '</b><span>ימים ברצף בתוך התקציב</span></div>' +
        '<div class="kpi"><b>' + (surf.count ? surf.avgBefore + '←' + surf.avgAfter : '–') + '</b><span>עוצמת הדחף לפני ואחרי גל</span></div>' +
      '</div>' +
      '<section><div class="section-h"><h2 class="t3">14 הימים האחרונים</h2>' +
        '<div class="legend"><span><i style="background:var(--sea)"></i>ויתורים</span><span><i style="background:var(--sun)"></i>כניסות</span></div></div>' +
        '<div class="bars" role="img" aria-label="ויתורים וכניסות ב-14 הימים האחרונים">' + bars + '</div><div class="barlabels">' + dayLabels + '</div></section>' +
      minutesSection +
      '<section><h2 class="t3" style="margin-bottom:10px">מתי זה קורה</h2>' +
        '<div class="hours" role="img" aria-label="ניסיונות לפי שעה ביממה">' + hist.map(function (c, h) {
          return '<i title="' + h + ':00, ' + c + '" style="opacity:' + (c ? (0.18 + 0.82 * c / hmax).toFixed(2) : 0.07) + '"></i>';
        }).join('') + '</div>' +
        '<div class="hourlabels"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div></section>' +
      '<section><h2 class="t3" style="margin-bottom:6px">מה הביא אותך</h2>' +
        (reasons.length ? reasons.map(function (r) {
          return '<div class="hbar"><span>' + esc(reasonLabel(r.reason)) + '</span><div class="track"><i style="width:' + (r.count / rmax * 100) + '%"></i></div><span class="num">' + r.count + '</span></div>';
        }).join('') : '<p class="muted">כשבוחרים סיבה במסך העצירה, היא נספרת כאן.</p>') + '</section>' +
      (ins.length ? '<section><h2 class="t3">מה הנתונים אומרים</h2><div class="list">' + ins.map(function (i) { return '<p class="insight">' + esc(i.text) + '</p>'; }).join('') + '</div></section>' : '') +
      '</div>';
  };

  /* ======================= תוכנית ======================= */

  V.program = function () {
    var st = S.state, t = today(), pday = L.programDay(st.program.startKey, t), done = st.program.done;
    var count = Object.keys(done).length;
    var head = '<div><h1 class="t1">21 ימים</h1><p class="lead muted" style="margin-top:8px">משימה קטנה ומעשית בכל יום, כדי שהסביבה תעבוד בשבילך ולא נגד.</p></div>';
    if (!pday) {
      return banner() + '<div class="wrap view">' + head +
        '<button class="btn sun block" data-act="prog-start">להתחיל היום</button></div>';
    }
    return banner() + '<div class="wrap view">' + head +
      '<div class="stack" style="gap:6px"><div class="row spread small"><span>' + count + ' מתוך 21 משימות</span><span>יום ' + pday + '</span></div>' +
      '<div class="meter"><i style="width:' + Math.round(count / 21 * 100) + '%"></i></div></div>' +
      '<div class="list">' + C.program.map(function (m, i) {
        var n = i + 1, isDone = !!done[n], cls = isDone ? 'done' : n === pday ? 'today' : n > pday ? 'locked' : '';
        return '<div class="day ' + cls + '"><span class="n num" aria-hidden="true">' + (isDone ? '✓' : n) + '</span>' +
          '<details' + (n === pday ? ' open' : '') + '><summary>' + esc(m.title) + (n > pday ? '<span class="sr"> (עוד לא נפתח)</span>' : '') + '</summary>' +
          '<p>' + esc(m.why) + '</p><ol>' + m.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' +
          (n <= pday ? '<button class="btn sm ' + (isDone ? 'line' : 'sun') + '" data-act="prog-done" data-n="' + n + '">' + (isDone ? 'לבטל סימון' : 'סיימתי') + '</button>' : '<p class="muted small">ייפתח ביום ' + n + '.</p>') +
          '</details></div>';
      }).join('') + '</div>' +
      '<button class="btn ghost" data-act="prog-restart">להתחיל את התוכנית מחדש</button></div>';
  };

  A['prog-start'] = function () { S.update(function (st) { st.program.startKey = today(); st.program.done = {}; }); R.app.render(); };
  A['prog-done'] = function (el) {
    var n = el.getAttribute('data-n');
    S.update(function (st) { if (st.program.done[n]) delete st.program.done[n]; else st.program.done[n] = Date.now(); });
    R.app.render();
    if (S.state.program.done[n]) U.toast('יום ' + n + ' סומן.');
  };
  A['prog-restart'] = function () {
    U.confirm('להתחיל את 21 הימים מההתחלה? הסימונים יימחקו.', 'להתחיל מחדש').then(function (ok) {
      if (ok) A['prog-start']();
    });
  };

  /* ======================= הגדרות ======================= */

  function sel(key, opts, val, unit) {
    return '<select data-pf="' + key + '" id="pf-' + key + '">' + opts.map(function (o) {
      return '<option value="' + o + '"' + (o === val ? ' selected' : '') + '>' + o + ' ' + unit + '</option>';
    }).join('') + '</select>';
  }

  V.prefs = function () {
    var st = S.state, p = st.profile;
    var guard = '';
    if (N.ok) {
      var on = guardOn(), info = N.info();
      var installed = N.installed(C.apps.map(function (a) { return a.pkg; }));
      guard = '<section class="panel stack"><h2 class="t3">השומר</h2>' +
        '<div class="status"><span class="dot ' + (on ? 'on' : 'off') + '"></span><p class="grow">' + (on ? 'פעיל. רגע עוצר את האפליקציות שמסומנות כאן.' : 'כבוי. צריך להפעיל אותו בהגדרות הנגישות של הטלפון.') + '</p></div>' +
        '<div class="row wrap-row"><button class="btn ' + (on ? 'line' : 'sun') + ' sm" data-act="guard-on">הגדרות נגישות</button>' +
        '<button class="btn line sm" data-act="app-info">פרטי האפליקציה</button></div>' +
        (info.passUntil && info.passUntil > Date.now() ? '<p class="muted small">יש כרגע כניסה פתוחה עד ' + U.time(info.passUntil) + '.</p>' : '') +
        '<p class="muted small">אילו אפליקציות לעצור:</p>' +
        '<div class="list">' + C.apps.map(function (a) {
          var has = installed.indexOf(a.pkg) >= 0, checked = st.apps.indexOf(a.pkg) >= 0;
          return '<label class="switch"><span>' + esc(a.label) + (has ? '' : ' <span class="muted small">(לא מותקנת)</span>') + '</span>' +
            '<input type="checkbox" data-pf-app="' + a.pkg + '"' + (checked ? ' checked' : '') + '></label>';
        }).join('') + '</div></section>';
    }
    return banner() + '<div class="wrap view">' +
      '<h1 class="t1">הגדרות</h1>' + guard +
      '<section class="panel stack"><h2 class="t3">אישי</h2>' +
        '<label class="field">איך לפנות אליך? <span class="hint">לא חובה. מופיע בברכה במסך הבית.</span><input type="text" data-pf="name" id="pf-name" maxlength="30" value="' + esc(p.name) + '"></label>' +
        '<label class="field">בשביל מה? <span class="hint">מופיע במסך העצירה.</span><textarea data-pf="why" id="pf-why" maxlength="120">' + esc(p.why) + '</textarea></label>' +
        '<label class="field">תקציב יומי' + sel('budget', [10, 15, 20, 30, 45, 60, 90], p.budget, "דק'") + '</label>' +
        '<label class="field">אורך "כניסה קטנה" (להערכת הזמן שחזר)' + sel('sessionMin', [5, 10, 15, 20, 30], p.sessionMin, "דק'") + '</label>' +
        '<label class="field">נשימה לפני כניסה <span class="hint">כל פתיחה נוספת באותו יום מוסיפה 2 שניות, עד 20.</span>' + sel('baseDelay', [5, 8, 10, 15], p.baseDelay, 'שניות') + '</label>' +
        '<label class="field">מראה<select data-pf="theme" id="pf-theme">' + [['auto', 'לפי הטלפון'], ['light', 'בהיר'], ['dark', 'כהה']].map(function (o) {
          return '<option value="' + o[0] + '"' + ((p.theme || 'auto') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
        }).join('') + '</select></label>' +
      '</section>' +
      '<section class="panel stack"><h2 class="t3">שעות שקטות</h2>' +
        '<p class="muted small">בשעות האלה, כדי להיכנס צריך להחזיק את הכפתור, וההשהיה ארוכה יותר.</p>' +
        '<label class="switch"><span>פעיל</span><input type="checkbox" data-pf="quietOn" id="pf-quietOn"' + (p.quietOn ? ' checked' : '') + '></label>' +
        '<div class="row"><label class="field grow">מ-<input type="time" data-pf="quietFrom" id="pf-quietFrom" value="' + esc(p.quietFrom) + '"></label>' +
        '<label class="field grow">עד<input type="time" data-pf="quietTo" id="pf-quietTo" value="' + esc(p.quietTo) + '"></label></div>' +
      '</section>' +
      '<section class="panel stack"><h2 class="t3">תוכניות "אם-אז"</h2>' +
        '<p class="muted small">תוכנית מוכנה מראש מגדילה את הסיכוי לעמוד בה. היא תופיע במסך העצירה.</p>' +
        (st.plans.length ? '<div class="list">' + st.plans.map(function (pl, i) {
          return '<div class="item"><p class="txt">אם ' + esc(pl.if) + ', אז ' + esc(pl.then) + '.</p>' +
            '<button class="iconbtn" data-act="plan-del" data-i="' + i + '" aria-label="מחיקה">' + icon('trash') + '</button></div>';
        }).join('') + '</div>' : '') +
        '<form id="plan-form" class="stack"><label class="field">אם...<input type="text" id="pl-if" maxlength="80" placeholder="למשל: שכיבה במיטה עם הטלפון"></label>' +
        '<label class="field">אז...<input type="text" id="pl-then" maxlength="80" placeholder="למשל: הטלפון על השידה, ספר ביד"></label>' +
        '<button class="btn line" type="submit">' + icon('plus') + 'הוספת תוכנית</button></form>' +
      '</section>' +
      '<section class="panel stack"><h2 class="t3">עזרה</h2><div class="list">' +
        '<a class="item" href="#guide"><span class="txt">איך מתקינים ומפעילים</span>' + icon('fwd') + '</a>' +
        '<a class="item" href="#why"><span class="txt">למה זה עובד: המחקרים</span>' + icon('fwd') + '</a>' +
        '<button class="item" style="background:none;border:0;width:100%;text-align:start;cursor:pointer;padding-inline:0" data-act="welcome-again"><span class="txt">להציג שוב את ההיכרות</span>' + icon('fwd') + '</button>' +
      '</div></section>' +
      '<section class="panel stack"><h2 class="t3">הנתונים שלך</h2>' +
        '<p class="muted small">הכול שמור רק במכשיר הזה. גיבוי הוא טקסט שאפשר לשמור בהערות או לשלוח לעצמך, ולהדביק כאן אחר כך.</p>' +
        '<div class="row wrap-row"><button class="btn line sm" data-act="data-copy">העתקת גיבוי</button>' +
        (N.ok ? '<button class="btn line sm" data-act="data-share">' + icon('share') + 'שליחת גיבוי</button>' : '') + '</div>' +
        '<form id="import-form" class="stack"><label class="field">שחזור מגיבוי<textarea id="imp-text" placeholder="להדביק כאן את טקסט הגיבוי"></textarea></label>' +
        '<button class="btn line sm" type="submit">שחזור</button></form>' +
        '<button class="btn ghost" data-act="data-reset">מחיקת כל הנתונים</button>' +
      '</section>' +
      '<p class="muted small" style="text-align:center">רגע, גרסה ' + esc((N.ok && N.info().version) || '1.0') + '. בלי פרסומות, בלי מעקב ובלי חשבון.</p>' +
      '</div>';
  };

  root.addEventListener('change', function (e) {
    var el = e.target;
    var key = el.getAttribute && el.getAttribute('data-pf');
    var pkg = el.getAttribute && el.getAttribute('data-pf-app');
    if (key) {
      S.update(function (st) {
        var v = el.type === 'checkbox' ? el.checked : el.tagName === 'SELECT' && /^\d+$/.test(el.value) ? +el.value : el.value.trim();
        st.profile[key] = v;
      });
      if (key === 'theme') R.app.applyTheme();
      U.toast('נשמר.', 1200);
    } else if (pkg) {
      S.update(function (st) {
        var i = st.apps.indexOf(pkg);
        if (el.checked && i < 0) st.apps.push(pkg);
        if (!el.checked && i >= 0) st.apps.splice(i, 1);
      });
      N.setTargets(S.state.apps);
      U.toast('נשמר.', 1200);
    }
  });

  A['app-info'] = function () { N.openAppInfo(); };
  A['plan-del'] = function (el) {
    var i = +el.getAttribute('data-i');
    S.update(function (st) { st.plans.splice(i, 1); });
    R.app.render();
  };
  A['welcome-again'] = function () { R.flows.welcome(0); };

  A['data-copy'] = function () {
    var text = S.exportJSON();
    var done = function () { U.toast('הגיבוי הועתק. כדאי להדביק אותו בהערות או בהודעה לעצמך.', 3200); };
    try {
      navigator.clipboard.writeText(text).then(done, function () { showBackup(text); });
    } catch (e) { showBackup(text); }
  };
  function showBackup(text) {
    U.sheet('<p class="t3">טקסט הגיבוי</p><p class="muted small">ההעתקה האוטומטית לא זמינה כאן. אפשר לסמן ולהעתיק ידנית:</p>' +
      '<textarea readonly style="min-height:180px;direction:ltr;font-size:13px">' + esc(text) + '</textarea>' +
      '<button class="btn ghost block" data-act="sheet-close">סגירה</button>', 'גיבוי');
  }
  A['data-share'] = function () { N.share(S.exportJSON()); };
  A['data-reset'] = function () {
    U.confirm('למחוק את כל הנתונים של רגע מהמכשיר הזה? אי אפשר לבטל.', 'מחיקה').then(function (ok) {
      if (!ok) return;
      S.reset();
      R.flows.welcome(0);
    });
  };

  /* ======================= התקנה ======================= */

  V.setupSteps = function (plat) {
    if (plat === 'native') {
      var on = guardOn();
      return '<div class="status"><span class="dot ' + (on ? 'on' : 'off') + '"></span><p class="t3 grow">' + (on ? 'השומר פעיל.' : 'השומר עדיין כבוי.') + '</p></div>' +
        '<ol class="howto">' +
        '<li>לוחצים על "הפעלת השומר". נפתחות הגדרות הנגישות של הטלפון.</li>' +
        '<li>בוחרים "רגע" (לפעמים תחת "אפליקציות שהורדו" או "שירותים מותקנים") ומפעילים.</li>' +
        '<li>מופיעה הודעה "הגדרה מוגבלת"? זה קורה באפליקציות שלא הותקנו מהחנות. לוחצים כאן על "פרטי האפליקציה", פותחים את התפריט ⋮ למעלה, ובוחרים "התרת הגדרות מוגבלות". אחר כך חוזרים לשלב 1.</li>' +
        '<li>בטלפונים של שיאומי וסמסונג כדאי גם להוציא את רגע מחיסכון הסוללה (בפרטי האפליקציה, תחת "סוללה"), כדי שהשומר לא ייסגר.</li>' +
        '</ol>' +
        '<div class="row wrap-row"><button class="btn sun" data-act="guard-on">הפעלת השומר</button>' +
        '<button class="btn line" data-act="app-info">פרטי האפליקציה</button></div>';
    }
    if (plat === 'ios') {
      return '<ol class="howto">' +
        '<li>בספארי, בכתובת של רגע: כפתור השיתוף, ואז "הוספה למסך הבית".</li>' +
        '<li>לחיצה ארוכה על Instagram, "הסרת אפליקציה", ואז "הסרה ממסך הבית". האפליקציה נשארת בספריית היישומים.</li>' +
        '<li>מזיזים את "רגע" בדיוק למקום שבו היה Instagram.</li>' +
        '<li>מומלץ גם: הגדרות, זמן מסך, מגבלות יישומים, Instagram, 30 דקות.</li>' +
        '</ol>';
    }
    return '<ol class="howto">' +
      '<li>בתפריט ⋮ של Chrome בוחרים "הוספה למסך הבית" או "התקנת אפליקציה".</li>' +
      '<li>מעבירים את Instagram מהמסך הראשי לתיקייה, או משאירים אותו רק ברשימת האפליקציות.</li>' +
      '<li>מזיזים את "רגע" בדיוק למקום שבו היה Instagram.</li>' +
      '<li>רוצים שרגע יעצור כל פתיחה של אינסטגרם, גם מהתראה? לזה יש את אפליקציית האנדרואיד של רגע. ההוראות בעמוד "איך מתקינים".</li>' +
      '</ol>';
  };

  V.guide = function () {
    var plat = U.platform();
    return banner() + '<div class="wrap view">' +
      '<div><a class="btn ghost sm" href="#prefs" style="padding-inline:0">' + icon('back') + 'הגדרות</a>' +
      '<h1 class="t1" style="margin-top:6px">איך מתקינים</h1></div>' +
      (plat === 'native' ? '<section class="panel stack"><h2 class="t3">השומר באנדרואיד</h2>' + V.setupSteps('native') + '</section>' : '') +
      (plat === 'native' ? '' : '<section class="panel stack"><h2 class="t3">אפליקציית אנדרואיד (מומלץ)</h2>' +
        '<p>האפליקציה עוצרת כל פתיחה של אינסטגרם, גם מהתראה או מחיפוש, אוכפת את הזמן שבחרת, ומודדת כמה דקות באמת עברו.</p>' +
        '<ol class="howto"><li>מורידים את הקובץ rega.apk בטלפון.</li>' +
        '<li>פותחים אותו ומאשרים "התקנה ממקורות לא ידועים" כשהטלפון שואל.</li>' +
        '<li>פותחים את "רגע" ועוברים את ההיכרות. בשלב האחרון מפעילים את השומר.</li>' +
        '<li>באנדרואיד 13 ומעלה ההפעלה עלולה להיחסם בהודעה "הגדרה מוגבלת". הפתרון: פרטי האפליקציה, התפריט ⋮ למעלה, "התרת הגדרות מוגבלות", ושוב להפעיל.</li></ol>' +
        '<div class="row wrap-row"><a class="btn sun" href="' + esc(C.links.apk) + '" target="_blank" rel="noopener">הורדת rega.apk</a>' +
        '<a class="btn line" href="' + esc(C.links.repo) + '" target="_blank" rel="noopener">הקוד ב-GitHub</a></div></section>') +
      '<section class="panel stack"><h2 class="t3">אנדרואיד, בלי להתקין</h2>' + V.setupSteps('android') + '</section>' +
      '<section class="panel stack"><h2 class="t3">אייפון</h2>' + V.setupSteps('ios') + '</section>' +
      '</div>';
  };

  V.why = function () {
    return banner() + '<div class="wrap view">' +
      '<div><a class="btn ghost sm" href="#prefs" style="padding-inline:0">' + icon('back') + 'הגדרות</a>' +
      '<h1 class="t1" style="margin-top:6px">למה זה עובד</h1>' +
      '<p class="lead muted" style="margin-top:8px">כל חלק ברגע נשען על מחקר. כאן מה שנמצא, כולל המגבלות.</p></div>' +
      '<div class="list">' + C.research.map(function (r) {
        return '<article style="padding:18px 0" class="stack"><h2 class="t3">' + esc(r.title) + '</h2><p>' + esc(r.text) + '</p>' +
          '<p class="muted small"><a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.ref) + '</a></p></article>';
      }).join('') + '</div></div>';
  };
})(typeof window !== 'undefined' ? window : this);
