import glob, sys, numpy as np
from PIL import Image
print(",".join(f[-8:-4].lstrip("0") for f in sorted(glob.glob(sys.argv[1] + "/*.png")) if np.asarray(Image.open(f).convert("L").resize((54, 96))).mean() < 8))
