"""python scripts/frozen_check.py out/<film>/cut : how much each drawn person moves inside every shot: the share of his picture that differs from six frames earlier (0.2 s), per 6 frames. Low numbers in a row = he stands frozen."""
import glob, os, sys, re, numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
root = sys.argv[1]
def one(d):
    fs = sorted(glob.glob(f"{d}/card-*.png")) or sorted(glob.glob(f"{d}/card/*.png"))
    ims = []
    for f in fs[::6]:
        im = Image.open(f).convert("RGBA"); im.thumbnail((220, 220)); a = np.asarray(im).astype(np.float32); a[..., :3] *= a[..., 3:] / 255; ims.append(a)
    v = []
    for a, b in zip(ims, ims[1:]):
        if a.shape != b.shape: v.append(-1); continue
        area = max(1, ((a[..., 3] > 60) | (b[..., 3] > 60)).sum()); v.append(100 * (np.abs(a - b).max(2) > 40).sum() / area)
    return os.path.basename(d), len(fs), v
ds = [d for d in sorted(glob.glob(root + "/*")) if os.path.isdir(d)]
with ThreadPoolExecutor(6) as ex:
    for n, k, v in ex.map(one, ds): print(f"{n:12s} {k:3d} frames  " + " ".join("%3d" % x for x in v))
