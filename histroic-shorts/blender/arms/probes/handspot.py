import bpy, math, re, itertools, sys
from mathutils.bvhtree import BVHTree
from mathutils import Vector
F = int(sys.argv[sys.argv.index("--") + 1]) if "--" in sys.argv else 622
sc = bpy.context.scene; sc.frame_set(F)
rig = lambda n: next(o for o in bpy.data.objects if o.type == "ARMATURE" and o.name.startswith(n))
mb, lz = rig("morbius"), rig("lizard")
for o in bpy.data.objects:
    for md in getattr(o, "modifiers", []):
        if md.name == "ink": md.show_viewport = False
dg = bpy.context.evaluated_depsgraph_get(); dg.update()
def parts(r, pat):
    return [o for o in bpy.data.objects if o.type == "MESH" and o.parent == r and re.match(pat, o.name[len(r.name) + 1:])]
def mesh(objs):
    V, F_ = [], []
    for o in objs:
        eo = o.evaluated_get(dg); m = eo.to_mesh(); n = len(V)
        V += [eo.matrix_world @ v.co for v in m.vertices]; F_ += [[n + i for i in p.vertices] for p in m.polygons]; eo.to_mesh_clear()
    return V, F_
LZT = BVHTree.FromPolygons(*mesh(parts(lz, r".*")))
import os
PAT = os.environ.get("SPOTPAT", r"^head$"); SIDE = os.environ.get("SPOTSIDE", "L")
HV, HF = mesh(parts(lz, PAT)); HS = BVHTree.FromPolygons(*mesh(parts(lz, PAT)))
HN = [None] * len(HV)
emp = bpy.data.objects["ik-morbius-1" + SIDE]
hand = mb.pose.bones["hand." + SIDE]; ua = mb.pose.bones["upperarm." + SIDE]
hl = (mb.matrix_world.to_3x3() @ Vector((0, hand.length, 0))).length
res = []
AT = os.environ.get("SPOTAT")
WR = [tuple(int(v) for v in os.environ.get("SPOTWR", "0,0").split(","))] if not AT else [(x, z) for x in range(-80, 81, 20) for z in range(-60, 61, 20)]
idx = range(0, len(HV), int(os.environ.get("SPOTSTEP", "7"))) if not AT else [None]
import itertools
for i, (wx, wz) in itertools.product(idx, WR):
    if AT:
        HV = [Vector(tuple(float(v) for v in AT.split(",")))]; i = 0
    hand.rotation_euler = (math.radians(wx), 0, math.radians(wz))
    loc, n, _, _ = HS.find_nearest(HV[i])
    a = loc + n.normalized() * 0.035
    sh = mb.matrix_world @ ua.head
    if not 0.3 < (a - sh).length < 0.66:
        continue
    emp.location = a + (sh - a).normalized() * hl * 0.55
    for _ in range(3):
        dg.update()
        emp.location = emp.location + (a - mb.matrix_world @ hand.tail)
    dg.update()
    miss = (a - mb.matrix_world @ hand.tail).length
    hits = len(BVHTree.FromPolygons(*mesh(parts(mb, r"^(palm|f\d+a|f\d+b|ta|tb|fa|ua)\." + SIDE + "$"))).overlap(LZT))
    selfh = len(BVHTree.FromPolygons(*mesh(parts(mb, r"^(palm|f\d+a|f\d+b|ta|tb|fa)\." + SIDE + "$"))).overlap(BVHTree.FromPolygons(*mesh(parts(mb, r"^(head|hair.*|collar|lining|torso|nose)$")))))
    local = tuple(HV[i])
    res.append((hits + selfh, round(miss, 3), tuple(round(v, 3) for v in local), round((a - sh).length, 2), wx, wz))
res.sort(key=lambda r: (r[0], r[1]))
for r in res[:15]:
    print("SPOT", r)
print("SPOTS", len(res), "clean", sum(1 for r in res if r[0] == 0 and r[1] < 0.02))
