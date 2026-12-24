# The card-in-set tests on the dressed Doom terrace (run from histroic-shorts/):
#   DOOM_DRESS=1 blender -b --factory-startup -P blender/cards/card_test.py -- <test> <out folder> [scale % 50] [samples 16] [frames: 1,12,24 or 1-48]
# Tests: "pair" = two cards that touch (one take) and a third further back, a still; "move" = a card that plays, frame for frame.
# Before it: the two passes of CardTake for each take, then scripts/card_cut.py (the skill histroic-cards-in-3d has the commands).
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "doom"), os.path.join(HERE, "..", "looktest"), os.path.join(HERE, "..", "lib")]
import cards
import castle
import kit
import world

A = sys.argv[sys.argv.index("--") + 1:]
TEST, OUT = A[0], os.path.abspath(A[1])
SCALE, SPP = int(A[2]) if len(A) > 2 else 50, int(A[3]) if len(A) > 3 else 16
TAKES = os.path.abspath(os.path.join(HERE, "..", "..", "out", "cardset"))
T = {  # camera (from, at, lens), frames, and the cards: take, where it stands, the take frame shown on scene frame 1
    "pair": dict(cam=((-1.5, -4.3, 0.7), (-0.18, 0.3, 1.1), 22), frames=[1], cards=[("pair", (0.1, 0, 0.03), 0), ("move", (-1.2, 2.5, 0.03), 43)]),
    "move": dict(cam=((-1.15, -3.55, 0.55), (0.1, 0, 1.16), 30), frames=list(range(1, 49)), cards=[("move", (0, 0, 0.03), 0)]),
}[TEST]
if len(A) > 4:
    a, _, b = A[4].partition("-")
    T["frames"] = list(range(int(a), int(b) + 1)) if b else [int(v) for v in A[4].split(",")]

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = kit.S["sc"] = bpy.context.scene
sc.frame_start, sc.frame_end = 1, 48
castle.build()
world.eevee(SPP, SCALE)
cd = bpy.data.cameras.new("c")
cd.clip_end, cd.sensor_fit, cd.sensor_height = 12000, "VERTICAL", 24.0
cam = bpy.data.objects.new("c", cd)
sc.collection.objects.link(cam)
sc.camera = cam
P, Q, cd.lens = T["cam"]
P, Q = Vector(P), Vector(Q)
cam.location, cam.rotation_euler = P, (Q - P).to_track_quat("-Z", "Y").to_euler()
for i, (take, at, off) in enumerate(T["cards"]):
    o = cards.card(os.path.join(TAKES, take), Vector(at), (P.x, P.y, 0), offset=off, round_k=float(os.environ.get("CARD_ROUND", 1)), name=f"card{i}")
    print("RIM", take, cards.rim_from(o))
cd.dof.use_dof, cd.dof.focus_distance, cd.dof.aperture_fstop = True, (Vector((0, 0, 1.1)) - P).length, 4.0
for f in T["frames"]:
    sc.frame_set(f)
    sc.render.filepath = os.path.join(OUT, f"{f:04d}.png")
    bpy.ops.render.render(write_still=True)
print("CARD TEST", TEST, OUT, len(T["frames"]), "frames")
