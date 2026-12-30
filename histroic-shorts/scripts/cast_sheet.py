"""A film's whole cast on two pictures that read on a phone (one row a person), cut out of the sheets of act_sheet.py:
   python scripts/cast_sheet.py out/<film>/cast spidey2="Spider-Man" doom2="Doctor Doom" ...      (a comma in a name starts a new line)
Writes <out>-faces.jpg and <out>-moves.jpg."""
import re, sys
from PIL import Image, ImageDraw, ImageFont
src = open("src/scenes/ActSheet.tsx", encoding="utf-8").read()
names = lambda mark: re.findall(r'^  "([\w-]+)":', src.split("// " + mark)[1].split("};")[0], re.M)
LIST = dict(faces=names("FACES"), moves=names("MOVES"))
OUT, WHO = sys.argv[1], [a.split("=", 1) for a in sys.argv[2:]]
WANT = dict(faces=["neutral", "happy", "angry", "scared", "suspicious", "smirk", "smug", "tired"], moves=["stand", "walk-2", "point", "wave-4", "shrug", "flinch", "cheer", "punch"])
font = lambda s: ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", s)
for kind, cols, cell in (("faces", 8, 300), ("moves", 9, 330)):
    rows = []
    for who, name in WHO:
        im = Image.open(f"out/sheets/{who}-{kind}.jpg").convert("RGB")
        n = len(LIST[kind]); full = -(-n // cols) * (cell + 44) + 110
        keep = LIST[kind] if im.height >= full - 2 else [k for k in LIST[kind] if not ("talk" in k or k in ("asking", "nervous", "surprised"))]
        assert im.height == -(-len(keep) // cols) * (cell + 44) + 110, (who, kind, im.size, len(keep))
        c = []
        for k in WANT[kind]:
            i = keep.index(k); x, y = 20 + (i % cols) * cell, 96 + (i // cols) * (cell + 44)
            a = im.crop((x, y, x + cell, y + cell))
            if kind == "moves": a = a.crop((30, 40, 300, 310))
            c.append(a.resize((230, 230), Image.LANCZOS))
        rows.append((name, c))
    W, H = 250 + 8 * 230, 90 + len(rows) * 240 + 30
    S = Image.new("RGB", (W, H), (233, 238, 246)); d = ImageDraw.Draw(S)
    for j, k in enumerate(WANT[kind]): d.text((250 + j * 230 + 115, 60), re.sub(r"-\d$", "", k), font=font(24), fill=(40, 44, 70), anchor="mm")
    for i, (name, c) in enumerate(rows):
        y = 90 + i * 240
        for q, part in enumerate(name.split(", ")): d.text((20, y + 95 + q * 34), part, font=font(28), fill=(40, 44, 70))
        for j, a in enumerate(c): S.paste(a, (250 + j * 230, y))
    S.save(f"{OUT}-{kind}.jpg", quality=90); print(kind, S.size)
