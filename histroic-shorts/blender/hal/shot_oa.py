# The two Oa takes of the Hal Jordan Short (run by build.py), both before the Central Battery. Preview v5.
# Take a (the hook), in the air: a Lantern flees toward us firing back, Hal after him with the beam on a shield of
#   light. Hal throws his left hand out: a giant hand of light draws itself round the man and stops him dead. Hal flies
#   up to him, takes his wrist, pulls the ring off his finger, holds it up; the hand lets the man drop. Two fists full
#   of rings; his eyes go to the ring (the join to the crater).
# Take c, ONE take, one thing for each line of the voice: he comes down out of the sky and lands, softly; the big man
#   walks at him with his fist going up; Hal hits first, a straight right on the chin, and the big man goes down. The
#   one on the step brings his ring up: Hal throws a fist at him from where he stands, and out of his ring goes a fist
#   of light the size of a man, into his chest: down on his knees. Hal turns to the battery and drains it: the window goes dark, the Guardian sinks. In the dark window a yellow thing pushes out its
#   head and claws; his eyes go yellow. The beaten Lantern gets up and flies for it; Hal goes after him: frame 0.
import math, os, re, sys
import bpy, bmesh
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE]
import halcommon as H
from halcommon import C as c, seq, carried, both, breathe, beam, key_tr, glow_key, color_key, energy_key, join, kneel, kf, armseq, strike, ring_at
import kit
import cast_hal as G
import oa
from cast_arms import _key_vis
from cast3d import arm, fingers, HANDS, stand, walk, walk_body, keyed, ease, back, Animator, turn, blinks, lerp, clamp, armkeys, ellipse2d
from v4common import step, pulse, yaw_to, on_bone, contacts, surf, Glide, talk_amount, mix

oa.build({k[2:]: (v[0] if len(v) == 1 else v) for k, v in S.items() if k.startswith("l_")})
G.C.SHEEN = (S.get("sheen", (0.13,))[0], 0.32, ("leg", "shin", "boot", "arm", "glove"))  # a band of highlight on the limbs (on the chest it was a pale smear over the lantern)
G.C.RIM = ("#DFF6FF", (0.0, 1.0, 0.45), 0.8)  # the light behind them: a pale cold edge on every body (a green edge on green men against a green window was all one colour)
hal, tm, kw, gd = G.Hal(), G.TomarTu(), G.Kilowog(), G.Guardian()
mon, _ = G.parallax()
_L = lambda r: list(r) if isinstance(r, (list, tuple)) else [r]
yellow = [o for s in "LR" for o in _L(hal.draw(f"ywhite{s}", f"eye{s}", ellipse2d(0, 0, 0.031, 0.02, 20), "#FFE23C", 1.0, off=0.0038)) + _L(hal.draw(f"yiris{s}", f"pupil{s}", ellipse2d(0, -0.001, 0.0158, 0.0158, 16), "#FF7A00", 1.0, off=0.005))]  # the fear thing's eyes in his face: yellow where they were white, burning orange round the pupil
A0, A1 = H.span("a")
C0, C1 = H.span("c")
lin = lambda t: clamp(t)
eo = lambda t: 1 - (1 - clamp(t)) ** 2
IN_A = lambda f: f < 400
sc = bpy.context.scene

# ------------------------------------------------------------------ marks
HA = (-0.4, 2.6)                          # Hal's mark before the battery
K0, K1, K2 = (3.5, 2.6), S.get("k1", (0.85, 2.6)), (1.3, 2.9)  # Kilowog: waiting, where the blow finds him (a clear gap between the two bodies), where he staggers to
YK = -60                                 # Kilowog turns as he staggers: he goes down away from us, his face our way
T0, T_UP = (1.2, 4.3), 0.5               # Tomar-Tu, up on the battery's first step
GC, G_UP, G_DOWN = (3.2, 5.0), 2.2, 0.68  # (v7: to the side of and above the line the man on the step is thrown along)  # (down: on the step, when the light he stands on goes out)
YT, YG = yaw_to(T0, HA), yaw_to(GC, HA)
YH_ = yaw_to(HA, T0)                     # Hal, turned to the man on the step
_d = Vector((T0[0] - HA[0], T0[1] - HA[1])).normalized()
TL_S, TV = 8.0, 0.5                     # how far the fist of light carries him, and how fast (metres a frame): out of the picture (the owner on v6: "make the punch throw him away out of the screen")
T1 = (T0[0] + TL_S * _d.x, T0[1] + TL_S * _d.y)  # where it leaves him: on the plaza, far past the battery
LENS = Vector((0.0, 6.15, 4.65))        # the battery's window
M_IN, M_OUT = Vector((0.0, 9.6, 4.0)), Vector(S.get("mout", (0.0, 6.7, 4.1)))  # the thing inside it: hidden; its head and claws out

# the chase (the end of take c runs into the start of take a: one clock, tt, 0 on the loop)
V0, LT, ZH = 0.4, 22, 3.4                # metres a frame; frames from his push to the loop; how high they end up
TT0 = -50                                # the beaten man leaves the step
CATCH, STOP = 40, 8                      # the hand has him; he is stopped in this many frames
CRUISE, BRAKE = 2, 14                    # Hal: flat out for this long after it, then slowing
ARR = CATCH + CRUISE + BRAKE             # Hal is with him
Y0 = HA[1] - 0.5 * V0 * LT
YB = Y0 - V0 * (CATCH + CRUISE)
YH = YB - 0.5 * V0 * BRAKE
GAP = V0 * (CRUISE + 0.5 * BRAKE - 0.5 * STOP)  # how far ahead the man flies: both stop side by side, no jump in anyone's speed
YT0 = Y0 - GAP                            # where the man is on the loop
TX = HA[0] - 0.5                          # the man's line in the chase: on Hal's far side from the camera
TK = (TX + 0.1, YH)                       # where the hand holds him
HK = (TK[0] - 0.82, YH)                   # where Hal comes to, before him
tt = lambda f: f if IN_A(f) else f - C1
bob = lambda f: 0.04 * math.sin(f * 0.12)

# take a
OFF = c["took"] - 3          # the ring comes off his finger
UP1, UP2 = c["ring"], c["every"]
LOOK = c["stop"] - 8         # his eyes go to the ring: the join pose
THROW = 14                   # his left hand goes out
DROP = OFF + 12              # the hand lets the man go
# take c
J = C0
LAND = c["flew"] + 18
RUN0, RUN1 = LAND - 8, LAND + 10              # the big man walks at him as he lands
HIT = c["beat"] + 4
KS0, KS1 = LAND + 8, HIT - 5                  # his fist goes up and back as he comes: it is still up there when Hal's lands
WIND = HIT - 11                              # Hal's fist starts back (five frames back, five to the chin, two held there)
FALL0, FALL1 = HIT + 10, HIT + 22
TW = c["sent"] - 22                          # Hal's fist starts back again: the man on the step
F0, F1, F2, F3, F4 = c["sent"] - 12, c["sent"] - 6, c["sent"] - 1, c["sent"] + 9, c["sent"] + 15  # his arm is out and the fist of light starts to draw; it is drawn and goes; it lands, and goes ON with him; he is out of the picture; it is gone
ZTOP = 7.5                                   # how high the join leaves him over Oa
TB0, TB1 = c["drained"] - 7, c["drained"] + 7  # he turns to the battery
DR0, DR1 = c["battery"] - 8, c["monster"] - 6  # the light runs out of it into him
TF0, TF1 = c["monster"] - 3, c["monster"] + 13  # he turns back to us
MO0, MO1 = c["fear"] - 4, c["fear"] + 10       # the thing comes out of the dark
HEAD = c["head"]                               # his face: the eyes, the teeth
STR0 = c["locked"]                             # the thing's strings come down onto him
PUP0, PUP1 = STR0 + 12, STR0 + 28              # ... and lift his arms
REL0 = c["ask"] - 8                            # they let go of him
RISE = C1 + TT0 - 10                           # the man on his knees gets up
LCH = C1 - LT - 6                              # Hal bends his knees

PINCH = dict(c=0.9, s=0.0, p=0.5, t=0.05)
REACH = dict(c=S.get("gc", (0.72,))[0], s=0.0, p=0, t=0.5)   # the hand he throws out, shut on nothing: the hand of light is this hand, many times the size
A_SHOW = (38, 42, -10, 102, 0)    # the ring he took, held up beside his face
A_UP = (40, 18, 10, 106, 0)        # a fist held up before him, clear of his face
A_FISTS = (38, 15, 10, 112, 0)    # both fists up before his chest: he looks at his rings
A_GUARD = (30, 12, 0, 70, 0)


def hover(P, h):
    r = P["root"]
    P["root"] = (r[0], r[1], r[2] + h) + tuple(r[3:])
    P["feet"] = {s: (v[0], v[1], v[2] + h) + tuple(v[3:]) for s, v in P["feet"].items()}
    return P


def hal_hip(t):
    """His hips through the chase: off his mark, up to speed by the loop, level, slowing to where the man hangs."""
    if t <= 0:
        u = clamp((t + LT) / LT)
        return Vector((HA[0], HA[1] - 0.5 * V0 * LT * u * u, hal.hip_z + ZH * ease(u)))
    x = lerp(HA[0], HK[0], ease(clamp((t - CATCH + 4) / 14)))  # he swings round to the man's front
    if t <= CATCH + CRUISE:
        return Vector((x, Y0 - V0 * t, hal.hip_z + ZH))
    return Vector((x, YB + (YH - YB) * eo((t - CATCH - CRUISE) / BRAKE), hal.hip_z + ZH + bob(t) * clamp((t - CATCH) / 20)))


def tm_hip(t):
    """The man he is after: up off the step, away past Hal, flat out; then stopped dead by the hand."""
    low = -0.9 * clamp((t + 20) / 14) * (1 - ease(clamp((t - CATCH + 14) / 12)))  # he flies lower than Hal
    if t <= 0:
        u = clamp((t - TT0) / -TT0)
        D = YT0 - T1[1]
        h1 = V0 * TT0 / D  # his speed on the loop, as a slope: he is at full speed there
        F_ = (3 - h1) * u * u + (h1 - 2) * u ** 3  # how far along he is; he goes across only as fast as he comes: round the battery, never past its window
        return Vector((lerp(T1[0], TX, ease(F_)), T1[1] + D * F_, tm.hip_z + T_UP + (ZH - T_UP) * ease(u / 0.7) + low))
    if t <= CATCH:
        return Vector((TX, YT0 - V0 * t, tm.hip_z + ZH + low))
    u = eo((t - CATCH) / STOP)
    return Vector((lerp(TX, TK[0], u), YT0 - V0 * CATCH - 0.5 * V0 * STOP * u, tm.hip_z + ZH + low))


# ------------------------------------------------------------------ Hal
def h_chase(f):
    """Flat out after him, right fist first; at THROW the left hand goes out, open: the hand of light."""
    t = tt(f)
    k = ease(clamp((t + LT - 2) / 14)) * (1 - ease(clamp((t - CATCH - CRUISE + 4) / BRAKE)))  # how far over he is
    yaw = lerp(12, 0, ease(clamp((t + LT + 4) / 8))) if t < 40 else lerp(0, 90, ease(clamp((t - CATCH - 6) / 14)))
    up = ease(clamp((t + LT) / 9))
    P = carried(hal, hal_hip(t), yaw, 72 * k, tuck=0.05 + 0.4 * (1 - up), split=0.25 * up, wide=1.0)
    P.update(armkeys([(-LT - 2, (10, 12, 0, 30, 0)), (-LT + 9, (150, 8, 0, 20, 0)), (0, (158, 6, 0, 10, 0)), (CATCH + 2, (158, 6, 0, 10, 0)), (ARR - 4, (60, 40, 0, 90, 0))], t, "R"))
    P.update(armkeys([(-LT - 2, (10, 12, 0, 30, 0)), (-LT + 9, (-10, 12, 0, 40, 0)), (THROW - 6, (-10, 12, 0, 40, 0)), (THROW, (-48, 22, 0, 104, 0)), (THROW + 7, (140, 16, 0, 14, 0)), (CATCH + 4, (140, 16, 0, 14, 0)), (ARR - 4, (60, 40, 0, 80, 0))], t, "L"))
    P.update(fingers("R", **HANDS["fist"])); P.update(fingers("L", **(HANDS["fist"] if t < THROW else REACH)))
    jolt = -6 * pulse(t, THROW + 7, 2, 2, 8)  # his whole body goes with the throw
    P["spine"], P["neck"], P["head"] = (-8 * k + jolt, 0, 0), (-18 * k, 0, 0), (-26 * k, 0, 0)
    return P


def h_hook(f):
    """In the air with him: one hand round the man's wrist, the other's finger and thumb on his ring. He pulls."""
    tug = math.sin(f * 0.55) * (0.4 + 0.6 * abs(math.sin(f * 0.13)))
    P = stand(hal, HK, 90, wide=1.25, step=-0.16)
    P.update(arm("L", 60, 40, 0, 80, 0)); P.update(arm("R", 70, 60, 0, 100, 0))  # both elbows out: his arms come at the hand from the sides, clear of his chest
    P.update(fingers("L", **HANDS["grip"])); P.update(fingers("R", **PINCH))
    P["spine"], P["chest"], P["neck"], P["head"] = (4.5 - 3 * tug, 0, 0), (2, 0, 0), (-2, 0, 0), (-4, 0, 0)  # (leaning less: at 7 his chest met his own thumb)
    return hover(P, ZH + bob(f))


def h_have(f):
    """It is off. He holds it up, then both fists: a ring on every finger."""
    P = stand(hal, HK, 90, wide=1.15)
    P.update(armkeys([(OFF - 1, (84, 16, 0, 70, 0)), (OFF + 5, (50, 18, 0, 100, 0)), (UP1 + 5, A_SHOW), (UP2 - 6, A_SHOW), (UP2 + 4, A_UP), (LOOK, A_UP)], f, "R"))
    P.update(armkeys([(OFF + 4, (78, 4, 0, 55, 0)), (OFF + 8, (48, 48, 0, 44, 0)), (OFF + 13, (6, 18, 0, 30, 0)), (UP2 - 2, (6, 16, 0, 30, 0)), (UP2 + 7, A_UP), (LOOK, A_UP)], f, "L"))  # the second fist comes up after the first
    P.update(fingers("R", **(PINCH if f < UP2 - 5 else HANDS["fist"]))); P.update(fingers("L", **HANDS["grip" if f < OFF + 8 else "fist"]))
    lean = keyed([(OFF - 2, 5), (OFF + 3, -11), (UP1 + 6, -3), (UP2 + 4, -6)], f, back)  # it comes off: he goes back with it
    look = keyed([(OFF, -4), (UP1 + 4, 2), (UP2 - 6, 2), (UP2 + 8, -2)], f)
    side = keyed([(OFF + 2, 0), (UP1 + 5, -16), (UP2 - 6, -16), (UP2 + 4, 0)], f)  # his eyes on the ring in his fingers
    P["spine"], P["neck"], P["head"] = (lean, 0, 0), (look * 0.4, side * 0.4, 0), (look * 0.6, side * 0.6 - 8 * pulse(f, UP2 + 14, 4, 10, 6), 0)
    return hover(P, ZH + bob(f))


def h_ringlook(f):
    P = turn(hal, HK, 90, 60, LOOK, LOOK + 10, f) if f < LOOK + 10 else stand(hal, HK, 60, wide=1.05)
    return hover(H.ring_look(P), ZH + bob(f) * clamp((A1 - 14 - f) / 10))  # still by the join: the ground he stands on next does not move


APEX = J + H.FADE + 2  # the top of his climb, just after the join
def fall_z(f):
    """Up out of the join to the top of his climb, then down onto his mark, feet first."""
    if f <= APEX:
        return ZTOP - 0.5 * 0.05 * (APEX - f) ** 2
    return lerp(ZTOP, hal.hip_z - 0.3, ease(clamp((f - APEX) / (LAND - APEX))))  # a man who flies comes DOWN, he does not drop: fast in the middle, slow onto his feet


def h_fall(f):
    up = 1 - ease(clamp((f - APEX + 2) / 8))  # as the join leaves him: one fist over his head, his eyes up at us
    P = carried(hal, Vector((HA[0], HA[1], fall_z(f))), 90, lerp(10, -4, up), tuck=keyed([(LAND - 8, 0.0), (LAND, 0.45)], f), split=0.15, wide=lerp(1.15, 1.0, up))
    out = keyed([(LAND - 10, 34), (LAND, 22)], f)
    P.update(armkeys([(APEX - 2, H.A_SKY["R"]), (APEX + 8, (12, out, 0, 40, 0))], f, "R")); P.update(armkeys([(APEX - 2, H.A_SKY["L"]), (APEX + 5, (12, out, 0, 40, 0))], f, "L"))
    P.update(fingers("R", **HANDS["fist"])); P.update(fingers("L", **HANDS["fist"]))
    P["spine"], P["neck"], P["head"] = (lerp(6, -6, up), 0, 0), (lerp(10, -16, up), 0, 0), (lerp(16, -24, up), 0, 0)  # then he looks where he is going: down
    return P


G_R, G_L = (40, 10, 0, 110, 0), (48, 10, 0, 104, 0)  # his guard


def h_fight(f):
    """He lands, stands up out of it, his fists up, his eyes on the big man coming. Then the blow, every part of it:
    the fist goes back and his shoulder with it, his knees bend; his legs drive him up and in, the fist goes out
    straight and up onto the chin, stays there two frames, and goes on through."""
    P = stand(hal, HA, 90, wide=1.3, step=-0.18)
    low = kf([(LAND, 0.3), (LAND + 4, 0.44), (LAND + 14, 0.06), (WIND, 0.06), (HIT - 5, 0.34), (HIT, 0.04, strike), (HIT + 2, 0.04), (HIT + 16, 0.0)], f)
    bend = kf([(LAND, 30), (LAND + 4, 44), (LAND + 14, 6), (WIND, 6), (HIT - 5, 16), (HIT, 12, strike), (HIT + 2, 13), (HIT + 16, 0)], f)
    twist = kf([(WIND, 0), (HIT - 5, -30), (HIT, 30, strike), (HIT + 2, 32), (HIT + 16, 0)], f)  # his right shoulder back, then through
    P["hip_z"] = -low
    P["spine"], P["chest"] = (bend, twist * 0.4, 0), (bend * 0.2, twist * 0.6, 0)
    P.update(armseq([(LAND, (12, 30, 0, 40, 0)), (LAND + 4, (-16, 34, 0, 30, 0)), (LAND + 15, G_R), (WIND, G_R), (HIT - 5, (-30, 16, 0, 112, 0)), (HIT, (118, 4, 0, 20, 0), strike),
                     (HIT + 2, (118, 4, 0, 20, 0)), (HIT + 9, (126, 10, 0, 14, 0)), (HIT + 20, G_R)], f, "R"))
    P.update(armseq([(LAND, (12, 30, 0, 40, 0)), (LAND + 4, (-16, 34, 0, 30, 0)), (LAND + 17, G_L), (WIND, G_L), (HIT - 5, (62, 8, 0, 96, 0)), (HIT, (-14, 20, 0, 26, 0), strike), (HIT + 10, (-6, 20, 0, 40, 0)), (HIT + 22, G_L)], f, "L"))  # the other arm forward as the fist goes back, back as it goes in
    P.update(fingers("R", **HANDS["fist"])); P.update(fingers("L", **HANDS["fist"]))
    nod = kf([(LAND, 14), (LAND + 8, -10), (HIT, -16), (HIT + 14, 2)], f)  # the floor as he lands; then his eyes up at the man coming
    P["neck"], P["head"] = (nod * 0.4, -twist * 0.3, 0), (nod * 0.6, -twist * 0.3, 0)
    return P


def h_throw(f):
    """The one on the step brings his ring up. Hal turns to him, his fist goes back, and he throws it at him from
    where he stands: the fist of light goes out of the ring on it."""
    P = turn(hal, HA, 90, YH_, TW - 2, TW + 7, f) if f < TW + 7 else stand(hal, HA, YH_, wide=1.3)
    P.update(armseq([(TW, G_R), (TW + 6, (-34, 18, 0, 118, 0)), (F0, (100, 6, 0, 8, 0), strike), (F3, (100, 6, 0, 8, 0)), (F4 + 8, (8, 14, 0, 30, 0))], f, "R"))
    P.update(armseq([(TW, G_L), (TW + 6, (64, 10, 0, 92, 0)), (F0, (-18, 20, 0, 40, 0), strike), (F3, (-18, 20, 0, 40, 0)), (F4 + 8, (8, 14, 0, 30, 0))], f, "L"))
    P.update(fingers("R", **HANDS["fist"])); P.update(fingers("L", **HANDS["fist"]))
    tw = kf([(TW, 0), (TW + 6, -28), (F0, 24, strike), (F3, 20), (F4 + 6, 0)], f)
    lean = kf([(TW, 0), (TW + 6, -6), (F0, 12, strike), (F1, 12), (F1 + 3, 7), (F3, 9), (F4 + 6, 2)], f)  # (the fist of light goes: it kicks him back a little)
    P["spine"], P["chest"], P["neck"], P["head"] = (lean, tw * 0.4, 0), (0, tw * 0.6, 0), (-3, -tw * 0.3, 0), (-5, -tw * 0.3, 0)  # his eyes stay on the man
    return P


def h_drain(f):
    P = turn(hal, HA, YH_, 180, TB0, TB1, f) if f < TB1 else stand(hal, HA, 180, wide=1.3)
    a = lambda s: (136 + 2 * math.sin(f * 0.9 + s), 20, 0, 12, 0)
    low = (8, 14, 0, 30, 0)
    P.update(armkeys([(TB0, low), (TB1 - 2, low), (TB1 + 6, (40, 20, 0, 60, 0)), (DR0 - 6, a(0)), (DR1, a(0))], f, "R")); P.update(armkeys([(TB0, low), (TB1, low), (TB1 + 9, (40, 20, 0, 60, 0)), (DR0 - 2, a(1.3)), (DR1, a(1.3))], f, "L"))  # one fist, then the other
    P.update(fingers("R", **HANDS["fist"])); P.update(fingers("L", **HANDS["fist"]))
    k = keyed([(TB1, 0.0), (DR0, 1.0)], f)
    tr = 1.2 * math.sin(f * 2.1) * clamp((f - DR0) / 8)
    P["spine"], P["neck"], P["head"] = (-9 * k + tr, 0, 0), (-10 * k, 0, 0), (-16 * k, 0, 0)
    return P


A_PUP = {"R": S.get("pupr", (8, 124, 0, 40, 0)), "L": S.get("pupl", (4, 116, 0, 52, 0))}  # hung by the wrists, out and up, not level (no T)
A_DOWN = (16, 14, 0, 56, 0)


def h_mine(f):
    """Back to us, his fists full of rings; he does not see what is behind him. Its strings come down onto his wrists
    and his head: his head sinks, his hands go limp, and his arms are lifted out and up, one after the other. Then his
    head comes up: it is not him looking. At the end they let go; his head follows the man who flies past him, and
    his knees bend."""
    P = turn(hal, HA, 180, 372, TF0, TF1, f) if f < TF1 else stand(hal, HA, 12, wide=1.1)  # (round by the side the camera is on: his face comes to us, never his back)
    fists = (A_FISTS[0] + 3 * math.sin(f * 0.12),) + A_FISTS[1:]
    P.update(armseq([(TF1, fists), (PUP0, fists), (PUP1 - 4, A_PUP["R"], ease), (REL0, A_PUP["R"]), (REL0 + 14, A_DOWN)], f, "R"))
    P.update(armseq([(TF1, fists), (PUP0 + 5, fists), (PUP1, A_PUP["L"], ease), (REL0 + 3, A_PUP["L"]), (REL0 + 18, A_DOWN)], f, "L"))
    limp = PUP0 - 4 <= f < REL0 + 6
    P.update(fingers("R", **HANDS["relax" if limp else "fist"])); P.update(fingers("L", **HANDS["relax" if limp else "fist"]))
    if limp:  # the hands hang from the wrists
        for s_ in "LR":
            P[f"hand.{s_}"] = (-50 * ease(clamp((f - PUP0 + 4) / 8)) * (1 - ease(clamp((f - REL0) / 6))), 0, 0)
    look = keyed([(TF0, -10), (TF1, 16), (STR0 + 2, 16), (PUP0 + 2, 30), (HEAD - 6, 30), (HEAD + 2, -4), (REL0, -4), (REL0 + 10, 6)], f)   # down at his rings; lower as it takes him; at "him", up at us
    after = keyed([(RISE + 6, 0), (C1 + TT0 + 6, 50), (C1 - LT + 2, 16)], f)  # the man gets up and goes: his head goes with him
    go = ease(clamp((f - LCH) / (C1 - LT - LCH)))
    up = keyed([(PUP0, 0.0), (PUP1, 1.0), (REL0, 1.0), (REL0 + 10, 0.0)], f)  # pulled up on them: his chest out, his heels nearly off the floor
    P["hip_z"] = P.get("hip_z", 0.0) - 0.3 * go + 0.03 * up
    P["spine"], P["neck"], P["head"] = (2 + 24 * go - 7 * up, 0, 0), (look * 0.4 - 8 * go, after * 0.4, 3 * math.sin(f * 0.07)), (look * 0.6 - 12 * go, after * 0.6, 0)
    return P


def hal_pose(f):
    if IN_A(f):
        P = seq(f, [(-99, h_chase, 0), (ARR - 8, h_hook, 12), (OFF - 1, h_have, 4), (LOOK, h_ringlook, 8)])
        return breathe(P, f, 0.0, clamp((f - ARR + 8) / 12))
    P = seq(f, [(-99, h_fall, 0), (LAND, h_fight, 4), (TW - 1, h_throw, 8), (TB0, h_drain, 8), (TF0, h_mine, 8), (C1 - LT, h_chase, 5)])
    return breathe(P, f, 0.0, 0.0 if f < LAND or f >= C1 - LT else 1.0)


def hal_face(f):
    if IN_A(f):
        mood = step([(0, "angry"), (UP1, "smirk"), (LOOK + 4, "sad")], f)
        hal.act(f, rings=7 if f < UP2 - 5 else 8, mood=mood, mouth="grit" if f < OFF + 4 else None, blink=blinks(f, 5))
    else:
        mood = step([(0, "angry"), (DR1 + 4, "smirk"), (STR0 + 3, "wide"), (PUP0, "sad"), (HEAD - 1, "angry"), (REL0 + 1, "neutral"), (c["ask"] + 4, "angry")], f)
        taken = HEAD - 1 <= f < REL0 + 1
        mouth = "fangs" if taken else "grit" if f < LAND + 4 or WIND <= f < HIT + 8 or TW + 2 <= f < F3 or f >= LCH else "shout" if DR0 <= f < DR1 else "line" if f >= REL0 + 1 else None
        shut = HEAD - 5 <= f < HEAD or REL0 - 3 <= f < REL0 + 2  # his eyes are shut when they change, and when they change back
        hal.act(f, rings=5 if f < DR0 else 8 if f < C1 - LT else 7, mood=mood, mouth=mouth, blink=1.0 if shut else 0.0 if taken else blinks(f, 5), wide=pulse(f, HEAD + 1, 3, 10, 8))
    _key_vis(yellow, f, HEAD - 2 <= f < REL0)  # ... and they are his own again for the last line: he would have done it anyway  # what was in his head, in his eyes


Animator(hal).bake(A0, C1, hal_pose, hal_face)


# ------------------------------------------------------------------ Tomar-Tu
T_IN = 38  # with the arm raised past level, a positive angle here swings it IN
def t_flee(f):
    """Flat out for his life, his ring hand back at the man behind him: he fires as he goes."""
    t = tt(f)
    k = ease(clamp((t - TT0 - 4) / 14)) * (1 - ease(clamp((t - CATCH + 16) / 10)))  # he sees the hand, and rears up in it
    yaw = lerp(YT, 0, ease(clamp((t - TT0 + 2) / 10))) if t < 20 else lerp(0, -90, ease(clamp((t - CATCH + 8) / 12)))
    P = carried(tm, tm_hip(t), yaw, 58 * k, tuck=0.1 + 0.3 * (1 - k), split=0.3 * k, wide=1.0)
    fire = ease(clamp((t + 14) / 8)) * (1 - clamp((t - THROW - 6) / 6))  # (v7: he does not fire: a beam from a man we cannot see was "a green beam under Hal, I don't know where it is coming from")
    P.update(arm("L", 20, 14, 0, 60, 0)); P.update(arm("R", 120 * k, 10, 0, 30, 0))
    P.update(fingers("L", **HANDS["fist"])); P.update(fingers("R", **HANDS["open" if t > THROW + 6 else "fist"]))
    back_ = 50 * fire  # he looks back over his shoulder at what is coming
    P["spine"], P["neck"], P["head"] = (-10 * k, 0, 0), (-14 * k, back_ * 0.4, 0), (-20 * k, back_ * 0.6, 0)
    return P


def t_hook(f):
    tug = math.sin(f * 0.55) * (0.4 + 0.6 * abs(math.sin(f * 0.13)))
    P = kneel(tm, TK, -90, sit=0.15)
    w = ease(clamp((f - ARR + 6) / 8))  # his arms in at his sides until Hal is there: then his ring hand up on the line between them, in Hal's grip
    P.update(arm("L", lerp(20, 124 + 3 * tug, w), lerp(14, T_IN, w), 0, lerp(60, 68 + 9 * tug, w) + 45 * math.sin(math.pi * w), 0)); P.update(arm("R", 0, 16, 0, 40, 0))  # (the elbow folds as it comes up: his hand clear of Hal's chest)
    P.update(fingers("L", c=0.85, s=0.0, p=1.0, t=0.2))  # the ring finger pulled out straight, the rest shut
    P.update(fingers("R", **HANDS["fist"]))
    P["spine"], P["neck"], P["head"] = (12 + 2 * tug, 0, 0), (-8, 0, 0), (-16, 0, 0)
    return hover(P, ZH + bob(f))


def drop_z(f):
    return max(-0.95 - ZH, -0.5 * 0.04 * max(0.0, f - DROP) ** 2)  # no ring, no flying: down he goes


def t_slump(f):
    P = kneel(tm, TK, -90, sit=1.0)
    fl = clamp((f - DROP) / 6)
    both(P, (lerp(-8, 165, fl), 8 + 10 * fl, 0, 60 - 40 * fl, 0), "relax" if f < DROP else "open")  # his arms go up as he drops
    P["spine"], P["chest"], P["neck"], P["head"] = (5, 0, 0), (3, 0, 0), (8 - 20 * fl, 0, 0), (20 - 40 * fl, 0, 0)
    return hover(P, ZH + bob(f) + drop_z(f))


def t_wait(f):
    P = stand(tm, T0, YT)
    both(P, A_GUARD, "fist")
    aim = keyed([(FALL1 - 3, 0.0), (F0, 1.0)], f)  # the big man is down: his ring comes up at Hal
    P.update(arm("L", lerp(A_GUARD[0], 80, aim), 12, 0, lerp(A_GUARD[3], 8, aim), 0))
    up = keyed([(J, -30), (LAND, 0)], f)
    P["spine"], P["neck"], P["head"] = (-4 * aim, 0, 0), (up * 0.4, 0, 0), (up * 0.6, 0, 0)
    return hover(P, T_UP)


def t_hit(f):
    """The fist of light in his chest, and it does not stop: he goes with it, folded over its knuckles, off the step
    and away past the battery, out of the picture. He lies where it leaves him until the end."""
    s = min(TL_S, TV * max(0.0, f - F2))
    u = ease(clamp((f - F2) / 3))
    dn = ease(clamp((s - TL_S + 1.5) / 1.5))  # where it lets go of him: down on his knees (nobody sees it)
    P = carried(tm, Vector((T0[0] + _d.x * s, T0[1] + _d.y * s, tm.hip_z + T_UP + 0.25 * u)), YT, -40 * u, tuck=0.3 * u, wide=1.2)
    both(P, (lerp(62, 84, u), 16, 0, 28, 0), "open")  # his arms and legs are thrown out before him as his chest goes back
    P["spine"], P["chest"], P["neck"], P["head"] = (10 + 30 * u, 0, 0), (6 * u, 0, 0), (8 * u, 0, 0), (26 * u, 0, 0)
    if dn > 0:
        K_ = hover(kneel(tm, T1, YT, sit=1.0), 0.14)
        both(K_, (-6, 14, 0, 50, 0), "relax")
        K_["spine"], K_["neck"], K_["head"] = (22, 0, 0), (0, 0, 0), (8, 0, 0)
        P = mix(P, K_, dn)
    return P


def t_rise(f):
    u = ease(clamp((f - RISE) / 9))
    P = mix(kneel(tm, T1, YT, sit=1.0), stand(tm, T1, lerp(YT, 0, u), wide=1.1), u)
    both(P, (10 + 20 * u, 14, 0, 50, 0), "fist")
    P["spine"], P["neck"], P["head"] = (22 * (1 - u) + 8 * u, 0, 0), (0, 0, 0), (8 * (1 - u), 0, 0)
    return hover(P, 0.14 * (1 - u) + T_UP * u)


def tm_pose(f):
    if IN_A(f):
        return breathe(seq(f, [(-99, t_flee, 0), (CATCH + 1, t_hook, 11), (OFF + 5, t_slump, 10)]), f, 2.1, clamp((f - CATCH) / 10))
    return breathe(seq(f, [(-99, t_wait, 0), (F2, t_hit, 2), (RISE, t_rise, 6), (C1 + TT0, t_flee, 5)]), f, 2.1, 0.0 if f >= C1 + TT0 else 1.0)


def tm_face(f):
    if IN_A(f):
        tm.act(f, ring=f < OFF, mood="wide" if f < CATCH + 6 else "sad", mouth="open" if CATCH - 2 <= f < CATCH + 14 or f >= DROP else "grit", blink=blinks(f, 31), wide=pulse(f, CATCH, 2, 8, 6) + pulse(f, OFF, 2, 6, 6))
    else:
        tm.act(f, ring=True, mood="sad" if F2 <= f < RISE + 4 else "wide" if f >= RISE + 4 else "angry", mouth="grit" if FALL1 <= f < F2 else "open" if F2 <= f < F2 + 10 else None,
               blink=1.0 if F2 + 2 <= f < F2 + 14 else blinks(f, 31), wide=pulse(f, F1 + 2, 2, 3, 3))


Animator(tm).bake(A0, C1, tm_pose, tm_face)
for o in {tm.rig.ob, *tm.rig.ob.children_recursive, *tm.rig.parts}:  # his way to the loop cuts across the lens, over Hal's face: the camera does not see him cross (he is out of the picture before it and after it)
    for f_, on_ in ((A0, True), (LCH, False)):
        o.visible_camera = on_
        o.keyframe_insert("visible_camera", frame=f_)


# ------------------------------------------------------------------ Kilowog
BK = Vector((-math.sin(math.radians(YK)), math.cos(math.radians(YK)), 0.0))  # the way he falls: straight back


def k_down(f, u=1.0):
    a = math.radians(90 * u)
    hip = Vector((K2[0], K2[1], 0.0)) + BK * 1.1 * math.sin(a)
    hip.z = max(0.3, kw.hip_z * math.cos(a))
    P = carried(kw, hip, YK, -90 * u, tuck=0.12 * u, wide=1.3)
    lift = keyed([(F4 + 6, 0), (F4 + 16, 1), (TB1 + 6, 1), (TB1 + 16, 0)], f) if not IN_A(f) else 0.0  # he tries to get up, and cannot
    P.update(arm("L", 10 + 50 * lift, 62 - 30 * lift, 0, 24, 0)); P.update(arm("R", 8, 20, 0, 22, 0))
    P.update(fingers("L", **HANDS["open" if lift > 0.3 else "relax"])); P.update(fingers("R", **HANDS["relax"]))
    P["spine"], P["neck"], P["head"] = (14 * lift * u, 0, 0), (16 * lift * u, 0, 0), (22 * lift * u, 0, 0)
    return P


def k_wait(f):
    P = stand(kw, K0, yaw_to(K0, HA), wide=1.2)
    both(P, A_GUARD, "fist")
    up = keyed([(J, -30), (LAND, 0)], f)
    P["neck"], P["head"] = (up * 0.4, 0, 0), (up * 0.6, 0, 0)
    return P


def k_run(f):
    w = walk(kw, [(RUN0, K0), (RUN1, K1)], f, step_frames=8, stride=1.1)
    return {**w, **walk_body(w, amp=30, lean=10)}


def k_swing(f):
    """He is there, his big right fist going up and back over his shoulder, his weight coming forward behind it. It is
    still up there when Hal's lands on his chin: his head goes back, and the blow walks him back."""
    at = (keyed([(HIT + 2, K1[0]), (FALL0, K2[0])], f), keyed([(HIT + 2, K1[1]), (FALL0, K2[1])], f))
    P = stand(kw, at, lerp(-90, YK, ease(clamp((f - HIT - 2) / (FALL0 - HIT - 2)))), wide=1.35, step=kf([(HIT + 2, -0.3), (HIT + 9, 0.25)], f))
    P.update(armseq([(KS0, A_GUARD), (KS1, (-44, 42, 0, 104, 0)), (HIT + 2, (-30, 52, 0, 100, 0)), (HIT + 10, (50, 56, 0, 30, 0))], f, "R"))
    P.update(armseq([(KS0, A_GUARD), (KS1, (50, 14, 0, 90, 0)), (HIT + 2, (24, 18, 0, 80, 0)), (HIT + 10, (44, 60, 0, 30, 0))], f, "L"))
    P.update(fingers("R", **HANDS["fist" if f < HIT + 4 else "open"])); P.update(fingers("L", **HANDS["fist" if f < HIT + 4 else "open"]))
    snap = kf([(HIT + 2, 0.0), (HIT + 8, 1.0), (FALL0, 0.7)], f)  # his head goes back AFTER the fist has been on it
    lean = kf([(KS0, 6), (KS1 - 3, -4), (HIT - 1, S.get("klean", (26,))[0])], f)
    tw = kf([(KS0, 0), (KS1, -24), (HIT, -8)], f) * (1 - snap)  # the shoulder back
    P["spine"], P["chest"], P["neck"], P["head"] = (lean * (1 - snap) - 22 * snap, tw * 0.4, 0), (lean * 0.25 * (1 - snap) - 12 * snap, tw * 0.6, 0), (-10 * (1 - snap) - 16 * snap, -tw * 0.4, 0), (-12 * (1 - snap) - 40 * snap, -tw * 0.4, 0)  # his chin up and out at the man below him
    return P


def kw_pose(f):
    if IN_A(f):
        return breathe(k_down(f), f, 4.0, 0.5)
    return breathe(seq(f, [(-99, k_wait, 0), (RUN0, k_run, 4), (RUN1 - 2, k_swing, 6), (FALL0, lambda g: k_down(g, ease(clamp((g - FALL0) / (FALL1 - FALL0)))), 6)]), f, 4.0, 0.5 if f > FALL1 else 1.0)


def kw_face(f):
    out = IN_A(f) or f >= HIT
    kw.act(f, ring=not IN_A(f), mood="sad" if out else "angry", mouth="grit" if RUN0 <= f < HIT else "open" if HIT <= f < FALL1 else None,
           blink=1.0 if HIT <= f < HIT + 6 or FALL1 <= f < FALL1 + 16 else blinks(f, 41))


Animator(kw).bake(A0, C1, kw_pose, kw_face)


# ------------------------------------------------------------------ the Guardian
def gd_pose(f):
    P = stand(gd, GC, YG)
    if IN_A(f):  # as the end leaves him: down on the step, his hands before his face
        P.update(arm("R", 76, 28, 0, 58, 0)); P.update(arm("L", 72, 28, 0, 58, 0))
        P.update(fingers("R", **HANDS["open"])); P.update(fingers("L", **HANDS["open"]))
        P["hip_z"] = -0.2
        P["spine"], P["neck"], P["head"] = (22, 0, 0), (8, 0, 0), (14, 0, 0)
        return hover(P, G_DOWN)
    send = keyed([(RUN0 - 10, 0), (RUN0 - 2, 1), (RUN1 - 4, 1), (RUN1 + 6, 0)], f)        # "take him": he points as Hal comes down
    fear = keyed([(HIT, 0), (HIT + 8, 0.4), (DR0 + 4, 0.4), (DR0 + 16, 1.0)], f)  # then his hands before his face
    P.update(arm("R", lerp(lerp(8, 82, send), 76, fear), 10 + 18 * fear, 0, lerp(18, 58, fear), 0)); P.update(arm("L", 72 * fear, 10 + 18 * fear, 0, 24 + 34 * fear, 0))
    P.update(fingers("R", **HANDS["point" if send > 0.5 else "open"])); P.update(fingers("L", **HANDS["open" if fear > 0.3 else "relax"]))
    up = keyed([(J, -30), (LAND, 0)], f)
    drop = keyed([(DR0 + 16, 0.0), (DR1 - 10, 1.0)], f)  # the light he stands on goes out
    P["hip_z"] = -0.2 * drop
    P["spine"], P["neck"], P["head"] = (-8 * fear + 30 * drop - 8 * drop, 0, 0), (up * 0.4 + 8 * drop, 0, 0), (up * 0.6 + 14 * drop, 0, 0)
    return hover(breathe(P, f, 6.0, 1 - drop), lerp(G_UP + 0.03 * math.sin(f * 0.11), G_DOWN, drop))


def gd_face(f):
    gd.act(f, mood="sad" if IN_A(f) or f >= DR1 else "angry" if f < HIT else "wide", talk=0.0 if IN_A(f) else talk_amount(f, RUN0 - 10, RUN1 - 4), blink=blinks(f, 17))


Animator(gd).bake(A0, C1, gd_pose, gd_face)

# ------------------------------------------------------------------ hands on bodies
_tail = lambda b: hal.rig.ob.matrix_world @ hal.rig.ob.pose.bones[b].tail
_headp = lambda b: hal.rig.ob.matrix_world @ hal.rig.ob.pose.bones[b].head
_flat = lambda: (_tail("f1a.R") + _tail("f2a.R") + _headp("f1a.R") + _headp("f2a.R")) / 4
_tip = lambda: (_tail("f0b.R") + _tail("tb.R")) / 2  # between his finger and thumb: that is what lands on the ring
def ringspot(f):  # just past the end of the man's first finger: the ring is drawn off to there
    b = tm.rig.ob.pose.bones["f0b.L"]
    h, t = tm.rig.ob.matrix_world @ b.head, tm.rig.ob.matrix_world @ b.tail
    return t + (t - h).normalized() * (0.1 + 0.1 * clamp((sc.frame_current - OFF + 1) / 4))  # (it is off: his fingers go on out past the end of the finger, not back across it)
jaw = surf(kw, lambda f: on_bone(kw, "head", *((lambda v: ((v[0], v[1], v[2]), v[3]))(S.get("jawat", (0.0, 0.0, 0.3, 0.05))))), pat=r"^(head|chin)$", off=S.get("jawgap", (0.06,))[0])  # the front of his chin
wrist = surf(tm, lambda f: on_bone(tm, "forearm.L", (0, 0, 0), 0.62) + Vector((-0.08, 0.04, 0.0)), pat=r"^fa\.L$", off=0.075)   # Hal's side of the forearm
contacts([
    (hal, "", "R", [(A0, 0), (ARR - 2, 0), (ARR + 8, 1), (OFF, 1), (OFF + 5, 0), (HIT - 5, 0), (HIT, 1), (HIT + 2, 1), (HIT + 7, 0), (C1, 0)], lambda f: ringspot(f) if IN_A(f) else jaw(f) + Vector(S.get("jawoff", (0.0, 0.0, 0.0))), 0.0,  # the front of his fist on the front of his chin, his arm straight behind it
     lambda: _tip() if IN_A(sc.frame_current) else _flat()),  # (the flat of his fist, not the end of his wrist)
    (hal, "", "L", [(A0, 0), (ARR - 4, 0), (ARR + 6, 1), (OFF + 5, 1), (OFF + 11, 0), (C1, 0)], lambda f: wrist(f) + Vector((0.0, 0.24, 0.07)) * (1 - ease(clamp((f - ARR + 2) / 7))), 0.0),  # his hand comes onto the wrist from its far side, not through the man's fingers
], [f for f in range(A0, C1 + 1) if ARR - 6 <= f <= OFF + 12 or HIT - 6 <= f <= HIT + 9], "CONTACT oa")

# ------------------------------------------------------------------ ring light
hand = lambda ch, s: (lambda f: on_bone(ch, f"hand.{s}", (0, 0, 0), 1.0))
hparts = lambda s: [o for o in hal.rig.parts if re.match(r"^hal-(palm|f\d[ab]|t[ab])\." + s + "$", o.name)]
hmat = lambda s: (lambda: hal.rig.ob.matrix_world @ hal.rig.ob.pose.bones["hand." + s].matrix)

ring_of = lambda f: ring_at(tm, "L", 0)
ringpt = lambda s: (lambda f: ring_at(hal, s))  # his light comes out of the RING, not out of the back of his hand
LOOP = lambda f: IN_A(f) or f > C1 - 12
H.flare("tcharge", ring_of, range(FALL1 - 2, F2 + 4), lambda f: keyed([(FALL1, 0.0), (F1, 1.0), (F2, 1.0), (F2 + 2, 0.0)], f) * (1 + 0.15 * math.sin(f * 0.9)), r=0.03, watts=60.0)  # his ring, coming up at Hal: it never fires

# the hand of light: his own left hand as he throws it out, shut on nothing, many times the size. It draws itself round
# the man in the air from below (a lattice, then solid): the palm at his back, the fingers round his body, his head and
# his ring arm out of the top of it. It holds him while the ring comes off, is undrawn from the top, and he drops.
GK = S.get("gk", (7.5,))[0]
grab = H.light_copy("grab", hparts("L"), THROW + 10, hmat("L"), "grab", k=GK, period=(0.03, 0.03, 0.3), lead=0.8)
_A = hmat("L")().inverted()  # (the scene still stands on the frame the copy was taken at)
_pt = lambda b, e: _A @ (hal.rig.ob.matrix_world @ getattr(hal.rig.ob.pose.bones[b], e))
_avg = lambda L: sum(L, Vector()) / len(L)
kn, mid, tips = (_avg([_pt(f"f{i}{seg}.L", e) for i in range(4)]) for seg, e in (("a", "head"), ("a", "tail"), ("b", "tail")))
yl = kn.normalized()                       # in the hand's own space: along it, wrist to knuckles
nl = tips - kn
nl -= yl * nl.dot(yl)
nl.normalize()                             # the way the fingers shut: out of the palm
hole = (kn * 1.4 + mid + tips) / 4         # the middle of what it holds
Ml = Matrix((yl, nl, yl.cross(nl))).transposed()
Mw = Matrix(((0, -1, 0), (-1, 0, 0), (0, 0, -1))).transposed()  # along it: from behind him, the way he flies; the palm: at his back as he hangs before Hal
GR = Mw @ Ml.inverted()
GROT = GR.to_euler("XYZ")
GOFF = Vector(S.get("goff", (0.0, 0.0, -0.12))) - GR @ (hole * GK)
_zs = [(GR @ (v.co * GK)).z for v in grab.children[0].data.vertices]
GZ0, GZ1 = min(_zs), max(_zs)
print("GRAB hole", tuple(round(v, 3) for v in hole * GK), "z", round(GZ0, 2), round(GZ1, 2), "yl", tuple(round(v, 2) for v in yl), "nl", tuple(round(v, 2) for v in nl))
G0, G1 = THROW + 5, CATCH                 # it starts to draw; it has him
gat = {}
key_tr(grab, A0 - 1, loc=(TK[0], YH, ZH), rot=GROT, scale=0.0)
for f in range(G0 - 1, DROP + 3):
    sc.frame_set(f)
    p = on_bone(tm, "spine", (0, 0, 0), 0.3) + GOFF
    gat[f] = p
    key_tr(grab, f, loc=p, rot=GROT, scale=1.0)
    lo, hi = p.z + GZ0 - 0.9, p.z + GZ1 + 0.05
    G.build_key("grab", f, lerp(lo, hi, clamp((f - G0) / (G1 - G0))) if f <= G1 else lerp(hi, lo, clamp((f - DROP + 8) / 8)))
key_tr(grab, DROP + 3, scale=0.0)
beam("grabbeam", 0.03, ringpt("L"), lambda f: gat.get(f, Vector((TK[0], YH, ZH))), range(G0 - 3, DROP + 2), lambda f: keyed([(G0 - 2, 0.0), (G0 + 1, 1.0), (DROP - 6, 1.0), (DROP - 1, 0.0)], f), r0=0.014)

# the fist of light: his own right fist as he throws it, seven times the size. It draws itself right before his fist
# (a lattice first, then solid), goes out along the line of his arm, lands knuckles first in the man's chest, drives
# him back, and is drawn back into the ring.
FK = 7.0
fist = H.light_copy("fist", hparts("R"), F1, hmat("R"), "fist", k=FK)
FLEN = 0.75 * FK / 7  # from its wrist (its origin) to its knuckles
_r = ring_at(hal, "R")
FD = (on_bone(tm, "chest", (0, 0, 0), 0.5) - _r).normalized()  # the way it goes: from his ring to the man's chest
_up = (Vector((0, 0, 1)) - FD * FD.z).normalized()
FROT = Matrix((-_up, FD, (-_up).cross(FD))).transposed().to_euler("XYZ")  # knuckles first, the back of it up
fpos = {}
for f in range(C0 - 1, C1 + 1):
    if f < F0 or f > F4:
        key_tr(fist, f, loc=_r, rot=FROT, scale=0.0)
        continue
    sc.frame_set(f)
    r = ring_at(hal, "R")
    rest = on_bone(tm, "chest", (0, 0, S.get("chest", (0.2,))[0]), 0.5) - FD * (FLEN + 0.04)  # its knuckles on his chest, and they STAY on it: it carries him off (v7)
    p = (r + FD * 0.1).lerp(rest, keyed([(F1, 0.0), (F2, 1.0)], f, strike))
    k = 1 - ease(clamp((f - F3) / (F4 - F3)))
    fpos[f] = p
    key_tr(fist, f, loc=p, rot=FROT, scale=max(k, 0.001))
    zc = (p + FD * FLEN * 0.8).z
    G.build_key("fist", f, 1e4 if f >= F1 else lerp(zc - 1.2, zc + 0.7, clamp((f - F0) / (F1 - 1 - F0))))  # drawn from under it up
beam("fistbeam", 0.035, ringpt("R"), lambda f: fpos.get(f, _r), range(F0 - 2, F4 + 2), lambda f: keyed([(F0 - 1, 0.0), (F0 + 2, 1.0), (F4 - 2, 1.0), (F4, 0.0)], f), r0=0.014)
for s in "LR":
    beam("drain" + s, 0.035, lambda f: LENS, ringpt(s), range(DR0 - 2, DR1 + 4), r0=0.13,
         width=lambda f, s=s: keyed([(DR0, 0.0), (DR0 + 5, 1.0), (DR1 - 6, 1.0), (DR1, 0.0)], f) * (1 + 0.25 * math.sin(f * 1.7 + (1.3 if s == "L" else 0))))

# the battery. The hook is AFTER he drained it (the last frame runs into the first): its window is dark there too.
glow, ring = bpy.data.materials["oa-glow"], G.ring_mat()
FULL, DRY_ = (1.25, S.get("bat", (500,))[0], 1.3), (0.5, 300, 2.0)  # (2600: the whole plaza went green)
for f, (k, e, r) in ((A0, DRY_), (A1 + 2, DRY_), (C0 - 2, FULL), (DR0, FULL), (DR1, DRY_), (C1, DRY_)):
    glow_key(glow, f, k); glow_key(ring, f, 0.9 * r)
    for o in bpy.data.objects:
        if o.type == "LIGHT" and o.name.startswith(("battery-light", "ob-light")):
            energy_key(o, f, e if o.name == "battery-light" else e * 60 / FULL[1])
for f, col in ((A0, "#0B2616"), (A1 + 2, "#0B2616"), (C0 - 2, "#12C24E"), (DR0, "#12C24E"), (DR1, "#0B2616"), (MO0, "#0B2616"), (MO1, "#1C1603"), (C1 - LT, "#1C1603"), (C1 - 5, "#0B2616"), (C1, "#0B2616")):
    color_key(glow, f, col)
his = kit.light("POINT", (HA[0], 2.4, -1.1), H.GLOW, 0, size=0.6, name="his-light", shadow=False)  # the light he took, on him
fear = kit.light("POINT", (0.0, 4.9, -5.5), "#FFC81E", 0, size=1.2, name="fear-light")              # what is in the window
for f, e in ((A0, 700), (A1 + 2, 700), (C0 - 2, 0), (DR0, 0), (DR1, 700), (C1, 700)):
    energy_key(his, f, e)
for f, e in ((A0, 0), (MO0, 0), (MO1, 4200), (C1 - LT, 4200), (C1 - 6, 0), (C1, 0)):
    energy_key(fear, f, e)

pinch = lambda f: (on_bone(hal, "f0b.R", (0, 0, 0), 1.0) + on_bone(hal, "tb.R", (0, 0, 0), 1.0)) / 2
H.flare("taken", pinch, range(OFF - 2, UP2 + 2), lambda f: keyed([(OFF - 1, 0.0), (OFF + 1, 1.0), (UP2 - 6, 1.0), (UP2 - 3, 0.0)], f) * (1 + 0.15 * math.sin(f * 0.9)), r=0.024, watts=40.0)
FISTS = list(range(A0, A1 + 1)) + list(range(DR0 - 4, C1 + 1))
fk = lambda f: keyed([(A0, 0.9), (LOOK, 0.9), (A1 - 12, 0.0)], f) if IN_A(f) else keyed([(DR0, 0.0), (DR0 + 6, 1.6), (DR1, 2.2), (DR1 + 10, 0.9), (C1, 0.9)], f)
H.flare("drainL", ringpt("L"), FISTS, fk, r=0.014, watts=300.0)  # (a small hot heart on the ring's face: a ball as big as the fist hid every ring on it)
H.flare("drainR", ringpt("R"), FISTS, fk, r=0.014, watts=300.0)

MK = S.get("mk", (2.0,))[0]
for f in range(A0, C1 + 1):
    if f < MO0 - 1 or f > C1 - 5:
        if f in (A0, MO0 - 2, C1 - 4, C1):
            key_tr(mon, f, loc=M_IN, rot=(math.radians(50), 0, 0), scale=0.001)
        continue
    out = keyed([(MO0, 0.0), (MO1, 1.0), (STR0 - 8, 1.0), (STR0, 1.1), (PUP0, 1.0), (PUP1, 0.9), (HEAD, 1.05), (REL0, 1.0), (C1 - LT, 1.0), (C1 - 6, 0.0)], f, ease)  # it comes; leans down as its strings go; draws back, and his arms come up with it; at the end it sinks back
    p = M_IN.lerp(M_OUT, out) + Vector((0.06 * math.sin(f * 0.37), 0, 0.05 * math.sin(f * 0.23)))
    key_tr(mon, f, loc=p, rot=(math.radians(50 + 5 * math.sin(f * 0.29)), math.radians(4 * math.sin(f * 0.41)), math.radians(7 * math.sin(f * 0.19))), scale=MK)

# its strings: threads of yellow light from its claws to his wrists and from its jaw to the crown of his head. They
# grow down onto him, hold him, and are drawn back up when it lets go. THIS is "working on him the whole time".
def string(name, a, b):
    grow = lambda f: keyed([(STR0, 0.0), (STR0 + 10, 1.0), (REL0, 1.0), (REL0 + 8, 0.0)], f)
    o = beam(name, 0.012, a, lambda f: Vector(a(f)).lerp(Vector(b(f)), grow(f)), range(STR0 - 1, REL0 + 10), lambda f: 1.0 if STR0 <= f <= REL0 + 8 else 0.0, color="#FFD21E", r0=0.012)
    o.data.materials[1] = H.edge_mat("#FFF2A0")
    return o


for s_, sx_ in (("L", 1), ("R", -1)):
    string("string" + s_, lambda f, sx_=sx_: mon.matrix_world @ Vector((sx_ * 1.0, -0.9, 0.5)), lambda f, s_=s_: on_bone(hal, f"hand.{s_}", (0, 0, 0), 0.0))
string("stringH", lambda f: mon.matrix_world @ Vector((0.0, -0.74, 0.88)), lambda f: on_bone(hal, "head", (0, 0, 0), 1.0))

# ------------------------------------------------------------------ the camera: each take one shot
V = lambda p, d: tuple(Vector(p) + Vector(d))
hk = lambda d: (HK[0] + d[0], HK[1] + d[1], ZH + d[2])       # from where the two of them hang in the air
ch_ = lambda t, d: V(hal_hip(t), d)                           # from his hips in the chase
CH_POS, CH_LOOK = (1.5, -2.4, 0.05), (-0.05, -0.7, 0.1)     # beside and ahead of him, level with him: his face and his fist coming at us
KEYS_A = [
    (A0, ch_(0, CH_POS), ch_(0, CH_LOOK), 26),
    (6, ch_(6, CH_POS), ch_(6, CH_LOOK), 26),
    (THROW + 4, ch_(THROW + 4, (1.4, -2.8, 0.0)), ch_(THROW + 4, (0.0, -0.9, 0.1)), 26),    # his hand goes out
    (CATCH - 8, ch_(CATCH - 8, (1.2, -6.6, -0.8)), ch_(CATCH - 8, (-0.3, -3.0, -0.6)), 26),  # back past the man he is after: the hand of light draws itself round him
    (CATCH + 2, hk((1.9, -4.4, 0.5)), hk((0.75, 0.0, 0.9)), 24),     # it has him; Hal comes up out of the distance
    (ARR + 4, hk((0.5, -3.6, 1.1)), hk((0.42, 0.0, 1.1)), 26),       # the two of them, side on: the wrist, the ring
    (OFF, hk((0.4, -2.7, 1.4)), hk((0.3, 0.0, 1.4)), 35),         # fast in: it comes off
    (UP1 + 6, hk((1.5, -0.45, 1.72)), hk((0.2, -0.18, 1.7)), 30),    # his face, the ring he holds up beside it
    (UP2 + 10, hk((1.75, -0.6, 1.5)), hk((0.1, 0.0, 1.45)), 28),     # both fists full of rings
    (LOOK - 4, hk((0.95, -2.3, 1.35)), hk((0.2, 0.0, 1.42)), 27),    # round him
] + join("ab", "out", lambda f: (HK[0], HK[1], ZH))
KEYS_C = join("bc", "in", lambda f: (HA[0], HA[1], fall_z(f)), lead=1) + [   # before him and above, as he comes down out of Oa's sky
    (APEX + 12, (HA[0] + 1.5, HA[1] - 2.9, fall_z(APEX + 12) + 1.3), (HA[0] + 0.2, HA[1], fall_z(APEX + 12) + 0.6), 23),  # round to his side as he comes down: the battery, the three who wait for him
    (LAND, (0.5, -1.3, 1.9), (0.35, 2.6, 1.2), 21),
    # the fight: ONE framing wide enough for the three of them, the camera on ONE slow drift to its right (Hal side on, his face to us; then round
    # behind him to the battery); one fast push on the blow, by the lens alone. (v6 had a new framing for every blow: "a slideshow")
    (LAND + 12, S.get("cam_f1", (-0.3, -1.9, 1.55)), S.get("cam_fl", (0.4, 3.0, 1.45)), 21),   # he stands up; the big man walks at him, his fist going up
    (HIT - 6, S.get("cam_f2", (-0.15, -1.92, 1.55)), S.get("cam_fl", (0.4, 3.0, 1.45)), 21),    # Hal's fist goes back
    (HIT + 1, S.get("cam_f3", (-0.05, -1.93, 1.55)), (0.35, 3.0, 1.6), 27),                    # fast in: the fist on his chin
    (HIT + 14, S.get("cam_f4", (0.2, -1.95, 1.55)), S.get("cam_fl", (0.4, 3.0, 1.45)), 21),   # out again: the big man goes down; behind him, the one on the step, his ring coming up
    (F2, S.get("cam_f5", (0.5, -2.0, 1.55)), S.get("cam_fl2", (0.5, 3.2, 1.55)), 21),       # the fist of light goes out of his ring, into the man's chest
    (F4, S.get("cam_f6", (0.7, -1.9, 1.5)), S.get("cam_fl3", (0.5, 3.2, 1.6)), 21),          # ... and on: it carries him out of the picture
    (DR0 - 4, S.get("cam_d1", (-1.6, -0.8, 0.8)), S.get("cam_d1l", (-0.5, 3.05, 1.65)), 20),  # behind him, low: his fists up, the window over him, the light coming down into them
    (DR1 - 18, S.get("cam_d2", (-1.4, -0.5, 0.8)), S.get("cam_d1l", (-0.5, 3.1, 1.7)), 20),   # held, a slow creep in, as it runs out
    (TF1 + 4, (-0.1, 0.4, 1.35), (-0.4, 2.6, 1.5), 28),              # his face, his rings
    (MO0, (-0.7, 0.5, 1.1), (-0.35, 2.6, 1.9), 24),                  # down a little: the dark window over him
    (MO1 + 4, S.get("cam_p1", (-0.45, -0.6, 0.95)), S.get("cam_pl", (-0.35, 3.2, 2.3)), 19),   # back and low: the thing comes out of the window, over him
    (STR0 + 6, S.get("cam_p2", (-0.4, -0.7, 0.95)), S.get("cam_pl", (-0.35, 3.2, 2.3)), 19),   # held, creeping: its strings come down onto him
    (PUP1 - 2, S.get("cam_p3", (-0.36, -0.78, 0.97)), S.get("cam_pl", (-0.35, 3.2, 2.3)), 19),  # held: his arms go up on them
    (HEAD + 2, S.get("cam_h1", (-0.36, 1.5, 1.53)), S.get("cam_hl", (-0.38, 2.6, 1.6)), 36),   # fast in: his face comes up. The eyes, the teeth
    (REL0 - 4, S.get("cam_h2", (-0.37, 1.58, 1.53)), S.get("cam_hl", (-0.38, 2.6, 1.6)), 38),  # held
    (c["ask"] + 8, S.get("cam_e1", (-0.45, 0.45, 1.0)), S.get("cam_e1l", (-0.35, 3.2, 2.25)), 19),  # back a step and low: Hal, his own eyes again, and the thing over him
    (c["monster2"] - 4, S.get("cam_e2", (-0.45, 0.3, 1.02)), S.get("cam_e1l", (-0.35, 3.2, 2.25)), 19),  # (his face over the caption, the thing whole over him)
    (C1 - LT + 2, S.get("cam_e3", (-0.2, 0.3, 1.1)), (-0.4, 2.6, 1.25), 22),  # down onto him: his knees bend, the man flies past
    (C1 - 5, ch_(-5, CH_POS), ch_(-5, CH_LOOK), 26),                 # he comes at us: we go back before him
    (C1, ch_(0, CH_POS), ch_(0, CH_LOOK), 26),                       # the first frame
]


def head(f):
    if A1 < f < C0:
        return None
    t = tt(f)
    if (IN_A(f) and f < ARR - 8) or f > C1 - LT:
        return hal_hip(t) + Vector((0, -0.5, 0.1))
    if IN_A(f):
        return Vector((HK[0], HK[1], ZH + 1.6)).lerp(Vector((HK[0], HK[1], ZH)) + Vector(H.RING_J), ease(clamp((f - LOOK + 4) / 12)))  # sharp on the ring as we go in onto it
    if f < LAND:
        return Vector((HA[0], HA[1], fall_z(f) + 0.6))
    return Vector((HA[0], HA[1], 1.6))


sharp = lambda f: Vector((HA[0], HA[1] - 0.1, 1.69)) if HEAD - 6 <= f < REL0 + 4 else Vector((HA[0], HA[1], 1.6)).lerp(Vector((0.0, 6.0, 4.6)), 0.3) if MO1 - 4 <= f < HEAD - 6 else head(f) or Vector((HA[0], HA[1], 1.6))  # his face when we are in on it (v6: it was soft); him and the thing while we look at both
S["watch"] = head
Glide(S["cam"], [KEYS_A, KEYS_C], focus=sharp, fstop=4.0, soft=4.0, rigid=[(C0, C0 + 9)]).bake([(A0, A1), (C0, C1)])

bpy.context.scene.frame_set(H.JOIN["ab"]["f0"] + 4); print("RINGAT oa", tuple(round(v, 3) for v in (H.ring_at(hal, "R") - Vector((HK[0], HK[1], ZH)))))
