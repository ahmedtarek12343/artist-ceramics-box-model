# A look still of the Iron Man street, with a card standing on it (run from histroic-shorts/):
#   blender -b --factory-startup -P blender/ironman/ilook.py -- <noon | gold | night | hotel | field | works> <out.png> [take folder or "-"] [scale % 50] [samples 16] [view]
# view: nothing = the set's own camera; "wide", "right", "left", "down". CYCLES=1: on the processor, for a check of the set while the
# graphics card is busy with a render (cards need EEVEE).
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
os.environ.setdefault("SHOTS", "ishots")
ARGV, sys.argv = sys.argv, ["film.py", "--", "roofA", "out"]  # (iplaces borrows film.py's keys)
sys.path[:0] = [HERE, os.path.join(HERE, "..", "spider"), os.path.join(HERE, "..", "cards"), os.path.join(HERE, "..", "lib")]
import iset
import cards
import icards
import kit
import world

import film  # noqa: F401

sys.argv = ARGV
A = sys.argv[sys.argv.index("--") + 1:]
TIME, OUT = A[0], os.path.abspath(A[1])
TAKE = A[2] if len(A) > 2 and A[2] != "-" else None
SCALE, SPP = int(A[3]) if len(A) > 3 else 50, int(A[4]) if len(A) > 4 else 16
VIEW = A[5] if len(A) > 5 else ""

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = kit.S["sc"] = bpy.context.scene
import iplaces
T = iplaces.S.SETS[TIME]()
if os.environ.get("FRAME"):  # (what the set does on that frame of the film)
    sc.frame_set(int(os.environ["FRAME"]))
world.eevee(SPP, SCALE)
if os.environ.get("CYCLES"):
    sc.render.engine = "CYCLES"
    sc.cycles.device, sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces = "CPU", SPP, True, 4
    sc.render.threads_mode, sc.render.threads = "FIXED", max(2, os.cpu_count() // 2)
cd = bpy.data.cameras.new("c")
cd.clip_end, cd.sensor_fit, cd.sensor_height = 12000, "VERTICAL", 24.0
cam = bpy.data.objects.new("c", cd)
sc.collection.objects.link(cam)
sc.camera = cam
P, Q, cd.lens = T["cam"]
P, Q, cd.lens = {"wide": ((-0.4, -9.5, 5.2), (0, 12, 0), 18), "right": ((-1.6, -3.0, 1.5), (2.6, 4.0, 1.9), 20), "left": ((1.6, -3.0, 1.5), (-2.4, 4.6, 1.9), 20), "down": ((0, 2.5, 5.5), (0, 24, -2.5), 20)}.get(VIEW, (P, Q, cd.lens))
P, Q = Vector(P), Vector(Q)
cam.location, cam.rotation_euler = P, (Q - P).to_track_quat("-Z", "Y").to_euler()
if TAKE:
    R = dict(T.get("rim", {}), light=bpy.data.objects["sun"])
    # (who else: EXTRA="folder,x,y,gloss;..." - people in the street, a little behind him)
    who = [(TAKE, *T["stand"][:2], float(os.environ.get("GLOSS", 0.5)))] + [(q[0], *map(float, q[1:])) for q in (e.split(",") for e in os.environ.get("EXTRA", "").split(";") if e)]
    for i, (d, x, y, gl) in enumerate(who):
        at = Vector((x, y, iset.gz(y) + 0.045))
        kw = dict(own=T.get("own", "#2A3350"), name=f"card{i}")
        t_ = iset.TIMES[TIME]
        o = icards.card(os.path.abspath(d), at, (P.x, P.y, 0), gloss=gl, sun=t_["sun"], sun_c=t_["sun_c"], sky=t_["sky"][1], **kw) if gl > 0 else cards.card(os.path.abspath(d), at, (P.x, P.y, 0), **kw)
        print("RIM", cards.rim_from(o, **R))
cd.dof.use_dof, cd.dof.focus_distance, cd.dof.aperture_fstop = True, (Vector(T["focus"]) - P).length, T.get("fstop", 4.0)
sc.render.filepath = OUT
print("FACES", sum(len(o.data.polygons) for o in bpy.data.objects if o.type == "MESH"))
bpy.ops.render.render(write_still=True)
print("LOOK", TIME, OUT)
