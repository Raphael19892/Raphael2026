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
// A siman's record in one of the books; the Tur's files lie directly in data/.
export const rec = async (book, n) => (await getJ(`data/${book === 'tur' ? '' : book + '/'}${decade(n)}.json`)).find(x => x.n === n);

const ONES = ' אבגדהוזחט', TENS = ' יכלמנסעפצ', HUND = ['', 'ק', 'ר', 'ש', 'ת', 'תק', 'תר', 'תש'];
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
export const wide = matchMedia('(min-width:1060px)');
export const calm = matchMedia('(prefers-reduced-motion:reduce)');
export const go = hash => { if (location.hash === '#' + hash) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = hash; };
export let IX = [];
export const loadIndex = async () => { IX = await getJ('data/index.json'); };
export const info = n => IX[n - 1];
