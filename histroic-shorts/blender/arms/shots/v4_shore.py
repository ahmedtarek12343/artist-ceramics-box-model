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
from v4common import bone_world, FADE, C, span, step, pulse, yaw_to, ahead, Camera, show, grow, ground_z, TAGS, SP, sp_arm_pose, SWAP

G = S["ground"]
sp, mb, cn, lz = A.SpiderMan(), A.Morbius(), A.Connors(), A.Lizard()
RA, RD, RG = span("a"), span("d"), span("g")
RANGES = (RA, RD, RG)
c = C

# ------------------------------------------------------------------ where everyone stands
SPA, MBA = (-0.55, 1.5), (0.45, 1.5)  # the hook (and the last frame): on the wet sand, side on to the sea
MBD = (1.55, 2.7)  # washed up in the shallows
CN0, CND, CNF = (-4.2, -3.6), (-0.25, 0.6), (-0.55, 0.2)  # Connors comes down the beach, stops, falls
MBL = (0.5, 1.25)  # Morbius standing over him
LZE, MBE = (-0.05, 0.8), (0.6, 1.32)  # the grapple
SPE0, SPE = (-5.5, -0.6), (1.35, 0.55)  # Spider-Man runs in, ends behind Morbius
MBT = (2.25, 3.0)  # Morbius thrown back into the surf
MBG = (1.9, 3.2)  # shot g: Morbius in the surf behind Spider-Man


# ------------------------------------------------------------------ the lock: frame 0 and the last frame are this
def mb_lunge(f, t0=0):
    u = f - t0
    P = stand(mb, MBA, -90, step=0.28)
    P["root"] = (MBA[0] - 0.07 * math.sin(u * 0.21 + 0.3), MBA[1], 0, -90)
    P["spine"] = (24 + 4 * math.sin(u * 0.21), 0, -3 * math.sin(u * 0.3))
    P["chest"] = (8, 0, 0)
    P["neck"] = (6, 10 * math.sin(u * 0.17), 0)
    P["head"] = (-14, 0, 6 * math.sin(u * 0.13))
    for side in "LR":
        P.update(arm(side, 72, 10, 0, 28, -10))
        P.update(fingers(side, **HANDS["claw"]))
    return P


def sp_grapple(f, t0=0, six=True):
    u = f - t0
    P = stand(sp, SPA, 90, step=-0.18)
    P["root"] = (SPA[0] + 0.06 * math.sin(u * 0.21), SPA[1], 0, 90)
    lean = -10 - 3 * math.sin(u * 0.21)
    P["spine"] = (lean, 0, 3 * math.sin(u * 0.3))
    P["chest"] = (lean * 0.4, 0, 0)
    P["neck"] = (-3, -7, 0)
    P["head"] = (-5, -11, 0)
    P["hip_z"] = -0.03
    for tag in (TAGS if six else ("",)):
        for side in "LR":
            P.update(sp_arm_pose([(0, "grapple")], 0, tag, side))
            P.update(fingers(side, **HANDS["grip" if tag in ("", "2") else "open"], tag=tag))
    return P


# ------------------------------------------------------------------ Spider-Man
def sp_a(f):
    P = sp_grapple(f)
    kk = [(0, "grapple"), (84, "grapple"), (88, "ready"), (c["first"], "shove"), (RA[1], "shove")]
    for tag in TAGS:
        for side in "LR":
            P.update(sp_arm_pose(kk, f, tag, side))
            P.update(fingers(side, **HANDS["grip" if (tag in ("", "2") and f < c["first"]) else "open"], tag=tag))
    push = keyed([(0, 0), (60, 0), (c["kill"] - 1, -0.06), (c["first"] - 5, -0.08), (c["first"], 0.12), (RA[1], 0.08)], f, back)
    P["root"] = (SPA[0] + 0.06 * math.sin(f * 0.21) + push, SPA[1], 0, 90)
    lean = keyed([(0, -10), (30, -14), (60, -8), (c["kill"], -18), (c["first"] - 5, -6), (c["first"], 16), (RA[1], 10)], f, back)
    P["spine"] = (lean, 0, 3 * math.sin(f * 0.3))
    P["chest"] = (lean * 0.4, 0, 0)
    away = keyed([(0, -18), (40, -26), (70, -20), (c["kill"], -34), (c["first"] - 3, 0), (RA[1], 0)], f, back)  # turned from the fangs, toward us
    tip = keyed([(0, -8), (c["kill"] - 3, -8), (c["kill"], -20), (c["first"] - 5, -2), (c["first"], 6)], f, back)
    P["neck"] = (tip * 0.4, away * 0.4, 0)
    P["head"] = (tip * 0.6, away * 0.6, 0)
    P["hip_z"] = keyed([(0, -0.03), (c["first"] - 7, -0.03), (c["first"] - 3, -0.09), (c["first"] + 1, 0.0)], f, back)
    return P


def sp_d(f):
    run = (c["lizard2"] + 6, c["bite"] + 16)
    if f < run[0]:
        P = stand(sp, SPE0, 90)
    elif f <= run[1]:
        w = walk(sp, [(run[0], SPE0), (run[1], SPE)], f, stride=0.95, lift=0.07)
        P = {**w, **walk_body(w, amp=40, lean=14, tag_sets=TAGS)}
        for tag in ("2", "3"):
            for side in "LR":
                ua = P[f"upperarm{tag}.{side}"]
                P[f"upperarm{tag}.{side}"] = (ua[0] * 0.8, ua[1], ua[2] - (1 if side == "L" else -1) * (30 if tag == "2" else 16))
        return P
    elif f >= c["bit"] + 30:
        P = turn(sp, SPE, yaw_to(SPE, MBE), yaw_to(SPE, LZE), c["bit"] + 30, c["bit"] + 44, f)
    else:
        P = stand(sp, SPE, yaw_to(SPE, MBE))
    yank = c["bit"] + 24
    kk = [(0, "ready"), (yank - 6, "ready"), (yank - 2, "pull"), (yank + 6, "pull"), (yank + 14, "ready"), (c["mind"], "ready"), (c["mind"] + 10, "rest")]
    for tag in TAGS:
        for side in "LR":
            P.update(sp_arm_pose(kk, f, tag, side))
            P.update(fingers(side, **HANDS["grip" if yank - 2 <= f <= yank + 6 else "relax"], tag=tag))
    P["spine"] = (keyed([(run[1], 10), (yank - 2, 14), (yank + 4, -12), (yank + 14, 4), (c["mind"], 0)], f, back), 0, 0)
    P["hip_z"] = keyed([(run[1], -0.05), (yank, -0.07), (yank + 10, 0.0)], f, back)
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
    lock = c["arms2"]
    if f >= lock - 2:
        return sp_grapple(f, t0=c["end"]) | sp_g_arms(f)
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
    if f < c["first"]:
        P = mb_lunge(f)
        lunge = pulse(f, c["kill"], 4, 2, 6)
        P["root"] = (P["root"][0] - 0.1 * lunge, P["root"][1], 0, -90)
        P["spine"] = (P["spine"][0] + 10 * lunge, 0, P["spine"][2])
        P["neck"] = (6 + 16 * lunge, P["neck"][1], 0)
        P["head"] = (-14 + 12 * lunge, 0, P["head"][2])
        return P
    t = clamp((f - c["first"]) / 12)
    x = MBA[0] + 1.3 * back(t, 0.8)
    P = stand(mb, (x, MBA[1] + 0.2 * t), -90, step=0.28)
    P["hip_z"] = -0.6 * ease(clamp((f - c["first"] - 4) / 9))
    P["spine"] = (lerp(24, -22, ease(t)) + 26 * ease(clamp((f - c["first"] - 9) / 6)), 0, 0)
    P["head"] = (-20 * ease(t), 0, 0)
    up = keyed([(c["first"], 0), (c["first"] + 3, 1), (c["first"] + 9, 0)], f, back)
    for side in "LR":
        P.update(arm(side, lerp(-30, 120, up), lerp(30, 40, up), 0, lerp(10, 30, up), 0))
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


def mb_d(f):
    rise = (c["washed"], c["washed"] + 26)
    lunge = (c["attacked"] - 6, c["attacked"] + 9)
    yaw0 = yaw_to(MBD, CND)
    if f < rise[0]:
        hu = keyed([(c["vampire"] - 4, 0.0), (c["vampire"] + 3, 1.0)], f, back)
        P = mb_crouch(MBD, yaw0, 1.0, hu)
        for side, ph in (("L", 0), ("R", 2)):  # the surf drags at him: he claws at the sand
            if f > c["vampire"] - 20:
                P[f"hand.{side}"] = (P[f"hand.{side}"][0] - 18 * max(0, math.sin((f - c["vampire"]) * 0.35 + ph)), 0, 0)
        return P
    if f < lunge[0]:
        k = 1 - ease(clamp((f - rise[0]) / (rise[1] - rise[0])))
        P = mb_crouch(MBD, yaw0, k, 1.0 - 0.6 * (1 - k))
        if k < 0.3:  # standing: arms rising, claws out, toward Connors
            up = ease(clamp((f - rise[1] + 8) / 10))
            for side in "LR":
                P.update(arm(side, lerp(4, 40, up), lerp(10, 30, up), 0, lerp(14, 60, up), -20 * up))
                P.update(fingers(side, **HANDS["claw"]))
        return P
    if f < c["lizard2"] + 3:
        if f <= lunge[1]:
            w = walk(mb, [(lunge[0], MBD), (lunge[1], MBL)], f, stride=0.85, lift=0.06)
            P = {**w, **walk_body(w, arms=False, lean=22)}
        else:
            P = stand(mb, MBL, yaw_to(MBL, CNF), step=0.2)
            P["spine"] = (26 + 3 * math.sin(f * 0.2), 0, 0)
        for side in "LR":
            P.update(arm(side, 120, 30, 0, 50, -20))
            P.update(fingers(side, **HANDS["claw"]))
        P["head"] = (-10, 0, 4 * math.sin(f * 0.15))
        return P
    # the Lizard rears up: Morbius backs off, then they grapple; the bite; yanked off into the surf
    yank = c["bit"] + 24
    if f < c["bite"] - 6:
        t = ease(clamp((f - c["lizard2"] - 3) / 12))
        at = (lerp(MBL[0], MBE[0], t), lerp(MBL[1], MBE[1], t))
        P = stand(mb, at, yaw_to(at, LZE), step=-0.2)
        P["spine"] = (lerp(26, -10, t), 0, 0)
        for side in "LR":
            P.update(arm(side, lerp(120, 60, t), 30, 0, 50, -10))
            P.update(fingers(side, **HANDS["claw"]))
        return P
    if f < yank:
        P = stand(mb, MBE, yaw_to(MBE, LZE), step=0.25)
        bite = keyed([(c["bit"] - 6, 0), (c["bit"], 1), (yank - 4, 1), (yank, 0.4)], f, back)
        P["spine"] = (12 + 14 * bite, 0, 0)
        P["neck"] = (8 + 24 * bite, 16 * bite, 0)
        P["head"] = (-6 + 10 * bite, 18 * bite, 0)
        for side in "LR":
            P.update(arm(side, 58, 4, 0, 52, 0))
            P.update(fingers(side, **HANDS["grip"]))
        return P
    t = clamp((f - yank) / 14)
    at = (lerp(MBE[0], MBT[0], back(t, 0.6)), lerp(MBE[1], MBT[1], back(t, 0.6)))
    P = mb_crouch(at, yaw_to(MBE, LZE), ease(clamp((f - yank - 6) / 8)), 0.3)
    if t < 0.6:
        for side in "LR":
            P.update(arm(side, 110, 40, 0, 30, 0))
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
    return mb_lunge(f, t0=c["end"])


def mb_pose(f):
    return mb_a(f) if f <= RA[1] else mb_d(f) if f <= RD[1] else mb_g(f)


def mb_face(f):
    if f <= RA[1]:
        mouth = step([(0, "grin"), (c["kill"] - 10, "shout"), (c["kill"], "grit"), (c["first"], "open"), (c["first"] + 10, "grit")], f)
        mb.act(f, mood="wide" if c["first"] <= f < c["first"] + 10 else "angry", mouth=mouth, blink=blinks(f, 7))
    elif f <= RD[1]:
        mouth = step([(0, "grit"), (c["vampire"], "grin"), (c["attacked"] - 4, "shout"), (c["attacked"] + 14, "grin"), (c["lizard2"], "open"), (c["bit"] - 6, "shout"), (c["bit"], "grit"), (c["bit"] + 24, "open"), (c["bit"] + 40, "grit")], f)
        mood = step([(0, "angry"), (c["lizard2"], "wide"), (c["bite"] - 6, "angry")], f)
        mb.act(f, mood=mood, mouth=mouth, blink=0.0 if f < c["vampire"] else blinks(f, 7))
    else:
        mouth = step([(0, "grit"), (c["vampire2"], "grin"), (c["six2"] - 2, "shout"), (c["arms2"], "grin")], f)
        mb.act(f, mood="angry", mouth=mouth, blink=blinks(f, 7))


# ------------------------------------------------------------------ Connors (shot d, until he melts into the Lizard)
def cn_pose(f):
    walk_in = (c["vampire"] - 14, c["attacked"] - 6)
    fall = (c["attacked"] + 2, c["attacked"] + 16)
    if f < walk_in[0]:
        return stand(cn, CN0, yaw_to(CN0, CND))
    if f <= walk_in[1]:
        w = walk(cn, [(walk_in[0], CN0), (walk_in[1], CND)], f, stride=0.62)
        P = {**w, **walk_body(w, amp=20, lean=6)}
        P.update(fingers("L", **HANDS["relax"]))
        return P
    if f < fall[0]:
        P = stand(cn, CND, yaw_to(CND, MBD))
        P.update(arm("L", 30, 20, 0, 60, 0))  # a hand half up: what is that
        P.update(fingers("L", **HANDS["open"]))
        P["spine"] = (-6, 0, 0)
        return P
    t = ease(clamp((f - fall[0]) / (fall[1] - fall[0])))
    at = (lerp(CND[0], CNF[0], t), lerp(CND[1], CNF[1], t))
    P = stand(cn, at, yaw_to(at, MBL), wide=1.25)
    P["hip_z"] = -0.1 * t - 0.12 * ease(clamp((f - c["went"] + 14) / 12))
    curl = ease(clamp((f - c["went"] + 14) / 12))
    shake = 3 * math.sin(f * 2.3) * curl
    P["spine"] = (lerp(-14 * t, 50, curl) + shake, 0, shake)
    P["neck"] = (lerp(0, 12, curl), 0, 0)
    P["head"] = (lerp(-10 * t, 22, curl), shake * 2, 0)
    P.update(arm("L", lerp(110, 150, curl), lerp(10, 30, curl), 0, lerp(70, 128, curl), 0))  # shielding, then clutching his head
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
    mouth = step([(0, "shout"), (c["lizard2"] + 22, "grit"), (c["bite"], "shout"), (c["bite"] + 10, "grit"), (c["bit"], "shout"), (c["bit"] + 20, "grit"), (c["mind"], None)], f)
    return mood, 0.0, mouth


def lz_pose(f):
    rise = (c["lizard2"], c["lizard2"] + 12)
    stepin = (c["bite"] - 6, c["bite"] + 6)
    yank = c["bit"] + 24
    if f < stepin[0]:
        t = ease(clamp((f - rise[0]) / (rise[1] - rise[0])))
        P = stand(lz, CNF, yaw_to(CNF, MBL), wide=1.2)
        P["hip_z"] = lerp(-0.22, 0.0, t)
        P["spine"] = (lerp(50, -14, back(t, 1.0)), 0, 0)
        P["neck"] = (lerp(12, -8, t), 0, 0)
        P["head"] = (lerp(22, -16, t), 0, 0)
        for side in "LR":
            P.update(arm(side, lerp(60, 22, t), lerp(14, 78, t), 0, lerp(80, 30, t), 0))
            P.update(fingers(side, **HANDS["claw"]))
    elif f <= stepin[1]:
        w = walk(lz, [(stepin[0], CNF), (stepin[1], LZE)], f, stride=0.75)
        P = {**w, **walk_body(w, arms=False, lean=10)}
        for side in "LR":
            P.update(arm(side, 70, 30, 0, 40, 0))
            P.update(fingers(side, **HANDS["claw"]))
    else:
        if f < c["somehow"] - 4:
            P = stand(lz, LZE, yaw_to(LZE, MBE), step=0.2)
        else:
            t = ease(clamp((f - c["somehow"] + 4) / 10))
            at = ahead(LZE, yaw_to(LZE, MBE), -0.35 * t)
            P = stand(lz, at, yaw_to(LZE, MBE) - 12 * t, step=0.2)
        bitten = keyed([(c["bit"] - 2, 0), (c["bit"] + 3, 1), (yank, 1), (yank + 10, 0.3), (c["mind"], 0)], f, back)
        sway = 4 * math.sin(f * 0.4) * ease(clamp((f - c["somehow"] + 4) / 8)) * (1 - ease(clamp((f - c["mind"]) / 10)))
        P["spine"] = (10 - 22 * bitten + sway, 0, sway)
        P["neck"] = (-14 * bitten, 0, 0)
        P["head"] = (-12 * bitten + keyed([(c["mind"], 0), (c["back"], 18)], f, ease),
                     keyed([(c["somehow"], 0), (c["somehow"] + 5, 14), (c["somehow"] + 10, -12), (c["somehow"] + 16, 0), (c["back"], -20)], f, back),
                     keyed([(c["mind"], 0), (c["mind"] + 6, 12), (c["back"], 4)], f, back))
        if f < yank:
            for side in "LR":
                P.update(arm(side, 82, 20, 0, 18, -10))
                P.update(fingers(side, **HANDS["grip"]))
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
bake(lz, lz_pose, lz_face, [RD])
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


OPEN = ((-0.9, -1.6, 1.3), (-0.05, 1.5, 1.55), 21)  # frame 0 and the last frame (the loop)
GA = (-1.5, -0.6, 2.4)  # up over them: the moon, the two of them below the frame
GG = (-1.3, -1.9, 1.3)
CLAW = tuple(bone_world(lz, "f1b.R", c["back"] + 6))  # where his raised claw is (from the baked pose)
SHOTS = [
    # a: both of them, Morbius' fangs at the mask, six arms holding him off; drifting round; in on "kill"; back for
    # the shove; then a quick lift to the moon (the dissolve into the night he drank the formula)
    [(RA[0],) + OPEN, (40, (-1.15, -1.3, 1.34), (0.0, 1.5, 1.58), 22),
     (c["kill"] - 6, (-1.3, -0.95, 1.4), (0.05, 1.5, 1.62), 23), (c["kill"] + 1, (-0.95, -0.45, 1.52), (0.2, 1.5, 1.68), 27),
     (c["first"] - 3, (-1.05, -0.6, 1.5), (0.25, 1.5, 1.66), 26), (c["first"] + 5, (-1.6, -0.5, 1.3), (0.8, 1.7, 1.25), 22),
     (RA[1] - FADE, GA, to_moon(GA), 24), (RA[1] + 1, GA, to_moon(GA), 24.5)],  # on the moon through the dissolve
    # d1: on the sand at his level, the surf sliding round him; closer as the head comes up; rising with him
    [(RD[0], (0.2, -1.2, 1.5), (0.9, 1.8, 4.6), 21), (RD[0] + FADE, (0.25, -1.1, 1.3), (1.0, 2.0, 3.9), 21),  # the night sky (dissolve)
     (c["morbius"] + 16, (0.45, -0.7, 0.32), (1.55, 2.7, 0.5), 21), (c["vampire"] - 6, (0.8, 0.2, 0.34), (1.55, 2.7, 0.62), 25),
     (c["vampire"] + 8, (0.75, 0.25, 0.4), (1.55, 2.7, 0.8), 26), (c["washed"] + 20, (0.75, 0.25, 1.05), (1.5, 2.6, 1.55), 24),
     (c["attacked"] - 7, (0.2, -0.4, 1.2), (1.1, 2.0, 1.45), 22)],
    # d2: wide from up the beach: Connors, the lunge, the fall
    [(c["attacked"] - 6, (-2.7, -2.7, 1.55), (0.45, 1.3, 1.0), 22), (c["went"] - 14, (-2.2, -2.1, 1.35), (0.1, 0.9, 0.85), 24),
     (c["went"] - 1, (-1.9, -1.8, 1.25), (-0.2, 0.6, 0.8), 25)],
    # d3: low beside Morbius: Connors curls up and the Lizard rears up at us, the house lights on the dune behind
    [(c["went"], (1.35, 0.85, 0.5), (-0.55, 0.2, 0.7), 22), (c["lizard2"] - 2, (1.3, 0.95, 0.46), (-0.55, 0.2, 0.85), 22),
     (c["lizard2"] + 12, (1.45, 1.05, 0.42), (-0.5, 0.25, 1.85), 19), (c["bite"] - 6, (1.7, 0.6, 0.6), (-0.4, 0.4, 1.6), 20)],
    # e1: side on to the grapple (the Lizard left, Morbius right); Spider-Man runs in behind; the bite; the yank
    [(c["bite"] - 5, (1.9, -0.9, 1.5), (0.35, 1.1, 1.6), 22), (c["bit"] - 4, (1.5, -0.6, 1.6), (0.35, 1.15, 1.75), 26),
     (c["bit"] + 10, (1.35, -0.4, 1.65), (0.4, 1.2, 1.75), 28), (c["bit"] + 30, (2.7, -0.3, 1.5), (1.6, 2.1, 1.0), 22),
     (c["somehow"] - 6, (1.2, -0.9, 1.5), (0.0, 0.8, 1.6), 24)],
    # e2: from the water, his face: staggered, the eyes clear; he lifts his claw between us and his eyes
    [(c["somehow"] - 5, (1.25, 2.65, 1.75), (-0.15, 0.75, 1.85), 24), (c["mind"] - 4, (0.8, 2.25, 1.85), (-0.15, 0.75, 1.95), 30),
     (c["back"] - 2, (0.65, 2.1, 1.88), CLAW, 32), (RD[1], (0.45, 1.75, 1.86), CLAW, 36)],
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
    if f < c["bite"] - 5:
        return head(cn, CNF, 0.45)
    if f < c["somehow"] - 5:
        return head(lz, LZE, 0.8).lerp(head(mb, MBE, 0.8), 0.5)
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
