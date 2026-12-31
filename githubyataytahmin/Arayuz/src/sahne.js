/* 3D görünüş. Eksenler: x doğu, y yukarı, z güney (metre). */
import * as T from 'three';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { konum } from './motor.js';
import { ORTAK, Gok, gunesYonu, gur2, havaOku, v3, yumusak } from './gok.js';
import { Arazi, araziYukle, duzArazi, YERLER, KAR } from './arazi.js';
import { YAKIT } from './alev.js';
import { Iz } from './iz.js';
import { Cevre } from './cevre.js';
import { Isleme, Temas, ARKA, UZAK, ROKET, onDerle, derlet } from './isleme.js';
import { RoketKat } from './roketkat.js';
import { Hacim } from './hacim.js';
import { Roket, Rampa, MOR } from './model.js';

const LACI = new T.Color('#17324D');
/* Otomatik kalitenin basamakları. co: ekran çözünürlüğünün katı, ef: köşe gölgesi ve hacimli ışık, ar: arazi katmanının boyu, go: gölge haritası.
   Önce efektler, sonra arazi katmanı kısılır. Hiçbir basamak ekranın kendi çözünürlüğünün altına inmez: roketin netliği sabittir */
const BASAMAK = [{ co: 1.25, ef: true, ar: 1, go: 2048 }, { co: 1, ef: true, ar: 1, go: 1536 }, { co: 1, ef: false, ar: 1, go: 1024 }, { co: 1, ef: false, ar: .75, go: 1024 }, { co: 1, ef: false, ar: .6, go: 1024 }, { co: 1, ef: false, ar: .45, go: 1024 }];
/* ekran kartının bir karede gerçekten harcadığı süre (ms). Tarayıcı desteklemiyorsa null kalır */
class KartSaati {
  constructor(gl) { this.gl = gl; this.x = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.sifirla(); this.q = null; this.acik = false; }
  basla() { if (!this.x || this.q) return; this.q = this.gl.createQuery(); this.gl.beginQuery(this.x.TIME_ELAPSED_EXT, this.q); this.acik = true; }
  bitir() { if (this.acik) { this.gl.endQuery(this.x.TIME_ELAPSED_EXT); this.acik = false; return; } if (!this.q) return; const g = this.gl; if (!g.getQueryParameter(this.q, g.QUERY_RESULT_AVAILABLE)) return; if (!g.getParameter(this.x.GPU_DISJOINT_EXT)) { const t = g.getQueryParameter(this.q, g.QUERY_RESULT) / 1e6; this.o = this.o == null ? t : this.o + (Math.min(t, this.o * 3) - this.o) * .15; this.son[this.n++ % 12] = t; } g.deleteQuery(this.q); this.q = null; }
  sifirla() { this.o = null; this.n = 0; this.son = []; }
  /* kendi maliyetimiz: başka programlar araya girince ölçüm şişer, en küçük ölçüm şişmemiş olandır */
  get en() { return this.n > 5 ? Math.min(...this.son) : null; }
}

export class Sahne {
  constructor(tuval, degisti) {
    this.c = tuval; this.w = new T.WebGLRenderer({ canvas: tuval, antialias: false, powerPreference: 'high-performance' }); this.saat = new KartSaati(this.w.getContext()); this.pr = Math.min(2, devicePixelRatio || 1); this.w.setPixelRatio(this.pr); this.kareO = 16; this.s = new T.Scene(); this.k = new T.PerspectiveCamera(38, 1, .1, 60000); this.k.layers.enable(ARKA); this.k.layers.enable(UZAK); this.degisti = degisti; this.mod = 'oto'; this.kenar = { sag: 0, alt: 0, ust: 0 };
    this.az = .75; this.el = .1; this.yak = 1; this.hedef = new T.Vector3(); this.uzak = 10; this.olcek = 1; this.ilk = true;
    this.w.toneMapping = T.NeutralToneMapping; this.w.toneMappingExposure = 1; this.w.shadowMap.enabled = true; this.w.shadowMap.autoUpdate = false; this.w.shadowMap.type = T.PCFSoftShadowMap;
    this.isl = new Isleme(this.w); this.gok = new Gok(this.s, this.w); this.iz = new Iz(this.s, this.w); this.arazi = new Arazi(this.s, Math.min(4, this.w.capabilities.getMaxAnisotropy()), this.w); if (this.isl.hdr) { this.temas = new Temas(this.isl, this.s); this.isl.hacim = new Hacim(this.w); this.isl.hacimAcik = true; this.isl.roket = new RoketKat(this.w); this.s.add(this.isl.zemin, this.isl.roket.yer); } this.kal = 'oto'; { const I = this.isl; this.on = onDerle(this.w, [[this.gok.bMat, this.gok.bul], ...I.gerecler(), ...(this.temas ? [[this.temas.hes, this.temas.a], [this.temas.bul, this.temas.b], ...I.hacim.gerecler()] : [])]).catch(() => {}); } this.cevre = new Cevre(this.s); this.rampa = new Rampa(); this.s.add(this.rampa.kok); this.isaretKur();
    this.kutu = tuval.getBoundingClientRect(); new ResizeObserver(() => { this.kutu = tuval.getBoundingClientRect(); degisti('ciz'); }).observe(tuval); this.kalite('oto');
    const P = new Map(); let ara = 0; tuval.addEventListener('pointerdown', (e) => { tuval.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); });
    tuval.addEventListener('pointermove', (e) => { const p = P.get(e.pointerId); if (!p) return; const y = [e.clientX, e.clientY]; if (P.size === 1) { this.az -= (y[0] - p[0]) * .006; this.el = Math.min(1.5, Math.max(-.25, this.el + (y[1] - p[1]) * .005)); this.elle = true; } P.set(e.pointerId, y); if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (ara) this.yak = Math.min(8, Math.max(.2, this.yak * ara / d)); ara = d; } this.degisti('ciz'); });
    const bit = (e) => { P.delete(e.pointerId); ara = 0; }; tuval.addEventListener('pointerup', bit); tuval.addEventListener('pointercancel', bit); tuval.addEventListener('wheel', (e) => { e.preventDefault(); this.yak = Math.min(8, Math.max(.2, this.yak * Math.exp(e.deltaY * .0012))); this.degisti('ciz'); }, { passive: false });
  }
  /** Görüntü ayarı. ad: parlama, temas, hacim, pus, sacilma, kabart. v: 1 önerilen değer, 0 kapalı */
  ayarla(ad, v) {
    (this.ayar ??= {})[ad] = v; const I = this.isl; if (ad === 'pus') ORTAK.uPus.value = (this.pus0 ?? 1 / 22000) * v; if (ad === 'kabart') ORTAK.uKb.value = v; if (I.hdr) { if (ad === 'parlama') I.bitir.uniforms.guc.value = .10 * v; if (ad === 'temas') this.temas.guc = v; if (ad === 'hacim') { I.hacim.guc = v; I.bitir.uniforms.hg.value = v; I.hacimAcik = v > .01 && this.efekt; } if (ad === 'sacilma') I.kenar.uniforms.sac.value = .0042 * v; }
    this.degisti('ciz');
  }
  isaretKur() {
    const yer = (g, renk, op, sira) => { const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: renk, transparent: true, opacity: op, toneMapped: false, side: T.DoubleSide })); m.renderOrder = sira; this.s.add(m); return m; };
    this.cizgiler = []; const cizgi = (renk, en, seg, ek = {}) => { const g = seg ? new LineSegmentsGeometry() : new LineGeometry(), m = new LineMaterial({ color: renk, linewidth: en, transparent: true, toneMapped: false, ...ek }), l = seg ? new LineSegments2(g, m) : new Line2(g, m); l.frustumCulled = false; this.s.add(l); this.cizgiler.push(l); return l; };
    /* arama alanının perdesi */
    this.perde = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 96, 1, true).translate(0, .5, 0), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { r: { value: MOR } }, vertexShader: 'varying float y;void main(){y=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 r;varying float y;void main(){gl_FragColor=vec4(r,.24*pow(max(0.,1.-y),1.6));\n#include <colorspace_fragment>\n}' })); this.s.add(this.perde);
    this.sonN = yer(new T.ConeGeometry(.5, 1, 3), '#C97800', 1, 3); this.yerN = yer(new T.OctahedronGeometry(.55), '#1F7A5C', 1, 3);
    this.yolCiz = cizgi(LACI, 3, false); this.yolKal = cizgi('#5F7C90', 1.5, false, { opacity: .45 }); this.tahCiz = cizgi(MOR, 3.5, true); this.dik = cizgi(LACI, 1.5, true, { dashed: true, dashSize: 1, gapSize: 1, opacity: .75 }); this.dikH = cizgi(MOR, 1.5, true, { dashed: true, dashSize: 1, gapSize: 1, opacity: .85 }); this.ara = cizgi('#17324D', 1.5, true, { dashed: true, dashSize: 1, gapSize: 1, opacity: .7, depthTest: false });
    const D = 7000; this.tahV = new Float32Array(D * 6); this.tahCiz.geometry.setPositions(this.tahV); this.tahB = this.tahCiz.geometry.attributes.instanceStart.data; this.tahCiz.geometry.instanceCount = 0;
  }
  /** Görüntüdeki yükseklik: tırmanışta rampadan ayrılırken, inişte araziye değerken kaymasız geçer */
  yer(t, e, n, h) { const { u, Y } = this, z = this.arazi.yuk(e, -n); let y = h; if (t < u.ta) y = h + this.yk * Math.max(0, 1 - Math.max(0, h) / (6 * this.r.boy)); else if (Y.indi) y = h + this.inF * (1 - yumusak(20, 260, h)); return Math.max(z, y); }
  yukle(u, Y, r) {
    this.u = u; this.Y = Y; this.r = r; /* eski roketin gereçleri yenisi derlenene kadar durur: ortak gölgelendiriciler silinip yeniden derlenmez */ for (const x of [this.gercek, this.hayalet]) if (x) { x.kok.removeFromParent(); (this.eski ??= []).push(x); } this.hazir = false; this.gercek = new Roket(r, false); this.hayalet = new Roket(r, true); this.gercek.alev.isik.layers.enable(ARKA); this.gercek.alev.isik.layers.enable(ROKET); this.isl.roket?.al(this.gercek); this.s.add(this.gercek.kok, this.hayalet.kok); this.yk = Math.max(.3, r.boy * .15);
    this.nem = YERLER[u.yer].yuzey < 2 ? .6 : 1; this.rampa.kok.position.set(u.rampa[0], 0, -u.rampa[1]); this.rampa.kur(r, this.yk); this.ilk = true; this.yak = 1; this.el = .1; this.elle = false; const g = gunesYonu(YERLER[u.yer].enlem, u.ad); /* güneş kameranın yan arkasından gelsin */ this.az = Math.atan2(g.yon.x, g.yon.z) + .95; const D = YAKIT[r.yakitTip] ?? YAKIT.beyaz; this.D = D;
    const kt = Y.hs.reduce((q, x, i) => { q[0] = Math.max(q[0], x); q[1] = Math.min(q[1], Y.es[i]); q[2] = Math.max(q[2], Y.es[i]); q[3] = Math.min(q[3], Y.ns[i]); q[4] = Math.max(q[4], Y.ns[i]); return q; }, [0, 1e9, -1e9, 1e9, -1e9]); this.sinir = kt;
    if (this.arYer !== u.yer) this.arazi.temizle(); this.inF = 0; this.yolKur(); const im = this.im = {}; this.arHazir = Promise.all([araziYukle(u.yer, this.arazi.an).catch((e) => { console.warn('Arazi açılamadı, düz zemin kullanılıyor:', e.message); return duzArazi(u.yer, !!KAR[u.i]); }), this.on]).then(([p]) => { if (this.im !== im) return; const c = p.j.renk, K = new T.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, T.SRGBColorSpace); if (KAR[u.i]) K.lerp(new T.Color(.72, .76, .82), .75); const hv = havaOku(u.i, YERLER[u.yer].yuzey < 2); /* nem arttıkça havadaki tanecikler şişer, görüş kısalır */ this.pus0 = Math.pow(.5 / (1 - Math.min(.9, hv[3])), .5) / (YERLER[u.yer].gorus ?? 23000); ORTAK.uPus.value = this.pus0 * (this.ayar?.pus ?? 1); this.isl.hacim?.gun(hv[3], !!KAR[u.i]); this.gok.kur(g.yon, K, !!KAR[u.i], u.i, hv); this.arazi.kur(p, u, r.boy); this.cevre.kur(this.arazi, u, Math.atan2(g.yon.x, g.yon.z) + .95 + Math.PI, YERLER[u.yer].yuzey < 2, !!KAR[u.i]); this.arYer = u.yer; const N = Y.N - 1; this.inF = Y.indi ? this.arazi.yuk(Y.es[N], -Y.ns[N]) - Y.hs[N] : 0; this.yolKur(); this.degisti('arazi'); return this.derle(im); }).catch((e) => { console.error(e); this.gok.kur(g.yon, new T.Color(.35, .3, .2), false); return this.derle(im); });
  }
  /* gölgelendiriciler uçuş açılırken arka planda derlenir; oynatma sırasında ilk kez görünen parça sayfayı dondurmaz */
  async derle(im) { this.w.setRenderTarget(this.isl.ana ?? null); const a = derlet(this.w, this.s, this.k); this.w.setRenderTarget(null); const dl = this.gercek.dalga, d = derlet(this.w, dl.ust, this.k); await a; if (this.im !== im) return; await this.isit(im); if (this.im !== im) return; for (const x of this.eski ?? []) x.sil(); this.eski = []; this.hazir = true; this.degisti('ciz'); /* şok dalgasının derlenmesi görüntüyü bekletmez */ await d; if (this.im === im) { this.sokIsit(dl); dl.derlendi = true; this.degisti('ciz'); } }
  /* ekran kartı bir gölgelendiriciyi ilk kullanımda bitirir. Gizli parçalar (paraşüt, buhar, hayalet) burada teker teker görünmeden çizilir */
  async isit(im) {
    const w = this.w, gor = this.isinan ??= new Set(), L = [], KT = 5; const pr = (m) => w.properties.get(m).currentProgram; this.s.traverse((o) => { if (o.material && !o.isLight) { const p = pr(o.material); if (p && !gor.has(p)) { gor.add(p); L.push(o); } } });
    for (const o of L) { const g = [], mk = this.k.layers.mask; this.s.traverse((x) => { g.push([x, x.visible, x.frustumCulled]); x.visible = true; x.frustumCulled = false; if (x.isLight) x.layers.enable(KT); }); o.layers.enable(KT); this.k.layers.set(KT); const e = w.getRenderTarget(); w.setRenderTarget(this.isl.ana ?? null); w.render(this.s, this.k); w.setRenderTarget(e); this.k.layers.mask = mk; o.layers.disable(KT); for (const [x, v, f] of g) { x.visible = v; x.frustumCulled = f; } await new Promise((r) => setTimeout(r)); if (this.im !== im) return; }
}
  sokIsit(u) { if (this.sokIs) return; const w = this.w; this.sokIs = true; const a = w.autoClear; w.autoClear = false; w.setScissorTest(true); w.setScissor(0, 0, 1, 1); w.render(u.ust, this.k); w.setScissorTest(false); w.autoClear = a;
  }
  yolKur() {
    const { u, Y } = this, p = [], d = 2; this.yolAd = d; for (let i = 0; i < Y.N; i += d) p.push(Y.es[i], this.yer(Y.T[i], Y.es[i], Y.ns[i], Y.hs[i]) + .05, -Y.ns[i]); for (const l of [this.yolCiz, this.yolKal]) { l.geometry.dispose(); l.geometry = new LineGeometry(); l.geometry.setPositions(p); } this.yolN = p.length / 3 - 1;
    this.iz.kur(u, Y, this.r, this.D, (t, e, n, h) => this.yer(t, e, n, h), (x, z) => this.arazi.yuk(x, z));
  }
  sonYan(t) { const x = t - this.u.tl; let o = -1; for (const [, b] of this.u.yanlar) if (x >= b) o = x - b; return o; }
  itki(t) { const u = this.u, x = t - u.tl; for (let i = 0; i < u.yanlar.length; i++) { const [a, b] = u.yanlar[i]; if (x >= a && x < b + .35) return [Math.min(1, (x - a) * 9 + .15) * (x < b ? 1 - .25 * (x - a) / (b - a) : .75 * (1 - (x - b) / .35)), i]; } return [0, 0]; }
  /** Görüntü kalitesi: oto (ekran kartının süresine göre basamak seçer), yuksek, denge, hizli */
  kalite(k) {
    this.kal = k; this.bs = 1; this.bekle = 240; this.kareO = 16; this.kareN = 0; const d = devicePixelRatio || 1;
    this.kur(k === 'yuksek' ? { co: Math.max(1, 1.5 / d), ef: true, ar: 1, go: 4096, ms: 4 } : k === 'hizli' ? { co: 1, ef: false, ar: .6, go: 1024 } : BASAMAK[1]); this.degisti('ciz');
  }
  /* bir kalite basamağını uygular */
  kur(b) {
    const I = this.isl, g = this.gok.gunes.shadow, d = devicePixelRatio || 1; this.pr = Math.min(2, Math.max(Math.min(1, d), d * b.co)); I.olc = b.ar; if (this.temas) this.temas.acik = b.ef; this.efekt = b.ef; I.hacimAcik = b.ef && (this.ayar?.hacim ?? 1) > .01;
    if (g.mapSize.x !== b.go) { g.mapSize.set(b.go, b.go); g.map?.dispose(); g.map = null; } this.golgeA = null; if (I.hdr) { I.keskin = b.ar < 1 ? .13 : .17; const n = b.ms ?? 0; if (I.ana.samples !== n) { I.ana.samples = n; I.ana.dispose(); } } this.w.setPixelRatio(this.pr); this.W = 0; this.saat.sifirla();
  }
  /* oynatma sırasında: kareler gecikiyorsa bir basamak iner, boş zaman varsa bir basamak çıkar. Çıkış tutmazsa bir sonraki deneme gecikir.
     Yavaşlık başka bir programdansa netliği düşürmek işe yaramaz: önce efektler, yalnız kendi maliyetimiz yüksekse arazi katmanı küçülür */
  uyarla(dt) {
    if (this.kal !== 'oto' || dt <= 0 || dt > .09) return; this.kareO += (dt * 1000 - this.kareO) * .06; if (++this.kareN < 40) return; const s = this.saat, o = s.en, yavas = o == null ? this.kareO > 21 : this.kareO > 19 && (this.bs < 1 || o > (this.bs < 2 ? 6 : 9)), son = BASAMAK.length - 1;
    if (yavas && this.bs < son) { if (this.cikti && this.kareN < 600) this.bekle = Math.min(3600, this.bekle * 2.5); this.cikti = false; this.bs += o > 22 ? 2 : 1; this.bs = Math.min(son, this.bs); }
    else if (this.bs > 0 && this.kareN > this.bekle && this.kareO < 17.6 && o != null && o < (this.bs === 1 ? 8 : 9.5)) { this.bs--; this.cikti = true; }
    else if (this.bs > 1 && this.kareN > this.bekle * 2 && this.kareO < 17.2 && o == null) { this.bs--; this.cikti = true; } else return;
    this.kareN = 0; this.kareO = 16.7; this.kur(BASAMAK[this.bs]);
  }
  ciz(st, dt, azalt) {
    const { u, Y, r } = this; /* 3B ilk açılırken tuval gizliyken ölçülmüş olabilir */ if (!(this.kutu.width > 0 && this.kutu.height > 0)) this.kutu = this.c.getBoundingClientRect(); const c = this.kutu; if (this.W !== c.width || this.H !== c.height) { this.W = c.width; this.H = c.height; this.w.setSize(c.width, c.height, false); } if (!(this.W > 0 && this.H > 0)) return { gercek: null, hayalet: null, son: null, bz: 1, mod: this.mod, ayri: 0 }; /* pencere küçültülmüş: kamera bozulmasın */
    const o = this.kenar; this.k.aspect = this.W / this.H; this.k.setViewOffset(this.W, this.H, o.sag / 2, (o.alt - o.ust) / 2, this.W, this.H);
    const t = st.t, k = st.kon, [itki, kad] = this.itki(t), ac = yumusak(u.ta, u.ta + 1.6, t), ayrT = r.kademe ? u.tl + u.yanlar[0][1] + .7 : 1e9, yerde = st.yerde;
    const yv = Math.exp(-Math.max(0, t - u.tl) * .8), yon = new T.Vector3(k.ve * (1 - yv), Math.max(k.vh, 1) * (1 - yv) + 30 * yv + 2, -k.vn * (1 - yv)).normalize(); const poz = { yon, itki, itkiKademe: r.kalan === 'ust' && kad > 0, acilma: t > u.ta ? Math.max(.001, ac) : 0, hiz: Math.max(0, -k.vh), t, z: performance.now() / 1000 % 1000, ayr: t - ayrT, yerde, mach: st.mach, nem: this.nem, sonra: this.sonYan(t), yan: t - u.tl, yerY: this.arazi.yuk(k.es, -k.ns) + .02, px: this.H / (2 * Math.tan(this.k.fov * Math.PI / 360)) * this.w.getPixelRatio() };
    if (r.kademe && poz.ayr < 0) poz.ayr = -1; const boyG = this.gercek.poz(poz), ustte = t < u.tl; this.hayalet.poz({ ...poz, itki: 0, t: t + .4 });
    const AR = this.arazi, G = v3(k.es, yerde ? AR.yuk(k.es, -k.ns) : this.yer(t, k.es, k.ns, k.hs), k.ns), gd = st.kayip, hY = AR.yuk(st.dur.e, -st.dur.n), Hh = v3(st.dur.e, yerde ? hY : Math.max(hY, G.y + st.dur.h - k.h), st.dur.n); if (ustte) G.set(u.rampa[0], this.yk, -u.rampa[1]); const gY = AR.yuk(G.x, G.z), yuks = G.y - gY;
    const ayri = G.distanceTo(Hh);
    /* kamera */
    let mod = this.mod; if (mod === 'oto') mod = gd && (ayri > r.boy * 4 || st.bitti) ? 'iki' : 'takip'; const tan = Math.tan(this.k.fov * Math.PI / 360), acik = Math.max(.35, (this.H - o.alt - o.ust) / this.H), gen = Math.min(1, (this.W - o.sag) / Math.max(1, this.H - o.alt - o.ust));
    let hd, uz, el = this.el; if (mod === 'takip') { uz = boyG * (yerde ? 1.9 : .78) / tan / acik / Math.max(.6, gen); hd = G.clone(); hd.y += boyG * (yerde ? .05 : .46); if (yerde && !this.elle) el = .42; else if (!this.elle) el = .1; if (itki > 0 && !this.elle) { uz *= 1.75; hd.y -= boyG * .3; } }
    else if (mod === 'iki') { hd = G.clone().add(Hh).multiplyScalar(.5); if (!yerde) hd.y += Math.min(this.sonBh ?? 0, ayri * 2 + boyG * 40) * .42; uz = Math.max(ayri * .95, boyG * 5) / tan / acik / Math.max(.5, gen); if (!this.elle) el = .34; const yk = Math.max(G.y, Hh.y), al = 1 - yumusak(st.dur.r * .6, st.dur.r * 3.5, yk - gY); if (st.dur.r < 5000) { uz = Math.max(uz, st.dur.r * 1.08 * al / tan / acik / Math.max(.5, gen)); hd.lerp(new T.Vector3(Hh.x, gY + (hd.y - gY) * .55, Hh.z), al * .55); } /* paraşütlerin ve etiketlerin tepesi kadrajda kalsın */ if (!yerde) { const bb = boyG * Math.max(1, .29 * Math.min(780, this.H) / (boyG * this.H / (2 * tan * uz * this.yak))), yari = uz * tan * acik; hd.y = Math.max(hd.y, yk + bb * 1.08 - yari * (this.W < 760 ? .5 : .8)); } }
    else { const q = this.sinir, bw = Math.hypot(q[2] - q[1], q[4] - q[3]); hd = new T.Vector3((q[1] + q[2]) / 2, q[0] * .43, -(q[3] + q[4]) / 2); uz = Math.max(q[0] * .66, bw * .64) / tan / acik / Math.max(.5, gen); if (!this.elle) el = .16; }
    uz *= this.yak; if (this.ilk || st.ani) { this.hedef.copy(hd); this.uzak = uz; this.elG = el; } else { const hiz = mod === 'takip' && this.sonMod === 'takip' ? 14 : 3.2, q = azalt ? 1 : 1 - Math.exp(-dt * hiz), fark = this.sonG ? G.clone().sub(this.sonG) : new T.Vector3(); this.hedef.add(fark.multiplyScalar(mod === 'tum' ? 0 : 1)); this.hedef.lerp(hd, q); this.uzak *= Math.pow(uz / this.uzak, 1 - Math.exp(-dt * 3.2)); this.elG += (el - this.elG) * (1 - Math.exp(-dt * 5)); } if (this.elle) this.elG = this.el; else this.el = this.elG;
    this.oynak = this.hedef.distanceTo(hd) > uz * .002 || Math.abs(this.uzak / uz - 1) > .003 || Math.abs(this.elG - el) > .003; this.sonG = G.clone(); this.sonMod = mod; this.ilk = false;
    const ce = Math.cos(this.elG); this.k.position.set(this.hedef.x + this.uzak * ce * Math.sin(this.az), this.hedef.y + this.uzak * Math.sin(this.elG), this.hedef.z + this.uzak * ce * Math.cos(this.az)); { /* kamera ve bakış çizgisi tepelerin altında kalmasın */ const c = this.k.position, h = this.hedef; let ek = 0; for (let i = 3; i <= 8; i++) { const f = i / 8, g = AR.yuk(h.x + (c.x - h.x) * f, h.z + (c.z - h.z) * f) + (i === 8 ? Math.max(.4, this.uzak * .012) : .1), y = Math.max(h.y, AR.yuk(h.x, h.z)) * (1 - f) + c.y * f; ek = Math.max(ek, (g - y) / f); } c.y += ek; } this.k.lookAt(this.hedef); const dG = this.k.position.distanceTo(G); const kY = this.k.position.y - AR.yuk(this.k.position.x, this.k.position.z); /* yüksekte yakın düzlem ileri alınır, uzaktaki derinlik hassaslaşır */ this.k.near = Math.max(.05, this.uzak * (.02 + .08 * yumusak(2, 6, kY / this.uzak))); this.isl.yukseklik = kY; this.k.far = this.isl.hdr ? 90000 : 260000; this.k.updateProjectionMatrix(); this.k.updateMatrixWorld();
    /* uzaktan da görülebilsin diye büyütme */
    const ppm = (d) => this.H / (2 * tan * d), istek = (ac > 0 && !yerde ? .29 : .2) * Math.min(780, this.H) * (yerde ? .6 : 1), bz = Math.max(1, istek / (boyG * ppm(this.uzak))); this.olcek = bz; this.gercek.kok.position.copy(G); this.gercek.kok.scale.setScalar(bz); this.hayalet.kok.visible = gd && !ustte; this.hayalet.kok.position.copy(Hh); this.hayalet.kok.scale.setScalar(bz * 1.02); this.hayalet.hmat.uniforms.op.value = .35 + .65 * yumusak(boyG * bz * .1, boyG * bz * .8, ayri);
    { const A = this.gercek.alev; A.isik.intensity *= bz * bz; }
    const bh = (yerde ? .3 : 1) * boyG * bz; this.sonBh = bh;
    /* yerdeki işaretler: arama alanı ve gölge arazinin üstüne serilir */
    const goz = this.k.position, AU = AR.U; AU.uAlan.value.set(Hh.x, Hh.z, st.dur.r, gd && st.dur.r < 6e4 ? .12 + .88 * yumusak(.08, .7, this.uzak / st.dur.r) : 0); this.perde.visible = gd; if (gd) { const q = st.dur.r, yg = Math.min(q * .3, this.uzak * .12); this.perde.position.set(Hh.x, hY - yg * .5, Hh.z); this.perde.scale.set(q, yg * 1.5, q); }
    const sinirG = 2.3 * boyG * bz; this.gok.golge(G, sinirG, Math.max(0, yuks)); AR.ciz(this.k, G, this.uzak, t); this.rampa.kok.visible = goz.distanceTo(this.rampa.kok.position) < 1500;
    const im = (m, x, n) => { const q = Math.max(1, 13 / ppm(goz.distanceTo(m.position))); m.visible = !!x; if (x) { m.position.set(x[0], AR.yuk(x[0], -x[1]) + q * .55, -x[1]); m.scale.setScalar(q); } }; im(this.sonN, gd && st.son ? [st.son[1], st.son[2]] : null); im(this.yerN, gd && st.yer ? st.yer : null); this.sonN.rotation.x = 0;
    const cz = (l, a, b, var_) => { l.visible = var_; if (!var_) return; l.geometry.setPositions([a.x, a.y, a.z, b.x, b.y, b.z]); l.computeLineDistances(); const s = 7 / ppm(this.uzak); l.material.dashSize = s; l.material.gapSize = s * .8; }; const uzun = mod !== 'takip'; cz(this.dik, G, new T.Vector3(G.x, gY, G.z), uzun && yuks > 5); cz(this.dikH, Hh, new T.Vector3(Hh.x, hY, Hh.z), gd && uzun && Hh.y - hY > 5); cz(this.ara, new T.Vector3(G.x, G.y, G.z), Hh, gd && ayri > bh * .3);
    const yi = Math.min(this.yolN, Math.max(0, (t - Y.T[0]) / Y.D / this.yolAd | 0)); this.yolCiz.geometry.instanceCount = yi; this.yolCiz.visible = yi > 0 && uzun; this.yolKal.visible = mod !== 'takip'; this.yolKal.geometry.instanceCount = this.yolN;
    const z = st.iz, v = z.v, A = z.adim, ust = Math.min(z.n - 1, Math.floor((t - z.t0) * 10)), adim = Math.max(2, Math.ceil(ust / 6500)); /* çizgi saniyede on kez uzar; arada yeniden kurulmaz */ if (this.tahZ !== z.surum || this.tahU !== ust || this.tahP !== AR.p) { this.tahZ = z.surum; this.tahU = ust; this.tahP = AR.p; let n = 0; for (let i = 0; i + adim <= ust && n < 7000; i += adim) { const q = i * A, w = (i + adim) * A; if (!(v[q + 4] & 4) || !(v[w + 4] & 4) || v[q + 8] < 2) continue; const j = n * 6; const y1 = AR.yuk(v[q], -v[q + 1]), y2 = AR.yuk(v[w], -v[w + 1]); this.tahV[j] = v[q]; this.tahV[j + 1] = Math.max(y1, v[q + 2]); this.tahV[j + 2] = -v[q + 1]; this.tahV[j + 3] = v[w]; this.tahV[j + 4] = Math.max(y2, v[w + 2]); this.tahV[j + 5] = -v[w + 1]; n++; } this.tahB.array.set(this.tahV.subarray(0, n * 6)); this.tahB.clearUpdateRanges(); this.tahB.addUpdateRange(0, n * 6); this.tahB.needsUpdate = n > 0; this.tahCiz.geometry.instanceCount = n; this.tahCiz.visible = n > 0; }
    { const A = this.gercek.alev, a = A.kok.visible; this.iz.ciz(t, { k: a ? A.k : 0, U: A.U, rn: A.rn, p: a ? A.kok.position.clone().multiplyScalar(bz).add(G) : G, q: A.kok.quaternion }, bz, 1 / (ppm(1) * this.w.getPixelRatio())); } for (const l of this.cizgiler) l.material.resolution.set(this.W, this.H);
    this.cevre.ciz(this.k, this.uzak, kY, t, st.ani ? 0 : dt, 1 / (ppm(1) * this.w.getPixelRatio())); this.gok.ciz(this.k); { /* gölge yalnız roket değişince çizilir */ const a = t + '|' + bz.toFixed(3) + '|' + u.i + this.hazir; if (a !== this.golgeA) { this.golgeA = a; this.w.shadowMap.needsUpdate = true; } } if (this.hazir && this.W >= 2 && this.H >= 2) { this.saat.basla(); this.isl.ciz(this.s, this.k); this.gercek.dalga.ciz(this.w, this.k, this.H); this.saat.bitir(); }
    const ek = (p, y) => { const q = p.clone(); q.y += y; q.project(this.k); return { x: (q.x + 1) / 2 * this.W, y: (1 - q.y) / 2 * this.H, on: q.z < 1 && Math.abs(q.x) < 1.1 && Math.abs(q.y) < 1.1 }; };
    return { gercek: ek(G, bh), hayalet: gd && !ustte ? ek(Hh, bh) : null, son: gd && st.son ? ek(this.sonN.position, 0) : null, bz, mod, ayri };
  }
}
