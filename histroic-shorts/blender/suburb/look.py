"""The first picture of an idea on an almost empty stage: two cards, a lawn, a fence, a bus stop, and a web that holds on to nothing.
blender -b --factory-startup -P blender/suburb/look.py -- <folder with the cards> web|yard|bus <out.png> [percent]     where everybody stands: place.json"""
import bpy, bmesh, json, math, sys, numpy as np
from mathutils import Matrix, Vector
D, SHOT, OUT, PC = (sys.argv[sys.argv.index("--") + 1:] + ["60"])[:4]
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

K = json.load(open(__file__.replace("look.py", "place.json")))[SHOT]
mat("white", "#FBF8F0", 0.5)
if SHOT != "bus":
  # the ground: a lawn with real blades, a pavement and a kerb in front
  G0 = -0.85 if SHOT == "web" else -3.6  # where the grass begins: behind a house there is no pavement
  hill = lambda x, y: 0.05 * np.sin(x * 0.9 + 1) * np.cos(y * 0.5) + 0.012 * np.maximum(0, y - 3) ** 1.5
  bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=60, y_segments=60, size=20)
  for v in bm.verts: v.co.y += 19.95 + G0; v.co.z = float(hill(v.co.x, v.co.y))
  lawn = mat("lawn", "#4E8F2E", 0.95); obj("lawn", bm, lawn)
  n = 190000; y = G0 + 16 * rng.random(n) ** 2.1; x = (rng.random(n) - 0.5) * (5 + 1.15 * np.maximum(0, y + 3)); z = hill(x, y); h = rng.uniform(0.05, 0.12, n) * (1 + 0.5 * np.sin(x * 3) * np.sin(y * 2.3)); a = rng.random(n) * 6.283
  w = 0.0075 * (1 + y / 6); dx, dy = np.cos(a) * w, np.sin(a) * w; bx, by = rng.normal(0, 0.03, n), rng.normal(0, 0.03, n)
  V = np.stack([np.stack([x - dx, y - dy, z], 1), np.stack([x + dx, y + dy, z], 1), np.stack([x + bx, y + by, z + h], 1)], 1).reshape(-1, 3)
  me = bpy.data.meshes.new("blades"); me.from_pydata(V.tolist(), [], np.arange(3 * n).reshape(-1, 3).tolist()); o = bpy.data.objects.new("blades", me); sc.collection.objects.link(o)
  me.materials.append(mat("g1", "#6DB53A", 0.6)); me.materials.append(mat("g2", "#3F8A2B", 0.7)); me.materials.append(mat("g3", "#9CCB4E", 0.6)); me.polygons.foreach_set("material_index", rng.choice(3, n, p=[0.5, 0.32, 0.18]).astype(np.int32))
  if SHOT == "web":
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
  obj("fence", bm, bpy.data.materials["white"], 0.008)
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
      if o.name in ("pole", "plate", "busw", "busd"): o.location = (-0.92, 1.5, -0.35) if SHOT == "web" else (30, 0, 0)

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
sph = lambda bm, c, r, s=(1, 1, 1), sub=3: [setattr(v, "co", Vector((c[0] + v.co.x * s[0], c[1] + v.co.y * s[1], c[2] + v.co.z * s[2]))) for v in bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)["verts"]]
doom, atD = card(*K["doom"]) if "doom" in K else (None, None)
spi, atS = card(*K["spidey"])

# the web: out of his hand, up, over, and down on the wrong man like spaghetti
def strand(pts, r, m=None):
    cu = bpy.data.curves.new("web", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = 3; sp = cu.splines.new("NURBS"); sp.points.add(len(pts) - 1); sp.use_endpoint_u = True; sp.order_u = 4
    for q, p in zip(sp.points, pts): q.co = (*p, 1)
    cu.materials.append(m or WEB); sc.collection.objects.link(bpy.data.objects.new("web", cu))
WEB = mat("web", "#FFFFFF", 0.4, 0.55)
def wig(head, over):  # loose ends over his hood and down his front
    for k in range(9):
        s = -1 + 2 * k / 8; ln = over * (0.52, 0.30, 0.66, 0.36, 0.24, 0.46, 0.74, 0.34, 0.5)[k]
        strand([head + Vector((0.02 * s, -0.05, 0.06)), head + Vector((0.17 * s, -0.06, 0.05 - 0.05 * abs(s))), head + Vector((0.27 * s, -0.06, -0.10 - 0.06 * abs(s))), head + Vector((0.29 * s + 0.02 * math.sin(k * 3), -0.06, -ln * 0.7)), head + Vector((0.27 * s + 0.04 * math.sin(k * 5), -0.06, -ln))], 0.0085)
if SHOT == "web":
    p0, head, top = atS(*K["hand"]), atD(*K["hood"]), K["top"]
    main = [p0, p0.lerp(Vector((p0.x + 0.2, p0.y, top)), 0.5), Vector((p0.x + 0.26, p0.y, top)), Vector(((p0.x + head.x) / 2 + 0.1, head.y - 0.02, top + 0.12)), Vector((head.x + 0.1, head.y - 0.03, top - 0.15)), head + Vector((0.16, -0.04, 0.34)), head + Vector((-0.03, -0.05, 0.05))]
    strand(main, 0.012); strand([m + Vector((0.035 * math.sin(i * 2.1), 0, 0.03 * math.cos(i * 1.7))) * (0 < i < 6) for i, m in enumerate(main)], 0.007)
    wig(head, 1)

if SHOT == "yard":  # behind the houses: he has just come through a fence, and now the paddling pool
    px, py = K["pool"]
    for z0, rr, c in ((0.10, 0.10, "#FF6FA8"), (0.27, 0.095, "#FFE066"), (0.43, 0.09, "#4CC3F0")):
        bpy.ops.mesh.primitive_torus_add(major_radius=0.92, minor_radius=rr, major_segments=72, minor_segments=20, location=(px, py, z0)); o = bpy.context.object; o.data.materials.append(mat("ring" + c, c, 0.25)); o.data.shade_smooth()
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=90, y_segments=90, size=0.86)
    for v in [v for v in bm.verts if v.co.length > 0.86]: bm.verts.remove(v)
    for v in bm.verts: d = v.co.length; v.co.z = 0.035 * math.sin(d * 24) * math.exp(-d * 1.2); v.co += Vector((px, py, 0.40))
    w = mat("water", "#58C7EE", 0.08, 0.12); obj("water", bm, w).data.shade_smooth()
    bm = bmesh.new(); drop = mat("drop", "#9FE3FA", 0.06, 0.35)
    for i in range(30):  # tongues of water, each a row of balls getting thinner, melted into one surface; a few drops fly off their ends
        u = rng.uniform(-1, 1); x0 = px + K["splash"] + 0.30 * u; y0 = py - 0.05 + rng.uniform(-0.42, 0.30); vx, vz = 1.15 * u + 0.35, rng.uniform(1.5, 2.9) * (1 - 0.35 * abs(u)); T = rng.uniform(0.30, 0.52)
        at = lambda t: (x0 + vx * t, y0 + 0.25 * (y0 - py) * t, 0.40 + vz * t - 2.6 * t * t)
        for k in range(26): sph(bm, at(T * k / 25), 0.085 * (1 - 0.72 * k / 25), sub=2)
        for k in range(2): sph(bm, at(T * (1.18 + 0.2 * k)), 0.026 - 0.008 * k, sub=2)
    o = obj("drops", bm, drop); m = o.modifiers.new("melt", "REMESH"); m.mode = "VOXEL"; m.voxel_size = 0.014; m.use_smooth_shade = True; m = o.modifiers.new("soft", "SMOOTH"); m.factor = 0.5; m.iterations = 6
    bm = bmesh.new()  # the last fence, still in the air
    for i in range(13): box(bm, (px - 1.0 - 0.9 * rng.random(), py + rng.normal(0.1, 0.35), 0.3 + 1.5 * rng.random()), (0.115, 0.03, rng.uniform(0.3, 0.62)))
    o = obj("bits", bm, bpy.data.materials["white"], 0.008)
    for isl in range(13):  # each piece turned its own way
        vs = o.data.vertices[isl * 8:isl * 8 + 8]; c = sum((v.co for v in vs), Vector()) / 8; R = Matrix.Rotation(rng.uniform(-1.4, 1.4), 3, "Y") @ Matrix.Rotation(rng.uniform(-0.6, 0.6), 3, "Z")
        for v in vs: v.co = c + R @ (v.co - c)
    pink = mat("pink", "#FF7FB0", 0.5); fx, fy = K["flamingo"]; bm = bmesh.new(); sph(bm, (fx, fy, 0.78), 0.2, (1.35, 0.7, 0.85)); sph(bm, (fx - 0.30, fy, 1.32), 0.075); obj("bird", bm, pink).data.shade_smooth()
    strand([Vector((fx - 0.2, fy, 0.82)), Vector((fx - 0.42, fy, 0.98)), Vector((fx - 0.22, fy, 1.14)), Vector((fx - 0.14, fy, 1.34)), Vector((fx - 0.30, fy, 1.34))], 0.045, pink)
    for s in (-0.05, 0.07): strand([Vector((fx + s, fy, 0.65)), Vector((fx + s, fy, 0.35)), Vector((fx + s * 1.3, fy, 0.0))], 0.012, mat("leg", "#3A3A44", 0.5))
    strand([Vector((fx - 0.35, fy, 1.33)), Vector((fx - 0.43, fy, 1.31)), Vector((fx - 0.45, fy, 1.23))], 0.022, bpy.data.materials["leg"])
    lx, ly, lz = K["lamp"]; steel = bpy.data.materials["steel"]; bm = bmesh.new(); cyl(bm, (lx, ly, lz / 2), 0.05, lz, 20, 0.035); obj("post", bm, steel)
    strand([Vector((lx, ly, lz - 0.02)), Vector((lx - 0.06, ly, lz + 0.14)), Vector((lx - 0.35, ly, lz + 0.18)), Vector((lx - 0.62, ly, lz + 0.14))], 0.03, steel); bm = bmesh.new(); box(bm, (lx - 0.72, ly, lz + 0.12), (0.42, 0.2, 0.09)); obj("lamp", bm, steel, 0.03)
    strand([atS(*K["hand"]), atS(*K["hand"]).lerp(Vector((lx - 0.7, ly, lz + 0.08)), 0.5), Vector((lx - 0.7, ly, lz + 0.08))], 0.012)
if SHOT == "bus":  # two on one bench, seen over the seat in front of them
    for n, c, ro in (("seat", "#2C8C8A", 0.75), ("seat2", "#23706F", 0.8), ("shell", "#E9E4D6", 0.5), ("rail", "#F4B92E", 0.3), ("dark", "#22252E", 0.5)): mat(n, c, ro)
    M_ = bpy.data.materials; bm = bmesh.new(); box(bm, (0, 1.0, 0.35), (5, 0.1, 0.95)); box(bm, (0, 1.0, 2.05), (5, 0.1, 0.50))
    box(bm, (0, -0.2, 2.62), (5, 2.6, 0.1)); box(bm, (0, 1.0, 2.45), (5, 0.1, 0.4))  # the ceiling
    for x0 in (-2.05, 0.0, 2.05): box(bm, (x0, 1.0, 1.3), (0.16, 0.1, 1.2))
    obj("wall", bm, M_["shell"], 0.03); bm = bmesh.new(); box(bm, (0, 0.96, 0.84), (5, 0.06, 0.05)); box(bm, (0, 0.96, 1.79), (5, 0.06, 0.05)); obj("gum", bm, M_["dark"], 0.01)
    for x0, c in ((-0.52, "seat"), (0.52, "seat")):
        bm = bmesh.new(); box(bm, (x0, 0.62, 0.72), (0.98, 0.16, 1.05)); obj("back", bm, M_[c], 0.07)
        bm = bmesh.new(); box(bm, (x0, -0.72, 0.02), (1.035, 0.16, 1.22)); obj("front", bm, M_["seat2"], 0.08)
        strand([Vector((x0 - 0.40, -0.72, 0.60)), Vector((x0 - 0.40, -0.72, 0.78)), Vector((x0, -0.72, 0.80)), Vector((x0 + 0.40, -0.72, 0.78)), Vector((x0 + 0.40, -0.72, 0.60))], 0.028, M_["rail"])
    for x0 in (-0.72, 0.72): bm = bmesh.new(); box(bm, (x0, -0.1, 2.555), (0.95, 0.24, 0.04)); obj("tube", bm, mat("tube", "#FFF6DC", 0.5, 1.6), 0.015)
    strand([Vector((-3, 0.1, 2.12)), Vector((0, 0.1, 2.12)), Vector((3, 0.1, 2.12))], 0.024, M_["rail"])
    for x0 in (-1.12, 1.16): bm = bmesh.new(); cyl(bm, (x0, -0.2, 1.1), 0.026, 2.4); obj("pole", bm, M_["rail"])
    bm = bmesh.new(); box(bm, (1.16, -0.25, 1.30), (0.13, 0.06, 0.18)); obj("stop", bm, mat("stop", "#E03A3A", 0.4, 0.2), 0.02)
    bm = bmesh.new(); box(bm, (0, 0.90, 2.06), (1.5, 0.08, 0.27)); obj("sign", bm, M_["dark"], 0.02)
    tx = bpy.data.curves.new("t", "FONT"); tx.body = "STOPS LEFT: 11"; tx.size = 0.17; tx.align_x = "CENTER"; tx.align_y = "CENTER"; tx.extrude = 0.004; tx.materials.append(mat("led", "#FFB32E", 0.5, 1.3)); o = bpy.data.objects.new("t", tx); o.location = (0, 0.85, 2.06); o.rotation_euler = (math.pi / 2, 0, 0); sc.collection.objects.link(o)
    bm = bmesh.new(); box(bm, (0, 9, 0.3), (40, 0.2, 1.3)); obj("hedge", bm, mat("hedge", "#4E9A3C", 0.9))  # what goes by outside: a hedge, two roofs, a lot of sky
    for x0, c in ((-2.5, "#F6D27A"), (2.9, "#9CC7E8")):
        bm = bmesh.new(); box(bm, (x0, 10, 1.0), (2.9, 1, 1.5)); obj("h", bm, mat("h" + c, c, 0.8)); bm = bmesh.new(); vs = [bm.verts.new(q) for q in ((x0 - 1.7, 9.4, 1.7), (x0 + 1.7, 9.4, 1.7), (x0 + 1.1, 9.4, 2.6), (x0 - 1.1, 9.4, 2.6))]; bm.faces.new(vs); obj("r", bm, mat("r" + c, "#C9523A", 0.8))
    f = bpy.data.lights.new("fill", "AREA"); f.energy = 42; f.size = 2.4; f.color = (1, 0.95, 0.88); fo = bpy.data.objects.new("fill", f); fo.location = (-1.6, -2.6, 2.7); fo.rotation_euler = (Vector((0, 0.3, 1.0)) - fo.location).to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(fo)
    so.rotation_euler = (math.radians(-50), 0, math.radians(-28)); wig(atD(*K["hood"]), 0.75)

cam = bpy.data.cameras.new("c"); cam.lens = K["lens"]; cam.sensor_fit = "VERTICAL"; cam.sensor_height = 36; co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); sc.camera = co
co.location = K["cam"]; co.rotation_euler = (Vector(K["look"]) - co.location).to_track_quat("-Z", "Y").to_euler(); co.rotation_euler.rotate_axis("Z", math.radians(K["roll"]))
cam.dof.use_dof = True; cam.dof.focus_distance = (Vector((0, K["spidey"][2], 1)) - co.location).length; cam.dof.aperture_fstop = 1.1
sc.render.engine = "BLENDER_EEVEE"; sc.eevee.taa_render_samples = 96; sc.eevee.use_raytracing = True; sc.eevee.use_shadows = True
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1080, 1920, int(PC); sc.view_settings.view_transform = "Standard"; sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
