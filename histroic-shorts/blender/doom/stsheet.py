# The check stills of a take on one sheet:   python blender/doom/stsheet.py <folder of f####.png> [columns 7]
import glob, os, sys
from PIL import Image, ImageDraw
d, n = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 7
fs = sorted(glob.glob(os.path.join(d, "f*.png")))
W = Image.new("RGB", (216 * min(n, len(fs)), 384 * -(-len(fs) // n)))
for i, f in enumerate(fs):
    im = Image.open(f).convert("RGB").resize((216, 384))
    ImageDraw.Draw(im).text((6, 4), os.path.basename(f)[1:5], fill=(255, 255, 0))
    W.paste(im, ((i % n) * 216, (i // n) * 384))
W.save(os.path.join(d, "sheet.jpg"), quality=88)
print("SHEET", len(fs))
