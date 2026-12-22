// One small lighting model shared by everything in the scene, so the whole world changes with the hour.
import { Vector3, Vector4, Color } from '../vendor/three.module.min.js';

export const U = {
  uTime: { value: 0 },
  uSunDir: { value: new Vector3(.5, .6, .6) }, uSunCol: { value: new Color(1, 1, 1) },
  uAmbTop: { value: new Color(.5, .5, .6) }, uAmbLow: { value: new Color(.3, .3, .3) },
  uHaze: { value: new Color(.6, .7, .8) }, uHazeAmt: { value: .0 },
  uNight: { value: 0 },
  uWin: { value: new Vector4(0, 0, 0, 0) },              // world position of the open window, strength of its light
  uWinCol: { value: new Color(1, .72, .38) },
  uRun: { value: -999 },                                  // the running light of "a day in a minute"
  uCur: { value: -99 },                                   // which apartment is open now
};

export const LIGHT = /* glsl */`
uniform vec3 uSunDir, uSunCol, uAmbTop, uAmbLow, uHaze, uWinCol;
uniform float uTime, uHazeAmt, uNight, uCur, uRun; uniform vec4 uWin;
float hash1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 shade(vec3 alb, vec3 n, float ao, float sun){
  vec3 amb = mix(uAmbLow, uAmbTop, n.y * .5 + .5);
  return alb * (amb * ao + uSunCol * max(dot(n, uSunDir), 0.) * sun);
}
vec3 spill(vec3 alb, vec3 n, vec3 w, float reach){       // warm light that leaves the open window
  vec3 d = uWin.xyz - w; float l = length(d);
  return alb * uWinCol * uWin.w * exp(-l * l / (reach * reach)) * (.35 + .65 * max(dot(n, d / max(l, .001)), 0.));
}
vec3 comet(vec3 alb, float i){ float d = uRun - i; if (uRun < -900. || d < -1.5) return vec3(0.); return (alb * .75 + .10) * vec3(1., .72, .36) * (d < 0. ? 1. - smoothstep(0., 1.5, -d) : exp(-d * .062)) * 1.9; }
vec3 haze(vec3 c, float dist){ return mix(c, uHaze, uHazeAmt * smoothstep(110., 420., dist)); }
`;
export const OUT = `gl_FragColor = vec4(c, 1.); #include <colorspace_fragment>`.replace('; #', ';\n#');
