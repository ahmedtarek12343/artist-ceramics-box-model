"""Cut-outs of a card take for a Blender set (blender/cards/cards.py).
   python scripts/card_cut.py <take folder> [layout name, default cardtake; or win:<middle x>,<middle y>,<height> in card units, for a piece of a take]
The folder holds color/ and matte/ (the two passes of the CardTake composition, as image sequences). Written next to them:
  card-0001.png ...  the drawing with the mask as its alpha, every frame cropped to the same box
  norm-0001.png ...  a normal map blown up from the mask, so the set's light rounds the flat card
  meta.json          the box, where the ground and the card's own x = 0 are in it, pixels per metre
"""
import glob, json, os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter

d = sys.argv[1]
# (a second argument names another layout file in src/data: the Spider-Man takes are drawn on a taller, wider sheet)
WIN = [float(v) for v in sys.argv[2][4:].split(",")] if len(sys.argv) > 2 and sys.argv[2].startswith("win:") else None
L = dict(span=WIN[2], centerY=WIN[1], mPerUnit=0.61) if WIN else json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "data", (sys.argv[2] if len(sys.argv) > 2 else "cardtake") + ".layout.json")))
PAD = 24
ROUND = 0.7  # how far the balloon stands out: 1 is a half circle in section, 0 is flat
cols, mats = sorted(glob.glob(os.path.join(d, "color", "*.png"))), sorted(glob.glob(os.path.join(d, "matte", "*.png")))
assert cols and len(cols) == len(mats), (len(cols), len(mats))
SUB = int(sys.argv[3]) if len(sys.argv) > 3 else 1  # (so many drawings are one frame: averaged, each as see-through as its own mask)
mask = lambda i: np.asarray(Image.open(mats[i]).convert("L"))  # (read when needed: all masks of a fight at once are gigabytes)
M = [mask(i) if SUB == 1 else np.mean([mask(n) for n in range(i, i + SUB)], axis=0).round().astype(np.uint8) for i in range(0, len(mats), SUB)]
H, W = M[0].shape
any_ = np.max(M, axis=0) > 100
if WIN and not any_.any():  # (nobody in this shot's piece of the take)
    print("EMPTY", d)
    sys.exit(0)
ys, xs = np.where(any_)
x0, x1, y0, y1 = max(0, xs.min() - PAD), min(W, xs.max() + PAD), max(0, ys.min() - PAD), min(H, ys.max() + PAD)
ppu = H / L["span"]  # pixels a card unit
ground = (L["centerY"] + L["span"] / 2) * ppu  # the row of the card world's y = 0 (the floor), from the top
darks = sorted(glob.glob(os.path.join(d, "dark", "*.png")))  # (the same drawings with the lamps in his eyes out)


def picture(i, of=cols):
    pics = [Image.open(p).convert("RGB").crop((x0, y0, x1, y1)) for p in of[i * SUB:(i + 1) * SUB]]
    if SUB == 1:
        return pics[0]
    k = [r[y0:y1, x0:x1, None].astype(np.float32) for r in map(mask, range(i * SUB, (i + 1) * SUB))]
    return Image.fromarray((sum(np.asarray(p, np.float32) * a for p, a in zip(pics, k)) / np.maximum(sum(k), 1)).round().astype(np.uint8))


for i, m in enumerate(M):
    c = picture(i)
    a = m[y0:y1, x0:x1]
    if darks:
        g = np.clip(np.asarray(c, np.int16) - np.asarray(picture(i, darks), np.int16), 0, 255).astype(np.uint8)
        Image.fromarray(np.where(a[..., None] > 0, g, 0).astype(np.uint8)).save(os.path.join(d, f"glow-{i + 1:04d}.png"))
    Image.merge("RGBA", (*c.split(), Image.fromarray(a))).save(os.path.join(d, f"card-{i + 1:04d}.png"))
    # the mask blown up like a balloon: every part rounds off toward its own edge, a limb fully, the trunk over its outer part
    r = 3.0 * ppu / 100 if WIN else (y1 - y0) / 100  # (a hundredth of a man, however much of him is in the picture)
    R = 9.0 * r  # how far in from an edge the rounding reaches
    t = np.clip(distance_transform_edt(a > 127) / R, 0, 1)
    h = gaussian_filter(np.sqrt(1 - (1 - t) ** 2) * R * ROUND, 0.9 * r)
    gy, gx = np.gradient(h)
    nx, ny = -gx, gy  # (image rows run down, a normal map's green runs up)
    nz = np.ones_like(nx)
    n = np.stack([nx, ny, nz], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    Image.fromarray(np.clip((n * 0.5 + 0.5) * 255, 0, 255).astype(np.uint8)).save(os.path.join(d, f"norm-{i + 1:04d}.png"))
meta = dict(frames=len(M), w=int(x1 - x0), h=int(y1 - y0), ground=float(ground - y0), x0=float(W / 2 - (WIN[0] * ppu if WIN else 0) - x0), px_per_m=float(ppu / L["mPerUnit"]))
json.dump(meta, open(os.path.join(d, "meta.json"), "w"), indent=1)
print("CUT", d, meta)
