// The room behind the open window: a paper theatre four tiles deep per sheet.
// Room coordinates are tiles: x to the right, y up from the floor of the apartment, z out of the wall.
import * as THREE from '../vendor/three.module.min.js';
import { U, OUT } from './light.js';
import { cell } from './tower.js';
import { person, drawResident, drawProp, drawLamp, drawDecor, shadeHex, PAINT } from './figure.js';

const T = 1 / 30.3, HALF = 7.6, TOPY = 19.9, DEEP = -12.5, TABLE = 6.25;
const SWING = new Set(['birdcage', 'basket', 'clothesline', 'spider', 'spiderweb']), FLOAT = new Set(['butterfly', 'kite', 'balloon', 'moon']), GLOW = { candle: [100, 40, 1], lantern: [100, 96, 1], lightbulb: [100, 80, 1.1], star: [100, 100, 1], moon: [100, 100, 1] }, RING = new Set(['alarm-clock', 'telephone']);

const LAMP = /* glsl */`uniform vec3 uLamp, uDay; uniform float uOn; uniform float uTime;
  vec3 roomLight(vec3 p, vec3 n){ vec3 d = uLamp - p; float l = length(d), lam = .62 + .38 * max(dot(n, d / l), 0.); float day = .62 + .38 * smoothstep(-13., -1., p.z);
    return uDay * day + vec3(1.04, .77, .50) * uOn * lam * (1.02 / (1. + l * l * .0068)) * (1. + .015 * sin(uTime * 7.) * sin(uTime * 3.1)); }
  vec3 soft(vec3 c){ return mix(c, 1. - .34 * exp((.66 - c) / .34), step(.66, c)); }`;   // soft(): bright paper next to the lamp keeps its pattern

export function createRoom(data, props) {
  const group = new THREE.Group(), shared = { uTime: U.uTime, uLamp: { value: new THREE.Vector3(3, 15, -6) }, uDay: { value: new THREE.Color(1, 1, 1) }, uOn: { value: 1 } };
  group.visible = false;

  /* walls, ceiling and table */
  const pos = [], nor = [], kind = [], add = (a, b, c, d, n, k) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); for (let i = 0; i < 6; i++) { nor.push(...n); kind.push(k); } }, H = HALF, Z = DEEP;
  add([-H, 0, Z], [H, 0, Z], [H, TOPY, Z], [-H, TOPY, Z], [0, 0, 1], 0); add([-H, 0, -1.5], [-H, 0, Z], [-H, TOPY, Z], [-H, TOPY, -1.5], [1, 0, 0], 1); add([H, 0, Z], [H, 0, -1.5], [H, TOPY, -1.5], [H, TOPY, Z], [-1, 0, 0], 1);
  add([-H, TOPY, Z], [H, TOPY, Z], [H, TOPY, -1.5], [-H, TOPY, -1.5], [0, -1, 0], 2); add([-H, 0, -1.5], [H, 0, -1.5], [H, 0, Z], [-H, 0, Z], [0, 1, 0], 3);
  add([-H, TABLE, -1.75], [H, TABLE, -1.75], [H, TABLE, -4.62], [-H, TABLE, -4.62], [0, 1, 0], 4); add([-H, 0, -1.75], [H, 0, -1.75], [H, TABLE, -1.75], [-H, TABLE, -1.75], [0, 0, 1], 5);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1));
  const box = { uPaper: { value: null }, uWood: { value: new THREE.Color() }, uCeil: { value: new THREE.Color() }, uDado: { value: new THREE.Color() }, uRep: { value: 4.6 } };
  const shell = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...shared, ...box }, side: THREE.DoubleSide,
    vertexShader: `attribute float aKind; varying float vK; varying vec3 vP, vN; void main(){ vK = aKind; vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */`${LAMP} uniform sampler2D uPaper; uniform vec3 uWood, uCeil, uDado; uniform float uRep; varying float vK; varying vec3 vP, vN;
      void main(){ vec3 alb; float ao = 1., k = floor(vK + .5);
        if (k < 1.5) { vec2 q = k < .5 ? vP.xy : vec2(vP.z, vP.y); alb = texture2D(uPaper, q / uRep).rgb; alb = mix(alb, uDado, smoothstep(5.02, 4.98, vP.y)); alb = mix(alb, uCeil, smoothstep(TOP - .62, TOP - .58, vP.y));
          float e = min(k < .5 ? ${HALF} - abs(vP.x) : vP.z - (${DEEP}), TOP - vP.y); ao = mix(.62, 1., smoothstep(-.2, 3.4, e)); if (k > .5) ao *= .84; }
        else if (k < 2.5) { alb = uCeil * .92; ao = mix(.70, 1., smoothstep(-13., -6., vP.z)); }
        else if (k < 3.5) alb = uWood * .7;
        else if (k < 4.5) { float s = fract(vP.z * .62); alb = uWood * (.96 + .08 * sin(vP.x * 1.3 + floor(vP.z * .62) * 2.)) * mix(.86, 1., smoothstep(0., .07, s)); ao = mix(1.02, .74, smoothstep(-3.0, -4.7, vP.z)); }
        else { alb = uWood * .72 * mix(.8, 1., step(vP.y, ${TABLE} - .42)) ; if (vP.y > ${TABLE} - .42) alb = uWood * 1.06; }
        vec3 c = soft(alb * roomLight(vP, vN) * ao); ${OUT} }`.replaceAll('TOP', TOPY.toFixed(2)),
  }));
  shell.frustumCulled = false; group.add(shell);

  /* paper sheets */
  const sheetGeo = new THREE.PlaneGeometry(1, 1), sheets = [], glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const sheet = (canvas, w, h, z, { mute = 0, add = false, tex = null } = {}) => {
    const t = tex || new THREE.CanvasTexture(canvas); if (!tex) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; }
    const u = { uT: { value: t }, uMute: { value: mute }, uFog: { value: box.uDado.value }, uA: { value: 1 }, uTint: { value: new THREE.Color(1, .82, .5) } };
    const m = new THREE.Mesh(sheetGeo, new THREE.ShaderMaterial({ uniforms: { ...shared, ...u }, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `varying vec2 vU; varying vec3 vP; uniform mat4 uRoom; void main(){ vU = uv; vP = (uRoom * modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `${LAMP} uniform sampler2D uT; uniform float uMute, uA; uniform vec3 uFog, uTint; varying vec2 vU; varying vec3 vP; void main(){ vec4 t = texture2D(uT, vU); if (t.a < .004) discard; vec3 c = ${add ? 'uTint * t.a * uA' : 'soft(mix(t.rgb, uFog, uMute) * min(roomLight(vP, vec3(0., 0., 1.)) * 1.04, vec3(1.35)))'}; ${OUT} gl_FragColor.a = ${add ? '1.' : 't.a * uA'}; }` }));
    m.material.uniforms.uRoom = roomInv; m.scale.set(w, h, 1); m.renderOrder = 100 + z; m.frustumCulled = false; const pivot = new THREE.Group(); pivot.position.z = z; pivot.add(m); group.add(pivot); sheets.push(pivot); return { pivot, m, u: m.material.uniforms };
  };
  const roomInv = { value: new THREE.Matrix4() };
  // put a pen drawing so that its origin sits at (x, y) and turns around (px, py), all in drawing units from the origin
  const place = (s, pen, x, y, k = 1, px = 0, py = 0) => { s.pivot.position.x = x + px * T * k; s.pivot.position.y = y - py * T * k; s.m.position.set((pen.w / 2 - pen.ox - px) * T * k, -(pen.h / 2 - pen.oy - py) * T * k, 0); s.home = s.pivot.position.clone(); return s; };

  let cur = null; const col = c => new THREE.Color(c);
  function clear() { for (const s of sheets.splice(0)) { group.remove(s); const m = s.children[0]; if (m.material.uniforms.uT.value !== glowTex) m.material.uniforms.uT.value.dispose(); m.material.dispose(); } if (box.uPaper.value) box.uPaper.value.dispose(); box.uPaper.value = null; cur = null; group.visible = false; }

  function show(n, half, k = 2.2) {                        // half: {g, age, mood, wear, prop}
    clear(); const f = data.floors[Math.floor(n / 60)], P = f.palette, dir = (n * 7 + (n >> 3)) % 2 ? 1 : -1, c = cell(n); group.position.set(Math.sin(c.a) * c.r, c.y, Math.cos(c.a) * c.r); group.rotation.y = c.a; group.scale.setScalar(c.u);
    // wallpaper: the pattern belongs to the minute, the colours to the hour
    const deepRoom = (n * 13 + (n / 60 | 0)) % 3 === 0, mix = (a, b, t) => '#' + col(a).lerp(col(b), t).getHexString(), ground = deepRoom ? mix(mix(P[1], P[2], .35), PAINT.ink, .12) : mix(P[3], PAINT.sand, .30);
    const ink = deepRoom ? [ground, mix(ground, P[3], .16), mix(ground, P[3], .34), mix(ground, P[4], .55)] : [ground, mix(ground, P[1], .20), mix(ground, P[1], .42), mix(ground, P[4], .50)], px = data.rooms[n % 60].px, buf = new Uint8Array(24 * 24 * 4);
    for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) { const h = parseInt(ink[+px[(23 - y) * 24 + x]].slice(1), 16), o = (y * 24 + x) * 4; buf[o] = h >> 16; buf[o + 1] = h >> 8 & 255; buf[o + 2] = h & 255; buf[o + 3] = 255; }
    const t = new THREE.DataTexture(buf, 24, 24); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; box.uPaper.value = t;
    box.uWood.value.set([PAINT.wood, '#b98256', PAINT.cocoa, mix(P[2], PAINT.wood, .35), PAINT.sand][(n * 5) % 5 === 0 ? n % 5 : (n * 3) % 5]); box.uCeil.value.set(mix(PAINT.cream, P[3], .3)); box.uDado.value.set(mix(ground, deepRoom ? P[2] : P[1], .45));

    const def = props.props[half.prop], kind = def ? def.p : 'none', q = person(n, half), R = drawResident(q, def, kind, dir, k), side = ['table', 'floor', 'wall', 'hang', 'air'].includes(kind), hx = side ? -dir * (kind === 'table' ? 1.15 : 1.3) : 0, hy = TABLE + R.low * T;
    // lamp and wall
    const lampX = kind === 'table' || kind === 'floor' || kind === 'none' || kind === 'hand' ? dir * 3.5 : -dir * 3.9, lp = drawLamp(n, P[4], k * .8), lamp = place(sheet(lp.c, lp.w * T * 1.05, lp.h * T * 1.05, -7.4), lp, lampX, 16.9, 1.05, 0, -60); shared.uLamp.value.set(lampX, 15.4, -6.2);
    const glow = sheet(null, 8.5, 8.5, -7.3, { add: true, tex: glowTex }); glow.pivot.position.set(lampX, 15.2, -7.3);
    if (kind !== 'wall') { const dp = drawDecor(n, P, k * .62), dx = kind === 'hang' || kind === 'air' ? -dir * 1.6 : -dir * (2.7 + (n % 3) * .4); place(sheet(dp.c, dp.w * T, dp.h * T, -12.2, { mute: .34 }), dp, dx, 14.4 + (n % 4) * .35); }
    // the resident
    const by = {}; for (const l of R.layers) by[l.id] = place(sheet(l.pen.c, l.pen.w * T, l.pen.h * T, l.z), l.pen, hx, hy, 1, 0, l.id === 'head' || l.id === 'blink' ? 58 : l.id === 'body' ? 200 : 110); by.blink.pivot.visible = false;
    let prop = null, light = null; if (def) { const d = drawProp(def, props.palette, k), S = R.prop.s, w = d.pen.w * S * T, h = d.pen.h * S * T; prop = sheet(d.pen.c, w, h, R.prop.z);
      const zFix = kind === 'wall' ? 1 : 1, cx = hx + R.prop.x * T * zFix, cy = kind === 'wall' ? 14.6 : kind === 'hang' ? TOPY - 1.4 - h / 2 + .9 : hy - R.prop.y * T, piv = kind === 'table' || kind === 'floor' ? -.46 : kind === 'hang' ? .46 : 0; prop.pivot.position.set(kind === 'wall' ? dir * 3.2 : cx, cy + piv * h, R.prop.z); prop.m.position.set(0, -piv * h, 0); prop.home = prop.pivot.position.clone();
      if (kind === 'hang') { const c2 = document.createElement('canvas'); c2.width = 4; c2.height = 64; const x2 = c2.getContext('2d'); x2.fillStyle = PAINT.cocoa; x2.fillRect(1, 0, 2, 64); const s2 = sheet(c2, .16, 3, -5.41); s2.pivot.position.set(cx, cy + .46 * h + 1.4, -5.41); }
      const gl = GLOW[half.prop]; if (gl) { light = sheet(null, 6.4 * gl[2], 6.4 * gl[2], R.prop.z + .05, { add: true, tex: glowTex }); light.pivot.position.set(cx + (gl[0] - 100) * S * T, cy - (gl[1] - 100) * S * T, R.prop.z + .05); } }
    cur = { n, half, kind, dir, by, prop, light, glow, q, id: half.prop, hop: -9, next: 2 + Math.random() * 3, shut: -1 }; group.visible = true; return cur;
  }

  function update(time, night, still) {
    if (!cur) return; roomInv.value.copy(group.matrixWorld).invert(); const { by, prop, light, glow, kind, id, q } = cur, s = still ? 0 : 1, dusk = Math.min(1, night * 1.25), k = Math.max(0, 1 - (time - cur.hop) / .75), hop = k > 0 && k < 1 ? Math.sin((1 - k) * Math.PI * 2) * k * .55 : 0;
    // by day the light comes in from the sea; after sunset the lamp takes over
    shared.uOn.value = .10 + 1.02 * dusk; shared.uDay.value.copy(U.uAmbTop.value).multiplyScalar(.80).add(U.uSunCol.value.clone().multiplyScalar(.50)).lerp(new THREE.Color(.17, .20, .36), dusk); glow.u.uA.value = .05 + .12 * dusk;
    const br = Math.sin(time * 1.55 + cur.n) * s, sway = Math.sin(time * .62 + cur.n * 1.7) * s, nod = Math.sin(time * .41 + cur.n) * s;
    by.body.pivot.scale.y = 1 + br * .006; const lift = Math.abs(hop) * .9;
    for (const h of [by.head, by.blink]) { h.pivot.position.y = h.home.y + br * .035 + lift; h.pivot.rotation.z = (sway * .028 + nod * .02) + (q.mood === 'sleepy' ? -.05 * cur.dir * (1 + nod) : q.mood === 'proud' ? .04 * cur.dir : 0) + hop * .12; }
    by.body.pivot.position.y = by.body.home.y + lift * .6; const bob = (br * .03 + lift * .8); by.arms.pivot.position.y = by.arms.home.y + (kind === 'table' ? 0 : bob); by.hands.pivot.position.y = by.hands.home.y + (kind === 'table' ? 0 : bob);
    if (prop) { let rz = 0, y = 0, x = 0; if (kind === 'hand' || kind === 'over') { y = bob; rz = 0; } if (SWING.has(id) || kind === 'hang') rz = Math.sin(time * 1.25) * .05 * s + hop * .3; if (FLOAT.has(id) || kind === 'air') { y = Math.sin(time * .9) * .28 * s; x = Math.sin(time * .53) * .22 * s; rz = Math.sin(time * .7) * .06 * s; }
      if (RING.has(id)) { const b = (time * .22) % 1; if (b < .22) rz = Math.sin(time * 58) * .022 * s; } if (kind === 'table') { rz += hop * .10; y += Math.abs(hop) * .4; } prop.pivot.position.set(prop.home.x + x, prop.home.y + y, prop.home.z); prop.pivot.rotation.z = rz; }
    if (light) light.u.uA.value = (.35 + .4 * dusk) * (1 + .10 * Math.sin(time * 9.1) * Math.sin(time * 5.3) * s);
    if (time > cur.next) { cur.shut = time; cur.next = time + 2.6 + ((time * 7919) % 1) * 3.6; } const sh = time - cur.shut < .13; by.blink.pivot.visible = sh; by.head.pivot.visible = !sh;
  }
  return { group, show, clear, update, hop(time) { if (cur) cur.hop = time; }, get current() { return cur; } };
}
