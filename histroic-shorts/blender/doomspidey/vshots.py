# "Which Spider-Man Could Beat Doctor Doom?", December 30, 2026 (script/spidervsdoom.json): its shot list. So far the three first pictures the owner chooses by.
#   SHOTS=vshots python scripts/spider_cut_takes.py [shot]        SHOTS=vshots bash scripts/doom_frames.sh <root> 50 12 5 <frames> "snow"
# Everything a shot can say, and the hands a light leaves from: dshots.py, the film before this one. Who does what: src/scenes/VersusTakes.tsx. Metres.
import json
import math
import os

import dshots
from dshots import *  # noqa: F401,F403
from dshots import _finish
from vbeats import B, C, DATA, N, b

FILM, SETMOD = "spidervsdoom", "vset"
c, OUT = C, N
snow = lambda part, at, **k: card("vsnow", part, at, **dict(dict(gloss=G if part == "doom" else CL), **k))

back = lambda name, a, z, at, r, back, **k: dict(kind="back", name=name, a=a, z=z, at=at, r=r, back=back, **k)
HIT = (-0.02, -0.20, 1.60)     # where his fist is on the field on frame 0 (on its near side: the light runs over it where we can see it)
DOME = (0.44, 0.16, 1.16)     # the middle of Doom's field: as far from him all round
DOOM1 = (0.43, 0.16, 0.0)
B2 = (-0.30, 0.62)             # the black suit and Doom, both on one card (x of their feet)
MEET = (0.0, 0.0, 2.75)        # over the street: fist on fist
JAW = (0.82, -0.13, 1.57)      # where the sleeping man's fist lands
STAR = ("#FFFFFF", "#7FA8FF", "#4A5CFF")  # the light of Cosmic Spider-Man

SHOTS = [
    dict(n="h1", set="snow", a=0, b=24, lamps="doom", cards=[snow("spidey", (0.0, HIT[1], -SKY)), snow("doom", DOOM1)], shutter=FIGHT, look=(0.06, 0.0, 1.63), look1=(0.08, 0.0, 1.62), fh=(2.62, 2.20), lens=18, az=(-10, -4), el=(-9, -6), roll=(13, 9), ease="io",
         burst=[(-4, HIT, "gspark"), (-6, (0.1, 0.0, 0.1), "flake")], fx=[dict(kind="field", name="h1", a=0, z=24, at=DOME, hits=[(-3, HIT)]), back("h1h", -3, 24, HIT, lambda f: 0.13 + 0.012 * math.sin(f * 2.1), 0.42, watts=150), dict(kind="web", name="h1", a=-8, z=24, frm=("spidey", "h1w"), to=(-1.35, -0.2, 5.2))]),
    # ---- the black suit: out cold, held up by it, and it hits
    dict(n="b2", set="snow", a=b.swing - 10, b=b.swing + 14, lamps="doom", cards=[snow("fight", (0.0, 0.0, 0.0))], shutter=FIGHT, look=(0.48, 0.0, 1.42), look1=(0.52, 0.0, 1.44), fh=(2.95, 2.45), lens=20, az=(10, 4), el=(3, 1), roll=(11, 6), ease="io",
         shake=[(b.swing + 2, 0.012)], burst=[(b.swing - 2, JAW, "gspark")]),
    # ---- the last picture: fist on fist
    dict(n="e1", set="snow", a=b.meet - 6, b=b.meet + 12, lamps="doom", cards=[snow("cosmic", (0.0, 0.0, -SKY)), snow("doom", (0.0, 0.03, -SKY))], shutter=FIGHT, look=(0.02, 0.0, 2.96), look1=(0.02, 0.0, 2.94), fh=(2.95, 2.4), lens=18, az=(9, 3), el=(-13, -9), roll=(-20, -13), ease="io",
         burst=[(b.meet - 4, MEET, "gspark"), (b.meet - 4, MEET, "bolt")],
         fx=[back("e1m", b.meet - 4, b.meet + 12, MEET, grow((b.meet - 4, 0.14), (b.meet, 0.28, "out"), (N, 0.36)), 1.0, col=("#FFFFFF", "#DCE6FF", "#8C9CFF"), watts=120),
             back("e1d", b.meet - 6, b.meet + 12, (0.60, 0.0, 3.15), 0.50, 1.6, hot=False), back("e1c", b.meet - 6, b.meet + 12, (-0.50, 0.0, 2.95), 0.42, 1.5, col=STAR, hot=False)]),
]
for s in SHOTS:
    _finish(s)

OUTJ = os.path.join(DATA, "spidervsdoom.rock.json")
CUTS = {s["n"]: [s["a"], s["b"]] for s in SHOTS}
_j = json.dumps(dict(b=B, c=C, u=U, cuts=CUTS, hit=[HIT[0], HIT[2]], b2=B2, meet=[MEET[0], MEET[2]]))
if not os.path.exists(OUTJ) or open(OUTJ).read() != _j:
    open(OUTJ, "w").write(_j)

if __name__ == "__main__":
    for s in SHOTS:
        print(s["n"], s["set"], s["a"], s["b"], [k["part"] + ("" if window(s, k) else " NOT SEEN") for k in s["cards"]])
