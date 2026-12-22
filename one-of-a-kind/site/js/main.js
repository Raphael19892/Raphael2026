// The beach: fingers in, animals out.
import { context } from './gl.js';
import { Sand } from './sand.js';
import { Skin } from './skin.js';
import { Beast, clamp, mix } from './beast.js';
import { Egg, Shells } from './egg.js';
import { Life } from './life.js';
import { Sound } from './sound.js';
import { Shelf, remember } from './store.js';
import { UI } from './ui.js';
import { genes, random, SANDS } from './genes.js';

const canvas = document.getElementById('beach'), query = new URLSearchParams(location.search), dev = query.has('dev'), gl = context(canvas), HAND = '"Playpen", "Varela Round", sans-serif', CROWD = 4;
const luck = () => { const a = crypto.getRandomValues(new Uint32Array(2)); return (a[0].toString(36) + a[1].toString(36)).slice(0, 9); };
if (!gl) { document.querySelector('main').innerHTML = ''; const p = document.createElement('p'); p.className = 'stop'; p.textContent = 'מיוחד במינו: הדפדפן הזה לא מצליח לצייר חול. נסו לפתוח את הדף בדפדפן אחר או במכשיר אחר.'; document.querySelector('main').append(p); document.body.dataset.scene = 'stop'; } else start();

function start() {
  const shelf = new Shelf(), sound = new Sound(), sand = new Sand(gl), skin = new Skin(gl, sand), shells = new Shells(gl, sand, skin), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const w = { W: 0, H: 0, top: 58, bottom: 600, now: 0, quiet: 0, finger: null, egg: null, lives: [], sand, sound, calm, r: random(dev ? 'dev' + (query.get('seed') || '') : luck()), dust: (x, y, n, p, r) => shells.spray(x, y, calm ? n >> 1 : n, p, r), say: (l, m) => sound.voice(l.b, m), changed: () => { shelf.touch(); ui.trust(); }, petted: l => { focus(l); if (l.joy > .9 && shelf.learn('pet')) ui.hint(''); }, walked: () => { if (shelf.learn('line')) ui.hint(''); }, rose: () => { if (shelf.learn('swipe')) ui.hint(''); } };
  const pointers = new Map(); let maxDpr = Math.min(2, devicePixelRatio || 1), dpr = maxDpr, paused = false, flash = 0, naming = null, world = SANDS[0], last = 0, acc = 0, slow = 0, frames = 0, rest = 0, skipped = 0, titleAt = 0, written = 'מיוחד במינו';

  const ui = new UI(shelf, { layout, more, sound: () => sound.toggle(), call, pause: () => { paused = true; }, resume: () => { paused = false; last = 0; } });
  // What the phone or the app around the page covers at the top and at the bottom.
  const probe = ['top', 'bottom'].map(k => { const e = document.createElement('div'); e.style.cssText = `position:fixed;top:0;visibility:hidden;width:0;height:env(safe-area-inset-${k},0px)`; document.body.append(e); return e; }), hidden = () => probe.map(e => e.offsetHeight); let [lid, foot] = hidden();
  const wide = () => w.W >= 760 || w.H <= 460, low = () => wide() ? w.bottom - 40 : Math.max(w.top + 96, w.H - foot - 386);   // how far down an egg may lie, so that the label never covers whoever comes out
  function layout() { const tag = document.getElementById('tag'); if (w.egg) document.documentElement.style.setProperty('--egg', w.egg.y + 'px'); [lid, foot] = hidden(); w.top = lid + 58; w.bottom = w.H - foot - (wide() ? 104 : tag.hidden ? 100 : tag.offsetHeight + 104);
    w.keep = wide() && !tag.hidden ? { x: tag.offsetLeft - 30, y: tag.offsetTop - 24 } : null; }       // on a wide screen the label has a corner of its own
  function size() {
    const W = innerWidth, H = innerHeight; if (!W || !H) return; if (W === w.W && H <= w.H && w.H - H < 150) { layout(); return; }
    const kx = w.W ? W / w.W : 1, ky = w.H ? H / w.H : 1; w.W = sound.width = W; w.H = H; canvas.style.width = W + 'px'; canvas.style.height = H + 'px'; pixels(); sand.resize(W, H, dpr); if (w.egg) { w.egg.x *= kx; w.egg.y *= ky; } for (const l of w.lives) l.b.shift((kx - 1) * l.b.x, (ky - 1) * l.b.y); layout(); write(written, 1700);
  }
  const pixels = () => { canvas.width = Math.round(w.W * dpr); canvas.height = Math.round(w.H * dpr); sand.dpr = dpr; };
  // One line at the top of the beach: first the title, and then, once the wind has cleared it, the name of whoever hatched.
  function write(text, ms) { const short = w.H < 460, s = short ? 44 : clamp(w.W * .155, 46, 104); titleAt = short ? lid + 50 : Math.max(lid + 76, w.H * .15); written = text; sand.write(text, w.W / 2, titleAt, s, { font: HAND, deep: 6.2, ms: calm ? 1 : ms }); const above = titleAt - s * .55 - 38; document.documentElement.style.setProperty('--say', (above > lid + 12 ? Math.min(lid + 24, above) : titleAt + s * .62) + 'px'); }
  function sweep() { sand.wipe = { y: titleAt, h: w.H < 460 ? 40 : clamp(w.W * .155, 46, 104) * .95, t: calm ? .8 : 0 }; }
  function paintWorld(id, now) { world = SANDS.find(s => s.id === id); sand.setWorld(world, now); ui.colours(world); }

  /* ---------- eggs ---------- */
  function lay(x = w.W / 2, y = Math.min(w.H / 2, low())) {
    const e = w.egg = new Egg(luck(), sand, x, y); w.quiet = 0; ui.scene('egg'); layout();
    e.on = (what, e) => {
      if (what === 'rise') { sand.stamp(e.x, e.y, e.x, e.y, e.R * (.5 + .55 * e.out), -7.5 * e.out, 0, .7); if (Math.random() < .7) shells.spray(e.x, e.y, 2, 45, e.R * .8); }
      if (what === 'beat' && e.held) { sound.beat(e.x, e.p); if (!dev) navigator.vibrate?.(6 + 10 * e.p); }
      if (what === 'crack') { sound.crack(e.x); shells.spray(e.x, e.y, 5, 50, 30); }
      if (what === 'open') open(e);
    };
  }
  // The way the finger held the egg (where, when it trembled, for how long) is half of the seed. The egg is the other half.
  let grip = 2166136261; const feel = (...v) => { for (const n of v) { grip = Math.imul(grip ^ Math.round(n * 16), 16777619); grip ^= grip >>> 13; } };
  function open(e) {
    const s = `${e.id}.${(grip >>> 0).toString(36).padStart(2, '0').slice(-7)}`, rec = { s, w: world.id, n: 0, t: 0, d: Date.now() }, taken = new Set(shelf.list.map(r => genes(r.s, r.w, r.n).nick)); while (rec.n < 249 && taken.has(genes(s, rec.w, rec.n).nick)) rec.n++; e.held = false; ui.hint(''); born(rec, e);
  }
  function born(rec, e) {
    const g = genes(rec.s, rec.w, rec.n), a = Math.PI / 2 + w.r.in(-.6, .6), b = new Beast(g, sand, e.x + Math.cos(a) * g.L * .18, e.y + Math.sin(a) * g.L * .18, a, .4), l = new Life(b, w, rec); shells.burst(e); flash = 1; sand.glow = [e.x, e.y, 170, 3]; l.go('hatch'); w.lives.push(l); w.egg = null; w.quiet = 0; sound.hatch(e.x); if (!dev) navigator.vibrate?.([30, 40, 70]); shelf.add(rec);
    naming = { t: 1.9, rec, g }; const old = w.lives.filter(o => o.name !== 'leave'); if (old.length > CROWD) { const o = old[0], x = o.b.x < w.W / 2 ? -o.g.L * 1.4 : w.W + o.g.L * 1.4; o.go('leave', { p: { x, y: o.b.y } }); }
  }
  function more() {
    w.quiet = 0; if (w.egg) { w.egg.beat = 1; w.egg.shake = 1; ui.hint('יש כבר ביצה שמחכה לכם.'); return; } if (naming || w.lives.some(l => l.name === 'hatch')) return;
    const used = shelf.list.slice(-3).map(r => r.w), next = w.r.of(SANDS.filter(s => s.id !== world.id && !used.includes(s.id))) || SANDS[0]; paintWorld(next.id); ui.hint('');
    let best = null, far = -1e9; const side = Math.min(90, w.W * .24); for (let i = 0; i < 24; i++) { const x = w.r.in(side, w.keep ? w.keep.x - 40 : w.W - side), y = w.r.in(w.top + 70, Math.max(w.top + 80, low())), d = Math.min(...w.lives.map(l => l.near(x, y)), 260) - Math.hypot(x - w.W / 2, y - w.H * .45) * .25; if (d > far) { far = d; best = [x, y]; } } lay(...best); w.egg.later = true; ui.scene('beach'); ui.fold();
  }
  function call(rec) {
    const here = w.lives.find(l => l.rec === rec); w.quiet = 0; const p = { x: w.W / 2 + w.r.in(-40, 40), y: mix(w.top, w.bottom, .5) }; if (here) { if (here.b.sink > .3) here.rise(); here.go('enter', { p }); focus(here); return; }
    const g = genes(rec.s, rec.w, rec.n), side = w.r.yes(.5) ? -1 : 1, b = new Beast(g, sand, side < 0 ? -30 : w.W + 30, w.r.in(w.top + 40, w.bottom - 40), side < 0 ? 0 : Math.PI), l = new Life(b, w, rec); l.go('enter', { p }); w.lives.push(l); ui.show(rec, g); const old = w.lives.filter(o => o.name !== 'leave'); if (old.length > CROWD) { const o = old[0]; o.go('leave', { p: { x: o.b.x < w.W / 2 ? -o.g.L * 1.4 : w.W + o.g.L * 1.4, y: o.b.y } }); }
  }
  function focus(l) { if (ui.rec !== l.rec) ui.show(l.rec, l.g, document.getElementById('fold').getAttribute('aria-expanded') === 'true'); }

  /* ---------- fingers ---------- */
  function press(id, x, y) {
    w.quiet = 0; const p = { id, x, y, path: [{ x, y }], len: 0, age: 0, still: 0, speed: 0, beast: null, mode: 'draw' }; feel(x, y, w.now * 60); if (w.egg?.hit(x, y)) { p.mode = 'egg'; w.egg.held = true; w.egg.press(x, y); ui.hint(''); } else { const l = w.lives.find(l => l.b.sink < .5 && l.touches(x, y)); if (l) { p.mode = 'pet'; p.beast = l; if (l.name === 'sleep') l.tap(x, y); } else { sand.stamp(x, y, x, y, 8, 4.4, 2, .8); ui.fold(); } } pointers.set(id, p); w.finger = p; return p;
  }
  function move(id, x, y, dt) {
    const p = pointers.get(id); if (!p) return; const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy); if (!d) return; w.quiet = 0; p.speed += (d / Math.max(dt, .004) - p.speed) * .45; if (d > 1.5) p.still = 0; feel(dx, dy);
    if (p.mode === 'egg') { if (w.egg?.hit(x, y)) w.egg.press(x, y); else { if (w.egg) w.egg.held = false; p.mode = 'draw'; p.path = [{ x, y }]; } }
    else if (p.mode === 'pet') { if (p.speed > 2500) { p.beast.scare(x, y); p.mode = 'draw'; p.beast = null; } else if (p.beast.touches(x, y, 26)) { const t = p.beast.tailward(x, y); p.beast.pet((dx * t.x + dy * t.y) / d, p.speed, Math.min(dt, .05), p); } else { p.mode = 'draw'; p.beast = null; p.path = [{ x, y }]; } }
    if (p.mode === 'draw') {
      sand.stamp(p.x, p.y, x, y, 8.5, 5.4, 2.7, .75); p.len += d; const q = p.path[p.path.length - 1]; if (Math.hypot(x - q.x, y - q.y) > 13) p.path.push({ x, y }); if (Math.random() < d / 60) shells.spray(x, y, 1, 26, 8);
      for (const l of w.lives) if (p.speed > 1150 + 850 * l.g.bold + 500 * l.trust && l.near(x, y) < 130) { l.scare(x, y); if (shelf.learn('swipe')) ui.hint(''); }
    }
    p.x = x; p.y = y;
  }
  function lift(id) {
    const p = pointers.get(id); if (!p) return; pointers.delete(id); w.finger = pointers.size ? [...pointers.values()].pop() : null; if (p.mode === 'egg' && w.egg) { w.egg.held = [...pointers.values()].some(q => q.mode === 'egg'); if (!w.egg.held && w.egg.p < 1) ui.hint(w.egg.p > .08 ? 'עוד חמה. אפשר להמשיך.' : HOLDIT); }
    if (p.mode === 'draw' && p.len > 60) { const free = w.lives.filter(l => ['idle', 'wander', 'trail', 'ponder', 'come', 'stay', 'watch', 'circles', 'enter'].includes(l.name)).map(l => [l, Math.min(Math.hypot(l.b.x - p.path[0].x, l.b.y - p.path[0].y), l.near(p.x, p.y) + 40)]).sort((a, b) => a[1] - b[1]); free.forEach(([l, d], i) => { if (!i) l.follow(p.path); else if (d < 240 && w.r.yes(.5)) l.soon = { t: .7 * i, path: p.path }; }); let own = free[0]?.[0];
      // everyone is asleep: the line wakes the nearest one
      if (!own && (own = w.lives.filter(l => l.name === 'sleep').sort((a, b) => a.near(p.path[0].x, p.path[0].y) - b.near(p.path[0].x, p.path[0].y))[0])) { own.wake(); own.soon = { t: .9, path: p.path }; } if (own) focus(own); }
    else if (p.mode === 'draw' && p.len < 14 && p.age < .45) for (const l of w.lives) l.tap(p.x, p.y);
  }
  const HOLDIT = 'לחצו על הביצה ואל תרפו.'; let stamp = 0; const at = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); canvas.focus({ preventScroll: true }); try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic */ } press(e.pointerId, ...at(e)).time = e.timeStamp; });
  canvas.addEventListener('pointermove', e => { const p = pointers.get(e.pointerId); if (!p) return; const list = e.getCoalescedEvents?.() || []; for (const c of list.length ? list : [e]) { move(e.pointerId, ...at(c), Math.max(.001, (c.timeStamp - p.time) / 1000)); p.time = c.timeStamp; } });
  for (const k of ['pointerup', 'pointercancel']) canvas.addEventListener(k, e => lift(e.pointerId)); canvas.addEventListener('contextmenu', e => e.preventDefault()); canvas.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
  // A finger for the keyboard: arrows move it, space puts it down.
  const keys = new Set(), ring = { x: 0, y: 0, on: false, down: false }; canvas.addEventListener('keydown', e => { if (!/^Arrow|^ $|^Enter$/.test(e.key)) return; e.preventDefault(); if (!ring.on) { ring.on = true; ring.x = w.egg ? w.egg.x : w.W / 2; ring.y = w.egg ? w.egg.y : w.H / 2; } keys.add(e.key); if ((e.key === ' ' || e.key === 'Enter') && !ring.down) { ring.down = true; press('key', ring.x, ring.y); } }); const up = e => { keys.delete(e.key); if ((e.key === ' ' || e.key === 'Enter') && ring.down) { ring.down = false; lift('key'); } }; canvas.addEventListener('keyup', up); canvas.addEventListener('blur', () => { keys.clear(); ring.on = false; if (ring.down) { ring.down = false; lift('key'); } });

  /* ---------- time ---------- */
  function tick(dt) {
    w.now += dt; w.quiet += dt; if (ring.on) { const v = 250 * dt, x = clamp(ring.x + (keys.has('ArrowRight') - keys.has('ArrowLeft')) * v, 8, w.W - 8), y = clamp(ring.y + (keys.has('ArrowDown') - keys.has('ArrowUp')) * v, 8, w.H - 8); if (x !== ring.x || y !== ring.y) { ring.x = x; ring.y = y; w.quiet = 0; move('key', x, y, dt); } }
    let drag = 0, purr = null; for (const p of pointers.values()) { p.age += dt; p.still += dt; if (p.still > .06) p.speed *= .8; if (p.mode === 'draw') drag = Math.max(drag, p.speed); if (p.mode === 'pet') { if (p.still > .12) p.beast.pet(0, 0, dt, p); if (p.beast.name === 'enjoy' && p.beast.wrong >= 0) purr = p.beast.b; } if (p.mode === 'egg') { w.quiet = 0; if (w.r() < .1) feel(p.x, p.y, w.now * 60); } }
    if (sound.on) { sound.scratch(drag); sound.purr(purr); }
    w.egg?.step(dt); for (const l of w.lives) { l.think(dt); l.b.move(dt); } apart(); shells.step(dt); w.lives = w.lives.filter(l => { if (l.gone) skin.forget(l.b); return !l.gone; });
    if (flash > 0) { flash = Math.max(0, flash - dt * 1.15); sand.glow[3] = 3 * flash * flash; if (!flash) sand.glow[3] = 0; } else if (w.egg) { const e = w.egg, c = e.col.c; sand.glow = [e.x, e.y, 66 + 34 * e.p, e.warm * 1.15 * (1 + .25 * e.beat)]; sand.glowColor = [1, .42 * .75 + c[1] * .25, .12 * .75 + c[2] * .25]; }
    if (naming && naming.t > 1.2 && naming.t - dt <= 1.2) sweep(); if (sand.wipe && !calm && w.r.yes(.7)) shells.spray(w.W * (1 - Math.min(1, sand.wipe.t / .8)), titleAt + w.r.in(-46, 46), 2, 70, 12);
    if (naming && (naming.t -= dt) < 0) { const { rec, g } = naming; naming = null; ui.scene('beach'); ui.show(rec, g); ui.ready(); ui.news(`בקע ${g.nick}, ${g.kind}.`); write(g.nick, 1100); }
    ui.lesson(dt, !naming && !w.egg && w.lives.length > 0 && !w.lives.some(l => l.name === 'hatch' || l.name === 'enter'));
  }
  function apart() { for (let i = 0; i < w.lives.length; i++) for (let k = i + 1; k < w.lives.length; k++) { const a = w.lives[i].b, b = w.lives[k].b; if (a.hop || b.hop || a.sink > .5 || b.sink > .5) continue; for (let m = 0; m < 22; m += 3) for (let n = 0; n < 22; n += 3) { const dx = b.px[n] - a.px[m], dy = b.py[n] - a.py[m], r = (a.j[m * 4 + 3] + b.j[n * 4 + 3]) * 1.05 + 3, d = Math.hypot(dx, dy); if (d < r && d > .1) { const q = (r - d) / d * .09, x = dx * q, y = dy * q; a.px[m] -= x; a.py[m] -= y; b.px[n] += x; b.py[n] += y; if (!m) { a.x -= x; a.y -= y; } if (!n) { b.x += x; b.y += y; } } } } }
  function draw(dt) {
    sand.step(dt); const list = w.lives.map(l => l.b), f = [...pointers.values()].find(p => p.mode === 'pet'); sand.light(pass => { skin.draw(list, pass, f && { x: f.x, y: f.y, on: true }); shells.draw(w.egg, pass, skin.parts); }); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.DEPTH_BUFFER_BIT); sand.ground(); skin.draw(list, 1, f && { x: f.x, y: f.y, on: true }); shells.draw(w.egg, 1, skin.parts); if (ring.on && document.activeElement === canvas) cursor();
  }
  function cursor() { const P = skin.parts, r = ring.down ? 9 : 13, c = world.id === 'volcanic' ? [1, 1, 1] : [.04, .01, .05]; P.clear(); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832, b = (i + 1) / 12 * 6.2832; P.limb(ring.x + Math.cos(a) * r, ring.y + Math.sin(a) * r, 130, 1.8, ring.x + Math.cos(b) * r, ring.y + Math.sin(b) * r, 130, 1.8, c); } gl.enable(gl.DEPTH_TEST); skin.lumps(P, 1); }
  function frame(now) {
    requestAnimationFrame(frame); if (paused || document.hidden) { last = 0; return; } if (!last) last = now; const gap = now - last; last = now; acc = Math.min(acc + gap / 1000, .1); let n = 0; while (acc >= 1 / 60 - .002) { tick(1 / 60); acc -= 1 / 60; n++; } if (n && !(w.quiet > 45 && ++rest % 2)) draw((n + skipped) / 60), skipped = 0; else skipped += n;
    // if this device cannot keep up, use fewer pixels
    if (gap < 200) { slow += (gap - slow) * .04; if (++frames > 90 && slow > 24 && dpr > 1) { dpr = Math.max(1, dpr - .34); pixels(); frames = 0; } }
  }

  /* ---------- beginning ---------- */
  shelf.onchange = () => { ui.trust(); if (document.getElementById('album').open) ui.album(); if (!w.lives.length && w.egg && !w.egg.touched && w.egg.p < .02 && !naming) welcome(); };
  function welcome() { const back = shelf.list.slice(-3), rec = back[back.length - 1]; if (!rec) return false; w.egg = null; sand.glow[3] = 0; if (world.id !== rec.w) paintWorld(rec.w, !w.now); back.forEach((r, i) => { const g = genes(r.s, r.w, r.n), n = back.length, y = mix(w.top + 90, w.H * .62, n > 1 ? i / (n - 1) : .6), a = w.r.in(0, 6.28), b = new Beast(g, sand, clamp(w.W * (.5 + (i % 2 ? .18 : -.18) * (n > 1)), 70, w.W - 70), y, a); w.lives.push(new Life(b, w, r)); }); ui.scene('beach'); ui.show(rec, genes(rec.s, rec.w, rec.n), false); ui.ready(); ui.hint(''); return true; }
  const first = query.get('sand'); paintWorld(first && SANDS.some(s => s.id === first) ? first : 'coral', true);
  const go = () => { size(); addEventListener('resize', size); if (!welcome()) { lay(); ui.hint(HOLDIT); } remember(shelf); if (dev) window.nescio = { w, ui, sand, shelf, sound, tick, draw, press, move, lift, more, call, genes, step(n, dt = 1 / 60) { paused = true; for (let i = 0, k = 0; i < n; i++) { tick(dt); if (++k === 4 || i === n - 1) { sand.step(dt * k); k = 0; } } return w.now; }, paint() { draw(0); }, title: () => ({ y: titleAt, s: w.H < 460 ? 44 : clamp(w.W * .155, 46, 104) }), sands: SANDS, world: id => paintWorld(id, true), run() { paused = false; } }; if (dev) paused = true; requestAnimationFrame(frame); };
  Promise.race([document.fonts.load(`700 60px Playpen`, 'מיוחד במינו'), new Promise(r => setTimeout(r, 1800))]).then(go, go);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); paused = true; }); canvas.addEventListener('webglcontextrestored', () => location.reload());
}
