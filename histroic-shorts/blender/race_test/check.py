# Composite a few Blender check frames next to the current version:  python blender/race_test/check.py <bg dir> <shot:F> ...
import sys
import numpy as np
from PIL import Image
sys.path.insert(0, "blender/race_test")
import composite as C
bgdir, picks = sys.argv[1], sys.argv[2:]
tiles = []
for p in picks:
    shot, F = p.split(":")
    F = int(F)
    C.O, keep = bgdir, C.O
    img = C.frame(shot, F)
    C.O = keep
    cur = Image.open(f"{C.P}/current/element-{F}.png").convert("RGB").resize((540, 960))
    tiles += [cur, Image.fromarray((img * 255).astype(np.uint8)).resize((540, 960))]
g = Image.new("RGB", (540 * len(tiles), 960))
for i, t in enumerate(tiles):
    g.paste(t, (540 * i, 0))
g.save(f"{bgdir}/check.png")
