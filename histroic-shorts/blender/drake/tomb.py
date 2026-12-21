# The pit and the tomb of the Drake Short (first the look test's sample): a corridor floored with grey bricks between
# banks of rammed earth, laid in layers you can see; logs laid side by side across the banks for a roof (the real ones
# burned, so charred), broken where Drake came down; a shaft of night light through the hole; the clay soldiers four
# abreast; a crossbow in a niche in the bank; a channel of mercury across the floor.
# Blender axes (x across, y along the corridor, up), metres. Colours: umber earth, grey brick, charred timber, verdigris
# bronze, silver; the light a red flare against a cold moon. Drake's own cream and denim stay off the set.
import math, random
import bpy, bmesh
from mathutils import Matrix, Vector
import kit
import street as ST  # bx, obj, stones: the Pompeii set's helpers

CW, BW, TOP = 3.0, 1.8, 3.2                  # a corridor's width, a bank's, how high the banks stand
Y0, Y1 = -7.0, 30.0
HOLE = (2.3, 4.5)                            # where the roof is broken, along the corridor
NICHE = (0.35, 1.35, 0.95, 1.55, 0.6)        # the crossbow's niche in the left bank: y0, y1, z0, z1, depth
CHANNEL = (0.75, 1.45)                       # the mercury's channel across the floor: y0, y1
T = lambda x, y, z: (x, z, -y)               # Blender to the kit's axes


def materials():
    mt = kit.mat
    return dict(
        earth=[mt("tb-earth-a", "#6E5A48", rough=0.97, noise=0.55, bump=1.2, scale=1.6), mt("tb-earth-b", "#76624F", rough=0.97, noise=0.45, bump=1.0, scale=1.1),
               mt("tb-earth-c", "#5C4C3E", rough=0.97, noise=0.45, bump=1.0, scale=0.8)],
        brick=mt("tb-brick", "#686058", rough=0.9, noise=0.45, bump=0.4, scale=2.6), joint=mt("tb-joint", "#3E3832", rough=0.95),
        log=mt("tb-log", "#43342A", rough=0.85, noise=0.4, bump=0.6, scale=4.0), wood=mt("tb-wood", "#7A5A3C", rough=0.8, noise=0.3, bump=0.3, scale=3.0),
        bronze=mt("tb-bronze", "#72A88E", rough=0.55, metal=0.3, noise=0.35, scale=6.0), mercury=mt("tb-mercury", "#D8DCE4", rough=0.03, metal=1.0),
        stone=mt("tb-stone", "#615A52", rough=0.85, noise=0.3, bump=0.4, scale=2.0), hemp=mt("tb-hemp", "#B8A27A", rough=0.9, noise=0.2, scale=20),
        cover=mt("tb-cover", "#3A2E24", rough=0.97, noise=0.3, bump=0.4, scale=1.5))


def bricks(M, x0, x1, y0, y1, skip=()):
    """Grey bricks in rows across the corridor, every other row half a brick along, each sitting at its own height."""
    bm, g = bmesh.new(), random.Random(f"br{x0}")
    L, W, gap = 0.4, 0.2, 0.014
    j, y = 0, y0
    while y < y1:
        if not any(a - W < y < b for a, b in skip):
            x = x0 - (L / 2 if j % 2 else 0)
            while x < x1:
                a, b = max(x, x0), min(x + L, x1)
                if b - a > 0.05:
                    mt = Matrix.Translation(((a + b) / 2, y + W / 2, -0.04 + 0.016 * (g.random() - 0.5))) @ Matrix.Rotation(0.01 * (g.random() - 0.5), 4, "Z") @ Matrix.Diagonal((b - a - gap, W - gap, 0.08, 1))
                    bmesh.ops.create_cube(bm, size=1.0, matrix=mt)
                x += L
        y, j = y + W, j + 1
    return ST.obj("floor-bricks", bm, M["brick"])


def bank(M, xc, name, niche=None):
    """A bank of rammed earth, in one piece: one face of earth (as layers it read as planks); around a niche, three slabs."""
    cuts = [0.0, niche[2], niche[3], TOP] if niche else [0.0, TOP]
    m = M["earth"][0]
    for z0, z1 in zip(cuts, cuts[1:]):
        h = z1 - z0
        if not (niche and z0 == niche[2]):
            ST.bx(xc, (Y0 + Y1) / 2, z0 + h / 2, BW, Y1 - Y0, h, m, bevel=0.0, name=f"{name}-slab")
            continue
        y0, y1, _, _, dp = niche  # the niche: the slab stops either side of it and steps back behind it
        for a, b in ((Y0, y0), (y1, Y1)):
            ST.bx(xc, (a + b) / 2, z0 + h / 2, BW, b - a, h, m, bevel=0.0, name=f"{name}-slab")
        ST.bx(xc - dp / 2, (y0 + y1) / 2, z0 + h / 2, BW - dp, y1 - y0, h, m, bevel=0.0, name=f"{name}-slab")


def logs(M, xc, holes=()):
    """The roof: logs side by side across a corridor, resting on the two banks."""
    bm, g = bmesh.new(), random.Random(f"lg{xc}")
    y = Y0
    while y < Y1:
        r = 0.13 + 0.03 * g.random()
        if not any(a < y < b for a, b in holes):
            mt = Matrix.Translation((xc + 0.1 * (g.random() - 0.5), y, TOP + r + 0.02 * g.random())) @ Matrix.Rotation(0.03 * (g.random() - 0.5), 4, "Z") @ Matrix.Rotation(math.pi / 2, 4, "Y")
            bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=r, radius2=r * 0.92, depth=CW + 2 * BW * 0.7, matrix=mt)
        y += 2 * r + 0.012
    return ST.obj("roof-logs", bm, M["log"], smooth=True)


def crossbow(M, at, yaw):
    """A crossbow pointing along +x when yaw is 0: a wooden stock, the bow across its nose, the string drawn back to the
    bronze trigger, a bolt with a bronze head laid in the groove."""
    e = bpy.data.objects.new("crossbow", None)
    kit._link(e, None)
    wood, bronze, hemp = M["wood"], M["bronze"], M["hemp"]
    kit.box(T(0, 0, 0), (0.78, 0.07, 0.07), wood, parent=e, bevel=0.012, name="cb-stock")
    kit.box(T(-0.42, 0, -0.03), (0.16, 0.12, 0.08), wood, parent=e, bevel=0.02, name="cb-butt")
    P = [(0.22, -0.52), (0.31, -0.27), (0.35, 0.0), (0.31, 0.27), (0.22, 0.52)]
    for k, ((x0, y0), (x1, y1)) in enumerate(zip(P, P[1:])):
        r0, r1 = (0.014, 0.022) if k < 2 else (0.022, 0.014)
        bm = bmesh.new()
        d = Vector((x1 - x0, y1 - y0, 0))
        mt = Matrix.Translation(((x0 + x1) / 2, (y0 + y1) / 2, 0.035)) @ d.to_track_quat("Z", "X").to_matrix().to_4x4()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=r0, radius2=r1, depth=d.length + 0.01, matrix=mt)
        kit.mesh_obj("cb-bow", bm, wood, parent=e, smooth=True)
    for sy in (-1, 1):  # the string, thick enough to read (a hair-thin line crawls)
        a, b = Vector((0.22, sy * 0.52, 0.035)), Vector((-0.06, 0.0, 0.045))
        bm = bmesh.new()
        mt = Matrix.Translation((a + b) / 2) @ (b - a).to_track_quat("Z", "X").to_matrix().to_4x4()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=0.007, radius2=0.007, depth=(b - a).length, matrix=mt)
        kit.mesh_obj("cb-string", bm, hemp, parent=e, smooth=True)
    kit.box(T(-0.08, 0, -0.06), (0.1, 0.05, 0.13), bronze, parent=e, bevel=0.01, name="cb-trigger")
    kit.cyl(T(0.2, 0, 0.055), 0.008, 0.56, wood, rot=(0, 0, math.pi / 2), parent=e, seg=8, name="cb-bolt")
    kit.cyl(T(0.52, 0, 0.055), 0.02, 0.08, bronze, rot=(0, 0, -math.pi / 2), parent=e, seg=3, r2=0.0, name="cb-head")
    e.location, e.rotation_euler = at, (0, 0, math.radians(yaw))
    return e


def build():
    M = materials()
    half = CW / 2
    bricks(M, -half, half, Y0, Y1, skip=(CHANNEL,))
    ST.bx(0, (Y0 + Y1) / 2, -0.09, 3 * CW + 4 * BW, Y1 - Y0, 0.1, M["joint"], bevel=0, name="floor-bed")
    for sx in (-1, 1):  # the corridors on either side, seen past the banks
        ST.bx(sx * (CW + BW), (Y0 + Y1) / 2, -0.02, CW, Y1 - Y0, 0.04, M["brick"], bevel=0, name="floor-side")
        bank(M, sx * (half + BW / 2), f"bank{sx}", NICHE if sx < 0 else None)
        bank(M, sx * (1.5 * CW + 1.5 * BW), f"outer{sx}")
        logs(M, sx * (CW + BW))
    logs(M, 0.0, holes=(HOLE,))
    # what lies over the logs: mats and earth, the hole Drake broke open going up through them
    for x, y0, y1, w in ((0, Y0, HOLE[0] + 0.1, 30), (0, HOLE[1] - 0.1, Y1, 30), (-8.2, HOLE[0], HOLE[1], 15.4), (8.0, HOLE[0], HOLE[1], 15.0)):
        ST.bx(x, (y0 + y1) / 2, TOP + 1.6, w, y1 - y0, 2.4, M["cover"], bevel=0, name="roof-cover")
    g = random.Random("broken")
    for sx, y, drop in ((-1, HOLE[0] + 0.2, 1.3), (1, HOLE[1] - 0.22, 0.9)):  # two logs snapped in the middle, hanging in
        a, b = Vector((sx * (half + 0.6), y, TOP + 0.15)), Vector((sx * 0.25, y + 0.15 * sx, TOP + 0.15 - drop))
        bm = bmesh.new()
        mt = Matrix.Translation((a + b) / 2) @ (b - a).to_track_quat("Z", "X").to_matrix().to_4x4()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=0.15, radius2=0.13, depth=(b - a).length, matrix=mt)
        for v in bm.verts:  # a splintered end
            if (v.co - b).length < 0.2:
                v.co += Vector((0, 0, 0.06 * (g.random() - 0.5))) + (b - a).normalized() * 0.08 * g.random()
        ST.obj("roof-broken", bm, M["log"], smooth=True)
    # what came down with him: earth and splinters under the hole
    ST.stones("floor-fallen", 140, lambda i, R: Vector(((R("x") - 0.5) * 2.2, (HOLE[0] + HOLE[1]) / 2 + (R("y") - 0.5) * 2.0, 0.02)) if (R("x") - 0.5) ** 2 + (R("y") - 0.5) ** 2 < 0.25 else None, (0.04, 0.22), M["cover"], seed="fall", squash=0.5)
    for k, (x, y, yaw, ln) in enumerate(((-0.8, 2.9, 0.6, 0.7), (0.9, 4.1, -0.3, 0.5), (0.6, 2.5, 1.9, 0.4))):
        ST.bx(x, y, 0.05, 0.09, ln, 0.07, M["log"], yaw=yaw, bevel=0.02, name="floor-splinter")
    # the channel of mercury, lined with stone, across the floor
    y0, y1 = CHANNEL
    ST.bx(0, (y0 + y1) / 2, -0.24, CW, y1 - y0, 0.06, M["stone"], bevel=0, name="channel-bed")
    for y in (y0 + 0.06, y1 - 0.06):
        ST.bx(0, y, -0.12, CW, 0.12, 0.26, M["stone"], bevel=0.02, name="channel-kerb")
    ST.bx(0, (y0 + y1) / 2, -0.07, CW, y1 - y0 - 0.22, 0.02, M["mercury"], bevel=0, name="channel-mercury")
    # the niche: a timber frame round it, the crossbow inside aimed across the corridor
    ny0, ny1, nz0, nz1, dp = NICHE
    for y in (ny0 - 0.05, ny1 + 0.05):
        ST.bx(-half + 0.04, y, (nz0 + nz1) / 2, 0.12, 0.1, nz1 - nz0 + 0.1, M["wood"], bevel=0.015, name="niche-post")
    ST.bx(-half + 0.04, (ny0 + ny1) / 2, nz1 + 0.07, 0.14, ny1 - ny0 + 0.3, 0.12, M["wood"], bevel=0.015, name="niche-lintel")
    ST.bx(-half - dp / 2 + 0.02, (ny0 + ny1) / 2, nz0 + 0.02, dp, ny1 - ny0, 0.04, M["wood"], bevel=0.01, name="niche-sill")
    crossbow(M, Vector((-half - 0.08, (ny0 + ny1) / 2, nz0 + 0.14)), -12)
    # a second flare he dropped by the niche, still burning on the bricks
    fl = ST.bx(-1.05, 0.75, 0.03, 0.035, 0.2, 0.035, kit.mat("tb-flare", "#B8322A", rough=0.6), yaw=0.5, bevel=0.01, name="floor-flare")
    kit.cyl(T(-1.05 - 0.05, 0.75 - 0.09, 0.03), 0.02, 0.06, kit.emissive("tb-flame", "#FF6A40", 30.0), rot=(math.pi / 2, 0, 0.5), seg=10, name="floor-flare-burn")
    kit.light("POINT", T(-1.1, 0.66, 0.3), "#FF8C5A", 55, size=0.03, name="floor-flare-light")
    return M


def light(flare_at=None):
    """Night: a cold moon down the hole (a shaft in the dust), a little cold fill so nothing goes dead black; the
    warm-red key is the flare in Drake's hand (built with him)."""
    kit.sky("#141824", "#0C0F18", "#06080C", strength=0.6)
    kit.light("SPOT", T(0.1, 3.5, 12.0), "#9DB4EC", 9000, size=0.5, aim=T(0.0, 3.6, 0.0), spot=24, name="moon-shaft")
    kit.sun((0.3, -0.6, -1.0), "#4C5C88", 0.35, angle=20, shadow=False)
    kit.light("POINT", T(0.0, 9.0, 2.6), "#C08868", 14, size=1.0, name="fill-army", shadow=False)
    kit.haze(T(0, (Y0 + Y1) / 2, 1.7), (CW + 2 * BW, 3.4, Y1 - Y0), "#8C92A2", 0.06, anis=0.1)
    kit.haze(T(0, (HOLE[0] + HOLE[1]) / 2, TOP + 4.5), (CW, 9.0, HOLE[1] - HOLE[0]), "#8C92A2", 0.25, anis=0.1)
