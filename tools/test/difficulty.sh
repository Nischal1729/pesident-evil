#!/bin/sh
# How hard is each chapter for an ordinary player? A bot that can die plays them all at once.
#   SKILL=0.8 DIFF=core tools/test/difficulty.sh "0 1 2 3 4"
cd "$(dirname "$0")/../.." && mkdir -p media/bot
for c in ${1:-0 1 2 3 4}; do (CH=$c SKILL=${SKILL:-0.8} DIFF=${DIFF:-core} MAX=${MAX:-800} node tools/test/run.mjs tools/test/play.mjs --quality low > media/bot/m$c.txt 2>&1) & done; wait
for c in ${1:-0 1 2 3 4}; do echo "== chapter $((c+1))"; grep -E "DOWN|DEAD|OVER|OUT|===|\{" media/bot/m$c.txt | tail -8 | cut -c1-330; done
