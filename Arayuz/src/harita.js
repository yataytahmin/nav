/* 2D görünüş: gerçek arazi üstünde topoğrafya paftası. Yukarı kuzeydir. Renkleri sayfanın renk modundan bağımsızdır. */
import { HR as R } from './renk.js';
import { Pafta } from './pafta.js';
export const ADIM = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000];
export const metre = (x) => x >= 10000 ? (x / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' km' : Math.round(x).toLocaleString('tr-TR') + ' m';

export class Harita {
  constructor(tuval, degisti) {
    this.c = tuval; this.g = tuval.getContext('2d'); this.mod = 'oto'; this.k = null; this.kenar = { ust: 74, sag: 0, alt: 0, sol: 0 }; this.degisti = degisti; this.pafta = new Pafta(() => degisti('ciz'));
    const P = new Map(); let ara = 0;
    tuval.addEventListener('pointerdown', (e) => { tuval.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.offsetX, e.offsetY]); });
    tuval.addEventListener('pointermove', (e) => { const p = P.get(e.pointerId); if (!p || !this.k) return; const y = [e.offsetX, e.offsetY];
      if (P.size === 1) { this.k.e -= (y[0] - p[0]) / this.k.s; this.k.n += (y[1] - p[1]) / this.k.s; }
      P.set(e.pointerId, y); if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (ara) this.yakinlas(d / ara, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); ara = d; }
      if (Math.hypot(y[0] - p[0], y[1] - p[1]) > 0.5) this.serbest(); });
    const bit = (e) => { P.delete(e.pointerId); ara = 0; }; tuval.addEventListener('pointerup', bit); tuval.addEventListener('pointercancel', bit);
    tuval.addEventListener('wheel', (e) => { e.preventDefault(); if (this.k) { this.yakinlas(Math.exp(-e.deltaY * 0.0015), e.offsetX, e.offsetY); this.serbest(); } }, { passive: false });
  }
  serbest() { this.surt = performance.now(); clearTimeout(this.durS); this.durS = setTimeout(() => this.degisti('ciz'), 200); if (this.mod !== 'serbest') { this.mod = 'serbest'; this.degisti('mod'); } this.degisti('ciz'); }
  yakinlas(z, x, y) { const [e, n] = this.ters(x, y); this.k.s = Math.min(20, Math.max(0.004, this.k.s * z)); const [e2, n2] = this.ters(x, y); this.k.e += e - e2; this.k.n += n - n2; }
  orta() { const o = this.kenar; return [(o.sol + this.W - o.sag) / 2, (o.ust + this.H - o.alt - (o.taban ?? 0)) / 2]; }
  ters(x, y) { const [a, b] = this.orta(); return [this.k.e + (x - a) / this.k.s, this.k.n - (y - b) / this.k.s]; }
  boyut() { const d = Math.min(2, devicePixelRatio || 1), r = this.c.getBoundingClientRect(); this.W = r.width; this.H = r.height; const w = Math.round(r.width * d), h = Math.round(r.height * d); if (this.c.width !== w || this.c.height !== h) { this.c.width = w; this.c.height = h; } this.g.setTransform(d, 0, 0, d, 0, 0); }
  hedef(s) {
    let a = 1e9, b = -1e9, c = 1e9, d = -1e9; const ek = (e, n, r = 0) => { a = Math.min(a, e - r); b = Math.max(b, e + r); c = Math.min(c, n - r); d = Math.max(d, n + r); };
    const yakin = this.mod === 'cevre' || (this.mod === 'oto' && s.kayip);
    if (yakin) { ek(s.kon.e, s.kon.n); ek(s.dur.e, s.dur.n, s.kayip ? s.dur.r : 60); if (s.kayip && s.son) ek(s.son[1], s.son[2]); if (s.yer) ek(...s.yer); if (s.bitti) ek(...s.u.tr); }
    else { const Y = s.Y; for (let i = 0; i < Y.N; i += 10) ek(Y.es[i], Y.ns[i]); ek(...s.u.tr); ek(...s.u.rampa); if (s.kayip) ek(s.dur.e, s.dur.n, s.dur.r); }
    const o = this.kenar, w = Math.max(120, this.W - o.sag - o.sol - 90), h = Math.max(100, this.H - o.ust - o.alt - (o.taban ?? 0) - (o.pay ?? 96)), en = Math.max(b - a, 110), boy = Math.max(d - c, 110);
    return { e: (a + b) / 2, n: (c + d) / 2, s: Math.min(w / en, h / boy) };
  }
  ciz(s, dt) {
    this.boyut(); const g = this.g, { W, H } = this; if (this.mod !== 'serbest' || !this.k) { const h = this.hedef(s); if (!this.k || s.ani) this.k = h; else { const q = 1 - Math.exp(-dt * 4); this.k.s *= Math.pow(h.s / this.k.s, q); this.k.e += (h.e - this.k.e) * q; this.k.n += (h.n - this.k.n) * q; this.oynak = Math.abs(h.s / this.k.s - 1) > 0.002 || Math.hypot(h.e - this.k.e, h.n - this.k.n) * h.s > 0.5; } } else this.oynak = false;
    const k = this.k, [ox, oy] = this.orta(), X = (e) => ox + (e - k.e) * k.s, Z = (n) => oy - (n - k.n) * k.s;
    g.fillStyle = R.zemin; g.fillRect(0, 0, W, H);
    /* ızgara: rampadan başlayan metre çizgileri */
    const ad = ADIM.find((a) => a * k.s >= 84) ?? 20000, al = ad / 5, [e0, n1] = this.ters(0, 0), [e1, n0] = this.ters(W, H), [pe, pn] = s.u.rampa;
    const cizgi = (st, renk, kal) => { g.strokeStyle = renk; g.lineWidth = kal; g.beginPath(); for (let i = Math.ceil((e0 - pe) / st); i * st + pe <= e1; i++) { const x = Math.round(X(pe + i * st)) + 0.5; g.moveTo(x, 0); g.lineTo(x, H); } for (let i = Math.ceil((n0 - pn) / st); i * st + pn <= n1; i++) { const y = Math.round(Z(pn + i * st)) + 0.5; g.moveTo(0, y); g.lineTo(W, y); } g.stroke(); };
    this.pafta.ciz(g, X, Z, k.s, W, H, this.c.width / W, this.oynak || performance.now() - (this.surt ?? -1e4) < 180);
    /* arama alanı: çevresi soluklaşır, aranacak yer olduğu gibi kalır */
    if (s.kayip) { g.fillStyle = R.perdeD; g.globalAlpha = Math.min(1, Math.max(0, s.dur.yas - 1) / 1.5); g.beginPath(); g.rect(0, 0, W, H); g.moveTo(X(s.dur.e) + s.dur.r * k.s, Z(s.dur.n)); g.arc(X(s.dur.e), Z(s.dur.n), s.dur.r * k.s, 0, 2 * Math.PI); g.fill('evenodd'); g.globalAlpha = 1; }
    cizgi(al, R.ince, 1); cizgi(ad, R.kalin, 1);
    g.strokeStyle = R.eksen; g.lineWidth = 1; g.beginPath(); g.moveTo(Math.round(X(pe)) + 0.5, 0); g.lineTo(Math.round(X(pe)) + 0.5, H); g.moveTo(0, Math.round(Z(pn)) + 0.5); g.lineTo(W, Math.round(Z(pn)) + 0.5); g.stroke();
    g.textBaseline = 'alphabetic'; const sagX = W - this.kenar.sag;
    g.textAlign = 'center'; for (let i = Math.ceil((e0 - pe) / ad); i * ad + pe <= e1; i++) { const x = X(pe + i * ad); if (i && x > 60 && x < sagX - 74 && !this.kenar.dar) this.yazi(metre(Math.abs(i * ad)) + (i > 0 ? ' D' : ' B'), x, 21, R.yazi, 'center', 500, 12); }
    g.textAlign = 'left'; for (let i = Math.ceil((n0 - pn) / ad); i * ad + pn <= n1; i++) { const y = Z(pn + i * ad); if (i && y > this.kenar.ust + 20 && !(this.kenar.olcek && y > this.kenar.olcek[1] - 34)) this.yazi(metre(Math.abs(i * ad)) + (i > 0 ? ' K' : ' G'), 12, y + 4, R.yazi, 'left', 500, 12); }
    /* kuzey */
    if (this.kenar.kuzey) { const [x, y] = this.kenar.kuzey; g.fillStyle = R.murekkep; g.strokeStyle = R.yaziHale; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x, y - 15); g.lineTo(x + 6, y + 5); g.lineTo(x, y + 1); g.lineTo(x - 6, y + 5); g.closePath(); g.stroke(); g.fill(); this.yazi('K', x, y + 19, R.murekkep, 'center', 600); }

    /* gerçek yol: geçilen koyu, kalan soluk */
    const Y = s.Y, son = Math.min(Y.N - 1, Math.max(0, Math.floor((s.t - Y.T[0]) / Y.D))), yol = (a, b) => { g.beginPath(); let lx = 1e9, ly = 1e9; for (let i = a; i <= b; i++) { const x = X(Y.es[i]), y = Z(Y.ns[i]); if (i > a && i < b && Math.abs(x - lx) + Math.abs(y - ly) < 1.5) continue; i === a ? g.moveTo(x, y) : g.lineTo(x, y); lx = x; ly = y; } };
    g.lineJoin = g.lineCap = 'round'; g.strokeStyle = R.murekkep; g.lineWidth = 1.5; g.setLineDash([1, 5]); yol(son, Y.N - 1); g.stroke(); g.setLineDash([]);
    if (s.t > s.u.tl) { yol(0, son); g.strokeStyle = R.yaziHale; g.lineWidth = 5.5; g.stroke(); g.strokeStyle = R.murekkep; g.lineWidth = 2.5; g.stroke(); }
    /* arama alanı */
    const kE = X(s.dur.e), kN = Z(s.dur.n);
    if (s.kayip) { const r = s.dur.r * k.s; g.beginPath(); g.arc(kE, kN, r, 0, 7); g.fillStyle = R.alan; g.fill(); g.strokeStyle = R.yaziHale; g.lineWidth = 5; g.stroke(); g.strokeStyle = R.tahmin; g.lineWidth = 2; g.stroke();
      const a = -Math.PI / 4; if (r > 46) { g.beginPath(); g.moveTo(kE, kN); g.lineTo(kE + r * Math.cos(a), kN + r * Math.sin(a)); g.lineWidth = 1; g.setLineDash([4, 4]); g.stroke(); g.setLineDash([]); this.yazi(metre(s.dur.r), kE + r * Math.cos(a) + 7, kN + r * Math.sin(a) - 5, R.tahmin, 'left', 600); } }
    /* tahminin izi: yalnız GPS'siz bölümler */
    const z = s.iz, v = z.v, A = z.adim; g.strokeStyle = R.tahmin; g.lineWidth = 2.25; g.beginPath(); let acik = false; const ust = Math.min(z.n - 1, Math.floor((s.t - z.t0) * 10)); for (let i = 0; i <= ust; i += 2) { const q = i * A, d = v[q + 4] & 4 && v[q + 8] >= 2; if (!d) { acik = false; continue; } const x = X(v[q]), y = Z(v[q + 1]); acik ? g.lineTo(x, y) : g.moveTo(x, y); acik = true; } if (acik) g.lineTo(kE, kN); g.strokeStyle = R.yaziHale; g.lineWidth = 5.5; g.stroke(); g.strokeStyle = R.tahmin; g.lineWidth = 2.75; g.stroke();
    /* işaretler */
    this.kare(X(pe), Z(pn), R.murekkep); this.yazi('Rampa', X(pe) + 9, Z(pn) + 15, R.yazi, 'left', 500);
    const gx = X(s.kon.es), gy = Z(s.kon.ns);
    if (s.bitti || s.yer) { const x = X(s.u.tr[0]), y = Z(s.u.tr[1]); if (s.bitti) { g.strokeStyle = R.murekkep; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 8, y - 8); g.lineTo(x + 8, y + 8); g.moveTo(x + 8, y - 8); g.lineTo(x - 8, y + 8); g.stroke(); } }
    if (s.kayip) {
      g.strokeStyle = R.murekkep; g.lineWidth = 1; g.setLineDash([3, 4]); g.beginPath(); g.moveTo(gx, gy); g.lineTo(kE, kN); g.stroke(); g.setLineDash([]);
      if (s.son) { const x = X(s.son[1]), y = Z(s.son[2]); g.fillStyle = R.son; g.strokeStyle = R.hale; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y - 8); g.lineTo(x + 7.5, y + 5.5); g.lineTo(x - 7.5, y + 5.5); g.closePath(); g.fill(); g.stroke(); this.yazi('Son GPS', x, y + 21, R.son, 'center', 600); }
      if (s.yer) { const x = X(s.yer[0]), y = Z(s.yer[1]); g.fillStyle = R.yer; g.strokeStyle = R.hale; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y - 8); g.lineTo(x + 8, y); g.lineTo(x, y + 8); g.lineTo(x - 8, y); g.closePath(); g.fill(); g.stroke(); const so = x < kE; this.yazi('Roketin kendi tahmini', x + (so ? -12 : 12), y + 4, R.yer, so ? 'right' : 'left', 600); }
      g.strokeStyle = R.hale; g.lineWidth = 5; g.beginPath(); g.arc(kE, kN, 8, 0, 7); g.stroke(); g.strokeStyle = R.tahmin; g.lineWidth = 2.5; g.beginPath(); g.arc(kE, kN, 8, 0, 7); g.moveTo(kE - 13, kN); g.lineTo(kE + 13, kN); g.moveTo(kE, kN - 13); g.lineTo(kE, kN + 13); g.stroke();
    }
    if (!s.bitti) { g.fillStyle = R.murekkep; g.strokeStyle = R.hale; g.lineWidth = 2; g.beginPath(); g.arc(gx, gy, 7, 0, 7); g.fill(); g.stroke(); }
    const sag = gx >= kE; const uz = Math.hypot(gx - kE, gy - kN), ad1 = s.bitti ? 'Gerçek iniş' : 'Gerçek konum';
    if (s.kayip) { const dy = uz < 34 ? (gy >= kN ? 14 : -6) : 4; if (sag && gx > W - 100) this.yazi(ad1, gx + 8, gy - 16, R.murekkep, 'right', 600); else this.yazi(ad1, gx + (sag ? 14 : -14), gy + dy, R.murekkep, sag ? 'left' : 'right', 600); this.yazi(s.yer ? 'Birleşik tahmin' : 'Tahmin', kE + (sag ? -17 : 17), kN + (uz < 34 ? 4 : 4), R.tahmin, sag ? 'right' : 'left', 600); }
    else if (s.t > s.u.tl) this.yazi(ad1, gx + 13, gy + 4, R.murekkep, 'left', 600);
    /* ölçek */
    if (this.kenar.olcek) { const [x, y] = this.kenar.olcek, L = ADIM.filter((a) => a * k.s <= 130).pop() ?? 1; g.beginPath(); g.moveTo(x, y - 5); g.lineTo(x, y); g.lineTo(x + L * k.s, y); g.lineTo(x + L * k.s, y - 5); g.strokeStyle = R.yaziHale; g.lineWidth = 4; g.stroke(); g.strokeStyle = R.murekkep; g.lineWidth = 1.5; g.stroke(); this.yazi(metre(L), x + 5, y - 6, R.murekkep, 'left', 500); }
  }
  kare(x, y, r) { const g = this.g; g.fillStyle = R.hale; g.strokeStyle = r; g.lineWidth = 2; g.beginPath(); g.rect(x - 5, y - 5, 10, 10); g.fill(); g.stroke(); }
  yazi(m, x, y, renk, hiza, kal, boy = 13) { const g = this.g; g.font = `${kal} semi-condensed ${boy}px "Mona Sans"`; g.textAlign = hiza; g.lineWidth = 4; g.strokeStyle = R.yaziHale; g.lineJoin = 'round'; g.strokeText(m, x, y); g.fillStyle = renk; g.fillText(m, x, y); }
}
