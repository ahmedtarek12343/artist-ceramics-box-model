# The bite for v7: Morbius comes up BEHIND the standing Lizard and bites the left side of his neck, both faces toward
# the camera. A random search over both poses (Lizard at the origin facing -Y) that wants: no triangles crossing, the
# mouth on the neck, and the camera's rays to his mouth and both eyes not blocked (the v6 bite was clean but hidden).
#   blender -b -P blender/arms/probes/solve_bite7.py -- <iters> <seed> <out.json> [start.json] [render dir]
import json, math, os, random, re, sys
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "..", "lib"), os.path.join(HERE, ".."), os.path.join(HERE, "..", "shots")]
argv = sys.argv[sys.argv.index("--") + 1:]
ITERS, SEED, OUT = int(argv[0]), int(argv[1]), argv[2]
START = json.load(open(argv[3])) if len(argv) > 3 and argv[3] != "-" else {}
RD = argv[4] if len(argv) > 4 else None
random.seed(SEED)
bpy.ops.wm.read_factory_settings(use_empty=True)
import kit
kit.S.update(sc=bpy.context.scene, ink=True, ph=False, quality="low", look="night")
import cast_arms as A
from cast3d import Animator, stand, arm, fingers
from v4common import _bvh, _parts, _ink, on_bone

sc = bpy.context.scene
mb, lz = A.Morbius(), A.Lizard()
lz.rig.ob.data.bones["head"].inherit_scale = "NONE"
_ink([mb, lz], False)
if ITERS:  # coarser meshes for the search; a run with 0 iterations checks the real ones
    for ch in (mb, lz):
        for o in _parts(ch):
            for md in o.modifiers:
                if md.type == "SUBSURF":
                    md.levels = min(md.levels, 1)

# name: (start, step, low, high)
SPACE = dict(
    lhip=(-0.3, 0.08, -0.55, -0.05), lsp=(14, 6, -5, 35), lch=(4, 5, -10, 20), lnx=(0, 6, -20, 25), lhx=(-4, 7, -25, 20), lhy=(-38, 8, -60, 0), lhz=(14, 7, -5, 35), lneck=(1.25, 0.08, 1.0, 1.4),
    lshz=(0, 6, -25, 25), lshx=(0, 6, -25, 25),
    x=(0.3, 0.06, 0.05, 0.6), y=(0.5, 0.06, 0.25, 0.8), yaw=(-20, 10, -70, 40), hz=(-0.12, 0.06, -0.5, 0.0), hips=(10, 7, -10, 40),
    sx=(28, 7, 0, 60), sy=(0, 7, -30, 30), sz=(0, 6, -25, 25), cx=(10, 6, -10, 35), cy=(0, 7, -30, 30), cz=(0, 6, -25, 25),
    nx=(0, 4, -8, 16), ny=(0, 4, -12, 12), nz=(0, 4, -12, 12), hx=(0, 5, -8, 16), hy=(0, 5, -12, 12), hz_=(0, 5, -14, 14))


def lz_bite(p):
    P = stand(lz, (0, 0), 0, wide=1.35, step=0.1)
    P["hip_z"] = p["lhip"]
    P["spine"], P["chest"], P["neck"], P["head"] = (p["lsp"], 0, 0), (p["lch"], 0, 0), (p["lnx"], 0, 0), (p["lhx"], p["lhy"], p["lhz"])
    P["shoulder.L"] = (p["lshx"], 0, p["lshz"])
    P["jaw"] = (6, 0, 0)
    for side in "LR":
        P.update(arm(side, 20, 50, 0, 60, 0))
        P.update(fingers(side, c=0.55, s=0.9, t=0.6))
    for i in range(6):
        P[f"tail{i}"] = (0, 0, 24)  # swung to his right, away from Morbius
    return P


def mb_bite(p):
    P = stand(mb, (p["x"], p["y"]), p["yaw"], wide=1.3, step=0.15)
    P["hip_z"] = p["hz"]
    P["hips"] = (p["hips"], 0, 0)
    P["spine"], P["chest"] = (p["sx"], p["sy"], p["sz"]), (p["cx"], p["cy"], p["cz"])
    P["neck"], P["head"] = (p["nx"], p["ny"], p["nz"]), (p["hx"], p["hy"], p["hz_"])
    for side in "LR":
        P.update(arm(side, -10, 45, 0, 70, 0))
        P.update(fingers(side, c=0.55, s=0.9, t=0.6))
    return P


HAIR, COL = r"^(hair\d+[ab]|lock-?\d+[ab]|top\d+)$", r"^(collar|lining)$"
CAM = Vector((0.5, -1.35, 0.12))  # the camera from the neck: in front, a little to his left
last = {}


def evaluate(p, detail=False):
    Animator(mb).bake(1, 1, lambda f: mb_bite(p))
    lk = tuple(round(v, 5) for k, v in p.items() if k.startswith("l"))
    if last.get("k") != lk:
        Animator(lz).bake(1, 1, lambda f: lz_bite(p))
        lz.rig.ob.pose.bones["neck"].scale = (1, p["lneck"], 1)
    sc.frame_set(1)
    dg = bpy.context.evaluated_depsgraph_get()
    if last.get("k") != lk:
        last.update(k=lk, T=_bvh(_parts(lz), dg), N=_bvh(_parts(lz, r"^neck$"), dg))
    LT, lo = last["T"]
    MT, mo = _bvh(_parts(mb), dg)
    ta = math.radians(62)  # where on the neck: round from the front to his left
    tgt, nrm = last["N"][0].find_nearest(on_bone(lz, "neck", (0.25 * math.sin(ta), 0.0, 0.25 * math.cos(ta)), 0.5))[:2]
    mouth = mb.face["mouth"].matrix_world.translation.copy()
    miss = (mouth - tgt).length
    what = {}
    hits = 0
    for a, b in MT.overlap(LT):
        k = (mo[a][8:], lo[b][7:])
        what[k] = what.get(k, 0) + 1
        hits += 1
    ha, hb = _bvh(_parts(mb, HAIR), dg)[0], _bvh(_parts(mb, COL), dg)[0]
    selfh = len(ha.overlap(hb))
    cam = tgt + CAM
    hid = {}
    for nm in ("mouth", "eyeL", "eyeR"):
        q = mb.face[nm].matrix_world.translation
        q = q + (cam - q).normalized() * 0.03  # just off the skin
        d = (cam - q)
        for who, T in (("lz", LT), ("mb", MT)):
            if T.ray_cast(q, d.normalized(), d.length)[0] is not None:
                hid[f"{nm}:{who}"] = 1
    face = (mb.rig.ob.matrix_world.to_3x3() @ mb.rig.ob.pose.bones["head"].matrix.to_3x3() @ Vector((0, 0, 1))).normalized()
    look = face.dot((cam - mouth).normalized())
    cost = hits + selfh + 2500 * max(0.0, miss - 0.025) + 90 * len(hid) + 250 * max(0.0, 0.35 - look)
    cost += 0.4 * sum(abs(p[k]) for k in ("sy", "sz", "cy", "cz")) + 0.3 * abs(p["lhy"] + 35)
    if detail:
        return cost, dict(hits=hits, self=selfh, miss=round(miss, 3), hid=sorted(hid), look=round(look, 2), top=sorted(what.items(), key=lambda t: -t[1])[:6])
    return cost


best = {k: v[0] for k, v in SPACE.items()}
best.update({k: v for k, v in START.items() if k in SPACE})
bc = evaluate(best)
print("START", round(bc, 1), evaluate(best, True)[1], flush=True)
for it in range(ITERS):
    cand = dict(best)
    sc_ = 1.3 - 1.05 * it / max(1, ITERS)
    for k in random.sample(list(SPACE), random.choice((1, 2, 3, 4))):
        _, st, lo_, hi_ = SPACE[k]
        cand[k] = min(hi_, max(lo_, cand[k] + random.gauss(0, st * sc_)))
    cc = evaluate(cand)
    if cc < bc:
        best, bc = cand, cc
c, d = evaluate(best, True)
print("BEST", SEED, round(c, 1), d, flush=True)
json.dump(dict({k: round(v, 4) for k, v in best.items()}, _cost=round(c, 1)), open(OUT, "w"))
if RD:
    os.makedirs(RD, exist_ok=True)
    _ink([mb, lz], True)
    evaluate(best)
    for ch, m in ((mb, "shout"), (lz, "grit")):
        ch.act(1, mood="angry", mouth=m)
    tgt = on_bone(lz, "neck", u=0.5)
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 360, 640, 100
    w = bpy.data.worlds.new("w")
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.2, 0.3, 0.5, 1)
    for i, (off, lens) in enumerate(((CAM, 32), (Vector((0.1, -1.4, 0.1)), 32), (Vector((0.9, -1.1, 0.15)), 32), (Vector((0.6, -2.9, 0.1)), 26))):
        cam.location = tgt + off
        cam.rotation_euler = (tgt - cam.location).to_track_quat("-Z", "Y").to_euler()
        cam.data.lens = lens
        sc.render.filepath = os.path.abspath(os.path.join(RD, f"s{SEED}-{i}.png"))
        bpy.ops.render.render(write_still=True)
