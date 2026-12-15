# v7: everyone a metre clear of the bench (the Lizard stood inside it in v6), Connors' own eyes in the Lizard's face.
# Shot f, Connors' lab at night, the lamp lit: "So the cure for Peter's arms came from the vampire's blood."
#   start   (match dissolve on the Lizard's claw) the claw again, now holding a dropper of red over a flask
#   cure    one red drop falls into the flask Spider-Man holds out
#   cureW   the liquid turns from pale blue to glowing red
#   armsC   back: the two of them at the bench, all six arms, the window and the moon between them
#   came    he drinks it, head back
#   blood   the third pair, then the second, shrink into his body; he looks at two hands; the Lizard nods
#   end     up to the moon between them (dissolve to the shore)
#   blender -b -P blender/arms/lab.py -- lab <capture> <mattes> <out> low <f0> <f1> --ph --ink --cast=blender/arms/shots/v7_lab.py
import math, os, sys
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "..", "lib"), os.path.join(HERE, ".."), HERE]
import kit
import cast_arms as A
from cast3d import arm, fingers, HANDS, stand, turn, keyed, ease, back, Animator, blinks, lerp, clamp, armkeys
from v4common import C, FADE, K, span, step, pulse, Camera, show, grow, TAGS, SP, sp_arm_pose, place, rs, yaw_to, flask, follow, toward, drink, FLASK_RIM

c = C
RF = span("f")
F0, F1 = S["f0"], S["f1"]
sc = bpy.context.scene

sp, lz = A.SpiderMan(unmasked=True), A.Lizard()  # the mask off to drink the cure
place([sp, lz], 0.0)
SPF = (0.05, 0.95)
SP_YAW, LZ_YAW = -70, 70  # face to face, both a little turned to us (the hands between them are the near ones)
LZF = [(-1.5, 1.0)]  # moved below so his dropper hangs right over the flask
DRIP = c["cure2"]  # the drop falls
TURNS = c["cureW"]  # the liquid turns red
SIP = (c["came"] - 4, c["came"] + 10)
SHRINK3, SHRINK2 = (SIP[1] + 2, SIP[1] + 10), (SIP[1] + 14, SIP[1] + 22)


# ------------------------------------------------------------------ Spider-Man
HOLD = (40, 6, 0, 62, 0)  # the flask held out over the bench edge
CHIN = (60, 4, -24, 132, 24)
LOW = (8, 12, 0, 26, 0)


def sp_pose(f):
    P = turn(sp, rs(SPF), SP_YAW, -12, SIP[0] - 15, SIP[0] + 1, f) if f > SIP[0] - 15 else stand(sp, rs(SPF), SP_YAW)  # he turns to us to drink: the flask at his lips, then the arms going, in plain sight
    P.update(armkeys([(RF[0], HOLD), (SIP[0] - 6, HOLD), (SIP[0] + 4, CHIN), (SIP[1], CHIN), (SIP[1] + 8, LOW), (SHRINK2[1] - 4, LOW), (SHRINK2[1] + 4, SP["look"][""]), (RF[1], SP["look"][""])], f, "L"))
    P.update(armkeys([(RF[0], SP["rest"][""]), (SHRINK2[1] - 4, SP["rest"][""]), (SHRINK2[1] + 4, SP["look"][""]), (RF[1], SP["look"][""])], f, "R"))
    P.update(fingers("L", **HANDS["grip"]))
    P.update(fingers("R", **(HANDS["relax"] if f < SHRINK2[1] else dict(c=0.2 + 0.4 * (0.5 + 0.5 * math.sin(f * 0.8)), s=0.6, p=0, t=0.7))))
    kk = [(RF[0], "rest"), (RF[1], "rest")]
    for tag in ("2", "3"):
        for side in "LR":
            P.update(sp_arm_pose(kk, f, tag, side))
            P.update(fingers(side, **HANDS["open"], tag=tag))
    sip = keyed([(SIP[0], 0), (SIP[0] + 6, 1), (SIP[1], 1), (SIP[1] + 8, 0)], f, ease)
    down = keyed([(RF[0], 18), (TURNS + 6, 18), (c["armsC"] - 6, 0), (SHRINK3[0], 6), (SHRINK2[1] + 2, 26), (RF[1], 24)], f, back)
    side = keyed([(SHRINK3[0], 0), (SHRINK3[0] + 4, 26), (SHRINK2[0], -26), (SHRINK2[0] + 6, 0)], f, back)  # at the arms going
    P["neck"] = ((down - 30 * sip) * 0.4, side * 0.4, 0)
    P["head"] = ((down - 30 * sip) * 0.6, side * 0.6, 0)
    P["spine"] = (-6 * sip + 1.2 * math.sin(f / 30 * 2 * math.pi * 0.3), 0, 0)
    return P


def sp_face(f):
    mood = step([(0, "neutral"), (TURNS, "wide"), (TURNS + 14, "neutral"), (SIP[0], "angry"), (SHRINK3[0], "wide"), (SHRINK2[1] + 4, "happy")], f)
    mouth = "o" if SIP[0] <= f <= SIP[1] + 4 else ("smile" if f >= SHRINK2[1] + 4 else None)
    sp.act(f, mood=mood, blink=0.0 if SIP[0] <= f <= SIP[1] else blinks(f, 3), wide=max(pulse(f, TURNS + 2), pulse(f, SHRINK3[0] + 2)), mouth=mouth)


# ------------------------------------------------------------------ the Lizard, with Connors' mind back: careful, calm
DROP = (60, 4, -16, 56, 42)  # the claw over the flask, the dropper hanging from it
LZ_REST = (8, 16, 0, 22, 0)
DRAW = (70, 10, -10, 100, 20)  # the claw drawn back to his chest first, up and clear of Spider-Man's fist


def lz_pose(f):
    at = LZF[0]
    P = stand(lz, rs(at), LZ_YAW, wide=1.1)
    P.update(armkeys([(RF[0], DROP), (TURNS + 10, DROP), (TURNS + 16, DRAW), (TURNS + 24, LZ_REST), (RF[1], LZ_REST)], f, "R"))
    P.update(armkeys([(RF[0], LZ_REST), (RF[1], LZ_REST)], f, "L"))
    P.update(fingers("R", **HANDS["grip"]))
    P.update(fingers("L", **HANDS["relax"]))
    nod = pulse(f, SHRINK2[1] + 6, 4, 4, 6)
    look = keyed([(RF[0], 14), (TURNS + 8, 14), (c["armsC"] - 6, 2), (SIP[0], 6), (RF[1], 4)], f, back)
    P["spine"] = (keyed([(RF[0], 14), (TURNS + 10, 12), (TURNS + 20, 4)], f, ease) + 1.2 * math.sin(f / 30 * 2 * math.pi * 0.27), 0, 0)
    P["neck"] = ((look + 10 * nod) * 0.4, 0, 0)
    P["head"] = ((look + 10 * nod) * 0.6, 0, keyed([(c["armsC"], 0), (c["armsC"] + 8, 8), (SIP[0], 0)], f, ease))
    P["jaw"] = (lz.jaw_open("neutral", 0.0, None), 0, 0)
    for i in range(6):
        P[f"tail{i}"] = (3 * math.sin(f * 0.08 + i * 0.5), 0, 5 * math.sin(f * 0.1) * (i + 1) / 6 + 14)
    return P


def lz_face(f):
    lz.act(f, mood="neutral", mouth=None, blink=blinks(f, 5), gaze=(0.3, -0.3) if f < c["armsC"] else (0.6, 0), human=True, marks=True)


Animator(sp).bake(F0, F1, sp_pose, sp_face)
grow(sp, ("3",), [(F0, 1.0), (SHRINK3[0], 1.0), (SHRINK3[1], 0.0)], F0, F1)
grow(sp, ("2",), [(F0, 1.0), (SHRINK2[0], 1.0), (SHRINK2[1], 0.0)], F0, F1)
show(sp, [RF], F0, F1, size=K)
show(lz, [RF], F0, F1, size=K)

# ------------------------------------------------------------------ the flask (his) and the dropper (the Lizard's)
body, liq, liq_m = flask("cure", liquid="#8FD0F0", glow=1.6)
body.scale = (K, K, K)
glow = kit.light("POINT", (0, 0, 0), "#8FD0F0", 12, size=0.05, name="cure-glow")
glow.parent = body
glow.location = (0, 0, 0.04)
drink(body, sp, "L", [(SIP[0], 0), (SIP[0] + 6, 1), (SIP[1], 1), (SIP[1] + 8, 0)], lambda f: (0, 0, 0), range(F0, F1 + 1))

glass = bpy.data.materials.get("glass") or kit.mat("dropper-glass", "#DDEEF4", rough=0.05, trans=0.9)
red = kit.emissive("blood-v4", "#C8202C", 1.2)
dropper = kit.lathe((0, 0, 0), [(0.0, 0.0), (0.003, 0.0), (0.006, 0.02), (0.006, 0.1), (0.0, 0.1)], glass, seg=12, name="dropper")
fill = kit.lathe((0, 0, 0), [(0.0, 0.004), (0.004, 0.02), (0.0045, 0.06), (0.0, 0.06)], red, seg=12, name="dropper-blood")
fill.parent = dropper
bulb = kit.ball((0, 0.11, 0), (0.012, 0.016, 0.012), kit.mat("bulb", "#7A1E22", rough=0.6), name="dropper-bulb")
bulb.parent = dropper
bulb.location = (0, 0, 0.112)
dropper.scale = (K, K, K)


def bake_lizard():
    Animator(lz).bake(F0, F1, lz_pose, lz_face)
    follow(dropper, lz, "R", range(F0, F1 + 1), lambda f: (0, 0, 0), mid=0.07)


bake_lizard()
for _ in range(4):  # step him (his turn to face Spider-Man changes with it) till the dropper hangs over the flask
    sc.frame_set(DRIP)
    tip = dropper.matrix_world.translation.copy()
    mouth = body.matrix_world @ Vector((0, 0, FLASK_RIM))
    LZF[0] = (LZF[0][0] + mouth.x - tip.x, LZF[0][1] + mouth.y - tip.y)
    bake_lizard()
sc.frame_set(DRIP)
tip = dropper.matrix_world.translation.copy()
print("V4LAB tip", tuple(round(v, 3) for v in tip), "mouth", tuple(round(v, 3) for v in mouth), "lizard at", LZF[0])

# the drop: swells at the tip, falls, is gone in the flask
drop = kit.ball((0, 0, 0), (0.008 * K,) * 3, kit.emissive("drop-v4", "#E02A32", 2.0), name="drop")
for f in range(F0, DRIP + 7):
    sc.frame_set(min(f, DRIP))
    t = dropper.matrix_world.translation.copy()
    m = body.matrix_world @ Vector((0, 0, FLASK_RIM))
    if f <= DRIP:
        drop.location, s = t - Vector((0, 0, 0.008 * K)), clamp((f - DRIP + 8) / 8)
    else:
        u = (f - DRIP) / 5
        drop.location, s = t.lerp(m, u * u), 1.0 if f < DRIP + 5 else 0.0
    drop.scale = (max(1e-4, s),) * 3
    drop.keyframe_insert("location", frame=f)
    drop.keyframe_insert("scale", frame=f)

# the cure turns: pale blue -> glowing red; then it is drunk
bsdf = liq_m.node_tree.nodes["Principled BSDF"]
for f, col, k in ((TURNS, "#8FD0F0", 1.6), (TURNS + 6, "#E8343C", 3.0)):
    for sock in ("Base Color", "Emission Color"):
        bsdf.inputs[sock].default_value = kit.hexc(col)
        bsdf.inputs[sock].keyframe_insert("default_value", frame=f)
    bsdf.inputs["Emission Strength"].default_value = k
    bsdf.inputs["Emission Strength"].keyframe_insert("default_value", frame=f)
    glow.data.color = kit.hexc(col)[:3]
    glow.data.keyframe_insert("color", frame=f)
for f, k in ((SIP[0] + 4, 1.0), (SIP[1], 0.02)):
    liq.scale = (1, 1, k)
    liq.keyframe_insert("scale", frame=f)
    glow.data.energy = 14 * k
    glow.data.keyframe_insert("energy", frame=f)

# the moon through the window: the same size in frame as the shore's, for the dissolve
moon = bpy.data.objects.get("moon")
MOONCAM = Vector((-0.6, -2.6, 3.0))
if moon:
    d = (moon.location - MOONCAM).length
    moon.scale = tuple(v * (d * 5 / 162.3 / 3.2) for v in (1, 1, 1))
MOONP = moon.location.copy() if moon else Vector((6, 90, 9))

key = bpy.data.objects.new("face-key", bpy.data.lights.new("face-key", "AREA"))
key.data.energy, key.data.size, key.data.color = 160, 3.0, kit.hexc("#FFE2C4")[:3]
kit._link(key, None)
key.parent = S["cam"]
key.location = (0.9, 0.7, 0.4)

# ------------------------------------------------------------------ the camera
sc.frame_set(RF[0])
T0 = dropper.matrix_world.translation.copy() + Vector((0, 0, 0.05 * K))
sc.frame_set(DRIP)
MOUTH = body.matrix_world @ Vector((0, 0, 0.25))
SPE = Vector((SPF[0], SPF[1], 1.72 * K))
SHOTS = [
    [(RF[0], tuple(T0 + Vector((0.25, -1.9, 0.1))), tuple(T0), 36), (DRIP - 2, tuple(T0 + Vector((0.25, -1.85, 0.0))), tuple(T0), 36),
     (DRIP + 6, tuple(MOUTH + Vector((0.25, -1.7, 0.15))), tuple(MOUTH), 38), (TURNS + 8, tuple(MOUTH + Vector((0.2, -1.5, 0.12))), tuple(MOUTH), 42),
     (c["armsC"] + 2, (-0.6, -3.35, 3.1), (-0.7, 1.15, 2.5), 21), (SIP[0] - 2, (-0.2, -2.45, 3.0), (-0.3, 1.05, 2.7), 24),
     (SIP[0] + 6, (-1.35, -1.25, 2.8), (-0.04, 0.9, 2.74), 23.5), (SIP[1], (-1.25, -1.2, 2.8), (-0.02, 0.9, 2.7), 24), (SHRINK3[0] + 4, (-0.5, -2.2, 2.8), (0.02, 0.95, 2.3), 21.5),
     (SHRINK2[1] + 4, (-0.62, -2.5, 2.95), (-0.25, 0.95, 2.4), 20),
     (RF[1] - FADE, tuple(MOONCAM), toward(MOONCAM, MOONP), 24), (RF[1], tuple(MOONCAM), toward(MOONCAM, MOONP), 24.5)],
]


def focus(f):
    if f < c["armsC"] - 6:
        return T0 if f < DRIP else MOUTH
    if f < RF[1] - FADE - 4:
        return SPE
    return MOONP


cam = Camera(S["cam"], SHOTS, focus=focus)
cam.bake([RF])
