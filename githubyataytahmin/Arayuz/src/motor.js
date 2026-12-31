/* WebAssembly'deki uçuş yazılımını kayıtla besler. Arayüz ve doğrulama testi aynı dosyayı kullanır. */
import nav from '../wasm/nav.mjs';

const lerpK = (T, n, x) => { let a = 0, b = n - 1; if (x <= T[0]) return [0, 0]; if (x >= T[b]) return [Math.max(0, b - 1), 1]; while (b - a > 1) { const m = (a + b) >> 1; T[m] <= x ? a = m : b = m; } return [a, (x - T[a]) / (T[b] - T[a] || 1)]; };
const gauss = (y, w, s) => { const o = new Float64Array(y.length), g = []; for (let i = -w; i <= w; i++) g.push(Math.exp(-i * i / (2 * s * s))); for (let q = 0; q < y.length; q++) { let a = 0, n = 0; for (let i = -w; i <= w; i++) { const z = q + i, L = y.length - 1; /* uçlarda ters yansıtma: başlangıç ve bitiş yerinde kalır */ const d = z < 0 ? 2 * y[0] - y[Math.min(L, -z)] : z > L ? 2 * y[L] - y[Math.max(0, 2 * L - z)] : y[z]; a += g[i + w] * d; n += g[i + w]; } o[q] = a / n; } return o; };

/** Yere değdikten sonra roketin yayına devam ettiği süre (s). Kaydı 50 m'nin üstünde biten uçuşlarda beklenmez. */
export const BEKLE = 5;

/** Kaydı 0.1 s'lik düzgün yörüngeye çevirir. Yatay konum GPS ölçümleri arasında doğrusal.
    sinir verilirse o andan sonraki yatay konumlar hiç okunmaz, son görülen hızla düz gidilir. */
export function yorunge(u, sinir = Infinity) {
  const D = 0.1, kson = u.h[u.h.length - 2], indi = u.h[u.h.length - 1] < 50, son = kson + (indi ? BEKLE : 0), N = Math.ceil((son - u.tl) / D) + 1;
  const T = new Float64Array(N), h = new Float64Array(N), e = new Float64Array(N), n = new Float64Array(N);
  const ht = [], hv = [], pt = [], pe = [], pn = [];
  for (let k = 0; k < u.tir.length; k += 4) { ht.push(u.tir[k]); hv.push(u.tir[k + 1]); pt.push(u.tir[k]); pe.push(u.tir[k + 2]); pn.push(u.tir[k + 3]); }
  for (let k = 0; k < u.h.length; k += 2) if (u.h[k] > ht[ht.length - 1]) { ht.push(u.h[k]); hv.push(u.h[k + 1]); }
  for (let k = 0; k < u.f.length; k += 6) if (u.f[k] > pt[pt.length - 1]) { pt.push(u.f[k]); pe.push(u.f[k + 1]); pn.push(u.f[k + 2]); }
  if (indi) { ht.push(son); hv.push(hv[hv.length - 1]); pt.push(kson + 0.01, son); pe.push(u.tr[0], u.tr[0]); pn.push(u.tr[1], u.tr[1]); }
  if (sinir < Infinity) {
    let m = pt.length; while (m > 1 && pt[m - 1] >= sinir) m--; pt.length = pe.length = pn.length = m; let j = m - 1; while (j > 0 && pt[m - 1] - pt[j] < 1) j--;
    const d = pt[m - 1] - pt[j], a = Math.max(0, son + 1 - pt[m - 1]); pt.push(pt[m - 1] + a + 1e-3); pe.push(pe[m - 1] + (d > 0 ? (pe[m - 1] - pe[j]) / d * a : 0)); pn.push(pn[m - 1] + (d > 0 ? (pn[m - 1] - pn[j]) / d * a : 0));
  }
  for (let i = 0; i < N; i++) {
    const t = Math.min(son, u.tl + i * D); T[i] = t;
    const [a, x] = lerpK(ht, ht.length, t); h[i] = hv[a] + ((hv[a + 1] ?? hv[a]) - hv[a]) * x;
    const [b, y] = lerpK(pt, pt.length, t); e[i] = pe[b] + ((pe[b + 1] ?? pe[b]) - pe[b]) * y; n[i] = pn[b] + ((pn[b + 1] ?? pn[b]) - pn[b]) * y;
  }
  const kes = Math.round((u.ta - u.tl) / D), mixs = (y) => { const A = gauss(y, 3, 0.9), B = gauss(y, 30, 12); return A.map((v, i) => { const k = Math.min(1, Math.max(0, (i - kes) / 20)); return v * (1 - k) + B[i] * k; }); };
  const H = mixs(h), E = mixs(e), S = mixs(n);
  const v = (Y, i) => (Y[Math.min(N - 1, i + 1)] - Y[Math.max(0, i - 1)]) / (D * (Math.min(N - 1, i + 1) - Math.max(0, i - 1)) || 1);
  const a = (Y, lim) => { const o = new Float64Array(N); for (let i = 1; i < N - 1; i++) o[i] = Math.max(-lim, Math.min(lim, (Y[i + 1] - 2 * Y[i] + Y[i - 1]) / (D * D))); return o; };
  return { D, N, son, kson, indi, T, h, e, n, hs: H, es: E, ns: S, ah: a(H, 600), ae: a(E, 60), an: a(S, 60), v };
}
export function konum(Y, t) { const x = Math.max(0, Math.min(Y.N - 1.001, (t - Y.T[0]) / Y.D)), i = Math.floor(x), k = x - i, m = (y) => y[i] + (y[i + 1] - y[i]) * k, V = (y) => Y.v(y, i) * (1 - k) + Y.v(y, i + 1) * k; return { h: m(Y.h), e: m(Y.e), n: m(Y.n), hs: m(Y.hs), es: m(Y.es), ns: m(Y.ns), vh: V(Y.hs), ve: V(Y.es), vn: V(Y.ns) }; }

/** GPS ölçümleri: rampa + tırmanış (yörüngeden) + iniş (kayıttaki gerçek ölçümler). */
export function gpsListesi(u, Y) {
  const L = []; for (let t = u.tl - 11.5; t < u.tl; t += 1) L.push([t, u.rampa[0] + 0.02 * Math.sin(t * 7), u.rampa[1] + 0.02 * Math.cos(t * 5), 0, 0, 0, 0, 0, 0, 1]);
  const t0 = u.f[0]; for (let t = Math.ceil(u.tl * 2) / 2 + 0.5; t < t0 - 0.3; t += 0.5) { const p = konum(Y, t); L.push([t, p.es, p.ns, Math.max(0, p.h), p.ve, p.vn, p.vh, p.ve, p.vn, 1]); }
  const f = u.f, n = f.length / 6; for (let k = 0; k < n; k++) {
    const q = k * 6, j = Math.max(0, k - 2) * 6, i = Math.max(0, k - 1) * 6, dt = f[q] - f[j], d1 = f[q] - f[i]; const ok = dt > 0 && dt <= 8; const pe = ok ? (f[q + 1] - f[j + 1]) / dt : 0, pn = ok ? (f[q + 2] - f[j + 2]) / dt : 0;
    const ve = f[q + 3] ?? pe, vn = f[q + 4] ?? pn; L.push([f[q], f[q + 1], f[q + 2], f[q + 5], ve, vn, d1 > 0 ? (f[q + 5] - f[i + 5]) / d1 : 0, ok ? pe : ve, ok ? pn : vn, 0, u.ga?.[k] ?? null]); }
  return L;
}

export async function motorKur() {
  const M = await nav(); const OUTN = 12;
  const pt = M._b_tt() >> 3, pr = [0, 1, 2, 3, 4, 5].map((c) => M._b_tr(c) >> 2), pft = M._b_ft() >> 3, pff = M._b_ff() >> 2, po = M._b_out() >> 2;
  let tb = M._malloc(8), u = null, Y = null, G = null, kesinti = [], surum = 0;
  const goto = (t, max = 1e9) => M._sim_goto(t, max) === 1;
  /* Yazılıma verilen yatay ivme ve üretilmiş GPS noktaları kesintiden sonrasını göremez: yumuşatma yalnız kesintiden önceki
     konumlarla yapılır, kesinti boyunca yatay ivme sıfırdır. Çizimde kullanılan gerçek yörünge (Y) değişmez. */
  const girdi = (z) => {
    const ae = Float64Array.from(Y.ae), an = Float64Array.from(Y.an); let bas = -Infinity; G = gpsListesi(u, Y);
    for (const [a, b] of z) { const K = yorunge(u, a), g = gpsListesi(u, K); for (let i = 0; i < Y.N; i++) { const t = Y.T[i]; if (t < bas || t >= b) continue; const ic = t >= a; ae[i] = ic ? 0 : K.ae[i]; an[i] = ic ? 0 : K.an[i]; } G.forEach((q, k) => { if (q[9] === 1 && q[0] >= bas && q[0] < b) G[k] = g[k]; }); bas = b; }
    M.HEAPF32.set(ae, pr[4]); M.HEAPF32.set(an, pr[5]); G.forEach((g, k) => { for (let c = 0; c < 9; c++) M.HEAPF32[pff + k * 9 + c] = g[c + 1]; });
  };
  return {
    yukle(x) {
      surum++; u = x; Y = yorunge(u); G = gpsListesi(u, Y); kesinti = [];
      M.HEAPF64.set(Y.T, pt); [Y.h, Y.e, Y.n, Y.ah, Y.ae, Y.an].forEach((a, c) => M.HEAPF32.set(a, pr[c]));
      G.forEach((g, k) => { M.HEAPF64[pft + k] = g[0]; for (let c = 0; c < 9; c++) M.HEAPF32[pff + k * 9 + c] = g[c + 1]; });
      M._sim_load(Y.N, G.length, u.tl, u.yan, u.ta, Y.son, u.rampa[0], u.rampa[1], u.log ? 1 : 0); return Y;
    },
    /** kesintiler: [[başla, bitir], ...]; değişikliğin etkilediği en erken an kendisi bulunur */
    kesintiler(L) {
      const z = [...L].sort((a, b) => a[0] - b[0]).slice(-4); let from = Infinity;
      for (let i = 0; i < Math.max(z.length, kesinti.length); i++) { const a = kesinti[i], b = z[i]; if (!a || !b) { from = Math.min(from, (a || b)[0]); break; } if (a[0] !== b[0]) { from = Math.min(a[0], b[0]); break; } if (a[1] !== b[1]) { from = Math.min(a[1], b[1]); break; } }
      kesinti = z; surum++; if (from < Infinity) { girdi(z); from -= 4; /* yumuşatma 3 s geriye uzanır */ const q = z.concat([[0, 0], [0, 0], [0, 0], [0, 0]]); M._sim_cuts(z.length, q[0][0], q[0][1], q[1][0], q[1][1], q[2][0], q[2][1], q[3][0], q[3][1], from); }
    },
    git: goto, simdi: () => M._sim_now(), kesinti: () => kesinti,
    durum() { const p = M._sim_state() >> 2, o = M.HEAPF32.subarray(p, p + 16); return { e: o[0], n: o[1], h: o[2], r: o[3], guven: !!o[4], yas: o[5], re: o[6], rn: o[7], evre: o[8], vh: o[9], surukle: !!o[10], ruzgarVar: !!o[11], nfix: o[12], hizali: !!o[13] }; },
    /** 0.1 s'lik geçmiş: i. örnek t = t0 + i/10 */
    iz() { return { surum, t0: M._sim_t0(), n: M._out_len(), adim: OUTN, v: M.HEAPF32.subarray(po, po + M._out_len() * OUTN) }; },
    bant(k) { const c = M._band(k, tb); return { n: c, e: M.HEAPF32[tb >> 2], k: M.HEAPF32[(tb >> 2) + 1] }; },
    sonGps(t) { let r = null; for (const g of G) { if (g[0] > t) break; if (!kesinti.some((k) => g[0] >= k[0] && g[0] < k[1])) r = g; } return r; },
    gps: () => G,
  };
}
