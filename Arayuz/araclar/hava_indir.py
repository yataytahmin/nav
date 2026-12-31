"""Uçuş günlerinin gerçek hava kaydı (Open-Meteo arşivi, ERA5): alçak, orta, yüksek bulut oranı ve nem.
Kullanım: python araclar/hava_indir.py   ->  src/veri/hava.json  {uçuş no: [alçak %, orta %, yüksek %, bağıl nem %]}
Saati adında yazan uçuşlarda o saat, ötekilerde yerel 10-16 ortalaması. Yalnız yarışması bilinenlerde yarışma günlerinin ortalaması. Tarihi bilinmeyen uçuşlar yazılmaz."""
import json, re, time, urllib.request
U = json.load(open('src/veri/ucuslar.json', encoding='utf8')); YER = {}; O = {}; B = {}
OZEL = {'EuRoC22': ('2022-10-11', '2022-10-16'), 'EuRoC23': ('2023-10-10', '2023-10-15'), 'SAC22': ('2022-06-22', '2022-06-25'), 'IREC 2023': ('2023-06-21', '2023-06-24'), 'SAC24': ('2024-06-19', '2024-06-22')}  # yalnız yarışma haftası bilinenler: o günlerin gündüz ortalaması
for u in U:
    if u['ll']: YER.setdefault(u['yer'], u['ll'])
for k, v in {'toney': (34.89, -86.62), 'princeton': (41.49, -89.50), 'argonia': (37.17, -97.73), 'bong': (42.63, -88.17), 'spaceport': (32.94, -106.91), 'timmins': (47.99, -81.85), 'far': (35.35, -117.81)}.items(): YER.setdefault(k, v)
def gun(ad, i):
    if i == 56: return '2023-06-22'  # dosya adındaki gün yanlış, kayıttaki GPS günü bu
    m = re.search(r'(20\d\d)-?(\d\d)-?(\d\d)', ad); return f'{m[1]}-{m[2]}-{m[3]}' if m and 1 <= int(m[2]) <= 12 and 1 <= int(m[3]) <= 31 else None
for u in U:
    i, g = u['i'], gun(u['ad'], u['i']); g = (g, g) if g else next((v for k, v in OZEL.items() if k in u['ad']), None)
    if not g: continue
    a = (u['yer'], g)
    if a not in B:
        la, lo = YER[u['yer']]; url = f'https://archive-api.open-meteo.com/v1/archive?latitude={la:.2f}&longitude={lo:.2f}&start_date={g[0]}&end_date={g[1]}&hourly=cloud_cover_low,cloud_cover_mid,cloud_cover_high,relative_humidity_2m&timezone=auto'
        for k in range(4):
            try: B[a] = json.load(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=30))['hourly']; break
            except Exception as e: print('yeniden', e); time.sleep(2 + 3 * k)
        time.sleep(.2)
    h = B[a]; s = re.search(r'\((\d\d)\.(\d\d)\)', u['ad']); S = [min(23, int(s[1]) + (int(s[2]) >= 30))] if s else [x for x in range(len(h['time'])) if 10 <= x % 24 <= 16]; O[i] = [round(sum(h[k][x] for x in S) / len(S)) for k in ('cloud_cover_low', 'cloud_cover_mid', 'cloud_cover_high', 'relative_humidity_2m')]
    print(i, u['ad'].encode('ascii', 'replace').decode(), g, list(S)[0], O[i])
json.dump(O, open('src/veri/hava.json', 'w'), separators=(',', ':'))
