/* רגע — מסכים מלאים: עצירה לפני פתיחה, "הזמן נגמר", גלישה על הגל, והיכרות ראשונה. */
(function (root) {
  'use strict';
  var R = root.Rega, U = R.ui, L = R.logic, C = R.content, S = R.store, N = R.native;
  var F = R.flows = {};
  var A = R.acts = R.acts || {};
  var esc = U.esc;

  var timers = [], raf = null;
  function later(fn, ms) { var id = setTimeout(fn, ms); timers.push(id); return id; }
  function every(fn, ms) { var id = setInterval(fn, ms); timers.push(id); return id; }
  function stopAll() {
    timers.forEach(function (id) { clearTimeout(id); clearInterval(id); });
    timers = [];
    if (raf) { cancelAnimationFrame(raf); raf = null; }
  }

  function flowEl() { return document.getElementById('flow'); }
  F.isOpen = function () { return !!flowEl().innerHTML; };

  F.show = function (html) {
    var el = flowEl();
    el.innerHTML = html;
    el.scrollTop = 0;
    document.body.classList.add('in-flow');
    var h = el.querySelector('h1, h2, .caption');
    if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  };

  F.close = function () {
    stopAll();
    F.ctx = null;
    flowEl().innerHTML = '';
    document.body.classList.remove('in-flow');
    if (location.hash === '#pause' || location.hash === '#surf' || location.hash === '#welcome') {
      history.replaceState(null, '', '#home');
    }
    R.app.render();
  };

  function reasonChips(selected) {
    return '<div class="chips" role="group" aria-label="סיבה">' + C.reasons.map(function (r) {
      return '<button class="chip" data-act="pz-reason" data-id="' + r.id + '" aria-pressed="' + (selected === r.id) + '">' + esc(r.label) + '</button>';
    }).join('') + '</div>';
  }

  function pickQuote() {
    var st = S.state, skips = L.rangeSummary(st.events).skipped;
    return skips <= 1 ? C.quotes[0] : C.quotes[Math.floor(Math.random() * C.quotes.length)];
  }

  function allAlts() { return C.alts.concat(S.state.alts.custom || []); }

  function altCards(reason) {
    var list = L.suggestAlts(allAlts(), {
      reason: reason, hour: new Date().getHours(), favs: S.state.alts.favs, hidden: S.state.alts.hidden,
    }, 3);
    return list.map(function (a) {
      return '<button class="altcard" data-act="alt-do" data-id="' + esc(a.id) + '">' + esc(a.title) +
        '<small>' + (a.mins | 0) + " דק'</small></button>";
    }).join('');
  }

  /* ======================= עצירה ======================= */

  // ctx: {src: 'native'|'web'|'manual', mode: 'pause'|'timeup', pkg, label}
  F.pause = function (ctx) {
    stopAll();
    ctx = ctx || {};
    var st = S.state, p = st.profile, now = new Date(), today = L.dayKey(now);
    var used = L.usedMinutes(st.events, today, R.app.nativeDay(today));
    if (ctx.mode === 'timeup') return F.timeup(ctx, used);

    var day = L.daySummary(st.events, today);
    var fr = L.friction({ now: now, attemptsBefore: day.attempts, profile: p, usedToday: used });
    var label = ctx.label || 'Instagram';
    F.ctx = { ctx: ctx, fr: fr, used: used, label: label, reason: null, decided: false, event: null };

    var top = ctx.src === 'manual' ? 'עוצרים רגע לפני שנכנסים' : 'פתיחה ' + U.ordinalFem(day.attempts + 1) + ' של ' + label + ' היום';
    var closer = ctx.src === 'native' ? '' :
      '<button class="iconbtn closer" data-act="pz-app" aria-label="לאפליקציה">' + U.icon('close') + '</button>';
    F.show(
      '<section class="pause breathing" aria-label="רגע לפני שנכנסים">' +
        '<div class="sky">' + closer +
          '<p class="topline">' + esc(top) + '</p>' +
          '<h1 class="word">רגע<span class="p">.</span></h1>' +
          '<div class="orb" aria-hidden="true"></div>' +
        '</div>' +
        '<div class="sea" id="pz-sea">' +
          '<div class="shimmer" aria-hidden="true"><i></i><i></i><i></i></div>' +
          '<p class="caption" id="pz-cap" aria-live="polite">שאיפה עמוקה דרך האף</p>' +
          (p.why ? '<p class="why">' + esc(p.why) + '</p>' : '') +
          '<div class="actions">' +
            '<button class="btn sun block" data-act="pz-skip">לא עכשיו</button>' +
            '<button class="btn block" id="pz-go" data-act="pz-more" disabled><span>להיכנס בכל זאת (<span id="pz-n" class="tnum">' + fr.delay + '</span>)</span></button>' +
          '</div>' +
        '</div>' +
      '</section>');
    breathe();
    var left = fr.delay;
    every(function () {
      left--;
      var n = document.getElementById('pz-n'), go = document.getElementById('pz-go');
      if (!go) return;
      if (left > 0) { if (n) n.textContent = left; return; }
      go.disabled = false;
      go.textContent = 'להיכנס בכל זאת';
    }, 1000);
  };

  // כיתוב הנשימה מסונכרן לשמש: שאיפה, עוד שאיפה קצרה, נשיפה ארוכה (מחזור של 9 שניות).
  function breathe() {
    var steps = [[0, 'שאיפה עמוקה דרך האף'], [2500, 'ועוד שאיפה קצרה'], [3500, 'ונשיפה ארוכה דרך הפה']];
    function cycle() {
      steps.forEach(function (s) {
        later(function () { var c = document.getElementById('pz-cap'); if (c) c.textContent = s[1]; }, s[0]);
      });
    }
    cycle();
    every(cycle, 9000);
  }

  function logPause(decision, extra) {
    var c = F.ctx;
    if (!c || c.decided) return null;
    c.decided = true;
    var ev = { type: 'pause', decision: decision, reason: c.reason || '', app: c.ctx.pkg || 'com.instagram.android', src: c.ctx.src || 'manual', delay: c.fr.delay };
    if (extra) Object.keys(extra).forEach(function (k) { ev[k] = extra[k]; });
    c.event = S.log(ev);
    return c.event;
  }

  A['pz-reason'] = function (el) {
    var c = F.ctx;
    if (!c) return;
    var id = el.getAttribute('data-id');
    c.reason = c.reason === id ? null : id;
    el.parentNode.querySelectorAll('.chip').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-id') === c.reason));
    });
    if (c.event) { c.event.reason = c.reason || ''; S.save(); }
    var cards = document.getElementById('pz-alts');
    if (cards) cards.innerHTML = altCards(c.reason);
  };

  A['pz-skip'] = function () {
    if (!F.ctx) return;
    stopAll();
    logPause('skip');
    R.app.freshSkip = L.rangeSummary(S.state.events).skipped;
    U.vibrate(30);
    var p = S.state.profile, q = pickQuote(), c = F.ctx;
    F.show(
      '<section class="pause" aria-label="ויתור">' +
        '<div class="sky" style="min-height:auto;padding-bottom:26px">' +
          '<div class="done-mark" aria-hidden="true"></div>' +
          '<h1 class="t1" style="margin-top:18px">בחירה טובה.</h1>' +
          '<p class="why" style="margin-top:6px">עוד ' + (p.sessionMin | 0) + ' דקות חזרו אליך.</p>' +
          '<blockquote class="quote" style="margin-top:22px">' + esc(q.text) + '<cite>' + esc(q.src) + '</cite></blockquote>' +
        '</div>' +
        '<div class="sea" style="padding-top:22px">' +
          '<h2>מה הביא אותך לכאן?</h2>' + reasonChips(c.reason) +
          '<h2>ומה עושים במקום?</h2>' +
          '<div class="altcards" id="pz-alts">' + altCards(c.reason) + '</div>' +
          '<div class="actions">' +
            '<button class="btn line block" data-act="surf">הדחף עדיין חזק? גלישה על הגל</button>' +
            '<button class="btn ghost block" data-act="pz-close">סגירה</button>' +
          '</div>' +
        '</div>' +
      '</section>');
  };

  A['pz-more'] = function (el) {
    var c = F.ctx;
    if (!c || el.disabled) return;
    stopAll();
    var p = S.state.profile, fr = c.fr;
    var warn = '';
    if (fr.quiet) warn += '<p class="warn">עכשיו שעות שקטות, מ-' + esc(p.quietFrom) + ' עד ' + esc(p.quietTo) + '. כדי להיכנס צריך להחזיק את הכפתור.</p>';
    if (fr.overBudget) warn += '<p class="warn">התקציב של היום נגמר: ' + c.used + ' מתוך ' + p.budget + " דק'.</p>";
    var plan = S.state.plans.length ? S.state.plans[Math.floor(Math.random() * S.state.plans.length)] : null;
    var sea = document.getElementById('pz-sea');
    document.querySelector('.pause').classList.remove('breathing');
    sea.innerHTML =
      '<h2 id="pz-h" tabindex="-1">מה הביא אותך לכאן?</h2>' + reasonChips(c.reason) + warn +
      (plan ? '<p class="plan">התוכנית שלך: אם ' + esc(plan.if) + ', אז ' + esc(plan.then) + '.</p>' : '') +
      '<h2>לכמה זמן?</h2>' +
      '<div class="chips" role="group" aria-label="משך">' + [2, 5, 10].map(function (m) {
        return '<button class="chip" data-act="pz-min" data-min="' + m + '" aria-pressed="false">' + m + " דק'</button>";
      }).join('') + '</div>' +
      '<div class="actions">' +
        (fr.hold
          ? '<button class="btn block hold" id="pz-hold" disabled><span class="fill"></span><span style="position:relative">לבחור זמן, ואז להחזיק כאן</span></button>'
          : '') +
        '<button class="btn sun block" data-act="pz-skip">בעצם, לא עכשיו</button>' +
      '</div>';
    document.getElementById('pz-h').focus({ preventScroll: true });
    if (fr.hold) wireHold();
  };

  A['pz-min'] = function (el) {
    var c = F.ctx;
    if (!c) return;
    var m = +el.getAttribute('data-min');
    if (!c.fr.hold) return enter(m);
    c.min = m;
    el.parentNode.querySelectorAll('.chip').forEach(function (b) { b.setAttribute('aria-pressed', String(b === el)); });
    var h = document.getElementById('pz-hold');
    h.disabled = false;
    h.lastChild.textContent = 'להחזיק שתי שניות כדי להיכנס ל-' + m + " דק'";
  };

  // לחיצה ארוכה: בשעות שקטות או אחרי התקציב, כניסה דורשת להחזיק את הכפתור.
  function wireHold() {
    var h = document.getElementById('pz-hold'), t = null;
    function start(e) {
      if (h.disabled || t) return;
      if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      h.classList.add('pressing');
      t = setTimeout(function () { t = null; enter(F.ctx.min); }, 2000);
    }
    function cancel() { if (t) { clearTimeout(t); t = null; } h.classList.remove('pressing'); }
    h.addEventListener('pointerdown', start);
    h.addEventListener('keydown', start);
    ['pointerup', 'pointerleave', 'pointercancel', 'keyup', 'blur'].forEach(function (ev) { h.addEventListener(ev, cancel); });
    h.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  function enter(minutes) {
    var c = F.ctx;
    if (!c) return;
    stopAll();
    logPause('open', { minutes: minutes });
    if (c.ctx.src === 'native') {
      N.allow(minutes, c.ctx.pkg || '');
      F.show('<section class="pause"><div class="sky"><p class="topline">נכנסים ל-' + minutes + " דק'</p></div></section>");
      return;
    }
    var link = U.appLink(c.ctx.pkg);
    F.show(
      '<section class="pause" aria-label="כניסה">' +
        '<div class="sky" style="min-height:auto;padding-bottom:30px">' +
          '<h1 class="t1" style="margin-top:8vh">' + minutes + ' דקות, ואז יוצאים.</h1>' +
          '<p class="why" style="margin-top:10px">כשהזמן נגמר, אפשר לחזור לכאן ולראות איך היה.</p>' +
        '</div>' +
        '<div class="sea" style="padding-top:22px"><div class="actions">' +
          '<a class="btn sun block" href="' + esc(link) + '" target="_top" rel="noopener">פתיחת ' + esc(c.label) + '</a>' +
          '<button class="btn ghost block" data-act="pz-app">חזרה לרגע</button>' +
        '</div></div>' +
      '</section>');
    // מעבר אוטומטי לאינסטגרם רק כשרגע מותקן כאפליקציה (מהאייקון במסך הבית), לא בלשונית דפדפן או בתוך מסגרת.
    var plat = U.platform();
    var standalone = (root.matchMedia && matchMedia('(display-mode: standalone)').matches) || root.navigator.standalone === true;
    var framed = false;
    try { framed = root.top !== root.self; } catch (e) { framed = true; }
    if (c.ctx.src === 'web' && standalone && !framed && (plat === 'ios' || plat === 'android')) {
      later(function () { try { location.href = link; } catch (e) { /* הקישור נשאר על המסך */ } }, 700);
    }
  }

  A['pz-close'] = function () {
    var src = F.ctx && F.ctx.ctx.src;
    if (src === 'native') { N.goHome(); return; }
    F.close();
  };

  A['pz-app'] = function () {
    if (F.ctx && !F.ctx.decided && F.ctx.ctx.src !== 'manual') logPause('skip');
    F.close();
  };

  // מקש "חזרה" באנדרואיד. במסך העצירה: כמו ויתור, ויציאה למסך הבית של הטלפון.
  F.back = function () {
    if (F.ctx && F.ctx.ctx.src === 'native') {
      if (!F.ctx.decided && F.ctx.ctx.mode !== 'timeup') logPause('skip');
      if (F.ctx.ctx.mode === 'timeup' && !F.ctx.decided) {
        F.ctx.decided = true;
        S.log({ type: 'timeup', decision: 'stop', app: F.ctx.ctx.pkg || '' });
      }
      N.goHome();
      return;
    }
    if (document.querySelector('#flow .onb')) { if (F.step > 0) F.welcome(F.step - 1); return; }
    if (F.ctx) { A['pz-app'](); return; }
    F.close();
  };

  /* ======================= הזמן נגמר ======================= */

  F.timeup = function (ctx, used) {
    var st = S.state, p = st.profile, today = L.dayKey(Date.now());
    var ext = L.daySummary(st.events, today).extends;
    var wait = Math.min(30, 5 + 5 * ext);
    var b = L.budgetStatus(used, p.budget);
    F.ctx = { ctx: ctx, decided: false, fr: { delay: wait } };
    F.show(
      '<section class="pause breathing" aria-label="הזמן נגמר">' +
        '<div class="sky">' +
          '<p class="topline">הזמן שבחרת נגמר</p>' +
          '<h1 class="word">רגע<span class="p">.</span></h1>' +
          '<div class="orb" aria-hidden="true"></div>' +
        '</div>' +
        '<div class="sea">' +
          '<div class="shimmer" aria-hidden="true"><i></i><i></i><i></i></div>' +
          '<p class="caption">היום: ' + b.used + ' מתוך ' + b.budget + " דק'</p>" +
          '<div class="meter' + (b.over ? ' over' : '') + '" style="background:rgba(238,244,242,.18)"><i style="width:' + Math.min(100, Math.round(b.ratio * 100)) + '%"></i></div>' +
          '<div class="actions">' +
            '<button class="btn sun block" data-act="tu-stop">סיימתי, יוצאים</button>' +
            '<button class="btn block" id="tu-more" data-act="tu-more" disabled><span>עוד 2 דקות (<span id="tu-n" class="tnum">' + wait + '</span>)</span></button>' +
          '</div>' +
        '</div>' +
      '</section>');
    var left = wait;
    every(function () {
      left--;
      var n = document.getElementById('tu-n'), go = document.getElementById('tu-more');
      if (!go) return;
      if (left > 0) { if (n) n.textContent = left; return; }
      go.disabled = false;
      go.textContent = 'עוד 2 דקות';
    }, 1000);
  };

  A['tu-stop'] = function () {
    var c = F.ctx;
    if (!c || c.decided) return;
    c.decided = true;
    stopAll();
    S.log({ type: 'timeup', decision: 'stop', app: c.ctx.pkg || '' });
    U.vibrate(30);
    F.show('<section class="pause"><div class="sky" style="padding-bottom:40px">' +
      '<div class="done-mark" aria-hidden="true"></div>' +
      '<h1 class="t1" style="margin-top:18px">יציאה בזמן.</h1>' +
      '<p class="why" style="margin-top:8px">זה החלק הכי קשה, וזה הצליח.</p>' +
      '</div><div class="sea" style="padding-top:20px"><div class="actions">' +
      '<button class="btn sun block" data-act="pz-close">סגירה</button></div></div></section>');
    if (c.ctx.src === 'native') later(function () { N.goHome(); }, 2200);
  };

  A['tu-more'] = function (el) {
    var c = F.ctx;
    if (!c || c.decided || el.disabled) return;
    c.decided = true;
    stopAll();
    S.log({ type: 'timeup', decision: 'extend', minutes: 2, app: c.ctx.pkg || '' });
    if (c.ctx.src === 'native') N.allow(2, c.ctx.pkg || '');
    else F.close();
  };

  /* ======================= גלישה על הגל ======================= */

  var SURF_SECS = 90;
  var SURF_LINES = [
    [0, 'שימו לב לדחף. איפה הוא מורגש בגוף?'],
    [10, 'לא צריך לעשות איתו כלום. רק לראות אותו.'],
    [22, 'הוא עולה. זה בסדר. נושמים לאט.'],
    [35, 'זה השיא. גלים לא נשארים בשיא.'],
    [47, 'הוא מתחיל לרדת.'],
    [62, 'נשיפה ארוכה. ועוד אחת.'],
    [78, 'הגל כמעט עבר.'],
    [87, 'הגל עבר.'],
  ];

  function scale(id, value, label) {
    return '<div class="scale"><label for="' + id + '" class="t3" style="text-align:center">' + label + '</label>' +
      '<output id="' + id + '-out" for="' + id + '">' + value + '</output>' +
      '<input type="range" id="' + id + '" min="0" max="10" step="1" value="' + value + '" aria-describedby="' + id + '-ends">' +
      '<div class="ends" id="' + id + '-ends"><span>0, בכלל לא</span><span>10, חזק מאוד</span></div></div>';
  }

  F.surf = function (from) {
    stopAll();
    F.surfState = { from: from || 'app', before: 7, after: 3, native: !!(F.ctx && F.ctx.ctx && F.ctx.ctx.src === 'native') };
    F.show(
      '<section class="surf" aria-label="גלישה על הגל">' +
        '<div class="row spread"><h1 class="t2">גלישה על הגל</h1>' +
          '<button class="iconbtn" data-act="surf-quit" aria-label="סגירה">' + U.icon('close') + '</button></div>' +
        '<div style="display:grid;gap:18px;align-content:center">' +
          '<p class="lead" style="margin:0 auto;text-align:center">90 שניות. לא נלחמים בדחף, רק מסתכלים עליו עולה, מגיע לשיא ויורד.</p>' +
          scale('sv', 7, 'כמה חזק הדחף עכשיו?') +
        '</div>' +
        '<button class="btn sun block" data-act="surf-start">מתחילים</button>' +
      '</section>');
  };

  A.surf = function () { F.surf(F.ctx ? 'pause' : 'app'); };

  root.addEventListener('input', function (e) {
    if (e.target && e.target.type === 'range' && (e.target.id === 'sv' || e.target.id === 'sa')) {
      var o = document.getElementById(e.target.id + '-out');
      if (o) o.textContent = e.target.value;
    }
  });

  function urge(t) {
    var ease = function (x) { return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; };
    if (t < 35) return ease(t / 35);
    if (t < 45) return 1;
    if (t < 85) return 1 - 0.9 * ease((t - 45) / 40);
    return 0.1;
  }

  A['surf-start'] = function () {
    var s = F.surfState;
    s.before = +document.getElementById('sv').value;
    var reduce = root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    F.show(
      '<section class="surf wavey" aria-label="הגל">' +
        '<p class="caption" id="sf-cap" aria-live="polite">' + SURF_LINES[0][1] + '</p>' +
        '<svg class="wave" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true">' +
          '<path id="sf-back" fill="#123F47"/><path id="sf-front" fill="#14525B"/>' +
          '<ellipse id="sf-dot" rx="9" ry="9" cx="200" cy="150" fill="#FF8A4C"/></svg>' +
        '<div class="stack"><p class="timer big" id="sf-t">1:30</p>' +
        '<button class="btn ghost block" data-act="surf-end">לסיים עכשיו</button></div>' +
      '</section>');
    // ה-SVG נמתח לרוחב המסך, אז מתקנים את הנקודה כדי שתישאר עגולה.
    var svg = document.querySelector('.surf .wave'), dotEl = document.getElementById('sf-dot');
    if (svg && dotEl && svg.clientWidth && svg.clientHeight) {
      dotEl.setAttribute('rx', (10 * 400 / svg.clientWidth).toFixed(2));
      dotEl.setAttribute('ry', (10 * 300 / svg.clientHeight).toFixed(2));
    }
    var t0 = performance.now();
    var lineIdx = 0;
    function frame(now) {
      var t = Math.min(SURF_SECS, (now - t0) / 1000);
      var amp = 8 + 82 * urge(t);
      draw(t, amp, reduce);
      while (lineIdx + 1 < SURF_LINES.length && t >= SURF_LINES[lineIdx + 1][0]) {
        lineIdx++;
        var cap = document.getElementById('sf-cap');
        if (cap) cap.textContent = SURF_LINES[lineIdx][1];
      }
      var left = Math.ceil(SURF_SECS - t), tl = document.getElementById('sf-t');
      if (tl) tl.textContent = Math.floor(left / 60) + ':' + ('0' + (left % 60)).slice(-2);
      if (t >= SURF_SECS) { raf = null; return A['surf-end'](); }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
  };

  function wavePath(t, amp, base, lambda, speed) {
    var d = 'M0 300 L0 ', y;
    for (var x = 0; x <= 400; x += 10) {
      y = base - amp * (0.5 + 0.5 * Math.sin((2 * Math.PI * x) / lambda - t * speed));
      d += (x ? ' L' + x + ' ' : '') + y.toFixed(1);
    }
    return d + ' L400 300 Z';
  }

  function draw(t, amp, reduce) {
    var tt = reduce ? 0 : t;
    var back = document.getElementById('sf-back'), front = document.getElementById('sf-front'), dot = document.getElementById('sf-dot');
    if (!front) return;
    back.setAttribute('d', wavePath(tt + 1.7, amp * 0.7, 120, 230, 0.9));
    front.setAttribute('d', wavePath(tt, amp, 150, 300, 1.2));
    var y = 150 - amp * (0.5 + 0.5 * Math.sin((2 * Math.PI * 200) / 300 - tt * 1.2));
    dot.setAttribute('cy', (y - +dot.getAttribute('ry')).toFixed(1));
  }

  A['surf-end'] = function () {
    stopAll();
    F.show(
      '<section class="surf" aria-label="אחרי הגל">' +
        '<h1 class="t2">ועכשיו?</h1>' +
        '<div style="display:grid;align-content:center">' + scale('sa', Math.max(0, F.surfState.before - 3), 'כמה חזק הדחף עכשיו?') + '</div>' +
        '<button class="btn sun block" data-act="surf-save">שמירה</button>' +
      '</section>');
  };

  A['surf-save'] = function () {
    var s = F.surfState;
    s.after = +document.getElementById('sa').value;
    S.log({ type: 'surf', before: s.before, after: s.after });
    var drop = s.before - s.after;
    var title = drop > 0 ? 'מ-' + s.before + ' ל-' + s.after + '. הגל עבר.' : drop === 0 ? 'הדחף נשאר ' + s.after + '. גם זה בסדר.' : 'הדחף עלה ל-' + s.after + '.';
    var sub = drop > 0 ? 'זה מה שגלים עושים: עולים, ויורדים.' : 'לפעמים צריך עוד גל. אפשר לנסות שוב, או לבחור משהו לעשות.';
    F.show(
      '<section class="surf" aria-label="סיכום">' +
        '<div><h1 class="t1">' + esc(title) + '</h1><p class="lead" style="margin-top:8px">' + sub + '</p></div>' +
        '<div class="stack"><h2 class="t3">רעיון במקום לגלול</h2><div class="altcards" id="pz-alts">' + altCards(null) + '</div></div>' +
        '<div class="stack"><button class="btn line block" data-act="surf">עוד גל</button>' +
        '<button class="btn sun block" data-act="surf-quit">סגירה</button></div>' +
      '</section>');
  };

  A['surf-quit'] = function () {
    if (F.surfState && F.surfState.native) { N.goHome(); return; }
    F.close();
  };

  /* ======================= היכרות ======================= */

  var WHY_IDEAS = ['יותר זמן עם המשפחה', 'לישון טוב יותר', 'להתרכז בעבודה', 'פחות השוואה לאחרים', 'יותר שקט בראש'];

  F.welcome = function (step) {
    stopAll();
    F.step = step || 0;
    var p = S.state.profile, plat = U.platform();
    var dots = '<div class="steps-dots" aria-hidden="true">' + [0, 1, 2, 3].map(function (i) { return '<i class="' + (i <= F.step ? 'on' : '') + '"></i>'; }).join('') + '</div>';
    var top, body, foot;
    if (F.step === 0) {
      top = '<h1 class="word" style="font:700 clamp(88px,26vw,150px)/.95 var(--serif);margin-top:18px">רגע<span style="color:var(--sun)">.</span></h1>' +
        '<p class="lead" style="margin-top:10px">אפליקציה קטנה שעומדת בין היד לבין הפיד.</p>';
      body = '<ul class="bullets">' +
        '<li>' + (plat === 'native' ? 'כשאינסטגרם נפתח, רגע עוצר אותו לכמה נשימות.' : 'במקום האייקון של אינסטגרם יעמוד האייקון של רגע. לחיצה עליו עוצרת לכמה נשימות.') + '</li>' +
        '<li>אחר כך בוחרים: לוותר, או להיכנס לזמן קצוב.</li>' +
        '<li>כל ויתור הוא אבן בצנצנת. ככה רואים את ההתקדמות.</li>' +
        '<li>הכול נשמר רק בטלפון הזה. בלי חשבון ובלי ענן.</li></ul>';
      foot = '<button class="btn sun block" data-act="ob-next">מתחילים</button>';
    } else if (F.step === 1) {
      top = '<h1 class="t1">בשביל מה?</h1><p class="lead" style="margin-top:8px">משפט אחד שיופיע במסך העצירה, בדיוק ברגע הנכון.</p>';
      body = '<label class="field">מה יקבל את הזמן שיחזור?' +
        '<textarea id="ob-why" maxlength="120" placeholder="למשל: כדי שיהיה לי יותר זמן עם הילדים">' + esc(p.why) + '</textarea></label>' +
        '<div class="chips">' + WHY_IDEAS.map(function (w) { return '<button class="chip" data-act="ob-idea" data-v="' + esc(w) + '">' + esc(w) + '</button>'; }).join('') + '</div>';
      foot = '<button class="btn sun block" data-act="ob-next">המשך</button><button class="btn ghost block" data-act="ob-back">חזרה</button>';
    } else if (F.step === 2) {
      top = '<h1 class="t1">המספרים שלך</h1><p class="lead" style="margin-top:8px">אפשר לשנות הכול אחר כך בהגדרות.</p>';
      body = selectField('ob-budget', 'תקציב יומי לאינסטגרם', 'במחקר, 30 דקות ביום לשלוש רשתות כבר עשו הבדל.', [15, 20, 30, 45, 60], p.budget, "דק'") +
        selectField('ob-session', 'כמה זמן נמשכת "כניסה קטנה" בדרך כלל?', 'לפי זה נחשב כמה זמן חזר אליך בכל ויתור.', [5, 10, 15, 20, 30], p.sessionMin, "דק'") +
        selectField('ob-delay', 'כמה שניות לנשום לפני שאפשר להיכנס?', 'כל פתיחה נוספת באותו יום מוסיפה עוד 2 שניות.', [5, 8, 10, 15], p.baseDelay, 'שניות');
      foot = '<button class="btn sun block" data-act="ob-next">המשך</button><button class="btn ghost block" data-act="ob-back">חזרה</button>';
    } else {
      top = '<h1 class="t1">' + (plat === 'native' ? 'הפעלת השומר' : 'מחליפים את האייקון') + '</h1>' +
        '<p class="lead" style="margin-top:8px">' + (plat === 'native' ? 'כדי שרגע ידע מתי אינסטגרם נפתח, צריך לאשר לו "נגישות". הוא רואה רק איזו אפליקציה פתוחה, לא מה יש בה.' : 'זה כל הסוד: האגודל רגיל ללחוץ במקום מסוים. שם יחכה רגע.') + '</p>';
      body = R.screens.setupSteps(plat);
      foot = '<button class="btn sun block" data-act="ob-done">סיום</button><button class="btn ghost block" data-act="ob-back">חזרה</button>';
    }
    F.show('<section class="onb" aria-label="היכרות">' +
      '<div class="top">' + dots + top + (F.step === 0 ? '<div class="orb" aria-hidden="true"></div>' : '') + '</div>' +
      '<div class="body">' + body + '</div><div class="foot">' + foot + '</div></section>');
  };

  function selectField(id, label, hint, opts, val, unit) {
    return '<label class="field">' + esc(label) + '<span class="hint">' + esc(hint) + '</span>' +
      '<select id="' + id + '">' + opts.map(function (o) {
        return '<option value="' + o + '"' + (o === val ? ' selected' : '') + '>' + o + ' ' + unit + '</option>';
      }).join('') + '</select></label>';
  }

  function saveStep() {
    S.update(function (st) {
      var p = st.profile, v;
      if (F.step === 1) { v = document.getElementById('ob-why'); if (v) p.why = v.value.trim(); }
      if (F.step === 2) {
        p.budget = +document.getElementById('ob-budget').value;
        p.sessionMin = +document.getElementById('ob-session').value;
        p.baseDelay = +document.getElementById('ob-delay').value;
      }
    });
  }

  A['ob-idea'] = function (el) {
    var t = document.getElementById('ob-why');
    t.value = 'כדי ' + (el.getAttribute('data-v').indexOf('יותר') === 0 || el.getAttribute('data-v').indexOf('פחות') === 0 ? 'שיהיה ' : '') + el.getAttribute('data-v');
    t.focus();
  };
  A['ob-next'] = function () { saveStep(); F.welcome(F.step + 1); };
  A['ob-back'] = function () { saveStep(); F.welcome(Math.max(0, F.step - 1)); };
  A['ob-done'] = function () {
    saveStep();
    var today = L.dayKey(Date.now());
    S.update(function (st) {
      st.profile.onboarded = true;
      st.profile.startKey = st.profile.startKey || today;
      st.program.startKey = st.program.startKey || today;
    });
    if (N.ok) N.setTargets(S.state.apps);
    F.close();
    U.toast('מוכן. בפעם הבאה שהיד תיגש לאינסטגרם, רגע יחכה.');
  };
})(typeof window !== 'undefined' ? window : this);
