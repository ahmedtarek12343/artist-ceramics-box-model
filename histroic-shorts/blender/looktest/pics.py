# Pictures of the two models on their set: blender -b -P pics.py -- <out folder> <scale %> [view,view]
import math
import os
import sys
import time

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cast
import kit
import world
from cast3d import Animator, arm, fingers, stand

a = sys.argv[sys.argv.index("--") + 1:]
out, scale, want = a[0], int(a[1]), (a[2].split(",") if len(a) > 2 else None)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = kit.S["sc"] = bpy.context.scene
sc.frame_start = sc.frame_end = 1
t = time.time()
world.build()
print("SET", round(time.time() - t, 1), "s")
t = time.time()
I, O = cast.ines(), cast.orsolo()
print("CAST", round(time.time() - t, 1), "s")


def pose(ch, at, yaw, L, R, hl, hr, **more):
    P = stand(ch, at, yaw, wide=more.pop("wide", 1.3), step=more.pop("step", 0.0))
    P.update(arm("L", *L))
    P.update(arm("R", *R))
    P.update(fingers("L", **hl))
    P.update(fingers("R", **hr))
    P.update(more)
    Animator(ch).bake(1, 1, lambda f: P)


fist, soft = dict(c=1.0, s=0, t=0), dict(c=0.35, s=0.15, t=0.4)
pose(O, (0.75, 1.1), -14, (14, 26, 0, 38), (6, 24, 0, 30), dict(c=0.6, s=0.1, t=0.3), fist, wide=1.7, neck=(6, 0, 0), head=(4, 14, 0), spine=(4, 4, 0))
pose(I, (-0.62, -0.9), 24, (12, 12, 0, 40), (4, 34, 20, 96), soft, fist, wide=1.35, spine=(-3, 4, 0), chest=(-2, 4, 0), neck=(-4, -6, 2), head=(-6, -18, 4))
k = bpy.data.objects["ines-head"].data.shape_keys.key_blocks
k["smile"].value = 0.75
for sd, sx in (("L", 1), ("R", -1)):
    I.face[f"lid.{sd}"].rotation_euler.x += math.radians(-6)
    I.face[f"eye.{sd}"].rotation_euler.z += math.radians(8)
I.face["brow.L"].location.z += 0.006
sc.frame_set(1)
world.eevee(40, scale)
cd = bpy.data.cameras.new("c")
cd.clip_end = 12000
cam = bpy.data.objects.new("c", cd)
sc.collection.objects.link(cam)
sc.camera = cam
cd.dof.use_dof = True


def head(ch):
    return ch.rig.ob.matrix_world @ ch.rig.ob.pose.bones["head"].head


hi, ho = head(I) + Vector((0, 0, 0.13)), head(O) + Vector((0, 0, 0.10))
V = {  # position, aim, lens, what is sharp, f-stop
    "both": ((-1.5, -5.6, 1.25), (0.10, 0.2, 1.42), 32, hi, 4.0),
    "ines": ((-1.55, -4.3, 1.15), (-0.58, -0.9, 0.80), 50, hi, 2.8),
    "ines-face": (hi + Vector((-0.42, -1.45, 0.02)), hi + Vector((0.03, 0, -0.03)), 70, hi + Vector((0, -0.12, 0)), 2.8),
    "orsolo": ((-0.9, -4.4, 0.55), (0.78, 1.1, 1.50), 35, ho, 4.0),
    "orsolo-face": (ho + Vector((-0.75, -2.15, -0.30)), ho + Vector((0, 0, 0.10)), 60, ho + Vector((0, -0.25, 0)), 2.8)}
for v in want or V:
    p, q, lens, foc, fs = V[v]
    p, q = Vector(p), Vector(q)
    cam.location, cam.rotation_euler, cd.lens = p, (q - p).to_track_quat("-Z", "Y").to_euler(), lens
    cd.dof.focus_distance, cd.dof.aperture_fstop = (Vector(foc) - p).length, fs
    sc.render.filepath = os.path.join(out, f"set-{v}.png")
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print("SHOT", v, round(time.time() - t, 1), "s")
