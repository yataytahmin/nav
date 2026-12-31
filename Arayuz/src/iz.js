/* Motorun arkasında bıraktığı duman ve buhar izi. Yanma boyunca çıkar, havada kalıp genişler, rüzgârla sürüklenir ve seyrelir.
   Her öbek önceden hesaplanmış bir duman yumağıdır: altı yönden gelen ışığın yumaktan ne kadar geçtiği dokuda saklıdır, güneş nerede olursa olsun doğru gölgelenir.
   Konumlar yalnız zamana bağlıdır, böylece zaman çubuğu ileri geri sürüklenebilir. */
import * as T from 'three';
import { ORTAK, HAVA, gur3 } from './gok.js';
import { boya, TAM_V } from './isleme.js';
import { konum } from './motor.js';

export const OMUR = 60; /* bir öbeğin havada kaldığı süre, saniye */
const SU = 4, SA = 2, DILIM = 3;
const YUMAK_F = `precision highp sampler3D;uniform sampler3D g3;varying vec2 uv_;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;vec3 tz;
float y(vec3 p){float r=length(p*vec3(1.,1.06,1.));if(r>1.)return 0.;vec2 a=textureLod(g3,p*.19+tz,0.).rg,b=textureLod(g3,p*.47+tz.zxy,0.).rg;vec2 c=textureLod(g3,p*1.05+tz.yzx,0.).rg;return clamp(((.66-r)*2.1+(a.g-.42)*2.1+(b.g-.45)*1.5+(c.g-.45)*.75+(a.r-.5)*.6)*1.7,0.,1.)*smoothstep(1.,.80,r);}
float g(vec3 p,vec3 d){float s=0.;for(int i=1;i<=5;i++)s+=y(p+d*(float(i)*.13-.05));return s*.13;}
void main(){vec2 k=uv_*vec2(${SU}.,${SA}.),h=floor(k);vec2 q=(fract(k)*2.-1.)*1.04;float n=h.x+h.y*${SU}.;tz=vec3(n*.37+.11,n*.61+.23,n*.83+.05);float r2=dot(q,q);o0=o1=vec4(0.);if(r2>1.)return;
 float z=sqrt(1.-r2),dt=2.*z/30.,tr=1.;vec3 A=vec3(0.),B=vec3(0.);vec3 p=vec3(q,z-dt*.5);
 for(int i=0;i<30;i++){float d=y(p);if(d>.01){float w=tr*(1.-exp(-d*dt*7.));vec3 a=vec3(g(p,vec3(1.,0.,0.)),g(p,vec3(-1.,0.,0.)),g(p,vec3(0.,1.,0.))),b=vec3(g(p,vec3(0.,-1.,0.)),g(p,vec3(0.,0.,1.)),g(p,vec3(0.,0.,-1.)));A+=w*(.68*exp(-a*7.5)+.32*exp(-a*1.7));B+=w*(.68*exp(-b*7.5)+.32*exp(-b*1.7));tr*=exp(-d*dt*7.);if(tr<.01)break;}p.z-=dt;}
 float a=1.-tr;o0=vec4(A/max(a,.004),a);o1=vec4(B/max(a,.004),a);}`;
let _yumak = null;
function yumak(w) {
  if (_yumak) return _yumak; const t = new T.WebGLRenderTarget(SU * 256, SA * 256, { count: 2, depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), m = new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: TAM_V.replace('varying', 'out'), fragmentShader: YUMAK_F.replace('varying', 'in'), uniforms: { g3: { value: gur3() } }, depthTest: false, depthWrite: false, blending: T.NoBlending }); boya(w, m, t); m.dispose(); return _yumak = t.textures;
}

export class Iz {
  constructor(sahne, w) {
    const v = (x) => ({ value: x }), [a, b] = yumak(w); this.mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { ...ORTAK, y0: v(a), y1: v(b), t: v(0), r0: v(.5), ruz: v(new T.Vector2()), dr: v(new T.Color()), isik: v(new T.Color()), itki: v(0), lule: v(new T.Vector3()), kuy: v(new T.Vector3(0, -1, 0)), U: v(1), rn: v(.03), zem: v(0), pik: v(.001), dilim: v(0), enaz: v(3), yog: v(1) },
      vertexShader: HAVA + `attribute vec4 mer,ras;attribute vec3 hiz;attribute vec2 guc;uniform float dilim,enaz,t,r0,U,rn,zem,pik,yog,itki;uniform vec2 ruz;uniform vec3 lule,kuy;varying vec2 q;varying vec4 kr;varying vec3 L,sis;varying float al,oda,toz,pus,yk,yas;
void main(){float y=t-mer.w;gl_Position=vec4(2.,2.,2.,1.);if(y<0.||y>${OMUR}.)return;vec3 p=mer.xyz;float f=(1.-exp(-y*1.7))/1.7;
 float r=r0*(1.+2.5*(1.-exp(-y*1.15))+.46*pow(y,.80))*(1.+.9*guc.y);
 p+=hiz*f;vec3 o=normalize(ras.xyz*2.-1.)*sqrt(fract(ras.w*17.3+ras.x));
 /* arkadan öne üç dilimde çizilir, yakın öbek uzaktakini örter */
 {float w=dot(o,normalize(cameraPosition-p));float n=floor(clamp((w+.75)/.5,0.,2.999));if(abs(n-dilim)>.5)return;}
 /* lülenin hemen arkasında iz alevin genişliğine uyar */
 float us=max(0.,dot(p-lule,kuy)),R=length(p-lule),canli=step(.01,itki)*(1.-max(0.,guc.y));r=mix(r,min(r,rn*1.9+us*.05+max(0.,R-U*.8)*.17),canli);float bas=mix(1.,smoothstep(U*.42,U*1.15,R),canli),kol=r;p+=o*r*.64;r*=mix(.50+.32*ras.w,.42+.4*ras.w,max(0.,guc.y));
 /* rüzgâr yükseklikle artar; iri girdaplar izi zamanla büker */
 float yu=max(0.,p.y-zem),es=y-(1.-exp(-y*.9))/.9;p.xz+=ruz*es*(.55+.45*min(1.,yu/250.));float A=min(6.,.42*es);p+=vec3(sin(p.y*.043+1.7)+.6*sin(p.y*.117+y*.13),.35*sin(p.y*.071),cos(p.y*.037+.4)+.6*sin(p.y*.101+2.1-y*.11))*A*.62;p.y+=es*.12;
 /* yere çarpan gaz yana yayılır */
 float al_=zem+r*.42-p.y;if(al_>0.){float c=6.2832*ras.x+3.*ras.y;p.xz+=vec2(cos(c),sin(c))*5.*(1.-exp(-al_*.2))*(.35+.9*ras.z);p.y=zem+r*(.34+.25*ras.y);r*=1.+min(1.2,al_*.05);}
 vec4 m=viewMatrix*vec4(p,1.);float uz=max(.05,-m.z),rp=max(r,uz*pik*enaz);if(fract(ras.y*7.31)>r/rp)return;/* uzakta öbek sayısı azalır, sütunun toplam yoğunluğu aynı kalır */float a=1.-exp(-guc.x*yog*pow(r0/max(kol,r0),.62)/max(r,.05));a*=bas*(1.-smoothstep(.30,1.,y/${OMUR}.))*smoothstep(r*.25,r*1.3,uz);if(a<.0015)return;
 q=position.xy;float ac=6.2832*ras.z+(ras.y-.5)*y*.10,c=cos(ac),s=sin(ac);vec2 kx=(q.x*vec2(c,s)+q.y*vec2(-s,c))*rp*1.5;{vec2 ek=(viewMatrix*vec4(kuy,0.)).xy;float el=length(ek);if(el>.05){ek/=el;kx+=ek*dot(kx,ek)*canli*.55*exp(-max(0.,R-U)/(U*1.2));}}m.xy+=kx;gl_Position=projectionMatrix*m;
 float n=floor(ras.x*${SU * SA}.);kr=vec4(vec2(mod(n,${SU}.),floor(n/${SU}.)),0.,0.);L=(viewMatrix*vec4(uGun,0.)).xyz;L=vec3(c*L.x+s*L.y,-s*L.x+c*L.y,L.z);
 vec3 V=normalize(p-cameraPosition);float g=max(0.,dot(V,uGun));/* bütün sütunun kendi gölgesi: güneşe bakan yanı aydınlık */oda=clamp(.56+.58*dot(o,uGun),.08,1.)*(1.+.9*pow(g,6.));al=a;yas=y/${OMUR}.;toz=max(0.,guc.y);pus=1.-pusT(cameraPosition.y,p.y,length(p-cameraPosition)).g;sis=gokR(normalize(vec3(V.x,max(V.y,.015),V.z)));yk=(p.y-zem)/r;
 kr.z=canli*itki*exp(-max(0.,R-U*.6)/(U*.30))*.75;kr.w=(viewMatrix*vec4(0.,1.,0.,0.)).y*(q.x*s+q.y*c);}`,
      fragmentShader: HAVA + `uniform sampler2D y0,y1;uniform vec3 dr,isik;varying vec2 q;varying vec4 kr;varying vec3 L,sis;varying float al,oda,toz,pus,yk,yas;
void main(){if(dot(q,q)>1.)discard;vec2 u=(kr.xy+(q/1.04*.5+.5))/vec2(${SU}.,${SA}.);vec4 A=texture2D(y0,u),B=texture2D(y1,u);float er=texture2D(gur,q*.17+kr.xy*.31+yas*.4).r*.6+texture2D(gur,q*.46+kr.yx*.23-yas*.3).a*.4,es=er*(.35+1.1*min(1.,yas*2.2));float a=smoothstep(es*.55,es*.55+.62,A.a)*al*smoothstep(-.05,.75,yk+1.5*kr.w);if(a<.002)discard;
 vec3 l=L*L;float g=(L.x>0.?A.r:A.g)*l.x+(L.y>0.?A.b:B.r)*l.y+(L.z>0.?B.g:B.b)*l.z;float ust=mix(B.r,A.b,.5+.5*kr.w);
 vec3 D=mix(dr,uYerR*1.25,toz*.75);vec3 c=D*(uGunR*1.80*g*oda*(.72+.28*A.a)+vec3(dot(uUfuk,vec3(.33)))*.10+uUfuk*(.17+.36*ust)+uYerR*.12)*mix(vec3(1.),vec3(1.,.86,.66),min(1.,kr.z))+isik*isik*kr.z*(.1+.9*B.b)*.9;c=mix(c,sis,pus);gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*a,a);}` });
    const U = this.mat.uniforms; this.m = Array.from({ length: DILIM }, (_, i) => { const m = new T.Mesh(new T.InstancedBufferGeometry(), this.mat); m.frustumCulled = false; m.renderOrder = 2 + i * .1; m.onBeforeRender = () => { U.dilim.value = i; this.mat.uniformsNeedUpdate = true; }; sahne.add(m); return m; });
  }
  /** Bir uçuşun bütün öbekleri. yer(t,e,n,h): çizimdeki yükseklik, zem: rampanın yer yüksekliği */
  kur(u, Y, r, D, yer, arYuk) {
    const M = [], K = [], G = [], H = []; let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, U = this.mat.uniforms, r0 = U.r0.value = .18 + 6.5 * r.r; U.dr.value.set(D.dr); U.isik.value.set(D.isik); U.ruz.value.set(u.w ? u.w[0] : 1.2, u.w ? -u.w[1] : .6); U.zem.value = arYuk(u.rampa[0], -u.rampa[1]);
    const ekle = (x, y, z, t, a, b, vx, vy, vz) => { M.push(x, y, z, t); K.push(rnd(), rnd(), rnd(), rnd()); G.push(a, b); H.push(vx, vy, vz); };
    /* aralık: öbekler birbirine iyice binsin, uzun yanmada toplam sayı sınırlı kalsın */ const hz = (t) => { const k = konum(Y, t); return Math.max(6, Math.hypot(k.ve, k.vn, k.vh)); }; let yol = 0; for (const [x, y] of u.yanlar) for (let t = x; t < y; t += .05) yol += hz(u.tl + t) * .05; const ara = Math.max(r0 * .26, yol / 9000);
    let son = 0; for (const [x, y] of u.yanlar) { const A = u.tl + x, B = u.tl + y; son = B; let t = A; while (t < B) { const k = konum(Y, t), v = hz(t), ad = Math.min(.02, ara / v), it = Math.max(0, 55 - v * .4), kes = Math.min(1, (B - t) / .25 + .15); ekle(k.es, yer(t, k.es, k.ns, k.hs) - r.r, -k.ns, t, 3 * (.25 + .75 * D.duman) * ad * Math.max(v, r0 * 14) * kes, 0, (rnd() - .5) * 3, -it * (.6 + .6 * rnd()), (rnd() - .5) * 3); t += ad * (.8 + .4 * rnd()); } }
    if (u.yanlar.length) for (let i = 0; i < 480; i++) { const a = rnd() * 6.283, q = .2 + rnd() * .8, v = 1.5 + 17 * rnd() ** 1.6, x = u.rampa[0] + Math.cos(a) * q, z = -u.rampa[1] + Math.sin(a) * q; ekle(x, arYuk(x, z) + .2 + rnd() * .4, z, u.tl + rnd() * .6, .22 * (.4 + .6 * D.duman), .35 + .65 * rnd(), Math.cos(a) * v, rnd() * 2, Math.sin(a) * v); }
    /* kısa dumanlar: paraşütü atan barutun dumanı, kademe ayrılması ve paraşütle inen parçaların yere değerken kaldırdığı toz */
    const A_ = this.ara = u.yanlar.length ? [[u.tl, son + OMUR]] : [], puf = (t, n, gc, toz, hv, yk, sr) => { const k = konum(Y, t), y0 = toz ? arYuk(k.es, -k.ns) + .1 : yer(t, k.es, k.ns, k.hs) + yk; for (let i = 0; i < n; i++) { const a = rnd() * 6.283, c = toz ? .15 + rnd() * .25 : rnd() * 2 - 1, q = Math.sqrt(Math.max(0, 1 - c * c)), v = hv * (.25 + .75 * rnd()); ekle(k.es + Math.cos(a) * q * r0 * .5, y0, -k.ns + Math.sin(a) * q * r0 * .5, t + rnd() * sr, gc, toz || -.72, Math.cos(a) * q * v + (toz ? 0 : k.ve * .75), c * v + (toz ? 0 : k.vh * .75), Math.sin(a) * q * v - (toz ? 0 : k.vn * .75)); } A_.push([t, t + OMUR]); };
    puf(u.ta, 30, .055, 0, 3.4, r.boy * .5, .15); if (r.kademe && u.yanlar[0]) puf(u.tl + u.yanlar[0][1] + .7, 26, .06, 0, 4, r.boy * .5, .12); if (Y.indi) { puf(Y.kson, 40, .13, .42, 3.2, 0, .5); }
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const [k, v, n] of [['mer', M, 4], ['ras', K, 4], ['guc', G, 2], ['hiz', H, 3]]) g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(v), n)); g.instanceCount = this.n = M.length / 4; this.m[0].geometry.dispose(); for (const m of this.m) m.geometry = g; this.bas = u.tl; this.son = son + OMUR;
  }
  /** alev: {k itki, U boy, rn lüle yarıçapı, p lülenin yeri, q roketin yönü}, bz: roketin ekrandaki büyütmesi, pik: 1 m uzakta bir pikselin boyu */
  ciz(t, alev, bz, pik) { const U = this.mat.uniforms; for (const m of this.m) m.visible = this.ara.some(([a, b]) => t > a && t < b); U.t.value = t; U.pik.value = pik; U.enaz.value = 3 + 5 * Math.min(1, Math.max(0, bz - 1) / 20); U.itki.value = alev.k; if (alev.k > 0) { U.U.value = alev.U * bz; U.rn.value = alev.rn * bz; U.lule.value.copy(alev.p); U.kuy.value.set(0, -1, 0).applyQuaternion(alev.q); } }
}
