#!/usr/bin/env bash
# Check frames before a long render: one still per frame number, pasted into a contact sheet.
#   bash scripts/stills.sh "0 30 120 300" sheetA [CompositionId]
# Writes out/chk/<name>.jpg. Stills are rendered one at a time on purpose: bundling several in
# parallel can hang. Extra remotion flags go in REMOTION_FLAGS, e.g. on a machine without a GPU:
#   REMOTION_FLAGS="--gl=swangle --browser-executable=/path/to/chrome-headless-shell" bash scripts/stills.sh ...
set -e
FRAMES="$1"; NAME="${2:-sheet}"; COMP="${3:-SentryVsDoom}"
mkdir -p out/chk
for f in $FRAMES; do
  timeout 180 npx remotion still src/index.ts "$COMP" "out/chk/s$f.png" --frame="$f" --scale=0.4 --log=error $REMOTION_FLAGS 2>&1 | grep -iv "memory\|docker\|rendered\|webpack\|^$" | head -4 || true
done
python3 - "$FRAMES" "$NAME" <<'PY'
import sys
from PIL import Image
fs = sys.argv[1].split(); ims = [Image.open(f"out/chk/s{f}.png").convert("RGB") for f in fs]
w, h = ims[0].size; cols = min(8, len(ims)); rows = (len(ims) + cols - 1) // cols
sheet = Image.new("RGB", (w * cols, h * rows))
for i, im in enumerate(ims): sheet.paste(im, ((i % cols) * w, (i // cols) * h))
sheet.save(f"out/chk/{sys.argv[2]}.jpg", quality=86); print(f"out/chk/{sys.argv[2]}.jpg", sheet.size)
PY
