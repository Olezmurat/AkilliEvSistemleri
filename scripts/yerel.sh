#!/usr/bin/env bash
# Uygulamayı bu bilgisayarda tek JAR olarak çalıştırır: PostgreSQL'i başlatır, yerel veritabanını
# (homepilot_yerel) gerekirse oluşturur ve uygulamayı yerel profille http://localhost:8080'de açar.
# Hazır hesaplar: anne, baba, ece, dede (application-yerel.yml). Ctrl+C ile durur.
# Kullanım: scripts/yerel.sh [derle|sil]  (derle: JAR'ı yeniden üretir, sil: yerel veritabanını siler)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BACKEND="$ROOT/homepilot-backend"

PG_JAR="$(ls "$HOME"/.m2/repository/org/postgresql/postgresql/*/postgresql-*.jar 2>/dev/null | sort -V | tail -1)"
if [ -z "$PG_JAR" ]; then
  echo "PostgreSQL JDBC sürücüsü bulunamadı; önce bir kez: (cd homepilot-backend && ./mvnw -B -q dependency:resolve)" >&2
  exit 1
fi

bash "$ROOT/scripts/pg.sh" status > /dev/null 2>&1 || bash "$ROOT/scripts/pg.sh" start

if [ "${1:-}" = "sil" ]; then
  java -Dstdout.encoding=UTF-8 -cp "$PG_JAR" "$ROOT/scripts/YerelDb.java" drop homepilot_yerel
  exit 0
fi

java -Dstdout.encoding=UTF-8 -cp "$PG_JAR" "$ROOT/scripts/YerelDb.java" create homepilot_yerel

# JAR'ın içinde ön yüz var mı? unzip ya da jar hangisi varsa; ikisi de yoksa var sayılır.
jar_has_frontend() {
  if command -v unzip > /dev/null; then unzip -l "$1" | grep 'static/index.html' > /dev/null
  elif command -v jar > /dev/null; then jar tf "$1" | grep 'static/index.html' > /dev/null
  else return 0; fi
}

# Birden çok JAR varsa en yenisi.
JAR="$(ls -t "$BACKEND"/target/homepilot-backend-*.jar 2>/dev/null | grep -v '\.original$' | head -1 || true)"
# Ön yüzsüz derleme (ör. düz ./mvnw verify) arayüzü sunmaz: JAR'da index.html yoksa yeniden derlenir.
if [ -n "$JAR" ] && ! jar_has_frontend "$JAR"; then
  echo "Mevcut JAR ön yüzü içermiyor"
  JAR=""
fi
if [ -z "$JAR" ] || [ "${1:-}" = "derle" ]; then
  echo "Uygulama derleniyor (ön yüz dahil), birkaç dakika sürer"
  (cd "$BACKEND" && ./mvnw -B -q -Pwith-frontend package -DskipTests)
  JAR="$(ls -t "$BACKEND"/target/homepilot-backend-*.jar | grep -v '\.original$' | head -1)"
fi

echo "HomePilot: http://localhost:8080  (hesaplar: anne / baba / ece / dede, parola: kullanıcı adı + 123)"
exec java -jar "$JAR" --spring.profiles.active=yerel --server.address=127.0.0.1
