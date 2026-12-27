"""Lay the Sentry's sheet out from the image sequence of the SentrySheet composition.
   python scripts/sheet.py <frames dir> <out.png>      (the shot list is read from src/scenes/SentrySheet.tsx)"""
import re, sys
from PIL import Image, ImageDraw, ImageFont

src, out = sys.argv[1], sys.argv[2]
NAME = sys.argv[3] if len(sys.argv) > 3 else None  # another character: his name for the titles (a masked one: the lenses act)
BEFORE = NAME and "--before" in sys.argv  # a redrawn hero: his first drawing is his own old card
ids = re.findall(r'id: "([\w-]+)"', open("src/scenes/SentrySheet.tsx", encoding="utf-8").read()) + re.findall(r'hand\("([\w-]+)"', open("src/scenes/SentrySheet.tsx", encoding="utf-8").read())
order = re.findall(r'(?:id: "|hand\(")([\w-]+)"', open("src/scenes/SentrySheet.tsx", encoding="utf-8").read())
im = {k: Image.open(f"{src}/element-{i:0{len(str(len(order) - 1))}d}.png").convert("RGB") for i, k in enumerate(order)} if len(order) > 10 else {}
BG = (233, 238, 246)
font = lambda s: ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", s)
W, H = 4630, 2400
X2 = 2330  # where the faces start: left of it the body, hands and feet
S = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(S)

def put(k, box, crop=(0, 0, 1, 1), label=None):
    """paste drawing k, cropped to a fraction of its frame, fitted into box (x, y, w, h); the label goes under it"""
    a = im[k]; w, h = a.size
    a = a.crop((int(crop[0] * w), int(crop[1] * h), int(crop[2] * w), int(crop[3] * h)))
    x, y, bw, bh = box
    k2 = min(bw / a.width, bh / a.height)
    a = a.resize((int(a.width * k2), int(a.height * k2)), Image.LANCZOS)
    S.paste(a, (x + (bw - a.width) // 2, y + (bh - a.height) // 2))
    if label:
        d.text((x + bw // 2, y + bh + 6), label, font=font(30), fill=(40, 44, 70), anchor="ma")

def title(t, x, y):
    d.text((x, y), t, font=font(40), fill=(40, 44, 70))
    d.line((x, y + 52, x + int(d.textlength(t, font=font(40))), y + 52), fill=(40, 44, 70), width=3)

def row(keys, labels, x, y, bw, bh, crop, gap=10):
    for i, k in enumerate(keys):
        put(k, (x + i * (bw + gap), y, bw, bh), crop, labels[i])

title(f"{NAME.upper()}: BEFORE AND NOW" if BEFORE else f"{NAME.upper()}: BESIDE OUR CLASSIC SPIDER-MAN" if NAME else "THE SENTRY: BEFORE AND NOW", 60, 40)
bx = 30
for k, lab, cr in (("body-old", "before" if BEFORE else "our classic Spider-Man" if NAME else "before (the Sentry Short)", (0.29, 0.1, 0.71, 0.98)), ("body-front", "front" if NAME else "now: front", (0.29, 0.1, 0.71, 0.98)), ("body-quarter", "three-quarter" if NAME else "now: three-quarter", (0.27, 0.1, 0.69, 0.98)), ("body-action", "three-quarter, acting, in wind", (0.18, 0.1, 0.8, 0.98))):
    bw = int((cr[2] - cr[0]) * 1200 * 0.98)
    put(k, (bx, 120, bw, 1040), cr, lab)
    bx += bw + 14
title("HANDS", 60, 1260)
row(("hand-open", "hand-relaxed", "hand-point", "hand-grip", "hand-fist"), ("open", "relaxed", "point", "grip", "fist"), 30, 1340, 420, 420, (0.1, 0.05, 0.9, 0.95), 16)
title("FEET: WHERE THEY POINT", 60, 1850)
row(("feet-front", "feet-out", "feet-quarter", "feet-step"), ("at the viewer", "turned out", "three-quarter", "a step"), 30, 1930, 530, 400, (0.0, 0.25, 1.0, 1.0), 16)
HC = (0.12, 0.04, 0.88, 0.9)
title("THE SIX EXPRESSIONS", X2 + 20, 40)
row(("neutral", "happy", "angry", "scared", "sad", "suspicious"), ("neutral", "happy", "angry", "scared", "sad", "suspicious"), X2, 120, 370, 410, HC)
title("MORE" if NAME else "MORE: MOUTHS, NOSE, BROWS", X2 + 20, 600)
row(("smirk", "shocked", "shout", "laugh", "disgust", "ooh"), ("smirk", "shocked", "shout", "laugh", "disgust", "ooh"), X2, 680, 370, 410, HC)
title("THE SAME HEAD TURNED", X2 + 20, 1160)
row(("q-neutral", "q-happy", "q-angry", "q-scared", "q-sad", "q-suspicious"), ("neutral", "happy", "angry", "scared", "sad", "suspicious"), X2, 1240, 370, 410, HC)
if NAME:  # a mask has no hair to blow: the wind is in the body drawing (coat, cape), the row goes to three more looks
    title("AND MORE", X2 + 20, 1720)
    row(("grit", "pain", "grin"), ("grit", "pain", "grin"), X2, 1800, 370, 410, HC)
else:
    title("HAIR IN THE WIND", X2 + 20, 1720)
    row(("wind-0", "wind-1", "wind-2"), ("still", "a breeze", "a gale"), X2, 1800, 370, 410, (0.02, 0.04, 0.9, 0.9))
    title("MORE MOUTHS", X2 + 1160, 1720)
    row(("grit", "pain", "grin"), ("grit", "pain", "grin"), X2 + 1140, 1800, 370, 410, HC)
S.save(out)
S.crop((0, 0, X2 - 20, H)).save(out.replace(".png", "-body.png"))
S.crop((X2 - 20, 0, W, H)).save(out.replace(".png", "-faces.png"))
print("sheet", out, S.size)
