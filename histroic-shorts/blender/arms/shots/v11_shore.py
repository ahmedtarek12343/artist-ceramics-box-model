# v11: v9 with the bite restaged (the owner, December 16, 2026: "when he bit him it's weak", "I want the bite to be close
# camera zoom showing the two teeth and his neck"). Morbius is up behind the shoulder sooner and HOLDS there, reared back,
# mouth open, both fangs to the camera; he strikes in three frames with the mouth still open; the Lizard takes it with
# his whole body (jaw thrown open, free claw up, tail lashing, both of them dipping under the weight, then sagging).
# The close-up itself is the camera's (scripts/arms_cam.py).
# v9: v8's acting and joins, v7's travelling camera, closer (v4common.JOIN9).
# v8: the same story as v7, filmed by one gliding camera a shot (v4common.Glide); every shot begins and ends on a join.
# The shore at night, v7 (the owner, December 15, 2026: "they are just cuts ... like a slideshow, it needs to be moving
# smoothly", "you can make him shoot webs"). ONE CONTINUOUS TAKE per place: no cut inside a shot, the camera travels, and
# every character is one chain of moves (seq) that melt into each other, so nobody pops or teleports.
#   a  0 ...      Morbius leaps, claws first (frame 0). Spider-Man's four hands web him out of the air, swing him once
#                 round like a hammer, let go: he skids into the surf, digs in, looks up; "kill": he comes again and
#                 leaps at him (dissolve on the black of his suit into Peter's dark room)
#   d  morbius    a body in the surf, Spider-Man and Connors looking down at it; "vampire": the head comes up; "washed":
#                 he stands; "attacked": he leaps at Connors; Spider-Man's webs catch his back: a leash. He strains
#                 and claws at the air while Connors sinks down and comes up as the Lizard ("full Lizard"), roaring.
#                 The webs snap. The Lizard swipes, Morbius ducks under it and round behind him, comes up over his
#                 shoulder: "bit". The webs again: Morbius is hauled off him and out into the sea. Two marks on his neck;
#                 "mind": he blinks, and his eyes are Connors' own; "stuck": he looks
#                 at his claws and down at himself (dissolve to the lab on the claw)
#   g  ask        two arms again; behind him Morbius rises; "six arms?": they burst back; the leap of frame 0: the loop
import json, math, os, sys
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "..", "lib"), os.path.join(HERE, ".."), HERE]
import kit
import cast_arms as A
from cast3d import arm, fingers, HANDS, stand, walk, walk_body, keyed, ease, back, Animator, turn, blinks, lerp, clamp, armkeys, foot_rest
from v4common import (bone_world, FADE, C, span, step, pulse, yaw_to, ahead, Camera, show, grow, ground_z, TAGS, SP, SWAP, on_bone, contacts, surf, fwd, mix, lerp_yaw, Glide, join, join_at, JOIN, LAB_GAP, GUARD_YAW, sp_guard, sp_watch, sp_give, sp_hands, lz_give)
import v4common
v4common.JOIN.update(v4common.JOIN9)

G = S["ground"]
sp, mb, cn, lz = A.SpiderMan(), A.Morbius(), A.Connors(), A.Lizard()
RA, RD, RG = span("a"), span("d"), span("g")
RANGES = (RA, RD, RG)
c = C
END = c["end"]


# ------------------------------------------------------------------ poses that melt into each other
def seq(f, parts):
    """One chain of moves: parts [(from frame, pose fn, frames to melt in)]. Each move takes over from the one before it
    while both run on, so the body never jumps."""
    P = parts[0][1](f)
    for f0, fn, n in parts[1:]:
        if f < f0:
            break
        P = mix(P, fn(f), ease(clamp((f - f0) / max(1, n))))
    return P


def carried(ch, hip, yaw, pitch, tuck=0.0, wide=1.0, split=0.0, kick=0.0):
    """The whole body carried through the air: hips at `hip` (metres over the sand), turned yaw, pitched forward
    (90 = flat on the air, face down); the legs trail, tucked 0..1, split one forward one back, kick: out in front of him
    (hauled along by the back)."""
    R = Matrix.Rotation(math.radians(yaw), 3, "Z") @ Matrix.Rotation(math.radians(pitch), 3, "X")
    root = Vector(hip) - R @ Vector((0, 0, ch.hip_z))
    feet = {}
    for side, sx in (("L", 1), ("R", -1)):
        leg = (ch.hip_z - ch.ankle_z) * (0.97 - 0.4 * tuck)
        p = Vector(hip) + R @ Vector((sx * ch.hw * wide, 0.3 * tuck + 0.2 * split * sx - 0.62 * kick, -leg * (1 - 0.35 * kick)))
        feet[side] = (p.x, p.y, p.z, yaw, pitch + 20)
    return {"root": (root.x, root.y, root.z, yaw, pitch), "feet": feet}


def hands(ch, P, spec, shape="claw", tags=("",)):
    """spec: side -> arm() numbers (or one for both); the hand shape for both."""
    for tag in tags:
        for side in "LR":
            v = spec[side] if isinstance(spec, dict) else spec
            P.update(arm(side, *v, tag=tag))
            P.update(fingers(side, **HANDS[shape], tag=tag))
    return P


def mb_crouch(at, yaw, k=1.0, head_up=0.0):
    """Down on all fours (k 1) .. standing (k 0)."""
    P = stand(mb, at, yaw, step=0.1)
    P["hip_z"] = -0.62 * k
    P["spine"] = (lerp(4, 70, k), 0, 0)
    P["chest"] = (lerp(0, 12, k), 0, 0)
    P["neck"] = (lerp(0, -10, k) - 14 * head_up, 0, 0)
    P["head"] = (lerp(0, -12, k) - 26 * head_up, 0, 0)
    return hands(mb, P, (lerp(4, 62, k), lerp(10, 14, k), 0, lerp(14, 6, k), lerp(0, -40, k)), "claw" if k > 0.5 else "relax")


def mb_neck_limit(P, lim=14.0, down=30.0):
    """Morbius' head and neck together turn at most lim degrees each way off his chest (past that his hair meets his
    high collar: the model test); any more is carried by the chest."""
    raw = P.pop("_raw", False)
    if raw:
        return P
    n, hd = P.get("neck", (0, 0, 0)), P.get("head", (0, 0, 0))
    ch_ = list(P.get("chest", (0, 0, 0)))
    nn, hh = list(n), list(hd)
    for i in range(3):
        tot = n[i] + hd[i]
        cl = max(-lim, min(down if i == 0 else lim, tot))
        if abs(tot) > 1e-6:
            nn[i], hh[i] = n[i] * cl / tot, hd[i] * cl / tot
        ch_[i] += (tot - cl) * (0.7 if i else 0.5)
    P["neck"], P["head"], P["chest"] = tuple(nn), tuple(hh), tuple(ch_)
    return P


# ------------------------------------------------------------------ the hook. t = frames from frame 0 (negative: the end of the film)
SPA = (-0.35, 1.5)
HIT, TAUT, LET, LAND = 6, 10, 38, 48  # the webs land on him, go taut, let go; he lands
W_SW = 270.0 / (4.5 + (LET - 20))  # degrees a frame once he is swinging
R_SW = 1.68
KILL = c["kill"]  # he comes again
RUN0 = LAND + 22
LEAP2 = RA[1] - 14
IN0 = (2.75, 1.85)  # where the leap of frame 0 starts, right of Spider-Man
MB_LAND, MB_FAR, MB_TURN, MB_JUMP = (1.6, 3.5), (1.95, 3.75), (1.42, 3.2), (1.1, 2.68)  # he stays in the frame all the way back


def swing_at(t):
    """The angle round Spider-Man (degrees; 0 = to the right, -90 = our side) of the swung Morbius."""
    u = t - TAUT - 1
    return 0.0 if u <= 0 else -0.5 * W_SW * u * u / 9 if u < 9 else -W_SW * (4.5 + (u - 9))


def arc_hip(p0, p1, t, t0, t1, z0, z1, up):
    """A leap of the hips from p0 to p1: level speed, a true arc."""
    u = clamp((t - t0) / (t1 - t0))
    return (lerp(p0[0], p1[0], u), lerp(p0[1], p1[1], u), lerp(z0, z1, u) + 4 * up * u * (1 - u))


def leap_pose(P, t, t0):
    """Claws first: arms thrown ahead of him, back arched so the face is up."""
    r = ease(clamp((t - t0) / 8))
    P["spine"], P["chest"] = (-12 * r, 0, 3), (-4 * r, 0, 0)
    P["neck"], P["head"] = (-6 * r, 0, 0), (-8 * r, 0, 0)
    return hands(mb, P, {"L": (lerp(20, 148, r), 18, 0, lerp(60, 26, r), -12), "R": (lerp(0, 138, r), 34, 0, lerp(60, 34, r), -12)})


def mb_leap_in(t):
    x = SPA[0]
    h = arc_hip((x + IN0[0], IN0[1]), (x + R_SW, 1.5), t, -18, TAUT, 0.86, 1.08, 0.2)
    return leap_pose(carried(mb, h, lerp(-84, -90, clamp((t + 18) / 18)), keyed([(-18, 18), (0, 42), (TAUT, 56)], t, ease), tuck=keyed([(-18, 0.0), (-8, 0.7), (TAUT, 0.2)], t, ease), split=0.5), t, -18)


def mb_swing(t):
    th = swing_at(t)
    r = math.radians(th)
    rad = lerp(R_SW, R_SW + 0.1, ease(clamp((t - TAUT) / 6)))
    h = (SPA[0] + rad * math.cos(r), SPA[1] + rad * math.sin(r), 1.08 + 0.12 * math.sin(math.radians(th * 2)))
    P = carried(mb, h, th - 90, keyed([(TAUT, 56), (TAUT + 8, 78)], t, ease), tuck=0.1 + 0.15 * math.sin(t * 0.5), split=0.6 * math.sin(t * 0.45))
    P["spine"], P["chest"] = (-10, 0, 6 * math.sin(t * 0.4)), (-4, 0, 0)
    P["neck"], P["head"] = (-6, 0, 0), (-8, 0, 0)
    return hands(mb, P, {"L": (92 + 16 * math.sin(t * 0.55), 44, 0, 30, 0), "R": (78 + 16 * math.sin(t * 0.55 + 2), 52, 0, 30, 0)}, "open")  # flailing, clear of the hands on the webs


def mb_thrown(t):
    """Let go: along the line he was swinging on, his feet come round under him, down into the sand."""
    u = clamp((t - LET) / (LAND - LET))
    x0, y0 = SPA[0], SPA[1] + R_SW + 0.1
    h = (lerp(x0, MB_LAND[0], u), lerp(y0, MB_LAND[1], u), 1.08 + 0.34 * u - 0.82 * u * u)
    P = carried(mb, h, lerp_yaw(-360, yaw_to(MB_FAR, SPA), ease(u)), lerp(78, -14, ease(u)), tuck=0.5 * math.sin(math.pi * u), wide=1.3)
    P["spine"] = (lerp(-10, 34, u), 0, 0)
    return hands(mb, P, (lerp(80, 40, u), 50, 0, 30, 0), "open")


def mb_skid(t):
    """Skids back on his feet and one hand, stops, the head comes up: red eyes, fangs."""
    u = clamp((t - LAND) / 14)
    at = tuple(lerp(a, b, 1 - (1 - u) ** 2) for a, b in zip(MB_LAND, MB_FAR))
    P = mb_crouch(at, yaw_to(MB_FAR, SPA), 0.82, keyed([(LAND + 4, 0.0), (LAND + 16, 1.0)], t, back))
    P["spine"] = (P["spine"][0] + 3 * math.sin(t * 0.35), 0, 4 * math.sin(t * 0.2))
    return P


def mb_run(t):
    """"kill": up and at him, low."""
    w = walk(mb, [(RUN0, MB_FAR), (RUN0 + 17, MB_TURN), (LEAP2, MB_JUMP)], t, stride=0.42, lift=0.07)
    P = {**w, **walk_body(w, arms=False, lean=34)}
    P["hip_z"] = P["hip_z"] - 0.2
    P["neck"], P["head"] = (-8, 0, 0), (-12, 0, 0)
    s_ = math.sin(t * 0.55)
    return hands(mb, P, {"L": (50 + 40 * s_, 22, 0, 50, 0), "R": (50 - 40 * s_, 22, 0, 50, 0)})


def mb_leap2(t):
    h = arc_hip(MB_JUMP, (SPA[0] + 1.26, 1.55), t, LEAP2, RA[1] + 2, 0.72, 1.12, 0.2)
    return leap_pose(carried(mb, h, yaw_to(MB_JUMP, SPA), keyed([(LEAP2, 34), (RA[1], 46)], t, ease), tuck=keyed([(LEAP2, 0.0), (LEAP2 + 8, 0.7), (RA[1], 0.3)], t, ease), split=0.5), t, LEAP2)


def mb_a(t):
    return seq(t, [(-99, mb_leap_in, 0), (TAUT, mb_swing, 4), (LET, mb_thrown, 4), (LAND, mb_skid, 5), (RUN0 - 1, mb_run, 7), (LEAP2, mb_leap2, 5)])


# Spider-Man: yaw and the steps that carry it
READY = {"": (46, 22, 0, 70, 0), "2": (34, 46, 0, 62, 0), "3": (6, 46, 0, 56, 0)}
AIM = {"": (86, 10, 0, 6, -22), "2": (80, 22, 0, 8, -22), "3": (-8, 58, 0, 40, 0)}  # four hands thrown at him, webs out of the wrists
HAUL = {"": (74, 12, 0, 42, 0), "2": (66, 24, 0, 46, 0), "3": (-16, 62, 0, 30, 0)}  # hauling on the lines
SWING = {"": (84, 8, 0, 14, 0), "2": (76, 20, 0, 16, 0), "3": (-22, 70, 0, 20, 0)}  # arms long, leaning away from his weight
LETGO = {"": (104, 34, 0, 10, -20), "2": (92, 52, 0, 12, -20), "3": (0, 78, 0, 16, 0)}
BRACE = {"": (78, 24, 0, 52, -30), "2": (64, 36, 0, 50, -30), "3": (20, 60, 0, 46, 0)}  # hands up at the thing coming at his face
STARTLE = {"": (36, 56, 0, 78, -20), "2": (22, 62, 0, 60, -20), "3": (4, 46, 0, 52, 0)}  # hands flung up and apart, his face clear
DOWN = {"": (5, 12, 0, 14, 0), "2": (14, 36, 0, 28, 0), "3": (-6, 28, 0, 22, 0)}


def sp_arms(f, keys, shape="open", tags=TAGS):
    """All of Spider-Man's arms from keys [(frame, pose dict)], each pair a little behind the one above it."""
    P = {}
    for i, tag in enumerate(tags):
        for side in "LR":
            P.update(armkeys([(k + i + (0.6 if side == "R" else 0), d[tag]) for k, d in keys], f, side, tag))
            P.update(fingers(side, **(HANDS[shape] if isinstance(shape, str) else shape(tag, side)), tag=tag))
    return P


WEBHAND = dict(c=0.0, s=0.3, p=0, t=0.9)


def sp_yaw_a(t):
    if t <= TAUT + 1:
        return 90.0
    if t <= LET:
        return swing_at(t + 1) + 90
    y1 = yaw_to(SPA, MB_FAR) - 360
    return keyed([(LET, swing_at(LET + 1) + 90), (LAND + 4, y1), (RUN0, y1), (LEAP2 - 4, -272.0), (RA[1], -272.0)], t, ease)


def pivot(ch, at, yaw_fn, t, t0, t1, every=8, wide=1.15):
    """Feet under a body spinning on the spot: each foot lifts in turn and is set down where the body will have turned to."""
    P = stand(ch, at, yaw_fn(t), wide=wide)
    feet = {}
    for side, ph in (("R", 0), ("L", every // 2)):
        def plant(j):
            tt = clamp(t0 + ph + j * every, t0, t1 + every)
            return stand(ch, at, yaw_fn(min(tt, t1)), wide=wide)["feet"][side]
        u = (t - t0 - ph) / every
        j = math.floor(u)
        a, b = plant(j), plant(j + 1)
        v = ease(clamp((u - j - 0.45) / 0.55))  # stands for the first half, swings to the next spot
        feet[side] = (lerp(a[0], b[0], v), lerp(a[1], b[1], v), ch.ankle_z + 0.06 * math.sin(math.pi * v), lerp(a[3], b[3], v))
    P["feet"] = feet
    return P


def sp_a(t):
    """The hook; from his leap on, the guard that Peter's stance takes over from."""
    P = sp_a_mid(t)
    if t < LEAP2 - 4:
        return P
    G_ = sp_guard(sp, SPA, t)
    for tag in ("2", "3"):
        for side in "LR":
            G_.update(arm(side, *BRACE[tag], tag=tag))
            G_.update(fingers(side, **HANDS["open"], tag=tag))
    return mix(P, G_, ease(clamp((t - LEAP2 + 4) / 10)))


def sp_a_mid(t):
    P = pivot(sp, SPA, sp_yaw_a, t, TAUT, LAND) if t > TAUT else stand(sp, SPA, 90, wide=1.25, step=-0.12)
    P = mix(stand(sp, SPA, 90, wide=1.25, step=-0.12), P, ease(clamp((t - TAUT) / 4)))
    P.update(sp_arms(t, [(-8, READY), (HIT - 4, READY), (HIT - 1, AIM), (TAUT, AIM), (TAUT + 5, HAUL), (TAUT + 13, SWING), (LET - 1, SWING), (LET + 3, LETGO),
                         (LET + 12, LETGO), (LET + 22, READY), (LEAP2 - 2, READY), (LEAP2 + 8, BRACE)], lambda tag, side: WEBHAND if t < TAUT else HANDS["grip"] if t < LET else HANDS["open"]))
    lean = keyed([(-8, 8), (HIT - 4, 12), (HIT, 2), (TAUT, 8), (TAUT + 6, -16), (LET - 2, -18), (LET + 3, 10), (LET + 14, 8), (LEAP2, 12), (LEAP2 + 12, -12)], t, back)
    P["spine"] = (lean, 0, 2 * math.sin(t * 0.25))
    P["chest"] = (lean * 0.2, keyed([(LET - 6, 0), (LET + 2, -14), (LET + 14, 0)], t, ease), 0)
    P["hip_z"] = keyed([(-8, -0.12), (HIT, -0.08), (TAUT + 4, -0.2), (LET - 2, -0.16), (LET + 6, -0.06), (LEAP2 - 4, -0.08), (LEAP2 + 8, -0.16)], t, ease)
    P["neck"], P["head"] = (-lean * 0.3, 0, 0), (-lean * 0.4, 0, 0)  # his eyes stay on him
    return P


# ------------------------------------------------------------------ shot d: everyone's marks
CNP = (-0.75, 1.05)  # Connors (and the Lizard, who stays here)
U = (0.72, 0.694)  # the line they are strung out on, away from us to the right: Connors, Morbius, the webs, Spider-Man at the water


def on_u(d, s_=0.0, p=CNP):
    return (p[0] + U[0] * d - U[1] * s_, p[1] + U[1] * d + U[0] * s_)


MBD = on_u(2.75, -0.1)  # washed up
MBS, MBS2 = on_u(2.05), on_u(1.86)  # where the webs stop him; where he has dragged himself to
SPL, SPL2 = on_u(3.75), on_u(3.38)  # Spider-Man, and where he has been dragged to
Y_U, Y_UB = yaw_to(CNP, SPL), yaw_to(SPL, CNP)  # facing along the line, and back down it
LZ_YAW = 18.0  # the Lizard turned to us by his own swing
NETS, NET_ON = c["attacked"] - 3, c["attacked"]  # the webs fly; they are on his back
SNAP = c["bite"] - 1
BIT = c["bit"]
WEB2, YANK = BIT + 19, BIT + 27  # webs on his back again; hauled off
SEA = (1.0, 6.7)
SEA_T = YANK + 22
B7 = json.load(open(os.path.join(HERE, "v7_bite.json")))  # the searched bite (probes/solve_bite7.py): the Lizard at the origin facing -Y


def at_lz(P, at=CNP, yaw=LZ_YAW):
    """A pose solved with the Lizard at the origin facing -Y, put where he stands."""
    cy, sy = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
    put = lambda v: (at[0] + v[0] * cy - v[1] * sy, at[1] + v[0] * sy + v[1] * cy, v[2], v[3] + yaw) + tuple(v[4:])
    P["root"] = put(P["root"])
    P["feet"] = {s_: put(v) for s_, v in P["feet"].items()}
    return P


def bite_lz():
    p = B7
    P = stand(lz, (0, 0), 0, wide=1.35, step=0.1)
    P["hip_z"] = p["lhip"]
    P["spine"], P["chest"], P["neck"], P["head"] = (p["lsp"], 0, 0), (p["lch"], 0, 0), (p["lnx"], 0, 0), (p["lhx"], p["lhy"], p["lhz"])
    P["shoulder.L"] = (p["lshx"], 0, p["lshz"])
    hands(lz, P, (20, 50, 0, 60, 0))
    for i in range(6):
        P[f"tail{i}"] = (0, 0, 24)
    return at_lz(P)


def bite_mb(rear=0.0):
    """The searched pose; rear: drawn back off the neck, a step behind him and upright."""
    p = B7
    P = stand(mb, ahead((p["x"], p["y"]), p["yaw"], -0.15 * rear), p["yaw"], wide=1.3, step=0.15)
    P["hip_z"] = p["hz"]
    P["hips"] = (p["hips"], 0, 0)
    P["spine"], P["chest"] = (p["sx"] - 5 * rear, p["sy"], p["sz"]), (p["cx"] - 3 * rear, p["cy"], p["cz"])
    P["neck"], P["head"] = (p["nx"], p["ny"], p["nz"]), (p["hx"], p["hy"], p["hz_"])
    hands(mb, P, (-10, 45, 0, 70, 0), "open")
    P["_raw"] = True
    P = at_lz(P)
    x, y, z, yw = P["root"]
    P["root"] = (x, y, z + G(*CNP) - G(x, y), yw)  # both on one level: the sand slopes
    return P


MBB = bite_mb(2.6)["root"][:2]


# ------------------------------------------------------------------ Morbius, shot d
def mb_washed(f):
    """On all fours in the wash, dragged up the sand by his claws; "vampire": the head comes up."""
    u = ease(clamp((f - RD[0] - 6) / (c["vampire"] - RD[0] + 4)))
    y = yaw_to(MBD, CNP)
    at = ahead(MBD, y, -0.35 * (1 - u))
    P = mb_crouch(at, y, 1.0, keyed([(c["vampire"] - 6, 0.0), (c["vampire"] + 4, 1.0)], f, back))
    for side, ph in (("L", 0.0), ("R", math.pi)):
        s_ = max(0.0, math.sin(f * 0.26 + ph)) * (1 - ease(clamp((f - c["vampire"] + 6) / 8)))
        P.update(arm(side, 62 + 26 * s_, 14, 0, 6 + 22 * s_, -40))  # one hand after the other
    P["spine"] = (P["spine"][0], 0, 4 * math.sin(f * 0.26) * (1 - u))
    return P


def mb_rise(f):
    k = 1 - ease(clamp((f - c["washed"]) / 22))
    P = mb_crouch(MBD, yaw_to(MBD, CNP), k, 1.0 - 0.6 * (1 - k))
    up = ease(clamp((f - c["washed"] - 12) / 12))
    return hands(mb, P, {"L": (lerp(62 * k + 4, 34, up), lerp(14, 44, up), 0, lerp(8, 66, up), -20), "R": (lerp(62 * k + 4, 24, up), lerp(14, 50, up), 0, lerp(8, 72, up), -20)}) if k < 0.9 else P


def mb_coil(f):
    t = ease(clamp((f - NETS + 9) / 7))
    P = stand(mb, MBD, yaw_to(MBD, CNP), step=0.15, wide=1.2)
    P["hip_z"] = -0.26 * t
    P["spine"] = (10 + 28 * t, 0, 0)
    P["head"] = (-14 * t, 0, 0)
    return hands(mb, P, (lerp(34, -24, t), 34, 0, 60, -20))


def mb_pounce(f):
    t0, t1 = NETS - 2, NET_ON + 4
    h = arc_hip(MBD, on_u(2.14), f, t0, t1, 0.7, 0.84, 0.16)
    return leap_pose(carried(mb, h, yaw_to(MBD, CNP), keyed([(t0, 24), (t1, 40)], f, ease), tuck=keyed([(t0, 0.0), (t0 + 4, 0.6), (t1, 0.0)], f, ease), split=0.6), f, t0)


def mb_strain(f):
    """On the leash: leaning all his weight at Connors, feet slipping, claws raking the air."""
    go = keyed([(NET_ON + 4, 0.0), (NET_ON + 16, 0.45), (NET_ON + 20, 0.3), (NET_ON + 34, 0.75), (NET_ON + 38, 0.6), (SNAP, 1.0)], f, ease)
    at = (lerp(MBS[0], MBS2[0], go), lerp(MBS[1], MBS2[1], go))
    tug = pulse(f, NET_ON + 19, 2, 1, 6) + pulse(f, NET_ON + 37, 2, 1, 6)
    awe = keyed([(c["full"] - 5, 0.0), (c["full"] + 3, 1.0)], f, ease)  # the Lizard stands up in front of him
    lean = 22 - 8 * tug - 14 * awe
    y = yaw_to(MBS, CNP)
    P = stand(mb, at, y)
    P["root"] = (at[0], at[1], 0.0, y, lean)
    P["hip_z"] = -0.16
    feet = {}
    for side, ph, sx in (("L", 0.0, 1), ("R", 0.5, -1)):
        p = (f / 13 + ph) % 1.0
        if p < 0.68:
            b, up = lerp(-0.08, 0.24, p / 0.68), 0.0  # slipping back under him
        else:
            v = (p - 0.68) / 0.32
            b, up = lerp(0.24, -0.08, ease(v)), 0.1 * math.sin(math.pi * v)
        q = ahead(at, y, -b, sx * mb.hw * 1.3)
        feet[side] = (q[0], q[1], mb.ankle_z + up, y, 12 * (b > 0.15))
    P["feet"] = feet
    P["spine"] = (20 - 14 * tug - 20 * awe, 0, 6 * math.sin(f * 0.3))
    P["chest"] = (6, 10 * math.sin(f * 0.3), 0)
    P["neck"], P["head"] = (-6, 0, 0), (-8, 0, 0)
    s_ = math.sin(f * 0.42)
    return hands(mb, P, {"L": (92 + 22 * s_, 16, 0, 30 - 18 * s_, -14), "R": (92 - 22 * s_, 16, 0, 30 + 18 * s_, -14)})


def mb_duck(f):
    """The webs snap: he drops under the swipe, right down."""
    P = stand(mb, MBS2, yaw_to(MBS, CNP), wide=1.35, step=0.2)
    P["hip_z"] = -0.5
    P["spine"], P["chest"] = (52, 0, 0), (12, 0, 0)
    P["neck"], P["head"] = (-6, 0, 0), (-8, 0, 0)
    return hands(mb, P, (24, 46, 0, 70, 0))


SLIP = (SNAP + 12, BIT - 13)  # round behind him, quick: the time goes to the fangs
FANG = BIT + 4  # the fangs go in: he has held them up, bared, for a third of a second first (on the word)


def mb_slip(f):
    """Low and quick on the sea side of him, round to his back."""
    u = clamp((f - SLIP[0]) / (SLIP[1] - SLIP[0]))
    e = ease(u)
    mid = (0.05, 2.35)
    q = lambda v: tuple((1 - v) ** 2 * a + 2 * v * (1 - v) * m + v * v * b for a, m, b in zip(MBS2, mid, MBB))
    at = q(e)
    P = carried(mb, (at[0], at[1], 0.5 + 0.3 * math.sin(math.pi * u) + 0.14 * u), lerp_yaw(yaw_to(MBS2, CNP), B7["yaw"] + LZ_YAW, e), lerp(34, 12, u), tuck=0.75 - 0.3 * u, split=0.5 * math.sin(2 * math.pi * u), wide=1.3)
    P["spine"] = (34, 0, 0)
    return hands(mb, P, (10, 46, 0, 80, 0))


def bite_dip(f):
    """His weight lands on the Lizard: both dip, spring half back, and sag while he holds on (the same for both bodies,
    so the searched pose between them stays as it is)."""
    return -0.05 * pulse(f, FANG, 2, 1, 5) - 0.05 * keyed([(FANG + 4, 0.0), (YANK - 3, 1.0), (YANK + 2, 1.0), (YANK + 12, 0.0)], f, ease)


def mb_bite(f):
    """Up over his shoulder, the mouth open; down onto the neck; holds on."""
    r = keyed([(SLIP[1], 2.6), (SLIP[1] + 5, 2.9), (FANG - 3, 3.3), (FANG, 0.0)], f, ease)  # up; back further (the fangs seen); down in three frames
    P = bite_mb(r)
    P["hip_z"] = P["hip_z"] + bite_dip(f)
    g = -pulse(f, YANK, 5, 2, 2)  # the webs pulling
    P["chest"] = (P["chest"][0] + 1.5 * g, P["chest"][1], P["chest"][2])
    return P


def mb_yanked(f):
    """Hauled off by the webs on his back: backwards off the Lizard, high over the surf, into the sea."""
    u = clamp((f - YANK) / (SEA_T - YANK))
    v = lerp(1 - (1 - u) ** 1.25, ease(u), 0.6)  # he is seen going, not gone
    h = (lerp(MBB[0], SEA[0], v), lerp(MBB[1], SEA[1], v), 0.8 + 2.6 * u * (1 - u) - 0.55 * u)
    yaw0 = B7["yaw"] + LZ_YAW
    P = carried(mb, h, lerp_yaw(yaw0, yaw_to(SEA, CNP), ease(u)), keyed([(YANK, 14), (YANK + 5, -10), (SEA_T, -34)], f, ease), tuck=0.0, wide=1.5, split=0.5 * math.sin(f * 0.6), kick=ease(clamp((f - YANK) / 6)))
    P["spine"] = (lerp(14, 46, ease(clamp((f - YANK) / 6))), 0, 6 * math.sin(f * 0.5))
    return hands(mb, P, {"L": (96 + 16 * math.sin(f * 0.6), 30, 0, 24, 0), "R": (84 + 16 * math.sin(f * 0.6 + 2), 34, 0, 24, 0)}, "open")


def mb_sunk(f):
    P = mb_crouch(SEA, yaw_to(SEA, CNP), 0.95, 0.2)
    return P


def mb_d(f):
    return seq(f, [(0, mb_washed, 0), (c["washed"], mb_rise, 6), (NETS - 9, mb_coil, 6), (NETS - 2, mb_pounce, 3), (NET_ON + 3, mb_strain, 5), (SNAP, mb_duck, 5), (SLIP[0], mb_slip, 4), (SLIP[1], mb_bite, 5),
                   (YANK, mb_yanked, 4), (SEA_T, mb_sunk, 5)]) | ({"_raw": True} if SLIP[1] + 4 <= f <= YANK else {})


# ------------------------------------------------------------------ Connors, shot d: he sees it, backs off, goes down, and it takes him
def cn_pose(f):
    yaw = yaw_to(CNP, MBD)
    scare = ease(clamp((f - c["vampire"] - 2) / 10))
    guard = ease(clamp((f - NETS) / 7))
    down = ease(clamp((f - NET_ON - 8) / 14))
    P = stand(cn, CNP, yaw_to(CNP, MBD) if f < NETS else lerp_yaw(yaw, Y_U, guard), wide=1.0 + 0.3 * down, step=0.05 + 0.15 * down)
    P["spine"] = (4 - 12 * scare * (1 - down) + 42 * down, 0, 0)
    P["neck"] = (lerp(4, 10, down), 0, 0)
    P["head"] = (lerp(8 - 6 * scare, 16, down), 0, 0)
    P["hip_z"] = -0.32 * down
    P.update(armkeys([(RD[0], (6, 12, 0, 18, 0)), (c["vampire"], (6, 12, 0, 18, 0)), (c["vampire"] + 8, (30, 22, 0, 70, 0)), (NETS, (30, 22, 0, 70, 0)), (NETS + 6, (112, 12, 10, 60, 0)), (NET_ON + 12, (112, 12, 10, 60, 0)),
                      (NET_ON + 22, (40, 18, 0, 60, 0))], f, "L"))  # a hand half up; up before his face; down to his knee
    P.update(fingers("L", **HANDS["open" if f < NET_ON + 14 else "relax"]))
    return P


def cn_face(f):
    mood = step([(0, "neutral"), (c["vampire"], "wide"), (NET_ON + 12, "angry")], f)
    mouth = step([(0, None), (NETS, "o"), (NET_ON + 12, "grit")], f)
    cn.act(f, mood=mood, mouth=mouth, blink=blinks(f, 11), wide=pulse(f, c["vampire"] + 4))


# ------------------------------------------------------------------ the Lizard
L2 = c["lizard2"]
SWIPE = SNAP + 5
MIND = c["mind"]


def lz_tail(P, f, amp=1.0, side=0.0):
    for i in range(6):
        P[f"tail{i}"] = (4 * math.sin(f * 0.1 + i * 0.5), 0, (7 * math.sin(f * 0.14 - i * 0.5) * amp) * (i + 1) / 4 + side)
    return P


def lz_curl(f):
    """Where Connors went down: the same crouch, the same coat."""
    P = stand(lz, CNP, Y_U, wide=1.3, step=0.2)
    P["hip_z"] = -0.36
    P["spine"], P["neck"], P["head"] = (44, 0, 0), (10, 0, 0), (18, 0, 0)
    hands(lz, P, {"L": (40, 18, 0, 60, 0), "R": (40, 18, 0, 60, 0)}, "relax")
    return lz_tail(P, f, 0.3)


def lz_roar(f):
    """Up to his full height, chest out, claws wide, the jaw open."""
    P = stand(lz, CNP, Y_U, wide=1.3, step=0.2)
    s_ = math.sin(f * 0.5)
    P["hip_z"] = -0.05
    P["spine"], P["chest"] = (-8, 0, 2 * s_), (-4, 0, 0)
    P["neck"], P["head"] = (-8, 0, 0), (-14, 0, 2 * s_)
    hands(lz, P, {"L": (0, 70, -90, 78, 0), "R": (0, 70, -90, 84, 0)})
    return lz_tail(P, f, 1.4)


def lz_swipe(f):
    """The left claw, all the way round from his side: over Morbius, and it turns him with it, toward us."""
    t = ease(clamp((f - SNAP) / 14))
    yaw = lerp(Y_U, LZ_YAW, ease(clamp((f - SWIPE + 2) / 11)))
    P = turn(lz, CNP, Y_U, LZ_YAW, SWIPE - 2, SWIPE + 10, f)
    P["hip_z"] = P.get("hip_z", 0) - 0.14
    P["spine"] = (14, 0, 0)
    P["chest"] = (4, keyed([(SNAP, 0), (SWIPE - 2, 18), (SWIPE + 5, -22), (SWIPE + 14, 0)], f, ease), 0)
    P["neck"], P["head"] = (0, 0, 0), (-6, 0, 0)
    P.update(armkeys([(SNAP - 2, (0, 70, -90, 78, 0)), (SWIPE - 2, (30, 96, -60, 60, 0)), (SWIPE + 3, (92, 10, 0, 12, 0)), (SWIPE + 7, (80, -26, 0, 30, 0)), (SWIPE + 16, (24, 34, 0, 60, 0))], f, "L"))
    P.update(arm("R", -14, 50, 0, 50, 0))
    for side in "LR":
        P.update(fingers(side, **HANDS["claw"]))
    return lz_tail(P, f, 1.0, 10 * t)


def lz_where(f):
    """Nobody there. He looks to his right: the left side of his neck is bare."""
    P = bite_lz()
    t = keyed([(SWIPE + 8, 0.0), (BIT - 6, 1.0)], f, ease)
    P["head"] = (lerp(0, P["head"][0], t), lerp(10, P["head"][1], t), lerp(0, P["head"][2], t))
    hands(lz, P, (24, 40, 0, 62, 0))
    return lz_tail(P, f, 0.3, 24)


def lz_bitten(f):
    P = bite_lz()
    k = keyed([(FANG - 1, 0.0), (FANG + 2, 1.0), (YANK - 4, 0.8), (YANK + 6, 0.0)], f, back)
    s_ = math.sin(f * 0.5)
    jolt = pulse(f, FANG, 2, 3, 12)  # the moment the fangs go in
    P.update(arm("R", 30 + 14 * jolt + 24 * k * s_, 50 + 20 * k + 14 * jolt, 0, 60 - 20 * k * s_ - 20 * jolt, 0))  # the free claw flung out, grabbing at the air
    P.update(arm("L", 20 + 14 * k, 50, 0, 60 + 20 * k, 0))
    for side in "LR":
        P.update(fingers(side, c=lerp(0.55, 0.0, max(0, k)), s=1.0, t=0.8))
    return lz_tail(P, f, 0.5 + 2.2 * pulse(f, FANG, 2, 4, 16), 24)


def lz_after(f):
    """He sags, the two marks on his neck; he straightens; he looks at one claw, the other, and down at himself."""
    P = stand(lz, CNP, LZ_YAW, wide=1.35, step=0.1)
    up = ease(clamp((f - c["got"]) / 14))
    P["hip_z"] = lerp(B7["lhip"], -0.04, up)
    look1 = keyed([(c["back"] + 6, 0.0), (c["still"] if "still" in c else c["stuck"] - 8, 1.0)], f, ease)
    body = keyed([(c["stuck"] + 8, 0.0), (c["stuck"] + 18, 1.0), (c["body"] + 2, 1.0), (c["body"] + 12, 0.0)], f, ease)  # down at himself
    sag = keyed([(c["body"] - 8, 0.0), (c["body"] + 2, 1.0)], f, ease)
    P["spine"] = (lerp(10, 2, up) + 10 * body + 5 * sag + 1.4 * math.sin(f * 0.07), 0, 0)
    P["chest"] = (3 * sag, 0, 0)
    P["neck"] = (6 * look1 * (1 - body) + 14 * body, 4 * look1 - 4 * body, 0)
    P["head"] = (keyed([(YANK, -4), (c["got"], 6), (MIND, -2), (c["back"] + 4, -2), (c["back"] + 14, 14), (c["stuck"] + 8, 14), (c["stuck"] + 18, 24), (c["body"] + 2, 24), (c["body"] + 12, 8), (RD[1], 8)], f, ease),
                 keyed([(YANK, -20), (c["got"], 0), (c["back"] + 4, 0), (c["back"] + 14, -16), (c["stuck"], -16), (c["stuck"] + 10, 8), (c["body"] + 2, 4), (c["body"] + 12, -14), (RD[1], -14)], f, ease),
                 keyed([(YANK, 8), (c["got"], 0), (MIND + 4, 8), (c["back"] + 10, 0)], f, ease))
    REST_, LOOK_ = (8, 18, 0, 24, 0), (58, 10, -24, 92, -22)
    P.update(armkeys([(YANK, (24, 40, 0, 62, 0)), (YANK + 12, (6, 22, 0, 22, 0)), (c["back"] + 10, REST_), (c["back"] + 24, (-12, 8, 0, 16, 0)), (RD[1], (-12, 8, 0, 16, 0))], f, "L"))  # down and back: Spider-Man comes up on this side
    P.update(armkeys([(YANK, (30, 50, 0, 60, 0)), (YANK + 14, REST_), (c["back"] + 2, REST_), (c["back"] + 12, LOOK_), (c["stuck"] + 4, LOOK_), (c["stuck"] + 12, (44, 26, -10, 70, -20)), (c["body"] + 2, (44, 26, -10, 70, -20)), (c["body"] + 10, LOOK_), (RD[1], LOOK_)], f, "R"))
    op = keyed([(c["back"] + 8, 0.35), (c["back"] + 14, 0.1), (c["back"] + 22, 0.5), (c["stuck"] + 4, 0.1), (c["body"] + 2, 0.35), (c["body"] + 10, 0.2)], f, ease)  # the claw opens and closes: his, and not his
    P.update(fingers("R", c=op, s=0.8, t=0.7))
    P.update(fingers("L", c=0.15 if f < c["got"] + 6 else op, s=0.5, t=0.6))
    return lz_tail(P, f, 0.8, 20 * (1 - up))


JAW_BIT = 34  # thrown open when the fangs go in


def lz_pose(f):
    if f >= GIVE[0]:
        P = turn(lz, CNP, LZ_YAW, 70, GIVE[0], GIVE[0] + 12, f)
        A_ = lz_after(f)
        A_["root"], A_["feet"] = mix(A_, P, ease(clamp((f - GIVE[0]) / 4)))["root"], mix(A_, P, ease(clamp((f - GIVE[0]) / 4)))["feet"]
        P = mix(A_, lz_give(lz, CNP, f), ease(clamp((f - GIVE[0] - 4) / (GIVE[1] - GIVE[0] - 4))))
        P["jaw"] = (lerp(4, lz.jaw_open("neutral", 0.0, None), ease(clamp((f - GIVE[0]) / 10))), 0, 0)
        return P
    P = seq(f, [(0, lz_curl, 0), (L2 - 3, lz_roar, 9), (SNAP, lz_swipe, 4), (SWIPE + 8, lz_where, 8), (FANG - 1, lz_bitten, 3), (YANK + 2, lz_after, 10)])
    P["hip_z"] = P["hip_z"] + bite_dip(f)  # after the melt between moves, so he and Morbius go down by exactly the same on every frame
    P["jaw"] = (keyed([(L2, 4), (L2 + 6, 34), (SNAP - 2, 30), (SNAP + 4, 10), (SWIPE + 2, 30), (SWIPE + 10, 6), (FANG - 1, 6), (FANG + 2, JAW_BIT), (FANG + 9, JAW_BIT - 4), (FANG + 18, 16), (YANK, 10), (c["got"], 4), (MIND, 8), (MIND + 10, 4), (c["body"] - 4, 4), (c["body"] + 4, 12), (c["body"] + 12, 3)], f, ease), 0, 0)
    return P


def lz_face(f):
    mood = step([(0, "angry"), (SWIPE + 8, "neutral"), (FANG, "wide"), (YANK, "angry"), (c["got"], "neutral"), (MIND, "wide"), (MIND + 14, "sad"), (GIVE[0] + 4, "neutral")], f)
    shut = keyed([(MIND - 5, 0.0), (MIND - 2, 1.0), (MIND + 1, 1.0), (MIND + 4, 0.0), (MIND + 8, 0.0), (MIND + 10, 1.0), (MIND + 12, 0.0)], f, ease)  # two blinks: the eyes that open are Connors'
    lz.act(f, mood=mood, blink=max(shut, blinks(f, 5) if f > MIND + 20 else 0.0), human=f >= MIND, marks=f >= YANK,
           gaze=(0, 0) if f < c["back"] + 4 else (-0.5, -0.6) if f < c["stuck"] else (0.3, -0.8) if f < GIVE[0] + 6 else (0.3, -0.3))


# ------------------------------------------------------------------ Spider-Man, shot d
def sp_look(f):
    """Bent over the thing in the surf, hands on his knees; it moves: he straightens up and back."""
    y = yaw_to(SPL, MBD)
    up = keyed([(c["vampire"], 0.0), (c["vampire"] + 8, 1.0)], f, back)
    P = stand(sp, SPL, y, wide=1.2, step=0.1)
    P["spine"] = (lerp(34, -6, up), 0, 0)
    P["hip_z"] = -0.14 * (1 - up)
    P["head"] = (lerp(4, 8, up), 0, keyed([(RD[0], -8), (RD[0] + 20, 8), (c["vampire"] - 4, 8), (c["vampire"], 0)], f, ease))
    P.update(sp_arms(f, [(RD[0], {"": (44, 10, 0, 18, 0), "2": (6, 44, 0, 50, 0), "3": (-14, 40, 0, 50, 0)}), (c["vampire"], {"": (44, 10, 0, 18, 0), "2": (6, 44, 0, 50, 0), "3": (-14, 40, 0, 50, 0)}), (c["vampire"] + 9, STARTLE)], "relax" if f < c["vampire"] else "open"))
    return P


def sp_leash(f):
    """The webs out; then all his weight on them, heels dragging furrows."""
    d = keyed([(NET_ON + 4, 0.0), (NET_ON + 18, 0.5), (NET_ON + 22, 0.35), (NET_ON + 36, 0.85), (NET_ON + 40, 0.7), (SNAP, 1.0)], f, ease)
    at = (lerp(SPL[0], SPL2[0], d), lerp(SPL[1], SPL2[1], d))
    tug = pulse(f, NET_ON + 19, 2, 1, 6) + pulse(f, NET_ON + 37, 2, 1, 6)
    on = ease(clamp((f - NET_ON - 1) / 6))
    P = stand(sp, at, Y_UB, wide=1.4, step=0.1)
    for s_, b in (("L", 0.3), ("R", 0.16)):  # feet braced out in front of him
        x, y, z, yw = P["feet"][s_]
        P["feet"][s_] = (x - U[0] * b * on, y - U[1] * b * on, z, yw, -14 * on)
    P["hip_z"] = -0.2 * on - 0.05 * tug
    P["spine"] = (lerp(8, -20, on) - 10 * tug, 0, 3 * math.sin(f * 0.3))
    P["neck"], P["head"] = (6 * on, 0, 0), (8 * on, 0, 0)
    P.update(sp_arms(f, [(NETS - 6, STARTLE), (NETS - 1, AIM), (NET_ON + 2, AIM), (NET_ON + 7, SWING), (NET_ON + 17, SWING), (NET_ON + 19, HAUL), (NET_ON + 26, SWING), (NET_ON + 35, SWING), (NET_ON + 37, HAUL), (NET_ON + 44, SWING)],
                     lambda tag, side: WEBHAND if f < NET_ON + 3 else HANDS["grip"] if tag != "3" else HANDS["open"]))
    return P


def sp_sit(f):
    """The lines go: over backwards, down on his seat in the wash."""
    at = on_u(3.5)
    P = stand(sp, at, Y_UB, wide=1.5)
    for s_, b in (("L", 0.62), ("R", 0.52)):
        x, y, z, yw = P["feet"][s_]
        P["feet"][s_] = (x - U[0] * b, y - U[1] * b, z + 0.02, yw, -24)
    P["hip_z"] = -0.72
    P["spine"], P["head"] = (-14, 0, 0), (12, 0, 0)
    hands(sp, P, (-34, 26, 0, 8, -50), "open", ("", "3"))
    hands(sp, P, (30, 60, 0, 50, 0), "open", ("2",))
    return P


def sp_aim2(f):
    """Up onto one knee and fires again, all his weight into the haul: right round and out to sea."""
    at = on_u(3.3)
    up = ease(clamp((f - BIT - 6) / 12))
    y1 = yaw_to(at, SEA)
    P = pivot(sp, at, lambda q: lerp_yaw(Y_UB, y1, 0.8 * ease(clamp((q - YANK + 2) / 14))), f, YANK - 2, YANK + 12, every=7, wide=1.4)
    P["hip_z"] = lerp(-0.5, -0.12, up) - 0.1 * pulse(f, YANK + 2, 4, 2, 8)
    P["spine"] = (keyed([(BIT + 10, 12), (WEB2, 6), (YANK - 3, 16), (YANK + 4, -18), (YANK + 16, 2)], f, back), 0, 0)
    P["chest"] = (0, keyed([(YANK - 3, 14), (YANK + 5, -20), (YANK + 16, 0)], f, ease), 0)
    P.update(sp_arms(f, [(BIT + 6, READY), (WEB2 - 5, READY), (WEB2 - 1, AIM), (YANK - 3, AIM), (YANK + 3, HAUL), (YANK + 9, LETGO), (YANK + 18, LETGO), (YANK + 28, DOWN)],
                     lambda tag, side: WEBHAND if f < WEB2 + 1 else HANDS["grip"] if f < YANK + 7 and tag != "3" else HANDS["open"]))
    return P


SP_END = (CNP[0] + LAB_GAP[0], CNP[1] + LAB_GAP[1])  # beside the Lizard exactly as in the lab
SPW = (MIND + 4, c["stuck"] + 18)
GIVE = (c["stuck"] + 19, RD[1] - FADE - 5)  # the Lizard turns to him; both hold a hand out


def sp_come(f):
    """Over to him: are you all right?"""
    w = walk(sp, [(SPW[0], on_u(3.3)), (SPW[1], SP_END)], f, stride=0.62)
    P = {**w, **walk_body(w, amp=18, lean=5, tag_sets=TAGS)}
    for tag in ("2", "3"):
        for side in "LR":
            ua = P[f"upperarm{tag}.{side}"]
            P[f"upperarm{tag}.{side}"] = (ua[0] * 0.7, ua[1], ua[2] - (1 if side == "L" else -1) * (28 if tag == "2" else 16))
    if f <= SPW[1]:
        return P
    y0 = yaw_to(on_u(3.3), SP_END)
    P = mix(P, turn(sp, SP_END, y0, -70, SPW[1], SPW[1] + 9, f), ease(clamp((f - SPW[1]) / 3)))
    return mix(P, sp_give(sp, SP_END, f), ease(clamp((f - SPW[1] - 5) / 10)))


def sp_d(f):
    return seq(f, [(0, lambda q: sp_watch(sp, SPL, q), 0), (RD[0] + FADE + 4, sp_look, 14), (NETS - 6, sp_leash, 5), (SNAP + 1, sp_sit, 8), (BIT + 4, sp_aim2, 10), (SPW[0], sp_come, 8)])


# ------------------------------------------------------------------ shot g: the question, and round again
MBG = (0.8, 3.5)  # behind him
T0 = END - 18  # the leap of frame 0 starts here


def sp_g(f):
    t = f - END
    LOOK2 = {"": (34, 22, 10, 85, -10), "2": DOWN["2"], "3": DOWN["3"]}
    P = turn(sp, SPA, 0, 90, c["six2"] + 4, END - 12, f) if f > c["six2"] + 3 else stand(sp, SPA, 0)
    br = math.sin(f / 30 * 2 * math.pi * 0.3)
    P["spine"] = (keyed([(RG[0], 4), (c["take"], 0), (c["take"] + 8, -5), (c["six2"], -2), (c["six2"] + 6, -10), (END - 10, 4)], f, back) + 1.2 * br, 0, 0)
    look = keyed([(RG[0], 22), (c["take"] - 2, 22), (c["take"] + 6, -2), (c["blood2"], 0)], f, ease)
    over = keyed([(c["blood2"] - 2, 0), (c["blood2"] + 6, 40), (c["six2"] + 2, 40), (c["six2"] + 12, 0)], f, ease)  # over his shoulder: what is that
    P["neck"], P["head"] = (look * 0.4, over * 0.4, 0), (look * 0.6, over * 0.6, keyed([(c["take"], 0), (c["take"] + 6, 8), (c["blood2"] - 4, 0)], f, ease))
    P.update(sp_arms(f, [(RG[0], LOOK2), (c["take"] - 2, LOOK2), (c["take"] + 8, DOWN), (c["six2"] - 2, DOWN), (c["six2"] + 7, STARTLE), (END - 14, STARTLE), (END - 7, READY)], "relax" if f < c["six2"] else "open"))
    if f < c["take"]:
        for side in "LR":
            w = 0.5 + 0.5 * math.sin((f - RG[0]) * 0.5 + (0.8 if side == "L" else 0))
            P.update(fingers(side, c=0.1 + 0.5 * w, s=0.8 * (1 - w), t=0.7))  # ten fingers, two hands
    P = mix(sp_hands(sp, SPA, f), P, ease(clamp((f - RG[0] - FADE - 2) / 8)))
    return mix(P, sp_a(t), ease(clamp((t + 10) / 8)))


def mb_g_up(f):
    u = ease(clamp((f - c["vampire2"] + 6) / 22))
    P = mb_crouch(MBG, yaw_to(MBG, SPA), 1 - u, 1.0)
    return hands(mb, P, (lerp(62, 24, u), lerp(14, 46, u), 0, lerp(6, 70, u), -20)) if u > 0.1 else P


def mb_g_run(f):
    j = (SPA[0] + IN0[0], IN0[1])
    w = walk(mb, [(T0 - 34, MBG), (T0 - 12, (2.25, 2.9)), (T0, j)], f, stride=0.42, lift=0.06)  # circling round to his side
    P = {**w, **walk_body(w, arms=False, lean=30)}
    P["hip_z"] -= 0.16
    P["root"] = P["root"][:3] + (lerp_yaw(P["root"][3], yaw_to(P["root"][:2], SPA) if f < T0 - 6 else -84, 0.7),)
    return hands(mb, P, (20, 34, 0, 60, 0))


def mb_g(f):
    return seq(f, [(0, mb_g_up, 0), (T0 - 35, mb_g_run, 10), (T0, lambda q: mb_leap_in(q - END), 5)])


# ------------------------------------------------------------------ which shot
def sp_pose(f):
    return sp_a(f) if f <= RA[1] else sp_d(f) if f <= RD[1] else sp_g(f)


def mb_pose(f):
    return mb_neck_limit(dict(mb_a(f) if f <= RA[1] else mb_d(f) if f <= RD[1] else mb_g(f)))


def sp_face(f):
    if f <= RA[1]:
        mood, wide = step([(0, "angry"), (LET + 8, "neutral"), (LEAP2 - 4, "wide")], f), pulse(f, LEAP2 + 4, 4, 20, 6)
    elif f <= RD[1]:
        mood = step([(0, "neutral"), (c["vampire"], "wide"), (NETS - 4, "angry"), (SNAP, "wide"), (BIT + 8, "angry"), (YANK + 20, "neutral"), (SPW[1], "neutral")], f)
        wide = pulse(f, c["vampire"] + 3) + pulse(f, SNAP + 3)
    else:
        mood = step([(0, "neutral"), (c["take"] + 4, "happy"), (c["blood2"], "wide"), (END - 12, "angry")], f)
        wide = pulse(f, c["blood2"] + 4)
    sp.act(f, mood=mood, blink=blinks(f, 3), wide=min(1.0, wide))


def mb_face(f):
    if f <= RA[1]:
        mouth = step([(0, "shout"), (HIT, "open"), (LAND, "grit"), (LAND + 12, "shout"), (KILL - 8, "grin"), (KILL, "shout")], f)
        mood = "wide" if HIT <= f < LAND else "angry"
    elif f <= RD[1]:
        mouth = step([(0, "grit"), (c["vampire"], "grin"), (c["washed"] + 10, "grit"), (NETS - 6, "shout"), (L2 + 2, "open"), (SNAP, "grit"), (SLIP[1], "bite"), (YANK, "open")], f)
        mood = step([(0, "angry"), (L2 + 2, "wide"), (SNAP, "angry"), (YANK, "wide")], f)
    else:
        mouth, mood = step([(0, "grit"), (c["vampire2"], "grin"), (T0 - 10, "shout")], f), "angry"
    mb.act(f, mood=mood, mouth=mouth, blink=blinks(f, 7) if mouth in ("grit", "grin") else 0.0)


# ------------------------------------------------------------------ bake; everyone stands on the sloping sand; who is in which shot
def bake(ch, pose, face, ranges):
    roots = {}

    def rec(f):
        P = pose(f)
        P.pop("_raw", None)
        r, hz = P["root"], ch.hip_z
        pitch = math.radians(r[4]) if len(r) > 4 else 0.0  # a body carried flat: the sand under its hips, not under its root
        d = fwd(r[3]) * math.sin(pitch) * hz
        roots[f] = (r[0] + d.x, r[1] + d.y)
        return P
    for a, b in ranges:
        Animator(ch).bake(a, b, rec, face)
    for a, b in ranges:
        ground_z(ch, a, b, lambda f: roots[f], G)


bake(mb, mb_pose, mb_face, RANGES)
bake(sp, sp_pose, sp_face, RANGES)
bake(cn, cn_pose, cn_face, [RD])
bake(lz, lz_pose, lz_face, [RD])
ob = lz.rig.ob
ob.data.bones["head"].inherit_scale = "NONE"
for f in range(RD[0], RD[1] + 1):  # his neck stretched as he turns it, for the bite
    pb = ob.pose.bones["neck"]
    pb.scale = (1.0, lerp(1.0, B7["lneck"], keyed([(SWIPE + 8, 0.0), (BIT - 6, 1.0), (YANK + 4, 1.0), (c["got"] + 10, 0.0)], f, ease)), 1.0)
    pb.keyframe_insert("scale", frame=f)

SKIN = [(c["went"] - 22, "#E6B28C"), (c["full"], "#9DB86A")]


def skin_to(mats, base, keys):
    """Connors' skin going green before it takes him."""
    b, n = kit.hexc(base), 0
    for m in bpy.data.materials:
        if m.name not in mats or not m.node_tree:
            continue
        for nd in m.node_tree.nodes:
            for sock in nd.inputs:
                v = getattr(sock, "default_value", None)
                if v is None or not hasattr(v, "__len__") or len(v) != 4 or any(abs(v[i] - b[i]) > 1e-3 for i in range(3)):
                    continue
                n += 1
                for f, hx in keys:
                    sock.default_value = kit.hexc(hx)
                    sock.keyframe_insert("default_value", frame=f)
    print("SKIN sockets keyed:", n)


skin_to(("c3d-cn-skin", "c3d-connors-skin"), "#E6B28C", SKIN)

# the hand that lands: Morbius' on the Lizard's arm while he bites
grip = [(FANG, 0), (FANG + 5, 1), (YANK - 4, 1), (YANK - 1, 0)]
contacts([(mb, "", "L", grip, surf(lz, lambda f: on_bone(lz, "upperarm.L", (0.08, 0.0, -0.05), 0.7), r"^ua\.L$", 0.075), 0.0)], range(FANG - 1, YANK + 2), "CONTACT bite")

grow(sp, ("2", "3"), [(RA[0], 1.0), (RD[1], 1.0), (RG[0], 0.0), (c["six2"], 0.0), (c["six2"] + 10, 1.0)], RA[0], RG[1])
F0, F1 = S["f0"], S["f1"]
show(sp, [RA, RD, RG], F0, F1)
show(mb, [RA, RD, RG], F0, F1)
show(cn, [(RD[0], SWAP[0] + 5)], F0, F1)
show(lz, [(SWAP[0] + 6, RD[1])], F0, F1)


# ------------------------------------------------------------------ the webs
WEB = kit.emissive("web-line", "#EEF2FA", 0.9)


def tube(name, r=0.0095, seg=6):
    o = kit.cyl((0, 0, 0), r, 1.0, WEB, seg=seg, name=name)
    import bmesh
    bm = bmesh.new()  # along +Z from its origin, one metre long
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=1.0)
    bmesh.ops.translate(bm, vec=(0, 0, 0.5), verts=bm.verts)
    bm.to_mesh(o.data)
    bm.free()
    o.rotation_mode = "QUATERNION"
    o.location, o.modifiers and [o.modifiers.remove(m) for m in list(o.modifiers)]
    kit.tryset(o, "visible_shadow", False)
    return o


def web(name, a, b, reach, f0, f1, slack=None):
    """A web line from a(f) to b(f) (world points read after frame_set). reach(f) -> (s0, s1), the part of the way that
    is there: shooting out (0, 0..1), cut loose (0..1, 1). slack(f) 0..1 bows it downward. Four straight pieces and a splat
    where it lands."""
    N = 4
    segs = [tube(f"web-{name}{i}") for i in range(N)]
    sp_ = [tube(f"web-{name}-splat{i}", 0.007) for i in range(6)]
    sc = bpy.context.scene

    def put(o, p, q, f):
        d = q - p
        o.location = p
        o.rotation_quaternion = d.to_track_quat("Z", "Y") if d.length > 1e-5 else (1, 0, 0, 0)
        o.scale = (1, 1, d.length) if d.length > 1e-3 else (1e-4,) * 3
        for k in ("location", "rotation_quaternion", "scale"):
            o.keyframe_insert(k, frame=f)
    for f in range(f0 - 1, f1 + 2):
        s0, s1 = reach(f) if f0 <= f <= f1 else (0.0, 0.0)
        if s1 - s0 < 0.01:
            for o in segs + sp_:
                o.scale = (1e-4,) * 3
                o.keyframe_insert("scale", frame=f)
            continue
        sc.frame_set(f)
        A_, B_ = Vector(a(f)), Vector(b(f))
        sag = (slack(f) if slack else 0.0) * (B_ - A_).length * 0.25
        at = lambda s: A_.lerp(B_, s) - Vector((0, 0, sag * 4 * s * (1 - s)))
        for i, o in enumerate(segs):
            put(o, at(lerp(s0, s1, i / N)), at(lerp(s0, s1, (i + 1) / N)), f)
        n = (A_ - B_).normalized()
        x = n.cross(Vector((0, 0, 1))).normalized()
        y = n.cross(x)
        for i, o in enumerate(sp_):
            ang = i * math.pi / 3 + 0.3
            L_ = (0.05, 0.075)[i % 2] if s1 >= 0.99 else 0.0
            put(o, B_, B_ + (x * math.cos(ang) + y * math.sin(ang)) * L_ + n * 0.01, f)


def wrist(tag, side):
    return lambda f: on_bone(sp, f"hand{tag}.{side}", u=0.35)


def on_mb(x, z, u, bone="chest"):
    return surf(mb, lambda f: on_bone(mb, bone, (x, 0.0, z), u), r"^(torso|pelvis)$", 0.012)


LINES = (("", "L", 0.06, 0.7), ("", "R", -0.06, 0.7), ("2", "L", 0.05, 0.1), ("2", "R", -0.05, 0.1))
for tag, side, x, u in LINES:
    nm = f"{tag or '1'}{side}"
    d = 0.7 if tag else 0.0  # the second pair a beat behind
    # the hook: out, on his chest, round, and the ends fly off after him
    web("a" + nm, wrist(tag, side), on_mb(x, 0.2, u), lambda f, d=d: (clamp((f - LET) / 6), clamp((f - HIT + 3.5 - d) / 3.5)), HIT - 3, LET + 5)
    # the leash: on his back, between the shoulders; the slack goes out of it; then it snaps in the middle
    web("d" + nm, wrist(tag, side), on_mb(x, -0.2, u, "spine" if tag else "chest"), lambda f, d=d: (0.0, clamp((f - NETS - d) / 3) * (1 - 0.55 * clamp((f - SNAP) / 1.5) - 0.45 * clamp((f - SNAP - 2) / 4))), NETS, SNAP + 6,
        slack=lambda f: max(0.5 * (1 - clamp((f - NET_ON) / 5)), clamp((f - SNAP) / 3)))
for tag, side, x, u in LINES[:2] + LINES[2:]:
    nm = f"{tag or '1'}{side}"
    web("e" + nm, wrist(tag, side), on_mb(x, -0.2, u, "spine" if tag else "chest"), lambda f: (clamp((f - YANK - 9) / 6), clamp((f - WEB2 + 4) / 4)), WEB2 - 4, YANK + 15,
        slack=lambda f: 0.35 * (1 - clamp((f - WEB2) / 5)))


# ------------------------------------------------------------------ what his landings throw up
def spray(name, at, f0, n, m, up, out, size, life=16, z0=0.0, aim=None):
    """A burst of drops or clumps from `at` at frame f0: thrown out and up, falling back, shrinking away."""
    for i in range(n):
        o = kit.ball((0, 0, 0), (size * (0.5 + kit.rnd(f"{name}s{i}")),) * 3, m, sub=1, name=f"splash-{name}{i}")
        a = 2 * math.pi * kit.rnd(f"{name}a{i}") if aim is None else math.radians(aim + 110 * (kit.rnd(f"{name}a{i}") - 0.5))
        vx, vy = (out * (0.4 + 0.8 * kit.rnd(f"{name}r{i}")) * v for v in (math.cos(a), math.sin(a)))
        vz = up * (0.5 + 0.7 * kit.rnd(f"{name}u{i}"))
        for f in range(f0 - 1, f0 + life + 2):
            t = max(0, f - f0)
            k = 0.0 if f < f0 or t > life else 1 - (t / life) ** 2
            o.location = (at[0] + vx * t, at[1] + vy * t, max(z0, z0 + vz * t - 0.0055 * t * t))
            s_ = max(1e-4, k)
            o.scale = (s_, s_, s_)
            o.keyframe_insert("location", frame=f)
            o.keyframe_insert("scale", frame=f)


FOAM = kit.mat("splash-foam", "#DCE8F2", rough=0.4, emit="#9FB8D8", emit_k=0.15)
spray("land", MB_LAND, LAND, 40, FOAM, 0.1, 0.05, 0.028, z0=G(*MB_LAND), aim=20)
spray("skid", MB_FAR, LAND + 5, 18, FOAM, 0.06, 0.05, 0.02, z0=G(*MB_FAR), aim=10)
spray("sea", SEA, SEA_T - 1, 46, FOAM, 0.15, 0.06, 0.045, life=24, z0=-0.08)
spray("seat", on_u(3.5), SNAP + 7, 16, FOAM, 0.06, 0.04, 0.018, z0=G(*on_u(3.5)))


# ------------------------------------------------------------------ the camera
OPEN = ((0.52, -2.0, 1.25), (0.6, 1.5, 1.2), 20)  # frame 0 and the last frame (the loop)
EYES = bone_world(lz, "head", MIND + 6, False) + Vector((0, 0, 0.06))
eye = lambda off: tuple(EYES + Matrix.Rotation(math.radians(LZ_YAW), 3, "Z") @ Vector(off))  # from his eyes, in his own facing
face = lambda f, dz=0.0: tuple(bone_world(mb, "head", f) + Vector((0, 0, dz)))
SHOTS = [
    # a: back as he comes round between us; after the throw, low into the surf to the red eyes; back before him as he comes again
    [(RA[0],) + OPEN, (HIT + 2, (0.42, -2.02, 1.25), (0.48, 1.5, 1.18), 20), (TAUT + 9, (0.0, -2.4, 1.3), (-0.06, 1.5, 1.14), 20.5), (LET - 9, (-0.15, -2.35, 1.32), (-0.16, 1.5, 1.12), 20.5),
     (LET + 3, (0.3, -1.5, 1.3), (0.6, 2.3, 1.08), 21.5), (LAND + 3, (0.8, -0.2, 1.12), (1.7, 3.5, 0.9), 23.5), (LAND + 16, (1.2, 1.15, 0.98), face(LAND + 16, -0.08), 27), (KILL - 4, (1.36, 1.45, 0.95), face(KILL - 4, -0.05), 29)]
    + join("ab", "out", SPA, G(*SPA), lead=4),
    # d: low, round to his face; back to show everyone; in and out with the Lizard; the bite; after the yank; round him from his eyes to his claw
    join("cd", "in", SPL, G(*SPL), lead=4) + [
        (c["vampire"] - 10, (0.78, 0.76, 0.7), (1.08, 2.7, 0.6), 24), (c["vampire"] + 8, (0.66, 0.62, 0.7), (1.12, 2.7, 0.78), 24), (c["washed"] + 20, (0.45, -0.35, 1.1), (0.98, 2.6, 1.1), 22),
        (NETS, (-0.1, -2.3, 1.26), (0.08, 2.1, 1.06), 20.5), (c["went"] - 4, (-0.2, -1.95, 1.12), (0.02, 1.9, 1.0), 20.5), (L2 + 6, (-0.34, -2.15, 1.16), (-0.32, 1.85, 1.14), 20.5),
        (SNAP + 4, (-0.3, -1.75, 1.14), (-0.22, 1.7, 1.15), 20.5), (BIT + 2, (-0.42, -0.22, 1.1), (-0.65, 1.08, 1.31), 25), (YANK - 5, (-0.46, 0.0, 1.1), (-0.65, 1.08, 1.32), 26.5),
        (YANK + 10, (-0.12, -1.05, 1.45), (-0.12, 1.9, 1.3), 20.5), (SEA_T, (-0.04, -0.98, 1.45), (-0.34, 1.9, 1.3), 21), (c["got"] + 9, (-0.02, -0.62, 1.58), (-0.5, 1.2, 1.5), 23), (MIND + 2, eye((0.42, -1.3, 0.08)), eye((0.0, -0.06, -0.05)), 25.5),
        (c["back"] + 2, eye((0.3, -1.2, 0.06)), eye((0.0, -0.06, -0.06)), 26), (c["stuck"] - 1, (-0.82, -0.72, 1.62), (-0.9, 1.0, 1.4), 23.5),
        (c["stuck"] + 20, (-0.4, -1.75, 1.4), (-0.3, 1.0, 1.25), 23)] + join("df", "out", CNP, G(*CNP), lead=4),
    # g: round him to show Morbius getting up behind; back to where the film began
    join("fg", "in", SPA, G(*SPA), lead=2) + [(c["take"] + 6, (-0.85, -0.5, 1.38), (-0.12, 1.7, 1.36), 21.5), (c["vampire2"] + 4, (-0.8, -0.75, 1.38), (0.06, 2.0, 1.32), 21.5),
     (c["blood2"] + 4, (-0.05, -1.5, 1.3), (0.34, 1.8, 1.26), 20.5), (END - 14, (0.48, -1.95, 1.25), (0.58, 1.5, 1.2), 20), (END - 4,) + OPEN, (RG[1],) + OPEN],
]


def focus(f):
    if f <= RA[1]:
        a, b = Vector((SPA[0], SPA[1], 1.3)), Vector((1.8, 3.5, 0.9))
        return a.lerp(b, ease(clamp((f - LET) / 12))).lerp(a, ease(clamp((f - KILL - 4) / 16)))
    if f < NETS - 20:
        return Vector((SPL[0], SPL[1], 1.2)).lerp(Vector((MBD[0], MBD[1], 0.7)), 0.7)
    if f <= RD[1]:
        return Vector((CNP[0], CNP[1] - 0.05, 1.5))
    return Vector((SPA[0], SPA[1], 1.5))


cam = Glide(S["cam"], SHOTS, focus=focus, fstop=4.0, soft=5.0)
cam.bake(RANGES)
# a soft key from the camera side so faces read in the moonlight (it rides with the camera)
key = bpy.data.objects.new("face-key", bpy.data.lights.new("face-key", "AREA"))
key.data.energy, key.data.size, key.data.color = 160, 2.5, kit.hexc("#9FB2E0")[:3]
kit._link(key, None)
key.parent = S["cam"]
key.location = (0.6, 0.5, 0.3)
