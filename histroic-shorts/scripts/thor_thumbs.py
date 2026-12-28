"""The thumbnails of Thor vs the Sentry, from sharp stills of the set (cameras: THUMBS in blender/bridge/bshots.py):
  THUMBS=1 SHOTS=bshots python scripts/spider_cut_takes.py --still --w 1080
  THUMBS=1 SHOTS=bshots blender.exe -b --factory-startup -P blender/spider/cut.py -- bridge out/thorsentry/thumb 100 64 --still
  SHOTS=bshots python scripts/thor_thumbs.py      graded like the film, brighter and a little richer; out/thorsentry/thumb/thor-thumb-*.png, -upload.jpg, a sheet"""
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter
import spider_cut_comp as C

T = "out/thorsentry/thumb/"
WANT = [("A-under-the-hammer", "tB-2"), ("B-first-frame", "tA-2"), ("C-face", "tC-2")]
done = []
for name, still in WANT:
    im = C.grade(Image.open(f"{T}st/{still}.png").convert("RGB"), 6)  # (frame 6: the hook's grade)
    a = np.asarray(im, np.float32) / 255
    a = np.clip(a * 1.16, 0, 1) ** 0.94  # (it is seen small, between bright ones)
    im = ImageEnhance.Color(Image.fromarray((a * 255).astype(np.uint8))).enhance(1.10).filter(ImageFilter.UnsharpMask(1.6, 45, 2))
    im.save(f"{T}thor-thumb-{name}.png")
    im.save(f"{T}thor-thumb-{name}-upload.jpg", quality=93)  # (YouTube takes 2 MB at most)
    done.append(im)
S = Image.new("RGB", (len(done) * 550 + 160, 960), "#111111")
for i, o in enumerate(done):
    S.paste(o.resize((540, 960), Image.LANCZOS), (i * 550, 0))
    S.paste(o.resize((135, 240), Image.LANCZOS), (len(done) * 550 + 12, 20 + i * 260))  # (as small as it is on a phone)
S.save(T + "thor-thumbs-sheet.jpg", quality=92)
