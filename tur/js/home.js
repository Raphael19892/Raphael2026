// The first page: one real difference a day, what to learn next, the season, the week's Ben Ish Chai.
import {$, IX, S, copy, esc, getJ, hebG, icon, info, names, place, set} from './core.js';
import {all, learned, mine, today, watch} from './mine.js';
import {hebText, hebYear, portion, season} from './luach.js';

export async function home(el) {
  const [daily, modern, week] = await Promise.all([getJ('data/daily.json').catch(() => []), getJ('data/now.json').catch(() => []), portion().catch(() => null)]);
  if (!el.isConnected) return;
  const sea = season(), d = question(daily, sea);
  el.className = 'home';
  el.innerHTML = `${d ? hero(d) : ''}<div class="wrap1 cols">
<section class="who"${S.asked ? ' hidden' : ''} aria-labelledby="who-h"><h2 id="who-h">איך נוהגים אצלכם?</h2><p>לפי זה ייפתח כל סימן: המחבר או הרמ״א תחילה, ולידו כף החיים או המשנה ברורה. אפשר לשנות בכל רגע, למעלה.</p>
<div class="acts"><button class="btn" data-who="s"><i class="side" data-side="s"></i>ספרדים</button><button class="btn" data-who="a"><i class="side" data-side="a"></i>אשכנזים</button><button class="btn" data-who="b"><i class="side"></i>שניהם</button></div></section>
<section id="next"></section>
${modern.length ? `<section id="modern"><h2>שאלות של היום</h2><p>מה פוסקים פוסקי ספרד ופוסקי אשכנז, בקצרה ועם מקור.</p><ul class="links">${asked(modern, sea).map(([x, i]) => `<li><a href="#${x[0]}-now-${i}"><b>${hebG(x[0])}</b><span>${esc(x[2])}<small>${names(x[3].split(' '))}</small></span></a></li>`).join('')}</ul><div class="acts"><a class="btn" href="#diffs-now">כל ${modern.length} ההלכות</a></div></section>` : ''}
${sea ? `<section><h2>${esc(sea.what)}</h2><p>היום ${esc(hebText())}. ${sea.a === sea.b ? `סימן ${hebG(sea.a)}` : `סימנים ${hebG(sea.a)} עד ${hebG(sea.b)}`} הם מעניין הזמן.</p><ul class="links">${IX.slice(sea.a - 1, Math.min(sea.b, sea.a + 3)).map(row).join('')}</ul>${sea.b > sea.a + 3 ? `<details class="open"><summary>עוד ${sea.b - sea.a - 3} סימנים</summary><ul class="links">${IX.slice(sea.a + 3, sea.b).map(row).join('')}</ul></details>` : ''}</section>` : ''}
${week ? `<section><h2>בן איש חי, פרשת ${esc(week.name)}</h2><p>ההלכות שלימד רבי יוסף חיים בבגדאד בשבת הזאת.</p><ul class="links">${week.units.map(x => `<li><a href="#bic-${x.u}"><b>${x.y === 1 ? 'שנה ראשונה' : 'שנה שנייה'}</b><span>${esc(x.t.join(', ') || `${x.c} הלכות`)}</span></a></li>`).join('')}</ul></section>` : ''}
<section id="kept"></section></div>
<footer class="wrap1"><a href="#guide">מדריך לאתר</a><a href="#about">על האתר, המקורות והרישיונות</a></footer>`;
  const own = () => { next($('#next', el)); kept($('#kept', el)); };
  watch(own);
  own();
  const cp = $('#share', el);
  if (cp) cp.onclick = () => copy(`${d.q}\n\nהמחבר: ${d.m}\n\nהרמ״א: ${d.r}\n\n${d.now}\n${place(d.n, d.s)}`);
  $('.who', el).onclick = e => {
    const b = e.target.closest('[data-who]');
    if (!b) return;
    set({who: b.dataset.who, asked: true, book: null});
    document.dispatchEvent(new Event('who'));
    $('.who', el).innerHTML = `<h2 id="who-h" tabindex="-1">${{s: 'ספרדים', a: 'אשכנזים', b: 'שני המנהגים'}[S.who]}</h2><p>נשמר. <a href="#${S.last || 1}">פתחו את סימן ${hebG(S.last || 1)}</a> כדי לראות איך זה נראה.</p>`;
    $('#who-h', el).focus();
  };
}
const dayNo = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
// Four halachot a day on which a posek of our own time speaks, two of them of the season when it has any -> [[row, its place in the siman], ...]
function asked(D, sea) {
  const at = {}, day = dayNo(), all = D.map(x => [x, at[x[0]] = (at[x[0]] || 0) + 1]).filter(([x]) => /yy|ci|im/.test(x[3])), now = sea ? all.filter(([x]) => x[0] >= sea.a && x[0] <= sea.b) : [], rest = all.filter(x => !now.includes(x));
  const turn = (L, c) => [...Array(Math.min(c, L.length))].map((_, k) => L[(day * c + k) * 7919 % L.length]);
  return [...turn(now, 2), ...turn(rest, now.length > 1 ? 2 : 4 - now.length)];
}
// The question of the day: one with enough to read on both sides, of the season when it has a few of its own.
function question(D, sea) {
  const day = dayNo();
  const full = D.filter(d => d.m.length > 29 && d.r.length > 29 && d.q.length < 63), now = sea ? full.filter(d => d.n >= sea.a && d.n <= sea.b) : [];
  const L = now.length > 2 && day % 2 ? now : full;
  return L[(now.length > 2 ? day >> 1 : day) % (L.length || 1)];
}
const row = x => `<li><a href="#${x.n}"><b>${hebG(x.n)}</b><span>${esc(x.title || x.topic)}</span></a></li>`;

function hero(d) {
  return `<section class="hero" aria-labelledby="hero-h"><div class="board"><h1 id="hero-h">${esc(d.q)}</h1>
<blockquote class="mech"><p>${esc(d.m)}</p><footer>רבי יוסף קארו, <span>שולחן ערוך, צפת</span></footer></blockquote></div>
<div class="drape"><blockquote><p>${esc(d.r)}</p><footer>רבי משה איסרליש, <span>המפה, קרקוב</span></footer></blockquote></div>
<div class="now"><p>${esc(d.now)}</p><div class="acts"><a class="btn main" href="#${d.n}-${d.s}">לסימן ${hebG(d.n)}, סעיף ${hebG(d.s)}</a><a class="btn" href="#diffs">עוד הבדלים</a><button class="btn" id="share">${icon('share')}להעתיק לשיתוף</button></div></div></section>`;
}
function next(el) {
  const done = learned(), n = S.last || 1, after = done.length ? IX.find(x => x.n >= Math.max(...done.map(d => d.n)) && !mine(x.n).done) : null;
  el.innerHTML = `<h2>${done.length || S.last ? 'להמשיך ללמוד' : 'להתחיל ללמוד'}</h2><ul class="links">${row(info(n))}${after && after.n !== n ? row(after) : ''}</ul>
<p class="prog"><i style="inline-size:${done.length / 6.97}%"></i></p><p class="soft">${done.length ? pace(done) : 'בסוף כל סימן אפשר לסמן שלמדתם אותו, והספירה תופיע כאן.'}</p><div class="acts"><a class="btn" href="#guide">מדריך קצר לאתר</a></div>`;
}
// How many simanim are learned, days in a row, and where this pace leads.
function pace(done) {
  const DAY = 864e5, now = Date.parse(today()), days = {};
  done.forEach(x => { days[x.done] = (days[x.done] || 0) + 1; });
  const has = t => days[new Date(t).toISOString().slice(0, 10)];
  let row = 0, t = has(now) ? now : now - DAY;
  while (has(t)) { row++; t -= DAY; }
  const first = Math.min(...done.map(x => Date.parse(x.done)).filter(Boolean)), span = Math.min(30, Math.round((now - first) / DAY) + 1);
  const late = done.filter(x => now - Date.parse(x.done) < span * DAY).length, left = IX.length - done.length;
  const end = span > 6 && late > 2 && left ? new Date(now + left * span / late * DAY) : null;
  return `למדתם ${done.length === 1 ? 'סימן אחד' : done.length + ' סימנים'} מתוך ${IX.length}.${row > 1 ? ` ${row} ימים ברצף.` : ''}${!left ? ' סיימתם את כל אורח חיים!' : end && left * span / late < 7300 ? ` בקצב הזה תסיימו ב${hebYear(end)}.` : ''}`;
}
function kept(el) {
  const list = all().filter(x => x.star || x.note).sort((a, b) => a.n - b.n);
  el.innerHTML = list.length ? `<h2>סימניות והערות</h2><ul class="links">${list.map(x => `<li><a href="#${x.n}"><b>${hebG(x.n)}</b><span>${esc(info(x.n).title || info(x.n).topic)}${x.note ? `<small>${esc(x.note)}</small>` : ''}</span></a></li>`).join('')}</ul>` : '';
}
