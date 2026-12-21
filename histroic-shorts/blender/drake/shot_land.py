# Daylight, takes b and g (run by build.py). See shots.py.
#   b  the clay face again, in the wall of a well in 1974; a spade bites the earth beside it; up the shaft into the sky,
#      down onto the army in its pit; across the fields to the mound, never opened: day goes to night over it; into its earth.
#   g  a soldier just out of the dirt, still painted: the paint curls off him in flakes and he is bare clay.
import math, os, random, sys
import bpy, bmesh
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE]
from dcommon import *
import land
import street as ST

c = C
(B0, B1), (G0, G1) = SHOTS["b"][1:], SHOTS["g"][1:]
M = land.build_day()
C3.RIM = ("#FFE2B0", (-0.6, 0.6, 0.5), 0.5)  # the sun, high and to the left, behind them

# ------------------------------------------------------------------ the face in the well
WELL_AT = (land.WELL.x, land.WELL.y + land.FACE_Y)
well_so = statue(FACE_K, WELL_AT, 0.0, name="wellman")
FACE = face_of(well_so, B0)
sp = land.spade(M)
BITE = c["well"] - 1                              # the edge goes in
edge = Vector((FACE.x + 0.185, FACE.y - 0.04, FACE.z - 0.04))  # the wall beside his cheek
D_IN = Vector((0.06, 0.24, -0.97)).normalized()   # the way it is pushed: down, and into the wall


def spade_at(f):
    """How far out of its cut the edge is, along the push (0: in as far as it goes), and how much it is levered back."""
    out = kf([(B0, 0.62), (BITE - 8, 0.7), (BITE, 0.0, strike), (BITE + 14, 0.0), (BITE + 24, 0.3)], f)
    lever = kf([(BITE + 3, 0.0), (BITE + 11, 16.0), (BITE + 24, 20.0)], f)
    return out, lever


for f in range(B0 - 1, BITE + 32):
    out, lever = spade_at(f)
    R = Matrix.Rotation(math.radians(lever), 3, "X") @ (-D_IN).to_track_quat("Z", "Y").to_matrix()
    key_tr(sp, f, loc=edge + D_IN * (0.07 - out) + Vector((0, -0.02 * lever / 16, 0)), rot=R.to_euler())
g = random.Random("clods")
for k in range(16):  # the earth it breaks out falls past us
    o = ST.stones(f"clod{k}", 1, lambda i, R: Vector(), (0.025, 0.085), M["clod"], seed=f"clod{k}")
    a = edge + Vector((0.1 * (g.random() - 0.5), -0.03, 0.02 + 0.14 * g.random()))
    b = Vector((a.x + 0.5 * (g.random() - 0.5), a.y - 0.25 - 0.3 * g.random(), 0.2))
    f0 = BITE + 1 + int(9 * g.random())
    bake_by(o, range(B0, BITE + 40), lambda f, a=a, b=b, f0=f0, k=k: (*flight(f, f0, a, b, 17, (0, 0, 0), (4, 2 + k % 3, 1)), 1e-4 if f < f0 else 1.0))
for k in range(4):
    dust(f"dust-spade{k}", edge + Vector((0.05 * (k - 1.5), -0.05, 0.03)), BITE, 0.06, up=4, hold=5, down=14, drift=(0.002 * (k - 1.5), -0.003, -0.004), light="#D8B27C", dark="#A98250", seed=20 + k)

# ------------------------------------------------------------------ the army in its pit
y0 = 1.4
rows = 12
near = {}
for cx in (-4.8, 0.0, 4.8):
    for r in range(rows):
        for i in range(4):
            x, y = cx + (i - 1.5) * 0.72, y0 + r * 1.12
            k = int(abs(cx * 3) + r * 3 + i * 5) % 8
            if cx == 0.0 and r == 0 and i == 2:
                continue  # the painted one's place (below)
            statue_copy(k, (x + 0.05 * math.sin(r * 5 + i), y), 3 * math.sin(r * 2.1 + i * 1.7 + cx), name=f"row{cx:.0f}-{r}-{i}")
# two of them lie broken in front, half in the earth
for k, (x, y, yaw) in enumerate(((-1.35, 0.1, 62), (3.4, 0.2, -40))):
    e = statue_copy(2 + k, (x, y), 0.0, name=f"down{k}")
    e.rotation_euler = (math.radians(-86), 0, math.radians(yaw))
    e.location.z = 0.12

# ------------------------------------------------------------------ the painted one, in the dirt at the foot of the pit: the same man
PX, PY = 0.36, y0
painted = D.Soldier("painted", **D.ARMY[FACE_K])
Animator(painted).bake(0, 0, lambda f: soldier_pose(painted, (PX, PY), 0.0, FACE_K), lambda f: painted.act(f, mood="angry", mouth="line"))
PFACE = face_of(painted, G0)
SKINP, HAIRP, ROBEP, PLATEP = "#E8A583", "#2A2026", "#3E7F74", "#A8322A"  # what paint was found on them: pink skin, black hair, red, green
GO = c["paint"] - 4                               # the paint starts to go
f_edge = G1 - 9                                   # and this is when the last of it has gone (then the dissolve)


def peel(m, tint):
    """A second colour over a clay toon material that goes away along a ragged crackle front: its factor is keyed 1 -> 0."""
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    out = next(n for n in N if n.type == "OUTPUT_MATERIAL")
    src = out.inputs["Surface"].links[0].from_node
    sock = src.inputs["Color"]
    base = sock.links[0].from_socket
    tc = N.new("ShaderNodeNewGeometry")
    vo = N.new("ShaderNodeTexVoronoi")
    vo.inputs["Scale"].default_value = 26.0
    L.new(tc.outputs["Position"], vo.inputs["Vector"])
    ns = N.new("ShaderNodeTexNoise")
    ns.inputs["Scale"].default_value = 5.0
    L.new(tc.outputs["Position"], ns.inputs["Vector"])
    sep = N.new("ShaderNodeSeparateColor"); L.new(vo.outputs["Color"], sep.inputs[0])
    mixv = N.new("ShaderNodeMath"); mixv.operation = "MULTIPLY_ADD"  # each cell goes at its own moment, near ones together
    mixv.inputs[1].default_value = 0.35
    L.new(sep.outputs[0], mixv.inputs[0])
    m2 = N.new("ShaderNodeMath"); m2.operation = "MULTIPLY"; m2.inputs[1].default_value = 0.65
    L.new(ns.outputs[0], m2.inputs[0]); L.new(m2.outputs[0], mixv.inputs[2])
    gt = N.new("ShaderNodeMath"); gt.operation = "GREATER_THAN"
    L.new(mixv.outputs[0], gt.inputs[0])
    for f, v in ((GO, 0.12), (f_edge, 0.86)):
        gt.inputs[1].default_value = v
        gt.inputs[1].keyframe_insert("default_value", frame=f)
    mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "MIX"
    L.new(gt.outputs[0], mx.inputs["Factor"])
    # the paint takes the same light as the clay: clay colour out, paint colour in, by the ratio of the two
    ratio = N.new("ShaderNodeMix"); ratio.data_type = "RGBA"; ratio.blend_type = "MULTIPLY"; ratio.inputs["Factor"].default_value = 1.0
    clay = kit.hexc(tint[0]); col = kit.hexc(tint[1])
    ratio.clamp_result = False
    ratio.inputs["B"].default_value = tuple(q / max(p, 0.01) for p, q in zip(clay[:3], col[:3])) + (1.0,)
    L.new(base, mx.inputs["A"]); L.new(base, ratio.inputs["A"]); L.new(ratio.outputs["Result"], mx.inputs["B"]); L.new(mx.outputs["Result"], sock)


for side in "LR":  # the whites of his eyes were painted too
    bpy.data.objects[painted.P(f"white{side}1")].data.materials[0] = C3.toon("painted-white", D.CLAY)
for m in list(bpy.data.materials):
    if m.name.startswith("c3d-painted-"):
        n = m.name.split("-")[-1]
        peel(m, dict(hair=(D.CLAY_D, HAIRP), pup=("#4E3C2C", "#0C0808"), iris=(D.CLAY_D, "#3A2418"), white=(D.CLAY, "#F4EEE2"), plates=(D.PLATE, PLATEP), belt=(D.CLAY_D, "#2C4C74"),
                     tunic=(D.ROBE, ROBEP), upperarm=(D.ROBE, ROBEP), thigh=(D.ROBE, ROBEP), leg=(D.ROBE, "#3C5C9C"), shoe=(D.CLAY_D, HAIRP)).get(n, (D.CLAY, SKINP)))
        print("PAINT", m.name)

# the flakes that come off his face and chest, curled, and drift down
pf = {k: kit.mat(f"ld-paint-{k}", col, rough=0.8) for k, col in (("skin", SKINP), ("red", PLATEP), ("black", HAIRP))}


def paint_flake(name, r, m, seed):
    """A chip of paint with a ragged outline, rolled round a line across it, its ends up off the clay."""
    R, n = random.Random(seed), 6
    bm = bmesh.new()
    rag = [(0.75 + 0.5 * R.random()) if r < 0.02 else 0.94 + 0.12 * R.random() for _ in range(4 * n)]  # (the big one is a neat curled tile, as in the chest)
    V = []
    for j in range(n + 1):
        row = []
        for i in range(n + 1):
            u, v = 2 * i / n - 1, 2 * j / n - 1
            k = rag[(i + 3 * j) % len(rag)] if max(abs(u), abs(v)) == 1 else 1.0
            s_, t = u * r * k, v * r * 0.75 * k
            a = s_ / (0.62 * r)
            row.append(bm.verts.new((0.62 * r * math.sin(a), -0.62 * r * (1 - math.cos(a)), t)))
        V.append(row)
    for a, b in zip(V, V[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    o = kit.mesh_obj(name, bm, m, smooth=True)
    sd = o.modifiers.new("thick", "SOLIDIFY")
    sd.thickness = 0.0018
    return o


g = random.Random("paint")
hero = None
for k in range(40):
    u, v = g.random() - 0.5, g.random() - 0.5
    on_face = k % 5 < 3
    at = PFACE + (Vector((0.2 * u, 0.02 + 0.05 * abs(u), 0.2 * v)) if on_face else Vector((0.52 * u, 0.02, -0.24 - 0.14 * g.random())))
    f0 = GO + int((f_edge - GO - 8) * g.random())
    big = k == 0
    if big:  # the one the lacquer's flake turned into: right in front of us, already curling as we arrive
        at, f0 = PFACE + Vector((0.05, -0.075, 0.0)), GO - 3
    o = paint_flake(f"paint{k}", 0.026 if big else 0.007 + 0.009 * g.random(), pf["skin" if on_face else "red"] if k % 7 else pf["black"] if not big else pf["red"], f"pf{k}")
    drift, sw = Vector((0.0022 * (g.random() - 0.5), -0.0028 - 0.002 * g.random(), 0)), 6.28 * g.random()

    def path(f, at=at, f0=f0, drift=drift, sw=sw):
        t = f - f0
        if t <= -6:
            return at, (0, 0, 0), 1e-4
        lift = ease(clamp((t + 6) / 8))  # it curls up off him, then lets go and swings down like a leaf
        tt = max(0.0, t - 2)
        p = at + Vector((0, -0.022 * lift, 0)) + drift * tt + Vector((0.02 * math.sin(tt * 0.22 + sw) - 0.02 * math.sin(sw), 0, -0.0016 * tt - 0.00016 * tt * tt))
        return p, (0.5 * lift + 0.5 * math.sin(tt * 0.22 + sw) * min(1, tt / 8), sw * 0.2, 0.05 * tt), max(1e-4, min(1.0, (t + 6) / 5))
    bake_by(o, range(G0 - 1, G1 + 2), path)

# ------------------------------------------------------------------ day into night over the mound
DUSK0, DUSK1 = c["opened"] + 14, c["thousand"] + 8
n, stars = M["night"], bpy.data.objects["stars"]
for f in range(DUSK0, DUSK1 + 1, 2):
    k = ease(clamp((f - DUSK0) / (DUSK1 - DUSK0)))
    n.default_value = k
    n.keyframe_insert("default_value", frame=f)
    M["glow"].default_value = k * k  # (nobody is in there in 1974)
    M["glow"].keyframe_insert("default_value", frame=f)
    M["heaven"].location.z = -240 * (1 - k)
    M["heaven"].keyframe_insert("location", index=2, frame=f)
    stars.location.z = -760 * (1 - k)  # (up from behind the mound as it gets dark: no stars by day)
    stars.keyframe_insert("location", index=2, frame=f)
    for lt, e, a in ((M["sun"], 3.4 * (1 - k), 0.2 + 0.75 * k), (M["moonlight"], 3.2 * k, None), (M["hole"], 14.0 * k, None)):
        lt.data.energy = e
        lt.data.keyframe_insert("energy", frame=f)
    M["sun"].data.color = [lerp(p, q, k) for p, q in zip(kit.hexc("#FFE3B0")[:3], kit.hexc("#FF7A3C")[:3])]
    M["sun"].data.keyframe_insert("color", frame=f)
n.default_value = 0.0
n.keyframe_insert("default_value", frame=G0)
M["sun"].data.energy = 3.4
M["sun"].data.keyframe_insert("energy", frame=G0)
M["sun"].data.color = kit.hexc("#FFE3B0")[:3]
M["sun"].data.keyframe_insert("color", frame=G0)
M["moonlight"].data.energy = 0.0
M["moonlight"].data.keyframe_insert("energy", frame=G0)
M["heaven"].location.z = -240
M["heaven"].keyframe_insert("location", index=2, frame=G0)
stars.location.z = -760
stars.keyframe_insert("location", index=2, frame=G0)

# ------------------------------------------------------------------ the camera
WX, WY = land.WELL.x, land.WELL.y
NEAR = -0.888  # (shot_tomb.face_cam at its last frame)
take_b = [
    F(B0 - 2, c["well"] + 14, lambda f: tuple(FACE + Vector((0.02, NEAR - 0.52 * ease(clamp((f - B0 - 7) / 26)), 0.0))), tuple(FACE), 44, foc=tuple(FACE)),
    F(c["army"] - 9, c["army"] - 9, (WX, WY - 0.1, 6.3), (WX - 0.2, WY + 0.5, 40.0), 24),                                      # up the shaft, into the sky
]
take_b2 = [
    F(c["army"] - 8, c["army"] - 8, (0.3, -6.0, 6.3), (0.1, -5.4, 40.0), 24),                                                 # the same sky, over the pit
    F(c["army"] + 4, c["opened"] - 20, (0.3, -4.6, 3.1), (0.1, 6.0, 0.85), 24, vel=(-0.002, 0.034, -0.017), lvel=(0, 0.02, 0.004), via=(0, 0.4, 0.2), foc=(0.2, 3.0, 1.4)),  # and down onto them
    F(c["opened"] - 5, DUSK1 - 2, (-6.0, 21.0, 13.0), (0.0, 330.0, 58.0), 25, vel=(0.05, 0.9, 0.06), via=(0, 0, 9), foc=(0, 300, 20)),      # the mound
    F(c["account"] - 10, B1 + 2, tuple(land.HOLE + Vector((0.1, -1.25, 0.06))), tuple(land.HOLE), 30, vel=(0, 0.03, 0), via=(0, 0, 4)),  # in to the earth at its foot
]
take_g = [
    F(G0 - 2, G0 + 6, lambda f: tuple(PFACE + Vector((0.05, -0.36, 0.02))), tuple(PFACE + Vector((0.03, 0, 0.01))), 44, foc=tuple(PFACE + Vector((0, -0.07, 0)))),
    F(G0 + 15, G1 + 2, lambda f: tuple(PFACE + Vector((0.02, NEAR + 0.0008 * (G0 + 40 - f), 0.0))), tuple(PFACE), 44, foc=tuple(PFACE)),
]
Whip(S["cam"], [take_b, take_b2, take_g], fstop=5.6, shakes=[(BITE, 0.7)]).bake(S["spans"])
print("LAND b", BITE, DUSK0, DUSK1, "| g", GO, f_edge)
