# The set of the Doom Short's look test: the open terrace of Castle Doom on a mountain, in falling snow at nightfall.
# Front is -Y (the camera's side). Near: a brazier and a column. Middle: the carpet, the steps, the throne. Far: the great arch,
# the moon in it, snow peaks. Palette: blue-violet stone, crimson cloth, amber fire. Green is kept for Doom alone.
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "looktest"), os.path.join(HERE, "..", "lib")]
import kit
import mats
import sculpt as s
import world as W
from cast import turned

MOON = Vector((-15, 400, 100))  # in the arch, over the throne, seen from the terrace
LIGHT = Vector((1.0, 0.6, 0.7)).normalized()  # where its light comes from: steeper and from the side, or the back wall would shade the whole terrace
FIRES = [(-2.3, 1.0), (2.3, 1.0), (-2.3, 6.2), (2.3, 6.2), (-1.9, -4.4)]


def brazier(x, y, k):
    iron = mats.iron()
    f = s.add(0.02, turned([(0, 0.26), (0.05, 0.24), (0.09, 0.07), (0.80, 0.05), (0.92, 0.12), (1.00, 0.34), (1.16, 0.40), (1.19, 0.40)], (x, y)), s.ring((x, y, 0.55), 0.07, 0.02))
    s.mesh(f"brazier{k}", s.cut(0.01, f, s.ell((x, y, 1.24), (0.35, 0.35, 0.12))), (x - 0.45, y - 0.45, -0.01), (x + 0.45, y + 0.45, 1.22), 0.014, iron)
    rng = np.random.default_rng(k)
    tongues = [s.cap((x + dx, y + dy, 1.16), (x + dx * 0.4 + rng.uniform(-0.05, 0.05), y + dy * 0.4, 1.16 + h), 0.13, 0.02) for dx, dy, h in ((0, 0, 0.50), (0.15, 0.05, 0.30), (-0.14, 0.08, 0.36), (0.03, -0.15, 0.26), (-0.05, 0.16, 0.24))]
    fl = s.mesh(f"flame{k}", s.add(0.07, *tongues), (x - 0.4, y - 0.4, 1.02), (x + 0.4, y + 0.4, 1.86), 0.016, mats.glow("fire", "#FF5A0C", 3.2))
    fl.data.materials[0].node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0, 0, 0, 1)  # (or its own lamp lights it white)
    fl.visible_shadow = False
    W.light("POINT", (x, y, 1.55), (x, y, 0), "#FF8A3A", 300, 0.18, f"fire{k}", shadow=y < 5)  # (the far fires cast no shadows: the shadow buffer is not endless)


def surface(m, snow_k=1.0, lane=False, dirt=True):
    """The surface pass (premium-bible.md, "the Segment Zero Shorts": nothing is one flat colour): dark in the corners, dirt low down,
    and snow lying on whatever faces up, in broken patches. lane: the floor, where the middle is walked clear."""
    N, L = m.node_tree.nodes, m.node_tree.links
    p = next(n for n in N if n.type == "BSDF_PRINCIPLED")
    src = p.inputs["Base Color"].links[0].from_socket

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

    ramp = lambda v, a0, a1, b0, b1: node("ShaderNodeMapRange", (("Value", v), ("From Min", a0), ("From Max", a1), ("To Min", b0), ("To Max", b1))).outputs["Result"]
    mul = lambda x, y: node("ShaderNodeMath", ((0, x), (1, y)), operation="MULTIPLY").outputs[0]
    mix = lambda f, x, y, blend="MIX": node("ShaderNodeMix", ((0, f), (6, x), (7, y)), data_type="RGBA", blend_type=blend).outputs[2]
    geo = node("ShaderNodeNewGeometry")
    pos = node("ShaderNodeSeparateXYZ", ((0, geo.outputs["Position"]),))
    nor = node("ShaderNodeSeparateXYZ", ((0, geo.outputs["Normal"]),))
    c = src
    c = mix(0.55, c, node("ShaderNodeAmbientOcclusion", (("Distance", 0.6),)).outputs["Color"], "MULTIPLY")
    if dirt:
        c = mix(ramp(pos.outputs["Z"], 0.0, 1.6, 0.5, 0.0), c, kit.hexc("#2A2433"), "MULTIPLY")
    patch = node("ShaderNodeTexNoise", (("Vector", geo.outputs["Position"]), ("Scale", 0.55 if lane else 1.6), ("Detail", 5.0)))
    f = mul(ramp(nor.outputs["Z"], 0.55, 0.9, 0.0, 1.0), ramp(patch.outputs["Fac"], 0.36, 0.50, 0.0, snow_k))
    if lane:
        f = mul(f, ramp(node("ShaderNodeMath", ((0, pos.outputs["X"]),), operation="ABSOLUTE").outputs[0], 1.0, 2.8, 0.0, 1.0))
    L.new(mix(f, c, kit.hexc("#DCE6F8")), p.inputs["Base Color"])
    if p.inputs["Roughness"].is_linked:
        r = p.inputs["Roughness"].links[0].from_socket
        L.new(node("ShaderNodeMix", ((0, f), (2, r), (3, 0.45)), data_type="FLOAT").outputs[0], p.inputs["Roughness"])


def dress(wall, slab, dark, cloth_, snow_):
    rng_ = np.random.default_rng(11)
    """The dressing pass (the same guide): every lamp in the picture is lit; windows glow; small iron hardware."""
    for m, k, lane in ((wall, 1.0, False), (dark, 1.0, False), (slab, 0.9, True)):
        surface(m, k, lane, dirt=not lane)
    iron, lit = mats.iron(), mats.glow("lamp", "#FFB45A", 6.0)
    bi, bl = bmesh.new(), bmesh.new()
    cone = lambda bm, at, r1, r2, h, seg=8: bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r1, radius2=r2, depth=h, matrix=Matrix.Translation(at))
    for sx in (1, -1):
        for k, y in enumerate((-5.2, -1.4, 2.4, 6.2)):  # a lantern on an iron arm on every column, on the side of the carpet
            x = sx * 3.05
            W.stone(bi, (sx * 3.28, y, 3.42), (0.5, 0.05, 0.05), (0, 0, 0), None)
            W.stone(bi, (sx * 3.44, y, 3.26), (0.05, 0.05, 0.34), (0, 0, 0), None)
            cone(bi, (x, y, 3.33), 0.012, 0.012, 0.14)
            cone(bi, (x, y, 3.22), 0.15, 0.03, 0.10)
            cone(bi, (x, y, 2.89), 0.12, 0.12, 0.03)
            for a in range(4):
                cone(bi, (x + 0.105 * math.cos(a * math.pi / 2 + 0.785), y + 0.105 * math.sin(a * math.pi / 2 + 0.785), 3.04), 0.009, 0.009, 0.28, 6)
            cone(bl, (x, y, 3.04), 0.075, 0.075, 0.24, 12)
            W.light("POINT", (x, y, 3.0), (x, y, 0), "#FFB060", 55, 0.1, f"lantern{sx}{k}", shadow=False)
        for x in (7.3, 9.1):  # two tall lit windows each side of the arch, behind the banners' line
            W.stone(bl, (sx * x, 10.90, 6.0), (0.44, 0.06, 1.6), (0, 0, 0), None)
            W.stone(bi, (sx * x, 10.86, 6.0), (0.04, 0.08, 1.6), (0, 0, 0), None)
            for z in (5.2, 6.0, 6.8):
                W.stone(bi, (sx * x, 10.86, z), (0.44, 0.08, 0.04), (0, 0, 0), None)
            W.stone(bi, (sx * x, 10.82, 5.14), (0.66, 0.2, 0.1), (0, 0, 0), None)
            W.light("POINT", (sx * x, 10.3, 6.0), (0, 0, 0), "#FFB060", 90, 0.4, f"window{sx}{x}", shadow=False)
    W.obj("ironwork", bi, iron, bevel=0.004)
    W.obj("lamps", bl, lit, smooth=True).visible_shadow = False
    # a glow with no edge round every lamp (the guide: "with a glow round the bulb"). Not round the fires: a ball that big
    # is cut by the floor and by people, and reads as an orange disc behind their heads.
    hm = bpy.data.materials.new("lamp-halo")
    hm.use_nodes = True
    N, L = hm.node_tree.nodes, hm.node_tree.links
    N.clear()
    lw, pw, em, tr, mx, out = (N.new(k) for k in ("ShaderNodeLayerWeight", "ShaderNodeMath", "ShaderNodeEmission", "ShaderNodeBsdfTransparent", "ShaderNodeMixShader", "ShaderNodeOutputMaterial"))
    pw.operation, pw.inputs[1].default_value = "POWER", 3.4   # (steep: at 2.4 the ball had a rim you could see)
    em.inputs["Color"].default_value, em.inputs["Strength"].default_value = kit.hexc("#FF9A3C"), 0.9
    inv = N.new("ShaderNodeMath")
    inv.operation, inv.inputs[0].default_value = "SUBTRACT", 1.0
    L.new(lw.outputs["Facing"], inv.inputs[1]); L.new(inv.outputs[0], pw.inputs[0])
    half = N.new("ShaderNodeMath")
    half.operation, half.inputs[1].default_value = "MULTIPLY", 0.5
    L.new(pw.outputs[0], half.inputs[0]); L.new(half.outputs[0], mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(em.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], out.inputs["Surface"])
    hm.surface_render_method = "BLENDED"
    bh = bmesh.new()
    spots = [(sx * 3.05, y, 3.04, 0.42) for sx in (1, -1) for y in (-5.2, -1.4, 2.4, 6.2)] + [(sx * x, 10.8, 6.0, 1.2) for sx in (1, -1) for x in (7.3, 9.1)]
    for x, y, z, r in spots:
        bmesh.ops.create_uvsphere(bh, u_segments=24, v_segments=12, radius=r, matrix=Matrix.Translation((x, y, z)))
    W.obj("lamp-halos", bh, hm, smooth=True).visible_shadow = False
    # Doom's seal in bronze on every column, a long banner between each two, ice under the beams
    bz, bc, bs = bmesh.new(), bmesh.new(), bmesh.new()
    for sx in (1, -1):
        R = Matrix.Rotation(math.pi / 2, 4, "Y")
        for y in (-5.2, -1.4, 2.4, 6.2):
            for r, d, off in ((0.34, 0.05, 0.47), (0.22, 0.05, 0.50), (0.07, 0.06, 0.53)):
                bmesh.ops.create_cone(bz, cap_ends=True, segments=24, radius1=r, radius2=r * 0.9, depth=d, matrix=Matrix.Translation((sx * (3.9 - off), y, 4.9)) @ R)
        for y in (-3.3, 0.5, 4.3, 8.1):
            g = bmesh.ops.create_grid(bc, x_segments=6, y_segments=14, size=1.0)["verts"]
            for v in g:
                u, w = v.co.x, v.co.y   # (-1..1 across, -1..1 down its length)
                z = 6.55 + 1.85 * w - (0.35 * (1 - abs(u)) if w < -0.98 else 0.0)   # (its foot ends in a point)
                v.co = Vector((sx * 3.42 + 0.05 * math.sin(3.0 * w + y), y + 0.46 * u, z))
            bmesh.ops.create_cone(bz, cap_ends=True, segments=10, radius1=0.035, radius2=0.035, depth=1.05, matrix=Matrix.Translation((sx * 3.42, y, 8.42)) @ Matrix.Rotation(math.pi / 2, 4, "X"))
        for k in range(26):
            y, h = rng_.uniform(-6.0, 10.5), rng_.uniform(0.18, 0.55)
            bmesh.ops.create_cone(bs, cap_ends=True, segments=6, radius1=0.001, radius2=0.035 + 0.03 * h, depth=h, matrix=Matrix.Translation((sx * (3.9 + rng_.choice((-0.56, 0.56))), y, 8.4 - h / 2)))
    W.obj("seals", bz, mats.bronze(), smooth=True, bevel=0.006)
    W.obj("banners", bc, cloth_, smooth=True)
    W.obj("ice", bs, snow_, smooth=True)


def build():
    sc = bpy.context.scene
    kit.S["sc"], kit.S["ph"] = sc, True
    kit.PH = W.DISK
    rng = np.random.default_rng(5)
    wall = kit.ph("d-wall", "castle_wall_slates", "#6C7394", 0.7, 2.6, 0.8, 0.9)
    slab = kit.ph("d-slab", "castle_wall_slates", "#4C5270", 0.5, 3.4, 0.40, 0.5)
    dark = kit.ph("d-throne", "castle_wall_slates", "#3A3E58", 0.6, 1.8, 0.55, 0.8)
    peak = kit.ph("d-peak", "cliff_side", "#AEB9D8", 0.5, 26.0, 0.9, 0.6)
    assert wall and slab and peak, "a texture is missing on this disk"
    cloth = mats.paint("d-cloth", "#4A0E18", "#B07A22", rough=0.9, sheen=0.15, crease="#2A0A14", bump=0.1, scale=120)
    snow = mats.paint("d-snow", "#DCE6F8", rough=0.55, sss=0.3, crease="#7C8CB8", crease_k=0.5, grain=0.03, bump=0.05, scale=30)

    bm = bmesh.new()  # the floor: big slabs, none quite level
    for i in range(-7, 8):
        for j in range(-9, 9):
            W.stone(bm, (i * 1.3 + 0.65 * (j % 2), j * 1.3, -0.13 + rng.uniform(-0.012, 0.0)), (1.27, 1.27, 0.26), (0, 0, 0), rng, 0.004)
    W.obj("floor", bm, slab, bevel=0.02)
    bm = bmesh.new()
    W.stone(bm, (0, 0, -0.3), (22, 26, 0.3), (0, 0, 0), None)
    W.obj("floor-gap", bm, mats.paint("d-gap", "#15141C", rough=1.0, bump=0))
    # the carpet, gold along its edges, up the steps to the throne
    carpet = s.add(0.0, s.box((0, -2.0, 0.012), (0.8, 5.6, 0.012), 0.008), s.box((0, 3.9, 0.20), (0.8, 0.36, 0.2), 0.02), s.box((0, 4.45, 0.40), (0.8, 0.30, 0.2), 0.02), s.box((0, 5.0, 0.60), (0.8, 0.36, 0.2), 0.02))
    s.mesh("carpet", carpet, (-1.1, -7.7, -0.02), (1.1, 5.5, 0.84), 0.02, cloth, lambda x, y, z: (np.abs(np.abs(x) - 0.68) < 0.04) * 1.0, keep=0.3)
    bm = bmesh.new()  # three steps and the throne: a seat, arms, a back that ends in three points
    for k in range(3):
        W.stone(bm, (0, 5.6 + 0.3 * k, 0.1 + 0.2 * k), (5.2 - 0.7 * k, 4.2 - 0.6 * k, 0.2), (0, 0, 0), rng, 0.006)
    W.obj("steps", bm, wall, bevel=0.03)
    bm = bmesh.new()
    W.stone(bm, (0, 6.5, 0.95), (1.5, 1.3, 0.7), (0, 0, 0), None)
    for sx in (1, -1):
        W.stone(bm, (sx * 0.95, 6.45, 1.35), (0.42, 1.4, 1.5), (0, 0, 0), None)
        W.stone(bm, (sx * 0.95, 7.3, 2.9), (0.42, 0.5, 4.0), (0, 0, 0), None)
        W.stone(bm, (sx * 0.95, 7.3, 5.2), (0.26, 0.34, 0.7), (0, 0, 0), None)
    W.stone(bm, (0, 7.3, 2.5), (1.6, 0.5, 3.8), (0, 0, 0), None)  # (low enough for the moon to stand over it)
    W.obj("throne", bm, dark, bevel=0.05)
    s.mesh("throne-seal", s.add(0.004, s.cyl((0, 7.02, 3.6), 0.42, 0.03, 0.012, (90, 0, 0)), s.ring((0, 7.0, 3.6), 0.30, 0.035, 1, (90, 0, 0))), (-0.5, 6.9, 3.1), (0.5, 7.1, 4.1), 0.012, mats.bronze(), keep=0.4)
    # columns in two rows, eight-sided, with a base and a head
    bm = bmesh.new()
    for sx in (1, -1):
        for y in (-5.2, -1.4, 2.4, 6.2, 10.0):
            M = Matrix.Translation((sx * 3.9, y, 0))
            bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=0.50, radius2=0.44, depth=7.2, matrix=M @ Matrix.Translation((0, 0, 4.1)) @ Matrix.Rotation(math.pi / 8, 4, "Z"))
            for z, w, h in ((0.25, 1.5, 0.5), (0.62, 1.2, 0.26), (7.85, 1.25, 0.3), (8.2, 1.6, 0.45)):
                W.stone(bm, (sx * 3.9, y, z), (w, w, h), (0, 0, 0), None)
    W.obj("columns", bm, wall, bevel=0.04)
    bm = bmesh.new()  # beams across the column heads, and the low walls at the sides
    for sx in (1, -1):
        W.stone(bm, (sx * 3.9, 2.4, 8.75), (1.2, 17.5, 0.7), (0, 0, 0), None)
        for j in range(12):
            W.stone(bm, (sx * 6.6, -7.2 + 1.5 * j, 0.55), (0.7, 1.46, 1.1), (0, 0, 0), rng, 0.012)
            if j % 2 == 0:
                W.stone(bm, (sx * 6.6, -7.2 + 1.5 * j, 1.4), (0.7, 0.8, 0.6), (0, 0, 0), rng, 0.012)
    W.obj("beams", bm, wall, bevel=0.04)
    # the back wall and the great arch in it
    bm = bmesh.new()
    for sx in (1, -1):
        for j in range(12):
            for i in range(5):
                W.stone(bm, (sx * (3.25 + 1.6 * i + 0.8 * (j % 2)), 11.6, 0.4 + 0.8 * j), (1.58, 1.4, 0.78), (0, 0, 0), rng, 0.012)
    rad, zc = 2.5, 6.0
    for i in range(13):
        a = math.pi * (i + 0.5) / 13
        m = Vector((math.cos(a) * (rad + 0.4), 11.6, zc + math.sin(a) * (rad + 0.4)))
        W.stone(bm, m, (0.8, 1.5, math.pi * (rad + 0.4) / 13 - 0.02), (0, 0, 0), None)
        Mx = Matrix.Translation(m) @ Matrix.Rotation(-a, 4, "Y") @ Matrix.Translation(-m)
        for v in list(bm.verts)[-8:]:
            v.co = Mx @ v.co
    for j in range(4):
        for i in range(-4, 5):
            W.stone(bm, (1.6 * i + 0.8 * (j % 2), 11.6, 10.0 + 0.8 * j), (1.58, 1.4, 0.78), (0, 0, 0), rng, 0.012)
    W.obj("back-wall", bm, wall, bevel=0.035)
    for sx in (1, -1):  # a banner each side of the arch
        ban = s.push(s.box((sx * 5.0, 10.82, 5.4), (0.75, 0.02, 2.4), 0.015), lambda x, y, z: 0.03 * np.sin(4.5 * x + 1.2 * z))
        s.mesh("banner", s.cut(0.01, ban, s.box((sx * 5.0, 10.82, 2.8), (0.5, 0.3, 0.5), 0.01, (0, 45, 0))), (sx * 5.0 - 0.9, 10.7, 2.8), (sx * 5.0 + 0.9, 10.95, 7.9), 0.03, cloth,
               lambda x, y, z: ((np.hypot(x - sx * 5.0, z - 6.2) < 0.42) & (np.hypot(x - sx * 5.0, z - 6.2) > 0.30)) * 1.0, keep=0.4)
    for k, (x, y) in enumerate(FIRES):
        brazier(x, y, k)
    if os.environ.get("DOOM_DRESS"):  # (a look test until the owner says yes: the previews they have seen are without it)
        dress(wall, slab, dark, cloth, snow)
    # snow: drifts against the stone, flakes in the air
    drifts = [((sx * 3.9, y, 0.0), (1.1, 1.0, 0.22)) for sx in (1, -1) for y in (-5.2, -1.4, 2.4, 6.2)] + [((sx * 6.0, y, 0.0), (0.9, 2.6, 0.3)) for sx in (1, -1) for y in (-4, 2, 8)] + [((0, 7.3, 4.42), (0.7, 0.24, 0.07)), ((0.95, 7.3, 5.57), (0.16, 0.18, 0.06)), ((-0.95, 7.3, 5.57), (0.16, 0.18, 0.06))]
    for k, (at, r) in enumerate(drifts):
        s.mesh(f"drift{k}", s.push(s.ell(at, r), lambda x, y, z: 0.03 * np.sin(5 * x + 3 * y)), tuple(a - b - 0.1 for a, b in zip(at, r)), tuple(a + b + 0.1 for a, b in zip(at, r)), 0.05, snow, keep=0.5)
    bm = bmesh.new()
    for p, r in zip(rng.uniform((-7, -9, 0.1), (7, 11, 9), (1100, 3)), rng.uniform(0.005, 0.012, 1100)):
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r, matrix=Matrix.Translation(p))
    fl = W.obj("flakes", bm, mats.glow("flake", "#DDE8FF", 1.0), smooth=True)
    fl.visible_shadow = False
    # far: peaks under snow, the moon
    W.ridge("peak-l", -260, -30, 150, 105, 3.0, peak)
    W.ridge("peak-r", 60, 300, 190, 120, 8.0, peak)
    W.ridge("peak-far", -320, 320, 420, 150, 14.0, peak, n=130)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=17, location=MOON)
    mo = bpy.context.object
    mo.data.materials.append(mats.glow("moon", "#DCE8FF", 5.0))
    W.plain(mo.data)
    mo.visible_shadow = False
    # light: the moon from behind through the arch (everyone has a cold edge), fire in front of them (a warm face), the night for the rest
    W.light("SUN", (0, 0, 0), -LIGHT, "#9FBFFF", 7.0, math.radians(1.2), "moon-light")
    key = W.light("SPOT", (-2.6, -4.4, 2.3), (0, 0, 1.45), "#FF9E58", 3200, 0.5, "fire-key")  # (the near brazier's light, gathered on whoever stands on the carpet)
    key.data.spot_size, key.data.spot_blend = math.radians(34), 0.7
    W.light("AREA", (5.0, -4.0, 3.2), (0, 0, 1.3), "#6C8CFF", 200, 5.0, "night-fill", False)
    kit.sky("#5A6FA8", "#1E2C5E", "#0A1030", strength=0.55, clouds=0.35, cloud_lit="#8FA2D8", cloud_dark="#1A2244")
    kit.haze((0, 5, -3), (16, 11, 26), "#8FA8E8", 0.012, 0.6)  # (the kit's axes: x, up, toward the camera)
