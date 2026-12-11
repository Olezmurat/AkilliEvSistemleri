#!/usr/bin/env bash
# Lokal PostgreSQL'i başlat / durdur / durum: scripts/pg.sh start|stop|status
set -euo pipefail
PG="$HOME/PostgreSQL/17"
"$PG/bin/pg_ctl.exe" -D "$PG/data" -l "$PG/postgres.log" -o "-p 5432" "${1:-status}"
