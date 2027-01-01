"""The staging of a film before anything is filmed: the cards (drawn small: spider_cut_takes.py --w 300 --fast) where the camera sees them, over a floor of lines. Seconds, no Blender.
   SHOTS=wshots python scripts/animatic.py <out.jpg|out.mp4> <frames, as 0-60:4,70> [cols 8] [width 240]
A guide of lines can come from the shots' own list: GUIDE(s) -> [((x, y, z), (x, y, z), colour)]."""
import importlib, json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw
sys.path[:0] = ["blender/spider", "blender/mountain", "blender/bridge", "blender/ironman", "blender/doomspidey"]
SL = importlib.import_module(os.environ.get("SHOTS", "shotlist"))
import shotlist as L
ROOT = f"out/{getattr(SL, 'FILM', 'spider')}/cut"
floor = [((x, -3, 0), (x, 9, 0), "#5A5270") for x in range(-7, 8)] + [((-7, y, 0), (7, y, 0), "#5A5270") for y in range(-3, 10)]
META, RANGE = {}, {}


def frame(f, w):
    h = w * 16 // 9
    s = next(s for s in SL.SHOTS if s["a"] <= f < s["b"])
    p, l, lens, roll = L.cam_at(s, f)
    r, u, fw = (np.array(v) for v in L.basis(p, l, roll))
    p = np.array(p)
    k = lens / 24 * h

    def px(q):
        d = np.array(q, float) - p
        z = d @ fw
        return (w / 2 + d @ r / z * k, h / 2 - d @ u / z * k, z)

    im = Image.new("RGB", (w, h), "#2A2440")
    dr = ImageDraw.Draw(im)
    for a, b, col in (floor if s["set"] != "drop" else []) + (SL.GUIDE(s) if hasattr(SL, "GUIDE") else []):
        a, b = np.array(a, float), np.array(b, float)
        za, zb = (a - p) @ fw, (b - p) @ fw
        if max(za, zb) < 0.05:
            continue
        if za < 0.05:
            a = b + (a - b) * ((zb - 0.05) / (zb - za))
        if zb < 0.05:
            b = a + (b - a) * ((za - 0.05) / (za - zb))
        dr.line([px(a)[:2], px(b)[:2]], fill=col, width=1)
    for c in sorted(s["cards"], key=lambda c: -np.linalg.norm(np.array(L.card_pose(s, c)[:3]) + np.array((*c["mv"](f), 0)[:3]) - p)):
        d = f"{ROOT}/{c['id']}"
        if not os.path.exists(d + "/meta.json"):
            continue
        m = META.setdefault(c["id"], json.load(open(d + "/meta.json")))
        q = RANGE.setdefault(c["id"], json.load(open(d + "/range.json")))
        card = Image.open(f"{d}/card-{(f - q['first']) // q['step'] + 1:04d}.png").convert("RGBA")
        x, y, z, fa = L.card_pose(s, c)
        mv = (*c["mv"](f), 0)[:3]
        g = c.get("big", 1)
        ax = np.array((-np.sin(fa), np.cos(fa), 0.0))
        o = np.array((x + mv[0], y + mv[1], z + mv[2]))
        at = lambda i, j: o + ax * ((i - m["x0"]) / m["px_per_m"] * g) + np.array((0, 0, (m["ground"] - j) / m["px_per_m"] * g))
        src = [(0, 0), (m["w"], 0), (m["w"], m["h"]), (0, m["h"])]
        dst = [px(at(*q)) for q in src]
        if min(q[2] for q in dst) < 0.05:
            continue
        A, B = [], []
        for (X, Y), (i, j) in zip([q[:2] for q in dst], src):
            A += [[X, Y, 1, 0, 0, 0, -i * X, -i * Y], [0, 0, 0, X, Y, 1, -j * X, -j * Y]]
            B += [i, j]
        q = card.transform((w, h), Image.PERSPECTIVE, np.linalg.solve(np.array(A), np.array(B)).tolist(), Image.BILINEAR)
        im.paste(q, (0, 0), q)
    ImageDraw.Draw(im).text((4, 2), f"{s['n']} {f}", fill="#FFFF60")
    return im


if __name__ == "__main__":
    out, W = sys.argv[1], int(sys.argv[4]) if len(sys.argv) > 4 else 240
    F = [f for t in sys.argv[2].split(",") for f in ([int(t)] if "-" not in t else range(int(t.split("-")[0]), int(t.split("-")[1].split(":")[0]) + 1, int(t.split(":")[1]) if ":" in t else 1))]
    ims = [frame(f, W) for f in F]
    if out.endswith(".mp4"):
        w, h = ims[0].size
        q = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-r", "30", "-i", "-", "-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2", "-pix_fmt", "yuv420p", out], stdin=subprocess.PIPE)
        for i in ims:
            q.stdin.write(i.tobytes())
        q.stdin.close()
        q.wait()
    else:
        n = int(sys.argv[3]) if len(sys.argv) > 3 else 8
        w, h = ims[0].size
        sheet = Image.new("RGB", (n * w, -(-len(ims) // n) * h))
        for i, x in enumerate(ims):
            sheet.paste(x, (i % n * w, i // n * h))
        sheet.save(out, quality=88)
        print(sheet.size)
