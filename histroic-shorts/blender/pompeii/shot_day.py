# The afternoon, takes a and c (run by build.py). Version 2: it starts in the middle of the story.
#   a  hook     a roof is coming down on him in his own slow time, two kids on his arms; he runs out from under it at us,
#               time snaps back and it all crashes behind him. Close on the three of them: he looks back at what he did.
#      rocks    whip up: the mountain, rocks coming down on the town; one smashes a cart. Whip: the roofs under their load,
#               a man on a balcony, another rock lands on the tiles.
#      bang     (a moment earlier) he streaks in through the gate, stops, waves. The bang comes up the street behind him:
#               every roof jumps, people go down. Whip: two kids under the roof that cracks. It comes down on the lens.
#      yell     out of the dust: an old man is giving him a piece of his mind. A last tile drops.
#   (b  the comic's city: up into the sky and down out of another one)
#   c  here     he tries one jogging step: a roof lets go of its tiles, everybody shouts stop, he puts the foot down slowly.
#      morning  whip up to the mountain (the join to the next morning).
# Everything that falls runs on the story's own clock: sec(f) is how many frames after the bang a frame of the film is.
import math, os, random, sys
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE]
from pcommon import *
import cast_pompeii as K
import cast3d as C3
import street

BRK = 3  # the house whose roof comes down: the third on the left
M = street.build("day", brk=BRK)
PIECES, RAFTERS = list(street.PIECES), list(street.RAFTERS)
C3.RIM = ("#FFF0D0", (0.2, 1.0, 0.08), 0.6)
c = C
(A0, A1), (B0, B1) = S["spans"]
SPANS = ((A0, A1), (B0, B1))
ALL = [f for a, b in SPANS for f in range(a, b + 1)]
sc = bpy.context.scene
fl = K.Flash()
NAMES = ("boy", "girl", "mother", "elder", "baker", "weaver", "porter", "widow", "clerk", "maid")
folk = {n: K.person(n) for n in NAMES}
boy, girl, mother, elder, baker, weaver, porter = (folk[n] for n in NAMES[:7])
REF = -60  # a frame nobody sees: the holds are measured there

# ------------------------------------------------------------------ marks (every one from a cue)
LX, LY = LOOP_AT
SNAP = c["kids"] + 6                      # time comes back, and the roof with it (version 3: at a second and a half, not 2.7)
STOP_H = SNAP + 18                        # he has stopped, the kids safe
W_FACE = c["pompeii"] + 4                 # close on them
W_MTN = c["volcano"] + 5                  # the mountain
HITS = [c["rocks"] + 1, c["foot"] - 2]    # a rock hits the cart; another one a roof
W_ROOF = c["every"] + 2
W_GATE = c["showed"] + 4                  # a moment earlier: he comes in
J1 = W_ROOF + 22                          # (we look at the other side of the street: everybody to where they were)
IN0, IN1 = c["showed"] + 3, c["sound"] - 2   # he streaks up the street
BANG = c["bang"] + 1
W_KIDS = c["hit"] + 16
J2 = c["yell"] - 1                        # the dust covers the lens
LETGO = J2 - 19 - BANG                    # on the story's clock: the roof lets go
W_OLD = c["yell"] + 10
TILE = c["point"] - 12                     # the last tile
JOG = c["jog"] - 8                        # his one step
W_UP = c["morning"] - 8                   # to the mountain


def sec(f):
    """The story's clock, in frames after the bang."""
    if f < J1 or J2 <= f:
        if f <= SNAP:
            return LETGO + 13 + 6.0 * f / SNAP  # his own slow time
        t = LETGO + 19 + (f - SNAP)
        return t if f < J2 else t - (J2 - J1)
    if f < BANG:
        return 0.04 * (f - BANG)
    return float(f - BANG)


SOONER = range(J1, J2)  # the frames that show what happened before
BT = LETGO + 40         # when all of it has come to rest

# ------------------------------------------------------------------ the Flash
STOP_Y = 5.265                            # (metres up the street) where he stops with them
BRAKE = STOP_H - SNAP
# he starts at the speed the film's last frame leaves him with, gains all the way, then brakes: the two add up to the way to STOP_Y
GAIN = (LY - STOP_Y - LOOP_V * (SNAP + BRAKE / 2)) / (SNAP ** 2 + SNAP * BRAKE)
V_TOP = LOOP_V + 2 * GAIN * SNAP
YH = LY - LOOP_V * SNAP - GAIN * SNAP ** 2  # where he is when time snaps back
IN_Y0, IN_Y1 = 31.0, 5.4
HOLD = {}


def hook_y(f):
    if f <= SNAP:
        return LY - LOOP_V * f - GAIN * f * f
    u = clamp((f - SNAP) / BRAKE)
    return lerp(YH, STOP_Y, 1 - (1 - u) ** 2)


def in_y(f):
    """In his own slow time, up the whole street, then braking."""
    u = clamp((f - IN0) / (IN1 - IN0))
    return lerp(IN_Y0, IN_Y1, 1 - (1 - u) ** 1.7)


def arms_hold(P):
    P.update(HOLD)
    return hands(P, "grip") if HOLD else both(P, {"L": (26, 20, 0, 84, 0), "R": (26, 20, 0, 84, 0)}, "grip")


def f_hook(f):
    return arms_hold(run(fl, (LX, hook_y(f)), 0, LOOP_PH + (LY - hook_y(f)) / 1.2, k=0.95, lean=13, arms=False))


def f_skid(f):
    u = 1 - ease(clamp((f - STOP_H + 4) / 16))
    P = arms_hold(skid(fl, (LX, hook_y(f)), 0, u))
    return look(P, nod=14 * u, side=0)


def f_guilty(f):
    """He looks back at it over his shoulder, then at us."""
    P = arms_hold(stand(fl, (LX, STOP_Y), 0, wide=1.15))
    s = kf([(W_FACE - 14, 0), (W_FACE - 2, 58), (c["one"] - 2, 58), (c["one"] + 10, -4)], f)
    duck = kf([(c["knocked"] - 2, 0), (c["knocked"] + 9, 1)], f)
    P["spine"], P["chest"] = (4 + 5 * duck, s * 0.22, 0), (0, s * 0.2, 0)
    return look(P, nod=kf([(W_FACE - 14, 4), (W_FACE - 2, -8), (c["one"] + 10, 0), (c["knocked"] + 9, 11)], f), side=s * 0.75, tilt=5 * duck)


def f_in(f):
    d = IN_Y0 - in_y(f)
    return run(fl, (LX, in_y(f)), 0, d / 2.6, k=1.0, lean=18)


def f_brake(f):
    return skid(fl, (LX, in_y(f)), 0, 1 - 0.6 * ease(clamp((f - IN1 + 4) / 10)))


def f_hello(f):
    """Pleased with himself: a wave. Then it catches up with him."""
    P = stand(fl, (LX, IN_Y1), 0, wide=1.2)
    wave = 14 * math.sin((f - IN1) * 0.62)
    P.update(armseq([(IN1 + 2, (20, 30, 0, 60, 0)), (IN1 + 12, (24, 84, 0, 74, 0))], f, "R"))
    P["forearm.R"] = (P["forearm.R"][0], P["forearm.R"][1], P["forearm.R"][2] + wave * clamp((f - IN1 - 10) / 5))
    P.update(arm("L", -8, 34, 30, 74, 0))
    hands(P, {"R": "open", "L": "fist"})
    P["spine"] = (-3, 0, 3)
    return look(P, nod=-4, side=0, tilt=-6)


def f_hit(f):
    """The bang shoves him forward; he hunches, arms up, and turns to look."""
    k = kf([(BANG, 0), (BANG + 5, 1), (BANG + 16, 1), (BANG + 30, 0.3)], f)
    P = stand(fl, (LX, IN_Y1 - 0.12 * k), 0, wide=1.3)
    P["hip_z"] = -0.16 * k
    P["spine"], P["chest"] = (20 * k, 16 * (1 - k) * clamp((f - BANG - 14) / 10), 0), (6 * k, 0, 0)
    both(P, {"L": (40 * k, 26, 0, 96 * k + 10, 0), "R": (46 * k, 22, 0, 104 * k + 10, 0)}, "open")
    s = kf([(BANG + 10, 0), (BANG + 22, 56)], f)
    return look(P, nod=16 * k, side=s)


OLD_AT = (0.84, STOP_Y + 0.06)
FY = 20  # he stands turned a little to the old man


def f_told(f):
    """Told off: leaning away from the finger, the kids on his arms."""
    P = arms_hold(stand(fl, (LX, STOP_Y), FY, wide=1.15))
    back_ = kf([(W_OLD, 0.4), (c["yelling"], 1.0), (c["running"], 0.7), (c["honest"], 0.2)], f)
    s = kf([(W_OLD - 4, 30), (c["honest"] - 4, 30), (c["honest"] + 8, -58), (TILE + 16, -58), (TILE + 28, 8)], f)
    P["spine"], P["chest"] = (-9 * back_, s * 0.12, 0), (-4 * back_, s * 0.12, 0)
    return look(P, nod=kf([(W_OLD, 12), (c["honest"], 12), (c["honest"] + 8, -6), (TILE + 16, -6), (TILE + 28, 18)], f), side=s)


JAT = (LX + 0.1, 4.6)  # where he tries his step


def f_jog(f):
    """Elbows in, one springy step, and then nothing moves but the roof."""
    t = f - JOG
    P = stand(fl, JAT, 0, wide=1.05)
    up = kf([(JOG - 10, 0), (JOG - 2, 1), (JOG + 4, 1), (JOG + 8, 0)], f)             # the knee comes up and goes down: that was the step
    held = kf([(JOG + 10, 0), (JOG + 16, 1), (W_UP + 4, 1)], f)                        # frozen, the other heel in the air
    x, y, z, yw = P["feet"]["R"]
    P["feet"]["R"] = (x, y - 0.26 * up, z + 0.34 * up, yw, 26 * up)
    x, y, z, yw = P["feet"]["L"]
    P["feet"]["L"] = (x, y + 0.1 * held, z + 0.1 * held, yw, 40 * held)
    P["hip_z"] = 0.03 * up - 0.05 * held
    P["spine"], P["chest"] = (10 * up + 4 * held, -8 * up, 0), (0, 0, 0)
    P.update(armseq([(JOG - 14, REST), (JOG - 4, (-34, 12, 0, 88, 0)), (JOG + 6, (30, 12, 0, 88, 0)), (JOG + 16, (26, 62, 0, 44, -20))], f, "R"))
    P.update(armseq([(JOG - 14, REST), (JOG - 4, (44, 12, 0, 88, 0)), (JOG + 6, (-20, 12, 0, 88, 0)), (JOG + 16, (22, 66, 0, 40, -20))], f, "L"))
    hands(P, "fist" if f < JOG + 9 else "open")
    s = kf([(JOG + 10, 0), (JOG + 18, 40), (c["only"] + 4, 40), (c["only"] + 14, 10)], f)
    return look(P, nod=kf([(JOG + 10, -4), (JOG + 18, -16), (c["only"] + 14, -18)], f), side=s)


def flash_pose(f):
    if f == REF:
        return arms_hold(stand(fl, (LX, STOP_Y), 0, wide=1.15))
    P = acts(f, [(-99, f_hook, 0), (SNAP + 2, f_skid, 6), (W_FACE - 16, f_guilty, 8), (J1, f_in, 0), (IN1 - 12, f_brake, 6), (IN1 + 1, f_hello, 9), (BANG, f_hit, 4), (J2, f_told, 0), (B0, f_jog, 0)])
    return breathe(P, f, 0.0, 0.0 if f < SNAP or J1 <= f < IN1 else 1.0)


def flash_face(f):
    fl.act(f, mood=step([(0, "angry"), (STOP_H, "wide"), (W_FACE + 2, "wide"), (c["knocked"] + 3, "sad"), (J1, "angry"), (IN1 - 4, "happy"), (BANG + 3, "wide"), (J2, "sad"), (c["honest"] + 4, "wide"), (TILE + 18, "sad"), (B0, "happy"), (JOG + 8, "wide"), (c["only"] + 8, "sad")], f),
           mouth=step([(0, "grit"), (STOP_H, "open"), (c["knocked"] + 3, "grit"), (J1, "line"), (IN1 - 2, "smile"), (BANG + 2, "open"), (J2, "line"), (TILE + 18, "grit"), (B0, "smile"), (JOG + 8, "grit"), (c["only"] + 8, "line")], f))


# ------------------------------------------------------------------ the kids: on his arms, or (a moment earlier) under the roof
SEAT = {"boy": (-0.41, -0.13, 1.08), "girl": (0.41, -0.13, 1.1)}  # (his right arm, his left arm)
UNDER = {"boy": (-2.05, 11.5), "girl": (-1.45, 11.75)}
KHOLD = {"boy": {}, "girl": {}}
BLAME = {"boy": {}, "girl": {}}  # the arm that points at him
PT = c["one"]


def sat(ch):
    n, (x, y, z) = ch.name, SEAT[ch.name]
    sx = 1 if x > 0 else -1
    hip = Vector((LX + x, STOP_Y + y, z))
    leg = ch.hip_z - ch.ankle_z
    yaw = -sx * 14  # turned in to him a little
    P = {"root": (hip.x, hip.y, hip.z - ch.hip_z, yaw), "feet": {}}
    for s, k in (("L", 1), ("R", -1)):
        P["feet"][s] = (hip.x + k * ch.hw * 1.1, hip.y - 0.56 * leg, hip.z - 0.52 * leg, yaw, 10)
    P["spine"] = (4, 0, 0)
    both(P, (16, 12, 0, 60, 0), "relax")
    P.update(KHOLD[n])
    return P


def kid(ch, seed):
    n, sx = ch.name, 1 if ch.name == "girl" else -1
    free = "L" if n == "girl" else "R"  # the arm that is not round his neck

    def on_arm(f):
        P = sat(ch)
        # the free arm: over the head while it comes down, then it points back at what he did
        P.update(armseq([(0, (58, 20, 0, 118, 0)), (STOP_H + 6, (58, 20, 0, 118, 0)), (STOP_H + 18, (20, 14, 0, 60, 0))] + ([(PT - 6, (20, 14, 0, 60, 0))] if BLAME[n] else []), f, free))
        if BLAME[n]:  # "he's the one": a finger comes up at him
            k = kf([(PT - 6, 0), (PT + 5, 1), (c["volcano"] + 6, 1)], f) if f < J1 else 0.0
            P = mix(P, {**P, **BLAME[n]}, k)
            P.update(fingers(free, **HANDS["point" if k > 0.3 and f < J1 else "relax"]))
        s = kf([(SNAP, 0), (STOP_H, sx * 10), (W_FACE, sx * 34), (PT - 8, sx * 34), (PT + 1, -sx * 40), (J2, -sx * 6), (W_OLD, 26), (c["honest"], 26), (c["honest"] + 9, -44), (TILE + 20, -44)], f)
        return look(P, nod=kf([(SNAP - 6, 14), (STOP_H + 8, 0)], f), side=s)

    def below(f):
        """Two kids under the eaves; then they look up."""
        P = both(stand(ch, UNDER[n], 16 if n == "boy" else -14, wide=1.1), (6, 12, 0, 20, 0), "relax")
        k = kf([(BANG + 2, 0), (W_KIDS - 2, 0.5), (W_KIDS + 10, 1)], f)
        P["hip_z"] = -0.1 * k
        P["spine"] = (-6 * k, 0, 0)
        P = mix(P, {**P, **arm("L", 92, 26, 0, 92), **arm("R", 88, 24, 0, 96)}, k)
        hands(P, "open" if k > 0.5 else "relax")
        return look(P, nod=-30 * k, side=kf([(BANG, 20 * sx), (BANG + 10, -20)], f))

    def with_mother(f):
        P = both(stand(ch, {"boy": (1.4, 7.1), "girl": (0.98, 7.6)}[n], -14 if n == "boy" else -6), (6, 12, 0, 18, 0), "relax")
        w = kf([(JOG + 9, 0), (JOG + 17, 1)], f)
        P = mix(P, {**P, **arm("L", 78, 24, 0, 24), **arm("R", 82, 20, 0, 18)}, w)
        hands(P, "open" if w > 0.4 else "relax")
        return look(P, nod=-8)

    def pose(f):
        if f == REF:
            return sat(ch)
        return breathe(acts(f, [(-99, on_arm, 0), (J1, below, 0), (J2, on_arm, 0), (B0, with_mother, 0)]), f, seed)

    def face(f):
        ch.act(f, mood=step([(0, "wide"), (W_FACE + 4, "sad" if n == "boy" else "angry"), (J1, "happy"), (BANG + 4, "wide"), (J2, "sad"), (B0, "happy"), (JOG + 8, "wide")], f), mouth=step([(0, "open"), (W_FACE, None), (W_KIDS, "open"), (J2, None), (JOG + 10, "open"), (JOG + 30, None)], f), blink=blinks(f, int(seed) + 3) if f > STOP_H else 0.0)
    return pose, face


boy_p, boy_f = kid(boy, 2.0)
girl_p, girl_f = kid(girl, 5.0)
for ch, p in ((fl, flash_pose), (boy, boy_p), (girl, girl_p)):  # first what the holds are solved on; then everything
    Animator(ch).bake(REF, REF, p)
under = lambda ch: (lambda f: on_bone(ch, "hips", (0, -0.02, 0.02), 0.0) + Vector((0, -0.09, -0.135)))
HOLD.update(solve(fl, REF, {"R": under(boy), "L": under(girl)}, 0.02))
Animator(fl).bake(REF, REF, flash_pose)
nape = lambda sx: (lambda f: on_bone(fl, "neck", (sx * 0.1, 0, 0), 0.0) + Vector((0, 0.075, 0.02)))
KHOLD["boy"] = solve(boy, REF, {"L": nape(-1)}, 0.02)
KHOLD["girl"] = solve(girl, REF, {"R": nape(1)}, 0.02)
for ch, sd, p in ((boy, "R", boy_p), (girl, "L", girl_p)):
    Animator(ch).bake(REF, REF, p)
    sx = 1 if sd == "L" else -1
    BLAME[ch.name] = solve(ch, REF, {sd: lambda f, sx=sx: Vector((LX + sx * 0.27, STOP_Y - 0.5, 1.335))}, 0.0)
for a, b in SPANS:
    Animator(fl).bake(a, b, flash_pose, flash_face)
    Animator(boy).bake(a, b, boy_p, boy_f)
    Animator(girl).bake(a, b, girl_p, girl_f)
loose = lambda f: 1.0 if f in SOONER or f >= B0 else 0.0
for ch in (boy, girl):
    ride(ch, fl, REF, ALL, free=loose)


# ------------------------------------------------------------------ the people of the town
def cushion_grip(ch, side, pose, f):
    sx = 1 if side == "L" else -1
    Animator(ch).bake(f, f, pose)
    return solve(ch, f, {side: lambda f: on_bone(ch, "head", (sx * ch.head_r * 1.5, 0.028 * ch.H, ch.head_r * 0.75), 1.0)}, 0.0)


def person(ch, L, seed, cushion=None, moods=((0, "wide"),), mouths=((0, None),), talk=None):
    """L: what they do, as for acts()."""
    grip = {}

    def pose(f):
        P = acts(f, L)
        if grip:
            P.update(grip); P.update(fingers(cushion, **HANDS["grip"]))
        return breathe(P, f, seed, 0.2 if f in SOONER and f < BANG else 1.0)
    if cushion:
        grip.update(cushion_grip(ch, cushion, pose, A0))
    for a, b in SPANS:
        Animator(ch).bake(a, b, pose, lambda f: ch.act(f, mood=step(moods, f), mouth=step(mouths, f), talk=talk(f) if talk else 0.0, blink=blinks(f, int(seed * 7) + 2)))


def go(ch, path, amp=24, lean=7, stride=0.5, nod=-2, side=0.0):
    def fn(f):
        w = walk(ch, path, f, stride=stride * ch.H / 1.7)
        return look(hands({**w, **walk_body(w, amp=amp, lean=lean)}, "relax"), nod=nod, side=side(f) if callable(side) else side)
    return fn


def still(ch, at, yaw, arms=(6, 12, 0, 20, 0), nod=0.0, side=0.0, shape="relax", wide=1.1, spine=2.0, hip=0.0):
    v = lambda x, f: x(f) if callable(x) else x

    def fn(f):
        P = both(stand(ch, at, yaw, wide=wide), arms, shape)
        P["hip_z"] = -v(hip, f)
        P["spine"] = (v(spine, f), 0, 0)
        return look(P, nod=v(nod, f), side=v(side, f))
    return fn


def duck(ch, at, yaw, t0, cover=("L", "R"), lag=0, shove=0.0, hold=14):
    """Something huge behind them: down, arms over the head, shoved a step."""
    t0 += lag

    def fn(f):
        k = kf([(t0, 0), (t0 + 6, 1), (t0 + 6 + hold, 1), (t0 + 20 + hold, 0.25)], f)
        d = shove * ease(clamp((f - t0) / 9))
        P = both(stand(ch, (at[0], at[1] - d), yaw, wide=1.25), (8, 14, 0, 24, 0), "relax")
        P["hip_z"] = -0.2 * ch.H * k
        P["spine"], P["chest"] = (32 * k, 0, 0), (8 * k, 0, 0)
        P = mix(P, {**P, **{k_: v_ for s in cover for k_, v_ in arm(s, 80, 31, 0, 101).items()}}, k)
        return look(P, nod=20 * k, side=kf([(t0 + hold, 0), (t0 + hold + 12, 40)], f))
    return fn


R1, R2 = HITS
tk = lambda a, b, seed: (lambda f: talk_amount(f, a, b, seed))
# the old man: he comes over with his finger up
E0 = J2 - 4


def e_tell(f):
    P = both(stand(elder, OLD_AT, yaw_to(OLD_AT, (LX, STOP_Y)), wide=1.15), {"L": (-10, 30, 30, 84, 0), "R": (70, 10, 0, 62, 0)}, {"L": "fist", "R": "point"})
    beat = math.sin((f - W_OLD) * 0.75)
    u = 1 - ease(clamp((f - c["honest"] + 2) / 10))
    P.update(armseq([(E0, (60, 14, 0, 80, 0)), (c["honest"] - 4, (72, 10, 0, 60, 0)), (c["honest"] + 8, (84, 64, 0, 14, 0))], f, "R"))  # at him; then at the roof
    fa = P["forearm.R"]
    P["forearm.R"] = (fa[0] + 15 * beat * u, fa[1], fa[2])
    P["spine"], P["chest"] = (12 * u + 2, -12 * (1 - u), 0), (4 * u + 2 * beat * u, -14 * (1 - u), 0)
    return look(P, nod=-14 * u - 4 + 4 * beat * u, side=-46 * (1 - u))


def e_stop(f):
    """Both hands up: don't!"""
    at = (0.62, 6.6)
    P = both(stand(elder, at, yaw_to(at, JAT), wide=1.2), (8, 14, 0, 26, 0), "relax")
    k = kf([(JOG + 7, 0), (JOG + 13, 1)], f)
    P = mix(P, {**P, **arm("L", 84, 18, 0, 16, -40), **arm("R", 80, 20, 0, 20, -40)}, k)
    P["spine"] = (10 * k, 0, 0)
    return look(hands(P, "open" if k > 0.3 else "relax"), nod=-4)


def stopper(ch, at, seed):
    def fn(f):
        P = both(stand(ch, at, yaw_to(at, JAT), wide=1.15), (6, 13, 0, 22, 0), "relax")
        t = JOG + 8 + 2 * seed % 5
        k = kf([(t, 0), (t + 6, 1)], f)
        P = mix(P, {**P, **arm("L", 86, 22, 0, 14, -40), **arm("R", 82, 20, 0, 18, -40)}, k)
        P["spine"] = (8 * k, 0, 0)
        return look(hands(P, "open" if k > 0.3 else "relax"), nod=-3)
    return fn


B_ = BANG
person(elder, [(-99, go(elder, [(0, (2.3, 20.0)), (R1 + 40, (2.25, 17.4))]), 0), (J1, still(elder, (1.7, 13.6), 20, side=-20), 0), (B_, duck(elder, (1.7, 13.6), 20, B_, lag=3, shove=0.3), 3), (E0, e_tell, 0), (B0, e_stop, 0)], 4.0,
       moods=((0, "wide"), (J1, "neutral"), (B_ + 2, "wide"), (E0, "angry"), (B0, "angry"), (JOG + 8, "wide")), mouths=((0, None), (JOG + 8, "shout"), (JOG + 34, None)),
       talk=lambda f: talk_amount(f, W_OLD - 4, c["honest"], 0.4))
person(mother, [(-99, go(mother, [(0, (-0.4, 19.4)), (R1 + 10, (0.25, 13.6))], amp=30, lean=12, stride=0.42), 0), (J1, still(mother, (-2.6, 14.9), 10, side=-18), 0), (B_, duck(mother, (-2.6, 14.9), 10, B_, lag=3), 3),
                (J2, go(mother, [(J2 - 4, (0.48, 8.75)), (J2 + 70, (0.42, 7.7))], amp=20, lean=9, stride=0.42), 0), (B0, stopper(mother, (1.95, 7.9), 3), 0)], 3.0, moods=((0, "wide"), (J1, "neutral"), (B_ + 2, "wide"), (J2, "sad"), (B0, "neutral"), (JOG + 8, "wide")))
person(baker, [(-99, go(baker, [(0, (0.2, 24.0)), (R1 - 2, (0.35, 16.2))], amp=26, lean=10, stride=0.6), 0), (R1, duck(baker, (0.35, 16.2), 0, R1, cover=("R",), hold=20), 4), (J1, still(baker, (0.75, 9.7), -18, side=24), 0), (B_, duck(baker, (0.75, 9.7), -18, B_, cover=("R",), shove=0.35), 3),
               (J2, still(baker, (1.75, 8.6), -30, side=14, nod=-4), 0), (B0, stopper(baker, (-1.7, 8.1), 1), 0)], 1.0, cushion="L", moods=((0, "wide"), (J1, "happy"), (B_ + 1, "wide"), (J2, "sad"), (B0, "neutral"), (JOG + 8, "wide")), mouths=((0, "open"), (J1, None), (B_, "open"), (B_ + 30, None), (JOG + 9, "open"), (JOG + 30, None)))
person(weaver, [(-99, go(weaver, [(0, (-0.5, 26.5)), (R1 + 26, (-0.55, 17.4))], amp=24, lean=9, stride=0.6), 0), (J1, still(weaver, (0.55, 17.6), 10, side=-10), 0), (B_, duck(weaver, (0.55, 17.6), 10, B_, cover=("L",), lag=-2, shove=0.3), 3),
                (J2, still(weaver, (1.25, 15.4), -4, side=16, nod=-2), 0), (B0, stopper(weaver, (0.12, 8.5), 2), 0), (W_UP - 5, still(weaver, (-2.0, 6.6), 170), 0)], 2.0, cushion="R", moods=((0, "wide"), (J1, "neutral"), (B_ + 1, "wide"), (J2, "sad"), (JOG + 8, "wide")))
BAL = (3.52, 11.4)  # on his balcony over the road
BZ = 3.048


def p_balcony(f):
    """He pushes the stones off his boards with both hands, looks up, and gets down."""
    P = stand(porter, BAL, -62, wide=1.2)
    P["feet"] = {s: (v[0], v[1], v[2] + BZ, *v[3:]) for s, v in P["feet"].items()}
    P["root"] = (*P["root"][:2], BZ, P["root"][3])
    sw = math.sin(f * 0.3)
    k = kf([(R2 - 8, 0), (R2 + 1, 1), (R2 + 30, 1)], f)
    P["spine"], P["chest"] = (22 - 4 * k, 8 * sw * (1 - k), 0), (8, 6 * sw * (1 - k), 0)
    P["hip_z"] = -0.1 - 0.24 * k
    P = mix(both(P, {"L": (102 + 9 * sw, 16, 0, 20, 0), "R": (98 + 9 * sw, 12, 0, 20, 0)}, "open"), {**P, **arm("L", 92, 34, 0, 96), **arm("R", 96, 32, 0, 94)}, k)
    return look(P, nod=kf([(R2 - 16, 12), (R2 - 6, -26), (R2 + 2, 20)], f), side=kf([(R2 - 16, 0), (R2 - 6, 26), (R2 + 2, 0)], f))


person(porter, [(-99, p_balcony, 0)], 5.0, moods=((0, "angry"), (R2 - 10, "wide"), (J1 + 60, "neutral"), (B_, "wide")))
person(folk["widow"], [(-99, go(folk["widow"], [(0, (-1.6, 22.0)), (R1 + 40, (-1.5, 18.0))], amp=16, lean=10, stride=0.4), 0), (J1, still(folk["widow"], (-1.7, 20.5), 14), 0), (B_, duck(folk["widow"], (-1.7, 20.5), 14, B_, lag=-4), 3), (J2, still(folk["widow"], (1.95, 9.9), -20), 0), (B0, stopper(folk["widow"], (0.95, 8.7), 4), 0)], 6.0, moods=((0, "sad"), (B_, "wide"), (J2, "sad"), (JOG + 8, "wide")))
person(folk["clerk"], [(-99, go(folk["clerk"], [(0, (1.1, 27.0)), (R1 + 20, (0.9, 18.6))], amp=28, lean=12, stride=0.62), 0), (J1, still(folk["clerk"], (1.55, 21.0), -10), 0), (B_, duck(folk["clerk"], (1.55, 21.0), -10, B_, lag=-4, shove=0.5), 3), (J2, still(folk["clerk"], (0.2, 15.8), 2), 0), (B0, stopper(folk["clerk"], (-0.75, 8.9), 5), 0), (W_UP - 5, still(folk["clerk"], (-2.7, 5.2), 170), 0)], 7.0, moods=((0, "wide"), (J1, "neutral"), (B_, "wide"), (J2, "neutral"), (JOG + 8, "wide")))
person(folk["maid"], [(-99, go(folk["maid"], [(0, (1.9, 24.6)), (R1 + 40, (1.75, 19.6))], amp=20, lean=10, stride=0.42), 0), (J1, still(folk["maid"], (-0.1, 24.0), 4), 0), (B_, duck(folk["maid"], (-0.1, 24.0), 4, B_, lag=-5, shove=0.4), 3), (J2, still(folk["maid"], (2.1, 16.4), -12), 0), (B0, still(folk["maid"], (2.1, 16.0), -12), 0), (W_UP - 5, still(folk["maid"], (2.7, 4.6), 170), 0)], 8.0, moods=((0, "wide"), (J1, "happy"), (B_, "wide"), (J2, "sad")))

# ------------------------------------------------------------------ the stones that come down all the time, on the story's clock
V = 0.24
spots = [(LX, y, 0.8) for y in [2 + 0.9 * k for k in range(33)]] + [(x, y, 0.6) for x in (-0.4, 0.4, 1.0) for y in (-2, -0.8, 0.4, 1.6, 2.8, 4.0, 5.2, 6.4)] + [(*OLD_AT, 0.5), (*UNDER["boy"], 0.5), (*UNDER["girl"], 0.5), (-0.6, 8.5, 0.8), (0.3, 8.6, 0.7)]
t0, t1 = min(sec(f) for f in ALL), max(sec(f) for f in ALL)
air = air_stones(M, int(t1 - t0) + 40, spots=spots, speed=V, per_m=34, y=(-4.0, 32.0), f0=A0, size=(0.04, 0.15))
air.animation_data_clear()
bake_by(air, ALL, lambda f: ((0, 0, -V * (sec(f) - t0)), (0, 0, 0), 1.0))

# ------------------------------------------------------------------ rocks from the mountain, big ones, each on its tail of smoke
dark_rock = kit.mat("po-lava", "#57493F", rough=0.9, noise=0.5, bump=0.8, scale=3.0)


def rock(name, hit, at, size, frm=(3.0, 26.0, 17.0), n=15, stays=True, seen=None):
    """A rock of `size` metres comes down out of the sky onto `at` at frame `hit` and buries itself."""
    at = Vector(at)
    o = street.stones(f"drop-{name}", 1, lambda i, R_: Vector(), (size, size), dark_rock, seed=name, squash=0.85)
    far = at + Vector(frm)
    a, b = seen or (hit - n - 2, 10 ** 6)

    def where(f):
        u = clamp((f - hit + n) / n)
        if not a <= f <= b:
            return far, (0, 0, 0), 1e-4
        bump = 0.1 * math.sin(math.pi * clamp((f - hit) / 8)) if f > hit else 0.0
        return far.lerp(at, u) + Vector((0, 0, bump)), (2.2 * u, 1.4 * u, 0), 1.0
    bake_by(o, ALL, where)
    for k in range(9):  # the tail
        t = hit - n + 2 + k * (n - 2) / 8
        p = far.lerp(at, clamp((t - hit + n) / n))
        q = puff(f"smoke-{name}{k}", size * (0.95 + 0.15 * (k % 3)), 800 + k, light="#A88866", dark="#4E382A")
        bake_by(q, [f for f in ALL if t - 2 < f < t + 34], lambda f, t=t, p=p: puff_at(q, f - t, p, 5, 4, 22, drift=(0.01, 0.02, 0.02)))
        key_tr(q, A0, scale=1e-4)
    for k in range(7):  # what it throws up
        q = puff(f"dust-{name}{k}", size * 1.1, 850 + k, light="#E4D6BC", dark="#9A8468")
        a_ = k * 0.9
        bake_by(q, [f for f in ALL if hit - 2 < f < hit + 44], lambda f, a_=a_: puff_at(q, f - hit, at + Vector((0.25 * math.cos(a_), 0.25 * math.sin(a_), 0.1)), 7, 6, 28, k=1.1, drift=(0.03 * math.cos(a_), 0.03 * math.sin(a_), 0.02)))
        key_tr(q, A0, scale=1e-4)


# one goes through the cart
HX, HY = 1.4, 11.6
rock("cart", R1, (HX, HY, 0.36), 0.85, seen=(R1 - 17, J1))
rock("walk", R1 - 14, (-2.95, 16.6, 0.5), 0.7, frm=(-1.5, 24.0, 17.0), seen=(R1 - 32, J1))
rock("awning", R1 + 15, (3.35, 18.2, 0.5), 0.75, frm=(1.0, 24.0, 17.0), seen=(R1 - 3, J1))
rock("near", R1 - 24, (-0.5, 21.5, 0.2), 0.5, frm=(-4.0, 22.0, 17.0), seen=(R1 - 42, J1))
rock("far", R1 + 30, (0.6, 25.0, 0.2), 0.55, frm=(2.0, 26.0, 18.0), seen=(R1 + 12, J1))
RX, RZ = 4.45, 4.1 + 0.12 + 0.42 * 0.55
rock("roof", R2, (RX, 7.3, RZ + 0.2), 0.75, frm=(-1.0, 24.0, 12.0), n=14, seen=(R2 - 16, J1 + 4))
rr = random.Random("cart")
broke = lambda f: R1 <= f < J1 or J2 <= f  # the cart is whole again when we go back a moment
for k, o in enumerate([o for o in list(bpy.data.objects) if o.name.startswith("cart")]):
    p0, r0 = o.location.copy(), tuple(o.rotation_euler)
    wheel = "wheel" in o.name
    d = Vector(((1 if p0.x > HX else -1) * (0.35 + 0.5 * rr.random()), -0.5 + 1.2 * rr.random(), 0))
    p1 = Vector((min(2.1, max(0.45, p0.x + d.x)), p0.y + d.y - (1.4 if wheel and k % 2 else 0), 0.12 if not wheel else 0.09))
    r1 = (r0[0] + 0.15, r0[1] + (0.12 if not wheel else 0.0), r0[2] + rr.random() - 0.5) if not wheel else (0.05, 0.08, 0.4)
    bake_by(o, ALL, lambda f, p0=p0, p1=p1, r0=r0, r1=r1: (*(flight(f - R1, 0, p0, p1, 15, r0, r1, hop=0.08) if broke(f) else (p0, r0)), 1.0))
for k in range(16):  # splinters
    o = kit.box((0, 0, 0), (0.05 + 0.05 * rr.random(), 0.04, 0.3 + 0.5 * rr.random()), M["wood"], bevel=0.008, name=f"drop-splinter{k}")
    a_, d = rr.random() * 6.28, 0.7 + 1.1 * rr.random()
    p1 = Vector((min(2.2, max(0.35, HX + d * math.cos(a_))), HY + 1.6 * d * math.sin(a_), 0.07))
    r1, n_ = (1.5 + 0.2 * rr.random(), 3 * rr.random(), 6 * rr.random()), 14 + int(10 * rr.random())
    bake_by(o, ALL, lambda f, p1=p1, r1=r1, n_=n_: (*flight(f - R1, 0, (HX, HY, 0.9), p1, n_, (0, 0, 0), r1, hop=0.06), 1.0 if broke(f) else 1e-4))
for k in range(14):  # tiles off the roof the other one lands on, down into the road
    o = kit.box((0, 0, 0), (0.3, 0.05, 0.22), M["tile"], bevel=0.01, name=f"drop-rooftile{k}")
    a_ = rr.random() * 6.28
    p0 = Vector((RX - 0.5 * rr.random(), 7.3 + 1.2 * (rr.random() - 0.5), RZ + 0.1))
    p1 = Vector((3.1 + 1.2 * rr.random() - 1.4 * (k % 2), 7.0 + 3.0 * (rr.random() - 0.5), 0.3 if k % 2 == 0 else 0.08))
    n_ = 24 + int(6 * rr.random())
    bake_by(o, ALL, lambda f, p0=p0, p1=p1, n_=n_, a_=a_: (*flight(f - R2, 0, p0, p1, n_, (0, 0.4, 0), (3 + a_, 2, a_), hop=0.05), 1.0 if R2 <= f < J1 + 30 else 1e-4))

# ------------------------------------------------------------------ the bang: a wall of dust up the street, and every roof jumps as it passes
WAVE = 3.2  # metres a frame
front_y = lambda t: 34.0 - WAVE * t
lag_of = lambda y: (34.0 - y) / WAVE - (34.0 - IN_Y1) / WAVE * 0.35  # it is heard (and cut to) when it reaches the middle of the street
jump = lambda t, k=0.2: k * abs(math.sin(t * 0.62)) * math.exp(-t / 9) if t > 0 else 0.0
BF = [f for f in ALL if f in SOONER and f >= BANG - 4]  # when it is seen
for i, (sx, y0, y1, h) in enumerate(street.HOUSES):
    if i == BRK:
        continue
    lg = lag_of((y0 + y1) / 2)
    for nm, k_ in ((f"load{i}", 1.0), (f"loadstones{i}", 1.25), (f"load{i}b", 1.0), (f"roof{i}", 0.35), (f"roof{i}b", 0.35)):
        o = bpy.data.objects.get(nm)
        if o:
            bake_by(o, ALL, lambda f, lg=lg, k_=k_, i=i: ((0, 0, (jump(f - BANG - lg) if f in SOONER else 0.07 * jump(f - JOG - 8, 1.0) if f >= B0 else 0.0) * k_ - (0.05 * ease(clamp((f - R2) / 3)) if i == 9 and R2 <= f < J1 else 0.0)), (0, 0, 0), 1.0))
    for k in range(4):  # dust out from under the eaves
        y = lerp(y0, y1, (k + 0.5) / 4)
        q = puff(f"dust-eave{i}-{k}", 0.28, 200 + 7 * i + k, light="#F0E2C6", dark="#A8906C")
        bake_by(q, BF, lambda f, y=y, lg=lg, k=k: puff_at(q, f - BANG - lg - k, (sx * 3.3, y, h - 0.2), 7, 6, 26, drift=(-sx * 0.03, -0.02, -0.015)))
        key_tr(q, A0, scale=1e-4)
    for k in range(6):  # and stones thrown off it
        y, t_ = lerp(y0, y1, rr.random()), lg + 2 + 8 * rr.random()
        if not 0 < y < 27:
            continue
        o = stone(f"drop-eave{i}-{k}", 0.12 + 0.14 * rr.random(), M["pumice"], f"e{i}{k}")
        p1, n_ = (sx * (2.75 - 0.6 * rr.random()), y - 0.5, 0.3 if rr.random() < 0.4 else 0.08), 25 + int(h)
        bake_by(o, ALL, lambda f, y=y, t_=t_, p1=p1, n_=n_: (*flight(f - BANG, t_, (sx * 3.45, y, h + 0.35), p1, n_, (0, 0, 0), (2, 1, 1), hop=0.07), 1.0 if f in SOONER and f >= BANG + t_ else 1e-4))
for k in range(26):  # the wall of dust itself, boiling, low in the road
    u = rr.random()
    x, z_, lag = (lerp(-3.4, -1.7, rr.random()) if k % 2 else lerp(0.4, 3.4, rr.random())), 0.2 + 1.3 * u * u, 3.5 * rr.random()
    q = puff(f"dust-wall{k}", 0.5 + 0.35 * rr.random(), 90 + k, light="#F4E8CE", dark="#A08A68")

    def wall(f, x=x, z_=z_, lag=lag, k=k):
        t = f - BANG + 8 - lag
        y = front_y(t)
        s_ = ease(clamp(t / 4)) * ease(clamp((y - IN_Y1 + 2.0) / 3))
        return (x, y, z_), (0.1 * t, 0.06 * t, 0.2 * k), max(1e-4, s_)
    bake_by(q, [f for f in ALL if f in SOONER and f >= BANG - 10], wall)
    key_tr(q, A0, scale=1e-4)
for o in [o for o in bpy.data.objects if o.name.startswith("amphora")]:  # the jars by the doors go over
    p0, r0 = o.location.copy(), tuple(o.rotation_euler)
    lg, way = lag_of(p0.y) + 2, 1 if p0.x < 0 else -1
    bake_by(o, ALL, lambda f, p0=p0, r0=r0, lg=lg, way=way: (p0 + Vector((way * 0.1, 0, 0.14)) * ease(clamp((sec(f) - lg) / 9)), (r0[0] + 1.42 * strike(clamp((sec(f) - lg) / 9)), r0[1], r0[2]), 1.0))

# ------------------------------------------------------------------ the roof that comes down
sx, hy0, hy1, hh = street.HOUSES[BRK]
R = random.Random("roof")
CRACK = 12  # (after the bang) it starts to give


def sag(t, mid, ta):
    """Before it lets go: it jumps, then sinks in the middle, more and more."""
    u = ease(clamp((t - CRACK) / max(1, LETGO - CRACK))) ** 1.5
    w = 1 - abs(2 * ((mid.y - hy0) / (hy1 - hy0)) - 1)
    return Vector((0.12 * u * (1 - ta), 0, jump(t - 4, 0.1) - (0.1 + 0.42 * w) * u * (0.5 + 0.5 * math.sin(math.pi * min(1, ta + 0.15)))))


SLABS, BEAMS = roof_fall(BRK)
for (o, ld, mid, ta, front), (tilt, dt, p1, r1, n_) in zip(PIECES, SLABS):
    s0, t0 = sag(LETGO, mid, ta), LETGO + dt

    def slab(f, mid=mid, ta=ta, t0=t0, p1=p1, r1=r1, n_=n_, s0=s0, tilt=tilt):
        t = sec(f)
        if t <= LETGO:
            g = ease(clamp((t - CRACK) / max(1, LETGO - CRACK)))
            return mid + sag(t, mid, ta), tuple(0.12 * g * a for a in tilt), 1.0
        p, r = flight(t, t0, mid + s0, p1, n_, tuple(0.12 * a for a in tilt), r1, hop=0.06)
        w = math.sin(math.pi * clamp((t - t0) / n_))  # they turn over as they come
        return p, tuple(a + 1.5 * w * b for a, b in zip(r, tilt)), 1.0
    bake_by(o, ALL, slab)
    bake_by(ld, ALL, lambda f, slab=slab, t0=t0: (*slab(f)[:2], max(1e-4, 1 - clamp((sec(f) - t0 - 3) / 7))))  # its load slides off it and comes apart (the loose stones below)
for (o, p0, r0), (dt, p1, r1) in zip(RAFTERS, BEAMS):
    t0 = LETGO + dt
    bake_by(o, ALL, lambda f, p0=p0, r0=r0, t0=t0, p1=p1, r1=r1: (*((lambda t: flight(t, t0, p0 + Vector((0, 0, jump(t - 4, 0.1) - 0.3 * ease(clamp((t - CRACK) / max(1, LETGO - CRACK))) ** 1.5)), p1, 27, r0, r1, hop=0.05))(sec(f))), 1.0))
wall_m = M["ochre"]
for k in range(11):  # lumps of the wall go with it
    o = street.stones(f"drop-wall{k}", 1, lambda i, r_: Vector(), (0.45, 0.8), wall_m, seed=f"wl{k}", squash=0.6)
    y = lerp(hy0 + 0.3, hy1 - 0.3, (k + R.random()) / 11)
    p0, p1, t0 = Vector((-3.75, y, hh - 0.1)), Vector((-0.9 - 2.1 * R.random(), y + 0.6 * (R.random() - 0.5), 0.2)), LETGO + 2 + 6 * R.random()
    r1 = (R.random(), R.random(), R.random())
    bake_by(o, ALL, lambda f, p0=p0, p1=p1, t0=t0, r1=r1: (*flight(sec(f), t0, p0, p1, 26, (0, 0, 0), r1, hop=0.05), 1.0 if sec(f) > LETGO + 1 else 1e-4))
for k in range(34):  # the stones that were on it, in loads
    y = lerp(hy0 + 0.3, hy1 - 0.3, R.random())
    o = street.stones(f"drop-load{k}", 14, lambda i, r_: Vector(((r_("x") - 0.5) * 1.1, (r_("y") - 0.5) * 1.1, 0.7 * r_("z"))), (0.09, 0.32), M["pumice"], seed=f"ld{k}")
    t0, q_ = LETGO + 1 + 9 * R.random(), R.random()
    p0, p1, r1, n_ = Vector((-3.7 - 1.5 * R.random(), y, hh + 0.7 + 0.5 * R.random())), Vector((0.3 - 3.2 * q_ ** 0.8, lerp(y, 12.0, 0.2), 0.08 + 0.3 * R.random())), (0.2, 0.3, R.random() * 3), 26 + 4 * R.random()
    bake_by(o, ALL, lambda f, p0=p0, p1=p1, t0=t0, r1=r1, n_=n_: (*flight(sec(f), t0, p0, p1, n_, (0, 0, 0), r1, hop=0.08), 1.0 if sec(f) > t0 + 1 else 1e-4))


mound = roof_heap(M)
bake_by(mound, ALL, lambda f: (lambda u: ((0, 0, -0.5 * (1 - u)), (0, 0, 0), 1.0 if u > 0 else 1e-4))(ease(clamp((sec(f) - LETGO - 22) / 9))))
for k in range(16):  # tiles and stones that come after him down the road
    o = kit.box((0, 0, 0), (0.3, 0.05, 0.2), M["tile"], bevel=0.01, name=f"drop-chase{k}") if k % 2 else stone(f"drop-chase{k}", 0.2 + 0.16 * R.random(), M["pumice"], f"ch{k}")
    s_ = -1 if k % 3 == 0 else 1
    p0, p1 = Vector((-1.8 + R.random() * 1.6, 10.2 + R.random(), 0.9)), Vector((LX + s_ * (0.95 + 0.8 * R.random()), STOP_Y + 0.6 + 4.2 * R.random(), 0.07))
    n_, r1 = 22 + 10 * R.random(), (1.57 * (k % 2), 3 + 3 * R.random(), 4 * R.random())
    bake_by(o, ALL, lambda f, p0=p0, p1=p1, n_=n_, r1=r1, k=k: (*flight(sec(f), LETGO + 24 + 0.4 * k, p0, p1, n_, (0, 0, 0), r1, hop=0.14), 1.0 if sec(f) > LETGO + 24 else 1e-4))
for k in range(24):  # the dust of it, rolling down the road after them and out of the door
    a_, d = R.random() * 6.28, R.random()
    p = Vector((-1.6 + 1.5 * d * math.cos(a_), 11.6 + 2.6 * d * math.sin(a_), 0.4 + 1.5 * R.random()))
    q = puff(f"dust-roof{k}", 0.7 + 0.5 * R.random(), 300 + k, light="#F2E4C8", dark="#A08A68")
    ta = LETGO + 25 + 9 * R.random()
    bake_by(q, [f for f in ALL if f < J1 or f >= J2], lambda f, p=p, ta=ta: puff_at(q, sec(f) - ta, p, 9, 10, 40, k=0.95, drift=((p.x + 1.6) * 0.012, -0.05 * R.random() - 0.035, 0.014)))
for k in range(6):  # and what hangs in the air while he runs out from under it
    p = Vector((-3.0 + 2.4 * R.random(), lerp(hy0, hy1, R.random()), 3.4 + 1.1 * R.random()))
    q = puff(f"dust-hang{k}", 0.22 + 0.14 * R.random(), 360 + k, light="#F6EAD2", dark="#B49C76")
    bake_by(q, [f for f in ALL if f < SNAP + 40], lambda f, p=p: puff_at(q, 6 + 0.06 * f + max(0, f - SNAP), p, 6, 10, 22))
    key_tr(q, SNAP + 41, scale=1e-4)

# it comes down on the lens: the join back to the present
CAM_K = Vector((-0.85, 9.2, 1.0))  # the camera before the kids
for k in range(9):
    u = k / 8
    p = CAM_K + Vector((-0.5, 0.95, 0.75)) + Vector((1.1 * (rr.random() - 0.5), 0.3 * (rr.random() - 0.5), 0.9 * (rr.random() - 0.5)))
    q = puff(f"dust-lens{k}", 0.62, 400 + k, light="#EADBBC", dark="#A08A68")
    bake_by(q, [f for f in ALL if J2 - 12 <= f < J2 + 16], lambda f, p=p, k=k: puff_at(q, f - J2 + 6, p if f < J2 else p - CAM_K + Vector((0.16, STOP_Y - 4.1, 1.45)), 7, 3, 9, k=1.35 if f < J2 else 0.9, drift=(0, 0, 0.004)))
    key_tr(q, A0, scale=1e-4); key_tr(q, J2 + 17, scale=1e-4)

# the last tile, behind them, at "a point"; and what one jogging step does to the next roof along
tile = kit.box((0, 0, 0), (0.34, 0.05, 0.46), M["tile"], bevel=0.015, name="drop-tile")
T_A, T_B = Vector((-3.1, 8.55, 5.3)), Vector((-1.75, 7.3, 0.08))
bake_by(tile, ALL, lambda f: (*flight(f, TILE - 24, T_A, T_B, 24, (0, 0.4, 0), (1.6, 5.0, 0.6), hop=0.12), 1.0 if f >= J2 else 1e-4))
for k in range(22):
    o = kit.box((0, 0, 0), (0.3, 0.05, 0.4), M["tile"], bevel=0.012, name=f"drop-jog{k}")
    y, q_ = 3.4 + 5.2 * rr.random(), rr.random()
    p0, p1 = Vector((3.35, y, 4.0)), Vector((3.0 - 1.1 * q_, y - 0.4 * rr.random(), 0.3 if q_ < 0.6 else 0.08))
    t_, r1 = JOG + 9 + int(14 * rr.random()), (1.57 + 0.2 * rr.random(), 3 * rr.random(), 5 * rr.random())
    bake_by(o, ALL, lambda f, p0=p0, p1=p1, t_=t_, r1=r1: (*flight(f, t_, p0, p1, 27, (0, -0.4, 0), r1, hop=0.07), 1.0 if f >= t_ else 1e-4))
for k in range(8):
    q = puff(f"dust-jog{k}", 0.4, 440 + k, light="#F0E2C6", dark="#A8906C")
    bake_by(q, [f for f in ALL if f >= B0], lambda f, k=k: puff_at(q, f - JOG - 32 - k, (2.5, 3.6 + 0.6 * k, 0.4), 8, 10, 30, drift=(-0.012, 0, 0.012)))
    key_tr(q, A0, scale=1e-4)

# his heels in the dust
for nm, a_, b_, yy in (("h", SNAP + 2, STOP_H, hook_y), ("i", IN1 - 14, IN1, in_y)):
    for k in range(12):
        t = round(lerp(a_, b_ - 2, k / 11))
        s_ = 1 if k % 2 else -1
        q = puff(f"dust-heel{nm}-{k}", 0.2 + 0.06 * (k % 3), 70 + k, light="#F0E2C6", dark="#A8906C")
        bake_by(q, [f for f in ALL if t - 2 <= f < t + 34], lambda f, t=t, s_=s_: puff_at(q, f - t, (LX + 0.17 * s_, yy(t) - 0.45, 0.07), 7, 4, 18, drift=(0.018 * s_, -0.012, 0.01)))
        key_tr(q, A0, scale=1e-4)

# ------------------------------------------------------------------ his lightning
at_xy = lambda f: flash_pose(f)["root"][:2]
bolts("zap", 8, ALL, at_xy, lambda f: keyed([(0, 1.0), (SNAP, 1.0), (SNAP + 8, 0.0)], f) if f < J1 else keyed([(J1, 1.0), (IN1 - 6, 1.0), (IN1 + 4, 0.0)], f), length=2.8)

# ------------------------------------------------------------------ the camera: it lands, holds while one thing happens, and whips on
L_ = LOOP_CAM
ride_ = lambda p, yy: (lambda f: (LX + p[0], yy(f) + p[1], p[2]))
PY = STOP_Y
take_a = [
    F(0, SNAP - 4, lambda f: (LX + L_["pos"][0], hook_y(f) + L_["pos"][1] + 0.45 * ease(clamp(f / SNAP)), L_["pos"][2]), ride_(L_["look"], hook_y), L_["lens"]),  # he comes out from under it at us, gaining on the camera
    F(SNAP + 10, W_FACE - 13, (-0.05, PY - 3.5, 0.95), (-0.95, PY + 2.0, 1.75), 23, vel=(0.004, -0.008, 0.002)),      # and it crashes behind him
    F(W_FACE, c["volcano"] - 7, (-0.55, PY - 2.35, 1.42), (-0.72, PY, 1.42), 24, vel=(-0.002, 0.004, 0)),                  # the three of them
    F(W_MTN, W_ROOF - 13, (0.05, 6.5, 2.7), (-0.1, 24.0, 5.6), 22, vel=(0.003, 0.02, 0.004), via=(0.9, 0, 0.5), foc=(0.6, 15, 1)),  # the mountain, the street, the rocks
    F(W_ROOF, c["showed"] - 9, (1.2, 1.2, 5.75), (4.05, 9.6, 4.3), 24, vel=(0.006, 0.016, -0.002), via=(0, 0, 1.2)),      # along the roofs
    F(W_GATE, BANG - 8, (0.35, IN_Y1 - 3.0, 0.85), (-0.62, IN_Y1 + 2.0, 1.75), 23, vel=(0, -0.004, 0.002), via=(-0.6, 0, 1.0)),  # a moment before: he comes in
    F(BANG + 2, W_KIDS - 12, (0.4, IN_Y1 - 3.5, 1.3), (-0.5, IN_Y1 + 3.0, 2.3), 22, vel=(0, -0.012, 0.004)),             # the bang
    F(W_KIDS, J2 - 14, tuple(CAM_K), (-2.0, 12.0, 2.05), 23, vel=(0, 0.012, 0), via=(0.7, 0, 0.5)),                        # two kids, and the roof over them
    F(J2 - 6, J2 - 1, tuple(CAM_K), (-2.4, 11.4, 3.5), 22),                                                              # it comes down on us
    F(J2, J2, (0.16, PY - 4.1, 1.45), (-0.02, PY, 1.38), 22),
    F(W_OLD, c["honest"] - 7, (0.16, PY - 4.2, 1.35), (-0.02, PY, 1.3), 22, vel=(0.004, 0.011, 0.0005), lvel=(0.0017, 0, 0.0015)),                         # the old man
    F(c["honest"] + 5, c["comics"] - 10, (0.75, PY - 3.9, 1.0), (-0.45, PY + 1.6, 1.8), 21, vel=(-0.002, 0.002, 0), via=(0.1, 0, 0)),  # and what he is pointing at
    F(CITY0 + WHIP + 2, CITY0 + WHIP + 2, (0.25, PY - 2.6, 1.7), (-0.2, PY + 8.0, 22.0), 24),                             # up into the sky
]
take_c = [
    F(B0 - 1, B0 + 1, (0.35, 1.2, 1.7), (-0.2, 9.0, 22.0), 24),                                                           # down out of it
    F(B0 + 12, JOG + 10, (0.2, JAT[1] - 3.5, 0.95), (-0.42, JAT[1] + 1.0, 1.25), 23, vel=(0, 0.004, 0)),                      # he sets off
    F(JOG + 21, W_UP - 12, (-0.25, JAT[1] - 4.3, 1.1), (0.45, JAT[1] + 1.2, 1.95), 22, vel=(0.002, 0.004, 0)),               # the roof beside him, everybody: stop!
    F(W_UP + 2, B1 + 4, *S.setdefault("dawn_at", ((0.6, 4.9, 2.3), (-0.9, 24.6, 7.6), 24)), vel=(-0.002, 0.02, 0), lvel=(0, 0.02, 0), via=(0.5, 0, 0.8)),
]
for q, (a, b) in ((take_a, (A0, A1)), (take_c, (B0, B1))):
    print("FRAMINGS", [(k["a"], k["b"]) for k in q])
S["watch"] = lambda f: Vector((*at_xy(f), 1.5)) if (f < c["volcano"] - 8 or W_GATE + 6 < f < W_KIDS - 13 or W_OLD < f < c["comics"] - 8 or B0 + 14 < f < W_UP - 12) else None
Whip(S["cam"], [take_a, take_c], fstop=4.0, shakes=[(SNAP + 18, 1.0), (R1, 0.7), (R2, 1.0), (BANG, 1.6), (JOG + 9, 0.5)]).bake(SPANS)
print("CLOCK letgo", LETGO, "hook", sec(0), sec(SNAP), "stop y", STOP_Y)
