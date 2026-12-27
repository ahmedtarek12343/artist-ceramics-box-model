# The mountain Short's five sets (mshots.py says what moves when; people face -y, as in sets.py):
#   out    a valley in the sun, and a whole mountain in the air over it: it comes down, it splits in two, Superman holds it up in the sky
#   mine   an old mine under that mountain: the rock on their hands, props of timber that snap, lanterns that swing and at last go out
#   war    the same work in the Secret Wars comic: another cave, violet and ember, no timber, no lamps
#   range  that cave from outside, by night: the whole range on one pair of hands
#   press  the machine Spider-Man was once stuck under
# Umber rock and amber lamps, a green and gold valley, a violet night: none of it a hero's own colour.
import math
import os
import random
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Vector, noise

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "spider")]
import dress
import kit
import mats
import sets as S
import world as W
import mshots as SL

U = SL.U
b = SL.b
FR = range(-1, SL.N + 1)
CUTS = (b.split, b.day, b.dark, b.war, b.think, b.sky)  # (what stands elsewhere after a cut is there at once: no blur across it)


def held(o):
    """Keys either side of a cut never blend into each other."""
    for fc in kit.fcurves(o.animation_data.action):
        for q in fc.keyframe_points:
            if round(q.co.x) + 1 in CUTS:
                q.interpolation = "CONSTANT"


def k_(o, path, f, v, i=-1):
    setattr(o, path, v) if i < 0 else getattr(o, path).__setitem__(i, v)
    o.keyframe_insert(path, frame=f, index=i)


def crag(p, k, seed):
    """How far rock stands out at a place: big lumps, then ledges, then chips."""
    q = Vector(p) * k + Vector((seed, 0, 0))
    a = noise.noise(q * 0.55) * 0.55 + noise.noise(q * 1.3) * 0.27
    w = Vector((noise.noise(q * 1.1), noise.noise(q * 1.1 + Vector((9, 0, 0))), noise.noise(q * 1.1 + Vector((0, 9, 0))))) * 0.5
    c = 0.0
    for f, amp in ((1.15, 0.32), (2.4, 0.10)):
        d, at = noise.voronoi((q + w) * f)
        e = min(1.0, (1.5 if f < 2 else 1.1) * (d[1] - d[0]))
        c += amp * e * (1.0 + 0.7 * noise.noise(at[0] * 3.7))
    return a + c + 0.05 * noise.noise(q * 7)


def rocky(o, deg=32):
    """Smooth stone with real edges: only a turn sharper than this is an edge."""
    o.data.shade_smooth()
    o.data.set_sharp_from_angle(angle=math.radians(deg))
    return o


def seam(y, z):
    """Where the mountain splits (x), on its front and all the way through."""
    return 0.10 + 0.10 * noise.noise(Vector((3.0, y * 1.1, z * 0.9))) + 0.11 * noise.noise(Vector((7.0, y * 2.6, z * 2.2))) * (1 if z > 0.12 else 0.4) + 0.035 * noise.noise(Vector((1.0, y * 7, z * 6)))


def dents(rock, side):
    """Where hands are: the stone is starred and cracked round every palm, so a hand is ON it."""
    m = S.plainm("m-crackd", "#33201A", 0.95, noise=0.0, bump=0.0)
    R = np.random.default_rng(12)
    bm = bmesh.new()
    span = dict(hulk=0.44 * 1.07, thor=0.34 * 0.89, super=0.34 * 0.89, cap=0.30 * 0.82, spidey=0.36 * 0.80)
    spots = [(SL.P[w][0] + sd * U * k, SL.P[w][1]) for w, k in span.items() for sd in (-1, 1)] + [(SL.HL[0] + sd * 0.36, SL.HL[1]) for sd in (-1, 1)] + [(SL.HR[0] + sd * 0.185, SL.HR[1]) for sd in (-1, 1)]
    for x, y in spots:
        if (x - 0.12) * side < 0.05:
            continue
        for i in range(5):
            a, p, w = i * 1.26 + R.uniform(-0.5, 0.5), Vector((x, y - 0.02, -0.003)), R.uniform(0.005, 0.008)
            ln = R.uniform(0.03, 0.08)
            row = []
            for j in range(4):
                n_ = Vector((-math.sin(a), math.cos(a), 0)) * w * (1 - j / 3.2)
                row.append((bm.verts.new(p + n_), bm.verts.new(p - n_)))
                p = p + Vector((math.cos(a), math.sin(a), 0)) * ln
                a += R.uniform(-0.6, 0.6)
            for u, v in zip(row, row[1:]):
                bm.faces.new((u[0], u[1], v[1], v[0]))
    o = W.obj(f"b-dents{side}", bm, m)
    o.parent = rock


def half(side, m, war=False):
    """One half of the rock: flat underneath to the millimetre where hands are (nothing ever hangs below z = 0), crags on its face, a jagged
    side where it splits from the other half."""
    X, Y0, Y1, H = 5.2, -0.78, 4.6 if war else 3.1, 4.4
    bm = bmesh.new()
    nx, ny, nz = 92, 40, 74
    V = {}

    def v(i, j, k):
        if (i, j, k) in V:
            return V[i, j, k]
        t = (i / nx) ** 1.35
        y, z = Y0 + (Y1 - Y0) * (j / ny) ** 1.25, H * (k / nz) ** 1.15
        x0 = seam(y, z)
        x = x0 + side * (X - abs(x0)) * t
        p = Vector((x, y, z))
        out = crag(p, 1.0, 0)
        edge = min(1.0, z / 0.35)  # (its lower edge keeps its line, only nibbled)
        if j == 0 or (k > 0 and i > 0 and j < 3):
            p.y += (-0.62 * out * edge - 0.10 * noise.noise(p * 5) + 0.10 * z) * (1 if j == 0 else 0.5)
        if k == 0:
            p.z = max(0.0, 0.16 * crag(p, 1.2, 40)) * min(1.0, max(0.0, abs(y - 0.35) - 0.62) / 0.4)
        V[i, j, k] = bm.verts.new(p)
        return V[i, j, k]

    q = lambda a, b, c, d: bm.faces.new((a, b, c, d) if side > 0 else (d, c, b, a))
    for i in range(nx):
        for k in range(nz):
            q(v(i, 0, k), v(i + 1, 0, k), v(i + 1, 0, k + 1), v(i, 0, k + 1))
        for j in range(ny):
            q(v(i, j + 1, 0), v(i + 1, j + 1, 0), v(i + 1, j, 0), v(i, j, 0))
    for j in range(ny):
        for k in range(nz):
            q(v(0, j + 1, k), v(0, j, k), v(0, j, k + 1), v(0, j + 1, k + 1))
    o = rocky(W.obj(f"rock{'R' if side > 0 else 'L'}", bm, m, smooth=False))
    if not war:
        dents(o, side)
    o["moves"] = True
    for f in FR:
        r = SL.R[min(max(f, 0), SL.N)]
        k_(o, "location", f, side * r[2] + (SL.aside(f) if side > 0 else 0.0), 0)
        k_(o, "location", f, U * r[0 if side < 0 else 1] + 0.02, 2)
    held(o)
    return o


def shell(m):
    """The mine's own walls: a tunnel of rock round the place, open toward the camera, that never closes on the falling rock."""
    bm = bmesh.new()
    n, L = 96, 40
    rows = []
    for j in range(L + 1):
        y = -5.0 + 15.0 * j / L
        row = []
        for i in range(n + 1):
            a = math.pi * (1.10 - 1.20 * i / n)
            R = 4.1 + 0.9 * math.sin(a) ** 2 * 1.6
            p = Vector((R * math.cos(a), y, R * 1.25 * math.sin(a)))
            nrm = Vector((-math.cos(a), 0, -math.sin(a)))
            row.append(bm.verts.new(p + nrm * (0.9 * crag(p, 0.7, 90) - 0.1)))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for i in range(n):
            bm.faces.new((a[i], b[i], b[i + 1], a[i + 1]))
    rocky(W.obj("walls", bm, m, smooth=False))


def prop_post(x, y, m, seed, lean, cut=0.95, fold=0.42):
    """A mine prop: when the rock lands it breaks in the middle, its two ends jump apart and it folds out sideways and lies down."""
    R = np.random.default_rng(seed)
    top0 = U * 3.3 + 0.02
    parts = []
    for up in (0, 1):
        bm = bmesh.new()
        h0, h1 = (0.0, cut) if not up else (0.0, top0 - cut)
        for sx, sy in ((0, 0),):
            S.cy(bm, (sx, sy, (h0 + h1) / 2), 0.105, h1 - h0, 12, 0.098)
        for i in range(9):  # splinters at the break
            a = i * 0.7
            S.cy(bm, (0.06 * math.cos(a), 0.06 * math.sin(a), (h1 if not up else 0.0) + (0.05 if not up else -0.05)), 0.022, R.uniform(0.08, 0.26), 5, 0.002, rot=(0 if not up else math.pi, 0, 0))
        o = W.obj(f"b-post{seed}{up}", bm, m, bevel=0.008)
        parts.append(o)
    lo, hi = parts
    f0 = b.post - 1
    for f in FR:
        t = max(0, f - f0)
        z = U * SL.R[min(max(f, 0), SL.N)][0] + 0.02
        u = min(1.0, t / 13)
        u = u * u * (3 - 2 * u)
        lo.location, lo.rotation_euler = (x, y, 0), (0.05 * u, lean * fold * u, 0)
        # the upper half: pushed off the lower one by the rock, it turns over and drops beside it
        g = min(1.0, t / 16)
        hx, hz = x + lean * (0.16 * min(1, t / 3) + 0.95 * g), max(0.12, cut - 1.0 * g * g + 0.12 * math.sin(math.pi * g))
        if t == 0:
            hi.location, hi.rotation_euler = (x, y, cut), (0, 0, 0)
        else:
            hi.location, hi.rotation_euler = (hx, y - 0.25 * g, hz), (0.25 * g, lean * (0.25 * min(1, t / 3) + 1.27 * g), 0.4 * g)
        for o in parts:
            o.keyframe_insert("location", frame=f)
            o.keyframe_insert("rotation_euler", frame=f)


def lantern(x, y, z, size, seed, k):
    """A lantern on a chain from the wall's beam: it swings from the blow, and its light with it."""
    e = W.gltf("Lantern_01", (0, 0, 0), size)
    piv = bpy.data.objects.new("lantern-hook", None)
    bpy.context.scene.collection.objects.link(piv)
    piv.location = (x, y, z)
    bpy.context.view_layer.update()
    P = [o.matrix_world @ Vector(c) for o in e.children_recursive if o.type == "MESH" for c in o.bound_box]
    top = max(p.z for p in P)
    e.parent = piv
    e.location = (0, 0, -top - 0.42)
    bm = bmesh.new()
    for i in range(7):
        S.cy(bm, (0, 0, -0.03 - 0.06 * i), 0.012, 0.055, 6, rot=(0.3 * (-1) ** i, 0, 0))
    ch = W.obj("b-chain", bm, bpy.data.materials["m-iron"])
    ch.parent = piv
    l = W.light("POINT", (0, 0, 0), (0, 0, -1), "#FFB457", k, 0.09, "lantern", False)  # (no shadow: its own cage shut its light in, and seven of them were three quarters of the render time)
    l.parent = piv
    l.location = (0, 0, -top * 0.5 - 0.42)
    b_ = kit.ball((0, 0, 0), (0.034 * size,) * 3, mats.glow(f"m-flame{seed}", "#FFC46A", 16.0), sub=2)
    b_.parent, b_.location = piv, (0, 0, -top * 0.52 - 0.42)
    b_.visible_shadow = False
    dead = b.out if seed == 1 else b.out - 9  # it goes out for good
    for f in FR:
        a = 0.05 * math.sin(f * 0.09 + seed)
        for f0, q in ((b.post, 0.5), (b.snap + 4, 0.42), (b.hit, 0.45), (b.floor, 0.5)):
            t = f - f0
            a += q * math.exp(-t / 34) * math.sin(t * 0.21) if t > 0 else 0.0
        piv.rotation_euler = (0.4 * a, a, 0)
        piv.keyframe_insert("rotation_euler", frame=f)
        on = 1.0 if f < dead - 14 else 0.0 if f >= dead else (0.25 if (f - dead) % 5 < 2 else 0.85)
        l.data.energy = k * on * (1 + 0.10 * math.sin(f * 0.8 + seed) + 0.07 * math.sin(f * 1.9))
        l.data.keyframe_insert("energy", frame=f)
        b_.scale = (max(0.001, on),) * 3
        b_.keyframe_insert("scale", frame=f)


def by(o, path, pts, i=-1):
    """Keys (frame, value), and nothing blended across a cut."""
    for f, v in pts:
        k_(o, path, f, v, i)


def shield3d():
    """Captain America's shield, a real one: a shallow bowl, red, white, red, blue and its star. It lies by him, stands wedged under the
    mountain, shoots out, rings off what it hits and spins out flat on the floor."""
    R = 0.27
    mats_ = [dress.worn(f"b-sh{i}", c_, "#FFFFFF", 0.22, metal=0.55, coat=0.5, scuff=0.25, dirt="#3A1A1A") for i, c_ in enumerate(("#C8202A", "#EEF1F8", "#2450B8"))]
    bm = bmesh.new()
    prof = [(0.0, 0.062), (0.36, 0.05), (0.38, 0.049), (0.57, 0.036), (0.59, 0.035), (0.78, 0.018), (0.80, 0.017), (0.985, -0.006), (1.0, -0.014), (0.98, -0.018)]
    n = 56
    V = [[bm.verts.new((R * r_ * math.cos(2 * math.pi * i / n), -h * R / 0.27, R * r_ * math.sin(2 * math.pi * i / n))) for i in range(n)] for r_, h in prof[1:]]
    top = bm.verts.new((0, -prof[0][1], 0))
    for i in range(n):
        f = bm.faces.new((top, V[0][(i + 1) % n], V[0][i]))
        f.material_index = 2
    for a_, (p_, q_) in enumerate(zip(V, V[1:])):
        for i in range(n):
            f = bm.faces.new((p_[i], p_[(i + 1) % n], q_[(i + 1) % n], q_[i]))
            f.material_index = 0 if a_ < 3 and a_ >= 1 else 2 if a_ < 1 else 1 if a_ < 5 else 0
    st = [bm.verts.new((R * 0.34 * k * math.sin(a_), -0.0665, R * 0.34 * k * math.cos(a_))) for a_, k in ((i * math.pi / 5, 1.0 if i % 2 == 0 else 0.4) for i in range(10))]
    f = bm.faces.new(st)
    f.material_index = 1
    o = W.obj("b-shield", bm, mats_[0], smooth=True)
    for m in mats_[1:]:
        o.data.materials.append(m)
    o.rotation_mode = "XYZ"
    sx, sy, sh = SL.STUMP
    P = SL.ricochet
    for f in range(SL.IN - 1, b.tons + 40):
        size = 1.0
        if f < b.ram:
            at, rot = (-1.06, -0.52, R * 0.95), (math.radians(-16), 0, math.radians(-8))
        elif f < b.wedge + 3:
            at, rot, size = (sx, sy, sh + R), (0, 0, 0), 0.0  # (it is in his hand, drawn)
        elif f < b.shoots:
            t = (f - b.wedge) / (b.shoots - b.wedge)
            creep = 0.05 * max(0.0, t - 0.55) / 0.45  # it creeps to the edge, shaking, before it goes
            at, rot = (sx + creep + 0.003 * math.sin(f * 2.4) * t, sy - 0.05, sh + R + 0.005), (0.02 * math.sin(f * 1.9) * t, math.radians(10) * t + 0.02 * math.sin(f * 2.7) * t, 0)
        else:
            k = max(0, min(len(P) - 2, sum(1 for q in P if q[0] <= f) - 1))
            (f0, p0), (f1, p1) = P[k], P[k + 1]
            t = min(1.0, (f - f0) / (f1 - f0))
            at = [p0[i] + (p1[i] - p0[i]) * t for i in range(3)]
            if k >= 2:
                at[2] += (0.5 if k == 2 else 0.12 if k == 3 else 0.0) * 4 * t * (1 - t) * 0.5
            g = f - b.shoots
            lie = min(1.0, max(0.0, (f - P[-3][0]) / (P[-1][0] - P[-3][0])))
            wob = 0.5 * (1 - lie) * math.sin(f * 1.5)
            rot = (math.radians(-90) * lie + wob * 0.4 - 0.35 * (1 - lie) * math.sin(g * 0.5), 1.25 * g * (1 - 0.5 * lie), 0.5 * (1 - lie) * math.sin(g * 0.37))
            if f > P[-1][0]:
                at, rot = (*P[-1][1][:2], 0.045), (math.radians(-90), 1.25 * (P[-1][0] - b.shoots) * 0.5, 0)
        o.location, o.rotation_euler, o.scale = at, rot, (max(1e-4, size),) * 3
        for q in ("location", "rotation_euler", "scale"):
            o.keyframe_insert(q, frame=f)
    return o


def hammer3d():
    """Thor's hammer, standing on its head on the floor beside him until he takes it."""
    x, y = SL.HM
    g = S.Groups()
    S.bx(g["steel"], (0, 0, 0.095), (0.31, 0.19, 0.19))
    for sx in (-1, 1):
        S.bx(g["steel"], (sx * 0.165, 0, 0.095), (0.03, 0.15, 0.15))
        S.bx(g["dark"], (sx * 0.12, 0, 0.095), (0.012, 0.194, 0.194))
    S.cy(g["leather"], (0, 0, 0.36), 0.021, 0.36, 12, 0.019)
    for i in range(9):
        S.cy(g["dark"], (0, 0, 0.21 + 0.037 * i), 0.0235, 0.008, 12, rot=(0.25, 0, 0))
    S.cy(g["steel"], (0, 0, 0.55), 0.027, 0.03, 12)
    had = set(bpy.data.objects)
    g.flush("b-ham", dict(steel=dress.worn("b-hsteel", "#8E97AC", "#F0F4FF", 0.28, metal=0.85, scuff=0.7, dirt="#2A2A38"), dark=dress.worn("b-hdark", "#3E4458", "#8E97AC", 0.4, metal=0.7, scuff=0.4), leather=dress.worn("b-hleather", "#6B4422", "#A87A48", 0.6, scuff=0.5)), bevel=dict(steel=0.016, dark=0.002, leather=0.0))
    e = bpy.data.objects.new("hammer", None)
    bpy.context.scene.collection.objects.link(e)
    for o in set(bpy.data.objects) - had - {e}:
        o.parent = e
    e.location, e.rotation_euler = (x, y, 0.0), (0, 0.06, 0.5)
    for f, v in ((0, 1.0), (b.go + 7, 1.0), (b.go + 8, 1e-4)):
        k_(e, "scale", f, (v,) * 3)
    for fc in kit.fcurves(e.animation_data.action):
        for q in fc.keyframe_points:
            q.interpolation = "CONSTANT"
    # it wants to be picked up: it hops where it stands, once, and then once more and higher; and again when he will not
    for f0, n, h, t in ((SL.c["smash"] + 4, 6, 0.045, 0.10), (SL.c["smash"] + 15, 9, 0.11, -0.16), (b.back + 16, 8, 0.09, 0.15)):
        for i in range(-1, n + 6):
            u, a = i / n, max(0.0, i - n) / 5
            up = 4 * u * (1 - u) if 0 < u < 1 else 0.0
            wob = t * up + (0.35 * t * (1 - a) * math.cos(a * 9) if 0 < a < 1 else 0.0)
            k_(e, "location", f0 + i, h * up, 2)
            k_(e, "rotation_euler", f0 + i, 0.06 + wob, 1)


def webs():
    """Three webs across the crack in the rock over their heads: thrown on at b.web, stretched as the two halves pull apart, torn at b.snap."""
    m = bpy.data.materials.new("b-web")
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value, p.inputs["Roughness"].default_value = kit.hexc("#F4F6FF"), 0.35
    p.inputs["Emission Color"].default_value, p.inputs["Emission Strength"].default_value = kit.hexc("#CFDCFF"), 0.35
    rng = np.random.default_rng(9)

    def strand(name):
        bm = bmesh.new()
        S.cy(bm, (0, 0, 0.5), 1.0, 1.0, 6)
        return W.obj(name, bm, m, smooth=True)

    def put(o, a, e, r_, f):
        d = Vector(e) - Vector(a)
        o.location, o.scale = a, (r_, r_, max(1e-4, d.length))
        o.rotation_mode = "QUATERNION"
        o.rotation_quaternion = d.to_track_quat("Z", "Y")
        for q in ("location", "scale", "rotation_quaternion"):
            o.keyframe_insert(q, frame=f)

    def splat(name, at, r_):
        """Where a strand holds: a star of web flat on the rock."""
        bm = bmesh.new()
        c0 = bm.verts.new((0, 0, -0.004))
        ring = [bm.verts.new((r_ * k * math.cos(q), r_ * k * math.sin(q), 0.004)) for q, k in ((i * math.pi / 7 + rng.uniform(-0.1, 0.1), rng.uniform(0.9, 1.7) if i % 2 == 0 else rng.uniform(0.35, 0.5)) for i in range(14))]
        for i in range(14):
            bm.faces.new((c0, ring[(i + 1) % 14], ring[i]))
        o = W.obj(name, bm, m, smooth=False)
        return o, at

    US = (0.14, 0.3, 0.46, 0.6, 0.74, 0.88)
    for n, (f0, y, w) in enumerate(zip(b.web, (-0.18, -0.48, 0.10), (0.30, 0.34, 0.26))):
        # nine strands that cross each other over the crack, and thin threads hung from one to the next
        N9 = 9
        L_ = [(0.13 - w * rng.uniform(0.55, 1.25), y + (i - 4) * 0.068 + rng.uniform(-0.06, 0.06)) for i in range(N9)]
        R_ = [(0.13 + w * rng.uniform(0.55, 1.25), y + (i - 4) * 0.068 + rng.uniform(-0.06, 0.06)) for i in range(N9)]
        for i in (1, 4, 6):
            R_[i], R_[i + 1] = R_[i + 1], R_[i]
        main = [[strand(f"b-web{n}-{i}-{k}") for k in range(5)] for i in range(N9)]
        cross = [strand(f"b-webc{n}-{i}-{k}-{h}") for i in range(N9 - 1) for k in range(len(US)) for h in (0, 1)]
        jit = rng.uniform(-0.07, 0.07, (N9 - 1, len(US), 2))
        spl = [splat(f"b-webs{n}-{sd}{i}", q, rng.uniform(0.022, 0.036)) for sd, Q in ((-1, L_), (1, R_)) for i, q in enumerate(Q)]
        for f in range(f0 - 1, b.snap + 26):
            r = SL.R[min(f, SL.N)]
            g = min(1.0, max(0.0, (f - f0 + 1) / 3))  # it opens as it lands
            zl, zr = U * r[0] + 0.014, U * r[1] + 0.014
            t = f - b.snap
            pull = min(1.0, max(0.0, r[2] - 0.02) / 0.075)
            at = []
            for i in range(N9):
                a, e = Vector((L_[i][0] - r[2], L_[i][1], zl)), Vector((R_[i][0] + r[2], R_[i][1], zr))
                c0 = (a + e) / 2
                line = lambda u, a=a, e=e, i=i: a + (e - a) * u + Vector((0, 0, -(0.02 + 0.012 * (i % 3)) * 4 * u * (1 - u) * (1 - 0.8 * pull)))
                at.append(line)
                thick = (0.0031 if i % 3 else 0.0042) * (1 - 0.5 * pull) * g
                if t < 0:
                    q = [c0 + (line(k / 5) - c0) * g for k in range(6)]
                else:  # torn: each hangs from one side, swings and curls up
                    s_, sg = (a, 1) if i % 2 else (e, -1)
                    ln_ = (e - a).length * 0.55 * max(0.35, 1 - t / 40)
                    an = sg * (1.3 * math.exp(-t / 5) + 0.5 * math.exp(-t / 14) * math.sin(t * 0.5 + i))
                    q = [s_ + Vector((ln_ * k / 5 * math.sin(an * (1 - 0.09 * k)), 0.04 * math.sin(i + k), -ln_ * k / 5 * math.cos(an * (1 - 0.09 * k)))) for k in range(6)]
                    thick = 0.0026
                for k, o in enumerate(main[i]):
                    put(o, q[k], q[k + 1], thick, f)
            j = 0
            for i in range(N9 - 1):
                for k, u in enumerate(US):
                    p0, p1 = at[i](min(0.97, max(0.03, u + jit[i][k][0]))), at[i + 1](min(0.97, max(0.03, u + jit[i][k][1])))
                    mid = (p0 + p1) / 2 + Vector((0.012 * (0.5 - u) * 2, 0, -0.016))
                    for a, e in ((p0, mid), (mid, p1)):
                        put(cross[j], a, e, 1e-5 if t >= 0 else 0.0017 * (g > 0.9), f)
                        j += 1
            for o, (x_, y_) in spl:
                sd = -1 if x_ < 0.13 else 1
                o.location, o.scale = (x_ + sd * r[2], y_, zl if sd < 0 else zr), (max(1e-4, g),) * 3
                o.keyframe_insert("location", frame=f)
                o.keyframe_insert("scale", frame=f)
        for o in [q for m_ in main for q in m_] + cross + [q for q, _ in spl]:
            k_(o, "hide_render", f0 - 2, True)
            k_(o, "hide_render", f0 - 1, False)
            k_(o, "hide_render", b.snap + 24, False)
            k_(o, "hide_render", b.snap + 25, True)


def mine(war=False):
    sc = bpy.context.scene
    kit.S["sc"], kit.S["ph"], kit.PH = sc, True, W.DISK
    rng = np.random.default_rng(5)
    M = dict(
        rock=kit.ph("m-rock", "cliff_side", "#7A6684" if war else "#8A6E58", 0.85, 2.6, 0.85, 1.1),
        wall=kit.ph("m-wall", "cliff_side", "#54486A" if war else "#5E5150", 0.8, 3.0, 0.9, 1.0),
        floor=kit.ph("m-floor", "dirt_floor", "#5E4C62" if war else "#6E5A4A", 0.75, 1.8, 0.85, 1.0),
        wood=kit.ph("m-wood", "rough_wood", "#8E6B47", 0.75, 0.9, 0.8, 1.0),
        iron=dress.worn("m-iron", "#4A4038", "#B08A60", 0.4, metal=0.7, scuff=0.8, dirt="#6A3A20"),
        rail=dress.worn("m-rail", "#7A6A5C", "#E8D8C0", 0.3, metal=0.9, scuff=1.0, dirt="#5A3420"),
        cart=dress.worn("m-cart", "#3E5A56", "#A79684", 0.5, metal=0.4, scuff=0.9, dirt="#5A3420"),
        ore=kit.ph("m-ore", "cliff_side", "#7C6A78", 0.8, 0.7, 0.6, 1.2),
    )
    assert all(M.values()), [k for k, v in M.items() if not v]
    for s in (-1, 1):
        half(s, M["rock"], war)
    shell(M["wall"])
    # the floor: trodden earth, lower where the rails run, with the stones the two short ones stand on
    bm = bmesh.new()
    n = 120
    G = [[None] * (n + 1) for _ in range(n + 1)]
    for i in range(n + 1):
        for j in range(n + 1):
            x, y = -5.5 + 11 * i / n, -6 + 16 * j / n
            flat = min(1.0, max(0.0, max(abs(x) - 2.0, abs(y - 0.4) - 1.0) / 0.9))
            G[i][j] = bm.verts.new((x, y, 0.16 * flat * (noise.noise(Vector((x * 0.9, y * 0.9, 1))) + 0.5 * noise.noise(Vector((x * 2.7, y * 2.7, 5)))) + 0.05 * max(0, abs(x) - 2.6)))
    for i in range(n):
        for j in range(n):
            bm.faces.new((G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]))
    W.obj("floor", bm, M["floor"], smooth=True)
    g = S.Groups()
    for who, h in () if war else SL.STONE.items():
        x, y = SL.P[who]
        cp = who == "cap"
        bm = bmesh.new()
        W.stone(bm, (x + (0.10 if cp else 0.0), y + (0.17 if cp else 0.0), h / 2 - 0.02), (0.66, 0.36 if cp else 0.56, h + 0.04), (0, 0, 0.12), rng, 0.012)
        o = W.obj(f"mine-ore-{who}", bm, M["ore"], smooth=False)
        # (nobody stands on it any more, and somebody has to get past: gone behind that cut)
        for f, v in ((0, False), (next(q["a"] for q in SL.SHOTS if q["n"] == ("s4" if cp else "k2")), True)):
            k_(o, "hide_render", f, v)
    if not war:
        # rails on their sleepers, running away under everybody's feet to the dark; a cart with ore in it that never got out
        for sx in (-0.42, 0.42):
            for z, w, h in ((0.075, 0.035, 0.05), (0.052, 0.085, 0.012), (0.104, 0.055, 0.018)):
                S.bx(g["rail"], (sx + 2.65, 2.2, z), (w, 12, h))
        for k in range(22):
            S.bx(g["wood"], (2.65, -3.7 + 0.56 * k + rng.uniform(-0.03, 0.03), 0.025), (1.45, 0.2, 0.06), (0, 0, rng.uniform(-0.03, 0.03)))
        cx, cy_ = 2.65, 3.0
        for (p, size, rot) in (((cx, cy_, 0.62), (0.92, 1.35, 0.04), (0, 0, 0)), ((cx - 0.5, cy_, 0.95), (0.04, 1.42, 0.72), (0, -0.16, 0)), ((cx + 0.5, cy_, 0.95), (0.04, 1.42, 0.72), (0, 0.16, 0)), ((cx, cy_ - 0.7, 0.95), (1.1, 0.04, 0.72), (0.1, 0, 0)), ((cx, cy_ + 0.7, 0.95), (1.1, 0.04, 0.72), (-0.1, 0, 0))):
            S.bx(g["cart"], p, size, rot)
        for z in (0.66, 1.29):
            S.bx(g["iron"], (cx, cy_ - 0.74 - 0.035 * (z - 0.6), z), (1.1 + 0.12 * (z > 1), 0.05, 0.06))
        for sx in (-0.36, 0, 0.36):
            S.bx(g["iron"], (cx + sx, cy_ - 0.745, 0.96), (0.06, 0.04, 0.66), (0.1, 0, 0))
            for z in (0.72, 0.96, 1.2):
                S.ball(g["rail"], (cx + sx, cy_ - 0.775, z), 0.022, sub=1)
        for sy in (-0.45, 0.45):
            S.cy(g["iron"], (cx, cy_ + sy, 0.3), 0.035, 1.05, 10, rot=(0, math.pi / 2, 0))
            for sx in (-0.42, 0.42):
                S.cy(g["iron"], (cx + sx, cy_ + sy, 0.3), 0.19, 0.07, 22, rot=(0, math.pi / 2, 0))
        for k in range(34):
            S.ball(g["ore"], (cx + rng.uniform(-0.42, 0.42), cy_ + rng.uniform(-0.6, 0.6), 1.2 + rng.uniform(0, 0.24)), rng.uniform(0.09, 0.19), sub=1, sq=(1, rng.uniform(0.7, 1.1), 0.8))
        # frames of heavy timber that still stand, along the walls, with wedges and iron straps; tools, crates, a coil of rope
        for y, wd in ((-2.6, 3.15), (2.7, 3.3), (5.2, 3.3)):
            for s in (-1, 1):
                S.bx(g["wood"], (s * wd, y, 1.45), (0.24, 0.24, 3.0), (0, s * -0.05, 0.05 * s))
                S.bx(g["wood"], (s * (wd - 0.38), y, 2.55), (0.16, 0.16, 1.1), (0, s * 0.78, 0))
                for z in (0.5, 2.3):
                    S.bx(g["iron"], (s * (wd + (1.45 - z) * -0.05), y, z), (0.27, 0.27, 0.06), (0, s * -0.05, 0.05 * s))
            if y > 0:
                S.bx(g["wood"], (0, y + 0.02, 3.02), (2 * wd + 0.8, 0.28, 0.28), (0, 0.012, 0))
        for x, y, a in ((-2.55, 1.9, 0.3), (-2.4, 2.55, -0.2)):
            W.gltf("wooden_crate_01", (x, y, 0.0), 1.25, a)
        tx, ty = SL.TUB  # the tub the shield rings on, half full of ore
        S.cy(g["cart"], (tx, ty, 0.16), 0.17, 0.32, 24, 0.145)
        for z, q in ((0.315, 0.158), (0.2, 0.17), (0.03, 0.176)):
            S.cy(g["iron"], (tx, ty, z), q, 0.022, 24)
        for k in range(12):
            S.ball(g["ore"], (tx + rng.uniform(-0.09, 0.09), ty + rng.uniform(-0.09, 0.09), 0.32), rng.uniform(0.03, 0.055), sub=1)
        S.tube(g["wood"], (-2.72, 0.95, 0.02), (-2.98, 1.12, 1.05), 0.022)
        S.bx(g["iron"], (-2.98, 1.12, 1.06), (0.5, 0.05, 0.06), (0, 0.25, 0.4))
    # stones: big ones against the walls, middling ones between, gravel everywhere but under feet
    for name, x, y, s_, a in (("boulder_01", -3.2, 0.2, 1.1, 0.4), ("boulder_01", 3.3, 0.9, 1.2, 2.1), ("boulder_01", -2.75, -2.6, 0.75, 1.2), ("boulder_01", 2.9, -2.2, 0.8, 3.0), ("rock_07", -2.2, -0.9, 1.6, 0.9), ("rock_07", 2.75, -0.5, 1.8, 2.4), *((("boulder_01", -1.1, 4.6, 1.2, 0.2), ("boulder_01", 0.7, 5.6, 1.5, 1.9)) if war else (("rock_07", -1.7, 3.9, 2.0, 0.2), ("rock_07", 0.9, 5.0, 1.4, 1.9)))):
        W.gltf(name, (x, y, -0.06), s_, a)
    for k in range(420):
        x, y = rng.uniform(-3.4, 3.4), rng.uniform(-3.6, 4.5)
        if -1.95 < y < 1.15 and abs(x) < 2.35:  # (where anybody stands, kneels, walks or dives)
            continue
        r = rng.uniform(0.012, 0.075) * (1.6 if abs(x) > 2.2 else 1)
        S.ball(g["ore" if k % 3 else "rock"], (x, y, r * 0.4), r, sub=1, sq=(rng.uniform(0.7, 1.4), 1, 0.7))
    g.flush("mine", M, bevel=dict(ore=0.0, rock=0.0, iron=0.004, rail=0.003, wood=0.012, cart=0.008))
    if war:
        return war_light(M, rng)
    g = S.Groups()
    for i, y in enumerate((4.2, 5.7, 7.2, 8.7, 10.2)):
        wd, h = 1.75 - 0.03 * i, 2.25
        for s_ in (-1, 1):
            S.bx(g["wood"], (s_ * wd, y, h / 2), (0.2, 0.2, h), (0, s_ * -0.06, 0.04 * s_ * (i % 2)))
            S.bx(g["wood"], (s_ * (wd - 0.24), y - 0.02, h - 0.22), (0.12, 0.12, 0.72), (0, s_ * 0.8, 0))
            S.bx(g["iron"], (s_ * (wd - 0.04), y - 0.11, h - 0.1), (0.24, 0.02, 0.2))
        S.bx(g["wood"], (0, y, h + 0.1), (2 * wd + 0.5, 0.22, 0.24), (0, 0.015 * (-1) ** i, 0))
        for k in range(9):  # planks over the frames
            S.bx(g["wood"], (-1.7 + 0.42 * k, y + 0.75, h + 0.27 + rng.uniform(-0.03, 0.03)), (0.34, 1.6, 0.05), (rng.uniform(-0.02, 0.02), rng.uniform(-0.05, 0.05), 0))
            for s_ in (-1, 1):
                S.bx(g["wood"], (s_ * (wd + 0.17), y + 0.75, 0.15 + 0.25 * k), (0.05, 1.6, 0.21), (0, rng.uniform(-0.05, 0.05), 0))
    g.flush("gallery", M, bevel=dict(wood=0.01, iron=0.003))
    prop_post(SL.STUMP[0], SL.STUMP[1], M["wood"], 1, -1, SL.STUMP[2], 0.03)
    prop_post(1.98, -0.1, M["wood"], 2, 1)
    lantern(-2.42, -0.95, 2.6, 1.5, 1, 95)
    lantern(2.45, 0.9, 2.62, 1.5, 2, 80)
    bm = bmesh.new()  # where the gallery ends: they were still digging
    V = [[bm.verts.new((x, 11.4 + 0.5 * crag((x, 3.0, z), 0.9, 17), z)) for z in (5.4 * j / 90 - 0.8 for j in range(91))] for x in (-4.5 + 9 * i / 150 for i in range(151))]
    for u, v in zip(V, V[1:]):
        for j in range(90):
            bm.faces.new((u[j], v[j], v[j + 1], u[j + 1]))
    rocky(W.obj("end", bm, kit.ph("m-end", "dirt_floor", "#53403C" if not war else "#54486A", 0.9, 1.5, 0.9, 1.2), smooth=False), 80)  # (dug earth: the cliff's beds read as bricks from here)
    for i, (x, y, k) in enumerate(((-0.95, 4.15, 120), (0.75, 5.65, 120), (-0.7, 7.15, 110), (0.6, 8.65, 170), (-0.5, 10.1, 260))):
        lantern(x, y, 2.3, 1.15, 3 + i, k)
    shield3d()
    hammer3d()
    webs()
    # light: lanterns low and warm; the day comes in far behind them, cold; when the rock splits it comes down through the crack on whoever is there
    key = W.light("AREA", (-3.4, -3.6, 1.5), (0, 0.4, 1.2), "#FFB673", 190, 1.6, "key", True)
    fill = W.light("AREA", (3.6, -3.2, 2.4), (0, 0.4, 1.0), "#5E86C8", 85, 3.0, "fill", False)
    day = W.light("SPOT", (-0.8, 8.8, 4.4), (0.0, 0.4, 0.9), "#CFE6FF", 1300, 0.5, "day", True)
    day.data.spot_size = math.radians(58)
    W.light("AREA", (0, 7.5, 2.0), (0, 0.6, 1.4), "#A9CBF2", 260, 3.2, "dayfill", False)
    lip = W.light("AREA", (0.0, -2.2, 0.25), (0, 0.0, 2.2), "#F0A468", 95, 0.7, "bounce", True)  # (the floor's light on the underside of the rock)
    lip.data.specular_factor = 0.0
    # (the lamps go out, and what is left is blue: dark, and every face still read)
    for o, on, off in ((key, 190, 10), (fill, 85, 170), (lip, 95, 12)):
        by(o.data, "energy", [(0, on), (b.out - 9, on), (b.out + 1, off), (SL.N, off)])
    # the day through the crack: a thin tall lamp in it, and the blade of light you see (a wedge of lit dust)
    beam = W.light("SPOT", (0.12, 0.9, 5.6), (-0.35, 0.45, 0.0), "#7CC0FF", 0, 0.12, "crack", True)
    beam.data.spot_size, beam.data.spot_blend = math.radians(24), 0.5
    m, p, (N, L, node, F, ramp, mix) = dress.new("m-blade")
    q = node("ShaderNodeSeparateXYZ", ((0, node("ShaderNodeTexCoord").outputs["Generated"]),))
    side = F("SUBTRACT", 1.0, F("MULTIPLY", F("ABSOLUTE", F("SUBTRACT", q.outputs["X"], 0.5)), 2.0))
    dust = node("ShaderNodeTexNoise", (("Scale", 3.2), ("Detail", 4.0))).outputs["Fac"]
    level = node("ShaderNodeValue", (), name="level")
    a = F("MULTIPLY", F("MULTIPLY", F("MULTIPLY", F("POWER", side, 1.6), ramp(q.outputs["Z"], 0.0, 0.55, 0.12, 1.0)), ramp(dust, 0.25, 0.7, 0.4, 1.0)), level.outputs[0])
    out = next(x for x in N if x.type == "OUTPUT_MATERIAL")
    L.new(node("ShaderNodeMixShader", ((0, a), (1, node("ShaderNodeBsdfTransparent").outputs[0]), (2, node("ShaderNodeEmission", (("Color", kit.hexc("#8FC8FF")), ("Strength", 2.2))).outputs[0]))).outputs[0], out.inputs["Surface"])
    kit.tryset(m, "surface_render_method", "BLENDED")
    bm = bmesh.new()
    vs = [bm.verts.new(p_) for p_ in ((-0.75, 1.35, 0.0), (0.62, 1.35, 0.0), (0.3, 1.35, 4.6), (-0.06, 1.35, 4.6))]
    bm.faces.new(vs)
    bl = W.obj("b-blade", bm, m)
    bl.visible_shadow = False
    for f, v in ((b.hit - 1, 0.0), (b.hit + 1, 1.0), (b.hit + 4, 0.45), (b.hit + 7, 0.8), (b.split - 1, 0.55), (b.split, 0.0)):
        level.outputs[0].default_value = v
        level.outputs[0].keyframe_insert("default_value", frame=f)
        beam.data.energy = 5200 * v
        beam.data.keyframe_insert("energy", frame=f)
    W_ = sc.world or bpy.data.worlds.new("w")
    sc.world = W_
    W_.use_nodes = True
    bg = next(n_ for n_ in W_.node_tree.nodes if n_.type == "BACKGROUND")
    bg.inputs["Color"].default_value, bg.inputs["Strength"].default_value = kit.hexc("#34405A"), 0.42
    kit.haze((0, 2, 2.5), (11, 17, 9), "#8E93A8", 0.035, 0.45)
    return dict(cam=((0.4, -5.2, 0.9), (0, 0.4, 1.35), 26), stand=(0, 0, 0.0), focus=(0, 0, 1.3), rim=dict(light="day", k=0.75, width=0.006), own="#2E2A33",
                keys=(("#FFC48A", 30, -1), ("#6A94E0", 15, 1.3, 0.5)), dim=(("#86AEEA", 17, -1), ("#5A78D8", 12, 1.3, 0.5)), mote="#FFD9A8")


def war_light(M, rng):
    """The cave of the comic: embers in the cracks of the floor low down, a violet night behind."""
    ember = mats.glow("w-ember", "#FF6A22", 6.0)
    bm = bmesh.new()
    for x, y, a, n in ((-1.05, 0.2, 2.6, 13), (1.0, 0.1, 0.4, 13), (-0.7, 1.4, 1.9, 14), (0.75, 1.5, 1.1, 14), (-1.1, -0.9, 3.6, 10), (1.2, -0.8, -0.5, 10), (-2.4, 2.4, 1.2, 12), (2.3, 2.6, 1.8, 12), (0.1, 2.6, 1.5, 10)):
        todo = [(x, y, a, n, 0.034)]
        while todo:
            x, y, a, n, w = todo.pop()
            row = []
            for i in range(n):
                k = w * (1 - i / n) ** 0.7 * (0.6 + 0.8 * abs(noise.noise(Vector((x * 6, y * 6, 3)))))
                row.append((bm.verts.new((x - k * math.sin(a), y + k * math.cos(a), 0.014)), bm.verts.new((x + k * math.sin(a), y - k * math.cos(a), 0.014))))
                x, y = x + 0.13 * math.cos(a), y + 0.13 * math.sin(a)
                a += rng.uniform(-0.55, 0.55)
                if w > 0.02 and i in (4, 8):
                    todo.append((x, y, a + rng.choice((-0.9, 0.9)), n - i - 2, w * 0.55))
            for u, v in zip(row, row[1:]):
                bm.faces.new((u[0], u[1], v[1], v[0]))
    W.obj("b-embers", bm, ember).visible_shadow = False
    sc = bpy.context.scene
    for x, y, k in ((-1.7, 0.7, 26), (1.8, 0.7, 26), (-1.2, 2.6, 60), (1.4, 2.8, 60), (0.2, 4.2, 90)):
        W.light("POINT", (x, y, 0.22), (0, 0, 0), "#FF6A28", k, 0.15, "emberlight", False)
    W.light("AREA", (-3.2, -3.4, 0.7), (0, 0.4, 1.3), "#FF9A5A", 175, 1.6, "key", True)
    W.light("AREA", (3.6, -3.0, 2.6), (0, 0.4, 1.0), "#7A6AF0", 110, 3.0, "fill", False)
    W.light("SPOT", (1.2, 8.8, 4.0), (0.0, 0.4, 1.0), "#C9A8FF", 3000, 0.5, "day", True).data.spot_size = math.radians(58)
    W.light("AREA", (0, 7.5, 2.0), (0, 0.6, 1.4), "#9A7CE8", 300, 3.2, "dayfill", False)
    W.light("AREA", (0.0, -2.2, 0.25), (0, 0.0, 2.2), "#FF7A3A", 90, 0.8, "bounce", True).data.specular_factor = 0.0
    dark_world("#2C2348", 0.36)
    kit.haze((0, 2, 2.5), (11, 17, 9), "#9A84C8", 0.035, 0.45)
    return dict(cam=((0.4, -5.2, 0.9), (0, 0.4, 1.35), 26), stand=(0, 0, 0.0), focus=(0, 0, 1.3), rim=dict(light="day", k=0.75, width=0.006), own="#2E2440",
                keys=(("#FFB078", 28, -1), ("#8A7CF0", 17, 1.3, 0.5)), mote="#FFB48A")


def dark_world(col, k):
    sc = bpy.context.scene
    W_ = sc.world or bpy.data.worlds.new("w")
    sc.world = W_
    W_.use_nodes = True
    bg = next(n_ for n_ in W_.node_tree.nodes if n_.type == "BACKGROUND")
    bg.inputs["Color"].default_value, bg.inputs["Strength"].default_value = kit.hexc(col), k


# ------------------------------------------------------------------ outside: a whole mountain
def massif(R, H, M, peaks, seed, flat=3.2, sink=1.1, nr=120, nt=140, snow=0.50, pines=260, seam_k=1.0, fc=(0.0, 0.0)):
    """A whole mountain in two halves that fit each other along a jagged seam: ridges, snow on what lies flat and high, pines low down, torn
    earth underneath (flat to the millimetre where hands are). Two empties: what lifts it, and what lets the halves go."""
    P = lambda x, y, k, z=0.0: noise.noise(Vector((x * k + seed, y * k, z)))

    def top(x, y):
        rho = math.hypot(x, y) / (R * (1 + 0.12 * P(x / R * 2, y / R * 2, 1.0, 7)))
        z = 0.0
        for px, py, pr, ph_ in peaks:
            d = math.hypot(x - px * R, y - py * R) / (pr * R)
            z = max(z, ph_ * H * max(0.0, 1 - d) ** 1.25)
        k = 3.4 / R
        ridge_ = (1 - abs(P(x, y, 1.5 * k))) * 0.55 + (1 - abs(P(x, y, 3.6 * k, 3))) * 0.28 + 0.2 * P(x, y, 8 * k, 5) + 0.07 * P(x, y, 19 * k, 9)
        z = z * (0.55 + 0.72 * ridge_) + H * 0.045 * ridge_ * min(1.0, 3 * max(0.0, 1 - rho))
        return max(0.0, z) * min(1.0, 7 * max(0.0, 1 - rho)) + 0.02 * H * max(0.0, 1 - rho)

    def low(x, y):
        r_ = math.hypot(x, y)
        q = min(1.0, max(0.0, (math.hypot(x - fc[0], y - fc[1]) - flat) / (0.35 * min(R, 9)))) * min(1.0, 4 * max(0.0, 1 - r_ / R) + 0.25)
        return -sink * q * (0.5 + 0.5 * abs(P(x, y, 5.5 / R, 11)) * 2 + 0.35 * P(x, y, 14 / R, 13))

    jag = lambda y, z: seam_k * R * (0.05 * P(y, z, 6.0 / R, 21) + 0.035 * (noise.cell(Vector((3.0 + seed, y * 9 / R, z * 11 / R))) - 0.5))
    lift = bpy.data.objects.new("mountain", None)
    bpy.context.scene.collection.objects.link(lift)
    parts = []
    r = np.random.default_rng(seed)
    for sd in (-1, 1):
        bm = bmesh.new()
        T_, B_ = [], []
        for i in range(nr + 1):
            rr = R * (i / nr) ** 0.9
            tr, br = [], []
            for j in range(nt + 1):
                a = -math.pi / 2 + math.pi * j / nt
                x0, y0 = rr * math.cos(a) * sd, rr * math.sin(a)
                k = max(0.0, 1 - abs(x0) / (0.35 * R))
                zt, zb = top(x0, y0), low(x0, y0)
                tr.append(bm.verts.new((x0 + jag(y0, zt) * k, y0, zt)))
                br.append(bm.verts.new((x0 + jag(y0, zb) * k, y0, zb)))
            T_.append(tr)
            B_.append(br)
        q = lambda a, e, f, g: bm.faces.new((a, e, f, g) if sd > 0 else (g, f, e, a))
        for i in range(nr):
            for j in range(nt):
                if i == 0 and False:
                    continue
                q(T_[i][j], T_[i + 1][j], T_[i + 1][j + 1], T_[i][j + 1])
                q(B_[i][j + 1], B_[i + 1][j + 1], B_[i + 1][j], B_[i][j]).material_index = 2
        for j in range(nt):
            q(T_[nr][j], B_[nr][j], B_[nr][j + 1], T_[nr][j + 1]).material_index = 2
        # the cut side: from the skin down to the underside, along the seam
        col = [(T_[i][0], B_[i][0]) for i in range(nr, 0, -1)] + [(T_[i][nt], B_[i][nt]) for i in range(0, nr + 1)]
        nz, G_ = 12, []
        for t_, b0 in col:
            y0 = t_.co.y
            G_.append([t_] + [bm.verts.new((jag(y0, t_.co.z + (b0.co.z - t_.co.z) * k / nz), y0, t_.co.z + (b0.co.z - t_.co.z) * k / nz)) for k in range(1, nz)] + [b0])
        for a, e in zip(G_, G_[1:]):
            for k in range(nz):
                f = bm.faces.new((a[k], e[k], e[k + 1], a[k + 1]) if sd < 0 else (a[k + 1], e[k + 1], e[k], a[k]))
                f.material_index = 3
        bm.normal_update()
        lay, gr = bm.verts.layers.float_color.new("cap"), bm.verts.layers.float_color.new("green")
        lay = bm.verts.layers.float_color["cap"]
        for v in bm.verts:  # snow: what lies high and not too steep, thinning out downward
            hi = v.co.z / H + 0.09 * P(v.co.x, v.co.y, 7 / R, 31)
            k = min(1.0, max(0.0, (hi - snow) / 0.16)) * min(1.0, max(0.0, (v.normal.z - 0.18 + 0.35 * max(0.0, hi - snow)) / 0.3))
            v[lay] = (k, k, k, 1.0)
            k = min(1.0, max(0.0, (0.24 - hi) / 0.12)) * min(1.0, max(0.0, (v.normal.z - 0.38) / 0.25))
            v[gr] = (k, k, k, 1.0)
        o = rocky(W.obj(f"massif{sd}", bm, M["rock"], smooth=False), 40)
        for m in (M["snow"], M["earth"], M["cut"], M["grass"]):
            o.data.materials.append(m)
        o["moves"] = True
        o.parent = lift
        parts.append(o)
        # what hangs from its torn underside: stones, clods, roots
        bm, bm2 = bmesh.new(), bmesh.new()
        for i in range(70):
            a, rr = r.uniform(-math.pi / 2, math.pi / 2), r.uniform(flat + 0.5, R * 0.97)
            x, y = rr * math.cos(a) * sd, rr * math.sin(a)
            if math.hypot(x - fc[0], y - fc[1]) < flat + 0.5 or R > 20:
                continue
            z = low(x, y)
            if i % 2:
                S.ball(bm, (x, y, z), r.uniform(0.10, 0.42), sub=2, sq=(r.uniform(0.8, 1.3), 1, r.uniform(0.6, 1.1)))
            else:
                p = Vector((x, y, z + 0.1))
                for j in range(5):
                    q_ = p + Vector((r.uniform(-0.12, 0.12), r.uniform(-0.12, 0.12), -r.uniform(0.14, 0.34)))
                    S.tube(bm2, p, q_, 0.045 * (1 - j / 5.5), 5)
                    p = q_
        for n_, b_, m_ in (("stones", bm, M["cut"]), ("roots", bm2, M["earth"])):
            W.obj(f"b-{n_}{sd}", b_, m_, smooth=True).parent = o
        # pines on what is low and not too steep
        bm = bmesh.new()
        n = 0
        while n < pines // 2:
            a, rr = r.uniform(-math.pi / 2, math.pi / 2), R * r.uniform(0.3, 0.95)
            x, y = rr * math.cos(a) * sd, rr * math.sin(a)
            if abs(x) < 0.05 * R:
                continue
            z = top(x, y)
            if z > 0.34 * H:
                n += 1
                continue
            pine(bm, (x, y, z - 0.01 * R), R * r.uniform(0.018, 0.04), r)
            n += 1
        t_ = W.obj(f"b-pines{sd}", bm, M["pine"], smooth=False)
        t_.parent = o
    return lift, parts, top, jag


def pine(bm, p, k, r):
    """A pine: a trunk, five skirts of drooping boughs, each a ragged star, a tip."""
    t0, H5 = r.uniform(0, 6), r.uniform(0.9, 1.15)
    S.cy(bm, (p[0], p[1], p[2] + 0.3 * k), 0.12 * k, 0.8 * k, 5)
    for i in range(5):
        z, w = p[2] + k * H5 * (0.55 + 0.52 * i), k * (1.0 - 0.17 * i)
        tip = bm.verts.new((p[0], p[1], z + 1.05 * k * H5))
        ring = []
        for j in range(16):
            a = t0 + i * 0.7 + j * math.pi / 8
            q = w * (r.uniform(0.92, 1.12) if j % 2 == 0 else r.uniform(0.56, 0.68))
            ring.append(bm.verts.new((p[0] + q * math.cos(a), p[1] + q * math.sin(a), z - (0.16 if j % 2 == 0 else -0.06) * k)))
        for j in range(16):
            bm.faces.new((ring[j], ring[(j + 1) % 16], tip))


def far_range(name, x0, x1, y, h, seed, m, z=-6.0, deep=120.0, nx=260, ny=26):
    """Far mountains: a strip of ground that rises to a ragged crest and falls behind it."""
    bm = bmesh.new()
    P = lambda x, y_, k, q=0.0: noise.noise(Vector((x * k + seed, y_ * k, q)))
    V = []
    for j in range(ny + 1):
        t = j / ny
        row = []
        for i in range(nx + 1):
            x = x0 + (x1 - x0) * i / nx
            yy = y + deep * t
            up = math.sin(math.pi * min(1.0, t * 1.05) * 0.62) ** 1.3
            cr = 0.42 + 0.42 * (1 - abs(P(x, 0, 0.012))) ** 2 + 0.24 * P(x, 0, 0.03, 3)
            rg = (1 - abs(P(x, yy, 0.028, 5))) * 0.55 + (1 - abs(P(x, yy, 0.07, 8))) * 0.30 + 0.15 * P(x, yy, 0.16, 2)
            row.append(bm.verts.new((x + 5 * P(x, yy, 0.05, 11), yy, z + h * up * cr * (0.55 + 0.6 * rg))))
        V.append(row)
    for a, b_ in zip(V, V[1:]):
        for i in range(nx):
            bm.faces.new((a[i], a[i + 1], b_[i + 1], b_[i]))
    lay = bm.verts.layers.float_color.new("cap")
    bm.normal_update()
    for v in bm.verts:
        k = min(1.0, max(0.0, ((v.co.z - z) / h + 0.12 * P(v.co.x, v.co.y, 0.06, 30) - 0.62) / 0.12)) * min(1.0, max(0.0, (v.normal.z - 0.25) / 0.3))
        v[lay] = (k, k, k, 1.0)
    return rocky(W.obj(name, bm, m, smooth=True), 50)


def snowed(m, col, attr="cap"):
    """Snow over a rock material where the mesh says so (its colour layers "cap", "green"), ragged at the edge."""
    N, L = m.node_tree.nodes, m.node_tree.links
    p = next(n for n in N if n.type == "BSDF_PRINCIPLED")
    at, no = N.new("ShaderNodeAttribute"), N.new("ShaderNodeTexNoise")
    at.attribute_name = attr
    no.inputs["Scale"].default_value, no.inputs["Detail"].default_value = 1.6, 6.0
    gc = N.new("ShaderNodeTexCoord")
    L.new(gc.outputs["Object"], no.inputs["Vector"])
    ad, rp, mx = N.new("ShaderNodeMath"), N.new("ShaderNodeMapRange"), N.new("ShaderNodeMix")
    ad.operation = "ADD"
    L.new(at.outputs["Fac"], ad.inputs[0])
    L.new(no.outputs["Fac"], ad.inputs[1])
    rp.inputs["From Min"].default_value, rp.inputs["From Max"].default_value = 0.86, 1.0
    L.new(ad.outputs[0], rp.inputs["Value"])
    mx.data_type = "RGBA"
    src = p.inputs["Base Color"].links
    c_ = [i for i in mx.inputs if i.type == "RGBA"]
    if src:
        L.new(src[0].from_socket, c_[0])
    else:
        c_[0].default_value = p.inputs["Base Color"].default_value
    c_[1].default_value = kit.hexc(col)
    L.new(rp.outputs[0], next(i for i in mx.inputs if i.name == "Factor" and i.type == "VALUE"))
    L.new(next(o for o in mx.outputs if o.type == "RGBA"), p.inputs["Base Color"])
    return m


def outmats(night=False):
    A = "#6A4E9A" if night else "#A8C4E4"
    M = dict(
        rock=kit.ph("o-rock", "cliff_side", "#6E5E86" if night else "#8C7A74", 0.8, 6.0 if night else 2.2, 0.95, 1.1),
        snow=S.plainm("o-snow", "#B8B4E8" if night else "#F2F6FF", 0.65, noise=0.10, bump=0.25, scale=3.0),
        earth=kit.ph("o-earth", "dirt_floor", "#4E3A4E" if night else "#6A4C38", 0.8, 3.0, 0.95, 1.2),
        cut=kit.ph("o-cut", "cliff_side", "#5A4660" if night else "#A08470", 0.85, 2.6, 0.9, 1.2),
        grass=kit.ph("o-high", "leafy_grass", "#4A4A6A" if night else "#7C9448", 0.7, 2.6, 0.95, 0.8),
        pine=S.plainm("o-pine", "#2A3050" if night else "#33553C", 0.85, noise=0.4, bump=0.0, scale=9),
        field=kit.ph("o-field", "leafy_grass", "#4C4468" if night else "#8E9A4A", 0.75, 2.4, 0.95, 0.9),
        road=kit.ph("o-road", "dirt_floor", "#5A4660" if night else "#B08E62", 0.7, 2.0, 0.95, 1.0),
        wood=kit.ph("o-wood", "rough_wood", "#8E6B47", 0.75, 0.9, 0.8, 1.0),
        stone=kit.ph("o-stone", "cliff_side", "#6A5C80" if night else "#9A8E86", 0.7, 1.2, 0.9, 1.0),
    )
    assert all(M.values()), [k for k, v in M.items() if not v]
    snowed(M["rock"], "#4A4A70" if night else "#6F8A3C", "green")
    snowed(M["rock"], "#C4C0F0" if night else "#F4F8FF")
    for k in ("field", "road"):
        dress.fade(M[k], A, 260 if not night else 380, 0.9)
    return M, A


def valley(M, A, rng, clear):
    """The ground: a field with a dirt road, soft hills beyond what is `clear`, two rows of far mountains."""
    bm = bmesh.new()
    n, X = 170, 340.0
    H_ = lambda x, y: max(0.0, math.hypot(x, y) - clear) * 0.035 * (1 + noise.noise(Vector((x * 0.014, y * 0.014, 2)))) + 1.5 * min(1, max(0, math.hypot(x, y) - clear) / 40) * noise.noise(Vector((x * 0.05, y * 0.05, 4))) + 0.05 * noise.noise(Vector((x * 0.8, y * 0.8, 1)))
    way = lambda y: 3.4 + 0.012 * y * y * 0.02 + 5.0 * math.sin(y * 0.03) - 0.12 * y
    U_ = [X * (abs(2 * i / n - 1) ** 2.4) * (1 if i > n / 2 else -1) for i in range(n + 1)]  # (fine where the camera is)
    G_ = [[bm.verts.new((x, y, H_(x, y))) for y in U_] for x in U_]
    for i in range(n):
        for j in range(n):
            bm.faces.new((G_[i][j], G_[i + 1][j], G_[i + 1][j + 1], G_[i][j + 1]))
    W.obj("field", bm, M["field"], smooth=True)
    bm = bmesh.new()
    L_ = [(way(y), y) for y in np.linspace(-34, 120, 220)]
    v = [[bm.verts.new((x + s_ * (1.15 + 0.25 * noise.noise(Vector((y * 0.5, s_, 0)))), y, H_(x + s_, y) + 0.035)) for s_ in (-1, 0, 1)] for x, y in L_]
    for a, e in zip(v, v[1:]):
        for k in (0, 1):
            bm.faces.new((a[k], a[k + 1], e[k + 1], e[k]))
    W.obj("road", bm, M["road"], smooth=True)
    return H_, way


def copies(name, spots):
    """A scanned thing from the disk, once, and as many copies as wanted: (x, y, z, scale, turn)."""
    was = set(bpy.data.objects)
    e = W.gltf(name, spots[0][:3], spots[0][3], spots[0][4])
    kids = [o for o in bpy.data.objects if o not in was and o is not e]
    for x, y, z, k, a in spots[1:]:
        q = bpy.data.objects.new(name, None)
        bpy.context.scene.collection.objects.link(q)
        q.location, q.scale, q.rotation_euler = (x, y, z), (k,) * 3, (0, 0, a)
        for o in kids:
            if o.parent is e:
                d = o.copy()
                bpy.context.scene.collection.objects.link(d)
                d.parent, d.matrix_parent_inverse = q, o.matrix_parent_inverse.copy()


SUN = Vector((-0.50, -0.42, 0.76)).normalized()  # where the sun is, seen from the ground


def bolt_glow():
    """Light round a bolt: brightest where one looks through its middle, nothing at its edge, added to what is behind it."""
    m = bpy.data.materials.new("b-bolt-glow")
    m.use_nodes = True
    N_, L_ = m.node_tree.nodes, m.node_tree.links
    N_.clear()
    lw, pw, em, tr, ad, ou = (N_.new(f"ShaderNode{t}") for t in ("LayerWeight", "Math", "Emission", "BsdfTransparent", "AddShader", "OutputMaterial"))
    inv = N_.new("ShaderNodeMath")
    inv.operation, inv.inputs[0].default_value = "SUBTRACT", 1.0
    L_.new(lw.outputs["Facing"], inv.inputs[1])
    pw.operation, pw.inputs[1].default_value = "POWER", 2.4
    L_.new(inv.outputs[0], pw.inputs[0])
    L_.new(pw.outputs[0], em.inputs["Strength"])
    em.inputs["Color"].default_value = kit.hexc("#2F8BFF")
    L_.new(em.outputs[0], ad.inputs[0])
    L_.new(tr.outputs[0], ad.inputs[1])
    L_.new(ad.outputs[0], ou.inputs["Surface"])
    return m


def out():
    sc = bpy.context.scene
    kit.S["sc"], kit.S["ph"], kit.PH = sc, True, W.DISK
    rng = np.random.default_rng(8)
    M, AIR = outmats()
    H_, way = valley(M, AIR, rng, 26)
    # the mountain
    lift, (hl, hr), top, jag = massif(8.4, 11.5, M, ((0.05, 0.12, 0.92, 1.0), (-0.38, 0.2, 0.6, 0.62), (0.44, 0.05, 0.52, 0.52), (0.1, -0.42, 0.5, 0.34)), 4)
    for f in FR:
        z, apart, lean = SL.peak(min(max(f, 0), SL.N))
        k_(lift, "location", f, z, 2)
        k_(lift, "location", f, 1.2, 1)
        for o, s_ in ((hl, -1), (hr, 1)):
            k_(o, "location", f, s_ * apart, 0)
            k_(o, "rotation_euler", f, s_ * math.radians(lean), 1)
    held(lift), held(hl), held(hr)
    # light that runs up the crack before it opens
    # (a thin hot core, a soft blue glow with no edge round it, and short side branches; never one white tube)
    core, halo = mats.glow("b-bolt", "#A9DBFF", 3.2), bolt_glow()
    pts = [Vector((jag(y, top(0.0, y)), y - 0.30, 0.12 + max(top(u, y + v) for u in (-0.4, 0.0, 0.4) for v in (-0.15, 0.0)))) for y in np.linspace(-8.1, 0.3, 60)]  # (over the lips of the crack, not in it)
    rb = random.Random(5)
    for i, (a, e) in enumerate(zip(pts, pts[1:])):
        thin = 1.0 - 0.45 * i / len(pts)
        bits = [(a, e, thin)]
        if i % 5 == 2:  # a branch: two short steps away from the crack, along the slope
            sd, q0 = rb.choice((-1, 1)), a
            for k in range(rb.choice((2, 3))):
                x, y = q0.x + sd * rb.uniform(0.2, 0.42), q0.y + rb.uniform(0.0, 0.34)
                q1 = Vector((x, y, 0.14 + max(top(x, y), top(x, y - 0.15))))
                bits.append((q0, q1, thin * (0.6 - 0.15 * k)))
                q0 = q1
        f0 = b.split + 9 * i / max(1, len(pts) - 1)  # (from the foot to the top in nine frames, and gone as it opens)
        for nm, m, r_ in (("core", core, 0.022), ("glow", halo, 0.17)):
            bm = bmesh.new()
            for p0, p1, w_ in bits:
                S.tube(bm, p0, p1, r_ * w_, 6 if nm == "core" else 12)
            o = W.obj(f"b-bolt-{nm}{i}", bm, m)
            o.parent, o.visible_shadow = lift, False
            for f, v in ((0, True), (math.floor(f0), False), (b.two + 7, True)):
                k_(o, "hide_render", f, v)
    # near: rocks and grass by the road, a fence; middle: a wood of pines, boulders; far: two rows of mountains
    g = S.Groups()
    for i in range(16):
        x = -9.6 + 0.05 * i
        y = -13 + 2.1 * i
        S.bx(g["wood"], (x, y, 0.5), (0.11, 0.11, 1.1), (0.04 * math.sin(i * 3), 0.05 * math.sin(i * 2), 0))
        for z in (0.45, 0.85):
            S.bx(g["wood"], (x + 0.02, y + 1.05, z), (0.05, 2.15, 0.11), (0.02 * math.sin(i * 5), 0, 0))
    for k in range(150):
        x, y = rng.uniform(-12, 12), rng.uniform(-22, 10)
        rr = rng.uniform(0.02, 0.10)
        S.ball(g["stone"], (x, y, H_(x, y) + rr * 0.3), rr, sub=1, sq=(rng.uniform(0.8, 1.4), 1, 0.7))
    for k in range(620):
        a, rr = rng.uniform(0, 2 * math.pi), rng.uniform(24, 150) ** 1.0
        x, y = rr * math.cos(a), rr * math.sin(a)
        if y < -14 or abs(x - way(y)) < 4:
            continue
        pine(g["pine"], (x, y, H_(x, y) - 0.2), rng.uniform(0.9, 1.9), rng)
    dress.fade(M["pine"], AIR, 260, 0.9)
    g.flush("valley", M, bevel=dict(wood=0.012, stone=0.0, pine=0.0))
    copies("boulder_01", [(x, y, -0.15, rng.uniform(0.5, 1.5), rng.uniform(0, 6)) for x, y in ((rng.uniform(-24, 24), rng.uniform(-3, 34)) for _ in range(34)) if abs(x) > 5.5 or y > 13][:18] + [(-3.7, -5.4, -0.08, 0.42, 0.5), (3.5, -6.6, -0.08, 0.5, 2.1), (4.7, -1.6, -0.08, 0.55, 4.0)])
    copies("grass_medium_01", [(x, y, H_(x, y) - 0.02, rng.uniform(0.9, 1.7), rng.uniform(0, 6)) for x, y in ((rng.uniform(-6, 6), rng.uniform(-14, 3.5)) for _ in range(170)) if abs(x - way(y)) > 1.5 and not (abs(x) < 2.1 and -1 < y < 1.4)])
    for m_ in {m for o in bpy.data.objects if o.name.startswith("grass") and o.type == "MESH" for m in o.data.materials}:  # (the scan is nearly black)
        p_ = next((n for n in m_.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if p_ and p_.inputs["Base Color"].links:
            gm = m_.node_tree.nodes.new("ShaderNodeHueSaturation")
            gm.inputs["Value"].default_value, gm.inputs["Saturation"].default_value = 3.2, 1.05
            m_.node_tree.links.new(p_.inputs["Base Color"].links[0].from_socket, gm.inputs["Color"])
            m_.node_tree.links.new(gm.outputs[0], p_.inputs["Base Color"])
    far = dress.fade(snowed(S.plainm("o-far", "#5E6E8C", 0.95, noise=0.35, bump=0.0, scale=0.05), "#F2F6FF"), AIR, 420, 0.72)
    for (x0, x1, y, h, sd) in ((-420, 80, 200, 88, 3), (-60, 420, 230, 104, 11), (-520, 520, 360, 168, 19)):
        far_range(f"far{sd}", x0, x1, y, h, sd, far)
    # clouds up where he flies: a sheet each, turned to the camera, its edge and its shade made by noise
    cl = bpy.data.materials.new("o-cloud")
    cl.use_nodes = True
    kit.tryset(cl, "surface_render_method", "BLENDED")
    N_, L_ = cl.node_tree.nodes, cl.node_tree.links
    N_.clear()

    def nd(kind, op=None, *ins):
        n = N_.new("ShaderNode" + kind)
        if op:
            n.operation = op
        for i, v in enumerate(ins):
            L_.new(v, n.inputs[i]) if hasattr(v, "is_output") else setattr(n.inputs[i], "default_value", v)
        return n.outputs[0]

    M_ = lambda op, *a: nd("Math", op, *a)
    uv, uw = N_.new("ShaderNodeUVMap"), N_.new("ShaderNodeUVMap")
    uv.uv_map, uw.uv_map = "at", "puff"
    sp = N_.new("ShaderNodeSeparateXYZ")
    L_.new(uv.outputs[0], sp.inputs[0])

    def fbm(scale):
        n = N_.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value, n.inputs["Roughness"].default_value = scale, 9.0, 0.56
        L_.new(uw.outputs[0], n.inputs["Vector"])
        return M_("SUBTRACT", n.outputs[0], 0.5)

    def step_(v, lo, hi):
        n = N_.new("ShaderNodeMapRange")
        n.interpolation_type = "SMOOTHSTEP"
        n.inputs["From Min"].default_value, n.inputs["From Max"].default_value = lo, hi
        L_.new(v, n.inputs["Value"])
        return n.outputs[0]

    n1, n2 = fbm(2.2), fbm(3.4)
    cy_ = M_("SUBTRACT", sp.outputs[1], 0.42)
    d_ = M_("SUBTRACT", 0.80, M_("SQRT", M_("ADD", M_("POWER", M_("MULTIPLY", M_("ABSOLUTE", M_("SUBTRACT", sp.outputs[0], 0.5)), 2.0), 2.0), M_("MULTIPLY", M_("MULTIPLY", cy_, cy_), 6.5))))
    alpha = step_(M_("ADD", d_, M_("MULTIPLY", n1, 1.9)), 0.05, 0.42)
    lit = step_(M_("ADD", M_("SUBTRACT", sp.outputs[1], M_("MULTIPLY", sp.outputs[0], 0.18)), M_("MULTIPLY", n2, 1.5)), 0.05, 0.62)
    mx = N_.new("ShaderNodeMix")
    mx.data_type = "RGBA"
    c_ = [i for i in mx.inputs if i.type == "RGBA"]
    c_[0].default_value, c_[1].default_value = kit.hexc("#A3B7D8"), kit.hexc("#FFFDF6")
    L_.new(lit, mx.inputs[0])
    em, tr, ms, ou = N_.new("ShaderNodeEmission"), N_.new("ShaderNodeBsdfTransparent"), N_.new("ShaderNodeMixShader"), N_.new("ShaderNodeOutputMaterial")
    L_.new(next(o for o in mx.outputs if o.type == "RGBA"), em.inputs[0])
    L_.new(alpha, ms.inputs[0])
    L_.new(tr.outputs[0], ms.inputs[1])
    L_.new(em.outputs[0], ms.inputs[2])
    L_.new(ms.outputs[0], ou.inputs[0])
    bm = bmesh.new()
    l1, l2 = bm.loops.layers.uv.new("at"), bm.loops.layers.uv.new("puff")
    for i, (x, y, z, k) in enumerate(((22, 110, 98, 9), (-8, 90, 90, 8), (34, 70, 62, 7), (-30, 60, 78, 6.5), (4, 52, 60, 5), (16, 34, 70, 4.2), (-14, 26, 66, 3.4), (-9, 14, 62, 1.8), (11, 12, 61.5, 1.5))):
        q = [(-3.2, -1.5, 0, 0), (3.2, -1.5, 1, 0), (3.2, 1.9, 1, 1), (-3.2, 1.9, 0, 1)]
        f = bm.faces.new([bm.verts.new((x + a * k, y, z + e * k)) for a, e, _, _ in q])
        for lp, (_, _, u, v) in zip(f.loops, q):
            lp[l1].uv, lp[l2].uv = (u, v), (u * 1.9 + 3.7 * i, v + 1.3 * i)
    W.obj("b-clouds", bm, cl, smooth=False).visible_shadow = False
    W.light("SUN", (0, 0, 0), -SUN, "#FFDDAA", 5.6, math.radians(1.2), "front", True).data.specular_factor = 0.25
    W.light("SUN", (0, 0, 0), (0.55, -0.7, -0.42), "#CFE4FF", 1.6, math.radians(6), "sun", False).data.specular_factor = 0.0  # (the sky behind them: the rim)
    dress.photo_sky(W.DISK + "/dl_hdri/kloofendal_48d_partly_cloudy_puresky_4k.hdr", "#CFE0F2", "#6FA6E6", "#2A62C8", "#FFFFFF", "#A9BEDC", turn=20, k=0.95, light=0.75, sun=SUN, glow="#FFF0C8", glow_k=0.3, lift=1.6)
    return dict(cam=((0, -20, 1.5), (0, 0, 5), 24), stand=(0, 0, 0.0), focus=(0, 0, 1.3), rim=dict(light="sun", k=0.6, width=0.005), own="#2A3A60", keys=(("#FFE2B0", 26, -1), ("#8FB8FF", 14, 1.3, 0.4)), mote="#FFF2CC")


def night_range():
    """The comic's hundred and fifty billion tons, from outside: a range of mountains, and one light under its front edge."""
    sc = bpy.context.scene
    kit.S["sc"], kit.S["ph"], kit.PH = sc, True, W.DISK
    rng = np.random.default_rng(8)
    M, AIR = outmats(True)
    H_, way = valley(M, AIR, rng, 60)
    lift, (hl, hr), *_ = massif(40.0, 60.0, M, ((0.02, 0.05, 0.8, 1.0), (-0.42, 0.12, 0.62, 0.72), (0.45, 0.1, 0.58, 0.66), (-0.72, 0.0, 0.34, 0.36), (0.74, -0.05, 0.34, 0.34), (0.1, -0.5, 0.44, 0.36)), 6, flat=3.4, sink=1.2, nr=150, nt=170, snow=0.42, pines=900, seam_k=0.3, fc=(0.0, -38.6))
    for f in range(b.war - 2, b.think + 2):
        k_(lift, "location", f, U * SL.R[f][0] + 0.02, 2)
    lift.location.y = 38.6
    g = S.Groups()
    for k in range(260):
        x, y = rng.uniform(-26, 26), rng.uniform(-30, 2)
        if abs(x) < 1.3 and -2.5 < y < 1:
            continue
        rr = rng.uniform(0.04, 0.4) * (1 if abs(x) > 3 else 0.4)
        S.ball(g["stone"], (x, y, H_(x, y) + rr * 0.3), rr, sub=1, sq=(rng.uniform(0.8, 1.4), 1, 0.7))
    for k in range(420):
        a, rr = rng.uniform(math.pi, 2 * math.pi) if k % 2 else rng.uniform(0, 2 * math.pi), rng.uniform(44, 170)
        x, y = rr * math.cos(a), 38 + rr * math.sin(a)
        if abs(x) < 9 and y < 5:
            continue
        pine(g["pine"], (x, y, H_(x, y) - 0.2), rng.uniform(0.8, 1.7), rng)
    dress.fade(M["pine"], AIR, 380, 0.9)
    for k in ("rock", "snow"):
        dress.fade(M[k], AIR, 420, 0.7)
    g.flush("valley", M, bevel=dict(stone=0.0, pine=0.0))
    far = dress.fade(snowed(S.plainm("o-far", "#3E3866", 0.95, noise=0.35, bump=0.0, scale=0.05), "#A8A0E0"), AIR, 420, 0.7)
    for (x0, x1, y, h, sd) in ((-460, 20, 230, 92, 3), (-20, 460, 240, 100, 11)):
        far_range(f"far{sd}", x0, x1, y, h, sd, far)
    MOON = Vector((-0.55, -0.35, 0.6)).normalized()
    W.light("SUN", (0, 0, 0), -MOON, "#B9A4FF", 3.4, math.radians(1.5), "front", True).data.specular_factor = 0.2
    W.light("SUN", (0, 0, 0), (-0.6, -0.6, -0.35), "#FF8A6A", 1.3, math.radians(5), "sun", False).data.specular_factor = 0.0
    for x in (-16, -8, -2.4, 2.4, 8, 16):  # the fires under it
        W.light("POINT", (x, 3.2, 0.7), (0, 0, 0), "#FF8A3C", 900 if abs(x) > 3 else 60, 0.5, "ember", False)
    W.light("AREA", (-3.2, -3.4, 0.9), (0, 0.0, 1.3), "#FFA465", 200, 1.6, "key", True)
    dress.photo_sky(W.DISK + "/dl_hdri/kloofendal_48d_partly_cloudy_puresky_4k.hdr", "#E07A8C", "#6A4AB0", "#1C1650", "#FFB0A0", "#4A357E", turn=60, k=0.8, light=0.7, sun=None, lift=2.0)
    return dict(cam=((0, -20, 1.5), (0, 0, 5), 24), stand=(0, 0, 0.0), focus=(0, 0, 1.3), rim=dict(light="sun", k=0.7, width=0.006), own="#2E2440", keys=(("#FFB078", 26, -1), ("#8A7CF0", 14, 1.3, 0.5)), mote="#FFB48A")


# ------------------------------------------------------------------ the machine
def press():
    """A flooded cellar and the machine that came down on him: cast iron, pipes, wheels, dials; water comes through the roof."""
    sc = bpy.context.scene
    kit.S["sc"], kit.S["ph"], kit.PH = sc, True, W.DISK
    rng = np.random.default_rng(3)
    M = dict(
        iron=kit.ph("p-iron", "rusty_metal_04", "#5A7078", 0.6, 1.3, 0.5, 0.8), dark=dress.worn("p-dark", "#2C383E", "#9AA8A8", 0.42, metal=0.7, scuff=0.8, dirt="#4A2A18"),
        red=dress.worn("p-red", "#B4672C", "#F0C090", 0.4, metal=0.3, scuff=0.8, dirt="#3A2014"), brass=dress.worn("p-brass", "#B58A3C", "#FFE6A0", 0.28, metal=0.95, scuff=0.7, dirt="#3A2A14"),
        dial=S.plainm("p-dial", "#EFE6CC", 0.4, noise=0.0, bump=0.0), wall=dress.brick("p-wall", "#5E6A70", "#48545C", "#3A444A", soot="#141A20", grime=0.7), lit=mats.glow("p-lit", "#FF9A3A", 3.2),
    )
    floor = dress.slabs("p-floor", "#56626A", "#2A343C", 1.1, joint=0.014, wet=0.75, gloss=0.8)
    bm = bmesh.new()
    S.bx(bm, (0, 2, -0.1), (12, 14, 0.2))
    W.obj("floor", bm, floor)
    g = S.Groups()
    S.bx(g["wall"], (0, 5.2, 2.4), (12, 0.3, 5.2))
    for s_ in (-1, 1):
        S.bx(g["wall"], (s_ * 4.6, 1.5, 2.4), (0.3, 9, 5.2))
    for x in (-3.4, -1.7, 0.4, 2.1, 3.5):  # pipes up the wall
        S.tube(g["dark"], (x, 4.9, 0), (x, 4.9, 5), 0.09, 12)
        for z in (0.8, 2.2, 3.6):
            S.cy(g["brass"], (x, 4.9, z), 0.13, 0.07, 14)
    for z in (1.2, 3.1):
        S.tube(g["iron"], (-4.4, 4.7, z), (4.4, 4.7, z), 0.14, 14)
    for x, y, s_ in ((-2.9, 2.2, 0.9), (3.1, 2.8, 1.1), (-3.5, 0.2, 0.7), (3.5, 0.1, 0.8)):  # what else came down
        S.bx(g["iron"], (x, y, s_ * 0.45), (s_, s_ * 0.8, s_ * 0.9), (rng.uniform(-0.2, 0.2), rng.uniform(-0.25, 0.25), rng.uniform(0, 1)))
        S.cy(g["dark"], (x - 0.3, y - s_ * 0.6, 0.25), 0.25, 0.16, 18, rot=(math.pi / 2, 0.2, 0))
    for k in range(60):
        x, y = rng.uniform(-3.6, 3.6), rng.uniform(-2.6, 4.2)
        if abs(x) < 0.9 and abs(y) < 0.7:
            continue
        S.bx(g["dark" if k % 2 else "iron"], (x, y, 0.03), (rng.uniform(0.05, 0.3), rng.uniform(0.03, 0.12), rng.uniform(0.02, 0.07)), (0, 0, rng.uniform(0, 3)))
    for x, z in ((-1.15, 1.55), (1.35, 1.75)):  # cage lamps on the far wall
        S.ball(g["lit"], (x, 4.9, z), 0.09, sub=2)
        S.cy(g["dark"], (x, 5.0, z), 0.13, 0.05, 16, rot=(math.pi / 2, 0, 0))
        for a in range(4):
            S.bx(g["dark"], (x, 4.86, z), (0.26, 0.012, 0.012), (0, a * math.pi / 4, 0))
        W.light("POINT", (x, 4.6, z), (0, 0, 0), "#FFA04A", 130, 0.06, "lamp", True)
    g.flush("cellar", M, bevel=dict(iron=0.02, dark=0.006, brass=0.004, wall=0.0))
    # the machine: underside at z = 0, it rests on him
    g = S.Groups()
    S.bx(g["iron"], (0, 0.5, 0.28), (4.4, 2.3, 0.56))
    S.bx(g["dark"], (0, -0.68, 0.10), (4.5, 0.08, 0.2))
    S.bx(g["dark"], (0, -0.68, 0.50), (4.5, 0.08, 0.10))
    for x in np.arange(-2.1, 2.2, 0.28):
        S.ball(g["brass"], (x, -0.735, 0.10), 0.03, sub=1)
        S.ball(g["brass"], (x, -0.725, 0.50), 0.022, sub=1)
    for x in (-1.65, 1.6):  # its two wheels, spoked
        S.cy(g["red"], (x, -0.86, 1.15), 0.78, 0.13, 40, rot=(math.pi / 2, 0, 0))
        S.cy(g["dark"], (x, -0.90, 1.15), 0.62, 0.12, 40, rot=(math.pi / 2, 0, 0))
        for a in range(6):
            S.bx(g["red"], (x, -0.97, 1.15), (1.36, 0.05, 0.09), (0, a * math.pi / 6, 0))
        S.cy(g["brass"], (x, -1.0, 1.15), 0.14, 0.12, 18, rot=(math.pi / 2, 0, 0))
    S.cy(g["iron"], (0, 0.4, 1.35), 0.85, 2.4, 36, rot=(0, math.pi / 2, 0))  # the boiler
    for x in (-1.0, -0.35, 0.35, 1.0):
        S.cy(g["dark"], (x, 0.4, 1.35), 0.89, 0.09, 36, rot=(0, math.pi / 2, 0))
    for x, z in ((-0.68, 1.35), (0.0, 1.5), (0.68, 1.35)):  # dials
        S.cy(g["brass"], (x, -0.52, z), 0.17, 0.10, 24, rot=(math.pi / 2, 0, 0))
        S.cy(g["dial"], (x, -0.58, z), 0.14, 0.02, 24, rot=(math.pi / 2, 0, 0))
        S.bx(g["dark"], (x + 0.03, -0.60, z + 0.03), (0.012, 0.01, 0.12), (0, 0.8, 0))
    for x in (-0.9, 0.9):
        S.tube(g["brass"], (x, -0.3, 0.55), (x * 0.8, -0.35, 1.0), 0.06, 12)
        S.tube(g["dark"], (x * 1.1, 0.3, 2.1), (x * 1.3, 0.8, 4.6), 0.16, 14)
    S.bx(g["lit"], (0, -0.725, 0.30), (0.26, 0.03, 0.12))
    for x in np.arange(-0.12, 0.13, 0.04):
        S.bx(g["dark"], (x, -0.745, 0.30), (0.012, 0.02, 0.14))
    S.bx(g["brass"], (0, -0.73, 0.375), (0.32, 0.03, 0.025))
    S.bx(g["brass"], (0, -0.73, 0.225), (0.32, 0.03, 0.025))
    was = set(bpy.data.objects)
    g.flush("b-machine", M, bevel=dict(iron=0.03, dark=0.008, brass=0.006, red=0.015, dial=0.0, lit=0.0))
    e = bpy.data.objects.new("machine", None)
    sc.collection.objects.link(e)
    for o in set(bpy.data.objects) - was - {e}:
        o.parent = e
    for f in range(b.press - 2, b.pressend + 3):
        k_(e, "location", f, U * SL.machine(f) + 0.02, 2)
        k_(e, "rotation_euler", f, 0.012 * math.sin(f * 0.9), 1)
    W.light("AREA", (-3.0, -3.0, 2.6), (0, 0, 0.9), "#9AD0E0", 170, 1.4, "key", True)
    W.light("AREA", (3.4, -2.6, 0.9), (0, 0, 1.0), "#FF9A4A", 95, 1.6, "fill", False)
    W.light("SPOT", (1.0, 4.4, 4.6), (0, 0, 0.6), "#BFE8F4", 1500, 0.3, "day", True).data.spot_size = math.radians(56)
    W.light("POINT", (0, -0.95, 1.6), (0, 0, 0), "#FFB04A", 16, 0.05, "lamp", False)
    dark_world("#24404E", 0.5)
    kit.haze((0, 1.5, 2.4), (10, 10, 5), "#8AB0BC", 0.05, 0.45)
    return dict(cam=((0.4, -5.2, 0.9), (0, 0.4, 1.35), 26), stand=(0, 0, 0.0), focus=(0, 0, 1.3), rim=dict(light="day", k=0.8, width=0.006), own="#1E2E3A", keys=(("#A9DCEA", 26, -1), ("#FF9E58", 14, 1.3, 0.4)), mote="#CFEAF2", rain=True)


S.SETS.update(mine=mine, war=lambda: mine(True), out=out, range=night_range, press=press)
