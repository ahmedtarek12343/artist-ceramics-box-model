# The Doom Short, take E (lines six and seven): "Even Doctor Strange didn't make it, and he was on Doom's side. I keep trying to think
# of who's supposed to beat him in the next Avengers movie, and honestly, I've got nobody." One place (his terrace, by day, and the day
# ends), one take:
#   in: the close-up of his mask that take D ended on (dcommon.MASK): the same mask, and the terrace behind it
#   1. back to the two of them: Strange at his right hand, loyal. Doom's hand comes up at him without a look ("didn't make it"): Strange
#      comes apart from the floor up, and his cloak, with nobody in it, drops in a heap
#   2. from the floor by the cloak, up at Doom: he looks down at it ("on Doom's side")
#   3. from low in front, going back before him: he walks down his carpet, looking left and right for somebody; the sun is going down
#   4. close, from low in front of him, where he stops: the sun's light goes off him, the moon comes up behind him, the fires catch; he
#      looks right, then left ("honestly")
#   5. round behind his shoulder, where the film began, and nobody is standing there ("nobody")
#   out: the last frame is the first frame of the hook without Thanos in it, so the Short loops on a cut
import json
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dcommon as D
from dcommon import AX, C, K, PD, YD, breath, key
import cast_doom
import castle
import people
import world as W
from cam import F, Whip
from cast3d import Animator, arm, armkeys, blinks, clamp, ease, fingers, lerp, stand, walk, walk_body

EVEN, STR, MAKE, SIDE, THINK, SUPP, AVEN, HON, NOB, END = (C[k] for k in ("even", "strange", "make", "side", "think", "supposed", "avengers", "honestly", "nobody", "end"))
JD = D.MK["J_DE"]
A0, A1 = JD - D.JOIN, END
F0, F1 = A0 - 2, A1 + 2
sc = D.start(A0, A1)
castle.build()
DM, ST = cast_doom.doom(white_=True), people.strange()
print("BUILT", round(D.time.time() - D.T0, 1), "s")
DC = (0.0, 0.6)       # Doom, where take C left him
SP = (-0.98, 0.80)    # Strange, at his right hand, half a step behind
GONE0, GONE1 = MAKE + 8, MAKE + 30   # he comes apart
W0, W1 = THINK + 6, HON - 16         # Doom's walk down the carpet
HOME = HON - 2                       # he stands as the hook found him
# the hook's first frame (read from out/doom/test3/hook.blend): its camera, and where the fire's light points
H0 = json.load(open(os.path.join(D.OUT, "..", "a", "hook0.json")))  # (hook.py writes it: build the hook into <out>/../a first)
CAM0, DIR0, FOC0, FIRE0, LENS0 = Vector(H0["pos"]), Vector(H0["dir"]).normalized(), H0["foc"], tuple(H0["fire"]), H0["lens"]


# ------------------------------------------------------------------ Doom
def doom(f):
    w = walk(DM, [(W0, DC), (W0 + 1, (0.57, -1.4)), (W1, (PD.x, PD.y))], f, stride=0.62, lift=0.04, bob=0.014)
    P = {**w, **walk_body(w, amp=7, lean=1.5)}
    if f < W0:
        P["root"] = (DC[0], DC[1], 0, 0)
        P["feet"] = stand(DM, DC, 0, wide=1.3)["feet"]
    home = stand(DM, (PD.x, PD.y), YD, wide=1.45, step=-0.14)   # (hook.py, frame 0)
    k = K([(W1 + 1, 0), (HOME, 1)], f)
    if k > 0:
        for sd, (a, b) in (("L", (W1 + 1, W1 + 8)), ("R", (W1 + 7, HOME))):  # one foot, then the other, lifted to where it belongs
            u = clamp((f - a) / (b - a))
            p, q = P["feet"][sd], home["feet"][sd]
            P["feet"][sd] = tuple(lerp(p[i], q[i], ease(u)) for i in range(3)) + (lerp(p[3], q[3], ease(u)),)
            P["feet"][sd] = P["feet"][sd][:2] + (P["feet"][sd][2] + 0.05 * math.sin(math.pi * u),) + P["feet"][sd][3:]
        P["root"] = tuple(lerp(P["root"][i], home["root"][i], k) for i in range(4))
    cast = K([(MAKE - 12, 0), (MAKE + 2, 1), (GONE1 + 2, 1), (SIDE - 6, 0)], f)                           # his right hand, open, at the man beside him
    look = K([(SIDE - 12, 0), (SIDE, 1), (THINK - 2, 1), (W0 + 6, 0)], f)                                 # down at the cloak
    seek = K([(W0 + 8, 0), (W0 + 24, -26), (W0 + 38, -26), (W0 + 54, 24), (W0 + 66, 24), (W1 - 4, 0), (HON - 12, 0), (HON, -24), (HON + 18, -24), (NOB - 4, 24)], f)  # right, left: nobody; and at the end, away
    nod = K([(EVEN, 0), (SIDE - 12, 0), (SIDE, 20), (THINK - 2, 20), (W0 + 6, 2), (W1, 0), (HON + 12, 0), (NOB - 6, 5)], f)
    P.update(neck=(nod * 0.35, (seek - 34 * look) * 0.4, 0), head=(nod * 0.65, (seek - 34 * look) * 0.6, 0))
    s, c = P.get("spine", (0, 0, 0)), P.get("chest", (0, 0, 0))
    P.update(spine=tuple(v * (1 - k) for v in s), chest=(c[0] * (1 - k) + breath(f - END, 1.3), c[1] * (1 - k), c[2] * (1 - k)))
    rest = {**arm("L", 2, 12, 0, 22), **arm("R", 0, 12, 0, 24)}                                           # (hook.py, frame 0)
    still = 1 - K([(W0 - 2, 0), (W0 + 10, 1), (W1 - 6, 1), (HOME, 0)], f)                                 # his arms hang still unless he walks
    P = D.mix(P, {**P, **rest}, still)
    P = D.mix(P, {**P, **arm("R", 52, 34, 0, 34, -52)}, cast)
    P.update(fingers("L", c=0.45, s=0.15, t=0.6))
    P.update(fingers("R", c=lerp(0.9, 0.05, cast), s=0.9 * cast, t=lerp(0.1, 0.7, cast)))
    return P


def doom_face(f):
    D.looks(DM, f, lid=K([(EVEN, 6), (MAKE, 10), (SIDE, 8), (W0, 4), (END, 4)], f), down=K([(EVEN, 0), (SIDE - 10, 0), (SIDE, 16), (W0 + 4, 0), (NOB - 12, 0), (END - 8, -24), (END, -24)], f))


# ------------------------------------------------------------------ Strange: at his side, bows his head to him, sees the hand, and is gone
def strange(f):
    P = stand(ST, SP, 14, wide=1.1)
    fear = K([(MAKE - 6, 0), (MAKE + 4, 1)], f)
    bow = K([(STR - 8, 0), (STR + 4, 1), (MAKE - 10, 1), (MAKE - 2, 0)], f)
    turn = K([(EVEN, 8), (STR - 6, 22), (MAKE - 8, 22), (MAKE + 2, 34)], f)                                # to Doom, then to the hand
    P["root"] = (SP[0] - 0.10 * fear, SP[1] + 0.06 * fear, 0, 14)
    P.update(spine=(4 * bow - 7 * fear, 0, 0), chest=(3 * bow - 6 * fear + breath(f, 0.5), 0, 0), neck=((10 * bow - 4 * fear) * 0.4, turn * 0.4, 0), head=((10 * bow - 4 * fear) * 0.6, turn * 0.6, 0))
    for sd in "LR":                                                                                       # his hands folded low, then up between him and it
        P.update(armkeys([(EVEN, (14, 6, 0, 58, 0)), (MAKE - 6, (14, 6, 0, 58, 0)), (MAKE + 6, (46, 22, 0, 88, -30)), (GONE1, (40, 26, 0, 80, -30))], f, sd, fn=ease))
        P.update(fingers(sd, c=K([(MAKE - 6, 0.5), (MAKE + 6, 0.05)], f), s=K([(MAKE - 6, 0.1), (MAKE + 6, 0.9)], f), t=0.5))
    return P


def strange_face(f):
    D.looks(ST, f, lid=K([(EVEN, 10), (MAKE - 6, 10), (MAKE + 2, -6)], f) + 70 * blinks(f, 5), down=K([(STR - 8, 0), (STR + 4, 10), (MAKE - 6, 4)], f), side=-10,
            brow=K([(MAKE - 6, 0), (MAKE + 3, 1.6)], f), open=K([(MAKE - 2, 0), (MAKE + 5, 0.6)], f))


Animator(DM).bake(F0, F1, doom, doom_face)
Animator(ST).bake(F0, F1, strange, strange_face)

# ------------------------------------------------------------------ his power, Strange going, the cloak; the day ending; the hook's night
power = D.lamp("doom-power", "#38FF6A")
hand_mid = sum(DM.bone_pts("hand.R"), Vector()) / 2
level = D.dissolve(ST, "#38FF6A", lambda n: "cloak" not in n)
cloak = bpy.data.objects["strange-cloak"]
day = D.daylight()
fk = bpy.data.objects["fire-key"]
fk.rotation_euler = FIRE0
D.snow(F0, F1)
D.cloth(DM, F0, F1, extra=[("strange-cloak", ST, "hips", (0, 0.24, 0.5), 0.26, 1.2)])
AZ0, AZ1 = math.atan2(D.SUN_DIR.x, -D.SUN_DIR.y), math.atan2(DIR0.x, -DIR0.y) - math.radians(4)
for f in range(F0, F1 + 1):
    sc.frame_set(f)
    h = D.rest(DM, "hand.R", hand_mid)
    power.location = h + Vector((-0.08, -0.04, 0))
    power.keyframe_insert("location", frame=f)
    key(power.data, "energy", K([(MAKE - 10, 0), (MAKE + 2, 13), (GONE1, 13), (GONE1 + 10, 0)], f), f)
    level(f, lerp(-0.4, ST.H + 0.5, clamp((f - GONE0) / (GONE1 - GONE0))))
    for kb in cloak.data.shape_keys.key_blocks:
        if kb.name == "fall":
            key(kb, "value", ease((f - (GONE0 + 8)) / 16), f)
        elif kb.name != "Basis" and f > GONE0 + 8:
            key(kb, "value", kb.value * (1 - ease((f - (GONE0 + 8)) / 8)), f)
    t = K([(W0 + 8, 1), (HON + 14, 0)], f)                       # the day ends while he walks
    g = ease((f - (W0 - 6)) / (HON + 10 - (W0 - 6)))             # the sun goes over to where Thanos stood, and down behind the world
    el, az = math.radians(lerp(48.0, -9.0, g)), lerp(AZ0, AZ1, g)
    sd = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    D.sun_at(day.sun, f, sd * 900, 37)
    day.lamp.rotation_euler = (-sd).to_track_quat("-Z", "Y").to_euler()
    day.lamp.keyframe_insert("rotation_euler", frame=f)
    day.lamp.data.color = Vector((1.0, 0.886, 0.706)).lerp(Vector((1.0, 0.42, 0.16)), g)
    day.lamp.data.keyframe_insert("color", frame=f)
    day(f, t, fire=1300)

# ------------------------------------------------------------------ the camera
cam = D.camera()
mp, ml = D.mask_cam(DM, JD)
heap = Vector((SP[0], SP[1], 0.1))
near = PD + AX * 2.3 + Vector((AX.y, -AX.x, 0)) * 0.75 + Vector((0, 0, 1.12))
Whip(cam, [
    F(A0 - 1, JD + D.JOIN, mp, ml, D.MASK["lens"], foc=ml),                                                                                       # in: his mask
    F(JD + 5, MAKE + 34, Vector((0.95, -2.75, 1.42)), Vector((-0.47, 0.66, 1.34)), 35, vel=(-0.002, 0.005, 0), via=(0.3, 0, 0.1), foc=Vector((-0.5, 0.7, 1.5))),  # 1. Strange at his side, and gone
    F(SIDE - 11, THINK - 1, Vector((-2.45, 0.0, 0.55)), Vector((-0.35, 0.72, 0.92)), 20, vel=(0.002, -0.003, 0.001), via=(-0.4, -0.6, 0), foc=heap),          # 2. the cloak, and Doom over it
    F(W0 + 6, SUPP + 20, Vector((-0.45, -4.3, 0.85)), Vector((0.25, -0.7, 1.5)), 30, vel=(0, -0.012, 0), via=(0, -0.8, 0.3), foc=Vector((0.3, -0.6, 1.6))),    # 3. he comes down his carpet
    F(AVEN + 10, NOB - 8, near, Vector((PD.x, PD.y, 1.74)), 35, vel=AX * -0.008, via=(-0.6, 0, 0), foc=Vector((PD.x, PD.y, 1.8))),                          # 4. he stops; the day goes off him
    F(END - 8, A1 + 2, CAM0, CAM0 + DIR0 * 4, LENS0, foc=CAM0 + DIR0 * FOC0, via=(1.7, -0.6, 0.2)),                                                                     # the hook's first frame
], fstop=2.8).bake(A0, A1)
H = r"^(palm|glove|f\d+[ab]|t[ab])\.[LR]$"
D.finish([DM, ST], [(DM, H, D.DOOM_SELF), (ST, H, D.PEOPLE_SELF)])
