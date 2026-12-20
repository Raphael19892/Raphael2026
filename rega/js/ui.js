/* רגע — עזרים לממשק: אייקונים, גיליונות, הודעות קצרות, תאריך עברי וציור הצנצנת. */
(function (root) {
  'use strict';
  var R = root.Rega;
  var L = R.logic;
  var U = R.ui = {};

  U.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  U.$ = function (sel, el) { return (el || document).querySelector(sel); };

  /* ---------- אייקונים (קו, 24px) ---------- */
  var P = {
    home: '<path d="M3.5 11 12 4l8.5 7"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-5h4v5"/>',
    alts: '<path d="M4 8h13"/><path d="m14 4.5 3.5 3.5-3.5 3.5"/><path d="M20 16H7"/><path d="m10 12.5-3.5 3.5 3.5 3.5"/>',
    insights: '<path d="M5 20v-8"/><path d="M12 20V5"/><path d="M19 20v-5"/>',
    program: '<path d="M6 21V4"/><path d="M6 4.5h11l-2.5 4 2.5 4H6"/>',
    prefs: '<path d="M4 7h9"/><path d="M17 7h3"/><circle cx="15" cy="7" r="2"/><path d="M4 17h3"/><path d="M11 17h9"/><circle cx="9" cy="17" r="2"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    back: '<path d="m9 5 7 7-7 7"/>',
    fwd: '<path d="m15 5-7 7 7 7"/>',
    star: '<path d="m12 3.8 2.5 5.1 5.6.8-4 3.9 1 5.6-5.1-2.7-5 2.7 1-5.6-4.1-3.9 5.6-.8z"/>',
    more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
    wave: '<path d="M2 14c2.5-4 5-4 7.5 0s5 4 7.5 0 3.5-3 5-1.5"/><path d="M2 19c2.5-2 5-2 7.5 0s5 2 7.5 0 3.5-1.5 5-.8"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M4 7h16"/><path d="M9 7V4.5h6V7"/><path d="M6.5 7l1 13h9l1-13"/>',
    share: '<path d="M12 15V3.5"/><path d="m7.5 8 4.5-4.5L16.5 8"/><path d="M5 13v7h14v-7"/>',
  };
  U.icon = function (name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || '') + '</svg>';
  };

  /* ---------- הודעה קצרה ---------- */
  var toastTimer = null;
  U.toast = function (msg, ms) {
    var el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, ms || 2400);
  };

  /* ---------- גיליון תחתון ---------- */
  U.sheet = function (html, label) {
    var el = document.getElementById('sheet');
    el.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-label="' + U.esc(label || 'חלון') + '">' + html + '</div>';
    var first = el.querySelector('button, input, textarea, select, a[href]');
    if (first) setTimeout(function () { first.focus(); }, 30);
  };
  U.closeSheet = function () { document.getElementById('sheet').innerHTML = ''; };

  // אישור בתוך הדף (alert/confirm חסומים בחלק מהמקומות שבהם האפליקציה רצה).
  U.confirm = function (text, okLabel, danger) {
    return new Promise(function (resolve) {
      U.sheet('<p class="t3">' + U.esc(text) + '</p>' +
        '<div class="stack"><button class="btn block ' + (danger ? 'sun' : 'sun') + '" data-confirm="1">' + U.esc(okLabel || 'אישור') + '</button>' +
        '<button class="btn ghost block" data-confirm="0">ביטול</button></div>', 'אישור');
      var el = document.getElementById('sheet');
      el.onclick = function (e) {
        var b = e.target.closest('[data-confirm]');
        if (!b && e.target !== el) return;
        el.onclick = null;
        U.closeSheet();
        resolve(!!b && b.getAttribute('data-confirm') === '1');
      };
    });
  };

  /* ---------- מילים ותאריכים ---------- */
  var ORD = ['ראשונה', 'שנייה', 'שלישית', 'רביעית', 'חמישית', 'שישית', 'שביעית', 'שמינית', 'תשיעית', 'עשירית'];
  U.ordinalFem = function (n) { return n >= 1 && n <= 10 ? ORD[n - 1] : 'מספר ' + n; };

  U.greeting = function (d) {
    var h = d.getHours();
    if (h >= 5 && h < 12) return 'בוקר טוב';
    if (h >= 12 && h < 17) return 'צהריים טובים';
    if (h >= 17 && h < 21) return 'ערב טוב';
    return 'לילה טוב';
  };

  U.hebrewDate = function (d) {
    try {
      var parts = new Intl.DateTimeFormat('he-IL-u-ca-hebrew', { day: 'numeric', month: 'long', year: 'numeric' }).formatToParts(d);
      var get = function (t) { var p = parts.filter(function (x) { return x.type === t; })[0]; return p ? p.value : ''; };
      var day = parseInt(get('day'), 10), year = parseInt(get('year'), 10), month = get('month');
      if (!day || !month) return '';
      return L.gematria(day) + ' ב' + month + (year ? ' ' + L.gematria(year) : '');
    } catch (e) { return ''; }
  };

  U.gregDate = function (d) {
    try { return new Intl.DateTimeFormat('he-IL', { weekday: 'long', day: 'numeric', month: 'long' }).format(d); }
    catch (e) { return d.toDateString(); }
  };

  U.weekdayLetter = function (key) {
    return ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'][L.parseDay(key).getDay()];
  };

  U.time = function (ts) {
    var d = new Date(ts);
    return (d.getHours() < 10 ? '0' : '') + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes();
  };

  /* ---------- סביבה ---------- */
  U.platform = function () {
    if (R.native.ok) return 'native';
    var ua = root.navigator ? navigator.userAgent : '';
    if (/Android/i.test(ua)) return 'android';
    if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && root.navigator.maxTouchPoints > 1)) return 'ios';
    return 'desktop';
  };

  U.appLink = function (pkg) {
    var plat = U.platform();
    if (!pkg || pkg === 'com.instagram.android') {
      if (plat === 'ios') return 'instagram://app';
      if (plat === 'android') return 'intent://instagram.com/#Intent;package=com.instagram.android;scheme=https;S.browser_fallback_url=https%3A%2F%2Fwww.instagram.com%2F;end';
      return 'https://www.instagram.com/';
    }
    return 'https://play.google.com/store/apps/details?id=' + encodeURIComponent(pkg);
  };

  U.vibrate = function (ms) {
    if (R.native.ok) return R.native.vibrate(ms);
    try { if (root.navigator && navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* לא נתמך */ }
  };

  /* ---------- הצנצנת: כל ויתור הוא אבן זכוכית ים ---------- */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var GLASS = ['#9ED9CC', '#CBEDE5', '#79B9C6', '#E5F4F0', '#5FA8A0'];
  U.JAR_CAP = 60;

  // count: אבנים בצנצנת הנוכחית; fresh: האם להפיל את האחרונה באנימציה.
  U.jar = function (count, fresh) {
    var n = Math.max(0, Math.min(U.JAR_CAP, count | 0));
    var perRow = 6, w = 132 / perRow, out = [];
    for (var i = 0; i < n; i++) {
      var r = rng(i * 7919 + 17);
      var row = Math.floor(i / perRow), col = i % perRow;
      var x = 34 + w / 2 + col * w + (row % 2 ? w / 4 : -w / 4) + (r() - 0.5) * 5;
      var y = 226 - row * 17.5 - r() * 3;
      var rx = 9.5 + r() * 3, ry = 7 + r() * 2.5, rot = Math.round(r() * 180);
      var milestone = (i + 1) % 10 === 0;
      var fill = milestone ? '#FF8A4C' : GLASS[Math.floor(r() * GLASS.length)];
      var piece = '<g transform="translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') rotate(' + rot + ')">' +
        '<ellipse rx="' + rx.toFixed(1) + '" ry="' + ry.toFixed(1) + '" fill="' + fill + '" opacity=".92"/>' +
        '<ellipse cx="' + (-rx / 3).toFixed(1) + '" cy="' + (-ry / 3).toFixed(1) + '" rx="' + (rx / 3.2).toFixed(1) + '" ry="' + (ry / 4).toFixed(1) + '" fill="#fff" opacity=".45"/></g>';
      out.push(fresh && i === n - 1 ? '<g class="drop">' + piece + '</g>' : piece);
    }
    return '<svg class="jar" viewBox="0 0 200 250" role="img" aria-label="צנצנת עם ' + n + ' אבני זכוכית ים">' +
      '<defs><clipPath id="jarclip"><rect x="24" y="46" width="152" height="192" rx="32"/></clipPath></defs>' +
      '<rect x="58" y="10" width="84" height="20" rx="6" fill="#EEF4F2" opacity=".9"/>' +
      '<path d="M66 30h68v10H66z" fill="#EEF4F2" opacity=".35"/>' +
      '<g clip-path="url(#jarclip)">' + out.join('') + '</g>' +
      '<rect x="22" y="44" width="156" height="196" rx="34" fill="rgba(238,244,242,.06)" stroke="#EEF4F2" stroke-width="2.5"/>' +
      '<path d="M40 70v120" stroke="#EEF4F2" stroke-width="3" stroke-linecap="round" opacity=".28"/>' +
      '</svg>';
  };
})(typeof window !== 'undefined' ? window : this);
