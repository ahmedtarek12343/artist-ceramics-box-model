"""The thumbnails of the Spider-Man variants Short, from sharp stills of the set:
  THUMBS=1 python scripts/spider_cut_takes.py --still --w 1080
  THUMBS=1 blender.exe -b --factory-startup -P blender/spider/cut.py -- roof out/spider/thumb 100 64 --still
  python scripts/spider_thumbs.py            graded like the film, a little brighter; out/spider/thumb/spider-thumb-*.png and a sheet"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import spider_cut_comp as C

T = "out/spider/thumb/"
#        name      still   crop (left, top, width; 9:16)   how dark the top of the picture goes (a lamp's glare sat behind his face)
WANT = [("A-dust", "tA-2", (0, 150, 995), 0.45), ("B-mask", "tB-1", (0, 385, 860), 0.0), ("C-three", "tD-1", (20, 178, 980), 0.35)]
# specks painted over with the colour beside them: a drop of sweat half under his hair, a square of dust on Noir's coat (still px)
SPECKS = {"tA-2": [([(419, 479), (436, 472), (449, 472), (449, 485), (437, 492), (423, 484)], (437, 495))], "tD-1": [([(317, 1668), (341, 1668), (341, 1692), (317, 1692)], (329, 1664))]}
done = []
for name, still, crop, top in WANT:
    if not os.path.exists(f"{T}st/{still}.png"):
        continue
    im = Image.open(f"{T}st/{still}.png").convert("RGB")
    for poly, beside in SPECKS.get(still, []):
        ImageDraw.Draw(im).polygon(poly, fill=im.getpixel(beside))
    if crop:
        x, y, w = crop
        im = im.crop((x, y, x + w, y + w * 16 // 9)).resize((1080, 1920), Image.LANCZOS)
    a = np.asarray(im, np.float32)
    lum = a.mean(2, keepdims=True) / 255
    a = a * (1 - top * np.clip(1 - np.linspace(0, 1, 1920)[:, None, None] / 0.45, 0, 1) * np.clip(lum * 1.6, 0, 1))
    a = np.asarray(C.grade(Image.fromarray(a.astype(np.uint8)), 60), np.float32) * 1.06  # (frame 60: a roof frame's grade)
    o = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).filter(ImageFilter.UnsharpMask(1.6, 45, 2))
    o.save(f"{T}spider-thumb-{name}.png")
    done.append(o)
S = Image.new("RGB", (len(done) * 550 + 160, 960), "#111111")
for i, o in enumerate(done):
    S.paste(o.resize((540, 960), Image.LANCZOS), (i * 550, 0))
    S.paste(o.resize((135, 240), Image.LANCZOS), (len(done) * 550 + 12, 20 + i * 260))  # (as small as it is on a phone)
S.save(T + "spider-thumbs-sheet.jpg", quality=92)
