"""The first picture of an idea, before any script: two of our heroes (src/scenes/NextLook.tsx) over a set we have already rendered.

    python scripts/next_look.py <props.json> <background.png> <out.png> [--bundle DIR] [--crop X Y W] [--tilt DEG] [--hit X Y] [--light R G B] [--soft PX] [--rush K]

props.json: the props of NextLook (men, span, spot). The background is any still of ours: a 9:16 piece of it (--crop: left, top, width), turned
(--tilt), out of focus. --hit: where the blow lands in the picture (0..1): streaks and grit fly from there. Everything is drawn on the processor
(swangle), so it can run while a film renders."""
import argparse, json, os, subprocess, tempfile
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H = 1080, 1920
def passes(props, bundle, d):
    out = []
    for i in range(len(props["men"])):
        for p in ("color", "matte"):
            f = f"{d}/{i}-{p}"
            json.dump({**props, "only": i, "pass": p}, open(f + ".json", "w"))
            r = subprocess.run(f'npx remotion still "{bundle}" NextLook "{f}.png" --props="{f}.json" --gl=swangle --log=error', shell=True, capture_output=True, text=True)
            assert os.path.exists(f + ".png"), r.stderr[-800:]
        out.append((np.asarray(Image.open(f"{d}/{i}-color.png").convert("RGB"), np.float32) / 255, np.asarray(Image.open(f"{d}/{i}-matte.png").convert("L"), np.float32) / 255))
    return out
blur = lambda a, r: np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), np.float32) / 255
def shifted(m, dx, dy): return np.roll(np.roll(m, dx, 1), dy, 0)

def picture(men, bg, hit, sun=(1.0, 0.72, 0.42), sky=(0.55, 0.62, 1.0), seed=4, fan=(-0.25, 2.1), light=None):
    im = bg.copy(); yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    for c, m in reversed(men):  # the first one is in front
        m = np.clip((m - 0.08) / 0.84, 0, 1)
        im *= 1 - 0.45 * blur(shifted(m, 0, 26), 34)[..., None]                    # he darkens the air behind him
        warm = np.clip(m - blur(shifted(m, -4, 5), 1.2), 0, 1)                     # the low sun behind them: a thin line on its side, no thicker, or he looks like a sticker
        cool = np.clip(m - blur(shifted(m, 14, -9), 9), 0, 1)
        shade = 0.72 + 0.42 * np.clip((xx / W + (H - yy) / H) / 2, 0, 1)           # and falls off across the body
        lit = c * shade[..., None] * np.array([1.04, 0.99, 0.96])
        lit = lit + warm[..., None] * np.array(sun) * 0.85 + cool[..., None] * np.array(sky) * 0.16
        im = im * (1 - m[..., None]) + np.clip(lit, 0, 1) * m[..., None]
    if hit and light:  # a blow that shines (kryptonite): its colour falls on both men, more the nearer they are
        hx, hy = hit[0] * W, hit[1] * H; near = np.exp(-(((xx - hx) ** 2 + (yy - hy) ** 2) / (2 * 230.0 ** 2)))[..., None] * np.array(light)
        im = im * (1 + 0.14 * near) + 0.09 * near
    if hit:
        r = np.random.default_rng(seed); hx, hy = hit[0] * W, hit[1] * H; lay = Image.new("L", (W, H)); d = ImageDraw.Draw(lay)
        for _ in range(46):  # grit and light thrown off the blow: short, along their own way out
            a = r.uniform(*fan); q = 84 + r.exponential(150); n = r.uniform(18, 90); w = int(r.integers(3, 9))
            d.line([(hx + np.cos(a) * q, hy + np.sin(a) * q), (hx + np.cos(a) * (q + n), hy + np.sin(a) * (q + n))], fill=int(r.integers(150, 255)), width=w)
        s = np.asarray(lay, np.float32) / 255; core = np.exp(-(((xx - hx) ** 2 + (yy - hy) ** 2) / (2 * 62.0 ** 2)))
        cols = [0.55 + 0.45 * np.array(light), light, light] if light else [(1.0, 0.93, 0.74), (1.0, 0.55, 0.22), (1.0, 0.80, 0.50)]
        for g, col in zip((blur(s, 1.4), blur(s, 16) * 1.3, core * (0.55 if light else 0.3)), cols):
            im = 1 - (1 - np.clip(im, 0, 1)) * (1 - np.clip(g[..., None] * np.array(col), 0, 1))
    v = 1 - 0.42 * np.clip((((xx / W - 0.5) / 0.72) ** 2 + ((yy / H - 0.42) / 0.78) ** 2) - 0.25, 0, 1)
    im = np.clip(im * v[..., None], 0, 1); g = im.mean(-1, keepdims=True); im = np.clip(g + (im - g) * 1.08, 0, 1)
    return Image.fromarray((np.clip(im * 1.06 - 0.02, 0, 1) * 255).astype(np.uint8))

def ground(path, crop, tilt, soft=4, hit=(0.5, 0.45), rush=0.22):
    b = Image.open(path).convert("RGB"); x, y, w = crop or (0, 0, b.width); h = round(w * H / W); k = 1.45  # room to turn in
    p = b.crop((x, y, x + w, min(b.height, y + h))).resize((round(W * k), round(H * k)), Image.LANCZOS).rotate(tilt, Image.BICUBIC, expand=False)
    p = p.crop(((p.width - W) // 2, (p.height - H) // 2, (p.width - W) // 2 + W, (p.height - H) // 2 + H)).filter(ImageFilter.GaussianBlur(soft))
    b = np.asarray(p, np.float32) / 255; n = 24; acc = np.zeros_like(b); cx, cy = hit[0] * W, hit[1] * H
    for i in range(n):  # the place rushes away from the blow, so the still already moves
        z = 1 + rush * i / n; acc += np.asarray(p.transform((W, H), Image.AFFINE, (1 / z, 0, cx - cx / z, 0, 1 / z, cy - cy / z), Image.BILINEAR), np.float32) / 255
    b = acc / n; g = b.mean(-1, keepdims=True); b = g + (b - g) * 1.15; b = 0.52 + (b - 0.5) * 1.3
    t = np.linspace(0, 1, H, dtype=np.float32)[:, None, None]
    return np.clip(b * (np.array([0.60, 0.84, 1.20]) * (1 - t) + np.array([1.16, 0.96, 0.84]) * t), 0, 1)

if __name__ == "__main__":
    a = argparse.ArgumentParser(); a.add_argument("props"); a.add_argument("bg"); a.add_argument("out"); a.add_argument("--bundle", default="src/index.ts")
    a.add_argument("--crop", type=int, nargs=3); a.add_argument("--tilt", type=float, default=0); a.add_argument("--hit", type=float, nargs=2); a.add_argument("--soft", type=float, default=4); a.add_argument("--rush", type=float, default=0.22); a.add_argument("--light", type=float, nargs=3, help="colour (0..1) of a blow that shines"); a.add_argument("--keep", help="folder the drawn passes stay in")
    a = a.parse_args(); d = a.keep or tempfile.mkdtemp(); os.makedirs(d, exist_ok=True); props = json.load(open(a.props))
    have = all(os.path.exists(f"{d}/{i}-{p}.png") for i in range(len(props["men"])) for p in ("color", "matte"))
    men = [(np.asarray(Image.open(f"{d}/{i}-color.png").convert("RGB"), np.float32) / 255, np.asarray(Image.open(f"{d}/{i}-matte.png").convert("L"), np.float32) / 255) for i in range(len(props["men"]))] if have else passes(props, a.bundle, d)
    picture(men, ground(a.bg, a.crop, a.tilt, a.soft, a.hit or (0.5, 0.45), a.rush), a.hit, light=a.light).save(a.out); print(a.out)
