# Shot b, Peter's room at night: "Peter drank a formula to lose his powers for Gwen, but grew four more arms."
#   start      (dissolve on the moon) the moon through the window over his desk; down to him from behind his shoulder
#   drank      the glowing flask to his chin, head back; the green light goes out of it
#   powers     he looks at his free hand, flexing it: did it work
#   gwen       his head turns to her photo on the desk, the lenses soften
#   but        a cramp doubles him up toward us (a cut to the far end of the desk)
#   grew/four  a second pair of arms bursts out, then a third
#   arms       all six hands up in front of him, lenses wide (the match dissolve to the porch)
# Run through the room set:
#   blender -b -P blender/arms/room.py -- room <capture> <mattes> <out> low <f0> <f1> --ph --ink --cast=blender/arms/shots/v4_room.py
import math, os, sys
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "..", "lib"), os.path.join(HERE, ".."), HERE]
import kit
import cast_arms as A
from cast3d import arm, fingers, HANDS, stand, keyed, ease, back, Animator, turn, blinks, lerp, clamp, armkeys
from v4common import C, FADE, K, span, step, pulse, Camera, show, grow, TAGS, SP, sp_arm_pose, place, rs, match_cam, MATCH, flask, follow, toward, blend, drink

c = C
RB = span("b")
F0, F1 = S["f0"], S["f1"]

# the set's own flask (on the desk) goes: his is in his hand
for o in [o for o in bpy.data.objects if o.name.startswith(("flask", "formula"))]:
    bpy.data.objects.remove(o, do_unlink=True)

sp = A.SpiderMan(unmasked=True)  # the mask off: he drinks it (the dissolve to the porch puts the suit back on)
place([sp], 0.0)
SPB = (0.75, 0.8)  # in the room, facing his desk and the window (+Y)
AT = rs(SPB)
TURN = (c["but"], c["but"] + 12)  # the cramp doubles him up


# ------------------------------------------------------------------ Spider-Man
UP = (72, 14, 0, 100, 0)  # the flask held up before his eyes
CHIN = (60, 4, -24, 132, 24)  # to the chin, tipped
DOWN = (24, 10, 0, 60, 0)  # lowered, looking into it
LOW = (6, 12, 0, 24, 0)
HANDL = (50, 22, 40, 100, -10)  # his free hand up, palm to him
REST = (4, 12, 0, 14, 0)


def sp_pose(f):
    if f < TURN[0]:
        return pose_a(f)
    return blend(pose_a(TURN[0] - 1), pose_b(f), ease(clamp((f - TURN[0] + 1) / 6)))


def pose_a(f):
    P = stand(sp, AT, 180, step=-0.06)
    # the right hand: the flask
    if True:
        P.update(armkeys([(RB[0], UP), (c["drank"] - 2, UP), (c["drank"] + 6, CHIN), (c["formula"] + 4, CHIN), (c["formula"] + 14, DOWN), (c["powers"] - 4, DOWN), (c["powers"] + 4, LOW)], f, "R"))
        P.update(armkeys([(RB[0], REST), (c["powers"] - 2, REST), (c["powers"] + 6, HANDL), (c["gwen"] + 2, HANDL), (c["gwen"] + 10, REST)], f, "L"))
        P.update(fingers("R", **HANDS["grip"]))
        if c["powers"] + 4 <= f < c["gwen"] + 4:  # flexing: open, fist, open
            k = 0.5 + 0.5 * math.sin((f - c["powers"]) * 0.45)
            P.update(fingers("L", c=k, s=0.6 * (1 - k), t=0.3 + 0.4 * (1 - k)))
        else:
            P.update(fingers("L", **HANDS["relax"]))
        for tag in ("2", "3"):
            for side in "LR":
                P.update(sp_arm_pose([(0, "rest")], f, tag, side))
        drink = keyed([(c["drank"] - 2, 0), (c["drank"] + 6, 1), (c["formula"] + 4, 1), (c["formula"] + 12, 0)], f, ease)
        look_up = keyed([(RB[0], -8), (c["drank"] - 2, -8)], f, ease)
        down = keyed([(c["formula"] + 8, 0), (c["formula"] + 16, 16), (c["powers"], 12), (c["powers"] + 6, 8), (c["gwen"], 6), (c["gwen"] + 8, 2)], f, back)
        turn_h = keyed([(RB[0], -6), (c["drank"], -4), (c["formula"] + 12, 0), (c["powers"], 0), (c["powers"] + 6, 14), (c["gwen"], 12), (c["gwen"] + 8, -42), (TURN[0], -36)], f, back)
        tilt = keyed([(c["gwen"] + 4, 0), (c["gwen"] + 12, 10), (TURN[0], 8)], f, ease)
        head_x = look_up - 30 * drink + down
        P["neck"] = (head_x * 0.4, turn_h * 0.4, tilt * 0.3)
        P["head"] = (head_x * 0.6, turn_h * 0.6, tilt * 0.7)
        breathe = math.sin(f / 30 * 2 * math.pi * 0.3)
        P["spine"] = (-6 * drink + 1.2 * breathe + keyed([(c["gwen"] + 6, 0), (c["gwen"] + 14, 6)], f, ease), 0, 0)
        return P


CLUTCH = (16, 16, 60, 78, 0)  # pair one at his stomach (the right hand still has the flask)
CLUTCH_R = (34, 30, 25, 58, 0)  # the flask hand held out before him as he doubles over: the glass clears his body
CLUTCH_L = (36, 25, 45, 80, 0)  # his free hand clutches his stomach, on it (not in it) as he folds


def pose_b(f):
    # the cramp, the arms, the look
    P = stand(sp, AT, 180, step=-0.06)
    kk = [(TURN[0], "cramp"), (c["grew"] + 4, "cramp"), (c["grew"] + 10, "fling"), (c["four"] + 10, "fling"), (c["arms"] - 4, "look"), (RB[1], "look")]
    for tag in TAGS:
        for side in "LR":
            CL = CLUTCH_R if side == "R" else CLUTCH_L
            P.update(sp_arm_pose(kk, f, tag, side) if tag else armkeys([(TURN[0], CL), (c["four"] + 6, CL), (c["arms"] - 4, SP["look"][""]), (RB[1], SP["look"][""])], f, side))
            P.update(fingers(side, **(HANDS["grip"] if (side == "R" and tag == "") else HANDS["fist"] if f < c["grew"] + 6 else HANDS["open"]), tag=tag))
    if f >= c["arms"]:  # the hands turned over, the fingers wiggling: thirty of them
        for tag in ("2", "3"):
            for side in "LR":
                w = 0.5 + 0.5 * math.sin((f - c["arms"]) * 0.8 + (0.6 if side == "L" else 0) + (1.3 if tag == "2" else 0))
                P.update(fingers(side, c=0.15 + 0.5 * w, s=0.8 * (1 - w), t=0.7, tag=tag))
    bend = keyed([(TURN[0] - 2, 0), (TURN[0] + 4, 34), (c["grew"], 30), (c["grew"] + 6, -14), (c["four"], -8), (c["four"] + 6, -16), (c["arms"] - 4, 2), (c["arms"] + 2, 10)], f, back)
    shake = 2.5 * math.sin(f * 2.1) * keyed([(TURN[0], 0), (TURN[0] + 4, 1), (c["grew"] + 8, 1), (c["four"] + 12, 0)], f, ease)
    P["spine"] = (bend + shake, 0, shake)
    P["chest"] = (bend * 0.3, 0, 0)
    look = keyed([(TURN[0], 10), (TURN[0] + 6, 26), (c["grew"], 20), (c["grew"] + 6, -14), (c["four"] + 6, -10), (c["arms"] - 4, 18), (RB[1], 22)], f, back)
    side_look = keyed([(c["grew"] + 4, 0), (c["grew"] + 8, 30), (c["four"] + 2, -30), (c["four"] + 10, 0)], f, back)  # at the new arms: left, right
    P["neck"] = (look * 0.4, side_look * 0.4, 0)
    P["head"] = (look * 0.6, side_look * 0.6, 0)
    P["hip_z"] = P.get("hip_z", 0.0) + keyed([(TURN[0], 0), (TURN[0] + 4, -0.07), (c["grew"] + 4, -0.05), (c["grew"] + 8, 0.0)], f, back)
    return P


def sp_face(f):
    mood = step([(0, "neutral"), (c["drank"] - 2, "angry"), (c["formula"] + 10, "neutral"), (c["gwen"] + 6, "sad"), (TURN[0], "angry"), (c["grew"] + 6, "wide"), (c["four"] - 4, "angry"), (c["four"] + 6, "wide")], f)
    wide = max(pulse(f, c["grew"] + 6), pulse(f, c["four"] + 6), pulse(f, c["arms"], 3, 12, 6))
    mouth = "o" if c["drank"] - 2 <= f <= c["formula"] + 6 else ("frown" if c["gwen"] + 6 <= f < TURN[0] else None)
    sp.act(f, mood=mood, blink=0.0 if c["drank"] <= f <= c["formula"] + 8 else blinks(f, 3), wide=wide, mouth=mouth)


Animator(sp).bake(F0, F1, sp_pose, sp_face)
grow(sp, ("2",), [(F0, 0.0), (c["grew"], 0.0), (c["grew"] + 8, 1.0)], F0, F1)
grow(sp, ("3",), [(F0, 0.0), (c["four"], 0.0), (c["four"] + 8, 1.0)], F0, F1)
show(sp, [RB], F0, F1, size=K)

# ------------------------------------------------------------------ the flask in his right hand: the green goes out of it as he drinks
body, liq, liq_m = flask("formula-v4", liquid="#58E070", glow=3.0)
body.scale = (K, K, K)
glow = kit.light("POINT", (0, 0, 0), "#5BEA6E", 30, size=0.05, name="formula-glow-v4")
glow.parent = body
glow.location = (0, 0, 0.04)


def flask_rot(f):
    tip = keyed([(c["drank"] - 2, 0), (c["drank"] + 6, 70), (c["formula"] + 4, 100), (c["formula"] + 12, 0)], f, ease)
    return (tip, 0, 0)  # the neck toward his face (-Y)


drink(body, sp, "R", [(c["drank"] - 4, 0), (c["drank"] + 4, 1), (c["formula"] + 4, 1), (c["formula"] + 12, 0)], flask_rot, range(F0, F1 + 1))
for f, k in ((c["drank"] + 2, 1.0), (c["formula"] + 4, 0.02)):
    liq.scale = (1, 1, k)
    liq.keyframe_insert("scale", frame=f)
    glow.data.energy = 30 * k
    glow.data.keyframe_insert("energy", frame=f)
    liq_m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 3.0 * k
    liq_m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].keyframe_insert("default_value", frame=f)

# ------------------------------------------------------------------ the dissolve from the shore: the moon becomes the glowing flask
sc = bpy.context.scene
sc.frame_set(RB[0] + FADE)
FL0 = body.matrix_world @ Vector((0, 0, 0.05))  # the middle of the flask's bulb
CAM0 = FL0 + Vector((0.35, 2.35, 0.12))  # over the desk: the bulb as big in frame as the moon was, his lenses behind it

# lights: the night set is lit by the desk lamp alone; add the moon through the window and a soft key from our side
kit.light("AREA", (1.5, 2.75, -3.9), "#8FA6D8", 120, size=(1.4, 2.0), aim=(0.8, 2.4, -0.8), name="moon-in")
key = bpy.data.objects.new("face-key", bpy.data.lights.new("face-key", "AREA"))
key.data.energy, key.data.size, key.data.color = 90, 3.0, kit.hexc("#EBCDB0")[:3]  # warm: his skin, not grey
kit._link(key, None)
key.parent = S["cam"]
key.location = (0.9, -0.4, 0.3)  # below the lens: it lights him, not the ceiling

# ------------------------------------------------------------------ the camera
HEAD = Vector((SPB[0], SPB[1], 1.72 * K))
# the match framing stands 3.2 units in front of him, right where the window's left curtain hangs: draw it further open
for o in bpy.data.objects:
    if o.name.startswith("curtain"):
        xs = [(o.matrix_world @ Vector(v)).x for v in o.bound_box]
        if min(xs) - 0.1 < SPB[0] < max(xs) + 0.1:
            o.location.x -= max(xs) - SPB[0] + 0.45

M0 = match_cam(SPB, 180, 0.0)
M1 = match_cam(SPB, 180, 0.0, d=MATCH["d"] - 0.1)
SHOTS = [
    # b1: on the moon over the street; down past his right shoulder to the glowing flask held up before the window;
    # the drink from his left (the neck at his lips); then round over the desk to his face for "powers" and "Gwen"
    [(RB[0], tuple(CAM0 + Vector((0, 0.03, 0))), tuple(FL0), 24.5), (RB[0] + FADE, tuple(CAM0), tuple(FL0), 24),
     (c["drank"] + 2, (-0.2, 2.5, 2.9), (0.78, 0.95, 2.8), 30), (c["formula"] + 4, (-0.3, 2.3, 2.95), (0.76, 0.9, 2.78), 29),  # from his left: his drinking arm is not between us and his lips
     (c["powers"] - 6, (1.5, 3.0, 2.55), (0.75, 0.8, 2.7), 26), (c["gwen"] + 4, (1.25, 3.0, 2.6), (0.8, 0.8, 2.75), 29),
     (TURN[0] - 1, (1.1, 3.0, 2.6), (0.8, 0.8, 2.75), 31)],
    # b2 (cut on the cramp): low at the end of the desk, looking up as he doubles up toward us; a nudge in on each
    # pair of arms; then the match framing (the same as the porch's first frames)
    [(TURN[0], (0.0, 3.4, 1.7), (0.75, 0.8, 2.3), 21), (c["grew"] + 6, (0.1, 3.35, 1.85), (0.75, 0.8, 2.4), 22),
     (c["four"] + 6, (0.55, 3.95, 2.3), (0.75, 0.8, 2.5), 22), (c["arms"] - 2,) + M0, (RB[1],) + M1],  # come up to M0 along the wall, never into it
]
cam = Camera(S["cam"], SHOTS, focus=lambda f: HEAD)
cam.bake([RB])
