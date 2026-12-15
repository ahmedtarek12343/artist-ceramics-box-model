# v9: v8's acting and joins, v7's travelling camera, closer (v4common.JOIN9).
# v8: one take, filmed toward the window (v7 filmed him against the dark side of the room, with a hidden cut).
# Shot b, Peter's room at night: "Peter drank a formula to lose his powers for Gwen, but grew four more arms."
#   start      (join: Spider-Man braced on the sand) the same stance, the same moon: Peter, the glowing flask before his eyes
#   drank      he drinks, head back, side on to us; the green goes out of it
#   powers     he turns to us, looks at his free hand, flexing it: did it work
#   gwen       his eyes drop: what he did it for
#   but        a cramp doubles him up
#   grew/four  a second pair of arms bursts out, then a third; we drift back with them
#   arms       all six hands up in front of him (the join to the porch)
# Run through the room set:
#   blender -b -P blender/arms/room.py -- room <capture> <mattes> <out> low <f0> <f1> --ph --ink --cast=blender/arms/shots/v9_room.py
import math, os, sys
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "..", "lib"), os.path.join(HERE, ".."), HERE]
import kit
import cast_arms as A
from cast3d import arm, fingers, HANDS, stand, keyed, ease, back, Animator, turn, blinks, lerp, clamp, armkeys
from v4common import C, FADE, K, span, step, pulse, Camera, show, grow, TAGS, SP, sp_arm_pose, place, rs, flask, follow, toward, blend, drink, mix, Glide, join, join_at, moon_in, sp_guard, GUARD_YAW
import v4common
v4common.JOIN.update(v4common.JOIN9)

c = C
RB = span("b")
F0, F1 = S["f0"], S["f1"]

# the set's own flask (on the desk) goes: his is in his hand
for o in [o for o in bpy.data.objects if o.name.startswith(("flask", "formula"))]:
    bpy.data.objects.remove(o, do_unlink=True)

sp = A.SpiderMan(unmasked=True)  # the mask off: he drinks it (the dissolve to the porch puts the suit back on)
place([sp], 0.0)
SPB = (0.75, 0.8)  # in the room, his desk and the window behind him
AT = rs(SPB)
TURN = (c["but"], c["but"] + 12)  # the cramp doubles him up


FACE = (c["formula"] + 12, c["powers"] + 2)  # he turns from the window's side to us

# the street behind the window, lowered: more sky over the roofs, and the beach's moon in it
for o in bpy.data.objects:
    if o.type == "MESH" and not o.parent and min((o.matrix_world @ Vector(v)).y for v in o.bound_box) > 4.45:
        o.location.z -= 5.0
moon_in("ab", SPB, 0.0, K)
for o in [o for o in bpy.data.objects if o.name.startswith("pane")]:  # the panes came out as grey paper: nothing showed through them
    bpy.data.objects.remove(o, do_unlink=True)


# ------------------------------------------------------------------ Spider-Man
UP = (72, 14, 0, 100, 0)  # the flask held up before his eyes
CHIN = (60, 4, -24, 132, 24)  # to the chin, tipped
DOWN = (24, 10, 0, 60, 0)  # lowered, looking into it
LOW = (6, 12, 0, 24, 0)
HANDL = (50, 22, 40, 100, -10)  # his free hand up, palm to him
REST = (4, 12, 0, 14, 0)


def sp_pose(f):
    if f < TURN[0]:
        return mix(sp_guard(sp, AT, f), pose_a(f), ease(clamp((f - RB[0] - FADE) / 8)))
    return blend(pose_a(TURN[0] - 1), pose_b(f), ease(clamp((f - TURN[0] + 1) / 6)))


def pose_a(f):
    P = turn(sp, AT, GUARD_YAW, 0, FACE[0], FACE[1], f) if f > FACE[0] else stand(sp, AT, GUARD_YAW, wide=1.1, step=-0.1)
    P = mix(stand(sp, AT, GUARD_YAW, wide=1.1, step=-0.1), P, ease(clamp((f - FACE[0]) / 5))) if f < FACE[1] else P
    # the left hand: the flask
    if True:
        P.update(armkeys([(RB[0], UP), (c["drank"] - 2, UP), (c["drank"] + 6, CHIN), (c["formula"] + 4, CHIN), (c["formula"] + 14, DOWN), (c["powers"] - 4, DOWN), (c["powers"] + 4, LOW)], f, "L"))
        P.update(armkeys([(RB[0], REST), (c["powers"] - 2, REST), (c["powers"] + 6, HANDL), (c["gwen"] + 2, HANDL), (c["gwen"] + 10, REST)], f, "R"))
        P.update(fingers("L", **HANDS["grip"]))
        if c["powers"] + 4 <= f < c["gwen"] + 4:  # flexing: open, fist, open
            k = 0.5 + 0.5 * math.sin((f - c["powers"]) * 0.45)
            P.update(fingers("R", c=k, s=0.6 * (1 - k), t=0.3 + 0.4 * (1 - k)))
        else:
            P.update(fingers("R", **HANDS["relax"]))
        for tag in ("2", "3"):
            for side in "LR":
                P.update(sp_arm_pose([(0, "rest")], f, tag, side))
        drink = keyed([(c["drank"] - 2, 0), (c["drank"] + 6, 1), (c["formula"] + 4, 1), (c["formula"] + 12, 0)], f, ease)
        look_up = keyed([(RB[0], -8), (c["drank"] - 2, -8)], f, ease)
        down = keyed([(c["formula"] + 8, 0), (c["formula"] + 16, 16), (c["powers"], 12), (c["powers"] + 6, 8), (c["gwen"], 6), (c["gwen"] + 8, 14)], f, back)
        turn_h = keyed([(RB[0], 0), (c["drank"] - 4, 0), (c["drank"] + 4, -24), (c["formula"] + 4, -24), (c["formula"] + 14, 0), (c["powers"], 0), (c["powers"] + 6, 14), (c["gwen"], 12), (c["gwen"] + 8, -26), (TURN[0], -22)], f, back)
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
    P = stand(sp, AT, 0)
    kk = [(TURN[0], "cramp"), (c["grew"] + 4, "cramp"), (c["grew"] + 10, "fling"), (c["four"] + 10, "fling"), (c["arms"] - 4, "look"), (RB[1], "look")]
    for tag in TAGS:
        for side in "LR":
            CL = CLUTCH_R if side == "L" else CLUTCH_L
            P.update(sp_arm_pose(kk, f, tag, side) if tag else armkeys([(TURN[0], CL), (c["four"] + 6, CL), (c["arms"] - 4, SP["look"][""]), (RB[1], SP["look"][""])], f, side))
            P.update(fingers(side, **(HANDS["grip"] if (side == "L" and tag == "") else HANDS["fist"] if f < c["grew"] + 6 else HANDS["open"]), tag=tag))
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


drink(body, sp, "L", [(c["drank"] - 4, 0), (c["drank"] + 4, 1), (c["formula"] + 4, 1), (c["formula"] + 12, 0)], lambda f: (0, 0, 0), range(F0, F1 + 1))
for f, k in ((c["drank"] + 2, 1.0), (c["formula"] + 4, 0.02)):
    liq.scale = (1, 1, k)
    liq.keyframe_insert("scale", frame=f)
    glow.data.energy = 30 * k
    glow.data.keyframe_insert("energy", frame=f)
    liq_m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 3.0 * k
    liq_m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].keyframe_insert("default_value", frame=f)

# lights: the night set is lit by the desk lamp alone; add the moon through the window and a soft key from our side
kit.light("AREA", (1.5, 2.75, -3.9), "#8FA6D8", 60, size=(1.4, 2.0), aim=(0.8, 2.4, -0.8), name="moon-in")
key = bpy.data.objects.new("face-key", bpy.data.lights.new("face-key", "AREA"))
key.data.energy, key.data.size, key.data.color = 90, 3.0, kit.hexc("#EBCDB0")[:3]  # warm: his skin, not grey
kit._link(key, None)
key.parent = S["cam"]
key.location = (0.9, -0.4, 0.3)  # below the lens: it lights him, not the ceiling

# ------------------------------------------------------------------ the camera
HEAD = Vector((SPB[0], SPB[1], 1.72 * K))
at = lambda p: (SPB[0] + K * p[0], SPB[1] + K * p[1], K * p[2])  # metres from his feet
# in and round to his lips; round his face as he turns to us; close for "Gwen"; low and back as the arms burst out
SHOTS = [join("ab", "in", SPB, 0.0, K, lead=2)
         + [(c["drank"] + 6, at((-0.04, -1.45, 1.6)), at((0.12, 0, 1.68)), 22.5), (c["formula"] + 8, at((-0.2, -1.36, 1.62)), at((0.1, 0, 1.68)), 23), (c["powers"] + 2, at((-0.5, -1.32, 1.58)), at((0.0, 0, 1.5)), 23),
            (c["gwen"] + 8, at((-0.2, -1.12, 1.6)), at((0.0, 0, 1.58)), 24), (TURN[0] + 2, at((0.02, -1.3, 1.5)), at((0.0, 0, 1.5)), 22), (c["grew"] + 8, at((0.32, -1.65, 1.22)), at((0.0, 0, 1.4)), 20.5),
            (c["four"] + 5, at((0.26, -2.1, 1.36)), at((0.0, 0, 1.42)), 20.5)]
         + join("bc", "out", SPB, 0.0, K, lead=4)]
S["cam"].data.clip_end = 1000  # the moon is far off
cam = Glide(S["cam"], SHOTS, focus=lambda f: HEAD, soft=5.0)
cam.bake([RB])
