# The next morning, take d (run by build.py): the street as the first roof left it, nobody in it, and the mountain.
# "a cloud hotter than your oven comes down the mountain": it breaks off the foot of the column, rolls down the whole
# slope, over the town wall and up the street at us, until there is nothing else in the picture (the join to the night).
import math, os, random, sys
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE]
from pcommon import *
import street

BRK = 3
M = street.build("dawn", brk=BRK)
c = C
R0, R1 = S["spans"][0]
SP = (LOOP_AT[0], 12.0)

# ------------------------------------------------------------------ the fallen roof, lying as it came to rest in the afternoon
sx, hy0, hy1, hh = street.HOUSES[BRK]
R = random.Random("roof")
for o, ld, mid, ta in street.PIECES:
    ld.hide_render = ta < 0.6
    ld.location = (mid.x, mid.y, hh + 0.2)
    R.random(); R.random()
    if ta < 0.6:
        u = ta / 0.6
        o.location = (lerp(-0.1, -3.0, u) - 0.5 * R.random(), lerp(mid.y, SP[1], 0.35) + 0.5 * (R.random() - 0.5), 0.16 + 0.42 * u + 0.14 * R.random())
        o.rotation_euler = (0.5 * (R.random() - 0.5), -0.3 + 0.6 * R.random(), 0.8 * (R.random() - 0.5))
    else:
        o.location = (mid.x, mid.y, hh + 0.2)


def heap(i, r_):
    a, d = r_("a") * 6.28, r_("d") ** 0.6
    return Vector((-1.75 + 1.7 * d * math.cos(a), SP[1] + 2.3 * d * math.sin(a), 0.55 * (1 - d) * r_("z") + 0.05))


street.stones("drop-mound", 420, heap, (0.08, 0.34), M["pumice"], seed="heap")
# a night of it: the stones lie deep over the road now
street.stones("ground-pumice2", 2600, lambda i, r_: Vector(((r_("x") - 0.5) * 2 * 3.7, 3 + 30 * r_("y"), (0.3 if abs(r_("x") - 0.5) * 7.4 > 2.3 else 0.05))), (0.06, 0.24), M["pumice"], seed="lie2")
# a cushion somebody dropped
cu = kit.box((0.75, 0.16, -8.4), (0.5, 0.14, 0.42), kit.mat("po-cushion", "#8FB0B8", rough=0.95), rot=(0.1, 0.5, 0.06), bevel=0.06, name="ground-cushion")

# ------------------------------------------------------------------ the cloud
hot = street.painted("puff-hot")  # grey ash, the creases still glowing
N, L = hot.node_tree.nodes, hot.node_tree.links
b = next(n for n in N if n.type == "BSDF_PRINCIPLED")
at = next(n for n in N if n.type == "ATTRIBUTE")
L.new(at.outputs["Color"], b.inputs["Emission Color"])
sep = N.new("ShaderNodeSeparateColor")
L.new(at.outputs["Color"], sep.inputs["Color"])
sub = N.new("ShaderNodeMath"); sub.operation = "SUBTRACT"
L.new(sep.outputs["Red"], sub.inputs[0]); L.new(sep.outputs["Blue"], sub.inputs[1])
mul = N.new("ShaderNodeMath"); mul.operation, mul.inputs[1].default_value = "MULTIPLY", 1.5
L.new(sub.outputs[0], mul.inputs[0])
L.new(mul.outputs[0], b.inputs["Emission Strength"])
tc, vo, bu = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeTexVoronoi"), N.new("ShaderNodeBump")  # small billows on the big ones
vo.inputs["Scale"].default_value, bu.inputs["Strength"].default_value, bu.inputs["Distance"].default_value, bu.invert = 4.0, 0.7, 0.3, True
vo.feature = "SMOOTH_F1"
vo.inputs["Smoothness"].default_value = 0.35
L.new(tc.outputs["Object"], vo.inputs["Vector"]); L.new(vo.outputs["Distance"], bu.inputs["Height"]); L.new(bu.outputs["Normal"], b.inputs["Normal"])
for f, v in ((R0, 1.9), (c["kills"] + 24, 1.9), (c["kills"] + 40, 0.05)):  # inside it there is no light at all
    mul.inputs[1].default_value = v
    mul.inputs[1].keyframe_insert("default_value", frame=f)
SHAPES = [street.puffs(f"cloud-shape{k}", [(Vector(), 1.0)], 500 + k, light="#7A706A", dark="#5E2810", m=hot, fine=4) for k in range(5)]
for o in SHAPES:
    o.hide_render = True
T0, T_FOOT, T_WALL, T_US = c["cloud"] - 12, c["mountain"] + 6, c["kills"] + 8, R1 - 10
FOOT = Vector((-18.0, 330.0, -6.0))


def slope(t):
    """A point down the near side of the mountain: t 0 the mouth, 1 the foot."""
    return Vector((0, -(9 + 265 * t ** 1.25), 118 * (1 - t) ** 1.55))


def front(f):
    """How far the head of it has come: (x, y, z) on the way from the mouth to us."""
    t = clamp((f - T0) / (T_FOOT - T0))
    if f <= T_FOOT:
        return FOOT + slope(0.04 + 0.96 * (0.35 * t + 0.65 * t * t))
    a = FOOT + slope(1.0)
    if f <= T_WALL:
        return a.lerp(Vector((-2, 40, 0)), (f - T_FOOT) / (T_WALL - T_FOOT))
    return Vector((-2, 40, 0)).lerp(Vector((0, 0, 0)), ease(clamp((f - T_WALL) / (T_US - T_WALL))) * 0.5 + 0.5 * clamp((f - T_WALL) / (T_US - T_WALL)))


rnd = random.Random("cloud")
FR = {f: front(f) for f in range(R0 - 90, R1 + 2)}
for k in range(96):
    lag = int(60 * rnd.random() ** 1.1)                  # how far behind the head it rolls
    sidew, tall, size = (rnd.random() - 0.5) * 2, rnd.random(), 0.75 + 0.5 * rnd.random()
    o = SHAPES[k % 5].copy()
    o.name = f"cloud-{k}"
    o.hide_render = False
    kit._link(o, None)
    spin = [(rnd.random() - 0.5) * 0.05 for _ in range(3)]
    r0 = [rnd.random() * 6.28 for _ in range(3)]
    for f in range(R0 - 1, R1 + 1):
        p = FR[f - lag] if f - lag >= T0 else None
        if p is None:
            key_tr(o, f, loc=(0, 900, 0), rot=r0, scale=1e-4)
            continue
        far = clamp((p.y - 40) / 230)
        u = ease(clamp((f - lag - T0) / 16))
        wide = lerp(9.0, lerp(78.0, 10, far ** 0.8), clamp((p.y - 22) / 60)) if p.y < 270 else 12
        rad = size * lerp(3.4, lerp(19.0, 11.0, far), clamp((p.y - 26) / 70)) * u
        h = tall * lerp(5.0, lerp(26.0, 8.0, far), clamp((p.y - 20) / 60)) * clamp(0.25 + lag / 40)
        key_tr(o, f, loc=(p.x + sidew * wide, p.y + 0.35 * rad, p.z + rad * 0.45 + h), rot=[a + s * (f - T0) for a, s in zip(r0, spin)], scale=max(1e-4, rad))

# its own light on the houses as it comes: ember, low
gl = kit.light("POINT", (0, 0, 0), "#FF7A30", 0, size=3.0, name="glow-cloud", shadow=False)
for f in range(R0 - 1, R1 + 1):
    p = FR[f]
    key_tr(gl, f, loc=(0, max(p.y - 5, 3), 4.0))
    energy_key(gl, f, 1100 * ease(clamp((f - T_WALL + 14) / 22)) * (1 - ease(clamp((f - c["kills"] - 18) / 14))))
# the stones still fall, thin
air_stones(M, R1 - R0, spots=[(0.5, y, 0.8) for y in range(2, 14)], speed=0.24, per_m=14, y=(4.0, 34.0), f0=R0, seed="aird")

# ------------------------------------------------------------------ the camera: where the afternoon left it, still creeping up the street
cam0 = lambda f: ((0.6 - 0.002 * (f - DAWN0), 4.6 + 0.03 * (f - DAWN0), 2.3), (-0.9, 24.6, 7.6), 24)
E = cam0(DAWN0 + FADE + 12)
K_ = [(f, *cam0(f)) for f in (DAWN0 - 1, DAWN0 + FADE + 12)] + [
    (c["mountain"], (0.45, 7.0, 2.2), (-1.4, 27.0, 7.8), 24.5),
    (c["kills"] + 6, (0.4, 7.9, 2.0), (-0.5, 27.5, 5.4), 24),
    (R1 + 2, (0.35, 7.4, 1.9), (-0.2, 27.5, 4.4), 23),          # it makes us back away
]
Glide(S["cam"], [K_], focus=lambda f: Vector((-0.5, lerp(24, 14, ease(clamp((f - T_WALL) / 30))), 5)), fstop=8.0, soft=6.0, rigid=[(DAWN0 - 1, DAWN0 + FADE)]).bake([(R0, R1)])
