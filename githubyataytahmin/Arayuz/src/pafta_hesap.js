/* 2D harita zemininin ağır hazırlığı: görüntüleri açıp tonlar, eşyükselti eğrilerini çıkarır.
   Arka plandaki işçide çalışır, arayüz bu sırada akmaya devam eder. İşçi açılamazsa aynı kod sayfada çalışır. */
import { bayt, coz, orn } from './coz.js';
import { HR as R } from './renk.js';

const resim = (s) => createImageBitmap(new Blob([bayt(s)], { type: 'image/webp' }));
const tuval = (w, h) => typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
const AR = [1, 2, 5, 10, 20, 50, 100, 200];

/* rampanın çevresindeki karanın ortanca açıklığı: göl gibi geniş koyu yüzeyler ölçüyü bozmasın */
function aciklik(b) { const n = 48, c = tuval(n, n), g = c.getContext('2d', { willReadFrequently: true }), w = b.width; g.drawImage(b, w * .2, w * .2, w * .6, w * .6, 0, 0, n, n); const d = g.getImageData(0, 0, n, n).data, L = []; for (let i = 0; i < d.length; i += 4) L.push((d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255); return L.sort((x, y) => x - y)[(L.length * .6) | 0]; }
/* doğal renkler korunur, yalnız her yer aynı açıklığa getirilir: beyaz çizgiler koyu ormanda da açık çölde de okunur. yum: kenarın eridiği pay */
const parlak = (y) => Math.min(1.5, (.43 + .55 * Math.max(0, y - .45)) / y);
function tonla(b, y, yum) {
  const W = b.width, H = b.height, c = tuval(W, H), g = c.getContext('2d');
  g.filter = `brightness(${parlak(y).toFixed(2)}) contrast(1.12) saturate(1.05)`; g.drawImage(b, 0, 0); g.filter = 'none';
  g.globalAlpha = .12; g.fillStyle = R.zemin; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
  if (yum) { g.globalCompositeOperation = 'destination-in'; for (const [x, z] of [[W, 0], [0, H]]) { const d = g.createLinearGradient(0, 0, x, z); d.addColorStop(0, 'transparent'); d.addColorStop(yum, '#000'); d.addColorStop(1 - yum, '#000'); d.addColorStop(1, 'transparent'); g.fillStyle = d; g.fillRect(0, 0, W, H); } }
  b.close(); return c.transferToImageBitmap ? c.transferToImageBitmap() : c;
}

/* eşyükselti eğrileri: yürüyen kareler, parçalar uç uca eklenir. z: n × n yükseklik, satır 0 kuzey */
function egriler(z, n, boy, taban, ara, enaz) {
  const h = boy / (n - 1), L = []; let a = 1e9, b = -1e9; for (const v of z) { if (v < a) a = v; if (v > b) b = v; }
  for (let s = Math.ceil((a + taban) / ara); s * ara - taban < b; s++) {
    const v = s * ara - taban + 1e-4, K = new Map(), ek = (p, q) => { (K.get(p) ?? K.set(p, []).get(p)).push(q); (K.get(q) ?? K.set(q, []).get(q)).push(p); };
    for (let y = 0; y < n - 1; y++) for (let x = 0, i = y * n; x < n - 1; x++, i++) {
      const A = z[i] > v, B = z[i + 1] > v, C = z[i + n + 1] > v, D = z[i + n] > v; if (A === B && B === C && C === D) continue;
      const k = []; if (A !== B) k.push(i * 2); if (B !== C) k.push((i + 1) * 2 + 1); if (C !== D) k.push((i + n) * 2); if (D !== A) k.push(i * 2 + 1); ek(k[0], k[1]); if (k.length === 4) ek(k[2], k[3]);
    }
    const nok = (k) => { const i = k >> 1, x = i % n, y = (i / n) | 0, j = k & 1 ? i + n : i + 1, t = (v - z[i]) / (z[j] - z[i]); return [(x + (k & 1 ? 0 : t)) * h - boy / 2, (y + (k & 1 ? t : 0)) * h - boy / 2]; };
    const gez = new Set(), yuru = (k0) => { const P = []; let k = k0; while (k != null) { gez.add(k); P.push(nok(k)); k = K.get(k).find((q) => !gez.has(q)); } if (P.length > 2 && K.get(k0).length === 2 && Math.hypot(P[0][0] - P.at(-1)[0], P[0][1] - P.at(-1)[1]) < 2 * h) P.push(P[0]); return P; };
    for (const uc of [true, false]) for (const [k, q] of K) if (!gez.has(k) && (!uc || q.length === 1)) { const P = yuru(k); let u = 0; for (let i = 1; i < P.length; i++) u += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (u >= enaz) L.push({ P, u, kot: Math.round(s * ara), ana: s % 5 === 0 }); }
  }
  return L;
}
/* Douglas-Peucker: çizgiden pay kadar bile ayrılmayan noktalar atılır */
function sadele(P, pay) {
  const n = P.length, tut = new Uint8Array(n); tut[0] = tut[n - 1] = 1; const Y = [[0, n - 1]]; while (Y.length) { const [a, b] = Y.pop(), [x, y] = P[a], dx = P[b][0] - x, dy = P[b][1] - y, L = Math.hypot(dx, dy); let m = pay, k = -1; for (let i = a + 1; i < b; i++) { const u = P[i][0] - x, v = P[i][1] - y, d = L > 1e-6 ? Math.abs(u * dy - v * dx) / L : Math.hypot(u, v); if (d > m) { m = d; k = i; } } if (k > 0) { tut[k] = 1; Y.push([a, k], [k, b]); } }
  return P.filter((_, i) => tut[i]);
}
/* eğriler ince ve kalın diye ikiye ayrılır; her biri x, y dizisi ve parça boyları. et: kalın eğrinin üstündeki yazılar */
function topla(L, pay) {
  const yaz = (a) => { const M = L.filter((l) => l.ana === a), Q = M.map((l) => sadele(l.P, pay)), n = Q.reduce((t, q) => t + q.length, 0), k = new Float32Array(n * 2); let i = 0; for (const q of Q) for (const [x, z] of q) { k[i++] = x; k[i++] = z; } return { k, n: Uint32Array.from(Q, (q) => q.length) }; }, et = [];
  for (const { P, u, kot, ana } of L) if (ana && P.length > 12) { const say = Math.max(1, Math.min(6, Math.floor(u / 1500))); for (let i = 0; i < say; i++) { const q = Math.floor(P.length * (i + .5) / say), p0 = P[Math.max(0, q - 3)], p1 = P[Math.min(P.length - 1, q + 3)]; let o = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]); if (Math.abs(o) > Math.PI / 2) o -= Math.sign(o) * Math.PI; et.push([P[q][0], P[q][1], o, kot]); } }
  return { ince: yaz(false), ana: yaz(true), et };
}
const aralik = (z, bol) => { const s = Float32Array.from(z).sort(), f = s[(s.length * .98) | 0] - s[(s.length * .02) | 0]; return AR.find((a) => a * bol >= f) ?? 200; };

/** metin: yerin gömülü JSON'u. ver: önce görüntüleri, sonra eğrileri alır */
export async function hazirla(metin, ver) {
  const j = JSON.parse(metin), B = await Promise.all([resim(j.gW), resim(j.gO), j.gY ? resim(j.gY) : null]), y = aciklik(B[1]);
  ver({ boy: [j.genis, j.orta, j.yakin], k: B.map((b, i) => b && tonla(b, y, [0, .06, .1][i])), duz: `rgb(${j.renk.map((v) => Math.round(Math.min(235, v * parlak(y))))})` });
  /* yakın yükseklikler iki kat sıklaştırılır, eğriler köşesiz çıkar */
  const [d1, d2] = await Promise.all([coz(j.d1), coz(j.d2)]), n = j.n1 * 2 - 1, z1 = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) z1[y * n + x] = orn(d1, j.n1, j.orta, (x / (n - 1) - .5) * j.orta, (.5 - y / (n - 1)) * j.orta);
  const z2 = Float32Array.from(d2, (v) => v / 10), a1 = Math.max(2, aralik(z1, 14)), a2 = Math.max(a1, aralik(z2, 14));
  ver({ egri: [topla(egriler(z1, n, j.orta, j.kot, a1, 260), .6), topla(egriler(z2, j.n2, j.genis, j.kot, a2, 1500), 6)] });
}
