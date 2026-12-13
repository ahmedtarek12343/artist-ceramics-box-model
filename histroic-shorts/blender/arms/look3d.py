# Look test for the 3D cast: the four in a row, six acting states (frames 0-5), in a plain studio.
# blender -b -P blender/arms/look3d.py -- <out dir> [front|close|three]
import math, os, sys
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "lib"), HERE]
import kit
import cast3d as C
from cast3d import arm, fingers, HANDS, stand, Animator
import cast_arms as A

a = sys.argv[sys.argv.index("--") + 1:]
out, view = os.path.abspath(a[0]), (a[1] if len(a) > 1 else "front")
kit.S.update(f0=0, f1=5, quality="low", out=out, shot=f"look-{view}", norender=False, ink=False)
sc = kit.setup(samples=16)
sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
sc.render.resolution_percentage = 50
kit.tryset(sc.render, "use_motion_blur", False)

# studio: a warm floor, a soft sky, a key, a rim
kit.grid((0, 0, 0), 40, 40, kit.mat("floor", "#8A7A6A", rough=0.8), name="floor")
kit.sky("#B8C8E0", "#8AA0C8", "#4A5A8A", strength=0.9)
kit.sun((-0.5, -0.35, 1), "#FFE8D0", 3.0, angle=3.0)
kit.light("AREA", (-6, 4, 8), "#9AB0FF", 300, size=(6, 6), aim=(0, 1, 0), name="rim")

cast = [("spidey", A.SpiderMan(), -2.7), ("connors", A.Connors(), -0.9), ("lizard", A.Lizard(), 1.0), ("morbius", A.Morbius(), 2.9)]
for _, ch, x in cast:
    ch.rig.ob.location = (x, 0, 0)

H = {k: HANDS[k] for k in HANDS}


def hands(side, k, tag=""):
    return fingers(side, tag=tag, **H[k])


STATES = {
    "spidey": [
        dict(m="neutral", P={**arm("L", 5, 12, elbow=12), **arm("R", 5, 12, elbow=12), **arm("L", 20, 40, elbow=30, tag="2"), **arm("R", 20, 40, elbow=30, tag="2"), **arm("L", -10, 25, elbow=20, tag="3"), **arm("R", -10, 25, elbow=20, tag="3")}),
        dict(m="smirk", P={**arm("R", 60, 30, elbow=30), **hands("R", "point"), **arm("L", 10, 15, elbow=60), **arm("L", 40, 70, elbow=40, tag="2"), **arm("R", 30, 60, elbow=50, tag="2"), **arm("L", 0, 50, elbow=30, tag="3"), **arm("R", 0, 50, elbow=30, tag="3")}),
        dict(m="angry", P={**arm("L", 40, 40, elbow=110), **arm("R", 40, 40, elbow=110), **hands("L", "fist"), **hands("R", "fist"), **arm("L", 30, 70, elbow=100, tag="2"), **arm("R", 30, 70, elbow=100, tag="2"), **hands("L", "fist", "2"), **hands("R", "fist", "2"), **arm("L", 20, 50, elbow=90, tag="3"), **arm("R", 20, 50, elbow=90, tag="3"), **hands("L", "fist", "3"), **hands("R", "fist", "3"), "spine": (8, 0, 0)}),
        dict(m="happy", P={**arm("L", 10, 150, elbow=20), **arm("R", 10, 150, elbow=20), **hands("L", "open"), **hands("R", "open"), **arm("L", 10, 110, elbow=20, tag="2"), **arm("R", 10, 110, elbow=20, tag="2"), **hands("L", "open", "2"), **hands("R", "open", "2"), **arm("L", 10, 75, elbow=20, tag="3"), **arm("R", 10, 75, elbow=20, tag="3"), **hands("L", "open", "3"), **hands("R", "open", "3"), "spine": (-6, 0, 0), "head": (-10, 0, 0)}),
        dict(m="wide", P={**arm("L", 30, 40, elbow=120, wrist=-30), **arm("R", 30, 40, elbow=120, wrist=-30), **hands("L", "open"), **hands("R", "open"), **arm("L", 40, 60, elbow=60, tag="2"), **arm("R", 40, 60, elbow=60, tag="2"), **hands("L", "open", "2"), **hands("R", "open", "2"), **arm("L", 20, 40, elbow=40, tag="3"), **arm("R", 20, 40, elbow=40, tag="3"), **hands("L", "claw", "3"), **hands("R", "claw", "3"), "spine": (-8, 0, 0), "head": (-6, 0, 0)}),
        dict(m="sad", P={**arm("R", 50, 10, elbow=100), **hands("R", "grip"), **arm("L", 0, 8, elbow=8), **arm("L", 10, 20, elbow=20, tag="2"), **arm("R", 10, 20, elbow=20, tag="2"), **arm("L", 0, 15, elbow=10, tag="3"), **arm("R", 0, 15, elbow=10, tag="3"), "spine": (12, 0, 0), "head": (18, 0, 8)}),
    ],
    "connors": [
        dict(m="neutral", P={**arm("L", 5, 10, elbow=12)}),
        dict(m="smirk", talk=0.8, P={**arm("L", 40, 30, elbow=70), **hands("L", "open"), "head": (0, 0, -8)}),
        dict(m="angry", mouth="shout", P={**arm("L", 70, 20, elbow=60), **hands("L", "fist"), "spine": (10, 0, 0)}),
        dict(m="happy", mouth="grin", P={**arm("L", 60, 10, elbow=40), **hands("L", "point"), "head": (-6, 10, 0)}),
        dict(m="wide", P={**arm("L", 30, 30, elbow=120), **hands("L", "open"), "spine": (-8, 0, 0)}),
        dict(m="sad", mouth="grit", P={**arm("L", 20, 10, elbow=140, wrist=20), **hands("L", "grip"), "head": (14, 0, 6)}),
    ],
    "lizard": [
        dict(m="neutral", P={**arm("L", 10, 25, elbow=40), **arm("R", 10, 25, elbow=40), **hands("L", "claw"), **hands("R", "claw"), "spine": (14, 0, 0), "head": (-10, 0, 0)}),
        dict(m="smirk", talk=0.7, P={**arm("R", 50, 30, elbow=60), **hands("R", "open"), **arm("L", 10, 25, elbow=40), **hands("L", "claw"), "spine": (12, 0, 0), "head": (-10, 0, 0)}),
        dict(m="angry", mouth="shout", P={**arm("L", 30, 80, elbow=50), **arm("R", 30, 80, elbow=50), **hands("L", "claw"), **hands("R", "claw"), "spine": (4, 0, 0), "head": (-22, 0, 0)}),
        dict(m="happy", mouth="grin", P={**arm("L", 20, 40, elbow=90), **arm("R", 20, 40, elbow=90), **hands("L", "fist"), **hands("R", "fist"), "spine": (10, 0, 0)}),
        dict(m="wide", P={**arm("L", 30, 50, elbow=80), **arm("R", 30, 50, elbow=80), **hands("L", "open"), **hands("R", "open"), "spine": (-4, 0, 0)}),
        dict(m="angry", mouth="grit", P={**arm("L", 40, 30, elbow=60), **arm("R", 40, 30, elbow=60), **hands("L", "claw"), **hands("R", "claw"), "spine": (20, 0, 0), "head": (-14, 0, 0)}),
    ],
    "morbius": [
        dict(m="neutral", P={**arm("L", 5, 10, elbow=10), **arm("R", 5, 10, elbow=10)}),
        dict(m="smirk", talk=0.6, P={**arm("R", 40, 40, elbow=70), **hands("R", "claw"), **arm("L", 40, 40, elbow=70), **hands("L", "claw")}),
        dict(m="angry", mouth="shout", P={**arm("L", 60, 60, elbow=40), **arm("R", 60, 60, elbow=40), **hands("L", "claw"), **hands("R", "claw"), "spine": (12, 0, 0)}),
        dict(m="smirk", mouth="grin", P={**arm("L", 70, 20, elbow=30), **hands("L", "point"), **arm("R", 0, 10, elbow=20)}),
        dict(m="wide", P={**arm("L", 30, 40, elbow=110), **arm("R", 30, 40, elbow=110), **hands("L", "open"), **hands("R", "open")}),
        dict(m="angry", mouth="grit", P={**arm("L", 10, 20, elbow=50), **arm("R", 10, 20, elbow=50), **hands("L", "fist"), **hands("R", "fist"), "head": (8, 0, 0)}),
    ],
}

for who, ch, x in cast:
    st = STATES[who]

    def pose(f, ch=ch, st=st, who=who):
        s = st[f]
        P = {**stand(ch, (0, 0), 0, wide=1.15), **s["P"]}
        if who == "lizard":
            P.update(A.lizard_jaw(ch, s["m"], s.get("talk", 0), s.get("mouth")))
            for i in range(6):
                P[f"tail{i}"] = (-6, 0, 8 * math.sin(i * 0.9))
        return P

    def face(f, ch=ch, st=st):
        s = st[f]
        ch.act(f, mood=s["m"], talk=s.get("talk", 0.0), mouth=s.get("mouth"))

    Animator(ch).bake(0, 5, pose, face)

# camera
cd = bpy.data.cameras.new("cam")
cam = bpy.data.objects.new("cam", cd)
kit._link(cam, None)
sc.camera = cam
if view == "front":
    cam.location, tgt, cd.lens = (0, -9.5, 1.3), (0, 0, 1.1), 40
elif view == "close":
    cam.location, tgt, cd.lens = (0, -5.2, 1.85), (0, 0, 1.7), 45
elif view == "cl":
    cam.location, tgt, cd.lens = (-1.8, -4.6, 1.75), (-1.8, 0, 1.45), 45
elif view == "cr":
    cam.location, tgt, cd.lens = (1.95, -4.9, 1.8), (1.95, 0, 1.5), 45
else:
    cam.location, tgt, cd.lens = (-5.5, -7.5, 1.6), (0.2, 0, 1.2), 40
cam.rotation_mode = "QUATERNION"
cam.rotation_quaternion = (Vector(tgt) - Vector(cam.location)).to_track_quat("-Z", "Y")
cd.dof.use_dof = False
sc.render.filepath = os.path.join(out, view, "")
os.makedirs(out, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, f"look-{view}.blend"))
bpy.ops.render.render(animation=True)
