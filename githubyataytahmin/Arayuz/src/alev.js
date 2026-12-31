/* Motor alevi: hacim içinde ışın yürütme. Parlaklık gerçekteki gibi ekranın gösterebileceğinin çok üstündedir (HDR), taşan ışık çevreye parıltı olarak yayılır.
   Renk ve duman yakıta göre değişir; arkada kalan iz iz.js dosyasındadır. */
import * as T from 'three';
import { gur3 } from './gok.js';

/* c0 çekirdek, c1 gövde, c2 kenar, dip: lüle çıkışındaki saydam bölgenin rengi; yog: saydamsızlık, elmas: şok elmasları, duman: arkada kalan izin yoğunluğu, dr rengi, boy: alev boyu çarpanı */
export const YAKIT = {
  beyaz: { c0: '#FFF1D2', c1: '#FFB04A', c2: '#FF5A12', dip: '#FFC98A', yog: 1, elmas: .35, duman: 1, dr: '#F1EFEC', boy: 1, isik: '#FFC07A' },
  sari: { c0: '#FFE9AE', c1: '#FFA032', c2: '#FF4A0C', dip: '#FFB868', yog: 1, elmas: .3, duman: .85, dr: '#E9E4DA', boy: 1.05, isik: '#FFB45E' },
  warp: { c0: '#FFFFFF', c1: '#FFD890', c2: '#FF7E24', dip: '#DDE4FF', yog: .8, elmas: .9, duman: .5, dr: '#F1F0EE', boy: 1.15, isik: '#FFDCA4' },
  kirmizi: { c0: '#FFC4A6', c1: '#FF2A18', c2: '#C8061C', dip: '#FF6A58', yog: .9, elmas: .45, duman: .6, dr: '#EFE6E3', boy: 1.1, isik: '#FF5A40' },
  mavi: { c0: '#FFFFFF', c1: '#B9AEFF', c2: '#3A48FF', dip: '#8FA0FF', yog: .6, elmas: 1, duman: .4, dr: '#EEF0F4', boy: 1, isik: '#C4BEFF' },
  yesil: { c0: '#F2FFD6', c1: '#62F54A', c2: '#0E9A46', dip: '#A8FFC0', yog: .8, elmas: .45, duman: .6, dr: '#E9EFE8', boy: 1.1, isik: '#96FF84' },
  kara: { c0: '#FFDF98', c1: '#FF8A24', c2: '#D23206', dip: '#FFB060', yog: 1, elmas: .1, duman: 1, dr: '#6B6562', boy: 1, isik: '#FFA04A', kivilcim: 1 },
  etanol: { c0: '#FFF0DA', c1: '#FF9A4C', c2: '#5A5CFF', dip: '#7C8CFF', yog: .5, elmas: 1.5, duman: .3, dr: '#F4F6F8', boy: 1.35, isik: '#FFB478' },
  hibrit: { c0: '#FFE9B4', c1: '#FF9A34', c2: '#E8440E', dip: '#FFC890', yog: .8, elmas: .7, duman: .45, dr: '#E2DED9', boy: 1.15, isik: '#FFAA58' },
};

export const VS = 'uniform vec3 uBak;varying vec3 lo,lp;varying float wo,wp;void main(){lo=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;lp=position;wo=cameraPosition.y;wp=(modelMatrix*vec4(position,1.)).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
/* birim silindir: yarıçap 1, y 0'dan -1'e. t0..t1 ışının silindirde kaldığı aralık; zemin altı kesilir */
export const ORT = `precision highp sampler3D;uniform sampler3D g3;uniform float z,guc,asp,yerY;varying vec3 lo,lp;varying float wo,wp;
bool ara(out vec3 d,out float t0,out float t1){d=lp-lo;float a=dot(d.xz,d.xz),b=dot(lo.xz,d.xz),c=dot(lo.xz,lo.xz)-1.,D=b*b-a*c;if(D<=0.)return false;D=sqrt(D);t0=(-b-D)/a;t1=(-b+D)/a;float ya=(0.-lo.y)/d.y,yb=(-1.-lo.y)/d.y;t0=max(max(t0,min(ya,yb)),0.);t1=min(t1,max(ya,yb));float ty=(yerY-wo)/(wp-wo);if(wo>yerY&&wp<wo)t1=min(t1,ty);return t1>t0;}
float tane(){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+fract(z*7.31));}
void yaz(vec3 e,float a){if(a<.004)discard;gl_FragColor=vec4(e/a,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
 gl_FragColor=vec4(gl_FragColor.rgb*a,a);}
`;
const RK = 7; /* silindir yarıçapı / lüle yarıçapı */
const ALEV_F = ORT + `uniform vec3 c0,c1,c2,dip;uniform float yog,elmas;
void main(){vec3 d;float t0,t1;if(!ara(d,t0,t1))discard;const int N=28;float dt=(t1-t0)/float(N),tr=1.;vec3 em=vec3(0.);float ds=length(vec3(d.x,d.y*asp,d.z))*dt*${RK.toFixed(1)};vec3 p=lo+d*(t0+dt*tane());
 for(int i=0;i<N;i++){float u=-p.y,r=length(p.xz)*${RK.toFixed(1)},X=u*asp*${RK.toFixed(1)};
  /* zarf: lüleden çıkınca açılır, uca doğru incelir */
  float zr=(1.04+3.1*(1.-exp(-X*.095)))*pow(max(0.,1.-u*.98),.5);
  if(r<zr*2.3){float ak=u*asp-z*15.;vec2 ig=textureLod(g3,vec3(p.x*.30,ak*.16,p.z*.30),0.).rg-.5;vec3 q=vec3(p.x+ig.x*.5*u,ak,p.z+ig.y*.5*u);
   vec2 n1=textureLod(g3,q*vec3(.34,.17,.34),0.).rg,n2=textureLod(g3,q*vec3(.95,.46,.95)+vec3(.3,-z*1.7,.6),0.).rg;float n=n1.r*.55+n2.r*.45-.5,h=n1.g*.55+n2.g*.45-.45;
   float s=r/max(zr,.03)+n*(.30+2.6*u)-h*(.16+1.1*u);float dil=u+n*.75-h*.35;float y=smoothstep(1.,.45,s)*smoothstep(1.,.66,dil);
   if(y>.003){float isi=clamp(1.26-s*.86-u*.66+n*(.35+1.5*u)+h*.6*u,0.,1.);
    /* şok elmasları: çekirdekte eşit aralıklı parlak mercekler */
    float ph=X/3.3,f=fract(ph)-.5,dy=elmas*exp(-(f*f*30.+r*r*(1.6+9.*abs(f))))*exp(-ph*.20)*smoothstep(.55,1.1,ph);
    vec3 c=mix(c2*c2*(.9+3.*isi),c1*c1*4.6,smoothstep(.08,.46,isi));c=mix(c,c0*c0*17.,smoothstep(.44,.98,isi));c=mix(c,dip*3.,smoothstep(2.4,.2,X)*.65*(1.-min(1.,yog*.6)));c+=mix(dip,c0,.6)*dy*13.;
    float k=1.-exp(-y*(yog*(.26+.62*isi)+dy*.8)*ds*(.35+.65*guc));em+=tr*k*c;tr*=1.-k*.92;if(tr<.02)break;}}
  p+=d*dt;}
 em*=.35+.65*guc;yaz(em,(1.-tr)*smoothstep(0.,.12,guc));}`;

const parilti = () => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.12, 'rgba(255,255,255,.42)'); g.addColorStop(.38, 'rgba(255,255,255,.10)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); };

export class Alev {
  constructor(tip) {
    const Y = this.Y = YAKIT[tip] ?? YAKIT.beyaz, C = (x) => ({ value: new T.Color(x) }), v = (x) => ({ value: x }); this.kok = new T.Group(); this.zem = v(-1e5); this.z = v(0); this.guc = v(0);
    const g = new T.CylinderGeometry(1, 1, 1, 24, 1).translate(0, -.5, 0), mk = (f, u) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: f, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor, uniforms: { g3: v(gur3()), z: this.z, guc: this.guc, yerY: this.zem, asp: v(1), ...u } });
    this.a = new T.Mesh(g, mk(ALEV_F, { c0: C(Y.c0), c1: C(Y.c1), c2: C(Y.c2), dip: C(Y.dip), yog: v(Y.yog), elmas: v(Y.elmas) })); this.a.renderOrder = 5; this.a.frustumCulled = false;
    this.hale = new T.Sprite(new T.SpriteMaterial({ map: parilti(), color: Y.isik, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); this.hale.renderOrder = 6; this.isik = new T.PointLight(Y.isik, 0, 0, 2); this.kok.add(this.a, this.hale); /* ışık ayrı eklenir: görünürlüğü değişirse bütün malzemeler yeniden derlenir */
    if (Y.duman > .35) { const cok = !!Y.kivilcim, n = cok ? 260 : 90, r = Float32Array.from({ length: n * 4 }, Math.random), q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); q.setAttribute('ras', new T.BufferAttribute(r, 4)); this.kiv = new T.Points(q, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { z: this.z, guc: this.guc, boy: v(1), r: v(1), px: v(1), renk: { value: new T.Color(Y.isik).lerp(new T.Color('#FF8A2C'), .6) }, bas: v(1) }, vertexShader: 'attribute vec4 ras;uniform float z,guc,boy,r,px,bas;varying float a;void main(){float y=fract(z*(1.1+ras.w)+ras.x);float q=6.2832*ras.y;vec3 p=vec3(cos(q),0.,sin(q))*r*(.4+y*7.*ras.z);p.y=-boy*(.1+y*2.6);a=(1.-y)*(1.-y)*guc*step(.2,guc)*step(ras.z*.999,bas);p.x+=sin(ras.w*50.+z*3.)*r*y*2.;vec4 m=modelViewMatrix*vec4(p,1.);gl_PointSize=max(1.6,r*.34*px/max(.1,-m.z)*(1.-.5*y));gl_Position=projectionMatrix*m;}', fragmentShader: 'uniform vec3 renk;varying float a;void main(){vec2 p=gl_PointCoord*2.-1.;float d=1.-dot(p,p);if(d<0.||a<.01)discard;gl_FragColor=vec4(renk*(3.+9.*a),a*d);\n#include <colorspace_fragment>\n}' })); this.kiv.frustumCulled = false; this.kiv.renderOrder = 7; this.kok.add(this.kiv); }
  }
  /** rn lüle yarıçapı, L roket boyu, k itki 0..1, z saat, qi roketin ters dönüşü, yerY zemin, ol büyütme */
  /* yan: ateşlemeden geçen süre; kıvılcım ilk saniyede en çoktur */
  kur(rn, L, k, z, qi, yerY, px, yan = 9) {
    const Y = this.Y, t = 1 + .05 * Math.sin(z * 61) + .04 * Math.sin(z * 97 + 1), son = k < .7 && k > 0 ? .8 + .2 * Math.sin(z * 43) * Math.sin(z * 71) : 1, U = this.U = Math.max(L * .5, rn * 42) * Y.boy * (.45 + .6 * k) * t, R = rn * RK;
    this.z.value = z; this.guc.value = k * son; this.zem.value = yerY; this.a.scale.set(R, U, R); this.a.material.uniforms.asp.value = U / R; this.rn = rn; this.k = k * son;
    this.hale.scale.setScalar(U * 2.6); this.hale.position.y = -U * .26; this.hale.material.opacity = .16 * Math.min(1, k * 1.5) * (Y.yog < .5 ? .5 : 1); this.isik.position.set(0, -U * .3, 0).applyQuaternion(this.kok.quaternion).add(this.kok.position); this.isik.intensity = 9 * k * son * L * L; if (this.kiv) { const w = this.kiv.material.uniforms; w.boy.value = U; w.r.value = rn; w.px.value = px; w.bas.value = Y.kivilcim ? 1 : .22 + .78 * Math.exp(-yan * 1.6); }
  }
}
