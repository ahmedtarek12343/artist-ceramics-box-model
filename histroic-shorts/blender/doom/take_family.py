# The Doom Short, take C (lines three and four): "He married Reed Richards' wife and took over the whole family like Reed never
# existed. Her brother, the Human Torch, stood up to him once, so Doom turned him into the sun," One place (his terrace, at night),
# one take, five framings and the way out:
#   in: the close-up of his mask that take B ended on (dcommon.MASK): the same mask, and now the terrace behind it
#   1. back to the two of them: Sue walks up beside him and lays her hand on the hand he holds out ("wife")
#   2. from high in front: Johnny comes up the carpet; Doom points at the floor, and he goes down on one knee ("family"), head bowed ("never")
#   3. over Doom's shoulder at Johnny (the hook's own framing, mirrored): he lifts his head, gets up, flames on ("Torch"), thrusts a burning
#      arm at Doom ("stood up"); Doom's open hand comes up in front of us, green; a flick ("turned") and Johnny goes up into the sky
#   4. up past Doom's hood: the spark he has become swells into the sun, and it is day ("sun")
#   out: the camera goes off along the day sky; take D comes out of the same sky onto the wall
import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dcommon as D
from dcommon import C, K, breath, key
import cast_doom
import castle
import people
import world as W
from cam import F, Whip
from cast3d import Animator, arm, armkeys, blinks, clamp, ease, fingers, foot_rest, lerp, stand, walk, walk_body

MAR, WIFE, FAM, NEVER, BRO, TORCH, STOOD, ONCE, TURNED, SUN, THING = (C[k] for k in ("married", "wife", "family", "never", "brother", "torch", "stood", "once", "turned", "sun", "thing"))
A0, A1 = MAR - D.JOIN, THING + D.JOIN
F0, F1 = A0 - 2, A1 + 2
sc = D.start(A0, A1)
castle.build()
DM, SU, JN = cast_doom.doom(white_=True), people.sue(), people.johnny()
print("BUILT", round(D.time.time() - D.T0, 1), "s")
DC = (0.0, 0.6)      # Doom, at the head of his carpet, facing down it
SP = (0.95, 0.40)    # Sue, at his left hand
JP = (0.0, -1.25)    # where Johnny kneels
S0, S1 = MAR - 16, WIFE - 6       # Sue's walk
J0, J1 = FAM - 40, FAM + 2        # Johnny's walk
UP = TORCH - 26                   # he gets up
GO = TURNED                       # he leaves the ground
LIFT = lambda f: Vector((0, 0, 0.45 * ease((f - (GO - 9)) / 8))) + D.SUN_DIR * (520 * clamp((f - GO) / 18) ** 3)


# ------------------------------------------------------------------ Doom
def doom(f):
    P = stand(DM, DC, 0, wide=1.3)
    aside = K([(MAR + 5, 0), (MAR + 20, 30), (FAM - 28, 30), (FAM - 14, 0)], f)                       # to the woman at his side
    nod = K([(MAR, 0), (MAR + 20, 6), (FAM - 12, 4), (FAM + 6, 17), (BRO, 17), (BRO + 16, 7), (TURNED - 2, 5), (TURNED + 10, -16), (SUN + 8, -27)], f)  # down at the man on his knee, up at the sun he made
    tw = K([(ONCE + 4, 0), (TURNED - 5, -8), (TURNED + 3, 10), (SUN + 10, 0)], f)
    P.update(spine=(0, tw * 0.4, 0), chest=(breath(f, 1.3), tw * 0.6, 0), neck=(nod * 0.35, aside * 0.4, 0), head=(nod * 0.65, aside * 0.6, 0))
    P.update(armkeys([(MAR + 4, (6, 14, 0, 26, 0)), (MAR + 22, (30, 30, 0, 72, 0)), (BRO + 10, (30, 30, 0, 72, 0)), (BRO + 28, (4, 14, 0, 24, 0))], f, "L", fn=ease))  # the hand he holds out for hers
    P.update(armkeys([(FAM - 12, (6, 14, 0, 26, 0)), (FAM, (46, 6, 0, 16, 26)), (NEVER + 8, (44, 6, 0, 18, 26)), (BRO - 2, (6, 14, 0, 26, 0)), (ONCE + 4, (6, 14, 0, 26, 0)),  # down, at the floor: kneel
                      (ONCE + 20, (74, 20, 0, 46, -46)), (TURNED - 6, (62, 24, 0, 74, -40)), (TURNED + 3, (152, 12, 0, 10, -14)), (TURNED + 18, (146, 14, 0, 14, -10)), (SUN + 18, (16, 14, 0, 30, 0))], f, "R", fn=ease))  # ... and later open, at Johnny; back; and up
    P.update(fingers("L", c=K([(MAR + 4, 0.45), (MAR + 22, 0.12), (BRO + 6, 0.12), (BRO + 24, 0.45)], f), s=0.2, t=0.5))
    pt = K([(FAM - 12, 0), (FAM, 1), (NEVER + 8, 1), (BRO - 2, 0)], f)
    P.update(fingers("R", c=K([(FAM - 12, 0.5), (FAM, 1.0), (BRO - 2, 0.5), (ONCE + 4, 0.5), (ONCE + 20, 0.04), (SUN + 18, 0.4)], f), s=K([(ONCE + 4, 0.1), (ONCE + 20, 0.9), (SUN + 18, 0.2)], f), p=pt, t=0.5))
    return P


def doom_face(f):
    D.looks(DM, f, lid=K([(MAR, 6), (FAM, 8), (ONCE, 8), (ONCE + 12, 0), (SUN, 2)], f), down=K([(MAR, 0), (FAM + 6, 12), (BRO + 14, 4), (TURNED + 10, -14)], f))


# ------------------------------------------------------------------ Sue: comes to his side, gives him her hand, and does not look at him
def sue(f):
    w = walk(SU, [(S0, (2.3, 2.2)), (S0 + 1, (1.45, 1.5)), (S1, SP)], f, stride=0.52)
    P = {**w, **walk_body(w, amp=12, lean=2)}
    there = K([(S1 - 10, 0), (S1 + 2, 1)], f)
    P = D.mix(P, {**P, **arm("R", 34, 20, 0, 58, 55)}, there)
    off = K([(BRO - 2, 0), (BRO + 12, 1)], f)                                                           # her hand comes away when her brother gets up
    P = D.mix(P, {**P, **arm("R", 60, 14, 0, 120), **arm("L", 8, 10, 0, 34)}, off)  # (up off his hand first, then to her chest)
    P = D.mix(P, {**P, **arm("R", 34, 4, 0, 128)}, K([(BRO + 10, 0), (BRO + 22, 1)], f))
    away = K([(S1 - 4, 0), (S1 + 8, 22), (FAM - 20, 22), (FAM - 6, -4), (TURNED, -4), (TURNED + 12, 6)], f)  # away from him, then at her brother
    nod = K([(S1 - 4, 2), (S1 + 8, 15), (FAM - 20, 15), (FAM + 8, 20), (BRO, 20), (BRO + 12, 6), (TURNED, 4), (TURNED + 12, -24)], f)
    back = K([(TORCH - 3, 0), (TORCH + 8, 1)], f)                                                       # the heat: she leans away from it
    P.update(spine=(-5 * back, 0, 0), chest=(-4 * back + breath(f, 0.4), 0, 0), neck=(nod * 0.4, away * 0.4, 0), head=(nod * 0.6, away * 0.6, 0))
    P.update(fingers("R", c=0.22, s=0.1, t=0.3))
    P.update(fingers("L", c=0.5, s=0.1, t=0.3))
    return P


def sue_face(f):
    D.looks(SU, f, lid=K([(S1, 10), (S1 + 10, 26), (FAM - 6, 14), (BRO + 4, 0), (TURNED, 0)], f) + 70 * blinks(f, 3), down=K([(S1, 0), (S1 + 10, 10), (FAM, 14), (BRO + 10, 0), (TURNED + 12, -12)], f),
            brow=K([(S1, 0), (S1 + 10, 0.7), (BRO, 0.7), (BRO + 10, 1.4)], f), open=K([(BRO + 4, 0), (BRO + 12, 0.35), (TURNED, 0.35), (TURNED + 6, 0.7)], f))


# ------------------------------------------------------------------ Johnny: comes up the carpet, kneels, gets up burning, and is thrown into the sky
def johnny(f):
    w = walk(JN, [(J0, (0.25, -3.9)), (J1, JP)], f, stride=0.6)
    P = {**w, **walk_body(w, amp=14, lean=3)}
    yaw = walk(JN, [(J0, (0.25, -3.9)), (J1, JP)], J1 + 1, stride=0.6)["root"][3]
    kn = stand(JN, JP, yaw, step=-0.34)                                                                 # one knee on the carpet, a fist on the other
    kn["feet"]["R"] = foot_rest(JN, "R", JP, yaw, fwd=0.30)[:2] + (0.11, yaw, 75)
    kn.update(hip_z=-(JN.knee_z - 0.10), spine=(12, 0, 0), chest=(7, 0, 0))
    kn.update(arm("L", 55, 12, 0, 75))
    kn.update(arm("R", 5, 16, 0, 20))
    P = D.mix(P, kn, K([(J1 + 2, 0), (J1 + 20, 1), (UP, 1), (UP + 20, 0)], f))
    fire = K([(TORCH - 5, 0), (TORCH + 5, 1)], f)
    hit = K([(STOOD - 6, 0), (STOOD + 5, 1), (GO - 12, 1), (GO - 4, 0)], f)                             # a step at him, a burning arm out
    held = K([(GO - 12, 0), (GO - 3, 1)], f)                                                            # ... and Doom's power has him: arms dragged wide, head back
    wide = {**P, **arm("L", -8, 46, 0, 28), **arm("R", -8, 46, 0, 28)}
    P = D.mix(P, wide, max(fire * (1 - hit), held))
    P = D.mix(P, {**P, **arm("R", 86, 4, 0, 8), **arm("L", -24, 22, 0, 56)}, hit * (1 - held))
    x, y, z, yw = P["feet"]["L"][:4]
    P["feet"]["L"] = (x, y + 0.30 * hit, z + 0.08 * math.sin(math.pi * clamp((f - (STOOD - 6)) / 11)), yw)
    r = P["root"]
    P["root"] = (r[0], r[1] + 0.13 * hit, r[2], r[3])
    nod = K([(J0, 0), (J1, -4), (J1 + 16, -12), (NEVER - 8, -12), (NEVER + 3, 27), (BRO - 3, 27), (BRO + 7, -10), (TORCH, -6), (TORCH + 6, -16), (STOOD, -4), (GO - 12, -4), (GO - 3, -26)], f)
    lean = -7 * fire * (1 - hit) + 8 * hit * (1 - held) - 14 * held
    s, c = P.get("spine", (0, 0, 0)), P.get("chest", (0, 0, 0))
    P.update(spine=(s[0] + lean, s[1], s[2]), chest=(c[0] + lean * 0.6 + breath(f, 2.0), c[1], c[2]), neck=(nod * 0.4, 0, 0), head=(nod * 0.6, 0, 0))
    grip = K([(J0, 0.9), (TORCH - 4, 0.9), (TORCH + 5, 0.05), (STOOD - 6, 0.05), (STOOD + 4, 1.0), (GO - 12, 1.0), (GO - 3, 0.05)], f)
    P.update(fingers("R", c=grip, s=0.6 * (1 - grip), t=0.3))
    P.update(fingers("L", c=max(grip, 0.9 * hit), s=0.6 * (1 - grip), t=0.3))
    if f > GO - 10:
        d = LIFT(f)
        D.shift(P, d)
        for sd in "LR":  # off the floor his feet hang, toes down
            v = P["feet"][sd]
            P["feet"][sd] = tuple(v[:4]) + (34 * ease((f - (GO - 9)) / 8),)
    return P


def johnny_face(f):
    D.looks(JN, f, lid=K([(J0, 6), (NEVER, 30), (BRO, 30), (BRO + 8, 0)], f) + 70 * blinks(f, 11), down=K([(J0, -6), (NEVER + 3, 14), (BRO + 7, -8)], f), frown=K([(J0, 0.5), (BRO, 0.5), (BRO + 10, 1.0)], f),
            open=K([(STOOD - 4, 0), (STOOD + 4, 0.8), (ONCE + 6, 0.3), (GO - 6, 0.3), (GO - 1, 0.9)], f))


Animator(DM).bake(F0, F1, doom, doom_face)
Animator(SU).bake(F0, F1, sue, sue_face)
Animator(JN).bake(F0, F1, johnny, johnny_face)

# her hand lies ON the hand he holds out: her wrist is brought (IK) to a spot over his, found by measuring until nothing passes through
from v4common import clash
spot = DM.rig.empty("doom-offer", sum(DM.bone_pts("hand.L"), Vector()) / 2, "hand.L")
c = SU.rig.ob.pose.bones["forearm.R"].constraints.new("IK")
c.name, c.target, c.chain_count = "reach", spot, 2
for f, v in ((S1 - 8, 0.0), (WIFE, 1.0), (BRO - 2, 1.0), (BRO + 8, 0.0)):
    key(c, "influence", v, f)
sc.frame_set(WIFE + 20)
h0 = Vector(spot.location)
upv = (DM.rig.ob.matrix_world @ DM.rig.ob.pose.bones["hand.L"].matrix).to_3x3().inverted() @ Vector((0, 0, 1))  # (the world's up, as his hand sees it)
best = None
for i in range(11):
    spot.location = h0 + upv * (0.03 + 0.012 * i)
    n = sum(clash([DM, SU], [WIFE, WIFE + 40, BRO - 6], log="FIT").values())
    best = min(best or (n, i), (n, i))
    if n == 0:
        break
for f, up_ in ((S1 - 8, 0.14), (WIFE, 0.0), (BRO - 2, 0.0), (BRO + 8, 0.14)):  # (her hand comes down onto his, and goes up off it: never through it)
    spot.location = h0 + upv * (0.03 + 0.012 * best[1] + up_)
    spot.keyframe_insert("location", frame=f)
print("HAND her wrist", round(0.03 + 0.012 * best[1], 3), "m over his hand, hits left:", best[0])

# ------------------------------------------------------------------ fire, his power, the sun, the day
bp = lambda b, t=0.5: (lambda a, z: a.lerp(z, t))(*JN.bone_pts(b))
flick = D.fire_on(JN, [("head", bp("head", 0.9), 0.11, 0.42), ("chest", bp("chest", 0.8) + Vector((0.17, 0.02, 0.06)), 0.10, 0.40), ("chest", bp("chest", 0.8) + Vector((-0.17, 0.02, 0.06)), 0.10, 0.44),
                       ("chest", bp("chest", 0.4) + Vector((0, 0.11, 0)), 0.13, 0.55), ("forearm.L", bp("forearm.L"), 0.07, 0.30), ("forearm.R", bp("forearm.R"), 0.07, 0.30),
                       ("hand.L", bp("hand.L"), 0.06, 0.26), ("hand.R", bp("hand.R"), 0.06, 0.26), ("thigh.L", bp("thigh.L", 0.3) + Vector((0.08, 0.03, 0)), 0.08, 0.34), ("thigh.R", bp("thigh.R", 0.3) + Vector((-0.08, 0.03, 0)), 0.08, 0.34),
                       ("shin.L", bp("shin.L") + Vector((0.03, 0.05, 0)), 0.06, 0.26), ("shin.R", bp("shin.R") + Vector((-0.03, 0.05, 0)), 0.06, 0.26)])
glow = D.burn(JN, "#FF5208", lambda n: not any(k in n for k in ("eye", "lid", "brow", "flame")))
heat, power = D.lamp("torch-light", "#FF8A32", 0.25), D.lamp("doom-power", "#38FF6A")
hand_mid = sum(DM.bone_pts("hand.R"), Vector()) / 2
day = D.daylight()
fk = bpy.data.objects["fire-key"]
fk.rotation_euler = (Vector((0.25, 0.1, 1.4)) - fk.location).to_track_quat("-Z", "Y").to_euler()
D.snow(F0, F1)
D.cloth(DM, F0, F1)
for f in range(F0, F1 + 1):
    sc.frame_set(f)
    on = K([(TORCH - 5, 0), (TORCH + 4, 1.15), (TORCH + 10, 1.0), (GO - 2, 1.0), (GO + 4, 1.7)], f)
    flick(f, on)
    glow(f, 0.38 * min(on, 1.0))
    ch = D.rest(JN, "chest", bp("chest"))
    heat.location = ch + Vector((0, 1.0, 0.25))  # (on Doom's side of him: it is Doom the fire lights)
    heat.keyframe_insert("location", frame=f)
    key(heat.data, "energy", 170 * min(on, 1.0) * (1 + 0.12 * math.sin(f * 1.7)) * (1 - clamp((f - GO) / 8)), f)
    h = D.rest(DM, "hand.R", hand_mid)
    power.location = h + (ch - h).normalized() * 0.08
    power.keyframe_insert("location", frame=f)
    key(power.data, "energy", K([(ONCE + 6, 0), (ONCE + 20, 18), (TURNED - 5, 26), (TURNED + 2, 60), (TURNED + 16, 0)], f), f)
    # the ball of fire he goes up in is the sun: it is on him as he leaves, and it stops where the sun stands
    u = clamp((f - (SUN - 5)) / 12)
    dist = (ch - Vector((0, 0, 1.2))).dot(D.SUN_DIR) if f < SUN - 5 else lerp(LIFT(SUN - 5).dot(D.SUN_DIR), 900, 1 - (1 - u) ** 2)
    at = ch if f < SUN - 5 else Vector((JP[0], JP[1], 1.4)) + D.SUN_DIR * dist
    D.sun_at(day.sun, f, at, 0.5 * K([(GO - 3, 0), (GO + 2, 1)], f) + (0.02 + 0.021 * K([(SUN - 5, 0), (SUN + 1, 1.25), (SUN + 9, 1)], f)) * max(dist, 0))
    day(f, K([(SUN - 6, 0), (SUN + 12, 1)], f), fire=2400)

# ------------------------------------------------------------------ the camera
cam = D.camera()
mp, ml = D.mask_cam(DM, MAR)
sc.frame_set(TORCH + 10)
jh = D.centre("johnny-head")
dh = Vector((DC[0], DC[1], 1.86))
low = Vector((-0.62, 2.45, 1.0))
sky = low + (dh - low).normalized() * 0.35 + D.SUN_DIR * 6.0
off = low + Vector((-5.0, -3.2, 4.0))
Whip(cam, [
    F(A0 - 1, MAR + 4, mp, ml, D.MASK["lens"], foc=ml),                                                                                              # in: his mask
    F(MAR + 16, FAM - 16, Vector((-0.9, -2.9, 1.40)), Vector((0.46, 0.5, 1.28)), 35, vel=(0.004, 0.012, 0), via=(-0.3, 0, 0.1), foc=Vector((0.4, 0.5, 1.4))),  # 1. her hand on his
    F(FAM - 4, BRO - 8, Vector((-1.9, -3.7, 2.5)), Vector((0.12, -0.35, 1.0)), 28, vel=(0.006, 0.010, -0.004), via=(-0.5, 0, 0.5), foc=Vector((0, -0.6, 1.0))),  # 2. he kneels
    F(BRO + 6, TURNED + 1, Vector((-1.0, 1.55, 1.74)), jh + Vector((0.1, 0, -0.2)), 30, vel=(0.002, -0.004, 0), via=(-1.2, 0, 0.3), foc=jh),                 # 3. over Doom's shoulder: he burns
    F(TURNED + 13, THING - 4, low, sky, 24, vel=(0, 0.002, 0), via=(0, 0.3, 0.2), foc=dh),                                                             # 4. the sun
    F(THING + 4, A1 + 2, low, off, 24),                                                                                                                # out: along the sky
], fstop=2.8, shakes=[(TURNED + 1, 0.5)]).bake(A0, A1)
H = r"^(palm|glove|f\d+[ab]|t[ab])\.[LR]$"
D.finish([DM, SU, JN], [(DM, H, D.DOOM_SELF), (SU, H, D.PEOPLE_SELF), (JN, H, D.PEOPLE_SELF)])
