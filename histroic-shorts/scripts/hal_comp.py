"""Put the Hal Jordan Short together from the Blender frames: the dissolves between the takes, word captions (Bangers,
the spoken word in gold), the mix. The same composer as six arms (scripts/arms_v4_comp.py) with this film's takes.

    python scripts/hal_comp.py <frames dir> <out.mp4> [--sheet sheet.jpg] [--crf n]

<frames dir> holds oa/ and coast/ (####.png, from blender/arms/v4_stills.py). The takes repeat blender/hal/halcommon.py.
"""
import json, os, subprocess, sys
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
T = json.load(open(os.path.join(ROOT, "src", "data", "hal.timeline.json")))
C, FPS = T["cues"], T["fps"]
FADE = 8
SHOTS = [("a", "oa", 0, C["city"] + 2), ("b", "coast", C["city"] + 2 - FADE, C["fight"]), ("c", "oa", C["fight"] - FADE, C["end"])]
W, H = 1080, 1920
MIX = os.path.join(ROOT, "public", "audio", "hal", "mix.wav")
FONT = os.path.join(ROOT, "public", "fonts", "bangers.woff2")
GOLD, WHITE = (255, 206, 58), (255, 255, 255)


def load(d, s, f):
    return Image.open(os.path.join(d, s, f"{f:04d}.png")).convert("RGB")


def shot_image(d, sid, s, f):
    return load(d, s, f)


_VIG = {}


def grade(img):
    """The film's look, the same on every frame: a soft glow round what is bright (ring light, the battery's window,
    the sun), a gentle S of contrast, cool shadows and warm lights, darker corners. Nothing goes to white."""
    a = np.asarray(img, np.float32) / 255
    hi = np.clip((a.max(2, keepdims=True) - 0.6) / 0.4, 0, 1) ** 2 * a
    g = np.asarray(Image.fromarray((hi * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(img.width / 40)), np.float32) / 255
    a = 1 - (1 - a) * (1 - 0.5 * g)
    a = a + 0.4 * (a * a * (3 - 2 * a) - a)
    lum = a.mean(2, keepdims=True)
    a = a + (1 - lum) ** 2 * np.float32((-0.012, 0.004, 0.022)) + lum ** 2 * np.float32((0.018, 0.006, -0.014))
    if img.size not in _VIG:
        y, x = np.mgrid[0:img.height, 0:img.width].astype(np.float32)
        r = np.hypot((x / img.width - 0.5) * 2 * img.width / img.height, (y / img.height - 0.5) * 2) / np.hypot(img.width / img.height, 1)
        _VIG[img.size] = (1 - 0.28 * r ** 2.2)[..., None]
    return Image.fromarray((np.clip(a * _VIG[img.size], 0, 1) * 255).astype(np.uint8))


def picture(d, f):
    on = [(sid, s, a, b) for sid, s, a, b in SHOTS if a <= f <= b]
    img = shot_image(d, on[0][0], on[0][1], f)
    if len(on) > 1:  # a dissolve: the incoming shot over the frames the two takes share
        sid, s, a, b = on[1]
        img = Image.blend(img, shot_image(d, sid, s, f), (f - a + 1) / (on[0][3] - a + 2))
    return grade(img).resize((W, H), Image.LANCZOS)


# ------------------------------------------------------------------ captions: up to 3 words / 15 letters a chunk
def chunks():
    out = []
    for ln in T["lines"]:
        ws, cur = ln["words"], []
        for i, w in enumerate(ws):
            text = " ".join(x["w"] for x in cur + [w])
            if cur and (len(cur) == 3 or len(text) > 15 or cur[-1]["w"][-1] in ",."):  # a comma ends a chunk too
                out.append(cur)
                cur = []
            cur.append(dict(w, key=(ln["id"], i), end=ws[i + 1]["t"] if i + 1 < len(ws) else ln["end"]))
        out.append(cur)
        out[-1][-1]["end"] = ln["end"] + 0.12
    return out


CH = chunks()


def caption(img, t):
    ch = next((c for c in CH if c[0]["t"] <= t < c[-1]["end"]), None)
    if not ch:
        return img
    age = t - ch[0]["t"]
    size = int(96 * (0.86 + 0.14 * min(1.0, age / 0.1)))  # a small pop as the chunk comes on
    font = ImageFont.truetype(FONT, size)
    dr = ImageDraw.Draw(img)
    words = [w["w"].upper() for w in ch]
    space = dr.textlength(" ", font=font)
    widths = [dr.textlength(w, font=font) for w in words]
    x = (W - sum(widths) - space * (len(words) - 1)) / 2
    y = int(H * 0.745)
    for w, wd, info in zip(words, widths, ch):
        col = GOLD if info["t"] <= t < info["end"] else WHITE
        dr.text((x, y), w, font=font, fill=col, stroke_width=max(6, size // 12), stroke_fill=(0, 0, 0), anchor="lm")
        x += wd + space
    return img


def one(a):
    return caption(picture(*a), a[1] / FPS).tobytes()


def main():
    d, out = sys.argv[1], sys.argv[2]
    sheet = sys.argv[sys.argv.index("--sheet") + 1] if "--sheet" in sys.argv else None
    mix = MIX
    n = C["end"]  # the mix is exactly this long; the frame after the last one is frame 0 (the loop)
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                           "-i", mix, "-c:v", "libx264", "-crf", sys.argv[sys.argv.index("--crf") + 1] if "--crf" in sys.argv else "20", "-preset", "medium", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k",
                           "-shortest", "-movflags", "+faststart", out], stdin=subprocess.PIPE)
    thumbs = []
    with Pool(5) as pool:  # (each worker loads the film's own script again, so it has that film's takes and cues)
        for f, raw in enumerate(pool.imap(one, [(d, f) for f in range(n)], chunksize=4)):
            ff.stdin.write(raw)
            if sheet and f % 30 == 0:
                thumbs.append((f, Image.frombytes("RGB", (W, H), raw).resize((216, 384))))
    ff.stdin.close()
    ff.wait()
    if sheet:
        cols = 8
        rows = (len(thumbs) + cols - 1) // cols
        S = Image.new("RGB", (216 * cols, 384 * rows))
        for i, (f, im) in enumerate(thumbs):
            ImageDraw.Draw(im).text((6, 6), f"{f / FPS:.0f}s", fill=(255, 255, 0))
            S.paste(im, ((i % cols) * 216, (i // cols) * 384))
        S.save(sheet, quality=88)
    print("wrote", out, n, "frames")


if __name__ == "__main__":
    main()
