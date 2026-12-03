"""Model the Short's 3D props in Blender (headless) and export them as flat triangle lists.
usage: python3 scripts/blender/make_assets.py      (needs `pip install bpy`)
Writes src/data/assets/props.json: { name: { p: [x,y,z,...] (triangles, y up), hull: [x,y,z,...] } }"""
import json, math, random
import bpy, bmesh
from mathutils import Vector, noise

random.seed(7)
OUT = "src/data/assets/props.json"
props = {}


def clear():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()


def export(name, obj, decimals=3):
    dg = bpy.context.evaluated_depsgraph_get()
    me = obj.evaluated_get(dg).to_mesh()
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces[:])
    tri = []
    for f in bm.faces:
        for v in f.verts:
            c = obj.matrix_world @ v.co
            tri += [round(c.x, decimals), round(c.z, decimals), round(-c.y, decimals)]   # Blender z-up -> three y-up
    hull = []
    seen = set()
    for v in bm.verts:
        c = obj.matrix_world @ v.co
        k = (round(c.x, 2), round(c.z, 2), round(-c.y, 2))
        if k not in seen: seen.add(k); hull += list(k)
    bm.free()
    props[name] = dict(p=tri, hull=hull)
    print(name, len(tri) // 9, "tris")


def add_mod(obj, kind, **kw):
    m = obj.modifiers.new(kind, kind)
    for k, v in kw.items(): setattr(m, k, v)
    return m


# ---- boulders: an icosphere pushed around by noise, then cut down to hard facets
for i in range(8):
    clear()
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1)
    o = bpy.context.object
    off = Vector((random.random() * 50, random.random() * 50, random.random() * 50))
    for v in o.data.vertices:
        n = noise.noise(v.co * 1.1 + off) * 0.42 + noise.noise(v.co * 2.6 + off) * 0.16
        v.co += v.co.normalized() * n
        # a few flat cuts, like broken masonry
        for axis, lim in ((0, 0.72), (2, 0.62), (1, 0.8)):
            if v.co[axis] > lim: v.co[axis] = lim + (v.co[axis] - lim) * 0.15
            if v.co[axis] < -lim: v.co[axis] = -lim + (v.co[axis] + lim) * 0.15
    o.scale = (1.0 + random.random() * 0.5, 0.75 + random.random() * 0.4, 0.6 + random.random() * 0.35)
    bpy.ops.object.transform_apply(scale=True)
    add_mod(o, "DECIMATE", ratio=0.24)
    export(f"rock{i}", o)

# ---- crystal shards
for i in range(4):
    clear()
    bpy.ops.mesh.primitive_cone_add(vertices=5, radius1=0.5, radius2=0.0, depth=2.0)
    o = bpy.context.object
    for v in o.data.vertices:
        if v.co.z < 0: v.co.x += (random.random() - 0.5) * 0.3; v.co.y += (random.random() - 0.5) * 0.3
    o.scale = (1, 0.45 + random.random() * 0.3, 1)
    bpy.ops.object.transform_apply(scale=True)
    export(f"shard{i}", o)


# ---- gothic pointed arch (a window frame): ring between an outer and an inner pointed outline, given depth and bevels
def pointed(wd, hgt, spring, n=10):
    pts = [(-wd, 0), (-wd, spring)]
    r = wd * 2  # arcs centred on the opposite springing points
    top = spring + math.sqrt(r * r - wd * wd) * (hgt - spring) / (math.sqrt(3) * wd)
    for k in range(1, n):
        a = math.pi - (k / n) * (math.pi / 3)
        pts.append((wd + math.cos(a) * r, spring + math.sin(a) * r * (top - spring) / (math.sqrt(3) * wd)))
    pts.append((0, top))
    return pts + [(-x, y) for x, y in reversed(pts[:-1])]


clear()
outer = pointed(1.5, 5.4, 2.6)
inner = pointed(1.1, 4.6, 2.6)
bm = bmesh.new()
vo = [bm.verts.new((x, 0, y)) for x, y in outer]
vi = [bm.verts.new((x, 0, y)) for x, y in inner]
for k in range(len(vo) - 1):
    bm.faces.new((vo[k], vo[k + 1], vi[k + 1], vi[k]))
# a mullion down the middle and a sill
me = bpy.data.meshes.new("arch"); bm.to_mesh(me); bm.free()
o = bpy.data.objects.new("arch", me); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o
add_mod(o, "SOLIDIFY", thickness=0.5, offset=0)
add_mod(o, "BEVEL", width=0.06, segments=1)
export("arch", o)

# ---- a column: stepped base, fluted shaft, flared capital
clear()
bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.42, depth=5.0, location=(0, 0, 3.1))
shaft = bpy.context.object
for v in shaft.data.vertices:
    a = math.atan2(v.co.y, v.co.x)
    k = 1 - 0.1 * (0.5 + 0.5 * math.cos(a * 6))
    v.co.x *= k; v.co.y *= k
parts = [shaft]
for (r1, r2, d, z) in ((0.75, 0.75, 0.3, 0.15), (0.6, 0.5, 0.3, 0.45), (0.45, 0.7, 0.4, 5.8), (0.8, 0.8, 0.25, 6.12)):
    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=r1, radius2=r2, depth=d, location=(0, 0, z)); parts.append(bpy.context.object)
for p in parts: p.select_set(True)
bpy.context.view_layer.objects.active = shaft; bpy.ops.object.join()
export("column", bpy.context.object)

# ---- a skull (for Hela's dead): sphere cranium, jaw block, carved sockets by pushing vertices in
clear()
bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=1)
o = bpy.context.object
for v in o.data.vertices:
    c = v.co
    if c.z < -0.25: c.x *= 0.72; c.y = c.y * 0.8 - 0.08; c.z *= 1.25      # jaw narrows and drops
    for sx in (-0.38, 0.38):                                            # eye sockets on the front (-y)
        d = math.hypot(c.x - sx, c.z - 0.1)
        if c.y < -0.3 and d < 0.3: c.y += 0.45 * (1 - d / 0.3)
    if c.y < -0.5 and abs(c.x) < 0.12 and -0.35 < c.z < -0.05: c.y += 0.3   # nose hole
add_mod(o, "DECIMATE", ratio=0.6)
export("skull", o)

json.dump(props, open(OUT, "w"), separators=(",", ":"))
print("wrote", OUT)
