# The two Oa takes of the Hal Jordan Short (run by build.py), both in front of the Central Battery.
# Take a (the hook): Hal has a beaten Lantern on his knees, the man's ring hand dragged up between them, and tears the
#   ring off it. He holds it up, then both fists, a ring on every finger; his eyes go to the ring (the join to the crater).
# Take c, ONE take: he flies in and lands, points at the Guardian. Kilowog charges and swings; Hal ducks it and lands
#   an uppercut on his jaw; Kilowog staggers and goes down on his back. Tomar-Tu gets both hands on Hal's arm; a giant
#   fist of light comes down on his back and puts him on his knees. Hal turns to the battery and drains it into his
#   fists: the window goes dark, the Guardian sinks. He turns back to us, looking at his rings; in the dark window
#   behind him a yellow thing pushes its head and claws out and cannot get further. His eyes go yellow. Last, he takes
#   the kneeling Lantern's wrist again: the first frame.
import math, os, re, sys
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE]
import halcommon as H
from halcommon import C as c, seq, carried, both, breathe, beam, key_tr, glow_key, color_key, energy_key, join, kneel
import kit
import cast_hal as G
import oa
from cast_arms import _key_vis
from cast3d import arm, fingers, HANDS, stand, walk, walk_body, keyed, ease, back, Animator, turn, blinks, lerp, clamp, armkeys, ellipse2d
from v4common import step, pulse, yaw_to, on_bone, contacts, surf, Glide, talk_amount, mix

oa.build()
G.C.RIM = ("#8CFFB8", (0.0, 1.0, 0.45), 0.55)  # the battery behind them: a green edge of light on every body
hal, tm, kw, gd = G.Hal(), G.TomarTu(), G.Kilowog(), G.Guardian()
mon, _ = G.parallax()
yellow = [o for s in "LR" for o in (lambda r: r if isinstance(r, (list, tuple)) else [r])(hal.draw(f"yiris{s}", f"pupil{s}", ellipse2d(0, -0.001, 0.0158, 0.0158, 16), "#FFD21E", 1.0, off=0.005))]
A0, A1 = H.span("a")
C0, C1 = H.span("c")
lin = lambda t: clamp(t)
IN_A = lambda f: f < 400

# ------------------------------------------------------------------ marks
HA, TA = (-0.4, 2.6), (0.42, 2.6)       # Hal; the Lantern on his knees in front of him
K0, K1, K2 = (4.6, 2.4), (0.62, 2.6), (1.35, 2.9)  # Kilowog: waiting, where he swings, where he staggers to
T0, GC = (5.3, 3.9), (3.9, 4.6)
YK = -70                                 # Kilowog turns as he staggers: he goes down away from us, his face our way         # Tomar-Tu waiting; the Guardian (he hovers)
LENS = Vector((0.0, 6.15, 4.65))        # the battery's window
M_IN, M_OUT = Vector((0.0, 9.6, 4.0)), Vector((0.0, 7.5, 4.0))  # the thing inside it: hidden; its head and claws out

# take a
OFF = c["took"] - 3          # the ring comes off his finger
UP1, UP2 = c["ring"], c["every"]
LOOK = c["stop"] - 8         # his eyes go to the ring: the join pose
# take c
J = C0
LAND = c["word"] - 8
PT = c["word"] - 3           # he points at the Guardian
RUN0, RUN1 = c["word"] - 1, c["beat"] - 11
SW0, HIT = c["beat"] - 13, c["beat"] - 2
FALL0, FALL1 = c["beat"] + 13, c["beat"] + 27
TR0, TR1 = c["beat"] + 3, c["beat"] + 19     # Tomar-Tu runs in
GR0, GR1 = TR1, c["sent"] - 9                # his hands on Hal's arm
F0, F1, F2, F3 = c["sent"] - 16, c["sent"] - 10, c["sent"] - 5, c["sent"] - 1  # the fist forms, starts down, lands, lets go
F4 = c["sent"] + 6
TB0, TB1 = c["drained"] - 7, c["drained"] + 7  # he turns to the battery
DR0, DR1 = c["battery"] - 8, c["monster"] - 6  # the light runs out of it into him
TF0, TF1 = c["monster"] - 3, c["monster"] + 13  # he turns back to us
MO0, MO1 = c["fear"] - 4, c["fear"] + 10       # the thing comes out of the dark
HEAD = c["head"]
TE0, TE1 = c["ask"] - 12, c["ask"] + 4         # he turns to the man on his knees
E0, E1 = c["monster2"] + 2, c["end"] - 6       # he takes the wrist again: frame 0

PINCH = dict(c=0.9, s=0.0, p=0.5, t=0.05)
A_SHOW = (38, 42, -10, 102, 0)    # the ring he took, held up beside his face
A_UP = (40, 18, 10, 106, 0)        # a fist held up before him, clear of his face
A_FISTS = (38, 15, 10, 112, 0)    # both fists up before his chest: he looks at his rings
A_GUARD = (30, 12, 0, 70, 0)


def hover(P, h):
    r = P["root"]
    P["root"] = (r[0], r[1], r[2] + h) + tuple(r[3:])
    P["feet"] = {s: (v[0], v[1], v[2] + h) + tuple(v[3:]) for s, v in P["feet"].items()}
    return P


# ------------------------------------------------------------------ Hal
def h_hook(f):
    """The first frame, and the last: he has the man's ring hand up between them and pulls at the ring."""
    tug = math.sin(f * 0.55) * (0.4 + 0.6 * abs(math.sin(f * 0.13)))
    P = stand(hal, HA, 90, wide=1.25, step=-0.16)
    P.update(arm("L", 60, 40, 0, 80, 0)); P.update(arm("R", 70, 60, 0, 100, 0))  # both elbows out: his arms come at the hand from the sides, clear of his chest
    P.update(fingers("L", **HANDS["grip"])); P.update(fingers("R", **PINCH))  # one hand round the man's wrist, the other's finger and thumb on his ring
    P["spine"], P["chest"], P["neck"], P["head"] = (7 - 3 * tug, 0, 0), (2, 0, 0), (-2, 0, 0), (-4, 0, 0)
    return P


def h_have(f):
    """It is off. He holds it up, then both fists: a ring on every finger."""
    P = stand(hal, HA, 90, wide=1.15)
    P.update(armkeys([(OFF - 1, (84, 16, 0, 70, 0)), (OFF + 5, (50, 18, 0, 100, 0)), (UP1 + 5, A_SHOW), (UP2 - 6, A_SHOW), (UP2 + 4, A_UP), (LOOK, A_UP)], f, "R"))
    P.update(armkeys([(OFF + 4, (78, 4, 0, 55, 0)), (OFF + 12, (6, 16, 0, 30, 0)), (UP2 - 4, (6, 16, 0, 30, 0)), (UP2 + 4, A_UP), (LOOK, A_UP)], f, "L"))
    P.update(fingers("R", **(PINCH if f < UP2 - 5 else HANDS["fist"]))); P.update(fingers("L", **HANDS["grip" if f < OFF + 8 else "fist"]))
    lean = keyed([(OFF - 2, 5), (OFF + 3, -9), (UP1 + 6, -3), (UP2 + 4, -6)], f, back)
    look = keyed([(OFF, -4), (UP1 + 4, 2), (UP2 - 6, 2), (UP2 + 8, -2)], f)
    side = keyed([(OFF + 2, 0), (UP1 + 5, -16), (UP2 - 6, -16), (UP2 + 4, 0)], f)  # his eyes on the ring in his fingers
    P["spine"], P["neck"], P["head"] = (lean, 0, 0), (look * 0.4, side * 0.4, 0), (look * 0.6, side * 0.6 - 8 * pulse(f, UP2 + 14, 4, 10, 6), 0)
    return P


def h_ringlook(f):
    P = turn(hal, HA, 90, 60, LOOK, LOOK + 10, f) if f < LOOK + 10 else stand(hal, HA, 60, wide=1.05)
    return H.ring_look(P)


def flyc(f):
    """His hips coming in over Oa: level at one speed (the join), then down to his mark."""
    x = keyed([(J - 2, -9.4), (LAND, HA[0] - 0.05)], f, lin)
    z = keyed([(J + 12, 5.0), (LAND, hal.hip_z - 0.3)], f, ease)
    return Vector((x, HA[1], z))


def h_fly(f):
    u = keyed([(LAND - 11, 0.0), (LAND, 1.0)], f, ease)  # he comes upright to land
    P = carried(hal, flyc(f), 90, lerp(76, 12, u), tuck=lerp(0.05, 0.45, u), split=0.25 * (1 - u), wide=1.0 + 0.2 * u)
    P.update(arm("R", lerp(165, 40, u), 6 + 14 * u, 0, lerp(4, 60, u), 0)); P.update(arm("L", lerp(-12, 30, u), 10 + 12 * u, 0, lerp(12, 60, u), 0))
    P.update(fingers("R", **HANDS["fist"])); P.update(fingers("L", **HANDS["fist"]))
    P["spine"], P["neck"], P["head"] = (-8 * (1 - u), 0, 0), (-18 * (1 - u), 0, 0), (-26 * (1 - u), 0, 0)
    return P


def h_land(f):
    P = stand(hal, HA, 90, wide=1.2)
    sink = keyed([(LAND, 0.3), (LAND + 3, 0.36), (LAND + 9, 0.0)], f)
    P["hip_z"] = -sink
    P["spine"] = (40 * sink, 0, 0)
    P.update(armkeys([(LAND, (30, 26, 0, 60, 0)), (PT - 2, (10, 14, 0, 30, 0)), (PT + 4, (86, 24, 0, 8, 0)), (RUN1 - 8, (86, 24, 0, 8, 0)), (RUN1 - 2, (48, 10, 0, 104, 0))], f, "L"))  # he points at the Guardian
    P.update(armkeys([(LAND, (30, 26, 0, 60, 0)), (PT, (6, 12, 0, 24, 0)), (RUN1 - 8, (6, 12, 0, 24, 0)), (RUN1 - 2, (40, 10, 0, 110, 0))], f, "R"))
    P.update(fingers("L", **HANDS["point" if PT - 1 <= f < RUN1 - 6 else "fist"])); P.update(fingers("R", **HANDS["fist"]))
    P["neck"], P["head"] = (0, 6, 0), (-3, 10, 0)
    return P


def h_punch(f):
    """He ducks the swing and comes up under it: his fist on the big man's jaw."""
    P = stand(hal, HA, 90, wide=1.3, step=-0.18)
    d = keyed([(SW0, 0.0), (SW0 + 5, 1.0), (HIT - 4, 1.0), (HIT, -0.15), (HIT + 10, 0.0)], f)
    P["hip_z"] = -0.4 * max(d, 0)
    P["spine"], P["chest"] = (36 * d, 0, 0), (8 * d, 0, 0)
    P.update(armkeys([(SW0, (40, 10, 0, 110, 0)), (HIT - 5, (-30, 16, 0, 112, 0)), (HIT, (118, 4, 0, 58, 0)), (HIT + 4, (130, 8, 0, 50, 0)), (TR1, (62, 10, 0, 86, 0))], f, "R"))
    P.update(armkeys([(SW0, (48, 10, 0, 104, 0)), (SW0 + 5, (6, 18, 0, 60, 0)), (HIT, (-14, 20, 0, 26, 0)), (TR1, (20, 14, 0, 60, 0))], f, "L"))  # his other arm down and back, out of the swing's way
    P.update(fingers("R", **HANDS["fist"])); P.update(fingers("L", **HANDS["fist"]))
    nod = keyed([(SW0, 0), (SW0 + 5, -14), (HIT, -16), (HIT + 12, 4)], f)
    P["neck"], P["head"] = (nod * 0.4, 0, 0), (nod * 0.6, 0, 0)
    return P


def h_held(f):
    """The other one has his arm. His free fist goes up; a fist of light comes down."""
    P = stand(hal, HA, 90, wide=1.25)
    shake = 3 * math.sin(f * 1.4) * clamp((f - GR0) / 3) * clamp((GR1 + 2 - f) / 3)
    P.update(armkeys([(GR0 - 2, (62, 10, 0, 86, 0)), (GR0 + 4, (56, 8, 0, 80, 0)), (F3, (56, 8, 0, 80, 0)), (F4, (8, 14, 0, 30, 0))], f, "R"))
    P.update(armkeys([(F0 - 6, (20, 14, 0, 60, 0)), (F0, (158, 14, 0, 22, 0)), (F1, (166, 12, 0, 14, 0)), (F2, (50, 26, 0, 84, 0)), (F3, (50, 26, 0, 84, 0)), (F4 + 4, (8, 14, 0, 30, 0))], f, "L"))
    P.update(fingers("R", **HANDS["fist"])); P.update(fingers("L", **HANDS["fist"]))
    up = keyed([(GR0, 4), (F0, -16), (F1, -22), (F2 + 2, 16), (F4, 14)], f)
    P["spine"], P["neck"], P["head"] = (keyed([(F1, -4), (F2, 10), (F4, 3)], f, back) + shake, 0, 0), (up * 0.4, 0, 0), (up * 0.6, 0, 0)
    return P


def h_drain(f):
    P = turn(hal, HA, 90, 180, TB0, TB1, f) if f < TB1 else stand(hal, HA, 180, wide=1.3)
    a = (136 + 2 * math.sin(f * 0.9), 20, 0, 12, 0)
    low = (8, 14, 0, 30, 0)  # his arms stay down while he turns past the man on his knees
    P.update(armkeys([(TB0, low), (TB1 - 2, low), (TB1 + 6, (40, 20, 0, 60, 0)), (DR0 - 6, a), (DR1, a)], f, "R")); P.update(armkeys([(TB0, low), (TB1 - 2, low), (TB1 + 6, (40, 20, 0, 60, 0)), (DR0 - 4, a), (DR1, a)], f, "L"))
    P.update(fingers("R", **HANDS["fist"])); P.update(fingers("L", **HANDS["fist"]))
    k = keyed([(TB1, 0.0), (DR0, 1.0)], f)
    tr = 1.2 * math.sin(f * 2.1) * clamp((f - DR0) / 8)
    P["spine"], P["neck"], P["head"] = (-9 * k + tr, 0, 0), (-10 * k, 0, 0), (-16 * k, 0, 0)
    return P


def h_mine(f):
    """Back to us, his fists full of rings; he does not see what is behind him."""
    P = turn(hal, HA, 180, 12, TF0, TF1, f) if f < TF1 else stand(hal, HA, 12, wide=1.1)
    low = keyed([(HEAD - 14, 0.0), (HEAD - 4, 1.0)], f)  # his fists sink as his eyes change: nothing between his face and us
    both(P, (lerp(A_FISTS[0] + 3 * math.sin(f * 0.12), 16, low), lerp(A_FISTS[1], 14, low), 10 * (1 - low), lerp(A_FISTS[3], 56, low), 0), "fist")
    look = keyed([(TF0, -10), (TF1, 16), (HEAD - 10, 16), (HEAD + 2, -5)], f)   # down at his rings; at "his head", up at us
    P["spine"], P["neck"], P["head"] = (2, 0, 0), (look * 0.4, 0, 3 * math.sin(f * 0.07)), (look * 0.6, 0, 0)
    return P


def h_back(f):
    P = turn(hal, HA, 12, 90, TE0, TE1, f) if f < TE1 else stand(hal, HA, 90, wide=1.15)
    both(P, (10, 12, 0, 30, 0), "fist")
    P["neck"], P["head"] = (6, 0, 0), (12, 0, 0)  # down at the man on his knees
    return P


def hal_pose(f):
    if IN_A(f):
        P = seq(f, [(-99, h_hook, 0), (OFF - 1, h_have, 4), (LOOK, h_ringlook, 8)])
        return breathe(P, f, 0.0)
    P = seq(f, [(-99, h_fly, 0), (LAND, h_land, 3), (SW0, h_punch, 4), (GR0 - 2, h_held, 4), (TB0, h_drain, 5), (TF0, h_mine, 6), (TE0, h_back, 6), (E0, lambda g: h_hook(0), E1 - E0)])
    return breathe(P, f, 0.0, 0.0 if f < LAND else 1.0)


def hal_face(f):
    if IN_A(f):
        mood = step([(0, "angry"), (UP1, "smirk"), (LOOK + 4, "sad")], f)
        hal.act(f, rings=4 if f < UP2 - 5 else 5, mood=mood, mouth="grit" if f < OFF + 4 else None, blink=blinks(f, 5))
    else:
        mood = step([(0, "angry"), (DR1 + 4, "smirk"), (HEAD, "wide"), (HEAD + 12, "smirk"), (TE0, "angry")], f)
        mouth = "grit" if f < LAND or SW0 <= f < HIT + 8 or F0 <= f < F3 or f >= E0 else "shout" if DR0 <= f < DR1 else "line" if HEAD <= f < HEAD + 12 else None
        hal.act(f, rings=5 if f < DR0 else 8 if f < E0 else 4, mood=mood, mouth=mouth, blink=0.0 if HEAD - 4 <= f < HEAD + 30 else blinks(f, 5), wide=pulse(f, HEAD, 3, 10, 8))
    _key_vis(yellow, f, HEAD <= f < c["monster2"] + 3)  # what was in his head, in his eyes


Animator(hal).bake(A0, C1, hal_pose, hal_face)


# ------------------------------------------------------------------ Tomar-Tu
T_IN = 38  # with the arm raised past level, a positive angle here swings it IN
def t_hook(f):
    tug = math.sin(f * 0.55) * (0.4 + 0.6 * abs(math.sin(f * 0.13)))
    P = kneel(tm, TA, -90, sit=0.15)
    P.update(arm("L", 124 + 3 * tug, T_IN, 0, 68 + 9 * tug, 0)); P.update(arm("R", 56, 4, 0, 34, 0))  # his hand up on the line between them
    P.update(fingers("L", c=0.85, s=0.0, p=1.0, t=0.2));  # the ring finger pulled out straight, the rest shut
    pass; P.update(fingers("R", **HANDS["fist"]))  # his ring hand open and limp in Hal's grip; his free fist against Hal's belt
    P["spine"], P["neck"], P["head"] = (12 + 2 * tug, 0, 0), (-8, 0, 0), (-16, 0, 0)
    return P


def t_slump(f):
    P = kneel(tm, TA, -90, sit=1.0)
    both(P, (-8, 8, 0, 60, 0), "relax")
    P["spine"], P["chest"], P["neck"], P["head"] = (5, 0, 0), (3, 0, 0), (8, 0, 0), (20, 0, 0)
    return P


def t_wait(f):
    P = stand(tm, T0, yaw_to(T0, HA))
    both(P, A_GUARD, "fist")
    up = keyed([(J, -22), (LAND, 0)], f)
    P["neck"], P["head"] = (up * 0.4, 0, 0), (up * 0.6, 0, 0)
    return P


def t_run(f):
    w = walk(tm, [(TR0, T0), (TR0 + 8, (2.6, 2.3)), (TR1 - 3, (1.2, 2.2)), (TR1, TA)], f, step_frames=7, stride=1.05)
    return {**w, **walk_body(w, amp=38, lean=16)}


def t_grab(f):
    P = stand(tm, TA, -90, wide=1.2, step=0.15)
    both(P, (72, 30, 0, 60, 0), "relax")  # elbows out: his forearms come round his chest, not through it
    P.update(fingers("L", **HANDS["grip"])); P.update(fingers("R", **HANDS["grip"]))
    hit = keyed([(F2 - 2, 0.0), (F2 + 1, 1.0)], f)
    P["hip_z"] = -0.3 * hit
    P["spine"], P["chest"], P["neck"], P["head"] = (10 + 22 * hit, 0, 0), (6 * hit, 0, 0), (0, 0, 0), (-10 + 18 * hit, 0, 0)
    return P


def tm_pose(f):
    if IN_A(f):
        return breathe(seq(f, [(-99, t_hook, 0), (OFF + 5, t_slump, 12)]), f, 2.1)
    return breathe(seq(f, [(-99, t_wait, 0), (TR0, t_run, 3), (TR1 - 1, t_grab, 4), (F2 + 1, t_slump, 8), (E0 + 2, lambda g: t_hook(0), E1 - E0 - 2)]), f, 2.1)


def tm_face(f):
    hurt = OFF <= f < 400 or F2 <= f < E0
    tm.act(f, ring=400 < f < E0,  # in the hook his ring is already at the end of his finger, in Hal's finger and thumb
            mood="sad" if hurt else "angry", blink=1.0 if F2 + 2 <= f < F2 + 14 else blinks(f, 31), wide=pulse(f, OFF, 2, 6, 6) + pulse(f, F1 + 2, 2, 3, 3))


Animator(tm).bake(A0, C1, tm_pose, tm_face)


# ------------------------------------------------------------------ Kilowog
BK = Vector((-math.sin(math.radians(YK)), math.cos(math.radians(YK)), 0.0))  # the way he falls: straight back


def k_down(f, u=1.0):
    a = math.radians(90 * u)
    hip = Vector((K2[0], K2[1], 0.0)) + BK * 1.1 * math.sin(a)
    hip.z = max(0.3, kw.hip_z * math.cos(a))
    P = carried(kw, hip, YK, -90 * u, tuck=0.12 * u, wide=1.3)
    lift = keyed([(F4 + 6, 0), (F4 + 16, 1), (TB1 + 6, 1), (TB1 + 16, 0)], f) if not IN_A(f) else keyed([(8, 0), (22, 1), (OFF, 1), (OFF + 12, 0)], f)  # he tries to get up, and cannot
    P.update(arm("L", 10 + 50 * lift, 62 - 30 * lift, 0, 24, 0)); P.update(arm("R", 8, 20, 0, 22, 0))
    P.update(fingers("L", **HANDS["open" if lift > 0.3 else "relax"])); P.update(fingers("R", **HANDS["relax"]))
    P["spine"], P["neck"], P["head"] = (14 * lift * u, 0, 0), (16 * lift * u, 0, 0), (22 * lift * u, 0, 0)
    return P


def k_wait(f):
    P = stand(kw, K0, yaw_to(K0, HA), wide=1.2)
    both(P, A_GUARD, "fist")
    up = keyed([(J, -22), (LAND, 0)], f)
    P["neck"], P["head"] = (up * 0.4, 0, 0), (up * 0.6, 0, 0)
    return P


def k_run(f):
    w = walk(kw, [(RUN0, K0), (RUN1, K1)], f, step_frames=7, stride=1.25)
    return {**w, **walk_body(w, amp=40, lean=18)}


def k_swing(f):
    at = (keyed([(HIT + 2, K1[0]), (FALL0, K2[0])], f), keyed([(HIT + 2, K1[1]), (FALL0, K2[1])], f))  # the blow walks him back
    P = stand(kw, at, lerp(-90, YK, ease(clamp((f - HIT - 2) / (FALL0 - HIT - 2)))), wide=1.35, step=-0.3 if f < HIT + 3 else 0.25)
    P.update(armkeys([(SW0 - 2, A_GUARD), (SW0 + 3, (-44, 42, 0, 104, 0)), (SW0 + 8, (88, 36, 0, 28, 0)), (HIT, (78, 42, 0, 30, 0)), (HIT + 6, (50, 56, 0, 30, 0))], f, "R"))  # a big right hand: it goes over him
    P.update(armkeys([(SW0 - 2, A_GUARD), (HIT, (24, 18, 0, 80, 0)), (HIT + 6, (44, 60, 0, 30, 0))], f, "L"))
    P.update(fingers("R", **HANDS["fist" if f < HIT + 3 else "open"])); P.update(fingers("L", **HANDS["fist" if f < HIT + 3 else "open"]))
    snap = keyed([(HIT + 1, 0.0), (HIT + 7, 1.0), (FALL0, 0.7)], f, ease)  # his head goes back AFTER the fist is on it
    lean = keyed([(SW0, 6), (SW0 + 8, 30), (HIT - 1, 33)], f)  # the miss carries him over: his jaw comes down to the fist
    P["spine"], P["chest"], P["neck"], P["head"] = (lean * (1 - snap) - 22 * snap, 0, 0), (lean * 0.25 * (1 - snap) - 12 * snap, 0, 0), (-10 * (1 - snap) - 16 * snap, 0, 0), (-12 * (1 - snap) - 40 * snap, 0, 0)  # his chin up at us even as he swings
    return P


def kw_pose(f):
    if IN_A(f):
        return breathe(k_down(f), f, 4.0, 0.5)
    return breathe(seq(f, [(-99, k_wait, 0), (RUN0, k_run, 3), (RUN1 - 1, k_swing, 3), (FALL0, lambda g: k_down(g, ease(clamp((g - FALL0) / (FALL1 - FALL0)))), 5)]), f, 4.0, 0.5 if f > FALL1 else 1.0)


def kw_face(f):
    out = IN_A(f) or f >= HIT
    kw.act(f, ring=not IN_A(f), mood="sad" if out else "angry", mouth="grit" if RUN0 <= f < HIT else "open" if HIT <= f < FALL1 else None,
           blink=1.0 if HIT <= f < HIT + 6 or FALL1 <= f < FALL1 + 16 else blinks(f, 41))


Animator(kw).bake(A0, C1, kw_pose, kw_face)


# ------------------------------------------------------------------ the Guardian
def gd_pose(f):
    P = stand(gd, GC, yaw_to(GC, HA))
    if IN_A(f):
        stop = keyed([(6, 0), (20, 1), (OFF, 1), (OFF + 10, 0.2)], f)
        P.update(arm("R", 70 * stop, 10, 0, 20 + 20 * (1 - stop), -40 * stop)); P.update(arm("L", 20 * stop, 12, 0, 30, 0))
        P.update(fingers("R", **HANDS["open"])); P.update(fingers("L", **HANDS["relax"]))
        P["spine"] = (-6 * pulse(f, OFF, 3, 10, 10), 0, 0)
        return hover(breathe(P, f, 6.0), 0.5 + 0.03 * math.sin(f * 0.11))
    send = keyed([(PT + 1, 0), (PT + 6, 1), (RUN1, 1), (RUN1 + 8, 0)], f)        # "take him"
    fear = keyed([(HIT, 0), (HIT + 8, 0.4), (DR0 + 4, 0.4), (DR0 + 16, 1.0)], f)  # then his hands before his face
    P.update(arm("R", lerp(lerp(8, 82, send), 76, fear), 10 + 18 * fear, 0, lerp(18, 58, fear), 0)); P.update(arm("L", 72 * fear, 10 + 18 * fear, 0, 24 + 34 * fear, 0))
    P.update(fingers("R", **HANDS["point" if send > 0.5 else "open"])); P.update(fingers("L", **HANDS["open" if fear > 0.3 else "relax"]))
    up = keyed([(J, -24), (LAND, 0)], f)
    drop = keyed([(DR0 + 16, 0.0), (DR1 - 10, 1.0)], f)  # the light he stands on goes out
    P["hip_z"] = -0.2 * drop
    P["spine"], P["neck"], P["head"] = (-8 * fear + 30 * drop, 0, 0), (up * 0.4 + 8 * drop, 0, 0), (up * 0.6 + 14 * drop, 0, 0)
    return hover(breathe(P, f, 6.0), (0.5 + 0.03 * math.sin(f * 0.11)) * (1 - drop))


def gd_face(f):
    gd.act(f, mood="angry" if (f < OFF if IN_A(f) else f < HIT) else "wide" if f < DR1 else "sad", talk=talk_amount(f, 10, OFF - 6) + talk_amount(f, PT + 2, RUN1), blink=blinks(f, 17))


Animator(gd).bake(A0, C1, gd_pose, gd_face)

# ------------------------------------------------------------------ hands on bodies
hooked = lambda f: IN_A(f) or f >= E0
_tail = lambda b: hal.rig.ob.matrix_world @ hal.rig.ob.pose.bones[b].tail
_tip = lambda: (_tail("f0b.R") + _tail("tb.R")) / 2  # between his finger and thumb: that is what lands on the ring
def ringspot(f):  # just past the end of his first finger: the ring is drawn to there, and Hal's finger and thumb hold it
    b = tm.rig.ob.pose.bones["f0b.L"]
    h, t = tm.rig.ob.matrix_world @ b.head, tm.rig.ob.matrix_world @ b.tail
    return t + (t - h).normalized() * 0.08
jaw = surf(kw, lambda f: on_bone(kw, "head", (0, 0.05, 0.16), 0.16), pat=r"^(head|chin|nose)$", off=0.09)
wrist = surf(tm, lambda f: on_bone(tm, "forearm.L", (0, 0, 0), 0.62) + Vector((-0.08, 0.04, 0.0)), pat=r"^fa\.L$", off=0.075)   # Hal's side of the forearm
holdL = surf(hal, lambda f: on_bone(hal, "forearm.R", (0, 0, 0), 0.24) + Vector((0.08, -0.03, 0.0)), pat=r"^fa\.R$", off=0.075)
holdR = surf(hal, lambda f: on_bone(hal, "forearm.R", (0, 0, 0), 0.56) + Vector((0.08, 0.03, 0.0)), pat=r"^fa\.R$", off=0.075)
belly = surf(hal, lambda f: on_bone(hal, "spine", (-0.07, 0, 0.14), 0.1), pat=r"^(torso|pelvis)$", off=0.075)
contacts([
    (hal, "", "R", [(A0, 1), (OFF, 1), (OFF + 5, 0), (HIT - 3, 0), (HIT, 1), (HIT + 1, 1), (HIT + 4, 0), (E0 + 8, 0), (E1, 1), (C1, 1)], lambda f: ringspot(f) if hooked(f) else jaw(f), 0.0, lambda: _tip() if hooked(bpy.context.scene.frame_current) else _tail("hand.R")),
    (hal, "", "L", [(A0, 1), (OFF + 5, 1), (OFF + 11, 0), (E0 + 2, 0), (E0 + 10, 1), (C1, 1)], wrist, 0.0),
    (tm, "", "R", [(A0, 1), (OFF + 1, 1), (OFF + 7, 0), (GR0, 0), (GR0 + 4, 1), (GR1, 1), (GR1 + 4, 0), (E0 + 10, 0), (E1, 1), (C1, 1)],
     lambda f: belly(f) if hooked(f) else holdR(f), 0.0),
    (tm, "", "L", [(GR0, 0), (GR0 + 4, 1), (GR1, 1), (GR1 + 4, 0)], holdL, 0.0),
], [f for f in range(A0, C1 + 1) if f <= OFF + 12 or HIT - 4 <= f <= HIT + 6 or GR0 - 1 <= f <= GR1 + 5 or f >= E0 + 1], "CONTACT oa")

# ------------------------------------------------------------------ ring light: the fist, the battery running out, the thing in it
sc = bpy.context.scene
hand = lambda s: (lambda f: on_bone(hal, f"hand.{s}", (0, 0, 0), 1.0))
fist = H.light_copy("fist", [o for o in hal.rig.parts if re.match(r"^hal-(palm|f\d[ab]|t[ab])\.L$", o.name)], F1, lambda: hal.rig.ob.matrix_world @ hal.rig.ob.pose.bones["hand.L"].matrix, "fist", k=7.0)
FLEN = 0.75  # from its wrist (its origin) down to its knuckles
FORM = Vector((TA[0] + 0.15, TA[1], 3.5))
DOWN = (-math.pi / 2, 0.0, math.radians(90))  # knuckles down, the back of it our way
fpos = {}
for f in range(C0 - 1, C1 + 1):
    if f < F0 or f > F4:
        key_tr(fist, f, loc=FORM, rot=DOWN, scale=0.0)
        continue
    sc.frame_set(f)
    rest = on_bone(tm, "chest", (0, 0, -0.24), 0.9) + Vector((0, 0, FLEN + 0.03))  # its knuckles on his back, between the shoulders
    p = FORM.lerp(rest, keyed([(F1, 0.0), (F2, 1.0)], f, lambda t: t * t))
    k = 1 - ease(clamp((f - F3) / (F4 - F3)))
    if f > F3:
        p = p.lerp(hand("L")(f), ease(clamp((f - F3) / (F4 - F3))))  # back into the ring it came from
    fpos[f] = p
    key_tr(fist, f, loc=p, rot=DOWN, scale=max(k, 0.001))
    G.build_key("fist", f, 1e4 if f >= F1 else lerp(FORM.z - FLEN - 0.6, FORM.z + 0.2, clamp((f - F0) / (F1 - 1 - F0))))  # drawn from the knuckles up
beam("fistbeam", 0.035, hand("L"), lambda f: fpos.get(f, FORM), range(F0 - 2, F4 + 2), lambda f: keyed([(F0 - 1, 0.0), (F0 + 2, 1.0), (F4 - 2, 1.0), (F4, 0.0)], f))
for s in "LR":
    beam("drain" + s, 0.11, lambda f: LENS, hand(s), range(DR0 - 2, DR1 + 4),
         lambda f, s=s: keyed([(DR0, 0.0), (DR0 + 5, 1.0), (DR1 - 6, 1.0), (DR1, 0.0)], f) * (1 + 0.25 * math.sin(f * 1.7 + (1.3 if s == "L" else 0))))

glow, glow_s, ring = bpy.data.materials["oa-glow"], bpy.data.materials["oa-glow-s"], G.ring_mat()
for f, k, ks, e, r in ((A0, 1.25, 1.0, 5000, 1.3), (DR0, 1.25, 1.0, 5000, 1.3), (DR1, 0.5, 0.15, 300, 2.0), (C1, 0.5, 0.15, 300, 2.0)):
    glow_key(glow, f, k); glow_key(glow_s, f, ks); glow_key(ring, f, r)
    for o in bpy.data.objects:
        if o.type == "LIGHT" and o.name.startswith(("battery-light", "ob-light", "battery-up")):
            energy_key(o, f, e if o.name == "battery-light" else e * 9000 / 5000 if o.name.startswith("battery-up") else e * 60 / 5000)
for f, col in ((A0, "#12C24E"), (DR0, "#12C24E"), (DR1, "#0B2616"), (MO0, "#0B2616"), (MO1, "#1C1603"), (C1, "#1C1603")):
    color_key(glow, f, col)
his = kit.light("POINT", (HA[0], 2.4, -1.1), H.GLOW, 0, size=0.6, name="his-light", shadow=False)  # the light he took, on him
fear = kit.light("POINT", (0.0, 4.9, -5.5), "#FFC81E", 0, size=1.2, name="fear-light")              # what is in the window
for f, e in ((A0, 0), (DR0, 0), (DR1, 700), (C1, 700)):
    energy_key(his, f, e)
for f, e in ((A0, 0), (MO0, 0), (MO1, 4200), (C1, 4200)):
    energy_key(fear, f, e)

pinch = lambda f: (on_bone(hal, "f0b.R", (0, 0, 0), 1.0) + on_bone(hal, "tb.R", (0, 0, 0), 1.0)) / 2
H.flare("taken", pinch, range(A0, UP2 + 2), lambda f: keyed([(UP2 - 6, 1.0), (UP2 - 3, 0.0)], f) * (1 + 0.15 * math.sin(f * 0.9)), r=0.024, watts=40.0)
H.flare("drainL", hand("L"), range(DR0 - 4, C1 + 1), lambda f: keyed([(DR0, 0.0), (DR0 + 6, 1.6), (DR1, 2.2), (DR1 + 10, 0.9), (E0, 0.9), (E1, 0.0)], f), r=0.06, watts=300.0)
H.flare("drainR", hand("R"), range(DR0 - 4, C1 + 1), lambda f: keyed([(DR0, 0.0), (DR0 + 6, 1.6), (DR1, 2.2), (DR1 + 10, 0.9), (E0, 0.9), (E1, 0.0)], f), r=0.06, watts=300.0)

MK = 1.5
for f in range(A0, C1 + 1):
    if f < MO0 - 1:
        if f in (A0, MO0 - 2):
            key_tr(mon, f, loc=M_IN, rot=(math.radians(50), 0, 0), scale=0.001)
        continue
    out = keyed([(MO0, 0.0), (MO1, 1.0), (c["locked"] - 6, 0.8), (c["locked"], 1.12), (c["locked"] + 10, 0.78), (c["locked"] + 26, 1.05), (HEAD - 8, 0.85), (HEAD, 1.0)], f, ease)  # it comes, strains, is held
    p = M_IN.lerp(M_OUT, out) + Vector((0.06 * math.sin(f * 0.37), 0, 0.05 * math.sin(f * 0.23)))
    key_tr(mon, f, loc=p, rot=(math.radians(50 + 5 * math.sin(f * 0.29)), math.radians(4 * math.sin(f * 0.41)), math.radians(7 * math.sin(f * 0.19))), scale=MK)

# ------------------------------------------------------------------ the camera: each take one shot, always travelling
ha = lambda f: (HA[0], HA[1], 0.0)
KEYS_A = [
    (A0, (1.5, 1.5, 1.2), (0.0, 2.45, 1.45), 24),                  # Hal's face; under it his finger and thumb on the ring of the hand he holds up
    (c["greatest"], (1.2, 1.5, 1.35), (-0.05, 2.42, 1.5), 28),      # in on it
    (OFF, (0.8, 1.45, 1.5), (-0.14, 2.38, 1.56), 34),                # the ring comes off
    (UP1 + 6, (1.1, 2.2, 1.75), (-0.2, 2.42, 1.72), 30),             # round to his front: his face, the ring he holds up beside it
    (UP2 + 8, (1.3, 2.0, 1.5), (-0.3, 2.6, 1.45), 28),               # both fists full of rings, the man he took it from sunk at his feet
    (LOOK - 4, (0.55, 0.3, 1.35), (-0.2, 2.6, 1.42), 27),            # round him
] + join("ab", "out", ha)
fl = lambda f, d: tuple(flyc(f) + Vector(d))
KEYS_C = join("bc", "in", flyc) + [
    (LAND - 9, (-1.0, 0.2, 1.0), fl(LAND - 9, (0.3, 0, 0)), 22),    # under him as he comes down
    (LAND + 4, (0.2, 0.2, 1.1), (-0.2, 2.6, 1.3), 24),             # he lands
    (PT + 8, (-0.5, -0.6, 1.4), (0.3, 2.6, 1.4), 22),                # he points; the big one comes
    (HIT, (-1.0, 1.3, 1.72), (0.0, 2.6, 1.96), 30),                  # fast, past his shoulder: the fist on the big man's jaw, his face to us
    (FALL0 + 6, (0.2, 0.1, 1.6), (1.7, 3.0, 0.9), 18),               # after him: he goes down, seen the whole way
    (F2, (0.5, -0.7, 1.0), (0.2, 2.6, 1.8), 20),                     # the fist of light comes down
    (F4 + 2, (0.3, 0.0, 1.2), (0.0, 2.6, 1.3), 24),                  # Hal over the man on his knees
    (DR0 - 6, (-1.3, -0.2, 0.6), (-0.3, 3.2, 2.6), 20),              # behind him, low: his fists up at the battery
    (DR1 - 16, (-0.9, 0.6, 0.5), (-0.3, 3.2, 2.7), 20),              # closer as it runs out
    (TF1 + 4, (-0.1, 0.4, 1.35), (-0.4, 2.6, 1.5), 28),              # his face, his rings
    (MO0, (-0.7, 0.5, 1.1), (-0.35, 2.6, 1.9), 24),                  # down a little: the dark window over him
    (MO1 + 2, (-0.5, 1.0, 1.0), (-0.1, 5.5, 4.1), 30),               # fast, up: the thing in it
    (c["locked"] + 28, (-0.45, 1.3, 1.3), (-0.1, 5.5, 4.9), 32),          # up off him: the caption must not sit on his face
    (HEAD + 4, (-0.35, 1.45, 1.5), (-0.38, 2.6, 1.56), 34),          # his face: his eyes (high in the frame, clear of the words)
    (HEAD + 15, (-0.36, 1.55, 1.5), (-0.38, 2.6, 1.57), 36),         # held: his eyes
    (TE1, (0.2, -0.6, 1.2), (0.0, 2.6, 1.5), 22),                    # back: the two of them, the thing above
    (c["hal"] + 6, (0.0, 0.6, 1.4), (-0.3, 2.6, 1.6), 28),           # "Hal"
    (c["monster2"] - 3, (0.0, 0.3, 1.1), (-0.1, 4.0, 3.2), 24),      # "or the monster"
    (C1 - 5, KEYS_A[0][1], KEYS_A[0][2], KEYS_A[0][3]),            # there early, so the last frames are as sharp as the first
    (C1, KEYS_A[0][1], KEYS_A[0][2], KEYS_A[0][3]),                  # the first frame
]


def head(f):
    if A1 < f < C0:
        return None
    if not IN_A(f) and f < LAND:
        return flyc(f) + Vector((0.5, 0, 0.1))
    return Vector((HA[0], HA[1], 1.6))


sharp = lambda f: Vector((0.0, 2.6, 1.58)) if f < UP1 else Vector((0.0, 6.0, 4.6)) if MO1 - 4 <= f < HEAD - 8 else head(f) or Vector((HA[0], HA[1], 1.6))  # the thing in the window, while we look at it
S["watch"] = head
Glide(S["cam"], [KEYS_A, KEYS_C], focus=sharp, fstop=4.0, soft=5.0).bake([(A0, A1), (C0, C1)])
