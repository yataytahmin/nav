/* Uçuşların kalkış anındaki rüzgâr tahmini (Open-Meteo, geçmiş tahmin arşivi, 2021 sonrası).
   Kullanım: node araclar/ruzgar_indir.mjs [ara.json]   ->  src/veri/ruzgar.json
   {uçuş no: {z: kalkış anı UTC, d: yerel saat farkı dk, k: saat kesin mi (1/0), p: [[yerden yükseklik, doğuya, kuzeye], ...]}} */
import fs from 'node:fs'; import { ALANLAR, anProfili, karistir } from '../src/ruzgar.js';
const U = JSON.parse(fs.readFileSync(new URL('../src/veri/ucuslar.json', import.meta.url))), ara = process.argv[2], B = ara && fs.existsSync(ara) ? JSON.parse(fs.readFileSync(ara)) : {}, YER = {};
for (const u of U) if (u.ll) YER[u.yer] ??= u.ll; YER.princeton ??= [41.49, -89.5]; YER.far ??= [35.35, -117.81];
const DILIM = { lucerne: 'America/Los_Angeles', far: 'America/Los_Angeles', stalbans: 'America/New_York', toney: 'America/Chicago', princeton: 'America/Chicago', bong: 'America/Chicago', argonia: 'America/Chicago', spaceport: 'America/Denver', timmins: 'America/Toronto', santamargarida: 'Europe/Lisbon' };
/* Kalkış anları. Z ile bitenler kayıttaki GPS saatinden (UTC), ötekiler yerel saat. Yalnız gün yazılanlarda saat kayıtta yok.
   46: saat ±30 dk. 47-56: kayıttaki ilk GPS saati. 56'nın dosya adındaki gün yanlış, GPS günü alındı.
   40-45: kayıtta yalnız GPS haftasının günü ve saati var; gün hava arşivinden bulundu. 2017'nin yükseklik rüzgârı arşivde yok, yazılmaz.
   18-25 ve 53: gün bilinmiyor. */
const AN = {
  0: '2022-06-11', 1: '2022-09-17', 2: '2022-09-17', 3: '2022-10-15', 4: '2022-10-15', 5: '2022-11-19', 6: '2022-11-19', 7: '2023-01-21', 8: '2023-02-18', 9: '2023-02-18', 10: '2023-04-15', 11: '2023-04-15', 12: '2023-07-15', 13: '2024-02-25', 14: '2024-11-03', 15: '2025-05-04', 17: '2025-10-12',
  16: '2026-03-21T10:52', 26: '2021-04-10T10:37', 27: '2021-04-10T09:34', 28: '2021-04-17T12:06', 29: '2021-04-17T14:39', 30: '2021-02-05T08:55', 31: '2022-06-09T07:28', 32: '2022-06-09T10:18', 33: '2022-06-09T13:01', 34: '2022-06-10T11:26', 35: '2023-02-11T12:07', 36: '2023-07-08T08:04',
  37: '2022-06-10T17:33Z', 38: '2022-06-10T14:31Z', 39: '2023-07-08T14:37Z', 46: '2023-02-11T17:00Z', 47: '2024-06-21T22:57Z', 48: '2025-08-21T18:12Z', 49: '2021-10-30T20:08Z', 50: '2022-10-29T19:49Z', 51: '2023-06-21T18:37Z', 52: '2024-03-23T18:55Z', 54: '2023-11-18T17:19Z', 55: '2022-06-24T15:17Z', 56: '2023-06-22T20:23Z' };
const fark = (ms, z) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: z, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(ms).map((x) => [x.type, +x.value])); return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - ms) / 6e4); };
const yerel = (s, z) => { const a = Date.parse(s + 'Z'); return a - fark(a - fark(a, z) * 6e4, z) * 6e4; }, isr = (g, k) => new Date(Date.parse(g + 'T00:00Z') + k * 864e5).toISOString().slice(0, 10);
const O = {}; const isler = Object.entries(AN).map(([i, a]) => { const u = U[i], z = DILIM[u.yer], kesin = a.length > 10, ms = !kesin ? yerel(a + 'T13:00', z) : a.endsWith('Z') ? Date.parse(a) : yerel(a, z); return { i, u, z, kesin, ms, gun: new Date(ms).toISOString().slice(0, 10) }; });
const iste = [...new Map(isler.map((x) => [x.u.yer + x.gun, x])).values()].filter((x) => !B[x.u.yer + x.gun]);
for (let k = 0; k < iste.length; k += 4) await Promise.all(iste.slice(k, k + 4).map(async ({ u, gun }) => { const [la, lo] = YER[u.yer]; for (let d = 0; d < 4; d++) { try { const r = await fetch(`https://historical-forecast-api.open-meteo.com/v1/forecast?latitude=${la.toFixed(2)}&longitude=${lo.toFixed(2)}&start_date=${gun}&end_date=${isr(gun, 1)}&hourly=${ALANLAR}&wind_speed_unit=ms&timezone=GMT`, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(25000) }), j = await r.json(); if (!j.hourly) throw new Error(j.reason); B[u.yer + gun] = j; return; } catch (e) { console.log('yeniden', u.yer, gun, e.message); await new Promise((r) => setTimeout(r, 2000 * (d + 1))); } } }));
if (ara) fs.writeFileSync(ara, JSON.stringify(B));
for (const { i, u, z, kesin, ms, gun } of isler) {
  const j = B[u.yer + gun]; if (!j) { console.log('YOK', i, u.ad); continue; }
  let p = null; if (kesin) p = anProfili(j, ms); else for (let s = -3, n = 0; s <= 3; s++) { const q = anProfili(j, ms + s * 36e5); if (q) p = karistir(p, q, p ? 1 / ++n : (n++, 1)); } /* 10-16 arası ortalama */
  if (!p) { console.log('PROFİL YOK', i, u.ad); continue; } O[i] = { z: new Date(ms).toISOString().slice(0, 16) + 'Z', d: fark(ms, z), k: kesin ? 1 : 0, p: p.map(([h, e, n]) => [Math.round(h), +e.toFixed(2), +n.toFixed(2)]) };
}
fs.writeFileSync(new URL('../src/veri/ruzgar.json', import.meta.url), JSON.stringify(O)); console.log(Object.keys(O).length, 'uçuş yazıldı');
