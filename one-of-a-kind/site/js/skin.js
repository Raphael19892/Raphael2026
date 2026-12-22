// Draws the animals: a body wrapped in a pattern, limbs, lumps, eyes, fins and fur. Everything is computed; there are no pictures.
import { program, mesh, grid, range, unit } from './gl.js';
import { SUN, VN } from './sand.js';
import { JOINTS, random } from './genes.js';
import { Parts } from './beast.js';

export const CLIP = 'uniform vec2 uWorld; uniform float uPass; uniform vec3 uL; vec4 clip(vec3 p){ if(uPass>1.5) p.xy-=uL.xy/uL.z*max(p.z,0.); return vec4(p.x/uWorld.x*2.-1.,1.-p.y/uWorld.y*2.,.5-p.z/400.,1.); }\n';
// a.x runs from the nose cap (-1) along the back (0 to 1) to the tail cap (2); a.y goes across, -1 to 1
const SURF = `uniform vec4 uJ[${JOINTS}]; uniform vec4 uBody;
  float ring(float u){ return uBody.z<.5?1.:1.+uBody.w*(pow(abs(sin(3.14159*uBody.z*u)),.7)-.72); }
  void surf(vec2 a,out vec3 p,out vec3 n,out vec2 t,out float r,out float s){ float u=clamp(a.x,0.,1.),x=u*${JOINTS - 1}.; int k=int(min(floor(x),${JOINTS - 2}.)); float f=x-float(k);
    vec4 b=uJ[k],c=uJ[k+1],e=k>0?uJ[k-1]:b*2.-c,d=k<${JOINTS - 2}?uJ[k+2]:c*2.-b,A=c-e,B=2.*e-5.*b+4.*c-d,C=3.*b-e-3.*c+d,v=.5*(2.*b+f*(A+f*(B+f*C))),g=.5*(A+f*(2.*B+f*3.*C)); float m=max(length(g.xy),.01),q=ring(u);
    t=g.xy/m; r=max(v.w,.3)*q; float dr=clamp(g.w/m+(ring(u+.004)-ring(u-.004))*v.w/(.008*uBody.x),-1.2,1.2), th=(a.x<0.?-a.x:a.x>1.?a.x-1.:0.)*1.5708,cs=cos(th),sn=sin(th)*(a.x<0.?-1.:1.),up=sqrt(max(0.,1.-a.y*a.y));
    vec2 o=vec2(-t.y,t.x)*a.y*cs+t*sn; p=vec3(v.xy+o*r,v.z+up*cs*r*uBody.y); n=normalize(vec3(o-(th==0.?t*dr:vec2(0.)),up*cs/uBody.y)); s=u*uBody.x+sn*r; }\n`;
const HIDE = `uniform int uSkin; uniform vec4 uPat; uniform vec3 cA,cB,cC,cD,cE; uniform float uHeadR,uPlan;
  vec3 cell(vec2 p){ vec2 i=floor(p),f=p-i; float a=9.,b=9.,id=0.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 g=vec2(x,y); vec4 h=textureLod(uNoise,(i+g+.5)/256.,0.); vec2 d=g+.15+.7*h.rg-f; float l=dot(d,d); if(l<a){ b=a; a=l; id=h.b; } else b=min(b,l); } return vec3(sqrt(a),sqrt(b)-sqrt(a),id); }
  float band(float b){ return 1.-smoothstep(uPat.y-uPat.z-.02,uPat.y+uPat.z+.02,abs(fract(b)*2.-1.)); }
  vec3 hide(float s,float v,float r,float u){ float an=asin(clamp(v,-1.,1.)),w=an*r,k=uPat.x,sf=uPat.z,z=uPat.w,m=0.,x=0.,y=0.; vec2 q=vec2(s,w)/k;
    if(uSkin==0){ float g=.2+.14*vn(vec2(s/k*1.3,z)); m=1.-smoothstep(g,g+sf+.05,abs(v)); x=1.-smoothstep(g*.35,g*.35+.05,abs(v)); }
    else if(uSkin==1) m=band(s/(k*1.7)+.5*vn(q*.8+z)-.16*v*v);
    else if(uSkin==2) m=band(an*1.6+.5+.2*vn(vec2(s/k*.6,z)));
    else if(uSkin==3){ vec3 c=cell(q*.85+z); float d=c.x+.3*(vn(q*3.4)-.5); m=(1.-smoothstep(.4,.42+sf,d))*step(.2,c.z); x=(1.-smoothstep(.14,.17+sf,d))*step(.2,c.z)*.8; }
    else if(uSkin==4){ vec2 g=vec2(s/(k*1.7)+z,v*1.25+.5); g.x+=.5*mod(floor(g.y),2.); vec2 f=fract(g)-.5; float d=length(f*vec2(1.,.8)); m=1.-smoothstep(.36,.39+sf*.4,d); x=1.-smoothstep(.22,.25,d); y=1.-smoothstep(.1,.13,d); }
    else if(uSkin==5) m=1.-smoothstep(.05,.12+sf,cell(q*1.05+z).y);
    else if(uSkin==6){ vec3 c=cell(q+z); m=1.-smoothstep(.2+.12*c.z,.27+.12*c.z+sf*.4,c.x); }
    else m=band(s/(k*1.9)-abs(v)*1.05+.1*vn(q));
    float face=smoothstep(uHeadR*1.1,uHeadR*2.4,s); m*=mix(.12,1.,face); x*=face; y*=face; vec3 c=mix(cA*(1.06-.2*u),cE,smoothstep(.55,1.,abs(v))*.4); c=mix(c,cB,m); c=mix(c,cC,x*.9); c=mix(c,cD,y);
    if(uPlan==1.&&u>.5) c=mix(c,cD,(1.-smoothstep(.02,.055,abs(v)))*.8);
    float hx=(s-uHeadR*1.02)/uHeadR,hy=(abs(v)*r-uHeadR*.74)/uHeadR; c=mix(c,cC*1.05,.62*exp(-(hx*hx+hy*hy)*17.)); return c; }\n`;
export const LIT = `uniform sampler2D uH,uO; uniform vec2 uWorld; uniform vec3 uL,cSun,cAmb,cSand; uniform float uPass; uniform vec4 uGlow; uniform vec3 cGlow; in vec3 vP; out vec4 o;
  float O(vec2 p){ return textureLod(uO,vec2(p.x/uWorld.x,1.-p.y/uWorld.y),0.).r*96.; }
  vec3 lit(vec3 alb,vec3 n,float gloss,float sheen,float thru,float bias){ float h=textureLod(uH,vec2(vP.x/uWorld.x,1.-vP.y/uWorld.y),0.).r; if(vP.z<h) discard;
    vec2 l=normalize(uL.xy); float tn=uL.z/length(uL.xy),s=0.,j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); for(int i=0;i<12;i++){ float t=2.5+(float(i)+j*.45)*(2.2+float(i)*.34); s=max(s,(O(vP.xy+l*t)-vP.z-bias-t*tn)/(3.4+t*.16)); } s=1.-clamp(s,0.,1.);
    float d=clamp((dot(n,uL)+.16+thru)/(1.16+thru),0.,1.)*mix(s,1.,thru*.4),ao=mix(.4,1.,smoothstep(0.,15.,vP.z-h)); vec3 H=normalize(uL+vec3(0.,0.,1.));
    vec3 c=alb*(cAmb*(.5+.42*n.z)*ao*.85+cSand*cSun*.34*(1.-n.z)*ao+cSun*d*1.55); float fr=pow(1.-max(n.z,0.),2.5); c+=(cSun*.13+cAmb*.3)*fr*ao;
    if(sheen>0.){ float a=n.z*6.+n.x*2.5+n.y*1.5; c+=sheen*(.5+.5*cos(a+vec3(0.,2.1,4.2)))*(.1+.42*fr+.35*d)*alb*1.5; }
    c+=cSun*s*pow(max(dot(n,H),0.),mix(14.,150.,gloss))*mix(.05,.95,gloss*gloss); vec2 gd=uGlow.xy-vP.xy; c+=alb*cGlow*uGlow.w*exp(-dot(gd,gd)/(uGlow.z*uGlow.z*1.4)); return c; }
  vec4 done(vec3 c,float a){ return vec4(pow(max(c,0.),vec3(1./2.2)),a); }\n`;

export class Skin {
  constructor(gl, sand) {
    this.gl = gl; this.sand = sand; this.parts = new Parts(); this.coat = new Map(); const f = (name, vs, fs) => program(gl, name, CLIP + vs, VN + LIT + fs);
    this.pBody = f('body', `${SURF} layout(location=0) in vec2 a; out vec3 vP,vN; out vec4 vS; void main(){ vec2 t; float r,s; surf(a,vP,vN,t,r,s); vS=vec4(s,a.y,r,clamp(a.x,0.,1.)); gl_Position=clip(vP); }`,
      `${HIDE} in vec3 vN; in vec4 vS; uniform float uSheen,uGloss,uScaly; uniform vec4 uBody;
      void main(){ if(uPass!=1.){ if(vP.z<0.) discard; o=uPass<.5?vec4(vP.z/96.,0.,0.,1.):vec4(1.,vP.z/96.,0.,1.); return; } vec3 n=normalize(vN),c=hide(vS.x,vS.y,vS.z,vS.w); float w=asin(clamp(vS.y,-1.,1.))*vS.z;
        if(uScaly>0.){ vec2 q=vec2(vS.x/uScaly,w/uScaly); q.y+=.5*mod(floor(q.x),2.); vec2 e=fract(q)-.5; float b=1.-smoothstep(.2,.62,length(e)); c*=.84+.24*b; n.xy+=e*.22; } else { vec2 q=vec2(vS.x,w)/2.6; float a=vn(q); n.xy+=vec2(vn(q+vec2(.6,0.))-a,vn(q+vec2(0.,.6))-a)*.42*(1.-uGloss); }
        if(uBody.z>.5){ float e=abs(fract(uBody.z*vS.w+.5)-.5)*uBody.x/uBody.z; c*=1.-.45*exp(-e*e*.22); }
        vec2 no=vec2(vS.x+uHeadR*.62,abs(vS.y)*vS.z*cos(clamp(-vS.x/uHeadR,0.,1.)*1.2)-uHeadR*.2)/uHeadR; c*=1.-.72*exp(-dot(no,no)*150.); o=done(lit(c,normalize(n),uGloss,uSheen,.05,2.2),1.); }`);
    this.pLimb = f('limb', `layout(location=0) in vec2 a; layout(location=1) in vec4 A; layout(location=2) in vec4 B; layout(location=3) in vec4 ca; layout(location=4) in vec4 cb; out vec3 vP,vN; out vec4 vC; flat out float vG,vR;
      void main(){ vec2 d=B.xy-A.xy; float L=length(d); vec2 t=L>.01?d/L:vec2(1.,0.),n=vec2(-t.y,t.x); float u=clamp(a.x,0.,1.),th=(a.x<0.?-a.x:a.x>1.?a.x-1.:0.)*1.5708,cs=cos(th),sn=sin(th)*(a.x<0.?-1.:1.),r=mix(A.w,B.w,u),up=sqrt(max(0.,1.-a.y*a.y)); vec2 e=n*a.y*cs+t*sn;
        vec3 x=vec3(t,(B.z-A.z)/max(L,.5)); vP=vec3(mix(A.xy,B.xy,u)+e*r,mix(A.z,B.z,u)+up*cs*r); vN=vec3(e,up*cs); vN-=x*dot(vN,x)/dot(x,x)*(th==0.?1.:0.); vC=vec4(mix(ca.rgb,cb.rgb,u),u); vG=ca.w; vR=cb.w; gl_Position=clip(vP); }`,
      `in vec3 vN; in vec4 vC; flat in float vG,vR; void main(){ if(uPass!=1.){ if(vP.z<0.) discard; o=uPass<.5?vec4(vP.z/96.,0.,0.,1.):vec4(1.,vP.z/96.,0.,1.); return; } vec3 c=vC.rgb; if(vR>0.) c*=.62+.38*smoothstep(.3,.45,abs(fract(vC.a*vR)-.5)*2.); o=done(lit(c,normalize(vN),vG,0.,.08,3.),1.); }`);
    this.pBlob = f('blob', `layout(location=0) in vec2 a; layout(location=1) in vec4 C; layout(location=2) in vec4 X; layout(location=3) in vec4 K; layout(location=4) in vec4 G; layout(location=5) in vec4 E; out vec3 vP,vN,vL; flat out vec4 vX,vK,vG,vE;
      void main(){ vec2 d=vec2(cos(a.y),sin(a.y))*a.x; float wv=K.w==3.?1.+.1*a.x*cos(a.y*E.w):1.,up=sqrt(max(0.,1.-a.x*a.x)); if(K.w==3.) up=(1.-a.x)*1.4+.35*a.x*abs(cos(a.y*E.w*.5)); vec2 q=d*X.zw*wv,m=d/X.zw; vP=vec3(C.xy+vec2(q.x*X.x-q.y*X.y,q.x*X.y+q.y*X.x)*C.w,C.z+up*C.w*E.x); vN=vec3(m.x*X.x-m.y*X.y,m.x*X.y+m.y*X.x,up/E.x); if(K.w==3.) vN=vec3(vN.xy*.55,1.); vL=vec3(d,up); vX=X; vK=K; vG=G; vE=E; gl_Position=clip(vP); }`,
      `uniform vec3 cA,cB,cC,cD; in vec3 vN,vL; flat in vec4 vX,vK,vG,vE;
      float edge(vec2 p,float s){ float m=-1.; for(int i=0;i<6;i++){ vec4 h=textureLod(uNoise,(vec2(float(i)*3.+floor(s*7.),floor(s))+.5)/256.,0.); float a=(float(i)+h.x*.8)*1.0472; m=max(m,dot(p,vec2(cos(a),sin(a)))-.42-.4*h.y); } return m; }
      void main(){ vec2 fw=fwidth(vL.xy); int k=int(vK.w+.5); float A=1.; if(k==2){ float e=edge(vL.xy,vE.w); if(uPass!=1.) A=step(e,0.); else A=clamp(.5-e/max(.7*(fw.x+fw.y),1e-4),0.,1.); if(A<(vE.y>.5&&uPass==1.?.02:.5)) discard; } if(uPass!=1.){ if(vP.z<0.) discard; o=uPass<.5?vec4(vP.z/96.,0.,0.,1.):vec4(1.,vP.z/96.,0.,1.); return; } vec3 n=normalize(vN),c=vK.rgb;
        if(k==1){ vec3 g=normalize(vG.xyz),x=normalize(cross(vec3(vX.xy,0.),g)),y=cross(g,x); vec2 p=vec2(dot(n,x),dot(n,y)); float f=dot(n,g),r=length(p),w=mix(.8,1.16,vE.z),q=1.; int s=int(vE.y+.5);
            if(s==0) q=r/(.46*w); else if(s==1) q=max(abs(p.x)/(.56*w),abs(p.y)/(.24*w)); else if(s==2) q=length(p/vec2(.2,.58)/w); else if(s==3) q=max(abs(p.y+.16*cos(p.x*9.))/(.15*w),abs(p.x)/.56); else q=r/((.38+.13*cos(5.*atan(p.y,p.x)))*w);
            float ir=f>0.?1.-smoothstep(.7,.76,r):0.,pu=f>0.?1.-smoothstep(.9,1.06,q):0.; float st=vn(vec2(atan(p.y,p.x)*5.,r*3.)); vec3 I=mix(cC*1.15,cC*.42,smoothstep(.35,.78,r))*(.78+.44*st); c=mix(vec3(.93,.92,.88),I,ir); c=mix(c,vec3(.012,.01,.02),pu);
            float a=dot(n.xy,vX.xy),b=dot(n.xy,vec2(-vX.y,vX.x)),seam=a+.2-.42*b*b,lid=vG.w*1.32; bool shut=vG.w>.02&&(seam>1.22-lid||seam<-1.15+lid); if(shut){ c=cA*.86; c*=1.-.75*(1.-smoothstep(.03,.1,abs(seam-.03)))*step(.9,vG.w); o=done(lit(c,n,.2,0.,.05,6.),1.); return; }
            vec3 z=lit(c,n,.1,0.,.3,9.); vec3 H=normalize(uL+vec3(0.,0.,1.)); z+=vec3(1.)*smoothstep(.972,.985,dot(n,H))*1.1+vec3(.5)*smoothstep(.975,.99,dot(n,normalize(vec3(.42,.3,1.)))); o=done(z,1.); return; }
        if(k==2){ float q=vn(vL.xy*4.+vE.w); c=mix(c,vG.xyz,smoothstep(.58,.64,q)*.8); n=normalize(vec3(n.xy*.55,n.z)); float dust=smoothstep(-.1,.1,vG.w*1.3-.15-vn(vP.xy*.2+vE.w)*.6-vn(vP.xy*1.1)*.4); c=mix(c,cSand*(.8+.3*vn(vP.xy*1.4)),dust); n=normalize(mix(n,vec3(0.,0.,1.),dust)); }
        if(k==3){ float an=atan(vL.y,vL.x),r=length(vL.xy),e=.5+.5*cos(an*vE.w); c=mix(c,vG.xyz,smoothstep(.55,.8,e)*smoothstep(.3,.7,r)); c*=.72+.4*r; n=normalize(vec3(n.xy+vec2(-vL.y,vL.x)*sin(an*vE.w)*.5,n.z)); o=done(lit(c,n,.15,0.,.4,4.),1.); return; }
        o=done(lit(c,n,vE.z,0.,.06,3.),A); }`);
    this.pFin = f('fin', `${SURF} uniform vec4 uFin; uniform float uTime; layout(location=0) in vec2 a; out vec3 vP,vN; out vec4 vS;
      void main(){ vec3 p,n; vec2 t; float r,s,w=abs(a.y),sd=sign(a.y),u=a.x; surf(vec2(u,0.),p,n,t,r,s); vec2 e=vec2(-t.y,t.x)*sd; float pr=pow(max(sin(3.14159*clamp(u*.93+.05,0.,1.)),0.),.62),R=r*.7+uFin.x*pr,k=6.2832*uFin.y,ph=u*k-uFin.z+sd*.5,am=uFin.x*.24*w*w; vec2 q=p.xy+e*w*R; float z=p.z-r*uBody.y*1.35+3.+am*(1.+sin(ph))-w*w*2.;
        vP=vec3(q,z); vN=normalize(vec3(-t*am*cos(ph)*k/uBody.x-e*(uFin.x*.48*w*(1.+sin(ph))/R),1.)); vS=vec4(u,w,sd,ph); gl_Position=clip(vP); }`,
      `uniform vec3 cA,cB,cC,cE; in vec3 vN; in vec4 vS; void main(){ if(uPass!=1.){ if(vP.z<0.) discard; o=uPass<.5?vec4(vP.z/96.,0.,0.,1.):vec4(1.,vP.z/96.,0.,1.); return; } float w=vS.y,v=.5+.5*cos(vS.x*150.); vec3 c=mix(cA*.85,cC,smoothstep(.35,.95,w)); c=mix(c,cB,smoothstep(.55,.95,v)*.45*smoothstep(.25,.5,w)); c=mix(c,cE,smoothstep(.9,.96,w)*.8); o=done(lit(c,normalize(vN),.45,.25,.45,3.),mix(1.,.86,w)); }`);
    this.pHair = program(gl, 'hair', `${CLIP}${VN}${SURF}${HIDE} uniform vec4 uFur; uniform vec4 uTouch; uniform vec2 uLag; uniform float uTime; layout(location=0) in vec2 a; layout(location=1) in vec4 h; out vec3 vP,vN; out vec4 vC;
      void main(){ vec3 p,n; vec2 t; float r,s; surf(h.xy,p,n,t,r,s); float u=clamp(h.x,0.,1.),q=a.y,L=uFur.x*(.62+.6*h.z)*mix(.34,1.,smoothstep(uHeadR*.6,uHeadR*2.3,s)); vec2 td=p.xy-uTouch.xy; float press=uTouch.w*exp(-dot(td,td)/(uTouch.z*uTouch.z));
        vec2 j=vec2(cos(h.w*6.2832),sin(h.w*6.2832))*uFur.y; float wv=sin(uTime*1.6+p.x*.06+p.y*.05)*.12; vec3 d=normalize(vec3(n.xy*.95+t*.62+j+uLag+vec2(wv,wv*.4)+normalize(td+.01)*press*1.5,n.z*.62*(1.-press*.7)+.16));
        vec3 c=p-n*1.5+d*L*q+vec3(t*L*.24+uLag*L*.4,-L*.26)*q*q; vec2 e=normalize(vec2(-d.y,d.x)+1e-4); float w=uFur.z*(1.-q*q*.92); vP=vec3(c.xy+e*a.x*w,c.z); vN=normalize(n+vec3(e*a.x*.5+j*.35,0.)+d*q*.25);
        vC=vec4(hide(s,h.y,r,u)*(.5+.62*q)*(.84+.32*h.z),q); gl_Position=clip(vP); }`,
      `${VN}${LIT} in vec3 vN; in vec4 vC; void main(){ if(uPass!=1.){ if(vP.z<0.) discard; o=uPass<.5?vec4(vP.z/96.,0.,0.,1.):vec4(1.,vP.z/96.,0.,1.); return; } o=done(lit(vC.rgb,normalize(vN),.12,0.,.22,7.),1.); }`);
    const cap = [-1, -.85, -.66, -.44, -.2], across = range(15, -Math.PI / 2, Math.PI / 2).map(Math.sin), rows = [...cap, ...range(110), ...cap.map(v => 1 - v).reverse()];
    this.mBody = mesh(gl, ...pack(grid(rows, across))); this.mLimb = mesh(gl, ...pack(grid([-1, -.72, -.4, 0, .5, 1, 1.4, 1.72, 2], range(7, -Math.PI / 2, Math.PI / 2).map(Math.sin))), [4, 4, 4, 4]); this.mBlob = mesh(gl, ...pack(grid([0, .3, .55, .75, .89, .97, 1], range(41, 0, Math.PI * 2))), [4, 4, 4, 4, 4]); this.mFin = mesh(gl, ...pack(grid(range(64), [-1, -.94, -.8, -.6, -.35, 0, .35, .6, .8, .94, 1])));
  }
  fur(b) {                                               // hairs are planted once, evenly over the skin
    let m = this.coat.get(b); if (m || !b.g.fur) return m; const g = b.g, r = random(g.seed + '/fur'), area = g.shape.reduce((a, s) => a + s, 0) / JOINTS * g.R * 2.6 * g.L, n = Math.round(Math.min(2600, area / 4)), d = new Float32Array(n * 4); let k = 0;
    while (k < n) { const u = r(), c = r(); let x = u, y = r() * 2 - 1; if (c < .16) x = -Math.sqrt(r()) * .95; else if (c < .3) x = 1 + Math.sqrt(r()) * .95; else if (r() > g.shape[Math.round(u * (JOINTS - 1))]) continue; d.set([x, Math.sin(y * 1.5), r(), r()], k++ * 4); }
    m = mesh(this.gl, [-1, 0, 1, 0, -1, .5, 1, .5, 0, 1], 2, null, [4]); m.fill(d, n); m.n = n; this.coat.set(b, m); return m;
  }
  forget(b) { this.coat.get(b)?.free(); this.coat.delete(b); }
  common(p, pass) {
    const gl = this.gl, s = this.sand, u = p.use(), c = s.now(); unit(gl, 0, s.noise, u.uNoise); unit(gl, 1, s.a.tex, u.uH); if (pass === 1) unit(gl, 2, s.obj.tex, u.uO); else unit(gl, 2, s.noise, u.uO); gl.uniform2f(u.uWorld, s.w, s.h); gl.uniform1f(u.uPass, pass);
    gl.uniform3f(u.uL, ...SUN); gl.uniform3f(u.cSun, ...c.sun); gl.uniform3f(u.cAmb, ...c.amb); gl.uniform3f(u.cSand, ...c.sand); gl.uniform4f(u.uGlow, ...s.glow); gl.uniform3f(u.cGlow, ...s.glowColor); if (u.uTime) gl.uniform1f(u.uTime, s.time); return u;
  }
  hide(u, b) { const gl = this.gl, g = b.g, c = g.col, v = (k, a) => u[k] && gl.uniform3f(u[k], ...a); v('cA', c.a); v('cB', c.b); v('cC', c.c); v('cD', c.d); v('cE', c.e); if (u.uJ) { gl.uniform4fv(u.uJ, b.j); gl.uniform4f(u.uBody, g.L * b.grow, g.flat, g.seg, g.plan === 'clicker' ? .05 : .17); } if (u.uSkin) { gl.uniform1i(u.uSkin, g.skin); gl.uniform4f(u.uPat, g.scale * b.grow, g.amount, g.soft, b.pat ??= random(g.seed + '/pat').in(1, 60)); gl.uniform1f(u.uHeadR, b.at(.07).r); if (u.uPlan) gl.uniform1f(u.uPlan, g.plan === 'clicker' ? 1 : 0); } }
  // pass 0 writes heights, pass 2 lays the shadows down along the light, pass 1 paints
  draw(beasts, pass, touch) {
    const gl = this.gl, P = this.parts; if (pass === 1) { gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); } else { gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); }
    for (const b of beasts) {
      const g = b.g; let u = this.common(this.pBody, pass); this.hide(u, b); gl.uniform1f(u.uSheen, g.sheen); gl.uniform1f(u.uGloss, [.22, .62, .9][g.gloss]); gl.uniform1f(u.uScaly, (g.plan === 'runner' || g.plan === 'slider') && !g.fur ? 5.4 * b.grow : 0); this.mBody.draw(); P.clear(); b.parts(P); this.lumps(P, pass, b);
      const m = this.fur(b); if (m) { u = this.common(this.pHair, pass); this.hide(u, b); gl.uniform4f(u.uFur, g.fur * b.grow, g.furWild, .92, 0); gl.uniform2f(u.uLag, b.lagx, b.lagy); gl.uniform4f(u.uTouch, ...(touch && touch.on ? [touch.x, touch.y, 26, 1] : [0, 0, 1, 0])); m.draw(m.n, gl.TRIANGLE_STRIP); }
      if (g.fin) { if (pass === 1) { gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); } u = this.common(this.pFin, pass); this.hide(u, b); gl.uniform4f(u.uFin, g.fin * b.grow, g.finWaves, b.phase * 2.2 + b.t * 1.4, 0); this.mFin.draw(); if (pass === 1) gl.disable(gl.BLEND); }
    }
    gl.blendEquation(gl.FUNC_ADD);
  }
  lumps(P, pass, b) { const gl = this.gl; if (P.nl) { this.common(this.pLimb, pass); this.mLimb.fill(P.l, P.nl); this.mLimb.draw(P.nl); } if (P.nb) { const u = this.common(this.pBlob, pass); if (b) this.hide(u, b); this.mBlob.fill(P.b, P.nb); this.mBlob.draw(P.nb); } }
}
const pack = ([v, i]) => [v, 2, i];
