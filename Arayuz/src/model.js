/* Roket ve paraşüt modelleri. Burun yukarıda (+y), kuyruk y=0. */
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { burun } from './roketler.js';
import { ORTAK, HAVA, gur2, yumusak } from './gok.js';
import { Alev } from './alev.js';
import { Dalga } from './dalga.js';
import { gerecSil } from './isleme.js';

export const MOR = new T.Color('#B5126B'); const YUKARI = new T.Vector3(0, 1, 0), KARBON = '#33383D';
let _dokuma = null;
function dokuma() { /* karbon elyaf, 2x2 çapraz örgü */
  if (_dokuma) return _dokuma; const N = 64, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), h = N / 4; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const d = ((i + j) % 4) < 2, g = d ? x.createLinearGradient(i * h, 0, (i + 1) * h, 0) : x.createLinearGradient(0, j * h, 0, (j + 1) * h); const [a, b] = d ? ['#262A2E', '#5D656C'] : ['#1A1D20', '#3E454B']; g.addColorStop(0, a); g.addColorStop(.5, b); g.addColorStop(1, a); x.fillStyle = g; x.fillRect(i * h, j * h, h, h); } const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return _dokuma = t; }
/* uv'yi metreye çevirir: örgü ve boya dokusu her parçada aynı ölçekte olsun */
const metreUv = (g, a, b) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * a / .022, u.getY(i) * b / .022); return g; };
/* gerçek yansıma: yüzeyden seken ışın göğe giderse bulut kubbesini, yere giderse o noktadaki arazi fotoğrafını okur. Böylece ufuk çizgisi, bulutlar ve altındaki tarlalar boyada görünür */
/* eğim: h yükseklik alanının ekrandaki değişiminden yüzey normali */
const KABART = `vec3 kabart(vec3 n,vec3 p,float h){vec3 sx=dFdx(p),sy=dFdy(p),a=cross(sy,n),b=cross(n,sx);float dt=dot(sx,a);vec3 g=sign(dt)*(dFdx(h)*a+dFdy(h)*b);return normalize(abs(dt)*n-g);}
`;
const YANSI = KABART + `uniform float uIsl,uRg;varying vec3 vYr,vDp;varying vec2 vKy;
vec3 yansi(vec3 d,float ru){vec3 u=gokR(d);float ac;u=bulutla(u,d,ac);u+=uGunR*(6.*pow(max(0.,dot(d,uGun)),mix(900.,40.,min(1.,ru*2.))))*ac;float y=vDp.y;vec3 e=d;e.y=min(e.y,-.004);float t=max(y+.6,.4)/-e.y;vec2 k=vDp.xz+e.xz*t;vec3 g=textureLod(gW,1.-abs(mod(vec2(k.x-uMer.x,uMer.y-k.y)/uGen+.5,2.)-1.),max(0.,log2(t*(.015+ru*.6)/(uGen/2048.)))).rgb*(uGunR*.85+.22);g=pusla(g,vDp,vDp+e*t);u=dagR(vDp,d,u);return mix(g,u,smoothstep(-.006-ru*.3,.006+ru*.3,d.y));}
`;
const ORTAKM = { uIsl: { value: 0 }, uRg: { value: .05 } }; /* egzoz isi ve gövde yarıçapı */
const giydir = (s, parca) => { Object.assign(s.uniforms, ORTAK, ORTAKM); s.vertexShader = 'attribute vec2 ky;varying vec3 vYr,vDp;varying vec2 vKy;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvYr=position;vKy=ky;').replace('#include <project_vertex>', '#include <project_vertex>\nvDp=(modelMatrix*vec4(transformed,1.)).xyz;'); s.fragmentShader = HAVA + YANSI + s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n/* siluetin son yüzünde ara değer normali arkaya döner ve piksel kararır; izleyene çevrilir */{if(faceDirection<0.)normal=-normal;vec3 V=normalize(vViewPosition);float nv=dot(normal,V);if(nv<.04)normal=normalize(normal+V*(.04-nv));nonPerturbedNormal=normal;}'); for (const [a, b] of parca) s.fragmentShader = s.fragmentShader.replace(a, b); };
const mat = (c, ek = {}) => { const m = c === KARBON ? new T.MeshPhysicalMaterial({ map: dokuma(), roughness: .40, metalness: .15, clearcoat: 1, clearcoatRoughness: .05, side: T.DoubleSide }) : new T.MeshPhysicalMaterial({ color: c, roughness: .42, clearcoat: 1, clearcoatRoughness: .07, side: T.DoubleSide, ...ek });
  /* boyada hafif dalga ve toz: tek renk plastik gibi durmasın */
  m.onBeforeCompile = (s) => giydir(s, [
    ['#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
 float ac_=atan(vYr.x,vYr.z),tz=texture2D(gur,vec2(ac_*.35,vYr.y*1.1)).r,ince=texture2D(gur,vec2(ac_*uRg*4.,vYr.y*4.)).b;roughnessFactor*=.8+.45*tz;diffuseColor.rgb*=.955+.08*tz;
 /* motor isi: kuyrukta yukarı doğru incelen yalazlar, yanmayla birlikte artar */
 float isl=0.;if(vKy.x>.5&&uIsl>0.){float n=texture2D(gur,vec2(ac_*.9,vYr.y*.35/uRg*.12)).a;isl=uIsl*exp(-max(0.,vYr.y)/(uRg*(1.6+7.*n*n)))*(.55+.6*ince);isl=clamp(isl,0.,.85);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.028,.025,.022),isl);roughnessFactor=mix(roughnessFactor,.9,isl);}`],
    ['#include <normal_fragment_maps>', `#include <normal_fragment_maps>
 {/* elyaf sarımının çapraz izi ve boyanın portakal kabuğu dalgası; uzakta piksel altına inince söner */
  float px=length(fwidth(vYr)),yk=1.-smoothstep(.0006,.0035,px);if(yk>0.){float a=ac_*uRg,h=0.;if(vKy.y>.5){vec2 k=vec2(a+vYr.y,a-vYr.y)*380.;h=(abs(fract(k.x)-.5)+abs(fract(k.y)-.5))*.000022;}h+=(texture2D(gur,vec2(a,vYr.y)*7.).r-.5)*.0009;h-=smoothstep(.80,.92,texture2D(gur,vec2(a*46.,vYr.y*5.)).b)*.000035;h+=(texture2D(gur,vec2(a,vYr.y)*1.6+.3).a-.5)*.0011;normal=kabart(normal,-vViewPosition,h*yk*uKb);}}`],
    ['#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat*=1.-.9*isl;'],
    ['#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n clearcoatRadiance=yansi(inverseTransformDirection(reflect(-geometryViewDir,geometryClearcoatNormal),viewMatrix),.05+.10*tz);'],
  ]); m.customProgramCacheKey = () => 'boya' + !!m.map;
  return m; };
const metal = (c, r = .32, yer = false) => { const m = new T.MeshStandardMaterial({ color: c, roughness: r, metalness: 1, side: T.DoubleSide }); if (!yer) { m.onBeforeCompile = (s) => giydir(s, [['#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n radiance=yansi(inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix),material.roughness*.55);']]); m.customProgramCacheKey = () => 'metal'; } else { m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uKb: ORTAK.uKb, gur: ORTAK.gur }); s.vertexShader = 'varying vec3 vYr;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvYr=position;'); s.fragmentShader = KABART + 'uniform float uKb;uniform sampler2D gur;varying vec3 vYr;float bt=0.;\n' + s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n bt=texture2D(gur,vec2((vYr.x+vYr.z)*9.,vYr.y*.7)).b;float le=texture2D(gur,vec2(vYr.x+vYr.z*.7,vYr.y)*2.1).r;roughnessFactor=clamp(roughnessFactor*(.82+.16*bt+.26*le),.08,1.);diffuseColor.rgb*=.92+.12*le;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{float px=length(fwidth(vYr));normal=kabart(normal,-vViewPosition,((bt-.5)*.00012+(le-.5)*.0009)*uKb*(1.-smoothstep(.002,.012,px)));}'); }; m.customProgramCacheKey = () => 'ray'; } return m; };
const parlak = (c) => { const k = new T.Color(c); return k.r * .3 + k.g * .6 + k.b * .1; };

function yazi(ad, L, r, renk) { /* gövde boyunca roketin adı */
  const c = document.createElement('canvas'); c.width = 128; c.height = 1024; const x = c.getContext('2d'); x.translate(64, 512); x.rotate(-Math.PI / 2); x.font = '600 96px "Mona Sans",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; const w = x.measureText(ad).width; x.scale(Math.min(1, 960 / w), 1); x.fillStyle = parlak(renk) > .22 ? '#17212B' : '#EEF1F3'; x.fillText(ad, 0, 6);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const yay = Math.min(1.7, L / 8 / r); return [t, yay]; }

function parca(r, x0, x1, hm, mats) {
  const G = new T.Group(), S = 96, boya = (c) => hm ?? (mats[c] ??= mat(c)), alu = () => hm ?? (mats.alu ??= metal('#C4C9CD', .3)), koyu = () => hm ?? (mats.koyu ??= new T.MeshStandardMaterial({ color: '#15181B', roughness: .8, side: T.DoubleSide }));
  const ekle = (g, m) => { const n = new T.Mesh(g, m); G.add(n); return n; }, y = (x) => x1 - x, tur = 2 * Math.PI * r.r, kuyruk = x1 >= r.boy - 1e-4;
  if (x0 <= 0) { const p = [], N = 40, haack = r.burun.tip === 'haack', uc = haack ? .075 : 0; for (let i = N; i >= 0; i--) { const q = uc + (1 - uc) * i / N; p.push(new T.Vector2(Math.max(1e-5, r.r * burun(r.burun.tip, q)), y(r.burun.L * q))); } ekle(metreUv(new T.LatheGeometry(p, S), tur, r.burun.L), boya(r.burun.renk));
    if (uc) { const p2 = []; for (let i = 10; i >= 0; i--) { const q = uc * i / 10; p2.push(new T.Vector2(Math.max(1e-5, r.r * burun('haack', q)), y(r.burun.L * q))); } ekle(new T.LatheGeometry(p2, S), alu()); } }
  const enUzun = r.govde.reduce((a, g) => g.L > a.L ? g : a); const vida = [];
  for (const g of r.govde) { const a = Math.max(g.x, x0), b = Math.min(g.x + g.L, x1); if (b - a < 1e-4) continue; const m = ekle(metreUv(new T.CylinderGeometry(g.r1, g.r2, b - a, S, 1, true), tur, b - a), boya(g.renk)); m.position.y = y((a + b) / 2);
    if (a > x0 + 1e-3 && g.r1 === g.r2) { const h = ekle(new T.CylinderGeometry(g.r1 * 1.002, g.r1 * 1.002, r.r * .022, S, 1, true), koyu()); h.position.y = y(a); if (!hm) for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const q = new T.CylinderGeometry(r.r * .038, r.r * .038, r.r * .02, 10); q.rotateZ(Math.PI / 2); q.translate(r.r * 1.004, y(a) + s * r.r * .55, 0); q.rotateY(i * Math.PI / 2 + .35); vida.push(q); } }
    if (!hm && g === enUzun && b - a > g.L * .7 && g.L > r.r * 7) { const Ly = Math.min(g.L * .62, r.r * 13), [t, yay] = yazi(r.ad.replace(/ \(.*/, ''), Ly, r.r, g.renk); for (const s of [0, Math.PI]) { const d = ekle(new T.CylinderGeometry(r.r * 1.0035, r.r * 1.0035, Ly, 20, 1, true, .55 + s - yay / 2, yay), mats.yazi ??= new T.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: .4, polygonOffset: true, polygonOffsetFactor: -2 })); d.position.y = y(a + g.L * .46); d.userData.golgesiz = true; } } }
  if (vida.length) ekle(mergeGeometries(vida), alu());
  if (!hm) for (const x of [r.boy * .56, r.boy * .9]) if (x > x0 && x < x1) { const q = mergeGeometries([new T.CylinderGeometry(r.r * .10, r.r * .10, r.r * .05, 14).translate(0, r.r * .19, 0), new T.CylinderGeometry(r.r * .055, r.r * .055, r.r * .2, 10).translate(0, r.r * .1, 0)]), d = ekle(q, koyu()); d.rotation.z = Math.PI / 2; d.position.set(-r.r * .97, y(x), 0); } /* ray düğmeleri */
  for (const uc of [x0, x1]) if (uc > 0) { const son = r.govde.at(-1), rr = uc >= r.boy - 1e-4 ? son.r2 : r.r, d = ekle(new T.CircleGeometry(rr * .985, S), koyu()); d.rotation.x = uc === x1 ? Math.PI / 2 : -Math.PI / 2; d.position.y = y(uc) + (uc === x1 ? .002 : -.002); if (uc === x0) { const h = ekle(new T.CylinderGeometry(r.r * .955, r.r * .955, r.r * 1.5, S, 1, true), hm ?? (mats.bag ??= new T.MeshStandardMaterial({ color: '#B9A272', roughness: .75, side: T.DoubleSide }))); h.position.y = y(uc) + r.r * .7; h.name = 'bag'; } }
  if (kuyruk || x1 === r.kademe) { const rr = kuyruk ? r.govde.at(-1).r2 : r.r, a = rr * .84, h = ekle(new T.TorusGeometry(a, rr * .075, 10, 48), alu()); h.rotation.x = Math.PI / 2; h.position.y = -rr * .04; /* motor tutucu bilezik */
    const p = []; for (let i = 0; i <= 14; i++) { const u = i / 14, q = u < .3 ? .46 - .20 * Math.sin(u / .3 * Math.PI / 2) : .26 + .36 * Math.pow((u - .3) / .7, .62); p.push(new T.Vector2(rr * q, rr * (.25 - u * 1.15))); } const lm = hm ?? (mats.lule ??= new T.MeshStandardMaterial({ color: '#2B2A2A', roughness: .62, metalness: .35, emissive: '#FF4A12', emissiveIntensity: 0, side: T.DoubleSide })); ekle(new T.LatheGeometry(p, 40), lm); ekle(new T.CylinderGeometry(a, a, rr * .5, 40, 1, true), lm === hm ? hm : metal('#8F979D', .4)).position.y = rr * .2; }
  for (const k of r.kanat) { const bas = k.x, son = k.x + Math.max(...k.p.map((p) => p[0])); if (bas < x0 - .02 || bas >= x1 - .01 || (x1 < r.boy && son > x1 + .05)) continue;
    const kal = Math.max(.0032, r.r * .085), ch = k.p.at(-1)[0], s = new T.Shape(k.p.map(([x, h]) => new T.Vector2(h ? h + r.r : r.r * .93, -x))), bv = Math.min(.014, ch * .07), g = new T.ExtrudeGeometry(s, { depth: kal * .12, bevelEnabled: true, bevelThickness: kal * .44, bevelSize: bv, bevelOffset: -bv, bevelSegments: 2 }); g.translate(0, 0, -kal * .06); { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / .022, u.getY(i) / .022); }
    let q = null; if (!hm && k.n > 2) { const w = r.r * .16, f = new T.Shape([new T.Vector2(r.r * .97, -w), new T.Vector2(r.r * 1.03, -w * .45), new T.Vector2(r.r * 1.12, -kal * .5), new T.Vector2(r.r * 1.12, kal * .5), new T.Vector2(r.r * 1.03, w * .45), new T.Vector2(r.r * .97, w)]); q = new T.ExtrudeGeometry(f, { depth: ch * .94, bevelEnabled: false }); q.rotateX(Math.PI / 2); q.translate(0, -ch * .03, 0); } /* kök dolgusu */
    for (let i = 0; i < k.n; i++) { const a = i / k.n * Math.PI * 2 + (k.n === 2 ? 0 : Math.PI / 6); for (const w of [g, q]) if (w) { const m = ekle(w, boya(k.renk)); m.position.y = y(k.x); m.rotation.y = a; } } }
  /* aynı malzemeli parçalar tek çizimde birleşir */
  const B = new Map(), bag = G.children.filter((o) => o.name === 'bag'); for (const o of G.children) if (o.name !== 'bag') { const k = o.material; if (!B.has(k)) B.set(k, []); B.get(k).push(o); } G.clear(); bag.forEach((o) => G.add(o));
  for (const [m, l] of B) { const g = l.map((o) => { o.updateMatrix(); const h = o.geometry.clone().applyMatrix4(o.matrix); { const n = h.attributes.position.count, k = new Float32Array(n * 2), a = kuyruk ? 1 : 0, b = /Cylinder|Lathe/.test(o.geometry.type) ? 1 : 0; for (let i = 0; i < n; i++) { k[i * 2] = a; k[i * 2 + 1] = b; } h.setAttribute('ky', new T.BufferAttribute(k, 2)); } if (!h.index) h.setIndex(Array.from({ length: h.attributes.position.count }, (_, i) => i)); return h; }), n = new T.Mesh(mergeGeometries(g), m); n.userData.golgesiz = l[0].userData.golgesiz; l.forEach((o) => o.geometry.dispose()); G.add(n); }
  G.userData.boy = x1 - x0; if (!hm) for (const o of G.children) if (!o.userData.golgesiz) o.castShadow = o.receiveShadow = true; return G;
}
/* ayrılma yeri: gövde boruları arasında, ortaya en yakın birleşim */
function bolunme(r, a, b) { const J = r.govde.map((g) => g.x).filter((x) => x > a + .05 && x < b - .05); if (!J.length) return a <= 0 ? r.burun.L : (a + b) / 2; const o = a + (b - a) * .42; return J.reduce((p, q) => Math.abs(q - o) < Math.abs(p - o) ? q : p); }

/* kumaş: güneş arkadan vurunca içinden geçer, dikişler koyu, kenar hafif dalgalanır */
function kumas(ek, dilim, K) { const m = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .82, ...ek }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uGun: ORTAK.uGun, uGunR: ORTAK.uGunR, uKb: ORTAK.uKb, gur: ORTAK.gur, uZ: K.z, uBur: K.bur });
    s.vertexShader = 'uniform float uZ,uBur;varying vec2 vKv;varying vec3 vKn;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvKv=uv;vKn=normalize(mat3(modelMatrix)*normal);{float k=max(0.,.12-position.y);transformed.xz*=1.+k*.16*sin(uZ*7.+atan(position.x,position.z)*5.)+k*.10*sin(uZ*11.-atan(position.x,position.z)*7.);transformed+=uBur*vec3(sin(position.z*23.+position.x*9.),1.6*sin(position.x*19.)*cos(position.z*17.),cos(position.x*21.-position.z*8.))*vec3(.022,.07,.022);}');
    s.fragmentShader = KABART + 'uniform float uKb;uniform sampler2D gur;uniform vec3 uGun,uGunR;varying vec2 vKv;varying vec3 vKn;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{/* dikiş boyunca büzgü, kumaşta gerilme kırışıkları ve örgü. Yükseklik görüş uzaklığına oranlı: uzakta piksel altına inince söner */
 float f=vKv.x*${dilim.toFixed(1)},s=fract(f)-.5,ol=length(vViewPosition),px=max(length(fwidth(vKv*vec2(${dilim.toFixed(1)},6.))),1e-5),yk=1.-smoothstep(.03,.16,px);float bz=sin(vKv.y*95.+3.*sin(f*6.2832))*smoothstep(.30,.5,abs(s))*.5,kr=.42*sin(f*6.2832+2.2*sin(vKv.y*5.+floor(f)*1.7))*sin(vKv.y*3.1416)+.20*sin(f*15.7+4.*vKv.y+3.*sin(vKv.y*8.+f))+.09*sin(vKv.y*41.+f*6.+2.*sin(f*9.)),or=(texture2D(gur,vKv*vec2(${(dilim * 3).toFixed(1)},26.)).b-.5)*.12*(1.-smoothstep(.004,.02,px));
 normal=kabart(normal,-vViewPosition,(bz*.0030*yk+kr*.011*(1.-smoothstep(.2,.6,px))+or*.0016)*min(ol,40.)*.10*uKb);}`).replace('#include <color_fragment>', `#include <color_fragment>\nfloat dk=abs(fract(vKv.x*${dilim.toFixed(1)})-.5);diffuseColor.rgb*=1.-.30*smoothstep(.472,.49,dk);diffuseColor.rgb*=1.-.16*smoothstep(.93,.97,abs(fract(vKv.y*5.)*2.-1.));`).replace('#include <emissivemap_fragment>', 'vec3 kn=normalize(vKn)*(gl_FrontFacing?1.:-1.);totalEmissiveRadiance+=diffuseColor.rgb*uGunR*.62*max(0.,-dot(kn,uGun));'); }; m.customProgramCacheKey = () => 'kumas' + dilim; return m; }
function ipler(l, hayalet) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(l, 3)); return new T.LineSegments(g, new T.LineBasicMaterial({ color: hayalet ? MOR : '#E8E4D8', transparent: true, opacity: hayalet ? .5 : .95, toneMapped: !hayalet })); }
function kubbe(renkler, hm, K) {
  const G = new T.Group(), D = 16, p = [], M = 22; for (let i = 0; i <= M; i++) { const u = i / M, a = .085 + u * (Math.PI * .5 - .085) * 1.13; p.push(new T.Vector2(Math.sin(a) * .5, Math.cos(a) * .36)); }
  const g = new T.LatheGeometry(p, D * 8), P = g.attributes.position, U = g.attributes.uv, c = new Float32Array(P.count * 3), A = new T.Color(renkler[0]), B = new T.Color(renkler[1]);
  for (let i = 0; i < P.count; i++) { const f = U.getX(i) * D, u = U.getY(i), sis = Math.abs(Math.sin(f * Math.PI)), s = 1 + (.055 * sis - .02) * Math.pow(u, 1.4), d = Math.floor(f + 1e-4) % 2 ? A : B; P.setXYZ(i, P.getX(i) * s, P.getY(i) + .035 * sis * Math.pow(u, 5), P.getZ(i) * s); c.set([d.r, d.g, d.b], i * 3); }
  g.setAttribute('color', new T.BufferAttribute(c, 3)); g.computeVertexNormals(); const m = new T.Mesh(g, hm ?? kumas({ vertexColors: true }, D, K)); m.castShadow = !hm; G.add(m); const l = []; for (let i = 0; i < D; i++) { const a = i / D * Math.PI * 2; l.push(Math.sin(a) * .487, -.055, Math.cos(a) * .487, 0, -1.05, 0); } G.add(ipler(l, hm)); return G;
}
function kanatParasut(hm, K) { const G = new T.Group(), g = new T.BoxGeometry(1.5, .07, .55, 56, 1, 8), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), hv = .012 * Math.abs(Math.sin((x + .75) / 1.5 * 9 * Math.PI)); P.setY(i, (P.getY(i) + Math.sign(P.getY(i)) * hv) * (z < 0 ? 1 : 1 - z * 3) + .3 - .42 * x * x); } g.computeVertexNormals(); const m = new T.Mesh(g, hm ?? kumas({ color: '#C23A2E' }, 9, K)); m.castShadow = !hm; G.add(m); const l = []; for (let i = -4; i <= 4; i++) for (const z of [-.2, 0, .2]) { const x = i * .18; l.push(x, .27 - .42 * x * x, z, 0, -1.05, 0); } G.add(ipler(l, hm)); return G; }

export class Roket {
  constructor(r, hayalet) {
    this.r = r; this.kok = new T.Group(); this.mats = {}; this.K = { z: { value: 0 }, bur: { value: 0 } };
    const hm = this.hmat = hayalet ? new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { renk: { value: MOR }, op: { value: 1 } }, vertexShader: 'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}',
      fragmentShader: 'uniform vec3 renk;uniform float op;varying vec3 n,v;void main(){float f=1.-abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(mix(renk,vec3(1.,.72,.88),.25*(1.-f)),op*(.3+.62*f*f));\n#include <colorspace_fragment>\n}' }) : null;
    const a = r.kademe && r.kalan === 'alt' ? r.kademe : 0, b = r.kademe && r.kalan === 'ust' ? r.kademe : r.boy, m = bolunme(r, a, b); this.a = a; this.b = b; const P = (x, y) => parca(r, x, y, hm, this.mats);
    this.ust = P(a, m); this.alt = P(m, b); this.boyU = m - a; this.boyA = b - m; this.kok.add(this.ust, this.alt); this.taban = r.boy - b; if (hayalet) for (const g of [this.ust, this.alt]) g.getObjectByName('bag')?.removeFromParent();
    if (r.kademe) { this.diger = r.kalan === 'alt' ? P(0, a) : P(b, r.boy); this.kok.add(this.diger); }
    this.para = r.kanopi === 'parafoil' ? kanatParasut(hm, this.K) : kubbe(['#D9582B', '#F3F1EA'], hm, this.K); this.kok.add(this.para);
    this.ipM = new LineMaterial({ color: hayalet ? MOR : '#D8B64A', linewidth: hayalet ? 1.5 : 2.2, toneMapped: false }); this.ip = new Line2(new LineGeometry(), this.ipM); this.ip.frustumCulled = false; this.ipP = new Float32Array(51); this.kok.add(this.ip); this.ip.geometry.setPositions(this.ipP);
    if (!hayalet) { this.alev = new Alev(r.yakitTip); this.kok.add(this.alev.kok, this.alev.isik); this.dalga = new Dalga(r); this.kok.add(this.dalga.kok); } this.q = new T.Quaternion(); this.qi = new T.Quaternion();
  }
  ipCiz(a, b, c, sark) { const P = this.ipP, v = new T.Vector3(), w = [[a, b], [b, c]]; let q = 0; for (let s = 0; s < 2; s++) for (let i = s; i <= 8; i++) { const u = i / 8; v.lerpVectors(w[s][0], w[s][1], u); v.y -= sark * 4 * u * (1 - u); P[q++] = v.x; P[q++] = v.y; P[q++] = v.z; } const d = this.ip.geometry.attributes.instanceStart.data; for (let i = 0; i < 16; i++) d.array.set(P.subarray(i * 3, i * 3 + 6), i * 6); d.needsUpdate = true; }
  /** d: {yon, itki 0..1, itkiKademe, acilma 0..1, hiz, t, z, ayr (kademe ayrılmasından geçen s ya da -1), yerde, sonra (yanma bitiminden geçen s), yerY, px} */
  poz(d) {
    const r = this.r, L = r.boy, w = Math.sin(d.t * 1.7) * .06, w2 = Math.sin(d.t * 1.15 + 1) * .09, ac = d.acilma; this.K.z.value = d.t; this.K.bur.value = d.yerde ? 1 : 0;
    if (this.mats.lule) this.mats.lule.emissiveIntensity = d.itki > .01 ? 2.6 * d.itki : d.sonra >= 0 ? 2.2 * Math.exp(-d.sonra / 1.6) : 0;
    if (this.alev) { ORTAKM.uRg.value = r.r; ORTAKM.uIsl.value = .9 * yumusak(0, 1.6, d.yan); } this.q.setFromUnitVectors(YUKARI, d.yon);
    const M = (g, x, y, z, eg, q) => { g.position.set(x, y, z); g.quaternion.setFromEuler(eg); if (q > 0) g.quaternion.slerp(this.q, q); };
    if (d.yerde) { /* yerde yatan parçalar */
      const R = r.r; this.ust.position.set(L * .22, R, L * .3); this.ust.rotation.set(Math.PI / 2, 0, .7); this.alt.position.set(-L * .12, R + .02, -L * .3); this.alt.rotation.set(Math.PI / 2, 0, -.35); this.para.visible = true; const D = L * 1.1; this.para.scale.set(D, D * .22, D * .8); this.para.position.set(L * 1.15, D * .03, -L * .45); this.para.rotation.set(0, .4, 0); this.para.children[1].visible = false;
      this.ip.visible = true; const u = new T.Vector3(0, 0, 0).applyQuaternion(this.ust.quaternion).add(this.ust.position), al = new T.Vector3(0, this.boyA, 0).applyQuaternion(this.alt.quaternion).add(this.alt.position); u.y = al.y = R * .6; this.ipCiz(al, new T.Vector3(L * .7, .015, -L * .1), u, 0); if (this.diger) this.diger.visible = false; if (this.alev) { this.dalga.acik = this.dalga.kok.visible = false; this.alev.kok.visible = false; this.alev.isik.intensity = 0; } return 1.2 * L; }
    this.para.children[1].visible = true; let ust = L; if (this.dalga) { if (ac <= 0 && d.mach) this.dalga.kur(d.mach, this.q, this.qi.copy(this.q).invert(), r.kademe && d.ayr >= 0 ? this.boyA + this.boyU : L, d.z, d.nem); else this.dalga.acik = this.dalga.kok.visible = false; }
    if (ac <= 0) { /* tek parça */
      const t0 = this.taban, s0 = this.diger && d.ayr < 0; const o = r.kalan === 'ust' && !s0 ? 0 : t0; const yer = (g, y) => { g.position.set(0, y, 0).applyQuaternion(this.q); g.quaternion.copy(this.q); };
      yer(this.alt, o); yer(this.ust, o + this.boyA); this.para.visible = this.ip.visible = false;
      if (this.diger) { const a = d.ayr, g = this.diger; g.visible = a < 5; if (r.kalan === 'alt') { yer(g, L - this.a + (a > 0 ? a * a * 6 + a * 9 : 0)); } else { yer(g, a > 0 ? -(a * a * 5 + a * 7) - (r.boy - this.b) : 0); if (a > 0) g.rotateX(a * .9); } }
    } else {
      if (this.diger) this.diger.visible = false; const D = L * Math.min(1.05, Math.max(.26, 6.5 / Math.max(3, d.hiz))) * Math.min(1, ac * 1.4 + .05), var_ = d.hiz < 38, ip = L * .1, tepe = this.boyA + L * .22 + this.boyU;
      const q = 1 - yumusak(0, 1, ac);
      const kx = Math.sin(w) * L; M(this.alt, 0, 0, 0, new T.Euler(w * 1.2, d.t * .5, w2 * .8), q);
      /* üst parça ters asılı: burun aşağıda */
      const uy = tepe; M(this.ust, L * .17 * ac, uy, w2 * L * .3, new T.Euler(Math.PI + w2, d.t * .37, w), q * .6); if (q > 0) this.ust.position.lerp(new T.Vector3(0, this.boyA, 0).applyQuaternion(this.q), q);
      this.para.visible = var_; const hy = tepe + ip + D * 1.05; this.para.scale.setScalar(D); this.para.position.set(kx * .6, hy * (1 - q) + (this.boyA + D * .5) * q, 0); this.para.rotation.set(w * .7, d.t * .12, w2 * .5);
      this.ip.visible = true; const c = var_ ? this.para.position.y - D * 1.05 : tepe, at = new T.Vector3(0, this.boyA, 0).applyQuaternion(this.alt.quaternion), u = new T.Vector3(0, 0, 0).applyQuaternion(this.ust.quaternion).add(this.ust.position); this.ipCiz(at, new T.Vector3(var_ ? kx * .3 : L * .16, c, 0), u, L * .02); ust = var_ ? hy + D * .38 : tepe;
    }
    if (this.alev) { const k = d.itki, A = this.alev; A.kok.visible = k > .01 && ac <= 0; if (A.kok.visible) { const rr = (d.itkiKademe ? r.r : r.govde.at(-1).r2) * .62; A.kok.position.set(0, -rr * 1.42, 0).applyQuaternion(this.q); A.kok.quaternion.copy(this.q); A.kur(rr, L, k, d.z, this.qi.copy(this.q).invert(), d.yerY, d.px, d.yan); } else A.isik.intensity = 0; }
    return ust;
  }
  sil() { this.dalga?.sil(); this.kok.traverse((o) => { o.geometry?.dispose(); if (o.material) { if (o.material.map && o.material.map !== _dokuma) o.material.map.dispose(); gerecSil(o.material); } }); this.kok.removeFromParent(); }
}

/** Fırlatma rampası: oluklu alüminyum ray, üç ayak ve alev saptırıcı. yk: roketin yerden yüksekliği */
export class Rampa {
  constructor() { this.kok = new T.Group(); this.al = metal('#D3D7DA', .38, true); this.ce = metal('#6E767C', .55, true); this.is = new T.MeshStandardMaterial({ color: '#4A4644', roughness: .85, metalness: .5, side: T.DoubleSide }); }
  kur(r, yk) {
    this.kok.children.slice().forEach((c) => { c.geometry.dispose(); c.removeFromParent(); }); const L = r.boy, a = Math.max(.012, r.r * .34), H = yk + L * 1.22, x = -r.r * 1.2 - a, ekle = (g, m) => { const n = new T.Mesh(g, m); n.castShadow = n.receiveShadow = true; this.kok.add(n); return n; };
    const s = new T.Shape(), o = .22, d = .55, P = [[-1, -1], [-o, -1], [-o, -d], [o, -d], [o, -1], [1, -1], [1, -o], [d, -o], [d, o], [1, o], [1, 1], [o, 1], [o, d], [-o, d], [-o, 1], [-1, 1], [-1, o], [-d, o], [-d, -o], [-1, -o]].map(([p, q]) => new T.Vector2(p * a, q * a)); s.setFromPoints(P); const g = new T.ExtrudeGeometry(s, { depth: H, bevelEnabled: false }); g.rotateX(-Math.PI / 2); ekle(g, this.al).position.set(x, .03, 0);
    const cubuk = (p, q, k, m) => { const v = q.clone().sub(p), n = ekle(new T.CylinderGeometry(k, k, v.length(), 10), m); n.position.copy(p).addScaledVector(v, .5); n.quaternion.setFromUnitVectors(YUKARI, v.normalize()); return n; }, V = (a, b, c) => new T.Vector3(a, b, c), R = Math.max(L * .24, yk * 1.4);
    for (let i = 0; i < 3; i++) { const q = Math.PI + (i - 1) * 2.1, u = V(x + Math.cos(q) * R, .02, Math.sin(q) * R); cubuk(V(x, yk * .5, 0), u, a * .55, this.ce); cubuk(V(x, yk * .5 + L * .18, 0), u, a * .32, this.ce); const t = ekle(new T.CylinderGeometry(a * 1.7, a * 1.9, .02, 14), this.ce); t.position.set(u.x, .012, u.z); }
    const b = ekle(new T.BoxGeometry(a * 3.2, yk * .55, a * 3.2), this.ce); b.position.set(x, yk * .32, 0); const lv = ekle(new T.BoxGeometry(r.r * 6, r.r * .14, r.r * 6), this.is); lv.position.set(r.r * .9, yk * .34, 0); lv.rotation.z = -.42; }
}
