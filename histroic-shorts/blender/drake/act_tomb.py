# What Drake does in the tomb (takes a, c and h of shots.py): the marks, his poses and his face. shot_tomb.py puts it on
# him, and moves the things round him by the same marks. No set is built here.
from dcommon import *
import tomb

c = C
(A0, A1), (C0, C1), (H0, H1) = (SHOTS[k][1:] for k in "ach")
OUT = (30, 75, 0, 40, 0)                # the flare held out to the side, off his face
FLARE_L, FLARE_R = {"L": "grip", "R": "relax"}, {"L": "grip", "R": "open"}
dr = D.Drake()

# ================================================================== a: the click
STOP = (0.12, 2.12)                     # he walked to here; his right boot is on the stone ahead of him
SHUT = 25                               # the slab over the niche drops
BOW0, BOW1 = SHUT + 6, SHUT + 24        # the crossbow comes out of the wall
CLICK = c["clicked"] - 2                # and locks on him
SWAY = [(CLICK + 14, 0.0), (CLICK + 23, 1.0), (CLICK + 33, 1.0), (CLICK + 44, -1.0), (CLICK + 53, -1.0), (CLICK + 62, 0.0)]  # he leans one way, the other
PUSH0, PUSH1, SNAPB = c["pointing"] - 1, c["pointing"] + 9, c["head"] - 4  # a finger on the bolt, out of the way with it, and it comes straight back
sway = lambda f: kf(SWAY, f)

ROPE0 = c["broke"] - 14                 # (how he got there) he comes down through the roof
RX, RY = -0.88, 3.38                    # the rope
AT = (RX + 0.3, RY + 0.16)              # where he hangs and lands: the rope beside his right shoulder, never across his face
DOWN_AT = (AT[0] + 0.18, AT[1] + 0.07)
Z0, Z1 = 3.3, 0.5                       # how high his feet are when we first see him, and when he lets go
LET, LAND = c["broke"] + 9, c["broke"] + 16
TURN0, TURN1 = LAND + 13, LAND + 33     # round to the corridor
FRONT = (0.02, 4.0)
SHOWN = c["emperor"] - 4                # the flare held out at them


def on_stone(f, u=1.0):
    """His right boot on the stone that gave (it stays there), the weight half on it."""
    P = stand(dr, (STOP[0], STOP[1] - 0.2 * u), 0.0, wide=1.1)
    base = stand(dr, STOP, 0.0, wide=1.1)["feet"]
    x, y, z, yaw = base["R"]
    sunk = kf([(-8, 0.16), (1, 0.037, strike), (2, 0.037), (5, 0.0, strike)], f) if f < 200 else 0.0  # (the last frame of the film is the one before 0)
    P["feet"] = {"L": base["L"], "R": (lerp(x, tomb.PLATE[0], u), lerp(y, tomb.PLATE[1] + 0.05, u), z + sunk, yaw)}
    P["hip_z"] = -0.035 * u
    return P


def a_step(f):
    """The stone goes down under him: he stops dead, both arms out."""
    P = on_stone(f)
    k = kf([(2, 0), (8, 1), (15, 0.6)], f)
    P["hip_z"] = -0.035 - 0.09 * k
    P["spine"], P["chest"] = (lerp(8, 2, k), 0, 0), (lerp(4, 0, k), 0, 0)
    P.update(armseq([(0, (24, 52, 0, 40, 0)), (3, (24, 52, 0, 40, 0)), (11, (40, 88, 0, 24, 0))], f, "L"))
    P.update(armseq([(0, (-14, 14, 0, 30, 0)), (3, (-14, 14, 0, 30, 0)), (11, (34, 66, 0, 34, -30))], f, "R"))
    return look(hands(P, FLARE_R), nod=kf([(0, 10), (3, 10), (9, 30), (15, 30), (21, 2)], f), side=kf([(15, 0), (22, -38)], f))


def a_flinch(f):
    """The slab drops beside him and that thing comes out of the wall: he shrinks away from it, a hand up at it."""
    P = on_stone(f)
    j = pulse(f, SHUT + 4, 3, 2, 8)
    k = kf([(SHUT + 1, 0), (SHUT + 7, 0.6), (BOW1, 1), (CLICK - 1, 0.85), (CLICK + 3, 1.15), (CLICK + 9, 0.9)], f)
    P["hip_z"], P["hip_x"] = -0.06 - 0.08 * j - 0.04 * k, 0.05 * k
    P["spine"], P["chest"] = (-7 * k, -8 * k, 7 * k), (-3 * k, -4 * k, 3 * k)
    P.update(armseq([(SHUT + 1, (34, 66, 0, 34, -30)), (SHUT + 8, (70, 50, 0, 80, -20)), (BOW1 + 2, (52, 40, 0, 96, -30)), (CLICK, (52, 40, 0, 96, -30)), (CLICK + 7, (34, 34, 0, 118, -30))], f, "R"))
    P.update(armseq([(SHUT + 1, (40, 88, 0, 24, 0)), (SHUT + 9, OUT)], f, "L"))
    return look(hands(P, FLARE_R), nod=-6 * j - 5 * pulse(f, CLICK + 2, 2, 6, 6), side=kf([(SHUT, -38), (BOW1, -46), (CLICK + 10, -40)], f), tilt=6 * k)


def a_lean(f):
    """He leans out of its way, and it follows; the other way, and it follows."""
    s = sway(f)
    P = on_stone(f)
    P["hip_z"], P["hip_x"] = -0.06 - 0.06 * abs(s), 0.13 * s
    P["spine"], P["chest"] = (-4, 0, 24 * s), (-2, 0, 11 * s)
    P.update(arm("L", 30, 66 + 14 * s, 0, 40, 0)); P.update(arm("R", 24, 40 - 14 * s, 0, 92, -30))
    return look(hands(P, FLARE_R), nod=2, side=-38, tilt=-20 * s)  # (the head stays level: only it moves aside)


def a_push(f):
    """One finger on the bolt: gently, aside. It is back before the finger is down."""
    P = on_stone(f)
    k = kf([(PUSH0 - 8, 0), (PUSH0, 1), (SNAPB, 1), (SNAPB + 5, 0)], f)
    r = kf([(SNAPB, 0), (SNAPB + 5, 1), (SNAPB + 12, 0.8)], f)
    P["hip_z"], P["hip_x"] = -0.06 - 0.05 * r, 0.03 * r
    P["spine"], P["chest"] = (kf([(PUSH0 - 8, -4), (PUSH0, 5), (SNAPB, 5), (SNAPB + 5, -10)], f), -10 * k, 5 * r), (-4 * r, -6 * k, 0)
    P.update(arm("L", *OUT)); P.update(armseq([(PUSH0 - 9, (24, 40, 0, 92, -30)), (PUSH0, (76, 26, 0, 30, 0)), (SNAPB, (76, 26, 0, 30, 0)), (SNAPB + 6, (30, 40, 0, 116, -40))], f, "R"))
    return look(hands(P, {"L": "grip", "R": "point" if PUSH0 - 6 < f < SNAPB + 1 else "open"}), nod=kf([(PUSH0, 3), (SNAPB, 3), (SNAPB + 5, -9)], f), side=-38, tilt=kf([(PUSH0, 5), (SNAPB, 5), (SNAPB + 4, 0)], f))


# ------------------------------------------------------------------ down the rope
def height(f):
    """His feet off the bricks: sliding faster and faster, then falling."""
    if f <= LET:
        return lerp(Z0, Z1, (clamp((f - ROPE0) / (LET - ROPE0))) ** 1.3)
    t = f - LET
    return max(0.0, Z1 - (Z0 - Z1) * 1.3 / (LET - ROPE0) * t - 0.5 * G * t * t)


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
    return look(hands(P, "grip"), nod=10, side=8)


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
    sink = kf([(LAND, 0.0), (LAND + 4, 1.0), (LAND + 8, 0.9), (TURN0 + 2, 0.25)], f)
    P = stand(dr, DOWN_AT, 0.0, wide=1.6, step=-0.1)
    P["hip_z"] = -0.46 * sink
    P["spine"], P["chest"] = (24 * sink, 0, 0), (8 * sink, 0, 0)
    P.update(arm("R", -34, 26, 0, 22, 0)); P.update(arm("L", *OUT))
    return look(hands(P, FLARE_R), nod=-22 * sink, side=kf([(LAND + 3, 0), (LAND + 10, 30)], f))


def a_round(f):
    """Round to the corridor in three steps; the flare goes out in front of him, and he leans back from what it shows him."""
    P = pace(dr, DOWN_AT, FRONT, (0.0, 184.0), TURN0, TURN1, 3, f, lift=0.09)
    P.update(armseq([(TURN0, OUT), (SHOWN - 8, (54, 60, 0, 40, 0)), (SHOWN, (96, 24, 0, 18, -10)), (A1, (90, 16, 0, 26, -10))], f, "L"))
    P.update(armseq([(TURN0, (-10, 20, 0, 24, 0)), (SHOWN + 3, (8, 30, 0, 44, -20))], f, "R"))
    P["spine"] = (kf([(TURN1, 4), (SHOWN, 2), (SHOWN + 9, -8)], f), 0, 0)
    return look(hands(P, FLARE_R), nod=kf([(SHOWN, 0), (SHOWN + 8, -5)], f), side=kf([(TURN0, 30), (TURN1, 0)], f))


def pose_a(f):
    return acts(f, [(-99, a_step, 0), (SHUT, a_flinch, 4), (CLICK + 11, a_lean, 6), (PUSH0 - 9, a_push, 7),
                    (ROPE0, lambda f: on_rope(height(f)), 0), (LET, fall_, 4), (LAND, crouch, 3), (TURN0, a_round, 7)])


# ================================================================== c: the old story, then the crossbow for real
PORTS = c["rigged"] - 2                 # little doors all along the walls snap open
SHOTS_ = [c["shoot"] - 1, c["shoot"] + 10]  # the first two bolts cross the corridor: he ducks one, jumps the other
WALL = c["shoot"] + 21                  # he is flat against the left bank
THUNK = [WALL + 1 + 3 * k for k in range(6)]  # and the rest go in all round him
VA, VB, VW = (0.18, 3.35), (0.12, 2.75), (-1.19, 2.55)
NOW = c["bows"] - 1                     # back to what really happens
JAM = NOW + 17                         # it tries to fire: a clack, and nothing comes out
SNAP = c["rotted"] - 1                  # he pokes it, and one half of the bow breaks
DROP = c["falls"] - 1                   # and all of it comes down
GRIN = c["fine"] - 9
GO = c["runs"] - 24                     # and he is off
RUN0 = GO + 13


def v_walk(f):
    w = walk(dr, [(C0 - 8, VA), (PORTS - 6, VB)], f, stride=0.4)
    P = {**w, **walk_body(w, amp=12, lean=4)}
    P.update(arm("L", OUT[0] + 5 * w.get("swing", 0), OUT[1], 0, OUT[3], 0))
    return look(hands(P, FLARE_L), nod=2, side=kf([(C0, 10), (C0 + 14, -30), (PORTS - 6, 24), (PORTS + 4, 24), (PORTS + 9, -34), (PORTS + 13, 0)], f))


def v_duck(f):
    """Right down under the first one."""
    k = kf([(SHOTS_[0] - 7, 0), (SHOTS_[0] - 1, 1), (SHOTS_[0] + 4, 0.95), (SHOTS_[0] + 8, 0.5)], f)
    P = stand(dr, VB, 0.0, wide=1.45)
    P["hip_z"] = -0.52 * k
    P["spine"], P["chest"] = (30 * k, 0, 0), (16 * k, 0, 0)
    P.update(arm("L", 40, 84, 0, 30, 0)); P.update(arm("R", lerp(10, 132, k), lerp(20, 30, k), -50 * k, lerp(40, 66, k), 0))
    return look(hands(P, FLARE_R), nod=14 * k)


def v_hop(f):
    """Up over the second, both knees to his chest."""
    k = math.sin(math.pi * clamp((f - SHOTS_[1] + 6) / 13))
    z = 0.44 * k
    P = stand(dr, VB, 0.0, wide=1.5)
    x, y, _, yaw = P["root"][:4]
    P["root"] = (x, y, z, yaw)
    for s in "LR":
        fx, fy, fz, fyaw = P["feet"][s][:4]
        P["feet"][s] = (fx, fy - 0.12 * k, fz + z + 0.26 * k, fyaw, 26 * k)
    P["hip_z"] = -0.1 * k - 0.14 * (1 - k)
    P["spine"] = (18 * k, 0, 0)
    P.update(arm("L", 30, 100, 0, 30, 0)); P.update(arm("R", 24, 100, 0, 30, -20))
    return look(hands(P, FLARE_R), nod=16)


def v_wall(f):
    """Flat against the bank with his arms up, and he looks at every one that goes in."""
    u = ease(clamp((f - WALL + 7) / 7))
    P = stand(dr, (lerp(VB[0], VW[0], u), lerp(VB[1], VW[1], u)), lerp(0.0, 90.0, u), wide=1.0 + 0.75 * u)
    P["hip_z"] = -0.12 * u
    j = max(pulse(f, t + 1, 1, 1, 3) for t in THUNK)
    P["spine"], P["chest"] = (-5 * u, 0, 0), (-3 * u, 0, 0)
    P.update(arm("L", 4, 96, 0, 34 + 8 * j, 0)); P.update(arm("R", 4, 96, 0, 34 + 8 * j, 0))
    return look(hands(P, FLARE_R), nod=-5 * j, side=kf([(THUNK[0], 0), (THUNK[0] + 3, 40), (THUNK[2], -40), (THUNK[3] + 1, 36), (THUNK[4] + 2, -34), (THUNK[5] + 3, 0)], f))


def c_cower(f):
    """Still on the stone, folded up small, waiting for it. A clack: nothing. One eye. He leans in and pokes it: it breaks."""
    P = on_stone(f)
    k = kf([(NOW, 1), (c["dug"] + 8, 1), (c["dug"] + 18, 0.6), (SNAP - 17, 0.5), (SNAP - 5, 0.1), (SNAP, 0.1), (SNAP + 5, 1.0), (SNAP + 17, 0.9), (SNAP + 27, 0.35), (DROP + 2, 0.35)], f) + 0.3 * pulse(f, JAM + 1, 2, 1, 7) + 0.02 * math.sin(f * 1.7)
    P["hip_z"], P["hip_x"] = -0.06 - 0.08 * k, 0.07 * k
    P["spine"], P["chest"] = (-4 * k, -4 * k, 17 * k), (-2 * k, -4 * k, 9 * k)
    P.update(arm("R", 34 + 26 * k, 52, 0, 104, -30)); P.update(arm("L", OUT[0] + 14 * k, 84, 0, 30, 0))
    peek = kf([(c["dug"] + 8, 0), (c["dug"] + 18, 1), (SNAP - 1, 1), (SNAP + 4, 0), (SNAP + 17, 0), (SNAP + 27, 1)], f)
    return look(hands(P, {"L": "grip", "R": "point"} if SNAP - 12 < f < SNAP + 4 else FLARE_R), nod=-9 * k - 2 * peek, side=lerp(-14, -46, peek), tilt=-10 * k)


def c_watch(f):
    """All of it falls off the wall; his eyes go down with it. He looks at it lying there."""
    P = on_stone(f)
    k = kf([(DROP, 0.35), (DROP + 7, 0.0)], f)
    P["hip_z"] = -0.05 - 0.06 * k
    P["spine"] = (kf([(DROP, 4), (DROP + 12, 9), (GRIN - 8, 9), (GRIN, -4)], f), -8 * k, 6 * k)
    P.update(arm("L", *OUT)); P.update(armseq([(DROP, (50, 36, 0, 96, 0)), (DROP + 12, (18, 30, 0, 50, -10)), (GRIN - 6, (18, 30, 0, 50, -10))], f, "R"))
    return look(hands(P, FLARE_R), nod=kf([(DROP, 6), (DROP + 4, 4), (DROP + 15, 34), (GRIN - 9, 34), (GRIN, -8)], f), side=kf([(DROP, -46), (DROP + 15, -30), (GRIN - 9, -26), (GRIN, 0)], f), tilt=kf([(DROP + 16, 0), (DROP + 24, 10), (GRIN - 6, 10), (GRIN + 3, -7)], f))


def c_fine(f):
    """Nothing to it: he straightens up, flicks the dust off his shoulder."""
    P = on_stone(f)
    j = pulse(f, GRIN + 12, 3, 0, 3) + pulse(f, GRIN + 19, 3, 0, 3)
    P["hip_z"], P["spine"], P["chest"] = -0.03, (-5, 0, -3), (-4, 0, 0)
    P.update(arm("L", OUT[0], 70, 0, 40, 0)); P.update(armseq([(GRIN - 4, (18, 30, 0, 50, -10)), (GRIN + 8, (86, -4, -30, 96, 0)), (GRIN + 21, (86, -4, -30, 96, 0)), (GRIN + 29, (20, 24, 0, 40, 0))], f, "R"))
    return look(hands(P, FLARE_R), nod=-7 + 4 * j, side=kf([(GRIN, 0), (GRIN + 9, 26), (GRIN + 20, 26), (GRIN + 25, 8)], f), tilt=-6)


def c_turn(f):
    """Round, and low, and away."""
    P = pace(dr, (STOP[0], STOP[1] - 0.2), (0.02, 2.6), (0.0, 180.0), GO, RUN0, 3, f, lift=0.12)
    k = kf([(GO, 0), (GO + 8, 1)], f)
    P["hip_z"] = -0.13 * k
    P["spine"], P["chest"] = (18 * k, 0, 0), (5 * k, 0, 0)
    P.update(arm("L", 34, 62, 0, 50, 0)); P.update(arm("R", lerp(20, -40, k), 14, 0, 84))
    return look(hands(P, {"L": "grip", "R": "fist"}), nod=-10 * k)


def file_run(at, y, yaw, dist, **kw):
    """Between the soldiers there is no room for an arm held out: the flare goes ahead of him."""
    P = flare_run(dr, at, yaw, dist, **kw)
    k, sw = ease(clamp((y - 5.2) / 0.8)), math.cos(math.pi * dist / STEP_)
    P.update(arm("L", lerp(34 - 14 * sw, 60 - 7 * sw, k), lerp(50, 14, k), 0, lerp(60, 42, k), 0))
    return P


c_y = lambda f: runner(f, 2.6, RUN0, 0.15)
def c_run(f):
    y = c_y(f)
    return file_run((0.02, y), y, 180.0, y - 2.6, side=kf([(RUN0 + 6, 0), (RUN0 + 14, 26), (RUN0 + 24, -20), (RUN0 + 32, 0)], f))


def pose_c(f):
    return acts(f, [(-99, v_walk, 0), (SHOTS_[0] - 7, v_duck, 5), (SHOTS_[1] - 6, v_hop, 4), (WALL - 7, v_wall, 5),
                    (NOW, c_cower, 0), (DROP, c_watch, 5), (GRIN - 2, c_fine, 9), (GO, c_turn, 6), (RUN0, c_run, 6)])


# ================================================================== h: with the roof behind him
HRUN = c["roof"] + 2                    # he comes out of the dark, running
HV = 0.158
H_Y0, H_Y1 = 11.4, 3.7
h_y = lambda f: H_Y0 - runner(f, 0.0, HRUN, HV, up=3.0)
STOPS = next(f for f in range(HRUN, H1) if h_y(f) <= H_Y1 + 0.75)  # he brakes: out from under it
HSTAND = STOPS + 9
PEBBLE = c["shambhala"] - 2             # one small stone on his head
UPLOOK = PEBBLE + 4
BURY = c["down"] - 3                    # and then all the rest
SPOT_H = (0.05, H_Y1)


def h_run(f):
    y = h_y(f)
    return file_run((SPOT_H[0], y), y, 0.0, H_Y0 - y, side=kf([(HRUN + 14, 0), (HRUN + 21, 58), (HRUN + 27, 58), (HRUN + 34, 0)], f), nod=-13, k=1.05)


def h_skid(f):
    u = clamp((f - STOPS) / (HSTAND - STOPS))
    P = skid(dr, (SPOT_H[0], lerp(H_Y1 + 0.75, H_Y1, 1 - (1 - u) ** 2)), 0.0, 1 - ease(clamp((u - 0.35) / 0.65)))
    P.update(arm("L", 30, 78, 0, 40, 0))
    return hands(P, FLARE_R)


def h_phew(f):
    """Made it: one big breath out, and a grin at us."""
    k = 0.45 * pulse(f, HSTAND - 1, 3, 1, 4)
    P = stand(dr, SPOT_H, 0.0, wide=1.35)
    b = 3 * math.sin((f - HSTAND) * 0.55)
    P["hip_z"] = -0.1 * k
    P["spine"], P["chest"] = (26 * k + b * k - 3 * (1 - k), 0, 0), (12 * k, 0, 0)
    P.update(arm("L", 30, 74, 0, 40, 0)); P.update(arm("R", 32 * k + 6, 14, 0, 18 + 10 * (1 - k), 0))
    return look(hands(P, FLARE_L), nod=-20 * k + 2, side=0, tilt=-5 * (1 - k))


def h_look(f):
    """Tock. Something small on his head; he goes stiff; his eyes, then his whole head, go up to it."""
    j = pulse(f, PEBBLE + 1, 1, 2, 4)
    k = ease(clamp((f - UPLOOK) / 7))
    P = stand(dr, SPOT_H, 0.0, wide=1.35)
    P["hip_z"] = -0.05 * j - 0.03
    P["spine"], P["chest"] = (-3 - 4 * k + 5 * j, 0, 0), (-2 - 2 * k, 0, 0)
    P.update(arm("L", 30, 74, 0, 40, 0)); P.update(arm("R", 6 + 10 * k, 18, 0, 30, -20 * k))
    return look(hands(P, FLARE_R), nod=8 * j - 25 * k, tilt=-5 * (1 - k))


def h_buried(f):
    """Both arms over his head, and down he goes under it."""
    k = kf([(BURY - 5, 0), (BURY + 2, 0.5), (BURY + 10, 1)], f)
    P = stand(dr, SPOT_H, 0.0, wide=1.6, step=-0.1)
    P["hip_z"] = -0.5 * k
    P["spine"], P["chest"] = (34 * k, 0, 0), (16 * k, 0, 0)
    P.update(arm("L", 24, 124, 0, 46, 0)); P.update(arm("R", 132, 30, -50, 66, 0))
    return look(hands(P, FLARE_L), nod=22 * k)


def pose_h(f):
    return acts(f, [(-99, h_run, 0), (STOPS, h_skid, 5), (HSTAND - 2, h_phew, 7), (PEBBLE, h_look, 3), (BURY - 4, h_buried, 5)])


# ------------------------------------------------------------------ all of it
def drake_pose(f):
    if f < C0 - 60:
        return breathe(pose_a(f), f, 0.0, 0.0 if f < 30 or ROPE0 <= f < LAND + 8 else 1.0)
    if f < H0 - 60:
        return breathe(pose_c(f), f, 0.0, 0.0 if f > GO or SHOTS_[0] - 8 < f < NOW else 1.0)
    return breathe(pose_h(f), f, 0.0, 0.0 if f < HSTAND else 1.0)


def drake_face(f):
    if f < C0 - 60:
        dr.act(f, mood=step([(-9, "neutral"), (4, "wide"), (PUSH0 - 8, "neutral"), (SNAPB, "wide"), (ROPE0, "neutral"), (LAND + 5, "smirk"), (SHOWN, "wide")], f),
               mouth=step([(-9, "smile"), (4, "o"), (15, "line"), (SHUT + 2, "open"), (BOW1 - 4, "line"), (CLICK, "grit"), (PUSH0 - 8, "line"), (PUSH0 + 4, "smirk"), (SNAPB, "grit"), (ROPE0, "open"), (LAND + 5, "smirk"), (SHOWN, "o")], f),
               blink=max(pulse(f, 19, 2, 0, 2), pulse(f, CLICK + 40, 2, 0, 2), pulse(f, SNAPB + 1, 1, 0, 2), pulse(f, LAND + 6, 2, 1, 3)),
               gaze=kf([(3, (0, 0)), (6, (0, -1)), (14, (0, -1)), (18, (-1.5, 0)), (CLICK, (-1.4, 0)), (CLICK + 14, (-1.0, 0)), (CLICK + 23, (-1.6, 0)), (CLICK + 44, (-0.4, 0)), (PUSH0 - 4, (-0.9, -0.3)), (SNAPB, (-0.9, -0.3)), (SNAPB + 3, (-1.1, 0)), (ROPE0, (0, 0))], f),
               brow=kf([(PUSH0 - 8, 0), (PUSH0, 1.0), (SNAPB, 0)], f))
    elif f < H0 - 60:
        shut = kf([(NOW, 1), (c["dug"] + 9, 1), (c["dug"] + 15, 0.45), (SNAP - 1, 0.45), (SNAP + 2, 1), (SNAP + 18, 1), (SNAP + 24, 0.0)], f) if f >= NOW else 0.0
        dr.act(f, mood=step([(0, "smirk"), (PORTS + 2, "wide"), (NOW, "neutral"), (SNAP + 20, "wide"), (GRIN - 6, "smirk"), (GRIN + 3, "happy"), (RUN0, "happy")], f),
               mouth=step([(0, "line"), (PORTS + 2, "o"), (SHOTS_[0] - 5, "grit"), (WALL + 3, "open"), (NOW, "grit"), (SNAP + 20, "o"), (DROP + 9, "line"), (GRIN - 6, "smirk"), (GRIN + 3, "smile"), (RUN0 + 4, "open")], f),
               blink=max(shut, pulse(f, DROP + 26, 2, 0, 2), pulse(f, GRIN + 14, 2, 1, 2)),
               gaze=kf([(PORTS, (0, 0)), (PORTS + 5, (1.4, 0)), (PORTS + 9, (-1.4, 0)), (SHOTS_[0], (0, 0)), (NOW + 1, (0, 0)), (SNAP + 18, (-1.4, 0)), (DROP, (-1.4, 0)), (DROP + 10, (-0.8, -0.8)), (GRIN - 10, (-0.6, -0.8)), (GRIN, (0, 0))], f))
    else:
        dr.act(f, mood=step([(0, "wide"), (HSTAND + 2, "happy"), (PEBBLE + 1, "wide"), (BURY - 2, "angry")], f),
               mouth=step([(0, "open"), (STOPS, "grit"), (HSTAND - 1, "o"), (HSTAND + 4, "smile"), (PEBBLE + 1, "line"), (UPLOOK + 5, "o"), (BURY - 3, "grit")], f),
               blink=max(pulse(f, HSTAND, 2, 2, 2), pulse(f, PEBBLE + 1, 1, 1, 2), kf([(BURY - 2, 0), (BURY + 2, 1)], f)),
               gaze=kf([(PEBBLE, (0, 0)), (PEBBLE + 5, (0, 1.4)), (BURY, (0, 0.6))], f))
