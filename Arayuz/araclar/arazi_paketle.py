"""arazi_indir.py çıktısını src/veri/arazi/<yer>.json paketlerine çevirir.
Kullanım: python araclar/arazi_paketle.py <ara_klasor> <cikti_klasoru>"""
import base64, io, json, math, os, random, struct, sys, zlib
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageFilter, ImageStat, ImageChops
GIR, CIK = sys.argv[1], sys.argv[2]
GENIS = {'spaceport': 48000}
# bitki: 'agac' doku ve koyuluktan, 'cali' çevresinden koyu noktalardan bulunur; 'orman' yoğun iğne yapraklı
YER = {'lucerne': None, 'stalbans': 'agac', 'far': 'cali', 'toney': 'agac', 'santamargarida': 'agac', 'spaceport': 'cali', 'timmins': 'orman', 'argonia': 'agac', 'bong': 'agac', 'princeton': 'agac'}
PARLAK = {'santamargarida': 1.55, 'timmins': 1.7, 'princeton': 1.15}
def webp(g, px, q): b = io.BytesIO(); g.resize((px, px), Image.Resampling.LANCZOS).save(b, 'WEBP', quality=q, method=6); return base64.b64encode(b.getvalue()).decode()
def webpen(g, px, hedef):  # hedef boyuta (KB) sığan en yüksek nitelik; düz yerlerde sıkıştırma karesi görünmesin
    lo, hi = 40, 88; g = g.resize((px, px), Image.Resampling.LANCZOS)
    def d(q, m=2): b = io.BytesIO(); g.save(b, 'WEBP', quality=q, method=m); return b.getvalue()
    while hi - lo > 5: o = (lo + hi) // 2; lo, hi = (o, hi) if len(d(o)) * 4 / 3072 < hedef else (lo, o)
    return base64.b64encode(d(lo, 6)).decode()
def ist(g): s = ImageStat.Stat(g); return s.mean, s.stddev
def esle(g, a, b):  # g'nin renk ortalama ve saçılımını a -> b taşı
    (ma, sa), (mb, sb) = a, b; k = [min(1.35, max(.75, q / max(1, p))) for p, q in zip(sa, sb)]
    return Image.merge('RGB', [c.point([max(0, min(255, round((x - ma[i]) * k[i] + mb[i]))) for x in range(256)]) for i, c in enumerate(g.split())])
def ac(g, k): return g if k == 1 else g.point([round(255 * min(1, (x / 255)) ** (1 / k)) for x in range(256)] * 3)
def dem(yol):
    v = json.load(open(yol)); n = round(len(v) ** .5); m = v[(n * n) // 2]
    return n, m, v
# uçuşların iniş yerleri, arazi merkezine göre metre
INIS = {}
for u in json.load(open('src/veri/ucuslar.json', encoding='utf8')): INIS.setdefault(u['yer'], []).append((u['tr'][0] - u['yerM'][0], u['tr'][1] - u['yerM'][1]))
RENK = {'timmins': (1.30, 1.04, .74)}  # uydu görüntüsündeki mavi pus
def onar(g):  # sunucudan gelen görüntüdeki tek piksellik siyah satır ve sütunlar: iki yanının ortalaması
    a = np.asarray(g).astype(np.int16).copy(); say = 0
    for ek in (0, 1):
        p, q = np.roll(a, 1, ek), np.roll(a, -1, ek); k = (a.max(2) < 12) & (p.min(2) > 45) & (q.min(2) > 45); a[k] = ((p + q) // 2)[k]; say += int(k.sum())
    return Image.fromarray(a.astype(np.uint8)), say
def paket(ad):
    tur = YER[ad]; genis = GENIS.get(ad, 32000); o = Image.open(f'{GIR}/{ad}_orta.png').convert('RGB'); w = Image.open(f'{GIR}/{ad}_genis.png').convert('RGB'); yk = f'{GIR}/{ad}_yakin.png'; y = Image.open(yk).convert('RGB') if os.path.exists(yk) else None
    (o, s1), (w, s2) = onar(o), onar(w); y, s3 = onar(y) if y else (None, 0)
    c, h = w.width / 2, w.width * 3000 / genis; ic = w.crop((round(c - h), round(c - h), round(c + h), round(c + h))); w = esle(w, ist(ic), ist(o))
    if y: q = o.width * 500 / 6000; oc = o.crop((round(o.width / 2 - q), round(o.width / 2 - q), round(o.width / 2 + q), round(o.width / 2 + q))); y = esle(y, ist(y), ist(oc))
    k = PARLAK.get(ad, 1); o, w = ac(o, k), ac(w, k); y = ac(y, k) if y else None
    if ad in RENK: o, w = [Image.merge('RGB', [c.point([min(255, round(x * k)) for x in range(256)]) for c, k in zip(g.split(), RENK[ad])]) for g in (o, w)]
    # bitkiler: [doğu, kuzey, boy] metre, yer merkezine göre
    R = random.Random(7); B = []; IN = INIS.get(ad, [])
    if tur in ('agac', 'orman'):
        o_t = o; o = o.resize((1536, 1536), Image.Resampling.LANCZOS); g = o.convert('L'); yum = g.filter(ImageFilter.GaussianBlur(2)); kare = ImageChops.difference(g, yum).filter(ImageFilter.GaussianBlur(3)); mp = 6000 / o.width; ort = ImageStat.Stat(g).mean[0]; rs = np.random.default_rng(7)
        yari, ad_ = 2900, 7.2 if tur == 'agac' else 9.0; n = int(2 * yari / ad_); I, J = np.meshgrid(np.arange(n), np.arange(n)); e = -yari + (I + rs.random(I.shape)) * ad_; k = -yari + (J + rs.random(I.shape)) * ad_; x, z = ((e + 3000) / mp).astype(int), ((3000 - k) / mp).astype(int); c = np.asarray(o).astype(float)[z, x]
        if tur == 'agac': m = (np.asarray(yum)[z, x] < ort * .78) & (np.asarray(kare)[z, x] > 5) & (c[..., 1] >= c[..., 0] * .92) & (c[..., 1] >= c[..., 2] * .95); boy = 5 + 9 * rs.random(I.shape)
        else: m = c[..., 1] > c[..., 0] * 1.05; boy = 7 + 9 * rs.random(I.shape)
        B = list(zip(e[m].tolist(), k[m].tolist(), boy[m].tolist())); o = o_t
    elif tur == 'cali':
        y_t = y; y = y.resize((1024, 1024), Image.Resampling.LANCZOS); g = y.convert('L'); f = ImageChops.subtract(g.filter(ImageFilter.GaussianBlur(5)), g).load(); m = 1000 / y.width; P = y.load()
        for x in range(2, y.width - 2):
            for z in range(2, y.height - 2):
                d = f[x, z]
                if d > 13 and all(f[x + a, z + b] <= d for a in (-1, 0, 1) for b in (-1, 0, 1)): B.append((-500 + (x + .5) * m, 500 - (z + .5) * m, min(2.0, .6 + d * .03)))
    if tur == 'cali':  # binaların gölge kenarları çalı sanılmasın: yakınında çok parlak yüzey olanlar atılır
        ort = ImageStat.Stat(g); esik = ort.mean[0] + max(28, 2.2 * ort.stddev[0]); mx = g.filter(ImageFilter.MaxFilter(9)).load()
        B = [t for t in B if mx[int((t[0] + 500) / m), int((500 - t[1]) / m)] < esik]; y = y_t
    # 9000 sınırı: rampa ve iniş yerlerinin çevresi tam kalır, ötesi uzaklıkla seyrelir
    EN = 9000; B = [(min(math.hypot(t[0] - q[0], t[1] - q[1]) for q in [(0, 0)] + IN), R.random(), t) for t in B]; lo, hi = 1.0, 1e5
    for _ in range(40):
        o1 = (lo + hi) / 2; lo, hi = (o1, hi) if sum(min(1, (o1 / max(1, d)) ** 1.5) for d, _, _ in B) < EN else (lo, o1)
    B = [t for d, r, t in sorted(B, key=lambda q: q[0]) if r < (hi / max(1, d)) ** 1.5][:EN]
    n1, m1, d1 = dem(f'{GIR}/{ad}_dem1.json'); n2, m2, d2 = dem(f'{GIR}/{ad}_dem2.json'); su = None
    if ad == 'stalbans': su = 30.15; d1 = [max(su, v) for v in d1]; d2 = [max(su, v) for v in d2]
    f = lambda d: base64.b64encode(zlib.compress(struct.pack(f'<{len(d)}h', *[max(-32000, min(32000, round((v - m1) * 10))) for v in d]), 9)).decode()
    o_ = {'genis': genis, 'orta': 6000, 'yakin': 1000, 'kot': round(m1, 1), 'su': None if su is None else round(su - m1, 2), 'renk': [round(v) for v in ist(w)[0]], 'n1': n1, 'n2': n2, 'd1': f(d1), 'd2': f(d2), 'tur': tur, 'bn': len(B), 'b': base64.b64encode(zlib.compress(b''.join(struct.pack('<hhh', round(a * 10), round(b * 10), round(c * 100)) for a, b, c in B), 9)).decode(), 'gW': webpen(w, 1536, 260), 'gO': webpen(o, 1536 if ad == 'timmins' else 2816, 850), 'gY': webpen(y, 2048, 380) if y else None}
    os.makedirs(CIK, exist_ok=True); s = json.dumps(o_, separators=(',', ':')); open(f'{CIK}/{ad}.json', 'w').write(s); return f"{ad} {len(s) // 1024} KB, onarılan piksel {s2, s1, s3}, bitki {len(B)}, W {len(o_['gW']) // 1024} O {len(o_['gO']) // 1024} Y {len(o_['gY'] or '') // 1024}"
if __name__ == '__main__':
    with ProcessPoolExecutor(4) as h:
        for m in h.map(paket, sys.argv[3:] or YER): print(m, flush=True)
