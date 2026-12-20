# The night, take e (run by build.py). Version 2: five small things he does, one per phrase, a whip between them.
#   walks   out of the dark of the cloud: he creeps down the road on his toes, two kids behind him copying every step.
#   house   at a door: he holds out a hand, an old woman comes out.
#   night   across the road, another door: a man comes out RUNNING; both his palms go up: slowly!
#   legs    the old man's knees give; he catches him.  carries: he stands up with him.
#   think   all of them walk down the street at us, the mountain glowing behind them.
#   hurry   the old man points ahead: come on! His eyes light up. He runs: the same spot and framing as the first frame (the loop).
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
END = c["end"]
fl = K.Flash()
folk = {n: K.person(n) for n in ("boy", "girl", "mother", "elder", "baker", "weaver", "porter", "widow", "clerk", "maid")}
elder = folk["elder"]
KERB = street.KERB

# ------------------------------------------------------------------ marks: the framings, and between them (in the middle of a whip) the time that passes
W_A = NIGHT0 + 10                          # he creeps at us
W_B, J_B = c["house"] + 4, c["house"] - 2   # the first door
W_C, J_C = c["night"] + 4, c["night"] - 2   # the door across the road
W_D, J_D = c["legs"] + 3, c["legs"] - 3     # the old man
W_E, J_E = c["think"] + 9, c["think"] + 3   # all of them
GIVE = c["give"] + 1                        # his knees go
UP0 = c["carries"] - 6                      # he stands up with him
GO = UP0 + 16                               # and walks on
W_F = c["tells"] + 4                        # the two of them
RUN = c["hurry"] + 2                        # and he is off
LX, LY = LOOP_AT


def ground(P):
    """The pavements stand a step over the road."""
    h = lambda x: KERB * ease(clamp((abs(x) - 2.05) / 0.4))
    for s in "LR":
        x, y, z, *r = P["feet"][s]
        P["feet"][s] = (x, y, z + h(x), *r)
    r = P["root"]
    P["root"] = (r[0], r[1], r[2] + h(abs(r[0]) - 0.1), *r[3:])
    return P


# ------------------------------------------------------------------ the Flash
A_Y, A_V = 28.2, 0.03                       # he creeps
DOOR1, AT1 = (-3.5, 25.18), (-2.62, 26.05)  # the first door, and where he stands
DOOR2, AT2 = (3.5, 22.76), (0.66, 21.4)
RUN_V = 0.14                                # how fast he is when he is off
EL = (-0.42, 19.2)                          # where the old man's legs give out
AT = (-0.72, 19.5)                          # where he catches him
YF = 58                                     # turned to him
W_V = 0.052


def run_y(f):
    """Back from the loop's mark on the last frame: walking, then a run that gathers speed."""
    n, v0 = END - RUN, W_V
    if f >= RUN:
        u = (f - RUN) / n
        return LY + n * (v0 * (1 - u) + (RUN_V - v0) * (1 - u * u) / 2)
    return run_y(RUN) + v0 * (RUN - f)


HOLD = {}


def arms_hold(P):
    P.update(HOLD)
    return hands(P, "grip") if HOLD else both(P, {"L": (30, 26, 0, 84, 0), "R": (34, 12, 0, 70, 0)}, "grip")


def tiptoe(ch, at, f, seed=0.0, amp=1.0):
    """Creeping: high slow knees, down on the toes, the arms out like a tightrope walker's."""
    sl = 0.3 * ch.H / 1.7
    w = walk(ch, [(R0 - 20, (at[0], at[1] + A_V * 20)), (R0 + 70, (at[0], at[1] - A_V * 70))], f, stride=sl, lift=0.16 * ch.H / 1.7, bob=0.035)
    ph = w.get("swing", 0.0)
    P = {**w, "spine": (9, -5 * ph, 7 * ph), "chest": (4, -6 * ph, 0)}
    P.update(arm("L", 22, 50 + 9 * ph, 0, 52, -30)); P.update(arm("R", 22, 50 - 9 * ph, 0, 52, -30))
    return look(hands(P, "open"), nod=4, side=14 * math.sin(f * 0.11 + seed), tilt=-6 * ph)


def f_creep(f):
    return tiptoe(fl, (-0.5, A_Y), f)


def f_door(f):
    """At the door: a hand out to her, the other one shows the way."""
    P = stand(fl, AT1, yaw_to(AT1, (DOOR1[0] + 0.2, DOOR1[1])), wide=1.15)
    P.update(armseq([(W_B - 8, REST), (W_B + 4, (54, 14, 0, 30, -20))], f, "R"))
    P.update(armseq([(W_B + 8, REST), (W_B + 20, (28, 62, 0, 26, 0))], f, "L"))
    P["spine"], P["chest"] = (10, 0, 0), (2, 0, 0)
    return look(hands(P, "open"), nod=10, side=kf([(W_B + 12, 0), (W_B + 22, 22)], f))


def f_slow(f):
    """Both palms down: slowly, slowly."""
    P = stand(fl, AT2, yaw_to(AT2, DOOR2), wide=1.25)
    k = kf([(W_C - 5, 0), (W_C + 2, 1)], f)
    press = 9 * math.sin((f - W_C) * 0.55) * clamp((f - W_C - 8) / 5)
    P = mix(both(dict(P), REST, "relax"), both(dict(P), {"L": (70 + press, 26, 0, 22, -52), "R": (66 + press, 24, 0, 26, -52)}, "open"), k)
    P["hip_z"] = -0.05 * k
    P["spine"] = (7 * k, 0, 0)
    return look(P, nod=2)


def f_beside(f):
    """He walks a step behind the old man's shoulder; sees it; is under him."""
    w = walk(fl, [(W_D - 20, (-1.02, 20.65)), (GIVE + 3, AT)], f, stride=0.42)
    P = hands({**w, **walk_body(w, amp=12, lean=4)}, "relax")
    return look(P, nod=6, side=40)


def f_catch(f):
    down = kf([(GIVE, 0), (GIVE + 9, 1), (UP0, 0.94), (UP0 + 14, 0)], f)
    P = stand(fl, AT, YF, wide=1.3)
    P["hip_z"] = -0.36 * down
    P["spine"], P["chest"] = (13 * down + 2, 0, 0), (3 * down, 0, 0)
    return look(arms_hold(P), nod=14 * down + 4, side=-14 * down)


def f_out(f):
    """He walks, with weight in his arms: the hips dip and sway, the shoulders go with them."""
    if f >= J_E:
        y0 = run_y(J_E)
        path = [(J_E - 20, (LX, y0 + W_V * 20)), (END + 40, (LX, y0 - W_V * (END + 40 - J_E)))]
    else:
        path = [(GO - 8, (LX, AT[1] + 0.02)), (J_E + 40, (LX, AT[1] - W_V * (J_E + 48 - GO)))]
    w = walk(fl, path, f, stride=0.56, lift=0.07, bob=0.045)
    sw = w.get("swing", 0.0)
    P = arms_hold({**w, **walk_body(w, arms=False, lean=-3)})
    P["spine"], P["chest"], P["hips"] = (-4, -3 * sw, 4 * sw), (0, -2 * sw, -2 * sw), (0, 6 * sw, -3 * sw)
    s = kf([(J_E, 0), (W_E + 4, 0), (W_E + 14, 34), (W_E + 26, 34), (W_E + 36, 0), (c["tells"] - 2, 0), (c["tells"] + 8, 26), (c["hurry"] - 4, 26), (RUN + 4, 0)], f)  # are they all there? then at the old man; then ahead
    return look(P, nod=kf([(c["tells"] - 2, -2), (c["tells"] + 8, 12), (c["hurry"] - 4, 12), (RUN + 4, -6)], f), side=s)


def f_run(f):
    ph = LOOP_PH + (LY - run_y(f)) / 1.2
    return arms_hold(run(fl, (LX, run_y(f)), 0, ph, k=0.95, lean=13, arms=False))


REF = R0 - 60


def flash_pose(f):
    if f == REF:
        return f_catch(UP0 + 20)
    P = acts(f, [(-99, f_creep, 0), (J_B, f_door, 0), (J_C, f_slow, 0), (J_D, f_beside, 0), (GIVE - 2, f_catch, 8), (GO, f_out, 12), (J_E, f_out, 0), (RUN, f_run, 9)])
    return breathe(ground(P), f, 0.0, 0.0 if f > RUN else 1.0)


def flash_face(f):
    fl.act(f, mood=step([(0, "wide"), (J_B, "happy"), (J_C, "wide"), (J_D, "neutral"), (GIVE + 1, "wide"), (UP0 + 4, "neutral"), (W_E + 14, "happy"), (c["tells"] + 6, "neutral"), (c["hurry"] - 6, "wide"), (RUN, "angry")], f),
           mouth=step([(0, "grit"), (J_B, "smile"), (J_C, "open"), (J_D, "line"), (GIVE + 1, "open"), (UP0, "grit"), (GO, "line"), (W_E + 14, "smile"), (c["tells"] + 6, "line"), (c["hurry"] - 3, "smile"), (RUN + 6, "grit")], f))


# ------------------------------------------------------------------ the old man
EHOLD = {}


def el_walk(f):
    """One slow foot after the other, a hand in the small of his back."""
    w = walk(elder, [(W_D - 30, (-0.36, 20.1)), (GIVE, EL)], f, stride=0.24, lift=0.02, bob=0.03)
    sw = w.get("swing", 0.0)
    P = {**w, "spine": (20, 0, 7 * sw), "chest": (8, 0, 0)}
    P.update(arm("L", -38, 12, 0, 88, 0)); P.update(arm("R", 16, 16, 0, 40 + 8 * sw, 0))
    return look(hands(P, "relax"), nod=14, side=0)


def el_sag(f):
    """The knees go: he sinks, an arm out for something to hold."""
    u = ease(clamp((f - GIVE + 2) / 9))
    P = stand(elder, EL, lerp(0, YF - 90, u), wide=1.3)
    P["hip_z"] = -0.34 * u
    P["spine"], P["chest"] = (20 - 34 * u, 0, 10 * u), (4, 0, 0)
    both(P, {"L": (50 * u, 40 * u + 10, 0, 40, 0), "R": (40 * u, 50 * u + 10, 0, 50, 0)}, "open")
    return look(P, nod=-16 * u, side=-10)


def el_held(f):
    P = cradled(elder, AT, YF)
    both(P, {"L": (30, 10, 0, 70, 0), "R": (24, 14, 0, 70, 0)}, "relax")
    P.update(EHOLD)
    k = kf([(c["tells"] - 3, 0), (c["tells"] + 7, 1), (RUN + 1, 1), (RUN + 10, 0)], f) if f > J_E else 0.0
    if k:  # he points where they are going, and says so
        jab = 8 * math.sin((f - c["tells"]) * 0.7) * k
        P = mix(P, {**P, **arm("L", 36, 46 + jab, 0, 8, 0), **fingers("L", **HANDS["point"])}, k)
    look(P, nod=kf([(GO, 10), (W_E, 4)], f), side=kf([(UP0, 20), (GO + 10, 52), (c["tells"] - 2, 30), (c["tells"] + 6, 66)], f))
    if f != REF and f > GO:
        y = run_y(f)
        dangle(P, (LOOP_PH + (LY - y) / 1.2) if f > RUN + 4 else (AT[1] - y) / 0.56, 1.5 if f > RUN else 1.0, 0)
    return P


def elder_pose(f):
    if f == REF:
        return el_held(REF)
    if f < J_D:  # with the others, at the back
        return still_at(elder, (0.95, 31.6), 0, 4.0)(f)
    P = breathe(acts(f, [(-99, el_walk, 0), (GIVE - 2, el_sag, 5), (GIVE + 5, el_held, 12)]), f, 2.0)
    k = math.sin(math.pi * clamp((f - GIVE - 1) / 20)) ** 0.7 if GIVE + 1 < f < GIVE + 21 else 0.0  # into the arms round the knee he is caught over, not through it
    d = Vector((math.sin(math.radians(YF)), -math.cos(math.radians(YF)), 0.35)) * 0.2 * k
    P["root"] = (P["root"][0] + d.x, P["root"][1] + d.y, P["root"][2] + d.z, *P["root"][3:])
    P["feet"] = {s: (v[0] + d.x, v[1] + d.y, v[2] + d.z * 0.5, *v[3:]) for s, v in P["feet"].items()}
    return P


def still_at(ch, at, yaw, seed):
    def fn(f):
        P = both(stand(ch, at, yaw, wide=1.05), (8, 13, 0, 24, 0), "relax")
        P["spine"] = (4, 3 * math.sin(f * 0.04 + seed), 0)
        return look(P, nod=3 + 3 * math.sin(f * 0.06 + seed), side=12 * math.sin(f * 0.05 + seed))
    return fn


def elder_face(f):
    elder.act(f, mood=step([(0, "sad"), (GIVE - 1, "wide"), (GO, "happy"), (c["tells"] + 2, "angry"), (RUN + 2, "wide")], f), mouth=step([(0, None), (GIVE, "open"), (UP0, None), (RUN + 4, "open")], f),
              talk=talk_amount(f, c["tells"] + 2, RUN - 2, 0.4), blink=blinks(f, 9))


Animator(fl).bake(REF, REF, flash_pose)
Animator(elder).bake(REF, REF, elder_pose)
HOLD.update(solve(fl, REF, cradle_hands(elder), 0.02))
Animator(fl).bake(REF, REF, flash_pose)
EHOLD.update(solve(elder, REF, {"R": lambda f: on_bone(fl, "neck", (0.02, -0.07, 0.15), 0.0), "L": cradled_hands(elder, fl)["L"]}, 0.05))  # one hand on the front of the suit (round the neck it went across his face); the other on his own chest
for ch, p, fc in ((fl, flash_pose, flash_face), (elder, elder_pose, elder_face)):
    Animator(ch).bake(R0, R1, p, fc)
ride(elder, fl, REF, range(R0, R1 + 1), free=lambda f: 1 - ease(clamp((f - GIVE - 3) / 11)))

# ------------------------------------------------------------------ the people
lamp_m = kit.emissive("po-flame2", "#FFC060", 7.0)


def person(ch, L, seed, lamp=None, cushion=None, moods=((0, "neutral"),), mouths=((0, None),)):
    grip = {}

    def pose(f):
        P = clear_skirt(ch, ground(acts(f, L)))
        if lamp:
            P.update(arm(lamp, 46 + 2 * math.sin(f * 0.2 + seed), 14, 0, 52, 0)); P.update(fingers(lamp, **HANDS["grip"]))
        if grip:
            P.update(grip); P.update(fingers(cushion, **HANDS["grip"]))
        return breathe(P, f, seed)
    if cushion:
        sx = 1 if cushion == "L" else -1
        Animator(ch).bake(R0, R0, pose)
        grip.update(solve(ch, R0, {cushion: lambda f: on_bone(ch, "head", (sx * ch.head_r * 1.5, 0.028 * ch.H, ch.head_r * 0.75), 1.0)}, 0.0))
    Animator(ch).bake(R0, R1, pose, lambda f: ch.act(f, mood=step(moods, f), mouth=step(mouths, f), blink=blinks(f, int(seed * 5) + 1)))
    if lamp:  # an oil lamp on the palm
        lo = kit.lathe((0, 0, 0), [(0.0, 0.0), (0.06, 0.01), (0.085, 0.045), (0.065, 0.08), (0.0, 0.085)], M["clay"], seg=18, name=f"held-lamp-{ch.name}")
        kit.lathe((0, 0.08, 0), [(0.0, 0.0), (0.026, 0.025), (0.02, 0.06), (0.0, 0.12)], lamp_m, seg=10, name=f"held-flame-{ch.name}", parent=lo)
        li = kit.light("POINT", (0, 0.3, 0), "#FF9C48", 30, size=0.08, name=f"held-light-{ch.name}", shadow=False)
        for f in range(R0, R1 + 1):
            bpy.context.scene.frame_set(f)
            q = ch.rig.ob.matrix_world @ ch.rig.ob.pose.bones[f"hand.{lamp}"].tail + Vector((0, -0.03, 0.06))
            key_tr(lo, f, loc=q)
            key_tr(li, f, loc=q + Vector((0, -0.12, 0.2)))


def follow(ch, x, back, seed, stride=0.42, amp=14):
    """In the group behind him, at his pace. When he runs, they stop and stare after him."""
    def fn(f):
        y0 = run_y(J_E) + back
        w = walk(ch, [(J_E - 30, (x, y0 + W_V * 30)), (RUN + 10, (x, y0 - W_V * (RUN + 10 - J_E)))], f, stride=stride * ch.H / 1.7)
        P = hands({**w, **walk_body(w, amp=amp, lean=6)}, "relax")
        return look(P, nod=2 + 3 * math.sin(f * 0.07 + seed), side=kf([(W_E + 10, 0), (W_E + 22, -math.copysign(18, x + 0.7)), (RUN, 0)], f) + 4 * math.sin(f * 0.05 + seed))
    return fn


S_ = lambda n, at, yaw, seed: still_at(folk[n], at, yaw, seed)
creep = lambda n, x, back, seed: (lambda f: tiptoe(folk[n], (x, A_Y + back), f - 3, seed))  # (a beat behind him: they copy it)
T_ = lambda a, b, n, stride=0.4, amp=14, lean=6: (lambda f: (lambda w: look(hands({**w, **walk_body(w, amp=amp, lean=lean)}, "relax"), nod=2))(walk(folk[n], [a, b], f, stride=stride * folk[n].H / 1.7)))
person(folk["boy"], [(-99, creep("boy", -1.12, 1.15, 0.6), 0), (J_B, S_("boy", (-1.35, 26.9), -40, 1), 0), (J_C, S_("boy", (0.1, 24.3), 40, 1), 0), (J_D, S_("boy", (0.55, 21.2), -18, 1), 0), (J_E, follow(folk["boy"], 0.12, 1.25, 1), 0)], 1.0, moods=((0, "happy"), (GIVE + 4, "wide"), (J_E, "happy"), (RUN + 4, "wide")), mouths=((0, "smile"), (GIVE + 4, None), (RUN + 4, "open")))
person(folk["girl"], [(-99, creep("girl", 0.14, 1.35, 2.2), 0), (J_B, S_("girl", (-0.85, 27.4), -30, 2), 0), (J_C, S_("girl", (-0.4, 24.7), 30, 2), 0), (J_D, S_("girl", (0.95, 21.9), -22, 2), 0), (J_E, follow(folk["girl"], -1.5, 1.3, 2), 0)], 2.0, moods=((0, "happy"), (GIVE + 4, "wide"), (J_E, "happy"), (RUN + 4, "wide")), mouths=((0, "smile"), (GIVE + 4, None), (RUN + 4, "open")))
person(folk["mother"], [(-99, S_("mother", (-0.45, 31.0), 0, 3), 0), (J_B, S_("mother", (-0.2, 28.2), -35, 3), 0), (J_C, S_("mother", (-0.95, 25.5), 30, 3), 0), (J_D, S_("mother", (0.2, 22.4), -10, 3), 0), (J_E, follow(folk["mother"], -0.66, 2.1, 3), 0)], 3.0, lamp="R", moods=((0, "neutral"), (GIVE + 4, "wide"), (J_E, "neutral"), (RUN + 4, "wide")))
person(folk["baker"], [(-99, S_("baker", (0.95, 30.4), -6, 4), 0), (J_B, S_("baker", (0.6, 29.0), -30, 4), 0), (J_C, S_("baker", (0.2, 26.2), 20, 4), 0), (J_D, S_("baker", (-1.35, 22.2), 16, 4), 0), (J_E, follow(folk["baker"], 0.86, 2.2, 4), 0)], 4.0, lamp="L")
person(folk["weaver"], [(-99, S_("weaver", (-1.75, 30.8), 8, 5), 0), (J_B, S_("weaver", (-0.9, 29.4), -20, 5), 0), (J_C, S_("weaver", (-1.7, 26.6), 24, 5), 0), (J_D, S_("weaver", (-0.6, 23.6), 4, 5), 0), (J_E, follow(folk["weaver"], -1.85, 2.6, 5), 0)], 5.0, cushion="R")
person(folk["porter"], [(-99, S_("porter", (0.25, 32.2), 0, 6), 0), (J_E, follow(folk["porter"], 0.1, 3.4, 6), 0)], 6.0, lamp="R")
person(folk["widow"], [(-99, S_("widow", (-3.2, 25.3), 40, 7), 0), (J_B, T_((W_B + 6, (-3.36, 25.25)), (J_C + 10, (-2.2, 23.9)), "widow", 0.34, 10), 0), (J_D, S_("widow", (-1.5, 24.4), 8, 7), 0), (J_E, follow(folk["widow"], -1.2, 3.7, 7), 0)], 7.0, moods=((0, "sad"), (W_B + 8, "happy")))


def c_run(f):
    """Out of the door at a run; sees the palms; freezes on one leg."""
    stop = W_C + 9
    d = lambda g: 1.5 * (1 - (1 - clamp((g - J_C) / (stop - J_C))) ** 1.6)
    k = clamp((stop + 2 - f) / 5)
    x, y = DOOR2[0] - 0.96 * d(f), DOOR2[1] - 0.66 * d(f)
    ch = folk["clerk"]
    R_ = run(ch, (x, y), yaw_to(DOOR2, (x - 0.1, y - 0.069)), 0.35 + d(min(f, stop)) / 1.0, k=0.45 + 0.55 * k, lean=14)
    P = mix(both(stand(ch, (x, y), yaw_to((x, y), AT2), wide=1.1), {"L": (30, 64, 0, 40, -20), "R": (26, 66, 0, 44, -20)}, "open"), R_, 0.25 + 0.75 * k if f < stop + 12 else 0.25 * (1 - ease(clamp((f - stop - 12) / 8))))
    return look(P, nod=-4)


person(folk["clerk"], [(-99, S_("clerk", (3.5, 24.2), -60, 8), 0), (J_C, c_run, 0), (J_D, S_("clerk", (1.3, 23.2), -20, 8), 0), (J_E, follow(folk["clerk"], 1.35, 3.1, 8), 0)], 8.0, moods=((0, "wide"), (W_C + 12, "sad"), (J_D, "neutral")), mouths=((0, "open"), (W_C + 12, "grit"), (J_D, None)))
person(folk["maid"], [(-99, S_("maid", (3.3, 25.6), -60, 9), 0), (J_D, S_("maid", (-1.75, 21.3), 22, 9), 0), (J_E, follow(folk["maid"], 0.6, 4.3, 9), 0)], 9.0, lamp="L")

# the two doors he calls at stand open
for o in bpy.data.objects:
    if o.name.startswith("door") and not o.name.startswith("door-frame"):
        for (x, y) in (DOOR1, DOOR2):
            if abs(o.location.y - y) < 0.7 and o.location.x * x > 0:
                o.hide_render = True
for x, y in (DOOR1, DOOR2):  # a lamp inside
    kit.light("POINT", (x + math.copysign(0.75, x), 1.7, -y), "#FFA850", 60, size=0.2, name="lamp-inside", shadow=False)

# ------------------------------------------------------------------ the stones still come, fewer, dark against the glow
lane = [(x, y, 0.5) for x in (-2.8, -2.2, -1.7, -1.1, -0.72, -0.35, 0.1, 0.6, 1.1, 1.6, 2.2, 2.8) for y in [11 + 0.9 * k for k in range(25)]]
air_stones(M, R1 - R0, spots=lane, speed=0.22, per_m=16, y=(8.0, 36.0), f0=R0, seed="airn")
bolts("zap", 8, range(R0, R1 + 1), lambda f: flash_pose(f)["root"][:2], lambda f: ease(clamp((f - RUN - 2) / 8)), length=2.8)

# ------------------------------------------------------------------ the camera
L_ = LOOP_CAM
at_y = lambda f: run_y(f)
E0 = at_y(W_E)
take = [
    F(R0 - 2, R0 + 1, (0.1, A_Y - 4.6, 1.2), (-0.4, A_Y + 4, 5.2), 24),                                                        # the dark of the cloud
    F(W_A, c["house"] - 7, (0.28, A_Y - 3.75, 0.62), (-0.46, A_Y - 0.4, 1.12), 23, vel=(-0.001, -0.004, 0.001)),                 # he creeps, they creep
    F(W_B, c["night"] - 7, (-0.75, 22.1, 1.5), (-2.9, 25.45, 1.28), 25, vel=(0.004, 0.0, 0), lvel=(0.012, -0.012, 0), via=(0.3, 0, 0)),                # a door
    F(W_C, c["legs"] - 8, (1.2, 17.9, 1.3), (1.5, 21.7, 1.22), 23, vel=(0.004, 0.006, 0), via=(0.3, 0, 0.3)),                 # another one, across the road
    F(W_D, c["think"] - 2, (0.28, 16.55, 1.2), (-0.46, 19.25, 1.08), 25, vel=(-0.0035, 0.006, 0.0012), via=(0.2, 0, 0.2)),      # his legs; he has him
    F(W_E, c["tells"] - 7, (0.35, E0 - 4.9, 1.0), (-0.5, E0 + 3.0, 2.9), 21, vel=(-0.003, -0.034, 0), lvel=(0, -0.034, 0), foc=lambda f: (LX, at_y(f), 1.4)),  # all of them
    F(W_F, RUN - 1, (-1.45, at_y(W_F) - 2.45, 1.5), (-0.55, at_y(W_F), 1.45), 24, vel=(0, -0.045, 0), lvel=(0, -0.05, 0)),        # the two of them
    F(END - 7, END + 12, lambda f: (LX + L_["pos"][0], at_y(f) + L_["pos"][1], L_["pos"][2]), lambda f: (LX + L_["look"][0], at_y(f) + L_["look"][1], L_["look"][2]), L_["lens"]),  # the first frame of the film
]
print("FRAMINGS", [(k["a"], k["b"]) for k in take])
S["watch"] = lambda f: Vector((*flash_pose(f)["root"][:2], 1.5)) if f > W_A + 2 and not any(k["b"] < f < q["a"] for k, q in zip(take, take[1:])) else None
Whip(S["cam"], [take], fstop=4.0, shakes=()).bake([(R0, R1)])
print("LOOP at", flash_pose(END)["root"][:2], "wanted", LOOP_AT, "run", RUN, END, "walk from", E0)
