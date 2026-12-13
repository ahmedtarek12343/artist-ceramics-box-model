# 3D-cast test on the beach-house porch at dusk (6 s, 30 fps). Two shots down the length of the porch, cut on action.
# Shot A, from the steps end, looking along the porch (frames 0-102):
#   0-50    Spider-Man walks toward us, six arms swinging; Connors is far back, leaning on the rail, looking at the sea
#   50-60   he stops, his weight settles, he half-turns to us
#   56-68   arms dip (anticipation), then all six hands come up in front of him, lenses wide; the camera pushes in
#   66-88   he wiggles thirty fingers, tilts his head
#   84-96   Connors turns from the sea and waves, calling; Spider-Man's head snaps round
#   90-102  the camera pans off Spider-Man to Connors, focus pulling to him
# Shot B, the reverse, from behind Connors (frames 103-179):
#   96-118  Spider-Man turns to face him (two steps), cut in the middle of the turn
#   106-146 Connors walks up to him; the camera follows behind his shoulder
#   118-134 Spider-Man waves with all six hands, lenses happy
#   150-168 Connors points at the door (off screen, the house), talking; Spider-Man looks where he points
#   164-179 Spider-Man shrugs with six arms, palms up
# Run through the beach set:
#   blender -b -P blender/arms/beach.py -- t3d <capture> <mattes> <out> low 0 179 --ph --ink --cast=blender/arms/shots/t3d_beach.py
import math, os, sys
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "..", "lib"), os.path.join(HERE, "..")]
import kit
import cast_arms as A
from cast3d import arm, fingers, HANDS, stand, walk, walk_body, keyed, ease, back, Animator, turn, blinks, armkeys, lerp, clamp

DECK = 1.6
CUT = 103
sp = A.SpiderMan()
cn = A.Connors()
for ch in (sp, cn):
    ch.rig.ob.location = (0, 0, DECK)


def yaw_to(a, b):
    return math.degrees(math.atan2(b[0] - a[0], -(b[1] - a[1])))


# ------------------------------------------------------------------ Spider-Man
SP_A, SP_B = (-0.9, -1.6), (1.75, -1.5)
CN_A, CN_B = (-2.6, -2.75), (-0.8, -2.2)
SP_WALK = yaw_to(SP_A, SP_B)
SP_CAM = 75.0  # half-turned to the camera to look at his hands
SP_MID = 5.0
SP_TO_CN = yaw_to(SP_B, CN_B)
TAGS = ("", "2", "3")
# arm keys per pair (fwd, out, twist, elbow, wrist); the pairs fan out from each other
REST = {"": (4, 12, 0, 14, 0), "2": (14, 38, 0, 28, 0), "3": (-6, 26, 0, 22, 0)}
DIP = {"": (-8, 8, 0, 30, 10), "2": (0, 26, 0, 40, 10), "3": (-14, 18, 0, 34, 10)}
LOOK = {"": (34, 22, 10, 85, -10), "2": (26, 42, 5, 85, -10), "3": (16, 30, 15, 90, -10)}  # six hands fanned out below his face
WAVE = {"": (20, 140, 20, 34, 0), "2": (20, 110, 20, 30, 0), "3": (16, 80, 20, 28, 0)}
SHRUG = {"": (16, 30, -45, 85, -25), "2": (12, 54, -45, 80, -25), "3": (8, 42, -45, 75, -25)}


def sp_arms(f):
    d = {}
    for tag in TAGS:
        keys = [(48, REST[tag]), (56, REST[tag]), (60, DIP[tag]), (68, LOOK[tag]), (88, LOOK[tag]), (98, REST[tag]), (114, REST[tag]), (120, WAVE[tag]), (132, WAVE[tag]), (140, REST[tag]), (162, REST[tag]), (168, SHRUG[tag]), (179, SHRUG[tag])]
        for side in ("L", "R"):
            d.update(armkeys(keys, f, side, tag))
            sx = 1 if side == "L" else -1
            if 118 <= f <= 134:  # the wave: forearms and wrists swing, each pair a beat behind the last
                k = math.sin((f - 118) * 0.9 - 0.7 * TAGS.index(tag)) * clamp((f - 118) / 4) * clamp((134 - f) / 4)
                d[f"forearm{tag}.{side}"] = (d[f"forearm{tag}.{side}"][0] - 18 * k, 0, 0)
                d[f"hand{tag}.{side}"] = (0, 0, -sx * 20 * k)
            if 66 <= f <= 88:  # the wiggle: fingers ripple, every hand out of step
                w = 0.5 + 0.5 * math.sin((f - 66) * 0.85 + TAGS.index(tag) * 1.3 + (0.7 if side == "L" else 0))
                d.update(fingers(side, c=0.15 + 0.55 * w, s=0.8 * (1 - w), t=0.7, tag=tag))
            elif 60 <= f < 66 or 116 <= f <= 136 or f >= 166:
                d.update(fingers(side, **HANDS["open"], tag=tag))
            else:
                d.update(fingers(side, **HANDS["relax"], tag=tag))
    return d


def sp_pose(f):
    if f <= 50:
        w = walk(sp, [(0, SP_A), (50, SP_B)], f)
        P = {**w, **walk_body(w, amp=24, lean=5, tag_sets=TAGS)}
        for tag in ("2", "3"):  # the extra pairs swing a little less, held wider
            for side in ("L", "R"):
                sx = 1 if side == "L" else -1
                ua = P[f"upperarm{tag}.{side}"]
                P[f"upperarm{tag}.{side}"] = (ua[0] * 0.8, ua[1], ua[2] - sx * (26 if tag == "2" else 14))
        for side in ("L", "R"):
            for tag in TAGS:
                P.update(fingers(side, **HANDS["relax"], tag=tag))
        return P
    if f < 96:
        P = turn(sp, SP_B, SP_WALK, SP_CAM, 50, 60, f)
    elif f < 107:
        P = turn(sp, SP_B, SP_CAM, SP_MID, 96, 107, f)
    else:
        P = turn(sp, SP_B, SP_MID, SP_TO_CN, 107, 118, f)
    P.update(sp_arms(f))
    # body: settle after the walk, rear back at the hands, lean in to look, lean back for the shrug
    sett = keyed([(50, 4.0), (54, -3.0), (60, 0.0)], f, ease)
    rear = keyed([(56, 0.0), (60, 6.0), (66, -9.0), (72, -5.0), (88, -4.0), (96, 0.0), (162, 0.0), (168, 6.0), (179, 5.0)], f, back)
    P["spine"] = (sett + rear, 0.0, keyed([(66, 0), (76, 5), (86, -4), (92, 0)], f, ease))
    P["chest"] = (keyed([(60, 0), (66, -6), (88, -4), (96, 0)], f, back), keyed([(88, 0.0), (93, -14.0), (108, -4.0), (116, 0.0)], f, back), 0.0)
    look_down = keyed([(56, 0.0), (62, 16.0), (70, 22.0), (86, 18.0), (90, -4.0), (96, 0.0)], f, back)
    # heard him: the head snaps over the right shoulder, leads the turn, then looks where Connors points
    head_turn = keyed([(88, 0.0), (92, -44.0), (100, -40.0), (112, -8.0), (118, 0.0), (154, 0.0), (159, -34.0), (166, -30.0), (171, 0.0)], f, back)
    tilt = keyed([(70, 0.0), (76, 12.0), (82, -10.0), (88, 0.0), (136, 0.0), (142, 10.0), (150, 8.0), (156, 0.0), (166, 0.0), (172, 14.0), (179, 12.0)], f, back)
    P["neck"] = (look_down * 0.4, head_turn * 0.4, tilt * 0.3)
    P["head"] = (look_down * 0.6, head_turn * 0.6, tilt * 0.7)
    P["hip_z"] = P.get("hip_z", 0.0) + keyed([(56, 0.0), (60, -0.04), (68, 0.0), (164, 0.0), (168, -0.03), (176, 0.0)], f, back)
    return P


def sp_face(f):
    mood = "neutral"
    if 61 <= f < 90:
        mood = "wide"
    elif 116 <= f < 140:
        mood = "happy"
    elif f >= 166:
        mood = "sad"  # the shrug: "what can I do"
    wide = keyed([(88, 0.0), (91, 0.7), (97, 0.0)], f, ease)  # startled by the call
    sp.act(f, mood=mood, blink=blinks(f, 3), wide=wide)


# ------------------------------------------------------------------ Connors
CN_SEA = 0.0  # facing the sea, over the rail
CN_WALK = yaw_to(CN_A, CN_B)
CN_IDLE = (14, 10, 0, 34, 0)
CN_WAVE = (24, 150, 30, 36, 0)
CN_POINT = (14, 150, 0, 5, 0)  # up at the house
CN_TALK = (40, 26, 50, 80, -10)


def cn_pose(f):
    if f < 106:
        P = turn(cn, CN_A, CN_SEA, CN_WALK, 84, 96, f) if f >= 84 else stand(cn, CN_A, CN_SEA)
        keys = [(84, CN_IDLE), (90, CN_WAVE), (102, CN_WAVE), (106, CN_IDLE)]
        P.update(armkeys(keys, f, "L"))
        if 90 <= f <= 104:
            k = math.sin((f - 90) * 1.0) * clamp((104 - f) / 4)
            P["forearm.L"] = (P["forearm.L"][0] - 20 * k, 0, 0)
        P.update(fingers("L", **HANDS["open" if 88 <= f <= 104 else "relax"]))
        breath = math.sin(f / 30 * 2 * math.pi * 0.3)
        lean = keyed([(80, 10.0), (88, 0.0)], f, ease)  # leaning on the rail, then upright
        P["spine"] = (lean + 1.5 * breath, 0.0, 0.0)
        P["head"] = (keyed([(0, 6.0), (40, 2.0), (80, 8.0), (88, -6.0), (96, 0.0)], f, ease), keyed([(0, -6.0), (50, 10.0), (84, 0.0)], f, ease), 0.0)
        return P
    if f <= 146:
        w = walk(cn, [(106, CN_A), (146, CN_B)], f)
        P = {**w, **walk_body(w, amp=20, lean=4)}
        P.update(fingers("L", **HANDS["relax"]))
        return P
    P = stand(cn, CN_B, CN_WALK)
    keys = [(146, (4, 10, 0, 14, 0)), (150, (4, 10, 0, 14, 0)), (156, CN_POINT), (168, CN_POINT), (174, CN_TALK), (179, CN_TALK)]
    P.update(armkeys(keys, f, "L"))
    P.update(fingers("L", **HANDS["point" if 152 <= f < 170 else "open"]))
    P["head"] = (keyed([(150, 0), (156, -4), (168, -2), (174, 4)], f, back), keyed([(150, 0), (156, 30), (168, 26), (174, -6)], f, back), 0.0)
    P["spine"] = (keyed([(146, 3), (152, 0), (158, 4), (170, 2)], f, back), keyed([(150, 0), (156, 14), (170, 10), (176, -4)], f, back), 0.0)
    return P


def cn_face(f):
    talking = (90 <= f <= 104) or (148 <= f <= 179)
    q = f // 3  # lip flaps: a new mouth every 3 frames while he talks
    talk = (0.15 + 0.7 * abs(math.sin(q * 1.7 + 0.4))) if talking else 0.0
    cn.act(f, mood="happy", talk=talk, blink=blinks(f, 11), gaze=(0.5, 0.0), brow=keyed([(86, 0.0), (90, 1.0), (98, 0.3), (150, 0.3), (156, 0.9), (164, 0.2)], f, ease))


Animator(sp).bake(S["f0"], S["f1"], sp_pose, sp_face)
Animator(cn).bake(S["f0"], S["f1"], cn_pose, cn_face)

# ------------------------------------------------------------------ the camera: always travelling, chest high, wide
cam, cd = S["cam"], S["cam"].data
for idb in (cam, cd):
    if idb.animation_data:
        idb.animation_data_clear()
SHOTS = [  # frame, position, look-at, lens (mm on a 24 mm tall sensor)
    [(0, (4.6, -2.0, 2.62), (0.2, -1.75, 3.0), 21),
     (48, (4.1, -1.95, 2.66), (1.5, -1.6, 3.05), 22),
     (64, (3.65, -1.85, 2.78), (1.75, -1.72, 3.0), 23),
     (86, (3.3, -1.8, 2.85), (1.75, -1.75, 3.0), 25),  # pushed in on the hands
     (102, (3.75, -2.05, 2.85), (-1.8, -2.65, 3.05), 25)],  # pan to Connors calling, easing back so he slips out small
    [(CUT, (-4.4, -2.35, 3.0), (1.6, -2.1, 3.05), 25),  # the reverse, over Connors' shoulder
     (146, (-3.3, -1.5, 3.1), (0.7, -1.85, 3.02), 28),
     (179, (-2.9, -1.4, 3.1), (1.0, -1.7, 3.05), 32)],
]


def cr(p0, p1, p2, p3, t):
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3)


def cam_at(f):
    ks = SHOTS[0] if f < CUT else SHOTS[1]
    i = max([j for j in range(len(ks) - 1) if ks[j][0] <= f] or [0])
    f0, f1 = ks[i][0], ks[i + 1][0]
    t = ease(clamp((f - f0) / (f1 - f0))) * 0.5 + clamp((f - f0) / (f1 - f0)) * 0.5
    out = []
    for comp in (1, 2):
        P = [Vector(ks[max(0, min(len(ks) - 1, j))][comp]) for j in (i - 1, i, i + 1, i + 2)]
        out.append(cr(*P, t))
    return out[0], out[1], lerp(ks[i][3], ks[i + 1][3], ease(t))


def head_at(ch, P):
    r = P["root"]
    return Vector((r[0], r[1], DECK + ch.H * 0.9))


# focus: Spider-Man, pulled to Connors while he calls (shot A), Spider-Man again after the cut
bpy.context.scene.render.motion_blur_shutter = 0.3
cd.dof.use_dof = True
cd.dof.aperture_fstop = 3.2
cd.dof.focus_object = None
cam.rotation_mode = "QUATERNION"
bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"


def key_cam(f, at):
    pos, look, lens = cam_at(at)
    cam.location = pos
    cam.rotation_quaternion = (look - pos).to_track_quat("-Z", "Y")
    cd.lens = lens
    k = keyed([(90, 0.0), (101, 1.0)], at, ease) if at < CUT else 0.0
    tgt = head_at(sp, sp_pose(at)).lerp(head_at(cn, cn_pose(at)), k)
    cd.dof.focus_distance = (tgt - pos).length
    cam.keyframe_insert("location", frame=f)
    cam.keyframe_insert("rotation_quaternion", frame=f)
    cd.keyframe_insert("lens", frame=f)
    cd.keyframe_insert("dof.focus_distance", frame=f)


for f in range(S["f0"], S["f1"] + 1):
    key_cam(f, f)
# the cut: hold shot A to half a frame past its last frame, jump, so no frame's shutter spans the jump
key_cam(CUT - 0.5, CUT - 1)
key_cam(CUT - 0.49, CUT)
