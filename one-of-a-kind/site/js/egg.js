// The egg, what stirs inside it, the pieces of shell that fly, and the grains of sand that jump.
import { program, mesh, grid, range, unit } from './gl.js';
import { VN } from './sand.js';
import { CLIP, LIT } from './skin.js';
import { palette, random } from './genes.js';

export const HOLD = 3.2;                                 // seconds of a warm finger, from cold to open

export class Egg {
  constructor(id, sand, x, y) { const r = random(id + '/shell'); Object.assign(this, { id, sand, x, y, R: 46, out: 0, p: 0, warm: 0, beat: 0, next: 1, t: 0, shake: 0, tx: 0, ty: -.2, held: false, touched: 0, open: false, col: palette(id, sand.sand), tilt: r.in(-.38, .38), seed: r.in(1, 90) }); this.level = sand.level(x, y); }
  hit(x, y) { return this.out > .8 && !this.open && Math.hypot(x - this.x, y - this.y) < this.R * 1.25; }
  press(x, y) { const c = Math.cos(this.tilt), s = Math.sin(this.tilt), dx = (x - this.x) / this.R, dy = (y - this.y) / this.R; this.tx = dx * c + dy * s; this.ty = dx * s - dy * c; }
  step(dt, on) {
    this.t += dt; const was = this.out; this.out = Math.min(1, this.out + dt / 1.5);
    if (this.out < 1 || was < 1) { if (Math.random() < .5) this.on?.('rise', this); }
    if (this.open) return; this.p = Math.max(0, Math.min(1, this.p + (this.held ? dt / HOLD : -dt / 16))); this.warm += ((this.held ? .35 + .65 * this.p : this.p * .5) - this.warm) * (1 - Math.exp(-dt * 3.5));
    this.beat = Math.max(0, this.beat - dt * 3.4); if ((this.next -= dt * (this.held ? 1.3 + 2.6 * this.p : .55 + this.p)) < 0) { this.next = 1; this.beat = 1; this.on?.('beat', this); }
    this.shake = this.p > .3 ? (this.p - .3) * 1.3 * (this.held ? 1 : .25) : 0; const k = Math.floor(this.p * 9); if (this.held && k > (this.k || 0) && this.p > .3) this.on?.('crack', this); this.k = k; if (this.p >= 1) { this.open = true; this.on?.('open', this); }
  }
  get z() { const e = 1 - (1 - this.out) ** 3; return this.level + this.R * (.2 - 1.15 * (1 - e)); }
}

const N = 460;
export class Shells {
  constructor(gl, sand, skin) {
    this.gl = gl; this.sand = sand; this.skin = skin; this.pieces = []; this.soft = gl.getParameter(gl.SAMPLES) > 1 ? 1 : 0; this.g = new Float32Array(N * 4); this.v = new Float32Array(N * 4); this.n = 0; const [v, i] = grid([0, .2, .4, .56, .7, .82, .91, .97, 1], range(57, 0, Math.PI * 2)); this.disc = mesh(gl, v, 2, i); this.dots = mesh(gl, [0, 0], 2, null, [4]);
    this.pEgg = program(gl, 'egg', `${CLIP} uniform vec4 uEgg,uPose; layout(location=0) in vec2 a; out vec3 vP,vN,vL; void main(){ vec2 d=vec2(cos(a.y),sin(a.y))*a.x; float up=sqrt(max(0.,1.-a.x*a.x)),w=.77*(1.-.16*d.y-.05*d.y*d.y); vec2 q=vec2(d.x*w,d.y*1.03)*uPose.z,X=uPose.xy,Y=vec2(X.y,-X.x); vec3 n=vec3(d.x/.8,d.y*.97+.13*d.x*d.x,up/.8);
        vP=vec3(uEgg.xy+(X*q.x+Y*q.y)*uEgg.w,uEgg.z+up*.79*uEgg.w); vN=vec3(X*n.x+Y*n.y,n.z); vL=vec3(d,up); gl_Position=clip(vP); }`,
      `${VN}${LIT} uniform vec3 cA,cB,cC,cD; uniform vec4 uIn,uTap; in vec3 vN,vL; // uIn: warmth, crack, beat, time; uTap: where the finger is, seed
      vec3 cell(vec2 p){ vec2 i=floor(p),f=p-i; float a=9.,b=9.,id=0.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 g=vec2(x,y); vec4 h=textureLod(uNoise,(i+g+.5)/256.,0.); vec2 d=g+.12+.76*h.rg-f; float l=dot(d,d); if(l<a){ b=a; a=l; id=h.b; } else b=min(b,l); } return vec3(sqrt(a),sqrt(b)-sqrt(a),id); }
      void main(){ if(uPass!=1.){ if(vP.z<0.) discard; o=uPass<.5?vec4(vP.z/96.,0.,0.,1.):vec4(1.,vP.z/96.,0.,1.); return; }
        vec3 n=normalize(vN); vec2 q=vL.xy/(.62+.38*vL.z); float s=uTap.z,top=smoothstep(-.9,.9,vL.y);
        vec3 c=mix(vec3(.9,.86,.8),cA,.16); float f1=vn(q*5.+s),f2=vn(q*13.+s*2.),f3=vn(q*3.+s*3.); c=mix(c,cA*.8,smoothstep(.5,.72,f1*.7+f3*.3+top*.12)*.75); c=mix(c,mix(cD,cB*.5,.4),smoothstep(.63,.7,f1*.5+f2*.5+top*.1)); c=mix(c,cD,smoothstep(.8,.84,f2)*.85); c*=.93+.14*vn(q*40.);
        float w=uIn.x*(1.+.22*uIn.z); vec3 pale=mix(vec3(.95,.8,.62),c,.35); vec3 z=lit(mix(c,pale*.62,uIn.x),n,.42,0.,.12,3.);
        // held to a warm finger the shell lets light through, and something curled up inside is seen moving
        vec2 e=vL.xy*vec2(.78,.98)+vec2(.03*sin(uIn.w*3.1),.04*sin(uIn.w*2.3)-.02); float a0=uIn.w*.22+.45*sin(uIn.w*1.7)*uIn.x,cs=cos(a0),sn=sin(a0),rr=length(e); e=mat2(cs,sn,-sn,cs)*e;
        float an=atan(e.y,e.x),k=clamp((an+2.5)/5.,0.,1.),body=smoothstep(.045,-.045,abs(rr-(.37-.05*k))-(.235*(1.-k*k)+.012+.012*sin(uIn.w*8.+an*3.)))*step(-2.5,an); vec2 hd=e-vec2(-.27,-.25); body=max(body,smoothstep(.045,-.045,length(hd)-.25));
        float eye=smoothstep(.062,.04,length(hd-vec2(-.07,.02))),heart=exp(-dot(e-vec2(.3,-.2),e-vec2(.3,-.2))*70.)*(.35+uIn.z);
        vec3 G=mix(vec3(1.,.38,.09),cC,.18); float thru=smoothstep(.12,.5,uIn.x); body*=(1.-eye*.85); z*=1.-.72*body*thru*(.4+.6*vL.z); z+=G*w*1.2*(1.-.97*body*thru)*(.2+.8*vL.z)*smoothstep(1.1,.35,rr)*(.75+.5*mix(1.,c.g/.86,.8)); z+=vec3(1.,.09,.05)*heart*thru*1.5;
        if(uIn.y>0.){ vec2 qq=q+.13*vec2(vn(q*4.+s),vn(q*4.+s+7.)); vec3 v=cell(qq*1.75+s); float d=distance(vL.xy,uTap.xy),on=smoothstep(d-.1,d+.02,uIn.y*2.5),keep=smoothstep(.3,.42,vn(qq*1.6+s*3.)+uIn.y*.5),wd=.004+.03*uIn.y*uIn.y*on; float ln=(1.-smoothstep(wd,wd+.022,v.y))*on*keep,op=smoothstep(.45,1.,uIn.y); z=mix(z,vec3(.05,.02,.03),ln*(1.-op)); z+=(G+.45)*ln*op*2.6; }
        o=done(z,1.); }`);
    this.pDot = program(gl, 'grain', `${CLIP} uniform float uDpr; layout(location=1) in vec4 g; flat out float vS; void main(){ gl_Position=clip(g.xyz); gl_PointSize=max(1.,g.w*uDpr); vS=fract(g.w*7.31); }`, 'uniform vec3 cSand,cSun,cAmb; flat in float vS; out vec4 o; void main(){ vec2 p=gl_PointCoord-.5; if(dot(p,p)>.25) discard; vec3 c=cSand*(cAmb*.8+cSun*(.35+.9*(.5-p.x*.8-p.y*.8)))*(.72+.6*vS); o=vec4(pow(c,vec3(1./2.2)),1.); }');
  }
  grain(x, y, z, vx, vy, vz, size = 1.4 + Math.random() * 1.6) { const i = this.n < N ? this.n++ : Math.floor(Math.random() * N); this.g.set([x, y, z, size], i * 4); this.v.set([vx, vy, vz, 0], i * 4); }
  spray(x, y, n, power = 60, r = 6) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, p = power * (.3 + Math.random()); this.grain(x + Math.cos(a) * r * Math.random(), y + Math.sin(a) * r * Math.random(), 2 + Math.random() * 4, Math.cos(a) * p, Math.sin(a) * p, power * (.5 + Math.random() * 1.3)); } }
  burst(egg) {
    const c = egg.col, base = [.9, .86, .8].map((v, i) => v + (c.a[i] - v) * .2); for (let i = 0; i < 17; i++) { const a = i * 2.4 + Math.random() * .5, d = Math.sqrt((i + .5) / 17) * egg.R * .8, f = 55 + Math.random() * 105; this.pieces.push({ x: egg.x + Math.cos(a) * d * .8, y: egg.y + Math.sin(a) * d, z: egg.z + Math.sqrt(Math.max(0, 1 - (d / egg.R) ** 2)) * egg.R * .8, vx: Math.cos(a) * f, vy: Math.sin(a) * f, vz: 90 + Math.random() * 170, a: Math.random() * 6.28, va: (Math.random() - .5) * 14, s: Math.random() * 6.28, vs: (Math.random() - .5) * 16, r: 9 + Math.random() * 12, seed: Math.random() * 50, age: 0, base, spot: c.a }); } this.spray(egg.x, egg.y, 90, 120, 30);
  }
  step(dt) {
    const S = this.sand; for (const p of this.pieces) { p.age += dt; const floor = S.level(p.x, p.y) + 2.6 - Math.max(0, p.age - 20) * 1.1; if (p.rest) { p.z = floor; continue; } p.vz -= 640 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.a += p.va * dt; p.s += p.vs * dt; if (p.z < floor) { p.z = floor; if (Math.abs(p.vz) < 70) { p.rest = true; p.s = Math.round(p.s / Math.PI) * Math.PI + (Math.random() - .5) * .7; S.stamp(p.x, p.y, p.x, p.y, p.r * .7, 1.6, .8, .5); } p.vz *= -.32; p.vx *= .45; p.vy *= .45; p.va *= .4; p.vs *= .4; } } this.pieces = this.pieces.filter(p => p.age < 24);         // after a while the wind has covered them
    for (let i = this.n - 1; i >= 0; i--) { const k = i * 4, g = this.g, v = this.v; v[k + 2] -= 560 * dt; for (const d of [0, 1, 2]) g[k + d] += v[k + d] * dt; if (g[k + 2] < S.level(g[k], g[k + 1])) { const l = --this.n * 4; g.copyWithin(k, l, l + 4); v.copyWithin(k, l, l + 4); } }
  }
  draw(egg, pass, P) {
    const gl = this.gl, skin = this.skin; if (pass === 1) { gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); } else { gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); }
    if (egg && !egg.open) {
      const u = skin.common(this.pEgg, pass), c = egg.col, j = egg.shake, t = egg.t, x = egg.x + Math.sin(t * 47) * j * 2.2, tilt = egg.tilt + Math.sin(t * 31) * j * .07 + Math.sin(t * 1.3) * .012, s = 1 + .012 * egg.beat; gl.uniform4f(u.uEgg, x, egg.y + Math.cos(t * 41) * j * 1.4, egg.z, egg.R); gl.uniform4f(u.uPose, Math.cos(tilt), Math.sin(tilt), s, 0);
      if (u.uIn) { gl.uniform4f(u.uIn, egg.warm, Math.max(0, (egg.p - .3) / .7), egg.beat, t); gl.uniform4f(u.uTap, egg.tx, egg.ty, egg.seed, 0); for (const [k, v] of [['cA', c.a], ['cB', c.b], ['cC', c.c], ['cD', c.d]]) if (u[k]) gl.uniform3f(u[k], ...v); } this.disc.draw();
    }
    if (this.pieces.length) { P.clear(); for (const p of this.pieces) { const w = Math.cos(p.s), t = Math.max(.22, Math.abs(w)); P.blob(p.x, p.y, p.z, p.r, w > 0 ? p.base : p.base.map(v => v * .82), { ax: Math.cos(p.a), ay: Math.sin(p.a), sx: 1, sy: t, sz: .3 + .5 * (1 - t), kind: 2, lid: Math.min(1, Math.max(0, (p.age - 13) / 7)), pupil: this.soft, gx: w > 0 ? p.spot[0] : p.base[0], gy: w > 0 ? p.spot[1] : p.base[1], gz: w > 0 ? p.spot[2] : p.base[2], k: .4, seed: p.seed }); } if (pass === 1) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); skin.lumps(P, pass); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); }
    if (pass === 1 && this.n) { const u = skin.common(this.pDot, 1); gl.uniform1f(u.uDpr, this.sand.dpr); this.dots.fill(this.g, this.n); this.dots.draw(this.n, gl.POINTS); } gl.blendEquation(gl.FUNC_ADD);
  }
}
