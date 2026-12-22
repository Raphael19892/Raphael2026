// The enamel plate under each window: the only address an apartment has is its minute.
import * as THREE from '../vendor/three.module.min.js';
import { U, LIGHT, OUT } from './light.js';
import { cell, N } from './tower.js';
import { hhmm } from './clock.js';

export function createSigns(parent) {
  const pool = [], geo = new THREE.PlaneGeometry(1, 1);
  for (let k = 0; k < 5; k++) {
    const c = document.createElement('canvas'); c.width = 320; c.height = 128; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...U, uT: { value: t } }, transparent: true, vertexShader: `varying vec2 vU; varying vec3 vN, vW; void main(){ vU = uv; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `${LIGHT} uniform sampler2D uT; varying vec2 vU; varying vec3 vN, vW; void main(){ vec4 t = texture2D(uT, vU); if (t.a < .02) discard; vec3 n = normalize(vN), c = shade(t.rgb, n, 1., .9) + spill(t.rgb, n, vW, .8) * 1.6 + t.rgb * .16 * uNight; ${OUT} gl_FragColor.a = t.a; }` }));
    m.frustumCulled = false; m.renderOrder = 20; const g = new THREE.Group(); g.add(m); parent.add(g); pool.push({ g, m, c, t, i: -1, s: '' });
  }
  function draw(p, i, state) {
    const g = p.c.getContext('2d'), blue = state === 'met' ? '#2c5a44' : '#1c4f7c'; g.clearRect(0, 0, 320, 128); const r = (x, y, w, h, q, f) => { g.fillStyle = f; g.beginPath(); g.roundRect(x, y, w, h, q); g.fill(); };
    r(3, 5, 314, 121, 20, 'rgba(20,16,30,.45)'); r(3, 2, 314, 118, 20, '#fffaf0'); r(10, 9, 300, 104, 15, blue); g.fillStyle = 'rgba(255,255,255,.13)'; g.beginPath(); g.ellipse(120, 26, 150, 26, -.06, 0, 7); g.fill();
    for (const [x, y] of [[26, 61], [294, 61]]) { g.fillStyle = '#d9c9a4'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
    g.fillStyle = '#fffaf0'; g.font = '700 78px "Frank Ruhl Libre", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'ltr'; g.fillText(hhmm(i), 160, 66); p.t.needsUpdate = true;
  }
  return { update(pos, zoom, open, met) {
    const on = zoom > .55, mid = Math.round(pos); for (const p of pool) p.g.visible = on; if (!on) return;
    for (let k = -2; k <= 2; k++) { const i = mid + k, p = pool[((i % 5) + 5) % 5]; if (i < 0 || i >= N) { p.g.visible = false; continue; } const s = i !== open && met.has(i) ? 'met' : 'new'; if (p.i !== i || p.s !== s) { p.i = i; p.s = s; draw(p, i, s); const c = cell(i); p.g.position.set(Math.sin(c.a) * c.r, c.y, Math.cos(c.a) * c.r); p.g.rotation.y = c.a; p.g.scale.setScalar(c.u); p.m.position.set(0, 1.16, .16); p.m.scale.set(4.6, 1.84, 1); } }
  } };
}
