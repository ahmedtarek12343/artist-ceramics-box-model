# Look test: the cast on the street.
# blender -b -P blender/pompeii/look.py -- <out dir> [views|all] [pct=50] [spp=16] [when=day|night]
import os, sys
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "lib"), HERE]
import kit
import cast_pompeii as G
import cast3d as C
from cast3d import arm, fingers, HANDS, stand, foot_rest, Animator
import street

a = sys.argv[sys.argv.index("--") + 1:]
out = os.path.abspath(a[0])
opts = dict(o.split("=", 1) for o in a[1:] if "=" in o)
VIEWS = {  # name: (camera, target, lens)
    "street": ((0.6, -7.6, 1.5), (-0.2, 6.0, 3.6), 22),
    "flash": ((0.5, -3.2, 1.35), (0.0, 0.0, 1.2), 27),
    "face": ((0.28, -1.25, 1.66), (0.0, 0.0, 1.62), 34),
    "town": ((0.3, -4.6, 1.3), (0.15, 1.6, 1.15), 22),
    "kids": ((0.0, -1.3, 0.95), (-1.15, 1.2, 0.85), 30),
    "people": ((0.0, -4.6, 1.3), (-0.1, 1.9, 1.25), 22),
    "men": ((-0.5, -0.2, 1.4), (-0.7, 3.2, 1.2), 24),
    "women": ((0.9, -1.4, 1.3), (1.0, 2.6, 1.1), 24),
    "run": ((0.75, -3.3, 0.55), (-0.05, 0.0, 1.25), 21),
    "roofs": ((2.2, -6.5, 10.2), (-2.6, 10.0, 4.6), 24),
}
views = a[1].split(",") if len(a) > 1 and "=" not in a[1] and a[1] != "all" else list(VIEWS)
kit.S.update(f0=0, f1=1, quality="preview", out=out, shot="look", norender=False, ink=False)
sc = kit.setup(samples=int(opts.get("spp", 16)))
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1080, 1920, int(opts.get("pct", 50))
kit.tryset(sc.render, "use_motion_blur", False)
when = opts.get("when", "day")
M = street.build(when, brk=3)
C.RIM = ("#FFE2B0" if when == "day" else "#9DB6F0", (0.15, 1.0, 0.4), 0.6)
H_ = lambda k: {**fingers("L", **HANDS[k]), **fingers("R", **HANDS[k])}
rest = {**arm("L", 4, 10, elbow=14), **arm("R", 4, 10, elbow=14), **H_("relax")}
cover = {**arm("L", 34, 12, elbow=104), **arm("R", 8, 14, elbow=40), **H_("fist"), "spine": (10, 0, 0), "head": (6, 0, 0)}
ready = {**arm("L", 34, 12, elbow=86), **arm("R", -30, 12, elbow=84), **H_("fist"), "spine": (8, 0, 8), "head": (-4, 0, -6)}


def flash_pose(f):  # frame 0 ready, frame 1 in full run at the camera
    ch = CAST[0][0]
    if f == 0:
        return {**stand(ch, (0, 0), 0, wide=1.15), **ready}
    return {"root": (0, 0, 0.0, 0), "feet": {"L": foot_rest(ch, "L", fwd=0.4, lift=0.26), "R": foot_rest(ch, "R", fwd=-0.6, lift=0.4)}, **arm("L", -48, 14, elbow=92), **arm("R", 62, 10, elbow=98), **H_("fist"), "spine": (8, 0, -14), "head": (-22, 0, 8)}


CAST = [  # who, where, yaw, pose, face
    (G.Flash(), (0.0, 0.0), 0, ready, dict(mood="angry", mouth="line")),
    (G.person("boy"), (-1.35, 1.2), 22, cover, dict(mood="wide")),
    (G.person("girl"), (-0.75, 1.5), 10, rest, dict(mood="sad")),
    (G.person("mother"), (0.95, 2.0), -16, rest, dict(mood="wide")),
    (G.person("elder"), (1.75, 1.7), -24, rest, dict(mood="sad")),
    (G.person("baker"), (-2.0, 3.0), 20, rest, dict(mood="wide", mouth="open")),
    (G.person("weaver"), (0.3, 3.5), -4, rest, dict(mood="sad")),
    (G.person("porter"), (-1.1, 3.4), 10, rest, dict(mood="angry")),
    (G.person("clerk"), (1.3, 3.6), -10, rest, dict(mood="wide")),
    (G.person("widow"), (-0.15, 1.9), 6, rest, dict(mood="sad")),
    (G.person("maid"), (2.0, 3.2), -24, rest, dict(mood="happy")),
]
for ch, at, yaw, P, act in CAST:
    Animator(ch).bake(0, 1, flash_pose if ch.name == "flash" else lambda f, ch=ch, at=at, yaw=yaw, P=P: {**stand(ch, at, yaw, wide=1.15), **P}, lambda f, ch=ch, act=act: ch.act(f, **act))
street.stones("air-pumice", 420, lambda i, R: Vector(((R("x") - 0.5) * 8, -4 + 32 * R("y"), 0.4 + 9 * R("z"))), (0.03, 0.13), M["pumice"], seed="air")
cd = bpy.data.cameras.new("cam")
cam = bpy.data.objects.new("cam", cd)
kit._link(cam, None)
sc.camera = cam
cd.clip_end, cd.sensor_fit, cd.sensor_height = 1500, "VERTICAL", 24
cam.rotation_mode = "QUATERNION"
os.makedirs(out, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, f"look-{when}.blend"))
sc.frame_set(0)
for v in views:
    sc.frame_set(1 if v == "run" else 0)
    for o in bpy.data.objects:  # the townspeople on their own
        if o.name.startswith("flash-"):
            o.hide_render = v in ("people", "kids", "men", "women")
    at, tgt, lens = VIEWS[v]
    cam.location, cd.lens = at, lens
    cam.rotation_quaternion = (Vector(tgt) - Vector(at)).to_track_quat("-Z", "Y")
    sc.render.filepath = os.path.join(out, f"{v}.png")
    bpy.ops.render.render(write_still=True)
    print("LOOK", v)
