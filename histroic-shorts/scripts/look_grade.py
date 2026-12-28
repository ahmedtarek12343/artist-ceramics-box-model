"""The film's own grade (scripts/spider_cut_comp.py) on one look still:  python scripts/look_grade.py <in.png> <out.jpg> [tone, default out] [how much vignette, 0 to 1]"""
import sys
from PIL import Image
a = sys.argv[1:]
sys.argv = sys.argv[:1]
sys.path.insert(0, "scripts")
import spider_cut_comp as C
C.SET[0], C.LIFT[0] = (a[2] if len(a) > 2 else "out"), 0
im = Image.open(a[0]).convert("RGB")
if len(a) > 3:  # (how much of the film's vignette: bright day takes a third of it)
    C.grade(im, 0)
    C._V[im.size] = 1 - (1 - C._V[im.size]) * float(a[3])
C.grade(im, 0).save(a[1], quality=94)
