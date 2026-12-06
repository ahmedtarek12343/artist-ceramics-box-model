"""Paints the skin of the 3D heroes' head onto its two texture tiles (called by make_head.py --tex)."""
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

HEROES = {
    # skin, lip, brow, hair (the scalp is painted hair-coloured), beard shadow strength
    "superman": dict(skin=(226, 172, 142), lip=(176, 98, 92), brow=(34, 26, 26), hair=(20, 18, 24), beard=0.2),
    "sentry": dict(skin=(228, 178, 144), lip=(184, 108, 100), brow=(128, 96, 44), hair=(196, 150, 52), beard=0.1),
}


def raster(size, tris_uv, tris_xyz):
    """Position of the head surface under every texel: (size, size, 3) and a mask of covered texels."""
    pos = np.zeros((size, size, 3), dtype=np.float32)
    hit = np.zeros((size, size), dtype=bool)
    for uv, xyz in zip(tris_uv, tris_xyz):
        px = uv * size
        x0, y0 = np.floor(px.min(0)).astype(int) - 1
        x1, y1 = np.ceil(px.max(0)).astype(int) + 1
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, size - 1), min(y1, size - 1)
        if x1 < x0 or y1 < y0:
            continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        (ax, ay), (bx, by), (cx, cy) = px
        den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(den) < 1e-9:
            continue
        w0 = ((by - cy) * (gx - cx) + (cx - bx) * (gy - cy)) / den
        w1 = ((cy - ay) * (gx - cx) + (ax - cx) * (gy - cy)) / den
        w2 = 1 - w0 - w1
        inside = (w0 >= -0.02) & (w1 >= -0.02) & (w2 >= -0.02)
        if not inside.any():
            continue
        p = w0[..., None] * xyz[0] + w1[..., None] * xyz[1] + w2[..., None] * xyz[2]
        sub = pos[y0:y1 + 1, x0:x1 + 1]
        sub[inside] = p[inside]
        hit[y0:y1 + 1, x0:x1 + 1] |= inside
    # spread the edge outwards so the seams never show bare background
    idx = ndimage.distance_transform_edt(~hit, return_distances=False, return_indices=True)
    return pos[idx[0], idx[1]], hit


def noise(size, cell, seed):
    rng = np.random.default_rng(seed)
    n = rng.random((size // cell + 2, size // cell + 2)).astype(np.float32)
    img = Image.fromarray((n * 255).astype(np.uint8)).resize((size, size), Image.BICUBIC)
    return np.asarray(img, dtype=np.float32) / 255 - 0.5


def blob(P, c, r):
    d = (P - np.array(c, dtype=np.float32)) / np.array(r, dtype=np.float32)
    return np.exp(-(d * d).sum(-1))


def skin_field(P, size, h, seed):
    """Skin colour from where the texel sits on the head (cm)."""
    base = np.array(h["skin"], dtype=np.float32) / 255
    x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]
    PA = np.stack([x, y, z], -1)
    col = np.broadcast_to(base, P.shape).copy()
    red = 0.5 * blob(PA, (5.0, -0.6, 8.6), (2.6, 2.2, 3.0)) + 0.5 * blob(PA, (0, 0.2, 12.6), (1.7, 1.9, 1.6)) + 0.4 * blob(PA, (8.8, 2.8, 0.5), (1.2, 3.4, 2.6)) + 0.22 * blob(PA, (0, -6.6, 10.6), (2.2, 1.4, 2.0))
    col *= 1 - red[..., None] * np.array([0.0, 0.11, 0.1], dtype=np.float32)
    warm = blob(PA, (0, 9.0, 9.5), (6.5, 3.0, 4.0))
    col *= 1 + warm[..., None] * np.array([0.02, 0.012, -0.02], dtype=np.float32)
    under = blob(PA, (3.2, 1.9, 9.6), (1.7, 0.75, 1.6)) + 0.6 * blob(PA, (1.9, 3.4, 10.0), (0.55, 0.9, 1.2))
    col *= 1 - under[..., None] * np.array([0.04, 0.055, 0.035], dtype=np.float32)
    # beard shadow: the lower cheeks, the jaw, the upper lip, the chin
    beard = np.clip((0.2 - y) / 2.4, 0, 1) * np.clip((z - 1.5) / 3.0, 0, 1) * np.clip((y + 10.4) / 2.2, 0, 1)
    beard *= 1 - 0.85 * blob(PA, (4.8, -0.4, 9.0), (2.4, 2.0, 3.0))
    beard *= 1 - blob(PA, (0, -3.6, 11.4), (2.5, 0.95, 2.0))
    g = col.mean(-1, keepdims=True)
    shadow = g * np.array([0.72, 0.76, 0.84], dtype=np.float32)
    col = col + (shadow - col) * (beard * h["beard"])[..., None]
    # pores and blotches
    col *= 1 + (0.035 * noise(size, 3, seed) + 0.03 * noise(size, 40, seed + 1) + 0.02 * noise(size, 9, seed + 2))[..., None]
    return col


def over(col, layer_rgb, alpha):
    return col + (np.array(layer_rgb, dtype=np.float32) / 255 - col) * alpha[..., None]


def draw_mask(size, fn, blur):
    img = Image.new("L", (size, size), 0)
    fn(ImageDraw.Draw(img))
    if blur:
        img = img.filter(ImageFilter.GaussianBlur(blur))
    return np.asarray(img, dtype=np.float32) / 255


def bake(V, VT, FACES, PART, lm_uv, scalp, out):
    tiles = {"face": ([], []), "back": ([], [])}
    for m, cs in FACES:
        if m not in ("M_Face", "M_BackHead"):
            continue
        t = "face" if m == "M_Face" else "back"
        sock = cs[0][0] > 11247
        for k in range(1, len(cs) - 1):
            tri = [cs[0], cs[k], cs[k + 1]]
            uv = np.array([VT[c[1]] for c in tri], dtype=np.float64)
            uv = uv - np.floor(uv[0])
            xyz = np.array([V[c[0]] for c in tri], dtype=np.float32)
            if sock:
                xyz = xyz * 0 + np.array([0, -100, 0], dtype=np.float32)  # marks the sockets
            tiles[t][0].append(np.stack([uv[:, 0], 1 - uv[:, 1]], -1))
            tiles[t][1].append(xyz)
    S = 2048
    lm = np.array(lm_uv, dtype=np.float64)
    L = np.stack([lm[:, 0], 1 - lm[:, 1]], -1) * S
    maps = {t: raster(S, *tiles[t]) for t in tiles}
    for who, h in HEROES.items():
        seed = 11 if who == "superman" else 23
        for t in ("face", "back"):
            P, hit = maps[t]
            col = skin_field(P, S, h, seed)
            if t == "face":
                # lips
                outer = [tuple(p) for p in L[48:60]]
                lips = draw_mask(S, lambda d: d.polygon(outer, fill=255), 5)
                col = over(col, h["lip"], lips * 0.78)
                line = [tuple(p) for p in L[[48, 60, 61, 62, 63, 64, 54]]] if len(L) > 64 else outer
                gap = draw_mask(S, lambda d: d.line(line, fill=255, width=5), 2.5)
                col = over(col, (96, 44, 46), gap * 0.75)
                # the lash line and the fold above the lid
                for a, b in ((36, 40), (42, 46)):
                    lid = [tuple(p) for p in L[a:b]]
                    lash = draw_mask(S, lambda d: d.line(lid, fill=255, width=5), 2)
                    col = over(col, (60, 36, 34), lash * 0.5)
                    low = [tuple(L[i]) for i in ((39, 40, 41, 36) if a == 36 else (45, 46, 47, 42))]
                    lo = draw_mask(S, lambda d: d.line(low, fill=255, width=4), 2)
                    col = over(col, (150, 96, 90), lo * 0.15)
                # brows: a few hundred hairs along the ridge
                rng = np.random.default_rng(seed)
                img = Image.new("L", (S, S), 0)
                d = ImageDraw.Draw(img)
                for side, ids in ((-1, [21, 20, 19, 18, 17]), (1, [22, 23, 24, 25, 26])):
                    pts = L[ids]
                    for _ in range(820):
                        u = rng.random() ** 0.85
                        f = u * (len(pts) - 1)
                        i = min(int(f), len(pts) - 2)
                        c = pts[i] + (pts[i + 1] - pts[i]) * (f - i)
                        tang = pts[i + 1] - pts[i]
                        tang = tang / np.linalg.norm(tang)
                        up = np.array([0.0, -1.0])
                        thick = (52 if who == "superman" else 42) * (1 - 0.62 * u ** 1.5) * (0.62 + 0.38 * min(1, u * 8))
                        off = (rng.random() - 0.5) * thick
                        # the landmarks run along the top of the brow: the hair sits below them, lowest by the nose
                        drop = 30 + 14 * (1 - u) ** 2
                        c = c - up * (drop + off) + tang * (10 * (rng.random() - 0.5))
                        # near the nose the hairs stand up, further out they lie along the brow
                        mix = min(1, u * 2.4)
                        direction = up * (1 - mix) * 1.0 + tang * (0.35 + mix) + up * 0.18 * (1 if off > 0 else -1) * -1
                        direction = direction / np.linalg.norm(direction)
                        ln = 16 + 16 * rng.random()
                        d.line([tuple(c), tuple(c + direction * ln)], fill=int(150 + 105 * rng.random()), width=3)
                brow = np.asarray(img.filter(ImageFilter.GaussianBlur(1.1)), dtype=np.float32) / 255
                soft = np.asarray(img.filter(ImageFilter.GaussianBlur(9)), dtype=np.float32) / 255
                col = over(col, h["brow"], np.clip(soft * 0.6, 0, 0.36))
                col = over(col, h["brow"], np.clip(brow * 1.1, 0, 0.86))
            # the scalp, under the hair
            sc = scalp(P)
            sc = sc * (0.82 + 0.5 * noise(S, 4, seed + 5))
            col = over(col, tuple(0.62 * c for c in h["hair"]), np.clip(sc * 1.7, 0, 1) * 0.96)
            # sockets: dark and wet
            sock = P[..., 1] < -50
            col[sock] = np.array([0.2, 0.06, 0.06], dtype=np.float32)
            img = Image.fromarray((np.clip(col, 0, 1) * 255).astype(np.uint8))
            if t == "back":
                img = img.resize((1024, 1024), Image.LANCZOS)
            img.save(os.path.join(out, f"{t}-{who}.jpg"), quality=92)
