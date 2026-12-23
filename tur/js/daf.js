// The printed page. Two volumes: the Tur between Beit Yosef and Bach, and the Shulchan Arukh between Mishnah Berurah
// (Ashkenaz) and Kaf HaChaim (Sepharad). The text is set here line by line: centre, two sides, notes at the foot.
import {$, $$, IX, S, decade, esc, getJ, heb, hebG, info, rec, say, set} from './core.js';
import {foot, head} from './siman.js';

const W = 1000, H = 1414, M = 44, TOP = 88, BOT = 1378, GAP = 15, INNER = W - 2 * M, BIG = 58;
const SZ = {tur: {f: 22.5, lh: 28}, com: {f: 16, lh: 19.6}, ex: {f: 14, lh: 17.4}};
const VOL = {
  tur: {name: 'טור', book: 'טור אורח חיים', by: 'בית יוסף', bach: 'בית חדש', ex: ''},
  sa: {name: 'שולחן ערוך', book: 'שולחן ערוך אורח חיים', by: 'משנה ברורה', bach: 'כף החיים', ex: 'ביאור הלכה'},
};
const cx = document.createElement('canvas').getContext('2d');
const FR = '"Frank Ruhl Libre"';
// Styles of a run: 0 plain, 1 bold, 2 the Rema, 3 a note letter.
function font(k, st, sz) {
  if (st === 2) return `400 ${sz * .92}px "David Libre"`;
  if (st === 3) return `600 ${sz * .56}px Assistant`;
  return `${st ? 700 : k === 'tur' ? 500 : 400} ${sz}px ${k === 'tur' || st || !S.rashi ? FR : '"Noto Rashi Hebrew"'}`;
}
const TAG = ['', '<b>', '<em>', '<small>'], END = ['', '</b>', '</em>', '</small>'];

let D, TK, inRashi;
// Measured words of a whole text, run on without paragraph breaks as in print.
// The centre opens with the siman heading and a large opening word.
function toks(paras, k) {
  const out = [], sz = SZ[k].f;
  paras.forEach(p => {
    let glue = false;
    p.forEach(([t, b]) => {
      const st = +b || 0;
      cx.font = font(k, st, sz);
      t.split(/(\s+)/).forEach(w => {
        if (!w) return;
        if (/^\s+$/.test(w)) { glue = false; return; }
        const m = {w, b: st, x: cx.measureText(w).width};
        if (glue) { const l = out[out.length - 1]; (l.parts ??= [{...l}]).push(m); l.x += m.x; } else out.push(m);
        glue = true;
      });
    });
  });
  if (out.length) out[out.length - 1].end = true;
  cx.font = font(k, 0, sz); out.sp = cx.measureText(' ').width;
  if (k === 'tur' && out[0]) {
    // a heading or a leading bracketed note stays small, on its own line, before the opening word
    let k0 = D.lead || 0;
    if (k0) out[k0 - 1].end = true;
    else if (out[0].w[0] === '[') { const e = out.findIndex(t => (t.parts || [t]).some(p => p.w.includes(']'))); if (e >= 0 && e < out.length - 1) { out[e].end = true; k0 = e + 1; } }
    const o = out[k0], ps = o.parts || [o], main = ps.filter(p => p.b !== 3);
    o.big = main.map(p => p.w).join('');
    cx.font = `900 ${BIG}px ${FR}`; o.x = cx.measureText(o.big).width;
    // the letter of a note on the opening word stands beside it, before the next word
    const mark = ps.filter(p => p.b === 3), nx = out[k0 + 1];
    if (mark.length) {
      const x = mark.reduce((a, p) => a + p.x, 0);
      if (nx && !o.end) { nx.parts = [...mark, ...(nx.parts || [{...nx}])]; nx.x += x; } else { out.splice(k0 + 1, 0, {...mark[0], x, parts: mark, end: o.end}); o.end = false; }
    }
    out.unshift({w: 'סימן ' + D.h, head: D.n, x: 0});
  }
  return out;
}
function line(T, i, w) {
  let x = 0, n = 0;
  while (i + n < T.length) { const t = T[i + n], a = t.x + (n ? T.sp * .8 : 0); if (n && x + a > w) break; x += a; n++; if (t.end) break; }
  return n;
}
// Lay a stream into a shape: at(y) returns {l, r} (distance from the right edge) for the line there.
function flow(T, i, k, y, max, at, out) {
  const s = SZ[k]; let drop = 0, dy = 0;
  while (i < T.length) {
    const t = T[i];
    if (t.head) { const {l, r, sh} = at(y); out?.push({k, T, i, n: 1, y, l, sh, w: r - l, lh: 32}); i++; y += 32; continue; }
    if (t.big) { const {l, r, sh} = at(y), fit = t.x < (r - l) * .62; out?.push({k, T, i, n: 1, y, l, sh, w: fit ? t.x : r - l, lh: 2 * s.lh, mid: !fit}); i++; if (fit) { drop = t.x + 10; dy = y + 2 * s.lh - 1; } else y += 2 * s.lh; continue; }
    if (y + s.lh > max + .5) break;
    let {l, r, sh} = at(y); if (y < dy) l += drop;
    const n = line(T, i, r - l);
    out?.push({k, T, i, n, y, l, sh, w: r - l, lh: s.lh}); i += n; y += s.lh;
  }
  return {i, y: Math.max(y, dy)};
}
const area = (T, i, k) => { let a = 0; for (; i < T.length; i++) a += T[i].x + T.sp; return a * SZ[k].lh * 1.04; };
function shape(st, ratio, turB, max, out, top) {
  const has = st.tur < TK.tur.length, tw = has ? INNER * st.tw : 0, div = INNER * ratio;
  // the centre box shifts with the ratio so that the longer commentary gets the wider side
  const noBy = st.by >= TK.by.length, noBach = st.bach >= TK.bach.length, free = INNER - tw - 2 * GAP;
  let a = has ? free * Math.min(.61, Math.max(.39, ratio)) : 0, tl = a + GAP, tr = tl + tw;
  if (has && noBy && noBach) { tl = 0; tr = INNER; } else if (has && noBy) { tl = 0; tr = tw; } else if (has && noBach) { tl = INNER - tw; tr = INNER; a = tl - GAP; }
  const t = has ? flow(TK.tur, st.tur, 'tur', top, turB, () => ({l: tl, r: tr, sh: INNER - tr - tl}), out) : {i: st.tur, y: top};
  const under = has ? t.y + 5 : top, mini = noBach ? 'bach' : noBy || ratio < .5 ? 'by' : 'bach'; let endMini = 1e9;
  const lay = (k, free) => flow(TK[k], st[k], 'com', top, max, y => {
    const beside = y < under;
    if (k === 'by') return {l: 0, r: beside ? a : (free && y >= endMini ? INNER : div - GAP / 2)};
    return {l: beside ? tr + GAP : (free && y >= endMini ? 0 : div + GAP / 2), r: INNER};
  }, out);
  const m = lay(mini, false); if (m.i >= TK[mini].length) endMini = m.y + 4;
  const o = lay(mini === 'by' ? 'bach' : 'by', true), r = {tur: t.i, [mini]: m.i, [mini === 'by' ? 'bach' : 'by']: o.i};
  return {st: r, done: t.i >= TK.tur.length && r.by >= TK.by.length && r.bach >= TK.bach.length, bottom: Math.max(t.y, m.y, o.y)};
}
const EW = (INNER - GAP) / 2, EH = 30;
function exRows(i) { const o = []; flow(TK.ex, i, 'ex', 0, 1e9, () => ({l: 0, r: EW}), o); return o; }
// The band at the foot of the page: rows in two columns under a rule.
function band(rows, y, out) {
  const h = Math.ceil(rows.length / 2), lh = SZ.ex.lh;
  rows.forEach((o, j) => { o.y = y + EH / 2 + (j % h) * lh; o.l = j < h ? 0 : EW + GAP; out.push(o); });
  out.push({rule: y + 4});
}
// Set the simanim one after another; a new siman starts on the same page if there is room.
export function paginate(list) {
  const pages = []; let pg, y;
  const fresh = () => { pages.push(pg = {out: [], sim: [], by: false, bach: false}); y = TOP; };
  fresh();
  for (const x of list) {
    D = x; TK = {tur: toks(D.tur, 'tur'), by: toks(D.by, 'com'), bach: toks(D.bach, 'com'), ex: toks(D.ex, 'ex')};
    let st = {tur: 0, by: 0, bach: 0, tw: .4}, ex = exRows(0); const LH = SZ.ex.lh;
    if (y > TOP) { y += 12; if (BOT - y < 250) fresh(); }
    for (let guard = 0; guard < 300; guard++) {
      const A = {tur: area(TK.tur, st.tur, 'tur'), by: area(TK.by, st.by, 'com'), bach: area(TK.bach, st.bach, 'com')};
      const main = A.tur + A.by + A.bach, exH = ex.length ? Math.ceil(ex.length / 2) * LH + EH : 0, room = BOT - y, need = main / (INNER * .95) + exH, part = Math.min(1, room / (need || 1));
      const ratio = Math.min(.75, Math.max(.25, A.by / (A.by + A.bach || 1)));
      st.tw = Math.min(.7, Math.max(.4, A.tur / (main || 1) * 1.05));
      let best = null;
      if (need < room * 1.2 && exH < room - 80) for (let q = .2; q <= .8; q += .01) { const s = shape(st, q, BOT - exH, BOT - exH, null, y); if (s.done && (!best || s.bottom < best.s.bottom)) best = {q, s}; }
      if (!pg.sim.includes(D)) pg.sim.push(D);
      pg.by ||= st.by < TK.by.length; pg.bach ||= st.bach < TK.bach.length;
      if (best) { const s = shape(st, best.q, BOT - exH, BOT - exH, pg.out, y); if (exH) band(ex, s.bottom + 2, pg.out); y = s.bottom + exH; break; }
      const n = main ? Math.min(ex.length, 2 * Math.ceil(ex.length * part / 2), 2 * Math.floor(room * .6 / LH)) : Math.min(ex.length, 2 * Math.floor((room - EH) / LH)), h = n ? n / 2 * LH + EH : 0, max = BOT - Math.ceil(h);
      const s = shape(st, ratio, Math.min(max, y + Math.max(A.tur / (INNER * st.tw) * part, SZ.tur.lh * 5)), max, pg.out, y);
      if (n) band(ex.slice(0, n), s.done ? s.bottom + 2 : max, pg.out);
      ex = ex.slice(n);
      if (s.done && !ex.length) { y = (s.bottom + 2) + h; break; }
      st = {...s.st, tw: st.tw}; fresh();
    }
  }
  return pages;
}
// On every second page the sides swap, so that the first commentary stays at the spine.
function html(o, flip) {
  if (o.rule) return `<i style="right:${M}px;left:${M}px;top:${o.rule}px;height:1px"></i>`;
  const s = SZ[o.k], ws = o.T.slice(o.i, o.i + o.n), last = ws[ws.length - 1];
  if (flip && o.k === 'com') o = {...o, l: INNER - o.l - o.w};
  if (flip && o.k === 'tur') o = {...o, l: o.l + o.sh};
  if (ws[0].head) return `<div class="ln sh" id="s${ws[0].head}" style="right:${M + o.l}px;width:${o.w}px;top:${o.y + 2}px">${esc(ws[0].w)}</div>`;
  if (ws[0].big) return `<div class="ln tx ini" style="right:${M + o.l}px;top:${(o.y + (2 * s.lh - BIG) / 2 - 1).toFixed(1)}px;font-size:${BIG}px;${o.mid ? `width:${o.w}px;text-align:center` : ''}">${esc(ws[0].big)}</div>`;
  const x = ws.reduce((a, t) => a + t.x, 0), g = ws.length - 1;
  let sp = g ? (o.w - x) / g : 0; const loose = last.end && sp > o.T.sp * 1.6; if (loose) sp = o.T.sp;
  let h = '', b = 0;
  ws.forEach((t, j) => { if (j) h += ' '; (t.parts || [t]).forEach(p => { if (p.b !== b) { h += END[b] + TAG[p.b]; b = p.b; } h += esc(p.w); }); });
  h += END[b];
  return `<div class="ln ${o.k === 'tur' ? 'tx' : 'com'}" data-w="${loose || !g ? '' : o.w}" style="right:${M + o.l}px;top:${(o.y + (s.lh - s.f) / 2).toFixed(1)}px;font-size:${s.f}px;word-spacing:${(sp - o.T.sp).toFixed(2)}px">${h}</div>`;
}

// The Shulchan Arukh's siman in the form the setter takes. Its side notes carry the letters printed in the text.
async function shulchan(n) {
  const [sa, mb, kh, bh] = await Promise.all(['sa', 'mb', 'kh', 'bh'].map(b => rec(b, n)));
  const runs = (t, st) => t.split(/\{(\d+)\}/).map((p, i) => i % 2 ? [`(${heb(+p)})`, 3] : [p, st]).filter(r => r[0]);
  const title = sa.t || info(n).title, lead = title ? title.split(/\s+/).length : 0;
  const tur = [...(title ? [[[title + ':', 1]]] : []), ...sa.s.map((s, i) => [...(i ? [[heb(i + 1) + ' ', 1]] : []), ...s.flatMap(([k, t]) => [...runs(t, k === 1 ? 2 : 0), [' ', 0]])])];
  const seen = {};
  const list = (x, key, tag) => [...(x.p || []).map(p => [[p, 0]]), ...x.c.map(([s, q, t, no], i) => {
    const first = seen[key + s] ? '' : `[סעיף ${heb(s)}] `; seen[key + s] = 1;
    return [[tag ? first : '', 1], [tag ? '' : `(${heb(no || i + 1)}) `, 0], [q ? q + ' ' : '', 1], [t, 0]].filter(r => r[0]);
  }), ...(x.x || []).map(([h, t]) => [[h && h + ': ', 1], [t, 0]].filter(r => r[0]))];
  return {n, h: info(n).h, lead, tur, by: list(mb, 'mb'), bach: list(kh, 'kh'), ex: list(bh, 'bh', 1)};
}

let R = [], zoom = 1, cur = 0, still = -1, busy = false, onSiman = () => {};
const top = () => { const b = $('#bar'), t = $('#dt'); return b.offsetHeight + (t ? t.offsetHeight : 0); };
function draw() {
  inRashi = S.rashi;
  const v = VOL[S.vol], P = paginate(R);
  $('#pages').innerHTML = P.map(({out, sim, by, bach}, i) => {
    const flip = i % 2 === 1, a = sim[0], z = sim[sim.length - 1], side = (t, right) => `<div class="hd" style="${right ? 'right' : 'left'}:${M}px;top:48px;font-size:23px">${t}</div>`;
    const end = Math.max(...out.map(o => o.rule || o.y + o.lh));
    return `<section class="wrap" data-h="${i < P.length - 1 ? H : Math.min(H, Math.max(480, end + 50))}" aria-label="${v.name} סימן ${esc(a.h)}, עמוד ${i + 1}"><div class="page" style="width:${W}px;height:${H}px">
${by ? side(v.by, !flip) : ''}${bach ? side(v.bach, flip) : ''}
<div class="hd" style="right:150px;left:150px;top:46px;font-size:25px;font-weight:900">${v.book} ${esc(info(a.n).topic)} סימן ${a.h}${z === a ? '' : sim.length === 2 ? ' ' + z.h : '–' + z.h}</div>
<i style="right:${M}px;left:${M}px;top:78px;height:1.5px"></i>${out.map(o => html(o, flip)).join('')}</div></section>`;
  }).join('');
  // correct sub-pixel differences between canvas and DOM shaping
  size(1);
  const L = $$('.ln[data-w]').filter(e => e.dataset.w), w = L.map(e => e.offsetWidth);
  L.forEach((e, i) => { const g = e.textContent.split(' ').length - 1; e.style.wordSpacing = parseFloat(e.style.wordSpacing) + (e.dataset.w - w[i]) / g + 'px'; });
  size();
}
function size(force) {
  const k = force || Math.min(1, (document.documentElement.clientWidth - 16) / W) * zoom;
  $$('.wrap').forEach(e => { e.style.width = W * k + 'px'; e.style.height = e.dataset.h * k + 'px'; e.firstChild.style.transform = `scale(${k})`; });
}
// Change the size of the pages and keep the same spot of the same page under the toolbar.
function keep(change) {
  const b = top(), box = $('#pages'), e = $$('.wrap').find(w => w.getBoundingClientRect().bottom > b);
  if (!e) { change(); return; }
  const q = e.getBoundingClientRect(), v = (b - q.top) / q.height, mid = box.clientWidth / 2, h = (q.left + q.width / 2 - mid) / q.width;
  change();
  const p = e.getBoundingClientRect(), by = v < 0 ? b - q.top : v * p.height;
  scrollTo(0, scrollY + p.top + by - top());
  const z = e.getBoundingClientRect(); box.scrollLeft += z.left + z.width / 2 - mid - h * z.width;
  still = scrollY;
}
// Re-setting the text moves it to other pages: keep the distance travelled between this siman and the next.
const headY = e => e.getBoundingClientRect().top + scrollY;
function resettle(change) {
  const span = () => { const A = $$('.sh'), i = A.findIndex(e => e.id === 's' + cur); if (i < 0) return null; const a = headY(A[i]), z = A[i + 1] ? headY(A[i + 1]) : $('#pages').getBoundingClientRect().bottom + scrollY; return [a, z - a]; };
  const a = span(), y = scrollY + top(), f = a && (y - a[0]) / a[1]; change(); const z = span();
  if (a && z) { scrollTo(0, z[0] - top() + (f < 0 ? y - a[0] : f * z[1])); still = scrollY; }
}
// scroll to the place where the siman starts
function goTo() {
  const e = $('#s' + cur);
  if (!e) { scrollTo(0, 0); return; }
  const w = e.closest('.wrap'), k = w.offsetHeight / w.dataset.h;
  // the first siman of the file shows the whole heading of its page
  if (e.offsetTop < 200 && w === $('.wrap')) scrollTo(0, 0);
  else scrollTo(0, headY(e) - top() - 6 - (e.offsetTop < 200 ? e.offsetTop : 40) * k);
  still = scrollY;
}
const FONTS = [`500 23px ${FR}`, `700 16px ${FR}`, `900 50px ${FR}`, `400 16px ${FR}`, '400 20px "David Libre"', '600 13px Assistant'];
// Lines are justified by measuring, so every font must be there first, with its spaces and punctuation, which lie in a file of their own.
const load = f => document.fonts.load(f, 'אבג (.').catch(() => {}), rashi = () => S.rashi && load('400 16px "Noto Rashi Hebrew"');
let fonts;
export async function daf(el, n, follow) {
  onSiman = follow;
  fonts ??= Promise.all(FONTS.map(load));
  await rashi();
  busy = true; // until the siman that was asked for is on the page, or did not load
  const vol = S.vol, L = await (vol === 'tur' ? getJ(`data/${decade(n)}.json`) : shulchan(n).then(r => [r])).catch(e => { if (el.dataset.job === String(n)) busy = false; throw e; });
  await fonts;
  if (!el.isConnected || el.dataset.job !== String(n) || vol !== S.vol) return;
  const same = $('#pages', el) && L === R && inRashi === S.rashi;
  cur = n; R = L; busy = false;
  if (!same) {
    el.className = 'desk';
    el.innerHTML = `<div class="wrap1">${head(n, 'daf')}</div><div id="dt" role="toolbar" aria-label="תצוגת הדף"><span class="vol">${Object.entries(VOL).map(([k, v]) => `<button data-vol="${k}" aria-pressed="${k === vol}">${v.name}</button>`).join('')}</span>
<button id="rashi" aria-pressed="${S.rashi}" title="המפרשים בכתב רש״י">רש״י</button><button id="minus" aria-label="הקטנה">−</button><button id="plus" aria-label="הגדלה">+</button></div>
<div id="pages" tabindex="0" role="region" aria-label="דפי הסימן"></div><div class="wrap1">${foot(L[0].n, L.at(-1).n)}<p class="src">העימוד נעשה מחדש ואינו צילום של דפוס.</p></div>`;
    wire(el);
    draw();
  } else title();
  ways();
  goTo();
}
// Ten simanim of the Tur lie on one page. The heading, and the links to the other ways of reading, are of the one being read.
const ways = () => $$('.desk .seg a').forEach(a => { a.hash = a.hash.replace(/[0-9]+/, cur); });
function title() {
  const h = $('.desk .head'), was = h.offsetHeight;
  if ($('h1', h).textContent === 'סימן ' + hebG(cur)) return;
  h.outerHTML = head(cur, 'daf').split('<nav')[0];
  const more = $('.desk .head').offsetHeight - was;
  if (more && scrollY) { scrollBy(0, more); still = scrollY; }
}
// The side texts change letters, from the button here or from the settings; the lines are measured again.
async function letters() {
  $('#rashi')?.setAttribute('aria-pressed', S.rashi);
  await rashi();
  if ($('#pages') && !busy && inRashi !== S.rashi) resettle(draw);
}
document.addEventListener('look', letters);
function wire(el) {
  const zoomBy = f => keep(() => { zoom = Math.min(5, Math.max(.5, zoom * f)); size(); }), step = () => innerWidth <= 640 ? 1.5 : 1.25;
  $('#plus', el).onclick = () => zoomBy(step());
  $('#minus', el).onclick = () => zoomBy(1 / step());
  $('#rashi', el).onclick = () => { set({rashi: !S.rashi}); document.body.classList.toggle('rashi', S.rashi); letters(); };
  $('.vol', el).onclick = e => { const b = e.target.closest('[data-vol]'); if (b && b.dataset.vol !== S.vol) { set({vol: b.dataset.vol}); R = []; onSiman(cur, true); } };
}
let across = innerWidth;
addEventListener('resize', () => { if (innerWidth !== across && $('#pages')) { across = innerWidth; keep(() => size()); } });
// follow the reader: the last heading above the top of the screen is the current siman
let tick = false, rest;
addEventListener('scroll', () => {
  if (tick) return; tick = true;
  requestAnimationFrame(() => {
    tick = false;
    const w = $('#pages .wrap');
    if (!w || busy || !R.length || Math.abs(scrollY - still) < 3) return;
    still = -1;
    const t = top() + 8 + 100 * w.offsetHeight / w.dataset.h; let n = R[0].n;
    for (const e of $$('.sh')) { if (e.getBoundingClientRect().top > t) break; n = +e.id.slice(1); }
    if (n !== cur) { cur = n; onSiman(n); ways(); }
    clearTimeout(rest); rest = setTimeout(() => { if ($('#pages') && !busy) title(); }, 300); // not while the page moves
  });
}, {passive: true});
