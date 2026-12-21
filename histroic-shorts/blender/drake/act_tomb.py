# What Drake does in the tomb (takes a, c and h): the marks, his poses and his face. shot_tomb.py puts it on him, and moves
# the things round him by the same marks. No set is built here.
from dcommon import *
import tomb

c = C
(A0, A1), (C0, C1), (H0, H1) = (SHOTS[k][1:] for k in "ach")
OUT = (30, 75, 0, 40, 0)                # the flare held out to the side, off his face
RX, RY = -0.88, 3.38                    # the rope
AT = (RX + 0.3, RY + 0.16)              # where he hangs and lands: the rope beside his right shoulder, never across his face
DOWN_AT = (AT[0] + 0.18, AT[1] + 0.07)  # and where his boots come down: he pushes off it as he lets go
SPOT = (0.1, 2.6)                       # where he walks out to, under the hole
Z0, Z1 = 1.35, 0.5                      # how high he is (his feet off the bricks) at the first frame, and when he lets go
FLARE_L, FLARE_R = {"L": "grip", "R": "relax"}, {"L": "grip", "R": "open"}
dr = D.Drake()

# ================================================================== a: the way in
LET, LAND = 20, 27                      # he lets go of the rope; his boots hit the bricks
UP0 = LAND + 11                         # he stands up out of the crouch
WALK0, WALK1 = LAND + 19, LAND + 50     # and walks out from behind the rope
TURN0, TURN1 = c["buried"] - 14, c["buried"] + 6   # round to the corridor


def height(f):
    """His feet off the bricks: sliding faster and faster, then falling."""
    if f <= LET:
        return lerp(Z0, Z1, (max(0, f) / LET) ** 1.4)
    t = f - LET
    return max(0.0, Z1 - (Z0 - Z1) * 1.4 / LET * t - 0.5 * G * t * t)


def on_rope(z, k=1.0):
    """The right fist over his head on the rope, the flare held out, one knee up and the rope between his boots."""
    P = stand(dr, AT, 0.0, wide=0.8)
    x, y, _, yaw = P["root"][:4]
    P["root"] = (x, y, z, yaw)
    for s, (fw, up) in (("L", (0.16, 0.2)), ("R", (0.05, 0.02))):
        fx, fy, fz, fyaw = P["feet"][s][:4]
        P["feet"][s] = (fx * 0.6 + x * 0.4, fy - fw, fz + z + up * k, fyaw, 18)
    P["hip_z"] = -0.08
    P.update(arm("R", 150, 14, 0, 24, 0))
    P.update(arm("L", 40, 62, 0, 50, -10))
    P["spine"], P["chest"] = (-6, 0, 4), (-4, 0, 2)
    return look(hands(P, "grip"), nod=-6, side=8)


def fall_(f):
    """Let go: the arm comes off the rope, the legs reach for the floor."""
    z, u = height(f), clamp((f - LET) / (LAND - LET))
    P = stand(dr, (lerp(AT[0], DOWN_AT[0], u), lerp(AT[1], DOWN_AT[1], u)), 0.0, wide=1.25)
    x, y, _, yaw = P["root"][:4]
    P["root"] = (x, y, z, yaw)
    for s in "LR":
        fx, fy, fz, fyaw = P["feet"][s][:4]
        P["feet"][s] = (fx, fy, fz + z, fyaw, 8)
    P.update(arm("R", 80, 46, 0, 40, 0)); P.update(arm("L", 40, 70, 0, 50, -10))
    return look(hands(P, FLARE_R), nod=8)


def crouch(f):
    """Down on the bricks: knees deep, the right arm back for balance (clear of the rope), the flare out."""
    sink = kf([(LAND, 0.0), (LAND + 4, 1.0), (LAND + 9, 0.92)], f)
    P = stand(dr, DOWN_AT, 0.0, wide=1.6, step=-0.1)
    P["hip_z"] = -0.46 * sink
    P["spine"], P["chest"] = (24 * sink, 0, 0), (8 * sink, 0, 0)
    P.update(arm("R", -34, 26, 0, 22, 0)); P.update(arm("L", *OUT))
    return look(hands(P, FLARE_R), nod=-22 * sink, side=kf([(LAND + 3, 0), (LAND + 10, 20)], f))


def rise(f):
    P = stand(dr, DOWN_AT, 0.0, wide=1.5, step=-0.1)
    P.update(arm("R", -10, 14, 0, 26, 0)); P.update(arm("L", *OUT))
    P["spine"] = (4, 0, 0)
    return look(hands(P, FLARE_L), nod=-4, side=20)


HELD = (28, 80, -60, 30, 0)  # the flare upright like a torch, at arm's length beside him: well away from his hair


def out(f):
    """Out from behind the rope into the light, looking up and round at the place."""
    w = walk(dr, [(WALK0, DOWN_AT), ((WALK0 + WALK1) / 2, (-0.18, 3.1)), (WALK1, SPOT)], f, stride=0.42)
    P = {**w, **walk_body(w, amp=12, lean=4)}
    P.update(armseq([(WALK0, OUT), (WALK1 - 12, OUT), (WALK1 + 3, HELD), (WALK1 + 13, (22, 94, -60, 30, 0)), (WALK1 + 26, (36, 74, -60, 30, 0)), (TURN0 + 2, HELD)], f, "L"))
    P.update(armseq([(WALK1 - 6, (8 - 10 * w.get("swing", 0), 12, 0, 22, 0)), (WALK1 + 8, (14, 26, 0, 52, -20))], f, "R"))
    P["spine"] = (kf([(WALK1 - 8, 4), (WALK1 + 6, -6)], f), 0, kf([(WALK1, 0), (WALK1 + 12, -5), (WALK1 + 27, 5)], f))
    side = kf([(WALK0, 20), (WALK0 + 14, -26), (WALK1 - 8, -26), (WALK1 + 8, -52), (WALK1 + 14, -52), (WALK1 + 27, 14), (TURN0 - 2, 14)], f)
    return look(hands(P, FLARE_L), nod=kf([(WALK0, -4), (WALK1, -10), (WALK1 + 8, -20), (WALK1 + 18, -24), (WALK1 + 30, -12)], f), side=side)


def round_(f):
    """Round to the corridor; the flare goes out in front of him, at them, and he leans back from what he sees."""
    P = turn(dr, SPOT, 30.0, 184.0, TURN0, TURN1, f)
    P.update(armseq([(TURN0, HELD), (TURN1 - 2, (92, 26, 0, 24, -10)), (TURN1 + 14, (96, 30, 0, 18, -10)), (A1 - 40, (88, 16, 0, 26, -10))], f, "L"))
    P.update(armseq([(TURN0, (8, 12, 0, 18, 0)), (TURN1 + 4, (4, 24, 0, 40, 0))], f, "R"))
    P["spine"] = (kf([(TURN1, 2), (TURN1 + 10, -5)], f), 0, 0)
    return look(hands(P, FLARE_R), nod=-2, side=kf([(TURN0, 34), (TURN1 - 4, 0)], f))


def pose_a(f):
    return acts(f, [(-99, lambda f: on_rope(height(f)), 0), (LET, fall_, 4), (LAND, crouch, 3), (UP0, rise, 12), (WALK0, out, 8), (TURN0, round_, 8)])


# ================================================================== c: the crossbow
STEP0, STEP1 = c["fire"] + 1, c["fire"] + 11      # his boot goes to the stone, and it gives
TRIG = c["gets"] + 9                              # the trigger drops
SNAP = c["rotted"] - 2                            # the bow comes apart
DROP = SNAP + 7                                   # the bolt slides out of it
GO = c["bet"] - 2                                 # he walks on
CX = 0.12
STOP = (CX, 2.12)


def c_walk(f):
    w = walk(dr, [(C0 - 30, (0.3, 5.0)), (STEP0 - 4, STOP)], f, stride=0.46)
    P = {**w, **walk_body(w, amp=14, lean=5)}
    P.update(arm("L", OUT[0] + 5 * w.get("swing", 0), OUT[1], 0, OUT[3], 0))
    return look(hands(P, FLARE_L), nod=4, side=16 * math.sin((f - C0) * 0.045))


def on_stone(f):
    """One boot on the stone that gave (it stays there), the weight half on it."""
    u = ease(clamp((f - STEP0) / (STEP1 - STEP0)))
    P = stand(dr, (STOP[0], STOP[1] - 0.2 * u), 0.0, wide=1.1)
    base = stand(dr, STOP, 0.0, wide=1.1)["feet"]
    sunk = kf([(STEP1, 0.037), (STEP1 + 3, 0.0, strike)], f)
    x, y, z, yaw = base["R"]
    P["feet"] = {"L": base["L"], "R": (lerp(x, tomb.PLATE[0], u), lerp(y, tomb.PLATE[1] + 0.05, u), z + 0.09 * math.sin(math.pi * u) + sunk * u, yaw)}
    P["hip_z"] = -0.035 * u
    return P


def c_step(f):
    P = on_stone(f)
    P.update(arm("L", *OUT)); P.update(armseq([(STEP1, (4, 12, 0, 18, 0)), (STEP1 + 7, (22, 40, 0, 40, -30))], f, "R"))
    return look(hands(P, FLARE_R if f > STEP1 else FLARE_L), nod=kf([(STEP0, 6), (STEP1 + 4, 6), (STEP1 + 11, 26), (STEP1 + 22, 26), (STEP1 + 29, 0)], f),
                side=kf([(STEP1 + 20, 0), (STEP1 + 29, -62)], f))


def c_flinch(f):
    """The trigger drops: he throws his free arm up in front of his face and folds away from it."""
    P = on_stone(f)
    k = kf([(TRIG + 2, 0), (TRIG + 9, 1), (TRIG + 24, 1), (TRIG + 34, 0.45), (SNAP - 3, 0.4), (SNAP + 3, 0.9)], f)
    P["hip_z"] = -0.05 - 0.14 * k
    P["spine"], P["chest"] = (12 * k, -14 * k, 14 * k), (8 * k, -8 * k, 8 * k)
    P.update(armseq([(TRIG + 2, (22, 40, 0, 40, -30)), (TRIG + 9, (88, 34, 0, 96, 0)), (TRIG + 24, (88, 34, 0, 96, 0)), (TRIG + 34, (58, 44, 0, 84, 0))], f, "R"))
    P.update(armseq([(TRIG + 2, OUT), (TRIG + 9, (46, 84, 0, 30, 0))], f, "L"))
    return look(hands(P, FLARE_R), nod=14 * k, side=kf([(TRIG + 2, -62), (TRIG + 9, 24), (TRIG + 25, 24), (TRIG + 35, -48)], f))


def c_look(f):
    """He straightens, looks down at the bolt by his boot, and up again, very pleased."""
    P = on_stone(f)
    P.update(arm("L", *OUT))
    P.update(armseq([(SNAP + 2, (58, 44, 0, 84, 0)), (SNAP + 18, (6, 18, 0, 30, 0)), (c["bet"] - 16, (6, 18, 0, 30, 0)), (c["bet"] - 8, (24, 40, 0, 96, 0))], f, "R"))
    return look(hands(P, FLARE_L if f < c["bet"] - 16 else FLARE_R), nod=kf([(SNAP + 4, 6), (DROP + 10, 34), (DROP + 26, 34), (DROP + 34, -6)], f),
                side=kf([(SNAP, -48), (DROP + 10, -30), (DROP + 26, -30), (DROP + 34, 6)], f), tilt=kf([(DROP + 28, 0), (DROP + 36, 8)], f))


def c_go(f):
    w = walk(dr, [(GO, (CX, STOP[1] - 0.2)), (GO + 60, (0.25, -0.9))], f, stride=0.5)
    P = {**w, **walk_body(w, amp=20, lean=6)}
    P.update(arm("L", *OUT))
    return look(hands(P, FLARE_L), nod=-2, side=4)


def pose_c(f):
    return acts(f, [(-99, c_walk, 0), (STEP0 - 4, c_step, 5), (TRIG, c_flinch, 3), (SNAP - 1, c_look, 14), (GO, c_go, 8)])


# ================================================================== h: careful, and the way out
BACK0, BACK1 = H0 - 6, c["shambhala"] - 6          # he tiptoes backward
P0, P1 = (-0.55, 4.4), (0.35, 6.12)                # from here into the soldier behind him
P2 = (0.0, 5.93)                                  # a step aside as he turns round to it, so we see them go
BUMP = BACK1 + 3
TIP0 = BUMP + 4                                   # it starts to go
ROOF = c["head"] - 4                              # the roof comes down
RUN0, RUN1 = ROOF - 6, ROOF + 18
DUCK = (0.2, 4.15)
EMERGE0, EMERGE1 = c["alive"] - 16, c["alive"] + 14
FREE = (0.12, 2.75)                               # where he stands and coughs
COUGH = [c["coughing"] - 2, c["coughing"] + 10, c["coughing"] + 25]
SHOW = c["hands"] - 6                             # his empty hands
LEAVE, GRAB = c["wins"] - 12, c["wins"] + 2       # to the rope
FLARE_OUT = ROOF - 5                              # the flare is knocked out of his hand
cough = lambda f: max(pulse(f, t, 2, 1, 7) for t in COUGH)


def h_tiptoe(f):
    w = pace(dr, P0, P1, (8.0, 0.0), BACK0, BACK1, 8, f, lift=0.13, wide=0.95, toes=16)
    sw = w["swing"]
    P = {**w, "spine": (7, -4 * sw, 6 * sw), "chest": (3, -4 * sw, 0)}
    P.update(arm("L", 24, 60 + 9 * sw, 0, 44, -20)); P.update(arm("R", 24, 58 - 9 * sw, 0, 44, -30))
    return look(hands(P, FLARE_R), nod=6, side=kf([(c["careful"] - 30, 0), (c["careful"] - 18, 34), (c["careful"] + 2, 34), (c["careful"] + 16, -22), (c["careful"] + 34, -22), (BACK1 - 6, 0)], f))


def h_bump(f):
    """His back meets something. He goes stiff."""
    k = kf([(BUMP, 0), (BUMP + 3, 1)], f)
    P = stand(dr, P1, 0.0, wide=0.95)
    P["spine"], P["chest"] = (7 - 12 * k, 0, 0), (3 - 8 * k, 0, 0)
    P.update(arm("L", 30, 54, 0, 52, -20)); P.update(arm("R", 30, 52, 0, 52, -40))
    return look(hands(P, FLARE_R), nod=-6 * k)


def h_reach(f):
    """Round to it, too late: his free hand goes after it."""
    a, b = TIP0 + 6, TIP0 + 20
    k = ease(clamp((f - a) / 14))
    P = turn(dr, (lerp(P1[0], P2[0], k), lerp(P1[1], P2[1], k)), 0.0, -160.0, a, b, f)
    P.update(armseq([(a, (30, 54, 0, 52, -20)), (a + 5, (100, 40, 0, 60, 0)), (b + 2, (128, 26, 0, 44, 0))], f, "L"))
    P.update(armseq([(a, (30, 52, 0, 52, -40)), (b - 3, (14, 14, 0, 100, -30)), (b + 7, (86, 10, 0, 12, -30))], f, "R"))
    P["spine"] = (kf([(b - 6, 0), (b + 2, 12), (b + 14, 12), (b + 20, -8)], f), 0, 0)
    return look(hands(P, FLARE_R), nod=kf([(b + 14, 4), (b + 22, -34)], f), side=kf([(a - 6, 0), (a + 2, -50), (b, 0)], f))


def cover(P):
    """Both arms over his head."""
    P.update(arm("L", 130, 30, -50, 60, 0)); P.update(arm("R", 130, 30, -50, 60, 0))
    P["spine"], P["chest"] = (22, 0, 0), (10, 0, 0)
    return look(hands(P, "relax"), nod=24)


def h_run(f):
    """Round on his first step, and out from under it."""
    P = pace(dr, P2, DUCK, lambda t: lerp(-160.0, 0.0, ease(clamp(t / 0.4))), RUN0, RUN1, 5, f, lift=0.12)
    P["hip_z"] = -0.12
    return cover(P)


def h_duck(f):
    P = stand(dr, DUCK, 0.0, wide=1.5, step=-0.12)
    P["hip_z"] = kf([(RUN1, -0.12), (RUN1 + 7, -0.44), (EMERGE0 - 8, -0.44), (EMERGE0, -0.1)], f)
    return cover(P)


def h_emerge(f):
    """Out of the dust, unsteady, one arm feeling the way."""
    w = pace(dr, DUCK, FREE, 0.0, EMERGE0, EMERGE1, 5, f, lift=0.06, wide=1.25)
    sw = w["swing"]
    P = {**w, "spine": (18, 0, 9 * sw), "chest": (8, 0, 4 * sw)}
    P.update(arm("L", 20, 34, 0, 40, 0)); P.update(armseq([(EMERGE0, (96, 20, 0, 50, 0)), (EMERGE1 - 6, (70, 20, 0, 40, -20))], f, "R"))
    return look(hands(P, "open"), nod=12, side=10 * sw)


def h_cough(f):
    """Bent over, a hand on his knee, a fist at his mouth; every cough goes through his whole back."""
    j = cough(f)
    P = stand(dr, FREE, 0.0, wide=1.35, step=-0.06)
    P["hip_z"] = -0.1 - 0.03 * j
    P["spine"], P["chest"] = (27 + 9 * j, 0, 0), (14 + 7 * j, 0, 0)
    P.update(arm("L", 34, 12, 0, 16, 0)); P.update(arm("R", 58, -4, 0, 128, 0))
    return look(hands(P, {"L": "relax", "R": "fist"}), nod=2 + 16 * j)


def h_empty(f):
    """He opens both hands and looks: nothing. A shrug."""
    P = stand(dr, FREE, 0.0, wide=1.2, step=-0.06)
    k = pulse(f, SHOW + 32, 5, 8, 8)
    a = (kf([(SHOW, 10), (SHOW + 10, 22), (SHOW + 32, 22), (SHOW + 38, 16)], f), kf([(SHOW + 10, 14), (SHOW + 32, 14), (SHOW + 38, 34)], f), 0, 74 + 14 * k, 50)
    P.update(arm("L", *a)); P.update(arm("R", *a))
    P["chest"] = (-5 * k, 0, 0)
    return look(hands(P, "open"), nod=kf([(SHOW, 14), (SHOW + 8, 26), (SHOW + 28, 26), (SHOW + 36, -4)], f), side=kf([(SHOW + 6, 0), (SHOW + 12, 24), (SHOW + 18, 24), (SHOW + 25, -24), (SHOW + 30, -24), (SHOW + 36, 0)], f), tilt=8 * k)


def h_leave(f):
    """A look back at them, and to the rope."""
    P = pace(dr, FREE, AT, 0.0, LEAVE, GRAB, 3, f, lift=0.1)
    P["spine"] = (4, 0, 0)
    P.update(armseq([(LEAVE, (34, 34, 0, 80, 20)), (GRAB, (150, 2, 0, 30, 0))], f, "R")); P.update(armseq([(LEAVE, (34, 34, 0, 80, 20)), (GRAB + 2, (66, 0, 0, 60, 0))], f, "L"))
    return look(hands(P, "grip"), nod=-10, side=kf([(LEAVE, 0), (LEAVE + 6, 40), (GRAB, 0)], f))


climb_z = lambda f: kf([(GRAB, 0.0), (GRAB + 11, 0.6), (GRAB + 15, 0.62), (GRAB + 24, 1.1), (H1, Z0)], f)


def h_climb(f):
    P = on_rope(climb_z(f), kf([(GRAB, 0.2), (GRAB + 9, 1.8), (GRAB + 15, 0.4), (GRAB + 22, 1.6), (H1, 1.0)], f))
    P.update(armseq([(GRAB, (70, 10, 0, 60, 0)), (H1 - 10, (70, 10, 0, 60, 0)), (H1, (40, 62, 0, 50, -10))], f, "L"))  # (the last frame is the first)
    return P


def pose_h(f):
    return acts(f, [(-99, h_tiptoe, 0), (BUMP - 2, h_bump, 4), (TIP0 + 6, h_reach, 5), (RUN0, h_run, 6), (RUN1, h_duck, 5), (EMERGE0, h_emerge, 8), (EMERGE1 + 2, h_cough, 9), (SHOW - 4, h_empty, 11), (LEAVE, h_leave, 7), (GRAB, h_climb, 5)])


# ------------------------------------------------------------------ all of it
def drake_pose(f):
    if f < C0 - 60:
        return breathe(pose_a(f), f, 0.0, 0.0 if f < UP0 else 1.0)
    if f < H0 - 60:
        return breathe(pose_c(f), f)
    return breathe(pose_h(f), f, 0.0, 0.0 if f > GRAB else 1.0)


def drake_face(f):
    if f < C0 - 60:
        dr.act(f, mood=step([(0, "neutral"), (LET, "wide"), (WALK0 + 4, "smirk"), (TURN0, "neutral")], f), blink=blinks(f, 3), gaze=kf([(WALK0, (0, 0)), (WALK1, (-0.6, 0.6)), (WALK1 + 9, (1, 0.4)), (TURN0, (0, 0))], f))
    elif f < H0 - 60:
        shut = kf([(TRIG + 3, 0), (TRIG + 6, 1), (TRIG + 24, 1), (TRIG + 29, 0)], f)
        dr.act(f, mood=step([(0, "neutral"), (STEP1 + 1, "wide"), (c["bet"] - 22, "smirk")], f), mouth=step([(0, None), (STEP1 + 1, "line"), (TRIG + 2, "grit"), (SNAP + 2, "open"), (DROP + 24, None)], f),
               blink=max(shut, blinks(f, 5) if f < STEP0 or f > DROP + 20 else 0.0), gaze=kf([(STEP1 + 12, (0, 0)), (STEP1 + 16, (-1.6, 0)), (TRIG + 3, (-1.6, 0)), (TRIG + 30, (-1.2, 0)), (SNAP + 6, (-0.6, -0.6)), (DROP + 26, (0, -0.4)), (DROP + 32, (0, 0))], f))
    else:
        mouths = [(0, "grit"), (BUMP, "line"), (TIP0 + 8, "open"), (RUN0 + 2, "grit"), (EMERGE0, "open"), (EMERGE1, "line")] + [v for t in COUGH for v in ((t, "open"), (t + 7, "line"))] + [(SHOW, "frown"), (LEAVE, "line")]
        dr.act(f, mood=step([(0, "neutral"), (BUMP, "wide"), (RUN0 + 2, "angry"), (EMERGE0, "sad"), (LEAVE, "neutral")], f), mouth=step(mouths, f),
               blink=max(cough(f), blinks(f, 8) if f < BUMP or f > SHOW else 0.0), gaze=kf([(BUMP, (0, 0)), (BUMP + 3, (0, 0)), (BUMP + 7, (-1.4, 0.2)), (TIP0 + 14, (0, 0))], f))
