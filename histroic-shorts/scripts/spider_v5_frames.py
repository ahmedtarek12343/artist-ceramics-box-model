"""The shots v5 did not change, taken over from v4's film under their new frame numbers (hard links: no disk used).
  python scripts/spider_v5_frames.py out/spider/film4 out/spider/film5     then film the rest into out/spider/film5 (cut.py --only)"""
import os, sys
sys.path.insert(0, "blender/spider")
import shotlist as S
NEW = ("h1", "h2", "h3", "h4", "v1", "v2", "v3", "v4")
a, b = sys.argv[1:3]
os.makedirs(b + "/fr", exist_ok=True)
n = 0
for s in S.SHOTS:
    if s["n"] in NEW:
        continue
    d = 43 if s["a"] >= S.mig else 73  # (scripts/spider_v5_voice.py: D1, D2)
    for f in range(s["a"], s["b"]):
        to = f"{b}/fr/{f:04d}.png"
        if not os.path.exists(to):
            os.link(f"{a}/fr/{f + d:04d}.png", to)
        n += 1
print(n, "frames taken over;", sum(s["b"] - s["a"] for s in S.SHOTS if s["n"] in NEW), "to film")
