#!/usr/bin/env bash
# Lokal PostgreSQL'i başlat / durdur / durum: scripts/pg.sh start|stop|status
set -euo pipefail
# PostgreSQL kurulum klasörü: PG_HOME ile değiştirilebilir (Windows, Git Bash)
PG="${PG_HOME:-$HOME/PostgreSQL/17}"
ACTION="${1:-status}"
CTL=("$PG/bin/pg_ctl.exe" -D "$PG/data" -l "$PG/postgres.log" -o "-p 5432")

if [ "$ACTION" = "start" ] && "${CTL[@]}" status > /dev/null 2>&1; then
  echo "PostgreSQL zaten çalışıyor."
elif [ "$ACTION" = "start" ]; then
  # Sunucu süreci çıktı akışlarını devralmasın; yoksa terminal kapanana kadar beklenir.
  "${CTL[@]}" -w start > "$PG/pg_ctl.log" 2>&1 < /dev/null
  "${CTL[@]}" status
else
  "${CTL[@]}" "$ACTION"
fi
