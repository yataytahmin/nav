/* Tırmanış hızının kestirimi. Barometre türevi tek başına kullanılmaz: ses hızı civarında ve üstünde şok, basınç deliğini yanıltır.
   birlestir : ivmeölçer / cihazın süzgeçli hızı / barometre tek bir en küçük kareler çözümünde birleşir (bant Cholesky, 0,05 s adım)
   gpsUydur  : ham kaydı yalnız GPS olan uçuşlarda sabit itki + Mach'a ve hava yoğunluğuna bağlı sürükleme, GPS hız ve irtifa noktalarına uydurulur */
export const G = 9.80665;
export const ses = (h) => Math.sqrt(1.4 * 287.053 * (288.15 - 0.0065 * Math.min(11000, Math.max(0, h))));
const rho = (h) => (1 - 2.25577e-5 * Math.min(11000, Math.max(0, h))) ** 4.2559;
/* sürükleme katsayısının ses altı değere oranı */
const CD = [[0, 1], [0.75, 1], [0.9, 1.12], [1, 1.45], [1.1, 1.6], [1.3, 1.5], [1.6, 1.35], [2, 1.2], [3, 1]];
export const lerp = (T, x, c = 1) => { const n = T.length; if (x <= T[0][0]) return T[0][c]; if (x >= T[n - 1][0]) return T[n - 1][c]; let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; T[m][0] <= x ? a = m : b = m; } return T[a][c] + (T[b][c] - T[a][c]) * (x - T[a][0]) / (T[b][0] - T[a][0] || 1); };
export const surukleme = (v, h, k0) => k0 * rho(h) * lerp(CD, Math.abs(v) / ses(h)) * v * Math.abs(v);
const med = (a) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : NaN; };

/** kalkış anı: ivme (ya da cihaz hızı) kalıcı olarak yükselmeye başladığında */
export function kalkis(a) {
  const bul = (L, es, n) => { if (!L) return null; for (let q = 0; q < L.length - n; q++) if (L[q][0] < 2 && L.slice(q, q + n).every((x) => x[1] > es)) return L[q][0]; return null; };
  return bul(a.ivme, 2, 3) ?? bul(a.ivmeD, 12, 3) ?? bul(a.hizC, 4, 3);
}

/** o: {t0, ta, tepe, bar, hiz, ivme (yerçekimi çıkarılmış, m/s²), tb, kot, sm: ivme belirsizliği}; dönen: 0,05 s adımlı [[t, h]] ve hız */
export function birlestir(o) {
  const dt = 0.05, n = Math.max(20, Math.round((o.ta - o.t0) / dt)), T = (i) => o.t0 + i * (o.ta - o.t0) / n, d = (o.ta - o.t0) / n, B = 3;
  let v = o.hiz ? (t) => lerp(o.hiz, t) : null; if (!v && o.ivme) { let s = 0; const V = []; for (let i = 0; i <= n; i++) { s += lerp(o.ivme, T(i)) * d; V.push([T(i), Math.max(0, s)]); } v = (t) => lerp(V, t); }
  let by = 0, h = null; const son = (h) => { const V = []; for (let i = 0; i <= n; i++) { const a = Math.max(0, i - 1), b = Math.min(n, i + 1); V.push([T(i), (h[b] - h[a]) / ((b - a) * d)]); } return V; };
  for (let it = 0; it < 6; it++) {
    const A = Array.from({ length: n + 1 }, () => new Float64Array(B + 1)), y = new Float64Array(n + 1);
    const ekle = (i, C, z, s) => { const w = 1 / (s * s); for (let p = 0; p < C.length; p++) { if (!C[p]) continue; y[i + p] += w * C[p] * z; for (let q = 0; q <= p; q++) A[i + p][p - q] += w * C[p] * C[q]; } };
    ekle(0, [1], 0, 0.01); ekle(0, [-1 / d, 1 / d], 0, 1); ekle(n, [1], o.tepe, 0.3); ekle(n - 1, [-1 / d, 1 / d], 0, 0.5);
    for (let i = 1; i < n; i++) { const t = T(i), vk = v ? Math.abs(v(t)) : 0, hb = lerp(o.bar, t), M = vk / ses(o.kot + hb);
      /* basınç deliği hatası dinamik basınçla büyür; ses hızı civarı ve üstünde kayıt kullanılmaz */
      const sok = o.kirli?.(t) || (v && M > 0.7); ekle(i, [1], hb, sok ? 2000 : 6 + 0.05 * vk * vk / (2 * G)); }
    for (let i = 0; i < n; i++) { const t = T(i) + d / 2; if (o.hiz && !(o.hizSon < t)) { const z = lerp(o.hiz, t); ekle(i, [-1 / d, 1 / d], z, t < o.t0 + o.tb + 1 ? 6 + 0.04 * Math.abs(z) : 8 + 0.05 * Math.abs(z) + 1.5 * (t - o.t0 - o.tb)); } }
    for (let i = 1; i < n; i++) { const t = T(i); if (o.ivme && !(o.ivmeSon < t)) { const z = lerp(o.ivme, t) + (t > o.t0 + 0.3 ? by : 0); ekle(i - 1, [1 / d / d, -2 / d / d, 1 / d / d], z, o.sm ?? 6 + 0.06 * Math.abs(z)); } }
    for (let i = 0; i < n - 2; i++) { const t = T(i + 1); ekle(i, [-1, 3, -3, 1].map((x) => x / d ** 3), 0, t < o.t0 + o.tb + 0.8 || o.olay?.(t) ? 700 : 12); }
    /* bant Cholesky */
    for (let j = 0; j <= n; j++) { for (let k = Math.max(0, j - B); k <= j; k++) { let s = A[j][j - k]; for (let m = Math.max(0, j - B, k - B); m < k; m++) s -= A[j][j - m] * A[k][k - m]; A[j][j - k] = k === j ? Math.sqrt(s) : s / A[k][0]; } }
    h = new Float64Array(n + 1); for (let j = 0; j <= n; j++) { let s = y[j]; for (let k = Math.max(0, j - B); k < j; k++) s -= A[j][j - k] * h[k]; h[j] = s / A[j][0]; } for (let j = n; j >= 0; j--) { let s = h[j]; for (let k = j + 1; k <= Math.min(n, j + B); k++) s -= A[k][k - j] * h[k]; h[j] = s / A[j][0]; }
    const V = son(h); v = (t) => lerp(V, t);
    if (o.ivme && !o.ivmeSon) { const E = []; for (let t = o.t0 + o.tb + 1.5; t < o.ta - 1; t += 0.2) E.push((v(t + 0.5) - v(t - 0.5)) - lerp(o.ivme, t)); by = Math.max(-3, Math.min(3, med(E) || 0)); }
  }
  return { M: Array.from(h, (x, i) => [T(i), x]), V: son(h), by };
}

/** sabit itki + sürükleme benzetimi; dönen [[t,h,v]] kalkıştan itibaren */
export function benzet(a, k0, tb, kot, dt = 0.01) {
  let h = 0, v = 0, t = 0; const o = [[0, 0, 0]], f = (t, h, v) => (t < tb ? a : -G) - surukleme(v, kot + h, k0);
  for (let i = 1; t < 60; i++) { const k1 = f(t, h, v), vm = v + k1 * dt / 2, k2 = f(t + dt / 2, h + v * dt / 2, vm); h += vm * dt; v += k2 * dt; t += dt; if (v <= 0) break; if (i % 5 === 0) o.push([t, h, v]); } o.push([t, h, 0]); return o;
}
/** tepe irtifasını veren sabit itki ivmesi */
export function ivmeBul(tepe, k0, tb, kot) { let a = 5, b = 3000; for (let i = 0; i < 34; i++) { const m = (a + b) / 2; benzet(m, k0, tb, kot, 0.02).at(-1)[1] < tepe ? a = m : b = m; } return (a + b) / 2; }
/** alıcının irtifa süzgeci hızlı tırmanışta 1 saniyeden çok geride kaldığı için irtifaya az ağırlık verilir. P: [[t, v, h]] serbest yükselişteki GPS noktaları; k0 ve kalkış anı aranır */
export function gpsUydur(P, tepe, tb, kot) {
  let en = [1e18]; const dene = (k0) => { const a = ivmeBul(tepe, k0, tb, kot), S = benzet(a, k0, tb, kot, 0.02); const E = (t0) => P.reduce((s, [t, v, h]) => s + Math.min(9, ((lerp(S, t - t0, 2) - v) / 3) ** 2) + Math.min(9, ((lerp(S, t - t0) - h) / 150) ** 2), 0);
    let b = [1e18, 0]; for (let t0 = -6; t0 <= 2; t0 += 0.1) { const e = E(t0); if (e < b[0]) b = [e, t0]; } for (let t0 = b[1] - 0.1, c = b[1] + 0.1; t0 <= c; t0 += 0.02) { const e = E(t0); if (e < b[0]) b = [e, t0]; } if (b[0] < en[0]) en = [b[0], k0, b[1], a]; };
  for (let l = Math.log(4e-5); l < Math.log(3e-3); l += 0.12) dene(Math.exp(l)); const k = en[1]; for (let q = -0.12; q <= 0.12; q += 0.02) dene(k * Math.exp(q));
  return { k0: en[1], t0: en[2], a: en[3], hata: Math.sqrt(en[0] / P.length / 2) };
}
