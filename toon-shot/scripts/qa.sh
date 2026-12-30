#!/bin/sh
# tile stills side by side: scripts/qa.sh 4,60,95 [scale]
cd "$(dirname "$0")/.." && rm -f out/qa/[0-9]*.png && node scripts/stills.mjs "$1" "${2:-.5}" 1.35 2>&1 | grep -vE "emory|docker|lower amount" | head -20
n=$(ls out/qa/[0-9]*.png | wc -l); ffmpeg -v error -y -pattern_type glob -i 'out/qa/[0-9]*.png' -vf "tile=${n}x1" -frames:v 1 out/qa/sheet.png
