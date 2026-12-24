# A look still of a set of the Spider-Man variants Short, with a card standing on it (run from histroic-shorts/):
#   blender -b --factory-startup -P blender/spider/look.py -- <street | lab | roof> <out.png> [take folder or "-"] [scale % 50] [samples 16] [view]
# view: nothing = the set's own camera; "wide" = the same from further back and higher, to check the build.
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "cards"), os.path.join(HERE, "..", "looktest"), os.path.join(HERE, "..", "lib")]
import cards
import kit
import sets
import world

A = sys.argv[sys.argv.index("--") + 1:]
SET, OUT = A[0], os.path.abspath(A[1])
TAKE = A[2] if len(A) > 2 and A[2] != "-" else None
SCALE, SPP = int(A[3]) if len(A) > 3 else 50, int(A[4]) if len(A) > 4 else 16
VIEW = A[5] if len(A) > 5 else ""

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = kit.S["sc"] = bpy.context.scene
T = sets.SETS[SET]()
world.eevee(SPP, SCALE)
cd = bpy.data.cameras.new("c")
cd.clip_end, cd.sensor_fit, cd.sensor_height = 12000, "VERTICAL", 24.0
cam = bpy.data.objects.new("c", cd)
sc.collection.objects.link(cam)
sc.camera = cam
P, Q, cd.lens = T["cam"]
P, Q = Vector(P), Vector(Q)
if VIEW == "wide":
    P, cd.lens = Q + (P - Q) * 1.7 + Vector((0, 0, 2.2)), 18
cam.location, cam.rotation_euler = P, (Q - P).to_track_quat("-Z", "Y").to_euler()
if TAKE:
    o = cards.card(os.path.abspath(TAKE), Vector(T["stand"]) + Vector((0, 0, 0.03)), (P.x, P.y, 0), own=T.get("own", "#2A3350"), name="card")
    R = dict(T.get("rim", {}))
    if "light" in R:
        R["light"] = bpy.data.objects[R["light"]]
    print("RIM", cards.rim_from(o, **R))
cd.dof.use_dof, cd.dof.focus_distance, cd.dof.aperture_fstop = True, (Vector(T["focus"]) - P).length, T.get("fstop", 4.0)
sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print("LOOK", SET, OUT)
