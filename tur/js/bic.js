// Ben Ish Chai as he taught it: by the portion of the week.
import {$, esc, getJ, hebG, paras} from './core.js';
import {YEAR} from './siman.js';

export async function bic(el, a) {
  const ix = await getJ('data/bi/index.json');
  const u = +a[0];
  if (!(u >= 0 && a.length && ix[u])) {
    el.innerHTML = `<article class="wrap1 plain"><h1>בן איש חי</h1><p class="lead">רבי יוסף חיים מבגדאד לימד הלכה בכל שבת לפי פרשת השבוע, במשך שנתיים.</p>${[1, 2].map(y => `<h2>${YEAR[y]}</h2><ul class="links">${ix.map((x, i) => x.y === y ? `<li><a href="#bic-${i}"><b>${esc(x.p)}</b>${x.t[0] ? `<span>${esc(x.t.join(', '))}</span>` : ''}</a></li>` : '').join('')}</ul>`).join('')}</article>`;
    return;
  }
  const [file, map] = await Promise.all([getJ(`data/bi/${u / 5 | 0}.json`), getJ('data/bi/map.json')]), x = file[u % 5];
  // simanim that each passage belongs to
  const at = {};
  for (const n in map) map[n].forEach(([v, l, s]) => { if (v === u) (at[l] ??= []).push([+n, s]); });
  el.innerHTML = `<article class="wrap1 plain"><h1>${esc(x.p)}</h1><p class="lead">בן איש חי, ${YEAR[x.y]}${x.t[0] ? '. ' + esc(x.t.join(', ')) : ''}</p>
${x.i.length ? `<details class="open"><summary>דרוש לפרשה</summary><div class="note">${x.i.map(paras).join('')}</div></details>` : ''}
${x.s.map((p, i) => p.length ? `<section class="item" id="l-${i + 1}"><h2>${hebG(i + 1)}</h2><div class="note">${p.map(paras).join('')}</div>${at[i + 1] ? `<p class="soft">בשולחן ערוך: ${at[i + 1].map(([n, s]) => `<a href="#${n}${s ? '-' + s : '-sa'}">סימן ${hebG(n)}${s ? ' סעיף ' + hebG(s) : ''}</a>`).join(', ')}</p>` : ''}</section>` : '').join('')}
<nav class="nav" aria-label="פרשות סמוכות">${u ? `<a class="btn" href="#bic-${u - 1}">${esc(ix[u - 1].p)}</a>` : ''}<a class="btn" href="#bic">כל הפרשות</a>${ix[u + 1] ? `<a class="btn" href="#bic-${u + 1}">${esc(ix[u + 1].p)}</a>` : ''}</nav></article>`;
  const t = a[1] && $('#l-' + (+a[1]), el);
  if (t) { t.classList.add('on'); requestAnimationFrame(() => t.scrollIntoView()); }
}
