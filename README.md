# HomePilot

Tek bir evin cihazlarını simüle eden ve web üzerinden uzaktan kontrol edilmesini sağlayan uygulama.
Teknik tasarım: `tekbikdokümasyon.html` (v0.2).

## Gereksinimler
- JDK 25+ (Maven Wrapper dahil, ayrıca Maven kurmaya gerek yok)
- Node.js LTS
- PostgreSQL 17 (lokal: `bash scripts/setup-postgres.sh` bir kez, sonra `bash scripts/pg.sh start`)

## Backend
```bash
cd homepilot-backend
./mvnw spring-boot:run      # http://localhost:8080 (dev profili, admin / evsahibi123)
./mvnw test                 # homepilot_test veritabanını kullanır
```
