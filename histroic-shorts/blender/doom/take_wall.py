# The Doom Short, take D (the end of line four, and line five): "and the Thing's a wall now. Cyclops came at him with the full power
# of the Phoenix, and he was actually winning, for about a second." One place (the plain under the Shield, by day), one take:
#   in: out of the day sky that take C's camera went off along, onto
#   1. the wall, from under it: a wall of orange rock as high as a tower, and in it a brow and two blue eyes, which look down at the plain
#   2. down his look to the plain: ONE framing for the whole fight, on one slow drift. Cyclops comes down out of the sky on fire ("came at
#      him"), the fire stands up behind him like wings ("Phoenix"), his beam drives Doom back step by step, one hand up ("winning");
#      Doom stands up straight in it and shuts his hand ("a second"): the beam goes back up itself, the fire goes out, Cyclops drops
#   3. one push by the lens, on the shut hand
#   out: in to a close-up of Doom's mask (dcommon.MASK), which take E opens on: the same mask, on his terrace
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dcommon as D
from dcommon import C, K, breath, key
import cast_doom
import kit
import mats
import people
import world as W
from cam import F, Whip
from cast3d import Animator, arm, armkeys, clamp, ease, fingers, lerp, stand

THING, WALL, CYC, CAME, PHX, WIN, ABOUT, SEC, EVEN = (C[k] for k in ("thing", "wall", "cyclops", "came", "phoenix", "winning", "about", "second", "even"))
A0, A1 = THING - D.JOIN, EVEN + D.JOIN
F0, F1 = A0 - 2, A1 + 2
sc = D.start(A0, A1)
rng = np.random.default_rng(11)
WY, WH = 75.0, 54.0              # the wall: how far off, how high
FACE = Vector((0, WY, 30.0))     # the Thing's eyes are at this height in it
BEAM0, BEAM1 = PHX + 8, SEC + 3  # his beam is on
SHUT = SEC                       # Doom's hand shuts
DROP = SEC + 4                   # Cyclops falls
DX0, DX1, CX, HOVER = 0.7, 1.25, -1.25, 0.55

# ------------------------------------------------------------------ the place: a dry plain, boulders, the wall across the whole of it, day
kit.sky("#F2C7A0", "#86B8EE", "#2F66C8", strength=1.1, clouds=0.3, cloud_lit="#FFFFFF", cloud_dark="#B8C4DC")
W.light("SUN", (0, 0, 0), -D.SUN_DIR, "#FFE2B4", 5.5, math.radians(1.6), "sun-light")
W.light("SUN", (0, 0, 0), Vector((0.5, -0.7, -0.35)), "#9FC0FF", 1.6, math.radians(6), "sky-rim", False)  # (from behind them: an edge of sky on everybody)
ground = D.rock("plain", "#B49A7C", 0.9, bump=0.5, scale=0.35)
stone_ = D.rock("boulder", "#8E7A68", 0.85, bump=0.6, scale=0.9)
thing = D.rock("thing", "#8A4A2A", 0.8, bump=0.5, scale=0.11)  # (far off, in the air of a hot day: duller than anybody in front of it)
dark = D.rock("thing-dark", "#3A1A0C", 0.9)
bm = bmesh.new()
bmesh.ops.create_grid(bm, x_segments=2, y_segments=2, size=400)
W.obj("plain", bm, ground)
bm = bmesh.new()
for at, r in [((-3.4, -5.2, 0.1), 0.55), ((3.3, -4.4, 0.05), 0.4), ((-5.5, 3.5, 0.3), 1.1), ((5.2, 5.0, 0.4), 1.4), ((-9, 9, 0.6), 2.0), ((10, 12, 0.7), 2.4), ((-2.5, 9, 0.2), 0.8), ((3.5, 15, 0.5), 1.8), ((-14, 20, 1.0), 3.2), ((16, 22, 1.0), 3.0)]:
    r_ = bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r, matrix=Matrix.Translation(at) @ Matrix.Diagonal((1.25, 1.0, 0.72, 1)))
    for v in r_["verts"]:
        v.co += Vector(rng.normal(size=3)) * r * 0.07
W.obj("boulders", bm, stone_, smooth=True)
# the wall is built of slabs of him, each one a little out of line; where his face is the slabs are smaller, and stand further out
bm = bmesh.new()
W.stone(bm, (0, WY + 3.5, WH / 2 - 1), (400, 3.0, WH - 2), (0, 0, 0), None)  # (what the slabs lie on: no sky between them)
z = 0.0
while z < WH:
    h = rng.uniform(4.6, 7.0)
    x = -190.0 + rng.uniform(0, 6)
    while x < 190:
        w = rng.uniform(6.5, 13.0)
        if not (abs(x + w / 2) < 16.0 and 13.0 < z + h / 2 < 43.0):
            W.stone(bm, (x + w / 2, WY + rng.uniform(0, 2.4), min(z + h / 2, WH)), (w - 0.3, 5.0, h - 0.3), (0, 0, rng.uniform(-0.03, 0.03)), rng, 0.1)
        x += w
    z += h
for zc in np.arange(14.5, 43.0, 3.4):
    for xc in np.arange(-14.8, 15.0, 3.7):
        if (abs(abs(xc) - 5.8) < 3.0 and abs(zc - FACE.z) < 2.4) or (abs(xc) < 8.0 and abs(zc - 19.4) < 1.2):  # (his eye sockets and his mouth stay open)
            continue
        W.stone(bm, (xc + rng.uniform(-0.2, 0.2), WY - 1.0 - rng.uniform(0, 1.2), zc), (3.44, 4.6, 3.16), (0, 0, rng.uniform(-0.05, 0.05)), rng, 0.1)
W.stone(bm, (0, WY - 4.4, FACE.z + 2.9), (25.0, 5.6, 3.6), (math.radians(-16), 0, 0), rng, 0.1)                   # his brow, heavy, low over both eyes
W.stone(bm, (0, WY - 3.8, FACE.z - 4.6), (4.8, 4.4, 5.2), (0, 0, 0), rng, 0.1)                                    # his nose
W.obj("wall", bm, thing, bevel=0.18)
bm = bmesh.new()
for at, size in [((-5.8, WY + 1.0, FACE.z), (6.8, 2.0, 5.2)), ((5.8, WY + 1.0, FACE.z), (6.8, 2.0, 5.2)), ((0, WY + 0.8, 19.4), (17.0, 2.0, 1.5))]:
    W.stone(bm, at, size, (0, 0, 0), None)
W.obj("wall-hollows", bm, dark)
eyes = []
for sx in (-1, 1):  # his eyes are blue, deep under the brow
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=1.45, location=(sx * 5.8, WY - 0.4, FACE.z - 0.5))
    p = bpy.context.object
    p.name = f"thing-eye{sx}"
    p.data.materials.append(mats.glow("thing-eye", "#3C8CFF", 1.5))
    W.plain(p.data)
    p.visible_shadow = False
    for q in p.data.polygons:
        q.use_smooth = True
    bm = bmesh.new()
    W.stone(bm, (sx * 5.8, WY - 1.8, FACE.z + 5.2), (7.0, 3.8, 5.2), (0, 0, 0), rng, 0.08)
    lid = W.obj(f"thing-lid{sx}", bm, thing, bevel=0.18)
    eyes.append((p, lid, Vector(p.location), Vector(lid.location)))
for f in range(F0, F1 + 1):
    down = K([(WALL + 2, 0), (WALL + 14, 1)], f)                          # he looks down at the plain: at Doom, then at whoever fights him
    side = K([(CAME - 10, 0.25), (CAME + 6, -0.35), (WIN, 0.2), (SEC + 6, 0.3)], f)
    blink = max(K([(WALL - 6, 0), (WALL - 3, 1), (WALL + 1, 0)], f), K([(PHX + 20, 0), (PHX + 23, 1), (PHX + 27, 0)], f))
    for p, lid, p0, l0 in eyes:
        p.location = p0 + Vector((1.0 * side, 0, -0.8 * down))
        p.keyframe_insert("location", frame=f)
        lid.location = l0 + Vector((0, 0, -0.5 * down - 3.6 * blink))
        lid.keyframe_insert("location", frame=f)

# ------------------------------------------------------------------ the two of them
DM, CY = cast_doom.doom(white_=True), people.cyclops()
print("BUILT", round(D.time.time() - D.T0, 1), "s")
YD, YC = -90, 90  # Doom faces Cyclops, Cyclops faces Doom
STEPS = [("L", WIN - 28), ("R", WIN - 19), ("L", WIN - 9), ("R", WIN)]  # his feet as the beam drives him back


def doom(f, lift=None):
    back = K([(BEAM0 + 4, 0), (WIN + 8, 1)], f)
    x = lerp(DX0, DX1, back)
    P = stand(DM, (x, 0), YD, wide=1.5, step=-0.22)
    for sd in "LR":  # each foot is where its last step left it, and is lifted over
        n = sum(1 for s, t in STEPS if s == sd and f >= t + 9)
        go = next((clamp((f - t) / 9) for s, t in STEPS if s == sd and t <= f < t + 9), 0.0)
        fx, fy, fz, yw = P["feet"][sd]
        P["feet"][sd] = (fx - (x - DX0) + (DX1 - DX0) * (n + ease(go)) / 2, fy, fz + 0.07 * math.sin(math.pi * go), yw)
    load = K([(BEAM0, 0), (BEAM0 + 6, 1), (ABOUT - 4, 1), (ABOUT + 10, 0)], f)   # he leans into it ... and then he does not have to
    up = K([(CYC, -12), (CAME + 6, -16), (BEAM0 - 2, -8), (BEAM0 + 6, 12), (ABOUT - 4, 12), (ABOUT + 10, -4), (DROP + 2, -2), (DROP + 9, 8), (EVEN - 2, 0)], f)  # up at him as he comes; his head down behind his hand; down at him on the ground
    P["hip_z"] = -0.10 * load
    P.update(spine=(12 * load, 0, 0), chest=(8 * load + breath(f, 1.3), 0, 0), neck=(up * 0.4, 0, 0), head=(up * 0.6, 0, 0))
    P.update(armkeys([(BEAM0 - 14, (4, 14, 0, 24, 0)), (BEAM0 - 1, (84, 8, 0, 22, -62)), (ABOUT, (80, 8, 0, 30, -60)), (ABOUT + 10, (90, 6, 0, 8, -50)), (SHUT + 6, (90, 6, 0, 10, -10)), (DROP + 12, (60, 8, 0, 30, 0)), (EVEN - 3, (6, 14, 0, 26, 0))], f, "L", fn=ease))
    P.update(armkeys([(BEAM0 - 6, (2, 13, 0, 26, 0)), (BEAM0 + 6, (-22, 26, 0, 48, 0)), (ABOUT, (-22, 26, 0, 48, 0)), (ABOUT + 12, (0, 14, 0, 28, 0))], f, "R", fn=ease))
    P.update(fingers("L", c=K([(BEAM0 - 14, 0.45), (BEAM0 - 1, 0.03), (SHUT - 4, 0.03), (SHUT + 3, 1.0), (DROP + 12, 1.0), (EVEN - 3, 0.45)], f), s=K([(BEAM0 - 14, 0.15), (BEAM0 - 1, 0.9), (SHUT - 4, 0.9), (SHUT + 3, 0.0)], f), t=0.5))
    P.update(fingers("R", c=K([(BEAM0, 0.5), (BEAM0 + 8, 1.0), (ABOUT + 12, 0.5)], f), s=0.0, t=0.2))
    return P


def doom_face(f):
    D.looks(DM, f, lid=K([(CYC, 6), (BEAM0, 10), (ABOUT, 10), (ABOUT + 8, 0), (EVEN, 4)], f), down=K([(CYC, -14), (BEAM0 + 6, 0), (DROP + 2, 0), (DROP + 9, 10), (EVEN - 2, 0)], f))


def cyclops(f, lift):
    u = 1 - (1 - clamp((f - (CYC - 6)) / (CAME + 4 - (CYC - 6)))) ** 2.2      # down out of the sky, slowing
    at = Vector((-40.0, 3.0, 22.0)).lerp(Vector((CX, 0, HOVER)), u)
    fall = clamp((f - DROP) / 7) ** 2                                         # the fire is gone: he drops
    at.z = lerp(at.z, 0.0, fall) + 0.04 * math.sin(f * 0.21) * (1 - fall)
    P = stand(CY, (at.x, at.y), YC, wide=1.1)
    hang = 1 - clamp((f - (DROP + 5)) / 4)
    for sd, (dy, dz, pt) in (("L", (0.10, 0.0, 30)), ("R", (-0.16, 0.16, 46))):  # in the air his feet hang, one knee up
        x, y, z, yw = P["feet"][sd]
        P["feet"][sd] = (x - 0.10 * hang * (1 if sd == "R" else 0), y, z + at.z + dz * hang, yw, pt * hang)
    P["root"] = (at.x, at.y, at.z, YC)
    flare = K([(PHX - 30, 0), (PHX - 4, 1), (BEAM1 - 2, 1), (BEAM1 + 5, 0)], f)
    shoot = K([(BEAM0 - 8, 0), (BEAM0, 1), (BEAM1 - 2, 1), (BEAM1 + 5, 0)], f)
    nod = K([(CYC, 14), (CAME + 4, 8), (BEAM0 - 6, -6), (BEAM0, 10), (BEAM1, 10), (BEAM1 + 6, -22), (DROP + 6, 20)], f)
    P.update(spine=(-10 * flare + 14 * shoot, 0, 0), chest=(-8 * flare + 10 * shoot + breath(f, 0.9), 0, 0), neck=(nod * 0.4, 0, 0), head=(nod * 0.6, 0, 0))
    for sd, k in (("L", 1.0), ("R", 0.9)):
        P.update(armkeys([(CYC - 6, (-30, 24, 0, 20, 0)), (CAME + 4, (-8, 20, 0, 40, 0)), (PHX - 28, (-8, 20, 0, 40, 0)), (PHX - 6, (-20 * k, 62, 0, 24, 0)), (BEAM0 - 8, (-20 * k, 62, 0, 24, 0)),
                          (BEAM0, (-38, 40 * k, 0, 62, 0)), (BEAM1, (-38, 40 * k, 0, 62, 0)), (BEAM1 + 8, (20, 30, 0, 30, 0)), (DROP + 9, (50, 34, 0, 60, 0)), (DROP + 16, (95, 72, 0, 50, 0))], f, sd, fn=ease))
        P.update(fingers(sd, c=K([(CYC, 0.9), (PHX - 28, 0.9), (PHX - 6, 0.1), (BEAM0 - 8, 0.1), (BEAM0, 1.0), (BEAM1, 1.0), (BEAM1 + 8, 0.3)], f), s=0.3, t=0.3))
    dive = 42 * (1 - u) ** 1.5                                               # head first on the way down; and at the end, down on his face
    th = dive + 86 * clamp((f - (DROP + 6)) / 11) ** 1.5
    if th > 0.01:
        toes = Vector((at.x + 0.16, at.y, 0.0)) if f > DROP else Vector((at.x, at.y, at.z + CY.hip_z))
        D.tilt(P, toes, YC, th)
        if lift and f in lift:
            D.shift(P, (0, 0, lift[f]))
    return P


def cyclops_face(f):
    k = getattr(getattr(CY.head_obj.data, "shape_keys", None), "key_blocks", None)
    if k and "open" in k:
        key(k["open"], "value", K([(BEAM0 - 4, 0), (BEAM0 + 2, 0.7), (BEAM1, 0.7), (BEAM1 + 5, 0.3)], f), f)


Animator(DM).bake(F0, F1, doom, doom_face)
Animator(CY).bake(F0, F1, lambda f: cyclops(f, None), cyclops_face)
lift = {}
for f in range(DROP, F1 + 1):  # the ground stops him: measured on the model
    sc.frame_set(f)
    lift[f] = max(0.0, -D.lowest(CY, ())[0])
print("FLOOR lifts him", round(max(lift.values()), 3), "m")
Animator(CY).bake(F0, F1, lambda f: cyclops(f, lift), cyclops_face)

# ------------------------------------------------------------------ the Phoenix: fire that stands up behind him like wings; his beam; Doom's hand
cp = lambda b, t=0.5: (lambda a, z: a.lerp(z, t))(*CY.bone_pts(b))
back = cp("chest", 0.6) + Vector((0, 0.10, 0))
spots = []
for sx, a0 in ((-1, -18), (1, 6)):  # two wings of fire, each a fan of feathers from his back: up, back and out (the far one stands higher, to be seen past the near one)
    for i in range(6):
        a = math.radians(a0 + 17 * i)
        d = Vector((sx * 0.42, 0.95 * math.cos(a), math.sin(a))).normalized()
        e = Vector((0, 0, 1)).rotation_difference(d).to_euler()
        spots.append(("chest", back + Vector((sx * 0.13, 0, 0.04 * i - 0.08)), 0.20 + 0.02 * i, 1.3 + 1.5 * math.sin(math.radians(25 + 28 * i)), tuple(math.degrees(v) for v in e)))
spots += [("head", cp("head", 0.9), 0.10, 0.5), ("forearm.L", cp("forearm.L"), 0.07, 0.3), ("forearm.R", cp("forearm.R"), 0.07, 0.3)]
flick = D.fire_on(CY, spots)
heat, power, hit = D.lamp("phoenix-light", "#FF8A32", 0.4), D.lamp("doom-power", "#38FF6A"), D.lamp("beam-light", "#FF2A1A", 0.2)
ruby = bpy.data.objects["cyclops-ruby"]
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=1.0, radius2=1.0, depth=1.0, matrix=Matrix.Translation((0, 0, 0.5)))
beam = W.obj("beam", bm, mats.glow("beam", "#FF1408", 0.95), smooth=True)   # (a metre long, from its foot: it is scaled to the length it has)
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=True, segments=40, radius1=1.0, radius2=1.0, depth=0.05)
ward = W.obj("ward", bm, mats.glow("ward", "#18E85A", 1.2), smooth=True)
for o in (beam, ward):
    o.visible_shadow = False
    o.rotation_mode = "QUATERNION"
hand_mid = sum(DM.bone_pts("hand.L"), Vector()) / 2
D.cloth(DM, F0, F1, blow=lambda f: (0.22 * K([(BEAM0, 0), (BEAM0 + 6, 1), (BEAM1, 1), (BEAM1 + 10, 0)], f), 0, 0))
for f in range(F0, F1 + 1):
    sc.frame_set(f)
    on = K([(CYC - 6, 0.35), (PHX - 30, 0.35), (PHX - 4, 1.0), (PHX + 4, 1.12), (PHX + 12, 1.0), (BEAM1 - 1, 1.0), (BEAM1 + 7, 0.0)], f)
    flick(f, on)
    ch = D.rest(CY, "chest", cp("chest"))
    heat.location = ch + Vector((0.5, -0.4, 0.3))
    heat.keyframe_insert("location", frame=f)
    key(heat.data, "energy", 240 * on * (1 + 0.1 * math.sin(f * 1.7)), f)
    eye = sum((ruby.matrix_world @ Vector(v) for v in ruby.bound_box), Vector()) / 8
    look = (CY.rig.ob.matrix_world @ CY.rig.ob.pose.bones["head"].matrix).to_3x3() @ CY.rig.ob.data.bones["head"].matrix_local.to_3x3().inverted() @ Vector((0, -1, 0))
    palm = D.rest(DM, "hand.L", hand_mid) + Vector((-0.10, 0, 0))
    full = (palm - eye).length - 0.06
    grow = K([(BEAM0, 0), (BEAM0 + 4, 1)], f)                         # out of the visor's face, the way he looks
    gone = K([(SHUT + 1, 0), (BEAM1 + 1, 1)], f)                      # ... and back up itself when Doom's hand shuts
    a = eye + look * 0.03
    d = (palm - a).normalized()
    length = full * grow * (1 - gone)
    beam.location, beam.rotation_quaternion = a, d.to_track_quat("Z", "Y")
    beam.scale = (0.075 * min(1, grow * 4) * (1 - gone ** 3) + 1e-4,) * 2 + (max(length, 1e-4),)
    there = K([(BEAM0 + 3, 0), (BEAM0 + 5, 1), (SHUT + 1, 1), (SHUT + 4, 0)], f)
    ward.location, ward.rotation_quaternion = palm - d * 0.03, d.to_track_quat("Z", "Y")
    ward.scale = (max(0.42 * there * (1 + 0.06 * math.sin(f * 1.9)), 1e-4),) * 2 + (1,)
    for o in (beam, ward):
        for path in ("location", "rotation_quaternion", "scale"):
            o.keyframe_insert(path, frame=f)
    power.location = palm + Vector((-0.06, -0.12, 0))
    power.keyframe_insert("location", frame=f)
    key(power.data, "energy", K([(BEAM0 - 10, 0), (BEAM0 - 1, 18), (BEAM0 + 5, 24), (SHUT, 24), (SHUT + 3, 34), (DROP + 10, 0)], f), f)
    hit.location = palm + Vector((-0.25, -0.2, 0.05))
    hit.keyframe_insert("location", frame=f)
    key(hit.data, "energy", 60 * there, f)

# ------------------------------------------------------------------ the camera
cam = D.camera()
mp, ml = D.mask_cam(DM, EVEN)
under = Vector((-4.0, -18.0, 1.6))
face = FACE + Vector((0, 0, -3.0))
wide = Vector((-0.95, -6.4, 1.3))
mid = Vector((-0.28, 0, 1.8))
Whip(cam, [
    F(A0 - 1, THING - 2, under, face + Vector((-60, 0, 48)), 30),                                                               # (out of the sky take C's camera went off along)
    F(THING + 8, CYC - 9, under, face, 30, vel=(0.004, 0.012, 0), foc=face),                                                     # 1. the wall, and what looks out of it
    F(CYC + 3, ABOUT + 2, wide, mid, 24, vel=(0.009, 0, 0.0008), via=(0, -1.5, 1.0), foc=Vector((0, 0, 1.6))),                   # 2. the fight: one framing, one slow drift
    F(SHUT - 3, DROP + 3, Vector((-0.25, -5.6, 1.4)), Vector((-0.1, 0, 1.6)), 27, foc=Vector((DX1, 0, 1.6))),                      # 3. one push, on the hand that shuts
    F(EVEN - 3, A1 + 1, mp, ml, D.MASK["lens"], foc=ml, via=(0, -0.6, 0.2)),                                                     # out: his mask
], fstop=4.0, shakes=[(BEAM0 + 4, 0.35)]).bake(A0, A1)
H = r"^(palm|glove|f\d+[ab]|t[ab])\.[LR]$"
D.finish([DM, CY], [(DM, H, D.DOOM_SELF), (CY, H, D.PEOPLE_SELF)])
if len(D.A) > 4 and D.A[4]:
    low = min((D.lowest(CY, ()) + (f,) for f in range(DROP, A1 + 1) if not sc.frame_set(f)), default=(0, "", 0))
    print("FLOOR lowest", round(low[0], 3), low[1], "at", low[2])
