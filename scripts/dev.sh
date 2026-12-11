#!/usr/bin/env bash
# Geliştirme ortamını başlatır: PostgreSQL + backend (:8080) + frontend (:5173). Ctrl+C ile hepsi durur.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

bash "$ROOT/scripts/pg.sh" status > /dev/null 2>&1 || bash "$ROOT/scripts/pg.sh" start

(cd "$ROOT/homepilot-backend" && ./mvnw -q spring-boot:run) &
BACKEND=$!
trap 'kill $BACKEND 2>/dev/null || true' EXIT

cd "$ROOT/homepilot-frontend"
[ -d node_modules ] || npm ci
npm run dev
