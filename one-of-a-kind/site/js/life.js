// What an animal wants. Each sentence that can appear on its label is written here as something it does.
import { TAU, clamp, wrap, mix } from './beast.js';
import { JOINTS } from './genes.js';
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export class Life {
  constructor(b, w, rec) {
    Object.assign(this, { b, w, rec, g: b.g, name: 'idle', t: 0, wait: 2, eye: 0, joy: 0, wrong: 0, cool: 4, calls: 0, since: 9, path: null }); const g = b.g;
    this.sleepAfter = g.sleepy > .68 ? 9 : g.sleepy < .2 ? 150 : mix(48, 22, g.sleepy); b.onstep = () => w.sound?.step(b); b.thud = () => { w.dust(b.x, b.y, 26, 70, g.R); w.sand.stamp(b.x, b.y, b.px[8], b.py[8], g.R * .8, 2.2, 1.6, 1); w.sound?.puff(b, .5); };
  }
  get trust() { return this.rec.t; }
  warm(v) { this.rec.t = clamp(this.rec.t + v, 0, 1); this.w.changed?.(this); }
  go(name, o = {}) {
    const b = this.b; this.last = this.name; this.name = name; this.t = 0; Object.assign(b, { goal: null, pace: 0, spin: 0, wagTo: 0, frillTo: 0, wideTo: .5, lidTo: 0, tuckTo: 0, sinkTo: 0 }); Object.assign(this, o);
    if (name === 'idle') { this.wait = this.w.r.in(1.2, 4.5) * (this.g.sleepy > .68 ? 1.6 : 1); this.eye = 0; }
    if (name === 'sleep') this.curl(); if (name === 'enjoy') this.joy = 0; if (name === 'hide') { b.sinkTo = 1; this.under = mix(6, 1.8, this.g.bold) * (1 - this.trust * .5); this.w.dust(b.x, b.y, 30, 70, this.g.R); this.w.sound?.puff(b, 1); }
  }
  walk(p, pace, near = 16) { const b = this.b; b.goal = p; b.pace = pace; return far(b, p) < near; }
  spot(m = 0) { const w = this.w, q = Math.min(90, w.W * .16) + m; let p; for (let i = 0; i < 9; i++) if (!this.covered(p = { x: w.r.in(q, w.W - q), y: w.r.in(w.top + 40, w.bottom - 30) })) break; return p; }
  covered(p, m = 0) { const k = this.w.keep; return !!k && p.x > k.x + m && p.y > k.y + m; }        // behind the label is not a place to stand

  think(dt) {
    const b = this.b, w = this.w, f = w.finger; this.t += dt; this.cool -= dt; this.since += dt; if (this.soon && (this.soon.t -= dt) < 0) { const p = this.soon.path; this.soon = null; if (this.name === 'idle' || this.name === 'wander') return this.follow(p); }
    // a finger resting on the sand draws the curious ones; a pouncer cannot help itself
    if (f && !f.beast && (this.name === 'idle' || this.name === 'wander')) { const d = far(f, b); if (d < 280) b.look = f; if (this.g.quirk === 'pouncer' && this.cool < 0 && d > 50 && d < 210 && f.age > .5) return this.go('stalk', { prey: f }); if (f.still > .7 && d < 420 && (this.g.bold + this.trust > .45 || this.g.quirk === 'stayer')) return this.go('come', { p: { x: f.x, y: f.y } }); }
    b.thirdTo = this.name === 'watch' || this.name === 'flee' || this.name === 'hide' || this.name === 'hatch' || f && this.near(f.x, f.y) < 110 ? 1 : 0;
    this[this.name](dt); if (b.goal && this.name !== 'leave') { const p = b.goal = { x: clamp(b.goal.x, 26, w.W - 26), y: clamp(b.goal.y, w.top, w.bottom) }, k = w.keep; if (this.covered(p)) p.x - k.x < p.y - k.y ? p.x = k.x : p.y = k.y; }
  }

  idle(dt) {
    const b = this.b, w = this.w; if (w.egg && !w.egg.open && !w.calm) return this.go('watch', { place: null }); if (b.y > w.bottom + 6 || b.y < w.top - 6 || b.x < 20 || b.x > w.W - 20 || this.covered(b, 10)) return this.go('wander', { p: this.spot() }); if (w.quiet > this.sleepAfter) return this.go('sleep');
    if ((this.eye -= dt) < 0) { this.eye = w.r.in(.9, 2.8); const o = w.lives.find(l => l !== this && far(l.b, b) < 200), c = w.r(); b.look = c < .42 ? null : c < .7 && o ? o.b : { x: b.x + w.r.in(-200, 200), y: b.y + w.r.in(-160, 160), z: 30 }; if (o && c < .7 && far(o.b, b) < 110 && w.r.yes(.4)) w.say(this, 'ask'); }
    if (this.t > this.wait && !w.calm) { if (this.g.quirk === 'digger' && w.r.yes(.4)) this.go('dig', { p: this.spot() }); else this.go('wander', { p: this.spot() }); }
  }
  wander() { const w = this.w; if (w.egg && !w.egg.open) return this.go('watch', { place: null }); if (this.t < .1) this.b.look = this.p; if (this.walk(this.p, this.g.speed * .5, 22) || this.t > 7 || w.quiet > this.sleepAfter) this.go('idle'); }

  // A line in the sand: walk to its start, then along it.
  follow(path) { if (this.g.quirk === 'backwards') path = path.slice().reverse(); this.b.look = null; this.go('trail', { path, i: 0, thought: false, total: path.length }); this.w.say(this, 'ask'); }
  trail() {
    const b = this.b, p = this.path; while (this.i < p.length && far(b, p[this.i]) < 19) this.i++; if (this.i >= p.length || this.t > 9 + p.length * .32) { this.warm(.02); this.w.say(this, 'happy'); this.go('idle'); b.look = null; this.eye = 2.2; this.wait = 3; this.w.walked?.(this); return; }
    if (this.g.quirk === 'thinker' && !this.thought && this.i > this.total * .45) return this.go('ponder');
    b.look = p[Math.min(p.length - 1, this.i + 5)]; this.walk(p[Math.min(p.length - 1, this.i + 1)], this.g.speed * (this.i ? 1 : 1.35), 0);
  }
  // the thinker stops halfway, looks up, looks aside, looks at you, and goes on
  ponder() { const b = this.b; b.look = this.t < 1 ? { x: b.x + 60, y: b.y - 200, z: 40 } : this.t < 1.9 ? { x: b.x - 160, y: b.y - 60, z: 40 } : null; if (this.t > 2.7) this.go('trail', { thought: true }); }
  come() { const b = this.b, d = far(b, this.p); b.look = this.w.finger || this.p; if (d < 52 || this.t > 6) { b.goal = null; b.pace = 0; if (!this.sniffed) { this.sniffed = true; this.w.say(this, 'ask'); this.t = 4.6; } if (this.t > 6) { this.sniffed = false; this.go(this.g.quirk === 'stayer' ? 'stay' : 'idle', { p: this.p }); } } else this.walk(this.p, this.g.speed * .8); }
  stay() { const b = this.b; b.look = this.t % 6 < 3.4 ? this.p : null; if (far(b, this.p) > 40 && this.t < 8) this.walk(this.p, this.g.speed * .8); else { b.goal = null; b.pace = 0; } if (this.t > 16) this.go('idle'); }

  /* ---------- touch ---------- */
  // along: 1 when the finger goes from head to tail, -1 the other way
  pet(along, speed, dt, f) {
    const b = this.b; this.since = 0; if (this.name === 'sleep') { if ((this.joy += dt) > .5) this.wake(); return; } if (['hide', 'flee', 'hatch', 'stalk', 'pounce'].includes(this.name)) return; if (this.name !== 'enjoy') this.go('enjoy');
    if (along < -.4 && speed > 70) { this.wrong += dt; if (this.wrong > .32) { this.wrong = -1.1; b.shake = .8; b.look = null; this.w.say(this, 'no'); } } else { this.wrong = Math.max(0, this.wrong - dt); this.joy += dt * (speed > 20 ? 1 : .6); this.warm(dt * (.03 + .03 * this.g.cuddly)); this.w.petted?.(this); } b.look = f;
  }
  enjoy() { const b = this.b, cross = this.wrong < 0; if (cross) this.wrong += 1 / 60; b.wagTo = cross ? 0 : 1; b.lidTo = cross ? .3 : .56; b.tuckTo = cross ? 0 : .3; b.wideTo = cross ? .3 : .9; if (this.since > .8) { const j = this.joy; if (this.g.quirk === 'circles' && j > 1.3) this.go('circles', { c: { x: clamp(b.x, 90, this.w.W - 90), y: clamp(b.y, this.w.top + 60, this.w.bottom - 60) }, a: this.w.r() * TAU }); else { this.go('idle'); b.look = null; this.eye = 1.6; } if (j > .8) this.w.say(this, 'happy'); } }
  circles(dt) { const r = Math.max(52, this.g.L * .3); this.a += dt * this.g.speed * 1.5 / r; this.walk({ x: this.c.x + Math.cos(this.a) * r, y: this.c.y + Math.sin(this.a) * r }, this.g.speed * 1.6, 0); this.b.wideTo = 1; this.b.look = null; if (this.t > 2.6 * TAU * r / (this.g.speed * 1.5)) { this.go('idle'); this.b.shake = .7; } }
  tap(x, y) {
    const b = this.b, d = far(b, { x, y }); if (this.name === 'sleep') { if (this.near(x, y) < 70) this.wake(); return; } if (['flee', 'hatch', 'leave', 'dance'].includes(this.name)) return; if (this.name === 'hide') { if (this.near(x, y) < 50) this.t = Math.min(this.t, .5); return; }
    this.calls = this.since2 !== undefined && this.w.now - this.since2 < 1 ? this.calls + 1 : 1; this.since2 = this.w.now; if (this.calls > 2 && this.g.quirk === 'dancer' && d < 330) { this.calls = 0; return this.go('dance'); }
    if (d < 420 && (this.name === 'idle' || this.name === 'wander' || this.name === 'stay')) { b.look = { x, y }; if (this.g.bold + this.trust > .3 || this.g.quirk === 'stayer') this.go('come', { p: { x, y }, sniffed: false }); }
  }
  touches(x, y, more = 13) { const b = this.b; for (let i = 0; i < JOINTS; i++) if (Math.hypot(b.px[i] - x, b.py[i] - y) < b.j[i * 4 + 3] + more + this.g.fin * .5) return true; return false; }
  tailward(x, y) { const b = this.b; let k = 0, m = 1e9; for (let i = 0; i < JOINTS; i++) { const d = Math.hypot(b.px[i] - x, b.py[i] - y); if (d < m) { m = d; k = i; } } const p = Math.max(0, k - 2), q = Math.min(JOINTS - 1, k + 2), dx = b.px[q] - b.px[p], dy = b.py[q] - b.py[p], n = Math.hypot(dx, dy) || 1; return { x: dx / n, y: dy / n }; }
  near(x, y) { let m = 1e9; for (let i = 0; i < JOINTS; i += 2) m = Math.min(m, Math.hypot(this.b.px[i] - x, this.b.py[i] - y)); return m; }
  scare(x, y) {
    const b = this.b; if (['flee', 'hatch', 'leave', 'pounce'].includes(this.name)) return false; if (this.name === 'hide') { this.t = Math.min(this.t, .8); return false; }
    const behind = this.g.back && Math.abs(wrap(Math.atan2(y - b.y, x - b.x) - b.dir)) > 1.7; b.look = { x, y }; b.wideTo = 1; if (behind || this.g.bold > .7 || this.trust > .8 && this.w.r.yes(.6)) { if (this.name === 'sleep') this.wake(); b.blinking = 1; b.frillTo = 1; if (this.name === 'idle') this.t = 0; return false; }
    const a = Math.atan2(b.y - y, b.x - x); this.go('flee', { from: { x: b.x, y: b.y }, p: { x: b.x + Math.cos(a) * 220, y: b.y + Math.sin(a) * 220 } }); this.w.say(this, 'scared'); this.warm(-.015); return true;
  }
  flee() { this.b.frillTo = 1; this.b.wideTo = 1; this.b.look = null; this.walk(this.p, Math.max(190, this.g.speed * 2.2), 0); if (this.t > .5 && (far(this.b, this.from) > 62 || this.t > 1.2)) this.go('hide'); }
  hide(dt) {
    const b = this.b, w = this.w; b.sinkTo = 1; b.lidTo = this.t < 1 ? .9 : .1; b.wideTo = 1; b.look = w.finger || (this.t % 2.4 < 1.2 ? { x: b.x - 90, y: b.y, z: 30 } : { x: b.x + 90, y: b.y, z: 30 }); if (!this.heaped && b.sink > .75) { this.heaped = true; this.heap(1); }
    if (w.finger && far(w.finger, b) < 120) this.t = Math.min(this.t, this.under - .8); if (this.t > this.under) this.rise();
  }
  heap(k) { const b = this.b; for (let i = 0; i < JOINTS; i += 2) this.w.sand.stamp(b.px[i], b.py[i], b.px[i], b.py[i], Math.max(6, b.j[i * 4 + 3] * 1.25), -(2.5 + b.j[i * 4 + 3] * .13) * k, 0, .5); }
  rise() { const b = this.b; this.heaped = false; this.go('idle'); b.look = null; this.eye = 2; b.shake = 1.1; for (let i = 0; i < JOINTS; i += 5) this.w.dust(b.px[i], b.py[i], 9, 55, 10); this.w.sound?.puff(b, .7); this.w.rose?.(this); }
  dig(dt) { const b = this.b, w = this.w; b.sinkTo = .97; b.lidTo = .4; b.look = null; if (this.t > .7) { if ((this.mole = (this.mole || 0) - dt) < 0) { this.mole = .07; const i = 3; w.sand.stamp(b.px[i], b.py[i], b.px[i], b.py[i], this.g.R * 1.05, -4.2, 0, 1.2); if (w.r.yes(.3)) w.dust(b.x, b.y, 2, 40, 8); } if (this.walk(this.p, this.g.speed * .85, 24) || this.t > 6) this.rise(); } }

  /* ---------- odd habits ---------- */
  stalk() { const b = this.b, f = this.w.finger || this.prey; b.look = f; b.tuckTo = .75; b.wagTo = .7; b.wideTo = 1; b.goal = f; b.pace = 6; if (this.t > .75) { const d = Math.min(230, far(b, f)), a = Math.atan2(f.y - b.y, f.x - b.x); this.go('pounce', { p: { x: b.x + Math.cos(a) * d, y: b.y + Math.sin(a) * d } }); b.dir = a; b.vel = d / .62; b.hopV = 192; b.hop = .1; this.w.say(this, 'happy'); this.cool = 9; } }
  pounce() { const b = this.b; b.tuckTo = 0; if (b.hop > 0) { b.goal = this.p; b.pace = b.vel; } else if (this.t > .3) { b.goal = null; b.pace = 0; b.vel *= .8; if (this.t > 1.1) { this.go('idle'); b.look = null; this.eye = 2; } } }
  dance() { const b = this.b; b.wagTo = 1; b.lidTo = .3; b.frillTo = 1; b.look = null; b.spin = 6 * Math.sin(this.t * 4.6); if (!b.hop && this.t % .44 < .03) { b.hopV = 92; b.hop = .1; } if (this.t % .88 < 1 / 60) this.w.say(this, 'happy'); if (this.t > 4) { this.warm(.03); this.go('idle'); } }
  watch(dt) {
    const b = this.b, w = this.w, e = w.egg; if (!e || e.open) return this.go('idle'); if (!this.place) { const k = w.lives.indexOf(this), a = Math.atan2(b.y - e.y, b.x - e.x) + (w.lives.length > 1 ? (k % 2 ? .35 : -.35) * k : 0), r = Math.min(150, w.W * .33) + this.g.R; this.place = { x: e.x + Math.cos(a) * r, y: e.y + Math.sin(a) * r }; }
    if (this.arrived || this.walk(this.place, this.g.speed * .7, 20) || this.t > 6) { this.arrived = true; const da = Math.abs(wrap(Math.atan2(e.y - b.y, e.x - b.x) - b.dir)); if (da > .3) { b.goal = e; b.pace = 9; } else { b.goal = null; b.pace = 0; } b.look = e; b.wideTo = .6 + .4 * e.p; if (e.beat > .95 && e.p > .5) b.blinking = 1; } if (w.quiet > this.sleepAfter * 1.4) this.go('sleep');
  }

  /* ---------- sleep ---------- */
  curl() { const b = this.b, g = this.g, w = this.w, r = g.L * b.grow / TAU * 1.12, long = g.L / g.R > 6.5, s = [-1, 1].map(s => ({ s, x: b.x - Math.sin(b.dir) * s * r, y: b.y + Math.cos(b.dir) * s * r })).sort((a, c) => Math.hypot(a.x - w.W / 2, a.y - w.H / 2) - Math.hypot(c.x - w.W / 2, c.y - w.H / 2))[0]; this.ring = long && g.quirk !== 'peeker' && !w.calm ? { ...s, r, path: 0 } : null; }
  sleep(dt) {
    const b = this.b, g = this.g, k = this.ring; b.look = null; if (k && k.path < g.L * .97 && this.t < 22) { const at = Math.atan2(b.y - k.y, b.x - k.x), a = at + k.s * .5, out = k.r + (k.r - Math.hypot(b.x - k.x, b.y - k.y)) * 1.5; k.path += b.vel * dt; b.lidTo = .5; this.walk({ x: k.x + Math.cos(a) * out * 1.12, y: k.y + Math.sin(a) * out * 1.12 }, g.speed * .42, 0); return; }
    b.goal = null; b.pace = 0; b.tuckTo = 1; if (g.quirk === 'peeker') { b.sinkTo = 1; b.lidTo = .42; if (!this.heaped && b.sink > .75) { this.heaped = true; this.heap(.8); } } else b.lidTo = 1; if ((this.snore = (this.snore || 0) - dt) < 0 && b.lid > .8) { this.snore = TAU / 1.5; this.w.sound?.breathe(b); }
  }
  wake() { const peek = this.g.quirk === 'peeker', b = this.b; this.joy = 0; if (peek) return this.rise(); this.go('idle'); b.look = null; this.eye = 2.4; b.shake = .5; b.blinking = 1; this.w.say(this, 'ask'); }

  /* ---------- coming and going ---------- */
  hatch(dt) { const b = this.b; b.grow = mix(.4, 1, 1 - (1 - clamp(this.t / 1.25, 0, 1)) ** 3); b.look = null; b.wideTo = 1; b.lidTo = this.t < .5 ? .7 : 0; if (this.t > .55 && !this.shook) { this.shook = true; b.shake = 1.3; this.w.dust(b.x, b.y, 24, 60, 14); } if (this.t > 1.3) b.grow = 1; if (this.t > 1.5 && !this.hi) { this.hi = true; this.w.say(this, 'hello'); } if (this.t > 3.4) this.go('idle'); }
  enter() { if (this.walk(this.p, this.g.speed * .8, 24) || this.t > 9) { this.go('idle'); this.b.look = null; this.eye = 2; } }
  leave() { if (this.walk(this.p, this.g.speed * 1.1, 30) || this.t > 14) this.gone = true; }
}
