# The one place of Thor vs the Sentry: a marble bridge hung between islands of rock in open space (bshots.py says what moves when).
# Ivory and rose marble, copper gone green, jade let into the floor, an emerald sky. No gold and no blue on it: gold light is only the
# Sentry's power, blue-white only Thor's lightning. Everything the fight breaks is a piece of its own: slabs, ribs, rails, the drums of
# two pillars. Frames 0 to 105 show the END of the story (one pier left, the hammer on his chest), so the last frame meets the first.
import math
import os
import random
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector, noise

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "spider")]
import dress
import kit
import mats
import sets as S
import world as W
import bshots as SL

b = SL.b
U = SL.U
N = SL.N
ROWS = (-1.8, -0.55, 0.75, 2.05, 3.2)  # the slabs' joints across the bridge
G = 9.8 / 900  # a fall, metres a frame a frame
AIR = "#0F4A44"
STAY = {(i, j) for i in range(4, 10) for j in range(4)} - {(9, 0), (9, 1), (4, 0), (4, 3)}  # the slabs on the pier: they never move
KEEP = b.catch - 1  # the last frame that shows the end state


# ------------------------------------------------------------------ keys
def K(o, path, pts, i=-1):
    for f, v in pts:
        setattr(o, path, v) if i < 0 else getattr(o, path).__setitem__(i, v)
        o.keyframe_insert(path, frame=f, index=i)


def seen(o, *spans):
    """Drawn only from a to z (frames), for each span."""
    o.hide_render = True
    o.keyframe_insert("hide_render", frame=-2)
    for a, z in spans:
        for f, v in ((a, False), (z, True)):
            o.hide_render = v
            o.keyframe_insert("hide_render", frame=f)


def straight():
    """Straight lines between keys, and nothing blended across the cut from the end state back to the beginning."""
    for a in bpy.data.actions:
        for fc in kit.fcurves(a):
            for q in fc.keyframe_points:
                q.interpolation = "CONSTANT" if round(q.co.x) == KEEP else "LINEAR"


def fall(o, f0, R, push=(0.0, 0.0, 0.0), spin=0.05, life=54, until=None):
    """It lets go on frame f0: down, turning, and out of the picture."""
    at, r0 = Vector(o.location), Vector(o.rotation_euler)
    v = Vector(push) + Vector((R.uniform(-0.008, 0.008), R.uniform(-0.01, 0.006), 0))
    w = Vector([R.uniform(-spin, spin) for _ in range(3)])
    for t in list(range(0, life + 1, 3)):
        K(o, "location", [(f0 + t, at + v * t + Vector((0, 0, -0.5 * G * t * t)))])
        K(o, "rotation_euler", [(f0 + t, r0 + w * t)])
    o["moves"] = True
    seen(o, (KEEP + 1, f0 + life))


# ------------------------------------------------------------------ materials
def rest(node):
    return node("ShaderNodeAttribute", attribute_name="rest").outputs["Vector"]


def marble(name, col, deep, vein, gloss=0.26, tone=0.35):
    """Polished stone: clouds of a second colour, veins that wander, every slab its own tone. Laid by where a piece stood at the start, so a
    thrown slab keeps its veins."""
    m, p, (N_, L, node, F, ramp, mix) = dress.new(name)
    pos = rest(node)
    nz = lambda k, d=6.0, v=pos: node("ShaderNodeTexNoise", (("Vector", v), ("Scale", k), ("Detail", d), ("Roughness", 0.6)))
    warp = node("ShaderNodeVectorMath", ((0, pos), (1, node("ShaderNodeVectorMath", ((0, nz(1.1).outputs["Color"]), (1, (1.5, 1.5, 1.5))), operation="MULTIPLY").outputs[0])), operation="ADD").outputs[0]
    rid = lambda k, w: ramp(F("ABSOLUTE", F("SUBTRACT", nz(k, 3.0, warp).outputs["Fac"], 0.5)), w, 0.0)
    big = nz(0.7).outputs["Fac"]
    rnd = node("ShaderNodeObjectInfo").outputs["Random"]
    c = mix(ramp(big, 0.35, 0.68), kit.hexc(col), kit.hexc(deep))
    c = mix(F("MULTIPLY", rnd, tone), c, kit.hexc(deep))
    v = F("MAXIMUM", F("MULTIPLY", rid(0.75, 0.030), ramp(big, 0.38, 0.55, 0.25, 1.0)), F("MULTIPLY", rid(1.9, 0.020), 0.45))
    c = mix(F("MULTIPLY", v, 0.8), c, kit.hexc(vein))
    ao = node("ShaderNodeAmbientOcclusion", (("Distance", 0.3),)).outputs["Color"]
    c = mix(0.7, c, ao, "MULTIPLY")
    L.new(c, p.inputs["Base Color"])
    fine = nz(7.0).outputs["Fac"]
    L.new(F("ADD", ramp(fine, 0.3, 0.7, gloss - 0.08, gloss + 0.16), F("MULTIPLY", rnd, 0.08)), p.inputs["Roughness"])
    L.new(node("ShaderNodeBump", (("Strength", 0.12), ("Distance", 0.004), ("Height", fine))).outputs[0], p.inputs["Normal"])
    return m


def copper(name, col="#B4694C", green="#4E9C86", gone=0.55):
    """Copper that has stood outside: bright where hands and feet rub it, green in its hollows."""
    m, p, (N_, L, node, F, ramp, mix) = dress.new(name)
    pos = rest(node)
    n1 = node("ShaderNodeTexNoise", (("Vector", pos), ("Scale", 3.2), ("Detail", 7.0), ("Roughness", 0.65))).outputs["Fac"]
    ao = node("ShaderNodeAmbientOcclusion", (("Distance", 0.12),)).outputs["AO"]
    g = F("MAXIMUM", ramp(n1, gone, gone + 0.10), F("MULTIPLY", ramp(ao, 0.75, 0.35), 0.8))
    L.new(mix(g, kit.hexc(col), kit.hexc(green)), p.inputs["Base Color"])
    L.new(F("SUBTRACT", 0.9, F("MULTIPLY", g, 0.75)), p.inputs["Metallic"])
    L.new(F("ADD", 0.30, F("MULTIPLY", g, 0.42)), p.inputs["Roughness"])
    L.new(node("ShaderNodeBump", (("Strength", 0.3), ("Distance", 0.004), ("Height", n1))).outputs[0], p.inputs["Normal"])
    return m


def jade():
    m, p, (N_, L, node, F, ramp, mix) = dress.new("jade")
    n1 = node("ShaderNodeTexNoise", (("Vector", rest(node)), ("Scale", 4.0), ("Detail", 6.0), ("Distortion", 1.2))).outputs["Fac"]
    c = mix(ramp(n1, 0.34, 0.66), kit.hexc("#1E6E54"), kit.hexc("#8AD0A8"))
    L.new(c, p.inputs["Base Color"])
    L.new(c, p.inputs["Emission Color"])
    p.inputs["Emission Strength"].default_value, p.inputs["Roughness"].default_value = 0.06, 0.16
    return m


def light_mat(name, col, shape="sheet", k=1.0):
    """Light in the air, added to what is behind it: `sheet` fades up its height, `disc` from its middle to nothing at its edge."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    kit.tryset(m, "surface_render_method", "BLENDED")
    N_, L, node, F, ramp, mix = dress._n(m)
    N_.clear()
    q = node("ShaderNodeSeparateXYZ", ((0, node("ShaderNodeUVMap").outputs[0]),))
    if shape == "disc":
        r = F("SQRT", F("ADD", F("POWER", F("ABSOLUTE", F("SUBTRACT", q.outputs[0], 0.5)), 2.0), F("POWER", F("ABSOLUTE", F("SUBTRACT", q.outputs[1], 0.5)), 2.0)))
        a = F("POWER", ramp(r, 0.5, 0.0), 2.6)
    else:
        a = F("MULTIPLY", F("POWER", F("SUBTRACT", 1.0, q.outputs[1]), 1.6), ramp(F("ABSOLUTE", F("SUBTRACT", q.outputs[0], 0.5)), 0.5, 0.05))
    v = node("ShaderNodeValue")
    v.name, v.outputs[0].default_value = "how much", k
    e = node("ShaderNodeEmission", (("Color", kit.hexc(col)), ("Strength", F("MULTIPLY", a, v.outputs[0]))))
    L.new(node("ShaderNodeAddShader", ((0, e.outputs[0]), (1, node("ShaderNodeBsdfTransparent").outputs[0]))).outputs[0], node("ShaderNodeOutputMaterial").inputs[0])
    return m, v.outputs[0]


def hot(name, dark, col):
    """What is inside a crack: dark, until light comes up through it. Returns the material and its strength to key."""
    m, p, _ = dress.new(name)
    p.inputs["Base Color"].default_value, p.inputs["Roughness"].default_value = kit.hexc(dark), 0.95
    p.inputs["Emission Color"].default_value, p.inputs["Emission Strength"].default_value = kit.hexc(col), 0.0
    return m, p.inputs["Emission Strength"]


# ------------------------------------------------------------------ pieces
MATS = {}


def piece(name, at, parts, bevel=0.010, rot=(0, 0, 0)):
    """One thing of several materials with its own origin: parts = [(material, what adds it to a mesh about that origin)]."""
    bm, ks = bmesh.new(), []
    for k, add in parts:
        n = len(bm.faces)
        add(bm)
        if k not in ks:
            ks.append(k)
        bm.faces.ensure_lookup_table()
        for f in bm.faces[n:]:
            f.material_index = ks.index(k)
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    for k in ks:
        me.materials.append(MATS[k])
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.location, o.rotation_euler = at, rot
    T = Matrix.Translation(at) @ Euler(rot).to_matrix().to_4x4()
    a = me.attributes.new("rest", "FLOAT_VECTOR", "POINT")
    a.data.foreach_set("vector", [q for v in me.vertices for q in T @ v.co])
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    if bevel:
        q = o.modifiers.new("bevel", "BEVEL")
        q.width, q.segments, q.limit_method, q.angle_limit = bevel, 2, "ANGLE", math.radians(40)
    o.modifiers.new("wn", "WEIGHTED_NORMAL")
    return o


def lathe(bm, prof, seg=20, flute=0.0, at=(0, 0, 0), ragged=0.0, seed=0):
    """A turned shape: prof = [(radius, height)] from the bottom up, closed at both ends."""
    V = [[bm.verts.new((at[0] + r * (1 - flute * (i % 2)) * math.cos(2 * math.pi * i / seg), at[1] + r * (1 - flute * (i % 2)) * math.sin(2 * math.pi * i / seg), at[2] + z + (ragged * noise.noise(Vector((i * 0.7, seed, 0))) if j == len(prof) - 1 else 0.0))) for i in range(seg)] for j, (r, z) in enumerate(prof)]
    for p, q in zip(V, V[1:]):
        for i in range(seg):
            bm.faces.new((p[i], p[(i + 1) % seg], q[(i + 1) % seg], q[i]))
    bm.faces.new(V[0][::-1])
    bm.faces.new(V[-1])


def slab(i, j, w=1.0):
    """One slab of the floor, its inlay let into it."""
    y0, y1 = ROWS[j], ROWS[j + 1]
    x, y = i + w / 2, (y0 + y1) / 2
    lx, ly = w - 0.012, y1 - y0 - 0.012
    parts = [("marble" if (i + j) % 2 else "rose", lambda bm: S.bx(bm, (0, 0, -0.11), (lx, ly, 0.22)))]
    if j == 1 and w == 1.0:
        def dia(bm, r, z):
            vs = [bm.verts.new((r * a, r * e, z)) for a, e in ((1, 0), (0, 1), (-1, 0), (0, -1))]
            bm.faces.new(vs)
        if i % 2:
            parts += [("copper", lambda bm: dia(bm, 0.40, 0.0022)), ("jade", lambda bm: dia(bm, 0.355, 0.0034))]
        else:
            parts += [("copper", lambda bm: lathe(bm, [(0.27, -0.01), (0.27, 0.0022)], 40)), ("jade", lambda bm: lathe(bm, [(0.235, -0.01), (0.235, 0.0032)], 40)), ("rose", lambda bm: lathe(bm, [(0.11, -0.01), (0.11, 0.0042)], 28))]
    for e, s_ in ((j == 1, -1), (j == 1, 1)):
        if e:  # a copper line along both sides of the walk
            parts.append(("copper", lambda bm, s_=s_: S.bx(bm, (0, s_ * (ly / 2 - 0.05), 0.0), (lx, 0.035, 0.005))))
    if j == 0:  # the kerb
        parts += [("marble", lambda bm: S.bx(bm, (0, -ly / 2 + 0.09, 0.035), (lx, 0.20, 0.09))), ("copper", lambda bm: S.bx(bm, (0, -ly / 2 - 0.012, -0.05), (lx + 0.012, 0.05, 0.10)))]
        parts += [("copper", lambda bm, u=u: lathe(bm, [(0.028, 0.0), (0.028, 0.012), (0.012, 0.026)], 12, at=(u, -ly / 2 + 0.09, 0.08))) for u in (-0.25, 0.25)]
    return piece(f"slab-{i}-{j}", (x, y, 0.0), parts, 0.012)


def belly(x):
    """How deep the arches hang under the floor: piers at -7, 7 and 21."""
    t = ((x + 7) / 14) % 1.0
    return -0.75 - 4.2 * (1 - math.sqrt(max(0.0, 1 - (2 * t - 1) ** 2)))


def rib(i, w=1.0):
    """What is under one metre of floor: a beam across, the wall of the arch on both sides, a copper cornice with jade studs."""
    def wall(bm, y, th):
        P = [(-w / 2 + 0.006, belly(i + 0.004)), (0, belly(i + w / 2)), (w / 2 - 0.006, belly(i + w - 0.004)), (w / 2 - 0.006, -0.23), (-w / 2 + 0.006, -0.23)]
        A, E = ([bm.verts.new((px, y + s_ * th / 2, pz)) for px, pz in P] for s_ in (-1, 1))
        bm.faces.new(A), bm.faces.new(E[::-1])
        for k in range(5):
            bm.faces.new((A[k], E[k], E[(k + 1) % 5], A[(k + 1) % 5]))
    mid = (ROWS[0] + ROWS[-1]) / 2
    parts = [("rose", lambda bm: S.bx(bm, (0, mid, -0.40), (0.42, ROWS[-1] - ROWS[0] - 0.5, 0.36))), ("marble", lambda bm: (wall(bm, -1.56, 0.34), wall(bm, 2.96, 0.34)))]
    parts += [("copper", lambda bm: (S.bx(bm, (0, -1.76, -0.29), (w - 0.008, 0.10, 0.12)), S.bx(bm, (0, 3.16, -0.29), (w - 0.008, 0.10, 0.12)), S.tube(bm, (-w / 2, -1.76, belly(i) + 0.05), (w / 2, -1.76, belly(i + w) + 0.05), 0.045, 8)))]
    parts += [("jade", lambda bm: lathe(bm, [(0.075, -0.02), (0.07, 0.0), (0.03, 0.03)], 14, at=(0, 0, 0)))] if 0 else []
    return piece(f"rib-{i}", (i + w / 2, 0.0, 0.0), parts, 0.014)


def rail(i, w=1.0):
    """A metre of balustrade along the back."""
    parts = [("marble", lambda bm: (S.bx(bm, (0, 0, 0.06), (w - 0.01, 0.24, 0.12)), S.bx(bm, (0, 0, 0.86), (w - 0.01, 0.22, 0.09)))), ("copper", lambda bm: S.bx(bm, (0, 0, 0.925), (w - 0.01, 0.10, 0.04)))]
    for u in (-w / 3, 0.0, w / 3):
        parts.append(("rose", lambda bm, u=u: lathe(bm, [(0.055, 0.12), (0.07, 0.16), (0.035, 0.24), (0.078, 0.40), (0.085, 0.48), (0.045, 0.66), (0.04, 0.72), (0.07, 0.77), (0.06, 0.82)], 14, at=(u, 0, 0))))
    return piece(f"rail-{i}", (i + w / 2, 3.05, 0.0), parts, 0.008)


BASE = [(0.56, 0.0), (0.56, 0.10), (0.50, 0.13), (0.50, 0.20), (0.44, 0.25)]


def lamp(bmk, at, k=1.0):
    """A pale globe in a copper cage, on a bracket: parts for a piece, and a light by it."""
    x, y, z = at
    return [("copper", lambda bm: (S.tube(bm, (0, -0.36, 2.52), (x, y, 2.52), 0.022, 8), S.tube(bm, (x, y, 2.52), (x, y, z + 0.16), 0.012, 6), lathe(bm, [(0.10, 0.12), (0.07, 0.16), (0.02, 0.20)], 14, at=at), lathe(bm, [(0.02, -0.21), (0.07, -0.16), (0.09, -0.12)], 14, at=at), [S.tube(bm, (x + 0.135 * math.cos(a), y + 0.135 * math.sin(a), z - 0.13), (x + 0.135 * math.cos(a), y + 0.135 * math.sin(a), z + 0.13), 0.007, 5) for a in (i * math.pi / 3 for i in range(6))])), ("globe", lambda bm: S.ball(bm, at, 0.112, sub=3))]


def pillar(x):
    """A whole pillar: fluted, banded with copper, a lamp on its front, a dome of jade on top."""
    H = 4.3
    parts = [("marble", lambda bm: lathe(bm, BASE, 24)), ("marble", lambda bm: lathe(bm, [(0.40, 0.25), (0.385, 1.7), (0.34, H - 0.42)], 32, 0.07))]
    parts += [("copper", lambda bm, z=z, r=r: lathe(bm, [(r, z), (r + 0.03, z + 0.03), (r + 0.03, z + 0.12), (r, z + 0.15)], 28)) for z, r in ((0.26, 0.42), (2.05, 0.385), (H - 0.62, 0.355))]
    parts += [("rose", lambda bm: lathe(bm, [(0.36, H - 0.42), (0.50, H - 0.22), (0.50, H - 0.10)], 24)), ("marble", lambda bm: S.bx(bm, (0, 0, H - 0.02), (1.08, 1.08, 0.16))), ("jade", lambda bm: lathe(bm, [(0.34, H + 0.06), (0.33, H + 0.18), (0.24, H + 0.34), (0.08, H + 0.44)], 24)), ("copper", lambda bm: lathe(bm, [(0.05, H + 0.42), (0.02, H + 0.72), (0.004, H + 0.86)], 10))]
    parts += lamp(None, (0, -0.62, 2.28))
    o = piece(f"pillar-{x}", (x, SL.PY, 0.0), parts, 0.008)
    l = S.lamp_light((x, SL.PY - 0.62, 2.28), "#FFD9B0", 34, f"lamp-{x}", 0.12, False)
    l.parent, l.matrix_parent_inverse = o, o.matrix_world.inverted() if 0 else Matrix.Translation((-x, -SL.PY, 0))
    return o


def broken_pillar(x, f0, top, R):
    """One of the two he goes through: a stump that stays, and drums that go with him."""
    piece(f"stump-{x}", (x, SL.PY, 0.0), [("marble", lambda bm: lathe(bm, BASE, 24)), ("marble", lambda bm: lathe(bm, [(0.42, 0.25), (0.42, top - 0.10), (0.405, top)], 32, 0.07, ragged=0.05 if top > 0.5 else 0.16, seed=x)), ("copper", lambda bm: lathe(bm, [(0.43, 0.26), (0.455, 0.29), (0.455, 0.36), (0.43, 0.39)], 28))], 0.008)
    z, k = top + 0.01, 0
    while z < 4.2:
        h = min(0.56, 4.3 - z)
        parts = [("marble" if k % 2 else "rose", lambda bm, h=h: lathe(bm, [(0.39, -h / 2), (0.40, -h / 2 + 0.03), (0.40, h / 2 - 0.03), (0.39, h / 2)], 32, 0.07))]
        if k in (2, 5):
            parts.append(("copper", lambda bm: lathe(bm, [(0.40, -0.10), (0.43, -0.07), (0.43, 0.05), (0.40, 0.08)], 28)))
        at = Vector((x, SL.PY, z + h / 2))
        o = piece(f"drum-{x}-{k}", at, parts, 0.012)
        hit = z < 1.9  # (the ones at the height of his back are carried off by him; the rest come down where they stood and go over the edge)
        f1 = f0 - 1 if hit else f0 + 1 + 2 * (k - 3)
        v = Vector((R.uniform(0.10, 0.22), R.uniform(0.07, 0.13), R.uniform(0.02, 0.08))) if hit else Vector((R.uniform(0.02, 0.06), R.uniform(0.06, 0.09), 0.0))
        w = Vector([R.uniform(-0.22, 0.22) for _ in range(3)])
        for t in range(0, 61, 2):
            q = at + v * t + Vector((0, 0, -0.5 * G * t * t))
            if q.y < 3.5 and q.z < 0.40:
                q.z = 0.40
            K(o, "location", [(f1 + t, q)])
            K(o, "rotation_euler", [(f1 + t, w * t)])
        o["moves"] = True
        seen(o, (KEEP + 1, f1 + 60))
        z, k = z + h + 0.004, k + 1


def cracks(name, x, y, r, seed, m, n=9, wide=0.020, span=(0, 2 * math.pi), z=0.0055):
    """Cracks run out from a blow, jagged, thinner as they go, with forks."""
    R, bm = random.Random(seed), bmesh.new()

    def run(p, a, l, w):
        steps = max(3, int(l / 0.16))
        P = [Vector(p)]
        for i in range(steps):
            a += R.uniform(-0.5, 0.5)
            P.append(P[-1] + Vector((math.cos(a), math.sin(a))) * l / steps * R.uniform(0.7, 1.3))
        L_ = []
        for i, q in enumerate(P):
            d = (P[min(i + 1, steps)] - P[max(i - 1, 0)]).normalized()
            k = w * (1 - i / steps) ** 0.8 * R.uniform(0.7, 1.3)
            L_.append([bm.verts.new((q.x + s_ * d.y * k, q.y - s_ * d.x * k, z)) for s_ in (-1, 1)])
        for a_, e_ in zip(L_, L_[1:]):
            bm.faces.new((a_[0], a_[1], e_[1], e_[0]))
        if l > 0.5:
            i = R.randint(1, steps - 1)
            run(P[i], a + R.choice((-1, 1)) * R.uniform(0.5, 1.0), l * R.uniform(0.35, 0.55), w * 0.6)
    for i in range(n):
        run((x, y), span[0] + (span[1] - span[0]) * (i + R.uniform(0.2, 0.8)) / n, r * R.uniform(0.6, 1.15), wide)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = W.obj(name, bm, m)
    o.visible_shadow = False
    return o


def shards(name, x, y, r, n, seed, f0, spans):
    """A ring of broken floor round a blow, its pieces standing up out of it."""
    R = random.Random(seed)
    for i in range(n):
        a = 2 * math.pi * (i + R.uniform(-0.3, 0.3)) / n
        k = R.uniform(0.10, 0.20)
        o = piece(f"b-shard-{name}{i}", (x + r * math.cos(a), y + 0.75 * r * math.sin(a), -0.02), [("marble" if i % 2 else "core", lambda bm: S.bx(bm, (0, 0, 0), (k * 1.5, k, 0.07)))], 0.006, (0, 0, 0))
        up = Euler((R.uniform(0.25, 0.6) * math.sin(a), -R.uniform(0.25, 0.6) * math.cos(a), a), "XYZ")
        o.rotation_euler = up
        if f0:
            K(o, "location", [(f0, (*o.location[:2], -0.14)), (f0 + 2, (*o.location[:2], 0.05)), (f0 + 5, (*o.location[:2], 0.0))])
        seen(o, *spans)


# ------------------------------------------------------------------ the hammer
def hammer():
    """Thor's hammer, a real one, whenever it is not in his hand."""
    MATS.update(hsteel=dress.worn("b-hsteel", "#8E97AC", "#F0F4FF", 0.28, metal=0.85, scuff=0.7, dirt="#2A2A38"), hdark=dress.worn("b-hdark", "#3E4458", "#8E97AC", 0.4, metal=0.7, scuff=0.4), hleather=dress.worn("b-hleather", "#6B4422", "#A87A48", 0.6, scuff=0.5))
    o = piece("b-hammer", (0, 0, 0), [
        ("hsteel", lambda bm: (S.bx(bm, (0, 0, 0.095), (0.31, 0.19, 0.19)), [S.bx(bm, (s_ * 0.165, 0, 0.095), (0.03, 0.15, 0.15)) for s_ in (-1, 1)], S.cy(bm, (0, 0, 0.55), 0.027, 0.03, 12))),
        ("hdark", lambda bm: ([S.bx(bm, (s_ * 0.12, 0, 0.095), (0.012, 0.194, 0.194)) for s_ in (-1, 1)], [S.cy(bm, (0, 0, 0.21 + 0.037 * i), 0.0235, 0.008, 12, rot=(0.25, 0, 0)) for i in range(9)])),
        ("hleather", lambda bm: S.cy(bm, (0, 0, 0.36), 0.021, 0.36, 12, 0.019))], 0.012)
    o.rotation_mode = "QUATERNION"

    def put(f, at, q):
        o.location, o.rotation_quaternion = at, q
        o.keyframe_insert("location", frame=f)
        o.keyframe_insert("rotation_quaternion", frame=f)

    yaw = Euler((0, 0, 0.22)).to_quaternion()
    for f in (-1, KEEP):
        put(f, SL.CHEST, yaw)
    put(KEEP + 1, (*SL.PLANT, 0.0), yaw)
    put(b.up, (*SL.PLANT, 0.0), yaw)
    # called: it goes head first, over the broken floor, into his open hand
    A, Z = Vector((*SL.PLANT, 0.40)), Vector(SL.CALL)
    way = lambda t: A.lerp(Z, t) + Vector((0, 0, 1.5 * 4 * t * (1 - t)))
    for f in range(b.up + 1, b.got + 1):
        t = (f - b.up) / (b.got - b.up)
        d = (way(min(1, t + 0.02)) - way(t - 0.02)).normalized().lerp(Vector((0.5, 0, 0.87)), max(0.0, t - 0.7) / 0.3).normalized()  # (where the head points)
        q = (-d).to_track_quat("Z", "Y")
        put(f, way(t) - q @ Vector((0, 0, 0.40)), q)
    for f in range(b.lift - 4, b.set + 1):
        g = Vector(SL.grip(f))
        u = min(1.0, (f - b.lift + 4) / 14)
        q = Euler((0, 0.30 * (1 - u), 0.22)).to_quaternion()
        put(f, g - q @ Vector((0, 0, 0.40)), q)
    put(N + 1, SL.CHEST, yaw)  # (and from here nothing moves it)
    seen(o, (-1, KEEP + 1), (b.land + 9, b.got), (b.lift - 4, N + 2))
    return o


# ------------------------------------------------------------------ lightning
def bolt(name, top, foot, seed, spans, core, halo, thick=0.030, follow=None):
    R, P = random.Random(seed), []
    top, foot = Vector(top), Vector(foot)
    n = max(9, int((top - foot).length / 0.5))
    side = Vector((1, 0, 0))
    for i in range(n + 1):
        t = i / n
        a = 0.55 * math.sin(math.pi * min(1.0, 1.25 * (1 - t))) * (t < 1)
        P.append(top.lerp(foot, t) + Vector((R.uniform(-a, a), R.uniform(-0.3, 0.3) * a, 0)) if 0 < i < n else (top if i == 0 else foot))
    runs = [(p, q, 1.0) for p, q in zip(P, P[1:])]
    for i in range(2, n - 1, 3):
        q0, d = P[i], R.choice((-1, 1))
        for k in range(R.choice((2, 3, 4))):
            q1 = q0 + Vector((d * R.uniform(0.25, 0.7), R.uniform(-0.2, 0.2), -R.uniform(0.3, 0.7)))
            runs.append((q0, q1, 0.55 - 0.12 * k))
            q0 = q1
    out = []
    for nm, m, r, sg in (("core", core, thick, 6), ("glow", halo, thick * 9, 20)):
        bm = bmesh.new()
        for p, q, w in runs:
            S.tube(bm, p, q, r * w, sg)
        o = W.obj(f"b-{name}-{nm}", bm, m, smooth=nm == "glow")
        o.visible_shadow = False
        if follow:
            for a, z in spans:
                K(o, "location", [(f, follow(f)) for f in range(a - 1, z + 1)])
        seen(o, *spans)
        out.append(o)
    return out


def flash(name, at, spans, k):
    """What a bolt lights: strong for a frame, gone in five."""
    l = W.light("POINT", at, (at[0], at[1], 0), "#8FC4FF", 0.0, 0.5, name, False)
    for f in spans:
        K(l.data, "energy", [(f - 1, 0.0), (f, k), (f + 1, k * 0.45), (f + 2, k * 0.8), (f + 5, k * 0.15), (f + 8, 0.0)])
    return l


# ------------------------------------------------------------------ the sky and what hangs in it
def sky():
    wd = bpy.data.worlds.new("sky")
    bpy.context.scene.world = wd
    wd.use_nodes = True
    N_, L, node, F, ramp, mix = dress._n(wd)
    N_.remove(next(n for n in N_ if n.type == "BACKGROUND"))
    d = node("ShaderNodeTexCoord").outputs["Generated"]
    z = node("ShaderNodeSeparateXYZ", ((0, d),)).outputs["Z"]
    nz = lambda k, v=d, dt=7.0: node("ShaderNodeTexNoise", (("Vector", v), ("Scale", k), ("Detail", dt), ("Roughness", 0.58)))
    warp = node("ShaderNodeVectorMath", ((0, d), (1, node("ShaderNodeVectorMath", ((0, nz(1.6).outputs["Color"]), (1, (0.9, 0.9, 0.9))), operation="MULTIPLY").outputs[0])), operation="ADD").outputs[0]
    n1, n2 = nz(1.7, warp).outputs["Fac"], nz(3.1, warp).outputs["Fac"]
    c = mix(ramp(z, -0.5, 0.75), kit.hexc("#0C3B39"), kit.hexc("#071A24"))
    c = mix(ramp(n1, 0.42, 0.66), c, kit.hexc("#1C8C74"))
    c = mix(F("MULTIPLY", ramp(n1, 0.56, 0.74), ramp(n2, 0.40, 0.62)), c, kit.hexc("#8FE8C0"))
    c = mix(F("MULTIPLY", ramp(n2, 0.56, 0.72), 0.55), c, kit.hexc("#7A3F6E"))
    c = mix(F("MULTIPLY", ramp(n2, 0.42, 0.28), 0.75), c, kit.hexc("#04100F"))
    for k, r, many, s in ((52.0, 0.13, 0.62, 2.2), (15.0, 0.055, 0.70, 5.0)):  # (never finer than three pixels: finer stars crawl)
        vo = node("ShaderNodeTexVoronoi", (("Vector", d), ("Scale", k)))
        on = ramp(node("ShaderNodeSeparateColor", ((0, vo.outputs["Color"]),)).outputs[0], many, many + 0.02)
        st = F("MULTIPLY", F("MULTIPLY", ramp(vo.outputs["Distance"], r, r * 0.35), on), s)
        c = node("ShaderNodeVectorMath", ((0, c), (1, node("ShaderNodeVectorMath", ((0, node("ShaderNodeCombineXYZ", ((0, st), (1, st), (2, st))).outputs[0]), (1, (1.0, 0.95, 0.86))), operation="MULTIPLY").outputs[0])), operation="ADD").outputs[0]
    # the storm: the colour goes out of it from above
    storm = node("ShaderNodeValue")
    storm.outputs[0].default_value = 0.0
    dark = mix(ramp(nz(2.4, warp).outputs["Fac"], 0.35, 0.7), kit.hexc("#0A1518"), kit.hexc("#35505A"))
    c = mix(F("MULTIPLY", storm.outputs[0], ramp(z, -0.35, 0.10)), c, dark)
    cam = node("ShaderNodeLightPath").outputs["Is Camera Ray"]
    st = node("ShaderNodeMix", ((0, cam), (2, 1.7), (3, 1.0)), data_type="FLOAT").outputs[0]
    bg = node("ShaderNodeBackground", (("Color", c), ("Strength", st)))
    L.new(bg.outputs[0], next(n for n in N_ if n.type == "OUTPUT_WORLD").inputs["Surface"])
    K(storm.outputs[0], "default_value", [(b.up + 2, 0.0), (b.sky + 4, 1.0), (b.duel, 1.0), (b.suns, 0.0)])


def planet():
    m, p, (N_, L, node, F, ramp, mix) = dress.new("planet")
    q = node("ShaderNodeSeparateXYZ", ((0, node("ShaderNodeTexCoord").outputs["Generated"]),))
    w = node("ShaderNodeTexNoise", (("Vector", node("ShaderNodeTexCoord").outputs["Generated"]), ("Scale", 3.0), ("Detail", 6.0))).outputs["Fac"]
    t = node("ShaderNodeTexNoise", (("Vector", node("ShaderNodeCombineXYZ", (("Z", F("ADD", F("MULTIPLY", q.outputs[2], 6.0), F("MULTIPLY", w, 0.7))),)).outputs[0]), ("Scale", 1.6), ("Detail", 3.0))).outputs["Fac"]
    c = mix(ramp(t, 0.36, 0.62), kit.hexc("#B05E54"), kit.hexc("#F0C9A4"))
    L.new(mix(ramp(w, 0.55, 0.75, 0, 0.5), c, kit.hexc("#7A3A4C")), p.inputs["Base Color"])
    L.new(c, p.inputs["Emission Color"])
    p.inputs["Emission Strength"].default_value = 0.22
    p.inputs["Roughness"].default_value = 0.95
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=96, v_segments=48, radius=1.0)
    o = W.obj("b-planet", bm, m, smooth=True)
    o.location, o.scale, o.rotation_euler = (-330, 1500, 640), (250,) * 3, (0.35, 0.45, 0)
    # the ring: bands of dust round it
    r, rp, (N_, L, node, F, ramp, mix) = dress.new("ring")
    kit.tryset(r, "surface_render_method", "BLENDED")
    d = node("ShaderNodeVectorMath", ((0, node("ShaderNodeTexCoord").outputs["Object"]),), operation="LENGTH").outputs["Value"]
    nn = node("ShaderNodeTexNoise", (("Vector", node("ShaderNodeCombineXYZ", (("X", F("MULTIPLY", d, 7.0)),)).outputs[0]), ("Scale", 1.0), ("Detail", 2.0))).outputs["Fac"]
    rp.inputs["Base Color"].default_value = kit.hexc("#E8C6A8")
    rp.inputs["Emission Color"].default_value, rp.inputs["Emission Strength"].default_value = kit.hexc("#E8C6A8"), 0.25
    L.new(F("MULTIPLY", F("MULTIPLY", ramp(nn, 0.36, 0.6, 0.15, 0.85), ramp(d, 1.32, 1.42)), ramp(d, 2.25, 2.1)), rp.inputs["Alpha"])
    bm = bmesh.new()
    A, E = ([bm.verts.new((k * math.cos(a), k * math.sin(a), 0)) for a in np.linspace(0, 2 * math.pi, 128, endpoint=False)] for k in (1.3, 2.3))
    for i in range(128):
        bm.faces.new((A[i], E[i], E[(i + 1) % 128], A[(i + 1) % 128]))
    g = W.obj("b-ring", bm, r, smooth=True)
    g.location, g.scale, g.rotation_euler = o.location, o.scale, (0.42, 0.40, 0)






def isles(R):
    """Rock islands in the distance, one with a palace on it, and one more bridge between two of them."""
    rock = kit.ph("isle-rock", "cliff_side", "#7E6A6E", 0.8, 9.0, 0.95, 1.1)
    moss = S.plainm("isle-moss", "#3E7A58", 0.95, noise=0.45, bump=0.0, scale=0.5)
    far = dict(rock=rock, moss=moss, bloom=S.plainm("isle-bloom", "#D98E98", 0.9, noise=0.5, bump=0.6, scale=2.5), leaf=S.plainm("isle-leaf", "#5E9A62", 0.9, noise=0.5, bump=0.6, scale=2.5), wall=S.plainm("isle-wall", "#DCC8BE", 0.7, noise=0.25, bump=0.0, scale=0.4), roof=S.plainm("isle-roof", "#5A9C86", 0.55, noise=0.3, bump=0.0, scale=0.5), cop=S.plainm("isle-cop", "#A4644C", 0.5, noise=0.3, bump=0.0, scale=0.6), win=mats.glow("isle-win", "#FFD6A0", 3.0))
    for k in ("rock", "moss", "bloom", "leaf", "wall", "roof", "cop"):
        dress.fade(far[k], "#17685E", 260, 0.8)
    g = S.Groups()

    def isle(x, y, z, r, h, seed):
        """Flat on top, a ragged root of rock below."""
        bm, seg, rows = g["rock"], 46, 18
        V = []
        for j in range(rows + 1):
            t = j / rows
            row = []
            for i in range(seg):
                a = 2 * math.pi * i / seg
                q = Vector((math.cos(a) * 1.5, math.sin(a) * 1.5, t * 2.2 + seed))
                k = r * (1 - t) ** 0.62 * (1 + 0.38 * noise.noise(q) + 0.20 * noise.noise(q * 2.7) + 0.08 * noise.noise(q * 6)) + 0.02 * r
                row.append(bm.verts.new((x + k * math.cos(a), y + k * math.sin(a), z - h * t * (1 + 0.25 * noise.noise(q * 1.7)))))
            V.append(row)
        for p, q in zip(V, V[1:]):
            for i in range(seg):
                bm.faces.new((p[i], q[i], q[(i + 1) % seg], p[(i + 1) % seg]))
        T, c0 = [], Vector((x, y, z))
        hump = lambda q, u: Vector((0, 0, r * (0.02 + (0.10 * (1 - u) + 0.05) * abs(noise.noise(q * (3.2 / r) + Vector((seed, 0, 0)))))))
        for u in (1.01, 0.9, 0.75, 0.58, 0.4, 0.2):
            T.append([g["moss"].verts.new(c0 + (v.co - c0) * u + hump(v.co * u, u) * (u < 1)) for v in V[0]])
        for p, q in zip(T, T[1:]):
            for i in range(seg):
                g["moss"].faces.new((p[i], p[(i + 1) % seg], q[(i + 1) % seg], q[i]))
        g["moss"].faces.new(T[-1])
        q_ = random.Random(seed)
        for _ in range(int(10 + r * 1.2)):
            t_, d = q_.uniform(0, 6.28), r * q_.uniform(0.25, 0.86)
            k, X, Y = q_.uniform(0.5, 1.0) * min(1.7, 0.5 + r * 0.06), x + d * math.cos(t_), y + d * math.sin(t_)
            S.cy(g["cop"], (X, Y, z + 0.8 * k), 0.09 * k, 1.8 * k, 6)
            for _ in range(5):
                S.ball(g["bloom" if q_.random() < 0.6 else "leaf"], (X + q_.uniform(-0.7, 0.7) * k, Y + q_.uniform(-0.7, 0.7) * k, z + q_.uniform(1.5, 2.5) * k), q_.uniform(0.45, 0.8) * k, sub=2, sq=(1, 1, 0.75))

    def tower(x, y, z, r, h, dome=True):
        lathe(g["wall"], [(r * 1.15, z), (r, z + h * 0.08), (r * 0.9, z + h), (r * 1.15, z + h * 1.02), (r * 1.15, z + h * 1.06)], 16, at=(x, y, 0))
        if dome:
            lathe(g["roof"], [(r * 1.05, z + h * 1.06), (r * 1.12, z + h * 1.06 + r * 0.5), (r * 0.7, z + h * 1.06 + r * 1.3), (r * 0.12, z + h * 1.06 + r * 1.9), (0.02, z + h * 1.06 + r * 3.0)], 16, at=(x, y, 0))
        for f in range(int(h / (r * 1.6))):
            for a in (-2.2, -1.57, -0.9):
                S.bx(g["win"], (x + r * 0.98 * math.cos(a), y + r * 0.98 * math.sin(a), z + h * 0.15 + f * r * 1.6), (r * 0.2, r * 0.2, r * 0.5))

    def palace(x, y, z, k, seed):
        q = random.Random(seed)
        tower(x, y, z, 2.6 * k, 17 * k)
        for i in range(9):
            a = q.uniform(0, 6.28)
            d = q.uniform(4, 9) * k
            tower(x + d * math.cos(a), y + d * 0.6 * math.sin(a), z, q.uniform(0.9, 1.9) * k, q.uniform(5, 12) * k)
        S.bx(g["wall"], (x, y - 5 * k, z + 1.6 * k), (17 * k, 2 * k, 3.2 * k))
        for i in range(7):
            S.bx(g["win"], (x + (i - 3) * 2.2 * k, y - 6.02 * k, z + 1.5 * k), (0.8 * k, 0.1, 1.5 * k))
    for i, (x, y, z, r, h, p) in enumerate(((-34, 96, 2, 19, 30, 1.0), (52, 150, 22, 24, 44, 1.3), (16, 230, 48, 20, 40, 0.0), (-90, 190, 34, 30, 60, 1.5), (30, 62, -22, 11, 20, 0.0), (-12, 48, -20, 8, 15, 0.0), (9, 40, -12, 4.5, 9, 0.0), (-24, 34, -9, 3.6, 7, 0.0), (120, 170, -10, 26, 50, 1.2), (4, 84, -34, 15, 26, 0.7), (-64, 60, 6, 9, 18, 0.0), (-52, 30, 14, 5, 10, 0.0))):
        isle(x, y, z, r, h, 10 * i + 3)
        if p:
            palace(x, y, z, p, i)
    # the far end of our own bridge: a gate with two towers, on its island
    isle(-46, 2, -1.0, 13, 26, 77)
    for y in (-3.6, 5.0):
        tower(-35.5, y, -0.6, 1.5, 13)
    S.bx(g["wall"], (-35.5, 0.7, 7.6), (2.0, 8.0, 2.2))
    palace(-47, 1.5, -0.8, 0.75, 5)
    out = g.flush("isle", far, bevel=dict(rock=0.0, moss=0.0, bloom=0.0, leaf=0.0, wall=0.0, roof=0.0, cop=0.0, win=0.0))
    for k in ("moss", "bloom", "leaf"):
        out[k].data.shade_smooth()
    out["rock"].data.set_sharp_from_angle(angle=math.radians(38))
    return out


def clouds():
    """The storm Thor calls: dark sheets that slide in over the bridge and off again."""
    m = bpy.data.materials.new("b-storm")
    m.use_nodes = True
    kit.tryset(m, "surface_render_method", "BLENDED")
    N_, L, node, F, ramp, mix = dress._n(m)
    N_.clear()
    uv = node("ShaderNodeUVMap", uv_map="at").outputs[0]
    uw = node("ShaderNodeUVMap", uv_map="puff").outputs[0]
    q = node("ShaderNodeSeparateXYZ", ((0, uv),))
    fb = lambda k: F("SUBTRACT", node("ShaderNodeTexNoise", (("Vector", uw), ("Scale", k), ("Detail", 9.0), ("Roughness", 0.58))).outputs["Fac"], 0.5)
    cy = F("SUBTRACT", q.outputs[1], 0.5)
    dd = F("SUBTRACT", 0.86, F("SQRT", F("ADD", F("POWER", F("MULTIPLY", F("ABSOLUTE", F("SUBTRACT", q.outputs[0], 0.5)), 2.0), 2.0), F("MULTIPLY", F("MULTIPLY", cy, cy), 4.6))))
    al = ramp(F("ADD", dd, F("MULTIPLY", fb(2.0), 1.7)), 0.06, 0.46)
    lit = ramp(F("ADD", q.outputs[1], F("MULTIPLY", fb(3.2), 1.7)), 0.25, 0.95)
    e = node("ShaderNodeEmission", (("Color", mix(lit, kit.hexc("#0B1619"), kit.hexc("#55747C"))),))
    L.new(node("ShaderNodeMixShader", ((0, F("MULTIPLY", al, 0.96)), (1, node("ShaderNodeBsdfTransparent").outputs[0]), (2, e.outputs[0]))).outputs[0], node("ShaderNodeOutputMaterial").inputs[0])
    for i, (x, y, z, k, turn) in enumerate(((-16, 60, 30, 9, 0), (14, 52, 27, 8.5, 0), (38, 60, 33, 9, 0), (-40, 58, 28, 9, 0.5), (2, 38, 20, 5.0, 0), (24, 34, 19, 5.0, 0), (-46, 24, 24, 8, 0.9), (-26, 30, 17, 5.0, 0.7))):
        bm = bmesh.new()
        l1, l2 = bm.loops.layers.uv.new("at"), bm.loops.layers.uv.new("puff")
        Q = [(-3.2, -1.5, 0, 0), (3.2, -1.5, 1, 0), (3.2, 1.9, 1, 1), (-3.2, 1.9, 0, 1)]
        f = bm.faces.new([bm.verts.new((a * k, 0, c * k)) for a, c, _, _ in Q])
        for lp, (_, _, u, v) in zip(f.loops, Q):
            lp[l1].uv, lp[l2].uv = (u, v), (u * 1.9 + 3.7 * i, v + 1.3 * i)
        o = W.obj(f"b-storm{i}", bm, m)
        o.visible_shadow, o.rotation_euler = False, (0, 0, turn)
        s_ = -1 if x < 6 else 1
        o.location = (x, y, z)
        K(o, "location", [(b.up, x + s_ * 95), (b.sky + 6, x + s_ * 4), (b.duel, x - s_ * 5), (b.suns, x + s_ * 110)], 0)
        seen(o, (b.up, b.suns + 2))


def suns(R):
    """A million of them, going off behind him: each a small hot disc and its glow, up in a moment, slowly out."""
    glow, _ = light_mat("b-sun-glow", "#FFA83A", "disc", 1.25)
    core = mats.glow("b-sun-core", "#FFE2A0", 5.0)
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    f = bm.faces.new([bm.verts.new((x, 0, z)) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    for lp, q in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        lp[uv].uv = q
    g0 = W.obj("b-sun0", bm, glow)
    bm = bmesh.new()
    S.ball(bm, (0, 0.02, 0), 0.13, sub=3)
    c0 = W.obj("b-sunc0", bm, core, smooth=True)
    n = 230
    for i in range(n):
        a, d = R.uniform(-1.0, 1.0), R.uniform(70, 330)
        e = R.uniform(-0.12, 0.62)
        at = Vector((7 + d * math.sin(a), d * math.cos(a), d * math.tan(e)))
        t = b.million + 2 + (b.bridge - b.million - 4) * (i / n) ** 0.75 + R.uniform(-1, 1)
        k = d * R.uniform(0.016, 0.055) * (1.7 if i % 23 == 0 else 1.0)
        out = R.uniform(b.moves - 6, b.worthy - 6)
        for src in (g0, c0):
            o = src if i == 0 else src.copy()
            if i:
                o.animation_data_clear()  # (a copy shares its keys with what it was copied from)
                bpy.context.scene.collection.objects.link(o)
            o.location, o.visible_shadow = at, False
            o.rotation_euler = (0, 0, -a)
            K(o, "scale", [(t, (0.001,) * 3), (t + 2, (k * 1.5,) * 3), (t + 6, (k,) * 3), (out, (k * 0.85,) * 3), (out + 16, (0.001,) * 3)])
            seen(o, (math.floor(t), int(out + 17)))


# ------------------------------------------------------------------ all of it
def bridge():
    sc = bpy.context.scene
    kit.S["sc"], kit.S["ph"], kit.PH = sc, True, W.DISK
    R = random.Random(11)
    MATS.update(marble=marble("marble", "#D9C8BA", "#B28E7E", "#6E4240"), rose=marble("rose", "#C4978A", "#8F5F5A", "#4E2A2E", tone=0.3), copper=copper("copper"), jade=jade(), core=S.plainm("core", "#8A6A62", 0.95, noise=0.4, bump=0.4, scale=9), globe=mats.glow("globe", "#FFE6C4", 5.0))
    sky(), planet(), isles(R), clouds(), suns(R)
    # ---- the floor and what is under it
    when = lambda x: max(b.moves - 1, b.hop - 19 - 2.2 * max(0.0, 4.0 - x, x - 10.0)) + R.uniform(-2, 2)  # (it goes from both ends toward him)
    for i in range(-12, 22):
        gone = i >= 16
        for j in range(4):
            w = 0.6 if i == 15 else 1.0
            o = slab(i, j, w)
            if (i, j) in STAY:
                continue
            f0 = b.half - 7 + 0.6 * (i - 16) + R.uniform(0, 3) if gone else b.hop - 2 + 3 * j if (i, j) in ((9, 0), (9, 1)) else when(i + 0.5)
            fall(o, int(f0), R)
        if not 4 <= i <= 9:
            for o in (rib(i, 0.6 if i == 15 else 1.0), rail(i, 0.6 if i == 15 else 1.0)):
                fall(o, int(b.half - 5 + 0.6 * (i - 16) + R.uniform(0, 4)) if gone else int(when(i + 0.5) + 3), R)
        else:
            rib(i)
            if i in (4, 5, 6, 7):
                r = rail(i)
                if i in (6, 7):  # (the one behind the first pillar goes with its drums)
                    fall(r, b.p1 + 6 + 3 * (i - 6), R, (0.05, 0.10, 0.03), 0.12)
            else:
                fall(rail(i), b.p2 + 6 + 3 * (i - 8), R, (0.06, 0.10, 0.03), 0.12)
    for i in list(range(-33, -12, 3)) + [22, 25, 28]:  # (far: three metres at a time)
        parts = []
        for k in range(3):
            for j in range(4):
                parts.append(("marble" if (i + k + j) % 2 else "rose", lambda bm, k=k, j=j: S.bx(bm, (k - 1, (ROWS[j] + ROWS[j + 1]) / 2, -0.11), (0.988, ROWS[j + 1] - ROWS[j] - 0.012, 0.22))))
        parts.append(("copper", lambda bm: S.bx(bm, (0, -1.8, -0.05), (2.99, 0.06, 0.12))))
        parts.append(("marble", lambda bm: (S.bx(bm, (0, 3.05, 0.86), (2.99, 0.22, 0.10)), S.bx(bm, (0, -1.56, -1.2), (2.99, 0.34, 1.9)), S.bx(bm, (0, 2.96, -1.2), (2.99, 0.34, 1.9)))))
        parts += [("rose", lambda bm, u=u: lathe(bm, [(0.05, 0.0), (0.085, 0.45), (0.05, 0.82)], 8, at=(u, 3.05, 0))) for u in np.linspace(-1.3, 1.3, 9)]
        o = piece(f"far-{i}", (i + 1.5, 0, 0), parts, 0.0)
        fall(o, int(b.half - 4 + 0.6 * (i - 16)) if i > 0 else b.moves - 3, R)
    # the pier it all hangs on: this one holds
    piece("pier", (7.0, 0.70, 0.0), [
        ("marble", lambda bm: lathe(bm, [(2.0, -1.5), (2.12, -1.1), (2.12, -0.78), (2.0, -0.6)], 8)), ("rose", lambda bm: lathe(bm, [(1.5, -5.2), (1.62, -4.4), (1.95, -1.5)], 8)),
        ("copper", lambda bm: (lathe(bm, [(2.13, -1.02), (2.18, -0.98), (2.18, -0.86), (2.13, -0.82)], 8), lathe(bm, [(1.66, -5.6), (1.74, -5.5), (1.74, -5.2), (1.6, -5.1)], 8))),
        ("marble", lambda bm: lathe(bm, [(2.3, -40), (1.7, -16), (1.5, -5.4)], 8)), ("copper", lambda bm: [lathe(bm, [(1.66 + k * 0.012, -9 - k), (1.80 + k * 0.012, -8.9 - k), (1.80 + k * 0.012, -8.5 - k), (1.62, -8.4 - k)], 8) for k in (0, 6, 13)])], 0.03)
    for x in (-10.8, -7.2, -3.6 + 1.8 * 0, 1.8 * 0 - 0.0 + 1.8, 12.6, 16.2, 19.8):
        o = pillar(x)
        fall(o, int(b.half - 6 + 0.6 * (x - 16)) if x > 16 else int(when(x) + 2), R, (0, 0.02, 0), 0.03)
    broken_pillar(SL.PILLARS[0], b.p1, 0.42, R)
    broken_pillar(SL.PILLARS[1], b.p2, SL.STUMP[2], R)
    # ---- what blows leave on it
    dark = S.plainm("b-crack", "#2A1618", 0.95, noise=0.0, bump=0.0)
    seen(cracks("b-crack-land", SL.LANDX - 0.15, -0.05, 1.25, 3, dark, 9), (b.land, b.moves + 40))
    shards("land", SL.LANDX - 0.15, -0.05, 0.52, 9, 4, b.land, [(b.land, b.moves + 30)])
    seen(cracks("b-crack-hit", -0.05, 0.05, 2.6, 5, dark, 8, 0.028, (math.pi * 0.72, math.pi * 1.28)), (b.hit, b.moves + 40))  # (the blow goes past him, and the floor behind him opens)
    seen(cracks("b-crack-foot", 0.0, 0.0, 0.8, 6, dark, 7), (b.hit, b.moves + 40))
    # the furrow he ploughs on his back
    for k in range(12):
        t = k / 11
        f0 = int(b.down + 1 + (b.edge - b.down - 3) * t)
        x, y = 12.1 + 3.2 * t, 1.05 - 0.55 * t
        q = piece(f"b-fur{k}", (x, y, 0.0), [("core", lambda bm: S.bx(bm, (0, 0, 0.0), (0.44, 0.50 + 0.12 * math.sin(k * 2.1), 0.014)))], 0.0, (0, 0, -0.13))
        seen(q, (f0, b.moves + 20))
        for s_ in (-1, 1) if x < 13.7 else ():
            a = R.uniform(0.35, 0.75)
            e = piece(f"b-lip{k}{s_}", (x, y + s_ * 0.36, 0.03), [("marble" if (k + s_) % 3 else "rose", lambda bm: S.bx(bm, (0, 0, 0), (R.uniform(0.28, 0.42), 0.26, 0.09)))], 0.008, (s_ * a, R.uniform(-0.2, 0.2), R.uniform(-0.3, 0.3)))
            seen(e, (f0 + (6 if s_ < 0 else 0), b.moves + 20))  # (the near side breaks up once his head has gone by: before that it lay over his face)
        if k % 2 == 0:  # slabs thrown up behind him, away from us, never across him
            f0, y = f0 + 6, y + 0.25
            o = piece(f"b-up{k}", (x, y, 0.05), [("marble", lambda bm: S.bx(bm, (0, 0, 0), (0.42, 0.34, 0.12)))], 0.01)
            v, w = Vector((R.uniform(0.02, 0.07), R.uniform(0.03, 0.08) * abs(R.choice((-0.6, 1))), R.uniform(0.09, 0.16))), Vector([R.uniform(-0.25, 0.25) for _ in range(3)])
            for t_ in range(0, 46, 2):
                p = Vector((x, y, 0.05)) + v * t_ + Vector((0, 0, -0.5 * G * t_ * t_))
                K(o, "location", [(f0 + t_, p)]), K(o, "rotation_euler", [(f0 + t_, w * t_)])
            seen(o, (f0, f0 + 44))
    # where he lies: the floor starred under him, and light coming up through it when he pushes
    HB = SL.CHEST[0]
    gm, gl = hot("b-hot", "#2A1618", "#FF8A1E")
    puls = [(-1, 1.6), (14, 2.6), (20, 1.2), (28, 3.0), (b.chest, 2.4), (KEEP, 0.4), (KEEP + 1, 0.0), (b.push - 1, 0.0), (b.push + 3, 2.4), (b.million - 4, 1.8), (b.million + 3, 7.0), (b.moves, 6.0), (b.hop, 4.0), (b.worthy, 0.8), (b.worthy + 16, 0.8), (b.worthy + 19, 3.0), (b.sit, 1.4), (b.end, 0.5), (N - 26, 0.5), (N - 22, 2.2), (N + 1, 1.6)]
    K(gl, "default_value", puls)
    for nm, x, y, r, sd, f0, n in (("a", 6.95, 0.05, 1.3, 21, b.flat, 8), ("b", HB, 0.05, 1.7, 22, b.set, 11)):
        seen(cracks(f"b-crack-{nm}", x, y, r, sd, dark, n, 0.026), (-1, KEEP + 1), (f0, N + 2))
        seen(cracks(f"b-crackhot-{nm}", x, y, r, sd, gm, n, 0.010, z=0.0075), (-1, KEEP + 1), (f0, N + 2))
    shards("lie", 6.7, 0.02, 1.12, 13, 23, 0, [(-1, KEEP + 1), (b.set, N + 2)])
    # shafts of it, up out of the cracks
    sh, sv = light_mat("b-shaft", "#FFB648", "sheet", 0.0)
    K(sv, "default_value", [(f, 0.0 if f <= b.million - 4 or f >= b.worthy else 0.06 * v) for f, v in puls])
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    for i in range(17):
        a, r = R.uniform(0, 2 * math.pi), R.uniform(0.5, 1.6)
        x, y, w, h, le = 6.7 + 1.5 * math.cos(a) * r, 0.85 + 0.5 * abs(math.sin(a)) * r, R.uniform(0.08, 0.26), R.uniform(0.9, 2.6), 0.30 * math.cos(a)
        f = bm.faces.new([bm.verts.new(p) for p in ((x - w, y, 0), (x + w, y, 0), (x + 1.5 * w + le * h, y + 0.1, h), (x - 1.5 * w + le * h, y + 0.1, h))])
        for lp, q in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
            lp[uv].uv = q
    o = W.obj("b-shafts", bm, sh)
    o.visible_shadow = False
    # what is left of it all, hanging in space round the pier at the end
    for i in range(22):
        a = R.uniform(-1.1, 1.1)
        d = R.uniform(7, 30)
        at = Vector((7 + d * math.sin(a), 3.6 + d * math.cos(a), R.uniform(-0.55, 0.02) * d - 1.0))
        k = R.uniform(0.35, 1.2)
        o = piece(f"b-left{i}", at, [(("marble", "rose", "core")[i % 3], lambda bm: S.bx(bm, (0, 0, 0), (k, k * 0.8, 0.22)))] if i % 4 else [("marble", lambda bm: lathe(bm, [(0.40, -0.4), (0.40, 0.4)], 24, 0.07))], 0.012, (R.uniform(0, 6), R.uniform(0, 6), R.uniform(0, 6)))
        r0, w = Vector(o.rotation_euler), Vector([R.uniform(-0.006, 0.006) for _ in range(3)])
        K(o, "rotation_euler", [(0, r0), (KEEP, r0 + w * KEEP), (b.hop, r0 - w * (N - b.hop)), (N, r0)])
        seen(o, (-1, KEEP + 1), (b.hop + 6, N + 2))
    hammer()
    # ---- his lightning
    core, halo = mats.glow("b-bolt", "#8FC6FF", 3.4), dress.bolt_glow()
    for i, (f, x) in enumerate(zip(b.bolts, (2.9, 2.45, 1.95, 1.35, 0.25))):
        y = (1.5, 0.7, 1.2, 0.6, 0.05)[i]
        foot = (x, y, 0.0 if i < 4 else 1.86)  # (the last one is his)
        for k in range(2):
            bolt(f"bolt{i}{k}", (x + (1 - 2 * k) * 0.9, y + 2.5, 16), foot, 40 + 7 * i + k, [(f + 3 * k, f + 3 * k + 3 + k)], core, halo, 0.012 + 0.001 * i)
        flash(f"flash{i}", (x, y - 0.4, 1.2), [f], 190 + 30 * i)
        if i < 4:
            seen(cracks(f"b-burn{i}", x, y, 0.7, 60 + i, dark, 8), (f, b.moves + 40))
    hx, hz = 14.5 + 0.30, 2.42
    for k, (a, z) in enumerate(((b.sky + 1, b.sky + 4), (b.sky + 4, b.sky + 6))):
        bolt(f"call{k}", (hx - 1.5 + 2 * k, 2.5, 19), (hx, 0.3, hz), 80 + k, [(a, z + (k > 0) * 2)], core, halo, 0.015)
    flash("flash-call", (hx, -0.2, hz + 0.3), [b.sky + 1, b.sky + 4], 260)
    hand = lambda f: Vector((SL.sen(f)[0], 0, 0))
    for i, f in enumerate(b.palm):
        for k in range(2):
            bolt(f"palm{i}{k}", (0.9 - 1.6 * i, 1.0, 15), (0.38, -0.06, 1.87), 90 + 3 * i + k, [(f + 3 * k, f + 3 * k + 3 + k)], core, halo, 0.012, follow=hand)
        flash(f"flash-palm{i}", (SL.sen(f)[0] + 0.5, -0.5, 2.3), [f], 150)
    # ---- the light: a low warm sun from the left, long shadows, the sky's green in them, and a cool edge from behind
    sun = W.light("SUN", (0, 0, 0), (0.62, 0.62, -0.52), "#FFD8B0", 4.0, math.radians(1.0), "key-sun", True)
    sun.data.specular_factor = 0.4
    K(sun.data, "energy", [(b.up + 2, 4.0), (b.sky + 4, 0.9), (b.duel, 0.9), (b.lift, 3.0), (b.suns, 4.0), (b.million, 3.6), (b.bridge, 2.2), (b.worthy, 4.0)])
    back = W.light("SUN", (0, 0, 0), (-0.45, -0.75, -0.42), "#A8F0DC", 1.7, math.radians(5), "back", False)
    back.data.specular_factor = 0.0
    g = W.light("SUN", (0, 0, 0), (0.05, -0.8, -0.30), "#FFB348", 0.0, math.radians(8), "gold-back", False)
    g.data.specular_factor = 0.3
    K(g.data, "energy", [(b.million, 0.0), (b.million + 8, 1.4), (b.bridge, 3.6), (b.moves + 10, 3.0), (b.worthy, 0.0)])
    l = W.light("POINT", (HB - 0.1, -0.45, 0.10), (HB, 0, 0), "#FFB648", 0.0, 0.25, "gold-floor", False)
    l.data.specular_factor = 0.2
    K(l.data, "energy", [(f, 3.0 * v) for f, v in puls])
    h = W.light("POINT", (0, 0, 0), (HB, 0, 0), "#EAF2FF", 0.0, 0.3, "on-hammer", False)  # (iron against a dark sky: it gets its own light while he carries it)
    for f in range(b.lift - 4, b.off + 1, 2):
        gx, gy, gz = SL.grip(f)
        K(h, "location", [(f, (gx - 0.5, gy - 1.1, gz + 0.1))])
    K(h.data, "energy", [(b.lift - 8, 0.0), (b.lift, 90.0), (b.set, 90.0), (b.off + 4, 0.0)])
    straight()
    return dict(cam=((0, -6, 1.5), (0, 0, 1.1), 24), stand=(0, 0, 0), focus=(0, 0, 1.2), rim=dict(light="back", k=0.6, width=0.005), own="#20383A", keys=(("#FFE0BC", 22, -1), ("#6FD0BC", 11, 1.3, 0.4)), dim=(("#CFE0FF", 15, -1), ("#5C8CA0", 9, 1.3, 0.4)), mote="#D8FFEE")


S.SETS["bridge"] = bridge
