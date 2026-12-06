#!/usr/bin/env bash
# The 2D hero look bench: whole figures and close heads side by side -> out/chk/<name>.jpg
#   bash scripts/look.sh look2 [mood]
set -e
NAME="${1:-look}"; MOOD="${2:-neutral}"; EXTRA="${3:-}"
F="--gl=swangle --browser-executable=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell --timeout=300000 --log=error"
mkdir -p out/chk
npx remotion still src/index.ts HeroLook out/chk/_la.jpg --frame=0 --scale=1.2 --image-format=jpeg --props="{\"mood\":\"$MOOD\"$EXTRA}" $F 2>&1 | tail -3
npx remotion still src/index.ts HeroLook out/chk/_lb.jpg --frame=0 --scale=1.2 --image-format=jpeg --props="{\"close\":true,\"mood\":\"$MOOD\"$EXTRA}" $F 2>&1 | tail -3
python3 - "$NAME" <<'PY'
import sys
from PIL import Image
a=Image.open('out/chk/_la.jpg'); b=Image.open('out/chk/_lb.jpg')
s=Image.new('RGB',(a.width+b.width,a.height)); s.paste(a,(0,0)); s.paste(b,(a.width,0)); s.save(f'out/chk/{sys.argv[1]}.jpg',quality=88); print(s.size)
PY
