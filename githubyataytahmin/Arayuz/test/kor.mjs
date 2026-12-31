/* Kör sınama: GPS kesildikten sonraki bütün gerçek yatay konumlar ve iniş noktası bozulur.
   Roketin tahmini de rüzgârla birleşik tahmin de birebir aynı kalmalı; kalmazsa kesintiden sonraki veri bir yerden sızıyor demektir.
   Kullanım: node test/kor.mjs [yanma|tepe|1000|500|300 ...] */
import fs from 'node:fs'; import { motorKur } from '../src/motor.js'; import { Birlesik } from '../src/ruzgar.js';
const oku = (f) => JSON.parse(fs.readFileSync(new URL('../src/veri/' + f, import.meta.url))), U = oku('ucuslar.json'), W = oku('ruzgar.json'), M = await motorKur();
const irt = (u, H) => { if (u.ap < H * 1.3) return null; for (let k = 0; k < u.h.length; k += 2) if (u.h[k] > u.ta + 3 && u.h[k + 1] < H) return u.h[k]; return null; };
const KES = { yanma: (u) => u.tl + u.yan + 1, tepe: (u) => u.ta + 3, 1000: (u) => irt(u, 1000), 500: (u) => irt(u, 500), 300: (u) => u.kes }, sec = process.argv.slice(2);
const kos = (u, tc) => { const Y = M.yukle(u); M.kesintiler([[tc, 1e9]]); M.git(Y.son); const s = M.durum(), g = M.sonGps(tc), w = W[u.i], p = w ? { L: w.p } : { yer: u.w ?? [2, 1] }, b = new Birlesik(), k = g && b.konum(b.hesapla(M, M.iz(), g, u.ta, p, u.i), Y.kson, p); return [s.e, s.n, s.r, ...(k ?? [])]; };
const boz = (u, tc) => { const v = structuredClone(u); let r = 1; const f = (t) => { r = r * 16807 % 2147483647; const x = r / 2147483647 - .5; return [40 * (t - tc) + 4000 * x, -25 * (t - tc) - 3000 * x]; };
  for (let k = 0; k < v.f.length; k += 6) if (v.f[k] >= tc) { const d = f(v.f[k]); for (let c = 0; c < 2; c++) { v.f[k + 1 + c] += d[c]; if (v.f[k + 3 + c] != null) v.f[k + 3 + c] += d[c] / 9; } }
  for (let k = 0; k < v.tir.length; k += 4) if (v.tir[k] >= tc) { const d = f(v.tir[k]); v.tir[k + 2] += d[0]; v.tir[k + 3] += d[1]; } v.tr = [v.tr[0] + 9999, v.tr[1] - 7777]; return v; };
let kotu = 0; for (const [ad, F] of Object.entries(KES)) { if (sec.length && !sec.includes(ad)) continue; let n = 0; const L = []; for (const u of U) { const tc = F(u); if (tc == null) continue; n++; const a = kos(u, tc), b = kos(boz(u, tc), tc); if (a.some((x, i) => x !== b[i])) L.push(`${u.i} (${Math.max(...a.map((x, i) => Math.abs(x - b[i]))).toFixed(2)})`); } kotu += L.length; console.log(ad.padEnd(6), n, 'uçuş,', L.length ? 'DEĞİŞTİ: ' + L.join(', ') : 'hepsi birebir aynı'); }
process.exit(kotu ? 1 : 0);
