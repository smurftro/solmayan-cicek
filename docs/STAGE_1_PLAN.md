# Aşama 1 — Görsel Prototip ve Varlık Standardı Görev Listesi (STAGE_1_PLAN)

> **Ön Koşul:** Aşama 0 onay kapısından geçilmesi.  
> **Aşama 1 Hedefi:** Henüz tam buket editörü, backend veya mesaj akışına girmeden; **Gül, Lale ve Zambak** varlıklarının koyu zeminde ışıklı ASCII/karakter estetiğiyle, ambalaj ve kurdeleyle bir arada görsel olarak tatmin edici, keskin ve mobil uyumlu bir buket oluşturabildiğini tarayıcıda kanıtlamak.

---

## Küçük ve Test Edilebilir Görev Kırılımı

### Görev 1.1 — Minimal Vite + React + TypeScript + Vitest İskeleti
- **Amaç:** Sıfır gereksiz bağımlılıkla tip güvenli çalışma ve test ortamını kurmak.
- **Oluşturulacak Dosyalar:** `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/styles/global.css`.
- **Beklenen Çıktı:** `npm run dev`, `npm run build` ve `npm test` hatasız çalışır; koyu temalı temel sayfa açılır.
- **Test Yöntemi:** `npm run build` (TypeScript derleme kontrolü) ve `npm test`.
- **Tamamlanma Kriteri:** Hiçbir `any` tipi veya derleme uyarısı olmadan proje ayağa kalkar.

### Görev 1.2 — Veri Tipleri, Katalog Metadata ve Türkçe Metin Yardımcıları
- **Amaç:** `BouquetDesign`, `FlowerAssetMeta`, ambalaj/kurdele tanımları ve Türkçe karakter (`NFC` + `tr-TR`) kelime dizici yardımcılarını oluşturmak.
- **Oluşturulacak Dosyalar:** `src/bouquet/types.ts`, `src/bouquet/catalog.ts`, `src/bouquet/text.ts`, `tests/text-and-catalog.test.ts`.
- **Beklenen Çıktı:** Gül, Lale, Zambak metadata kayıtları (`license: 'project-procedural'`, ankrajlar, renk paletleri) ve Türkçe karakter birim testleri.
- **Test Yöntemi:** `Vitest` ile Türkçe karakter (`ç, ğ, ı, İ, ö, ş, ü, â, î, û`) normalizasyonu ve katalog bütünlük testleri.
- **Tamamlanma Kriteri:** Tüm birim testleri yeşil geçer.

### Görev 1.3 — Gül, Lale, Zambak, Ambalaj ve Kurdele 2D ASCII Varlık Üreticileri
- **Amaç:** Üç çiçek türünün her biri için karakteristik silüete, katmanlı ışık/gölge rengine ve okunabilir kelime satırlarına sahip prosedürel 2D karakter üreticilerini yazmak.
- **Oluşturulacak Dosyalar:**
  - `src/bouquet/generators/rose.ts` (Spiral katmanlı taç yapraklar, `"gül"` kelime dokusu)
  - `src/bouquet/generators/tulip.ts` (Üçlü kadeh taç yapraklar, `"lale"` kelime dokusu)
  - `src/bouquet/generators/lily.ts` (6 yıldız yaprak + polen uçları, `"zambak"` kelime dokusu)
  - `src/bouquet/generators/wrapping.ts` (Arka yaka, ön koni kağıt dokusu, ASCII kurdele fiyongu ve Bézier saplar)
- **Beklenen Çıktı:** Her çiçek ve ambalaj parçası standart ankraj ve şeffaf arka planla yüksek DPI karakter matrisi üretir.
- **Test Yöntemi:** Üretilen hücrelerin boş olmama, sınır içinde kalma ve deterministik (`seed`) olma birim testi + tarayıcıda tekil varlık kartı incelemesi.
- **Tamamlanma Kriteri:** Üç çiçek türü yan yana konduğunda form, ışık ve ölçek olarak uyumlu ve birbirinden net ayırt edilebilir durur.

### Görev 1.4 — Otomatik Kompozisyon Motoru ve SVG vs 2D Canvas Karşılaştırmalı Buket Sahnesi
- **Amaç:** Üç çiçeğin (Gül + Lale + Zambak) aynı ambalaj içinde otomatik katmanlandığı buket sahnesini oluşturmak; yüksek DPI 2D Canvas (zoom destekli) ile SVG karakter katmanı yaklaşımını performans/netlik açısından doğrulamak.
- **Oluşturulacak Dosyalar:** `src/bouquet/layout.ts`, `src/bouquet/renderer2d.ts`, `src/components/BouquetPreviewCanvas.tsx`, `tests/layout.test.ts`.
- **Beklenen Çıktı:**
  - Tarayıcıda açılan Aşama 1 Görsel Prototip sayfası:
    1. Birleşik örnek buket sahnesi (Gül + Lale + Zambak + Kraft ambalaj + Kurdele + 1x/2.5x yakınlaştırma incelemesi ile yaprak içindeki kelimeleri okuma),
    2. Tekil varlık standardı inceleme şeridi (3 çiçeğin ankraj ve ölçek uyumu),
    3. SVG vs 2D Canvas render süresi / düğüm sayısı ölçüm özeti.
- **Test Yöntemi:** `Vitest` yerleşim testleri (1, 3, 9, 15 çiçekte taşmama kontrolü) + masaüstü ve dar mobil (`375x812`) görünüm kontrolü.
- **Tamamlanma Kriteri (Aşama 1 Kabul Kriterleri):**
  - [ ] Üç çiçek aynı kompozisyonda görsel olarak uyumlu duruyor.
  - [ ] Farklı ekran çözünürlüklerinde ve yakınlaştırmada karakterler bulanıklaşmıyor.
  - [ ] Mobil ekran genişliğinde (`360px–430px`) kompozisyon taşmıyor.
  - [ ] Tüm varlıklar %100 prosedürel olduğu için telif/lisans belirsizliği yok.
