# The top of the mound at night, takes e and i (run by build.py). See shots.py.
#   e  over his head: a probe is driven into the dirt, once, twice; the needle climbs, and slams into the red on "high".
#   i  he shoots out of his hole in a cloud of dust, alive; all he brought is one flake of paint, and that blows away; the
#      ground behind him goes too; he lights a new flare, very pleased with himself, and steps on a stone: the film's first frame.
import math, os, random, sys
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE]
from dcommon import *
import land
import street as ST

c = C
(E0, E1), (I0, I1) = (SHOTS[k][1:] for k in "ei")
M = land.build_mound()
C3.RIM = ("#B9CBF4", (-0.55, 0.7, 0.45), 0.6)  # the moon, behind them
from act_tomb import dr, a_step, OUT, FLARE_L, FLARE_R, STOP

FL = flare(dr)

# ================================================================== e: the probe
HIT0, HIT1 = c["dirt"] - 8, c["dirt"]              # it goes in, and again, deeper
HIGH = c["high"]
pr = M["probe"]
pz = lambda f: kf([(E0, 0.75), (HIT0 - 5, 0.9), (HIT0, -0.10, strike), (HIT0 + 2, -0.10), (HIT1 - 3, -0.06), (HIT1 + 1, -0.36, strike), (HIT1 + 3, -0.35), (I0 - 2, -0.35)], f)
for f in range(E0 - 1, E1 + 2):
    t0, t1 = f - HIT0, f - HIT1 - 1
    w = sum(0.05 * math.exp(-t / 4) * math.sin(t * 1.7) for t in (t0, t1) if t >= 0)
    key_tr(pr, f, loc=(0, 0, pz(f)), rot=(0, w * 0.6, 0))
needle = lambda f: kf([(E0, 9.0), (HIT1 + 6, 9.0), (HIGH - 14, 46.0), (HIGH - 10, 40.0), (HIGH - 5, 62.0), (HIGH, 156.0, strike), (HIGH + 4, 138.0), (HIGH + 8, 150.0)], f) + (2.6 * math.sin(f * 1.9) if f > HIGH + 3 else 1.5 * math.sin(f * 1.1))
e0 = M["meter"].location.copy()
for f in range(E0 - 1, E1 + 2):
    key_tr(M["needle"], f, rot=(0, math.radians(needle(f)), 0))
    j = 0.016 * math.exp(-max(0, f - HIGH) / 5) * (f >= HIGH) + 0.02 * sum(math.exp(-(f - h) / 3) * (f >= h) for h in (HIT0, HIT1 + 1))  # the needle hits its stop so hard that the box hops
    key_tr(M["meter"], f, loc=e0 + Vector((0, 0, abs(j * math.sin(f * 2.3)))))
R = random.Random("probe")
AT_P = Vector((-0.2, 0.12, 0.02))
for k in range(18):
    f0 = (HIT0 if k < 8 else HIT1 + 1) + k % 2
    a_ = R.random() * 6.28
    o = ST.stones(f"clod-e{k}", 1, lambda i, r_: Vector(), (0.02, 0.06), M["clod"], seed=f"pe{k}")
    b = AT_P + Vector((0.45 * math.cos(a_) * (0.4 + R.random()), 0.45 * math.sin(a_) * (0.4 + R.random()), 0.02))
    n = 12 + int(5 * R.random())
    bake_by(o, range(E0, E1 + 1), lambda f, b=b, f0=f0, n=n: (AT_P.lerp(b, clamp((f - f0) / n)) + Vector((0, 0, 4 * 0.24 * clamp((f - f0) / n) * (1 - clamp((f - f0) / n)))), (0.3 * min(n, max(0, f - f0)), 0.2 * min(n, max(0, f - f0)), 0), 1e-4 if f < f0 else 1.0))
for k in range(8):
    dust(f"dust-hit{k}", AT_P + Vector((0.07 * math.cos(k * 1.6), 0.07 * math.sin(k * 1.6), 0.0)), HIT0 if k < 4 else HIT1 + 1, 0.06, up=4, hold=5, down=16, drift=(0.005 * math.cos(k * 1.6), 0.005 * math.sin(k * 1.6), 0.004), light="#8C7A68", dark="#4A3E36", seed=220 + k)

# ================================================================== i: out
HOLE, CAVE = (Vector((p.x, p.y, 0.0)) for p in (land.HOLE_M, land.CAVE))
L1 = (-0.12, 2.92)                                 # where he comes down, on his knees
OUT0 = I0 + 7
N1, N2 = 9, 10                                     # up out of it, and down
LANDI = OUT0 + N1 + N2
ALIVE = max(c["alive"], LANDI + 15)
HANDS_ = c["hands"]
RISE = HANDS_ + 24
GONE = c["traps"] - 1                              # the ground behind him goes
HOP = GONE + 5
L2 = (0.10, 2.42)
HOPPED = HOP + 11
LIGHT = c["tell"]                                  # a new flare
BACK = 24                                          # frames before the end: the step
END = I1


def i_out(f):
    t = f - OUT0
    u = ease(clamp((t - N1 + 3) / (N2 + 3)))
    z = lerp(-2.1, 0.55, 1 - (1 - clamp(t / N1)) ** 2) if t < N1 else max(0.0, 0.55 - 0.5 * G * (t - N1) ** 2)
    at = (lerp(HOLE.x, L1[0], u), lerp(HOLE.y, L1[1], u))
    P = stand(dr, at, 0.0, wide=lerp(0.6, 1.3, u))
    x, y, _, yaw = P["root"][:4]
    P["root"] = (x, y, z, yaw)
    for s, k in (("L", 0.26), ("R", 0.10)):
        fx, fy, fz, fyaw = P["feet"][s][:4]
        P["feet"][s] = (fx, fy + 0.10 * (1 - u), fz + z + k * math.sin(math.pi * clamp(t / (N1 + N2))), fyaw, 30 * (1 - u))
    P["spine"] = (lerp(-6, 26, u), 0, 0)
    P.update(armseq([(OUT0, (20, 152, 0, 8, 0)), (OUT0 + N1 - 1, (24, 122, 0, 18, 0)), (LANDI, (56, 40, 0, 26, 0))], f, "L"))
    P.update(armseq([(OUT0, (20, 158, 0, 12, 0)), (OUT0 + N1 - 1, (24, 106, 0, 30, 0)), (LANDI, (52, 44, 0, 26, 0))], f, "R"))
    return look(hands(P, "open"), nod=lerp(-34, 6, u))


def i_knees(f):
    """Down on his knees; two coughs; then up come his arms: alive."""
    k = ease(clamp((f - LANDI) / 6))
    s, P = stand(dr, L1, 0.0, wide=1.3), kneel(dr, L1, 0.0, sit=0.35)
    P["hip_z"] = lerp(-0.12, P["hip_z"], k)
    P["feet"] = {q: tuple(lerp(a, b, k) for a, b in zip((*s["feet"][q][:4], 0), P["feet"][q])) for q in "LR"}
    h = pulse(f, LANDI + 6, 2, 0, 3)
    up_ = ease(clamp((f - ALIVE + 7) / 7)) * (1 - ease(clamp((f - ALIVE - 12) / 7)))
    P["spine"], P["chest"] = (kf([(LANDI, 26), (LANDI + 5, 30), (ALIVE - 6, 20), (ALIVE + 1, -9), (ALIVE + 12, -7), (ALIVE + 19, 7), (HANDS_, 9), (HANDS_ + 12, 2), (RISE, 6)], f) + 12 * h, 0, 0), (8 * h - 4 * up_, 0, 0)
    for s_ in "LR":
        P.update(armseq([(LANDI, (54, 42, 0, 26, 0)), (LANDI + 6, (26, 12, 0, 22, 0)), (ALIVE - 7, (26, 12, 0, 22, 0)), (ALIVE + 1, (76, 82, 0, 30, 0)), (ALIVE + 11, (72, 80, 0, 36, 0)),
                         (HANDS_ - 12, (30, 14, 0, 74, 0)), (HANDS_ + 5, (34, 14, 0, 72, 0)), (HANDS_ + 13, (24, 44, 0, 78, 0)), (HANDS_ + 19, (24, 44, 0, 78, 0)), (RISE + 2, (10, 14, 0, 30, 0))], f, s_))
        sx = 1 if s_ == "L" else -1
        flat = kf([(ALIVE + 12, 0), (HANDS_ - 11, 1), (RISE - 4, 1), (RISE + 2, 0)], f)
        P[f"hand.{s_}"] = (0, sx * S.get("palm", (90,))[0] * flat, 0)
    sh = pulse(f, HANDS_ + 15, 4, 4, 5)  # a shrug
    P["chest"] = (P["chest"][0] - 5 * sh, 0, 0)
    return look(hands(P, "open"), nod=kf([(LANDI, 8), (LANDI + 6, 20), (ALIVE - 5, 16), (ALIVE + 1, -10), (ALIVE + 12, -8), (HANDS_ - 12, 24), (HANDS_ + 4, 24), (HANDS_ + 13, -8), (RISE, -4)], f) + 16 * h,
                side=kf([(ALIVE + 14, 0), (HANDS_ - 12, -12), (HANDS_ - 4, 12), (HANDS_ + 3, 8), (HANDS_ + 12, 30), (HANDS_ + 20, 0)], f), tilt=kf([(ALIVE - 2, 0), (ALIVE + 4, 7), (ALIVE + 14, 0), (HANDS_ + 13, 0), (HANDS_ + 17, 12), (RISE, 0)], f))


def i_up(f):
    """One foot under him, and up."""
    k = ease(clamp((f - RISE) / 11))
    P, q = stand(dr, L1, 0.0, wide=1.15), kneel(dr, L1, 0.0, sit=0.35)
    P["hip_z"] = lerp(q["hip_z"], -0.04, k)
    for s, d in (("L", 0.0), ("R", 0.25)):
        u = ease(clamp((f - RISE) / 11 * 1.35 - d))
        a, b = q["feet"][s], P["feet"][s]
        P["feet"][s] = (lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u) + 0.08 * math.sin(math.pi * u), lerp(a[3], b[3], u), lerp(a[4], 0, u))
    P["spine"] = (24 * math.sin(math.pi * k) + 2, 0, 0)
    br = math.sin((f - RISE - 9) * 1.1) * clamp((f - RISE - 9) / 3)  # he knocks the dust off his front
    P.update(arm("L", 24 + 6 * br, 10, -20, 70 + 14 * br, 0)); P.update(arm("R", 24 - 6 * br, 10, -20, 70 - 14 * br, 0))
    return look(hands(P, "open"), nod=kf([(RISE, 0), (RISE + 6, 16), (GONE, 14)], f))


def i_gone(f):
    """It drops away at his heels: he looks round at it, and jumps."""
    t = f - HOP
    n = HOPPED - HOP - 3
    u = clamp((t - 3) / n)
    z = 0.5 * G * max(0, t - 3) * max(0, n - t + 3) * 1.25
    turn_ = kf([(GONE, 0), (GONE + 4, 1), (HOP + 1, 1), (HOP + 5, 0)], f)
    P = stand(dr, (lerp(L1[0], L2[0], u), lerp(L1[1], L2[1], u)), 0.0, wide=1.25)
    x, y, _, yaw = P["root"][:4]
    P["root"] = (x, y, z, yaw)
    for s, k in (("L", 0.3), ("R", 0.18)):
        fx, fy, fz, fyaw = P["feet"][s][:4]
        P["feet"][s] = (fx, fy + 0.16 * math.sin(math.pi * u), fz + z + k * math.sin(math.pi * u), fyaw, 30 * math.sin(math.pi * u))
    P["hip_z"] = kf([(GONE, -0.04), (GONE + 4, -0.10), (HOP + 2, -0.24), (HOP + 5, -0.03), (HOPPED, -0.05), (HOPPED + 4, -0.26), (HOPPED + 12, -0.05)], f)
    P["spine"] = (kf([(GONE, 2), (GONE + 4, -8), (HOP + 2, 24), (HOP + 6, 2), (HOPPED + 4, 22), (HOPPED + 12, 2)], f), -26 * turn_, 0)
    for s_, o in (("L", 0), ("R", 1)):
        P.update(armseq([(GONE, (24, 12, 0, 70, 0)), (GONE + 4, (40, 64, 0, 40, 0)), (HOP + 2, (-30, 34, 0, 30, 0)), (HOP + 6, (30, 112 - 18 * o, 0, 20, 0)), (HOPPED, (50, 76, 0, 24, 0)), (HOPPED + 5, (40, 44, 0, 50, 0)), (HOPPED + 13, (12, 14, 0, 26, 0))], f, s_))
    return look(hands(P, "open"), nod=kf([(GONE, 10), (GONE + 4, 14), (HOP + 2, 0)], f), side=-62 * turn_ + kf([(HOPPED + 3, 0), (HOPPED + 8, -56), (HOPPED + 14, -56), (HOPPED + 20, 0)], f))


def i_light(f):
    """Out from behind his back: a new one. A twist, a spit of sparks, and he holds it up, off to the next."""
    P = stand(dr, L2, 0.0, wide=1.1)
    P["hip_z"] = -0.04
    k = kf([(LIGHT, 0), (LIGHT + 5, 1)], f)
    P["spine"], P["chest"] = (lerp(2, -5, k), 0, 0), (-3 * k, 0, 0)
    P.update(armseq([(LIGHT - 12, (-34, 16, 0, 56, 0)), (LIGHT - 8, (-34, 16, 0, 56, 0)), (LIGHT - 1, (46, 20, 0, 84, 0)), (LIGHT + 6, (64, 56, 0, 64, 0)), (END - BACK, OUT)], f, "L"))
    P.update(armseq([(LIGHT - 12, (12, 14, 0, 26, 0)), (LIGHT - 2, (50, -2, -30, 92, 0)), (LIGHT + 1, (50, -2, -30, 92, 0)), (LIGHT + 6, (30, 44, 0, 70, 0)), (END - BACK, (2, 14, 0, 26, 0))], f, "R"))
    return look(hands(P, {"L": "grip" if f > LIGHT - 11 else "relax", "R": "point" if LIGHT - 4 < f < LIGHT + 3 else "relax"}), nod=kf([(LIGHT - 6, 4), (LIGHT, 12), (LIGHT + 6, -6), (END - BACK, -4)], f), side=kf([(LIGHT - 6, 0), (LIGHT, 14), (LIGHT + 7, 0)], f), tilt=kf([(LIGHT + 4, 0), (LIGHT + 10, -7), (END - BACK, -5)], f))


def i_step(f):
    """Off he goes: the left foot, then the right one, down on a stone. (The last frame is the one before the first.)"""
    g_ = f - END
    last = a_step(min(g_, 0) if g_ > -9 else -9)
    if g_ >= -8:
        return last
    u = clamp((f - (END - BACK)) / (BACK - 8))
    s = stand(dr, L2, 0.0, wide=1.1)
    P = dict(last)
    e = ease(u)
    P["root"] = tuple(lerp(a, b, e) for a, b in zip(s["root"][:4], last["root"][:4]))
    ul, ur = ease(clamp(u / 0.55)), ease(clamp((u - 0.45) / 0.55))
    P["feet"] = {q: tuple(lerp(a, b, v) + (0.07 * math.sin(math.pi * v) if i == 2 else 0) for i, (a, b) in enumerate(zip(s["feet"][q][:4], last["feet"][q][:4]))) for q, v in (("L", ul), ("R", ur))}
    P["hip_z"] = lerp(-0.04, last["hip_z"], e)
    return P


def pose_i(f):
    return acts(f, [(-99, i_out, 0), (LANDI, i_knees, 3), (RISE, i_up, 3), (GONE, i_gone, 4), (LIGHT - 12, i_light, 7), (END - BACK, i_step, 8)])


def face(f):
    dr.act(f, mood=step([(0, "wide"), (LANDI, "sad"), (ALIVE - 4, "happy"), (HANDS_ - 9, "neutral"), (HANDS_ + 1, "wide"), (HANDS_ + 10, "sad"), (HANDS_ + 17, "smirk"), (GONE + 2, "wide"), (HOPPED + 14, "smirk"), (LIGHT + 3, "happy"), (END - 10, "neutral")], f),
           mouth=step([(0, "open"), (LANDI, "grit"), (LANDI + 4, "o"), (ALIVE - 4, "open"), (ALIVE + 13, "smile"), (HANDS_ - 9, "line"), (HANDS_ + 1, "o"), (HANDS_ + 12, "frown"), (HANDS_ + 17, "smirk"), (GONE + 2, "o"), (HOP + 2, "grit"), (HOPPED + 5, "o"), (HOPPED + 14, "line"), (LIGHT + 3, "smile")], f),
           blink=max(pulse(f, LANDI + 6, 2, 2, 3), pulse(f, ALIVE + 15, 2, 0, 2), pulse(f, HANDS_ + 9, 2, 1, 2), pulse(f, HOPPED + 13, 2, 0, 2), pulse(f, END - BACK - 3, 2, 0, 2)),
           gaze=kf([(ALIVE + 12, (0, 0)), (HANDS_ - 10, (0, -1.3)), (HANDS_ + 2, (0, -1.2)), (HANDS_ + 7, (1.3, 0.6)), (HANDS_ + 15, (1.0, 0.8)), (HANDS_ + 19, (0, 0)), (GONE + 1, (0, 0)), (GONE + 4, (-1.5, -0.4)), (HOP + 2, (0, 0)), (HOPPED + 8, (-1.4, 0)), (HOPPED + 15, (0, 0)), (LIGHT - 2, (0.5, -0.8)), (LIGHT + 5, (0, 0))], f))


for a, b in ((E0, E0), (I0, I1)):  # (he is down there somewhere in e: out of the picture)
    Animator(dr).bake(a, b, lambda f: pose_i(max(f, I0)), lambda f: face(max(f, I0)))

# the flare: not in his hand until he takes it from behind his back; then it catches
for o in (FL["stick"], FL["burn"]):
    for f, v in ((E0, True), (LIGHT - 9 if o is FL["stick"] else LIGHT, False)):
        o.hide_render = v
        o.keyframe_insert("hide_render", frame=f)
for f, e in ((E0, 0), (LIGHT - 1, 0), (LIGHT + 1, 150), (LIGHT + 4, 60), (LIGHT + 8, 90), (END, 85)):
    energy_key(FL["light"], f, e)

# what he brought out: one flake of red paint in his palm
FLY_OFF = HANDS_ + 3
red = kit.mat("hl-flake-red", "#C8362A", rough=0.5)
import bmesh
bm = bmesh.new()
V = [[bm.verts.new((0.034 * (i / 3 - 1), 0.026 * (j / 3 - 1), 0.012 * abs(i / 3 - 1) ** 2)) for i in range(7)] for j in range(7)]
for a, b in zip(V, V[1:]):
    for i in range(6):
        bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
fl = kit.mesh_obj("flake-last", bm, red, smooth=True)
fl.modifiers.new("thick", "SOLIDIFY").thickness = 0.003
PALM = {f: bone_world(dr, "hand.R", f, 0.75) for f in range(ALIVE + 10, FLY_OFF + 1)}


def last_flake(f):
    if f <= FLY_OFF:
        return PALM[max(f, ALIVE + 10)] + Vector((0, 0, 0.045)), (0.1 * math.sin(f), 0, 0.5), 1.0 if f >= ALIVE + 14 else 1e-4
    t = f - FLY_OFF
    p = PALM[FLY_OFF] + Vector((0.026 * t, 0.004 * t, 0.045 + 0.018 * t + 0.03 * math.sin(t * 0.5) + 0.0004 * t * t))
    return p, (0.4 * t, 0.25 * t, 0.5 + 0.3 * t), 1.0 if t < 40 else 1e-4


bake_by(fl, range(I0, I1 + 1), last_flake)

# the dust: out of the hole with him, and when the ground goes
for k in range(24):
    g_ = R.random() * 6.28
    near = k < 9
    at = (HOLE.x + (0.9 * (R.random() - 0.3) if near else 0.35 * math.cos(g_)), HOLE.y - (1.6 * R.random() if near else 0.35 * math.sin(g_)), 0.5 + 0.7 * R.random() if near else 0.1 + 0.3 * R.random())
    dust(f"dust-out{k}", at, I0 - 14 if near else I0 + 2 + k // 2, 0.55 if near else 0.4, k=0.9 + 0.5 * R.random(), up=8, hold=10 if near else 14, down=26, drift=(0.008 * math.cos(g_), 0.008 * math.sin(g_), 0.012 + 0.01 * R.random()), light="#9A8776", dark="#54473C", seed=240 + k)
for k in range(20):
    a_, v = R.random() * 6.28, R.random()
    o = ST.stones(f"clod-i{k}", 1, lambda i, r_: Vector(), (0.04, 0.15), M["clod"], seed=f"pi{k}")
    a, b = HOLE + Vector((0.3 * math.cos(a_), 0.3 * math.sin(a_), 0.0)), HOLE + Vector(((0.9 + 0.9 * v) * math.cos(a_), (0.9 + 0.9 * v) * math.sin(a_), 0.03))
    if abs(b.x - L1[0]) < 0.5 and b.y < 3.5:
        b.x += 0.9 * (1 if b.x > L1[0] else -1)
    n = 18 + int(6 * v)
    f0 = OUT0 + 3 + k % 4
    bake_by(o, range(I0, I1 + 1), lambda f, a=a, b=b, f0=f0, n=n, v=v, k=k: (a.lerp(b, clamp((f - f0) / n)) + Vector((0, 0, 4 * (0.6 + 0.6 * v) * clamp((f - f0) / n) * (1 - clamp((f - f0) / n)))), (0.25 * min(n, max(0, f - f0)), 0.2 * min(n, max(0, f - f0)), k), 1e-4 if f < f0 else 1.0))
tf = M["turf"]
t0_ = tf.location.copy()
for f in range(I0 - 1, I1 + 1):
    t = max(0, f - GONE)
    key_tr(tf, f, loc=t0_ + Vector((0, 0.004 * t, -0.012 * t - 0.5 * G * t * t)) if t < 30 else t0_ + Vector((0, 0, -8)), rot=(0.02 * t, 0.012 * t, 0))
for k in range(12):
    g_ = k * 0.52
    dust(f"dust-cave{k}", CAVE + Vector((0.45 * math.cos(g_), 0.45 * math.sin(g_), 0.05)), GONE + 3 + k % 5, 0.24, up=6, hold=8, down=24, drift=(0.006 * math.cos(g_), 0.004 * math.sin(g_), 0.012), light="#8C7A68", dark="#4A3E36", seed=270 + k)
for k in range(4):
    dust(f"dust-knees{k}", (L1[0] - 0.2 + 0.13 * k, L1[1] - 0.05, 0.04), LANDI, 0.13, seed=290 + k, drift=(0.006 * (k - 1.5), -0.004, 0.003))
    dust(f"dust-hop{k}", (L2[0] - 0.2 + 0.13 * k, L2[1] - 0.05, 0.04), HOPPED, 0.11, seed=295 + k, drift=(0.006 * (k - 1.5), -0.004, 0.003))
for k in range(16):  # it catches: a spit of sparks off the end of it
    o = kit.ball((0, 0, 0), (0.007,) * 3, kit.emissive("ld-spark", "#FFB070", 14.0), name=f"spark{k}", sub=1)
    tip = bone_world(dr, "hand.L", LIGHT, 1.0) + Vector((0, -0.1, 0.02)) if k == 0 else tip
    a_, v = R.random() * 6.28, 0.3 + 0.7 * R.random()
    d_ = Vector((0.5 * v * math.cos(a_), -0.35 * v, 0.35 + 0.5 * v * abs(math.sin(a_))))
    bake_by(o, range(I0, I1 + 1), lambda f, d_=d_, k=k, tip=tip: (tip + d_ * clamp((f - LIGHT - k % 3) / 14) - Vector((0, 0, 0.7 * clamp((f - LIGHT - k % 3) / 14) ** 2)), (0, 0, 0), 1.0 - 0.8 * clamp((f - LIGHT - k % 3) / 14) if LIGHT + k % 3 <= f < LIGHT + k % 3 + 14 else 1e-4))

# ------------------------------------------------------------------ light
deep = kit.light("POINT", land.T(HOLE.x, HOLE.y - 0.1, -0.9), "#FF7A3C", 0, size=0.3, name="hole-glow", shadow=False)
for f, e in ((E0, 22), (E1, 22), (I0, 60), (OUT0 + 8, 40), (LANDI + 10, 9), (GONE, 6), (GONE + 8, 2)):  # (his flare, still burning down there)
    energy_key(deep, f, e)
kit.light("AREA", land.T(1.6, 0.4, 2.4), "#C9D6F6", 34, size=(1.2, 1.2), aim=land.T(0, 2.9, 0.9), name="moon-face", shadow=False)
kit.light("POINT", land.T(-0.5, 1.4, 0.5), "#FFC79A", 9, size=0.5, name="face-warm", shadow=False)

# ------------------------------------------------------------------ the camera
DIAL = Vector((0.24, 0.05, 0.19))
take_e = [
    F(E0 - 2, E0, (-0.02, -1.9, 0.62), (0.0, 0.0, -0.5), 26),
    F(E0 + 8, HIT1 + 7, (-0.06, -1.28, 0.42), (0.0, 0.5, 0.42), 24, vel=(0.0012, 0.006, 0), foc=(-0.1, 0.1, 0.2)),   # the top of the mound, his hole glowing behind; it goes in
    F(HIGH - 17, E1 - 7, tuple(DIAL + Vector((-0.05, -0.66, 0.13))), tuple(DIAL + Vector((0.008, 0.0, 0.045))), 38, vel=(0.0003, 0.0013, 0), foc=tuple(DIAL)),  # the needle
    F(E1 + 2, E1 + 3, tuple(DIAL + Vector((-0.07, -0.6, 0.1))), tuple(DIAL + Vector((-0.06, 0.0, -0.6))), 34),
]
take_i = [
    F(I0 - 2, ALIVE - 3, (0.62, 0.62, 0.86), (-0.30, 3.75, 0.98), 22, vel=(-0.002, 0.009, 0), foc=lambda f: tuple(Vector((HOLE.x, HOLE.y, 1.0)).lerp(Vector((L1[0], L1[1], 1.0)), clamp((f - OUT0 - 6) / 12)))),   # here he comes
    F(ALIVE + 7, HANDS_ + 11, (0.05, 1.12, 1.12), (-0.10, 2.9, 0.86), 27, vel=(-0.0008, 0.0022, 0), foc=(L1[0], L1[1] - 0.15, 1.1)),                                                                               # alive; and with nothing
    F(HANDS_ + 26, LIGHT - 14, (0.78, -0.42, 1.18), (-0.02, 3.0, 0.86), 23, vel=(-0.0012, 0.004, 0), foc=lambda f: (0, lerp(L1[1], L2[1], clamp((f - HOP) / 10)), 1.3)),                                             # the ground goes too
    F(LIGHT - 1, END - BACK - 2, (0.22, 0.86, 1.42), (0.10, 2.4, 1.38), 27, vel=(-0.0006, 0.0016, 0), foc=(L2[0], L2[1] - 0.1, 1.55)),                                                                                # and he is off again
    F(END - 12, END + 2, lambda f: (0.02, 0.80 + 0.002 * max(0, f - END + 2), 0.09), lambda f: (0.08, 1.9, 0.72), 16, via=(0.0, -0.05, 0.0), foc=(0.05, 1.7, 0.9)),                                                   # (frame 0's own framing)
]
Whip(S["cam"], [take_e, take_i], fstop=5.0, shakes=[(HIT0, 0.8), (HIT1 + 1, 1.0), (HIGH, 0.5), (LANDI, 0.8), (GONE + 1, 1.0), (HOPPED, 0.6)]).bake(S["spans"])


def watch(f):
    if OUT0 + 8 < f < END - 12 and not any(p["b"] < f < q["a"] for p, q in zip(take_i, take_i[1:])):
        r = pose_i(f)["root"]
        return Vector((r[0], r[1], r[2] + (0.95 if LANDI < f < RISE + 6 else 1.35)))


S["watch"] = watch
print("MOUND e", HIT0, HIT1, HIGH, "| i", OUT0, LANDI, ALIVE, HANDS_, FLY_OFF, RISE, GONE, HOP, HOPPED, LIGHT, END - BACK, END)
