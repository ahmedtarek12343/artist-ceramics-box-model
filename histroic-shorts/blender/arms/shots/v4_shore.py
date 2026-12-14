# The shore at night: shot a (the hook), shot d (Morbius in the surf, Connors goes full Lizard, the bite) and shot g
# (the question; Morbius comes again, the loop). Frames come from cues (v4common.C), never typed in.
#   a  0 ...      Morbius is already at Spider-Man's throat; six hands hold him off; "kill": the fangs snap an inch from
#                 the mask; "first": all six arms shove him back into the wash; the camera lifts to the moon (dissolve)
#   d  morbius    a body in the surf; "vampire": the head comes up, red eyes; "washed": he stands; Connors comes down
#                 the beach; "attacked": the lunge, Connors falls; "went full": he curls up and melts into the Lizard,
#                 who rears up roaring; "bite": they grapple, Spider-Man runs in; "bit": fangs in the Lizard's
#                 shoulder; Spider-Man yanks Morbius off into the surf; "somehow": the Lizard staggers; "mind": his eyes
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
from v4common import bone_world, FADE, C, span, step, pulse, yaw_to, ahead, Camera, show, grow, ground_z, TAGS, SP, sp_arm_pose, SWAP, on_bone, contacts, blend

G = S["ground"]
sp, mb, cn, lz = A.SpiderMan(), A.Morbius(), A.Connors(), A.Lizard()
RA, RD, RG = span("a"), span("d"), span("g")
RANGES = (RA, RD, RG)
c = C

# ------------------------------------------------------------------ where everyone stands
SPA, MBA = (-0.36, 1.5), (0.28, 1.5)  # the hook (and the last frame): a clinch on the wet sand, side on to the sea
MBD = (1.55, 2.7)  # washed up in the shallows
CN0, CND = (-4.2, -3.6), (-0.25, 0.6)  # Connors comes down the beach and stops, looking at the thing in the surf
DIR = ((MBD[0] - CND[0]) / 2.766, (MBD[1] - CND[1]) / 2.766)  # from Connors to the shallows


def along(p, d, side=0.0):
    return (p[0] + DIR[0] * d - DIR[1] * side, p[1] + DIR[1] * d + DIR[0] * side)


def L3(p, d, side, z):
    return (*along(p, d, side), z)


CNF = along(CND, -0.45)  # Connors driven back here by the leap; the Lizard rises here
MBI, MBL, MBL2 = along(CND, 0.62), along(CNF, 0.55, 0.1), along(CNF, 0.62, 0.06)  # his head past Connors' far side  # Morbius: the impact, bearing down, looming
MBK, MBB = along(CNF, 1.9), along(CNF, 0.27, -0.06)  # knocked down by the claw; back on the Lizard for the bite
LZE, MBE = CNF, MBB
SPE0, SPE = (-5.5, -0.6), along(MBB, 0.4, 0.03)  # Spider-Man runs in, ends behind Morbius (the sea side)
MBT = along(MBB, 2.0, 0.7)  # Morbius yanked off, thrown into the surf
MBG = (1.9, 3.2)  # shot g: Morbius in the surf behind Spider-Man


# ------------------------------------------------------------------ the clinch: frame 0 and the last frame are this
# Morbius has Spider-Man by the shoulders and drives his fangs at the neck; Spider-Man's top right hand jams the
# vampire's jaw up and away, the top left and the middle pair hold his arms, the low pair is cocked to punch. Every
# hand lands on its spot through IK (contacts() below); these are the poses the arms start from.
HOLD_SP = {("", "R"): (62, 8, 0, 75, -45), ("", "L"): (44, 20, 0, 100, 0), ("2", "R"): (52, 26, 0, 62, 0), ("2", "L"): (52, 26, 0, 62, 0),
           ("3", "R"): (-22, 30, 0, 100, 0), ("3", "L"): (-22, 30, 0, 100, 0)}  # low pair cocked back at the hips
HOLD_FING = {("", "R"): "open", ("", "L"): "grip", ("2", "R"): "grip", ("2", "L"): "grip", ("3", "R"): "fist", ("3", "L"): "fist"}
COIL, SHOVE, GUARD = (28, 22, 0, 128, -60), (82, 12, 0, 8, -55), (40, 24, 0, 105, 0)
PULL3, PUNCH3 = (-6, 30, 0, 125, 0), (78, 18, 0, 6, 0)


def hold_sp(u):
    P = stand(sp, SPA, 90, step=-0.2, wide=1.15)
    sway = math.sin(u * 0.21)
    P["root"] = (SPA[0] - 0.03 * sway, SPA[1], 0, 90)
    P["spine"] = (-8 - 2 * sway, 0, 3 * math.sin(u * 0.3))
    P["chest"] = (-3, 0, 0)
    P["neck"] = (-2, -10, 0)
    P["head"] = (-4, -16, 0)  # turned from the fangs, toward us
    P["hip_z"] = -0.04
    for (tag, side), a in HOLD_SP.items():
        P.update(arm(side, *a, tag=tag))
        P.update(fingers(side, tag=tag, **HANDS[HOLD_FING[(tag, side)]]))
    return P


def hold_mb(u):
    P = stand(mb, MBA, -90, step=0.2, wide=1.1)
    sway = math.sin(u * 0.21)
    P["root"] = (MBA[0] + 0.03 * sway, MBA[1], 0, -90)
    P["spine"] = (20 + 3 * sway, 0, -3 * math.sin(u * 0.3))
    P["chest"] = (6, 0, 0)
    P["neck"] = (-8, 6 * math.sin(u * 0.17), 0)  # forced up and back by the hand under his jaw, straining forward
    P["head"] = (-30, 0, 4 * math.sin(u * 0.13))  # jaw up: the fangs bared over the hand
    for side in "LR":
        P.update(arm(side, 70, 14, 0, 40, -10))
        P.update(fingers(side, **HANDS["grip"]))
    return P


def hook_contacts(fr, w_in=None):
    """The clinch's hands (frames fr). w_in: (f0, f1) to ease them on (the last shot), else the hook's own story:
    the low fists punch on "six", the jaw hand slips before "kill", all six palms shove on "first"."""
    cs, ck, cf = c["six"], c["kill"], c["first"]
    if w_in:
        on = lambda: [(w_in[0], 0), (w_in[1], 1)]
        mbk = top_r = hold = on()
        r3 = l3 = [(0, 0)]
    else:
        mbk = [(0, 1), (cf - 3, 1), (cf, 0)]
        shove = [(cf - 2, 0), (cf + 1, 1), (cf + 2, 1), (cf + 6, 0)]
        top_r = [(0, 1), (ck - 14, 1), (ck - 8, 0)] + shove
        hold = [(0, 1), (cf - 7, 1), (cf - 3, 0)] + shove
        r3 = [(cs - 1, 0), (cs + 1, 1), (cs + 3, 1), (cs + 7, 0)] + shove
        l3 = [(cs + 8, 0), (cs + 10, 1), (cs + 12, 1), (cs + 16, 0)] + shove
    late = (lambda f: f >= cf - 3) if not w_in else (lambda f: False)
    sx = {"R": 1, "L": -1}  # Spider-Man's right hands meet Morbius' left side (+x in his bones)
    chest = lambda side, z0: (lambda f: on_bone(mb, "chest", (0.065 * sx[side], 0.0, 0.125), z0))
    belly = lambda side: (lambda f: on_bone(mb, "spine", (0.06 * sx[side], 0.0, 0.11), 0.6))
    layer1 = [(mb, "", "L", mbk, lambda f: on_bone(sp, "upperarm.R", (0, 0.02, 0)), 0.055),
              (mb, "", "R", mbk, lambda f: on_bone(sp, "upperarm.L", (0, 0.02, 0)), 0.055),
              (sp, "", "R", top_r, lambda f: chest("R", 0.6)(f) if late(f) else on_bone(mb, "head", (0, -0.045, 0.065)), 0.03),
              (sp, "3", "R", r3, lambda f: belly("R")(f) if late(f) else on_bone(mb, "spine", (0.075, 0.0, 0.095), 0.85), 0.03),
              (sp, "3", "L", l3, lambda f: belly("L")(f) if late(f) else on_bone(mb, "spine", (-0.075, 0.0, 0.095), 0.85), 0.03)]
    layer2 = [(sp, "", "L", hold, lambda f: chest("L", 0.6)(f) if late(f) else on_bone(mb, "forearm.R", u=0.45), 0.05),
              (sp, "2", "R", hold, lambda f: chest("R", 0.1)(f) if late(f) else on_bone(mb, "upperarm.L", u=0.65), 0.05),
              (sp, "2", "L", hold, lambda f: chest("L", 0.1)(f) if late(f) else on_bone(mb, "upperarm.R", u=0.65), 0.05)]
    contacts(layer1, fr, "CONTACT hook1")
    contacts(layer2, fr, "CONTACT hook2")


# ------------------------------------------------------------------ Spider-Man
def sp_a(f):
    cs, ck, cf = c["six"], c["kill"], c["first"]
    P = hold_sp(f)
    recoil = keyed([(ck - 4, 0), (ck, 1), (cf - 8, 0.7), (cf - 3, 0.2)], f, back)  # away from the fangs
    coil = keyed([(cf - 8, 0), (cf - 3, 1), (cf, 0)], f)
    drive = keyed([(cf - 3, 0), (cf + 1, 1), (cf + 2, 1), (cf + 12, 0.45)], f, ease)
    punch = pulse(f, cs + 1, 2, 2, 5) + pulse(f, cs + 10, 2, 2, 5)
    P["spine"] = (P["spine"][0] - 14 * recoil - 8 * coil + 24 * drive + 6 * punch, 0, P["spine"][2] + 8 * (pulse(f, cs + 1, 2, 2, 5) - pulse(f, cs + 10, 2, 2, 5)))
    P["neck"] = (P["neck"][0], P["neck"][1] - 8 * recoil + 10 * drive, 0)
    P["head"] = (P["head"][0] - 6 * recoil + 4 * drive, P["head"][1] - 16 * recoil + 14 * drive, 0)
    P["root"] = (P["root"][0] - 0.05 * recoil - 0.04 * coil + 0.2 * drive, P["root"][1], 0, 90)
    P["hip_z"] = -0.04 - 0.06 * coil - 0.03 * drive
    for (tag, side), a in HOLD_SP.items():
        if tag == "3":
            hit = cs if side == "R" else cs + 9
            kk = [(0, a), (hit - 4, a), (hit - 1, PULL3), (hit + 2, PUNCH3), (hit + 7, a), (cf - 8, a), (cf - 3, COIL), (cf + 1, SHOVE)]
        elif (tag, side) == ("", "R"):
            kk = [(0, a), (ck - 14, a), (ck - 7, GUARD), (cf - 8, GUARD), (cf - 3, COIL), (cf + 1, SHOVE)]
        else:
            kk = [(0, a), (cf - 8, a), (cf - 3, COIL), (cf + 1, SHOVE)]
        P.update(armkeys(kk, f, side, tag))
        hand = step([(0, HOLD_FING[(tag, side)]), (cf - 6, "open")], f)
        if (tag, side) == ("", "R") and ck - 10 <= f < cf - 6:
            hand = "fist"
        P.update(fingers(side, tag=tag, **HANDS[hand]))
    return P


def sp_d(f):
    run = (c["bite"] + 6, c["bit"] + 14)
    yank = c["bit"] + 24
    yaw_e = yaw_to(SPE, MBB)
    if f < run[0]:
        P = stand(sp, SPE0, 90)
    elif f <= run[1]:
        w = walk(sp, [(run[0], SPE0), ((run[0] + run[1]) // 2, (-1.6, 1.9)), (run[1], SPE)], f, stride=0.95, lift=0.07)
        P = {**w, **walk_body(w, amp=40, lean=14, tag_sets=TAGS)}
        for tag in ("2", "3"):
            for side in "LR":
                ua = P[f"upperarm{tag}.{side}"]
                P[f"upperarm{tag}.{side}"] = (ua[0] * 0.8, ua[1], ua[2] - (1 if side == "L" else -1) * (30 if tag == "2" else 16))
        return P
    elif f >= c["mind"]:
        P = turn(sp, SPE, yaw_e, yaw_to(SPE, LZE), c["mind"], c["mind"] + 14, f)
    else:
        P = stand(sp, SPE, yaw_e, step=0.2)
    kk = [(0, "ready"), (yank - 8, "ready"), (yank - 4, "pull"), (yank + 2, "pull"), (yank + 6, "shove"), (yank + 16, "ready"), (c["mind"], "ready"), (c["mind"] + 10, "rest")]
    for tag in TAGS:
        for side in "LR":
            P.update(sp_arm_pose(kk, f, tag, side))
            P.update(fingers(side, **HANDS["grip" if yank - 4 <= f <= yank + 4 else "relax"], tag=tag))
    P["spine"] = (keyed([(run[1], 10), (yank - 4, 16), (yank, -16), (yank + 6, -6), (yank + 16, 4), (c["mind"], 0)], f, back), 0, 0)
    P["root"] = (P["root"][0] - DIR[0] * 0.14 * keyed([(yank - 1, 0), (yank + 4, 1), (yank + 14, 0.3)], f, back),
                 P["root"][1] - DIR[1] * 0.14 * keyed([(yank - 1, 0), (yank + 4, 1), (yank + 14, 0.3)], f, back), 0, P["root"][3])
    P["hip_z"] = keyed([(run[1], -0.05), (yank, -0.09), (yank + 10, 0.0)], f, back)
    P["head"] = (0, 0, keyed([(c["mind"], 0), (c["mind"] + 6, 14), (c["back"] + 10, 10)], f, back))
    return P


def sp_g_arms(f):
    d = {}
    kk = [(RG[0], "look"), (c["take"] - 2, "look"), (c["take"] + 6, "rest"), (c["six2"] - 4, "rest"), (c["arms2"] - 2, "grapple")]
    for tag in TAGS:  # the extra pairs too: they grow back on "six arms?" and must reach for Morbius like the hook
        for side in "LR":
            d.update(sp_arm_pose(kk, f, tag, side))
            w = 0.5 + 0.5 * math.sin((f - RG[0]) * 0.7 + (0.8 if side == "L" else 0))
            if f < c["take"]:
                d.update(fingers(side, c=0.1 + 0.6 * w, s=0.8 * (1 - w), t=0.7, tag=tag))  # wiggling ten fingers, counting them
            else:
                d.update(fingers(side, **HANDS["grip" if f >= c["arms2"] - 2 and tag in ("", "2") else "open" if f >= c["arms2"] - 2 else "relax"], tag=tag))
    return d


def sp_g(f):
    return sp_g_free(f) if f < c["arms2"] - 2 else sp_g_lock(f)


def sp_g_lock(f):
    lock = c["arms2"]
    w = ease(clamp((f - lock + 2) / 6))
    return blend(sp_g_free(f), hold_sp(f - c["end"]), w)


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
        mood = step([(0, "angry"), (c["kill"] - 1, "wide"), (c["kill"] + 8, "angry")], f)
        wide = pulse(f, c["kill"])
    elif f <= RD[1]:
        mood = step([(0, "angry"), (c["mind"], "wide"), (c["mind"] + 10, "neutral")], f)
        wide = 0.0
    else:
        mood = step([(0, "wide"), (c["take"] + 4, "happy"), (c["blood2"] - 2, "wide"), (c["arms2"], "angry")], f)
        wide = pulse(f, c["blood2"])
    sp.act(f, mood=mood, blink=blinks(f, 3), wide=wide)


# ------------------------------------------------------------------ Morbius
def mb_a(f):
    cs, ck, cf = c["six"], c["kill"], c["first"]
    if f <= cf + 2:
        P = hold_mb(f)
        hit = pulse(f, cs + 1, 1, 2, 6) + pulse(f, cs + 10, 1, 2, 6)  # the low fists land: he folds round them
        free = keyed([(ck - 14, 0), (ck - 6, 1)], f, back)  # tears his jaw out of the hand
        lunge = keyed([(ck - 6, 0), (ck, 1), (cf - 3, 0.6)], f, back)  # the fangs at the neck
        P["root"] = (P["root"][0] - 0.08 * lunge + 0.04 * hit, P["root"][1], 0, -90)
        P["spine"] = (P["spine"][0] + 12 * hit + 12 * lunge, 0, P["spine"][2] + 6 * (pulse(f, cs + 1, 1, 2, 6) - pulse(f, cs + 10, 1, 2, 6)))
        P["neck"] = (lerp(P["neck"][0], 12, free), P["neck"][1] + 10 * lunge, 0)
        P["head"] = (lerp(P["head"][0], 2, free) + 12 * hit, 14 * lunge, P["head"][2])
        return P
    t = clamp((f - cf - 2) / 12)
    x = MBA[0] + 1.3 * back(t, 0.8)
    P = stand(mb, (x, MBA[1] + 0.2 * t), -90, step=0.28)
    P["hip_z"] = -0.6 * ease(clamp((f - cf - 5) / 9))
    P["spine"] = (lerp(20, -24, ease(clamp(t * 3))) + 30 * ease(clamp((f - cf - 10) / 6)), 0, 0)
    P["head"] = (-24 * ease(clamp(t * 3)), 0, 0)
    up = keyed([(cf + 1, 0), (cf + 4, 1), (cf + 10, 0)], f, back)
    for side in "LR":
        P.update(arm(side, lerp(70, 120, up), lerp(14, 40, up), 0, lerp(40, 30, up), 0))
        P.update(fingers(side, **HANDS["open"]))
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
        for side in "LR":
            P.update(arm(side, 95, 18, 0, 30, -10))
            P.update(fingers(side, **HANDS["claw"]))
        return P
    shove = c["went"] - 17  # he slams Connors down and lets go
    if f < swipe:
        # on Connors (his hands on Connors' shoulders, contacts below), driving him back and down, the fangs at his
        # face; he shoves him down and stands over him; the Lizard comes up under him
        t = ease(clamp((f - leap[1]) / 12))
        at = (lerp(MBI[0], MBL[0], t), lerp(MBI[1], MBL[1], t))
        t2 = ease(clamp((f - shove) / 10))
        at = (lerp(at[0], MBL2[0], t2), lerp(at[1], MBL2[1], t2))
        P = stand(mb, at, yawc, step=0.25)
        bear = keyed([(leap[1], 0.4), (leap[1] + 8, 1.0), (shove, 1.0), (shove + 3, 1.25), (shove + 10, 0.2)], f, back)
        P["spine"] = (20 + 22 * bear, 0, 3 * math.sin(f * 0.4))
        P["neck"] = (6 * bear, 0, 0)
        P["head"] = (-18 * bear + 6, 0, 0)
        P["hip_z"] = -0.08 * bear
        recoil = keyed([(c["lizard2"] - 2, 0), (c["lizard2"] + 4, 1)], f, back)  # the Lizard rears up in his face
        P["spine"] = (P["spine"][0] - 16 * recoil, 0, P["spine"][2])
        for side in "LR":
            if f < shove + 3:
                P.update(arm(side, 72, 12, 0, 40, -10))
                P.update(fingers(side, **HANDS["grip"]))
            else:
                up = ease(clamp((f - shove - 3) / 8))
                P.update(arm(side, lerp(72, 60 + 40 * recoil, up), lerp(12, 40, up), 0, lerp(40, 50, up), -20))
                P.update(fingers(side, **HANDS["claw"]))
        return P
    if f < spring[0]:
        # the claw lands on his chest: thrown back along the sand, down on one knee, up again
        t = clamp((f - swipe - 1) / 12)
        at = (lerp(MBL2[0], MBK[0], back(t, 0.5)), lerp(MBL2[1], MBK[1], back(t, 0.5)))
        down = keyed([(swipe + 6, 0), (swipe + 12, 1), (spring[0] - 6, 1), (spring[0], 0.7)], f, back)
        P = mb_crouch(at, yawc, 0.6 * down, 0.8)
        P["spine"] = (P["spine"][0] - 34 * keyed([(swipe - 1, 0), (swipe + 2, 1), (swipe + 9, 0)], f, back), 0, 0)
        if f < swipe + 10:
            fl = keyed([(swipe, 0), (swipe + 3, 1), (swipe + 10, 0)], f, back)
            for side in "LR":
                P.update(arm(side, lerp(60, 130, fl), lerp(40, 50, fl), 0, 40, 0))
                P.update(fingers(side, **HANDS["open"]))
        return P
    if f <= spring[1]:
        P = hop(mb, MBK, MBB, spring[0], spring[1], f, yawc, h=0.45)
        P["spine"] = (30, 0, 0)
        for side in "LR":
            P.update(arm(side, 100, 20, 0, 30, -10))
            P.update(fingers(side, **HANDS["claw"]))
        return P
    if f < yank:
        # on the Lizard: hands on his shoulders (contacts), the head drives in to the left of his neck: the bite
        P = stand(mb, MBB, yawc, step=0.25)
        bite = keyed([(bit - 8, 0), (bit, 1), (yank - 3, 1), (yank, 0.5)], f, back)
        P["spine"] = (6 + 2 * bite, 0, 0)
        P["neck"] = (4 + 4 * bite, 10 * bite, 0)
        P["head"] = (-6 + 8 * bite, 26 * bite, 10 * bite)
        for side in "LR":
            P.update(arm(side, 70, 14, 0, 40, -10))
            P.update(fingers(side, **HANDS["grip"]))
        return P
    # yanked off by Spider-Man and thrown into the surf
    t = clamp((f - yank) / 14)
    at = (lerp(MBB[0], MBT[0], back(t, 0.6)), lerp(MBB[1], MBT[1], back(t, 0.6)))
    P = mb_crouch(at, yawc, ease(clamp((f - yank - 6) / 8)), 0.3)
    if t < 0.6:
        P["spine"] = (P["spine"][0] - 30 * (1 - t / 0.6), 0, 0)  # thrown backwards, arms flung up
        for side in "LR":
            P.update(arm(side, 140, 30, 0, 30, 0))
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
        w = walk(mb, [(c["six2"] - 1, MBG), (lock, MBA)], f, stride=0.8, lift=0.06)
        P = {**w, **walk_body(w, arms=False, lean=24)}
        P["root"] = (P["root"][0], P["root"][1], 0, lerp(P["root"][3], -90, clamp((f - c["six2"]) / (lock - c["six2"]))))
        for side in "LR":
            P.update(arm(side, 72, 10, 0, 28, -10))
            P.update(fingers(side, **HANDS["claw"]))
        return P
    return hold_mb(f - c["end"])


def mb_pose(f):
    return mb_a(f) if f <= RA[1] else mb_d(f) if f <= RD[1] else mb_g(f)


def mb_face(f):
    if f <= RA[1]:
        mouth = step([(0, "shout"), (c["six"] + 1, "grit"), (c["six"] + 16, "shout"), (c["first"] + 1, "open"), (c["first"] + 10, "grit")], f)
        mb.act(f, mood="wide" if c["first"] <= f < c["first"] + 10 else "angry", mouth=mouth, blink=blinks(f, 7))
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
        return stand(cn, CN0, yaw_to(CN0, CND))
    if f <= walk_in[1]:
        w = walk(cn, [(walk_in[0], CN0), (walk_in[1], CND)], f, stride=0.62)
        P = {**w, **walk_body(w, amp=20, lean=6)}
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
    at = (lerp(CND[0], CNF[0], back(t, 0.8)), lerp(CND[1], CNF[1], back(t, 0.8)))
    P = stand(cn, at, yaw, wide=1.25, step=0.2)
    down = keyed([(shove, 0), (shove + 4, 1)], f, back)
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
        P.update(fingers("L", **HANDS["claw" if curl > 0.5 else "open"]))
    return P


def cn_face(f):
    mood = step([(0, "neutral"), (c["washed"], "wide"), (c["went"] - 12, "angry")], f)
    mouth = step([(0, None), (c["attacked"], "o"), (c["went"] - 12, "grit")], f)
    cn.act(f, mood=mood, mouth=mouth, blink=blinks(f, 11), wide=pulse(f, c["attacked"] + 4))


# ------------------------------------------------------------------ the Lizard (from the moment Connors melts)
def lz_arms(f):
    d = {}
    clutch = (50, -10, 40, 120, 0)
    keysL = [(c["bit"] + 24, (60, 20, 0, 40, 0)), (c["somehow"] - 2, (40, 20, 0, 40, 0)), (c["somehow"] + 4, clutch), (c["back"] - 4, clutch), (c["back"] + 4, (20, 16, 0, 30, 0))]
    keysR = [(c["bit"] + 24, (60, 20, 0, 40, 0)), (c["back"] - 8, (20, 24, 0, 30, 0)), (c["back"], (74, 12, 20, 118, -24))]
    d.update(armkeys(keysL, f, "L"))
    d.update(armkeys(keysR, f, "R"))
    d.update(fingers("L", **HANDS["grip" if c["somehow"] <= f < c["back"] else "relax"]))
    d.update(fingers("R", **(dict(c=0.25, s=1.0, p=0, t=0.8) if f >= c["back"] - 4 else HANDS["relax"])))  # the claw opened, looked at
    return d


def lz_mouth(f):
    mood = step([(0, "angry"), (c["mind"], "wide"), (c["mind"] + 10, "neutral")], f)
    mouth = step([(0, "shout"), (c["lizard2"] + 16, "grit"), (c["bite"] + 14, "shout"), (c["bite"] + 20, "grit"), (c["bit"], "shout"), (c["bit"] + 20, "grit"), (c["mind"], None)], f)
    return mood, 0.0, mouth


def lz_pose(f):
    rise = (c["lizard2"], c["lizard2"] + 6)
    swipe = c["lizard2"] + 11
    spring1 = c["bite"] + 15  # Morbius lands on him
    yank = c["bit"] + 24
    yaw = yaw_to(CNF, MBD)
    if f < spring1:
        t = ease(clamp((f - rise[0]) / (rise[1] - rise[0])))
        P = stand(lz, CNF, yaw, wide=1.2, step=0.15)
        P["hip_z"] = lerp(-0.22, 0.0, t)
        P["spine"] = (lerp(50, 4, back(t, 1.0)), 0, 0)
        P["neck"] = (lerp(12, -8, t), 0, 0)
        P["head"] = (lerp(22, -16, t), 0, 0)
        # the swipe: the right claw cocked back high, then across Morbius' chest, through and round
        P.update(armkeys([(rise[0], (60, 14, 0, 80, 0)), (rise[1], (-10, 60, 0, 70, 0)), (swipe - 4, (-38, 72, -20, 85, 0)), (swipe, (82, 20, 10, 20, 0)),
                          (swipe + 6, (60, -24, 20, 30, 0)), (swipe + 16, (34, 26, 0, 70, 0))], f, "R"))  # cocked back behind him, then across
        P.update(arm("L", lerp(60, 34, t), lerp(14, 26, t), 0, lerp(80, 70, t), 0))  # the other claw up, in guard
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
        P["spine"] = (10 - 16 * hit + 6 * bitten + sway, 0, sway)
        P["neck"] = (-6 * bitten, 0, -16 * bitten)  # head tipped away from the bite, the neck bared
        P["hip_z"] = -0.17 * bitten  # his knees give under the vampire's weight
        P["head"] = (-12 * bitten + keyed([(c["mind"], 0), (c["back"], 18)], f, ease),
                     keyed([(c["somehow"], 0), (c["somehow"] + 5, 14), (c["somehow"] + 10, -12), (c["somehow"] + 16, 0), (c["back"], -20)], f, back) + 24 * bitten,
                     keyed([(c["mind"], 0), (c["mind"] + 6, 12), (c["back"], 4)], f, back))
        if f < yank:
            flail = math.sin(f * 0.9)
            for side, ph in (("L", 0), ("R", 1.3)):
                P.update(arm(side, 70 + 30 * bitten * math.sin(f * 0.7 + ph), 50 + 20 * bitten, 0, 40 + 20 * flail, 0))
                P.update(fingers(side, **HANDS["claw"]))
        else:
            P.update(lz_arms(f))
    P["jaw"] = (lz.jaw_open(*lz_mouth(f)), 0, 0)
    sw = math.sin(f * 0.12)
    for i in range(6):
        P[f"tail{i}"] = (4 * math.sin(f * 0.1 + i * 0.5), 0, 6 * sw * (i + 1) / 6)
    return P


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


bake(sp, sp_pose, sp_face, RANGES)
bake(mb, mb_pose, mb_face, RANGES)
bake(cn, cn_pose, cn_face, [RD])
bake(lz, lz_pose, lz_face, [RD])  # before any contact that reads the Lizard
hook_contacts(range(RA[0], RA[1] + 1))


def d_contacts():
    hit, shove = c["attacked"] + 2, c["went"] - 17
    swipe = c["lizard2"] + 11
    land, yank = c["bite"] + 15, c["bit"] + 24
    on_cn = [(hit - 2, 0), (hit, 1), (shove + 2, 1), (shove + 5, 0)]
    on_lz = [(land - 1, 0), (land + 3, 1), (yank - 2, 1), (yank + 1, 0)]
    layer1 = [  # Morbius' hands on Connors' shoulders, then on the Lizard's; the claw across Morbius' chest
        (mb, "", "L", on_cn + on_lz, lambda f: on_bone(cn, "chest", (-0.17, 0.0, 0.0), 0.92) if f < c["lizard2"] else on_bone(lz, "upperarm.R", (0, 0.02, 0)), 0.055),  # Connors' empty sleeve
        (mb, "", "R", on_cn + on_lz, lambda f: on_bone(cn, "upperarm.L", (0, 0.02, 0)) if f < c["lizard2"] else on_bone(lz, "upperarm.L", (0, 0.02, 0)), 0.055),
        (lz, "", "R", [(swipe - 2, 0), (swipe, 1), (swipe + 1, 1), (swipe + 4, 0)], lambda f: on_bone(mb, "chest", (0.02, 0.0, 0.12), 0.5), 0.03),
        (cn, "", "L", [(hit + 2, 0), (hit + 6, 1), (shove, 1), (shove + 3, 0)], lambda f: on_bone(mb, "chest", (0.03, 0.0, 0.12), 0.45), 0.03),
    ]
    layer2 = [(sp, "", side, [(yank - 5, 0), (yank - 3, 1), (yank + 1, 1), (yank + 4, 0)],
               (lambda sx: (lambda f: on_bone(mb, "chest", (0.09 * sx, 0.0, -0.07), 0.95)))(1 if side == "L" else -1), 0.04) for side in "LR"]
    contacts(layer1, range(RD[0], RD[1] + 1), "CONTACT d1")
    contacts(layer2, range(RD[0], RD[1] + 1), "CONTACT d2")


def neck_pt(f):
    return on_bone(lz, "neck", (-0.075, 0.03, 0.03), 0.5)  # the Lizard's right side of the neck (toward the camera)


def mouth_to(ch, keys, target, frames, local=(0.0, 0.035, 0.105)):
    """Slide ch's whole rig across the ground (by a few centimetres, weight keyed) so his mouth meets target(f): the
    bite lands. Height is left to the poses (feet stay on the sand); the gap left in height is printed."""
    sc = bpy.context.scene
    ob = ch.rig.ob
    base = ob.location.copy()  # x and y are not animated (the bake keys only z, to the sand)
    rows, worst = [], (0.0, 0.0)
    for f in frames:
        w = keyed(keys, f)
        if w <= 0:
            continue
        sc.frame_set(f)
        d = Vector(target(f)) - on_bone(ch, "head", local)
        rows.append((f, w, d, ob.location.z))
        if w > 0.99:
            worst = max(worst, (Vector((d.x, d.y)).length, d.z), key=lambda t: abs(t[0]) + abs(t[1]))
    for f, w, d, z in rows:
        ob.location = (base.x + d.x * w, base.y + d.y * w, z)
        ob.keyframe_insert("location", frame=f)
    for f in (rows[0][0] - 1, rows[-1][0] + 1):
        sc.frame_set(f)
        ob.location = (base.x, base.y, ob.location.z)
        ob.keyframe_insert("location", frame=f)
    print(f"BITE {ch.name}: slid {worst[0]:.3f} across, mouth {worst[1]:+.3f} from the neck in height")


mouth_to(mb, [(c["bit"] - 8, 0), (c["bit"], 1), (c["bit"] + 21, 1), (c["bit"] + 24, 0)], neck_pt, range(c["bit"] - 9, c["bit"] + 26))
d_contacts()
hook_contacts(range(c["arms2"] - 6, RG[1] + 1), w_in=(c["arms2"] - 2, c["arms2"] + 8))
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


OPEN = ((-0.8, -0.75, 1.5), (-0.02, 1.5, 1.42), 24)  # frame 0 and the last frame (the loop)
GA = (-1.5, -0.6, 2.4)  # up over them: the moon, the two of them below the frame
GG = (-1.3, -1.9, 1.3)
CLAW = tuple(bone_world(lz, "f1b.R", c["back"] + 6))  # where his raised claw is (from the baked pose)
SHOTS = [
    # a: both of them, Morbius' fangs at the mask, six arms holding him off; drifting round; in on "kill"; back for
    # the shove; then a quick lift to the moon (the dissolve into the night he drank the formula)
    [(RA[0],) + OPEN, (c["six"] - 6, (-0.65, -0.6, 1.3), (0.0, 1.5, 1.25), 25), (c["six"] + 14, (-0.4, -0.45, 1.3), (0.05, 1.5, 1.3), 27),
     (c["kill"] - 5, (-0.35, -0.85, 1.42), (-0.2, 1.5, 1.6), 28), (c["kill"] + 4, (-0.32, -0.75, 1.44), (-0.22, 1.5, 1.6), 30),
     (c["first"] - 3, (-0.6, -0.8, 1.55), (0.0, 1.5, 1.45), 26), (c["first"] + 2, (-0.62, -0.82, 1.54), (0.02, 1.5, 1.44), 26),
     (c["first"] + 9, (-0.95, -0.85, 1.45), (0.35, 1.6, 1.3), 24),
     (RA[1] - FADE, GA, to_moon(GA), 24), (RA[1] + 1, GA, to_moon(GA), 24.5)],  # on the moon through the dissolve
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
     (c["lizard2"] + 8, L3(CNF, 0.4, -1.75, 0.85), L3(CNF, 0.35, 0.0, 1.45), 21), (c["lizard2"] + 20, L3(CNF, 0.9, -1.95, 0.9), L3(CNF, 1.1, 0.0, 1.0), 21),
     (c["bite"] + 4, L3(CNF, 1.0, -2.0, 0.95), L3(CNF, 1.15, 0.0, 1.0), 21)],
    # e1: he springs back onto the Lizard; close on the neck as the fangs go in; out for Spider-Man's yank
    [(c["bite"] + 5, L3(CNF, 1.0, -1.9, 1.2), L3(CNF, 0.9, 0.0, 1.1), 21), (c["bite"] + 15, L3(CNF, 0.45, -1.45, 1.55), L3(CNF, 0.2, 0.0, 1.5), 24),
     (c["bit"] - 8, L3(CNF, 0.2, -0.85, 1.72), L3(CNF, 0.12, -0.08, 1.64), 30), (c["bit"] + 2, L3(CNF, 0.16, -0.72, 1.7), L3(CNF, 0.12, -0.08, 1.64), 33),
     (c["bit"] + 14, L3(CNF, 0.18, -0.74, 1.69), L3(CNF, 0.13, -0.07, 1.64), 34), (c["bit"] + 18, L3(CNF, 0.6, -1.7, 1.5), L3(CNF, 0.5, 0.0, 1.35), 22),
     (c["bit"] + 34, L3(MBT, -0.9, -1.4, 1.0), (*MBT, 0.7), 24), (c["somehow"] - 6, L3(CNF, 0.6, -1.5, 1.6), L3(CNF, 0.0, 0.0, 1.6), 24)],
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
    if f < c["bite"] + 15:
        return head(lz, CNF, 0.6)
    if f < c["bit"] + 18:
        return Vector(L3(CNF, 0.12, -0.08, 1.64))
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
