# Solmayan Dijital Çiçek — Ürün Kapsamı (PRODUCT_SCOPE)

> **Durum:** Aşama 0 Çıktısı (Onay Kapısı Öncesi Sabitlenmiş Kapsam)  
> **Proje Dizini:** `C:\Users\Serkan\.gemini\antigravity\scratch\solmayan-cicek`  
> **Ürün Yönü (Sentez Kararı):** `solmayan-dijital-cicek-ai-agent-roadmap.md` belgesindeki **"Gül / Lale / Zambak seçerek Kendi Buketini Oluştur + Hazır Buket Özelleştir"** akışı ve aşamalı web prototipi disiplini esas alınır; görsel kimlik olarak ise referans Instagram Reels videolarındaki **koyu zemin üzerinde ışıklandırılmış, renkli 2D ASCII / karakter-matrisi çiçek estetiği** kullanılır.

---

## 1. Mevcut Repository Değerlendirmesi

- `C:\Users\Serkan\.gemini\antigravity\scratch` dizini incelendi; bu projeye ait mevcut bir kod tabanı, `package.json`, WebGL prototipi veya eski `flower-engine` paketi **bulunmamaktadır**.
- `solmayan-cicek` klasörü sıfırdan, temiz bir çalışma alanı olarak oluşturuldu. Korunması veya taşınması gereken eski kod yoktur.
- Önceki `digital_flower_app_plan_v2.md` içindeki değerli mühendislik çözümleri (**Türkçe `NFC` / `tr-TR` metin normalizasyonu**, **okunabilir satır/karakter yerleşimi**, **Aşama 5 için bot korumalı `first_opened_at`**, **`SECURITY DEFINER` RPC güvenlik modeli** ve **istemci `snapshot()` tabanlı OG görseli**) referans olarak korunmuş; ancak ağır 3D WebGL2/MSDF altyapısı ilk prototipin önüne engel olmaması için ertelenmiştir.

---

## 2. Ürün Tanımı ve Değer Önerisi

İnsanların sevdiklerine fiziksel çiçek gönderme deneyimini dijital ortamda yaşatan; **kod ve anlamlı karakterlerden/kelimelerden örülmüş, solmayan dijital buketler** oluşturup paylaşabilecekleri web öncelikli uygulama.

### İki Temel Buket Oluşturma Yolu
1. **Kendi Buketini Oluştur:** Kullanıcı katalogdan **Gül, Lale ve Zambak** seçer, adetlerini (`+ / -`) belirler; sistem seçilen çiçekleri otomatik ve estetik bir buket kompozisyonuna yerleştirir. Kullanıcı ambalaj, kurdele ve renk varyasyonunu seçer.
2. **Hazır Buket Seç ve Özelleştir:** Kullanıcı en az 3 hazır buketten birini seçer; ister doğrudan mesaj ekleyip gönderir, ister aynı buket stüdyosunda açarak çiçek adetlerini ve süslemesini değiştirir.

### Görsel Kimlik (Neden 2D Işıklı ASCII / Karakter Sanatı?)
- Klasik clipart/PNG çiçekler yerine siyah/gece tuvali üzerinde **ışıklandırılmış, renkli, katmanlı karakterlerden (`gül`, `lale`, `zambak` ve hediye notu kelimelerinden) oluşan çiçek birimleri** kullanılır.
- Dışarıdan telifli/uyumsuz PNG illüstrasyon arama sorununu ortadan kaldırır; tüm çiçekler matematiksel olarak aynı ışık, perspektif ve sanat yönetimiyle üretilir.
- Kullanıcı yakınlaştırdığında (zoom) yaprakların karakter/kelime dokusunu net şekilde görebilir.

---

## 3. MVP Kapsamı ve Kapsam Dışı İşler

### 3.1 İlk Çalışan Üründe (Aşama 1–5) Mutlaka Yapılacaklar
| Alan | MVP Kapsamı |
|---|---|
| **Çiçek Kataloğu** | **Gül**, **Lale**, **Zambak** (her biri için tutarlı 2D ASCII/karakter birimi + kontrollü renk varyasyonları) |
| **Buket Stüdyosu** | Çiçek ekle/çıkar, adet artır/azalt, otomatik dengeli buket dizilimi, canlı önizleme |
| **Süsleme** | Ambalaj kağıdı (Kraft, Gece Mat, Pudra + Ambalajsız seçenek) ve kurdele rengi seçimi |
| **Hazır Buketler** | En az 3 hazır buket (*Kırmızı Gül Buketi*, *Renkli Lale Buketi*, *Zambak Zarafeti*) — aynı `BouquetDesign` veri yapısıyla düzenlenebilir |
| **Hediye Mesajı** | Alıcı adı (opsiyonel), kısa başlık, kişisel mesaj, gönderen adı (opsiyonel) + karakter/kelime dokusuna güvenli yansıtma |
| **Paylaşım (Aşama 5)** | Sürümlü JSON kaydı, tahmin edilemez paylaşım kodu (`/b/{code}`), alıcı görüntüleme ekranı, bot korumalı açılma, OG önizleme |
| **Platform** | Mobil öncelikli, responsive web arayüzü (masaüstü ve mobil tarayıcı uyumlu) |

### 3.2 İlk Sürümde (MVP) Yapılmayacaklar
- Telefon kamerasıyla gerçek çiçek tarama / fotoğraftan 2.5D veya 3D model üretme *(İleri Faz)*
- Ağır 3D sahne motoru (Three.js / ham WebGL2 / MSDF derleme hattı) ve AR görünümü
- Serbest sürükle-bırak (drag & drop), tekil çiçek döndürme ve serbest ölçekleme *(Veri modeli ileride destekleyecek şekilde opsiyonel alanlarla tasarlanır, UI'da ilk sürümde kapalı tutulur)*
- Karmaşık çok evreli parçacık/morph şovları *(Aşama 1–4'te buket kompozisyonu doğrulandıktan sonra hafif açılış animasyonu olarak değerlendirilir)*
- Arkadaş listesi, takip sistemi, sosyal akış
- Ödeme, abonelik (RevenueCat) ve kredi sistemi *(Kullanım doğrulandıktan sonra Aşama 8)*
- Native iOS / Android (Expo) mağaza kabuğu *(Web deneyimi doğrulandıktan sonra Aşama 7)*
- Video (9:16 Story/Reels) dışa aktarma

---

## 4. İşaretlenmiş Başlangıç Varsayımları ve Açık Ürün Kararları

> **Kural 10 Gereği Not:** Aşağıdaki maddeler ilk prototipin (Aşama 1–2) önünü açmak için makul varsayım olarak tanımlanmıştır; ürün sahibi dilediği anda değiştirebilir.

| Konu | Başlangıç Varsayımı | Etkisi / Değiştirilebilirlik |
|---|---|---|
| **Dil ve Karakter Seti** | Türkçe arayüz; Türkçe karakterler (`çÇğĞıİöÖşŞüÜâîûÂÎÛ`) tam destekli | Metin normalizasyon fonksiyonu tek merkezde tutulur |
| **Maksimum Çiçek Sayısı** | Buket başına **en az 1, en fazla 15 çiçek** | Kompozisyon taşmasını ve mobil ekran karmaşasını önler; tek sabitle (`MAX_BOUQUET_FLOWERS = 15`) değiştirilebilir |
| **Renk Seçimi Yöntemi** | Serbest RGB seçici yerine **küratörlü renk varyantları** (Gül: Kırmızı/Pembe/Beyaz, Lale: Pembe/Kırmızı/Sarı, Zambak: Beyaz/Pembe) | Yapay/bozuk renkleri engeller, her zaman estetik buket çıkmasını garanti eder |
| **Kelime Dokusu (Aşama 1–3 vs 4)** | Aşama 1–3'te çiçekler kendi doğal kelimelerinden (`gül`, `lale`, `zambak`, `yaprak`, `kurdele`) örülür; Aşama 4'te göndericinin mesaj kelimelerini taç yapraklara dokuma modu eklenir | Görsel prototipi metin editörüne bağımlı kılmadan önce çiçek estetiğini doğrular |
| **Hesap Zorunluluğu** | Aşama 1–4 prototipinde hesap yok (yerel state); Aşama 5 ilk paylaşım testinde misafir alıcı + opsiyonel/hafif gönderici oturumu netleştirilir | İlk prototipi Auth karmaşasından korur |
