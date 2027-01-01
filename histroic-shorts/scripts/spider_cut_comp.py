"""Put preview v3 of the Spider-Man variants Short together: the frames of blender/spider/cut.py (one folder, hard cuts on the words),
a stronger grade than hal_comp's (glow in two sizes, a harder S, each place its own two colours, grain, darker corners) and captions
that hit: up to two or three words, big, each word springs up as it is said.

    python scripts/spider_cut_comp.py <folder that holds fr/####.png> <out.mp4> [--sheet sheet.jpg] [--crf n] [--one f out.png]"""
import importlib, json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
import hal_comp as K
import live_words

sys.path.insert(0, os.path.join(K.ROOT, "blender", "spider"))
sys.path.insert(0, os.path.join(K.ROOT, "blender", "mountain"))
sys.path.insert(0, os.path.join(K.ROOT, "blender", "bridge"))
sys.path.insert(0, os.path.join(K.ROOT, "blender", "ironman"))
sys.path.insert(0, os.path.join(K.ROOT, "blender", "doomspidey"))
SL = importlib.import_module(os.environ.get("SHOTS", "shotlist"))  # (another film: its own list of shots)
FILM = getattr(SL, "FILM", "spidervariants")

K.T = json.load(open(os.path.join(K.ROOT, "src", "data", f"{FILM}.timeline.json"), encoding="utf-8"))
C = K.T["cues"]
K.C = dict(C, end=min(C["out"], SL.SHOTS[-1]["b"]))  # (the composer's "end" is the film's last frame; this film's cue "end" is its last line)
K.CH = K.chunks()
K.MIX = os.path.join(K.ROOT, "public", "audio", FILM, "mix.wav")
SET = [SL.SHOTS[0]["set"]] * SL.SHOTS[-1]["b"]  # (a film that is not finished yet has gaps between its shots)
for s in SL.SHOTS:
    SET[s["a"]:s["b"]] = [s["set"]] * (s["b"] - s["a"])
TONE = dict(  # what the shadows lean to, what the lights lean to
    roof=((-0.004, -0.010, 0.034), (0.034, 0.008, -0.022)),
    street=((-0.022, 0.002, 0.036), (0.040, 0.016, -0.030)),
    lab=((-0.006, -0.006, 0.040), (0.022, 0.018, -0.022)),
    # the mountain
    out=((-0.010, -0.002, 0.034), (0.030, 0.014, -0.022)),
    mine=((-0.014, -0.004, 0.036), (0.036, 0.012, -0.028)),
    press=((-0.018, 0.004, 0.026), (0.024, 0.012, -0.018)),
    war=((0.004, -0.012, 0.040), (0.040, 0.006, -0.020)),
    range=((0.004, -0.012, 0.040), (0.036, 0.004, -0.014)),
    bridge=((-0.014, 0.004, 0.022), (0.034, 0.010, -0.020)),  # (Thor and the Sentry)
    # Superior Iron Man: a hard clean noon, a gold evening, a blue night with warm lamps, the red field, the plum roof, the green workshop
    noon=((-0.012, 0.000, 0.026), (0.022, 0.012, -0.014)),
    gold=((0.000, -0.012, 0.034), (0.036, 0.010, -0.024)),
    night=((-0.012, -0.004, 0.036), (0.034, 0.014, -0.024)),
    field=((0.008, -0.012, 0.030), (0.036, 0.010, -0.022)),
    hotel=((0.002, -0.012, 0.036), (0.032, 0.006, -0.014)),
    works=((-0.014, 0.008, 0.012), (0.034, 0.016, -0.024)),
    # Spider-Man vs Doctor Doom: a blue snowy night with amber lamps, a clean cold morning, one warm lamp at home, a violet factory
    snow=((-0.010, -0.004, 0.036), (0.032, 0.012, -0.022)),
    day=((-0.010, 0.000, 0.028), (0.026, 0.012, -0.016)),
    shop=((-0.008, -0.006, 0.036), (0.032, 0.012, -0.022)),
    home=((-0.004, -0.008, 0.032), (0.036, 0.014, -0.026)),
    lair=((-0.004, -0.010, 0.034), (0.030, 0.014, -0.020)),
    roofs=((-0.010, -0.004, 0.036), (0.030, 0.012, -0.018)),
    space=((0.006, -0.010, 0.040), (0.020, 0.014, -0.010)),  # (which Spider-Man could beat him: over the Earth, violet dark and a cold sun)
    top=((-0.004, -0.010, 0.036), (0.034, 0.010, -0.020)),  # (its fourth version: a hotel's roof at dusk, a tower in the last sun, a building site on a clear morning)
    drop=((0.002, -0.010, 0.036), (0.034, 0.008, -0.018)),
    site=((-0.012, 0.000, 0.026), (0.028, 0.012, -0.018)),
)
VIG = dict(noon=0.35, gold=0.7, day=0.4)  # (how much of the dark corners a set gets: by day hardly any)
GR = [(np.float32(TONE[n]), VIG.get(n, 1.0)) for n in SET]
for _s in SL.SHOTS:
    if _s.get("grade_to"):  # (a join inside a thing: by the cut the grade is the next place's)
        _t, _n = _s["grade_to"]
        for _i in range(_n):
            _k, (_a, _u), (_b, _v) = (_i + 1) / _n, GR[_s["b"] - _n + _i], (np.float32(TONE[_t]), VIG.get(_t, 1.0))
            GR[_s["b"] - _n + _i] = (_a + (_b - _a) * _k, _u + (_v - _u) * _k)
_V = {}
LIFT = np.zeros(len(SET), np.float32)  # a shot filmed with the lamps out: opened up here, or the drawing sinks into the black on a phone
for _s in SL.SHOTS:
    if _s.get("dim"):
        LIFT[_s["a"]:_s["b"]] = 1.0 if "dark" not in getattr(SL, "B", {}) else np.clip((np.arange(_s["a"], _s["b"]) - SL.B["out"] - 2) / 14, 0, 1)


def grade(img, f):
    a = np.asarray(img, np.float32) / 255
    if LIFT[f]:
        a = a + LIFT[f] * (1.18 * a ** 0.74 - a)
    hi = (np.clip((a.max(2, keepdims=True) - 0.62) / 0.38, 0, 1) ** 2 * a * 255).astype(np.uint8)
    g = sum(k * np.asarray(Image.fromarray(hi).filter(ImageFilter.GaussianBlur(img.width / r)), np.float32) / 255 for r, k in ((60, 0.35), (16, 0.4)))
    a = 1 - (1 - a) * (1 - np.clip(g, 0, 1))
    a = a + 0.62 * (a * a * (3 - 2 * a) - a)
    lum = a.mean(2, keepdims=True)
    a = lum + (a - lum) * 1.08
    (sh, li), vig = GR[f]
    a = a + (1 - lum) ** 2 * sh + lum ** 2 * li
    if img.size not in _V:
        y, x = np.mgrid[0:img.height, 0:img.width].astype(np.float32)
        r = np.hypot((x / img.width - 0.5) * 1.5, (y / img.height - 0.46) * 2) / 1.25
        _V[img.size] = (1 - 0.42 * np.clip(r, 0, 1.2) ** 2.4)[..., None]
    n = np.random.default_rng(f).standard_normal((img.height, img.width, 1)).astype(np.float32)
    a = a * (1 - vig * (1 - _V[img.size])) + n * 0.013 * (1 - 0.6 * lum)
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))


def picture(d, f):
    im = Image.open(os.path.join(d, "fr", f"{f:04d}.png")).convert("RGB")
    g = grade(im, f)
    if g.width >= K.W:  # (the full render: nothing to win back, a light touch)
        return g.filter(ImageFilter.UnsharpMask(1.2, 30, 2))
    return g.resize((K.W, K.H), Image.LANCZOS).filter(ImageFilter.UnsharpMask(2.2, 55, 2))


FONTS = {}


def font(size):
    return FONTS.setdefault(size, ImageFont.truetype(K.FONT, size))


def spring(age):
    """0.7 to 1.12 to 1 in a sixth of a second."""
    x = min(1.0, age / 0.17)
    return 0.7 + 0.3 * x + 0.34 * x * (1 - x) * (1 if x > 0.2 else x / 0.2)


def headline(img, t):
    """Words that stay on the picture for a stretch (the film's question on its first picture, a counter of its steps): a film's shot list names them as
    WORDS = [(first frame, last frame, text, height as a share of the picture, size)]. No box under them; they spring up like a caption."""
    f, dr = t * 30, ImageDraw.Draw(img)
    for a, z, text, y, size in getattr(SL, "WORDS", ()):
        if a <= f < z:
            s = max(20, int(size * (spring((f - a) / 30) if a else 1.0)))  # (words of the first picture are there at once: it is the thumbnail)
            for i, line in enumerate(text.split("\n")):
                at = (K.W / 2, int(K.H * y) + i * int(size * 1.12))
                dr.text((at[0], at[1] + 6), line, font=font(s), fill=(0, 0, 0), stroke_width=s // 9, stroke_fill=(0, 0, 0), anchor="mm")
                dr.text(at, line, font=font(s), fill=K.WHITE, stroke_width=s // 11, stroke_fill=(0, 0, 0), anchor="mm")
    return img


LIVE = live_words.FILMS.get(FILM)  # (a film whose words act: scripts/live_words.py)
if LIVE:
    K.CH = live_words.regroup(K.CH, LIVE)


def lively(img, t):
    a, f = np.asarray(img, np.float32) / 255, t * 30
    for p, z, text, y, size in getattr(SL, "WORDS", ()):
        if p <= f < z:
            live_words.title(a, LIVE["titles"].get(text, text), int(K.H * y), size if not p else int(size * 1.3), t, (f - p) / 30 if p else -1)
    ch = next((c for c in K.CH if c[0]["t"] <= t < c[-1]["end"]), None)
    for c in K.CH:  # (letters that are still flying when the next words are there)
        if c is not ch and 0 <= t - c[-1]["end"] < LIVE.get("linger", {}).get(c[0]["key"], 0):
            live_words.line(a, c, int(K.H * 0.745), t, 116, LIVE)
    if ch:
        y = next((s["text_y"] for s in SL.SHOTS if "text_y" in s and s["a"] <= int(f + 0.5) < s["b"]), 0.745)
        live_words.line(a, ch, int(K.H * y), t, 116, LIVE)
    return Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))


def caption(img, t):
    if LIVE:
        return lively(img, t)
    headline(img, t)
    ch = next((c for c in K.CH if c[0]["t"] <= t < c[-1]["end"]), None)
    if not ch:
        return img
    base = 116
    words = [w["w"].upper() for w in ch]
    dr = ImageDraw.Draw(img)
    full = lambda s: sum(dr.textlength(w, font=font(s)) for w in words) + 0.26 * s * (len(words) - 1)
    while full(base) > K.W - 130:
        base -= 4
    x, y = (K.W - full(base)) / 2, int(K.H * next((s["text_y"] for s in SL.SHOTS if "text_y" in s and s["a"] <= int(t * 30 + 0.5) < s["b"]), 0.745))  # (text_y in a shot: lower, where a big face comes down to the words)
    for w, info in zip(words, ch):
        wd = dr.textlength(w, font=font(base))
        on = info["t"] <= t < info["end"]
        k = spring(t - info["t"]) if on else 1.0
        if t >= info["t"] or info is ch[0]:
            s = max(20, int(base * (k * (1.06 if on else 1.0))))
            dr.text((x + wd / 2, y + 7), w, font=font(s), fill=(0, 0, 0), stroke_width=s // 9, stroke_fill=(0, 0, 0), anchor="mm")
            dr.text((x + wd / 2, y), w, font=font(s), fill=K.GOLD if on else K.WHITE, stroke_width=s // 11, stroke_fill=(0, 0, 0), anchor="mm")
        x += wd + 0.26 * base
    return img


K.picture, K.caption = picture, caption

if __name__ == "__main__":
    if "--one" in sys.argv:
        f, o = sys.argv[sys.argv.index("--one") + 1:][:2]
        caption(picture(sys.argv[1], int(f)), int(f) / 30 + 0.01).save(o)
    else:
        K.main()
