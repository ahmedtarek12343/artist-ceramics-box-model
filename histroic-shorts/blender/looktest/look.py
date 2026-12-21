# Pictures of one model on a plain stage: blender -b -P look.py -- <ines|orsolo> <out folder> [front,side,back,face,...]
import math
import os
import sys
import time

import bpy
from mathutils import Vector

import numpy as np  # noqa
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cast
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "doom"))
import cast_doom
import kit
import mats
import world
from cast3d import Animator, arm, fingers, foot_rest, hexc

who, out, views = (sys.argv[sys.argv.index("--") + 1:] + ["front,side,back,face"])[:3]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = kit.S["sc"] = bpy.context.scene  # (the rig links its parts here)
t0 = time.time()
ch = (getattr(cast, who, None) or getattr(cast_doom, who))()
print("BUILT", who, round(time.time() - t0, 1), "s,", sum(len(o.data.vertices) for o in bpy.data.objects if o.type == "MESH"), "vertices")
P = {"root": (0, 0, 0, 0), "feet": {sd: foot_rest(ch, sd, yaw=(-12 if sd == "L" else 12)) for sd in "LR"}}
big = who != "ines"
P.update(arm("L", fwd=8, out=22 if big else 14, elbow=28))
P.update(arm("R", fwd=2, out=20 if big else 16, elbow=22))
for sd in "LR":
    P.update(fingers(sd, c=0.4, s=0.15, t=0.4))
Animator(ch).bake(1, 1, lambda f: P)
sc.frame_set(1)

floor = mats.paint("stage", "#6E6470", rough=0.9, grain=0.05, bump=0)
bpy.ops.mesh.primitive_plane_add(size=60)
bpy.context.object.data.materials.append(floor)
bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=4.2 * ch.H, depth=12 * ch.H, end_fill_type="NOTHING")  # a round wall, so nothing behind them is black
bpy.context.object.data.materials.append(floor)
bpy.ops.object.shade_smooth()
for o in bpy.data.objects:
    if o.type == "MESH" and "ao" not in o.data.attributes:
        world.plain(o.data)
w = bpy.data.worlds.new("w")
sc.world = w
w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = hexc("#5A6A8C")
w.node_tree.nodes["Background"].inputs[1].default_value = 0.9
H = ch.H


def area(at, aim, col, watts, size):
    d = bpy.data.lights.new("a", "AREA")
    d.energy, d.color, d.size = watts, hexc(col)[:3], size
    o = bpy.data.objects.new("a", d)
    sc.collection.objects.link(o)
    o.location = at
    o.rotation_euler = (Vector(aim) - Vector(at)).to_track_quat("-Z", "Y").to_euler()


k = (H / 1.5) ** 2
area((-1.5 * H, -1.7 * H, 1.7 * H), (0, 0, 0.6 * H), "#FFD9B0", 190 * k, 0.8 * H)
area((1.8 * H, -1.2 * H, 0.9 * H), (0, 0, 0.6 * H), "#8FB4FF", 45 * k, 1.4 * H)
area((1.1 * H, 1.6 * H, 1.6 * H), (0, 0, 0.7 * H), "#FF9A5A", 260 * k, 0.5 * H)
cd = bpy.data.cameras.new("c")
cam = bpy.data.objects.new("c", cd)
sc.collection.objects.link(cam)
sc.camera = cam
sc.render.engine = "BLENDER_EEVEE"
sc.eevee.taa_render_samples = 32
sc.eevee.use_raytracing = True
sc.view_settings.view_transform = "AgX"
try:
    sc.view_settings.look = "AgX - Medium High Contrast"
except TypeError:
    pass
sc.render.resolution_x, sc.render.resolution_y = 720, 1280
hz = ch.head_z0 + ch.head_h * 0.45
V = {"front": (-14, 0.52 * H, 2.05 * H, 50), "side": (62, 0.52 * H, 2.05 * H, 50), "back": (200, 0.52 * H, 2.05 * H, 50), "three": (-32, 0.55 * H, 2.7 * H, 50),
     "face": (-24, hz, (1.15 if not big else 1.7), 70), "face2": (28, hz, (0.95 if not big else 1.7), 70), "bust": (-30, 0.78 * H, 1.35 * H, 60)}
for v in views.split(","):
    a, z, d, lens = V[v]
    cd.lens = lens
    a = math.radians(a)
    cam.location = (math.sin(a) * d, -math.cos(a) * d, z + 0.06 * d)
    cam.rotation_euler = (Vector((0, 0, z)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = os.path.join(out, f"{who}-{v}.png")
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print("SHOT", v, round(time.time() - t, 1), "s")
