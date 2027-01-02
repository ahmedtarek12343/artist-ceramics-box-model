"""The first picture of an idea on an almost empty stage: two cards, a lawn, a fence, a bus stop, and a web that holds on to nothing.
blender -b --factory-startup -P blender/suburb/look.py -- <folder with the cards> s2 <out.png> [percent]     where everybody stands: place.json"""
import bpy, bmesh, math, sys, numpy as np
from mathutils import Vector
D, SP, OUT, PC = (sys.argv[sys.argv.index("--") + 1:] + ["60"])[:4]
ASSET = "C:/YT channels/Stiix/rick-match/assets/leafy_grass/"
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; rng = np.random.default_rng(3)
lin = lambda h: [((int(h[i:i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for i in (1, 3, 5)] + [1]

def mat(name, col, rough=0.7, emit=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = lin(col); b.inputs["Roughness"].default_value = rough
    if emit: b.inputs["Emission Color"].default_value = lin(col); b.inputs["Emission Strength"].default_value = emit
    return m
def obj(name, bm, m, bevel=0.0):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); me.materials.append(m)
    if bevel: k = o.modifiers.new("b", "BEVEL"); k.width = bevel; k.segments = 3
    return o
def box(bm, c, s, rz=0.0):
    r = bmesh.ops.create_cube(bm, size=1)["verts"]; ca, sa = math.cos(rz), math.sin(rz)
    for v in r:
        x, y, z = v.co.x * s[0], v.co.y * s[1], v.co.z * s[2]; v.co = (c[0] + x * ca - y * sa, c[1] + x * sa + y * ca, c[2] + z)
def cyl(bm, c, r, h, n=24, r2=None):
    for v in bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=h)["verts"]: v.co += Vector(c)

# the ground: a lawn with real blades, a pavement and a kerb in front
hill = lambda x, y: 0.05 * np.sin(x * 0.9 + 1) * np.cos(y * 0.5) + 0.012 * np.maximum(0, y - 3) ** 1.5
bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=60, y_segments=60, size=20)
for v in bm.verts: v.co.y += 19.1; v.co.z = float(hill(v.co.x, v.co.y))
lawn = mat("lawn", "#4E8F2E", 0.95); obj("lawn", bm, lawn)
n = 190000; y = -0.85 + 16 * rng.random(n) ** 2.1; x = (rng.random(n) - 0.5) * (5 + 1.15 * (y + 3)); z = hill(x, y); h = rng.uniform(0.05, 0.12, n) * (1 + 0.5 * np.sin(x * 3) * np.sin(y * 2.3)); a = rng.random(n) * 6.283
w = 0.0075 * (1 + y / 6); dx, dy = np.cos(a) * w, np.sin(a) * w; bx, by = rng.normal(0, 0.03, n), rng.normal(0, 0.03, n)
V = np.stack([np.stack([x - dx, y - dy, z], 1), np.stack([x + dx, y + dy, z], 1), np.stack([x + bx, y + by, z + h], 1)], 1).reshape(-1, 3)
me = bpy.data.meshes.new("blades"); me.from_pydata(V.tolist(), [], np.arange(3 * n).reshape(-1, 3).tolist()); o = bpy.data.objects.new("blades", me); sc.collection.objects.link(o)
me.materials.append(mat("g1", "#6DB53A", 0.6)); me.materials.append(mat("g2", "#3F8A2B", 0.7)); me.materials.append(mat("g3", "#9CCB4E", 0.6)); me.polygons.foreach_set("material_index", rng.choice(3, n, p=[0.5, 0.32, 0.18]).astype(np.int32))
bm = bmesh.new()
for i in range(-5, 6): box(bm, (i * 1.25 + 0.3, -1.75, -0.03), (1.235, 1.75, 0.12))
obj("slabs", bm, mat("slab", "#C9C3B6", 0.85), 0.015)
bm = bmesh.new(); box(bm, (0, -2.72, -0.05), (14, 0.16, 0.14)); obj("kerb", bm, mat("kerb", "#E4DED0", 0.8), 0.02)
bm = bmesh.new(); box(bm, (0, -5.8, -0.16), (14, 6, 0.1)); obj("road", bm, mat("road", "#4A4E5A", 0.9))

# the one street there is: a fence, a low house, a letter box, a bus stop
bm = bmesh.new()
for i in range(-26, 27):
    px = i * 0.21
    if 1.25 < px < 1.9: continue
    box(bm, (px, 3.0, 0.34), (0.115, 0.03, 0.62)); cyl(bm, (px, 3.0, 0.69), 0.08, 0.09, 4, 0.0)
for zz in (0.2, 0.5): box(bm, (-2.1, 3.04, zz), (6.6, 0.03, 0.07)); box(bm, (3.7, 3.04, zz), (3.4, 0.03, 0.07))
obj("fence", bm, mat("white", "#FBF8F0", 0.5), 0.008)
bm = bmesh.new(); box(bm, (-1.6, 9.5, 0.95), (5.4, 3.4, 1.7)); obj("house", bm, mat("wall", "#F6D27A", 0.8), 0.02)
bm = bmesh.new(); r = [bm.verts.new(p) for p in ((-4.7, 7.4, 1.75), (1.5, 7.4, 1.75), (1.5, 11.6, 1.75), (-4.7, 11.6, 1.75), (-4.0, 9.5, 3.0), (0.8, 9.5, 3.0))]
for f in ((0, 1, 5, 4), (1, 2, 5), (2, 3, 4, 5), (3, 0, 4)): bm.faces.new([r[i] for i in f])
obj("roof", bm, mat("roof", "#C9523A", 0.8)).modifiers.new("s", "SOLIDIFY").thickness = 0.12
bm = bmesh.new()
for hx in (-3.3, -0.1): box(bm, (hx, 7.77, 1.05), (1.15, 0.06, 0.8))
obj("panes", bm, mat("pane", "#BFE6F5", 0.15, 0.25))
bm = bmesh.new()
for hx in (-3.3, -0.1):
    for s in (-1, 1): box(bm, (hx + s * 0.62, 7.72, 1.05), (0.09, 0.09, 0.95)); box(bm, (hx, 7.72, 1.05 + s * 0.44), (1.3, 0.09, 0.09))
    box(bm, (hx, 7.72, 1.05), (0.05, 0.07, 0.85))
obj("frames", bm, bpy.data.materials["white"], 0.01)
bm = bmesh.new(); box(bm, (-1.7, 7.75, 0.8), (0.75, 0.08, 1.35)); obj("door", bm, mat("door", "#2F7F86", 0.5), 0.02)
for i, (px, py, r0) in enumerate(((-4.1, 7.2, 0.6), (0.9, 7.1, 0.5), (1.6, 7.5, 0.75), (3.9, 8.5, 1.1))):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=r0)
    for v in bm.verts: v.co *= 1 + 0.10 * math.sin(v.co.x * 17 + i) * math.sin(v.co.y * 15) * math.sin(v.co.z * 19); v.co += Vector((px, py, 0.3 + r0 * 0.5))
    obj("bush", bm, mat("bush", "#3E8E3A", 0.9)).data.shade_smooth()
bm = bmesh.new(); cyl(bm, (1.02, -1.05, 1.02), 0.028, 2.1); obj("pole", bm, mat("steel", "#8A93A3", 0.35))
bm = bmesh.new(); box(bm, (1.02, -1.09, 2.0), (0.46, 0.035, 0.56)); obj("plate", bm, mat("plate", "#1E6FD0", 0.4, 0.15), 0.03)
bm = bmesh.new(); box(bm, (1.02, -1.118, 2.04), (0.30, 0.02, 0.2)); box(bm, (1.02, -1.118, 1.80), (0.34, 0.02, 0.05)); obj("busw", bm, bpy.data.materials["white"], 0.03)
bm = bmesh.new()
for s in (-1, 0, 1): box(bm, (1.02 + s * 0.095, -1.13, 2.07), (0.072, 0.02, 0.075))
for s in (-1, 1):
    for v in bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=0.032, radius2=0.032, depth=0.02)["verts"]: v.co = Vector((v.co.x + 1.02 + s * 0.085, -1.13 + v.co.z, v.co.y + 1.94))
obj("busd", bm, bpy.data.materials["plate"])

for o in bpy.data.objects:
    if o.name in ("pole", "plate", "busw", "busd"): o.location = (-0.92, 1.5, -0.35)

# the sky: a soft blue that gets light towards the ground, and nothing in it to hold on to
wd = bpy.data.worlds.new("w"); sc.world = wd; wd.use_nodes = True; nt = wd.node_tree; bg = next(k for k in nt.nodes if k.type == "BACKGROUND")
tc, sx, rp = nt.nodes.new("ShaderNodeTexCoord"), nt.nodes.new("ShaderNodeSeparateXYZ"), nt.nodes.new("ShaderNodeValToRGB")
nt.links.new(tc.outputs["Generated"], sx.inputs[0]); nt.links.new(sx.outputs["Z"], rp.inputs[0]); nt.links.new(rp.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 0.95
e = rp.color_ramp.elements; e[0].position = 0.0; e[0].color = lin("#D9F1F7"); e[1].position = 0.55; e[1].color = lin("#3FA0DC"); q = e.new(0.16); q.color = lin("#8FD0EE")
sun = bpy.data.lights.new("sun", "SUN"); sun.energy = 4.2; sun.color = (1, 0.86, 0.66); sun.angle = 0.03; so = bpy.data.objects.new("sun", sun); so.rotation_euler = (math.radians(52), 0, math.radians(-52)); sc.collection.objects.link(so)

# the people: cards that throw a shadow
def card(name, cx, feet_y, tall, px=0.0):
    c = bpy.data.images.load(f"{D}/{name}-color.png"); m = bpy.data.images.load(f"{D}/{name}-matte.png"); m.colorspace_settings.name = "Non-Color"
    a = np.array(m.pixels[:], np.float32).reshape(m.size[1], m.size[0], 4)[..., 0]; ys = np.where(a.max(1) > 0.5)[0]; lo, hi = ys[0] / m.size[1], ys[-1] / m.size[1]
    H = tall / (hi - lo); W = H * m.size[0] / m.size[1]; z0 = -lo * H + px
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in ((cx - W / 2, feet_y, z0), (cx + W / 2, feet_y, z0), (cx + W / 2, feet_y, z0 + H), (cx - W / 2, feet_y, z0 + H))]; f = bm.faces.new(vs); uv = bm.loops.layers.uv.new()
    for l, t in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): l[uv].uv = t
    mt = bpy.data.materials.new(name); mt.use_nodes = True; t = mt.node_tree; t.nodes.clear(); N, L = t.nodes.new, t.links.new
    ic, im, em, df, mx, tr, al, ou = N("ShaderNodeTexImage"), N("ShaderNodeTexImage"), N("ShaderNodeEmission"), N("ShaderNodeBsdfDiffuse"), N("ShaderNodeAddShader"), N("ShaderNodeBsdfTransparent"), N("ShaderNodeMixShader"), N("ShaderNodeOutputMaterial")
    ic.image, im.image = c, m; em.inputs[1].default_value = 0.80; k = N("ShaderNodeMix"); k.data_type = "RGBA"; k.blend_type = "MULTIPLY"; k.inputs[0].default_value = 1; k.inputs[7].default_value = (0.16, 0.16, 0.16, 1)
    L(ic.outputs[0], k.inputs[6]); L(k.outputs[2], df.inputs[0]); L(ic.outputs[0], em.inputs[0]); L(em.outputs[0], mx.inputs[0]); L(df.outputs[0], mx.inputs[1])
    L(im.outputs[0], al.inputs[0]); L(tr.outputs[0], al.inputs[1]); L(mx.outputs[0], al.inputs[2]); L(al.outputs[0], ou.inputs[0])
    o = obj(name, bm, mt); return o, (lambda u, v: Vector((cx - W / 2 + u * W, feet_y, z0 + (1 - v) * H)))
import json
K = json.load(open(__file__.replace("look.py", "place.json")))
doom, atD = card("doom", *K["doom"]); spi, atS = card(SP, *K["spidey"])

# the web: out of his hand, up, over, and down on the wrong man like spaghetti
p0, head = atS(*K["hand"]), atD(*K["hood"])
def strand(pts, r):
    cu = bpy.data.curves.new("web", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = 3; sp = cu.splines.new("NURBS"); sp.points.add(len(pts) - 1); sp.use_endpoint_u = True; sp.order_u = 4
    for q, p in zip(sp.points, pts): q.co = (*p, 1)
    cu.materials.append(WEB); sc.collection.objects.link(bpy.data.objects.new("web", cu))
WEB = mat("web", "#FFFFFF", 0.4, 0.55); top = K["top"]
main = [p0, p0.lerp(Vector((p0.x + 0.2, p0.y, top)), 0.5), Vector((p0.x + 0.26, p0.y, top)), Vector(((p0.x + head.x) / 2 + 0.1, head.y - 0.02, top + 0.12)), Vector((head.x + 0.1, head.y - 0.03, top - 0.15)), head + Vector((0.16, -0.04, 0.34)), head + Vector((-0.03, -0.05, 0.05))]
strand(main, 0.012); strand([m + Vector((0.035 * math.sin(i * 2.1), 0, 0.03 * math.cos(i * 1.7))) * (0 < i < 6) for i, m in enumerate(main)], 0.007)
for k in range(9):  # loose ends over his hood and down his front
    s = -1 + 2 * k / 8; ln = (0.52, 0.30, 0.66, 0.36, 0.24, 0.46, 0.74, 0.34, 0.5)[k]
    strand([head + Vector((0.02 * s, -0.05, 0.06)), head + Vector((0.17 * s, -0.06, 0.05 - 0.05 * abs(s))), head + Vector((0.27 * s, -0.06, -0.10 - 0.06 * abs(s))), head + Vector((0.29 * s + 0.02 * math.sin(k * 3), -0.06, -ln * 0.7)), head + Vector((0.27 * s + 0.04 * math.sin(k * 5), -0.06, -ln))], 0.0085)

cam = bpy.data.cameras.new("c"); cam.lens = K["lens"]; cam.sensor_fit = "VERTICAL"; cam.sensor_height = 36; co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); sc.camera = co
co.location = K["cam"]; co.rotation_euler = (Vector(K["look"]) - co.location).to_track_quat("-Z", "Y").to_euler(); co.rotation_euler.rotate_axis("Z", math.radians(K["roll"]))
cam.dof.use_dof = True; cam.dof.focus_distance = (Vector((0, K["spidey"][1], 1)) - co.location).length; cam.dof.aperture_fstop = 1.1
sc.render.engine = "BLENDER_EEVEE"; sc.eevee.taa_render_samples = 96; sc.eevee.use_raytracing = True; sc.eevee.use_shadows = True
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1080, 1920, int(PC); sc.view_settings.view_transform = "Standard"; sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
from bpy_extras.object_utils import world_to_camera_view as W2
print("PLACES", {k: [round(c, 2) for c in W2(sc, co, v)[:2]] for k, v in {"hand": p0, "hood": head}.items()})
