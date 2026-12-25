# Look pictures of the 3D cast of the Spider-Man variants Short on one of its sets (run from histroic-shorts/):
#   blender -b --factory-startup -P blender/spider/look3d.py -- <street | lab | roof> <out folder> name,name,... [scale % 50] [samples 16] [bend]
# All of them in a row from the set's own camera, then each face. bend: each in a pose that bends the body (a stride, a kneel, a reach).
import math
import os
import sys
import time

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "looktest"), os.path.join(HERE, "..", "lib")]
import cast_spider as CS
import kit
import sets
import world
from cast3d import HANDS, Animator, arm, fingers, foot_rest, stand

A = sys.argv[sys.argv.index("--") + 1:]
SET, OUT, NAMES = A[0], os.path.abspath(A[1]), A[2].split(",")
SCALE, SPP = int(A[3]) if len(A) > 3 else 50, int(A[4]) if len(A) > 4 else 16
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = kit.S["sc"] = bpy.context.scene
sc.frame_start = sc.frame_end = 1
T = sets.SETS[SET]()
P0, Q0, lens = T["cam"]
P0, Q0 = Vector(P0), Vector(Q0)
d = (P0 - Vector(T["stand"]))
d.z = 0
d.normalize()
side = Vector((-d.y, d.x, 0))
yaw = math.degrees(math.atan2(d.x, -d.y))
cast = []
for i, n in enumerate(NAMES):
    t = time.time()
    ch = CS.CAST[n]()
    print("CAST", n, round(time.time() - t, 1), "s,", sum(len(o.data.vertices) for o in bpy.data.objects if o.type == "MESH" and o.name.startswith(n + "-")), "vertices", flush=True)
    at = Vector(T["stand"]) + side * (i - (len(NAMES) - 1) / 2) * 0.85
    P = stand(ch, (at.x, at.y), yaw + 10 * (1 if i % 2 else -1), wide=1.2)
    P.update(arm("L", 4, 14, 0, 22))
    P.update(arm("R", 20, 22, 0, 55))
    P.update(fingers("L", **HANDS["relax"]))
    P.update(fingers("R", **HANDS["open"]))
    P.update(head=(2, 8 * (1 if i % 2 else -1), 0))
    if "bend" in A:
        k = i % 3
        if k == 0:  # a long stride
            P = stand(ch, (at.x, at.y), yaw + 30, step=-0.42)
            P.update(hip_z=-0.06, spine=(6, -10, 0), chest=(2, -8, 0))
            P.update(arm("L", -35, 10, 0, 25))
            P.update(arm("R", 40, 10, 0, 60))
        elif k == 1:  # down on one knee, the head bowed
            P = stand(ch, (at.x, at.y), yaw - 30, step=-0.34)
            P["feet"]["R"] = foot_rest(ch, "R", (at.x, at.y), yaw - 30, fwd=0.30)[:2] + (0.11, yaw - 30, 75)
            P.update(hip_z=-(ch.knee_z - 0.10), spine=(14, 0, 0), chest=(8, 0, 0), head=(20, 0, 0))
            P.update(arm("L", 55, 12, 0, 75))
            P.update(arm("R", 5, 16, 0, 20))
        else:  # one arm straight out, the other bent double, the waist turned
            P = stand(ch, (at.x, at.y), yaw, wide=1.5)
            P.update(spine=(0, 22, 0), chest=(0, 16, 0))
            P.update(arm("R", 85, 8, 0, 8))
            P.update(arm("L", 30, 25, 0, 125))
    Animator(ch).bake(1, 1, lambda f: P)
    cast.append((n, ch, at))
sc.frame_set(1)
world.eevee(SPP, SCALE)
cd = bpy.data.cameras.new("c")
cd.clip_end, cd.sensor_fit, cd.sensor_height = 12000, "VERTICAL", 24.0
cam = bpy.data.objects.new("c", cd)
sc.collection.objects.link(cam)
sc.camera = cam
cd.dof.use_dof = True


def shot(nm, p, q, lens_, fs=4.0):
    p, q = Vector(p), Vector(q)
    cam.location, cam.rotation_euler, cd.lens = p, (q - p).to_track_quat("-Z", "Y").to_euler(), lens_
    cd.dof.focus_distance, cd.dof.aperture_fstop = (q - p).length, fs
    sc.render.filepath = os.path.join(OUT, f"{SET}-{nm}.png")
    bpy.ops.render.render(write_still=True)
    print("SHOT", nm, flush=True)


mid = Vector(T["stand"]) + Vector((0, 0, 0.95))
shot("row", mid + d * (3.6 + 0.9 * len(cast)) + Vector((0, 0, 0.15)), mid, 34, 5.6)
for n, ch, at in cast:
    hd = at + Vector((0, 0, ch.hp((0, 0, 1.30))[2]))
    shot(f"{n}-face", hd + d * 1.25 + side * 0.32 + Vector((0, 0, 0.03)), hd, 60, 2.8)
