# What raises the three sets of the Spider-Man variants Short (the owner on preview v3: "3D look is great btw we could just enhance it
# more", with the Insanity Interactions Shorts as the reference): surfaces with wear, towers with depth that fade with distance, a shop
# with a real room behind its glass, paving that is wet in its low places. Used by sets.py; nothing here moves a camera or a card.
import math

import bmesh
import bpy
import numpy as np
from mathutils import Vector

import kit
import world as W


def _n(m):
    """The node tree of a material, and three short ways to write maths in it."""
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

    F = lambda op, *a: node("ShaderNodeMath", tuple(enumerate(a)), operation=op).outputs[0]
    ramp = lambda v, a0, a1, b0=0.0, b1=1.0: node("ShaderNodeMapRange", (("Value", v), ("From Min", a0), ("From Max", a1), ("To Min", b0), ("To Max", b1)), interpolation_type="SMOOTHSTEP").outputs["Result"]
    mix = lambda f, a, b, how="MIX": node("ShaderNodeMix", ((0, f), (6, a), (7, b)), data_type="RGBA", blend_type=how).outputs[2]
    return N, L, node, F, ramp, mix


def new(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, m.node_tree.nodes["Principled BSDF"], _n(m)


def fade(m, col, far, most=0.9):
    """Distance: the further away, the more of the air's own colour. Only the camera sees it (a mirror in a puddle keeps the colour)."""
    N, L, node, F, ramp, mix = _n(m)
    out = next(n for n in N if n.type == "OUTPUT_MATERIAL")
    src = out.inputs["Surface"].links[0].from_socket
    d = node("ShaderNodeCameraData").outputs["View Distance"]
    f = F("MULTIPLY", F("SUBTRACT", 1.0, F("EXPONENT", F("DIVIDE", d, -float(far)))), most)
    e = node("ShaderNodeEmission", (("Color", kit.hexc(col)), ("Strength", 1.0)), name="air")  # (cut.py turns it down when night falls)
    L.new(node("ShaderNodeMixShader", ((0, f), (1, src), (2, e.outputs[0]))).outputs[0], out.inputs["Surface"])
    return m


def _uv(node):
    """Along a wall and up it, for a wall that runs along x or along y; and the object's own place."""
    p = node("ShaderNodeTexCoord").outputs["Object"]
    q = node("ShaderNodeSeparateXYZ", ((0, p),))
    u = node("ShaderNodeMath", ((0, q.outputs["X"]), (1, q.outputs["Y"])), operation="ADD").outputs[0]
    return p, q, u


def brick(name, a, b, mortar, bw=0.23, bh=0.075, joint=0.011, soot="#1B1820", grime=0.6):
    """Bricks at a brick's own size: every one its own tone, a few burnt dark, chipped at the edges, pale dusty joints set back, soot
    running down under every ledge, dirt low down."""
    m, p, (N, L, node, F, ramp, mix) = new(name)
    pos, q, u = _uv(node)
    z = q.outputs["Z"]
    wob = node("ShaderNodeTexNoise", (("Vector", pos), ("Scale", 9.0), ("Detail", 3.0))).outputs["Fac"]
    row = F("FLOOR", F("DIVIDE", z, bh))
    uu = F("DIVIDE", F("ADD", u, F("MULTIPLY", F("MODULO", F("ABSOLUTE", row), 2.0), bw / 2)), bw)
    idv = node("ShaderNodeCombineXYZ", (("X", F("FLOOR", uu)), ("Y", row))).outputs[0]
    wn = node("ShaderNodeTexWhiteNoise", (("Vector", idv),), noise_dimensions="2D")
    c3 = node("ShaderNodeSeparateColor", ((0, wn.outputs["Color"]),))
    du = F("MULTIPLY", F("SUBTRACT", 0.5, F("ABSOLUTE", F("SUBTRACT", F("FRACT", uu), 0.5))), bw)
    dz = F("MULTIPLY", F("SUBTRACT", 0.5, F("ABSOLUTE", F("SUBTRACT", F("FRACT", F("DIVIDE", z, bh)), 0.5))), bh)
    edge = F("ADD", F("MINIMUM", du, dz), F("MULTIPLY", F("SUBTRACT", wob, 0.5), 0.012))  # (metres from the brick's edge, uneven)
    face = ramp(edge, joint * 0.35, joint * 0.75)
    col = mix(c3.outputs[0], kit.hexc(a), kit.hexc(b))
    col = mix(ramp(c3.outputs[1], 0.80, 0.86, 0.0, 0.55), col, kit.hexc(soot))
    col = mix(ramp(wob, 0.35, 0.7, 0.0, 0.35), col, (1.0, 1.0, 1.0, 1.0), "SOFT_LIGHT")
    col = mix(face, kit.hexc(mortar), col)
    # soot: long streaks downwards, in broad patches; and the damp at the foot of a wall
    st = node("ShaderNodeTexNoise", (("Vector", node("ShaderNodeCombineXYZ", (("X", F("MULTIPLY", u, 2.6)), ("Y", F("MULTIPLY", z, 0.22)))).outputs[0]), ("Scale", 1.0), ("Detail", 5.0))).outputs["Fac"]
    col = mix(F("MULTIPLY", ramp(st, 0.48, 0.72), grime), col, kit.hexc(soot), "MULTIPLY")
    col = mix(ramp(z, 1.1, 0.1, 0.0, 0.55), col, kit.hexc(soot), "MULTIPLY")
    ao = node("ShaderNodeAmbientOcclusion", (("Distance", 0.5),)).outputs["Color"]
    L.new(mix(0.6, col, ao, "MULTIPLY"), p.inputs["Base Color"])
    L.new(ramp(face, 0, 1, 0.95, 0.72), p.inputs["Roughness"])
    h = F("ADD", F("MULTIPLY", face, F("ADD", 0.8, F("MULTIPLY", c3.outputs[2], 0.25))), F("MULTIPLY", wob, 0.25))
    L.new(node("ShaderNodeBump", (("Strength", 0.85), ("Distance", 0.012), ("Height", h))).outputs[0], p.inputs["Normal"])
    return m


def _tex(node, tex, fname, vec, colour=False):
    import os
    im = bpy.data.images.load(os.path.join(W.DISK, tex, fname), check_existing=True)
    if not colour:
        im.colorspace_settings.name = "Non-Color"
    return node("ShaderNodeTexImage", ((0, vec),), image=im).outputs["Color"]


def slabs(name, col, dark, size=1.0, joint=0.012, wet=0.3, gloss=0.55, tex="dirt_floor", cracks=0.6, wetcol=0.42):
    """Paving or cast roof slabs: a joint round each, each one its own tone and set a hair higher or lower, stains, cracks, the grain of a
    photographed ground, and water standing in the low places (how much: `wet`), where it is a mirror."""
    m, p, (N, L, node, F, ramp, mix) = new(name)
    pos = node("ShaderNodeTexCoord").outputs["Object"]
    q = node("ShaderNodeSeparateXYZ", ((0, pos),))
    x, y = F("DIVIDE", q.outputs["X"], size), F("DIVIDE", q.outputs["Y"], size)
    wn = node("ShaderNodeTexWhiteNoise", (("Vector", node("ShaderNodeCombineXYZ", (("X", F("FLOOR", x)), ("Y", F("FLOOR", y)))).outputs[0]),), noise_dimensions="2D")
    e = lambda v: F("SUBTRACT", 0.5, F("ABSOLUTE", F("SUBTRACT", F("FRACT", v), 0.5)))
    edge = F("MULTIPLY", F("MINIMUM", e(x), e(y)), size)
    slab = ramp(edge, joint * 0.4, joint * 1.1)
    rim = ramp(edge, joint, joint * 6)  # (the edge of a slab is darker: dirt lies there)
    big = node("ShaderNodeTexNoise", (("Vector", pos), ("Scale", 0.55), ("Detail", 6.0), ("Roughness", 0.62))).outputs["Fac"]
    fine = node("ShaderNodeRGBToBW", ((0, _tex(node, tex, "Diffuse.jpg", node("ShaderNodeVectorMath", ((0, pos), (1, (0.45, 0.45, 0.45))), operation="MULTIPLY").outputs[0], True)),)).outputs[0]
    warp = node("ShaderNodeVectorMath", ((0, pos), (1, node("ShaderNodeVectorMath", ((0, node("ShaderNodeTexNoise", (("Vector", pos), ("Scale", 2.2), ("Detail", 4.0))).outputs["Color"]), (1, (0.5, 0.5, 0.0))), operation="MULTIPLY").outputs[0])), operation="ADD").outputs[0]
    cr = node("ShaderNodeTexVoronoi", (("Vector", warp), ("Scale", 0.62)), feature="DISTANCE_TO_EDGE").outputs["Distance"]
    crack = F("MULTIPLY", F("MULTIPLY", ramp(cr, 0.016, 0.004), ramp(big, 0.46, 0.56)), cracks)
    c = mix(F("MULTIPLY", wn.outputs["Value"], 0.45), kit.hexc(col), kit.hexc(dark))
    c = mix(1.0, c, node("ShaderNodeCombineColor", tuple((i, ramp(fine, 0.12, 0.62, 0.55, 1.35)) for i in range(3))).outputs[0], "MULTIPLY")
    c = mix(ramp(big, 0.42, 0.7, 0.0, 0.6), c, kit.hexc(dark))
    c = mix(ramp(rim, 0, 1, 0.45, 0.0), c, kit.hexc(dark))
    c = mix(F("MAXIMUM", F("SUBTRACT", 1.0, slab), crack), c, (0.012, 0.011, 0.014, 1))
    # water: where a slow noise is low, a little more in the joints
    lo = node("ShaderNodeTexNoise", (("Vector", pos), ("Scale", 0.42), ("Detail", 3.0), ("Roughness", 0.45), ("W", 3.0)), noise_dimensions="4D").outputs["Fac"]
    lo = F("ADD", lo, F("MULTIPLY", F("SUBTRACT", fine, 0.35), 0.10))
    t = 0.5 - (0.5 - wet) * 0.36
    water = ramp(lo, t + 0.012, t - 0.012)
    damp = ramp(lo, t + 0.07, t)
    c = mix(F("MULTIPLY", damp, 0.55), c, (wetcol, wetcol, wetcol, 1), "MULTIPLY")
    L.new(c, p.inputs["Base Color"])
    dry = F("SUBTRACT", ramp(fine, 0.1, 0.6, gloss + 0.12, gloss - 0.1), F("MULTIPLY", damp, 0.25))
    L.new(node("ShaderNodeMix", ((0, water), (2, dry), (3, 0.07)), data_type="FLOAT").outputs[0], p.inputs["Roughness"])
    h = F("ADD", F("ADD", F("MULTIPLY", slab, 1.0), F("MULTIPLY", fine, 0.5)), F("ADD", F("MULTIPLY", crack, -1.0), F("MULTIPLY", wn.outputs["Value"], 0.3)))
    L.new(node("ShaderNodeBump", (("Strength", F("SUBTRACT", 0.8, F("MULTIPLY", water, 0.79))), ("Distance", 0.012), ("Height", h))).outputs[0], p.inputs["Normal"])
    return m


def worn(name, col, edge="#B9B2A0", rough=0.45, metal=0.0, coat=0.0, scuff=0.5, dirt="#15120F", scale=7.0):
    """Painted metal or wood that has been used: paint gone on its edges, darker in its corners, scuffs, uneven gloss."""
    m, p, (N, L, node, F, ramp, mix) = new(name)
    geo = node("ShaderNodeNewGeometry")
    pos = node("ShaderNodeTexCoord").outputs["Object"]
    nz = node("ShaderNodeTexNoise", (("Vector", pos), ("Scale", scale), ("Detail", 7.0), ("Roughness", 0.6))).outputs["Fac"]
    long = node("ShaderNodeTexNoise", (("Vector", node("ShaderNodeVectorMath", ((0, pos), (1, (5.0, 5.0, 0.6))), operation="MULTIPLY").outputs[0]), ("Scale", 1.6), ("Detail", 4.0))).outputs["Fac"]
    # (EEVEE has no bevel or pointiness node: on things built square to the room, the small faces of a rounded edge are the ones that
    # look along no axis, and that is where the paint has gone)
    ax = node("ShaderNodeSeparateXYZ", ((0, node("ShaderNodeVectorMath", ((0, geo.outputs["True Normal"]),), operation="ABSOLUTE").outputs[0]),))
    big = F("MAXIMUM", F("MAXIMUM", ax.outputs[0], ax.outputs[1]), ax.outputs[2])
    wear = F("MULTIPLY", F("MULTIPLY", ramp(big, 0.985, 0.95), ramp(nz, 0.42, 0.58)), scuff)
    c = mix(ramp(nz, 0.3, 0.75, 0.0, 0.35), kit.hexc(col), kit.hexc(dirt))
    c = mix(ramp(long, 0.55, 0.75, 0.0, 0.3), c, kit.hexc(dirt))
    ao = node("ShaderNodeAmbientOcclusion", (("Distance", 0.25),)).outputs["Color"]
    c = mix(0.75, c, ao, "MULTIPLY")
    L.new(mix(wear, c, kit.hexc(edge)), p.inputs["Base Color"])
    p.inputs["Metallic"].default_value, p.inputs["Coat Weight"].default_value = metal, coat
    L.new(ramp(nz, 0.3, 0.7, rough - 0.12, rough + 0.16), p.inputs["Roughness"])
    L.new(node("ShaderNodeBump", (("Strength", 0.25), ("Distance", 0.004), ("Height", nz))).outputs[0], p.inputs["Normal"])
    return m


def towerface(name, wall, wall2, lit, cool, frac=0.22, k=2.6, glassy="#10131E", floor=3.3, sun=None):
    """A far building's face. Each tower (its own colour attribute, `towers`) has its own window size, wall tone and habits: panes set
    back into the wall with a shadow under the lintel and a pale sill, blinds half down, rooms of different brightness, soot."""
    m, p, (N, L, node, F, ramp, mix) = new(name)
    pos, q, u = _uv(node)
    z = q.outputs["Z"]
    r = node("ShaderNodeSeparateColor", ((0, node("ShaderNodeAttribute", (), attribute_name="twr").outputs["Color"]),))
    r1, r2, r3 = r.outputs
    fu_, fz_ = F("DIVIDE", F("ADD", u, F("MULTIPLY", r2, 7.0)), F("ADD", 1.35, F("MULTIPLY", F("FLOOR", F("MULTIPLY", r1, 3.99)), 0.4))), F("DIVIDE", z, floor)
    fu, fz = F("SUBTRACT", F("FRACT", fu_), 0.5), F("SUBTRACT", F("FRACT", fz_), 0.5)
    wn = node("ShaderNodeTexWhiteNoise", (("Vector", node("ShaderNodeCombineXYZ", (("X", F("FLOOR", fu_)), ("Y", F("FLOOR", fz_)), ("Z", F("FLOOR", F("MULTIPLY", r2, 97.0))))).outputs[0]),), noise_dimensions="3D")
    w3 = node("ShaderNodeSeparateColor", ((0, wn.outputs["Color"]),))
    half = F("ADD", 0.2, F("MULTIPLY", r3, 0.14))
    inx, inz = ramp(F("SUBTRACT", half, F("ABSOLUTE", fu)), 0.0, 0.03), ramp(F("SUBTRACT", 0.27, F("ABSOLUTE", fz)), 0.0, 0.025)
    pane = F("MULTIPLY", inx, inz)
    sill = F("MULTIPLY", inx, F("MULTIPLY", ramp(fz, -0.40, -0.38), ramp(fz, -0.31, -0.33)))
    lint = F("MULTIPLY", pane, ramp(fz, 0.13, 0.30))  # (the lintel's shadow on the glass)
    st = node("ShaderNodeTexNoise", (("Vector", node("ShaderNodeCombineXYZ", (("X", F("MULTIPLY", u, 0.35)), ("Y", F("MULTIPLY", z, 0.05)))).outputs[0]), ("Scale", 1.0), ("Detail", 5.0))).outputs["Fac"]
    c = mix(r2, kit.hexc(wall), kit.hexc(wall2))
    c = mix(ramp(st, 0.42, 0.72, 0.0, 0.55), c, (0.05, 0.045, 0.07, 1), "MULTIPLY")
    c = mix(F("MULTIPLY", sill, 0.45), c, (0.75, 0.72, 0.7, 1))
    glass = mix(lint, kit.hexc(glassy), (0.002, 0.002, 0.004, 1))
    L.new(mix(pane, c, glass), p.inputs["Base Color"])
    L.new(ramp(pane, 0, 1, 0.85, 0.09), p.inputs["Roughness"])
    on = F("GREATER_THAN", w3.outputs[0], F("SUBTRACT", 1.0, F("MULTIPLY", F("ADD", 0.45, F("MULTIPLY", r1, 1.1)), frac)))
    blind = F("SUBTRACT", 0.32, F("MULTIPLY", w3.outputs[1], 0.5))
    room = F("MULTIPLY", F("ADD", 0.35, F("MULTIPLY", w3.outputs[2], 1.0)), ramp(fz, blind, F("ADD", blind, 0.02), 1.0, 0.4))
    L.new(mix(F("GREATER_THAN", w3.outputs[1], 0.72), kit.hexc(lit), kit.hexc(cool)), p.inputs["Emission Color"])
    L.new(F("MULTIPLY", F("MULTIPLY", F("MULTIPLY", on, pane), room), k), p.inputs["Emission Strength"])
    L.new(node("ShaderNodeBump", (("Strength", 1.0), ("Distance", 0.35), ("Height", F("SUBTRACT", F("ADD", 1.0, F("MULTIPLY", sill, 0.5)), pane)))).outputs[0], p.inputs["Normal"])
    return m


def towers(name, m, rng, spots, roofs, z0=0.0, beacon=None, strips=None):
    """Far buildings, each with an outline of its own: steps back as it goes up, piers up its corners and its front, a course every few
    floors, a parapet, and what stands on a roof (tanks on legs, boxes, a mast with a lamp). spots: (x, y, w, d, top)."""
    bm, top, gl, st = bmesh.new(), bmesh.new(), bmesh.new(), bmesh.new()
    lay = bm.loops.layers.float_color.new("twr")

    def box(b, p, s, tag=None):
        r = bmesh.ops.create_cube(b, size=1.0)
        for v in r["verts"]:
            v.co = Vector((p[0] + v.co.x * s[0], p[1] + v.co.y * s[1], p[2] + v.co.z * s[2]))
        if tag:
            for f in {f for v in r["verts"] for f in v.link_faces}:
                for lp in f.loops:
                    lp[lay] = tag

    for x, y, w, d, h in spots:
        tag = (*rng.random(3), 1.0)
        z, k = z0, 1.0
        steps = int(rng.integers(1, 4))
        cuts = sorted(rng.uniform(0.55, 0.92, steps - 1)) + [1.0]
        for i, c in enumerate(cuts):
            t = z0 + (h - z0) * c
            ww, dd = w * k, d * k
            box(bm, (x, y, (z + t) / 2), (ww, dd, t - z), tag)
            for sx in (-1, 1):
                for sy in (-1, 1):  # corner piers
                    box(bm, (x + sx * ww / 2, y + sy * dd / 2, (z + t) / 2 + 0.3), (0.9, 0.9, t - z + 0.6), tag)
            if tag[0] > 0.45:  # piers up the front between the windows
                n = max(2, int(ww / 3.4))
                for j in range(1, n):
                    box(bm, (x - ww / 2 + ww * j / n, y - dd / 2, (z + t) / 2 + 0.2), (0.45, 0.5, t - z + 0.4), tag)
            for zc in np.arange(z + 6, t - 2, 13.2):  # a course every four floors
                box(bm, (x, y, zc), (ww + 0.5, dd + 0.5, 0.45), tag)
            box(bm, (x, y, t + 0.2), (ww + 0.7, dd + 0.7, 0.9), tag)
            z, k = t, k * rng.uniform(0.6, 0.82)
        ww = w * k / 0.7
        for _ in range(int(rng.integers(1, 4))):
            box(top, (x + rng.uniform(-0.3, 0.3) * ww, y - rng.uniform(0, 0.3) * d * k, h + 1.4), (rng.uniform(1.2, 3), rng.uniform(1.2, 2.4), rng.uniform(1.2, 2.6)))
        if rng.random() < 0.45:
            px = x + rng.uniform(-0.25, 0.25) * ww
            for sx in (-1, 1):
                for sy in (-1, 1):
                    box(top, (px + sx, y + sy, h + 1.6), (0.18, 0.18, 2.4))
            for r1, r2, hh, zz in ((1.45, 1.4, 2.6, 4.0), (1.6, 0.1, 1.1, 5.85)):
                bmesh.ops.create_cone(top, cap_ends=True, segments=14, radius1=r1, radius2=r2, depth=hh, matrix=__import__("mathutils").Matrix.Translation((px, y, h + zz)))
        elif rng.random() < 0.6:
            box(top, (x, y, h + 4), (0.22, 0.22, 7))
            if beacon:
                bmesh.ops.create_icosphere(gl, subdivisions=1, radius=0.45, matrix=__import__("mathutils").Matrix.Translation((x, y, h + 7.6)))
        if strips and rng.random() < 0.5:  # (2099: light runs up an edge)
            sx = rng.choice((-1, 1))
            box(st, (x + sx * w * 0.46, y - d / 2 - 0.35, z0 + (h - z0) * 0.5), (0.35, 0.3, (h - z0) * cuts[0] * 0.9))
    for nm, b, mm in ((name, bm, m), (name + "-top", top, roofs), (name + "-beacon", gl, beacon), (name + "-strip", st, strips)):
        if mm is None or not b.verts:
            b.free()
            continue
        W.obj(nm, b, mm).visible_shadow = False  # (or a tower a street away shades the whole set from a low sun)


# ------------------------------------------------------------------ the antiques shop: a front of joinery, and a real room behind the glass
def shop(g, M, S):
    """In the shop's own frame (x along the front, -y out to the street): panelled joinery, two windows with a display in each, a glazed door,
    and the room: a floor, papered walls, shelves full of old things, lamps that are on. S: the set's own tools (sets.py)."""
    bx, cy, ball, tube = S.bx, S.cy, S.ball, S.tube
    rng = np.random.default_rng(1933)

    def panel(cx, cz, w, h, y=-0.2, k="green"):
        """A raised and fielded panel: a moulding round it, the field standing proud inside."""
        for p, s in (((cx, y, cz + h / 2), (w, 0.05, 0.05)), ((cx, y, cz - h / 2), (w, 0.05, 0.05)), ((cx - w / 2, y, cz), (0.05, 0.05, h)), ((cx + w / 2, y, cz), (0.05, 0.05, h))):
            bx(g[k], p, s, M=M)
        bx(g[k], (cx, y + 0.012, cz), (w - 0.16, 0.03, h - 0.16), M=M)

    for sx in (-1, 1):  # the brick either side of the front
        bx(g["brick"], (sx * 6.13, 0.4, 1.7), (0.76, 0.8, 3.4), M=M)
    bx(g["green"], (0, -0.05, 3.02), (11.5, 0.24, 0.44), M=M)  # the head
    for sx in (-1, 1):
        for x in (5.58, 0.98):  # pilasters: a block at the foot, a capital, a sunk panel
            bx(g["green"], (sx * x, -0.12, 1.6), (0.34, 0.34, 3.2), M=M)
            bx(g["green"], (sx * x, -0.16, 0.3), (0.42, 0.42, 0.5), M=M)
            bx(g["green"], (sx * x, -0.17, 2.86), (0.42, 0.42, 0.12), M=M)
            bx(g["green"], (sx * x, -0.17, 2.74), (0.38, 0.38, 0.05), M=M)
            panel(sx * x, 1.62, 0.2, 1.9, -0.3)
        cx = sx * 3.3
        bx(g["green"], (cx, -0.08, 0.36), (4.3, 0.24, 0.72), M=M)  # the stall riser, three panels
        for j in (-1, 0, 1):
            panel(cx + j * 1.42, 0.42, 1.22, 0.42, -0.21)
        bx(g["green"], (cx, -0.2, 0.76), (4.35, 0.42, 0.09), M=M)  # the sill
        for j in range(4):  # the sash: uprights and a rail with small lights over it
            bx(g["green"], (cx - 2.1 + 1.4 * j, -0.17, 1.79), (0.075, 0.09, 2.0), M=M)
        for z in (0.83, 2.3, 2.78):
            bx(g["green"], (cx, -0.17, z), (4.28, 0.08, 0.06), M=M)
        for j in range(11):
            bx(g["green"], (cx - 1.93 + 0.386 * j, -0.17, 2.54), (0.025, 0.05, 0.46), M=M)
        bx(g["shopglass"], (cx, -0.15, 1.79), (4.2, 0.012, 1.98), M=M)
    # the door: stiles and rails, glass above, a panel below, brass, and a light over it
    for x in (-0.72, 0.72):
        bx(g["green"], (x, -0.12, 1.45), (0.2, 0.24, 2.9), M=M)
    for x in (-0.53, 0.53):
        bx(g["door"], (x, -0.13, 1.28), (0.17, 0.09, 2.26), M=M)
    for z, h in ((0.3, 0.3), (1.02, 0.16), (2.34, 0.16)):
        bx(g["door"], (0, -0.13, z), (0.95, 0.09, h), M=M)
    bx(g["door"], (0, -0.11, 0.68), (0.95, 0.05, 0.6), M=M)
    panel(0, 0.69, 0.72, 0.42, -0.15, "door")
    bx(g["brass"], (0, -0.185, 0.25), (0.98, 0.012, 0.2), M=M)  # a kick plate, a letter plate, a handle on its plate
    bx(g["brass"], (0, -0.185, 1.02), (0.3, 0.014, 0.07), M=M)
    bx(g["brass"], (0.53, -0.185, 1.2), (0.06, 0.012, 0.24), M=M)
    ball(g["brass"], (0.53, -0.23, 1.2), 0.036, M=M)
    bx(g["shopglass"], (0, -0.12, 1.68), (0.9, 0.012, 1.2), M=M)
    bx(g["green"], (0, -0.14, 2.5), (1.5, 0.12, 0.1), M=M)
    bx(g["shopglass"], (0, -0.12, 2.68), (1.3, 0.012, 0.28), M=M)
    bx(g["trim"], (0, -0.35, 0.1), (1.7, 0.6, 0.14), M=M)  # the step

    # the room
    bx(g["wood"], (0, 1.75, 0.1), (11.3, 3.4, 0.1), M=M)
    bx(g["paper2"], (0, 3.45, 1.75), (11.4, 0.1, 3.3), M=M)
    for sx in (-1, 1):
        bx(g["paper2"], (sx * 5.7, 1.75, 1.75), (0.1, 3.5, 3.3), M=M)
    bx(g["dark"], (0, 1.7, 3.35), (11.5, 3.6, 0.1), M=M)
    cols = ("i1", "i2", "i3", "i4", "i5", "i6", "brass")

    def thing(x, y, z, s, kind=None):
        """One old thing, about s high, standing on z."""
        k, kind = cols[rng.integers(len(cols))], int(rng.integers(9)) if kind is None else kind
        if kind == 0:  # a vase
            cy(g[k], (x, y, z + s * 0.08), s * 0.13, s * 0.16, 12, s * 0.2, M=M)
            ball(g[k], (x, y, z + s * 0.4), s * 0.27, M=M, sq=(1, 1, 1.15))
            cy(g[k], (x, y, z + s * 0.78), s * 0.17, s * 0.4, 12, s * 0.09, M=M)
            cy(g[k], (x, y, z + s * 0.97), s * 0.1, s * 0.06, 12, s * 0.17, M=M)
        elif kind == 1:  # books, some of them leaning
            for j in range(int(rng.integers(3, 7))):
                h = s * rng.uniform(0.6, 0.95)
                bx(g[cols[rng.integers(6)]], (x - s * 0.3 + j * s * 0.13, y, z + h / 2), (s * 0.11, s * 0.5, h), (0, rng.choice((0, 0, 0.16)), 0), M=M)
        elif kind == 2:  # a mantel clock
            bx(g["i6"], (x, y, z + s * 0.32), (s * 0.62, s * 0.3, s * 0.64), M=M)
            cy(g["i6"], (x, y, z + s * 0.64), s * 0.31, s * 0.3, 16, rot=(math.pi / 2, 0, 0), M=M)
            cy(g["i3"], (x, y - s * 0.16, z + s * 0.55), s * 0.21, 0.012, 18, rot=(math.pi / 2, 0, 0), M=M)
            for a, ln in ((0.5, 0.15), (2.2, 0.1)):
                tube(g["dark"], (x, y - s * 0.175, z + s * 0.55), (x + s * ln * math.sin(a), y - s * 0.175, z + s * (0.55 + ln * math.cos(a))), s * 0.012, 5, M=M)
            bx(g["brass"], (x, y, z + 0.015), (s * 0.7, s * 0.36, 0.03), M=M)
        elif kind == 3:  # a candlestick
            for zz, r, h, r2 in ((0.03, 0.16, 0.06, 0.12), (0.3, 0.04, 0.5, 0.03), (0.57, 0.08, 0.05, 0.1)):
                cy(g["brass"], (x, y, z + s * zz), s * r, s * h, 12, s * r2, M=M)
            cy(g["i3"], (x, y, z + s * 0.78), s * 0.04, s * 0.38, 8, M=M)
        elif kind == 4:  # a bust on its foot
            bx(g["i6"], (x, y, z + s * 0.1), (s * 0.34, s * 0.34, s * 0.2), M=M)
            cy(g["i3"], (x, y, z + s * 0.33), s * 0.26, s * 0.28, 14, s * 0.1, M=M)
            cy(g["i3"], (x, y, z + s * 0.5), s * 0.09, s * 0.2, 10, M=M)
            ball(g["i3"], (x, y, z + s * 0.75), s * 0.17, M=M, sq=(0.86, 1, 1.25))
        elif kind == 5:  # a plate on its edge
            cy(g[k], (x, y + s * 0.06, z + s * 0.45), s * 0.44, 0.02, 24, rot=(math.radians(80), 0, 0), M=M)
            cy(g["i3"], (x, y + s * 0.045, z + s * 0.45), s * 0.3, 0.02, 24, rot=(math.radians(80), 0, 0), M=M)
        elif kind == 6:  # a box with brass corners
            bx(g[k], (x, y, z + s * 0.24), (s * 0.75, s * 0.5, s * 0.48), M=M)
            bx(g["brass"], (x, y - s * 0.255, z + s * 0.3), (s * 0.1, 0.01, s * 0.14), M=M)
            for sx in (-1, 1):
                bx(g["brass"], (x + sx * s * 0.36, y, z + s * 0.24), (s * 0.05, s * 0.52, s * 0.5), M=M)
        elif kind == 7:  # a lamp with a shade, on
            cy(g["brass"], (x, y, z + s * 0.04), s * 0.18, s * 0.08, 14, s * 0.1, M=M)
            cy(g["brass"], (x, y, z + s * 0.32), s * 0.03, s * 0.55, 8, M=M)
            cy(g["shade"], (x, y, z + s * 0.72), s * 0.33, s * 0.36, 16, s * 0.16, M=M)
        else:  # a globe on a stand
            cy(g["i6"], (x, y, z + s * 0.06), s * 0.2, s * 0.12, 14, s * 0.08, M=M)
            cy(g["i6"], (x, y, z + s * 0.2), s * 0.035, s * 0.24, 8, M=M)
            ball(g["i2"], (x, y, z + s * 0.58), s * 0.3, M=M, sub=3)
            for a in range(9):
                p = [(x + s * 0.34 * math.sin(t) * 0.94, y, z + s * (0.58 + 0.34 * math.cos(t))) for t in (a * math.pi / 9, (a + 1) * math.pi / 9)]
                tube(g["brass"], p[0], p[1], s * 0.018, 6, M=M)

    for cx in (-4.3, -2.6, -0.85, 0.85, 2.6, 4.3):  # shelves along the back, full
        for sx in (-0.82, 0.82):
            bx(g["shelf"], (cx + sx, 3.2, 1.5), (0.06, 0.42, 2.75), M=M)
        bx(g["shelf"], (cx, 3.2, 2.9), (1.8, 0.5, 0.1), M=M)
        for z in (0.35, 0.95, 1.5, 2.05, 2.55):
            bx(g["shelf"], (cx, 3.2, z), (1.64, 0.42, 0.045), M=M)
            if z > 2.5:
                continue
            x = -0.64
            while x < 0.68:
                s = rng.uniform(0.3, 0.44)
                thing(cx + x, 3.14, z + 0.022, s)
                x += rng.uniform(0.3, 0.42)
    for sx in (-1, 1):  # in each window: a stepped stand with a cloth on it, the best things on that
        cx = sx * 3.3
        bx(g["shelf"], (cx, 0.42, 0.5), (4.1, 0.95, 0.62), M=M)
        bx(g["cloth"], (cx, 0.42, 0.83), (4.12, 0.97, 0.03), M=M)
        bx(g["cloth"], (cx, 0.66, 0.95), (3.6, 0.4, 0.22), M=M)
        for j, (dx, kind, s) in enumerate(((-1.6, 0, 0.62), (-1.02, 2, 0.6), (-0.3, 8, 0.72), (0.42, 3, 0.62), (0.95, 0, 0.5), (1.6, 7, 0.78))):
            back = j % 2
            thing(cx + sx * dx, 0.66 if back else 0.28, 1.06 if back else 0.845, s, kind)
        for dx, h, w in ((-0.7, 0.62, 0.8), (1.15, 0.5, 0.62)):  # pictures in gilt frames, hung behind the stand
            bx(g["brass"], (cx + dx, 0.98, 1.95), (w, 0.05, h), M=M)
            bx(g["i5" if dx < 0 else "i1"], (cx + dx, 0.95, 1.95), (w - 0.12, 0.03, h - 0.12), M=M)
    for x in (-3.4, 0.0, 3.4):  # lamps from the ceiling
        tube(g["dark"], (x, 1.7, 3.3), (x, 1.7, 2.75), 0.012, 6, M=M)
        cy(g["i5"], (x, 1.7, 2.68), 0.26, 0.16, 18, 0.06, M=M)
        ball(g["bulb"], (x, 1.7, 2.6), 0.075, M=M)
        p = M @ Vector((x, 1.7, 2.5))
        W.light("POINT", p, (p.x, p.y, 0), "#FFB064", 300, 0.12, f"shop{x}", x == 0.0).data.specular_factor = 0.0  # (its mirror image in the wet pavement was a white dot)
    for sx in (-1, 1):  # a light on each display, and what falls out of the window on to the pavement
        p, t = M @ Vector((sx * 3.3, 0.05, 2.9)), M @ Vector((sx * 3.3, 0.6, 0.9))
        W.light("AREA", p, t, "#FFB05C", 95, 1.6, f"display{sx}", False)
        p, t = M @ Vector((sx * 3.3, -0.35, 1.9)), M @ Vector((sx * 3.3, -2.6, 0.0))
        W.light("AREA", p, t, "#FFB468", 70, 1.8, f"spill{sx}", False)


def awning(g, M, x0, x1, y0, z0, y1, z1, stripes=8, keys=("cream", "green")):
    """Striped cloth on a frame: it sags a little between its arms, and its hem hangs in scallops."""
    for i in range(stripes):
        a, b = x0 + (x1 - x0) * i / stripes, x0 + (x1 - x0) * (i + 1) / stripes
        bm = g[keys[i % len(keys)] + "-cloth"]
        rows = []
        for v in range(9):
            t = v / 8
            row = []
            for h in range(5):
                x = a + (b - a) * h / 4
                rib = math.sin(math.pi * ((x - x0) / (x1 - x0) * 2 % 1.0))
                z = z0 + (z1 - z0) * t - 0.07 * math.sin(math.pi * t) - 0.05 * rib * math.sin(math.pi * min(1, t * 1.1) * 0.9)
                row.append(bm.verts.new(M @ Vector((x, y0 + (y1 - y0) * t, z))))
            rows.append(row)
        hem = [rows[-1]]
        for drop in (0.14, 0.25):
            hem.append([bm.verts.new(rows[-1][h].co + Vector((0, 0, -drop * (1 if drop < 0.2 else 0.75 + 0.45 * math.sin(math.pi * h / 4))))) for h in range(5)])
        for rr in (rows, hem):
            for r0, r1 in zip(rr, rr[1:]):
                for h in range(4):
                    bm.faces.new((r0[h], r0[h + 1], r1[h + 1], r1[h]))


def cloth(name, col):
    m, p, (N, L, node, F, ramp, mix) = new(name)
    pos = node("ShaderNodeTexCoord").outputs["Object"]
    weave = _tex(node, "rough_linen", "Diffuse.jpg", node("ShaderNodeVectorMath", ((0, pos), (1, (1.6, 1.6, 1.6))), operation="MULTIPLY").outputs[0], True)
    st = node("ShaderNodeTexNoise", (("Vector", pos), ("Scale", 1.7), ("Detail", 6.0))).outputs["Fac"]
    v = ramp(node("ShaderNodeRGBToBW", ((0, weave),)).outputs[0], 0.1, 0.6, 0.7, 1.25)
    c = mix(1.0, kit.hexc(col), node("ShaderNodeCombineColor", tuple((i, v) for i in range(3))).outputs[0], "MULTIPLY")
    L.new(mix(ramp(st, 0.5, 0.8, 0.0, 0.3), c, kit.hexc("#4A4338"), "MULTIPLY"), p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = 0.9
    p.inputs["Sheen Weight"].default_value = 0.3
    return m


def photo_sky(path, low, mid, high, lit, shade, turn=0.0, k=1.0, light=0.8, sun=None, glow="#FFD9A0", glow_k=0.5, lift=1.0, top=1.1, lit_k=1.0):
    """The shapes of real clouds, off a photographed day sky (white clouds on blue: what has no colour is cloud), in OUR light: a sky from
    `low` at the horizon through `mid` to `high`, clouds from `shade` to `lit`, and a glow where the sun is. The first try, a photographed
    sunset as it was, washed the rooftop out: the colours of a place are kept, only the shapes are borrowed."""
    wd = bpy.data.worlds.new("sky")
    bpy.context.scene.world = wd
    N, L, node, F, ramp, mix = _n(wd) if wd.node_tree else (setattr(wd, "use_nodes", True), _n(wd))[1]
    N.remove(next(n for n in N if n.type == "BACKGROUND"))
    d = node("ShaderNodeTexCoord").outputs["Generated"]
    z = node("ShaderNodeSeparateXYZ", ((0, d),)).outputs["Z"]
    mp = node("ShaderNodeMapping", (("Vector", d), ("Rotation", (0, 0, math.radians(turn))), ("Scale", (1.0, 1.0, lift))))
    im = node("ShaderNodeTexEnvironment", (("Vector", node("ShaderNodeVectorMath", ((0, mp.outputs[0]),), operation="NORMALIZE").outputs[0]),), image=bpy.data.images.load(path, check_existing=True))
    hsv = node("ShaderNodeSeparateColor", ((0, im.outputs["Color"]),), mode="HSV")
    cloud = F("MULTIPLY", ramp(hsv.outputs[1], 0.62, 0.22), ramp(z, 0.0, 0.06))
    val = ramp(hsv.outputs[2], 0.12, top)  # (`top`: how bright a cloud is before it is all `lit`; at 1.1 the ones straight overhead were one flat beige)
    base = mix(ramp(z, 0.02, 0.24), kit.hexc(low), kit.hexc(mid))
    base = mix(ramp(z, 0.2, 0.62), base, kit.hexc(high))
    c = mix(F("MULTIPLY", cloud, 0.92), base, mix(val, kit.hexc(shade), tuple(x * lit_k for x in kit.hexc(lit)[:3]) + (1.0,)))
    if sun is not None:
        s = F("MAXIMUM", node("ShaderNodeVectorMath", ((0, d), (1, tuple(sun))), operation="DOT_PRODUCT").outputs["Value"], 0.0)
        c = mix(F("MULTIPLY", F("POWER", s, 9.0), glow_k), c, kit.hexc(glow))
        # (the disc itself for the camera only: mirrored in a wet floor it was a white hole)
        c = mix(F("MULTIPLY", F("POWER", s, 90.0), node("ShaderNodeLightPath").outputs["Is Camera Ray"]), c, node("ShaderNodeVectorMath", ((0, kit.hexc(glow)[:3]), (1, (2.6, 2.6, 2.6))), operation="MULTIPLY").outputs[0])
    st = node("ShaderNodeMix", ((0, node("ShaderNodeLightPath").outputs["Is Camera Ray"]), (2, light), (3, 1.0)), data_type="FLOAT").outputs[0]
    c = node("ShaderNodeVectorMath", ((0, c), (1, node("ShaderNodeCombineXYZ", ((0, st), (1, st), (2, st))).outputs[0])), operation="MULTIPLY").outputs[0]
    bg = node("ShaderNodeBackground", (("Color", c), ("Strength", k)))
    L.new(bg.outputs[0], next(n for n in N if n.type == "OUTPUT_WORLD").inputs["Surface"])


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


def bolt_glow():
    """Light round a bolt: brightest where one looks through its middle, nothing at its edge, added to what is behind it."""
    m = bpy.data.materials.new("b-bolt-glow")
    m.use_nodes = True
    kit.tryset(m, "surface_render_method", "BLENDED")  # (dithered, light added to nothing is never drawn)
    N_, L_ = m.node_tree.nodes, m.node_tree.links
    N_.clear()
    lw, pw, em, tr, ad, ou = (N_.new(f"ShaderNode{t}") for t in ("LayerWeight", "Math", "Emission", "BsdfTransparent", "AddShader", "OutputMaterial"))
    inv = N_.new("ShaderNodeMath")
    inv.operation, inv.inputs[0].default_value = "SUBTRACT", 1.0
    L_.new(lw.outputs["Facing"], inv.inputs[1])
    pw.operation, pw.inputs[1].default_value = "POWER", 3.2
    L_.new(inv.outputs[0], pw.inputs[0])
    dim = N_.new("ShaderNodeMath")
    dim.operation, dim.inputs[1].default_value = "MULTIPLY", 0.5
    L_.new(pw.outputs[0], dim.inputs[0])
    L_.new(dim.outputs[0], em.inputs["Strength"])
    em.inputs["Color"].default_value = kit.hexc("#2F8BFF")
    L_.new(em.outputs[0], ad.inputs[0])
    L_.new(tr.outputs[0], ad.inputs[1])
    L_.new(ad.outputs[0], ou.inputs["Surface"])
    return m
