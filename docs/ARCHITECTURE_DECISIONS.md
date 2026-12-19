# Solmayan Dijital Çiçek — Teknik Kararlar (ARCHITECTURE_DECISIONS)

> **Durum:** Aşama 0 Çıktısı  
> **Kapsam:** İlk çalışan prototipin (Aşama 1–4) en az karmaşık, tip güvenli ve yüksek görsel kaliteli mimarisi + Aşama 5+ ürünleştirmeye uyumluluk kararları.

---

## 1. Yedi Temel Teknik Sorunun Yanıtı

### Soru 1: Mevcut proje yapısı bu yeni ürün için kullanılabilir mi?
- Çalışma dizininde mevcut kod bulunmadığı için temiz bir yapı kurulacaktır.
- İlk prototip aşamasında gereksiz monorepo (`Turborepo` + çoklu paket) karmaşıklığına **girilmeyecektir**. Tek bir hafif **Vite + React + TypeScript** projesi kurulacak; ancak buket kompozisyon ve çizim mantığı `src/bouquet/` altında **React'tan tamamen bağımsız saf TypeScript modülleri** olarak yazılacaktır. Böylece ileride Next.js veya Expo kabuğuna taşırken kod yeniden yazılmadan ayrı bir pakete çıkarılabilecektir.

### Soru 2: SVG mi, şeffaf PNG/WebP mi, 2D Canvas mı daha uygun? Neden?

Sentezlenen ürün yönünde (Gül/Lale/Zambak modüler buket oluşturucu + koyu zeminde ışıklı ASCII/karakter sanatı) üç yaklaşımın karşılaştırması:

| Ölçüt | Katmanlı SVG (`<text>` / `<g>`) | Şeffaf PNG / WebP Görseller | **HTML5 2D `<canvas>` + Offscreen ASCII Stamp** *(Önerilen)* |
|---|---|---|---|
| **Reels ASCII / Kelime Estetiği** | Mümkün ama binlerce DOM karakteri gerekir | Statik kalır; kelime dokuma yapılamaz | **Tam uyum:** Her çiçek gerçek karakterlerden ve kelimelerden çizilir |
| **Mobil Performans (10–15 Çiçek)** | 15 çiçek × ~400 karakter = ~6.000 SVG DOM düğümü → mobilde kasma | Çok hızlı | **Çok hızlı (60 FPS):** Her çiçek birimi yüksek çözünürlüklü offscreen canvas'a 1 kez damgalanır (*stamp cache*), sahneye katman olarak çizilir |
| **Yakınlaştırma (Zoom) Netliği** | Vektörel netlik | Yüksek zoomda pikselleşir veya büyük dosya gerekir | **Keskin:** Zoom seviyesine ve `devicePixelRatio` değerine göre vektör fontla yeniden veya yüksek DPI önbellekten çizilir |
| **Renk & Kelime Özelleştirme** | Kolay | Zor (her renk için ayrı PNG dosyası gerekir) | **Anlık:** Aynı parametrik çiçek birimi herhangi bir renk paleti ve kelime dizisiyle üretilir |
| **Dış Görsel / Lisans Riski** | Çizim gerekir | Tutarlı ve lisanslı illüstrasyon seti üretmek zor | **Sıfır dış bağımlılık:** %100 kendi parametrik kodumuz |
| **İleride OG Görseli Üretimi** | Ek dönüştürücü gerekir | Kolay | **Tek satır:** `canvas.toBlob()` ile doğrudan `1200x630` paylaşım kartı üretir |

> **Karar (ADR-01):** Ana buket sahnesi için **HTML5 2D `<canvas>` (Offscreen Stamp önbellekli modüler ASCII çizici)** kullanılacaktır. Katalog kartlarındaki küçük ikonlar veya UI çerçeveleri için aynı üreticiden alınan hafif önizleme veya sade SVG ikonlar destekleyici olarak kullanılabilir. Aşama 1'de SVG katman yaklaşımı ile 2D Canvas yaklaşımı küçük bir karşılaştırma sahnesinde doğrulanacaktır.

---

### Soru 3: İlk prototip için en az karmaşık mimari nedir?

Ekstra hiçbir ağır kütüphane (`Three.js`, `Redux`, UI framework'ü, backend SDK'sı) eklemeden:
- **Çalışma Zamanı:** `React 19` + `TypeScript` (strict mode, `any` yasak) + `Vite`
- **Stil:** Saf CSS Modules / modern CSS değişkenleri (sıfır runtime yükü, koyu galeri estetiği, mobil öncelikli responsive grid)
- **Test:** `Vitest` (kompozisyon algoritması, Türkçe metin normalizasyonu ve veri şeması birim testleri için)
- **Klasör Ayrımı:**
  ```text
  solmayan-cicek/
  ├── docs/
  │   ├── PRODUCT_SCOPE.md
  │   ├── ARCHITECTURE_DECISIONS.md
  │   └── STAGE_1_PLAN.md
  ├── src/
  │   ├── bouquet/              # Saf TS: React bağımsız çekirdek
  │   │   ├── types.ts          # BouquetDesign, FlowerAssetMeta, PlacedStem
  │   │   ├── catalog.ts        # Gül, Lale, Zambak, Ambalaj, Kurdele tanımları
  │   │   ├── generators/       # Gül, Lale, Zambak, Ambalaj 2D ASCII üreticileri
  │   │   ├── layout.ts         # Otomatik dengeli buket kompozisyon algoritması
  │   │   ├── renderer2d.ts     # 2D Canvas katmanlı sahne + ışık/glow çizici
  │   │   └── text.ts           # Türkçe NFC + tr-TR karakter normalizasyonu
  │   ├── components/           # React UI bileşenleri
  │   └── App.tsx
  └── tests/                    # Vitest birim testleri
  ```

---

### Soru 4: Çiçek varlıklarının dosya ve metadata yapısı nasıl olmalı?

Dış PNG dosyaları yerine her çiçek türü deterministik bir **2D Karakter/Glif Matrisi Üreticisi** + standart metadata ile tanımlanır. Böylece tüm varlıkların lisansı %100 projeye aittir ve perspektif/ölçek/ankraj uyumu matematiksel olarak garantilenir:

```ts
export type FlowerSpecies = 'rose' | 'tulip' | 'lily';

export interface ColorVariant {
  id: string;
  label: string;
  primaryHex: string;    // Ana taç yaprak ışıklı rengi
  secondaryHex: string;  // Gölge / iç yaprak rengi
  highlightHex: string;  // Uç parlama rengi
}

export interface FlowerAssetMeta {
  id: string;                    // örn. "flower-rose"
  species: FlowerSpecies;
  displayName: string;           // "Gül", "Lale", "Zambak"
  assetVersion: 1;
  license: 'project-procedural'; // Telif/kaynak belirsizliği sıfır
  supportedColors: ColorVariant[];
  defaultColorId: string;
  defaultScale: number;          // Buket içi bağıl ölçek (örn. Zambak 1.15, Gül 1.0, Lale 0.92)
  visualWeight: number;          // Yerleşim önceliği (büyük çiçekler odak noktasına)
  headRadiusPx: number;          // Çakışma önleme (collision spacing) yarıçapı
  headAnchor: { x: number; y: number }; // Sapın çiçek başına bağlandığı yerel nokta (0..1)
  defaultWords: string[];        // örn. ["gül", "sevgi"] — yaprak içi doğal kelime dokusu
}
```

**Görsel Varlık Standardı:**
- **Birim Tuval (Stamp) Boyutu:** Her çiçek başı `240x240` mantıksal piksel (`DPR` ile çarpılır) şeffaf arka planlı birim alanda, merkezi `(0.5, 0.52)` ve sap bağlantı ankrajı `(0.5, 0.86)` olacak şekilde üretilir.
- **Okuma Satırları (2D Satır Dizilimi):** Her çiçek üreticisi, çiçek silüeti içindeki dolu hücreleri soldan sağa satır sırasıyla tarayarak karakterleri yerleştirir. Uzaktan ışık/gölge gradyanıyla çiçek formu net görünür; yakınlaştırınca satırlardaki kelimeler okunur.

---

### Soru 5: Otomatik buket kompozisyonu nasıl hesaplanmalı?

Kullanıcı çiçek ekledikçe (`1..15` çiçek) buketin dağılmaması, üst üste binip çamurlaşmaması ve gerçek bir çiçekçinin elinden çıkmış gibi görünmesi için deterministik `computeBouquetLayout(design: BouquetDesign)` algoritması uygulanır:

1. **Çiçek Listesini Açma ve Sıralama:**
   - `flowers` dizisindeki adetler tekil saplara açılır.
   - Görsel denge için büyük ağırlıklı çiçekler (`lily`, ardından `rose`, ardından `tulip`) merkezden dışa alternatifli (sol-sağ dengeli) sıralanır.
2. **Yelpaze ve Katman (Kubbe) Hesabı:**
   - Toplam çiçek sayısı $N$ için:
     - $N = 1$: Merkezde dik ve zarif tek çiçek (`angle = 0°`).
     - $N = 2..4$: Tek yay üzerinde hafif yelpaze (`-18° .. +18°`).
     - $N = 5..9$: 2 sıra (arka yüksek sıra + ön alçak sıra).
     - $N = 10..15$: 3 sıra (arka taç + orta gövde + ön odak sırası).
   - Her yuva için `(headX, headY)` pozisyonu, minimum mesafe itmesi (*relaxation pass* — çiçek başlarının birbirini tamamen kapatmaması için `headRadiusPx * 0.78` mesafe koruması) ve sap bağlanma noktasına (`tiePoint`) göre doğal eğim açısı (`rotation`) hesaplanır.
3. **Sap ve Yaprak Üretimi:**
   - Her çiçeğin `headAnchor` noktasından buketin boğum noktasına (`tiePoint`) hafif kavisli ikinci dereceden Bézier eğrisiyle ASCII karakterli yeşil sap (`| / \`) ve ara yapraklar çizilir.
4. **Katman Sıralaması (`zIndex`):**
   1. Arka atmosfer ışığı (hafif sıcak/romantik radial glow)
   2. `wrappingBack` (ambalaj kağıdının arka üst yakası — ASCII dokulu kraft/mat kağıt)
   3. Tüm saplar ve arka yapraklar
   4. Çiçek başları (arkadan öne: küçük `y` değerinden büyük `y` değerine doğru)
   5. `wrappingFront` (ambalaj kağıdının ön konisi — sapları sarar)
   6. `ribbon` (boğum noktasındaki ASCII kurdele fiyongu)

---

### Soru 6: Hazır buketler aynı veri formatıyla nasıl oluşturulmalı?

Hazır buketler sabit resim dosyaları **olmayacak**, doğrudan kullanıcı buketiyle birebir aynı `BouquetDesign` şemasını kullanacaktır:

```ts
export interface BouquetFlowerItem {
  assetId: string;        // "flower-rose" | "flower-tulip" | "flower-lily"
  colorVariantId: string; // "crimson" | "blush" | "ivory" ...
  quantity: number;       // 1..15

  // İleride manuel sürükle-bırak için şimdiden ayrılmış opsiyonel override alanları:
  manualOverrides?: Array<{
    position?: { x: number; y: number };
    rotation?: number;
    scale?: number;
    zIndex?: number;
  }>;
}

export interface BouquetDesign {
  schemaVersion: 1;
  seed: number;
  flowers: BouquetFlowerItem[];
  wrappingId: string;     // "kraft" | "midnight" | "blush-paper" | "none"
  ribbonId: string;       // "velvet-red" | "warm-gold" | "soft-pink"
  customWords?: string;   // Aşama 4'te mesaj kelimelerini yapraklara dokumak için
}

export interface PresetBouquet {
  id: string;
  title: string;
  description: string;
  design: BouquetDesign;  // Doğrudan editöre klonlanabilir!
}
```

Kullanıcı bir hazır bukette **"Özelleştir"** butonuna tıkladığında `structuredClone(preset.design)` doğrudan Buket Stüdyosu state'ine aktarılır.

---

### Soru 7: Hangi teknik riskler ilk prototipte (Aşama 1) test edilmeli?

1. **Silüet Tanınabilirliği:** Gül (katmanlı spiral taç), Lale (kadeh/çanak form ve dik yapraklar) ve Zambak (6 açılmış yıldız yaprak ve polen antenleri) siyah zemin üstü ASCII karakterlerle çizildiğinde ilk bakışta birbirinden net ayırt ediliyor mu?
2. **Kompozisyon Bütünlüğü:** Üç farklı tür aynı ambalaj içinde bir araya geldiğinde ışık, harf yoğunluğu ve sap birleşimi doğal ve estetik duruyor mu?
3. **SVG vs 2D Canvas Karşılaştırması ve Performans:** Çoklu çiçek + yakınlaştırma (1x → 3x zoom) durumunda 2D Canvas çözünürlüğü mobil ve masaüstü DPI değerlerinde bulanıklaşmadan keskin kalıyor mu?
4. **Dar Mobil Ekran (`360px–430px`) Uyumu:** Buket tuvali mobil ekranda taşmadan ve oranları bozulmadan görüntüleniyor mu?
