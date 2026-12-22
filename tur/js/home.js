// The first page: one real difference a day, what to learn next, the season, the week's Ben Ish Chai.
import {$, IX, S, esc, getJ, hebG, info, set} from './core.js';
import {all, learned, mine} from './mine.js';
import {hebText, portion, season} from './luach.js';

export async function home(el) {
  const [daily, week] = await Promise.all([getJ('data/daily.json').catch(() => []), portion().catch(() => null)]);
  if (!el.isConnected) return;
  const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5), d = daily[day % (daily.length || 1)], sea = season();
  el.className = 'home';
  el.innerHTML = `${d ? hero(d) : ''}<div class="wrap1 cols">
<section class="who"${S.asked ? ' hidden' : ''} aria-labelledby="who-h"><h2 id="who-h">איך נוהגים אצלכם?</h2><p>לפי זה ייפתח כל סימן: המחבר או הרמ״א תחילה, ולידו כף החיים או המשנה ברורה. אפשר לשנות בכל רגע, למעלה.</p>
<div class="acts"><button class="btn" data-who="s"><i class="side" data-side="s"></i>ספרדים</button><button class="btn" data-who="a"><i class="side" data-side="a"></i>אשכנזים</button><button class="btn" data-who="b"><i class="side"></i>שניהם</button></div></section>
<section id="next"></section>
${sea ? `<section><h2>${esc(sea.what)}</h2><p>היום ${esc(hebText())}. ${sea.a === sea.b ? `סימן ${hebG(sea.a)}` : `סימנים ${hebG(sea.a)} עד ${hebG(sea.b)}`} הם מעניין הזמן.</p><ul class="links">${IX.slice(sea.a - 1, Math.min(sea.b, sea.a + 3)).map(row).join('')}</ul>${sea.b > sea.a + 3 ? `<details class="open"><summary>עוד ${sea.b - sea.a - 3} סימנים</summary><ul class="links">${IX.slice(sea.a + 3, sea.b).map(row).join('')}</ul></details>` : ''}</section>` : ''}
${week ? `<section><h2>בן איש חי, פרשת ${esc(week.name)}</h2><p>ההלכות שלימד רבי יוסף חיים בבגדאד בשבת הזאת.</p><ul class="links">${week.units.map(x => `<li><a href="#bic-${x.u}"><b>${x.y === 1 ? 'שנה ראשונה' : 'שנה שנייה'}</b><span>${esc(x.t.join(', ') || `${x.c} הלכות`)}</span></a></li>`).join('')}</ul></section>` : ''}
<section id="kept"></section></div>
<footer class="wrap1"><a href="#about">על האתר, המקורות והרישיונות</a></footer>`;
  const own = () => { if (el.isConnected) { next($('#next', el)); kept($('#kept', el)); } else document.removeEventListener('mine', own); };
  document.addEventListener('mine', own);
  own();
  $('.who', el).onclick = e => {
    const b = e.target.closest('[data-who]');
    if (!b) return;
    set({who: b.dataset.who, asked: true, book: null});
    document.dispatchEvent(new Event('who'));
    $('.who', el).innerHTML = `<h2 id="who-h" tabindex="-1">${{s: 'ספרדים', a: 'אשכנזים', b: 'שני המנהגים'}[S.who]}</h2><p>נשמר. <a href="#${S.last || 1}">פתחו את סימן ${hebG(S.last || 1)}</a> כדי לראות איך זה נראה.</p>`;
    $('#who-h', el).focus();
  };
}
const row = x => `<li><a href="#${x.n}"><b>${hebG(x.n)}</b><span>${esc(x.title || x.topic)}</span></a></li>`;

function hero(d) {
  return `<section class="hero" aria-labelledby="hero-h"><div class="board"><h1 id="hero-h">${esc(d.q)}</h1>
<blockquote class="mech"><p>${esc(d.m)}</p><footer>רבי יוסף קארו, <span>שולחן ערוך, צפת</span></footer></blockquote></div>
<div class="drape"><blockquote><p>${esc(d.r)}</p><footer>רבי משה איסרליש, <span>המפה, קרקוב</span></footer></blockquote></div>
<div class="now"><p>${esc(d.now)}</p><a class="btn main" href="#${d.n}-${d.s}">לסימן ${hebG(d.n)}, סעיף ${hebG(d.s)}</a><a class="btn" href="#diffs">עוד הבדלים</a></div></section>`;
}
function next(el) {
  const done = learned(), n = S.last || 1, after = done.length ? IX.find(x => x.n >= Math.max(...done.map(d => d.n)) && !mine(x.n).done) : null;
  el.innerHTML = `<h2>${done.length || S.last ? 'להמשיך ללמוד' : 'להתחיל ללמוד'}</h2><ul class="links">${row(info(n))}${after && after.n !== n ? row(after) : ''}</ul>
<p class="prog"><i style="inline-size:${done.length / 6.97}%"></i></p><p class="soft">${done.length ? `למדתם ${done.length} מתוך 697 סימנים.` : 'בסוף כל סימן אפשר לסמן שלמדתם אותו, והספירה תופיע כאן.'}</p>`;
}
function kept(el) {
  const list = all().filter(x => x.star || x.note).sort((a, b) => a.n - b.n);
  el.innerHTML = list.length ? `<h2>סימניות והערות</h2><ul class="links">${list.map(x => `<li><a href="#${x.n}"><b>${hebG(x.n)}</b><span>${esc(info(x.n).title || info(x.n).topic)}${x.note ? `<small>${esc(x.note)}</small>` : ''}</span></a></li>`).join('')}</ul>` : '';
}
