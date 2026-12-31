/* Hacimli ışık: yere yakın pus tabakasının içinden geçen güneş ışığı. Her piksel için bakış ışını boyunca yürünür; bulutların gölgesi pusun içinde de sürer, aralarından huzmeler iner. Dörtte bir çözünürlükte hesaplanır, derinliğe göre büyütülür. */
import * as T from 'three';
import { boya, tam, DER } from './isleme.js';
import { ORTAK, HAVA } from './gok.js';

const YURU = HAVA + DER + `uniform highp sampler2D der;uniform vec4 izd;uniform mat4 kM;uniform vec3 goz,sis;uniform vec2 pz,kay;varying vec2 uv_;
void main(){float d=dr(der,uv_),z=d>=.9999999?14000.:min(14000.,pz.y/(d*2.-1.+pz.x));vec3 v=vec3((uv_*2.-1.+izd.zw)/izd.xy,-1.);float ul=length(v);vec3 yon=mat3(kM)*(v/ul);float L=min(14000.,z*ul),t0=0.,T0=sis.y*4.5;
 /* yalnız pus tabakasının içindeki parça yürünür */
 if(goz.y>T0){if(yon.y>=-1e-4){gl_FragColor=vec4(0.,0.,0.,1.);return;}t0=(goz.y-T0)/-yon.y;}else if(yon.y>1e-4)L=min(L,(T0-goz.y)/yon.y);if(L<=t0){gl_FragColor=vec4(0.,0.,0.,1.);return;}
 float ti=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),tr=1.,m=dot(yon,uGun),faz=.30+.34*(1.+m*m)*.5+.92*pow(max(m,0.),6.)+1.5*pow(max(m,0.),40.),on=t0;vec3 top=vec3(0.),gok=uUfuk*.36+uTepe*.10;vec2 egik=uGun.xz/uGun.y;
 for(int i=0;i<10;i++){float a=(float(i)+1.)/10.,b=(float(i)+ti)/10.,s1=t0+(L-t0)*a*a,t=t0+(L-t0)*b*b,dt=s1-on;on=s1;vec3 p=goz+yon*t;float yk=max(p.y,-sis.y*.7),n=textureLod(gur,(p.xz+kay)/2300.+p.y*.0004,0.).r*.65+textureLod(gur,(p.zx-kay)/640.+p.y*.001,0.).a*.35;
  float ro=sis.x*exp(-yk/sis.y)*(.25+1.5*n*n+.35*n),is=1.;if(uBgl.x>.01){/* bulut aralığı: güneş yönünde yere izdüşürülür, huzmeler bu yüzden güneşe doğru birleşir */vec2 g=p.xz-egik*p.y;is=(1.-(1.-golB(g))/uBgl.x*.86)*mix(1.,.12+1.15*smoothstep(.40,.64,textureLod(gur,g/3100.+.13,0.).r*.7+textureLod(gur,g.yx/1250.,0.).a*.3),min(1.,uBgl.x*2.4));}float k=exp(-ro*dt);top+=tr*(1.-k)*(uGunR*faz*is*sis.z+gok);tr*=k;}
 gl_FragColor=vec4(top,tr);}`;
/* derinliği benzeyen komşularla ortalama: serpiştirme deseni kaybolur, roketin kenarında hale kalmaz */
const YUMUSAT = DER + `uniform sampler2D a;uniform highp sampler2D der;uniform vec2 bir;varying vec2 uv_;float lz(vec2 u){return log2(1.0000002-dr(der,u));}
void main(){float m=lz(uv_),w=0.;vec4 s=vec4(0.);for(int y=-2;y<=1;y++)for(int x=-2;x<=1;x++){vec2 u=uv_+(vec2(float(x),float(y))+.5)*bir;float k=1./(.08+abs(lz(u)-m));s+=textureLod(a,u,0.)*k;w+=k;}gl_FragColor=s/w;}`;
export class Hacim {
  constructor(w) {
    const v = (x) => ({ value: x }), o = { type: T.HalfFloatType, depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false }; this.w = w; this.guc = 1; this.nem = .5; this.a = new T.WebGLRenderTarget(4, 4, o); this.b = new T.WebGLRenderTarget(4, 4, o); this.x = 0;
    this.yur = tam(YURU, { ...ORTAK, der: v(null), izd: v(new T.Vector4()), kM: v(new T.Matrix4()), goz: v(new T.Vector3()), sis: v(new T.Vector3()), pz: v(new T.Vector2()), kay: v(new T.Vector2()) }); this.yum = tam(YUMUSAT, { a: v(this.a.texture), der: v(null), bir: v(new T.Vector2()) });
  }
  gerecler() { return [[this.yur, this.a], [this.yum, this.b]]; }
  /** nem: bağıl nem (0-1), kar: yerde kar */
  gun(nem, kar) { this.nem = Math.min(1.5, .22 + 1.15 * Math.max(0, nem - .12) ** 1.15 + (kar ? .15 : 0)); }
  ciz(der, k, x, y, t) {
    const p = Math.max(2, x >> 2), q = Math.max(2, y >> 2), e = k.projectionMatrix.elements, U = this.yur.uniforms; if (this.a.width !== p || this.a.height !== q) { this.a.setSize(p, q); this.b.setSize(p, q); }
    U.der.value = this.yum.uniforms.der.value = der; U.izd.value.set(e[0], e[5], e[8], e[9]); U.pz.value.set(e[10], e[14]); U.kM.value.copy(k.matrixWorld); U.goz.value.copy(k.position); U.sis.value.set(1.7e-4 * this.nem * this.guc, 210, .55 + .45 * this.guc); U.kay.value.set(t * 1.6, t * .9); boya(this.w, this.yur, this.a); this.yum.uniforms.bir.value.set(1 / p, 1 / q); boya(this.w, this.yum, this.b); return this.b;
  }
}
