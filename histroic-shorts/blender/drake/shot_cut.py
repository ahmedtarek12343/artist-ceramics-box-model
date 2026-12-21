# The hill by day, cut open like a cake, take b (run by build.py). See shots.py.
#   A green hill nobody has opened. A crack runs down it; its front half and the ground before it slide apart, and there is
#   the way he has to go, lit up piece by piece: the rope he came down and him with his flare, the clay army, the steps, the
#   silver river, the gold. In to his flare, which is the next take's first picture.
import math, os, random, sys
import bpy, bmesh
from mathutils import Matrix, Vector, noise

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE]
from dcommon import *
import hall, tomb
import street as ST
from tomb import T, tube

c = C
B0, B1 = SHOTS["b"][1:]
C3.RIM = ("#FFE2B0", (-0.5, 0.5, 0.6), 0.5)
from act_tomb import dr, pose_c, drake_face, C0, RX, RY, VA

FL = flare(dr)
mt = kit.mat
earth, grass = ST.painted("ct-earth", rough=0.97), ST.painted("ct-grass", rough=0.95)
M = tomb.materials()
H_ = hall.materials()

# ------------------------------------------------------------------ the hill
CRACK = c["nobody"] - 3
OPEN0, OPEN1 = CRACK + 7, CRACK + 30
LAMPS = [OPEN1 - 9, OPEN1 - 4, OPEN1 + 1, OPEN1 + 6]   # him, the army, the river, the gold


def hill(x, y):
    r = (abs(x) ** 2.6 + abs(y) ** 2.6) ** (1 / 2.6)
    t = clamp((6.0 - r) / 4.5)
    return 5.4 * (0.45 * t * t * (3 - 2 * t) + 0.55 * t) + 0.10 * noise.noise(Vector((x * 0.9, y * 0.9, 3))) * (0.3 + t)


def green(x, y, z):
    n = 0.5 + noise.noise(Vector((x * 0.7, y * 0.7, 1))) + 0.35 * noise.noise(Vector((x * 3.1, y * 3.1, 2)))
    return ST.mixc(ST.mixc("#6F8C3E", "#93A24A", n), "#B79A5C", 0.75 * n - 0.35)


def layers(x, z):
    """The colours of cut earth: turf, topsoil, then bands of yellow and brown that wander."""
    top = hill(x, 0.0) - z
    w = z + 0.35 * noise.noise(Vector((x * 0.35, z * 0.2, 5))) + 0.08 * noise.noise(Vector((x * 2.0, z * 2.0, 6)))
    row, u = divmod(w / 0.95, 1.0)
    cols = ("#C49A60", "#9C7048", "#D2AA6E", "#8C6444", "#B48A56")
    band = ST.mixc(cols[int(row) % 5], cols[int(row + 1) % 5], clamp((u - 0.72) / 0.28))
    k = ST.mixc(band, "#7C5C42", 0.2 + 0.5 * noise.noise(Vector((x * 4, z * 4, 7))))
    return ST.mixc("#5A4030", k, (top - 0.35) / 0.25) if top > 0.12 else kit.hexc("#6F8C3E")


def surface(name, xs, ys, parent=None):
    bm = bmesh.new()
    col = bm.verts.layers.float_color.new("Col")
    V = []
    for y in ys:
        row = []
        for x in xs:
            z = hill(x, y)
            v = bm.verts.new((x, y, z))
            v[col] = green(x, y, z)
            row.append(v)
        V.append(row)
    for a, b in zip(V, V[1:]):
        for i in range(len(xs) - 1):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    o = ST.obj(name, bm, grass, smooth=True)
    o.parent = parent
    return o


def span(a, b, n, p=1.0):
    return [a + (b - a) * (i / n) ** p for i in range(n + 1)]


halves = {}
for sx, nm in ((-1, "l"), (1, "r")):
    e = halves[sx] = bpy.data.objects.new(f"half-{nm}", None)
    kit._link(e, None)
    xs = [sx * x for x in span(0.0, 16.0, 70, 1.3)]
    ys = [-y for y in span(0.0, 20.0, 90, 1.2)]
    surface(f"ground-front-{nm}", xs if sx > 0 else xs[::-1], ys[::-1], e)
    bm = bmesh.new()  # its side, the earth it was cut through
    col = bm.verts.layers.float_color.new("Col")
    V = []
    for y in ys:
        top, row = hill(0.0, y), []
        for j in range(61):
            z = top - (top + 12.5) * j / 60
            v = bm.verts.new((0.0, y, z))
            v[col] = layers(y * 0.8 + 30, z - top + hill(y * 0.8 + 30, 0))
            row.append(v)
        V.append(row)
    for a, b in zip(V, V[1:]):
        for j in range(60):
            bm.faces.new((a[j], b[j], b[j + 1], a[j + 1]))
    ST.obj(f"ground-side-{nm}", bm, earth, smooth=False).parent = e
surface("ground-back", span(-16.0, 0.0, 64) + span(0.0, 16.0, 64)[1:], span(0.0, 16.0, 70, 1.2))

# ------------------------------------------------------------------ the way down, cut through
U = 0.125
SHAFT, WALKWAY, STEPS, DEEP, BED = (-4.25, -3.0, -1.0, 9.0), (-4.75, 3.25, -3.75, -1.0), (3.25, 4.75, -8.5, -1.0), (-4.75, 3.25, -8.5, -5.0), (-1.25, 1.0, -9.0, -8.5)
ROOMS = (SHAFT, WALKWAY, STEPS, DEEP, BED)
inside = lambda x, z: any(a < x < b and p < z < q for a, b, p, q in ROOMS)
bm = bmesh.new()
col = bm.verts.layers.float_color.new("Col")
vs = {}


def at_(i, j):
    if (i, j) not in vs:
        x, z = i * U, j * U
        z = min(z, hill(x, 0.0))
        edge = any(inside(x + a, j * U + b) for a in (-0.08, 0.08) for b in (-0.08, 0.08))
        v = vs[i, j] = bm.verts.new((x, 0.0 if edge else 0.09 * noise.noise(Vector((x * 1.7, z * 1.7, 8))) + 0.04 * noise.noise(Vector((x * 5, z * 5, 9))), z))
        v[col] = layers(x, z)
    return vs[i, j]


for i in range(-128, 128):
    for j in range(-104, 52):
        if j * U >= max(hill(i * U, 0), hill((i + 1) * U, 0)) or inside((i + 0.5) * U, (j + 0.5) * U):
            continue
        q = [at_(i, j), at_(i + 1, j), at_(i + 1, j + 1), at_(i, j + 1)]
        if len({tuple(v.co) for v in q}) == 4:
            bm.faces.new(q)
ST.obj("ground-cut", bm, earth, smooth=True)
ST.stones("ground-cut-stones", 150, lambda i, R: (lambda x, z: None if inside(x, z) or inside(x + 0.2, z) or inside(x - 0.2, z) or z > hill(x, 0) - 0.4 else Vector((x, 0.0, z)))(11 * (R("x") - 0.5), 5 - 16 * R("y")), (0.06, 0.26), mt("ct-stone", "#A08A6C", rough=0.95, noise=0.3, bump=0.5, scale=4), seed="cutst")
D_ = 3.2                                             # how deep the rooms go in
wall = mt("ct-wall", "#7D6248", rough=0.97, noise=0.45, bump=0.9, scale=1.4)
wall2 = mt("ct-wall2", "#3C4A5C", rough=0.9, noise=0.35, bump=0.5, scale=1.4)
for k, (a, b, p, q) in enumerate(((-4.25, -3.0, -1.0, 4.6), WALKWAY, STEPS, DEEP)):
    w_ = wall2 if k == 3 else wall
    ST.bx((a + b) / 2, D_ + 0.1, (p + q) / 2, b - a + 0.4, 0.2, q - p + 0.4, w_, bevel=0, name="wall-back")
    if k != 2:
        ST.bx(a - 0.1, D_ / 2 + 0.02, (p + q) / 2, 0.2, D_, q - p, w_, bevel=0, name="wall-l")
    if k in (0, 2):
        ST.bx(b + 0.1, D_ / 2 + 0.02, (p + q) / 2, 0.2, D_, q - p, w_, bevel=0, name="wall-r")
ST.bx(3.35, D_ / 2 + 0.02, -4.375, 0.2, D_, 1.25, wall, bevel=0, name="wall-mid")
fl_ = mt("ct-floor", "#77706A", rough=0.9, noise=0.4, bump=0.4, scale=2.6)
ST.bx(-0.75, D_ / 2 + 0.13, -3.85, 8.0, D_, 0.2, fl_, bevel=0.0, name="floor-up")
for a, b in ((-4.75, -1.25), (1.0, 4.75)):
    ST.bx((a + b) / 2, D_ / 2 + 0.13, -8.6, b - a, D_, 0.2, H_["pave"], bevel=0.0, name="floor-deep")
for k in range(24):  # logs over the corridor, sawn ends toward us
    x = -2.86 + 0.262 * k
    if x < 3.2:
        kit.cyl(T(x, D_ / 2 + 0.0, -1.06), 0.128, D_ + 0.06, M["log"], rot=(math.pi / 2, 0, 0), seg=14, name="roof-log", bevel=0.01)
for k in range(8):  # the deep hall: red columns with bronze collars, a beam, pearls for stars
    x = (-4.45, -2.35, 2.0, 3.0)[k % 4]
    y = 0.42 if k < 4 else 2.6
    if (k % 4) == 3:
        continue
    kit.cyl(T(x, y, -6.75), 0.13, 3.5, H_["lacquer"], seg=20, name="column")
    for z in (-8.35, -5.2):
        kit.cyl(T(x, y, z), 0.17, 0.18, H_["bronze"], seg=20, bevel=0.02, name="column-collar")
ST.bx(-0.75, 0.42, -5.12, 8.0, 0.26, 0.24, H_["lacquer"], bevel=0.02, name="roof-beam")
g = random.Random("ctpearl")
bm = bmesh.new()
for _ in range(60):
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.03 + 0.03 * g.random(), matrix=Matrix.Translation((-4.6 + 7.7 * g.random(), D_ - 0.02, -5.3 - 1.4 * g.random() ** 2)))
ST.obj("roof-pearls", bm, H_["pearl"], smooth=True)
for k in range(10):  # the steps between them, to and fro
    ST.bx(lerp(3.45, 4.45, abs((k / 4.5) % 2 - 1)), D_ / 2, -3.75 - 0.475 * (k + 1), 0.62, D_ - 0.2, 0.16, fl_, bevel=0.015, name="step")
silver = hall.mercury("ct-mercury", "y")
ST.bx(-0.125, D_ / 2 - 0.02, -8.82, 2.25, D_, 0.4, silver, bevel=0.0, name="ground-river")
# the gold at the far end: a red chest on a step, its lid up, gold heaped in it and round it
GX = -3.45
ST.bx(GX, 1.2, -8.38, 1.7, 1.3, 0.24, H_["pave"], bevel=0.02, name="floor-dais")
red_, gold = mt("ct-red", "#A8261E", rough=0.3), H_["gold"]
ST.bx(GX, 1.15, -7.98, 1.0, 0.6, 0.56, red_, bevel=0.03, name="chest")
ST.bx(GX, 1.55, -7.45, 1.0, 0.08, 0.6, red_, bevel=0.03, tilt=0.0, name="chest-lid")
for x in (-0.36, 0.36):
    ST.bx(GX + x, 1.14, -7.98, 0.1, 0.63, 0.58, gold, bevel=0.01, name="chest-band")
ST.stones("gold-heap", 160, lambda i, R: Vector((GX + 0.9 * (R("x") - 0.5), 1.15 + 0.5 * (R("y") - 0.5), -7.68 + 0.16 * R("z"))) if i < 110 else Vector((GX + 1.5 * (R("x") - 0.5), 0.72 + 0.25 * (R("y") - 0.5), -8.22)), (0.06, 0.13), gold, seed="heap")

# ------------------------------------------------------------------ who is in there
OFFS = Vector((-2.55 - VA[0], 0.95 - VA[1], -3.75))


def shift(P):
    P = dict(P)
    P["root"] = tuple(a + b for a, b in zip(P["root"][:3], OFFS)) + tuple(P["root"][3:])
    P["feet"] = {s: tuple(a + b for a, b in zip(q[:3], OFFS)) + tuple(q[3:]) for s, q in P["feet"].items()}
    return P


Animator(dr).bake(B0, B1, lambda f: breathe(shift(pose_c(f)), f), lambda f: drake_face(max(f, C0)))
tube("rope", [(RX + OFFS.x, RY + OFFS.y, z, 0.02) for z in (5.2, 2.0, -1.0, -3.72)], M["hemp"])
for k in range(5):
    for q in range(2):
        statue_copy((k * 3 + q * 2) % 8, (-0.75 + 0.82 * k, 0.75 + 1.15 * q), -90.0, name=f"army{k}{q}").location.z = -3.75

# ------------------------------------------------------------------ trees, on the halves and behind
g = random.Random("cttrees")
trunk, leaf = mt("ct-trunk", "#6E523A", rough=0.95), mt("ct-leaf", "#7F9E4C", rough=0.95, noise=0.4, scale=2.0)
bms = {k: (bmesh.new(), bmesh.new()) for k in (-1, 0, 1)}
n_ = 0
while n_ < 120:
    x, y = 24 * (g.random() - 0.5), -9.5 + 21 * g.random()
    if abs(x) < 0.55 or (abs(y) < 0.6) or (abs(x) < 2.0 and y < -6):
        continue
    n_ += 1
    k = 0 if y > 0 else 1 if x > 0 else -1
    z, r = hill(x, y), 0.26 + 0.26 * g.random()
    p = Vector((x, y, z + r * 1.7))
    bmesh.ops.create_cone(bms[k][1], cap_ends=True, segments=8, radius1=0.05, radius2=0.035, depth=r * 1.6, matrix=Matrix.Translation((x, y, z + r * 0.7)))
    for j in range(6):  # a crown of a few round clumps, not one ball
        a_ = j * 1.257 + x
        pc = p + (Vector((0.55 * r * math.cos(a_), 0.55 * r * math.sin(a_), 0.12 * r * ((j * 7) % 3 - 1))) if j else Vector((0, 0, 0.5 * r)))
        for q in bmesh.ops.create_icosphere(bms[k][0], subdivisions=3, radius=r * (0.62 + 0.1 * (j % 3)), matrix=Matrix.Translation(pc))["verts"]:
            q.co += 0.35 * r * noise.noise(q.co * 7.0) * (q.co - pc).normalized()
for k, (a, b) in bms.items():
    for bm, m, nm in ((a, leaf, "tree-top"), (b, trunk, "tree-trunk")):
        ST.obj(f"{nm}{k}", bm, m, smooth=True).parent = halves.get(k)
ST.bx(0, 520, -0.4, 1600, 1000, 0.6, mt("ct-plain", "#A9A566", rough=1.0, noise=0.4, scale=0.02), bevel=0, name="ground-plain")
bm = bmesh.new()
for lay, (d, h0, amp) in enumerate(((240, 7, 16), (420, 18, 40))):  # far hills
    rows = [[bm.verts.new((x * 9.0, d, z * (h0 + amp * (0.5 + noise.noise(Vector((x * 0.12, lay * 9.0, 0))))))) for x in range(-50, 51)] for z in (0, 1)]
    for i in range(100):
        bm.faces.new((rows[0][i], rows[0][i + 1], rows[1][i + 1], rows[1][i]))
ST.obj("far-hills", bm, kit.emissive("ct-far", "#8FA6B4", 0.75))

# ------------------------------------------------------------------ it opens
apart = lambda f: kf([(CRACK, 0.0), (CRACK + 2, 0.07, strike), (OPEN0, 0.09), (OPEN1, 8.2)], f)
for sx, e in halves.items():
    for f in range(B0 - 1, B1 + 1):
        key_tr(e, f, loc=(sx * apart(f), 0, 0.02 * math.sin(f * 2.7) * (CRACK <= f < OPEN1 - 4)))
for k in range(26):  # dust along the crack, running down the hill toward us
    y = 0.2 - 11.5 * (k + 0.7 * math.sin(k * 5.3)) / 25
    dust(f"dust-crack{k}", (0.1 * math.sin(k * 2.1), y, hill(0, y) + 0.06), CRACK + k // 5, (0.62 + 0.22 * math.sin(k * 3.7)) * (1 - 0.6 * k / 25), k=0.6, up=6, hold=5, down=20, drift=(0.012 * math.sin(k * 1.9), 0, 0.016), light="#D8BC92", dark="#8E6E4C", seed=400 + k)
crumb = mt("ct-crumb", "#8C6440", rough=0.97, noise=0.4, bump=0.8, scale=3)
R = random.Random("ctcrumb")
for k in range(34):  # earth coming off the edges as they part
    sx, z0 = (-1) ** k, 4.6 * R.random() - 0.4
    o = ST.stones(f"crumb{k}", 1, lambda i, r_: Vector(), (0.08, 0.32), crumb, seed=f"cr{k}")
    f0 = OPEN0 + 2 + int(16 * R.random())
    a = Vector((sx * (apart(f0) - 0.1), -0.3 - 3.0 * R.random(), z0))
    b = Vector((a.x + sx * 0.6 * R.random(), a.y - 0.3, -12.5))
    bake_by(o, range(B0, B1 + 1), lambda f, a=a, b=b, f0=f0, k=k: (*flight(f, f0, a, b, 46, (0, 0, 0), (5, 3, k % 4)), 1e-4 if f < f0 or f > f0 + 45 else 1.0))

# ------------------------------------------------------------------ light: the day outside; inside, one lamp after another
kit.sky("#F2E4C2", "#9CC6DC", "#4E8CC4", strength=1.1, clouds=0.5, cloud_lit="#FFF8E8", cloud_dark="#B4C2CE")
day = kit.sun((0.46, -0.60, -0.66), "#FFEBC8", 4.4, angle=1.0)
for f, e in ((B0, 4.4), (c["years"] - 20, 4.4), (c["years"] - 4, 0.15)):  # (in there it is dark but for his flare)
    energy_key(day, f, e)
energy_key(FL["light"], B0, 0)
burst = lambda f0, e: [(B0, 0.0), (f0, 0.0), (f0 + 2, 1.7 * e), (f0 + 6, e), (B1, e)]
for f, e in burst(LAMPS[0], 170):
    energy_key(FL["light"], f, e)
for (x, y, z), col, e, k in (((-3.4, 0.5, -1.7), "#FF9A62", 60, 0), ((0.2, -0.35, -1.6), "#FFB05E", 120, 1), ((2.6, -0.35, -1.7), "#FFB05E", 100, 1), ((4.0, -0.2, -5.6), "#FFB05E", 70, 1), ((-0.1, -0.25, -6.3), "#BFD8FF", 190, 2), ((2.0, 0.0, -6.5), "#9CC0F0", 80, 2),
                             ((GX, 0.25, -6.7), "#FFC24E", 190, 3), ((GX, 1.0, -7.1), "#FFD070", 60, 3)):
    lt = kit.light("POINT", T(x, y, z), col, 0, size=0.25, name="room-lamp", shadow=False)
    for f, q in burst(LAMPS[k], e):
        energy_key(lt, f, q)

# ------------------------------------------------------------------ the camera
FIRE = {f: bone_world(dr, "hand.L", f) for f in range(C0, C0 + 40)}
fire = lambda f: FIRE[min(max(f, C0), C0 + 39)]
take = [
    F(B0 - 2, B0 - 1, (0.0, -14.6, 2.6), (0.0, -6.0, 24.0), 25),
    F(B0 + 9, OPEN0 - 1, (0.0, -14.6, 2.5), (0.0, 0.0, 1.6), 25, vel=(0, 0.02, 0), foc=(0, -2, 2)),                               # a green hill
    F(OPEN0 + 11, c["years"] - 18, (0.0, -14.6, 0.9), (0.0, 0.0, -1.9), 25, vel=(0, 0.035, -0.004), foc=(0, 0.6, -3)),            # and what is in it
    F(C0 - 8, B1 + 2, lambda f: tuple(fire(f) + Vector((-0.2, -0.85, 0.06))), lambda f: tuple(fire(f)), 26, via=(0, 0, 0.3)),     # in, to his flare (shot_tomb.take_c starts here)
]
Whip(S["cam"], [take], fstop=5.6, shakes=[(CRACK, 1.2), (OPEN0 + 6, 0.6), (OPEN1 - 2, 0.6)]).bake(S["spans"])
print("CUT", CRACK, OPEN0, OPEN1, LAMPS)
