/* Sonuç, kaydın bitiminden (yere temastan) 5 s sonra okunur: roket inişi algılayana kadar yayına ve daireyi büyütmeye devam eder.
   Tam yere temas anında okunursa ortanca yarıçap 129 m çıkar; konum hataları aynı kalır. */
/* 57 uçuşu WebAssembly'deki gerçek uçuş yazılımıyla koşar, raporun Tablo 5 ve Tablo 8 değerleriyle karşılaştırır. */
import fs from 'node:fs'; import { motorKur } from '../src/motor.js';
const U = JSON.parse(fs.readFileSync(new URL('../src/veri/ucuslar.json', import.meta.url))), M = await motorKur(), v = process.argv.includes('-v');
const med = (a) => { const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const R = [], hata = []; const t0 = performance.now();
for (const u of U) {
  const Y = M.yukle(u); M.kesintiler([[u.kes, 1e9]]); M.git(Y.son); const s = M.durum(), g = M.sonGps(u.kes);
  const e = Math.hypot(s.e - u.tr[0], s.n - u.tr[1]), l = Math.hypot(g[1] - u.tr[0], g[2] - u.tr[1]); R.push({ e, l, r: s.r, ic: e <= s.r });
  if (![s.e, s.n, s.r].every(Number.isFinite)) hata.push(u.ad + ': sayı değil');
  /* ileri-geri sarma ve kesintiyi geri alma, baştan koşuyla aynı sonucu vermeli */
  if (u.i % 8 === 0) { M.git(u.kes - 5); M.git(Y.son); const a = M.durum(); M.kesintiler([]); M.git(Y.son); const b = M.durum(); M.kesintiler([[u.kes, 1e9]]); M.git(Y.son); const c = M.durum(); if (a.e !== s.e || a.n !== s.n || c.e !== s.e || c.r !== s.r) hata.push(u.ad + ': geri sarma farklı sonuç verdi'); if (b.r > 40) hata.push(u.ad + ': GPS açıkken yarıçap ' + b.r.toFixed(0)); }
  if (v) console.log(String(u.i).padStart(2), u.ad.padEnd(42), 'kestirim', e.toFixed(0).padStart(5), 'son GPS', l.toFixed(0).padStart(5), 'r', s.r.toFixed(0).padStart(5), e <= s.r ? '' : 'DIŞARIDA');
}
const c = (k, d) => R.filter((x) => x[k] <= d).length, ic = R.filter((x) => x.ic).length, me = med(R.map((x) => x.e)), mr = med(R.map((x) => x.r));
console.log(`57 uçuş, ${((performance.now() - t0) / 1000).toFixed(1)} s`);
const S = [['50 m içinde', c('e', 50), 24, 2], ['100 m içinde', c('e', 100), 45, 2], ['200 m içinde', c('e', 200), 55, 1], ['ortanca hata (m)', me, 55, 5], ['yarıçap içinde', ic, 54, 1], ['ortanca yarıçap (m)', mr, 142, 10], ['son GPS 100 m içinde', c('l', 100), 33, 1]];
for (const [a, x, r, t] of S) { const ok = Math.abs(x - r) <= t; console.log((ok ? 'uyuyor ' : 'FARKLI ') + a.padEnd(22), 'bu koşu', (+x).toFixed(0).padStart(4), '| rapor', String(r).padStart(4)); if (!ok) hata.push(a); }
if (hata.length) { console.log('SORUN:\n ' + hata.join('\n ')); process.exit(1); } console.log('Hepsi uyuyor.');
