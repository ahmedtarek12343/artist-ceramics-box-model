# Look test: Drake and the clay soldiers in the pit, by a red flare and a cold shaft of moon.
# blender -b -P blender/drake/look.py -- <out dir> [views|all] [pct=100] [spp=32]
import math, os, sys
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "lib"), os.path.join(HERE, "..", "pompeii"), HERE]
import kit
import cast3d as C
from cast3d import arm, fingers, HANDS, stand, Animator

a = sys.argv[sys.argv.index("--") + 1:]
out = os.path.abspath(a[0])
opts = dict(o.split("=", 1) for o in a[1:] if "=" in o)
VIEWS = {  # name: (camera, target, lens)
    "drake": ((-1.2, -0.7, 1.3), (0.1, 3.4, 1.25), 28),
    "face": ((0.05, 2.25, 1.6), (0.02, 3.4, 1.58), 42),
    "hall": ((0.9, -1.6, 2.75), (0.0, 10.0, 0.9), 19),
    "army": ((0.15, 4.9, 1.65), (-0.25, 7.0, 1.6), 30),
    "trap": ((-0.2, -0.7, 1.15), (-1.55, 0.85, 1.2), 30),
    "back": ((-1.1, 5.3, 1.25), (0.0, 3.4, 1.05), 30),
    "head34": ((-0.6, 2.75, 1.7), (0.0, 3.4, 1.6), 50),
    "headback": ((0.5, 4.15, 1.78), (0.0, 3.4, 1.6), 50),
    "neck": ((0.08, 2.75, 1.5), (0.02, 3.4, 1.46), 55),
    "upper": ((-0.35, 2.3, 1.45), (0.03, 3.4, 1.38), 32),
    "headfront": ((0.0, 2.3, 1.72), (0.0, 3.4, 1.7), 50),
    "upperback": ((0.45, 4.5, 1.5), (0.0, 3.4, 1.35), 32),
}
views = a[1].split(",") if len(a) > 1 and "=" not in a[1] and a[1] != "all" else list(VIEWS)
kit.S.update(f0=0, f1=1, quality="preview", out=out, shot="look", norender=False, ink=False)
sc = kit.setup(samples=int(opts.get("spp", 32)))
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1080, 1920, int(opts.get("pct", 100))
kit.tryset(sc.render, "use_motion_blur", False)
import tomb
tomb.build()
tomb.light()
C.RIM = ("#A8BEF0", (0.15, 0.8, 0.6), 0.55)  # the moon down the hole, behind and above
import cast_drake as D

H_ = lambda side, k: fingers(side, **HANDS[k])
dr = D.Drake()
# the flare in his left fist: a red stick through the curled fingers, the burning end out front, its light with it
wr, hd = dr.bone_pts("hand.L")
c = Vector((wr.x - 0.012, 0, hd.z - 0.012))
stick = C.limb(dr.P("flare"), c + Vector((0, 0.05, 0)), c + Vector((0, -0.13, 0)), 0.016, 0.016, C.toon("dr-flare", "#B8322A"), n=10, ink=0.004, sub=1)
dr.rig.attach(stick, "hand.L")
tip = c + Vector((0, -0.135, 0))
burn = C.limb(dr.P("flame"), tip, tip + Vector((0, -0.05, 0.005)), 0.017, 0.004, kit.emissive("dr-flame", "#FF6A40", 30.0), n=10, ink=0.0, sub=1)
dr.rig.attach(burn, "hand.L")
lt = bpy.data.lights.new("flare-light", "POINT")
lt.energy, lt.color, lt.shadow_soft_size = 80, kit.hexc("#FF7A4C")[:3], 0.04
lo = bpy.data.objects.new("flare-light", lt)
kit._link(lo, None)
lo.location = tip + Vector((0, -0.06, 0.02))
dr.rig.attach(lo, "hand.L")
pose = {**stand(dr, (0.0, 3.4), -16, wide=1.2, step=-0.06), **arm("L", *[float(x) for x in opts.get("flare", "30,75,0,40,0").split(",")]), **H_("L", "grip"), **arm("R", fwd=-4, out=16, elbow=26), **H_("R", "grip"),
        "spine": (4, 0, -6), "head": (-6, 0, 16)}
Animator(dr).bake(0, 1, lambda f: pose, lambda f: dr.act(f, mood="smirk", gaze=(1.2, 0.3)))
rows = [(-1.05, -0.35, 0.35, 1.05), (-1.05, -0.35, 0.35, 1.05)]
for r, y in enumerate((6.6, 8.1) if opts.get("army", "1") == "1" else ()):
    for k, x in enumerate(rows[r]):
        sp = D.ARMY[(4 * r + k) % len(D.ARMY)]
        so = D.Soldier(f"clay{r}{k}", **sp)
        P = {**stand(so, (x, y), 0, wide=1.25), **arm("L", 4, 8, elbow=10), **H_("L", "relax"), **arm("R", 14, 10, elbow=70), **H_("R", "fist")}
        Animator(so).bake(0, 1, lambda f, P=P: P, lambda f, so=so: so.act(f, mood="neutral", mouth="line"))
cd = bpy.data.cameras.new("cam")
cam = bpy.data.objects.new("cam", cd)
kit._link(cam, None)
sc.camera = cam
cd.clip_end, cd.sensor_fit, cd.sensor_height = 500, "VERTICAL", 24
cam.rotation_mode = "QUATERNION"
os.makedirs(out, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, "look.blend"))
sc.frame_set(0)
for v in views:
    at, tgt, lens = VIEWS[v]
    cam.location, cd.lens = at, lens
    cam.rotation_quaternion = (Vector(tgt) - Vector(at)).to_track_quat("-Z", "Y")
    sc.render.filepath = os.path.join(out, f"{v}.png")
    bpy.ops.render.render(write_still=True)
    print("LOOK", v)
