# The top of the mound at night, take e (run by build.py). A probe in the dirt, its meter: in, and the needle swings into
# the red on "high". A thin silver breath comes out of the turned soil.
import math, os, sys
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE]
from dcommon import *
import land

c = C
E0, E1 = SHOTS["e"][1:]
M = land.build_mound()
HIGH = c["high"]

needle = lambda f: kf([(E0, 9.0), (c["dirt"] + 16, 9.0), (HIGH - 14, 34.0), (HIGH - 9, 31.0), (HIGH + 4, 152.0, strike), (HIGH + 9, 141.0), (HIGH + 14, 148.0)], f) + (2.2 * math.sin(f * 1.3) if f > HIGH + 6 else 0.7 * math.sin(f * 0.8))
for f in range(E0 - 1, E1 + 2):
    key_tr(M["needle"], f, rot=(0, math.radians(needle(f)), 0))
for k in range(11):
    dust(f"dust-breath{k}", (-0.44 + 0.09 * k, 0.3 + 0.12 * (k % 3), 0.0), E0 + 4 + 5 * k, 0.04, up=14, hold=16, down=26, drift=(0.0014 * (k % 3 - 1), 0.0, 0.0062), light="#C4D0E2", dark="#7E8CA6", seed=200 + k)

DIAL = Vector((0.24, 0.05, 0.19))
take = [
    F(E0 - 2, E0, (0.0, -2.3, 0.62), (0.0, 0.0, -0.5), 26),
    F(E0 + 9, c["dirt"] + 26, (0.0, -1.75, 0.46), (0.02, 0.4, 0.42), 26, vel=(0.0012, 0.006, 0), foc=(0.1, 0.05, 0.2)),   # the top of the mound, the plain far below, the night
    F(HIGH - 15, E1 - 6, tuple(DIAL + Vector((-0.05, -0.66, 0.13))), tuple(DIAL + Vector((0.008, 0.0, 0.045))), 38, vel=(0.0003, 0.0011, 0), foc=tuple(DIAL)),  # the needle
    F(E1 + 2, E1 + 3, tuple(DIAL + Vector((-0.07, -0.6, 0.1))), tuple(DIAL + Vector((-0.06, 0.0, -0.6))), 34),
]
Whip(S["cam"], [take], fstop=5.6).bake(S["spans"])
print("MOUND e", HIGH)
