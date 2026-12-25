"""A character's acting sheets: every face and every move of src/scenes/ActSheet.tsx, drawn and laid out with names.
   python scripts/act_sheet.py <who> [<who> ...] [--masked who,who]     (run from histroic-shorts/)
Writes out/sheets/<who>-faces.jpg and out/sheets/<who>-moves.jpg. A masked hero has no mouth: his talking faces are left out."""
import re, shutil, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

src = open("src/scenes/ActSheet.tsx", encoding="utf-8").read()
names = lambda mark: re.findall(r'^  "([\w-]+)":', src.split("// " + mark)[1].split("};")[0], re.M)
LIST = dict(faces=names("FACES"), moves=names("MOVES"))
A = sys.argv[1:]
masked = A[A.index("--masked") + 1].split(",") if "--masked" in A else []
whos = [a for a in (A[: A.index("--masked")] if "--masked" in A else A)]
font = lambda s: ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", s)
BG, INK = (233, 238, 246), (40, 44, 70)
for who in whos:
    for kind, cols, cell in (("faces", 8, 300), ("moves", 9, 330)):
        d = f"out/sheets/tmp-{who}-{kind}"
        shutil.rmtree(d, ignore_errors=True)
        ids = LIST[kind]
        props = '{\\"who\\":\\"%s\\",\\"kind\\":\\"%s\\"}' % (who, kind)
        r = subprocess.run(f'npx remotion render src/index.ts ActSheet {d} --sequence --frames=0-{len(ids) - 1} --image-format=jpeg --jpeg-quality=95 --concurrency=8 --props="{props}" --log=error', shell=True, capture_output=True, text=True)
        assert r.returncode == 0, r.stderr[-2000:]
        keep = [(i, k) for i, k in enumerate(ids) if not (who in masked and kind == "faces" and ("talk" in k or k in ("asking", "nervous", "surprised")))]
        rows = -(-len(keep) // cols)
        S = Image.new("RGB", (cols * cell + 40, rows * (cell + 44) + 110), BG)
        dr = ImageDraw.Draw(S)
        dr.text((24, 22), f"{who}: {'faces' if kind == 'faces' else 'moves (made with the motion layer)'}", font=font(44), fill=INK)
        for n, (i, k) in enumerate(keep):
            im = Image.open(f"{d}/element-{i:0{len(str(len(ids) - 1))}d}.jpeg").convert("RGB").resize((cell, cell), Image.LANCZOS)
            x, y = 20 + (n % cols) * cell, 96 + (n // cols) * (cell + 44)
            S.paste(im, (x, y))
            dr.text((x + cell // 2, y + cell + 4), k, font=font(26), fill=INK, anchor="ma")
        S.save(f"out/sheets/{who}-{kind}.jpg", quality=92)
        shutil.rmtree(d)
        print("SHEET", who, kind, len(keep), flush=True)
