# The comic, take b (run by build.py): "In the comics, the Flash emptied an entire city before a nuclear bomb hit."
# A port city at dusk, cold blue against the bomb's orange tail. Down out of the sky: he is already running at us, a
# woman in his arms, the rest of the street running behind him. Whip up: the bomb. And on up into the sky (the join back).
# (In JLA #89 the city is Chongjin. The set is ours: blocks of flats, parked cars.)
import math, os, random, sys
import bpy, bmesh
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE]
from pcommon import *
import cast_pompeii as K
import cast3d as C3
import street

bx = street.bx
mt = kit.mat
R0, R1 = S["spans"][0]
W = 5.4  # the house fronts
M = dict(wall=[mt("ci-wall-a", "#7C8A98", rough=0.9, noise=0.35, bump=0.3, scale=0.8), mt("ci-wall-b", "#A89C90", rough=0.9, noise=0.35, bump=0.3, scale=0.7), mt("ci-wall-c", "#6C7C80", rough=0.9, noise=0.3, bump=0.3, scale=0.9)],
         trim=mt("ci-trim", "#C4C8C8", rough=0.8, noise=0.2), dark=mt("ci-dark", "#4A5A74", rough=0.3), lit=kit.emissive("ci-lit", "#FFC878", 1.7), metal=mt("ci-metal", "#8A96A0", rough=0.6),
         road=mt("ci-road", "#39424C", rough=0.45, noise=0.4, bump=0.35, scale=1.2), path=mt("ci-path", "#77808A", rough=0.85, noise=0.3, bump=0.3, scale=1.0), paint=mt("ci-paint", "#B8BCB8", rough=0.8, noise=0.3),
         shut=[mt("ci-shut-a", "#3F6E78", rough=0.6, noise=0.2), mt("ci-shut-b", "#6E5A7C", rough=0.6, noise=0.2), mt("ci-shut-c", "#7C6A48", rough=0.6, noise=0.2)],
         car=[mt("ci-car-a", "#48707C", rough=0.3, coat=0.5), mt("ci-car-b", "#B0A68C", rough=0.3, coat=0.5), mt("ci-car-c", "#4E5670", rough=0.3, coat=0.5)], glass=mt("ci-glass", "#6C86A0", rough=0.25), tyre=mt("ci-tyre", "#17191C", rough=0.9))
rnd = random.Random("city")


def boxes(name, L, m):
    """Many boxes (x, y, z, w, d, h) in one mesh."""
    bm = bmesh.new()
    for x, y, z, w, d, h in L:
        bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((x, y, z)) @ Matrix.Diagonal((w, d, h, 1)))
    return street.obj(name, bm, m)


# ------------------------------------------------------------------ the street
bx(0, 22, -0.1, 2 * W - 3.0, 110, 0.2, M["road"], bevel=0, name="ground-road")
for s in (-1, 1):
    bx(s * (W - 0.85), 22, 0.02, 1.75, 110, 0.28, M["path"], bevel=0.02, name="ground-path")
boxes("ground-lines", [(0, -8 + 3.2 * k, 0.005, 0.14, 1.7, 0.012) for k in range(24)] + [(-2.9 + 0.72 * k, 12.4, 0.006, 0.4, 2.6, 0.014) for k in range(9)], M["paint"])
win, lit, sill, rail, bars = [], [], [], [], [[], [], []]
for s in (-1, 1):
    y, n = -10.0, 0
    while y < 62:
        L, fl_ = rnd.choice((7.2, 8.6, 10.0)), rnd.choice((4, 5, 6, 7))
        h = 3.6 + 2.9 * fl_
        bx(s * (W + 4), y + L / 2, h / 2, 8, L - 0.08, h, M["wall"][(n + (s > 0)) % 3], bevel=0.05, name="block")
        bx(s * (W + 3.9), y + L / 2, h + 0.15, 8.3, L + 0.1, 0.35, M["trim"], bevel=0.03, name="block-cornice")
        bx(s * (W + 0.02), y + L / 2, 3.35, 0.4, L - 0.3, 0.22, M["trim"], bevel=0.03, name="block-band")
        for k in range(int(L / 2.4)):  # the ground floor: shops with their shutters down, doors
            yy = y + (k + 0.5) * L / int(L / 2.4)
            bx(s * (W - 0.02), yy, 1.5, 0.12, 1.9, 2.5, M["shut"][(k + n) % 3], bevel=0.02, name="shutter")
            bars[(k + n) % 3] += [(s * (W - 0.1), yy, 0.55 + 0.48 * q, 0.05, 1.84, 0.12) for q in range(5)]
            bx(s * (W - 0.35), yy, 2.95, 0.85, 2.0, 0.07, M["shut"][(k + n + 1) % 3], roll=s * 0.18, bevel=0.01, name="shop-awning")
        for f in range(fl_):
            for k in range(int(L / 1.8)):
                yy, zz = y + (k + 0.5) * L / int(L / 1.8), 4.75 + 2.9 * f
                (lit if rnd.random() < 0.24 else win).append((s * (W - 0.005), yy, zz, 0.06, 0.95, 1.35))
                sill += [(s * (W - 0.05), yy, zz - 0.74, 0.2, 1.15, 0.09), (s * (W - 0.03), yy, zz + 0.73, 0.12, 1.1, 0.07), (s * (W - 0.03), yy, zz, 0.1, 0.05, 1.35)]
                if (k + n) % 3 == 1:  # a balcony with its rail
                    sill.append((s * (W - 0.5), yy, zz - 0.95, 1.0, 1.6, 0.12))
                    rail += [(s * (W - 0.97), yy - 0.76 + 0.19 * q, zz - 0.5, 0.03, 0.03, 0.85) for q in range(9)] + [(s * (W - 0.97), yy, zz - 0.07, 0.06, 1.6, 0.05)]
                elif rnd.random() < 0.25:
                    sill.append((s * (W - 0.2), yy + 0.75, zz - 0.4, 0.42, 0.5, 0.45))  # an air conditioner
        y, n = y + L, n + 1
for nm, L_, m in (("block-window", win, M["dark"]), ("block-lit", lit, M["lit"]), ("block-sill", sill, M["trim"]), ("block-rail", rail, M["metal"]), *((f"shutter-bar{q}", bars[q], M["shut"][q]) for q in range(3))):
    boxes(nm, L_, m)
for k in range(8):  # street lamps (no wires over the road: the owner, on version 2, saw "black stripes")
    s, y = (-1 if k % 2 else 1), -4 + 7.5 * k
    kit.cyl((s * (W - 1.35), 2.6, -y), 0.06, 5.2, M["metal"], seg=10, r2=0.045, name="lamp-post")
    bx(s * (W - 1.9), y, 5.2, 1.2, 0.07, 0.07, M["metal"], bevel=0.01, name="lamp-arm")
    bx(s * (W - 2.45), y, 5.14, 0.42, 0.2, 0.1, M["lit"], bevel=0.02, name="lamp-head")
    if k < 6:
        kit.light("SPOT", (s * (W - 2.45), 5.0, -y), "#FFC98A", 420, size=0.2, aim=(s * (W - 2.45), 0, -y), spot=110, name="lamp-light", shadow=False)


def car(x, y, m, yaw=0.0):
    e = bpy.data.objects.new("car", None)
    kit._link(e, None)
    C3.loft  # (a lofted body: bonnet, cabin, boot)
    sec = lambda yy, w, z0, z1: [Vector((sx * w, yy, z)) for sx, z in ((-1, z0), (-1, (z0 + z1) / 2), (-0.86, z1), (0.86, z1), (1, (z0 + z1) / 2), (1, z0))]
    for nm, rows, mm in (("body", [(-2.05, 0.74, 0.4, 0.66), (-1.95, 0.84, 0.3, 0.82), (-0.9, 0.88, 0.28, 0.95), (1.2, 0.88, 0.28, 0.98), (1.95, 0.84, 0.3, 0.9), (2.05, 0.76, 0.4, 0.7)], m),
                         ("cabin", [(-0.95, 0.74, 0.9, 0.95), (-0.35, 0.72, 0.9, 1.4), (0.85, 0.72, 0.9, 1.42), (1.45, 0.74, 0.9, 0.98)], M["glass"]),
                         ("roof", [(-0.32, 0.62, 1.38, 1.43), (0.0, 0.64, 1.38, 1.47), (0.6, 0.64, 1.38, 1.47), (0.86, 0.62, 1.38, 1.44)], m)):
        bm = bmesh.new()
        rings = [[bm.verts.new(v) for v in sec(*r)] for r in rows]
        for a, b in zip(rings, rings[1:]):
            for q in range(6):
                bm.faces.new((a[q], a[(q + 1) % 6], b[(q + 1) % 6], b[q]))
        bm.faces.new(rings[0]); bm.faces.new(rings[-1])
        o = street.obj(f"car-{nm}", bm, mm, smooth=False)
        md = o.modifiers.new("b", "BEVEL"); md.width, md.segments = 0.05, 2
        o.parent = e
    for sx in (-1, 1):
        for yy in (-1.25, 1.3):
            kit.cyl((sx * 0.8, 0.32, -yy), 0.32, 0.2, M["tyre"], rot=(0, 0, math.pi / 2), seg=20, name="car-wheel", bevel=0.03).parent = e
            kit.cyl((sx * 0.9, 0.32, -yy), 0.17, 0.06, M["trim"], rot=(0, 0, math.pi / 2), seg=14, name="car-hub").parent = e
        bx(sx * 0.6, -2.03, 0.66, 0.3, 0.06, 0.14, M["lit"], bevel=0.02, name="car-light").parent = e
    e.location, e.rotation_euler = (x, y, 0), (0, 0, math.radians(yaw))


for k, (x, y, w) in enumerate(((-3.0, 2.0, 2), (3.0, 7.5, -2), (-3.0, 16.5, -1), (3.05, 21.0, 3), (-2.95, 27.0, 1), (3.0, 34.0, -2), (-3.0, 40.0, 2))):
    car(x, y, M["car"][k % 3], w)

# ------------------------------------------------------------------ dusk
sd = (0.25, 0.22, -0.9)
kit.sky("#E8946C", "#66709A", "#202C4C", strength=0.9, sun_dir=sd, sun_col="#FFB080", glow=0.4)
kit.sun((-0.35, -0.75, -0.6), "#8FA8DC", 3.0, angle=3.0)
kit.sun((-0.3, -0.35, 0.9), "#FF9C62", 2.4, angle=3.0)
kit.sun((0.9, -0.35, -0.35), "#8E9CD0", 1.7, angle=4.0, shadow=False)  # the right-hand side of the street, or its balconies are black boxes on the sky
kit.sun((-0.2, 0.9, -0.2), "#A890B8", 0.7, angle=4.0, shadow=False)     # and under the balconies
kit.haze((0, 30, -90), (300, 70, 220), "#7C86A8", 0.0035, anis=0.4)
C3.RIM = ("#FFA66A", (0.2, 1.0, 0.1), 0.8)

# ------------------------------------------------------------------ him, and who he carries
V = 0.19
Y0 = 4.0 + V * (R1 - R0)
X = -0.3
pos = lambda f: (X, Y0 - V * (f - R0))
fl = K.Flash()
her = K.person("passenger")
HOLD, HERS = {}, {}
REF = R0 + 20
LEAN = 5


def flash_pose(f):
    P = run(fl, pos(f), 0, 0.2 + V * (f - R0) / 1.2, k=0.9, lean=LEAN, arms=False)
    for b, k in (("spine", 0.35), ("chest", 0.35)):  # he holds her still
        P[b] = (P[b][0], P[b][1] * k, 0)
    P.update(HOLD if HOLD else both({}, {"L": (30, 26, 0, 84, 0), "R": (34, 12, 0, 70, 0)}, "grip"))
    hands(P, "grip")
    return look(P, nod=-6, side=kf([(R0 + 34, 0), (R0 + 46, 34), (R0 + 62, 34), (R0 + 74, 0)], f))  # a look back up at it


def her_pose(f):
    P = cradled(her, pos(REF), 0, lift=0.9)
    both(P, (26, 10, 0, 70, 0), "relax")
    P.update(HERS)
    look(P, nod=8, side=kf([(R0 + 24, 56), (R0 + 40, 46), (R0 + 58, 46), (R0 + 72, 56)], f))  # (her face to us: on version 2's first try it was the back of her hair)
    return P if f == REF else dangle(P, 0.2 + V * (f - R0) / 1.2)


Animator(fl).bake(REF, REF, flash_pose)
Animator(her).bake(REF, REF, her_pose)
HOLD.update(solve(fl, REF, cradle_hands(her), 0.02))
Animator(fl).bake(REF, REF, flash_pose)
HERS.update(solve(her, REF, cradled_hands(her, fl), 0.02))
Animator(fl).bake(R0, R1, flash_pose, lambda f: fl.act(f, mood="angry", mouth="line"))
Animator(her).bake(R0, R1, her_pose, lambda f: her.act(f, mood="wide", blink=blinks(f, 4)))
ride(her, fl, REF, range(R0, R1 + 1))

# the rest of the street, running the same way, slower than him: he leaves them behind him and comes back for them
for k, (who, at, v, seed) in enumerate((("guard", (1.05, 1.5), 0.165, 1.0), ("student", (-1.35, 2.3), 0.16, 2.0), ("baker2", (0.55, 4.6), 0.15, 3.0), ("aunt", (1.6, 3.4), 0.155, 4.0))):
    ch = K.person(who)

    def pose(f, ch=ch, at=at, v=v, seed=seed):
        P = run(ch, (at[0], Y0 + at[1] - v * (f - R0)), 0, seed * 0.37 + v * (f - R0) / (0.6 * ch.H), k=0.8, lean=14)
        return look(P, nod=-12, side=kf([(R0 + 26 + 8 * seed, 0), (R0 + 36 + 8 * seed, 34 if seed % 2 else -34), (R0 + 52 + 8 * seed, 34 if seed % 2 else -34), (R0 + 62 + 8 * seed, 0)], f))
    Animator(ch).bake(R0, R1, pose, lambda f, ch=ch, seed=seed: ch.act(f, mood="wide", mouth="open" if int(f / 14 + seed) % 2 else None, blink=blinks(f, int(seed * 9))))

bolts("zap", 8, range(R0, R1 + 1), pos, lambda f: 1.0, length=3.4)

# ------------------------------------------------------------------ the bomb
body = [(0.0, -3.3), (0.22, -3.1), (0.5, -2.3), (0.62, -1.2), (0.62, 1.7), (0.44, 2.4), (0.46, 2.9), (0.0, 2.9)]
bomb = kit.lathe((0, 0, 0), body, mt("ci-bomb", "#C9CDD0", rough=0.35, metal=0.3, noise=0.15), seg=28, name="far-bomb")
kit.lathe((0, 0, 0), [(0.63, -1.0), (0.632, -0.7), (0.632, -0.4), (0.63, -0.39)], mt("ci-bombband", "#D8902C", rough=0.5), seg=28, name="far-bomb-band", parent=bomb)
for k in range(4):
    a = math.pi / 2 * k + 0.4
    fin = boxes(f"far-bomb-fin{k}", [(0.85, 0, 2.3, 0.75, 0.06, 1.2)], M["metal"])
    fin.rotation_euler, fin.parent = (0, 0, a), bomb
flame = kit.lathe((0, 0, 0), [(0.0, 2.8), (0.4, 2.95), (0.5, 3.6), (0.3, 5.0), (0.0, 7.5)], kit.emissive("ci-flame", "#FF9A3C", 6.0), seg=20, name="far-bomb-flame", parent=bomb)
A, B_ = Vector((22, 150, 98)), Vector((2.5, 92, 36))
dirn = (B_ - A).normalized()
tail = street.puffs("far-tail", [(Vector((0.35 * math.sin(k * 1.7), 0.35 * math.cos(k * 2.3), 6.5 + 2.1 * k)), 0.55 + 0.13 * k) for k in range(20)], 41, light="#F0B48C", dark="#8C6470", fine=3)
tail.parent = bomb
bomb_at = lambda f: A.lerp(B_, (f - R0) / (R1 - R0))
for f in range(R0, R1 + 1):
    key_tr(bomb, f, loc=bomb_at(f), scale=3.4)
    key_tr(flame, f, scale=(1 + 0.15 * math.sin(f * 2.1), 1, 1 + 0.2 * math.sin(f * 1.3)))
bomb.rotation_mode = "QUATERNION"
bomb.rotation_quaternion = (-dirn).to_track_quat("Z", "Y")
kit.light("POINT", (6, 60, -95), "#FF8A40", 6.0e4, size=6, name="bomb-light", shadow=False)

# ------------------------------------------------------------------ the camera: down out of the sky, before him all the way, up to the bomb, on up
c = C
y_ = lambda f: pos(f)[1]
ride_ = lambda x, dy, z, k=1.0: (lambda f: (X + x, lerp(y_(R0 + 12), y_(f), k) + dy, z))  # (k: how much of his speed the camera has; he gains on it)
UP = c["nuclear"] - 14
take = [
    F(R0 - 1, R0 + 1, (X + 0.5, y_(R0 + 12) - 3.0, 1.6), (X, y_(R0) + 9, 22.0), 24),
    F(R0 + 12, c["emptied"] + 8, ride_(0.35, -2.7, 1.15, 0.97), ride_(0.05, 0, 1.32, 1.0), 24),
    F(c["emptied"] + 20, UP, ride_(0.75, -3.7, 0.6, 1.0), ride_(0.2, 1.0, 1.5, 1.0), 22, via=(0.3, 0, -0.1)),
    F(c["nuclear"] - 2, CITY1 - 6, (X + 0.6, y_(c["nuclear"]) - 3.6, 1.5), lambda f: tuple(bomb_at(f) + Vector((0, 0, 2))), 38, vel=(0, -0.05, 0.01), via=(0, 0, 0.4), foc=(1, 60, 20)),
    F(CITY1 + WHIP + 1, CITY1 + WHIP + 1, (X + 0.6, y_(c["nuclear"]) - 4.6, 1.8), (X, y_(c["nuclear"]) + 3, 24.0), 24),
]
S["watch"] = lambda f: Vector((*pos(f), 1.4)) if R0 + 13 < f < UP - 1 else bomb_at(f) if c["nuclear"] < f < CITY1 - 7 else None
Whip(S["cam"], [take], fstop=5.0).bake([(R0, R1)])
