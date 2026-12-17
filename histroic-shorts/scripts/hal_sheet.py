# A contact sheet of stills: python scripts/hal_sheet.py <stills dir> <out.jpg> [columns]
import sys, glob, os
from PIL import Image, ImageDraw
d, out, cols = sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 6
fs = sorted(glob.glob(os.path.join(d, "*.png")))
im = [Image.open(f).convert("RGB") for f in fs]
w, h = im[0].size
rows = -(-len(im) // cols)
sheet = Image.new("RGB", (cols * w, rows * h), "#202020")
for i, (f, m) in enumerate(zip(fs, im)):
    sheet.paste(m, ((i % cols) * w, (i // cols) * h))
    ImageDraw.Draw(sheet).text(((i % cols) * w + 6, (i // cols) * h + 4), os.path.basename(f)[:-4], fill="#FFE040")
sheet.save(out, quality=88)
print(out, sheet.size)
