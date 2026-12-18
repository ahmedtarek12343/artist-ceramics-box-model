"""Where does a run of rendered frames flicker? For each frame: how much each pixel differs from the average of the
frame before and the frame after (a thing that only moves is small there; a thing that blinks is big).
  python scripts/flicker_check.py <frames dir> <first> <last> [out.jpg]
Prints the worst frames, and saves a map of where it flickers most (white = flickers) next to a frame for reading."""
import sys, os
import numpy as np
from PIL import Image

d, a, b = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
L = lambda f: np.asarray(Image.open(os.path.join(d, f"{f:04d}.png")).convert("L").resize((270, 480), Image.BILINEAR), dtype=np.float32)
fr = {f: L(f) for f in range(a, b + 1) if os.path.exists(os.path.join(d, f"{f:04d}.png"))}
acc, rows = None, []
for f in sorted(fr):
    if f - 1 in fr and f + 1 in fr:
        e = np.abs(fr[f] - (fr[f - 1] + fr[f + 1]) / 2)
        m = np.abs(fr[f + 1] - fr[f - 1]) / 2  # plain motion: take it off
        x = np.clip(e - m, 0, None)
        rows.append((float(x.mean()), float((x > 12).mean() * 100), f))
        acc = x if acc is None else acc + x
rows.sort(reverse=True)
print("frames", len(rows), "mean flicker %.3f" % (sum(r[0] for r in rows) / len(rows)), " worst:", " ".join(f"{f}:{m:.2f}/{p:.1f}%" for m, p, f in rows[:12]))
if len(sys.argv) > 4:
    k = np.clip(acc / len(rows) * 30, 0, 255).astype(np.uint8)
    ref = fr[sorted(fr)[len(fr) // 2]].astype(np.uint8)
    Image.fromarray(np.hstack([ref, k])).save(sys.argv[4], quality=88)
