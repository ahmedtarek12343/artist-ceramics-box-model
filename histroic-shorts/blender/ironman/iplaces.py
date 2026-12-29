# The places of the Superior Iron Man Short, registered for blender/spider/cut.py (ishots.SETMOD). Axes as everywhere: x right, y away, z up.
#   noon, gold, night: the San Francisco street (iset.py) in its three lights; in "gold" the phone in the road asks for money, and hops
#   hotel: a hotel's roof at dusk over the whole city: brick, a water tank, a coral HOTEL sign. One light off his palm switches the city on
#          (r2), street by street; a snap of his fingers switches it off (d6)
#   field: broken ground under a dark red evening; a sheet of gold goes over it (f3) and parts round one finger (f5)
#   works: Pepper's workshop: green walls, amber lamps, old armours on stands, and the ring the old suit hangs in
# A look still: blender -b --factory-startup -P blender/ironman/ilook.py -- <set> <out.png> - 50 16
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector, noise

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE]
import iset
import dress
import kit
import mats
import sets as S
import world as W
from sets import at, ball, bx, cy, tube

import ishots as SL
from film import keys

b, C, N = SL.b, SL.C, SL.N
for y_ in (0.0, 1.5, 4.4, 5.35, 30.0, 80.0):
    assert abs(SL.gz(y_) - iset.gz(y_)) < 1e-9, "the hill of the shots is not the hill of the set"

HDR = W.DISK + "/dl_hdri/kloofendal_48d_partly_cloudy_puresky_4k.hdr"
SANS, SERIF = "C:/Windows/Fonts/arialbd.ttf", "C:/Windows/Fonts/georgiab.ttf"


def begin():
    sc = bpy.context.scene
    kit.S["sc"], kit.S["ph"], kit.PH = sc, True, W.DISK
    return sc


def key_(sock, pts, ease=False):
    keys(sock, "default_value", pts, ease=ease)


# ------------------------------------------------------------------ the street
LAMPS = dict(
    noon=dict(keys=(("#FFF0D8", 15, -1), ("#9CC4FF", 9, 1.3, 0.4)), mote="#FFFFFF"),
    gold=dict(keys=(("#FFD2A8", 24, -1), ("#8E86FF", 13, 1.3, 0.4)), mote="#FFD9A0"),
    night=dict(keys=(("#FFC890", 24, -1), ("#6E86FF", 15, 1.3, 0.4)), mote="#BFD0FF"),
)


def ride(time):
    """The cable car: on every frame of its run where ishots.tram has it; the rest of the time it stands down the hill."""
    o = bpy.data.objects["tram"]
    home = (o.location.y, o.location.z, o.rotation_euler.x)
    if time not in ("noon", "gold"):
        return
    a, z = (0, C["bill"]) if time == "noon" else (C["bill"], C["hundred"])
    run = [(f, SL.tram(time, f)) for f in range(a - 1, z)] + [(z - 0.5, SL.tram(time, z - 0.5)), (z - 0.49, home), (N + 2, home)]  # (it is gone between two frames: nothing is drawn in between)
    if time == "gold":
        run = [(0, home), (a - 1.01, home)] + run
    for f, (y, h, dip) in run:
        o.location, o.rotation_euler = (0.0, y, h), (dip, 0, 0)
        o.keyframe_insert("location", frame=f)
        o.keyframe_insert("rotation_euler", frame=f)
    for l in (l for l in bpy.data.objects if l.name.startswith("tram-lamp")):  # the evening comes on inside the car: by the cut both sides have the same light
        a_, z_ = (C["bill"] - 7, C["bill"]) if time == "noon" else (C["bill"] - 1, C["bill"])
        keys(l.data, "energy", [(a_, 26.0 if time == "noon" else 60.0), (z_, 60.0)])
        for i, (u, v) in enumerate(zip(kit.hexc("#FFD9A0"), kit.hexc("#FF9450"))):
            if i < 3:
                keys(l.data, "color", [(a_, u if time == "noon" else v), (z_, v)], index=i)


def street(time):
    T = iset.street(time)
    T.update(LAMPS[time])
    ride(time)
    if time == "gold":  # the phone rings: it hops on the asphalt, and hops again when the price lands
        o = bpy.data.objects["phone"]
        z0, r0, c = o.location.z, o.rotation_euler.z, C["day"]
        # hops one can follow, each lower than the last: a shake faster than the film's frames smeared every other one, and the letters came and went
        hops = [(b.buzz, 7, 0.045), (b.buzz + 7, 5, 0.022), (b.buzz + 12, 7, 0.036), (b.buzz + 19, 4, 0.012), (b.price + 4, 7, 0.034), (b.price + 11, 5, 0.012)]
        up = lambda f: max([0.0] + [h * math.sin(math.pi * (f - a) / n) for a, n, h in hops if a <= f <= a + n])
        side = lambda f: sum(0.05 * (-1) ** i * (h / 0.045) * (0.5 - 0.5 * math.cos(math.pi * min(1.0, max(0.0, (f - a) / n)))) for i, (a, n, h) in enumerate(hops))  # (and turns a little in the air, every time the other way)
        keys(o, "location", [(f, z0 + up(f)) for f in range(b.buzz - 2, c + 2)], index=2)
        keys(o, "rotation_euler", [(f, r0 + side(f)) for f in range(b.buzz - 2, c + 2)], index=2)
    return T


# ------------------------------------------------------------------ the hotel's roof
HIT = (1.2, 60.0)  # where his light comes down


def waves(m, on, off, crest):
    """What this material gives off only burns inside a circle that grows from HIT (`on`), and goes out in a second one (`off`)."""
    N_, L, node, F, ramp, mix = dress._n(m)
    p = next(n for n in N_ if n.type == "BSDF_PRINCIPLED")
    q = node("ShaderNodeSeparateXYZ", ((0, node("ShaderNodeTexCoord").outputs["Object"]),))
    d = F("SQRT", F("ADD", F("POWER", F("ABSOLUTE", F("SUBTRACT", q.outputs[0], HIT[0])), 2.0), F("POWER", F("ABSOLUTE", F("SUBTRACT", q.outputs[1], HIT[1])), 2.0)))
    v = [node("ShaderNodeValue") for _ in range(2)]
    a, z = (n.outputs[0] for n in v)
    lit = ramp(F("SUBTRACT", a, d), 0.0, 5.0)
    edge = F("MULTIPLY", F("EXPONENT", F("MULTIPLY", F("POWER", F("ABSOLUTE", F("DIVIDE", F("SUBTRACT", d, a), 7.0)), 2.0), -1.0)), crest)
    k = F("MULTIPLY", F("ADD", F("ADD", lit, 0.05), edge), F("SUBTRACT", 1.0, F("MULTIPLY", ramp(F("SUBTRACT", z, d), 0.0, 5.0), 0.97)))
    src = p.inputs["Emission Strength"].links[0].from_socket
    L.new(F("MULTIPLY", src, k), p.inputs["Emission Strength"])
    key_(a, on), key_(z, off)


def streets(name, pitch, col):
    """The ground between the towers: dark, and in every street two rows of lamps and what they light."""
    m, p, (N_, L, node, F, ramp, mix) = dress.new(name)
    q = node("ShaderNodeSeparateXYZ", ((0, node("ShaderNodeTexCoord").outputs["Object"]),))
    e = lambda v: F("MULTIPLY", F("ABSOLUTE", F("SUBTRACT", F("FRACT", F("ADD", F("DIVIDE", v, pitch), 0.5)), 0.5)), pitch)  # (metres to the middle of the nearest street)
    x, y = e(q.outputs[0]), e(q.outputs[1])
    dots = lambda u, v: F("MULTIPLY", ramp(F("ABSOLUTE", F("SUBTRACT", u, 1.7)), 0.55, 0.1), ramp(F("ABSOLUTE", F("SUBTRACT", F("FRACT", F("DIVIDE", v, 3.1)), 0.5)), 0.18, 0.06))
    glow = lambda u: F("MULTIPLY", ramp(u, 3.6, 0.6), 0.20)
    k = F("MAXIMUM", F("MAXIMUM", dots(x, q.outputs[1]), dots(y, q.outputs[0])), F("MAXIMUM", glow(x), glow(y)))
    p.inputs["Base Color"].default_value, p.inputs["Roughness"].default_value = kit.hexc("#2A2038"), 0.9
    p.inputs["Emission Color"].default_value = kit.hexc(col)
    L.new(F("MULTIPLY", k, 5.0), p.inputs["Emission Strength"])
    return m


def tank(g, x, y, z, r=1.12):
    """A water tank on iron legs: staves, hoops, a pointed roof, a ladder."""
    for a in (0.785, 2.356, 3.927, 5.498):
        c, s = math.cos(a), math.sin(a)
        tube(g["iron"], (x + 1.18 * c, y + 1.18 * s, 0), (x + 0.95 * c, y + 0.95 * s, z), 0.06)
        bx(g["iron"], (x + 1.18 * c, y + 1.18 * s, 0.04), (0.32, 0.32, 0.08))
        q = a + math.pi / 2
        tube(g["iron"], (x + 1.15 * c, y + 1.15 * s, 0.4), (x + 0.98 * math.cos(q), y + 0.98 * math.sin(q), z - 0.4), 0.03)
        tube(g["iron"], (x + 1.15 * math.cos(q), y + 1.15 * math.sin(q), 0.4), (x + 0.98 * c, y + 0.98 * s, z - 0.4), 0.03)
    cy(g["iron"], (x, y, z + 0.02), 1.32, 0.10, 20)
    cy(g["wood"], (x, y, z + 1.35), r, 2.5, 28, r * 0.96)
    for h in (0.25, 0.8, 1.4, 2.0, 2.45):
        cy(g["iron"], (x, y, z + h), r * (1.02 - 0.014 * h), 0.06, 28)
    cy(g["metal"], (x, y, z + 3.1), r * 1.14, 1.0, 28, 0.06)
    ball(g["iron"], (x, y, z + 3.64), 0.08)
    for sx in (-0.18, 0.18):
        tube(g["iron"], (x + sx, y - 1.32, 0.0), (x + sx, y - 1.24, z + 2.6), 0.026)
    for h in np.arange(0.4, z + 2.6, 0.36):
        tube(g["iron"], (x - 0.18, y - 1.30, h), (x + 0.18, y - 1.30, h), 0.018)


def hotel():
    begin()
    rng = np.random.default_rng(12)
    P = S.plainm
    AIR = "#6A4088"
    M = dict(
        brick=dress.brick("h-brick", "#B0664E", "#7E4440", "#94786C", soot="#241826", grime=0.5),
        trim=dress.worn("h-trim", "#D8BFA6", "#F0DEC4", 0.75, scuff=0.45, scale=4, dirt="#4A3440"),
        metal=kit.ph("h-metal", "rusty_metal_04", "#8A8494", 0.45, 1.3, 0.5, 0.6), iron=P("h-iron", "#3A3142", 0.5, 0.7, noise=0.3, scale=9),
        wood=kit.ph("h-wood", "weathered_planks", "#8E6244", 0.7, 1.4, 0.8, 0.9), fan=P("h-fan", "#241E2C", 0.5, 0.6, noise=0.2),
        lit=S.interior("h-lit", "#FFB45E", "#3A1E18", 2.2), globe=mats.glow("h-globe", "#FFD79A", 7.0), pane=P("h-pane", "#241E38", 0.08, noise=0.0, bump=0.0),
        neon=mats.glow("h-neon", "#FF5636", 7.5), tube=mats.glow("h-tube", "#FFB45A", 5.0), sign=dress.worn("h-sign", "#5A2A3E", "#8E5A5E", 0.45, coat=0.3, scuff=0.5),
        soil=P("h-soil", "#4A3632", 0.95, noise=0.4, scale=14), leaf=iset.leafy("h-leaf", "#2E6E4C", "#6AA04C"), clay=P("h-clay", "#B0603E", 0.8, noise=0.3),
        cloth=dress.cloth("h-cloth", "#E0604E"), cream=dress.cloth("h-cream", "#F6E6C6"), brass=P("h-brass", "#D8A848", 0.28, 1.0, noise=0.15),
    )
    g = S.Groups()
    # the roof is a U round the place where he stands and looks out: a wing each side, wet slabs, a brick wall with stone on top
    slabs = dress.slabs("h-slabs", "#80688A", "#433650", 1.25, joint=0.014, wet=0.5, gloss=0.55)
    bm = bmesh.new()
    for x0, x1, y0, y1 in ((-9, 9, -8, 3.0), (-9, -1.75, 3.0, 8.4), (1.5, 9, 3.0, 8.4)):
        bx(bm, ((x0 + x1) / 2, (y0 + y1) / 2, -0.15), (x1 - x0, y1 - y0, 0.3))
    W.obj("floor", bm, slabs)
    for x0, y0, x1, y1 in ((-1.75, 3.0, 1.5, 3.0), (-1.75, 3.0, -1.75, 8.4), (1.5, 3.0, 1.5, 8.4), (-9, 8.4, -1.75, 8.4), (1.5, 8.4, 9, 8.4), (-9, -8, -9, 8.4), (9, -8, 9, 8.4)):
        c, s = ((x0 + x1) / 2, (y0 + y1) / 2), (abs(x1 - x0) + 0.36, abs(y1 - y0) + 0.36)
        bx(g["brick"], (*c, 0.42), (*s, 0.84))
        bx(g["trim"], (*c, 0.90), (s[0] + 0.14, s[1] + 0.14, 0.12))
        bx(g["trim"], (*c, 0.10), (s[0] + 0.06, s[1] + 0.06, 0.10))
    for x0, x1 in ((-9, -1.75), (1.5, 9)):  # the house under the wings
        bx(g["brick"], ((x0 + x1) / 2, 4, -22), (x1 - x0 + 0.3, 9.0, 43.4))
        for k in range(11):
            bx(g["trim"], ((x0 + x1) / 2, 8.52, -3.4 * k - 1.2), (x1 - x0 + 0.5, 0.2, 0.25))
    tank(g, -2.95, 2.75, 2.95)
    # the sign: five letters down a dark blade, a tube of light round its edge, standing on its own steel
    X, Y = 2.45, 5.4
    bx(g["sign"], (X, Y + 0.14, 4.15), (1.25, 0.16, 5.9))
    for sx in (-1, 1):
        tube(g["tube"], (X + sx * 0.56, Y + 0.02, 1.3), (X + sx * 0.56, Y + 0.02, 7.0), 0.028)
        tube(g["iron"], (X + sx * 0.5, Y + 0.4, 0), (X + sx * 0.5, Y + 0.4, 7.2), 0.07)
        tube(g["iron"], (X + sx * 0.5, Y + 0.4, 5.6), (X + sx * 0.5, Y + 2.4, 0), 0.05)
    for z in (1.3, 7.0):
        tube(g["tube"], (X - 0.56, Y + 0.02, z), (X + 0.56, Y + 0.02, z), 0.028)
    for z in np.arange(0.8, 7.2, 1.3):
        tube(g["iron"], (X - 0.5, Y + 0.4, z), (X + 0.5, Y + 0.4, z + 0.9), 0.03)
    for i, ch in enumerate("HOTEL"):
        o = kit.text((0, 0, 0), ch, M["neon"], 1.18, font_path=SANS, extrude=0.05)
        o.location = (X, Y, 6.28 - 1.06 * i)
    # machines, vents, a stair house with a lit door, a skylight, plants somebody waters, two chairs and a table
    for x, y, h in ((-1.35, 2.3, 0.75), (3.5, 2.1, 1.0), (-4.7, 5.6, 1.3), (-3.9, 0.9, 0.7), (4.9, 4.2, 0.8)):
        S.vent(g, x, y, h)
    ax, ay = 4.6, 0.9
    bx(g["metal"], (ax, ay, 0.8), (1.9, 1.3, 1.15))
    for sx in (-0.45, 0.45):
        cy(g["fan"], (ax + sx, ay - 0.66, 0.85), 0.36, 0.04, 20, rot=(math.pi / 2, 0, 0))
        for a in (0, math.pi / 3, 2 * math.pi / 3):
            bx(g["iron"], (ax + sx, ay - 0.69, 0.85), (0.7, 0.03, 0.05), (0, a, 0))
        bx(g["trim"], (ax + sx, ay, 0.12), (0.3, 1.3, 0.24))
    sx_, sy_ = -5.6, 6.4
    bx(g["brick"], (sx_, sy_, 1.4), (3.0, 3.0, 2.8))
    bx(g["trim"], (sx_, sy_, 2.88), (3.4, 3.4, 0.16))
    bx(g["trim"], (sx_ + 0.3, sy_ - 1.52, 1.1), (1.3, 0.1, 2.2))
    bx(g["lit"], (sx_ + 0.3, sy_ - 1.58, 1.05), (0.95, 0.04, 1.95))
    ball(g["globe"], (sx_ + 0.3, sy_ - 1.8, 2.45), 0.12)
    bx(g["trim"], (2.45, 1.7, 0.14), (1.5, 1.2, 0.28))
    bx(g["lit"], (2.45, 1.7, 0.30), (1.24, 0.94, 0.04))
    for i in range(-1, 2):
        bx(g["iron"], (2.45 + 0.41 * i, 1.7, 0.33), (0.05, 1.0, 0.05))
    for k in range(2):
        tube(g["metal"], (-8.6, 2.72 - 0.2 * k, 0.16), (-1.9, 2.72 - 0.2 * k, 0.16), 0.06)
    for x, y, w in ((-1.18, 2.72, 0.8), (1.12, 2.72, 0.62)):
        bx(g["clay"], (x, y, 0.17), (w, 0.26, 0.34))
        bx(g["soil"], (x, y, 0.335), (w - 0.06, 0.2, 0.02))
        for k in range(int(34 * w)):
            h = rng.uniform(0.12, 0.42)
            ball(g["leaf"], (x + rng.uniform(-0.46, 0.46) * w, y + rng.uniform(-0.1, 0.1), 0.34 + h * 0.75), rng.uniform(0.045, 0.10), sub=2, sq=(1, 1, 0.75))
    cy(g["wood"], (-3.7, -0.6, 0.62), 0.36, 0.04, 20)
    cy(g["iron"], (-3.7, -0.6, 0.31), 0.035, 0.62, 8)
    cy(g["iron"], (-3.7, -0.6, 0.02), 0.2, 0.03, 14)
    ball(g["globe"], (-3.7, -0.6, 0.74), 0.085)
    for x, a in ((-4.35, 0.5), (-3.05, -0.6)):
        Q = at(x, -0.55, math.degrees(a))
        bx(g["cloth"], (0, 0, 0.42), (0.46, 0.44, 0.05), M=Q)
        bx(g["cloth"], (0, 0.24, 0.70), (0.46, 0.05, 0.52), (-0.2, 0, 0), M=Q)
        for u in (-0.2, 0.2):
            for v in (-0.18, 0.2):
                tube(g["iron"], (u, v, 0), (u, v, 0.42), 0.018, M=Q)
    g.flush("roof", M, bevel=dict(brick=0.0, trim=0.02, metal=0.02, iron=0.006, leaf=0.0, lit=0.0, globe=0.0, neon=0.0, tube=0.0, pane=0.0, cloth=0.012, soil=0.0, wood=0.0), no_shadow=("lit", "globe", "tube", "neon"))

    # the city: blocks on a grid of streets, taller to the left, the bay behind it, the red bridge, the hills
    BASE, PITCH = -62.0, 17.0
    t0, t1 = b.lit, b.click + 2
    on = [(b.lit - 40, 0.0), (t0, 0.0), (t0 + 20, 215.0), (t0 + 24, 420.0), (b.last, 420.0)]
    off = [(b.lit - 40, 0.0), (t1, 0.0), (t1 + 9, 300.0), (b.last, 300.0)]
    face = dress.towerface("h-city", "#7A5C90", "#4C3C66", "#FFB04E", "#FFE2B0", 0.62, 5.2, glassy="#2E2244")
    waves(face, on, off, 2.6)
    dress.fade(face, AIR, 330, 0.85)
    r = np.random.default_rng(8)
    spots = []
    for j in range(1, 14):
        for i in range(-13, 14):
            x, y = PITCH * (i + 0.5), 12 + PITCH * (j + 0.5) - 12
            if abs(x) > 30 + 0.75 * y or y < 20:
                continue
            tall = max(0.0, 1 - math.hypot(x + 34, y - 128) / 90)
            top = BASE + r.uniform(16, 34) + tall * r.uniform(14, 58) + (r.uniform(0, 10) if y > 90 else 0)
            if abs(x - 1) < 15 and y < 92:  # (a gap in the middle: his light comes down in it, and the bridge is seen through it)
                top = BASE + r.uniform(11, 21)
            spots.append((x, y, PITCH - r.uniform(4.6, 7.0), PITCH - r.uniform(4.6, 7.0), top))
    dress.towers("city", face, r, spots, dress.fade(P("h-citytop", "#54406E", 0.8, noise=0.2), AIR, 330, 0.85), z0=BASE, beacon=mats.glow("h-beacon", "#FF6A4A", 4.0))
    bm = bmesh.new()  # the one everybody knows by its outline: a needle of a pyramid, two fins low on its sides
    lay = bm.loops.layers.float_color.new("twr")
    px, py = -28.5, 144.0
    cy(bm, (px, py, BASE + 53), 12.5, 106, 4, 0.5, rot=(0, 0, math.pi / 4))
    for s in (-1, 1):
        bx(bm, (px + s * 5.2, py, BASE + 62), (2.2, 3.4, 40))
    for f in bm.faces:
        for lp in f.loops:
            lp[lay] = (0.1, 0.0, 0.2, 1.0)
    W.obj("needle", bm, face).visible_shadow = False
    st = streets("h-streets", PITCH, "#FFB45A")
    waves(st, on, off, 3.0)
    bm = bmesh.new()
    bx(bm, (0, 125, BASE - 0.5), (700, 260, 1.0))
    W.obj("streets", bm, dress.fade(st, AIR, 330, 0.85))
    bay = kit.mat("h-bay", "#7A4A86", rough=0.14, noise=0.0)
    N_, L, node, F, ramp, mix = dress._n(bay)
    pos = node("ShaderNodeMapping", (("Vector", node("ShaderNodeTexCoord").outputs["Object"]), ("Scale", (0.05, 0.14, 0.1)))).outputs[0]
    L.new(node("ShaderNodeBump", (("Strength", 0.5), ("Distance", 1.6), ("Height", node("ShaderNodeTexNoise", (("Vector", pos), ("Scale", 1.0), ("Detail", 5.0))).outputs["Fac"]))).outputs[0], next(n for n in N_ if n.type == "BSDF_PRINCIPLED").inputs["Normal"])
    bm = bmesh.new()
    bx(bm, (0, 2250, BASE - 0.8), (7000, 4000, 1.0))
    W.obj("bay", bm, dress.fade(bay, AIR, 1300, 0.9))
    iset.bridge(AIR, 430.0, (14.0, 148.0), BASE)
    far = dress.fade(P("h-far", "#7A4E72", 0.95, noise=0.45, bump=0.0, scale=0.04), "#A85E8E", 900, 0.8)
    for x0, x1, y, h, sd in ((-520, 300, 720, 120, 4), (60, 860, 800, 150, 9), (-1100, 1100, 1150, 230, 15)):
        iset.hills(f"far{sd}", x0, x1, y, h, sd, far)
    iset.sheets("fog", [(30, 415, BASE - 4, 200, 34), (150, 420, BASE - 4, 230, 38), (-120, 420, BASE - 4, 260, 36), (60, 560, BASE, 460, 74), (-260, 620, BASE, 520, 80)], "#F0A0A8", "#7E4E90")

    # one light off his palm: it falls into the city, and the city catches
    orb = bpy.data.objects.new("orb", None)
    bpy.context.scene.collection.objects.link(orb)
    bm = bmesh.new()
    ball(bm, (0, 0, 0), 1.0, sub=3)
    o = W.obj("orb-ball", bm, mats.glow("h-orb", "#FFC86A", 14.0), smooth=True)
    o.parent, o.visible_shadow = orb, False
    lamp = W.light("POINT", (0, 0, 0), (0, 0, -1), "#FFB45A", 0.0, 0.3, "orb-lamp", False)
    lamp.parent = orb
    size = lambda f: 0.0 if f < C["app"] - 1 or f > b.lit + 5 else 0.055 + 1.0 * SL.smooth((f - b.tip - 8) / 18) if f <= b.lit else 1.05 + 2.6 * (f - b.lit) / 5
    for f in range(C["app"] - 3, b.lit + 8):
        orb.location, orb.scale = SL.orb(f), (max(1e-4, size(f)),) * 3
        lamp.data.energy = 0.0 if size(f) == 0 else 26.0 + 9000 * SL.smooth((f - b.lit + 8) / 8)
        orb.keyframe_insert("location", frame=f), orb.keyframe_insert("scale", frame=f), lamp.data.keyframe_insert("energy", frame=f)

    sun = Vector((-0.50, 0.66, 0.46)).normalized()
    W.light("SUN", (0, 0, 0), -sun, "#C8A6FF", 3.6, math.radians(1.2), "back").data.specular_factor = 0.05  # (more, and the wet floor has a white patch in it)
    W.light("AREA", (X - 0.6, Y - 0.5, 4.2), (0, 0, 1.2), "#FF6A48", 420, 2.6, "neon-light", False).data.specular_factor = 0.5
    W.light("AREA", (-5.0, -4.0, 3.2), (0, 0, 1.3), "#FFB98A", 120, 3.6, "key", False)
    W.light("AREA", (5.0, -4.5, 3.0), (0, 0, 1.2), "#7A66FF", 170, 4.5, "fill", False)
    S.lamp_light((sx_ + 0.3, sy_ - 2.0, 2.4), "#FFD08A", 120, "door", 0.1, False)
    S.lamp_light((-3.7, -0.6, 0.95), "#FFC47A", 22, "table", 0.1, False)
    dress.photo_sky(HDR, "#FF8E6A", "#A24C92", "#2C2470", "#F09AA6", "#5A3684", turn=110, k=0.95, light=0.9, sun=sun, glow="#FFB0A0", glow_k=0.3, lift=2.0)
    return dict(cam=((-0.5, -3.1, 1.0), (0.1, 0.6, 1.55), 20), stand=(0, 0, 0), focus=(0, 0, 1.3), rim=dict(light="back", k=0.7, width=0.006), own="#4A3A70",
                keys=(("#FFC49A", 26, -1), ("#8472FF", 16, 1.3, 0.4)), mote="#FFC8A0")


# ------------------------------------------------------------------ the field of the spell
def ribbon(uv, bm, pts, w):
    """A band of light through pts (x, y, z): u runs along it, v across it."""
    rows = []
    for i, p in enumerate(pts):
        a, c = Vector(pts[max(0, i - 1)]), Vector(pts[min(len(pts) - 1, i + 1)])
        n = (c - a).cross(Vector((0, 1, 0))).normalized()
        k = w * math.sin(math.pi * min(1, max(0, (i + 1) / (len(pts) + 1)))) ** 0.4
        rows.append((bm.verts.new(Vector(p) - n * k), bm.verts.new(Vector(p) + n * k), i / (len(pts) - 1)))
    for (a0, a1, u), (b0, b1, v) in zip(rows, rows[1:]):
        f = bm.faces.new((a0, b0, b1, a1))
        for lp, q in zip(f.loops, ((u, 0), (v, 0), (v, 1), (u, 1))):
            lp[uv].uv = q


def running(name, col, k):
    """Light that runs along a ribbon: only what is between `tail` and `head` of it burns, softest at its two edges."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    kit.tryset(m, "surface_render_method", "BLENDED")
    N_, L, node, F, ramp, mix = dress._n(m)
    N_.clear()
    q = node("ShaderNodeSeparateXYZ", ((0, node("ShaderNodeUVMap").outputs[0]),))
    h, t = node("ShaderNodeValue").outputs[0], node("ShaderNodeValue").outputs[0]
    a = F("MULTIPLY", F("MULTIPLY", ramp(F("SUBTRACT", h, q.outputs[0]), 0.0, 0.05), ramp(F("SUBTRACT", q.outputs[0], t), 0.0, 0.35)), F("POWER", ramp(F("ABSOLUTE", F("SUBTRACT", q.outputs[1], 0.5)), 0.5, 0.0), 1.6))
    e = node("ShaderNodeEmission", (("Color", kit.hexc(col)), ("Strength", k)))  # (it covers what is behind it: added to a red sky, gold is salmon)
    L.new(node("ShaderNodeMixShader", ((0, a), (1, node("ShaderNodeBsdfTransparent").outputs[0]), (2, e.outputs[0]))).outputs[0], node("ShaderNodeOutputMaterial").inputs[0])
    return m, h, t


def light_sheet(name, col, k):
    """A standing sheet of light, brightest low down, gone at its top and its ends."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    kit.tryset(m, "surface_render_method", "BLENDED")
    N_, L, node, F, ramp, mix = dress._n(m)
    N_.clear()
    q = node("ShaderNodeSeparateXYZ", ((0, node("ShaderNodeUVMap").outputs[0]),))
    nz = node("ShaderNodeTexNoise", (("Vector", node("ShaderNodeCombineXYZ", (("X", F("MULTIPLY", q.outputs[0], 26.0)), ("Y", F("MULTIPLY", q.outputs[1], 1.4)))).outputs[0]), ("Scale", 1.0), ("Detail", 3.0))).outputs["Fac"]
    a = F("MULTIPLY", F("MULTIPLY", F("POWER", F("SUBTRACT", 1.0, q.outputs[1]), 1.5), ramp(nz, 0.34, 0.66, 0.10, 1.0)), F("MULTIPLY", ramp(F("ABSOLUTE", F("SUBTRACT", q.outputs[0], 0.5)), 0.5, 0.05), ramp(q.outputs[1], 0.0, 0.10, 0.25, 1.0)))
    # (seen from the front a sheet is as strong as seen along it: never a hard edge where it folds)
    face = node("ShaderNodeLayerWeight").outputs["Facing"]
    a = F("MULTIPLY", a, F("SUBTRACT", 1.15, face))
    e = node("ShaderNodeEmission", (("Color", kit.hexc(col)), ("Strength", F("MULTIPLY", a, k))))
    L.new(node("ShaderNodeAddShader", ((0, e.outputs[0]), (1, node("ShaderNodeBsdfTransparent").outputs[0]))).outputs[0], node("ShaderNodeOutputMaterial").inputs[0])
    return m


def field():
    sc = begin()
    rng = np.random.default_rng(31)
    P = S.plainm
    AIR = "#6A3A5C"
    M = dict(
        slab=dress.worn("f-slab", "#B8A49C", "#EAD6C4", 0.85, scuff=0.6, scale=2.2, dirt="#3A2830"), brick=dress.brick("f-brick", "#8E5A4C", "#5E3A3A", "#7E6660", soot="#1E141C", grime=0.7),
        bar=kit.ph("f-bar", "rusty_metal_04", "#8A5A44", 0.5, 1.2, 0.5, 0.7), pane=P("f-pane", "#1C1420", 0.2, noise=0.1), ember=mats.glow("f-ember", "#FF6A2A", 7.0),
        steel=dress.worn("f-steel", "#6E6870", "#A8A0A4", 0.45, metal=0.6, scuff=0.5, dirt="#2A2028"),
    )
    # broken ground: flat where they stand, torn up round them, cracks that glow a little
    def h(x, y):
        k = SL.smooth((math.hypot(x * 0.62, (y + 0.2) * 1.25) - 2.6) / 5.0)
        n = noise.noise(Vector((x * 0.32, y * 0.32, 1))) + 0.5 * noise.noise(Vector((x * 0.9, y * 0.9, 4))) + 0.22 * noise.noise(Vector((x * 2.6, y * 2.6, 7)))
        return k * (0.75 * n + 0.22 + 0.055 * max(0, y - 4)) + 0.02 * noise.noise(Vector((x * 3, y * 3, 2)))
    bm = bmesh.new()
    xs, ys = np.linspace(-34, 34, 210), np.concatenate([np.linspace(-9, 12, 110), np.linspace(12.4, 70, 60)])
    V = [[bm.verts.new((x, y, h(x, y))) for x in xs] for y in ys]
    for a, c in zip(V, V[1:]):
        for i in range(len(xs) - 1):
            bm.faces.new((a[i], a[i + 1], c[i + 1], c[i]))
    W.obj("ground", bm, dress.fade(kit.ph("f-ground", "dirt_floor", "#A88878", 1.0, 1.5, 0.9, 1.4), AIR, 85, 0.75), smooth=True)
    g = S.Groups()
    # slabs of a road and of floors, thrown up on end, with their bars sticking out; a street of broken fronts behind
    for x, y, w, d, t, rx, ry, rz in ((-3.5, 3.6, 2.2, 0.34, 3.0, -0.30, 0.46, 0.3), (3.0, 4.6, 2.4, 0.38, 2.2, 0.24, -0.42, -0.3), (5.6, 3.0, 2.2, 0.32, 3.8, -0.2, -0.5, 0.2), (-6.4, 5.0, 3.4, 0.4, 4.6, 0.2, 0.3, -0.2), (0.9, 10.5, 3.4, 0.45, 2.2, -0.55, 0.25, 0.1), (8.2, 6.6, 3.2, 0.4, 5.2, 0.12, -0.28, 0.4), (-2.6, -0.2, 1.4, 0.24, 0.5, 1.2, 0.2, 0.5), (5.4, -0.7, 1.6, 0.22, 0.6, 1.25, -0.15, -0.4)):
        Q = Matrix.Translation((x, y, h(x, y) + t * 0.32)) @ Matrix.Rotation(rz, 4, "Z") @ Matrix.Rotation(rx, 4, "X") @ Matrix.Rotation(ry, 4, "Y")
        bx(g["slab"], (0, 0, 0), (w, d, t), M=Q)
        for k in range(int(w * 2.2)):
            u = (k + 0.5) / int(w * 2.2) * w - w / 2
            tube(g["bar"], (u, rng.uniform(-0.08, 0.08), t / 2 - 0.1), (u + rng.uniform(-0.25, 0.25), rng.uniform(-0.3, 0.2), t / 2 + rng.uniform(0.25, 0.75)), 0.022, 6, M=Q)
        for k in range(5):  # what fell off them
            s = rng.uniform(0.14, 0.42)
            px_, py_ = x + rng.uniform(-1.3, 1.3), y - rng.uniform(0.3, 1.3)
            if abs(px_) < 1.5 and py_ < 1.4:
                continue
            bx(g["slab"], (px_, py_, h(px_, py_) + s * 0.25), (s, s * rng.uniform(0.6, 1.2), s * 0.6), tuple(rng.uniform(-0.6, 0.6, 3)))
    for x, y, w, hh, n in ((-15, 22, 11, 13, 4), (3.5, 27, 12, 9, 4), (17, 21, 10, 16, 3), (-30, 30, 13, 20, 5), (31, 32, 12, 12, 4)):
        for i in range(n):  # (a front with its top bitten off: each bay ends at its own height, its windows empty)
            top = hh * rng.uniform(0.35, 1.0)
            u, bw = x - w / 2 + (i + 0.5) * w / n, w / n
            z0 = h(u, y) - 1.5
            for f in range(max(1, int(top / 3.2))):
                z = z0 + 3.2 * f
                bx(g["brick"], (u, y, z + 0.55), (bw, 0.9, 1.1))
                bx(g["brick"], (u, y, z + 2.95), (bw, 0.9, 0.5))
                for s in (-1, 1):
                    bx(g["brick"], (u + s * bw * 0.39, y, z + 1.6), (bw * 0.22, 0.9, 3.2))
                bx(g["slab"], (u, y - 0.5, z + 1.12), (bw * 0.62, 0.2, 0.14))
                bx(g["pane"], (u, y + 0.9, z + 1.8), (bw * 0.6, 0.1, 1.9))
            for k in range(3):
                bx(g["brick"], (u + rng.uniform(-0.4, 0.4) * bw, y, z0 + 3.2 * max(1, int(top / 3.2)) + 0.3), (rng.uniform(0.5, 1.3), 0.9, rng.uniform(0.6, 1.8)), (0, rng.uniform(-0.3, 0.3), 0))
    # a lamp post bent over, a car on its roof, a street sign's post: this was a street
    for a, c in (((-4.6, 1.9, -0.2), (-4.5, 2.0, 2.2)), ((-4.5, 2.0, 2.2), (-4.0, 1.9, 3.0)), ((-4.0, 1.9, 3.0), (-3.2, 1.7, 3.1))):
        tube(g["steel"], a, c, 0.06)
    ball(g["ember"], (-3.1, 1.68, 3.02), 0.11)
    for i in range(46):  # embers on the ground, far from their feet
        x, y = rng.uniform(-9, 9), rng.uniform(1.8, 9)
        ball(g["ember"], (x, y, h(x, y) + 0.03), rng.uniform(0.012, 0.035), sub=1)
    for k in ("brick", "pane", "slab"):
        dress.fade(M[k], AIR, 75, 0.78)
    g.flush("ruin", M, bevel=dict(slab=0.03, brick=0.0, bar=0.0, pane=0.0, ember=0.0, steel=0.0), no_shadow=("ember",))
    dress.copies("boulder_01", [(-1.9, 2.7, h(-1.9, 2.7) - 0.05, 0.85, 0.4), (6.7, 1.5, h(6.7, 1.5) - 0.1, 1.2, 2.0), (-5.0, -0.4, h(-5, -0.4), 0.6, 1.1), (3.9, 7.6, h(3.9, 7.6), 1.5, 3.0), (-8.6, 7.5, h(-8.6, 7.5), 1.9, 4.2)])
    dress.copies("rock_07", [(1.75, 2.35, h(1.75, 2.35), 1.6, 0.8), (-2.7, 1.5, h(-2.7, 1.5), 1.2, 2.6), (4.7, 1.2, h(4.7, 1.2), 1.7, 5.0), (0.4, 3.9, h(0.4, 3.9), 2.2, 1.9), (2.5, -1.7, 0.0, 0.8, 0.3)])
    iset.sheets("smoke", [(-22, 44, -2, 11, 30), (24, 52, -2, 13, 34), (-52, 62, -3, 18, 34), (-4, 66, -4, 80, 10), (36, 64, -4, 70, 9), (-46, 64, -4, 70, 9)], "#D88070", "#4A2A48")

    # the gold sheet that puts everybody right: over Cap, Thor and Daredevil in turn, its light on the ground with it
    gold = [light_sheet(f"f-gold{i}", "#FFA21E", k) for i, k in enumerate((3.0, 1.6, 0.8))]
    e = bpy.data.objects.new("wave", None)
    sc.collection.objects.link(e)
    for i, m in enumerate(gold):
        bm = bmesh.new()
        uv = bm.loops.layers.uv.new("UVMap")
        n = 160
        P_ = [(-0.30 * i + 0.16 * math.sin(j * 0.11 + i) + 0.05 * math.sin(j * 0.31), -2.4 + 15 * j / n) for j in range(n + 1)]
        lo, hi = ([bm.verts.new((x + (0.5 if z else 0.0), y, z)) for x, y in P_] for z in (0.0, 4.6 - i))
        for j in range(n):
            f = bm.faces.new((lo[j], lo[j + 1], hi[j + 1], hi[j]))
            for lp, q in zip(f.loops, ((j / n, 0), ((j + 1) / n, 0), ((j + 1) / n, 1), (j / n, 1))):
                lp[uv].uv = q
        o = W.obj(f"b-wave{i}", bm, m)
        o.parent, o.visible_shadow = e, False
    glow = W.light("POINT", (-0.5, -0.8, 1.2), (0, 0, 0), "#FFC24A", 0.0, 0.8, "wave-lamp", False)
    glow.parent = e
    way = [(b.wave - 6, -9.0), (b.soft, SL.ROW["cap"][0]), (b.soft + 9, SL.ROW["dd"][0] + 0.6), (b.soft + 18, 9.0)]
    keys(e, "location", way, index=0)
    keys(glow.data, "energy", [(b.wave - 6, 0.0), (b.wave, 260.0), (b.soft + 12, 260.0), (b.soft + 18, 0.0)])
    e.scale = (0, 0, 0)
    for f, s in ((b.wave - 7, 0.0), (b.wave - 6, 1.0), (b.soft + 17, 1.0), (b.soft + 18, 0.0)):
        e.scale = (s,) * 3
        e.keyframe_insert("scale", frame=f)
    # ... and round one finger. He is not looking.
    m, head, tail = running("f-part", "#FFB21E", 1.9)  # (4.2 was cream, not gold)
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    fx, fz = SL.FINGER
    for i in range(17):
        s = (i - 8) / 8 + 0.03
        R = 0.86 if s > 0 else 1.25
        pts = []
        for j in range(140):
            x = fx - 3.6 + 7.6 * j / 139
            open_ = SL.smooth((x - fx + 0.14) / 0.95) * (1 - 0.75 * SL.smooth((x - fx - 1.5) / 1.6))
            z = fz + math.copysign(math.sqrt((abs(s) * 0.95) ** 2 + (R * open_) ** 2), s) + 0.03 * math.sin(x * 3 + i)
            pts.append((x, -0.22 + 0.05 * (i % 3), max(0.05, z)))
        ribbon(uv, bm, pts, 0.022 + 0.022 * (i % 3))
    W.obj("b-part", bm, m).visible_shadow = False
    at_ = 3.6 / 7.6
    key_(head, [(b.split - 8, 0.0), (b.split, at_), (b.split + 7, 1.1), (b.last, 1.1)])
    key_(tail, [(b.split - 14, -0.5), (b.split + 6, -0.5), (b.split + 24, 0.9), (b.last, 0.9)])
    spark = S.lamp_light((fx - 0.1, -0.75, fz), "#FFC24A", 0.0, "finger", 0.1, False)
    keys(spark.data, "energy", [(b.split - 8, 0.0), (b.split, 90.0), (b.split + 9, 60.0), (b.split + 16, 26.0), (b.last, 26.0)])
    # ... what is left of it is one light over his fingertip. He takes it with him to the roof
    bm = bmesh.new()
    ball(bm, (0, 0, 0), 1.0, sub=3)
    bead = W.obj("f-bead", bm, mats.glow("f-bead", "#FFC86A", 14.0), smooth=True)
    bead.visible_shadow = False
    bead.location = (SL.OPTOUT[0] + SL.TIP[0], SL.OPTOUT[1], SL.TIP[1])
    for f, s in ((0, 0.0001), (b.split + 5, 0.0001), (b.split + 12, 0.055), (b.last, 0.055)):
        bead.scale = (s,) * 3
        bead.keyframe_insert("scale", frame=f)

    sun = Vector((0.42, 0.80, 0.24)).normalized()
    o = W.light("SUN", (0, 0, 0), -sun, "#FF7A4A", 5.0, math.radians(1.5), "back")
    o.data.specular_factor = 0.3
    keys(o.data, "energy", [(b.turn, 7.0), (b.soft, 7.0), (b.soft + 14, 10.0), (b.last, 10.0)])
    W.light("AREA", (-4.6, -4.4, 3.4), (0, 0, 1.3), "#FFC8A0", 330, 3.4, "key", False)
    W.light("AREA", (5.4, -4.4, 2.6), (0.6, 0, 1.2), "#7A7CFF", 260, 4.2, "fill", False)
    dress.photo_sky(HDR, "#FF9050", "#8A4470", "#241C4C", "#F08A5E", "#43285A", turn=250, k=0.95, light=1.1, sun=sun, glow="#FFC070", glow_k=0.35, lift=2.2)
    bg = next(n for n in sc.world.node_tree.nodes if n.type == "BACKGROUND")
    key_(bg.inputs["Strength"], [(b.turn, 0.78), (b.soft, 0.78), (b.soft + 14, 1.05), (b.last, 1.05)])
    kit.haze((0, 24, 1.0), (90, 34, 4), "#C86A6A", 0.0035, 0.4)
    return dict(cam=((-0.5, -4.2, 0.9), (0.0, 0.6, 1.45), 20), stand=(0, 0, 0), focus=(0, 0, 1.3), rim=dict(light="back", k=0.75, width=0.006), own="#4A2438",
                keys=(("#FFBE94", 24, -1), ("#8A6CFF", 15, 1.3, 0.4)), mote="#FF9A5A")


# ------------------------------------------------------------------ Pepper's workshop
def helmet(g, p, s, shell, plate, M=None):
    """An old helmet of his: a round shell, a face plate, two slits, a jaw."""
    Q = (M or Matrix()) @ Matrix.Translation(p) @ Matrix.Diagonal((s, s, s, 1))
    ball(g[shell], (0, 0, 0.02), 0.15, sub=4, sq=(0.86, 1.0, 1.16), M=Q)
    ball(g[plate], (0, -0.035, -0.005), 0.135, sub=4, sq=(0.74, 1.0, 1.02), M=Q)
    bx(g[plate], (0, -0.10, -0.115), (0.13, 0.09, 0.08), M=Q)
    for sx in (-1, 1):
        bx(g["eye"], (sx * 0.045, -0.166, 0.012), (0.052, 0.014, 0.014), (0, sx * 0.16, 0), M=Q)
        cy(g[shell], (sx * 0.128, 0, -0.01), 0.045, 0.03, 16, rot=(0, math.pi / 2, 0), M=Q)


def armour(g, x, y, shell, plate, deg=0.0):
    """One of his old suits on its stand: plates over a dark frame, empty."""
    Q = at(x, y, deg, 0.14)
    cy(g["steel"], (0, 0, -0.07), 0.42, 0.14, 28, M=Q)
    cy(g["amber"], (0, 0, 0.005), 0.36, 0.012, 28, M=Q)
    for s in (-1, 1):
        cy(g[shell], (s * 0.12, 0, 0.22), 0.075, 0.40, 14, 0.095, M=Q)
        ball(g[plate], (s * 0.125, -0.02, 0.45), 0.082, sub=3, M=Q)
        cy(g[shell], (s * 0.13, 0, 0.66), 0.085, 0.40, 14, 0.115, M=Q)
        bx(g[shell], (s * 0.125, -0.06, 0.035), (0.13, 0.27, 0.09), M=Q)
        ball(g[plate], (s * 0.285, 0, 1.38), 0.125, sub=3, sq=(1.0, 1.0, 0.9), M=Q)
        cy(g["frame"], (s * 0.325, 0, 1.18), 0.048, 0.30, 12, M=Q)
        cy(g[shell], (s * 0.34, -0.01, 0.92), 0.062, 0.30, 14, 0.078, M=Q)
        ball(g[plate], (s * 0.34, -0.02, 0.74), 0.062, sub=3, M=Q)
    cy(g["frame"], (0, 0, 0.92), 0.135, 0.20, 18, 0.15, M=Q)
    iset.loft(g[shell], [[(w * math.cos(a), d * math.sin(a), z) for a in np.linspace(0, 2 * math.pi, 20, endpoint=False)] for z, w, d in ((0.98, 0.15, 0.12), (1.10, 0.19, 0.145), (1.28, 0.25, 0.17), (1.42, 0.24, 0.15), (1.48, 0.12, 0.10))], Q)
    cy(g["frame"], (0, -0.165, 1.29), 0.062, 0.03, 20, rot=(math.pi / 2, 0, 0), M=Q)
    cy(g["frame"], (0, 0, 1.53), 0.07, 0.10, 14, M=Q)
    helmet(g, (0, 0, 1.69), 0.92, shell, plate, Q)


def works():
    begin()
    rng = np.random.default_rng(6)
    P = S.plainm
    M = dict(
        wall=dress.worn("w-wall", "#3C6A58", "#7E9E82", 0.6, coat=0.1, scuff=0.45, scale=3, dirt="#16241E"), wall2=dress.worn("w-wall2", "#2C5044", "#6E8E76", 0.55, scuff=0.5, scale=4, dirt="#101C18"),
        steel=dress.worn("w-steel", "#7E8A84", "#C2CCC0", 0.38, metal=0.75, scuff=0.6, dirt="#26302C"), frame=P("w-frame", "#20282A", 0.45, 0.6, noise=0.25),
        beam=dress.worn("w-beam", "#C8862E", "#F0C070", 0.5, coat=0.2, scuff=0.7, dirt="#3E2A16"), wood=kit.ph("w-wood", "weathered_planks", "#A0683E", 0.7, 1.2, 0.8, 0.8),
        red=dress.worn("w-red", "#B0302A", "#E07A5A", 0.3, metal=0.35, coat=0.6, scuff=0.6), gold=dress.worn("w-gold", "#DCA440", "#FFE09A", 0.3, metal=0.55, coat=0.4, scuff=0.4),
        gun=dress.worn("w-gun", "#59646A", "#A8B4B4", 0.35, metal=0.7, scuff=0.6), bronze=dress.worn("w-bronze", "#8A5A34", "#D8A06A", 0.35, metal=0.6, scuff=0.6),
        rubber=P("w-rubber", "#1E2426", 0.6, noise=0.2), copper=P("w-copper", "#C8743E", 0.3, 1.0, noise=0.2),
        eye=P("w-eye", "#0E1414", 0.2), amber=mats.glow("w-amber", "#FFB04A", 3.0), bulb=mats.glow("w-bulb", "#FFD890", 14.0), green=mats.glow("w-green", "#7EF0A0", 2.4), dial=mats.glow("w-dial", "#FFD79A", 1.6), dark=P("w-dark", "#10201C", 0.15, noise=0.0, coat=0.5),
        red_on=mats.glow("w-redon", "#FF5A3A", 5.0), paper=P("w-paper", "#E8D8B0", 0.9, noise=0.1), ring=P("w-ring", "#3A2E20", 0.3), pane=P("w-pane", "#12302E", 0.08, noise=0.0, bump=0.0, coat=0.5),
    )
    bm = bmesh.new()
    bx(bm, (-0.5, -0.8, -0.1), (12, 9.4, 0.2))
    W.obj("floor", bm, dress.slabs("w-floor", "#5E6E66", "#2C3A36", 1.0, joint=0.016, wet=0.32, gloss=0.45, cracks=0.5))
    g = S.Groups()
    YB = 3.6
    # the back wall: green steel panels with ribs, a wood shelf of helmets, pipes, a drawing board of old plans, a big fan
    bx(g["wall2"], (-0.5, YB + 0.2, 2.4), (12, 0.3, 4.9))
    for i in range(8):
        x = -5.6 + 1.46 * i
        bx(g["wall"], (x, YB + 0.02, 0.72), (1.32, 0.10, 1.24))
        bx(g["wall"], (x, YB + 0.02, 3.2), (1.32, 0.10, 3.1))
        for sx in (-0.56, 0.56):
            for z in (0.2, 1.24, 1.76, 4.4):
                cy(g["steel"], (x + sx, YB - 0.045, z), 0.026, 0.03, 8, rot=(math.pi / 2, 0, 0))
        bx(g["steel"], (x + 0.73, YB - 0.02, 2.4), (0.10, 0.18, 4.8))
    bx(g["steel"], (-0.5, YB - 0.06, 1.5), (12, 0.12, 0.14))
    for s in (-1, 1):  # the side walls, their racks
        x = -0.5 + s * 6.0
        bx(g["wall2"], (x, -0.8, 2.4), (0.3, 9.4, 4.9))
        for y in np.arange(-4.6, 3.6, 1.4):
            bx(g["steel"], (x - s * 0.2, y, 2.4), (0.18, 0.10, 4.8))
    for z, k in ((4.15, 0.07), (4.36, 0.05), (4.52, 0.045)):
        tube(g["copper" if k > 0.06 else "steel"], (-6.4, YB - 0.24, z), (5.4, YB - 0.24, z), k, 12)
        for x in np.arange(-6, 5.4, 1.46):
            cy(g["steel"], (x, YB - 0.24, z), k * 1.4, 0.06, 12, rot=(0, math.pi / 2, 0))
    for x0, x1, z in ((-4.4, -1.35, 1.92), (-4.4, -1.35, 2.62)):  # shelves behind her
        bx(g["wood"], ((x0 + x1) / 2, YB - 0.28, z), (x1 - x0, 0.44, 0.06))
        for x in (x0 + 0.2, (x0 + x1) / 2, x1 - 0.2):
            bx(g["steel"], (x, YB - 0.2, z - 0.12), (0.05, 0.3, 0.2))
    heads = [("red", "gold"), ("gun", "steel"), ("gold", "gold"), ("red", "steel"), ("bronze", "gold"), ("gun", "gold")]
    for i, (a, c) in enumerate(heads):
        helmet(g, (-4.08 + 0.94 * (i % 3) + 0.2 * (i // 3), YB - 0.30, (2.14, 2.84)[i // 3]), 1.22, a, c, None)
    for x, z in ((-3.6, 2.02), (-2.65, 2.02), (-1.62, 2.72), (-2.6, 2.72)):  # and what lies between them
        if z < 2.4:
            bx(g["paper"], (x, YB - 0.3, z), (0.22, 0.30, 0.10), (0, 0, rng.uniform(-0.3, 0.3)))
        else:
            cy(g["copper"], (x, YB - 0.3, z + 0.02), 0.07, 0.18, 14)
    bx(g["wood"], (3.1, YB - 0.10, 2.5), (1.9, 0.06, 1.4))  # plans pinned to a board
    for i, (x, z, w, h_, a) in enumerate(((2.55, 2.7, 0.55, 0.75, 0.05), (3.2, 2.45, 0.6, 0.8, -0.04), (3.75, 2.75, 0.42, 0.55, 0.08), (3.72, 2.12, 0.4, 0.3, -0.1))):
        bx(g["paper"], (x, YB - 0.14, z), (w, 0.01, h_), (0, a, 0))
        cy(g["frame"], (x, YB - 0.15, z + 0.05), w * 0.24, 0.006, 20, rot=(math.pi / 2, 0, 0))
        bx(g["frame"], (x, YB - 0.15, z - h_ * 0.3), (w * 0.6, 0.006, 0.02), (0, a, 0))
    # old suits on their stands
    for x, y, a, c, d in ((-1.0, 2.75, "gun", "steel", 8), (2.25, 2.7, "bronze", "gold", -10), (3.55, 2.3, "red", "gold", -22), (-5.2, 1.9, "gold", "red", 30)):
        armour(g, x, y, a, c, d)
    # a crane beam overhead with its hook and chain, painted yellow
    bx(g["beam"], (-0.5, 1.6, 4.35), (12, 0.12, 0.05))
    bx(g["beam"], (-0.5, 1.6, 4.62), (12, 0.30, 0.05))
    bx(g["beam"], (-0.5, 1.6, 4.48), (12, 0.05, 0.26))
    bx(g["frame"], (-1.55, 1.6, 4.16), (0.5, 0.36, 0.26))
    for k in range(12):
        cy(g["steel"], (-1.55, 1.6, 4.0 - 0.09 * k), 0.032, 0.026, 10, rot=(math.pi / 2, 0, 0 if k % 2 else math.pi / 2))
    cy(g["beam"], (-1.55, 1.6, 2.84), 0.07, 0.16, 12)
    for a in np.linspace(-0.4, 3.6, 9):
        ball(g["steel"], (-1.55 + 0.10 * math.cos(a) * 1.0, 1.6, 2.62 - 0.10 * math.sin(a)), 0.036, sub=2)
    # the console she works at: its top meets the lever in her hands; a slanted board of dials, a screen on an arm
    cx, y0 = SL.PEP[0] + 0.72, 0.24
    Q = at(cx, y0 + 0.24)
    bx(g["wall"], (0, 0, 0.42), (0.62, 0.46, 0.84), M=Q)
    bx(g["steel"], (0, 0, 0.86), (0.70, 0.54, 0.06), M=Q)
    bx(g["steel"], (0, 0.02, 0.05), (0.70, 0.54, 0.10), M=Q)
    for z in (0.3, 0.55):
        bx(g["wall2"], (0, -0.235, z), (0.50, 0.02, 0.19), M=Q)
        bx(g["steel"], (0, -0.25, z + 0.05), (0.18, 0.02, 0.02), M=Q)
    bx(g["wall2"], (0.0, 0.17, 1.06), (0.66, 0.16, 0.36), (-0.35, 0, 0), M=Q)
    for i in range(4):
        cy(g["dial"], (-0.23 + 0.155 * i, 0.085, 1.10), 0.052, 0.02, 20, rot=(math.pi / 2 - 0.35, 0, 0), M=Q)
        bx(g["eye"], (-0.23 + 0.155 * i, 0.07, 1.115), (0.008, 0.006, 0.045), (-0.35, 0.5 * i - 0.6, 0), M=Q)
        ball(g["red_on" if i == 2 else "amber"], (-0.23 + 0.155 * i, 0.055, 0.985), 0.016, M=Q)
    tube(g["steel"], (0.30, 0.2, 0.9), (0.36, 0.34, 1.62), 0.024, M=Q)
    Q2 = Q @ Matrix.Translation((0.18, 0.40, 1.68)) @ Matrix.Rotation(-0.25, 4, "Z")
    bx(g["frame"], (0, 0.03, 0), (0.70, 0.05, 0.46), M=Q2)
    bx(g["dark"], (0, 0, 0), (0.64, 0.012, 0.40), M=Q2)
    for i in range(7):
        bx(g["green"], (-0.2 + 0.03 * (i % 3), -0.01, 0.14 - 0.046 * i), (0.17 + 0.05 * ((i * 5) % 4), 0.004, 0.014), M=Q2)
    cy(g["green"], (0.2, -0.01, 0.02), 0.085, 0.004, 26, rot=(math.pi / 2, 0, 0), M=Q2)
    cy(g["dark"], (0.2, -0.013, 0.02), 0.072, 0.006, 26, rot=(math.pi / 2, 0, 0), M=Q2)
    # a bench with somebody's work on it, a stool, crates
    bx(g["wood"], (3.9, 0.9, 0.86), (1.9, 0.8, 0.07))
    for sx in (-0.85, 0.85):
        for sy in (-0.3, 0.3):
            bx(g["steel"], (3.9 + sx, 0.9 + sy, 0.42), (0.07, 0.07, 0.84))
    bx(g["steel"], (3.9, 0.9, 0.25), (1.7, 0.6, 0.04))
    helmet(g, (3.5, 0.85, 1.08), 1.2, "gun", "gold", at(0, 0))
    cy(g["gun"], (4.2, 0.8, 1.0), 0.07, 0.42, 16, 0.10, rot=(0, math.pi / 2, 0.4))
    for i in range(7):
        bx(g["steel"], (3.95 + 0.08 * i, 0.62, 0.905), (0.022, 0.2, 0.014), (0, 0, 0.1 * i))
    # the ring he hangs in: a round stand, two posts, a hoop behind him with lamps that come on one after the other, fat cables up and away
    nx, ny, nz_ = SL.NICE
    cy(g["steel"], (nx, ny + 0.04, 0.035), 0.56, 0.07, 40)
    cy(g["frame"], (nx, ny + 0.04, 0.085), 0.50, 0.05, 40)
    cy(g["steel"], (nx, ny + 0.04, 0.108), 0.44, 0.014, 40)
    hy, hz, hr = ny + 0.62, 1.32, 1.12
    ring = [(nx + hr * math.sin(a), hy, hz + hr * math.cos(a)) for a in np.linspace(0, 2 * math.pi, 97)]
    for p, q in zip(ring, ring[1:]):
        if p[2] > 0.12 and q[2] > 0.12:
            tube(g["steel"], p, q, 0.085, 10)
    for s in (-1, 1):
        bx(g["steel"], (nx + s * 1.02, hy + 0.1, 0.5), (0.22, 0.30, 1.0))
        bx(g["beam"], (nx + s * 1.02, hy + 0.1, 1.02), (0.28, 0.36, 0.08))
        tube(g["steel"], (nx + s * 1.02, hy + 0.1, 1.0), (nx + s * 0.98, hy + 0.08, 1.9), 0.05)
    for i, (x1, z1) in enumerate(((-1.9, 4.4), (-0.3, 4.5), (1.7, 4.5), (3.0, 4.4))):
        a = (-0.9, -0.3, 0.35, 0.95)[i]
        p0 = Vector((nx + hr * math.sin(a), hy + 0.06, hz + hr * math.cos(a)))
        p3 = Vector((nx + x1, YB - 0.5, z1))
        pts = [p0.lerp(p3, t) + Vector((0, 0.25 * math.sin(math.pi * t), -0.55 * math.sin(math.pi * t) * (1 - 0.4 * t))) for t in np.linspace(0, 1, 34)]
        for p, q in zip(pts, pts[1:]):
            tube(g["rubber"], p, q + (q - p) * 0.35, 0.052, 12)
        cy(g["beam"], tuple(p0), 0.09, 0.14, 14)
    pts = [Vector((cx + 0.2, 0.62, 0.05)).lerp(Vector((nx - 1.0, hy, 0.05)), t) + Vector((0, 0.35 * math.sin(6 * t), 0)) for t in np.linspace(0, 1, 18)]
    for p, q in zip(pts, pts[1:]):
        tube(g["rubber"], p, q, 0.04, 8)
    # lamps that hang: iron shades, a warm bulb
    for x, y, z in ((-2.6, 1.5, 3.05), (1.9, 1.9, 3.2), (4.4, 0.4, 3.0)):
        tube(g["frame"], (x, y, z + 0.2), (x, y, 4.8), 0.018)
        cy(g["wall"], (x, y, z + 0.10), 0.30, 0.24, 24, 0.07)
        ball(g["bulb"], (x, y, z - 0.02), 0.085)
    g.flush("works", M, bevel=dict(steel=0.006, red=0.0, gold=0.0, gun=0.0, bronze=0.0, eye=0.0, amber=0.0, bulb=0.0, green=0.0, dial=0.0, paper=0.0, rubber=0.0, copper=0.0, frame=0.004, beam=0.008, dark=0.0, red_on=0.0, wood=0.01, wall=0.012, wall2=0.0), no_shadow=("bulb", "amber", "green", "dial"))
    for o in bpy.data.objects:
        if o.name.startswith("works-") and o.name.split("-")[1].split(".")[0] in ("rubber", "red", "gold", "gun", "bronze", "copper"):
            o.data.shade_auto_smooth(angle=0.7) if hasattr(o.data, "shade_auto_smooth") else o.data.shade_smooth()
    # the hoop's lamps: each its own, on in turn from the lever to his eyes, out all at once when the stick is in
    out_ = [(b.dead, 7.0), (b.dead + 2, 0.4), (b.dead + 4, 5.0), (b.dead + 6, 0.0), (b.last, 0.0)]
    last_ = [(b.dead, 7.0), (b.dead + 2, 1.5), (b.dead + 4, 8.0), (b.dead + 6, 2.5), (b.dead + 8, 9.0), (b.last, 9.0)]  # (the one at the top burns on: the camera goes to it, and it is the street lamp)
    nl = 22
    for i in range(nl):
        side = (i + 1) // 2 * (1 if i % 2 else -1)
        a = side * 2 * math.pi / nl * 0.88
        m = bpy.data.materials.new(f"w-hoop{i}")
        m.use_nodes = True
        p = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        p.inputs["Base Color"].default_value, p.inputs["Emission Color"].default_value = kit.hexc("#5A3E22"), kit.hexc("#FFB85A")
        t = b.lever + 7 + int((b.eyes - b.lever - 9) * i / nl)
        key_(p.inputs["Emission Strength"], [(b.lever - 20, 0.05), (t, 0.05), (t + 2, 11.0), (t + 5, 7.0), *(out_ if i else last_)])
        bm = bmesh.new()
        r_ = Matrix.Translation((nx, hy - 0.09, hz)) @ Matrix.Rotation(a, 4, "Y")
        cy(bm, (0, 0, hr), 0.055, 0.05, 18, rot=(math.pi / 2, 0, 0), M=r_)
        W.obj(f"hoop{i}", bm, m, bevel=0.0).visible_shadow = False
    # the light: a cool one from behind for the edges, warm lamps, and the hoop's own
    W.light("AREA", (-1.6, 3.2, 4.2), (0.2, 0, 1.0), "#8CF0D0", 330, 1.6, "back", False)
    W.light("AREA", (-4.4, -4.0, 3.4), (-0.6, 0, 1.2), "#FFC890", 130, 3.2, "key", False)
    W.light("AREA", (4.6, -4.2, 2.8), (0, 0, 1.2), "#4AA890", 130, 4.0, "fill", False)
    for i, p in enumerate(((-2.6, 1.5, 2.85), (1.9, 1.9, 3.0), (4.4, 0.4, 2.8))):
        o = S.lamp_light(p, "#FFC070", 190, f"hang{i}", 0.12, i == 0)
        keys(o.data, "energy", [(b.lever - 20, 190.0), (b.lever + 4, 190.0), (b.lever + 6, 40.0), (b.lever + 8, 260.0), (b.lever + 10, 70.0), (b.lever + 14, 190.0), (b.dead, 190.0), (b.dead + 2, 60.0), (b.dead + 4, 170.0), (b.dead + 8, 95.0), (b.last, 95.0)])
    o = W.light("AREA", (nx, hy - 0.25, hz + 0.3), (nx, -3, 1.2), "#FFB85A", 0.0, 1.8, "hoop-light", False)
    keys(o.data, "energy", [(b.lever + 6, 0.0), (b.eyes, 90.0), (b.dead, 90.0), (b.dead + 2, 5.0), (b.dead + 4, 70.0), (b.dead + 6, 0.0), (b.last, 0.0)])
    kit.sky("#12201C", "#0E1816", "#080E0E", 0.5)
    kit.haze((-0.5, 0.6, 2.4), (11.5, 6.0, 4.8), "#9AC0A0", 0.018, 0.4)
    return dict(cam=((0.3, -4.0, 1.1), (0.2, 0.6, 1.5), 20), stand=(0, 0, 0), focus=(0, 0.3, 1.3), rim=dict(light="back", k=0.75, width=0.006), own="#1E3A34",
                keys=(("#FFD0A0", 24, -1), ("#5CC8B0", 12, 1.3, 0.4)), mote="#FFDCA0")


S.SETS.update(noon=lambda: street("noon"), gold=lambda: street("gold"), night=lambda: street("night"), hotel=hotel, field=field, works=works)
