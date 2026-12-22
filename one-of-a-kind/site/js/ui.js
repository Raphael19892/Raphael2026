// The words around the beach: the label, the hints and the album.
import { genes, SANDS } from './genes.js';
import { context } from './gl.js';
import { Sand } from './sand.js';
import { Skin } from './skin.js';
import { Beast } from './beast.js';
const $ = id => document.getElementById(id), set = (n, t) => { if (n.textContent !== t) n.textContent = t; };
const TRUST = [[.12, 'עדיין בודק אתכם.'], [.4, 'מתחיל להתרגל אליכם.'], [.75, 'מכיר את האצבע שלכם.'], [2, 'סומך עליכם לגמרי.']];
const LESSONS = [['line', 'ציירו קו בחול, והוא ילך עליו.'], ['pet', 'עכשיו ליטוף, מהראש אל הזנב.'], ['swipe', 'אצבע שעוברת מהר לידו? זה כבר סיפור אחר.']];
const day = new Intl.DateTimeFormat('he', { day: 'numeric', month: 'long' }), COUNT = ['', '', 'שני', 'שלושה', 'ארבעה', 'חמישה', 'שישה', 'שבעה', 'שמונה', 'תשעה', 'עשרה'];

export class UI {
  constructor(shelf, act) {
    this.shelf = shelf; this.act = act; this.rec = null; this.wait = 0; this.cache = new Map(); const fold = $('fold');
    fold.onclick = () => { const open = fold.getAttribute('aria-expanded') !== 'true'; fold.setAttribute('aria-expanded', open); this.pinned = open; act.layout(); }; $('more').onclick = act.more; $('all').onclick = () => this.album(); $('close').onclick = () => $('album').close(); $('sound').onclick = async () => $('sound').setAttribute('aria-pressed', await act.sound()); $('album').onclose = () => act.resume();
  }
  colours(s) { const r = document.documentElement.style, dark = s.id === 'volcanic'; r.setProperty('--sand', s.sand); r.setProperty('--ink', s.ink); r.setProperty('--deep', dark ? '#f2eef7' : s.deep); r.setProperty('--on', dark ? s.deep : '#fff'); r.setProperty('--dark', s.deep); r.setProperty('--halo', dark ? '#262633' : `color-mix(in srgb, ${s.sand}, #fff 52%)`); document.querySelector('meta[name=theme-color]').content = s.sand; }
  news(text) { set($('news'), text); $('beach').setAttribute('aria-label', `חוף חול. ${text} אפשר לצייר בחול וללטף.`); }
  scene(name) { document.body.dataset.scene = name; }
  hint(text) { const h = $('hint'); if (text) { set(h, text); h.classList.add('on'); } else h.classList.remove('on'); this.said = text; }
  show(rec, g, open = true) { this.rec = rec; this.g = g; set($('nick'), g.nick); set($('kind'), g.kind); set($('latin'), g.latin); $('facts').replaceChildren(...[...g.facts, ''].map(t => { const li = document.createElement('li'); li.textContent = t; return li; })); this.trust(); $('tag').hidden = false; $('fold').setAttribute('aria-expanded', open); this.pinned = false; this.act.layout(); }
  trust() { if (this.rec) set($('facts').lastElementChild, TRUST.find(([v]) => this.rec.t < v)[1]); }
  fold() { const f = $('fold'); if (!this.pinned && f.getAttribute('aria-expanded') === 'true' && !$('tag').hidden) { f.setAttribute('aria-expanded', 'false'); this.act.layout(); } }
  ready() { document.querySelector('nav').hidden = false; }
  // One thing to try at a time, only until it has been tried once.
  lesson(dt, ok) { if (!ok) { if (LESSONS.some(l => l[1] === this.said)) this.hint(''); this.wait = 1.6; return; } const next = LESSONS.find(([k]) => !this.shelf.learned.has(k)); if (!next) { if (LESSONS.some(l => l[1] === this.said)) this.hint(''); return; } if (this.said !== next[1]) { if (this.said) { this.hint(''); this.wait = 1.4; } else if ((this.wait -= dt) < 0) this.hint(next[1]); } }

  album() {
    const list = this.shelf.list.slice().reverse(), n = list.length, d = $('album'); set($('albumCount'), n === 0 ? 'עוד לא בקע אף אחד.' : n === 1 ? 'יצור אחד, בינתיים.' : `${COUNT[n] || n} יצורים, ואין שניים זהים.`);
    $('grid').replaceChildren(...list.map(r => { const g = genes(r.s, r.w, r.n), b = document.createElement('button'), c = document.createElement('canvas'), t = document.createElement('b'), k = document.createElement('span'), w = document.createElement('span'); b.type = 'button'; c.width = c.height = 320; c.dataset.s = r.s; t.textContent = g.nick; k.textContent = g.kind; w.textContent = `בקע ב־${day.format(r.d)}`; b.append(c, t, k, w); b.setAttribute('aria-label', `לקרוא אל החוף: ${g.nick}, ${g.kind}`); b.onclick = () => { d.close(); this.act.call(r); }; return b; }));
    this.act.pause(); d.showModal(); d.scrollTop = 0; this.paint();
  }
  // Portraits are drawn again from the seed, on a tiny beach of their own, only when they scroll into view.
  paint() {
    if (!this.mini) { const c = document.createElement('canvas'); c.width = c.height = 480; const gl = context(c); if (!gl) return; const sand = new Sand(gl); sand.resize(300, 300, 1.6); this.mini = { c, gl, sand, skin: new Skin(gl, sand) }; }
    this.watch?.disconnect(); const by = new Map(this.shelf.list.map(r => [r.s, r])), queue = []; let busy = false;
    const run = () => { const c = queue.shift(); if (!c || !$('album').open) { busy = false; return; } this.portrait(by.get(c.dataset.s), c); requestAnimationFrame(run); };
    this.watch = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { this.watch.unobserve(e.target); queue.push(e.target); } if (queue.length && !busy) { busy = true; requestAnimationFrame(run); } }, { root: $('album'), rootMargin: '200px' }); for (const c of $('grid').querySelectorAll('canvas')) this.watch.observe(c);
  }
  portrait(rec, to) {
    const { c, gl, sand, skin } = this.mini; let img = this.cache.get(rec.s); if (!img) {
      const g = genes(rec.s, rec.w); sand.setWorld(SANDS.find(s => s.id === rec.w), true); sand.fresh(); const b = new Beast(g, sand, 150, 150, 1.1), r = Math.max(46, g.L * .3); for (let i = 0; i < 80; i++) { const a = i / 60 * g.speed / r; b.goal = { x: 150 + Math.cos(a - 1) * r, y: 150 + Math.sin(a - 1) * r }; b.pace = g.speed; b.move(1 / 60); } b.goal = null; b.pace = 0; for (let i = 0; i < 40; i++) b.move(1 / 60);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const see = (x, y, r) => { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); }; for (let i = 0; i < b.px.length; i++) see(b.px[i], b.py[i], b.j[i * 4 + 3] + g.fur * .7 + g.fin * .7); for (const l of b.legs) see(l.x, l.y, 9); see(b.px[0] + Math.cos(b.dir) * g.antennae, b.py[0] + Math.sin(b.dir) * g.antennae, 6); const dx = 146 - (x0 + x1) / 2, dy = 146 - (y0 + y1) / 2; b.lid = b.blinking = 0; b.shift(dx, dy); sand.n = 0; for (const l of b.legs) b.print(l); sand.step(.05);
      sand.light(p => skin.draw([b], p)); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, c.width, c.height); gl.clear(gl.DEPTH_BUFFER_BIT); sand.ground(); skin.draw([b], 1); skin.forget(b); img = document.createElement('canvas'); img.width = img.height = 320; const side = Math.min(300, Math.max(150, Math.max(x1 - x0, y1 - y0) + 52)) * 1.6, o = Math.min(480 - side, Math.max(0, 148 * 1.6 - side / 2)); img.getContext('2d').drawImage(c, o, o, side, side, 0, 0, 320, 320); this.cache.set(rec.s, img);
    }
    to.getContext('2d').drawImage(img, 0, 0);
  }
}
