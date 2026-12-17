# Oa: the plaza of the Central Power Battery (a lantern as tall as a tower), the Guardians' citadel behind it, a dark
# green-black sky full of stars. Palette: emerald light on pale stone, black-green metal. build() is called by the look
# test and by the shots. Positions are three.js axes (y up, +z toward the camera), metres, like every kit set.
import math
import bmesh, bpy
import kit

GLOW = "#52FF8C"
BAT = (0.0, 0.0, -9.0)  # where the battery stands


def _torus(at, R, r, m, name, n=28):
    """A ring standing upright, facing the camera (a bezel, a handle)."""
    return kit.lathe(at, [(R + r * math.cos(a), r * math.sin(a)) for a in (2 * math.pi * i / n for i in range(n + 1))], m, seg=48, name=name, rot=(math.pi / 2, 0, 0))


def _stars(n=260, R=180.0):
    bm = bmesh.new()
    for i in range(n):
        az, el = kit.rnd(f"st-a{i}") * 2 * math.pi, math.radians(6 + 80 * kit.rnd(f"st-e{i}") ** 1.3)
        p = (R * math.cos(el) * math.cos(az), R * math.cos(el) * math.sin(az), R * math.sin(el))
        from mathutils import Matrix
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.5 + 1.1 * kit.rnd(f"st-s{i}") ** 3, matrix=Matrix.Translation(p))
    o = kit.mesh_obj("stars", bm, kit.emissive("oa-star", "#E8FFF2", 9.0))
    o.visible_shadow = False
    return o


def _tower(x, z, h, r, stone, glow, i):
    kit.cyl((x, 0.25, z), r * 1.5, 3.5, stone, seg=20, name=f"tower{i}-base", bevel=0.08)
    kit.cyl((x, 2.0 + h / 2, z), r, h, stone, seg=20, r2=r * 0.68, name=f"tower{i}")
    for t in (0.38, 0.52, 0.66):  # lit galleries, set into the shaft
        kit.cyl((x, 2.0 + h * t, z), r * (1 - 0.32 * t) + 0.05, 0.28, glow, seg=20, name=f"tower{i}-band")
    kit.cyl((x, 2.0 + h * 0.8, z), r * 0.95, 0.5, stone, seg=20, name=f"tower{i}-ring", bevel=0.06)
    kit.ball((x, 2.0 + h, z), (r * 0.82, r * 0.95, r * 0.82), stone, name=f"tower{i}-dome")
    kit.cyl((x, 2.0 + h + r * 1.4, z), 0.12, r * 1.4, stone, seg=8, r2=0.02, name=f"tower{i}-spire")


def build():
    bx, _, bz = BAT
    stone = kit.mat("oa-stone", "#96A0A8", rough=0.6, noise=0.22, bump=0.25, scale=1.2)
    stone_d = kit.mat("oa-stone-d", "#566270", rough=0.6, noise=0.2, bump=0.2, scale=1.5)
    far = kit.mat("oa-far", "#27323E", rough=0.8, noise=0.25, scale=0.3)
    metal = kit.mat("oa-metal", "#1E7442", rough=0.45, metal=0.6, noise=0.12, scale=2.0)
    metal_d = kit.mat("oa-metal-d", "#0E3A24", rough=0.4, metal=0.6)
    glow, glow_s = kit.emissive("oa-glow", "#2FE874", 2.2), kit.emissive("oa-glow-s", "#2FE874", 1.4)  # green, never white: at 7 the window washed out
    # the ground: far rock, then the plaza with rings set into it
    kit.cyl((0, -1.2, -20), 260, 0.4, far, seg=64, name="rock")
    kit.cyl((bx, -0.5, bz + 5), 36, 1.0, stone, seg=96, name="plaza", bevel=0.06)
    for r, m, h in ((6.6, glow_s, 0.03), (10.5, stone_d, 0.025), (15.0, stone_d, 0.025), (21.0, stone_d, 0.025)):
        kit.lathe((bx, 0, bz), [(r - 0.14, 0.0), (r - 0.14, h), (r + 0.14, h), (r + 0.14, 0.0)], m, seg=96, name="inlay")
    for k in range(16):  # spokes of darker stone out from the battery
        a = 2 * math.pi * k / 16
        kit.box((bx + 13.5 * math.sin(a), 0.006, bz + 13.5 * math.cos(a)), (0.24, 0.02, 13.0), stone_d, rot=(0, a, 0), bevel=0.004, name="spoke")
    # the battery: a lantern on two steps, a round window of green fire, a ring on top
    kit.cyl((bx, 0.25, bz), 5.2, 0.5, stone_d, seg=64, name="step1", bevel=0.05)
    kit.cyl((bx, 0.7, bz), 4.2, 0.42, stone_d, seg=64, name="step2", bevel=0.05)
    kit.lathe((bx, 0.9, bz), [(0.0, 0.0), (3.0, 0.0), (3.2, 0.25), (3.2, 1.0), (2.5, 1.5), (2.5, 6.0), (3.2, 6.5), (3.2, 7.3), (2.6, 7.7), (1.3, 8.5), (1.0, 9.0), (0.0, 9.0)], metal, seg=64, name="battery")
    for y in (1.15, 2.2, 7.2, 8.0):  # bands round the body
        kit.cyl((bx, 0.9 + y, bz), 3.26 if y in (1.15, 7.2) else 2.56 if y == 2.2 else 2.5, 0.16, metal_d, seg=64, name="band")
    ly = 0.9 + 3.75
    kit.ball((bx, ly, bz + 2.3), (1.75, 1.75, 0.55), glow, name="lens")
    _torus((bx, ly, bz + 2.5), 1.86, 0.2, metal_d, "bezel")
    _torus((bx, 0.9 + 9.0 + 1.15, bz), 1.3, 0.2, metal_d, "handle")
    kit.light("POINT", (bx, ly, bz + 3.6), GLOW, 16000, size=1.7, name="battery-light")
    # markers round the battery: a ring of short obelisks with a light in the head of each
    for k in range(12):
        a = 2 * math.pi * (k + 0.5) / 12
        x, z = bx + 8.4 * math.sin(a), bz + 8.4 * math.cos(a)
        kit.box((x, 0.2, z), (0.9, 0.4, 0.9), stone_d, rot=(0, a, 0), bevel=0.04, name="ob-base")
        kit.box((x, 1.5, z), (0.5, 2.2, 0.5), stone, rot=(0, a, 0), bevel=0.05, name="ob")
        kit.box((x, 2.72, z), (0.36, 0.24, 0.36), glow, rot=(0, a, 0), bevel=0.03, name="ob-lamp")
        kit.box((x, 2.92, z), (0.56, 0.16, 0.56), stone_d, rot=(0, a, 0), bevel=0.04, name="ob-cap")
        if abs(x - bx) < 8.5 and z > bz:
            kit.light("POINT", (x, 2.72, z), GLOW, 60, size=0.2, name="ob-light", shadow=False)
    # the citadel: towers behind and to the sides, mountains beyond
    for i, (x, z, h, r) in enumerate(((-16, -30, 30, 2.6), (-7, -40, 46, 3.2), (9, -42, 38, 3.0), (18, -31, 27, 2.4), (-27, -20, 21, 2.2), (28, -18, 23, 2.2), (1, -56, 60, 4.2), (-36, -44, 36, 3.0), (36, -46, 41, 3.0), (-48, -26, 26, 2.6), (50, -24, 30, 2.6))):
        _tower(x, z, h, r, stone_d, glow_s, i)
    for i, (x, z, h, r) in enumerate(((-70, -120, 34, 60), (20, -140, 46, 70), (95, -110, 30, 55), (-130, -80, 26, 50), (140, -70, 28, 50))):
        kit.cyl((x, -1.0 + h / 2, z), r, h, far, seg=10, r2=r * 0.12, name=f"peak{i}")
    # the sky, the stars, the one hard light (a cold key from the front left), the air
    kit.sky("#15503F", "#0A2832", "#03060E", strength=0.55)
    _stars()
    kit.sun((0.45, -0.8, -1.0), "#DCEBFF", 2.6, angle=1.0)
    kit.haze((bx, 13, bz), (110, 28, 110), "#7CE8B0", 0.0016, anis=0.55)
