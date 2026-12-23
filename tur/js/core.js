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
// The poskim whose rulings stand side by side on every halacha: name and side. Their order here is their order on the page.
export const YALKUT = 'https://www.yalkut.info/';
export const CHAZON = 'https://hebrewbooks.org/14336';
export const POSKIM = {sa: ['שולחן ערוך', 's'], bi: ['בן איש חי', 's'], kh: ['כף החיים', 's'], yy: ['ילקוט יוסף', 's'],
  rm: ['הרמ״א', 'a'], mb: ['משנה ברורה', 'a'], bh: ['ביאור הלכה', 'a'], ah: ['ערוך השולחן', 'a'], ci: ['חזון איש', 'a'], im: ['אגרות משה', 'a']};
export const SIDES = {s: 'פוסקי ספרד', a: 'פוסקי אשכנז'};
export const names = who => who.map(w => POSKIM[w][0]).join(', ');
// Where a row rests: the note in this site, or the page outside it, and how the place is called.
const LETTER = {kh: 'אות', mb: 'ס״ק', ah: 'סעיף'}, SITE = {yy: YALKUT, ph: 'https://ph.yhb.org.il/'};
function rests([who, , u, lab, at], n, s) {
  if (!u) return [`#${n}-${s}`, `סעיף ${hebG(s)}`];
  const no = +(u.match(/\d+$/) || 0);
  if (who === 'bi') return [u, `${lab}, אות ${hebG(no)}`];
  if (who === 'bh') return [u, `ד״ה ${lab}`];
  if (LETTER[who]) return [u, `${LETTER[who]} ${hebG(lab || no)}`];
  return [u.replace(/^(yy|ph):/, (_, k) => SITE[k]), who === 'yy' ? 'לדף באתר ילקוט יוסף' : `${at ? at + ', ' : ''}לפי ${lab}`];
}
// What every posek rules on one halacha, side against side. far: in a list of many simanim.
export function rulings([s, t, rows, ds, da], n, far) {
  const board = side => {
    const by = [], vs = side === 's' ? ds : da;
    for (const r of rows) if (POSKIM[r[0]][1] === side) by.at(-1)?.[0] === r[0] ? by.at(-1).push(r) : by.push([r[0], r]);
    if (!by.length) return '';
    return `<div class="bd" data-side="${side}"><h4>${SIDES[side]}</h4><dl>${by.map(([w, ...L]) => `<div><dt>${POSKIM[w][0]}</dt>${L.map(r => {
      const [u, lab] = rests(r, n, s);
      return `<dd data-say="${esc(`${POSKIM[w][0]}: ${r[1]}`)}"><span>${txt(r[1])}</span> <a class="from" href="${esc(u)}">${esc(lab)}</a></dd>`;
    }).join('')}</div>`).join('')}</dl>${!vs ? '' : vs === '=' ? '<p class="vs" data-say="אין ביניהם הבדל"><b>אין ביניהם הבדל.</b></p>' : `<p class="vs" data-say="${esc('ההבדל ביניהם: ' + vs)}"><b>ההבדל ביניהם:</b> <span>${txt(vs)}</span></p>`}</div>`;
  };
  return `<div class="do"><a class="to" href="#${n}-${s}">${far ? `סימן ${hebG(n)}, ` : ''}סעיף ${hebG(s)}</a><button class="cp" aria-label="העתקת ההלכה: ${esc(t)}" title="העתקה עם המקור">${icon('share')}</button></div>
<div class="bds">${(S.who === 'a' ? ['a', 's'] : ['s', 'a']).map(board).join('')}</div>`;
}
// One halacha on the page of its siman. i: its place there, for the address #31-now-2. fold: a title that opens.
export function halacha(q, n, i, fold, open) {
  const h = `<h3 data-say="${esc(q[1])}"><span>${txt(q[1])}</span></h3>`;
  if (!fold) return `<div class="hal" id="now-${i}">${h}${rulings(q, n)}</div>`;
  return `<details class="hal fold" id="now-${i}"${open ? ' open' : ''}><summary>${h}<small>${names([...new Set(q[2].map(r => r[0]))])}</small></summary>${rulings(q, n)}</details>`;
}
// Copies a difference, or a halacha with what each posek rules, with its place in the Shulchan Arukh and the pages it rests on.
export function copyDiff(b) {
  const d = b.closest('.diff,.hal'), [, n, s] = $('.to', d).hash.match(/(\d+)-(\d+)/), at = place(+n, +s), title = $('h3 span', d).textContent;
  if (d.matches('.diff')) return copy(`${title}\n${$$('p', d).map(p => `${$('b', p).textContent}: ${$('span', p).textContent}`).join('\n')}\n${at}`);
  const out = new Set($$('.from', d).filter(a => a.host !== location.host).map(a => a.href));
  const side = x => `${$('h4', x).textContent}\n${$$('dd,.vs', x).map(e => e.matches('.vs') ? e.textContent.trim() : `${e.dataset.say} (${$('.from', e).textContent})`).join('\n')}`;
  copy(`${title}\n\n${$$('.bd', d).map(side).join('\n\n')}\n\n${at}\nבניסוח האתר שולחן ומפה${out.size ? `, לפי ${[...out].join(' ')}` : ''}`);
}
export const wide = matchMedia('(min-width:1060px)');
export const calm = matchMedia('(prefers-reduced-motion:reduce)');
export const go = hash => { if (location.hash === '#' + hash) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = hash; };
export let IX = [];
export const loadIndex = async () => { IX = await getJ('data/index.json'); };
export const info = n => IX[n - 1];
