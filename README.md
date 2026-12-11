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

## Üretim (tek JAR)
```bash
cd homepilot-backend && ./mvnw -Pwith-frontend package
SPRING_PROFILES_ACTIVE=prod DB_URL=... DB_USERNAME=... DB_PASSWORD=... \
HOMEPILOT_ADMIN_USERNAME=... HOMEPILOT_ADMIN_PASSWORD=... \
java -jar target/homepilot-backend-0.1.0-SNAPSHOT.jar
```
Üretimde uygulama HTTPS sağlayan bir ters vekilin (ör. Caddy) arkasında çalıştırılmalıdır.

## Yapı
- `homepilot-backend/` — Spring Boot 4, özellik bazlı paketler (`auth`, `device`, `room`, `simulation`, `event`, `stream`)
- `homepilot-frontend/` — React + TypeScript + Vite + TanStack Query + Tailwind
- `scripts/` — PostgreSQL ve geliştirme betikleri
