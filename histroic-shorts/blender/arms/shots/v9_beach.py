# v9: v8's acting and joins, v7's travelling camera, closer (v4common.JOIN9).
# v8: one slow move: back to show the house and Connors, in on his arm, back to the two of them (the join to the shore).
# Shot c, the beach-house porch at dusk: "So he hid at Doctor Connors' beach house, even though Connors turns into a
# lizard under stress."
#   start   (match dissolve from the room) six hands up before his eyes, the house behind him
#   hide    he hunches, pulls his arms in, looks round: is anyone watching
#   hid     Connors hurries along the porch from the far end
#   beach   wide: the shingled house, the porch, the dunes; Connors' open hand up (hello), then toward the door
#   though  (v7; the owner, December 15, 2026: "he can put his hand on his hand and morph normally": no shaking) he looks
#           down at his empty sleeve: a green arm comes down out of it. He lifts it, opens the claws, and
#   lizard  lays his own hand on it; the green goes up that hand to his face, his eyes go yellow; he looks up
#   stress  Spider-Man has leaned away and watches him: the join, the same Spider-Man on the sand watching Morbius
#   blender -b -P blender/arms/beach.py -- beach <capture> <mattes> <out> low <f0> <f1> --ph --ink --cast=blender/arms/shots/v9_beach.py
import math, os, sys
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "..", "lib"), os.path.join(HERE, ".."), HERE]
import kit
import cast_arms as A
from cast3d import arm, fingers, HANDS, stand, walk, walk_body, keyed, ease, back, Animator, turn, blinks, lerp, clamp, armkeys
from v4common import C, FADE, K, span, step, pulse, Camera, show, grow, TAGS, SP, sp_arm_pose, place, rs, yaw_to, talk_amount, on_bone, contacts, surf, mix, Glide, join, sp_watch
import v4common
v4common.JOIN.update(v4common.JOIN9)

c = C
RC = span("c")
F0, F1 = S["f0"], S["f1"]
DECK = 1.6

sp, cn = A.SpiderMan(), A.Connors(arm=True)
place([sp, cn], DECK)
SPC = (0.8, -1.6)  # by the door, facing out from the house (-Y): the house behind him
CN_PATH = [(RC[0], (-6.4, -0.7)), (c["hid"] + 22, (-2.2, -0.75)), (c["beach"] + 4, (-0.85, -1.3))]  # an arm's length and more from Spider-Man
CNC = CN_PATH[-1][1]
SP_TURN = (c["hid"] + 26, c["hid"] + 38)
SP_TO_CN = yaw_to(SPC, CNC)
AWAY = ((CNC[0] - SPC[0]) / math.dist(CNC, SPC), (CNC[1] - SPC[1]) / math.dist(CNC, SPC))  # Connors' way back from Spider-Man


# ------------------------------------------------------------------ Spider-Man
def sp_pose(f):
    return mix(sp_mid(f), sp_watch(sp, rs(SPC), f), ease(clamp((f - c["lizard"] - 6) / 12)))


def sp_mid(f):
    yaw1 = -40  # half round to Connors; the head does the rest
    P = stand(sp, rs(SPC), 0, step=-0.05) if f < SP_TURN[0] else turn(sp, rs(SPC), 0, yaw1, SP_TURN[0], SP_TURN[1], f)
    kk = [(RC[0], "look"), (c["hide"] - 2, "look"), (c["hide"] + 6, "dip"), (c["hid"] + 20, "dip"), (c["hid"] + 30, "rest"),
          (c["stress"] - 2, "rest"), (RC[1], "rest")]  # he leans back from him (his hands stay down, clear of Connors)
    for tag in TAGS:
        for side in "LR":
            P.update(sp_arm_pose(kk, f, tag, side))
            if f < c["hide"]:
                w = 0.5 + 0.5 * math.sin((f - RC[0]) * 0.8 + (0.6 if side == "L" else 0) + (1.3 if tag == "2" else 2.1 if tag == "3" else 0))
                P.update(fingers(side, c=0.15 + 0.5 * w, s=0.8 * (1 - w), t=0.7, tag=tag))
            else:
                P.update(fingers(side, **HANDS["open" if f >= c["lizard"] else "relax"], tag=tag))
    hunch = keyed([(c["hide"] - 2, 0), (c["hide"] + 6, 16), (c["hid"] + 24, 12), (c["hid"] + 34, 2), (c["lizard"], 0), (c["lizard"] + 6, -10), (RC[1], -8)], f, back)
    P["spine"] = (hunch + 1.2 * math.sin(f / 30 * 2 * math.pi * 0.3), 0, 0)
    P["chest"] = (hunch * 0.3, 0, 0)
    P["hip_z"] = P.get("hip_z", 0.0) + keyed([(c["hide"] - 2, 0), (c["hide"] + 6, -0.06), (c["hid"] + 24, -0.05), (c["hid"] + 34, 0)], f, back)
    # looking round (right, left), then at Connors coming (to his right), at the door he points to, at his hand, at his face
    look = keyed([(RC[0], 18), (c["hide"] - 2, 18), (c["hide"] + 4, -2), (c["beach"], 0), (c["though"] + 4, 14), (c["lizard"], 6), (c["lizard"] + 4, -6)], f, back)
    rnd = keyed([(c["hide"] + 2, 0), (c["hide"] + 6, -38), (c["hid"] - 2, -38), (c["hid"] + 4, 34), (c["hid"] + 10, 30), (c["hid"] + 16, -40), (SP_TURN[1], -34),
                 (c["beach"] + 10, -30), (c["beach"] + 16, -10), (c["beach"] + 26, -30), (c["though"], -34), (RC[1], -34)], f, back)
    P["neck"] = (look * 0.4, rnd * 0.4, 0)
    P["head"] = (look * 0.6, rnd * 0.6, keyed([(c["though"], 0), (c["though"] + 6, 10), (c["lizard"], 0)], f, ease))
    return P


def sp_face(f):
    mood = step([(0, "wide"), (c["hide"], "neutral"), (c["beach"] + 4, "happy"), (c["though"] + 12, "wide"), (c["lizard"] + 10, "sad")], f)
    wide = max(pulse(f, c["lizard"] + 2), pulse(f, RC[0] + 4, 1, 8, 6), pulse(f, c["though"] + 14))
    sp.act(f, mood=mood, blink=blinks(f, 3), wide=wide)


# ------------------------------------------------------------------ Connors
CN_HELLO = (25, 55, 0, 115, 0)  # his open hand up: hello (no touch: Spider-Man's six arms are in the way)
CN_DOOR = (36, 70, 0, 8, 0)  # toward the door: come in
CN_IDLE = (6, 10, 0, 18, 0)
CN_IN = (30, 24, 10, 78, 0)  # the hand drawn back in front of him
CN_OVER = (40, 10, 30, 80, 0)  # over to the other hand (contact below)
HANG, LIFT = (0, 3, 0, 3, 0), (20, 5, 30, 95, 0)  # the new arm: straight down out of the sleeve; held up before him
TH = c["though"]
OUT = (TH + 7, TH + 23)  # the arm comes down out of the sleeve
ON = (c["lizard"] - 6, c["lizard"] + 1)  # his own hand comes over and rests on it
YAW0 = yaw_to(CNC, SPC)
YAW1 = YAW0 - 42  # turned a little to us, so we see what he sees


def cn_pose(f):
    if f <= CN_PATH[-1][0]:
        w = walk(cn, [(k, rs(p)) for k, p in CN_PATH], f, stride=0.68)
        P = {**w, **walk_body(w, amp=22, lean=8)}
        P.update(fingers("L", **HANDS["relax"]))
        return P
    P = turn(cn, rs(CNC), YAW0, YAW1, TH, TH + 14, f) if f > TH else stand(cn, rs(CNC), YAW0, step=0.05)
    P.update(armkeys([(CN_PATH[-1][0], CN_IDLE), (CN_PATH[-1][0] + 6, CN_HELLO), (c["beach"] + 16, CN_HELLO), (c["beach"] + 22, CN_DOOR), (TH - 8, CN_DOOR), (TH + 2, CN_IN),
                      (TH + 8, CN_IDLE), (ON[0] - 4, CN_IDLE), (ON[1], CN_OVER), (RC[1], CN_OVER)], f, "L"))
    wave = 14 * math.sin(f * 0.6) * keyed([(c["beach"] + 8, 0), (c["beach"] + 11, 1), (c["beach"] + 15, 1), (c["beach"] + 18, 0)], f, ease)
    P["forearm.L"] = (P["forearm.L"][0], P["forearm.L"][1], P["forearm.L"][2] + wave)
    P.update(fingers("L", **HANDS["open" if f < TH - 2 else "relax"]))
    P.update(armkeys([(OUT[0] + 5, HANG), (OUT[1], (0, 3, 0, 74, 0)), (OUT[1] + 11, LIFT), (RC[1], LIFT)], f, "R"))
    op = keyed([(OUT[0], 0.9), (OUT[1], 0.6), (OUT[1] + 8, 0.05), (ON[1], 0.2), (RC[1], 0.25)], f, ease)  # the claws open
    P.update(fingers("R", c=op, s=0.9 * (1 - op), t=0.6))
    breath = math.sin((f - TH) / 30 * 2 * math.pi * 0.35)
    P["spine"] = (keyed([(TH, 0), (TH + 8, 8), (c["lizard"], 10), (c["lizard"] + 12, 2), (RC[1], 0)], f, ease) + 1.2 * breath, 0, 0)
    look = keyed([(CN_PATH[-1][0], -6), (c["beach"] + 20, -4), (TH, -2), (TH + 8, 22), (OUT[1], 24), (OUT[1] + 12, 18), (c["lizard"] + 6, 18), (c["lizard"] + 16, -6), (RC[1], -8)], f, ease)  # down at it; up at him
    away = keyed([(c["beach"] + 16, 0), (c["beach"] + 22, 26), (TH - 8, 20), (TH + 2, 0), (TH + 8, -30), (OUT[1], -28), (OUT[1] + 12, -8), (c["lizard"] + 6, -6), (c["lizard"] + 16, 24), (RC[1], 26)], f, ease)  # the door; the sleeve; Spider-Man
    P["neck"] = (look * 0.4, away * 0.4, 0)
    P["head"] = (look * 0.6, away * 0.6, 0)
    return P


def cn_face(f):
    talk = talk_amount(f, c["hid"] + 10, c["beach"] + 34, 0.4)
    mood = step([(0, "neutral"), (c["hid"] + 8, "happy"), (TH, "neutral"), (OUT[0] + 3, "wide"), (OUT[1] + 10, "sad")], f)
    cn.act(f, mood=mood, talk=talk, blink=max(blinks(f, 11), pulse(f, c["lizard"] + 12, 3, 1, 3)), gaze=(0.5, 0.0) if f < TH else (-1.0, -1.0) if f < c["lizard"] + 10 else (0.5, 0.1), wide=pulse(f, OUT[0] + 5),
           brow=keyed([(TH, 0.0), (TH + 6, 0.6), (c["lizard"], 0.3)], f, ease))


Animator(sp).bake(F0, F1, sp_pose, sp_face)
Animator(cn).bake(F0, F1, cn_pose, cn_face)
grow(sp, ("2", "3"), [(F0, 1.0)], F0, F1)

cn.grow_arm(lambda f: keyed([(OUT[0], 0.0), (OUT[1] - 4, 0.8), (OUT[1], 1.0)], f, ease), F0, F1)

# his own hand on the new one
contacts([(cn, "", "L", [(ON[0], 0), (ON[1], 1), (RC[1], 1)], surf(cn, lambda f: on_bone(cn, "hand.R", (0.0, 0.0, 0.0), 0.4) + K * (Matrix.Rotation(math.radians(YAW1 - 20), 3, "Z") @ Vector((0.1, -0.05, 0.05))), r"^(palm\.R|fa\.R)$", 0.04 * K), 0.0)], range(ON[0] - 1, F1 + 1), "CONTACT c2")


def skin_to(mats, base, keys):
    """Key a skin colour (every toon mix input holding `base`) through [(frame, hex)]: Connors' skin going green."""
    b = A.hexc(base) if hasattr(A, "hexc") else kit.hexc(base)
    n = 0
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


skin_to(("c3d-cn-skin", "c3d-connors-skin"), "#E6B28C", [(c["lizard"] - 2, "#E6B28C"), (c["lizard"] + 18, "#7FA85A"), (c["stress"] + 10, "#5E9A48")])
skin_to([m.name for m in bpy.data.materials], "#4A3A2A", [(c["lizard"] + 8, "#4A3A2A"), (c["lizard"] + 16, "#F2C41E")])  # his eyes go yellow
show(sp, [RC], F0, F1, size=K)
show(cn, [RC], F0, F1, size=K)

# a soft key from our side (it rides with the camera)
key = bpy.data.objects.new("face-key", bpy.data.lights.new("face-key", "AREA"))
key.data.energy, key.data.size, key.data.color = 160, 3.0, kit.hexc("#FFD8B8")[:3]
kit._link(key, None)
key.parent = S["cam"]
key.location = (0.9, 0.7, 0.4)

# ------------------------------------------------------------------ the camera
EYE_S = Vector((SPC[0], SPC[1], DECK + 1.72 * K))
EYE_C = Vector((CNC[0], CNC[1], DECK + 1.62 * K))
# round him to the right; back to show the house and Connors coming out; in on the arm, the hand on it, his face; back to the two of them
SHOTS = [join("bc", "in", SPC, DECK, K, lead=2)
         + [(c["hid"] + 4, (1.3, -4.05, 4.05), (0.62, -1.6, 4.0), 23.5), (c["hid"] + 26, (1.35, -4.9, 4.1), (-0.35, -1.3, 3.85), 21), (c["beach"] + 4, (1.05, -6.1, 4.3), (-0.2, -1.2, 3.85), 20),
            (TH + 5, (-0.3, -3.9, 3.85), (-0.66, -1.3, 3.65), 22), (OUT[1], (-0.75, -3.5, 3.7), (-0.8, -1.35, 3.5), 23), (c["lizard"] - 2, (-0.3, -3.45, 4.05), (-0.74, -1.35, 3.86), 24)]
         + join("cd", "out", SPC, DECK, K, lead=4)]


def focus(f):
    return EYE_S.lerp(EYE_C, ease(clamp((f - c["beach"]) / 20)) * 0.7)


S["cam"].data.clip_end = 1000
cam = Glide(S["cam"], SHOTS, focus=focus, soft=5.0)
cam.bake([RC])
