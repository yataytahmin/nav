/* Uçuş yerlerinin gerçek arazisi: yükseklik verisi, havadan görüntü ve görüntüden yeri okunan bitkiler. */
import * as T from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ORTAK, HAVA, gur2, sayac, yumusak } from './gok.js';
import { ARKA, UZAK, gerecSil } from './isleme.js';
import { bayt, coz, orn } from './coz.js';
import { araziMetni } from './arazidosya.js';

const NAIP = 'USGS NAIP havadan görüntüsü', DGT = 'DGT Ortofotomapas 2018', S2 = 'Sentinel-2 cloudless 2016, EOX (CC BY 4.0)';
/* renk: zeminin ortalama rengi (arazi dosyasındakiyle aynı), dosya inmezse düz zemin bu renktedir. gorus: açık havada havanın saçtığı ışığın baskın çıktığı uzaklık, m. yuzey 0: kuru göl tabanı, 1: çöl, 2: tarla ve çayır, 3: kuru otlak */
export const YERLER = {
  lucerne: { renk: [160, 152, 134], kot: 869, ad: 'Lucerne Kuru Gölü, Kaliforniya', enlem: 34.5, goruntu: NAIP, yuzey: 0, gorus: 38000 },
  stalbans: { renk: [77, 93, 71], kot: 34, ad: 'St. Albans, Vermont', enlem: 44.8, goruntu: NAIP, yuzey: 2, mevsim: true },
  far: { renk: [158, 148, 125], kot: 626, ad: 'FAR sahası, Mojave Çölü', enlem: 35.3, goruntu: NAIP, yuzey: 1, gorus: 38000 },
  toney: { renk: [141, 147, 123], kot: 244, ad: 'Toney, Alabama', enlem: 34.9, goruntu: NAIP, yuzey: 2 },
  santamargarida: { renk: [103, 103, 97], kot: 160, ad: 'Santa Margarida, Portekiz', enlem: 39.4, goruntu: DGT + ' ve ' + S2, yuzey: 3 },
  spaceport: { renk: [151, 132, 115], kot: 1388, ad: 'Spaceport America, New Mexico', enlem: 32.9, goruntu: NAIP, yuzey: 1, gorus: 42000 },
  timmins: { renk: [81, 91, 63], kot: 364, ad: 'Timmins yakını, Ontario', enlem: 48, goruntu: S2, yuzey: 2 },
  argonia: { renk: [97, 119, 82], kot: 384, ad: 'Argonia, Kansas', enlem: 37.2, goruntu: NAIP, yuzey: 2 },
  bong: { renk: [119, 125, 105], kot: 244, ad: 'Bong Recreation Area, Wisconsin', enlem: 42.6, goruntu: NAIP, yuzey: 2 },
  princeton: { renk: [117, 131, 107], kot: 222, ad: 'Princeton yakını, Illinois', enlem: 41.5, goruntu: NAIP, yuzey: 2 },
};
export const YUKSEKLIK = 'Tilezen Terrain Tiles';
/* o günün hava kaydında yerde kar olan uçuşlar (Open-Meteo arşivi, cm) */
export const KAR = { 5: 8, 6: 8, 7: 8, 8: 16, 9: 21, 13: 15 };

const doku = async (s, an, yon = 'flipY') => { const b = await createImageBitmap(new Blob([bayt(s)], { type: 'image/webp' }), { imageOrientation: yon, premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), t = new T.Texture(b); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = an; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.needsUpdate = true; return t; };
const HALF = 224, bellek = new Map();
/* uzak arazi: kutupsal ızgara, sütun yön (kuzeyden saat yönünde), satır uzaklığın logaritması */
const RYK = 2 * 7.43e6;
async function uzakPaket(ad, an) {
  const metin = await araziMetni('uzak', ad); if (!metin) return null; const j = JSON.parse(metin), s = await new Response(new Blob([bayt(j.d)]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer(), b = new Uint8Array(s), A = j.na, N = j.nr, n = A * N, z = new Float32Array(n);
  const f = new Int16Array(n); for (let i = 0; i < n; i++) f[i] = b[i] | (b[i + n] << 8); for (let y = 0, q = 0; y < N; y++) for (let x = 0; x < A; x++, q++) z[q] = f[q] + (x ? z[q - 1] : 0) + (y ? z[q - A] : 0) - (x && y ? z[q - A - 1] : 0);
  return uzakKur(j, z, await doku(j.g, Math.min(8, an * 2), 'none'));
}
function uzakKur(j, z, gU) {
  const A = j.na, N = j.nr, ln = Math.log(j.r1 / j.r0), rr = Float64Array.from({ length: N }, (_, i) => j.r0 * Math.exp(ln * i / (N - 1)));
  for (let y = N - 8; y < N; y++) for (let x = 0; x < A; x++) z[y * A + x] *= (N - 1 - y) / 8; /* dış kenar ufka doğru düzleşir */
  /* e doğu, k kuzey: çift doğrusal yükseklik */
  const yuk = (e, k) => { const a = (Math.atan2(e, k) / 6.283185307 + 1) % 1 * A, v = Math.min(N - 1.001, Math.max(0, Math.log(Math.hypot(e, k) / j.r0) / ln * (N - 1))), i = a | 0, y = v | 0, s = a - i, t = v - y, I = (i + 1) % A, p = (i % A); return (z[y * A + p] * (1 - s) + z[y * A + I] * s) * (1 - t) + (z[y * A + A + p] * (1 - s) + z[y * A + A + I] * s) * t; };
  const D = 64, G = []; for (let d = 0; d < A; d += D) { const P = new Float32Array((D + 1) * N * 3), U = new Float32Array((D + 1) * N * 2), I = new Uint32Array(D * (N - 1) * 6); for (let y = 0, q = 0; y < N; y++) for (let x = 0; x <= D; x++, q++) { const a = (d + x) / A * 6.283185307; P[q * 3] = rr[y] * Math.sin(a); P[q * 3 + 1] = z[y * A + (d + x) % A]; P[q * 3 + 2] = -rr[y] * Math.cos(a); U[q * 2] = (d + x) / A; U[q * 2 + 1] = y / (N - 1); }
    for (let y = 0, q = 0; y < N - 1; y++) for (let x = 0; x < D; x++, q += 6) { const a = y * (D + 1) + x, c = a + D + 1; I.set([a, a + 1, c, c, a + 1, c + 1], q); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(P.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(new T.BufferAttribute(I, 1)); g.computeBoundingSphere(); g.boundingSphere.radius += 1400; G.push(g); }
  /* ufuk çizgisi: her yöndeki en yüksek görünen nokta */
  const uf = new Float32Array(A * 4); for (let x = 0; x < A; x++) { let m = 0, u = 1; for (let y = 0; y < N; y++) { const e = (z[y * A + x] - rr[y] * rr[y] / RYK) / rr[y]; if (e > m) { m = e; u = rr[y] / 1e5; } } uf[x * 4] = m; uf[x * 4 + 1] = u; } const uT = new T.DataTexture(uf, A, 1, T.RGBAFormat, T.FloatType); uT.wrapS = T.RepeatWrapping; uT.needsUpdate = true;
  gU.wrapS = T.RepeatWrapping; return { j, z, rr, ln, G, uT, gU, yuk, yU: null, sil() { this.yU?.dispose(); uT.dispose(); gU.dispose(); G.forEach((g) => g.dispose()); } };
}
/* uzak arazinin ışığı: RG eğim (doğu, güney), B dağların güneşi kesmesi, A göğün görünen kısmı */
function uzakIsik(U, gun) {
  const { j, z, rr, ln } = U, A = j.na, N = j.nr, o = new Uint16Array(A * N * 4), H = T.DataUtils.toHalfFloat, da = 6.283185307 / A, yat = Math.hypot(gun.x, gun.z), sa = Math.atan2(gun.x, -gun.z), tg = gun.y / yat, AD = [500, 1100, 2100, 3800, 6500, 11000], sir = Float32Array.from({ length: A }, (_, x) => Math.sin(x * da)), cos = Float32Array.from({ length: A }, (_, x) => Math.cos(x * da));
  for (let y = 0, q = 0; y < N; y++) { const r = rr[y], y0 = Math.max(0, y - 1), y1 = Math.min(N - 1, y + 1), dr = rr[y1] - rr[y0], dt = 2 * r * da; for (let x = 0; x < A; x++, q += 4) { const h0 = z[y * A + x], a = (z[y1 * A + x] - z[y0 * A + x]) / dr, b = (z[y * A + (x + 1) % A] - z[y * A + (x + A - 1) % A]) / dt, s = sir[x], c = cos[x]; o[q] = H(a * s + b * c); o[q + 1] = H(-(a * c - b * s));
      let g = 1; const e0 = r * s, n0 = r * c; for (const d of AD) { const e = e0 + Math.sin(sa) * d, n = n0 + Math.cos(sa) * d, v = Math.log(Math.sqrt(e * e + n * n) / j.r0) / ln * (N - 1); if (v < 0 || v > N - 1) continue; const X = Math.round((Math.atan2(e, n) / 6.283185307 + 1) * A) % A, k = .5 - (z[Math.round(v) * A + X] - h0 - tg * d) / (d * .10 + 25); if (k < g) g = k < 0 ? 0 : k; } o[q + 2] = H(g);
      const w = Math.min(4, Math.max(1, Math.round(900 / (r * da)))), or = (z[y * A + (x + w) % A] + z[y * A + (x + A - w) % A] + z[Math.min(N - 1, y + 3) * A + x] + z[Math.max(0, y - 3) * A + x]) / 4; o[q + 3] = H(Math.max(.45, Math.min(1, 1 - Math.max(0, or - h0) / 420))); } }
  const t = new T.DataTexture(o, A, N, T.RGBAFormat, T.HalfFloatType); t.wrapS = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
async function paket(ad, an) {
  const uzP = uzakPaket(ad, an); uzP.catch(() => {}); /* iki dosya aynı anda iner */ const metin = await araziMetni('arazi', ad); if (!metin) throw new Error('arazi yok: ' + ad); const j = JSON.parse(metin); const [d1, d2, b, gW, gO, gY, uz] = await Promise.all([coz(j.d1), coz(j.d2), coz(j.b), doku(j.gW, an), doku(j.gO, an), j.gY ? doku(j.gY, an) : null, uzP]);
  return paketKur({ ad, j, b, gW, gO, gY, d1, d2, uz });
}
function paketKur({ ad, j, b, gW, gO, gY, d1, d2, uz }) {
  const yari = j.genis / 2; let bb = 1, c = 9; for (let i = 0; i < 60; i++) bb = Math.asinh(yari * bb / (c * HALF)); const aa = c * HALF / bb, M = 2 * HALF + 1, eks = Float64Array.from({ length: M }, (_, i) => aa * Math.sinh((i - HALF) / HALF * bb));
  const ham = (e, n) => { const k = 1 - yumusak(2500, 2950, Math.max(Math.abs(e), Math.abs(n))); let h = 0; if (k < 1) h += (1 - k) * orn(d2, j.n2, j.genis, e, n); if (k > 0) h += k * orn(d1, j.n1, j.orta, e, n); if (uz) { /* kenarda uzak araziyle aynı yüksekliğe iner, arada yarık kalmaz */ const m = yumusak(.455, .492, Math.max(Math.abs(e), Math.abs(n)) / j.genis); if (m > 0) h += (uz.yuk(e, n) - h) * m; } return h; };
  const P = new Float32Array(M * M * 3), H = new Float32Array(M * M), B = 56; for (let y = 0, q = 0; y < M; y++) for (let x = 0; x < M; x++, q++) { H[q] = ham(eks[x], -eks[y]); P[q * 3] = eks[x]; P[q * 3 + 1] = H[q]; P[q * 3 + 2] = eks[y]; }
  /* 8 × 8 parça aynı noktaları paylaşır; yalnız kameranın gördükleri çizilir. Gerçek normal yüzey dokusundan gelir */
  const pA = new T.BufferAttribute(P, 3), nA = new T.BufferAttribute(new Int8Array(M * M * 3).map((_, i) => i % 3 === 1 ? 127 : 0), 3, true), g = []; for (let by = 0; by < M - 1; by += B) for (let bx = 0; bx < M - 1; bx += B) { const I = new Uint32Array(B * B * 6); let q = 0, a0 = 1e9, a1 = -1e9; for (let y = by; y < by + B; y++) for (let x = bx; x < bx + B; x++) { const a = y * M + x, s = a + M; I[q] = a; I[q + 1] = s; I[q + 2] = a + 1; I[q + 3] = s; I[q + 4] = s + 1; I[q + 5] = a + 1; q += 6; } for (let y = by; y <= by + B; y++) for (let x = bx; x <= bx + B; x++) { const h = H[y * M + x]; if (h < a0) a0 = h; if (h > a1) a1 = h; }
    const k = new T.BufferGeometry(), b = new T.Box3(new T.Vector3(eks[bx], a0, eks[by]), new T.Vector3(eks[bx + B], a1, eks[by + B])); k.setAttribute('position', pA); k.setAttribute('normal', nA); k.setIndex(new T.BufferAttribute(I, 1)); k.boundingBox = b; k.boundingSphere = b.getBoundingSphere(new T.Sphere()); g.push(k); }
  /* çizilen yüzeyin tam yüksekliği; e doğu, n kuzey, arazi merkezine göre */
  const yuk = (e, n) => { const f = (v) => Math.min(M - 1.001, Math.max(0, Math.asinh(v / aa) / bb * HALF + HALF)); const x = Math.floor(f(e)), z = Math.floor(f(-n)), s = Math.min(1, Math.max(0, (e - eks[x]) / (eks[x + 1] - eks[x]))), t = Math.min(1, Math.max(0, (-n - eks[z]) / (eks[z + 1] - eks[z]))), q = z * M + x; const A = H[q], B = H[q + M], C = H[q + M + 1], D = H[q + 1]; return s + t <= 1 ? A + s * (D - A) + t * (B - A) : C + (1 - s) * (B - C) + (1 - t) * (D - C); };
  return { ad, j, g, yuk, b, gW, gO, gY, d1, d2, uz, yO: null, yW: null, sil() { uz?.sil(); this.yO?.dispose(); this.yW?.dispose(); g.forEach((x) => x.dispose()); gW.dispose(); gO.dispose(); gY?.dispose(); } };
}
/* Yükseklikten ışık dokusu. RG: eğim, B: tepelerin güneşi kesmesi, A: gökyüzünün ne kadarının göründüğü. Güneş uçuşa göre değiştiği için uçuş açılırken hesaplanır */
function isikDokusu(d, n, boy, gun) {
  const h = boy / (n - 1), o = new Uint16Array(n * n * 4), H = T.DataUtils.toHalfFloat, D = (x, y) => d[(y < 0 ? 0 : y >= n ? n - 1 : y) * n + (x < 0 ? 0 : x >= n ? n - 1 : x)] / 10, yat = Math.hypot(gun.x, gun.z), gx = gun.x / yat, gz = gun.z / yat, tg = gun.y / yat, AD = [1, 2, 3, 5, 7, 10, 14, 19, 26, 36], YN = [[1, 0], [.7, .7], [0, 1], [-.7, .7], [-1, 0], [-.7, -.7], [0, -1], [.7, -.7]], UZ = [2, 5, 11];
  for (let y = 0, q = 0; y < n; y++) for (let x = 0; x < n; x++, q += 4) { const h0 = d[y * n + x] / 10; o[q] = H((D(x + 1, y) - D(x - 1, y)) / (2 * h)); o[q + 1] = H((D(x, y + 1) - D(x, y - 1)) / (2 * h));
    let g = 1; for (const a of AD) { const e = D(Math.round(x + gx * a), Math.round(y + gz * a)) - h0 - tg * a * h, k = .5 - e / (a * h * .07 + 1.5); if (k < g) g = k < 0 ? 0 : k; } o[q + 2] = H(g);
    let s = 0; for (const [a, b] of YN) { let m = 0; for (const u of UZ) { const e = (D(Math.round(x + a * u), Math.round(y + b * u)) - h0) / (u * h); if (e > m) m = e; } s += m / Math.sqrt(1 + m * m); } o[q + 3] = H(1 - s / 8); }
  const t = new T.DataTexture(o, n, n, T.RGBAFormat, T.HalfFloatType); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
/** Arazi verisi inmezse ya da bozuksa: aynı ölçüde, ufka kadar dümdüz ve tek renk zemin. Bitki, taş ve dağ yoktur. Bir kez kurulur, yere göre yalnız rengi değişir. */
let _duz = null;
export function duzArazi(ad, kar) {
  const r = kar ? [206, 211, 219] : YERLER[ad].renk; /* kar her yeri eşit örter */ if (!_duz) { const N = 385, t = new T.DataTexture(new Uint8Array(4).fill(255), 1, 1); t.colorSpace = T.SRGBColorSpace; const d1 = new Int16Array(N * N), d2 = new Int16Array(N * N);
    _duz = paketKur({ j: { genis: 32000, orta: 6000, yakin: 1000, n1: N, n2: N, su: null, bn: 0 }, b: null, gW: t, gO: t, gY: null, d1, d2, uz: uzakKur({ r0: 14880, r1: 130000, na: 1024, nr: 160 }, new Float32Array(1024 * 160), t) }); _duz.duz = true; }
  _duz.ad = ad; _duz.j.renk = r; _duz.gW.image.data.set(r); _duz.gW.needsUpdate = true; return _duz;
}
/** Son üç arazi bellekte tutulur. */
export function araziYukle(ad, an) {
  let p = bellek.get(ad); if (p) { bellek.delete(ad); bellek.set(ad, p); return p; } p = paket(ad, an); bellek.set(ad, p); p.catch(() => bellek.delete(ad)); if (bellek.size > 3) { const [k, eski] = bellek.entries().next().value; bellek.delete(k); eski.then((x) => x.sil(), () => {}); } return p;
}

/* ---- yakın zemin dokuları: 512 px, döşenebilir. RG eğim, B renk farkı, A yükseklik ---- */
const _ay = {};
function ayrinti(tur) {
  if (_ay[tur]) return _ay[tur]; const N = 512, rs = sayac(31 + tur.length), H = new Float32Array(N * N), R = new Float32Array(N * N), g = gur2().image.data, G = (x, y, k) => g[(((y % 256) * 256) + (x % 256)) * 4 + k] / 255;
  for (let y = 0, q = 0; y < N; y++) for (let x = 0; x < N; x++, q++) { const ta = rs(), in_ = G(x, y, 2); H[q] = .26 * G(x >> 1, y >> 1, 0) + .16 * in_ + .06 * G((x * 3) >> 1, (y * 3) >> 1, 3) + .05 * ta; R[q] = .5 + .34 * (in_ - .5) + .22 * (G(x >> 1, y >> 1, 3) - .5) + .16 * (ta - .5); }
  const elips = (n, r0, r1, yuk, renk) => { for (let i = 0; i < n; i++) { const cx = rs() * N, cy = rs() * N, r = r0 + (r1 - r0) * rs() ** 4, b = r * (.6 + .4 * rs()), a = rs() * 3.14, c = Math.cos(a), s = Math.sin(a), t = .5 + (rs() - .5) * renk, R0 = Math.ceil(r) + 2; for (let j = -R0; j <= R0; j++) for (let k = -R0; k <= R0; k++) { const u = (k * c + j * s) / r, v = (j * c - k * s) / b, m = u * u + v * v; const q = (((cy + j | 0) + N) % N) * N + ((cx + k | 0) + N) % N; if (m < 1) { const h = H[q] * .5 + .16 + yuk * Math.sqrt(1 - m) * Math.min(1, r / 9); if (h > H[q]) { H[q] = h; R[q] = t; } } else if (m < 1.7) { H[q] *= .75; } } } };
  if (tur === 'cakil') elips(620, 1.3, 11, .6, .6);
  if (tur === 'toprak') elips(420, 1.5, 15, .34, .16);
  if (tur === 'ot') { for (let i = 0; i < 15000; i++) { let x = rs() * N, y = rs() * N, a = rs() * 6.283; const L = 14 + rs() * 40, e = (rs() - .5) * .05, w = .8 + rs() * 1.1, z = .18 + .82 * i / 15000, t = .28 + .52 * rs(); for (let l = 0; l < L; l++) { const k = 1 - l / L, h = z * (.55 + .45 * Math.sin(l / L * 2.6)); for (let o = -1; o <= 1; o++) if (Math.abs(o) <= w * k) { const q = (((y + Math.cos(a) * o | 0) + N) % N) * N + ((x - Math.sin(a) * o | 0) + N) % N; if (h > H[q]) { H[q] = h - .05 * Math.abs(o); R[q] = t; } } x += Math.cos(a); y += Math.sin(a); a += e; } } }
  if (tur === 'kil') { const cat = (C, en, der) => { const nk = Array.from({ length: C * C }, () => [rs(), rs(), rs()]); for (let y = 0, q = 0; y < N; y++) for (let x = 0; x < N; x++, q++) { const px = x / N * C + .16 * (G(x, y, 0) - .5), py = y / N * C + .16 * (G(x, y, 3) - .5), i = Math.floor(px), j = Math.floor(py); let a = 9, b = 9, t = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const n = nk[((j + v + C) % C) * C + (i + u + C) % C], m = Math.hypot(i + u + n[0] - px, j + v + n[1] - py); if (m < a) { b = a; a = m; t = n[2]; } else if (m < b) b = m; } const f = (b - a) / en, k = f < 1 ? 0 : f < 2.2 ? (f - 1) / 1.2 : 1; if (der > .5) { H[q] = k * (.62 + .22 * Math.exp(-(f - 2.2) * .35)) + H[q] * .5; R[q] = (.42 + .16 * t + (R[q] - .5) * .6) * (.35 + .65 * k); } else if (t > .45) { H[q] -= (1 - k) * .16; R[q] -= (1 - k) * .10; } } }; cat(9, .035, 1); cat(26, .06, .3); }
  const o = new Uint8Array(N * N * 4), K = tur === 'ot' ? 1.1 : 1.6; let or = 0; for (const v of R) or += v; or = .5 - or / R.length; for (let y = 0, q = 0; y < N; y++) for (let x = 0; x < N; x++, q++) { const h = (a, b) => H[((b + N) % N) * N + (a + N) % N], dx = (h(x + 1, y) - h(x - 1, y)) * K, dy = (h(x, y + 1) - h(x, y - 1)) * K; o[q * 4] = Math.max(0, Math.min(255, 127.5 + dx * 127)); o[q * 4 + 1] = Math.max(0, Math.min(255, 127.5 + dy * 127)); o[q * 4 + 2] = Math.max(0, Math.min(255, (R[q] + or) * 255)); o[q * 4 + 3] = Math.max(0, Math.min(255, H[q] * 255)); }
  const t = new T.DataTexture(o, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return _ay[tur] = t;
}
/* yüzey türü -> [çıplak yer, örtü] */
const AYRINTI = [['toprak', 'kil'], ['cakil', 'cakil'], ['toprak', 'ot'], ['cakil', 'ot']];

/* ---- bitkiler ---- */
function yumru(r, x, y, z, ay, det, tohum) { const g = new T.IcosahedronGeometry(1, det), p = g.attributes.position, nn = g.attributes.normal, v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const q = 1 + .17 * Math.sin(v.x * 5 + tohum) * Math.cos(v.z * 4.3 + tohum * 2) + .1 * Math.sin(v.y * 7 + tohum * 3); nn.setXYZ(i, v.x, v.y / ay, v.z); p.setXYZ(i, x + v.x * r * q, y + v.y * r * ay * q, z + v.z * r * q); } g.deleteAttribute('uv'); return g; }
const isaretle = (g, v) => { g.setAttribute('tac', new T.BufferAttribute(new Float32Array(g.attributes.position.count).fill(v), 1)); return g; };
const govde = (h, r) => { const g = new T.CylinderGeometry(r * .6, r, h, 6, 1, true).toNonIndexed(); g.translate(0, h / 2, 0); g.deleteAttribute('uv'); return isaretle(g, 0); };
const AGAC = () => mergeGeometries([govde(.42, .035), isaretle(yumru(.27, 0, .60, 0, 1.12, 2, 1), 1), isaretle(yumru(.19, .16, .48, .07, 1, 1, 3), 1), isaretle(yumru(.18, -.14, .50, -.1, 1, 1, 5), 1)]);
const AGAC_ORTA = () => mergeGeometries([govde(.35, .035), isaretle(yumru(.32, 0, .55, 0, 1.3, 1, 2), 1)]);
const AGAC_UZAK = () => isaretle(yumru(.34, 0, .55, 0, 1.3, 0, 2), 1);
/* iğne yapraklı: tac 1 (etek ucu) ile 2 (tepe) arası, etekler gürültüyle tırtıklanır */
const cam = (L, S, Q) => mergeGeometries([govde(.22, .018), ...L.map(([r, h, y], k) => { const g = new T.ConeGeometry(r, h, S, Q, true).toNonIndexed(), p = g.attributes.position, n = g.attributes.normal, t = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { const u = p.getY(i) / h + .5, a = Math.atan2(p.getX(i), p.getZ(i)), w = 1 + .16 * Math.sin(a * 5 + k * 2) * (1 - u); t[i] = 1 + u; p.setXYZ(i, p.getX(i) * w, p.getY(i) - (1 - u) * .03 * Math.sin(a * 5 + k * 2), p.getZ(i) * w); n.setXYZ(i, Math.sin(a) * .85, .52, Math.cos(a) * .85); } g.rotateY(k); g.translate(0, y, 0); g.deleteAttribute('uv'); g.setAttribute('tac', new T.BufferAttribute(t, 1)); return g; })]);
const CAM = () => cam([[.165, .30, .27], [.140, .28, .42], [.112, .26, .57], [.082, .23, .71], [.050, .20, .86]], 11, 2), CAM_ORTA = () => cam([[.165, .42, .33], [.125, .36, .56], [.075, .32, .80]], 7, 1), CAM_UZAK = () => cam([[.155, .78, .56]], 5, 1);
/* çöl çalısı: dipten yelpaze gibi açılan ince dallar ve yaprak kümeleri */
const CALI = (N = 44, G = 1) => { const p = [], n = [], u = [], rs = sayac(3), v = new T.Vector3(); for (let i = 0; i < N; i++) { const a = rs() * 6.283, e = .25 + rs() * 1.05, L = .6 + rs() * .45, w = (.035 + rs() * .04) * G, d = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)], s = [-Math.sin(a) * w, 0, Math.cos(a) * w], q = (t, k) => [d[0] * L * t + s[0] * k, d[1] * L * t * .95, d[2] * L * t + s[2] * k]; for (const c of [q(.05, 0), q(.6, 1), q(.6, -1), q(.6, 1), q(1, 0), q(.6, -1)]) { p.push(...c); v.set(c[0], c[1] * .8 + .25, c[2]).normalize(); n.push(v.x, v.y, v.z); u.push(1); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('tac', new T.Float32BufferAttribute(u, 1)); return g; };

const OTAK = `uniform vec3 uKam,uOdak;`; /* kamera ile roket arasına giren bitkiler gizlenir */
function bitkiMat(U, tur) {
  const m = new T.MeshLambertMaterial({ side: T.DoubleSide });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, ORTAK, U);
    s.vertexShader = `attribute float tac;uniform sampler2D gO;uniform vec2 uMer;uniform float uCiplak,uGuz;${OTAK}varying vec3 vRenk,vDun,vNor;varying float vTac,vYk;\n` + s.vertexShader.replace('#include <project_vertex>', `vec4 dp=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);float rs=fract(sin(dot(dp.xz,vec2(12.9,78.2)))*43758.5);
 vec3 ab=uOdak-uKam;float tt=clamp(dot(dp.xyz-uKam,ab)/dot(ab,ab),0.,.97);vec3 yk=dp.xyz-(uKam+ab*tt);float boyu=length(instanceMatrix[1].xyz);float kal=smoothstep(boyu*.55,boyu*.9,length(yk.xz))+step(boyu*1.3,-yk.y)+step(boyu*.4,yk.y);transformed*=clamp(kal,0.,1.);
 vec3 fo=textureLod(gO,vec2(dp.x-uMer.x,uMer.y-dp.z)/6000.+.5,1.5).rgb;vRenk=${tur === 'cali' ? 'mix(fo*1.1,vec3(.23,.23,.11),.62)' : tur === 'orman' ? 'mix(fo,vec3(.035,.075,.03),.6)' : 'mix(fo*1.25,vec3(.065,.105,.03),.45)'}*(.72+.6*rs);
 ${tur === 'agac' ? 'vRenk=mix(vRenk,mix(vec3(.42,.16,.03),vec3(.36,.27,.05),rs),uGuz*.75);vRenk=mix(vRenk,vec3(.115,.095,.08)*(.8+.5*rs),uCiplak);' : ''}
 vTac=tac;vYk=position.y;vDun=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;vNor=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
#include <project_vertex>`);
    s.fragmentShader = HAVA + `uniform float uKar,uCiplak;varying vec3 vRenk,vDun,vNor;varying float vTac,vYk;\n` + (tur === 'cali' ? s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;') : s.fragmentShader).replace('#include <map_fragment>', `float yp=texture2D(gur,vec2(vDun.x+vDun.z*.7,vDun.y+vDun.z*.4)*.17).b*.5+texture2D(gur,vec2(vDun.x-vDun.z*.6,vDun.y*1.1)*.43).r*.5;
 if(vTac>.5){float k=abs(dot(vNor,normalize(cameraPosition-vDun)));float us=length(cameraPosition-vDun);if(us<900.&&(${tur === 'cali' ? 'yp<.36' : tur === 'orman' ? 'yp<.60-(vTac-1.)*1.5' : 'k<(yp-.18)*.75||yp<uCiplak*.47'}))discard;}
 vec3 rk=mix(vec3(.11,.085,.06),vRenk*(.7+1.5*yp)*(vTac>1.?.55+.6*(2.-vTac):1.),min(vTac,1.))*mix(.55,1.15,smoothstep(.1,.85,vYk));rk=mix(rk,vec3(.8,.84,.9),uKar*smoothstep(.25,.75,vNor.y+(yp-.5)*.8)*${tur === 'orman' ? '.8' : '.45'});diffuseColor.rgb=rk;`)
      .replace('#include <opaque_fragment>', `outgoingLight=pusla(outgoingLight+vRenk*min(vTac,1.)*uGunR*.35*pow(max(0.,dot(normalize(vDun-cameraPosition),uGun)),3.),cameraPosition,vDun);\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'bitki' + tur; return m;
}

/* yakın yer örtüsü: ot ya da çakıl. Kamera yere yakınken odağın çevresinde durur. */
const OT_N = 6200, OT_R = 15;
function otGeo() { const p = [], n = [], u = [], rs = sayac(5); for (let i = 0; i < 6; i++) { const a = rs() * 6.283, r = rs() * .09, x = Math.cos(a) * r, z = Math.sin(a) * r, w = .006 + rs() * .006, h = .55 + rs() * .45, e = .22 * (rs() + .3), dx = Math.cos(a * 3) * e, dz = Math.sin(a * 3) * e, cx = Math.sin(a) * w, cz = -Math.cos(a) * w, mx = x + dx * .35, mz = z + dz * .35; const q = [[x - cx, 0, z - cz, 0], [x + cx, 0, z + cz, 0], [mx + cx * .8, h * .55, mz + cz * .8, .55], [x - cx, 0, z - cz, 0], [mx + cx * .8, h * .55, mz + cz * .8, .55], [mx - cx * .8, h * .55, mz - cz * .8, .55], [mx - cx * .8, h * .55, mz - cz * .8, .55], [mx + cx * .8, h * .55, mz + cz * .8, .55], [x + dx, h, z + dz, 1]]; for (const v of q) { p.push(v[0], v[1], v[2]); u.push(v[3]); n.push(0, 1, 0); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('tac', new T.Float32BufferAttribute(u, 1)); return g; }
function otMat(U, tas) {
  const m = new T.MeshLambertMaterial({ side: T.DoubleSide }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, ORTAK, U);
    s.vertexShader = `attribute float tac;uniform vec2 uOt,uMer;uniform float uZ,uKar;uniform sampler2D gO,gY;uniform float uYv;varying vec3 vRenk,vDun;\n` + s.vertexShader.replace('#include <project_vertex>', `vec4 dp=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);float rs=fract(sin(dot(dp.xz,vec2(12.9,78.2)))*43758.5);transformed*=1.-smoothstep(${(OT_R * .6).toFixed(1)},${OT_R.toFixed(1)},length(dp.xz-uOt));
 ${tas ? '' : 'transformed.x+=sin(uZ*1.9+dp.x*.7+dp.z*.4+rs)*.10*tac*tac;transformed.z+=cos(uZ*1.5+dp.z*.8)*.06*tac*tac;'}vec2 yq=vec2(dp.x-uMer.x,uMer.y-dp.z);vec3 fo=mix(textureLod(gO,yq/6000.+.5,0.).rgb,textureLod(gY,yq/1000.+.5,0.).rgb,uYv*step(max(abs(yq.x),abs(yq.y)),430.));
 ${tas ? '' : 'transformed*=uKar>0.?1.:mix(.30,1.,smoothstep(-.07,-.01,fo.g-fo.r));'}vRenk=${tas ? 'fo*(.6+.75*rs)' : 'mix(fo,mix(vec3(.30,.27,.12),vec3(.14,.20,.05),rs),.3)*(.55+.95*tac)*(.8+.4*rs)'};vDun=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>`);
    s.fragmentShader = `uniform float uKar;varying vec3 vRenk,vDun;\n` + s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;').replace('#include <map_fragment>', `diffuseColor.rgb=mix(vRenk,vec3(.30,.25,.16),uKar*.8);`); };
  m.customProgramCacheKey = () => 'ot' + tas; return m;
}

/* yakın, orta, uzak model ve geçiş uzaklıkları (bitki boyunun katı) */
const MODEL = { agac: [AGAC, AGAC_ORTA, AGAC_UZAK, 11, 42, 520], orman: [CAM, CAM_ORTA, CAM_UZAK, 10, 36, 520], cali: [() => CALI(44, 1), () => CALI(11, 2), () => CALI(3, 4.2), 11, 42, 340] };
const _km = new T.Matrix4();

/* bitkilerin yere düşen gölgesi: güneş uçuş boyunca sabit olduğu için uçuş açılırken bir kez çizilir */
const GOLGE = new T.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendEquation: T.MinEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, uniforms: { uM: { value: new T.Vector3() }, uGun: ORTAK.uGun, uSiv: { value: 0 }, uEn: { value: .3 }, gur: ORTAK.gur },
  vertexShader: 'attribute vec4 bit;uniform vec3 uM,uGun;uniform float uEn;varying vec2 q,yr;void main(){vec2 g=-uGun.xz/length(uGun.xz),d=vec2(-g.y,g.x);float L=bit.w*min(4.,length(uGun.xz)/uGun.y),e=bit.w*uEn;q=position.xy;vec2 p=bit.xz-uM.xy+g*(L*.5+(L*.5+e*.6)*q.y)+d*e*1.25*q.x;yr=p;gl_Position=vec4(p/uM.z,0.,1.);}',
  fragmentShader: 'uniform float uSiv;uniform sampler2D gur;varying vec2 q,yr;void main(){float u=q.y*.5+.5,n=texture2D(gur,yr/9.).r-.5,r;if(uSiv>.5)r=abs(q.x)/max(.03,(1.-u)*.95)+smoothstep(.88,1.,u);else{vec2 k=vec2(q.x,(q.y-.18)/.82);r=min(length(k),max(abs(q.x)*7.,step(.18,q.y)*9.));}gl_FragColor=vec4(vec3(1.-.86*(1.-smoothstep(.62,1.02,r+n*.7))),1.);}' });
export class Arazi {
  constructor(sahne, an, w) {
    this.s = sahne; this.an = an; this.w = w; this.gol = new T.WebGLRenderTarget(4096, 4096, { format: T.RedFormat, depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); this.kok = new T.Group(); sahne.add(this.kok); this.p = null; const bos = new T.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); bos.needsUpdate = true; this.bos = bos;
    ORTAK.gW.value = bos; this.U = { gW: ORTAK.gW, gO: { value: bos }, gY: { value: bos }, uYv: { value: 0 }, yO: { value: bos }, yW: { value: bos }, gB: { value: bos }, uBg: { value: 0 }, dA: { value: bos }, dB: { value: bos }, uGen: ORTAK.uGen, uMer: ORTAK.uMer, uKar: { value: 0 }, uGuz: { value: 0 }, uCiplak: { value: 0 }, uSu: { value: -1e5 }, uTur: { value: 0 }, uKam: { value: new T.Vector3() }, uOdak: { value: new T.Vector3() }, uOt: { value: new T.Vector2() }, uZ: { value: 0 }, uAlan: { value: new T.Vector4() }, uIs: { value: new T.Vector4() }, uMor: { value: new T.Color('#B5126B') } };
    this.mat = new T.MeshLambertMaterial(); this.mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, ORTAK, this.U);
      s.vertexShader = 'uniform vec2 uMer;varying vec3 vDun;varying vec2 vYer;\n' + s.vertexShader.replace('#include <project_vertex>', 'vDun=(modelMatrix*vec4(transformed,1.)).xyz;vYer=vec2(position.x,-position.z);\n#include <project_vertex>');
      s.fragmentShader = HAVA + `uniform sampler2D gO,gY,yO,yW,dA,dB,gB;uniform float uBg,uYv,uKar,uGuz,uCiplak,uSu,uTur,uZ;uniform vec4 uAlan,uIs;uniform vec3 uMor;varying vec3 vDun;varying vec2 vYer;float islak=0.,lq=0.;vec3 egim=vec3(0.);float kaya=0.;vec4 yz=vec4(0.,0.,1.,1.);
vec4 ay2(sampler2D s,vec2 q,vec2 gx,vec2 gy,float m){const mat2 D=mat2(.79,.61,-.61,.79);vec4 a=textureGrad(s,q/1.9,gx/1.9,gy/1.9);vec4 b=textureGrad(s,D*q/2.7+.37,D*gx/2.7,D*gy/2.7);b.rg=(b.rg-.5)*D+.5;return mix(a,b,smoothstep(.35,.65,m+(b.a-a.a)*.35));}
\n` + s.fragmentShader
        .replace('#include <map_fragment>', `vec2 q=vYer,qx=dFdx(q),qy=dFdy(q);/* dallardaki dokular katı elle seçilerek okunur; türevli okuma olsaydı ekran kartı bütün dalları her pikselde çalıştırırdı */lq=8.+log2(max(1e-6,max(length(qx),length(qy))));float mk=max(abs(q.x),abs(q.y)),us=length(vDun-cameraPosition);
 vec4 g1=texture2D(gur,q/2.3),g2=texture2D(gur,q.yx/13.7+.3),g3=texture2D(gur,q/88.+.6);
 /* fotoğrafın piksel sınırları yakında doğal girintilere bölünür */
 vec2 p=q+((g1.ra-.5)*.7+(g2.ra-.5)*1.3)*exp(-us/90.)*(uYv>.5&&mk<430.?.45:1.);vec3 c=vec3(0.);const vec3 PR=vec3(.3,.6,.1);
 if(mk>2450.)c=textureGrad(gW,p/uGen+.5,qx/uGen,qy/uGen).rgb;
 if(mk<2950.){vec2 u=p/6000.+.5,gx=qx/6000.,gy=qy/6000.;vec3 a=textureGrad(gO,u,gx,gy).rgb;if(us<900.){vec3 b=textureLod(gO,u,4.2).rgb;a=mix(a,b*dot(a,PR)/max(.01,dot(b,PR)),.8*(1.-smoothstep(500.,900.,us)));}c=mix(c,a,1.-smoothstep(2450.,2950.,mk));
  if(uYv>.5&&mk<490.){u=p/1000.+.5;gx=qx/1000.;gy=qy/1000.;a=textureGrad(gY,u,gx,gy).rgb;if(us<400.){vec3 b=textureLod(gY,u,5.).rgb;a=mix(a,b*dot(a,PR)/max(.01,dot(b,PR)),.85*(1.-smoothstep(200.,400.,us)));}c=mix(c,a,1.-smoothstep(380.,490.,mk));}}
 /* yüzey ışığı; fotoğraftaki açık koyu farkından küçük kabartı */
 {vec2 h=vec2(q.x,-q.y);float k=smoothstep(2500.,2950.,mk);float lm=log2(max(1e-6,max(length(qx),length(qy))));if(k<1.)yz=textureLod(yO,h/6000.*(384./385.)+.5,lm-3.96);if(k>0.)yz=mix(yz,textureLod(yW,h/uGen*(384./385.)+.5,lm-log2(uGen/385.)),k);}
 /* dik yamaçlar: kaya kırıkları. Üç ölçekte eğim, uzaktan görülecek kadar büyük olanı en son söner */
 {float eg=length(yz.xy);kaya=smoothstep(.16,.52,eg);if(kaya>.01){vec2 k1=textureLod(gur,q/210.,lq-7.7).ra-.5,k2=textureLod(gur,q.yx/63.+.4,lq-6.).ar-.5,k3=textureLod(gur,q/17.,lq-4.1).ra-.5;vec2 k=k1*1.1+k2*.95+k3*.7;egim+=vec3(k.x,0.,k.y)*kaya*(1.-.6*uKar);c*=1.+kaya*(k1.x*.5+k2.y*.45+k3.x*.35)*(1.-uKar);}}
 if(us<1600.&&uKar<.01&&uTur>.5){bool yk=uYv>.5&&mk<430.;float e=yk?1.1:3.2,B=yk?1000.:6000.,l0=dot(c,PR);vec2 u=p/B+.5;vec3 a0,a1,a2;if(yk){a0=textureLod(gY,u,1.).rgb;a1=textureLod(gY,u+vec2(e/B,0.),1.).rgb;a2=textureLod(gY,u+vec2(0.,e/B),1.).rgb;}else{a0=textureLod(gO,u,.6).rgb;a1=textureLod(gO,u+vec2(e/B,0.),.6).rgb;a2=textureLod(gO,u+vec2(0.,e/B),.6).rgb;}vec2 k=vec2(dot(a1-a0,PR),dot(a2-a0,PR))*1.7;k=k/max(.04,l0);k*=smoothstep(.05,.16,length(k));k=clamp(k*.55,-.6,.6)*(1.-smoothstep(700.,1600.,us));egim+=vec3(-k.x,0.,k.y);}
 float yo=exp(-us/420.);if(uTur<.5){float c2=textureLod(gur,q/23.+g2.ra*.03,lq-4.5).g;c*=mix(.86,1.,smoothstep(.01,.05,c2))*(.95+.10*g2.r);}else{c*=1.+(uTur<1.5?.42:.55)*((g2.r-.5)*.6*yo+(g3.a-.5)*.3);if(uTur>1.5)c=mix(c,c*vec3(1.13,1.02,.72),smoothstep(.52,.8,g2.a)*.22);}
 if(us<130.){float f=1.-smoothstep(30.,130.,us),yes=uTur<.5?1.:uTur<1.5?0.:smoothstep(-.085,-.01,c.g-c.r+(g2.r-.5)*.04);/* yakında taş ve çatlak gerçekten çukur ve tümsek: bakış ışını yüzeyin içinde ilerletilir */
  float pf=(1.-smoothstep(16.,48.,us))*(1.-uKar),pk=uTur<.5?.30:1.;vec2 q0=q;if(pf>0.){vec3 bv=(cameraPosition-vDun)/us;vec2 pv=vec2(bv.x,-bv.z)/max(bv.y,.30)*.085*pf*pk*min(uKb,1.6);float h=.6;for(int i=0;i<3;i++){h=mix(h,uTur<.5?textureGrad(dB,q/1.9,qx/1.9,qy/1.9).a:textureGrad(dA,q/1.9,qx/1.9,qy/1.9).a,.8);q=q0-pv*(1.-h);}}
  vec4 a=vec4(.5),b=vec4(.5);if(yes<.98)a=ay2(dA,q,qx,qy,g3.r+g2.a-.5);if(yes>.02)b=ay2(dB,q,qx,qy,g3.r+g2.a-.5);float w=smoothstep(.35,.65,yes+(b.a-a.a)*.4*step(.02,yes)*step(yes,.98));vec4 y=mix(a,b,w);
  /* her taş kendi gölgesini düşürür */if(pf>0.){vec2 gy=vec2(uGun.x,-uGun.z)*.055/max(.3,uGun.y);float h2=uTur<.5?textureGrad(dB,(q+gy)/1.9,qx/1.9,qy/1.9).a:textureGrad(dA,(q+gy)/1.9,qx/1.9,qy/1.9).a;c*=1.-min(.8,.42*uKb)*pf*pk*smoothstep(.10,.42,h2-y.a);}
  c*=mix(1.,(1.+(y.b-.5)*(uTur<.5?1.5:1.35))*(.62+.62*smoothstep(0.,.75,y.a)),f);egim+=vec3(-(y.r-.5),0.,y.g-.5)*2.*f*(1.-uKar);if(uKar>0.)egim+=vec3(-(textureLod(gur,(q+vec2(.05,0.))/5.,lq-2.3).r-textureLod(gur,q/5.,lq-2.3).r),0.,textureLod(gur,(q+vec2(0.,.05))/5.,lq-2.3).r-textureLod(gur,q/5.,lq-2.3).r)*f*3.;}
 if(us>45.&&us<1500.&&uTur>.5&&uKar<.01){const mat2 D=mat2(.6,.8,-.8,.6);float f=smoothstep(45.,140.,us)*(1.-smoothstep(700.,1500.,us)),l=log2(us/90.),l0=floor(max(l,0.)),fk=clamp(l-l0,0.,1.),o1=6.5*exp2(l0),o2=o1*2.;vec2 e=D*q,ex=D*qx,ey=D*qy;vec4 a=textureGrad(dA,e/o1,ex/o1,ey/o1),b=textureGrad(dA,e/o2+.31,ex/o2,ey/o2),y=mix(a,b,fk);c*=mix(1.,.55+.9*y.b*(.62+.62*smoothstep(0.,.75,y.a)),f*.75);egim+=vec3(-(y.r-.5),0.,y.g-.5)*1.5*f;}
 float is=length(vDun.xz-uIs.xy)/max(uIs.z,.01);c*=mix(1.,.34+.3*g1.r,uIs.w*(1.-smoothstep(.25,1.,is+(g1.r-.5)*.5)));
 float lm=dot(c,vec3(.25,.65,.1));c=mix(c,mix(vec3(lm)*vec3(1.35,1.02,.66),c,.35),max(uCiplak,uGuz*.5)*.8);
 islak=1.-smoothstep(.15,.7,vDun.y-uSu);c=mix(c,vec3(.018,.045,.058),islak*.75);
 {float kn=smoothstep(.455,.496,mk/uGen);if(kn>0.)c=mix(c,kutup(q,.5),kn);}
 float ks=uKar*(1.-islak)*smoothstep(.03,.13,lm+(g2.r-.5)*.09+(g3.r-.5)*.05)*(1.-.75*smoothstep(.70,.84,g1.b)*step(uTur,2.5));c=mix(c,vec3(.72,.755,.82)*(.90+.12*g2.r+.10*(g3.r-.5)+.05*(g1.b-.5)),ks);diffuseColor.rgb=c;`)
        .replace('#include <normal_fragment_maps>', `normal=normalize(mat3(viewMatrix)*(normalize(vec3(-yz.x*1.2,1.,-yz.y*1.2))+egim*(1.-islak)*uKb));`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n {float bg=1.;{vec2 h=vec2(vYer.x,-vYer.y);if(uBg>0.&&max(abs(h.x),abs(h.y))<uBg)bg=mix(textureGrad(gB,h/(2.*uBg)+.5,qx/(2.*uBg),qy/(2.*uBg)).r,1.,uKar*.25);}float gl=uGk*mix(.10,1.,smoothstep(0.,1.,yz.z))*golB(vDun.xz)*bg,a=yz.w*yz.w*sqrt(yz.w)*(.72+.28*bg);reflectedLight.directDiffuse*=gl;reflectedLight.indirectDiffuse*=a;}`)
        .replace('#include <opaque_fragment>', `{vec3 bk=normalize(vDun-cameraPosition);float us_=length(vDun-cameraPosition);if(islak>.01){vec2 dl=(textureLod(gur,vYer/31.,lq-5.).ra+textureLod(gur,vYer/7.,lq-2.8).ar-1.)*exp(-length(vDun-cameraPosition)/260.)+(textureLod(gur,vYer.yx/610.+.2,lq-9.2).ra-.5)*.5;dl+=(textureLod(gur,vYer/19.+uZ*vec2(.021,.013),lq-4.2).ra+textureLod(gur,vYer.yx/11.-uZ*vec2(.017,.023),lq-3.5).ar-1.)*exp(-length(vDun-cameraPosition)/900.);vec3 sn=normalize(vec3(dl.x*.05,1.,dl.y*.05));vec3 yn=reflect(bk,sn);yn.y=abs(yn.y);float F=.02+.98*pow(1.-max(0.,-dot(bk,sn)),5.);float yac;vec3 ys=dagR(vDun,yn,bulutla(gokR(yn),yn,yac));float pn=textureLod(gur,vYer/3.7+uZ*.05,lq-1.9).b*textureLod(gur,vYer/5.3-uZ*.04,lq-2.4).b,gs=max(0.,dot(yn,uGun));/* güneşin sudaki pırıltı yolu */outgoingLight=mix(outgoingLight,outgoingLight*(1.-F)+ys*F+uGunR*(pow(gs,420.)*3.+pow(gs,42.)*(.10+5.*smoothstep(.36,.62,pn)*exp(-us_/2600.)))*yac,islak);}
outgoingLight=pusla(outgoingLight,cameraPosition,vDun);
}\n#include <opaque_fragment>`)
        .replace('#include <tonemapping_fragment>', `#include <tonemapping_fragment>\n if(uAlan.w>0.){float d=length(vDun.xz-uAlan.xy),w=max(fwidth(d),1e-3);gl_FragColor.rgb=mix(gl_FragColor.rgb,uMor,(1.-smoothstep(uAlan.z-w,uAlan.z,d))*.20*uAlan.w);gl_FragColor.rgb=mix(gl_FragColor.rgb,uMor,(1.-smoothstep(1.3*w,2.3*w,abs(d-uAlan.z)))*step(w,uAlan.z*.3));}gl_FragColor.a=0.;/* zemin işareti: kenar yumuşatma ince dokuya dokunmasın */`); };
    this.uUz = { yU: { value: bos } }; this.uMat = new T.MeshLambertMaterial(); this.uMat.onBeforeCompile = (s) => { Object.assign(s.uniforms, ORTAK, { uKar: this.U.uKar, uGuz: this.U.uGuz, uCiplak: this.U.uCiplak, uTur: this.U.uTur }, this.uUz);
      s.vertexShader = 'varying vec3 vDun;varying vec2 vYer,vKu;\n' + s.vertexShader.replace('#include <project_vertex>', `{vec2 k=(modelMatrix*vec4(transformed,1.)).xz-cameraPosition.xz;transformed.y-=dot(k,k)/${RYK.toFixed(1)}*smoothstep(17000.,36000.,length(position.xz));}vDun=(modelMatrix*vec4(transformed,1.)).xyz;vYer=vec2(position.x,-position.z);vKu=uv;\n#include <project_vertex>`);
      s.fragmentShader = HAVA + `uniform sampler2D yU;uniform float uKar,uGuz,uCiplak,uTur;varying vec3 vDun;varying vec2 vYer,vKu;float su=0.;vec3 egim=vec3(0.);vec4 yz=vec4(0.,0.,1.,1.);\n` + s.fragmentShader
        .replace('#include <map_fragment>', `vec2 q=vYer;if(max(abs(q.x),abs(q.y))<uGen*.4985)discard;vec3 c=texture2D(gU,vKu).rgb;yz=texture2D(yU,vec2(vKu.x+.5/1024.,(vKu.y*159.+.5)/160.));su=suMu(c);float eg=length(yz.xy),kaya=smoothstep(.07,.34,eg);
 /* sırt ve dere yatakları: yükseklik verisinin çözünürlüğü altındaki kabartı */
 vec2 k1=texture2D(gur,q/3100.).ra-.5,k2=texture2D(gur,q.yx/1150.+.3).ar-.5,k3=texture2D(gur,q/390.+.7).ra-.5,k=k1*1.0+k2*.9+k3*.6;egim=vec3(k.x,0.,k.y)*(.04+kaya)*(1.-su);
 {float l0=dot(c,vec3(.3,.6,.1));vec2 d=vec2(1./4096.,1./640.);vec2 g=vec2(dot(texture2D(gU,vKu+vec2(d.x,0.)).rgb,vec3(.3,.6,.1)),dot(texture2D(gU,vKu+vec2(0.,d.y)).rgb,vec3(.3,.6,.1)))-l0;g=clamp(g/max(.05,l0)*.8,-.4,.4);float r=length(q);vec2 e=q/r;egim+=vec3(-(g.x*e.y+g.y*e.x),0.,(g.y*e.y-g.x*e.x))*(1.-su)*.8;}
 c*=1.+(k1.x*.30+k2.y*.30+k3.x*.24)*(.25+kaya)*(1.-su);
 float lm=dot(c,vec3(.25,.65,.1));c=mix(c,mix(vec3(lm)*vec3(1.35,1.02,.66),c,.35),max(uCiplak,uGuz*.5)*.8*(1.-su));
 float ks=uKar*(1.-su)*smoothstep(.02,.10,lm+k2.x*.07+.02);c=mix(c,vec3(.70,.74,.81),ks*(.72+.28*k1.y));diffuseColor.rgb=c;`)
        .replace('#include <normal_fragment_maps>', 'normal=normalize(mat3(viewMatrix)*(normalize(vec3(-yz.x*1.35,1.,-yz.y*1.35))+egim*uKb));')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directDiffuse*=uGk*mix(.08,1.,yz.z)*golB(vDun.xz);reflectedLight.indirectDiffuse*=yz.w;')
        .replace('#include <opaque_fragment>', `{vec3 bk=normalize(vDun-cameraPosition);if(su>.01){vec3 yn=vec3(bk.x,max(abs(bk.y),.02),bk.z);float ac;vec3 ys=bulutla(gokR(yn),yn,ac);float F=.03+.80*pow(1.-abs(bk.y),5.),gs=max(0.,dot(normalize(yn+vec3((k2.x+k3.x)*.05,0.,(k2.y+k3.y)*.05)),uGun));outgoingLight=mix(outgoingLight,outgoingLight*(1.-F)+ys*F+uGunR*(pow(gs,160.)*.9+pow(gs,24.)*.10)*ac,su);}outgoingLight=pusla(outgoingLight,cameraPosition,vDun);outgoingLight=mix(outgoingLight,gokR(vec3(bk.x,.012,bk.z)),.5*smoothstep(105000.,130000.,length(vYer)));}\n#include <opaque_fragment>`)
        .replace('#include <tonemapping_fragment>', '#include <tonemapping_fragment>\n gl_FragColor.a=0.;'); };
    this.zem = null; this.uzk = []; this.bit = []; this.ort = []; this.O = new T.Object3D(); const rs = sayac(77); this.otK = Float32Array.from({ length: OT_N * 4 }, rs);
  }
  /** Rampaya göre yükseklik, metre. x doğu, z güney (sahne eksenleri) */
  yuk(x, z) { return this.p ? this.p.yuk(x - this.mx, this.mz - z) - this.kot : 0; }
  kur(p, u, L) {
    this.temizle(); this.p = p; const U = this.U, j = p.j, m = u.yerM; this.mx = m[0]; this.mz = -m[1]; this.kot = p.yuk(u.rampa[0] - m[0], u.rampa[1] - m[1]); const Y = YERLER[u.yer], ay = +(u.ad.match(/\d{4}-?(\d\d)-?\d\d/)?.[1] ?? 7);
    U.gW.value = p.gW; U.gO.value = p.gO; U.gY.value = p.gY ?? this.bos; if (!p.gun || p.gun.distanceTo(ORTAK.uGun.value) > .01) { p.gun = ORTAK.uGun.value.clone(); p.yO?.dispose(); p.yW?.dispose(); p.yO = isikDokusu(p.d1, j.n1, j.orta, p.gun); p.yW = isikDokusu(p.d2, j.n2, j.genis, p.gun); } U.yO.value = p.yO; U.yW.value = p.yW; U.uYv.value = p.gY ? 1 : 0; U.uGen.value = j.genis; U.uMer.value.set(this.mx, this.mz); U.uKar.value = KAR[u.i] ? Math.min(1, .55 + KAR[u.i] / 30) : 0; U.uSu.value = j.su == null ? -1e5 : j.su - this.kot; U.uTur.value = Y.yuzey; U.uCiplak.value = Y.mevsim && (ay >= 11 || ay <= 4) ? 1 : 0; U.uGuz.value = Y.mevsim && ay === 10 ? 1 : 0; U.uIs.value.set(u.rampa[0], -u.rampa[1], L * .55, .8);
    this.zem = new T.Group(); this.zem.position.set(this.mx, -this.kot, this.mz); for (const g of p.g) { const m = new T.Mesh(g, this.mat); m.receiveShadow = true; m.layers.set(ARKA); this.zem.add(m); } this.kok.add(this.zem);
    if (p.uz) { const z = p.uz; if (!z.gun || z.gun.distanceTo(ORTAK.uGun.value) > .01) { z.gun = ORTAK.uGun.value.clone(); z.yU?.dispose(); z.yU = uzakIsik(z, z.gun); } ORTAK.gU.value = z.gU; ORTAK.uUf.value = z.uT; ORTAK.uPol.value.set(z.j.r0, z.ln); this.uUz.yU.value = z.yU; for (const g of z.G) { const m = new T.Mesh(g, this.uMat); m.position.copy(this.zem.position); m.layers.set(UZAK); m.renderOrder = 1; this.kok.add(m); this.uzk.push(m); } }
    this.rpx = u.rampa[0]; this.rpz = -u.rampa[1]; U.uBg.value = 0; if (j.bn) this.bitkiKur(p); [U.dA.value, U.dB.value] = AYRINTI[Y.yuzey].map(ayrinti); this.otX = this.otZ = 1e9; this.rx = u.rampa[0]; this.rz = -u.rampa[1]; this.rL = L * .3;
    this.ort = (p.duz ? [] : Y.yuzey === 1 ? [true] : Y.yuzey === 2 ? [false] : Y.yuzey === 3 ? [false, true] : []).map((tas) => { const m = new T.InstancedMesh(tas ? isaretle(new T.DodecahedronGeometry(1, 0).deleteAttribute('uv'), 1) : mergeVertices(otGeo()), otMat(U, tas), OT_N); m.frustumCulled = false; m.receiveShadow = true; m.visible = false; m.count = tas ? (Y.yuzey === 1 ? 1800 : 700) : U.uKar.value ? 1300 : U.uCiplak.value ? 4000 : OT_N; m.userData.tas = tas; this.kok.add(m); return m; });
  }
  bitkiKur(p) {
    const b = p.b, N = p.j.bn, tur = p.j.tur, rs = sayac(9), O = this.O; const kur = MODEL[tur], K = this.bK = new Float32Array(N * 16), S = this.bS = new Float32Array(N * 4); let q = 0;
    for (let i = 0; i < N; i++) { const e = b[i * 3] / 10, n = b[i * 3 + 1] / 10, s = b[i * 3 + 2] / 100, w = .8 + rs() * .45, a = rs() * 6.283; if (Math.hypot(this.mx + e - this.rpx, this.mz - n - this.rpz) < (tur === 'cali' ? 4 : 34)) continue; O.position.set(this.mx + e, p.yuk(e, n) - this.kot - s * .015, this.mz - n); O.rotation.set(0, a, 0); O.scale.set(s * w, s, s * w); O.updateMatrix(); K.set(O.matrix.elements, q * 16); S.set([O.position.x, O.position.y + s * .5, O.position.z, s], q * 4); q++; }
    { const H = tur === 'cali' ? 520 : 2950, g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('bit', new T.InstancedBufferAttribute(S.map((v, i) => i % 4 === 1 ? 0 : v), 4)); g.instanceCount = q; const m = new T.Mesh(g, GOLGE), s = new T.Scene(), w = this.w, e = w.getRenderTarget(), c = w.getClearColor(new T.Color()), al = w.getClearAlpha(); GOLGE.side = T.DoubleSide; GOLGE.uniforms.uM.value.set(this.mx, this.mz, H); GOLGE.uniforms.uSiv.value = tur === 'orman' ? 1 : 0; GOLGE.uniforms.uEn.value = tur === 'orman' ? .17 : tur === 'agac' ? .32 : .8; m.frustumCulled = false; s.add(m); w.setRenderTarget(this.gol); w.setClearColor('#ffffff', 1); w.clear(); if (q) w.render(s, new T.Camera()); w.setClearColor(c, al); w.setRenderTarget(e); g.dispose(); this.U.gB.value = this.gol.texture; this.U.uBg.value = q ? H : 0; }
    this.bN = q; this.bE = kur.slice(3); const mt = bitkiMat(this.U, tur); for (let k = 0; k < 3; k++) { const m = new T.InstancedMesh(mergeVertices(kur[k]()), mt, q); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.count = 0; m.frustumCulled = false; this.kok.add(m); this.bit.push(m); }
  }
  /* görüş alanındaki bitkileri uzaklığa göre üç modele dağıtır */
  bitkiSec(k) {
    if (!this.bit.length) return; /* hareket sürerken iki karede bir, kenar payıyla seçilir */ this.bTur = (this.bTur ?? 0) + 1; if (this.bAn && this.bTur & 1 && !this.bZor) return; const an = _km.multiplyMatrices(k.projectionMatrix, k.matrixWorldInverse).elements; if (this.bAn && an.every((v, i) => Math.abs(v - this.bAn[i]) < 1e-6)) return; this.bAn = an.slice(); const [A, B, C, F] = [[0, 1], [0, -1], [1, 1], [1, -1]].map(([j, g]) => { const v = [0, 1, 2, 3].map((i) => an[3 + i * 4] + g * an[j + i * 4]), u = Math.hypot(v[0], v[1], v[2]); return v.map((x) => x / u); });
    const S = this.bS, K = this.bK, n = [0, 0, 0], H = this.bit.map((m) => m.instanceMatrix.array), E = this.bE, c = k.position;
    for (let i = 0; i < this.bN; i++) { const x = S[i * 4], y = S[i * 4 + 1], z = S[i * 4 + 2], b0 = S[i * 4 + 3], us = Math.hypot(x - c.x, y - c.y, z - c.z); if (us > E[2] * b0) continue; const s = b0 + us * .035; if (A[0] * x + A[1] * y + A[2] * z + A[3] < -s || B[0] * x + B[1] * y + B[2] * z + B[3] < -s || C[0] * x + C[1] * y + C[2] * z + C[3] < -s || F[0] * x + F[1] * y + F[2] * z + F[3] < -s) continue; const u = us / b0, m = u < E[0] ? 0 : u < E[1] ? 1 : 2, h = H[m], a = n[m]++ * 16, b = i * 16; for (let j = 0; j < 16; j++) h[a + j] = K[b + j]; }
    this.bit.forEach((m, i) => { m.count = n[i]; m.visible = n[i] > 0; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n[i] * 16); m.instanceMatrix.needsUpdate = true; }); this.bSay = n;
  }
  /** Her karede: kamera ve odak. uzak: kameranın odağa uzaklığı */
  ciz(k, odak, uzak, z) {
    const kam = k.position; this.bitkiSec(k); const U = this.U; U.uKam.value.copy(kam); U.uOdak.value.copy(odak); U.uZ.value = z; if (!this.ort.length) return; const yer = this.yuk(odak.x, odak.z), gor = uzak < 42 && odak.y - yer < 30; for (const m of this.ort) m.visible = gor; if (!gor) return;
    if (Math.hypot(odak.x - this.otX, odak.z - this.otZ) > 2.5) { this.otX = odak.x; this.otZ = odak.z; U.uOt.value.set(odak.x, odak.z); const R = OT_R, K = this.otK, O = this.O, sar = (r, c) => { const a = c - R, w = 2 * R; return a + ((r * w - a) % w + w) % w; };
      for (const m of this.ort) { const tas = m.userData.tas, f = tas ? 1 : 0; for (let i = 0; i < m.count; i++) { const x = sar((K[i * 4] + f * .37) % 1, odak.x), y = sar((K[i * 4 + 1] + f * .61) % 1, odak.z), q = K[i * 4 + 2], s = Math.hypot(x - this.rx, y - this.rz) < this.rL ? 0 : tas ? .012 + .07 * q ** 5 : .09 + .22 * q * q; O.position.set(x, this.yuk(x, y) - (tas ? s * .25 : .01), y); O.rotation.set(tas ? q * 3 : 0, K[i * 4 + 3] * 6.283, 0); O.scale.set(tas ? s : s * 1.3, tas ? s * .6 : s, tas ? s * .8 : s * 1.3); O.updateMatrix(); m.setMatrixAt(i, O.matrix); } m.instanceMatrix.needsUpdate = true; } }
  }
  temizle() { if (this.zem) this.zem.removeFromParent(); for (const m of this.uzk) m.removeFromParent(); this.uzk = []; for (const m of [...this.bit, ...this.ort]) if (m) { m.geometry.dispose(); gerecSil(m.material); m.dispose(); m.removeFromParent(); } this.bit = []; this.bAn = null; this.ort = []; this.p = null; }
}
