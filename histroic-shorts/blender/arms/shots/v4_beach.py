# Shot c, the beach-house porch at dusk: "So he hid at Doctor Connors' beach house, even though Connors turns into a
# lizard under stress."
#   start   (match dissolve from the room) six hands up before his eyes, the house behind him
#   hide    he hunches, pulls his arms in, looks round: is anyone watching
#   hid     Connors hurries along the porch from the far end
#   beach   wide: the shingled house, the porch, the dunes; Connors' open hand up (hello), then toward the door
#   though  Connors clutches his chest, then lifts his hand and looks at it: the skin going green
#   lizard  close on him: a grimace, his eyes wide; Spider-Man leans away, arms up
#   stress  he clutches his head; Spider-Man's hand on his shoulder; we crane up over the roof to the sky
#   blender -b -P blender/arms/beach.py -- beach <capture> <mattes> <out> low <f0> <f1> --ph --ink --cast=blender/arms/shots/v4_beach.py
import math, os, sys
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "..", "lib"), os.path.join(HERE, ".."), HERE]
import kit
import cast_arms as A
from cast3d import arm, fingers, HANDS, stand, walk, walk_body, keyed, ease, back, Animator, turn, blinks, lerp, clamp, armkeys
from v4common import C, FADE, K, span, step, pulse, Camera, show, grow, TAGS, SP, sp_arm_pose, place, rs, match_cam, MATCH, yaw_to, talk_amount, on_bone, contacts, surf

c = C
RC = span("c")
F0, F1 = S["f0"], S["f1"]
DECK = 1.6

sp, cn = A.SpiderMan(), A.Connors()
place([sp, cn], DECK)
SPC = (0.8, -1.6)  # by the door, facing out from the house (-Y): the house behind him
CN_PATH = [(RC[0], (-6.4, -0.7)), (c["hid"] + 22, (-2.2, -0.75)), (c["beach"] + 4, (-0.65, -1.3))]  # an arm's length and more from Spider-Man
CNC = CN_PATH[-1][1]
SP_TURN = (c["hid"] + 26, c["hid"] + 38)
SP_TO_CN = yaw_to(SPC, CNC)
AWAY = ((CNC[0] - SPC[0]) / math.dist(CNC, SPC), (CNC[1] - SPC[1]) / math.dist(CNC, SPC))  # Connors' way back from Spider-Man


# ------------------------------------------------------------------ Spider-Man
def sp_pose(f):
    yaw1 = 0.4 * SP_TO_CN  # half round to Connors; the head does the rest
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
CN_HAND = (30, 24, 40, 110, 0)  # his hand pressed to his chest (contact below), the elbow out from his side
CN_LOOK = (60, 30, 40, 125, -30)  # his hand up before his eyes, the elbow out: he looks at it
CN_HEAD = (108, 40, 0, 120, 0)  # his hand on his head (contact below)
CN_IDLE = (6, 10, 0, 18, 0)
CN_IN = (30, 30, 0, 80, 0)  # the hand drawn in to his body on the way from the door to his chest
CN_OUT = (150, 25, 0, 50, 0)  # the hand up over his head on the way from his face to the top of it (not through it)


def cn_pose(f):
    if f <= CN_PATH[-1][0]:
        w = walk(cn, [(k, rs(p)) for k, p in CN_PATH], f, stride=0.68)
        P = {**w, **walk_body(w, amp=22, lean=8)}
        P.update(fingers("L", **HANDS["relax"]))
        return P
    off = 0.3 * keyed([(c["stress"], 0), (c["stress"] + 8, 1)], f, ease)
    at = (CNC[0] + AWAY[0] * off, CNC[1] + AWAY[1] * off)
    P = stand(cn, rs(at), yaw_to(CNC, SPC) + keyed([(c["stress"], 0), (c["stress"] + 8, -40)], f, ease), step=0.05)
    P.update(armkeys([(CN_PATH[-1][0], CN_IDLE), (CN_PATH[-1][0] + 6, CN_HELLO), (c["beach"] + 16, CN_HELLO), (c["beach"] + 22, CN_DOOR), (c["though"] - 8, CN_DOOR), (c["though"] - 5, CN_IN),
                      (c["though"] - 2, CN_HAND), (c["though"] + 8, CN_HAND), (c["though"] + 14, CN_LOOK), (c["lizard"] - 2, CN_LOOK), (c["lizard"] + 2, CN_OUT), (c["lizard"] + 6, CN_HEAD), (RC[1], CN_HEAD)], f, "L"))
    wave = 14 * math.sin(f * 0.6) * keyed([(c["beach"] + 8, 0), (c["beach"] + 11, 1), (c["beach"] + 15, 1), (c["beach"] + 18, 0)], f, ease)
    P["forearm.L"] = (P["forearm.L"][0], P["forearm.L"][1], P["forearm.L"][2] + wave)
    P["hand.L"] = (P["hand.L"][0] + 2.5 * math.sin(f * 1.9) * keyed([(c["though"] + 14, 0), (c["though"] + 18, 1), (c["lizard"], 1), (c["lizard"] + 4, 0)], f, ease), 0, 0)  # a small tremor
    P.update(fingers("L", **(dict(c=0.15, s=0.4, p=0, t=0.6) if f >= c["lizard"] + 6 else dict(c=0.1, s=0.2, p=0, t=0.3) if f >= c["lizard"] + 2 else HANDS["open"] if f < c["though"] - 2 else dict(c=0.4, s=0.1, p=0, t=0.7) if f < c["though"] + 12 else dict(c=0.35, s=0.5, p=0, t=0.0))))
    hunch = keyed([(c["though"] - 2, 0), (c["though"] + 2, 14), (c["though"] + 12, 10), (c["lizard"], 10), (c["lizard"] + 6, 24), (c["stress"], 20), (c["stress"] + 6, 32)], f, back)
    jit = 2.0 * math.sin(f * 2.3) * keyed([(c["lizard"], 0), (c["lizard"] + 4, 1)], f, ease)
    P["spine"] = (hunch + jit, 0, jit)
    look = keyed([(CN_PATH[-1][0], -6), (c["beach"] + 20, -4), (c["though"], -2), (c["though"] + 4, 16), (c["though"] + 12, 6), (c["though"] + 16, 14), (c["lizard"] - 2, 14), (c["lizard"] + 2, -12), (c["stress"], -8), (c["stress"] + 6, 20)], f, back)
    away = keyed([(c["beach"] + 16, 0), (c["beach"] + 22, 26), (c["though"] - 8, 20), (c["though"], 0)], f, back)  # to the door as he points
    P["neck"] = (look * 0.4, away * 0.4, 0)
    P["head"] = (look * 0.6, away * 0.6, jit)
    return P


def cn_face(f):
    talk = talk_amount(f, c["hid"] + 10, c["beach"] + 34, 0.4)
    mood = step([(0, "neutral"), (c["hid"] + 8, "happy"), (c["though"], "sad"), (c["lizard"], "wide"), (c["lizard"] + 8, "angry")], f)
    mouth = step([(0, None), (c["lizard"], "o"), (c["lizard"] + 8, "grit")], f)
    cn.act(f, mood=mood, talk=talk if mouth is None else 0.0, mouth=mouth, blink=blinks(f, 11), gaze=(0.5, 0.0), wide=pulse(f, c["lizard"] + 2),
           brow=keyed([(c["though"], 0.0), (c["though"] + 6, 0.8), (c["lizard"], 0.3)], f, ease))


Animator(sp).bake(F0, F1, sp_pose, sp_face)
Animator(cn).bake(F0, F1, cn_pose, cn_face)
grow(sp, ("2", "3"), [(F0, 1.0)], F0, F1)

# hands that land: Connors' on his own chest and head
contacts([(cn, "", "L", [(c["though"] - 3, 0), (c["though"] + 1, 1), (c["though"] + 8, 1), (c["though"] + 12, 0)], surf(cn, lambda f: on_bone(cn, "chest", (0.1, 0.0, 0.3), 0.55), r"^(torso|skirt|pinned)$", 0.11), 0.0)], range(c["though"] - 4, c["though"] + 13), "CONTACT c2")
_head_pt = surf(cn, lambda f: on_bone(cn, "head", (0.12, 0.1, 0.0)), r"^(head|hair)$", 0.1)


def face_to_head(f):
    """His hand before his eyes (he looks at it), then up over the top of his head and down onto it as the change
    takes him: an arc round the head, never through it."""
    t = ease(clamp((f - c["lizard"] + 2) / 8))
    front = on_bone(cn, "head", (-0.05, -0.06, 0.33))
    top = on_bone(cn, "head", (0.05, 0.42, 0.14))
    o = on_bone(cn, "head", (0.0, 0.1, 0.0))

    def arc(a, b, u):  # round the head's centre, not along the chord through it
        da, db = a - o, b - o
        return o + da.lerp(db, u).normalized() * lerp(da.length, db.length, u) * (1 + 0.3 * math.sin(math.pi * u))
    return arc(front, top, t * 2) if t < 0.5 else arc(top, Vector(_head_pt(f)), t * 2 - 1)


contacts([(cn, "", "L", [(c["though"] + 12, 0), (c["though"] + 16, 1), (RC[1], 1)], face_to_head, 0.0)],
         range(c["though"] + 12, F1 + 1), "CONTACT c2b")  # his hand up in front of his face, where we see it; then on his head
# (no hand on Connors as he turns away: the forearm went through him. Spider-Man's hands come up, ready, short of him)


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


skin_to(("c3d-cn-skin", "c3d-connors-skin"), "#E6B28C", [(c["though"] + 10, "#E6B28C"), (c["lizard"] + 4, "#B9BE84"), (c["stress"] + 4, "#94B46E")])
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
M0 = match_cam(SPC, 0, DECK)
M1 = match_cam(SPC, 0, DECK, d=MATCH["d"] - 0.1)
SHOTS = [
    [(RC[0],) + M0, (RC[0] + FADE,) + M1,
     (c["hid"], (1.6, -4.1, 4.0), (0.6, -1.6, 4.0), 24), (c["hid"] + 24, (2.4, -4.6, 4.1), (-1.2, -1.2, 3.9), 22),
     (c["beach"] + 6, (3.6, -9.6, 5.2), (-0.5, 0.0, 4.4), 19), (c["beach"] + 26, (0.9, -4.4, 4.0), (-0.1, -1.4, 4.0), 26),
     (c["though"] + 4, (-0.2, -3.6, 3.9), (-0.55, -1.3, 3.7), 30), (c["though"] + 14, (0.45, -3.3, 4.05), (-0.5, -1.35, 4.0), 30),
     (c["lizard"] - 2, (0.45, -3.3, 4.1), (-0.55, -1.3, 4.1), 32),
     (c["stress"] - 2, (0.25, -4.2, 4.2), (-0.5, -1.3, 4.1), 27), (c["stress"] + 5, (0.1, -5.8, 4.7), (-0.2, -0.5, 5.4), 23),
     (RC[1] - FADE, (0.0, -6.0, 6.6), (0.0, 3.0, 9.0), 21),
     (RC[1], (0.0, -5.6, 6.8), (0.0, 3.0, 10.0), 21)],
]


def focus(f):
    if f < c["hid"] + 20:
        return EYE_S
    if f < c["beach"] + 26:
        return EYE_S.lerp(EYE_C, 0.5)
    return EYE_C


cam = Camera(S["cam"], SHOTS, focus=focus)
cam.bake([RC])
