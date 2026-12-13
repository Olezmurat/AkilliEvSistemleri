#!/usr/bin/env bash
# Betikle kurulan yerel PostgreSQL'i başlat / durdur / durum: scripts/pg.sh start|stop|status
# PostgreSQL bilgisayarda servis olarak kuruluysa (Windows servisi, apt, Homebrew) bu betik hiçbir şey
# yapmaz: PG_HOME altında pg_ctl yoksa çalışan servisin kullanıldığı varsayılır.
set -euo pipefail
PG="${PG_HOME:-$HOME/PostgreSQL/17}"
ACTION="${1:-status}"

PG_CTL="$PG/bin/pg_ctl"
[ -x "$PG_CTL.exe" ] && PG_CTL="$PG_CTL.exe"
if [ ! -x "$PG_CTL" ]; then
  echo "PostgreSQL bu betikle yönetilmiyor ($PG yok); sistemdeki PostgreSQL servisi kullanılacak."
  exit 0
fi
CTL=("$PG_CTL" -D "$PG/data" -l "$PG/postgres.log" -o "-p 5432")

if [ "$ACTION" = "start" ] && "${CTL[@]}" status > /dev/null 2>&1; then
  echo "PostgreSQL zaten çalışıyor."
elif [ "$ACTION" = "start" ]; then
  # Sunucu süreci çıktı akışlarını devralmasın; yoksa terminal kapanana kadar beklenir.
  "${CTL[@]}" -w start > "$PG/pg_ctl.log" 2>&1 < /dev/null
  "${CTL[@]}" status
else
  "${CTL[@]}" "$ACTION"
fi
