"""Atış yerlerinin gerçek uydu/hava görüntüsünü ve yer yüksekliğini indirir.
Kullanım: python araclar/arazi_indir.py <ara_klasor>
Görüntü: ABD -> USGS NAIP ve USGS Imagery (kamu malı); Portekiz -> DGT Ortos 2018; Kanada ve Portekiz geniş alan -> Sentinel-2 cloudless 2016, EOX (CC BY 4.0).
Yükseklik: Tilezen/AWS Terrain Tiles (USGS 3DEP, EU-DEM, CDEM, SRTM)."""
import io, math, os, sys, time, json, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
CIK = sys.argv[1]; os.makedirs(CIK, exist_ok=True)
YER = {  # ad: enlem, boylam, ülke, geniş alanın kenarı (m)
 'lucerne': (34.49630, -116.95890, 'US', 32000), 'stalbans': (44.82490, -73.16370, 'US', 32000), 'far': (35.34765, -117.80905, 'US', 32000),
 'toney': (34.89465, -86.61670, 'US', 32000), 'santamargarida': (39.38995, -8.28955, 'PT', 32000), 'spaceport': (32.93950, -106.91180, 'US', 48000),
 'timmins': (47.98687, -81.84848, 'CA', 32000), 'argonia': (37.16884, -97.73391, 'US', 32000), 'bong': (42.63039, -88.17419, 'US', 32000), 'princeton': (41.48800, -89.49900, 'US', 32000)}
YAKIN, ORTA = 1000, 6000
R = 20037508.342789244
def merc(lat, lon): return lon / 180 * R, math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)) / math.pi * R
def al(url, n=4):
    for k in range(n):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=90) as r: return r.read()
        except Exception as e:
            son = e; time.sleep(1.5 * (k + 1))
    raise son
def kutu(lat, lon, kenar): x, y = merc(lat, lon); h = kenar / 2 / math.cos(math.radians(lat)) * 6378137 / 6371000 ; return x - h, y - h, x + h, y + h
def resim(url): return Image.open(io.BytesIO(al(url))).convert('RGB')
def karo(sablon, b, z):
    n = 2 ** z; s = 2 * R / n; x0, x1 = int((b[0] + R) // s), int((b[2] + R) // s); y0, y1 = int((R - b[3]) // s), int((R - b[1]) // s)
    with ThreadPoolExecutor(6) as h: L = list(h.map(lambda t: (t, resim(sablon.format(z=z, x=t[0], y=t[1]))), [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]))
    M = Image.new('RGB', ((x1 - x0 + 1) * 256, (y1 - y0 + 1) * 256))
    for (x, y), i in L: M.paste(i, ((x - x0) * 256, (y - y0) * 256))
    f = lambda X, Y: (((X + R) / s - x0) * 256, ((R - Y) / s - y0) * 256)
    return M, (*f(b[0], b[3]), *f(b[2], b[1]))
def kes(sablon, b, z, px, bant=False):
    M, e = karo(sablon, b, z)
    if not bant: return M.transform((px, px), Image.Transform.EXTENT, e, Image.Resampling.BICUBIC)
    # yükseklik: R*256 + G + B/256 - 32768; bantlar ayrı ayrı doğrusal örneklenir
    B = [k.convert('F').transform((px, px), Image.Transform.EXTENT, e, Image.Resampling.BILINEAR) for k in M.split()]
    return [r * 256 + g + bb / 256 - 32768 for r, g, bb in zip(*[k.tobytes() and list(k.getdata()) for k in B])]
S2 = 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg'; USGS = 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}'
NAIP = 'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage?bbox={}&bboxSR=3857&imageSR=3857&size={p},{p}&format=jpg&compressionQuality=92&f=image'
DGT = 'https://cartografia.dgterritorio.gov.pt/wms/ortos2018?service=WMS&version=1.3.0&request=GetMap&layers=Ortos2018-RGB&styles=&crs=EPSG:3857&bbox={}&width={p}&height={p}&format=image/jpeg'
DEM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'
def isle(is_):
    ad, tur = is_; lat, lon, ulke, genis = YER[ad]; t = time.time(); yol = f'{CIK}/{ad}_{tur}'
    if os.path.exists(yol + '.ok'): return f'{ad} {tur} zaten var'
    if tur.startswith('dem'):
        ken, z, px = (ORTA, 14, 385) if tur == 'dem1' else (genis, 11, 385); v = kes(DEM, kutu(lat, lon, ken * (px / (px - 1))), z, px, True); json.dump([round(x, 2) for x in v], open(yol + '.json', 'w')); not_ = f'{min(v):.0f}..{max(v):.0f} m, merkez {v[px * px // 2]:.1f}'
    else:
        ken, px = {'yakin': (YAKIN, 2048), 'orta': (ORTA, 3072), 'genis': (genis, 2048)}[tur]; b = kutu(lat, lon, ken); s = ','.join(f'{x:.2f}' for x in b)
        if tur == 'genis': g = kes(USGS if ulke == 'US' else S2, b, 13, px)
        elif ulke == 'US':  # büyük istek sunucuda zaman aşımına uğruyor: parça parça alınır; olmazsa aynı görüntünün hazır karoları
            m = max(1, px // 1024); q = px // m; g = Image.new('RGB', (px, px)); e, f = (b[2] - b[0]) / m, (b[3] - b[1]) / m
            try:
                for i in range(m):
                    for j in range(m): g.paste(resim(NAIP.format(','.join(f'{x:.2f}' for x in (b[0] + i * e, b[3] - (j + 1) * f, b[0] + (i + 1) * e, b[3] - j * f)), p=q)), (i * q, j * q))
            except Exception: g = kes(USGS, b, 16, px)
        elif ulke == 'PT': g = resim(DGT.format(s, p=px))
        else: g = kes(S2, b, 14, px)
        g.save(yol + '.png'); not_ = str(g.size)
    open(yol + '.ok', 'w').close(); return f'{ad} {tur} {not_} {time.time() - t:.0f} s'
if __name__ == '__main__':
    L = [(a, t) for t in ('dem1', 'dem2', 'genis', 'orta', 'yakin') for a in YER if not (t == 'yakin' and YER[a][2] == 'CA')]
    def g(i):
        try: return isle(i)
        except Exception as e: return f'{i} HATA {e}'
    with ThreadPoolExecutor(5) as h:
        for m in h.map(g, L): print(m, flush=True)
