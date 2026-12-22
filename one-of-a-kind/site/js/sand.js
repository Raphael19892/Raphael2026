// The beach is a height field: every finger, foot and letter really presses into it, a low sun lights it,
// and the wind slowly puts the ripples back.
import { program, target, unit, mesh } from './gl.js';
import { hex } from './genes.js';

export const SUN = (() => { const v = [-.66, -.5, .5], n = Math.hypot(...v); return v.map(x => x / n); })();
const FULL = 'layout(location=0) in vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }';
export const VN = 'uniform sampler2D uNoise; float vn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return textureLod(uNoise,(i+f+.5)/256.,0.).r; }';

export class Sand {
  constructor(gl) {
    this.gl = gl; const px = this.px = new Uint8Array(256 * 256 * 4); let s = 77; for (let i = 0; i < px.length; i++) { s = Math.imul(s ^ s >>> 15, 2246822519) + 1013904223 | 0; px[i] = s >>> 24; }
    this.noise = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.noise); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    this.full = mesh(gl, [-1, -1, 3, -1, -1, 3], 2); this.stamps = mesh(gl, [-1, -1, 1, -1, -1, 1, 1, 1], 2, null, [4, 4]); this.data = new Float32Array(8 * 600); this.n = 0; this.texts = []; this.time = this.slide = this.blow = 0; this.mix = 1; this.seed = 3.7; this.ripple = 3.7; this.gust = 0; this.wipe = null;
    this.pBase = program(gl, 'base', FULL, `${VN} uniform vec2 uSize; uniform float uQ,uSeed,uWind; out vec4 o;
      void main(){ vec2 p=vec2(gl_FragCoord.x,uSize.y-gl_FragCoord.y)/uQ; float big=vn(p/190.+uSeed)*.65+vn(p/74.+uSeed*1.7)*.35;
        float w=dot(p,vec2(.8,.6))/27.+2.9*vn(p/110.+9.+uWind)+.8*vn(p/37.+uWind), r=fract(w); r=r<.64?r/.64:(1.-r)/.36; r=r*r*(3.-2.*r);
        float mask=smoothstep(.3,.72,vn(p/150.+31.+uWind)); o=vec4((big-.5)*9.+(r-.5)*1.75*mask+(vn(p/3.4)-.5)*.35,0.,0.,1.); }`);
    this.pRelax = program(gl, 'relax', FULL, `uniform sampler2D uH,uB; uniform float uBack,uDry,uQ; uniform vec4 uWipe; out vec4 o; void main(){ ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(uH,0)-1; vec4 c=texelFetch(uH,p,0);
        float l=texelFetch(uH,clamp(p-ivec2(1,0),ivec2(0),m),0).r,r=texelFetch(uH,clamp(p+ivec2(1,0),ivec2(0),m),0).r,u=texelFetch(uH,clamp(p-ivec2(0,1),ivec2(0),m),0).r,d=texelFetch(uH,clamp(p+ivec2(0,1),ivec2(0),m),0).r;
        float steep=max(max(abs(l-c.r),abs(r-c.r)),max(abs(u-c.r),abs(d-c.r))); c.r+=((l+r+u+d)*.25-c.r)*smoothstep(1.2,2.6,steep)*.55; vec2 w=vec2(float(p.x),float(m.y-p.y))/uQ; float k=uWipe.z*step(uWipe.w,w.x)*(1.-smoothstep(uWipe.y*.72,uWipe.y,abs(w.y-uWipe.x))); c.r+=(texelFetch(uB,p,0).r-c.r)*max(uBack,k); c.g*=uDry; o=c; }`);
    const SV = `layout(location=0) in vec2 a; layout(location=1) in vec4 s; layout(location=2) in vec4 k; uniform vec2 uWorld; out vec2 vP; flat out vec4 vS,vK;
      void main(){ vec2 d=s.zw-s.xy; float L=length(d); vec2 t=L>.01?d/L:vec2(1.,0.),n=vec2(-t.y,t.x); float R=k.x*2.2+2.; vP=mix(s.xy,s.zw,a.x*.5+.5)+t*a.x*R+n*a.y*R; vS=s; vK=k; gl_Position=vec4(vP.x/uWorld.x*2.-1.,1.-vP.y/uWorld.y*2.,0.,1.); }`;
    this.pStamp = program(gl, 'stamp', SV, `${VN} in vec2 vP; flat in vec4 vS,vK; uniform int uCarve; out vec4 o;
      void main(){ vec2 d=vS.zw-vS.xy; float D=dot(d,d),tr=dot(vP-vS.xy,d)/max(D,1e-4),t=clamp(tr,0.,1.),q=length(vP-vS.xy-d*t)/vK.x+(vn(vP/2.7)-.5)*.2*vK.w+(vn(vP/8.)-.5)*.24*vK.w;
        if(uCarve==1){ if(q>1.||vK.y<=0.) discard; o=vec4(-vK.y*(1.-q*q)+(vn(vP/2.2)-.5)*.7,99.,99.,99.); return; }
        if(q>2.1) discard; float rim=vK.y<0.?-vK.y*exp(-q*q*1.5):vK.z*exp(-pow((q-1.2)/.42,2.))*(D>.5&&tr<0.?0.:1.); o=vec4(rim<.3||(q<1.&&vK.y>0.)?-99.:rim,(1.-smoothstep(.7,2.,q))*step(.05,vK.w),0.,0.); }`);
    this.pText = program(gl, 'text', `layout(location=0) in vec2 a; uniform vec4 uBox; uniform vec2 uWorld; out vec2 vU; void main(){ vU=a*.5+.5; vec2 p=uBox.xy+vU*uBox.zw; gl_Position=vec4(p.x/uWorld.x*2.-1.,1.-p.y/uWorld.y*2.,0.,1.); }`,
      `in vec2 vU; uniform sampler2D uText; uniform int uCarve; uniform float uFront,uDeep; out vec4 o; void main(){ if(vU.x<uFront) discard; vec4 k=texture(uText,vU); if(uCarve==1){ if(k.r<.02) discard; o=vec4(-uDeep*k.r+.4,99.,99.,99.); } else { if(k.g<.04) discard; o=vec4(k.r>.3?-99.:k.g*uDeep*.62,k.g,0.,0.); } }`);
    this.pLight = program(gl, 'light', FULL, `uniform sampler2D uH,uO,uS; uniform vec2 uSize,uWorld; uniform float uQ; uniform vec3 uL; out vec4 o;
      vec2 U(vec2 p){ return vec2(p.x/uWorld.x,1.-p.y/uWorld.y); } float H(vec2 p){ return textureLod(uH,U(p),0.).r; } float O(vec2 p){ return textureLod(uO,U(p),0.).r*96.; }
      void main(){ vec2 p=vec2(gl_FragCoord.x,uSize.y-gl_FragCoord.y)/uQ,l=normalize(uL.xy); float h=H(p),tn=uL.z/length(uL.xy),j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
        vec2 g=vec2(H(p+vec2(1.,0.))-H(p-vec2(1.,0.)),H(p+vec2(0.,1.))-H(p-vec2(0.,1.)))*.5; float s=0.,b=0.,ao=0.,oo=0.;
        for(int i=1;i<9;i++){ float t=float(i*i)*.34+.8; s=max(s,(H(p+l*t)-h-t*tn-.35)/(1.5+t*.2)); }
        vec2 z=textureLod(uS,U(p),0.).rg; float rad=.7+z.g*96.*.045; for(int i=0;i<8;i++){ float a=(float(i)+j)*2.39996,q=sqrt((float(i)+.5)/8.)*rad; b+=textureLod(uS,U(p+vec2(cos(a),sin(a))*q),0.).r; } b*=.125;
        for(int i=0;i<6;i++){ float a=float(i)*1.0472+j; vec2 d=vec2(cos(a),sin(a)); ao+=clamp(H(p+d*5.)-h,0.,5.)*.05; oo+=clamp(O(p+d*8.)*.012,0.,.17); } o=vec4(g,clamp(max(s*.72,b),0.,1.),clamp(ao+oo,0.,.85)); }`);
    this.pGround = program(gl, 'ground', FULL, `${VN} uniform sampler2D uLt,uH; uniform vec2 uWorld; uniform vec3 cSand,cAlt,cSun,cAmb,cGlint,uL; uniform float uDpr,uTime; uniform vec4 uGlow; uniform vec3 cGlow; out vec4 o;
      void main(){ vec2 g=gl_FragCoord.xy,p=vec2(g.x/uDpr,uWorld.y-g.y/uDpr),uv=vec2(p.x/uWorld.x,1.-p.y/uWorld.y); vec4 k=texture(uLt,uv); float w=texture(uH,uv).g;
        vec4 a=textureLod(uNoise,(g/max(1.,uDpr*.6)+.5)/256.,0.),b=textureLod(uNoise,g/uDpr*.62/256.+.37,0.); vec3 n=normalize(vec3(-(k.xy*1.15+(a.xy-.5)*.27+(b.xy-.5)*.25),1.));
        float d=max(dot(n,uL),0.)*(1.-k.z); vec3 s=mix(cSand,cAlt,clamp(vn(p/130.)*.7+(b.z-.3)*.55,0.,1.))*(.84+.32*a.z)*(1.-.16*w);
        vec3 c=s*(cAmb*.8*(1.-k.w)+cSun*d*1.62); vec2 sc=uv-vec2(.36,.6); c*=1.05-.3*dot(sc,sc); float tw=.5+.5*sin(uTime*1.7+a.x*40.); c+=cGlint*step(.991,a.w)*tw*(1.-k.z)*.55; vec2 gd=p-uGlow.xy; c+=s*cGlow*uGlow.w*exp(-dot(gd,gd)/(uGlow.z*uGlow.z))*(1.+1.4*dot(n.xy,-normalize(gd+.01)));
        o=vec4(pow(c,vec3(1./2.2)),1.); }`);
    this.look = null; this.from = null; this.glow = [0, 0, 60, 0]; this.glowColor = [1, .7, .4];
  }
  resize(w, h, dpr) {
    const gl = this.gl; this.w = w; this.h = h; this.dpr = dpr; const q = this.q = Math.min(1, Math.sqrt(1.1e6 / (w * h))), tw = Math.round(w * q), th = Math.round(h * q); for (const t of [this.a, this.b, this.base, this.lit, this.obj, this.shade]) if (t) t.free();
    this.a = target(gl, tw, th); this.b = target(gl, tw, th); this.base = target(gl, tw, th); this.lit = target(gl, tw, th); this.obj = target(gl, tw, th, 'byte'); this.shade = target(gl, Math.round(tw * 1.25), Math.round(th * 1.25), 'byte'); this.fresh();
  }
  fresh(all = true) { const gl = this.gl; gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); const u = this.pBase.use(); unit(gl, 0, this.noise, u.uNoise); gl.uniform2f(u.uSize, this.base.w, this.base.h); gl.uniform1f(u.uQ, this.q); gl.uniform1f(u.uSeed, this.seed); gl.uniform1f(u.uWind, this.ripple); for (const t of all ? [this.base, this.a] : [this.base]) { t.bind(); this.full.draw(); } }
  // the same gentle dunes the shader makes, so that bodies and feet stand on them
  vn(x, y) { const i = Math.floor(x), j = Math.floor(y), f = x - i, h = y - j, u = f * f * (3 - 2 * f), v = h * h * (3 - 2 * h), at = (a, b) => this.px[((b & 255) << 8 | a & 255) << 2] / 255; return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; }
  level(x, y) { return (this.vn(x / 190 + this.seed, y / 190 + this.seed) * .65 + this.vn(x / 74 + this.seed * 1.7, y / 74 + this.seed * 1.7) * .35 - .5) * 9; }
  setWorld(s, now = false) { const sun = hex(s.sun), amb = hex(s.amb), flat = h => hex(h).map((v, i) => v / (sun[i] * .836 + amb[i] * .8)), c = { sand: flat(s.sand), alt: flat(s.alt), sun: hex(s.sun), amb: hex(s.amb), glint: hex(s.glint), id: s.id, deep: s.deep }; if (now || !this.look) { this.look = c; this.mix = 1; } else { this.from = this.now(); this.look = c; this.mix = 0; this.ripple += 17.3; this.gust = 5; this.fresh(false); } this.sand = s; }
  now() { const t = this.mix * this.mix * (3 - 2 * this.mix), f = this.from; if (!f || t >= 1) return this.look; const o = {}; for (const k of ['sand', 'alt', 'sun', 'amb', 'glint']) o[k] = this.look[k].map((v, i) => f[k][i] + (v - f[k][i]) * t); return o; }
  // depth above zero digs a groove with a rim; below zero it raises a mound. rough: how ragged the edge is.
  stamp(x0, y0, x1, y1, r, depth, rim = 0, rough = 1) { if (this.n < 600) this.data.set([x0, y0, x1, y1, r, depth, rim, rough], this.n++ * 8); }
  write(text, x, y, size, { font, dir = 'rtl', deep = 7, ms = 1500 } = {}) {
    const gl = this.gl, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); g.font = `700 ${size}px ${font}`; const fit = (this.w - 34) / g.measureText(text).width; if (fit < 1) { size *= fit; g.font = `700 ${size}px ${font}`; } const w = Math.ceil(g.measureText(text).width) + 48, h = Math.ceil(size * 1.5) + 32; c.width = w; c.height = h; g.font = `700 ${size}px ${font}`; g.direction = dir; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = size * .035; g.lineJoin = 'round'; g.strokeText(text, w / 2, h / 2); g.fillText(text, w / 2, h / 2);
    const d = g.getImageData(0, 0, w, h).data, a = new Float32Array(w * h); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] / 255;
    const blur = (src, r) => { let s = src; for (let k = 0; k < 2; k++) for (const [dx, n, m, st] of [[1, w, h, w], [w, h, w, 1]]) { const o = new Float32Array(s.length); for (let j = 0; j < m; j++) { let sum = 0; const at = i => s[j * st + Math.max(0, Math.min(n - 1, i)) * dx]; for (let i = -r; i <= r; i++) sum += at(i); for (let i = 0; i < n; i++) { o[j * st + i * dx] = sum / (2 * r + 1); sum += at(i + r + 1) - at(i - r); } } s = o; } return s; };
    const n1 = blur(a, 1), n2 = blur(a, Math.max(2, Math.round(size * .06))), px = new Uint8Array(w * h * 4); for (let i = 0; i < a.length; i++) { px[i * 4] = 255 * Math.min(1, Math.max(0, n1[i] * 1.25 - .15)); px[i * 4 + 1] = 255 * Math.min(1, n2[i] * 1.5); px[i * 4 + 3] = 255; }
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.texts.push({ tex, box: [x - w / 2, y - h / 2, w, h], deep, t: 0, ms: ms / 1000 }); return w;
  }
  step(dt, wind = 1) {                                   // once a frame: steep sand slides, wind brings the ripples back, new marks go in
    const gl = this.gl; this.time += dt; this.mix = Math.min(1, this.mix + dt / 3.5); this.slide += dt; this.blow += dt; this.gust = Math.max(0, this.gust - dt); if (this.wipe) this.wipe.t += dt; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    if (this.slide > .045) { this.slide = 0; const slow = this.blow > .25, u = this.pRelax.use(); unit(gl, 0, this.a.tex, u.uH); unit(gl, 1, this.base.tex, u.uB); gl.uniform1f(u.uBack, slow ? 1 - Math.exp(-this.blow * wind * (this.gust > 0 ? 22 : 1) / 75) : 0); gl.uniform1f(u.uDry, slow ? Math.exp(-this.blow / 26) : 1); if (slow) this.blow = 0; const g = this.wipe, W = g ? Math.min(1, g.t / .8) : 0; gl.uniform1f(u.uQ, this.q); gl.uniform4f(u.uWipe, g ? g.y : 0, g ? g.h : 1, g ? .4 : 0, g ? this.w * (1 - W) : 0); if (g && g.t > 1.25) this.wipe = null; this.b.bind(); this.full.draw(); [this.a, this.b] = [this.b, this.a]; }
    if (this.n || this.texts.length) {
      this.a.bind(); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); if (this.n) this.stamps.fill(this.data, this.n);
      for (const carve of [0, 1]) { gl.blendEquation(carve ? gl.MIN : gl.MAX);
        if (this.n) { const u = this.pStamp.use(); unit(gl, 0, this.noise, u.uNoise); gl.uniform2f(u.uWorld, this.w, this.h); gl.uniform1i(u.uCarve, carve); this.stamps.draw(this.n, gl.TRIANGLE_STRIP); }
        for (const t of this.texts) { const u = this.pText.use(); unit(gl, 0, t.tex, u.uText); gl.uniform4f(u.uBox, ...t.box); gl.uniform2f(u.uWorld, this.w, this.h); gl.uniform1i(u.uCarve, carve); gl.uniform1f(u.uDeep, t.deep); gl.uniform1f(u.uFront, 1 - Math.min(1, t.t / t.ms)); this.stamps.fill(new Float32Array(8), 1); this.stamps.draw(1, gl.TRIANGLE_STRIP); if (this.n) this.stamps.fill(this.data, this.n); } }
      gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND); this.n = 0; this.texts = this.texts.filter(t => { t.t += dt; if (t.t < t.ms + .1) return true; gl.deleteTexture(t.tex); return false; });
    }
  }
  light(objects) { const gl = this.gl; gl.clearColor(0, 0, 0, 0); this.obj.bind(); gl.clear(gl.COLOR_BUFFER_BIT); objects(0); this.shade.bind(); gl.clear(gl.COLOR_BUFFER_BIT); objects(2); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); const u = this.pLight.use(); unit(gl, 0, this.a.tex, u.uH); unit(gl, 1, this.obj.tex, u.uO); unit(gl, 2, this.shade.tex, u.uS); gl.uniform2f(u.uSize, this.lit.w, this.lit.h); gl.uniform2f(u.uWorld, this.w, this.h); gl.uniform1f(u.uQ, this.q); gl.uniform3f(u.uL, ...SUN); this.lit.bind(); this.full.draw(); }
  ground() { const gl = this.gl, u = this.pGround.use(), c = this.now(); unit(gl, 0, this.noise, u.uNoise); unit(gl, 1, this.lit.tex, u.uLt); unit(gl, 2, this.a.tex, u.uH); gl.uniform2f(u.uWorld, this.w, this.h); gl.uniform3f(u.cSand, ...c.sand); gl.uniform3f(u.cAlt, ...c.alt); gl.uniform3f(u.cSun, ...c.sun); gl.uniform3f(u.cAmb, ...c.amb); gl.uniform3f(u.cGlint, ...c.glint); gl.uniform3f(u.uL, ...SUN); gl.uniform1f(u.uDpr, this.dpr); gl.uniform1f(u.uTime, this.time); gl.uniform4f(u.uGlow, ...this.glow); gl.uniform3f(u.cGlow, ...this.glowColor); this.full.draw(); }
}
