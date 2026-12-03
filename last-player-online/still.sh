#!/bin/bash
# usage: ./still.sh <seconds> [scale]  -> out/stills/t_<seconds>.jpg
T=$1; S=${2:-0.5}
F=$(python3 -c "print(round($T*30))")
mkdir -p out/stills
npx remotion still src/index.jsx Short out/stills/t_$T.jpg --frame=$F --scale=$S --gl=swangle --image-format=jpeg --jpeg-quality=85 --browser-executable=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell --log=error 2>&1 | grep -v "^$" | tail -8
