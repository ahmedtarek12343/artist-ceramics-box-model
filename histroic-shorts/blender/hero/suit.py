"""Spider-Man in 3D, our own build: the bare man of body.py gets a mask, boots, panels with seams, raised webs, lenses with moods, an emblem and web shooters. Kept as assets/hero/spidey.blend (body + rig + parts).
   blender -b --factory-startup -P blender/hero/suit.py -- assets/hero/body.blend assets/hero/spidey.blend"""
import bpy, bmesh, sys, math, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
SRC, OUT = sys.argv[sys.argv.index("--") + 1:][:2]
bpy.ops.wm.open_mainfile(filepath=SRC)
sc, D = bpy.context.scene, bpy.data
body, rig = D.objects["body"], D.objects["rig"]
for b in rig.data.bones: b.name = b.name.replace("mixamorig:", "")
B = {b.name: (np.array(rig.matrix_world @ b.head_local), np.array(rig.matrix_world @ b.tail_local)) for b in rig.data.bones}
def sel(*os):
    bpy.ops.object.select_all(action="DESELECT")
    for o in os: o.select_set(True)
    bpy.context.view_layer.objects.active = os[0]
def co(me): a = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", a); return a.reshape(-1, 3).astype(float)
def put(me, P): me.vertices.foreach_set("co", P.astype(np.float32).ravel()); me.update()
def group(o, n): i = o.vertex_groups[n].index; return np.array([any(g.group == i and g.weight > 0.3 for g in v.groups) for v in o.data.vertices])
step = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))

# 1. the bare man without his helpers; ears pressed flat, everything that should not show under cloth smoothed away
bpy.context.view_layer.objects.active = body
for m in list(body.modifiers): body.modifiers.remove(m)
keep = group(body, "body"); bm = bmesh.new(); bm.from_mesh(body.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.where(~keep)[0]], context="VERTS"); bm.to_mesh(body.data); bm.free()
me = body.data; P = co(me); E = np.array([e.vertices for e in me.edges]); ears, flat = group(body, "ears"), group(body, "genitals") | group(body, "nippleTip") | group(body, "nipple") | group(body, "fingernails")
def smooth(P, E, w, n):
    deg = np.bincount(E.ravel(), minlength=len(P))[:, None]
    for _ in range(n):
        s = np.stack([np.bincount(E[:, 0], P[E[:, 1], k], len(P)) + np.bincount(E[:, 1], P[E[:, 0], k], len(P)) for k in range(3)], 1); P = P + w[:, None] * (s / np.maximum(deg, 1) - P)
    return P
ring = flat.copy()
for _ in range(3): ring[E[ring[E].any(1)].ravel()] = True
P = smooth(P, E, ring * 0.6, 60)
hx = np.abs(P[:, 0]); H0 = B["Head"][0]; P[ears, 0] *= 0.80
top = P[:, 2].max(); chin = P[(P[:, 2] > H0[2] - 0.02) & (P[:, 1] < H0[1] - 0.05), 2].min(); print("top", round(top, 3), "chin", round(chin, 3), "head joint", H0.round(3))
put(me, P)
def hull(name, pts):
    bm = bmesh.new(); [bm.verts.new(p) for p in pts]; r = bmesh.ops.convex_hull(bm, input=bm.verts); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    m = D.meshes.new(name); bm.to_mesh(m); bm.free(); o = D.objects.new(name, m); sc.collection.objects.link(o); return o
head = (P[:, 2] > chin + 0.004) & ~ears & ((P[:, 2] > chin + 0.06) | (P[:, 1] < H0[1] - 0.02))
fills = [hull("h", P[head])]
for s in (1, -1):  # a boot has no toes
    t = B[("Left" if s > 0 else "Right") + "ToeBase"][0]; f = (P[:, 0] * s > 0) & (P[:, 2] < 0.10) & (P[:, 1] < t[1] + 0.03); fills.append(hull("t", P[f]))
src = body.copy(); src.data = body.data.copy(); sc.collection.objects.link(src); src.name = "src"
sb = body.modifiers.new("s", "SUBSURF"); sb.levels = 2; sel(body); bpy.ops.object.modifier_apply(modifier="s")  # round before it is cut fine, or its flat faces show as bands
sel(body, *fills); bpy.ops.object.join(); body.vertex_groups.clear()
body.data.remesh_voxel_size = 0.0032; body.data.remesh_voxel_adaptivity = 0; bpy.ops.object.voxel_remesh()
me = body.data; P = co(me); E = np.array([e.vertices for e in me.edges]); print("dense", len(P))
w = 0.35 + 0.35 * step(chin - 0.01, chin + 0.03, P[:, 2]) + 0.3 * step(0.10, 0.06, P[:, 2]); P = smooth(P, E, w, 14)
P = smooth(P, E, (step(chin + 0.0, chin + 0.03, P[:, 2]) + step(0.10, 0.07, P[:, 2])) * 0.6, 40)
P = smooth(P, E, 0.7 * step(chin - 0.015, chin + 0.015, P[:, 2]) * step(chin + 0.085, chin + 0.055, P[:, 2]) * step(H0[1] - 0.02, H0[1] - 0.06, P[:, 1]), 260)  # no mouth under the cloth
soft = smooth(P, E, np.full(len(P), 0.9), 220); trunk = step(0.12, 0.25, P[:, 2]) * step(chin, chin - 0.06, P[:, 2]) * step(0.50, 0.44, np.abs(P[:, 0]))
P = P + (P - soft) * (0.42 * trunk)[:, None]  # every muscle a little deeper than life: a comic's build
big = 1 + 0.07 * step(chin - 0.05, chin + 0.02, P[:, 2]); P = np.array([0, H0[1], chin - 0.05]) + (P - np.array([0, H0[1], chin - 0.05])) * big[:, None]  # the head a touch bigger: it has to act
put(me, P); me.shade_smooth(); top = P[:, 2].max()
for n in rig.data.bones.keys(): body.vertex_groups.new(name=n)
m = body.modifiers.new("w", "DATA_TRANSFER"); m.object = src; m.use_vert_data = True; m.data_types_verts = {"VGROUP_WEIGHTS"}; m.vert_mapping = "POLYINTERP_NEAREST"; m.layers_vgroup_select_src = "ALL"; m.layers_vgroup_select_dst = "NAME"; sel(body); bpy.ops.object.modifier_apply(modifier="w")
D.objects.remove(src)

# 2. where the suit is red, where its seams run, and how the webs lie. Every number is in metres on the man at rest (he looks along -Y, his left is +X)
x, y, z = P.T; ax = np.abs(x); hip, sp2, neck = B["Hips"][0], B["Spine2"][0], B["Neck"][0]; L = {k: np.array(B[k]) * 1.0 for k in B}
def limb(a, b):  # how far along the line a-b, and the two sides of it
    a, b = np.array(a), np.array(b); d = (b - a) / np.linalg.norm(b - a); q = np.stack([ax, y, z], 1) - a; t = q @ d
    u = np.cross(d, (0, 1, 0)); u /= np.linalg.norm(u); v = np.cross(d, u); return t, q @ u, q @ v, np.linalg.norm(b - a)
sh, el, wr = B["LeftArm"][0], B["LeftForeArm"][0], B["LeftHand"][0]; kn, an, toe = B["LeftLeg"][0], B["LeftFoot"][0], B["LeftToeBase"][0]
ta, ua, va, la = limb(sh, el); tf, uf, vf, lf = limb(el, wr); tl, ul, vl, ll = limb(kn, an)
arm = (ax - (sh[0] - 0.035)) * 0.9 + (sh[2] - z) * 0.18 * (z < sh[2]) - 0.05 * np.maximum(0, sh[2] - 0.17 - z) * 20  # > 0: the sleeve
arm = np.where(z < hip[2] - 0.02, np.where(ax > 0.27, 0.05, -0.05), arm)
fore = tf > -0.02
waist = hip[2] + 0.075
side = 0.060 + 0.115 * step(waist + 0.02, sh[2] - 0.05, z) ** 1.25 + 0.05 * step(sh[2] - 0.08, sh[2] + 0.02, z)   # half the width of the red front
back = 0.040 + 0.105 * step(waist + 0.05, sh[2] - 0.03, z) ** 1.5 + 0.06 * step(sh[2] - 0.08, sh[2] + 0.02, z)
mid = y - (hip[1] * 0.3 + sp2[1] * 0.7); half = np.where(mid < 0, side, back)
red_t = np.where(z > waist, half - ax, -0.05); belt = 0.024 - np.abs(z - waist + 0.012 - 0.10 * np.maximum(0, 0.05 - ax) * (mid < 0)); red_t = np.maximum(red_t, belt)
red_u = ua + 0.012  # the outside of the upper arm is red, its underside blue
red_a = np.where(fore, np.maximum(red_u, tf - 0.085 - 0.03 * np.cos(np.arctan2(vf, uf))), red_u)
cuff = 0.115 + 0.055 * np.cos(np.arctan2(vl, ul) - math.pi / 2) ; red_l = tl - ll * 0.30 - cuff * 0.6
leg = (z < hip[2] - 0.04) & (ax < 0.30)
red = np.where(leg, np.minimum(red_l, 0.05), np.where(arm > 0, red_a, red_t)); red = np.where(z > neck[2] - 0.01, 0.05, red)
collar = z - (chin - 0.006) - 0.45 * (y - neck[1]); far = lambda q, m: np.where(m, np.copysign(0.05, q), q)
seam, seam2 = far(arm, leg | (z > neck[2] + 0.03) | (red < 0)), far(collar, ax > 0.13)  # with their signs: a line between two points is then drawn clean
W = np.zeros((len(P), 3)); N = np.full(len(P), 1.0); H = np.full(len(P), 0.03)
def web(m, a, b, s, n, h): W[m] = np.stack([a, b, s], 1)[m]; N[m] = n; H[m] = h
zb = np.linspace(hip[2], chin, 24); cy = np.interp(z, zb, [(y[(np.abs(z - q) < 0.02) & (ax < 0.05)].min() + y[(np.abs(z - q) < 0.02) & (ax < 0.05)].max()) / 2 for q in zb])  # the middle of the trunk at every height
web(np.ones(len(P), bool), x, y - cy, z, 24, 0.036)
web((arm > 0) & ~leg, ua * 1.0, va, ta, 14, 0.030); web((arm > 0) & fore & ~leg, uf, vf, tf + la, 14, 0.026)
web(leg, ul, vl, tl, 16, 0.030)
web(leg, ul, vl, tl + 0.8 * np.maximum(0, an[1] - 0.03 - y), 16, 0.030)  # on over the foot, spreading from the ankle
Q = np.stack([ax, y, z], 1); hx0, hx1 = B["LeftHand"][0], B["LeftHandMiddle1"][0]; th_, uh, vh, lh = limb(hx0, hx1); dpalm = np.cross(hx1 - hx0, B["LeftHandPinky1"][0] - B["LeftHandIndex1"][0]); dpalm /= np.linalg.norm(dpalm); side_ = np.cross(dpalm, (hx1 - hx0) / lh); hnd = (arm > 0) & ~leg & (th_ > 0.0); web(hnd, (Q - hx0) @ side_, (Q - hx0) @ dpalm * 2.4, th_ + lf + la, 14, 0.020)
best = np.full(len(P), 9.0)
for f in ("Index", "Middle", "Ring", "Pinky", "Thumb"):  # every finger its own little web
    k0, k3 = B["LeftHand" + f + "1"][0], B["LeftHand" + f + "3"][1]; past = 0.012 if f != "Thumb" else 0.006; run = 0
    for i_ in "123":
        a_, b_ = B["LeftHand" + f + i_]; t_, u_f, v_f, l_f = limb(a_, b_); dd = np.linalg.norm(Q - a_ - np.clip(t_ / l_f, 0, 1)[:, None] * (b_ - a_), axis=1); m_ = hnd & (dd < best) & ((Q - k0) @ ((k3 - k0) / np.linalg.norm(k3 - k0)) > past); best = np.where(m_, dd, best); web(m_, u_f, v_f, t_ + run, 6, 0.013); run += l_f
hd = collar > 0; c0 = np.array([0, H0[1] + 0.005, (top + chin) / 2 + 0.012]); q = P - c0; fw = np.array([0, -1, -0.10]); fw /= np.linalg.norm(fw); up = np.cross((1, 0, 0), fw); R = 0.105
n = q / np.linalg.norm(q, axis=1)[:, None]; th = np.arccos(np.clip(n @ fw, -1, 1)); web(hd, n[:, 0] * R, (n @ up) * R, th * R, 22, 0.021)
for nm, a, t in (("red", red, "FLOAT"), ("seam", seam, "FLOAT"), ("seam2", seam2, "FLOAT"), ("webn", N, "FLOAT"), ("webh", H, "FLOAT"), ("web", W, "FLOAT_VECTOR"), ("rest", P, "FLOAT_VECTOR"), ("sole", step(0.0135, 0.0115, z - 0.006 * step(toe[1] + 0.02, toe[1] + 0.06, y)) * leg, "FLOAT")):
    at = me.attributes.new(nm, t, "POINT"); at.data.foreach_set("vector" if "VEC" in t else "value", np.asarray(a, np.float32).ravel())

# 3. cloth
def mat(name): m = D.materials.new(name); m.use_nodes = True; return m, m.node_tree, next(k for k in m.node_tree.nodes if k.type == "BSDF_PRINCIPLED")
def lin(h): h = h.lstrip("#"); return tuple(((int(h[i:i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 if int(h[i:i + 2], 16) > 10 else int(h[i:i + 2], 16) / 3294.6 for i in (0, 2, 4)) + (1,)
def plain(name, c, ro, me_=0.0, coat=0.0, em=0.0):
    m, t, b = mat(name); b.inputs["Base Color"].default_value = lin(c); b.inputs["Roughness"].default_value = ro; b.inputs["Metallic"].default_value = me_; b.inputs["Coat Weight"].default_value = coat
    if em: b.inputs["Emission Color"].default_value = lin(c); b.inputs["Emission Strength"].default_value = em
    return m
suit, t, bs = mat("suit"); new, ln = t.nodes.new, t.links.new
def attr(n, out="Fac"): a = new("ShaderNodeAttribute"); a.attribute_name = n; return a.outputs[out]
def M(op, a, b=None, c=None):
    k = new("ShaderNodeMath"); k.operation = op
    for i, v in enumerate((a, b, c)):
        if v is None: continue
        if isinstance(v, (int, float)): k.inputs[i].default_value = v
        else: ln(v, k.inputs[i])
    return k.outputs[0]
def ramp(v, a, b): k = new("ShaderNodeMapRange"); k.interpolation_type = "SMOOTHSTEP"; ln(v, k.inputs["Value"]); k.inputs["From Min"].default_value = a; k.inputs["From Max"].default_value = b; return k.outputs["Result"]
sx = new("ShaderNodeSeparateXYZ"); ln(attr("web", "Vector"), sx.inputs[0]); X, Y, Z = sx.outputs
nn, hh = attr("webn"), attr("webh"); ang = M("DIVIDE", M("ARCTAN2", Y, X), 2 * math.pi); u = M("MULTIPLY", ang, nn); r_ = M("SQRT", M("ADD", M("MULTIPLY", X, X), M("MULTIPLY", Y, Y)))
fu = M("FRACT", M("ADD", u, 100.0)); tri = M("SUBTRACT", 0.5, M("ABSOLUTE", M("SUBTRACT", fu, 0.5)))      # 0 on a long thread, 0.5 between two
dl = M("MULTIPLY", M("DIVIDE", M("MULTIPLY", tri, 2 * math.pi), nn), r_)
sag = M("MULTIPLY", M("MULTIPLY", tri, M("SUBTRACT", 1.0, tri)), 1.5); v_ = M("FRACT", M("ADD", M("ADD", M("DIVIDE", Z, hh), sag), 100.0)); dr = M("MULTIPLY", M("SUBTRACT", 0.5, M("ABSOLUTE", M("SUBTRACT", v_, 0.5))), hh)
crowd = ramp(M("DIVIDE", M("MULTIPLY", r_, 2 * math.pi), nn), 0.0025, 0.011); dw = M("MINIMUM", M("ADD", dl, M("MULTIPLY", M("SUBTRACT", 1.0, crowd), 0.0016)), M("ADD", dr, M("MULTIPLY", M("SUBTRACT", 1.0, crowd), 0.0010))); rd = ramp(attr("red"), -0.0006, 0.0006); inred = ramp(attr("red"), 0.003, 0.0045)
line = M("MULTIPLY", M("SUBTRACT", 1.0, ramp(dw, 0.0009, 0.0021)), inred); edge = M("MINIMUM", M("ABSOLUTE", attr("red")), M("MINIMUM", M("ABSOLUTE", attr("seam")), M("ABSOLUTE", attr("seam2")))); pipe = M("SUBTRACT", 1.0, ramp(edge, 0.0016, 0.0028))
def mix(f, a, b):
    k = new("ShaderNodeMix"); k.data_type = "RGBA"; ln(f, k.inputs[0])
    for i, v in ((6, a), (7, b)):
        if isinstance(v, tuple): k.inputs[i].default_value = v
        else: ln(v, k.inputs[i])
    return k.outputs[2]
col = mix(rd, lin("#15379C"), lin("#B80D1A")); col = mix(line, col, lin("#170609")); col = mix(pipe, col, lin("#1A0810")); col = mix(attr("sole"), col, lin("#14101A")); ln(col, bs.inputs["Base Color"])
vo = new("ShaderNodeTexVoronoi"); vo.feature = "F1"; vo.inputs["Scale"].default_value = 420; ln(attr("rest", "Vector"), vo.inputs["Vector"])
no = new("ShaderNodeTexNoise"); no.inputs["Scale"].default_value = 9; ln(attr("rest", "Vector"), no.inputs["Vector"])
hgt = M("ADD", M("MULTIPLY", M("MAXIMUM", M("SUBTRACT", 1.0, ramp(dw, 0.0006, 0.0030)) if 0 else M("MULTIPLY", M("SUBTRACT", 1.0, ramp(dw, 0.0004, 0.0030)), inred), M("SUBTRACT", 1.0, ramp(edge, 0.0008, 0.0042))), 0.0016), M("MULTIPLY", vo.outputs["Distance"], -0.00022))
ve = new("ShaderNodeTexVoronoi"); ve.feature = "DISTANCE_TO_EDGE"; ve.inputs["Scale"].default_value = 130; ve.inputs["Randomness"].default_value = 0.25; ln(attr("rest", "Vector"), ve.inputs["Vector"]); cell = M("MULTIPLY", ramp(ve.outputs[0], 0.02, 0.16), M("MULTIPLY", M("SUBTRACT", 1.0, rd), 0.00045)); hgt = M("ADD", hgt, cell)  # the blue is a knit of small scales
bu = new("ShaderNodeBump"); bu.inputs["Strength"].default_value = 1.0; bu.inputs["Distance"].default_value = 1.0; ln(hgt, bu.inputs["Height"]); ln(bu.outputs[0], bs.inputs["Normal"])
ln(M("ADD", M("SUBTRACT", 0.50, M("MULTIPLY", M("MAXIMUM", line, pipe), 0.14)), M("MULTIPLY", M("SUBTRACT", no.outputs[0], 0.5), 0.16)), bs.inputs["Roughness"]); bs.inputs["Sheen Weight"].default_value = 0.35; bs.inputs["Sheen Roughness"].default_value = 0.4; bs.inputs["Specular IOR Level"].default_value = 0.45
me.materials.clear(); me.materials.append(suit)

# 4. lenses, emblem, web shooters: shapes laid onto the finished body
tree = BVHTree.FromPolygons([Vector(p) for p in P], [p.vertices[:] for p in me.polygons]); cen = Vector(c0)
def onhead(yaw, pitch, off):
    d = Vector((math.sin(yaw) * math.cos(pitch), -math.cos(yaw) * math.cos(pitch), math.sin(pitch))); h = tree.ray_cast(cen + d * 0.4, -d)[0]; return h + d * off
def outline(k, a):  # one lens as a closed curve round its middle, in degrees: a tall teardrop that leans outwards; k = mood
    pts = np.array([(-12, -14), (-16, -8), (-15, 0), (-8, 11), (3, 20), (14, 26), (22, 27), (25, 18), (22, 3), (14, -10), (3, -17), (-6, -17.5)], float)
    if k == "wide": pts = pts * (1.10, 1.22)
    if k == "squint": pts[:, 1] = np.where(pts[:, 1] > 0, pts[:, 1] * 0.30 - 1 , pts[:, 1] * 0.55)
    if k == "angry": pts[:, 1] = np.minimum(pts[:, 1], -3.0 + 0.55 * (pts[:, 0] + 14)) - 1
    if k == "sad": pts[:, 1] = np.minimum(pts[:, 1], 13 - 0.42 * (pts[:, 0] + 4))
    n = len(pts); t = a * n; i = int(t) % n; f = t - int(t); p0, p1, p2, p3 = pts[i - 1], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
    return 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3)
MOODS = ("Basis", "wide", "squint", "angry", "sad"); SEG, mid_ = 96, (27.0, 3.0)
white, black, steel = plain("lens", "#F4F7FB", 0.16, 0, 0.6, 0.10), plain("rim", "#0C0B10", 0.32, 0, 0.3), plain("steel", "#B9BEC9", 0.28, 1.0)
def lens(side):
    def shape(k):
        o = np.array([outline(k, i / SEG) for i in range(SEG)]); g = np.roll(o, -1, 0) - np.roll(o, 1, 0); nrm = np.stack([g[:, 1], -g[:, 0]], 1); nrm /= np.linalg.norm(nrm, axis=1)[:, None]
        if ((o + nrm) ** 2).sum(1).mean() < (o ** 2).sum(1).mean(): nrm = -nrm
        V = []; at = lambda p, off: onhead(math.radians(mid_[0] + p[0]) * side, math.radians(mid_[1] + p[1]), off); c = o.mean(0)
        for s in np.linspace(0, 1, 13)[1:]: V += [at(c + (p - c) * s, 0.0036 + 0.0030 * (1 - s * s)) for p in o]
        V.append(at(c, 0.0066)); R_ = []
        for w_, off in ((-0.3, 0.002), (-0.3, 0.0050), (0.2, 0.0060), (1.1, 0.0062), (2.1, 0.0052), (2.8, 0.0026), (3.1, -0.0015)): R_ += [at(p + q * w_, off) for p, q in zip(o, nrm)]
        return V + R_
    V = shape("Basis"); F = []; nl = 12 * SEG + 1
    for r in range(11): F += [(r * SEG + i, r * SEG + (i + 1) % SEG, (r + 1) * SEG + (i + 1) % SEG, (r + 1) * SEG + i) for i in range(SEG)]
    F += [(12 * SEG, (i + 1) % SEG, i) for i in range(SEG)]; nf = len(F)
    for r in range(6): F += [(nl + r * SEG + i, nl + r * SEG + (i + 1) % SEG, nl + (r + 1) * SEG + (i + 1) % SEG, nl + (r + 1) * SEG + i) for i in range(SEG)]
    m = D.meshes.new("eye"); m.from_pydata(V, [], F); m.materials.append(white); m.materials.append(black); m.polygons.foreach_set("material_index", [0] * nf + [1] * (len(F) - nf))
    o = D.objects.new("eye.L" if side > 0 else "eye.R", m); sc.collection.objects.link(o); bm = bmesh.new(); bm.from_mesh(m); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    f = bm.faces[:][5]; flip = [g for g in bm.faces if g.material_index == 0 and g.normal.dot(g.calc_center_median() - cen) < 0]; bmesh.ops.reverse_faces(bm, faces=flip); bm.to_mesh(m); bm.free(); m.shade_smooth()
    for k in MOODS: kb = o.shape_key_add(name=k); [setattr(kb.data[i], "co", p) for i, p in enumerate(shape(k))]
    for kb in m.shape_keys.key_blocks: kb.value = 0  # (a new key comes switched on)
    g = o.vertex_groups.new(name="Head"); g.add(range(len(m.vertices)), 1, "REPLACE"); return o
parts = [lens(1), lens(-1)]
def onbody(name, polys, zc, face, thick, m):  # flat shapes (metres, seen from the front or the back) cut fine and laid on him
    bm = bmesh.new()
    for pl in polys: f = bm.faces.new([bm.verts.new((a, 0, b)) for a, b in pl])
    bmesh.ops.triangulate(bm, faces=bm.faces); 
    for _ in range(4): bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > 0.005], cuts=1); bmesh.ops.triangulate(bm, faces=bm.faces)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0002)
    for v in bm.verts: h = tree.ray_cast(Vector((v.co.x, face * 0.6, zc + v.co.z)), Vector((0, -face, 0)))[0]; v.co = h + Vector((0, face * 0.0016, 0))
    me_ = D.meshes.new(name); bm.to_mesh(me_); bm.free(); me_.materials.append(m); o = D.objects.new(name, me_); sc.collection.objects.link(o); s = o.modifiers.new("t", "SOLIDIFY"); s.thickness = thick; s.offset = -face; sel(o); bpy.ops.object.modifier_apply(modifier="t")
    for n_ in rig.data.bones.keys(): o.vertex_groups.new(name=n_)
    d_ = o.modifiers.new("w", "DATA_TRANSFER"); d_.object = body; d_.use_vert_data = True; d_.data_types_verts = {"VGROUP_WEIGHTS"}; d_.vert_mapping = "POLYINTERP_NEAREST"; d_.layers_vgroup_select_src = "ALL"; d_.layers_vgroup_select_dst = "NAME"; bpy.ops.object.modifier_apply(modifier="w"); return o
ell = lambda cx, cz, a, b, n_=24: [(cx + a * math.cos(i * 2 * math.pi / n_), cz + b * math.sin(i * 2 * math.pi / n_)) for i in range(n_)]
def leg8(pts, w0, w1):  # a bent leg as a strip that ends in a point
    pts = np.array(pts, float); n_ = len(pts); d_ = np.gradient(pts, axis=0); d_ /= np.linalg.norm(d_, axis=1)[:, None]; q_ = np.stack([-d_[:, 1], d_[:, 0]], 1); w_ = np.linspace(w0, w1, n_)[:, None]; a_, b_ = pts + q_ * w_, pts - q_ * w_
    return [[tuple(a_[i]), tuple(a_[i + 1]), tuple(b_[i + 1]), tuple(b_[i])] for i in range(n_ - 1)]
def spider(k):  # our own: long angular legs, a narrow body (the card's emblem, drawn again as a solid)
    out = [ell(0, 0.020 * k, 0.0095 * k, 0.014 * k), ell(0, -0.016 * k, 0.0125 * k, 0.027 * k)]
    for s in (1, -1):
        for pts in (((0.006, 0.026), (0.030, 0.050), (0.034, 0.090)), ((0.008, 0.020), (0.046, 0.034), (0.066, 0.074)), ((0.008, 0.010), (0.046, 0.002), (0.064, -0.046)), ((0.006, 0.002), (0.028, -0.024), (0.032, -0.090))): out += leg8([(a * s * k, b * k) for a, b in pts], 0.0036 * k, 0.0012 * k)
    return out
parts.append(onbody("emblem", spider(0.95), sh[2] - 0.085, -1, 0.0022, black)); parts.append(onbody("emblem2", spider(1.45), sh[2] - 0.10, 1, 0.0022, black))
for s, nm in ((1, "Left"), (-1, "Right")):  # a steel band on each wrist with its nozzle on the inside
    a, b = B[nm + "ForeArm"][0], B[nm + "Hand"][0]; d_ = Vector(b - a).normalized(); c = Vector(a + (b - a) * 0.90); nr = P[np.abs((P - np.array(c)) @ np.array(d_)) < 0.004]; nr = nr[np.linalg.norm(nr - np.array(c), axis=1) < 0.07]; c = Vector(nr.mean(0))  # the middle of the wrist, not of its bone
    bm = bmesh.new(); u_ = d_.orthogonal().normalized(); w_ = d_.cross(u_); rings = []
    for along, off in ((-0.013, -0.002), (-0.013, 0.0022), (-0.011, 0.0034), (0.011, 0.0034), (0.013, 0.0022), (0.013, -0.002)):
        rg = []
        for i in range(48): e_ = (u_ * math.cos(i * math.pi / 24) + w_ * math.sin(i * math.pi / 24)); h = tree.ray_cast(c + d_ * along, e_, 0.08)[0] or c + d_ * along + e_ * 0.03; rg.append(bm.verts.new(h + e_ * off))
        rings.append(rg)
    for r0, r1 in zip(rings, rings[1:]): [bm.faces.new((r0[i], r0[(i + 1) % 48], r1[(i + 1) % 48], r1[i])) for i in range(48)]
    inn = Vector((-s * 0.55, -0.55, -0.6)); inn = (inn - d_ * inn.dot(d_)).normalized(); base = tree.ray_cast(c, inn, 0.08)[0]; sd = d_.cross(inn)
    vs = [bm.verts.new(base + inn * (0.001 + 0.010 * k) + sd * i * (0.010 - 0.002 * k) + d_ * (j * 0.018 + 0.006)) for k in (0, 1) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for f in ((0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)): bm.faces.new([vs[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); m_ = D.meshes.new("shooter"); bm.to_mesh(m_); bm.free(); m_.materials.append(steel); o = D.objects.new("shooter." + nm[0], m_); sc.collection.objects.link(o); g = o.vertex_groups.new(name=nm + "ForeArm"); g.add(range(len(m_.vertices)), 1, "REPLACE"); bv = o.modifiers.new("b", "BEVEL"); bv.width = 0.0012; bv.segments = 2; bv.limit_method = "ANGLE"; parts.append(o)
for o in [body] + parts:
    o.parent = rig; o.matrix_parent_inverse = rig.matrix_world.inverted(); m = o.modifiers.new("rig", "ARMATURE"); m.object = rig; m.use_deform_preserve_volume = True
m = body.modifiers.new("calm", "CORRECTIVE_SMOOTH"); m.factor = 0.5; m.iterations = 12; m.use_only_smooth = False
body.name = "spidey"; print("red share", round(float((red > 0).mean()), 2), "verts", len(P), "parts", [o.name for o in parts])
bpy.ops.wm.save_as_mainfile(filepath=OUT, compress=True)
