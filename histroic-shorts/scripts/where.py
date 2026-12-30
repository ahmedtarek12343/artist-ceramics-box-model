"""Where each card of a shot lands in the picture, worked out from the camera's numbers and the drawn cards: nothing is filmed.

  SHOTS=vshots python scripts/where.py <shot> <frame,frame,...> [key=value ...]

Prints, for every frame and card, the box of the whole drawing and of its top 0.34 m (the head), in percent of the picture: left right top
bottom (0 0 is the top left corner; under 0 or over 100 is outside). `key=value` tries other numbers for the shot without touching the
shot list: look=(0.3,-0.2,1.6) fh=(1.8,1.6) lens=40 az=(-7,-1). The cards are the ones that are drawn now, so a changed camera shows where
the SAME drawing would land (a card is drawn again for a new framing, but only its crop changes). `pic=<file.jpg>` also saves the frames as
paper: the drawn cards where they land, on plain grey, side by side: who is cut by an edge and who covers whom, seen without filming."""
import importlib
import json
import math
import os
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path[:0] = [os.path.join(ROOT, "blender", "doomspidey"), os.path.join(ROOT, "blender", "spider")]
SL = importlib.import_module(os.environ.get("SHOTS", "shotlist"))
TK = os.path.join(ROOT, "out", getattr(SL, "FILM", "spider"), "cut")


def spot(s, f, P):
    """World point -> (x, y) as parts of the picture."""
    p, l, lens, roll = SL.cam_at(s, f)
    r, u, fw = SL.basis(p, l, roll)
    v = [P[i] - p[i] for i in range(3)]
    x, y, z = (sum(a * b for a, b in zip(v, k)) for k in (r, u, fw))
    hh = 12 / lens
    return 0.5 + x / z / (2 * hh * 1080 / 1920), 0.5 - y / z / (2 * hh)


def boxes(s, c, f):
    d = os.path.join(TK, c["id"])
    m, first = json.load(open(d + "/meta.json")), json.load(open(d + "/range.json"))["first"]
    im = Image.open(os.path.join(d, f"card-{f - first + 1:04d}.png")).getchannel("A").point(lambda a: 255 if a > 40 else 0)
    x, y, z, fa = SL.card_pose(s, c)
    mv = (*(c["mv"](f) if "mv" in c else (0, 0)), 0)[:3]
    g = c.get("big", 1)
    o, ax = (x + mv[0], y + mv[1], z + mv[2] + 0.02), (-math.sin(fa), math.cos(fa))
    out = []
    for crop in (im, im.crop((0, 0, im.width, (im.getbbox() or (0, 0, 0, 0))[1] + int(0.34 * m["px_per_m"])))):
        b = crop.getbbox()
        if not b:
            return None
        q = [spot(s, f, (o[0] + ax[0] * (px - m["x0"]) / m["px_per_m"] * g, o[1] + ax[1] * (px - m["x0"]) / m["px_per_m"] * g, o[2] + (m["ground"] - py) / m["px_per_m"] * g))
             for px in (b[0], b[2]) for py in (b[1], b[3])]
        out.append([round(100 * k) for k in (min(a for a, _ in q), max(a for a, _ in q), min(e for _, e in q), max(e for _, e in q))])
    return out


def paper(s, f, W=360, H=640):
    """The frame as paper: the drawn cards where they would land, the far one first, on plain grey (no set, no light, no blur)."""
    pic = Image.new("RGB", (W, H), (96, 100, 112))
    p = SL.cam_at(s, f)[0]
    cs = []
    for c in s["cards"]:
        d = os.path.join(TK, c["id"])
        m, first = json.load(open(d + "/meta.json")), json.load(open(d + "/range.json"))["first"]
        fn = os.path.join(d, f"card-{f - first + 1:04d}.png")
        if not os.path.exists(fn):
            continue
        x, y, z, fa = SL.card_pose(s, c)
        mv, g = (*(c["mv"](f) if "mv" in c else (0, 0)), 0)[:3], c.get("big", 1)
        o, ax = (x + mv[0], y + mv[1], z + mv[2] + 0.02), (-math.sin(fa), math.cos(fa))
        at = lambda px, py, o=o, ax=ax, m=m, g=g: spot(s, f, (o[0] + ax[0] * (px - m["x0"]) / m["px_per_m"] * g, o[1] + ax[1] * (px - m["x0"]) / m["px_per_m"] * g, o[2] + (m["ground"] - py) / m["px_per_m"] * g))
        cs.append((-math.dist(o, p), fn, at))
    for _, fn, at in sorted(cs):
        im = Image.open(fn).convert("RGBA")
        (x0, y0), (x1, y1), (x2, y2) = ((a * W, b * H) for a, b in (at(0, 0), at(im.width, 0), at(0, im.height)))
        a, b, d, e = (x1 - x0) / im.width, (x2 - x0) / im.height, (y1 - y0) / im.width, (y2 - y0) / im.height  # picture = M * card + (x0, y0)
        k = a * e - b * d
        inv = (e / k, -b / k, (b * y0 - e * x0) / k, -d / k, a / k, (d * x0 - a * y0) / k)  # card = M^-1 * (picture - (x0, y0))
        lay = im.transform((W, H), Image.AFFINE, inv, Image.BICUBIC)
        pic.paste(lay, (0, 0), lay)
    return pic


if __name__ == "__main__":
    s = dict(next(z for z in SL.SHOTS if z["n"] == sys.argv[1]))
    out = None
    for kv in sys.argv[3:]:
        k, v = kv.split("=", 1)
        if k == "pic":  # pic=<file.jpg>: the frames as paper, side by side
            out = v
        else:
            s[k] = eval(v)
    fs = [int(k) for k in sys.argv[2].split(",")]
    if out:
        ps = [paper(s, f) for f in fs]
        sheet = Image.new("RGB", (sum(q.width + 4 for q in ps), ps[0].height), (0, 0, 0))
        for i, q in enumerate(ps):
            sheet.paste(q, (i * (q.width + 4), 0))
        sheet.save(out, quality=90)
    for f in fs:
        p, l, lens, _ = SL.cam_at(s, f)
        print(f"{s['n']} {f}  camera {tuple(round(k, 2) for k in p)}  lens {lens:.0f}")
        for c in s["cards"]:
            b = boxes(s, c, f)
            print(f"   {c['id']:<14}", "not drawn" if not b else f"all L{b[0][0]} R{b[0][1]} T{b[0][2]} B{b[0][3]}   head L{b[1][0]} R{b[1][1]} T{b[1][2]} B{b[1][3]}")
