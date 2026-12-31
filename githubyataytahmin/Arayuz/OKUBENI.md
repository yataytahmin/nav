# Roket iniş takibi arayüzü

`npm run build` ile üretilen `index.html` tek başına çalışır: çift tıklayıp açın, internet gerekmez. Yalnız canlı rüzgâr çekerken internet kullanılır.

## Klasörler
- `wasm/nav_wasm.c`: `../Nav` içindeki uçuş yazılımını değiştirmeden çağıran katman. `wasm/nav.mjs` derlenmiş halidir.
- `src/motor.js`: kaydı WebAssembly'ye verir. `src/harita.js` 2D, `src/pafta.js` 2D haritanın zemini (havadan görüntü ve eşyükselti eğrileri), `src/pafta_hesap.js` bu zeminin hazırlığı (`src/pafta_isci.js` ile arka planda çalışır), `src/coz.js` gömülü verinin çözülmesi, `src/sahne.js` 3D, `src/ana.js` tuşlar ve panel, `src/okuma.js` paneldeki uzaklık çizgisi, işaretler ve rüzgâr gülü.
- 3D parçaları: `src/arazi.js` zemin, ufka kadar uzanan uzak arazi, bitkiler ve uçuş yerleri; `src/gok.js` gök, bulutlar, güneş ve derinlik pusu; `src/hacim.js` pusun içinden geçen ışık; `src/model.js` roket, paraşüt, rampa; `src/alev.js` motor alevi; `src/iz.js` duman izi; `src/dalga.js` basınç buharı, arkadaki görüntüyü kıran şok dalgaları ve Mach hesabı; `src/cevre.js` uçuşan toz, kuşlar ve seyirci kampı; `src/isleme.js` katmanların birleşmesi, parlama, ışık huzmeleri, köşe gölgesi, renk ayarı, renk saçılması, kenar yumuşatma ve keskinleştirme.
- `src/veri/arazi/`: 10 uçuş yerinin havadan görüntüsü, yükseklikleri ve bitki yerleri. Yeniden üretmek için önce `python araclar/arazi_indir.py <ara>` (internet gerekir), sonra `python araclar/arazi_paketle.py <ara> src/veri/arazi`.
- `src/veri/uzak/`: her yerin çevresindeki 130 km'nin yüksekliği ve uydu görüntüsü. `python araclar/uzak_arazi.py <ara>` üretir (internet gerekir, `arazi_paketle.py`den sonra).
- `src/veri/hava.json`: uçuş günlerinin bulut oranı ve nemi. `python araclar/hava_indir.py` üretir (internet gerekir).
- `src/ruzgar.js` hava tahminini telemetriyle birleştirir, `src/ruzgarpanel.js` paneldeki rüzgâr bölümü ve canlı çekimdir. `src/veri/ruzgar.json` uçuşların kalkış anındaki rüzgârıdır, `node araclar/ruzgar_indir.mjs` üretir (internet gerekir). Kalkış saatleri bu aracın içindeki tablodadır.
- `src/roketler.js`: roket ölçüleri, kaynakları ve hangi uçuşta hangi roketin kullanıldığı.
- `src/veri/ucuslar.json`: 57 uçuş. `araclar/` bu dosyayı ekiplerin yayımladığı ham kayıtlardan üretir; ham kayıtlar bu klasörde değildir.

## Değişiklikten sonra
1. `Nav/` değiştiyse `npm run derle` (emcc PATH'te olmalı).
2. `npm run build` tek dosyalık `index.html` dosyasını, `npm run site` bir üst klasördeki site sayfasını (`../index.html`) yeniden üretir. Site sayfası araziyi gömmez, açılan uçuşun yerini `src/veri` altından indirir (`src/arazidosya.js`). İnmezse, 12 saniye takılırsa ya da bozuk gelirse 3D yalnız düz ve tek renk bir zeminle çizilir (`duzArazi`, `src/arazi.js`); uçuş yeniden seçilince baştan denenir.
3. `npm test` 57 uçuşu GPS 300 m altında kesik koşar ve raporla karşılaştırır, ardından kör sınamayı yapar.

## Rüzgârla birleştirilmiş tahmin
Rüzgâr sekmesindeki anahtarla açılıp kapatılır, seçim tarayıcıda saklanır. Hesap yer istasyonunda, yani arayüzde yapılır. Uçuş yazılımı değişmez, rokete bir şey gönderilmez.

- GPS kesildikten sonraki iniş, telemetriden gelen irtifa ve o irtifadaki tahmini rüzgârla adım adım ilerletilir. Roket kesintiden önce rüzgâr ölçtüyse aradaki farkın %80'i düzeltme olarak eklenir; aşağı indikçe bu düzeltme azalır.
- Açıkken haritadaki tahmin ve arama alanı birleşik noktaya aittir. Roketin kendi tahmini yeşil işaretle ve ayrı satırda kalır.
- Uçuş saatinin rüzgârı: saati bilinen 24 uçuşta kalkış anına ayarlıdır, yalnız günü bilinen 17 uçuşta 10.00-16.00 ortalamasıdır. 2021 baharından önceki 7 uçuşta yalnız yer rüzgârı vardır. Günü bilinmeyen 9 uçuşta yoktur.
- Canlı rüzgâr: Open-Meteo'dan fırlatma yeri, tahmin edilen konum ya da yazılan koordinat için çekilir. Yalnız koordinat gönderilir, o da tuşa basınca ya da yenileme açıkken. Gelen 48 saatlik tahmin saklanır, internet kesilse de kullanılır.

Kayıtlı uçuşlardaki ortanca iniş hatası:

| GPS'in kesildiği yer | Uçuş | Roketin kendi tahmini | Birleşik | Daha iyi / daha kötü |
|---|---|---|---|---|
| Tepeden 3 s sonra | 41 | 495 m | 234 m | 30 / 11 |
| 1000 m | 21 | 168 m | 138 m | 14 / 7 |
| 500 m | 32 | 90 m | 87 m | 17 / 14 |
| 300 m | 39 | 57 m | 52 m | 21 / 17 |

Arama yarıçapı aynı uçuşlardan çıkarıldı; gerçek konum yaklaşık %87'sinde dairenin içinde kaldı. Geçmiş tahminler o saate en yakın model çıktısıdır, canlı kullanımda ileri saatlerin tahmini daha belirsizdir.

### GPS kesildikten sonra ne kullanılıyor
`node test/kor.mjs` kesintiden sonraki bütün gerçek yatay konumları ve iniş noktasını bozup yeniden koşar. Beş kesinti anında, 57 uçuşta hem roketin tahmini hem birleşik tahmin birebir aynı kalır.

- Birleşik tahmin yalnız şunları kullanır: kesintiden önceki GPS, kesintiden sonraki irtifa ve hava tahmini. Yazılıma verilen yatay ivme kesinti boyunca sıfırdır, çünkü kayıttaki yoldan türetilir.
- İrtifa uçuşta barometreden gelir. 26-39 ve 46 numaralı HMC kayıtlarında barometre yoktur, bu 15 uçuşta GPS alıcısının irtifası barometre yerine geçer. Bu uçuşlar çıkarılınca sonuç benzerdir (tepede 601 m yerine 241 m, 300 m'de 59 m yerine 52 m).

## Görüntü kalitesi
Paneldeki Görüntü sekmesi 3D açıkken görünür ve yalnız 3D görünüşü etkiler.

Arazi ve gök ayrı bir katmanda çizilir, alev ve duman üstüne ekranın kendi çözünürlüğünde gelir. Roketin gövdesi, paraşütü ve ipleri kendi katmanında, ekranın iki katı sıklıkta çizilir (`src/roketkat.js`). Bu sıklık irtifayla ve kalite seçeneğiyle değişmez, yalnız roket ekranın büyük bölümünü kaplayınca biraz azalır.

- Otomatik: ekranın kendi çözünürlüğünde başlar, ekran kartında yer kalırsa üstüne çıkar. Bilgisayar yetişemezse önce köşe gölgesini ve ışık huzmelerini kapatır, sonra arazi katmanını küçültür. Yetişince geri açar. Roketin netliği hiçbir basamakta düşmez.
- Yüksek: daha yüksek çözünürlük, daha ince gölge ve dört örnekli kenar yumuşatma. Güçlü ekran kartı ister.
- Dengeli: otomatiğin başlangıç ayarı, sabit.
- Hızlı: arazi katmanı küçüktür, köşe gölgesi ve ışık huzmeleri kapalıdır.

Aynı sekmede altı sürgü vardır: parlama, köşe gölgesi, ışık huzmeleri, uzaklık pusu, renk saçılması, yüzey kabartması. %100 önerilen değerdir, sola çekilince etki kapanır. Seçim tarayıcıda saklanır.

## Temsili olanlar
- Güneş öğleden sonraya konur ve en çok 27° yükselir; uçuşun gerçek saati değildir. Bulutun miktarı uçuş gününün hava kaydından gelir, biçimi ve yeri temsilidir. Yalnız yarışması bilinen uçuşlarda (EuRoC, Spaceport America Cup) yarışma günlerinin ortalaması, tarihi bilinmeyenlerde yöreye uygun açık bir gün kullanılır.
- Duman motor yanarken çıkar, yanma bitince kesilir, çıkan duman 60 saniyede dağılır. Rengi ve yoğunluğu yakıt türüne göre seçilmiştir, ölçüm değildir.
- Basınç buharı ve şok dalgaları uçuşun Mach sayısına göre çizilir. Gerçekte buhar havanın nemine bağlıdır, kayıtlarda nem yoktur.

- Kuşlar, uçuşan toz ve seyirci kampı süstür. Pusun yoğunluğu nemden hesaplanır, ölçülmüş görüş uzaklığı değildir.
- 130 km'den ötede gerçek veri yoktur, ufuk pusa karışır. Dağların yamacındaki ince kaya kabartısı üretilmiş dokudur.
- Paraşüt atımındaki duman, iniş tozu, kıvılcımlar ve kuyruktaki is uçuşun olay zamanlarına bağlıdır, miktarları temsilidir.

## Arazi kaynakları
- Görüntü: ABD'deki yerler USGS NAIP (kamu malı), Portekiz DGT Ortofotomapas 2018, Kanada, Portekiz'in geniş çevresi ve bütün yerlerin ufku Sentinel-2 cloudless 2016, EOX (CC BY 4.0).
- Yükseklik: Tilezen Terrain Tiles. Kaynaktaki tekil hatalı noktalar ayıklanır. Kar, bulut ve nem: Open-Meteo hava arşivi (ERA5).
- Görüntüler uçuş günü çekilmemiştir. Bitkilerin yeri görüntüden bulunur, boyları temsilidir. Yakın zemindeki çakıl, ot ve çatlaklar üretilmiş dokudur.

## Açık ve koyu görünüş
2D haritanın zemini 3D arazinin görüntüsü ve yükseklik verisidir; ek dosya ya da internet gerekmez. Doğal renkler korunur, yalnız bütün yerler aynı açıklığa getirilir (`tonla`). Haritanın renkleri renk modundan bağımsızdır (`src/renk.js` içindeki `HR`). Izgara rampadan ölçülen uzaklıklardır. Eğriler deniz seviyesinden yüksekliktir, kalın olanların üstünde metre yazar. GPS kesilince arama dairesinin dışı soluklaşır.

Ekran kartı 3D çizimi düşürürse uçuş 2D haritada sürer. Kart hazır olunca sayfa aynı uçuşu, aynı anı, GPS kesintisini ve hızı koruyarak 3D'yi yeniden açar. Bir dakika içinde ikinci kez düşerse 2D'de kalır, 3D tuşu yeniden dener. Kod `src/ana.js` içindeki `kartIzle`, `yenidenAc` ve `donus`.

Üstteki ay ya da güneş tuşu sayfanın renklerini değiştirir, seçim tarayıcıda saklanır. 3D manzaranın ışığı değişmez. Renkler `src/stil.css` başındaki değişkenlerde ve `src/renk.js` içindedir.

## Kısayollar
Boşluk: oynat ya da duraklat. 2 ve 3: görünüş. K: GPS'i kes ya da geri ver. Sol ve sağ ok: 2 s geri ya da ileri.

## Tırmanış hızı

Barometre ses hızı civarında yanıldığı için hız yalnız ondan türetilmez.

- `araclar/tirmanis_cikar.mjs` ham kayıttan irtifa, ivmeölçer, cihazın kendi hızı ve GPS dikey hızını çıkarır.
- `araclar/hiz_kestir.mjs` bunları tek bir en küçük kareler çözümünde birleştirir. Mach 0,7'nin üstünde barometre kullanılmaz.
- Yalnız GPS'i olan HMC yer kayıtlarında sürükleme, GPS'in serbest yükselişte ölçtüğü hıza uydurulur. GPS'i kilitsiz kalan 26, 27, 30, 36 ve tırmanış kaydı olmayan 50 için aynı roketin öbür uçuşlarındaki sürükleme alınır, bu değerler yaklaşıktır.
- `araclar/veri_hazirla.mjs` sonucu `src/veri/ucuslar.json` dosyasına yazar ve her uçuşun sürükleme katsayısını denetim için ekrana basar.
