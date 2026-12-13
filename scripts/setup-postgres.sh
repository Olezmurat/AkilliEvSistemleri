#!/usr/bin/env bash
# HomePilot lokal PostgreSQL 17 kurulumu (tek seferlik).
# Binary'ler: $PG_HOME (varsayılan ~/PostgreSQL/17) (Maven Central, io.zonky embedded-postgres-binaries 17.12.0)
# Sonuç: postgres/homepilot_dev süper kullanıcı, homepilot kullanıcısı, homepilot ve homepilot_test veritabanları.
set -euo pipefail

PG="${PG_HOME:-$HOME/PostgreSQL/17}"
DATA="$PG/data"
PWFILE="$(mktemp)"
trap 'rm -f "$PWFILE"' EXIT

if [ -d "$DATA" ]; then
  echo "Veri klasörü zaten var: $DATA (kurulum atlandı)"; exit 0
fi

printf 'homepilot_dev\n' > "$PWFILE"
"$PG/bin/initdb.exe" -D "$DATA" -U postgres --pwfile="$PWFILE" -E UTF8 --no-locale --auth=scram-sha-256

"$PG/bin/postgres.exe" --single -D "$DATA" postgres <<'SQL'
CREATE ROLE homepilot LOGIN PASSWORD 'homepilot_dev';
CREATE DATABASE homepilot OWNER homepilot;
CREATE DATABASE homepilot_test OWNER homepilot;
SQL

echo "Kurulum tamam. Başlatmak için: scripts/pg.sh start"
