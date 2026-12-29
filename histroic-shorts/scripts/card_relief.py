"""Gives every part of a drawn card its own roundness: each armour plate, muscle, finger and cheek between two ink lines is a small pillow, so the
set's light finds an edge on all of them (card_cut.py rounds the whole figure as one balloon). The drawing is not touched: only norm-####.png.
   python scripts/card_relief.py <take folder> [how strong, default 0.8] [the same card drawn smaller: its roundness, at this size]
The first normal map is kept as flat-####.png, so running it again starts from the same place."""
import glob, json, os, shutil, sys
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter

INK = 58  # darker than this is a line, not a surface


def relief(rgba, base, k=0.8, r=None):
    """rgba: the drawing; base: its balloon normal map (both uint8). Returns the new normal map."""
    a = rgba[..., 3] > 127
    lum = rgba[..., :3].astype(np.float32) @ np.float32([0.30, 0.59, 0.11])
    r = r or max(1.0, rgba.shape[0] / 1000)  # (a thousandth of a man)
    surface = a & (gaussian_filter(lum, 0.6 * r) > INK)
    R = 16 * r  # how far in from a line a part rounds
    t = np.clip(distance_transform_edt(surface) / R, 0, 1)
    h = gaussian_filter(np.sqrt(1 - (1 - t) ** 2) * R * 0.55, 1.6 * r)
    h += gaussian_filter(np.where(surface, lum, 0), 2.2 * r) * 0.012 * r  # (what is painted lighter stands a little further out)
    gy, gx = np.gradient(h)
    n = base[..., :3].astype(np.float32) / 127.5 - 1
    nz = np.maximum(n[..., 2], 0.2)
    skin = (rgba[..., 0].astype(int) - rgba[..., 2] > 45).astype(np.float32)
    keep = np.where(surface, 1.0, 0.0) * (1 - 0.6 * gaussian_filter(skin, 2 * r))  # (a face is soft: only a little of it)
    v = np.stack([n[..., 0] / nz - k * gx * keep, n[..., 1] / nz + k * gy * keep, np.ones_like(nz)], -1)
    v /= np.linalg.norm(v, axis=-1, keepdims=True)
    return np.clip((v * 0.5 + 0.5) * 255, 0, 255).astype(np.uint8)


if __name__ == "__main__":
    d, k = sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else 0.8
    N = sorted(glob.glob(os.path.join(d, "card-*.png")))
    assert N, d
    r = None
    if len(sys.argv) > 3:  # (a full-size card is as round as the preview's: what was liked)
        a, b = (json.load(open(os.path.join(f, "meta.json"))) for f in (sys.argv[3], d))
        r = max(1.0, a["h"] / 1000) * b["px_per_m"] / a["px_per_m"]
    for p in N:
        q = p.replace("card-", "norm-")
        f = p.replace("card-", "flat-")
        if not os.path.exists(f):
            shutil.copy(q, f)
        out = relief(np.asarray(Image.open(p).convert("RGBA")), np.asarray(Image.open(f).convert("RGB")), k, r)
        assert abs(out[..., 2].astype(int)).min() >= 127, "a normal points into the card"
        Image.fromarray(out).save(q)
    print("RELIEF", d, len(N))
