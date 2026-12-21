# The film's grade (scripts/hal_comp.py: glow, contrast, cool shadows, darker corners) on look pictures, and one sheet of them:
#   python blender/doom/graded.py <folder with doom-*.png>
import glob, os, sys
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "scripts"))
from hal_comp import grade
d = sys.argv[1]
ims = []
for p in sorted(glob.glob(os.path.join(d, "doom-*.png"))):
    g = grade(Image.open(p).convert("RGB"))
    g.save(p[:-4] + "-graded.jpg", quality=93)
    ims.append(g.resize((480, 853)))
S = Image.new("RGB", (480 * len(ims), 853))
for i, im in enumerate(ims):
    S.paste(im, (i * 480, 0))
S.save(os.path.join(d, "sheet.jpg"), quality=88)
