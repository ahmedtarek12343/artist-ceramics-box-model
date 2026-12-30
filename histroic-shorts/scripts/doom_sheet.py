"""Pictures side by side: python scripts/doom_sheet.py <out.jpg> <columns> <height of a cell> <picture ...>  (a folder with st/ or fr/: "root:h1,h2" takes st/h1-1..3)"""
import os, sys
from PIL import Image, ImageDraw
out, cols, h = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
P = []
for a in sys.argv[4:]:
    if ":" in a[2:]:
        r, n = a.rsplit(":", 1)
        P += [f"{r}/st/{q}-{i}.png" for q in n.split(",") for i in (1, 2, 3)] if not n[0].isdigit() else [f"{r}/fr/{int(q):04d}.png" for q in n.split(",")]
    else:
        P.append(a)
P = [p for p in P if os.path.exists(p)]
I = [Image.open(p).convert("RGB") for p in P]
w = round(I[0].width * h / I[0].height)
S = Image.new("RGB", (cols * (w + 4), -(-len(I) // cols) * (h + 4)))
for i, (p, im) in enumerate(zip(P, I)):
    im = im.resize((w, h), Image.LANCZOS)
    ImageDraw.Draw(im).text((4, 3), os.path.basename(p)[:-4], fill=(255, 255, 0))
    S.paste(im, (i % cols * (w + 4), i // cols * (h + 4)))
S.save(out, quality=88)
print(S.size, len(I))
