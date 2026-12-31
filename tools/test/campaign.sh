#!/bin/sh
# Every campaign chapter played by the bot at once (each in its own headless browser). Logs in media/bot/.
#   tools/test/campaign.sh            the bot cannot die: does every chapter run to its end?
#   GOD= SKILL=0.8 tools/test/campaign.sh "0 1 2"
cd "$(dirname "$0")/../.." && mkdir -p media/bot
for c in ${1:-0 1 2 3 4}; do (CH=$c GOD=${GOD-1} node tools/test/run.mjs tools/test/play.mjs --quality low > media/bot/ch$c.txt 2>&1) & done; wait
for c in ${1:-0 1 2 3 4}; do echo "== chapter $((c+1))"; grep -v "  at (" media/bot/ch$c.txt | tail -${LINES_EACH:-30} | cut -c1-230; done
