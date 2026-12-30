#!/bin/sh
# many frames in one grid: COMP=Short scripts/sheet.sh 443,487,539 [scale] [columns]
sh "$(dirname "$0")/qa.sh" "$1" "${2:-.4}" && cd "$(dirname "$0")/.." && n=$(ls out/qa/[0-9]*.png | wc -l) && c=${3:-6} && ffmpeg -v error -y -pattern_type glob -i 'out/qa/[0-9]*.png' -vf "tile=${c}x$(( (n + c - 1) / c ))" -frames:v 1 out/qa/grid.png
