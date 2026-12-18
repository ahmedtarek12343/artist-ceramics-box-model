# Coast City after it was wiped out: a crater where the city stood, seen from the end of the road that used to run
# into it. Ash daylight: pale dusty sky, grey ground, the one colour is what Hal's ring makes. build() makes the place;
# city() makes the towers of green light (the shot raises them). Written in Blender axes (x, y, up), metres: Hal
# stands at the origin and looks along FWD, out over the crater.
import math
import bpy
from mathutils import Vector
import kit
import halcommon as H
import cast_hal as G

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


SPOTS = [(9.5, -24, 2.4, 9), (11, 20, 2.8, 12), (13, 46, 2.2, 7), (14, -48, 2.4, 8), (15, -6, 3.0, 17), (17, 34, 3.2, 13), (19, -36, 3.4, 15), (23, 12, 3.8, 26), (25, -18, 4.2, 22),
         (27, 48, 3.4, 14), (28, -50, 3.6, 16), (30, 30, 4.4, 20), (31, -2, 4.6, 34), (33, -32, 4.4, 24), (39, 16, 5.2, 30), (41, -14, 5.4, 40), (44, 40, 4.6, 22), (45, -42, 4.8, 24),
         (47, 2, 6.0, 46), (49, 28, 5.4, 28), (50, -28, 5.6, 32), (60, -8, 6.4, 38), (62, 14, 6.4, 36)]  # the city: (metres from him, degrees off the road, width, height)
_s = (FWD * math.cos(math.radians(35)) + LEFT * math.sin(math.radians(35))) * math.cos(math.radians(22))
SUN = Vector((_s.x, _s.y, math.sin(math.radians(22))))  # the way TO the sun (Blender axes): ahead of him, to his left, low
SUN3 = (SUN.x, SUN.z, -SUN.y)                           # the same in the kit's axes
HITP = None  # where his beam lands in the bowl (set by build)


def spot_xy(d, a):
    r = math.radians(a)
    return (FWD * math.cos(r) + LEFT * math.sin(r)) * d


def _root(name, p, z, ry):
    o = bpy.data.objects.new(name, None)
    kit._link(o, None)
    o.location, o.rotation_euler = (p[0], p[1], z), (0, 0, ry)
    return o


def _ruin(i, p, w, h, d, turn_, M):
    """What a building looks like after the blast went past it: floor slabs on columns, the top floors broken away
    toward one end, some wall panels left with their window holes, bars of steel sticking out, a heap at its foot."""
    R = lambda k: kit.rnd(f"ru{i}-{k}")
    root = _root(f"ruin{i}", p, 0.0, ROAD_ROT[1] + math.radians(turn_))
    box = lambda at, size, m, rot=(0, 0, 0), bevel=0.04, name="ruin": kit.box(at, size, m, rot=rot, parent=root, bevel=bevel, name=name)
    nf, nx = max(2, int(h // 3.0)), max(2, int(w // 3.4))
    keep = [1.0, 1.0] + [max(0.3, 1.0 - 0.75 * (fl - 1) / nf - 0.2 * R(f"k{fl}")) for fl in range(2, nf + 2)]  # how much of each floor is left
    bay = w / nx
    for fl in range(nf + 1):
        ww = w * keep[fl]
        box((-(w - ww) / 2, 3.0 * fl - 0.15 if fl else 0.12, 0), (ww, 0.3, d), M["slab"], rot=(0, 0, math.radians(1.5 * (R(f"t{fl}") - 0.5))), name="ruin-slab")
        if fl == nf:
            break
        top = w * keep[fl + 1]  # columns and walls stand where the floor above still is (and one bay past it, bare)
        for cx in range(nx + 1):
            x = -w / 2 + cx * bay
            if x > -w / 2 + top + bay * 0.6:
                continue
            bare = x > -w / 2 + top
            for sz in (-1, 1):
                hh = 3.0 * (0.4 + 0.5 * R(f"c{fl}{cx}{sz}")) if bare else 2.7
                box((x, 3.0 * fl + hh / 2, sz * (d / 2 - 0.25)), (0.5, hh, 0.5), M["conc"], rot=(0, 0, math.radians(8 * (R(f"cl{fl}{cx}{sz}") - 0.5)) if bare else 0), name="ruin-col")
                if bare:  # the bars that held it up
                    for k in range(2):
                        kit.cyl((x + 0.12 * (k - 0.5), 3.0 * fl + hh + 0.4, sz * (d / 2 - 0.25)), 0.025, 1.0, M["rust"], rot=(math.radians(30 * (R(f"b{fl}{cx}{sz}{k}") - 0.5)), 0, math.radians(40 * (R(f"bb{fl}{cx}{sz}{k}") - 0.5))), parent=root, seg=6, name="ruin-bar")
            if cx < nx and x + bay <= -w / 2 + top + 0.01:
                for sz in (-1, 1):
                    if R(f"w{fl}{cx}{sz}") < 0.3:
                        continue
                    zf = sz * (d / 2 - 0.12)
                    box((x + bay / 2, 3.0 * fl + 0.45, zf), (bay - 0.5, 0.9, 0.22), M["wall"], name="ruin-wall")          # under the window
                    box((x + bay / 2, 3.0 * fl + 2.45, zf), (bay - 0.5, 0.5, 0.22), M["wall"], name="ruin-wall")          # over it
                    box((x + 0.55, 3.0 * fl + 1.55, zf), (0.6, 1.3, 0.22), M["wall"], name="ruin-wall")
                    box((x + bay - 0.55, 3.0 * fl + 1.55, zf), (0.6, 1.3, 0.22), M["wall"], name="ruin-wall")
                    box((x + bay / 2, 3.0 * fl + 1.55, zf - sz * 0.06), (bay - 1.6, 1.3, 0.05), M["dark"], bevel=0, name="ruin-window")
        box((-w / 2 + 0.12, 3.0 * fl + 1.35, 0), (0.24, 2.7, d - 1.0), M["wall"], name="ruin-wall")  # the end that stood
    for k in range(9):  # the heap where the rest came down
        s_ = 0.5 + 1.1 * R(f"h{k}")
        box((w / 2 * keep[2] + 1.0 + 3.0 * R(f"hx{k}"), s_ * 0.25, (R(f"hz{k}") - 0.5) * d), (s_ * 1.8, s_ * 0.5, s_ * 1.2), M["conc"] if k % 3 else M["slab"], rot=(R(f"ha{k}") * 0.6, R(f"hb{k}") * 3.0, R(f"hc{k}") * 0.5), name="ruin-heap")
    return root


def _car(i, p, yaw, M, roll=0.0, pitch=0.0, z=0.0):
    """A burnt-out car: a body, a cabin with empty windows, wheels."""
    root = _root(f"wreck{i}", p, z, yaw)
    root.rotation_euler = (math.radians(pitch), math.radians(roll), yaw)
    box = lambda at, size, m, bevel, name="wreck": kit.box(at, size, m, parent=root, bevel=bevel, name=name)
    box((0, 0.62, 0), (1.8, 0.55, 4.3), M["burnt"], 0.16)
    box((0, 1.12, -0.25), (1.62, 0.5, 2.2), M["burnt"], 0.2)
    box((0, 1.14, -0.25), (1.66, 0.32, 1.7), M["dark"], 0.05, "wreck-glass")
    box((0, 1.14, -0.25), (1.3, 0.32, 2.24), M["dark"], 0.05, "wreck-glass")
    for sx in (-1, 1):
        for sz in (-1.35, 1.4):
            kit.cyl((sx * 0.86, 0.34, sz), 0.34, 0.24, M["tyre"], rot=(0, 0, math.pi / 2), parent=root, seg=14, name="wreck-wheel", bevel=0.03)
    box((0, 0.5, 2.2), (1.7, 0.16, 0.14), M["steel"], 0.03, "wreck-bumper")
    box((0, 0.5, -2.2), (1.7, 0.16, 0.14), M["steel"], 0.03, "wreck-bumper")
    return root


def build():
    global HITP
    ash = kit.mat("cc-ash", "#6E6862", rough=0.92, noise=0.45, bump=0.7, scale=0.3)
    ash_d = kit.mat("cc-ash-d", "#3E3A38", rough=0.9, noise=0.4, bump=0.5, scale=0.7)
    glass = kit.mat("cc-glass", "#1E1C1E", rough=0.22, noise=0.3, bump=0.3, scale=0.6)  # the middle, fused
    tar = kit.mat("cc-road", "#34343A", rough=0.85, noise=0.25, bump=0.3, scale=1.5)
    paint = kit.mat("cc-paint", "#C8C0A8", rough=0.8, noise=0.25, scale=4.0)
    steel = kit.mat("cc-steel", "#868A90", rough=0.5, metal=0.6, noise=0.2, scale=3.0)
    rust = kit.mat("cc-rust", "#6E4630", rough=0.8, metal=0.3, noise=0.35, scale=5.0)
    conc = kit.mat("cc-concrete", "#948E84", rough=0.85, noise=0.3, bump=0.5, scale=1.2)
    slab = kit.mat("cc-slab", "#7C7870", rough=0.85, noise=0.3, bump=0.4, scale=0.9)
    wall = kit.mat("cc-wall", "#A69C8C", rough=0.85, noise=0.35, bump=0.4, scale=0.8)
    dark = kit.mat("cc-window", "#16181C", rough=0.4)
    sign = kit.mat("cc-sign", "#1E6A44", rough=0.6, noise=0.15, scale=3.0)
    white = kit.mat("cc-white", "#E4E2D8", rough=0.7)
    hill = kit.mat("cc-hill", "#5C5E68", rough=0.9, noise=0.35, bump=0.3, scale=0.04)
    sea = kit.mat("cc-sea", "#5E7488", rough=0.2, metal=0.3)
    M = dict(slab=slab, conc=conc, wall=wall, dark=dark, rust=rust, steel=steel, burnt=kit.mat("cc-burnt", "#3A322E", rough=0.7, metal=0.2, noise=0.4, scale=6.0), tyre=kit.mat("cc-tyre", "#1A1A1C", rough=0.9))
    # the ground and the bowl, turned round the crater's middle; its heart melted to black glass; cracks running out
    kit.lathe(T(CEN), PROFILE, ash, seg=128, name="ground")
    kit.lathe(T(CEN), [(0.0, -8.96), (7.0, -8.93), (10.5, -8.52), (10.5, -9.2), (0.0, -9.2)], glass, seg=64, name="ground-glass")
    for k in range(22):
        a = 2 * math.pi * (k + kit.rnd(f"cr{k}")) / 22
        r0, r1 = 9.0 + 6 * kit.rnd(f"cr0{k}"), RIM - 1.0 - 8 * kit.rnd(f"cr1{k}")
        for t in range(5):  # a crack is a row of dark wedges down the slope, each a little off the last
            ra, rb = r0 + (r1 - r0) * t / 5, r0 + (r1 - r0) * (t + 1) / 5
            aa = a + 0.05 * (kit.rnd(f"crw{k}{t}") - 0.5)
            pa, pb = CEN + Vector((math.cos(aa), math.sin(aa), 0)) * ra, CEN + Vector((math.cos(aa), math.sin(aa), 0)) * rb
            mid = (pa + pb) / 2
            slope = math.atan2(depth(pb) - depth(pa), rb - ra)
            kit.box(T(mid, (depth(pa) + depth(pb)) / 2 + 0.02), (0.22 + 0.3 * kit.rnd(f"crt{k}{t}"), 0.05, (rb - ra) * 1.04), ash_d, rot=(slope, math.atan2(-(pb.x - pa.x), pb.y - pa.y), 0), bevel=0.0, name="ground-crack")
    # what is left of the blocks that stood in the bowl: broken footings where each tower was, a stump of a wall here and there
    for i, (d, a, w, h) in enumerate(SPOTS):
        p = spot_xy(d, a)
        if (p - CEN).length > RIM - 2:
            continue
        root = _root(f"ground-lot{i}", p, depth(p), RY + math.radians(40 * (kit.rnd(f"ct{i}") - 0.5)))
        ww = w + 1.2
        for sx, sz, lw, ld in ((0, 1, ww, 0.5), (0, -1, ww, 0.5), (1, 0, 0.5, ww), (-1, 0, 0.5, ww)):
            hh = 0.25 + 0.9 * kit.rnd(f"lot{i}{sx}{sz}")
            kit.box((sx * ww / 2, hh / 2 - 0.1, sz * ww / 2), (lw, hh, ld), conc, parent=root, bevel=0.05, rot=(0, 0, math.radians(5 * (kit.rnd(f"lt{i}{sx}{sz}") - 0.5))), name="ground-footing")
        if kit.rnd(f"stump{i}") > 0.45:
            kit.box((ww / 2, 1.2, ww / 4), (0.45, 2.6, 0.45), conc, parent=root, bevel=0.05, rot=(0.12, 0, 0.1), name="ground-stump")
            kit.cyl((ww / 2, 2.8, ww / 4), 0.03, 1.2, rust, parent=root, rot=(0.3, 0, 0.4), seg=6, name="ground-bar")
    HITP = on(13.0, 0.0)
    HITP.z = depth(HITP)
    # the lip: where the ground was torn, chunks of it left hanging round the edge (none where he stands)
    for k in range(70):
        a = math.atan2(-CEN.y, -CEN.x) + math.radians(-80 + 160 * (k + kit.rnd(f"lp{k}")) / 70)
        r = RIM + 0.2 + 0.9 * kit.rnd(f"lpr{k}")
        p = CEN + Vector((math.cos(a), math.sin(a), 0)) * r
        if abs(p.dot(LEFT)) < 3.0 and -2 < p.dot(FWD) < 4:
            continue
        s_ = 0.5 + 1.5 * kit.rnd(f"lps{k}") ** 2
        kit.box(T(p, s_ * 0.12), (s_ * 1.5, s_ * 0.7, s_ * 1.1), ash_d if k % 3 else conc, rot=(0.5 * (kit.rnd(f"lpx{k}") - 0.3), a, 0.5 * (kit.rnd(f"lpz{k}") - 0.5)), bevel=0.08, name="rubble-lip")
    # the road: runs up behind him and stops at the edge, its last slabs broken and tipped into the bowl
    kit.box(T(on(-29.0), 0.03), (7.0, 0.1, 60.0), tar, rot=ROAD_ROT, bevel=0.02, name="road")
    for i in range(12):
        kit.box(T(on(-3.5 - 4.6 * i), 0.085), (0.16, 0.012, 2.2), paint, rot=ROAD_ROT, bevel=0.004, name="road-dash")
    for s in (-1, 1):
        kit.box(T(on(-29.0, s * 3.15), 0.084), (0.14, 0.012, 60.0), paint, rot=ROAD_ROT, bevel=0.004, name="road-line")
        kit.box(T(on(-29.0, s * 3.75), 0.1), (0.5, 0.24, 60.0), conc, rot=ROAD_ROT, bevel=0.04, name="kerb")
        kit.box(T(on(-29.0, s * 5.4), 0.06), (2.8, 0.14, 60.0), slab, rot=ROAD_ROT, bevel=0.03, name="road-pavement")
    for i, (d, sd, w, dp, tip, roll) in enumerate(((1.9, -1.9, 2.6, 2.4, -24, 6), (2.2, 1.6, 3.0, 2.0, -34, -8), (3.6, 0.2, 2.2, 1.8, -52, 12), (1.5, 3.4, 1.4, 1.6, -18, 20), (1.6, -3.9, 1.3, 1.5, -28, -16))):
        p = on(d, sd)
        kit.box(T(p, depth(p) + 0.25 - 0.14 * i), (w, 0.22, dp), tar, rot=(math.radians(tip), ROAD_ROT[1], math.radians(roll)), bevel=0.03, name="road-slab")
    # what is left along the road: a guard rail twisted off its posts, lamp posts (the last one bent over), a sign, wrecks
    for i in range(9):
        d = -2.0 - 3.2 * i
        lean = 34 if i == 0 else 12 if i == 1 else 0
        p = on(d, 7.0)
        kit.box(T(p, 0.42), (0.12, 0.84, 0.12), steel, rot=(0, ROAD_ROT[1], math.radians(lean)), bevel=0.012, name="rail-post")
        if i:
            q = on(d + 1.6, 7.0 + (0.5 if i == 1 else 0.0))
            kit.box(T(q, 0.66 - (0.2 if i == 1 else 0.0)), (0.06, 0.3, 3.3), steel, rot=(math.radians(-8 if i == 1 else 0), ROAD_ROT[1] + math.radians(9 if i == 1 else 0), 0), bevel=0.02, name="rail")
    for i, d in enumerate((-4.5, -19.0, -33.5)):
        p = on(d, -5.2)
        bend = math.radians(38) if i == 0 else 0.0
        kit.cyl(T(p, 0.2), 0.26, 0.4, conc, seg=12, name="lamp-foot", bevel=0.03)
        kit.cyl(T(p - LEFT * (3.4 * math.sin(bend)), 0.4 + 3.4 * math.cos(bend)), 0.085, 6.8, rust if i == 0 else steel, rot=(0, ROAD_ROT[1], -bend), seg=10, r2=0.06, name="lamp-pole")
        if i:
            kit.box(T(p + LEFT * 0.9, 7.15), (0.1, 0.1, 2.0), steel, rot=(0, ROAD_ROT[1] + math.pi / 2, 0), bevel=0.02, name="lamp-arm")
            kit.box(T(p + LEFT * 1.8, 7.08), (0.3, 0.14, 0.7), dark, rot=(0, ROAD_ROT[1] + math.pi / 2, 0), bevel=0.04, name="lamp-head")
    _car(0, on(-10.5, -1.6), RY + 0.5, M)
    _car(1, on(-6.5, -7.6), RY + 1.9, M, roll=86, z=0.9)   # on its side off the road
    _car(2, on(-17.0, 1.9), RY - 0.2, M)
    _car(3, on(1.2, -7.0), RY + 0.9, M, pitch=-22, z=-0.2)  # nose down over the lip
    sp = on(-7.5, 8.6)  # the city-limit sign, knocked askew, facing the way people drove in
    yaw = RY + math.radians(194)
    for s in (-1, 1):
        kit.cyl(T(sp + Vector((math.cos(yaw), math.sin(yaw), 0)) * (s * 1.25), 1.35), 0.055, 2.7, steel, rot=(0, 0, math.radians(7)), seg=10, name="sign-post")
    kit.box(T(sp, 2.75), (3.5, 1.3, 0.06), sign, rot=(0, yaw, math.radians(7)), bevel=0.02, name="sign-board")
    kit.box(T(sp + Vector((-math.sin(yaw), math.cos(yaw), 0)) * -0.04, 2.75), (3.34, 1.14, 0.012), white, rot=(0, yaw, math.radians(7)), bevel=0.0, name="sign-rim")
    kit.box(T(sp + Vector((-math.sin(yaw), math.cos(yaw), 0)) * -0.05, 2.75), (3.22, 1.02, 0.012), sign, rot=(0, yaw, math.radians(7)), bevel=0.0, name="sign-face")
    t = kit.text(T(sp + Vector((-math.sin(yaw), math.cos(yaw), 0)) * -0.065, 2.75), "COAST CITY", white, 0.5)
    t.rotation_euler = (math.pi / 2, math.radians(-7), yaw)
    # behind him, outside the blast: what is left of the edge of town
    for i, (d, sd, w, h, dp, turn_) in enumerate(((-15, 16, 12, 10, 7, 96), (-30, 18, 14, 13, 8, 84), (-14, -16, 11, 8, 8, -84), (-29, -18, 13, 12, 8, -96), (-46, 15, 15, 16, 9, 92), (-47, -17, 13, 10, 10, -88), (-64, 3, 18, 18, 10, 0), (-6, 27, 10, 7, 7, 110), (-5, -28, 10, 9, 7, -68))):
        _ruin(i, on(d, sd), w, h, dp, turn_, M)
    for i in range(60):  # rubble: near the road's end and along its sides, never on the road where he walks
        a, r = kit.rnd(f"rb-a{i}") * 2 * math.pi, 5.0 + 22 * kit.rnd(f"rb-r{i}")
        p = Vector((r * math.cos(a), r * math.sin(a), 0))
        if abs(p.dot(LEFT)) < 4.4 or (p - CEN).length < RIM + 0.6:
            continue
        s = 0.25 + 0.7 * kit.rnd(f"rb-s{i}")
        kit.box(T(p, s * 0.3), (s * 1.6, s * 0.7, s), conc if i % 3 else rust, rot=(kit.rnd(f"rb-x{i}") * 0.5, a, kit.rnd(f"rb-z{i}") * 0.6), bevel=0.04, name="rubble")
    # far away: ridges round the bay (each a few peaks run together), the sea beyond the crater
    for i, (a, r, h, w) in enumerate(((70, 250, 30, 100), (115, 240, 44, 110), (160, 260, 34, 100), (205, 250, 48, 120), (250, 240, 30, 100), (295, 260, 38, 110))):  # degrees off the road's line
        for k in range(3):
            aa = a + (k - 1) * 13
            q = (FWD * math.cos(math.radians(aa)) + LEFT * math.sin(math.radians(aa))) * (r + 20 * k)
            hh = h * (1.0, 0.7, 0.85)[k]
            kit.cyl(T(q, hh / 2 - 1), w * 0.6, hh, hill, seg=18, r2=w * 0.06, name=f"hill{i}{k}")
    kit.box(T(CEN + FWD * 190, 0.05), (700, 0.2, 260), sea, rot=ROAD_ROT, bevel=0.0, name="sea")
    # the light: a low sun through dust behind the camera's left shoulder, long shadows, air you can see over the bowl
    sky_file = "C:/YT channels/Stiix/rick-match/assets/dl_hdri/belfast_sunset_4k.hdr"  # Poly Haven, CC0: already on the owner's disk (the St Kilda project)
    # For depth the sun is AHEAD of him and to his left, low over the far rim: the wreckage is lit from behind (bright
    # edges, long shadows coming at us), the dust between glows, and the far side fades into it.
    sd = SUN3
    if not kit.hdri_sky("belfast_sunset", cam_k=0.8, light_k=0.5, sat=1.2, sun_dir=sd, drift=0.5, path=sky_file):
        kit.sky("#D8C2A2", "#8690A6", "#3C4A66", strength=0.9, sun_dir=sd, sun_col="#FFE6C0", glow=0.6, clouds=0.6, cloud_lit="#EADCC4", cloud_dark="#5E667A", drift=0.8)
    kit.sun(tuple(-v for v in sd), "#FFD2A0", 4.6, angle=1.6)
    kit.sun((-sd[0] * -0.8, -0.35, -sd[2] * -0.8 + 0.5), "#8EA8D8", 1.0, angle=6.0, shadow=False)  # the sky's fill from the camera's side, so no face goes black
    kit.haze(T(CEN, 6), (150, 26, 150), "#D0B898", 0.0042, anis=0.6)


def city():
    """Coast City in green light, standing where it stood. Returns [(group, base height, top height, metres from where
    his beam lands)] for the shot to draw each tower (cast_hal.build_key), and makes "streets": the lines of light that
    run out over the bowl from that point first."""
    edge_of = lambda grp: G.light_mat(grp, "#7CF2A6", edge=True)
    out = []

    def piece(root, grp, kind, at, size, color="#14A24A", period=(2.6, 2.6, 3.4)):  # coarse: a line thinner than three pixels crawls
        m = [G.light_mat(grp, color, period=period, lead=7.0, lw=0.08), edge_of(grp)]
        o = kit.cyl(at, size[0] / 2, size[1], m, parent=root, seg=20, name="glow-tower") if kind == "cyl" else kit.box(at, size, m, parent=root, bevel=0.0, name="glow-tower")
        md = o.modifiers.new("ink", "SOLIDIFY")  # a pale edge of light round every block
        md.thickness, md.offset, md.use_flip_normals, md.use_rim, md.material_offset = 0.3, 1.0, True, False, 1
        o.visible_shadow = False
        return o

    for i, (d, a, w, h) in enumerate(SPOTS):
        p = spot_xy(d, a)
        z = depth(p)
        grp = f"city{i}"
        root = _root(f"glow-city{i}", p, z - 0.2, RY + math.radians(40 * (kit.rnd(f"ct{i}") - 0.5)))
        h = h - z
        kind = i % 4
        if kind == 0:    # a stepped tower: three setbacks and a mast
            for t0, t1, k in ((0.0, 0.55, 1.0), (0.55, 0.8, 0.74), (0.8, 0.93, 0.48)):
                piece(root, grp, "box", (0, h * (t0 + t1) / 2, 0), (w * k, h * (t1 - t0), w * k))
            piece(root, grp, "cyl", (0, h * 0.965, 0), (w * 0.08, h * 0.07, 0))
        elif kind == 1:  # a slab with a crown and two wings
            piece(root, grp, "box", (0, h * 0.45, 0), (w * 0.7, h * 0.9, w))
            piece(root, grp, "box", (0, h * 0.94, 0), (w * 0.5, h * 0.08, w * 0.7))
            for sx in (-1, 1):
                piece(root, grp, "box", (sx * w * 0.5, h * 0.22, 0), (w * 0.3, h * 0.44, w * 0.8))
        elif kind == 2:  # a round tower with a ring near the top and a dome
            piece(root, grp, "cyl", (0, h * 0.42, 0), (w * 0.9, h * 0.84, 0))
            piece(root, grp, "cyl", (0, h * 0.86, 0), (w * 1.15, h * 0.05, 0))
            piece(root, grp, "cyl", (0, h * 0.93, 0), (w * 0.6, h * 0.1, 0))
        else:            # twin towers joined by a bridge
            for sx in (-1, 1):
                piece(root, grp, "box", (sx * w * 0.34, h * (0.45 if sx < 0 else 0.38), 0), (w * 0.42, h * (0.9 if sx < 0 else 0.76), w * 0.8))
            piece(root, grp, "box", (0, h * 0.5, 0), (w * 0.3, h * 0.05, w * 0.4))
        out.append((grp, z - 0.2, z - 0.2 + h, (p - Vector((HITP.x, HITP.y, 0))).length))
    # the streets: the bowl's own shape, a hand above it, drawn only where a grid of lines falls and only as far out as
    # the light has run (the Build node holds that distance)
    m = bpy.data.materials.new("glow-streets")
    m.use_nodes = True
    g = G.C._G(m.node_tree)
    N, L = g.N, g.L
    N.remove(N["Principled BSDF"])
    geo, sp = N.new("ShaderNodeNewGeometry"), N.new("ShaderNodeSeparateXYZ")
    L.new(geo.outputs["Position"], sp.inputs[0])
    bd = N.new("ShaderNodeValue")
    bd.name = "Build"
    bd.outputs[0].default_value = 0.0
    dx, dy = g.math("SUBTRACT", sp.outputs[0], HITP.x), g.math("SUBTRACT", sp.outputs[1], HITP.y)
    dist = g.math("SQRT", g.math("ADD", g.math("MULTIPLY", dx, dx), g.math("MULTIPLY", dy, dy)))
    u = g.math("ADD", g.math("MULTIPLY", sp.outputs[0], FWD.x), g.math("MULTIPLY", sp.outputs[1], FWD.y))    # along the road
    v = g.math("ADD", g.math("MULTIPLY", sp.outputs[0], LEFT.x), g.math("MULTIPLY", sp.outputs[1], LEFT.y))  # across it
    ln = lambda t, per, w_: g.step(g.math("ABSOLUTE", g.math("SUBTRACT", g.math("FRACT", g.math("DIVIDE", t, per)), 0.5)), 0.5 - w_, 0.004)
    lines = g.math("MAXIMUM", g.math("MAXIMUM", ln(u, 7.0, 0.028), ln(v, 7.0, 0.028)), g.math("MAXIMUM", ln(u, 28.0, 0.016), ln(v, 28.0, 0.016)))
    inside = g.step(g.math("SUBTRACT", bd.outputs[0], dist), 0.0, 0.05)
    front = g.math("MULTIPLY", inside, g.step(g.math("SUBTRACT", dist, g.math("SUBTRACT", bd.outputs[0], 1.6)), 0.0, 0.3))  # the ring of light running out
    alpha = g.math("MULTIPLY", inside, g.math("MAXIMUM", lines, front))
    e, tr, mx = N.new("ShaderNodeEmission"), N.new("ShaderNodeBsdfTransparent"), N.new("ShaderNodeMixShader")
    L.new(g.mix(front, kit.hexc("#22D066"), (0.7, 1.7, 1.0, 1.0)), e.inputs["Color"])
    L.new(alpha, mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(e.outputs[0], mx.inputs[2])
    L.new(mx.outputs[0], N["Material Output"].inputs["Surface"])
    kit.tryset(m, "surface_render_method", "DITHERED")
    kit.tryset(m, "blend_method", "HASHED")
    G._LIGHT["streets"] = {"m": m}
    o = kit.lathe(T(CEN, 0.07), [(r, zz) for r, zz in PROFILE if r <= RIM - 0.4], m, seg=128, name="glow-streets")
    o.visible_shadow = False
    return out
