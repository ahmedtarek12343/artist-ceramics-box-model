# The three sets of the Spider-Man variants Short. Blender axes: x right, y away from the camera, z up; people stand near (0, 0).
#   street: Spider-Man Noir. New York in the thirties, a wet street at night: grey brick, bottle-green shop and car, pale lamps.
#   lab:    Spider-Man 2099. The gene lab: cream panels, a black floor, a lime tank, amber lights, the city in the window.
#   roof:   the Scarlet Spider. A rooftop at golden hour: sand brick, a green water tower, a low sun and long shadows.
# Each hero's own colours are kept off his set. A look still: blender/spider/look.py.
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "doom"), os.path.join(HERE, "..", "looktest"), os.path.join(HERE, "..", "lib")]
import castle
import dress
import kit
import mats
import world as W


# ------------------------------------------------------------------ geometry, gathered by material
class Groups(dict):
    def __missing__(self, k):
        self[k] = bmesh.new()
        return self[k]

    def flush(self, name, M, bevel=None, no_shadow=()):
        out = {}
        for k, bm in self.items():
            o = out[k] = W.obj(f"{name}-{k}", bm, M[k], bevel=(bevel or {}).get(k, 0.012))
            o.visible_shadow = k not in no_shadow
        self.clear()
        return out


def at(x, y, deg=0.0, z=0.0):
    """A place and a turn about the vertical: what is built with it has its own x along the wall and its own -y out of it."""
    return Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(deg), 4, "Z")


def _put(r, T, M):
    T = M @ T if M is not None else T
    for v in r["verts"]:
        v.co = T @ v.co


def bx(bm, p, size, rot=(0, 0, 0), M=None):
    _put(bmesh.ops.create_cube(bm, size=1.0), Matrix.Translation(p) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal((*size, 1)), M)


def cy(bm, p, r, h, seg=12, r2=None, rot=(0, 0, 0), M=None):
    _put(bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h), Matrix.Translation(p) @ Euler(rot).to_matrix().to_4x4(), M)


def ball(bm, p, r, M=None, sub=2, sq=(1, 1, 1)):
    _put(bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r), Matrix.Translation(p) @ Matrix.Diagonal((*sq, 1)), M)


def tube(bm, a, b, r, seg=8, M=None):
    a, b = Vector(a), Vector(b)
    q = (b - a).to_track_quat("Z", "Y").to_matrix().to_4x4()
    _put(bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=(b - a).length), Matrix.Translation((a + b) / 2) @ q, M)


# ------------------------------------------------------------------ materials
def _nodes(m):
    N, L = m.node_tree.nodes, m.node_tree.links

    def node(kind, ins=(), **props):
        n = N.new(kind)
        for k, v in props.items():
            setattr(n, k, v)
        for k, v in ins:
            if isinstance(v, (int, float, tuple)):
                n.inputs[k].default_value = v
            else:
                L.new(v, n.inputs[k])
        return n

    return N, L, node


def _wall_uv(node):
    """Along the wall and up it, for any upright wall that runs along x or along y."""
    p = node("ShaderNodeSeparateXYZ", ((0, node("ShaderNodeTexCoord").outputs["Object"]),))
    u = node("ShaderNodeMath", ((0, p.outputs["X"]), (1, p.outputs["Y"])), operation="ADD").outputs[0]
    return node("ShaderNodeCombineXYZ", (("X", u), ("Y", p.outputs["Z"]))).outputs[0]


def brick(name, a, b, mortar, rough=0.85, size=1.0):
    """Bricks with their mortar, two tones, relief in the joints. Nothing is one flat colour."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    N, L, node = _nodes(m)
    p = N["Principled BSDF"]
    t = node("ShaderNodeTexBrick", (("Vector", _wall_uv(node)), ("Color1", kit.hexc(a)), ("Color2", kit.hexc(b)), ("Mortar", kit.hexc(mortar)), ("Scale", 2.2 / size), ("Mortar Size", 0.03), ("Mortar Smooth", 0.3), ("Bias", 0.0), ("Brick Width", 0.9), ("Row Height", 0.3)))
    nz = node("ShaderNodeTexNoise", (("Scale", 1.3), ("Detail", 6.0)))
    c = node("ShaderNodeMix", ((0, node("ShaderNodeMapRange", (("Value", nz.outputs["Fac"]), ("From Min", 0.3), ("From Max", 0.7), ("To Min", 0.0), ("To Max", 0.45))).outputs["Result"]), (6, t.outputs["Color"]), (7, kit.hexc(mortar))), data_type="RGBA", blend_type="MULTIPLY").outputs[2]
    L.new(c, p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = rough
    L.new(node("ShaderNodeBump", (("Strength", 0.5), ("Distance", 0.02), ("Height", node("ShaderNodeMath", ((0, 1.0), (1, t.outputs["Fac"])), operation="SUBTRACT").outputs[0]))).outputs[0], p.inputs["Normal"])
    return m


def windows(name, wall, lit, frac=0.3, k=4.0, floor=3.0, cool=None):
    """A far building's face: rows of windows, some of them lit, with no geometry. frac: how many are lit."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    N, L, node = _nodes(m)
    p = N["Principled BSDF"]
    t = node("ShaderNodeTexBrick", (("Vector", _wall_uv(node)), ("Color1", (0, 0, 0, 1)), ("Color2", (1, 1, 1, 1)), ("Mortar", (0, 0, 0, 1)), ("Scale", 1.0 / floor), ("Mortar Size", 0.11), ("Mortar Smooth", 0.0), ("Bias", 0.0), ("Brick Width", 0.42), ("Row Height", 1.0)), offset=0.0)
    pane = node("ShaderNodeMath", ((0, 1.0), (1, t.outputs["Fac"])), operation="SUBTRACT").outputs[0]
    on = node("ShaderNodeMath", ((0, node("ShaderNodeRGBToBW", ((0, t.outputs["Color"]),)).outputs[0]), (1, 1.0 - frac)), operation="GREATER_THAN").outputs[0]
    on = node("ShaderNodeMath", ((0, on), (1, pane)), operation="MULTIPLY").outputs[0]
    L.new(node("ShaderNodeMix", ((0, pane), (6, kit.hexc(wall)), (7, kit.hexc("#0B0E14"))), data_type="RGBA").outputs[2], p.inputs["Base Color"])
    col = kit.hexc(lit)
    if cool:  # two kinds of lamp behind the glass
        col = node("ShaderNodeMix", ((0, node("ShaderNodeMath", ((0, node("ShaderNodeRGBToBW", ((0, t.outputs["Color"]),)).outputs[0]), (1, 1.0 - frac * 0.35)), operation="GREATER_THAN").outputs[0]), (6, col), (7, kit.hexc(cool))), data_type="RGBA").outputs[2]
        L.new(col, p.inputs["Emission Color"])
    else:
        p.inputs["Emission Color"].default_value = col
    L.new(node("ShaderNodeMath", ((0, on), (1, k)), operation="MULTIPLY").outputs[0], p.inputs["Emission Strength"])
    p.inputs["Roughness"].default_value = 0.8
    return m


def interior(name, warm, dark, k=1.2, shelf=0.46, cell=0.17):
    """A lit window with a room behind it: shelves of things, seen dark against a warm lamp that is bright in places. No geometry.
    (One flat white was a hole in the picture; plain bricks of light were bricks.)"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    N, L, node = _nodes(m)
    p = N["Principled BSDF"]
    M_ = lambda op, *a: node("ShaderNodeMath", tuple(enumerate(a)), operation=op).outputs[0]
    uv = _wall_uv(node)
    q = node("ShaderNodeSeparateXYZ", ((0, uv),))
    u, z = M_("DIVIDE", q.outputs["X"], cell), M_("DIVIDE", q.outputs["Y"], shelf)
    r, c = M_("FRACT", z), M_("ABSOLUTE", M_("SUBTRACT", M_("FRACT", u), 0.5))
    wn = node("ShaderNodeTexWhiteNoise", (("Vector", node("ShaderNodeCombineXYZ", (("X", M_("FLOOR", u)), ("Y", M_("FLOOR", z)))).outputs[0]),), noise_dimensions="2D")
    h = M_("ADD", 0.05, M_("MULTIPLY", wn.outputs["Value"], 0.75))
    w = M_("ADD", 0.12, M_("MULTIPLY", node("ShaderNodeSeparateColor", ((0, wn.outputs["Color"]),)).outputs[1], 0.36))
    # (narrower near the top: a neck, so that they are jars and bottles and books, not blocks)
    w = M_("MULTIPLY", w, M_("SUBTRACT", 1.15, M_("MULTIPLY", M_("DIVIDE", r, h), 0.6)))
    thing = M_("MULTIPLY", M_("LESS_THAN", r, h), M_("LESS_THAN", c, w))
    off = M_("MAXIMUM", thing, M_("LESS_THAN", r, 0.06))
    nz = node("ShaderNodeTexNoise", (("Vector", uv), ("Scale", 0.8), ("Detail", 2.0)))
    gl = node("ShaderNodeMapRange", (("Value", nz.outputs["Fac"]), ("From Min", 0.36), ("From Max", 0.66), ("To Min", 0.12 * k), ("To Max", 1.5 * k))).outputs["Result"]
    p.inputs["Base Color"].default_value = kit.hexc(dark)
    p.inputs["Roughness"].default_value = 0.12
    p.inputs["Emission Color"].default_value = kit.hexc(warm)
    L.new(M_("MULTIPLY", gl, M_("SUBTRACT", 1.0, M_("MULTIPLY", off, 0.9))), p.inputs["Emission Strength"])
    return m


def puddle(bm, x, y, rx, ry, rng, z=0.012, n=22):
    """Water lying in a low place: a flat, uneven patch that mirrors the sky and the lamps."""
    ph = rng.uniform(0, 6.28, 3)
    vs = [bm.verts.new((x + rx * math.cos(a) * r, y + ry * math.sin(a) * r, z)) for a in np.linspace(0, 2 * math.pi, n, endpoint=False) for r in (1 + 0.16 * math.sin(2 * a + ph[0]) + 0.1 * math.sin(3 * a + ph[1]) + 0.07 * math.sin(5 * a + ph[2]),)]
    bm.faces.new(vs)


def glass(name, color, alpha=0.16, rough=0.04, spec=0.5):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = kit.hexc(color)
    p.inputs["Roughness"].default_value, p.inputs["Alpha"].default_value = rough, alpha
    p.inputs["Specular IOR Level"].default_value = spec
    kit.tryset(m, "surface_render_method", "BLENDED")
    return m


def plainm(name, color, rough=0.6, metal=0.0, noise=0.25, bump=0.15, scale=6.0, coat=0.0):
    return kit.mat(name, color, rough=rough, metal=metal, noise=noise, bump=bump, scale=scale, coat=coat)


def lamp_light(p, col, watts, name, size=0.12, shadow=True):
    return W.light("POINT", p, (p[0], p[1], 0), col, watts, size, name, shadow)


# ------------------------------------------------------------------ pieces of a city
def facade(g, M, w, h, floors, bays, rng, lit=0.3, first=0, door=None, base=0.0, body=0.0):
    """A brick front w wide and h high, standing on the ground along M's x and facing M's -y: windows with frames, sills and
    lintels (some lit), a course of stone at every floor, a cornice with brackets. first: the first floor that gets windows.
    base: the brick starts this high (a shop is built under it). body: how deep the house behind the front is, if that is ever seen."""
    bx(g["brick"], (0, 0.4, (h + base) / 2), (w, 0.8, h - base), M=M)
    if body:
        bx(g["brick"], (0, 0.8 + body / 2, h / 2), (w - 0.02, body, h - 0.3), M=M)
    fh = h / floors
    for f in range(floors):
        z = f * fh
        if f:
            bx(g["trim"], (0, -0.05, z), (w + 0.08, 0.14, 0.16), M=M)
        if f < first:
            continue
        for b in range(bays):
            x = (b + 0.5) / bays * w - w / 2
            if door is not None and f == 0 and abs(x - door) < 1.0:
                continue
            zc, ww, wh = z + fh * 0.54, min(1.15, w / bays * 0.5), fh * 0.52
            bx(g["trim"], (x, -0.03, zc), (ww + 0.22, 0.1, wh + 0.22), M=M)
            bx(g["lit" if rng.random() < lit else "pane"], (x, -0.07, zc), (ww, 0.05, wh), M=M)
            bx(g["trim"], (x, -0.1, zc), (0.05, 0.04, wh), M=M)
            bx(g["trim"], (x, -0.1, zc + 0.04), (ww, 0.04, 0.05), M=M)
            bx(g["trim"], (x, -0.12, zc - wh / 2 - 0.12), (ww + 0.4, 0.26, 0.1), M=M)
            bx(g["trim"], (x, -0.06, zc + wh / 2 + 0.17), (ww + 0.34, 0.16, 0.2), M=M)
    bx(g["trim"], (0, -0.14, h - 0.22), (w + 0.3, 0.44, 0.44), M=M)
    bx(g["trim"], (0, -0.24, h + 0.04), (w + 0.5, 0.64, 0.12), M=M)
    for i in range(int(w / 0.7)):
        bx(g["trim"], ((i + 0.5) * 0.7 - w / 2, -0.2, h - 0.56), (0.16, 0.3, 0.26), M=M)
    if door is not None:  # steps, a door in a stone frame, a lamp over it
        for k in range(3):
            bx(g["trim"], (door, -0.3 - 0.28 * k, 0.33 - 0.15 * k), (1.9, 0.3, 0.15), M=M)
        bx(g["trim"], (door, -0.05, 1.55), (1.5, 0.16, 2.5), M=M)
        bx(g["door"], (door, -0.12, 1.45), (1.1, 0.08, 2.1), M=M)
        for k in range(2):
            bx(g["trim"], (door, -0.17, 0.95 + 0.9 * k), (0.8, 0.03, 0.6), M=M)
        ball(g["brass"], (door + 0.4, -0.2, 1.4), 0.045, M=M)


def escape(g, M, x, floors, fh, first=1):
    """A fire escape on a front: a landing at every floor, rails you can see, a stair from each to the next, a ladder down."""
    for f in range(first, floors):
        z = f * fh + fh * 0.2
        bx(g["iron"], (x, -0.62, z), (2.6, 1.2, 0.07), M=M)
        for i in range(6):
            bx(g["iron"], (x - 1.2 + 0.48 * i, -0.62, z - 0.06), (0.06, 1.2, 0.08), M=M)
        for sx in (-1.3, 1.3):
            for sy in (-0.05, -1.2):
                tube(g["iron"], (x + sx, sy, z), (x + sx, sy, z + 1.0), 0.03, M=M)
        for zz in (0.5, 1.0):
            tube(g["iron"], (x - 1.3, -1.2, z + zz), (x + 1.3, -1.2, z + zz), 0.03, M=M)
            for sx in (-1.3, 1.3):
                tube(g["iron"], (x + sx, -0.05, z + zz), (x + sx, -1.2, z + zz), 0.03, M=M)
        for i in range(7):
            tube(g["iron"], (x - 1.1 + 0.37 * i, -1.2, z), (x - 1.1 + 0.37 * i, -1.2, z + 1.0), 0.016, M=M)
        for sx in (-1.2, 1.2):
            bx(g["iron"], (x + sx, -0.3, z - 0.3), (0.07, 0.6, 0.07), (math.radians(40), 0, 0), M=M)
        if f + 1 < floors:  # the stair to the next landing
            a, b = Vector((x - 1.0, -0.9, z + 0.04)), Vector((x + 1.0, -0.9, z + fh + 0.04))
            for sy in (-0.3, 0.3):
                tube(g["iron"], a + Vector((0, sy, 0)), b + Vector((0, sy, 0)), 0.035, M=M)
                tube(g["iron"], a + Vector((0, sy, 0.9)), b + Vector((0, sy, 0.9)), 0.025, M=M)
            for i in range(1, 9):
                bx(g["iron"], a.lerp(b, i / 9), (0.26, 0.6, 0.04), M=M)
    z = first * fh + fh * 0.2
    for sx in (0.75, 1.15):
        tube(g["iron"], (x + sx, -1.25, z - 2.1), (x + sx, -1.25, z + 0.9), 0.028, M=M)
    for i in range(8):
        tube(g["iron"], (x + 0.75, -1.25, z - 2.0 + 0.36 * i), (x + 1.15, -1.25, z - 2.0 + 0.36 * i), 0.02, M=M)


def street_lamp(g, x, y, h=4.3, toward=1, name="lamp", col="#FFE3A6", watts=420, shadow=True):
    """A cast-iron lamp: a stepped foot, a post, an arm that curls over the road, a lantern with its glass lit."""
    cy(g["iron"], (x, y, 0.2), 0.2, 0.4, 10, 0.15)
    cy(g["iron"], (x, y, 0.52), 0.13, 0.24, 10, 0.09)
    cy(g["iron"], (x, y, 0.5 + (h - 0.5) / 2), 0.075, h - 0.5, 10, 0.05)
    cy(g["iron"], (x, y, h * 0.62), 0.085, 0.1, 10)
    pts = [Vector((x + toward * 0.9 * math.sin(a), y, h + 0.5 * (1 - math.cos(a)) * 1.0)) for a in np.linspace(0, math.pi / 2, 7)]
    for a, b in zip(pts, pts[1:]):
        tube(g["iron"], a, b, 0.04)
    hx, hz = pts[-1].x, pts[-1].z
    tube(g["iron"], (hx, y, hz), (hx, y, hz - 0.2), 0.02)
    cy(g["iron"], (hx, y, hz - 0.24), 0.07, 0.3, 10, 0.3, rot=(math.pi, 0, 0))
    ball(g["globe"], (hx, y, hz - 0.52), 0.17, sq=(1, 1, 1.25))
    cy(g["iron"], (hx, y, hz - 0.76), 0.06, 0.06, 8)
    lamp_light((hx, y, hz - 0.62), col, watts, name, 0.14, shadow)
    return hx, y, hz - 0.52


def car(g, M):
    """A thirties saloon, along M's x, its nose at +x: long bonnet, upright cabin, round wings over the wheels, a running board,
    a grille, two lamps that are on, bumpers, a spare wheel on the back."""
    bx(g["car"], (0.1, 0, 0.72), (3.9, 1.5, 0.5), M=M)
    bx(g["car"], (1.35, 0, 1.08), (1.5, 1.05, 0.5), M=M)
    bx(g["car"], (-0.55, 0, 1.36), (2.15, 1.46, 0.86), M=M)
    bx(g["car"], (-0.55, 0, 1.83), (1.95, 1.3, 0.1), M=M)
    for sy in (-1, 1):
        for xx, ww in ((-0.05, 0.78), (-0.98, 0.84)):
            bx(g["pane"], (xx, sy * 0.735, 1.5), (ww, 0.03, 0.42), M=M)
        bx(g["chrome"], (-0.5, sy * 0.745, 1.18), (1.9, 0.02, 0.035), M=M)
        ball(g["chrome"], (-0.2, sy * 0.76, 1.1), 0.035, M=M)
        bx(g["car2"], (0.05, sy * 0.84, 0.44), (1.9, 0.26, 0.06), M=M)
        for xx in (1.45, -1.35):
            cy(g["tyre"], (xx, sy * 0.72, 0.38), 0.38, 0.22, 20, rot=(math.pi / 2, 0, 0), M=M)
            cy(g["chrome"], (xx, sy * 0.84, 0.38), 0.17, 0.03, 16, rot=(math.pi / 2, 0, 0), M=M)
            for a in np.linspace(0.15, math.pi - 0.15, 9):  # the wing: an arch of plates over the wheel
                bx(g["car2"], (xx + 0.5 * math.cos(a), sy * 0.74, 0.4 + 0.5 * math.sin(a)), (0.2, 0.34, 0.07), (0, -(a - math.pi / 2), 0), M=M)
        ball(g["chrome"], (1.95, sy * 0.48, 1.0), 0.15, M=M, sq=(1.3, 1, 1))
        ball(g["beam"], (2.08, sy * 0.48, 1.0), 0.115, M=M, sq=(0.6, 1, 1))
        ball(g["tail"], (-2.0, sy * 0.6, 0.78), 0.05, M=M)
    bx(g["chrome"], (2.12, 0, 0.98), (0.06, 0.62, 0.66), M=M)
    for i in range(7):
        bx(g["car2"], (2.16, -0.24 + 0.08 * i, 0.98), (0.03, 0.03, 0.58), M=M)
    ball(g["chrome"], (2.1, 0, 1.36), 0.05, M=M)
    for xx in (2.32, -2.02):
        tube(g["chrome"], (xx, -0.85, 0.5), (xx, 0.85, 0.5), 0.045, M=M)
    for i in range(6):
        bx(g["car2"], (1.0 + 0.16 * i, 0, 1.335), (0.04, 0.8, 0.02), M=M)
    cy(g["tyre"], (-1.95, 0, 0.98), 0.36, 0.2, 20, rot=(0, math.pi / 2, 0), M=M)
    cy(g["chrome"], (-2.06, 0, 0.98), 0.15, 0.03, 16, rot=(0, math.pi / 2, 0), M=M)


def skyline(name, m, rng, n, x0, x1, y0, y1, h0, h1, roofs=None, z0=0.0):
    """Far buildings: towers of two or three steps with lit windows (the material), a few with a tank or a mast on top."""
    bm, top = bmesh.new(), bmesh.new()
    for _ in range(n):
        x, y, w, d, h = rng.uniform(x0, x1), rng.uniform(y0, y1), rng.uniform(7, 14), rng.uniform(7, 14), rng.uniform(h0, h1)
        bx(bm, (x, y, z0 + h / 2), (w, d, h))
        h += z0
        if rng.random() < 0.6:
            h2 = h * rng.uniform(0.15, 0.4)
            bx(bm, (x, y, h + h2 / 2), (w * 0.6, d * 0.6, h2))
            h += h2
        if rng.random() < 0.5:
            cy(top, (x + w * 0.15, y, h + 1.6), 1.3, 2.2, 10)
            cy(top, (x + w * 0.15, y, h + 3.2), 1.45, 1.0, 10, 0.1)
        else:
            cy(top, (x, y, h + 3), 0.18, 6, 6)
    for o in (W.obj(name, bm, m), W.obj(name + "-top", top, roofs or mats.iron())):
        o.visible_shadow = False  # (or a tower a street away shades the whole set from a low sun)


# ------------------------------------------------------------------ 1: the street (Spider-Man Noir)
def street():
    sc = bpy.context.scene
    kit.S["sc"], kit.S["ph"], kit.PH = sc, True, W.DISK
    rng = np.random.default_rng(33)
    M = dict(
        brick=dress.brick("n-brick", "#6A5B54", "#4A4140", "#7A746C", soot="#17151A"),
        brick2=dress.brick("n-brick2", "#56605E", "#3C4646", "#6E7270", soot="#14171A"),
        trim=dress.worn("n-trim", "#8D8A80", "#A9A698", 0.75, scuff=0.35, scale=4),
        shopglass=glass("n-shopglass", "#0A1210", 0.06, 0.03, 0.12),  # (pale glass was milk over the whole room)
        paper2=dress.worn("n-wallpaper", "#7E5232", "#7E5232", 0.85, scuff=0.0, scale=3),
        shelf=kit.ph("n-shelf", "weathered_planks", "#7A4E2C", 0.6, 0.8, 0.5, 0.5, coat=0.2),
        cloth=dress.cloth("n-velvet", "#5E2A22"),
        dark=plainm("n-dark", "#1C1613", 0.7, noise=0.2),
        shade=mats.glow("n-shade", "#FFC173", 1.6),
        bulb=mats.glow("n-bulb", "#FFE2A8", 12.0),
        i1=plainm("n-i1", "#A8583A", 0.4, noise=0.25, coat=0.3), i2=plainm("n-i2", "#3E7E78", 0.3, noise=0.25, coat=0.5),
        i3=plainm("n-i3", "#E2D6BC", 0.45, noise=0.15, coat=0.2), i4=plainm("n-i4", "#B5872F", 0.4, 0.4, noise=0.25),
        i5=plainm("n-i5", "#33507A", 0.3, noise=0.25, coat=0.5), i6=plainm("n-i6", "#5A3220", 0.35, noise=0.3, coat=0.4),
        lit=interior("n-lit", "#FFB866", "#2A170A", 1.0),
        pane=plainm("n-pane", "#141A1E", 0.08, noise=0.0, bump=0.0),
        door=dress.worn("n-door", "#1F3D34", "#7C7A5E", 0.4, coat=0.3, scuff=0.5),
        green=dress.worn("n-green", "#285246", "#8C9A7C", 0.36, coat=0.35, scuff=0.55),
        **{"cream-cloth": dress.cloth("n-cream", "#D8CDAE"), "green-cloth": dress.cloth("n-greencloth", "#2C5A4A")},
        brass=plainm("n-brass", "#B58A3C", 0.3, 1.0, noise=0.2),
        gold=mats.glow("n-gold", "#F2C56A", 0.9),
        iron=kit.ph("n-iron", "rusty_metal_04", "#3E4A48", 0.5, 1.2, 0.55, 0.6) or mats.iron(),
        globe=mats.glow("n-globe", "#FFE9B8", 9.0),
        car=plainm("n-car", "#1E4438", 0.22, 0.3, noise=0.12, bump=0.03, coat=0.6),
        car2=plainm("n-car2", "#14261F", 0.3, 0.3, noise=0.1, bump=0.03, coat=0.4),
        chrome=plainm("n-chrome", "#C9CCD0", 0.16, 1.0, noise=0.05, bump=0.0),
        tyre=plainm("n-tyre", "#17171A", 0.8, noise=0.2),
        beam=mats.glow("n-beam", "#FFF0C8", 14.0),
        tail=mats.glow("n-tail", "#FF7A3A", 3.0),
        wood=kit.ph("n-wood", "weathered_planks", "#6A5A48", 0.7, 1.6, 0.8, 0.8),
        can=plainm("n-can", "#7E8688", 0.35, 0.9, noise=0.35, scale=9),
        paper=plainm("n-paper", "#CFC8B4", 0.9, noise=0.3),
        vase=plainm("n-vase", "#8FA39A", 0.25, noise=0.2, coat=0.5),
    )
    road = kit.ph("n-road", "castle_wall_slates", "#34383C", 0.6, 2.4, 0.16, 0.9, coat=0.5)
    next(n for n in road.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Coat Roughness"].default_value = 0.22  # (a smooth coat showed every lamp as a white dot that slid along the road)
    walk = dress.slabs("n-walk", "#4C5056", "#25292F", 1.1, wet=0.47, gloss=0.36)
    assert road and walk and M["wood"], "a texture is missing on this disk"
    g = Groups()

    # the ground: a wet road of setts, a kerb and a pavement each side, a drain (the wet road itself mirrors the lamps)
    bm = bmesh.new()
    bx(bm, (0, 14, -0.1), (8.4, 62, 0.2))
    W.obj("road", bm, road)
    bm = bmesh.new()
    for sx in (-1, 1):
        bx(bm, (sx * 6.4, 14, -0.02), (4.4, 62, 0.34))
        for j in range(31):
            bx(g["trim"], (sx * 4.27, -16 + 2 * j, 0.03), (0.22, 1.97, 0.26))
    W.obj("walk", bm, walk, bevel=0.02)
    bx(g["iron"], (3.95, 1.2, 0.012), (0.5, 0.8, 0.03))
    for i in range(5):
        bx(g["pane"], (3.8 + 0.075 * i, 1.2, 0.03), (0.035, 0.7, 0.012))

    # left: a tenement with a fire escape, and at its foot the antiques shop where the statue was
    L1 = at(-8.6, 2.0, 90)  # its front runs along y and faces +x
    facade(g, L1, 13, 15.5, 5, 6, rng, lit=0.32, first=1, base=3.24)
    escape(g, L1, -2.2, 5, 3.1)
    dress.shop(g, L1, sys.modules[__name__])  # (its joinery, its windows and the room behind them)
    for cx in (-3.3, 3.3):
        dress.awning(g, L1, cx - 2.4, cx + 2.4, -0.18, 3.12, -1.9, 2.5)
        for sx in (-2.3, 0, 2.3):
            tube(g["iron"], (cx + sx, -0.1, 2.3), (cx + sx, -1.85, 2.44), 0.02, M=L1)
    bx(g["green"], (0, -0.24, 3.5), (11.7, 0.34, 0.62), M=L1)
    sign = kit.text((0, 0, 0), "ANTIQUES", M["gold"], 0.4, rot=(math.pi / 2, 0, math.pi / 2), font_path="C:/Windows/Fonts/georgiab.ttf", extrude=0.02)
    sign.location = (-8.17, 2.0, 3.5)
    for k in range(3):  # three lamps on goosenecks light the sign
        y = 2.0 - 3.6 + 3.6 * k
        tube(g["iron"], (-8.25, y, 4.0), (-7.7, y, 4.1), 0.022)
        cy(g["iron"], (-7.68, y, 4.04), 0.04, 0.16, 8, 0.14, rot=(0, math.radians(-150), 0))
        W.light("SPOT", (-7.66, y, 4.0), (-8.2, y, 3.4), "#FFD79A", 60, 0.05, f"sign{k}", shadow=False).data.spot_size = math.radians(95)
    bx(g["green"], (-7.3, 5.4, 4.55), (1.9, 0.08, 0.62))  # the same word on a board over the pavement, on an iron arm, with its own lamp
    bx(g["brass"], (-7.3, 5.4, 4.55), (2.0, 0.05, 0.72))
    tube(g["iron"], (-8.5, 5.4, 5.1), (-6.25, 5.4, 5.1), 0.035)
    tube(g["iron"], (-8.5, 5.4, 4.4), (-7.6, 5.4, 5.1), 0.025)
    for x in (-8.05, -6.55):
        tube(g["iron"], (x, 5.4, 5.1), (x, 5.4, 4.86), 0.018)
    board = kit.text((0, 0, 0), "ANTIQUES", M["gold"], 0.3, rot=(math.pi / 2, 0, 0), font_path="C:/Windows/Fonts/georgiab.ttf", extrude=0.015)
    board.location = (-7.3, 5.35, 4.55)
    W.light("SPOT", (-7.3, 4.6, 5.3), (-7.3, 5.4, 4.5), "#FFD79A", 40, 0.05, "board", shadow=False).data.spot_size = math.radians(80)
    L2 = at(-8.6, 17.5, 90)
    b1 = g.pop("brick")  # (the second house is in the other brick)
    facade(g, L2, 16, 19, 6, 7, rng, lit=0.25, door=-3.0)
    g["brick2"], g["brick"] = g.pop("brick"), b1
    escape(g, L2, 3.0, 6, 19 / 6)

    # right: a warehouse with a sliding door standing a little open, crates and barrels at it, then a tenement
    R1 = at(8.6, 3.0, -90)
    facade(g, R1, 15, 12.5, 4, 6, rng, lit=0.12, first=1)
    bx(g["wood"], (0.6, -0.16, 1.9), (3.6, 0.12, 3.8), M=R1)
    for k in range(4):
        bx(g["iron"], (0.6, -0.24, 0.4 + 1.0 * k), (3.6, 0.03, 0.1), M=R1)
    bx(g["iron"], (-0.3, -0.24, 3.95), (6.4, 0.1, 0.12), M=R1)
    bx(g["lit"], (-2.0, -0.05, 1.9), (1.4, 0.05, 3.7), M=R1)  # the gap, and the light inside
    R2 = at(8.6, 19.0, -90)
    facade(g, R2, 16, 17, 5, 7, rng, lit=0.3, door=2.5)
    escape(g, R2, -2.5, 5, 3.4)
    for name, p, s, r in (("wooden_crate_01", (6.0, 1.5, 0.15), 1.5, 0.3), ("wooden_crate_01", (6.3, 2.9, 0.15), 1.5, -0.2), ("wooden_crate_01", (6.1, 2.2, 1.2), 1.3, 0.7), ("barrel_03", (5.2, 4.3, 0.15), 1.25, 0.0), ("barrel_03", (5.9, 5.0, 0.15), 1.25, 1.0), ("wooden_crate_01", (-5.6, -3.4, 0.15), 1.4, 0.5)):
        W.gltf(name, p, s, r)

    # street furniture: lamps (all lit), a hydrant, bins with their lids, a stack of newspapers, a drain pipe on each house
    street_lamp(g, -4.75, 4.2, toward=1, name="lamp-key", watts=950)
    street_lamp(g, 4.75, -3.5, toward=-1, name="lamp-near", watts=700)
    street_lamp(g, 4.75, 13.5, toward=-1, name="lamp-far", watts=600, shadow=False)
    street_lamp(g, -4.75, 22.0, toward=1, name="lamp-far2", watts=600, shadow=False)
    cy(g["green"], (4.9, 0.4, 0.45), 0.13, 0.6, 10)
    ball(g["green"], (4.9, 0.4, 0.78), 0.14)
    cy(g["green"], (4.9, 0.4, 0.2), 0.18, 0.1, 10)
    for a in (0, math.pi / 2, math.pi):
        cy(g["green"], (4.9 + 0.17 * math.cos(a), 0.4 - 0.17 * math.sin(a), 0.55), 0.06, 0.1, 8, rot=(math.pi / 2, 0, a))
    for x, y, tip in ((-5.3, -1.0, 0), (-5.9, -1.5, 0), (5.6, 8.2, 0)):
        cy(g["can"], (x, y, 0.6), 0.3, 0.9, 16, 0.34)
        for z in (0.35, 0.6, 0.85):
            cy(g["can"], (x, y, z), 0.335, 0.03, 16)
        cy(g["can"], (x, y, 1.09), 0.37, 0.08, 16, 0.2)
        tube(g["can"], (x - 0.07, y, 1.16), (x + 0.07, y, 1.16), 0.02)
    for k in range(6):
        bx(g["paper"], (-5.2 + rng.uniform(-0.02, 0.02), 0.6 + rng.uniform(-0.02, 0.02), 0.19 + 0.045 * k), (0.42, 0.56, 0.04), (0, 0, rng.uniform(-0.1, 0.1)))
    for x, y, h in ((-8.5, -4.3, 15.5), (8.5, -4.3, 12.5), (-8.5, 9.6, 19), (8.5, 11.2, 17)):
        tube(g["iron"], (x, y, 0.2), (x, y, h), 0.06)
        for z in np.arange(1.5, h, 2.4):
            bx(g["iron"], (x, y, z), (0.2, 0.2, 0.06))
    car(g, at(3.15, 6.3, 94))

    # the end of the street: an elevated railway on iron legs, and the town beyond it
    for sx in (-1, 1):
        for y in (27.0, 31.0):
            bx(g["iron"], (sx * 4.6, y, 3.4), (0.5, 0.5, 6.8))
            bx(g["iron"], (sx * 4.6, y, 0.3), (0.9, 0.9, 0.6))
            bx(g["iron"], (sx * 3.9, y, 6.2), (1.6, 0.3, 0.3), (0, sx * math.radians(42), 0))
    for y in (27.0, 31.0):
        bx(g["iron"], (0, y, 7.5), (30, 0.4, 1.5))
        for i in range(-12, 13):
            bx(g["iron"], (i * 1.2, y - 0.22, 7.5), (0.09, 0.05, 1.4), (0, math.radians(35 if i % 2 else -35), 0))
    bx(g["wood"], (0, 29, 8.3), (30, 4.6, 0.2))
    for i in range(-18, 19):
        bx(g["wood"], (i * 0.8, 29, 8.45), (0.24, 3.4, 0.14))
    for sy in (-0.75, 0.75):
        bx(g["chrome"], (0, 29 + sy, 8.56), (30, 0.07, 0.1))
    street_lamp(g, 0.0, 26.2, h=3.2, toward=1, name="lamp-el", watts=500, shadow=False)
    g.flush("street", M, bevel=dict(shopglass=0.0, bulb=0.0, shade=0.0, dark=0.0, paper2=0.0, i1=0.004, i2=0.004, i3=0.004, i4=0.004, i5=0.004, i6=0.004, shelf=0.006, cloth=0.012, **{"cream-cloth": 0.0, "green-cloth": 0.0}, green=0.008, door=0.008, brass=0.004, car=0.07, car2=0.02, brick=0.03, brick2=0.03, trim=0.02, iron=0.008, can=0.01, paper=0.006, pane=0.0, lit=0.0, globe=0.0, beam=0.0, gold=0.0), no_shadow=("lit", "globe", "beam", "tail", "gold", "shopglass", "bulb", "shade"))
    HAZE = "#121A26"  # (the night air: what is far goes into it)
    for k in ("brick", "brick2", "trim", "lit", "pane"):
        dress.fade(M[k], HAZE, 60, 0.85)
    far = dress.fade(dress.towerface("n-far", "#39424E", "#2A3038", "#FFB866", "#CFE0FF", 0.12, 1.5), HAZE, 95, 0.93)
    dark = dress.fade(plainm("n-fartop", "#1A2028", 0.8, noise=0.2), HAZE, 95, 0.93)
    r = np.random.default_rng(5)
    spots = [(sx * r.uniform(9, 60), r.uniform(48, 130), r.uniform(9, 17), r.uniform(9, 15), r.uniform(26, 78)) for sx in (-1, 1) for _ in range(13)] + [(-3.5, 128, 13, 12, 96), (9, 150, 12, 12, 70)]
    dress.towers("town", far, r, spots, dark, beacon=mats.glow("n-beacon", "#FF5A3A", 5.0))
    for sx in (-1, 1):  # the street goes on past the railway
        dress.towers(f"block{sx}", far, np.random.default_rng(8 + sx), [(sx * 16.5, 41, 15, 11, 24), (sx * 17, 55, 15, 13, 31)], dark)
    # a hotel's sign down the right-hand side, its bulbs on
    bx(g["green"], (6.5, 23.0, 8.6), (1.25, 0.24, 6.2))
    bx(g["brass"], (6.5, 23.0, 8.6), (1.37, 0.14, 6.32))
    for i, ch in enumerate("HOTEL"):
        t = kit.text((0, 0, 0), ch, mats.glow("n-neon", "#FFB04A", 5.0), 0.98, rot=(math.pi / 2, 0, 0), font_path="C:/Windows/Fonts/georgiab.ttf", extrude=0.02)
        t.location = (6.5, 22.85, 10.98 - 1.19 * i)
    for z in (6.2, 11.0):
        tube(g["iron"], (8.6, 23.0, z), (7.0, 23.0, z), 0.05)
    lamp_light((6.4, 22.2, 8.4), "#FFB04A", 160, "hotel", 0.6, False)
    g.flush("street2", M, bevel=dict(green=0.02, brass=0.01, iron=0.0))

    # light: the lamp is the key (pale and warm, from the left front), the night sky a cold edge from behind, mist to carry both
    W.light("SUN", (0, 0, 0), (0.5, -1.0, -0.75), "#7FAEEA", 3.4, math.radians(2.0), "night-back")
    W.light("AREA", (-2.5, -7.0, 4.0), (0, 0, 1.2), "#86A6DC", 170, 6.0, "night-fill", False)
    key = W.light("SPOT", (3.85, -3.5, 3.7), (0, 0, 1.2), "#FFE3A6", 2600, 0.3, "lamp-near-key")  # (the near lamp's light, gathered on whoever stands in the road)
    key.data.spot_size, key.data.spot_blend = math.radians(40), 0.8
    # (a photographed night sky, the moon behind its clouds, on the owner's disk)
    kit.hdri_sky("", 0.2, 0.3, 0.8, "#A8BCD8", path=W.DISK + "/dl_hdri/kloppenheim_07_puresky_4k.hdr", sun_dir=(0.12, 0.42, -1.0), drift=0.5)
    kit.haze((0, 6, -16), (30, 14, 70), "#93A4B8", 0.021, 0.6)
    # (a man in black on a night street is cut out by the lamp behind him: a wider, brighter rim than a bright card takes)
    return dict(cam=((2.25, -2.85, 0.95), (-1.0, 0.9, 1.5), 26), stand=(0, 0, 0.0), focus=(0, 0, 1.3), own="#3A4258", rim=dict(light="lamp-key", k=0.75, width=0.007))


# ------------------------------------------------------------------ 2: the gene lab (Spider-Man 2099)
def flask(g, p, r, liquid, M=None):
    ball(g[liquid], (p[0], p[1], p[2] + r * 0.8), r, M=M, sub=3, sq=(1, 1, 0.8))
    cy(g["glassb"], (p[0], p[1], p[2] + r * 1.9), r * 0.3, r * 1.1, 10, M=M)
    cy(g["metal"], (p[0], p[1], p[2] + r * 2.5), r * 0.36, r * 0.12, 10, M=M)


def lab():
    sc = bpy.context.scene
    kit.S["sc"], kit.S["ph"], kit.PH = sc, True, W.DISK
    rng = np.random.default_rng(99)
    M = dict(
        panel=dress.worn("l-panel", "#747A9C", "#B9BEDA", 0.36, coat=0.25, scuff=0.45, dirt="#3A3E58", scale=2.6),
        dark=dress.worn("l-dark", "#23262E", "#6E7480", 0.34, metal=0.5, scuff=0.0, scale=5),
        yellow=dress.worn("l-yellow", "#B87A10", "#F0D488", 0.45, scuff=0.0, scale=6),
        tubel=mats.glow("l-tubel", "#D6E4FF", 5.0),
        cyan=mats.glow("l-cyan", "#4AD8FF", 2.2),
        back=plainm("l-back", "#24262B", 0.6, noise=0.2),
        floor=dress.worn("l-floor", "#15171C", "#4A4E58", 0.16, coat=0.6, scuff=0.35, dirt="#08090B", scale=1.3),
        metal=dress.worn("l-metal", "#444952", "#A8AEB8", 0.3, metal=0.85, scuff=0.0, dirt="#2A2D33", scale=6),  # (worn edges are for flat boards: on a round foot they were rust)
        rubber=plainm("l-rubber", "#191A1E", 0.6, noise=0.15),
        amber=mats.glow("l-amber", "#FF8A1E", 1.9),
        lime=mats.glow("l-lime", "#8CDC1C", 1.9),
        limesoft=mats.glow("l-limesoft", "#86D61E", 0.85),
        ambersoft=mats.glow("l-ambersoft", "#FFB45A", 1.2),
        white=mats.glow("l-white", "#DDE8FF", 0.7),
        screen=mats.glow("l-screen", "#0E1C18", 0.6),
        grid=mats.glow("l-grid", "#2E5A3E", 0.7),
        glass=glass("l-glass", "#22306A", 0.08),
        glassb=glass("l-glassb", "#E8F2EA", 0.3),
        seat=plainm("l-seat", "#8A5A2E", 0.55, noise=0.25),
    )
    g = Groups()
    # the room: black tiles with seams, cream wall panels with a strip of amber light between them, a dark ceiling with lit panels
    for i in range(-5, 5):
        for j in range(-6, 8):
            bx(g["floor"], (i * 1.2 + 0.6, j * 1.2 - 0.4, -0.05), (1.17, 1.17, 0.1))
    bx(g["back"], (0, 0.5, -0.13), (12.4, 18, 0.1))
    bx(g["back"], (0, 0.5, 4.78), (12.4, 18, 0.3))
    for sx in (-1, 1):
        bx(g["back"], (sx * 5.8, 0.5, 2.3), (0.3, 17, 4.8))
        for j in range(11):
            y = -7.5 + 1.6 * j
            for z, h in ((0.78, 1.28), (2.05, 1.1), (3.88, 1.3)):
                bx(g["panel"], (sx * 5.6, y, z), (0.12, 1.53, h))
            bx(g["metal"], (sx * 5.53, y + 0.6, 2.05), (0.03, 0.12, 0.5))
            for z, h in ((0.78, 1.28), (2.05, 1.1), (3.88, 1.3)):  # a bolt in every corner, and a sunk plate on every other panel
                for q in (-0.68, 0.68):
                    for w_ in (-1, 1):
                        cy(g["metal"], (sx * 5.535, y + q, z + w_ * (h / 2 - 0.09)), 0.022, 0.02, 8, rot=(0, math.pi / 2, 0))
                if (j + int(z)) % 2:
                    bx(g["dark"], (sx * 5.54, y - 0.2, z), (0.02, 0.86, h * 0.5))
                    for i in range(4):
                        bx(g["panel"], (sx * 5.527, y - 0.2, z - h * 0.17 + h * 0.113 * i), (0.02, 0.76, 0.045))
        bx(g["amber"], (sx * 5.63, 0.5, 2.92), (0.05, 16.6, 0.12))
        bx(g["metal"], (sx * 5.55, 0.5, 0.07), (0.16, 16.6, 0.14))
        W.light("AREA", (sx * 5.2, 1.0, 2.9), (0, 1.0, 1.2), "#FF9A2E", 210, 7.0, f"strip{sx}", False)
    for j, y in enumerate((-3.6, 0.2, 4.0)):
        for x in (-2.5, 2.5):
            bx(g["metal"], (x, y, 4.6), (2.5, 1.2, 0.08))
            bx(g["white"], (x, y, 4.57), (2.2, 0.9, 0.05))
            W.light("AREA", (x, y, 4.5), (x, y, 0), "#BFD0FF", 130, 1.6, f"ceil{j}{x}", False)
    # strips of light down the room in their housings, beams across the ceiling, trays of cable between them: nothing up there is empty
    for x in (-1.25, 1.25):
        bx(g["dark"], (x, 0.4, 4.3), (0.34, 14.6, 0.12))
        for y in np.arange(-6.4, 7.6, 1.55):
            bx(g["tubel"], (x, y, 4.225), (0.16, 1.32, 0.035))
            for q in (-0.7, 0.7):
                tube(g["metal"], (x, y + q, 4.36), (x, y + q, 4.63), 0.012, 6)
    for y in np.arange(-6.6, 7.6, 2.0):
        bx(g["dark"], (0, y, 4.52), (11.2, 0.2, 0.26))
        for x in (-5.2, 5.2):
            bx(g["dark"], (x, y, 4.2), (0.5, 0.18, 0.5), (0, math.radians(45), 0))
    for x in (-2.9, 0.0, 2.9):
        bx(g["metal"], (x, 0.4, 4.36), (0.42, 14.4, 0.03))
        for q in (-0.21, 0.21):
            bx(g["metal"], (x + q, 0.4, 4.4), (0.02, 14.4, 0.1))
        for i, c in enumerate(("rubber", "amber" if x else "rubber", "rubber", "lime" if x == 0 else "rubber")):
            tube(g["rubber"], (x - 0.13 + 0.09 * i, -6.8, 4.41), (x - 0.13 + 0.09 * i, 7.6, 4.41), 0.03, 6)
    tube(g["metal"], (-4.5, -8, 4.1), (-4.5, 7.8, 4.1), 0.3, 16)  # a duct, and three pipes on the other side
    for y in np.arange(-7, 8, 1.9):
        cy(g["metal"], (-4.5, y, 4.1), 0.33, 0.1, 16, rot=(math.pi / 2, 0, 0))
        bx(g["metal"], (-4.5, y, 4.5), (0.06, 0.06, 0.4))
    for k, r in enumerate((0.09, 0.06, 0.06)):
        tube(g["panel" if k == 1 else "metal"], (4.2 + 0.3 * k, -8, 4.3), (4.2 + 0.3 * k, 7.8, 4.3), r, 10)
    for y in np.arange(-6.5, 8, 2.6):
        bx(g["metal"], (4.5, y, 4.42), (1.0, 0.08, 0.3))

    # the back wall is a window on the city
    bx(g["panel"], (0, 8.1, 0.45), (11.4, 0.3, 0.9))
    bx(g["panel"], (0, 8.1, 4.4), (11.4, 0.3, 0.5))
    for x in (-5.05, 5.05):
        bx(g["panel"], (x, 8.1, 2.5), (1.3, 0.3, 3.3))
    for i in range(-2, 3):
        bx(g["metal"], (i * 2.2, 8.02, 2.52), (0.14, 0.22, 3.3))
    bx(g["metal"], (0, 8.02, 3.3), (8.8, 0.18, 0.08))
    bx(g["glass"], (0, 8.1, 2.52), (8.8, 0.03, 3.3))
    bx(g["metal"], (0, 7.86, 0.92), (9.2, 0.3, 0.06))
    for i in range(-7, 8):
        bx(g["metal"], (i * 0.6, 7.93, 0.45), (0.42, 0.04, 0.5))
        for k in range(4):
            bx(g["back"], (i * 0.6, 7.9, 0.28 + 0.11 * k), (0.34, 0.03, 0.04))

    # the tank he walked out of: a foot, a glass tube with the lime light in it, a head, conduits to the ceiling, cables on the floor
    tx, ty = -0.5, 3.5
    cy(g["metal"], (tx, ty, 0.18), 1.4, 0.36, 32, 1.3)
    cy(g["panel"], (tx, ty, 0.44), 1.2, 0.16, 32)
    cy(g["metal"], (tx, ty, 0.56), 1.05, 0.08, 32)
    for a in np.linspace(0, 2 * math.pi, 16, endpoint=False):
        ball(g["amber"], (tx + 1.21 * math.cos(a), ty + 1.21 * math.sin(a), 0.44), 0.04)
    # (the glass is its own object, "lab-tankglass": film.py shuts it on him and opens it again. Nothing stands inside the tube:
    # a card stands in its middle, so the lime light is a disc under his feet, one over his head and a strip up every post)
    cy(g["tankglass"], (tx, ty, 1.9), 0.98, 2.6, 32)
    cy(g["lime"], (tx, ty, 0.605), 0.78, 0.02, 32)
    cy(g["limesoft"], (tx, ty, 3.19), 0.9, 0.03, 32)
    for r0, z, th in ((0.76, 0.622, 0.02), (0.5, 0.62, 0.014), (0.24, 0.62, 0.014), (0.88, 3.165, 0.03), (0.6, 3.17, 0.022), (0.3, 3.17, 0.022)):
        for k in range(36):
            a, b = k * math.pi / 18, (k + 1) * math.pi / 18
            tube(g["dark"], (tx + r0 * math.cos(a), ty + r0 * math.sin(a), z), (tx + r0 * math.cos(b), ty + r0 * math.sin(b), z), th, 6)
    for k in range(12):
        a = k * math.pi / 6 + 0.13
        tube(g["dark"], (tx + 0.24 * math.cos(a), ty + 0.24 * math.sin(a), 0.616), (tx + 0.76 * math.cos(a), ty + 0.76 * math.sin(a), 0.616), 0.009, 6)
        tube(g["dark"], (tx + 0.3 * math.cos(a), ty + 0.3 * math.sin(a), 3.17), (tx + 0.88 * math.cos(a), ty + 0.88 * math.sin(a), 3.17), 0.016, 6)
    cy(g["dark"], (tx, ty, 3.15), 0.12, 0.1, 18)
    for k in range(24):  # round its foot: bolts, a grille, and the yellow and black that says keep off
        a = k * math.pi / 12
        cy(g["metal"], (tx + 1.32 * math.cos(a), ty + 1.32 * math.sin(a), 0.37), 0.035, 0.03, 6)
        bx(g["yellow" if k % 2 else "rubber"], (tx + 1.62 * math.cos(a), ty + 1.62 * math.sin(a), 0.004), (0.14, 0.41, 0.012), (0, 0, a))
        bx(g["dark"], (tx + 1.375 * math.cos(a), ty + 1.375 * math.sin(a), 0.17), (0.03, 0.2, 0.2), (0, 0, a))
    for a in (0.8, 2.35, 3.9, 5.5):
        tube(g["limesoft"], (tx + 0.975 * math.cos(a), ty + 0.975 * math.sin(a), 0.64), (tx + 0.975 * math.cos(a), ty + 0.975 * math.sin(a), 3.16), 0.03, 6)
    cy(g["metal"], (tx, ty, 3.45), 1.25, 0.5, 32, 1.05)
    cy(g["panel"], (tx, ty, 3.78), 1.0, 0.16, 32)
    for a in (0.8, 2.35, 3.9, 5.5):
        tube(g["metal"], (tx + 1.04 * math.cos(a), ty + 1.04 * math.sin(a), 0.5), (tx + 1.04 * math.cos(a), ty + 1.04 * math.sin(a), 3.3), 0.055)
    for a in np.linspace(0.3, 5.9, 6):
        p0, p1 = Vector((tx + 0.6 * math.cos(a), ty + 0.6 * math.sin(a), 3.8)), Vector((tx + 1.0 * math.cos(a), ty + 1.0 * math.sin(a), 4.25))
        tube(g["rubber"], p0, p1, 0.07)
        tube(g["rubber"], p1, (p1.x, p1.y, 4.65), 0.07)
    for k, pts in enumerate((((tx - 1.3, ty, 0.05), (-2.6, 3.0, 0.05), (-3.6, 1.6, 0.05), (-4.6, 1.2, 0.05)), ((tx - 1.2, ty - 0.5, 0.05), (-2.4, 2.2, 0.05), (-3.2, 0.2, 0.05), (-4.6, -0.3, 0.05)), ((tx + 1.3, ty + 0.2, 0.05), (2.0, 3.4, 0.05), (2.9, 2.9, 0.05)))):
        for a, b in zip(pts, pts[1:]):
            tube(g["rubber"], a, b, 0.05)
            ball(g["rubber"], b, 0.05)
    lamp_light((tx, ty, 1.9), "#C6FF4A", 520, "tank", 0.5)

    # the wall of screens he ran it from, and a chair pushed back
    bx(g["metal"], (-5.1, 0.6, 0.45), (0.7, 4.6, 0.86))
    bx(g["panel"], (-4.95, 0.6, 0.92), (1.05, 4.8, 0.08))
    for k in range(3):
        y = -0.9 + 1.5 * k
        bx(g["metal"], (-5.3, y, 1.25), (0.08, 0.12, 0.6))
        bx(g["metal"], (-5.22, y, 1.85), (0.08, 1.3, 0.82), (0, math.radians(-8), 0))
        bx(g["screen"], (-5.17, y, 1.85), (0.02, 1.18, 0.7), (0, math.radians(-8), 0))
        for i in range(6):  # the bars, each built of small lit cells
            for c_ in range(int(rng.integers(2, 9))):
                bx(g["lime" if (i + k) % 3 else "amber"], (0.006, -0.5 + 0.095 * i, -0.28 + 0.045 * c_), (0.006, 0.07, 0.034), M=Matrix.Translation((-5.155, y, 1.85)) @ Matrix.Rotation(math.radians(-8), 4, "Y"))
        T_ = Matrix.Translation((-5.155, y, 1.85)) @ Matrix.Rotation(math.radians(-8), 4, "Y")  # (on the screen: x out of it, y along it, z up it)
        on = lambda m_, yy, zz, w_, h_: bx(g[m_], (0.004, yy, zz), (0.006, w_, h_), M=T_)
        on("limesoft", -0.36, 0.3, 0.34, 0.028)  # a title, a row of small print, a clock
        for i in range(5):
            on("limesoft", -0.5 + 0.1 * i, 0.255, 0.06, 0.012)
        on("cyan", 0.44, 0.3, 0.2, 0.03)
        for i in range(5):  # the grid it is drawn on
            on("grid", 0.0, -0.3 + 0.12 * i, 1.12, 0.006)
        for i in range(9):
            on("grid", -0.56 + 0.14 * i, -0.06, 0.006, 0.5)
        wv = [(0.01, 0.12 + 0.036 * i, 0.12 + 0.07 * math.sin(i * 1.1 + k) * math.sin(i * 0.31 + 0.4)) for i in range(13)]
        for p_, q_ in zip(wv, wv[1:]):
            tube(g["cyan"], T_ @ Vector(p_), T_ @ Vector(q_), 0.006, 5)
        for i in range(6):
            on("limesoft" if i % 3 else "amber", 0.22 + 0.05 * (i % 2), -0.06 - 0.045 * i, 0.2 + 0.1 * ((i * 7) % 3), 0.014)
        bx(g["dark"], (0.0, 0.0, 0.385), (0.05, 1.32, 0.05), M=T_)
        bx(g["dark"], (0.0, 0.0, -0.385), (0.05, 1.32, 0.05), M=T_)
        bx(g["metal"], (-4.75, y, 0.975), (0.32, 0.8, 0.03))
        for r_ in range(3):  # keys
            for i in range(13):
                bx(g["dark"], (-4.84 + 0.075 * r_, y - 0.34 + 0.056 * i, 0.998), (0.055, 0.042, 0.02))
        for i in range(5):
            ball(g["amber" if i % 2 else "limesoft"], (-4.52, y - 0.3 + 0.15 * i, 0.98), 0.025)
    cx_, cy_ = -3.6, 1.2
    for a in np.linspace(0, 2 * math.pi, 5, endpoint=False):
        tube(g["metal"], (cx_, cy_, 0.08), (cx_ + 0.36 * math.cos(a), cy_ + 0.36 * math.sin(a), 0.05), 0.03)
    cy(g["metal"], (cx_, cy_, 0.3), 0.04, 0.5, 8)
    bx(g["seat"], (cx_, cy_, 0.58), (0.56, 0.56, 0.1), (0, 0, 0.5))
    bx(g["seat"], (cx_ + 0.22, cy_ + 0.12, 1.0), (0.1, 0.52, 0.7), (0, 0.12, 0.5))

    # the thing itself on a stand: the double helix he tried to put back, one strand lime, the other amber
    hx, hy = -3.4, 4.5
    cy(g["metal"], (hx, hy, 0.25), 0.7, 0.5, 24, 0.6)
    cy(g["panel"], (hx, hy, 0.56), 0.55, 0.12, 24)
    cy(g["limesoft"], (hx, hy, 0.63), 0.45, 0.02, 24)
    cy(g["metal"], (hx, hy, 4.3), 0.3, 0.5, 24, 0.42)
    cy(g["limesoft"], (hx, hy, 4.04), 0.26, 0.02, 24)
    hel = [(0.9 + 2.9 * t, t * 3.2 * math.pi) for t in np.linspace(0, 1, 44)]
    P1 = [Vector((hx + 0.4 * math.cos(a), hy + 0.4 * math.sin(a), z)) for z, a in hel]
    P2 = [Vector((hx - 0.4 * math.cos(a), hy - 0.4 * math.sin(a), z)) for z, a in hel]
    for i in range(43):
        tube(g["lime"], P1[i], P1[i + 1], 0.05)
        tube(g["amber"], P2[i], P2[i + 1], 0.05)
        if i % 3 == 0:
            tube(g["white"], P1[i], P2[i], 0.028, 6)
    lamp_light((hx, hy, 2.3), "#FFD08A", 200, "helix", 0.4, False)

    # shelves of flasks on the right wall
    for z in (1.0, 1.65, 2.3):
        bx(g["panel"], (5.3, -1.6, z), (0.5, 3.6, 0.05))
        for k in range(7):
            flask(g, (5.3, -3.1 + 0.5 * k + rng.uniform(-0.05, 0.05), z + 0.03), rng.uniform(0.09, 0.13), ("limesoft", "glassb", "ambersoft", "glassb")[(k + int(z * 3)) % 4])
    for y in (-3.4, 0.2):
        bx(g["metal"], (5.3, y, 1.4), (0.5, 0.06, 2.2))
    bench_y = 6.95
    bx(g["dark"], (2.9, bench_y, 0.42), (3.7, 0.7, 0.84))  # a bench along the window: drawers, a lit edge, and the work standing on it
    bx(g["panel"], (2.9, bench_y - 0.02, 0.88), (3.86, 0.84, 0.07))
    bx(g["amber"], (2.9, bench_y - 0.445, 0.845), (3.8, 0.012, 0.022))
    for i in range(6):
        for z in (0.24, 0.6):
            bx(g["metal"], (1.4 + 0.6 * i, bench_y - 0.36, z), (0.54, 0.03, 0.3))
            bx(g["panel"], (1.4 + 0.6 * i, bench_y - 0.385, z + 0.08), (0.22, 0.03, 0.025))
    for x in (1.35, 3.95):  # two microscopes
        bx(g["dark"], (x, bench_y, 0.94), (0.24, 0.34, 0.05))
        bx(g["dark"], (x, bench_y + 0.13, 1.12), (0.09, 0.08, 0.36))
        cy(g["metal"], (x, bench_y - 0.05, 1.3), 0.04, 0.34, 12, rot=(math.radians(-24), 0, 0))
        cy(g["dark"], (x, bench_y - 0.02, 1.08), 0.03, 0.12, 10)
        cy(g["limesoft"], (x, bench_y - 0.04, 0.985), 0.05, 0.015, 14)
    for i in range(7):  # tubes in a rack, a spinner with its lid up, flasks
        cy(g[("limesoft", "ambersoft", "cyan")[i % 3]], (1.95 + 0.07 * i, bench_y - 0.12, 1.03), 0.018, 0.16, 8)
        cy(g["glassb"], (1.95 + 0.07 * i, bench_y - 0.12, 1.06), 0.026, 0.24, 8)
    bx(g["metal"], (2.16, bench_y - 0.12, 1.0), (0.54, 0.09, 0.02))
    cy(g["panel"], (2.95, bench_y, 1.02), 0.24, 0.22, 24, 0.21)
    cy(g["dark"], (2.95, bench_y, 1.14), 0.18, 0.02, 24)
    cy(g["cyan"], (2.95, bench_y - 0.235, 1.02), 0.022, 0.02, 10, rot=(math.pi / 2, 0, 0))
    for x, r, k in ((3.35, 0.1, "ambersoft"), (3.58, 0.08, "limesoft"), (4.4, 0.11, "limesoft")):
        flask(g, (x, bench_y, 0.915), r, k)
    ax = [Vector(v) for v in ((4.75, 5.9, 0.0), (4.75, 5.9, 0.85), (4.45, 6.0, 1.95), (3.65, 6.35, 2.25), (3.3, 6.6, 1.85))]  # an arm that hands things over: a foot, three limbs, a claw
    cy(g["dark"], ax[0] + Vector((0, 0, 0.1)), 0.36, 0.2, 20, 0.3)
    for i, (a, b) in enumerate(zip(ax, ax[1:])):
        tube(g["yellow" if i in (1, 2) else "dark"], a, b, (0.15, 0.1, 0.08, 0.05)[i], 14)
        ball(g["metal"], b, (0.17, 0.14, 0.11, 0.07)[i])
        cy(g["amber"], b, (0.176, 0.146, 0.115, 0.0)[i] or 0.01, 0.03, 16, rot=(math.pi / 2, 0, 0))
    for sx in (-1, 1):
        tube(g["metal"], ax[-1], ax[-1] + Vector((0.09 * sx, 0, -0.12)), 0.02, 6)
        tube(g["metal"], ax[-1] + Vector((0.09 * sx, 0, -0.12)), ax[-1] + Vector((0.03 * sx, 0, -0.24)), 0.016, 6)
    for i, x in enumerate((-4.9, -4.25, -1.95)):  # cabinets of machines at the back, their lamps on
        bx(g["dark"], (x, 7.2, 1.0), (0.6, 0.66, 2.0))
        for k in range(8):
            z = 0.22 + 0.225 * k
            bx(g["metal"], (x, 6.86, z), (0.52, 0.03, 0.19))
            for c_ in range(5):
                bx(g[("lime", "amber", "cyan", "limesoft")[int(rng.integers(4))]], (x - 0.18 + 0.055 * c_, 6.842, z + 0.04), (0.024, 0.012, 0.024))
            bx(g["rubber"], (x + 0.12, 6.842, z), (0.2, 0.012, 0.1))
    for x, y in ((5.05, 4.5), (5.05, 4.95), (5.05, 5.35)):  # gas bottles on their rail
        cy(g["yellow" if y < 4.6 else "panel"], (x, y, 0.72), 0.17, 1.3, 18)
        ball(g["yellow" if y < 4.6 else "panel"], (x, y, 1.37), 0.17, sq=(1, 1, 0.8))
        cy(g["metal"], (x, y, 1.56), 0.05, 0.14, 10)
    bx(g["metal"], (5.05, 4.93, 1.02), (0.4, 1.4, 0.04))
    for a in (-0.42, -0.36):  # a line of light let into the floor, from the door to the tank
        bx(g["ambersoft"], (tx + a * 0 + (1.95 if a < -0.4 else -1.95), 0.0, 0.004), (0.035, 13.0, 0.008))
    M["tankglass"] = glass("l-tankglass", "#C6FF4A", 0.045)  # (thin: at the windows' own thickness, lit from inside, it was milk)
    g.flush("lab", M, bevel=dict(tubel=0.0, cyan=0.0, grid=0.0, dark=0.008, yellow=0.008, tankglass=0.0, floor=0.012, panel=0.02, metal=0.012, back=0.0, glass=0.0, glassb=0.0, lime=0.0, amber=0.0, white=0.0, screen=0.0, limesoft=0.0, ambersoft=0.0, rubber=0.0), no_shadow=("tubel", "cyan", "grid", "glass", "tankglass", "glassb", "lime", "limesoft", "amber", "ambersoft", "white", "screen"))

    # outside: towers of a city that never goes dark, far below and far above
    AIR = "#5A3A78"
    city = dress.fade(dress.towerface("l-city", "#4A4470", "#2E2C54", "#FFB45A", "#5AD8FF", 0.3, 4.2, glassy="#2A2458"), AIR, 190, 0.86)
    dark = dress.fade(plainm("l-citytop", "#2A2444", 0.7, noise=0.2), AIR, 190, 0.86)
    r = np.random.default_rng(2099)
    spots = [(r.uniform(-120, 120), r.uniform(45, 240), r.uniform(9, 19), r.uniform(9, 16), r.uniform(-30, 95)) for _ in range(52)]
    dress.towers("city", city, r, spots, dark, z0=-130, beacon=mats.glow("l-beacon", "#FF4A3A", 6.0), strips=mats.glow("l-strip", "#6AE0FF", 5.0))
    # cars in the air between the towers, two lanes of them, all through the scene
    for i, (y, z, v, col, n) in enumerate(((38, 9.5, 0.10, "#FFE2B0", 16), (43, 12.0, -0.13, "#FF5A3A", 16), (70, 3.0, 0.16, "#FFE2B0", 22))):
        bm = bmesh.new()
        for _ in range(n):
            bx(bm, (rng.uniform(-60, 60), y + rng.uniform(-0.8, 0.8), z + rng.uniform(-0.5, 0.5)), (0.9, 0.3, 0.16))
        o = W.obj(f"lane{i}", bm, mats.glow(f"l-car{i}", col, 9.0))
        o.visible_shadow = False
        for f in (240, 1010):
            o.location.x = v * (f - 700)
            o.keyframe_insert("location", index=0, frame=f)
        for fc in (o.animation_data.action.layers[0].strips[0].channelbags[0].fcurves):
            for kp in fc.keyframe_points:
                kp.interpolation = "LINEAR"
    key = W.light("SPOT", (2.6, -2.8, 4.3), (0, 0, 1.3), "#FFE2B8", 1700, 0.5, "key")
    key.data.spot_size, key.data.spot_blend = math.radians(48), 0.8
    dress.photo_sky(W.DISK + "/dl_hdri/kloofendal_48d_partly_cloudy_puresky_4k.hdr", "#FF7A4A", "#8A3E8E", "#1A1444", "#FF9A78", "#3A2560", turn=60, k=0.75, light=0.8, sun=Vector((0.35, 0.93, 0.03)).normalized(), glow="#FF9A50", glow_k=0.45, lift=2.2)
    kit.haze((0, 2.3, -0.5), (11.2, 4.5, 16), "#C8D4E8", 0.014, 0.55)
    kit.haze((0, -90, 90), (500, 260, 160), "#C05A9A", 0.0045, 0.4, name="city-air")
    return dict(cam=((1.75, -3.1, 1.0), (-0.4, 1.2, 1.55), 26), stand=(0, 0, 0.0), focus=(0, 0, 1.3), own="#34406A", rim=dict(light="tank", k=0.8, width=0.007))


# ------------------------------------------------------------------ 3: the rooftop (the Scarlet Spider)
SUN = Vector((-0.5, 0.8, 0.3)).normalized()  # toward the sun: low, behind and to the left (shadows run long toward the camera; the stair house shades nobody)


def vent(g, x, y, h=0.9, r=0.11):
    cy(g["metal"], (x, y, h / 2), r, h, 12)
    cy(g["metal"], (x, y, 0.04), r * 1.8, 0.08, 12)
    cy(g["metal"], (x, y, h + 0.1), r * 2.1, 0.22, 12, r * 0.4)
    cy(g["metal"], (x, y, h - 0.03), r * 1.3, 0.05, 12)


def roof():
    sc = bpy.context.scene
    kit.S["sc"], kit.S["ph"], kit.PH = sc, True, W.DISK
    rng = np.random.default_rng(7)
    M = dict(
        brick=dress.brick("r-brick", "#B07C52", "#875636", "#8E7A64", soot="#2E1E20", grime=0.45),
        trim=dress.worn("r-trim", "#CDBFA4", "#E2D6BE", 0.75, scuff=0.4, scale=4, dirt="#4A3A32"),
        town=dress.brick("r-town", "#8E6A5C", "#6A4C4C", "#8A766C", soot="#241C28", grime=0.6),
        towntrim=dress.worn("r-towntrim", "#A8989A", "#C6B8B4", 0.8, scuff=0.3, scale=3, dirt="#30283A"),
        townlit=interior("r-townlit", "#FFB45E", "#2A1A14", 1.5),
        townpane=plainm("r-townpane", "#1C2236", 0.06, noise=0.0, bump=0.0),
        wood=kit.ph("r-wood", "weathered_planks", "#8A6A4A", 0.7, 1.2, 0.8, 0.8),
        leaf=plainm("r-leaf", "#4E6E3A", 0.7, noise=0.4, scale=14),
        rubber=plainm("r-rubber", "#2E5A46", 0.45, noise=0.2),
        green=kit.ph("r-tank", "weathered_planks", "#4E6B58", 0.7, 1.4, 0.8, 0.9),
        metal=kit.ph("r-metal", "rusty_metal_04", "#7E8A84", 0.45, 1.3, 0.5, 0.6),
        iron=plainm("r-iron", "#3B4440", 0.5, 0.7, noise=0.3, scale=9),
        door=dress.worn("r-door", "#3D6450", "#A79E84", 0.42, coat=0.25, scuff=0.7),
        brass=plainm("r-brass", "#B58A3C", 0.3, 1.0, noise=0.2),
        globe=mats.glow("r-globe", "#FFE2A8", 8.0),
        lit=mats.glow("r-lit", "#FFD79A", 2.4),
        pane=plainm("r-pane", "#1A2026", 0.08, noise=0.0, bump=0.0),
        clay=plainm("r-clay", "#A8623E", 0.8, noise=0.3),
        fan=plainm("r-fan", "#22262A", 0.5, 0.6, noise=0.2),
        tar=plainm("r-tar", "#3E3A38", 0.55, noise=0.3, scale=8),
    )
    gravel = dress.slabs("r-slabs", "#70636C", "#3C343E", 1.25, joint=0.014, wet=0.45, gloss=0.6)  # (cast slabs, stained and cracked; it has rained)
    assert gravel and M["green"] and M["metal"], "a texture is missing on this disk"
    g = Groups()
    bm = bmesh.new()
    bx(bm, (0, 1, -0.15), (17, 18, 0.3))
    W.obj("roof", bm, gravel)
    # the wall round the roof, with its stone on top; a gap of iron rail where the fire ladder comes up
    for p, size in (((-8.25, 1, 0.5), (0.5, 18, 1.0)), ((8.25, 1, 0.5), (0.5, 18, 1.0)), ((-2.6, 9.75, 0.5), (11.8, 0.5, 1.0)), ((6.9, 9.75, 0.5), (3.2, 0.5, 1.0))):
        bx(g["brick"], p, size)
        bx(g["trim"], (p[0], p[1], 1.05), (size[0] + 0.16, size[1] + 0.16, 0.12))
    for x in (3.4, 5.2):
        tube(g["iron"], (x, 9.75, 0.0), (x, 9.75, 1.5), 0.04)
        tube(g["iron"], (x, 9.75, 1.5), (x, 10.5, 1.5), 0.04)
    for z in (0.5, 1.0):
        tube(g["iron"], (3.4, 9.75, z), (5.2, 9.75, z), 0.03)
    # the stair house: a door with a lamp over it (lit), a flat roof with an aerial
    sx_, sy_ = 0.5, 6.6
    bx(g["brick"], (sx_, sy_, 1.5), (3.4, 3.8, 3.0))
    bx(g["trim"], (sx_, sy_, 3.07), (3.8, 4.2, 0.16))
    bx(g["trim"], (sx_ + 0.5, sy_ - 1.92, 1.2), (1.5, 0.12, 2.4))
    bx(g["door"], (sx_ + 0.5, sy_ - 1.97, 1.12), (1.1, 0.08, 2.12))
    dx, dy = sx_ + 0.5, sy_ - 2.01
    for z, h in ((0.62, 0.62), (1.62, 0.82)):  # two sunk panels, each with a moulding round it
        bx(g["trim"], (dx, dy, z), (0.78, 0.03, h))
        bx(g["door"], (dx, dy - 0.02, z), (0.68, 0.03, h - 0.1))
        for q in (-0.39, 0.39):
            bx(g["door"], (dx + q, dy - 0.02, z), (0.045, 0.05, h + 0.045))
        for q in (-h / 2, h / 2):
            bx(g["door"], (dx, dy - 0.02, z + q), (0.82, 0.05, 0.045))
    bx(g["metal"], (dx, dy - 0.012, 0.19), (1.02, 0.015, 0.24))  # a kick plate, hinges, a lock and its handle
    for z in (0.35, 1.12, 1.9):
        cy(g["iron"], (dx - 0.56, dy - 0.01, z), 0.022, 0.16, 8)
    bx(g["brass"], (dx + 0.46, dy - 0.02, 1.1), (0.07, 0.02, 0.26))
    ball(g["brass"], (dx + 0.46, dy - 0.07, 1.12), 0.04)
    wy = sy_ - 1.9  # the wall's face
    for k in range(7):  # a louvred vent with its frame
        bx(g["metal"], (sx_ - 1.05, wy - 0.05, 2.12 + 0.075 * k), (0.62, 0.09, 0.02), (math.radians(38), 0, 0))
    for p_, s_ in (((sx_ - 1.05, wy - 0.05, 2.05), (0.74, 0.1, 0.05)), ((sx_ - 1.05, wy - 0.05, 2.66), (0.74, 0.1, 0.05)), ((sx_ - 1.4, wy - 0.05, 2.35), (0.05, 0.1, 0.66)), ((sx_ - 0.7, wy - 0.05, 2.35), (0.05, 0.1, 0.66))):
        bx(g["metal"], p_, s_)
    bx(g["fan"], (sx_ - 1.05, wy - 0.01, 2.35), (0.7, 0.02, 0.6))
    bx(g["metal"], (sx_ - 0.78, wy - 0.09, 1.38), (0.36, 0.18, 0.5))  # the meter, its pipe up the wall, its little door
    bx(g["iron"], (sx_ - 0.78, wy - 0.185, 1.38), (0.28, 0.012, 0.4))
    tube(g["metal"], (sx_ - 0.78, wy - 0.05, 1.6), (sx_ - 0.78, wy - 0.05, 2.95), 0.026)
    tube(g["metal"], (sx_ - 0.78, wy - 0.05, 0.05), (sx_ - 0.78, wy - 0.05, 1.2), 0.026)
    for z in (0.5, 1.9, 2.7):
        bx(g["iron"], (sx_ - 0.78, wy - 0.04, z), (0.1, 0.06, 0.03))
    tube(g["metal"], (sx_ + 1.58, wy - 0.07, 0.25), (sx_ + 1.58, wy - 0.07, 2.95), 0.05, 12)  # the rain pipe down the corner, into a shoe
    tube(g["metal"], (sx_ + 1.58, wy - 0.07, 0.25), (sx_ + 1.58, wy - 0.26, 0.09), 0.05, 12)
    for z in (0.7, 1.6, 2.5):
        cy(g["metal"], (sx_ + 1.58, wy - 0.07, z), 0.066, 0.05, 12)
    bx(g["metal"], (sx_, wy - 0.02, 2.93), (3.44, 0.05, 0.1))  # lead under the coping, and a course of stone low down
    bx(g["trim"], (sx_, wy - 0.02, 0.14), (3.46, 0.06, 0.28))
    for k in range(9):  # a hose on its hook
        a0 = k * 2 * math.pi / 9
        tube(g["rubber"], (sx_ - 1.32 + 0.17 * math.cos(a0), wy - 0.08, 0.9 + 0.2 * math.sin(a0)), (sx_ - 1.32 + 0.17 * math.cos(a0 + 0.7), wy - 0.08, 0.9 + 0.2 * math.sin(a0 + 0.7)), 0.028)
        tube(g["rubber"], (sx_ - 1.32 + 0.13 * math.cos(a0), wy - 0.12, 0.88 + 0.16 * math.sin(a0)), (sx_ - 1.32 + 0.13 * math.cos(a0 + 0.7), wy - 0.12, 0.88 + 0.16 * math.sin(a0 + 0.7)), 0.028)
    bx(g["trim"], (sx_ + 0.5, sy_ - 2.25, 0.06), (1.6, 0.7, 0.12))
    tube(g["iron"], (sx_ + 0.5, sy_ - 1.9, 2.7), (sx_ + 0.5, sy_ - 2.3, 2.78), 0.025)
    cy(g["iron"], (sx_ + 0.5, sy_ - 2.3, 2.72), 0.05, 0.14, 10, 0.2, rot=(math.pi, 0, 0))
    ball(g["globe"], (sx_ + 0.5, sy_ - 2.3, 2.58), 0.1)
    lamp_light((sx_ + 0.5, sy_ - 2.35, 2.5), "#FFD79A", 160, "door-lamp", 0.1, False).data.specular_factor = 0.0  # (its mirror image in the wet slabs was a white bean)
    bx(g["lit"], (sx_ + 1.71, sy_ + 0.4, 1.9), (0.04, 0.9, 0.9))
    bx(g["trim"], (sx_ + 1.72, sy_ + 0.4, 1.9), (0.05, 0.06, 0.9))
    bx(g["trim"], (sx_ + 1.72, sy_ + 0.4, 1.36), (0.2, 1.2, 0.08))
    tube(g["iron"], (sx_ - 1.0, sy_ + 1.0, 3.1), (sx_ - 1.0, sy_ + 1.0, 6.4), 0.045)
    for z, w in ((5.2, 0.9), (5.7, 0.7), (6.2, 0.5)):
        tube(g["iron"], (sx_ - 1.0 - w, sy_ + 1.0, z), (sx_ - 1.0 + w, sy_ + 1.0, z), 0.03)
    # the water tank on its iron legs: staves, hoops, a pointed roof, a ladder
    wx, wy = 4.3, 5.6
    for a in (0.785, 2.356, 3.927, 5.498):
        c, s_ = math.cos(a), math.sin(a)
        tube(g["iron"], (wx + 1.6 * c, wy + 1.6 * s_, 0), (wx + 1.25 * c, wy + 1.25 * s_, 3.3), 0.07)
        bx(g["iron"], (wx + 1.6 * c, wy + 1.6 * s_, 0.04), (0.36, 0.36, 0.08))
        b = a + math.pi / 2
        tube(g["iron"], (wx + 1.55 * c, wy + 1.55 * s_, 0.5), (wx + 1.3 * math.cos(b), wy + 1.3 * math.sin(b), 2.9), 0.035)
        tube(g["iron"], (wx + 1.55 * math.cos(b), wy + 1.55 * math.sin(b), 0.5), (wx + 1.3 * c, wy + 1.3 * s_, 2.9), 0.035)
    cy(g["iron"], (wx, wy, 3.36), 1.75, 0.14, 16)
    cy(g["green"], (wx, wy, 4.85), 1.5, 2.9, 28, 1.42)
    for z in (3.6, 4.2, 4.85, 5.5, 6.1):
        cy(g["iron"], (wx, wy, z), 1.53 - 0.027 * (z - 3.4), 0.07, 28)
    cy(g["metal"], (wx, wy, 6.9), 1.7, 1.2, 28, 0.08)
    cy(g["metal"], (wx, wy, 7.56), 0.08, 0.3, 8)
    for sx in (-0.2, 0.2):
        tube(g["iron"], (wx + sx, wy - 1.62, 0.0), (wx + sx, wy - 1.56, 6.2), 0.03)
    for z in np.arange(0.4, 6.2, 0.42):
        tube(g["iron"], (wx - 0.2, wy - 1.6, z), (wx + 0.2, wy - 1.6, z), 0.02)
    tube(g["metal"], (wx, wy, 0.2), (wx, wy, 3.3), 0.09)
    tube(g["metal"], (wx, wy, 0.2), (wx, 9.5, 0.2), 0.09)
    # machines: an air unit with two fans on blocks and its duct, vents with their caps, a chimney with two pots, pipes along the roof
    ax, ay = -5.2, 7.4
    bx(g["metal"], (ax, ay, 0.85), (2.4, 1.3, 1.2))
    for sx in (-0.9, 0.9):
        bx(g["trim"], (ax + sx, ay, 0.12), (0.3, 1.3, 0.24))
        cy(g["fan"], (ax + sx * 0.62, ay - 0.66, 0.9), 0.42, 0.04, 20, rot=(math.pi / 2, 0, 0))
        for a in (0, math.pi / 3, 2 * math.pi / 3):
            bx(g["iron"], (ax + sx * 0.62, ay - 0.69, 0.9), (0.84, 0.03, 0.05), (0, a, 0))
        cy(g["iron"], (ax + sx * 0.62, ay - 0.7, 0.9), 0.09, 0.05, 10, rot=(math.pi / 2, 0, 0))
    for i in range(8):
        bx(g["fan"], (ax - 1.21, ay - 0.45 + 0.13 * i, 0.9), (0.02, 0.07, 0.8))
    bx(g["metal"], (ax + 1.7, ay, 0.9), (1.0, 0.6, 0.6))
    bx(g["metal"], (ax + 2.2, ay, 0.45), (0.6, 0.6, 0.9))
    for x, y, h in ((2.6, 3.4, 0.9), (-6.6, 1.2, 1.2), (6.3, 0.8, 0.8), (-2.4, 8.6, 1.4), (-1.9, 2.2, 0.6)):
        vent(g, x, y, h)
    bx(g["brick"], (6.9, 3.0, 1.3), (1.0, 1.4, 2.6))
    bx(g["trim"], (6.9, 3.0, 2.66), (1.2, 1.6, 0.14))
    for sy in (-0.35, 0.35):
        cy(g["clay"], (6.9, 3.0 + sy, 3.0), 0.17, 0.6, 12, 0.13)
    for k, x in enumerate((-7.7, -7.5)):
        tube(g["metal"], (x, -6, 0.22 + 0.2 * k), (x, 9.4, 0.22 + 0.2 * k), 0.07)
    for y in np.arange(-5, 9, 2.4):
        bx(g["trim"], (-7.6, y, 0.08), (0.5, 0.25, 0.16))
    bx(g["trim"], (-3.4, 3.2, 0.14), (2.2, 1.5, 0.28))  # a skylight: a low kerb and glass lit from the room below
    bx(g["lit"], (-3.4, 3.2, 0.3), (1.9, 1.2, 0.04))
    for i in range(-1, 2):
        bx(g["iron"], (-3.4 + 0.62 * i, 3.2, 0.33), (0.05, 1.25, 0.05))
    # a pigeon loft of old boards against the left wall, a table of plants, boxes, a dish: somebody uses this roof
    lx, ly = -6.7, 4.6
    for x in (-0.95, 0.95):
        for y in (-0.6, 0.6):
            bx(g["wood"], (lx + x, ly + y, 0.95), (0.09, 0.09, 1.9))
    for z in (0.62, 1.25, 1.88):
        bx(g["wood"], (lx, ly, z), (2.05, 1.35, 0.05))
    for k in range(5):
        bx(g["wood"], (lx - 0.95 + 0.475 * k, ly - 0.62, 1.25), (0.04, 0.03, 1.3))
    bx(g["wood"], (lx, ly + 0.62, 1.25), (2.0, 0.04, 1.3))
    bx(g["metal"], (lx, ly - 0.1, 2.02), (2.4, 1.8, 0.05), (math.radians(8), 0, 0))
    for x, y, w_ in ((-6.9, 2.4, 0.9), (7.2, 6.4, 1.1), (-7.1, -1.4, 1.0)):  # plants in boxes
        bx(g["wood"], (x, y, 0.2), (0.5, w_, 0.4))
        for k in range(26):
            a0, h = rng.uniform(0, 6.28), rng.uniform(0.2, 0.62)
            ball(g["leaf"], (x + rng.uniform(-0.2, 0.2), y + rng.uniform(-0.5, 0.5) * w_, 0.38 + h * 0.6), rng.uniform(0.05, 0.12), sub=1, sq=(1, 1, 0.7))
    for x, y, s_, a0 in ((-1.75, 5.3, 0.55, 0.2), (-2.25, 5.75, 0.6, -0.3), (-1.85, 5.35, 0.4, 0.6)):  # boxes by the stair house
        z = 0.55 if s_ < 0.5 else 0.0
        bx(g["wood"], (x, y, z + s_ / 2), (s_, s_, s_), (0, 0, a0))
    cy(g["metal"], (sx_ + 1.1, sy_ + 0.2, 3.5), 0.04, 0.7, 8)
    cy(g["metal"], (sx_ + 1.1, sy_ + 0.05, 3.95), 0.5, 0.12, 24, 0.08, rot=(math.radians(62), 0, 0.3))
    # the neighbours: real fronts, brick, windows with frames and sills, some of them lit; tanks and huts on their roofs
    AIR = "#7E5C98"  # (what the evening does to whatever is far: violet, never red, so that only he is red)
    keep = {k: g.pop(k) for k in list(g)}
    T_ = dict(M, brick=M["town"], trim=M["towntrim"], lit=M["townlit"], pane=M["townpane"])
    r5 = np.random.default_rng(12)
    for x, y, w_, top, fl, bays in ((-17.5, 22, 13, 7.0, 6, 5), (-4.2, 27, 12.5, 3.2, 5, 5), (9.6, 24, 12, 5.6, 6, 5), (22.5, 21, 12, 3.0, 5, 5), (-31, 30, 13, 9, 6, 5)):
        facade(g, at(x, y, 0, -14), w_, 14 + top, fl, bays, r5, lit=0.2, first=2, body=9)
        for k in range(3):
            bx(g["trim"], (x + r5.uniform(-0.35, 0.35) * w_, y + r5.uniform(2, 7), top + 0.7), (r5.uniform(1.2, 2.6), 1.6, 1.4))
        tx_, ty_ = x + r5.uniform(-0.25, 0.25) * w_, y + 3.4
        for a0 in (0.785, 2.356, 3.927, 5.498):
            tube(g["iron"], (tx_ + 1.1 * math.cos(a0), ty_ + 1.1 * math.sin(a0), top), (tx_ + 0.9 * math.cos(a0), ty_ + 0.9 * math.sin(a0), top + 2.2), 0.07)
        cy(g["green"], (tx_, ty_, top + 3.4), 1.15, 2.3, 20, 1.08)
        cy(g["metal"], (tx_, ty_, top + 5.0), 1.3, 0.9, 20, 0.06)
    for k in ("town", "towntrim", "townlit", "townpane"):
        dress.fade(M[k], AIR, 95, 0.8)
    far_green, far_metal, far_iron = (dress.fade(plainm(n, c, 0.8, noise=0.3), AIR, 95, 0.8) for n, c in (("r-fargreen", "#4E6058"), ("r-farmetal", "#7E7E88"), ("r-fariron", "#3E3A48")))
    g.flush("next", dict(T_, green=far_green, metal=far_metal, iron=far_iron), bevel=dict(brick=0.0, trim=0.03, pane=0.0, lit=0.0, green=0.0, metal=0.0, iron=0.0), no_shadow=tuple(T_))
    g.update(keep)
    g.flush("roof", M, bevel=dict(wood=0.01, leaf=0.0, rubber=0.0, brass=0.004, door=0.006, brick=0.03, trim=0.02, metal=0.02, iron=0.006, green=0.0, lit=0.0, globe=0.0, pane=0.0), no_shadow=("lit", "globe"))

    # the town: neighbours close by with their own tanks, towers behind them, their windows starting to come on
    far = dress.fade(dress.towerface("r-far", "#7E6C8E", "#4E4668", "#FFC27A", "#CFE4FF", 0.22, 3.0, glassy="#3A3050"), AIR, 210, 0.92)
    dark = dress.fade(plainm("r-fartop", "#4A3E54", 0.8, noise=0.2), AIR, 210, 0.92)
    r = np.random.default_rng(21)
    spots = [(r.uniform(-170, 170), r.uniform(60, 260), r.uniform(12, 24), r.uniform(12, 20), r.uniform(6, 62)) for _ in range(46)]
    spots += [(-26, 58, 14, 14, 34), (-13, 95, 13, 13, 58), (13, 88, 15, 13, 40), (31, 66, 14, 14, 30), (3, 140, 16, 14, 66), (-44, 80, 16, 14, 52), (52, 90, 15, 14, 48)]
    dress.towers("far", far, r, spots, dark, z0=-60, beacon=mats.glow("r-beacon", "#FF6A4A", 4.0))
    W.light("SUN", (0, 0, 0), -SUN, "#FF8A3E", 8.5, math.radians(1.6), "sun").data.specular_factor = 0.0  # (its disc in the wet floor was a white hole; the glow of the sky gives the gleam)
    W.light("AREA", (-5.5, -4.0, 3.6), (0, 0, 1.3), "#FFC08A", 210, 3.8, "key", False)
    W.light("AREA", (5.5, -4.5, 3.0), (0, 0, 1.2), "#5E7CFF", 230, 4.5, "fill", False)
    # (the clouds of a photographed sky on the owner's disk, in this rooftop's own evening colours)
    dress.photo_sky(W.DISK + "/dl_hdri/kloofendal_48d_partly_cloudy_puresky_4k.hdr", "#FF9A52", "#D8648A", "#3A3490", "#FFC48C", "#7A4488", turn=60, k=0.95, light=0.9, sun=SUN, glow="#FFB566", glow_k=0.42, lift=2.2)
    kit.haze((0, -5, -170), (700, 70, 300), "#B86A98", 0.0019, 0.5)  # (low: a box up into the sky veils the sky flat)
    return dict(cam=((-1.6, -3.2, 0.9), (0.35, 0.9, 1.5), 26), stand=(0, 0, 0.0), focus=(0, 0, 1.3), rim=dict(light="sun", k=0.6, width=0.005))


SETS = {"street": street, "lab": lab, "roof": roof}
