# The set of the look test: an open belfry on top of a sea cliff at sunset. Front of the set is -Y (the camera's side), the sun goes down
# behind it (+Y), so everybody has a warm edge and a cool face. Near: a broken pier, rope, a lantern. Middle: the round flagstone floor.
# Far: arches, the great bell, sea stacks, a lighthouse, cliffs, the sky.
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector, noise

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "lib")]
import kit
import mats
import sculpt as s
from cast import turned
from kit import hexc

DISK = "C:/YT channels/Stiix/rick-match/assets"
SUN = Vector((-0.16, 1.0, 0.17)).normalized()  # toward the sun
R0 = 5.4


def plain(me):
    """No creases and no wear on a mesh that was not sculpted (mats.paint reads these)."""
    for k, v in (("ao", 1.0), ("cav", 0.0), ("m", 0.0)):
        me.attributes.new(k, "FLOAT", "POINT").data.foreach_set("value", np.full(len(me.vertices), v, np.float32))


def obj(name, bm, m, smooth=False, bevel=0.0):
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    me.materials.append(m)
    plain(me)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    if bevel:
        b = o.modifiers.new("bevel", "BEVEL")
        b.width, b.segments, b.limit_method = bevel, 2, "ANGLE"
    if smooth or bevel:
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        if bevel:
            o.modifiers.new("wn", "WEIGHTED_NORMAL")
    return o


def stone(bm, at, size, rot=(0, 0, 0), rng=None, rough=0.02):
    """A block with its corners knocked about, added to bm."""
    r = bmesh.ops.create_cube(bm, size=1.0)
    M = Matrix.Translation(at) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal((*size, 1))
    for v in r["verts"]:
        v.co = M @ v.co + (Vector(rng.uniform(-rough, rough, 3)) if rng is not None else Vector())


def wedge(bm, r0, r1, a0, a1, z0, z1, n=4):
    ring = [(r0, a0 + (a1 - a0) * i / n) for i in range(n + 1)] + [(r1, a1 - (a1 - a0) * i / n) for i in range(n + 1)]
    if r0 < 0.01:
        ring = [(r1, a0 + (a1 - a0) * i / 24) for i in range(24)]
    lo = [bm.verts.new((r * math.cos(a), r * math.sin(a), z0)) for r, a in ring]
    hi = [bm.verts.new((r * math.cos(a), r * math.sin(a), z1)) for r, a in ring]
    k = len(ring)
    bm.faces.new(hi)
    for i in range(k):
        bm.faces.new((lo[i], lo[(i + 1) % k], hi[(i + 1) % k], hi[i]))


def gltf(name, at, scale, rot=0.0):
    d = os.path.join(DISK, name)
    f = [q for q in os.listdir(d) if q.endswith(".gltf")][0]
    was = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(d, f))
    new = [o for o in bpy.data.objects if o not in was]
    e = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(e)
    for o in new:
        if o.parent is None:
            o.parent = e
    e.location, e.scale, e.rotation_euler = at, (scale,) * 3, (0, 0, rot)
    return e


def ridge(name, x0, x1, y, h, seed, m, z=-45, depth=26, n=150):
    """A far cliff: a wall of rock with buttresses, flat on top."""
    bm = bmesh.new()
    rows = 34
    V = []
    for j in range(rows + 6):
        t = min(1.0, j / rows)
        row = []
        for i in range(n):
            u = i / (n - 1)
            x = x0 + (x1 - x0) * u
            top = h * (0.72 + 0.5 * noise.noise((x * 0.022, seed, 0.0))) * min(1, 6 * u, 6 * (1 - u)) ** 0.5
            p = Vector((x, y - depth * 0.35 * (1 - t) + 7 * noise.noise((x * 0.07, t * 0.8, seed)) + 2.4 * noise.noise((x * 0.26, t * 3.5, seed + 4)), z + top * t + 0.8 * noise.noise((x * 0.3, t * 5, seed + 9))))
            if j > rows:
                p.y += (j - rows) * depth * 0.3
                p.z += 0.8 * (j - rows) ** 0.5
            row.append(bm.verts.new(p))
        V.append(row)
    for a, b in zip(V, V[1:]):
        for i in range(n - 1):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    return obj(name, bm, m, smooth=True)


def light(kind, at, aim, col, watts, size=1.0, name="light", shadow=True):
    d = bpy.data.lights.new(name, kind)
    d.energy, d.color, d.use_shadow = watts, hexc(col)[:3], shadow
    if kind == "SUN":
        d.angle = size
    elif kind == "AREA":
        d.size = size
    else:
        d.shadow_soft_size = size
    o = bpy.data.objects.new(name, d)
    bpy.context.scene.collection.objects.link(o)
    o.location = at
    o.rotation_euler = (Vector(aim) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    return o


def build():
    sc = bpy.context.scene
    kit.S["sc"], kit.S["ph"] = sc, True
    kit.PH = DISK
    rng = np.random.default_rng(3)
    wall = kit.ph("wall", "castle_wall_slates", "#8E7C78", 0.7, 2.2, 0.85, 0.9)
    flag = kit.ph("flag", "castle_wall_slates", "#6F6A78", 0.55, 3.1, 0.62, 0.6)
    assert wall and flag, "a texture is missing on this disk"
    rock = kit.ph("rock", "cliff_side", "#7C6A74", 0.8, 14.0, 0.95, 1.0)
    far = kit.ph("rockfar", "cliff_side", "#8F7590", 0.45, 22.0, 1.0, 0.5)
    wood = kit.ph("beam", "rough_wood", "#6A4630", 0.8, 1.2, 0.8, 0.9) or mats.leather()
    dark = mats.paint("gap", "#2A2028", rough=1.0, bump=0)

    # the floor: rings of worn flags round a millstone, grit between them
    bm = bmesh.new()
    wedge(bm, 0, 0.62, 0, 2 * math.pi, -0.25, 0.0)
    r = 0.64
    while r < R0 + 0.55:
        w = rng.uniform(0.72, 0.92)
        n = max(5, round(2 * math.pi * (r + w / 2) / 1.05))
        a = rng.uniform(0, 1)
        cuts = np.cumsum(rng.uniform(0.75, 1.25, n))
        cuts = np.concatenate([[0], cuts / cuts[-1]]) * 2 * math.pi + a
        for a0, a1 in zip(cuts, cuts[1:]):
            g = 0.013 / (r + 0.3)
            wedge(bm, r, r + w - 0.022, a0 + g, a1 - g, -0.25, rng.uniform(-0.012, 0.0))
        r += w
    obj("floor-flags", bm, flag, bevel=0.018)
    bm = bmesh.new()
    wedge(bm, 0, R0 + 0.5, 0, 2 * math.pi, -0.4, -0.045)
    obj("floor-grit", bm, dark)
    bm = bmesh.new()  # the tower under it
    for j in range(14):
        n = 26
        for i in range(n):
            a = 2 * math.pi * (i + 0.5 * (j % 2)) / n
            stone(bm, ((R0 + 0.42) * math.cos(a), (R0 + 0.42) * math.sin(a), -0.55 - 0.62 * j), (0.8, 1.40, 0.60), (0, 0, a), rng, 0.03)
    obj("tower", bm, wall, bevel=0.03)

    # piers at 0, 60, 120, 180 degrees carry three arches; the front of the ring has fallen
    bm = bmesh.new()
    P = [Vector((R0 * math.cos(math.radians(a)), R0 * math.sin(math.radians(a)), 0)) for a in (0, 60, 120, 180)]
    top = 3.5
    for k, p in enumerate(P):
        yaw = math.radians((0, 60, 120, 180)[k])
        stone(bm, p + Vector((0, 0, 0.16)), (1.30, 1.30, 0.34), (0, 0, yaw), rng, 0.02)
        z = 0.33
        while z < top - 0.05:
            h = rng.uniform(0.36, 0.52)
            h = min(h, top - z)
            stone(bm, p + Vector((0, 0, z + h / 2)), (rng.uniform(0.96, 1.03), rng.uniform(0.96, 1.03), h - 0.014), (0, 0, yaw + rng.uniform(-0.015, 0.015)), rng, 0.012)
            z += h
        stone(bm, p + Vector((0, 0, top + 0.11)), (1.24, 1.24, 0.22), (0, 0, yaw), rng, 0.012)
    for p, q in zip(P, P[1:]):
        d = (q - p)
        L, u, yaw = d.length, d.normalized(), math.atan2(d.y, d.x)
        rad = L / 2 - 0.42
        c = (p + q) / 2 + Vector((0, 0, top + 0.22))
        n = 15
        for i in range(n):
            a = math.pi * (i + 0.5) / n
            m = c + u * (math.cos(a) * (rad + 0.31)) + Vector((0, 0, math.sin(a) * (rad + 0.31)))
            stone(bm, m, (0.64 if i != n // 2 else 0.86, 0.94, math.pi * (rad + 0.31) / n - 0.012), (0, 0, 0), None)
            vs = list(bm.verts)[-8:]
            M = Matrix.Translation(m) @ Euler((0, 0, yaw)).to_matrix().to_4x4() @ Matrix.Rotation(-a, 4, "Y") @ Matrix.Translation(-m)
            for v in vs:
                v.co = M @ v.co
        for j in range(5):  # the wall over the arch, broken off along its top
            zz = top + 0.22 + 0.45 * (j + 1.0) + rad * 0.42
            for i in range(9):
                x = (i - 4 + 0.5 * (j % 2)) * L / 8.4
                if math.hypot(x, zz - top - 0.22) < rad + 0.42 or abs(x) > L / 2 + 0.2 or zz > 7.15 + 0.35 * noise.noise((x, yaw, 3)):
                    continue
                stone(bm, (p + q) / 2 + u * x + Vector((0, 0, zz)), (L / 8.4 - 0.015, 0.82, 0.435), (0, 0, yaw), rng, 0.014)
        for j in range(2):  # the low wall in the opening
            for i in range(6):
                if j == 1 and (rng.random() < 0.30 or abs(yaw - math.pi) < 0.1):  # (low in the middle: the sea shows)
                    continue
                x = (i - 2.5 + 0.35 * j) * (L - 1.1) / 6
                stone(bm, (p + q) / 2 + u * x + Vector((0, 0, 0.21 + 0.40 * j)), ((L - 1.1) / 6 - 0.012, 0.46, 0.39), (0, 0, yaw), rng, 0.014)
    # near: the stump of the pier that fell, and its stones
    for z, w in ((0.17, 1.30), (0.55, 1.02), (0.98, 1.00)):
        stone(bm, (3.0, -4.35, z), (w, w, 0.36 if z < 0.3 else 0.41), (0, 0, 0.9 + z * 0.05), rng, 0.02)
    for at, sz, rot in (((2.05, -4.6, 0.19), (0.62, 0.45, 0.40), (0.1, 0.05, 0.4)), ((-3.6, -2.2, 0.21), (0.8, 0.5, 0.42), (0.0, 0.08, 1.1)), ((-3.1, -3.0, 0.15), (0.42, 0.38, 0.30), (0.2, 0.1, 2.0)), ((3.9, -1.9, 0.2), (0.7, 0.52, 0.4), (0.05, 0.1, 0.2)), ((3.55, -2.6, 0.13), (0.4, 0.3, 0.26), (0.1, 0.0, 1.0))):
        stone(bm, at, sz, rot, rng, 0.03)
    obj("ruin", bm, wall, bevel=0.028)

    # the great bell in the middle arch, on its beam
    c = (P[1] + P[2]) / 2
    zb = top + 0.95
    prof = [(0, 0.98), (0.07, 1.0), (0.17, 0.90), (0.36, 0.74), (0.70, 0.62), (1.10, 0.57), (1.32, 0.50), (1.46, 0.34), (1.50, 0.05)]
    pr = [(zb + z, r_) for z, r_ in prof]
    f = s.cut(0.01, turned(pr, (c.x, c.y)), turned([(z - 0.07, max(0.01, r_ - 0.075)) for z, r_ in pr], (c.x, c.y)))
    f = s.add(0.02, f, *[s.ring((c.x, c.y, zb + z), r_, 0.028) for z, r_ in ((0.08, 1.0), (0.30, 0.79), (0.36, 0.755), (1.12, 0.575), (1.18, 0.565))], s.cyl((c.x, c.y, zb + 1.62), 0.13, 0.16, 0.03), s.ell((c.x, c.y, zb + 0.02), 0.13), s.cap((c.x, c.y, zb), (c.x, c.y, zb + 1.3), 0.035))
    s.mesh("great-bell", f, (c.x - 1.1, c.y - 1.1, zb - 0.16), (c.x + 1.1, c.y + 1.1, zb + 1.85), 0.022, mats.bronze(), lambda x, y, z: s.bump(np.sin(5 * np.arctan2(y - c.y, x)) + 1.4 * (zb + 0.5 - z), 0.2, 1.1))
    bm = bmesh.new()
    stone(bm, (c.x, c.y, zb + 1.93), (4.6, 0.30, 0.34), (0, 0, 0), rng, 0.012)
    for sx in (1, -1):
        stone(bm, (c.x + sx * 0.36, c.y, zb + 1.70), (0.10, 0.42, 0.60), (0, 0, 0), rng, 0.006)
    obj("beam", bm, wood, bevel=0.02)

    # rope, a lantern that burns, a crate
    tw = lambda x, y, z: 0.007 * np.sin(24 * np.arctan2(y + 2.9, x - 2.15) + 90 * z)
    coil = s.push(s.add(0.003, *[s.ring((2.15, -2.9, 0.045 + 0.062 * i), 0.36 - 0.012 * i + 0.02 * (i % 2), 0.036) for i in range(4)]), tw)
    s.mesh("rope-coil", coil, (1.68, -3.38, -0.02), (2.62, -2.42, 0.32), 0.011, mats.rope())
    gltf("Lantern_01", (-3.0, -2.15, 0.0), 1.9, 0.6)
    gltf("wooden_crate_01", (-3.75, 0.4, 0.0), 0.95, 0.35)
    gltf("barrel_03", (4.15, 0.9, 0.0), 1.1, 0.2)
    lamp = light("POINT", (-3.0, -2.15, 0.36), (0, 0, 0), "#FF9A45", 55, 0.06, "lantern-light")
    fl = s.mesh("lantern-flame", s.add(0.02, s.ell((-3.0, -2.15, 0.31), 0.028), s.cap((-3.0, -2.15, 0.31), (-3.0, -2.15, 0.39), 0.022, 0.003)), (-3.06, -2.21, 0.26), (-2.94, -2.09, 0.42), 0.004, mats.glow("flame", "#FFB45A", 12.0))
    fl.visible_shadow = False

    # far: sea, stacks, cliffs, a lighthouse
    bpy.ops.mesh.primitive_plane_add(size=9000, location=(0, 4000, -45))
    sea = bpy.context.object
    sea.name = "sea"
    plain(sea.data)
    m = mats.paint("sea", "#1E4A5C", rough=0.22, grain=0.1, bump=0.0)
    N, L = m.node_tree.nodes, m.node_tree.links
    tc, mp, nz, bp = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeMapping"), N.new("ShaderNodeTexNoise"), N.new("ShaderNodeBump")
    mp.inputs["Scale"].default_value = (0.05, 0.16, 0.1)
    nz.inputs["Detail"].default_value = 5
    bp.inputs["Strength"].default_value, bp.inputs["Distance"].default_value = 0.6, 2.0
    L.new(tc.outputs["Object"], mp.inputs[0])
    L.new(mp.outputs[0], nz.inputs["Vector"])
    L.new(nz.outputs["Fac"], bp.inputs["Height"])
    L.new(bp.outputs[0], N["Principled BSDF"].inputs["Normal"])
    sea.data.materials.append(m)
    ridge("cliff-left", -190, -34, 120, 62, 2.0, rock)
    ridge("cliff-right", 46, 230, 165, 54, 7.0, rock)
    ridge("cliff-far", -260, 60, 330, 58, 12.0, far, n=110)
    for x, y, h, w, sd in ((-16, 118, 30, 9, 1), (24, 150, 40, 11, 5), (36, 140, 20, 8, 8)):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=40, radius1=w, radius2=w * 0.55, depth=h)
        bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > 1], cuts=22)
        for v in bm.verts:
            k = noise.noise((v.co.x * 0.16, v.co.y * 0.16, v.co.z * 0.10 + sd)) * 0.35 + noise.noise((v.co.x * 0.5, v.co.y * 0.5, v.co.z * 0.4 + sd)) * 0.12
            v.co.x, v.co.y = v.co.x * (1 + k), v.co.y * (1 + k)
            v.co += Vector((x, y, -45 + h / 2))
        obj("stack", bm, rock, smooth=True)
    bm = bmesh.new()
    for z0, z1, r0, r1 in ((0, 13, 2.3, 1.6), (13, 13.6, 2.3, 2.3), (13.6, 16, 1.1, 1.1), (16, 18, 1.6, 0.05)):
        bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=r0, radius2=r1, depth=z1 - z0, matrix=Matrix.Translation((24, 150, -5.5 + (z0 + z1) / 2)))
    obj("lighthouse", bm, mats.cream(), smooth=False)
    light("POINT", (24, 148, 9.4), (0, 0, 0), "#FFD08A", 6000, 0.6, "lighthouse-light", False)

    # the light: a low warm sun behind, a big soft key from the left, blue from the right, the sky for the rest
    light("SUN", (0, 0, 0), -SUN, "#FF9C55", 5.5, math.radians(1.5), "sun")
    light("AREA", (-5.0, -6.0, 5.2), (0, 0, 1.4), "#FFD2A6", 620, 3.6, "key")
    light("AREA", (6.5, -4.5, 3.0), (0, 0, 1.2), "#7FA6FF", 190, 4.5, "fill", False)
    ok = kit.hdri_sky("belfast_sunset", cam_k=0.8, light_k=0.55, sat=1.45, tint="#FFCFA6", sun_dir=(SUN.x, SUN.z, -SUN.y), drift=0.6, path=os.path.join(DISK, "dl_hdri", "belfast_sunset_4k.hdr"))
    print("SKY", ok)


def eevee(samples=32, scale=50):
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    ee = sc.eevee
    ee.taa_render_samples, ee.use_raytracing, ee.use_shadows = samples, True, True
    for k, v in (("shadow_ray_count", 2), ("shadow_step_count", 6), ("use_fast_gi", True), ("fast_gi_method", "GLOBAL_ILLUMINATION")):
        kit.tryset(ee, k, v)
    sc.view_settings.view_transform = "AgX"
    kit.tryset(sc.view_settings, "look", "AgX - Medium High Contrast")
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1080, 1920, scale
    sc.render.fps = 30
    sc.render.image_settings.file_format = "PNG"
