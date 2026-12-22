// The colours of the day. Each row is a sun height in degrees; morning and evening differ.
import * as THREE from '../vendor/three.module.min.js';
import { U, LIGHT, OUT } from './light.js';
import { sun, moon } from './clock.js';

// height: zenith, middle, horizon, glow round the sun, sunlight, its strength, ambient above, ambient below, sea, night 0..1
const NIGHT = [-16, '#0a1330', '#16264f', '#2c4470', '#3a5488', '#8fa8e0', .30, '#5a6cae', '#2c3266', '#0b1a38', 1];
const AM = [NIGHT,
  [-9, '#14224f', '#34457f', '#7d6a99', '#c07f92', '#9fb0e6', .28, '#6876b8', '#443f78', '#16284f', .86],
  [-3.5, '#2f4a86', '#7f7fb0', '#eaa39a', '#ffb98a', '#f2b3a4', .42, '#9396cc', '#7a6590', '#3a4f7e', .42],
  [1.5, '#5b86bd', '#b9b6cf', '#ffd0a4', '#ffd98f', '#ffc592', .86, '#b7b8dc', '#a08795', '#5d7da2', .10],
  [9, '#4a97cf', '#93cbe4', '#fde6c4', '#fff0c0', '#ffe0ae', 1.10, '#bcd0e6', '#b3a08e', '#4596b4', 0],
  [28, '#2b86cb', '#62b5e2', '#cfeaf0', '#fff4cf', '#fff2d6', 1.18, '#c0d8ee', '#b9ab95', '#2f8cb0', 0],
  [60, '#1f7cc6', '#52abdf', '#c4e6f0', '#fff6da', '#fff8e6', 1.22, '#c4dcf2', '#bcb09c', '#2787ae', 0]];
const PM = [NIGHT,
  [-9, '#17204c', '#3c3a78', '#8a5688', '#b0607e', '#a5a4de', .28, '#6a6cb0', '#4a3a72', '#1c2450', .86],
  [-3.5, '#33407c', '#8a6699', '#f08a76', '#ff9d5e', '#f59f82', .44, '#9a88bd', '#7d5a80', '#45497a', .42],
  [1.5, '#4f74ab', '#c79cad', '#ffb173', '#ffc268', '#ffa868', .92, '#b8a5c6', '#a47a7e', '#6a7596', .10],
  [9, '#458fc6', '#a4c6d4', '#ffdb9a', '#ffe6a0', '#ffd08a', 1.12, '#c0c6d8', '#b69a80', '#4a8ba8', 0],
  [28, '#2b86cb', '#67b6df', '#dcebdf', '#fff2c4', '#fff0cc', 1.18, '#c0d6ea', '#bbaa90', '#2f8aac', 0],
  [60, '#1f7cc6', '#52abdf', '#c4e6f0', '#fff6da', '#fff8e6', 1.22, '#c4dcf2', '#bcb09c', '#2787ae', 0]];
const rows = t => t.map(r => r.map((v, k) => typeof v === 'string' ? new THREE.Color(v) : v));
const TAB = { am: rows(AM), pm: rows(PM) };

function mix(tab, h) {
  let i = 0; while (i < tab.length - 2 && h > tab[i + 1][0]) i++;
  const a = tab[i], b = tab[i + 1], t = Math.min(1, Math.max(0, (h - a[0]) / (b[0] - a[0]))), s = t * t * (3 - 2 * t);
  return a.map((v, k) => v.isColor ? v.clone().lerp(b[k], s) : v + (b[k] - v) * s);
}

// the colour of the sky in any direction; the sea uses the same function for its reflection
export const SKY = /* glsl */`uniform vec3 uZen, uMid, uHor, uGlow, uSun, uMoon; uniform float uMoonLit;
  vec3 skyCol(vec3 d){ float e = max(d.y, 0.), a = distance(d, uSun); vec3 c = mix(uHor, uMid, smoothstep(-.01, .115, e)); c = mix(c, uZen, smoothstep(.06, .40, e));
    float lo = smoothstep(.42, .0, uSun.y); c = mix(c, uGlow, mix(.34 * exp(-a * a * 90.), .74 * exp(-a * a * 12.), lo) * smoothstep(-.25, .02, uSun.y)); return c + uGlow * mix(.07, .30, lo) * exp(-a * mix(15., 8., lo)) * step(-.12, uSun.y); }`;

export function createSky(scene) {
  let wide = .1, high = .315;
  const S = { uZen: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uSea: { value: new THREE.Color() },
    uSun: { value: new THREE.Vector3() }, uMoon: { value: new THREE.Vector3() }, uPhase: { value: 0 }, uMoonLit: { value: 0 }, uAspect: { value: 1 }, uShift: { value: new THREE.Vector2() }, uTan: { value: .3 }, uDisc: { value: .027 }, uSpin: { value: 0 } };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { ...U, ...S }, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 1., 1.); }`,
    fragmentShader: /* glsl */`${LIGHT} ${SKY} uniform float uPhase, uAspect, uTan, uSpin, uDisc; uniform vec2 uShift; varying vec2 vP;
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash1(i), hash1(i + vec2(1., 0.)), f.x), mix(hash1(i + vec2(0., 1.)), hash1(i + 1.), f.x), f.y); }
      void main(){ vec3 d = normalize(vec3((vP.x + uShift.x) * uTan * uAspect, (vP.y + uShift.y) * uTan, -1.)); float e = max(d.y, 0.);
        vec3 c = skyCol(d); float a = distance(d, uSun);
        // stars: a slow wheel of cells, each may hold one
        if (uNight > .35) { float nk = smoothstep(.4, .95, uNight); vec2 q = vec2(atan(d.x, 1.2 - d.y * .6), d.y) * 46.; q += vec2(uSpin, 0.); vec2 id = floor(q), f = fract(q) - .5; float h = hash1(id);
          vec2 o = vec2(hash1(id + 7.), hash1(id + 13.)) * .7 - .35; float r = length(f - o), tw = .65 + .35 * sin(uTime * (1. + 3. * h) + h * 40.);
          float big = step(.955, h); c += vec3(.86, .92, 1.) * step(.60, h) * (smoothstep(.050 + .05 * big, .012, r) * (.35 + .65 * fract(h * 57.)) + big * .25 * smoothstep(.22, 0., r)) * tw * nk * smoothstep(.0, .20, d.y); }
        // sun and moon are plain discs, like cut paper
        c = mix(c, uGlow * 1.06 + .08, smoothstep(uDisc * 1.02, uDisc * .98, a) * step(-.05, uSun.y));
        vec3 mv = d - uMoon; vec3 mx = normalize(cross(vec3(0., 1., 0.), uMoon)), my = cross(uMoon, mx); vec2 m = vec2(dot(mv, mx), dot(mv, my)) / uDisc; float mr = length(m);
        if (mr < 1.9 && uMoonLit > .01) { float z = sqrt(max(0., 1. - mr * mr)), p = radians(uPhase); vec3 s = vec3(m, z), l = vec3(-sin(p), 0., -cos(p)); float lit = smoothstep(-.03, .10, dot(s, l));
          float crat = .92 + .08 * noise(m * 3.1 + 4.) - .10 * smoothstep(.36, .30, length(m - vec2(.28, .22))) - .08 * smoothstep(.24, .18, length(m + vec2(.35, .12))) - .07 * smoothstep(.2, .15, length(m - vec2(-.1, .5)));
          vec3 moonC = mix(mix(uMid, vec3(.10, .13, .26), .5), vec3(1., .965, .86) * crat, lit); c = mix(c, moonC, smoothstep(1.02, .97, mr) * uMoonLit * mix(.72, 1., uNight)); c += vec3(.75, .82, 1.) * .10 * smoothstep(1.9, .9, mr) * step(1., mr) * uMoonLit * uNight; }
        c += (hash1(vP * 731.) - .5) / 255.; ${OUT} }`,
  })); quad.frustumCulled = false; quad.renderOrder = -100; scene.add(quad);

  const css = document.documentElement.style, hex = c => '#' + c.getHexString();
  const state = { night: 0, sunAlt: 0 };
  function update(date, exact) {
    const s = sun(date), m = moon(date), tab = s.H < 0 ? TAB.am : TAB.pm, [, zen, mid, hor, glow, sc, si, at, al, sea, night] = mix(tab, s.alt);
    S.uZen.value.copy(zen); S.uMid.value.copy(mid); S.uHor.value.copy(hor); S.uGlow.value.copy(glow); S.uSea.value.copy(sea);
    // Painter's licence: sun and moon rise on the right, stand right above the lighthouse at their highest and set
    // on the left, the way Hebrew and this tower read.
    const put = (v, o) => { const top = 90 - Math.abs(32 - o.dec), x = -Math.max(-1.15, Math.min(1.15, o.H / 92)) * wide, k = Math.max(-.6, Math.min(1, o.alt / top)); v.set(x, k < 0 ? k * .30 : Math.pow(k, .8) * high, -1).normalize(); };
    put(S.uSun.value, s); put(S.uMoon.value, m);
    S.uPhase.value = m.phase; S.uMoonLit.value = THREE.MathUtils.smoothstep(m.alt, -4, 6) * (s.alt > 4 ? .75 : 1); S.uSpin.value = exact * .02;
    const day = s.alt > -5, src = day ? s : (m.alt > 0 ? m : { H: 30, alt: 40 });
    U.uSunDir.value.set(-Math.max(-1, Math.min(1, src.H / 85)) * .95, Math.max(.10, Math.sin(Math.max(4, src.alt) * Math.PI / 180) * 1.15), .62).normalize();
    U.uSunCol.value.copy(sc).multiplyScalar(si); U.uAmbTop.value.copy(at).multiplyScalar(THREE.MathUtils.lerp(.62, .50, night)); U.uAmbLow.value.copy(al).multiplyScalar(THREE.MathUtils.lerp(.50, .36, night));
    U.uHaze.value.copy(hor); U.uHazeAmt.value = .55; U.uNight.value = night;
    U.uWinCol.value.setRGB(1, .66, .30);
    state.night = night; state.sunAlt = s.alt; state.moon = m; state.sun = s; state.hor = hor; state.mid = mid; state.zen = zen;
    css.setProperty('--sky-top', hex(zen)); css.setProperty('--sky-mid', hex(mid)); css.setProperty('--sky-low', hex(hor)); css.setProperty('--sea', hex(sea));
    document.documentElement.classList.toggle('dark', night > .3 || s.alt < 0);
  }
  return { mesh: quad, update, S, state, frame(w, h) { wide = w; high = h; } };
}
