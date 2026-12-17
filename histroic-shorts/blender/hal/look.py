# Look test for the Hal Jordan cast on the Oa set: two acting states (frames 0 and 1), several cameras.
# blender -b -P blender/hal/look.py -- <out dir> [views, comma separated or all] [pct=50] [spp=16]
import math, os, sys
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "lib"), HERE]
import kit
import cast3d as C
from cast3d import arm, fingers, HANDS, stand, Animator
import cast_hal as G
import oa

a = sys.argv[sys.argv.index("--") + 1:]
out = os.path.abspath(a[0])
opts = dict(o.split("=", 1) for o in a[1:] if "=" in o)
VIEWS = {  # name: (width, height, camera, target, lens)
    "line": (1920, 1080, (0.0, -10.8, 1.45), (0.0, 0.0, 1.2), 36),
    "face": (1080, 1080, (0.5, -1.5, 1.72), (0.0, 0.0, 1.66), 50),
    "side": (1080, 1920, (-3.0, -1.6, 1.4), (0.0, 0.0, 1.2), 40),
    "hal": (1080, 1920, (0.45, -3.3, 1.62), (0.0, 0.0, 1.42), 40),
    "halwide": (1080, 1920, (-1.3, -6.4, 0.9), (0.0, 0.0, 1.5), 30),
    "left": (1080, 1920, (-2.2, -6.6, 1.5), (-2.65, 0.0, 1.35), 28),
    "right": (1080, 1920, (1.9, -5.6, 1.2), (2.2, 0.0, 1.0), 28),
    "monster": (1080, 1920, (0.6, -8.5, 1.3), (0.0, 3.0, 4.0), 26),
    "monster2": (1080, 1920, (2.0, -2.6, 2.4), (0.0, 2.6, 4.2), 30),
}
views = [v for v in (a[1].split(",") if len(a) > 1 and "=" not in a[1] and a[1] != "all" else VIEWS)]
kit.S.update(f0=0, f1=1, quality="preview", out=out, shot="look", norender=False, ink=False)
sc = kit.setup(samples=int(opts.get("spp", 16)))
sc.render.resolution_percentage = int(opts.get("pct", 50))
kit.tryset(sc.render, "use_motion_blur", False)
oa.build()
C.RIM = ("#8CFFB8", (0.0, 1.0, 0.45), 0.55)  # the battery behind them: a green edge of light on every body

cast = [("kilowog", G.Kilowog(), -3.5), ("tomar", G.TomarTu(), -1.75), ("hal", G.Hal(), 0.0), ("guardian", G.Guardian(), 1.45), ("martin", G.Martin(), 2.95)]
hands = lambda side, k: fingers(side, **HANDS[k])
rest = lambda: {**arm("L", 4, 10, elbow=12), **arm("R", 4, 10, elbow=12), **hands("L", "relax"), **hands("R", "relax")}
STATES = {
    "hal": [dict(m="neutral", P=rest(), rings=1),
            dict(m="angry", mouth="grit", rings=8, P={**arm("R", 84, 8, twist=-52, elbow=6), **hands("R", "fist"), **arm("L", 10, 30, elbow=80), **hands("L", "fist"), "spine": (4, 0, 10), "head": (2, 0, -14)})],
    "guardian": [dict(m="neutral", P=rest()),
                 dict(m="angry", talk=0.7, P={**arm("R", 70, 10, elbow=70), **hands("R", "point"), **arm("L", 6, 12, elbow=20), "head": (-8, 0, 0)})],
    "tomar": [dict(m="neutral", P=rest()),
              dict(m="wide", P={**arm("R", 70, 20, elbow=40), **hands("R", "fist"), **arm("L", 40, 40, elbow=100), **hands("L", "open"), "spine": (-6, 0, 0)})],
    "kilowog": [dict(m="neutral", P=rest()),
                dict(m="angry", mouth="shout", P={**arm("L", 40, 40, elbow=100), **arm("R", 40, 40, elbow=100), **hands("L", "fist"), **hands("R", "fist"), "spine": (8, 0, 0)})],
    "martin": [dict(m="happy", P=rest()),
               dict(m="happy", mouth="grin", P={**arm("R", 45, 24, elbow=60), **hands("R", "open"), **arm("L", 4, 10, elbow=12), "head": (0, 0, 12)})],
}
for who, ch, x in cast:
    st = STATES[who]
    yaw = {"martin": 18, "guardian": 8, "kilowog": -10, "tomar": -6}.get(who, 0)

    def pose(f, ch=ch, st=st, x=x, yaw=yaw):
        return {**stand(ch, (x, 0.0), yaw, wide=1.15), **st[f]["P"]}

    def face(f, ch=ch, st=st):
        s = st[f]
        ch.act(f, mood=s["m"], **{k: s[k] for k in ("talk", "mouth", "rings") if k in s})

    Animator(ch).bake(0, 1, pose, face)

root, _ = G.parallax()
root.location, root.scale, root.rotation_euler = (0.0, 4.2, 4.6), (2.3, 2.3, 2.3), (math.radians(38), 0, 0)  # tipped down at whoever stands below

cd = bpy.data.cameras.new("cam")
cam = bpy.data.objects.new("cam", cd)
kit._link(cam, None)
sc.camera = cam
cd.clip_end, cd.sensor_fit, cd.sensor_height = 600, "VERTICAL", 24
cd.dof.use_dof = False
cam.rotation_mode = "QUATERNION"
os.makedirs(out, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, "look.blend"))
for v in views:
    w, h, at, tgt, lens = VIEWS[v]
    sc.render.resolution_x, sc.render.resolution_y = w, h
    cam.location, cd.lens = at, lens
    cam.rotation_quaternion = (Vector(tgt) - Vector(at)).to_track_quat("-Z", "Y")
    for f in (0, 1):
        sc.frame_set(f)
        sc.render.filepath = os.path.join(out, f"{v}-{f}.png")
        bpy.ops.render.render(write_still=True)
        print("LOOK", v, f)
