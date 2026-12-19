"""A numbered, graded sheet of check frames: python scripts/pompeii_sheet.py <out.jpg> <cols> <dir> [first] [last]"""
import glob, os, sys
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hal_comp import grade
out, cols, d = sys.argv[1], int(sys.argv[2]), sys.argv[3]
a, b = (int(sys.argv[4]), int(sys.argv[5])) if len(sys.argv) > 5 else (0, 9999)
fs = [p for p in sorted(glob.glob(d + "/*.png")) if a <= int(os.path.basename(p)[:4]) <= b]
ims = [grade(Image.open(p).convert("RGB")) for p in fs]
w, h = ims[0].size
S = Image.new("RGB", (w * cols, h * ((len(ims) + cols - 1) // cols)))
for i, (im, p) in enumerate(zip(ims, fs)):
    ImageDraw.Draw(im).text((5, 5), os.path.basename(p)[:4], fill=(255, 255, 0), stroke_width=2, stroke_fill=(0, 0, 0))
    S.paste(im, ((i % cols) * w, (i // cols) * h))
S.save(out, quality=88)
print(out, S.size)
