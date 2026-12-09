// Generated from ../skyward/index.html (the web version's shader) with the
// changes GLSL 3.30 core needs: version line, texelFetch, fragColor output.
// Each pixel casts a ray and finds terrain (ray-marched height field),
// water (plane y=0), a ring (sphere-traced torus) or the sky.
#pragma once

namespace shaders {
inline const char* worldVertex = R"GLSL(#version 330 core
const vec2 P[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
void main() { gl_Position = vec4(P[gl_VertexID], 0.0, 1.0); }
)GLSL";

inline const char* worldFragment = R"GLSL(#version 330 core
precision highp float;
out vec4 fragColor;

uniform vec2  uRes;
uniform vec3  uCamPos, uCamRight, uCamUp, uCamFwd;
uniform float uFov, uTime, uNight, uFlash;
uniform vec3  uSun, uSunCol, uLight, uLightCol, uSkyTop, uSkyHor;
uniform vec4  uRings[6];       // xyz = centre, w = yaw
uniform float uRingState[6];   // 0 hidden, 1 upcoming, 2 target
uniform sampler2D uNoise;      // 256x256 random lattice, shared with JS

#define TSCALE   0.0025
#define THEIGHT  260.0
#define TOFF     30.0
#define MAXH     560.0
#define MARCH_OCT 6
#define RING_R   16.0
#define RING_T   1.4

// ---------- noise (identical maths to the JavaScript copy) ----------
// exact lattice fetch (p is always integer-valued)
float lat(vec2 p) { return texelFetch(uNoise, ivec2(mod(p, 256.0)), 0).r * 2.0 - 1.0; }

vec3 noised(vec2 x) {
  vec2 p = floor(x), f = fract(x);
  vec2 u = f * f * (3.0 - 2.0 * f);
  vec2 du = 6.0 * f * (1.0 - f);
  float a = lat(p), b = lat(p + vec2(1.0, 0.0));
  float c = lat(p + vec2(0.0, 1.0)), d = lat(p + vec2(1.0, 1.0));
  float k = a - b - c + d;
  return vec3(a + (b - a) * u.x + (c - a) * u.y + k * u.x * u.y,
              du * (vec2(b - a, c - a) + k * u.yx));
}

const mat2 m2 = mat2(0.8, -0.6, 0.6, 0.8);

// Erosion-flavoured fBm: derivatives damp the detail on slopes,
// which gives ridges and smooth valleys.
float terrain(vec2 x, int oct) {
  vec2 p = x * TSCALE;
  float a = 0.0, b = 1.0;
  vec2 d = vec2(0.0);
  for (int i = 0; i < 12; i++) {
    if (i >= oct) break;
    vec3 n = noised(p);
    d += n.yz;
    a += b * n.x / (1.0 + dot(d, d));
    b *= 0.5;
    p = m2 * p * 2.0;
  }
  return THEIGHT * a + TOFF;
}

float fbm4(vec2 p) {
  float a = 0.0, b = 0.5;
  for (int i = 0; i < 4; i++) { a += b * noised(p).x; b *= 0.5; p = m2 * p * 2.03; }
  return a;
}

// ---------- terrain ----------
float marchTerrain(vec3 ro, vec3 rd, float tmax) {
  float t = 0.5;
  if (ro.y > MAXH) {
    if (rd.y >= 0.0) return -1.0;
    t = (ro.y - MAXH) / -rd.y;
  }
  for (int i = 0; i < 170; i++) {
    vec3 p = ro + rd * t;
    if (p.y > MAXH && rd.y > 0.0) return -1.0;
    float h = p.y - terrain(p.xz, MARCH_OCT);
    if (abs(h) < 0.0015 * t || t > tmax) break;
    t += 0.4 * h;
  }
  return t > tmax ? -1.0 : t;
}

vec3 terrainNormal(vec3 p, float t) {
  float e = 0.0012 * t + 0.08;
  return normalize(vec3(
    terrain(p.xz - vec2(e, 0.0), 10) - terrain(p.xz + vec2(e, 0.0), 10),
    2.0 * e,
    terrain(p.xz - vec2(0.0, e), 10) - terrain(p.xz + vec2(0.0, e), 10)));
}

float softShadow(vec3 ro, vec3 rd) {
  float res = 1.0, t = 2.0;
  for (int i = 0; i < 36; i++) {
    vec3 p = ro + rd * t;
    float h = p.y - terrain(p.xz, 4);
    res = min(res, 14.0 * h / t);
    t += clamp(h, 3.0, 50.0);
    if (res < 0.001 || p.y > MAXH) break;
  }
  return clamp(res, 0.0, 1.0);
}

// ---------- sky ----------
vec3 skyColor(vec3 rd) {
  float y = max(rd.y, 0.0);
  vec3 col = mix(uSkyHor, uSkyTop, pow(y, 0.45));
  col = mix(col, uSkyHor * 0.7, smoothstep(0.0, -0.3, rd.y));
  float sd = max(dot(rd, uSun), 0.0);
  col += uSunCol * (pow(sd, 6.0) * 0.12 + pow(sd, 90.0) * 0.35);
  col += uSunCol * smoothstep(0.9994, 0.9997, sd) * 14.0;
  float md = dot(rd, -uSun);
  col += vec3(0.85, 0.9, 1.0) * (smoothstep(0.9994, 0.9996, md) * 1.6 + pow(max(md, 0.0), 300.0) * 0.12) * uNight;
  if (uNight > 0.01 && rd.y > 0.0) {
    vec3 q = rd * 260.0;
    vec3 id = floor(q);
    float h = lat(id.xy + id.z * 41.0) * 0.5 + 0.5;
    float s = smoothstep(0.985, 1.0, h);
    vec3 fq = fract(q) - 0.5;
    s *= smoothstep(0.32, 0.0, length(fq));
    col += vec3(0.9, 0.95, 1.0) * s * 1.5 * uNight * smoothstep(0.0, 0.25, rd.y);
  }
  return col;
}

vec3 addClouds(vec3 ro, vec3 rd, vec3 col) {
  if (rd.y < 0.01) return col;
  float t = (950.0 - ro.y) / rd.y;
  if (t < 0.0) return col;
  vec2 uv = (ro.xz + rd.xz * t) * 0.0006 + vec2(uTime * 0.004, uTime * 0.002);
  float d = fbm4(uv);
  float cov = smoothstep(0.0, 0.45, d + 0.08);
  float lit = clamp(0.6 + 0.4 * dot(rd, uSun), 0.0, 1.0);
  vec3 cc = mix(uSkyHor * 0.9 + uSkyTop * 0.3, uSkyHor * 1.15 + uSunCol * 0.35 * lit, smoothstep(0.0, 0.6, d));
  cov *= exp(-t * 0.00009) * 0.9;
  return mix(col, cc, cov);
}

// ---------- rings ----------
float sdRing(vec3 p, vec4 r) {
  vec3 q = p - r.xyz;
  float s = sin(r.w), c = cos(r.w);
  vec3 l = vec3(c * q.x - s * q.z, q.y, s * q.x + c * q.z);
  vec2 tt = vec2(length(l.xy) - RING_R, l.z);
  return length(tt) - RING_T;
}

// Returns hit distance of nearest ring (or 1e9); idx = ring index.
float traceRings(vec3 ro, vec3 rd, float tlim, out float hitState, out vec4 hitRing, out float glow) {
  float best = 1e9;
  hitState = 0.0; glow = 0.0; hitRing = vec4(0.0);
  for (int i = 0; i < 6; i++) {
    float st = uRingState[i];
    if (st < 0.5) continue;
    vec4 ring = uRings[i];
    vec3 oc = ro - ring.xyz;
    float b = dot(oc, rd);
    float B = RING_R + RING_T + 0.5;
    float c = dot(oc, oc) - B * B;
    float h = b * b - c;
    // halo around the target ring (only when not hidden by terrain)
    if (st > 1.5 && -b > 0.0 && -b < tlim) {
      vec3 pc = ro - rd * b;
      float dd = max(sdRing(pc, ring), 0.0);
      glow += exp(-dd * 0.18) * 0.55;
    }
    if (h < 0.0) continue;
    h = sqrt(h);
    float t = max(-b - h, 0.0), t1 = -b + h;
    if (t > min(tlim, best)) continue;
    for (int j = 0; j < 48; j++) {
      float d = sdRing(ro + rd * t, ring);
      if (d < 0.002 * t + 0.01) {
        if (t < best) { best = t; hitState = st; hitRing = ring; }
        break;
      }
      t += d;
      if (t > t1) break;
    }
  }
  return best;
}

vec3 ringNormal(vec3 p, vec4 r) {
  vec2 e = vec2(0.02, 0.0);
  return normalize(vec3(sdRing(p + e.xyy, r) - sdRing(p - e.xyy, r),
                        sdRing(p + e.yxy, r) - sdRing(p - e.yxy, r),
                        sdRing(p + e.yyx, r) - sdRing(p - e.yyx, r)));
}

// ---------- shading ----------
vec3 fogColor(vec3 rd) {
  float sd = max(dot(rd, uSun), 0.0);
  return mix(uSkyHor, uSkyTop, 0.15) + uSunCol * pow(sd, 8.0) * 0.25;
}

vec3 applyFog(vec3 col, vec3 ro, vec3 rd, float t) {
  float fogAmt = 1.0 - exp(-t * 0.00034);
  // denser near the water: a little valley haze
  fogAmt += (1.0 - fogAmt) * (1.0 - exp(-t * 0.0012)) * exp(-max(ro.y + rd.y * t, 0.0) * 0.012) * 0.6;
  return mix(col, fogColor(rd), clamp(fogAmt, 0.0, 1.0));
}

vec3 shadeTerrain(vec3 p, vec3 rd, float t) {
  vec3 n = terrainNormal(p, t);
  float nv = noised(p.xz * 0.045).x * 0.5 + 0.5;
  float nv2 = noised(p.xz * 0.6).x;

  vec3 rock  = mix(vec3(0.085, 0.07, 0.06), vec3(0.16, 0.13, 0.10), nv) * (0.85 + 0.15 * nv2);
  vec3 grass = mix(vec3(0.035, 0.07, 0.015), vec3(0.09, 0.11, 0.03), nv);
  vec3 sand  = vec3(0.32, 0.27, 0.18);
  vec3 snow  = vec3(0.75, 0.80, 0.88);

  vec3 col = rock;
  float g = smoothstep(0.72, 0.86, n.y) * smoothstep(250.0, 170.0, p.y + nv * 40.0);
  col = mix(col, grass, g);
  float s = smoothstep(7.0, 2.5, p.y + nv * 3.0) * smoothstep(0.5, 0.75, n.y);
  col = mix(col, sand, s);
  float sn = smoothstep(205.0, 245.0, p.y + nv * 50.0 + nv2 * 8.0) * smoothstep(0.45, 0.75, n.y);
  col = mix(col, snow, sn);

  float dif = clamp(dot(n, uLight), 0.0, 1.0);
  float sha = dif > 0.001 ? softShadow(p + n * 0.5, uLight) : 0.0;
  float amb = clamp(0.5 + 0.5 * n.y, 0.0, 1.0);
  vec3 bdir = normalize(vec3(-uLight.x, 0.0, -uLight.z));
  float bac = clamp(0.2 + 0.8 * dot(n, bdir), 0.0, 1.0);

  vec3 lin = dif * sha * uLightCol * 1.1;
  lin += amb * uSkyTop * 1.3;
  lin += bac * uLightCol * 0.06;
  lin += vec3(0.02, 0.025, 0.04) * uNight; // keep night readable

  col *= lin;
  // snow sparkle / specular
  vec3 hal = normalize(uLight - rd);
  col += sn * uLightCol * sha * pow(clamp(dot(n, hal), 0.0, 1.0), 24.0) * 0.25;
  return col;
}

vec3 shadeWater(vec3 ro, vec3 rd, float t) {
  vec3 p = ro + rd * t;
  float fade = exp(-t * 0.0025);
  vec2 w1 = noised(p.xz * 0.06 + uTime * vec2(0.25, 0.15)).yz;
  vec2 w2 = noised(p.xz * 0.21 - uTime * vec2(0.2, 0.42)).yz;
  vec2 w = (w1 * 0.6 + w2 * 0.3) * fade;
  vec3 n = normalize(vec3(-w.x * 0.18, 1.0, -w.y * 0.18));

  float depth = max(-terrain(p.xz, 4), 0.0);
  vec3 shallow = vec3(0.02, 0.12, 0.11);
  vec3 deep = vec3(0.004, 0.02, 0.045);
  vec3 wc = mix(shallow, deep, 1.0 - exp(-depth * 0.04));
  wc *= (uLightCol * 0.6 + uSkyTop * 1.2);

  vec3 rr = reflect(rd, n);
  rr.y = abs(rr.y);
  vec3 refl = addClouds(p, rr, skyColor(rr));
  float fre = 0.02 + 0.98 * pow(1.0 - clamp(dot(-rd, n), 0.0, 1.0), 5.0);
  vec3 col = mix(wc, refl, fre);
  col += uLightCol * pow(max(dot(rr, uLight), 0.0), 250.0) * 3.0 * (1.0 - uNight * 0.6);
  // shore foam
  float foam = smoothstep(3.5, 0.0, depth) * (0.5 + 0.5 * noised(p.xz * 0.35 + uTime * 0.6).x);
  col = mix(col, (uLightCol * 0.5 + uSkyTop) * 0.9, foam * 0.6);
  return col;
}

void main() {
  vec2 uv = (2.0 * gl_FragCoord.xy - uRes) / uRes.y;
  vec3 ro = uCamPos;
  vec3 rd = normalize(uv.x * uCamRight + uv.y * uCamUp + uFov * uCamFwd);

  float tmax = 3600.0;
  float tw = rd.y < 0.0 ? -ro.y / rd.y : 1e9;
  float tt = marchTerrain(ro, rd, min(tmax, tw));

  vec3 col;
  float tHit = 1e9;
  if (tt > 0.0) {
    tHit = tt;
    col = applyFog(shadeTerrain(ro + rd * tt, rd, tt), ro, rd, tt);
  } else if (tw < tmax) {
    tHit = tw;
    col = applyFog(shadeWater(ro, rd, tw), ro, rd, tw);
  } else {
    col = addClouds(ro, rd, skyColor(rd));
  }

  float st, glow; vec4 ring;
  float tr = traceRings(ro, rd, tHit, st, ring, glow);
  float pulse = 0.5 + 0.5 * sin(uTime * 5.0);
  if (tr < tHit) {
    vec3 p = ro + rd * tr;
    vec3 n = ringNormal(p, ring);
    vec3 base = st > 1.5 ? vec3(1.0, 0.68, 0.18) * (2.2 + pulse) : vec3(0.45, 0.8, 1.0) * 1.3;
    float rim = pow(1.0 - abs(dot(n, rd)), 2.0);
    float dif = clamp(dot(n, uLight), 0.0, 1.0);
    vec3 rc = base * (0.55 + 0.45 * dif) + rim * base * 0.8;
    col = applyFog(rc, ro, rd, tr * 0.6);
  }
  col += vec3(1.0, 0.7, 0.25) * glow * (0.5 + 0.3 * pulse) * (1.0 + uNight);

  // filmic tone map + gamma
  col = max(col, 0.0);
  col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
  col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
  // vignette & crash flash
  vec2 q = gl_FragCoord.xy / uRes;
  col *= 0.55 + 0.45 * pow(16.0 * q.x * q.y * (1.0 - q.x) * (1.0 - q.y), 0.18);
  col = mix(col, vec3(1.0, 0.25, 0.15), uFlash);
  fragColor = vec4(col, 1.0);
}
)GLSL";

inline const char* hudVertex = R"GLSL(#version 330 core
layout(location = 0) in vec2 aPos;
layout(location = 1) in vec4 aCol;
uniform vec2 uScreen;
out vec4 vCol;
void main() {
  vCol = aCol;
  gl_Position = vec4(aPos.x / uScreen.x * 2.0 - 1.0, 1.0 - aPos.y / uScreen.y * 2.0, 0.0, 1.0);
}
)GLSL";

inline const char* hudFragment = R"GLSL(#version 330 core
in vec4 vCol;
out vec4 fragColor;
void main() { fragColor = vCol; }
)GLSL";
} // namespace shaders
