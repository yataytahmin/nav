"""Atış yerinin çevresindeki 130 km'lik gerçek arazi (dağlar, göller, kıyılar): ufukta görünen kısım.
Kullanım: python araclar/uzak_arazi.py <ara_klasor>   ->  src/veri/uzak/<yer>.json
Kutupsal örneklenir: sütun = yön (kuzeyden saat yönünde), satır = uzaklığın logaritması. Böylece her uzaklıkta ekrandaki ayrıntı aynı kalır.
Yükseklik: Tilezen/AWS Terrain Tiles. Görüntü: Sentinel-2 cloudless 2016, EOX (CC BY 4.0). arazi_paketle.py'den sonra çalışır (renkler yakın araziye uydurulur)."""
import base64, io, json, math, os, sys, time, urllib.request, zlib
from concurrent.futures import ThreadPoolExecutor, ProcessPoolExecutor
import numpy as np
from PIL import Image
CIK = sys.argv[1] if len(sys.argv) > 1 else '.'
YER = {'lucerne': (34.49630, -116.95890), 'stalbans': (44.82490, -73.16370), 'far': (35.34765, -117.80905), 'toney': (34.89465, -86.61670), 'santamargarida': (39.38995, -8.28955), 'spaceport': (32.93950, -106.91180),
 'timmins': (47.98687, -81.84848), 'argonia': (37.16884, -97.73391), 'bong': (42.63039, -88.17419), 'princeton': (41.48800, -89.49900)}
S2 = 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg'; DEM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'
COL = ('lucerne', 'far', 'spaceport')
UZAK, NA, NR, GA, GR = 130000., 1024, 160, 4096, 640
def al(url, yol):
    if os.path.exists(yol): return open(yol, 'rb').read()
    for k in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60) as r: v = r.read()
            open(yol, 'wb').write(v); return v
        except Exception as e: son = e; time.sleep(1.5 * (k + 1))
    raise son
def yonuzak(lat, lon, az, r):  # küre üzerinde: yön ve uzaklıktan enlem, boylam (radyan)
    f, l, d = math.radians(lat), math.radians(lon), r / 6371000.; b = np.arcsin(np.sin(f) * np.cos(d) + np.cos(f) * np.sin(d) * np.cos(az)); return b, l + np.arctan2(np.sin(az) * np.sin(d) * np.cos(f), np.cos(d) - np.sin(f) * np.sin(b))
def piksel(lat, lon, z): n = 256 * 2 ** z; return (lon / (2 * math.pi) + .5) * n, (.5 - np.arcsinh(np.tan(lat)) / (2 * math.pi)) * n
class Harita:  # gereken karoları indirir, istenen noktalarda doğrusal örnekler
    def __init__(s, ad, tur, sablon, lat, lon, r, z):
        a = np.linspace(0, 2 * math.pi, 73); X, Y = piksel(*yonuzak(lat, lon, a, np.full(73, r)), z); s.x0, s.x1, s.y0, s.y1 = [int(v // 256) for v in (X.min(), X.max(), Y.min(), Y.max())]; s.z = z; s.tur = tur; L = [(x, y) for x in range(s.x0, s.x1 + 1) for y in range(s.y0, s.y1 + 1)]
        def g(t): i = Image.open(io.BytesIO(al(sablon.format(z=z, x=t[0], y=t[1]), f'{CIK}/{tur}_{z}_{t[0]}_{t[1]}'))).convert('RGB'); return t, np.asarray(i, np.float32)
        s.M = np.zeros(((s.y1 - s.y0 + 1) * 256, (s.x1 - s.x0 + 1) * 256) + (() if tur == 'dem' else (3,)), np.float32)
        with ThreadPoolExecutor(6) as h:
            for (x, y), v in h.map(g, L): s.M[(y - s.y0) * 256:(y - s.y0 + 1) * 256, (x - s.x0) * 256:(x - s.x0 + 1) * 256] = v[..., 0] * 256 + v[..., 1] + v[..., 2] / 256 - 32768 if tur == 'dem' else v
        s.say = len(L); s.onar = 0
        if tur == 'dem':  # kaynakta düz yerde binlerce metrelik tekil hatalar var: çevresinin saçılımına göre aşırı olan noktalar ortancayla değiştirilir
            M = s.M; k = 3; F = np.abs(M[k:-k, k:-k] - (M[:-2 * k, k:-k] + M[2 * k:, k:-k] + M[k:-k, :-2 * k] + M[k:-k, 2 * k:]) / 4) > 160
            for y, x in zip(*np.nonzero(F)):
                y += k; x += k; Y, X = slice(max(0, y - 9), y + 10), slice(max(0, x - 9), x + 10); w = M[Y, X]; a, m, b = np.percentile(w, (20, 50, 80))
                if abs(M[y, x] - m) > 120 + 3.2 * (b - a): t = np.abs(w - m) > 30 + 1.3 * (b - a); s.onar += int(t.sum()); w[t] = m
    def __call__(s, b, l):
        X, Y = piksel(b, l, s.z); X = np.clip(X - s.x0 * 256 - .5, 0, s.M.shape[1] - 1.001); Y = np.clip(Y - s.y0 * 256 - .5, 0, s.M.shape[0] - 1.001); i, j = X.astype(int), Y.astype(int); u, v = X - i, Y - j
        if s.M.ndim == 3: u, v = u[..., None], v[..., None]
        return (s.M[j, i] * (1 - u) + s.M[j, i + 1] * u) * (1 - v) + (s.M[j + 1, i] * (1 - u) + s.M[j + 1, i + 1] * u) * v
def ornek(ic, dis, sinir, lat, lon, na, nr, r0, ka, kr, tepe):  # her hücre ka × kr alt noktadan; sırtlar düzleşmesin diye yükseklikte en büyüğe yakın
    T, E = 0, None
    for p in range(ka):
        for q in range(kr):
            az = (np.arange(na) + (p + .5) / ka - .5) / na * 2 * math.pi; r = r0 * (UZAK / r0) ** (np.clip(np.arange(nr) + (q + .5) / kr - .5, 0, nr - 1) / (nr - 1)); A, R = np.meshgrid(az, r); b, l = yonuzak(lat, lon, A, R); a, d = ic(b, l), dis(b, l); k = np.clip((sinir - R) / (sinir * .15), 0, 1); k = k[..., None] if a.ndim == 3 else k; v = a * k + d * (1 - k); T = T + v; E = v if E is None else np.maximum(E, v)
    T = T / (ka * kr); return T * (1 - tepe) + E * tepe
def yap(ad):
    t0 = time.time(); lat, lon = YER[ad]; j = json.load(open(f'src/veri/arazi/{ad}.json')); yari = j['genis'] / 2; r0 = yari * .93
    H1, H2, G1, G2 = Harita(ad, 'dem', DEM, lat, lon, 50000, 10), Harita(ad, 'dem', DEM, lat, lon, UZAK, 9), Harita(ad, 's2', S2, lat, lon, 50000, 11), Harita(ad, 's2', S2, lat, lon, UZAK, 10); ti = time.time() - t0
    h = ornek(H1, H2, 46000, lat, lon, NA, NR, r0, 2, 3, .35); h = np.maximum(h, 0 if j['kot'] > 5 else h) - j['kot']
    if j['su'] is not None: h = np.maximum(h, j['su'])
    g = ornek(G1, G2, 46000, lat, lon, GA, GR, r0, 1, 2, 0)
    # yakın arazinin kenarıyla aynı renk: aynı noktalardaki ortalamalar karşılaştırılır; yöne bağlı fark uzakta söner
    W = np.asarray(Image.open(io.BytesIO(base64.b64decode(j['gW']))).convert('RGB'), np.float32); rr = r0 * (UZAK / r0) ** (np.arange(GR) / (GR - 1)); m = rr < yari * .985; az = np.arange(GA) / GA * 2 * math.pi; A, R = np.meshgrid(az, rr[m]); x = np.clip(((np.sin(A) * R / j['genis'] + .5) * W.shape[1]).astype(int), 0, W.shape[1] - 1); y = np.clip(((.5 - np.cos(A) * R / j['genis']) * W.shape[0]).astype(int), 0, W.shape[0] - 1); w = W[y, x]
    gm, wm = g[m].mean((0, 1)), w.mean((0, 1)); gs, ws = g[m].std((0, 1)), w.std((0, 1)); k = np.clip(ws / np.maximum(gs, 1), .7, 1.5); o = (g - gm) * k + wm
    f = np.fft.rfft((w - o[m]).mean(0), axis=0); f[13:] = 0; yf = np.clip(np.fft.irfft(f, GA, axis=0), -30, 30); o = o + yf[None] * np.exp(-(rr - r0) / 9000.)[:, None, None]; o = np.clip(np.where(o < 14, 14 * np.exp(np.minimum(0, o - 14) / 14), o), 0, 255)
    # su: yükseklik verisinde dümdüz ve görüntüde koyu olan yer. Tek renge boyanır, gölgelendirici mavisinden tanıyıp göğü yansıtır
    P = np.pad(h, ((1, 1), (0, 0)), 'edge'); P = np.concatenate([P[:, -1:], P, P[:, :1]], 1); K = np.stack([P[1 + a:1 + a + NR, 1 + b:1 + b + NA] for a in (-1, 0, 1) for b in (-1, 0, 1)]); duz = ((K.max(0) - K.min(0)) < .8).astype(np.float32); duz = np.asarray(Image.fromarray(duz).resize((GA, GR), Image.Resampling.BILINEAR)); par = g @ np.array([.3, .6, .1], np.float32); par = (par + np.roll(par, 1, 1) + np.roll(par, -1, 1)) / 3
    su = np.clip((duz - .35) * 3, 0, 1) * np.clip((78 - par) / 14, 0, 1); o[..., 2] = np.minimum(o[..., 2], o[..., 1] * 1.08 + 4); L = o @ np.array([.3, .6, .1])
    if ad not in COL: o *= np.where(L > 135, (135 + (L - 135) * .25) / np.maximum(L, 1), 1)[..., None]  # görüntüde kalmış bulut parçaları
    o = (o * (1 - su[..., None]) + np.array([16., 44., 66.]) * su[..., None]).clip(0, 255).astype(np.uint8); I = Image.fromarray(o)
    lo, hi = 30, 86
    def d(q, me=2): b = io.BytesIO(); I.save(b, 'WEBP', quality=q, method=me); return b.getvalue()
    while hi - lo > 5: q = (lo + hi) // 2; lo, hi = (q, hi) if len(d(q)) * 4 / 3072 < 300 else (lo, q)
    gU = base64.b64encode(d(lo, 6)).decode(); z = np.round(h).astype(np.int32); f = z.copy();  # komşulardan tahminin farkı sıkıştırılır
    f[1:, 1:] = z[1:, 1:] - z[1:, :-1] - z[:-1, 1:] + z[:-1, :-1]; f[0, 1:] = z[0, 1:] - z[0, :-1]; f[1:, 0] = z[1:, 0] - z[:-1, 0]; f = f.astype('<i2').tobytes(); f = f[::2] + f[1::2]; dU = base64.b64encode(zlib.compress(f, 9)).decode()
    os.makedirs('src/veri/uzak', exist_ok=True); json.dump({'r0': round(r0), 'r1': round(UZAK), 'na': NA, 'nr': NR, 'renk': [int(v) for v in o[-60:].mean((0, 1))], 'd': dU, 'g': gU}, open(f'src/veri/uzak/{ad}.json', 'w'), separators=(',', ':')); I.resize((2048, 320)).save(f'{CIK}/bak_{ad}.png')
    return f'{ad}: onarılan {H1.onar}+{H2.onar}, karo {H1.say + H2.say}+{G1.say + G2.say}, {ti:.0f}+{time.time() - t0 - ti:.0f} s, yükseklik {h.min():.0f}..{h.max():.0f} m ({len(dU) // 1024} KB), görüntü q{lo} {len(gU) // 1024} KB, su %{su.mean() * 100:.1f}, renk k {k.round(2)}'
if __name__ == '__main__':
    with ProcessPoolExecutor(5) as h:
        for m in h.map(yap, sys.argv[2:] or YER): print(m, flush=True)
