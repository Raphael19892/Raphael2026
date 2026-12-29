// Search in all the books. Every word has its own index file (tools/search.py); a result's text is loaded when it is shown.
import {$, $$, BOOKS, IX, POSKIM, clean, esc, getJ, heb, hebG, highlight, info, rec, txt} from './core.js';

const NAME = {sa: 'שולחן ערוך', rm: 'הגהות הרמ״א', biur: 'הביאור', now: 'פוסקי זמננו', ...Object.fromEntries(Object.entries(BOOKS).map(([k, b]) => [k, b.name])), tur: 'טור', by: 'בית יוסף', bach: 'בית חדש'};
const SIDE = {sa: 's', rm: 'a', by: 's', ...Object.fromEntries(Object.entries(BOOKS).map(([k, b]) => [k, b.side]))};
const PRE = 'ושהבלמכד', DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', FEW = 3, PAGE = 20;
const IDEAS = ['פיצה', 'נר חנוכה', 'ספק ברכות', 'תפילין בחול המועד', 'קפה נמס', 'קטניות בפסח', 'משיב הרוח'];

const bare = w => w[0] + w.slice(1).replace(/[וי]/g, ''), MID = {ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ'}, END = Object.fromEntries(Object.entries(MID).map(([a, b]) => [b, a]));
// The file a word is in: the same for all its spellings, with any prefix letters, one or many. keys() in tools/search.py is the same rule.
function shard(w) {
  const x = w.replace(/[וי]/g, ''), k = (x.replace(/^[שהבלמכד]+/, '') || x.slice(-1) || 'ו').replace(/(.)[הםת]$/, '$1').replace(/[ךםןףץ]$/, c => MID[c]);
  let h = 0;
  for (const c of k) h = (h * 31 + c.charCodeAt(0)) % 1000003;
  return h % 64;
}
// q is found in w when w is q with prefix letters before it; in longer words one vav or yod may be missing or added. After = only as written.
function same(q, w) {
  if (q[0] === '=') return w.endsWith(q.slice(1)) && [...w.slice(0, 1 - q.length)].every(c => PRE.includes(c));
  const b = bare(q);
  for (let t = w; t.length >= q.length - 2 && t.length > 1; t = t.slice(1)) {
    if (t === q || (Math.max(t.length, q.length) > 4 && Math.abs(t.length - q.length) < 2 && bare(t) === b)) return true;
    if (!PRE.includes(t[0])) return false;
  }
  return false;
}
function unpack(s, add) {
  let id = -1, v = 0, sh = 0;
  for (const c of s) {
    const d = DIGITS.indexOf(c);
    v |= (d & 31) << sh; sh += 5;
    if (d < 32) { id += v + 1; add(id); v = sh = 0; }
  }
}
// Phrases that the books mostly print as an abbreviation: either one finds both.
const SHORT = [['יום טוב', 'יוט'], ['חול המועד', 'חוהמ חוה'], ['ראש חודש', 'רח'], ['קריאת שמע', 'קש'], ['ברכת המזון', 'בהמז ברהמז'], ['בית הכנסת', 'בהכנ ביהכנ בהכ'], ['בית כנסת', 'בהכנ ביהכנ בהכ'],
  ['ספר תורה', 'סת'], ['שליח ציבור', 'שץ'], ['יום הכיפורים', 'יוהכ יהכ יוהכפ כיפורים'], ['יום כיפור', 'יוהכ יהכ יוהכפ כיפורים'], ['רשות הרבים', 'רהר'], ['רשות היחיד', 'רהי'], ['תשעה באב', 'טב'], ['מוצאי שבת', 'מוצש'],
  ['בית המקדש', 'בהמק ביהמק'], ['נטילת ידיים', 'נטי'], ['בורא פרי הגפן', 'בפהג'], ['בורא פרי העץ', 'בפהע'], ['בורא פרי האדמה', 'בפהא'], ['בין השמשות', 'ביהש'], ['בעל הבית', 'בעהב'], ['תלמיד חכם', 'תח']]
  .map(([long, short]) => [long.split(' '), short.split(' ')]);
// Words of today: each finds the others of its line.
const ALSO = ['אישה אשה נשים', 'ילד ילדים ילדה', 'נר נרות', 'פרי פירות', 'דג דגים', 'שן שיניים', 'נעל נעליים נעלי', 'מכונית רכב אוטו', 'טלפון פלאפון סלולרי', 'אופניים קורקינט', 'אודם שפתון ליפסטיק', 'כדור כדורים גלולה גלולות', 'מעוברת מעוברות היריון הריון',
  'מניקה מניקות הנקה', 'צילום מצלמה מצלמות לצלם', 'סבון שמפו', 'כיפור כיפורים כפורים', 'מסטיק גומי', 'עיתון עיתונים עתון', 'סיגריה סיגריות עישון לעשן', 'מיקרוגל מיקרו', 'קורונה מגפה',
  'צליאק גלוטן', 'מכירה מכירת מוכרים', 'גוי גויים נכרי נכרים עכום', 'צעצוע צעצועים משחקים', 'טלוויזיה טלויזיה', 'אסלה שירותים', 'דיאודורנט דאודורנט', 'אשפה זבל', 'הדליק הדליקה מדליק מדליקה להדליק'].map(l => l.split(' '));
const ALONE = /^(חול|ידי|של?ו?ש|ארבע|חמש|שבע|תשע|עשר)$/;
// One for many and many for one, as they are written today: ילד, ילדים.
function other(w) {
  const cut = n => w.slice(0, -n), tail = c => c.slice(0, -1) + (END[c.at(-1)] || c.at(-1)), n = w.length;
  const all = ALONE.test(w) || w.endsWith('יים') ? [] : n > 4 && w.endsWith('ים') ? [tail(cut(2)), cut(2) + 'ה'] : n > 4 && w.endsWith('ות') ? [cut(2) + 'ה', cut(2) + 'ת']
    : n > 3 && w.endsWith('ה') ? [cut(1) + 'ות', cut(1) + 'ים'] : n > 4 && w.endsWith('ת') ? [cut(1) + 'ות'] : n > 2 && !/[הת]$/.test(w) ? [cut(1) + (MID[w.at(-1)] || w.at(-1)) + 'ים'] : [];
  return all.filter(x => !ALONE.test(x));
}
// The words asked for -> [[ways to say the first thing, each a list of words], ...]
function terms(ws) {
  const out = [];
  for (let i = 0; i < ws.length; i++) {
    const p = SHORT.find(([long]) => long.every((w, j) => ws[i + j] && same(w, ws[i + j]))), a = p || SHORT.find(([, short]) => short.some(x => same(x, ws[i])));
    const also = p ? [] : [...new Set([...ALSO.filter(l => l.some(x => same('=' + x, ws[i]))).flat(), ...other(ws[i])])].filter(x => x !== ws[i]).map(x => ['=' + x]);
    out.push([...(a ? [a[0], ...a[1].map(x => [x])] : [[ws[i]]]), ...also]);
    if (p) i += p[0].length - 1;
  }
  return out;
}
// -> {found: {book: [[siman, place], ...]} for the documents that hold every term, common: [terms that were passed over],
// without: [terms that leave nothing together with the rarer ones]}
async function lookup(T) {
  const W = [...new Set(T.flat(2))], [docs, ...files] = await Promise.all(['data/find/docs.json', ...W.map(w => `data/find/${shard(w.replace('=', ''))}.json`)].map(getJ));
  const total = Object.values(docs).flat().reduce((a, b) => a + b, 0);
  // the places of a word in all its forms; null when it is too common to narrow the search
  const places = q => { const F = files[W.indexOf(q)], forms = Object.keys(F).filter(w => same(q, w)); return q[0] !== '=' && forms.some(w => F[w] === 0) ? null : forms.map(w => F[w]).filter(Boolean); };
  const common = [], without = [], got = [];
  for (const ways of T) {
    const sets = ways.map(words => words.map(places).filter(Boolean));
    if (sets.some(s => !s.length)) { common.push(ways[0].join(' ')); continue; }
    const here = new Uint8Array(total);
    for (const s of sets) {
      const n = new Uint8Array(total);
      s.forEach((forms, i) => forms.forEach(f => unpack(f, id => { if (n[id] === i && ++n[id] === s.length) here[id] = 1; })));
    }
    got.push([ways[0].join(' '), here, here.reduce((a, b) => a + b, 0)]);
  }
  if (!got.length) return {found: null, common, without};
  let seen = null;
  for (const [name, here] of got.sort((a, b) => a[2] - b[2])) {
    const both = here.map((b, id) => seen ? b & seen[id] : b);
    if (both.includes(1)) seen = both; else without.push(name);
  }
  if (!seen) return {found: {}, common, without};
  const out = {};
  let id = 0;
  for (const b in docs) docs[b].forEach((c, n) => { for (let k = 0; k < c; k++, id++) if (seen[id]) (out[b] ??= []).push([n, k]); });
  return {found: out, common, without};
}

// The text of a result, its place in words and its address.
async function fetchHit(b, n, k) {
  if (b === 'bi') { const x = (await getJ(`data/bi/${n / 5 | 0}.json`))[n % 5]; return {t: x.s[k].join(' '), at: `פרשת ${x.p}, אות ${hebG(k + 1)}`, to: `bic-${n}-${k + 1}`}; }
  const at = `סימן ${hebG(n)}`;
  if (b === 'sa' || b === 'rm') { const x = await rec('sa', n); return {t: x.s[k].filter(([kind]) => (kind === 1) === (b === 'rm')).map(s => s[1]).join(' ').replace(/\{\d+\}/g, ''), at: `${at}, סעיף ${hebG(k + 1)}`, to: `${n}-${k + 1}`}; }
  if (b === 'biur') { const x = await rec('biur', n); return {t: [x.t, ...(x.r || []).map(r => r[0])].join(' '), at, to: `${n}-sa`}; }
  if (b === 'now') { const [s, t, rows, ...d] = (await rec('biur', n)).q[k]; return {t: `${t}. ${rows.map(r => `${POSKIM[r[0]][0]}: ${r[1]}`).join(' ')} ${d.filter(x => x && x !== '=').join(' ')}`, at: `${at}, סעיף ${hebG(s)}`, to: `${n}-now-${k + 1}`}; }
  if (['tur', 'by', 'bach'].includes(b)) { const x = await rec('tur', n); return {t: x[b][k].map(r => r[0]).join(''), at, to: `${n}-${b}-${k + 1}`}; }
  const r = await rec(b, n), more = k - r.c.length, pre = r.p?.length || 0;
  if (more >= 0) return {t: more < pre ? r.p[more] : r.x[more - pre].join(' '), at: `${at}, ${more < pre ? 'הקדמה' : 'משנת סופרים'}`, to: `${n}-${more < pre ? 1 : (await rec('sa', n)).s.length}-${b}-${k + 1}`};
  const [s, q, t, no] = r.c[k];
  return {t: q + ' ' + t, at: s ? `${at}, סעיף ${hebG(s)}, אות ${hebG(no || k + 1)}` : `${at}, אות ${hebG(k + 1)}`, to: `${n}${s ? '-' + s : ''}-${b}-${k + 1}`};
}
function snippet(t, hit) {
  let i = 0;
  for (const m of t.matchAll(/[א-ת][א-ת"'״׳]*/g)) if (hit(clean(m[0]))) { i = m.index; break; }
  let a = Math.max(0, i - 70), z = Math.min(t.length, i + 190);
  if (a) a = t.indexOf(' ', a) + 1;
  if (z < t.length) z = Math.max(i, t.lastIndexOf(' ', z));
  return (a ? '… ' : '') + txt(t.slice(a, z)) + (z < t.length ? ' …' : '');
}

let q = '', only = '', run = 0;
try { q = sessionStorage.getItem('shulchan-q') || ''; } catch {}
// #find-מיקרוגל looks for the word at once.
export async function find(el, a = []) {
  if (a.length) { try { q = decodeURIComponent(a.join('-')); only = ''; sessionStorage.setItem('shulchan-q', q); } catch {} }
  el.innerHTML = `<div class="wrap1 plain"><h1>חיפוש</h1><form role="search"><label class="sr" for="fq">מה לחפש</label><input id="fq" type="search" autocomplete="off" enterkeyhint="search" placeholder="מילה, כמה מילים או מספר סימן"><button class="btn main">לחפש</button></form>
<div class="res" aria-live="polite"></div></div>`;
  const f = $('form', el), box = $('#fq', el);
  let timer;
  const start = async () => {
    clearTimeout(timer);
    if (!el.isConnected) return;
    if (box.value.trim() !== q) only = '';
    q = box.value.trim();
    try { sessionStorage.setItem('shulchan-q', q); } catch {}
    await search(el);
  };
  box.value = q;
  box.oninput = () => { clearTimeout(timer); timer = setTimeout(start, 450); };
  f.onsubmit = e => { e.preventDefault(); start(); };
  await search(el);
  if (!q) box.focus({preventScroll: true});
}
async function search(el) {
  const my = ++run, out = $('.res', el), ws = [...new Set((q.match(/[א-ת][א-ת"'״׳]*/g) || []).map(clean).filter(w => w.length > 1))].slice(0, 7);
  const word = clean(q), num = IX.filter(x => String(x.n) === word || heb(x.n) === word);
  if (!q) {
    highlight(null);
    out.innerHTML = `<p class="soft">החיפוש עובר על השולחן ערוך והרמ״א, הטור, בית יוסף ובית חדש, כל המפרשים ופוסקי זמננו. מילה נמצאת ביחיד וברבים, עם אותיות השימוש שלפניה, ובכתיב מלא או חסר. ראשי תיבות נמצאים יחד עם המילים המלאות: יו״ט ויום טוב.</p><div class="ideas">${IDEAS.map(t => `<button class="btn">${t}</button>`).join('')}</div>`;
    out.onclick = e => { if (e.target.matches('.ideas .btn')) { $('#fq', el).value = e.target.textContent; $('form', el).requestSubmit(); } };
    return;
  }
  const T = terms(ws), all = T.flat(2), hit = w => all.some(x => same(x, w));
  highlight(ws.length ? hit : null);
  // how many of the things asked for are in a title
  const has = title => { const t = (title.match(/[א-ת][א-ת"'״׳]*/g) || []).map(clean); return T.filter(ways => ways.some(words => words.every(w => t.some(v => same(w, v))))).length; };
  const named = [...num, ...(ws.length ? IX.filter(x => !num.includes(x) && has(x.title + ' ' + x.topic) === T.length) : [])];
  let r = {}, common = [], without = [];
  if (ws.length) {
    const slow = setTimeout(() => { if (my === run) out.innerHTML = '<p class="soft">מחפש…</p>'; }, 300);
    try {
      ({found: r, common, without} = await lookup(T));
      if (r?.now) {  // a ruling with the words in its title comes before one that only mentions them
        const of = {};
        (await getJ('data/now.json')).forEach(([n, , t]) => (of[n] ??= []).push(has(t)));
        r.now = r.now.toSorted((a, b) => of[b[0]][b[1]] - of[a[0]][a[1]]);
      }
    } catch { if (my === run) { out.innerHTML = '<p>החיפוש לא נטען. בדקו את החיבור. <button class="btn">נסו שוב</button></p>'; $('.btn', out).onclick = () => search(el); } return; } finally { clearTimeout(slow); }
    if (my !== run || !el.isConnected) return;
  }
  const books = r ? ['biur', 'now', 'sa', 'rm', 'mb', 'kh', 'bh', 'bi', 'ma', 'tz', 'ah', 'tur', 'by', 'bach'].filter(b => r[b]) : [], sum = books.reduce((a, b) => a + r[b].length, 0);
  if (!books.includes(only)) only = '';
  const titles = `<section class="hits"><h2>סימנים</h2><ul class="links">${named.slice(0, 5).map(x => `<li><a href="#${x.n}"><b>${hebG(x.n)}</b><span>${txt(x.title || x.topic)}</span></a></li>`).join('')}</ul>${named.length > 5 ? `<details class="open"><summary>עוד ${named.length - 5} סימנים</summary><ul class="links">${named.slice(5, 60).map(x => `<li><a href="#${x.n}"><b>${hebG(x.n)}</b><span>${txt(x.title || x.topic)}</span></a></li>`).join('')}</ul></details>` : ''}</section>`;
  if (!sum) {
    out.innerHTML = (named.length ? titles : '') + (r ? (named.length ? '' : `<p>לא נמצא ״${esc(q)}״. נסו מילה אחת, או כתיב אחר.</p>`) : '<p>המילים האלה נמצאות כמעט בכל סימן. הוסיפו מילה.</p>');
    return;
  }
  out.innerHTML = `<p class="soft count">${sum === 1 ? 'תוצאה אחת' : sum.toLocaleString('he') + ' תוצאות'}${without.length ? `. אין מקום עם כל המילים יחד. התוצאות הן בלי ${without.map(w => `״${esc(w)}״`).join(', ')}` : T.length - common.length > 1 && sum > 1 ? ', שבהן כל המילים יחד' : ''}${common.length ? `. ${common.map(w => `״${esc(w)}״`).join(', ')}: נמצא כמעט בכל סימן, ולכן לא נבדק` : ''}</p>
<div class="chips books-row" role="group" aria-label="באיזה ספר">${[['', 'הכול', sum], ...books.map(b => [b, NAME[b], r[b].length])].map(([b, t, c]) => `<button data-b="${b}" aria-pressed="${b === only}">${SIDE[b] ? `<i class="side" data-side="${SIDE[b]}"></i>` : ''}${t} <span>${c.toLocaleString('he')}</span></button>`).join('')}</div>
${named.length && !only ? titles : ''}${(only ? [only] : books).map(b => `<section class="hits" data-b="${b}"><h2>${NAME[b]}</h2><ul></ul></section>`).join('')}`;
  out.onclick = e => {
    const c = e.target.closest('[data-b]:is(button)'), a = e.target.closest('.hits ul a');
    if (c) { only = c.dataset.b; search(el).then(() => $(`.chips [data-b="${only}"]`, el)?.focus()); if (c.matches('.all')) scrollTo(0, 0); }
    if (a) highlight(hit, true);
  };
  const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { seen.unobserve(e.target); fill(e.target); } }), {rootMargin: '400px'});
  $$('.hits[data-b]', out).forEach(s => seen.observe(s));
  async function fill(sec, from = 0) {
    const b = sec.dataset.b, list = r[b], part = list.slice(from, from + (only ? PAGE : FEW));
    $('.btn', sec)?.remove();
    try {
      const rows = await Promise.all(part.map(([n, k]) => fetchHit(b, n, k)));
      if (my !== run) return;
      $('ul', sec).insertAdjacentHTML('beforeend', rows.map(x => `<li><a href="#${x.to}"><b>${x.at}</b><span>${snippet(x.t, hit)}</span></a></li>`).join(''));
    } catch {
      if (my !== run) return;
      sec.insertAdjacentHTML('beforeend', '<p class="err">לא נטען. בדקו את החיבור. <button class="btn">נסו שוב</button></p>');
      $('.err .btn', sec).onclick = () => { $('.err', sec).remove(); fill(sec, from); };
      return;
    }
    const left = list.length - from - part.length;
    if (left <= 0) return;
    sec.insertAdjacentHTML('beforeend', only ? `<button class="btn">עוד ${Math.min(left, PAGE)} תוצאות</button>` : `<button class="btn all" data-b="${b}">כל ${list.length.toLocaleString('he')} התוצאות מתוך ${NAME[b]}</button>`);
    if (only) $('.btn', sec).onclick = async () => { const last = $$('li', sec).length; await fill(sec, from + part.length); $$('li a', sec)[last]?.focus(); };
  }
}
