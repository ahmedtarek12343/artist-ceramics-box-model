# Coast City after it was wiped out: a crater where the city stood, seen from the end of the road that used to run
# into it. Ash daylight: pale dusty sky, grey ground, the one colour is what Hal's ring makes. build() makes the place;
# city() makes the towers of green light (the shot raises them). Written in Blender axes (x, y, up), metres: Hal
# stands at the origin and looks along FWD, out over the crater.
import math
import bpy
from mathutils import Vector
import kit
import halcommon as H

YAW = -128.7  # the way the road runs (a character's yaw): the film's camera lives on the -Y side, behind his left shoulder
FWD = Vector((math.sin(math.radians(YAW)), -math.cos(math.radians(YAW)), 0.0))
LEFT = Vector((-FWD.y, FWD.x, 0.0))
CEN, RIM = FWD * 38.0, 36.5  # the crater's middle and its edge: the road is cut off 1.5 m in front of him
PROFILE = [(0.0, -9.0), (12.0, -8.4), (24.0, -6.0), (32.0, -2.6), (35.6, -0.5), (RIM, 0.0), (300.0, 0.0)]
RY = math.radians(YAW + 180)
ROAD_ROT = (0, RY, 0)  # a kit box's depth along FWD


def T(p, z=0.0):
    """Blender (x, y) + height -> the kit's three.js axes."""
    return (p[0], z, -p[1])


def on(d, side=0.0):
    """d metres down the road from him (+ toward the crater), `side` metres to the left of it."""
    return FWD * d + LEFT * side


def depth(p):
    r = (Vector((p[0], p[1], 0)) - CEN).length
    for (r0, z0), (r1, z1) in zip(PROFILE, PROFILE[1:]):
        if r <= r1:
            return z0 + (z1 - z0) * (r - r0) / (r1 - r0)
    return 0.0


def build():
    ash = kit.mat("cc-ash", "#7A746C", rough=0.9, noise=0.3, bump=0.5, scale=0.35)
    ash_d = kit.mat("cc-ash-d", "#4E4A46", rough=0.9, noise=0.3, bump=0.4, scale=0.8)
    tar = kit.mat("cc-road", "#3A3A40", rough=0.85, noise=0.2, bump=0.3, scale=1.5)
    paint = kit.mat("cc-paint", "#C8C0A8", rough=0.8, noise=0.25, scale=4.0)
    steel = kit.mat("cc-steel", "#8A8E94", rough=0.5, metal=0.7, noise=0.2, scale=3.0)
    rust = kit.mat("cc-rust", "#6A4A3A", rough=0.8, metal=0.3, noise=0.3, scale=5.0)
    conc = kit.mat("cc-concrete", "#9A948A", rough=0.85, noise=0.25, bump=0.4, scale=1.2)
    dark = kit.mat("cc-window", "#1E2024", rough=0.4)
    sign = kit.mat("cc-sign", "#1E6A44", rough=0.6, noise=0.15, scale=3.0)
    white = kit.mat("cc-white", "#E4E2D8", rough=0.7)
    hill = kit.mat("cc-hill", "#6C6A70", rough=0.9, noise=0.25, scale=0.05)
    sea = kit.mat("cc-sea", "#6E8090", rough=0.25, metal=0.2)
    # the ground and the bowl, turned round the crater's middle
    kit.lathe(T(CEN), PROFILE, ash, seg=128, name="ground")
    for i in range(7):  # darker rings of scorched earth inside the bowl
        r = 8 + 4.2 * i
        z = depth(CEN + Vector((r, 0, 0)))
        z1 = depth(CEN + Vector((r + 0.8, 0, 0)))
        kit.lathe(T(CEN), [(r, z + 0.03), (r + 0.8, z1 + 0.03), (r + 0.8, z1 - 0.2), (r, z - 0.2)], ash_d, seg=96, name="ground-scorch")
    # the road: runs up behind him and stops at the edge, its last slabs broken and tipped into the bowl
    kit.box(T(on(-29.0), 0.03), (7.0, 0.1, 60.0), tar, rot=ROAD_ROT, bevel=0.02, name="road")
    for i in range(12):
        kit.box(T(on(-3.5 - 4.6 * i), 0.085), (0.16, 0.012, 2.2), paint, rot=ROAD_ROT, bevel=0.004, name="road-dash")
    for s in (-1, 1):
        kit.box(T(on(-29.0, s * 3.15), 0.084), (0.14, 0.012, 60.0), paint, rot=ROAD_ROT, bevel=0.004, name="road-line")
        kit.box(T(on(-29.0, s * 3.75), 0.1), (0.5, 0.24, 60.0), conc, rot=ROAD_ROT, bevel=0.04, name="kerb")
    for i, (d, sd, w, dp, tip, roll) in enumerate(((1.9, -1.9, 2.6, 2.4, -24, 6), (2.2, 1.6, 3.0, 2.0, -34, -8), (3.6, 0.2, 2.2, 1.8, -52, 12), (1.5, 3.4, 1.4, 1.6, -18, 20), (1.6, -3.9, 1.3, 1.5, -28, -16))):
        p = on(d, sd)
        kit.box(T(p, depth(p) + 0.25 - 0.14 * i), (w, 0.22, dp), tar, rot=(math.radians(tip), ROAD_ROT[1], math.radians(roll)), bevel=0.03, name="road-slab")
    # what is left along the road: a guard rail twisted off its posts, lamp posts (the last one bent over), a sign
    for i in range(9):
        d = -2.0 - 3.2 * i
        lean = 34 if i == 0 else 12 if i == 1 else 0
        p = on(d, 4.6)
        kit.box(T(p, 0.42), (0.12, 0.84, 0.12), steel, rot=(0, ROAD_ROT[1], math.radians(lean)), bevel=0.012, name="rail-post")
        if i:
            q = on(d + 1.6, 4.6 + (0.5 if i == 1 else 0.0))
            kit.box(T(q, 0.66 - (0.2 if i == 1 else 0.0)), (0.06, 0.3, 3.3), steel, rot=(math.radians(-8 if i == 1 else 0), ROAD_ROT[1] + math.radians(9 if i == 1 else 0), 0), bevel=0.02, name="rail")
    for i, d in enumerate((-4.5, -19.0, -33.5)):
        p = on(d, -4.9)
        bend = math.radians(38) if i == 0 else 0.0
        kit.cyl(T(p, 0.2), 0.26, 0.4, conc, seg=12, name="lamp-foot", bevel=0.03)
        kit.cyl(T(p - LEFT * (3.4 * math.sin(bend)), 0.4 + 3.4 * math.cos(bend)), 0.085, 6.8, rust if i == 0 else steel, rot=(0, ROAD_ROT[1], -bend), seg=10, r2=0.06, name="lamp-pole")
        if i:
            kit.box(T(p + LEFT * 0.9, 7.15), (0.1, 0.1, 2.0), steel, rot=(0, ROAD_ROT[1] + math.pi / 2, 0), bevel=0.02, name="lamp-arm")
            kit.box(T(p + LEFT * 1.8, 7.08), (0.3, 0.14, 0.7), dark, rot=(0, ROAD_ROT[1] + math.pi / 2, 0), bevel=0.04, name="lamp-head")
    sp = on(-7.5, 6.4)  # the city-limit sign, knocked askew, facing the way people drove in
    yaw = RY + math.radians(194)
    for s in (-1, 1):
        kit.cyl(T(sp + Vector((math.cos(yaw), math.sin(yaw), 0)) * (s * 1.25), 1.35), 0.055, 2.7, steel, rot=(0, 0, math.radians(7)), seg=10, name="sign-post")
    kit.box(T(sp, 2.75), (3.5, 1.3, 0.06), sign, rot=(0, yaw, math.radians(7)), bevel=0.02, name="sign-board")
    kit.box(T(sp + Vector((-math.sin(yaw), math.cos(yaw), 0)) * -0.04, 2.75), (3.34, 1.14, 0.012), white, rot=(0, yaw, math.radians(7)), bevel=0.0, name="sign-rim")
    kit.box(T(sp + Vector((-math.sin(yaw), math.cos(yaw), 0)) * -0.05, 2.75), (3.22, 1.02, 0.012), sign, rot=(0, yaw, math.radians(7)), bevel=0.0, name="sign-face")
    t = kit.text(T(sp + Vector((-math.sin(yaw), math.cos(yaw), 0)) * -0.065, 2.75), "COAST CITY", white, 0.5)
    t.rotation_euler = (math.pi / 2, math.radians(-7), yaw)
    # behind him, outside the blast: what is left of the edge of town (shells of walls, their windows empty), rubble
    for i, (d, sd, w, h, dp, turn_) in enumerate(((-17, 15, 9, 7, 7, 8), (-30, 17, 12, 11, 8, -6), (-15, -15, 8, 5, 9, 12), (-29, -17, 11, 9, 8, -10), (-46, 14, 14, 13, 9, 4), (-47, -16, 12, 8, 10, -4), (-63, 3, 18, 15, 10, 0), (-9, 24, 7, 4, 6, 20), (-8, -25, 8, 6, 6, -24))):
        p = on(d, sd)
        ry = ROAD_ROT[1] + math.radians(turn_)
        kit.box(T(p, h / 2), (w, h, dp), conc, rot=(0, ry, 0), bevel=0.06, name=f"shell{i}")
        kit.box(T(p, h + 0.5), (w * 0.55, 1.4, dp * 0.9), conc, rot=(math.radians(9), ry, math.radians(-14)), bevel=0.08, name=f"shell{i}-top")  # the broken top
        ax, az = Vector((math.cos(ry), math.sin(ry), 0)), Vector((-math.sin(ry), math.cos(ry), 0))
        for fl in range(int(h // 2.6)):
            for c in range(int(w // 2.2)):
                if kit.rnd(f"win{i}-{fl}-{c}") < 0.2:
                    continue
                for side in (-1, 1):
                    q = p + ax * (-w / 2 + 1.3 + 2.2 * c) + az * (side * (dp / 2 + 0.01))
                    kit.box(T(q, 1.6 + 2.6 * fl), (1.1, 1.5, 0.08), dark, rot=(0, ry, 0), bevel=0.02, name="shell-window")
                    kit.box(T(q, 0.8 + 2.6 * fl), (1.3, 0.1, 0.2), conc, rot=(0, ry, 0), bevel=0.02, name="shell-sill")
    for i in range(46):  # rubble: near the road's end and along its sides, never on the road where he walks
        a, r = kit.rnd(f"rb-a{i}") * 2 * math.pi, 5.0 + 22 * kit.rnd(f"rb-r{i}")
        p = Vector((r * math.cos(a), r * math.sin(a), 0))
        if abs(p.dot(LEFT)) < 4.4 or (p - CEN).length < RIM + 0.6:
            continue
        s = 0.25 + 0.7 * kit.rnd(f"rb-s{i}")
        kit.box(T(p, s * 0.3), (s * 1.6, s * 0.7, s), conc if i % 3 else rust, rot=(kit.rnd(f"rb-x{i}") * 0.5, a, kit.rnd(f"rb-z{i}") * 0.6), bevel=0.04, name="rubble")
    # far away: hills round the bay, the sea beyond the crater
    for i, (a, r, h, w) in enumerate(((70, 250, 30, 100), (115, 240, 44, 110), (160, 260, 34, 100), (205, 250, 48, 120), (250, 240, 30, 100), (295, 260, 38, 110))):  # degrees off the road's line
        q = (FWD * math.cos(math.radians(a)) + LEFT * math.sin(math.radians(a))) * r
        kit.cyl(T(q, h / 2 - 1), w, h, hill, seg=10, r2=w * 0.15, name=f"hill{i}")
    kit.box(T(CEN + FWD * 190, 0.05), (700, 0.2, 260), sea, rot=ROAD_ROT, bevel=0.0, name="sea")
    # the light: a pale sun low behind the camera's left shoulder, a dusty sky, air you can see over the bowl
    kit.sky("#CFC8BA", "#94A0AC", "#52647C", strength=1.0, sun_dir=(-0.35, 0.5, 0.75), sun_col="#FFF0D8", glow=0.5, clouds=0.55, cloud_lit="#E8E2D4", cloud_dark="#7C8490", drift=0.8)
    kit.sun((0.35, -0.5, -0.75), "#FFE9CC", 3.2, angle=2.0)
    kit.sun((-0.6, -0.35, 0.6), "#A8C0E0", 0.7, angle=6.0)  # the sky's fill from the other side, so no face goes black
    kit.haze(T(CEN, 6), (150, 26, 150), "#D2C6B4", 0.0022, anis=0.5)


def city():
    """Towers of green light inside the bowl, in front of him. Returns [(root empty, metres from him)]: each root sits on
    the bowl's floor and the shot raises it (scale z)."""
    body, win = kit.emissive("glow-city", "#1FBF5C", 1.0), kit.emissive("glow-city-win", "#63E896", 1.15)
    edge = H.edge_mat()
    out = []
    spots = [(9.5, -24, 2.4, 9), (11, 20, 2.8, 12), (15, -6, 3.0, 17), (17, 34, 3.2, 13), (19, -36, 3.4, 15), (23, 12, 3.8, 26), (25, -18, 4.2, 22),
             (30, 30, 4.4, 20), (31, -2, 4.6, 34), (33, -32, 4.4, 24), (39, 16, 5.2, 30), (41, -14, 5.4, 40), (47, 2, 6.0, 46), (49, 28, 5.4, 28), (50, -28, 5.6, 32), (60, -8, 6.4, 38), (62, 14, 6.4, 36)]

    def piece(root, at, size, m):
        o = kit.box(at, size, [m, edge], parent=root, bevel=0.0, name="glow-tower")
        md = o.modifiers.new("ink", "SOLIDIFY")  # a pale edge of light round every block
        md.thickness, md.offset, md.use_flip_normals, md.use_rim, md.material_offset = 0.1, 1.0, True, False, 1
        o.visible_shadow = False
        return o

    for i, (d, a, w, h) in enumerate(spots):
        r = math.radians(a)
        p = (FWD * math.cos(r) + LEFT * math.sin(r)) * d
        z = depth(p)
        root = bpy.data.objects.new(f"glow-city{i}", None)
        kit._link(root, None)
        root.location = (p.x, p.y, z - 0.2)
        root.rotation_euler = (0, 0, RY + math.radians(40 * (kit.rnd(f"ct{i}") - 0.5)))
        h = h - z
        piece(root, (0, h * 0.36, 0), (w, h * 0.72, w), body)
        piece(root, (0, h * 0.82, 0), (w * 0.7, h * 0.2, w * 0.7), body)
        piece(root, (0, h * 0.96, 0), (w * 0.3, h * 0.08, w * 0.3), body)
        for s in (-1, 1):  # lit windows in strips up two faces
            for c in (-0.28, 0.0, 0.28):
                piece(root, (c * w, h * 0.36, s * (w / 2 + 0.03)), (w * 0.14, h * 0.6, 0.05), win)
                piece(root, (s * (w / 2 + 0.03), h * 0.36, c * w), (0.05, h * 0.6, w * 0.14), win)
        out.append((root, d))
    return out
