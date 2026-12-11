#!/usr/bin/env bash
# Ders sunumu slaytlarını üretir: docs/sunum/HomePilot-sunum.pptx
# Sayılar güncel çıktılardan okunur; önce arka uç doğrulaması çalışmış olmalı:
#   (cd homepilot-backend && ./mvnw -B verify)
# Ön yüz testleri ve derlemesi bu betikte çalışır. pptxgenjs geçici klasöre kurulur.
# SUNUM_SLAYT_TMP ile aynı klasör verilirse yeniden kurulmaz.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TMP="${SUNUM_SLAYT_TMP:-$(mktemp -d)}"

if [ ! -f "$ROOT/homepilot-backend/target/site/jacoco/jacoco.csv" ]; then
  echo "Arka uç raporu yok; önce: (cd homepilot-backend && ./mvnw -B verify)" >&2
  exit 1
fi

mkdir -p "$TMP"
[ -d "$TMP/node_modules/pptxgenjs" ] || npm i --prefix "$TMP" --no-save --silent pptxgenjs

(cd "$ROOT/homepilot-frontend" && npx vitest run --reporter=json --outputFile="$TMP/vitest.json" > /dev/null && npm run -s build > /dev/null)

cp "$ROOT/scripts/sunum-slaytlar.mjs" "$TMP/"
node "$TMP/sunum-slaytlar.mjs" "$ROOT" "$TMP/vitest.json"
