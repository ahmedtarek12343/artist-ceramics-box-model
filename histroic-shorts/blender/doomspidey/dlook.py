# A look still of a set of the Spider-Man vs Doom Short (run from histroic-shorts/):
#   [FRAME=<film frame>] blender -b --factory-startup -P blender/doomspidey/dlook.py -- <set> <out.png> [scale % 50] [samples 16] [view, or "px,py,pz;lx,ly,lz;lens"]
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ARGV, sys.argv = sys.argv, ["film.py", "--", "roofA", "out"]  # (film.py reads its own arguments)
sys.path[:0] = [HERE, os.path.join(HERE, "..", "spider"), os.path.join(HERE, "..", "cards"), os.path.join(HERE, "..", "lib")]
import film  # noqa: F401
import kit
import world

import dset
sys.argv = ARGV
A = sys.argv[sys.argv.index("--") + 1:]
SET, OUT, SCALE, SPP = A[0], os.path.abspath(A[1]), int(A[2]) if len(A) > 2 else 50, int(A[3]) if len(A) > 3 else 16
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = kit.S["sc"] = bpy.context.scene
T = dset.S.SETS[SET]()
sc.frame_set(int(os.environ.get("FRAME", 1)))
world.eevee(SPP, SCALE)
P, Q, lens = T["cam"]
if len(A) > 4:
    p, q, l = A[4].split(";")
    P, Q, lens = tuple(map(float, p.split(","))), tuple(map(float, q.split(","))), float(l)
cd = bpy.data.cameras.new("c")
cd.clip_end, cd.sensor_fit, cd.sensor_height, cd.lens = 12000, "VERTICAL", 24.0, lens
cam = bpy.data.objects.new("c", cd)
sc.collection.objects.link(cam)
sc.camera = cam
P, Q = Vector(P), Vector(Q)
cam.location, cam.rotation_euler = P, (Q - P).to_track_quat("-Z", "Y").to_euler()
cd.dof.use_dof, cd.dof.focus_distance, cd.dof.aperture_fstop = True, (Q - P).length, T.get("fstop", 4.0)
sc.render.filepath = OUT
print("FACES", sum(len(o.data.polygons) for o in bpy.data.objects if o.type == "MESH"))
bpy.ops.render.render(write_still=True)
print("LOOK", SET, OUT)
