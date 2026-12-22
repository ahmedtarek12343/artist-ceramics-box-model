# The Doom Short's hook as a 5-second test of the new look: "Thanos said no to Doctor Doom in Secret Wars, and Doom finished him in
# one move." One place, one take: over Doom's shoulder at Thanos saying no, along the two of them to Doom's mask, back to both for
# the one move, and down to the floor with Thanos. Every beat is taken from a cue of the owner's recording.
#   blender -b -P blender/doom/hook.py -- <out folder> [scale % 50] [samples 16] [frames for check stills: 12,24,...] [check: a-b/step]
# check: every one of those frames is measured for bodies passing through each other, hands through their own body, Thanos through the floor
#   blender -b <out folder>/hook.blend -o <out folder>/fr/#### -s 0 -e 156 -a       the frames
import json
import math
import os
import sys
import time

import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "looktest"), os.path.join(HERE, "..", "lib"), os.path.join(HERE, "..", "arms", "shots")]
import cast_doom
import castle
import dcommon as D
import kit
import marks
import world
from cam import F, Whip
from cast3d import Animator, armkeys, clamp, ease, fingers, keyed, lerp, stand

a = sys.argv[sys.argv.index("--") + 1:]
out, scale, spp = os.path.abspath(a[0]), int(a[1]) if len(a) > 1 else 50, int(a[2]) if len(a) > 2 else 16
stills = [int(v) for v in a[3].split(",")] if len(a) > 3 and a[3] else []
C = json.load(open(os.path.join(HERE, "..", "..", "src", "data", "doomfeats.timeline.json")))["cues"]
NO, DOOM, HIT, END = C["no"], C["doom"], C["finished"], C["then"]
FALL, LAND = HIT + 7, HIT + 42  # the hand stays on him; he goes over slowly enough to watch, and is down as "one move" ends
JA = marks.marks(C)["J_AB"]  # where the next take takes over: the camera is on the moon by then
F0, F1 = -2, JA + marks.JOIN + 2

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = kit.S["sc"] = bpy.context.scene
sc.frame_start, sc.frame_end = 0, JA + marks.JOIN
t0 = time.time()
castle.build()
DM, TH = cast_doom.doom(white_=True), cast_doom.thanos()  # (Secret Wars: he is God Emperor Doom, in white)
print("BUILT", round(time.time() - t0, 1), "s,", sum(len(o.data.vertices) for o in bpy.data.objects if o.type == "MESH"), "vertices")

AX = Vector((-0.30, -0.954, 0)).normalized()  # from Doom to Thanos
PD = Vector((0.15, -2.75, 0))                 # Doom, on the carpet between two columns
YD = math.degrees(math.atan2(AX.x, -AX.y))
YT = YD + 180
HEEL = Vector((0, 0.16, 0))                   # what Thanos falls over
K = lambda keys, f: keyed(keys, f, ease)
breath = lambda f, ph=0.0: math.sin(f / 30 * 2 * math.pi / 3.2 + ph)

# where Doom's hand lands: the middle of Thanos's breastplate, found on the model itself; it rides his trunk
pl = bpy.data.objects["thanos-plate"]
bpy.context.view_layer.update()
mw = pl.matrix_world
ok, at, n, _ = pl.ray_cast(mw.inverted() @ Vector((0.03, -2.0, TH.hip_z + 0.70 * (TH.neck_z - TH.hip_z))), mw.inverted().to_3x3() @ Vector((0, 1, 0)))
assert ok, "no breastplate under the hand"
CHEST = TH.rig.empty("thanos-hit", mw @ at + (mw.to_3x3() @ n).normalized() * 0.065, "spine")  # (his wrist stands this far off the plate)
BASE = {(ch.name, k): (e.location.copy(), Vector(e.rotation_euler)) for ch in (DM, TH) for k, e in ch.face.items()}


def face(ch, f, k, loc=(0, 0, 0), rot=(0, 0, 0)):
    e, (l, r) = ch.face[k], BASE[ch.name, k]
    e.location, e.rotation_euler = l + Vector(loc), r + Vector([math.radians(v) for v in rot])
    e.keyframe_insert("location", frame=f)
    e.keyframe_insert("rotation_euler", frame=f)


# ------------------------------------------------------------------ Thanos: steps in, cuts the air with his hand, sees it coming, goes down like a tree
def thanos(f, dist, lift):
    PT = PD + AX * dist
    u = ease((f - (NO - 34)) / 20)  # the last step in
    P = stand(TH, (PT.x, PT.y), YT, wide=1.45, step=0.18)
    x, y, z, yw = P["feet"]["L"]
    P["feet"]["L"] = (x + AX.x * 0.55 * (1 - u), y + AX.y * 0.55 * (1 - u), z + 0.10 * math.sin(math.pi * u), yw)
    P["root"] = (PT.x + AX.x * 0.30 * (1 - u), PT.y + AX.y * 0.30 * (1 - u), 0.0, YT)
    P["hip_z"] = -0.035 * math.sin(math.pi * clamp((f - (NO - 18)) / 12))
    lean = K([(0, -0.5), (NO - 6, -0.7), (NO, 0.5), (NO + 12, 0.6), (HIT - 10, 1.0), (HIT - 3, 0.5), (HIT, 0.5), (HIT + 3, -1.7), (HIT + 10, -1.0), (LAND, -0.2)], f)  # over Doom, then bent back by the hand
    shake = 0.0  # (his "no" is his fist now: the owner on preview v3, "the hook is weak")
    nod = K([(0, 14), (HIT - 8, 14), (HIT - 2, 5), (HIT + 2, 27), (HIT + 9, -10), (LAND - 2, -14), (LAND + 1, 10), (LAND + 6, -3), (LAND + 12, 0)], f)
    # he throws it with his whole trunk: the right shoulder comes round and forward into the blow. (Square to Doom,
    # the straight line from his shoulder to Doom's face ran through his own chest plate.)
    tw = 34 * K([(0, 0), (NO - 5, 0), (NO, 1.0), (NO + 9, 1.0), (NO + 22, 0)], f)
    P.update(spine=(6 * lean, 0.4 * tw, 0), chest=(6 * lean + 1.2 * breath(f), 0.6 * tw, 0), neck=(nod * 0.3, shake * 0.3 - 0.4 * tw, 0), head=(nod * 0.7, shake * 0.7 - 0.6 * tw, 0))  # (his eyes stay on Doom)
    # his fist is already back beside his head on frame 0; it comes down at Doom's face and stops on the shield (the arm's IK, below)
    P.update(armkeys([(NO - 36, (30, 40, -20, 112, 0)), (NO - 12, (40, 62, -28, 122, 0)), (NO - 4, (42, 64, -28, 124, 0)), (NO, (78, 34, 0, 12, 0)), (NO + 9, (56, 40, 0, 80, 0)),  # (and he takes it BACK to himself first: let go straight, the hand swung on into Doom's mask)
                       # (elbow out to the side: folded tighter, the forearm was inside his shoulder plate)
                      (NO + 22, (4, 20, 0, 34, 0)), (HIT - 8, (4, 20, 0, 34, 0)), (HIT - 1, (-22, 30, 0, 60, 0)), (HIT + 7, (-8, 36, 0, 50, 0)),  # (he starts back from the hand: the arm no longer hides where it lands)
                      (HIT + 15, (16, 38, 0, 36, 0)), (LAND - 8, (58, 34, 0, 34, 0)),  # (his arms go slack and trail; forward, they read as a punch)
                      (LAND + 2, (40, 40, 0, 22, 0)), (LAND + 9, (-9, 38, 0, 14, 0))], f, "R", fn=ease))
    P.update(armkeys([(0, (-4, 20, 0, 30, 0)), (HIT + 3, (-6, 20, 0, 32, 0)), (HIT + 10, (6, 32, 0, 44, 0)), (HIT + 18, (12, 36, 0, 34, 0)), (LAND - 5, (52, 36, 0, 30, 0)), (LAND + 4, (36, 42, 0, 22, 0)),
                      (LAND + 12, (-9, 40, 0, 14, 0))], f, "L", fn=ease))
    P.update(fingers("R", c=K([(0, 1.0), (HIT, 1.0), (HIT + 6, 0.2), (LAND + 10, 0.35)], f), s=0.1, t=0.5))
    P.update(fingers("L", c=K([(HIT, 1.0), (HIT + 6, 0.2), (LAND + 10, 0.35)], f), s=0.2, t=0.2))
    th = 0.0 if f <= FALL else 90 * ((f - FALL) / (LAND - FALL)) ** 1.6 if f < LAND else 90 - 4 * math.sin(math.pi * clamp((f - LAND) / 8))
    if th > 0:  # the whole of him turns over his heels, faster and faster; the floor stops his back
        Rz = Matrix.Rotation(math.radians(YT), 4, "Z")
        M = Matrix.Translation(PT) @ Rz @ Matrix.Translation(HEEL) @ Matrix.Rotation(math.radians(-th), 4, "X") @ Matrix.Translation(-HEEL) @ Rz.inverted() @ Matrix.Translation(-PT)
        up = Vector((0, 0, lift.get(f, 0.0)))
        r = M @ Vector(P["root"][:3]) + up
        P["root"] = (r.x, r.y, r.z, YT, -th)
        g = ease((f - (LAND - 3)) / 9)  # his legs come to rest on the floor
        for sd in "LR":
            x, y, z, yw = P["feet"][sd]
            q = M @ Vector((x, y, z)) + up
            P["feet"][sd] = (q.x, q.y, max(lerp(q.z, 0.21, g), 0.19 * clamp((th - 50) / 30)), yw, -th)  # (a heel lies on the floor, not in it)
    return P


def thanos_face(f):
    anger = K([(0, 1), (HIT - 9, 1), (HIT - 3, -0.6), (HIT + 8, -1.0), (HIT + 16, -0.2), (LAND, 0)], f)  # brows down in anger, up when he sees the hand
    lid = K([(0, 12), (HIT - 9, 14), (HIT - 3, -8), (HIT + 4, -8), (HIT + 13, 80)], f)                   # ... and his eyes shut
    down = K([(0, 16), (HIT - 10, 16), (HIT - 3, 24), (HIT + 3, 0)], f)
    jaw = max(K([(NO - 6, 0), (NO - 1, 0.85), (NO + 4, 0.55), (NO + 10, 0)], f), K([(HIT - 1, 0), (HIT + 3, 1.0), (HIT + 14, 0.45)], f))
    for sd, sx in (("L", 1), ("R", -1)):
        face(TH, f, f"brow.{sd}", (0, 0, -0.008 * anger), (0, -sx * (14 * max(anger, 0) - 6 * max(-anger, 0)), 0))
        face(TH, f, f"lid.{sd}", rot=(lid, 0, 0))
        face(TH, f, f"eye.{sd}", rot=(down, 0, 0))
    k = TH.head_obj.data.shape_keys.key_blocks["open"]
    k.value = jaw
    k.keyframe_insert("value", frame=f)


# ------------------------------------------------------------------ Doom: stands, looks, lifts an open hand, draws it back and puts it on his chest
def doom(f, dist, lift=None):
    go = K([(HIT - 6, 0), (HIT, 1), (HIT + 10, 1), (END, 0.45)], f)        # his weight goes into it
    wind = K([(HIT - 17, 0), (HIT - 8, 1), (HIT - 4, 1), (HIT, 0)], f)     # ... after going back first
    P = stand(DM, (PD.x, PD.y), YD, wide=1.45, step=-0.14)
    P["root"] = (PD.x + AX.x * (0.15 * go - 0.05 * wind), PD.y + AX.y * (0.15 * go - 0.05 * wind), 0.0, YD)
    P["hip_z"] = -0.02 * wind - 0.04 * go
    tw = 16 * wind - 14 * go
    up = K([(0, 5), (DOOM + 3, 5), (DOOM + 16, -11), (DOOM + 22, -9), (HIT - 8, -9), (HIT, -4), (HIT + 12, -4), (HIT + 30, 10), (END, 13)], f)  # chin up at the taller man, then down at him on the floor
    tilt = K([(DOOM + 14, 0), (DOOM + 26, 7), (HIT - 21, 7), (HIT - 8, 0)], f)
    aside = K([(0, 24), (DOOM + 2, 24), (DOOM + 15, -3), (DOOM + 21, 0)], f)  # he was not even looking at him: at the "no" his head comes round
    P.update(spine=(-3 * wind + 7 * go, tw * 0.4, 0), chest=(-2 * wind + 6 * go + breath(f, 1.3), tw * 0.6, 0), neck=(up * 0.35, -tw * 0.5 + aside * 0.4, tilt * 0.4), head=(up * 0.65, -tw * 0.5 + aside * 0.6, tilt * 0.6))
    P.update(armkeys([(0, (2, 12, 0, 22, 0)), (HIT - 40, (2, 12, 0, 22, 0)), (HIT - 27, (26, 26, -22, 114, -25)), (HIT - 9, (34, 46, -30, 138, WR)),  # (the hand goes UP beside his head, elbow out: drawn back, it went through his cape)
                      (HIT - 4, (36, 48, -30, 140, WR)), (HIT, (112, 6, 0, 14, WR)), (HIT + 10, (112, 6, 0, 14, WR)), (LAND, (100, 10, 0, 24, WR * 0.5)), (END + 16, (10, 14, 0, 28, 0))], f, "L", fn=ease))  # (his hand is still out when Thanos lands)
    P.update(armkeys([(0, (0, 12, 0, 24, 0)), (HIT - 8, (4, 16, 0, 36, 0)), (HIT, (2, 20, 0, 52, 0)), (HIT + 14, (2, 18, 0, 46, 0)), (END, (0, 13, 0, 26, 0))], f, "R", fn=ease))
    P.update(fingers("L", c=K([(0, 0.45), (HIT - 40, 0.45), (HIT - 27, 0.12), (HIT - 9, 0.25), (HIT, 0.04), (HIT + 10, 0.04), (END + 10, 0.4)], f),
                     s=K([(0, 0.15), (HIT - 40, 0.15), (HIT - 27, 0.8), (HIT - 2, 0.15), (END, 0.2)], f), t=0.6))
    P.update(fingers("R", c=0.9, s=0.0, t=0.1))
    return P


def doom_face(f):
    lid = K([(0, 4), (DOOM + 2, 4), (DOOM + 6, 0), (DOOM + 18, 0), (DOOM + 27, 8), (HIT - 6, 8), (HIT, 0), (HIT + 10, 0), (HIT + 24, 5)], f)  # his eyes narrow at the "no"
    look = K([(0, -24), (HIT + 12, -24), (HIT + 28, 14)], f)
    for sd in "LR":
        face(DM, f, f"lid.{sd}", rot=(lid, 0, 0))
        face(DM, f, f"eye.{sd}", rot=(look, 0, 0))


def bake(dist, lift):
    Animator(TH).bake(F0, F1, lambda f: thanos(f, dist, lift), thanos_face)
    Animator(DM).bake(F0, F1, lambda f: doom(f, dist), doom_face)


def lowest(ch, skip=("shoe", "shin", "thigh")):
    dg = bpy.context.evaluated_depsgraph_get()
    best = (9.0, "")
    for o in ch.rig.parts:
        if o.type != "MESH" or any(k in o.name for k in skip):
            continue
        e = o.evaluated_get(dg)
        co = np.empty(len(e.data.vertices) * 3)
        e.data.vertices.foreach_get("co", co)
        z = (np.c_[co.reshape(-1, 3), np.ones(len(co) // 3)] @ np.array(e.matrix_world).T)[:, 2].min()
        best = min(best, (z, o.name))
    return best


WR = -70.0  # how far his wrist bends back at the hit: found below, on the breastplate
# pass 1: how far his arm reaches; pass 2: where the floor is under Thanos; pass 3: the film
dist = 1.12
arm_len = sum((DM.bone_pts(f"{b}.L")[1] - DM.bone_pts(f"{b}.L")[0]).length for b in ("upperarm", "forearm"))
for _ in range(2):
    bake(dist, {})
    sc.frame_set(HIT)
    reach = (CHEST.matrix_world.translation - DM.rig.ob.matrix_world @ DM.rig.ob.pose.bones["upperarm.L"].head).length
    print("REACH", round(reach, 3), "of an arm of", round(arm_len, 3), "at", round(dist, 3))
    dist -= reach - arm_len * 0.94
bake(dist, {})
lift = {}
for f in range(FALL, F1 + 1):
    sc.frame_set(f)
    z, nm = lowest(TH)
    lift[f] = max(0.0, -z)
print("FLOOR lifts him", round(max(lift.values()), 3), "m; lowest at the end:", nm)
bake(dist, lift)
PT = PD + AX * dist
c = DM.rig.ob.pose.bones["forearm.L"].constraints.new("IK")  # his hand goes to the spot on the other body, and stays on it while it moves
c.name, c.target, c.chain_count = "reach", CHEST, 2
for f, v in ((HIT - 5, 0.0), (HIT, 1.0), (FALL + 12, 1.0), (FALL + 24, 0.0)):  # (it lets go when he has fallen out of reach)
    c.influence = v
    c.keyframe_insert("influence", frame=f)
# the palm lies ON the plate, fingers up: of the wrist's bends, the one that leaves every knuckle and fingertip just off the metal on
# every frame the hand is there (he bends back under it, then comes forward again)
ob, inv, worst = DM.rig.ob, None, {}
off = lambda p: (lambda r: (inv @ p - r[1]).dot(r[2]))(pl.closest_point_on_mesh(inv @ p))  # how far a point stands in front of the plate
for f in (HIT, HIT + 3, HIT + 6, HIT + 10, FALL + 4):
    sc.frame_set(f)
    inv = pl.matrix_world.inverted()
    for w in range(-90, 91, 5):
        ob.pose.bones["hand.L"].rotation_euler = (math.radians(-w), 0, 0)
        bpy.context.view_layer.update()
        pts = [ob.matrix_world @ ob.pose.bones[b].tail for b in ("hand.L", "f0a.L", "f1a.L", "f2a.L", "f3a.L", "f0b.L", "f1b.L", "f2b.L", "f3b.L")]
        up = pts[6].z > (ob.matrix_world @ ob.pose.bones["hand.L"].head).z
        worst[w] = min(worst.get(w, 9.0), min(off(p) for p in pts) if up else -9.0)
fits = [(abs(d - 0.03), w, round(d, 3)) for w, d in worst.items()]
print("WRIST", min(fits))
WR = float(min(fits)[1])
Animator(DM).bake(F0, F1, lambda f: doom(f, dist), doom_face)

# The hook's first event (the owner on preview v3: "I feel the hook is weak": two men stood for three seconds before anything happened).
# Thanos's fist comes down at Doom's face on the word "no" and stops dead on a shield a hand from the mask; Doom is not even looking.
sc.frame_set(NO)
_mk = bpy.data.objects["doom-mask"]
MASK0 = sum((_mk.matrix_world @ Vector(v) for v in _mk.bound_box), Vector()) / 8
STOP = MASK0 + AX * 0.24                                   # the shield
FIST = bpy.data.objects.new("thanos-fist", None)
sc.collection.objects.link(FIST)
FIST.location = MASK0 + AX * 0.44 + Vector((0, 0, 0.02))     # where his wrist stops: his knuckles are on the shield
c2 = TH.rig.ob.pose.bones["forearm.R"].constraints.new("IK")
c2.name, c2.target, c2.chain_count = "strike", FIST, 2
for f, v in ((NO - 4, 0.0), (NO, 1.0), (NO + 9, 1.0), (NO + 16, 0.0)):
    c2.influence = v
    c2.keyframe_insert("influence", frame=f)
ward, wphase, wamt = D.ward()
ward.location, ward.rotation_quaternion = STOP, AX.to_track_quat("Z", "Y")   # (its back to the fist)
wlight = D.lamp("ward-light", "#38FF6A")
wlight.location = STOP + AX * 0.1
for f in range(F0, F1 + 1):
    k = K([(NO - 2, 0), (NO, 1.5), (NO + 3, 1.0), (NO + 9, 1.0), (NO + 17, 0)], f)
    ward.scale = (max(0.32 * min(k, 1.2), 1e-4),) * 3
    ward.keyframe_insert("scale", frame=f)
    D.key(wphase.outputs[0], "default_value", 0.55 * f, f)
    D.key(wamt.outputs[0], "default_value", min(k, 1.0), f)
    D.key(wlight.data, "energy", 40 * k, f)


def rest(ch, bone, pt):
    """Where a point of his rest pose is now, carried by a bone."""
    pb = ch.rig.ob.pose.bones[bone]
    return ch.rig.ob.matrix_world @ pb.matrix @ pb.bone.matrix_local.inverted() @ Vector(pt)


D.cloth(DM, F0, F1)  # (the same cloth as every take: a soft spring, a ripple, smoothed)
# his power is a green light in his open hand: it is what makes the hand read from far off, and it lights what it comes near
hot = bpy.data.lights.new("doom-power", "POINT")
hot.color, hot.shadow_soft_size, hot.use_shadow = (0.22, 1.0, 0.42), 0.09, False
glow = bpy.data.objects.new("doom-power", hot)
sc.collection.objects.link(glow)
hand_mid = sum(DM.bone_pts("hand.L"), Vector()) / 2
for f in range(F0, F1 + 1):
    sc.frame_set(f)
    h = rest(DM, "hand.L", hand_mid)
    glow.location = h + (CHEST.matrix_world.translation - h).normalized() * 0.07  # in front of his palm, on the side of the man it is for
    glow.keyframe_insert("location", frame=f)
    hot.energy = K([(HIT - 36, 0), (HIT - 24, 7), (HIT - 6, 11), (HIT, 50), (FALL, 50), (FALL + 14, 0)], f)  # (a light, never a flash)
    hot.keyframe_insert("energy", frame=f)

# ------------------------------------------------------------------ the set for this shot: the fire's light on the two of them, snow that falls
key = bpy.data.objects["fire-key"]
mid = (PD + PT) / 2
key.rotation_euler = (Vector((mid.x, mid.y, 1.75)) - key.location).to_track_quat("-Z", "Y").to_euler()
key.data.energy = 1300
fl = bpy.data.objects["flakes"]
fl2 = fl.copy()
sc.collection.objects.link(fl2)
for f in range(F0, F1 + 1):
    for o, z0 in ((fl, 0.0), (fl2, 8.9)):
        o.location = (0.006 * f, 0.004 * f, z0 - 0.028 * f)
        o.keyframe_insert("location", frame=f)

# ------------------------------------------------------------------ the camera
def centre(name, f):
    sc.frame_set(f)
    o = bpy.data.objects[name]
    return sum((o.matrix_world @ Vector(v) for v in o.bound_box), Vector()) / 8


hT, mD = centre("thanos-head", NO), centre("doom-mask", DOOM + 24)
sc.frame_set(HIT + 3)
palm = CHEST.matrix_world.translation.copy()
cd = bpy.data.cameras.new("cam")
cd.clip_start, cd.clip_end, cd.sensor_fit, cd.sensor_height = 0.05, 12000, "VERTICAL", 24.0
cam = bpy.data.objects.new("cam", cd)
sc.collection.objects.link(cam)
sc.camera = cam
LEFT = Vector((-AX.y, AX.x, 0))  # Doom's left: the side the camera keeps to
high = PD + AX * 1.42 + LEFT * 0.56 + Vector((0, 0, 2.56))
both = mid - AX * 0.08 + Vector((0, 0, 1.62))
side = mid + LEFT * 3.35 + Vector((0, 0, 1.40))  # square to the two of them, far enough for a man of two and a half metres: both whole, the hand between them
# The camera, as in the owner's reference (preview v2: "our camera movements and transitions are so harsh also our hook could be better"):
# the film opens wide and is ALREADY going in, and is on Thanos's face inside a second; every move after that is a push in, a pull out or
# a turn round somebody, with its subject in the middle all the way; it never crosses to the other side of the two of them.
wide0 = PD - AX * 2.7 + LEFT * 1.30 + Vector((0, 0, 2.05))
fallen = PT + AX * 4.8 + Vector((-0.10, 0, 0.48))
Whip(cam, [
    F(-10, -10, wide0, hT + Vector((0, 0, -0.35)), 26, foc=hT),  # (wide: the giant with his fist back, Doom small in front of him)                                                                      # (before the film: so that frame 0 is already moving)
    F(16, NO + 6, PD + LEFT * 2.3 - AX * 0.35 + Vector((0, 0, 1.78)), STOP + AX * 0.18 + Vector((0, 0, 0.14)), 24, vel=LEFT * -0.006, foc=STOP),   # in beside Doom's head: the fist comes down, and stops on the shield
    F(DOOM, HIT - 28, high, mD, 50, vel=(mD - high).normalized() * 0.007, via=LEFT * 0.9 + Vector((0, 0, 0.1)), foc=mD),          # along the two of them, wide of both, up over Thanos's shoulder: Doom's mask, looking up at him
    F(HIT - 13, HIT - 3, side, both, 20, vel=LEFT * -0.012, foc=both),                                                               # straight back out to the side, to see both: the hand goes back
    F(HIT + 1, HIT + 8, side - LEFT * 1.0, palm + Vector((0, 0, -0.12)), 27, foc=palm),                                              # in on the one move, and it holds while the hand is on him
    F(HIT + 20, LAND + 1, fallen, PD + Vector((-0.25, -0.9, 1.2)), 30, vel=(0.001, 0.003, 0), via=(0.9, -0.5, 0.2), foc=PD + Vector((0, 0, 1.5))),  # to where he will land: he comes down at us
    F(JA - 5, JA + marks.JOIN + 1, fallen + Vector((2.5, 0, 1.9)), castle.MOON, marks.lens(marks.FRAC_AB, 17.0, (castle.MOON - fallen).length), foc=castle.MOON),  # out: up over the fire bowl to the moon, which take B's first Earth is
], fstop=2.8, shakes=[(NO, 0.5), (HIT, 0.4), (LAND, 0.6)]).bake(0, JA + marks.JOIN)
sc.frame_set(0)  # the film's first picture: the last take ends on it (the Short loops)
os.makedirs(out, exist_ok=True)
json.dump(dict(pos=list(cam.matrix_world.translation), dir=list(-cam.matrix_world.col[2].xyz), lens=cd.lens, foc=cd.dof.focus_distance, fire=list(key.rotation_euler)), open(os.path.join(out, "hook0.json"), "w"))
world.eevee(spp, scale)
os.makedirs(out, exist_ok=True)
if len(a) > 4 and a[4]:
    from v4common import HANDS_RE, clash
    (fa, fb), st = (int(v) for v in a[4].split("/")[0].split("-")), int(a[4].split("/")[1])
    clash([DM, TH], range(fa, fb + 1, st), [(DM, HANDS_RE, r"^(tunic|skirt|hood|mask|cape|belt|hips|thigh\.[LR])$"), (TH, HANDS_RE, r"^(torso|plate|head|helmet|belt|hips|thigh\.[LR])$")])
    low = (9.0, "", 0)
    for f in range(fa, fb + 1, st):
        sc.frame_set(f)
        low = min(low, lowest(TH, ()) + (f,))
    print("FLOOR lowest", round(low[0], 3), low[1], "at", low[2])
for f in stills:
    sc.frame_set(f)
    sc.render.filepath = os.path.join(out, "st", f"f{f:04d}.png")
    bpy.ops.render.render(write_still=True)
    print("STILL", f)
sc.render.filepath = os.path.join(out, "fr", "")
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, "hook.blend"))
print("SAVED", round(time.time() - t0, 1), "s")
