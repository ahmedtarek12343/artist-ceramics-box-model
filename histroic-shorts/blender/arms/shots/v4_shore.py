# The shore at night: shot a (the hook), shot d (Morbius in the surf, Connors goes full Lizard, the bite) and shot g
# (the question; Morbius comes again, the loop). Frames come from cues (v4common.C), never typed in.
#   a  0 ...      a fight on the wet sand: Morbius' claw caught at the wrist (frame 0); the right cross; he slashes, Spider-
#                 Man ducks; the uppercut; "six arms": four fists land; "kill": the lunge for the neck, a palm under his
#                 jaw; "first": a kick in the stomach throws him into the surf; the camera lifts to the moon (dissolve)
#   d  morbius    a body in the surf; "vampire": the head comes up, red eyes; "washed": he stands; Connors comes down
#                 the beach; "attacked": the lunge, Connors falls; "went full": he curls up and melts into the Lizard,
#                 who rears up roaring; "bite": Morbius' spring knocks him down sitting, Spider-Man runs in; "bit":
#                 fangs in the side of his throat; Spider-Man yanks Morbius off down the sand; "somehow": the Lizard staggers; "mind": his eyes
#                 clear; "back": he looks at his own claw (dissolve to the lab on the claw)
#   g  ask        from the moon down to Spider-Man with two arms, looking at his hands; "vampire": behind him Morbius
#                 rises from the surf; "six": the lunge; "arms": caught, the frame the film began on (the loop)
import math, os, sys
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "..", "lib"), os.path.join(HERE, ".."), HERE]
import kit
import cast_arms as A
from cast3d import arm, fingers, HANDS, stand, walk, walk_body, keyed, ease, back, Animator, turn, blinks, lerp, clamp, armkeys
from v4common import bone_world, FADE, C, span, step, pulse, yaw_to, ahead, Camera, show, grow, ground_z, TAGS, SP, sp_arm_pose, SWAP, on_bone, contacts, blend, surf, fwd

G = S["ground"]
sp, mb, cn, lz = A.SpiderMan(), A.Morbius(), A.Connors(), A.Lizard()
RA, RD, RG = span("a"), span("d"), span("g")
RANGES = (RA, RD, RG)
c = C

# ------------------------------------------------------------------ where everyone stands
SPA, MBA = (-0.45, 1.5), (0.45, 1.5)  # the hook (and the last frame): squared up on the wet sand, side on to the sea
MBD = (1.55, 2.7)  # washed up in the shallows
CN0, CND = (-4.2, -3.6), (-0.25, 0.6)  # Connors comes down the beach and stops, looking at the thing in the surf
DIR = ((MBD[0] - CND[0]) / 2.766, (MBD[1] - CND[1]) / 2.766)  # from Connors to the shallows


def along(p, d, side=0.0):
    return (p[0] + DIR[0] * d - DIR[1] * side, p[1] + DIR[1] * d + DIR[0] * side)


def L3(p, d, side, z):
    return (*along(p, d, side), z)


CNF = along(CND, -0.45)  # Connors driven back here by the leap; the Lizard rises here
# Morbius: the impact, bearing down at an arm's length, standing back over him (clear of Connors' curl)
MBI, MBL, MBL2 = along(CND, 0.76), along(CNF, 0.64), along(CNF, 1.0, 0.06)
# knocked down the sand by the claw, to the camera side (so the spring back does not go through the Lizard)
MBL3 = along(CNF, 0.95, 0.06)  # he goes at the rising Lizard again: the backhand catches him here
MBK = along(CNF, 0.1, -1.8)
# The bite. His spring takes the Lizard in the chest and knocks him down sitting on the sand. Morbius kneels behind
# his right shoulder, holds his head away with one hand, and bites the side of his throat from above. Standing or
# lying, there was no room for it (measured on the models): the Lizard's coat stands out round his short neck, and
# Morbius' brow and fringe stand in front of his mouth. The pose below was searched on the models: the Lizard's head
# thrown back and turned away, his neck held long, his right shoulder dropped. It leaves room for a face at the
# throat with nothing through anything.
IMP = along(CNF, 0.35, -0.6)  # where Morbius' spring meets him (in front of his right shoulder)
BITE_MB = {"root": (-0.0657, -0.1578, 0.0, -162.6), "feet": {"L": (0.0441, -0.8424, 0.2414, -162.6, 33.4), "R": (0.2347, -0.7826, 0.2414, -162.6, 33.4)},
           "hip_z": -0.3265, "hips": (5.89, 0, 0), "spine": (35.6, 30.4, -8.6), "chest": (27.2, 19.6, 36.8), "neck": (-7.4, 13.6, 9.1),
           "head": (-10.1, 5.0, 7.3), "shoulder.L": (0, 0, 21.39), "shoulder.R": (0, 0, 10.35)}  # kneeling, toes tucked under
BITE_LH = (0.0144, 0.2748, -0.0013)  # his left palm on the crown of the Lizard's head (its head bone's space), wrist bent back
BITE_RH = (0.0001, 0.1845, -0.0529)  # his right palm pinning the Lizard's right forearm (forearm.R space; searched clean, hand (-30, 0, 30))
SIT = dict(drop=0.75, fwd=0.75, neck=1.2)  # the Lizard sitting: hips down, feet out in front, the neck held long
MBB = BITE_MB["root"][:2]
FACE_B = (math.sin(math.radians(BITE_MB["root"][3])), -math.cos(math.radians(BITE_MB["root"][3])))  # Morbius' facing at the bite
BITE_N = (0.945, -0.311)  # out of the bitten side of the Lizard's throat (level)
BITE_HOLD = 0.5  # in the bite he stays this much of 8 cm off the searched pose: the fangs at the skin, the nose on it
LZE = CNF
BITE_T = L3(CNF, 0.11, -0.09, 0.95)  # the bitten side of his throat


def lerp_yaw(a, b, w):
    return a + (((b - a + 180.0) % 360.0) - 180.0) * w


SPE0, SPE = (-5.5, -0.6), along(CNF, 0.65, -1.05)  # Spider-Man ends at Morbius' right, clear of his knees
SPF = along(CNF, 0.95, -1.3)  # where his run stops, a step short (his arms swing clear of Morbius)
SPE_RUN = (along(CNF, -1.5, -1.6), along(CNF, 0.0, -2.4))  # wide round behind Morbius' feet, not through anyone
MBT = along(CNF, -3.6, -2.2)  # Morbius yanked off him and flung down the sand
MBG = (1.9, 3.2)  # shot g: Morbius in the surf behind Spider-Man


# ------------------------------------------------------------------ the hook: a fight. Every blow lands on the body (contacts),
# the one hit reacts, and between blows there is sand between them. Frame 0 (and the last frame) is its first beat.
HK = dict(p1=c["cure"] + 5,  # the right cross lands on his left cheek (the side toward the camera)
          sw=c["cure"] + 23,  # his right-hand slash at head height passes over the duck
          up=c["six"] - 6,  # the low right uppercut into his stomach
          fl=(c["six"] + 1, c["six"] + 4, c["six"] + 7, c["six"] + 10),  # "six arms": four fists, one after another
          lunge=c["kill"] - 9,  # he lunges for the neck, claws up; Spider-Man sways back: the fangs snap on air
          kick=c["first"] - 3)  # the kick in the stomach
h = HK
SP_X = [(0, -0.45), (h["p1"] - 6, -0.45), (h["p1"], -0.33), (h["p1"] + 8, -0.33), (h["p1"] + 13, -0.42), (h["sw"] - 6, -0.42), (h["sw"], -0.5),
        (h["up"] - 5, -0.5), (h["up"], -0.28), (h["fl"][0] - 1, -0.28), (h["fl"][3] + 2, -0.08), (h["lunge"] - 4, -0.08), (h["lunge"] + 1, -0.32)]
MB_X = [(0, 0.45), (h["p1"], 0.45), (h["p1"] + 8, 0.68), (h["sw"] - 9, 0.68), (h["sw"] - 2, 0.5), (h["sw"] + 5, 0.44), (h["up"] + 1, 0.44), (h["up"] + 7, 0.52),
        (h["fl"][0], 0.56), (h["fl"][3] + 3, 0.74), (h["lunge"], 0.7), (h["lunge"] + 6, 0.42)]
MB_FLY = (0.42, 1.5), (2.5, 1.85)  # thrown into the surf by the kick
GUARD = {("", "R"): (20, 26, 0, 138, 0), ("", "L"): (26, 20, 0, 132, 0), ("2", "R"): (24, 40, 0, 120, 0), ("2", "L"): (24, 40, 0, 120, 0),
         ("3", "R"): (-18, 30, 0, 104, 0), ("3", "L"): (-18, 30, 0, 104, 0)}  # fists up; the low pair cocked at the hips
JAB = {"": (84, 8, 0, 10, 0), "2": (80, 14, 0, 12, 0), "3": (66, 12, 0, 30, 0)}  # arms thrown out (the hands are then put on the spot)
CATCH = (62, 22, 0, 40, 0)  # the middle right hand up at his wrist
MB_GUARD = (10, 60, 0, 100, 0)  # his claws up and out to the sides (not in the middle between them)


def shuffle(ch, a, b, f0, f1, f, yaw, lead, **kw):
    """A quick fighter's step from a to b: the lead foot skims there first, the other follows; the body glides."""
    u = clamp((f - f0) / max(1, f1 - f0))
    P0, P1 = stand(ch, a, yaw, **kw), stand(ch, b, yaw, **kw)
    P = dict(P1)
    P["root"] = tuple(lerp(x, y, ease(u)) for x, y in zip(P0["root"], P1["root"]))
    feet = {}
    for side in "LR":
        s0, s1 = (0.0, 0.6) if side == lead else (0.35, 1.0)
        v = clamp((u - s0) / (s1 - s0))
        e = ease(v)
        p, q = P0["feet"][side], P1["feet"][side]
        feet[side] = (lerp(p[0], q[0], e), lerp(p[1], q[1], e), lerp(p[2], q[2], e) + 0.05 * math.sin(math.pi * v), lerp(p[3], q[3], e))
    P["feet"] = feet
    return P


def track(ch, keys, f, yaw, front, y=1.5, **kw):
    """Where a fighter stands at f: keys [(frame, x)] along the line y. Between two spots a shuffle step (the front
    foot leads going forward, the back foot going back), else both feet planted."""
    for (f0, x0), (f1, x1) in zip(keys, keys[1:]):
        if f0 <= f < f1 and abs(x1 - x0) > 1e-4:
            ahead_ = (x1 - x0) * fwd(yaw).x > 0
            lead = front if ahead_ else ("L" if front == "R" else "R")
            return shuffle(ch, (x0, y), (x1, y), f0, f1, f, yaw, lead, **kw)
    return stand(ch, (keyed(keys, f), y), yaw, **kw)


def blow(t, up=3, hold=2, down=5):
    """An arm's weight onto the spot for a blow landing at t."""
    return [(t - up, 0), (t - 1, 1), (t + hold, 1), (t + hold + down, 0)]


KICK = {}  # Spider-Man's kicking ankle, frame by frame (his ground space): aimed at Morbius' baked stomach (aim_kick)


# ------------------------------------------------------------------ Spider-Man
def sp_a(f):
    h = HK
    f = max(f, 0)
    P = track(sp, SP_X, f, 90, "R", step=-0.2, wide=1.15)
    duck = keyed([(h["sw"] - 8, 0), (h["sw"] - 4, 1), (h["sw"] + 5, 1), (h["up"] - 3, 0.35), (h["up"] + 1, 0)], f, back)
    rise = keyed([(h["up"] - 3, 0), (h["up"], 1), (h["up"] + 5, 0)], f, back)
    cross = pulse(f, h["p1"], 4, 2, 6)
    jabs = sum(pulse(f, t, 2, 1, 4) for t in h["fl"])
    held = keyed([(h["lunge"] - 2, 0), (h["lunge"] + 3, 1), (h["kick"] - 6, 1), (h["kick"] - 4, 0)], f, back)  # swayed back
    kick = keyed([(h["kick"] - 7, 0), (h["kick"] - 3, 0.55), (h["kick"], 1), (h["kick"] + 3, 1), (h["kick"] + 12, 0)], f, back)
    P["hip_z"] = -0.05 - 0.3 * duck - 0.06 * held
    P["spine"] = (-4 + 16 * duck + 10 * cross + 6 * jabs - 10 * rise - 22 * held - 14 * kick, 0, 3 * math.sin(f * 0.3))
    side_turn = sum((1 if i % 2 else -1) * pulse(f, t, 2, 1, 4) for i, t in enumerate(h["fl"]))
    P["chest"] = (-2 + 6 * duck, 16 * cross + 10 * side_turn + 8 * rise, 0)  # the shoulder turns into each blow
    P["neck"] = (6 * duck - 4 * held, -6 * held, 0)
    P["head"] = (-2 + 8 * duck - 6 * held, -14 * held, 0)  # chin tucked; turned from the fangs
    for (tag, side), g in GUARD.items():
        kk = [(0, g)]
        if (tag, side) == ("2", "R"):
            kk = [(0, CATCH), (h["p1"] - 8, CATCH), (h["p1"] - 3, g)]
        elif (tag, side) == ("", "R"):
            kk = [(0, (12, 30, 0, 136, 0)), (h["p1"] - 4, (12, 30, 0, 136, 0)), (h["p1"] - 1, JAB[""]), (h["p1"] + 3, JAB[""]), (h["p1"] + 10, g)]
        elif (tag, side) == ("3", "R"):
            kk = [(0, g), (h["up"] - 5, (-24, 24, 0, 112, 0)), (h["up"] - 1, JAB["3"]), (h["up"] + 3, JAB["3"]), (h["up"] + 9, g)]
        for t, (tg, sd) in zip(h["fl"], (("2", "L"), ("2", "R"), ("", "L"), ("", "R"))):
            if (tag, side) == (tg, sd):
                kk += [(t - 3, g), (t - 1, JAB[tag]), (t + 1, JAB[tag]), (t + 5, g)]
        kk.sort(key=lambda k: k[0])
        P.update(armkeys(kk, f, side, tag))
        hand = "fist"
        if (tag, side) == ("2", "R") and f < h["p1"] - 6:
            hand = "relax"  # an open hand on his forearm (a fist cannot close round it)
        P.update(fingers(side, tag=tag, **HANDS[hand]))
    if KICK and h["kick"] - 7 <= f <= h["kick"] + 12:  # the right foot: up, the knee high, into his stomach, back down
        b = P["feet"]["R"]
        ch_ = (keyed(SP_X, f) + 0.15, b[1] + 0.03, 0.7, 90)  # knee up, the foot under it
        t = KICK[min(max(f, h["kick"]), h["kick"] + 3)]
        P["feet"]["R"] = keyed([(h["kick"] - 7, b), (h["kick"] - 3, ch_), (h["kick"], t), (h["kick"] + 3, t), (h["kick"] + 8, ch_), (h["kick"] + 12, b)], f, ease)
    return P


def sp_d(f):
    run = (c["bite"] + 6, c["bit"] + 14)
    yank = c["bit"] + 24
    yaw_e = yaw_to(SPE, MBB)
    if f < run[0]:
        P = stand(sp, SPE0, 90)
    elif f <= run[1]:
        w = walk(sp, [(run[0], SPE0), (run[0] + 26, SPE_RUN[0]), (run[0] + 33, SPE_RUN[1]), (run[1], SPF)], f, stride=0.95, lift=0.07)
        P = {**w, **walk_body(w, amp=40, lean=14, tag_sets=TAGS)}
        for tag in ("2", "3"):
            for side in "LR":
                ua = P[f"upperarm{tag}.{side}"]
                P[f"upperarm{tag}.{side}"] = (ua[0] * 0.8, ua[1], ua[2] - (1 if side == "L" else -1) * (30 if tag == "2" else 16))
        return P
    elif f >= c["mind"]:
        P = turn(sp, SPE, yaw_e, yaw_to(SPE, LZE), c["mind"], c["mind"] + 14, f)
    elif f <= run[1] + 6:
        P = shuffle(sp, SPF, SPE, run[1], run[1] + 6, f, yaw_e, "L", step=0.2)  # the step in to grab him
    else:
        P = stand(sp, SPE, yaw_e, step=0.2)
    kk = [(0, "ready"), (yank - 2, "ready"), (yank + 3, "shove"), (yank + 16, "ready"), (c["mind"], "ready"), (c["mind"] + 10, "rest")]
    kk2 = [(0, "rest"), (c["mind"] + 10, "rest")]  # the extra pairs stay down, clear of him
    spread = {"2": (-20, 60, 0, 30, 0), "3": (-30, 45, 0, 20, 0)}  # and swept back out of the way while he throws him
    for tag in TAGS:
        for side in "LR":
            P.update(sp_arm_pose(kk if tag == "" else kk2, f, tag, side))
            if tag and yank - 8 <= f <= yank + 18:
                P.update(armkeys([(yank - 8, SP["rest"][tag]), (yank - 3, spread[tag]), (yank + 10, spread[tag]), (yank + 18, SP["rest"][tag])], f, side, tag))
            P.update(fingers(side, **HANDS["fist" if tag == "" and yank - 9 <= f <= yank + 4 else "relax"], tag=tag))  # fists in his coat
    P["spine"] = (keyed([(run[1], 10), (yank - 6, 34), (yank - 1, 30), (yank + 3, -16), (yank + 8, -6), (yank + 16, 4), (c["mind"], 0)], f, back), 0, 0)  # down to him
    pull = 0.45 * keyed([(yank - 4, 0), (yank + 2, 1)], f, back)  # and he stays back from the Lizard
    P["root"] = (P["root"][0] - FACE_B[0] * pull, P["root"][1] - FACE_B[1] * pull, 0, P["root"][3])
    P["hip_z"] = keyed([(run[1], -0.05), (yank - 6, -0.22), (yank, -0.18), (yank + 10, 0.0)], f, back)
    P["head"] = (0, 0, keyed([(c["mind"], 0), (c["mind"] + 6, 14), (c["back"] + 10, 10)], f, back))
    return P


def sp_g_arms(f):
    d = {}
    kk = [(RG[0], "look"), (c["take"] - 2, "look"), (c["take"] + 6, "rest"), (c["six2"] - 4, "rest"), (c["six2"] + 4, "grapple")]  # his guard comes up first; the claw comes over it
    for tag in TAGS:  # the extra pairs too: they grow back on "six arms?" and must reach for Morbius like the hook
        for side in "LR":
            d.update(sp_arm_pose(kk if tag == "3" else kk[:-1], f, tag, side))  # his first two pairs stay down while the claw comes over
            w = 0.5 + 0.5 * math.sin((f - RG[0]) * 0.7 + (0.8 if side == "L" else 0))
            if f < c["take"]:
                d.update(fingers(side, c=0.1 + 0.6 * w, s=0.8 * (1 - w), t=0.7, tag=tag))  # wiggling ten fingers, counting them
            else:
                d.update(fingers(side, **HANDS["grip" if f >= c["arms2"] - 2 and tag in ("", "2") else "open" if f >= c["arms2"] - 2 else "relax"], tag=tag))
    return d


def sp_g(f):
    return sp_g_free(f) if f < c["arms2"] - 2 else sp_g_lock(f)


def blend_all(A, B, w):
    """blend(), with the root and feet carried across too (a settling step, the feet skimming)."""
    P = blend(A, B, w)
    P["root"] = tuple(lerp(a, b, w) for a, b in zip(A["root"], B["root"]))
    pad = lambda v: tuple(v) + (0.0,) * (5 - len(v))  # (x, y, z, yaw, pitch)
    P["feet"] = {s_: tuple(lerp(a, b, w) + (0.04 * math.sin(math.pi * w) if i == 2 else 0) for i, (a, b) in enumerate(zip(pad(A["feet"][s_]), pad(B["feet"][s_])))) for s_ in "LR"}
    return P


def sp_g_lock(f):
    lock = c["arms2"]
    w = ease(clamp((f - lock + 2) / 6))
    A, B = sp_g_free(f), sp_a(f - c["end"])
    P = blend_all(A, B, w)
    w2 = ease(clamp((f - lock - 2) / 6))  # his main pair comes up after the claw is over it
    for k in [f"{b}{t}.{s_}" for b in ("upperarm", "forearm", "hand") for t in ("", "2") for s_ in "LR"]:
        P[k] = tuple(lerp(a, b, w2) for a, b in zip(A[k], B[k]))
    return P


def sp_g_free(f):
    lock = c["arms2"]
    P = stand(sp, SPA, 0) if f < c["six2"] - 7 else turn(sp, SPA, 0, 90, c["six2"] - 7, lock - 2, f)
    P.update(sp_g_arms(f))
    breathe = math.sin(f / 30 * 2 * math.pi * 0.3)
    P["spine"] = (keyed([(RG[0], 4), (c["take"], 0), (c["take"] + 8, -6), (c["vampire2"], -2)], f, back) + 1.2 * breathe, 0, 0)
    look = keyed([(RG[0], 22), (c["take"] - 2, 22), (c["take"] + 6, -4), (c["blood2"] - 2, 0)], f, back)
    over = keyed([(c["blood2"] - 3, 0), (c["blood2"], 44), (c["six2"] - 6, 40), (c["six2"] + 4, 0)], f, back)
    P["neck"] = (look * 0.4, over * 0.4, 0)
    P["head"] = (look * 0.6, over * 0.6, keyed([(c["take"], 0), (c["take"] + 6, 8), (c["blood2"] - 4, 0)], f, back))
    return P


def sp_pose(f):
    return sp_a(f) if f <= RA[1] else sp_d(f) if f <= RD[1] else sp_g(f)


def sp_face(f):
    if f <= RA[1]:
        mood = step([(0, "angry"), (HK["lunge"] + 4, "wide"), (HK["lunge"] + 12, "angry")], f)
        wide = pulse(f, HK["lunge"] + 5)
    elif f <= RD[1]:
        mood = step([(0, "angry"), (c["mind"], "wide"), (c["mind"] + 10, "neutral")], f)
        wide = 0.0
    else:
        mood = step([(0, "wide"), (c["take"] + 4, "happy"), (c["blood2"] - 2, "wide"), (c["arms2"], "angry")], f)
        wide = pulse(f, c["blood2"])
    sp.act(f, mood=mood, blink=blinks(f, 3), wide=wide)


# ------------------------------------------------------------------ Morbius
def mb_a(f):
    h = HK
    f = max(f, 0)
    if f >= h["kick"]:  # thrown: up off the sand, arched back, arms flung out; down in the wash
        t = clamp((f - h["kick"]) / 14)
        if t < 1:
            P = hop(mb, MB_FLY[0], MB_FLY[1], h["kick"], h["kick"] + 14, f, -90, h=0.42, step_=0.2)
            P["spine"] = (lerp(-34, -10, t), 0, 0)
            P["head"] = (lerp(26, 0, t), 0, 0)
            for side in "LR":
                P.update(arm(side, 100, 40, 0, 30, 0))
                P.update(fingers(side, **HANDS["open"]))
            return P
        return mb_crouch(MB_FLY[1], -90, 0.55, 0.6)
    P = track(mb, MB_X, f, -90, "L", step=0.1, wide=1.1)
    hit = pulse(f, h["p1"], 1, 3, 8)  # the cross: his head snaps round to his right, he reels
    slash = keyed([(h["sw"] - 8, 0), (h["sw"] - 4, -1), (h["sw"], 1), (h["sw"] + 5, 0.6), (h["sw"] + 12, 0)], f, back)
    fold = keyed([(h["up"] - 1, 0), (h["up"] + 1, 1), (h["up"] + 7, 0.7), (h["fl"][0], 0.3)], f, back)
    jolt = sum(pulse(f, t, 1, 1, 4) for t in h["fl"])
    lunge = keyed([(h["lunge"] - 2, 0), (h["lunge"] + 6, 1), (h["kick"] - 2, 1), (h["kick"], 0)], f, back)
    snap = sum(pulse(f, t, 1, 1, 3) for t in (h["lunge"] + 5, h["lunge"] + 10))  # the jaws snap shut on air, twice
    jaw_up = 0.0
    P["spine"] = (12 * keyed([(0, 1), (h["p1"], 1), (h["p1"] + 4, 0)], f) - 12 * hit + 6 * abs(slash) + 24 * fold + 6 * jolt + 20 * lunge + 4 * snap,
                  -14 * hit + 18 * slash + 10 * sum((1 if i % 2 else -1) * pulse(f, t, 1, 1, 4) for i, t in enumerate(h["fl"])), 4 * hit)
    P["chest"] = (6 * fold, 10 * slash, 0)
    P["hip_z"] = -0.04 - 0.05 * fold
    P["neck"] = (-8 * jaw_up + 4 * fold, -12 * hit, 0)
    P["head"] = (-6 + 14 * fold - 22 * jaw_up, -30 * hit, 10 * hit)
    # the left claw: slashing at the mask (caught at the wrist), flung loose by the cross, then up in guard
    P.update(armkeys([(0, (100, 8, 0, 60, -15)), (h["p1"] - 5, (100, 8, 0, 60, -15)), (h["p1"] - 1, (-15, 35, 0, 35, 0)), (h["p1"] + 5, (-20, 55, 0, 40, 0)),
                      (h["sw"] - 6, (0, 62, 0, 50, 0)), (h["sw"] + 6, (0, 62, 0, 50, 0)), (h["up"], (30, 60, 0, 50, 0)), (h["up"] + 3, (20, 66, 0, 30, 0)),
                      (h["fl"][3] + 4, (25, 64, 0, 40, 0)), (h["lunge"] - 2, MB_GUARD), (h["lunge"] + 3, (30, 82, 0, 30, 0)), (h["kick"] - 2, (30, 82, 0, 30, 0))], f, "L"))
    # the right claw: cocked behind him, slashed across at head height, round and through; the stomach; the lunge
    P.update(armkeys([(0, (-20, 40, 0, 70, 0)), (h["sw"] - 8, (10, 50, 0, 80, 0)), (h["sw"] - 4, (100, 0, -80, 40, 0)), (h["sw"], (115, 0, -5, 15, 0)),
                      (h["sw"] + 4, (115, 0, 40, 15, 0)), (h["up"] - 3, (115, 0, 40, 25, 0)), (h["up"] + 2, (105, 0, -80, 40, 0)), (h["up"] + 7, (20, 66, 0, 30, 0)), (h["fl"][3] + 4, (25, 64, 0, 40, 0)), (h["lunge"] - 2, MB_GUARD), (h["lunge"] + 3, (30, 82, 0, 30, 0)),
                      (h["kick"] - 2, (30, 82, 0, 30, 0))], f, "R"))
    for side in "LR":
        P.update(fingers(side, **HANDS["claw"]))
    return P


def mb_crouch(at, yaw, k=1.0, head_up=0.0):
    """Down on all fours in the wash (k 1) .. standing (k 0)."""
    P = stand(mb, at, yaw, step=0.1)
    P["hip_z"] = -0.62 * k
    P["spine"] = (lerp(4, 70, k), 0, 0)
    P["chest"] = (lerp(0, 12, k), 0, 0)
    P["neck"] = (lerp(0, -10, k) - 14 * head_up, 0, 0)
    P["head"] = (lerp(0, -12, k) - 26 * head_up, 0, 0)
    for side in "LR":
        P.update(arm(side, lerp(4, 62, k), lerp(10, 14, k), 0, lerp(14, 6, k), lerp(0, -40, k)))
        P.update(fingers(side, **HANDS["claw" if k > 0.5 else "relax"]))
    return P


def hop(ch, a, b, f0, f1, f, yaw, h=0.32, step_=0.15):
    """A leap from a to b between f0 and f1: the body arcs up, the feet tuck under it, both land at b."""
    u = clamp((f - f0) / (f1 - f0))
    t = ease(u)
    at = (lerp(a[0], b[0], t), lerp(a[1], b[1], t))
    P = stand(ch, at, yaw, step=step_)
    arc = math.sin(math.pi * u)
    P["root"] = (at[0], at[1], h * arc, yaw)
    P["feet"] = {k: (x, y, z + h * arc * 0.85, yw) for k, (x, y, z, yw) in P["feet"].items()}
    P["hip_z"] = -0.1 * arc
    return P


def mb_d(f):
    rise = (c["washed"], c["washed"] + 22)
    leap = (c["attacked"] - 4, c["attacked"] + 2)  # lands on Connors on "attacked"
    yaw0 = yaw_to(MBD, CND)
    yawc = yaw0  # he faces Connors (and then the Lizard, in the same place) along DIR
    swipe = c["lizard2"] + 11  # the claw lands
    spring = (c["bite"] + 6, c["bite"] + 15)  # back onto the Lizard
    bit, yank = c["bit"], c["bit"] + 24
    if f < rise[0]:
        hu = keyed([(c["vampire"] - 4, 0.0), (c["vampire"] + 3, 1.0)], f, back)
        P = mb_crouch(MBD, yaw0, 1.0, hu)
        for side, ph in (("L", 0), ("R", 2)):  # the surf drags at him: he claws at the sand
            if f > c["vampire"] - 20:
                P[f"hand.{side}"] = (P[f"hand.{side}"][0] - 18 * max(0, math.sin((f - c["vampire"]) * 0.35 + ph)), 0, 0)
        return P
    if f < leap[0] - 6:
        k = 1 - ease(clamp((f - rise[0]) / (rise[1] - rise[0])))
        P = mb_crouch(MBD, yaw0, k, 1.0 - 0.6 * (1 - k))
        if k < 0.3:  # standing: arms rising, claws out, toward Connors
            up = ease(clamp((f - rise[1] + 8) / 10))
            for side in "LR":
                P.update(arm(side, lerp(4, 40, up), lerp(10, 30, up), 0, lerp(14, 60, up), -20 * up))
                P.update(fingers(side, **HANDS["claw"]))
        return P
    if f < leap[0]:  # the crouch before the leap
        t = ease(clamp((f - leap[0] + 6) / 6))
        P = stand(mb, MBD, yaw0, step=0.15)
        P["hip_z"] = -0.2 * t
        P["spine"] = (10 + 26 * t, 0, 0)
        for side in "LR":
            P.update(arm(side, lerp(40, -20, t), 30, 0, 60, -20))
            P.update(fingers(side, **HANDS["claw"]))
        return P
    if f <= leap[1]:
        P = hop(mb, MBD, MBI, leap[0], leap[1], f, yawc, h=0.38)
        P["spine"] = (34, 0, 0)
        P.update(arm("L", 95, 18, 0, 30, -10))
        P.update(arm("R", -10, 100, 0, 70, -20))  # the other claw cocked
        for side in "LR":
            P.update(fingers(side, **HANDS["claw"]))
        return P
    shove = c["went"] - 17  # he slams Connors down and lets go
    if f < swipe:
        # on Connors (his hands on Connors' shoulders, contacts below), driving him back and down, the fangs at his
        # face; he shoves him down and stands over him; the Lizard comes up under him
        t = ease(clamp((f - leap[1]) / 12))
        at = (lerp(MBI[0], MBL[0], t), lerp(MBI[1], MBL[1], t))
        t2 = ease(clamp((f - shove) / 6))
        at = (lerp(at[0], MBL2[0], t2), lerp(at[1], MBL2[1], t2))
        t3 = ease(clamp((f - c["lizard2"] - 2) / 6))  # at the rising Lizard
        at = (lerp(at[0], MBL3[0], t3), lerp(at[1], MBL3[1], t3))
        P = stand(mb, at, yawc, step=0.25)
        bear = keyed([(leap[1], 0.4), (leap[1] + 8, 1.0), (shove, 1.0), (shove + 3, 1.25), (shove + 10, 0.2)], f, back)
        P["spine"] = (8 + 14 * bear, 0, 3 * math.sin(f * 0.4))
        P["neck"] = (6 * bear, 0, 0)
        P["head"] = (-18 * bear + 6, 0, 0)
        P["hip_z"] = -0.08 * bear
        recoil = keyed([(c["lizard2"] - 2, 0), (c["lizard2"] + 4, 1)], f, back)  # the Lizard rears up in his face
        P["spine"] = (P["spine"][0] - 16 * recoil, 0, P["spine"][2])
        for side in "LR":
            if f < shove + 3 and side == "L":
                P.update(arm(side, 72, 12, 0, 40, -10))  # a fist in Connors' coat (contact)
                P.update(fingers(side, **HANDS["fist"]))
            elif f < shove + 3:
                P.update(arm(side, -10, 100, 0, 70, -20))  # the other claw cocked high and wide
                P.update(fingers(side, **HANDS["claw"]))
            else:
                up = ease(clamp((f - shove - 3) / 8))
                P.update(arm(side, lerp(72 if side == "L" else -10, 0, up), lerp(12 if side == "L" else 100, 55, up), 0, lerp(40 if side == "L" else 70, 100, up), -20))
                P.update(fingers(side, **HANDS["claw"]))  # claws up by his head, not reaching into him
        return P
    if f < spring[0]:
        # the claw lands on his chest: thrown back along the sand, down on one knee, up again
        t = clamp((f - swipe - 1) / 12)
        at = (lerp(MBL3[0], MBK[0], back(t, 0.5)), lerp(MBL3[1], MBK[1], back(t, 0.5)))
        down = keyed([(swipe + 6, 0), (swipe + 12, 1), (spring[0] - 6, 1), (spring[0], 0.7)], f, back)
        P = mb_crouch(at, yawc, 0.6 * down, 0.8)
        P["spine"] = (P["spine"][0] - 34 * keyed([(swipe - 1, 0), (swipe + 2, 1), (swipe + 9, 0)], f, back), 0, 0)
        if f < swipe + 10:
            fl = keyed([(swipe, 0), (swipe + 3, 1), (swipe + 10, 0)], f, back)
            for side in "LR":
                P.update(arm(side, lerp(0, 30 if side == "L" else -40, fl), lerp(55, 110 if side == "L" else 70, fl), 0, 40, 0))  # flung up and out (the right one back, clear of the Lizard)
                P.update(fingers(side, **HANDS["open"]))
        return P
    imp = c["bite"] + 12  # his spring lands on the Lizard, who goes down sitting under him
    rear = lerp(1.0, BITE_HOLD, keyed([(bit - 8, 0), (bit, 1)], f, ease)) + 1.8 * keyed([(yank - 2, 0), (yank + 1, 1)], f, ease)  # drawn back; the fangs in; pulled out of his throat
    if f < yank:
        # the spring: up off the sand and onto him from above, already in the shape he bites in (knees up, a hand
        # for the crown of the Lizard's head, one for his belly: contacts); his weight takes the Lizard down sitting
        # and they drop together, so the arms keep their shape (nothing swings through anyone)
        P = bite_pose(rear)
        lift = SIT["drop"] * (1 - keyed(LZ_DOWN, f, ease)) if f >= imp else SIT["drop"]
        P["root"] = P["root"][:2] + (P["root"][2] + lift,) + P["root"][3:]
        P["feet"] = {s_: v[:2] + (v[2] + lift,) + v[3:] for s_, v in P["feet"].items()}
        if f >= yank - 3:  # his hands come off the Lizard as Spider-Man takes hold: flung out
            P.update(fling(ease(clamp((f - yank + 3) / 3))))
        if f >= imp:
            return P
        t = ease(clamp((f - spring[0]) / (imp - spring[0])))
        at = (lerp(MBK[0], MBB[0], t), lerp(MBK[1], MBB[1], t))
        z = SIT["drop"] * math.sin(math.pi / 2 * t) + 0.15 * math.sin(math.pi * t)
        F = stand(mb, at, lerp_yaw(yaw_to(MBK, CNF), BITE_MB["root"][3], t), step=0.15)
        F["root"] = (at[0], at[1], z, F["root"][3])
        F["feet"] = {s_: (x, y, fz + z, fy) for s_, (x, y, fz, fy) in F["feet"].items()}
        F["spine"] = (30, 0, 0)
        for side in "LR":  # reaching for him through the leap (contacts take the hands to his crown and belly)
            F.update(arm(side, 62, 14, 0, 36, 60))
            F.update({k: (0, 0, 0) for k in fingers(side)})
        P = blend_all(mb_full(F), P, ease(clamp((f - imp + 5) / 5))) | {"_raw": True}
        return P
    # yanked off him by Spider-Man and thrown down the sand
    t = clamp((f - yank) / 14)
    at = (lerp(MBB[0], MBT[0], back(t, 0.6)), lerp(MBB[1], MBT[1], back(t, 0.6)))
    P = mb_crouch(at, lerp_yaw(BITE_MB["root"][3], yawc, ease(clamp(t * 2.5))), keyed([(yank, 1.0), (yank + 5, 0.3), (yank + 14, 0.9)], f, ease), keyed([(yank + 6, 0.3), (yank + 12, 1.0)], f, ease))  # landing, looking up at them
    if t < 0.6:
        P["spine"] = (P["spine"][0] - 30 * (1 - t / 0.6), 0, 0)  # thrown backwards, arms flung out
        P.update(fling(1))
    w = ease(clamp((f - yank) / 4))
    B = bite_pose(rear)
    B.update(fling(1))
    return blend_all(B, mb_full(P), w) | ({"_raw": True} if w < 1 else {})


def fling(w):
    """Morbius' arms from the bite's hold (0) to trailing forward as he is pulled backwards (1)."""
    P = {}
    for side in "LR":
        a, b = arm(side, 62, 14, 0, 36, 60), arm(side, 70, 20, 0, 20, 0)
        P.update({k: tuple(lerp(x, y, w) for x, y in zip(a[k], b[k])) for k in a})
    return P


def mb_full(P):
    """Every bone the bite pose sets, set (to rest) in the other poses too, so none keeps the bite's angle."""
    for k in ("hips", "chest", "shoulder.L", "shoulder.R"):
        P.setdefault(k, (0, 0, 0))
    return P


def bite_pose(rear):
    """The searched bite pose (rear 0); rear 1: the same drawn back off the throat (the whole body: turning the head
    back puts his hair through his collar), the mouth open."""
    P = {k: (dict(v) if isinstance(v, dict) else v) for k, v in BITE_MB.items()}
    bx, by = BITE_N[0] * 0.08 * rear, BITE_N[1] * 0.08 * rear
    P["root"] = (P["root"][0] + bx, P["root"][1] + by) + tuple(P["root"][2:])
    P["feet"] = {s_: (v[0] + bx, v[1] + by) + tuple(v[2:]) for s_, v in P["feet"].items()}
    for side in "LR":  # the hands are put on his head and the Lizard's forearm by the contacts
        P.update(arm(side, 62, 14, 0, 36, 60))
        P.update({k: (0, 0, 0) for k in fingers(side)})
    P["hand.R"] = (-30, 0, 30)
    P["_raw"] = True  # exactly as searched: no neck limit
    return P


def mb_g(f):
    if f < c["vampire2"] + 8:
        hu = keyed([(c["vampire2"] - 4, 0.0), (c["vampire2"] + 3, 1.0)], f, back)
        return mb_crouch(MBG, yaw_to(MBG, SPA), 1.0, hu)
    if f < c["six2"] - 1:
        k = 1 - ease(clamp((f - c["vampire2"] - 8) / 18))
        P = mb_crouch(MBG, yaw_to(MBG, SPA), k, 1.0)
        up = ease(clamp((f - c["vampire2"] - 16) / 10))
        for side in "LR":
            P.update(arm(side, lerp(4, 70, up), lerp(10, 12, up), 0, lerp(14, 30, up), -10 * up))
            P.update(fingers(side, **HANDS["claw"]))
        return P
    lock = c["arms2"]
    if f < lock:
        return mb_g_walk(f)
    return blend_all(mb_g_walk(lock), mb_a(f - c["end"]), ease(clamp((f - lock) / 6)))


def mb_g_walk(f):
    lock = c["arms2"]
    w = walk(mb, [(c["six2"] - 1, MBG), (lock, MBA)], f, stride=0.8, lift=0.06)
    P = {**w, **walk_body(w, arms=False, lean=24)}
    P["root"] = (P["root"][0], P["root"][1], 0, lerp(P["root"][3], -90, clamp((f - c["six2"]) / (lock - c["six2"]))))
    reach = ease(clamp((f - c["six2"] - 2) / 6))  # the left claw goes up high, to come down on the mask over his guard (contacts)
    for side in "LR":
        P.update(arm(side, *(tuple(lerp(g, r, reach) for g, r in zip(MB_GUARD, (140, 50, 0, 20, 0))) if side == "L" else MB_GUARD)))
        P.update(fingers(side, **HANDS["claw"]))
    return P


def mb_neck_limit(P, lim=14.0, down=30.0):
    """Morbius' head and neck together turn at most lim degrees each way off his chest (past that his hair meets his
    high collar: the model test); any more is carried by the chest."""
    if P.pop("_raw", False):
        return P
    n, hd = P.get("neck", (0, 0, 0)), P.get("head", (0, 0, 0))
    ch_ = list(P.get("chest", (0, 0, 0)))
    nn, hh = list(n), list(hd)
    for i in range(3):
        tot = n[i] + hd[i]
        cl = max(-lim, min(down if i == 0 else lim, tot))  # he can look down further than up
        if abs(tot) > 1e-6:
            nn[i], hh[i] = n[i] * cl / tot, hd[i] * cl / tot
        ch_[i] += (tot - cl) * (0.7 if i else 0.5)
    P["neck"], P["head"], P["chest"] = tuple(nn), tuple(hh), tuple(ch_)
    return P


def mb_pose(f):
    return mb_neck_limit(mb_full(mb_a(f) if f <= RA[1] else mb_d(f) if f <= RD[1] else mb_g(f)))


def mb_face(f):
    if f <= RA[1]:
        h = HK
        mouth = step([(0, "shout"), (h["p1"], "open"), (h["p1"] + 10, "grit"), (h["sw"] - 5, "shout"), (h["up"], "open"), (h["fl"][0], "grit"),
                      (h["lunge"] - 2, "shout"), (h["lunge"] + 5, "grit"), (h["lunge"] + 7, "shout"), (h["lunge"] + 10, "grit"), (h["lunge"] + 12, "shout"),
                      (h["kick"], "open"), (h["kick"] + 16, "grit")], f)
        mb.act(f, mood="wide" if h["kick"] <= f < h["kick"] + 12 or h["up"] <= f < h["up"] + 6 else "angry", mouth=mouth, blink=blinks(f, 7))
    elif f <= RD[1]:
        mouth = step([(0, "grit"), (c["vampire"], "grin"), (c["attacked"] - 4, "shout"), (c["lizard2"], "open"), (c["lizard2"] + 12, "shout"), (c["bite"] + 6, "shout"), (c["bit"], "grit"), (c["bit"] + 24, "open"), (c["bit"] + 40, "grit")], f)
        mood = step([(0, "angry"), (c["lizard2"], "wide"), (c["bite"] - 6, "angry")], f)
        mb.act(f, mood=mood, mouth=mouth, blink=0.0 if f < c["vampire"] else blinks(f, 7))
    else:
        mouth = step([(0, "grit"), (c["vampire2"], "grin"), (c["six2"] - 2, "shout")], f)
        mb.act(f, mood="angry", mouth=mouth, blink=blinks(f, 7))


# ------------------------------------------------------------------ Connors (shot d, until he melts into the Lizard)
def cn_pose(f):
    walk_in = (c["vampire"] - 14, c["attacked"] - 10)
    hit = c["attacked"] + 2
    shove = c["went"] - 17
    if f < walk_in[0]:
        P = stand(cn, CN0, yaw_to(CN0, CND))
        P.update(arm("L", 4, 16, 0, 12, 0))
        return P
    if f <= walk_in[1]:
        w = walk(cn, [(walk_in[0], CN0), (walk_in[1], CND)], f, stride=0.62)
        P = {**w, **walk_body(w, amp=20, lean=6)}
        ua = P["upperarm.L"]
        P["upperarm.L"] = (ua[0], ua[1], ua[2] - 14)  # the hand swings clear of the coat
        P.update(fingers("L", **HANDS["relax"]))
        return P
    yaw = yaw_to(CND, MBD)
    if f < hit:
        P = stand(cn, CND, yaw)
        P.update(arm("L", 30, 20, 0, 60, 0))  # a hand half up: what is that
        P.update(fingers("L", **HANDS["open"]))
        P["spine"] = (-6, 0, 0)
        return P
    # knocked back by the leap, bent back under him, pushing at his chest (contact), then shoved down to a crouch
    t = ease(clamp((f - hit) / 10))
    at = (lerp(CND[0], CNF[0], back(t, 0.3)), lerp(CND[1], CNF[1], back(t, 0.3)))
    P = stand(cn, at, yaw, wide=1.25, step=0.2)
    down = keyed([(shove + 4, 0), (shove + 9, 1)], f, back)
    curl = ease(clamp((f - c["went"] + 8) / 10))
    bentback = keyed([(hit, 0), (hit + 4, 1), (shove, 0.8), (shove + 4, 0)], f, back)
    shake = 3 * math.sin(f * 2.3) * max(curl, 0.3 * down)
    P["hip_z"] = -0.06 * bentback - 0.2 * max(down, curl)
    P["spine"] = (-22 * bentback + lerp(30 * down, 50, curl) + shake, 0, shake)
    P["neck"] = (-6 * bentback + lerp(0, 12, curl), 0, 0)
    P["head"] = (-14 * bentback + lerp(10 * down, 22, curl), shake * 2 - 14 * bentback, 0)  # face turned from the fangs (to us)
    if f < shove + 3:
        P.update(arm("L", 70, 14, 0, 50, -40))  # the palm on Morbius' chest (contact below)
        P.update(fingers("L", **HANDS["open"]))
    else:
        P.update(arm("L", lerp(110, 150, curl), lerp(10, 30, curl), 0, lerp(100, 128, curl), 0))  # clutching his head
        P.update(fingers("L", **HANDS["open"]))
    return P


def cn_face(f):
    mood = step([(0, "neutral"), (c["washed"], "wide"), (c["went"] - 12, "angry")], f)
    mouth = step([(0, None), (c["attacked"], "o"), (c["went"] - 12, "grit")], f)
    cn.act(f, mood=mood, mouth=mouth, blink=blinks(f, 11), wide=pulse(f, c["attacked"] + 4))


# ------------------------------------------------------------------ the Lizard (from the moment Connors melts)
def lz_arms(f):
    d = {}
    clutch = (60, 30, 20, 110, 0)  # the hand on his head (contact)
    keysL = [(c["bit"] + 24, (-10, 75, 0, 50, 0)), (c["bit"] + 36, (60, 20, 0, 40, 0)), (c["somehow"] - 2, (40, 20, 0, 40, 0)), (c["somehow"] + 4, clutch), (c["back"] - 4, clutch), (c["back"] + 4, (20, 16, 0, 30, 0))]
    keysR = [(c["bit"] + 24, (-10, 75, 0, 50, 0)), (c["bit"] + 34, (25, 30, 0, 40, 0)), (c["back"] - 8, (20, 24, 0, 30, 0)), (c["back"], (60, 0, -35, 85, -24))]
    d.update(armkeys(keysL, f, "L"))
    d.update(armkeys(keysR, f, "R"))
    d.update(fingers("L", **HANDS["open" if c["somehow"] <= f < c["back"] else "relax"]))  # flat on his head
    d.update(fingers("R", **(dict(c=0.25, s=1.0, p=0, t=0.8) if f >= c["back"] - 4 else HANDS["relax"])))  # the claw opened, looked at
    return d


def lz_mouth(f):
    mood = step([(0, "angry"), (c["mind"], "wide"), (c["mind"] + 10, "neutral")], f)
    mouth = step([(0, "shout"), (c["lizard2"] + 16, "grit"), (c["bite"] + 14, "shout"), (c["bite"] + 20, "grit"), (c["bit"] - 2, "grit"), (c["mind"], None)], f)  # the jaw shut: his throat clear
    return mood, 0.0, mouth


def lz_stand(f):
    rise = (c["lizard2"], c["lizard2"] + 6)
    swipe = c["lizard2"] + 11
    spring1 = c["bite"] + 15  # Morbius lands on him
    yank = c["bit"] + 24
    yaw = yaw_to(CNF, MBD)
    if f < spring1:
        t = ease(clamp((f - rise[0]) / (rise[1] - rise[0])))
        P = stand(lz, ahead(CNF, yaw, 0.12 * keyed([(swipe - 5, 0), (swipe, 1), (swipe + 8, 0)], f)), yaw, wide=1.2, step=0.15)  # into the backhand
        P["hip_z"] = lerp(-0.22, 0.0, t)
        P["spine"] = (lerp(50, 4, back(t, 1.0)), 0, 0)
        P["neck"] = (lerp(12, -8, t), 0, 0)
        P["head"] = (lerp(22, -16, t), 0, 0)
        # the swipe: the right claw cocked back high, then across Morbius' chest, through and round
        P.update(armkeys([(rise[0], (60, 30, 0, 60, 0)), (rise[1], (50, 30, 35, 70, 0)), (swipe - 4, (70, 20, 40, 70, 0)), (swipe, (85, 0, 0, 25, 0)),
                          (swipe + 3, (105, 0, -30, 30, 0)), (swipe + 16, (34, 26, 0, 70, 0))], f, "R"))  # cocked across his chest, the backhand out to his right
        P.update(arm("L", lerp(60, 0, t), lerp(14, 35, t), 0, lerp(80, 30, t), 0))  # the other claw down at his side
        sw = keyed([(swipe - 4, 0), (swipe, 1), (swipe + 8, 0.3)], f, back)
        P["spine"] = (P["spine"][0] + 18 * sw, 0, -20 * sw + 14 * keyed([(swipe - 6, 0), (swipe - 3, 1), (swipe, 0)], f))
        for side in "LR":
            P.update(fingers(side, **HANDS["claw"]))
    else:
        if f < c["somehow"] - 4:
            P = stand(lz, LZE, yaw, step=0.2)
        else:
            t = ease(clamp((f - c["somehow"] + 4) / 10))
            at = ahead(LZE, yaw, -0.35 * t)
            P = stand(lz, at, yaw - 12 * t, step=0.2)
        hit = keyed([(spring1, 0), (spring1 + 2, 1), (spring1 + 8, 0.2)], f, back)  # staggered by the landing
        bitten = keyed([(c["bit"] - 2, 0), (c["bit"] + 3, 1), (yank, 1), (yank + 10, 0.3), (c["mind"], 0)], f, back)
        sway = 4 * math.sin(f * 0.4) * ease(clamp((f - c["somehow"] + 4) / 8)) * (1 - ease(clamp((f - c["mind"]) / 10)))
        P["spine"] = (10 - 16 * hit + 6 * bitten + sway, 0, sway)  # bowed and swaying after the bite
        P["hip_z"] = -0.08 * bitten
        P["head"] = (keyed([(c["mind"], 0), (c["back"], 18)], f, ease),
                     keyed([(c["somehow"], 0), (c["somehow"] + 5, 6), (c["somehow"] + 10, -12), (c["somehow"] + 16, 0), (c["back"], -20)], f, back),
                     keyed([(c["mind"], 0), (c["mind"] + 6, 12), (c["back"], 4)], f, back))
        if f < yank:
            flail = math.sin(f * 0.9)
            for side, ph in (("L", 0.0), ("R", 1.3)):  # out to the sides, clawing the air
                P.update(arm(side, -10 + 8 * bitten * math.sin(f * 0.7 + ph), 75, 0, 50 + 15 * flail, 0))
            for side in "LR":
                P.update(fingers(side, **HANDS["claw"]))
        else:
            P.update(lz_arms(f))
    P["jaw"] = (lz.jaw_open(*lz_mouth(f)), 0, 0)
    sw = math.sin(f * 0.12)
    away = keyed([(c["bit"] - 8, 0), (c["bit"], 1), (c["bit"] + 24, 1), (c["bit"] + 34, 0)], f, ease) if c["bit"] - 8 <= f <= c["bit"] + 34 else 0.0
    for i in range(6):
        P[f"tail{i}"] = (4 * math.sin(f * 0.1 + i * 0.5), 0, 6 * sw * (i + 1) / 6 + 30 * away)  # swung clear of the vampire on his back
    return P


LZ_DOWN = [(c["bite"] + 12, 0.0), (c["bite"] + 19, 1.0), (c["bit"] + 30, 1.0), (c["bit"] + 42, 0.0)]  # knocked down sitting; up again
LZ_UP = [(c["bite"] + 9, 0.0), (c["bite"] + 12, 1.0), (c["bit"] + 30, 1.0), (c["bit"] + 42, 0.0)]  # the blow: head back, arm down, at once
UPPER = ("spine", "chest", "neck", "head", "jaw", "shoulder.L", "shoulder.R")


def lz_pose(f):
    """lz_stand, knocked down sitting for the bite (the pose the bite was searched on)."""
    P = lz_stand(f)
    P.setdefault("chest", (0, 0, 0))
    P.setdefault("shoulder.R", (0, 0, 0))
    k = keyed(LZ_DOWN, f, ease)
    if k <= 0 and keyed(LZ_UP, f) <= 0:
        return P
    L = lz_stand(c["bite"] + 8)  # where and how he stood when the spring hit him
    L["hip_z"] = -SIT["drop"]
    L["feet"] = {s_: (x + DIR[0] * SIT["fwd"], y + DIR[1] * SIT["fwd"], z, yw) for s_, (x, y, z, yw) in L["feet"].items()}
    L["spine"], L["chest"], L["neck"] = (6.38, 0, 0.62), (0.74, 0, 0), (-8.1, 0, 0)
    L["head"] = (-15, 60.14, -22.73)  # thrown back and turned away to his left: the right side of his throat bared
    L["shoulder.R"] = (-20, 0, -15)  # the right shoulder dropped, clear of Morbius' chest
    L["upperarm.R"], L["forearm.R"], L["hand.R"] = (-50, 0, -20), (-20, 0, 0), (0, 0, 0)  # forward, the claw clear of his coat
    L["tail0"], L["tail1"] = (-60, 0, 0), (-10, 0, 0)  # round to his left, away from Morbius
    fl = ease(clamp((f - c["bit"]) / 4)) * (1 - ease(clamp((f - c["bit"] - 30) / 8)))  # bitten: the free claw grabs at the air
    L.update(arm("L", 35 * fl * (0.5 + 0.5 * math.sin(f * 0.55)), 35 + 20 * fl, 0, 30 + 25 * fl * (0.5 + 0.5 * math.sin(f * 0.55 + 1.2)), 0))
    B = blend_all(P, L, k)
    ku = keyed(LZ_UP, f, ease)  # the upper body takes the blow at once; the hips go down after it
    kr = keyed([(c["bite"] + 4, 0.0), (c["bite"] + 8, 1.0)] + LZ_UP[2:], f, ease)  # his right arm in to guard his chest as Morbius leaps, out of his reach
    for key in L:
        if key in UPPER or key.startswith(("upperarm", "forearm", "hand", "f", "t")) and not key.startswith(("feet", "tail")):
            if isinstance(L[key], tuple) and isinstance(P.get(key), tuple):
                B[key] = tuple(lerp(a, b, kr if key in ("upperarm.R", "forearm.R", "hand.R") else ku) for a, b in zip(P[key], L[key]))
    return B


def lz_face(f):
    mood, talk, mouth = lz_mouth(f)
    lz.act(f, mood=mood, mouth=mouth, blink=blinks(f, 5) if f > c["mind"] else 0.0, gaze=(0.6, 0) if f > c["mind"] else (0, 0))


# ------------------------------------------------------------------ bake, keep everyone on the sloping sand, show per shot
def bake(ch, pose, face, ranges):
    roots = {}

    def rec(f):
        P = pose(f)
        roots[f] = P.get("root", (0, 0, 0, 0))[:2]
        return P
    for a, b in ranges:
        Animator(ch).bake(a, b, rec, face)
    for a, b in ranges:
        ground_z(ch, a, b, lambda f: roots[f], G)


bake(mb, mb_pose, mb_face, RANGES)


def aim_kick():
    """The kicking ankle for each frame of the kick: the toes on his stomach (the foot reaches 0.19 m ahead of the
    ankle), in Spider-Man's own ground space."""
    sc = bpy.context.scene
    belly = surf(mb, lambda f: on_bone(mb, "spine", (0.0, 0.0, 0.2), 0.35), r"^(torso|pelvis)$", 0.0)
    for f in range(HK["kick"], HK["kick"] + 4):
        sc.frame_set(f)
        p = belly(f)
        KICK[f] = (p.x - 0.19 - 0.08, p.y + 0.02, p.z - G(keyed(SP_X, f), 1.5) - 0.01, 90)
    print("KICK", {f: tuple(round(v, 2) for v in k[:3]) for f, k in KICK.items()})


aim_kick()
bake(sp, sp_pose, sp_face, RANGES)
bake(cn, cn_pose, cn_face, [RD])
bake(lz, lz_pose, lz_face, [RD])  # before any contact that reads the Lizard


def neck_long(ch):
    """The Lizard's neck held long while he sits bitten (scaled along itself; the head keeps its own size)."""
    ob, sc = ch.rig.ob, bpy.context.scene
    ob.data.bones["head"].inherit_scale = "NONE"
    pb = ob.pose.bones["neck"]
    for f in range(RD[0], RD[1] + 1):
        pb.scale = (1.0, 1.0 + (SIT["neck"] - 1.0) * keyed(LZ_UP, f, ease), 1.0)
        pb.keyframe_insert("scale", frame=f)


neck_long(lz)


def hook_contacts(frames, w_in=None):
    """Every blow of the hook onto its spot. w_in: (f0, f1): only the first beat (the caught wrist), eased on (the
    last shot meets the first frame)."""
    h = HK
    cheek = surf(mb, lambda f: on_bone(mb, "head", (0.06, 0.04, 0.09)), r"^head$", 0.07)  # his left cheek, below the temple lock
    jaw = surf(mb, lambda f: on_bone(mb, "head", (0.0, -0.05, 0.07)), r"^head$", 0.035)  # under his chin
    chest = lambda x: surf(mb, lambda f: on_bone(mb, "chest", (x, 0.0, 0.2), 0.3), r"^(torso|collar|lining)$", 0.07)
    gut = lambda x: surf(mb, lambda f: on_bone(mb, "spine", (x, 0.0, 0.2), 0.45), r"^(torso|pelvis)$", 0.07)
    wrist = lambda f: on_bone(mb, "forearm.L", u=0.62)
    before_mask = lambda f: on_bone(sp, "head", (0.0, 0.1, 0.36))  # his claw, a hand short of the lenses
    shoulder = lambda x: surf(sp, lambda f: on_bone(sp, "chest", (x, 0.0, 0.0), 1.0) + Vector((0, 0, 0.14)), r"^torso$", 0.035)
    if w_in:
        contacts([(mb, "", "L", [(w_in[0] - 4, 0), (w_in[0], 1)], before_mask, 0.0)], frames, "CONTACT g1")
        contacts([(sp, "2", "R", [(w_in[0], 0), (w_in[1], 1)], wrist, 0.12)], frames, "CONTACT g2")
        return
    catch = [(0, 1), (h["p1"] - 8, 1), (h["p1"] - 6, 0)]
    contacts([(mb, "", "L", [(0, 1), (h["p1"] - 6, 1), (h["p1"] - 3, 0)], before_mask, 0.0)], frames, "CONTACT hook0")
    on = [(h["lunge"] + 2, 0), (h["lunge"] + 6, 1), (h["kick"] - 4, 1), (h["kick"] - 2, 0)]
    fl = h["fl"]
    specs = [(sp, "2", "R", catch + blow(fl[1]), lambda f: wrist(f) if f < h["p1"] else chest(-0.05)(f), 0.12),
             (sp, "", "R", blow(h["p1"]) + blow(fl[3]), lambda f: cheek(f) if f < h["sw"] else chest(0.0)(f), 0.0),
             (sp, "3", "R", blow(h["up"]), gut(-0.04), 0.0),
             (sp, "2", "L", blow(fl[0]), chest(0.06), 0.0),
             (sp, "", "L", blow(fl[2]), chest(0.03), 0.0)]
    contacts(specs, frames, "CONTACT hook")


hook_contacts(range(RA[0], RA[1] + 1))


def d_contacts():
    hit, shove = c["attacked"] + 2, c["went"] - 17
    swipe = c["lizard2"] + 11
    imp, yank = c["bite"] + 12, c["bit"] + 24
    on_cn = [(hit - 2, 0), (hit, 1), (shove + 2, 1), (shove + 5, 0)]
    up = Vector((0, 0, 0.06))
    cn_sh = surf(cn, lambda f: on_bone(cn, "chest", (-0.1, 0.0, 0.2), 0.6), r"^(torso|pinned)$", 0.1)  # a fist in his coat
    cn_arm = surf(cn, lambda f: on_bone(cn, "upperarm.L", (0.0, 0.0, 0.0), 0.35), r"^(ua\.L|torso)$", 0.05)
    off = lambda f: max(ease(clamp((f - yank + 4) / 3)), 1 - ease(clamp((f - imp + 4) / 3)))  # the hands come down onto him from above; on the yank they come up off him and go with Morbius
    mbr = lambda f: Vector(mb_d(max(f, yank - 5))["root"][:3]) - Vector(mb_d(yank - 5)["root"][:3])
    on_sf = lambda guide, pat, up, on=0.035: (lambda near, far: lambda f: near(f).lerp(far(f), off(f)) + Vector((0, 0, up * off(f))) + mbr(f))(surf(lz, guide, pat, on), surf(lz, guide, pat, 0.25))
    lz_hd = on_sf(lambda f: on_bone(lz, "head", BITE_LH), r"^(head|jaw|snout)$", 0.0)  # the crown of his head, pushed back and held
    belly = on_sf(lambda f: on_bone(lz, "forearm.R", BITE_RH), r"^(fa|ua)\.R$", 0.15, 0.05)  # his right forearm, pinned down (so it is not in the way)
    hold_lz = [(c["bite"] + 8, 0), (imp - 2, 1), (yank + 1, 1), (yank + 4, 0)]  # reaching for him through the leap
    cn_head = surf(cn, lambda f: on_bone(cn, "head", (0.11, 0.1, 0.0)), r"^(head|hair)$", 0.06)
    lz_head = (lambda near, far: lambda f: far(f).lerp(near(f), ease(clamp((f - c["somehow"] - 1) / 5))))(
        surf(lz, lambda f: on_bone(lz, "head", (0.14, 0.18, 0.0)), r"^head$", 0.15), surf(lz, lambda f: on_bone(lz, "head", (0.14, 0.18, 0.0)), r"^head$", 0.4))  # the claw comes in from the side onto his head
    mb_ch = lambda x: surf(mb, lambda f: on_bone(mb, "chest", (x, 0.0, 0.2), 0.45), r"^(torso|lining)$", 0.05)
    mb_ch2 = surf(mb, lambda f: on_bone(mb, "chest", (-0.07, 0.0, 0.2), 0.45), r"^(torso|lining)$", 0.13)  # Connors' palm, the fingers clear
    layer1 = [  # Morbius' hands on Connors' shoulder and arm, then on the Lizard's right shoulder and chest; the claw on Morbius' chest
        (mb, "", "L", on_cn + hold_lz, lambda f: cn_sh(f) if f < c["lizard2"] else lz_hd(f), 0.0),  # his head, pushed back and down, held away
        (mb, "", "R", hold_lz, belly, 0.0),
        (lz, "", "R", [(swipe - 2, 0), (swipe, 1), (swipe + 1, 1), (swipe + 3, 0)], lambda f: mb_ch(0.02)(f) + (mb_ch(0.02)(f) - on_bone(mb, "chest", (0.0, 0.0, 0.0), 0.45)).normalized() * 0.05, 0.0),
        (cn, "", "L", [(hit - 2, 0), (hit + 2, 1), (SWAP[0] + 5, 1)],
         lambda f: mb_ch2(f).lerp(cn_head(f), ease(clamp((f - shove) / 8))), 0.0),  # pushing at his chest; then clutching his own head
        (lz, "", "L", [(c["somehow"], 0), (c["somehow"] + 2, 1), (c["back"] - 4, 1), (c["back"] + 2, 0)], lz_head, 0.0),
    ]
    near_sp = lambda p: p + (on_bone(sp, "hips") - p).normalized() * 0.35
    back_sh = lambda sx: surf(mb, lambda f: near_sp(on_bone(mb, "spine", (0.0, 0.0, 0.0), 0.45 + 0.35 * sx)), r"^(torso|pelvis)$", 0.1)  # his fists in Morbius' coat, at his side
    layer2 = [(sp, "", side, [(yank - 10, 0), (yank - 6, 1), (yank - 2, 1), (yank + 1, 0)], back_sh(1 if side == "L" else -1), 0.0) for side in "LR"]
    contacts(layer1, range(RD[0], RD[1] + 1), "CONTACT d1")
    contacts(layer2, range(RD[0], RD[1] + 1), "CONTACT d2")


d_contacts()
hook_contacts(range(c["arms2"] - 6, RG[1] + 1), w_in=(c["arms2"] + 2, c["arms2"] + 8))
grow(sp, ("2", "3"), [(RA[0], 1.0), (RD[1], 1.0), (RG[0], 0.0), (c["six2"], 0.0), (c["six2"] + 14, 1.0)], RA[0], RG[1])  # two arms after the cure (g); "or six arms?" grows them back, so the end meets the hook
F0, F1 = S["f0"], S["f1"]
show(sp, [RA, RD, RG], F0, F1)
show(mb, [RA, RD, RG], F0, F1)
show(cn, [(RD[0], SWAP[0] + 5)], F0, F1)
show(lz, [(SWAP[0] + 6, RD[1])], F0, F1)


# ------------------------------------------------------------------ the camera
def head(ch, at, h=0.9):
    return Vector((at[0], at[1], G(*at) + ch.H * h))


def to_moon(p):
    p = Vector(p)
    return tuple(p + (Vector((14.0, 160.0, 26.0)) - p).normalized() * 10)


OPEN = ((-0.75, -0.85, 1.5), (0.0, 1.5, 1.52), 24)  # frame 0 and the last frame (the loop)
GA = (-1.5, -0.6, 2.4)  # up over them: the moon, the two of them below the frame
GG = (-1.3, -1.9, 1.3)
CLAW = tuple(bone_world(lz, "f1b.R", c["back"] + 6))  # where his raised claw is (from the baked pose)
BITE_T = tuple((bone_world(mb, "head", c["bit"], False) + bone_world(lz, "neck", c["bit"])) / 2)  # the bite: his mouth at the Lizard's throat
MBY = lambda f: tuple(bone_world(mb, "chest", f))  # Morbius, followed down the sand
SHOTS = [
    # a: side on to both, the caught claw; in on the cross; low for the slash over the duck and the uppercut; wide and
    # high for six arms landing; close on the fangs held off by the jaw; out for the kick, after him into the surf; up
    # to the moon (the dissolve into the night he drank the formula)
    [(RA[0],) + OPEN, (HK["p1"] - 4, (-0.62, -0.7, 1.52), (0.0, 1.5, 1.55), 25), (HK["p1"] + 3, (-0.36, -0.52, 1.6), (0.1, 1.5, 1.66), 28),
     (HK["sw"] - 2, (0.12, -0.85, 1.25), (0.05, 1.5, 1.36), 24), (HK["up"] + 2, (0.32, -0.62, 1.02), (0.2, 1.5, 1.16), 23),
     (HK["fl"][0] + 2, (-0.2, -1.05, 1.55), (0.18, 1.55, 1.3), 22), (HK["fl"][3] + 4, (-0.55, -0.95, 1.62), (0.22, 1.6, 1.36), 22),
     (HK["lunge"] + 8, (-0.3, -0.62, 1.72), (-0.28, 1.5, 1.5), 26), (HK["kick"] - 4, (-0.25, -0.5, 1.5), (-0.1, 1.5, 1.36), 24),
     (HK["kick"] + 2, (-0.6, -0.9, 1.3), (0.55, 1.6, 1.1), 22), (HK["kick"] + 10, (-0.35, -1.1, 1.45), (1.8, 1.85, 0.85), 22),
     (RA[1] - FADE, GA, to_moon(GA), 24), (RA[1] + 1, GA, to_moon(GA), 24.5)],
    # d1: on the sand at his level, the surf sliding round him; closer as the head comes up; rising with him
    [(RD[0], (0.2, -1.2, 1.5), (0.9, 1.8, 4.6), 21), (RD[0] + FADE, (0.25, -1.1, 1.3), (1.0, 2.0, 3.9), 21),  # the night sky (dissolve)
     (c["morbius"] + 16, (0.45, -0.7, 0.32), (1.55, 2.7, 0.5), 21), (c["vampire"] - 6, (0.8, 0.2, 0.34), (1.55, 2.7, 0.62), 25),
     (c["vampire"] + 8, (0.75, 0.25, 0.4), (1.55, 2.7, 0.8), 26), (c["washed"] + 20, (0.75, 0.25, 1.05), (1.5, 2.6, 1.55), 24),
     (c["attacked"] - 7, (0.2, -0.4, 1.2), (1.1, 2.0, 1.45), 22)],
    # d2: over Connors' shoulder: the vampire leaps at us and lands on him; round to the side as he bears him down
    [(c["attacked"] - 6, L3(CND, -1.25, 0.5, 1.62), L3(CND, 1.7, 0.0, 1.0), 24), (c["attacked"] + 2, L3(CND, -1.75, 0.5, 1.62), L3(CND, 0.2, 0.0, 1.45), 25),
     (c["attacked"] + 16, L3(CND, -0.6, -1.6, 1.5), L3(CND, -0.25, 0.0, 1.4), 26), (c["went"] - 18, L3(CNF, 0.65, -1.05, 1.35), L3(CNF, 0.15, 0.0, 1.3), 27),
     (c["went"] - 1, L3(CNF, 0.25, -1.35, 1.05), L3(CNF, 0.15, 0.0, 0.95), 25)],
    # d3: low at the side: Connors curls up, the Lizard comes up through him and the claw throws Morbius down the sand
    [(c["went"], L3(CNF, 0.3, -1.6, 0.6), L3(CNF, 0.2, 0.0, 0.85), 22), (c["lizard2"] - 2, L3(CNF, 0.3, -1.6, 0.65), L3(CNF, 0.2, 0.0, 1.0), 22),
     (c["lizard2"] + 8, L3(CNF, 0.4, -1.75, 0.85), L3(CNF, 0.35, 0.0, 1.45), 21), (c["lizard2"] + 20, L3(CNF, 1.7, -2.1, 0.95), L3(CNF, 0.3, -1.0, 1.0), 21),
     (c["bite"] + 4, L3(CNF, 1.75, -2.15, 1.0), L3(CNF, 0.25, -1.1, 1.0), 21)],
    # e1: he springs back at the Lizard and knocks him down sitting, landing on his knees beside him
    [(c["bite"] + 5, L3(CNF, 1.5, -2.4, 1.3), L3(CNF, 0.0, -1.0, 1.2), 21), (c["bite"] + 12, L3(CNF, 1.3, -2.3, 1.2), L3(CNF, 0.1, -0.5, 1.2), 22),
     (c["bite"] + 22, L3(CNF, 1.0, -2.1, 0.95), L3(CNF, 0.05, -0.35, 0.75), 24)],
    # e1b: close on the bite from the Lizard's front left: the vampire's face pressed into his throat, the Lizard's face
    # above it; pushing in (searched: the vampire's hair hides his face from every other side)
    [(c["bite"] + 23, L3(CNF, 0.65, 1.38, 1.1), BITE_T, 30), (c["bit"] + 2, L3(CNF, 0.56, 1.15, 1.08), BITE_T, 31), (c["bit"] + 16, L3(CNF, 0.48, 0.92, 1.06), BITE_T, 32)],
    # e1c: from behind the Lizard on our side: Spider-Man runs in and grabs Morbius, facing us
    [(c["bit"] + 17, L3(CNF, -1.92, -2.14, 1.4), L3(CNF, 0.3, -0.8, 0.9), 26), (c["bit"] + 25, L3(CNF, -2.0, -2.2, 1.4), MBY(c["bit"] + 25), 26)],
    # e1d: cut on the throw to the far side, so we see his face as he is thrown backwards down the sand, still facing
    # the Lizard; following him to where he lands
    [(c["bit"] + 26, L3(CNF, -2.3, 1.0, 1.5), MBY(c["bit"] + 26), 24), (c["bit"] + 28, L3(CNF, -2.4, 0.95, 1.5), MBY(c["bit"] + 28), 24),
     (c["bit"] + 30, L3(CNF, -2.5, 0.9, 1.48), MBY(c["bit"] + 30), 25), (c["bit"] + 33, L3(CNF, -2.7, 0.8, 1.45), MBY(c["bit"] + 33), 26),
     (c["somehow"] - 6, L3(CNF, -3.0, 0.5, 1.4), MBY(c["somehow"] - 6), 28)],
    # e2: from the water, his face: staggered, the eyes clear; he lifts his claw between us and his eyes
    [(c["somehow"] - 5, (-0.15, 2.0, 1.75), (-0.65, 0.2, 1.85), 24), (c["mind"] - 4, (-0.3, 1.65, 1.85), (-0.65, 0.2, 1.95), 30),
     (c["back"] - 2, (-0.45, 1.55, 1.88), CLAW, 32), (RD[1], (-0.55, 1.25, 1.86), CLAW, 36)],
    # g: down from the moon to Spider-Man (two arms); in on him; round to where the film began
    [(RG[0], GG, to_moon(GG), 24.5), (RG[0] + FADE, GG, to_moon(GG), 24), (c["ask"] + 22, (-1.2, -1.7, 1.35), (-0.45, 1.4, 1.5), 26),
     (c["vampire2"], (-0.95, -1.4, 1.35), (-0.4, 1.6, 1.6), 30), (c["blood2"] + 4, (-0.6, -1.6, 1.2), (0.4, 1.8, 1.5), 23),
     (c["arms2"] + 6,) + OPEN, (RG[1],) + OPEN],
]


def focus(f):
    if f <= RA[1]:
        return head(sp, SPA, 0.85).lerp(head(mb, MBA, 0.85), 0.5)
    if f < c["attacked"] - 6:
        return head(mb, MBD, 0.3)
    if f < c["attacked"] + 10:
        return Vector(L3(CND, 0.35, 0.0, 1.4))
    if f < c["went"]:
        return head(cn, CNF, 0.8)
    if f < c["bite"] + 12:
        return head(lz, CNF, 0.6)
    if f < c["bite"] + 23:
        return Vector(L3(CNF, 0.1, -0.4, 0.75))
    if f < c["bit"] + 17:
        return Vector(BITE_T)
    if f < c["somehow"] - 5:
        return head(mb, MBT, 0.6) if f > c["bit"] + 30 else head(sp, SPE, 0.7)
    if f <= RD[1]:
        return Vector(CLAW) if f > c["back"] - 4 else head(lz, LZE, 0.92)
    return head(sp, SPA, 0.85)


cam = Camera(S["cam"], SHOTS, focus=focus)
cam.bake(RANGES)

# a soft key from the camera side so faces read in the moonlight (it rides with the camera)
key = bpy.data.objects.new("face-key", bpy.data.lights.new("face-key", "AREA"))
key.data.energy, key.data.size, key.data.color = 160, 2.5, kit.hexc("#9FB2E0")[:3]
kit._link(key, None)
key.parent = S["cam"]
key.location = (0.6, 0.5, 0.3)
