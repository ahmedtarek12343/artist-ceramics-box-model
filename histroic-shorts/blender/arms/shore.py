# The shore below Connors' beach house at night, for the six-arms Short (the fight, Morbius in the surf, the bite, the
# loop). Built in Blender axes: x along the beach, +y out to sea, z up. The sand slopes gently into the water; the sea
# surges up the slope and back (the waterline and its foam travel), the moon hangs low over the water with its path,
# old pier posts walk out into the sea, rocks and a driftwood log sit on the sand, and the house waits up on the dune
# with its windows lit.
#   blender -b -P blender/arms/shore.py -- <shot> <capture.json> <mattes dir> <out dir> [low|preview|final] [f0 f1] [--ph] [--ink] [--cast=..] [--norender]
import math, os, sys
import bmesh, bpy
from mathutils import Vector

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
import kit
from kit import mat, rnd

S = kit.args()
kit.setup(samples=24)
SLOPE = 0.035  # the beach falls 3.5 cm a metre toward the sea
SEA_Z = -0.11  # still water: the waterline sits near y = 3.1


def T(x, y, z):
    """Blender axes -> the scene (three.js) axes kit's lights take."""
    return (x, z, -y)


def sand_h(x, y):
    """Ground height: the slope into the sea, ripples, and the dune rising behind (toward -y) to the house."""
    h = -SLOPE * y + 0.03 * math.sin(x * 1.7 + y * 0.6) * math.sin(y * 2.3)
    if y < -7:
        d = -7 - y
        h += 0.11 * d * d / (1 + 0.04 * d * d) + 0.35 * math.sin(x * 0.22 + 1.0) * min(1, d / 6)
    return h


def ground(name, x0, x1, y0, y1, nx, ny, m):
    bm = bmesh.new()
    vs = [[bm.verts.new((lerpf(x0, x1, i / nx), lerpf(y0, y1, j / ny), 0)) for i in range(nx + 1)] for j in range(ny + 1)]
    for j in range(ny):
        for i in range(nx):
            bm.faces.new((vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]))
    for v in bm.verts:
        v.co.z = sand_h(v.co.x, v.co.y)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(m)
    o = bpy.data.objects.new(name, me)
    return kit._link(o, None)


def lerpf(a, b, t):
    return a + (b - a) * t


def rock(name, at, s, m, seed):
    o = kit.ball(T(*at), (s[0], s[2], s[1]), m, sub=3, name=name)
    d = o.modifiers.new("lumps", "DISPLACE")
    tx = bpy.data.textures.new(name + "-tx", "VORONOI")
    tx.noise_scale = 0.6 + 0.3 * rnd(seed)
    d.texture, d.strength = tx, 0.35 * min(s)
    o.rotation_euler = (0.2 * rnd(seed + "a"), 0.15 * rnd(seed + "b"), 6.28 * rnd(seed + "c"))
    bv = o.modifiers.new("bevel", "BEVEL")
    bv.width, bv.segments = 0.02, 2
    return o


# ------------------------------------------------------------------ materials
M = dict(
    sand=mat("sand", "#8A8478", rough=0.95, bump=0.4, noise=0.25, scale=3),
    wet=mat("wetsand", "#4A4C52", rough=0.22, bump=0.25, noise=0.2, scale=2, coat=0.4),
    sea=mat("sea", "#0C2036", rough=0.06, bump=0.5, scale=1.6, coat=0.8),
    rock=mat("rock", "#3C3E46", rough=0.8, bump=0.6, noise=0.4, scale=1.5),
    wood=mat("drift", "#7A7060", rough=0.9, bump=0.5, noise=0.4, scale=4),
    post=mat("post", "#2E2A26", rough=0.85, bump=0.4, noise=0.3, scale=3),
    grass=mat("grass", "#4A5A3A", rough=0.8, noise=0.3, scale=5),
    house=mat("house", "#2A2C36", rough=0.85, noise=0.2, scale=2),
    roof=mat("roofn", "#34343F", rough=0.8, noise=0.2, scale=3),
    window=kit.emissive("window", "#FFC27A", 3.2),
)
M["sand"] = kit.ph("ph-sand", "coast_sand_01", "#9A9384", contrast=0.6, size=3.0, rough=0.95, nmap=1.0) or M["sand"]
M["wet"] = kit.ph("ph-wet", "coast_sand_01", "#4E5058", contrast=0.45, size=3.0, rough=0.25, nmap=0.6, coat=0.5) or M["wet"]
M["house"] = kit.ph("ph-siding", "weathered_plank_siding", "#3A3C46", contrast=0.6, size=2.2, rough=0.85) or M["house"]


def foam_mat(name):
    """White foam with lacy holes (noise in object space), fading to nothing at its seaward edge."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    bsdf = N["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = kit.hexc("#DDE6EE")
    bsdf.inputs["Roughness"].default_value = 0.6
    tc = N.new("ShaderNodeTexCoord")
    nz = N.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 3.5
    nz.inputs["Detail"].default_value = 6
    L.new(tc.outputs["Object"], nz.inputs["Vector"])
    sep = N.new("ShaderNodeSeparateXYZ")
    L.new(tc.outputs["UV"] if False else tc.outputs["Generated"], sep.inputs[0])
    # Generated y: 0 at the landward edge .. 1 seaward; the foam is thickest just behind the leading edge
    edge = N.new("ShaderNodeFloatCurve")
    c = edge.mapping.curves[0]
    c.points[0].location = (0.0, 0.0)
    c.points[1].location = (1.0, 0.0)
    c.points.new(0.08, 1.0)
    c.points.new(0.35, 0.55)
    edge.mapping.update()
    L.new(sep.outputs["Y"], edge.inputs["Value"])
    ramp = N.new("ShaderNodeMapRange")
    ramp.inputs["From Min"].default_value = 0.42
    ramp.inputs["From Max"].default_value = 0.62
    L.new(nz.outputs["Fac"], ramp.inputs["Value"])
    mul = N.new("ShaderNodeMath")
    mul.operation = "MULTIPLY"
    L.new(edge.outputs["Value"], mul.inputs[0])
    L.new(ramp.outputs["Result"], mul.inputs[1])
    L.new(mul.outputs[0], bsdf.inputs["Alpha"])
    kit.tryset(m, "surface_render_method", "DITHERED")
    kit.tryset(m, "blend_method", "HASHED")
    return m


# ------------------------------------------------------------------ the beach
WET_Y = 1.4  # dry sand above, dark wet sand below: the two meshes share this edge (no overlap, nothing level fights)
ground("sand", -40, 40, -34, WET_Y, 160, 72, M["sand"])
ground("wetsand", -40, 40, WET_Y, 14, 160, 25, M["wet"])

# the sea: swells rolling in (a wave modifier), and the whole surface surging up the slope and back every few seconds
bm = bmesh.new()
bmesh.ops.create_grid(bm, x_segments=300, y_segments=200, size=0.5)
bmesh.ops.scale(bm, vec=(220, 160, 1), verts=bm.verts)
bmesh.ops.translate(bm, vec=(0, 79, 0), verts=bm.verts)  # from y = -1 (under the sand) out to 159
me = bpy.data.meshes.new("sea")
bm.to_mesh(me)
bm.free()
for p in me.polygons:
    p.use_smooth = True
me.materials.append(M["sea"])
sea = kit._link(bpy.data.objects.new("sea", me), None)
wv = sea.modifiers.new("swell", "WAVE")
wv.use_x, wv.use_y = False, True
wv.use_normal = False
wv.height, wv.width, wv.narrowness, wv.speed = 0.06, 2.2, 1.2, -0.035
wv.start_position_y = 2.0
wv.time_offset = -400
kit.grid((0, -0.14, -520), 1200, 724, M["sea"], name="sea-far")  # flat, from y = 158 to the horizon


def surge(f, k=0):
    """How far up the beach the water has run at frame f (0 = drawn back, 1 = the top of the wash): a slow rush in and
    a slower draw back, about every 3.3 s, each wash a little different."""
    P = 100.0
    t = ((f + 37 * k) % P) / P
    up = 0.32
    s = math.sin(math.pi / 2 * t / up) if t < up else math.cos(math.pi / 2 * (t - up) / (1 - up)) ** 1.6
    return s * (0.8 + 0.2 * math.sin(f / P * 2.1 + k))


F0, F1 = S["f0"], S["f1"]
for f in range(F0, F1 + 1):
    sea.location.z = SEA_Z + 0.07 * surge(f)  # 7 cm of rise runs the water two metres up the slope
    sea.keyframe_insert("location", index=2, frame=f)

# foam: a lacy band riding the front of each wash, and a second, fainter one behind it
for k, (w, lag, alpha_y) in enumerate(((1.6, 0, 1.0), (2.6, 18, 0.6))):
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=240, y_segments=6, size=0.5)
    bmesh.ops.scale(bm, vec=(90, w, 1), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(0, w / 2, 0), verts=bm.verts)  # its landward edge at y = 0 (Generated y = 0)
    me = bpy.data.meshes.new(f"foam{k}")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(foam_mat(f"foam{k}"))
    fo = kit._link(bpy.data.objects.new(f"foam{k}", me), None)
    fo.visible_shadow = False
    for f in range(F0, F1 + 1):
        z = SEA_Z + 0.07 * surge(f - lag, k)
        y = -(z + 0.006) / SLOPE  # where the water meets the sand
        fo.location = (0.0, y - 0.05, z + 0.012 + 0.004 * k)
        fo.rotation_euler = (-math.atan(SLOPE), 0, 0)
        fo.scale = (1, 0.6 + 0.4 * surge(f - lag, k), 1)
        fo.keyframe_insert("location", frame=f)
        fo.keyframe_insert("rotation_euler", frame=f)
        fo.keyframe_insert("scale", frame=f)

# ------------------------------------------------------------------ the old pier: posts walking out into the sea
for i in range(9):
    for side in (-1, 1):
        x = 9.5 + side * 0.9 + 0.08 * math.sin(i * 2.1 + side)
        y = 1.0 + i * 2.2
        hgt = 1.6 + 0.5 * rnd(f"pp{i}{side}") - (0.9 if i in (5, 6) and side > 0 else 0)
        base = sand_h(x, y) if y < 3 else -0.9
        p = kit.cyl(T(x, y, base + hgt / 2), 0.13, hgt, M["post"], seg=10, name="pier-post", bevel=0.02)
        p.rotation_euler = (0.06 * (rnd(f"pt{i}{side}") - 0.5), 0.06 * (rnd(f"pu{i}{side}") - 0.5), 0)
for i in (0, 1, 2, 4):  # a few cross beams still hanging on
    y = 1.0 + i * 2.2
    kit.box(T(9.5, y, sand_h(9.5, min(y, 2.9)) + 1.25 if y < 3 else 0.6), (2.1, 0.12, 0.2), M["post"], rot=(0, 0, 0.08 * (rnd(f"cb{i}") - 0.5)), name="pier-beam")

# ------------------------------------------------------------------ rocks, driftwood, dune grass, a snow fence
for i, (x, y, s) in enumerate(((-5.2, 1.2, (0.9, 0.7, 0.55)), (-6.4, 2.6, (1.4, 1.0, 0.8)), (-4.3, 3.6, (0.6, 0.5, 0.35)), (6.2, -1.8, (0.7, 0.55, 0.4)), (-8.5, -3.5, (1.1, 0.8, 0.7)), (4.8, 5.5, (0.8, 0.6, 0.5)))):
    rock(f"rock{i}", (x, y, sand_h(x, y) + s[2] * 0.3), s, M["rock"], f"rk{i}")
log = kit.cyl(T(3.2, -2.6, sand_h(3.2, -2.6) + 0.13), 0.15, 3.4, M["wood"], rot=(math.pi / 2, 0.35, 0.05), seg=12, name="driftwood", r2=0.11, bevel=0.02)
kit.cyl(T(2.0, -3.1, sand_h(2.0, -3.1) + 0.3), 0.05, 0.9, M["wood"], rot=(0.6, 0.35, 0.9), seg=6, name="drift-branch")
for k in range(200):
    x = (rnd(f"gx{k}") - 0.5) * 70
    y = -8 - rnd(f"gy{k}") * 24
    hh = 0.5 + 0.8 * rnd(f"gh{k}")
    for j in range(3):
        b = kit.cyl(T(x + 0.12 * j, y + 0.07 * j, sand_h(x, y) + hh / 2 - 0.05), 0.05, hh, M["grass"], r2=0.004, seg=4, name="grass")
        b.rotation_euler = ((rnd(f"gt{k}{j}") - 0.5) * 0.5, (rnd(f"gr{k}{j}") - 0.5) * 0.5, 0)
for k in range(30):
    x, y = -18 + k * 0.5, -10.5 - 0.6 * math.sin(k * 0.3)
    kit.box(T(x, y, sand_h(x, y) + 0.45), (0.07, 1.0, 0.03), M["wood"], rot=(0, 0, (rnd(f"sf{k}") - 0.5) * 0.15), bevel=0, name="fence-slat")

# ------------------------------------------------------------------ the house on the dune, lamps lit
HX, HY = -4.0, -24.0
hz = sand_h(HX, HY)
kit.box(T(HX, HY, hz + 3.0), (12, 6.0, 7), M["house"], name="house")
for s in (1, -1):
    kit.box(T(HX, HY + s * 1.9, hz + 7.0), (12.6, 0.25, 4.6), M["roof"], rot=(-s * 0.62, 0, 0), name="house-roof")
kit.box(T(HX + 3.5, HY - 1.0, hz + 8.6), (0.8, 2.2, 0.8), M["roof"], name="chimney")
for i, (x, z) in enumerate(((-4.0, 1.6), (-1.4, 1.6), (1.4, 1.6), (4.0, 1.6), (-2.6, 4.2), (2.6, 4.2))):
    lit = i not in (1, 5)
    kit.box(T(HX + x, HY + 3.52, hz + z), (1.1, 1.4, 0.06), M["window"] if lit else M["roof"], bevel=0, name="house-window")
kit.box(T(HX, HY + 4.6, hz + 0.25), (8, 0.5, 2.4), M["post"], name="house-deck")
kit.light("POINT", T(HX, HY + 4.4, hz + 2.6), "#FFB866", 900, size=0.4, name="house-porch")

# ------------------------------------------------------------------ the moon, the sky, the light
MOON = Vector((14.0, 160.0, 26.0))
kit.ball(T(*MOON), (5.0, 5.0, 5.0), kit.emissive("moon", "#F4F0DE", 7), name="moon")
mdir = (Vector((0, 0, 0.6)) - MOON).normalized()  # the way the moonlight travels (Blender axes)
kit.sky("#2C4270", "#14224A", "#05081A", strength=0.55, sun_dir=T(*(-mdir)), sun_col="#9FB8E8", glow=0.6, clouds=0.4, cloud_lit="#6A7EA8", cloud_dark="#0E1430", drift=0.8)
kit.sun(T(*mdir), "#B4C8F0", 2.6, angle=1.2)  # moonlight: rims everyone from the sea side, lays a path on the water
kit.light("AREA", T(0, -14, 9), "#5A6CA4", 2600, size=(24, 8), aim=T(0, 2, 0.5), name="land-fill")  # the sky behind us
kit.light("AREA", T(0, 30, 4), "#3A5A90", 400, size=(30, 4), aim=T(0, 0, 1), name="sea-glow")
kit.haze(T(0, 40, 3), (200, 8, 80), "#5A70A0", 0.0012, anis=0.4, name="sea-air")

S["ground"] = sand_h  # the cast stands on the slope
kit.camera_from_capture()
kit.finish()
