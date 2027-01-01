# The places of the Spider-Man vs Doctor Doom Short, registered for blender/spider/cut.py (dshots.SETMOD). Axes as everywhere: x right, y away, z up; people near (0, 0).
#   snow, day: a street in Queens under new snow: brick row houses, lamp posts, a snowman, the elevated line and the town behind (night / a low morning sun)
#   shop:      a television shop's window on the same night: every set in it comes on with the same man
#   home:      Peter's living room: one lamp, a green couch would be Doom's colour, so it is mustard; the television in its corner
#   lair:      Doom's hideout in an old factory: a furnace, a crane, his machines, a tube with the wrong man in it, a floor that opens
#   roofs:     the factory's roofs under snow, its chimney, the town far off
# Snow, amber lamps, blue night. Red is Spider-Man's and green is Doom's: neither is painted on a set.
# A look still: blender -b --factory-startup -P blender/doomspidey/dlook.py -- <set> <out.png> [scale] [samples] [view]
import importlib
import json
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector, noise

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE] + [os.path.join(HERE, "..", d) for d in ("ironman", "spider", "doom", "looktest", "lib")]
import dress
import iset
import kit
import mats
import sets as S
import world as W
from dbeats import B, C, N, b
from film import keys
from sets import at, ball, bx, cy, tube

HDR = W.DISK + "/dl_hdri/kloofendal_48d_partly_cloudy_puresky_4k.hdr"
SANS, SERIF = "C:/Windows/Fonts/arialbd.ttf", "C:/Windows/Fonts/georgiab.ttf"
P = S.plainm


class As(dict):
    """Somebody else's piece built out of our materials: As(g, brick="brick2")["brick"] is g["brick2"]."""

    def __init__(s, g, **k):
        s.g, s.k = g, k

    def __missing__(s, q):
        return s.g[s.k.get(q, q)]


def begin():
    sc = bpy.context.scene
    kit.S["sc"], kit.S["ph"], kit.PH = sc, True, W.DISK


def key_(sock, pts, ease=False):
    keys(sock, "default_value", pts, ease=ease)


def step_(idb, path, pts, index=-1):
    """Keys that jump: [(frame, value)], each held until the next."""
    for f, v in pts:
        setattr(idb, path, v) if index < 0 else getattr(idb, path).__setitem__(index, v)
        idb.keyframe_insert(path, index=index, frame=f)
    for fc in kit.fcurves(idb.animation_data.action):
        for k in fc.keyframe_points:
            k.interpolation = "CONSTANT"


# ------------------------------------------------------------------ snow
SNOW, SHADE = "#EEF3FF", "#A9BBE6"


def snowy(m, k=1.0, lo=0.55, hi=0.85, col=SNOW):
    """Snow lying on whatever of this material faces up, broken at its edge."""
    Nn, L, node, F, ramp, mix = dress._n(m)
    p = next((n for n in Nn if n.type == "BSDF_PRINCIPLED"), None)
    if p is None:
        return m
    z = node("ShaderNodeSeparateXYZ", ((0, node("ShaderNodeNewGeometry").outputs["True Normal"]),)).outputs[2]
    nz = node("ShaderNodeTexNoise", (("Vector", node("ShaderNodeTexCoord").outputs["Object"]), ("Scale", 3.0), ("Detail", 5.0))).outputs["Fac"]
    f = F("MULTIPLY", F("MULTIPLY", ramp(z, lo, hi), ramp(nz, 0.30, 0.42)), k)
    q = p.inputs["Base Color"]
    c = q.links[0].from_socket if q.links else tuple(q.default_value)
    L.new(mix(f, c, kit.hexc(col)), q)
    r = p.inputs["Roughness"]
    v = r.links[0].from_socket if r.links else r.default_value
    L.new(F("ADD", F("MULTIPLY", v, F("SUBTRACT", 1.0, f)), F("MULTIPLY", f, 0.8)), r)
    if not p.inputs["Metallic"].links and p.inputs["Metallic"].default_value:
        L.new(F("MULTIPLY", F("SUBTRACT", 1.0, f), p.inputs["Metallic"].default_value), p.inputs["Metallic"])
    return m


def snow_mat(name="snow", lit=SNOW, shade=SHADE, fine=1.0):
    """New snow: white where it is high, blue where it is low, small lumps, a grain that catches a lamp. Nothing finer than a finger: it would crawl."""
    m, p, (Nn, L, node, F, ramp, mix) = dress.new(name)
    pos = node("ShaderNodeTexCoord").outputs["Object"]
    n1 = node("ShaderNodeTexNoise", (("Vector", pos), ("Scale", 1.7), ("Detail", 5.0))).outputs["Fac"]
    n2 = node("ShaderNodeTexNoise", (("Vector", pos), ("Scale", 11.0), ("Detail", 4.0))).outputs["Fac"]
    ao = node("ShaderNodeAmbientOcclusion", (("Distance", 0.5),)).outputs["AO"]
    L.new(mix(ramp(ao, 0.35, 0.95), kit.hexc(shade), mix(ramp(n1, 0.3, 0.7, 0.0, 0.35), kit.hexc(lit), kit.hexc(shade))), p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = 0.62
    p.inputs["Subsurface Weight"].default_value = 0.0
    p.inputs["Sheen Weight"].default_value = 0.25
    L.new(node("ShaderNodeBump", (("Strength", 0.5 * fine), ("Distance", 0.05), ("Height", F("ADD", n1, F("MULTIPLY", n2, 0.35))))).outputs[0], p.inputs["Normal"])
    return m


def pillow(bm, p, size, seed=0.0, M=None, n=(14, 7), rot=0.0, edge=0.16):
    """Snow lying on something: a rounded cushion w x d, h high in the middle, uneven, hanging a little over its edge. p: the middle of its underside."""
    w, d, h = size
    nx, ny = max(4, int(n[0])), max(3, int(n[1]))
    T = Matrix.Translation(p) @ Matrix.Rotation(rot, 4, "Z")
    T = M @ T if M is not None else T
    V = []
    for j in range(ny + 1):
        row = []
        for i in range(nx + 1):
            u, v = 2 * i / nx - 1, 2 * j / ny - 1
            ru, rv = min(1.0, (1 - abs(u)) * w / 2 / edge), min(1.0, (1 - abs(v)) * d / 2 / edge)
            r = math.sqrt(max(0.0, 1 - (1 - ru) ** 2)) * math.sqrt(max(0.0, 1 - (1 - rv) ** 2))
            q = Vector((u * w / 2, v * d / 2, 0))
            k = noise.noise(Vector((q.x * 1.9 + seed * 7.3, q.y * 1.9 + seed, seed * 3.1)))
            row.append(bm.verts.new(T @ (q + Vector((0, 0, -0.012 + h * r * (0.86 + 0.34 * k))))))
        V.append(row)
    for a, c in zip(V, V[1:]):
        for i in range(nx):
            bm.faces.new((a[i], a[i + 1], c[i + 1], c[i]))


def lumps(bm, spots, seed=1):
    """Balls and clods of snow, none quite round: (x, y, z, r)."""
    for i, (x, y, z, r) in enumerate(spots):
        q = bmesh.ops.create_icosphere(bm, subdivisions=5 if r > 0.2 else 3, radius=r)
        for v in q["verts"]:
            v.co = Vector((x, y, z)) + v.co * (1 + 0.10 * noise.noise(v.co * (2.2 / r) + Vector((i * 3.7, seed, 0))))


def sheet(name, xs, ys, h, m, smooth=True):
    bm = bmesh.new()
    V = [[bm.verts.new((x, y, h(x, y))) for x in xs] for y in ys]
    for a, c in zip(V, V[1:]):
        for i in range(len(xs) - 1):
            bm.faces.new((a[i], a[i + 1], c[i + 1], c[i]))
    return W.obj(name, bm, m, smooth=smooth)


def group(name, objs, at_=(0, 0, 0)):
    o = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(o)
    o.location = at_
    for q in objs:
        q.parent = o
        if q.type == "MESH":
            q["moves"] = 1
    return o


# ------------------------------------------------------------------ Doom's light: a beam that leaves his hand, lights the place, and burns where it lands
DOOM = ("#F4FFE6", "#3CFF1C", "#16D838")  # heart, body, glow


def aura(name, col, k, power=2.4):
    """Light with no edge: brightest where one looks through its middle, nothing at its rim, added to what is behind. Returns (material, its strength's socket)."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    kit.tryset(m, "surface_render_method", "BLENDED")
    Nn, L, node, F, ramp, mix = dress._n(m)
    Nn.clear()
    f = node("ShaderNodeLayerWeight").outputs["Facing"]
    v = node("ShaderNodeValue")
    v.outputs[0].default_value = k
    e = node("ShaderNodeEmission", (("Color", kit.hexc(col)), ("Strength", F("MULTIPLY", F("POWER", F("SUBTRACT", 1.0, f), power), v.outputs[0]))))
    L.new(node("ShaderNodeAddShader", ((0, e.outputs[0]), (1, node("ShaderNodeBsdfTransparent").outputs[0]))).outputs[0], node("ShaderNodeOutputMaterial").inputs[0])
    return m, v.outputs[0]


def _unit(name, m, seg=20, kind="rod"):
    bm = bmesh.new()
    if kind == "rod":
        bmesh.ops.create_cone(bm, cap_ends=False, segments=seg, radius1=1, radius2=1, depth=1, matrix=Matrix.Translation((0, 0, 0.5)))
    else:
        bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1)
        if kind == "drop":  # (a flame: round at the top, a point at the bottom)
            for v in bm.verts:
                k = 1.0 if v.co.z > 0.35 else max(0.0, (v.co.z + 1) / 1.35) ** 0.75
                v.co.x, v.co.y = v.co.x * k, v.co.y * k
    o = W.obj(name, bm, m, smooth=True)
    o.visible_shadow = False
    o.rotation_mode = "QUATERNION"
    return o


def _helix(name, m, turns=5, wire=0.10, phase=0.0, n=150):
    """A thread wound round a rod of radius 1 and length 1: turned a little every frame it runs along a beam."""
    bm = bmesh.new()
    rings = []
    for i in range(n + 1):
        t = i / n
        a = 2 * math.pi * turns * t + phase
        c_ = Vector((math.cos(a), math.sin(a), t))
        u = Vector((math.cos(a), math.sin(a), 0))
        rings.append([bm.verts.new(c_ + u * (wire * math.cos(q)) + Vector((0, 0, 0.010 * math.sin(q)))) for q in (0, math.pi / 2, math.pi, 1.5 * math.pi)])
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(4):
            bm.faces.new((r0[k], r0[(k + 1) % 4], r1[(k + 1) % 4], r1[k]))
    o = W.obj(name, bm, m, smooth=True)
    o.visible_shadow = False
    o.rotation_mode = "QUATERNION"
    return o


def beam(name, path, a, z, r=0.05, col=DOOM, watts=260, grow=3, fade=2, wob=0.10, lights=True, wind=True, off=0.0, heat=16.0, ends=1.0):
    """A beam from frame a to z. path(f) -> (from, to). A hot heart, a body with threads of light wound round it and bright slugs running down it, a wide glow with no edge; a lamp
    where it leaves the hand and one where it lands, so that both people and the place take its colour. It shoots out (grow frames), it breathes, and it goes out from the hand on.
    off: how far behind the beam its wide glow stands (in front of a head it is laid over it: a red mask turns orange). heat: 16 burns to white;
    where two beams meet about 3 keeps each one its colour up to the meeting point. ends: how big the balls of light at its two ends are (a thick beam that comes from far
    away ends on a man near the camera: at 1 the ball in his hand is bigger than he is, and with a big `wob` it is another size on every frame, which is a flicker)."""
    hot = mats.glow("b-hot-" + name, col[0], heat)
    lit = mats.glow("b-lit-" + name, col[1], 3.2)
    body, _ = aura("b-body-" + name, col[1], 2.3, 1.3)
    wide, _ = aura("b-wide-" + name, col[2], 1.0, 5.5)
    halo, _ = aura("b-halo-" + name, col[1], 1.1, 5.0)
    O = [(_unit(f"b-{name}-0", hot), 0.62), (_unit(f"b-{name}-1", body), 2.1), (_unit(f"b-{name}-2", wide), 9.0)]
    H = [(_helix(f"b-{name}-h{i}", lit, turns=t, wire=w, phase=ph), k, v) for i, (t, w, ph, k, v) in enumerate(((4, 0.13, 0.0, 1.45, 1.15), (6, 0.09, 2.1, 1.85, -0.8)))] if wind else []
    E = [(_unit(f"b-{name}-3", body, kind="ball"), 1.8, 0), (_unit(f"b-{name}-4", halo, kind="ball"), 4.4, 0), (_unit(f"b-{name}-5", body, kind="ball"), 3.4, 1), (_unit(f"b-{name}-6", halo, kind="ball"), 7.0, 1), (_unit(f"b-{name}-7", hot, kind="ball"), 1.35, 1)]
    G = [_unit(f"b-{name}-s{i}", hot, kind="ball") for i in range(3)] if wind else []
    Ls = [W.light("POINT", (0, 0, 0), (0, 0, -1), col[1], 0.0, 0.10, f"b-{name}-L{i}", False) for i in (0, 1)] if lights else []
    for f in range(a - 1, z + fade + 2):
        p, q = (Vector(v) for v in path(min(max(f, a), z)))
        d = (q - p)
        ln = max(1e-4, d.length)
        go = min(1.0, max(0.0, (f - a + 1) / grow))           # its head runs from the hand to where it lands
        gone = min(1.0, max(0.0, (f - z) / fade))             # its tail runs after it
        s, t = gone, go
        rot = d.to_track_quat("Z", "Y")
        on = f >= a and s < t
        for i, (o, k) in enumerate(O):
            rr = r * k * (1 + wob * math.sin(f * 2.3 + i * 2) + 0.6 * wob * math.sin(f * 5.1 + i)) * (1 - 0.7 * gone)
            o.location, o.rotation_quaternion, o.scale = p + d * s + Vector((0, off if i == 2 else 0, 0)), rot, (rr, rr, ln * (t - s)) if on else (0, 0, 0)
            for pth in ("location", "rotation_quaternion", "scale"):
                o.keyframe_insert(pth, frame=f)
        for o, k, v in H:
            rr = r * k * (1 + 1.4 * wob * math.sin(f * 1.7 + k)) * (1 - 0.7 * gone)
            o.location, o.rotation_quaternion, o.scale = p + d * s, rot @ Quaternion((0, 0, 1), -f * v), (rr, rr, ln * (t - s)) if on else (0, 0, 0)
            for pth in ("location", "rotation_quaternion", "scale"):
                o.keyframe_insert(pth, frame=f)
        for i, o in enumerate(G):
            u = ((f * 0.29 / max(0.5, ln) + i / 3) % 1.0)
            o.location, o.rotation_quaternion = p + d * u, rot
            o.scale = (r * 1.15, r * 1.15, r * 3.4) if on and 0.06 < u < 0.92 and s < u < t else (0, 0, 0)
            for pth in ("location", "rotation_quaternion", "scale"):
                o.keyframe_insert(pth, frame=f)
        for i, (o, k, end) in enumerate(E):
            live = on and (gone == 0 if end == 0 else go >= 1.0)
            rr = r * k * ends * (1 + 1.6 * wob * math.sin(f * 1.9 + i * 1.7)) if live else 0.0
            o.location, o.scale = q - d.normalized() * r * 0.6 if end else p, (rr * (0.72 if off and i == 3 else 1),) * 3
            o.keyframe_insert("location", frame=f)
            o.keyframe_insert("scale", frame=f)
        for i, l in enumerate(Ls):
            l.location = p + d.normalized() * 0.12 if i == 0 else q - d.normalized() * 0.28
            l.data.energy = watts * (1 + wob * math.sin(f * 2.1 + i)) * (1.0 if i else 0.45) if on and (i == 0 or go >= 1.0) else 0.0
            l.keyframe_insert("location", frame=f)
            l.data.keyframe_insert("energy", frame=f)


def spark_ball(name, at_, a, z, r, col, watts, hot=True):
    """A light that swells and goes: a fingertip, a palm, a place where two beams meet. at_: a place or f -> place; r: a size or f -> size (0 to 1 of it)."""
    pos = at_ if callable(at_) else lambda f: at_
    size = r if callable(r) else lambda f: r
    O = [(_unit(f"b-{name}-0", mats.glow("b-hot-" + name, col[0], 14.0), kind="ball"), 0.30)] if hot else []
    O += [(_unit(f"b-{name}-1", aura("b-body-" + name, col[1], 1.4, 1.4)[0], kind="ball"), 0.8), (_unit(f"b-{name}-2", aura("b-wide-" + name, col[2], 1.5, 5.0)[0], kind="ball"), 2.4)]
    l = W.light("POINT", (0, 0, 0), (0, 0, -1), col[1], 0.0, 0.08, f"b-{name}-L", False)
    for f in range(a - 1, z + 2):
        on = a <= f <= z
        for i, (o, k) in enumerate(O):
            o.location, o.scale = pos(f), (size(f) * k * (1 + 0.08 * math.sin(f * 2.7 + i)) if on else 0.0,) * 3
            o.keyframe_insert("location", frame=f)
            o.keyframe_insert("scale", frame=f)
        l.location, l.data.energy = Vector(pos(f)) + Vector((0, -0.1, 0)), watts * min(1.0, size(f) / max(1e-6, size((a + z) // 2) or 1)) if on else 0.0
        l.keyframe_insert("location", frame=f)
        l.data.keyframe_insert("energy", frame=f)


# ------------------------------------------------------------------ 1: the street
TIMES = dict(
    snow=dict(sky=("#5C6CB8", "#2C3A8A", "#141B52", "#7F8CC8", "#232C60"), sky_k=0.62, light=0.62, sun=(-0.45, 0.62, 0.64), sun_c="#9FB8FF", sun_k=2.1, glow="#AFC2FF", glow_k=0.15, air="#39478E", win=2.6, lamps=1.0, bulbs=7.0, key="#FFC48A", key_w=300, fill="#5F7BFF", fill_w=240, haze="#6C80CC"),
    day=dict(sky=("#FFE0B8", "#9CCBF4", "#3F7FD8", "#FFFFFF", "#C4CCE8"), sky_k=0.95, light=0.62, sun=(-0.74, 0.42, 0.36), sun_c="#FFCF94", sun_k=8.2, glow="#FFE9BC", glow_k=0.5, air="#C4D4F0", win=0.9, lamps=0.0, bulbs=1.4, key="#FFE2BE", key_w=150, fill="#8FB4FF", fill_w=60, haze="#E4ECFA"),
)
RX, WX, HX = 2.7, 4.7, 6.3  # half the road; where the pavement ends; the house fronts


def ground_z(x, y):
    """The street under its snow: two wheel tracks, the bank the plough left at the kerb, a trodden pavement, the yards."""
    ax = abs(x)
    n = noise.noise(Vector((x * 0.7, y * 0.7, 3.1)))
    n2 = noise.noise(Vector((x * 2.3, y * 2.3, 9.0)))
    near = min(1.0, max(0.25, math.hypot(x, y) / 3.0))
    h = 0.035 * n * near + 0.018 * n2 * near
    for t in (-0.78, 0.78):  # (a car went by)
        h -= 0.045 * math.exp(-((x - t) / 0.15) ** 2) * min(1.0, max(0.0, (y - 2.2) / 2.0))
    h += 0.30 * math.exp(-((ax - RX - 0.05) / 0.34) ** 2) * (0.75 + 0.5 * n + 0.25 * n2)
    h += 0.10 * min(1.0, max(0.0, (ax - RX) / 0.3))
    h -= 0.05 * math.exp(-((ax - 3.75) / 0.42) ** 2)
    h += 0.12 * min(1.0, max(0.0, (ax - WX - 0.05) / 0.4)) * (1 + 0.6 * n)
    for fx, fy, c_, s_ in FEET:  # (somebody walked here: a pit as long as a shoe, its edge pushed up)
        dx, dy = x - fx, y - fy
        if abs(dx) < 0.4 and abs(dy) < 0.4:
            q = math.hypot((dx * c_ + dy * s_) / 0.085, (-dx * s_ + dy * c_) / 0.185)
            h += -0.055 * math.exp(-q ** 4) + 0.016 * math.exp(-((q - 1.35) / 0.28) ** 2)
    return h


def _feet():
    """Tracks: one line across the road, one up the pavement, one that comes to where people stand."""
    out = []
    for (x0, y0), (x1, y1), n in (((-3.6, 2.6), (2.6, -1.9), 11), ((1.5, 3.9), (0.55, -2.6), 10), ((-3.75, -3.0), (-3.75, 9.0), 17), ((-0.9, -3.8), (-1.5, 2.2), 8)):
        d = math.hypot(x1 - x0, y1 - y0)
        c_, s_ = (y1 - y0) / d, -(x1 - x0) / d
        for i in range(n):
            u, side = (i + 0.5) / n, 0.13 * (1 if i % 2 else -1)
            out.append((x0 + (x1 - x0) * u + c_ * side, y0 + (y1 - y0) * u + s_ * side, c_, s_))
    return out


FEET = _feet()


def snowman(k=1.0):
    """Three balls, a carrot, coal, sticks for arms, a scarf, an old hat. Each its own object: a man goes through it."""
    M = dict(ball=snow_mat("sm-snow", "#F4F7FF", "#A6B6E4"), coal=P("sm-coal", "#1B1A22", 0.7, noise=0.2), carrot=P("sm-carrot", "#FF8A2A", 0.55, noise=0.2), stick=P("sm-stick", "#5A3C2A", 0.9, noise=0.4, scale=14), scarf=dress.cloth("sm-scarf", "#F2B33C"), hat=P("sm-hat", "#2A2436", 0.6, noise=0.2), band=P("sm-band", "#B8762A", 0.6, noise=0.1))
    g = S.Groups()
    lumps(g["ball"], [(0, 0, 0.36, 0.44), (0, 0, 0.93, 0.32), (0, 0, 1.36, 0.225)], 5)
    for s in (-1, 1):
        ball(g["coal"], (s * 0.085, -0.195, 1.43), 0.030)
        pts = [Vector((s * 0.28, -0.03, 1.02)), Vector((s * 0.58, -0.10, 1.20)), Vector((s * 0.80, -0.14, 1.44))]
        for p_, q in zip(pts, pts[1:]):
            tube(g["stick"], p_, q, 0.017, 7)
        tube(g["stick"], pts[1], pts[1] + Vector((s * 0.16, -0.02, 0.03)), 0.011, 6)
        tube(g["stick"], pts[2] - Vector((s * 0.07, 0, 0.08)), pts[2] + Vector((s * 0.12, -0.01, 0.02)), 0.010, 6)
    for i in range(6):
        a = -0.75 + 0.3 * i
        ball(g["coal"], (0.115 * math.sin(a), -0.205, 1.30 - 0.040 * math.cos(a * 1.5) + 0.0), 0.016)
    for z in (0.80, 0.95, 1.08):
        ball(g["coal"], (0, -0.305 + 0.12 * abs(z - 0.95), z), 0.026)
    cy(g["carrot"], (0, -0.33, 1.375), 0.034, 0.26, 12, 0.004, rot=(math.pi / 2, 0, 0))
    for i in range(20):
        a, b_ = i * math.pi / 10, (i + 1) * math.pi / 10
        tube(g["scarf"], (0.215 * math.cos(a), 0.215 * math.sin(a), 1.175), (0.215 * math.cos(b_), 0.215 * math.sin(b_), 1.175), 0.055, 10)
    for i in range(5):
        bx(g["scarf"], (0.13 + 0.012 * i, -0.275 - 0.012 * i, 1.10 - 0.085 * i), (0.115, 0.035, 0.10), (0.1, 0.06, 0))
    hat = S.Groups()
    cy(hat["hat"], (0, 0, 0.012), 0.235, 0.025, 28)
    cy(hat["hat"], (0, 0, 0.13), 0.145, 0.23, 28, 0.155)
    cy(hat["band"], (0, 0, 0.055), 0.151, 0.055, 28)
    pillow(hat["ball"], (0, 0, 0.245), (0.27, 0.27, 0.05), 3, edge=0.10)
    man = group("snowman", g.flush("sm", M, bevel={q: 0.0 for q in g}).values())
    top = group("snowhat", hat.flush("smh", M, bevel={q: 0.0 for q in hat}).values(), (0, 0, 1.54))
    top.parent = man
    for o in man.children_recursive:
        if o.type == "MESH":
            o.data.shade_smooth() if "coal" not in o.name else None
    left = S.Groups()  # what is left of him when somebody has gone through: a stump, clods
    lumps(left["ball"], [(0.02, 0.27, 0.08, 0.31), (0.34, 0.36, 0.05, 0.17), (-0.36, 0.30, 0.05, 0.20), (-0.62, 0.62, 0.04, 0.12), (0.62, 0.56, 0.05, 0.14), (-0.30, -0.62, 0.03, 0.10), (0.05, -0.74, 0.03, 0.13), (-0.72, -0.44, 0.03, 0.09), (0.95, 0.30, 0.04, 0.11)], 9)
    rest = group("snowrest", left.flush("smr", M, bevel={q: 0.0 for q in left}).values())
    for o in rest.children_recursive:
        o.data.shade_smooth()
    rest.parent = man
    man.scale = (k,) * 3
    return man, top, rest


def smashed(man, top, rest, f0, cut, back):
    """He is hit on frame f0: gone at once (the bursts are his snow), his hat goes up and turns over; from the cut on it lies on his stump. On `back` he stands as he stood."""
    hat, gone = top.children_recursive, rest.children_recursive
    for q in man.children_recursive:
        if q not in hat and q not in (top, rest):
            on = [(-5, True), (cut, False), (back, True)] if q in gone else [(-5, False), (f0, True), (back, False)]
            step_(q, "hide_render", on)
    home = top.location.copy()
    air = lambda t: (home + Vector((0.036 * t, -0.022 * t, 0.075 * t - 0.0039 * t * t)), (0.16 * t, 0.23 * t, 0.1 * t))
    lie = (Vector((0.03, 0.24, 0.375)), (0.30, 0.42, 0.6))
    for f, (at, r) in [(-5, (home, (0, 0, 0))), (f0, (home, (0, 0, 0)))] + [(f, air(f - f0)) for f in range(f0 + 1, cut)] + [(cut - 0.05, air(cut - f0 - 0.05)), (cut, lie), (back - 0.05, lie), (back, (home, (0, 0, 0)))]:
        top.location, top.rotation_euler = at, r
        top.keyframe_insert("location", frame=f)
        top.keyframe_insert("rotation_euler", frame=f)


def bare_tree(g, x, y, h, rng, z=0.0, bulbs=()):
    """A bare tree in winter: a trunk, limbs that fork three times, snow along what lies flat, a string of small lamps in it."""
    def limb(p, d, ln, r, lv):
        q = p + d * ln
        tube(g["bark"], p, q, r, 8)
        if abs(d.z) < 0.86 and r > 0.012:
            tube(g["snow"], p + Vector((0, 0, r * 0.75)), q + Vector((0, 0, r * 0.75)), r * 0.72, 6)
        if lv == 0:
            return
        for i in range(3 if lv > 1 else 2):
            a, t = rng.uniform(0, 6.28), rng.uniform(0.45, 0.95)
            e = (d + Vector((math.cos(a), math.sin(a), rng.uniform(-0.1, 0.5))) * t).normalized()
            limb(p + d * ln * rng.uniform(0.72, 1.0), e, ln * rng.uniform(0.55, 0.75), r * 0.60, lv - 1)
    limb(Vector((x, y, z)), Vector((rng.uniform(-0.05, 0.05), rng.uniform(-0.05, 0.05), 1)).normalized(), h * 0.40, 0.085 * h / 4, 4)
    if bulbs:
        n = 46
        for i in range(n):
            u = i / n
            a, r_ = 9.0 * u * math.pi, (0.25 + 0.75 * math.sin(math.pi * (0.25 + 0.7 * u))) * h * 0.24
            ball(g[bulbs[i % len(bulbs)]], (x + r_ * math.cos(a), y + r_ * math.sin(a), z + h * (0.36 + 0.60 * u)), 0.032, sub=1)


def string_lights(g, a, b_, sag, n, bulbs, r=0.035, wire="wire"):
    a, b_ = Vector(a), Vector(b_)
    pts = [a.lerp(b_, t) - Vector((0, 0, sag * 4 * t * (1 - t))) for t in np.linspace(0, 1, n * 2 + 1)]
    for p_, q in zip(pts, pts[1:]):
        tube(g[wire], p_, q, 0.007, 5)
    for i, p_ in enumerate(pts[1::2]):
        ball(g[bulbs[i % len(bulbs)]], p_ - Vector((0, 0, r * 1.1)), r, sub=2, sq=(0.8, 0.8, 1.2))


def town(M, t, rng, y0=60, seed=5, z0=-4):
    """What stands behind every street of ours: towers with lit rooms, paler the further they are."""
    r = np.random.default_rng(seed)
    far = dress.fade(dress.towerface("d-far", "#5C5C86" if t["lamps"] else "#B9AEB8", "#3C4270" if t["lamps"] else "#9C97B4", "#FFC67E", "#D6E4FF", 0.30 if t["lamps"] else 0.06, 3.0 if t["lamps"] else 1.0, glassy="#1E2650" if t["lamps"] else "#6E86B8"), t["air"], 230, 0.9)
    spots = [(r.uniform(-190, 190), r.uniform(y0 + 60, y0 + 230), r.uniform(12, 22), r.uniform(12, 20), r.uniform(14, 70)) for _ in range(46)]
    spots += [(-30, y0 + 40, 14, 14, 40), (-12, y0 + 85, 13, 13, 74), (15, y0 + 70, 15, 13, 52), (36, y0 + 50, 14, 14, 36), (4, y0 + 130, 16, 14, 96), (-52, y0 + 70, 16, 14, 58), (58, y0 + 82, 15, 14, 60)]
    dress.towers("far", far, r, spots, dress.fade(P("d-fartop", "#3E4470" if t["lamps"] else "#A8A6C0", 0.8, noise=0.2), t["air"], 230, 0.9), z0=z0, beacon=mats.glow("d-beacon", "#FF9A5A", 4.0))


def stuff(t):
    """The materials every outdoor set of this film shares."""
    pane = "#1F2B4E" if t["lamps"] else "#5C7898"
    M = dict(
        snow=snow_mat(), trim=snowy(dress.worn("d-trim", "#D9CBB4", "#F2E6D0", 0.75, scuff=0.35, scale=4, dirt="#4A3E48")),
        iron=snowy(P("d-iron", "#2B2C3C", 0.5, 0.5, noise=0.2)), wire=P("d-wire", "#1E1C28", 0.8), wood=snowy(kit.ph("d-wood", "weathered_planks", "#7C5E48", 0.7, 1.2, 0.8, 0.8)),
        brass=P("d-brass", "#D8A848", 0.28, 1.0, noise=0.15), door=dress.worn("d-door", "#6A4A7A", "#B79AC0", 0.42, coat=0.3, scuff=0.4), door2=dress.worn("d-door2", "#2F6B86", "#8CB8C8", 0.42, coat=0.3, scuff=0.4), door3=dress.worn("d-door3", "#C9862F", "#F0C684", 0.42, coat=0.3, scuff=0.4),
        pane=P("d-pane", pane, 0.07, noise=0.0, bump=0.0, coat=0.4), lit=S.interior("d-lit", "#FFBE6E", "#4A3024", t["win"]), stone=snowy(dress.worn("d-stone", "#8F8894", "#C2BAC0", 0.85, scuff=0.4, scale=3, dirt="#3A3644")),
        globe=mats.glow("d-globe", "#FFE2A8", 0.8 + 11 * t["lamps"]), bark=P("d-bark", "#4A3A40", 0.9, noise=0.4, scale=12, bump=0.5), bin=snowy(P("d-bin", "#6F7684", 0.42, 0.75, noise=0.25)),
        b1=mats.glow("d-b1", "#FFC24A", t["bulbs"]), b2=mats.glow("d-b2", "#FF7E34", t["bulbs"]), b3=mats.glow("d-b3", "#5AB4FF", t["bulbs"]), b4=mats.glow("d-b4", "#FF6AB0", t["bulbs"]),
        tyre=P("d-tyre", "#1C1A22", 0.75, noise=0.2), chrome=P("d-chrome", "#D4D2D8", 0.2, 1.0, noise=0.05, bump=0.0), beam=mats.glow("d-beam", "#FFF2D0", 1.0), tail=mats.glow("d-tail", "#FF6A3A", 0.8), blind=P("d-blind", "#E6DAC4", 0.8, noise=0.15),
        car1=snowy(dress.worn("d-car1", "#D89A3A", "#F4CE86", 0.3, coat=0.7, scuff=0.2)), car2=snowy(dress.worn("d-car2", "#3E7C98", "#94C2D2", 0.3, coat=0.7, scuff=0.2)), car3=snowy(dress.worn("d-car3", "#7A5490", "#B99AC8", 0.3, coat=0.7, scuff=0.2)),
        roof=snowy(P("d-roof", "#5A5468", 0.9, noise=0.4)), steel=snowy(dress.worn("d-steel", "#4C5470", "#8E98B4", 0.55, 0.5, scuff=0.5, dirt="#1E2032")), train=dress.worn("d-train", "#8E98AC", "#D4DCE8", 0.35, 0.7, scuff=0.3), hyd=snowy(dress.worn("d-hyd", "#E9A83A", "#F8D88A", 0.4, coat=0.4, scuff=0.5)),
    )
    for k, (a, c) in dict(brick=("#A86A54", "#7E4A44"), brick2=("#C08E62", "#94664A"), brick3=("#84606E", "#5E4456")).items():
        M[k] = snowy(dress.brick("d-" + k, a, c, "#9A8A86", soot="#26202C", grime=0.45))
    return M


BULBS = ("b1", "b2", "b1", "b3", "b1", "b4")


def row_house(g, M, w, i, rng):
    """One brick house of a row, its front along M's x and facing M's -y: two floors, a stoop, a porch with its roof under snow, a string of lamps along the eaves."""
    br, dr, fl = ("brick", "brick2", "brick3")[i % 3], ("door", "door2", "door3")[(i * 2 + 1) % 3], 2 if i % 4 else 3
    h, side = 3.25 * fl + 0.3, -1 if i % 2 else 1
    dx = side * w * 0.27
    q = As(g, brick=br, door=dr)
    S.facade(q, M, w, h, fl, 2, rng, lit=0.62, first=0, door=dx, body=7.0)
    pillow(g["snow"], (0, 0.42, h + 0.10), (w + 0.62, 1.5, 0.26), i * 1.7, M, (22, 8))
    for z in (0.0,):  # the porch over the door
        for sx in (-0.95, 0.95):
            tube(g["trim"], (dx + sx, -1.05, 0.0), (dx + sx, -1.05, 2.72), 0.07, 10, M)
        bx(g["trim"], (dx, -0.55, 2.80), (2.3, 1.25, 0.16), M=M)
        pillow(g["snow"], (dx, -0.55, 2.88), (2.44, 1.38, 0.20), i * 2.3 + 1, M, (14, 8))
        cy(g["iron"], (dx, -0.62, 2.62), 0.03, 0.2, 8, M=M)
        ball(g["globe"], (dx, -0.62, 2.46), 0.10, M)
        string_lights(As(g), M @ Vector((dx - 1.12, -1.22, 2.70)), M @ Vector((dx + 1.12, -1.22, 2.70)), 0.14, 10, BULBS)
    if i % 2 == 0:
        string_lights(As(g), M @ Vector((-w / 2, -0.52, h - 0.05)), M @ Vector((w / 2, -0.52, h - 0.05)), 0.22, 18, BULBS)
    # a bay on the other side of the front, a box of snow under its window
    bxc = -side * w * 0.22
    bx(g[br], (bxc, -0.42, 1.55), (2.1, 0.85, 3.1), M=M)
    bx(g["trim"], (bxc, -0.44, 3.16), (2.35, 1.08, 0.14), M=M)
    pillow(g["snow"], (bxc, -0.44, 3.23), (2.42, 1.16, 0.20), i * 3.1 + 2, M, (14, 8))
    for k in (-0.52, 0.52):
        bx(g["trim"], (bxc + k, -0.86, 1.75), (0.96, 0.08, 1.72), M=M)
        bx(g["lit"], (bxc + k, -0.90, 1.75), (0.80, 0.04, 1.54), M=M)
        bx(g["trim"], (bxc + k, -0.925, 1.75), (0.045, 0.03, 1.54), M=M)
        bx(g["trim"], (bxc + k, -0.925, 1.95), (0.80, 0.03, 0.045), M=M)
    bx(g["trim"], (bxc, -0.98, 0.83), (2.2, 0.28, 0.10), M=M)
    pillow(g["snow"], (bxc, -0.98, 0.88), (2.24, 0.32, 0.10), i + 5, M, (14, 5), edge=0.10)
    # a chimney, and the yard's low wall with an iron rail and its gate posts
    bx(g[br], (side * w * 0.3, 3.2, h + 0.8), (0.8, 0.8, 1.7), M=M)
    pillow(g["snow"], (side * w * 0.3, 3.2, h + 1.65), (0.9, 0.9, 0.18), i + 9, M, (8, 8))


def nose(g, K):
    """A car's face: two round lamps in chrome rings, a grille of bars, a bumper with snow on it, a plate."""
    for sy in (-1, 1):
        cy(g["chrome"], (2.20, sy * 0.56, 0.60), 0.135, 0.12, 22, rot=(0, math.pi / 2, 0), M=K)
        cy(g["beam"], (2.262, sy * 0.56, 0.60), 0.105, 0.02, 22, rot=(0, math.pi / 2, 0), M=K)
        ball(g["b2"], (2.22, sy * 0.60, 0.40), 0.045, K, sq=(0.5, 1.4, 0.8))
    for k in range(6):
        bx(g["chrome"], (2.235, 0, 0.50 + 0.036 * k), (0.03, 0.74, 0.014), M=K)
    bx(g["tyre"], (2.215, 0, 0.59), (0.03, 0.78, 0.25), M=K)
    bx(g["chrome"], (2.33, 0, 0.36), (0.09, 1.70, 0.13), M=K)
    pillow(g["snow"], (2.33, 0, 0.425), (0.12, 1.66, 0.05), 3, K, (4, 14), edge=0.05)


def el_train(g, y, z, n=5):
    """The elevated line across the end of the street: riveted columns, a lattice of beams, the deck under snow; and a train on it (its own group)."""
    for x in np.arange(-40, 41, 8.0):
        for dy in (-1.6, 1.6):
            bx(g["steel"], (x, y + dy, z / 2), (0.36, 0.36, z))
        bx(g["steel"], (x, y, z - 0.5), (0.42, 4.6, 0.5))
        for s in (-1, 1):
            tube(g["steel"], (x + s * 0.1, y - 1.6, z - 1.8), (x + s * 1.7, y - 1.6, z - 0.4), 0.09, 6)
    for dy in (-2.1, 2.1):
        bx(g["steel"], (0, y + dy, z), (82, 0.22, 0.95))
        bx(g["steel"], (0, y + dy, z + 0.52), (82, 0.5, 0.1))
        for x in np.arange(-40, 40, 1.0):
            bx(g["steel"], (x, y + dy - 0.12, z), (0.10, 0.06, 0.8))
    for x in np.arange(-40, 40, 4.0):
        pillow(g["snow"], (x + 2, y - 2.1, z + 0.57), (4.05, 0.56, 0.20), x, None, (12, 5))
    c = S.Groups()
    for i in range(n):
        x = (i - n / 2 + 0.5) * 12.4
        bx(c["train"], (x, y, z + 2.2), (11.9, 2.7, 2.7))
        pillow(c["snow"], (x, y, z + 3.55), (11.8, 2.6, 0.20), i, None, (30, 6))
        for k in range(10):
            bx(c["lit"], (x - 5.1 + 1.13 * k, y - 1.36, z + 2.55), (0.78, 0.04, 1.0))
        bx(c["chrome"], (x, y - 1.37, z + 1.35), (11.9, 0.04, 0.12))
    return c


def street(time="snow", man_=True):
    begin()
    t = TIMES[time]
    rng = np.random.default_rng(1963)
    M = stuff(t)
    g = S.Groups()
    # the ground: one sheet of snow, fine where people stand, coarse further off
    xs = np.unique(np.concatenate([np.arange(-9, -3.6, 0.22), np.arange(-3.6, 3.6, 0.05), np.arange(3.6, 9.1, 0.22)]))
    sheet("snow-near", xs, np.arange(-5.5, 6.0, 0.055), ground_z, M["snow"])
    sheet("snow-mid", np.unique(np.concatenate([np.arange(-9, 9.1, 0.18)])), np.arange(5.95, 46, 0.30), ground_z, M["snow"])
    bm = bmesh.new()
    bx(bm, (0, 130, -0.32), (520, 330, 0.5))
    W.obj("snow-far", bm, dress.fade(snow_mat("snow2"), t["air"], 230, 0.85))
    # houses down both sides
    for s, y0 in ((-1, 1.7), (1, 3.4)):
        y = y0
        for i in range(8):
            w = 5.5 if i % 3 else 6.1
            row_house(g, at(s * HX, y + w / 2, -90 * s), w, i + (3 if s > 0 else 0), rng)
            y += w + 0.08
    # the yards: a low wall with a rail, gate posts with a ball, hedges under snow
    for s in (-1, 1):
        for i, y in enumerate(np.arange(2.2 if s < 0 else 3.8, 40, 2.9)):
            if i % 2 == 1:
                continue
            bx(g["stone"], (s * WX, y + 1.2, 0.36), (0.26, 2.5, 0.62))
            pillow(g["snow"], (s * WX, y + 1.2, 0.67), (0.36, 2.56, 0.15), i + s, None, (5, 14), edge=0.10)
            for k in (-0.05, 2.45):
                bx(g["stone"], (s * WX, y + k, 0.55), (0.36, 0.36, 1.0))
                lumps(g["snow"], [(s * WX, y + k, 1.10, 0.17)], i)
            for k in range(6):
                lumps(g["snow" if k % 2 else "bark"], [(s * (WX + 0.55), y + 0.2 + 0.4 * k, 0.55, 0.30)], i + k)
    # lamp posts, one near on the left, then in a row down the street
    spots = []
    for x, y, tw in ((-3.35, 2.2, 1), (3.35, 9.5, -1), (-3.35, 17.5, 1), (3.35, 26, -1), (-3.35, 35, 1)):
        hx, _, hz = S.street_lamp(As(g), x, y, 4.0, tw, f"lamp{y}", "#FFC070", 560 * t["lamps"], y < 3) if t["lamps"] else S.street_lamp(As(g), x, y, 4.0, tw, f"lamp{y}", "#FFC070", 0.0, False)
        lumps(g["snow"], [(hx, y, hz + 0.44, 0.17), (x, y, 0.36, 0.26)], int(y))
        spots.append((hx, y, hz))
    for l in (o for o in bpy.data.objects if o.type == "LIGHT" and o.name.startswith("lamp")):
        l.data.shadow_soft_size = 0.45  # (its own iron shade drew a hard ring on the snow)
    # cars asleep under it
    for i, (x, y, d, c_) in enumerate(((-2.05, 6.9, 90, "car2"), (2.1, 5.9, -90, "car1"), (2.1, 12.3, -90, "car3"), (-2.05, 13.6, 90, "car1"), (-2.05, 22, 90, "car3"), (2.1, 21, -90, "car2"), (2.1, 31, -90, "car1"))):
        K = at(x, y, d, -0.06)
        iset.sedan(As(g), K, c_, wagon=i % 3 == 1)
        pillow(g["snow"], (-0.62, 0, 1.41), (1.75, 1.34, 0.20), i, K, (14, 10))
        pillow(g["snow"], (1.40, 0, 0.845), (0.86, 1.46, 0.13), i + 4, K, (10, 10))
        nose(g, K)
        pillow(g["snow"], (-1.98, 0, 0.96), (0.42, 1.5, 0.13), i + 8, K, (5, 10))
    # what stands about: bins, a hydrant, a letter box, a sledge against the wall, trees with lamps in them
    for x, y in ((3.55, 1.9), (3.98, 2.25)):
        cy(g["bin"], (x, y, 0.48), 0.25, 0.74, 20, 0.28)
        for z in (0.30, 0.52, 0.74):
            cy(g["bin"], (x, y, z), 0.285, 0.03, 20)
        cy(g["bin"], (x, y, 0.89), 0.31, 0.07, 20, 0.24)
        lumps(g["snow"], [(x, y, 0.94, 0.24)], int(9 * x))
    hx, hy = -3.15, 0.55
    cy(g["hyd"], (hx, hy, 0.44), 0.11, 0.6, 14)
    ball(g["hyd"], (hx, hy, 0.76), 0.13, sq=(1, 1, 0.8))
    for a in (0, math.pi):
        cy(g["chrome"], (hx + 0.15 * math.cos(a), hy, 0.58), 0.06, 0.12, 10, rot=(0, math.pi / 2, 0))
    cy(g["chrome"], (hx, hy - 0.14, 0.52), 0.08, 0.12, 12, rot=(math.pi / 2, 0, 0))
    lumps(g["snow"], [(hx, hy, 0.86, 0.14)], 2)
    SL_ = Matrix.Translation((4.42, 1.0, 0.62)) @ Matrix.Rotation(math.radians(-72), 4, "X") @ Matrix.Rotation(0.15, 4, "Y")
    for sx in (-0.17, 0.17):
        tube(g["chrome"], (sx, -0.55, -0.10), (sx, 0.45, -0.10), 0.014, 6, SL_)
    for k in range(4):
        bx(g["wood"], (-0.165 + 0.11 * k, 0, 0), (0.09, 1.05, 0.025), M=SL_)
    for x, y, h in ((-3.9, 5.4, 4.6), (4.0, 7.2, 4.9), (-3.95, 14.6, 5.0), (4.0, 16.2, 4.6), (-3.9, 26, 4.8), (3.95, 29, 4.8)):
        bare_tree(g, x, y, h, rng, 0.05, BULBS if y < 12 else ())
    for y, z in ((9.4, 4.7), (19.0, 5.0), (30.0, 5.2)):  # lamps on a wire across the street
        string_lights(As(g), (-HX + 0.2, y, z + 0.4), (HX - 0.2, y + 0.6, z + 0.3), 0.85, 30, BULBS, 0.045)
    train = el_train(g, 47.0, 6.2)
    none = {k: 0.0 for k in ("snow", "bark", "lit", "globe", "b1", "b2", "b3", "b4", "wire", "pane", "beam", "tail", "chrome", "bin", "hyd", "tyre", "brass")}
    out = g.flush("st", M, bevel=dict(none, car1=0.03, car2=0.03, car3=0.03, steel=0.0, brick=0.0, brick2=0.0, brick3=0.0), no_shadow=("lit", "globe", "b1", "b2", "b3", "b4", "beam", "tail", "wire"))
    for k in ("snow", "bark", "globe", "bin"):
        out[k].data.shade_smooth()
    run = group("train", train.flush("tr", M, bevel={k: 0.0 for k in train}, no_shadow=("lit",)).values())
    keys(run, "location", [(-2, 38.0), (N + 2, 38.0 - 0.10 * (N + 4))], index=0)
    man, hat, rest = snowman()
    man.location, man.rotation_euler = (1.78, 0.34, 0.0), (0, 0, -0.32)
    if not man_:
        for q in [man] + list(man.children_recursive):
            q.hide_render = True
    elif time == "snow":  # he goes through it; it stands again in what happened before
        smashed(man, hat, rest, b.smash, C["spider"], C["flash"])
    else:
        for q in rest.children_recursive:
            q.hide_render = True
    town(M, t, rng)
    # the light
    sun = Vector(t["sun"]).normalized()
    W.light("SUN", (0, 0, 0), -sun, t["sun_c"], t["sun_k"], math.radians(1.2), "sun").data.specular_factor = 0.3
    W.light("AREA", (-3.4, -4.6, 3.4), (0, 0, 1.2), t["key"], t["key_w"], 3.0, "key", False).data.specular_factor = 0.2
    W.light("AREA", (5.0, -4.6, 2.6), (0, 0, 1.2), t["fill"], t["fill_w"], 4.2, "fill", False).data.specular_factor = 0.2
    W.light("AREA", (0.6, 4.6, 3.6), (0, 0, 1.2), "#FFB86A" if t["lamps"] else "#FFF0D2", 340, 2.0, "back", False).data.specular_factor = 0.1
    dress.photo_sky(HDR, *t["sky"], turn=30, k=t["sky_k"], light=t["light"], sun=sun, glow=t["glow"], glow_k=t["glow_k"], lift=1.6, top=t.get("sky_top", 1.1), lit_k=t.get("sky_lit", 1.0))
    if t["lamps"]:
        kit.haze((0, 24, 4.5), (15, 46, 9), t["haze"], 0.010, 0.55)
    return dict(cam=((-0.5, -3.1, 0.95), (0.1, 0.7, 1.45), 20), stand=(0, 0, 0), focus=(0, 0, 1.3), rim=dict(light="back", k=0.75, width=0.006), own="#46549A" if t["lamps"] else "#7C86B4", fstop=3.2, rain=False,
                keys=(("#FFCE9A", 24, -1), ("#6E8CFF", 15, 1.3, 0.4)) if t["lamps"] else (("#FFEBCE", 16, -1), ("#A8C6FF", 10, 1.3, 0.4)), mote="#FFFFFF", flakes=1.0 if t["lamps"] else 0.35)


# ------------------------------------------------------------------ televisions
FEED = os.path.join(HERE, "..", "..", "out", "spidermandoom", "feed", "fr")  # what Doom's own camera films (dfeed.py): the picture on every screen


def screen_mat(name, on, tone, off=None, k=1.7):
    """What a screen shows: some channel of its own (two soft colours that move), a burst of snow, then Doom's broadcast; dark again from `off` on."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    Nn, L, node, F, ramp, mix = dress._n(m)
    Nn.clear()
    uv = node("ShaderNodeUVMap", uv_map="at").outputs[0]
    q = node("ShaderNodeSeparateXYZ", ((0, uv),))
    have = os.path.exists(os.path.join(FEED, f"{on:04d}.png"))
    if have:
        # (the feed is an upright picture like all our frames: the screen is the 4:3 piece in its middle)
        v = F("ADD", F("MULTIPLY", F("SUBTRACT", q.outputs[1], 0.5), 9 / 16 * 0.75), 0.5)
        im = bpy.data.images.load(os.path.join(FEED, f"{on:04d}.png"), check_existing=True)
        im.source = "SEQUENCE"
        t = node("ShaderNodeTexImage", (("Vector", node("ShaderNodeCombineXYZ", ((0, q.outputs[0]), (1, v))).outputs[0]),), image=im, extension="EXTEND")
        t.image_user.frame_duration, t.image_user.frame_start, t.image_user.frame_offset, t.image_user.use_auto_refresh = 2000, 1, 0, True
        doom = t.outputs["Color"]
    else:
        r = F("SQRT", F("ADD", F("POWER", F("MULTIPLY", F("SUBTRACT", q.outputs[0], 0.5), 1.6), 2.0), F("POWER", F("SUBTRACT", q.outputs[1], 0.5), 2.0)))
        doom = mix(ramp(r, 0.18, 0.5), kit.hexc("#7FE060"), kit.hexc("#0A2A14"))
    time = node("ShaderNodeValue")
    for f, v in ((0, 0.0), (N, float(N))):
        time.outputs[0].default_value = v
        time.outputs[0].keyframe_insert("default_value", frame=f)
    n1 = node("ShaderNodeTexNoise", (("Vector", uv), ("W", F("MULTIPLY", time.outputs[0], 0.035)), ("Scale", 2.1), ("Detail", 1.0)), noise_dimensions="4D").outputs["Fac"]
    prog = mix(ramp(n1, 0.38, 0.62), kit.hexc(tone[0]), kit.hexc(tone[1]))
    st = node("ShaderNodeTexWhiteNoise", (("Vector", node("ShaderNodeCombineXYZ", (("X", F("FLOOR", F("MULTIPLY", q.outputs[0], 46.0))), ("Y", F("FLOOR", F("MULTIPLY", q.outputs[1], 34.0))))).outputs[0]), ("W", F("FLOOR", time.outputs[0]))), noise_dimensions="4D").outputs["Value"]
    a, z = node("ShaderNodeValue").outputs[0], node("ShaderNodeValue").outputs[0]
    keys(a, "default_value", [(on - 1, 0.0), (on, 1.0), (on + 1, 1.0)])
    keys(z, "default_value", [(on - 3, 0.0), (on - 2, 1.0), (on, 1.0), (on + 2, 0.0), (on + 3, 0.0)])
    c = mix(z, mix(a, prog, doom), node("ShaderNodeCombineColor", ((0, st), (1, st), (2, st))).outputs[0])
    d2 = F("ADD", F("POWER", F("ABSOLUTE", F("MULTIPLY", F("SUBTRACT", q.outputs[0], 0.5), 2.0)), 4.0), F("POWER", F("ABSOLUTE", F("MULTIPLY", F("SUBTRACT", q.outputs[1], 0.5), 2.0)), 4.0))
    s_ = node("ShaderNodeValue").outputs[0]
    s_.default_value = k
    if off:  # (switched off: the picture falls to a line, then a dot)
        keys(s_, "default_value", [(on, k), (off, k), (off + 1, k * 2.0), (off + 3, 0.02), (off + 4, 0.0)])
    e = node("ShaderNodeEmission", (("Color", c), ("Strength", F("MULTIPLY", s_, ramp(d2, 0.35, 1.7, 1.0, 0.32)))))
    g_ = node("ShaderNodeBsdfPrincipled", (("Base Color", kit.hexc("#0A0E16")), ("Roughness", 0.08)))
    L.new(node("ShaderNodeAddShader", ((0, e.outputs[0]), (1, g_.outputs[0]))).outputs[0], node("ShaderNodeOutputMaterial").inputs[0])
    return m


def tv(g, M, w, shell, name, on, tone, off=None, legs=0.0, ears=True, k=1.7):
    """A television of the old kind: a shell with round corners, a bulging picture, knobs, a cloth for the sound, two ears. M: the middle of its foot, its picture toward -y."""
    h, d = w * 0.80, w * 0.62
    bx(g[shell], (0, 0, legs + h / 2), (w, d, h), M=M)
    sw, sh, sx = w * 0.70, w * 0.70 * 0.75, -w * 0.105
    sz = legs + h * 0.52
    bx(g["bezel"], (sx, -d / 2 - 0.004, sz), (sw + 0.07 * w, 0.03, sh + 0.07 * w), M=M)
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("at")
    nx, ny = 10, 8
    V = [[bm.verts.new(M @ Vector((sx + sw * (i / nx - 0.5), -d / 2 - 0.022 - 0.045 * w * (1 - (2 * i / nx - 1) ** 2) * (1 - (2 * j / ny - 1) ** 2), sz + sh * (j / ny - 0.5)))) for i in range(nx + 1)] for j in range(ny + 1)]
    for j in range(ny):
        for i in range(nx):
            f = bm.faces.new((V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i]))
            for lp, (u, v) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                lp[uv].uv = (u / nx, v / ny)
    W.obj(f"b-screen-{name}", bm, screen_mat(f"scr-{name}", on, tone, off, k), smooth=True).visible_shadow = False
    kx = w * 0.385
    for i, r in enumerate((0.052, 0.040)):
        cy(g["brass"], (kx, -d / 2 - 0.02, sz + sh * (0.36 - 0.27 * i)), r * w, 0.03, 18, rot=(math.pi / 2, 0, 0), M=M)
        bx(g["bezel"], (kx, -d / 2 - 0.038, sz + sh * (0.36 - 0.27 * i)), (0.010, 0.012, r * w * 1.5), (0, 0.5 + i, 0), M=M)
    for i in range(5):
        bx(g["bezel"], (kx, -d / 2 - 0.006, sz - sh * (0.10 + 0.085 * i)), (w * 0.13, 0.012, 0.014 * w), M=M)
    if legs:
        for sx_ in (-1, 1):
            for sy in (-1, 1):
                tube(g["brass"], (sx_ * w * 0.40, sy * d * 0.36, legs), (sx_ * w * 0.46, sy * d * 0.42, 0.0), 0.016, 8, M)
    if ears:
        ball(g["bezel"], (0, 0.04, legs + h + 0.012), 0.045, M, sq=(1.3, 1, 0.6))
        for s_ in (-1, 1):
            tube(g["chrome"], (0, 0.04, legs + h + 0.02), (s_ * w * 0.36, 0.06, legs + h + w * 0.48), 0.006, 6, M)
            ball(g["chrome"], (s_ * w * 0.36, 0.06, legs + h + w * 0.48), 0.013, M)
    return M @ Vector((sx, -d / 2 - 0.03, sz)), sw, sh


TONES = (("#FFB45A", "#7A4A9A"), ("#6AC0E8", "#F4E2B0"), ("#F29A6A", "#3A5A9A"), ("#E8D078", "#4A7AB0"), ("#B07AC8", "#FFD0A0"), ("#58A0D0", "#26305E"))
SHOP_TV = [  # x, z of the foot, width, shell, frames after the first
    (0.0, 1.16, 1.02, "walnut", 13), (-0.90, 1.12, 0.66, "cream", 5), (0.90, 1.12, 0.66, "teal", 8), (-0.80, 0.42, 0.74, "teal", 2), (0.0, 0.42, 0.78, "cream", 10), (0.80, 0.42, 0.74, "walnut", 0),
    (-0.70, 2.02, 0.60, "walnut", 17), (0.0, 2.06, 0.62, "plum", 3), (0.70, 2.02, 0.60, "cream", 15), (-1.58, 0.42, 0.70, "plum", 11), (1.58, 0.42, 0.70, "cream", 4), (-1.56, 1.12, 0.62, "walnut", 7), (1.56, 1.12, 0.62, "plum", 14), (-1.40, 1.90, 0.56, "teal", 9), (1.40, 1.90, 0.56, "teal", 6)]


def shop():
    """Its front faces the camera at y = 0.9; people stand on the pavement before it, near y = -0.5."""
    begin()
    t = TIMES["snow"]
    rng = np.random.default_rng(55)
    M = stuff(t)
    M.update(front=dress.worn("t-front", "#35507E", "#8FB0D8", 0.38, coat=0.4, scuff=0.35, dirt="#141C34"), frontd=dress.worn("t-frontd", "#263A62", "#6E8CB8", 0.36, coat=0.4, scuff=0.3), bezel=P("t-bezel", "#17171E", 0.35, noise=0.05, bump=0.0, coat=0.5),
             walnut=kit.ph("t-walnut", "oak_wood_planks", "#8A5632", 0.6, 0.7, 0.35, 0.3) or P("t-walnut", "#8A5632", 0.35, noise=0.4, coat=0.4), cream=P("t-cream", "#EFE0BE", 0.30, noise=0.05, bump=0.0, coat=0.7), teal=P("t-teal", "#3FA0A8", 0.28, noise=0.05, bump=0.0, coat=0.8), plum=P("t-plum", "#8E5A9C", 0.28, noise=0.05, bump=0.0, coat=0.8),
             back=dress.cloth("t-back", "#5A3E6E"), sign=mats.glow("t-sign", "#FFD48A", 5.0), glass=S.glass("t-glass", "#BFD8FF", 0.05), shelf=dress.worn("t-shelf", "#C08A4E", "#E8C08C", 0.4, coat=0.3, scuff=0.3))
    g = S.Groups()
    sheet("snow-near", np.arange(-6, 6.05, 0.07), np.arange(-6.0, 1.0, 0.07), lambda x, y: ground_z(x * 0.6 + 0.4, y * 0.8 + 0.2) * 0.8 + 0.34 * math.exp(-((y + 2.9) / 0.4) ** 2) * (0.8 + 0.4 * noise.noise(Vector((x, 0, 4)))) + 0.05 * max(0, y), M["snow"])
    # the front: a plinth, pilasters, the beam with the shop's name, a ledge under snow; behind the glass a room of screens
    bx(g["front"], (0, 0.92, 0.18), (5.2, 0.34, 0.36))
    bx(g["frontd"], (0, 0.74, 0.20), (3.9, 0.03, 0.20))
    for x in (-2.12, 2.12, 3.62, -3.62):
        bx(g["front"], (x, 0.86, 1.62), (0.30, 0.34, 3.0))
        bx(g["frontd"], (x, 0.68, 1.60), (0.17, 0.03, 2.3))
        bx(g["front"], (x, 0.80, 0.42), (0.40, 0.44, 0.40))
        bx(g["front"], (x, 0.78, 3.02), (0.42, 0.50, 0.20))
    bx(g["front"], (0, 0.80, 3.36), (8.4, 0.46, 0.62))
    bx(g["frontd"], (0, 0.56, 3.36), (4.6, 0.04, 0.46))
    bx(g["brass"], (0, 0.53, 3.60), (4.7, 0.05, 0.03))
    bx(g["brass"], (0, 0.53, 3.12), (4.7, 0.05, 0.03))
    bx(g["front"], (0, 0.62, 3.72), (8.6, 0.92, 0.12))
    pillow(g["snow"], (0, 0.60, 3.78), (8.7, 1.0, 0.24), 4, None, (60, 8))
    pillow(g["snow"], (0, 0.78, 0.36), (3.9, 0.26, 0.09), 8, None, (40, 4), edge=0.10)
    bx(g["glass"], (0, 0.96, 1.72), (3.96, 0.012, 2.74))
    for x in (-0.66 * 2, 0.66 * 2):
        bx(g["front"], (x * 1.0, 0.98, 3.0), (0.02, 0.05, 0.1))
    bx(g["back"], (0, 2.75, 1.8), (5.0, 0.08, 3.4))
    bx(g["shelf"], (0, 1.75, 0.37), (4.3, 1.7, 0.06))
    for i in range(27):  # the cloth behind them hangs in folds
        cy(g["back"], (-2.1 + 0.162 * i, 2.66, 1.8), 0.065, 3.3, 10)
    for z in (1.09, 1.99):  # glass shelves on brass posts for the upper rows
        for x in (-1.92, -1.24, -0.55, 0.55, 1.24, 1.92):
            tube(g["brass"], (x, 1.95, 0.4), (x, 1.95, z), 0.014, 8)
        for x0, x1 in ((-1.95, -0.52), (0.52, 1.95)):
            bx(g["shelf"], ((x0 + x1) / 2, 1.72, z), (x1 - x0, 0.72, 0.035))
    bx(g["shelf"], (0, 1.72, 1.13), (1.04, 0.72, 0.035))
    bx(g["shelf"], (0, 1.72, 2.02), (1.04, 0.72, 0.035))
    global SHOP_EYE
    for i, (x, z, w, sh_, late) in enumerate(SHOP_TV):
        T_ = Matrix.Translation((x, 1.62 + 0.03 * (i % 3), z)) @ Matrix.Rotation(math.radians(-6 * x + 3 * math.sin(i * 5)), 4, "Z")
        r = tv(g, T_, w, sh_, f"s{i}", b.on + late, TONES[i % len(TONES)], ears=z > 1.9 or i == 0)
        if i == 0:
            SHOP_EYE = r
    # lamps round the window, the name in lamps, snow blown into the corners
    for x0, z0, x1, z1 in ((-1.95, 0.45, -1.95, 3.0), (1.95, 0.45, 1.95, 3.0), (-1.95, 3.02, 1.95, 3.02)):
        n = int(math.hypot(x1 - x0, z1 - z0) / 0.17)
        for i in range(n + 1):
            ball(g[BULBS[i % 6]], (x0 + (x1 - x0) * i / n, 0.70, z0 + (z1 - z0) * i / n), 0.030, sub=2)
    # the door to the right, a brick front above it all, its windows, a fire escape to the left
    bx(g["frontd"], (2.87, 1.06, 1.45), (1.16, 0.08, 2.5))
    bx(g["lit"], (2.87, 1.0, 1.75), (0.80, 0.03, 1.5))
    bx(g["brass"], (2.46, 0.97, 1.25), (0.05, 0.05, 0.4))
    bx(g["frontd"], (-2.87, 1.06, 1.45), (1.16, 0.08, 2.5))
    bx(g["lit"], (-2.87, 1.0, 1.75), (0.80, 0.03, 1.5))
    S.facade(As(g, brick="brick3"), at(0, 1.15, 0), 9.5, 13.4, 4, 5, rng, lit=0.55, first=1, base=3.75)
    S.facade(As(g, brick="brick2"), at(9.4, 1.6, 0), 9.0, 10.4, 3, 4, rng, lit=0.6, first=0, body=5)
    S.facade(As(g, brick="brick"), at(-9.4, 1.6, 0), 9.0, 12.4, 4, 4, rng, lit=0.5, first=0, body=5)
    S.escape(As(g), at(0, 1.05, 0), -3.6, 4, 3.35, first=1)
    hx, _, hz = S.street_lamp(As(g), -2.55, -1.55, 3.7, 1, "lampA", "#FFC070", 420, False)
    lumps(g["snow"], [(hx, -1.55, hz + 0.44, 0.17), (-2.55, -1.55, 0.36, 0.24)], 3)
    cy(g["bin"], (2.35, -0.05, 0.48), 0.25, 0.80, 20, 0.28)
    lumps(g["snow"], [(2.35, -0.05, 0.92, 0.25), (-1.95, 0.45, 0.10, 0.26), (1.98, 0.42, 0.08, 0.30), (-2.6, 0.35, 0.12, 0.34)], 6)
    none = {k: 0.0 for k in ("snow", "bark", "lit", "globe", "b1", "b2", "b3", "b4", "wire", "pane", "brass", "glass", "bezel", "back", "chrome")}
    out = g.flush("sh", M, bevel=dict(none, brick=0.0, brick2=0.0, brick3=0.0, walnut=0.045, cream=0.05, teal=0.05, plum=0.05), no_shadow=("lit", "globe", "b1", "b2", "b3", "b4", "glass", "wire"))
    for k in ("snow", "back", "globe", "brass"):
        out[k].data.shade_smooth()
    for i, (txt, x) in enumerate((("TELEVISION", 0.0),)):
        o = kit.text((0, 0, 0), txt, M["sign"], 0.40, rot=(math.pi / 2, 0, 0), font_path="C:/Windows/Fonts/ariblk.ttf", extrude=0.02)
        o.location = (x, 0.50, 3.355)
    # the light: the lamps of the front, the blue street, and what the screens throw on whoever watches: warm, then his
    W.light("AREA", (-3.6, -4.6, 3.6), (0, 0, 1.2), "#8AA4FF", 190, 3.4, "key", False).data.specular_factor = 0.2
    W.light("AREA", (4.6, -4.2, 2.6), (0, 0, 1.2), "#FFB878", 120, 3.4, "fill", False).data.specular_factor = 0.2
    l = W.light("AREA", (0, 0.72, 1.7), (0, -3.0, 0.9), "#FFD9A8", 120, 2.6, "back", False)
    keys(l.data, "energy", [(b.on - 3, 110.0), (b.on, 110.0), (b.on + 17, 150.0), (N, 150.0)])
    for i, (u, v) in enumerate(zip(kit.hexc("#FFE2BE"), kit.hexc("#9CFF7A"))):
        if i < 3:
            keys(l.data, "color", [(b.on - 3, u), (b.on, u), (b.on + 17, v), (b.on + 18, v)], index=i)
    for x in (-1.3, 1.3):
        W.light("AREA", (x, 1.1, 3.0), (x * 0.6, 1.9, 0.8), "#FFC98C", 60, 1.0, f"shoplamp{x}", False)
    dress.photo_sky(HDR, *t["sky"], turn=30, k=t["sky_k"], light=t["light"], sun=Vector(t["sun"]).normalized(), glow=t["glow"], glow_k=t["glow_k"], lift=1.6)
    return dict(cam=((-0.35, -3.6, 1.35), (0.0, 1.2, 1.62), 20), stand=(0, -0.5, 0), focus=(0, 0.6, 1.5), rim=dict(light="back", k=0.7, width=0.006), own="#46549A", fstop=3.2,
                keys=(("#9DB4FF", 13, -1), ("#FFC48C", 14, 1.3, 0.4)), mote="#FFFFFF", flakes=1.0)


# ------------------------------------------------------------------ Peter's living room
TV_AT = (-1.52, -0.62, 0.0)  # the television's place, and how far it is turned to him
TV_DEG = 47


def paper(name, col, col2, pitch=0.30):
    """Wallpaper: a leaf in every diamond of a trellis, both only a shade off the ground, worn near the floor."""
    m, p, (Nn, L, node, F, ramp, mix) = dress.new(name)
    pos, q, u = dress._uv(node)
    z = q.outputs["Z"]
    a, c = F("DIVIDE", F("ADD", u, z), pitch), F("DIVIDE", F("SUBTRACT", u, z), pitch)
    fa, fc = F("ABSOLUTE", F("SUBTRACT", F("FRACT", a), 0.5)), F("ABSOLUTE", F("SUBTRACT", F("FRACT", c), 0.5))
    line = F("MAXIMUM", ramp(fa, 0.46, 0.49), ramp(fc, 0.46, 0.49))
    leaf = ramp(F("ADD", F("POWER", F("MULTIPLY", F("SUBTRACT", fa, fc), 4.2), 2.0), F("POWER", F("MULTIPLY", F("ADD", fa, fc), 2.0), 2.0)), 0.34, 0.26)
    nz = node("ShaderNodeTexNoise", (("Vector", pos), ("Scale", 1.3), ("Detail", 4.0))).outputs["Fac"]
    c_ = mix(F("MULTIPLY", F("MAXIMUM", line, leaf), 0.55), kit.hexc(col), kit.hexc(col2))
    L.new(mix(F("ADD", ramp(nz, 0.4, 0.75, 0.0, 0.28), ramp(z, 0.9, 0.0, 0.0, 0.25)), c_, kit.hexc("#1E2236")), p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = 0.85
    return m


def cushion(bm, p, size, M=None, rot=(0, 0, 0), puff=0.22, seed=0):
    """A stuffed cushion: a block whose faces belly out, its edges round."""
    T = Matrix.Translation(p) @ Euler(rot).to_matrix().to_4x4()
    T = M @ T if M is not None else T
    n, L_ = 8, np.linspace(-1, 1, 9)
    new = []
    for ax in range(3):
        for sg in (-1, 1):
            V = []
            for u in L_:
                row = []
                for v in L_:
                    c = [0.0, 0.0, 0.0]
                    c[ax], c[(ax + 1) % 3], c[(ax + 2) % 3] = sg, u * sg, v
                    c = Vector(c)
                    k = (abs(c.x) ** 5 + abs(c.y) ** 5 + abs(c.z) ** 5) ** 0.2
                    c = c / k * (1 + 0.05 * noise.noise(c * 1.7 + Vector((seed, 0, 0))))
                    row.append(bm.verts.new(T @ Vector((c.x * size[0] / 2, c.y * size[1] / 2, c.z * size[2] / 2))))
                V.append(row)
                new += row
            for r0, r1 in zip(V, V[1:]):
                for i in range(n):
                    bm.faces.new((r0[i], r1[i], r1[i + 1], r0[i + 1]))
    bmesh.ops.remove_doubles(bm, verts=new, dist=1e-4)

def home():
    """The couch stands with its back to the wall (y = 1.2), he sits at (0.42, 0.30); the television is in the left corner in front, turned to him."""
    begin()
    rng = np.random.default_rng(8)
    M = dict(
        wall=paper("h-wall", "#3E6A86", "#5C8CA6"), wains=dress.worn("h-wains", "#E6D6B8", "#FFF2DC", 0.5, coat=0.2, scuff=0.3, dirt="#5E4C40"), wood=kit.ph("h-wood", "oak_wood_planks", "#8E5E3A", 0.6, 0.9, 0.4, 0.4) or P("h-wood", "#8E5E3A", 0.4, noise=0.4, coat=0.3), floor=kit.ph("h-floor", "brown_planks_05", "#8A5E40", 0.6, 1.5, 0.45, 0.5) or P("h-floor", "#8A5E40", 0.5, noise=0.4),
        couch=dress.cloth("h-couch", "#E0A038"), couch2=dress.cloth("h-couch2", "#C9862A"), pil=dress.cloth("h-pil", "#6E4A86"), pil2=dress.cloth("h-pil2", "#F0E0C0"), rug=dress.cloth("h-rug", "#7A4E80"), rug2=dress.cloth("h-rug2", "#EFDDBA"),
        brass=P("h-brass", "#D8A848", 0.25, 1.0, noise=0.15), chrome=P("h-chrome", "#D4D2D8", 0.2, 1.0, noise=0.05, bump=0.0), bezel=P("h-bezel", "#17171E", 0.35, noise=0.05, bump=0.0, coat=0.5), walnut=kit.ph("h-walnut", "oak_wood_planks", "#7E4C2C", 0.6, 0.7, 0.35, 0.3) or P("h-walnut", "#7E4C2C", 0.35, noise=0.4, coat=0.4),
        shade=mats.glow("h-shade", "#FFC880", 3.2), bulb=mats.glow("h-bulb", "#FFE8C0", 14.0), night=mats.glow("h-night", "#22317A", 0.9), pane=S.glass("h-glass", "#AFC8FF", 0.10), snow=snow_mat("h-snow"), curtain=dress.cloth("h-curt", "#C8703A"), paperw=P("h-paper", "#F2EAD8", 0.8, noise=0.1), ink=P("h-ink", "#3A3448", 0.8), photo=P("h-photo", "#9FB4C8", 0.4, noise=0.6, scale=9), photo2=P("h-photo2", "#D8B48C", 0.4, noise=0.6, scale=7),
        cup=P("h-cup", "#F0C04A", 0.25, noise=0.05, coat=0.8), book1=P("h-bk1", "#3F7C9C", 0.6), book2=P("h-bk2", "#D99A3E", 0.6), book3=P("h-bk3", "#7A5490", 0.6), book4=P("h-bk4", "#E8DCC0", 0.6), leaf=P("h-leaf", "#3E6E7A", 0.6, noise=0.4, scale=10), pot=P("h-pot", "#C8784A", 0.7, noise=0.2),
        b1=mats.glow("h-b1", "#FFC24A", 7.0), b2=mats.glow("h-b2", "#FF7E34", 7.0), b3=mats.glow("h-b3", "#5AB4FF", 7.0), b4=mats.glow("h-b4", "#FF6AB0", 7.0), wire=P("h-wire", "#1E1C28", 0.8), corn=P("h-corn", "#FFF0C0", 0.7, noise=0.2), tub=P("h-tub", "#F4EAD6", 0.6), tub2=P("h-tub2", "#E08A3A", 0.6), radi=dress.worn("h-radi", "#E4DCCC", "#FFFFFF", 0.4, coat=0.3, scuff=0.3),
        far=mats.glow("h-far", "#FFC67E", 2.0))
    g = S.Groups()
    YB = 1.32  # the wall behind the couch
    bx(g["floor"], (0, -1.5, -0.05), (8, 8, 0.1))
    WX0, WX1, WZ0, WZ1 = -1.62, -0.22, 1.02, 2.42  # the window
    for p_, s_ in (((-2.86, YB + 0.1, 1.6), (2.48, 0.2, 3.2)), ((2.14, YB + 0.1, 1.6), (4.72, 0.2, 3.2)), (((WX0 + WX1) / 2, YB + 0.1, WZ0 / 2), (WX1 - WX0, 0.2, WZ0)), (((WX0 + WX1) / 2, YB + 0.1, (WZ1 + 3.2) / 2), (WX1 - WX0, 0.2, 3.2 - WZ1))):
        bx(g["wall"], p_, s_)
    for x in (-3.4, 3.7):
        bx(g["wall"], (x, -1.2, 1.6), (0.2, 5.2, 3.2))
        bx(g["wains"], (x - 0.12 * math.copysign(1, x), -1.2, 0.42), (0.04, 5.0, 0.84))
        bx(g["wains"], (x - 0.15 * math.copysign(1, x), -1.2, 0.86), (0.08, 5.0, 0.06))
    bx(g["wains"], (0.15, YB - 0.02, 0.42), (7.0, 0.04, 0.84))
    bx(g["wains"], (0.15, YB - 0.05, 0.87), (7.0, 0.09, 0.06))
    bx(g["wains"], (0.15, YB - 0.05, 0.08), (7.0, 0.08, 0.16))
    for i in range(16):
        bx(g["wains"], (-3.2 + 0.44 * i, YB - 0.05, 0.48), (0.05, 0.03, 0.66))
    bx(g["wains"], (0.15, YB - 0.06, 3.02), (7.0, 0.14, 0.12))
    bx(g["wains"], (0.15, -1.2, 3.24), (7.2, 5.4, 0.08))
    # the window: a sash, a sill with snow outside, the street's lamps blurred behind it, curtains
    xm, zm = (WX0 + WX1) / 2, (WZ0 + WZ1) / 2
    for x in (WX0, xm, WX1):
        bx(g["wains"], (x, YB + 0.02, zm), (0.09 if x != xm else 0.045, 0.16, WZ1 - WZ0 + 0.1))
    for z in (WZ0, zm, WZ1):
        bx(g["wains"], (xm, YB + 0.02, z), (WX1 - WX0 + 0.1, 0.16, 0.09 if z != zm else 0.05))
    bx(g["wains"], (xm, YB - 0.10, WZ0 - 0.06), (WX1 - WX0 + 0.34, 0.30, 0.06))
    pillow(g["snow"], (xm, YB + 0.22, WZ0 + 0.02), (WX1 - WX0, 0.24, 0.16), 2, None, (22, 6), edge=0.10)
    for i, (x, z) in enumerate(((WX0 + 0.10, WZ0 + 0.10), (xm + 0.09, WZ0 + 0.10), (WX0 + 0.10, zm + 0.08), (xm + 0.09, zm + 0.08))):  # (snow stuck in the corners of the panes)
        lumps(g["snow"], [(x, YB + 0.13, z - 0.05, 0.09), (x + 0.13, YB + 0.13, z - 0.08, 0.07)], i)
    bx(g["pane"], (xm, YB + 0.09, zm), (WX1 - WX0, 0.01, WZ1 - WZ0))
    bx(g["night"], (xm, YB + 9, 3.0), (22, 0.1, 12))
    r = np.random.default_rng(4)
    for i in range(38):
        x, z = r.uniform(-7, 5), r.uniform(0.2, 7.5)
        bx(g["far"], (x, YB + 8.8, z), (0.34, 0.05, 0.46))
    for i in range(26):
        ball(g[BULBS[i % 6]], (-3.4 + 0.24 * i, YB + 2.6, 2.25 - 0.32 * math.sin(math.pi * ((i * 0.24) % 3.1) / 3.1)), 0.035)
    for s_, x in ((-1, WX0 - 0.16), (1, WX1 + 0.16)):
        for i in range(9):
            cy(g["curtain"], (x + 0.055 * (i - 4) * (1 + 0.15 * math.sin(i)), YB - 0.13 - 0.02 * (i % 2), 1.50), 0.040, 2.35, 10, 0.034)
    tube(g["brass"], (WX0 - 0.55, YB - 0.14, 2.70), (WX1 + 0.55, YB - 0.14, 2.70), 0.022, 10)
    for x in (WX0 - 0.55, WX1 + 0.55):
        ball(g["brass"], (x, YB - 0.14, 2.70), 0.05)
    # the couch: a frame, two seats, two backs, round arms, buttons, a cushion and a blanket over one arm
    CX, CY = 0.42, 0.62
    bx(g["couch2"], (CX, CY + 0.05, 0.26), (2.16, 0.86, 0.26))
    for x in (-0.94, 0.94):
        for y in (-0.3, 0.38):
            cy(g["walnut"], (CX + x, CY + y, 0.07), 0.035, 0.14, 12, 0.026)
    for s_ in (-1, 1):
        cushion(g["couch"], (CX + s_ * 0.50, CY - 0.02, 0.44), (0.98, 0.84, 0.24), seed=s_)
        cushion(g["couch"], (CX + s_ * 0.50, CY + 0.42, 0.82), (0.98, 0.26, 0.66), rot=(-0.14, 0, 0), seed=s_ + 4)
        cushion(g["couch2"], (CX + s_ * 1.13, CY + 0.02, 0.48), (0.28, 0.96, 0.56), seed=s_ + 8)
        for k in range(3):
            ball(g["couch2"], (CX + s_ * 0.50 + (k - 1) * 0.28, CY + 0.265, 0.86), 0.022)
    cushion(g["pil"], (CX + 0.80, CY + 0.18, 0.74), (0.44, 0.18, 0.42), rot=(-0.25, 0.25, -0.2), seed=11)
    cushion(g["pil2"], (CX - 0.84, CY + 0.20, 0.72), (0.40, 0.16, 0.38), rot=(-0.25, -0.2, 0.15), seed=12)
    # beside it: a table with a lamp (on), the telephone; a standard lamp; pictures on the wall: he takes photographs
    TX = 1.98
    cy(g["wood"], (TX, 0.72, 0.52), 0.30, 0.04, 28)
    tube(g["wood"], (TX, 0.72, 0.03), (TX, 0.72, 0.5), 0.035, 12)
    cy(g["wood"], (TX, 0.72, 0.03), 0.20, 0.05, 24, 0.12)
    cy(g["pot"], (TX, 0.74, 0.70), 0.085, 0.32, 20, 0.05)
    cy(g["brass"], (TX, 0.74, 0.90), 0.018, 0.12, 10)
    cy(g["shade"], (TX, 0.74, 1.08), 0.235, 0.30, 30, 0.15)
    for z, r_ in ((0.93, 0.237), (1.23, 0.152)):
        cy(g["brass"], (TX, 0.74, z), r_ + 0.004, 0.016, 30)
    for i, (x, z, w, h, k) in enumerate(((0.32, 2.06, 0.50, 0.40, "photo"), (0.94, 2.18, 0.40, 0.52, "photo2"), (1.50, 1.98, 0.46, 0.36, "photo"), (0.40, 1.55, 0.34, 0.26, "photo2"), (2.36, 2.10, 0.44, 0.56, "photo2"), (1.62, 2.46, 0.30, 0.24, "photo"))):
        a = 0.03 * math.sin(i * 4)
        bx(g["walnut"], (x, YB - 0.03, z), (w + 0.07, 0.04, h + 0.07), (0, a, 0))
        bx(g["paperw"], (x, YB - 0.055, z), (w, 0.01, h), (0, a, 0))
        bx(g[k], (x, YB - 0.062, z), (w - 0.09, 0.008, h - 0.09), (0, a, 0))
        for j in range(4):  # (what is on them: a skyline)
            bx(g["ink"], (x - w * 0.27 + w * 0.17 * j, YB - 0.068, z - h * 0.18 + 0.02 * (j % 2)), (w * 0.12, 0.006, h * (0.18 + 0.14 * ((i + j) % 3))), (0, a, 0))
    # a book case at the left wall, a radiator under the window, a plant
    BX = -2.72
    bx(g["wood"], (BX, YB - 0.20, 1.12), (0.95, 0.04, 2.2))
    for x in (-0.47, 0.47):
        bx(g["wood"], (BX + x, YB - 0.34, 1.12), (0.04, 0.32, 2.24))
    for k in range(5):
        z = 0.12 + 0.50 * k
        bx(g["wood"], (BX, YB - 0.34, z), (0.95, 0.32, 0.035))
        x = BX - 0.42
        while x < BX + 0.38 and k < 4:
            w, h = rng.uniform(0.025, 0.06), rng.uniform(0.26, 0.38)
            bx(g[f"book{int(rng.integers(1, 5))}"], (x + w / 2, YB - 0.36, z + 0.018 + h / 2), (w * 0.94, 0.22, h))
            x += w
    for i in range(13):
        cy(g["radi"], (-1.44 + 0.095 * i, YB - 0.16, 0.44), 0.036, 0.62, 10)
    for z in (0.17, 0.71):
        bx(g["radi"], (-0.87, YB - 0.16, z), (1.24, 0.06, 0.05))
    cy(g["pot"], (3.02, 0.85, 0.20), 0.17, 0.4, 20, 0.22)
    for i in range(16):
        a, h = i * 2.4, 0.5 + 0.8 * rng.random()
        for k in range(5):
            u = k / 4
            ball(g["leaf"], (3.02 + 0.36 * u * u * math.cos(a), 0.85 + 0.36 * u * u * math.sin(a), 0.4 + h * u), 0.055 * (1.2 - 0.5 * u), sub=2, sq=(1, 1, 1.4))
    # the rug, a low table in front with comics, a mug, his camera
    cy(g["rug"], (0.30, -0.75, 0.008), 1.75, 0.016, 60)
    for r0 in (1.62, 1.25):
        cy(g["rug2"], (0.30, -0.75, 0.0165 if r0 > 1.5 else 0.021), r0, 0.004, 60)
        cy(g["rug"], (0.30, -0.75, 0.0190 if r0 > 1.5 else 0.0235), r0 - 0.09, 0.004, 60)
    TC = (0.52, -0.62)
    cy(g["walnut"], (*TC, 0.36), 0.52, 0.04, 44)
    cy(g["walnut"], (*TC, 0.325), 0.49, 0.04, 44)
    for a in (0.6, 2.2, 3.75, 5.3):
        tube(g["walnut"], (TC[0] + 0.40 * math.cos(a), TC[1] + 0.40 * math.sin(a), 0.32), (TC[0] + 0.46 * math.cos(a), TC[1] + 0.46 * math.sin(a), 0.02), 0.022, 10)
    for i, (x, y, a, k) in enumerate(((-0.24, 0.10, 0.4, "book1"), (-0.20, 0.06, 0.15, "book4"), (0.27, 0.16, -0.5, "book2"))):
        bx(g[k], (TC[0] + x, TC[1] + y, 0.388 + 0.012 * (i % 2)), (0.20, 0.28, 0.010), (0, 0, a))
    cy(g["cup"], (TC[0] + 0.14, TC[1] - 0.20, 0.430), 0.042, 0.10, 20)
    K = at(TC[0] - 0.10, TC[1] - 0.24, 24, 0.38)
    bx(g["bezel"], (0, 0, 0.050), (0.17, 0.06, 0.095), M=K)
    bx(g["chrome"], (0, 0, 0.104), (0.17, 0.058, 0.018), M=K)
    cy(g["chrome"], (0, -0.050, 0.048), 0.040, 0.06, 22, rot=(math.pi / 2, 0, 0), M=K)
    cy(g["bezel"], (0, -0.083, 0.048), 0.032, 0.01, 22, rot=(math.pi / 2, 0, 0), M=K)
    # the television on its cabinet, its picture toward him
    T_ = Matrix.Translation(TV_AT) @ Matrix.Rotation(math.radians(TV_DEG), 4, "Z")
    bx(g["wood"], (0, 0.02, 0.25), (1.10, 0.52, 0.42), M=T_)
    for s_ in (-1, 1):
        bx(g["walnut"], (s_ * 0.27, -0.25, 0.25), (0.48, 0.02, 0.32), M=T_)
        ball(g["brass"], (s_ * 0.06, -0.27, 0.27), 0.022, T_)
    global HOME_EYE
    HOME_EYE = tv(g, T_ @ Matrix.Translation((0, 0.02, 0.47)), 0.98, "walnut", "home", C["tv"], TONES[0], off=b.click)
    none = {k: 0.0 for k in ("curtain", "couch", "couch2", "pil", "pil2", "snow", "b1", "b2", "b3", "b4", "far", "night", "pane", "brass", "chrome", "bezel", "leaf", "rug", "rug2", "shade", "corn", "wire", "cup", "ink")}
    out = g.flush("ho", M, bevel=dict(none, walnut=0.012, wains=0.006), no_shadow=("shade", "bulb", "far", "night", "pane", "b1", "b2", "b3", "b4"))
    for k in ("curtain", "couch", "couch2", "pil", "pil2", "snow", "brass", "shade", "pot", "radi", "leaf", "cup"):
        out[k].data.shade_smooth()
    # the light: the lamp, the blue window, and the screen's own green on him until he switches it off
    S.lamp_light((TX, 0.55, 1.12), "#FFB860", 150, "lamp", 0.25, True)
    W.light("AREA", (2.9, -2.6, 2.6), (0.4, 0.3, 0.9), "#FFC88C", 120, 2.4, "key", False).data.specular_factor = 0.2
    W.light("AREA", (xm, YB + 0.3, zm), (xm + 0.4, -1.5, 0.6), "#7E9CFF", 120, 1.4, "back", False).data.specular_factor = 0.2
    W.light("AREA", (-2.6, -3.2, 2.2), (0.3, 0.3, 1.0), "#6E8CFF", 55, 3.0, "fill", False)
    e, sw, sh_ = HOME_EYE
    n_ = (Matrix.Rotation(math.radians(TV_DEG), 4, "Z") @ Vector((0, -1, 0)))
    l = W.light("AREA", e + n_ * 0.12, e + n_ * 3, "#9CFF7A", 40, 0.7, "tv-light", False)  # (straight out of the screen: turned toward him it lit half the cabinet)
    for f in range(C["tv"], N + 1):
        l.data.energy = 0.0 if f >= b.click + 2 else 44 + 15 * math.sin(f * 0.9) * math.sin(f * 0.37)
        if f < b.click + 6 or f == N:
            l.data.keyframe_insert("energy", frame=f)
    kit.sky("#1A2150", "#141A44", "#0E1238", 0.35)
    return dict(cam=((-0.15, -2.9, 1.15), (0.25, 0.4, 0.98), 20), stand=(0.42, 0.30, 0), focus=(0.4, 0.3, 1.1), rim=dict(light="back", k=0.7, width=0.006), own="#4A5C86", fstop=2.8,
                keys=(("#FFC88C", 17, 1), ("#7E9CFF", 9, -1.3, 0.4)), mote="#FFE8C0", flakes=0.0)


# ------------------------------------------------------------------ Doom's hideout
TRAP = (0.42, 0.10, 0.92, 0.78)     # the floor that opens: its middle, half its width, half its depth
TUBE = (1.72, 2.75)                 # the wrong man is in there
HEARTH = (-2.15, 5.3)               # the fireplace: he comes out of it
DOOR = (4.9, 6.1)                   # the steel doors somebody walks through
HOOK = (0.42, 0.10, 3.55)           # the crane's hook, right over the floor that opens
LEVER = (-1.92, -0.10, 1.12)        # its handle, up
SHIELD = (0.50, 0.0, 1.02)          # the floor plate he holds up


def hazard(name):
    m, p, (Nn, L, node, F, ramp, mix) = dress.new(name)
    pos = node("ShaderNodeTexCoord").outputs["Object"]
    q = node("ShaderNodeSeparateXYZ", ((0, pos),))
    d = F("FRACT", F("DIVIDE", F("ADD", q.outputs[0], q.outputs[1]), 0.22))
    nz = node("ShaderNodeTexNoise", (("Vector", pos), ("Scale", 9.0), ("Detail", 5.0))).outputs["Fac"]
    c = mix(ramp(d, 0.49, 0.51), kit.hexc("#E8A93A"), kit.hexc("#1E1A22"))
    L.new(mix(ramp(nz, 0.52, 0.62, 0.0, 0.75), c, kit.hexc("#5A5058")), p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = 0.6
    return m


def bed(hx, hy, rng):
    """The fire he comes down into: rough black lumps, hot underneath and in their cracks, on a bed of embers. (Smooth glowing balls were oranges.)"""
    m = P("l-coal", "#120E0F", 0.95, noise=0.5, scale=22)
    Nn, L, node, F, ramp, mix = dress._n(m)
    p = Nn["Principled BSDF"]
    pos = node("ShaderNodeNewGeometry").outputs["Position"]
    z = node("ShaderNodeSeparateXYZ", ((0, pos),)).outputs[2]
    v = node("ShaderNodeTexVoronoi", (("Vector", pos), ("Scale", 17.0)), feature="DISTANCE_TO_EDGE").outputs[0]
    low, crack = ramp(z, 0.155, 0.075), F("MULTIPLY", ramp(v, 0.055, 0.0), ramp(z, 0.25, 0.10))
    p.inputs["Emission Color"].default_value = kit.hexc("#FF4A08")
    L.new(F("ADD", F("MULTIPLY", F("POWER", low, 1.5), 1.6), F("MULTIPLY", crack, 2.2)), p.inputs["Emission Strength"])
    bm = bmesh.new()
    for i in range(84):
        r = rng.uniform(0.045, 0.090)
        q = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r)
        s_, e = Vector([rng.uniform(0.7, 1.25) for _ in range(3)]), Euler([rng.uniform(0, 6.3) for _ in range(3)]).to_matrix()
        c = Vector((hx + rng.uniform(-0.62, 0.62), hy + rng.uniform(0.27, 0.82), 0.065 + rng.uniform(0, 0.10)))
        for vv in q["verts"]:
            vv.co = c + e @ Vector([a * b_ for a, b_ in zip(vv.co, s_)]) * (1 + 0.42 * noise.noise(vv.co * (1.5 / r) + Vector((i * 3.7, 5, 0))))
    W.obj("l-coals", bm, m, smooth=False)
    bm = bmesh.new()
    bx(bm, (hx, hy + 0.62, 0.05), (1.16, 0.34, 0.04))
    W.obj("l-embers", bm, mats.glow("l-ember", "#FF3A00", 1.3), smooth=False)


def hot_plate(name, base, col, pts, at_=(0, 0, 0), size=0.35):
    """Steel that begins to glow round one place (object coordinates) when something burns it. pts: [(frame, strength)]."""
    m = dress.worn(name, base, "#A8B4C8", 0.42, 0.75, scuff=0.25, dirt="#3A4258")
    Nn, L, node, F, ramp, mix = dress._n(m)
    p = Nn["Principled BSDF"]
    v = node("ShaderNodeVectorMath", ((0, node("ShaderNodeTexCoord").outputs["Object"]), (1, tuple(at_))), operation="DISTANCE").outputs["Value"]
    k = node("ShaderNodeValue").outputs[0]
    p.inputs["Emission Color"].default_value = kit.hexc(col)
    L.new(F("MULTIPLY", F("POWER", ramp(v, size, 0.0), 1.6), k), p.inputs["Emission Strength"])
    keys(k, "default_value", pts)
    return m


def truss(g, x0, x1, y, z, h=0.75):
    """A steel roof beam: two chords, posts, diagonals, plates with rivets."""
    for zz in (z, z + h):
        bx(g["steel"], ((x0 + x1) / 2, y, zz), (x1 - x0, 0.16, 0.12))
    n = int((x1 - x0) / h)
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        bx(g["steel"], (x, y, z + h / 2), (0.08, 0.08, h))
        bx(g["steel"], (x, y - 0.09, z + 0.02), (0.30, 0.02, 0.26))
        if i < n:
            a, c = (x, y, z), (x + (x1 - x0) / n, y, z + h)
            tube(g["steel"], a if i % 2 else (a[0], y, z + h), c if i % 2 else (c[0], y, z), 0.032, 6)


def gear(bm, p, r, n, th, rot=(math.pi / 2, 0, 0), M=None):
    T = Matrix.Translation(p) @ Euler(rot).to_matrix().to_4x4()
    T = M @ T if M is not None else T
    cy(bm, (0, 0, 0), r * 0.86, th, 44, M=T)
    for i in range(n):
        a = 2 * math.pi * i / n
        bx(bm, (r * 0.92 * math.cos(a), r * 0.92 * math.sin(a), 0), (r * 0.18, 2 * math.pi * r / n * 0.52, th), (0, 0, a), M=T)


def lair():
    begin()
    rng = np.random.default_rng(1963)
    TX, TY, TW, TD = TRAP
    M = dict(
        brick=dress.brick("l-brick", "#7E4E48", "#5A3640", "#6A5A5E", soot="#17131C", grime=0.7), brick2=dress.brick("l-brick2", "#94604E", "#6C4244", "#7A686A", soot="#17131C", grime=0.55),
        steel=dress.worn("l-steel", "#4E5670", "#9AA6C0", 0.45, 0.6, scuff=0.6, dirt="#1A1B28"), iron=P("l-iron", "#262834", 0.5, 0.7, noise=0.25), copper=dress.worn("l-copper", "#B8683C", "#F0B07C", 0.30, 0.9, scuff=0.5, dirt="#3A2430"), brass=P("l-brass", "#D8A848", 0.26, 1.0, noise=0.2),
        dark=P("l-dark", "#15131B", 0.9, noise=0.2), hazard=hazard("l-hazard"), rubber=P("l-rubber", "#1C1A24", 0.6, noise=0.2), wood=kit.ph("l-wood", "rough_wood", "#7A5238", 0.8, 1.2, 0.8, 0.9), wood2=kit.ph("l-wood2", "rough_wood", "#A87850", 0.8, 1.6, 0.8, 0.9), chrome=P("l-chrome", "#C8CCD8", 0.18, 1.0, noise=0.05, bump=0.0),
        pane=mats.glow("l-pane", "#4E6CE0", 0.95), pane2=mats.glow("l-pane2", "#7E98F4", 1.25), pane3=P("l-pane3", "#141A38", 0.1), sky=mats.glow("l-sky", "#24348C", 0.8), snow=snow_mat("l-snow"),
        fire=mats.glow("l-fire", "#FF8A2A", 9.0), ember=mats.glow("l-ember", "#FF5A1E", 6.0), amber=mats.glow("l-amber", "#FFC258", 6.0), dial=mats.glow("l-dial", "#FFE2B0", 1.5), bulb=mats.glow("l-bulb", "#FFD890", 14.0), red_on=mats.glow("l-red", "#FF3A2A", 9.0),
        white=P("l-white", "#E8E2DA", 0.5, noise=0.1), shell=dress.worn("l-shell", "#6A5488", "#B8A0D0", 0.36, coat=0.4, scuff=0.4, dirt="#1E1830"), scope=mats.glow("l-scope", "#FF9A3C", 1.8), glass=S.glass("l-glass", "#BFE4FF", 0.05), ice=mats.glow("l-ice", "#DDF2FF", 1.5),
        lens=P("l-lens", "#0E1424", 0.05, noise=0.0, bump=0.0, coat=1.0),
    )
    floor = dress.slabs("l-floor", "#5C5464", "#2E2A38", 1.3, joint=0.012, wet=0.45, gloss=0.55, cracks=0.6)
    g = S.Groups()
    XL, XR, YB, ZT = -6.4, 7.6, 6.3, 7.2
    # ---- the floor round the opening, the shaft under it with its fire and its wheel, a frame of hazard paint
    for p_, s_ in (((0.6, TY + TD + 3.4 + 0.0, -0.10), (14.4, 6.8, 0.2)), ((0.6, TY - TD - 3.0, -0.10), (14.4, 6.0, 0.2)), (((XL + TX - TW) / 2, TY, -0.10), (TX - TW - XL, 2 * TD, 0.2)), (((XR + TX + TW) / 2, TY, -0.10), (XR - TX - TW, 2 * TD, 0.2))):
        bm = bmesh.new()
        bx(bm, p_, s_)
        W.obj("floor", bm, floor)
    for sx in (-1, 1):
        bx(g["hazard"], (TX + sx * (TW + 0.11), TY, 0.006), (0.20, 2 * TD + 0.42, 0.012))
        bx(g["steel"], (TX + sx * (TW + 0.005), TY, -0.09), (0.03, 2 * TD, 0.20))
        bx(g["brick"], (TX + sx * (TW + 0.10), TY, -2.4), (0.2, 2 * TD + 0.4, 4.4))
    for sy in (-1, 1):
        bx(g["hazard"], (TX, TY + sy * (TD + 0.11), 0.006), (2 * TW, 0.20, 0.012))
        bx(g["steel"], (TX, TY + sy * (TD + 0.005), -0.09), (2 * TW, 0.03, 0.20))
        bx(g["brick"], (TX, TY + sy * (TD + 0.10), -2.4), (2 * TW, 0.2, 4.4))
    for z in (-0.9, -1.9, -2.9):
        for sx in (-1, 1):
            tube(g["copper"], (TX + sx * (TW - 0.06), TY - TD, z), (TX + sx * (TW - 0.06), TY + TD, z), 0.045, 10)
    for i in range(26):  # what burns at the bottom
        r_ = rng.uniform(0.10, 0.26)
        ball(g["fire" if i % 3 else "ember"], (TX + rng.uniform(-0.8, 0.8), TY + rng.uniform(-0.65, 0.65), -4.1 + rng.uniform(0, 0.25)), r_, sub=2)
    w = S.Groups()
    gear(w["steel"], (0, 0, 0), 0.62, 14, 0.12, (0, 0, 0))
    cy(w["brass"], (0, 0, 0.02), 0.16, 0.18, 20)
    wheel = group("pit-wheel", w.flush("pw", M).values(), (TX - 0.35, TY + 0.2, -2.6))
    keys(wheel, "rotation_euler", [(0, 0.0), (N, 0.05 * N)], index=2)
    # its two plates: shut until he pulls the lever, then they fall away
    for sx in (-1, 1):
        q = S.Groups()
        bx(q["plate"], (-sx * TW / 2, 0, -0.03), (TW - 0.008, 2 * TD - 0.012, 0.06))
        for i in range(4):
            for j in range(3):
                ball(q["iron"], (-sx * (0.10 + 0.24 * i), (j - 1) * 0.62, 0.0), 0.022, sub=1)
        for j in (-0.45, 0.45):
            bx(q["iron"], (-sx * TW / 2, j, -0.09), (TW - 0.06, 0.10, 0.08))
        o = group(f"plate{sx}", q.flush(f"pl{sx}", dict(M, plate=dress.worn(f"l-plate{sx}", "#6A7288", "#B4C0D4", 0.42, 0.7, scuff=0.7, dirt="#20212E"))).values(), (TX + sx * TW, TY, 0.0))
        a_ = [(0, 0.0), (b.plates, 0.0)] + [(b.plates + i, 1.52 * min(1.0, (i / 7) ** 2) + (0.16 * math.exp(-0.25 * (i - 7)) * math.sin((i - 7) * 0.9) if i > 7 else 0)) for i in range(1, 30)]
        keys(o, "rotation_euler", [(f, -sx * v) for f, v in a_ + [(N, 1.52)]], index=1)
    pit = W.light("AREA", (TX, TY, -3.2), (TX, TY, 2.0), "#FF8A34", 0.0, 1.3, "pit", False)
    keys(pit.data, "energy", [(b.plates - 1, 0.0), (b.plates + 5, 300.0), (N, 300.0)])
    # ---- the walls: brick, piers, tall windows with an arch, the moon and the snow behind them
    WIN = ((-0.20, 1.35), (2.45, 1.35), (-4.6, 1.35))
    xs = [XL]
    for x, w_ in sorted(WIN):
        xs += [x - w_ / 2, x + w_ / 2]
    xs.append(DOOR[0] - 1.35)
    for i in range(0, len(xs), 2):
        bx(g["brick"], ((xs[i] + xs[i + 1]) / 2, YB + 0.2, ZT / 2), (xs[i + 1] - xs[i], 0.4, ZT))
    bx(g["brick"], ((DOOR[0] + 1.35 + XR) / 2, YB + 0.2, ZT / 2), (XR - DOOR[0] - 1.35, 0.4, ZT))
    bx(g["brick"], (DOOR[0], YB + 0.2, (3.1 + ZT) / 2), (2.7, 0.4, ZT - 3.1))
    for x, w_ in WIN:
        bx(g["brick"], (x, YB + 0.2, 0.85), (w_, 0.4, 1.7))
        bx(g["brick"], (x, YB + 0.2, 6.35), (w_, 0.4, 1.7))
        bx(g["steel"], (x, YB - 0.06, 1.72), (w_ + 0.24, 0.24, 0.09))
        pillow(g["snow"], (x, YB + 0.10, 1.76), (w_, 0.34, 0.13), x, None, (18, 6), edge=0.12)
        for i in range(4):
            for j in range(9):
                k = rng.random()
                bx(g["pane" if k < 0.62 else "pane2" if k < 0.9 else "pane3"], (x + (i - 1.5) * w_ / 4, YB + 0.10, 1.95 + 0.40 * j), (w_ / 4 - 0.02, 0.015, 0.385))
        for i in range(5):
            bx(g["iron"], (x + (i - 2) * w_ / 4, YB + 0.07, 3.6), (0.035, 0.05, 3.8))
        for j in range(10):
            bx(g["iron"], (x, YB + 0.07, 1.755 + 0.40 * j), (w_, 0.05, 0.03))
        for i in range(9):  # the arch over it, stone by stone
            a = math.pi * (i + 0.5) / 9
            bx(g["brick2"], (x + (w_ / 2 + 0.13) * math.cos(a), YB - 0.03, 5.42 + (w_ / 2 + 0.0) * math.sin(a) * 0.62), (0.26, 0.14, 0.27), (0, -a, 0))
    for x in (XL, XR):
        bx(g["brick"], (x, 1.2, ZT / 2), (0.4, 11, ZT))
    for x in (-3.45, -0.98 - 0.35, 1.10, 3.32):
        bx(g["brick2"], (x, YB - 0.08, ZT / 2), (0.42, 0.24, ZT))
        bx(g["steel"], (x, YB - 0.10, 0.22), (0.52, 0.32, 0.44))
    # ---- the roof: trusses, purlins, boards, a skylight over the middle with the night in it
    SX, SY, SW = 0.75, 1.6, 1.25
    for y in (-1.9, 0.25, 3.05, 5.2):
        truss(g, XL, XR, y, 5.55)
    for x in np.arange(XL + 0.5, XR, 1.25):
        bx(g["steel"], (x, 1.8, 6.44), (0.09, 9.4, 0.12))
    for p_, s_ in (((0.6, 1.8 + 4.0 - 0.6, ZT - 0.5), (14.4, 4.7, 0.1)), ((0.6, -1.9, ZT - 0.5), (14.4, 4.5, 0.1)), (((XL + SX - SW) / 2, SY, ZT - 0.5), (SX - SW - XL, 2 * SW, 0.1)), (((XR + SX + SW) / 2, SY, ZT - 0.5), (XR - SX - SW, 2 * SW, 0.1))):
        bx(g["dark"], p_, s_)
    for sx in (-1, 1):
        bx(g["steel"], (SX + sx * SW, SY, ZT - 0.42), (0.10, 2 * SW + 0.1, 0.34))
        bx(g["steel"], (SX, SY + sx * SW, ZT - 0.42), (2 * SW + 0.1, 0.10, 0.34))
    bx(g["sky"], (SX, SY, 26), (60, 60, 0.1))
    for i in range(60):
        ball(g["pane2"], (SX + rng.uniform(-14, 14), SY + rng.uniform(-14, 14), 25.8), rng.uniform(0.03, 0.09), sub=1)
    ball(g["ice"], (SX + 1.9, SY + 4.8, 25), 1.6, sub=4)
    k = S.Groups()  # (the skylight's glass and bars: a thing of its own, he goes out through it)
    for i in range(5):
        bx(k["steel"], (SX + (i - 2) * SW / 2, SY, ZT - 0.30), (0.05, 2 * SW, 0.05))
        bx(k["steel"], (SX, SY + (i - 2) * SW / 2, ZT - 0.30), (2 * SW, 0.05, 0.05))
    for i in range(4):
        for j in range(4):
            pillow(k["snow"], (SX + (i - 1.5) * SW / 2, SY + (j - 1.5) * SW / 2, ZT - 0.27), (0.56, 0.56, 0.06), i * 4 + j, None, (5, 5), edge=0.2)
    sky_ = group("skylight", k.flush("sky", M).values())
    for q in sky_.children_recursive:
        step_(q, "hide_render", [(-5, False), (b.go + 13, True)])
    # ---- the fireplace: a chimney breast up to the roof, an arch of brick, a mantel, iron dogs, embers
    hx, hy = HEARTH
    ow, oh = 0.78, 1.28  # half its opening, its height at the sides
    for sx in (-1, 1):
        bx(g["brick2"], (hx + sx * (ow + 0.30), hy + 0.45, 0.95), (0.60, 1.1, 1.9))
        bx(g["brick2"], (hx + sx * (ow + 0.30), hy - 0.14, 0.14), (0.70, 0.14, 0.28))
    bx(g["brick2"], (hx, hy + 0.45, 2.10), (2 * ow + 1.2, 1.1, 0.62))
    bx(g["brick2"], (hx, hy + 0.65, 4.7), (1.75, 0.9, 4.8))
    for i in range(11):
        a = math.pi * (i + 0.5) / 11
        bx(g["brick"], (hx + (ow + 0.05) * math.cos(a), hy - 0.13, oh + 0.42 * math.sin(a) + 0.06), (0.30, 0.10, 0.225), (0, -a if a < math.pi / 2 else math.pi - a, 0))
    for sx in (-1, 1):  # (the corners over the arch)
        for i in range(5):
            a = math.pi * (0.08 + 0.09 * i)
            x = ow * math.cos(a)
            z = oh + 0.42 * math.sin(a)
            bx(g["brick2"], (hx + sx * (x + (ow - x) / 2 + 0.02), hy + 0.42, (z + 1.82) / 2), (max(0.05, ow - x + 0.08), 1.0, 1.82 - z))
    bx(g["steel"], (hx, hy - 0.16, 2.02), (2 * ow + 1.35, 0.36, 0.13))
    bx(g["steel"], (hx, hy - 0.20, 2.12), (2 * ow + 1.55, 0.46, 0.07))
    bx(g["dark"], (hx, hy + 0.98, 1.0), (2 * ow + 0.1, 0.06, 2.0))
    bx(g["steel"], (hx, hy - 0.55, 0.03), (2 * ow + 1.5, 0.95, 0.06))
    bed(hx, hy, rng)
    for i in range(7):
        tube(g["iron"], (hx - 0.6 + 0.2 * i, hy + 0.30, 0.10), (hx - 0.6 + 0.2 * i, hy + 0.80, 0.10), 0.018, 6)
    for i, (x, z) in enumerate(((-0.95, 2.30), (0.10, 2.27), (0.82, 2.28))):  # on the mantel: a clock, a jar, a helmet stand
        cy(g[("brass", "copper", "chrome")[i]], (hx + x, hy - 0.2, z), 0.11, 0.26, 20, 0.08)
    emb = S.lamp_light((hx, hy + 0.35, 0.55), "#FF7A34", 95, "embers", 0.3, True)
    keys(emb.data, "energy", [(f, 95 + 20 * math.sin(f * 0.6) * math.sin(f * 0.23)) for f in range(C["santa"] - 10, N, 3)])
    # ---- his machines: a tall one with reels and lamps, a scope, coils that hum, a fly wheel, pipes, a boiler
    for x, y, w_, k_ in ((-4.35, 5.35, 1.15, 0), (3.62, 5.45, 1.0, 1)):
        bx(g["shell"], (x, y, 1.25), (w_, 0.75, 2.5))
        bx(g["steel"], (x, y - 0.02, 0.10), (w_ + 0.10, 0.80, 0.20))
        bx(g["steel"], (x, y - 0.02, 2.52), (w_ + 0.10, 0.80, 0.08))
        bx(g["dark"], (x, y - 0.385, 1.78), (w_ - 0.16, 0.02, 1.15))
        for sx in (-1, 1):
            cy(g["chrome"], (x + sx * w_ * 0.21, y - 0.42, 1.98), 0.19, 0.05, 30, rot=(math.pi / 2, 0, 0))
            for a in (0.4, 2.5, 4.6):
                cy(g["dark"], (x + sx * w_ * 0.21 + 0.10 * math.cos(a), y - 0.45, 1.98 + 0.10 * math.sin(a)), 0.045, 0.03, 14, rot=(math.pi / 2, 0, 0))
        for i in range(6):
            for j in range(3):
                bx(g[("amber", "dial", "steel", "ember")[int(rng.integers(0, 4))]], (x - w_ * 0.34 + w_ * 0.136 * i, y - 0.40, 1.32 + 0.12 * j), (0.075, 0.03, 0.055))
        for i in range(3):
            cy(g["dial"], (x + (i - 1) * w_ * 0.28, y - 0.395, 0.88), 0.10, 0.03, 24, rot=(math.pi / 2, 0, 0))
            cy(g["brass"], (x + (i - 1) * w_ * 0.28, y - 0.385, 0.88), 0.118, 0.03, 24, rot=(math.pi / 2, 0, 0))
            bx(g["dark"], (x + (i - 1) * w_ * 0.28, y - 0.42, 0.90), (0.014, 0.012, 0.08), (0, 0.9 * (i - 1) + 0.3, 0))
    # the machine that hears spider-sense: a dish on a post, a round scope with rings
    sx0, sy0 = -3.75, 2.6
    cy(g["shell"], (sx0, sy0, 0.55), 0.46, 1.1, 28, 0.36)
    cy(g["brass"], (sx0, sy0, 1.12), 0.38, 0.05, 28)
    S_ = Matrix.Translation((sx0 + 0.20, sy0 - 0.36, 1.42)) @ Matrix.Rotation(math.radians(30), 4, "Z")
    cy(g["steel"], (0, 0.08, 0), 0.36, 0.18, 36, rot=(math.pi / 2, 0, 0), M=S_)
    cy(g["scope"], (0, -0.02, 0), 0.31, 0.03, 36, rot=(math.pi / 2, 0, 0), M=S_)
    for r_ in (0.24, 0.16, 0.08):
        cy(g["dark"], (0, -0.030 - 0.004 * (0.3 - r_), 0), r_, 0.03, 36, rot=(math.pi / 2, 0, 0), M=S_)
        cy(g["scope"], (0, -0.034 - 0.004 * (0.3 - r_), 0), r_ - 0.018, 0.03, 36, rot=(math.pi / 2, 0, 0), M=S_)
    tube(g["steel"], (sx0, sy0 + 0.1, 1.1), (sx0, sy0 + 0.1, 2.5), 0.045, 10)
    cy(g["copper"], (sx0 + 0.12, sy0 - 0.02, 2.62), 0.62, 0.26, 36, 0.12, rot=(math.radians(-118), 0, 0.6))
    tube(g["brass"], (sx0, sy0, 2.62), (sx0 + 0.36, sy0 - 0.55, 2.90), 0.016, 8)
    ball(g["amber"], (sx0 + 0.38, sy0 - 0.58, 2.92), 0.05)
    # coils on the right: copper round a glass core, brass balls on top
    for i, (x, y, h_) in enumerate(((6.35, 4.3, 1.7), (6.75, 3.3, 2.0))):
        cy(g["steel"], (x, y, 0.16), 0.42, 0.32, 28)
        cy(g["shell"], (x, y, 0.36), 0.34, 0.10, 28)
        for j in range(int(h_ / 0.075)):
            cy(g["copper"], (x, y, 0.46 + 0.075 * j), 0.215 - 0.012 * (j % 2), 0.055, 26)
        cy(g["brass"], (x, y, 0.50 + h_), 0.26, 0.06, 26)
        ball(g["brass"], (x, y, 0.78 + h_), 0.24, sub=3)
    # a fly wheel against the left wall with its belt
    gear(g["steel"], (-5.55, 1.6, 1.75), 1.35, 26, 0.16, (0, math.pi / 2, 0))
    cy(g["brass"], (-5.42, 1.6, 1.75), 0.22, 0.34, 24, rot=(0, math.pi / 2, 0))
    # pipes along the back wall and up, a boiler that lies on its cradle over the machines, wheels to turn
    for i, (z, r_, k_) in enumerate(((2.72, 0.085, "copper"), (2.98, 0.065, "steel"), (3.20, 0.05, "brass"))):
        for x0, x1 in ((-6.2, hx - 0.95), (hx + 0.95, 3.6)):
            tube(g[k_], (x0, YB - 0.20 - 0.05 * i, z), (x1, YB - 0.20 - 0.05 * i, z), r_, 14)
            for x in np.arange(x0 + 0.5, x1, 1.05):
                cy(g[k_], (x, YB - 0.20 - 0.05 * i, z), r_ * 1.45, 0.07, 14, rot=(0, math.pi / 2, 0))
    for x in (1.05, 3.05):
        tube(g["copper"], (x, YB - 0.22, 0.0), (x, YB - 0.22, 2.72), 0.085, 14)
        cy(g["red_wheel"], (x, YB - 0.40, 1.45), 0.17, 0.03, 26, rot=(math.pi / 2, 0, 0))
        for a in range(3):
            bx(g["brass"], (x, YB - 0.42, 1.45), (0.30, 0.02, 0.028), (0, a * math.pi / 3, 0))
    M["red_wheel"] = dress.worn("l-rwheel", "#C77A34", "#F2C088", 0.4, coat=0.3, scuff=0.5)
    # crates, drums, chains, coils of cable: what a factory leaves behind
    for x, y, s__, a in ((-3.05, 0.9, 0.62, 0.2), (-3.3, 1.55, 0.7, -0.15), (-3.1, 1.2, 0.45, 0.6), (2.95, 0.95, 0.66, 0.35)):
        z0 = 0.66 if s__ == 0.45 else 0.0
        bx(g["wood"], (x, y, z0 + s__ / 2), (s__, s__, s__), (0, 0, a))
        for sx in (-1, 1):
            K = at(x, y, math.degrees(a), z0)
            bx(g["wood2"], (sx * (s__ / 2 - 0.05), -s__ / 2 - 0.014, s__ / 2), (0.10, 0.03, s__), M=K)
            bx(g["wood2"], (0, -s__ / 2 - 0.016, s__ / 2 + sx * (s__ / 2 - 0.05)), (s__, 0.034, 0.10), M=K)
    for x, y in ((-2.85, 3.9), (-3.35, 4.15), (2.95, 4.2)):
        cy(g["copper" if x > 0 else "steel"], (x, y, 0.45), 0.29, 0.88, 26)
        for z in (0.06, 0.32, 0.58, 0.85):
            cy(g["copper" if x > 0 else "steel"], (x, y, z), 0.305, 0.035, 26)
    for x, y, z0, z1 in ((-1.55, 3.05, 3.3, 5.55), (2.75, 0.25, 3.0, 5.55), (-2.75, 0.25, 3.6, 5.55)):
        for i in range(int((z1 - z0) / 0.095)):
            cy(g["iron"], (x, y, z0 + 0.095 * i), 0.036, 0.05, 8, rot=(math.pi / 2, 0, (i % 2) * math.pi / 2))
    # the crane: a rail, a trolley, two chains, a block and a hook
    X, Y, Z = HOOK
    bx(g["hazard"], (0.6, Y, 5.36), (14.0, 0.26, 0.34))
    bx(g["steel"], (X, Y, 5.10), (0.70, 0.46, 0.22))
    for sx in (-0.14, 0.14):
        for i in range(int((5.0 - Z - 0.55) / 0.10)):
            cy(g["iron"], (X + sx, Y, Z + 0.62 + 0.10 * i), 0.038, 0.05, 8, rot=(math.pi / 2, 0, (i % 2) * math.pi / 2))
    bx(g["hazard"], (X, Y, Z + 0.45), (0.40, 0.18, 0.34))
    for i in range(13):
        a, c_ = -0.9 + 0.30 * i, -0.9 + 0.30 * (i + 1)
        tube(g["steel"], (X + 0.14 * math.cos(a), Y, Z + 0.08 - 0.14 * math.sin(a) * -1 - 0.14), (X + 0.14 * math.cos(c_), Y, Z + 0.08 + 0.14 * math.sin(c_) - 0.14), 0.036, 10)
    tube(g["steel"], (X, Y, Z + 0.10), (X, Y, Z + 0.30), 0.04, 10)
    # the lever: a cast foot, a slot, a rod with a ball, two lamps
    lx, ly, lz = LEVER
    bx(g["shell"], (lx, ly, 0.42), (0.40, 0.44, 0.84))
    bx(g["steel"], (lx, ly, 0.86), (0.46, 0.50, 0.06))
    bx(g["dark"], (lx, ly, 0.895), (0.08, 0.36, 0.012))
    for sx in (-1, 1):
        ball(g["amber"], (lx + sx * 0.13, ly - 0.225, 0.70), 0.034)
    rod = S.Groups()
    tube(rod["chrome"], (0, 0, 0), (0, 0, 0.40), 0.020, 12)
    ball(rod["knob"], (0, 0, 0.42), 0.058, sub=3)
    M["knob"] = P("l-knob", "#E8902E", 0.25, noise=0.05, bump=0.0, coat=0.8)
    lev = group("lever", rod.flush("rod", M, bevel=dict(knob=0.0, chrome=0.0)).values(), (lx, ly, 0.82))
    keys(lev, "rotation_euler", [(0, 0.30), (b.lever - 4, 0.30), (b.lever, -0.95), (b.lever + 3, -0.85), (N, -0.85)], index=1)
    # ---- the tube the wrong man is in: a foot with lamps, glass, a cap, cables up into the dark
    ux, uy = TUBE
    for r_, z, h_ in ((0.78, 0.07, 0.14), (0.70, 0.19, 0.10), (0.70, 2.52, 0.10), (0.78, 2.66, 0.18), (0.50, 2.84, 0.18)):
        cy(g["steel" if r_ != 0.70 else "brass"], (ux, uy, z), r_, h_, 48)
    for i in range(16):
        a = 2 * math.pi * i / 16
        ball(g["amber"], (ux + 0.785 * math.cos(a), uy + 0.785 * math.sin(a), 0.075), 0.030)
        ball(g["amber"], (ux + 0.785 * math.cos(a), uy + 0.785 * math.sin(a), 2.66), 0.030)
    for i in range(5):
        a = 2 * math.pi * i / 5 + 0.3
        p0, p3 = Vector((ux + 0.3 * math.cos(a), uy + 0.3 * math.sin(a), 2.9)), Vector((ux + 1.1 * math.cos(a), uy + 0.7 * math.sin(a), 5.6))
        pts = [p0.lerp(p3, t) + Vector((0.28 * math.cos(a), 0.28 * math.sin(a), 0)) * math.sin(math.pi * t) for t in np.linspace(0, 1, 16)]
        for p_, q in zip(pts, pts[1:]):
            tube(g["rubber"], p_, q, 0.045, 10)
    bm = bmesh.new()  # (open ended, seen from outside only: the front half; its sides are thicker to look through, so they show)
    bmesh.ops.create_cone(bm, cap_ends=False, segments=64, radius1=0.62, radius2=0.62, depth=2.24, matrix=Matrix.Translation((ux, uy, 1.36)))
    gl = bpy.data.materials.new("l-tube")
    gl.use_nodes = True
    kit.tryset(gl, "surface_render_method", "BLENDED")
    Nn, L, node, F, ramp, mix = dress._n(gl)
    pb = Nn["Principled BSDF"]
    pb.inputs["Roughness"].default_value = 0.06
    pb.inputs["Emission Color"].default_value = kit.hexc("#BFE0FF")
    q = node("ShaderNodeSeparateXYZ", ((0, node("ShaderNodeTexCoord").outputs["Object"]),))
    nz = node("ShaderNodeTexNoise", (("Vector", node("ShaderNodeTexCoord").outputs["Object"]), ("Scale", 2.2), ("Detail", 4.0))).outputs["Fac"]
    fog = node("ShaderNodeValue").outputs[0]  # (his breath: from the fight on nobody can see in)
    keys(fog, "default_value", [(C["get"] - 6, 0.0), (C["get"] + 22, 0.35), (C["laser"], 0.86), (N, 0.86)])
    L.new(mix(fog, kit.hexc("#CFE6FF"), kit.hexc("#4A5C94")), pb.inputs["Base Color"])
    edge = F("POWER", node("ShaderNodeLayerWeight").outputs["Facing"], 3.0)
    L.new(F("MINIMUM", 1.0, F("ADD", F("ADD", 0.04, F("MULTIPLY", edge, 0.55)), F("MULTIPLY", fog, ramp(nz, 0.25, 0.6, 0.75, 1.0)))), pb.inputs["Alpha"])
    L.new(F("ADD", F("MULTIPLY", edge, 0.35), F("MULTIPLY", fog, 0.02)), pb.inputs["Emission Strength"])
    W.obj("b-tube-glass", bm, gl, smooth=True).visible_shadow = False
    tl = S.lamp_light((ux, uy - 0.1, 2.35), "#FFE2B8", 32, "tube-lamp", 0.25, False)
    keys(tl.data, "energy", [(C["get"], 32.0), (C["laser"], 5.0), (N, 5.0)])
    # ---- the doors: steel, ribbed. They hold, they bulge, they fly
    dx, dy = DOOR
    for sx in (-1, 1):
        q = S.Groups()
        bx(q["steel"], (0, 0, 1.53), (1.30, 0.09, 3.04))
        for z in (0.30, 1.05, 1.95, 2.75):
            bx(q["steel"], (0, -0.06, z), (1.28, 0.06, 0.14))
        for x in (-0.55, 0.0, 0.55):
            bx(q["steel"], (x, -0.055, 1.53), (0.09, 0.05, 3.0))
        for i in range(5):
            bx(q["hazard"], (0, -0.095, 0.62), (1.24, 0.012, 0.22))
        o = group(f"door{sx}", q.flush(f"dr{sx}", M).values(), (dx + sx * 0.655, dy, 0.0))
        o.rotation_mode = "XYZ"
        d0 = b.door
        P0 = Vector((dx + sx * 0.655, dy, 0.0))
        for f in range(d0 - 14, d0 + 40):
            t_ = f - d0
            if t_ < 0:  # (a knock: it jumps in its frame)
                q_ = max(0.0, 1 - abs(t_ + 7) / 3)
                o.location, o.rotation_euler = P0 + Vector((0, -0.10 * q_, 0)), (0.04 * q_, 0, 0)
            else:
                up = 0.36 * t_ * (1 - t_ / 20) if sx < 0 else 0.16 * t_ - 0.0125 * t_ * t_  # (the left one goes up over the camera: straight at it, it blacked out a frame)
                o.location = P0 + Vector((sx * (0.10 * t_ if t_ < 14 else 1.4 + 0.02 * (t_ - 14)), -0.27 * min(t_, 13), max(0.0, up)))
                o.rotation_euler = (1.62 * min(1.0, t_ / 13) ** 1.2, 0, -sx * 0.10 * min(t_, 13))
            o.keyframe_insert("location", frame=f)
            o.keyframe_insert("rotation_euler", frame=f)
    for sx in (-1, 1):
        bx(g["steel"], (dx + sx * 1.40, dy + 0.05, 1.6), (0.20, 0.5, 3.3))
    bx(g["steel"], (dx, dy + 0.05, 3.20), (3.0, 0.5, 0.24))
    bx(g["sky"], (dx, 16, 4), (26, 0.1, 14))
    M.update(far1=P("l-far1", "#26327A", 0.9, noise=0.3), far2=P("l-far2", "#1C2562", 0.9, noise=0.3), farw=mats.glow("l-farw", "#FFC66E", 1.5))
    for i, (x, w_, h_, roof_) in enumerate(((-3.6, 2.6, 2.7, 1), (-1.5, 1.7, 3.6, 0), (0.35, 2.1, 2.3, 1), (2.2, 1.9, 3.1, 0), (4.4, 2.8, 2.5, 1))):
        k_ = "far1" if i % 2 else "far2"
        bx(g[k_], (dx + x, 14.6 - 0.4 * (i % 2), h_ / 2), (w_, 1.2, h_))
        if roof_:  # (a saw-tooth roof)
            for j in range(3):
                bx(g[k_], (dx + x + (j - 1) * w_ / 3, 14.6 - 0.4 * (i % 2), h_), (w_ / 3 * 0.98, 1.2, w_ / 3 * 0.8), (0, math.radians(45), 0))
        else:
            cy(g[k_], (dx + x + 0.4, 14.7, h_ + 1.2), 0.17, 2.6, 16, 0.13)
        pillow(g["snow"], (dx + x, 14.6 - 0.4 * (i % 2) - 0.1, h_ + (0.22 if roof_ else 0.0)), (w_ + 0.1, 1.2, 0.16), i, None, (10, 4), edge=0.15)
        for j in range(int(w_ / 0.42)):
            for l_ in range(int(h_ / 0.8)):
                if rng.random() < 0.55:
                    bx(g["farw"], (dx + x - w_ / 2 + 0.3 + 0.42 * j, 13.98 - 0.4 * (i % 2), 0.7 + 0.72 * l_), (0.2, 0.02, 0.3))
    for i in range(9):  # a fence, bent in the middle where they came through
        x = dx - 3.4 + 0.85 * i
        if abs(x - dx) > 0.9:
            bx(g["iron"], (x, 11.6, 0.75), (0.06, 0.06, 1.5))
            for z in (0.45, 0.95, 1.4):
                bx(g["iron"], (x + 0.42, 11.6, z), (0.85, 0.025, 0.025))
            pillow(g["snow"], (x, 11.6, 1.5), (0.13, 0.13, 0.08), i, None, (5, 5), edge=0.05)
    sheet("yard", np.arange(dx - 7, dx + 7.1, 0.35), np.arange(6.7, 16.1, 0.35), lambda x, y: 0.10 * noise.noise(Vector((x * 0.5, y * 0.5, 2))) - 0.05, M["snow"])
    hl = W.light("SPOT", (dx + 0.2, 13.5, 2.4), (dx - 0.4, 2.0, 0.9), "#DCE8FF", 0.0, 0.5, "headlight", True)
    hl.data.spot_size, hl.data.spot_blend = math.radians(46), 0.5
    keys(hl.data, "energy", [(b.door - 1, 0.0), (b.door + 1, 1500.0), (N, 1500.0)])
    hl.data.specular_factor = 0.0  # (a white pool on the wet floor otherwise)
    # lamps that hang: iron shades, a warm bulb
    for i, (x, y, z) in enumerate(((-1.45, 1.9, 3.35), (2.95, 1.6, 3.5), (-3.9, 3.9, 3.2), (4.6, 3.6, 3.6))):
        tube(g["iron"], (x, y, z + 0.2), (x, y, 5.6), 0.016, 8)
        cy(g["shell"], (x, y, z + 0.10), 0.34, 0.24, 28, 0.08)
        ball(g["bulb"], (x, y, z - 0.03), 0.09)
        S.lamp_light((x, y, z - 0.18), "#FFC070", 105, f"hang{i}", 0.16, i == 0)
    g.flush("lair", M, bevel={k: 0.0 for k in ("fire", "ember", "amber", "dial", "bulb", "scope", "pane", "pane2", "pane3", "sky", "snow", "rubber", "brass", "copper", "chrome", "ice", "brick", "brick2", "dark", "red_wheel", "hazard", "iron")} | dict(steel=0.008, shell=0.03, wood=0.012), no_shadow=("fire", "ember", "amber", "dial", "bulb", "scope", "pane", "pane2", "sky", "ice"))
    for o in bpy.data.objects:
        if o.name.startswith("lair-") and o.name.split("-")[1].split(".")[0] in ("rubber", "copper", "brass", "chrome", "snow"):
            o.data.shade_auto_smooth(angle=0.7) if hasattr(o.data, "shade_auto_smooth") else o.data.shade_smooth()
    # ---- his own camera, there only while he turns away from it
    k = S.Groups()
    bx(k["shell"], (0, 0, 1.50), (0.34, 0.62, 0.36))
    bx(k["steel"], (0, 0, 1.70), (0.30, 0.56, 0.05))
    cy(k["steel"], (0, 0.42, 1.50), 0.11, 0.26, 24, rot=(math.pi / 2, 0, 0))
    cy(k["lens"], (0, 0.555, 1.50), 0.095, 0.02, 24, rot=(math.pi / 2, 0, 0))
    for sx in (-0.10, 0.14):
        cy(k["steel"], (0, sx, 1.86), 0.13, 0.05, 28, rot=(0, math.pi / 2, 0))
    ball(k["red_on"], (0.10, -0.32, 1.60), 0.026)
    bx(k["dial"], (-0.04, -0.315, 1.50), (0.20, 0.012, 0.15))
    cy(k["steel"], (0, 0, 1.22), 0.05, 0.24, 14)
    for a in (0.5, 2.6, 4.7):
        tube(k["steel"], (0, 0, 1.15), (0.44 * math.cos(a), 0.44 * math.sin(a), 0.02), 0.022, 10)
    cam_ = group("tvcam", k.flush("tc", M, bevel=dict(shell=0.02, lens=0.0, red_on=0.0, dial=0.0)).values(), (0.05, -1.05, 0.0))
    for q in cam_.children_recursive:
        step_(q, "hide_render", [(-5, True), (C["howout"], False), (C["how"] + 1, True)])
    # ---- the light: the moon from behind for the edges, the lamps, the fire
    W.light("AREA", (0.4, 5.6, 4.4), (0, 0, 1.0), "#7E9CFF", 420, 2.2, "back", False).data.specular_factor = 0.3
    W.light("AREA", (-4.0, -3.6, 3.2), (-0.4, 0, 1.2), "#FFC08A", 120, 3.0, "key", False).data.specular_factor = 0.2
    W.light("AREA", (4.6, -4.2, 2.8), (0, 0, 1.2), "#6A7CFF", 150, 4.0, "fill", False).data.specular_factor = 0.2
    W.light("AREA", (dx - 1.0, 1.4, 3.4), (dx, 5.2, 1.0), "#FFC89A", 90, 2.0, "door-key", False).data.specular_factor = 0.2
    for x, w_ in WIN[:2]:  # the moon in shafts through the tall windows
        l = W.light("SPOT", (x + 1.4, YB + 3.4, 7.0), (x - 1.0, 1.2, 0.0), "#8FAEFF", 1500, 0.35, f"moon{x}", True)
        l.data.spot_size, l.data.spot_blend = math.radians(24), 0.6
    kit.sky("#141A3E", "#101430", "#0A0D22", 0.5)
    kit.haze((0.6, 1.6, 3.0), (13.6, 9.0, 6.0), "#8C9AD8", 0.020, 0.45)
    return dict(cam=((-0.35, -3.5, 1.15), (0.15, 0.9, 1.55), 18), stand=(0, 0, 0), focus=(0, 0.2, 1.3), rim=dict(light="back", k=0.75, width=0.006), own="#3A3A68", fstop=3.2,
                keys=(("#FFC890", 24, -1), ("#7084FF", 14, 1.3, 0.4)), mote="#FFD9A8", flakes=0.0)


# ------------------------------------------------------------------ the lights and lines of one shot: cut.py calls fx(s) when its cards stand there, and what it makes goes with the shot
HOOK = Vector((0.42, 0.10, 3.55))
MEET = Vector((0.03, 1.44, 1.45))
MARKS = {}
shots = lambda: importlib.import_module(os.environ.get("SHOTS", "dshots"))  # (the film that is asking: the versus film stands in the same places)


def mark(s, who, name):
    """A drawn place of a card (scripts/doom_marks.mjs) in the set: f -> Vector, a finger's width in front of the card."""
    D = shots()
    if not MARKS:
        MARKS.update(json.load(open(os.path.join(D.DATA, f"{getattr(D, 'TAG', D.FILM)}.marks.json"))))
    c = next(k for k in s["cards"] if k["part"] == who)
    x, y, z, fa = D.card_pose(s, c)
    M = MARKS[name]

    def at_(f):
        X, Y = M["pts"][min(max(int(round(f)) - M["a"], 0), len(M["pts"]) - 1)]
        m = (*c["mv"](f), 0)[:3]
        u = D.U * c.get("big", 1)  # (a giant's card is that much bigger)
        return Vector((x + m[0] - math.sin(fa) * X * u + math.cos(fa) * 0.04, y + m[1] + math.cos(fa) * X * u + math.sin(fa) * 0.04, z + m[2] + 0.02 + Y * u))
    return at_


FAN = (15.0, 7.0, 0.0, -7.0, 25.0)  # how far apart five beams from five fingers go (degrees); the thumb's is the highest
PASS = (0.40, 0.72, 1.02, 1.98, 2.24)  # ... and how high they are where he leaps through them


def aim_(s, e):
    """An end of a beam: a mark ("who", "name"), "HOOK", a place, a function of the frame, or dict(aim=...)."""
    if callable(e):
        return e
    if e == "HOOK":
        return lambda f: HOOK
    if isinstance(e, dict):
        k, i = e["aim"], e.get("i", 0)
        if k == "g2":  # as the finger points, swept down over the man who bends away under them
            t, sh = mark(s, "doom", f"g2t{i}"), mark(s, "doom", "g2s")
            tip = mark(s, "doom", "g2t1")

            def far(f):
                p, a = t(f), tip(f) - sh(f)
                w = math.atan2(a.z, a.x) + math.radians(FAN[i])
                return Vector((3.7, p.y + 0.24, max(0.02, p.z + (3.7 - p.x) * math.tan(w))))
            return far
        if k == "g3a":
            return lambda f: Vector((-1.10, 0.48, 1.45 + 0.03 * (i - 2)))
        if k == "g3b":
            p = Vector((-1.10, 0.48, 1.45 + 0.03 * (i - 2)))
            g = (PASS[i] - p.z) / (0.62 - p.x)
            far = min(3.3, p.x - (p.z - 0.02) / g) if g < 0 else 3.3
            return lambda f: Vector((far, 0.56, p.z + g * (far - p.x) + (0.02 * math.sin(f * 1.7 + i) if far == 3.3 else 0.0)))
        if k == "plate":
            m = mark(s, "spidey", "n3s")
            return lambda f: m(f) + PLATE_N * 0.075 + PLATE_D + Vector((0, 0, 0.12))
        if k == "meet":
            return lambda f: MEET + Vector((0.05 * math.sin(f * 1.1), 0, 0.02 * math.sin(f * 1.7)))
        if k == "sky":  # a place in the PICTURE: (frame, how far from its left, from its top, how many metres away)
            D = shots()

            def out(f):
                (u, v, d), ks = e["keys"][-1][1:], e["keys"]
                for (a, *p), (q, *w) in zip(ks, ks[1:]):
                    if f <= q:
                        t = max(0.0, (f - a) / (q - a))
                        u, v = (m + (n - m) * t for m, n in zip(p[:2], w[:2]))
                        d = 1 / (1 / p[2] + (1 / w[2] - 1 / p[2]) * t)  # (it comes at one speed on the screen)
                        break
                P, l, lens, roll = D.cam_at(s, f)
                r, up, fw = (Vector(n) for n in D.basis(P, l, roll))
                h = 12.0 / lens  # half the picture's height, one metre away
                return Vector(P) + (fw + r * ((u - 0.5) * 2 * h * 9 / 16) + up * ((0.5 - v) * 2 * h)) * d
            return out
        raise KeyError(k)
    if isinstance(e[0], str):
        return mark(s, *e)
    return lambda f: Vector(e)


PLATE_N = Vector((-math.cos(math.radians(38)), -math.sin(math.radians(38)), 0.0))  # which way the sheet of steel looks
PLATE_D = Vector((-0.05, -0.05, -0.50))  # (he holds it near its top edge and looks over it)


def line(name, frm, to, a, z, r=0.007, col="#F2F6FF", k=1.5, grow=3, drop=0):
    """A web: it shoots out of the hand, and it is taut."""
    o = _unit("b-web-" + name, mats.glow("b-web-" + name, col, k), seg=8)
    for f in range(a - 1, z + 2):
        p, q = frm(f), to(f)
        d = q - p
        t = min(1.0, max(0.0, (f - a + 1) / grow))
        o.location, o.rotation_quaternion = p, d.to_track_quat("Z", "Y")
        o.scale = (r, r, d.length * t) if a <= f <= z - drop else (0, 0, 0)
        for pth in ("location", "rotation_quaternion", "scale"):
            o.keyframe_insert(pth, frame=f)


def flames(name, feet, a, z, r=0.026, ln=0.42, watts=7):
    """What he flies on: a hot tongue of green under each boot, always moving, and its light on what is below him."""
    hot, body = mats.glow("b-jh-" + name, DOOM[0], 9.0), aura("b-jb-" + name, DOOM[1], 3.0, 1.5)[0]
    wide = aura("b-jw-" + name, DOOM[2], 1.1, 5.0)[0]
    O = [(_unit(f"b-{name}-{i}{j}", m, kind="drop" if j < 2 else "ball"), i, w, h) for i in range(len(feet)) for j, (m, w, h) in enumerate(((hot, 0.42, 0.34), (body, 1.15, 0.80), (wide, 3.6, 1.3)))]
    l = W.light("POINT", (0, 0, 0), (0, 0, -1), DOOM[1], 0.0, 0.12, f"b-{name}-L", False)
    for f in range(a - 1, z + 2):
        P = [q(f) for q in feet]
        on = a - 1 <= f <= z
        for o, i, w, h in O:
            fl = 1 + 0.16 * math.sin(f * 2.9 + i * 2) + 0.10 * math.sin(f * 5.3 + i)
            hh = ln * h * fl / 2
            o.location, o.scale = P[i] + Vector((0.012 * math.sin(f * 1.9 + i), 0.0, -hh * 0.92)), (r * w * (2 - fl), r * w * (2 - fl), hh) if on else (0, 0, 0)
            o.keyframe_insert("location", frame=f)
            o.keyframe_insert("scale", frame=f)
        l.location, l.data.energy = sum(P, Vector()) / len(P) + Vector((0, -0.12, -0.35)), watts * (1 + 0.18 * math.sin(f * 2.3)) if on else 0.0
        l.keyframe_insert("location", frame=f)
        l.data.keyframe_insert("energy", frame=f)


def fx(s):
    for e in s.get("fx", ()):
        k, a, z, name = e["kind"], e["a"], e["z"], e.get("name", s["n"])
        if k == "beam":
            p, q = aim_(s, e["frm"]), aim_(s, e["to"])
            beam(name, lambda f, p=p, q=q: (p(f), q(f)), a, z, **{n: e[n] for n in ("r", "col", "watts", "grow", "fade", "wob", "lights", "off", "heat", "ends", "wind") if n in e})
        elif k == "ball":
            spark_ball(name, aim_(s, e["at"]), a, z, e["r"], e.get("col", DOOM), e["watts"])
        elif k == "web":
            line(name, aim_(s, e["frm"]), aim_(s, e["to"]), a, z, **{n: e[n] for n in ("r", "grow", "drop") if n in e})
        elif k == "jets":
            flames(s["n"] + "-j", [mark(s, e["who"], s["n"] + g) for g in ("legR", "legL")], a, z, e["r"], e["ln"])
        elif k == "trail":  # far away: a green line on the sky behind him
            c = next(q for q in s["cards"] if q["part"] == e["who"])
            at_ = lambda f, c=c: Vector(c["at"][:2] + (c["z"],)) + Vector(c["mv"](f)) + Vector((0, 0.2, 0.7))
            beam(name + "-t", lambda f: (at_(f), at_(f - 9)), a, z, r=0.07, watts=0, grow=1, lights=False, wob=0.2)
        elif k in ("flood", "glow"):  # a light from somewhere the picture does not show
            l = W.light("AREA", e["at"], (s["look"][0], s["look"][1], s["look"][2]), DOOM[1], 1.0, 0.7, f"b-{name}", False)
            n = z - a
            for f, v in ((a - 1, 420), (a + 2, 420), (a + 7, 190), (z + 1, 90)) if k == "flood" else ((a - 1, 0), (a, 0), (a + n - 2, 420), (z + 1, 700)):
                l.data.energy = v
                l.data.keyframe_insert("energy", frame=f)
        elif k == "plate":
            m = mark(s, e["who"], e["mark"])
            bm = bmesh.new()
            bx(bm, (0, 0, 0), (0.80, 0.045, 1.05))
            for u in range(7):
                for w_ in (-1, 1):
                    ball(bm, (w_ * 0.36, -0.026, -0.46 + u * 0.153), 0.017)
            for u in (-0.21, 0.0, 0.21):
                for w_ in (-1, 1):
                    ball(bm, (u, -0.026, w_ * 0.48), 0.017)
            o = W.obj("b-plate", bm, hot_plate("b-hot-steel", "#5E6880", DOOM[1], [(a, 0.0), (b.beam + 1, 0.0), (b.beam + 5, 3.0), (z, 11.0)], (0, -0.03, 0.10), 0.36), smooth=False)
            for f in range(a - 1, z + 2):
                j = 0.006 * math.sin(f * 2.9) if f > b.beam else 0.0
                o.location, o.rotation_euler = m(f) + PLATE_D + Vector((0, 0, 0.02 + j)), (0, math.radians(3.0 + 40 * j), math.atan2(PLATE_N.y, PLATE_N.x) + math.pi / 2)
                o.keyframe_insert("location", frame=f)
                o.keyframe_insert("rotation_euler", frame=f)
        elif k != "cut":
            raise KeyError(k)


# ------------------------------------------------------------------ over the roofs
CHIM = (0.0, 0.0, 2.06, 1.62, 1.25)  # the chimney he goes down: its middle, how high its rim is, how wide, how deep


def roofs():
    begin()
    t = TIMES["snow"]
    rng = np.random.default_rng(77)
    M = stuff(t)
    M.update(glassy=mats.glow("r-glass", "#FFB45E", 1.35), glassd=mats.glow("r-glassd", "#D9803E", 0.75), soot=P("r-soot", "#17131C", 0.95, noise=0.3), ember=mats.glow("r-ember", "#FF7A2A", 5.0), copper=snowy(dress.worn("r-copper", "#4E9A8E", "#8CC8BC", 0.5, 0.5, scuff=0.4, dirt="#2A3A44")), metal=snowy(dress.worn("r-metal", "#6C7490", "#A8B4CC", 0.5, 0.5, scuff=0.5)), moon=None)
    g = S.Groups()
    cx_, cy_, H, W_, D = CHIM
    # ---- the flat piece of roof he lands on: deep snow, a parapet, a hatch, pipes with little hats
    def deep(x, y):
        r = max(abs(x - cx_) / (W_ / 2), abs(y - cy_) / (D / 2))
        return 0.10 + 0.10 * noise.noise(Vector((x * 0.5, y * 0.5, 3))) + 0.03 * noise.noise(Vector((x * 1.9, y * 1.9, 9))) + 0.20 * math.exp(-max(0.0, r - 1.0) * 3.2)
    sheet("snow-roof", np.arange(-7, 7.05, 0.09), np.arange(-6.5, 5.05, 0.09), deep, M["snow"])
    bx(g["brick3"], (0, 5.2, 0.35), (14.4, 0.36, 0.9))
    pillow(g["snow"], (0, 5.2, 0.86), (14.5, 0.5, 0.20), 5, None, (70, 5))
    for x, y, h, r in ((-1.95, 1.7, 1.15, 0.15), (-2.35, 2.2, 0.80, 0.11), (2.15, 1.9, 0.95, 0.13), (3.4, 3.2, 1.25, 0.16)):
        cy(g["metal"], (x, y, h / 2), r, h, 22)
        cy(g["metal"], (x, y, h + 0.16), r * 1.9, 0.14, 24, 0.03)
        for a in (0.5, 2.6, 4.7):
            tube(g["metal"], (x + r * 0.9 * math.cos(a), y + r * 0.9 * math.sin(a), h - 0.02), (x + r * 1.2 * math.cos(a), y + r * 1.2 * math.sin(a), h + 0.12), 0.012, 6)
        lumps(g["snow"], [(x, y, h + 0.24, r * 1.25)], x)
    # ---- the chimney: brick courses, a stone rim with a mouth, soot, snow on the rim and icicles, embers far down
    z = 0.0
    while z < H - 0.16:
        for sy in (-1, 1):
            bx(g["brick"], (cx_, cy_ + sy * (D / 2 - 0.09), z + 0.2), (W_, 0.18, 0.40))
        for sx in (-1, 1):
            bx(g["brick"], (cx_ + sx * (W_ / 2 - 0.09), cy_, z + 0.2), (0.18, D - 0.36, 0.40))
        z += 0.40
    for k, (zz, over, hh) in enumerate(((H - 0.34, 0.07, 0.12), (H - 0.21, 0.13, 0.10), (H - 0.08, 0.17, 0.16))):  # (its head: three courses, each a little wider)
        m_ = "brick2" if k < 2 else "stone"
        for sy in (-1, 1):
            bx(g[m_], (cx_, cy_ + sy * (D / 2 - 0.09 + over / 2), zz), (W_ + 2 * over, 0.18 + over, hh))
        for sx in (-1, 1):
            bx(g[m_], (cx_ + sx * (W_ / 2 - 0.09 + over / 2), cy_, zz), (0.18 + over, D - 0.36, hh))
    for sy in (-1, 1):
        pillow(g["snow"], (cx_, cy_ + sy * (D / 2 - 0.02), H + 0.03), (W_ + 0.32, 0.30, 0.13), sy, None, (26, 5), edge=0.10)
        bx(g["soot"], (cx_, cy_ + sy * (D / 2 - 0.185), H - 1.6), (W_ - 0.36, 0.012, 3.1))
    for sx in (-1, 1):
        pillow(g["snow"], (cx_ + sx * (W_ / 2 - 0.02), cy_, H + 0.03), (0.30, D - 0.3, 0.13), sx + 7, None, (5, 14), edge=0.10)
        bx(g["soot"], (cx_ + sx * (W_ / 2 - 0.185), cy_, H - 1.6), (0.012, D - 0.36, 3.1))
    for i in range(24):  # icicles under the rim
        x = cx_ - W_ / 2 - 0.10 + (W_ + 0.2) * i / 23
        h = 0.05 + 0.16 * rng.random() ** 2
        cy(g["ice"], (x, cy_ - D / 2 - 0.13, H - 0.17 - h / 2), 0.004, h, 8, 0.016)
    M["ice"] = P("r-ice", "#DDEBFF", 0.08, noise=0.05, bump=0.0, coat=1.0)
    for i in range(24):
        ball(g["ember"], (cx_ + rng.uniform(-0.55, 0.55), cy_ + rng.uniform(-0.38, 0.38), H - 3.0), rng.uniform(0.06, 0.14), sub=1)
    S.lamp_light((cx_, cy_, H - 1.5), "#FF8A3A", 60, "down-there", 0.5, False)
    # ---- the factory behind: saw teeth of lit glass, snow on their backs, two stacks, a tank on legs
    for j in range(6):
        y0 = 7.0 + 4.2 * j
        for x0, x1 in ((-17, -0.6), (0.6, 17)):
            zt = -1.2
            for i in range(int((x1 - x0) / 1.2)):
                xa = x0 + 1.2 * i
                bx(g["glassy" if (i * 7 + j * 3) % 5 else "glassd"], (xa + 0.6, y0, zt + 1.15), (1.10, 0.03, 1.9), (-0.20, 0, 0))
                bx(g["iron"], (xa, y0 - 0.03, zt + 1.15), (0.09, 0.08, 2.0), (-0.20, 0, 0))
                for q in (-0.45, 0.2, 0.85):
                    bx(g["iron"], (xa + 0.6, y0 - 0.03 - 0.20 * q, zt + 1.15 + q), (1.2, 0.06, 0.045))
            bx(g["iron"], ((x0 + x1) / 2, y0 - 0.22, zt + 2.16), (x1 - x0, 0.20, 0.14))
            pillow(g["snow"], ((x0 + x1) / 2, y0 + 1.75, zt + 1.02), (x1 - x0, 4.3, 0.24), j * 2 + x0, Matrix.Translation(((x0 + x1) / 2, y0 + 1.75, zt + 1.02)) @ Matrix.Rotation(-0.50, 4, "X") @ Matrix.Translation((-(x0 + x1) / 2, -y0 - 1.75, -zt - 1.02)), (26, 9))
    for x, y, h, r in ((-6.4, 12.5, 11.0, 0.95), (7.6, 17.0, 14.0, 1.1)):
        cy(g["brick2"], (x, y, h / 2 - 1), r * 1.12, h, 30, r * 0.82)
        for q in (h - 1.05, h - 1.9):
            cy(g["brick3"], (x, y, q), r * 0.98, 0.28, 30)
        ball(g["b2"], (x, y - r * 0.9, h - 1.45), 0.09)
    As_ = As(g)
    import iplaces
    iplaces.tank(As_, -5.0, 7.2, 1.2)
    lumps(g["snow"], [(-5.0, 7.2, 4.35, 0.50), (-5.35, 7.0, 4.05, 0.4), (-4.6, 7.0, 4.05, 0.4)], 4)
    for i in range(16):
        ball(g["b1" if i % 2 else "b3"], (-6.9 + 0.92 * i, 5.0, 1.42 - 0.28 * math.sin(math.pi * ((i * 0.92) % 4.6) / 4.6)), 0.045, sub=2)
    for x in (-6.9, -2.3, 2.3, 6.9):
        tube(g["iron"], (x, 5.05, 0.8), (x, 5.05, 1.46), 0.03, 8)
    none = {k: 0.0 for k in ("snow", "iron", "ice", "ember", "glassy", "glassd", "b1", "b2", "b3", "b4", "soot", "metal", "wood", "brick2", "brick3")}
    out = g.flush("rf", M, bevel=dict(none, brick=0.0, stone=0.02), no_shadow=("glassy", "glassd", "ember", "b1", "b2", "b3", "b4", "ice"))
    out["snow"].data.shade_smooth()
    town(M, t, rng, 34, 11, z0=-22)
    # smoke that stands over the far stacks, the moon, and the light
    import iset
    iset.sheets("b-smoke", [(-6.2, 12.6, 9.9, 3.4, 5.2), (7.9, 17.2, 12.9, 4.4, 6.4), (-20, 60, 6, 40, 13), (24, 70, 4, 46, 14)], "#8E9AD8", "#36407E")
    m = bpy.data.materials.new("r-moon")
    m.use_nodes = True
    Nn, L, node, F, ramp, mix = dress._n(m)
    Nn.clear()
    nz = node("ShaderNodeTexNoise", (("Vector", node("ShaderNodeTexCoord").outputs["Object"]), ("Scale", 0.17), ("Detail", 5.0))).outputs["Fac"]
    L.new(node("ShaderNodeEmission", ((0, mix(ramp(nz, 0.42, 0.62), kit.hexc("#FFF6E0"), kit.hexc("#C9D0EE"))), (1, 1.5))).outputs[0], node("ShaderNodeOutputMaterial").inputs[0])
    bm = bmesh.new()
    ball(bm, (0, 0, 0), 8.2, sub=5)
    o = W.obj("b-moon", bm, m, smooth=True)
    o.location, o.visible_shadow = MOON, False
    bm = bmesh.new()
    bmesh.ops.create_circle(bm, cap_ends=True, segments=64, radius=21, matrix=Matrix.Rotation(math.pi / 2, 4, "X"))
    h = bpy.data.materials.new("r-halo")
    h.use_nodes = True
    kit.tryset(h, "surface_render_method", "BLENDED")
    Nn, L, node, F, ramp, mix = dress._n(h)
    Nn.clear()
    r = node("ShaderNodeVectorMath", ((0, node("ShaderNodeTexCoord").outputs["Object"]),), operation="LENGTH").outputs["Value"]
    L.new(node("ShaderNodeMixShader", ((0, F("MULTIPLY", F("POWER", ramp(r, 21.0, 7.0), 2.4), 0.55)), (1, node("ShaderNodeBsdfTransparent").outputs[0]), (2, node("ShaderNodeEmission", ((0, kit.hexc("#B8C4FF")), (1, 1.0))).outputs[0]))).outputs[0], node("ShaderNodeOutputMaterial").inputs[0])
    o = W.obj("b-halo", bm, h)
    o.location, o.visible_shadow = Vector(MOON) + Vector((0, 6, 0)), False
    W.light("SUN", Vector(MOON), (0, 0, 0), "#A9BEFF", 2.6, 0.03, "back", True)
    W.light("AREA", (-3.8, -4.4, 4.4), (0, 0, 1.8), "#FFC08A", 210, 3.2, "key", False).data.specular_factor = 0.2
    W.light("AREA", (4.4, -4.2, 3.0), (0, 0, 1.8), "#6F88FF", 170, 3.6, "fill", False).data.specular_factor = 0.2
    dress.photo_sky(HDR, *t["sky"], turn=30, k=t["sky_k"], light=t["light"], sun=Vector(MOON).normalized(), glow=t["glow"], glow_k=t["glow_k"], lift=1.6)
    return dict(cam=((-0.6, -4.2, 3.4), (0.0, 0.4, 2.3), 20), stand=(0, 0, 0), focus=(0, 0, 2.4), rim=dict(light="back", k=0.8, width=0.006), own="#3E4A96", fstop=4.0,
                keys=(("#FFC896", 22, -1), ("#7A92FF", 16, 1.3, 0.4)), mote="#FFFFFF", flakes=0.8)


MOON = (9.5, 82.0, 33.0)
S.SETS.update(snow=lambda: street("snow"), day=lambda: street("day"), shop=shop, home=home, lair=lair, roofs=roofs)
