/* İniş kayıtları (data.json) + tırmanışlar (asc.json) -> src/veri/ucuslar.json
   Kullanım: node araclar/veri_hazirla.mjs <data.json> <asc.json> */
import fs from 'node:fs';
import { kalkis, birlestir, benzet, ivmeBul, gpsUydur, surukleme, ses } from './hiz_kestir.mjs';
const [dF, aF] = process.argv.slice(2), D = JSON.parse(fs.readFileSync(dF)), A = JSON.parse(fs.readFileSync(aF));
const G = 9.81;
/* ThrustCurve yanma süreleri (s); null: kayıttaki en yüksek hız anından bulunur */
const YANMA = { 0: 9.91, 22: 2.9, 1: 2.26, 3: 0.61, 4: 1.65, 10: 1.72, 15: 3.52, 16: 4.03, 21: 3.63, 24: 3.63, 25: 3.72, 55: 4.97,
  26: 1.27, 27: 1.27, 28: 2.27, 29: 2.1, 30: 1.28, 35: 2.4, 36: 1.27, 32: 1.15, 37: 2.1, 38: 1.91, 39: 2.6, 40: 6.4, 41: 2.31, 42: 2.46, 43: 2.27, 44: 1.91, 45: 1.15, 46: 1.7, 49: 2.5, 50: 3.5, 51: 3.5, 54: 1.5 }; /* 49-51: yayımlanmamış, yaklaşık */
/* birden çok yanma (kademeli roketler), kalkıştan saniye; hız kaydındaki artışlardan okundu */
const YANLAR = { 10: [[0, 1.72], [3.9, 5.2]], 54: [[0, 1.5], [2.2, 3.7]] };
/* deniz seviyesinden rampa yüksekliği, m (ses hızı ve hava yoğunluğu için) */
const KOT = { lucerne: 869, stalbans: 34, far: 626, toney: 244, santamargarida: 160, spaceport: 1388, timmins: 364, argonia: 384, bong: 244, princeton: 222 }; /* arazi.js ile aynı */
/* ivmeölçeri dolan (3: 24 g) ya da sıfır noktası bozuk (12-15) kayıtlar; bunlarda cihazın kendi hızı kullanılır */
const IVMESIZ = new Set([1, 3, 8, 12, 13, 14, 15]);
/* serbest yükselişte kilidi yerinde olan GPS noktaları (ham kayıttaki kalkış tahmininden saniye) */
const GPS_ARA = { 28: [2.5, 21], 29: [1.5, 19], 31: [3.5, 12.5], 32: [5.5, 20.5], 33: [2.5, 9.5], 34: [3.5, 10.5], 35: [3.5, 14.5], 37: [3.4, 18], 38: [6.2, 17], 39: [4.5, 17], 46: [5.5, 10.5] };
/* GPS'i tırmanışta kilitsiz kalanlar: aynı roketin öbür uçuşlarından bulunan sürükleme */
const BENZER = { 26: [35], 27: [31, 33, 34], 30: [31, 33, 34], 36: [46], 50: [51] };
/* 22: 2,8. saniyede basınç sıçrıyor, cihazın süzgeci 8. saniyeye kadar bozuk kalıyor (tepede hâlâ 224 m/s gösteriyor). İnişin 660 m'de sakin başlaması
   ve 2,7. saniyedeki 282 m / 207 m/s birlikte ancak erken açılan bir paraşütün sürüklemesiyle ve 662 m tepeyle bağdaşıyor.
   54: ikinci kademe yanarken ve hemen sonrasında barometre bozuk */
const OLAY = { 22: { hizSon: 2.7, tepe: 662, ta: -0.2, kirli: (t) => t > 2.75 && t < 8.2, olay: (t) => t > 2.5 && t < 4 }, 54: { kirli: (t) => t > 3.8 && t < 9 } };
const K0 = {};
const MODEL = new Set([26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 46, 50]); /* ~1 Hz yer GPS'i itki sırasında kilidini kaybediyor */
const RAMPA = { 19: [39.389923, -8.289731] };
/* uçuş yerleri: arazi paketinin merkezi (enlem, boylam) ve uçuşlar */
const YER = { lucerne: [34.4963, -116.9589], stalbans: [44.8249, -73.1637], far: [35.34765, -117.80905], toney: [34.89465, -86.6167], santamargarida: [39.38995, -8.28955], spaceport: [32.9395, -106.9118], timmins: [47.98687, -81.84848], argonia: [37.16884, -97.73391], bong: [42.63039, -88.17419], princeton: [41.488, -89.499] };
const YERI = (i) => i === 12 || i === 16 || i === 42 ? 'far' : i === 15 ? 'toney' : i >= 1 && i <= 14 ? 'stalbans' : i >= 17 && i <= 25 ? 'santamargarida' : i === 0 || (i >= 26 && i <= 46) ? 'lucerne' : { 47: 'spaceport', 48: 'timmins', 49: 'princeton', 50: 'princeton', 51: 'spaceport', 52: 'argonia', 53: 'bong', 54: 'princeton', 55: 'spaceport', 56: 'spaceport' }[i];
/* konumu kayıtta olmayan rampalar: 41 aynı ekibin diğer rampaları, 49-50 ham kayıttaki GPS; 16 saha merkezi */
const RAMPA_LL = { 41: [34.4963, -116.959], 49: [41.4877, -89.5063], 50: [41.4877, -89.5063] };
/* bu kayıtlarda irtifanın kendisi GPS irtifasıdır */
const GPS_IRTIFA = (i) => (i >= 26 && i <= 39) || i === 46;
const med = (a) => { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1]; };
const lerp = (T, x) => { const n = T.length; if (x <= T[0][0]) return T[0][1]; if (x >= T[n - 1][0]) return T[n - 1][1]; let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; T[m][0] <= x ? a = m : b = m; } return T[a][1] + (T[b][1] - T[a][1]) * (x - T[a][0]) / (T[b][0] - T[a][0] || 1); };
const uret = (d, i) => {
  const kot = KOT[YERI(i)]; let hizK = 'barometre', vt = 0, mt = 0; const a = A[i], h0 = d.h[1], T0 = d.h[0]; let tb = YANMA[i] ?? null, asc, ta, tl, kay = 'kayıt';
  if (a.asc && !MODEL.has(i)) {
    /* 0.1 s'ye örnekle, ortanca süzgeç + Gauss, tepeye kadar azalmayan */
    let R = []; for (let t = a.tl; t < 0; t += 0.1) R.push([t, lerp(a.asc, t)]);
    const w = 6; let M = R.map((r, q) => [r[0], q < 3 ? r[1] : med(R.slice(Math.max(0, q - w), q + w + 1).map((x) => x[1]))]);
    M = M.map((r, q) => { let s = 0, n = 0; const W = q < 12 ? 2 : 8; for (let z = Math.max(0, q - W); z <= Math.min(M.length - 1, q + W); z++) { const g = Math.exp(-((z - q) ** 2) / (W * W / 3)); s += g * M[z][1]; n += g; } return [r[0], s / n]; });
    let p = 0; M.forEach((m, q) => { if (m[1] > M[p][1]) p = q; }); const mx = M[p][1], b = 0; ta = M[p][0]; tl = a.tl;
    let c = 0; const kz = (d.ap - 0) / (mx - b); M.forEach((m, q) => { const k = Math.abs(kz - 1) < 0.08 ? kz : 1; m[1] = Math.max(0, (m[1] - b) * k); if (q <= p) { c = Math.max(c, m[1]); m[1] = c; } });
    let v0 = [0, 0]; for (let q = 4; q < p - 4; q++) { const x = (M[q + 4][1] - M[q - 4][1]) / (M[q + 4][0] - M[q - 4][0]); if (x > v0[0]) v0 = [x, M[q][0] - tl]; }
    /* zaman: kayıttaki kalkış tahmininden saniye (a.tl) */
    const kay0 = (L) => L && L.map((x) => [x[0] + a.tl, x[1]]), iv = a.ivme && !IVMESIZ.has(i) ? a.ivme.map((x) => [x[0] + a.tl, (x[1] - 1) * 9.80665]) : kay0(a.ivmeD), hz = i === 25 ? null : i === 47 || i === 48 ? null : kay0(a.hizC);
    const kk = kalkis(a), t0 = i >= 22 && i <= 24 ? tl : tl + (kk ?? 0); tl = t0; tb ??= Math.max(0.8, Math.min(12, v0[1] - (kk ?? 0)));
    /* tepe, iniş kaydının başına bitişik ve ondan 25 m'den çok yüksekse basınç sıçramasıdır (12): iniş kaydının ilk irtifası alınır */ if (ta > -1 && M[p][1] - h0 > 25 && !OLAY[i]) { p = M.length - 1; while (M[p][0] > -0.15) p--; ta = M[p][0]; M[p][1] = h0; }
    const ola = OLAY[i], BR = a.bar.map((x) => [x[0] + a.tl, x[1] * M[p][1] / mx]), BM = BR.map((x, q) => [x[0], med(BR.slice(Math.max(0, q - 3), q + 4).map((y) => y[1]))]); if (ola?.tepe) { ta = ola.ta; p = M.length - 1; while (p > 0 && M[p][0] > ta) p--; M[p][1] = ola.tepe; d.ap = ola.tepe; }
    const S = birlestir({ t0, ta, tepe: M[p][1], bar: BM, kirli: ola?.kirli && ((t) => ola.kirli(t - tl)), hiz: hz, ivme: iv, tb: YANLAR[i] ? YANLAR[i].at(-1)[1] : tb, kot, hizSon: ola?.hizSon ? tl + ola.hizSon : undefined, olay: ola?.olay && ((t) => ola.olay(t - tl)) });
    hizK = a.ivme && !IVMESIZ.has(i) ? hz ? 'ivme+cihaz' : 'ivme' : hz ? 'cihaz' : iv ? 'ivme' : 'barometre';
    { const K = []; for (const [t, v] of S.V) { const h = kot + lerp(S.M, t), m = v / ses(h); if (v > vt) vt = v; if (m > mt) mt = m; if (t > t0 + (YANLAR[i] ? YANLAR[i].at(-1)[1] : tb) + 0.8 && t < ta - 3 && v > 40) { const g = (lerp(S.V, t - 0.2) - lerp(S.V, t + 0.2)) / 0.4 - 9.80665; K.push([m, g / surukleme(v, h, 1)]); } } K0[i] = med(K.map((x) => x[1])); const dil = (x, y) => { const L = K.filter((q) => q[0] >= x && q[0] < y).map((q) => q[1] * 1e4); return L.length ? med(L).toFixed(2) : '-'; }; a.tani = `k0 e-4 ${(K0[i] * 1e4).toFixed(2)} [M<.3 ${dil(0, .3)} .3-.5 ${dil(.3, .5)} .5-.8 ${dil(.5, .8)} .8-1.2 ${dil(.8, 1.2)} >1.2 ${dil(1.2, 9)}] eski baro vmax ${v0[0].toFixed(0)} ivme sapması ${S.by.toFixed(2)}`; }
    M = S.M.filter((_, q) => q % 2 === 0 || q === S.M.length - 1).concat(M.slice(p + 1).filter((x) => x[0] > ta));
    const e = M[M.length - 1], hop = h0 - e[1], from = Math.max(ta, -6); M.forEach((m) => { if (m[0] > from) m[1] += hop * (m[0] - from) / (e[0] - from || 1); }); asc = M;
  } else {
    kay = 'model'; tb ??= 1.5; let u = null; if (GPS_ARA[i]) { const [x, y] = GPS_ARA[i]; u = gpsUydur(a.hizG.filter((q) => q[0] >= x && q[0] <= y), Math.max(...a.asc.map((q) => q[1])), tb, kot); K0[i] = u.k0; hizK = 'GPS'; } else { K0[i] = med(BENZER[i].map((q) => K0[q])); hizK = 'benzer'; }
    const M = benzet(ivmeBul(d.ap, K0[i], tb, kot), K0[i], tb, kot); for (const [, h, v] of M) { vt = Math.max(vt, v); mt = Math.max(mt, v / ses(kot + h)); } a.tani = `k0 e-4 ${(K0[i] * 1e4).toFixed(2)} ${u ? 'GPS uyumu ' + u.hata.toFixed(2) + ' t0 ' + u.t0.toFixed(2) : ''}`;
    const dur = M[M.length - 1][0], dh = Math.max(0, d.ap - h0); let vd = 0; for (let k = 2; k < d.h.length && d.h[k] <= 10; k += 2) vd = (h0 - d.h[k + 1]) / d.h[k];
    ta = -Math.min(12, dh < 0.5 * G * 4 ? Math.sqrt(2 * dh / G) : 2 + (dh - 2 * G) / Math.max(12, vd)); if (a.asc) { let p = 0; a.asc.forEach((m, q) => { if (m[1] > a.asc[p][1]) p = q; }); if (a.asc[p][0] > -12) ta = Math.min(-0.2, a.asc[p][0]); } tl = ta - dur; asc = M.map((m) => [m[0] + tl, m[1]]);
    for (let t = ta + 0.2; t < 0; t += 0.2) { const x = (t - ta) / -ta; asc.push([t, d.ap - dh * (x * x * (1.5 - 0.5 * x))]); }
  }
  asc.push([0, h0]);
  /* yatay yol */
  const f0 = [d.f[1], d.f[2]], t0 = d.f[0]; const own = /^(anu_|byu_|hmc_|uiuc_)/.test(d.id); let pad = own ? [0, 0] : a.pad ?? null, padK = own || a.pad ? 'kayıt' : 'yok';
  if (RAMPA[i] && a.ll) { const K = 111194.93; pad = [a.kay[0] + (RAMPA[i][1] - a.ll[1]) * K * Math.cos(a.ll[0] / 57.29578), a.kay[1] + (RAMPA[i][0] - a.ll[0]) * K]; padK = 'yarışma rampası'; }
  pad ??= f0; const L = -tl; let gps = null;
  if (a.yol) { const Y = a.yol.filter((p) => p[0] > tl + L * 0.35); if (Y.length > 6 && Y[0][0] < tl + L * 0.7 && Y.every((p, q) => !q || (p[0] - Y[q - 1][0] < 4 && Math.hypot(p[1] - Y[q - 1][1], p[2] - Y[q - 1][2]) / Math.max(0.2, p[0] - Y[q - 1][0]) < 200))) gps = Y; }
  const v0 = (() => { let k = 6; while (k < d.f.length - 6 && d.f[k] - t0 < 3) k += 6; const q = d.f[k] - t0 || 1; return [(d.f[k + 1] - f0[0]) / q, (d.f[k + 2] - f0[1]) / q].map((x) => Math.max(-40, Math.min(40, x))); })();
  const hAt = (t) => lerp(asc, t);
  const pos = (t, c) => { if (gps && t < gps[0][0]) return pad[c] + (pos(gps[0][0], c) - pad[c]) * Math.max(0, hAt(t)) / Math.max(1, hAt(gps[0][0])); /* ilk GPS noktasına kadar düz tırmanış */ if (gps) { let s = 0, n = 0; const P = [[tl, ...pad], ...gps, [t0, ...f0]]; for (let z = -4; z <= 4; z++) { const g = Math.exp(-z * z / 6); s += g * lerp(P.map((p) => [p[0], p[c + 1]]), t + z * 0.4 * Math.min(1, (t - tl) / 2, (0.001 + t0 - t) / 2)); n += g; } return s / n; }
    const u = Math.max(0, Math.min(1, (t - tl) / (t0 - tl))); return pad[c] + (f0[c] - pad[c]) * (3 * u * u - 2 * u ** 3) + v0[c] * (t0 - tl) * (u ** 3 - u * u); };
  const N = []; let last = -1e9; for (const m of asc) { if (m[0] - last < (m[0] < tl + 8 ? 0.09 : 0.24) && m !== asc[asc.length - 1]) continue; last = m[0]; N.push(+m[0].toFixed(2), +m[1].toFixed(1), +pos(m[0], 0).toFixed(1), +pos(m[0], 1).toFixed(1)); }
  let hv = 0; for (let k = 4; k < N.length; k += 4) hv = Math.max(hv, Math.hypot(N[k + 2] - N[k - 2], N[k + 3] - N[k - 1]) / Math.max(0.2, N[k] - N[k - 4]));
  let vm = 0; for (let k = 8; k < N.length; k += 4) vm = Math.max(vm, (N[k + 1] - N[k - 7]) / (N[k] - N[k - 8]));
  console.log(i, d.n, '|', kay, '| kalkış', tl.toFixed(1), 'tepe', ta.toFixed(1), '| yanma', tb.toFixed(2), '| HIZ', vt.toFixed(0), 'M', mt.toFixed(2), hizK, a.tani, '| yatay', gps ? 'GPS' : 'eğri', hv.toFixed(0), '| rampa', pad.map((x) => x.toFixed(0)).join('/'), padK);
  const yer = YERI(i), KM = 111194.93, sm = YER[yer], ref = RAMPA_LL[i] ? { ll: RAMPA_LL[i], p: pad } : a.ll ? { ll: a.ll, p: a.kay } : { ll: sm, p: pad };
  const yerM = [ref.p[0] - (ref.ll[1] - sm[1]) * KM * Math.cos(sm[0] / 57.29578), ref.p[1] - (ref.ll[0] - sm[0]) * KM].map((x) => +x.toFixed(1)); /* arazi merkezinin uçuş eksenlerindeki yeri */
  const nf = d.f.length / 6, ga = GPS_IRTIFA(i) ? Array.from({ length: nf }, (_, k) => Math.round(d.f[k * 6 + 5])) : a.ga ? a.ga.map((x) => x == null ? null : Math.round(x)) : null; if (ga && ga.length !== nf) throw new Error('ga boyu ' + i);
  return { yer, yerM, ga, i, id: d.id, ad: d.n, ap: d.ap, log: !!d.log, tepeHiz: vt, tepeMach: mt, hizK, f: d.f, h: d.h, tr: d.tr, w: d.w, kes: d.cut, tl: +tl.toFixed(2), ta: +ta.toFixed(2), yan: +tb.toFixed(2), yanlar: YANLAR[i] ?? [[0, +tb.toFixed(2)]], tir: N, tirK: kay, rampa: pad.map((x) => +x.toFixed(1)), rampaK: padK, vm: Math.round(vm), ll: a.ll ?? null };
};
/* sürüklemesi başka uçuştan alınanlar en sona kalır */
const out = []; for (const i of [...D.keys()].sort((x, y) => !!BENZER[x] - !!BENZER[y])) out[i] = uret(D[i], i);
fs.mkdirSync('src/veri', { recursive: true }); fs.writeFileSync('src/veri/ucuslar.json', JSON.stringify(out)); console.log('bayt', fs.statSync('src/veri/ucuslar.json').size);
