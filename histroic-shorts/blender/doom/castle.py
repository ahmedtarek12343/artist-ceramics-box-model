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
