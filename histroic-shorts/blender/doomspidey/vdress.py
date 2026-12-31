# What fills the places of "Which Spider-Man Could Beat Doctor Doom?", and the light they are seen in (the owner, December 31, 2026: "the environment is bad", "what makes the difference is the lights and
# the shadows and stuff and the details", "full places ... little jokes"). vset.py stands the places up; this file dresses them. Signs and posters: vpics.py.
#   street(T, t, night)   props down both pavements, shop signs, a washing line, puddles, steam; then relight; every piece of the place hangs on one empty, "place", so that turn(s) can stand another
#                         side of the same street behind a shot (`place` in a shot: degrees, how far along the street)
#   lair(T)               what makes the factory Doom's: flags, his picture, tanks, a blackboard, best worker of the month; then relight
import math
import os
import random

import bmesh
import bpy
from mathutils import Matrix, Vector

import dress
import dset
import kit
import mats
import sets as S
import world as W
from sets import at, ball, bx, cy, tube

PICS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "pics")
P = S.plainm
_M = {}


def pic(name, M, w, h, glow=0.0, rough=0.75, back=None, thick=0.012):
    """A picture on a thin board: its middle at M, its front M's -y. glow: how much light it gives of its own (a neon sign)."""
    key = (name, glow)
    if key not in _M or _M[key].name not in bpy.data.materials:
        m = bpy.data.materials.new("pic-" + name)
        m.use_nodes = True
        N, L = m.node_tree.nodes, m.node_tree.links
        p = next(n for n in N if n.type == "BSDF_PRINCIPLED")
        t = N.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(os.path.join(PICS, name + ".jpg"), check_existing=True)
        L.new(t.outputs["Color"], p.inputs["Base Color"])
        p.inputs["Roughness"].default_value = rough
        if glow:
            L.new(t.outputs["Color"], p.inputs["Emission Color"])
            p.inputs["Emission Strength"].default_value = glow
        _M[key] = m
    me = bpy.data.meshes.new("pic-" + name)
    y = -thick / 2 - 0.001
    me.from_pydata([(-w / 2, y, -h / 2), (w / 2, y, -h / 2), (w / 2, y, h / 2), (-w / 2, y, h / 2)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name="uv")
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[i].uv = c
    me.materials.append(_M[key])
    o = bpy.data.objects.new("pic-" + name, me)
    bpy.context.scene.collection.objects.link(o)
    o.matrix_world = M
    if back is not None:
        bx(back, (0, 0, 0), (w + 0.03, thick, h + 0.03), M=M)
    return o


place_ = lambda x, y, z, deg=0.0: at(x, y, deg, z)


def loft(bm, rings, M=None, seg=16):
    """A body out of rings along z: (z, half wide x, half deep y, x, y)."""
    R = []
    for z, a, b_, x, y in rings:
        R.append([bm.verts.new((M or Matrix()) @ Vector((x + a * math.cos(2 * math.pi * i / seg), y + b_ * math.sin(2 * math.pi * i / seg), z))) for i in range(seg)])
    for p, q in zip(R, R[1:]):
        for i in range(seg):
            bm.faces.new((p[i], p[(i + 1) % seg], q[(i + 1) % seg], q[i]))
    bm.faces.new(R[0][::-1]), bm.faces.new(R[-1])


def pigeon(g, x, y, z, deg, hood=False, peck=0.0):
    """A town pigeon; one of them wears Doom's hood."""
    M = at(x, y, deg, z)
    ball(g["bird"], (0, 0.02, 0.095), 0.075, M, 3, (0.80, 1.35, 0.85))
    ball(g["bird2"], (0, 0.13, 0.085), 0.05, M, 2, (0.6, 1.7, 0.35))
    h = Vector((0, -0.095, 0.20)) if not peck else Vector((0, -0.16, 0.07))
    tube(g["neck"], (0, -0.055, 0.115), h, 0.034, 10, M)
    ball(g["bird"], h, 0.040, M, 3)
    for s in (-1, 1):
        ball(g["bird2"], (s * 0.052, 0.045, 0.105), 0.06, M, 2, (0.28, 1.25, 0.72))
        tube(g["foot"], (s * 0.022, 0.0, 0.045), (s * 0.024, -0.01, 0.0), 0.006, 6, M)
        ball(g["eye"], h + Vector((s * 0.034, -0.012, 0.008)), 0.010, M, 2)
        ball(g["ink"], h + Vector((s * 0.041, -0.016, 0.008)), 0.005, M, 1)
    cy(g["foot"], h + Vector((0, -0.05, -0.006)), 0.011, 0.034, 8, 0.002, rot=(math.pi / 2, 0, 0), M=M)
    if hood:
        ball(g["hood"], h + Vector((0, 0.016, 0.012)), 0.052, M, 3, (1, 1, 1.12))
        loft(g["hood"], [(0.035, 0.10, 0.125, 0, 0.05), (0.12, 0.088, 0.105, 0, 0.035), (0.17, 0.060, 0.062, 0, -0.01), (0.20, 0.046, 0.046, 0, -0.06)], M)


def snow_doom(at_, k=0.75, turn=0.0):
    """Somebody's snowman: a bucket for a mask, two green bottle ends, a green cloth for a hood."""
    man, hat, rest = dset.snowman(k)
    for q in list(hat.children_recursive) + list(rest.children_recursive):
        bpy.data.objects.remove(q, do_unlink=True)
    g = S.Groups()
    cy(g["tin"], (0, -0.05, 1.37), 0.165, 0.30, 26, 0.185, rot=(0.06, 0, 0))
    for s in (-1, 1):
        cy(g["eyes"], (s * 0.066, -0.222, 1.43), 0.030, 0.03, 16, rot=(math.pi / 2, 0, 0))
        bx(g["tin2"], (s * 0.066, -0.228, 1.475), (0.085, 0.02, 0.018), (0, s * 0.35, 0))
    for i in range(5):
        bx(g["ink"], ((i - 2) * 0.030, -0.212, 1.29), (0.013, 0.02, 0.055))
    loft(g["hood"], [(0.34, 0.47, 0.40, 0, 0.12), (0.75, 0.40, 0.33, 0, 0.12), (1.08, 0.27, 0.22, 0, 0.10), (1.22, 0.215, 0.18, 0, 0.09), (1.45, 0.225, 0.19, 0, 0.09), (1.60, 0.17, 0.16, 0, 0.10), (1.70, 0.05, 0.06, 0, 0.13)])
    for o in g.flush("sdoom", MAT(), bevel=dict(hood=0.0, tin=0.004)).values():
        o.parent = man
        o.data.shade_smooth() if "hood" in o.name else None
    for q in man.children_recursive:  # (his carrot is under the bucket)
        if any(w in q.name for w in ("carrot", "coal", "scarf")):
            q.hide_render = q.hide_viewport = True
    man.location, man.rotation_euler = at_, (0, 0, turn)
    return man


def MAT():
    if "hood" in _M and _M["hood"].name in bpy.data.materials:
        return _M
    _M.update(
        hood=dress.cloth("vd-hood", "#1E7A48"), tin=dress.worn("vd-tin", "#A9B2C2", "#E4EAF2", 0.34, 0.8, scuff=0.6, dirt="#3A3C4A"), tin2=P("vd-tin2", "#6E7688", 0.4, 0.8), eyes=mats.glow("vd-eyes", "#7CFF4A", 5.0), ink=P("vd-ink", "#15151C", 0.6, noise=0.05),
        bird=P("vd-bird", "#7C86A0", 0.6, noise=0.3), bird2=P("vd-bird2", "#4E566E", 0.6, noise=0.3), neck=P("vd-neck", "#4E8A86", 0.35, 0.4, noise=0.2), foot=P("vd-foot", "#E07A5A", 0.6), eye=P("vd-eye", "#FFB03A", 0.3),
        steel=dress.worn("vd-steel", "#8E96A8", "#D8DEEA", 0.32, 0.85, scuff=0.5, dirt="#2C2E3C"), wood=kit.ph("vd-wood", "weathered_planks", "#8A6448", 0.7, 1.4, 0.8, 0.9), dark=P("vd-dark", "#1E1F2A", 0.55, 0.3, noise=0.2), rub=P("vd-rub", "#17171E", 0.8, noise=0.2),
        y=dress.cloth("vd-y", "#F0B43A"), v=dress.cloth("vd-v", "#4C4490"), white=dress.cloth("vd-white", "#F0ECE2"), pink=dress.cloth("vd-pink", "#E08AA0"), red=dress.cloth("vd-red", "#C8261E"), blue=dress.cloth("vd-blue", "#2A56C0"), teal=dress.worn("vd-teal", "#2F8088", "#8CC8CC", 0.4, 0.2, coat=0.5, scuff=0.4),
        org=dress.worn("vd-org", "#D8702A", "#F4B07C", 0.4, 0.2, coat=0.5, scuff=0.5), bag=P("vd-bag", "#22242E", 0.32, noise=0.3, bump=0.5, coat=0.4), card=P("vd-card", "#B98C5A", 0.8, noise=0.3), bulb=mats.glow("vd-bulb", "#FFC878", 9.0), bun=P("vd-bun", "#D89A54", 0.6, noise=0.2), saus=P("vd-saus", "#A8442A", 0.35, noise=0.2, coat=0.4),
        gold=P("vd-gold", "#D8A23A", 0.28, 1.0, noise=0.25, bump=0.2), leather=P("vd-leather", "#5A2E22", 0.5, noise=0.3), page=P("vd-page", "#E8E0CC", 0.8, noise=0.2), duck=P("vd-duck", "#FFC928", 0.35, noise=0.05, coat=0.6), beak=P("vd-beak", "#F07A22", 0.4), silver=P("vd-silver", "#DDE6F4", 0.10, 1.0, noise=0.05, bump=0.0),
        amber=mats.glow("vd-amber", "#FFB04A", 5.0), green=mats.glow("vd-green", "#6CFF6A", 3.2), blue_=mats.glow("vd-blue_", "#6AB4FF", 4.0), brass=P("vd-brass", "#C8963E", 0.3, 1.0, noise=0.2), brick=P("vd-brick", "#7A4A42", 0.9, noise=0.4))
    return _M


def liquid(name, col, k):
    """What stands in his tanks: brighter toward the bottom and in the middle, with slow clouds in it."""
    m = bpy.data.materials.new("vd-liq-" + name)
    m.use_nodes = True
    kit.tryset(m, "surface_render_method", "BLENDED")
    Nn, L, node, F, ramp, mix = dress._n(m)
    Nn.clear()
    pos = node("ShaderNodeTexCoord").outputs["Object"]
    z = node("ShaderNodeSeparateXYZ", ((0, pos),)).outputs["Z"]
    n = node("ShaderNodeTexNoise", (("Vector", pos), ("Scale", 2.6), ("Detail", 3.0))).outputs["Fac"]
    face = F("SUBTRACT", 1.0, node("ShaderNodeLayerWeight", (("Blend", 0.5),)).outputs["Facing"])
    s = F("MULTIPLY", F("ADD", 0.25, F("MULTIPLY", face, 0.75)), F("MULTIPLY", F("ADD", 0.55, F("MULTIPLY", n, 0.9)), F("ADD", 0.7, F("MULTIPLY", F("SUBTRACT", 0.0, z), 0.35))))
    e = node("ShaderNodeEmission", (("Color", kit.hexc(col)), ("Strength", F("MULTIPLY", s, k))))
    L.new(node("ShaderNodeAddShader", ((0, e.outputs[0]), (1, node("ShaderNodeBsdfTransparent").outputs[0]))).outputs[0], node("ShaderNodeOutputMaterial").inputs[0])
    return m


def steam(name, x, y, h, r, col, k=0.35):
    """Warm air out of a grating: a column of soft cloud that climbs and leans."""
    m = bpy.data.materials.new("vd-steam-" + name)
    m.use_nodes = True
    Nn, L, node, F, ramp, mix = dress._n(m)
    Nn.clear()
    pos = node("ShaderNodeTexCoord").outputs["Object"]
    q = node("ShaderNodeSeparateXYZ", ((0, pos),)).outputs
    up = node("ShaderNodeMapping", (("Vector", pos), ("Scale", (1.0, 1.0, 0.55))))
    for f in (0, 2000):
        up.inputs["Location"].default_value = (0, 0, -0.020 * f)
        up.inputs["Location"].keyframe_insert("default_value", index=2, frame=f)
    for fc in kit.fcurves(m.node_tree.animation_data.action):
        for p in fc.keyframe_points:
            p.interpolation = "LINEAR"
    n = node("ShaderNodeTexNoise", (("Vector", up.outputs[0]), ("Scale", 2.2), ("Detail", 4.0))).outputs["Fac"]
    t = F("DIVIDE", q["Z"], h)
    rad = F("SQRT", F("ADD", F("POWER", F("SUBTRACT", q["X"], F("MULTIPLY", F("POWER", t, 2.0), 0.35)), 2.0), F("POWER", q["Y"], 2.0)))
    wide = F("ADD", r * 0.45, F("MULTIPLY", t, r * 0.9))
    body = F("MULTIPLY", ramp(F("DIVIDE", rad, wide), 1.0, 0.1), F("MULTIPLY", ramp(t, 1.0, 0.35), ramp(t, 0.0, 0.05)))
    d = F("MULTIPLY", F("MULTIPLY", body, ramp(n, 0.42, 0.72)), 1.0)
    v = node("ShaderNodeVolumePrincipled", (("Color", kit.hexc(col)), ("Density", F("MULTIPLY", d, k * 6)), ("Anisotropy", 0.35)))
    L.new(v.outputs[0], node("ShaderNodeOutputMaterial").inputs["Volume"])
    bm = bmesh.new()
    bx(bm, (0.15, 0, h / 2), (r * 3.4, r * 3.0, h))
    o = W.obj("vd-steam-" + name, bm, m)
    o.location, o.visible_shadow = (x, y, 0.03), False
    return o


def puddles(night):
    """Standing water between the stones: a flat dark mirror; the stones that stand higher break its edge."""
    m = bpy.data.materials.new("vd-water")
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    p.inputs["Base Color"].default_value, p.inputs["Roughness"].default_value = kit.hexc("#33427E" if night else "#3A4468"), 0.05
    kit.tryset(p.inputs["Specular IOR Level"], "default_value", 1.0)
    rng = random.Random(12)
    bm = bmesh.new()
    for x, y, a, b_ in ((0.25, 4.6, 0.62, 0.36), (0.9, 7.6, 0.7, 0.5), (-0.6, 10.2, 0.9, 0.6), (-1.5, -3.4, 0.5, 0.35)):  # (none where they fight: by night it read as a hole in the ground)
        c = bm.verts.new((x, y, 0.0012))
        g = [rng.uniform(0, 6.28) for _ in range(3)]
        R = [bm.verts.new((x + a * q * math.cos(t), y + b_ * q * math.sin(t), 0.0012)) for t, q in ((2 * math.pi * i / 40, 1 + 0.16 * math.sin(2 * (2 * math.pi * i / 40) + g[0]) + 0.10 * math.sin(3 * (2 * math.pi * i / 40) + g[1]) + 0.05 * math.sin(7 * (2 * math.pi * i / 40) + g[2])) for i in range(40))]
        for i in range(40):
            bm.faces.new((c, R[i], R[(i + 1) % 40]))
    W.obj("b-puddles", bm, m).visible_shadow = False


def street(T, t, night):
    """The street with people's things in it."""
    M, g = MAT(), S.Groups()
    # a hot dog cart on the left pavement, its umbrella up
    C = at(-3.62, 4.35, 78)
    bx(g["steel"], (0, 0, 0.78), (1.35, 0.72, 0.62), M=C)
    bx(g["steel"], (0, 0, 1.11), (1.45, 0.82, 0.05), M=C)
    for sx in (-0.42, 0.42):
        for sy in (-0.34, 0.34):
            cy(g["rub"], (sx, sy, 0.27), 0.27, 0.05, 28, rot=(math.pi / 2, 0, 0), M=C)
            cy(g["steel"], (sx, sy * 1.06, 0.27), 0.18, 0.03, 20, rot=(math.pi / 2, 0, 0), M=C)
    tube(g["steel"], (0.62, 0, 1.1), (0.62, 0, 2.55), 0.022, 10, C)
    for i in range(12):  # (its cloth, a strip of one colour and a strip of the other)
        a0, a1, bm = math.pi * i / 6, math.pi * (i + 1) / 6, g["y" if i % 2 else "v"]
        v = [C @ Vector((0.62 + r * math.cos(a), r * math.sin(a), z)) for r, z, a in ((0.02, 2.62, a0), (1.02, 2.20, a0), (1.02, 2.20, a1), (0.02, 2.62, a1), (1.02, 2.06, a0), (1.02, 2.06, a1))]
        V = [bm.verts.new(p) for p in v]
        bm.faces.new((V[0], V[1], V[2], V[3])), bm.faces.new((V[1], V[4], V[5], V[2]))
    for i in range(4):
        cy(g["bun"], (-0.45 + 0.20 * i, -0.10, 1.17), 0.045, 0.26, 12, rot=(math.pi / 2, 0, 0), M=C)
        cy(g["saus"], (-0.45 + 0.20 * i, -0.10, 1.205), 0.028, 0.32, 12, rot=(math.pi / 2, 0, 0), M=C)
    cy(g["saus"], (0.36, 0.05, 1.22), 0.05, 0.20, 14, M=C), cy(g["y"], (0.52, 0.05, 1.22), 0.05, 0.20, 14, M=C)
    pic("hotdogs", C @ at(0, -0.375, 0, 0.80), 1.24, 0.52, back=g["steel"])
    pic("hotdogs", C @ at(-0.69, 0, -90, 0.80), 0.66, 0.30, back=g["steel"])
    tube(g["steel"], (0.62, 0, 2.15), (0.30, -0.1, 2.0), 0.008, 6, C), ball(g["bulb"], (0.30, -0.1, 1.95), 0.05, C)
    # a pillar of posters on the right one
    X, Y = 3.55, 5.05
    cy(g["dark"], (X, Y, 0.16), 0.58, 0.32, 36), cy(g["wood"], (X, Y, 1.45), 0.50, 2.5, 36), cy(g["dark"], (X, Y, 2.76), 0.62, 0.14, 36), cy(g["dark"], (X, Y, 3.02), 0.52, 0.42, 36, 0.06), ball(g["brass"], (X, Y, 3.28), 0.09)
    for a, n, z in ((-90, "vote", 1.55), (-152, "lost", 1.50), (-28, "news", 1.55), (150, "vote", 1.5), (90, "lost", 1.5), (34, "news", 1.6)):
        r = math.radians(a)
        pic(n, at(X + 0.505 * math.cos(r), Y + 0.505 * math.sin(r), a + 90, z), 0.56, 0.75, thick=0.03)
    # posters on the lamp posts, on the walls of the yards
    for x, y in ((-3.35, 2.2), (3.35, 9.5), (-3.35, 17.5)):
        pic("lost", at(x, y - 0.115, 0, 1.62), 0.36, 0.48, back=g["wood"])
    # a box of this morning's paper; sheets of it blown about the road
    bx(g["org"], (3.42, 0.55, 0.62), (0.46, 0.42, 0.62)), bx(g["dark"], (3.42, 0.55, 0.16), (0.12, 0.12, 0.32)), bx(g["dark"], (3.42, 0.55, 0.02), (0.34, 0.34, 0.04))
    pic("news", at(3.42, 0.335, 0, 0.68), 0.30, 0.38)
    pic("news", at(3.185, 0.55, -90, 0.68), 0.30, 0.38)
    for x, y, a in ((-1.55, 1.05, 0.5), (1.55, 1.75, 2.2), (-0.95, 3.6, 4.0), (1.3, 5.0, 1.0), (-1.9, -0.9, 2.9)):
        pic("news", Matrix.Translation((x, y, 0.024)) @ Matrix.Rotation(a, 4, "Z") @ Matrix.Rotation(math.radians(-88), 4, "X"), 0.30, 0.39)
    # rubbish that waits for the morning: bags, boxes, pizza on the bin
    for i, (x, y, r) in enumerate(((3.55, 2.72, 0.30), (3.95, 2.95, 0.34), (3.62, 3.2, 0.26), (-4.05, 1.35, 0.30), (-3.85, 1.0, 0.24))):
        dset.lumps(g["bag"], [(x, y, r * 0.72, r)], i + 3)
        cy(g["bag"], (x + 0.02, y, r * 1.62), 0.045, 0.16, 8, 0.08)
    for i in range(4):
        bx(g["card"], (3.55 + 0.015 * i, 1.90, 0.955 + 0.045 * i), (0.36, 0.36, 0.04), (0, 0, 0.3 * i))
    dress.copies("wooden_crate_01", [(-4.0, 6.7, 0.05, 1.0, 0.3), (-3.95, 7.35, 0.05, 1.0, -0.2), (-3.98, 6.95, 0.58, 0.9, 0.9), (4.0, 0.0, 0.05, 1.0, 0.2)])
    dress.copies("barrel_03", [(4.15, 6.4, 0.05, 1.0, 0.0), (-4.2, 8.2, 0.05, 1.0, 1.0)])
    # shop signs that stand out from the fronts, each on an arm of iron with its lamp
    for n, x, y, z, glow in (("webdesign", -5.05, 6.3, 3.55, 1.5 if night else 0.35), ("capes", 5.1, 7.4, 3.7, 0.7 if night else 0.15), ("webdesign", 5.1, 18.5, 3.7, 1.5 if night else 0.35), ("capes", -5.1, 19.5, 3.7, 0.7 if night else 0.15)):
        s = -1 if x < 0 else 1
        tube(g["dark"], (s * 6.3, y, z + 0.52), (s * 4.2, y, z + 0.52), 0.03, 8)
        for k in (-0.6, 0.6):
            tube(g["dark"], (x + k, y, z + 0.52), (x + k, y, z + 0.44), 0.012, 6)
        pic(n, at(x, y - 0.045, 0, z), 1.45, 0.90, glow, back=g["dark"], thick=0.09)
        pic(n, at(x, y + 0.045, 180, z), 1.45, 0.90, glow, thick=0.09)
    if night:
        W.light("POINT", (-4.9, 5.7, 3.4), (0, 0, 0), "#FF7AC0", 60, 0.4, "vd-neon", False).data.specular_factor = 0.4
    # washing across the street, between two houses: somebody else has one too
    pts = [Vector((-6.2, 8.2, 5.1)).lerp(Vector((6.2, 8.6, 5.0)), i / 30) - Vector((0, 0, 0.55 * math.sin(math.pi * i / 30))) for i in range(31)]
    for p, q in zip(pts, pts[1:]):
        tube(g["dark"], p, q, 0.009, 5)
    SHIRT = [(-.13, 0), (-.30, -.06), (-.40, -.24), (-.29, -.29), (-.22, -.18), (-.21, -.62), (.21, -.62), (.22, -.18), (.29, -.29), (.40, -.24), (.30, -.06), (.13, 0), (0, -.05)]
    LEGS = [(-.19, 0), (.19, 0), (.21, -.66), (.05, -.66), (0, -.22), (-.05, -.66), (-.21, -.66)]
    SOCK = [(-.05, 0), (.05, 0), (.05, -.20), (.15, -.25), (.13, -.31), (-.05, -.30)]

    def hang(bm, x, shape, k=1.0, drop=0.0, lean=0.0):
        z = pts[min(30, max(0, int((x + 6.2) / 12.4 * 30)))].z - drop
        y = lambda v: 8.4 - 0.10 * abs(v) * k + 0.03 * math.sin(9 * v + x)
        for d in (0.0, 0.012):
            bm.faces.new([bm.verts.new((x + k * u + lean * -v, y(v) + d, z + k * v)) for u, v in shape])
    for x, kind, shape in ((-4.1, "white", SHIRT), (-3.1, "y", LEGS), (-2.2, "pink", SHIRT), (2.3, "white", LEGS), (3.2, "v", SHIRT), (4.1, "white", SHIRT)):
        hang(g[kind], x, shape, 1.0, 0.0, 0.10)
    for x, kind in ((-1.55, "white"), (-1.30, "white"), (1.55, "org"), (1.78, "org")):
        hang(g[kind], x, SOCK, 1.0, 0.0, 0.10)
    hang(g["red"], -0.55, SHIRT, 0.92, 0.0, 0.10), hang(g["blue"], 0.18, LEGS, 0.92, 0.0, 0.10)  # (a small suit, red and blue, and its mask pegged beside it)
    ball(g["red"], (0.85, 8.36, pts[int((0.85 + 6.2) / 12.4 * 30)].z - 0.16), 0.15, None, 3, (0.82, 0.5, 1.1))
    for q in (-1, 1):
        ball(g["white"], (0.85 + q * 0.055, 8.29, pts[int((0.85 + 6.2) / 12.4 * 30)].z - 0.15), 0.045, None, 2, (0.8, 0.4, 1.0))
    # birds, and somebody's snowman
    for x, y, z, a, h, pk in ((2.35, 6.1, 1.52, 20, True, 0), (1.95, 6.3, 1.52, -50, False, 0), (-4.7, 3.4, 0.74, 60, False, 0), (4.7, 5.0, 0.74, -40, False, 0), (-2.35, 2.75, 0.03, 30, False, 1), (-2.05, 3.05, 0.03, 110, False, 0), (-2.55, 3.25, 0.03, -20, False, 1), (2.55, 0.9, 0.05, -70, False, 0)):
        pigeon(g, x, y, z, a, h, pk)
    snow_doom((3.0, 2.45, 0.02), 0.74, -0.42)
    # an iron lid in the road that breathes
    cy(g["dark"], (-1.55, 5.6, 0.006), 0.36, 0.03, 36)
    for i in range(5):
        bx(g["rub"], (-1.55, 5.6 + (i - 2) * 0.11, 0.022), (0.46, 0.03, 0.006))
    out = g.flush("vd", M, bevel={k: 0.0 for k in g if k not in ("steel", "org", "wood", "card")} | dict(steel=0.008, org=0.02, wood=0.006, card=0.004), no_shadow=("bulb",))
    for k in ("bird", "bird2", "neck", "hood", "bag", "saus", "bun"):
        out[k].data.shade_smooth()
    if night:  # (by day its cloud took the low sun away from the whole street: no shadow under anybody)
        steam("lid", -1.55, 5.6, 3.6, 0.62, "#C8D4FF")
    puddles(night)
    # ---- the light. One lamp with a direction, whose shadows run over the stones toward us; the rest is the sky's blue
    ob = bpy.data.objects
    ob["key"].data.energy, ob["fill"].data.energy = (55, 40) if night else (3, 7)
    ob["back"].data.energy = 460 if night else 25
    if night:
        l = W.light("SPOT", (-2.7, 4.3, 5.6), (0.35, 0.5, 0.0), "#FFAE58", 5200, 0.22, "vd-pool", True)
        l.data.spot_size, l.data.spot_blend, l.data.specular_factor = math.radians(66), 0.75, 0.8
        T["keys"] = (("#FFBE80", 62, -1.55, 0.75), ("#5C7CFF", 9, 1.35, 0.3))
        T["own"], T["flakes"], T["rim"] = "#3A4796", 0.55, dict(light="back", k=1.05, width=0.009)
    else:
        T["keys"] = (("#FFB460", 17, -1.45, 0.6), ("#A8BCFF", 11, 1.1, 0.45))  # (weak: the sun behind them draws the edge, they stand in its shade)
        T["own"], T["flakes"], T["rim"] = "#626BB0", 0.0, dict(light="sun", k=0.95, width=0.009)
    m = bpy.data.materials["d-far"].node_tree.nodes  # (the towers' windows were as bright as the lamps: a wall of yellow dots behind everybody)
    k = next(n for n in m if n.type == "BSDF_PRINCIPLED").inputs["Emission Strength"].links[0].from_node
    k.inputs[1].default_value = 0.9 if night else 0.3
    # ---- one handle for the whole place
    root = bpy.data.objects.new("place", None)
    bpy.context.scene.collection.objects.link(root)
    for o in list(bpy.context.scene.collection.all_objects):
        if o is not root and o.parent is None and o.name not in ("key", "fill", "back", "sun", "vd-pool", "haze") and o.type != "CAMERA":
            o.parent = root
    return T


PIVOT = Vector((0.0, 0.8, 0.0))


def turn(s):
    """The place of a shot: `place` = (degrees, metres along the street). The street turns round whoever stands in it; the light stays where it is, on them."""
    root = bpy.data.objects.get("place")
    if root is None:
        return
    deg, dy = s.get("place", (0.0, 0.0))
    root.matrix_world = Matrix.Translation(PIVOT) @ Matrix.Rotation(math.radians(deg), 4, "Z") @ Matrix.Translation(-PIVOT - Vector((0, dy, 0)))
    bpy.context.view_layer.update()


def tank(g, x, y, h, r, liq, kind):
    """A glass jar as tall as a man with a light in its water, and something silly in that."""
    M = Matrix.Translation((x, y, 0))
    for z, q, n in ((0.16, 1.18, "steel"), (0.35, 1.08, "brass"), (h + 0.40, 1.08, "brass"), (h + 0.56, 1.16, "steel")):
        cy(g[n], (0, 0, z), r * q, 0.32 if n == "steel" else 0.08, 40, M=M)
    for i in range(10):
        a = 2 * math.pi * i / 10
        ball(g["amber"], (x + r * 1.19 * math.cos(a), y + r * 1.19 * math.sin(a), 0.22), 0.020)
    bm = bmesh.new()
    cy(bm, (0, 0, 0), r * 0.94, h, 48)
    o = W.obj("b-vd-liq", bm, liq, smooth=True)
    o.location, o.visible_shadow = (x, y, 0.38 + h / 2), False
    for i in range(3):
        tube(g["brass"], (x + r * 0.5 * math.cos(2 * i), y + r * 0.5 * math.sin(2 * i), h + 0.7), (x + r * 0.9 * math.cos(2 * i), y + 0.5, h + 2.6), 0.035, 10)
    c = Vector((x, y - 0.02, 0.38 + h * 0.52))
    if kind == "duck":
        ball(g["duck"], c, 0.17, None, 3, (1, 1.2, 0.8))
        ball(g["duck"], c + Vector((0, -0.12, 0.20)), 0.105, None, 3)
        bx(g["beak"], c + Vector((0, -0.24, 0.19)), (0.10, 0.09, 0.025))
        for s in (-1, 1):
            ball(g["eyes"], c + Vector((s * 0.045, -0.205, 0.235)), 0.018)
        ball(g["hood"], c + Vector((0, -0.085, 0.225)), 0.125, None, 3, (1, 0.95, 1.1))
        loft(g["hood"], [(c.z - 0.12, 0.20, 0.20, c.x, c.y + 0.10), (c.z + 0.08, 0.17, 0.16, c.x, c.y + 0.06), (c.z + 0.19, 0.11, 0.10, c.x, c.y - 0.02)])
    elif kind == "dog":  # a hot dog. He paid double
        cy(g["bun"], c, 0.12, 0.52, 20, rot=(0, math.pi / 2, 0.3)), cy(g["saus"], c + Vector((0, -0.07, 0.05)), 0.065, 0.66, 18, rot=(0, math.pi / 2, 0.3))
    else:
        cy(g["silver"], c, 0.13, 0.03, 32, rot=(0.5, 0.3, 0))
        for k in range(8):
            cy(g["silver"], c + Vector((0.13 * math.cos(k * math.pi / 4), 0.0, 0.13 * math.sin(k * math.pi / 4))), 0.04, 0.05, 10, rot=(math.pi / 2, 0, 0))


def lair(T):
    """What makes the factory his."""
    M, g = MAT(), S.Groups()
    YB = 6.3
    # his flags between the windows, from the pipes to the roof
    for x in (1.10, -1.18, 3.42, -3.50):
        pic("flag", at(x, YB - 0.30, 0, 4.05), 0.92, 3.1)
        tube(g["gold"], (x - 0.56, YB - 0.33, 5.62), (x + 0.56, YB - 0.33, 5.62), 0.035, 10)
        for s in (-1, 1):
            ball(g["gold"], (x + s * 0.60, YB - 0.33, 5.62), 0.07)
    # the best worker of the month, every month, over the fire
    for i in range(4):
        x, z = -2.15 + (-0.40 if i % 2 == 0 else 0.40), 4.02 if i < 2 else 3.02
        pic(f"month{i}", at(x, 5.44, 0, z), 0.66, 0.82, back=g["gold"], thick=0.04)
        W.light("SPOT", (x, 4.6, z + 0.9), (x, 5.44, z - 0.1), "#FFD9A0", 0.0, 0.1, "vd-off", False) if False else None
    pic("portrait", at(5.95, 5.95, 0, 4.2), 1.5, 1.9, back=g["gold"], thick=0.09)
    # his safety record, on two chains
    pic("days", at(-0.62, 5.55, 0, 2.62), 1.18, 0.73, 0.12, back=g["steel"], thick=0.05)
    for s in (-1, 1):
        tube(g["dark"], (-0.62 + s * 0.5, 5.55, 3.0), (-0.62 + s * 0.5, 5.55, 5.55), 0.010, 6)
    # the plan, on an easel
    B_ = at(0.28, 4.35, -9, 0)
    pic("plan", B_ @ at(0, 0, 0, 1.52), 1.34, 0.96, 0.10, back=g["wood"], thick=0.05)
    for s in (-1, 1):
        tube(g["wood"], (s * 0.62, 0.03, 2.15), (s * 0.74, -0.06, 0.0), 0.028, 8, B_)
    tube(g["wood"], (0, 0.05, 2.1), (0, 0.75, 0.0), 0.028, 8, B_)
    bx(g["wood"], (0, -0.05, 1.00), (1.36, 0.10, 0.03), M=B_)
    for i, x in enumerate((-0.4, -0.3, 0.3)):
        cy(g["page"], (x, -0.06, 1.03), 0.012, 0.08, 8, rot=(0, math.pi / 2, 0.3 * i), M=B_)
    # jars as tall as a man, each with its own light
    liq = dict(a=liquid("a", "#FFA23A", 1.25), g=liquid("g", "#4CFF6A", 0.85), b=liquid("b", "#4AA8FF", 1.15))
    for x, y, h, r, q, kind, col, w_ in ((2.98, 5.05, 1.75, 0.40, "a", "duck", "#FFB050", 75), (-3.05, 4.95, 1.75, 0.38, "g", "gear", "#5CFF7A", 60), (4.55, 4.3, 1.9, 0.42, "b", "dog", "#6AB8FF", 70)):
        tank(g, x, y, h, r, liq[q], kind)
        W.light("POINT", (x, y - 0.75, 1.3), (0, 0, 0), col, w_, 0.35, "vd-tank-" + q, False).data.specular_factor = 0.5
    # shelves of books, bottles and small wheels between the easel and the jar
    X, Y = 1.62, 5.95
    for z in (0.42, 0.92, 1.42):
        bx(g["wood"], (X, Y, z), (1.35, 0.34, 0.045))
    for s in (-1, 1):
        bx(g["wood"], (X + s * 0.68, Y, 0.84), (0.05, 0.34, 1.68))
    rng = random.Random(9)
    for z in (0.44, 0.94, 1.44):
        x = X - 0.60
        while x < X + 0.56:
            k = rng.random()
            if k < 0.62:
                w, h = rng.uniform(0.035, 0.07), rng.uniform(0.22, 0.34)
                bx(g[rng.choice(("leather", "v", "teal", "org", "page"))], (x + w / 2, Y - 0.04, z + h / 2), (w * 0.94, 0.22, h))
                x += w
            elif k < 0.85:
                cy(g[rng.choice(("amber", "green", "blue_"))], (x + 0.07, Y - 0.05, z + 0.075), 0.055, 0.15, 16, 0.045), cy(g["dark"], (x + 0.07, Y - 0.05, z + 0.17), 0.022, 0.05, 10)
                x += 0.15
            else:
                dset.gear(g["brass"], (x + 0.10, Y - 0.10, z + 0.10), 0.10, 12, 0.03)
                x += 0.22
    # the board he keeps: silver, on two hooks high on the wall, with its own lamp
    loft(g["silver"], [(-1.05, 0.02, 0.012, 0, 0), (-0.95, 0.10, 0.020, 0, 0), (-0.55, 0.21, 0.030, 0, 0), (0.1, 0.24, 0.034, 0, 0), (0.7, 0.17, 0.028, 0, 0), (1.02, 0.06, 0.018, 0, 0), (1.08, 0.01, 0.010, 0, 0)], Matrix.Translation((4.55, 6.0, 4.3)) @ Matrix.Rotation(math.radians(74), 4, "Y"), 28)
    # the floor: papers, cables, a mug on the lever's foot, and what the lever says
    for x, y, a in ((0.55, 3.2, 0.4), (-0.35, 2.7, 2.0), (2.75, 3.3, 1.2), (-0.9, 3.6, 3.3), (0.9, 1.2, 5.0), (-3.0, 2.2, 0.9)):
        bx(g["page"], (x, y, 0.004), (0.21, 0.30, 0.003), (0, 0, a))
    for k, (x0, y0, x1, y1) in enumerate(((0.95, 3.0, -1.6, 5.0), (2.4, 3.2, 3.0, 4.6), (1.2, 2.2, -1.75, 0.95), (2.5, 2.4, 6.2, 3.4))):
        q = [Vector((x0 + (x1 - x0) * i / 20, y0 + (y1 - y0) * i / 20, 0.03)) + Vector((0.16 * math.sin(i * 0.9 + k), 0.16 * math.cos(i * 0.7 + k), 0)) for i in range(21)]
        for p, n in zip(q, q[1:]):
            tube(g["rub"], p, n, 0.028, 8)
    lx, ly, _ = dset.LEVER
    e = next(n for n in bpy.data.materials["l-amber"].node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    e.inputs["Emission Color"].default_value, e.inputs["Emission Strength"].default_value = kit.hexc("#FF8A1E"), 2.6  # (at 6 every little lamp was a flat white dot)
    pic("nopull", at(lx, ly - 0.232, 0, 0.572), 0.36, 0.185, 0.10, back=g["dark"])  # (right under its two lamps: lower down the picture cut it off)
    for x in (lx - 0.13, lx + 0.13):
        cy(g["brass"], (x, ly - 0.224, 0.70), 0.046, 0.016, 24, rot=(math.pi / 2, 0, 0))
    for x, y in ((lx - 0.15, ly - 0.15), (lx + 0.15, ly - 0.15), (lx - 0.15, ly + 0.17), (lx + 0.15, ly + 0.17)):
        cy(g["brass"], (x, y, 0.895), 0.022, 0.02, 12)
    for s in (-1, 1):
        bx(g["steel"], (lx + s * 0.19, ly - 0.226, 0.42), (0.03, 0.02, 0.80))
    out = g.flush("vl", M, bevel={k: 0.0 for k in g if k not in ("steel", "wood")} | dict(steel=0.006, wood=0.006), no_shadow=("amber", "green", "blue_", "eyes"))
    for k in ("hood", "duck", "silver", "bun", "saus"):
        out[k].data.shade_smooth()
    # ---- the light: his one hanging lamp with a shadow, the moon in shafts, the jars; the brick between them falls dark
    ob = bpy.data.objects
    ob["key"].data.energy, ob["fill"].data.energy, ob["back"].data.energy = 35, 42, 520
    for o in ob:
        if o.type == "LIGHT" and o.name.startswith("moon"):
            o.data.energy = 2300
        if o.type == "LIGHT" and o.name.startswith("hang"):
            o.data.energy = 210 if o.name == "hang0" else 85
            o.data.use_shadow = o.name in ("hang0", "hang1")
    for m in bpy.data.materials:  # (the air was milk: everybody in the tube stood behind a white curtain)
        if m.name.startswith("haze"):
            next(n for n in m.node_tree.nodes if n.type == "PRINCIPLED_VOLUME").inputs["Density"].default_value = 0.0045
    nt = bpy.data.materials["l-tube"].node_tree  # (and the glass was white paint thinly spread, lit by every lamp: a second curtain. Now it is dark, clear in front, and only its sides shine)
    gl = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    for l in list(gl.inputs["Base Color"].links):
        nt.links.remove(l)
    gl.inputs["Base Color"].default_value, gl.inputs["Specular IOR Level"].default_value = kit.hexc("#0C1430"), 0.10
    for n in nt.nodes:
        if n.type == "MATH" and n.operation == "POWER":
            n.inputs[1].default_value = 4.0
        if n.type == "MATH" and n.operation == "MULTIPLY" and abs(n.inputs[1].default_value - 0.35) < 1e-3:
            n.inputs[1].default_value = 1.1
    T["keys"] = (("#FFBE80", 60, -1.5, 0.75), ("#6A7CFF", 9, 1.35, 0.3))
    T["own"], T["rim"] = "#2E3070", dict(light="back", k=1.0, width=0.009)
    return T


def roofs(T):
    """Over the works: panes with grime and somebody's machines behind them (they were flat orange cards), a sign on legs that he paid for, and his own flag on the stack."""
    M, g = MAT(), S.Groups()
    for n, lo, hi, k in (("r-glass", "#7A3F1E", "#FFBE68", 1.15), ("r-glassd", "#2A2140", "#A85A2C", 0.7)):
        m = bpy.data.materials[n]
        Nn, L, node, F, ramp, mix = dress._n(m)
        Nn.clear()
        at_ = node("ShaderNodeNewGeometry").outputs["Position"]
        q = node("ShaderNodeSeparateXYZ", ((0, at_),)).outputs
        dirt = node("ShaderNodeTexNoise", (("Vector", at_), ("Scale", 1.7), ("Detail", 5.0))).outputs["Fac"]
        shapes = node("ShaderNodeTexVoronoi", (("Vector", node("ShaderNodeMapping", (("Vector", at_), ("Scale", (1.5, 0.2, 0.75)))).outputs[0]), ("Scale", 1.0)), distance="CHEBYCHEV").outputs["Distance"]
        body = F("MULTIPLY", ramp(shapes, 0.30, 0.36, 0.35, 1.0), ramp(dirt, 0.30, 0.72, 0.45, 1.0))
        glow_ = F("MULTIPLY", body, ramp(q["Z"], 1.1, -1.1, 0.35, 1.0))  # (the lamps hang low in there: each pane is bright at its foot)
        L.new(node("ShaderNodeEmission", ((0, mix(glow_, kit.hexc(lo), kit.hexc(hi))), (1, F("MULTIPLY", F("ADD", glow_, 0.12), k)))).outputs[0], node("ShaderNodeOutputMaterial").inputs[0])
    for x, y, z, w, name, deg in ((-4.3, 11.2, 4.3, 2.5, "vote", 14), (4.6, 13.5, 4.9, 3.0, "capes", -12)):
        B = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(deg), 4, "Z")
        im = bpy.data.images.load(os.path.join(PICS, name + ".jpg"), check_existing=True)
        h = w * im.size[1] / im.size[0]
        pic(name, B, w, h, glow=0.7)
        bx(g["steel"], (0, 0.08, 0), (w + 0.16, 0.12, h + 0.16), M=B)
        for q in (-0.36, 0.36):
            bx(g["steel"], (q * w, 0.2, -h / 2 - 1.6), (0.12, 0.12, 3.4), M=B)
            tube(g["steel"], (q * w, 0.2, -h / 2 - 0.3), (q * w, 1.4, -h / 2 - 3.0), 0.05, 8, M=B)
        for i in range(4):
            u = (i - 1.5) * w / 4
            tube(g["steel"], (u, 0, h / 2 + 0.06), (u, -0.5, h / 2 + 0.26), 0.02, 6, M=B)
            ball(g["bulb"], tuple(B @ Vector((u, -0.52, h / 2 + 0.22))), 0.07)
        W.light("AREA", tuple(B @ Vector((0, -1.2, h / 2 + 0.7))), tuple(B @ Vector((0, 0, 0))), "#FFD9A0", 60, w * 0.8, "vd-sign-" + name, False)
    g.flush("vdr", M, bevel={k: 0.0 for k in g}, no_shadow=("bulb",))
    return T
