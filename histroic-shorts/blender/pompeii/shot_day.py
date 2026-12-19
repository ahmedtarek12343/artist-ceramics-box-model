# The afternoon, takes a and c (run by build.py). One street, one camera that always looks up it at the mountain.
#   a  flash    he comes down the street at a run and skids to a stop. He gets set to go again: a tile his own wind
#               shook loose smashes beside him, and he thinks better of it ("the worst thing he could do is run").
#      town     the people come down the street; the mountain over them; stones bounce off the baker's cushion.
#      (join)   into the bolt on his chest: the comic.
#   c  kids     out of the bolt: he is down between two kids, lifts one on each arm, gets set, goes.
#      sound    he runs at us and the falling stones HANG in the air: that is how fast he is.
#      bang     time comes back with a bang behind him: a ring of dust, every roof jumps. He skids, looks back.
#      roofs    up over his head: what lies on those roofs.
#      falls    the first one comes down where he picked the kids up.
#      stop     he has walked back to it, the kids on his arms; he turns round to us.
#      morning  he looks up at the mountain, and so do we (the join to the next morning).
import math, os, random, sys
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE]
from pcommon import *
import pcommon as Q
import cast_pompeii as K
import cast3d as C3
import street

BRK = 3  # the house whose roof comes down: the third on the left, low, over the spot where he stops
M = street.build("day", brk=BRK)
PIECES = list(street.PIECES)
C3.RIM = ("#FFE2B0", (0.2, 1.0, 0.08), 0.6)  # (from behind and level: from above it put a pale patch on a lifted knee)
c = C
(A0, A1), (B0, B1) = S["spans"]
SPANS = ((A0, A1), (B0, B1))
ALL = [f for a, b in SPANS for f in range(a, b + 1)]
fl = K.Flash()
folk = {n: K.person(n) for n in ("boy", "girl", "mother", "elder", "baker", "weaver", "porter", "widow", "clerk", "maid")}
boy, girl, mother, elder, baker, weaver = (folk[n] for n in ("boy", "girl", "mother", "elder", "baker", "weaver"))

# ------------------------------------------------------------------ marks (every one from a cue)
X0, Y_RUN = LOOP_AT
SP = (X0, 12.0)                          # where he stops, where he lifts the kids, where the roof lands
SK0, SK1 = c["buried"] - 14, c["buried"] + 6
SET0, TILE = c["worst"] - 2, c["run"] - 14
BLT = c["comics"] - 4                    # the camera is at the bolt
LIFT0, LIFT1 = c["kids"] - 15, c["kids"] + 7
GO = c["off"] - 6
BANG = c["bang"] - 5
SLOW0, SLOW1 = GO + 6, BANG - 4          # the stones hang
STOP0, STOP1 = BANG + 8, BANG + 30
BACK0, BACK1 = c["roofs"] + 22, c["stood"] + 10   # he walks back
DROP = c["falls"] - 13
TURN0, TURN1 = c["stop"] - 12, c["stop"] + 8
UP0 = c["stop"] + 48                     # his eyes go to the mountain
V1, V2 = 0.155, 0.16


def flash_y(f):
    """Where he is along the street."""
    if f <= SK0:
        return Y_RUN - V1 * f
    if f < B0:
        y = Y_RUN - V1 * SK0
        u = clamp((f - SK0) / (SK1 - SK0))
        return lerp(y, SP[1], 1 - (1 - u) ** 2)
    if f <= GO:
        return SP[1]
    t = min(f, STOP0) - GO
    y = SP[1] - V2 * (t * t / 24 if t < 12 else t - 6)
    if f > STOP0:
        n = STOP1 - STOP0
        u = clamp((f - STOP0) / n)
        y -= V2 * n / 2 * (1 - (1 - u) ** 2)
    return y


Y_STOP = flash_y(STOP1)
HEAP = (-0.2, 5.3)                       # where he walks back to
pos = lambda f: (X0, flash_y(f))
warp = lambda f: f if f <= SLOW0 else SLOW0 + (f - SLOW0) * 0.05 if f <= SLOW1 else f  # the town's own time while he runs (they come back to it with the bang)

# ------------------------------------------------------------------ the Flash
HOLD = {}  # his arms round the kids, solved below
A_OPEN = {"L": (30, 46, 0, 40, 0), "R": (30, 46, 0, 40, 0)}


def arms_hold(P):
    P.update(HOLD)
    return hands(P, "grip") if HOLD else both(P, {"L": (26, 20, 0, 84, 0), "R": (26, 20, 0, 84, 0)}, "grip")


def f_run(f):
    return run(fl, pos(f), 0, 0.35 + f * V1 / 1.2)


def f_skid(f):
    return skid(fl, pos(f), 0, 1 - 0.55 * ease(clamp((f - SK1 + 6) / 10)) if f > SK1 - 6 else 1.0)


def f_set(f):
    P = start_set(fl, SP, 0, 1.0)
    return look(P, nod=-14)


def f_stand(f):
    """Looks at the broken tile, then at the people, the mountain, the baker's cushion."""
    P = both(stand(fl, SP, 0, wide=1.1), {"L": (6, 13, 0, 24, 0), "R": (8, 13, 0, 28, 0)}, {"L": "relax", "R": "fist" if f < TILE + 30 else "relax"})
    side = kf([(TILE, 0), (TILE + 8, -64), (TILE + 26, -64), (c["town"] + 12, 24), (c["people"], 30), (c["people"] + 12, -12), (c["volcano"] - 6, -8), (c["volcano"] + 10, 48), (c["heads"] - 16, 48), (c["heads"] - 4, 42)], f)
    nod = kf([(TILE, 0), (TILE + 8, 20), (TILE + 26, 20), (c["town"] + 12, 0), (c["volcano"] - 6, 2), (c["volcano"] + 10, -20), (c["heads"] - 16, -20), (c["heads"] - 4, 2)], f)
    tw = side * 0.45
    P["spine"], P["chest"] = (3, tw * 0.5, 0), (0, tw * 0.5, 0)
    return look(P, nod=nod, side=side * 0.8)


def squat(u):
    P = stand(fl, SP, 0, wide=1.5)
    P["feet"] = {"L": foot_rest(fl, "L", (SP[0] + 0.05, SP[1]), 10, fwd=0.14), "R": foot_rest(fl, "R", (SP[0] - 0.05, SP[1]), -10, fwd=-0.02)}
    P["hip_z"] = -0.42 * u
    P["spine"], P["chest"] = (16 * u, 0, 0), (6 * u, 0, 0)
    return P


def f_lift(f):
    u = 1 - ease(clamp((f - LIFT0) / (LIFT1 - LIFT0)))
    P = squat(u)
    w = ease(clamp((f - LIFT0 + 9) / 8))
    P = mix(both(dict(P), A_OPEN, "open"), arms_hold(dict(P)), w)
    return look(P, nod=-10 * u + 4, side=kf([(LIFT0 - 8, -22), (LIFT0 + 2, 18), (LIFT1, 0)], f))


def f_go(f):
    P = arms_hold(start_set(fl, SP, 0, 1.0, dip=0.12))
    P["spine"], P["chest"] = (15, 0, 0), (3, 0, 0)
    return look(P, nod=-12)


def f_dash(f):
    return arms_hold(run(fl, pos(f), 0, 0.6 + (SP[1] - flash_y(f)) / 1.2, k=0.95, lean=13, arms=False))


def f_brake(f):
    u = 1 - ease(clamp((f - STOP1 + 6) / 14))
    P = arms_hold(skid(fl, pos(f), 0, max(0.0, u)))
    s = kf([(BANG + 1, 0), (BANG + 10, 52), (STOP1 + 4, 56)], f)
    P["spine"] = (P["spine"][0], s * 0.2, 0)
    return look(P, nod=6 - 8 * u, side=s * 0.8)


RET = [(BACK0, (X0, Y_STOP)), (BACK1, HEAP)]
YB = yaw_to((X0, Y_STOP), HEAP)


def f_turnback(f):
    P = arms_hold(turn(fl, (X0, Y_STOP), 0, 180, STOP1 + 6, BACK0 - 4, f))
    return look(P, nod=-14, side=20 * (1 - ease(clamp((f - STOP1 - 6) / 20))))


def f_walkback(f):
    w = walk(fl, RET, f, stride=0.56)
    P = arms_hold({**w, **walk_body(w, arms=False, lean=3)})
    return look(P, nod=-8 if f < DROP + 16 else 8)


def f_turnround(f):
    """"So that's it for running": round to us, a breath out, down at his boots; then up over his shoulder."""
    P = arms_hold(turn(fl, HEAP, YB, 372, TURN0, TURN1, f))
    sigh = kf([(TURN1, 0), (TURN1 + 10, 1), (TURN1 + 26, 0.4)], f)
    up = ease(clamp((f - UP0) / 14))
    P["spine"], P["chest"] = (7 * sigh - 6 * up, 20 * up, 0), (4 * sigh, 14 * up, 0)
    return look(P, nod=kf([(TURN1 - 4, 0), (TURN1 + 10, 24), (TURN1 + 22, 24), (c["running"] + 2, -2), (UP0, -2), (UP0 + 12, -16)], f), side=kf([(TURN1 + 24, 0), (c["running"] + 2, 0), (UP0, 0), (UP0 + 12, 46)], f))


def flash_pose(f):
    if f < B0:
        P = seq(f, [(-99, f_run, 0), (SK0, f_skid, 6), (SK1 + 1, f_stand, 10), (SET0, f_set, 10), (TILE - 1, f_stand, 8)])
        return breathe(P, f, 0.0, clamp((f - SK1) / 10))
    P = seq(f, [(-99, f_lift, 0), (LIFT1 + 3, f_go, 10), (GO, f_dash, 5), (STOP0, f_brake, 6), (STOP1 + 6, f_turnback, 6), (BACK0, f_walkback, 6), (TURN0, f_turnround, 6)])
    return breathe(P, f, 0.0, 0.0 if GO <= f < STOP1 else 1.0)


def flash_face(f):
    mood = step([(0, "angry"), (SK1 + 4, "neutral"), (TILE, "wide"), (TILE + 24, "sad"), (c["volcano"], "sad"), (c["heads"], "neutral"), (B0, "happy"), (GO - 14, "angry"), (BANG + 4, "wide"), (STOP1 + 14, "sad"), (DROP + 4, "wide"), (TURN1 - 4, "sad"), (UP0 + 4, "angry")], f)
    mouth = step([(0, "line"), (SK1, None), (B0, "smile"), (GO - 14, "line"), (BANG + 4, None), (UP0 + 4, "line")], f)
    fl.act(f, mood=mood, mouth=mouth)


# ------------------------------------------------------------------ the kids on his arms
REF = LIFT1 + 2  # he stands, they sit: what everything below is measured at
SEAT = {"boy": (-0.41, -0.13, 1.08), "girl": (0.41, -0.13, 1.1)}  # (his right arm, his left arm)
KID_AT = {"boy": (SP[0] - 0.52, SP[1] - 0.3), "girl": (SP[0] + 0.5, SP[1] - 0.3)}  # (where they stand when he bends down)
KHOLD = {"boy": {}, "girl": {}}


def sat(ch):
    n, (x, y, z) = ch.name, SEAT[ch.name]
    sx = 1 if x > 0 else -1
    hip = Vector((SP[0] + x, SP[1] + y, z))
    leg = ch.hip_z - ch.ankle_z
    yaw = -sx * 14  # turned in to him a little
    P = {"root": (hip.x, hip.y, hip.z - ch.hip_z, yaw), "feet": {}}
    for s, k in (("L", 1), ("R", -1)):
        P["feet"][s] = (hip.x + k * ch.hw * 1.1, hip.y - 0.56 * leg, hip.z - 0.52 * leg, yaw, 10)
    P["spine"] = (4, 0, 0)
    both(P, (16, 12, 0, 60, 0), "relax")
    P.update(KHOLD[n])
    return P


def kid_day(ch, path, seed):
    n = ch.name

    def pose(f):
        if f < B0:
            w = walk(ch, path, f, stride=0.36)
            P = clear_skirt(ch, {**w, **walk_body(w, amp=26, lean=8)})
            cover = clamp((f - path[-1][0]) / 10)
            P = mix(P, {**P, **arm("L" if n == "boy" else "R", 36, 16, 0, 118)}, cover)
            hands(P, "relax")
            return breathe(look(P, nod=-18 if f > path[-1][0] else -6, side=kf([(path[-1][0], 0), (path[-1][0] + 8, seed), (c["volcano"], seed), (c["volcano"] + 12, -seed * 1.2)], f)), f, seed)
        near = both(stand(ch, KID_AT[n], yaw_to(KID_AT[n], SP) * 0.35), (12, 16, 0, 44, 0), "relax")
        look(near, nod=-14, side=20 if n == "boy" else -20)
        P = mix(near, sat(ch), ease(clamp((f - LIFT0) / 12)))
        s = kf([(LIFT1, 0), (GO, -10), (BANG + 4, -10), (BANG + 12, 34), (STOP1 + 10, 34), (BACK0, 0)], f) * (1 if n == "girl" else -1)
        nod = kf([(LIFT1, 0), (BACK0, 0), (DROP, -4), (DROP + 14, 8), (TURN1, 4), (UP0, 0), (UP0 + 12, -16)], f)
        return breathe(look(P, nod=nod, side=s), f, seed)

    def face(f):
        mood = step([(0, "wide"), (B0, "happy"), (GO - 4, "wide"), (STOP1 + 20, "sad"), (DROP + 2, "wide"), (TURN1, "sad")], f) if n == "boy" else step([(0, "sad"), (B0, "wide"), (GO + 6, "happy"), (BANG + 2, "wide"), (TURN1 + 4, "sad")], f)
        ch.act(f, mood=mood, blink=blinks(f, int(abs(seed)) + 3))
    return pose, face


boy_p, boy_f = kid_day(boy, [(c["town"] - 4, (-1.95, 15.3)), (c["people"] - 10, (-1.5, 12.7))], 24)
girl_p, girl_f = kid_day(girl, [(c["town"] + 2, (-1.95, 16.1)), (c["people"] - 2, (-2.05, 12.9))], 30)

# first what the holds are solved on, at REF alone; then everything
for ch, p in ((fl, flash_pose), (boy, boy_p), (girl, girl_p)):
    Animator(ch).bake(REF, REF, p)
under = lambda ch: (lambda f: on_bone(ch, "hips", (0, -0.02, 0.02), 0.0) + Vector((0, -0.09, -0.115)))
HOLD.update(solve(fl, REF, {"R": under(boy), "L": under(girl)}, 0.02))
Animator(fl).bake(REF, REF, flash_pose)
nape = lambda sx: (lambda f: on_bone(fl, "neck", (sx * 0.1, 0, 0), 0.0) + Vector((0, 0.075, 0.02)))
KHOLD["boy"] = solve(boy, REF, {"L": nape(-1)}, 0.02)
KHOLD["girl"] = solve(girl, REF, {"R": nape(1)}, 0.02)
for a, b in SPANS:
    Animator(fl).bake(a, b, flash_pose, flash_face)
    Animator(boy).bake(a, b, boy_p, boy_f)
    Animator(girl).bake(a, b, girl_p, girl_f)
for ch in (boy, girl):
    ch.rig.ob.rotation_mode = "QUATERNION"
    for f in (A0, A1, B0 - 1):
        ch.rig.ob.location, ch.rig.ob.rotation_quaternion = (0, 0, 0), (1, 0, 0, 0)
        ch.rig.ob.keyframe_insert("location", frame=f); ch.rig.ob.keyframe_insert("rotation_quaternion", frame=f)
    ride(ch, fl, REF, range(B0, B1 + 1), free=lambda f: 1 - ease(clamp((f - LIFT0) / 12)))


# ------------------------------------------------------------------ the people of the town
def person(ch, go, then, seed, cushion=None, home=None, flee=None, mood="wide"):
    """go: the walk in take a; home: where they are in take c; flee: where they hurry off to after the bang.
    cushion: the hand that holds it on."""
    grip = {}
    other = "R" if cushion == "L" else "L"

    def base(path, f, stride=0.5):
        w = walk(ch, path, f, stride=stride * ch.H / 1.7)
        return {**w, **walk_body(w, amp=24, lean=7)}

    def dress(P, f):
        hands(clear_skirt(ch, P), "relax")
        if grip:
            P.update(grip); P.update(fingers(cushion, **HANDS["grip"]))
        return P

    def pose(f):
        if f < B0:
            P = base(go, f)
            t = go[-1][0]
            P = look(P, nod=-4, side=then * kf([(0, 0), (min(t, c["volcano"] - 12), 0), (min(t + 10, c["volcano"] - 2), 1), (c["volcano"], 1), (c["volcano"] + 14, -0.6)], f))
            return breathe(dress(P, f), f, seed)
        g = warp(f)
        P = base([(BANG + 26, home), (BANG + 120, flee)], g, 0.55)
        duck = kf([(B0, 0.0), (BANG + 1, 0.0), (BANG + 6, 1.0), (BANG + 18, 1.0), (BANG + 28, 0.15)], f)
        P["hip_z"] = P.get("hip_z", 0) - 0.14 * ch.H * duck
        P["spine"] = (P["spine"][0] + 26 * duck, P["spine"][1], 0)
        dress(P, f)
        P = mix(P, {**P, **arm(other, 46, 22, 0, 128)}, duck)
        look(P, nod=16 * duck - 2, side=kf([(B0, then), (BANG, then), (BANG + 4, 0)], f))
        return breathe(P, g, seed)

    def face(f):
        ch.act(f, mood=step([(0, "sad" if seed % 2 else mood), (c["volcano"] + 4, "wide"), (B0, mood), (BANG, "wide")], f), mouth="open" if BANG <= f < BANG + 30 else None, blink=blinks(int(warp(f)), int(seed * 7) + 2) if not BANG - 4 < f < BANG + 20 else 0.0)
    if cushion:
        sx = 1 if cushion == "L" else -1
        Animator(ch).bake(A0, A0, pose)
        hr = ch.head_r
        grip.update(solve(ch, A0, {cushion: lambda f: on_bone(ch, "head", (sx * hr * 1.5, 0.028 * ch.H, hr * 0.75), 1.0)}, 0.0))
    for a, b in SPANS:
        Animator(ch).bake(a, b, pose, face)


T0 = c["town"]
BAKE_AT = (0.5, 12.8)
person(baker, [(T0 - 24, (0.95, 16.5)), (c["people"] + 4, BAKE_AT)], -34, 1.0, cushion="L", home=BAKE_AT, flee=(1.5, 15.6))
person(weaver, [(T0 - 8, (0.1, 18.0)), (c["people"] - 14, (1.2, 14.3))], 26, 2.0, cushion="R", home=(1.2, 14.3), flee=(0.8, 16.8))
person(mother, [(T0, (-1.2, 16.7)), (c["people"] + 8, (-1.1, 14.4))], 20, 3.0, home=(-0.75, 14.0), flee=(0.0, 16.4))
person(elder, [(T0 - 30, (1.95, 16.6)), (c["people"] + 20, (1.95, 15.1))], -24, 4.0, home=(1.95, 15.1), flee=(2.05, 16.7))
person(folk["porter"], [(0, (-1.75, 30.4)), (c["heads"], (-1.8, 23.0))], 10, 5.0, home=(-1.8, 23.0), flee=(-1.9, 26.0))
person(folk["widow"], [(4, (-0.4, 30.6)), (c["heads"] - 4, (-0.2, 24.6))], -12, 6.0, home=(-0.2, 24.6), flee=(-0.3, 27.0))
person(folk["clerk"], [(8, (0.75, 30.2)), (c["heads"] + 6, (0.7, 22.6))], 14, 7.0, cushion="L", home=(0.7, 22.6), flee=(0.8, 25.8))
person(folk["maid"], [(0, (1.75, 30.7)), (c["heads"], (1.7, 24.6))], -16, 8.0, home=(1.7, 24.6), flee=(1.8, 27.4))

# ------------------------------------------------------------------ what falls
lane = [(X0, y, 0.62) for y in [12 + 0.9 * k for k in range(13)]] + [(X0, 12 - 0.9 * k, 0.62) for k in range(1, 19)]
cams = [(X0 + 0.4, y, 0.55) for y in [-6 + 1.0 * k for k in range(27)]] + [(1.2, y, 0.8) for y in (-4, -2, 0, 1.5, 3, 4.5)]
stood = [(*BAKE_AT, 0.5), (1.2, 14.3, 0.42), (-1.1, 14.4, 0.42), (-0.75, 14.0, 0.42), (1.95, 15.1, 0.42), (-1.5, 12.7, 0.35), (-2.05, 12.9, 0.35), (*HEAP, 0.75), (-0.4, 3.5, 0.7), (-0.5, 1.5, 0.7)]
V = 0.24
total = V * (B1 - A0)
air = air_stones(M, B1 - A0, spots=lane + cams + stood, speed=V, per_m=26, y=(-4.0, 32.0), f0=A0)
air.animation_data_clear()
z = 0.0
for f in range(A0, B1 + 1):  # down all the time; while he runs, they hang
    v = V
    if SLOW0 <= f <= SLOW1 + 4:
        v = V * lerp(1.0, 0.03, ease(clamp((f - SLOW0) / 5)) * (1 - ease(clamp((f - SLOW1) / 4))))
    z -= v
    key_tr(air, f, loc=(0, 0, z))

# stones that hit the baker's cushion, and one at their feet
sc = bpy.context.scene
for k, (t, dx, size) in enumerate(((c["volcano"] + 22, 0.05, 0.1), (c["heads"] - 2, -0.06, 0.15))):
    o = stone(f"drop-c{k}", size, M["pumice"], f"c{k}")
    sc.frame_set(t)
    top = on_bone(baker, "head", (dx, 0.075 * baker.H, 0.0), 1.0)
    up = top + Vector((0.05, 0, 7.0))
    n1 = 18  # straight down onto it
    for f in range(t - n1 - 1, t + 24):
        s = f - t
        if s <= 0:
            p = up.lerp(top, clamp(1 + s / n1) ** 1.5)
        else:  # off it, down past his shoulder, to the road
            p = top + Vector((0.026 * s, -0.034 * s, 0.07 * s - 0.5 * G * 1.05 * s * s))
            p.z = max(p.z, 0.07)
        key_tr(o, f, loc=p, rot=(0.2 * s, 0.13 * s, 0))
    for f in (A0, t - n1 - 2):
        key_tr(o, f, loc=up + Vector((0, 0, 20)))

# the tile his own wind shook loose: off the eaves, onto the road beside him, in pieces
spin = random.Random("tile")
EAVE = Vector((-3.2, 12.7, 3.95))
hit = Vector((-1.85, 12.6, 0.07))
tile = kit.box((0, 0, 0), (0.34, 0.05, 0.46), M["tile"], bevel=0.015, name="drop-tile")
fall(tile, TILE - 24, EAVE, hit, 24, range(A0, B1 + 1), r0=(0, 0.35, 0), r1=(0.5, 2.6, 0.3))
for f, s_ in ((A0, 1.0), (TILE - 1, 1.0), (TILE, 0.0), (B1, 0.0)):
    key_tr(tile, f, scale=s_)
for k in range(9):
    o = kit.box((0, 0, 0), (0.08 + 0.1 * spin.random(), 0.04, 0.07 + 0.12 * spin.random()), M["tile"], bevel=0.01, name=f"drop-shard{k}")
    a, d = spin.random() * 6.28, 0.25 + 0.5 * spin.random()
    fall(o, TILE, hit, hit + Vector((math.cos(a) * d * 0.7, math.sin(a) * d, -0.03)), 9 + int(6 * spin.random()), range(A0, B1 + 1), spin=(4, 3 * spin.random(), 2), r1=(0.1, 6.28, spin.random() * 6))
    for f, s_ in ((A0, 0.0), (TILE - 1, 0.0), (TILE, 1.0), (B1, 1.0)):
        key_tr(o, f, scale=s_)
for k in range(3):
    swell(puff(f"dust-tile{k}", 0.16, 60 + k), hit + Vector((0.2 * k - 0.2, 0.1 * k, 0.08)), TILE, 7, 4, 14, drift=(0.012 * (k - 1), 0, 0.008))

# his heels in the dust, twice
for t0, t1, n in ((SK0, SK1, 9), (STOP0, STOP1, 12)):
    for k in range(n):
        t = round(lerp(t0 + 1, t1 - 4, k / (n - 1)))
        sx = 1 if k % 2 else -1
        swell(puff(f"dust-heel{t0}-{k}", 0.17 + 0.05 * (k % 3), 70 + k), (X0 + 0.16 * sx, flash_y(t) - 0.45, 0.07), t, 8, 4, 16, drift=(0.016 * sx, -0.012, 0.01))

# ------------------------------------------------------------------ the bang: a ring of dust off his back, and every roof jumps
yb = flash_y(BANG) + 2.6
for k in range(16):
    a = 2 * math.pi * (k + 0.5) / 16
    d = Vector((math.cos(a), 0, math.sin(a)))
    swell(puff(f"dust-ring{k}", 0.3 + 0.1 * (k % 3), 90 + k, light="#E2D2B4", dark="#9A8468"), Vector((X0, yb, 1.5)) + d * 0.6, BANG, 5, 3, 16, k=1.1, drift=d * 0.14 + Vector((0, -0.03, 0)))
for i, (sx, y0, y1, h) in enumerate(street.HOUSES):
    if y1 < -4:
        continue
    lag = int(abs((y0 + y1) / 2 - yb) / 3.0)  # it runs up the street
    jump = lambda t: 0.09 * abs(math.sin(t * 0.9)) * math.exp(-t / 11) if t > 0 else 0.0
    for nm in (f"load{i}", f"loadstones{i}", f"roof{i}"):
        o = bpy.data.objects.get(nm)
        if o:
            k_ = 0.35 if nm.startswith("roof") else 1.0
            key_tr(o, A0, loc=(0, 0, 0))
            for t in range(0, 46):
                key_tr(o, BANG + lag + t, loc=(0, 0, jump(t) * k_))
    for k in range(3):  # dust out from under the eaves
        y = lerp(y0, y1, (k + 0.5) / 3)
        if abs(y - yb) < 16:
            swell(puff(f"dust-eave{i}-{k}", 0.26, 200 + 7 * i + k), (sx * 3.3, y, h - 0.35), BANG + lag + 1 + 2 * k, 8, 5, 22, drift=(-sx * 0.014, 0, -0.03))
    for k in range(5):  # and stones that trickle off them, all the time we look
        y, t = lerp(y0, y1, spin.random()), BANG + lag + int(4 + 130 * spin.random())
        if y < -2 or y > 24:
            continue
        o = stone(f"drop-eave{i}-{k}", 0.1 + 0.1 * spin.random(), M["pumice"], f"e{i}{k}")
        fall(o, t, (sx * 3.45, y, h + 0.1), (sx * (2.7 - 0.5 * spin.random()), y, 0.3), 25 + int(h), range(A0, B1 + 1), hop=0.06)

# ------------------------------------------------------------------ the first roof comes down, onto the spot where he lifted them
sx, hy0, hy1, hh = street.HOUSES[BRK]
R = random.Random("roof")
LAND = DROP + 22
for o, ld, mid, ta in PIECES:
    sag = 0.05 + 0.22 * (1 - abs(2 * ((mid.y - hy0) / (hy1 - hy0)) - 1)) * (0.4 + 0.6 * math.sin(math.pi * min(1, ta + 0.2)))
    for q in (o, ld):
        key_tr(q, A0, loc=mid, rot=(0, 0, 0))
    jl = BANG + 2
    for f in range(jl, DROP + 1, 2):  # it jumps with the others, then it sinks, more and more
        t = f - jl
        g = ease(clamp((f - c["roofs"]) / (DROP - c["roofs"]))) ** 2
        for q in (o, ld):
            key_tr(q, f, loc=mid + Vector((0, 0, 0.05 * abs(math.sin(t * 0.9)) * math.exp(-t / 11) - sag * g)), rot=(0.06 * g * ((hash((round(mid.y, 2), ta)) % 100) / 100 - 0.5), 0, 0))
    t0 = DROP + int(2 + 9 * ta + 3 * R.random())
    p0 = mid + Vector((0, 0, -sag))
    if ta < 0.6:  # the street side: it slides off and lands in the road
        u = ta / 0.6
        p1 = Vector((lerp(-0.1, -3.0, u) - 0.5 * R.random(), lerp(mid.y, SP[1], 0.35) + 0.5 * (R.random() - 0.5), 0.16 + 0.42 * u + 0.14 * R.random()))
        fall(o, t0, p0, p1, 15 + int(4 * R.random()), range(DROP + 1, B1 + 1), r0=(0, 0, 0), r1=(0.5 * (R.random() - 0.5), -0.3 + 0.6 * R.random(), 0.8 * (R.random() - 0.5)), hop=0.05)
        for f in range(DROP + 1, t0 + 12):  # its load slides off it and comes apart (the loose stones below)
            s_ = 1 - clamp((f - t0 - 1) / 8)
            bpy.context.scene.frame_set(f)
            key_tr(ld, f, loc=o.location, rot=o.rotation_euler, scale=max(1e-4, s_))
    else:  # the rest drops into the house
        p1, r1 = Vector((mid.x, mid.y, hh + 0.16 + 0.15 * R.random())), (0.2 * (R.random() - 0.5), -0.1, 0)
        for q in (o, ld):
            fall(q, t0, p0, p1, 9, range(DROP + 1, B1 + 1), r1=r1)
for k in range(26):  # the stones that were on it, in loads
    y = lerp(hy0 + 0.4, hy1 - 0.4, R.random())
    o = street.stones(f"drop-load{k}", 16, lambda i, r_: Vector(((r_("x") - 0.5) * 0.9, (r_("y") - 0.5) * 0.9, 0.25 * r_("z"))), (0.08, 0.26), M["pumice"], seed=f"ld{k}")
    t = DROP + 2 + int(12 * R.random())
    for f, s_ in ((A0, 0.0), (t - 1, 0.0), (t, 1.0)):
        key_tr(o, f, scale=s_)
    fall(o, t, (-3.7, y, hh + 0.3), (-0.1 - 2.9 * R.random() ** 0.8, lerp(y, SP[1], 0.3), 0.08 + 0.3 * R.random()), 17 + int(5 * R.random()), range(A0, B1 + 1), r1=(0.2, 0.3, R.random() * 3), hop=0.07)
def heap(i, r_):
    a, d = r_("a") * 6.28, r_("d") ** 0.6
    return Vector((-1.75 + 1.7 * d * math.cos(a), SP[1] + 2.3 * d * math.sin(a), 0.55 * (1 - d) * r_("z") + 0.05))
mound = street.stones("drop-mound", 420, heap, (0.08, 0.34), M["pumice"], seed="heap")
for f, s_ in ((A0, (1, 1, 1e-3)), (LAND - 8, (1, 1, 1e-3)), (LAND + 4, (1, 1, 1))):
    key_tr(mound, f, loc=(0, 0, -0.35 if s_[2] < 0.1 else 0), scale=s_)
for k in range(22):
    a, d = R.random() * 6.28, R.random()
    p = Vector((-1.8 + 1.5 * d * math.cos(a), SP[1] + 2.2 * d * math.sin(a), 0.3 + 0.5 * R.random()))
    swell(puff(f"dust-roof{k}", 0.5 + 0.35 * R.random(), 300 + k, light="#D8C6A4", dark="#85725A"), p, LAND - 9 + int(10 * R.random()), 10, 8, 34, k=1.15, drift=((p.x + 1.8) * 0.012, (p.y - SP[1]) * 0.01 - 0.006, 0.016))

# ------------------------------------------------------------------ his lightning
bolts("zap", 7, ALL, lambda f: pos(f), lambda f: keyed([(0, 1.0), (SK0 - 4, 1.0), (SK0 + 5, 0.0)], f) if f < B0 else keyed([(GO, 0.0), (GO + 8, 1.0), (STOP0 - 4, 1.0), (STOP0 + 4, 0.0)], f), length=2.8)

# ------------------------------------------------------------------ the camera
off = lambda f, p: (pos(f)[0] + p[0], pos(f)[1] + p[1], p[2])
LENS = LOOP_CAM["lens"]
KA = loop_keys(pos, range(0, SK0 - 16, 8)) + [
    (SK0, off(SK0, (0.5, -2.7, 0.85)), off(SK0, (0.1, 0.0, 1.2)), 22),
    (SK1 + 6, (0.45, SP[1] - 3.0, 0.8), (X0 + 0.12, SP[1], 1.12), 23),           # he skids up to us
    (TILE - 4, (0.35, SP[1] - 2.9, 0.95), (X0 - 0.35, SP[1] + 0.1, 1.15), 22),            # set to go: the tile comes down on his right
    (T0 - 2, (0.35, SP[1] - 2.8, 1.1), (X0 - 0.2, SP[1], 1.2), 23),
    (T0 + 40, (0.2, 8.3, 1.5), (-0.1, 13.5, 1.7), 23),                        # back and up: the street, the people coming down it
    (c["people"] + 6, (0.0, 8.6, 1.35), (-0.12, 13.5, 1.75), 24),
    (c["volcano"] + 16, (-0.1, 8.6, 0.95), (-0.15, 13.5, 3.3), 24),              # low: the mountain over them
    (c["heads"] - 14, (-0.2, 8.95, 1.3), (-0.2, 12.6, 1.6), 25),                 # the two of them: it bounces off his cushion
    (BLT - 6, (-0.25, 9.1, 1.33), (-0.25, 12.6, 1.55), 25),
] + bolt_keys(fl, (BLT + 4, A1 - 2, A1 + 4))
ride_ = lambda f, p, l, lens: (f, off(f, p), off(f, l), lens)
KC = bolt_keys(fl, (B0 - 2, B0 + 4)) + [
    (LIFT0 - 2, (-0.3, 9.5, 0.85), (X0, 12, 0.85), 24),                          # out of the bolt: he is down between them
    (LIFT1 + 4, (-0.25, 9.1, 0.9), (X0, 12, 1.2), 24),                           # up, one on each arm
    (GO - 2, (-0.3, 9.0, 0.7), (X0, 12, 1.2), 24),
    ride_(GO + 14, (0.4, -2.7, 0.75), (0, 0, 1.22), 22),                        # he comes at us, we go back before him
    ride_(c["sound"] - 6, (0.45, -2.35, 0.8), (0.02, 0, 1.28), 22),
    ride_(BANG - 4, (0.6, -2.6, 0.95), (0.05, 0.3, 1.3), 22),
    (STOP1 - 4, (0.45, Y_STOP - 3.1, 1.15), (X0 + 0.2, Y_STOP + 0.4, 1.45), 22),  # the bang behind him; he skids up to us and looks round
    (STOP1 + 14, (0.55, Y_STOP - 2.9, 1.5), (-0.5, Y_STOP + 0.8, 1.6), 22),
    (c["roofs"] + 26, (1.0, Y_STOP + 1.4, 4.4), (-1.6, 7.0, 3.9), 23),          # up over his head
    (c["rock"] - 6, (1.0, 2.9, 6.5), (-3.6, 10.5, 4.6), 24),                    # level with the roofs: a foot of rock on every one
    (DROP - 6, (1.15, 4.4, 5.6), (-3.2, 11.9, 3.9), 25),                        # the first one
    (LAND + 2, (1.25, 4.7, 3.0), (-2.2, 12.0, 1.7), 25),                        # down with it
    (c["stood"] - 2, (1.2, 3.3, 1.75), (-1.0, 9.5, 1.3), 25),
    (TURN1 + 4, (0.55, 3.0, 1.45), (-0.16, 5.3, 1.42), 27),                     # and there he is, the kids on his arms
    (UP0 - 2, (0.45, 2.95, 1.38), (-0.14, 5.3, 1.46), 28),
] + [(f, *S.setdefault("dawn_cam", lambda f: ((0.6 - 0.002 * (f - DAWN0), 4.6 + 0.03 * (f - DAWN0), 2.3), (-0.9, 24.6, 7.6), 24))(f)) for f in (DAWN0 - 1, B1 + 2)]
KC = [k for i, k in enumerate(KC) if i == 0 or k[0] > KC[i - 1][0]]


def focus(f):
    r = flash_pose(f)["root"]
    p = Vector((r[0], r[1], 1.5))
    if f < B0:
        return p
    q = Vector((-3.0, 11.0, 4.0)).lerp(Vector((-1.8, 12, 1)), ease(clamp((f - DROP) / 20)))
    k = ease(clamp((f - c["roofs"]) / 20)) * (1 - ease(clamp((f - c["stood"]) / 14)))
    return p.lerp(q, k).lerp(Vector((-0.5, 24, 6)), ease(clamp((f - UP0) / 16)))


S["watch"] = lambda f: focus(f) if not (BLT - 4 < f < B0 + 10) else None
Glide(S["cam"], [KA, KC], focus=focus, fstop=4.5, soft=5.0, rigid=[(0, SK0 - 20), (BLT + 2, A1), (B0, B0 + 4)]).bake(SPANS)
