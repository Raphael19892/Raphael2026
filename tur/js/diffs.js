// Where the two customs part: a list by topic, the rulings of our own time, a map of the whole book, and a quiz.
import {$, $$, IX, POSKIM, clean, copyDiff, diff, esc, getJ, hebG, info, ruling} from './core.js';
import {mine} from './mine.js';

const TABS = [['', 'הבדלים'], ['now', 'פוסקי זמננו'], ['map', 'מפה'], ['quiz', 'חידון']];
let topic = '', words = '', by = '';
export async function diffs(el, a = []) {
  const tab = TABS.some(t => t[0] === a[0]) ? a[0] : '';
  const f = {'': list, now, map, quiz}[tab], draw = await f.load();
  if (!el.isConnected) return;
  el.innerHTML = `<div class="wrap1 plain${tab === 'map' ? ' broad' : ''}"><h1>ספרדים ואשכנזים</h1><nav class="seg" aria-label="איך להציג את ההבדלים">${TABS.map(([k, t]) => `<a href="#diffs${k && '-' + k}"${k === tab ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav><div class="body"></div></div>`;
  draw($('.body', el));
}

// A list by topic, narrowed by topic and by words. card: how one is shown; text: what is searched in it; books: buttons for whose it is.
const listing = ({file, lead, card, text, none, more, books}) => ({load: async () => {
  const D = await getJ(file);
  return el => {
    const T = [...new Set(D.map(d => info(d[0]).topic))];
    if (!T.includes(topic)) topic = '';
    el.innerHTML = `<p class="lead">${lead(D)}</p>${books ? `<div class="chips" role="group" aria-label="של מי">${[['', 'הכול'], ...Object.entries(POSKIM).map(([k, [name, side]]) => [k, `<i class="side" data-side="${side}"></i>${name}`])].map(([k, t]) => `<button data-who="${k}" aria-pressed="${k === by}">${t} <span>${k ? D.filter(d => d[2] === k).length : D.length}</span></button>`).join('')}</div>` : ''}
<div class="filt"><label>נושא<select><option value="">כל הנושאים</option>${T.map(t => `<option${t === topic ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label><label>מילה<input type="search" autocomplete="off" value="${esc(words)}"></label></div><div class="all" aria-live="polite"></div>`;
    const out = $('.all', el), sel = $('select', el), box = $('input', el);
    let most;
    const draw = () => {
      const w = clean(words).split(/\s+/).filter(Boolean), L = D.filter(d => (!topic || info(d[0]).topic === topic) && (!books || !by || d[2] === by) && w.every(x => clean(text(d) + ' ' + info(d[0]).title).includes(x)));
      let last = '';
      out.innerHTML = L.slice(0, most).map(d => (info(d[0]).topic !== last ? `<h2>${esc(last = info(d[0]).topic)}</h2>` : '') + card(d)).join('')
        + (L.length > most ? `<button class="btn">${more} (${L.length - most})</button>` : L.length ? '' : `<p>${none} נסו מילה אחרת או נושא אחר.</p>`);
      const b = $('.btn', out);
      if (b) b.onclick = () => { const i = most; most += 40; draw(); $$('h3 .to', out)[i]?.focus(); };
    };
    out.onclick = e => { const b = e.target.closest('.cp'); if (b) copyDiff(b); };
    const fresh = () => { most = 40; draw(); };
    sel.onchange = () => { topic = sel.value; fresh(); };
    box.oninput = () => { words = box.value.trim(); fresh(); };
    if (books) $('.chips', el).onclick = e => { const b = e.target.closest('[data-who]'); if (!b) return; by = b.dataset.who; $$('.chips button', el).forEach(x => x.setAttribute('aria-pressed', x === b)); fresh(); };
    fresh();
  };
}});
const list = listing({file: 'data/diffs.json', card: d => diff(d, true), text: d => d.slice(2).join(' '), more: 'עוד הבדלים', none: 'אין הבדל כזה ברשימה.',
  lead: D => `${D.length} מקומות שבהם הרמ״א נוהג אחרת מן המחבר. בכל אחד מהם יש קישור למקור.`});
const now = listing({file: 'data/now.json', card: d => ruling(d), text: d => `${POSKIM[d[2]][0]} ${d[3]} ${d[4]}`, more: 'עוד פסקים', none: 'אין פסק כזה ברשימה.', books: true,
  lead: D => `${D.length} שאלות של היום, מפיצה וקפה נמס ועד טיסה ומדיח כלים. הניסוח שלנו, ובכל תשובה קישור לדף שעליו היא מבוססת. למעשה שואלים רב, ובענייני בריאות גם רופא.`});

const map = {load: async () => {
  const C = await getJ('data/cloth.json');
  return el => {
    const G = [];
    IX.forEach((x, i) => { if (G.at(-1)?.t !== x.topic) G.push({t: x.topic, a: []}); G.at(-1).a.push(C[i]); });
    G.forEach(g => { g.p = Math.round(g.a.reduce((s, c) => s + c[2] * c[3], 0) / g.a.reduce((s, c) => s + c[3], 0)); g.d = g.a.filter(c => mine(c[0]).done).length; });
    const all = Math.round(C.reduce((s, c) => s + c[2] * c[3], 0) / C.reduce((s, c) => s + c[3], 0)), wide = innerWidth >= 900;
    let by = 'book';
    el.innerHTML = `<p class="lead">כמה מכל סימן כתב הרמ״א. בכל הספר ${all}% מן האותיות הן שלו.</p>
<p class="key"><span><i class="side" data-side="s"></i>המחבר</span><span><i class="side" data-side="a"></i>הרמ״א</span><span><svg class="icon" aria-hidden="true"><use href="#i-done"/></svg>סימן שלמדתם</span></p>
<div class="chips" role="group" aria-label="סדר"><button data-by="book" aria-pressed="true">לפי סדר הספר</button><button data-by="most" aria-pressed="false">מהרבה רמ״א למעט</button></div><div class="map"></div><p id="tip" hidden></p>`;
    const box = $('.map', el), tip = $('#tip', el);
    const draw = () => {
      const L = by === 'book' ? G : [...G].sort((a, b) => b.p - a.p);
      box.innerHTML = L.map(g => `<details class="tp"${wide ? ' open' : ''}><summary><b>${esc(g.t)}</b><span class="bar" style="--p:${g.p}%"></span><span class="pc">${g.p}%</span>${g.d ? `<span class="dn">למדתם ${g.d} מתוך ${g.a.length}</span>` : ''}</summary><div class="cells">${g.a.map(([n, , p]) => `<a href="#${n}" data-n="${n}" data-p="${p}" style="--p:${p}%" aria-label="סימן ${hebG(n)}, ${esc(info(n).title)}, ${p}% הרמ״א${mine(n).done ? ', נלמד' : ''}"><i>${mine(n).done ? '<svg class="icon" aria-hidden="true"><use href="#i-done"/></svg>' : ''}</i>${hebG(n)}</a>`).join('')}</div></details>`).join('');
    };
    draw();
    $('.chips', el).onclick = e => { const b = e.target.closest('[data-by]'); if (!b) return; by = b.dataset.by; $$('.chips button', el).forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); };
    const show = e => {
      const c = e.target.closest?.('[data-n]');
      tip.hidden = !c;
      if (!c) return;
      tip.innerHTML = `<b>סימן ${hebG(+c.dataset.n)}</b> ${esc(info(+c.dataset.n).title || info(+c.dataset.n).topic)}<br>הרמ״א ${c.dataset.p}%, המחבר ${100 - c.dataset.p}%`;
      const r = c.getBoundingClientRect(), w = tip.offsetWidth;
      tip.style.left = Math.min(innerWidth - w - 8, Math.max(8, r.left + r.width / 2 - w / 2)) + 'px';
      tip.style.top = (r.top > tip.offsetHeight + 70 ? r.top - tip.offsetHeight - 8 : r.bottom + 8) + 'px';
    };
    if (matchMedia('(hover:hover)').matches) { box.onpointerover = show; box.onpointerleave = () => { tip.hidden = true; }; }
    box.addEventListener('focusin', show); box.addEventListener('focusout', () => { tip.hidden = true; });
  };
}};

const ROUND = 7;
const quiz = {load: async () => {
  const D = (await getJ('data/daily.json')).filter(d => d.m.length < 260 && d.r.length < 260);
  return el => {
    let set, i, ok;
    const deal = () => { set = [...D].sort(() => Math.random() - .5).slice(0, ROUND); i = ok = 0; ask(); };
    const ask = () => {
      const d = set[i], flip = Math.random() < .5, two = flip ? [d.r, d.m] : [d.m, d.r];
      el.innerHTML = `<p class="lead">שני פסקים על אותה שאלה. מי מהם של המחבר, רבי יוסף קארו?</p><p class="soft">שאלה ${i + 1} מתוך ${set.length}</p><h2 tabindex="-1">${esc(d.q)}</h2><div class="pair">${two.map((t, j) => `<button data-s="${(j === 1) === flip ? 's' : 'a'}"><q>${esc(t)}</q></button>`).join('')}</div><div class="after" aria-live="polite"></div>`;
      const after = $('.after', el);
      $('.pair', el).onclick = e => {
        const b = e.target.closest('button');
        if (!b || $('.pair', el).matches('.done')) return;
        const right = b.dataset.s === 's';
        ok += right;
        $('.pair', el).classList.add('done');
        $$('.pair button', el).forEach(x => { x.insertAdjacentHTML('afterbegin', `<b>${x.dataset.s === 's' ? 'המחבר, ספרדים' : 'הרמ״א, אשכנזים'}</b>`); x.disabled = true; });
        after.innerHTML = `<p><strong>${right ? 'נכון.' : 'לא הפעם.'}</strong> ${esc(d.now)}</p><div class="acts"><button class="btn main">${i + 1 < set.length ? 'לשאלה הבאה' : 'לתוצאה'}</button><a class="btn" href="#${d.n}-${d.s}">לסימן ${hebG(d.n)}</a></div>`;
        const next = $('.btn.main', after);
        next.onclick = () => { if (++i < set.length) { ask(); $('h2', el).focus(); } else end(); };
        next.focus();
      };
    };
    const end = () => {
      el.innerHTML = `<h2 tabindex="-1">${ok} מתוך ${set.length}</h2><p class="lead">${ok === set.length ? 'כל התשובות נכונות.' : ok > set.length / 2 ? 'רוב התשובות נכונות.' : 'שווה עוד סיבוב.'}</p><div class="acts"><button class="btn main">סיבוב חדש</button><a class="btn" href="#diffs">לרשימת ההבדלים</a></div>`;
      $('.btn.main', el).onclick = () => { deal(); $('h2', el).focus(); };
      $('h2', el).focus();
    };
    deal();
  };
}};
