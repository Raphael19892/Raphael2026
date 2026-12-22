// The residents: paper cut-outs drawn from a handful of numbers. The same apartment always gives the same person.
// Units are those of the prop drawings: a head is about 110 tall. Origin is the centre of the head, y grows downwards.
const C = { ink: '#2b2a3a', night: '#3d4a6b', sea: '#2f7f86', sky: '#8cc7d6', ice: '#d6ecec', leaf: '#6da35c', moss: '#3c6b4a', lemon: '#f6d55f', honey: '#e5a13a', orange: '#e37b40', tomato: '#d3493f', rose: '#ea9ba0', plum: '#7d3f63', lilac: '#a99bd0', wood: '#ab7145', cocoa: '#6b4230', sand: '#ecd3a6', cream: '#fbf0da', white: '#fffaf0', steel: '#9aa6b2', slate: '#5f6d7e' };
const SKIN = [['#f6d6bb', '#e3b08f'], ['#efc39c', '#d79c72'], ['#dfa67a', '#c08258'], ['#c58757', '#a5683f'], ['#a06743', '#804c31'], ['#7b4a33', '#5e3626'], ['#f3cdb4', '#dfa68d']];
const HAIR = { ink: ['#2b2a3a', '#474660'], cocoa: ['#5a3627', '#7a4c37'], brown: ['#80502f', '#a06b43'], auburn: ['#a24d2c', '#c46b41'], honey: ['#d29a43', '#e9ba67'], sand: ['#e3c487', '#f3dfb0'], grey: ['#98a0ac', '#bcc3cb'], white: ['#e4e2de', '#fbfaf6'] };

export function rng(seed) { let s = (seed * 2654435761 + 0x9e3779b9) >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (r, a) => a[Math.floor(r() * a.length)];
export function shadeHex(h, k) { const n = parseInt(h.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return '#' + [n >> 16, n >> 8 & 255, n & 255].map(v => f(v).toString(16).padStart(2, '0')).join(''); }

/* ---------- drawing tools ---------- */
function smooth(pts, open = false) {                      // a soft closed curve through points; [x, y, 1] marks a sharp corner
  const p = new Path2D(), n = pts.length, at = i => pts[(i + n) % n]; p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < (open ? n - 1 : n); i++) {
    const a = open && i === 0 ? pts[0] : at(i - 1), b = at(i), c = at(i + 1), d = open && i === n - 2 ? pts[n - 1] : at(i + 2), k = .17;
    const t1 = b[2] ? [0, 0] : [(c[0] - a[0]) * k, (c[1] - a[1]) * k], t2 = c[2] ? [0, 0] : [(d[0] - b[0]) * k, (d[1] - b[1]) * k];
    p.bezierCurveTo(b[0] + t1[0], b[1] + t1[1], c[0] - t2[0], c[1] - t2[1], c[0], c[1]);
  }
  if (!open) p.closePath(); return p;
}
const circ = (x, y, r, ry = r, rot = 0) => { const p = new Path2D(); p.ellipse(x, y, r, ry, rot, 0, 7); return p; };
const line = (...pts) => { const p = new Path2D(); pts.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); return p; };
const quad = (a, b, c) => { const p = new Path2D(); p.moveTo(...a); p.quadraticCurveTo(...b, ...c); return p; };

class Pen {
  constructor(w, h, ox, oy, k) { this.c = document.createElement('canvas'); this.c.width = Math.ceil(w * k); this.c.height = Math.ceil(h * k); this.g = this.c.getContext('2d'); this.g.scale(k, k); this.g.translate(ox, oy); this.g.lineCap = this.g.lineJoin = 'round'; this.w = w; this.h = h; this.ox = ox; this.oy = oy; this.k = k; }
  fill(p, col, a = 1) { this.g.globalAlpha = a; this.g.fillStyle = col; this.g.fill(p); this.g.globalAlpha = 1; }
  stroke(p, col, w, a = 1) { this.g.globalAlpha = a; this.g.strokeStyle = col; this.g.lineWidth = w; this.g.stroke(p); this.g.globalAlpha = 1; }
  // one form = its colour, a darker plane on the lower right and, if asked, a lighter edge on the upper left
  form(p, col, dark, { dx = 9, dy = 6, light = null, lx = 5, drop = 0, inside = null } = {}) {
    const g = this.g; if (drop) { g.save(); g.shadowColor = 'rgba(43,34,50,.38)'; g.shadowBlur = drop * this.k; g.shadowOffsetX = drop * .25 * this.k; g.shadowOffsetY = drop * .4 * this.k; g.fillStyle = dark; g.fill(p); g.restore(); }
    g.save(); g.clip(p); g.fillStyle = dark; g.fill(p); g.save(); g.translate(-dx, -dy); g.fillStyle = light || col; g.fill(p); g.restore();
    if (light) { g.save(); g.beginPath(); g.rect(-900, -900, 1800, 1800); g.clip(); const q = new Path2D(p); g.fillStyle = col; g.globalCompositeOperation = 'source-atop'; g.save(); g.translate(-dx, -dy); g.clip(p); g.translate(dx + lx, dy + lx * .8); g.fill(q); g.restore(); g.restore(); }
    if (inside) inside(g); g.restore();
  }
  // a limb: a thick line with a darker lower edge
  limb(pts, w, col, dark, drop = 8) {
    const g = this.g, p = pts.length === 3 ? (() => { const q = new Path2D(), [a, b, c] = pts; q.moveTo(...a); q.lineTo(a[0] + (b[0] - a[0]) * .72, a[1] + (b[1] - a[1]) * .72); q.quadraticCurveTo(b[0], b[1], b[0] + (c[0] - b[0]) * .30, b[1] + (c[1] - b[1]) * .30); q.lineTo(...c); return q; })() : line(...pts);
    g.save(); if (drop) { g.shadowColor = 'rgba(43,34,50,.40)'; g.shadowBlur = drop * this.k; g.shadowOffsetY = drop * .45 * this.k; } g.strokeStyle = dark; g.lineWidth = w; g.stroke(p); g.restore();
    g.save(); g.translate(-w * .07, -w * .09); g.strokeStyle = col; g.lineWidth = w * .82; g.stroke(p); g.restore();
  }
}

/* ---------- who lives in apartment n ---------- */
const COLORS = ['tomato', 'sea', 'honey', 'plum', 'leaf', 'night', 'orange', 'lilac', 'sky', 'moss', 'rose', 'lemon', 'cream', 'slate'];
export function person(n, half, roomLight = '#ffffff') {
  const r = rng(n + 11), child = half.age === 'child', old = half.age === 'old', f = half.g === 'f';
  const skin = pick(r, SKIN), dark = SKIN.indexOf(skin) > 3;
  let hair = old ? pick(r, ['grey', 'white', 'white', 'grey']) : dark ? pick(r, ['ink', 'ink', 'cocoa', 'ink']) : pick(r, ['ink', 'cocoa', 'brown', 'auburn', 'honey', 'sand', 'ink', 'brown']);
  const style = child ? (f ? pick(r, ['pigtails', 'bob', 'long', 'ponytail', 'curly', 'afro']) : pick(r, ['spiky', 'mop', 'crop', 'curly', 'part']))
    : old ? (f ? pick(r, ['bun', 'wave', 'curly', 'bob', 'bun']) : pick(r, ['bald', 'bald', 'crop', 'wave', 'part']))
    : f ? pick(r, ['long', 'bob', 'bun', 'ponytail', 'curly', 'afro', 'braid', 'crop']) : pick(r, ['crop', 'part', 'curly', 'afro', 'bald', 'mop', 'crop', 'part']);
  const beard = f || child ? '' : pick(r, old ? ['moustache', 'full', '', 'full', 'moustache'] : ['', '', 'moustache', 'full', 'goatee', '']);
  const main = pick(r, COLORS), second = pick(r, COLORS.filter(c => c !== main));
  return { n, r, child, old, f, skin, hair: HAIR[hair], style, beard, w: (child ? 41 : 38 + r() * 6), h: (child ? 45 : 50 + r() * 6), jaw: child ? 1.15 : f ? .84 + r() * .2 : .98 + r() * .34, nose: Math.floor(r() * 3), glasses: r() < (old ? .5 : .2) ? pick(r, ['ink', 'tomato', 'sea', 'cocoa']) : '', ears: r() < .45 && f ? pick(r, ['honey', 'tomato', 'sea', 'lemon']) : '', freckles: !old && r() < .22,
    main: C[main], second: C[second], pattern: pick(r, ['plain', 'stripes', 'dots', 'plain', 'checks', 'plain', 'yoke']), cut: pick(r, ['crew', 'collar', 'vneck', 'turtle', 'collar', 'crew']), size: child ? .80 : 1, shoulder: child ? 50 : f ? 60 + r() * 6 : 68 + r() * 10, wear: half.wear || '', mood: half.mood, lean: (r() - .5) * 2 };
}

/* ---------- the head ---------- */
function headPath(w, h, jaw) { const p = new Path2D(); p.moveTo(0, -h); p.bezierCurveTo(w * .62, -h, w, -h * .62, w, -h * .06); p.bezierCurveTo(w, h * .46, w * .66 * jaw, h, 0, h); p.bezierCurveTo(-w * .66 * jaw, h, -w, h * .46, -w, -h * .06); p.bezierCurveTo(-w, -h * .62, -w * .62, -h, 0, -h); p.closePath(); return p; }

function hairBack(d, q, dir) {
  const [c, l] = q.hair, k = shadeHex(c, -.18), w = q.w / 40, s = pts => smooth(pts.map(([x, y, z]) => [x * w, y, z]));
  const f = (p, o) => d.form(p, c, k, { dx: 7, dy: 5, ...o });
  if (q.style === 'bob') f(s([[-54, 36], [-57, 0], [-47, -40], [-12, -64], [20, -63], [48, -40], [57, 0], [54, 36], [36, 50], [0, 46], [-36, 50]]));
  if (q.style === 'long' || q.style === 'braid') f(s([[-56, 84], [-54, 20], [-54, -20], [-38, -54], [0, -66], [38, -54], [54, -20], [55, 20], [58, 84], [40, 100], [0, 84], [-40, 100]]));
  if (q.style === 'bun') { f(circ(-dir * 10, -74, 25, 22)); d.stroke(quad([-dir * 10 - 14, -80], [-dir * 10, -90], [-dir * 10 + 14, -78]), l, 4, .8); }
  if (q.style === 'afro') { for (let i = 0; i < 13; i++) { const a = Math.PI * (.92 + i / 12 * 1.16); f(circ(Math.cos(a) * 52 * w, -12 + Math.sin(a) * 50, 24), { dx: 4, dy: 4 }); } d.fill(circ(0, -20, 54 * w, 50), c); }
  if (q.style === 'curly') for (let i = 0; i < 11; i++) { const a = Math.PI * (.86 + i / 10 * 1.28); f(circ(Math.cos(a) * 47 * w, -8 + Math.sin(a) * 48, 17), { dx: 4, dy: 4 }); }
  if (q.style === 'ponytail') f(s([[-dir * 30, -44], [-dir * 62, -40], [-dir * 82, 0], [-dir * 74, 46], [-dir * 60, 62], [-dir * 58, 20], [-dir * 40, -10]]));
  if (q.style === 'pigtails') for (const e of [-1, 1]) { f(s([[e * 40, -20], [e * 64, -26], [e * 80, 4], [e * 72, 40], [e * 60, 46], [e * 52, 16]])); d.fill(circ(e * 48 * w, -16, 7), q.second); }
}
function hairFront(d, q, dir) {
  const [c, l] = q.hair, k = shadeHex(c, -.18), w = q.w / 40, up = -(q.h - 52), s = pts => smooth(pts.map(([x, y, z]) => [x * w * (q.flip ? -1 : 1), y + up, z]));
  const f = (p, o) => d.form(p, c, k, { dx: 6, dy: 4, drop: 5, ...o }), shine = (a, b, e) => d.stroke(quad([a[0] * w, a[1] + up], [b[0] * w, b[1] + up], [e[0] * w, e[1] + up]), l, 5, .75), z = dir;
  switch (q.style) {
    case 'crop': f(s([[-42, 2], [-46, -24], [-34, -52], [-6, -64], [22, -61], [42, -42], [46, -18], [42, 2], [37, -14], [27, -30], [2, -36], [-22, -31], [-36, -14]])); shine([-26, -48], [-12, -58], [4, -58]); break;
    case 'part': f(s([[-43 * z, 8], [-47 * z, -26], [-31 * z, -57], [2 * z, -68], [32 * z, -59], [47 * z, -30], [43 * z, 8], [37 * z, -8], [33 * z, -26], [10 * z, -31], [-12 * z, -44], [-22 * z, -28], [-37 * z, -12]])); shine([4 * z, -58], [22 * z, -58], [34 * z, -44]); break;
    case 'bob': f(s([[-46, 8], [-47, -28], [-24, -57], [6, -63], [36, -46], [47, -20], [46, 8], [40, -10], [22, -20], [0, -17], [-22, -20], [-39, -10]])); shine([-24, -46], [-8, -54], [10, -53]); break;
    case 'long': f(s([[-46, 18], [-49, -22], [-32, -55], [-4 * z, -66], [32, -55], [49, -22], [46, 18], [40, -4], [30, -26], [-10 * z, -42], [-30, -24], [-40, -2]])); shine([12, -54], [30, -46], [38, -28]); break;
    case 'braid': { f(s([[-46, 18], [-49, -22], [-32, -55], [0, -65], [32, -55], [49, -22], [46, 18], [40, -6], [28, -28], [0, -44], [-28, -28], [-40, -6]])); shine([12, -54], [30, -46], [38, -28]);
      for (let i = 0; i < 5; i++) f(circ((44 - i * 2) * -z, 34 + i * 17, 12 - i, 11), { drop: 4, dx: 3, dy: 3 }); d.fill(circ(-z * 35, 116, 8, 6), q.second); break; }
    case 'bun': f(s([[-43, 6], [-47, -24], [-33, -53], [0, -63], [33, -53], [47, -24], [43, 6], [37, -14], [22, -34], [0, -40], [-22, -34], [-37, -14]])); shine([-28, -44], [-14, -54], [2, -55]); break;
    case 'ponytail': f(s([[-43, 4], [-47, -24], [-33, -54], [0, -64], [33, -54], [47, -24], [43, 4], [36, -18], [16 * z, -30], [-14 * z, -38], [-36, -18]])); shine([-24, -48], [-8, -57], [10, -56]); d.fill(circ(-z * 45 * w, -34, 6, 9, z * .4), q.second); break;
    case 'curly': for (const [x, y, r] of [[-38, -26, 15], [-24, -44, 16], [-4, -52, 17], [17, -48, 16], [35, -33, 15], [-43, -8, 11], [43, -10, 11], [8, -36, 13], [-14, -34, 12]]) f(circ(x * w, y + up, r), { dx: 3, dy: 3, drop: 3 }); shine([-14, -56], [-4, -62], [8, -60]); break;
    case 'afro': for (const [x, y, r] of [[-47, -14, 13], [-43, -32, 16], [-30, -48, 18], [-11, -57, 19], [11, -57, 19], [30, -48, 18], [43, -32, 16], [47, -14, 13], [-22, -38, 14], [0, -43, 15], [22, -38, 14]]) f(circ(x * w, y + up, r), { dx: 3, dy: 3, drop: 2 }); break;
    case 'mop': f(s([[-44, 8], [-48, -24], [-34, -54], [0, -65], [34, -54], [48, -24], [44, 8], [38, -9, 1], [20, -13], [0, -11], [-20, -13], [-38, -9, 1]])); shine([-24, -46], [-8, -56], [10, -55]); break;
    case 'spiky': f(s([[-42, 2], [-50, -26, 1], [-42, -38], [-40, -62, 1], [-22, -56], [-10, -78, 1], [4, -60], [20, -76, 1], [28, -54], [46, -56, 1], [43, -34], [52, -20, 1], [42, 2], [34, -20, 1], [20, -28], [8, -18, 1], [-6, -30], [-20, -20, 1], [-32, -22]])); break;
    case 'pigtails': f(s([[-43, 2], [-46, -26], [-30, -55], [0, -63], [30, -55], [46, -26], [43, 2], [36, -14], [18, -22], [2, -46, 1], [-14, -22], [-36, -14]])); shine([14, -52], [28, -46], [36, -32]); break;
    case 'wave': f(s([[-46, 10], [-52, -14], [-46, -38], [-28, -54], [-10, -66], [14, -62], [34, -56], [49, -38], [52, -12], [46, 10], [40, -10], [30, -26], [12, -28], [-6, -38], [-24, -28], [-38, -10]])); shine([-30, -44], [-18, -56], [0, -56]); break;
    case 'bald': for (const e of [-1, 1]) f(s([[e * 38, -14], [e * 47, -20], [e * 52, 0], [e * 46, 18], [e * 40, 16], [e * 41, 0]]), { drop: 2, dx: 3, dy: 3 }); d.stroke(quad([-20, -40 + up], [-8, -47 + up], [6, -47 + up]), '#ffffff', 5, .35); break;
  }
}

function drawHead(q, dir, look, closed, k) {
  const d = new Pen(260, 270, 130, 140, k), [sk, sd] = q.skin, { w, h } = q, t = dir * 6 * (q.mood === 'proud' ? .6 : 1), g = d.g, blush = q.mood === 'inlove' ? .75 : .42, oldK = q.old;
  g.save(); if (q.style === 'part') q.flip = false;
  hairBack(d, q, dir); if (q.hood) d.form(smooth([[-62, 70], [-64, 0], [-48, -54], [0, -76], [48, -54], [64, 0], [62, 70], [30, 84], [-30, 84]]), q.hood, shadeHex(q.hood, -.25), {});
  // ears, then the face with its shaded side
  for (const e of [-1, 1]) if (e === -dir || !['bob', 'long', 'braid', 'afro'].includes(q.style)) { const x = e * (w - 1) + t * .3; d.form(circ(x, 5, 9, 12, e * .15), sk, sd, { dx: 3, dy: 3 }); d.fill(circ(x + e, 6, 4, 6), sd, .8); if (q.ears) d.fill(circ(x + e * 2, 22, 5), C[q.ears]); }
  d.form(headPath(w, h, q.jaw), sk, sd, { dx: 8, dy: 5, drop: 7 });
  if (q.beard === 'full') { const b = smooth([[-w - 1, -2], [-w * .82, 24], [-w * .5 + t, 16], [t, 21], [w * .5 + t, 16], [w * .82, 24], [w + 1, -2], [w * .95, 34], [w * .55, h + 13], [0, h + 20], [-w * .55, h + 13], [-w * .95, 34]]); d.form(b, q.hair[0], shadeHex(q.hair[0], -.18), { dx: 7, dy: 6, drop: 3 }); }
  if (q.freckles) for (const [x, y] of [[-26, 15], [-20, 19], [-29, 21], [24, 15], [19, 20], [28, 20]]) d.fill(circ(x + t, y, 1.9), sd);
  for (const e of [-1, 1]) d.fill(circ(e * 25 + t, 20, 9, 7), C.rose, blush * (SKIN.indexOf(q.skin) > 3 ? .55 : 1));
  if (oldK) { for (const e of [-1, 1]) { d.stroke(quad([e * 30 + t, 4], [e * 34 + t, 6], [e * 36 + t, 11]), sd, 2.6); d.stroke(quad([e * 15 + t, 21], [e * 19 + t, 27], [e * 17 + t, 34]), sd, 2.6, .8); } d.stroke(quad([-12 + t, -24], [t, -27], [12 + t, -24]), sd, 2.6, .8); }
  // nose
  const nx = t * 1.5; if (q.nose === 0) d.fill(circ(nx, 13, 7, 6), sd); else if (q.nose === 1) d.fill(smooth([[nx - dir * 2, -2], [nx + dir * 9, 15], [nx + dir * 2, 21], [nx - dir * 6, 18]]), sd); else d.stroke(quad([nx, 2], [nx + dir * 11, 14], [nx - dir * 2, 18]), sd, 4.5);
  // eyes and brows carry the mood
  const E = C.ink, m = q.mood, brow = q.hair[0] === '#e4e2de' ? '#bdb9b2' : q.hair[0], lx = look[0] * 2.6, ly = look[1] * 2.6;
  for (const e of [-1, 1]) {
    const x = e * 16.5 + t, y = 2, br = (a, b, cc, wd = 5) => d.stroke(quad([x - e * 9, y - 14 + a], [x, y - 17 + b], [x + e * 10, y - 12 + cc]), brow, wd);   // a = inner end
    const dot = (rx = 4.3, ry = 5.4) => { d.fill(circ(x + lx, y + ly, rx, ry), E); d.fill(circ(x + lx - 1.4, y + ly - 1.9, 1.4), '#fff', .85); }, arc = up => d.stroke(quad([x - 7, y + (up ? 3 : -1)], [x, y + (up ? -5 : 5)], [x + 7, y + (up ? 3 : -1)]), E, 3.8);
    const lid = p => { d.fill(circ(x, y - 7 + p, 9.5, 6), sk); d.stroke(line([x - 7, y - 1.6 + p * .6], [x + 7, y - 1.6 + p * .6]), E, 2.8); };
    if (closed) { arc(false); br(0, 0, 0); continue; }
    if (m === 'happy') { arc(true); br(-1, -5, -1); }
    else if (m === 'sleepy') { arc(false); br(2, 1, 3); }
    else if (m === 'proud') { arc(false); br(-4, -7, -3); }
    else if (m === 'surprised') { d.fill(circ(x, y, 9, 10), C.white); d.fill(circ(x + lx, y + ly, 3.8, 4.4), E); br(-9, -14, -8); }
    else if (m === 'worried') { dot(); br(-7, -4, 2); }
    else if (m === 'sad') { dot(4.2, 4.8); lid(1.5); br(-8, -3, 4); }
    else if (m === 'sly') { dot(); lid(e === dir ? 0 : 2); br(e === dir ? -6 : 3, e === dir ? -10 : 1, e === dir ? -4 : 0); }
    else if (m === 'focused') { dot(); br(3, 0, -1, 5); }
    else if (m === 'inlove') { dot(4.6, 5.8); br(-3, -7, -1); }
    else { dot(); br(-1, -3, 0); }
  }
  // mouth
  const M = SKIN.indexOf(q.skin) > 3 ? '#4a2420' : '#8f3a3c', mx = t * 1.15, my = 31 - (q.child ? 3 : 0);
  if (m === 'happy') { const p = new Path2D(); p.moveTo(mx - 14, my - 3); p.quadraticCurveTo(mx, my + 1, mx + 14, my - 3); p.quadraticCurveTo(mx + 10, my + 13, mx, my + 13); p.quadraticCurveTo(mx - 10, my + 13, mx - 14, my - 3); d.fill(p, M); d.stroke(quad([mx - 9, my], [mx, my + 3], [mx + 9, my]), C.white, 4); }
  else if (m === 'surprised') d.fill(circ(mx, my + 3, 6, 8), M);
  else if (m === 'sly') d.stroke(quad([mx - dir * 9, my + 2], [mx + dir * 3, my + 5], [mx + dir * 13, my - 5]), M, 4);
  else if (m === 'worried') { const p = new Path2D(); p.moveTo(mx - 10, my + 4); p.quadraticCurveTo(mx - 5, my - 3, mx, my + 2); p.quadraticCurveTo(mx + 5, my + 6, mx + 10, my); d.stroke(p, M, 3.8); }
  else if (m === 'sad') d.stroke(quad([mx - 9, my + 5], [mx, my - 3], [mx + 9, my + 5]), M, 4);
  else if (m === 'sleepy') d.fill(circ(mx + 1, my + 2, 5, 4), M);
  else if (m === 'focused') { d.stroke(quad([mx - 7, my + 1], [mx, my + 3], [mx + 7, my]), M, 4); if (q.child) d.fill(circ(mx + dir * 7, my + 4, 5, 5.5), C.rose); }
  else d.stroke(quad([mx - 10, my], [mx, my + (m === 'calm' ? 6 : 9)], [mx + 10, my]), M, 4);
  if (q.beard === 'moustache' || (q.beard === 'full' && q.old)) d.form(smooth([[mx, 21], [mx + 12, 20], [mx + 27, 29], [mx + 16, 31], [mx, 27], [mx - 16, 31], [mx - 27, 29], [mx - 12, 20]]), q.hair[0], shadeHex(q.hair[0], -.18), { dx: 3, dy: 3, drop: 2 });
  if (q.beard === 'goatee') d.form(smooth([[mx - 11, h - 12], [mx, h - 9], [mx + 11, h - 12], [mx + 7, h + 8], [mx, h + 12], [mx - 7, h + 8]]), q.hair[0], shadeHex(q.hair[0], -.18), { dx: 3, dy: 3 });
  hairFront(d, q, dir);
  if (q.glasses) { const G = C[q.glasses]; for (const e of [-1, 1]) { d.fill(circ(e * 17 + t, 3, 13), '#ffffff', .16); d.stroke(circ(e * 17 + t, 3, 13), G, 3.6); } d.stroke(quad([-5 + t, 1], [t, -2], [5 + t, 1]), G, 3.6); d.stroke(line([-dir * 30 + t, 1], [-dir * (w - 1), -2]), G, 3.4); }
  hats(d, q, dir); g.restore();
  return d;
}

function hats(d, q, dir) {
  const w = q.w / 40, up = -(q.h - 52), W = q.wear, s = pts => smooth(pts.map(([x, y, z]) => [x * w, y + up, z]));
  if (W === 'uniform') { const c = C.night; d.form(s([[-48, -30], [-54, -56], [-30, -74], [0, -78], [30, -74], [54, -56], [48, -30], [0, -38]]), c, shadeHex(c, -.25), { drop: 5 }); d.form(s([[-46, -26], [-46, -40], [0, -47], [46, -40], [46, -26], [0, -33]]), C.tomato, shadeHex(C.tomato, -.2), { dx: 4, dy: 3 }); d.form(s([[-40, -26], [0, -33], [40, -26], [34 + dir * 8, -14], [dir * 10, -18], [-34 + dir * 8, -14]]), C.ink, '#1d1c28', { dx: 3, dy: 2, drop: 5 }); d.fill(circ(0, -54 + up, 7), C.lemon); }
  if (W === 'hat') { const c = pick(rng(q.n + 5), [C.moss, C.plum, C.sea, C.tomato, C.honey]); d.form(s([[-38, -34], [-36, -66], [-18, -80], [0, -74], [18, -80], [36, -66], [38, -34], [0, -42]]), c, shadeHex(c, -.25), { drop: 5 }); d.form(s([[-38, -34], [-37, -46], [0, -53], [37, -46], [38, -34], [0, -41]]), C.ink, '#1d1c28', { dx: 3, dy: 2 }); d.form(s([[-68, -26], [-40, -37], [0, -43], [40, -37], [68, -26], [40, -23], [0, -29], [-40, -23]]), c, shadeHex(c, -.25), { drop: 6, dx: 4, dy: 3 }); }
  if (W === 'raincoat') { const c = C.lemon; d.form(s([[-44, -24], [-44, -54], [-20, -76], [20, -76], [44, -54], [44, -24], [0, -36]]), c, C.honey, { drop: 5 }); d.form(s([[-62, -10], [-44, -30], [0, -40], [44, -30], [62, -10], [40, -16], [0, -25], [-40, -16]]), c, C.honey, { drop: 6, dx: 4, dy: 3 }); }
  if (W === 'pajamas' && q.n % 3) { const c = q.second, z = -dir; d.form(s([[-44, -24], [-40, -52], [-14, -76], [20 * z + 10, -84], [62 * z, -66], [82 * z, -30], [70 * z, -28], [52 * z, -46], [44, -24], [0, -36]]), c, shadeHex(c, -.2), { drop: 5 }); d.form(s([[-47, -20], [-46, -34], [0, -46], [46, -34], [47, -20], [0, -32]]), C.cream, C.sand, { dx: 3, dy: 3, drop: 4 }); d.form(circ(77 * z * w, -24 + up, 10), C.cream, C.sand, { dx: 3, dy: 3 }); }
  if (W === 'overalls' && q.n % 2) { const c = q.second; d.form(s([[-45, -22], [-42, -52], [0, -70], [42, -52], [45, -22], [0, -34]]), c, shadeHex(c, -.2), { drop: 5 }); d.form(s([[dir * 20, -30], [dir * 48, -28], [dir * 72, -20], [dir * 66, -12], [dir * 44, -16]]), shadeHex(c, -.2), shadeHex(c, -.35), { drop: 4 }); }
}

/* ---------- body and clothes ---------- */
function clothes(q) {                                      // colours and cut, after what the story asks for
  const W = q.wear, o = { body: q.main, sleeve: q.main, cut: q.cut, pattern: q.pattern, over: '' };
  if (W === 'pajamas') Object.assign(o, { cut: 'pj', pattern: 'stripes' }); if (W === 'robe') Object.assign(o, { cut: 'robe', pattern: 'plain' });
  if (W === 'suit') Object.assign(o, { body: pick(rng(q.n), [C.night, C.slate, C.plum, C.ink]), cut: 'suit', pattern: 'plain' }), o.sleeve = o.body;
  if (W === 'uniform') Object.assign(o, { body: C.night, sleeve: C.night, cut: 'uniform', pattern: 'plain' }); if (W === 'raincoat') Object.assign(o, { body: C.lemon, sleeve: C.lemon, cut: 'rain', pattern: 'plain' });
  if (W === 'sweater') Object.assign(o, { cut: 'turtle', pattern: 'yoke' }); if (W === 'apron') o.over = 'apron'; if (W === 'overalls') Object.assign(o, { over: 'overalls', pattern: 'stripes', cut: 'crew' }); if (W === 'scarf') o.over = 'scarf';
  if (o.pattern === 'plain' || o.body === q.second) o.ink2 = shadeHex(o.body, -.22); else o.ink2 = q.second; return o;
}
function drawBody(q, k) {
  const S = q.shoulder, d = new Pen(340, 330, 170, 30, k), o = clothes(q), dk = shadeHex(o.body, -.22), [sk, sd] = q.skin, g = d.g;
  const T = smooth([[-19, 62], [-S * .62, 72], [-S, 92], [-S - 5, 130], [-S * .92, 200], [-S * .98, 296, 1], [S * .98, 296, 1], [S * .92, 200], [S + 5, 130], [S, 92], [S * .62, 72], [19, 62], [0, 70]]);
  d.form(T, o.body, dk, { dx: 13, dy: 4, drop: 9, inside: g => {
    g.lineCap = 'butt'; if (o.pattern === 'stripes') for (let y = 84; y < 300; y += 26) { g.strokeStyle = o.ink2; g.lineWidth = 11; g.beginPath(); g.moveTo(-120, y + 8); g.quadraticCurveTo(0, y - 6, 120, y + 8); g.stroke(); }
    if (o.pattern === 'dots') for (let y = 88, j = 0; y < 300; y += 23, j++) for (let x = -110 + (j % 2) * 14; x < 120; x += 28) { g.fillStyle = o.ink2; g.beginPath(); g.arc(x, y, 5.2, 0, 7); g.fill(); }
    if (o.pattern === 'checks') { g.globalAlpha = .5; g.strokeStyle = o.ink2; g.lineWidth = 9; for (let v = -110; v < 120; v += 27) { g.beginPath(); g.moveTo(v, 50); g.lineTo(v, 300); g.stroke(); } for (let y = 84; y < 300; y += 27) { g.beginPath(); g.moveTo(-120, y); g.lineTo(120, y); g.stroke(); } g.globalAlpha = 1; }
    if (o.pattern === 'yoke') { g.fillStyle = C.cream; for (let x = -100; x < 110; x += 22) { g.beginPath(); g.moveTo(x, 112); g.lineTo(x + 11, 128); g.lineTo(x + 22, 112); g.fill(); } g.fillStyle = o.ink2; for (let x = -100; x < 110; x += 22) { g.beginPath(); g.arc(x, 101, 5, 0, 7); g.fill(); } g.fillRect(-120, 134, 240, 6); }
  } });
  // neck and collar
  const V = o.cut === 'vneck' || o.cut === 'suit' || o.cut === 'robe' || o.cut === 'pj' ? 34 : 10;
  if (o.cut === 'turtle') { d.form(smooth([[-22, 74], [-20, 44], [0, 48], [20, 44], [22, 74], [0, 82]]), o.body, dk, { dx: 5, dy: 3, drop: 3 }); }
  else {
    const shirt = o.cut === 'suit' || o.cut === 'uniform' ? C.white : null; if (shirt) d.fill(smooth([[-22, 62], [22, 62], [15, 110, 1], [0, 140, 1], [-15, 110, 1]]), shirt);
    d.form(smooth([[-17, 30], [17, 30], [18, 66], [shirt ? 9 : 14, 74], [0, 72 + (shirt ? 4 : V)], [shirt ? -9 : -14, 74], [-18, 66]]), sd, shadeHex(sd, -.1), { dx: 4, dy: 0 });
    const col = (c, a) => { for (const e of [-1, 1]) d.form(smooth([[e * 15, 58, 1], [e * 30, 68, 1], [e * 24, 98, 1], [e * 3, 80, 1]]), c, shadeHex(c, -.15), { dx: 3, dy: 3, drop: 4 }); };
    if (o.cut === 'collar' || o.cut === 'uniform') col(o.cut === 'uniform' ? C.white : shadeHex(o.body, .35)); if (o.cut === 'collar') for (let y = 108; y < 290; y += 30) d.fill(circ(0, y, 4), shadeHex(o.body, .5));
    if (o.cut === 'pj') { col(C.cream); for (let y = 118; y < 290; y += 32) d.fill(circ(0, y, 5), C.cream); } if (o.cut === 'crew') d.stroke(quad([-19, 66], [0, 84], [19, 66]), shadeHex(o.body, .3), 6);
    if (o.cut === 'suit') { for (const e of [-1, 1]) d.form(smooth([[e * 19, 58, 1], [e * 42, 74, 1], [e * 34, 104, 1], [e * 2, 158, 1], [e * 10, 110, 1]]), shadeHex(o.body, .12), dk, { dx: 4, dy: 3, drop: 4 }); if (q.n % 2) { d.form(smooth([[-4, 84, 1], [4, 84, 1], [9, 132, 1], [0, 146, 1], [-9, 132, 1]]), C.tomato, '#a93a33', { dx: 4, dy: 0 }); } else for (const e of [-1, 1]) d.form(smooth([[0, 82, 1], [e * 19, 72], [e * 19, 94]]), C.tomato, '#a93a33', { dx: 3, dy: 3 }); }
    if (o.cut === 'robe') { for (const e of [-1, 1]) d.form(smooth([[e * 18, 56, 1], [e * 38, 70, 1], [e * 20, 150], [-e * 6, 200, 1], [-e * 12, 176, 1], [e * 6, 120]]), C.cream, C.sand, { dx: 4, dy: 3, drop: 4 }); }
    if (o.cut === 'uniform') { d.fill(smooth([[-5, 78, 1], [5, 78, 1], [7, 122, 1], [0, 132, 1], [-7, 122, 1]]), C.tomato); for (const e of [-1, 1]) for (let y = 126; y < 290; y += 34) d.fill(circ(e * 20, y, 5), C.lemon); d.stroke(quad([-S * .9, 122], [-S * .4, 150], [S * .5, 296]), C.wood, 9); }
    if (o.cut === 'rain') { d.stroke(line([0, 84], [0, 296]), C.honey, 5); for (let y = 108; y < 290; y += 36) d.stroke(line([-10, y], [10, y]), C.cocoa, 6); col(C.lemon); }
  }
  if (o.over === 'apron') { const a = C.cream; for (const e of [-1, 1]) d.stroke(line([e * 24, 112], [e * 18, 62]), a, 8); d.form(smooth([[-30, 108, 1], [30, 108, 1], [34, 176], [60, 190], [62, 298, 1], [-62, 298, 1], [-60, 190], [-34, 176]]), a, C.sand, { dx: 8, dy: 3, drop: 6 }); d.form(smooth([[-26, 200, 1], [26, 200, 1], [22, 240], [-22, 240]]), shadeHex(q.second, .1), shadeHex(q.second, -.15), { dx: 4, dy: 3 }); }
  if (o.over === 'overalls') { const a = C.night; for (const e of [-1, 1]) { d.stroke(line([e * 26, 124], [e * 34, 70]), a, 12); } d.form(smooth([[-34, 118, 1], [34, 118, 1], [38, 176], [S, 190], [S, 298, 1], [-S, 298, 1], [-S, 190], [-38, 176]]), a, shadeHex(a, -.25), { dx: 8, dy: 3, drop: 6 }); for (const e of [-1, 1]) d.fill(circ(e * 26, 128, 6), C.lemon); d.stroke(line([-16, 146], [16, 146], [13, 172], [-13, 172], [-16, 146]), shadeHex(a, .25), 3.5); }
  if (o.over === 'scarf') { const a = C.tomato; d.form(smooth([[10, 74], [34, 82], [30, 180, 1], [6, 180, 1]]), a, shadeHex(a, -.2), { dx: 5, dy: 2, drop: 6 }); for (let y = 100; y < 176; y += 26) d.stroke(line([10, y], [30, y + 2]), C.cream, 7); d.form(smooth([[-30, 46], [0, 56], [30, 46], [36, 68], [0, 84], [-36, 68]]), a, shadeHex(a, -.2), { dx: 6, dy: 4, drop: 6 }); d.stroke(line([-20, 54], [-23, 74]), C.cream, 7); d.stroke(line([2, 60], [2, 80]), C.cream, 7); d.stroke(line([22, 54], [26, 72]), C.cream, 7); }
  return { pen: d, o };
}

function elbow(a, b, l1, l2, side) {                       // two-bone arm: where does the elbow go
  let dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), m = l1 + l2 - 1; if (L > m) { b = [a[0] + dx / L * m, a[1] + dy / L * m]; dx = b[0] - a[0]; dy = b[1] - a[1]; L = m; } L = Math.max(L, Math.abs(l1 - l2) + 2);
  const t = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L)))), base = Math.atan2(dy, dx), p = s => [a[0] + l1 * Math.cos(base + s * t), a[1] + l1 * Math.sin(base + s * t)], u = p(1), v = p(-1);
  const score = q => q[1] + q[0] * side * .32; return [score(u) > score(v) ? u : v, b];
}

/* ---------- a whole resident: a list of paper layers with their place in the room ---------- */
// place: units relative to the head centre (x right, y down). z: tiles into the room.
export function drawResident(q, prop, place, dir, k = 2) {
  const layers = [], M = q.size, [sk, sd] = q.skin, S = q.shoulder;
  const look = { hand: [.15 * dir, .9], table: [.95 * dir, .75], floor: [.9 * dir, .4], wall: [.9 * dir, -.7], hang: [.8 * dir, -.7], air: [.8 * dir, -.9], over: [.3 * dir, -.3], none: [.4 * dir, 0] }[place] || [0, 0];
  if (['surprised', 'proud'].includes(q.mood) && place === 'hand') look[1] = .2;
  const { pen: body, o } = drawBody(q, k), l1 = q.child ? 48 : 66, l2 = q.child ? 46 : 62, aw = q.child ? 27 : 35, hr = q.child ? 13 : 15.5;
  layers.push({ id: 'body', pen: body, x: 0, y: 0, z: -4.72 }); layers.push({ id: 'head', pen: drawHead(q, dir, look, false, k), x: 0, y: 0, z: -4.3 }); layers.push({ id: 'blink', pen: drawHead(q, dir, look, true, k), x: 0, y: 0, z: -4.3 });
  // where the prop goes and where each hand wants to be
  const ps = { hand: q.child ? .92 : 1, table: 1, floor: 1, wall: 1.3, hang: 1, air: .95, over: .86, none: 1 }[place], hands = {}, G = (prop && prop.g) || [], low = q.child ? 168 : 206;   // low = height of the table top
  let px = 0, py = 0;
  if (place === 'hand') { px = dir * (G.length === 1 ? 14 : 4); py = q.child ? 118 : 132; const at = ([x, y]) => [px + (x - 100) * ps, py + (y - 100) * ps]; if (G.length > 1) { const [a, b] = [...G].sort((u, v) => u[0] - v[0]).map(at); hands[-1] = a; hands[1] = b; } else { hands[dir] = at(G[0] || [100, 150]); hands[-dir] = [-dir * S * .72, low - 11]; } }
  else if (place === 'table') { px = dir * 104; py = low - 92; const chin = ['sleepy', 'sad', 'inlove', 'calm'].includes(q.mood) && q.n % 2 && q.beard !== 'full'; hands[dir] = [dir * (S * .55 + 6), low - 13]; hands[-dir] = chin ? [-dir * 25, q.h + 5] : [-dir * S * .62, low - 12]; if (chin) hands.chin = -dir; }
  else if (place === 'floor') { px = dir * 98; py = 160; hands[dir] = [dir * 78, 96]; hands[-dir] = [-dir * S * .66, low - 11]; }
  else if (place === 'over') { hands[dir] = [dir * (S * .75), 86]; hands[-dir] = [-dir * S * .66, low - 11]; const g0 = G[0] || [150, 290]; px = hands[dir][0] - (g0[0] - 150) * ps; py = hands[dir][1] - (g0[1] - 150) * ps + 8; }
  else if (place === 'air') { px = dir * 88; py = -62; hands[dir] = [dir * (S * .92), 62]; hands[-dir] = [-dir * S * .66, low - 11]; }
  else { px = dir * 96; py = -30; hands[dir] = q.n % 3 ? [dir * (S * .62), low - 12] : [dir * (S + 8), 70]; hands[-dir] = [-dir * S * .62, low - 11]; }
  const arms = new Pen(480, 380, 240, 90, k), fists = new Pen(480, 380, 240, 90, k), dk = shadeHex(o.sleeve, -.24), cuff = o.cut === 'pj' || o.cut === 'robe' ? C.cream : ['suit', 'uniform'].includes(o.cut) ? C.white : shadeHex(o.sleeve, .28);
  for (const e of [-dir, dir]) {
    const sh = [e * (S - 9), 100], [el, h] = hands.chin === e ? [[e * S * .92, low - 6], hands[e]] : elbow(sh, hands[e], l1, l2, e), a = Math.atan2(h[1] - el[1], h[0] - el[0]), wr = [h[0] - Math.cos(a) * hr * .9, h[1] - Math.sin(a) * hr * .9];
    arms.limb([sh, el, wr], aw, o.sleeve, dk, 9); const cw = aw * .5, cx = wr[0] - Math.cos(a) * 3, cy = wr[1] - Math.sin(a) * 3; arms.stroke(line([cx - Math.sin(a) * cw * .82, cy + Math.cos(a) * cw * .82], [cx + Math.sin(a) * cw * .82, cy - Math.cos(a) * cw * .82]), cuff, 9);
    const D = (hands.chin === e || place !== 'table' && !(place === 'hand' && G.length < 2 && e === -dir)) ? fists : arms, held = place === 'hand' && (G.length > 1 || e === dir) || place === 'over' && e === dir;
    D.form(circ(h[0], h[1], hr, hr * .94, a), sk, sd, { dx: 4, dy: 3.4, drop: 5 });
    if (held) { for (let i = -1; i <= 1; i++) { const y = h[1] + i * hr * .55, x = h[0] - e * hr * .5; D.stroke(line([x, y], [x + -e * hr * .55, y]), i > 0 ? sd : sk, hr * .52); } D.stroke(line([h[0] - e * 1, h[1] - hr * .30], [h[0] - e * hr * .82, h[1] - hr * .30]), sd, 1.6, .8); D.stroke(line([h[0] - e * 1, h[1] + hr * .28], [h[0] - e * hr * .82, h[1] + hr * .28]), sd, 1.6, .8); }
    else if (hands.chin === e) D.stroke(quad([h[0] - e * 4, h[1] - 7], [h[0] - e * 12, h[1] - 9], [h[0] - e * 17, h[1] - 6]), sk, 8);
    else { D.stroke(line([h[0], h[1] - 1], [h[0] - e * hr * .95, h[1] + 3]), sk, hr * .72); D.stroke(line([h[0] - e * hr * .1, h[1] + 5], [h[0] - e * hr * .95, h[1] + 7]), sd, 1.8, .7); }
  }
  layers.push({ id: 'arms', pen: arms, x: 0, y: 0, z: place === 'table' ? -3.9 : -4.0 }, { id: 'hands', pen: fists, x: 0, y: 0, z: -3.2 });
  return { layers, prop: { x: px, y: py, s: ps, z: { hand: -3.6, table: -3.0, floor: -4.9, wall: -11.6, hang: -5.4, air: -3.7, over: -3.8, none: -5 }[place] }, low, size: M };
}

/* ---------- props: packed drawings [fill, path, stroke, width, opacity, round] on a palette ---------- */
export function drawProp(def, palette, k = 2) {
  const [w, h] = def.p === 'floor' ? [200, 380] : def.p === 'over' ? [300, 300] : [200, 200], pad = 14, d = new Pen(w + pad * 2, h + pad * 2, pad, pad, k), t = new Pen(w + pad * 2, h + pad * 2, pad, pad, k);
  for (const [f, path, s, sw, op, round] of def.o) { const p = new Path2D(path), g = t.g; g.lineCap = g.lineJoin = round ? 'round' : 'butt'; if (f !== null && f >= 0) t.fill(p, palette[f], op ?? 1); if (s !== null && s >= 0) t.stroke(p, palette[s], sw, op ?? 1); }
  const g = d.g; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.shadowColor = 'rgba(43,34,50,.36)'; g.shadowBlur = 9 * k; g.shadowOffsetY = 3.5 * k; g.drawImage(t.c, 0, 0); g.restore();
  return { pen: d, w, h };
}
export function drawLamp(n, col, k = 2) {
  const d = new Pen(150, 170, 75, 60, k), c = col, dk = shadeHex(c, -.25), t = n % 4; d.stroke(line([0, -60], [0, 10]), C.ink, 3.5); d.fill(circ(0, 12, 7, 8), C.cocoa);
  if (t === 0) { d.fill(circ(0, 62, 15, 14), '#fff3cf'); d.form(smooth([[-13, 16, 1], [13, 16, 1], [32, 34], [54, 62, 1], [0, 68], [-54, 62, 1], [-32, 34]]), c, dk, { drop: 6, dx: 9, dy: 4 }); }
  if (t === 1) { d.form(circ(0, 50, 36, 33), '#ffefc4', '#f7d58e', { drop: 6, dx: 8, dy: 6 }); d.form(smooth([[-16, 14, 1], [16, 14, 1], [18, 24, 1], [-18, 24, 1]]), c, dk, { dx: 4, dy: 2 }); }
  if (t === 2) { d.form(smooth([[-24, 16, 1], [24, 16, 1], [44, 60, 1], [-44, 60, 1]]), c, dk, { drop: 6, dx: 9, dy: 3 }); for (let x = -40; x <= 40; x += 10) d.stroke(line([x, 62], [x, 72]), shadeHex(c, .35), 4); }
  if (t === 3) { d.form(smooth([[0, 14], [40, 30], [48, 52], [40, 74], [0, 88], [-40, 74], [-48, 52], [-40, 30]]), '#fff0c8', '#f2cd86', { drop: 6, dx: 8, dy: 6 }); for (const y of [28, 44, 60, 76]) { const w = Math.sqrt(1 - ((y - 51) / 40) ** 2) * 47; d.stroke(quad([-w, y], [0, y + 6], [w, y]), '#d9a95c', 2.4, .7); } }
  return d;
}
// something for the back wall: a shelf with books, or a few small pictures
export function drawDecor(n, cols, k = 1.4) {
  const r = rng(n * 3 + 1), d = new Pen(230, 170, 115, 85, k), t = Math.floor(r() * 3), P = Object.values(C);
  if (t < 2) { d.form(smooth([[-100, 44, 1], [100, 44, 1], [100, 54, 1], [-100, 54, 1]]), C.wood, C.cocoa, { dx: 0, dy: 5, drop: 6 }); for (const x of [-76, 76]) d.fill(smooth([[x - 5, 54, 1], [x + 5, 54, 1], [x + 3, 70, 1], [x - 3, 70, 1]]), C.cocoa);
    let x = -92; while (x < (t ? 60 : 88)) { const w = 9 + r() * 9, h = 38 + r() * 30, c = pick(r, ['tomato', 'sea', 'honey', 'plum', 'leaf', 'night', 'cream', 'lilac', 'orange', 'slate']); if (r() < .13) { x += 16; continue; } if (x + w > 95) break; d.form(smooth([[x, 44 - h, 1], [x + w, 44 - h, 1], [x + w, 44, 1], [x, 44, 1]]), C[c], shadeHex(C[c], -.2), { dx: 3, dy: 0 }); d.stroke(line([x + 2.5, 44 - h + 9], [x + w - 3, 44 - h + 9]), C.cream, 2.6, .7); x += w + 1; }
    if (t) { d.form(smooth([[66, 44, 1], [90, 44, 1], [94, 22, 1], [62, 22, 1]]), C.orange, '#b85f30', { dx: 4, dy: 2 }); for (const [a, b] of [[-14, -16], [0, -26], [14, -18]]) d.form(smooth([[78, 24], [78 + a * .3 - 7, 2 + b * .3], [78 + a, b + 4], [78 + a * .6 + 6, 6]]), C.leaf, C.moss, { dx: 3, dy: 3 }); } }
  else for (const [x, y, w, h] of [[-62, -14, 62, 76], [18, -34, 50, 44], [26, 28, 66, 50]]) { d.form(smooth([[x - w / 2, y - h / 2, 1], [x + w / 2, y - h / 2, 1], [x + w / 2, y + h / 2, 1], [x - w / 2, y + h / 2, 1]]), pick(r, [C.wood, C.cream, C.honey, C.ink]), C.cocoa, { dx: 3, dy: 3, drop: 6 }); const a = w / 2 - 7, b = h / 2 - 7, bg = pick(r, [C.sky, C.sand, C.rose, C.ice, C.lilac]); d.form(smooth([[x - a, y - b, 1], [x + a, y - b, 1], [x + a, y + b, 1], [x - a, y + b, 1]]), bg, bg, { dx: 0, dy: 0, inside: g => { g.fillStyle = pick(r, [C.leaf, C.sea, C.honey, C.plum]); g.beginPath(); g.ellipse(x - a * .3, y + b * 1.1, a * 1.1, b * .9, 0, 0, 7); g.fill(); g.fillStyle = pick(r, [C.tomato, C.lemon, C.white, C.night]); g.beginPath(); g.arc(x + a * .35, y - b * .3, Math.min(a, b) * .32, 0, 7); g.fill(); } }); }
  return d;
}
export { C as PAINT };
