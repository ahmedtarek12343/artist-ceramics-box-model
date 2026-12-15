# Bite pose, second method: Morbius' head is put on the throat in a clean orientation first (head search); his spine
# reaches it by IK (spine, chest, neck, head); only where he kneels (pelvis, feet, the free hand) is searched.
# env LZOV nx:hx:hy, TANG, NU, LZARM (R arm override fwd:out:elbow), RENDER dir. args: frame iters seed out.json [start.json]
import bpy, sys, os, math, random, re, json
from mathutils import Vector, Quaternion, Matrix
from mathutils.bvhtree import BVHTree
argv = sys.argv[sys.argv.index("--") + 1:]
F, ITERS, SEED, OUT = int(argv[0]), int(argv[1]), int(argv[2]), argv[3]
START = json.load(open(argv[4])) if len(argv) > 4 else None
random.seed(SEED)
sc = bpy.context.scene; sc.frame_set(F)
rig = lambda p: [o for o in bpy.data.objects if o.type == "ARMATURE" and o.name.startswith(p)][0]
mb, lz = rig("morbius"), rig("lizard")
parts = lambda ob, pat=None: [o for o in bpy.data.objects if o.parent == ob and o.type == "MESH" and (pat is None or re.match(pat, o.name[len(ob.name) + 1:]))]
Dv = Vector((0.651, 0.759, 0)); Sv = Vector((-0.759, 0.651, 0)); Uv = Vector((0, 0, 1))
LZF = os.environ.get("LZFRAME")
if LZF:
    sc.frame_set(int(LZF))
lz.animation_data.action = None
sc.frame_set(F)
OV = os.environ.get("LZOV")
if OV:
    ov = [float(x) for x in OV.split(":")] + [0.0]
    nx, hx, hy, hz_ = ov[:4]
    lz.pose.bones["neck"].rotation_euler = (math.radians(nx), 0, 0)
    lz.pose.bones["head"].rotation_euler = (math.radians(hx), math.radians(hy), math.radians(hz_))
SIT = os.environ.get("LZSIT")
if SIT:  # knocked down sitting: hips dropped, feet forward (knees up), the torso upright
    drop, fwd_, sp_ = (float(x) for x in SIT.split(":"))
    lrest = {b.name: b.matrix_local.copy() for b in lz.data.bones}
    lz.pose.bones["hips"].location = lz.pose.bones["hips"].location + lrest["hips"].to_3x3().inverted() @ (lz.matrix_world.to_3x3().inverted() @ Vector((0, 0, -drop)))
    for side in "LR":
        pb_ = lz.pose.bones[f"foot_ik.{side}"]
        pb_.location = pb_.location + lrest[f"foot_ik.{side}"].to_3x3().inverted() @ (lz.matrix_world.to_3x3().inverted() @ (Vector((0.651, 0.759, 0)) * fwd_))
    lz.pose.bones["spine"].rotation_euler = (math.radians(sp_), 0, 0); lz.pose.bones["chest"].rotation_euler = (0, 0, 0)
    for nm in ("tail0", "tail1"):
        if nm in lz.pose.bones: lz.pose.bones[nm].rotation_euler = (math.radians(-60 if nm == "tail0" else -10), 0, 0)
RC = os.environ.get("LZREC")
if RC:  # reclined: spine, chest, neck, head x, head turn, L arm fwd/out/elbow, R arm fwd/out/elbow
    sp_, ch_, nx, hx, hy, Lf, Lo, Le, Rf, Ro, Re = (float(x) for x in RC.split(":"))
    Rd = lambda *a: tuple(math.radians(x) for x in a)
    pb_ = lz.pose.bones
    pb_["spine"].rotation_euler = Rd(sp_, 0, 0); pb_["chest"].rotation_euler = Rd(ch_, 0, 0)
    pb_["neck"].rotation_euler = Rd(nx, 0, 0); pb_["head"].rotation_euler = Rd(hx, hy, 0)
    pb_["upperarm.L"].rotation_euler = Rd(-Lf, 0, -Lo); pb_["forearm.L"].rotation_euler = Rd(-Le, 0, 0)
    pb_["upperarm.R"].rotation_euler = Rd(-Rf, 0, Ro); pb_["forearm.R"].rotation_euler = Rd(-Re, 0, 0)
NK = float(os.environ.get("LZNECK", "1.0"))
if NK != 1.0:  # the throat stretched as the head goes back (the head itself keeps its size)
    lz.data.bones["head"].inherit_scale = "NONE"
    lz.pose.bones["neck"].scale = (1.0, NK, 1.0)
    print("LZKIDS", [b.name for b in lz.data.bones["neck"].children], [b.name for b in lz.data.bones["head"].children])
AR = os.environ.get("LZARM")
if AR:  # the Lizard's right arm, as arm(): fwd, out, elbow
    fw, ou, el = (float(x) for x in AR.split(":"))
    lz.pose.bones["upperarm.R"].rotation_euler = (math.radians(-fw), 0, math.radians(ou))
    lz.pose.bones["forearm.R"].rotation_euler = (math.radians(-el), 0, 0)
CK = float(os.environ.get("COLK", "1.0"))
for o in parts(mb, r"^(collar|lining)$"):
    o.scale = (CK, CK, 1.0)
for ob in (mb, lz):
    for o in parts(ob):
        for md in o.modifiers:
            if md.name == "ink":
                md.show_viewport = False
dg = bpy.context.evaluated_depsgraph_get(); dg.update()
def bvh(objs):
    V, P, own = [], [], []
    for o in objs:
        eo = o.evaluated_get(dg); me = eo.to_mesh(); M = eo.matrix_world; b = len(V)
        V.extend(M @ v.co for v in me.vertices); me.calc_loop_triangles()
        for lt in me.loop_triangles:
            P.append([b + i for i in lt.vertices]); own.append(o.name)
        eo.to_mesh_clear()
    return (BVHTree.FromPolygons(V, P) if P else None), own, V
def on_bone(ob, bone, local=(0, 0, 0), u=0.0):
    pb = ob.pose.bones[bone]
    return ob.matrix_world @ (pb.matrix @ Vector((local[0], pb.length * u + local[1], local[2])))
LZFREE = bool(os.environ.get("LZFREE"))
LZB = {nm: tuple(lz.pose.bones[nm].rotation_euler) for nm in ("spine", "chest", "neck", "head", "upperarm.R", "shoulder.R")}
LT, lown, _ = bvh(parts(lz))
def inside(p):
    loc, n, i, d = LT.find_nearest(p)
    return loc is not None and (p - loc).dot(n) < 0
TA = math.radians(float(os.environ.get("TANG", "15"))); NU = float(os.environ.get("NU", "0.5"))
NT = bvh(parts(lz, r"^neck$"))[0]
TGT, TN = NT.find_nearest(on_bone(lz, "neck", (-0.25 * math.sin(TA), 0.0, 0.25 * math.cos(TA)), NU))[:2]
TN = TN.normalized()
HT = bvh(parts(lz, r"^(head|jaw|snout)$"))[0]
HD = (lambda T: (lambda r: r[0] + r[1].normalized() * 0.06)(T.find_nearest(on_bone(lz, "head", (-0.15, 0.12, 0.0)))))(bvh(parts(lz, r"^head$"))[0])
sand = bpy.data.objects["sand"]; ST = BVHTree.FromObject(sand, dg)
def sand_z(x, y):
    h = ST.ray_cast(Vector((x, y, 5.0)), Vector((0, 0, -1)))
    return h[0].z if h[0] else 0.0
GZ = sand_z(TGT.x, TGT.y)
print("TARGET", tuple(round(c, 3) for c in TGT), "n D%+.2f S%+.2f U%+.2f" % (TN.dot(Dv), TN.dot(Sv), TN.z), flush=True)
# ---- Morbius off his animation
mb.animation_data.action = None
for e in ("ik-morbius-1L", "ik-morbius-1R"):
    o = bpy.data.objects[e]
    if o.animation_data: o.animation_data.action = None
pbs = mb.pose.bones
rest = {b.name: b.matrix_local.copy() for b in mb.data.bones}
for side in "LR":
    pbs[f"forearm.{side}"].constraints["reach"].influence = 1.0
hw = abs(rest["foot_ik.L"].translation.x) / 1.05; ankle = rest["foot_ik.L"].translation.z
base = mb.location.copy()
# head candidates: clean placements of his head and hair with the mouth on TGT, crown toward the Lizard's head end
inv = (mb.matrix_world @ pbs["head"].matrix).inverted()
hv = []
for o in parts(mb, r"^(head|hair|lock|top|ear|nose|brow)"):
    eo = o.evaluated_get(dg); m = eo.to_mesh(); hv += [inv @ (eo.matrix_world @ v.co) for v in m.vertices]; eo.to_mesh_clear()
random.seed(2); hs = random.sample(hv, min(700, len(hv))); random.seed(SEED)
MOUTH = Vector((0.0, 0.035, 0.105)); HLEN = pbs["head"].length
cands = []
for ax in range(-60, 61, 10):
    for ay in range(-60, 61, 10):
        fd = (Matrix.Rotation(math.radians(ax), 3, "X") @ Matrix.Rotation(math.radians(ay), 3, "Y") @ (-TN)).normalized()
        ref = Uv if abs(fd.z) < 0.9 else Dv
        y0 = (ref - fd * ref.dot(fd)).normalized()
        for rl in range(0, 360, 15):
            y = (Matrix.Rotation(math.radians(rl), 3, fd) @ y0).normalized()
            R = Matrix((y.cross(fd), y, fd)).transposed()
            org = TGT - TN * 0.004 - R @ MOUTH
            nb = org + R @ Vector((0, -0.06, -0.03))
            if nb.z < GZ + 0.25 or (nb - TGT).dot(Sv) > -0.02 or inside(nb) or y.dot(Dv) > float(os.environ.get("CROWN", "-0.3")):
                continue
            bad = sum(1 for v in hs if inside(org + R @ v))
            cands.append((bad, -nb.z, ax, ay, rl, R, org))
cands.sort(key=lambda t: (t[0], t[1]))
print("HEADS", len(cands), [(c[0], round(-c[1], 2), c[2], c[3], c[4]) for c in cands[:8]], flush=True)
# ---- spine IK onto the head goal
goal = bpy.data.objects.new("headgoal", None); sc.collection.objects.link(goal)
hk = pbs["head"].constraints.new("IK"); hk.target = goal; hk.chain_count = 4; hk.use_tail = True; hk.use_rotation = True; hk.use_stretch = False
hk.iterations = 500
hk.orient_weight = float(os.environ.get("OW", "1.0"))
NL = [float(x) for x in os.environ.get("NECKLIM", "-8:16:8").split(":")]
for nm, lo, hi in (("neck", NL[0], NL[1]), ("head", NL[0], NL[1]), ("chest", -25, 60), ("spine", -20, 80)):
    pb = pbs[nm]
    pb.use_ik_limit_x = pb.use_ik_limit_y = pb.use_ik_limit_z = True
    pb.ik_min_x, pb.ik_max_x = math.radians(lo), math.radians(hi)
    yl = NL[2] if nm in ("neck", "head") else 28
    pb.ik_min_y, pb.ik_max_y = math.radians(-yl), math.radians(yl)
    pb.ik_min_z, pb.ik_max_z = math.radians(-yl), math.radians(yl)
def local_rot(nm):
    pb = pbs[nm]; b = pb.bone
    rel = (b.parent.matrix_local.inverted() @ b.matrix_local) if b.parent else b.matrix_local
    par = pb.parent.matrix if pb.parent else Matrix()
    return [round(math.degrees(a), 1) for a in ((par @ rel).inverted() @ pb.matrix).to_euler("XYZ")]
def euler(name, v):
    pbs[name].rotation_mode = "XYZ"; pbs[name].rotation_euler = tuple(math.radians(a) for a in v)
def set_tr(name, xyz, yaw, pitch=0.0):
    pb = pbs[name]; R0 = rest[name].to_3x3(); h0 = rest[name].translation
    q = Quaternion((0, 0, 1), math.radians(yaw)) @ Quaternion((1, 0, 0), math.radians(pitch))
    pb.rotation_mode = "QUATERNION"; pb.rotation_quaternion = R0.to_quaternion().inverted() @ q @ R0.to_quaternion()
    pb.location = R0.inverted() @ (Vector(xyz) - h0) if name != "root" else R0.inverted() @ Vector(xyz)
NAMES = (["lsp", "lsz", "lch", "lnx", "lhy", "lhz", "lua", "lsx", "lsy"] if os.environ.get("LZFREE") else []) + ["push", "head", "yaw", "dist", "side", "hz", "hips", "fback", "fz", "fpitch", "wide", "rh_d", "rh_s", "lsh", "rsh", "lh_x", "lh_y", "lh_z"]
STEP = dict(lsx=8, lsy=8, lsp=4, lsz=5, lch=4, lnx=5, lhy=8, lhz=5, lua=10, push=0.015, head=3, yaw=20, dist=0.08, side=0.08, hz=0.08, hips=12, fback=0.1, fz=0.05, fpitch=15, wide=0.25, rh_d=0.1, rh_s=0.1, lsh=10, rsh=10, lh_x=0.08, lh_y=0.08, lh_z=0.08)
YL = [float(x) for x in os.environ.get("YAWLIM", "-200:120").split(":")]
LIM = dict(lsx=(-35, 35), lsy=(-35, 35), lsp=(-10, 30), lsz=(-25, 25), lch=(-10, 20), lnx=(-25, 20), lhy=(-40, 40), lhz=(-25, 25), lua=(-40, 60), push=(0.0, 0.08), head=(0, min(30, len(cands) - 1)), yaw=tuple(YL), dist=(0.15, 0.75), side=(-0.4, 0.4), hz=(-0.75, 0.05), hips=(-20, 100), fback=(0.0, 1.2), fz=(0.0, 0.3),
           fpitch=(0, 90), wide=(0.6, 3.2), rh_d=(-0.5, 0.5), rh_s=(-0.6, 0.6), lsh=(-25, 25), rsh=(-25, 25), lh_x=(-0.4, 0.4), lh_y=(-0.2, 0.6), lh_z=(-0.3, 0.3))
HANDS = r"^(palm|fa|f\d+a|f\d+b|ta|tb)\d*\.[LR]$"; BODY = r"^(torso|pelvis|neck|head|collar|lining|skirt|coat|coatlow|pinned)$"
TGT0 = TGT.copy()
def lz_free(p):  # the Lizard gives a little too: leans, turns his head away, drops his arm
    global LT, lown, TGT, HT
    pbz = lz.pose.bones
    for nm, key, ax in (("spine", "lsp", 0), ("spine", "lsz", 2), ("chest", "lch", 0), ("neck", "lnx", 0), ("head", "lhy", 1), ("head", "lhz", 2), ("upperarm.R", "lua", 0), ("shoulder.R", "lsx", 0), ("shoulder.R", "lsy", 2)):
        e = list(pbz[nm].rotation_euler) if key in ("lsz", "lhz", "lsy") else list(LZB[nm])
        e[ax] = LZB[nm][ax] + math.radians(p.get(key, 0.0)); pbz[nm].rotation_euler = e
    dg.update()
    LT, lown, _ = bvh(parts(lz))
    TGT = bvh(parts(lz, r"^neck$"))[0].find_nearest(on_bone(lz, "neck", (-0.25 * math.sin(TA), 0.0, 0.25 * math.cos(TA)), NU))[0]
    HT = bvh(parts(lz, r"^(head|jaw|snout)$"))[0]
def pose(p):
    if LZFREE:
        lz_free(p)
    bad, _, _, _, _, R, org = cands[int(round(p["head"]))]
    org = org + (TGT - TGT0)
    org = org - TN * p.get("push", 0.0)  # aim the head deeper: the IK falls short, the face presses in
    nb = org  # the head bone's root (top of the neck)
    yaw = p["yaw"]; c, s_ = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
    fwd = Vector((s_, -c, 0)); lat = Vector((c, s_, 0))  # facing, and his left
    pel = nb - fwd * p["dist"] + lat * p["side"]  # the pelvis' ground point behind the neck
    at = (pel.x - base.x, pel.y - base.y)
    mb.location = (base.x, base.y, sand_z(pel.x, pel.y))
    for pb in pbs:
        if not pb.name.startswith(("foot_ik", "root", "pole", "skirt")):
            pb.rotation_mode = "XYZ"; pb.rotation_euler = (0, 0, 0)
    set_tr("root", (at[0], at[1], 0.0), yaw)
    for side, sx in (("L", 1), ("R", -1)):
        lx, ly = sx * hw * 1.05 * p["wide"], p["fback"]
        set_tr(f"foot_ik.{side}", (at[0] + lx * c - ly * s_, at[1] + lx * s_ + ly * c, ankle + p["fz"]), yaw, p["fpitch"])
    pbs["hips"].location = rest["hips"].to_3x3().inverted() @ Vector((0.0, 0.0, p["hz"]))
    euler("hips", (p["hips"], 0, 0))
    euler("spine", (40, 0, 0)); euler("chest", (20, 0, 0))
    for side, sx in (("L", 1), ("R", -1)):
        euler(f"upperarm.{side}", (-62, 0, -sx * 14)); euler(f"forearm.{side}", (-36, 0, 0))
    euler("shoulder.L", (0, 0, p["lsh"])); euler("shoulder.R", (0, 0, -p["rsh"]))
    goal.matrix_world = Matrix.Translation(org + R @ Vector((0, HLEN, 0))) @ R.to_4x4()
    dg.update()
    # the right hand rests on whatever is under it (his body or the sand); the left one on the Lizard's head where the search puts it
    q = Vector((pel.x, pel.y, 0)) + fwd * (p["dist"] * 0.8 + p["rh_d"]) + lat * (p["rh_s"] - 0.25)
    q.z = 1.5
    h1 = LT.ray_cast(q, Vector((0, 0, -1))); gz_ = sand_z(q.x, q.y)
    rh = (h1[0] + h1[1].normalized() * 0.035) if h1[0] is not None and h1[0].z > gz_ else Vector((q.x, q.y, gz_ + 0.035))
    lh = HT.find_nearest(on_bone(lz, "head", (p["lh_x"], p["lh_y"], p["lh_z"])))
    lh = lh[0] + lh[1].normalized() * 0.035
    for e, t, side in ((bpy.data.objects["ik-morbius-1L"], lh, "L"), (bpy.data.objects["ik-morbius-1R"], rh, "R")):
        sh = on_bone(mb, f"upperarm.{side}"); hl = pbs[f"hand.{side}"].length
        e.location = t - (t - sh).normalized() * hl
    dg.update()
    return pel, rh
def evaluate(p, detail=False):
    pel, rh = pose(p)
    miss = (TGT - on_bone(mb, "head", MOUTH)).length
    MT, mown, MV = bvh(parts(mb))
    FOK = float(os.environ.get("FACEOK", "0"))
    pairs = MT.overlap(LT)
    if FOK:  # the bite: his face may press into the neck (the teeth go in), measured by depth below
        pairs = [(a, b) for a, b in pairs if not (re.match(r"^(head|nose|m-.*)$", mown[a][8:]) and lown[b][7:] == "neck")]
    what = {}
    for a, b in pairs:
        k_ = (mown[a][8:], lown[b][7:]); what[k_] = what.get(k_, 0) + 1
    depth = 0.0
    if FOK:
        NTn = bvh(parts(lz, r"^neck$"))[0]
        for o in parts(mb, r"^(head|nose)$"):
            eo = o.evaluated_get(dg); me = eo.to_mesh()
            for v in me.vertices:
                w = eo.matrix_world @ v.co
                loc, n, _, dd = NTn.find_nearest(w)
                if loc is not None and dd < 0.06 and (w - loc).dot(n) < 0:
                    depth = max(depth, dd)
            eo.to_mesh_clear()
    selfh = 0; sw = {}
    for pa, pb_ in ((HANDS, BODY), (r"^(hair\d+[ab]|lock-?\d+[ab]|top\d+)$", r"^(collar|lining)$")):
        A, ao, _ = bvh(parts(mb, pa)); B, bo, _ = bvh(parts(mb, pb_))
        if A and B:
            for a, b in A.overlap(B):
                selfh += 1; k_ = (ao[a][8:], bo[b][8:]); sw[k_] = sw.get(k_, 0) + 1
    gz = sand_z(pel.x, pel.y)
    below = sum(1 for v in MV if v.z < gz - 0.015)
    knee = min(on_bone(mb, "shin.L").z, on_bone(mb, "shin.R").z) - gz
    # how far each spine joint had to bend (a natural back, not a broken one)
    bend = sum(max(0.0, abs(a) - 60) for nm in ("spine", "chest") for a in local_rot(nm))
    cost = len(pairs) + selfh + 4000 * max(0.0, depth - FOK) + float(os.environ.get("MW", "3000")) * miss + 5 * below + (0 if os.environ.get("KNEEOFF") else 40 * max(0.0, knee - 0.14)) + 3 * bend
    if detail:
        return cost, dict(lz=len(pairs), self=selfh, miss=round(miss, 3), depth=round(depth, 3), below=below, knee=round(knee, 3), bend=round(bend, 1), top=sorted(what.items(), key=lambda t: -t[1])[:6], selftop=sorted(sw.items(), key=lambda t: -t[1])[:3])
    return cost
SEEDP = dict(lsx=0.0, lsy=0.0, lsp=0.0, lsz=0.0, lch=0.0, lnx=0.0, lhy=0.0, lhz=0.0, lua=0.0, push=0.0, lh_x=-0.15, lh_y=0.12, lh_z=0.0, head=0, yaw=-40.6, dist=0.45, side=0.0, hz=-0.35, hips=45, fback=0.45, fz=0.15, fpitch=70, wide=1.2, rh_d=0.0, rh_s=0.0, lsh=0, rsh=0)
best = dict(SEEDP); best.update(START or {})
# the facing that points his body away from the throat along the crown's line
if not START:
    R = cands[0][5]; cr = R @ Vector((0, 1, 0)); cr.z = 0
    best["yaw"] = math.degrees(math.atan2(cr.normalized().x, -cr.normalized().y))
bc = evaluate(best)
print("START", round(bc, 1), evaluate(dict(best), True)[1], flush=True)
for it in range(ITERS):
    cand = dict(best)
    scale = 1.0 - 0.75 * it / max(1, ITERS)
    for k in random.sample(NAMES, random.choice((1, 2, 3))):
        lo, hi = LIM[k]
        cand[k] = min(hi, max(lo, cand[k] + random.gauss(0, STEP[k] * scale)))
    cc = evaluate(cand)
    if cc < bc:
        best, bc = cand, cc
        print(f"IT {it} cost {cc:.1f}", flush=True)
c, d = evaluate(dict(best), True)
print("BEST", round(c, 1), d)
pose(best)
print("POSE", json.dumps({nm: local_rot(nm) for nm in ("hips", "spine", "chest", "neck", "head", "upperarm.L", "forearm.L", "upperarm.R", "forearm.R", "shoulder.L", "shoulder.R")}))
print("PARAMS", json.dumps({k: round(v, 4) for k, v in best.items()}))
json.dump(best, open(OUT, "w"))
RD = os.environ.get("RENDER")
if RD:
    for ob in (mb, lz):
        for o in parts(ob):
            for md in o.modifiers:
                if md.name == "ink":
                    md.show_viewport = True
    for o in bpy.data.objects:
        if o.name.startswith("spidey"):
            o.hide_render = True
    sc.render.use_motion_blur = False
    cam = sc.camera; cam.animation_data_clear(); cam.data.animation_data_clear(); cam.data.dof.use_dof = False; cam.data.lens = 28
    sc.render.resolution_x = sc.render.resolution_y = 480; sc.render.resolution_percentage = 100
    t = TGT - Sv * 0.3 + Vector((0, 0, 0.1))
    for k, p in (("ours", t - Sv * 2.2 + Vector((0, 0, 0.9))), ("head", t - Dv * 2.2 + Vector((0, 0, 0.7))), ("feet", t + Dv * 2.2 - Sv * 0.6 + Vector((0, 0, 0.8))), ("close", TGT - Sv * 0.7 - Dv * 0.5 + Vector((0, 0, 0.35)))):
        cam.location = p; cam.rotation_mode = "QUATERNION"; cam.rotation_quaternion = ((TGT if k == "close" else t) - p).to_track_quat("-Z", "Y")
        sc.render.filepath = os.path.join(RD, f"{k}.png"); bpy.ops.render.render(write_still=True)
if os.environ.get("EXPORT"):
    pel, rh = pose(best)
    yaw = best["yaw"]; c_, s_ = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
    at = (pel.x - base.x, pel.y - base.y)
    feet = {}
    for side, sx in (("L", 1), ("R", -1)):
        lx, ly = sx * hw * 1.05 * best["wide"], best["fback"]
        feet[side] = [round(at[0] + lx * c_ - ly * s_ + base.x, 4), round(at[1] + lx * s_ + ly * c_ + base.y, 4), round(ankle + best["fz"], 4), round(yaw, 2), round(best["fpitch"], 2)]
    h1 = LT.ray_cast(Vector((rh.x, rh.y, 1.5)), Vector((0, 0, -1)))
    on = lown[h1[2]] if h1[0] is not None and h1[0].z > sand_z(rh.x, rh.y) else "sand"
    ex = dict(root=[round(pel.x, 4), round(pel.y, 4), 0.0, round(yaw, 2)], feet=feet, hip_z=round(best["hz"], 4), hips=[round(best["hips"], 2), 0, 0],
              **{nm: local_rot(nm) for nm in ("spine", "chest", "neck", "head")}, shoulder_L=[0, 0, round(best["lsh"], 2)], shoulder_R=[0, 0, round(-best["rsh"], 2)],
              lh=[round(best["lh_x"], 4), round(best["lh_y"], 4), round(best["lh_z"], 4)], rh=[round(rh.x, 4), round(rh.y, 4), round(rh.z, 4)], rh_on=on,
              target=[round(c, 4) for c in TGT], rigbase=[round(c, 4) for c in base])
    print("EXPORT", json.dumps(ex))
