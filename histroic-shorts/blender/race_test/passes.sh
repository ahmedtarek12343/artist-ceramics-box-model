#!/bin/bash
# Remotion passes for the Blender test: cards on black, each card's mask, the captions, and the current version.
set -e
O=out/blender/race_test/passes
r() { npx remotion render src/index.ts FlashRace "$O/$1" --sequence --image-format=png --frames=$2 --props="$3" --log=verbose > "$O/$1.log" 2>&1; echo "done $1"; }
r storm-cards 152-177 '{"layer":"cards","only":0,"capture":true,"audio":false}'
r city-cards 170-215 '{"layer":"cards","only":1,"capture":true,"audio":false}'
r storm-superman 152-177 '{"layer":"matte-superman","only":0,"audio":false}'
r storm-flash 152-177 '{"layer":"matte-flash","only":0,"audio":false}'
r city-superman 170-215 '{"layer":"matte-superman","only":1,"audio":false}'
r city-flash 170-215 '{"layer":"matte-flash","only":1,"audio":false}'
r caps 152-215 '{"layer":"caps","audio":false}'
r current 152-215 '{"audio":false}'
