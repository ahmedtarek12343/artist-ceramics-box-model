"""Look at many card takes at once: one bundle, one strip a take.   python scripts/act_strips.py <out.jpg> <take:part:first:last:step> ... [--h 250]
Every cell is one drawing, 4.6 units wide and 5 high, its frame number on it."""
import glob, json, os, shutil, subprocess, sys
from PIL import Image, ImageDraw
A = sys.argv[1:]
H = int(A[A.index("--h") + 1]) if "--h" in A else 250
J = [a.split(":") for a in A[1:] if ":" in a]
D = os.path.abspath("out/look-strips")
shutil.rmtree(D, ignore_errors=True)
W = 2 * round(H * 4.6 / 5 / 2)
os.makedirs(D)
json.dump([dict(props={"take": t, "part": p, "f0": int(a), "step": int(n), "win": [0, 2.3, 5.0], "w": W, "h": H, "pass": "color"}, frames=[0, (int(b) - int(a)) // int(n)], out=f"{D}/{i:02d}") for i, (t, p, a, b, n) in enumerate(J)], open(D + "/jobs.json", "w"))
r = subprocess.run(["node", "scripts/spider_cards.mjs", D + "/jobs.json", "5"], capture_output=True, text=True)
assert r.returncode == 0, r.stdout[-1500:] + r.stderr[-1500:]
rows = []
for i, (t, p, a, b, n) in enumerate(J):
    fs = [f for f in sorted(glob.glob(f"{D}/{i:02d}/*")) if f.endswith((".png", ".jpeg", ".jpg"))]
    row = Image.new("RGB", (W * len(fs), H))
    for k, f in enumerate(fs):
        im = Image.open(f).convert("RGB").resize((W, H))
        ImageDraw.Draw(im).text((4, 2), f"{p if k == 0 else ''} {int(a) + k * int(n)}", fill=(255, 0, 160))
        row.paste(im, (k * W, 0))
    rows.append(row)
S = Image.new("RGB", (max(r.width for r in rows), H * len(rows)), "#888")
for i, r_ in enumerate(rows):
    S.paste(r_, (0, i * H))
S.save(A[0], quality=88)
print(S.size)
