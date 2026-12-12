# HomePilot

Tek bir evin cihazlarını simüle eden ve web ya da telefon üzerinden uzaktan kontrol edilmesini sağlayan akıllı ev uygulaması.

![HomePilot panosu](docs/sunum/ekran/pano.png)

## İçindekiler
- [Özellikler](#özellikler)
- [Teknolojiler](#teknolojiler)
- [Hızlı başlangıç](#hızlı-başlangıç)
- [Testler](#testler)
- [Üretim](#üretim)
- [Proje yapısı](#proje-yapısı)
- [Belgeler](#belgeler)
- [Durum](#durum)

## Özellikler
- **Cihaz simülasyonu:** ışık, klima, kapı kilidi, pencere ve sensörler; sıcaklık dış hava, pencere ve klimaya göre her adımda hesaplanır.
- **Canlı pano:** değişiklikler SSE ile bütün açık istemcilere anında yansır. Panoda odaları ve cihazları gösteren etkileşimli 3D ev (Ev / Sıcaklık / Enerji görünümleri, gün ışığı ve gece modu).
- **Otomasyon ve sahneler:** saat ve eşik tetikleyicili kurallar, tek dokunuşla çalışan sahneler (ör. "İyi geceler").
- **Geçmiş ve enerji:** sensör grafikleri, enerji tüketimi ve kimin neyi değiştirdiğini gösteren olay kaydı.
- **Kullanıcı ve roller:** ev sahibi ve üye rolleri; yetkiler sunucuda denetlenir.
- **Telefon uygulaması (PWA):** ana ekrana eklenebilir, çevrimdışı sayfa, Web Push bildirimleri, açık / koyu tema.
- **Sunum modu:** ders sunumu için adım adım ilerleyen, her provada aynı sonucu veren demo senaryosu.

| Bildirim | Grafik | Telefon |
|---|---|---|
| ![Bildirim](docs/sunum/ekran/bildirim.png) | ![Grafik](docs/sunum/ekran/grafik.png) | ![Telefon](docs/sunum/ekran/telefon.png) |

## Teknolojiler

| Katman | Kullanılanlar |
|---|---|
| Backend | Java 25, Spring Boot 4, Spring Security, PostgreSQL 17, Maven Wrapper |
| Frontend | React 19, TypeScript, Vite, TanStack Query, Tailwind CSS 4 |
| 3D ve animasyon | three.js, React Three Fiber, GSAP, Motion |
| Altyapı | Caddy (otomatik HTTPS), systemd, GitHub Actions |

## Hızlı başlangıç

### Gereksinimler
- JDK 25+ (Maven Wrapper dahil; ayrıca Maven kurmaya gerek yok)
- Node.js LTS
- PostgreSQL 17

### Kurulum ve çalıştırma
```bash
bash scripts/setup-postgres.sh   # yalnızca ilk sefer
bash scripts/pg.sh start
bash scripts/dev.sh
```

- Arayüz: http://localhost:5173 (Vite, `/api` isteklerini backend'e yönlendirir)
- Backend: http://localhost:8080
- Geliştirme hesabı: `admin` / `evsahibi123` (dev profili ilk açılışta oluşturur)

Backend ve frontend'i ayrı ayrı çalıştırmak için:
```bash
cd homepilot-backend && ./mvnw spring-boot:run
cd homepilot-frontend && npm install && npm run dev
```

## Testler
```bash
cd homepilot-backend && ./mvnw test          # gerçek PostgreSQL: homepilot_test veritabanı
cd homepilot-frontend && npm test && npm run lint && npm run typecheck
```
Her push'ta aynı kontroller GitHub Actions'ta çalışır (`.github/workflows/ci.yml`).

## Üretim
Tek JAR'ı derlemek (React arayüzü JAR'ın içine girer):
```bash
cd homepilot-backend && ./mvnw -B -Pwith-frontend package -DskipTests
```

- Uygulama `127.0.0.1:8080`'i dinler ve HTTPS sağlayan Caddy'nin arkasında çalışır (`deploy/Caddyfile`, `deploy/homepilot.service`).
- Ortam değişkenleri `.env.example` dosyasında; gerçek değerleri `.env` içine yazın (repoya girmez).
- `/actuator/health` herkese açıktır, `/actuator/metrics` yalnızca ev sahibi oturumuyla açılır.
- Adım adım sunucu kurulumu (Java, PostgreSQL, Caddy, systemd, yedekleme, telefona ekleme ve bildirimler): [deploy/KURULUM.md](deploy/KURULUM.md)

## Proje yapısı
```
.
├── homepilot-backend/    Spring Boot 4, özellik bazlı paketler:
│                         auth, user, device, room, sensor, simulation, automation,
│                         scene, event, energy, stream, push, demo, maintenance
├── homepilot-frontend/   React + TypeScript + Vite arayüzü (src/features altında özellik klasörleri)
├── scripts/              PostgreSQL, geliştirme ve sunum betikleri
├── deploy/               Caddy, systemd ve kurulum rehberi
├── docs/sunum/           Sunum rehberi, slaytlar, demo videoları, ekran görüntüleri
└── docs/superpowers/     Faz planları ve tasarım notları
```

## Belgeler
- [Sunucu kurulumu](deploy/KURULUM.md)
- [Sunum rehberi](docs/sunum/REHBER.md): `bash scripts/sunum.sh` ile sunum sunucusu, slaytlar `docs/sunum/HomePilot-sunum.pptx`, yedek video `docs/sunum/demo.mp4`
- Faz planları: [docs/superpowers/plans/](docs/superpowers/plans/)

## Durum

| Faz | Kapsam | Durum |
|---|---|---|
| 0 | İskelet: backend, frontend, veritabanı, CI | Tamamlandı |
| 1 | Cihaz ve sensör simülasyonu | Tamamlandı |
| 2 | Otomasyon ve sahneler | Tamamlandı |
| 3 | Yönetim ve canlı yayın | Tamamlandı |
| 4 | Telefon uygulaması, push bildirimleri, karanlık tema | Tamamlandı |
| 5 | Ders sunumu: sunum modu, yedek video, slaytlar | Tamamlandı |
| + | 3D ev görünümü ve arayüz geliştirmeleri | Tamamlandı |
