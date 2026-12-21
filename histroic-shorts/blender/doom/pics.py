# Look pictures of the Doom Short's cast on its set: blender -b -P blender/doom/pics.py -- <out folder> <scale %> [view,view] [samples]
# then the film's grade on them: python blender/doom/graded.py <out folder>
import math
import os
import sys
import time

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "looktest"), os.path.join(HERE, "..", "lib")]
import cast_doom
import castle
import kit
import world
from cast3d import HANDS, Animator, arm, fingers, stand

a = sys.argv[sys.argv.index("--") + 1:]
out, scale, want = os.path.abspath(a[0]), int(a[1]), (a[2].split(",") if len(a) > 2 and a[2] else None)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = kit.S["sc"] = bpy.context.scene
sc.frame_start = sc.frame_end = 1
t = time.time()
castle.build()
print("SET", round(time.time() - t, 1), "s")
t = time.time()
D = cast_doom.doom()
print("CAST", round(time.time() - t, 1), "s,", sum(len(o.data.vertices) for o in bpy.data.objects if o.type == "MESH" and o.name.startswith("doom")), "vertices in Doom,",
      sum(len(o.data.vertices) for o in bpy.data.objects if o.type == "MESH"), "in all")
# a fist closing in front of his chest: weight on the back foot, chin down, eyes up under the brow
P = stand(D, (0, 0), 6, wide=1.5, step=-0.16)
P.update(arm("R", fwd=28, out=22, twist=-25, elbow=118))
P.update(arm("L", fwd=-8, out=14, elbow=24))
P.update(fingers("R", **HANDS["fist"]))
P.update(fingers("L", **HANDS["fist"]))
P.update(spine=(3, -4, 0), chest=(2, -4, 0), neck=(6, 4, 0), head=(9, 6, 0))
Animator(D).bake(1, 1, lambda f: P)
for sd in "LR":
    D.face[f"lid.{sd}"].rotation_euler.x += math.radians(-10)
sc.frame_set(1)
world.eevee(int(a[3]) if len(a) > 3 else 32, scale)
cd = bpy.data.cameras.new("c")
cd.clip_end, cd.sensor_fit, cd.sensor_height = 12000, "VERTICAL", 24.0
cam = bpy.data.objects.new("c", cd)
sc.collection.objects.link(cam)
sc.camera = cam
cd.dof.use_dof = True
mk = bpy.data.objects["doom-mask"]
bpy.context.view_layer.update()
hd = sum((mk.matrix_world @ Vector(c) for c in mk.bound_box), Vector()) / 8 + Vector((0, -0.10, 0.03))  # the middle of his mask
V = {  # position, aim, lens, what is sharp, f-stop
    "hero": ((-1.05, -3.3, 0.50), (0.05, 0, 1.38), 30, hd, 4.0),
    "face": (hd + Vector((-0.95, -2.3, -0.20)), hd + Vector((0, 0.08, -0.03)), 75, hd, 2.0),
    "wide": ((1.3, -9.4, 1.35), (0.0, 3.0, 3.6), 24, hd, 5.6),
    "full": ((0.9, -4.6, 1.15), (0, 0, 1.08), 40, hd, 4.0),
}
for v in want or V:
    p, q, lens, foc, fs = V[v]
    p, q = Vector(p), Vector(q)
    cam.location, cam.rotation_euler, cd.lens = p, (q - p).to_track_quat("-Z", "Y").to_euler(), lens
    cd.dof.focus_distance, cd.dof.aperture_fstop = (Vector(foc) - p).length, fs
    sc.render.filepath = os.path.join(out, f"doom-{v}.png")
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print("SHOT", v, round(time.time() - t, 1), "s")
