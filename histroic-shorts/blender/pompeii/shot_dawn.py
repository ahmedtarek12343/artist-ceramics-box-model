# The next morning, take d (run by build.py): the street as the first roof left it, nobody in it, and the mountain.
# "a cloud hotter than your oven comes down the mountain": it breaks off the foot of the column. Whip up the valley to it,
# on a long lens: it rolls over itself down the whole slope. Whip back into the street: it comes over the town wall, takes
# the houses one after the other, and then us (the join to the night before).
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

# ------------------------------------------------------------------ the fallen roof, lying as it came to rest in the afternoon
slabs, beams = roof_fall(BRK)
for (o, ld, mid, ta, front), (_, _, p1, r1, _) in zip(street.PIECES, slabs):
    ld.hide_render = True
    o.location, o.rotation_euler = p1, r1
for (o, p0, r0), (_, p1, r1) in zip(street.RAFTERS, beams):
    o.location, o.rotation_euler = p1, r1
roof_heap(M)
# a night of it: the stones lie deep over the road now
street.stones("ground-pumice2", 2600, lambda i, r_: Vector(((r_("x") - 0.5) * 2 * 3.7, 3 + 30 * r_("y"), (0.3 if abs(r_("x") - 0.5) * 7.4 > 2.3 else 0.05))), (0.06, 0.24), M["pumice"], seed="lie2")
# a cushion somebody dropped
cu = kit.box((0.75, 0.16, -8.4), (0.5, 0.14, 0.42), kit.mat("po-cushion", "#8FB0B8", rough=0.95), rot=(0.1, 0.5, 0.06), bevel=0.06, name="ground-cushion")  # (low in the last framing: something small for it to take)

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
only = N.new("ShaderNodeMath"); only.operation, only.inputs[1].default_value, only.use_clamp = "SUBTRACT", 0.045, True  # the cracks glow; the ash itself does not (it read as flesh)
L.new(sub.outputs[0], only.inputs[0]); L.new(only.outputs[0], mul.inputs[0])
L.new(mul.outputs[0], b.inputs["Emission Strength"])
tc, vo, bu = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeTexVoronoi"), N.new("ShaderNodeBump")  # small billows on the big ones
vo.inputs["Scale"].default_value, bu.inputs["Strength"].default_value, bu.inputs["Distance"].default_value, bu.invert = 5.5, 1.0, 0.35, True
vo.feature = "SMOOTH_F1"
vo.inputs["Smoothness"].default_value = 0.35
L.new(tc.outputs["Object"], vo.inputs["Vector"]); L.new(vo.outputs["Distance"], bu.inputs["Height"]); L.new(bu.outputs["Normal"], b.inputs["Normal"])
for f, v in ((R0, 26.0), (R1 - 18, 26.0), (R1 - 4, 6.0)):  # inside it there is no light at all
    mul.inputs[1].default_value = v
    mul.inputs[1].keyframe_insert("default_value", frame=f)
SHAPES = [street.puffs(f"cloud-shape{k}", [(Vector(), 1.0)] + [(Vector((math.cos(2.1 * q + k) * 0.75, math.sin(2.1 * q + k) * 0.6, 0.35 * math.sin(q * 1.7 + k))), 0.5) for q in range(3)], 500 + k, light="#8D8B8C", dark="#4A2012", m=hot, fine=4) for k in range(5)]
for o in SHAPES:
    o.hide_render = True
T0, T_FOOT, T_WALL, T_US = c["cloud"] - 8, c["mountain"] + 8, c["nobody"] + 12, R1 - 3
FOOT = Vector((-18.0, 330.0, -6.0))


def slope(t):
    """A point down the near side of the mountain: t 0 the mouth, 1 the foot."""
    return Vector((0, -(9 + 265 * t ** 1.25), 118 * (1 - t) ** 1.55))


def front(f):
    """How far the head of it has come: (x, y, z) on the way from the mouth to us. It gathers speed and never stops."""
    if f <= T_FOOT:
        t = clamp((f - T0) / (T_FOOT - T0))
        return FOOT + slope(0.03 + 0.97 * (0.45 * t + 0.55 * t * t))
    a = FOOT + slope(1.0)
    if f <= T_WALL:
        return a.lerp(Vector((-2, 40, 0)), (f - T_FOOT) / (T_WALL - T_FOOT))
    return Vector((-2, 40, 0)).lerp(Vector((0, 7, 0)), clamp((f - T_WALL) / (T_US - T_WALL)))


rnd = random.Random("cloud")
FR = {f: front(f) for f in range(R0 - 120, R1 + 2)}
run_ = {}                                                # how far it has rolled (for turning the lumps over themselves)
d_ = 0.0
for f in sorted(FR):
    d_ += (FR[f] - FR[f - 1]).length if f - 1 in FR else 0.0
    run_[f] = d_
for k in range(150):
    head = k < 60                                        # its front: many small lumps low on the ground, tumbling over each other
    lag = int(13 * rnd.random()) if head else 6 + int(58 * rnd.random() ** 1.1)
    sidew, tall, size = (rnd.random() - 0.5) * 2, rnd.random(), (0.34 + 0.46 * rnd.random()) if head else 0.8 + 0.5 * rnd.random()
    tongue = 0.5 + 0.5 * math.sin(sidew * 7.0 + 1.0)      # some of it runs ahead down the gullies
    o = SHAPES[k % 5].copy()
    o.name = f"cloud-{k}"
    o.hide_render = False
    kit._link(o, None)
    r0 = [rnd.random() * 6.28 for _ in range(3)]
    for f in range(R0 - 1, R1 + 1):
        g = f - lag - (0 if not head else int(5 * (1 - tongue)))
        if g < T0:
            key_tr(o, f, loc=(0, 900, 0), rot=r0, scale=1e-4)
            continue
        p = FR[g]
        far = clamp((p.y - 40) / 230)
        u = ease(clamp((g - T0) / 12))
        wide = lerp(8.0, lerp(86.0, 11, far ** 0.8), clamp((p.y - 22) / 60)) if p.y < 270 else 12
        rad = size * lerp(3.2, lerp(17.0, 11.0, far), clamp((p.y - 26) / 70)) * u * (1 + 0.06 * math.sin(f * 0.5 + k))
        h = 0.0 if head else tall * lerp(5.5, lerp(30.0, 12.0, far), clamp((p.y - 20) / 60)) * clamp(0.2 + lag / 34)
        roll = 0.35 * run_[g] / max(2.0, rad if rad > 2 else 2.0)  # the top comes over toward us, the way it runs
        key_tr(o, f, loc=(p.x + sidew * wide, p.y + (0.0 if head else 0.35 * rad), p.z + rad * 0.42 + h), rot=(r0[0] + roll, r0[1] + 0.02 * f * (1 if k % 2 else -1), r0[2]), scale=max(1e-4, rad))
for k in range(44):  # and a skirt of thin dust round its foot, all the way down, so its edge is never a row of balls
    o = puff(f"dust-run{k}", 1.0, 700 + k, light="#B8A698", dark="#6E5448")
    sidew, lead, sz = (rnd.random() - 0.5) * 2, 1 + 7 * rnd.random(), 0.7 + 0.6 * rnd.random()

    def skirt(f, sidew=sidew, lead=lead, sz=sz, k=k):
        p = FR[f]
        near, far = clamp((p.y - 22) / 60), clamp((p.y - 40) / 230)
        up = ease(clamp((f - T0 - 5) / 10)) * ease(clamp((p.y - lead * 0.7 - 8.5) / 4))  # (gone before it reaches the lens)
        return (p.x + sidew * lerp(2.8, lerp(80, 13, far ** 0.8), near), p.y - lead * lerp(0.7, 1.8, near), p.z + 0.5 + 1.2 * near), (0.12 * f, 0, k), max(1e-4, sz * lerp(1.1, 6.5, near) * up)
    bake_by(o, range(R0 - 1, R1 + 1), skirt)

# before it comes: the mountain coughs. The mouth flares and throws burning rocks (version 2's first pass: two seconds of a still mountain)
T1, MOUTH = R0 + 9, FOOT + Vector((0, -16, 114))
bomb_m, rb = kit.emissive("po-bomb", "#FF5A14", 2.0), random.Random("bombs")
for k in range(22):
    sz = 2.0 + 2.8 * rb.random()
    t0, v = T1 + int(9 * rb.random() ** 2), Vector((3.4 * (rb.random() * 2 - 1), -0.4 - 1.6 * rb.random(), 4.6 + 3.2 * rb.random()))
    for j, f in [(j, f) for j in range(6) for f in range(R0 - 1, R1 + 1)]:  # each one with a tail that thins out behind it
        if f == R0 - 1:
            o = stone(f"bomb{k}-{j}", sz * (1 - 0.15 * j), bomb_m, seed=f"bomb{k}")
        t = f - t0 - 0.55 * j
        p = MOUTH + v * t - Vector((0, 0, 0.2 * t * t))
        d = clamp((FOOT.y - p.y - 9) / 265) ** 0.8
        down = p.z < FOOT.z + 118 * (1 - d) ** 1.55 and t > 8
        key_tr(o, f, loc=p if t > 0 else MOUTH, rot=(0.2 * t, 0.1 * t, k), scale=max(1e-4, 1 - ease(clamp((f - c["hotter"] + 6) / 9))) if t > 0 and not down else 1e-4)  # (burnt out before the camera gets there)
fl_ = kit.light("POINT", (MOUTH.x, MOUTH.z + 14, -(MOUTH.y - 26)), "#FF7A30", 0, size=14, name="cough", shadow=False)
for f, e in ((T1 - 2, 0), (T1 + 6, 8e5), (T1 + 16, 5e5), (T1 + 36, 2e5), (R1, 0)):
    energy_key(fl_, f, e)

# its own light on the houses as it comes: ember, low
gl = kit.light("POINT", (0, 0, 0), "#FF7A30", 0, size=3.0, name="glow-cloud", shadow=False)
for f in range(R0 - 1, R1 + 1):
    p = FR[f]
    key_tr(gl, f, loc=(0, max(p.y - 5, 3), 4.0))
    energy_key(gl, f, 1500 * ease(clamp((f - T_WALL + 10) / 16)) * (1 - ease(clamp((f - R1 + 16) / 12))))
# the stones still fall, thin
air_stones(M, R1 - R0, spots=[(0.5, y, 0.8) for y in range(2, 14)], speed=0.24, per_m=14, y=(4.0, 34.0), f0=R0, seed="aird")

# ------------------------------------------------------------------ the camera: where the afternoon left it; up the valley; back in the street
W_UP = c["morning"] - 8  # (shot_day's last framing, the same numbers: only the light changes)
go_ = lambda f: 0.02 * (f - W_UP - 2) + 0.0016 * max(0, f - R0 - 8) ** 2  # the afternoon's own drift; once it is gone, the camera starts to go to it
take = [
    F(W_UP + 2, c["hotter"] - 4, lambda f: (0.6 - 0.002 * (f - W_UP - 2), 4.9 + go_(f), 2.3), lambda f: (-0.9, 24.6 + go_(f), 7.6 + 0.02 * max(0, f - R0 - 8)), 24, foc=(0, 60, 8)),
    F(c["hotter"] + 9, c["mountain"] + 2, (0.15, 20.0, 5.6), lambda f: tuple(FR[f].lerp(FOOT + slope(0.55), 0.45) + Vector((0, 0, 9))), 46, vel=(0, 0.05, 0.004), via=(0, 0, 0.8), foc=(0, 200, 30)),
    F(c["mountain"] + 15, R1 + 2, (0.35, 5.6, 1.15), (-0.25, 27.0, 4.6), 22, vel=(0, -0.03, 0), via=(0, 0, 0.8), foc=(0, 22, 3)),
]
Whip(S["cam"], [take], fstop=8.0, shakes=[(T1 + 1, 1.0), (T_WALL, 0.7), (T_WALL + 14, 0.8), (T_WALL + 26, 1.0)]).bake([(R0, R1)])
print("CLOUD foot", T_FOOT, "wall", T_WALL, "us", T_US, "of", R0, R1)
