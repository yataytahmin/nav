/* Gök, güneş, pus ve bunların ortak gölgelendirici parçaları. */
import * as T from 'three';
import { boya, TAM_V, ORTAK_GUN, ARKA, UZAK, ROKET } from './isleme.js';
import HAVA_K from './veri/hava.json';

export const v3 = (e, h, n, o = new T.Vector3()) => o.set(e, h, -n);
export const yumusak = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
/* gölge haritası türev istemeden okunur: böylece ekran kartı gölge penceresinin dışındaki piksellerde 17 örneği gerçekten atlar */
T.ShaderChunk.shadowmap_pars_fragment = T.ShaderChunk.shadowmap_pars_fragment.replace('unpackRGBAToDepth( texture2D( depths, uv ) )', 'unpackRGBAToDepth( textureLod( depths, uv, 0. ) )');
const sayac = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export { sayac };

/* döşenebilir gürültü. R ve A: bulutsu, G: çokgen kenarına uzaklık (kuru göl çatlağı), B: ince tane */
let _g2 = null, _g3 = null;
export function gur2() {
  if (_g2) return _g2; const N = 256, d = new Uint8Array(N * N * 4), rs = sayac(11);
  const kafes = (P) => { const g = Float32Array.from({ length: P * P }, rs); return (x, y) => { const a = x * P / N, b = y * P / N, i = a | 0, j = b | 0, u = a - i, v = b - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v), I = (i + 1) % P, J = (j + 1) % P; return (g[j * P + i] * (1 - s) + g[j * P + I] * s) * (1 - t) + (g[J * P + i] * (1 - s) + g[J * P + I] * s) * t; }; };
  const katman = (L) => { const k = L.map(kafes), o = new Float32Array(N * N); let a = 1e9, b = -1e9; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0, w = 1; for (const f of k) { s += f(x, y) * w; w *= .55; } o[y * N + x] = s; a = Math.min(a, s); b = Math.max(b, s); } return o.map((v) => (v - a) / (b - a)); };
  const r = katman([4, 8, 16, 32, 64]), a = katman([7, 13, 29, 61]), b = katman([61, 128]), C = 10, nk = Array.from({ length: C * C }, () => [rs(), rs()]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const px = x / N * C, py = y / N * C, i = px | 0, j = py | 0; let f1 = 9, f2 = 9; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const n = nk[((j + q + C) % C) * C + (i + p + C) % C], m = Math.hypot(i + p + n[0] - px, j + q + n[1] - py); if (m < f1) { f2 = f1; f1 = m; } else if (m < f2) f2 = m; } const o = (y * N + x) * 4; d[o] = r[y * N + x] * 255; d[o + 1] = Math.min(255, (f2 - f1) * 255); d[o + 2] = b[y * N + x] * 255; d[o + 3] = a[y * N + x] * 255; }
  const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return _g2 = t;
}
export function gur3() { /* 64 küp. R: bulutsu, G: kabarık (ters hücre) */
  if (_g3) return _g3; const N = 64, N3 = N ** 3, rs = sayac(23), kat = (P, w, o) => { const g = Float32Array.from({ length: P ** 3 }, rs), ks = P / N, I = new Int32Array(N), J = new Int32Array(N), U = new Float32Array(N); for (let x = 0; x < N; x++) { const X = x * ks, i = X | 0, u = X - i; I[x] = i; J[x] = (i + 1) % P; U[x] = u * u * (3 - 2 * u); }
    for (let z = 0, q = 0; z < N; z++) { const a = I[z] * P * P, b = J[z] * P * P, t = U[z]; for (let y = 0; y < N; y++) { const c = I[y] * P, e = J[y] * P, v = U[y], A = a + c, B = a + e, C = b + c, D = b + e; for (let x = 0; x < N; x++, q++) { const i = I[x], k = J[x], u = U[x], l = (m) => g[m + i] + (g[m + k] - g[m + i]) * u, r = l(A), s = l(C); const m = r + (l(B) - r) * v, n = s + (l(D) - s) * v; o[q] += w * (m + (n - m) * t); } } } };
  const hucre = (P, w, o) => { const g = Float32Array.from({ length: P ** 3 * 3 }, rs), ks = P / N; for (let z = 0, q = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, q++) { const X = x * ks, Y = y * ks, Z = z * ks, i = X | 0, j = Y | 0, k = Z | 0; let m = 9; /* yalnız yakın sekiz hücre: noktalar hücre ortasında toplandığı için yeterli */ const i0 = X - i < .5 ? i - 1 : i, j0 = Y - j < .5 ? j - 1 : j, k0 = Z - k < .5 ? k - 1 : k; for (let c = k0; c < k0 + 2; c++) for (let b = j0; b < j0 + 2; b++) for (let a = i0; a < i0 + 2; a++) { const e = (((c + P) % P * P + (b + P) % P) * P + (a + P) % P) * 3, dx = a + .15 + .7 * g[e] - X, dy = b + .15 + .7 * g[e + 1] - Y, dz = c + .15 + .7 * g[e + 2] - Z, r = dx * dx + dy * dy + dz * dz; if (r < m) m = r; } o[q] += w * (1 - Math.min(1, Math.sqrt(m) * 1.05)); } };
  const r = new Float32Array(N3), g = new Float32Array(N3), o = new Uint8Array(N3 * 2); kat(4, 1, r); kat(8, .55, r); kat(16, .32, r); kat(32, .18, r); hucre(4, 1, g); hucre(8, .5, g); hucre(16, .26, g);
  [r, g].forEach((d, c) => { let a = 1e9, b = -1e9; for (const v of d) { if (v < a) a = v; if (v > b) b = v; } for (let i = 0; i < N3; i++) o[i * 2 + c] = (d[i] - a) / (b - a) * 255; });
  const t = new T.Data3DTexture(o, N, N, N); t.format = T.RGFormat; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.magFilter = t.minFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return _g3 = t;
}

/* bütün gölgelendiricilerin paylaştığı değerler. uBg: bulut gölgesinin koyuluğu ve eşik kayması, uPol: kutupsal uzak arazinin iç yarıçapı ve ln(dış/iç), uKb: kabartma gücü */
const bir = (d, f) => { const t = new T.DataTexture(d, 1, 1, T.RGBAFormat, f); t.needsUpdate = true; return t; };
export const BOS_U = bir(new Uint8Array([110, 105, 90, 255]), T.UnsignedByteType);
export const ORTAK = { uGun: ORTAK_GUN, uGunR: { value: new T.Color(1, .95, .85) }, uUfuk: { value: new T.Color(.60, .74, .88) }, uTepe: { value: new T.Color(.085, .22, .52) }, uPus: { value: 1 / 26000 }, uYerR: { value: new T.Color(.3, .27, .2) }, gur: { value: null }, bulut: { value: null }, uGk: { value: 1 }, gW: { value: null }, uGen: { value: 32000 }, uMer: { value: new T.Vector2() }, uBgl: { value: new T.Vector2(.42, 0) }, gU: { value: BOS_U }, uUf: { value: bir(new Float32Array([0, 1, 0, 1]), T.FloatType) }, uPol: { value: new T.Vector2(15000, 2.1) }, uKb: { value: 1 } };
export const HAVA = `uniform vec3 uGun,uGunR,uUfuk,uTepe,uYerR;uniform float uPus,uGen,uGk,uKb;uniform vec2 uMer,uBgl,uPol;uniform sampler2D gur,bulut,gW,gU,uUf;
vec3 gokR(vec3 d){float y=max(d.y,0.);vec3 c=mix(uUfuk,uTepe,1.-exp(-y*2.6));float m=max(dot(d,uGun),0.);return c+uGunR*(.05*pow(m,3.)*exp(-y*3.)+.07*pow(m,8.)+.20*pow(m,64.))+uUfuk*.10*exp(-y*16.);}
/* bulut kubbesi: rgb bulut ışığı, a arkasını geçirme oranı */
vec3 bulutla(vec3 c,vec3 d,out float ac){vec4 b=textureLod(bulut,d.xz/(1.+max(d.y,0.))*.5+.5,0.);float k=smoothstep(0.,.02,d.y);ac=mix(1.,b.a,k);return c*ac+b.rgb*k;}
/* bulutların yerdeki geniş gölgesi; oranı o günün alçak bulutuna bağlı */
float golB(vec2 q){return 1.-uBgl.x*smoothstep(.50+uBgl.y,.74+uBgl.y,textureLod(gur,q/9400.+.21,0.).r*.72+textureLod(gur,q.yx/3300.+.4,0.).a*.28);}
/* derinlik pusu: yükseldikçe incelen hava. Mavi ışık daha çok saçılır, bu yüzden uzak dağlar mavileşir */
vec3 pusT(float ay,float by,float L){float A=exp(-max(ay,0.)/2600.),B=exp(-max(by,0.)/2600.),f=(ay-by)/2600.;float o=abs(f)>.02?abs((B-A)/f):(A+B)*.5;return exp(-L*uPus*o*vec3(.74,1.,1.36));}
vec3 pusla(vec3 c,vec3 goz,vec3 p){vec3 v=p-goz;float L=length(v);vec3 d=v/max(L,.001),t=pusT(goz.y,p.y,L);return c*t+gokR(normalize(vec3(d.x,max(d.y,.012),d.z)))*(1.-t);}
/* uzak arazinin görüntüsü: q doğu, kuzey (metre, arazi merkezine göre) */
vec3 kutup(vec2 q,float l){return textureLod(gU,vec2(atan(q.x,q.y)/6.2831853,clamp(log(max(length(q),1.)/uPol.x)/uPol.y,0.,.9985)),l).rgb;}
float suMu(vec3 c){return smoothstep(1.45,1.95,c.b/max(.004,c.g))*step(c.r*2.2,c.b);}
/* 130 km'nin ötesi: dünyanın yuvarlaklığıyla ufukta biten yüzey */
vec3 yerAlt(vec3 goz,vec3 d){const float RY=7.43e6;float h=max(goz.y,1.),b=-d.y,q=b*b-2.*h/RY;if(q<=0.||b<=0.)return gokR(d);float t=2.*h/(b+sqrt(q));vec2 p=goz.xz+d.xz*t;vec3 c=kutup(vec2(p.x-uMer.x,uMer.y-p.y),3.);float su=suMu(c);c=c*(uGunR*.93*golB(p)+uUfuk*.22);c=mix(c,gokR(vec3(d.x,max(b,.02),d.z))*.75,su*(.15+.8*pow(1.-b,5.)));c=pusla(c,goz,vec3(p.x,0.,p.y));return mix(c,gokR(vec3(d.x,.012,d.z)),.5+.5*smoothstep(130000.,mix(130000.,max(140000.,sqrt(2.*h*RY)),.8),t));}
/* sudaki ve boyadaki yansıma için ufuk çizgisi: gerçek dağların o yöndeki yüksekliği ve uzaklığı */
vec3 dagR(vec3 goz,vec3 d,vec3 c){float e=d.y/max(1e-4,length(d.xz));if(e>.22||e<0.)return c;vec2 s=textureLod(uUf,vec2(atan(d.x,-d.z)/6.2831853,.5),0.).rg;float D=s.g*1e5,k=smoothstep(s.r+.0016,s.r-.0016,e+goz.y/D);return k<=0.?c:mix(c,pusla(uYerR*vec3(.42,.46,.50)*(uGunR*.6+uUfuk*.3),goz,goz+d*D),k);}
`;

/** O günün hava kaydı: alçak, orta, yüksek bulut oranı ve nem (0-1). Kaydı olmayan uçuşta yöreye uygun açık bir gün */
export const havaOku = (i, col) => (HAVA_K[i] ?? (col ? [6, 0, 15, 22] : [26, 8, 28, 54])).map((v) => v / 100);

/** Güneşin yönü: enlem ve tarihten. Öğleden sonra, yer şekilleri belirsin diye en çok 27 derece yükseklikte (kışın saat 13.00) */
export function gunesYonu(enlem, ad) {
  const m = ad.match(/(\d{4})-?(\d\d)-?(\d\d)/), ay = m && +m[2] <= 12 ? +m[2] : 7, gun = (ay - 1) * 30.4 + (m ? +m[3] : 15), D = Math.PI / 180, de = -23.44 * D * Math.cos((gun + 10) * 2 * Math.PI / 365), f = enlem * D; let H = 15 * D; const yk = () => Math.sin(f) * Math.sin(de) + Math.cos(f) * Math.cos(de) * Math.cos(H); while (yk() > Math.sin(27 * D)) H += D;
  return { yon: v3(-Math.cos(de) * Math.sin(H), yk(), Math.cos(f) * Math.sin(de) - Math.sin(f) * Math.cos(de) * Math.cos(H)).normalize(), ay };
}

/* bulut kubbesi uçuş başına bir kez hesaplanır, sonra yalnızca dokudan okunur */
const BULUT_F = HAVA + `precision highp sampler3D;uniform sampler3D g3;uniform vec2 to;uniform float ort,uOrta,uYuk;varying vec2 uv_;
float ku(vec3 o,vec3 d,float R){float b=dot(o,d),c=dot(o,o)-R*R;return -b+sqrt(max(0.,b*b-c));}
float yog(vec3 q,float h,bool ince){float a=textureLod(gur,q.xz/46.+to,0.).r*.62+textureLod(gur,q.zx/19.+to.yx,0.).a*.38;vec2 n=textureLod(g3,q/7.5+to.xyx,0.).rg;float s=(a-ort)*2.4+(n.r*.35+n.g*.65-.5)*1.15;float kes=smoothstep(0.,.10,h)*(1.-smoothstep(.12,1.,h/(.35+.9*clamp(s,0.,1.))));s-=(1.-kes)*.85;if(s<=0.)return 0.;if(ince){vec2 m=textureLod(g3,q/1.7+.3,0.).rg,k=textureLod(g3,q/.52,0.).rg;s-=(1.-m.g)*.42+(1.-k.g)*.16;}return clamp(s*2.2,0.,1.);}
void main(){vec2 p=uv_*2.-1.;float r2=dot(p,p);vec3 d=vec3(2.*p.x,1.-r2,2.*p.y)/(1.+r2);gl_FragColor=vec4(0.,0.,0.,1.);if(d.y<-.002)return;const float R=6371.,A=1.7,B=3.0;vec3 o=vec3(0.,R,0.);float t0=ku(o,d,R+A),t1=min(ku(o,d,R+B),t0+14.);if(t0>120.)return;
 const int N=76;float dt=(t1-t0)/float(N),tr=1.,t=t0+dt*(.25+.5*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))));vec3 em=vec3(0.);float m=dot(d,uGun),faz=.62+.38*m*m+1.5*pow(max(m,0.),14.);
 for(int i=0;i<N;i++){vec3 q=d*t;float h=(length(q+o)-R-A)/(B-A),y=yog(q,h,true);if(y>.01){float s=0.,ad=.07;vec3 l=q;for(int j=0;j<5;j++){l+=uGun*ad;s+=yog(l,(length(l+o)-R-A)/(B-A),false)*ad;ad*=1.7;}
   float g=.72*exp(-s*7.)+.28*exp(-s*1.6);g*=1.-.45*exp(-y*3.5);vec3 c=uGunR*1.18*g*faz+mix(uUfuk*.42,uUfuk*.70+vec3(.06),clamp(h*1.3,0.,1.));float k=1.-exp(-y*dt*9.);em+=tr*k*c;tr*=1.-k;if(tr<.02)break;}t+=dt;}
 float us=t0,pu=exp(-us/38.)*(1.-smoothstep(60.,118.,us));float a=mix(1.,tr,pu);vec3 ck=mix(gokR(d)*(1.-tr),em,.35+.65*pu)*pu;
 /* orta bulutlar: 5 km'de, dizi dizi yumaklar. Oran yükselince birleşip güneşi süzen bir örtü olur */
 if(d.y>.012&&uOrta>.01){vec2 q=(d*ku(o,d,R+5.)).xz,g=normalize(uGun.xz)*.42;float bk=textureLod(gur,q/92.+to.yx*1.7,0.).r*.6+textureLod(gur,q/37.+to,0.).a*.4,us2=length(q);vec2 w=(textureLod(gur,q/11.,0.).ra-.5)*1.4;float k1=textureLod(gur,(q+w)/13.5,0.).g,k2=textureLod(gur,(q+w+g)/13.5,0.).g,ic=textureLod(gur,q/3.1,0.).a;float yer=smoothstep(.96-uOrta*.86,1.14-uOrta*.72,bk+.12*uOrta);float y1=clamp((k1*1.7+ic*.45-.42+uOrta*.55),0.,1.),y2=clamp((k2*1.7+ic*.45-.42+uOrta*.55),0.,1.);float al=yer*mix(y1*.9,.55+.4*y1,smoothstep(.55,1.,uOrta))*smoothstep(.012,.12,d.y)*exp(-us2/75.);
  float is=clamp(.72+(y1-y2)*1.3,.30,1.25);vec3 cc=uGunR*(.52+.30*is+.9*pow(max(m,0.),12.))*mix(1.,.80,uOrta*y1)+uUfuk*.26;ck+=a*al*cc;a*=1.-al;}
 /* tül bulutlar: 9 km'de, rüzgâr yönünde taranmış ince buz telleri */
 if(d.y>.01){vec2 q=(d*ku(o,d,R+9.)).xz;q=mat2(.86,.51,-.51,.86)*q;vec2 bk=textureLod(gur,q/150.+to,0.).ra-.5;q+=bk*8.;float n1=textureLod(gur,q*vec2(.0042,.021)+to.yx,0.).r,n2=textureLod(gur,q*vec2(.013,.085)+to,0.).a,n3=textureLod(gur,q*vec2(.035,.31),0.).r,yg=textureLod(gur,q/210.+to.yx*2.,0.).a;float ci=smoothstep(.38,.85,n1*.55+n2*.30+n3*.15)*smoothstep(.72-uYuk*.62,1.02-uYuk*.60,yg)*(.30+.50*uYuk)*smoothstep(.01,.16,d.y);vec3 cc=uGunR*(.80+.55*pow(max(m,0.),10.))+uUfuk*.22;ck+=a*ci*cc;a*=1.-ci;}
 gl_FragColor=vec4(ck,a);}`;

export class Gok {
  constructor(sahne, w) {
    this.s = sahne; this.w = w; ORTAK.gur.value = gur2(); this.pm = new T.PMREMGenerator(w); this.bul = new T.WebGLRenderTarget(2048, 2048, { type: T.HalfFloatType, depthBuffer: false, generateMipmaps: false }); this.bMat = new T.ShaderMaterial({ vertexShader: TAM_V, fragmentShader: BULUT_F, depthTest: false, depthWrite: false, blending: T.NoBlending, uniforms: { ...ORTAK, bulut: { value: null }, g3: { value: gur3() }, to: { value: new T.Vector2() }, ort: { value: .6 }, uOrta: { value: 0 }, uYuk: { value: .3 } } }); ORTAK.bulut.value = this.bul.texture;
    this.mat = new T.ShaderMaterial({ depthWrite: false, uniforms: { ...ORTAK, ters: { value: new T.Matrix4() }, goz: { value: new T.Vector3() } }, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader: HAVA + `uniform mat4 ters;uniform vec3 goz;varying vec2 p;
void main(){vec4 q=ters*vec4(p,1.,1.);vec3 d=normalize(q.xyz/q.w-goz);vec3 c=gokR(d);
 if(d.y>0.){float ac;c=bulutla(c,d,ac);float m=dot(d,uGun);c+=uGunR*(smoothstep(.99985,.99996,m)*30.+pow(max(m,0.),1100.)*1.6+pow(max(m,0.),90.)*.22)*ac*ac;}
 else c=yerAlt(goz,d);
 gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
    const m = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), this.mat); m.frustumCulled = false; m.renderOrder = 50; m.layers.set(UZAK); sahne.add(m); this.mesh = m;
    this.cs = new T.Scene(); this.cs.add(new T.Mesh(new T.SphereGeometry(10, 48, 32), new T.ShaderMaterial({ side: T.BackSide, uniforms: ORTAK, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: HAVA + 'varying vec3 d;void main(){vec3 n=normalize(d);vec3 c=gokR(n);float ac;c=bulutla(c,n,ac);c+=uGunR*22.*smoothstep(.9965,.9985,dot(n,uGun))*ac;gl_FragColor=vec4(mix(c,uYerR*.9,smoothstep(.02,-.06,n.y)),1.);}' })));
    this.yari = new T.HemisphereLight('#ffffff', '#888888', 1); this.gunes = new T.DirectionalLight('#ffffff', 3); this.gunes.castShadow = true; this.gunes.shadow.mapSize.set(2048, 2048); this.gunes.shadow.radius = 2; this.yari.layers.enable(ARKA); this.gunes.layers.enable(ARKA); this.yari.layers.enable(UZAK); this.gunes.layers.enable(UZAK); this.yari.layers.enable(ROKET); this.gunes.layers.enable(ROKET); sahne.add(this.yari, this.gunes, this.gunes.target);
  }
  kur(yon, yerRenk, kar, tohum = 0, h = [.26, .08, .28, .5]) {
    const y = yon.y, s = yumusak(.15, .85, y); ORTAK.uGun.value.copy(yon); ORTAK.uGunR.value.setRGB(1, .83 + .12 * s, .60 + .26 * s); if (kar) { ORTAK.uUfuk.value.setRGB(.70, .78, .87); ORTAK.uTepe.value.setRGB(.14, .29, .55); ORTAK.uGunR.value.setRGB(1, .915, .80); } else { ORTAK.uUfuk.value.setRGB(.60, .74, .88); ORTAK.uTepe.value.setRGB(.085, .22, .52); }
    /* kapalı günde güneş zayıflar, gök griye döner, gölgeler yumuşar */
    const kp = Math.max(0, h[0] - .4) / .6, gr = Math.min(.75, .42 * h[1] + .14 * h[2] + .6 * kp); ORTAK.uGunR.value.multiplyScalar(1 - .20 * h[1] - .06 * h[2] - .40 * kp); this.sert = 1 - .55 * gr; { const l = new T.Color(); for (const [r, k, g] of [[ORTAK.uTepe.value, 1, 1.15], [ORTAK.uUfuk.value, .7, .98]]) { const y = (r.r * .25 + r.g * .6 + r.b * .15) * g; r.lerp(l.setRGB(y * .97, y, y * 1.06), gr * k); } }
    { /* kuru havada gök koyu ve doygun, nemlide süt beyazı */ const ku = yumusak(.62, .15, h[3]) * (1 - gr); ORTAK.uTepe.value.lerp(new T.Color(.052, .165, .47), ku); ORTAK.uUfuk.value.lerp(new T.Color(.52, .69, .88), ku * .8); }
    ORTAK.uBgl.value.set(.42 * yumusak(0, .16, h[0]) * (1 - .5 * kp), (.30 - h[0]) * (h[0] < .3 ? .62 : .32));
    ORTAK.uYerR.value.copy(yerRenk); this.gunes.color.copy(ORTAK.uGunR.value); { /* alçak güneşte dik yüzeyler patlamasın: ışık kısılır, yatay zemin uGk ile dengelenir */ const g = 3.0 / Math.max(.36, y); this.gunes.intensity = Math.min(4.3, g); ORTAK.uGk.value = g / this.gunes.intensity; } this.yari.color.setRGB(.76, .84, .96); this.yari.groundColor.copy(yerRenk).multiplyScalar(.9); this.yari.intensity = kar ? .95 : .80;
    this.bMat.uniforms.to.value.set(tohum * .381 % 1, tohum * .617 % 1); this.bMat.uniforms.ort.value = h[0] < .015 ? 2 : .66 - .32 * Math.pow(h[0], .75); this.bMat.uniforms.uOrta.value = h[1]; this.bMat.uniforms.uYuk.value = h[2]; /* tek çizim ekran kartını kilitlemesin diye karo karo */ this.bul.scissorTest = true; for (let i = 0; i < 16; i++) { this.bul.scissor.set(i % 4 * 512, (i >> 2) * 512, 512, 512); boya(this.w, this.bMat, this.bul); } this.bul.scissorTest = false;
    const e = this.pm.fromScene(this.cs, 0, .1, 50); this.cevre?.dispose(); this.cevre = e; this.s.environment = e.texture; this.s.environmentIntensity = .85;
  }
  /** Gölge penceresi odağın çevresinde, r yarıçapında; zemin yuks kadar aşağıda */
  golge(p, r, yuks) { const g = this.gunes, c = g.shadow.camera, uz = r * 9 + yuks / Math.max(.2, ORTAK.uGun.value.y); g.target.position.copy(p); g.position.copy(p).addScaledVector(ORTAK.uGun.value, r * 4); c.left = c.bottom = -r; c.right = c.top = r; c.near = r * .5; c.far = uz; c.updateProjectionMatrix(); g.shadow.normalBias = r / 1024 * 1.6; g.shadow.bias = -.0034 * r / uz; g.shadow.intensity = Math.exp(-yuks / 1500) * (this.sert ?? 1); }
  ciz(k) { this.mat.uniforms.goz.value.copy(k.position); this.mat.uniforms.ters.value.multiplyMatrices(k.matrixWorld, k.projectionMatrixInverse); }
}
