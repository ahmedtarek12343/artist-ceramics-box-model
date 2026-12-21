# The two original characters of the look test, sculpted (sculpt.py), painted (mats.py) and hung on the cast's rig (cast3d.Char).
# Ines Vael: a small, quick courier. Freckles, cropped copper hair, an orange scarf, a plum jacket, a satchel.
# Orsolo, the Bell Keeper: a giant whose helmet is a cracked bronze bell with a lamp burning in it, a teal quilted coat, ropes, a bell clapper on his chest.
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "lib")]
import cast3d
import mats
import sculpt as s
from cast3d import Char


def put(ch, name, bone, f, lo, hi, vox, m, mask=None, **k):
    o = s.mesh(f"{ch.name}-{name}", f, lo, hi, vox, m, mask, **k)
    ch.rig.attach(o, bone)
    return o


def around(pts, r):
    """The box that holds these points with r to spare."""
    return tuple(min(p[i] for p in pts) - r for i in range(3)), tuple(max(p[i] for p in pts) + r for i in range(3))


def bar(ch, name, bone, a, b, ra, rb, vox, m, extra=(), k=0.02, pad=0.03, mask=None, fold=0.0, cutters=()):
    """One limb piece from a to b with whatever is added on (cuffs, straps), cloth folds near its ends."""
    f = s.add(k, s.cap(a, b, ra, rb), *extra)
    if fold:
        L = (Vector(b) - Vector(a)).length
        zt = max(a[2], b[2])

        def g(x, y, z):
            t = (zt - z) / L
            return fold * np.sin(z * 95 / (L / 0.25) + 2.2 * np.sin(3 * np.arctan2(y - a[1], x - a[0]))) * (s.bump(t, 0.45, 0.95) + 1 - s.bump(t, 0.0, 0.3))
        f = s.push(f, g)
    if cutters:
        f = s.cut(0.006, f, *cutters)
    lo, hi = around((a, b), max(ra, rb) + pad)
    return put(ch, name, bone, f, lo, hi, vox, m, mask)


def fingers(ch, side, r, m, vox):
    for i in range(4):
        for q, k0, k1 in (("a", 1.0, 0.93), ("b", 0.93, 0.78)):
            a, b = ch.bone_pts(f"f{i}{q}.{side}")
            bar(ch, f"f{i}{q}.{side}", f"f{i}{q}.{side}", a, b, r * k0, r * k1, vox, m, pad=r)
    for q, k0, k1 in (("a", 1.25, 1.05), ("b", 1.05, 0.85)):
        a, b = ch.bone_pts(f"t{q}.{side}")
        bar(ch, f"t{q}.{side}", f"t{q}.{side}", a, b, r * k0, r * k1, vox, m, pad=r)


def eye(ch, name, at, r, iris, bone="head"):
    """A real eye: a ball with a painted iris, a wet coat, on an empty that turns it."""
    e = ch.feature(name, at)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=32, radius=r, location=at, rotation=(math.radians(90), 0, 0))
    o = bpy.context.object
    o.name = f"{ch.name}-{name}"
    bpy.ops.object.shade_smooth()
    m = bpy.data.materials.new(o.name)
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    p = N["Principled BSDF"]
    tc, sep = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeSeparateXYZ")
    L.new(tc.outputs["Object"], sep.inputs[0])
    n = N.new("ShaderNodeMath")
    n.operation, n.inputs[1].default_value = "DIVIDE", r
    L.new(sep.outputs["Z"], n.inputs[0])
    cr = N.new("ShaderNodeValToRGB")
    el = cr.color_ramp.elements
    H = s_hex
    el[0].position, el[0].color = 0.0, H("#F3EBE0")
    el[1].position, el[1].color = 1.0, H("#120C10")
    for q, c in ((0.80, "#F3EBE0"), (0.815, "#2A1A18"), (0.84, iris[0]), (0.915, iris[1]), (0.935, "#120C10")):
        x = el.new(q)
        x.color = H(c)
    L.new(n.outputs[0], cr.inputs[0])
    L.new(cr.outputs[0], p.inputs["Base Color"])
    p.inputs["Roughness"].default_value, p.inputs["Coat Weight"].default_value, p.inputs["Coat Roughness"].default_value = 0.35, 1.0, 0.04
    o.data.materials.append(m)
    bpy.context.view_layer.update()
    mw = o.matrix_world.copy()
    o.parent = e
    o.matrix_world = mw
    return e


s_hex = cast3d.hexc


# ------------------------------------------------------------------ Ines
def ines(name="ines"):
    ch = Char(name, dict(H=1.5, head_h=0.24, shoulders=0.215, hips=0.12, hip=0.45, upperarm=0.165, forearm=0.15, hand_k=1.25))
    skin, hair, scarf, jacket, cream, leather = mats.skin(), mats.hair(), mats.scarf(), mats.jacket(), mats.cream(), mats.leather()
    rng = np.random.default_rng(7)
    # the head
    ex, ez, ey, er = 0.053, 1.300, -0.097, 0.034
    skull = s.add(0.09, s.ell((0, 0.012, 1.352), (0.136, 0.143, 0.140)), s.ell((0, -0.022, 1.250), (0.108, 0.112, 0.098)))
    face = s.add(0.035, skull, s.ell((0, -0.092, 1.178), (0.038, 0.032, 0.026)), s.mir(s.ell((0.062, -0.088, 1.238), (0.040, 0.034, 0.032))))
    face = s.add(0.022, face, s.cap((0, -0.128, 1.288), (0, -0.147, 1.254), 0.009, 0.0155), s.mir(s.ell((0.013, -0.138, 1.249), (0.010, 0.012, 0.009))),
                 s.mir(s.cap((0.022, -0.128, 1.342), (0.085, -0.108, 1.346), 0.010, 0.006)))
    face = s.cut(0.018, face, s.mir(s.ell((ex, -0.128, ez), (0.037, 0.026, 0.029))))
    face = s.add(0.012, face, s.cap((-0.022, -0.124, 1.214), (0.022, -0.124, 1.214), 0.0095), s.cap((-0.016, -0.121, 1.200), (0.016, -0.121, 1.200), 0.0100))
    face = s.cut(0.004, face, s.ell((0, -0.125, 1.2075), (0.036, 0.034, 0.0032)))
    ear = s.cut(0.008, s.ell((0.138, 0.012, 1.278), (0.013, 0.028, 0.038), (0, 12, -18)), s.ell((0.149, 0.004, 1.280), (0.010, 0.017, 0.026)))
    face = s.add(0.012, face, s.mir(ear), s.cap((0, 0.022, 1.03), (0, 0.012, 1.20), 0.045, 0.044))
    spots = [(sx * abs(rng.normal(0.045, 0.026)), rng.normal(1.247, 0.014), rng.uniform(0.0020, 0.0034)) for sx in (1, -1) for _ in range(22)]

    def blush(x, y, z):
        v = 0.45 * np.exp(-((np.abs(x) - 0.068) / 0.028) ** 2 - ((z - 1.238) / 0.022) ** 2) + 0.4 * np.exp(-(x / 0.016) ** 2 - ((z - 1.252) / 0.014) ** 2)
        v = v + 0.5 * (np.abs(x) > 0.128) * np.exp(-((z - 1.278) / 0.04) ** 2) + 0.75 * np.exp(-(x / 0.026) ** 4 - ((z - 1.2075) / 0.0095) ** 4)
        for a, b, r in spots:
            v = v + 0.95 * np.exp(-((x - a) ** 2 + (z - b) ** 2) / r ** 2)
        return np.where(y < 0.05, np.clip(v, 0, 1), 0)
    hd = put(ch, "head", "head", face, (-0.18, -0.19, 0.97), (0.18, 0.18, 1.52), 0.0028, skin, blush, deep=(0.006, 0.015, 0.035))
    ch.head_obj, ch.head_z0, ch.head_h, ch.head_r = hd, 1.15, 0.35, 0.14
    keys(hd, 1.2075)
    put(ch, "mouth-in", "head", s.ell((0, -0.080, 1.200), (0.040, 0.026, 0.024)), (-0.05, -0.12, 1.165), (0.05, -0.04, 1.235), 0.003, mats.paint("mouth", "#3A0F18", rough=0.4, bump=0))
    put(ch, "teeth", "head", s.both(0.003, s.shell(s.ell((0, -0.076, 1.214), (0.034, 0.033, 0.03)), 0.003), s.box((0, -0.095, 1.2145), (0.03, 0.03, 0.006), 0.002)),
        (-0.045, -0.13, 1.20), (0.045, -0.04, 1.23), 0.0018, mats.paint("teeth", "#F4EBDD", rough=0.3, bump=0, grain=0.02))
    for sd, sx in (("L", 1), ("R", -1)):
        eye(ch, f"eye.{sd}", (sx * ex, ey, ez), er, ("#3F6B4A", "#8FB46A"))
        for nm, lid in (("lid", s.both(0.003, s.shell(s.ell((sx * ex, ey, ez), er + 0.0035), 0.0028), s.half((sx * -0.10, 0.34, -1.0), -ez + 0.34 * ey - 0.10 * ex - 0.030))),
                        ("lash", s.both(0.001, s.shell(s.ell((sx * ex, ey, ez), er + 0.0050), 0.0024), s.half((sx * -0.10, 0.34, -1.0), -ez + 0.34 * ey - 0.10 * ex - 0.0295), s.half((sx * 0.10, -0.34, 1.0), ez - 0.34 * ey + 0.10 * ex + 0.0335)))):
            if f"lid.{sd}" not in ch.face:
                ch.feature(f"lid.{sd}", (sx * ex, ey, ez))
            o = s.mesh(f"{name}-{nm}.{sd}", lid, (sx * ex - 0.05, ey - 0.05, ez - 0.05), (sx * ex + 0.05, ey + 0.05, ez + 0.05), 0.0018, skin if nm == "lid" else hair)
            hang(o, ch.face[f"lid.{sd}"])
        b = ch.feature(f"brow.{sd}", (sx * 0.054, -0.13, 1.352))
        o = s.mesh(f"{name}-brow.{sd}", s.lock((sx * 0.020, -0.139, 1.346), (sx * 0.056, -0.142, 1.366), (sx * 0.088, -0.110, 1.347), 0.0068),
                   (min(0, sx * 0.12), -0.17, 1.32), (max(0, sx * 0.12), -0.08, 1.39), 0.002, hair)
        hang(o, b)
    # cropped hair: carved locks swept from the crown to her left, longer in front
    cap_ = s.cut(0.012, s.ell((0, 0.018, 1.360), (0.147, 0.150, 0.146)), s.box((0, -0.16, 1.255), (0.115, 0.13, 0.130), 0.05), s.half((0, -0.25, 1.0), 1.232))
    locks, C0 = [], Vector((0, 0.018, 1.360))
    for i in range(150):
        th, up = i * 2.39996, 0.02 + 0.96 * (i + 0.5) / 150
        q = math.asin(up)
        d = Vector((math.sin(th) * math.cos(q), -math.cos(th) * math.cos(q), math.sin(q)))
        if d.y < -0.25 and d.z < 0.60 or d.z < 0.30 and d.y < 0.15:  # her face, and her ears
            continue
        p = C0 + Vector((d.x * 0.140, d.y * 0.144, d.z * 0.139))
        flow = Vector((0.75 + d.x * 0.5, -0.45 + d.y * 0.9, -0.55 - 0.5 * (1 - d.z)))
        flow = (flow - d * flow.dot(d)).normalized()
        ln, lift = 0.062 + 0.030 * rng.random(), 0.006 + 0.009 * rng.random()
        w = 0.0125 + 0.004 * rng.random()
        locks.append(s.lock(p - flow * 0.02 - d * 0.004, p + flow * ln * 0.5 + d * lift * 1.6, p + flow * ln * 1.1 - d * (ln * ln * 2.4) + d * lift, w))
    for x0, x1, z1, r0 in ((-0.105, -0.085, 1.375, 0.012), (-0.085, -0.052, 1.388, 0.014), (-0.058, -0.022, 1.380, 0.0145), (-0.03, 0.012, 1.392, 0.015), (-0.004, 0.044, 1.376, 0.0145), (0.024, 0.076, 1.386, 0.014), (0.05, 0.104, 1.366, 0.013), (0.074, 0.124, 1.372, 0.011)):  # the fringe
        yy = lambda x: -0.018 - 0.128 * math.sqrt(max(0.05, 1 - (x / 0.150) ** 2))
        locks.append(s.lock((x0, yy(x0) + 0.050, 1.468), (x0 * 0.6 + x1 * 0.4, yy(x0 * 0.6 + x1 * 0.4) - 0.012, 1.446), (x1, yy(x1) - 0.003, z1), r0 * 1.15))
    for sx in (1, -1):
        for k, (dy, zz) in enumerate(((-0.040, 1.268), (-0.022, 1.285))):
            locks.append(s.lock((sx * 0.130, dy, 1.385), (sx * 0.147, dy - 0.010, 1.325), (sx * 0.133, dy - 0.018, zz), 0.013))
    strands = lambda x, y, z: 0.0011 * np.sin(240 * (x * 0.55 - y * 0.35 + 0.5 * z) + 3 * np.sin(38 * z)) * s.bump(z, 1.22, 1.30)
    put(ch, "hair", "head", s.push(s.add(0.007, cap_, *locks), strands), (-0.22, -0.21, 1.17), (0.22, 0.22, 1.58), 0.0030, hair, lambda x, y, z: s.bump(z, 1.40, 1.52) * 0.8, deep=(0.005, 0.012, 0.028))
    # scarf: two soft wraps and a knot; the tail is its own piece, so it can fly
    def folds(R, zc, tilt, amp):
        def g(x, y, z):
            t = np.arctan2(y, x)
            ph = np.arctan2(z - zc - tilt * y, np.sqrt(x * x + (y / 0.92) ** 2) - R)
            return amp * np.sin(5 * ph + 1.5 * t + 0.8 * np.sin(2 * t)) + amp * 0.5 * np.sin(9 * ph - 2 * t)
        return g
    sc = s.add(0.006, s.push(s.ring((0, 0.008, 1.112), 0.078, 0.027, 0.95, (8, 0, 0)), folds(0.078, 1.112, 0.14, 0.0030)),
               s.push(s.ring((0, 0.000, 1.068), 0.097, 0.031, 0.90, (12, -5, 0)), folds(0.097, 1.068, 0.21, 0.0036)))
    put(ch, "scarf", "chest", s.add(0.006, sc, s.push(s.ell((0.055, -0.100, 1.045), (0.027, 0.022, 0.030), (0, 25, 0)), lambda x, y, z: 0.002 * np.sin(260 * x + 90 * z))), (-0.17, -0.17, 0.99), (0.17, 0.16, 1.17), 0.004, scarf)
    # the jacket: a waist, a collar, a hem that stands off her hips, seams and a buttoned front
    body = s.add(0.07, s.ell((0, 0.004, 0.965), (0.150, 0.098, 0.115)), s.ell((0, 0.006, 0.835), (0.112, 0.082, 0.10)), s.ell((0, 0.004, 0.735), (0.132, 0.100, 0.085)), s.mir(s.ell((0.135, 0.0, 1.015), (0.055, 0.055, 0.050))))
    body = s.cut(0.008, body, s.half((0, 0, 1), 0.672))
    body = s.add(0.006, body, s.both(0.004, s.grow(body, 0.008), s.box((0, 0, 0.690), (0.3, 0.3, 0.014), 0.004)))
    body = s.groove(body, lambda x, y, z: np.where(y < 0, x - 0.018, 9.0), 0.0035, 0.007)
    body = s.push(s.groove(body, lambda x, y, z: np.where(y < 0, np.abs(x) - 0.075 - (z - 0.8) * 0.12, np.abs(x) - 0.07), 0.003, 0.004), lambda x, y, z: 0.004 * np.sin(z * 70 + 3 * np.sin(4 * x / 0.1)) * s.bump(-np.abs(z - 0.835), -0.08, -0.01))
    put(ch, "jacket", "chest" if False else "spine", body, (-0.24, -0.17, 0.655), (0.24, 0.17, 1.09), 0.0045, jacket)
    put(ch, "buttons", "spine", s.add(0, *[s.ell((0.036, -0.108 + dy, z), (0.0095, 0.006, 0.0095)) for z, dy in ((0.98, 0.008), (0.915, 0.013), (0.85, 0.022), (0.785, 0.013), (0.72, 0.004))]),
        (0.015, -0.13, 0.70), (0.06, -0.06, 1.0), 0.0025, mats.bronze())
    put(ch, "hips", "hips", s.add(0.04, s.ell((0, 0.004, 0.655), (0.118, 0.092, 0.075)), s.mir(s.ell((ch.hw, 0, 0.625), (0.062, 0.070, 0.06)))), (-0.19, -0.13, 0.54), (0.19, 0.13, 0.76), 0.005, cream)
    # the satchel and its strap
    strap = s.both(0.004, s.shell(s.grow(body, 0.007), 0.0045), s.box((0, 0, 0.90), (0.30, 0.30, 0.017), 0.004, (0, 40, 0)))
    put(ch, "strap", "spine", strap, (-0.24, -0.17, 0.66), (0.24, 0.17, 1.10), 0.004, leather)
    bag = s.add(0.004, s.box((-0.185, 0.02, 0.650), (0.034, 0.085, 0.065), 0.018, (0, 6, 0)), s.box((-0.203, 0.02, 0.672), (0.026, 0.090, 0.048), 0.014, (0, 6, 0)))
    put(ch, "bag", "hips", s.add(0.002, bag, s.box((-0.232, 0.02, 0.640), (0.005, 0.011, 0.020), 0.003, (0, 6, 0))), (-0.27, -0.10, 0.56), (-0.12, 0.14, 0.75), 0.004, leather)
    for sd, sx in (("L", 1), ("R", -1)):
        sh, el = ch.bone_pts(f"upperarm.{sd}")
        _, wr = ch.bone_pts(f"forearm.{sd}")
        _, hd_ = ch.bone_pts(f"hand.{sd}")
        bar(ch, f"ua.{sd}", f"upperarm.{sd}", sh, el, 0.052, 0.041, 0.004, jacket, fold=0.0035)
        cuff = s.cyl((wr.x, wr.y, wr.z + 0.045), 0.046, 0.022, 0.008)
        bar(ch, f"fa.{sd}", f"forearm.{sd}", el, tuple(wr + Vector((0, 0, 0.04))), 0.041, 0.034, 0.004, jacket, extra=(cuff,), k=0.006, fold=0.003)
        bar(ch, f"wrist.{sd}", f"forearm.{sd}", tuple(wr + Vector((0, 0, 0.05))), wr, 0.024, 0.021, 0.004, skin)
        w = 0.55 * ch.hand_len
        palm = s.add(0.012, s.ell(tuple((wr + hd_) / 2), (0.017, w * 0.48, 0.040)), s.ell(tuple(hd_), (0.015, w * 0.50, 0.018)), s.ell((wr.x - sx * 0.006, wr.y - w * 0.32, wr.z - 0.028), (0.016, 0.018, 0.024)))
        lo, hi = around((wr, hd_), 0.055)
        put(ch, f"palm.{sd}", f"hand.{sd}", palm, lo, hi, 0.0035, skin)
        fingers(ch, sd, 0.0112, skin, 0.0028)
        th, kn = ch.bone_pts(f"thigh.{sd}")
        _, an = ch.bone_pts(f"shin.{sd}")
        bar(ch, f"thigh.{sd}", f"thigh.{sd}", th, kn, 0.069, 0.050, 0.005, cream, fold=0.003)
        top = kn.z - 0.075
        bar(ch, f"shin.{sd}", f"shin.{sd}", kn, (kn.x, 0.0, top - 0.015), 0.050, 0.043, 0.005, cream, fold=0.003)
        boot = s.add(0.012, s.cap((kn.x, 0.002, top), (an.x, 0.0, an.z), 0.052, 0.043), s.cyl((kn.x, 0.002, top + 0.004), 0.061, 0.020, 0.010))
        boot = s.push(boot, lambda x, y, z: 0.0035 * np.sin(z * 120 + 2 * np.sin(3 * np.arctan2(y, x - an.x))) * s.bump(-z, -0.22, -0.10))
        put(ch, f"boot.{sd}", f"shin.{sd}", s.cut(0.004, boot, s.half((0, 0, 1), an.z - 0.03)), (an.x - 0.10, -0.10, 0.02), (an.x + 0.10, 0.10, top + 0.06), 0.0045, leather)
        shoe = s.add(0.03, s.ell((an.x, 0.004, 0.062), (0.046, 0.052, 0.050)), s.ell((an.x + sx * 0.004, -0.085, 0.040), (0.046, 0.068, 0.034)))
        sole = s.both(0.004, s.grow(shoe, 0.006), s.half((0, 0, 1), 0.018))
        put(ch, f"shoe.{sd}", f"foot_ik.{sd}", s.cut(0.003, s.add(0.002, shoe, sole), s.half((0, 0, 1), 0.0)), (an.x - 0.08, -0.18, -0.01), (an.x + 0.08, 0.08, 0.13), 0.004, leather)
    return ch


def hang(o, e):
    """On an empty of the face, staying where it was modelled."""
    bpy.context.view_layer.update()
    o.parent = e
    o.matrix_parent_inverse = e.matrix_world.inverted()


def keys(o, zm):
    """The mouth's shapes, moved on the sculpted head: open, smile, frown, wide (teeth together)."""
    P = np.array([v.co for v in o.data.vertices])
    x, y, z = P.T
    front = 1 - s.bump(y, -0.085, -0.02)
    o.shape_key_add(name="Basis")
    low = 1 - s.bump(z, zm - 0.0030, zm + 0.0030)
    wide = np.exp(-(x / 0.050) ** 4)
    near = np.exp(-((z - zm) / 0.030) ** 2) * front
    corner = np.exp(-((np.abs(x) - 0.034) / 0.020) ** 2) * near
    jaw = low * front * (0.35 + 0.65 * np.exp(-(x / 0.040) ** 2))
    for n, d in (("open", (0 * x, 0.006 * jaw, -0.026 * jaw * (1 - s.bump(-z, -1.17, -1.10)) + 0.003 * (1 - low) * wide * near)),
                 ("smile", (0.010 * np.sign(x) * corner, 0.004 * corner, 0.013 * corner - 0.002 * wide * near)),
                 ("frown", (0.002 * np.sign(x) * corner, 0 * x, -0.010 * corner + 0.003 * wide * near)),
                 ("wide", (0.012 * np.sign(x) * corner, 0.003 * corner, (0.007 * (1 - low) - 0.007 * low) * near * np.exp(-(x / 0.034) ** 4)))):
        k = o.shape_key_add(name=n)
        k.value = 0.0  # (this Blender adds a key switched on)
        k.data.foreach_set("co", (P + np.stack(d, 1)).astype(np.float32).ravel())


# ------------------------------------------------------------------ Orsolo
def turned(profile, c=(0, 0)):
    """A solid of revolution: profile = [(z, r), ...] from the bottom up."""
    Z, R = (np.array(v, float) for v in zip(*profile))

    def f(x, y, z):
        r = np.sqrt((x - c[0]) ** 2 + (y - c[1]) ** 2)
        side = (r - np.interp(z, Z, R)) * 0.85
        a, b = side, np.maximum(Z[0] - z, z - Z[-1])
        return np.minimum(np.maximum(a, b), 0) + np.sqrt(np.maximum(a, 0) ** 2 + np.maximum(b, 0) ** 2)
    return f


def orsolo(name="orsolo"):
    ch = Char(name, dict(H=2.7, head_h=0.17, shoulders=0.42, hips=0.17, hip=0.455, upperarm=0.20, forearm=0.18, hand_k=1.9))
    bronze, quilt, rope, iron = mats.bronze(), mats.quilt(), mats.rope(), mats.iron()
    lamp = mats.glow("lamp", "#FF7A12", 2.2)
    nz = ch.neck_z  # 2.16
    b0 = nz - 0.10  # the bell's lip sits on his collar
    prof = [(b0, 0.362), (b0 + 0.030, 0.366), (b0 + 0.065, 0.330), (b0 + 0.11, 0.290), (b0 + 0.17, 0.258), (b0 + 0.27, 0.234), (b0 + 0.40, 0.220), (b0 + 0.48, 0.198), (b0 + 0.535, 0.152), (b0 + 0.565, 0.085), (b0 + 0.572, 0.02)]
    out = turned(prof)
    bell = s.cut(0.006, out, turned([(z - 0.03, max(0.005, r - 0.030)) for z, r in prof]))
    bands = [s.ring((0, 0, b0 + dz), r, 0.011) for dz, r in ((0.035, 0.364), (0.115, 0.290), (0.137, 0.278), (0.435, 0.214), (0.455, 0.208))]
    top = b0 + 0.565
    loops = [s.ring((math.cos(a) * 0.045, math.sin(a) * 0.045, top + 0.035), 0.042, 0.015, 1.0, (90, 0, math.degrees(a))) for a in (0, math.pi / 3, 2 * math.pi / 3)]
    bell = s.add(0.012, bell, *bands, *loops, s.cyl((0, 0, top), 0.075, 0.018, 0.008))
    ez = b0 + 0.285
    # the slit he sees through, and the crack that runs up from the lip over his left eye
    zig = [(0.245, b0 - 0.05), (0.180, b0 + 0.075), (0.205, b0 + 0.145), (0.150, b0 + 0.215), (0.150, b0 + 0.330), (0.182, b0 + 0.385), (0.150, b0 + 0.440)]
    crack = [s.cap((x0, -0.42, z0), (x0 * 0.62, -0.05, z0), 0.0) for x0, z0 in ()]

    def crk(x, y, z):
        cx = np.interp(z, [q[1] for q in zig], [q[0] for q in zig])
        w = np.interp(z, [b0 - 0.05, b0 + 0.2, b0 + 0.44], [0.021, 0.013, 0.0005])
        return np.maximum(np.maximum(np.abs(x - cx) - w, y), np.maximum(z - (b0 + 0.44), (b0 - 0.05) - z))
    slit = s.box((0, -0.2, ez), (0.135, 0.18, 0.027), 0.024)
    bell = s.cut(0.007, bell, slit, crk)
    bell = s.push(bell, lambda x, y, z: 0.0022 * np.sin(41 * x + 7) * np.sin(37 * z) * np.sin(33 * y + 2))
    verdi = lambda x, y, z: np.clip(0.95 * s.bump(np.sin(9 * np.arctan2(y, x) + 5 * np.sin(6 * z)) * 0.5 + 0.35 * np.sin(23 * x) * np.sin(19 * y) + 1.6 * (b0 + 0.23 - z), 0.12, 0.75) + 0.55 * s.bump(z, top - 0.06, top + 0.02), 0, 1)
    hd = put(ch, "bell", "head", bell, (-0.40, -0.40, b0 - 0.04), (0.40, 0.40, top + 0.12), 0.0062, bronze, verdi)
    ch.head_obj, ch.head_z0, ch.head_h, ch.head_r = hd, b0, 0.57, 0.24
    put(ch, "dark", "head", s.ell((0, 0.03, ez - 0.02), (0.165, 0.15, 0.20)), (-0.2, -0.16, ez - 0.25), (0.2, 0.22, ez + 0.21), 0.012, mats.paint("inside", "#120D10", rough=0.95, bump=0))
    put(ch, "ember", "head", s.add(0, s.cap((0.185, -0.125, b0 + 0.02), (0.165, -0.115, b0 + 0.19), 0.024), s.cap((0.150, -0.105, b0 + 0.35), (0.145, -0.100, b0 + 0.42), 0.016)), (0.08, -0.17, b0 - 0.02), (0.23, -0.05, b0 + 0.46), 0.006, mats.glow("ember", "#FF7A1C", 2.2))
    for sd, sx in (("L", 1), ("R", -1)):  # two lamp eyes on empties: they look, narrow and go out
        e = ch.feature(f"eye.{sd}", (sx * 0.062, -0.135, ez))
        hang(s.mesh(f"{name}-eye.{sd}", s.both(0.004, s.ell((sx * 0.062, -0.135, ez), (0.034, 0.018, 0.019)), s.half((sx * -0.35, 0, 1), ez + 0.010 - 0.35 * 0.062)), (sx * 0.062 - 0.05, -0.17, ez - 0.04), (sx * 0.062 + 0.05, -0.10, ez + 0.04), 0.0025, lamp), e)
    # the coat: heavy low, sloping shoulders, quilted in diamonds, split at the front
    coat = s.add(0.22, s.ell((0, 0.02, 1.80), (0.44, 0.30, 0.34)), s.ell((0, -0.04, 1.42), (0.45, 0.38, 0.36)), s.mir(s.ell((0.44, 0.02, 1.965), (0.19, 0.19, 0.17))), s.cap((0, 0.0, 1.86), (0, 0.0, 1.94), 0.21))
    coat = s.cut(0.012, coat, s.half((0, 0, 1), 1.22))

    def quilted(x, y, z):
        th = np.arctan2(x, -y) * 0.40
        q = 0.105
        u, v = (th + z * 0.75) / q, (th - z * 0.75) / q
        return 0.016 * np.minimum(np.abs(np.sin(np.pi * u)), np.abs(np.sin(np.pi * v))) ** 0.55
    coatq = s.groove(s.push(coat, quilted), lambda x, y, z: np.where(y < 0, x + 0.01, 9.0), 0.008, 0.028)
    put(ch, "coat", "spine", coatq, (-0.72, -0.50, 1.20), (0.72, 0.42, 2.36), 0.0095, quilt, lambda x, y, z: s.bump(-z, -1.45, -1.25))
    collar = s.push(s.ring((0, 0.0, 2.005), 0.262, 0.050, 0.92, (4, 0, 0), 1.2), lambda x, y, z: 0.010 * np.abs(np.sin(11 * np.arctan2(y, x))) ** 0.6)
    put(ch, "collar", "chest", collar, (-0.40, -0.40, 1.88), (0.40, 0.40, 2.13), 0.009, quilt, lambda x, y, z: 0 * z + 1)
    # the rope: three turns round his middle and a knot
    twist = lambda x, y, z: 0.0065 * np.sin(26 * np.arctan2(y, x) + 95 * z)
    R_ = lambda dz: [s.ring((0, -0.025, 1.285 + dz), 0.462 + (0.006 if dz else 0), 0.027, 0.835, (r, t, 0)) for r, t in ((dz * 6, dz * 25),)]
    turns = s.push(s.add(0.004, *R_(-0.05), *R_(0.004), *R_(0.058)), twist)
    knot = s.push(s.add(0.012, s.ring((0.10, -0.435, 1.28), 0.055, 0.027, 1, (78, 0, 20)), s.chain([(0.10, -0.45, 1.25), (0.13, -0.475, 1.12), (0.115, -0.465, 0.98)], [0.026, 0.026, 0.028], 0.01), s.chain([(0.07, -0.455, 1.25), (0.045, -0.47, 1.14), (0.05, -0.462, 1.05)], [0.026, 0.026, 0.03], 0.01)), lambda x, y, z: 0.006 * np.sin(150 * z + 60 * x))
    put(ch, "rope", "hips", s.add(0.006, turns, knot), (-0.54, -0.55, 0.93), (0.54, 0.44, 1.42), 0.0085, rope)
    # the coat's skirt, front open, behind the rope
    sk = turned([(0.74, 0.50), (0.88, 0.475), (1.08, 0.445), (1.30, 0.430)])
    sk2 = lambda x, y, z: sk(x, (y + 0.02) / 0.84, z) * 0.84
    skq = s.cut(0.02, s.shell(s.push(sk2, lambda x, y, z: 0.022 * np.sin(9 * np.arctan2(y, x)) * s.bump(-z, -1.2, -0.75) + quilted(x, y, z) * 0.8), 0.019), lambda x, y, z: np.maximum(np.abs(x) - 0.05 - 0.40 * (1.25 - z), y), s.half((0, 0, 1), 0.75))
    o = s.mesh(f"{name}-skirt", s.both(0.01, skq, s.half((0, 0, 1), 1.29)), (-0.62, -0.55, 0.71), (0.62, 0.52, 1.32), 0.0095, quilt, lambda x, y, z: s.bump(-z, -0.90, -0.77))
    ch.rig.attach(o, "hips")
    # the clapper of his bell on a chain
    links = [s.ring((sx * (0.20 - 0.022 * i), -0.255 - 0.0165 * i - 0.012 * (i > 4), 2.02 - 0.047 * i), 0.021, 0.0075, 1, (90 * (i % 2) + 20, 0, 25 * sx)) for sx in (1, -1) for i in range(9)]
    cl = turned([(1.36, 0.004), (1.375, 0.034), (1.41, 0.058), (1.45, 0.058), (1.49, 0.036), (1.53, 0.022), (1.60, 0.018), (1.625, 0.026), (1.635, 0.008)], (0, -0.452))
    put(ch, "clapper", "spine", s.add(0.004, *links, cl), (-0.26, -0.54, 1.33), (0.26, -0.20, 2.08), 0.0062, iron)
    for sd, sx in (("L", 1), ("R", -1)):
        sh, el = ch.bone_pts(f"upperarm.{sd}")
        _, wr = ch.bone_pts(f"forearm.{sd}")
        _, hd_ = ch.bone_pts(f"hand.{sd}")
        ql = lambda x, y, z, cx=sh.x: 0.012 * np.abs(np.sin(np.pi * z / 0.105)) ** 0.5
        put(ch, f"ua.{sd}", f"upperarm.{sd}", s.push(s.cap((sh.x, sh.y, sh.z - 0.04), tuple(el), 0.148, 0.126), ql), *around((sh, el), 0.20), 0.0085, quilt)
        coil = s.push(s.add(0.004, *[s.ring((sh.x, sh.y, sh.z - 0.25 - 0.046 * i), 0.143 - 0.003 * i, 0.022, 1, (0, sx * 4, 0)) for i in range(3)]), lambda x, y, z, cx=sh.x: 0.006 * np.sin(17 * np.arctan2(y, x - cx) + 95 * z))
        put(ch, f"coil.{sd}", f"upperarm.{sd}", coil, *around([sh + Vector((0, 0, -0.25)), sh + Vector((0, 0, -0.35))], 0.20), 0.0075, rope)
        c = (sh.x + sx * 0.012, sh.y)  # a small bell on each shoulder, tipped outward
        dome = [(sh.z - 0.165, 0.238), (sh.z - 0.140, 0.240), (sh.z - 0.10, 0.216), (sh.z - 0.02, 0.196), (sh.z + 0.06, 0.168), (sh.z + 0.115, 0.115), (sh.z + 0.140, 0.03)]
        pd = s.add(0.010, s.cut(0.006, turned(dome, c), turned([(z - 0.026, max(0.005, q - 0.024)) for z, q in dome], c)), s.ring((*c, sh.z - 0.138), 0.240, 0.011), s.ring((*c, sh.z - 0.080), 0.212, 0.008), s.ell((*c, sh.z + 0.145), (0.032, 0.032, 0.028)))
        o = put(ch, f"pauldron.{sd}", f"upperarm.{sd}", pd, *around([sh + Vector((0, 0, 0.02))], 0.29), 0.0065, bronze, lambda x, y, z, q=sh.z: np.clip(s.bump(np.sin(23 * x + 1) * np.sin(21 * y) + 1.2 * (q - 0.06 - z) / 0.12, 0.3, 1.0), 0, 1))
        bar(ch, f"fa.{sd}", f"forearm.{sd}", el, wr, 0.128, 0.10, 0.0085, quilt, pad=0.05)
        g0, g1 = el.lerp(wr, 0.30).z, wr.z - 0.02  # a bronze gauntlet, flared at the elbow
        gf = turned([(g1, 0.098), (g1 + 0.06, 0.104), (lerp(g1, g0, 0.55), 0.132), (g0 - 0.03, 0.160), (g0, 0.170)], (wr.x, wr.y))
        gf = s.add(0.008, s.cut(0.006, gf, turned([(g0 - 0.10, 0.10), (g0 + 0.02, 0.153)], (wr.x, wr.y))), s.ring((wr.x, wr.y, g0 - 0.008), 0.163, 0.011), s.ring((wr.x, wr.y, g1 + 0.035), 0.104, 0.013),
                   *[s.ell((wr.x + math.cos(a) * 0.147, wr.y + math.sin(a) * 0.147, g0 - 0.055), 0.013) for a in np.arange(8) * math.pi / 4])
        put(ch, f"gauntlet.{sd}", f"forearm.{sd}", gf, *around([Vector((wr.x, wr.y, g0)), Vector((wr.x, wr.y, g1))], 0.20), 0.007, bronze, lambda x, y, z: s.bump(np.sin(31 * x) * np.sin(29 * z + 2), 0.25, 0.8) * 0.8)
        w = 0.55 * ch.hand_len
        palm = s.add(0.03, s.ell(tuple((wr + hd_) / 2), (0.052, w * 0.50, 0.085)), s.ell(tuple(hd_), (0.046, w * 0.54, 0.042)), s.box((wr.x + sx * 0.030, wr.y, (wr.z + hd_.z) / 2), (0.022, w * 0.40, 0.055), 0.014))
        put(ch, f"palm.{sd}", f"hand.{sd}", palm, *around((wr, hd_), 0.14), 0.0065, bronze, lambda x, y, z: s.bump(np.sin(37 * y) * np.sin(29 * z + 2), 0.25, 0.8) * 0.7)
        fingers(ch, sd, 0.0305, bronze, 0.0055)
        th, kn = ch.bone_pts(f"thigh.{sd}")
        _, an = ch.bone_pts(f"shin.{sd}")
        bar(ch, f"thigh.{sd}", f"thigh.{sd}", th, kn, 0.17, 0.125, 0.009, mats.leather(), pad=0.04, fold=0.005)
        boot = s.add(0.02, s.cap((kn.x, 0, kn.z - 0.06), (an.x, 0, an.z), 0.135, 0.105), s.cyl((kn.x, 0, kn.z - 0.10), 0.158, 0.035, 0.012), s.cyl((an.x, 0, an.z + 0.07), 0.130, 0.022, 0.010), s.ell((kn.x, -0.115, kn.z - 0.01), (0.085, 0.055, 0.095)))
        put(ch, f"greave.{sd}", f"shin.{sd}", boot, *around((kn, an), 0.21), 0.0085, iron)
        shoe = s.add(0.06, s.ell((an.x, 0.02, 0.11), (0.125, 0.14, 0.11)), s.ell((an.x + sx * 0.015, -0.20, 0.085), (0.130, 0.165, 0.085)))
        shoe = s.add(0.01, shoe, s.both(0.008, s.grow(shoe, 0.014), s.half((0, 0, 1), 0.045)), *[s.ell((an.x + sx * 0.015 + dx, -0.335 + 0.03 * abs(dx) / 0.07, 0.115 - 0.02 * abs(dx) / 0.07), 0.016) for dx in (-0.07, 0, 0.07)])
        put(ch, f"shoe.{sd}", f"foot_ik.{sd}", s.cut(0.006, shoe, s.half((0, 0, 1), 0.0)), (an.x - 0.19, -0.42, -0.02), (an.x + 0.19, 0.21, 0.27), 0.008, iron)
    return ch


def lerp(a, b, t):
    return a + (b - a) * t
