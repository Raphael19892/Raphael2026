// The tower: 1,440 apartments on one ramp that climbs a gentle cone.
// Lengths inside an apartment are in tiles: 16 wide, 25.6 from floor to floor.
import * as THREE from '../vendor/three.module.min.js';
import { U, LIGHT, OUT } from './light.js';

export const N = 1440, R0 = 10, FLOOR = 25.6, WIN_Y = 4, WIN_W = 10, WIN_H = 15;
export const K = -Math.log(.74), TILE = 2 * R0 * Math.tan(Math.PI / 60) / 16, H0 = FLOOR * TILE;
export const YK = H0 * 24 / K;
const SLOPE = FLOOR / 60 / 16, TAU = Math.PI * 2;

// Where apartment i sits: scale, height of its floor, angle around the tower (time runs right to left).
export const cell = i => { const s = Math.exp(-K * i / N); return { s, y: YK * (1 - s), a: -i * TAU / 60, r: R0 * s, u: TILE * s }; };
export const TOP = cell(N + 60).y;

const GLSL_CELL = /* glsl */`
const float K = ${K.toFixed(7)}, TILE = ${TILE.toFixed(7)}, YK = ${YK.toFixed(5)}, R0 = ${R0.toFixed(1)}, SLOPE = ${SLOPE.toFixed(6)};
mat2 turn(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
vec3 place(vec3 p, float i){ float s = exp(-K * i / ${N}.), a = -radians(mod(i, 60.) * 6.);
  vec3 q = vec3(p.x * TILE * s, YK * (1. - s) + p.y * TILE * s, R0 * s + p.z * TILE * s); q.xz = turn(a) * q.xz; return q; }
vec3 face(vec3 n, float i){ n.xz = turn(-radians(mod(i, 60.) * 6.)) * n.xz; return n; }
`;
// turn() above maps (x, z) so that +z at angle a points to (sin a, cos a)

/* ---------- window outlines, one per floor, each a small nod to its language ---------- */
const arc = (cx, cy, rx, ry, a, b, n = 14) => Array.from({ length: n + 1 }, (_, k) => { const t = (a + (b - a) * k / n) * Math.PI / 180; return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)]; });
const mirrorX = right => [...right, ...right.slice().reverse().map(([x, y]) => [-x, y])].filter((p, i, a) => { const q = a[(i + 1) % a.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4; });
export const OUTLINES = [
  mirrorX([[5, 0], [5, 11], [3.4, 11], [3.4, 13], [1.7, 13], [1.7, 15]]),                         // Assembly: steps
  [[-5, 0], [5, 0], [5, 15], [-2.4, 15], [-5, 12.4]],                                               // Fortran: a punch card
  mirrorX([[3.7, 0], ...arc(-6.6, 7.5, 11.6, 13.4, -30, 30, 12).filter(p => p[1] > .3 && p[1] < 14.7), [3.7, 15]]), // Lisp: ( )
  mirrorX([[5, 0], [5, 12.8], [4, 12.8], [4, 15]]),                                                 // COBOL: a bank
  Array.from({ length: 40 }, (_, k) => { const t = (k / 40 - .25) * TAU, c = Math.cos(t), s = Math.sin(t), e = 2 / 5; return [5 * Math.sign(c) * Math.abs(c) ** e, 7.5 + 7.5 * Math.sign(s) * Math.abs(s) ** e]; }), // BASIC: a screen
  mirrorX([[5, 0], [5, 10.4], [0, 15]]),                                                             // Pascal: a triangle
  mirrorX([[5, 0], ...arc(0, 10, 5, 5, 0, 90)]),                                                     // Forth: an observatory
  mirrorX([[4, 0], ...arc(0, 9.6, 5, 5.4, -37, 90, 18)]),                                            // C: a horseshoe
  mirrorX([[5, 0], [5, 7.6], ...arc(-3.4, 7.6, 8.4, 8.05, 0, 66, 12)]),                              // Prolog: an ogive
  mirrorX([...arc(0, 1.5, 5, 1.5, -90, 0, 8), ...arc(0, 13.5, 5, 1.5, 0, 90, 8)]),                   // SQL: a drum of data
  mirrorX([[5, 0], [5, 9.6], ...arc(2.2, 9.6, 2.8, 2.9, 10, 62, 6), [0, 15]]),                       // Ada: a Tudor arch
  mirrorX([[3.7, 0], [3.7, 2.2], [5, 2.2], [5, 12.8], [3.7, 12.8], [3.7, 15]]),                      // C++: a plus
  mirrorX([[2.9, 0], [5, 3], [5, 12], [2.9, 15]]),                                                    // Erlang: a hexagon
  mirrorX([[5, 0], ...arc(2.5, 12.5, 2.5, 2.5, 0, 180, 14)]),                                         // Perl: two humps
  mirrorX([[5, 0], [2.9, 15]]),                                                                        // Haskell: a lambda
  Array.from({ length: 40 }, (_, k) => { const t = (k / 40 - .25) * TAU; return [5.05 * Math.cos(t) * (1 - .16 * Math.sin(t)), 7.5 + 7.5 * Math.sin(t)]; }), // Python: an egg
  Array.from({ length: 40 }, (_, k) => { const t = (k / 40 - .25) * TAU; return [5 * Math.cos(t), 7.5 + 7.5 * Math.sin(t)]; }), // Lua: a full moon
  mirrorX([...arc(1, 4, 4, 4, -90, 0, 10), [5, 15]]),                                                  // Java: a cup
  mirrorX([...arc(2.4, 2.6, 2.6, 2.6, -90, 0, 8), ...arc(2.4, 12.4, 2.6, 2.6, 0, 90, 8)]),            // JavaScript: a rounded square
  mirrorX([[3, 0], [5, 9.8], [3.2, 15]]),                                                              // Ruby: a cut gem
  mirrorX([...arc(0, 5, 5, 5, -90, 0), ...arc(0, 10, 5, 5, 0, 90)]),                                   // Go: a pill
  mirrorX([[3.2, 0], ...arc(5, 0, 1.8, 1.8, 180, 90, 6), ...arc(5, 15, 1.8, 1.8, -90, -180, 6)]),     // Rust: a riveted plate
  [[-4.2, 0], [4.2, 0], [5, 8.4], [2.2, 15], [-1.4, 13.2], [-5, 10]],                                  // Crystal: a shard
  mirrorX([[5, 0], [5, 15], ...arc(0, 15, 1.7, 1.7, 0, -90, 7)]),                                      // WebAssembly: its notch
];

const area = p => p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0) / 2;
function grow(p, d) {                                      // push an outline outwards by d
  return p.map(([x, y], i) => {
    const a = p[(i - 1 + p.length) % p.length], b = p[(i + 1) % p.length];
    const n1 = [y - a[1], a[0] - x], n2 = [b[1] - y, x - b[0]], l1 = Math.hypot(...n1), l2 = Math.hypot(...n2);
    let nx = n1[0] / l1 + n2[0] / l2, ny = n1[1] / l1 + n2[1] / l2; const l = Math.hypot(nx, ny) || 1, m = Math.min(1.5, 2 / l);
    return [x + nx / l * d * m, y + ny / l * d * m];
  });
}
function half(p, side) {                                   // keep the part of an outline on one side of x = 0
  const out = [], keep = q => q[0] * side >= -1e-6;
  p.forEach((q, i) => { const r = p[(i + 1) % p.length]; if (keep(q)) out.push(q); if (keep(q) !== keep(r)) { const t = q[0] / (q[0] - r[0]); out.push([0, q[1] + (r[1] - q[1]) * t]); } });
  return out.filter((q, i) => { const r = out[(i + 1) % out.length]; return Math.hypot(q[0] - r[0], q[1] - r[1]) > 1e-3; });
}

class Mesh3 {                                              // tiny geometry builder: positions, normals, part number
  constructor() { this.p = []; this.n = []; this.k = []; }
  tri(a, b, c, n, k) { this.p.push(...a, ...b, ...c); this.n.push(...n, ...n, ...n); this.k.push(k, k, k); }
  quad(a, b, c, d, n, k) { this.tri(a, b, c, n, k); this.tri(a, c, d, n, k); }
  flat(poly, holes, z, k, dir = 1) {
    const V = p => new THREE.Vector2(p[0], p[1]), hs = holes.map(h => h.map(V)), all = [...poly, ...holes.flat()];
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(poly.map(V), hs)) {
      const t = [all[a], all[b], all[c]].map(q => [q[0], q[1], z]); if (dir * area(t) < 0) t.reverse(); this.tri(...t, [0, 0, dir], k);
    }
  }
  wall(poly, z0, z1, k, out = 1) {                          // the rim of an outline, facing outwards or inwards
    poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / l * out, (a[0] - b[0]) / l * out, 0];
      const q = [[a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]]; if (out < 0) q.reverse(); this.quad(...q, n, k); });
  }
  box(x0, x1, y0, y1, z0, z1, k) {
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], k); this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], k);
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], k); this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], k);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], k);
  }
  geometry(first, count) {
    const g = new THREE.InstancedBufferGeometry(); g.instanceCount = count;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(this.k, 1));
    g.setAttribute('aI', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count }, (_, k) => first + k), 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, TOP / 2, 0), TOP); return g;
  }
}

export function createTower(floors, mosaic) {
  const group = new THREE.Group(), lin = h => new THREE.Color(h), V3 = c => new THREE.Vector3(c.r, c.g, c.b);
  const trims = floors.map(f => V3(lin(f.trim))), shut = floors.map(f => V3(lin(f.shutter))), light = floors.map(f => V3(lin(f.palette[3]))), base = floors.map(f => V3(lin(f.palette[0])));
  mosaic.colorSpace = THREE.SRGBColorSpace; mosaic.flipY = false; mosaic.generateMipmaps = true; mosaic.wrapS = THREE.RepeatWrapping;
  mosaic.minFilter = THREE.LinearMipmapLinearFilter; mosaic.magFilter = THREE.NearestFilter; mosaic.needsUpdate = true;

  /* walls, frames and sills */
  const wallMat = new THREE.ShaderMaterial({
    uniforms: { ...U, uMosaic: { value: mosaic }, uTrim: { value: trims }, uLight: { value: light } },
    vertexShader: /* glsl */`${GLSL_CELL}
      attribute float aPart, aI; varying vec3 vN, vW, vP; varying float vPart, vI; uniform vec3 uTrim[24], uLight[24]; varying vec3 vTrim, vLight;
      void main(){ vec3 p = position; vP = p; vPart = aPart; vI = aI; int h = int(aI / 60. + .001); vTrim = uTrim[h]; vLight = uLight[h];
        if (aPart < .5) p.y -= p.x * SLOPE;
        vec4 w = modelMatrix * vec4(place(p, aI), 1.); vW = w.xyz; vN = mat3(modelMatrix) * face(normal, aI); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`${LIGHT}
      uniform sampler2D uMosaic; varying vec3 vN, vW, vP, vTrim, vLight; varying float vPart, vI;
      void main(){
        vec3 n = normalize(vN), v = normalize(cameraPosition - vW), alb; float gloss = 0., ao = 1., sun = 1.;
        // the ramp above throws a real shadow on the wall, like a sundial
        vec3 out3 = normalize(vec3(vN.x, 0., vN.z) + 1e-5); float toSun = max(dot(uSunDir, out3), .02), edge = ${FLOOR.toFixed(1)} - 1.5 - 4.8 * uSunDir.y / toSun;
        if (vPart < .5) {
          float m = mod(vI, 60.), h = floor(vI / 60. + .001);
          vec2 t = vec2((59. - m) * 16. + vP.x + 8., clamp(24. - vP.y, .02, 23.98)), id = floor(t), f = t - id;
          float w = max(fwidth(vP.x), fwidth(vP.y)), near = 1. - smoothstep(.10, .42, w);
          vec2 uv = vec2(t.x / 960., (h * 24. + t.y) / 576.);
          vec3 far3 = texture2D(uMosaic, uv).rgb, one = texture2D(uMosaic, vec2((id.x + .5) / 960., (h * 24. + id.y + .5) / 576.), -16.).rgb;
          float r = hash1(id + h * 37.), r2 = hash1(id.yx + h * 11.);
          vec2 e = abs(f - .5 + (vec2(r, r2) - .5) * .05); float d = .5 - max(e.x, e.y), g = smoothstep(.035 - w * .5, .075 + w, d + .03 * r2);
          alb = mix(far3, mix(one * vec3(.46, .44, .5), one * (.88 + .22 * r), g), near);
          vec3 tx = normalize(cross(vec3(0., 1., 0.), out3)); vec2 bev = (f - .5) * smoothstep(.30, .5, max(e.x, e.y)) * .9 + (vec2(r, r2) - .5) * .16;
          n = normalize(n + (tx * bev.x - vec3(0., 1., 0.) * bev.y) * near * g); gloss = mix(.12, .55 * g, near);
          ao = mix(.52, 1., smoothstep(24.3, 18.5, vP.y)) * mix(.72, 1., smoothstep(-.3, 2.2, vP.y));
          sun = smoothstep(edge + .35, edge - .35, vP.y);
          vec2 q = max(abs(vec2(vP.x, vP.y - 11.5)) - vec2(5., 7.5), 0.); ao *= mix(.74, 1., smoothstep(.6, 2.6, length(q)));
        } else if (vPart < 1.5) { alb = mix(vTrim, vLight, .1); ao = .9; sun = smoothstep(edge + .5, edge - .5, vP.y); gloss = .25; }
        else if (vPart < 2.5) { alb = vTrim * .8; ao = mix(.35, .8, smoothstep(-1.6, .7, vP.z)); sun = .55; }
        else { alb = mix(vTrim, vLight, .82); ao = .95; sun = smoothstep(edge + .6, edge - .6, vP.y); gloss = .2; }
        vec3 c = shade(alb, n, ao, sun) + spill(alb, n, vW, .62) + comet(alb, vI) * (.55 + .45 * ao);
        vec3 hv = normalize(uSunDir + v); float fres = pow(1. - max(dot(n, v), 0.), 4.);
        c += uSunCol * pow(max(dot(n, hv), 0.), 70.) * gloss * sun * .9 + uAmbTop * (.05 + .5 * fres) * gloss;
        c = haze(c, distance(cameraPosition, vW)); ${OUT} }`,
  });
  const openAttr = [];
  const leafMat = new THREE.ShaderMaterial({
    uniforms: { ...U, uShut: { value: shut }, uTrim: { value: trims } }, side: THREE.DoubleSide,
    vertexShader: /* glsl */`${GLSL_CELL}
      attribute float aPart, aI, aOpen; varying vec3 vN, vW, vP; uniform vec3 uShut[24], uTrim[24]; varying vec3 vCol, vTrim; varying float vPart, vOpen, vI;
      void main(){ vI = aI; vec3 p = position; vP = p; float side = sign(aPart), hx = side * 5.05, th = aOpen * 2.62; int h = int(aI / 60. + .001); vCol = uShut[h]; vTrim = uTrim[h]; vPart = aPart; vOpen = aOpen;
        float d = (hx - p.x) * side, z = p.z; vec3 n = normal; p.x = hx - side * (d * cos(th) - z * sin(th)); p.z = .8 + d * sin(th) + z * cos(th);
        n = vec3(n.x * cos(th) + side * n.z * sin(th), n.y, n.z * cos(th) - side * n.x * sin(th)); p.y += ${WIN_Y.toFixed(1)};
        vec4 w = modelMatrix * vec4(place(p, aI), 1.); vW = w.xyz; vN = mat3(modelMatrix) * face(n, aI); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`${LIGHT} varying vec3 vN, vW, vP, vCol, vTrim; varying float vPart, vOpen, vI;
      void main(){ vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
        float w = fwidth(vP.y) + fwidth(vP.x) * .3, near = 1. - smoothstep(.1, .5, w), ax = abs(vP.x);
        float inner = step(.55, ax) * step(ax, 4.35) * step(.5, abs(vP.y - 7.4)), s = fract(vP.y * 1.25);
        float slat = mix(1., mix(.62, 1.12, smoothstep(0., .75, s)) * mix(1., .55, smoothstep(.86, .98, s)), inner * near);
        float seam = mix(1., smoothstep(.02, .02 + w, ax), .55 * (1. - vOpen));
        vec3 alb = vCol * slat * seam; n = normalize(n + vec3(0., (.5 - s) * .5 * inner * near, 0.));
        vec3 out3 = normalize(vec3(vW.x, 0., vW.z)); float edge = ${FLOOR.toFixed(1)} - 1.5 - (3.9 - vOpen) * uSunDir.y / max(dot(uSunDir, out3), .02), sun = smoothstep(edge + .5, edge - .5, vP.y + ${WIN_Y.toFixed(1)});
        vec3 c = shade(alb, n, mix(.68, 1., smoothstep(15., 8., vP.y)), sun) + spill(alb, n, vW, .5) * 1.25 + comet(alb, vI);
        c = haze(c, distance(cameraPosition, vW)); ${OUT} }`,
  });
  /* a lit or dark pane behind each pair of shutters */
  const paneMat = new THREE.ShaderMaterial({
    uniforms: { ...U },
    vertexShader: /* glsl */`${GLSL_CELL} uniform float uCur; attribute float aI, aGlow; varying float vG, vI; varying vec2 vP;
      void main(){ vG = aGlow; vI = aI; vP = position.xy; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(place(vec3(position.xy + vec2(0., ${WIN_Y.toFixed(1)}), -1.45), aI), 1.); if (abs(aI - uCur) < .5) gl_Position = vec4(2., 2., 2., 1.); }`,
    fragmentShader: /* glsl */`${LIGHT} varying float vG, vI; varying vec2 vP;
      void main(){ vec3 c = mix(vec3(.012, .012, .03), vec3(1., .60, .24), vG) * (.75 + .25 * smoothstep(0., 12., vP.y)); ${OUT} }`,
  });

  for (let h = 0; h < 24; h++) {
    let o = OUTLINES[h]; if (area(o) < 0) o = o.slice().reverse();
    const up = o.map(([x, y]) => [x, y + WIN_Y]), rim = grow(up, .95).map((p, i) => up[i][0] > .01 && p[0] < 0 || up[i][0] < -.01 && p[0] > 0 ? [0, p[1]] : p), m = new Mesh3();
    const hole = up.map((p, i) => [p[0] + (rim[i][0] - p[0]) * .45, p[1] + (rim[i][1] - p[1]) * .45]);   // the wall ends under the frame, never at its inner edge
    m.flat([[-8.01, -1], [8.01, -1], [8.01, 24.5], [-8.01, 24.5]], [hole], 0, 0);
    up.forEach((a, i) => { const j = (i + 1) % up.length; m.quad([...rim[i], .7], [...rim[j], .7], [...up[j], .7], [...a, .7], [0, 0, 1], 1); });
    m.wall(rim, 0, .7, 1); m.wall(up, -1.6, .7, 2, -1); m.box(-6.3, 6.3, 2.36, 3.08, 0, 1.6, 3);
    const wall = new THREE.Mesh(m.geometry(h * 60, 60), wallMat); wall.frustumCulled = false; group.add(wall);
    const l = new Mesh3();
    for (const side of [-1, 1]) { let p = half(grow(o, .25), side); if (area(p) < 0) p.reverse(); l.flat(p, [], .22, side); l.flat(p, [], -.22, side, -1); l.wall(p, -.22, .22, side); }
    const lg = l.geometry(h * 60, 60), open = new THREE.InstancedBufferAttribute(new Float32Array(60), 1); open.setUsage(THREE.DynamicDrawUsage);
    lg.setAttribute('aOpen', open); openAttr.push(open);
    const leaf = new THREE.Mesh(lg, leafMat); leaf.frustumCulled = false; group.add(leaf);
  }
  const pane = new THREE.InstancedBufferGeometry(); pane.instanceCount = N;
  pane.setAttribute('position', new THREE.Float32BufferAttribute([-5.4, -.4, 0, 5.4, -.4, 0, 5.4, 15.4, 0, -5.4, -.4, 0, 5.4, 15.4, 0, -5.4, 15.4, 0], 3));
  pane.setAttribute('aI', new THREE.InstancedBufferAttribute(Float32Array.from({ length: N }, (_, i) => i), 1));
  const glow = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); glow.setUsage(THREE.DynamicDrawUsage); pane.setAttribute('aGlow', glow);
  const panes = new THREE.Mesh(pane, paneMat); panes.frustumCulled = false; group.add(panes);

  /* the ramp, one ribbon from the sea to the roof, and the stone that carries it */
  const rp = [], rn = [], ruv = [], rc = [], OUTR = 4.8, TH = 1.5;
  const at = (i, dz, dy) => { const c = cell(i), a = c.a - 0, r = c.r + dz * c.u; return [Math.sin(a) * r, c.y + dy * c.u, Math.cos(a) * r]; };
  const push = (A, B, C, D, n1, n2, uA, uB, v0, v1, col) => { rp.push(...A, ...B, ...C, ...A, ...C, ...D); rn.push(...n1, ...n2, ...n2, ...n1, ...n2, ...n1); ruv.push(uA, v0, uB, v0, uB, v1, uA, v0, uB, v1, uA, v1); for (let q = 0; q < 6; q++) rc.push(...col); };
  const stone = new THREE.Color('#e8dcc4'), dark = new THREE.Color('#5a5266');
  for (let i = -.5; i < N + 59.5; i++) {
    const j = i + 1, h = Math.min(23, Math.max(0, Math.floor((i + .5) / 60))), f = light[h], t = trims[h];
    const n = k => { const a = cell(k).a; return [Math.sin(a), 0, Math.cos(a)]; }, top = [stone.r, stone.g, stone.b];
    // corners of the wall polygon stand a little further out than its faces
    const cr = 1 / Math.cos(Math.PI / 60), q = (k, dz, dy) => { const c = cell(k), r = (c.r * cr) + dz * c.u; return [Math.sin(c.a) * r, c.y + dy * c.u, Math.cos(c.a) * r]; };
    const u0 = (i + .5) * 16, u1 = u0 + 16;
    push(q(j, -.4, 0), q(i, -.4, 0), q(i, OUTR, 0), q(j, OUTR, 0), [0, 1, 0], [0, 1, 0], u1, u0, 0, 1, top);
    push(q(j, OUTR, -TH), q(i, OUTR, -TH), q(i, OUTR, 0), q(j, OUTR, 0), n(j), n(i), u1, u0, 2, 3, [f.x * .5 + t.x * .5, f.y * .5 + t.y * .5, f.z * .5 + t.z * .5]);
    push(q(i, -.4, -TH), q(j, -.4, -TH), q(j, OUTR, -TH), q(i, OUTR, -TH), [0, -1, 0], [0, -1, 0], u0, u1, 4, 5, [t.x, t.y, t.z]);
    if (i < 59.5) { const lo = k => { const p = q(k, 0, 0); return [p[0], -1.2, p[2]]; }, hi = k => q(k, 0, -TH); if (i > 0) push(lo(j), lo(i), hi(i), hi(j), n(j), n(i), u1, u0, 6, 7, [dark.r, dark.g, dark.b]); }
    if (i > N - .5) { const c = cell(N + 60), hi = k => { const p = q(k, 0, 0); return [p[0], c.y, p[2]]; }; push(q(j, 0, 0), q(i, 0, 0), hi(i), hi(j), n(j), n(i), u1, u0, 8, 9, [light[23].x, light[23].y, light[23].z]); }
  }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setAttribute('normal', new THREE.Float32BufferAttribute(rn, 3));
  rg.setAttribute('uv', new THREE.Float32BufferAttribute(ruv, 2)); rg.setAttribute('color', new THREE.Float32BufferAttribute(rc, 3));
  const ramp = new THREE.Mesh(rg, new THREE.ShaderMaterial({
    uniforms: U, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 color; varying vec3 vC, vN, vW; varying vec2 vU; void main(){ vC = color; vU = uv; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`${LIGHT} varying vec3 vC, vN, vW; varying vec2 vU;
      void main(){ float k = floor(vU.y * .5 + .001), v = vU.y - k * 2.; vec3 n = normalize(vN), alb = vC; float w = fwidth(vU.x), near = 1. - smoothstep(.12, .6, w), ao = 1., sun = 1.;
        if (k < .5) { vec2 t = vec2(vU.x / 2.67, v * 2.); t.x += step(1., mod(t.y, 2.)) * .5; vec2 f = fract(t); float g = smoothstep(.0, .06, min(f.x, 1. - f.x)) * smoothstep(0., .08, min(f.y, 1. - f.y)); alb *= mix(.93, (.86 + .2 * hash1(floor(t))) * mix(.62, 1., g), near); ao = mix(.55, 1., smoothstep(0., .5, v)); }
        else if (k < 1.5) { float a = floor(vU.x / 2.), f = fract(vU.x / 2.); float g = smoothstep(0., .06, min(f, 1. - f)) * smoothstep(0., .12, min(v, 1. - v)); alb = mix(alb, alb * mix(.6, mod(a, 2.) < 1. ? 1.35 : .75, g), .35 + .65 * near); }
        else if (k < 2.5) { ao = .45; }
        else if (k < 3.5) { vec2 t = vec2(vU.x / 5.33, vW.y * 2.1); t.x += mod(floor(t.y), 2.) * .5; vec2 f = fract(t); float g = smoothstep(0., .05, min(f.x, 1. - f.x)) * smoothstep(0., .09, min(f.y, 1. - f.y)); alb *= (.8 + .45 * hash1(floor(t))) * mix(.6, 1., g); ao = .8; }
        else { alb *= .8; ao = .9; }
        vec3 c = shade(alb, n, ao, sun) + spill(alb, n, vW, .75) + comet(alb, vU.x / 16. - .5) * .8; c = haze(c, distance(cameraPosition, vW)); ${OUT} }`,
  })); ramp.frustumCulled = false; group.add(ramp);

  return {
    group, ramp,
    setOpen(i, v) { const a = openAttr[Math.floor(i / 60)]; if (a.array[i % 60] !== v) { a.array[i % 60] = v; a.needsUpdate = true; } },
    getOpen: i => openAttr[Math.floor(i / 60)].array[i % 60],
    setGlow(i, v) { if (glow.array[i] !== v) { glow.array[i] = v; glow.needsUpdate = true; } },
    // which apartment does a ray hit? the wall is an exact cone, so this is one quadratic
    pick(origin, dir) {
      const inv = group.matrixWorld.clone().invert(), o = origin.clone().applyMatrix4(inv), d = dir.clone().transformDirection(inv), k = R0 / YK;
      const A = d.x * d.x + d.z * d.z - k * k * d.y * d.y, r = R0 - k * o.y, B = 2 * (o.x * d.x + o.z * d.z + k * r * d.y), C = o.x * o.x + o.z * o.z - r * r, q = B * B - 4 * A * C;
      if (q < 0) return -1; const t = (-B - Math.sqrt(q)) / (2 * A); if (t < 0) return -1;
      const p = d.clone().multiplyScalar(t).add(o), m = ((-Math.atan2(p.x, p.z) / TAU * 60) % 60 + 60) % 60;
      let best = -1; for (let h = 0; h < 24; h++) { const i = Math.round(m) % 60 + h * 60, c = cell(i); if (p.y >= c.y - 1.5 * c.u && p.y < c.y + (FLOOR - 1.5) * c.u) best = i; } return best;
    },
  };
}
