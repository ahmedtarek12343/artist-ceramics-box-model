"""Draw any list of the cast on one picture.   python scripts/lineup_sheet.py list.json out.jpg [cols] [cell px] [sky #hex]
list.json: [{"label": "...", "who": "sim", "kind": "head|half|body", ...any prop of Hero}]  (src/scenes/LineupSheet.tsx)"""
import json, os, shutil, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

src, out = sys.argv[1:3]
L = json.load(open(src, encoding="utf-8"))
cols, cell = int(sys.argv[3]) if len(sys.argv) > 3 else 4, int(sys.argv[4]) if len(sys.argv) > 4 else 600
d = out + ".tmp"
shutil.rmtree(d, ignore_errors=True)
os.makedirs(d)
json.dump({"list": [{k: v for k, v in c.items() if k != "label"} for c in L], **({"sky": sys.argv[5]} if len(sys.argv) > 5 else {})}, open(d + "/props.json", "w"))
r = subprocess.run(f'npx remotion render src/index.ts LineupSheet {d}/fr --sequence --frames=0-{len(L) - 1} --image-format=jpeg --jpeg-quality=95 --concurrency=4 --props={d}/props.json --log=error', shell=True, capture_output=True, text=True)
assert r.returncode == 0, r.stderr[-3000:]
fr = sorted(os.listdir(d + "/fr"))
rows = -(-len(L) // cols)
S = Image.new("RGB", (cols * cell, rows * (cell + 44)), (233, 238, 246))
dr, f = ImageDraw.Draw(S), ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", 26)
for i, (c, n) in enumerate(zip(L, fr)):
    x, y = i % cols * cell, i // cols * (cell + 44)
    S.paste(Image.open(f"{d}/fr/{n}").resize((cell, cell), Image.LANCZOS), (x, y))
    dr.text((x + cell // 2, y + cell + 6), c.get("label", c["who"]), font=f, fill=(40, 44, 70), anchor="ma")
S.save(out, quality=92)
shutil.rmtree(d)
print("SHEET", out, len(L))
