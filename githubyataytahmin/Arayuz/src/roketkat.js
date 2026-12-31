/* Roketin kendi görüntüsü. Gövde, paraşüt ve ip, ekrandaki yerlerini saran dikdörtgende ekranın iki katı sıklıkta (piksel başına dört örnek) çizilir,
   sonra derinliğiyle birlikte sahneye konur. Sıklık irtifaya, arazinin boyuna ve otomatik kaliteye bağlı değildir. */
import * as T from 'three';
import { ROKET } from './isleme.js';

const KARE = 128, _v = new T.Vector3(), _p = new T.Matrix4(), _r = new T.Color(), _w = new T.Vector4();
const F = `uniform sampler2D a;uniform highp sampler2D d;uniform vec2 n;uniform float ince;varying vec2 uv_;
void main(){vec4 c=textureLod(a,uv_,0.);if(c.a<.004||(c.a<.8)!=(ince>.5))discard;vec2 b=.5/n;float z=min(min(textureLod(d,uv_+vec2(-b.x,-b.y),0.).r,textureLod(d,uv_+vec2(b.x,-b.y),0.).r),min(textureLod(d,uv_+vec2(-b.x,b.y),0.).r,textureLod(d,uv_+b,0.).r));
 gl_FragDepth=min(.8999,z);gl_FragColor=vec4(c.rgb,c.a);}`;

export class RoketKat {
  constructor(w) {
    this.w = w; this.g = [0, 0]; this.bos = 0; this.sik = 2; this.encok = 3.6e6; const v = (x) => ({ value: x });
    this.h = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false, depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType) });
    const n = this.n = v(new T.Vector2()), r = this.r = v(new T.Vector4()), g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    /* saydam sayılmaz: köşe gölgesinden ve dumandan önce, öteki katı parçalarla çizilir. Kenarları örtme oranıyla karışır.
       Alfa kanalına .5 yazılır: son geçiş bu pikselleri tanır, yumuşatmaz, hep aynı güçte keskinleştirir */
    const gerec = (ince, ek) => new T.ShaderMaterial({ vertexShader: 'uniform vec4 r;varying vec2 uv_;void main(){uv_=position.xy;gl_Position=vec4(mix(r.xy,r.zw,uv_),0.,1.);}', fragmentShader: F, uniforms: { a: v(this.h.texture), d: v(this.h.depthTexture), n, r, ince: v(ince) }, toneMapped: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ConstantAlphaFactor, blendDstAlpha: T.ZeroFactor, blendAlpha: .5, ...ek });
    /* paraşüt ipleri gibi pikseli yarım örten ince yerler ayrı çizilir: derinlik yazmaz, köşe gölgesi onları karartmaz */
    this.yer = new T.Group(); [[0, {}, 900], [1, { transparent: true, depthWrite: false }, -900]].forEach(([i, ek, sira]) => { const m = new T.Mesh(g, gerec(i, ek)); m.frustumCulled = false; m.renderOrder = sira; this.yer.add(m); }); this.yer.visible = false;
  }
  /** roketin katı parçalarını bu katmana alır; alev ve buhar asıl sahnede kalır */
  al(R) { this.R = R; for (const o of [R.ust, R.alt, R.diger, R.para, R.ip]) o?.traverse((x) => x.layers.set(ROKET)); }
  /* ekranda kapladığı yer, piksel; hiç görünmüyorsa null */
  kutu(k, x, y) {
    _p.multiplyMatrices(k.projectionMatrix, k.matrixWorldInverse); let a = 1e9, b = 1e9, c = -1e9, d = -1e9, tam = false; const e = _p.elements, R = this.R;
    const ek = (q) => { const s = e[3] * q.x + e[7] * q.y + e[11] * q.z + e[15]; if (s < k.near) { tam = true; return; } q.applyMatrix4(_p); const X = (q.x + 1) / 2 * x, Y = (1 - q.y) / 2 * y; a = Math.min(a, X); c = Math.max(c, X); b = Math.min(b, Y); d = Math.max(d, Y); };
    for (const g of [R.ust, R.alt, R.diger, R.para]) if (g?.visible) g.traverse((o) => { if (!o.geometry || !o.visible) return; const B = o.geometry.boundingBox ?? (o.geometry.computeBoundingBox(), o.geometry.boundingBox); for (let i = 0; i < 8; i++) ek(_v.set(i & 1 ? B.max.x : B.min.x, i & 2 ? B.max.y : B.min.y, i & 4 ? B.max.z : B.min.z).applyMatrix4(o.matrixWorld)); });
    if (R.ip.visible) for (let i = 0; i < 17; i++) ek(_v.fromArray(R.ipP, i * 3).applyMatrix4(R.kok.matrixWorld));
    if (tam) return [0, 0, x, y]; const p = 6 + (R.para.visible ? .04 * (d - b) : 0); a = Math.max(0, Math.floor(a - p)); b = Math.max(0, Math.floor(b - p)); c = Math.min(x, Math.ceil(c + p)); d = Math.min(y, Math.ceil(d + p)); return c > a && d > b ? [a, b, c, d] : null;
  }
  /** asıl katmandan hemen önce çağrılır; dünya matrisleri ve gölge o karede hazırdır. x, y: çizim boyu */
  ciz(s, k, x, y) {
    const w = this.w, V = k.view, K = this.R && this.R.kok.visible ? this.kutu(k, x, y) : null; this.yer.visible = !!K; if (!K) return;
    /* boy kabaca artar, küçülme bekletilir: her karede yeniden bellek ayrılmaz */
    const yu = (n, en) => Math.min(en, Math.ceil(n / KARE) * KARE), gw = yu(K[2] - K[0], x), gh = yu(K[3] - K[1], y), G = this.g; if (gw * gh < G[0] * G[1] * .55) this.bos++; else this.bos = 0;
    if (gw > G[0] || gh > G[1] || this.bos > 90 || this.x !== x || this.y !== y) { const t = this.bos > 90 || this.x !== x || this.y !== y; this.x = x; this.y = y; G[0] = t ? gw : Math.max(gw, G[0]); G[1] = t ? gh : Math.max(gh, G[1]); this.bos = 0; const q = Math.max(1, Math.min(this.sik, Math.sqrt(this.encok / (G[0] * G[1])))); for (const m of this.yer.children) m.material.blendAlpha = q < 1.4 ? 1 : .5; /* çok büyük ekranda yakın plan: sıklık yetmez, kenarları son geçiş yumuşatır */ this.h.setSize(Math.round(G[0] * q), Math.round(G[1] * q)); this.n.value.set(this.h.width, this.h.height); }
    const X = Math.max(0, Math.min(K[0], x - G[0])), Y = Math.max(0, Math.min(K[1], y - G[1])), px = V.width / x, py = V.height / y, o = [V.fullWidth, V.fullHeight, V.offsetX, V.offsetY, V.width, V.height];
    this.r.value.set(X / x * 2 - 1, 1 - (Y + G[1]) / y * 2, (X + G[0]) / x * 2 - 1, 1 - Y / y * 2);
    w.getClearColor(_r); const al = w.getClearAlpha(), ac = w.autoClear, m = k.layers.mask; w.getViewport(_w); w.setClearColor(0, 0); w.autoClear = true;
    k.setViewOffset(o[0], o[1], o[2] + X * px, o[3] + Y * py, G[0] * px, G[1] * py); k.layers.set(ROKET); w.setViewport(0, 0, G[0] * px, G[1] * py); /* çizgi kalınlıkları görünüş alanına göre hesaplanır */ w.setRenderTarget(this.h); w.render(s, k);
    k.setViewOffset(...o); k.layers.mask = m; w.setViewport(_w); w.setClearColor(_r, al); w.autoClear = ac;
  }
}
