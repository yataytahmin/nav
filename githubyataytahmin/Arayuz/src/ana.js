import UC from './veri/ucuslar.json';
import { motorKur, konum } from './motor.js';
import { roketi, silueti, KAYNAK } from './roketler.js';
import { Harita, metre } from './harita.js';
import { Sahne } from './sahne.js';
import { YERLER, YUKSEKLIK, KAR } from './arazi.js';
import HAVA_K from './veri/hava.json';
import { sesHizi } from './dalga.js';
import { cizgi, gul, isaret, yon } from './okuma.js';
import { R, koyuMu, temaYap } from './renk.js';
import { RuzgarPaneli } from './ruzgarpanel.js';
import RZ from './veri/ruzgar.json';

const $ = (i) => document.getElementById(i), tr = (x, n = 0) => x.toLocaleString('tr-TR', { minimumFractionDigits: n, maximumFractionDigits: n }), sn = (x) => tr(Math.abs(x), 1) + ' s';
const azalt = matchMedia('(prefers-reduced-motion:reduce)').matches, RK = UC.map((u) => roketi(u.i));
/* yer rüzgârı kalkış saatinin kaydından; 53'ün günü bilinmediği için eski değeri geçersiz */
for (const u of UC) u.w = RZ[u.i]?.p[1].slice(1) ?? (u.i === 53 ? null : u.w);
const UYARI = {
  22: 'Kayıtta basınç 2,8. saniyede sıçrıyor ve cihaz tepede hâlâ 224 m/s gösteriyor. Bu bölüm kullanılmadı. Tepe 867 m yerine, inişin başladığı irtifayla uyuşan 662 m alındı.',
  17: 'Etikette EuRoC22 yazıyor, ancak kayıt ekibin 12 Ekim 2025 tarihli EuRoC uçuşuyla eşleşiyor (tepe 5231 m).',
  56: 'Dosya adında 16 Nisan 2023 yazıyor, ancak içindeki tarih 22 Haziran 2023 ve koordinatlar Spaceport America. Roket bu nedenle Crimson Arrow olarak alındı, rüzgâr da 22 Haziran için indirildi.',
  50: 'Bu uçuşun tırmanış kaydı ve rampa konumu yok. Roketin tepe noktasının altından kalktığı varsayıldı.', 49: 'Rampa konumu kayıtta yok. Roketin tepe noktasının altından kalktığı varsayıldı.' };
const S = { u: null, r: null, Y: null, t: 0, oynuyor: false, hiz: 1, gorunus: 2, kes: '300', kesinti: [], sekme: 'olcum', ani: true, kirli: true };
let M, ruz, harita, sahne = null, sonKare = 0, sonPanel = 0, panelAnahtar = '';

/* ---- çizim yardımcıları ---- */
function silSvg(svg, r, yatay) {
  const s = silueti(r), yol = s.P.map((p) => `<path d="${p.d}" fill="${p.renk}" style="stroke:var(--cizim)" stroke-width="${(s.boy * .0016).toFixed(5)}"/>`).join('');
  if (!yatay) { svg.setAttribute('viewBox', `${-s.en} 0 ${2 * s.en} ${s.boy}`); svg.innerHTML = yol; return s; }
  const W = 268, k = (W - 2) / s.boy, H = 2 * s.en * k, y = H / 2 + 8, c = r.r * k; svg.setAttribute('viewBox', `0 0 ${W} ${H + 42}`);
  svg.setAttribute('aria-label', `${r.ad}, boy ${tr(r.boy, 2)} m, çap ${tr(r.r * 2000)} mm`);
  svg.innerHTML = `<g transform="translate(1 ${y}) rotate(-90) scale(${k}) ">${yol}</g><g style="stroke:var(--ikinci)" fill="none"><path d="M1 ${H + 17}V${H + 27}M${W - 1} ${H + 17}V${H + 27}M1 ${H + 22}H${W - 1}"/></g><rect x="${W / 2 - 42}" y="${H + 12}" width="84" height="20" style="fill:var(--govde)"/><text x="${W / 2}" y="${H + 27}" text-anchor="middle">${tr(r.boy, 2)} m</text>`; void c; return s;
}

/* ---- uçuş seçimi: roketler tek sırada ve aynı ölçekte, altında ekip ekip uçuşlar ---- */
function rafKur() {
  const g = new Map(), hepsi = new Map(); UC.forEach((u, i) => { const r = RK[i], e = r.ekip; if (!g.has(e)) g.set(e, new Map()); const m = g.get(e); if (!m.has(r.anahtar)) m.set(r.anahtar, []); m.get(r.anahtar).push(i); hepsi.set(r.anahtar, r); });
  $('rafAlt').textContent = `${hepsi.size} roket, ${UC.length} uçuş. Roketler aynı ölçekte. Açmak için rokete ya da listedeki uçuşa basın.`;
  const dz = $('dizi'), sirali = [...hepsi].sort((a, b) => a[1].boy - b[1].boy), PX = Math.round(Math.max(38, Math.min(64, innerHeight * .055))); dz.style.setProperty('--m', PX + 'px');
  for (let m = 1; m <= 5; m++) { const c = document.createElement('i'); c.style.bottom = m * PX + 'px'; c.style.transform = 'translateY(100%)'; c.textContent = m + ' m'; dz.append(c); }
  /* roketin uçuşları, en yükseği önce */ const ucuslari = (k) => UC.map((_, i) => i).filter((i) => RK[i].anahtar === k).sort((a, b) => UC[b].ap - UC[a].ap);
  const ad = document.createElement('p'); ad.id = 'diziAd'; ad.setAttribute('aria-hidden', 'true'); const vur = (k) => { dz.classList.toggle('on', !!k); dz.querySelectorAll('button').forEach((b) => b.classList.toggle('sec', b.dataset.k === k)); const r = hepsi.get(k ?? S.r?.anahtar); const l = r ? ucuslari(r.anahtar) : []; ad.innerHTML = r ? `${r.ad}<small>${tr(r.boy, 2)} m, ${r.ekip}.${k && l.length > 1 ? ` ${l.length} uçuşundan en yükseği açılır: ${tr(UC[l[0]].ap)} m` : ''}</small>` : ''; }; rafVur = vur;
  for (const [k, r] of sirali) { const b = document.createElement('button'), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), z = silSvg(svg, r); svg.setAttribute('width', (z.en * 2 * PX).toFixed(1)); svg.setAttribute('height', (z.boy * PX).toFixed(1)); svg.setAttribute('aria-hidden', 'true'); b.dataset.k = k; b.setAttribute('aria-label', `${r.ad}, ${r.ekip}, ${tr(r.boy, 2)} m. Uçuşunu aç`); b.append(svg); b.onpointerenter = b.onfocus = () => vur(k); b.onpointerleave = b.onblur = () => vur(null); /* açık olan roketse bulunduğu uçuşta kalır */ b.onclick = () => { if (S.r.anahtar !== k) sec(ucuslari(k)[0]); $('raf').close(); }; dz.append(b); } dz.append(ad);
  const L = [...g].sort((a, b) => [...b[1].values()].flat().length - [...a[1].values()].flat().length);
  for (const [ekip, m] of L) { const d = document.createElement('section'); d.className = 'ekip'; d.innerHTML = `<h3>${ekip}</h3>`;
    for (const [k, l] of [...m].sort((a, b) => RK[b[1][0]].boy - RK[a[1][0]].boy)) { const r = RK[l[0]], s = document.createElement('div'); s.className = 'rk'; s.dataset.k = k; s.onpointerenter = () => vur(k); s.onpointerleave = () => vur(null);
      l.forEach((i, n) => { const b = document.createElement('button'); b.dataset.i = i; b.innerHTML = `<b${n ? ' class="gizli"' : ''}>${r.ad}</b>${n ? '<b></b>' : ''}<span>${ucusZamani(UC[i], r)}</span><em>${tr(UC[i].ap)} m</em>`; b.onfocus = () => vur(k); b.onclick = () => { sec(i); $('raf').close(); }; s.append(b); }); d.append(s); }
    $('liste').append(d); }
}
let rafVur = () => {};
/** Uçuşun günü ve biliniyorsa yerel kalkış saati; kayıtta yoksa yarışması ya da motoru */
function ucusZamani(u, r, uzun) {
  const z = RZ[u.i]; if (z) { const d = new Date(Date.parse(z.z) + z.d * 6e4); return (uzun ? d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : `${d.getUTCDate()}.${d.getUTCMonth() + 1}.${d.getUTCFullYear()}`) + (z.k ? ', ' + d.toISOString().slice(11, 16).replace(':', '.') : ''); }
  const m = u.ad.match(/^EuRoC(\d\d)/); if (m) return `EuRoC 20${m[1]}`; return /^HMC J/.test(u.ad) ? `${kisaAd(u, r)} motoruyla` : kisaAd(u, r);
}
function kisaAd(u, r) {
  const a = u.ad; let m; const gun = (y, o, g) => `${+g}.${o}.${y}`;
  if ((m = a.match(/^AerospaceNU (\d+)-(\d+)-(\d+)/))) return gun(m[1], m[2], m[3]);
  if ((m = a.match(/^HMC (\d{4})-?(\d\d)-?(\d\d).*\((\d\d\.\d\d)\)/))) return `${gun(m[1], m[2], m[3])}, ${m[4]}`;
  if ((m = a.match(/^HMC (J\d+\w*)$/))) return m[1]; if ((m = a.match(/^HMC (?:Adventurer|DDVulcanite|Weasel) (\w+) (\d{4})(?:-(\d\d)-(\d\d))?/))) return `${m[1]}, ${m[3] ? gun(m[2], m[3], m[4]) : m[2]}`;
  if ((m = a.match(/^Illinois (\d{4})(\d\d)(\d\d)$/))) return gun(m[1], m[2], m[3]); if ((m = a.match(/booster (\d{4})-(\d\d)$/))) return `Ekim ${m[1]}`;
  return a.replace(/^(Illinois|EuRoC\d+) /, (x) => x.startsWith('E') ? x : '');
}

/* ---- seçim ve kesintiler ---- */
/* haritanın köşesindeki yer adı ve kaynak. S.duz: arazi verisi açılamadı, 3D düz zeminle çizilir */
function yerYaz() { const y = YERLER[S.u.yer], k = $('yerAd').children; k[0].textContent = y.ad; k[1].textContent = S.duz ? 'Arazi verisi yok. 3D\'deki düz zemin temsilidir.' : 'Görüntü: ' + y.goruntu.replace(' havadan görüntüsü', '') + (/Sentinel/.test(y.goruntu) ? '' : '. Ufuk: Sentinel-2 cloudless 2016, EOX (CC BY 4.0)'); }
function duzMu(d) { if (S.duz === d) return; S.duz = d; yerYaz(); roketYaz(); }
function sec(i) {
  S.u = UC[i]; S.r = RK[i]; S.Y = M.yukle(S.u); S.t = S.u.tl - 2; S.oynuyor = false; if (S.kes === '1000' && S.u.ap < 1050) S.kes = '300'; if (S.kes === 'ozel') S.kes = '300'; S.ani = true; harita.mod = 'oto'; if (sahne) { sahne.mod = 'oto'; sahne.yukle(S.u, S.Y, S.r); }
  S.duz = false; yerYaz(); $('ucusAd').textContent = S.r.ad; $('ucusAlt').textContent = `${S.r.ekip}, ${ucusZamani(S.u, S.r, true)}`; rafVur(null); document.querySelectorAll('#dizi button').forEach((b) => b.classList.toggle('simdi', b.dataset.k === S.r.anahtar)); silSvg($('ucusSil'), S.r); $('ucusSil').setAttribute('preserveAspectRatio', 'xMidYMid meet');
  harita.pafta.yukle(S.u); ruz.yukle(S.u);
  document.querySelectorAll('.rk button').forEach((b) => b.setAttribute('aria-current', +b.dataset.i === i)); roketYaz(); kesUygula(); location.hash = i; panelAnahtar = ''; profil = null; tuslar(); kirlet();
}
function roketYaz() {
  const { r, u } = S; $('rAd').textContent = r.ad; $('rEkip').textContent = r.ekip + (r.muhtemel ? '. Kayıtta roketin adı yok, bu roket olması muhtemel.' : ''); silSvg($('rCiz'), r, true);
  $('rMotor').textContent = `Çap ${tr(r.r * 2000)} mm. ` + (r.motor ? `Motor ${r.motor}${r.yakit ? ` (${r.yakit})` : ''}${r.sinif ? ', ' + r.sinif : ''}, ` : r.sinif && r.sinif !== 'katı yakıt' ? `${r.sinif[0].toLocaleUpperCase('tr') + r.sinif.slice(1)} motor, ` : 'Motor adı bilinmiyor, ') + `${u.yanlar.length > 1 ? 'iki yanma' : `${tr(u.yan, 1)} s yanma`}.`;
  $('rKay').textContent = KAYNAK[r.kaynak] + '. Renkler ve gövde yazısı temsilidir.';
  const L = [`Kayıttaki adı: ${u.ad}.`]; if (r.not) L.push(r.not); L.push(`Bu uçuşun en yüksek hızı ${tr(MACH(u)[1])} m/s, yani Mach ${tr(MACH(u)[0], 2)}. ${HIZ_K[u.hizK]}`);
  L.push('İnişteki irtifa ve GPS noktaları gerçek kayıttır. Uçuş yazılımına verilen ivme bu yörüngeden türetilir. İniş tahmini ivmeölçeri kullanmaz.'); { const s = u.ga?.filter((x) => x != null).length; L.push(s ? 'Grafikte kesinti anındaki GPS irtifası, alıcının kendi ölçümüdür ve rampaya göre verilir. Mavi eğri uçuş kaydındaki irtifadır, bu yüzden ikisi birbirinden ayrı düşebilir.' : 'Bu kayıtta GPS alıcısının irtifası yok. Grafikte kesinti anı için barometre irtifası gösterilir.'); }
  { const y = YERLER[u.yer]; const hv = HAVA_K[u.i], yar = /EuRoC|SAC|IREC/.test(u.ad); L.push(S.duz ? `Arazi: ${y.ad}. Arazi verisi açılamadı. 3D'deki düz zemin temsilidir, gerçek yükseklikleri göstermez.` : `Arazi: ${y.ad}. ${y.goruntu}, yükseklik ${YUKSEKLIK}. Ufuktaki dağlar, göller ve kıyılar 130 km'ye kadar gerçek yükseklik verisi ve Sentinel-2 görüntüsüdür. Görüntü uçuş günü çekilmemiştir.${u.yer === 'lucerne' ? '' : ' Bitkilerin yeri görüntüden bulundu, boyları temsilidir.'}${KAR[u.i] ? ` Hava kaydına göre o gün yerde ${KAR[u.i]} cm kar vardı.` : ''}${u.i === 16 ? ' Bu kayıtta koordinat yok. Yer, roketin adından ve basınç irtifasından çıkarıldı.' : ''}${u.i === 41 ? ' Rampanın yeri kayıtta yok, ekibin aynı göldeki öteki uçuşlarından alındı.' : ''}`); L.push(hv ? `Gökyüzü: ${yar ? 'yarışma günlerinin ortalama' : 'uçuş gününün'} hava kaydından (Open-Meteo, ERA5). Alçak bulut %${hv[0]}, orta %${hv[1]}, yüksek %${hv[2]}, nem %${hv[3]}. Bulutların biçimi temsilidir.` : 'Gökyüzü: uçuşun günü bilinmediği için hava temsilidir.'); }
  if (Math.max(...MACH(u)) > .8) L.push(`Ses hızı, standart atmosferden irtifaya göre hesaplandı. 3D görünüşteki şoklar, şlieren fotoğrafında göründükleri gibi çizilir. Gerçekte gözle zor seçilir. Buhar konisi yalnız nemli havada oluşur.`);
  if (!r.yakit && r.yakitTip === 'beyaz') L.push('Motorun yakıtı bilinmiyor, alev rengi temsilidir.'); if (UYARI[u.i]) L.push(UYARI[u.i]); $('rNot').innerHTML = L.map((x) => `<p>${x}</p>`).join('');
}
let macB = null; /** [en yüksek Mach, en yüksek hız m/s] */
const MACH = (u) => { if (macB?.u === u) return macB.x; let m = 0, h = 0; for (let t = u.tl; t < u.ta; t += .05) { const k = konum(S.Y, t), v = Math.hypot(k.vh, k.ve, k.vn); h = Math.max(h, v); m = Math.max(m, v / sesHizi(YERLER[u.yer].kot + k.h)); } macB = { u, x: [m, h] }; return macB.x; };
const HIZ_K = {
  'ivme+cihaz': 'Uçuş bilgisayarının hızı, ivmeölçer ve barometre birleştirilerek bulundu.', ivme: 'İvmeölçer kaydı barometreyle birleştirilerek bulundu.', cihaz: 'Uçuş bilgisayarının kaydettiği hız barometreyle birleştirilerek bulundu.',
  GPS: "Kayıtta yalnız GPS var ve itki sırasında kilidi kopuyor. Hız, GPS'in serbest yükselişte ölçtüğü hıza uyan sürükleme hesabıyla bulundu.", benzer: 'GPS tırmanışta kilidini kaybettiği için hız hesapla bulundu. Sürükleme, aynı roketin öbür uçuşlarından alındı, bu yüzden değer yaklaşıktır.' };
const altIn = (h) => { const L = S.u.h; if (h === 300) return S.u.kes; for (let k = 0; k < L.length; k += 2) if (L[k] > S.u.ta && L[k + 1] < h) return L[k]; return null; };
function kesUygula() { if (S.kes === 'yok') S.kesinti = []; else if (S.kes !== 'ozel') { const t = altIn(+S.kes); S.kesinti = t == null ? [] : [[t, 1e6]]; } M.kesintiler(S.kesinti); S.ani = false; kirlet(); }
const kesik = (t) => S.kesinti.find((k) => t >= k[0] && t < k[1]);
function simdiKes() {
  const k = kesik(S.t); if (k) { const L = S.kesinti.map((x) => x === k ? [x[0], S.t] : x).filter((x) => x[1] - x[0] > .05 && x[0] <= S.t); S.kesinti = L; } else S.kesinti = S.kesinti.filter((x) => x[1] <= S.t).slice(-3).concat([[S.t, 1e6]]);
  S.kes = 'ozel'; kesUygula(); tuslar();
}

/* ---- durum paneli ---- */
const EVRE = ['Bekliyor', 'Rampada', 'Motor yanıyor', 'Süzülerek tırmanıyor', 'Paraşütle iniyor', 'Paraşütle iniyor', 'İndi'];
function cerceve() {
  const { u, Y, t } = S, kon = konum(Y, Math.max(t, u.tl)), dur = M.durum(), son = M.sonGps(t), bitti = t >= Y.kson, yerde = Y.indi && t >= Y.kson;
  const kayip = (dur.yas > 1.5 || (dur.surukle && !dur.guven)) && t > u.tl, st = { u, Y, t, kon, dur, son, iz: M.iz(), kayip, bitti, yerde, ani: S.ani, yer: null }; st.hiz = t < u.tl || yerde ? 0 : Math.hypot(kon.vh, kon.ve, kon.vn); st.mach = st.hiz / sesHizi(YERLER[u.yer].kot + kon.h);
  ruz.uygula(st, M); return st;
}
const ok = (e, n) => `<svg viewBox="-10 -10 20 20" aria-hidden="true"><path d="M0-9L6 6 0 3-6 6z" fill="currentColor" transform="rotate(${(Math.atan2(e, n) * 57.29578).toFixed(0)})"/></svg>`;
function panel(st) {
  const { u, kon, dur, son, kayip, bitti, Y } = st, g = bitti ? u.tr : [kon.e, kon.n], d = (x, y) => Math.hypot(x - g[0], y - g[1]), hT = d(dur.e, dur.n), hS = son ? d(son[1], son[2]) : 0; let b, a;
  if (st.t < u.tl) { b = 'Rampada'; a = `Kalkışa ${sn(u.tl - st.t)} var. Uçuş yazılımı başlangıç noktasını ölçtü.`; }
  else if (kayip) { b = bitti ? (hT <= dur.r ? 'Roket arama alanının içine indi' : 'Roket arama alanının dışına indi') : `GPS yok, ${sn(dur.yas)}`; const f = hS - hT; a = bitti ? (Y.indi ? '' : `Kayıt ${tr(u.h.at(-1))} m irtifada bitiyor. `) + (f >= 0 ? `Tahmin, son GPS konumundan ${tr(f)} m daha yakın.` : `Bu uçuşta son GPS konumu ${tr(-f)} m daha yakındı.`) : st.yer ? st.olcum ? 'Konum, hava tahmini ve roketin ölçtüğü rüzgârla ilerletiliyor.' : 'Roket rüzgârı ölçemedi. Konum yalnız hava tahminiyle ilerletiliyor.' : dur.surukle ? 'Konum, inişte ölçülen rüzgârla ilerletiliyor.' : dur.evre >= 4 ? 'Rüzgâr henüz ölçülmedi. Son GPS konumu gösteriliyor.' : 'Konum, ivmeölçerle hesaplanıyor.'; }
  else { b = bitti ? 'İndi, GPS açık' : EVRE[dur.evre]; a = bitti ? 'GPS hiç kesilmedi, konum doğrudan biliniyor.' : dur.evre >= 4 ? (dur.ruzgarVar ? 'GPS alınıyor, rüzgâr ölçülüyor.' : 'GPS alınıyor.') : 'GPS alınıyor.'; }
  yaz('dBas', isaret(st.t < u.tl ? 'gercek' : kayip ? 'tahmin' : 'canli') + `<span>${b}</span>`); yaz('dAlt', a);
  /* büyük değer: GPS yokken tahminin hatası, GPS varken irtifa */
  const h = Math.max(0, st.yerde ? 0 : kon.h), buyuk = (x) => x >= 1e4 ? `${tr(x / 1000, 1)}<small>km</small>` : `${tr(x)}<small>m</small>`, sat = (k, x, y) => `<li>${isaret(k)}<span>${x}</span><b>${y}</b></li>`; let H;
  if (kayip) {
    const im = [['tahmin', hT]], bilinir = dur.r <= 6e4; if (st.yer) im.push(['roket', d(...st.yer)]); im.push(['son', hS]);
    H = `<p>${st.yer ? 'Birleşik tahminin hatası' : 'Tahminin hatası'}</p><output id="hD">${buyuk(hT)}</output>${cizgi(im, bilinir ? dur.r : null)}<ul id="hL">${st.yer ? sat('roket', 'Roketin kendi tahmini', tr(im[1][1]) + ' m') : ''}${sat('son', 'Son GPS konumu', tr(hS) + ' m')}${sat('alan', 'Arama yarıçapı', bilinir ? tr(dur.r) + ' m' : 'belirsiz')}</ul>`;
  } else H = `<p>İrtifa</p><output id="hD">${buyuk(h)}</output>${cizgi([['gercek', h]], null, Math.max(u.ap, 1))}<p class="not">${bitti ? 'GPS kesilmediği için tahmine gerek kalmadı.' : 'GPS kesilince burada tahminin gerçek konumdan uzaklığı görünür.'}</p>`;
  yaz('isabet', H); if (S.sekme === 'ruzgar') ruz.tabloYaz(st, M, ok); if (S.sekme !== 'olcum') return;
  const dv = st.t < u.tl || st.yerde ? 0 : Math.round(kon.vh), L = [kayip ? ['', 'İrtifa', tr(h), 'm'] : ['', 'Arama yarıçapı', dur.r > 6e4 ? 'belirsiz' : tr(dur.r), dur.r > 6e4 ? '' : 'm'], ['', 'Düşey hız', (dv < 0 ? '−' : '') + tr(Math.abs(dv)), 'm/s'], ['', 'Hız', tr(st.hiz), 'm/s'], [st.mach >= .8 ? 'mach' : '', st.mach > 1.2 ? 'Mach, ses üstü' : st.mach >= .8 ? 'Mach, ses hızı civarı' : 'Mach', tr(st.mach, 2), ''], ['', 'En yüksek hız', tr(MACH(u)[1]), 'm/s'], ['', 'En yüksek Mach', tr(MACH(u)[0], 2), '']];
  yaz('deger', L.map(([c, x, y, z]) => `<div class="${c}"><dt>${x}</dt><dd>${y}${z ? ` <small>${z}</small>` : ''}</dd></div>`).join(''));
  /* yalnız hava servisinden gelen rüzgâr: roketin bulunduğu irtifada ve yere yakın */
  const w = ruz.goster(h), sr = (c, x, v) => `<div class="${c}"><span>${x}</span><b>${tr(Math.hypot(...v), 1)} m/s <small>${yon(v)}</small></b></div>`;
  yaz('gul', gul(w.ust, w.alt) + (w.ust ? sr('', `Rüzgâr, ${tr(h)} m yükseklikte`, w.ust) : '') + (w.alt ? sr('yr', 'Rüzgâr, 10 m yükseklikte', w.alt) : `<p>${w.yok}</p>`));
}
const yazili = new Map(); /** İçerik değişmediyse sayfaya dokunmaz */
function yaz(id, h) { if (yazili.get(id) === h) return; yazili.set(id, h); $(id).innerHTML = h; }
/* ---- panel sekmeleri ---- */
const SEKME = ['olcum', 'ruzgar', 'roket', 'goruntu'];
function sekme(k, odak) { S.sekme = k; for (const s of SEKME) { const b = $('s-' + s), a = s === k; b.setAttribute('aria-selected', a); b.tabIndex = a ? 0 : -1; $('p-' + s).hidden = !a; if (a && odak) b.focus(); } $('panel').scrollTop = 0; kirlet(); }
function tuslar() {
  const k = kesik(S.t); $('simdi').textContent = k ? "GPS'i geri ver" : "GPS'i şimdi kes"; $('simdi').classList.toggle('ver', !!k); $('simdi').disabled = S.t >= S.Y.kson || S.t < S.u.tl;
  document.querySelectorAll('#kes button').forEach((b) => { b.setAttribute('aria-checked', b.dataset.k === S.kes); if (b.dataset.k === '1000') b.disabled = S.u.ap < 1050; });
  $('oyn').title = $('oynY').textContent = S.oynuyor ? 'Duraklat' : S.t >= S.Y.son ? 'Baştan oynat' : 'Oynat'; $('oynS').setAttribute('d', S.oynuyor ? 'M4 3h4v14H4zM12 3h4v14h-4z' : 'M5 3l12 7-12 7z');
}

/* ---- zaman çizgisi: irtifa profili ---- */
let profil = null, zcK = null;
function zaman(st) {
  const c = $('zc'), b = (zcK ??= c.getBoundingClientRect()), d = Math.min(2, devicePixelRatio || 1), W = b.width, H = b.height; if (!W) return; if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); profil = null; }
  const { u, Y } = st, a = u.tl - 2, z = Y.son, X = (t) => (t - a) / (z - a) * W, ta = 21, hm = u.ap * 1.04, Q = (h) => H - ta - Math.max(0, h) / hm * (H - ta - 14); const an = JSON.stringify(S.kesinti);
  if (!profil || profil.an !== an) { const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; const g = o.getContext('2d'); g.scale(d, d); g.font = '500 semi-condensed 12.5px "Mona Sans"';
    const alan = () => { g.beginPath(); g.moveTo(X(u.tl), Q(0)); for (let i = 0; i < Y.N; i += 2) g.lineTo(X(Y.T[i]), Q(Y.h[i])); g.lineTo(X(z), Q(0)); g.closePath(); }, dolu = new Path2D(); dolu.moveTo(X(u.tl), Q(0)); for (let i = 0; i < Y.N; i += 2) dolu.lineTo(X(Y.T[i]), Q(Y.h[i])); dolu.lineTo(X(z), Q(0)); alan(); g.fillStyle = R.dolgu; g.fill();
    for (const [k0, k1] of S.kesinti) { const x0 = X(k0), x1 = Math.min(W, X(k1)); g.save(); alan(); g.clip(); g.fillStyle = R.kesik; g.fillRect(x0, 0, x1 - x0, H - ta); g.strokeStyle = R.tarama; g.lineWidth = 1; g.beginPath(); for (let x = x0 - H; x < x1; x += 7) { g.moveTo(x, H); g.lineTo(x + H, 0); } g.save(); g.beginPath(); g.rect(x0, 0, x1 - x0, H - ta); g.clip(); g.beginPath(); for (let x = x0 - H; x < x1; x += 7) { g.moveTo(x, H - ta); g.lineTo(x + H, -ta); } g.stroke(); g.restore(); g.restore(); g.strokeStyle = R.tahmin; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x0, 12); g.lineTo(x0, H - ta); g.stroke(); g.fillStyle = R.tahmin; const sag = x0 < W - 130; g.textAlign = sag ? 'left' : 'right'; g.fillText('GPS kesik', x0 + (sag ? 5 : -5), 11); }
    const kesN = S.kesinti.map(([k0]) => { const f = M.sonGps(k0 - 1e-6); if (!f || f[0] < u.tl) return null; const gps = f[10] != null; return { x: X(k0), y: Q(Math.min(gps ? f[10] : f[3], hm)), gps, m: `${gps ? 'GPS irtifası' : 'Barometre irtifası'} ${tr(Math.max(0, gps ? f[10] : f[3]))} m` }; }).filter(Boolean);
    g.beginPath(); for (let i = 0; i < Y.N; i += 2) { const x = X(Y.T[i]), y = Q(Y.h[i]); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.strokeStyle = R.murekkep; g.lineWidth = 1.75; g.lineJoin = 'round'; g.stroke();
    /* kesinti anındaki irtifa: noktası eğrinin yanında, yazısı eğrinin üstündeki boşlukta */
    let sonX = -99, sonY = 0; g.font = '600 semi-condensed 13px "Mona Sans"'; for (const n of kesN) { const w = g.measureText(n.m).width, sag = n.x + 12 + w < W; let y = Math.max(26, Math.min(H - ta - 6, n.y - 9)), x = sag ? n.x + 9 : n.x - 9 - w; if (x < sonX && Math.abs(y - sonY) < 16) y = Math.max(26, sonY - 16); g.beginPath(); g.moveTo(n.x - 6, n.y); g.lineTo(n.x + 6, n.y); g.strokeStyle = R.tahmin; g.lineWidth = 2; g.stroke(); g.beginPath(); g.arc(n.x, n.y, 4, 0, 7); g.fillStyle = R.yuz; g.fill(); g.stroke(); g.lineWidth = 4; g.strokeStyle = R.yuzHale; g.lineJoin = 'round'; g.textAlign = 'left'; g.strokeText(n.m, x, y); g.fillStyle = R.kesikYazi; g.fillText(n.m, x, y); sonX = x + w; sonY = y; } g.font = '500 semi-condensed 12.5px "Mona Sans"';
    for (const [x, y] of u.yanlar) { g.fillStyle = '#E0682A'; g.fillRect(X(u.tl + x), H - ta - 1, Math.max(2, X(u.tl + y) - X(u.tl + x)), 5); }
    g.fillStyle = R.yazi; g.textAlign = 'left'; const y = H - 5, et = [[u.tl, 'Kalkış'], [u.ta, `Tepe, ${tr(u.ap)} m`], [Y.kson, Y.indi ? 'İniş' : 'Kayıt sonu']]; let on = -99; for (const [t, m] of et) { const w = g.measureText(m).width; let x = X(t) - (t === Y.kson ? w : t === u.tl ? 0 : w / 2); x = Math.min(W - w, Math.max(on + 12, x)); g.fillText(m, x, y); on = x + w; g.strokeStyle = R.yazi; g.lineWidth = 1; g.beginPath(); g.moveTo(X(t), H - ta); g.lineTo(X(t), H - ta + 4); g.stroke(); }
    profil = { o, an, y: dolu }; }
  const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.drawImage(profil.o, 0, 0); g.setTransform(d, 0, 0, d, 0, 0); const x = Math.min(W - 1, X(S.t)); /* uçulan bölüm koyulaşır */ g.save(); g.beginPath(); g.rect(0, 0, x, H); g.clip(); g.fillStyle = R.gecen; g.fill(profil.y); g.restore(); g.fillStyle = R.murekkep; g.fillRect(x - 1, 0, 2, H - ta + 2); g.beginPath(); g.arc(x, Q(st.t < u.tl ? 0 : st.kon.h), 5.5, 0, 7); g.fill(); g.strokeStyle = R.hale; g.lineWidth = 2; g.stroke();
}
const git = (t) => { S.t = Math.max(S.u.tl - 2, Math.min(S.Y.son, t)); S.ani = true; kirlet(); };
const kirlet = () => { S.kirli = true; };

/* ---- görünüş ---- */
const KAM = { 2: [['oto', 'Otomatik'], ['tum', 'Tüm uçuş'], ['cevre', 'Roketin çevresi']], 3: [['oto', 'Otomatik'], ['takip', 'Yakın takip'], ['iki', 'İki roket'], ['tum', 'Tüm uçuş']] };
function kamTus() { const g = S.gorunus === 3 ? sahne : harita, k = $('kam'); if (k.dataset.g !== String(S.gorunus)) { k.dataset.g = S.gorunus; k.innerHTML = KAM[S.gorunus].map(([a, b]) => `<button data-a="${a}">${b}</button>`).join(''); k.querySelectorAll('button').forEach((b) => b.onclick = () => { const h = S.gorunus === 3 ? sahne : harita; h.mod = b.dataset.a; if (h === sahne) { sahne.yak = 1; sahne.elle = false; if (b.dataset.a === 'takip') sahne.el = .1; } kamTus(); kirlet(); }); } k.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.a === g?.mod)); }
/* Ekran kartı 3D çizimi düşürürse 2D'ye geçilir, kart hazır olunca sayfa aynı uçuşu aynı anda yeniden açar */
let kartDustu = false, uyariS = 0;
const ARAZI_YOK = 'Arazi verisi indirilemedi, 3D görünüşte düz zemin kullanılıyor. Yeniden denemek için uçuşu tekrar seçin.';
addEventListener('araziyok', (e) => { if (e.detail !== S.u?.yer) return; duzMu(true); uyar(ARAZI_YOK); });
function uyar(y, ms = 9000) { const h = $('hata3'); h.textContent = y; h.hidden = false; clearTimeout(uyariS); uyariS = setTimeout(() => h.hidden = true, ms); }
function yenidenAc() {
  try { sessionStorage.setItem('donus', JSON.stringify({ i: UC.indexOf(S.u), t: S.t, oynuyor: S.oynuyor, hiz: S.hiz, kes: S.kes, kesinti: S.kesinti, sekme: S.sekme, kal: $('kal').value })); sessionStorage.setItem('kart', Date.now()); } catch { uyar('3D için sayfayı yenileyin. 2D harita çalışmaya devam eder.'); return; }
  location.reload();
}
function kartIzle(c) {
  let acikti = false; c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); acikti = S.gorunus === 3; kartDustu = true; sahne = null; gorunus(2); if (acikti) uyar('Ekran kartı 3D çizimi durdurdu. Uçuş 2D haritada sürüyor.'); });
  c.addEventListener('webglcontextrestored', () => { if (!acikti) return; let son = 0; try { son = +sessionStorage.getItem('kart'); } catch { /* kapalı */ } if (Date.now() - son > 60000) yenidenAc(); else uyar('Ekran kartı 3D çizimi üst üste durdurdu. Ekran kartını kullanan diğer programları kapatıp 3D tuşuna basın.', 15000); });
}
function donus() {
  let d = null; try { d = JSON.parse(sessionStorage.getItem('donus')); sessionStorage.removeItem('donus'); } catch { /* kapalı */ } if (!d || !UC[d.i]) return;
  sec(d.i); S.kes = d.kes; S.kesinti = d.kesinti; kesUygula(); S.hiz = d.hiz; $('hiz').value = d.hiz; gorunus(3); if (sahne && d.kal !== 'oto') { $('kal').value = d.kal; sahne.kalite(d.kal); } sekme(d.sekme); git(d.t); if (d.oynuyor) (sahne?.arHazir ?? Promise.resolve()).then(() => { S.oynuyor = true; tuslar(); kirlet(); });
}
function gorunus(m) {
  if (m === 3 && kartDustu) return yenidenAc();
  if (m === 3 && !sahne) { try { sahne = new Sahne($('t3'), (n) => { if (n === 'arazi') { const d = !!sahne?.arazi.p?.duz; duzMu(d); if (!d && $('hata3').textContent === ARAZI_YOK) $('hata3').hidden = true; } kirlet(); }); kartIzle($('t3')); for (const [k] of AYAR) sahne.ayarla(k, ayar[k] / 100); sahne.yukle(S.u, S.Y, S.r); } catch (e) { console.warn(e); sahne = null; uyar('Bu tarayıcı 3D çizimi açamadı. Tarayıcı ayarlarında donanım hızlandırmayı açıp sayfayı yenileyin. 2D harita çalışmaya devam eder.'); return; } }
  S.gorunus = m; S.ani = true; $('t2').hidden = m === 3; $('t3').hidden = m === 2; $('etiketler').hidden = m === 2; $('buy').hidden = true; $('s-goruntu').hidden = m === 2; if (m === 2 && S.sekme === 'goruntu') sekme('olcum'); if (m === 2) $('yukle3').hidden = true; document.querySelectorAll('#mod button').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.m === m)); kamTus(); kirlet();
}
const YAN = matchMedia('(max-height:500px) and (orientation:landscape)'); /* yan tutulan telefon, stil.css ile aynı */
function kenarlar() { const dar = innerWidth <= 760 || YAN.matches, gor = $('gorus').getBoundingClientRect(); harita.kenar = { dar, ust: dar ? 60 : 14, sag: 0, alt: 0, sol: 0, taban: 20, pay: 116, kuzey: [gor.width - 28, 34], olcek: [18, gor.height - (dar ? 70 : 66)] }; if (sahne) sahne.kenar = { sag: 0, alt: 0, ust: dar ? 66 : 12 }; profil = zcK = null; kirlet(); }

function kare(z) {
  requestAnimationFrame(kare); const dt = Math.min(.1, (z - sonKare) / 1000); sonKare = z; if (!S.u) return;
  if (S.oynuyor) { S.t = Math.min(S.Y.son, S.t + dt * S.hiz); if (S.t >= S.Y.son) { S.oynuyor = false; } kirlet(); }
  if (!S.kirli) return; const bitti = M.git(S.t, 30000); S.kirli = !bitti; const st = cerceve();
  if (!bitti) st.t = Math.max(S.u.tl - 2, M.simdi());
  if (S.gorunus === 2) { harita.ciz(st, dt); if (harita.oynak) kirlet(); }
  else { if (S.oynuyor) sahne.uyarla(dt); const e = sahne.ciz(st, dt, azalt); if (sahne.oynak) kirlet(); etiket(e, st); const hz = !!sahne.hazir; $('yukle3').hidden = hz; if (!hz) { $('eG').hidden = $('eH').hidden = $('buy').hidden = true; } }
  S.ani = false; zaman(st); $('sure').textContent = st.t < S.u.tl ? `Kalkışa ${sn(S.u.tl - st.t)}` : `Kalkıştan ${sn(st.t - S.u.tl)} sonra`; const zc = $('zaman'); zc.setAttribute('aria-valuemin', 0); zc.setAttribute('aria-valuemax', Math.round(S.Y.son - S.u.tl)); zc.setAttribute('aria-valuenow', Math.round(st.t - S.u.tl)); zc.setAttribute('aria-valuetext', $('sure').textContent);
  const an = `${kesik(S.t) ? 1 : 0}|${S.oynuyor}|${S.kes}|${S.t >= S.Y.kson}|${S.t < S.u.tl}|${S.t >= S.Y.son}`; if (z - sonPanel > 90 || !S.oynuyor) { panel(st); sonPanel = z; } if (an !== panelAnahtar) { panelAnahtar = an; tuslar(); }
}
function etiket(e, st) {
  const a = $('eG'), b = $('eH'), k = (el, p, g) => { el.hidden = !p || !p.on; if (!el.hidden) el.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) ${g ? 'translate(-50%,16px)' : 'translate(-50%,-100%) translateY(-8px)'}`; };
  const H = e.hayalet, G = e.gercek; if (H) { const yakin = Math.hypot(H.x - G.x, H.y - G.y) < 74; b.textContent = `${st.yer ? 'Birleşik tahmin' : 'Tahmin'}, ${metre(e.ayri)} uzakta`; if (yakin && !st.yerde && Math.abs(H.y - G.y) < 28) { H.y = Math.min(H.y, G.y - 26); } } a.textContent = st.bitti ? 'Gerçek iniş' : 'Gerçek'; { /* üst kenarda kesilmesin */ const m = Math.min(G.y, H?.on ? H.y : 1e9); if (m < 46 && m > -400) { G.y += 46 - m; if (H) H.y += 46 - m; } } const tek = H || st.bitti || e.mod === 'tum'; k(a, tek ? G : null); k(b, H, st.yerde && H && Math.hypot(H.x - G.x, H.y - G.y) < 120);
  const y = $('buy'); y.hidden = e.bz < 1.5; if (!y.hidden) y.textContent = `Roketler ${tr(e.bz < 10 ? Math.round(e.bz * 2) / 2 : Math.round(e.bz), e.bz < 10 && Math.round(e.bz * 2) % 2 ? 1 : 0)} kat büyütülmüş`;
}

/* ---- görüntü ayarları: 100 önerilen değer. Tarayıcı izin verirse sonraki açılışta hatırlanır ---- */
const AYAR = [['parlama', 'Parlama'], ['temas', 'Köşe gölgesi'], ['hacim', 'Işık huzmeleri'], ['pus', 'Uzaklık pusu'], ['sacilma', 'Renk saçılması'], ['kabart', 'Yüzey kabartması']], ayar = Object.fromEntries(AYAR.map(([k]) => [k, 100]));
function ayarKur() {
  try { const o = JSON.parse(localStorage.getItem('goruntu') ?? '{}'); for (const [k] of AYAR) if (Number.isFinite(o[k])) ayar[k] = Math.min(200, Math.max(0, o[k])); } catch { /* yerel kayıt kapalıysa önerilen değerler kalır */ }
  $('ayL').innerHTML = AYAR.map(([k, a]) => `<label for="ay-${k}"><span>${a}</span><input id="ay-${k}" type="range" min="0" max="200" step="10"><output for="ay-${k}"></output></label>`).join('');
  const yaz = (k) => { const g = $('ay-' + k), v = ayar[k]; g.value = v; g.nextElementSibling.textContent = v ? `%${v}` : 'Kapalı'; sahne?.ayarla(k, v / 100); }, sakla = () => { try { localStorage.setItem('goruntu', JSON.stringify(ayar)); } catch { /* yok */ } };
  for (const [k] of AYAR) { yaz(k); $('ay-' + k).oninput = (e) => { ayar[k] = +e.target.value; yaz(k); sakla(); }; } $('ayS').onclick = () => { for (const [k] of AYAR) { ayar[k] = 100; yaz(k); } sakla(); };
}

/* ---- açık ve koyu görünüş ---- */
function tema(koyu) { temaYap(koyu); const a = koyu ? 'Açık renge geç' : 'Koyu renge geç'; $('tema').title = a; $('tema').setAttribute('aria-label', a); profil = null; kirlet(); }

/* ---- olaylar ---- */
function oynat() { if (S.t >= S.Y.son) { git(S.u.tl - 2); } S.oynuyor = !S.oynuyor; tuslar(); kirlet(); }
async function basla() {
  tema(koyuMu()); M = await motorKur(); harita = new Harita($('t2'), (n) => { if (n === 'mod') kamTus(); kirlet(); }); await Promise.all(['500', '600'].map((w) => document.fonts.load(`${w} semi-condensed 14px "Mona Sans"`, 'ğ1'))).catch(() => {}); rafKur(); ruz = new RuzgarPaneli(kirlet, () => { const s = cerceve(); return s.kayip ? [s.dur.e, s.dur.n] : null; });
  const h = parseInt(location.hash.slice(1)); sec(h >= 0 && h < UC.length ? h : 51); /* 51: açılış uçuşu, Illinois IREC 2023, 8571 m */ gorunus(2); kenarlar();
  $('oyn').onclick = oynat; $('bas').onclick = () => git(S.u.tl - 2); $('hiz').onchange = (e) => { S.hiz = +e.target.value; }; S.hiz = 1; $('simdi').onclick = simdiKes;
  document.querySelectorAll('#kes button').forEach((b) => b.onclick = () => { S.kes = b.dataset.k; kesUygula(); tuslar(); }); document.querySelectorAll('#mod button').forEach((b) => b.onclick = () => gorunus(+b.dataset.m));
  $('tema').onclick = () => { tema(!koyuMu()); try { localStorage.setItem('tema', koyuMu() ? 'koyu' : 'acik'); } catch { /* yerel kayıt kapalı */ } };
  SEKME.forEach((k) => { const b = $('s-' + k); b.onclick = () => sekme(k); b.onkeydown = (e) => { const y = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!y) return; e.preventDefault(); e.stopPropagation(); const L = SEKME.filter((x) => !$('s-' + x).hidden); sekme(L[(L.indexOf(k) + y + L.length) % L.length], true); }; });
  ayarKur(); $('kal').value = 'oto'; $('kal').onchange = (e) => sahne?.kalite(e.target.value);
  $('ucusBtn').onclick = () => { $('raf').showModal(); document.querySelector('.rk button[aria-current=true]')?.focus({ preventScroll: true }); $('rafIc').scrollTop = 0; rafVur(null); }; $('rafKapat').onclick = () => $('raf').close(); $('raf').onclick = (e) => { if (e.target === $('raf')) $('raf').close(); };
  $('panelAc').onclick = () => { const a = $('uyg').classList.toggle('acik'); $('panelAc').textContent = a ? 'Ayrıntıları gizle' : 'Ayrıntılar'; $('panelAc').setAttribute('aria-expanded', a); };
  const zc = $('zaman'); let tut = false, dev = false; const yer = (e) => { const b = zc.getBoundingClientRect(); git(S.u.tl - 2 + (e.clientX - b.left) / b.width * (S.Y.son - S.u.tl + 2)); }; zc.onpointerdown = (e) => { tut = true; dev = S.oynuyor; S.oynuyor = false; zc.setPointerCapture(e.pointerId); yer(e); }; zc.onpointermove = (e) => { if (tut) yer(e); }; zc.onpointerup = zc.onpointercancel = () => { if (tut) { tut = false; S.oynuyor = dev && S.t < S.Y.son; tuslar(); kirlet(); } };
  addEventListener('keydown', (e) => { if ($('raf').open || e.ctrlKey || e.metaKey || e.altKey || /SELECT|INPUT/.test(e.target.tagName)) return; const k = e.key.toLowerCase(); if (k === ' ') { if (e.target.tagName === 'BUTTON' || e.target.tagName === 'SUMMARY') return; e.preventDefault(); oynat(); } else if (k === 'arrowleft' || k === 'arrowright') { e.preventDefault(); git(S.t + (k === 'arrowleft' ? -2 : 2)); } else if (k === '2' || k === '3') gorunus(+k); else if (k === 'k') { if (!$('simdi').disabled) simdiKes(); } else if (k === 'home') git(-1e9); else if (k === 'end') git(1e9); });
  addEventListener('resize', kenarlar); new ResizeObserver(kenarlar).observe($('gorus')); donus(); window.__S = { S, ruz, M, sec, git, gorunus, get sahne() { return sahne; }, harita, cerceve }; requestAnimationFrame(kare);
}
basla().catch((e) => { console.error(e); document.body.insertAdjacentHTML('beforeend', '<p style="position:fixed;inset:auto 20px 20px;background:#fff;padding:16px;z-index:9">Uçuş yazılımı başlatılamadı. Tarayıcınız WebAssembly desteklemiyor olabilir. Güncel Chrome, Edge veya Firefox ile açın.</p>'); });
