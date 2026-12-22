// One animal: a chain of joints that follows its head, feet that plant and step, and the parts drawn from them.
// It knows how to move. What it wants is decided in life.js.
import { JOINTS, random } from './genes.js';

export const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => a - TAU * Math.round(a / TAU), mix = (a, b, t) => a + (b - a) * t, ease = (dt, k) => 1 - Math.exp(-dt * k), smooth = t => t * t * (3 - 2 * t);
const dim = (c, k) => [c[0] * k, c[1] * k, c[2] * k], blend = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

// Tapered limbs and round lumps, collected for one animal and handed to the graphics card in two goes.
export class Parts {
  constructor() { this.l = new Float32Array(16 * 260); this.b = new Float32Array(20 * 120); this.clear(); }
  clear() { this.nl = this.nb = 0; }
  limb(ax, ay, az, ar, bx, by, bz, br, ca, cb = ca, gloss = .2, bands = 0) { if (this.nl < 260) this.l.set([ax, ay, az, ar, bx, by, bz, br, ca[0], ca[1], ca[2], gloss, cb[0], cb[1], cb[2], bands], this.nl++ * 16); }
  blob(x, y, z, r, col, { ax = 1, ay = 0, sx = 1, sy = 1, sz = 1, kind = 0, gx = 0, gy = 0, gz = 1, lid = 0, pupil = 0, k = .2, seed = 0 } = {}) { if (this.nb < 120) this.b.set([x, y, z, r, ax, ay, sx, sy, col[0], col[1], col[2], kind, gx, gy, gz, lid, sz, pupil, k, seed], this.nb++ * 20); }
}

export class Beast {
  constructor(g, sand, x, y, dir = -Math.PI / 2, grow = 1) {
    Object.assign(this, { g, sand, x, y, dir, grow, t: 0, vel: 0, turn: 0, phase: 0, sink: 0, sinkTo: 0, lid: 0, lidTo: 0, tuck: 0, tuckTo: 0, wag: 0, wagTo: 0, shake: 0, goal: null, pace: 0, look: null, gx: 0, gy: 0, gz: 1, blink: 2, blinking: 0, frill: 0, frillTo: 0, third: 1, thirdTo: 1, wide: .5, wideTo: .5, lagx: 0, lagy: 0, spin: 0, hop: 0, hopV: 0, onstep: null });
    this.r = random(g.seed + '/life'); this.t = this.r() * 50; this.px = new Float64Array(JOINTS); this.py = new Float64Array(JOINTS); this.j = new Float32Array(JOINTS * 4); const d = g.L * grow / (JOINTS - 1);
    for (let i = 0; i < JOINTS; i++) { this.px[i] = x - Math.cos(dir) * d * i; this.py[i] = y - Math.sin(dir) * d * i; }
    this.legs = []; for (let k = 0; k < g.pairs; k++) for (const side of [-1, 1]) { const f = g.pairs > 1 ? k / (g.pairs - 1) : 0; this.legs.push({ k, side, f, u: mix(g.from, g.to, f), lean: g.plan === 'walker' ? mix(.25, -.25, f) : mix(.72, -.62, f), x: 0, y: 0, z: 0, ox: 0, oy: 0, t: 1 }); }
    this.pose(); for (const l of this.legs) { const r = this.rest(l); l.x = r.x; l.y = r.y; } this.tailx = this.px[JOINTS - 1]; this.taily = this.py[JOINTS - 1];
    this.gene = { spike: this.r.in(.5, .9), horn: this.r.in(.35, .9), curl: this.r.in(-.4, .8) };
  }
  at(u) { const f = clamp(u, 0, 1) * (JOINTS - 1), i = Math.min(JOINTS - 2, Math.floor(f)), t = f - i, j = this.j, a = i * 4, b = a + 4, dx = j[b] - j[a], dy = j[b + 1] - j[a + 1], d = Math.hypot(dx, dy) || 1; return { x: mix(j[a], j[b], t), y: mix(j[a + 1], j[b + 1], t), z: mix(j[a + 2], j[b + 2], t), r: mix(j[a + 3], j[b + 3], t), fx: -dx / d, fy: -dy / d }; }   // f points to the head
  rest(l) { const a = this.at(l.u), s = l.side, lean = l.lean * (1 - this.tuck * .5), n = Math.cos(lean), f = Math.sin(lean), reach = a.r * .6 + this.g.leg * .7 * this.grow * (1 - this.tuck * .55); return { x: a.x + (-a.fy * s * n + a.fx * f) * reach, y: a.y + (a.fx * s * n + a.fy * f) * reach, a }; }
  free(l) { return this.g.pairs > 4 ? !this.legs.some(o => o !== l && o.t < .75 && (o.side === l.side ? Math.abs(o.k - l.k) === 1 : o.k === l.k)) : !this.legs.some(o => o.t < .8 && ((o.k + (o.side > 0)) & 1) !== ((l.k + (l.side > 0)) & 1)); }

  move(dt) {
    const g = this.g, s = this.sand; this.t += dt; let turn = 0, v = 0;
    if (this.goal) {
      const dx = this.goal.x - this.x, dy = this.goal.y - this.y, da = wrap(Math.atan2(dy, dx) - this.dir), top = 2 + this.pace / 42; turn = clamp(da * 4, -top, top); v = this.pace * clamp(1.3 - Math.abs(da) * .75, .14, 1);
    } else if (this.spin) turn = this.spin;
    this.turn += (turn - this.turn) * ease(dt, 9); this.vel += (v - this.vel) * ease(dt, v > this.vel ? 5 : 8); if (this.vel < .4 && !v) this.vel = 0; this.dir = wrap(this.dir + this.turn * dt);
    this.phase += TAU * this.vel * dt / (g.plan === 'slider' ? g.L * .4 : g.L * .5) + dt * .25; const swing = g.sway * Math.sin(this.phase) * Math.min(1, this.vel / 40); this.x += Math.cos(this.dir + swing) * this.vel * dt; this.y += Math.sin(this.dir + swing) * this.vel * dt;
    if (this.hop > 0 || this.hopV > 0) { this.hopV -= 620 * dt; this.hop = Math.max(0, this.hop + this.hopV * dt); if (!this.hop && this.hopV < 0) { this.hopV = 0; this.thud?.(); } }

    const d = g.L * this.grow / (JOINTS - 1), px = this.px, py = this.py; px[0] = this.x; py[0] = this.y; let prev = this.dir + swing + Math.PI; const loose = 1 - dt * .25 * Math.min(1, this.vel / 40);
    for (let i = 1; i < JOINTS; i++) { const a = Math.atan2(py[i] - py[i - 1], px[i] - px[i - 1]); prev += clamp(wrap(a - prev), -g.bend, g.bend) * loose; px[i] = px[i - 1] + Math.cos(prev) * d; py[i] = py[i - 1] + Math.sin(prev) * d; }

    const e = (k, sp) => { this[k] += (this[k + 'To'] - this[k]) * ease(dt, sp); }; e('sink', 3.2); e('tuck', 4); e('wag', 6); e('frill', 7); e('third', 9); e('wide', 4); this.shake = Math.max(0, this.shake - dt * 1.6);
    if ((this.blink -= dt) < 0) { this.blink = this.r.in(1.4, 5.2) * (this.r.yes(.18) ? .08 : 1); this.blinking = 1; } this.blinking = Math.max(0, this.blinking - dt * 6.5); this.lid += (this.lidTo - this.lid) * ease(dt, 7);
    let gx = 0, gy = 0, gz = 1; if (this.look) { const dx = this.look.x - this.x, dy = this.look.y - this.y, dz = this.look.z ?? 60, n = Math.hypot(dx, dy, dz) || 1; gx = dx / n; gy = dy / n; gz = Math.max(.42, dz / n); const m = Math.hypot(gx, gy, gz); gx /= m; gy /= m; gz /= m; } const q = ease(dt, 11); this.gx += (gx - this.gx) * q; this.gy += (gy - this.gy) * q; this.gz += (gz - this.gz) * q;
    this.lagx += (-Math.cos(this.dir) * this.vel * .006 - this.lagx) * ease(dt, 5); this.lagy += (-Math.sin(this.dir) * this.vel * .006 - this.lagy) * ease(dt, 5);
    this.pose();

    const sp = Math.max(this.vel, Math.abs(this.turn) * g.L * .28), time = clamp(g.leg * .5 / (sp + 40), .06, .2), stride = g.leg * .36 * this.grow, fx = Math.cos(this.dir), fy = Math.sin(this.dir), lead = this.vel * time * .9;
    for (const l of this.legs) {
      const r = this.rest(l); if (l.t < 1) { l.t = Math.min(1, l.t + dt / time); const k = smooth(l.t); l.x = mix(l.ox, r.x + fx * lead, k); l.y = mix(l.oy, r.y + fy * lead, k); l.z = Math.sin(Math.PI * l.t) * g.leg * .24; if (l.t >= 1) this.print(l); }
      else { const m = Math.hypot(r.x + fx * lead * .3 - l.x, r.y + fy * lead * .3 - l.y); if (m > stride * (this.vel < 8 ? .55 : 1) && (this.free(l) || m > stride * 2)) { l.ox = l.x; l.oy = l.y; l.t = 0; } if (m > g.leg * 2.4) { l.x = r.x; l.y = r.y; } }
    }
    const a = this.at(.97), m = Math.hypot(a.x - this.tailx, a.y - this.taily); if (m > 4) { if (m < 60 && this.sink < .5 && !this.hop) this.drag(this.tailx, this.taily, a.x, a.y); this.tailx = a.x; this.taily = a.y; }
  }
  shift(dx, dy) { this.x += dx; this.y += dy; for (let i = 0; i < JOINTS; i++) { this.px[i] += dx; this.py[i] += dy; } for (const l of this.legs) { l.x += dx; l.y += dy; l.ox += dx; l.oy += dy; } this.tailx += dx; this.taily += dy; this.pose(); }
  print(l) {                                             // a foot comes down: a pad, and toes if it has them. Of many legs only eight carry weight
    if (this.sink > .4 || this.hop || this.g.pairs > 5 && (l.k < 1 || l.k > 4)) return; const g = this.g, G = this.grow, S = this.sand, T = g.thick * G; this.onstep?.(l); if (g.plan === 'clicker') return S.stamp(l.x, l.y, l.x, l.y, 1.9, 2.4, .5, .4); S.stamp(l.x, l.y, l.x, l.y, Math.max(2.3, T * .72), 1.9, .45, .35);
    const w = l.w ?? this.dir; for (let i = 0; i < g.toes; i++) { const o = w + (i - (g.toes - 1) / 2) * .62; S.stamp(l.x + Math.cos(o) * T, l.y + Math.sin(o) * T, l.x + Math.cos(o) * T * 1.9, l.y + Math.sin(o) * T * 1.9, 1.35, 1.7, .25, .2); }
  }
  drag(x0, y0, x1, y1) { const g = this.g; if (g.plan === 'slider') this.sand.stamp(x0, y0, x1, y1, g.R * .72 * this.grow, 2.4, 1.3, .25); else if (g.plan === 'glider') this.sand.stamp(x0, y0, x1, y1, (g.R * .6 + g.fin * .5) * this.grow, 1.3, .9, .4); else if (g.plan === 'runner') this.sand.stamp(x0, y0, x1, y1, 1.9, 1.5, .4, .2); }

  pose() {                                               // joints as the graphics card sees them: breathing, wagging, sinking
    const g = this.g, n = JOINTS - 1, b = 1 + .022 * Math.sin(this.t * (this.lid > .9 ? 1.5 : 2.6)), quick = Math.min(1, this.vel / 60);
    for (let i = 0; i < JOINTS; i++) {
      const s = i / n, k = i * 4, r = g.R * g.shape[i] * this.grow * mix(1, b, Math.sin(Math.PI * s)), next = Math.min(n, i + 1), last = Math.max(0, i - 1), dx = this.px[next] - this.px[last], dy = this.py[next] - this.py[last], m = Math.hypot(dx, dy) || 1;
      const off = this.wag * Math.sin(this.t * 13 - s * 5) * s * s * 9 + this.shake * Math.sin(this.t * 46 - s * 4) * 4.5 + (g.plan === 'runner' ? Math.sin(this.phase * 2 - s * 6) * s * s * 7 * quick : 0); this.j[k] = this.px[i] - dy / m * off; this.j[k + 1] = this.py[i] + dx / m * off;
      const up = g.clear * this.grow * (1 - .8 * this.tuck) + r * g.flat + this.hop + (g.plan === 'walker' ? Math.sin(s * 11 - this.phase * 2) * 1.8 * quick : Math.abs(Math.sin(this.phase * 2)) * 1.6 * quick); this.j[k + 2] = this.sand.level(this.j[k], this.j[k + 1]) + mix(up, -(r * g.flat + 5), this.sink); this.j[k + 3] = r;
    }
  }
  eyes() {                                               // where the eyes sit: forward and sideways in head radii
    const n = this.g.eyes; return n === 1 ? [[.2, 0, 1]] : n === 2 ? [[.18, .6, 1], [.18, -.6, 1]] : n === 3 ? (this.g.back ? [[.18, .6, 1], [.18, -.6, 1], ['back', 0, .95]] : [[.05, .68, 1], [.05, -.68, 1], [.34, 0, 1.1]]) : n === 4 ? [[.42, .42, 1], [.42, -.42, 1], [-.22, .8, 1.12], [-.22, -.8, 1.12]] : [[.56, .3, .95], [.56, -.3, .95], [.12, .64, 1.1], [.12, -.64, 1.1], [-.42, .82, .95], [-.42, -.82, .95]];
  }
  parts(P) {
    const g = this.g, c = g.col, G = this.grow, up = 1 - this.sink, h = this.at(.07), fx = Math.cos(this.dir), fy = Math.sin(this.dir), sx = -fy, sy = fx, hr = h.r, ground = this.sand.level(this.x, this.y), wet = g.gloss ? .7 : .25, sock = c[g.socks];
    for (const l of this.legs) {
      const a = this.at(l.u), s = l.side, hx = a.x - a.fy * s * a.r * .6, hy = a.y + a.fx * s * a.r * .6, hz = a.z - a.r * .12, lx = l.x, ly = l.y, lz = this.sand.level(l.x, l.y) + l.z + this.hop * .8 + g.thick * .3 * G - this.sink * 30, T = g.thick * G;
      if (g.plan === 'walker') { P.limb(hx, hy, hz, T * 1.15, lx, ly, lz, T * .8, dim(c.a, .92), sock, wet); P.blob(lx, ly, lz - T * .1, T * 1.02, sock, { sz: .6, k: wet }); continue; }
      const dx = lx - hx, dy = ly - hy, dz = lz - hz, d = Math.hypot(dx, dy, dz) || 1, A = g.leg * .58 * G, B = g.leg * .64 * G, q = Math.min(d, (A + B) * .98), m = (A * A - B * B + q * q) / (2 * q), e = Math.sqrt(Math.max(0, A * A - m * m)), dirn = l.f < .5 ? -1 : 1, bx = a.fx * dirn * .8, by = a.fy * dirn * .8, kx = hx + dx / d * m + bx * e, ky = hy + dy / d * m + by * e, kz = hz + dz / d * m + e * (g.plan === 'clicker' ? 1.05 : .62);
      P.limb(hx, hy, hz, T * 1.15, kx, ky, kz, T * .8, dim(c.a, .95), g.plan === 'clicker' ? c.d : c.a, wet); P.limb(kx, ky, kz, T * .82, lx, ly, lz, T * (g.plan === 'clicker' ? .42 : .66), g.plan === 'clicker' ? c.d : c.a, sock, wet, g.skin === 1 ? 3 : 0);
      if (g.plan !== 'clicker') { const F = Math.atan2(a.fy, a.fx), w = F + clamp(wrap(Math.atan2(dy, dx) - F), -2.2, 2.2) * .5; l.w = w; P.blob(lx, ly, lz - T * .15, T * 1.12, sock, { ax: Math.cos(w), ay: Math.sin(w), sx: 1.15, sz: .62, k: wet }); for (let i = 0; i < g.toes; i++) { const o = w + (i - (g.toes - 1) / 2) * .62; P.limb(lx, ly, lz - T * .1, T * .46, lx + Math.cos(o) * T * 1.75, ly + Math.sin(o) * T * 1.75, lz - T * .25, T * .4, sock, sock, wet); } }
    }
    const top = (u, k = 1) => { const a = this.at(u); a.z += a.r * g.flat * k; return a; };
    for (let i = 0; i < g.spikes; i++) { const s = (i + .5) / g.spikes, a = top(mix(.2, .9, s), .86), len = g.spikeLen * Math.sin(Math.PI * (s * .8 + .16)) * G * up; if (len > 1) P.limb(a.x, a.y, a.z, len * .3 + 1, a.x - a.fx * len * this.gene.spike, a.y - a.fy * len * this.gene.spike, a.z + len, .4, dim(c.c, .7), c.c, .5); }
    if (g.tail === 'club') { const a = this.at(1); P.blob(a.x - a.fx * g.R * .3, a.y - a.fy * g.R * .3, a.z, g.R * .5 * G, c.c, { k: .5 }); }
    if (g.tail === 'fork' || g.tail === 'tuft') { const a = this.at(1), n = g.tail === 'fork' ? 2 : 9, len = g.R * (n === 2 ? 1.5 : 1.15) * G, w = Math.atan2(-a.fy, -a.fx); for (let i = 0; i < n; i++) { const o = (i / (n - 1) - .5) * (n === 2 ? 1.3 : 1.5) + Math.sin(this.t * 3 + i) * .06, l = len * (n === 2 ? 1 : 1 - Math.abs(i / (n - 1) - .5) * .5); P.limb(a.x, a.y, a.z, n === 2 ? a.r + 1 : 1.7, a.x + Math.cos(w + o) * l, a.y + Math.sin(w + o) * l, a.z + (n === 2 ? 0 : 3), n === 2 ? 1.2 : .7, n === 2 ? c.a : c.b, c.c, .3); } }
    if (g.collar) { const a = this.at(.17), R = g.R * (1.35 + this.frill * .75) * G; P.blob(a.x - a.fx * 2, a.y - a.fy * 2, a.z - 2, R, c.c, { ax: a.fx, ay: a.fy, sx: .72, sz: .22, kind: 3, seed: g.collar, gx: c.b[0], gy: c.b[1], gz: c.b[2] }); }
    for (let i = 0; i < g.horns; i++) { const s = g.horns === 1 ? 0 : i * 2 - 1, L = g.hornLen * G * up, x = h.x + fx * hr * .25 + sx * s * hr * .42, y = h.y + fy * hr * .25 + sy * s * hr * .42, z = h.z + hr * g.flat * .8, k = this.gene.horn, mx = x + (fx * .5 + sx * s * k) * L * .55, my = y + (fy * .5 + sy * s * k) * L * .55; if (L > 1) { P.limb(x, y, z, L * .17 + 1, mx, my, z + L * .4, L * .11 + .8, dim(c.e, .8), c.e, .5, 3); P.limb(mx, my, z + L * .4, L * .11 + .8, mx + (fx + sx * s * k * this.gene.curl) * L * .5, my + (fy + sy * s * k * this.gene.curl) * L * .5, z + L * .72, .5, c.e, c.e, .5); } }
    if (g.antennae && up > .15) for (const s of [-1, 1]) {
      let a = this.dir + s * .5, x = h.x + fx * hr * .62 + sx * s * hr * .3, y = h.y + fy * hr * .62 + sy * s * hr * .3, z = h.z + hr * g.flat * .5; const seg = g.antennae * G * up / 6; for (let i = 0; i < 6; i++) { a += s * (.13 - i * .035) + Math.sin(this.t * 2.3 + s * 1.3 + i * .7) * .07 - this.turn * .045 + Math.sin(this.t * 17 + s) * .05 * this.shake; const nx = x + Math.cos(a) * seg, ny = y + Math.sin(a) * seg, nz = z + seg * (.55 - i * .12); P.limb(x, y, z, 2.1 - i * .2, nx, ny, nz, 1.9 - i * .2, c.d, c.d, .4); x = nx; y = ny; z = nz; } if (g.knob) P.blob(x, y, z, g.knob * G, c.c, { k: .6 });
    }
    const lid = clamp(Math.max(this.lid, this.blinking > .5 ? (1 - this.blinking) * 2 : this.blinking * 2), 0, 1); let n = 0;
    const puff = g.plan === 'puff'; for (const [f0, s, k] of this.eyes()) {
      const back = f0 === 'back', f = puff && !back ? f0 * .62 + (g.eyes > 3 ? .3 : .12) : f0, a = back ? this.at(.84) : h, r = back ? a.r : hr, er = g.eyeSize * hr * k * (back ? .8 : 1), ff = back ? 0 : f; let x = a.x + (fx * ff + sx * s) * r, y = a.y + (fy * ff + sy * s) * r, z = a.z + Math.sqrt(Math.max(.05, 1 - ff * ff - s * s)) * r * g.flat + er * .12; if (back) { x = a.x; y = a.y; }
      if (g.stalks && !back) { const L = g.stalks * G * up, bx = x, by = y, bz = z - er * .3; x += (fx * .55 + sx * s * 1.1) * L; y += (fy * .55 + sy * s * 1.1) * L; z += L * .8; P.limb(bx, by, bz, er * .62, x, y, z - er * .3, er * .5, c.a, c.a, wet); }
      z = mix(z, ground + er * .15 + 3, this.sink); const odd = g.eyes === 4 && n > 1 ? Math.sin(this.t * .7) * .5 : 0, gx = this.gx + odd * fx, gy = this.gy + odd * fy, m = Math.hypot(gx, gy, this.gz); P.blob(x, y, z - er * .3, er * 1.17, dim(c.a, .5), { sz: .95 });
      P.blob(x, y, z, er, c.e, { ax: fx, ay: fy, kind: 1, gx: gx / m, gy: gy / m, gz: this.gz / m, lid: back ? Math.min(1, this.lid) : g.eyes === 3 && n === 2 ? Math.max(lid, 1 - this.third) : lid, pupil: g.pupil, k: this.wide }); n++;
    }
  }
}
