// A siman of the Shulchan Arukh: explanation, the Mechaber's text, the Rema's cloth over it, and the commentaries beside it.
import {$, $$, BOOKS, CHAZON, S, YALKUT, calm, copy, copyDiff, esc, getJ, halacha, heb, hebG, icon, info, names, order, paras, place, rec, set, txt, wide} from './core.js';
import {doneButton, memo, own, wire} from './mine.js';
import {ask} from './ask.js';
import {listen} from './listen.js';

const SERIES = 'https://www.youtube.com/playlist?list=PLAmY7g8o25q7TyHQpKS_GbE6b9Ea9mnL_';
// Everything above the text, the same in the three ways of reading a siman.
export function head(n, tab, seifim, tools = '') {
  const x = info(n), tabs = [['sa', 'שולחן ערוך'], ['tur', 'טור ובית יוסף'], ['daf', 'צורת הדף']];
  return `<header class="head"><h1>סימן ${hebG(n)}</h1>${tools}${x.title ? `<p class="title">${esc(x.title)}</p>` : ''}
<p class="meta">${esc(x.topic)}${seifim ? (seifim === 1 ? ', סעיף אחד' : `, ${seifim} סעיפים`) : ''}</p></header>
<nav class="seg" aria-label="איך לקרוא את הסימן">${tabs.map(([k, t]) => `<a href="#${n}-${k}"${k === tab ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`;
}
// The simanim before and after the ones on the page, a to z.
export const foot = (a, z = a) => `<nav class="nav" aria-label="סימנים סמוכים">${a > 1 ? `<a class="btn" href="#${a - 1}">סימן ${hebG(a - 1)}</a>` : ''}${z < 697 ? `<a class="btn main" href="#${z + 1}">סימן ${hebG(z + 1)}</a>` : ''}</nav>`;

// The letters of the Mishnah Berurah, each kept on the line of the word it stands before.
const marks = s => txt(s).replace(/(?:\{\d+\})+(?:<mark>[^<]*<\/mark>|[^\s{<])*/g, w => `<span class="w">${w.replace(/\{(\d+)\}/g, (_, i) => `<button class="m" data-i="${i}" aria-label="משנה ברורה ${heb(+i)}">${heb(+i)}</button>`)}</span>`);
const letters = s => s.replace(/[^א-ת]/g, '').length;

export function seif(segs, s, n, k) {
  let out = '', run = '';
  const flush = () => { if (run) out += `<p class="sa">${run}</p>`; run = ''; };
  for (const [kind, t] of segs) {
    if (kind === 1 && letters(t.replace(/\{\d+\}/g, '')) >= 26) {
      flush();
      out += `<details class="cloth" open><summary>הגהת הרמ״א</summary><p>${marks(t)}</p></details>`;
    } else run += (run ? ' ' : '') + (kind ? `<span class="${kind === 1 ? 'r' : 'x'}">${marks(t)}</span>` : marks(t));
  }
  flush();
  const c = Object.values(k).reduce((a, v) => a + v[s - 1], 0);
  return `<section class="seif" id="s-${s}" data-s="${s}"><h3 class="no"><a href="#${n}-${s}" aria-label="סעיף ${heb(s)}">${heb(s)}</a></h3>${out}
<div class="tools">${c ? `<button class="more" data-more="${s}">מפרשים לסעיף ${hebG(s)}</button>` : ''}<button class="cp" data-copy="${s}" aria-label="העתקת סעיף ${hebG(s)}" title="העתקה עם המקור">${icon('share')}</button></div></section>`;
}

const link = (n, s) => s ? ` <a class="to" href="#${n}-${s}">סעיף ${hebG(s)}</a>` : '';
// Rulings that touch on health get a line saying that they are not medical advice.
const HEALTH = /תרופ|רופא|סוכרת|צליאק|יולדת|מניק|סכנ|חולה ב(צום|תשעה|יום)/;
function biur(b, n) {
  if (!b) return '';
  return `<section class="biur" aria-labelledby="biur-h"><div class="hh"><h2 id="biur-h">ביאור הסימן</h2><button class="btn" id="hear" aria-pressed="false" hidden>${icon('ear')}<span>להקשיב</span></button></div><p class="sum" data-say>${txt(b.t)}</p>
${b.r?.length ? `<ul class="rules">${b.r.map(([t, ...at]) => `<li data-say="${esc(t)}">${txt(t)}${at.map(s => link(n, s)).join('')}</li>`).join('')}</ul>` : ''}
<h2>פוסקי זמננו</h2><p class="soft">מה פוסקים בכל הלכה בן איש חי, כף החיים וילקוט יוסף, ומולם משנה ברורה, ערוך השולחן, חזון איש ואגרות משה, ומה ההבדל ביניהם. <a href="#diffs-who">מי הם הפוסקים</a></p>
${b.q ? halachot(b.q, n) : ''}${(S.who === 'a' ? [places(b.c, n), pages(b.y, n)] : [pages(b.y, n), places(b.c, n)]).join('')}${none(b)}
<p class="fine">${b.q ? `דברי הפוסקים מובאים בניסוח שלנו, וליד כל אחד קישור למקום שבו הם כתובים. ${HEALTH.test(JSON.stringify(b.q)) ? 'מה שכתוב בהם על בריאות הוא מידע כללי ולא ייעוץ רפואי. ' : ''}` : ''}${b.c ? 'המקומות בספר חזון איש רשומים לפי המפתח שבראשו. ' : ''}הביאור נכתב בידי בינה מלאכותית (Claude) מתוך לשון השולחן ערוך, הרמ״א והפוסקים. הוא עזר ללימוד ואינו פסק הלכה; למעשה שואלים רב.</p></section>`;
}
// The siman on the site of Yalkut Yosef: its topic, its page, or a list of its pages.
function pages(Y, n) {
  if (!Y) return '';
  const to = ([u], t) => `<a href="${YALKUT}${esc(u)}/">${esc(t)}</a>`, [[u, t]] = Y;
  if (Y.length === 1) return `<p class="out">${to(Y[0], t ? `ילקוט יוסף: ${t}` : `${u.split('/').at(-1).replace(/-/g, ' ')} באתר ילקוט יוסף`)}</p>`;
  return `<details class="out"${Y.length < 5 ? ' open' : ''}><summary>סימן ${hebG(n)} באתר ילקוט יוסף: ${Y.length} דפים</summary><ul>${Y.map(y => `<li>${to(y, y[1])}</li>`).join('')}</ul></details>`;
}
// Where the Chazon Ish deals with the siman: his own simanim and the topic of each, by the index of his book.
function places(C, n) {
  if (!C) return '';
  const at = ([s, t]) => `<b>סימן ${hebG(s)}:</b> ${esc(t)}`, book = `<a href="${CHAZON}">לספר הסרוק באתר היברובוקס</a>`;
  if (C.length === 1) return `<div class="out at"><p>חזון איש, ${at(C[0])}</p>${book}</div>`;
  return `<details class="out at"${C.length < 5 ? ' open' : ''}><summary>סימן ${hebG(n)} בספר חזון איש: ${C.length} מקומות</summary><ul>${C.map(c => `<li>${at(c)}</li>`).join('')}</ul>${book}</details>`;
}
// Said openly: which of the poskim have no ruling here yet, and where one of the two books of our time has nothing on the siman that we know of.
function none(b) {
  const has = new Set((b.q || []).flatMap(h => h[2].map(r => r[0]))), t = [];
  const not = ['bi', 'kh', 'yy', 'mb', 'ah', 'ci', 'im'].filter(k => !has.has(k) && !(k === 'mb' && has.has('bh')));
  if (not.length) t.push(`בסימן הזה עוד לא הבאנו פסק של ${names(not)}.`);
  if (!b.y && !b.c && !has.has('yy') && !has.has('ci')) t.push('לא מצאנו את הסימן הזה באתר ילקוט יוסף, וגם לא במפתח של ספר חזון איש.');
  else {
    if (!b.y) t.push(has.has('yy') ? 'לסימן הזה אין דף משלו באתר ילקוט יוסף. מה שמובא כאן בשמו בא מדף אחר באתר.' : 'באתר ילקוט יוסף לא מצאנו דף על הסימן הזה.');
    if (!b.c) t.push(has.has('ci') ? 'הסימן הזה אינו במפתח של ספר חזון איש. מה שמובא כאן בשמו בא מן המקור שרשום לידו.' : 'במפתח של ספר חזון איש לא מצאנו את הסימן הזה.');
  }
  return t.map(x => `<p class="soft none">${x}</p>`).join('');
}
// The halachot by seif. Where there are more than three, each is a title that opens, and the first is open. The number of a halacha is its place in the file.
function halachot(Q, n) {
  const fold = Q.length > 3;
  return (fold ? `<button class="btn" id="all" aria-pressed="false">${openAll(Q.length)}</button>` : '') + Q.map((h, i) => halacha(h, n, i + 1, fold, !i)).join('');
}
const openAll = k => `לפתוח את כל ${k} ההלכות`;
// A seif as text to paste elsewhere: the Mechaber, the Rema's glosses, the source.
function plain(segs, n, s) {
  const parts = [];
  for (const [k, t] of segs) {
    const x = t.replace(/\{\d+\}/g, '').trim(), last = parts.at(-1);
    if (last && last.rema === (k === 1)) last.t += ' ' + x; else parts.push({rema: k === 1, t: x});
  }
  return parts.map(p => p.rema ? 'הרמ״א: ' + p.t.replace(/^הגה:? /, '') : p.t).join('\n') + '\n' + place(n, s);
}

let panel = null;
export async function siman(el, n, {at = 0, book = '', i = 0} = {}) {
  panel?.stop();
  const [r, b, extra] = await Promise.all([rec('sa', n), rec('biur', n).catch(() => null), getJ('data/extra.json').catch(() => ({lessons: {}}))]);
  if (!el.isConnected || el.dataset.job !== String(n)) return;
  const L = extra.lessons[n] || [], hasRema = r.s.some(s => s.some(([k]) => k === 1));
  el.className = 'study';
  el.innerHTML = `<article class="wrap1">${head(n, 'sa', r.s.length, own(n))}${memo(n)}
${biur(b, n)}${hasRema ? `<div class="over"><button class="btn" id="lift" aria-pressed="false">להרים את המפה</button></div>` : ''}<div class="seifim" id="text">${r.s.map((s, i) => seif(s, i + 1, n, r.k)).join('')}</div>
<section id="ask"></section>
${L.length ? `<section class="lessons"><h2>שיעורים ביוטיוב</h2><ul>${L.map(([i, t, w]) => `<li><a href="https://www.youtube.com/watch?v=${encodeURIComponent(i)}">${esc(t)}<span>${esc(w)}</span></a></li>`).join('')}</ul>${L.some(x => x[2] === 'הרב אוריה יגל') ? `<p class="acts"><a class="btn" href="${SERIES}">כל סדרת השיעורים של הרב אוריה יגל</a></p>` : ''}</section>` : ''}
<div class="end">${doneButton(n)}</div>${foot(n)}</article>
<dialog id="notes" aria-labelledby="notes-h"><div class="nh"><button data-go="-1" aria-label="הסעיף הקודם">${icon('prev')}</button><h2 id="notes-h" tabindex="-1"></h2><button data-go="1" aria-label="הסעיף הבא">${icon('next')}</button><button class="x2" aria-label="סגירה">${icon('x')}</button></div><div class="books" role="tablist" aria-label="המפרשים"></div><div class="nb" role="tabpanel" tabindex="0"></div></dialog>`;
  wire(el, n);
  ask($('#ask', el), n, r, b);
  const all = $('#all', el);
  if (all) all.onclick = () => {
    const on = all.getAttribute('aria-pressed') !== 'true';
    $$('.hal', el).forEach(d => { d.open = on; });
    all.setAttribute('aria-pressed', on);
    all.textContent = on ? 'לסגור את ההלכות' : openAll(b.q.length);
  };
  listen(el);
  cloth(el, at);
  const now = book === 'now', t = $(now ? '#now-' + i : '#s-' + at, el);
  panel = notes(el, n, r, at, now ? '' : book, now ? 0 : i);
  if (t) { if (now) t.open = true; t.classList.add('on'); t.scrollIntoView({block: 'start'}); } else scrollTo(0, 0);
  panel.hold();
}

// Lifting the cloth leaves the Mechaber's table bare. Sephardim start with it folded at each gloss,
// unless the words they searched for lie in the glosses of the seif they came to.
export function cloth(el, at) {
  const all = $$('.cloth', el), text = $('#text', el), b = $('#lift', el);
  if (!b) return;
  const lay = on => {
    all.forEach(d => { d.open = on; });
    text.classList.toggle('lifted', !on);
    b.setAttribute('aria-pressed', !on);
    b.textContent = on ? 'להרים את המפה' : 'לפרוס את המפה';
  };
  b.title = 'הסתרה או הצגה של הגהות הרמ״א';
  b.onclick = () => lay(b.getAttribute('aria-pressed') === 'true');
  if (S.who === 's' && !$(`#s-${at} :is(.cloth,.r) mark`, el)) lay(false);
}

// The commentary panel. On a wide screen it stays beside the text and follows the seif being read.
function notes(el, n, r, at, first, note) {
  const box = $('#notes', el), tabs = $('.books', box), body = $('.nb', box), last = r.s.length;
  let s = at || 1, book = first || (BOOKS[S.book] ? S.book : order()[0]), job = 0, from = null, line = 0, quiet = 0, still = -1;
  const count = k => BOOKS[k].whole ? null : r.k[k][s - 1];

  async function draw(note) {
    const my = ++job, whole = BOOKS[book].whole;
    $('#notes-h', box).textContent = whole ? `${BOOKS[book].name}, סימן ${hebG(n)}` : `סעיף ${hebG(s)}`;
    $$('[data-go]', box).forEach(b => { const t = s + +b.dataset.go; b.disabled = whole || t < 1 || t > last; });
    tabs.innerHTML = order().map(k => { const c = count(k); return `<button role="tab" data-b="${k}" data-side="${BOOKS[k].side}" aria-selected="${k === book}" tabindex="${k === book ? 0 : -1}">${BOOKS[k].name}${c == null ? '' : ` <span>${c}</span>`}</button>`; }).join('');
    body.dataset.side = BOOKS[book].side;
    const t = $('[aria-selected=true]', tabs);
    tabs.scrollLeft += t.getBoundingClientRect().left + t.offsetWidth / 2 - tabs.getBoundingClientRect().left - tabs.offsetWidth / 2;
    let html;
    try { html = await content(book, n, s, r); }
    catch { if (my === job) { body.innerHTML = `<p>${BOOKS[book].name} לא נטען. בדקו את החיבור. <button class="btn">נסו שוב</button></p>`; $('.btn', body).onclick = () => draw(note); } return; }
    if (my !== job) return;
    body.innerHTML = html || `<p class="soft">אין ${BOOKS[book].name} על ${whole ? 'הסימן הזה' : 'הסעיף הזה'}.</p>`;
    body.scrollTop = 0;
    const e = note && $(`[data-i="${note}"]`, body);
    if (e) { e.classList.add('on'); body.scrollTop = e.offsetTop - body.offsetTop - 12; }
    else if (note && book === 'bi') location.hash = `#bic-${note}`; // a letter that is not among those shown on this siman
  }
  const show = (seif, note) => {
    s = seif;
    if (!box.open) { from = document.activeElement; wide.matches ? box.open = true : box.showModal(); }
    draw(note);
  };
  const close = () => { if (box.open) box.close(); };
  tabs.onclick = e => { const b = e.target.closest('[data-b]'); if (b) { book = b.dataset.b; set({book}); draw(); $('[aria-selected=true]', tabs).focus(); } };
  tabs.onkeydown = e => {
    const d = {ArrowLeft: 1, ArrowRight: -1}[e.key];
    if (!d) return;
    e.preventDefault();
    const o = order(), i = (o.indexOf(book) + d + o.length) % o.length;
    book = o[i]; set({book}); draw(); $('[aria-selected=true]', tabs).focus();
  };
  $$('[data-go]', box).forEach(b => { b.onclick = () => { s += +b.dataset.go; draw(); if (wide.matches) { quiet = Date.now() + 900; $('#s-' + s, el).scrollIntoView({behavior: calm.matches ? 'auto' : 'smooth'}); } }; });
  $('.x2', box).onclick = close;
  box.onclick = e => { if (e.target === box && !wide.matches) close(); };
  box.onclose = () => { from?.focus?.({preventScroll: true}); };
  el.onclick = e => {
    const m = e.target.closest('.m'), a = e.target.closest('[data-more]'), c = e.target.closest('.cp');
    if (m) { book = 'mb'; show(+m.closest('.seif').dataset.s, m.dataset.i); }
    if (a) show(+a.dataset.more);
    if (c) { const k = +c.dataset.copy; k ? copy(plain(r.s[k - 1], n, k)) : copyDiff(c); }
    // the note a ruling rests on opens beside it, without leaving the place
    const f = e.target.closest('.from'), to = f?.host === location.host && f.hash.match(/^#(?:\d+(?:-(\d+))?-([a-z]+)-(\d+)|bic-(\d+-\d+))$/);
    if (to && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); book = to[2] || 'bi'; show(+to[1] || s, to[3] || to[4]); }
  };

  // Follow the reader on a wide screen: the seif at the top of the window, and near the end of the page a lower one,
  // because the last ones never reach the top. A jump to a seif (an address, a button) holds until another one comes there.
  const all = $$('.seif', el);
  const reading = () => {
    const left = document.documentElement.scrollHeight - innerHeight - scrollY, y = 110 + Math.max(0, 1 - left / 500) * (innerHeight * .7 - 110);
    return all.findIndex(e => e.getBoundingClientRect().bottom > y) + 1 || last;
  };
  const follow = () => {
    if (!box.isConnected) return stop();
    const now = reading(), moved = now !== line && scrollY !== still && Date.now() > quiet;
    line = now;
    if (moved && now !== s && wide.matches && !BOOKS[book].whole) { s = now; draw(); }
  };
  addEventListener('scroll', follow, {passive: true});
  const fit = () => { if (!box.isConnected) return stop(); close(); if (wide.matches) { box.open = true; draw(); } };
  // The page also grows by itself, as when the question box is added below; that is not the reader moving.
  const grown = new ResizeObserver(() => { line = reading(); });
  grown.observe(el);
  const stop = () => { removeEventListener('scroll', follow); wide.removeEventListener('change', fit); grown.disconnect(); };
  wide.addEventListener('change', fit);
  if (wide.matches) { box.open = true; draw(note); } else if (first) show(s, note); // show() would take the keyboard focus
  document.activeElement?.blur?.();
  return {hold: () => { line = reading(); still = scrollY; }, stop};
}

// One note, with the letter printed on it if it has one.
const block = (lab, q, t, i) => `<div class="note" data-i="${i}">${paras((q ? '\u0001' + q + '\u0002 ' : '') + t).replace('\u0001', '<b>').replace('\u0002', '.</b>').replace('<p>', lab ? `<p><span class="lab">${lab}</span> ` : '<p>')}</div>`;

async function content(book, n, s, r) {
  if (book === 'bi') return benIshChai(n);
  const x = await rec(book, n);
  if (book === 'ah') return x.c.map(([, , t], i) => block(heb(i + 1), '', t, i + 1)).join('');
  // a preface and an essay at the end are numbered after the notes
  const P = x.p || [], c = x.c.length;
  let h = s === 1 && x.p ? `<div class="note">${P.map((p, i) => `<p data-i="${c + i + 1}">${txt(p)}</p>`).join('')}</div>` : '';
  x.c.forEach(([a, q, t, no], i) => { if (a === s && (q || t)) h += block(heb(no || i + 1), q, t, i + 1); });
  if (x.x && s === r.s.length) h += `<h3>משנת סופרים</h3>` + x.x.map(([q, t], i) => block('', q, t, c + P.length + i + 1)).join('');
  if (book === 'kh' && x.ky && h) h = `<p class="soft">בסימן זה מובא גם קול יעקב, ספרו של בעל כף החיים על הלכות סת״ם.</p>` + h;
  return h;
}

export const YEAR = {1: 'שנה ראשונה', 2: 'שנה שנייה'};
async function benIshChai(n) {
  const map = (await getJ('data/bi/map.json'))[n];
  if (!map) return '';
  const units = await Promise.all(map.map(([u]) => getJ(`data/bi/${u / 5 | 0}.json`)));
  let h = '', by = null;
  map.forEach(([u, l, s], i) => {
    const x = units[i][u % 5];
    if (!s && by !== 0) h += `<h3>קטעים נוספים באותו נושא</h3>`;
    by = s;
    h += `<div class="note" data-i="${u}-${l}"><p class="soft"><a href="#bic-${u}-${l}">${YEAR[x.y]}, ${esc(x.p)}, אות ${hebG(l)}</a></p>${x.s[l - 1].map(paras).join('')}</div>`;
  });
  return h;
}
