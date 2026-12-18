"""A sheet of stills with the film's grade on them: python scripts/hal_graded.py <out.jpg> <cols> <png>..."""
import sys
from PIL import Image
sys.path.insert(0, __import__("os").path.dirname(__file__))
from hal_comp import grade
out, cols, files = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
ims = [grade(Image.open(p).convert("RGB")) for p in files]
w, h = ims[0].size
S = Image.new("RGB", (w * cols, h * ((len(ims) + cols - 1) // cols)))
for i, im in enumerate(ims):
    S.paste(im, ((i % cols) * w, (i // cols) * h))
S.save(out, quality=90)
print(out, S.size)
