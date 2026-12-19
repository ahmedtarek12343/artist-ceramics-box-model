# The night, take e (run by build.py): one take, walking.
#   walks   out of the dark of the column, down to him: he walks up the pavement to a door, others already behind him.
#   house   an old man leans in the doorway. The Flash knocks on the post, the old man shakes his head: his legs.
#   carry   he bends and lifts him.
#   out     they all come down the street with him, and the mountain behind them.
#   end     only him, walking: the same spot and framing as the first frame of the film (the loop).
import math, os, sys
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE]
from pcommon import *
import cast_pompeii as K
import cast3d as C3
import street

M = street.build("night")
C3.RIM = ("#9DB6F0", (0.2, 1.0, 0.08), 0.7)
c = C
R0, R1 = S["spans"][0]
fl = K.Flash()
folk = {n: K.person(n) for n in ("boy", "girl", "mother", "elder", "baker", "weaver", "porter", "widow", "clerk", "maid")}
elder = folk["elder"]
KERB = street.KERB

# ------------------------------------------------------------------ marks
DOOR_Y = 28.96                                   # the last door on the left
EL = (-3.3, DOOR_Y - 0.1)                        # the old man, in his doorway
AT = (-2.5, DOOR_Y - 0.2)                       # where he stands before him
YF = -66                                         # facing him, and a little to us
W0, W1 = R0 - 6, c["house"] - 2                  # he walks up to the door
ASK = c["house"] + 4
LIFT0, LIFT1 = c["house"] + 24, c["carry"] - 8   # he bends, he has him
GO = LIFT1 - 8                                  # he turns out to the street as he stands up
END = c["end"]


def floor_z(x):
    """The pavement stands a step over the road."""
    return KERB * ease(clamp((-x - 2.05) / 0.4))


def ground(P):
    for s in "LR":
        x, y, z, *r = P["feet"][s]
        P["feet"][s] = (x, y, z + floor_z(x), *r)
    r = P["root"]
    P["root"] = (r[0], r[1], r[2] + floor_z(r[0] + 0.1), *r[3:])
    return P


def out_path():
    """From the door out into the road and down it, so that he is on the loop's mark on the last frame."""
    v = 0.047
    n = END - GO - 14
    y0 = LOOP_AT[1] + v * n
    return [(GO, AT), (GO + 14, (-1.5, min(y0, DOOR_Y - 0.7))), (END + 30, (LOOP_AT[0], LOOP_AT[1] - v * 30))]


# ------------------------------------------------------------------ the Flash
IN = [(W0, (-0.9, DOOR_Y - 3.6)), (W1, AT)]
OUT = [(GO, AT), (GO + 1, (-1.75, DOOR_Y - 0.75)), (END + 24, (LOOP_AT[0] + 0.063, LOOP_AT[1] - 0.385))]
HOLD = {}


def arms_hold(P):
    P.update(HOLD)
    return hands(P, "grip") if HOLD else both(P, {"L": (30, 26, 0, 84, 0), "R": (34, 12, 0, 70, 0)}, "grip")


def w_in(f):
    w = walk(fl, IN, f, stride=0.6)
    return look(hands({**w, **walk_body(w, amp=16, lean=4)}, "relax"), nod=-2, side=kf([(W0, 0), (W1 - 20, 10), (W1, 0)], f))


def w_ask(f):
    """Turned to him: a hand out, an easy nod."""
    P = turn(fl, AT, yaw_to(IN[0][1], AT), 360 + YF, W1 - 4, W1 + 10, f)
    P.update(armseq([(ASK, REST), (ASK + 12, (20, 16, 0, 62, -14)), (LIFT0 + 2, (18, 18, 0, 64, -12))], f, "R"))
    P.update(arm("L", *REST))
    hands(P, {"R": "open", "L": "relax"})
    P["spine"] = (5, 0, 0)
    return look(P, nod=6 + 5 * math.sin((f - ASK) * 0.5) * clamp((f - ASK - 8) / 6))


def w_lift(f):
    down = kf([(LIFT0, 0), (LIFT0 + 12, 1), (LIFT0 + 15, 1), (LIFT1, 0)], f)
    P = stand(fl, AT, YF, wide=1.25)
    P["hip_z"] = -0.4 * down
    P["spine"], P["chest"] = (12 * down + 2, 0, 0), (3 * down, 0, 0)
    P = mix(both(dict(P), {"L": (48, 22, 0, 40, 0), "R": (56, 8, 0, 30, 0)}, "open"), arms_hold(dict(P)), ease(clamp((f - LIFT0 - 4) / 10)))
    return look(P, nod=10 * down + 4, side=-16 * down)


def w_out(f):
    w = walk(fl, OUT, f, stride=0.5)
    P = arms_hold({**w, **walk_body(w, arms=False, lean=-2)})
    P["spine"] = (P["spine"][0] - 3, P["spine"][1] * 0.5, 0)
    s = kf([(GO + 30, 0), (c["out"] + 6, 0), (c["out"] + 18, 36), (c["out"] + 34, 36), (c["out"] + 46, 0), (c["slowest"], 0), (c["slowest"] + 10, 16), (c["slowest"] + 28, 16), (c["slowest"] + 40, 0)], f)  # he looks round: are they all there?
    return look(P, nod=kf([(GO, 6), (c["out"], 0), (c["slowest"], 0), (c["slowest"] + 10, 14), (c["slowest"] + 28, 14), (c["slowest"] + 40, -2)], f), side=s)


def flash_pose(f):
    if f == REF:
        return ground(w_lift(LIFT1 + 2))
    P = seq(f, [(-99, w_in, 0), (W1 - 4, w_ask, 8), (LIFT0 - 2, w_lift, 8), (GO, w_out, 18)])
    return breathe(ground(P), f)


def flash_face(f):
    fl.act(f, mood=step([(0, "neutral"), (ASK, "happy"), (LIFT0, "neutral"), (c["out"] + 14, "happy"), (c["slowest"] + 48, "angry")], f), mouth=step([(0, "line"), (ASK, "smile"), (LIFT0, "grit"), (GO + 8, "line"), (c["out"] + 14, "smile"), (c["slowest"] + 40, "line")], f))


# ------------------------------------------------------------------ the old man
REF = R0 - 50  # a frame nobody sees: him standing with the old man in his arms; every hold is measured there
EHOLD = {}


def el_stand(f):
    P = stand(elder, EL, 76, wide=1.1)
    P["hip_z"] = -0.05
    P["spine"], P["chest"] = (12, 0, 0), (6, 0, 0)
    P.update(armseq([(ASK + 6, (10, 18, 0, 40, 0)), (ASK + 18, (30, 26, 0, 84, -20)), (LIFT0 + 4, (30, 26, 0, 84, -20))], f, "L"))  # his palm up: he can't
    P.update(arm("R", 12, 14, 0, 60, 0))
    hands(P, {"L": "open", "R": "relax"})
    no = 14 * math.sin((f - ASK - 8) * 0.55) * clamp((f - ASK - 8) / 5) * clamp((LIFT0 + 2 - f) / 5)
    return ground(look(P, nod=-8, side=no))


def el_held(f):
    P = cradled(elder, AT, YF)
    r = P["root"]
    P["root"] = (r[0], r[1], r[2] + KERB, *r[3:])
    P["feet"] = {s: (v[0], v[1], v[2] + KERB, *v[3:]) for s, v in P["feet"].items()}
    both(P, {"L": (30, 10, 0, 70, 0), "R": (24, 14, 0, 70, 0)}, "relax")
    P.update(EHOLD)
    return look(P, nod=kf([(GO, 10), (c["out"], 14), (c["slowest"] + 4, 4)], f), side=24)


def elder_pose(f):
    if f == REF:
        return el_held(LIFT1 + 2)
    return breathe(mix(el_stand(f), el_held(f), ease(clamp((f - LIFT0 - 8) / (LIFT1 - LIFT0 - 10)))), f, 2.0)


def elder_face(f):
    elder.act(f, mood=step([(0, "sad"), (LIFT0 + 10, "wide"), (GO + 6, "happy")], f), blink=blinks(f, 9))


Animator(fl).bake(REF, REF, flash_pose)
Animator(elder).bake(REF, REF, elder_pose)
HOLD.update(solve(fl, REF, cradle_hands(elder), 0.02))
Animator(fl).bake(REF, REF, flash_pose)
EHOLD.update(solve(elder, REF, cradled_hands(elder, fl), 0.02))
for ch, p, fc in ((fl, flash_pose, flash_face), (elder, elder_pose, elder_face)):
    Animator(ch).bake(R0, R1, p, fc)
ride(elder, fl, REF, range(R0, R1 + 1), free=lambda f: 1 - ease(clamp((f - LIFT0 - 8) / (LIFT1 - LIFT0 - 10))))

# ------------------------------------------------------------------ the people who are already with him: they wait in the road, then walk
lamp_m = kit.emissive("po-flame2", "#FFC060", 7.0)


def person(ch, home, lane, seed, lamp=None, cushion=None, back=0.0):
    """home: where they wait; lane: the x they walk down; back: how much later they set off."""
    grip = {}
    t0 = GO + 6 + back
    path = [(t0, home), (t0 + 34, ((home[0] + lane) / 2, home[1] - 1.5)), (END + 30, (lane, home[1] - 8.4))]

    def pose(f):
        w = walk(ch, path, f, stride=0.42 * ch.H / 1.7)
        P = {**w, **walk_body(w, amp=13, lean=6)}
        hands(clear_skirt(ch, P), "relax")
        if lamp:
            P.update(arm(lamp, 46 + 2 * math.sin(f * 0.2), 14, 0, 52, 0)); P.update(fingers(lamp, **HANDS["grip"]))
        if grip:
            P.update(grip); P.update(fingers(cushion, **HANDS["grip"]))
        at = math.copysign(26, -2.6 - home[0])
        s = kf([(R0, at * (1 if home[1] < DOOR_Y else 0.6)), (t0 - 4, at), (t0 + 10, 0)], f) + 5 * math.sin(f * 0.05 + seed)
        return breathe(look(P, nod=2 + 3 * math.sin(f * 0.07 + seed), side=s), f, seed)
    if cushion:
        sx = 1 if cushion == "L" else -1
        Animator(ch).bake(R0, R0, pose)
        grip.update(solve(ch, R0, {cushion: lambda f: on_bone(ch, "head", (sx * ch.head_r * 1.5, 0.028 * ch.H, ch.head_r * 0.75), 1.0)}, 0.0))
    Animator(ch).bake(R0, R1, pose, lambda f: ch.act(f, mood="sad" if f < c["out"] else "neutral" if seed % 2 else "happy", blink=blinks(f, int(seed * 5) + 1)))
    if lamp:  # an oil lamp on the palm
        lo = kit.lathe((0, 0, 0), [(0.0, 0.0), (0.06, 0.01), (0.085, 0.045), (0.065, 0.08), (0.0, 0.085)], M["clay"], seg=18, name=f"held-lamp-{ch.name}")
        fo = kit.lathe((0, 0.08, 0), [(0.0, 0.0), (0.026, 0.025), (0.02, 0.06), (0.0, 0.12)], lamp_m, seg=10, name=f"held-flame-{ch.name}", parent=lo)
        li = kit.light("POINT", (0, 0.3, 0), "#FF9C48", 26, size=0.08, name=f"held-light-{ch.name}", shadow=False)
        for f in range(R0, R1 + 1):
            bpy.context.scene.frame_set(f)
            p = ch.rig.ob.matrix_world @ ch.rig.ob.pose.bones[f"hand{''}.{lamp}"].tail
            q = p + Vector((0, -0.03, 0.06))
            key_tr(lo, f, loc=q)
            key_tr(li, f, loc=q + Vector((0, -0.12, 0.2)))


person(folk["mother"], (-0.9, 31.4), -1.55, 3.0)
person(folk["girl"], (-0.45, 30.7), -1.05, 6.0)
person(folk["boy"], (0.15, 30.4), 0.0, 2.0)
person(folk["baker"], (0.95, 31.0), 0.6, 1.0, lamp="L")
person(folk["weaver"], (1.6, 31.9), 1.45, 4.0, cushion="R")
person(folk["porter"], (-0.35, 32.4), -0.35, 5.0, lamp="R", back=6)
person(folk["widow"], (0.55, 32.7), 0.45, 7.0, back=8)
person(folk["clerk"], (1.35, 33.4), 1.15, 8.0, cushion="L", back=10)
person(folk["maid"], (-1.5, 33.0), -1.35, 9.0, lamp="L", back=8)

# ------------------------------------------------------------------ the stones still come, fewer, dark against the glow
lane = [(x, y, 0.45) for x in (-1.6, -1.1, -0.72, -0.35, 0.1, 0.45, 0.8, 1.15, 1.5) for y in [21 + 0.8 * k for k in range(17)]] + [(-2.6, DOOR_Y, 0.6), (-2.2, DOOR_Y - 0.8, 0.5), (-1.9, DOOR_Y - 1.8, 0.5), (-1.4, DOOR_Y - 2.8, 0.5)]
air_stones(M, R1 - R0, spots=lane, speed=0.22, per_m=16, y=(14.0, 36.0), f0=R0, seed="airn")

# ------------------------------------------------------------------ the camera
loop_at = lambda f: (flash_pose(f)["root"][0], flash_pose(f)["root"][1])
T_IN = END - 34  # the loop framing rides him from here
K_ = [
    (R0 - 1, (0.6, DOOR_Y - 7.6, 1.5), (-3.0, DOOR_Y + 12, 12.5), 24),            # the dark of the column ...
    (R0 + FADE + 4, (0.5, DOOR_Y - 7.2, 1.5), (-2.4, DOOR_Y + 8, 7.0), 24),
    (c["walks"] + 12, (0.2, DOOR_Y - 5.6, 1.45), (-1.5, DOOR_Y, 1.9), 24),         # ... down to him, at the door's side of the road
    (W1 + 2, (-1.25, DOOR_Y - 3.2, 1.5), (-2.75, DOOR_Y, 1.5), 25),
    (LIFT0, (-1.75, DOOR_Y - 2.7, 1.5), (-2.95, DOOR_Y - 0.1, 1.45), 27),         # the two of them in the doorway
    (LIFT1, (-1.6, DOOR_Y - 3.1, 1.4), (-2.75, DOOR_Y - 0.1, 1.42), 25),           # he lifts him
    (GO + 34, (-0.4, loop_at(GO + 34)[1] - 3.3, 1.2), (-1.2, loop_at(GO + 34)[1], 1.35), 23),
    (c["out"] + 20, (-0.2, loop_at(c["out"] + 20)[1] - 5.1, 1.55), (-0.72, loop_at(c["out"] + 20)[1] + 1.2, 1.8), 22),  # all of them, and the mountain
    (c["slowest"] - 8, (-0.2, loop_at(c["slowest"] - 8)[1] - 3.9, 1.25), (-0.77, loop_at(c["slowest"] - 8)[1], 1.5), 22),
] + loop_keys(loop_at, range(T_IN, R1 + 9, 6))


def focus(f):
    r = flash_pose(f)["root"]
    return Vector((-5, DOOR_Y + 20, 10)).lerp(Vector((r[0], r[1], 1.6)), ease(clamp((f - R0 - 6) / 20)))


S["watch"] = lambda f: focus(f) if f > R0 + 30 else None
Glide(S["cam"], [K_], focus=focus, fstop=4.0, soft=6.0, rigid=[(T_IN + 10, R1 + 8)]).bake([(R0, R1)])
print("LOOP at", loop_at(END), "wanted", LOOP_AT)
