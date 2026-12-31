/* Paneldeki okuma parçaları: haritadakiyle aynı işaretler, uzaklık çizgisi, rüzgâr gülü. Hepsi SVG metni döndürür. */
import { ADIM, metre } from './harita.js';
/* işaretler haritadaki anlamlarıyla: dolu daire gerçek, artılı halka tahmin, eşkenar roketin kendi tahmini, üçgen son GPS */
const SEKIL = {
  gercek: '<circle r="5" fill="var(--mur)"/>', canli: '<circle r="5" fill="var(--canli)"/>',
  tahmin: '<g fill="none" stroke="var(--tah)" stroke-width="1.8"><circle r="4.6"/><path d="M-8 0H8M0-8V8"/></g>',
  roket: '<path d="M0-6L6 0 0 6-6 0z" fill="var(--canli)"/>', son: '<path d="M0-6L5.8 4.6H-5.8z" fill="var(--son)"/>',
  alan: '<circle r="6.4" fill="var(--tah)" fill-opacity=".16" stroke="var(--tah)"/>' };
export const isaret = (k) => `<svg class="im" viewBox="-8 -8 16 16" aria-hidden="true">${SEKIL[k]}</svg>`;

/** Yatay çizgi: 0'dan başlar. alan: gölgeli bölümün uzunluğu. im: [[işaret, değer], ...]; ilk işaret en üstte kalır. */
export function cizgi(im, alan, ust) {
  const W = 300, m = Math.max(1, ust ?? Math.max(...im.map((x) => x[1]), Math.min(alan ?? 0, 3 * Math.max(...im.map((x) => x[1]), 20)))), a = ADIM.find((x) => x * 4 >= m) ?? 20000, son = ust ?? Math.ceil(m / a - 1e-6) * a, X = (v) => Math.min(W, v / son * W), T = [];
  for (let v = 0; v <= son + 1e-6; v += a) if (!ust || v < ust * .74) T.push([v, metre(v)]); if (ust) T.push([ust, metre(ust)]);
  return `<svg id="hO" viewBox="-8 -10 316 38" aria-hidden="true">${alan ? `<rect x="0" y="-7" width="${X(alan).toFixed(1)}" height="14" fill="var(--tah)" fill-opacity=".14"/>` : ''}<path d="M0 0H${W}${T.map(([v]) => `M${X(v).toFixed(1)} 0v6`).join('')}" stroke="var(--ikinci)" fill="none"/>${T.map(([v, y], i) => `<text x="${X(v).toFixed(1)}" y="21" text-anchor="${i ? i === T.length - 1 ? 'end' : 'middle' : 'start'}">${v ? y : '0'}</text>`).join('')}${[...im].reverse().map(([k, v]) => `<g transform="translate(${X(v).toFixed(1)} 0)">${SEKIL[k]}</g>`).join('')}</svg>`;
}

/** Rüzgârın estiği yön, söz olarak. v: [doğuya, kuzeye] */
export const yon = (v) => Math.hypot(...v) < .3 ? 'sakin' : ['kuzeyden', 'kuzeydoğudan', 'doğudan', 'güneydoğudan', 'güneyden', 'güneybatıdan', 'batıdan', 'kuzeybatıdan'][Math.round(((Math.atan2(-v[0], -v[1]) * 57.29578 + 360) % 360) / 45) % 8];

/** Rüzgâr gülü: oklar rüzgârın ittiği yönü gösterir. o: roketin irtifasında, y: 10 m'de; [doğuya, kuzeye] ya da null */
export function gul(o, y) {
  const enc = Math.max(4, o ? Math.hypot(...o) : 0, y ? Math.hypot(...y) : 0), kol = (v, renk, en) => { const s = Math.hypot(...v); if (s < .05) return ''; const L = 12 + 26 * s / enc; return `<g transform="rotate(${(Math.atan2(v[0], v[1]) * 57.29578).toFixed(1)})" stroke="${renk}" fill="${renk}"><path d="M0 ${(L * .55).toFixed(1)}V${(-L + 6).toFixed(1)}" stroke-width="${en}" fill="none"/><path d="M0 ${(-L - 3).toFixed(1)}l5.5 11h-11z" stroke="none"/></g>`; };
  let d = ''; for (let i = 0; i < 36; i++) { const a = i * Math.PI / 18, r = i % 9 ? i % 3 ? 45 : 42.5 : 40; d += `M${(48 * Math.sin(a)).toFixed(1)} ${(-48 * Math.cos(a)).toFixed(1)}L${(r * Math.sin(a)).toFixed(1)} ${(-r * Math.cos(a)).toFixed(1)}`; }
  return `<svg viewBox="-60 -60 120 120" role="img" aria-label="Rüzgâr gülü, yukarı kuzey"><path d="${d}" stroke="var(--ikinci)" fill="none"/><text y="-51" text-anchor="middle">K</text>${y ? kol(y, 'var(--canli)', 2) : ''}${o ? kol(o, 'var(--mur)', 3) : ''}<circle r="2.5" fill="var(--mur)"/></svg>`;
}
