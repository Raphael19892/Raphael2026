// Puts the clock, the tower, the open room and the words together.
import * as THREE from '../vendor/three.module.min.js';
import { Clock, hhmm } from './clock.js';
import { U } from './light.js';
import { createSky } from './sky.js';
import { createTower, N, cell, WIN_Y, WIN_H } from './tower.js';
import { createWorld } from './world.js';
import { View } from './view.js';
import { createRoom } from './room.js';
import { Met, remember } from './store.js';
import { Sound } from './sound.js';
import { Words } from './words.js';
import { createSigns } from './signs.js';

const $ = id => document.getElementById(id), body = document.body, TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, mod = (a, n) => ((a % n) + n) % n;
const q = new URLSearchParams(location.search), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let fixed = null; if (q.get('t')) { const [h, m, s] = q.get('t').split(':').map(Number); fixed = new Date(); fixed.setHours(h, m, s || 20, 0); }
const clock = new Clock(fixed), met = new Met(), first = clock.read();
$('farTime').textContent = hhmm(first.minute);

/* ---------- loading ---------- */
let done = 0; const total = 5, step = p => p.then(v => { $('loadBar').style.setProperty('--p', `${Math.round(++done / total * 100)}%`); return v; }), json = u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); });
const picture = u => new THREE.TextureLoader().loadAsync(u).catch(async () => { const b = await (await fetch(u)).blob(), s = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); }); return new THREE.TextureLoader().loadAsync(s); });
const words = new Words(json, met);
let data, props, mosaic;
try {
  [data, props, mosaic] = await Promise.all([step(json('data/tower.json')), step(json('data/props.json')), step(picture('data/mosaic.png')), step(words.hour(Math.floor(first.minute / 60))), step(document.fonts ? Promise.race([document.fonts.load('500 23px "Frank Ruhl Libre"', 'א'), new Promise(r => setTimeout(r, 1500))]) : Promise.resolve())]);
} catch (e) { $('loadText').textContent = 'המגדל לא נטען. בדקו את החיבור ורעננו את הדף.'; throw e; }
words.data = data;
const tilePixels = (() => { const c = document.createElement('canvas'); c.width = 960; c.height = 576; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(mosaic.image, 0, 0); const px = g.getImageData(0, 0, 960, 576).data, pal = data.floors.map(f => f.palette.map(h => parseInt(h.slice(1), 16)));
  return (h, x, y) => { const o = ((h * 24 + y) * 960 + x) * 4, v = px[o] << 16 | px[o + 1] << 8 | px[o + 2], k = pal[h].indexOf(v); return k < 0 ? 0 : k; }; })();
const sound = new Sound(tilePixels); words.tiles = (h, x, y) => tilePixels(h, mod(x, 960), y);

/* ---------- stage ---------- */
remember(met);
const webgl = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
if (webgl) await stage(); else { const { flat } = await import('./flat.js'); await flat({ clock, words, met, data, props }); }

async function stage() {
const canvas = $('gl'), gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(), view = new View(cam), sky = createSky(scene), tower = createTower(data.floors, mosaic); scene.add(tower.group);
const world = createWorld(scene, sky, mosaic, data.floors), room = createRoom(data, props), signs = createSigns(tower.group); tower.group.add(room.group);

const S = {
  now: first, open: first.minute,                          // the apartment whose shutters are open (or opening)
  mode: 'far', zoom: 0, zoomFrom: 0, zoomTo: 0, zoomAt: -9, zoomMs: 2600,
  pos: first.minute, posFrom: 0, posTo: null, posAt: 0, posMs: 1200,   // the apartment in front of the lens
  spin: 0, spinTo: 0, turn: null, change: null, away: false, idle: 0, drag: null, vel: 0, shown: -1, metAt: 0, lapse: null, knows: met.count > 3, stage: innerWidth,
};
const sec = () => performance.now() / 1000;
const half = i => { const h = words.get(i); return h ? { g: h.g, age: h.age, mood: h.mood, wear: h.wear, prop: h.prop } : { g: i % 2 ? 'f' : 'm', age: 'adult', mood: 'calm', wear: '', prop: '' }; };
async function furnish(i) { await words.hour(Math.floor(i / 60)).catch(() => {}); if (S.open !== i || S.lapse) return; room.show(i, half(i), Math.min(2.6, 1.5 * Math.min(2, devicePixelRatio))); U.uCur.value = i; }
const metGlow = i => met.has(i) ? .42 : 0;
for (const i of met.list()) tower.setGlow(i, metGlow(i));

const WIDE = matchMedia('(min-width:1024px),(min-width:640px) and (orientation:landscape)');
function layout() {
  const w = innerWidth, h = innerHeight, wide = WIDE.matches, side = Math.min(440, w * .46), rect = document.querySelector('main').getBoundingClientRect(), free = wide ? h : (body.dataset.view === 'near' ? rect.top : S.nearTop || h * .64), fw = wide ? w - side : w; S.stage = fw;
  if (body.dataset.view === 'near') S.nearTop = rect.top; else S.farTop = rect.top;
  // close: the window stands on the painted panel; far: the island stands on the water, just above the words
  const tile = Math.min(fw * .0635, (free - 8) / (wide ? 21.6 : 20.5)), cy = wide ? h / 2 - tile * 1.4 : free - tile * (WIN_H / 2 + 4.1), top = S.farTop || h * .76, size = f => Math.min((f - (wide ? 40 : 58)) / 46, w * .95 / 34);
  let foot = wide ? h * .80 : top - 30; if (wide) for (let k = 0; k < 4; k++) foot = Math.min(foot, top - 16 + 9.5 * size(foot)); const unit = size(foot), sky0 = foot - 9.5 * unit;
  gl.setPixelRatio(S.dpr); gl.setSize(w, h, false);
  view.layout(w, h, { x: wide ? -side / w : 0, y: 1 - cy / h * 2, tile }, { x: wide ? -Math.min(540, w * .62) / w * .5 : 0, base: 1 - foot / h * 2, unit });
  sky.frame(clamp(.2493 * w / h * .78, .088, .34), (sky0 - 60) / (h / 2) * .2493); S.horizon = false; document.documentElement.style.setProperty('--tile', `${Math.max(16, Math.round(tile))}px`);
}
S.dpr = Math.min(2, devicePixelRatio || 1); addEventListener('resize', layout);

/* ---------- what the words say ---------- */
function setView(v) { if (body.dataset.view !== v) { body.dataset.view = v; $('near').hidden = v !== 'near'; $('goto').textContent = v === 'near' ? 'כל המגדל' : v === 'lapse' ? 'עצירה' : 'אל החלון'; $('lapse').hidden = v === 'lapse'; canvas.setAttribute('aria-label', v === 'near' ? 'חלון בקיר המגדל' : 'מגדל עגול מצופה פסיפס בלב ים, וחלון אחד פתוח בו'); } }
function paint(i) { words.paint(document.documentElement.style, Math.floor(i / 60), U.uNight.value > .45); }
async function tell(i) {                                   // fill the close view with whatever apartment i has to say
  const open = i === S.open && !S.change; S.shown = i; const said = await words.tell(i, open || (i === S.open), { story: $('story'), hint: $('hint'), makers: $('makers') }, S.now.minute); if (!said || S.shown !== i || S.mode !== 'near') return; $('goto').textContent = S.away ? 'חזרה לעכשיו' : 'כל המגדל'; paint(i); layout();
}

/* ---------- moving about ---------- */
function flyTo(z, ms) { S.zoomFrom = S.zoom; S.zoomTo = z; S.zoomAt = sec(); S.zoomMs = calm ? 1 : ms; }
function goNear(i, ms = 2600) {
  if (S.lapse) stopLapse(); const a = mod(i - S.pos - S.spin / 6 + 30, 60) - 30; S.turn = { from: S.pos * 6 + S.spin, by: a * 6, at: sec(), ms: calm ? 1 : ms * .8 }; S.pos = i; S.posTo = null; S.spin = 0; S.away = i !== S.open; S.idle = sec(); S.mode = 'near'; setView('near'); tell(i); flyTo(1, ms);
}
function goFar(ms = 2300) { S.mode = 'far'; S.away = false; S.posTo = null; setView('far'); flyTo(0, ms); S.turn = null; if (S.pos !== S.open) { const a = mod(S.open - S.pos + 30, 60) - 30; S.turn = { from: S.pos * 6, by: a * 6, at: sec(), ms: calm ? 1 : ms }; S.pos = S.open; } }
function backToNow() { S.away = false; S.vel = 0; slideTo(S.open); tell(S.open); }
function slideTo(i, ms) { if (Math.abs(i - S.pos) > 12) { const j = i; S.pos = j - Math.sign(j - S.pos) * 6; } S.posFrom = S.pos; S.posTo = i; S.posAt = sec(); S.posMs = calm ? 1 : ms || clamp(500 + Math.abs(i - S.pos) * 220, 500, 1700); }

/* the minute changes: old shutters close, the lens slides one door on, new shutters open */
function minuteChanged(m) {
  const old = S.open, by = mod(m - old + 30, 60) - 30; S.open = m; S.change = { old, at: sec(), swapped: false }; $('farTime').textContent = hhmm(m);
  if (S.mode === 'near' && S.away && Math.round(S.posTo ?? S.pos) === m) S.away = false;                          // someone waited at this very door
  if (S.mode === 'near' && !S.away && Math.abs(m - S.pos) > 12) { goFar(calm ? 1 : 1900); setTimeout(() => { if (S.mode === 'far' && !S.lapse && !S.drag && !$('sheet').open) goNear(S.open, 3200); }, calm ? 900 : 4200); }   // midnight, or the page slept: out, and in again below
  else if (S.mode === 'near' && !S.away) setTimeout(() => { if (S.mode === 'near' && !S.away && S.open === m) slideTo(m, 1300); }, calm ? 0 : 700);
  else if (S.mode === 'near') tell(S.shown);                                                                   // "in five minutes" has become four
  else if (!S.spin) { S.pos = m; S.turn = { from: old * 6, by: by * 6, at: sec() + .6, ms: calm ? 1 : 1500 }; }
  else { S.spin -= 6 * (m - S.pos); S.pos = m; }
  sound.chime(m % 60 ? -1 : m / 60); words.hour(Math.floor(((m + 5) % N) / 60)).catch(() => {});
}

/* a day in a minute */
function startLapse() { if (S.change) { tower.setOpen(S.change.old, 0); tower.setGlow(S.change.old, metGlow(S.change.old)); S.change = null; } S.posTo = null; S.lapse = { from: S.now.minute, at: sec() }; const d = new Date(); clock.lapse = { from: +d, start: performance.now(), ms: 60000 }; S.trail = new Map(); S.mode = 'far'; S.away = false; S.turn = null; flyTo(0, 1600); setView('lapse'); $('farText').textContent = 'יממה שלמה בדקה אחת. האור עובר בכל 1,440 הדירות.'; room.group.visible = false; U.uCur.value = -99; }
function stopLapse() { if (!S.lapse) return; clock.lapse = null; S.lapse = null; for (const i of S.trail.keys()) { tower.setGlow(i, metGlow(i)); tower.setOpen(i, 0); } S.now = clock.read(); S.open = S.now.minute; S.pos = S.open; S.spin = 0; S.change = null; furnish(S.open); setView('far'); $('farText').textContent = words.intro; $('farTime').textContent = hhmm(S.open); }

/* one door to either side */
function step(d) { const to = clamp(Math.round(S.posTo ?? S.pos) + d, 0, N - 1); S.away = to !== S.open; S.idle = sec(); S.knows = true; slideTo(to, 420); sound.pluck(to); tell(to); }

/* ---------- hands ---------- */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let ptr = new Map();
canvas.addEventListener('pointerdown', e => { if (body.dataset.state !== 'ready') return; try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic event */ } ptr.set(e.pointerId, e); S.drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: sec(), moved: false, last: e.clientX, lt: sec(), from: Math.round(S.posTo ?? S.pos) }; S.vel = 0; });
canvas.addEventListener('pointermove', e => { const d = S.drag; if (!d || !ptr.has(e.pointerId)) return; const dx = e.clientX - d.last, t = sec(); if (Math.abs(e.clientX - d.x0) > 7 || Math.abs(e.clientY - d.y0) > 12) d.moved = true; if (!d.moved) return; d.last = e.clientX; S.idle = t; S.knows = true;
  if (S.mode === 'near' && S.zoom > .9) { const di = dx / (view.pxPerTile * 16); S.posTo = null; const before = Math.round(S.pos); S.pos = clamp(S.pos + di, 0, N - 1); S.vel = .7 * S.vel + .3 * di / Math.max(.008, t - d.lt); const after = Math.round(S.pos); if (after !== before) { S.away = after !== S.open; sound.pluck(after); tell(after); } }
  else if (S.mode === 'far') { S.spin += dx * .32; S.turn = null; S.vel = .7 * S.vel + .3 * dx * .32 / Math.max(.008, t - d.lt); } d.lt = t; });
const up = e => { ptr.delete(e.pointerId); const d = S.drag; if (!d) return; S.drag = null; S.idle = sec(); if (S.idle - d.lt > .08) S.vel = 0; if (d.moved) { if (S.mode === 'near') { const end = S.pos + S.vel * .18, by = end - d.from, to = clamp(Math.abs(by) > .28 && Math.abs(by) < .5 ? d.from + Math.sign(by) : Math.round(end), 0, N - 1); slideTo(to, 420); if (to !== S.shown) { S.away = to !== S.open; tell(to); } } return; }
  if (e.type === 'pointercancel') return; ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
  if (S.mode === 'near' && S.zoom > .9) { const x = e.clientX / S.stage; if (x < .17) step(1); else if (x > .83) step(-1); else if (!S.away) { room.hop(sec()); sound.pluck(S.open, .2); } return; } if (S.lapse) return;
  ray.ray.origin.copy(cam.position); ray.ray.direction.set(ndc.x, ndc.y, .5).unproject(cam).sub(cam.position).normalize(); const i = tower.pick(ray.ray.origin, ray.ray.direction); if (i < 0) return; const near = cell(S.open), hit = Math.abs(i - S.open) < 2 || Math.abs(Math.floor(i / 60) - Math.floor(S.open / 60)) <= 1 && Math.abs(mod(i - S.open + 30, 60) - 30) < 2; goNear(hit ? S.open : i); };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', e => { e.preventDefault(); if (S.lapse) return; if (S.mode === 'far' && e.deltaY < -4) goNear(S.open); else if (S.mode === 'near' && e.deltaY > 4 && S.zoom > .95) goFar(); }, { passive: false });
addEventListener('keydown', e => {
  if ($('sheet').open || e.altKey || e.ctrlKey || e.metaKey) return; const d = e.key === 'ArrowRight' ? -1 : e.key === 'ArrowLeft' ? 1 : 0;
  if (e.key === 'Escape') { if (S.lapse) stopLapse(); else if (S.mode === 'near') goFar(); } else if (d && S.mode === 'near') { e.preventDefault(); step(d); } else if (e.key === 'Enter' && e.target === canvas && S.mode === 'far' && !S.lapse) goNear(S.open);
});

$('goto').onclick = () => { if (S.lapse) stopLapse(); else if (S.mode === 'far') goNear(S.open); else if (S.away) backToNow(); else goFar(); };
$('lapse').onclick = () => { if (!S.lapse) startLapse(); };
$('sound').onclick = async () => { const on = await sound.toggle(); $('sound').setAttribute('aria-pressed', on); $('sound').textContent = on ? 'השתקה' : 'צליל'; };
$('book').onclick = () => words.book($('sheet'), $('sheetTitle'), $('sheetBody'));
$('makers').onclick = () => words.makers($('sheet'), $('sheetTitle'), $('sheetBody'), S.shown);
$('closeSheet').onclick = () => $('sheet').close();
met.onchange = () => { for (const i of met.list()) if (i !== S.open) tower.setGlow(i, metGlow(i)); };

/* ---------- every frame ---------- */
let frames = 0, slow = 0, lastT = 0, lastDraw = 0;
function frame() {
  requestAnimationFrame(frame); const t = sec(), dt = Math.min(.1, t - lastT); lastT = t; if (document.hidden) return;
  const busy = S.drag || S.lapse || S.change || S.turn || S.posTo !== null || Math.abs(S.vel) > .02 || S.zoom > 0 && S.zoom < 1 || S.zoomTo !== S.zoom || frames < 30; if (!busy && t - lastDraw < 1 / 32) return;
  const cost = t - lastDraw; lastDraw = t; if (busy && frames > 40 && cost < .25) { slow = slow * .94 + cost * .06; if (slow > .034 && S.dpr > 1.05) { S.dpr = Math.max(1, S.dpr * .82); slow = .016; layout(); } }
  S.now = clock.read(); const { minute, second, exact, date } = S.now, night = U.uNight.value; U.uTime.value = t;
  if (!S.lapse && minute !== S.open) minuteChanged(minute);

  // the lens
  const z = clamp((t - S.zoomAt) * 1000 / S.zoomMs, 0, 1); S.zoom = z >= 1 ? S.zoomTo : S.zoomFrom + (S.zoomTo - S.zoomFrom) * z;
  if (S.posTo !== null) { const k = clamp((t - S.posAt) * 1000 / S.posMs, 0, 1); S.pos = S.posFrom + (S.posTo - S.posFrom) * ease(k); if (k >= 1) { S.pos = S.posTo; S.posTo = null; } }
  if (S.mode === 'far' && !S.drag && Math.abs(S.vel) > .5) { S.spin += S.vel * dt; S.vel *= Math.exp(-dt * 2.2); } else if (!S.drag) S.vel = 0;
  if (S.mode === 'far' && !S.drag && S.spin && t - S.idle > 9 && !S.lapse) { S.spin = mod(S.spin + 180, 360) - 180; S.spin *= Math.exp(-dt * 1.4); if (Math.abs(S.spin) < .05) S.spin = 0; }
  if (S.mode === 'near' && S.away && !S.drag && t - S.idle > 90) backToNow();
  let nudge = 0; if (S.mode === 'near' && !S.knows && !calm && !S.away && S.zoom === 1 && !q.has('still')) { S.nudgeAt = S.nudgeAt || t + 5; const k = (t - S.nudgeAt) / 1.9; if (k > 1) S.knows = true; else if (k > 0) nudge = .15 * Math.sin(k * Math.PI) ** 2; }
  let deg = (S.pos + nudge) * 6 + S.spin; if (S.turn) { const k = clamp((t - S.turn.at) * 1000 / S.turn.ms, 0, 1); deg = S.turn.from + S.turn.by * ease(k); if (k >= 1) S.turn = null; }

  sky.update(date, exact); view.apply(S.zoom, S.pos + nudge);
  if (S.zoom === 0 && !S.horizon) { S.horizon = true; const v = new THREE.Vector3(cam.position.x, cam.position.y, cam.position.z - 1e5).project(cam); const y = Math.round((1 - v.y) / 2 * innerHeight); document.documentElement.style.setProperty('--horizon', `${y}px`); document.documentElement.style.setProperty('--fade', `${Math.max(14, (S.farTop || 0) - y - 8)}px`); } sky.S.uAspect.value = cam.aspect; sky.S.uTan.value = view.tan; sky.S.uShift.value.set(...view.shift);
  const far = S.zoom < .985; world.group.visible = sky.mesh.visible = far;

  // a day in a minute: a light runs up the ramp and leaves a tail
  let beam = second;
  U.uRun.value = S.lapse ? exact : -999;
  if (S.lapse) { const i = Math.floor(exact), T = S.trail; deg = S.lapse.from * 6 + (t - S.lapse.at) * 7; $('farTime').textContent = hhmm(minute); for (let k = 0; k < 4; k++) T.set(mod(i - k, N), t); for (const [j, at] of T) { const v = Math.max(0, 1 - (t - at) / 1.7); tower.setGlow(j, Math.max(metGlow(j), v)); tower.setOpen(j, Math.min(1, v * 1.6)); if (v <= 0) T.delete(j); }
    beam = mod(-(deg / 6 - exact), 60); if (i % 5 === 0 && S.lapse.note !== i) { S.lapse.note = i; sound.pluck(i, .10); } if (performance.now() - clock.lapse.start >= clock.lapse.ms) { stopLapse(); } }
  const rot = deg * TAU / 360; tower.group.rotation.y = rot; tower.group.updateMatrixWorld();

  // shutters
  const ch = S.change; let amt = 1;
  if (ch) { const k = t - ch.at, close = calm ? (k > .05 ? 1 : 0) : ease(clamp(k / .7, 0, 1)); if (k < .75 && !calm) tower.setOpen(ch.old, 1 - close); else { if (!ch.swapped) { ch.swapped = true; tower.setOpen(ch.old, 0); tower.setGlow(ch.old, metGlow(ch.old)); furnish(S.open); if (S.mode === 'near' && !S.away) tell(S.open); } } amt = calm ? 1 : ease(clamp((k - 1.7) / 1.0, 0, 1)); if (k > 2.75) S.change = null; }
  if (!S.lapse) { tower.setOpen(S.open, amt); tower.setGlow(S.open, 1); }
  const c = cell(S.open), a = c.a + rot, R = c.r + 1.1 * c.u, wy = c.y + (WIN_Y + WIN_H / 2) * c.u; U.uWin.value.set(Math.sin(a) * R, wy, Math.cos(a) * R, S.lapse ? 0 : (.10 + .85 * night) * amt);
  { const H = world.halo.u, v = S.lapse ? c : c, li = S.lapse ? exact : S.open, lc = cell(li), la = lc.a + rot, lr = lc.r + .35, front = Math.cos(la); H.uPos.value.set(Math.sin(la) * lr, lc.y + (WIN_Y + WIN_H / 2) * lc.u, Math.cos(la) * lr); H.uSize.value = (S.lapse ? 3 : 2.1) + .25 * Math.sin(t * 2.4) * (calm ? 0 : 1); H.uA.value = clamp(1 - S.zoom * 1.7, 0, 1) * (.42 + .55 * night) * amt * clamp(front * 4, 0, 1); if (S.lapse) U.uWin.value.set(H.uPos.value.x, H.uPos.value.y, H.uPos.value.z, .9 * clamp(front * 4, 0, 1)); }
  room.update(t, night, calm); signs.update(S.pos + nudge, S.zoom, S.open, met, night);
  if (S.mode === 'near' && !S.away && !S.change && S.zoom > .97) { S.metAt = S.metAt || t; if (t - S.metAt > 1.5 && words.get(S.open) && met.add(S.open)) tell(S.open); } else S.metAt = 0;
  world.update({ exact, second: beam, rot, time: t, calm, zoom: S.zoom });
  sound.tick(S.mode === 'near' ? Math.round(S.pos) : S.open, night, S.mode === 'near' && S.zoom > .5 && !S.lapse);
  if (frames % 90 === 0 && S.mode === 'near') paint(S.shown < 0 ? S.open : S.shown);
  gl.render(scene, cam); window.__frames = ++frames; if (q.has('still') && frames > 6) gl.render = () => {};
}
await furnish(S.open); layout(); words.intro = $('farText').textContent; body.dataset.state = 'ready'; S.zoomAt = -9;
if (q.get('view') === 'near') { S.pos = S.open; S.mode = 'near'; S.zoom = S.zoomFrom = S.zoomTo = 1; setView('near'); await tell(S.open); } else if (q.get('view') === 'lapse') startLapse(); else if (!q.has('still')) setTimeout(() => { if (S.mode === 'far' && !S.lapse && !S.drag && !S.spin && !$('sheet').open) goNear(S.open, 3600); }, calm ? 1200 : met.count ? 2200 : 3800);
frame();
if (q.has('dev')) window.tower = { S, goNear, goFar, startLapse, met, view, tell, words, room, gl };
}
