/* Açık kaynaklı ham kayıtlardan tırmanış bölümünü çıkarır ve iniş kaydıyla (arayuz.html içindeki DATA) hizalar.
   Kullanım: node araclar/tirmanis_cikar.mjs <ham_klasor> <data.json> <cikti.json>
   Hizalama: iki irtifa eğrisi arasındaki ortanca mutlak fark en küçük olacak biçimde zaman kaydırılır. */
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const [raw, dataFile, out] = process.argv.slice(2);
const FT = 0.3048, D = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
const rd = (n) => fs.readFileSync(`${raw}/${n}.csv`, 'utf8').replace(/\r/g, '');
const med = (a) => { const b = a.filter(Number.isFinite).sort((x, y) => x - y); return b.length ? b[b.length >> 1] : NaN; };
function table(n) { const L = rd(n).split('\n').filter(Boolean), H = L[0].split(',').map((s) => s.trim()); return { H, R: L.slice(1).map((l) => l.split(',')) }; }
const col = (T, k, nth = 0) => { let c = -1; for (let i = 0; i < T.H.length; i++) if (T.H[i] === k && nth-- === 0) { c = i; break; } if (c < 0) throw Error('sütun yok ' + k); return c; };
const pres = (atm) => 44330.8 * (1 - (atm) ** 0.190263);
const ll = (v) => { const a = Math.abs(v); return a > 200 ? Math.sign(v) * (Math.floor(a / 100) + (a % 100) / 60) : v; };
/* okuyucular: {h:[[t,irtifa]], g:[[t,enlem,boylam]], v:[[t,cihazın hesapladığı düşey hız]], a:[[t,x,y,z]] ivmeölçer (g), d:[[t,GPS'in ölçtüğü düşey hız]]} */
const P = {
  anu(n) { const T = table(n), s = T.H.includes('timestamp_s'), t = col(T, s ? 'timestamp_s' : 'timestamp_ms'), p = col(T, 'baro1_pres'), a = col(T, 'gps_lat'), o = col(T, 'gps_long'), ga = col(T, 'gps_alt'), h = [], g = []; let pa = 0, po = 0; const ax = ['imu_accel_x_avg', 'imu_accel_y_avg', 'imu_accel_z_avg'].map((k, q) => T.H.includes(k) ? col(T, k) : col(T, 'imu1_accel_' + 'xyz'[q] + '_real')), vx = T.H.indexOf('vel_x'), a3 = [], dv = [];
      /* bazı dosyalarda "timestamp_s" sütunu gerçekte milisaniye */ const dts = med(T.R.slice(1, 400).map((r, i) => r[t] - T.R[i][t])), kt = dts > 1 ? 1e-3 : s ? 1 : 1e-3;
    for (const r of T.R) { const x = +r[t] * kt, q = +r[p]; if (!(x > 0)) continue; if (q > 0.2 && q < 1.2) h.push([x, pres(q)]); a3.push([x, ...ax.map((c) => r[c] / 9.80665)]); dv.push([x, Math.abs(+r[vx + 2]) > Math.abs(+r[vx]) ? +r[vx + 2] : +r[vx]]); const A = +r[a], O = +r[o]; if (A && O && (A !== pa || O !== po)) { g.push([x, ll(A), ll(O), +r[ga]]); pa = A; po = O; } } return { h, g, a: a3, dv }; },
  byu(n) { const T = table(n), t = col(T, 'Flight_Time_(s)'), a = col(T, 'Baro_Altitude_AGL_(feet)'), v = col(T, 'Velocity_Up'); return { h: T.R.map((r) => [+r[t], r[a] * FT]), v: T.R.map((r) => [+r[t], r[v] * FT]), g: [] }; },
  cats(n) { const T = table(n); return { au: T.R.map((r) => [+r[0], +r[3]]), h: T.R.map((r) => [+r[0], +r[1]]), v: T.R.map((r) => [+r[0], +r[2]]), g: table(n + '_g').R.map((r) => [+r[0], +r[1], +r[2]]) }; },
  red(n) { const T = table(n); return { au: T.R.map((r) => [+r[0], +r[2]]), h: T.R.map((r) => [+r[0], +r[1]]), g: table(n + '_g').R.map((r) => [+r[0], +r[1], +r[2]]) }; },
  tel(n) { const T = table(n); return { h: T.R.map((r) => [+r[0], +r[1]]), v: T.R.map((r) => [+r[0], +r[2]]), g: T.R.map((r) => [+r[0], +r[3], +r[4]]) }; },
  std(n) { const T = table(n), t = col(T, 't_flight_s'), a = col(T, 'alt_agl_m'), v = col(T, 'v_up_mps'), au = col(T, 'a_up_mps2'), la = col(T, 'lat_deg'), lo = col(T, 'lon_deg'), ga = col(T, 'alt_gps_m_msl'), f = (r, c) => r[c] === '' ? NaN : +r[c]; return { au: T.R.map((r) => [+r[t], f(r, au)]).filter((x) => Number.isFinite(x[1])), h: T.R.map((r) => [+r[t], f(r, a)]).filter((x) => Number.isFinite(x[1])), v: T.R.map((r) => [+r[t], f(r, v)]).filter((x) => Number.isFinite(x[1])), g: T.R.map((r) => [+r[t], f(r, la), f(r, lo), f(r, ga)]).filter((x) => x[1]) }; },
  altus(n) { const T = table(n), t = col(T, 'time'), a = col(T, 'height'), v = col(T, 'speed'), la = T.H.indexOf('latitude'), lo = T.H.indexOf('longitude'); return { au: T.R.map((r) => [+r[t], +r[col(T, 'acceleration')]]), h: T.R.map((r) => [+r[t], +r[a]]), v: T.R.map((r) => [+r[t], +r[v]]), g: la < 0 ? [] : T.R.map((r) => [+r[t], +r[la], +r[lo], +r[lo + 1]]).filter((x) => x[1] && x[2]) }; },
  strato(n) { const T = table(n), kv = T.H.indexOf('Velocity'); return { dv: kv < 0 ? null : T.R.map((r) => [+r[0], r[kv] * FT]), h: T.R.map((r) => [+r[0], r[1] * FT]), g: [] }; },
  hmc(n) { const T = table(n), a = col(T, 'Pressure AGL'), la = col(T, 'lat'); const tc = (c) => { while (T.H[c] !== 'time') c--; return c; }, th = tc(a), tg = tc(la), h = [], g = [], iv = col(T, 'acceleration'), ti = tc(iv), a3 = [];
    
    for (const r of T.R) { if (r[ti] !== '' && r[iv] !== '') a3.push([+r[ti], +r[iv], 0, 0]); const x = +r[th], y = +r[a]; if (r[th] !== '' && Number.isFinite(x) && Number.isFinite(y)) h.push([x, y]); const u = +r[tg], A = +r[la], O = +r[la + 1]; if (r[tg] && Math.abs(A) > 1 && O) g.push([u, A, O, +r[la + 2]]); } a3.sort((p, q) => p[0] - q[0]); return { h, g, a: a3 }; },
  fw(n, trk) { const T = table(n), un = T.H.indexOf('UNIXTIME'), t = un >= 0 ? un : col(T, 'TIME'), al = col(T, 'ALT'), la = col(T, 'LAT'), lo = col(T, 'LON'), fx = col(T, 'FIX'), vv = col(T, 'VERTV'), dp = [], h = [], g = []; for (const r of T.R) { if (trk && !r[0].startsWith(trk)) continue; if (+r[fx] !== 3) continue; const x = un >= 0 ? +r[t] : r[t].split(':').reduce((s, q) => s * 60 + +q, 0); h.push([x, r[al] * FT]); dp.push([x, r[vv] * FT]); g.push([x, +r[la], +r[lo]]); } h.sort((a, b) => a[0] - b[0]); g.sort((a, b) => a[0] - b[0]); return { h, g, d: dp.sort((a, b) => a[0] - b[0]) }; },
  xl(n, m) { const x = execFileSync('unzip', ['-p', `${raw}/${n}.xlsx`, 'xl/worksheets/sheet1.xml'], { maxBuffer: 1 << 28 }).toString(), dp = [], h = [], g = []; for (const row of x.split('<row ').slice(2)) { const c = {}; for (const q of row.matchAll(/<c r="([A-Z]+)\d+"[^>]*?>(?:<f[^>]*?(?:\/>|>.*?<\/f>))?<v>([^<]*)<\/v>/g)) c[q[1]] = q[2]; if (m === 'log2' && c.A !== '20') continue; const T = m ? c.C * 86400 : +c.E, al = m === 'log2' ? +c.H : +c.F, la = m === 'log' ? +c.D : m ? +c.F : +c.G, lo = m === 'log' ? +c.E : m ? +c.G : +c.H, fx = m === 'log' ? +c.G : m ? +c.I : +c.J; if (fx !== 3 || !(T > 0)) continue; h.push([T, al * FT]); dp.push([T, (m === 'log' ? +c.I : m ? +c.K : +c.L) * FT]); g.push([T, la, lo]); } h.sort((a, b) => a[0] - b[0]); g.sort((a, b) => a[0] - b[0]); return { h, g, d: dp.sort((a, b) => a[0] - b[0]) }; },
};
const A = (n) => () => P.anu(n), SRC = [A('anu_beanboozler_20220611'), A('anu_beanboozler_20220917'), A('anu_trd_20220917'), A('anu_beanboozler_20221015'), A('anu_trd_20221015'), A('anu_spruce_20221119'), A('anu_trd_20221119'), A('anu_spruce_20230121'), A('anu_beanboozler_20230218'), A('anu_spruce_20230218'), A('anu_beanstack_20230415'), A('anu_oorr_20230415'), A('anu_oorr_20230715'), A('anu_teapot_20240225'), A('anu_wyatt_20241103'), A('anu_mbta_20250504'),
  () => P.byu('byu'), () => P.cats('hedy'), () => P.cats('aesir'), () => P.cats('asat'), () => P.cats('bristol'), () => P.cats('faraday'), () => P.tel('ns'), () => P.tel('ntnu'), () => P.tel('polito'), () => P.red('red'),
  () => P.fw('g20210410', 'E178_TK_01'), () => P.fw('g20210410', 'E178_TK_02'), () => P.fw('g20210417', 'E178_TK_02'), () => P.fw('g20210417', 'E178_TK_02'), () => P.fw('g20210205d', 'E178_TK_01'), () => P.xl('2022-06-09-Log', 'log'), () => P.xl('2022-06-09-Log', 'log'), () => P.xl('2022-06-09-Log', 'log'), () => P.xl('2022-06-10-Log', 'log2'), () => P.fw('g20230211', 'TkSpjutVul'), () => P.fw('g20230708', 'TkSpjutWea'),
  () => P.xl('2022-06-10_Adventurer_J530_17-33-38'), () => P.xl('2022-06-10_Adventurere_J570_14-31-04'), () => P.fw('g_ddvJ270'), () => P.hmc('hmc_J150'), () => P.hmc('hmc_J354'), () => P.hmc('hmc_J394'), () => P.hmc('hmc_J510W'), () => P.hmc('hmc_J570W'), () => P.hmc('hmc_J825R'), () => P.fw('g20230211', 'TkSpjutWea'),
  () => P.std('hyp1'), () => P.std('hyp2'), () => { const o = P.strato('iss2021s'), t = P.altus('iss2021'); let b = [1e9, 0]; for (let k = -6; k <= 6; k += 0.05) { const e = t.h.filter((x) => x[0] > 7 && x[0] < 16).map((x) => x[1] - at(o.h, x[0] + k)), m = med(e), q = med(e.map((y) => Math.abs(y - m))); if (q < b[0]) b = [q, k]; } console.log('    49 AltOS zaman farkı', b); const T = (L) => L.filter((x, q) => !q || x[0] > L[q - 1][0]).map((x) => [x[0] + b[1], x[1]]); return { ...o, dv: T(t.v), au: T(t.au) }; }, () => P.strato('iss2022'), () => P.altus('iss2023t'), () => P.altus('kairos'), () => P.altus('sg11'), () => P.altus('sg12'), () => P.std('prom'), () => P.altus('wsu')];
const at = (H, x) => { let a = 0, b = H.length - 1; if (x <= H[0][0] || x >= H[b][0]) return NaN; while (b - a > 1) { const m = (a + b) >> 1; H[m][0] <= x ? a = m : b = m; } return H[a][1] + (H[b][1] - H[a][1]) * (x - H[a][0]) / (H[b][0] - H[a][0] || 1); };
const res = [];
D.forEach((d, i) => {
  const o = { id: d.id }; res.push(o);
  if (!SRC[i]) { console.log(i, d.id, 'ham kayıt yok'); return; }
  let s; try { s = SRC[i](); } catch (e) { console.log(i, d.id, 'HATA', e.message); return; }
  const H = s.h, dh = []; for (let k = 0; k < d.h.length; k += 2) if (d.h[k] < 120) dh.push([d.h[k], d.h[k + 1]]);
  const step = Math.max(1, Math.floor(dh.length / 50)), Q = dh.filter((_, k) => k % step === 0), t0 = H[0][0], t1 = H[H.length - 1][0];
  /* irtifa = a + b * ham (b: basınç sensörü ölçek farkı, 0.85..1.15) */
  const cost = (T) => { const P = Q.map(([x, y]) => [at(H, T + x), y]).filter((p) => Number.isFinite(p[0])); if (P.length < Q.length * 0.7) return [1e9, 0, 1];
    const n = P.length, mx = P.reduce((a, p) => a + p[0], 0) / n, my = P.reduce((a, p) => a + p[1], 0) / n; let sx = 0, xy = 0; for (const p of P) { sx += (p[0] - mx) ** 2; xy += (p[0] - mx) * (p[1] - my); }
    if (i === 0) { const e = P.map((p) => Math.abs(p[1] - p[0] + 842)); return [med(e), -842, 1]; } /* düz inişte zaman/irtifa ikilemi: yer basıncı sabitlendi */
    const b = Math.min(1.15, Math.max(0.85, xy / (sx || 1))), e = P.map((p) => p[1] - b * p[0]), m = med(e); return [med(e.map((q) => Math.abs(q - m))) + e.reduce((a, q) => a + Math.min(200, Math.abs(q - m)), 0) / n * 0.2 + Math.abs(b - 1) * 15, m, b]; };
  let best = [1e9, 0, 0, 1]; const span = t1 - t0, st = span > 4000 ? 2 : 0.5;
  for (let T = t0 - 5; T < t1; T += st) { const c = cost(T); if (c[0] < best[0]) best = [c[0], c[1], T, c[2]]; }
  for (const f of [0.1, 0.02]) { const b = best[2]; for (let T = b - f * 25; T < b + f * 25; T += f) { const c = cost(T); if (c[0] < best[0]) best = [c[0], c[1], T, c[2]]; } }
  const T0 = best[2], B = best[3]; for (const x of H) x[1] = best[1] + B * x[1]; o.olcek = +B.toFixed(3); o.uyum = +best[0].toFixed(1);
  /* kalkış: tepeden geriye doğru irtifanın yere indiği an */
  if (o.uyum > 25) { console.log(i, d.id, 'ham kayıt eşleşmedi, uyum', o.uyum); return; }
  let k = H.findIndex((x) => x[0] >= T0); if (k < 0) return; const ap = d.h[1];
  let j = k; while (j > 0 && H[j][1] > 0.12 * ap) j--; const dl = Math.max(0.3, 1.01 * med(H.slice(Math.max(0, j - 30), k).map((x, q, a) => q ? x[0] - a[q - 1][0] : NaN)));
  while (j > 0 && (() => { const y = at(H, H[j][0] - dl); return Number.isFinite(y) && (H[j][1] - y) / dl > 6; })()) j--;
  const pre = H.filter((x) => x[0] < H[j][0] - 1 && x[0] > H[j][0] - 60).map((x) => x[1]), ground = pre.length > 3 ? med(pre) : H[j][1], tl = H[j][0] - T0;
  if (tl > -3 || tl < -90 || Math.abs(ground - (i === 26 ? ground : 0)) > 0.15 * ap + 60) { console.log(i, d.id, 'tırmanış kullanılamadı', 'uyum', o.uyum, 'tl', tl.toFixed(1), 'yer', ground.toFixed(0)); return; }
  const h0 = d.h[1], asc = []; const dt = H.length > 30 && med(H.slice(j, k).map((x, q, a) => q ? x[0] - a[q - 1][0] : NaN)) || 0.1;
  for (let x = tl; x < 0; x += Math.max(0.2, Math.min(1, dt))) { const v = at(H, T0 + x); if (Number.isFinite(v)) asc.push([+x.toFixed(2), +(v - ground).toFixed(1)]); }
  o.tl = +tl.toFixed(2); o.asc = asc; o.yer = +ground.toFixed(1); o.dt = +dt.toFixed(3); o.hop = +(asc.length ? asc[asc.length - 1][1] - h0 : 0).toFixed(1);
  const V = s.v && s.v.filter((x) => x[0] > T0 + tl - 0.3 && x[0] < T0); let W = V && V.length > 20 && Math.max(...V.map((x) => x[1])) > 20 ? V : null;
  if (!W) { W = []; for (let x = tl; x < -0.3; x += 0.1) { const w = Math.max(0.35, dt); W.push([T0 + x, (at(H, T0 + x + w) - at(H, T0 + x - w)) / (2 * w)]); } W = W.filter((x) => Number.isFinite(x[1])); }
  let mx = [0, 0]; for (const w of W) if (w[1] > mx[1]) mx = w; o.vmax = +mx[1].toFixed(1); o.tvmax = +(mx[0] - T0 - tl).toFixed(2);
  /* hız kaynakları, kalkıştan saniye: cihazın süzgeçli hızı, ivmeölçer (roket ekseni, g), GPS dikey hızı ve irtifası */
  { const y2 = (x) => +x.toFixed(2), DV = s.dv ?? s.v, w = (x) => x[0] > T0 + tl - 9 && x[0] < T0 + 0.5, sey = (L) => { let e = -1e9; return L.filter((x) => x[0] - e > 0.045 && (e = x[0], true)); };
    if (DV) o.hizC = sey(DV.filter(w)).map((x) => [y2(x[0] - T0 - tl), +x[1].toFixed(1)]);
    if (s.a) { const pd = s.a.filter((x) => x[0] > T0 + tl - 60 && x[0] < T0 + tl - 9), m = [1, 2, 3].map((c) => pd.length ? med(pd.map((x) => x[c])) : NaN), c = Math.abs(m[0]) > Math.abs(m[1]) ? (Math.abs(m[0]) > Math.abs(m[2]) ? 0 : 2) : Math.abs(m[1]) > Math.abs(m[2]) ? 1 : 2; o.ivmeYer = m.map(y2);
      if (Number.isFinite(m[c])) { const L = s.a.filter(w); let e = [], son = null; const R = []; for (const x of L) { e.push((x[c + 1] / m[c])); son ??= x[0]; if (x[0] - son >= 0.045) { R.push([y2((x[0] + son) / 2 - T0 - tl), +(e.reduce((p, q) => p + q, 0) / e.length).toFixed(3)]); e = []; son = null; } } o.ivme = R; } }
    if (s.au) o.ivmeD = sey(s.au.filter(w)).map((x) => [y2(x[0] - T0 - tl), +x[1].toFixed(1)]);
    o.bar = sey(H.filter(w)).map((x) => [y2(x[0] - T0 - tl), +(x[1] - ground).toFixed(1)]); o.T0 = +T0.toFixed(2);
    if (s.d) o.hizG = s.d.filter(w).map((x) => [y2(x[0] - T0 - tl), y2(x[1]), +(at(H, x[0]) - ground).toFixed(1)]); }
  /* rampanın konumu: ham GPS izi ile kayıttaki izin farkından */
  const G = s.g.filter((x) => Number.isFinite(x[1]) && Math.abs(x[1]) > 1); if (G.length > 5) {
    const F = []; for (let q = 0; q < d.f.length; q += 6) if (d.f[q] > 1) F.push(d.f.slice(q, q + 3)); const pad = G.filter((x) => x[0] < T0 + tl + 0.5 && x[0] > T0 + tl - 60); const ref = pad.length ? [med(pad.map((x) => x[1])), med(pad.map((x) => x[2]))] : [G[0][1], G[0][2]];
    const K = 111194.93, c = Math.cos(ref[0] / 57.29578), E = G.map((x) => [x[0], (x[2] - ref[1]) * K * c, (x[1] - ref[0]) * K]); const ex = [], ey = []; let q = 0; for (const f of F) { while (q < E.length - 1 && Math.abs(E[q + 1][0] - T0 - f[0]) <= Math.abs(E[q][0] - T0 - f[0])) q++; if (Math.abs(E[q][0] - T0 - f[0]) < 0.8) { ex.push(f[1] - E[q][1]); ey.push(f[2] - E[q][2]); } }
    if (ex.length > 5) { const x = med(ex), y = med(ey), sp = med(ex.map((v, z) => Math.hypot(v - x, ey[z] - y))); o.ll = ref.map((v) => +v.toFixed(6)); o.kay = [+x.toFixed(1), +y.toFixed(1)]; o.yol = E.filter((p, z) => p[0] > T0 + tl - 1 && p[0] < T0 && (!z || p[0] !== E[z - 1][0])).map((p) => [+(p[0] - T0).toFixed(2), +(p[1] + x).toFixed(1), +(p[2] + y).toFixed(1)]); if (pad.length) { o.pad = [+x.toFixed(1), +y.toFixed(1)]; o.padHata = +sp.toFixed(1); } }
  }
  /* alıcının kendi ölçtüğü irtifa (rampaya göre), kayıttaki her GPS noktası için */
  const GA = s.g.filter((x) => Number.isFinite(x[3]) && x[3] !== 0); if (GA.length > 20) {
    const once = GA.filter((x) => x[0] < T0 + tl - 0.3), yk = once.filter((x) => x[0] > T0 + tl - 120), pd = (yk.length > 2 ? yk : once.slice(-60)).map((x) => x[3]), ref = pd.length ? med(pd) : null;
    if (ref !== null) { let q = 0; o.ga = []; const fk = []; for (let z = 0; z < d.f.length; z += 6) { const t = T0 + d.f[z]; while (q < GA.length - 1 && GA[q + 1][0] <= t + 0.06) q++; const v = Math.abs(GA[q][0] - t) < 1.2 ? +(GA[q][3] - ref).toFixed(0) : null; o.ga.push(v); if (v !== null) fk.push(v - d.f[z + 5]); }
      /* yere yakın noktalarda barometreden 60 m'den çok sapıyorsa rampa referansı bozuktur, kullanılmaz */ const alc = []; for (let z = 0; z < o.ga.length; z++) if (o.ga[z] !== null && d.f[z * 6 + 5] < 330) alc.push(o.ga[z] - d.f[z * 6 + 5]); const yf = alc.length ? med(alc) : NaN; let sz = -1; for (let z = 0; z < o.ga.length; z++) if (d.f[z * 6] < d.cut) sz = z; const kul = Math.abs(yf) <= 60; const kd = o.ga[sz]; if (!kul) delete o.ga; console.log('    GPS irtifası', i, 'nokta', fk.length + '/' + d.f.length / 6, 'barometreden ortanca fark', med(fk)?.toFixed(1), 'p90 mutlak', fk.map(Math.abs).sort((a, b) => a - b)[Math.floor(fk.length * 0.9)]?.toFixed(0), '| 330 m altı fark', yf.toFixed(0), kul ? '' : 'KULLANILMADI', '| kesimde GPS', kd, 'kayıt', d.f[sz * 6 + 5]); }
    else console.log('    GPS irtifası', i, 'rampa referansı yok'); }
  console.log(i, d.id, '| uyum', o.uyum, '| tırmanış', (-o.tl).toFixed(1) + ' s', '| vmax', o.vmax, '@', o.tvmax, '| dt', o.dt, '| hop', o.hop, '| rampa', o.pad, o.padHata, o.ll);
});
fs.writeFileSync(out, JSON.stringify(res));
