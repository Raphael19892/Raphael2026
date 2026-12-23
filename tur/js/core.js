// Shared helpers: loading, Hebrew numerals, text to HTML, saved settings.
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const ENT = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'};
export const esc = s => String(s).replace(/[&<>"]/g, c => ENT[c]);

const cache = {};
export function getJ(u) {
  return cache[u] ??= fetch(u).then(r => {
    if (!r.ok) throw Error(r.status);
    return r.json();
  }).catch(e => { delete cache[u]; throw e; });
}
export const decade = n => (n - 1) / 10 | 0;
// A siman's record in one of the books. A file holds ten simanim, a hundred of the explanations; the Tur's files lie directly in data/.
// Some books share a file, because one version of the site may hold 512 files at most.
const SHARED = {bh: 'mb', ma: 'ah', tz: 'ah'};
export async function rec(book, n) {
  const x = await getJ(book === 'biur' ? `data/biur/${(n - 1) / 100 | 0}.json` : `data/${book === 'tur' ? '' : (SHARED[book] || book) + '/'}${decade(n)}.json`);
  return (x[book] || x).find(r => r.n === n);
}

const ONES = ' אבגדהוזחט', TENS = ' יכלמנסעפצ', HUND = ['', 'ק', 'ר', 'ש', 'ת', 'תק', 'תר', 'תש', 'תת', 'תתק'];
export function heb(n) {
  const r = n % 100;
  return HUND[n / 100 | 0] + (r === 15 ? 'טו' : r === 16 ? 'טז' : (TENS[r / 10 | 0] + ONES[r % 10]).trim());
}
// with geresh or gershayim: ל״א, ה׳
export const hebG = n => { const h = heb(n); return h.length > 1 ? h.slice(0, -1) + '״' + h.slice(-1) : h + '׳'; };

// The nine books beside the text. side: s Sephardi, a Ashkenazi.
export const BOOKS = {
  mb: {name: 'משנה ברורה', side: 'a'}, bh: {name: 'ביאור הלכה', side: 'a'}, ma: {name: 'מגן אברהם', side: 'a'},
  tz: {name: 'ט״ז', side: 'a'}, ah: {name: 'ערוך השולחן', side: 'a', whole: true},
  kh: {name: 'כף החיים', side: 's'}, bi: {name: 'בן איש חי', side: 's', whole: true},
};
const ORDER = {s: ['kh', 'bi', 'mb', 'bh', 'ma', 'tz', 'ah'], a: ['mb', 'bh', 'ma', 'tz', 'ah', 'kh', 'bi'], b: ['mb', 'kh', 'bh', 'bi', 'ma', 'tz', 'ah']};
export const order = () => ORDER[S.who];

// Settings are a convenience of this browser; the page works the same without them.
const KEY = 'shulchan';
export const S = {who: 'b', size: 1, rashi: false, tab: 'sa', vol: 'tur', last: 0, asked: false};
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY))); } catch {}
if (!S.last) try { S.last = +localStorage.getItem('tur-siman') || 0; } catch {}
export function set(patch) {
  Object.assign(S, patch);
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
}

// Words being searched for are marked wherever text is shown: on the search page, and on the one page opened from it.
let hit = null, stay = false;
export const highlight = (test, keep) => { hit = test; stay = !!keep; };
export const leave = () => { if (stay) stay = false; else hit = null; };
export function txt(s) {
  if (!hit) return esc(s);
  let out = '', i = 0;
  for (const m of s.matchAll(/[א-ת][א-ת"'״׳]*/g)) {
    if (!hit(m[0].replace(/["'״׳]/g, ''))) continue;
    const w = m[0].replace(/["'״׳]+$/, '');
    out += esc(s.slice(i, m.index)) + '<mark>' + esc(w) + '</mark>';
    i = m.index + w.length;
  }
  return out + esc(s.slice(i));
}
// Words are compared without quote marks: ט"ו, ט״ו and טו are one.
export const clean = s => s.replace(/["'״׳]/g, '');
export const paras = s => s.split('\n').map(p => `<p>${txt(p)}</p>`).join('');

export function say(text, retry) {
  const m = $('#msg');
  m.textContent = text;
  if (!retry) return;
  const b = document.createElement('button');
  b.textContent = 'נסו שוב';
  b.onclick = () => { say(''); retry(); };
  m.append(b);
}
let timer;
export function toast(text) {
  say(text);
  clearTimeout(timer);
  timer = setTimeout(() => { if ($('#msg').textContent === text) say(''); }, 2600);
}
// Copying is refused by some browsers; an old way is tried before giving up.
export async function copy(text) {
  let ok = true;
  try { await navigator.clipboard.writeText(text); } catch {
    const a = document.createElement('textarea'), was = document.activeElement;
    a.value = text; a.style.cssText = 'position:fixed;opacity:0';
    document.body.append(a); a.select();
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    a.remove(); was?.focus?.({preventScroll: true});
  }
  toast(ok ? 'הועתק, עם המקור' : 'הדפדפן לא הרשה להעתיק. סמנו את הטקסט והעתיקו אותו.');
}
export const place = (n, s) => `שולחן ערוך אורח חיים, סימן ${hebG(n)}${s ? ` סעיף ${hebG(s)}` : ''}`;
export const icon = i => `<svg class="icon" aria-hidden="true"><use href="#i-${i}"/></svg>`;
// One difference between the customs: on the page of its siman (read aloud there), and in the list of all of them.
export const diff = ([n, s, t, x, y], where) => {
  const say = where ? '' : ' data-say';
  return `<div class="diff"><h3${where ? '' : ` data-say="${esc(t)}"`}><span>${txt(t)}</span> <a class="to" href="#${n}-${s}">${where ? `סימן ${hebG(n)}, ` : ''}סעיף ${hebG(s)}</a><button class="cp" aria-label="העתקת ההבדל: ${esc(t)}" title="העתקה עם המקור">${icon('share')}</button></h3>
<p data-side="s"${say}><b>ספרדים</b> <span>${txt(x)}</span></p><p data-side="a"${say}><b>אשכנזים</b> <span>${txt(y)}</span></p></div>`;
};
// A ruling of our own time, in the words of this site, with the page it rests on. i: its place in the siman, for the address #31-now-2.
export const YALKUT = 'https://www.yalkut.info/';
export const CHAZON = 'https://hebrewbooks.org/14336';
export const POSKIM = {yy: ['ילקוט יוסף', 's', 'פסיקה ספרדית'], ci: ['חזון איש', 'a', 'פסיקה אשכנזית']};
// fold: a title that opens, where a siman has many of them.
export const ruling = ([n, s, who, t, x, url, whose], i, fold) => {
  const h = `<h3${i ? ` data-say="${esc(t)}"` : ''}><span>${txt(t)}</span>`, to = `<a class="to" href="#${n}-${s}">${i ? '' : `סימן ${hebG(n)}, `}סעיף ${hebG(s)}</a>`;
  const cp = `<button class="cp" aria-label="העתקת הפסק: ${esc(t)}" title="העתקה עם המקור">${icon('share')}</button>`;
  const p = `<p${i ? ' data-say' : ''}><b><i class="side" data-side="${POSKIM[who][1]}"></i>${POSKIM[who][0]}, ${POSKIM[who][2]}</b> <span>${txt(x)}</span></p><a class="from" href="${esc(url)}">${who === 'yy' ? 'לדף הזה באתר ילקוט יוסף' : `המקור שלנו: ${esc(whose)}`}</a>`;
  return fold ? `<details class="ruling fold" id="now-${i}"><summary>${h}</h3><small>סעיף ${hebG(s)}</small></summary><div>${p}${to}${cp}</div></details>`
    : `<div class="ruling"${i ? ` id="now-${i}"` : ''}>${h} ${to}${cp}</h3>
${p}</div>`;
};
// Copies a difference or a ruling, with its place in the Shulchan Arukh and the page it rests on.
export function copyDiff(b) {
  const d = b.closest('.diff,.ruling'), [, n, s] = $('.to', d).hash.match(/(\d+)-(\d+)/), from = $('.from', d);
  copy(`${$('h3 span', d).textContent}\n${$$('p', d).map(p => `${$('b', p).textContent}: ${$('span', p).textContent}`).join('\n')}\n${place(+n, +s)}${from ? `\nבניסוח האתר שולחן ומפה, לפי ${from.href}` : ''}`);
}
export const wide = matchMedia('(min-width:1060px)');
export const calm = matchMedia('(prefers-reduced-motion:reduce)');
export const go = hash => { if (location.hash === '#' + hash) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = hash; };
export let IX = [];
export const loadIndex = async () => { IX = await getJ('data/index.json'); };
export const info = n => IX[n - 1];
