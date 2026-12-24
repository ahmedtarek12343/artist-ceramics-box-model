"""Check stills of a film sequence on one sheet:  python scripts/st_sheet.py <folder of ####.png> <out.jpg> [columns 4] [height 640]"""
import glob, os, sys
from PIL import Image, ImageDraw
fs = sorted(glob.glob(os.path.join(sys.argv[1], "*.png")))
cols, h = int(sys.argv[3]) if len(sys.argv) > 3 else 4, int(sys.argv[4]) if len(sys.argv) > 4 else 640
ims = [Image.open(f).convert("RGB") for f in fs]
w = ims[0].width * h // ims[0].height
S = Image.new("RGB", (cols * w, -(-len(ims) // cols) * h))
for i, (f, im) in enumerate(zip(fs, ims)):
    im = im.resize((w, h))
    ImageDraw.Draw(im).text((6, 6), os.path.basename(f)[:-4], fill=(255, 255, 0))
    S.paste(im, (i % cols * w, i // cols * h))
S.save(sys.argv[2], quality=88)
