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
NICHE = (0.24, 1.46, 0.95, 1.57, 1.05)       # the crossbow's niche in the left bank: y0, y1, z0, z1, depth
LOOSE = (4.62, 14.0)                          # the stretch of roof that comes down
BOW_IN = Vector((-2.0, 0.85, 1.24))           # the crossbow at rest, all of it inside the wall
SHUT_Z = (NICHE[2] + NICHE[3]) / 2           # the middle of the slab that closes the niche
PLATE = (0.02, 1.66)                         # the stone that sinks under his boot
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
        **{"plate-stone": mt("tb-plate", "#A39A86", rough=0.85, noise=0.25, bump=0.3, scale=2.5)},
        stone=mt("tb-stone", "#615A52", rough=0.85, noise=0.3, bump=0.4, scale=2.0), hemp=mt("tb-hemp", "#B8A27A", rough=0.9, noise=0.2, scale=20), feather=mt("tb-feather", "#B8443A", rough=0.9),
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


def prism(name, secs, m, parent=None, bevel=0.008):
    """A bar along +x with a changing cross-section: secs [(x, half width in y, z bottom, z top)]."""
    bm = bmesh.new()
    rings = [[bm.verts.new((x, sy * w, z)) for sy, z in ((-1, z0), (1, z0), (1, z1), (-1, z1))] for x, w, z0, z1 in secs]
    for r, q in zip(rings, rings[1:]):
        for i in range(4):
            bm.faces.new((r[i], q[i], q[(i + 1) % 4], r[(i + 1) % 4]))
    bm.faces.new(rings[0]); bm.faces.new(rings[-1][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return kit.mesh_obj(name, bm, m, parent=parent, bevel=bevel)


def tube(name, pts, m, parent=None, seg=10, flat=1.0):
    """A round bar through pts [(x, y, z, radius)]; flat squashes it across x (a bow's limb is a slat)."""
    bm, rings = bmesh.new(), []
    P = [Vector(q[:3]) for q in pts]
    for i, q in enumerate(pts):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        u = Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((1, 0, 0))
        v = d.cross(u).normalized()
        u = v.cross(d)
        rings.append([bm.verts.new(P[i] + q[3] * (math.cos(t) * v * flat + math.sin(t) * u)) for t in (2 * math.pi * k / seg for k in range(seg))])
    for r, q in zip(rings, rings[1:]):
        for i in range(seg):
            bm.faces.new((r[i], r[(i + 1) % seg], q[(i + 1) % seg], q[i]))
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return kit.mesh_obj(name, bm, m, parent=parent, smooth=True)


BOW_AT, TIP, NUT = Vector((0.27, 0, 0.01)), Vector((-0.17, 0.52, 0.02)), Vector((-0.07, 0, 0.05))  # in the crossbow's own axes


def crossbow(M, at, yaw):
    """A Qin crossbow pointing along +x when yaw is 0: a long shaped stock, a slatted bow lashed across its nose, the
    string drawn back to a bronze lock, a bolt with a bronze head in the groove. Its two limbs, the two halves of the
    string, the trigger and the bolt are parts of their own: the shot breaks it. Returns them by name."""
    def empty(name, loc=(0, 0, 0), parent=None):
        o = bpy.data.objects.new(name, None)
        kit._link(o, parent)
        o.location = loc
        return o
    e = empty("crossbow")
    wood, bronze, hemp = M["wood"], M["bronze"], M["hemp"]
    prism("cb-stock", [(-0.5, 0.02, -0.06, 0.0), (-0.45, 0.032, -0.085, 0.02), (-0.36, 0.028, -0.05, 0.024), (-0.16, 0.034, -0.045, 0.028), (0.06, 0.032, -0.038, 0.028), (0.27, 0.03, -0.034, 0.028), (0.35, 0.022, -0.02, 0.02)], wood, e)
    for sy in (-1, 1):  # the groove the bolt lies in
        kit.box(T(0.12, sy * 0.017, 0.034), (0.4, 0.014, 0.012), wood, parent=e, bevel=0.004, name="cb-rail")
    kit.box(T(-0.08, 0, -0.005), (0.12, 0.078, 0.06), bronze, parent=e, bevel=0.01, name="cb-lock")
    kit.box(T(-0.09, 0, 0.055), (0.03, 0.036, 0.07), bronze, parent=e, bevel=0.008, name="cb-nut")
    lever = empty("cb-lever", (-0.07, 0, -0.04), e)
    tube("cb-trigger", [(0, 0, 0.0, 0.012), (0.006, 0, -0.04, 0.011), (0.0, 0, -0.08, 0.01), (-0.02, 0, -0.11, 0.009)], bronze, lever)
    limbs, strings = {}, {}
    for side, sy in (("a", 1), ("b", -1)):
        pv = empty(f"cb-limb-{side}", BOW_AT, e)
        tube(f"cb-bow-{side}", [(TIP.x * u ** 1.7, sy * TIP.y * u, TIP.z * u, 0.03 - 0.016 * u) for u in (i / 9 for i in range(10))], wood, pv, flat=0.55)
        for u in (0.12, 0.45, 0.72):  # bound with hemp
            q = Vector((TIP.x * u ** 1.7, sy * TIP.y * u, TIP.z * u))
            kit.cyl(T(*q), 0.034 - 0.015 * u, 0.045, hemp, rot=(math.pi / 2, 0, 0), parent=pv, seg=12, name="cb-bind")
        limbs[side] = pv
        a = BOW_AT + Vector((TIP.x, sy * TIP.y, TIP.z))
        so = empty(f"cb-string-{side}", a, e)
        so.rotation_mode = "QUATERNION"
        so.rotation_quaternion = (NUT - a).to_track_quat("X", "Z")
        tube(f"cb-cord-{side}", [(0, 0, 0, 0.0075), ((NUT - a).length, 0, 0, 0.0075)], hemp, so, seg=8)
        strings[side] = so
    for sy in (-1, 1):  # lashed across the nose
        kit.cyl(T(BOW_AT.x, sy * 0.036, 0.0), 0.046, 0.022, hemp, rot=(math.pi / 2, 0, 0), parent=e, seg=14, name="cb-lash")
    bolt = empty("cb-bolt", (0.18, 0, 0.052), e)  # its middle
    tube("cb-shaft", [(-0.23, 0, 0, 0.0085), (0.23, 0, 0, 0.0085)], wood, bolt, seg=8)
    kit.cyl(T(0.27, 0, 0), 0.02, 0.09, bronze, rot=(0, 0, -math.pi / 2), parent=bolt, seg=3, r2=0.001, name="cb-head")
    for r in (0.6, -0.6):
        kit.box(T(-0.18, 0, 0.0), (0.09, 0.045, 0.004), hemp, rot=(r, 0, 0), parent=bolt, bevel=0, name="cb-feather")
    e.location, e.rotation_euler = at, (0, 0, math.radians(yaw))
    return dict(root=e, limbs=limbs, strings=strings, lever=lever, bolt=bolt)


def loose_bolt(M, name):
    """One bolt, its origin in its middle, pointing along +x."""
    e = bpy.data.objects.new(name, None)
    kit._link(e, None)
    tube(name + "-shaft", [(-0.23, 0, 0, 0.0095), (0.23, 0, 0, 0.0095)], M["wood"], e, seg=8)
    kit.cyl(T(0.27, 0, 0), 0.022, 0.09, M["bronze"], rot=(0, 0, -math.pi / 2), parent=e, seg=3, r2=0.001, name=name + "-head")
    for r in (0.6, -0.6):
        kit.box(T(-0.18, 0, 0.0), (0.1, 0.06, 0.005), M["feather"], rot=(r, 0, 0), parent=e, bevel=0, name=name + "-feather")
    return e


def build(channel=False, floor_flare=False):
    M = materials()
    half = CW / 2
    bricks(M, -half, half, Y0, Y1, skip=(CHANNEL,) if channel else ())
    ST.bx(0, (Y0 + Y1) / 2, -0.09, 3 * CW + 4 * BW, Y1 - Y0, 0.1, M["joint"], bevel=0, name="floor-bed")
    for sx in (-1, 1):  # the corridors on either side, seen past the banks
        ST.bx(sx * (CW + BW), (Y0 + Y1) / 2, -0.02, CW, Y1 - Y0, 0.04, M["brick"], bevel=0, name="floor-side")
        bank(M, sx * (half + BW / 2), f"bank{sx}", NICHE if sx < 0 else None)
        bank(M, sx * (1.5 * CW + 1.5 * BW), f"outer{sx}")
        logs(M, sx * (CW + BW))
    logs(M, 0.0, holes=(HOLE, LOOSE))
    # the logs that come down in the end: each one already cracked through the middle, its two halves a hair apart
    g, y = random.Random("loose"), LOOSE[0] + 0.15
    M["loose"] = []
    while y < LOOSE[1]:
        r = 0.135 + 0.025 * g.random()
        for sx in (-1, 1):
            n, L = 12, half + BW * 0.55
            o = tube(f"loose-log-{len(M['loose'])}", [(-L / 2, 0, 0, r), (L / 2 - 0.12, 0, 0, r * 0.97), (L / 2 - 0.02, 0.02, 0.03, r * 0.6), (L / 2 + 0.03, -0.03, -0.04, r * 0.12)], M["log"], seg=n)
            M["loose"].append((o, Vector((-sx * L / 2, y, TOP + r)), 0.0 if sx > 0 else math.pi, sx, r))
            o.location, o.rotation_euler = M["loose"][-1][1], (0, 0, M["loose"][-1][2])
        y += 2 * r + 0.012
    M["plate"] = ST.bx(PLATE[0], PLATE[1], 0.012, 0.56, 0.42, 0.05, M["plate-stone"], bevel=0.012, name="floor-plate")  # the stone that gives
    # what lies over the logs: mats and earth, the hole Drake broke open going up through them
    for x, y0, y1, w in ((0, Y0, HOLE[0] + 0.1, 30), (0, HOLE[1] - 0.1, Y1, 30), (-8.575, HOLE[0], HOLE[1], 14.65), (8.0, HOLE[0], HOLE[1], 15.0)):
        ST.bx(x, (y0 + y1) / 2, TOP + 1.6, w, y1 - y0, 2.4, M["cover"], bevel=0, name="roof-cover")
    g = random.Random("broken")
    for sx, y, drop in ((-1, HOLE[0] + 0.12, 0.5), (1, HOLE[1] - 0.12, 0.35)):  # two logs snapped in the middle, hanging in
        a, b = Vector((sx * (half + 0.6), y, TOP + 0.15)), Vector((sx * (1.15 if sx < 0 else 1.28), y + 0.1 * sx, TOP + 0.15 - drop))
        bm = bmesh.new()
        mt = Matrix.Translation((a + b) / 2) @ (b - a).to_track_quat("Z", "X").to_matrix().to_4x4()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=0.15, radius2=0.13, depth=(b - a).length, matrix=mt)
        for v in bm.verts:  # a splintered end
            if (v.co - b).length < 0.2:
                v.co += Vector((0, 0, 0.06 * (g.random() - 0.5))) + (b - a).normalized() * 0.08 * g.random()
        ST.obj("roof-broken", bm, M["log"], smooth=True)
    # what came down with him: earth and splinters under the hole
    ST.stones("floor-fallen", 140, lambda i, R: Vector(((R("x") - 0.5) * 2.2, (HOLE[0] + HOLE[1]) / 2 + (R("y") - 0.5) * 2.0, 0.02)) if (R("x") - 0.5) ** 2 + (R("y") - 0.5) ** 2 < 0.25 else None, (0.04, 0.15), M["cover"], seed="fall", squash=0.5)
    for k, (x, y, yaw, ln) in enumerate(((-0.8, 2.9, 0.6, 0.7), (0.9, 4.1, -0.3, 0.5), (0.6, 2.5, 1.9, 0.4))):
        ST.bx(x, y, 0.05, 0.09, ln, 0.07, M["log"], yaw=yaw, bevel=0.02, name="floor-splinter")
    if channel:  # a channel of mercury, lined with stone, across the floor (the look test's; the film keeps it for the hall)
        y0, y1 = CHANNEL
        ST.bx(0, (y0 + y1) / 2, -0.24, CW, y1 - y0, 0.06, M["stone"], bevel=0, name="channel-bed")
        for y in (y0 + 0.06, y1 - 0.06):
            ST.bx(0, y, -0.12, CW, 0.12, 0.26, M["stone"], bevel=0.02, name="channel-kerb")
        ST.bx(0, (y0 + y1) / 2, -0.07, CW, y1 - y0 - 0.22, 0.02, M["mercury"], bevel=0, name="channel-mercury")
    # the niche: a timber frame round it, the crossbow inside aimed across the corridor
    ny0, ny1, nz0, nz1, dp = NICHE
    for y in (ny0 - 0.05, ny1 + 0.05):
        ST.bx(-half + 0.04, y - 0.02 * (1 if y < 0.8 else -1), (nz0 + nz1) / 2, 0.12, 0.1, nz1 - nz0 + 0.1, M["wood"], bevel=0.015, name="niche-post")
    ST.bx(-half + 0.04, (ny0 + ny1) / 2, nz1 + 0.07, 0.14, ny1 - ny0 + 0.3, 0.12, M["wood"], bevel=0.015, name="niche-lintel")
    ST.bx(-half - dp / 2 + 0.02, (ny0 + ny1) / 2, nz0 + 0.02, dp, ny1 - ny0, 0.04, M["wood"], bevel=0.01, name="niche-sill")
    M["crossbow"] = crossbow(M, BOW_IN, 0)
    # it rides on a bronze arm that slides out of the wall, on a swivel; a slab of the wall's own earth hides it until it drops
    arm_ = bpy.data.objects.new("bow-arm", None)
    kit._link(arm_, None)
    arm_.location = BOW_IN
    ST.bx(-0.72, 0, -0.17, 1.5, 0.07, 0.07, M["bronze"], bevel=0.012, name="bow-arm-bar", parent=arm_)
    kit.cyl(T(0, 0, -0.12), 0.045, 0.13, M["bronze"], parent=arm_, seg=18, bevel=0.008, name="bow-arm-swivel")
    kit.cyl(T(0, 0, -0.195), 0.075, 0.05, M["bronze"], parent=arm_, seg=18, bevel=0.01, name="bow-arm-collar")
    M["arm"] = arm_
    M["shutter"] = ST.bx(-half + 0.035, (ny0 + ny1) / 2, SHUT_Z, 0.07, ny1 - ny0 + 0.04, nz1 - nz0 + 0.02, M["stone"], bevel=0.012, name="niche-shutter")
    if floor_flare:  # a second flare he dropped by the niche, still burning on the bricks (the look test's)
        ST.bx(-1.05, 0.75, 0.03, 0.035, 0.2, 0.035, kit.mat("tb-flare", "#B8322A", rough=0.6), yaw=0.5, bevel=0.01, name="floor-flare")
        kit.cyl(T(-1.05 - 0.05, 0.75 - 0.09, 0.03), 0.02, 0.06, kit.emissive("tb-flame", "#FF6A40", 30.0), rot=(math.pi / 2, 0, 0.5), seg=10, name="floor-flare-burn")
        kit.light("POINT", T(-1.1, 0.66, 0.3), "#FF8C5A", 55, size=0.03, name="floor-flare-light")
    return M


def rope(M, x, y, top=TOP + 3.0):
    """The rope he came down: from up through the hole to the bricks, and the end of it lying along the floor."""
    kit.cyl(T(x, y, top / 2), 0.017, top, M["hemp"], seg=10, name="rope")
    kit.cyl(T(x - 0.2, y - 0.36, 0.017), 0.017, 0.8, M["hemp"], rot=(math.pi / 2, 0, -0.45), seg=10, name="rope-end")


def light(flare_at=None):
    """Night: a cold moon down the hole (a shaft in the dust), a little cold fill so nothing goes dead black; the
    warm-red key is the flare in Drake's hand (built with him)."""
    kit.sky("#141824", "#0C0F18", "#06080C", strength=0.6)
    kit.light("SPOT", T(0.1, 3.5, 12.0), "#9DB4EC", 9000, size=0.5, aim=T(0.0, 3.6, 0.0), spot=24, name="moon-shaft")
    kit.sun((0.3, -0.6, -1.0), "#5A6C9C", 0.8, angle=20, shadow=False)
    kit.light("POINT", T(0.0, 9.0, 2.6), "#C08868", 30, size=1.0, name="fill-army", shadow=False)
    kit.haze(T(0, (Y0 + Y1) / 2, 1.7), (CW + 2 * BW, 3.4, Y1 - Y0), "#8C92A2", 0.06, anis=0.1)
    kit.haze(T(0, (HOLE[0] + HOLE[1]) / 2, TOP + 4.5), (CW, 9.0, HOLE[1] - HOLE[0]), "#8C92A2", 0.25, anis=0.1)
