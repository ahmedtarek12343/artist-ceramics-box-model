# A contact sheet of arm poses on one character, from the front (and any yaw): what a set of arm() numbers looks like.
#   blender -b -P blender/arms/probes/pose_sheet.py -- <lizard|connors|spidey|morbius> <out.png dir> <yaw> "L:(..)R:(..)" ...   (python dicts: {"L":(..),"R":(..)})
import math, os, sys
import bpy
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "..", "lib"), os.path.join(HERE, ".."), os.path.join(HERE, "..", "shots")]
a = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
import kit
kit.S.update(sc=bpy.context.scene, ink=True, ph=False, quality="low", look="night")
import cast_arms as A
from cast3d import Animator, stand, arm, fingers, HANDS
from v4common import contacts, surf, on_bone
sc = bpy.context.scene
ch = {"lizard": A.Lizard, "connors": lambda: A.Connors(arm=True), "spidey": A.SpiderMan, "morbius": A.Morbius}[a[0]]()
specs = [eval(x) for x in a[3:]]


def pose(f):
    d = specs[f - 1]
    P = stand(ch, (0, 0), float(a[2]), wide=1.2)
    for side in "LR":
        P.update(arm(side, *d[side]))
        P.update(fingers(side, **HANDS[d.get("hand", "claw")]))
    P.update(d.get("P", {}))
    return P


Animator(ch).bake(1, len(specs), pose, lambda f: ch.act(f))
for f, d in enumerate(specs, 1):
    if "on" in d:  # the left hand on the right one: the offset (metres, world) of the point it aims for, the stand-off
        o, off = d["on"]
        contacts([(ch, "", "L", [(f, 1)], surf(ch, lambda q, o=o: on_bone(ch, "hand.R", (0, 0, 0), 0.4) + Vector(o), r"^(palm\.R|fa\.R)$", off), 0.0)], range(f, f + 1))
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c"))
sc.collection.objects.link(cam)
sc.camera = cam
cam.location, cam.data.lens = (0, -3.2, 1.4), 40
cam.rotation_euler = (Vector((0, 0, 1.25)) - cam.location).to_track_quat("-Z", "Y").to_euler()
sc.render.engine = "BLENDER_EEVEE"
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 400, 480, 100
w = bpy.data.worlds.new("w")
sc.world = w
w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.3, 0.4, 0.6, 1)
os.makedirs(a[1], exist_ok=True)
for f in range(1, len(specs) + 1):
    sc.frame_set(f)
    sc.render.filepath = os.path.abspath(os.path.join(a[1], f"{f:04d}.png"))
    bpy.ops.render.render(write_still=True)
