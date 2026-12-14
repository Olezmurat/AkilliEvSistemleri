# HomePilot

**Akıllı Ev Sistemleri:** Tek bir evin ışıklarını, klimalarını, kilitlerini, sensörlerini ve enerjisini web ya da telefondan yöneten akıllı ev uygulaması. Ev, canlı bir 3D modelde görünür; cihazlar ve ortam gerçekçi bir simülasyonla çalışır.

![Java 25](https://img.shields.io/badge/Java-25-orange)
![Spring Boot 4](https://img.shields.io/badge/Spring%20Boot-4-6DB33F)
![React 19](https://img.shields.io/badge/React-19-61DAFB)
![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-336791)
![PWA](https://img.shields.io/badge/PWA-hazır-5A0FC8)

![HomePilot panosu](docs/ekran/pano.png)

## İçindekiler
- [Özellikler](#özellikler)
- [Ekran görüntüleri](#ekran-görüntüleri)
- [Teknolojiler](#teknolojiler)
- [Mimari](#mimari)
- [Hızlı başlangıç](#hızlı-başlangıç)
- [Hazır hesaplar](#hazır-hesaplar)
- [Testler](#testler)
- [Yayına alma](#yayına-alma)
- [Proje yapısı](#proje-yapısı)
- [Geliştirenler](#geliştirenler)
- [Lisans](#lisans)

## Özellikler

| | |
|---|---|
| **Canlı 3D ev** | Odalar ve cihazlar etkileşimli bir 3D modelde. Eve tıklayıp içini açabilir, odaya girebilir, cihaza dokunup açıp kapatabilirsiniz. Ev, Sıcaklık ve Enerji görünümleri var; gün ışığı simülasyon saatine göre değişir. Kalite (Düşük, Orta, Yüksek) panelden seçilir; bilgisayarda orta, telefonda düşük başlar. |
| **Cihaz simülasyonu** | Işık, termostat ve klima, perde, akıllı priz (araç şarjı dahil), kapı kilidi, fırın, çamaşır makinesi, vantilatör, robot süpürge ve kapı, pencere, hareket, duman, gaz, su kaçağı sensörleri. Oda sıcaklığı dış havaya, açık pencereye ve klimaya göre her adımda yeniden hesaplanır; ısıtılmayan oda yalıtımlı bir ev gibi dışarıdan daha ılık kalır. |
| **Anlık güncelleme** | Bir değişiklik Server-Sent Events ile bütün açık ekranlara anında yansır. |
| **Otomasyon ve sahneler** | Saat aralığı, sensör eşiği ve cihaz durumu koşullu kurallar ("Gece giriş kapısı açılırsa haber ver" gibi). "Eve geldim", "İyi geceler" gibi tek dokunuşluk sahneler. |
| **Güneş ve batarya** | Çatı panellerinin üretimi, 10 kWh ev bataryası (fazla güneşi depolar, %20 rezervin altına inmez) ve bataryanın kaç saat yeteceği ya da ne zaman dolacağı. |
| **Geçmiş ve enerji** | Sensör grafikleri (1 saat, 24 saat, 7 gün), saatlik enerji tüketimi ve kimin neyi değiştirdiğini gösteren olay kaydı. |
| **Aile hesapları** | Ev sahibi, üye ve çocuk rolleri. Çocuk hesabı evin tamamını görür ama yalnızca kendi odasındaki cihazları kullanabilir ve sahne çalıştıramaz; engellenen denemeler olay kaydına düşer. Yetkiler sunucuda denetlenir. |
| **Hesap kurtarma** | Katmanlı: "Şifremi unuttum" isteği ev sahibine düşer ve ev sahibi yeni şifre verir. Ev sahibi şifresini unutursa evdeki diğer ev sahibi sıfırlar. Başka ev sahibi yoksa önceden alınmış tek seferlik kurtarma kodu kullanılır. Kod da yoksa sunucuya erişimi olan kişi fiziksel sıfırlama yapar (`HOMEPILOT_ADMIN_RESET`). Evde tek ev sahibi kaldığında Ayarlar uyarır. |
| **Telefon uygulaması (PWA)** | Ana ekrana eklenebilir, çevrimdışı sayfası var, Web Push ile bildirim gönderir. Açık ve koyu tema destekler; dokunmatik ekrana uygundur. |
| **Güvenlik** | Oturum tabanlı giriş, CSRF koruması, art arda hatalı girişte geçici kilit, BCrypt ile saklanan parolalar ve kurtarma kodları. Gizli anahtarlar depoda değil, ortam değişkenlerinde. |

## Ekran görüntüleri

| Giriş | Otomasyonlar |
|---|---|
| ![Giriş ekranı](docs/ekran/giris.png) | ![Otomasyonlar](docs/ekran/otomasyonlar.png) |
| **Geçmiş ve enerji** | **Koyu tema** |
| ![Geçmiş](docs/ekran/gecmis.png) | ![Koyu tema](docs/ekran/pano-koyu.png) |

<p align="center">
  <img src="docs/ekran/telefon.png" alt="Telefonda çocuk hesabı" width="300"><br>
  <em>Telefonda çocuk hesabı: önce kendi odası gelir</em>
</p>

## Teknolojiler

| Katman | Kullanılanlar |
|---|---|
| Sunucu | Java 25, Spring Boot 4, Spring Security, Spring JDBC, Flyway, Maven Wrapper |
| Veritabanı | PostgreSQL 17 |
| Arayüz | React 19, TypeScript, Vite, TanStack Query, React Router, Tailwind CSS 4 |
| 3D ve animasyon | three.js, React Three Fiber, drei, postprocessing, GSAP, Motion |
| Grafikler | Recharts |
| Test | JUnit 5 ve Spring Boot Test (gerçek PostgreSQL ile), Vitest ve Testing Library |
| Altyapı | Caddy (otomatik HTTPS), systemd, GitHub Actions |

## Mimari

```
 Tarayıcı / Telefon (PWA)
        │  REST (/api/v1)  +  SSE (/api/v1/stream)
        ▼
 Spring Boot ── Simülasyon motoru (her adımda sensörleri, enerjiyi, bataryayı hesaplar)
        │    └─ Otomasyon motoru (kuralları ve sahneleri çalıştırır, bildirim gönderir)
        ▼
 PostgreSQL (Flyway göçleri)
```

Üretimde React arayüzü derlenip JAR'ın içine gömülür. Uygulama tek bir JAR olarak çalışır.

Verinin nereden geldiği, nasıl işlendiği ve veritabanına nasıl kaydedildiği, örnek SQL sorgularıyla birlikte [docs/VERI-AKISI.md](docs/VERI-AKISI.md) belgesinde anlatılıyor.

## Hızlı başlangıç

### Gereksinimler
- JDK 25 veya üstü (Maven Wrapper dahil, ayrıca Maven kurmaya gerek yok)
- Node.js LTS
- PostgreSQL 17

### Veritabanı
Kendi PostgreSQL kurulumunuzda bir kullanıcı ve iki veritabanı açın:

```sql
CREATE ROLE homepilot LOGIN PASSWORD 'homepilot_dev';
CREATE DATABASE homepilot OWNER homepilot;
CREATE DATABASE homepilot_test OWNER homepilot;
```

PostgreSQL bilgisayarınızda servis olarak çalışıyorsa başka bir şey gerekmez; betikler servisi kullanır. Kurulumsuz (zip) PostgreSQL ile çalışmak isterseniz `scripts/setup-postgres.sh` onu `PG_HOME` klasöründe (varsayılan `~/PostgreSQL/17`) hazırlar, `scripts/pg.sh start` başlatır.

### Geliştirme ortamı
```bash
bash scripts/dev.sh
```

- Arayüz: http://localhost:5173 (Vite, `/api` isteklerini sunucuya yönlendirir)
- Sunucu: http://localhost:8080

Sunucuyu ve arayüzü ayrı terminallerde de çalıştırabilirsiniz:

```bash
cd homepilot-backend && ./mvnw spring-boot:run
cd homepilot-frontend && npm install && npm run dev
```

### Tek JAR olarak çalıştırma
```bash
bash scripts/yerel.sh          # gerekirse derler ve http://localhost:8080'de açar
bash scripts/yerel.sh derle    # JAR'ı yeniden üretir
```

Uygulama yalnızca bu bilgisayardan (`127.0.0.1`) erişilecek şekilde açılır. Bildirim (VAPID) anahtarları ilk açılışta üretilir ve depo dışında, `~/.homepilot/vapid-yerel.properties` dosyasında saklanır.

Bu betik ayrı bir `homepilot_yerel` veritabanını gerekirse kendisi oluşturur; geliştirme verisine dokunmaz. Bunun için PostgreSQL'in `postgres` yönetici şifresini bilmesi gerekir: varsayılan `homepilot_dev`, farklıysa `PG_SUPERUSER_PASSWORD=... bash scripts/yerel.sh` ile verin.

## Hazır hesaplar

Geliştirme (`dev`) ve yerel (`yerel`) profilleri açılışta dört kişilik bir aileyi hazırlar:

| Kişi | Rol | Kullanıcı adı | Parola | Yetki |
|---|---|---|---|---|
| Ayşe (Anne) | Ev sahibi | `anne` | `anne123` | Her şey: cihazlar, otomasyonlar, kullanıcılar, ayarlar |
| Mehmet (Baba) | Ev sahibi | `baba` | `baba123` | Anneyle aynı; biri şifresini unutursa diğeri sıfırlar |
| Ece | Çocuk | `ece` | `ece123` | Yalnızca Çocuk Odası'ndaki cihazlar |
| Hasan Dede | Üye | `dede` | `dede123` | Cihazlar, sahneler ve otomasyonlar |

> Bu parolalar yalnızca kendi bilgisayarınızda deneme içindir. Bu iki profilde uygulama her açılışta hesapları bu parolalara geri döndürür; bir şifre unutulursa uygulamayı yeniden başlatmak yeter. Üretimde ilk ev sahibi hesabı ortam değişkenleriyle oluşturulur (bkz. [Yayına alma](#yayına-alma)).

## Testler

```bash
cd homepilot-backend && ./mvnw test                                 # homepilot_test veritabanını kullanır
cd homepilot-frontend && npm test && npm run lint && npm run typecheck
```

Her push'ta aynı kontroller GitHub Actions'ta çalışır ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)).

## Yayına alma

Tek JAR'ı derlemek için (React arayüzü JAR'ın içine girer):

```bash
cd homepilot-backend && ./mvnw -B -Pwith-frontend package -DskipTests
```

- Uygulama `127.0.0.1:8080` adresini dinler ve HTTPS sağlayan Caddy'nin arkasında çalışır ([`deploy/Caddyfile`](deploy/Caddyfile), [`deploy/homepilot.service`](deploy/homepilot.service)).
- Ortam değişkenleri [`.env.example`](.env.example) dosyasında listelenir. Gerçek değerleri `.env` dosyasına yazın; bu dosya depoya girmez.
- `/actuator/health` herkese açıktır. `/actuator/metrics` yalnızca ev sahibi oturumuyla açılır.
- Adım adım sunucu kurulumu (Java, PostgreSQL, Caddy, systemd, yedekleme, telefona ekleme ve bildirimler): [deploy/KURULUM.md](deploy/KURULUM.md)

## Proje yapısı

```
.
├── homepilot-backend/        Spring Boot uygulaması
│   └── src/main/java/com/homepilot/
│       ├── auth, user        Giriş, oturum, roller ve hesaplar
│       ├── room, device      Odalar, cihazlar ve komutlar
│       ├── sensor            Sensörler ve ölçüm geçmişi
│       ├── simulation        Simülasyon motoru (sıcaklık, enerji, güneş, batarya)
│       ├── automation, scene Kurallar ve sahneler
│       ├── event, energy     Olay kaydı ve enerji raporları
│       ├── stream, push      Canlı yayın (SSE) ve Web Push bildirimleri
│       └── maintenance       Eski kayıtların temizliği
├── homepilot-frontend/       React arayüzü
│   ├── public/models         3D eşya modelleri (GLB)
│   └── src/features          Özellik klasörleri (house3d, devices, automations, ...)
├── deploy/                   Caddy, systemd ve kurulum rehberi
├── scripts/                  PostgreSQL, geliştirme ve yerel çalıştırma betikleri
│   └── glb/                  GLB modellerini düzelten yardımcı betikler
├── docs/VERI-AKISI.md        Veri akışı, veritabanı ve örnek sorgular
└── docs/ekran/               README ekran görüntüleri
```

## Geliştirenler

| | |
|---|---|
| **Berk Coşkun Mermer** | Geliştirici |
| **Murat Ölez** | Geliştirici |

## Lisans

[MIT](LICENSE)
