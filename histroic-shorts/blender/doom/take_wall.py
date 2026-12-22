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
DX0, DX1, CX, HOVER = 0.55, 1.05, -1.05, 0.55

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
# The wall is the Thing (preview v1 read "like brickwork with eyes"): his hide, plates of orange rock of every shape with deep cracks
# between them, and his face pushed out of it: a heavy brow, two sockets, a flat nose, cheeks, a wide shut mouth. One sculpted skin where
# the camera looks; plain slabs carry it on to both sides, far out of the picture.
bm = bmesh.new()
W.stone(bm, (0, WY + 3.5, WH / 2 - 1), (400, 3.0, WH - 2), (0, 0, 0), None)  # (what it all lies on: no sky through it)
PW, GR = 50.0, 0.3
z = 0.0
while z < WH:
    h = rng.uniform(4.6, 7.0)
    x = -190.0 + rng.uniform(0, 6)
    while x < 190:
        w = rng.uniform(6.5, 13.0)
        if abs(x + w / 2) > PW + 2:
            W.stone(bm, (x + w / 2, WY + rng.uniform(0, 2.4), min(z + h / 2, WH)), (w - 0.3, 5.0, h - 0.3), (0, 0, rng.uniform(-0.03, 0.03)), rng, 0.1)
        x += w
    z += h
W.obj("wall", bm, thing, bevel=0.18)
xs, zs = np.arange(-PW, PW + GR, GR), np.arange(0, WH + GR, GR)
X, Z = np.meshgrid(xs, zs)
Z = Z * ((WH + 1.8 * np.sin(xs * 0.21) + 1.2 * np.sin(xs * 0.53 + 1.0)) / WH)[None, :]  # (its top is not a ruled line)
sx, sz = np.meshgrid(np.arange(-PW - 5, PW + 6, 4.6), np.arange(-3, WH + 7, 4.2))
seeds = (np.c_[sx.ravel(), sz.ravel()] + rng.uniform(-1.9, 1.9, (sx.size, 2))).astype(np.float32)
P = np.c_[X.ravel(), Z.ravel()].astype(np.float32)
f1, f2, cid = (np.empty(len(P), t_) for t_ in (np.float32, np.float32, np.int64))
for a in range(0, len(P), 8000):  # every point of the skin: the plate it is on, and how far it is from the next plate
    d = np.sqrt(((P[a:a + 8000, None, :] - seeds[None, :, :]) ** 2).sum(-1))
    part = np.partition(d, 1, axis=1)
    f1[a:a + 8000], f2[a:a + 8000], cid[a:a + 8000] = part[:, 0], part[:, 1], d.argmin(1)
edge = ((f2 - f1) / 2).reshape(X.shape)
cid = cid.reshape(X.shape)
plate = np.clip(edge / 0.85, 0, 1)
plate = plate * plate * (3 - 2 * plate)                      # a plate's top is flat, its sides slope into the crack
high = rng.uniform(0.9, 2.3, len(seeds))[cid]
blob = lambda cx, cz, rx, rz, k=1: np.exp(-(((X - cx) / rx) ** 2 + ((Z - cz) / rz) ** 2) ** k)
band = lambda half: 1 / (1 + (X / half) ** 8)
sock = blob(-5.8, FACE.z - 0.3, 3.4, 2.3, 2) + blob(5.8, FACE.z - 0.3, 3.4, 2.3, 2)
mouth = np.exp(-((Z - (19.6 - 0.012 * X ** 2)) / 0.85) ** 2) * band(9.0)
hollow = np.clip(sock + mouth, 0, 1)
relief = (1.2 * blob(0, FACE.z - 3, 18, 17) + 4.2 * np.exp(-((Z - (FACE.z + 3.5)) / 1.5) ** 2) * band(13.5) - 3.4 * sock + 2.3 * blob(0, FACE.z - 4.4, 2.5, 3.2)
          + 1.1 * (blob(-8.5, FACE.z - 6.5, 4.5, 4.0) + blob(8.5, FACE.z - 6.5, 4.5, 4.0)) - 2.5 * mouth + 1.3 * blob(0, 15.2, 7.5, 3.0))
Y = WY - 1.5 - relief - high * plate * (1 - 0.75 * hollow)
n_, m_ = X.shape
idx = np.arange(n_ * m_).reshape(n_, m_)
me = bpy.data.meshes.new("thing-hide")
me.from_pydata(np.c_[X.ravel(), Y.ravel(), Z.ravel()].tolist(), [], np.c_[idx[:-1, :-1].ravel(), idx[:-1, 1:].ravel(), idx[1:, 1:].ravel(), idx[1:, :-1].ravel()].tolist())
me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
shade = np.clip(np.maximum(1 - np.clip(edge / 0.4, 0, 1), hollow * 0.85), 0, 1)             # dark in the cracks, in his sockets, in his mouth
tint = rng.uniform(0.78, 1.22, len(seeds))[cid]                                           # no two plates the same orange
me.color_attributes.new("plate", "FLOAT_COLOR", "POINT").data.foreach_set("color", np.c_[shade.ravel(), tint.ravel(), np.zeros(shade.size), np.ones(shade.size)].astype(np.float32).ravel())
hide = D.rock("thing-hide", "#9C5224", 0.8, bump=0.5, scale=0.11)
nt = hide.node_tree
bc = nt.nodes["Principled BSDF"].inputs["Base Color"]
sep = D.node(nt, "ShaderNodeSeparateXYZ", {0: D.node(nt, "ShaderNodeAttribute", attribute_name="plate").outputs["Vector"]})
lit = D.node(nt, "ShaderNodeVectorMath", {0: bc.links[0].from_socket, "Scale": sep.outputs["Y"]}, operation="SCALE")
nt.links.new(D.node(nt, "ShaderNodeMix", {"Factor": sep.outputs["X"], "A": lit.outputs[0], "B": mats.hexc("#2A1208")}, data_type="RGBA").outputs["Result"], bc)
me.materials.append(hide)
W.plain(me)
bpy.context.scene.collection.objects.link(bpy.data.objects.new("thing-hide", me))
eyes = []
for sx in (-1, 1):  # his eyes are blue, deep under the brow
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=1.8, location=(sx * 5.8, WY - 0.2, FACE.z - 0.5))
    p = bpy.context.object
    p.name = f"thing-eye{sx}"
    p.data.materials.append(mats.glow("thing-eye", "#3C8CFF", 1.5))
    W.plain(p.data)
    p.visible_shadow = False
    for q in p.data.polygons:
        q.use_smooth = True
    bm = bmesh.new()
    W.stone(bm, (sx * 5.8, WY - 2.7, FACE.z + 5.2), (7.0, 3.8, 5.2), (0, 0, 0), rng, 0.08)
    lid = W.obj(f"thing-lid{sx}", bm, thing, bevel=0.18)
    eyes.append((p, lid, Vector(p.location), Vector(lid.location)))
for f in range(F0, F1 + 1):
    down = K([(WALL + 2, 0), (WALL + 14, 1)], f)                          # he looks down at the plain: at Doom, then at whoever fights him
    side = K([(CAME - 10, 0.25), (CAME + 6, -0.35), (WIN, 0.2), (SEC + 6, 0.3)], f)
    blink = max(K([(WALL - 6, 0), (WALL - 3, 1), (WALL + 1, 0)], f), K([(PHX + 20, 0), (PHX + 23, 1), (PHX + 27, 0)], f))
    for p, lid, p0, l0 in eyes:
        p.location = p0 + Vector((1.0 * side, 0, -0.8 * down))
        p.keyframe_insert("location", frame=f)
        lid.location = l0 + Vector((0, 4.0 * (1 - min(1.0, 3 * blink)), -0.5 * down * min(1.0, 3 * blink) - 3.6 * blink))  # (inside his brow until he blinks)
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
    up = K([(CYC, -12), (CAME + 6, -16), (BEAM0 - 2, -10), (BEAM0 + 6, -4), (ABOUT - 4, -6), (ABOUT + 10, -12), (DROP + 2, -2), (DROP + 9, 8), (EVEN - 2, 0)], f)  # up at him as he comes; his head down behind his hand; down at him on the ground
    P["hip_z"] = -0.07 * load
    P.update(spine=(6 * load, 0, 0), chest=(4 * load + breath(f, 1.3), 0, 0), neck=(up * 0.4, 0, 0), head=(up * 0.6, 0, 0))
    # his hand goes UP to meet the beam, at the height of his face, and stays up (the owner on preview v1: "he put his hand down"): the
    # beam folds his arm, he holds it there step after step, pushes it out straight, shuts his hand on it where it is, and keeps the fist up
    shake = 2.5 * math.sin(f * 2.3) * K([(BEAM0 + 4, 0), (BEAM0 + 8, 1), (ABOUT, 1), (ABOUT + 8, 0)], f)
    P.update(armkeys([(BEAM0 - 14, (4, 14, 0, 24, 0)), (BEAM0 - 1, (112, 10, 0, 26, -68)), (BEAM0 + 6, (104, 12, 0, 56 + shake, -62)), (ABOUT, (106, 10, 0, 48 + shake, -64)), (ABOUT + 10, (112, 6, 0, 10, -58)),
                      (SHUT + 5, (112, 6, 0, 14, -12)), (DROP + 6, (110, 6, 0, 16, -10)), (EVEN - 1, (84, 8, 0, 30, -6))], f, "L", fn=ease))
    P.update(armkeys([(BEAM0 - 6, (2, 13, 0, 26, 0)), (BEAM0 + 6, (-22, 26, 0, 48, 0)), (ABOUT, (-22, 26, 0, 48, 0)), (ABOUT + 12, (0, 14, 0, 28, 0))], f, "R", fn=ease))
    P.update(fingers("L", c=K([(BEAM0 - 14, 0.45), (BEAM0 - 1, 0.03), (SHUT - 4, 0.03), (SHUT + 3, 1.0)], f), s=K([(BEAM0 - 14, 0.15), (BEAM0 - 1, 0.9), (SHUT - 4, 0.9), (SHUT + 3, 0.0)], f), t=0.5))
    P.update(fingers("R", c=K([(BEAM0, 0.5), (BEAM0 + 8, 1.0), (ABOUT + 12, 0.5)], f), s=0.0, t=0.2))
    return P


def doom_face(f):
    D.looks(DM, f, lid=K([(CYC, 6), (BEAM0, 10), (ABOUT, 10), (ABOUT + 8, 0), (EVEN, 4)], f), down=K([(CYC, -14), (BEAM0 + 6, 0), (DROP + 2, 0), (DROP + 9, 10), (EVEN - 2, 0)], f))


def cyclops(f, lift):
    u = 1 - (1 - clamp((f - (CYC - 6)) / (CAME + 4 - (CYC - 6)))) ** 2.2      # down out of the sky, slowing
    at = Vector((-40.0, 3.0, 22.0)).lerp(Vector((CX, 0, HOVER)), u)
    at.x -= 0.55 * K([(SHUT, 0), (DROP + 3, 1)], f)                           # his own beam, coming back up itself, shoves him away: he falls clear of Doom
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
# His beam (the owner on preview v1: "a flat cylinder no glow no nothing"): a hot heart, a red body that runs along itself, a glow round
# both with no edge; a flare on the visor it leaves, and a burst where it lands.


def rod(name, m, segs=24):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=1.0, radius2=1.0, depth=1.0, matrix=Matrix.Translation((0, 0, 0.5)))
    return W.obj(name, bm, m, smooth=True)  # (a metre long, from its foot: it is scaled to the length it has)


def ball(name, m, r=1.0):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=16, radius=r)
    return W.obj(name, bm, m, smooth=True)


def beam_mat():
    m = bpy.data.materials.new("beam")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    tc = D.node(nt, "ShaderNodeTexCoord")
    mp = D.node(nt, "ShaderNodeMapping", {"Vector": tc.outputs["Object"], "Scale": (2.2, 2.2, 5.0)})
    no = D.node(nt, "ShaderNodeTexNoise", {"Vector": mp.outputs[0], "Scale": 1.0, "Detail": 2.0})
    ramp = D.node(nt, "ShaderNodeValToRGB", {"Fac": no.outputs["Fac"]})
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.38, mats.hexc("#D80C04")
    e[1].position, e[1].color = 0.66, mats.hexc("#FF5A30")
    lw = D.node(nt, "ShaderNodeLayerWeight", {"Blend": 0.5})
    a = D.calc(nt, "POWER", D.calc(nt, "SUBTRACT", 1.0, lw.outputs["Facing"], clamp_=True), 0.7)
    em = D.node(nt, "ShaderNodeEmission", {"Color": ramp.outputs["Color"], "Strength": 1.1})
    mx = D.node(nt, "ShaderNodeMixShader", {0: a, 1: D.node(nt, "ShaderNodeBsdfTransparent").outputs[0], 2: em.outputs[0]})
    D.node(nt, "ShaderNodeOutputMaterial", {"Surface": mx.outputs[0]})
    return D.blended(m), mp


def ward_mat():
    """Doom's shield: a bowl of green light with a hot middle where the beam lands, rings that run out from there to a bright rim, and spokes."""
    m = bpy.data.materials.new("ward")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    c = D.calc
    sep = D.node(nt, "ShaderNodeSeparateXYZ", {0: D.node(nt, "ShaderNodeTexCoord").outputs["Object"]})
    x, y = sep.outputs["X"], sep.outputs["Y"]
    r = c(nt, "SQRT", c(nt, "ADD", c(nt, "MULTIPLY", x, x), c(nt, "MULTIPLY", y, y)))
    ph, amt = D.node(nt, "ShaderNodeValue"), D.node(nt, "ShaderNodeValue")
    ring = c(nt, "DIVIDE", c(nt, "SUBTRACT", c(nt, "SINE", c(nt, "SUBTRACT", c(nt, "MULTIPLY", r, 21.0), ph.outputs[0])), 0.45), 0.4, clamp_=True)
    spoke = c(nt, "DIVIDE", c(nt, "SUBTRACT", c(nt, "SINE", c(nt, "MULTIPLY", c(nt, "ARCTAN2", y, x), 8.0)), 0.92), 0.06, clamp_=True)
    spoke = c(nt, "MULTIPLY", spoke, c(nt, "DIVIDE", c(nt, "SUBTRACT", r, 0.42), 0.06, clamp_=True))
    rim = c(nt, "DIVIDE", c(nt, "SUBTRACT", r, 0.88), 0.07, clamp_=True)
    hot = c(nt, "POWER", c(nt, "SUBTRACT", 1.0, r, clamp_=True), 3.0)
    a = c(nt, "ADD", c(nt, "ADD", c(nt, "MULTIPLY", ring, 0.5), c(nt, "MULTIPLY", spoke, 0.45)), c(nt, "ADD", rim, c(nt, "MULTIPLY_ADD", hot, 1.4, 0.16)), clamp_=True)
    a = c(nt, "MULTIPLY", a, amt.outputs[0], clamp_=True)
    col = D.node(nt, "ShaderNodeMix", {"Factor": c(nt, "MULTIPLY_ADD", rim, 0.35, c(nt, "MULTIPLY", hot, 1.6), clamp_=True), "A": mats.hexc("#14E052"), "B": mats.hexc("#C8FFD6")}, data_type="RGBA")
    em = D.node(nt, "ShaderNodeEmission", {"Color": col.outputs["Result"], "Strength": 1.25})
    mx = D.node(nt, "ShaderNodeMixShader", {0: a, 1: D.node(nt, "ShaderNodeBsdfTransparent").outputs[0], 2: em.outputs[0]})
    D.node(nt, "ShaderNodeOutputMaterial", {"Surface": mx.outputs[0]})
    return D.blended(m, cull=False), ph, amt


bmat, bmap = beam_mat()
beam = rod("beam", bmat)
for nm, m, s in (("beam-heart", D.halo("beam-heart", "#FFA890", 1.35, 1.0, 1.0), 0.42), ("beam-glow", D.halo("beam-glow", "#FF1A0A", 1.1, 2.0, 0.8), 2.6)):
    o = rod(nm, m)
    o.parent, o.scale, o.visible_shadow = beam, (s, s, 1), False
flare, burst = ball("beam-flare", D.halo("beam-flare", "#FF3A1E", 1.3, 1.6, 0.9)), ball("beam-burst", D.halo("beam-burst", "#FFD9A0", 1.3, 1.5, 0.95))
splash = ball("beam-splash", D.halo("beam-splash", "#FF3A14", 1.1, 2.2, 0.6))
bm = bmesh.new()  # the shield is a bowl, its back to the beam: seen from the side (as the fight is) a flat disc is a line
bmesh.ops.create_uvsphere(bm, u_segments=64, v_segments=40, radius=1.0)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < 0.6], context="VERTS")
for v in bm.verts:
    v.co = Vector((v.co.x / 0.8, v.co.y / 0.8, (v.co.z - 0.6) / 0.8))  # (its rim a circle of radius one in its own floor, its top half a metre up)
wmat, wphase, wamt = ward_mat()
ward = W.obj("ward", bm, wmat, smooth=True)
aura = ball("ward-aura", D.halo("ward-aura", "#18E85A", 1.0, 2.0, 0.34))
WR = 0.46  # the shield's size
for o in (beam, ward, flare, burst, splash, aura):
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
    full = (palm - eye).length - 0.05 - 0.5 * WR  # (to the top of the bowl)
    grow = K([(BEAM0, 0), (BEAM0 + 4, 1)], f)                         # out of the visor's face, the way he looks
    gone = K([(SHUT + 1, 0), (BEAM1 + 1, 1)], f)                      # ... and back up itself when Doom's hand shuts
    a = eye + look * 0.03
    d = (palm - a).normalized()
    length = full * grow * (1 - gone)
    beam.location, beam.rotation_quaternion = a, d.to_track_quat("Z", "Y")
    live = min(1, grow * 4) * (1 - gone ** 3)
    beam.scale = (0.105 * live * (1 + 0.08 * math.sin(f * 2.9)) + 1e-4,) * 2 + (max(length, 1e-4),)
    key(bmap.inputs["Location"], "default_value", (0, 0, -0.32 * f), f)           # it runs along itself, toward him
    there = K([(BEAM0 + 3, 0), (BEAM0 + 6, 1.15), (BEAM0 + 10, 1), (SHUT + 1, 1), (SHUT + 4, 0)], f)   # the shield opens as the beam lands, and shuts with his hand
    ward.location, ward.rotation_quaternion = palm - d * 0.05, (-d).to_track_quat("Z", "Y")
    ward.scale = (max(WR * there * (1 + 0.04 * math.sin(f * 1.9)), 1e-4),) * 3
    key(wphase.outputs[0], "default_value", 0.55 * f, f)                          # its rings run out from where the beam lands
    key(wamt.outputs[0], "default_value", min(there, 1.0) * (0.9 + 0.1 * math.sin(f * 2.3)), f)
    tip = a + d * length
    landed = there * live * (1 if length > full * 0.97 else 0)
    for o, at_, s in ((flare, a, 0.20 * live * (1 + 0.15 * math.sin(f * 3.1))), (burst, tip, 0.13 * landed * (1 + 0.25 * math.sin(f * 2.6))), (splash, tip, 0.34 * landed * (1 + 0.12 * math.sin(f * 1.7))),
                      (aura, palm - d * 0.12, 0.62 * min(there, 1.0))):
        o.location, o.scale = at_, (max(s, 1e-4),) * 3
    for o in (beam, ward, flare, burst, splash, aura):
        for path in ("location", "rotation_quaternion", "scale"):
            o.keyframe_insert(path, frame=f)
    power.location = palm + Vector((-0.06, -0.12, 0))
    power.keyframe_insert("location", frame=f)
    key(power.data, "energy", K([(BEAM0 - 10, 0), (BEAM0 - 1, 18), (BEAM0 + 5, 24), (SHUT, 24), (SHUT + 3, 34), (DROP + 10, 0)], f), f)
    hit.location = palm + Vector((-0.25, -0.2, 0.05))
    hit.keyframe_insert("location", frame=f)
    key(hit.data, "energy", 90 * min(there, 1.0), f)

# ------------------------------------------------------------------ the camera
cam = D.camera()
mp, ml = D.mask_cam(DM, EVEN)
under = Vector((-4.0, -18.0, 1.6))
face = FACE + Vector((0, 0, -3.0))
wide = Vector((-0.42, -6.7, 1.35))
mid = Vector((0.0, 0, 1.85))
Whip(cam, [
    F(A0 - 1, THING - 2, under, face + Vector((-60, 0, 48)), 30),                                                               # (out of the sky take C's camera went off along)
    F(THING + 8, CYC - 9, under, face, 30, vel=(0.004, 0.012, 0), foc=face),                                                     # 1. the wall, and what looks out of it
    F(CYC + 3, ABOUT + 2, wide, mid, 24, vel=(0.006, 0, 0.0006), via=(0, -1.5, 1.0), foc=Vector((0, 0, 1.6))),                   # 2. the fight: one framing, one slow drift
    F(SHUT - 3, DROP + 3, Vector((-0.1, -5.7, 1.45)), Vector((-0.08, 0, 1.72)), 27, foc=Vector((DX1, 0, 1.6))),                      # 3. one push, on the hand that shuts
    F(EVEN - 3, A1 + 1, mp, ml, D.MASK["lens"], foc=ml, via=(0, -0.6, 0.2)),                                                     # out: his mask
], fstop=4.0, shakes=[(BEAM0 + 4, 0.35)]).bake(A0, A1)
H = r"^(palm|glove|f\d+[ab]|t[ab])\.[LR]$"
D.finish([DM, CY], [(DM, H, D.DOOM_SELF), (CY, H, D.PEOPLE_SELF)])
if len(D.A) > 4 and D.A[4]:
    low = min((D.lowest(CY, ()) + (f,) for f in range(DROP, A1 + 1) if not sc.frame_set(f)), default=(0, "", 0))
    print("FLOOR lowest", round(low[0], 3), low[1], "at", low[2])
