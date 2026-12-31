/* Işık hattı: sahne önce geniş aralıklı (HDR) bir dokuya çizilir, parlak yerler çevresine taşar, sonra ekrana sığdırılır. */
import * as T from 'three';

const UC = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), KAM = new T.Camera(), SAH = new T.Scene(), MES = new T.Mesh(UC); MES.frustumCulled = false; SAH.add(MES);
export const TAM_V = 'varying vec2 uv_;void main(){uv_=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
/** Tek üçgenle bütün hedefi boyar */
export function boya(w, mat, hedef) { const e = w.getRenderTarget(), a = w.autoClear; w.autoClear = false; MES.material = mat; w.setRenderTarget(hedef); w.render(SAH, KAM); w.setRenderTarget(e); w.autoClear = a; }
/** Tam ekran gereçlerini sayfayı dondurmadan, hepsini aynı anda derlemeye başlar. L: [gereç, hedef] */
/** Gölgelendiricileri beklemeden derletir. three.js'in kendi bekleyişi, derleme bitmeden silinen bir gereci sonsuza dek sorar; burada silinen listeden düşer */
const suren = new Set();
/** gereci, süren derlemeler bitince siler: derlenirken silinen gölgelendirici tarayıcıda hata üretir */
export const gerecSil = (m) => Promise.all(suren).then(() => m.dispose());
export function derlet(w, s, k) { const M = w.compile(s, k), P = new Promise((r) => { const bak = () => { for (const m of M) { const p = w.properties.get(m).currentProgram; if (!p?.program || p.isReady()) M.delete(m); } if (M.size) setTimeout(bak, 10); else r(); }; bak(); }); suren.add(P); P.then(() => suren.delete(P)); return P; }
export function onDerle(w, L) { const e = w.getRenderTarget(), G = new Map(), P = []; for (const [m, h] of L) { if (!G.has(h)) G.set(h, new T.Scene()); const q = new T.Mesh(UC, m); q.frustumCulled = false; G.get(h).add(q); } for (const [h, s] of G) { w.setRenderTarget(h); P.push(derlet(w, s, KAM)); } w.setRenderTarget(e); return Promise.all(P); }
export const tam = (f, u) => new T.ShaderMaterial({ vertexShader: TAM_V, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, blending: T.NoBlending });

export const DER = `float dr(highp sampler2D s,vec2 u){return min(1.,textureLod(s,u,0.).r/.9);}`; /* derinliğin ilk onda dokuzu yakın araziye ve rokete ayrılmıştır */
const KAT = 5, _g = new T.Vector3(), _g2 = new T.Vector3(), _y = new T.Vector3();
/* güneşin yönü; gok.js ile ortak */
export const ORTAK_GUN = { value: new T.Vector3(.4, .7, .5).normalize() };
/* temas gölgesi: her pikselin çevresinde iki düzlemde ufuk açısı aranır, göğün gerçekten kapanan kısmı bulunur (GTAO). Örnekler piksele yaklaştıkça sıklaşır: hem ince birleşim yerleri hem geniş çukurlar gölgelenir. Yarı çözünürlükte hesaplanır, saydam parçalardan (alev, duman) önce uygulanır */
const TEMAS_F = DER + `uniform highp sampler2D der;uniform vec4 izd;uniform vec2 pz,bir;uniform vec3 olc;uniform float yak;varying vec2 uv_;
vec3 P(vec2 u){float z=pz.y/(dr(der,u)*2.-1.+pz.x);return vec3((u*2.-1.+izd.zw)/izd.xy*z,-z);}
void main(){float d0=dr(der,uv_);if(d0>=.9999999){gl_FragColor=vec4(1.,0.,0.,1.);return;}vec3 p=P(uv_),sg=P(uv_+vec2(bir.x,0.))-p,sl=p-P(uv_-vec2(bir.x,0.)),ub=P(uv_+vec2(0.,bir.y))-p,ua=p-P(uv_-vec2(0.,bir.y));vec3 n=normalize(cross(abs(sg.z)<abs(sl.z)?sg:sl,abs(ub.z)<abs(ua.z)?ub:ua));
 float z=-p.z,uz=smoothstep(yak*600.,yak*1800.,z);if(uz>=1.){gl_FragColor=vec4(1.,z,0.,1.);return;}vec3 V=normalize(-p);float Rp=olc.y,R=z*olc.x*Rp,no=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),n2=fract(no*7.13+dot(gl_FragCoord.xy,vec2(.25,.5))),t=0.;
 for(int s=0;s<2;s++){float f=(float(s)+no)*1.5707963;vec2 w=vec2(cos(f),sin(f));vec3 yo=vec3(w,0.),dk=yo-dot(yo,V)*V,ek=normalize(cross(dk,V)),pn=n-ek*dot(n,ek);float pl=max(length(pn),1e-4),cn=clamp(dot(pn,V)/pl,0.,1.),N=sign(dot(dk,pn))*acos(cn),sN=sin(N);float c0=-sN,c1=sN;
  for(int j=0;j<3;j++){float q=(float(j)+.35+.65*n2)/3.;q*=q;vec2 u=w*(q*Rp+1.3)*bir;vec3 a=P(uv_+u)-p,b=P(uv_-u)-p;float la=length(a),lb=length(b);c0=max(c0,mix(-sN,dot(a/la,V)-.015,clamp(1.6-1.6*la/R,0.,1.)));c1=max(c1,mix(sN,dot(b/lb,V)-.015,clamp(1.6-1.6*lb/R,0.,1.)));}
  float h0=N+max(-acos(clamp(c1,-1.,1.))-N,-1.5707963),h1=N+min(acos(clamp(c0,-1.,1.))-N,1.5707963);t+=pl*.25*((cn+2.*h0*sN-cos(2.*h0-N))+(cn+2.*h1*sN-cos(2.*h1-N)));}
 t=clamp(t*.5,0.,1.);gl_FragColor=vec4(mix(pow(t,olc.z),1.,uz),z,0.,1.);}`;
const TEMAS_B = `uniform sampler2D a;uniform vec2 bir;varying vec2 uv_;void main(){vec2 m=texture2D(a,uv_).rg;float s=0.,w=0.;for(int y=-2;y<=1;y++)for(int x=-2;x<=1;x++){vec2 q=texture2D(a,uv_+(vec2(float(x),float(y))+.5)*bir).rg;float k=exp(-abs(q.g-m.g)/(m.g*.02+1e-4));s+=q.r*k;w+=k;}gl_FragColor=vec4(w>.01?s/w:m.r,m.g,0.,1.);}`;
export class Temas {
  constructor(isl, sahne) {
    this.isl = isl; const v = (x) => ({ value: x }), w = isl.w, o = { type: T.HalfFloatType, format: T.RGFormat, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false }; this.acik = true;
    this.der = new T.WebGLRenderTarget(4, 4, { depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType), minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false }); this.a = new T.WebGLRenderTarget(4, 4, o); this.b = new T.WebGLRenderTarget(4, 4, o);
    this.hes = tam(TEMAS_F, { der: v(this.der.depthTexture), izd: v(new T.Vector4()), pz: v(new T.Vector2()), bir: v(new T.Vector2()), olc: v(new T.Vector3()), yak: v(1) }); this.guc = 1; this.bul = tam(TEMAS_B, { a: v(this.a.texture), bir: v(new T.Vector2()) });
    const m = this.m = new T.Mesh(UC, new T.ShaderMaterial({ vertexShader: TAM_V, fragmentShader: 'uniform sampler2D a;uniform float ac;varying vec2 uv_;void main(){float k=max(.02,texture2D(a,uv_).r);gl_FragColor=vec4(pow(vec3(k),vec3(1.16,1.05,.95)*ac),1.);}', uniforms: { a: v(this.b.texture), ac: v(1) }, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: T.CustomBlending, blendSrc: T.DstColorFactor, blendDst: T.ZeroFactor })); m.frustumCulled = false; m.renderOrder = -1000; sahne.add(m);
    m.onBeforeRender = (_, s, k) => {
      const U = m.material.uniforms, x = isl.x, y = isl.y; U.ac.value = 0; const ao = this.acik && this.guc > .01; isl.derT = null; if ((!ao && !isl.hacimAcik) || w.getRenderTarget() !== isl.ana || !x) return; const gl = w.getContext(), P = w.properties; if (this.x !== x || this.y !== y) { this.x = x; this.y = y; this.der.setSize(x, y); this.a.setSize(x >> 1, y >> 1); this.b.setSize(x >> 1, y >> 1); }
      w.initRenderTarget(this.der); const kay = P.get(isl.ana).__webglMultisampledFramebuffer ?? P.get(isl.ana).__webglFramebuffer, hed = P.get(this.der).__webglFramebuffer; if (!kay || !hed) return;
      w.state.bindFramebuffer(gl.READ_FRAMEBUFFER, kay); w.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, hed); gl.blitFramebuffer(0, 0, x, y, 0, 0, x, y, gl.DEPTH_BUFFER_BIT, gl.NEAREST); w.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null); w.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, kay); isl.derT = this.der.depthTexture; if (!ao) return;
      const h = this.hes.uniforms; { const e = k.projectionMatrix.elements; h.izd.value.set(e[0], e[5], e[8], e[9]); h.pz.value.set(e[10], e[14]); } h.yak.value = k.near; /* derinlik uzakta kabalaşır (z²/yakın düzlem), gölge orada gürültüye döner; ondan önce söner */ h.bir.value.set(1 / x, 1 / y); h.olc.value.set(2 * Math.tan(k.fov * Math.PI / 360) / y, y * .085, 1.25); boya(w, this.hes, this.a); this.bul.uniforms.bir.value.set(2 / x, 2 / y); boya(w, this.bul, this.b); U.ac.value = this.guc;
    };
  }
}
/* arka katman (arazi ve gök) ayrı çizilir, burada renk ve derinliğiyle tam çözünürlüğe taşınır. Bilgisayar zorlanınca yalnız arka katman küçülür, roket keskin kalır */
const TASI_F = `uniform sampler2D a;uniform highp sampler2D d;uniform vec2 n;varying vec2 uv_;
void main(){vec2 p=uv_*n,c=floor(p-.5)+.5,f=p-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,t0=(c-1.)/n,t3=(c+2.)/n,t=(c+w2/w)/n;
 vec4 o=textureLod(a,t,0.);vec3 s=o.rgb*w.x*w.y+textureLod(a,vec2(t.x,t0.y),0.).rgb*w.x*w0.y+textureLod(a,vec2(t0.x,t.y),0.).rgb*w0.x*w.y+textureLod(a,vec2(t3.x,t.y),0.).rgb*w3.x*w.y+textureLod(a,vec2(t.x,t3.y),0.).rgb*w.x*w3.y;s/=w.x*w.y+w.x*w0.y+w0.x*w.y+w3.x*w.y+w.x*w3.y;
 gl_FragColor=vec4(clamp(s,vec3(0.),o.rgb*1.5+.02),o.a);gl_FragDepth=min(.9,textureLod(d,uv_,0.).r);}`;
export const ARKA = 1, UZAK = 2, ROKET = 3; /* three.js katmanları: yakın arazi; uzak arazi ve gök; roketin katı parçaları (roketkat.js) */
const DB = .9; /* derinlik aralığının yakın araziye ayrılan kısmı */
export class Isleme {
  constructor(w) {
    this.w = w; const gl = w.getContext(); this.hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); this.x = this.y = 0; if (!this.hdr) return;
    const v = (x) => ({ value: x }), o = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false };
    this.arka = new T.WebGLRenderTarget(4, 4, { ...o, depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType) }); this.olc = 1;
    this.zemin = new T.Mesh(UC, new T.ShaderMaterial({ vertexShader: TAM_V, fragmentShader: TASI_F, uniforms: { a: v(this.arka.texture), d: v(this.arka.depthTexture), n: v(new T.Vector2()) }, depthFunc: T.AlwaysDepth, blending: T.NoBlending, toneMapped: false })); this.zemin.frustumCulled = false; this.zemin.renderOrder = -1000;
    /* gölge haritası her iki katmandaki parçaları görmeli */ { const G = w.shadowMap, e = G.render; G.render = (l, s, k) => { const m = k.layers.mask; k.layers.mask = m | 1 | 1 << ROKET; e.call(G, l, s, k); k.layers.mask = m; }; }
    this.hacim = null; this.derT = null; this.huzG = 1; this.huz = new T.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false });
    /* ışık huzmeleri: güneşin çevresindeki parlaklık güneşten dışa doğru yayılır, önüne giren ağaç, roket ve bulut huzmeyi böler */
    this.huzme = tam(`uniform sampler2D a;uniform vec2 gun;varying vec2 uv_;void main(){vec2 d=(gun-uv_)/36.,u=uv_+d*.5;vec3 c=vec3(0.);float w=1.;for(int i=0;i<36;i++){vec2 k=step(vec2(0.),u)*step(u,vec2(1.));c+=min(textureLod(a,u,0.).rgb,vec3(6.))*w*k.x*k.y;w*=.972;u+=d;}gl_FragColor=vec4(c/36.,1.);}`, { a: v(null), gun: v(new T.Vector2()) });
    this.ana = new T.WebGLRenderTarget(4, 4, { ...o, samples: 0 }); this.son = new T.WebGLRenderTarget(4, 4, { depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false }); this.kat = Array.from({ length: KAT }, () => new T.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false })); this.katy = Array.from({ length: KAT - 1 }, () => new T.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false }));
    /* küçültme: 13 örnek; ilk katta yalnız 1'in üstü geçer ve tek parlak piksel titremesin diye ağırlıklı ortalanır */
    this.kucult = tam(`uniform sampler2D a;uniform vec2 p;uniform float ilk;varying vec2 uv_;vec3 s(float x,float y){vec3 c=min(max(texture2D(a,uv_+p*vec2(x,y)*(1.+ilk)).rgb,vec3(0.)),vec3(40.));if(ilk>.5){float m=max(c.r,max(c.g,c.b)),k=clamp(m-.95,0.,.5);c*=max(k*k,m-1.2)/max(m,1e-4);}return c;}
vec4 g(vec3 c,float w){float k=ilk>.5?w/(1.+max(c.r,max(c.g,c.b))):w;return vec4(c*k,k);}
void main(){vec4 t=g(s(0.,0.),.125)+g(s(-1.,-1.),.125)+g(s(1.,-1.),.125)+g(s(-1.,1.),.125)+g(s(1.,1.),.125)+g(s(-2.,-2.),.03125)+g(s(2.,-2.),.03125)+g(s(-2.,2.),.03125)+g(s(2.,2.),.03125)+g(s(0.,-2.),.0625)+g(s(0.,2.),.0625)+g(s(-2.,0.),.0625)+g(s(2.,0.),.0625);gl_FragColor=vec4(t.rgb/t.a,1.);}`, { a: v(null), p: v(new T.Vector2()), ilk: v(0) });
    this.buyut = tam(`uniform sampler2D a,b;uniform vec2 p;varying vec2 uv_;vec3 s(float x,float y){return texture2D(a,uv_+p*vec2(x,y)).rgb;}
void main(){vec3 c=s(0.,0.)*4.+(s(-1.,0.)+s(1.,0.)+s(0.,-1.)+s(0.,1.))*2.+s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.);gl_FragColor=vec4(texture2D(b,uv_).rgb+c/16.*1.05,1.);}`, { a: v(null), b: v(null), p: v(new T.Vector2()) });
    this.bitir = tam(`uniform sampler2D a,b,h,g0,hv;uniform highp sampler2D der;uniform vec2 hb;${DER}float lz(vec2 u){return log2(1.0000002-dr(der,u));}uniform float guc,kes,srgb,en,hg;uniform vec3 gun;uniform vec2 bir;varying vec2 uv_;vec3 s(vec2 k){return min(max(texture2D(a,uv_+k*bir).rgb,vec3(0.)),vec3(60.));}
void main(){vec3 c=s(vec2(0.));if(kes>0.){/* yerel karşıtlığa göre keskinleştirme; parlak alevin çevresinde hale yapmaz */vec3 k1=s(vec2(1.,0.)),k2=s(vec2(-1.,0.)),k3=s(vec2(0.,1.)),k4=s(vec2(0.,-1.)),en=min(c,min(min(k1,k2),min(k3,k4))),ec=max(c,max(max(k1,k2),max(k3,k4)));vec3 g=sqrt(clamp(min(en,1.2-ec)/max(ec,vec3(1e-3)),0.,1.))*kes;c=clamp((c*(1.+4.*g)-(k1+k2+k3+k4)*g),en*.8,ec*1.15);}
 /* hacimli ışık: dört komşudan derinliği tutanlar ağır basar */
 if(hb.x>0.){vec2 g=uv_/hb-.5,f=fract(g),t0=(floor(g)+.5)*hb;float m=lz(uv_),w=0.;vec4 v=vec4(0.);for(int i=0;i<4;i++){vec2 k=vec2(float(i&1),float(i>>1)),u=t0+k*hb,q=mix(1.-f,f,k);float e=(q.x*q.y+.002)/(.06+abs(lz(u)-m));v+=textureLod(hv,u,0.)*e;w+=e;}v/=w;c=c*mix(v.a,1.,smoothstep(1.2,3.,max(c.r,c.g)))+v.rgb;}
 c+=max(vec3(0.),texture2D(b,uv_).rgb)*guc;
 /* güneş kadrajdayken: huzme, yatay ışık çizgisi ve mercek yansımaları. Güneşin önü kapanınca hepsi birlikte söner */
 if(gun.z>0.){c+=texture2D(h,uv_).rgb*gun.z*.55*hg;vec2 o=vec2(en,1.),k=(uv_-gun.xy)*o;float ac=clamp(dot(textureLod(g0,clamp(gun.xy,vec2(.01),vec2(.99)),0.).rgb,vec3(.33))*.5,0.,1.)*gun.z;c+=hg*vec3(1.,.80,.55)*ac*(.16*exp(-abs(k.y)*95.)*exp(-abs(k.x)*2.4)+.05*exp(-dot(k,k)*9.));
  vec2 e=(vec2(.5)-gun.xy)*o,m=(uv_-.5)*o;float g1=length(m-e*.35),g2=length(m-e*.8),g3=length(m-e*1.35);c+=hg*ac*(vec3(.30,.55,.42)*.05*smoothstep(.055,.045,g1)+vec3(.62,.40,.25)*.045*smoothstep(.10,.03,g2)+vec3(.30,.36,.62)*.05*smoothstep(.17,.16,g3)*smoothstep(.09,.17,g3));}
 float l=dot(c,vec3(.25,.65,.10));c=max(vec3(0.),mix(vec3(l),c,1.09));
 /* renk ayarı: gölgeler hafif soğuk, ışıklı yerler hafif sıcak, orta tonlarda biraz daha karşıtlık */
 {float t=smoothstep(.04,.62,l);c*=mix(vec3(.955,1.,1.075),vec3(1.035,1.,.945),t);float y=clamp(l,.004,1.);c*=pow(y/.22,.09*(1.-smoothstep(.55,1.,l)));}vec2 q=uv_-.5;c*=1.-.22*dot(q,q);
 /* renk başına sıkıştırma: çok parlak turuncu önce sarıya, sonra beyaza döner; 0,76 altı değişmez */
 float en=min(c.r,min(c.g,c.b)),pk=max(c.r,max(c.g,c.b));c-=en<.08?en-6.25*en*en:.04;c+=max(0.,pk-1.)*.022;c=mix(c,1.-.0576/(max(c,vec3(.76))-.52),step(.76,c));gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
if(srgb>.5)gl_FragColor.rgb=mix(1.055*pow(max(gl_FragColor.rgb,vec3(0.)),vec3(1./2.4))-.055,gl_FragColor.rgb*12.92,step(gl_FragColor.rgb,vec3(.0031308)));
gl_FragColor.a=srgb>.5?textureLod(a,uv_,0.).a:1.;gl_FragColor.rgb+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;}`, { a: v(this.ana.texture), b: v(this.katy[0].texture), h: v(this.huz.texture), g0: v(this.kat[1].texture), hv: v(null), der: v(null), hb: v(new T.Vector2()), hg: v(1), gun: v(new T.Vector3()), en: v(1), guc: v(.10), kes: v(.17), srgb: v(0), bir: v(new T.Vector2()) });
    /* kenar yumuşatma ve keskinleştirme, ekrana sığdırılmış görüntüde. Çok örnekli çizime göre ekran kartında yarı süre tutar */
    this.kenar = tam(`uniform sampler2D a;uniform vec2 bir;uniform float kes,kesR,sac;varying vec2 uv_;float l(vec3 c){return dot(c,vec3(.299,.587,.114));}float zm=0.;vec3 s(vec2 k){vec4 v=textureLod(a,uv_+k*bir,0.);zm=max(zm,abs(v.a-.5)<.02?0.:v.a);return v.rgb;}float ls(vec2 u){return l(textureLod(a,u,0.).rgb);}
/* roketin kenarları kendi katmanında yumuşatılmıştır; yumuşatma onu atlar, keskinleştirme irtifayla azalmaz */
vec3 kt(){bool rk=abs(textureLod(a,uv_,0.).a-.5)<.02;float kg=rk?kesR:kes;vec3 c=s(vec2(0.)),cN=s(vec2(0.,1.)),cS=s(vec2(0.,-1.)),cE=s(vec2(1.,0.)),cW=s(vec2(-1.,0.));float M=l(c),N=l(cN),S=l(cS),E=l(cE),W=l(cW),mn=min(M,min(min(N,S),min(E,W))),mx=max(M,max(max(N,S),max(E,W))),rg=mx-mn;
 if(rk||zm<.1||rg<max(.045,mx*.10)){vec3 en=min(c,min(min(cN,cS),min(cE,cW))),ec=max(c,max(max(cN,cS),max(cE,cW))),g=sqrt(clamp(min(en,1.-ec)/max(ec,vec3(1e-3)),0.,1.))*kg;return clamp(c*(1.+4.*g)-(cN+cS+cE+cW)*g,0.,1.);}
 float NE=l(s(vec2(1.,1.))),NW=l(s(vec2(-1.,1.))),SE=l(s(vec2(1.,-1.))),SW=l(s(vec2(-1.,-1.)));float yh=abs(NW+NE-2.*N)+2.*abs(W+E-2.*M)+abs(SW+SE-2.*S),yv=abs(NW+SW-2.*W)+2.*abs(N+S-2.*M)+abs(NE+SE-2.*E);bool yat=yv>=yh;
 float A=yat?S:W,B=yat?N:E,ga=abs(A-M),gb=abs(B-M);vec2 dk=yat?vec2(0.,bir.y):vec2(bir.x,0.),bo=yat?vec2(bir.x,0.):vec2(0.,bir.y);if(ga>=gb){dk=-dk;}float o=.5*((ga>=gb?A:B)+M),gr=max(ga,gb)*.25;
 vec2 u=uv_+dk*.5,p=u,q=u;float ep=0.,eq=0.;bool bp=false,bq=false;float ad=1.;for(int i=0;i<13;i++){if(!bp){p+=bo*ad;ep=ls(p)-o;bp=abs(ep)>=gr;}if(!bq){q-=bo*ad;eq=ls(q)-o;bq=abs(eq)>=gr;}if(bp&&bq)break;ad=i<1?1.5:i<5?2.:i<8?4.:8.;}
 float dp=yat?p.x-uv_.x:p.y-uv_.y,dq=yat?uv_.x-q.x:uv_.y-q.y,d=min(dp,dq),t=dp+dq;bool iyi=((dp<dq?ep:eq)<0.)!=(M-o<0.);float k=iyi?.5-d/t:0.;float al=(2.*(N+S+E+W)+NE+NW+SE+SW)/12.,alt=smoothstep(0.,1.,clamp(abs(al-M)/rg,0.,1.));k=max(k,alt*alt*.6);return textureLod(a,uv_+dk*k,0.).rgb;}
/* renk saçılması: merceğin kenarında kırmızı dışa, mavi içe kayar; ortada hiç yoktur */
void main(){vec3 c=kt();if(sac>0.){vec2 q=uv_-.5,o=q*dot(q,q)*sac;vec4 m=textureLod(a,uv_,0.);c.r+=textureLod(a,uv_+o,0.).r-m.r;c.b+=textureLod(a,uv_-o,0.).b-m.b;c=clamp(c,0.,1.);}gl_FragColor=vec4(c,1.);}`, { a: v(this.son.texture), bir: v(new T.Vector2()), kes: v(.17), kesR: v(.2), sac: v(.0042) }); this.kenar.toneMapped = false; this.keskin = .17; this.yukseklik = 0;
  }
  gerecler() { return this.hdr ? [[this.kucult, this.kat[0]], [this.buyut, this.kat[0]], [this.huzme, this.kat[0]], [this.bitir, this.son], [this.kenar, null]] : []; }
  boyut() { const b = this.w.getDrawingBufferSize(new T.Vector2()); { const x = Math.max(2, Math.round(b.x * this.olc)), y = Math.max(2, Math.round(b.y * this.olc)); if (this.arka.width !== x || this.arka.height !== y) { this.arka.setSize(x, y); this.zemin.material.uniforms.n.value.set(x, y); } } if (b.x === this.x && b.y === this.y) return; this.huz.setSize(Math.max(2, b.x >> 2), Math.max(2, b.y >> 2)); this.x = b.x; this.y = b.y; this.ana.setSize(b.x, b.y); this.son.setSize(b.x, b.y); let x = b.x >> 1, y = b.y >> 1; for (let i = 0; i < KAT; i++) { x = Math.max(2, x >> 1); y = Math.max(2, y >> 1); this.kat[i].setSize(x, y); this.katy[i]?.setSize(x, y); } }
  ciz(s, k) {
    const w = this.w; if (!this.hdr) { w.render(s, k); return; } this.boyut(); const kt = k.layers.mask; const gl = w.getContext(), ac = w.autoClear, tek = this.olc >= 1 && !this.ana.samples; /* arka katman tam boydaysa doğrudan asıl görüntüye çizilir, kopya gerekmez */
    w.setRenderTarget(tek ? this.ana : this.arka); w.clear();
    /* yakın arazi derinlik aralığının ilk onda dokuzuna, uzak dağlar ve gök kalanına çizilir: 100 km'de bile sırtlar birbirine karışmaz */
    w.autoClear = false; k.layers.set(ARKA); gl.depthRange(0, DB); w.render(s, k); const mo = s.matrixWorldAutoUpdate; s.matrixWorldAutoUpdate = false; /* aynı karede bir kez yeter */ const n = k.near, f = k.far; k.near = Math.max(n, 600); k.far = 260000; k.updateProjectionMatrix(); k.layers.set(UZAK); gl.depthRange(DB, 1); w.render(s, k); k.near = n; k.far = f; k.updateProjectionMatrix();
    k.layers.set(0); this.zemin.visible = !tek; gl.depthRange(0, DB); this.roket?.ciz(s, k, this.x, this.y); w.setRenderTarget(this.ana); if (!tek) w.clear(); w.render(s, k); gl.depthRange(0, 1); s.matrixWorldAutoUpdate = mo; w.autoClear = ac; w.setRenderTarget(null); k.layers.mask = kt;
    const hv = this.hacimAcik && this.derT ? this.hacim.ciz(this.derT, k, this.x, this.y, performance.now() / 1000 % 4000) : null; { const F = this.bitir.uniforms; F.hv.value = hv?.texture ?? null; F.der.value = hv ? this.derT : null; F.hb.value.set(hv ? 1 / hv.width : 0, hv ? 1 / hv.height : 0); }
    const K = this.kucult.uniforms, B = this.buyut.uniforms; let o = this.ana; for (let i = 0; i < KAT; i++) { K.a.value = o.texture; K.p.value.set(1 / o.width, 1 / o.height); K.ilk.value = i ? 0 : 1; boya(w, this.kucult, this.kat[i]); o = this.kat[i]; }
    for (let i = KAT - 2; i >= 0; i--) { B.a.value = o.texture; B.b.value = this.kat[i].texture; B.p.value.set(1 / o.width, 1 / o.height); boya(w, this.buyut, this.katy[i]); o = this.katy[i]; }
    { const g = _g.copy(ORTAK_GUN.value).multiplyScalar(1e4).add(k.position).project(k), F = this.bitir.uniforms, on = _y.copy(ORTAK_GUN.value).dot(k.getWorldDirection(_g2)) > 0, d = Math.max(Math.abs(g.x), Math.abs(g.y)), z = on ? Math.max(0, 1 - Math.max(0, d - .9) / .5) : 0; F.gun.value.set(g.x * .5 + .5, g.y * .5 + .5, z); F.en.value = this.x / this.y; if (z > 0) { this.huzme.uniforms.a.value = this.kat[1].texture; this.huzme.uniforms.gun.value.set(F.gun.value.x, F.gun.value.y); boya(w, this.huzme, this.huz); } }
    const F = this.bitir.uniforms, yu = T.MathUtils.smoothstep(this.yukseklik, 150, 900), ks = this.keskin * (1 - .8 * yu); /* yüksekten bakınca ince doku piksel boyuna iner; keskinleştirme onu karıncalandırır */ F.bir.value.set(1 / this.x, 1 / this.y); F.kes.value = 0; F.srgb.value = 1; boya(w, this.bitir, this.son); this.kenar.uniforms.bir.value.copy(F.bir.value); this.kenar.uniforms.kes.value = ks; boya(w, this.kenar, null);
  }
}
