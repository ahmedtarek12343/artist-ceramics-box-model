# The Doom Short, take B (the second line): "By then every universe had already crashed, so Doom took whatever was left and built
# his own planet out of it." One place (space), one take, three framings and the way out:
#   in: the hook's camera goes up into the night sky; this one comes down out of the dark onto
#   1. two Earths rushing at each other, one from above and one from below; on "crashed" they meet and break into plates of land
#   2. over Doom's shoulder (he rises into the picture): on "took" his hands go up and the pieces stop; on "built" a green core
#      grows in front of him and the pieces fly onto it, one by one
#   3. on "planet": from low beside the finished patchwork planet up at him
#   out: in to a close-up of his mask (dcommon.MASK), which take C opens on: the same mask, on his terrace
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dcommon as D
import marks
from dcommon import C, K, breath, key
import cast_doom
import kit
import mats
import world as W
from cam import F, Whip
from cast3d import Animator, armkeys, clamp, ease, fingers, lerp, stand

THEN, CRASH, TOOK, LEFT, BUILT, PLANET, NEXT = C["then"], C["crashed"], C["took"], C["left"], C["built"], C["planet"], C["married"]
JA = D.MK["J_AB"]
A0, A1 = JA - D.JOIN, NEXT + D.JOIN
sc = D.start(A0, A1)
rng = np.random.default_rng(7)
X0 = Vector((0, 14, 0.5))    # where the two Earths meet
X1 = Vector((0, 9.2, 0.9))   # where he builds his own
RE, RP = 2.6, 1.9
DP, DZ = (0.0, 5.2), -0.95   # Doom, and how far below the middle his feet hang


rock = D.rock


def earth_mat():
    m = bpy.data.materials.new("earth")
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    p = N["Principled BSDF"]
    tc, n1, n2, r1, r2, mx = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeTexNoise"), N.new("ShaderNodeTexNoise"), N.new("ShaderNodeValToRGB"), N.new("ShaderNodeValToRGB"), N.new("ShaderNodeMix")
    n1.inputs["Scale"].default_value, n1.inputs["Detail"].default_value = 0.55, 6.0
    n2.inputs["Scale"].default_value, n2.inputs["Detail"].default_value = 1.1, 5.0
    for n in (n1, n2):
        L.new(tc.outputs["Object"], n.inputs["Vector"])
    e = r1.color_ramp.elements
    e[0].position, e[0].color = 0.0, mats.hexc("#143C8C")
    e[1].position, e[1].color = 1.0, mats.hexc("#C8B078")
    for pos, col in ((0.47, "#2A70C0"), (0.50, "#3C8A48"), (0.62, "#5A9A4A"), (0.72, "#B89A5A")):
        r1.color_ramp.elements.new(pos).color = mats.hexc(col)
    e = r2.color_ramp.elements
    e[0].position, e[0].color = 0.52, (0, 0, 0, 1)
    e[1].position, e[1].color = 0.70, (1, 1, 1, 1)
    mx.data_type = "RGBA"
    mx.inputs["B"].default_value = mats.hexc("#E8EEF8")
    L.new(n1.outputs["Fac"], r1.inputs["Fac"])
    L.new(n2.outputs["Fac"], r2.inputs["Fac"])
    L.new(r2.outputs["Color"], mx.inputs["Factor"])
    L.new(r1.outputs["Color"], mx.inputs["A"])
    L.new(mx.outputs["Result"], p.inputs["Base Color"])
    L.new(mx.outputs["Result"], p.inputs["Emission Color"])
    p.inputs["Emission Strength"].default_value, p.inputs["Roughness"].default_value = 0.12, 0.6
    return m


def ball(name, r, m, at=(0, 0, 0), seg=64):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=r, location=at)
    o = bpy.context.object
    o.name = name
    o.data.materials.append(m)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


# ------------------------------------------------------------------ space: a dark sky with a cloud of light in it, stars, two suns' worth of light
kit.sky("#2A1A4C", "#150E30", "#05040E", strength=0.7, clouds=0.55, cloud_lit="#6A4A9C", cloud_dark="#0C0820")
bm = bmesh.new()
for _ in range(280):
    d = Vector(rng.normal(size=3)).normalized() * rng.uniform(170, 300)
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=rng.uniform(0.35, 0.8), matrix=Matrix.Translation(d + Vector((0, 10, 0))))
W.obj("stars", bm, mats.glow("star", "#DCE4FF", 4.0), smooth=True).visible_shadow = False
W.light("SUN", (6, -8, 7), (0, 10, 0), "#FFE6CC", 4.5, math.radians(2.0), "sun-a")
W.light("SUN", (-7, 18, 3), (0, 5, 0), "#B8C8FF", 3.6, math.radians(4.0), "sun-b", False)
em = earth_mat()
EA, EB = ball("earth-a", RE, em), ball("earth-b", RE, em)
blast = ball("blast", 1.0, mats.glow("blast", "#FF4208", 1.0), seg=32)
blast.visible_shadow = False
bn = blast.data.materials[0].node_tree  # fire, not a ball of one colour: yellow where it is hottest, dark red where it is going out
p_ = bn.nodes["Principled BSDF"]
p_.inputs["Base Color"].default_value = (0, 0, 0, 1)  # (black under its own light, or the lamp beside it lights it white)
tc_, no_, rp_ = bn.nodes.new("ShaderNodeTexCoord"), bn.nodes.new("ShaderNodeTexNoise"), bn.nodes.new("ShaderNodeValToRGB")
no_.inputs["Scale"].default_value, no_.inputs["Detail"].default_value, no_.inputs["Distortion"].default_value = 1.6, 7.0, 0.8
e_ = rp_.color_ramp.elements
e_[0].position, e_[0].color = 0.32, mats.hexc("#5A0A04")
e_[1].position, e_[1].color = 0.70, mats.hexc("#FFB02A")
rp_.color_ramp.elements.new(0.5).color = mats.hexc("#FF4208")
bn.links.new(tc_.outputs["Object"], no_.inputs["Vector"])
bn.links.new(no_.outputs["Fac"], rp_.inputs["Fac"])
bn.links.new(rp_.outputs["Color"], p_.inputs["Emission Color"])
p_.inputs["Emission Strength"].default_value = 1.6
core = ball("core", RP * 0.955, mats.glow("core", "#0E9A40", 0.45), X1)
core.visible_shadow = False
core.data.materials[0].node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0, 0, 0, 1)
hot = D.lamp("crash-light", "#FF7A2A", 1.5)
hot.location = X0 - Vector((0, 3.2, 0))

# the planet he builds, in the pieces it is built of: every piece a land of its own
LANDS = [("#3E8A46", 0.0), ("#C2A46A", 0.0), ("#2C64B8", 0.0), ("#DCE8F8", 0.0), ("#7A3A1C", 0.25), ("#6A5A9A", 0.0), ("#8A8E9A", 0.0), ("#1E6A5A", 0.0), ("#B8622A", 0.0), ("#4A4E66", 0.0)]
land = [rock(f"land{i}", c, emit=e, scale=2.0 + i % 3) for i, (c, e) in enumerate(LANDS)]
rim = rock("land-rim", "#7A5A44", 0.9)
bm = bmesh.new()
bmesh.ops.create_icosphere(bm, subdivisions=5, radius=RP)
NP = 38
seeds = rng.normal(size=(NP, 3))
seeds /= np.linalg.norm(seeds, axis=1, keepdims=True)
own = np.argmax(np.array([f.calc_center_median() for f in bm.faces]) @ seeds.T, axis=1)
PL = []
for i in range(NP):
    fs = [f for f, o in zip(bm.faces, own) if o == i]
    if not fs:
        continue
    vs = sorted({v for f in fs for v in f.verts}, key=lambda v: v.index)
    c = sum((v.co for v in vs), Vector()) / len(vs)
    ix = {v.index: k for k, v in enumerate(vs)}
    me = bpy.data.meshes.new(f"plate{i}")
    me.from_pydata([(v.co - c) * 0.975 for v in vs], [], [[ix[v.index] for v in f.verts] for f in fs])
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(land[i % len(land)])
    me.materials.append(rim)
    o = bpy.data.objects.new(f"plate{i}", me)
    sc.collection.objects.link(o)
    so = o.modifiers.new("thick", "SOLIDIFY")
    so.thickness, so.offset, so.material_offset_rim, so.material_offset = 0.22 * RP, -1, 1, 1
    o.modifiers.new("edge", "EDGE_SPLIT").split_angle = math.radians(40)
    o.rotation_mode = "QUATERNION"
    d = Vector(rng.normal(size=3)).normalized()
    far = X0 + Vector((d.x * rng.uniform(1.5, 4.6), d.y * rng.uniform(1.0, 4.5) + 1.0, d.z * rng.uniform(2.0, 7.5)))
    PL.append(dict(o=o, home=X1 + c, far=far, spin=Vector(rng.normal(size=3)).normalized(), turns=rng.uniform(0.6, 1.6), drift=Vector(rng.normal(size=3)) * 0.004, t=rng.uniform(0, 1)))
PL.sort(key=lambda p: (p["far"] - X1).length)
for k, p in enumerate(PL):
    p["go"] = BUILT - 9 + (PLANET - 21 - (BUILT - 9)) * k / (len(PL) - 1)  # the near ones first; every one is home as he says "planet"
STOP = TOOK + 7
EARTH = {}  # where the upper Earth is, frame by frame: the camera opens on it
for f in range(A0 - 1, A1 + 2):
    u = clamp((f - (THEN - 8)) / (CRASH - 5 - (THEN - 8))) ** 1.4  # the two Earths: faster and faster
    press = 0.5 * ease((f - (CRASH - 5)) / 5)
    gone = 1 - ease((f - CRASH) / 9)
    for o, sgn in ((EA, 1), (EB, -1)):
        o.location = X0 + Vector((0.5 * sgn * (1 - u), 0, sgn * (lerp(10.5, RE * 0.96, u) - press)))
        if sgn == 1:
            EARTH[f] = o.location.copy()
        o.rotation_euler = (0.3 * sgn, 0, 0.004 * f * sgn + sgn)
        o.scale = (max(gone, 1e-4),) * 3
        for path in ("location", "rotation_euler", "scale"):
            o.keyframe_insert(path, frame=f)
    b = K([(CRASH - 4, 0.0), (CRASH + 3, 2.4), (CRASH + 8, 2.8), (CRASH + 19, 0.0)], f)  # the fire of it: orange, and gone in a second
    blast.location, blast.scale = X0, (max(b, 1e-4), max(b, 1e-4), max(b * 0.7, 1e-4))
    blast.keyframe_insert("scale", frame=f)
    blast.keyframe_insert("location", frame=f)
    key(hot.data, "energy", K([(CRASH - 7, 0), (CRASH - 2, 6000), (CRASH + 4, 16000), (CRASH + 30, 0)], f), f)
    g = K([(BUILT - 12, 0.0), (BUILT + 6, 1.0)], f)
    core.scale = (max(g, 1e-4),) * 3
    core.keyframe_insert("scale", frame=f)
    for p in PL:
        out_ = 1 - (1 - clamp((f - CRASH) / (26 + 8 * p["t"]))) ** 3            # thrown out of the crash, slowing
        fl = clamp(f - CRASH, 0, STOP - CRASH)                                   # they drift until his hands stop them
        at = X0.lerp(p["far"], out_) + p["drift"] * fl
        tu = p["turns"] * (out_ * 2.2 + 0.012 * fl + 0.004 * max(0, f - STOP))  # (held, they go on turning a little: nothing in the picture is frozen)
        h = ease((f - p["go"]) / 12)                                             # ... and then go where he sends them
        at = at.lerp(p["home"], h) + Vector((0, 0, 0.25 * math.sin(math.pi * h)))
        o = p["o"]
        o.location = at
        o.rotation_quaternion = Matrix.Rotation(tu * 2 * math.pi * (1 - h), 3, p["spin"]).to_quaternion()
        o.scale = (max(ease((f - CRASH + 1) / 7), 1e-4),) * 3
        for path in ("location", "rotation_quaternion", "scale"):
            o.keyframe_insert(path, frame=f)

# ------------------------------------------------------------------ Doom: comes up into the picture, stops the pieces with both hands, builds with them
DM = cast_doom.doom(white_=True)
print("BUILT", round(D.time.time() - D.T0, 1), "s")
RISE = TOOK - 20


def doom(f):
    up = 1 - (1 - clamp((f - RISE) / 16)) ** 2.4
    z = DZ - 12.0 * (1 - up) + 0.03 * breath(f, 0.7) + 2.5 * K([(PLANET - 8, 0), (PLANET + 9, 1)], f)  # (and when it is built he rises over it)
    P = stand(DM, DP, 180, wide=1.15)
    P["root"] = (DP[0], DP[1], z, 180)
    for sd, yw in (("L", 6), ("R", -6)):  # nothing under his feet: they hang, toes down
        x, y, z0, _ = P["feet"][sd]
        P["feet"][sd] = (x, y + (0.05 if sd == "L" else -0.04), z0 + z + (0.05 if sd == "L" else 0.0), 180 + yw, 28)
    hold = K([(TOOK - 8, 0), (TOOK + 3, 1), (BUILT - 12, 1), (BUILT - 2, 0)], f)       # both hands up and open: stop
    make = K([(BUILT - 12, 0), (BUILT - 1, 1), (PLANET - 4, 1), (PLANET + 8, 0)], f)    # ... then spread wide round what he is making
    chin = K([(TOOK - 10, 6), (TOOK + 2, -6), (BUILT - 8, -4), (PLANET - 6, -4), (PLANET + 8, 22), (NEXT - 13, 22), (NEXT - 4, 0)], f)  # down at what he made
    turn = 0.0
    P.update(spine=(-3 * hold - 5 * make, 0, 0), chest=(-3 * hold - 4 * make + breath(f, 1.3), 0, 0), neck=(chin * 0.4, turn * 0.4, 0), head=(chin * 0.6, turn * 0.6, 0))
    for sd, k in (("L", 1.0), ("R", 0.94)):
        P.update(armkeys([(RISE, (4, 14, 0, 24, 0)), (TOOK - 9, (10, 16, 0, 40, 0)), (TOOK + 3, (84 * k, 22, 0, 30, -62)), (LEFT - 4, (80 * k, 26, 0, 34, -58)), (BUILT - 12, (72, 16, 0, 62, -40)),
                          (BUILT - 1, (66, 12, 0, 74, -30)), (BUILT + 12, (78 * k, 44, 0, 34, -30)), (PLANET - 4, (82 * k, 58, 0, 20, -24)), (PLANET + 10, (38, 46, 0, 18, 28)), (NEXT - 6, (10, 18, 0, 26, 0))], f, sd, fn=ease))
        P.update(fingers(sd, c=K([(TOOK - 9, 0.45), (TOOK + 3, 0.02), (BUILT - 12, 0.05), (BUILT - 1, 0.45), (BUILT + 12, 0.1), (PLANET + 10, 0.4)], f), s=K([(TOOK - 9, 0.1), (TOOK + 3, 1.0), (BUILT - 2, 0.3), (BUILT + 12, 0.9), (PLANET + 10, 0.2)], f), t=0.7))
    return P


def doom_face(f):
    D.looks(DM, f, lid=K([(TOOK, 4), (BUILT, 8), (PLANET, 2), (NEXT - 4, 4)], f), down=K([(TOOK, -6), (PLANET, 6), (NEXT - 8, 6), (NEXT - 2, 0)], f))


Animator(DM).bake(A0 - 2, A1 + 2, doom, doom_face)
D.cloth(DM, A0 - 2, A1 + 2, wind=(0.14, 0.10))
hands = []
for sd in "LR":  # his power: a green light in each open hand, and it is what the pieces obey
    o = D.lamp(f"doom-power.{sd}", "#38FF6A")
    mid = sum(DM.bone_pts(f"hand.{sd}"), Vector()) / 2
    hands.append((o, sd, mid))
for f in range(A0 - 2, A1 + 3):
    sc.frame_set(f)
    for o, sd, mid in hands:
        o.location = D.rest(DM, f"hand.{sd}", mid) + Vector((0, 0.08, 0))
        o.keyframe_insert("location", frame=f)
        key(o.data, "energy", K([(TOOK - 6, 0), (TOOK + 3, 22), (BUILT - 4, 16), (BUILT + 6, 28), (PLANET, 10), (PLANET + 12, 0)], f), f)

# ------------------------------------------------------------------ the camera
cam = D.camera()
mp, ml = D.mask_cam(DM, NEXT)
sc.frame_set(PLANET + 12)
mk = D.centre("doom-mask")
c1 = Vector((0, -9.5, 0.5))
low = Vector((-1.8, 13.1, 2.7))
Whip(cam, [
    F(A0 - 1, JA + D.JOIN, c1, lambda f: EARTH[min(max(f, A0 - 1), A1 + 1)], marks.lens(marks.FRAC_AB, RE, (EARTH[JA] - c1).length)),  # in: the hook's moon is this Earth: the same disc, the same place
    F(JA + 22, CRASH + 6, c1, X0, 28, vel=(0, 0.035, 0), foc=X0),                                                                # 1. down it to where the two Earths meet, and the crash
    F(TOOK - 9, PLANET - 8, Vector((1.9, 0.9, 1.7)), Vector((-0.25, 9.2, 0.75)), 24, vel=(-0.008, 0.012, 0), via=(1.2, -2.0, 0.4), foc=Vector((0, 6.0, 1.0))),  # 2. over his shoulder: stop, and build
    F(PLANET + 8, NEXT - 14, low, mk + Vector((0.15, 0, -1.55)), 34, vel=(0.003, -0.006, 0.004), via=(-4.6, 0.0, 2.0), foc=mk),               # 3. the planet, and him over it
    F(NEXT - 3, A1 + 1, mp, ml, D.MASK["lens"], foc=ml, via=(-0.5, 0, 0.3)),                                                      # out: his mask
], fstop=2.8, shakes=[(CRASH, 0.7)]).bake(A0, A1)
D.finish([DM])
