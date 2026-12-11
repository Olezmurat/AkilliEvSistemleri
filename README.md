# HomePilot

Tek bir evin cihazlarını simüle eden ve web üzerinden uzaktan kontrol edilmesini sağlayan uygulama.
Teknik tasarım: `tekbikdokümasyon.html` (v0.2). Faz 0 planı: `docs/superpowers/plans/2026-12-11-faz0-iskelet.md`.

## Gereksinimler
- JDK 25+ (Maven Wrapper dahil; ayrıca Maven kurmaya gerek yok)
- Node.js LTS
- PostgreSQL 17 — lokal kurulum: `bash scripts/setup-postgres.sh` (bir kez), sonra `bash scripts/pg.sh start`

## Geliştirme
```bash
bash scripts/dev.sh
```
- Arayüz: http://localhost:5173 (Vite, `/api` istekleri backend'e yönlenir)
- Backend: http://localhost:8080 — dev profili ilk açılışta `admin` / `evsahibi123` hesabını oluşturur

Ayrı ayrı çalıştırmak için:
```bash
cd homepilot-backend && ./mvnw spring-boot:run
cd homepilot-frontend && npm run dev
```

## Testler
```bash
cd homepilot-backend && ./mvnw test          # gerçek PostgreSQL: homepilot_test veritabanı
cd homepilot-frontend && npm test && npm run lint && npm run typecheck
```

## Üretim
Sunucu kurulumu adım adım: [deploy/KURULUM.md](deploy/KURULUM.md) (Java 25, PostgreSQL 17, Caddy ile otomatik HTTPS, systemd, yedekleme).

Tek JAR'ı derlemek (React arayüzü JAR'ın içine girer):
```bash
cd homepilot-backend && ./mvnw -B -Pwith-frontend package -DskipTests
```
Uygulama `127.0.0.1:8080`'i dinler ve HTTPS sağlayan Caddy'nin arkasında çalışır (`deploy/Caddyfile`, `deploy/homepilot.service`). Ortam değişkenleri `.env.example`'da.
`/actuator/health` herkese açıktır. `/actuator/metrics` yalnızca ev sahibi oturumuyla açılır.

## Durum
Faz 0 (iskelet), Faz 1 (simülasyon), Faz 2 (otomasyon ve sahneler), Faz 3 (yönetim ve yayın), Faz 4 (telefon uygulaması, push bildirimleri, karanlık tema) ve Faz 5 (ders sunumu: sunum modu, yedek video, slaytlar) tamamlandı. Sunum için `docs/sunum/REHBER.md` ve `bash scripts/sunum.sh`. Telefona ekleme ve bildirimler için `deploy/KURULUM.md` 9. bölüm. Planlar `docs/superpowers/plans/` altında.

## Yapı
- `homepilot-backend/` — Spring Boot 4, özellik bazlı paketler (`auth`, `user`, `device`, `room`, `sensor`, `simulation`, `automation`, `scene`, `event`, `energy`, `stream`, `push`, `demo`)
- `homepilot-frontend/` — React + TypeScript + Vite + TanStack Query + Tailwind
- `scripts/` — PostgreSQL ve geliştirme betikleri
- `deploy/` — Caddy, systemd ve kurulum rehberi
