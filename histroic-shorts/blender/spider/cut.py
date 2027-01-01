# Preview v3 of the Spider-Man variants Short, filmed shot by shot from blender/spider/shotlist.py (run from histroic-shorts/):
#   blender -b --factory-startup -P blender/spider/cut.py -- <roof | street | lab> <out root> [scale % 50] [samples 16] [blur steps 3] [--still] [--only h1,h2]
# One set, opened once; then for every shot in it: its own cards (scripts/spider_cut_takes.py), its own camera, light, rain, sparks and
# splashes, filmed, and cleared away again. Frames go to <root>/fr/####.png under their film frame numbers; --still: the first, the
# middle and the last frame of each shot to <root>/st/<shot>-<1..3>.png.
import importlib
import json
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ARGV, sys.argv = sys.argv, ["film.py", "--", "roofA", "out"]
import film  # (its helpers: keys, gate, erode, and the lab's own machinery; it reads its own arguments, not ours)
sys.argv = ARGV
from film import cards, keys, kit, mats, sets, world
sys.path.insert(0, os.path.join(HERE, "..", "mountain"))
sys.path.insert(0, os.path.join(HERE, "..", "bridge"))
sys.path.insert(0, os.path.join(HERE, "..", "ironman"))
sys.path.insert(0, os.path.join(HERE, "..", "doomspidey"))
SL = importlib.import_module(os.environ.get("SHOTS", "shotlist"))  # (another film: its own list of shots, and the module its sets are in)
FX = getattr(importlib.import_module(SL.SETMOD), "fx", None) if hasattr(SL, "SETMOD") else None  # (a film's own lights and lines for a shot)

A = sys.argv[sys.argv.index("--") + 1:]
STILL = "--still" in A
CLASH = "--clash" in A  # films nothing: says where the set goes THROUGH a card (`clash`)
ONLY = A[A.index("--only") + 1].split(",") if "--only" in A else None
PICK = [int(v) for v in A[A.index("--frames") + 1].split(",")] if "--frames" in A else None  # (only these frames, as the film will have them: a look at a join)
P = [a for i, a in enumerate(A) if not a.startswith("--") and (i == 0 or A[i - 1] not in ("--only", "--frames"))]
SET, OUT = P[0], os.path.abspath(P[1])
SCALE, SPP, STEPS = (int(P[i]) if len(P) > i else d for i, d in ((2, 50), (3, 16), (4, 3)))
TK = os.path.join(film.ROOT, "out", getattr(SL, "FILM", "spider"), "cutst" if STILL else "cut")
SHUTTER = 0.4


def put_card(s, c, Tset):
    d = os.path.join(TK, c["id"])
    if not os.path.exists(d + "/range.json"):
        print("NO CARD", c["id"])
        return None
    drawn, need = json.load(open(d + "/range.json")).get("win"), SL.window(s, c, 0)  # (only what the camera sees is drawn: a wider framing needs its cards again, or their legs end in the air)
    if drawn and need and not CLASH and any(k * (n - o) > 0.1 for k, n, o in zip((-1, -1, 1, 1), need[0], drawn)):
        raise SystemExit(f"CARD {c['id']} was drawn for another framing: SHOTS={SL.__name__} python scripts/spider_cut_takes.py {c['id']} (then its relief)")
    x, y, z, fa = SL.card_pose(s, c)
    at = Vector((x, y, z + 0.02))
    to, kw = at + Vector((math.cos(fa), math.sin(fa), 0)), dict(frame0=s["a"], own=Tset.get("own", "#2A3350"), name=c["id"])
    o = SL.put(c, s, d, at, to, **kw) if hasattr(SL, "put") else cards.card(d, at, to, **kw)  # (a film may have its own surface for a card)
    if not c.get("plain"):
        R = dict(Tset.get("rim", {}))
        if "light" in R:
            R["light"] = bpy.data.objects[R["light"]]
        R.update(s.get("rim", {}))
        cards.rim_from(o, **R)
    a, b = s["a"], s["b"]
    if "tilt" in c:  # (a card that lies down: 90 is flat on its back, its feet toward the camera's side)
        keys(o, "rotation_euler", [(f, -math.radians(c["tilt"](f))) for f in range(a - 1, b + 2)], index=0)
    if "erode" in c:
        film.erode(o, *c["erode"])
    if "fade" in c:
        keys(film.gate(o)[0], "default_value", c["fade"])
    if "mv" in c:
        for i in range(len(c["mv"](a))):
            keys(o, "location", [(f, at[i] + c["mv"](f)[i]) for f in range(a - 1, b + 2)], index=i)
    return o


def aim(s, cam):
    cd = cam.data
    cam.rotation_mode = "QUATERNION"
    last = None
    for f in range(s["a"] - 1, s["b"] + 2):
        p, l, lens, roll = SL.cam_at(s, f)
        r, u, fw = SL.basis(p, l, roll)
        q = Matrix(((r[0], u[0], -fw[0]), (r[1], u[1], -fw[1]), (r[2], u[2], -fw[2]))).to_quaternion()
        if last and last.dot(q) < 0:
            q.negate()
        last = q.copy()
        d = (Vector(l) - Vector(p)).length
        cam.location, cam.rotation_quaternion, cd.lens, cd.dof.focus_distance = p, q, lens, d
        for idb, k in ((cam, "location"), (cam, "rotation_quaternion"), (cd, "lens"), (cd, "dof.focus_distance")):
            idb.keyframe_insert(k, frame=f)
    fh = min(SL.two(s.get("fh", 2)))
    cd.dof.aperture_fstop = s.get("fstop", (1.6 if fh < 1.3 else 2.4) * getattr(SL, "OPEN", 1.0))  # (OPEN: a film may open its lens further, for a softer background)


# ------------------------------------------------------------------ what flies, falls and drips
def bits_mat(name, col, k, alpha=1.0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    N.clear()
    e = N.new("ShaderNodeEmission")
    e.inputs["Color"].default_value, e.inputs["Strength"].default_value = kit.hexc(col), k
    t, mx, out = N.new("ShaderNodeBsdfTransparent"), N.new("ShaderNodeMixShader"), N.new("ShaderNodeOutputMaterial")
    mx.inputs[0].default_value = alpha
    L.new(t.outputs[0], mx.inputs[1])
    L.new(e.outputs[0], mx.inputs[2])
    L.new(mx.outputs[0], out.inputs[0])
    kit.tryset(m, "surface_render_method", "BLENDED" if alpha < 1 else "DITHERED")
    return m


BURST = dict(  # how many, how fast (m a frame), how much up, size, weight, life in frames, [materials]
    puff=(22, 0.022, 0.7, 0.007, 0.0045, 16, [("b-gr1", "#C9A98A", 0.5), ("b-gr2", "#6A5A58", 0.4)]),  # (what a small heavy thing knocks up)
    gravel=(80, 0.055, 0.9, 0.012, 0.0075, 26, [("b-gr1", "#C9A98A", 0.5), ("b-gr2", "#6A5A58", 0.4), ("b-gr3", "#FFB070", 1.2)]),
    water=(130, 0.075, 1.2, 0.008, 0.0095, 22, [("b-w1", "#BFD6EA", 1.5), ("b-w2", "#FFE2A8", 2.6), ("b-w3", "#7E9AB4", 0.8)]),
    spark=(80, 0.085, 0.5, 0.0075, 0.005, 18, [("b-s1", "#FFB347", 9.0), ("b-s2", "#FF6A2A", 7.0), ("b-s3", "#FFF0C0", 10.0)]),
    glass=(110, 0.05, 1.3, 0.010, 0.0085, 24, [("b-g1", "#DDF6FF", 1.6), ("b-g2", "#FF9A2E", 2.4), ("b-g3", "#8FD0E8", 0.9)]),
    gold=(60, 0.045, 1.2, 0.014, 0.008, 24, [("b-o1", "#FFC04A", 2.0), ("b-o2", "#8A6420", 0.7), ("b-o3", "#1A1208", 0.1)]),
    glint=(54, 0.045, 1.2, 0.011, 0.008, 22, [("b-i1", "#FFC04A", 2.2), ("b-i2", "#FFE9B0", 2.6), ("b-i3", "#FFFFFF", 3.0)]),  # (light, by day: nothing dark in it, or it reads as flies)
    petal=(18, 0.030, 1.2, 0.022, 0.0030, 34, [("b-f1", "#FF7FA8", 1.1), ("b-f2", "#FFA2C0", 1.2), ("b-f3", "#FFD23E", 1.1)]),
    ash=(340, 0.09, 1.7, 0.017, 0.0012, 44, [("b-a1", "#CFC6BA", 1.1), ("b-a2", "#8E847A", 0.7), ("b-a3", "#A5443C", 0.9), ("b-a4", "#4E5E94", 0.8)]),
    wood=(70, 0.07, 1.1, 0.026, 0.0085, 30, [("b-p1", "#A9743F", 0.9), ("b-p2", "#5E3C20", 0.5), ("b-p3", "#D9A868", 1.2)]),
    bolt=(90, 0.085, 0.7, 0.0065, 0.003, 15, [("b-z1", "#CFEAFF", 14.0), ("b-z2", "#5AA8FF", 10.0), ("b-z3", "#FFFFFF", 16.0)]),
    zap=(44, 0.040, 0, 0.0065, 0.0008, 11, [("b-z1", "#CFEAFF", 14.0), ("b-z2", "#5AA8FF", 10.0), ("b-z3", "#FFFFFF", 16.0)]),  # (up 0: round the spot in the picture, what a touch gives off)
    chunk=(46, 0.065, 1.0, 0.034, 0.0085, 32, [("b-c1", "#8A7464", 0.5), ("b-c2", "#5A4C46", 0.4), ("b-c3", "#B09070", 0.7)]),
    boulder=(70, 0.20, 1.0, 0.17, 0.018, 40, [("b-m1", "#80604A", 0.8), ("b-m2", "#4E3B30", 0.6), ("b-m3", "#A88868", 0.9)]),
    snow=(240, 0.17, 0.7, 0.10, 0.007, 40, [("b-n1", "#FFFFFF", 1.0), ("b-n2", "#DCE8FA", 0.95)]),
    flake=(60, 0.05, 0.9, 0.016, 0.0042, 30, [("b-n1", "#FFFFFF", 1.0), ("b-n2", "#DCE8FA", 0.95)]),  # (powder, what a boot kicks up)
    lump=(90, 0.11, 0.9, 0.055, 0.0075, 34, [("b-n1", "#FFFFFF", 1.0), ("b-n2", "#DCE8FA", 0.95)]),  # (a snowman)
    clump=(16, 0.075, 0.8, 0.125, 0.0075, 40, [("b-n1", "#FFFFFF", 1.0), ("b-n2", "#DCE8FA", 0.95)]),  # (its big pieces)
    ball=(46, 0.06, 0.8, 0.022, 0.0055, 26, [("b-n1", "#FFFFFF", 1.0), ("b-n2", "#DCE8FA", 0.95)]),  # (a snowball on somebody's head)
    gspark=(80, 0.085, 0.5, 0.0075, 0.005, 18, [("b-y1", "#8CFF5A", 9.0), ("b-y2", "#2BE04A", 7.0), ("b-y3", "#F4FFE6", 11.0)]),
    soot=(160, 0.05, 0.8, 0.012, 0.002, 36, [("b-q1", "#2A2630", 0.3), ("b-q2", "#4A4450", 0.4), ("b-q3", "#1A1620", 0.2), ("b-q4", "#6A6068", 0.5), ("b-s2", "#FF6A2A", 7.0)]),
    corn=(12, 0.024, 1.3, 0.011, 0.0065, 26, [("b-k1", "#FFF3C8", 1.1), ("b-k2", "#F5D67A", 1.0)]),
    steam=(120, 0.06, 0.5, 0.006, 0.004, 24, [("b-t1", "#C6FF4A", 3.0), ("b-t2", "#E8F2EA", 1.2), ("b-t3", "#7CE04A", 2.0)]),
)


CLOD = ("lump", "clump", "ball", "flake", "corn")  # (these are lumps, lit by the place; everything else is a shard that glows a little)


def clod(name, col):
    m = bpy.data.materials.get(name)
    if not m:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        p = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        p.inputs["Base Color"].default_value, p.inputs["Roughness"].default_value = kit.hexc(col), 0.8
        p.inputs["Emission Color"].default_value, p.inputs["Emission Strength"].default_value = kit.hexc(col), 0.12
    return m


def burst(f0, at, kind, s, made, r=0.0, push=(0, 0, 0)):
    """Pieces thrown out of a blow, a landing, a break: each flies its own arc and lies down or goes out. They start at one spot, or all through a ball of radius r (what was standing there); push: the way they are carried."""
    n, v, up, size, g, life, cols = BURST[kind]
    R = random.Random(f"{f0}{kind}{at if r else ''}")
    ms = [clod(c[0] + "-clod", c[1]) for c in cols] if kind in CLOD else [bits_mat(*c) for c in cols]
    toward = Vector(SL.cam_at(s, f0)[0]) - Vector(at)
    toward.z = 0
    toward = toward.normalized() if toward.length > 0.01 else Vector((0, -1, 0))
    for i in range(n):
        k = size * R.uniform(0.35, 1.3)
        me = bpy.data.meshes.new("bit")
        if kind in CLOD:
            bm = bmesh.new()
            bmesh.ops.create_icosphere(bm, subdivisions=2 if k > 0.02 else 1, radius=k)
            for q in bm.verts:
                q.co *= R.uniform(0.86, 1.1)
            bm.to_mesh(me)
            bm.free()
            me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        else:
            me.from_pydata([(-k, 0, -k * 0.6), (k * 0.9, 0.2 * k, -k * 0.4), (k * 0.2, -0.3 * k, k), (0, k * 0.7, 0)], [], [(0, 1, 2), (0, 2, 3), (1, 3, 2), (0, 3, 1)])
        me.materials.append(ms[i % len(ms)])
        o = bpy.data.objects.new("bit", me)
        bpy.context.scene.collection.objects.link(o)
        made.append(o)
        o.visible_shadow = False
        a = R.uniform(0, 2 * math.pi)
        vel = (Vector((math.cos(a), math.sin(a), 0)) + toward * R.uniform(-0.5, 0.6)) * v * R.uniform(0.25, 1.0) + Vector((0, 0, v * up * R.uniform(0.3, 1.2)))
        if not up:
            vel = (Vector((math.cos(a), 0, math.sin(a))) + toward * R.uniform(0, 0.4)) * v * R.uniform(0.3, 1.0)
        vel += Vector(push) * R.uniform(0.4, 1.2)
        spin = Vector((R.uniform(-0.5, 0.5), R.uniform(-0.5, 0.5), R.uniform(-0.5, 0.5)))
        p = Vector(at) + (Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 1))).normalized() * r * R.random() ** (1 / 3) if r else Vector())
        for f in range(f0 - 1, min(s["b"] + 1, f0 + life) + 1):
            t = max(0, f - f0)
            q = p + vel * t + Vector((0, 0, -0.5 * g * t * t))
            fl = s.get("z", 0.0) + 0.02 if kind not in ("spark", "gspark") else -9
            if q.z < fl:
                q.z = fl
            o.location, o.rotation_euler = q, spin * t
            sc_ = 0.0 if f < f0 else max(0.0, 1 - (t / life) ** 3)
            o.scale = (sc_,) * 3
            o.keyframe_insert("location", frame=f)
            o.keyframe_insert("rotation_euler", frame=f)
            o.keyframe_insert("scale", frame=f)


def crates(f0, x0, y0, s, made):
    """The antiques shop's crates, stacked on the pavement from y0 on, behind the plane of the cards (x0), and what a man thrown into them on frame f0 does to them: the top
    one goes up and over and comes down flat behind him, the next one on to the stack beside it, the one under them is shoved, the bottom one hardly moves and holds him."""
    G, K = 0.15, 1.12
    h = 0.35 * K
    lay = [  # x, y, level, turn, then where it goes: a push along the pavement and a turn, or (x, y, level, how high, turns, frames) through the air
        (x0 - 0.46, y0 + 0.50, 0, 0.03, (0.05, 0.03)),
        (x0 - 0.44, y0 + 0.53, 1, -0.06, (0.17, 0.15)),
        (x0 - 0.47, y0 + 0.50, 2, 0.05, (x0 - 0.56, y0 + 1.5, 2, 0.16, 1, 9)),
        (x0 - 0.42, y0 + 0.46, 3, 0.3, (x0 - 1.3, y0 - 0.12, 0, 0.55, 1, 14)),
        (x0 - 0.62, y0 + 1.46, 0, -0.08, (0.04, 0.02)),
        (x0 - 0.60, y0 + 1.43, 1, 0.1, (0.06, -0.05)),
    ]
    for x, y, lv, r, go in lay:
        had = set(bpy.data.objects)
        e = world.gltf("wooden_crate_01", (0, 0, 0), K)
        bpy.context.view_layer.update()
        new = [o for o in bpy.data.objects if o not in had]
        P = [o.matrix_world @ Vector(c) for o in new if o.type == "MESH" for c in o.bound_box]
        e.location = -Vector([(min(p[i] for p in P) + max(p[i] for p in P)) / 2 for i in range(3)])
        o = bpy.data.objects.new("crate", None)
        bpy.context.scene.collection.objects.link(o)
        e.parent = o
        made += new + [o]
        z = G + h * (lv + 0.5)
        for f in range(s["a"] - 1, s["b"] + 2):
            t = max(0, f - f0)
            if len(go) == 2:
                u, rock = 1 - (1 - min(1, t / 8)) ** 3, math.exp(-0.2 * t) * math.sin(t * 0.9)  # shoved, and stopped by its own weight
                o.location = (x - 0.05 * u * (lv > 0), y + go[0] * u, z)
                o.rotation_euler = (0.0, 0.05 * rock * (lv > 0), math.pi / 2 + r + go[1] * u)
            else:
                x1, y1, lv1, up, turns, n = go
                z1 = G + h * (lv1 + 0.5)
                q = min(1.0, t / n)
                late = t - n
                hop = 0.10 * abs(math.sin(late * 0.5)) * math.exp(-0.28 * late) if late > 0 else 0.0
                o.location = (x + (x1 - x) * q, y + (y1 - y) * q, z + (z1 - z) * q * q + 4 * up * q * (1 - q) + hop)
                o.rotation_euler = (0.9 * hop, turns * math.pi * q + 1.2 * hop, math.pi / 2 + r + 0.6 * q)
            o.keyframe_insert("location", frame=f)
            o.keyframe_insert("rotation_euler", frame=f)


def specks(s, made, n, box, size, vel, mat_, seed, tall=1.0, near=0.35, sides=4):
    """Rain, ash or dust in the air: one mesh of little upright quads that face the camera, moving as one (vel, metres a frame)."""
    R = random.Random(seed)
    a, b = s["a"], s["b"]
    p, l, _, _ = SL.cam_at(s, (a + b) // 2)
    p, l = Vector(p), Vector(l)
    fw = (l - p)
    fw.z = 0
    fw.normalize()
    rt = Vector((fw.y, -fw.x, 0))
    W_, Dp, Hh = box
    v, fc = [], []
    drop = Vector(vel) * (b - a + 2)
    way = [Vector(SL.cam_at(s, f)[0]) for f in range(a, b, 4)] if "cam" in s else []  # (a camera that goes places: none right in front of it anywhere on its way)
    for i in range(n):
        dep = near + (Dp - near) * R.random() ** 1.3
        c = p + fw * dep + rt * R.uniform(-W_, W_) * (0.25 + dep / Dp) + Vector((0, 0, R.uniform(-1.2, Hh))) - drop * R.random()
        if any((c - q).length < 0.8 for q in way):
            continue
        k = size * R.uniform(0.5, 1.4)
        w, h = rt * k, Vector((0, 0, k * tall)) + Vector(vel) * 0.0
        j = len(v)
        v += [c - w - h, c + w - h, c + w + h, c - w + h] if sides == 4 else [c + w * math.cos(2 * math.pi * q / sides) + h * math.sin(2 * math.pi * q / sides) for q in range(sides)]
        fc.append(tuple(range(j, j + sides)))
    me = bpy.data.meshes.new("specks")
    me.from_pydata([tuple(x) for x in v], [], fc)
    me.materials.append(mat_)
    o = bpy.data.objects.new("specks", me)
    bpy.context.scene.collection.objects.link(o)
    o.visible_shadow = False
    made.append(o)
    for i in range(3):
        keys(o, "location", [(a - 1, 0.0), (b + 1, vel[i] * (b - a + 2))], index=i)


def rain(s, made, n=900):
    # (the fall is a third of a metre a frame: the box is as tall as what falls through it in the shot, and the blur draws the streaks)
    fall = 0.34 * (s["b"] - s["a"] + 2)
    d = max(SL.two(s.get("fh", 2))) * max(SL.two(s.get("lens", 24))) / 24
    specks(s, made, int(n * (4 + fall) / 8), (3.2, 11.0, 4.0 + fall), 0.0024, (0.012, 0.0, -0.34), bits_mat("rain", "#BFD2E6", 0.9, 0.3), s["n"], tall=28.0, near=max(1.1, min(d + 0.2, 1.8)))  # (none across a face in a close shot)


# ------------------------------------------------------------------ light that belongs to one shot
def key_light(s, col, k, side=-1, up=0.9, made=None):
    """A lamp on whoever the shot is about: up and to one side of the camera, as strong as the distance needs."""
    p, l, _, _ = SL.cam_at(s, (s["a"] + s["b"]) // 2)
    p, l = Vector(p), Vector(l)
    v = p - l
    v.z = 0
    d = max(1.0, min(3.2, 1.1 * max(SL.two(s.get("fh", 2)))))
    v = v.normalized() if v.length > 1e-3 else Vector((0, -1, 0))
    v = Matrix.Rotation(math.radians(48 * side), 3, "Z") @ v
    at = l + v * d + Vector((0, 0, up * d * 0.7))
    o = world.light("AREA", at, l, col, k * d * d, 0.5 * d, "shot-key", False)
    made.append(o)
    return o


class Look:
    """Values changed for one shot and put back after it (their keys too)."""

    def __init__(self):
        self.old = []

    def set(self, idb, path, v):
        self.old.append((idb, path, getattr(idb, path)))
        setattr(idb, path, v)

    def ramp(self, idb, path, pts):
        self.old.append((idb, path, getattr(idb, path)))
        keys(idb, path, pts, ease=True)
        self.old[-1] += (True,)

    def back(self):
        for idb, path, v, *k in reversed(self.old):
            if k:
                own = idb.id_data
                if own.animation_data:
                    own.animation_data_clear()
            setattr(idb, path, v)
        self.old = []


def clash(s, cs, crate, step=0.04):
    """The owner on v5's first still: "he is phasing through it be careful" (Noir came down through the shop's awning). A card is a flat
    sheet, so whatever crosses its plane inside the drawing goes through the man: a net of short rays IN the plane, from one drawn point
    to the next, against the set (and the crates' boxes, which move). The ground he stands on does not count."""
    import numpy as np
    from mathutils.bvhtree import BVHTree
    sc, bad = bpy.context.scene, {}
    sc.frame_set(s["a"])  # (what is hidden is not there)
    P = [o.matrix_world @ Vector(c) for o in cs for c in o.bound_box]
    lo, hi = (np.array([f(p[i] for p in P) for i in range(3)]) for f in (min, max))
    V, F, own, n = [], [], [], 0
    for o in bpy.data.objects:
        if o.type != "MESH" or o in cs or o in crate or o.get("moves") or o.name.startswith(("b-", "rain", "mote", "crate", "haze", "grass", "bit")) or not o.data.polygons or o.hide_render:
            continue
        B = np.array([o.matrix_world @ Vector(c) for c in o.bound_box])
        if (B.max(0) < lo - 0.4).any() or (B.min(0) > hi + 0.4).any():
            continue
        me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
        v = np.empty(len(me.vertices) * 3)
        me.vertices.foreach_get("co", v)
        M = np.array(o.matrix_world)
        v = v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
        me.calc_loop_triangles()
        t = np.empty(len(me.loop_triangles) * 3, int)
        me.loop_triangles.foreach_get("vertices", t)
        t = t.reshape(-1, 3)
        k = ((v[t].max(1) > lo - 0.1) & (v[t].min(1) < hi + 0.1)).all(1)
        V.append(v), F.append(t[k] + n), own.extend([o.name] * int(k.sum()))
        n += len(v)
    tree = BVHTree.FromPolygons(np.concatenate(V).tolist(), np.concatenate(F).tolist(), all_triangles=True) if V else None
    for f in range(s["a"], s["b"]):
        sc.frame_set(f)
        boxes = [(o.name, BVHTree.FromPolygons([o.matrix_world @ v.co for v in o.data.vertices], [p.vertices[:] for p in o.data.polygons])) for o in bpy.data.objects if o.type == "MESH" and o.get("moves") and not o.hide_render]
        for o in crate:
            if o.type == "MESH":
                q = [o.matrix_world @ Vector(c) for c in o.bound_box]
                boxes.append((o.name, BVHTree.FromPolygons(q, [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6), (1, 2, 6, 5), (0, 3, 7, 4)])))
        for o in cs:
            d = os.path.join(TK, o.name.split(".")[0])
            im = bpy.data.images.load(os.path.join(d, f"card-{f - s['a'] + 1:04d}.png"))
            w, h = im.size
            a = np.empty(w * h * 4, "float32")
            im.pixels.foreach_get(a)
            bpy.data.images.remove(im)
            a = a.reshape(h, w, 4)[:, :, 3] > 0.5
            c0, c1, _, c3 = (o.matrix_world @ v.co for v in o.data.vertices)
            nx, ny = (min(320, max(2, int(L / step))) for L in ((c1 - c0).length, (c3 - c0).length))  # (a giant's card is tens of metres: a 4 cm net over it took a quarter of an hour a shot)
            on = lambda i, j: i < nx and j < ny and a[int((j + 0.5) / ny * h), int((i + 0.5) / nx * w)]
            pt = lambda i, j: c0 + (c1 - c0) * ((i + 0.5) / nx) + (c3 - c0) * ((j + 0.5) / ny)
            for i in range(nx):
                for j in range(ny):
                    if not on(i, j):
                        continue
                    for i2, j2 in ((i + 1, j), (i, j + 1)):
                        if on(i2, j2):
                            p, e = pt(i, j), pt(i2, j2) - pt(i, j)
                            for name, t in ([(None, tree)] if tree else []) + boxes:
                                loc, nor, idx, _ = t.ray_cast(p, e.normalized(), e.length)
                                if loc and not (name is None and nor.z > 0.7 and loc.z < 0.3):
                                    bad.setdefault((o.name, name or own[idx]), []).append((f, tuple(round(x, 2) for x in loc)))
    for (c, what), L in bad.items():
        print(f"CLASH {s['n']}: {c} through {what}, {len({q[0] for q in L})} frames ({L[0][0]}-{L[-1][0]}), {len(L)} places, first at {L[0][1]}")
    print("CLASH", s["n"], "total:", len({q[0] for L in bad.values() for q in L}), "frames", flush=True)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = kit.S["sc"] = bpy.context.scene
    Tset = sets.SETS[SET]()
    world.eevee(SPP, SCALE)
    ee = sc.eevee
    kit.tryset(ee, "motion_blur_max", 160)
    sc.render.use_motion_blur, sc.render.motion_blur_shutter, sc.render.motion_blur_position = not STILL, SHUTTER, "START"
    if SET == "lab":
        film.lab()["extra"]()
    # the camera's own bright windows and lamps bleed a little (the comp does the rest)
    bgs = [n for n in sc.world.node_tree.nodes if n.type == "BACKGROUND"]
    for s in SL.SHOTS:
        if s["set"] != SET or (ONLY and s["n"] not in ONLY):
            continue
        a, b = s["a"], s["b"]
        if PICK and not any(a <= f < b for f in PICK):
            continue
        sc.render.motion_blur_shutter = s.get("shutter", SHUTTER)
        kit.tryset(ee, "motion_blur_steps", max(STEPS, getattr(SL, "BLUR", 0)) if s.get("shutter", 0) > SHUTTER or "cam" in s or "path" in s else STEPS)  # (a film may ask for more copies where something is fast)
        if s.get("steps"):  # (a shot that flies through snow: at five copies a flake was a row of dots)
            kit.tryset(ee, "motion_blur_steps", s["steps"])
        go = a  # (a run that was stopped goes on at the first frame that is not there)
        if not STILL and not ONLY and not CLASH and not PICK:
            go = next((f for f in range(a, b) if not os.path.exists(os.path.join(OUT, "fr", f"{f:04d}.png"))), b)
            if go == b:
                continue
        had = set(bpy.data.objects)
        made, look = [], Look()
        cd = bpy.data.cameras.new("c")
        cd.clip_start, cd.clip_end, cd.sensor_fit, cd.sensor_height = 0.05, 12000, "VERTICAL", 24.0
        cd.dof.use_dof = True
        cam = bpy.data.objects.new("c", cd)
        sc.collection.objects.link(cam)
        sc.camera = cam
        aim(s, cam)
        cs = [o for o in (put_card(s, c, Tset) for c in s["cards"]) if o]
        for f0, at, kind, *r in s.get("burst", ()):
            burst(f0, at, kind, s, made, *r)
        if FX and "fx" in s:
            FX(s)
        crate = []
        if "crates" in s:
            crates(*s["crates"], s, crate)
            made += crate
        if CLASH and cs:
            clash(s, cs, crate)
        ob = bpy.data.objects
        if "keys" in Tset:  # (a set that brings its own lamps for whoever the shot is about, and its own dust)
            for a_ in [] if min(SL.two(s["fh"])) > 10 else Tset["dim" if s.get("dim") else "keys"]:  # (none in a picture this wide: it would light the hill behind him)
                for q in [s] + [z for z in SL.SHOTS if z["n"] == s.get("lit_as")]:  # (a long take that ends where another begins has that one's lamps as well: no jump in the light on the cut)
                    key_light(q, *a_, made=made)
            if Tset.get("rain"):
                rain(s, made, 420)
            specks(s, made, 170, (1.8, 6.0, 3.0), 0.0030, (0.004, 0.0, -0.006), bits_mat("mote", Tset["mote"], 1.0, 0.5), s["n"], tall=1.0, near=1.3)
            if Tset.get("flakes"):  # (it snows)
                specks(s, made, int(300 * Tset["flakes"]), (2.6, 8.0, 3.2), 0.0085, (0.004, 0.0, -0.022), bits_mat("flake", "#FFFFFF", 1.0, 0.9), s["n"] + "f", tall=1.0, near=1.0, sides=9)
        elif SET == "street":
            rain(s, made)
            key_light(s, "#FFC890", 40, -1, made=made)
            key_light(s, "#5C8CFF", 22, 1.3, 0.5, made=made)
        elif SET == "roof" and s.get("night"):
            n0 = a + 26
            for bg in bgs:
                look.ramp(bg.inputs["Strength"], "default_value", [(a - 1, bg.inputs["Strength"].default_value), (n0, 0.05), (b + 1, 0.05)])
            for m in bpy.data.materials:
                if m.node_tree and "air" in m.node_tree.nodes:
                    look.ramp(m.node_tree.nodes["air"].inputs["Strength"], "default_value", [(a - 1, 1.0), (n0, 0.1), (b + 1, 0.1)])
            for nm, to in (("sun", 0.5), ("key", 30.0), ("fill", 210.0), ("door-lamp", 260.0)):
                look.ramp(ob[nm].data, "energy", [(a - 1, ob[nm].data.energy), (n0, to), (b + 1, to)])
            rain(s, made, 1100)
            key_light(s, "#8FB0FF", 20, -1, made=made)
            key_light(s, "#5E7CFF", 16, 1.3, 0.4, made=made)
        elif SET == "roof":
            key_light(s, "#FFB37A", 34, -1, made=made)
            key_light(s, "#6E8CFF", 22, 1.3, 0.4, made=made)
            hook = s["n"] in ("h1", "h2", "h3", "h4", "w2")
            specks(s, made, 260 if hook else 90, (1.6, 5.0, 3.0), 0.0032, (0.016, 0.0, 0.006), bits_mat("mote", "#FFB27A", 1.0, 0.6), s["n"], tall=1.0)
        else:
            if s["cards"]:  # (a shot of the screens alone lights itself)
                key_light(s, "#FFD2A0", 38, -1, made=made)
                key_light(s, "#8E7CFF", 20, 1.3, 0.4, made=made)
            if s.get("red"):  # the machine has been told something it should not have been: the room goes red, and beats
                for o in ob:
                    if o.type == "LIGHT" and (o.name.startswith("ceil") or o.name in ("key", "strip-1", "strip1")):
                        look.set(o.data, "energy", o.data.energy * 0.18)
                r = world.light("AREA", Vector(s["look"]) + Vector((1.6, -2.4, 1.6)), s["look"], "#FF2418", 200, 1.6, "alarm", False)
                made.append(r)
                for f in range(a - 1, b + 2):
                    r.data.energy = (1.0 if s["cards"] else 0.12) * (60 + 420 * max(0.0, math.sin((f - SL.rg) * 2 * math.pi / 15)) ** 1.5)
                    r.data.keyframe_insert("energy", frame=f)
        if CLASH:
            pass
        elif STILL:
            step = max(1, (b - 1 - a) // 2)
            for i in range(3):
                f = a + i * step
                for o in cs:
                    for n in o.data.materials[0].node_tree.nodes:
                        if n.type == "TEX_IMAGE":
                            n.image_user.frame_start, n.image_user.frame_offset = f, i
                sc.frame_set(f)
                sc.render.filepath = os.path.join(OUT, "st", f"{s['n']}-{i + 1}.png")
                bpy.ops.render.render(write_still=True)
        elif PICK:
            for f in (f for f in PICK if a <= f < b):
                sc.frame_set(f)
                sc.render.filepath = os.path.join(OUT, "fr", f"{f:04d}.png")
                bpy.ops.render.render(write_still=True)
        else:
            sc.frame_start, sc.frame_end = go, b - 1
            sc.render.filepath = os.path.join(OUT, "fr") + os.sep
            bpy.ops.render.render(animation=True)
        look.back()
        imgs = {n.image for o in cs for n in o.data.materials[0].node_tree.nodes if n.type == "TEX_IMAGE"}
        for o in set(bpy.data.objects) - had:
            bpy.data.objects.remove(o, do_unlink=True)
        for im in imgs:
            bpy.data.images.remove(im)
        bpy.ops.outliner.orphans_purge(do_recursive=True)
        print("SHOT", s["n"], a, b, flush=True)
    print("FILMED", SET, flush=True)


main()
