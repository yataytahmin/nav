/* Yer istasyonu tarafı: hava tahminindeki rüzgârı roketin telemetrisiyle birleştirir.
   Uçuş yazılımına hiçbir şey göndermez ve onun hesabını değiştirmez; yalnız ikinci bir konum üretir.
   Profil: [[yerden yükseklik m, doğuya m/s, kuzeye m/s], ...], rüzgârın ittiği yön. */

/** Hava tahmininde istenen katmanlar. İndirme aracı ve canlı çekim aynı listeyi kullanır. */
export const YAKIN = [10, 80], BASINC = [1000, 975, 950, 925, 900, 850, 800, 700, 600, 500, 400];
export const ALANLAR = [...YAKIN.flatMap((h) => [`wind_speed_${h}m`, `wind_direction_${h}m`]), ...BASINC.flatMap((p) => [`wind_speed_${p}hPa`, `wind_direction_${p}hPa`, `geopotential_height_${p}hPa`])];
const bilesen = (s, d) => [-s * Math.sin(d * Math.PI / 180), -s * Math.cos(d * Math.PI / 180)];

/** Open-Meteo yanıtının x. saatinden profil. Yere yakın iki katman yükseklikle, üstü basınç yüzeyleriyle gelir. */
export function saatProfili(j, x) {
  const H = j.hourly, L = [[0, 0, 0]], ek = (h, s, d) => { if ([h, s, d].every(Number.isFinite)) L.push([h, ...bilesen(s, d)]); };
  for (const h of YAKIN) ek(h, H[`wind_speed_${h}m`]?.[x] ?? NaN, H[`wind_direction_${h}m`]?.[x] ?? NaN);
  if (L.length < 2) return null; const ust = L.at(-1)[0] + 60;
  for (const p of BASINC) { const h = (H[`geopotential_height_${p}hPa`]?.[x] ?? NaN) - j.elevation; if (h > ust) ek(h, H[`wind_speed_${p}hPa`]?.[x] ?? NaN, H[`wind_direction_${p}hPa`]?.[x] ?? NaN); }
  return L.sort((a, b) => a[0] - b[0]).length >= 6 ? L : null;
}
const oku = (L, h) => { if (h <= 0) return [0, 0]; if (h < 10) { const f = Math.pow(h / 10, .15); return [L[1][1] * f, L[1][2] * f]; } let i = 1; while (i < L.length - 1 && L[i + 1][0] < h) i++; const a = L[i], b = L[Math.min(L.length - 1, i + 1)], f = a === b ? 0 : Math.min(1, Math.log(h / a[0]) / Math.log(b[0] / a[0])); return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; };
/** Profilin h metredeki rüzgârı: [doğuya, kuzeye] m/s */
export const ruzgarOku = oku;
/** İki profilin ağırlıklı ortalaması; yükseklikler ilk profilden */
export function karistir(A, B, f) { return !B || f <= 0 ? A : !A || f >= 1 ? B : A.map(([h, e, n]) => { const b = oku(B, h); return [h, e + (b[0] - e) * f, n + (b[1] - n) * f]; }); }
/** Yanıttan, verilen andaki (ms) profil: iki saat arasında doğrusal */
export function anProfili(j, ms) { const T = j.hourly.time.map((t) => Date.parse(t + 'Z')); let i = T.findIndex((t) => t > ms) - 1; if (i < 0) i = ms < T[0] ? 0 : T.length - 1; const k = Math.min(T.length - 1, i + 1), f = k > i ? Math.min(1, Math.max(0, (ms - T[i]) / (T[k] - T[i]))) : 0; return karistir(saatProfili(j, i), saatProfili(j, k), f); }

/** Roketin GPS kesilmeden önceki son 20 s'de sürüklendiği hız: {e, n, h, u} ya da null */
export function olculen(G, kesinti, t, bas) {
  let a = null, b = null; for (const g of G) { if (g[0] > t) break; if (g[9] !== 0 || g[0] < bas || kesinti.some((k) => g[0] >= k[0] && g[0] < k[1])) continue; b = g; }
  if (!b) return null; for (const g of G) if (g[9] === 0 && g[0] >= Math.max(bas, b[0] - 20) && !kesinti.some((k) => g[0] >= k[0] && g[0] < k[1])) { a = g; break; }
  const d = b[0] - a[0]; return d >= 4 ? { e: (b[1] - a[1]) / d, n: (b[2] - a[2]) / d, h: (a[3] + b[3]) / 2 } : null;
}

/** Tahmindeki rüzgâr roketin ölçtüğüyle düzeltilir: farkın %80'i ölçüm yüksekliğinde uygulanır, aşağı indikçe azalır. */
const PAY = .8, IZ = 500;
/** Arama yarıçapı: [taban m, belirsizlik m/s]. Kayıtlı uçuşlarda gerçek konum yaklaşık onda dokuzunda bu dairede kaldı. */
const YARICAP = { olcumsuz: [250, 3.5], olcumlu: [80, 3.3] };
export class Birlesik {
  anahtar = ''; tampon = new Float32Array(0); n = 0;
  /** Roketin geçmişinin (iz) kopyası; GPS'siz inişte konum yerine birleşik konum yazılıdır.
      p: { L: profil } ya da yalnız yer rüzgârı bilinen uçuşta { yer: [e, n] }. no: rüzgârın kimliği */
  hesapla(M, iz, son, ta, p, no) {
    const A = iz.adim, v = iz.v, an = `${iz.surum}|${son[0]}|${no}`;
    if (an !== this.anahtar) {
      this.anahtar = an; this.n = 0; this.t0 = Math.max(son[0], ta); /* tırmanışta kesildiyse tepeye kadar alınan yatay yol bilinmez */ this.ek = Math.max(0, ta - son[0]) * Math.hypot(son[4], son[5]); this.i0 = Math.max(0, Math.round((this.t0 - iz.t0) * 10)); const m = this.m = p.L ? olculen(M.gps(), M.kesinti(), son[0], ta + 3) : null;
      this.f = m ? (() => { const o = ruzgarOku(p.L, m.h); return [(m.e - o[0]) * PAY, (m.n - o[1]) * PAY]; })() : [0, 0];
    }
    if (this.tampon.length < v.length) { const t = new Float32Array(Math.max(v.length * 2, 24000)); t.set(this.tampon.subarray(0, this.n * A)); this.tampon = t; }
    const T = this.tampon, m = this.m; if (iz.n > this.n) T.set(v.subarray(this.n * A), this.n * A);
    for (let i = Math.max(this.n, this.i0); i < iz.n; i++) {
      const q = i * A;
      if (!p.L) { if (v[q + 4] & 2) { const k = 1.3 / 1.5, s = (i - this.i0) * .1 / 3; T[q] = son[1] + k * (v[q] - son[1]) + p.yer[0] * s; T[q + 1] = son[2] + k * (v[q + 1] - son[2]) + p.yer[1] * s; } continue; }
      if (i === this.i0) { if (son[0] >= ta) { T[q] = son[1]; T[q + 1] = son[2]; } continue; } /* GPS iniş başlamadan kesildiyse roketin o andaki tahmininden sürer */
      const h = Math.max(0, v[q + 2]), w = ruzgarOku(p.L, h), c = m ? Math.exp(-Math.max(0, m.h - h) / IZ) * Math.min(1, Math.pow(h / 50, .3)) : 0; T[q] = T[q - A] + .1 * (w[0] + this.f[0] * c); T[q + 1] = T[q + 1 - A] + .1 * (w[1] + this.f[1] * c);
    }
    this.n = iz.n; return { surum: an, t0: iz.t0, n: iz.n, adim: A, v: T };
  }
  /** t anındaki konum: [e, n, arama yarıçapı]; yarıçap yalnız profille verilir */
  konum(z, t, p) { const i = Math.min(z.n - 1, Math.floor((t - z.t0) * 10 + 1e-6)); if (i < this.i0) return null; const q = i * z.adim, [a, b] = YARICAP[this.m ? 'olcumlu' : 'olcumsuz']; return [z.v[q], z.v[q + 1], p.L ? Math.hypot(a + this.ek, b * (t - this.t0)) : null]; }
}
