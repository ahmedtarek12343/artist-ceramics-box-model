"""A quick look at a card take of the Spider-Man Short: every n-th frame, small, on one sheet.
   python scripts/take_sheet.py <take> <first> <last> [step 6] [crop: x0,y0,x1,y1 in card units, default -4.4,0,4.4,5] [scale 0.3] [part]"""
import glob, json, os, subprocess, sys
from PIL import Image, ImageDraw

take, a, b = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
step = int(sys.argv[4]) if len(sys.argv) > 4 else 6
box = [float(v) for v in sys.argv[5].split(",")] if len(sys.argv) > 5 else [-4.4, -0.2, 4.4, 5]
L = json.load(open("src/data/spidertake.layout.json"))
d = f"out/spider/look/{take}"
for f in glob.glob(d + "/*.jpeg"):
    os.remove(f)
S = float(sys.argv[6]) if len(sys.argv) > 6 else 0.3
PART = f',\\"part\\":\\"{sys.argv[7]}\\"' if len(sys.argv) > 7 else ""
subprocess.run(f'npx remotion render src/index.ts SpiderTake {d} --sequence --frames=0-{(b - a) // step} --image-format=jpeg --scale={S} --concurrency=4 --props="{{\\"take\\":\\"{take}\\",\\"f0\\":{a},\\"step\\":{step}{PART}}}"', shell=True, check=True, capture_output=True)
fs = sorted(glob.glob(d + "/*.jpeg"))
ppu = L["h"] * S / L["span"]
gy = (L["centerY"] + L["span"] / 2) * ppu
crop = (int(L["w"] * S / 2 + box[0] * ppu), int(gy - box[3] * ppu), int(L["w"] * S / 2 + box[2] * ppu), int(gy - box[1] * ppu))
pick = fs
w, h = crop[2] - crop[0], crop[3] - crop[1]
cols = max(1, min(len(pick), 1900 // w))
rows = -(-len(pick) // cols)
sheet = Image.new("RGB", (cols * w, rows * h))
for i, f in enumerate(pick):
    im = Image.open(f).crop(crop)
    ImageDraw.Draw(im).text((4, 2), str(a + i * step), fill=(255, 255, 0))
    sheet.paste(im, (i % cols * w, i // cols * h))
sheet.save(f"out/spider/look/{take}-{a}{sys.argv[7] if len(sys.argv) > 7 else ''}.jpg", quality=85)
print(sheet.size, len(pick))
