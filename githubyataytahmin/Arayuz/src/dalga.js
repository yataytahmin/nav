/* Ses hızı civarındaki etkiler.
   Şoklar: hava yoğunluğu şokta sıçrar ve arkadaki görüntüyü kırar. Sahne çizildikten sonra ekran bir dokuya kopyalanır; her pikselde ışının
   şok katmanlarında aldığı yol çözümlemeli bulunur (dönel hiperboloit), yolun ekrandaki eğimi görüntüyü kaydırır ve şlieren fotoğrafındaki gibi koyultup açar.
   Buhar: yalnız ses hızının hemen çevresinde, genleşen havanın soğuduğu omuzda ve kanatta. */
import * as T from 'three';
import { ORTAK, gur3, yumusak } from './gok.js';
import { VS, ORT } from './alev.js';

/** Standart atmosfer: deniz seviyesinden h metrede ses hızı, m/s */
export const sesHizi = (h) => Math.sqrt(1.4 * 287.053 * (288.15 - .0065 * Math.min(11000, Math.max(0, h))));

/* buhar: genleşme yelpazesinde soğuyan nem gövdenin çevresinde yoğunlaşır. Önde görünmez başlar, geriye doğru kabarıp koyulaşır, arkadaki şokta aniden buharlaşır.
   Yoğunluk yer yer kesiktir, tel tel uzar ve kopan parçalar gövde boyunca geriye akar; düzgün bir koni yüzeyi yoktur */
const BUHAR_F = ORT + `uniform float rb,bas;uniform vec3 uGunR,uUfuk,gl;
float yog(vec3 p,bool ince){float u=-p.y,r=length(p.xz);vec2 e=p.xz/max(r,.001);float ak=u*asp;
 /* iri: çevredeki kabarıklık ve boşluklar, zamanla değişir */
 float iri=textureLod(g3,vec3(e*.16+bas,z*.42),0.).r-.5,ir2=textureLod(g3,vec3(e*.34-bas,z*.9+ak*.05),0.).r-.5;
 float son=.68+.26*iri+.14*ir2,x=u/son,zarf=rb+(.80-rb)*(1.-exp(-2.3*pow(max(x,0.),1.35)))*(1.+.75*iri+.45*ir2);
 float s=(r-rb)/max(.02,zarf-rb);if(s>1.7||u>=1.)return 0.;
 vec3 q=vec3(p.x,ak-z*4.2,p.z);vec2 a=textureLod(g3,q*vec3(.75,.15,.75)+bas,0.).rg;float n=a.r*.45+a.g*.55;
 if(ince){vec2 b=textureLod(g3,q*vec3(2.1,.38,2.1)+bas*2.,0.).rg,c=textureLod(g3,q*vec3(5.2,1.0,5.2),0.).rg;n=n*.44+b.g*.34+c.g*.22;}
 /* gövdeye yakın yoğun, dışa doğru seyrek; ön kenar yumuşak, arka kenar keskin ama tırtıklı */
 float g=smoothstep(.03,.80,x)*(1.-smoothstep(.90,1.10,x+(n-.5)*.55)),dis=1.-smoothstep(.15,1.35,s);
 /* şoktan sonra gövdeyi izleyen ince artık */
 float art=.20*smoothstep(.85,1.05,x)*(1.-smoothstep(.75,1.,u))*exp(-s*3.2);
 float ku=smoothstep(-.20,.16,iri+.25*ir2+.14);/* ince tül ve içindeki teller */float y=(g*dis+art)*1.45-(1.-n)*(1.10+.55*s);return (clamp(y*1.75,0.,1.)*ku+.05*g*dis*(.4+1.2*n))*(1.-smoothstep(.80,.98,u));}
void main(){vec3 d;float t0,t1;if(!ara(d,t0,t1))discard;{float a=dot(d.xz,d.xz),b=dot(lo.xz,d.xz),c=dot(lo.xz,lo.xz)-rb*rb,D=b*b-a*c;if(D>0.){float th=(-b-sqrt(D))/a;if(th>t0)t1=min(t1,th);}}
 if(t1<=t0)discard;const int N=26;float dt=(t1-t0)/float(N),tr=1.;vec3 em=vec3(0.);vec3 dn=normalize(vec3(d.x,d.y*asp,d.z));float ds=length(vec3(d.x,d.y*asp,d.z))*dt,m=max(dot(dn,gl),0.),faz=.80+.7*pow(m,6.)+.15*m*m;vec3 p=lo+d*(t0+dt*tane()),ls=vec3(gl.x,gl.y/asp,gl.z);
 for(int i=0;i<N;i++){float y=yog(p,true);
   if(y>.004){float go=yog(p+ls*.09,false)*.09+yog(p+ls*.24,false)*.18;float is=.74*exp(-go*13.)+.26*exp(-go*3.);
    vec3 c=uUfuk*(.40+.16*is)+uGunR*1.32*is*faz;float k=1.-exp(-y*guc*ds*5.2);em+=tr*k*c;tr*=1.-k;if(tr<.02)break;}
  p+=d*dt;}
 yaz(em,1.-tr);}`;

/* S: (tepe noktası y, tan(Mach açısı), küntlük, güç), Q: (sönme yarıçapı, ön katman kalınlığı, arkadaki genleşmenin boyu, dalgalanma) */
const NS = 5;
const SOK_V = 'varying vec3 lp,lo;void main(){lo=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;lp=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const SOK_F = `precision highp float;precision highp sampler3D;uniform sampler2D ekr;uniform sampler3D g3;uniform vec2 coz;uniform vec4 S[${NS}],Q[${NS}];uniform vec3 sagY,ustY,uGunY;uniform float z,rg,boy,px,genel;varying vec3 lp,lo;float pik=0.;/* bir pikselin roketin yanındaki boyu */
/* q: ışının eksene en yakın noktası, yakınında hesap yapmak yuvarlama hatasını önler. Dönen: ışının dönel hiperboloite girdiği ve çıktığı yer; W: kenar yumuşaklığı */
bool yol(vec3 q,vec3 d,float on,float tg,float K,float uz,float W,out vec2 g){float a=tg*(on-q.y)+K,b=-tg*d.y,A=b*b-dot(d.xz,d.xz),B=a*b-dot(q.xz,d.xz),C=a*a-dot(q.xz,q.xz)-K*K,D=B*B-A*C;if(D<=0.)return false;
 /* yumuşatılmış kök; A küçükken iki yakın sayının farkı alınmasın diye kökler çarpımdan (N) bulunur */
 float E=2.*(length(q.xz)+.2*rg)*W*max(1.,tg),k=D/(D+A*A*E),N=-C-k*(1.+k)*A*E;D=sqrt(D)*k;if(abs(A)<1e-6)A=A<0.?-1e-6:1e-6;g=B>0.?vec2(N/(D+B),(-B-D)/A):vec2((-B+D)/A,N/(B-D));
 if(A<0.){if(a+b*.5*(g.x+g.y)<0.)return false;}else if(b>0.)g.y=uz;else g.x=-uz;g=clamp(g,-uz,uz);return g.y>g.x;}
/* iki yüzey arasındaki katmanda alınan yol; her kesişim kendi yarıçapına göre söner */
float son(vec3 q,vec3 d,float s,float Rf){float r=length(q.xz+d.xz*s);return exp(-r/Rf)*(1.-smoothstep(.10,1.45,r/boy));}
float kat(vec3 q,vec3 d,vec2 a,bool v,vec2 b,float Rf){{vec2 o=vec2(.5*(a.x+a.y));/* iç yüzeye teğet geçen ışında sıçrama olmasın */b=v?mix(o,clamp(b,a.x,a.y),smoothstep(0.,.10*(a.y-a.x)+1e-5,b.y-b.x)):o;}/* ışın katmana paralelse yol sonsuza gider; yumuşak üst sınır */vec2 u=max(vec2(0.),vec2(b.x-a.x,a.y-b.y));u*=.3*boy/(u+.3*boy);return son(q,d,a.x,Rf)*u.x+son(q,d,a.y,Rf)*u.y;}
float optik(vec3 o,vec3 d,float n){d=normalize(d);float s=-dot(o.xz,d.xz)/max(1e-6,dot(d.xz,d.xz));vec3 q=o+d*s;float P=0.,uz=boy*8.,ey=length(q.xz),ry=min(1.5,ey/boy);if(ey>1.45*boy)return 0.;
 for(int i=0;i<${NS};i++){if(S[i].w<=.004||S[i].w*exp(-ey/Q[i].x)<.0015)continue;/* ışın eksene en çok ey kadar yaklaşır: katkı bundan büyük olamaz */vec2 a,b,c;float on=S[i].x+n*Q[i].w,W=max(Q[i].y*(.55+3.*ry),pik*3.),kal=max(Q[i].y*(1.+2.*ry),pik*4.5),g=Q[i].z;if(!yol(q,d,on,S[i].y,S[i].z,uz,W,a))continue;
  /* sıkışma keskin başlar, arkasındaki genleşme yayılarak söner */
  bool vb=yol(q,d,on-kal,S[i].y,S[i].z,uz,W*2.5,b),vc=vb&&yol(q,d,on-kal-g*.5,S[i].y,S[i].z,uz,g*.8,c);P+=S[i].w*max(.15,1.+n*Q[i].w/rg*1.5)*(kat(q,d,a,vb,b,Q[i].x)/kal+(vb?.55*kat(q,d,b,vc,c,Q[i].x)/g:0.));}
 return P;}
/* iki yandaki farkın küçüğü: kabuğun bittiği yerdeki tek piksellik sıçrama çizgi yapmasın */
float egm(float a,float b){return a*b<=0.?.5*(a+b):abs(a)<abs(b)?a:b;}
void main(){vec3 d=normalize(lp-lo);float s=-dot(lo.xz,d.xz)/max(1e-6,dot(d.xz,d.xz));vec3 q=lo+d*s;float uzk=max(.01,s);vec2 e=q.xz/max(length(q.xz),1e-5);
 float n=textureLod(g3,vec3(q.y/boy*.9+z*.35,length(q.xz)/boy*1.1-z*.8,.5+.2*e.x),0.).r-.5+.5*(textureLod(g3,vec3(q.y/boy*3.1+z*.9,length(q.xz)/boy*3.3-z*2.,.2),0.).r-.5);
 float h=px*uzk*1.1;pik=h;vec3 X=sagY*h/uzk,Y=ustY*h/uzk;float P=optik(lo,d,n);if(P<8e-4)discard;/* şok yok: altındaki görüntü olduğu gibi kalır */vec2 g=vec2(egm(optik(lo,d+X,n)-P,P-optik(lo,d-X,n)),egm(optik(lo,d+Y,n)-P,P-optik(lo,d-Y,n)))*rg/h*genel;
 float m=length(g);g*=.8/(1.+m*.5);vec2 dis=vec2(dot(vec3(e.x,0.,e.y),sagY),dot(vec3(e.x,0.,e.y),ustY));dis/=max(length(dis),1e-4);
 float uzak=length(q.xz),kenar=smoothstep(0.,rg*2.5,uzak),gov=mix(1.,smoothstep(rg*.9,rg*3.2,uzak),smoothstep(-rg*26.,-rg*3.,q.y)*(1.-smoothstep(S[0].x-rg*2.,S[0].x,q.y))),gor=.2+.8*gov;
 /* sıkışan havanın içinden geçen ışık kabuğun kenarında toplanır; önündeki ince koyu çizgi ışığın kırılıp gittiği yerdir */
 float kab=1.-exp(-max(P,0.)*genel*.42),ic=-dot(g,dis)*kenar,gun=.72+.28*dot(normalize(vec2(dot(uGunY,sagY),dot(uGunY,ustY))+1e-4),dis);
 float par=(kab*.20*gun+.62*max(-ic,0.)*gun)*gor,koy=.20*max(ic,0.)*gor;koy=koy/(1.+koy*1.4);
 vec2 uv=gl_FragCoord.xy/coz,kay=g*gov*coz.y*.021/coz;
 /* kırılma renge göre biraz değişir */
 vec3 c=vec3(texture2D(ekr,uv-kay*.94).r,texture2D(ekr,uv-kay).g,texture2D(ekr,uv-kay*1.06).b);c*=1.-koy;c=mix(c,vec3(.94,.975,1.),par/(1.+par*.9));gl_FragColor=vec4(clamp(c,0.,1.),1.);}`;

/* kırılma gereci tektir ve silinmez: roket değişince yeniden derlenip oynatmayı takmaz */
let _sok = null;
function sokGereci() {
  if (_sok) return _sok; const v = (x) => ({ value: x }), V4 = () => Array.from({ length: NS }, () => new T.Vector4(0, 1, 1, 0));
  return _sok = new T.ShaderMaterial({ vertexShader: SOK_V, fragmentShader: SOK_F, side: T.BackSide, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { ekr: v(null), g3: v(gur3()), coz: v(new T.Vector2()), S: v(V4()), Q: v(V4()), sagY: v(new T.Vector3()), ustY: v(new T.Vector3()), uGunY: v(new T.Vector3(0, 1, 0)), z: v(0), rg: v(1), boy: v(1), px: v(.001), genel: v(1) } });
}

export class Dalga {
  constructor(r) {
    this.r = r; this.kok = new T.Group(); const v = (x) => ({ value: x }); this.z = v(0);
    const gc = new T.CylinderGeometry(1, 1, 1, 24, 1).translate(0, -.5, 0), buhar = () => { const m = new T.Mesh(gc, new T.ShaderMaterial({ vertexShader: VS, fragmentShader: BUHAR_F, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor, uniforms: { g3: v(gur3()), z: this.z, guc: v(0), yerY: v(-1e5), asp: v(1), rb: v(.1), bas: v(0), gl: v(new T.Vector3()), uGunR: ORTAK.uGunR, uUfuk: ORTAK.uUfuk } })); m.frustumCulled = false; m.renderOrder = 9; this.kok.add(m); return m; };
    this.b1 = buhar(); this.b2 = buhar();
    /* kırılma ayrı bir sahnede, asıl sahnenin üstüne çizilir */
    this.ust = new T.Scene(); this.ust.matrixWorldAutoUpdate = false; const g = sokGereci(); this.U = g.uniforms; this.U.rg.value = r.r; this.U.boy.value = r.boy; this.sok = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 32, 1), g); this.sok.frustumCulled = false; this.sok.matrixAutoUpdate = false; this.ust.add(this.sok); this.acik = false;
  }
  /** mach, q roketin yönü, tepe burun ucunun kuyruktan yüksekliği, z saat, nem 0..1 */
  kur(mach, q, qi, tepe, z, nem) {
    const { r } = this, L = r.boy, M = mach, R = r.r; this.acik = M > .8; this.kok.visible = M > .85 && M < 1.25; this.kok.quaternion.copy(q); this.q = q; this.qi = qi; this.z.value = this.U.z.value = z; this.U.uGunY.value.copy(ORTAK.uGun.value).applyQuaternion(qi); if (!this.acik) return;
    const om = tepe - r.burun.L * .82, k0 = r.kanat.reduce((a, k) => k.n > 2 && k.x > a.x ? k : a, { x: 0 }), ky = tepe - Math.min(tepe, k0.x || L * .85);
    /* buhar yoğunluğu türbülansla sürekli değişir; koni ses hızına yaklaştıkça büyüyüp arkaya kayar */
    const sal = .80 + .16 * Math.sin(z * 9.1) * Math.sin(z * 5.3 + 1) + .08 * Math.sin(z * 31), g = yumusak(.89, .975, M) * (1 - yumusak(1.05, 1.17, M)) * nem * sal, ac = yumusak(.90, 1.06, M);
    [[this.b1, om + R * (2.4 - 1.8 * ac), R * (6 + 4 * ac), R * (10 + 6 * ac), .75, .13], [this.b2, ky + R * (2.6 - 1.4 * ac), R * (7 + 5 * ac), R * (11 + 6 * ac), 1, .57]].forEach(([m, y, Y, U, w, bs]) => { m.visible = g > .01; m.position.y = y; m.scale.set(Y, U, Y); const u = m.material.uniforms; u.guc.value = g * w; u.asp.value = U / Y; u.rb.value = R / Y; u.bas.value = bs; u.gl.value.copy(ORTAK.uGun.value).applyQuaternion(qi); });
    /* şoklar. M<1: omuzda ve kanatta gövdeye dik, dar; hız arttıkça yana büyür ve arkaya kayar. M>1: burun şoku önce kopuk ve küt, sonra burna yapışıp sin(açı)=1/M konisine kapanır */
    const sup = yumusak(.99, 1.06, M), tr = yumusak(.80, .97, M), Me = Math.max(1.006, M), tg = Math.min(9, 1 / Math.sqrt(Me * Me - 1)), kay = yumusak(.84, 1.02, M), ti = R * .10 * (1 - sup) * Math.sin(z * 17) * Math.sin(z * 11), S = this.U.S.value, Q = this.U.Q.value, dik = Math.min(4 + 3 * (1 - tr), tg * 1.02), yan = L * (.03 + .10 * tr * tr) * (1 - sup) + L * .40 * sup;
    const koy = (i, y, t, k, a, sr, kal, gen, dl) => { S[i].set(y, t, k * t, a); Q[i].set(sr, kal, gen, dl); };
    koy(0, tepe + R * 1.6 * Math.exp(-(Me - 1) * 10), tg, L * .022 + R * (.4 + 2.2 * Math.exp(-(Me - 1) * 7)), .75 * sup, L * .30, R * .62, L * .26, R * .75);
    koy(1, om - R * 1.2 * kay - (om - ky) * .30 * kay * (1 - sup) + ti, dik, R * 1.6, .46 * tr * (1 - sup), yan * .7, R * .55, L * .10, R * .7);
    koy(2, ky + R * .4 - R * 2 * kay * (1 - sup) - ti, dik, R * 1.5, .60 * tr, yan * (1 - .45 * sup), R * .55, L * .15, R * .7);
    koy(3, 0, 1, 1, 0, 1, 1, 1, 0);
    koy(4, -R * 1.6, dik, R * 2, .34 * sup, L * .16, R * .8, L * .16, R * .9);
    this.U.genel.value = .62 + .38 * yumusak(1, 1.5, M); const Y = L * 1.75; this.kutu = [Y, L * 3.1, tepe + R * 6 - L * 1.55];
  }
  /** asıl sahne çizildikten sonra çağrılır */
  ciz(w, k, H) {
    if (!this.acik || !this.derlendi || !this.kok.parent?.visible) return; const c = w.getDrawingBufferSize(this.U.coz.value); if (this.dok?.image.width !== c.x || this.dok?.image.height !== c.y) { this.dok?.dispose(); this.dok = new T.FramebufferTexture(c.x, c.y); this.dok.minFilter = this.dok.magFilter = T.LinearFilter; this.U.ekr.value = this.dok; }
    w.copyFramebufferToTexture(this.dok); const m = this.sok, [Y, U, o] = this.kutu; const yer = new T.Matrix4().makeTranslation(0, o, 0); m.matrixWorld.copy(this.kok.matrixWorld); /* kutu boyu tepe noktalarına işlenir, böylece gölgelendirici roket ölçüsünde çalışır */
    if (this.kY !== Y + U) { this.kY = Y + U; m.geometry.dispose(); m.geometry = new T.CylinderGeometry(Y, Y, U, 32, 1).applyMatrix4(yer); }
    const e = new T.Vector3(); k.matrixWorld.extractBasis(this.U.sagY.value, this.U.ustY.value, e); this.U.sagY.value.applyQuaternion(this.qi); this.U.ustY.value.applyQuaternion(this.qi); this.U.px.value = 2 * Math.tan(k.fov * Math.PI / 360) / (H * w.getPixelRatio());
    const a = w.autoClear; w.autoClear = false; w.render(this.ust, k); w.autoClear = a;
  }
  sil() { this.dok?.dispose(); this.U.ekr.value = null; this.sok.geometry.dispose(); }
}
