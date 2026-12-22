# Look pictures of the Doom Short's people on Doom's terrace, next to him for size:
#   blender -b -P blender/doom/look_people.py -- <out folder> <scale %> [sue,johnny,cyclops,strange] [samples] [nodoom] [bend]
# bend: each of them in a pose that bends the body (a stride, down on one knee, an arm out and a turned waist, a bow), to see the skin hold
# One picture of each from head to foot, one of each face, and all of them in a row; then python blender/doom/graded.py <out folder>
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
import people
import world
from cast3d import HANDS, Animator, arm, fingers, foot_rest, stand

a = sys.argv[sys.argv.index("--") + 1:]
out, scale = os.path.abspath(a[0]), int(a[1])
names = a[2].split(",") if len(a) > 2 and a[2] else ["sue", "johnny", "cyclops", "strange"]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = kit.S["sc"] = bpy.context.scene
sc.frame_start = sc.frame_end = 1
castle.build()
cast = []
for i, n in enumerate(names):
    t = time.time()
    ch = getattr(people, n)()
    print("CAST", n, round(time.time() - t, 1), "s,", sum(len(o.data.vertices) for o in ch.rig.parts if o.type == "MESH"), "vertices")
    x = (i - (len(names) - 1) / 2) * 0.95
    P = stand(ch, (x, -2.6), 8 * (-1 if x > 0 else 1), wide=1.2)
    P.update(arm("L", 4, 14, 0, 22))
    P.update(arm("R", 6, 16, 0, 30))
    P.update(fingers("L", **HANDS["relax"]))
    P.update(fingers("R", **HANDS["relax"]))
    P.update(head=(2, 6 * (-1 if x > 0 else 1), 0))
    if "bend" in a:
        yaw = 30 * (-1 if x > 0 else 1)
        if i % 4 == 0:  # a long stride
            P = stand(ch, (x, -2.6), yaw, step=-0.42)
            P.update(hip_z=-0.06, spine=(6, -10, 0), chest=(2, -8, 0))
            P.update(arm("L", -35, 10, 0, 25))
            P.update(arm("R", 40, 10, 0, 60))
        elif i % 4 == 1:  # down on one knee, his head bowed
            P = stand(ch, (x, -2.6), yaw, step=-0.34)
            P["feet"]["R"] = foot_rest(ch, "R", (x, -2.6), yaw, fwd=0.30)[:2] + (0.11, yaw, 75)
            P.update(hip_z=-(ch.knee_z - 0.10), spine=(14, 0, 0), chest=(8, 0, 0), head=(24, 0, 0))
            P.update(arm("L", 55, 12, 0, 75))
            P.update(arm("R", 5, 16, 0, 20))
        elif i % 4 == 2:  # one arm straight out, the other bent double, the waist turned
            P = stand(ch, (x, -2.6), yaw, wide=1.5)
            P.update(spine=(0, 22, 0), chest=(0, 16, 0))
            P.update(arm("R", 85, 8, 0, 8))
            P.update(arm("L", 30, 25, 0, 125))
        else:  # a bow, the hands raised
            P = stand(ch, (x, -2.6), yaw, wide=1.2)
            P.update(spine=(28, 0, 0), chest=(16, 0, 0), head=(-20, 0, 0))
            P.update(arm("L", 70, 30, 0, 100))
            P.update(arm("R", 70, 30, 0, 100))
    Animator(ch).bake(1, 1, lambda f: P)
    cast.append((n, ch, x))
if "nodoom" not in a:
    D = cast_doom.doom(white_=True)
    P = stand(D, (0.4, -1.3), 0, wide=1.4)
    P.update(arm("L", 2, 12, 0, 22))
    P.update(arm("R", 2, 12, 0, 22))
    Animator(D).bake(1, 1, lambda f: P)
sc.frame_set(1)
key = bpy.data.objects["fire-key"]
key.rotation_euler = (Vector((0, -2.6, 1.4)) - key.location).to_track_quat("-Z", "Y").to_euler()
key.data.energy, key.data.spot_size = 1500, math.radians(60)
world.eevee(int(a[3]) if len(a) > 3 and a[3] else 32, scale)
cd = bpy.data.cameras.new("c")
cd.clip_end, cd.sensor_fit, cd.sensor_height = 12000, "VERTICAL", 24.0
cam = bpy.data.objects.new("c", cd)
sc.collection.objects.link(cam)
sc.camera = cam
cd.dof.use_dof = True


def shot(nm, p, q, lens, fs=4.0):
    p, q = Vector(p), Vector(q)
    cam.location, cam.rotation_euler, cd.lens = p, (q - p).to_track_quat("-Z", "Y").to_euler(), lens
    cd.dof.focus_distance, cd.dof.aperture_fstop = (q - p).length, fs
    sc.render.filepath = os.path.join(out, f"doom-{nm}.png")
    bpy.ops.render.render(write_still=True)
    print("SHOT", nm)


for n, ch, x in cast:
    hd = Vector((x, -2.6, ch.hp((0, 0, 1.30))[2]))
    shot(f"{n}-face", hd + Vector((-0.38 if x <= 0 else 0.38, -1.45, 0.04)), hd, 60, 2.8)
    shot(f"{n}-full", (x * 0.5, -6.4, 1.0), (x, -2.6, ch.H * 0.52), 44)
if len(cast) > 1:
    shot("row", (0.2, -8.2, 1.2), (0.0, -2.4, 1.0), 24, 5.6)
