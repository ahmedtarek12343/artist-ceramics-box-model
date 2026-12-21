# Daylight, take g (run by build.py). See shots.py.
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
G0, G1 = SHOTS["g"][1:]
M = land.build_day()
C3.RIM = ("#FFE2B0", (-0.6, 0.6, 0.5), 0.5)  # the sun, high and to the left, behind them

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
GO = G0 - 4                               # the paint starts to go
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
for k in range(64):
    u, v = g.random() - 0.5, g.random() - 0.5
    on_face = k % 5 < 3
    at = PFACE + (Vector((0.2 * u, 0.02 + 0.05 * abs(u), 0.2 * v)) if on_face else Vector((0.52 * u, 0.02, -0.24 - 0.14 * g.random())))
    f0 = GO + int((f_edge - GO - 8) * g.random())
    big = k == 0
    if big:  # the one the lacquer's flake turned into: right in front of us, already curling as we arrive
        at, f0 = PFACE + Vector((0.05, -0.075, 0.0)), GO - 3
    o = paint_flake(f"paint{k}", 0.026 if big else 0.007 + 0.009 * g.random(), pf["skin" if on_face else "red"] if k % 7 else pf["black"] if not big else pf["red"], f"pf{k}")
    drift, sw = Vector((0.0022 * (g.random() - 0.5) + 0.0035, -0.0028 - 0.002 * g.random(), 0)), 6.28 * g.random()

    def path(f, at=at, f0=f0, drift=drift, sw=sw):
        t = f - f0
        if t <= -6:
            return at, (0, 0, 0), 1e-4
        lift = ease(clamp((t + 6) / 8))  # it curls up off him, then lets go and swings down like a leaf
        tt = max(0.0, t - 2)
        p = at + Vector((0, -0.022 * lift, 0)) + drift * tt + Vector((0.02 * math.sin(tt * 0.22 + sw) - 0.02 * math.sin(sw), 0, -0.0016 * tt - 0.00016 * tt * tt))
        return p, (0.5 * lift + 0.5 * math.sin(tt * 0.22 + sw) * min(1, tt / 8), sw * 0.2, 0.05 * tt), max(1e-4, min(1.0, (t + 6) / 5))
    bake_by(o, range(G0 - 1, G1 + 2), path)

for lt, e in (("moonlight", 0.0), ("hole", 0.0)):
    M[lt].data.energy = e
M["night"].default_value = 0.0
M["heaven"].location.z, bpy.data.objects["stars"].location.z = -240, -760  # (no stars by day)

# ------------------------------------------------------------------ the camera
NEAR = -0.888  # (shot_tomb.face_cam at its first frame)
back_ = PFACE + Vector((0.10, -2.05, 0.10))
take_g = [
    F(G0 - 2, G0 + 6, tuple(PFACE + Vector((0.05, -0.36, 0.02))), tuple(PFACE + Vector((0.03, 0, 0.01))), 44, foc=tuple(PFACE + Vector((0, -0.07, 0)))),   # the flake
    F(G0 + 21, G0 + 27, tuple(back_), tuple(PFACE + Vector((0.0, 0, -0.16))), 38, vel=(0, 0.003, 0), foc=tuple(PFACE)),                                    # the man it comes off, and the army behind him
    F(G1 - 11, G1 + 2, tuple(PFACE + Vector((0.02, NEAR, 0.0))), tuple(PFACE), 44, foc=tuple(PFACE)),                                                       # bare clay
]
Whip(S["cam"], [take_g], fstop=4.5).bake(S["spans"])
print("LAND g", GO, f_edge)
