#!/usr/bin/env bash
# Cria uma versão .webp (bem mais leve) ao lado de cada .png/.jpg em public/assets que ainda não a tenha.
# O original fica (encomendas antigas e e-mails apontam para ele). No código, usar o caminho .webp.
# Precisa do cwebp: brew install webp
set -euo pipefail
cd "$(dirname "$0")/.."
command -v cwebp >/dev/null || { echo "Falta o cwebp: brew install webp"; exit 1; }
find public/assets -type f \( -iname '*.png' -o -iname '*.jpg' -o -iname '*.jpeg' \) -print0 |
  while IFS= read -r -d '' f; do
    out="${f%.*}.webp"
    [ -e "$out" ] && continue
    printf '%s\0' "$f"
  done |
  xargs -0 -n 1 -P 8 sh -c '
    f="$1"; out="${f%.*}.webp"
    w=$(sips -g pixelWidth "$f" 2>/dev/null | awk "/pixelWidth/{print \$2}")
    resize=""; [ "${w:-0}" -gt 1800 ] && resize="-resize 1800 0"
    cwebp -quiet -mt -m 6 -q 80 -metadata none $resize "$f" -o "$out" && echo "✓ $out"
  ' _
