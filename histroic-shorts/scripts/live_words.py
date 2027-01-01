"""Words that do what they say (the owner, December 31, 2026: "make unique text animations ... I don't want it to be a replica").
The word that is being spoken wears the suit of whoever the line is about, comes in the way he would, and acts out its own meaning:
    web     red with web lines, swings in on a thread            goo     the black suit: rises out of a puddle, drips, a gloss crawls over it
    stars   the cosmic suit: a sky moves inside the letters      steel   Doom: riveted plates with a green edge, stamped into the picture
    chrome, galactus, hulk, split (half red web, half steel)
Said words turn white, names keep their suit. Which word does what in a film: FILMS, at the end. scripts/spider_cut_comp.py calls draw().

    python scripts/live_words.py <out.jpg>      a sheet of every material and act on a grey card"""
import functools
import math
import os

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
W, H = 1080, 1920
F32 = np.float32


@functools.lru_cache(None)
def font(size):
    return ImageFont.truetype(os.path.join(ROOT, "public", "fonts", "bangers.woff2"), size)


def width(text, size):
    return font(size).getlength(text)


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def out3(x):
    return 1 - (1 - clamp(x)) ** 3


# ---------------------------------------------------------------- what the letters are made of: (h, w, t, size) -> colours 0..1
def mix(a, b, k):
    k = k[..., None] if isinstance(k, np.ndarray) and k.ndim == 2 else k
    return F32(a) * (1 - k) + F32(b) * k


@functools.lru_cache(64)
def grid(h, w, size):
    y, x = np.mgrid[0:h, 0:w].astype(F32)
    return x - w / 2, y - h / 2, np.clip((y - h / 2) / (size * 0.78) + 0.5, 0, 1)  # (x and y from the middle, v: 0 at the top of the letters, 1 at their foot)


@functools.lru_cache(64)
def grain(h, w, sx, sy, seed):
    n = np.random.default_rng(seed).random((max(2, int(h / sy)), max(2, int(w / sx)))).astype(F32)
    return cv2.resize(n, (w, h), interpolation=cv2.INTER_CUBIC)


def plain(c):
    return lambda h, w, t, s: mix(mix(c, (1, 1, 1), 0.38), F32(c) * 0.86, grid(h, w, s)[2])


def web(h, w, t, s):
    x, y, v = grid(h, w, s)
    a = mix((1.0, 0.24, 0.20), (0.80, 0.04, 0.09), v)
    r, th = np.hypot(x, y + s * 1.5), np.arctan2(x, y + s * 1.5)
    n = 9.0 if w < 5 * s else 16.0
    q = np.abs((th * n) % 1.0 - 0.5)
    spoke = r / n * (0.5 - q)
    ring = np.abs(((r + s * 0.16 * (0.25 - q * q) * 1.6) / (s * 0.21)) % 1.0 - 0.5) * s * 0.21
    line = np.clip(s * 0.013 + 0.6 - np.minimum(spoke, s * 0.105 - ring), 0, 1)
    return mix(a, (0.22, 0.0, 0.03), line * 0.85)


def steel(h, w, t, s):
    x, y, v = grid(h, w, s)
    a = mix(mix((1.0, 1.0, 1.0), (0.62, 0.70, 0.76), np.clip(v * 1.8, 0, 1)), (0.94, 0.98, 1.0), np.clip(v * 2.2 - 1.2, 0, 1))
    a = a * (0.90 + 0.20 * grain(h, w, 60, 1.6, 5))[..., None]
    band = np.clip(1 - np.abs((x + y * 0.6) / s - ((t * 5.0) % 9.0 - 4.5)) * 2.2, 0, 1)
    a = a + band[..., None] * 0.45
    for yy in (-0.27, 0.27):  # rivets
        d = np.hypot((x + s * 0.2) % (s * 0.40) - s * 0.2, y - yy * s)
        a = mix(a, (0.10, 0.13, 0.16), np.clip(s * 0.042 + 0.6 - d, 0, 1))
        d = np.hypot((x + s * 0.2) % (s * 0.40) - s * 0.188, y - yy * s + s * 0.010)
        a = mix(a, (0.92, 1.0, 0.94), np.clip(s * 0.022 + 0.5 - d, 0, 1))
    return a


def goo(h, w, t, s):
    x, y, v = grid(h, w, s)
    n = np.sin(x / s * 5 + t * 5) + np.sin(y / s * 9 - t * 6 + np.sin(x / s * 3.1) * 1.7) + np.sin((x + y) / s * 7 + t * 3)
    a = mix((0.13, 0.12, 0.30), (0.02, 0.02, 0.07), v)
    return mix(a, (0.50, 0.56, 1.0), np.clip(1 - np.abs(n - 1.1) * 5, 0, 1) * 0.85)


@functools.lru_cache(16)
def _stars(h, w, s):
    r = np.random.default_rng(3)
    n = int(h * w / (s * s) * 26)
    return r.random(n) * w, r.random(n) * h, r.random(n), r.random(n) ** 3


def stars(h, w, t, s):
    x, y, v = grid(h, w, s)
    n = np.sin(x / s * 2.3 + t * 2.0) + np.sin(y / s * 4.1 - t * 1.3 + x / s) + np.sin((x - y) / s * 1.7 + t)
    a = mix(mix((0.06, 0.08, 0.42), (0.50, 0.18, 0.88), np.clip(n * 0.42 + 0.4, 0, 1)), (0.16, 0.72, 1.0), np.clip(n * 0.7 - 0.9, 0, 0.75))
    k = np.zeros((h, w), F32)
    for px, py, ph, big in zip(*_stars(h, w, s)):
        px, r = (px + t * 40 * (0.4 + big)) % w, s * (0.016 + 0.040 * big) * (0.75 + 0.35 * math.sin(t * 9 + ph * 6.28))
        x0, y0, m = int(px), int(py), int(r * 4) + 2
        i, j = slice(max(0, y0 - m), y0 + m + 1), slice(max(0, x0 - m), x0 + m + 1)
        dx, dy = np.abs(x[i, j] + w / 2 - px), np.abs(y[i, j] + h / 2 - py)
        k[i, j] = np.maximum(k[i, j], np.clip(1.25 - (np.sqrt(dx) + np.sqrt(dy)) ** 2 / (r * 2.6), 0, 1))  # (four points)
    return mix(a, (1, 1, 1), k)


def chrome(h, w, t, s):
    x, y, v = grid(h, w, s)
    z = v + 0.05 * np.sin(x / s * 3 + t * 8)
    return np.where((z < 0.52)[..., None], mix((1, 1, 1), (0.55, 0.74, 0.95), np.clip(z / 0.52, 0, 1)), mix((0.16, 0.24, 0.40), (0.95, 0.98, 1.0), np.clip((z - 0.52) / 0.40, 0, 1)))


def galactus(h, w, t, s):
    x, y, v = grid(h, w, s)
    a = mix((0.72, 0.42, 1.0), (0.22, 0.12, 0.62), v)
    return mix(a, (0.12, 0.05, 0.36), (np.abs(((x + s * 5) / (s * 0.19)) % 1 - 0.5) < 0.09) * 0.5 * (np.abs(v - 0.5) < 0.2))


def hulk(h, w, t, s):
    v, n = grid(h, w, s)[2], grain(h, w, s * 0.16, s * 0.16, 9)
    return mix(mix((0.62, 0.95, 0.30), (0.10, 0.50, 0.12), v), (0.02, 0.18, 0.04), np.clip(1 - np.abs(n - 0.5) * 16, 0, 1) * 0.7)


def split(h, w, t, s):
    return np.where((grid(h, w, s)[0] < 0)[..., None], web(h, w, t, s), steel(h, w, t, s))


GREEN = (0.35, 1.0, 0.38)
MATS = dict(  # the letters, the coloured edge round them, the glow behind them, does it move
    web=(web, (1, 1, 1), None, False), steel=(steel, (0.05, 0.40, 0.14), GREEN, True), goo=(goo, (0.93, 0.92, 1.0), (0.45, 0.35, 1.0), True),
    stars=(stars, (1, 1, 1), (0.35, 0.55, 1.0), True), chrome=(chrome, None, (0.70, 0.85, 1.0), True), galactus=(galactus, (1.0, 0.80, 0.30), (0.6, 0.3, 1.0), False),
    hulk=(hulk, None, None, False), split=(split, (1, 1, 1), None, True),
    white=(plain((1, 1, 1)), None, None, False), gold=(plain((1.0, 0.76, 0.14)), None, None, False), lilac=(plain((0.60, 0.44, 1.0)), None, None, False),
    cyan=(plain((0.30, 0.86, 1.0)), None, None, False), green=(plain((0.42, 0.95, 0.36)), None, None, False))


# ---------------------------------------------------------------- a word as a picture (its colours times its alpha, and its alpha)
@functools.lru_cache(400)
def mask(text, size):
    w, h = int(width(text, size) + size * 1.3), int(size * 2.5)
    im = Image.new("L", (w, h))
    ImageDraw.Draw(im).text((w / 2, h / 2), text, font=font(size), fill=255, anchor="mm")
    return np.asarray(im, F32) / 255


def drips(m, size, age, seed):
    """The black suit runs down off the letters; everything round, like something thick."""
    r, m, h = np.random.default_rng(seed), m.copy(), m.shape[0]
    cols = np.flatnonzero(m.max(0) > 0.9)
    for x in r.choice(cols, max(2, int(len(cols) / size * 2.6))):
        y0 = int(np.flatnonzero(m[:, x] > 0.5)[-1])
        n = size * (0.10 + 0.34 * r.random()) * out3((age - 0.05 - 0.12 * r.random()) / 0.7)
        if n > 3:
            q = size * (0.030 + 0.018 * r.random())
            cv2.line(m, (int(x), y0 - 4), (int(x), int(y0 + n)), 1.0, int(q * 1.5), cv2.LINE_AA)
            cv2.circle(m, (int(x), int(y0 + n)), int(q * 1.25), 1.0, -1, cv2.LINE_AA)
    b = cv2.GaussianBlur(m, (0, 0), size * 0.022)
    return np.maximum(np.clip((b - 0.42) / 0.16, 0, 1), m)


def melt(m, size, k):
    """k 1: a blob, 0: the letters."""
    b = cv2.GaussianBlur(m, (0, 0), max(0.6, size * 0.10 * k))
    return np.clip((b - 0.5 * (1 - 0.42 * k)) / 0.10 + 0.5, 0, 1) if k > 0.02 else m


def wave(m, size, t, amp):
    h, w = m.shape
    x, y = np.meshgrid(np.arange(w, dtype=F32), np.arange(h, dtype=F32))
    return cv2.remap(m, x, y + amp * size * np.sin(x / size * 7 - t * 42), cv2.INTER_LINEAR)


def dress(m, mat, size, t):
    fill, rim, glow, _ = MATS[mat]
    h, w = m.shape
    d = cv2.distanceTransform((m < 0.5).astype(np.uint8), cv2.DIST_L2, 5)
    r1 = size * 0.042 if rim else 0.0
    r2 = r1 + size * (0.062 if rim else 0.085)
    edge = np.clip(r2 + 0.5 - d, 0, 1)
    for k in (0.03, 0.06, 0.085):  # its thickness, downwards
        n = int(size * k)
        edge[n:] = np.maximum(edge[n:], np.clip(r2 + 0.5 - d[:-n], 0, 1))
    c, a = np.zeros((h, w, 3), F32), edge
    if rim:
        n = int(size * 0.05)
        low = np.zeros_like(edge)
        low[n:] = np.clip(r1 + 0.5 - d[:-n], 0, 1)
        c = mix(c, F32(rim) * 0.42, low)
        c = mix(c, rim, np.clip(r1 + 0.5 - d, 0, 1))
    b = cv2.GaussianBlur(m, (0, 0), size * 0.022)
    lit = (cv2.Sobel(b, cv2.CV_32F, 0, 1) * 0.85 + cv2.Sobel(b, cv2.CV_32F, 1, 0) * 0.5) * size * 0.0055  # lit from the top left, dark below
    c = mix(c, np.clip(fill(h, w, t, size) + np.clip(lit * 0.62, -0.30, 0.30)[..., None], 0, 1), m)
    c = c * a[..., None]
    if glow:
        g = cv2.GaussianBlur(edge, (0, 0), size * 0.10) * 0.60 * (1 - a)
        c, a = c + g[..., None] * F32(glow), a + g
    return np.dstack([c, a]).astype(F32)


@functools.lru_cache(400)
def still(text, mat, size):
    return dress(mask(text, size), mat, size, 0.0)


# ---------------------------------------------------------------- putting it on the picture
def place(img, spr, cx, cy, poses, alpha=1.0):
    """spr with its middle at (cx, cy), moved by each pose (dx, dy, turn in degrees, sx, sy, lean, pivot) and averaged: that is its motion blur."""
    h, w = spr.shape[:2]
    Ms, box = [], []
    for p in poses:
        p = dict(dict(dx=0, dy=0, rot=0, sx=1, sy=1, lean=0, piv=(0, 0)), **p)
        a, (px, py) = math.radians(p["rot"]), p["piv"]
        R = np.array([[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]]) @ np.array([[p["sx"], p["lean"]], [0, p["sy"]]])
        o = np.array([cx + p["dx"] + px, cy + p["dy"] + py]) - R @ np.array([w / 2 + px, h / 2 + py])
        Ms.append(np.column_stack([R, o]))
        box += [R @ np.array(q) + o for q in ((0, 0), (w, 0), (0, h), (w, h))]
    lo, hi = np.floor(np.min(box, 0)).astype(int), np.ceil(np.max(box, 0)).astype(int) + 1
    x0, y0, x1, y1 = max(0, lo[0]), max(0, lo[1]), min(W, hi[0]), min(H, hi[1])
    if x1 <= x0 or y1 <= y0:
        return
    acc = 0
    for M in Ms:
        M = M.copy()
        M[:, 2] -= (x0, y0)
        acc = acc + cv2.warpAffine(spr, M, (int(x1 - x0), int(y1 - y0)), flags=cv2.INTER_LINEAR)
    acc = acc * (alpha / len(Ms))
    img[y0:y1, x0:x1] = img[y0:y1, x0:x1] * (1 - acc[..., 3:]) + acc[..., :3]


def over(img, x0, y0, x1, y1, fn):
    """fn(x, y) -> (colour, alpha) painted on a piece of the picture."""
    x0, y0, x1, y1 = max(0, int(x0)), max(0, int(y0)), min(W, int(x1)), min(H, int(y1))
    if x1 > x0 and y1 > y0:
        y, x = np.mgrid[y0:y1, x0:x1].astype(F32)
        c, a = fn(x, y)
        img[y0:y1, x0:x1] = img[y0:y1, x0:x1] * (1 - a[..., None]) + F32(c) * a[..., None]


def thread(img, a, b, alpha):
    """A web line, brighter near the word and gone where it leaves it."""
    if alpha <= 0.02:
        return
    (ax, ay), (bx, by) = a, b
    n = math.hypot(bx - ax, by - ay) + 1e-6

    def f(x, y):
        k = np.clip(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / n ** 2, 0, 1)
        d = np.hypot(x - ax - k * (bx - ax), y - ay - k * (by - ay)) + 0.8 * np.sin(k * n / 9)
        return (1, 1, 1), np.clip(3.4 - np.abs(d), 0, 1) * alpha * np.clip(k * 1.6, 0, 1)
    over(img, min(ax, bx) - 8, min(ay, by) - 8, max(ax, bx) + 8, max(ay, by) + 8, f)


def burst(img, cx, cy, r, k, col, seed=1):
    """The star behind a blow: k 0 to 1 is its life."""
    if not 0 <= k < 1:
        return
    q = np.random.default_rng(seed).random(18)
    rr = r * (0.55 + 0.45 * out3(k * 3))

    def f(x, y):
        a, d = (np.arctan2(y - cy, x - cx) / (2 * math.pi) * 18 + 18) % 18, np.hypot((x - cx) * 0.62, y - cy)
        i = a.astype(int) % 18
        tip = (0.45 + 0.55 * np.abs((a % 1) * 2 - 1)) * (0.75 + 0.35 * q[i])
        e = rr * tip - d
        return np.where((e > r * 0.05)[..., None], F32(col), F32((0.05, 0.03, 0.05))), np.clip(e, 0, 1) * (1 - clamp((k - 0.55) / 0.45))
    over(img, cx - r * 1.8, cy - r * 1.15, cx + r * 1.8, cy + r * 1.15, f)


def sparks(img, cx, cy, half, age, col, seed):
    if not 0 <= age < 0.30:
        return
    r = np.random.default_rng(seed)
    for i in range(16):
        s, a = (-1 if i % 2 else 1), r.random() * 1.1 - 0.35
        v, x0, y0 = 500 + 700 * r.random(), cx + half * (0.4 + 0.6 * r.random()) * (-1 if i % 2 else 1), cy + 40
        q = lambda u: (x0 + s * math.cos(a) * v * u, y0 - math.sin(a) * v * u + 900 * u * u)
        p0, p1 = q(max(0, age - 0.035)), q(age)
        cv2.line(img, tuple(int(z) for z in p0), tuple(int(z) for z in p1), tuple(float(z) for z in col), max(1, int(5 * (1 - age / 0.30))), cv2.LINE_AA)


def rings(img, cx, cy, age, col, n=4, r0=60, v=1500, thick=9, flat=0.55):
    """A shout: rings that leave the word."""
    for i in range(n):
        a = age - i * 0.09
        if 0 < a < 0.5:
            r, k = r0 + v * a, 1 - a / 0.5
            over(img, 0, cy - r * flat - 20, W, cy + r * flat + 20, lambda x, y: (col, np.clip(thick * k + 1 - np.abs(np.hypot((x - cx), (y - cy) / flat) - r), 0, 1) * 0.75 * k))


# ---------------------------------------------------------------- how a word comes in, by whose part of the film it is
def swing(a):
    L, th = 250, 0.34 * math.exp(-7.5 * a) * math.cos(17 * a)
    return dict(dx=L * math.sin(th), dy=L * (math.cos(th) - 1) - 130 * (1 - out3(a / 0.10)), rot=-math.degrees(th), sx=0.9 + 0.1 * out3(a / 0.1), sy=1 + 0.16 * math.exp(-14 * a))


def stamp(a):
    k = clamp(a / 0.08)
    s = 1 + 0.95 * (1 - k) ** 2 - (0.09 * math.exp(-22 * (a - 0.08)) if a > 0.08 else 0)
    return dict(sx=s, sy=s, rot=-7 * (1 - k))


def rise(a):
    k = out3(a / 0.15)
    return dict(dy=46 * (1 - k), sy=0.72 + 0.28 * k + 0.10 * math.exp(-10 * a) * math.sin(30 * a), sx=1.18 - 0.18 * k)


def gather(a):
    k = out3(a / 0.14)
    return dict(sx=1.35 - 0.35 * k + 0.05 * math.sin(a * 22) * math.exp(-6 * a), sy=1.35 - 0.35 * k, dy=-6 * math.sin(a * 5))


IN = dict(swing=swing, stamp=stamp, rise=rise, gather=gather)


def poses(fn, a):
    return [fn(max(0.0, a - q / 360)) for q in (range(8) if a < 0.16 else (0, 4, 8) if a < 0.45 else (0,))]


def word(img, text, cx, cy, size, t, t0, t1, on, part, name, act, i):
    """One word at its place in the line. t0, t1: when it is said; on: now; part: (how words come in, their colour now); name: its suit, if it has one."""
    a, (how, accent) = t - t0, part
    mat = name or (accent if on else "white")
    seed, half = sum(map(ord, text)) + i, width(text, size) / 2
    s0 = size * (1.08 if on else 1.0)
    size = int(s0 // 2 * 2)
    m, fresh = mask(text, size), MATS[mat][3] and (on or a < 1.6)
    fn, alpha = IN[how], 1.0

    if act == "unfair":  # the line is a pair of scales and this side is heavier
        fn = lambda q: dict(swing(q), rot=swing(q)["rot"] + 9 * out3((q - 0.10) / 0.18) - 2.5 * math.exp(-8 * max(0, q - 0.28)) * math.sin(26 * max(0, q - 0.28)), piv=(-half, 0))
    elif act == "hit":  # he hits it with a fist
        fn = lambda q: dict(sx=1 + 0.8 * (1 - clamp(q / 0.07)) + 0.10 * math.exp(-12 * q) * math.sin(50 * q), sy=1 + 0.8 * (1 - clamp(q / 0.07)) - 0.16 * math.exp(-12 * q) * math.sin(50 * q), rot=(-1 if i % 2 else 1) * 9 * math.exp(-9 * q))
    elif act == "bounce":  # it runs into something you cannot see
        fn = lambda q: dict(dx=-420 * (1 - clamp(q / 0.10)) - (70 * math.sin(min(math.pi, (q - 0.10) * 13)) if q > 0.10 else 0), sx=1 - (0.26 * math.exp(-16 * (q - 0.10)) if q > 0.10 else 0), lean=0.35 * (1 - clamp(q / 0.12)))
        if 0.08 < a < 0.4:
            k, wx = 1 - (a - 0.08) / 0.32, cx + half + size * 0.18
            over(img, wx - 40, cy - 130, wx + 40, cy + 130, lambda x, y: (GREEN, np.clip(1 - np.abs(x - wx - ((y - cy) / 60) ** 2 * -4) / (5 + 26 * k), 0, 1) * k * np.clip(1.2 - np.abs(y - cy) / 120, 0, 1)))
    elif act == "topple":  # out cold: it goes over on its side
        def fn(q):
            k = clamp((q - 0.08) / 0.17) ** 2
            j = q - 0.25
            return dict(stamp(q), rot=(74 * k if j < 0 else 74 + 9 * math.exp(-9 * j) * math.sin(24 * j)) if q > 0.08 else stamp(q)["rot"], piv=(-half * 0.2, size * 0.34), dy=10 * k)
    elif act == "wakes":  # up, without him
        fn = lambda q: dict(rise(q), dy=150 * (1 - out3(q / 0.22)) - 34 * math.sin(min(math.pi, q * 9)))
    elif act == "wave":  # a noise you can see
        m = wave(m, size, t, 0.10 * (1 if on else 0.3))
        fresh = True
    elif act == "shake":
        fn = lambda q: dict(stamp(q), dx=7 * math.sin(q * 95), dy=6 * math.sin(q * 71 + 1), rot=2.4 * math.sin(q * 83))
    elif act == "punch":  # one punch, into the lens
        fn = lambda q: dict(sx=1 + 2.2 * (1 - clamp(q / 0.10)) ** 2, sy=1 + 2.2 * (1 - clamp(q / 0.10)) ** 2, rot=-10 * math.exp(-8 * q))
    elif act == "calm":  # he has waited for this: nothing hurries
        alpha = clamp(a / 0.12)
        fn = lambda q: dict(dy=-34 * (1 - out3(q / 0.5)), sx=1.02 + 0.10 * q, sy=1.02 + 0.10 * q)
    elif act == "surf":  # in along a wave, leaning into the turn
        def fn(q):
            k = out3(q / 0.26)
            return dict(dx=-760 * (1 - k), dy=-56 * math.sin(k * math.pi * 1.0) * (1 - k * 0.3), rot=-13 * math.sin(k * math.pi) + 2.0 * math.sin(q * 9), lean=-0.30 * (1 - k))
        if a < 0.5:
            for z in range(3):
                thread(img, (cx - half - 420 + 60 * z, cy - 22 + z * 24), (cx - half - 20, cy - 10 + z * 20), 0.7 * (1 - a / 0.5))
    elif act == "giant":  # he eats planets; the line has to make room
        fn = lambda q: dict(sx=0.5 + 0.72 * out3(q / 0.22) + 0.10 * q, sy=0.5 + 0.72 * out3(q / 0.22) + 0.10 * q, dx=2.5 * math.sin(q * 80) * math.exp(-5 * q), dy=5 * math.sin(q * 67) * math.exp(-4 * q))
    elif act == "slam":  # one half each, and they meet
        k = clamp(a / 0.11) ** 1.6
        spr = dress(m, mat, size, t)
        mid = spr.shape[1] // 2
        jolt = 10 * math.exp(-14 * max(0, a - 0.11)) * math.sin(60 * max(0, a - 0.11))
        for sgn, cut in ((-1, (slice(None), slice(mid, None))), (1, (slice(None), slice(0, mid)))):
            one = spr.copy()
            one[cut] = 0
            place(img, one, cx, cy, [dict(dx=sgn * 620 * (1 - clamp((a - q / 90) / 0.11) ** 1.6) + jolt) for q in range(3)])
        sparks(img, cx, cy, 20, a - 0.11, (1.0, 0.95, 0.6), seed)
        return
    elif act in ("float", "blast"):  # letter by letter: no weight; or the machine goes up
        q0, r = a if act == "float" else a - (0.50 if text == "BLEW" else 0.10), np.random.default_rng(seed)  # (both words of BLEW UP go at once)
        for j, ch in enumerate(text):
            lx = cx - half + width(text[:j], size) + width(ch, size) / 2
            u = r.random(3) * 2 - 1
            if act == "float":
                g = max(0.0, q0 - 0.12)
                p = [dict(gather(a), dx=(lx - cx) * 0.42 * g + u[0] * 14 * g, dy=-95 * g * u[1] + 9 * math.sin(t * 5 + j), rot=u[2] * 40 * g)]
            elif q0 <= 0:
                p = poses(stamp, a)
            else:
                vx = (-1 if lx < W / 2 else 1) * (900 + 900 * abs(u[0]))  # (out to the sides and down at us: never up over his face)
                p = [dict(dx=vx * z, dy=(350 + 500 * abs(u[1])) * z + 2400 * z * z, rot=u[2] * 900 * z, sx=1 + 1.6 * z, sy=1 + 1.6 * z) for z in (q0, max(0, q0 - 1 / 90), max(0, q0 - 1 / 45))]
            place(img, still(ch, mat, size) if not fresh else dress(mask(ch, size), mat, size, t), lx, cy, p)
        return

    if how == "swing" and act not in ("bounce", "hit", "punch") and a < 0.55:  # the thread it hangs on
        p = fn(a)
        r = math.radians(p["rot"])
        thread(img, (cx + p.get("dx", 0) * 0.1, cy - 290), (cx + p.get("dx", 0) + size * 0.36 * math.sin(r), cy + p["dy"] - size * 0.36), 0.95 * (1 - clamp((a - 0.30) / 0.25)))
    if mat == "goo":
        m = drips(m, size, a, seed) if act != "wave" else m
    if how == "rise" and a < 0.10 and act not in ("wave",):
        m, fresh = melt(m, size, 0.6 - 0.6 * out3(a / 0.10)), True
    place(img, dress(m, mat, size, t) if fresh or m is not mask(text, size) else still(text, mat, size), cx, cy, poses(fn, a), alpha)
    if how == "stamp" and act not in ("calm", "surf", "giant") and (name or act):
        sparks(img, cx, cy, half, a - 0.07, (0.75, 1.0, 0.70), seed)
    if how == "gather" and a < 0.30:
        r = np.random.default_rng(seed)
        for _ in range(14):
            u, z = r.random(2) * 2 - 1, out3(a / 0.26)
            x, y = cx + u[0] * (half + 180 * (1 - z)), cy + u[1] * (50 + 190 * (1 - z))
            q = 15 * (1 - a / 0.30) + 3
            over(img, x - q, y - q, x + q, y + q, lambda X, Y: ((1, 1, 1), np.clip(1.3 - (np.sqrt(np.abs(X - x)) + np.sqrt(np.abs(Y - y))) ** 2 / q, 0, 1)))


def bubble(img, x0, x1, cy, a, size):
    """FORCE FIELD, inside one."""
    k = out3(a / 0.16)
    cx, rx, ry = (x0 + x1) / 2, ((x1 - x0) / 2 + size * 0.62) * k, size * 1.02 * k
    if rx < 8:
        return

    def f(x, y):
        d = np.hypot((x - cx) / rx, (y - cy) / ry)
        hx = (x - cx) / 44
        hy = (y - cy) / 50 + 0.5 * (np.floor(hx) % 2)
        net = np.maximum(np.abs(hx % 1 - 0.5), np.abs(hy % 1 - 0.5)) > 0.45
        e = np.clip(1 - np.abs(d - 0.97) * 20, 0, 1)
        return mix((0.10, 0.62, 0.22), (0.75, 1.0, 0.72), e), np.where(d < 1, np.clip(0.30 + 0.28 * net + 0.9 * e + 0.25 * d ** 4, 0, 0.95), 0)
    over(img, cx - rx - 4, cy - ry - 4, cx + rx + 4, cy + ry + 4, f)


def shout(img, text, cx, cy, size, t, a, mat):
    """Letters that fill the picture from side to side, each of them shaken by its own noise."""
    rings(img, cx, cy, a, GREEN)
    k = clamp(a / 0.10)
    s = 1 + 0.9 * (1 - k) ** 2 - 0.07 * math.exp(-18 * max(0, a - 0.1)) + 0.05 * a
    x, amp = cx - width(text, size) / 2 * 1.04, 1.0 * math.exp(-2.2 * a)
    for j, ch in enumerate(text):
        w = width(ch, size) * 1.04
        p = [dict(dx=(x + w / 2 - cx) * (s - 1) + 9 * amp * math.sin(q * 97 + j * 2), dy=13 * amp * math.sin(q * 88 + j * 1.7), rot=3.2 * amp * math.sin(q * 79 + j), sx=s, sy=s) for q in (a, a - 1 / 90)]
        place(img, dress(mask(ch, size), mat, size, t), x + w / 2, cy, p)
        x += w


def regroup(chunks, film):
    """The film's own division of a line into the words that are seen together (field=(3, 2, 1, 2)): FORCE FIELD belongs together."""
    out = []
    for c in chunks:
        k = film["chunks"].get(c[0]["key"][0])
        if not k:
            out.append(c)
        elif c[0]["key"][1] == 0:
            ws = [w for d in chunks if d[0]["key"][0] == c[0]["key"][0] for w in d]
            assert sum(k) == len(ws), (c[0]["key"], len(ws), k)
            for n in k:
                out.append(ws[:n])
                ws = ws[n:]
    return out


GAP = 0.46  # (a word grows while it is said: at 0.30 GALACTUS lay on the R of FOR)


def line(img, words, y, t, base, film):
    """The words that are on the picture now: [dict(w, t, end, key)]. Before the first is said they are not there; the first is there at once."""
    look = lambda w: film["names"].get(w["w"].strip('".,?!').replace("'s", "").lower())
    text = [w["w"].upper().strip('"') for w in words]
    part = next((p for ids, p in film["parts"] if words[0]["key"][0] in ids), ("swing", "gold"))
    full = lambda s: sum(width(w, s) for w in text) + GAP * s * (len(text) - 1)
    base = film.get("size", {}).get(words[0]["key"], base)
    while full(base) > W - 150:
        base -= 4
    x, cy, jolt = (W - full(base)) / 2, y, 0.0
    at = []
    for w, tx in zip(words, text):
        at.append(x + width(tx, base) / 2)
        x += width(tx, base) + GAP * base
    acts = [film["acts"].get(w["key"]) for w in words]
    if "field" in acts and t >= words[acts.index("field")]["t"]:
        bubble(img, at[0] - width(text[0], base) / 2, at[-1] + width(text[-1], base) / 2, cy, t - words[acts.index("field")]["t"], base)
    said = [w for w in words if t >= w["t"]]
    for i, w in enumerate(words):  # (under all the words: the star behind UP lay over BEAT)
        if acts[i] in ("hit", "punch"):
            burst(img, at[i], cy, base * (1.25 if acts[i] == "hit" else 1.6), (t - w["t"]) / 0.26, (1.0, 0.86, 0.22), i + 3)
    if said and part[0] == "stamp" and said[-1] is not words[0]:
        a = t - said[-1]["t"] - 0.07
        jolt = 13 * math.exp(-13 * a) * math.cos(38 * a) if a > 0 else 0.0  # (what is there already jumps when the next word lands)
    order = sorted(range(len(words)), key=lambda i: words[i]["t"] <= t < words[i]["end"])  # (the word that is said now lies on top)
    for i in order:
        w = words[i]
        if t < w["t"] - 1e-6:
            continue
        on = t < w["end"]
        if acts[i] == "shout":
            shout(img, text[i], W / 2, film.get("shout_y", 0.73) * H, int(130 * 900 / width(text[i], 130)), t, t - w["t"], "steel")
            continue
        word(img, text[i], at[i], cy + (jolt if w is not said[-1] else 0), base, t, w["t"], w["end"], on, part, look(w), acts[i], i)


def title(img, text, y, size, t, a):
    """The words of the first picture and the counter of the steps: names in their suits, [name:suit] forces one."""
    words = [(w.split("|") + [None])[:2] for w in text.split()]
    full = sum(width(w, size) for w, _ in words) + 0.30 * size * (len(words) - 1)
    x = (W - full) / 2
    for i, (w, m) in enumerate(words):
        n = width(w, size)
        q = a - 0.06 * i
        if a < 0 or q >= 0:  # (a below 0: there from the first frame, it is the thumbnail)
            m = m or "white"
            place(img, dress(mask(w, size), m, size, t) if MATS[m][3] else still(w, m, size), x + n / 2, y, [{}] if a < 0 else poses(stamp, q))
        x += n + 0.30 * size


# ---------------------------------------------------------------- which word does what, film by film
FILMS = dict(
    spidervsdoom=dict(
        titles={"WHICH SPIDER-MAN BEATS DOOM?": "WHICH SPIDER-MAN|web BEATS DOOM?|steel", "SPIDER-MAN 1 / 3": "SPIDER-MAN|web 1|gold / 3", "SPIDER-MAN 2 / 3": "SPIDER-MAN|goo 2|lilac / 3", "SPIDER-MAN 3 / 3": "SPIDER-MAN|stars 3|cyan / 3"},
        names={"spider-man": "web", "spidey": "web", "doctor": "steel", "doom": "steel", "black": "goo", "suit": "goo", "cosmic": "stars", "hulk": "hulk", "silver": "chrome", "surfer": "chrome", "galactus": "galactus",
               "wins": "split", "finally": "steel"},
        size={("hook", 3): 200, ("stolen", 11): 190, ("end", 2): 210, ("cosmic", 3): 170, ("hulk", 7): 140, ("blew", 3): 150},
        linger={("blew", 3): 0.40},
        chunks=dict(field=(3, 2, 1, 2), black=(3, 2, 2), ko=(2, 2, 3, 2, 2), loud=(3, 1, 2), yell=(3, 2, 2, 1), cosmic=(3, 1), hulk=(2, 3, 2, 2), stolen=(2, 3, 2, 2, 2, 1), blew=(3, 2, 3), end=(2, 1, 3, 1)),
        parts=[(("hook", "unfair", "regular", "field"), ("swing", "gold")), (("black", "ko", "loud"), ("rise", "lilac")), (("yell",), ("stamp", "green")), (("cosmic", "hulk"), ("gather", "cyan")),
               (("finally", "stolen", "except", "blew"), ("stamp", "green")), (("end",), ("swing", "gold"))],
        acts={("unfair", 1): "unfair", ("regular", 2): "hit", ("regular", 3): "hit", ("field", 4): "bounce", ("field", 6): "field", ("ko", 3): "topple", ("ko", 8): "wakes", ("loud", 4): "wave", ("loud", 5): "wave",
              ("yell", 3): "shake", ("yell", 7): "shout", ("hulk", 3): "punch", ("hulk", 8): "float", ("finally", 3): "calm", ("stolen", 7): "surf", ("stolen", 8): "surf", ("stolen", 11): "giant", ("blew", 3): "blast", ("blew", 4): "blast",
              ("end", 2): "slam"}))


if __name__ == "__main__":
    import sys
    o = np.full((H, W, 3), 0.42, F32)
    for i, m in enumerate(MATS):
        place(o, dress(mask("DOOM 8!", 120), m, 120, 0.7), W * (0.27 if i % 2 == 0 else 0.73), 110 + 190 * (i // 2), [{}])
    assert o.min() > -0.01 and o.max() < 1.5
    Image.fromarray((np.clip(o, 0, 1) * 255).astype(np.uint8)).save(sys.argv[1], quality=90)
