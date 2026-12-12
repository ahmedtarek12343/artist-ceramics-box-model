#!/bin/bash
# Remotion passes for the six-arms test: per shot the cards on black (and the camera log), the card's mask; the captions.
# Shot frame ranges come from the cue file (never typed in): bash blender/arms/passes.sh
set -e
O=out/arms/passes
read D E < <(node -e 'const c=require("./src/data/arms.timeline.json").cues; console.log(c.want+30, c.turn-1)')
r() { npx remotion render src/index.ts SpideyArms "$O/$1" --sequence --image-format=png --frames=$2 --props="$3" --log=verbose > "$O/$1.log" 2>&1; echo "done $1"; }
r morning-cards 0-$((D+8)) '{"layer":"cards","only":0,"capture":true}'
r night-cards $D-$E '{"layer":"cards","only":1,"capture":true}'
r morning-spidey 0-$((D+8)) '{"layer":"matte-spidey","only":0}'
r night-spidey $D-$E '{"layer":"matte-spidey","only":1}'
r caps 0-$E '{"layer":"caps"}'
