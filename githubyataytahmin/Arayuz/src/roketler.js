/* Uçuşlarda kullanılan roketlerin referans ölçüleri (metre). x: burun ucundan geriye, r: yarıçap.
   kaynak: 'dosya'   -> ekibin/üreticinin yayımladığı OpenRocket dosyasından, birebir
           'yayin'   -> yayımlanmış ölçülerden (RocketPy uçuş örnekleri, ekip sayfası)
           'temsili' -> roketin adı biliniyor, ölçüsü yayımlanmamış; oranlar irtifa ve motor sınıfına göre seçildi */
const MAVI = '#2F6DB5', LACI = '#1E3F73', SIYAH = '#23282D', BEYAZ = '#E9ECEE', KIRMIZI = '#C23A2E', GRI = '#9AA5AD', SARI = '#E2B13C', YESIL = '#2F7D5B', TURUNCU = '#D9692B', KARBON = '#33383D';
/* yamuk kanat noktaları */
const yamuk = (kok, uc, ok, aci) => [[0, 0], [aci, ok], [aci + uc, ok], [kok, 0]];
/* gövde boruları burundan geriye dizilir */
const R = (o) => { let x = o.burun.L; const govde = o.govde.map(([L, renk, r2]) => { const p = { x, L, r1: o.r, r2: r2 ?? o.r, renk }; x += L; return p; }); return { n: 3, sinif: o.kaynak === 'temsili' ? null : 'katı yakıt', ...o, govde, boy: x }; };

export const ROKETLER = {
  godevil: R({ ad: 'GoDevil 38', ekip: 'Harvey Mudd College', kaynak: 'dosya', r: .02035, burun: { L: .2413, tip: 'haack', renk: MAVI }, govde: [[.3048, MAVI], [.2492, LACI], [.9144, MAVI]],
    kanat: [{ n: 3, x: .2413 + .3048 + .2492 + .6731, p: yamuk(.2016, .0495, .0472, .129), renk: MAVI }, { n: 2, x: .62, p: yamuk(.09, .05, .012, .02), renk: LACI }], not: 'Orta gövdedeki iki küçük çıkıntı kamera yuvasıdır.' }),
  adventurer: R({ ad: 'Madcow Adventurer', ekip: 'Harvey Mudd College', kaynak: 'dosya', r: .02875, burun: { L: .3353, tip: 'haack', renk: MAVI }, govde: [[.4064, MAVI], [.0762, LACI], [.8382, MAVI], [.0381, MAVI, .02342]],
    kanat: [{ n: 3, x: .3353 + .4064 + .0762 + .57785, p: [[0, 0], [.1532, .0762], [.2, .08255], [.2302, 0]], renk: MAVI }] }),
  vulcanite: R({ ad: 'LOC Vulcanite', ekip: 'Harvey Mudd College', kaynak: 'dosya', r: .0292, burun: { L: .2413, tip: 'ogive', renk: MAVI }, govde: [[.254, MAVI], [.8636, MAVI]],
    kanat: [{ n: 3, x: .2413 + .254 + .8636 - .1143 - .0127, p: [[0, 0], [.05715, .08255], [.09525, .08255], [.1143, 0]], renk: MAVI }] }),
  ddvulcanite: R({ ad: 'LOC Vulcanite (çift paraşütlü)', ekip: 'Harvey Mudd College', kaynak: 'dosya', r: .0287, burun: { L: .2413, tip: 'ogive', renk: MAVI }, govde: [[.1397, MAVI], [.254, MAVI], [.019, LACI], [.8636, MAVI]],
    kanat: [{ n: 3, x: .2413 + .1397 + .254 + .019 + .8636 - .1143 - .0127, p: [[0, 0], [.05715, .08255], [.09525, .08255], [.1143, 0]], renk: MAVI }] }),
  weasel: R({ ad: 'LOC Weasel', ekip: 'Harvey Mudd College', kaynak: 'dosya', r: .02085, burun: { L: .2032, tip: 'ogive', renk: MAVI }, govde: [[.3302, MAVI], [.6858, MAVI]],
    kanat: [{ n: 3, x: .2032 + .3302 + .6858 - .15875 - .03175, p: [[0, 0], [.0889, .0508], [.13335, .0508], [.15875, 0]], renk: MAVI }] }),
  dx3: R({ ad: 'Madcow Mini DX3', ekip: 'Harvey Mudd College', kaynak: 'dosya', r: .02045, burun: { L: .1651, tip: 'ogive', renk: MAVI }, govde: [[.2032, KIRMIZI], [.5588, KIRMIZI]],
    kanat: [{ n: 3, x: .1651 + .2032 + .5588 - .1372 - .0076, p: yamuk(.1372, .0382, .0429, .0743), renk: MAVI }] }),
  byu: R({ ad: 'BYU FAR roketi', ekip: 'BYU Rocketry', kaynak: 'dosya', r: .0778, burun: { L: .6414, tip: 'ogive', renk: GRI }, govde: [[.4318, SIYAH], [.0508, GRI], [.8509, SIYAH], [.8509, SIYAH], [.1715, SIYAH, .054]],
    kanat: [{ n: 3, x: .6414 + .4318 + .0508 + .8509 + .5588, p: yamuk(.3566, .1234, .1852, .3566), renk: SIYAH }] }),
  hedy: R({ ad: 'Hedy', ekip: 'TU Wien Space Team', kaynak: 'yayin', sinif: 'sıvı yakıt (etanol, sıvı oksijen)', r: .0664, burun: { L: .561, tip: 'haack', renk: KIRMIZI }, govde: [[.62, BEYAZ], [.75, BEYAZ], [.75, KARBON], [.781, BEYAZ], [.245, SIYAH, .054]],
    kanat: [{ n: 4, x: 3.707 - .25, p: [[0, 0], [.195, .108], [.25, .108], [.25, -.012]], renk: SIYAH }] }),
  genesis: R({ ad: 'Genesis', ekip: 'Faraday Rocketry UPV', kaynak: 'yayin', r: .047, burun: { L: .27, tip: 'haack', renk: TURUNCU }, govde: [[.7, SIYAH], [.5, BEYAZ], [.902, SIYAH]],
    kanat: [{ n: 4, x: 2.372 - .25, p: yamuk(.2, .11, .105, .09), renk: TURUNCU }] }),
  cavour: R({ ad: 'Cavour', ekip: 'PoliTo Rocket Team', kaynak: 'yayin', r: .052, burun: { L: .52, tip: 'haack', renk: LACI }, govde: [[.75, BEYAZ], [.5, LACI], [.952, BEYAZ]],
    kanat: [{ n: 4, x: 2.7224 - .2104, p: yamuk(.2, .07, .1, .13), renk: LACI }] }),
  camoes: R({ ad: 'Camões', ekip: 'RED, Instituto Superior Técnico', kaynak: 'yayin', r: .0715, burun: { L: .455, tip: 'haack', renk: KIRMIZI }, govde: [[.7, BEYAZ], [.45, KIRMIZI], [.87, BEYAZ], [.048, SIYAH, .037]],
    kanat: [{ n: 4, x: 1.1884 + 1.0866, p: yamuk(.185, .15, .155, .035), renk: KIRMIZI }] }),
  prometheus: R({ ad: 'Prometheus', ekip: 'Western Engineering Rocketry', kaynak: 'yayin', r: .06985, burun: { L: .742, tip: 'haack', renk: '#4F2683' }, govde: [[.5, BEYAZ], [.2, '#4F2683'], [.787, BEYAZ]],
    kanat: [{ n: 3, x: 2.229 - .273, p: yamuk(.268, .136, .13, .066), renk: '#4F2683' }] }),
  intrepid: R({ ad: 'Intrepid III', ekip: 'Illinois Space Society', kaynak: 'yayin', r: .05105, burun: { L: .5, tip: 'haack', renk: KARBON }, govde: [[.9, KARBON], [.18, TURUNCU], [1.798, KARBON]],
    kanat: [{ n: 4, x: 3.378 - .2032 - .03, p: yamuk(.2032, .0762, .08255, .154), renk: KARBON }], not: 'Boy ve çap yayımlanmış; burun boyu orantılıdır.' }),
  bifrost: R({ ad: 'Bifrost', ekip: 'Propulse NTNU', kaynak: 'yayin', sinif: 'sıvı yakıt (etanol, azot oksit)', r: .1, burun: { L: .75, tip: 'haack', renk: SIYAH }, govde: [[1.0, BEYAZ], [.9, SIYAH], [1.15, BEYAZ], [1.1, SIYAH]],
    kanat: [{ n: 4, x: 4.9 - .42, p: yamuk(.38, .16, .2, .18), renk: SIYAH }], not: 'Boy, çap ve kütle yayımlanmış; kanat orantılıdır.' }),
  beanboozler: R({ ad: 'Beanboozler', ekip: 'AerospaceNU', kaynak: 'temsili', r: .033, burun: { L: .3, tip: 'ogive', renk: YESIL }, govde: [[.45, BEYAZ], [.05, YESIL], [.85, BEYAZ]],
    kanat: [{ n: 3, x: 1.65 - .19, p: yamuk(.17, .06, .07, .09), renk: YESIL }], not: 'Çap (66 mm) biliniyor, boy yayımlanmamış.' }),
  trd: R({ ad: 'TRD', ekip: 'AerospaceNU', kaynak: 'temsili', r: .0508, burun: { L: .42, tip: 'ogive', renk: KIRMIZI }, govde: [[.6, SIYAH], [.06, KIRMIZI], [.9, SIYAH]], kanat: [{ n: 4, x: 1.98 - .24, p: yamuk(.22, .1, .1, .09), renk: KIRMIZI }] }),
  spruce: R({ ad: 'Spruce Goose', ekip: 'AerospaceNU', kaynak: 'temsili', r: .0508, burun: { L: .4, tip: 'ogive', renk: SARI }, govde: [[.5, BEYAZ], [.05, SIYAH], [.75, BEYAZ]], kanat: [{ n: 3, x: 1.7 - .24, p: yamuk(.22, .1, .11, .1), renk: SARI }] }),
  beanstack: R({ ad: 'Beanstack', ekip: 'AerospaceNU', kaynak: 'temsili', r: .033, burun: { L: .26, tip: 'ogive', renk: YESIL }, govde: [[.62, BEYAZ], [.07, SIYAH], [.8, YESIL]], kademe: .26 + .62,
    kanat: [{ n: 3, x: .88 - .13, p: yamuk(.12, .05, .055, .06), renk: YESIL }, { n: 3, x: 1.75 - .19, p: yamuk(.17, .08, .085, .08), renk: SIYAH }], not: 'İki kademeli; kayıt üst kademeye ait sayıldı.', kalan: 'ust' }),
  oorr: R({ ad: 'OORR', ekip: 'AerospaceNU', kaynak: 'temsili', r: .0508, burun: { L: .45, tip: 'haack', renk: TURUNCU }, govde: [[.65, BEYAZ], [.06, TURUNCU], [1.0, BEYAZ]], kanat: [{ n: 4, x: 2.16 - .24, p: yamuk(.22, .08, .1, .12), renk: TURUNCU }] }),
  teapot: R({ ad: 'Teapot', ekip: 'AerospaceNU', kaynak: 'temsili', r: .0508, burun: { L: .4, tip: 'ogive', renk: MAVI }, govde: [[.5, BEYAZ], [.05, MAVI], [.8, BEYAZ]], kanat: [{ n: 3, x: 1.75 - .22, p: yamuk(.2, .09, .1, .09), renk: MAVI }] }),
  wyatt: R({ ad: 'W.Y.A.T.T.', ekip: 'AerospaceNU', kaynak: 'temsili', r: .0785, burun: { L: .5, tip: 'ogive', renk: SIYAH }, govde: [[.7, KIRMIZI], [.06, SIYAH], [1.0, KIRMIZI]], kanat: [{ n: 4, x: 2.26 - .3, p: yamuk(.28, .13, .15, .12), renk: SIYAH }], not: 'Yönlendirilebilir paraşüt denemesi.', kanopi: 'parafoil' }),
  mbta: R({ ad: 'MBTA', ekip: 'AerospaceNU', kaynak: 'temsili', r: .0785, burun: { L: .6, tip: 'ogive', renk: SIYAH }, govde: [[.75, TURUNCU], [.06, SIYAH], [1.1, TURUNCU]], kanat: [{ n: 4, x: 2.51 - .32, p: yamuk(.3, .13, .16, .14), renk: SIYAH }] }),
  signy: R({ ad: 'Signý', ekip: 'ÆSIR, KTH', kaynak: 'temsili', r: .075, burun: { L: .6, tip: 'haack', renk: SIYAH }, govde: [[.8, BEYAZ], [.7, SIYAH], [1.2, BEYAZ]], kanat: [{ n: 4, x: 3.3 - .3, p: yamuk(.28, .1, .13, .14), renk: SIYAH }] }),
  eclipse: R({ ad: 'Eclipse', ekip: 'ASAT, Selanik', kaynak: 'temsili', r: .07, burun: { L: .55, tip: 'haack', renk: SARI }, govde: [[.7, SIYAH], [.4, SARI], [1.05, SIYAH]], kanat: [{ n: 4, x: 2.7 - .27, p: yamuk(.25, .1, .12, .12), renk: SARI }] }),
  hypower: R({ ad: 'HyPower', ekip: 'University of Bristol', kaynak: 'temsili', sinif: 'hibrit', r: .08, burun: { L: .6, tip: 'haack', renk: KIRMIZI }, govde: [[.8, BEYAZ], [.8, SIYAH], [1.2, BEYAZ]], kanat: [{ n: 4, x: 3.4 - .32, p: yamuk(.3, .12, .14, .14), renk: KIRMIZI }] }),
  northspace: R({ ad: 'North Space roketi', ekip: 'North Space', kaynak: 'temsili', r: .06, burun: { L: .45, tip: 'ogive', renk: LACI }, govde: [[.6, BEYAZ], [.06, LACI], [1.0, BEYAZ]], kanat: [{ n: 3, x: 2.11 - .24, p: yamuk(.22, .1, .12, .1), renk: LACI }] }),
  hyperion1: R({ ad: 'Hyperion I', ekip: 'Western Engineering Rocketry', kaynak: 'temsili', sinif: 'hibrit', r: .07, burun: { L: .7, tip: 'haack', renk: '#4F2683' }, govde: [[.8, BEYAZ], [.7, '#4F2683'], [1.1, BEYAZ]], kanat: [{ n: 4, x: 3.3 - .3, p: yamuk(.28, .13, .13, .1), renk: '#4F2683' }] }),
  hyperion2: R({ ad: 'Hyperion II', ekip: 'Western Engineering Rocketry', kaynak: 'temsili', sinif: 'hibrit', r: .07, burun: { L: .7, tip: 'haack', renk: SIYAH }, govde: [[.8, BEYAZ], [.7, '#4F2683'], [1.1, BEYAZ]], kanat: [{ n: 4, x: 3.3 - .3, p: yamuk(.28, .13, .13, .1), renk: SIYAH }] }),
  endurance: R({ ad: 'Endurance', ekip: 'Illinois Space Society', kaynak: 'temsili', r: .051, burun: { L: .45, tip: 'haack', renk: LACI }, govde: [[.75, TURUNCU], [.1, LACI], [1.3, TURUNCU]], kanat: [{ n: 4, x: 2.6 - .23, p: yamuk(.21, .08, .09, .13), renk: LACI }] }),
  kairos: R({ ad: 'Kairos', ekip: 'Illinois Space Society', kaynak: 'temsili', r: .051, burun: { L: .45, tip: 'haack', renk: SIYAH }, govde: [[1.1, TURUNCU], [.12, SIYAH], [1.5, LACI]], kademe: 1.55, kalan: 'alt',
    kanat: [{ n: 4, x: 1.55 - .2, p: yamuk(.18, .07, .08, .11), renk: SIYAH }, { n: 4, x: 3.17 - .25, p: yamuk(.23, .1, .11, .12), renk: SIYAH }], not: 'İki kademeli; kayıt alt kademeye ait.' }),
  stargazer11: R({ ad: 'Stargazer 1.1', ekip: 'Illinois Space Society', kaynak: 'temsili', r: .038, burun: { L: .33, tip: 'ogive', renk: LACI }, govde: [[.75, BEYAZ], [.09, TURUNCU], [1.0, LACI]], kademe: 1.08, kalan: 'alt',
    kanat: [{ n: 3, x: 1.08 - .16, p: yamuk(.14, .06, .065, .08), renk: TURUNCU }, { n: 3, x: 2.17 - .21, p: yamuk(.19, .08, .09, .1), renk: TURUNCU }], not: 'İki kademeli; kayıt alt kademeye ait.' }),
  stargazer12: R({ ad: 'Stargazer 1.2', ekip: 'Illinois Space Society', kaynak: 'temsili', r: .038, burun: { L: .33, tip: 'ogive', renk: TURUNCU }, govde: [[.75, LACI], [.09, BEYAZ], [1.0, BEYAZ]], kademe: 1.08, kalan: 'ust',
    kanat: [{ n: 3, x: 1.08 - .16, p: yamuk(.14, .06, .065, .08), renk: BEYAZ }, { n: 3, x: 2.17 - .21, p: yamuk(.19, .08, .09, .1), renk: LACI }], not: 'İki kademeli; kayıt üst kademeye ait.' }),
  crimson: R({ ad: 'Crimson Arrow', ekip: 'Palouse Aerospace, WSU', kaynak: 'temsili', r: .0785, burun: { L: .75, tip: 'haack', renk: '#A60F2D' }, govde: [[.8, '#5E6A71'], [.08, '#A60F2D'], [1.35, '#5E6A71']], kanat: [{ n: 4, x: 2.98 - .32, p: yamuk(.3, .12, .15, .16), renk: '#A60F2D' }] }),
};

/* uçuş sırası -> [roket, motor, kesinlik]; kesinlik yazılmadıysa kayıtta açıkça geçiyor */
const M = [['beanboozler', 'L265'], ['beanboozler', 'J285'], ['trd'], ['beanboozler', 'J1799'], ['trd', 'K1440'], ['spruce'], ['trd'], ['spruce'], ['beanboozler'], ['spruce'], ['beanstack', 'I327DM ve G72'], ['oorr'], ['oorr'], ['teapot'], ['wyatt'], ['mbta', 'L805'],
  ['byu', 'O5500X'], ['hedy', 'kendi sıvı motoru'], ['signy'], ['eclipse'], ['hypower'], ['genesis', 'L995'], ['northspace'], ['bifrost', 'kendi sıvı motoru'], ['cavour', 'L995'], ['camoes'],
  ['vulcanite', 'H128W'], ['dx3', 'H128W'], ['adventurer', 'J510W'], ['adventurer', 'J530'], ['dx3', 'G77R'], ['dx3', null, 'muhtemel'], ['adventurer', 'J825R'], ['dx3', null, 'muhtemel'], ['dx3', null, 'muhtemel'], ['ddvulcanite', 'I140W'], ['weasel', 'H128W'], ['adventurer', 'J530'], ['adventurer', 'J570W'], ['ddvulcanite', 'J270W'],
  ['godevil', 'J150'], ['godevil', 'J354'], ['godevil', 'J394'], ['godevil', 'J510W'], ['godevil', 'J570W'], ['godevil', 'J825R'], ['weasel', 'G80T'],
  ['hyperion1'], ['hyperion2'], ['endurance'], ['intrepid'], ['intrepid'], ['kairos'], ['stargazer11'], ['stargazer12', 'iki J motoru'], ['prometheus', 'M1520'], ['crimson']];
/* motor -> [yakıtın ticari adı, alev türü]; ThrustCurve kayıtlarından. Alev türleri alev.js içinde */
const YAKITLAR = { L265: ['Mellow', 'sari'], J285: ['Classic', 'sari'], J1799: ['Warp 9', 'warp'], K1440: ['White Thunder', 'beyaz'], L805: ['White', 'beyaz'], 'I327DM ve G72': ['Dark Matter', 'kara'], H128W: ['White Lightning', 'beyaz'], I140W: ['White Lightning', 'beyaz'], J270W: ['White Lightning', 'beyaz'], J510W: ['White Lightning', 'beyaz'], J570W: ['White Lightning', 'beyaz'], G77R: ['Redline', 'kirmizi'], J825R: ['Redline', 'kirmizi'], G80T: ['Blue Thunder', 'mavi'], J530: ['Imax', 'beyaz'], J150: ['Mellow', 'sari'], J354: ['White', 'beyaz'], J394: ['Green3', 'yesil'], L995: ['Red Lightning', 'kirmizi'], M1520: ['Blue Streak', 'mavi'], O5500X: ['Propellant X', 'beyaz'] };
export const roketi = (i) => { const [k, motor, kesin] = M[i], R0 = ROKETLER[k], y = YAKITLAR[motor], tip = y?.[1] ?? (/sıvı/.test(R0.sinif ?? '') ? 'etanol' : R0.sinif === 'hibrit' ? 'hibrit' : 'beyaz'); return { anahtar: k, ...R0, motor: motor ?? null, yakit: y?.[0] ?? null, yakitTip: tip, muhtemel: kesin === 'muhtemel' }; };
export const KAYNAK = { dosya: 'Yayımlanmış OpenRocket dosyasından, birebir', yayin: 'Yayımlanmış ölçülerden', temsili: 'Temsili ölçü, gerçek ölçüsü yayımlanmamış' };

/** Burun eğrisi: uçtan tabana u=0..1 için yarıçap oranı */
export const burun = (tip, u) => tip === 'haack' ? (() => { const a = Math.acos(1 - 2 * u); return Math.sqrt((a - Math.sin(2 * a) / 2) / Math.PI); })() : Math.sqrt(Math.max(0, 1 - (1 - u) ** 2)) * 0.35 + 0.65 * Math.sin(u * Math.PI / 2);

/** Yan görünüş: metre cinsinden SVG yolları (burun yukarıda, eksen x=0) */
export function silueti(r) {
  const P = [], N = 14; let a = '', b = ''; for (let i = 0; i <= N; i++) { const x = r.burun.L * i / N, y = r.r * burun(r.burun.tip, i / N); a += `${i ? 'L' : 'M'}${y.toFixed(4)},${x.toFixed(4)}`; b = `L${(-y).toFixed(4)},${x.toFixed(4)}` + b; }
  for (const k of r.kanat) { const yon = k.n === 2 ? [1, -1] : k.n === 4 ? [1, -1] : [1, -.5]; for (const s of yon) P.push({ d: 'M' + k.p.map(([x, y]) => `${(s * (r.r * .98) + s * y).toFixed(4)},${(k.x + x).toFixed(4)}`).join('L') + 'Z', renk: k.renk, tur: 'kanat' }); if (k.n === 3) { const w = r.r * .07; P.push({ d: `M${-w},${k.x}L${w},${k.x}L${w},${k.x + k.p[k.p.length - 1][0]}L${-w},${k.x + k.p[k.p.length - 1][0]}Z`, renk: k.renk, tur: 'on' }); } }
  P.push({ d: a + b + 'Z', renk: r.burun.renk, tur: 'burun' }); for (const g of r.govde) P.push({ d: `M${-g.r1},${g.x}L${g.r1},${g.x}L${g.r2},${g.x + g.L}L${-g.r2},${g.x + g.L}Z`, renk: g.renk, tur: 'govde' });
  const S = { kanat: 0, govde: 1, burun: 1, on: 2 }; P.sort((p, q) => S[p.tur] - S[q.tur]); const en = Math.max(...r.kanat.map((k) => r.r + Math.max(...k.p.map((p) => p[1])))); return { P, en, boy: r.boy };
}
