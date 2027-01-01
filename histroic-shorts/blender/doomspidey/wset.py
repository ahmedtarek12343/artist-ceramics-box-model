# The places of preview v4 of "Which Spider-Man Could Beat Doctor Doom?" (the owner on v3, January 1, 2027: "just in the middle of the street with some cars", "characters fall somewhere"):
# a hotel's roof at dusk under a sign of bulbs as high as a house (`top`), the face of a glass tower somebody falls past (`drop`), and a steel skeleton in the morning sun (`site`).
# What v3 had (its lair, its roofs, space, its webs and lights) is vset.py's and stays as it is.
import math
import random
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

import dress
import dset
import kit
import mats
import sets as S
import vdress
import vset
import world as W
from sets import Groups, at, ball, bx, cy, facade, interior, plainm, tube, vent
from vset import DOOM, _light, _pose, _put, _tubes

SKYPIC = W.DISK + "/dl_hdri/kloofendal_48d_partly_cloudy_puresky_4k.hdr"

# ------------------------------------------------------------------ the sign: five letters of bulbs, one over the other
from wsign import LZ, SIGN, WORD  # noqa: E402


def arc(cx, cy_, rx, ry, a0, a1, n=12):
    return [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy_ + ry * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


STROKES = dict(  # each letter as lines, in a box 0.8 wide and 1 high round its middle
    R=[[(-0.30, -0.5), (-0.30, 0.42)], [(-0.30, 0.42)] + arc(0.06, 0.19, 0.25, 0.23, 90, -90) + [(-0.30, -0.04)], [(0.02, -0.04), (0.33, -0.5)]],
    O=[arc(0.0, -0.04, 0.33, 0.46, 90, 450, 30)],
    M=[[(-0.36, -0.5), (-0.36, 0.42), (0.0, -0.14), (0.36, 0.42), (0.36, -0.5)]],
    S=[arc(0.0, 0.19, 0.30, 0.23, 28, 270, 16) + arc(0.0, -0.27, 0.30, 0.23, 90, -152, 16)[1:]],
    D=[[(-0.30, -0.5), (-0.30, 0.42)] + arc(-0.04, -0.04, 0.36, 0.46, 90, -90, 20) + [(-0.30, -0.5)]],
)


def ribbon(bm, pts, w, d, y=0.0):
    """A flat bar along a line in the x-z plane: w wide, d deep, its corners mitred."""
    P = [Vector((p[0], 0, p[1])) for p in pts]
    ring = []
    for i, p in enumerate(P):
        a = (p - P[i - 1]).normalized() if i else None
        b_ = (P[i + 1] - p).normalized() if i + 1 < len(P) else None
        if (P[0] - P[-1]).length < 1e-4 and (a is None or b_ is None):  # (a closed line)
            a, b_ = (P[-1] - P[-2]).normalized(), (P[1] - P[0]).normalized()
        t = ((a or b_) + (b_ or a)).normalized()
        n = Vector((-t.z, 0, t.x))
        k = 1 / max(0.45, n.dot(Vector((-(a or b_).z, 0, (a or b_).x))))
        ring.append([bm.verts.new(p + n * (s_ * w / 2 * k) + Vector((0, y + q * d / 2, 0))) for s_, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    for r, q in zip(ring, ring[1:]):
        for k in range(4):
            bm.faces.new((r[k], r[(k + 1) % 4], q[(k + 1) % 4], q[k]))
    if (P[0] - P[-1]).length > 1e-4:
        bm.faces.new(ring[0][::-1])
        bm.faces.new(ring[-1])


def along(pts, step):
    """Places every `step` along a line."""
    P = [Vector(p) for p in pts]
    L = sum((q - p).length for p, q in zip(P, P[1:]))
    n = max(1, round(L / step))
    out, want, gone = [], 0.0, 0.0
    for p, q in zip(P, P[1:]):
        l = (q - p).length
        while want <= gone + l + 1e-6 and len(out) <= n:
            out.append(p + (q - p) * ((want - gone) / max(l, 1e-9)))
            want += L / n
        gone += l
    return out


def letter(ch, name, col="#FFC062"):
    """One letter of the sign, its middle at 0 and its face toward us: a red tin tray with a cream face and a row of bulbs. Returns (the empty that carries it, the strength of its bulbs)."""
    e = bpy.data.objects.new("sign-" + name, None)
    bpy.context.scene.collection.objects.link(e)
    e["moves"] = True
    lit = mats.glow(f"sign-bulb-{name}", col, 15.0)
    tray, face, bulbs, cups = (bmesh.new() for _ in range(4))
    for st in STROKES[ch]:
        ribbon(tray, st, 0.235, 0.15)
        ribbon(face, st, 0.175, 0.02, -0.072)
        for q in along(st, 0.118):
            bmesh.ops.create_icosphere(bulbs, subdivisions=2, radius=0.031, matrix=Matrix.Translation((q[0], -0.118, q[1])))
            bmesh.ops.create_cone(cups, cap_ends=True, segments=10, radius1=0.030, radius2=0.024, depth=0.03, matrix=Matrix.Translation((q[0], -0.09, q[1])) @ Matrix.Rotation(math.pi / 2, 4, "X"))
    for n, bm, m, bev in (("tray", tray, M_["tray"], 0.012), ("face", face, M_["face"], 0.004), ("bulbs", bulbs, lit, 0.0), ("cups", cups, M_["brass"], 0.0)):
        o = W.obj(f"sign-{name}-{n}", bm, m, smooth=n == "bulbs", bevel=bev)
        o.parent, o["moves"] = e, False
        o.visible_shadow = n in ("tray",)
    p = next(n for n in lit.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    return e, p.inputs["Emission Strength"]


M_ = {}


def sign_set():
    """The sign on its scaffold of iron."""
    M_.update(tray=dress.worn("sign-tray", "#B3262A", "#E8B8A0", 0.35, 0.2, coat=0.5, scuff=0.8, dirt="#2A0E12"), face=dress.worn("sign-face", "#F0DDB8", "#8A4A34", 0.5, scuff=0.6, scale=9, dirt="#6A4A38"), brass=plainm("sign-brass", "#B88A3C", 0.35, 0.9, noise=0.2),
              iron=dress.worn("sign-iron", "#4A4250", "#8A6A58", 0.55, 0.4, scuff=0.9, dirt="#3A1E18"))
    x, y, top_ = SIGN["x"], SIGN["y"], LZ[0] + 0.62
    bm = bmesh.new()
    for sx in (-0.36, 0.36):  # two rails the letters are bolted to, four posts behind them, struts
        bx(bm, (x + sx, y + 0.17, top_ / 2), (0.07, 0.09, top_))
        for dy in (0.55, 1.45):
            bx(bm, (x + 1.55 * sx, y + dy, top_ / 2), (0.085, 0.085, top_))
            bx(bm, (x + 1.55 * sx, y + dy, 0.05), (0.30, 0.30, 0.10))
    n = 6
    for k in range(n + 1):
        z = 0.35 + (top_ - 0.45) * k / n
        for dy in (0.55, 1.45):
            tube(bm, (x - 0.56, y + dy, z), (x + 0.56, y + dy, z), 0.024)
        for sx in (-0.56, 0.56):
            tube(bm, (x + sx, y + 0.17, z), (x + sx, y + 1.45, z), 0.024)
            if k < n:
                z1 = 0.35 + (top_ - 0.45) * (k + 1) / n
                tube(bm, (x + sx, y + (0.55, 1.45)[k % 2], z), (x + sx, y + (1.45, 0.55)[k % 2], z1), 0.018)
        if k < n:
            tube(bm, (x - 0.56, y + 0.55, z), (x + 0.56, y + 0.55, 0.35 + (top_ - 0.45) * (k + 1) / n), 0.018)
            tube(bm, (x + 0.56, y + 0.55, z), (x - 0.56, y + 0.55, 0.35 + (top_ - 0.45) * (k + 1) / n), 0.018)
    W.obj("sign-scaffold", bm, M_["iron"], bevel=0.005)
    bm = bmesh.new()  # its cables, hanging from letter to letter and away over the roof to a box
    for k in range(5):
        z = LZ[k]
        for t in range(8):
            u, v = t / 8, (t + 1) / 8
            sag = lambda q: z - 0.1 - 1.0 * q - 0.35 * math.sin(math.pi * q) * 0.5
            tube(bm, (x + 0.48 + 0.10 * math.sin(math.pi * u), y + 0.20, sag(u)), (x + 0.48 + 0.10 * math.sin(math.pi * v), y + 0.20, sag(v)), 0.013, 6)
    W.obj("sign-cables", bm, plainm("sign-rub", "#17141C", 0.7, noise=0.1))
    for i, ch in enumerate(WORD):
        e, k = letter(ch, f"{i}")
        e.location = (x, y, LZ[i])
    e, k = letter("D", "D", "#6CFF5A")  # (Doom's own letter: there only when he says his name)
    e.location = (x, y, LZ[0])
    for o in e.children:
        o.hide_render = True
    l = W.light("AREA", (x, y - 0.45, 3.7), (x - 0.25, 0.0, 0.9), "#FFB054", 620, 1.2, "sign-light")
    l.data.shape, l.data.size, l.data.size_y, l.data.specular_factor = "RECTANGLE", 1.0, 5.2, 0.0  # (mirrored in the wet floor it was a white door; the bulbs themselves are mirrored instead)
    return l


def sign(s):
    """What the sign does in one shot: s["sign"] = {"0".."4" or "D": dict(lit=[(frame, 0..1)], move=f -> (dx, dy, dz, degrees in its own plane, degrees out of it), hide=True)}, `light` the lamp in front of it.
    Everything is put back first, so a shot says what it wants and nothing stays over from the one before."""
    if not bpy.data.objects.get("sign-0"):
        return
    want = s.get("sign", {})
    for n in ("0", "1", "2", "3", "4", "D"):
        w = want.get(n, {})
        e = bpy.data.objects["sign-" + n]
        e.animation_data_clear()
        e.location, e.rotation_euler = (SIGN["x"], SIGN["y"], LZ[0] if n == "D" else LZ[int(n)]), (0, 0, 0)
        hide = w.get("hide", n == "D")
        for o in e.children:
            o.hide_render = hide
        m = bpy.data.materials[f"sign-bulb-{n}"]
        m.node_tree.animation_data_clear()
        sock = next(q for q in m.node_tree.nodes if q.type == "BSDF_PRINCIPLED").inputs["Emission Strength"]
        sock.default_value = 15.0
        for f, v in w.get("lit", ()):
            sock.default_value = 15.0 * v
            sock.keyframe_insert("default_value", frame=f)
        if "move" in w:
            x, y, z = e.location
            k = ()
            if "hat" in w:  # (it lies on somebody's head: on the line from his chin to the crown of his hood, whatever he does with it)
                up, dn = dset.mark(s, "doom", w["hat"] + "t"), dset.mark(s, "doom", w["hat"] + "n")

                def hat(f, x=x, y=y, z=z):
                    p, q = Vector(up(f)), Vector(dn(f))
                    d = (p - q).normalized()
                    return p.x - x + 0.03 * d.x, p.y - y - 0.06, p.z - z + 0.03 * d.z, math.degrees(math.atan2(d.x, d.z))
                k = (hat,)
            for f in range(s["a"] - 1, s["b"] + 2):
                dx, dy, dz, roll, tip = w["move"](f, *k)
                e.location, e.rotation_euler = (x + dx, y + dy, z + dz), (math.radians(tip), math.radians(roll), 0)
                e.keyframe_insert("location", frame=f)
                e.keyframe_insert("rotation_euler", frame=f)
    l = bpy.data.objects["sign-light"]
    l.data.animation_data_clear()
    l.data.energy = 620
    for f, v in want.get("light", ()):
        l.data.energy = 620 * v
        l.data.keyframe_insert("energy", frame=f)


# ------------------------------------------------------------------ the roof
TANK = (-2.55, 5.7)                 # the water tank: its middle
SUN_TOP = (-0.80, -0.50, 0.34)      # where the last sun stands: behind our left shoulder, low
BELL = (-7.6, 15.0, 1.0)            # the church over the street: the middle of its bell


def washing(g, a, b_, things, rng):
    """A line between two places with washing on it: [(where 0..1, how wide, how long, which cloth)]."""
    A, B_ = Vector(a), Vector(b_)
    P = [A + (B_ - A) * (i / 16) - Vector((0, 0, 0.22 * math.sin(math.pi * i / 16))) for i in range(17)]
    for p, q in zip(P, P[1:]):
        tube(g["rope"], p, q, 0.006, 6)
    d = (B_ - A).normalized()
    n = d.cross(Vector((0, 0, 1))).normalized()
    for t, w, h, k in things:
        c = A + (B_ - A) * t - Vector((0, 0, 0.22 * math.sin(math.pi * t) + 0.01))
        bm = g[k]
        nx, nz = 10, 10
        V = [[bm.verts.new(c + d * (w * (i / nx - 0.5)) - Vector((0, 0, h * j / nz)) + n * (0.035 * math.sin(7 * i / nx + t * 9) * (j / nz) + 0.10 * (j / nz) ** 1.6)) for i in range(nx + 1)] for j in range(nz + 1)]
        for j in range(nz):
            for i in range(nx):
                bm.faces.new((V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i]))
        for q in (-0.4, 0.4):
            bx(g["wood"], c + d * (w * q) + Vector((0, 0, 0.01)), (0.018, 0.022, 0.07))


def top():
    sc = bpy.context.scene
    kit.S["sc"], kit.S["ph"], kit.PH = sc, True, W.DISK
    rng = np.random.default_rng(11)
    V = vdress.MAT()
    M = dict(V,
             brick=dress.brick("t-brick", "#8E5A56", "#6A4048", "#8A7478", soot="#1E1624", grime=0.5), trim=dress.worn("t-trim", "#B6A6B0", "#D8CCD0", 0.75, scuff=0.4, scale=4, dirt="#3A3040"),
             staves=kit.ph("t-staves", "weathered_planks", "#9A6444", 0.8, 1.3, 0.8, 1.0), iron=plainm("t-iron", "#3A3644", 0.5, 0.7, noise=0.3, scale=9), metal=kit.ph("t-metal", "rusty_metal_04", "#8088A0", 0.45, 1.3, 0.45, 0.6),
             tin=dress.worn("t-tin", "#8C94AC", "#D8E0F0", 0.35, 0.7, scuff=0.6, dirt="#2C2C40"), door=dress.worn("t-door", "#2F6E74", "#A8C4BC", 0.42, coat=0.3, scuff=0.7), lit=interior("t-lit", "#FFC070", "#3A2018", 2.2), pane=plainm("t-pane", "#161A30", 0.06, noise=0.0, bump=0.0),
             rope=plainm("t-rope", "#D8CCB8", 0.8), sheet=dress.cloth("t-sheet", "#E8E4F0"), green_=dress.cloth("t-green", "#1E7A48"), red_=dress.cloth("t-red", "#C8261E"), blue__=dress.cloth("t-blue", "#2C4EA8"), cream=dress.cloth("t-cream", "#EAD9B0"), leaf=plainm("t-leaf", "#4E7A4A", 0.7, noise=0.4, scale=14),
             globe=mats.glow("t-globe", "#FFE2A8", 9.0), neon=mats.glow("t-neon", "#FF5A8A", 7.0), glassy=plainm("t-glassy", "#22304A", 0.05, noise=0.0, bump=0.0, coat=1.0), tar=plainm("t-tar", "#2C2836", 0.5, noise=0.3, scale=8), clay=plainm("t-clay", "#A8623E", 0.8, noise=0.3), fan=plainm("t-fan", "#1E2030", 0.5, 0.6, noise=0.2))
    g = Groups()
    bm = bmesh.new()
    bx(bm, (0, 0.6, -0.15), (16, 14.4, 0.3))
    W.obj("roof", bm, dress.slabs("t-slabs", "#7A7488", "#3A3650", 1.15, joint=0.016, wet=0.58, gloss=0.6))
    for p, size in (((-7.75, 0.6, 0.45), (0.5, 14.4, 0.9)), ((7.75, 0.6, 0.45), (0.5, 14.4, 0.9)), ((0, 7.55, 0.45), (16, 0.5, 0.9)), ((0, -6.45, 0.30), (16, 0.5, 0.6))):
        bx(g["brick"], p, size)
        bx(g["trim"], (p[0], p[1], size[2] + 0.05), (size[0] + 0.16, size[1] + 0.16, 0.12))
        for z in (0.16,):
            bx(g["trim"], (p[0], p[1], z), (size[0] + 0.05, size[1] + 0.05, 0.10))
    # the stair house on the right, its door open a hand wide and the light falling out of it
    hx, hy = 4.35, 5.35
    bx(g["brick"], (hx, hy, 1.35), (2.9, 3.0, 2.7))
    bx(g["trim"], (hx, hy, 2.78), (3.2, 3.3, 0.16))
    bx(g["trim"], (hx - 0.45, hy - 1.53, 1.12), (1.30, 0.10, 2.25))
    bx(g["lit"], (hx - 0.45, hy - 1.57, 1.05), (1.02, 0.04, 2.0))
    bx(g["door"], (hx - 0.45 + 0.42, hy - 1.57 - 0.30, 1.05), (0.06, 0.72, 2.0), (0, 0, math.radians(-38)))
    bx(g["lit"], (hx + 0.75, hy - 1.53, 1.55), (0.62, 0.05, 0.72))
    for q in (-0.34, 0.0, 0.34):
        bx(g["trim"], (hx + 0.75 + q, hy - 1.56, 1.55), (0.05, 0.05, 0.80))
    bx(g["trim"], (hx + 0.75, hy - 1.60, 1.14), (0.86, 0.16, 0.07))
    tube(g["iron"], (hx - 0.45, hy - 1.5, 2.45), (hx - 0.45, hy - 1.85, 2.52), 0.022)
    cy(g["iron"], (hx - 0.45, hy - 1.85, 2.46), 0.05, 0.12, 12, 0.20, rot=(math.pi, 0, 0))
    ball(g["globe"], (hx - 0.45, hy - 1.85, 2.36), 0.075)
    W.light("POINT", (hx - 0.45, hy - 1.95, 2.2), (0, 0, 0), "#FFC880", 90, 0.15, "t-door", False).data.specular_factor = 0.0
    bx(g["metal"], (hx - 1.0, hy + 0.2, 3.25), (0.9, 1.1, 0.8))  # the lift's machine, a dish, an aerial
    for k in range(6):
        bx(g["fan"], (hx - 1.0, hy - 0.36, 3.0 + 0.10 * k), (0.72, 0.03, 0.05), (math.radians(35), 0, 0))
    cy(g["tin"], (hx + 0.7, hy - 0.9, 3.4), 0.46, 0.10, 24, 0.08, rot=(math.radians(62), 0, -0.5))
    cy(g["tin"], (hx + 0.7, hy - 0.8, 3.05), 0.035, 0.5, 8)
    tube(g["iron"], (hx + 0.2, hy + 0.8, 2.8), (hx + 0.2, hy + 0.8, 5.6), 0.03)
    for z, w in ((4.6, 0.7), (5.0, 0.55), (5.4, 0.4)):
        tube(g["iron"], (hx + 0.2 - w, hy + 0.8, z), (hx + 0.2 + w, hy + 0.8, z), 0.018)
    # the water tank on its legs, old staves and hoops
    tx, ty = TANK
    for a in (0.785, 2.356, 3.927, 5.498):
        c, s_ = math.cos(a), math.sin(a)
        tube(g["iron"], (tx + 1.35 * c, ty + 1.35 * s_, 0), (tx + 1.10 * c, ty + 1.10 * s_, 2.5), 0.065)
        bx(g["iron"], (tx + 1.35 * c, ty + 1.35 * s_, 0.04), (0.34, 0.34, 0.08))
        q = a + math.pi / 2
        tube(g["iron"], (tx + 1.32 * c, ty + 1.32 * s_, 0.4), (tx + 1.13 * math.cos(q), ty + 1.13 * math.sin(q), 2.2), 0.028)
        tube(g["iron"], (tx + 1.32 * math.cos(q), ty + 1.32 * math.sin(q), 0.4), (tx + 1.13 * c, ty + 1.13 * s_, 2.2), 0.028)
    cy(g["iron"], (tx, ty, 2.55), 1.45, 0.12, 20)
    n = 30
    for k in range(n):  # (each stave its own, a little out of line)
        a = 2 * math.pi * k / n
        r = 1.24 + rng.uniform(-0.012, 0.012)
        bx(g["staves"], (tx + r * math.cos(a), ty + r * math.sin(a), 3.75), (0.07, 2 * math.pi * 1.25 / n * 0.97, 2.3), (0, 0, a))
    for z in (2.85, 3.35, 3.9, 4.45, 4.8):
        cy(g["iron"], (tx, ty, z), 1.305, 0.055, 36)
    cy(g["tin"], (tx, ty, 5.38), 1.48, 0.95, 24, 0.07)
    ball(g["tin"], (tx, ty, 5.9), 0.10)
    for sx in (-0.18, 0.18):
        tube(g["iron"], (tx + 0.5 + sx, ty - 1.38, 0.0), (tx + 0.5 + sx, ty - 1.34, 4.9), 0.022)
    for z in np.arange(0.3, 4.9, 0.36):
        tube(g["iron"], (tx + 0.32, ty - 1.36, z), (tx + 0.68, ty - 1.36, z), 0.015)
    tube(g["metal"], (tx, ty, 0.15), (tx, ty, 2.5), 0.08)
    # a skylight, the room under it lit; pipes, vents, a chimney, air units
    kx, ky = -1.95, 2.35
    bx(g["trim"], (kx, ky, 0.15), (1.9, 1.35, 0.30))
    bx(g["lit"], (kx, ky, 0.20), (1.66, 1.10, 0.06))
    bars, bent = bmesh.new(), bmesh.new()  # (its bars and its glass are their own things: somebody goes through them, sky())
    for i in range(-1, 2):
        bx(bars, (kx + 0.45 * i, ky, 0.33), (0.045, 1.22, 0.05))
        for k in (-1, 1):
            tube(bent, (kx + 0.45 * i, ky + 0.60 * k, 0.33), (kx + (0.45 + 0.10 * k) * i, ky + 0.36 * k, 0.20 + 0.05 * i), 0.022)
    bx(bars, (kx, ky, 0.33), (1.72, 0.045, 0.05))
    jag, r_ = bmesh.new(), np.random.default_rng(5)
    for k in range(34):
        side, u = k % 4, r_.uniform(-0.96, 0.96)
        e, n = ((Vector((kx + 0.84 * u, ky + 0.56, 0.32)), Vector((0, -1, 0))), (Vector((kx + 0.84 * u, ky - 0.56, 0.32)), Vector((0, 1, 0))), (Vector((kx + 0.84, ky + 0.56 * u, 0.32)), Vector((-1, 0, 0))), (Vector((kx - 0.84, ky + 0.56 * u, 0.32)), Vector((1, 0, 0))))[side]
        t, w, l = Vector((n.y, n.x, 0)), r_.uniform(0.05, 0.12), r_.uniform(0.10, 0.34)
        jag.faces.new([jag.verts.new(q) for q in (e - t * w, e + t * w, e + n * l + t * r_.uniform(-0.06, 0.06) + Vector((0, 0, r_.uniform(-0.03, 0.05))))])
    W.obj("sky-bars", bars, M["iron"])
    W.obj("sky-bent", bent, M["iron"]).hide_render = True
    W.obj("b-sky-jag", jag, mats.glow("t-jag", "#CFE6F4", 1.3)).hide_render = True
    W.light("AREA", (kx, ky, 0.5), (kx, ky, 3.0), "#FFC070", 60, 1.2, "t-sky", False).data.specular_factor = 0.0
    for x, y, h in ((-4.4, 1.3, 0.9), (2.55, 3.1, 0.7), (-0.75, 6.6, 1.1), (5.9, 1.9, 1.0), (-6.5, -1.0, 0.8)):
        vent(g, x, y, h)
    ax, ay = -5.35, 4.6
    bx(g["metal"], (ax, ay, 0.75), (1.9, 1.2, 1.1))
    for sx in (-0.48, 0.48):
        cy(g["fan"], (ax + sx, ay - 0.61, 0.80), 0.38, 0.04, 20, rot=(math.pi / 2, 0, 0))
        for a in (0.3, 0.3 + math.pi / 3, 0.3 + 2 * math.pi / 3):
            bx(g["iron"], (ax + sx, ay - 0.64, 0.80), (0.76, 0.03, 0.05), (0, a, 0))
    for k in range(3):
        tube(g["metal"], (-7.3 + 0.18 * k, -5.5, 0.16 + 0.1 * k), (-7.3 + 0.18 * k, 7.2, 0.16 + 0.1 * k), 0.055)
    bx(g["brick"], (6.5, 4.2, 1.1), (0.9, 1.2, 2.2))
    for sy in (-0.28, 0.28):
        cy(g["clay"], (6.5, 4.2 + sy, 2.45), 0.15, 0.5, 12, 0.11)
    # the sign's own box with its lever, a ladder leaning on the scaffold, the painter's pot; "NO VACANCY" in pink at its foot
    x, y = SIGN["x"], SIGN["y"]
    bx(g["tin"], (x + 1.25, y + 0.35, 0.75), (0.50, 0.26, 0.80))
    bx(g["red_"], (x + 1.25, y + 0.20, 0.92), (0.10, 0.06, 0.22))
    tube(g["tar"], (x + 1.25, y + 0.35, 0.35), (x + 0.5, y + 0.6, 0.03), 0.02)
    for sx in (-0.20, 0.20):
        tube(g["wood"], (x - 1.05 + sx, y - 0.25, 0.0), (x - 0.62 + sx, y + 0.42, 3.2), 0.028)
    for k in range(9):
        t = 0.08 + 0.1 * k
        tube(g["wood"], (x - 1.25 + 0.43 * t, y - 0.25 + 0.67 * t, 3.2 * t), (x - 0.85 + 0.43 * t, y - 0.25 + 0.67 * t, 3.2 * t), 0.018)
    cy(g["tin"], (x - 1.45, y - 0.45, 0.13), 0.13, 0.26, 16)
    cy(g["red_"], (x - 1.45, y - 0.45, 0.262), 0.115, 0.01, 16)
    bx(g["tar"], (x, y + 0.02, 0.62), (1.16, 0.06, 0.26))
    o = kit.text((x, 0.62, 0.04 - y), "NO VACANCY", M["neon"], 0.150, extrude=0.008)
    o.visible_shadow = False
    # somebody lives up here: washing (a green cape and a pair of red tights among the sheets), a deck chair with a drink, plants in tins, pigeons and one that wears a hood
    for px in (-6.3, -3.55):
        tube(g["wood"], (px, 2.9 + 0.1 * px, 0), (px, 2.9 + 0.1 * px, 2.15), 0.045)
    washing(g, (-6.3, 2.27, 2.1), (-3.55, 2.545, 2.1), [(0.14, 0.62, 0.95, "sheet"), (0.40, 0.44, 0.52, "red_"), (0.62, 0.66, 1.25, "green_"), (0.86, 0.42, 0.62, "cream")], rng)
    for px in (3.2, 6.8):
        tube(g["wood"], (px, 1.0, 0), (px, 1.0, 2.15), 0.045)
    washing(g, (3.2, 1.0, 2.1), (6.8, 1.0, 2.1), [(0.12, 0.5, 0.7, "blue__"), (0.34, 0.8, 1.15, "sheet"), (0.62, 0.45, 0.5, "pink"), (0.84, 0.7, 1.0, "cream")], rng)
    for bx_, by, s__ in ((2.35, 5.9, 0.5), (2.75, 6.35, 0.42), (-4.0, 6.5, 0.55), (-3.95, 6.45, 0.38)):
        z = 0.55 if s__ == 0.38 else 0.0
        bx(g["wood"], (bx_, by, z + s__ / 2), (s__, s__, s__), (0, 0, 0.3 * bx_))
    for qx, qy in ((2.05, 6.9), (1.7, 7.0), (-1.4, 7.0), (-5.9, 6.7), (3.05, 3.55)):
        cy(g["clay"], (qx, qy, 0.14), 0.14, 0.28, 12, 0.18)
        for k in range(16):
            a, h = rng.uniform(0, 6.28), rng.uniform(0.1, 0.5)
            ball(g["leaf"], (qx + 0.16 * math.cos(a), qy + 0.16 * math.sin(a), 0.3 + h * 0.8), rng.uniform(0.05, 0.10), sub=1, sq=(1, 1, 0.7))
    for k, (qx, qy, qz, d, h) in enumerate(((-0.9, 7.55, 1.01, 160, False), (-0.55, 7.55, 1.01, 210, True), (0.2, 7.5, 1.01, 140, False), (2.3, 7.55, 1.01, 200, False), (kx + 0.7, ky - 0.5, 0.36, 30, False), (hx - 1.2, hy - 1.2, 2.86, 250, False))):
        vdress.pigeon(g, qx, qy, qz, d, hood=h)
    bx(g["wood"], (3.5, 2.4, 0.22), (0.62, 0.05, 0.05))  # the deck chair
    for sx in (-0.3, 0.3):
        tube(g["wood"], (3.5 + sx, 2.0, 0.0), (3.5 + sx, 2.95, 0.85), 0.022)
        tube(g["wood"], (3.5 + sx, 2.85, 0.0), (3.5 + sx, 1.95, 0.42), 0.022)
    bm2 = g["y"]
    Vv = [[bm2.verts.new((3.5 + sx, 1.97 + 0.95 * t, 0.42 - 0.30 * math.sin(math.pi * min(1, t * 1.2)) * 0.6 + 0.43 * t * t)) for sx in (-0.27, 0.27)] for t in [i / 10 for i in range(11)]]
    for r, q in zip(Vv, Vv[1:]):
        bm2.faces.new((r[0], r[1], q[1], q[0]))
    cy(g["glassy"], (4.0, 2.2, 0.50), 0.045, 0.13, 14)
    cy(g["wood"], (4.0, 2.2, 0.21), 0.16, 0.42, 14)
    # what lies over the street: fronts with windows lit, and the church with its open bell tower at our height
    keep = {k: g.pop(k) for k in list(g)}
    AIR = "#5A4C94"
    T_ = dict(M, brick=dress.brick("t-town", "#6E5470", "#4E3C5C", "#75688A", soot="#1A1428", grime=0.6), trim=dress.worn("t-towntrim", "#8E84A8", "#B4AAC8", 0.8, scuff=0.3, scale=3, dirt="#241E38"), lit=interior("t-townlit", "#FFB45E", "#2A1A20", 2.0), pane=plainm("t-townpane", "#1A2044", 0.06, noise=0.0, bump=0.0))
    r5 = np.random.default_rng(5)
    for x_, y_, w_, top_, fl, bays in ((8.6, 18.5, 12, 2.4, 5, 5), (21.5, 17, 12, 6.0, 6, 5), (1.2, 25, 9, 5.2, 6, 4), (-19.5, 18, 13, 4.0, 6, 5)):
        facade(g, at(x_, y_, 0, -16), w_, 16 + top_, fl, bays, r5, lit=0.42, first=2, body=9)
        bx(g["trim"], (x_ + 1.5, y_ + 4, top_ + 0.8), (2.4, 1.6, 1.6))
    cx, cy0, cz = BELL
    for sx in (-1, 1):  # four piers, a ring of stone, pointed arches, a steep cap of green copper with a cross
        for sy in (-1, 1):
            bx(g["trim"], (cx + 1.55 * sx, cy0 + 1.55 * sy, cz - 0.4), (0.75, 0.75, 4.6))
            cy(g["trim"], (cx + 1.55 * sx, cy0 + 1.55 * sy, cz + 2.6), 0.34, 1.4, 4, 0.02, rot=(0, 0, math.pi / 4))
    bx(g["brick"], (cx, cy0, cz - 9.0), (3.9, 3.9, 13.4))
    bx(g["trim"], (cx, cy0, cz - 2.35), (4.5, 4.5, 0.35))
    bx(g["trim"], (cx, cy0, cz + 1.95), (4.5, 4.5, 0.45))
    for rz in range(4):
        R_ = Matrix.Translation((cx, cy0, 0)) @ Matrix.Rotation(rz * math.pi / 2, 4, "Z")
        for k in range(9):
            a = math.radians(20 * k)
            bx(g["trim"], (1.16 * math.cos(a), -1.62, cz + 0.72 + 0.95 * math.sin(a) ** 0.8 if math.sin(a) > 0 else cz + 0.72), (0.34, 0.5, 0.34), (0, -a, 0), M=R_)
    cy(g["copper"], (cx, cy0, cz + 5.0), 2.75, 5.8, 8, 0.05, rot=(0, 0, math.pi / 8))
    bx(g["iron"], (cx, cy0, cz + 8.4), (0.09, 0.09, 1.2))
    bx(g["iron"], (cx, cy0, cz + 8.55), (0.6, 0.09, 0.09))
    bx(g["wood"], (cx, cy0, cz + 1.35), (3.0, 0.22, 0.22))
    T_["copper"] = dress.worn("t-copper", "#4A9A86", "#B8E0D0", 0.6, 0.3, scuff=0.4, dirt="#204048")
    for k in ("brick", "trim", "lit", "pane", "copper"):
        dress.fade(T_[k], AIR, 80, 0.8)
    g.flush("next", T_, bevel=dict(brick=0.0, pane=0.0, lit=0.0, copper=0.0, iron=0.0, wood=0.0), no_shadow=tuple(T_))
    e = bpy.data.objects.new("bell", None)
    bpy.context.scene.collection.objects.link(e)
    e.location = (cx, cy0, cz + 1.25)
    o = kit.lathe((0, 0, 0), [(0.02, 0.0), (0.24, -0.02), (0.34, -0.16), (0.42, -0.55), (0.55, -0.95), (0.78, -1.20), (0.80, -1.27), (0.70, -1.25), (0.05, -0.9)], plainm("t-bell", "#C8923C", 0.28, 1.0, noise=0.2), seg=48, name="bell-body")
    o.parent = e
    g.update(keep)
    g.flush("roof", M, bevel=dict(wood=0.008, leaf=0.0, brass=0.004, door=0.006, brick=0.03, trim=0.02, metal=0.02, iron=0.006, staves=0.006, lit=0.0, globe=0.0, pane=0.0, rope=0.0, sheet=0.0, green_=0.0, red_=0.0, blue__=0.0, cream=0.0, pink=0.0, y=0.0), no_shadow=("lit", "globe", "neon"))
    l = sign_set()
    far = dress.fade(dress.towerface("t-far", "#5E5480", "#3A345C", "#FFC27A", "#BFD4FF", 0.36, 3.0, glassy="#2A2450"), AIR, 190, 0.9)
    dark = dress.fade(plainm("t-fartop", "#3A3458", 0.8, noise=0.2), AIR, 190, 0.9)
    r = np.random.default_rng(8)
    spots = [(r.uniform(-150, 150), r.uniform(70, 230), r.uniform(12, 24), r.uniform(12, 20), r.uniform(4, 56)) for _ in range(44)] + [(-9, 60, 12, 12, 24), (13, 74, 13, 12, 36), (30, 60, 14, 14, 20), (-34, 64, 14, 14, 30), (4, 120, 15, 14, 62)]
    bm = bmesh.new()  # the town's floor, far below
    bx(bm, (300, 300, -60.5), (1600, 1600, 1))
    W.obj("t-ground", bm, dress.fade(plainm("t-groundm", "#3A2E66", 0.9, noise=0.3, scale=0.2), AIR, 150, 0.95)).visible_shadow = False
    dress.towers("far", far, r, spots, dark, z0=-60, beacon=mats.glow("t-beacon", "#FF5A4A", 5.0))
    W.light("SUN", (0, 0, 0), -Vector(SUN_TOP), "#FF9A5E", 4.4, math.radians(1.5), "sun").data.specular_factor = 0.2
    W.light("AREA", (4.8, -4.0, 4.2), (0, 0.5, 1.2), "#5A6CFF", 170, 4.5, "fill", False).data.specular_factor = 0.2
    dress.photo_sky(SKYPIC, "#FF9E6A", "#B45CA0", "#2C2A78", "#F08C96", "#4A3488", turn=210, k=0.80, light=0.55, sun=Vector((0.35, 1.0, 0.03)).normalized(), glow="#FFB87A", glow_k=0.35, lift=2.0, top=2.4, lit_k=0.95)
    kit.haze((0, 40, -30), (400, 60, 60), "#8A5CB0", 0.0016, 0.4)
    vdress.steam("t1", -0.75, 6.6, 2.6, 0.30, "#FFC8B0", 0.30)
    vdress.steam("t2", 2.55, 3.1, 1.9, 0.20, "#FFC8B0", 0.24)
    return dict(cam=((0.0, -4.0, 1.4), (0.4, 1.0, 1.6), 20), stand=(0, 0, 0), focus=(0, 0, 1.3), rim=dict(light="sign-light", k=0.9, width=0.008), own="#3A2E5E", fstop=4.0,
                keys=(("#FFB488", 22, -1), ("#6E7CFF", 11, 1.3, 0.4)), mote="#FFC890", flakes=0.0)



# ------------------------------------------------------------------ the face of a glass tower, high up, at dusk
def drop():
    sc = bpy.context.scene
    kit.S["sc"], kit.S["ph"], kit.PH = sc, True, W.DISK
    rng = np.random.default_rng(4)
    V = vdress.MAT()
    y, x0, x1 = 1.20, -11.0, 1.62   # the glass, and its corner on the right: past it the town
    PW, PH = 1.54, 2.05
    M = dict(V, steel=dress.worn("d-steel", "#7E86A4", "#E0E6F6", 0.30, 0.85, scuff=0.4, dirt="#2A2C44"), trim=dress.worn("d-trim", "#5A5478", "#9088B0", 0.5, 0.3, scuff=0.3, dirt="#201C34"), slab=plainm("d-slab", "#2C2844", 0.35, 0.2, noise=0.2),
             pot=plainm("d-pot", "#B4623C", 0.7, noise=0.3), leaf=plainm("d-leaf", "#4E8A52", 0.6, noise=0.4))
    g = Groups()
    z0, z1 = 12.0, 50.0
    n = int((x1 - x0) / PW)
    for k in range(n + 1):
        x = x1 - k * PW
        bx(g["steel"], (x, y - 0.05, (z0 + z1) / 2), (0.085 if k else 0.30, 0.20 if k else 0.34, z1 - z0))
        bx(g["trim"], (x, y - 0.17, (z0 + z1) / 2), (0.03, 0.06, z1 - z0))
    for j in range(int((z1 - z0) / PH) + 1):
        z = z0 + j * PH
        bx(g["steel"], ((x0 + x1) / 2, y - 0.03, z), (x1 - x0, 0.14, 0.07))
        if j % 2 == 0:  # a floor: a band of dark glass and a ledge
            bx(g["slab"], ((x0 + x1) / 2, y - 0.01, z + 0.20), (x1 - x0, 0.08, 0.36))
            bx(g["steel"], ((x0 + x1) / 2, y - 0.07, z + 0.40), (x1 - x0, 0.22, 0.06))
            bx(g["trim"], ((x0 + x1) / 2, y - 0.16, z + 0.44), (x1 - x0, 0.05, 0.03))
            if j % 4 == 0:
                x = x1 - PW * (0.5 + (j // 4) % 3)
                vdress.pigeon(g, x, y - 0.10, z + 0.43, 180 + 40 * (j % 3), hood=j == 8)
    g.flush("tower", M, bevel=dict(steel=0.008, trim=0.0, slab=0.0), no_shadow=())
    # the panes: deep blue, a sheen of the evening that runs over them in slopes, and what falls past them seen in them
    m = bpy.data.materials.new("d-pane")
    m.use_nodes = True
    kit.tryset(m, "surface_render_method", "BLENDED")
    Nn, L, node, F, ramp, mix = dress._n(m)
    Nn.clear()
    pos = node("ShaderNodeNewGeometry").outputs["Position"]
    q = node("ShaderNodeSeparateXYZ", ((0, pos),)).outputs
    slope = F("FRACT", F("ADD", F("MULTIPLY", q["X"], 0.16), F("MULTIPLY", q["Z"], 0.085)))
    sheen = F("MULTIPLY", ramp(slope, 0.55, 0.62), ramp(slope, 0.86, 0.79))
    col = mix(ramp(q["X"], -3.0, 1.6), kit.hexc("#3C3A80"), kit.hexc("#FF9A70"))
    e = node("ShaderNodeEmission", (("Color", col), ("Strength", F("ADD", 0.06, F("MULTIPLY", sheen, 0.30)))))
    add = e  # (no gloss: the lamps stood in it as white doors)
    L.new(node("ShaderNodeMixShader", ((0, 0.15), (1, node("ShaderNodeBsdfTransparent", (("Color", kit.hexc("#DCE0FF")),)).outputs[0]), (2, add.outputs[0]))).outputs[0], node("ShaderNodeOutputMaterial").inputs[0])
    bm = bmesh.new()
    V4 = [bm.verts.new(p) for p in ((x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1))]
    bm.faces.new(V4)
    W.obj("b-panes", bm, m).visible_shadow = False
    m2 = bpy.data.materials.new("d-sky")   # what the glass shows: the evening upside up, soft; the one who falls in it stands out on it, black or white
    m2.use_nodes = True
    Nn, L, node, F, ramp, mix = dress._n(m2)
    Nn.clear()
    # (a mirror of what is far away stands still while the frames of the panes rush up past it: it is painted by the way one looks, not by where the wall is)
    q = node("ShaderNodeSeparateXYZ", ((0, node("ShaderNodeNewGeometry").outputs["Incoming"]),)).outputs
    e = F("MULTIPLY", q["Z"], -1.0)
    az = F("ARCTAN2", F("MULTIPLY", q["X"], -1.0), F("MULTIPLY", q["Y"], -1.0))
    sky = mix(ramp(e, 0.10, 0.62), mix(ramp(e, -0.10, 0.14), kit.hexc("#FFB070"), kit.hexc("#D0649A")), kit.hexc("#4440A4"))
    for cells, seed, low, tall, c in ((9.0, 3.1, -0.10, 0.40, "#7A4C96"), (15.0, 8.7, -0.34, 0.44, "#4E3A84")):  # two rows of houses, the far one paler
        w = node("ShaderNodeTexWhiteNoise")
        w.noise_dimensions = "1D"  # (only then has it a socket called W)
        L.new(F("ADD", F("FLOOR", F("MULTIPLY", az, cells)), seed), w.inputs["W"])
        top_ = F("ADD", low, F("MULTIPLY", w.outputs["Value"], tall))
        sky = mix(ramp(F("SUBTRACT", top_, e), 0.0, 0.008), sky, mix(ramp(e, -0.5, 0.1), kit.hexc("#32245E"), kit.hexc(c)))
    L.new(node("ShaderNodeEmission", (("Color", sky), ("Strength", 0.72))).outputs[0], node("ShaderNodeOutputMaterial").inputs[0])
    bm = bmesh.new()
    bx(bm, ((x0 + x1) / 2, y + 3.2, (z0 + z1) / 2), (x1 - x0 + 8, 0.1, z1 - z0))
    bx(bm, (x1 - 0.06, y + 1.6, (z0 + z1) / 2), (0.10, 3.2, z1 - z0))
    W.obj("d-dark", bm, m2).visible_shadow = False
    AIR = "#7A5AA4"
    far = dress.fade(dress.towerface("d-far", "#6A5A88", "#40386A", "#FFC27A", "#BFD4FF", 0.34, 3.0, glassy="#2E2858"), AIR, 170, 0.9)
    dark = dress.fade(plainm("d-fartop", "#3E365E", 0.8, noise=0.2), AIR, 170, 0.9)
    r = np.random.default_rng(3)
    spots = [(r.uniform(-20, 240), r.uniform(40, 260), r.uniform(12, 26), r.uniform(12, 20), r.uniform(-6, 52)) for _ in range(54)] + [(34, 46, 13, 13, 30), (62, 58, 15, 13, 44), (22, 74, 12, 12, 18), (96, 84, 18, 14, 50)]
    bm = bmesh.new()  # the town's floor, far below (without it the towers stood in an orange desert)
    bx(bm, (300, 300, -70.5), (1600, 1600, 1))
    W.obj("d-ground", bm, dress.fade(plainm("d-groundm", "#4A3A74", 0.9, noise=0.3, scale=0.2), AIR, 150, 0.95)).visible_shadow = False
    dress.towers("d-far", far, r, spots, dark, z0=-70, beacon=mats.glow("t-beacon", "#FF5A4A", 5.0))
    W.light("SUN", (0, 0, 0), -Vector((0.62, -0.60, 0.30)), "#FF9A5E", 4.0, math.radians(1.5), "sun").data.specular_factor = 0.2
    dress.photo_sky(SKYPIC, "#FFA070", "#B45CA0", "#2C2A78", "#F08C96", "#4A3488", turn=150, k=0.85, light=0.60, sun=Vector((0.95, 0.9, 0.03)).normalized(), glow="#FFC07A", glow_k=0.55, lift=2.0, top=2.4, lit_k=0.95)
    kit.haze((60, 90, -30), (400, 300, 80), "#9A64B0", 0.0014, 0.4)
    return dict(cam=((-1.55, -2.3, 34.0), (0.1, 0.75, 33.0), 19), stand=(0, 0.3, 33), focus=(0, 0.3, 33), rim=dict(light="sun", k=0.9, width=0.008), own="#3A2E5E", fstop=6.0,
                keys=(("#FFB488", 24, 1), ("#7E88FF", 13, -1.3, 0.4)), mote="#FFD0B0", flakes=0.0)


# ------------------------------------------------------------------ a steel skeleton in the morning, with a wall somebody has just finished
WALLB = dict(y=5.60, t=0.16, w=0.34, h=0.13, x=(-1.80, 1.80), z=2.86, hole=(0.28, 1.34), r=(0.86, 1.14))


def bricks():
    """The bricks of the wall: [(x, z, does it fly)]."""
    out = []
    for j in range(int(WALLB["z"] / WALLB["h"])):
        x = WALLB["x"][0] + (WALLB["w"] / 2 if j % 2 else 0.0)
        while x < WALLB["x"][1]:
            z = (j + 0.5) * WALLB["h"]
            q = ((x - WALLB["hole"][0]) / WALLB["r"][0]) ** 2 + ((z - WALLB["hole"][1]) / WALLB["r"][1]) ** 2
            out.append((x, z, q < 1 + 0.16 * math.sin(7.1 * x + 5.3 * z)))
            x += WALLB["w"]
    return out


def brick_at(i, x, z, t):
    """Where a brick is, t frames after the man has come through the wall, and how it is turned: thrown on, down, a hop, still."""
    r = random.Random(i * 7 + 1)
    hx, hz = WALLB["hole"]
    k = 1.25 - 0.6 * math.hypot((x - hx) / 0.86, (z - hz) / 1.14)
    v = Vector(((x - hx) * r.uniform(0.02, 0.07), r.uniform(0.05, 0.21) * k, (z - hz) * 0.03 + r.uniform(0.0, 0.05)))
    p0, g, lie = Vector((x, WALLB["y"], z)), 0.0100, 0.065 + r.choice((0, 0, 0.12))
    if t <= 0:
        return p0, Quaternion()
    ground = (v.z + math.sqrt(v.z * v.z + 2 * g * max(0.0, z - lie))) / g   # the frame it is down on
    u = min(t, ground)
    p = p0 + v * u
    p.z = z + v.z * u - g * u * u / 2
    if t > ground:  # a hop, a slide
        q = min(1.0, (t - ground) / 9)
        p += Vector((v.x, v.y, 0)) * 4.5 * (1 - (1 - q) ** 2)
        p.z = lie + 0.10 * math.sin(math.pi * q) * k
    ax = Vector((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-1, 1))).normalized()
    return p, Quaternion(ax, r.uniform(0.10, 0.34) * min(t, ground + 5)) if t < ground + 9 else Quaternion((0, 0, 1), r.uniform(0, 3))


def wall(s):
    """The wall in one shot: whole until `wall`, and its bricks where they are after it."""
    O = [o for o in bpy.data.objects if o.name.startswith("brick-")]
    if not O:
        return
    for n, on in (("41", False), ("0", True)):
        dset.step_(bpy.data.objects["days-" + n], "hide_render", [(s["a"] - 2, on), (s.get("wall", 10 ** 6) + 3, not on)])
    for o in O:
        o.animation_data_clear()
        i, x, z = o["i"], o["bx"], o["bz"]
        for f in range(s["a"] - 1, s["b"] + 2):
            p, q = brick_at(i, x, z, f - s.get("wall", 10 ** 6))
            o.location, o.rotation_mode, o.rotation_quaternion = p, "QUATERNION", q
            o.keyframe_insert("location", frame=f)
            o.keyframe_insert("rotation_quaternion", frame=f)


def site():
    sc = bpy.context.scene
    kit.S["sc"], kit.S["ph"], kit.PH = sc, True, W.DISK
    rng = np.random.default_rng(21)
    V = vdress.MAT()
    M = dict(V, steel_=dress.worn("s-steel", "#C4502E", "#F0A070", 0.5, 0.3, scuff=0.8, dirt="#5A2418"), deck=dress.worn("s-deck", "#9AA4B8", "#E4EAF4", 0.4, 0.7, scuff=0.5, dirt="#4A4A5C"), rope=plainm("s-rope", "#E0D4B8", 0.8), pipe=dress.worn("s-pipe", "#E0B03A", "#FFE8A8", 0.4, 0.3, scuff=0.6, dirt="#6A4A18"),
             orange=dress.worn("s-orange", "#F06A22", "#FFC090", 0.5, scuff=0.5), sack=kit.ph("s-sack", "hessian_230", "#D8C8A8", 0.5, 2.2, 0.9, 0.8), plank=kit.ph("s-plank", "weathered_planks", "#D8A468", 0.7, 1.2, 0.8, 0.9), tarp=dress.cloth("s-tarp", "#2A6CC8"), grey=plainm("s-grey", "#9A9AA8", 0.85, noise=0.4), paint=plainm("s-paint", "#F4F0E4", 0.5), blackp=plainm("s-black", "#22222C", 0.6, noise=0.1), helmet=plainm("s-helmet", "#FFC928", 0.25, noise=0.05, coat=0.8), net=plainm("s-net", "#FF7A30", 0.7))
    g = Groups()
    bm = bmesh.new()
    bx(bm, (0, 4.0, -0.15), (11, 16, 0.3))
    W.obj("floor", bm, dress.slabs("s-floor", "#B0AAB0", "#6E6A7C", 2.1, joint=0.010, wet=0.16, gloss=0.4))

    def ibeam(bm, a, b_, w=0.26, h=0.30, t=0.035):
        """An I-beam from a to b_ (along an axis)."""
        A, B_ = Vector(a), Vector(b_)
        d = (B_ - A)
        c, l = (A + B_) / 2, d.length
        q = d.to_track_quat("Z", "Y").to_matrix().to_4x4()
        R_ = Matrix.Translation(c) @ q
        for p, sz in (((0, h / 2 - t / 2, 0), (w, t, l)), ((0, -h / 2 + t / 2, 0), (w, t, l)), ((0, 0, 0), (t, h - 2 * t, l))):
            bx(bm, p, sz, M=R_)
    X = (-2.05, 2.05)
    for y in (-3.6, -0.6, 2.4, 5.62):
        for x in X + (-5.2, 5.2):
            ibeam(g["steel_"], (x, y, 0), (x, y, 4.1))
            bx(g["steel_"], (x, y, 0.03), (0.55, 0.55, 0.06))
            for qx in (-0.2, 0.2):
                for qy in (-0.2, 0.2):
                    cy(g["deck"], (x + qx, y + qy, 0.08), 0.03, 0.06, 6)
        ibeam(g["steel_"], (-5.4, y, 4.25), (5.4, y, 4.25))
        for x in X:  # the corners: plates and bolts
            bx(g["steel_"], (x + (0.28 if x < 0 else -0.28), y, 3.86), (0.46, 0.05, 0.50), (0, 0.78 if x < 0 else -0.78, 0))
    for x in X + (-5.2, 5.2):
        ibeam(g["steel_"], (x, -3.8, 4.25), (x, 5.8, 4.25))
    for y in np.arange(-3.4, 5.6, 0.75):  # joists; decking over part of it, so that the sun comes down in bars
        bx(g["steel_"], (0, y, 4.44), (10.6, 0.07, 0.12))
    for x, y, w, d in ((-3.6, 1.0, 3.0, 9.0), (3.9, 1.0, 2.6, 9.0), (1.0, 4.2, 2.0, 2.4), (-0.9, -2.0, 2.3, 3.0)):
        for k in range(int(w / 0.18)):
            bx(g["deck"], (x - w / 2 + (k + 0.5) * 0.18, y, 4.53 + 0.03 * (k % 2)), (0.17, d, 0.012))
    # the wall: its bricks (those of the hole one by one), mortar between the rest, a string line, a trowel left on it
    bm = bmesh.new()
    Mb = [dress.worn(f"s-brick{k}", c, d_, 0.85, scuff=0.7, scale=7, dirt="#5A2A24") for k, (c, d_) in enumerate((("#B85A42", "#E09A80"), ("#C86E50", "#E8AE90"), ("#A44C3C", "#D08A74")))]
    fly = 0
    B_ = [bmesh.new() for _ in Mb]
    for i, (x, z, f) in enumerate(bricks()):
        size = (WALLB["w"] - 0.022, WALLB["t"], WALLB["h"] - 0.020)
        if f:
            b1 = bmesh.new()
            bx(b1, (0, 0, 0), size)
            bx(b1, (0, 0.012, 0), (WALLB["w"], WALLB["t"] - 0.05, WALLB["h"]))
            for k, fc in enumerate(b1.faces):
                fc.material_index = k // 6
            o = W.obj(f"brick-{i}", b1, Mb[i % 3], bevel=0.008)
            o.data.materials.append(M["grey"])  # (its mortar goes with it)
            o["i"], o["bx"], o["bz"], o["moves"], o.location = i, x, z, True, (x, WALLB["y"], z)
            fly += 1
        else:
            bx(B_[i % 3], (x, WALLB["y"], z), size)
            bx(g["grey"], (x, WALLB["y"] + 0.012, z), (WALLB["w"], WALLB["t"] - 0.05, WALLB["h"]))
    for k, b1 in enumerate(B_):
        W.obj(f"wall-{k}", b1, Mb[k], bevel=0.008)
    tube(g["rope"], (-2.0, 5.48, 2.95), (2.0, 5.48, 2.95), 0.006, 6)
    # what men leave about: the mixer, sacks, a barrow's worth of bricks on a pallet, planks on trestles with somebody's lunch, a radio; a ladder; cones; a board
    Mx = at(-1.45, 3.9, 25)
    cy(g["pipe"], (0, 0, 0.92), 0.34, 0.62, 20, 0.20, rot=(math.radians(-38), 0, 0), M=Mx)
    cy(g["pipe"], (0, 0.24, 0.62), 0.22, 0.30, 20, 0.34, rot=(math.radians(-38), 0, 0), M=Mx)
    for a, b_ in (((-0.34, 0, 0.9), (-0.42, -0.3, 0.05)), ((0.34, 0, 0.9), (0.42, -0.3, 0.05)), ((-0.34, 0, 0.9), (-0.42, 0.4, 0.05)), ((0.34, 0, 0.9), (0.42, 0.4, 0.05)), ((-0.42, -0.3, 0.08), (0.42, -0.3, 0.08)), ((-0.42, 0.4, 0.08), (0.42, 0.4, 0.08))):
        tube(g["blackp"], a, b_, 0.028, M=Mx)
    for k, (x, y, z, a) in enumerate(((1.50, 3.30, 0.10, 0.2), (1.62, 3.62, 0.10, -0.2), (1.52, 3.42, 0.29, 0.5), (1.60, 2.95, 0.10, 0.9))):
        bx(g["sack"], (x, y, z), (0.62, 0.38, 0.19), (0, 0, a))
    for j in range(5):  # bricks on a pallet
        for k in range(3):
            for l in range(2):
                bx(g["bricks"], (-1.55 + 0.35 * l, 2.10 + 0.17 * k, 0.20 + 0.135 * j), (0.32, 0.155, 0.12), (0, 0, 0.02 * ((j * 3 + k + l) % 5 - 2)))
    for k in range(4):
        bx(g["plank"], (-1.38, 2.02 + 0.17 * k, 0.11), (0.86, 0.11, 0.03))
    M["bricks"] = Mb[0]
    for x in (-3.2, -4.3):  # trestles
        for sy in (-0.25, 0.25):
            tube(g["plank"], (x, 1.5 + sy, 0), (x, 1.5 + sy * 0.3, 0.75), 0.03)
    for k in range(3):
        bx(g["plank"], (-3.75, 1.32 + 0.19 * k, 0.78), (1.9, 0.17, 0.04))
    bx(g["red"], (1.62, 1.02, 0.55), (0.34, 0.20, 0.18))  # somebody's lunch on two stacked boxes: a tin, a sandwich, a helmet
    for z, w in ((0.23, 0.46),):
        bx(g["plank"], (1.60, 1.02, z), (0.50, 0.42, w))
    ball(g["helmet"], (1.60, 1.30, 0.03), 0.17, sq=(1.15, 1, 0.8))
    for x, y in ((-1.62, 0.55), (1.72, -0.2), (-1.7, -0.9)):
        cy(g["orange"], (x, y, 0.24), 0.14, 0.44, 16, 0.03)
        cy(g["paint"], (x, y, 0.27), 0.098, 0.09, 16, 0.078)
        bx(g["blackp"], (x, y, 0.015), (0.36, 0.36, 0.03))
    for sx in (-0.2, 0.2):
        tube(g["pipe"], (1.72 + sx * 0.4, 4.35 - abs(sx), 0), (1.72 + sx * 0.4, 5.35 - abs(sx) * 0.2, 3.9), 0.026)
    for z in np.arange(0.35, 3.7, 0.32):
        tube(g["pipe"], (1.64, 4.15 + 0.26 * z, z), (1.80, 4.15 + 0.26 * z, z), 0.014)
    # the board on the wall: days without an accident (it goes from 41 to 0 when he comes through: `wall`)
    bx(g["paint"], (-1.22, 5.49, 2.28), (0.92, 0.03, 0.80))
    bx(g["red"], (-1.22, 5.485, 2.53), (0.92, 0.03, 0.27))
    for dz, body, size, mm in ((0.30, "DAYS WITHOUT", 0.098, M["paint"]), (0.20, "AN ACCIDENT", 0.098, M["paint"]), (-0.14, "41", 0.42, M["blackp"]), (-0.14, "0", 0.42, mats.glow("s-zero", "#E02A1E", 0.9))):
        o = kit.text((-1.22, 2.28 + dz, -5.465), body, mm, size, extrude=0.004)
        if len(body) < 3:
            o.name = "days-" + body
    # a girder on the crane's hook behind the wall, a tarpaulin that hangs down the right side, a net along the edge, work lamps
    ibeam(g["steel_"], (-5.2, 10.4, 3.1), (-2.2, 10.4, 3.35), 0.22, 0.26)
    for x, z in ((-4.9, 3.25), (-2.5, 3.45)):
        tube(g["rope"], (x, 10.4, z), (-3.7, 10.4, 5.6), 0.014)
    tube(g["rope"], (-3.7, 10.4, 5.6), (-3.7, 10.4, 30), 0.02)
    for side, x, ya, yb, ztop, k in ((1, 2.28, 0.4, 2.3, 3.9, "tarp"), (-1, -2.30, 2.7, 5.3, 3.9, "net")):
        nx, nz = 22, 14
        b1 = g[k]
        Vv = [[b1.verts.new((x + side * 0.09 * math.sin(i * 0.9 + j * 0.25) * (j / nz), ya + (yb - ya) * i / nx, ztop - (ztop - 0.5) * j / nz)) for i in range(nx + 1)] for j in range(nz + 1)]
        for j in range(nz):
            for i in range(nx):
                if k == "tarp" or (i + j) % 2:
                    b1.faces.new((Vv[j][i], Vv[j][i + 1], Vv[j + 1][i + 1], Vv[j + 1][i]))
    for y in (-3.0, 11.6):
        for z in (0.55, 1.1):
            tube(g["pipe"], (-5.2, y, z), (5.2, y, z), 0.025)
    for side in (-5.3, 5.3):
        for z in (0.55, 1.1):
            tube(g["pipe"], (side, -3.0, z), (side, 11.6, z), 0.025)
    for k, (qx, qy, qz, d, h) in enumerate(((0.9, 5.60, 2.87, 150, False), (1.25, 5.60, 2.87, 205, True), (-1.1, 5.60, 2.87, 170, False))):
        vdress.pigeon(g, qx, qy, qz, d, hood=h)
    g.flush("site", M, bevel=dict(leaf=0.0, rope=0.0, tarp=0.0, net=0.0, deck=0.0, steel_=0.006, grey=0.0, bird=0.0), no_shadow=("rope",))
    AIR = "#A8C4EC"
    far = dress.fade(dress.towerface("s-far", "#D0B4A0", "#8A94B4", "#FFE8C0", "#E8F4FF", 0.10, 1.2, glassy="#5A7CB4"), AIR, 150, 0.9)
    dark = dress.fade(plainm("s-fartop", "#8A84A0", 0.8, noise=0.2), AIR, 150, 0.9)
    r = np.random.default_rng(12)
    spots = [(sg * r.uniform(14, 150), r.uniform(44, 230), r.uniform(12, 24), r.uniform(12, 20), r.uniform(0, 44)) for sg in (-1, 1) for _ in range(24)] + [(-22, 40, 12, 12, 16), (24, 44, 12, 12, 22), (-34, 70, 14, 12, 34), (40, 78, 14, 14, 40)]
    dress.towers("s-far", far, r, spots, dark, z0=-60)
    W.light("SUN", (0, 0, 0), -Vector((-0.55, -0.45, 0.60)), "#FFE0B0", 6.4, math.radians(1.2), "sun").data.specular_factor = 0.3
    dress.photo_sky(SKYPIC, "#FFE6C4", "#8CC4F4", "#3A7AD8", "#FFFFFF", "#B8C4EC", turn=60, k=0.95, light=0.75, sun=Vector((-0.55, -0.45, 0.60)), glow="#FFE9BC", glow_k=0.4, lift=2.0, top=1.4, lit_k=1.0)
    kit.haze((0, 90, -20), (400, 150, 80), "#C4D4F0", 0.0012, 0.4)
    return dict(cam=((0.1, -2.8, 1.05), (0.1, 2.0, 1.4), 18), stand=(0, 0, 0), focus=(0, 1, 1.3), rim=dict(light="sun", k=0.7, width=0.007), own="#8A7A78", fstop=6.0, keys=(("#FFE4BC", 14, -1), ("#A8C8FF", 8, 1.3, 0.3)), mote="#FFF0D0", flakes=0.0)


S.SETS.update(top=top, drop=drop, site=site)


# ------------------------------------------------------------------ light
def sky(s):
    """The skylight, whole or broken: s["sky"] is the frame somebody goes through it (the shots after it name the same frame)."""
    if "sky-bars" not in bpy.data.objects:
        return
    t = s.get("sky")
    for n, whole in (("sky-bars", True), ("sky-bent", False), ("b-sky-jag", False)):
        o = bpy.data.objects[n]
        o.animation_data_clear()
        o.hide_render = not whole
        if t is not None:
            dset.step_(o, "hide_render", [(t - 200, not whole), (t, whole)])
    l = bpy.data.objects["t-sky"].data
    l.animation_data_clear()
    l.energy = 60
    for f, e in ((t - 1, 60), (t + 1, 420), (t + 9, 190)) if t is not None else ():
        l.energy = e
        l.keyframe_insert("energy", frame=f)


def bubble(name, at_, r, hits, a, z, col=DOOM, level=1.25, gone=None):
    """Doom's field as a whole ball round all of him, feet and cape too; it goes where he goes and swells as `r` says. (v3's was a dome that stopped at his hips.)"""
    R = 1.22
    h0 = Vector(hits[0][1])
    c0 = Vector(at_(hits[0][0]))
    d = lambda f, h: (Vector(h) - Vector(at_(f))).normalized() * R
    vset.field(name, (0, 0, 0), [(f, d(f, h) if (Vector(h) - c0).length < 3 and Vector(h).length > 0.99 else Vector(h).normalized() * R) for f, h in hits], a, z, col, level, gone)
    soft = dset._unit("b-bubble-" + name, rim_light("b-bubblem-" + name, col[1], 0.62), seg=48, kind="ball")
    O = [bpy.data.objects[f"b-field-{k}-{name}"] for k in "ps"]
    for f in range(a - 1, z + 2):
        p, q = Vector(at_(f)), r(f)
        for o in O:
            o.location, o.scale, o.rotation_euler = p, (q / R,) * 3, (0, 0, 0)
            for k in ("location", "scale"):
                o.keyframe_insert(k, frame=f)
        soft.location, soft.scale = p, (q * 1.004,) * 3
        for k in ("location", "scale"):
            soft.keyframe_insert(k, frame=f)
    if gone is not None:
        dset.step_(soft, "hide_render", [(a - 3, False), (gone, True)])


def rim_light(name, col, k):
    """A soap bubble's light: nothing in its middle, a bright edge."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    kit.tryset(m, "surface_render_method", "BLENDED")
    Nn, L, node, F, ramp, mix = dress._n(m)
    Nn.clear()
    f = node("ShaderNodeLayerWeight", (("Blend", 0.5),)).outputs["Facing"]
    e = node("ShaderNodeEmission", (("Color", kit.hexc(col)), ("Strength", F("MULTIPLY", F("POWER", f, 3.0), k))))
    L.new(node("ShaderNodeAddShader", ((0, e.outputs[0]), (1, node("ShaderNodeBsdfTransparent").outputs[0]))).outputs[0], node("ShaderNodeOutputMaterial").inputs[0])
    return m


def gates(name, at_, n, a, z, fire, r=0.42, col=DOOM):
    """A spell with depth: three rings of signs one behind the other along the way it will go, each turning against the one before it, opening one after another."""
    for i, (off, k, t, w) in enumerate(((0.10, 0.62, 7.0, 30), (0.34, 1.0, -4.0, 30), (0.66, 0.74, 5.5, 20))):
        d = lambda f, n=n: Vector(n(f) if callable(n) else n).normalized()
        vset.rune(f"{name}{i}", lambda f, o=off: Vector(at_(f)) + d(f) * o, n, a + 2 * i, z, r=r * k, col=col, fire=fire, watts=w, turn=t, level=1.0 - 0.15 * i)


def ray(name, frm, to, a, z, r=0.05, watts=220, col=DOOM, threads="#D8FFB8"):
    """A beam with lightning about it: dset's (a white heart, a body, slugs of light), and zigzags that jump from place to place round it."""
    dset.beam(name, lambda f: (Vector(frm(f)), Vector(to(f))), a, z, r=r, col=col, watts=watts, ends=0.45)
    rnd = random.Random(name)
    m = mats.glow("b-zap-" + name, threads, 5.0)
    K = 7
    O = []
    for i in range(K):
        pts, n = [], 15
        for j in range(n + 1):
            u = j / n
            w = 3.0 * math.sin(math.pi * u) ** 0.5
            g = rnd.uniform(0, 6.28)
            pts.append((w * rnd.uniform(0.4, 1.0) * math.cos(g), w * rnd.uniform(0.4, 1.0) * math.sin(g), u))
        bm = bmesh.new()
        for p, q in zip(pts, pts[1:]):   # (a flat ribbon two ways round: the tube would be squashed by the scale along the beam)
            for ax in ((0.16, 0, 0), (0, 0.16, 0)):
                A = Vector(ax)
                v = [bm.verts.new(Vector(c) + e) for c, e in ((p, -A), (p, A), (q, A), (q, -A))]
                bm.faces.new(v)
        o = W.obj(f"b-zap-{name}-{i}", bm, m)
        o.visible_shadow, o.rotation_mode = False, "QUATERNION"
        O.append(o)
    for f in range(a - 1, z + 2):
        p, q = Vector(frm(f)), Vector(to(f))
        d = q - p
        t = min(1.0, max(0.0, (f - a + 1) / 3))
        for i, o in enumerate(O):
            on = a <= f <= z and (f * 2 + i * 3) % K < 2
            o.location, o.rotation_quaternion = p, d.to_track_quat("Z", "Y") @ Quaternion((0, 0, 1), f * 1.3 + i)
            o.scale = (r, r, d.length * t) if on else (0, 0, 0)
            for k in ("location", "rotation_quaternion", "scale"):
                o.keyframe_insert(k, frame=f)


def stream(name, frm, to, a, z, r, watts, s):
    """Fire thrown out of a hand: a tongue that widens and tears, yellow at its heart and red at its rags, running away from the hand; embers where it lands."""
    M = sys.modules["__main__"]
    O = []
    for i, (k, c0, c1, glow, lo) in enumerate(((1.0, "#FF8A24", "#D8240C", 1.5, 0.45), (0.50, "#FFD860", "#FF8A1C", 2.1, 0.40))):
        m = bpy.data.materials.new(f"b-stream-{name}-{i}")
        m.use_nodes = True
        kit.tryset(m, "surface_render_method", "BLENDED")
        Nn, L, node, F, ramp, mix = dress._n(m)
        Nn.clear()
        u = node("ShaderNodeAttribute")
        u.attribute_name = "along"
        run, live = node("ShaderNodeValue"), node("ShaderNodeValue")
        for f in range(a - 1, z + 4):
            run.outputs[0].default_value, live.outputs[0].default_value = -0.55 * (f - a), min(1.0, max(0.0, (z + 1 - f) / 4))
            run.outputs[0].keyframe_insert("default_value", frame=f)
            live.outputs[0].keyframe_insert("default_value", frame=f)
        q = node("ShaderNodeSeparateXYZ", ((0, node("ShaderNodeTexCoord").outputs["Object"]),)).outputs
        co = node("ShaderNodeCombineXYZ", (("X", q["X"]), ("Y", q["Y"]), ("Z", F("ADD", F("MULTIPLY", u.outputs["Fac"], 6.5), run.outputs[0]))))
        n = node("ShaderNodeTexNoise", (("Vector", co.outputs[0]), ("Scale", 1.9), ("Detail", 3.0), ("Distortion", 0.6))).outputs["Fac"]
        soft = F("POWER", F("SUBTRACT", 1.0, node("ShaderNodeLayerWeight", (("Blend", 0.35),)).outputs["Facing"]), 0.8)
        at_ = F("ADD", lo, F("MULTIPLY", u.outputs["Fac"], 0.06))
        on = F("MULTIPLY", F("MULTIPLY", ramp(F("SUBTRACT", n, at_), 0.0, 0.07), soft), live.outputs[0])
        e = node("ShaderNodeEmission", (("Color", mix(ramp(F("SUBTRACT", n, at_), 0.02, 0.16), kit.hexc(c1), kit.hexc(c0))), ("Strength", glow)))
        L.new(node("ShaderNodeMixShader", ((0, on), (1, node("ShaderNodeBsdfTransparent").outputs[0]), (2, e.outputs[0]))).outputs[0], node("ShaderNodeOutputMaterial").inputs[0])
        bm = bmesh.new()
        A = bm.verts.layers.float.new("along")
        R_ = []
        for j in range(25):
            t = j / 24
            w = (0.22 + 0.78 * t ** 0.8) * (1 + 0.10 * math.sin(9 * t + i))
            row = [bm.verts.new((w * math.cos(g), w * math.sin(g), t)) for g in (2 * math.pi * h / 20 for h in range(20))]
            for v in row:
                v[A] = t
            R_.append(row)
        for p, q_ in zip(R_, R_[1:]):
            for h in range(20):
                bm.faces.new((p[h], p[(h + 1) % 20], q_[(h + 1) % 20], q_[h]))
        o = W.obj(f"b-stream-{name}-{i}", bm, m, smooth=True)
        o.visible_shadow, o.rotation_mode = False, "QUATERNION"
        O.append((o, k))
    Ls = [W.light("POINT", (0, 0, 0), (0, 0, -1), "#FF8A30", 0.0, 0.12, f"b-stream-{name}-L{i}", False) for i in (0, 1)]
    for f in range(a - 1, z + 4):
        p, q = Vector(frm(min(f, z))), Vector(to(min(f, z)))
        d, go = q - p, min(1.0, max(0.0, (f - a + 1) / 4))
        for i, (o, k) in enumerate(O):
            rr = r * k * (1 + 0.10 * math.sin(f * 1.7 + i))
            o.location, o.rotation_quaternion, o.scale = p, d.to_track_quat("Z", "Y"), (rr, rr, d.length * go) if go and f <= z + 1 else (0, 0, 0)
            for c in ("location", "rotation_quaternion", "scale"):
                o.keyframe_insert(c, frame=f)
        for i, l in enumerate(Ls):
            l.location = p + d.normalized() * 0.15 if i == 0 else q - d.normalized() * 0.35
            l.data.energy = watts * (1 + 0.12 * math.sin(f * 2.1 + i)) * (1.0 if i else 0.4) if a <= f <= z and (i == 0 or go >= 1) else 0.0
            l.keyframe_insert("location", frame=f)
            l.data.keyframe_insert("energy", frame=f)
    for f in range(a + 3, z, 4):
        M.burst(f, tuple(to(f)), "spark", dict(s, a=a, b=z + 10), [], 0.35)


def step_hide(o, f):
    dset.step_(o, "hide_render", [(f - 3, True), (f, False)])


def spout(name, at_, a, z, s):
    """The water tank, holed: staves in, and a tongue of water that comes out over the roof."""
    M = sys.modules["__main__"]
    at_ = Vector(at_)
    rng, hole, ends = np.random.default_rng(4), bmesh.new(), bmesh.new()   # the hole itself: staves broken off at their own heights, black behind them, and the ends that stick out of it
    face = lambda dx, r=1.325: TANK[1] - math.sqrt(r * r - (at_.x + dx - TANK[0]) ** 2)
    w_ = 0.19
    for i in range(-2, 3):
        up, dn = 0.95 - 0.13 * i * i + rng.uniform(-0.12, 0.12), 0.34 - 0.03 * i * i + rng.uniform(-0.08, 0.08)
        x0, x1 = (i - 0.5) * w_, (i + 0.5) * w_
        sl = rng.uniform(-0.10, 0.10)
        hole.faces.new([hole.verts.new((at_.x + x, face(x), at_.z + z_)) for x, z_ in ((x0, -dn), (x1, -dn + sl), (x1, up + sl), (x0, up))])
        for z_, k in ((up, 1), (-dn, -1)):
            for j in (-1, 1):  # (splinters, not boxes: wide where they still hold, a point at the end, bent out at us)
                x, y_, tip = at_.x + (i + 0.25 * j) * w_, face((i + 0.25 * j) * w_), rng.uniform(0.14, 0.34)
                R_ = [Vector((x + e * w_ * 0.24, y_ + d, at_.z + z_ + 0.05 * k)) for e, d in ((-1, 0.0), (1, 0.0), (1, 0.05), (-1, 0.05))]
                v = [ends.verts.new(p) for p in R_ + [Vector((x + rng.uniform(-0.05, 0.05), y_ - 0.10 - 0.3 * tip, at_.z + z_ - k * tip))]]
                for f4 in ((0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (0, 1, 2, 3)):
                    ends.faces.new([v[n_] for n_ in f4])
    for o in (W.obj("b-hole-" + name, hole, mats.glow("t-hole", "#0C0810", 1.0)), W.obj("b-ends-" + name, ends, plainm("t-ends", "#8A5232", 0.7, noise=0.3, scale=6))):
        step_hide(o, a)
    m = bpy.data.materials.new("b-spout-" + name)
    m.use_nodes = True
    kit.tryset(m, "surface_render_method", "BLENDED")
    Nn, L, node, F, ramp, mix = dress._n(m)
    Nn.clear()
    u, v = (node("ShaderNodeAttribute") for _ in range(2))
    u.attribute_name, v.attribute_name = "along", "round"
    head, slip = node("ShaderNodeValue"), node("ShaderNodeValue")
    for f in range(a - 1, z + 2):
        head.outputs[0].default_value = 1 - (1 - min(1.0, max(0.0, (f - a) / 13))) ** 1.6
        slip.outputs[0].default_value = -0.11 * (f - a)
        head.outputs[0].keyframe_insert("default_value", frame=f)
        slip.outputs[0].keyframe_insert("default_value", frame=f)
    co = node("ShaderNodeCombineXYZ", (("X", F("MULTIPLY", v.outputs["Fac"], 3.0)), ("Y", F("ADD", F("MULTIPLY", u.outputs["Fac"], 2.4), slip.outputs[0]))))
    n = node("ShaderNodeTexNoise", (("Vector", co.outputs[0]), ("Scale", 2.3), ("Detail", 3.0))).outputs["Fac"]
    edge = F("ADD", head.outputs[0], F("MULTIPLY", F("SUBTRACT", n, 0.5), 0.35))
    on = ramp(F("SUBTRACT", edge, u.outputs["Fac"]), 0.0, 0.03)
    foam = ramp(n, 0.52, 0.60)
    bs = node("ShaderNodeBsdfPrincipled", (("Base Color", mix(foam, kit.hexc("#4C9AD8"), kit.hexc("#F0FAFF"))), ("Roughness", 0.12), ("Emission Color", mix(foam, kit.hexc("#3A7AC8"), kit.hexc("#E0F4FF"))), ("Emission Strength", 0.35)))
    L.new(node("ShaderNodeMixShader", ((0, F("MULTIPLY", on, F("ADD", 0.62, F("MULTIPLY", foam, 0.35)))), (1, node("ShaderNodeBsdfTransparent").outputs[0]), (2, bs.outputs[0]))).outputs[0], node("ShaderNodeOutputMaterial").inputs[0])
    bm = bmesh.new()
    A, B_ = bm.verts.layers.float.new("along"), bm.verts.layers.float.new("round")
    rings_, N_, K = [], 26, 18
    for i in range(N_ + 1):
        t = i / N_
        c = at_ + Vector((0.55 * t, -1.35 * t, -at_.z * 0.98 * t ** 2.0))
        rr = 0.34 + 0.20 * t + 0.30 * max(0.0, t - 0.8) * 5
        row = []
        for k in range(K):
            g = 2 * math.pi * k / K
            q = bm.verts.new(c + Vector((rr * math.cos(g) * (1 + 0.10 * math.sin(3 * g + 5 * t)), 0.55 * rr * math.sin(g) * (1 - 0.3 * t), 0.35 * rr * math.sin(g) * (1 - t))))
            q[A], q[B_] = t, math.sin(g)
            row.append(q)
        rings_.append(row)
    for p, q in zip(rings_, rings_[1:]):
        for k in range(K):
            bm.faces.new((p[k], p[(k + 1) % K], q[(k + 1) % K], q[k]))
    o = W.obj("b-spout-" + name, bm, m, smooth=True)
    o.visible_shadow = False
    for k, f in enumerate(range(a, min(z, a + 14), 3)):
        M.burst(f, tuple(at_ + Vector((0.1 * k, -0.15 * k, -0.2 * k))), "water", dict(s, a=a, b=z), [], 0.5)


MINE = ("bubble", "gates", "ray", "spout", "stream")


def fx(s):
    lights = {o for o in bpy.data.objects if o.type == "LIGHT"}
    _fx(s)
    for o in bpy.data.objects:  # (a lamp of magic has no picture of itself in the wet floor: it was a green dot on the slabs)
        if o.type == "LIGHT" and o not in lights:
            o.data.specular_factor = 0.0


def _fx(s):
    sign(s)
    wall(s)
    sky(s)
    mine = [e for e in s.get("fx", ()) if e["kind"] in MINE]
    for e in mine:
        k, a, z = e["kind"], e["a"], e["z"]
        if k == "bubble":
            bubble(e["name"], e["at"], e["r"], e["hits"], a, z, gone=e.get("gone"))
        elif k == "gates":
            gates(e["name"], dset.aim_(s, e["at"]), e["n"], a, z, e["fire"], e["r"])
        elif k == "ray":
            ray(e["name"], dset.aim_(s, e["frm"]), (lambda f, t=dset.aim_(s, e["to"]), o=Vector(e.get("off", (0, 0, 0))): Vector(t(f)) + o), a, z, e["r"], e["watts"], e.get("col", DOOM), e.get("threads", "#D8FFB8"))
        elif k == "stream":
            stream(e["name"], dset.aim_(s, e["frm"]), dset.aim_(s, e["to"]), a, z, e["r"], e["watts"], s)
        elif k == "spout":
            spout(e["name"], e["at"], a, z, s)
    vset.fx(dict(s, fx=[e for e in s.get("fx", ()) if e not in mine]))
