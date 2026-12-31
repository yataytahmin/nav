# Roket iniş takibi

GPS kaybolduğunda bir roketin nereye indiğini tahmin eden uçuş yazılımı ve onu gerçek uçuş kayıtlarıyla deneyen 2D/3D arayüz.

**Siteyi aç: https://kerem1342.github.io/nav/**

Sayfada hazır sonuç gösterilmez. `Nav/` içindeki C kodu WebAssembly'ye derlenmiştir ve hesabı ziyaretçinin tarayıcısı yapar. GPS'i uçuşun istediğiniz anında kesip tahminin nasıl değiştiğini görebilirsiniz.

## Klasörler

| Yol | İçerik |
|---|---|
| `index.html` | Site sayfası. `npm run site` üretir, elle düzenlenmez |
| `Nav/` | Uçuş yazılımı (C) |
| `Arayuz/` | Arayüzün kaynağı, 57 uçuşun kaydı ve arazi verisi |

## Bilgisayarda çalıştırma

Site sayfası araziyi ayrı dosyalardan indirdiği için çift tıklayarak değil, küçük bir sunucuyla açılır:

```
python -m http.server 8000
```

Sonra tarayıcıda `http://localhost:8000` adresini açın.

## Değişiklikten sonra

```
cd Arayuz
npm ci
npm test
npm run site
```

`npm run build` internetsiz, çift tıklayarak açılan tek dosyalık sürümü üretir (`Arayuz/index.html`, yaklaşık 25 MB). Ayrıntılar: [Arayuz/OKUBENI.md](Arayuz/OKUBENI.md)

## Veri kaynakları

- **Uçuş kayıtları:** ekiplerin yayımladığı kayıtlardan hazırlandı. AerospaceNU, BYU Rocketry, Harvey Mudd College, Illinois Space Society, Western Engineering Rocketry, WSU ve EuRoC 2022-2023 ekipleri. Kayıtların hakları ekiplere aittir.
- **Görüntü:** USGS NAIP; DGT Ortofotomapas 2018; [Sentinel-2 cloudless 2016](https://s2maps.eu), EOX IT Services GmbH (CC BY 4.0, değiştirilmiş Copernicus Sentinel verisi içerir).
- **Yükseklik:** Tilezen Terrain Tiles.
- **Hava ve rüzgâr:** [Open-Meteo](https://open-meteo.com) (CC BY 4.0).
