// The Tur with Beit Yosef, Bach and Darkhei Moshe, as running text.
import {$, decade, esc, getJ, rec, txt} from './core.js';
import {foot, head} from './siman.js';

const RICH = [2, 9, 113]; // simanim whose Tur has a long explanation, data/b<k>.json
export async function tur(el, n, {book = '', i = 0} = {}) {
  const [d, b] = await Promise.all([rec('tur', n), RICH.includes(n) ? getJ(`data/b${decade(n)}.json`).then(a => a.find(x => x.n === n)).catch(() => null) : null]);
  if (!el.isConnected || el.dataset.job !== String(n)) return;
  const p = (a, c) => a.map(x => `<p class="${c}">${x.map(([t, bold]) => bold ? `<b>${txt(t)}</b>` : txt(t)).join('')}</p>`).join('');
  const qa = a => a.map(([h, t]) => `<h3>${esc(h)}</h3><p>${esc(t)}</p>`).join('');
  const parts = [['טור', d.tur, 'big', 'tur'], ['בית יוסף', d.by, 'com', 'by'], ['בית חדש', d.bach, 'com', 'bach'], ['דרכי משה ומפרשים נוספים', d.ex, 'com']].filter(x => x[1].length);
  el.className = '';
  el.innerHTML = `<article class="wrap1">${head(n, 'tur')}
${b ? `<details class="biur"><summary>ביאור לטור ולמפרשיו</summary><p class="sum">${esc(b.nose)}</p>${qa(b.parts)}<h2>מה מוסיפים המפרשים</h2>${qa(b.mah)}<h2>לסיכום</h2><p>${esc(b.sum)}</p><p class="fine">הביאור נכתב בידי בינה מלאכותית (Claude) מתוך הטור ומפרשיו. הוא עזר ללימוד ואינו פסק הלכה.</p></details>` : ''}
${parts.length > 2 ? `<nav class="jump" aria-label="מעבר מהיר">${parts.map(([h], i) => `<button class="btn" data-j="${i}">${h}</button>`).join('')}</nav>` : ''}
<div class="tr">${parts.map(([h, x, c, k], j) => `<h2 id="p-${j}" tabindex="-1">${h}</h2><div${k ? ` id="t-${k}"` : ''}>${p(x, c)}</div>`).join('')}</div>
<p class="src">הטקסט מתוך <a href="https://he.wikisource.org/wiki/${encodeURIComponent('טור_אורח_חיים_' + d.h)}">ויקיטקסט</a>, ברישיון <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.he">CC BY-SA 4.0</a>.</p>${foot(n)}</article>`;
  el.onclick = e => { const j = e.target.closest('[data-j]'); if (j) { const h = $('#p-' + j.dataset.j, el); h.scrollIntoView(); h.focus({preventScroll: true}); } };
  const at = i && $('#t-' + book, el)?.children[i - 1];
  if (at) { at.classList.add('on'); at.scrollIntoView(); } else scrollTo(0, 0);
}
