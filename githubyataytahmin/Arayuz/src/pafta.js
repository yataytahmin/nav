/* 2D haritanın zemini: uçuş yerinin havadan görüntüsü, üstünde eşyükselti eğrileri. Açık ve koyu görünüşte aynıdır.
   Aynı görüntü ve yükseklik 3D arazide de kullanılır. Konumlar metre; e doğu, n kuzey, arazi merkezine göre. */
import ISCI from 'isci:pafta';
import { hazirla } from './pafta_hesap.js';
import { araziMetni } from './arazidosya.js';
import { HR as R } from './renk.js';

/* her eğri 40 noktalık parçalara bölünür, parçanın sınır kutusu saklanır */
const parcala = ({ k, n }) => { const L = []; let i = 0; for (const s of n) { for (let a = 0; a < s - 1; a += 40) { const b = Math.min(s - 1, a + 40); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let j = a; j <= b; j++) { const x = k[i + 2 * j], y = k[i + 2 * j + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } L.push([i + 2 * a, i + 2 * b, x0, x1, y0, y1]); } i += 2 * s; } return { k, L }; };
/* yalnız görünen parçalar, ekran noktası olarak */
const yolCiz = (g, { k, L }, x, y, s, W, H) => { g.beginPath(); let son = -1; for (const [a, b, x0, x1, y0, y1] of L) { if (x + x1 * s < 0 || x + x0 * s > W || y + y1 * s < 0 || y + y0 * s > H) continue; if (son !== a) g.moveTo(x + k[a] * s, y + k[a + 1] * s); for (let i = a + 2; i <= b; i += 2) g.lineTo(x + k[i] * s, y + k[i + 1] * s); son = b; } g.stroke(); };

export class Pafta {
  constructor(degisti) { this.degisti = degisti; this.onc = document.createElement('canvas'); this.no = 0; this.p = null; }
  async yukle(u) {
    this.m = u.yerM; if (this.ad === u.yer) { this.no++; return; } this.ad = u.yer; this.p = null; const no = this.is = (this.is ?? 0) + 1; this.isci?.terminate(); this.isci = null;
    let metin; try { metin = await araziMetni('arazi', u.yer); } catch (e) { console.warn('Harita görüntüsü indirilemedi:', e.message); if (this.is === no) this.ad = null; /* uçuş yeniden seçilince baştan dener */ return; } if (!metin || this.is !== no) return;
    const al = (v) => { if (this.is !== no) { v.k?.forEach((b) => b?.close?.()); return; } if (v.k) { this.p = { ...v, egri: null }; this.t0 = performance.now(); } else this.p.egri = v.egri.map((e) => ({ ince: parcala(e.ince), ana: parcala(e.ana), et: e.et })); this.no++; this.degisti(); };
    const sayfada = () => hazirla(metin, al).catch((e) => console.warn('Harita görüntüsü açılamadı:', e.message));
    let w; try { w = this.isci = new Worker(this.adres ??= URL.createObjectURL(new Blob([ISCI], { type: 'text/javascript' }))); } catch { sayfada(); return; }
    const birak = () => { w.terminate(); if (this.isci === w) this.isci = null; }; w.onmessage = ({ data: d }) => { if (d.hata) { birak(); if (this.is === no) sayfada(); return; } al(d.v); if (d.v.egri) birak(); }; w.onerror = (e) => { e.preventDefault(); birak(); if (this.is === no) sayfada(); }; w.postMessage({ no, metin });
  }
  /** Zemini çizer. X, Z: metreyi noktaya çeviren işlevler, s: nokta/metre. Hazır resim kenar paylıdır: harita kayarken
      yerinden oynatılıp kullanılır, pay bitince hafif, harita durunca tam kalitede yeniden çizilir */
  ciz(g, X, Z, s, gW, gH, d, oynak) {
    const p = this.p; if (!p) return false; const [me, mn] = this.m, gx = X(me), gy = Z(mn), an = [gW, gH, d, this.no].join(), o = this.son; let r = 0, sx = 0, sy = 0;
    const PAY = Math.ceil(Math.min(gW, gH) * .12 * d) / d, W = gW + 2 * PAY, H = gH + 2 * PAY; if (o && o.an === an) { r = s / o.s; sx = gx - o.x0 * r; sy = gy - o.y0 * r; }
    const uyar = r > .9 && r < 1.22 && sx <= 0 && sy <= 0 && sx + W * r >= gW && sy + H * r >= gH, tam = uyar && !o.hafif && Math.abs(r - 1) < 1e-6 && Math.abs(sx + PAY) < .01 && Math.abs(sy + PAY) < .01;
    if (!tam && !(oynak && uyar)) {
      const x0 = gx + PAY, y0 = gy + PAY; this.son = { an, s, x0, y0, hafif: oynak }; r = 1; sx = sy = -PAY; const c = this.onc; if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); } const o = c.getContext('2d', { alpha: false }); o.setTransform(d, 0, 0, d, 0, 0); o.fillStyle = R.zemin; o.fillRect(0, 0, W, H); o.imageSmoothingQuality = oynak ? 'low' : 'high';
      p.k.forEach((k, i) => { if (!k) return; const b = p.boy[i] * s; if (i && b < 90) return; /* yalnız görünen parça */ const q = k.width / b, a0 = Math.max(0, (b / 2 - x0) * q), b0 = Math.max(0, (b / 2 - y0) * q), a1 = Math.min(k.width, (W - x0 + b / 2) * q), b1 = Math.min(k.height, (H - y0 + b / 2) * q); if (a1 > a0 && b1 > b0) o.drawImage(k, a0, b0, a1 - a0, b1 - b0, x0 - b / 2 + a0 / q, y0 - b / 2 + b0 / q, (a1 - a0) / q, (b1 - b0) / q); });
      { /* görüntünün ayrıntısı bitince düz renk öne çıkar */ let t = 1e9; p.k.forEach((k, i) => { if (k && Math.abs(gW / 2 - gx) < p.boy[i] * s * .45 && Math.abs(gH / 2 - gy) < p.boy[i] * s * .45) t = Math.min(t, p.boy[i] * s / k.width); }); const f = Math.min(.55, Math.max(0, (t - 2.5) / 9)); if (f > 0) { o.globalAlpha = f; o.fillStyle = p.duz; o.fillRect(0, 0, W, H); o.globalAlpha = 1; } }
      if (p.egri) { const E = p.egri[s > .16 ? 0 : 1], yari = p.boy[s > .16 ? 1 : 0] * s / 2; o.save(); o.beginPath(); o.rect(x0 - yari, y0 - yari, 2 * yari, 2 * yari); o.clip(); o.strokeStyle = R.egri; o.lineJoin = 'bevel'; o.lineWidth = .7; yolCiz(o, E.ince, x0, y0, s, W, H); o.lineWidth = 1.4; yolCiz(o, E.ana, x0, y0, s, W, H); o.restore();
        o.font = '500 semi-condensed 11px "Mona Sans"'; o.textAlign = 'center'; o.textBaseline = 'middle'; const kon = []; for (const [e, k, a, m] of E.et) { const x = x0 + e * s, y = y0 + k * s; if (x < PAY + 70 || y < PAY + 40 || x > W - PAY - 50 || y > H - PAY - 60 || kon.some(([i, j]) => Math.hypot(x - i, y - j) < 210)) continue; kon.push([x, y]); o.save(); o.translate(x, y); o.rotate(a); o.lineWidth = 4; o.lineJoin = 'round'; o.strokeStyle = R.yaziHale; o.strokeText(m, 0, 0); o.fillStyle = R.egriYazi; o.fillText(m, 0, 0); o.restore(); } }
    }
    const f = Math.min(1, (performance.now() - (this.t0 ?? 0)) / 350); g.globalAlpha = f; g.drawImage(this.onc, sx, sy, W * r, H * r); g.globalAlpha = 1; if (f < 1) this.degisti(); return true;
  }
}
