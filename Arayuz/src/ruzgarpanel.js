/* Paneldeki rüzgâr bölümü: aç/kapat, uçuş saatinin rüzgârı ya da canlı rüzgâr, çekme ve tablo. Hesap src/ruzgar.js içindedir. */
import RZ from './veri/ruzgar.json';
import { yon } from './okuma.js';
import { ALANLAR, Birlesik, anProfili, ruzgarOku } from './ruzgar.js';

const $ = (i) => document.getElementById(i), KM = 111194.93, SERVIS = 'https://api.open-meteo.com/v1/forecast', YENILE = 6e5;
const SAHA = { lucerne: [34.5, -116.96], far: [35.35, -117.81], stalbans: [44.82, -73.16], toney: [34.89, -86.62], princeton: [41.49, -89.5], bong: [42.63, -88.17], argonia: [37.17, -97.73], spaceport: [32.94, -106.91], timmins: [47.99, -81.85], santamargarida: [39.39, -8.29] };
const tr = (x, n = 0) => x.toLocaleString('tr-TR', { minimumFractionDigits: n, maximumFractionDigits: n }), saat = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`; };
const uzak = (a, b) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * Math.cos(a[0] / 57.29578)) * KM;
const sakla = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* yerel kayıt kapalı */ } }, getir = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
/** "39.39, -8.29" ya da "39,39 -8,29" */
export function koordinat(s) { const p = (s.includes('.') ? s.split(/[\s,;]+/) : s.replace(/,\s+/g, ' ').split(/[\s;]+/).map((x) => x.replace(',', '.'))).filter(Boolean).map(Number); return p.length === 2 && p.every(Number.isFinite) && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180 ? p : null; }

export class RuzgarPaneli {
  /** degisti: yeniden çiz. yerAl: tahmin edilen konum [e, n], yalnız GPS yokken */
  constructor(degisti, yerAl) {
    this.degisti = degisti; this.yerAl = yerAl; this.b = new Birlesik(); this.u = null; this.tablo = ''; this.hata = ''; this.mesgul = false; const o = getir('ruzgar') ?? {};
    this.ac = !!o.ac; this.kay = o.kay === 'canli' ? 'canli' : 'ucus'; this.yer = ['saha', 'tahmin', 'elle'].includes(o.yer) ? o.yer : 'saha'; this.koo = typeof o.koo === 'string' ? o.koo : ''; this.oto = !!o.oto; this.saat = 0; const v = getir('ruzgarVeri'); this.veri = v?.j?.hourly?.time?.length && Array.isArray(v.ll) ? v : null;
    $('rzAc').onchange = (e) => { this.ac = e.target.checked; this.kaydet(); }; $('rzYer').onchange = (e) => { this.yer = e.target.value; this.hata = ''; this.kaydet(); if (this.yer === 'elle') $('rzKoo').focus(); }; $('rzKoo').onchange = (e) => { this.koo = e.target.value.trim(); this.kaydet(); }; $('rzKoo').onkeydown = (e) => { if (e.key === 'Enter') { this.koo = e.target.value.trim(); this.cek(); } };
    $('rzSaat').onchange = (e) => { this.saat = +e.target.value; this.kaydet(); }; $('rzOto').onchange = (e) => { this.oto = e.target.checked; this.kaydet(); if (this.oto && (!this.veri || Date.now() - this.veri.an > YENILE)) this.cek(); }; $('rzCek').onclick = () => this.cek();
    document.querySelectorAll('#rzKay button').forEach((b) => b.onclick = () => { this.kay = b.dataset.k; this.kaydet(); });
    setInterval(() => { if (this.ac && this.kay === 'canli') { if (this.oto && this.veri && Date.now() - this.veri.an > YENILE && !this.mesgul) this.cek(); this.yaz(); this.degisti(); } }, 3e4);
  }
  kaydet() { sakla('ruzgar', { ac: this.ac, kay: this.kay, yer: this.yer, koo: this.koo, oto: this.oto }); this.yaz(); this.degisti(); }
  yukle(u) { this.u = u; this.hata = ''; this.yaz(); }
  get saha() { return this.u.ll ?? SAHA[this.u.yer]; }
  /** Çekilmiş veri bu saha için mi? Koordinatı elle yazılan veri her uçuşta kullanılır. */
  get uygun() { return this.veri && (this.veri.tur === 'elle' ? this.yer === 'elle' : uzak(this.veri.ll, this.saha) < 5e4) ? this.veri : null; }
  /** Kullanılacak rüzgâr: { L, no } | { yer, no } | null */
  kaynak() {
    const u = this.u; if (this.kay === 'ucus') { const r = RZ[u.i]; return r ? { L: r.p, no: 'u' + u.i } : u.w ? { yer: u.w, no: 'y' + u.i } : null; }
    const v = this.uygun; if (!v) return null; const z = this.saat || Math.floor(Date.now() / 6e4) * 6e4, son = Date.parse(v.j.hourly.time.at(-1) + 'Z'), no = `c${v.an}|${z}`; if (z > son + 36e5) return null;
    if (this.onb?.no !== no) { const L = anProfili(v.j, z); this.onb = { no, L }; } return this.onb.L ? this.onb : null;
  }
  /** GPS'siz inişte tahmini birleşik olanla değiştirir; roketin kendi tahmini st.yer içinde kalır. */
  uygula(st, M) {
    this.etkin = false; if (!this.ac || !st.kayip || !st.son || st.dur.evre < 4) return; const p = this.kaynak(); if (!p || (p.yer && !st.dur.surukle)) return;
    const z = this.b.hesapla(M, st.iz, st.son, st.u.ta, p, p.no), k = this.b.konum(z, Math.min(st.t, st.Y.kson), p); if (!k) return;
    this.etkin = true; st.yer = [st.dur.e, st.dur.n]; st.dur = { ...st.dur, e: k[0], n: k[1], r: k[2] ?? st.dur.r }; st.iz = z; st.olcum = !!this.b.m || !!p.yer;
  }
  async cek() {
    if (this.mesgul) return; let ll = this.saha, tur = this.yer; this.hata = '';
    if (tur === 'elle') { ll = koordinat(this.koo); if (!ll) { this.hata = 'Koordinatı enlem, boylam sırasıyla yazın. Örnek: 39.3900, -8.2895'; this.yaz(); $('rzKoo').focus(); return; } }
    else if (tur === 'tahmin') { const p = this.yerAl(); if (p) ll = [ll[0] + p[1] / KM, ll[1] + p[0] / KM / Math.cos(ll[0] / 57.29578)]; }
    ll = ll.map((x) => +x.toFixed(2)); this.mesgul = true; this.yaz(); const k = new AbortController(), z = setTimeout(() => k.abort(), 15000);
    try {
      const r = await fetch(`${SERVIS}?latitude=${ll[0]}&longitude=${ll[1]}&hourly=${ALANLAR}&wind_speed_unit=ms&timezone=GMT&past_hours=2&forecast_hours=48`, { signal: k.signal, referrerPolicy: 'no-referrer' }), j = await r.json().catch(() => null);
      if (!r.ok || !j?.hourly) throw new Error(r.status === 429 ? 'cok' : 'yanit'); if (!anProfili(j, Date.now())) throw new Error('eksik'); this.veri = { ll, tur, an: Date.now(), j: { elevation: j.elevation, hourly: j.hourly } }; this.saat = 0; sakla('ruzgarVeri', this.veri);
    } catch (e) { this.hata = { cok: 'Hava servisi kısa sürede çok istek aldı. Birkaç dakika sonra yeniden çekin.', yanit: 'Hava servisi bu istek için veri vermedi. Koordinatı denetleyip yeniden çekin.', eksik: 'Bu konum için rüzgâr verisi eksik geldi. Yakın bir koordinat deneyin.' }[e.message] ?? 'Hava servisine ulaşılamadı. İnternet bağlantısını denetleyip yeniden çekin.'; }
    clearTimeout(z); this.mesgul = false; this.yaz(); this.degisti();
  }
  yaz() {
    const { u } = this; if (!u) return; const canli = this.kay === 'canli', r = RZ[u.i], v = this.uygun; $('rzAc').checked = this.ac; $('rzIc').hidden = !this.ac; $('rzNe').hidden = this.ac; $('s-ruzgar').classList.toggle('acik', this.ac); if (!this.ac) return;
    document.querySelectorAll('#rzKay button').forEach((b) => b.setAttribute('aria-checked', b.dataset.k === this.kay)); $('rzCanli').hidden = !canli; $('rzYer').value = this.yer; $('rzKooK').hidden = this.yer !== 'elle'; if (document.activeElement !== $('rzKoo')) $('rzKoo').value = this.koo; $('rzOto').checked = this.oto; $('rzCek').disabled = this.mesgul; $('rzCek').textContent = this.mesgul ? 'Çekiliyor' : 'Canlı rüzgârı çek';
    if (!canli) { const d = r && new Date(Date.parse(r.z) + r.d * 6e4), g = d?.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); $('rzBilgi').textContent = !r ? this.kaynak() ? 'Bu uçuş için yalnız 10 m yükseklikteki rüzgâr var. Daha yukarısının arşivi 2021 baharında başlıyor.' : 'Bu uçuşun günü kayıtta yok, o günün rüzgârı bulunamaz. Canlı rüzgârla deneyebilirsiniz.' : r.k ? `${g}, yerel saat ${d.toISOString().slice(11, 16).replace(':', '.')}. Rüzgâr kalkış saatine göre alındı.` : `${g}. Kalkış saati kayıtta yok, gündüz ortalaması (10.00-16.00) kullanılıyor.`; }
    else $('rzBilgi').textContent = 'Bu, kayıtlı bir uçuş. Canlı rüzgâr o günün rüzgârı değildir, sonuç yalnız deneme içindir.';
    if (canli) {
      const s = $('rzSaat'), T = v ? v.j.hourly.time.map((t) => Date.parse(t + 'Z')).filter((t) => t > Date.now()) : [], an = T[0] + '|' + T.length + '|' + v?.an; if (s.dataset.an !== an) { s.dataset.an = an; const bug = new Date().getDate(); s.innerHTML = '<option value="0">Şimdi</option>' + T.map((t) => { const g = new Date(t).getDate(); return `<option value="${t}">${g === bug ? 'Bugün' : g === new Date(Date.now() + 864e5).getDate() ? 'Yarın' : 'Öbür gün'} ${saat(t)}</option>`; }).join(''); if (!T.includes(this.saat)) this.saat = 0; } s.value = String(this.saat); s.disabled = !v;
      const eski = v && Date.now() - v.an > 864e5, bilgi = v ? `${tr(v.ll[0], 2)}; ${tr(v.ll[1], 2)} için ${eski ? new Date(v.an).toLocaleDateString('tr-TR') + ' ' : ''}${saat(v.an)} çekildi.${this.kaynak() ? ' İnternet kesilse de 48 saat kullanılır.' : ' Tahminin süresi doldu, yeniden çekin.'}` : 'Bu yer için henüz rüzgâr çekilmedi.'; $('rzDurum').textContent = (this.hata ? this.hata + ' ' : '') + (this.hata && !v ? '' : bilgi); $('rzDurum').classList.toggle('hatali', !!this.hata);
    }
    this.tablo = null;
  }
  /** Ölçümler sekmesi için: h irtifasındaki ve 10 m'deki rüzgâr. Birleştirme kapalıyken uçuş saatinin rüzgârı gösterilir. */
  goster(h) {
    const canli = this.ac && this.kay === 'canli', r = RZ[this.u.i], p = canli ? this.kaynak() : r ? { L: r.p } : this.u.w ? { yer: this.u.w } : null;
    if (!p) return { ust: null, alt: null, yok: canli ? 'Canlı rüzgâr henüz çekilmedi. Rüzgâr sekmesinden çekebilirsiniz.' : 'Uçuşun günü bilinmediği için hava servisinden rüzgârı alınamadı.' };
    return p.L ? { ust: h > 30 ? ruzgarOku(p.L, h) : null, alt: ruzgarOku(p.L, 10) } : { ust: null, alt: p.yer };
  }
  /** Hava servisinden gelen rüzgâr, yüksekliğe göre */
  tabloYaz(st, M, ok) {
    if (!this.ac) return; const p = this.kaynak(), H = p?.yer ? [10] : [10, 200, 500, 1000, 2000, 3000, 4500, 6000, 8000].filter((h) => h === 10 || h < st.u.ap);
    const h = p ? H.map((x) => { const w = p.yer ?? ruzgarOku(p.L, x); return `<tr><th scope="row">${tr(x)} m</th><td>${ok(...w)}${tr(Math.hypot(...w), 1)} m/s</td><td>${yon(w)}</td></tr>`; }).join('') : '';
    const m = !p ? '' : st.kayip && st.dur.evre >= 4 ? this.etkin ? '' : 'Roket henüz rüzgâr ölçmedi, kendi tahmini gösteriliyor.' : st.bitti ? '' : 'GPS kesilip iniş başlayınca devreye girer.', an = h + m; if (an === this.tablo) return; this.tablo = an; $('rzTab').hidden = !h; $('rzTab').tBodies[0].innerHTML = h; $('rzBekle').hidden = !m; $('rzBekle').textContent = m;
  }
}
