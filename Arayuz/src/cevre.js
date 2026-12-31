/* Uçuş yerinin çevresi: havada uçuşan toz, kuşlar ve seyirci kampı. Hepsi temsilidir, uçuş kaydından gelmez. */
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ORTAK, HAVA, sayac, yumusak } from './gok.js';

const kare = (m) => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const [k, v, n] of m) g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(v), n)); return g; };

/* Kameranın çevresinde havada duran toz taneleri. Dünyaya göre sabittirler: roket hızlanınca ışık çizgileri gibi geçerler ve hız hissedilir */
const TOZ_N = 900;
class Toz {
  constructor(sahne) {
    const rs = sayac(41), k = []; for (let i = 0; i < TOZ_N; i++) k.push(rs(), rs(), rs(), rs()); const g = kare([['ras', k, 4]]); g.instanceCount = TOZ_N; const v = (x) => ({ value: x });
    this.m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { ...ORTAK, t: v(0), B: v(26), kay: v(new T.Vector3()), guc: v(1), pik: v(.001), ruz: v(new T.Vector2()), kar: v(0) },
      vertexShader: HAVA + `attribute vec4 ras;uniform float t,B,guc,pik,kar;uniform vec3 kay;uniform vec2 ruz;varying vec2 q;varying float al,uz;varying vec3 renk;
void main(){vec3 c=cameraPosition,p=ras.xyz*B;p.xz+=ruz*t*.35;p.y-=t*(.05+.25*kar)*(.5+ras.w);p+=vec3(sin(t*.7+ras.x*40.),sin(t*.5+ras.y*40.),cos(t*.6+ras.z*40.))*.16;p=mod(p-c,B)-B*.5;
 float l=length(p);vec3 w=c+p;al=smoothstep(B*.5,B*.32,l)*smoothstep(B*.08,B*.20,l)*guc*.55;gl_Position=vec4(2.,2.,2.,1.);if(al<.004)return;
 vec4 a=viewMatrix*vec4(w,1.),b=viewMatrix*vec4(w-kay,1.);if(-a.z<B*.02||-b.z<B*.02)return;float r=B*(.00013+.00022*ras.w*ras.w*ras.w)*(1.+kar),rp=max(r,-a.z*pik*.75);vec2 d=b.xy/-b.z-a.xy/-a.z;d*=-a.z;float L=length(d);vec2 y=L>1e-6?d/L:vec2(1.,0.),n=vec2(-y.y,y.x);
 q=position.xy;uz=1.+.5*L/rp;a.xy+=y*(q.x*(rp+.5*L)+.5*L)+n*q.y*rp;gl_Position=projectionMatrix*a;al*=min(1.,r*r/(rp*rp)*6.)*mix(1.,1.6/uz,.8);
 float m=max(0.,dot(normalize(p),uGun));renk=uGunR*(.55+4.*pow(m,7.)+16.*pow(m,60.))+uUfuk*.35;}`,
      fragmentShader: `varying vec2 q;varying float al,uz;varying vec3 renk;void main(){vec2 k=vec2(max(0.,abs(q.x)*uz-(uz-1.)),q.y);float a=al*smoothstep(1.,.1,dot(k,k));if(a<.004)discard;gl_FragColor=vec4(renk*a,a*.7);}` })); this.m.frustumCulled = false; this.m.renderOrder = 8; sahne.add(this.m); this.onceki = null; this.kay = new T.Vector3(); this.B = 26;
  }
  ciz(k, uzak, kY, t, dt, pik) {
    const U = this.m.material.uniforms, c = k.position, is = Math.min(110, Math.max(14, uzak * 2.4)); if (is / this.B > 1.5 || is / this.B < .6) this.B = is;
    /* çizgi boyu: kameranın 1/50 saniyede aldığı yol */ if (this.onceki && dt > .001) { this.kay.lerp(_v.copy(c).sub(this.onceki).multiplyScalar(-.02 / dt), .5); const l = this.kay.length(), en = this.B * .07; if (l > en) this.kay.multiplyScalar(en / l); } else this.kay.set(0, 0, 0); this.onceki = (this.onceki ?? new T.Vector3()).copy(c);
    U.B.value = this.B; U.kay.value.copy(this.kay); U.t.value = t; U.pik.value = pik; U.guc.value = (.30 + .55 * (1 - yumusak(30, 400, kY))) * (1 - yumusak(70, 160, uzak)); this.m.visible = U.guc.value > .01;
  }
}
const _v = new T.Vector3();

/* Daire çizen kuşlar */
class Kuslar {
  constructor(sahne) {
    const p = [], w = [], u = (x, y, z, k) => { p.push(x, y, z); w.push(k); }; for (const s of [-1, 1]) { u(0, 0, .16, 0); u(0, 0, -.12, 0); u(s * .42, .02, .02, .55); u(0, 0, .16, 0); u(s * .42, .02, .14, .55); u(s * .42, .02, .02, .55); u(s * .42, .02, .14, .55); u(s * 1, 0, -.12, 1); u(s * .42, .02, .02, .55); } for (const [a, b] of [[-.05, .05]]) { u(a, .03, .1, 0); u(b, .03, .1, 0); u(0, .02, .42, 0); u(a, .03, .1, 0); u(0, 0, -.3, 0); u(b, .03, .1, 0); u(-.09, .01, -.45, 0); u(.09, .01, -.45, 0); u(0, .02, -.1, 0); }
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('kan', new T.Float32BufferAttribute(w, 1)); const rs = sayac(9), K = [], S = []; for (let i = 0; i < 22; i++) { K.push(rs(), rs(), rs(), rs()); S.push(i % 2); } g.setAttribute('ras', new T.InstancedBufferAttribute(new Float32Array(K), 4)); g.setAttribute('sur', new T.InstancedBufferAttribute(new Float32Array(S), 1)); this.g = g;
    this.m = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { ...ORTAK, t: { value: 0 }, M: { value: [new T.Vector4(), new T.Vector4()] } }, vertexShader: HAVA + `attribute float kan,sur;attribute vec4 ras;uniform float t;uniform vec4 M[2];varying vec3 w;varying float k;
void main(){vec4 m=sur<.5?M[0]:M[1];float R=m.w*(.75+.5*ras.x),h=t*(9.+2.*ras.y)/R*(sur<.5?1.:-1.)+ras.z*2.6;vec3 o=m.xyz+vec3(cos(h)*R,(ras.w-.5)*16.+sin(t*.4+ras.x*9.)*3.,sin(h)*R*.8);float f=t*(15.+4.*ras.y)+ras.x*9.,su=smoothstep(-.3,.5,sin(t*.5+ras.z*20.));
 vec3 p=position;float kc=sin(f)*.75*su+.18;p.y+=kan*kan*kc*.8;p.x*=1.-.25*abs(kc)*kan;p*=.62+.25*ras.w;vec2 y=vec2(-sin(h),cos(h)*.8)*(sur<.5?1.:-1.);y=normalize(y);vec3 q=vec3(p.x*y.y+p.z*y.x,p.y+p.x*.25,-p.x*y.x+p.z*y.y);w=o+q;k=kan;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
      fragmentShader: HAVA + `varying vec3 w;varying float k;void main(){vec3 c=vec3(.045,.042,.04)+vec3(.10,.09,.08)*k;gl_FragColor=vec4(pusla(c*(uUfuk+uGunR*.5),cameraPosition,w),1.);}` })); this.m.frustumCulled = false; sahne.add(this.m);
  }
  kur(rx, rz, by, rs, col) { const M = this.m.material.uniforms.M.value; for (let i = 0; i < 2; i++) { const a = by + (i ? .30 : -.24) + (rs() - .5) * .1, d = i ? 330 : 190; M[i].set(rx + Math.sin(a) * d, (i ? 75 : 42) + rs() * 14, rz + Math.cos(a) * d, i ? 46 : 26); } this.g.instanceCount = col ? 6 : 22; }
}

/* Seyirci kampı: gölgelikler, araçlar, insanlar, rüzgâr tulumu. Güvenlik uzaklığında, düz ve ağaçsız bir yere kurulur */
const renkli = (g, c) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); const k = new T.Color(c), a = new Float32Array(n.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set([k.r, k.g, k.b], i); n.setAttribute('color', new T.BufferAttribute(a, 3)); return n; };
const kutu = (w, h, d, x, y, z, c) => renkli(new T.BoxGeometry(w, h, d).translate(x, y + h / 2, z), c);
function golgelik(c) { const L = [], g = new T.ConeGeometry(2.25, .9, 4, 1, true); g.rotateY(Math.PI / 4); g.translate(0, 2.65, 0); L.push(renkli(g, c)); for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) L.push(kutu(.05, 2.2, .05, x, 0, z, '#C9CDD0')); L.push(kutu(1.8, .05, .7, 0, .72, .2, '#E4E1D8'), kutu(3.1, .22, .02, 0, 2.0, 1.55, c), kutu(3.1, .22, .02, 0, 2.0, -1.55, c), kutu(.02, .22, 3.1, 1.55, 2.0, 0, c), kutu(.02, .22, 3.1, -1.55, 2.0, 0, c)); return L; }
function arac(c, kasa) { const L = [kutu(1.8, .62, 4.4, 0, .38, 0, c), kutu(1.62, .60, kasa ? 1.7 : 2.4, 0, 1.0, kasa ? .5 : -.2, '#1B2229'), kutu(1.56, .06, kasa ? 1.6 : 2.2, 0, 1.6, kasa ? .5 : -.2, c), kutu(1.7, .12, .05, 0, .72, 2.21, '#E8ECEE'), kutu(1.7, .10, .05, 0, .74, -2.21, '#8E1E1A')]; for (const x of [-.82, .82]) for (const z of [-1.4, 1.4]) { const g = new T.CylinderGeometry(.35, .35, .22, 14); g.rotateZ(Math.PI / 2); g.translate(x, .35, z); L.push(renkli(g, '#15171A')); } return L; }
function insan(c, k) { const g = new T.CapsuleGeometry(.20, .50, 3, 8); g.translate(0, 1.12, 0); return [renkli(g, c), renkli(new T.SphereGeometry(.12, 8, 6).translate(0, 1.66, 0), '#B98A6A'), kutu(.13, .82, .15, -.1, 0, 0, k), kutu(.13, .82, .15, .1, 0, 0, k)]; }
class Kamp {
  constructor(sahne) { this.kok = new T.Group(); sahne.add(this.kok); this.mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); this.mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, ORTAK); s.vertexShader = 'varying vec3 vDun;\n' + s.vertexShader.replace('#include <project_vertex>', 'vDun=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>'); s.fragmentShader = HAVA + 'varying vec3 vDun;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight=pusla(outgoingLight,cameraPosition,vDun);\n#include <opaque_fragment>'); }; this.gol = new T.MeshBasicMaterial({ color: '#0A0C12', transparent: true, opacity: .42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40 }); }
  kur(ar, rx, rz, by, rs) {
    for (const c of this.kok.children.slice()) { c.geometry.dispose(); c.removeFromParent(); }
    /* en düz ve boş yer: aday noktalar kameranın ilk baktığı yönde aranır */
    let iyi = null; for (let i = 0; i < 60; i++) { const a = by + (rs() - .5) * .62, d = 125 + rs() * 75, x = rx + Math.sin(a) * d, z = rz + Math.cos(a) * d, y0 = ar.yuk(x, z); if (y0 < ar.U.uSu.value + 1.2) continue; let eg = 0; for (const [p, q] of [[16, 0], [-16, 0], [0, 16], [0, -16]]) eg = Math.max(eg, Math.abs(ar.yuk(x + p, z + q) - y0)); let ag = 0; const S = ar.bS; if (S) for (let k = 0; k < ar.bN; k++) if (Math.hypot(S[k * 4] - x, S[k * 4 + 2] - z) < 21 && S[k * 4 + 3] > 1.6) ag++; const p = eg + ag * 1.5 + Math.abs(y0) * .05; if (!iyi || p < iyi[0]) iyi = [p, x, z]; } if (!iyi || iyi[0] > 7) return; const [, X, Z] = iyi;
    const yon = Math.atan2(rx - X, rz - Z), L = [], G = [], c = Math.cos(yon), s = Math.sin(yon), gun = ORTAK.uGun.value, gx = -gun.x / gun.y, gz = -gun.z / gun.y;
    const koy = (parca, x, z, don, w, d, h) => { const wx = X + x * c + z * s, wz = Z - x * s + z * c, y = ar.yuk(wx, wz) - .04, m = new T.Matrix4().makeRotationY(yon + don).setPosition(wx, y, wz); for (const p of parca) L.push(p.applyMatrix4(m));
      /* yere düşen gölge: tabanın ve güneş yönünde kaymış tepenin dış çerçevesi */ if (w) { const P = [], co = Math.cos(yon + don), si = Math.sin(yon + don); for (const [a, b] of [[-w, -d], [w, -d], [w, d], [-w, d]]) { const px = a * co + b * si, pz = -a * si + b * co; P.push([px, pz], [px + gx * h, pz + gz * h]); } P.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const ca = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), ya = (l) => { const h = []; for (const p of l) { while (h.length > 1 && ca(h.at(-2), h.at(-1), p) <= 0) h.pop(); h.push(p); } h.pop(); return h; }, H = [...ya(P), ...ya(P.slice().reverse())]; const q = H.map(([a, b]) => [wx + a, ar.yuk(wx + a, wz + b) + .05, wz + b]); for (let i = 1; i < q.length - 1; i++) G.push(...q[0], ...q[i + 1], ...q[i]); } };
    const R = ['#B5532F', '#E2DFD6', '#3C638C', '#E2DFD6', '#A88B42'], A = ['#D8DCDF', '#7E1F1C', '#27405A', '#3E4347', '#B9BDC0', '#5B6B4A'], I = ['#C7432F', '#2C6E9B', '#E7E3D6', '#3B7F56', '#E0A32E', '#4A4F57', '#8D4A86'];
    for (let i = 0; i < 5; i++) koy(golgelik(R[i]), (i - 2) * 5.4 + (rs() - .5), (rs() - .5) * 1.6, (rs() - .5) * .16, 1.55, 1.55, 2.5); for (let i = 0; i < 7; i++) koy(arac(A[i % 6], i % 3 === 1), (i - 3) * 3.7 + (rs() - .5) * .6, -11 - rs() * 1.5, (rs() - .5) * .14 + (rs() < .5 ? Math.PI : 0), .9, 2.2, 1.5); for (let i = 0; i < 18; i++) koy(insan(I[i % 7], i % 2 ? '#2A3140' : '#4C4438'), (rs() - .5) * 28, 3 + rs() * 7, rs() * 6.28, .22, .2, 1.6);
    { const w = ar.ruz ?? [1, 0], a = Math.atan2(w[0], -w[1]), t = new T.CylinderGeometry(.11, .24, 1.7, 10, 4, true); t.rotateX(-Math.PI / 2 + .35); t.translate(0, 5.7, .85); t.rotateY(a - yon); koy([kutu(.07, 6, .07, 0, 0, 0, '#D0D4D6'), renkli(t, '#E2531F')], 17, 4, 0, .05, .05, 6); }
    const m = new T.Mesh(mergeGeometries(L.map((g) => { g.deleteAttribute('uv'); return g; })), this.mat); m.frustumCulled = false; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(G, 3)); const n = new T.Mesh(g, this.gol); n.renderOrder = -10; n.frustumCulled = false; this.kok.add(m, n); this.yer = [X, Z];
  }
}

export class Cevre {
  constructor(sahne) { this.toz = new Toz(sahne); this.kus = new Kuslar(sahne); this.kamp = new Kamp(sahne); }
  /** bak: kameranın ilk baktığı yön (radyan), col: çöl mü, kar: yerde kar var mı */
  kur(ar, u, bak, col, kar) { const rs = sayac(100 + u.i), rx = u.rampa[0], rz = -u.rampa[1]; ar.ruz = u.w; this.duz = !!ar.p.duz; /* düz zeminde kamp ve kuş yok */ if (!this.duz) { this.kamp.kur(ar, rx, rz, bak, rs); this.kus.kur(rx, rz, bak, rs, col); } this.rx = rx; this.rz = rz; const U = this.toz.m.material.uniforms; U.ruz.value.set(u.w ? u.w[0] : 1.2, u.w ? -u.w[1] : .6); U.kar.value = kar ? 1 : 0; }
  ciz(k, uzak, kY, t, dt, pik) { this.toz.ciz(k, uzak, kY, t, dt, pik); const d = Math.hypot(k.position.x - this.rx, k.position.y, k.position.z - this.rz); this.kus.m.visible = !this.duz && d < 1300; this.kus.m.material.uniforms.t.value = t; this.kamp.kok.visible = !this.duz && d < 2600; }
}
