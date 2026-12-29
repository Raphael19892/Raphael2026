// The shell: address, top bar, siman picker, settings.
import {$, $$, BOOKS, IX, S, clean, esc, hebG, heb, leave, loadIndex, rec, say, set} from './core.js';
import {hush} from './listen.js';
import {connect, mine} from './mine.js';

const view = $('#view'), WHO = {s: 'ספרדים', a: 'אשכנזים', b: 'שני המנהגים'};
let now = {v: '', n: 0};

// #31, #31-2 (seif), #31-2-mb-7 (note 7 of a commentary, seen from seif 2), #31-sa | -tur | -daf, #31-by-4 (paragraph),
// #31-now-2 (a ruling of our time), #home, #diffs-map, #find, #bic-3-7, #guide, #about
function parse() {
  const h = location.hash.slice(1), m = h.match(/^(\d{1,3})(?:-(\d{1,3}))?(?:-([a-z]+))?(?:-(\d{1,4}))?$/);
  if (m && +m[1] > 0 && +m[1] < 698) {
    const [n, at, b, i] = [+m[1], +m[2] || 0, m[3], +m[4] || 0], part = ['tur', 'by', 'bach'].includes(b);
    return {v: 'siman', n, tab: b === 'daf' ? 'daf' : part ? 'tur' : at || b ? 'sa' : S.tab, at, book: part || BOOKS[b] || b === 'now' ? b : '', i};
  }
  const [v, ...a] = h.split('-');
  return ['diffs', 'find', 'bic', 'guide', 'about'].includes(v) ? {v, a} : {v: 'home'};
}
const VIEWS = {
  home: () => import('./home.js').then(m => m.home), diffs: () => import('./diffs.js').then(m => m.diffs),
  find: () => import('./search.js').then(m => m.find), bic: () => import('./bic.js').then(m => m.bic), guide: () => import('./guide.js').then(m => m.guide), about: () => import('./about.js').then(m => m.about),
  sa: () => import('./siman.js').then(m => m.siman), tur: () => import('./tur.js').then(m => m.tur), daf: () => import('./daf.js').then(m => m.daf),
};
let job = 0;
async function route(e) {
  const r = parse(), my = ++job, same = now.v === 'siman' && r.v === 'siman' && r.tab === 'daf' && now.tab === 'daf';
  if (r.v !== 'find') document.body.dataset.v = r.v;
  shell(r);
  let el = $('#view > div');
  if (!same || !el) { el = document.createElement('div'); view.replaceChildren(el); }
  el.dataset.job = r.n || r.v;
  view.setAttribute('aria-busy', true);
  const slow = setTimeout(() => { if (my === job) say('טוען…'); }, 250);
  try {
    const f = await VIEWS[r.v === 'siman' ? r.tab : r.v]();
    if (my !== job) return;
    now = r;
    if (r.v === 'siman') { set({tab: r.tab, last: r.n}); await f(el, r.n, r.tab === 'daf' ? follow : r); }
    else { await f(el, r.a); if (e) scrollTo(0, 0); }
    if (my !== job) return;
    say('');
    if (e) view.focus({preventScroll: true});
    document.body.dataset.ready = location.hash.slice(1) || 'home';
  } catch (err) {
    if (my !== job) return;
    console.error(err);
    say((r.v === 'siman' ? `סימן ${hebG(r.n)}` : 'הדף') + ' לא נטען. בדקו את החיבור.', route);
  } finally { clearTimeout(slow); if (my === job) view.removeAttribute('aria-busy'); }
}
// The page view reports the siman that was scrolled to; `again` asks to set the volume anew.
function follow(n, again) {
  if (again) { route(); return; }
  try { history.replaceState(null, '', `#${n}-daf`); } catch {}
  now = {...now, n}; set({last: n}); shell(now);
  const el = $('#view > div'); el.dataset.job = n;
}
function shell(r) {
  $$('#tabs a').forEach(a => { a.dataset.v === (['bic', 'guide', 'about'].includes(r.v) ? 'home' : r.v) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  $('#tabs [data-v=siman]').href = '#' + (r.n || S.last || 1);
  const o = $('#open'); o.hidden = r.v !== 'siman';
  if (r.n) { o.textContent = 'סימן ' + hebG(r.n); o.setAttribute('aria-label', `סימן ${hebG(r.n)}, לבחירת סימן אחר`); }
  document.title = r.n ? `סימן ${hebG(r.n)}, שולחן ומפה` : 'שולחן ומפה, אורח חיים';
  const w = $('#who'); w.dataset.side = S.who; $('span', w).textContent = WHO[S.who]; w.setAttribute('aria-label', `המנהג שלי: ${WHO[S.who]}. להחלפה ולהגדרות`);
}

// The siman picker: by number, by letters or by words of the title.
function picker() {
  const d = document.createElement('dialog');
  d.id = 'pick'; d.setAttribute('aria-label', 'בחירת סימן');
  d.innerHTML = `<div class="nh"><label class="sr" for="pick-q">מספר סימן או מילים מהכותרת</label><input id="pick-q" type="search" autocomplete="off" placeholder="ל״א, 31 או תפילין"><button class="x2" aria-label="סגירה"><svg class="icon" aria-hidden="true"><use href="#i-x"/></svg></button></div><div class="list"></div>`;
  document.body.append(d);
  const q = $('input', d), list = $('.list', d);
  const draw = () => {
    // the siman whose number was typed comes first, then those with the words in the title
    const t = clean(q.value.trim()), num = x => String(x.n) === t || heb(x.n) === t, word = RegExp(`(^|[ ־(])[ושהבלמכד]{0,2}${t.replace(/[^א-ת0-9 ]/g, '.')}`);
    const hits = !t ? IX : [...IX.filter(num), ...(t.length > 1 ? IX.filter(x => !num(x) && word.test(clean(x.title + ' ' + x.topic))) : [])];
    let topic = '';
    list.innerHTML = hits.map(x => `${x.topic !== topic ? `${topic ? '</ul>' : ''}<h2>${esc(topic = x.topic)}</h2><ul>` : ''}<li><a href="#${x.n}"${x.n === now.n ? ' aria-current="true"' : ''}><b>${hebG(x.n)}</b><span>${esc(x.title || x.topic)}</span>${mine(x.n).done ? '<svg class="icon" role="img" aria-label="נלמד"><use href="#i-done"/></svg>' : ''}</a></li>`).join('') + '</ul>' || '';
    if (!hits.length) list.innerHTML = '<p class="soft">אין סימן כזה. אפשר לכתוב מספר עד 697, אותיות או מילה מהכותרת.</p>';
  };
  q.oninput = draw;
  // without preventDefault the same key press would go on to the button behind and open the list again
  q.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); const a = $('a', list); if (a) a.click(); } };
  d.onclick = e => { if (e.target === d || e.target.closest('.x2') || e.target.closest('a')) d.close(); };
  $('#open').onclick = () => { q.value = ''; draw(); d.showModal(); const c = $('[aria-current]', list); if (c) c.scrollIntoView({block: 'center'}); };
}
function settings() {
  const d = document.createElement('dialog'), radio = (name, val, t, on) => `<label class="opt"><input type="radio" name="${name}" value="${val}"${on ? ' checked' : ''}><span>${t}</span></label>`;
  d.id = 'set'; d.setAttribute('aria-labelledby', 'set-h');
  const draw = () => {
    d.innerHTML = `<form method="dialog"><h2 id="set-h">המנהג שלי</h2><fieldset><legend class="sr">המנהג שלי</legend>
${radio('who', 's', '<b>ספרדים ועדות המזרח</b> דברי המחבר תחילה, הגהות הרמ״א מקופלות, וכף החיים לצד', S.who === 's')}
${radio('who', 'a', '<b>אשכנזים</b> הגהות הרמ״א פרוסות על השולחן, ומשנה ברורה לצד', S.who === 'a')}
${radio('who', 'b', '<b>שני המנהגים</b> הכול פתוח', S.who === 'b')}</fieldset>
<h2>גודל האותיות</h2><fieldset class="row"><legend class="sr">גודל האותיות</legend>${[['.88', 'קטן'], ['1', 'רגיל'], ['1.18', 'גדול'], ['1.4', 'גדול מאוד']].map(([v, t]) => radio('size', v, t, +v === S.size)).join('')}</fieldset>
<label class="opt"><input type="checkbox" name="rashi"${S.rashi ? ' checked' : ''}><span>המפרשים בכתב רש״י</span></label>
<div class="acts"><button class="btn main">סגירה</button><a class="btn" href="#guide">מדריך לאתר</a></div></form>`;
  };
  document.body.append(d);
  let was;
  $('#who').onclick = () => { was = S.who; draw(); d.showModal(); };
  d.onchange = e => {
    const t = e.target;
    set(t.name === 'who' ? {who: t.value, book: null, asked: true} : {[t.name]: t.name === 'rashi' ? t.checked : +t.value});
    look();
    document.dispatchEvent(new Event('look'));
  };
  d.onclick = e => { if (e.target === d || e.target.closest('a')) d.close(); };
  d.onclose = () => { shell(now); if (S.who !== was) route(); };
}
export function look() {
  document.documentElement.style.setProperty('--k', S.size);
  document.body.classList.toggle('rashi', S.rashi);
}

look();
addEventListener('hashchange', e => { hush(); leave(); route(e); });
// In a row that scrolls sideways, what the keyboard has come to is shown whole.
addEventListener('focusin', e => { if (e.target.matches(':focus-visible') && e.target.closest('.chips,.books')) e.target.scrollIntoView({block: 'nearest', inline: 'nearest'}); });
document.addEventListener('who', () => { shell(now); });
// The text is measured and scrolled to, so the fonts come first, unless they are slow.
const fonts = Promise.all(['500 20px "Frank Ruhl Libre"', '400 20px "Frank Ruhl Libre"', '700 20px "Frank Ruhl Libre"', '900 20px "Frank Ruhl Libre"', '400 20px "David Libre"', '400 17px Assistant', '600 17px Assistant'].map(f => document.fonts.load(f, 'א').catch(() => {})));
// What the address asks for is fetched side by side with the list of simanim, not after it. A failure is told of by route().
const r = parse();
VIEWS[r.tab || r.v]().catch(() => {});
if (r.n) (r.tab === 'sa' ? ['sa', 'biur'] : r.tab === 'tur' || S.vol === 'tur' ? ['tur'] : ['sa', 'mb', 'kh']).forEach(b => rec(b, r.n).catch(() => {}));
try {
  await Promise.all([loadIndex(), Promise.race([fonts, new Promise(r => setTimeout(r, 1500))])]);
  picker(); settings();
  await route();
  connect();
} catch (e) { console.error(e); say('הספר לא נטען. בדקו את החיבור ורעננו את הדף.'); }
