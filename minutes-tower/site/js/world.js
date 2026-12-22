// Everything around the tower: the sea that mirrors it, the islet, the lighthouse on its roof, clouds, birds and a ferry.
import * as THREE from '../vendor/three.module.min.js';
import { U, LIGHT, OUT } from './light.js';
import { SKY } from './sky.js';
import { TOP, R0, YK, K, N, FLOOR, cell } from './tower.js';

const TAU = Math.PI * 2, SEA = -.9;
const rnd = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

/* ---------- cut-paper solids: flat facets, one colour each, alpha = how much it glows by itself at night ---------- */
const paper = new THREE.ShaderMaterial({
  uniforms: U, side: THREE.DoubleSide,
  vertexShader: `attribute vec4 color; varying vec4 vC; varying vec3 vN, vW; void main(){ vC = color; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `${LIGHT} varying vec4 vC; varying vec3 vN, vW; void main(){ vec3 n = normalize(vN); vec3 c = shade(vC.rgb, n, .95, 1.); c = mix(c, vC.rgb * 1.15, vC.a * (.25 + .75 * uNight)); c = haze(c, distance(cameraPosition, vW)); ${OUT} }`,
});
export class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geo, color, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, glow = 0, tint = 0, rand = Math.random } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(), m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    g.applyMatrix4(m); const P = g.attributes.position, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), col = new THREE.Color(color), t = new THREE.Color();
    for (let i = 0; i < P.count; i += 3) {
      a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); c.fromBufferAttribute(P, i + 2);
      const n = b.clone().sub(a).cross(c.clone().sub(a)); if (n.lengthSq() < 1e-12) continue; n.normalize(); t.copy(col).multiplyScalar(1 + (rand() - .5) * tint);
      for (const v of [a, b, c]) { this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); this.c.push(t.r, t.g, t.b, glow); }
    }
    return this;
  }
  mesh() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 4));
    return new THREE.Mesh(g, paper);
  }
}
const cyl = (r1, r2, h, n = 16, open = false) => new THREE.CylinderGeometry(r1, r2, h, n, 1, open), box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

/* ---------- the sea ---------- */
const CONE = /* glsl */`
  float cone(vec3 o, vec3 d){ const float k = ${(R0 / YK).toFixed(7)}; float r = ${R0.toFixed(1)} - k * o.y, A = dot(d.xz, d.xz) - k * k * d.y * d.y, B = 2. * (dot(o.xz, d.xz) + k * r * d.y), C = dot(o.xz, o.xz) - r * r, q = B * B - 4. * A * C;
    if (q < 0.) return -1.; float t = (-B - sqrt(q)) / (2. * A), y = o.y + d.y * t; return t > 0. && y < ${TOP.toFixed(3)} && y > -2. ? t : -1.; }
  float drum(vec3 o, vec3 d, float r, float y0, float y1){ float A = dot(d.xz, d.xz), B = 2. * dot(o.xz, d.xz), C = dot(o.xz, o.xz) - r * r, q = B * B - 4. * A * C; if (q < 0.) return -1.;
    float t = (-B - sqrt(q)) / (2. * A), y = o.y + d.y * t; return t > 0. && y > y0 && y < y1 ? t : -1.; }`;

function createSea(S, mosaic, floors) {
  const mats = { uShut: { value: floors.map(f => new THREE.Color(f.shutter)) }, uMosaic: { value: mosaic }, uRot: { value: 0 }, uBeam: { value: new THREE.Vector2(0, 1) }, uFar: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...U, ...S, ...mats },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`${LIGHT} ${SKY} ${CONE} uniform sampler2D uMosaic; uniform vec3 uShut[24]; uniform vec3 uSea; uniform float uRot; uniform vec2 uBeam; varying vec3 vW;
      vec2 g2(vec2 p){ float a = hash1(p) * 6.2832; return vec2(cos(a), sin(a)); }
      float gn(vec2 p){ vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f); return mix(mix(dot(g2(i), f), dot(g2(i + vec2(1., 0.)), f - vec2(1., 0.)), u.x), mix(dot(g2(i + vec2(0., 1.)), f - vec2(0., 1.)), dot(g2(i + 1.), f - 1.), u.x), u.y); }
      float wave(vec2 p, float t){ return gn(p * vec2(.16, .34) + vec2(t * .10, t * .05)) * 1.1 + gn(p * vec2(.40, .95) - vec2(t * .13, -t * .09)) * .5 + gn(p * vec2(1.1, 2.3) + vec2(-t * .22, t * .17)) * .2; }
      vec3 wall(vec3 p){ float i = -log(max(1. - p.y / ${YK.toFixed(4)}, .01)) * ${(N / K).toFixed(3)}, m = mod(-(atan(p.x, p.z) - uRot) / ${TAU.toFixed(6)} * 60., 60.), f = (i - m) / 60.;
        float h = clamp(floor(f), 0., 23.), y = fract(f) * ${FLOOR.toFixed(1)}; vec3 c = textureLod(uMosaic, vec2(fract((59.5 - m) / 60.), (h * 24. + 24. - min(y, 23.9)) / 576.), 2.6).rgb;
        float px = abs(fract(m + .5) - .5) * 16.; c = mix(c, uShut[int(h)], .85 * smoothstep(5.6, 4.6, px) * smoothstep(3.4, 4.6, y) * smoothstep(19.6, 18.4, y)); vec3 n = normalize(vec3(p.x, .75, p.z)); c = shade(c * .92, n, 1., .9); return mix(c, c * .6, smoothstep(21., 24.5, y)); }
      void main(){
        vec3 V = vW - cameraPosition; float dist = length(V); V /= dist; float t = uTime, fade = 1. / (1. + dist * .010);
        vec2 e = vec2(.22, 0.); float h0 = wave(vW.xz, t), hx = wave(vW.xz + e.xy, t), hz = wave(vW.xz + e.yx, t); vec2 g = vec2(hx - h0, hz - h0) / e.x;
        float calm = .34 * fade; vec3 n = normalize(vec3(-g.x * calm * .7, 1., -g.y * calm)), R = reflect(V, n); R.y = abs(R.y) + .004; R = normalize(R);
        float fr = .03 + .97 * pow(1. - clamp(dot(-V, n), 0., 1.), 5.);
        vec3 sky = skyCol(R), refl = sky; float hit = cone(vW, R), k = -1.;
        if (hit > 0.) { vec3 p = vW + R * hit; refl = mix(wall(p), sky, .16); vec3 dl = p - uWin.xyz; refl += uWinCol * uWin.w * 5. * exp(-dot(dl, dl) * 1.1); }
        else { k = drum(vW, R, 2.2, ${TOP.toFixed(2)}, ${(TOP + 8).toFixed(2)}); if (k > 0.) refl = shade(vec3(.75, .68, .6), normalize(vec3((vW + R * k).xz, 0.).xzy), .9, .8); }
        // the sea keeps some of its own colour, darker in the troughs
        vec3 deep = uSea * (.80 + .55 * h0) * (.55 + .45 * (1. - uNight)); vec3 c = mix(deep, refl, clamp(fr * 1.15 + .10, 0., .92));
        float gl = max(dot(R, uSun), 0.); c += uGlow * (pow(gl, 420.) * 2.4 + pow(gl, 60.) * .16) * step(-.03, uSun.y) * step(hit, 0.);
        float gm = max(dot(R, uMoon), 0.); c += vec3(.82, .88, 1.) * (pow(gm, 520.) * 1.5 + pow(gm, 60.) * .10) * uMoonLit * uNight * step(hit, 0.);
        // the lamp of the lighthouse and its beam sweep over the water
        vec3 L = normalize(vec3(0., ${(TOP + 5.6).toFixed(2)}, 0.) - vW); c += vec3(1., .82, .52) * pow(max(dot(R, L), 0.), 900.) * (.3 + 1.7 * uNight);
        float ang = dot(normalize(vW.xz), uBeam); c += vec3(1., .86, .6) * smoothstep(.9965, 1., ang) * exp(-length(vW.xz) * .012) * (.05 + .22 * uNight) * (.55 + 1.2 * max(h0, 0.));
        // short strokes of foam, and a ring of it round the islet
        float st = smoothstep(.33, .46, h0 + .12 * gn(vW.xz * vec2(2.2, 6.))) * fade; c = mix(c, uHor * .55 + .42 * (1. - uNight * .75), st * .42);
        float ed = length(vW.xz) + 1.1 * gn(vW.xz * .55) + .35 * sin(t * .5 + atan(vW.x, vW.z) * 9.); c = mix(c, uHor * .5 + .5 * (1. - uNight * .7), .62 * smoothstep(18.1, 17.4, ed)); c = mix(c, uHor * .5 + .4 * (1. - uNight * .7), .35 * smoothstep(.5, .1, abs(ed - 19.2)));
        // far water melts into the sky
        c = mix(c, uHor, smoothstep(220., 900., dist) * .85); ${OUT} }`,
  });
  const m = new THREE.Mesh(new THREE.CircleGeometry(1600, 48), mat); m.rotation.x = -Math.PI / 2; m.position.y = SEA; m.frustumCulled = false; m.renderOrder = -50;
  return { mesh: m, u: mats };
}

/* ---------- the islet ---------- */
function createIslet() {
  const k = new Kit(), R = rnd(7), rand = R, rings = [[8.5, 0], [11.4, 0], [12.4, -.02], [13.6, -.16], [15, -.42], [16.4, -.95], [17.4, -1.7]], NN = 56;
  const wob = Array.from({ length: NN }, (_, i) => Math.sin(i * .9) * .5 + Math.sin(i * 2.3 + 1) * .4 + (R() - .5) * .8);
  const pt = (j, i) => { const [r, y] = rings[j], a = i / NN * TAU, q = j > 1 ? wob[i % NN] * (j - 1) * .22 : 0; return [Math.sin(a) * (r + q), y + (j > 2 && j < 5 ? (hash(i, j) - .5) * .30 : 0), Math.cos(a) * (r + q)]; };
  const hash = (a, b) => { const v = Math.sin(a % NN * 127.1 + b * 311.7) * 43758.5; return v - Math.floor(v); };
  const cols = ['#e6d3ae', '#ddc79e', '#d6bd94', '#c5a985', '#a58d78', '#7d7076'];
  for (let j = 0; j < rings.length - 1; j++) { const g = new THREE.BufferGeometry(), p = []; for (let i = 0; i < NN; i++) { const a = pt(j, i), b = pt(j, i + 1), c = pt(j + 1, i + 1), d = pt(j + 1, i); p.push(...a, ...d, ...c, ...a, ...c, ...b); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); k.add(g, cols[j], { tint: .14, rand }); }
  const rock = new THREE.DodecahedronGeometry(1, 0), stones = ['#9a8a84', '#b19c88', '#867a80', '#c2ab90'];
  for (let i = 0; i < 46; i++) { const a = R() * TAU, r = 14.6 + R() * 2.8, s = .25 + R() * R() * 1.05; if (a > .30 && a < .72) continue; k.add(rock, stones[i % 4], { x: Math.sin(a) * r, y: -.75 + R() * .25, z: Math.cos(a) * r, rx: R() * 3, ry: R() * 3, sx: s * 1.2, sy: s * .8, sz: s, tint: .16, rand }); }
  // cypresses, in two uneven clumps
  const tree = (a, r, h, w = 1) => { const x = Math.sin(a) * r, z = Math.cos(a) * r; k.add(cyl(.09, .13, .6, 5), '#6b4a3a', { x, y: .2, z }); const g = new THREE.LatheGeometry([[0, 0], [.34, .22], [.46, .75], [.42, 1.6], [.26, 2.7], [.08, 3.6], [0, 3.8]].map(([p, q]) => new THREE.Vector2(p * w, q)), 7); k.add(g, '#2f6b52', { x, y: .38, z, sy: h, tint: .22, rand, ry: a * 7 }); };
  tree(1.36, 13.1, 1.12); tree(1.50, 13.7, .82); tree(1.22, 13.5, .66); tree(-1.42, 13.4, .95); tree(-1.28, 13.9, .62); tree(2.5, 13, 1); tree(-2.3, 13, .9);
  const bush = new THREE.IcosahedronGeometry(1, 0); for (const [a, r, s, c] of [[1.62, 13.4, .5, '#4f8a57'], [1.10, 13.6, .42, '#6d9a4f'], [-1.56, 13.3, .55, '#4f8a57'], [-1.12, 13.8, .4, '#7aa354'], [-.62, 13.6, .38, '#6d9a4f'], [.86, 13.5, .3, '#4f8a57']]) k.add(bush, c, { x: Math.sin(a) * r, y: .05 + s * .4, z: Math.cos(a) * r, sx: s * 1.3, sy: s, sz: s, tint: .2, rand });
  // the pier where the ferry stops
  const pa = .50, dir = [Math.sin(pa), Math.cos(pa)]; for (let i = 0; i < 17; i++) { const r = 12.6 + i * .62; k.add(box(1.7, .12, .54), i % 2 ? '#b98a5e' : '#a97a52', { x: dir[0] * r, y: -.02, z: dir[1] * r, ry: pa, tint: .16, rand }); }
  for (const r of [14.6, 17, 19.4, 22]) for (const s of [-.78, .78]) k.add(cyl(.09, .09, 1.9, 6), '#7a5a48', { x: dir[0] * r + dir[1] * s, y: -.55, z: dir[1] * r - dir[0] * s });
  const lx = dir[0] * 22 + dir[1] * .78, lz = dir[1] * 22 - dir[0] * .78; k.add(cyl(.05, .07, 2.4, 6), '#2f3a55', { x: lx, y: 1.1, z: lz }); k.add(new THREE.OctahedronGeometry(.26, 1), '#ffd98a', { x: lx, y: 2.45, z: lz, glow: 1 }); k.add(cyl(0, .3, .22, 8), '#2f3a55', { x: lx, y: 2.76, z: lz });
  return { mesh: k.mesh(), lamp: new THREE.Vector3(lx, 2.45, lz) };
}

/* ---------- the lighthouse on the roof; its beam is the second hand ---------- */
function createLantern() {
  const g = new THREE.Group(), k = new Kit(), c = cell(N + 60), r = c.r, y = TOP; const rand = rnd(3);
  k.add(new THREE.CircleGeometry(r + .02, 60), '#e9d9bd', { y: y - .02, rx: -Math.PI / 2 });
  k.add(cyl(r + .32, r + .32, .16, 60), '#efe2c8', { y: y + .02 });                                       // parapet
  for (let i = 0; i < 60; i++) { const a = i / 60 * TAU; k.add(box(.09, .5, .09), '#efe2c8', { x: Math.sin(a) * (r + .1), y: y + .3, z: Math.cos(a) * (r + .1), ry: a }); }
  k.add(new THREE.TorusGeometry(r + .1, .07, 5, 60), '#f6ecd6', { y: y + .56, rx: Math.PI / 2 });
  k.add(cyl(2.35, 2.9, 3.4, 20), '#f3e8d2', { y: y + 1.7, tint: .05, rand }); k.add(cyl(2.52, 2.62, .8, 20), '#d8503f', { y: y + 1.75 });
  k.add(box(.9, 1.3, .2), '#8a3b36', { x: 0, y: y + .65, z: 2.8 });                                          // a door
  k.add(cyl(2.9, 2.5, .34, 20), '#d8503f', { y: y + 3.55 });
  for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; k.add(box(.06, .62, .06), '#f6ecd6', { x: Math.sin(a) * 2.78, y: y + 4, z: Math.cos(a) * 2.78 }); }
  k.add(new THREE.TorusGeometry(2.78, .05, 5, 40), '#f6ecd6', { y: y + 4.3, rx: Math.PI / 2 });
  for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU; k.add(box(.10, 2.3, .10), '#8f3530', { x: Math.sin(a) * 1.55, y: y + 4.85, z: Math.cos(a) * 1.55, ry: a }); }
  const dome = new THREE.LatheGeometry([[1.95, 0], [1.9, .2], [1.55, .85], [1.0, 1.4], [.45, 1.75], [.2, 1.9], [.16, 2.3], [0, 2.35]].map(([p, q]) => new THREE.Vector2(p, q)), 18); k.add(dome, '#d8503f', { y: y + 5.95, tint: .05, rand });
  k.add(new THREE.IcosahedronGeometry(.26, 1), '#f0c069', { y: y + 8.45 }); k.add(cyl(.03, .05, 1.1, 5), '#8f3530', { y: y + 9.1 });
  // a small life on the terrace: a table, a pot, a line of washing
  k.add(cyl(.5, .5, .06, 9), '#f6ecd6', { x: -4.6, y: y + .62, z: 2.7 }); k.add(cyl(.05, .05, .6, 5), '#7a5a48', { x: -4.6, y: y + .3, z: 2.7 });
  k.add(cyl(.34, .24, .5, 8), '#c96f4a', { x: 4.9, y: y + .25, z: 3 }); k.add(new THREE.IcosahedronGeometry(.62, 0), '#3f7d58', { x: 4.9, y: y + 1, z: 3, sy: 1.2, tint: .2, rand });
  k.add(cyl(.34, .24, .5, 8), '#c96f4a', { x: -5.3, y: y + .25, z: -.6 }); k.add(new THREE.IcosahedronGeometry(.55, 0), '#5c9450', { x: -5.3, y: y + .9, z: -.6, sy: 1.1, tint: .2, rand });
  const body = k.mesh(); g.add(body);
  const lampY = y + 4.95, lamp = new THREE.Mesh(new THREE.SphereGeometry(.62, 16, 12), new THREE.ShaderMaterial({ uniforms: U, vertexShader: `void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: `${LIGHT} void main(){ vec3 c = mix(vec3(1., .93, .72), vec3(1.25, 1.02, .68), uNight); ${OUT} }` })); lamp.position.y = lampY; g.add(lamp);
  // the beam: two crossed sheets that fade along their length and towards their edges
  const bp = [], bu = []; for (let i = 0; i < 12; i++) { const a = i / 12, b = (i + 1) / 12; bu.push(-1, a, 1, a, 1, b, -1, a, 1, b, -1, b); for (let k = 0; k < 6; k++) bp.push(0, 0, 0); }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(bu, 2));
  const beamU = { uK: { value: 0 } }, beam = new THREE.Mesh(bg, new THREE.ShaderMaterial({ uniforms: { ...U, ...beamU }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vU; void main(){ vU = uv; float t = uv.y * uv.y; vec3 o = (modelMatrix * vec4(0., 0., 0., 1.)).xyz, d = normalize(mat3(modelMatrix) * vec3(0., 0., 1.)), p = o + d * (1. + t * 105.), s = normalize(cross(d, p - cameraPosition) + vec3(0., 1e-4, 0.)); p += s * uv.x * (.42 + t * 7.5); vU.y = t; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `${LIGHT} uniform float uK; varying vec2 vU; void main(){ float e = 1. - abs(vU.x); float a = e * e * (3. - 2. * e) * pow(1. - vU.y, 1.5) * exp(-vU.y * 1.6); a *= mix(.022, .50, smoothstep(0., .8, uNight)) * uK; vec3 c = vec3(1., .88, .62) * a; ${OUT} }` }));
  beam.position.y = lampY; beam.frustumCulled = false; beam.renderOrder = 40; g.add(beam);
  return { group: g, beam, beamU, lampY };
}

/* ---------- soft round lights that always face the viewer ---------- */
function sprite(color, inner = .16) {
  const u = { uCol: { value: new THREE.Color(color) }, uA: { value: 1 }, uPos: { value: new THREE.Vector3() }, uSize: { value: 1 }, uIn: { value: inner } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending,
    vertexShader: `uniform vec3 uPos; uniform float uSize; varying vec2 vP; void main(){ vP = position.xy; vec4 v = viewMatrix * vec4(uPos, 1.); v.xy += position.xy * uSize; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform vec3 uCol; uniform float uA, uIn; varying vec2 vP; void main(){ float r = length(vP); float a = exp(-r * r * 7.) * .55 + exp(-r * r / (uIn * uIn)) * .9; a *= smoothstep(1., .75, r); gl_FragColor = vec4(uCol * a * uA, 1.); \n#include <colorspace_fragment>\n }` }));
  m.frustumCulled = false; m.renderOrder = 50; return { mesh: m, u };
}

/* ---------- clouds: circles cut out of paper, two layers each ---------- */
function createClouds(S) {
  const g = new THREE.Group(), R = rnd(21), list = [];
  for (let i = 0; i < 11; i++) {
    const n = 4 + Math.floor(R() * 4), blobs = [], peak = .25 + R() * .5; for (let j = 0; j < 8; j++) { const t = (j + .2 + .6 * R()) / n, on = j < n, hump = Math.max(0, 1 - Math.abs(t - peak) * 2.1), r = .07 + .07 * R() + .15 * hump; blobs.push(new THREE.Vector3(on ? -.76 + 1.52 * t : 9, on ? -.25 + r * (.25 + .75 * R()) : 0, on ? r : .001)); }
    const far = R(), u = { uB: { value: blobs }, uHaze2: { value: .18 + far * .40 } };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 1), new THREE.ShaderMaterial({ uniforms: { ...U, ...S, ...u }, transparent: true, depthWrite: false,
      vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: /* glsl */`${LIGHT} ${SKY} uniform vec3 uB[8]; uniform float uHaze2; varying vec2 vP;
        float cloud(vec2 p){ float d = 9.; vec2 b = abs(p - vec2(0., -.225)) - vec2(.76, .001); d = length(max(b, 0.)) - .035; for (int i = 0; i < 8; i++) { vec2 q = p - uB[i].xy; d = min(d, max(length(q) - uB[i].z, -.26 - p.y)); } return d; }
        void main(){ float w = fwidth(vP.x) * 1.2, a = smoothstep(w, -w, cloud(vP)); if (a < .01) discard; float up = smoothstep(-.26, .12, vP.y);
          vec3 lit = uAmbTop * .62 + uSunCol * .52, low = mix(uHor, uMid, .55) * .96; vec3 c = mix(low, lit, .30 + .5 * up); float b = smoothstep(w, -w, cloud(vP * 1.07 + vec2(uSun.x > 0. ? -.045 : .045, -.055))); c = mix(c, lit * 1.05, b * .5);
          c = mix(c, uHor, uHaze2 * (1. - .4 * up)); c = mix(c, uMid * .72 + .05, smoothstep(.2, .9, uNight) * .78); ${OUT} gl_FragColor.a = a * mix(.97, .60, uNight) * mix(.45, 1., smoothstep(-.27, -.10, vP.y)); }` }));
    const s = 8 + R() * 13; m.scale.set(s, s, 1); m.position.set(-125 + i * 25 + R() * 14, 20 + R() * 44 + far * 6, -60 - far * 110); m.renderOrder = -40 - far; list.push({ m, v: .22 + (1 - far) * .35 }); g.add(m);
  }
  return { group: g, move(dt) { for (const { m, v } of list) { m.position.x -= v * dt; if (m.position.x < -130) m.position.x = 130; } } };
}

/* ---------- gulls by day ---------- */
function createBirds() {
  const n = 7, g = new THREE.InstancedBufferGeometry(); g.instanceCount = n;
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .16, 0, 0, -.16, 1, 0, .02, 0, 0, .16, -1, 0, .02, 0, 0, -.16], 3)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, (_, i) => rnd(i * 77 + 5)()), 4));
  const u = { uShow: { value: 1 } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, ...u }, side: THREE.DoubleSide, transparent: true,
    vertexShader: `attribute vec4 aS; uniform float uTime; varying float vK; void main(){ float t = uTime * (.10 + .05 * aS.x) + aS.y * 40., r = 13. + aS.z * 13., f = uTime * (5. + 3. * aS.w) + aS.x * 9.; vec3 p = position; float glide = smoothstep(-.2, .5, sin(uTime * .5 + aS.y * 20.)); p.y += abs(p.x) * (.18 + .55 * sin(f) * glide); p *= .62;
      float a = t; vec3 c = vec3(sin(a) * r, 12. + aS.w * 24. + sin(t * 1.7) * 1.6, cos(a) * r * .8); float d = -a; float cs = cos(a), sn = sin(a); p = vec3(p.x * sn + p.z * cs, p.y, p.x * cs - p.z * sn); vK = abs(position.x); gl_Position = projectionMatrix * viewMatrix * vec4(c + p, 1.); }`,
    fragmentShader: `${LIGHT} uniform float uShow; varying float vK; void main(){ vec3 c = mix(vec3(.98, .97, .95), vec3(.35, .37, .45), smoothstep(.70, .95, vK)) * (uAmbTop * .7 + uSunCol * .5); ${OUT} gl_FragColor.a = uShow; }` }));
  m.frustumCulled = false; m.renderOrder = 5; return { mesh: m, u };
}

/* ---------- the ferry: one round trip an hour, moored at the pier around the half hour ---------- */
function createFerry() {
  const k = new Kit(), hull = new THREE.Shape(); hull.moveTo(-2.6, .55); hull.lineTo(-2.1, -.5); hull.lineTo(2.0, -.5); hull.lineTo(2.9, .75); hull.closePath();
  k.add(new THREE.ExtrudeGeometry(hull, { depth: 1.5, bevelEnabled: false }), '#2f5f86', { z: -.75 }); k.add(box(5.0, .14, 1.62), '#f4ead6', { y: .58, x: .05 }); k.add(box(2.7, .85, 1.1), '#f7efe0', { x: -.5, y: 1.05 }); k.add(box(3.0, .1, 1.3), '#d8503f', { x: -.5, y: 1.52 });
  for (const x of [-1.4, -.8, -.2, .4]) k.add(box(.32, .32, 1.14), '#ffce7a', { x, y: 1.1, glow: 1 }); k.add(cyl(.2, .24, .9, 9), '#d8503f', { x: -1.0, y: 2 }); k.add(cyl(.21, .21, .2, 9), '#f7efe0', { x: -1.0, y: 2.15 }); k.add(cyl(.03, .03, 1.5, 4), '#7a5a48', { x: 1.6, y: 1.4 }); k.add(new THREE.OctahedronGeometry(.12), '#ffd98a', { x: 1.6, y: 2.2, glow: 1 });
  const m = k.mesh(); m.scale.setScalar(.92); return m;
}

export function createWorld(scene, sky, mosaic, floors) {
  const sea = createSea(sky.S, mosaic, floors), islet = createIslet(), lantern = createLantern(), clouds = createClouds(sky.S), birds = createBirds(), ferry = createFerry();
  const flare = sprite('#ffe2a6', .10), halo = sprite('#ffb45a', .10), pier = sprite('#ffc878', .08);
  pier.u.uPos.value.copy(islet.lamp); pier.u.uSize.value = 1.8; flare.u.uPos.value.set(0, lantern.lampY, .7);
  const all = new THREE.Group(); all.add(sea.mesh, islet.mesh, lantern.group, clouds.group, birds.mesh, ferry, flare.mesh, halo.mesh, pier.mesh); scene.add(all);
  let last = 0;
  return {
    group: all, halo, flare, lampY: lantern.lampY,
    update({ exact, second, rot, time, calm, zoom }) {
      const dt = Math.min(.1, time - last), night = U.uNight.value; last = time;
      sea.u.uRot.value = rot; const a = -second / 60 * TAU; lantern.beam.rotation.y = a; sea.u.uBeam.value.set(Math.sin(a), Math.cos(a));
      const front = Math.max(0, Math.cos(a)), flash = Math.pow(front, 260); lantern.beamU.uK.value = 1;
      flare.u.uSize.value = 2.6 + 2.4 * night + flash * (7 + 7 * night); flare.u.uA.value = .30 + .35 * night + flash * .9;
      pier.u.uA.value = night * .9; pier.mesh.visible = night > .02; birds.u.uShow.value = 1 - THREE.MathUtils.smoothstep(night, .25, .6); birds.mesh.visible = birds.u.uShow.value > .01;
      if (!calm) clouds.move(dt);
      // the ferry leaves the pier on the hour and is back at half past
      const f = (exact % 60) / 60, away = .5 - .5 * Math.cos(f * TAU), px = 13.2 + away * 96, pz = 21 - away * 34, dir = f < .5 ? 1 : -1;
      ferry.position.set(px, SEA + .42 + Math.sin(time * .9) * .05, pz); ferry.rotation.set(Math.sin(time * .7) * .02, dir > 0 ? .33 : .33 + Math.PI, Math.sin(time * .8) * .025);
    },
  };
}
