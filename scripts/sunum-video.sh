#!/usr/bin/env bash
# Yedek sunum videosunu kaydeder: docs/sunum/demo.mp4 ve demo-telefon.mp4 (ffmpeg yoksa .webm).
# Önce başka bir terminalde sunum sunucusunu açın: bash scripts/sunum.sh
# Playwright (ve gerekirse ffmpeg) geçici bir klasöre kurulur; projeye bağımlılık eklenmez.
# SUNUM_VIDEO_TMP ile aynı klasör verilirse ikinci kayıtta yeniden kurulmaz.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TMP="${SUNUM_VIDEO_TMP:-$(mktemp -d)}"
DEST="$ROOT/docs/sunum"

if ! curl -sf -o /dev/null "${SUNUM_URL:-http://127.0.0.1:8080}/actuator/health"; then
  echo "Sunum sunucusu yanıt vermiyor; önce: bash scripts/sunum.sh" >&2
  exit 1
fi

mkdir -p "$TMP"
if [ ! -d "$TMP/node_modules/playwright" ]; then
  npm i --prefix "$TMP" --no-save --silent playwright
fi
# ffmpeg yoksa taşınabilir bir kopya kurulur (bir kez indirilir; yavaş bağlantıda birkaç dakika sürebilir).
if ! command -v ffmpeg > /dev/null && [ ! -d "$TMP/node_modules/ffmpeg-static" ]; then
  npm i --prefix "$TMP" --no-save --silent ffmpeg-static || echo "ffmpeg kurulamadı; video .webm kalacak" >&2
fi
# Playwright kaydı için kendi küçük ffmpeg kopyası gerekir.
(cd "$TMP" && npx --no-install playwright install ffmpeg > /dev/null)
# Edge varsa (Windows) tarayıcı indirilmez.
if [ ! -x "/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" ]; then
  (cd "$TMP" && npx --no-install playwright install chromium > /dev/null)
fi

cp "$ROOT/scripts/sunum-video.mjs" "$TMP/"
rm -rf "$TMP/out"
node "$TMP/sunum-video.mjs" "$TMP/out"

FFMPEG="$(command -v ffmpeg || (cd "$TMP" && node -e "console.log(require('ffmpeg-static') ?? '')" 2>/dev/null) || true)"
for name in demo demo-telefon; do
  if [ -n "$FFMPEG" ] && [ -x "$FFMPEG" ]; then
    "$FFMPEG" -y -loglevel error -i "$TMP/out/$name.webm" -c:v libx264 -pix_fmt yuv420p -crf 23 \
      -movflags +faststart -an "$DEST/$name.mp4"
    rm -f "$DEST/$name.webm"
  else
    cp "$TMP/out/$name.webm" "$DEST/$name.webm"
    rm -f "$DEST/$name.mp4" # eski kayıt yeni .webm'in yerine kullanılmasın
  fi
done
# Slaytlardaki ekran görüntüleri aynı kayıttan gelir.
mkdir -p "$DEST/ekran"
for pair in "kare-1-aksam:pano" "kare-3-hareket:bildirim" "kare-4-grafik:grafik" "kare-2-telefon:telefon"; do
  cp "$TMP/out/${pair%%:*}.png" "$DEST/ekran/${pair#*:}.png"
done
echo "Video: $DEST ($(ls "$DEST" | grep -E '^demo' | tr '\n' ' '))"
echo "Ekran görüntüleri: $DEST/ekran"
