# The street of the Superior Iron Man Short: the top of a steep San Francisco hill. Blender axes: x right, y away from the camera (down the
# hill to the bay), z up; people stand near (0, 0) on the flat crossing. Tall narrow wooden houses in coral, mustard, sage and rose step down
# both sides, a cable car climbs its rails, the bay and a red bridge stand out of the fog at the bottom. His white and blue are kept off it.
# One place, three lights (TIME): "noon" while the app is free, "gold" when the bill comes, "night" for the end.
# A look still: blender -b --factory-startup -P blender/ironman/ilook.py -- <noon|gold|night> <out.png> [take | -] [scale] [samples] [view]
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector, noise

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", d) for d in ("spider", "doom", "looktest", "lib")]
import dress
import kit
import mats
import sets as S
import world as W
from sets import at, ball, bx, cy, tube

FX = 5.2  # the house fronts stand this far from the middle of the road
ROAD = 3.5  # half the road
WATER = -14.5

TIMES = dict(
    noon=dict(sun=(-0.44, 0.45, 0.78), sun_c="#FFE9C8", sun_k=6.6, key="#FFE6C6", key_w=430, fill="#8FC0FF", fill_w=90, sky=("#D6EBFB", "#5AA6F2", "#1450C4", "#FFFFFF", "#AFC4E2"), glow="#FFF1CF", glow_k=0.25, air="#BBD9F2", haze="#DCEBFA", lamps=0.0, win=0.0, fog=("#FFFFFF", "#B9CCE6"), sky_k=1.0, light=0.85),
    gold=dict(sun=(-0.80, 0.52, 0.30), sun_c="#FF9A48", sun_k=6.8, key="#FFB27A", key_w=170, fill="#7A78FF", fill_w=120, sky=("#FFC27A", "#F08A6A", "#4A4AA8", "#FFE0AE", "#9A5E8E"), glow="#FFD08A", glow_k=0.5, air="#E8A488", haze="#FFC49A", lamps=0.6, win=1.4, fog=("#FFD6A6", "#C07E92"), sky_k=0.95, light=0.8),
    night=dict(sun=(-0.60, 0.50, 0.62), sun_c="#9DBBFF", sun_k=2.8, key="#FFC58E", key_w=330, fill="#5A74E8", fill_w=230, sky=("#6070BC", "#35418E", "#18205A", "#6E7CB8", "#1E2654"), glow="#A8BCFF", glow_k=0.2, air="#33407C", haze="#5E70B4", lamps=1.0, win=3.4, fog=("#97A5DC", "#465298"), sky_k=1.1, light=1.0),
)


def gz(y):
    """How high the street is: flat on the crossing, over a rounded crest, then down the hill; flat again along the water."""
    t = max(0.0, min(y, 78.0) - 1.6)
    return -0.185 * (t - 2.6 * (1 - math.exp(-t / 2.6)))


def lie(x, y, deg=0.0, up=0.0):
    """A place ON the street, tipped with the hill."""
    s = math.atan2(gz(y + 0.6) - gz(y - 0.6), 1.2)
    return Matrix.Translation((x, y, gz(y) + up)) @ Matrix.Rotation(s, 4, "X") @ Matrix.Rotation(math.radians(deg), 4, "Z")


# ------------------------------------------------------------------ surfaces
def clap(name, col, edge="#F4E6CC"):
    """Painted boards on a wooden house: a shadow under every board, each board its own tone, the paint thin at the edges, rain marks."""
    m = dress.worn(name, col, edge, 0.62, scuff=0.32, scale=3.0, dirt="#3A2A2C")
    N, L, node, F, ramp, mix = dress._n(m)
    p = N["Principled BSDF"]
    pos = node("ShaderNodeSeparateXYZ", ((0, node("ShaderNodeTexCoord").outputs["Object"]),))
    b = F("DIVIDE", pos.outputs["Z"], 0.17)
    fr = F("FRACT", b)
    tone = node("ShaderNodeTexWhiteNoise", (("W", F("FLOOR", b)),), noise_dimensions="1D").outputs["Value"]
    src = p.inputs["Base Color"].links[0].from_socket
    k = F("MULTIPLY", F("ADD", 0.86, F("MULTIPLY", tone, 0.2)), ramp(fr, 1.0, 0.80, 0.52, 1.0))
    L.new(mix(1.0, src, node("ShaderNodeCombineColor", ((0, k), (1, k), (2, k))).outputs[0], "MULTIPLY"), p.inputs["Base Color"])
    was = p.inputs["Normal"].links[0].from_socket if p.inputs["Normal"].links else None
    bump = node("ShaderNodeBump", (("Strength", 0.7), ("Distance", 0.03), ("Height", F("SUBTRACT", 1.0, fr))))
    if was is not None:
        L.new(was, bump.inputs["Normal"])
    L.new(bump.outputs[0], p.inputs["Normal"])
    return m


def asphalt():
    """A worn city road: the grain of real ground, tar lines in its cracks, two paler tracks where wheels run, an oil stain here and there."""
    m = kit.ph("i-road", "dirt_floor", "#5A5862", 0.85, 0.9, 0.86, 1.0)
    N, L, node, F, ramp, mix = dress._n(m)
    p = next(n for n in N if n.type == "BSDF_PRINCIPLED")
    pos = node("ShaderNodeTexCoord").outputs["Object"]
    q = node("ShaderNodeSeparateXYZ", ((0, pos),))
    wob = node("ShaderNodeTexNoise", (("Vector", pos), ("Scale", 0.8), ("Detail", 4.0))).outputs["Color"]
    v = node("ShaderNodeVectorMath", ((0, pos), (1, node("ShaderNodeVectorMath", ((0, wob), (1, (1.3, 1.3, 0.0))), operation="MULTIPLY").outputs[0])), operation="ADD").outputs[0]
    cr = node("ShaderNodeTexVoronoi", (("Vector", v), ("Scale", 0.27)), feature="DISTANCE_TO_EDGE").outputs["Distance"]
    src = p.inputs["Base Color"].links[0].from_socket
    track = F("MULTIPLY", ramp(F("ABSOLUTE", F("SUBTRACT", F("ABSOLUTE", F("SUBTRACT", F("ABSOLUTE", q.outputs["X"]), 1.75)), 0.72)), 0.42, 0.05), 0.28)
    c = mix(track, src, kit.hexc("#8B8790"))
    oil = node("ShaderNodeTexNoise", (("Vector", pos), ("Scale", 0.55), ("Detail", 3.0))).outputs["Fac"]
    c = mix(ramp(oil, 0.64, 0.78, 0.0, 0.32), c, kit.hexc("#26242C"))
    c = mix(ramp(cr, 0.0095, 0.004, 0.0, 0.7), c, kit.hexc("#1D1B22"))
    v2 = node("ShaderNodeTexVoronoi", (("Vector", pos), ("Scale", 34.0)))
    tone = node("ShaderNodeSeparateColor", ((0, v2.outputs["Color"]),)).outputs
    stone = F("MULTIPLY", ramp(v2.outputs["Distance"], 0.42, 0.22), F("GREATER_THAN", tone[1], 0.45))
    c = mix(F("MULTIPLY", stone, 0.42), c, mix(tone[0], kit.hexc("#34313A"), kit.hexc("#A49C98")))
    L.new(c, p.inputs["Base Color"])
    was = p.inputs["Normal"].links[0].from_socket
    L.new(node("ShaderNodeBump", (("Strength", 0.45), ("Distance", 0.012), ("Height", stone), ("Normal", was))).outputs[0], p.inputs["Normal"])
    return m


def hills(name, x0, x1, y, h, seed, m, deep=170.0, nx=150, ny=20):
    """Bare round hills across the bay: no crags, folds that run down to the water."""
    P = lambda x, y_, k, q=0.0: noise.noise(Vector((x * k + seed, y_ * k, q)))
    bm = bmesh.new()
    V = []
    for j in range(ny + 1):
        u = j / ny
        row = []
        for i in range(nx + 1):
            x, yy = x0 + (x1 - x0) * i / nx, y + deep * u
            up = math.sin(math.pi * 0.5 * min(1.0, u * 1.25)) ** 1.1 * min(1.0, 5 * i / nx, 5 * (1 - i / nx))
            row.append(bm.verts.new((x, yy, WATER - 1 + h * up * (0.55 + 0.55 * P(x, 0, 0.0045) + 0.22 * P(x, yy, 0.013, 3) - 0.10 * abs(P(x, yy, 0.03, 7))))))
        V.append(row)
    for a, b in zip(V, V[1:]):
        for i in range(nx):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    W.obj(name, bm, m, smooth=True)


def leafy(name, a, b):
    m, p, (N, L, node, F, ramp, mix) = dress.new(name)
    pos = node("ShaderNodeTexCoord").outputs["Object"]
    v = node("ShaderNodeTexVoronoi", (("Vector", pos), ("Scale", 9.0)))
    n1 = node("ShaderNodeTexNoise", (("Vector", pos), ("Scale", 1.6), ("Detail", 4.0))).outputs["Fac"]
    L.new(mix(F("ADD", F("MULTIPLY", ramp(n1, 0.35, 0.65), 0.6), F("MULTIPLY", node("ShaderNodeSeparateColor", ((0, v.outputs["Color"]),)).outputs[0], 0.4)), kit.hexc(a), kit.hexc(b)), p.inputs["Base Color"])
    L.new(node("ShaderNodeBump", (("Strength", 0.9), ("Distance", 0.09), ("Height", F("SUBTRACT", 1.0, v.outputs["Distance"])))).outputs[0], p.inputs["Normal"])
    p.inputs["Roughness"].default_value = 0.75
    return m


def sheets(name, spots, lit, shade):
    """Fog and clouds near enough to stand in the picture: a sheet each, its edge and its shade made by noise. spots: (x, y, z, wide, high)."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    kit.tryset(m, "surface_render_method", "BLENDED")
    N, L, node, F, ramp, mix = dress._n(m)
    N.remove(N["Principled BSDF"])
    a = node("ShaderNodeSeparateXYZ", ((0, node("ShaderNodeUVMap", uv_map="at").outputs[0]),))
    puff = node("ShaderNodeUVMap", uv_map="puff").outputs[0]
    fbm = lambda s: F("SUBTRACT", node("ShaderNodeTexNoise", (("Vector", puff), ("Scale", s), ("Detail", 9.0), ("Roughness", 0.56))).outputs["Fac"], 0.5)
    sx, sy = F("MULTIPLY", F("ABSOLUTE", F("SUBTRACT", a.outputs[0], 0.5)), 2.0), F("MULTIPLY", F("ABSOLUTE", F("SUBTRACT", a.outputs[1], 0.40)), 1.75)
    d = F("SUBTRACT", 0.82, F("SQRT", F("ADD", F("POWER", sx, 2.6), F("POWER", sy, 2.0))))
    alpha = ramp(F("ADD", d, F("MULTIPLY", fbm(2.2), 1.7)), 0.02, 0.46)
    c = mix(ramp(F("ADD", a.outputs[1], F("MULTIPLY", fbm(3.4), 1.4)), 0.1, 0.66), kit.hexc(shade), kit.hexc(lit))
    em = node("ShaderNodeEmission", ((0, c),)).outputs[0]
    L.new(node("ShaderNodeMixShader", ((0, alpha), (1, node("ShaderNodeBsdfTransparent").outputs[0]), (2, em))).outputs[0], next(n for n in N if n.type == "OUTPUT_MATERIAL").inputs["Surface"])
    bm = bmesh.new()
    l1, l2 = bm.loops.layers.uv.new("at"), bm.loops.layers.uv.new("puff")
    for i, (x, y, z, w, h) in enumerate(spots):
        q = [(-0.5, 0, 0, 0), (0.5, 0, 1, 0), (0.5, 1, 1, 1), (-0.5, 1, 0, 1)]
        f = bm.faces.new([bm.verts.new((x + u * w, y, z + v * h)) for u, v, _, _ in q])
        for lp, (_, _, u, v) in zip(f.loops, q):
            lp[l1].uv, lp[l2].uv = (u, v), (u * w / h * 0.8 + 3.7 * i, v * 0.8 + 1.3 * i)
    W.obj(name, bm, m).visible_shadow = False


# ------------------------------------------------------------------ pieces
def prism(bm, pts, z0, z1, M):
    lo, hi = ([bm.verts.new(M @ Vector((x, y, z))) for x, y in pts] for z in (z0, z1))
    n = len(pts)
    bm.faces.new(hi)
    bm.faces.new(lo[::-1])
    for i in range(n):
        bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))


def window(g, M, x, z, w, h, rng, sill=True):
    """A tall sash window in its frame: glass (some with a blind or a lamp behind), a meeting rail, a hood, a sill."""
    bx(g["trim"], (x, -0.04, z), (w + 0.2, 0.1, h + 0.2), M=M)
    bx(g["lit" if rng.random() < 0.45 else "pane"], (x, -0.085, z), (w, 0.03, h), M=M)
    if rng.random() < 0.6:
        k = rng.uniform(0.25, 0.6) * h
        bx(g["blind"], (x, -0.103, z + h / 2 - k / 2), (w, 0.012, k), M=M)
    bx(g["trim"], (x, -0.12, z + 0.02), (w, 0.04, 0.06), M=M)
    bx(g["trim"], (x, -0.12, z + h / 2 + 0.17), (w + 0.34, 0.24, 0.12), M=M)
    if sill:
        bx(g["trim"], (x, -0.12, z - h / 2 - 0.13), (w + 0.3, 0.24, 0.09), M=M)


def house(g, M, w, n, c, rng, top="gable", flip=1):
    """A painted wooden house standing on the hill, its front along M's x, facing M's -y: a garage and a stair at the street, a bay with angled
    sides running up it, a cornice on brackets, a gable or a false front. c: which paint."""
    G, H = 2.9, 2.9 + 3.0 * n
    wall, two = g[c], g[c + "2"]
    bx(wall, (0, 5.0, H / 2 - 0.9), (w - 0.05, 10.0, H + 1.8), M=M)
    bx(g["stone"], (0, 4.96, -0.62), (w, 10.0, 1.6), M=M)
    xg, xd, xb = -flip * w * 0.21, flip * w * 0.30, -flip * w * 0.19
    # the garage: a frame, a door of sunk panels, a lamp
    bx(g["trim"], (xg, -0.05, 1.15), (2.72, 0.14, 2.5), M=M)
    bx(g["door"], (xg, -0.10, 1.10), (2.4, 0.08, 2.2), M=M)
    for i in range(4):
        for j in range(4):
            bx(two if j < 3 else g["pane"], (xg - 0.87 + 0.58 * i, -0.15, 0.34 + 0.53 * j), (0.46, 0.03, 0.39), M=M)
    # the stair up to the door, its side walls and rail, the door with a light over it
    for k in range(7):
        bx(g["stone"], (xd, -0.16 - 0.23 * (6 - k), 0.09 + 0.17 * k), (1.15, 0.26, 0.18 + 0.02 * k), M=M)
        bx(g["stone"], (xd, 0.0 - 0.23 * (6 - k) / 2, 0.05 + 0.085 * k), (1.12, 0.23 * (6 - k) + 0.3, 0.17 * k + 0.02), M=M)
    for sx in (-0.66, 0.66):
        prism(two, [(xd + sx - 0.08, -1.7), (xd + sx + 0.08, -1.7), (xd + sx + 0.08, 0.1), (xd + sx - 0.08, 0.1)], -0.5, 0.62, M)
        tube(g["iron"], (xd + sx, -1.62, 0.6), (xd + sx, -1.62, 1.35), 0.045, M=M)
        ball(g["brass"], (xd + sx, -1.62, 1.41), 0.075, M=M)
        tube(g["iron"], (xd + sx, -1.62, 1.28), (xd + sx, -0.05, 2.2), 0.035, M=M)
        for q in (0.3, 0.65):
            tube(g["iron"], (xd + sx, -1.62 + 1.57 * q, 0.6), (xd + sx, -1.62 + 1.57 * q, 1.28 + 0.92 * q), 0.022, M=M)
    bx(g["trim"], (xd, -0.05, 2.36), (1.5, 0.16, 2.5), M=M)
    bx(g["door"], (xd, -0.13, 2.22), (1.0, 0.06, 2.0), M=M)
    for zz, hh in ((1.75, 0.7), (2.65, 0.8)):
        bx(two, (xd, -0.17, zz), (0.62, 0.03, hh), M=M)
    bx(g["lit"], (xd, -0.13, 3.4), (1.0, 0.05, 0.24), M=M)
    ball(g["brass"], (xd + 0.38, -0.2, 2.15), 0.05, M=M)
    bx(g["trim"], (xd, -0.45, 3.68), (1.75, 0.95, 0.14), M=M)
    for sx in (-0.72, 0.72):
        bx(g["trim"], (xd + sx, -0.3, 3.46), (0.12, 0.5, 0.36), M=M)
    # the bay
    b0, b1, d = 1.35, 0.72, 0.82
    P = [(xb - b0, 0.05), (xb - b1, -d), (xb + b1, -d), (xb + b0, 0.05)]
    fat = lambda k: [(xb + (x - xb) * (1 + k), y - (k * 0.9 if y < 0 else -0.02)) for x, y in P]
    zt = H - 0.45
    prism(wall, P, G - 0.12, zt, M)
    prism(g["trim"], fat(0.10), G - 0.30, G - 0.10, M)
    prism(two, fat(0.02), G - 0.62, G - 0.30, M)
    ang, L_ = math.degrees(math.atan2(d, b0 - b1)), math.hypot(d, b0 - b1)
    for f in range(n):
        z = G + 3.0 * f + 1.62
        window(g, M, xd, z + 0.1, 0.86, 1.65, rng)
        Mc = M @ Matrix.Translation((xb, -d, 0))
        window(g, Mc, 0, z, 1.02, 1.75, rng)
        for s in (-1, 1):
            Ms = M @ Matrix.Translation((xb + s * (b0 + b1) / 2, -d / 2 + 0.03, 0)) @ Matrix.Rotation(math.radians(s * ang), 4, "Z")
            window(g, Ms, 0, z, L_ * 0.55, 1.75, rng)
            bx(two, (0, -0.03, z - 1.28), (L_ * 0.62, 0.06, 0.42), M=Ms)
        bx(two, (0, -0.03, z - 1.28), (1.05, 0.06, 0.42), M=Mc)
        if f:
            prism(g["trim"], fat(0.07), G + 3.0 * f - 0.10, G + 3.0 * f + 0.04, M)
            bx(g["trim"], (0, -0.03, G + 3.0 * f), (w, 0.12, 0.12), M=M)
    for sx in (-1, 1):
        bx(g["trim"], (sx * (w / 2 - 0.12), -0.04, H / 2 + 0.6), (0.24, 0.12, H - 1.2), M=M)
    # the cornice on its brackets, and what is on top
    prism(g["trim"], fat(0.12), zt, zt + 0.22, M)
    bx(g["trim"], (0, -0.22, H + 0.02), (w + 0.2, 0.62, 0.20), M=M)
    bx(g["trim"], (0, -0.32, H + 0.20), (w + 0.42, 0.86, 0.14), M=M)
    for i in range(int(w / 0.62)):
        bx(g["trim"], ((i + 0.5) * 0.62 - w / 2 + 0.16, -0.24, H - 0.24), (0.13, 0.36, 0.34), M=M)
    if top == "gable":
        a, h = w / 2 + 0.1, w * 0.46
        for key, y0, y1, k in ((c + "2", -0.12, 0.3, 1.0), ("roof", 0.3, 10.2, 1.06)):
            vs = [[g[key].verts.new(M @ Vector((x * k, y, H + 0.24 + z * k))) for x, z in ((-a, 0), (a, 0), (0, h))] for y in (y0, y1)]
            g[key].faces.new(vs[0][::-1])
            g[key].faces.new(vs[1])
            for i in range(3):
                g[key].faces.new((vs[0][i], vs[0][(i + 1) % 3], vs[1][(i + 1) % 3], vs[1][i]))
        for s in (-1, 1):
            tube(g["trim"], (s * (a + 0.14), -0.22, H + 0.22), (0, -0.22, H + 0.40 + h), 0.13, 6, M=M)
        cy(g["trim"], (0, -0.16, H + 0.24 + h * 0.36), 0.52, 0.14, 24, rot=(math.pi / 2, 0, 0), M=M)
        cy(g["lit"], (0, -0.24, H + 0.24 + h * 0.36), 0.40, 0.05, 24, rot=(math.pi / 2, 0, 0), M=M)
        ball(g["brass"], (0, -0.22, H + 0.62 + h), 0.12, M=M)
    else:  # a false front with a stepped head
        bx(wall, (0, 0.1, H + 0.62), (w - 0.1, 0.3, 0.75), M=M)
        bx(two, (0, -0.08, H + 0.62), (w * 0.62, 0.06, 0.42), M=M)
        bx(g["trim"], (0, 0.04, H + 1.05), (w + 0.16, 0.52, 0.14), M=M)
        bx(wall, (0, 0.1, H + 1.35), (w * 0.42, 0.3, 0.5), M=M)
        bx(g["trim"], (0, 0.04, H + 1.65), (w * 0.42 + 0.2, 0.5, 0.13), M=M)
        ball(g["brass"], (0, 0.04, H + 1.84), 0.13, M=M)
        bx(g["roof"], (0, 5.0, H + 0.14), (w, 10, 0.12), M=M)
        cy(g["stone"], (w * 0.3, 3.2, H + 0.9), 0.22, 1.5, 10, M=M)


def loft(bm, rings, M):
    V = [[bm.verts.new(M @ Vector(p)) for p in r] for r in rings]
    n = len(V[0])
    for a, b in zip(V, V[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bm.faces.new(V[0][::-1])
    bm.faces.new(V[-1])


def sedan(g, M, paint, wagon=False):
    """A car of today, along M's x, its nose at +x: one skin from bumper to bumper, a glass cabin that leans in, lamps, wheels in dark arches."""
    st = [(-2.24, 0.42, 0.78, 0.70), (-2.14, 0.30, 0.92, 0.82), (-1.70, 0.26, 0.97, 0.88), (-0.9, 0.24, 0.96, 0.90), (0.3, 0.24, 0.93, 0.90), (1.05, 0.24, 0.90, 0.89), (1.75, 0.26, 0.80, 0.86), (2.12, 0.30, 0.68, 0.78), (2.24, 0.40, 0.58, 0.64)]
    loft(g[paint], [[(x, -h * 0.86, a), (x, -h, a + 0.14), (x, -h * 1.01, b - 0.16), (x, -h * 0.93, b), (x, h * 0.93, b), (x, h * 1.01, b - 0.16), (x, h, a + 0.14), (x, h * 0.86, a)] for x, a, b, h in st], M)
    back = 0.42 if not wagon else 0.05
    cab = [(-1.86, 0.95, 0.80, 0), (-1.86 + back, 1.36, 0.66, 1), (0.10, 1.42, 0.66, 1), (1.02, 0.91, 0.80, 0)]
    vs = [[g["pane"].verts.new(M @ Vector((x, s * h, z))) for x, z, h, _ in cab] for s in (-1, 1)]
    g["pane"].faces.new(vs[0])
    g["pane"].faces.new(vs[1][::-1])
    for i in range(4):
        g["pane"].faces.new((vs[0][i], vs[1][i], vs[1][(i + 1) % 4], vs[0][(i + 1) % 4]))
    loft(g[paint], [[(x, -h, z), (x, h, z), (x, h * 0.96, z + 0.06), (x, -h * 0.96, z + 0.06)] for x, z, h in ((-1.90 + back, 1.35, 0.68), (-0.8, 1.42, 0.69), (0.16, 1.405, 0.68))], M)
    for s in (-1, 1):
        for a, b in (((1.02, 0.80, 0.91), (0.10, 0.665, 1.42)), ((-1.86, 0.80, 0.95), (-1.86 + back, 0.665, 1.37)), ((-0.42, 0.81, 0.94), (-0.46, 0.675, 1.42))):
            tube(g[paint], (a[0], s * a[1], a[2]), (b[0], s * b[1], b[2]), 0.04, 6, M=M)
        for x in (-1.38, 1.36):
            cy(g["tyre"], (x, s * 0.80, 0.33), 0.42, 0.215, 24, rot=(math.pi / 2, 0, 0), M=M)
            cy(g["tyre"], (x, s * 0.83, 0.33), 0.33, 0.20, 24, rot=(math.pi / 2, 0, 0), M=M)
            cy(g["chrome"], (x, s * 0.925, 0.33), 0.21, 0.03, 20, rot=(math.pi / 2, 0, 0), M=M)
            for a in range(5):
                bx(g["tyre"], (x + 0.12 * math.cos(a * 1.2566), s * 0.943, 0.33 + 0.12 * math.sin(a * 1.2566)), (0.10, 0.01, 0.035), (0, -a * 1.2566, 0), M=M)
        for x in (-0.42, 0.62):
            bx(g["tyre"], (x, s * 0.905, 0.62), (0.018, 0.012, 0.56), M=M)
        for x in (-0.62, 0.36):
            bx(g["chrome"], (x, s * 0.918, 0.80), (0.17, 0.03, 0.03), M=M)
        ball(g[paint], (0.72, s * 0.99, 0.98), 0.1, M=M, sq=(1.0, 0.8, 0.7))
        ball(g["beam"], (2.10, s * 0.58, 0.60), 0.13, M=M, sq=(0.7, 1.3, 0.6))
        ball(g["tail"], (-2.16, s * 0.62, 0.76), 0.12, M=M, sq=(0.5, 1.3, 0.6))
    bx(g["tyre"], (2.22, 0, 0.42), (0.06, 0.9, 0.16), M=M)
    bx(g["blind"], (2.262, 0, 0.44), (0.02, 0.34, 0.11), M=M)
    bx(g["blind"], (-2.262, 0, 0.60), (0.02, 0.34, 0.11), M=M)


def cable_car(g, M):
    """The cable car, along M's y, its open end toward -y: a dark red body with cream panels and gold lines, open benches under the front of
    the roof, posts, a clerestory with small windows, a big lamp, a bell."""
    W2, L_ = 1.12, 7.6
    bx(g["tyre"], (0, 0, 0.36), (1.7, L_ - 0.6, 0.34), M=M)
    bx(g["wood"], (0, 0, 0.60), (2 * W2 + 0.3, L_, 0.12), M=M)
    for s in (-1, 1):
        bx(g["car_red"], (s * W2, 1.4, 1.12), (0.10, 4.4, 0.95), M=M)
        for k in range(5):
            bx(g["cream"], (s * (W2 + 0.055), -0.35 + 0.88 * k, 1.12), (0.02, 0.70, 0.62), M=M)
            bx(g["pane"], (s * W2, -0.35 + 0.88 * k, 2.05), (0.05, 0.72, 0.78), M=M)
            tube(g["car_red"], (s * W2, -0.79 + 0.88 * k, 1.5), (s * W2, -0.79 + 0.88 * k, 2.6), 0.045, M=M)
        bx(g["gold"], (s * (W2 + 0.07), 1.4, 1.62), (0.02, 4.4, 0.05), M=M)
        bx(g["gold"], (s * (W2 + 0.07), 1.4, 0.70), (0.02, 4.4, 0.05), M=M)
        for y in (-3.6, -2.4, -1.2):
            tube(g["gold"], (s * (W2 + 0.02), y, 0.66), (s * (W2 + 0.02), y, 2.62), 0.035, M=M)
        bx(g["wood"], (s * 0.62, -2.35, 1.08), (0.46, 2.5, 0.08), M=M)  # the benches people sit on, facing out
        bx(g["wood"], (s * 0.40, -2.35, 1.42), (0.07, 2.5, 0.60), M=M)
        bx(g["wood"], (s * (W2 + 0.15), -2.35, 0.46), (0.22, 2.7, 0.07), M=M)
    bx(g["car_red"], (0, -3.68, 1.08), (1.9, 0.10, 0.90), M=M)  # its nose: a panel, a lamp, a number
    bx(g["cream"], (0, -3.74, 1.12), (1.5, 0.03, 0.56), M=M)
    bx(g["gold"], (0, -3.75, 1.54), (1.9, 0.04, 0.05), M=M)
    cy(g["brass"], (0, -3.80, 1.12), 0.24, 0.14, 24, rot=(math.pi / 2, 0, 0), M=M)
    ball(g["beam"], (0, -3.87, 1.12), 0.19, M=M, sq=(1, 0.4, 1))
    bx(g["car_red"], (0, 3.62, 1.12), (2.2, 0.10, 1.0), M=M)
    loft(g["car_red"], [[(x * k, y, 2.62 + z * k) for x, z in ((-1.38, 0.0), (-1.30, 0.13), (-0.7, 0.24), (0.7, 0.24), (1.30, 0.13), (1.38, 0.0))] for y, k in ((-4.1, 0.92), (-3.9, 1.0), (3.8, 1.0), (4.0, 0.92))], M)
    bx(g["cream"], (0, -0.1, 2.98), (1.15, 6.6, 0.26), M=M)
    for k in range(9):
        for s in (-1, 1):
            bx(g["pane"], (s * 0.585, -2.9 + 0.7 * k, 2.99), (0.02, 0.46, 0.15), M=M)
    bx(g["car_red"], (0, -0.1, 3.15), (1.4, 6.9, 0.09), M=M)
    bx(g["cream"], (0, -4.02, 2.86), (1.30, 0.06, 0.30), M=M)
    ball(g["brass"], (0.45, -3.5, 3.28), 0.13, M=M, sq=(1, 1, 0.8))
    # inside (the camera flies through it, front to back, at 1.9 m): a cream ceiling on ribs, two rows of lamps, rails with straps, long seats, two walls with a doorway and a board over it
    bx(g["cream"], (0, -0.05, 2.60), (2.16, 7.3, 0.03), M=M)
    for k in range(13):
        bx(g["wood"], (0, -3.5 + 0.58 * k, 2.555), (2.14, 0.075, 0.07), M=M)
    for s in (-1, 1):
        for k in range(6):
            y = -3.2 + 1.16 * k
            cy(g["brass"], (s * 0.50, y, 2.52), 0.085, 0.05, 14, M=M)
            ball(g["globe"], (s * 0.50, y, 2.45), 0.085, M=M)
        tube(g["gold"], (s * 0.74, -0.75, 2.34), (s * 0.74, 2.95, 2.34), 0.022, M=M)
        for k in range(10):
            y = -0.55 + 0.37 * k
            bx(g["door"], (s * 0.74, y, 2.24), (0.012, 0.045, 0.20), M=M)
            for q in (-0.055, 0.055):
                bx(g["cream"], (s * 0.74, y + q, 2.10), (0.022, 0.018, 0.13), M=M)
            for q in (2.04, 2.16):
                bx(g["cream"], (s * 0.74, y, q), (0.022, 0.125, 0.018), M=M)
        for q in range(4):
            bx(g["wood"], (s * (0.70 + 0.10 * q), 1.12, 1.06), (0.085, 3.6, 0.045), M=M)
            bx(g["wood"], (s * 1.045, 1.12, 1.16 + 0.11 * q), (0.03, 3.6, 0.085), M=M)
        bx(g["door"], (s * 0.70, 1.12, 0.85), (0.04, 3.6, 0.38), M=M)
        for y in (-0.86, 3.04):
            bx(g["wood"], (s * 0.78, y, 1.12), (0.64, 0.07, 0.95), M=M)
            bx(g["cream"], (s * 0.78, y, 1.14), (0.46, 0.09, 0.62), M=M)
            bx(g["wood"], (s * 0.47, y, 1.62), (0.07, 0.10, 1.95), M=M)
            bx(g["pane"], (s * 0.78, y, 1.98), (0.54, 0.02, 0.62), M=M)
            bx(g["wood"], (s * 0.78, y, 2.30), (0.64, 0.08, 0.05), M=M)
        tube(g["brass"], (s * 0.17, -2.75, 0.66), (s * 0.20, -2.95, 1.42), 0.022, M=M)
        ball(g["door"], (s * 0.20, -2.95, 1.45), 0.05, M=M)
        tube(g["gold"], (s * 1.06, 3.58, 0.66), (s * 1.06, 3.58, 2.60), 0.03, M=M)
    for y in (-0.86, 3.04):
        bx(g["car_red"], (0, y, 2.43), (2.14, 0.09, 0.26), M=M)
        bx(g["gold"], (0, y - 0.05, 2.315), (1.06, 0.02, 0.025), M=M)
        bx(g["cream"], (0, y - 0.05, 2.435), (1.0, 0.02, 0.19), M=M)


def tree(g, x, y, h, rng, z=None):
    """A street tree in its square of earth: a trunk that forks, a crown of ragged clumps, light ones on top."""
    z = gz(y) if z is None else z
    bx(g["soil"], (x, y, z + 0.17), (0.95, 0.95, 0.05))
    t = Vector((x, y, z + 0.1))
    f = t + Vector((rng.uniform(-0.1, 0.1), rng.uniform(-0.1, 0.1), h * 0.42))
    tube(g["bark"], t, f, 0.085)
    for i in range(4):
        a = i * 1.57 + rng.uniform(0, 1)
        tube(g["bark"], f - Vector((0, 0, 0.1)), f + Vector((0.5 * math.cos(a), 0.5 * math.sin(a), h * 0.26)), 0.045)
    for i in range(17):
        a, r_, u = rng.uniform(0, 6.28), rng.uniform(0.1, 0.92), rng.uniform(0, 1)
        c = f + Vector((r_ * math.cos(a) * (1.15 - 0.7 * u), r_ * math.sin(a) * (1.15 - 0.7 * u), h * (0.14 + 0.44 * u)))
        bm = g["leaf" if u < 0.55 else "leaf2"]
        r = bmesh.ops.create_icosphere(bm, subdivisions=3, radius=rng.uniform(0.34, 0.56) * h / 4.2)
        for v in r["verts"]:
            v.co = c + v.co * (1 + 0.30 * noise.noise(v.co * 5 + c * 3) + 0.16 * noise.noise(v.co * 13 + c)) * 1.0


def bridge(air, BY=330.0, towers=(-30.0, 104.0), water=WATER):
    """The red bridge: legs that step in as they rise, a truss under the deck, two cables and their hangers."""
    b = bmesh.new()
    DK, TP = water + 24, water + 86
    for tx in towers:
        for s in (-1, 1):
            for z0, z1, w_ in ((water, DK, 6.4), (DK, DK + 24, 5.4), (DK + 24, DK + 45, 4.6), (DK + 45, TP, 3.8)):  # its legs step in as they rise
                bx(b, (tx, BY + s * 8, (z0 + z1) / 2), (w_ * 1.15, w_, z1 - z0))
        for z in (DK + 16, DK + 34, DK + 50, TP - 1.5):
            bx(b, (tx, BY, z), (4.0, 16, 4.6))
        for s in (-1, 1):
            bx(b, (tx - 4.2, BY + s * 8, TP + 0.8), (2, 5, 1.6))
    bx(b, (10, BY, DK), (900, 11, 3.0))
    for i in range(170):  # the stiffening truss under the deck
        bx(b, (-440 + 5.3 * i, BY - 5.6, DK - 2.4), (0.9, 0.9, 4.6), (0, 0.5 * (-1) ** i, 0))
    bx(b, (10, BY - 5.6, DK - 4.8), (900, 1.0, 1.0))
    span = towers[1] - towers[0]
    cab = lambda x: DK + 5 + (TP - DK - 5) * (((x - sum(towers) / 2) / (span / 2)) ** 2 if towers[0] <= x <= towers[1] else max(0.0, 1 - (min(abs(x - towers[0]), abs(x - towers[1])) / 118)) ** 1.35)
    for s in (-1, 1):
        xs = np.linspace(towers[0] - 118, towers[1] + 118, 92)
        for x0, x1 in zip(xs, xs[1:]):
            tube(b, (x0, BY + s * 6, cab(x0)), (x1, BY + s * 6, cab(x1)), 0.75, 6)
    for x in np.arange(towers[0] - 112, towers[1] + 112, 7.0):
        if min(abs(x - v) for v in towers) > 4:
            tube(b, (x, BY - 6, DK), (x, BY - 6, cab(x)), 0.36, 5)
    W.obj("bridge", b, dress.fade(dress.worn("i-bridge", "#E23A1C", "#F0703A", 0.6, scuff=0.15, scale=0.3), air, 1500, 0.5)).visible_shadow = False


def street(time="noon"):
    t = TIMES[time]
    sc = bpy.context.scene
    kit.S["sc"], kit.S["ph"], kit.PH = sc, True, W.DISK
    rng = np.random.default_rng(1906)
    P = S.plainm
    paints = dict(coral=("#E8705A", "#A8443E"), mustard=("#EDB24A", "#B5742A"), sage=("#7FB59A", "#3F7466"), rose=("#C65A72", "#7E3450"), peach=("#F0A878", "#B8603F"), plum=("#8A6296", "#553A68"))
    M = dict(
        trim=dress.worn("i-trim", "#F3E2C4", "#FFF6E2", 0.55, scuff=0.35, scale=4, dirt="#5A4438"),
        stone=dress.worn("i-stone", "#B9A48F", "#D9C8B2", 0.85, scuff=0.4, scale=3, dirt="#4A3C38"),
        door=dress.worn("i-door", "#5A3A32", "#A07C62", 0.45, coat=0.25, scuff=0.4),
        roof=dress.worn("i-roof", "#5E4A50", "#86707A", 0.9, scuff=0.5, scale=5),
        pane=P("i-pane", "#2C4A5E", 0.06, noise=0.0, bump=0.0, coat=0.4),
        blind=P("i-blind", "#F0DFC0", 0.8, noise=0.15),
        iron=P("i-iron", "#2E2A30", 0.5, 0.6, noise=0.2),
        brass=P("i-brass", "#D8A848", 0.28, 1.0, noise=0.15),
        gold=P("i-gold", "#E8B24C", 0.35, 0.7, noise=0.1),
        chrome=P("i-chrome", "#D4D2D0", 0.18, 1.0, noise=0.05, bump=0.0),
        tyre=P("i-tyre", "#1C1A20", 0.75, noise=0.2),
        beam=mats.glow("i-beam", "#FFF2D0", 1.2 + 11 * t["lamps"]), tail=mats.glow("i-tail", "#FF4A36", 0.8 + 3 * t["lamps"]),
        car_red=dress.worn("i-carred", "#A02C34", "#D0685A", 0.32, coat=0.5, scuff=0.3), cream=dress.worn("i-cream", "#F4DFB4", "#FFF3D6", 0.4, coat=0.4, scuff=0.25),
        wood=dress.worn("i-wood", "#A8683A", "#D09A62", 0.5, coat=0.3, scuff=0.4),
        shop=dress.worn("i-shop", "#1F5E4C", "#5C9A7C", 0.42, coat=0.35, scuff=0.35, dirt="#10241E"), shopd=dress.worn("i-shopd", "#174638", "#3E7A62", 0.4, coat=0.35, scuff=0.3), cafe=S.interior("i-cafe", "#FFC98A", "#7A4A30", max(t["win"], 1.5)),
        soil=P("i-soil", "#5A4236", 0.95, noise=0.4, scale=14), bark=P("i-bark", "#6A4C3C", 0.9, noise=0.4, scale=12, bump=0.5),
        leaf=leafy("i-leaf", "#2E6E3C", "#4F9A44"), leaf2=leafy("i-leaf2", "#5BA646", "#A6CC52"),
        paint=dress.worn("i-paint", "#EFE3CC", "#EFE3CC", 0.8, scuff=0.75, scale=6, dirt="#7A7478"),
        steel=P("i-steel", "#9A948F", 0.5, 0.75, noise=0.3, scale=5), slot=P("i-slot", "#1E1B22", 0.9, noise=0.1),
        hyd=dress.worn("i-hyd", "#E9A83A", "#F8D88A", 0.4, coat=0.4, scuff=0.5),
        c_green=P("i-cgreen", "#2F7D63", 0.25, 0.35, noise=0.06, bump=0.0, coat=0.8), c_yel=P("i-cyel", "#E9B23C", 0.28, 0.1, noise=0.06, bump=0.0, coat=0.8), c_red=P("i-cred", "#B8403C", 0.25, 0.3, noise=0.06, bump=0.0, coat=0.8),
        phone=P("i-phone", "#1E1A22", 0.25, 0.4, noise=0.05, bump=0.0, coat=0.6), ink=P("i-ink", "#2A141E", 0.95, 0.0, noise=0.0, bump=0.0), screen=mats.glow("i-screen", "#FF7A5C", 1.15) if time != "gold" else mats.glow("i-screen", "#B4122E", 0.55), face=mats.glow("i-face", "#FFE9C8", 1.5), btn=mats.glow("i-btn", "#FFD24A", 1.8),
        globe=mats.glow("i-globe", "#FFE2A8", 0.7 + 9 * t["lamps"]),
        lit=S.interior("i-lit", "#FFC47A", "#6A4A38", t["win"]) if t["win"] else P("i-lit", "#54707C", 0.08, noise=0.1, bump=0.0, coat=0.4),
        **{"cream-cloth": dress.cloth("i-ccloth", "#F6E6C6"), "coral-cloth": dress.cloth("i-rcloth", "#E0604E")},
    )
    for k, (a, b) in paints.items():
        M[k], M[k + "2"] = clap("i-" + k, a), dress.worn("i-" + k + "2", b, a, 0.6, scuff=0.3, scale=4)
    g = S.Groups()

    # the ground: one road over the crest and down, a pavement each side with a kerb; the crossing at the top runs both ways
    def strip(name, xs, m, up, y0=-16.0, y1=84.0, step=0.5, smooth=True):
        bm = bmesh.new()
        ys = np.arange(y0, y1 + 0.01, step)
        V = [[bm.verts.new((x, y, gz(y) + z)) for x, z in zip(xs, up)] for y in ys]
        for a, b in zip(V, V[1:]):
            for i in range(len(xs) - 1):
                bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
        return W.obj(name, bm, m, smooth=smooth)

    road = asphalt()
    strip("road", (-ROAD, -1.2, 0, 1.2, ROAD), road, (0, 0.03, 0.04, 0.03, 0))
    bm = bmesh.new()
    bx(bm, (0, -4.05, -0.05), (60, 13.9, 0.1))  # the street across the top
    W.obj("cross", bm, road)
    walk = dress.slabs("i-walk", "#C2AE9C", "#7C6A62", 1.15, wet=0.0, gloss=0.75, cracks=0.5)
    for s in (-1, 1):
        xs = [s * ROAD, s * ROAD, s * (ROAD + 0.18), s * (ROAD + 0.18), s * (FX + 0.4)]
        up = [-0.02, 0.15, 0.15, 0.152, 0.16]
        o = strip(f"walk{s}", xs[::s], walk, up[::s], y0=2.9, smooth=False)
        o.data.materials.append(M["stone"])
        for p in o.data.polygons:
            if abs(p.center.x) < ROAD + 0.17:
                p.material_index = 1
        bx(g["stone"], (s * (ROAD + 1.0), 2.86, 0.02), (2.2, 0.16, 0.28))
    # what is painted and let into the road: the crossing's bars, the cable car's rails and slot, a drain, a cover, arrows
    for i in range(8):
        x = -3.15 + 0.9 * i
        bx(g["paint"], (x, 1.55, 0.034 + 0.008 * (1 - abs(x) / 3.5)), (0.46, 2.1, 0.012))
    for x, w_, k in ((-0.55, 0.07, "steel"), (0.0, 0.045, "slot"), (0.55, 0.07, "steel")):
        for y in np.arange(2.75, 80, 0.75):
            bx(g[k], (0, 0, 0.046), (w_, 0.76, 0.012), M=lie(x, y + 0.37))
        bx(g[k], (x, -6.2, 0.012), (w_, 17.8, 0.05))
    cy(g["iron"], (1.95, -0.55, 0.012), 0.36, 0.02, 28)
    for a in range(3):
        bx(g["steel"], (1.95, -0.75 + 0.2 * a, 0.024), (0.5 - 0.12 * abs(a - 1), 0.05, 0.01))
    bx(g["iron"], (-3.25, -0.2, 0.012), (0.42, 0.8, 0.03))
    for i in range(6):
        bx(g["slot"], (-3.40 + 0.06 * i, -0.2, 0.03), (0.025, 0.7, 0.012))

    # the houses, stepping down both sides
    names = list(paints)
    for s, y0, order in ((1, 3.4, (0, 2, 1, 3, 4, 2, 5, 0, 1, 3, 2, 4, 0)), (-1, 7.7, (1, 3, 4, 2, 0, 5, 1, 2, 3, 0, 4, 1, 2))):
        y = y0
        for i, k in enumerate(order):
            w_ = 5.4 if i % 3 else 5.8
            yc = y + w_ / 2
            if yc > 74:
                break
            house(g, at(s * FX, yc, -90 * s, gz(yc)), w_, 2 if (i * 7 + s) % 4 == 1 else 3, names[k], rng, "gable" if (i + (s > 0)) % 2 else "front", flip=1 if i % 2 else -1)
            y += w_ + 0.06
    E = at(-FX - 5.0, 7.73, 0, gz(7.7))
    for f in range(4):
        for x in (-3.2, -0.4, 2.6):
            window(g, E, x, 1.75 + 2.85 * f, 0.95, 1.6, rng)
        bx(g["trim"], (0, -0.03, 3.15 + 2.85 * f), (9.9, 0.12, 0.14), M=E)
    bx(g["mustard2"], (0, -0.04, 0.35), (9.95, 0.10, 0.9), M=E)
    tube(g["iron"], (4.55, -0.12, 0.2), (4.55, -0.12, 11.6), 0.05, M=E)
    # a corner cafe under the first house on the right: an awning, a board, two tables out on the pavement
    A = at(FX, 3.4 + 2.9, -90, gz(6.3))
    dress.awning(g, A, -2.75, 2.75, -0.16, 3.05, -1.55, 2.42, stripes=9, keys=("cream", "coral"))
    for sx in (-2.7, 0.0, 2.7):
        tube(g["iron"], (sx, -0.1, 2.4), (sx, -1.5, 2.42), 0.022, M=A)
    # its front: green wood with raised panels, three warm windows with the day's cakes in them, a door, flowers, a board, a table and two chairs
    gr = lambda u: gz(6.3 - u) - gz(6.3) + 0.157  # (the pavement climbs along it)
    bx(g["shop"], (0, -0.10, -0.12), (5.5, 0.20, 1.56), M=A)
    bx(g["shop"], (0, -0.10, 2.52), (5.5, 0.24, 0.24), M=A)
    bx(g["brass"], (0, -0.225, 2.42), (5.5, 0.02, 0.03), M=A)
    bx(g["shop"], (0, -0.15, 0.70), (5.5, 0.34, 0.07), M=A)
    for u in (-2.68, -1.62, -0.06, 1.50, 2.68):
        bx(g["shop"], (u, -0.12, 1.55), (0.13, 0.22, 1.8), M=A)
    for u, w_ in ((-0.84, 1.42), (0.72, 1.42), (2.09, 1.04)):
        bx(g["cafe"], (u, -0.03, 1.57), (w_, 0.03, 1.72), M=A)
        bx(g["shop"], (u, -0.13, 2.06), (w_, 0.05, 0.045), M=A)
        bx(g["shop"], (u, -0.215, 0.36), (w_ - 0.16, 0.03, 0.42), M=A)
        bx(g["shopd"], (u, -0.235, 0.36), (w_ - 0.34, 0.02, 0.27), M=A)
        for q in np.arange(-w_ / 2 + 0.2, w_ / 2 - 0.1, 0.30):  # cakes, loaves and cups on the sill
            k = int(rng.integers(0, 4))
            c_ = (u + q, -0.17, 0.735)
            if k == 0:
                cy(g["cream"], (c_[0], c_[1], 0.79), 0.085, 0.11, 18, M=A)
                ball(g["coral"], (c_[0], c_[1], 0.86), 0.03, M=A)
            elif k == 1:
                ball(g["wood"], (c_[0], c_[1], 0.785), 0.09, sq=(1.25, 0.8, 0.62), M=A)
            elif k == 2:
                cy(g["brass"], (c_[0], c_[1], 0.79), 0.012, 0.12, 8, M=A)
                cy(g["brass"], (c_[0], c_[1], 0.85), 0.10, 0.012, 20, M=A)
                for j in range(3):
                    ball(g["mustard"], (c_[0] + 0.05 * math.cos(j * 2.1), c_[1] + 0.05 * math.sin(j * 2.1), 0.885), 0.036, M=A)
            else:
                cy(g["cream"], (c_[0], c_[1], 0.785), 0.042, 0.09, 16, 0.055, M=A)
    bx(g["shopd"], (-2.15, -0.06, 1.0), (0.94, 0.06, 2.3), M=A)
    bx(g["stone"], (-2.15, -0.45, gr(-2.15) + 0.04), (1.1, 0.5, 0.2), M=A)
    bx(g["cafe"], (-2.15, -0.10, 1.40), (0.66, 0.02, 1.16), M=A)
    ball(g["brass"], (-1.82, -0.14, 1.0), 0.04, M=A)
    for u, w_ in ((1.66, 0.62), (-1.42, 0.5)):
        bx(g["wood"], (u, -0.42, gr(u) + 0.17), (w_, 0.30, 0.42), M=A)
        for j in range(int(40 * w_)):
            h_ = rng.uniform(0.40, 0.70)
            q = (u + rng.uniform(-0.46, 0.46) * w_, -0.42 + rng.uniform(-0.12, 0.12), gr(u) + h_)
            ball(g["leaf" if j % 3 else "leaf2"], q, rng.uniform(0.045, 0.085), M=A)
            if j % 4 == 0:
                ball(g["mustard" if j % 8 else "cream"], (q[0], q[1] - 0.07, q[2] + 0.05), 0.034, M=A)
    Bd = A @ Matrix.Translation((2.45, -1.05, gr(2.45))) @ Matrix.Rotation(0.35, 4, "Z") @ Matrix.Rotation(-0.16, 4, "X")
    bx(g["wood"], (0, 0, 0.46), (0.56, 0.04, 0.92), M=Bd)
    bx(g["slot"], (0, -0.025, 0.50), (0.46, 0.01, 0.74), M=Bd)
    for j, w_ in enumerate((0.30, 0.22, 0.34, 0.18, 0.28)):
        bx(g["cream"], (0.02 * (j % 2), -0.032, 0.78 - 0.12 * j), (w_, 0.004, 0.035 if j else 0.06), M=Bd)
    Tb = A @ Matrix.Translation((-0.62, -0.52, gr(-0.62)))
    cy(g["iron"], (0, 0, 0.36), 0.026, 0.72, 10, M=Tb)
    cy(g["iron"], (0, 0, 0.02), 0.17, 0.03, 18, M=Tb)
    cy(g["cream"], (0, 0, 0.73), 0.29, 0.03, 26, M=Tb)
    cy(g["coral"], (0.08, -0.05, 0.79), 0.04, 0.09, 16, 0.05, M=Tb)
    for sx in (-0.52, 0.52):
        for a_ in (-0.14, 0.14):
            for b_ in (-0.14, 0.14):
                tube(g["iron"], (sx + a_, b_, 0), (sx + a_, b_, 0.44), 0.014, M=Tb)
        cy(g["shop"], (sx, 0, 0.455), 0.18, 0.035, 20, M=Tb)
        tube(g["iron"], (sx + 0.15 * (1 if sx > 0 else -1), -0.14, 0.44), (sx + 0.19 * (1 if sx > 0 else -1), -0.14, 0.86), 0.014, M=Tb)
        tube(g["iron"], (sx + 0.15 * (1 if sx > 0 else -1), 0.14, 0.44), (sx + 0.19 * (1 if sx > 0 else -1), 0.14, 0.86), 0.014, M=Tb)
        bx(g["shop"], (sx + 0.185 * (1 if sx > 0 else -1), 0, 0.80), (0.025, 0.34, 0.14), M=Tb)
    # trees, lamps, a hydrant, a letter box, cars on both kerbs, the cable car
    for x, y, h in ((4.0, 10.2, 4.4), (-4.05, 9.6, 4.1), (4.05, 20.5, 4.6), (-4.05, 22.5, 4.4), (4.05, 33, 4.4), (-4.05, 37, 4.6), (4.05, 49, 4.4), (-4.05, 54, 4.4)):
        tree(g, x, y, h, rng)
    lamps = []
    for x, y, tw in ((-3.85, 4.6, 1), (3.85, 15.4, -1), (-3.85, 28.5, 1), (3.85, 42, -1)):
        z0 = gz(y) + 0.15
        cy(g["iron"], (x, y, z0 + 0.25), 0.17, 0.5, 12, 0.11)
        cy(g["iron"], (x, y, z0 + 2.1), 0.075, 3.6, 12, 0.05)
        for q in (0.62, 3.75):
            cy(g["brass"], (x, y, z0 + q), 0.11, 0.07, 12)
        for q in (-0.34, 0.34):
            tube(g["iron"], (x, y, z0 + 3.55), (x + q, y, z0 + 3.78), 0.035)
            cy(g["iron"], (x + q, y, z0 + 3.86), 0.10, 0.10, 10, 0.15)
            ball(g["globe"], (x + q, y, z0 + 4.08), 0.20)
            ball(g["iron"], (x + q, y, z0 + 4.30), 0.06)
        lamps.append((x + 0.5 * tw, y, z0 + 3.95))
    hx, hy = 3.92, 3.35  # the hydrant
    cy(g["hyd"], (hx, hy, 0.20), 0.17, 0.08, 14)
    cy(g["hyd"], (hx, hy, 0.50), 0.115, 0.56, 14)
    ball(g["hyd"], (hx, hy, 0.80), 0.135, sq=(1, 1, 0.8))
    cy(g["steel"], (hx, hy, 0.93), 0.04, 0.08, 6)
    for a in (0, math.pi):
        cy(g["steel"], (hx + 0.15 * math.cos(a), hy, 0.60), 0.062, 0.12, 10, rot=(0, math.pi / 2, 0))
    cy(g["steel"], (hx, hy - 0.15, 0.54), 0.085, 0.12, 12, rot=(math.pi / 2, 0, 0))
    for x, y, d, c, wg in ((-2.55, 9.3, 90, "c_green", False), (2.62, 13.0, -90, "c_yel", True), (2.62, 18.6, -90, "c_red", False), (-2.6, 16.8, 90, "c_yel", False), (-2.6, 26, 90, "c_red", True), (2.62, 27.5, -90, "c_green", False), (-2.6, 35, 90, "c_green", False), (2.6, 38, -90, "c_yel", False), (-2.6, 46, 90, "c_yel", False)):
        sedan(g, lie(x, y, d, 0.03), c, wg)
    car = S.Groups()  # (the cable car, a thing of its own: it comes up the hill, and the camera goes through it. iplaces.py drives it)
    cable_car(car, Matrix())
    for x, y in ((-6.0, 80), (4, 82), (16, 81)):  # piers at the water
        bx(g["wood"], (x, y + 8, WATER + 1.2), (5, 20, 0.4))

    fr = Matrix.Translation((0.17, -0.92, 0.056)) @ Matrix.Rotation(math.radians(-20), 4, "Z") @ Matrix.Rotation(math.radians(3), 4, "X")
    ph = S.Groups()  # (the phone in the road, a thing of its own: in the evening it rings, and hops)
    bx(ph["phone"], (0, 0, 0.02), (0.30, 0.60, 0.035))
    bx(ph["screen"], (0, 0, 0.040), (0.27, 0.55, 0.006))
    if time == "gold":
        bx(ph["btn"], (0, -0.185, 0.045), (0.21, 0.085, 0.006))
        for k in (-1, 1):
            bx(ph["face"], (0, 0.235 * k + 0.012, 0.045), (0.21, 0.006, 0.004))
    else:
        ball(ph["face"], (0, 0.09, 0.044), 0.075, sq=(1, 1.25, 0.04))
        bx(ph["btn"], (0, -0.16, 0.045), (0.19, 0.075, 0.006))
    for x, y, a in ((-0.92, -0.30, 24), (1.75, -0.15, -50), (-1.75, -0.35, 80), (2.55, 0.5, 15), (-0.5, 1.1, 130)):
        f_ = Matrix.Translation((x, y, 0.012)) @ Matrix.Rotation(math.radians(a), 4, "Z")
        rows = [[g["blind"].verts.new(f_ @ Vector((u, v, 0.012 + 0.05 * max(0, u * 4) ** 2 + 0.03 * max(0, -v * 4 - 0.5)))) for u in (-0.17, -0.05, 0.07, 0.17)] for v in (-0.23, -0.08, 0.08, 0.23)]
        for a0, b0 in zip(rows, rows[1:]):
            for i in range(3):
                g["blind"].faces.new((a0[i], a0[i + 1], b0[i + 1], b0[i]))
        bx(g["door"], (0, 0.08, 0.028), (0.2, 0.09, 0.002), M=f_)
        for i in range(3):
            bx(g["iron"], (-0.02, -0.03 - 0.05 * i, 0.026), (0.2, 0.014, 0.002), M=f_)
    cup = Matrix.Translation((-1.42, 0.1, 0.075)) @ Matrix.Rotation(math.radians(38), 4, "Z") @ Matrix.Rotation(math.radians(90), 4, "Y")
    cy(g["cream"], (0, 0, 0), 0.055, 0.2, 18, 0.075, M=cup)
    cy(g["door"], (0, 0, 0.11), 0.08, 0.025, 18, M=cup)
    cy(g["coral"], (0, 0, -0.01), 0.068, 0.08, 18, 0.074, M=cup)
    for i in range(70):
        x, y = rng.uniform(-3.4, 3.4), rng.uniform(-3.2, 2.6)
        bx(g["leaf2" if i % 3 else "mustard"], (x, y, 0.02), (0.07, 0.045, 0.004), (rng.uniform(-0.3, 0.3), rng.uniform(-0.3, 0.3), rng.uniform(0, 6)))

    bev = dict(cafe=0.0, trim=0.012, stone=0.02, pane=0.0, lit=0.0, blind=0.0, paint=0.0, steel=0.0, slot=0.0, leaf=0.0, leaf2=0.0, beam=0.0, tail=0.0, globe=0.0, bark=0.0, gold=0.006, chrome=0.004, **{"cream-cloth": 0.0, "coral-cloth": 0.0})
    for k in ("c_green", "c_yel", "c_red"):
        bev[k] = 0.03
    out = g.flush("st", M, bevel=bev, no_shadow=("lit", "cafe", "globe", "beam", "tail", "paint"))
    for k in ("leaf", "leaf2", "tyre", "globe"):
        if k in out:
            out[k].data.shade_smooth()
    tram = bpy.data.objects.new("tram", None)
    bpy.context.scene.collection.objects.link(tram)
    tram.location, tram.rotation_euler = (0.0, 27.0, gz(27.0)), (math.atan(-0.185), 0, 0)
    ride = list(car.flush("tr", M, bevel={k: bev.get(k, 0.008) for k in car}, no_shadow=("globe", "beam")).values())
    for y in (-0.93, 2.97):
        w_ = kit.text((0, 0, 0), "$99 A DAY" if time == "gold" else "FREE TODAY", M["door"], 0.165, rot=(math.pi / 2, 0, 0), font_path="C:/Windows/Fonts/arialbd.ttf", extrude=0.004)
        w_.location = (0, y, 2.435)
        ride.append(w_)
    for y in (-2.0, 1.1):
        ride.append(S.lamp_light((0, y, 2.30), "#FFD9A0", 26 + 60 * t["lamps"], f"tram-lamp{y}", 0.35, False))
    for o in ride:
        o.parent = tram
        if o.type == "MESH":
            o["moves"] = 1
    hop = bpy.data.objects.new("phone", None)
    bpy.context.scene.collection.objects.link(hop)
    hop.matrix_world = fr
    bill = [("$99.99", 0.088, 0.02, "face"), ("A DAY", 0.052, -0.075, "face"), ("your new face", 0.037, 0.142, "face"), ("PAY", 0.060, -0.203, "ink")]
    things = list(ph.flush("ph", M, bevel=dict(phone=0.012), no_shadow=("screen", "face", "btn")).values())
    for body, size, v, k in bill if time == "gold" else (("FREE", 0.085, -0.19, "ink"), ("a new you", 0.05, 0.215, "face")):
        w_ = kit.text((0, 0, 0), body, M[k], size, rot=(0, 0, 0), font_path="C:/Windows/Fonts/" + ("ariblk.ttf" if k == "ink" else "arialbd.ttf"), extrude=0.002)  # (dark letters on a button that gives off light: heavy ones, or the blur eats them)
        w_.location, w_.rotation_euler = (0, v, 0.0485), (0, 0, 0)
        things.append(w_)
    for o in things:
        o.parent = hop
        if o.type == "MESH":
            o["moves"] = 1
    sign = kit.text((0, 0, 0), "COFFEE", M["cream"], 0.42, rot=(math.pi / 2, 0, -math.pi / 2), font_path="C:/Windows/Fonts/georgiab.ttf", extrude=0.02)
    sign.location = (FX - 0.24, 6.3, gz(6.3) + 3.3)

    # the town on the hill either side and below: small painted houses in rows, further off paler
    r = np.random.default_rng(49)
    q = S.Groups()
    for y in np.arange(16, 84, 6.5):
        for x in np.arange(15.5, 130, 6.8):
            for s in (-1, 1):
                X, Y = s * x + r.uniform(-0.7, 0.7), y + r.uniform(-0.8, 0.8)
                z0, h = gz(Y) - 1.0 + 0.05 * (x - 15) * (1 if s < 0 else 0.55), r.uniform(6.5, 10.5)
                c = names[int(r.integers(0, 6))]
                bx(q[c], (X, Y, z0 + h / 2 - 2), (6.2, 5.6, h + 4))
                bx(q["trim"], (X, Y - 2.85, z0 + h + 0.05), (6.4, 0.5, 0.3))
                for f in range(int(h / 3)):
                    for i in (-1.7, 0, 1.7):
                        bx(q["trim"], (X + i, Y - 2.82, z0 + 1.7 + 3 * f), (1.25, 0.06, 1.8))
                        bx(q["lit" if r.random() < 0.4 else "pane"], (X + i, Y - 2.86, z0 + 1.7 + 3 * f), (0.95, 0.06, 1.5))
                if r.random() < 0.5:
                    for s2 in (-1, 1):
                        bx(q["roof"], (X + s2 * 1.55, Y, z0 + h + 1.0), (3.7, 5.9, 0.16), (0, s2 * math.radians(32), 0))
                if r.random() < 0.35:
                    ball(q["leaf"], (X + 3.3, Y - 2.6, z0 + 2.4), 1.7, sub=3, sq=(1, 1, 1.3))
    F_ = {}
    for k in q:
        base = paints[k][0] if k in paints else dict(trim="#F3E2C4", roof="#5E4A50", leaf="#3E7E40", pane="#2C4A5E", lit="#FFC47A")[k]
        F_[k] = dress.fade((mats.glow("i-flit", base, 0.35 * t["win"]) if k == "lit" and t["win"] else P("i-f" + k, base, 0.7, noise=0.15, bump=0.0)), t["air"], 260, 0.8)
    q.flush("town", F_, bevel={k: 0.0 for k in F_}, no_shadow=("lit",))
    bm = bmesh.new()
    V = [[bm.verts.new((x, y, gz(y) - 1.2 + (0 if abs(x) < 14 else 0.05 * (abs(x) - 15) * (1 if x < 0 else 0.55)) - (0.0 if abs(x) > 6 else 1.0))) for x in np.linspace(-140, 140, 41)] for y in np.arange(4, 90, 4)]
    for a, b in zip(V, V[1:]):
        for i in range(40):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    W.obj("hill", bm, dress.fade(P("i-hill", "#5E7E4C", 0.95, noise=0.4, scale=0.6), t["air"], 260, 0.8), smooth=True)

    # the bay, the bridge standing in its fog, the hills behind
    m = kit.mat("i-bay", dict(noon="#1F7FA6", gold="#B0666E", night="#1C2A5E")[time], rough=0.16, noise=0.0)
    N, L, node, F, ramp, mix = dress._n(m)
    pos = node("ShaderNodeMapping", (("Vector", node("ShaderNodeTexCoord").outputs["Object"]), ("Scale", (0.05, 0.14, 0.1)))).outputs[0]
    L.new(node("ShaderNodeBump", (("Strength", 0.55), ("Distance", 1.6), ("Height", node("ShaderNodeTexNoise", (("Vector", pos), ("Scale", 1.0), ("Detail", 5.0))).outputs["Fac"]))).outputs[0], next(n for n in N if n.type == "BSDF_PRINCIPLED").inputs["Normal"])
    bm = bmesh.new()
    bx(bm, (0, 2080, WATER - 0.5), (7000, 4000, 1.0))
    W.obj("bay", bm, dress.fade(m, t["air"], 1500, 0.9))
    bridge(t["air"])
    far = dress.fade(P("i-far", "#8E9A4A", 0.95, noise=0.45, bump=0.0, scale=0.04), t["air"], 1100, 0.8)
    for x0, x1, y, h, sd in ((-560, 240, 520, 92, 4), (20, 760, 600, 120, 9), (-1000, 1000, 900, 190, 15)):
        hills(f"far{sd}", x0, x1, y, h, sd, far)
    sheets("fog", [(-120, 318, WATER - 4, 190, 36), (30, 312, WATER - 6, 170, 30), (170, 320, WATER - 4, 210, 40), (-40, 345, WATER - 2, 260, 38), (110, 350, WATER, 240, 46), (-260, 500, WATER, 420, 80), (240, 510, WATER, 460, 92), (0, 540, WATER, 380, 60)], *t["fog"])
    for x, y in ((-18, 190), (34, 220), (9, 160)):  # sails on the bay
        bm = bmesh.new()
        prism(bm, [(x, y), (x + 3.4, y), (x + 3.4, y + 0.3), (x, y + 0.3)], WATER + 1, WATER + 1.6, Matrix())
        v = [bm.verts.new(c) for c in ((x + 0.3, y, WATER + 1.8), (x + 3.0, y, WATER + 1.8), (x + 0.5, y, WATER + 9))]
        bm.faces.new(v)
        W.obj("sail", bm, dress.fade(P("i-sail", "#FFF0D8", 0.8), t["air"], 900, 0.5))

    # the light
    sun = Vector(t["sun"]).normalized()
    W.light("SUN", (0, 0, 0), -sun, t["sun_c"], t["sun_k"], math.radians(0.9), "sun").data.specular_factor = 0.4
    W.light("AREA", (3.6, -6.0, 3.4), (0, 0, 1.4), t["key"], t["key_w"], 3.4, "key", False).data.specular_factor = 0.2
    W.light("AREA", (-5.0, -5.0, 2.4), (0, 0, 1.2), t["fill"], t["fill_w"], 4.5, "fill", False).data.specular_factor = 0.2
    if t["lamps"]:
        for i, p in enumerate(lamps):
            S.lamp_light(p, "#FFD08A", 260 * t["lamps"], f"lamp{i}", 0.2, i == 0)
    dress.photo_sky(W.DISK + "/dl_hdri/kloofendal_48d_partly_cloudy_puresky_4k.hdr", *t["sky"], turn=205, k=t["sky_k"], light=t["light"], sun=sun, glow=t["glow"], glow_k=t["glow_k"], lift=1.7)
    return dict(cam=((-0.62, -2.95, 0.62), (0.06, 0.9, 1.52), 21), stand=(0, 0, 0.045), focus=(0, 0, 1.3), rim=dict(light="sun", k=0.55, width=0.006), own=dict(noon="#54515F", gold="#5A4658", night="#4A5288")[time], fstop=4.0)


if __name__ == "__main__":  # the hill is a hill: flat where people stand, never uphill
    assert gz(0) == 0 and all(gz(y + 1) <= gz(y) + 1e-9 for y in range(-10, 90))
