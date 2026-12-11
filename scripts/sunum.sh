#!/usr/bin/env bash
# Ders sunumu: PostgreSQL'i başlatır, sunum veritabanını (homepilot_sunum) gerekirse oluşturur ve
# uygulamayı sunum profiliyle http://localhost:8080'de açar. Ctrl+C ile durur.
# Geliştirme veritabanına dokunmaz. Veritabanını silmek için: scripts/sunum.sh sil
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
  java -Dstdout.encoding=UTF-8 -cp "$PG_JAR" "$ROOT/scripts/SunumDb.java" drop homepilot_sunum
  exit 0
fi

java -Dstdout.encoding=UTF-8 -cp "$PG_JAR" "$ROOT/scripts/SunumDb.java" create homepilot_sunum

# Birden çok JAR varsa en yenisi.
JAR="$(ls -t "$BACKEND"/target/homepilot-backend-*.jar 2>/dev/null | grep -v '\.original$' | head -1 || true)"
# Ön yüzsüz derleme (ör. düz ./mvnw verify) arayüzü sunmaz: JAR'da index.html yoksa yeniden derlenir.
if [ -n "$JAR" ] && ! jar tf "$JAR" | grep -q 'static/index.html'; then
  echo "Mevcut JAR ön yüzü içermiyor"
  JAR=""
fi
if [ -z "$JAR" ] || [ "${1:-}" = "derle" ]; then
  echo "Uygulama derleniyor (ön yüz dahil), birkaç dakika sürer"
  (cd "$BACKEND" && ./mvnw -B -q -Pwith-frontend package -DskipTests)
  JAR="$(ls -t "$BACKEND"/target/homepilot-backend-*.jar | grep -v '\.original$' | head -1)"
fi

echo "Sunum: http://localhost:8080  (ev sahibi: admin / evsahibi123, üye: uye / uye123)"
exec java -jar "$JAR" --spring.profiles.active=sunum --server.address=127.0.0.1
