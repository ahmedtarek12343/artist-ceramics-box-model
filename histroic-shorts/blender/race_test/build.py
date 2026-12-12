# Blender world for the Flash race face-match test (storm push-in -> 1967 start line).
# Run:  blender -b -P blender/race_test/build.py -- <storm|city> <capture.json> <mattes dir> <out dir> [preview|final] [f0 f1]
# The cards are NOT drawn here: Remotion draws them from the same camera and they are laid over these frames.
# Each card is here only as an invisible shadow caster cut out by its own mask, so its shadow lands on this ground.
# Coordinates in the capture are three.js (y up); Blender is z up: (x, y, z) -> (x, -z, y).
import bpy, bmesh, json, math, os, sys
import numpy as np
from mathutils import Quaternion, Vector

argv = sys.argv[sys.argv.index("--") + 1:]
SHOT, CAP, MATTES, OUT = argv[0], argv[1], os.path.abspath(argv[2]), os.path.abspath(argv[3])
QUALITY = argv[4] if len(argv) > 4 else "preview"
cap = json.load(open(CAP))
cams = {int(k): v for k, v in cap["cams"][SHOT].items()}
cards = {int(k): v for k, v in cap["cards"][SHOT].items()}
F0, F1 = (int(argv[5]), int(argv[6])) if len(argv) > 6 else (min(cams), max(cams))
STORM = SHOT == "storm"
OVERSCAN = 1.03


def B(p):
    return Vector((p[0], -p[2], p[1]))


def hexc(h, a=1.0):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (a,)


def rnd(key):
    """Deterministic 0..1 from a string."""
    h = 2166136261
    for ch in key:
        h = ((h ^ ord(ch)) * 16777619) & 0xFFFFFFFF
    return (h % 100000) / 100000


bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.frame_start, sc.frame_end = F0, F1
sc.render.fps = 30
sc.render.resolution_x, sc.render.resolution_y = 1080, 1920
sc.render.resolution_percentage = 100
for eng in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
    try:
        sc.render.engine = eng
        break
    except TypeError:
        pass
ee = sc.eevee


def tryset(o, k, v):
    try:
        setattr(o, k, v)
    except Exception as e:
        print("skip", k, e)


tryset(ee, "taa_render_samples", 24 if QUALITY == "preview" else 96)
tryset(ee, "use_raytracing", True)
tryset(ee, "use_shadows", True)
tryset(ee, "shadow_ray_count", 2)
tryset(ee, "shadow_step_count", 6)
tryset(ee, "volumetric_end", 420.0)
tryset(ee, "volumetric_tile_size", "8" if QUALITY == "preview" else "4")
tryset(ee, "use_volumetric_shadows", True)
tryset(sc.render, "use_motion_blur", True)
tryset(sc.render, "motion_blur_shutter", 0.5)
tryset(ee, "motion_blur_steps", 2)
sc.view_settings.view_transform = "AgX"
tryset(sc.view_settings, "look", "AgX - Medium High Contrast")
sc.view_settings.exposure = 0.0
sc.render.image_settings.file_format = "PNG"
sc.render.filepath = os.path.join(OUT, SHOT, "")

# ------------------------------------------------------------------ materials
MATS = {}


def mat(name, color, rough=0.8, metal=0.0, emit=None, emit_k=0.0, spec=0.5, bump=0.0, noise_col=0.0):
    key = (name, color, rough, metal, emit, emit_k, bump, noise_col)
    if key in MATS:
        return MATS[key]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = hexc(color)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if emit:
        bsdf.inputs["Emission Color"].default_value = hexc(emit)
        bsdf.inputs["Emission Strength"].default_value = emit_k
    if bump > 0 or noise_col > 0:
        tc = nt.nodes.new("ShaderNodeTexCoord")
        nz = nt.nodes.new("ShaderNodeTexNoise")
        nz.inputs["Scale"].default_value = 3.0
        nz.inputs["Detail"].default_value = 6.0
        nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
        if bump > 0:
            bp = nt.nodes.new("ShaderNodeBump")
            bp.inputs["Strength"].default_value = bump
            nt.links.new(nz.outputs["Fac"], bp.inputs["Height"])
            nt.links.new(bp.outputs["Normal"], bsdf.inputs["Normal"])
        if noise_col > 0:
            mx = nt.nodes.new("ShaderNodeMix")
            mx.data_type = "RGBA"
            mx.blend_type = "MULTIPLY"
            mx.inputs["Factor"].default_value = noise_col
            mx.inputs["A"].default_value = hexc(color)
            nt.links.new(nz.outputs["Color"], mx.inputs["B"])
            nt.links.new(mx.outputs["Result"], bsdf.inputs["Base Color"])
    MATS[key] = m
    return m


# ------------------------------------------------------------------ primitives (shared meshes, one object each)
ROOT = bpy.data.objects.new("WORLD", None)  # everything beside the road travels with the scroll
sc.collection.objects.link(ROOT)


def _mesh(kind, size=(1, 1, 1)):
    name = "_" + kind
    bm = bmesh.new()
    if kind == "cube":
        bmesh.ops.create_cube(bm, size=1.0)
    elif kind == "cyl":  # radius 1, height 1, along z
        bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=1.0, radius2=1.0, depth=1.0)
    elif kind == "ball":
        bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0)
    elif kind == "cone":
        bmesh.ops.create_cone(bm, cap_ends=True, segments=3, radius1=1.0, radius2=0.0, depth=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if kind in ("cyl", "ball"):
        for p in me.polygons:
            p.use_smooth = kind == "ball" or abs(p.normal.z) < 0.5
    return me


def obj(kind, at, size, m, rot=(0, 0, 0), parent=ROOT, name=None):
    """`at` and `size` in three.js terms (size = w, h, d along three's x, y, z); rot = three-axis euler (x, y, z)."""
    w, h, d = size
    me = _mesh(kind, (w, d, h))  # one mesh per object, built at its real size: textures in object space are in metres
    me.materials.append(m)
    o = bpy.data.objects.new(name or kind, me)
    o.location = B(at)
    o.rotation_euler = (rot[0], -rot[2], rot[1])
    sc.collection.objects.link(o)
    o.parent = parent
    return o


def box(at, size, m, rot=(0, 0, 0), **k):
    return obj("cube", at, size, m, rot, **k)


def cyl(at, r, h, m, rot=(0, 0, 0), **k):
    # three's cylinder stands along y; ours along Blender z, which is three's y: same thing
    return obj("cyl", at, (2 * r, h, 2 * r), m, rot, **k)


def ball(at, s, m, rot=(0, 0, 0), **k):
    return obj("ball", at, s, m, rot, **k)


def plane(name, w, d, m, at=(0, 0, 0), cuts=0, parent=ROOT):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=cuts + 1, y_segments=cuts + 1, size=0.5)
    bmesh.ops.scale(bm, vec=(w, d, 1), verts=bm.verts)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    o.location = B(at)
    me.materials.append(m)
    sc.collection.objects.link(o)
    o.parent = parent
    return o


# ------------------------------------------------------------------ textures drawn in numpy
def np_image(name, arr):
    h, w, _ = arr.shape
    img = bpy.data.images.new(name, w, h, alpha=True)
    img.pixels.foreach_set(np.flipud(arr).astype(np.float32).ravel())
    img.pack()
    return img


def road_image(wet):
    # 12 m of road (u) by 9 m across (v), 96 px a metre: lane paint of First Avenue / the highway
    W, H = 1152, 864
    base = np.array(hexc("#2E2E38" if wet else "#4C4E58"), dtype=np.float32)
    rng = np.random.default_rng(7)
    a = np.empty((H, W, 4), np.float32)
    grain = rng.normal(0, 0.012, (H, W, 1)).astype(np.float32)
    a[:] = base
    a[..., :3] += grain
    paint = np.array(hexc("#ECEAE2"), np.float32)
    yellow = np.array(hexc("#E8C040"), np.float32)

    def band(v0, v1, col, u_on=None):
        y0, y1 = int((v0 + 4.5) / 9 * H), int((v1 + 4.5) / 9 * H)
        if u_on is None:
            a[y0:y1, :] = col
        else:
            for (u0, u1) in u_on:
                a[y0:y1, int(u0 / 12 * W):int(u1 / 12 * W)] = col

    for s in (-1, 1):
        band(s * 4.2 - 0.06, s * 4.2 + 0.06, paint)  # edge lines
        band(s * 1.55 - 0.05, s * 1.55 + 0.05, paint, [(0, 3), (6, 9)])  # dashed lane lines
    if not wet:
        band(-0.16, -0.06, yellow)
        band(0.06, 0.16, yellow)
    else:
        band(-0.05, 0.05, yellow, [(0, 4), (6, 10)])
    a[..., 3] = 1
    return np_image("road", np.clip(a, 0, 1))


def road_mat(wet):
    m = bpy.data.materials.new("road")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = road_image(wet)
    tex.interpolation = "Cubic"
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1 / 12, 1 / 9, 1)
    mp.inputs["Location"].default_value = (0, 0.5, 0)  # object space is metres: u = x / 12, v = y / 9 + 0.5
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], tex.inputs["Vector"])
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    nz = nt.nodes.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 0.35
    nz.inputs["Detail"].default_value = 8
    nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
    rr = nt.nodes.new("ShaderNodeMapRange")
    rr.inputs["To Min"].default_value = 0.08 if wet else 0.6
    rr.inputs["To Max"].default_value = 0.45 if wet else 0.9
    nt.links.new(nz.outputs["Fac"], rr.inputs["Value"])
    nt.links.new(rr.outputs["Result"], bsdf.inputs["Roughness"])
    bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = 0.08
    fine = nt.nodes.new("ShaderNodeTexNoise")
    fine.inputs["Scale"].default_value = 60
    nt.links.new(tc.outputs["Object"], fine.inputs["Vector"])
    nt.links.new(fine.outputs["Fac"], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], bsdf.inputs["Normal"])
    return m


# ------------------------------------------------------------------ sky (a dome painted by the world shader, clouds by view direction)
def world(horizon, mid, zenith, cloud_lit, cloud_dark, cover, sun_dir, sun_col, glow_k, fog_col, fog_d):
    w = bpy.data.worlds.new("sky")
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    N = nt.nodes
    L = nt.links
    bg = N["Background"]
    tc = N.new("ShaderNodeTexCoord")
    sep = N.new("ShaderNodeSeparateXYZ")
    L.new(tc.outputs["Generated"], sep.inputs[0])
    # gradient by height
    ramp = N.new("ShaderNodeValToRGB")
    cr = ramp.color_ramp
    cr.elements[0].position, cr.elements[0].color = 0.0, hexc(horizon)
    cr.elements[1].position, cr.elements[1].color = 0.55, hexc(zenith)
    e = cr.elements.new(0.16)
    e.color = hexc(mid)
    L.new(sep.outputs["Z"], ramp.inputs["Fac"])
    # clouds: the view ray hits a flat ceiling; noise there, drifting
    mx = N.new("ShaderNodeMath"); mx.operation = "MAXIMUM"; mx.inputs[1].default_value = 0.06
    L.new(sep.outputs["Z"], mx.inputs[0])
    div = N.new("ShaderNodeVectorMath"); div.operation = "DIVIDE"
    L.new(tc.outputs["Generated"], div.inputs[0])
    comb = N.new("ShaderNodeCombineXYZ")
    L.new(mx.outputs[0], comb.inputs[0]); L.new(mx.outputs[0], comb.inputs[1]); L.new(mx.outputs[0], comb.inputs[2])
    L.new(comb.outputs[0], div.inputs[1])
    nz = N.new("ShaderNodeTexNoise")
    nz.noise_dimensions = "4D"
    nz.inputs["Scale"].default_value = 0.45
    nz.inputs["Detail"].default_value = 9
    nz.inputs["Roughness"].default_value = 0.58
    nz.inputs["Distortion"].default_value = 0.25
    nz.inputs["W"].default_value = 0.0
    fc = nz.inputs["W"].driver_add("default_value")
    fc.driver.expression = "frame*0.002"
    L.new(div.outputs[0], nz.inputs["Vector"])
    cm = N.new("ShaderNodeMapRange")
    cm.inputs["From Min"].default_value = 1 - cover
    cm.inputs["From Max"].default_value = 1 - cover + 0.22
    L.new(nz.outputs["Fac"], cm.inputs["Value"])
    hz = N.new("ShaderNodeMapRange")  # thin out at the horizon and below
    hz.inputs["From Min"].default_value = 0.02
    hz.inputs["From Max"].default_value = 0.2
    L.new(sep.outputs["Z"], hz.inputs["Value"])
    cmask = N.new("ShaderNodeMath"); cmask.operation = "MULTIPLY"
    L.new(cm.outputs[0], cmask.inputs[0]); L.new(hz.outputs[0], cmask.inputs[1])
    # cloud shade: lit toward the sun, dark away, a second noise for their bellies
    sd = Vector(sun_dir).normalized()
    dot = N.new("ShaderNodeVectorMath"); dot.operation = "DOT_PRODUCT"
    dot.inputs[1].default_value = tuple(sd)
    L.new(tc.outputs["Generated"], dot.inputs[0])
    sh = N.new("ShaderNodeMapRange")
    sh.inputs["From Min"].default_value = -0.4
    sh.inputs["From Max"].default_value = 1.0
    L.new(dot.outputs["Value"], sh.inputs["Value"])
    belly = N.new("ShaderNodeTexNoise")
    belly.inputs["Scale"].default_value = 2.2
    belly.inputs["Detail"].default_value = 4
    L.new(div.outputs[0], belly.inputs["Vector"])
    add = N.new("ShaderNodeMath"); add.operation = "MULTIPLY_ADD"
    add.inputs[1].default_value = 0.6
    L.new(belly.outputs["Fac"], add.inputs[0]); L.new(sh.outputs[0], add.inputs[2])
    ccol = N.new("ShaderNodeMix"); ccol.data_type = "RGBA"
    ccol.inputs["A"].default_value = hexc(cloud_dark)
    ccol.inputs["B"].default_value = hexc(cloud_lit)
    L.new(add.outputs[0], ccol.inputs["Factor"])
    sky = N.new("ShaderNodeMix"); sky.data_type = "RGBA"
    L.new(cmask.outputs[0], sky.inputs["Factor"])
    L.new(ramp.outputs["Color"], sky.inputs["A"])
    L.new(ccol.outputs["Result"], sky.inputs["B"])
    # glow round the sun
    pw = N.new("ShaderNodeMath"); pw.operation = "POWER"; pw.inputs[1].default_value = 24
    clampd = N.new("ShaderNodeMath"); clampd.operation = "MAXIMUM"; clampd.inputs[1].default_value = 0
    L.new(dot.outputs["Value"], clampd.inputs[0]); L.new(clampd.outputs[0], pw.inputs[0])
    gk = N.new("ShaderNodeMath"); gk.operation = "MULTIPLY"; gk.inputs[1].default_value = glow_k
    L.new(pw.outputs[0], gk.inputs[0])
    glow = N.new("ShaderNodeMix"); glow.data_type = "RGBA"; glow.blend_type = "ADD"
    glow.inputs["B"].default_value = hexc(sun_col)
    L.new(gk.outputs[0], glow.inputs["Factor"])
    L.new(sky.outputs["Result"], glow.inputs["A"])
    L.new(glow.outputs["Result"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = 1.0
    # haze in the air: distance takes the colour of the horizon
    hm = bpy.data.materials.new("haze")
    hm.use_nodes = True
    hn = hm.node_tree
    hn.nodes.remove(hn.nodes["Principled BSDF"])
    vol = hn.nodes.new("ShaderNodeVolumePrincipled")
    vol.inputs["Color"].default_value = hexc(fog_col)
    vol.inputs["Density"].default_value = fog_d
    vol.inputs["Anisotropy"].default_value = 0.35
    hn.links.new(vol.outputs[0], hn.nodes["Material Output"].inputs["Volume"])
    haze = obj("cube", (0, 60, -150), (900, 120, 500), hm, parent=None, name="haze")
    haze.visible_shadow = False


def sun(dir3, color, k, angle=1.2):
    d = B(dir3).normalized()
    lt = bpy.data.lights.new("sun", "SUN")
    lt.energy = k
    lt.color = hexc(color)[:3]
    lt.angle = math.radians(angle)
    o = bpy.data.objects.new("sun", lt)
    o.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(o)


# ------------------------------------------------------------------ the sets
def city():
    world("#A8CCF8", "#4A90F0", "#1446C8", "#FFFFFF", "#B4C4DC", 0.33, (0.45, 0.72, 0.55), "#FFF4DC", 0.6, "#CFE0F6", 0.0012)
    sun((0.45, 0.72, 0.55), "#FFF2D8", 4.6)
    S = cams[F0]["start"] or 0.9
    road = plane("road", 600, 9, road_mat(False), at=(100, 0, 0))
    ground = plane("ground", 1200, 1200, mat("paving", "#BEB9AE", 0.92, noise_col=0.25, bump=0.05), at=(0, -0.03, 0))
    paving = mat("pavement", "#C9C4BA", 0.9, noise_col=0.2, bump=0.08)
    kerb = mat("kerb", "#E6E2D8", 0.75)
    for s in (-1, 1):
        box((100, 0.075, s * 7.6), (600, 0.15, 6), paving)
        box((100, 0.09, s * 4.58), (600, 0.18, 0.26), kerb)
    joint = mat("joint", "#A8A398", 0.9)
    for i in range(-40, 160):
        box((1.5 + 3 * i, 0.152, -7.6), (0.03, 0.004, 6), joint)
    box((100, 0.55, -10.9), (600, 1.1, 0.9), mat("hedge", "#3E7C3A", 0.95, bump=0.6, noise_col=0.45))
    box((100, 0.05, -24), (600, 0.1, 25.6), mat("lawn", "#6FAA58", 0.95, bump=0.2, noise_col=0.35))
    # flags outside the United Nations: real cloth, waving
    FL = [("#C8202A", "#FFFFFF"), ("#1B4FB0", "#F2C230"), ("#1E8A4E", "#FFFFFF"), ("#F2C230", "#C8202A"), ("#FFFFFF", "#1B4FB0"), ("#E0701E", "#1E8A4E"), ("#5FA8E0", "#FFFFFF"), ("#C8202A", "#F2C230")]
    pole = mat("pole", "#EEEEF2", 0.25, 0.6)
    gold = mat("gold", "#E0B840", 0.25, 1.0)
    for i in range(-30, 60):
        x = 1.5 + 3 * i
        cyl((x, 3.6, -6.5), 0.045, 7.2, pole)
        ball((x, 7.26, -6.5), (0.09, 0.09, 0.09), gold)
        a, b = FL[i % len(FL)]
        flag(x, a, b, i)
    # street lamps with bunting between
    iron = mat("iron", "#3A3E4A", 0.4, 0.7)
    lampg = mat("lamp", "#FFF4D0", 0.3, emit="#FFF4D0", emit_k=2.0)
    bunt = [mat(f"bunt{j}", c, 0.8) for j, c in enumerate(["#C8202A", "#F2C230", "#1B4FB0", "#FFFFFF", "#1E8A4E"])]
    for i in range(-6, 10):
        x = 8 + 16 * i
        cyl((x, 3.3, -5.1), 0.085, 6.6, iron)
        cyl((x, 0.3, -5.1), 0.16, 0.6, iron)
        box((x, 6.5, -4.4), (0.1, 0.1, 1.5), iron)
        box((x, 6.42, -3.7), (0.3, 0.14, 0.6), iron)
        box((x, 6.34, -3.7), (0.22, 0.03, 0.46), lampg)
        for j in range(1, 24):
            t = j / 24
            obj("cone", (x + 16 * t, 5.0 - 0.7 * math.sin(math.pi * t) - 0.21, -5.1), (0.2, 0.42, 0.02), bunt[j % 5], rot=(math.pi / 2, 0, 0))
    # trees on the lawn: lumpy crowns of several noisy balls
    bark = mat("bark", "#6A4A32", 0.9, bump=0.4)
    leaves = [mat(f"leaf{c}", c, 0.85, bump=0.9, noise_col=0.5) for c in ("#4F9A48", "#5FAA54", "#458A40")]
    for i in range(-8, 14):
        x = 6 + 16 * i + 3 * rnd(f"tx{i}")
        z = -15 - 4 * rnd(f"tz{i}")
        cyl((x, 1.7, z), 0.26, 3.4, bark)
        for j in range(6):
            ang = j * 2.4 + rnd(f"ta{i}{j}")
            r = 1.0 + 0.7 * rnd(f"tr{i}{j}")
            crown = ball((x + 1.1 * math.cos(ang), 4.6 + 0.9 * rnd(f"th{i}{j}"), z + 1.1 * math.sin(ang)), (r * 1.2, r, r * 1.2), leaves[j % 3])
            lumpy(crown)
    # office blocks across the lawn
    for (bx, w, h, wall) in [(8, 13, 30, "#D8D2C4"), (24, 12, 44, "#B8C4D0"), (39, 13, 24, "#CDB8A0"), (-10, 14, 36, "#CDB8A0"), (-28, 12, 28, "#D8D2C4"), (56, 14, 38, "#B8C4D0"), (72, 12, 26, "#D8D2C4")]:
        tower(bx, -46, w, h, 12, wall)
    # the United Nations and the start, at the start line
    un = bpy.data.objects.new("UN", None)
    sc.collection.objects.link(un)
    un.parent = ROOT
    un.location = B((S, 0, 0))
    marble = mat("marble", "#E8E6DE", 0.6, bump=0.03)
    glassUN = mat("unglass", "#2E6E70", 0.04, 0.9)
    mull = mat("mullion", "#E8EEEA", 0.4, 0.3)
    box((15, 44, -31), (34, 88, 10), marble, parent=un)
    box((15, 45, -25.94), (31.4, 84, 0.1), glassUN, parent=un)
    for f in range(1, 22):
        box((15, 3 + 4 * f, -25.86), (31.4, 0.28, 0.1), mull, parent=un)
    for c in range(1, 11):
        box((15 - 15.7 + 2.855 * c, 45, -25.86), (0.14, 84, 0.1), mull, parent=un)
    box((15, 88.8, -31), (34.6, 1.6, 10.6), mat("cap", "#F2F0E8", 0.5), parent=un)
    # the General Assembly hall and its dome
    hall = mat("hall", "#E6E2D6", 0.7, bump=0.03)
    box((-26, 6.5, -27), (44, 13, 22), hall, parent=un)
    box((-26, 6.2, -15.94), (40, 8.4, 0.1), mat("hallglass", "#7FA9DC", 0.06, 0.85), parent=un)
    for c in range(9):
        box((-26 - 18 + 4.5 * c, 6.5, -15.86), (0.5, 13, 0.16), mat("fin", "#F2EEE4", 0.6), parent=un)
    ball((-26, 13, -27), (9, 3.4, 9), mat("dome", "#C8D4D0", 0.35, 0.5), parent=un)
    # the start line and the CHARITY RACE banner on two posts
    box((0, 0.008, -1.5), (0.3, 0.012, 5.4), mat("line", "#F4F4EE", 0.6), parent=un)
    post = mat("post", "#E8E8EE", 0.3, 0.5)
    for sx in (-2.6, 2.6):
        cyl((sx, 3.8, -5.6), 0.09, 7.6, post, parent=un)
        cyl((sx, 0.2, -5.6), 0.2, 0.4, mat("foot", "#C8C8D0", 0.4, 0.5), parent=un)
    banner(un)
    return [road, ground]


def lumpy(o):
    md = o.modifiers.new("sub", "SUBSURF")
    md.levels = md.render_levels = 1
    tx = bpy.data.textures.get("lump") or bpy.data.textures.new("lump", "CLOUDS")
    tx.noise_scale = 0.45
    d = o.modifiers.new("disp", "DISPLACE")
    d.texture = tx
    d.strength = 0.35
    d.texture_coords = "LOCAL"  # (global would swim as the world scrolls)


def tower(x, z, w, h, d, wall):
    box((x, h / 2, z), (w, h, d), mat("wall" + wall, wall, 0.8, bump=0.05))
    box((x, h + 0.4, z), (w + 0.6, 0.8, d + 0.6), mat("cornice", "#EDE8DC", 0.6))
    g = mat("towerglass", "#3E6EA8", 0.04, 0.9)
    for f in range(int((h - 3) // 3.5)):
        box((x, 4.4 + 3.5 * f, z + d / 2 + 0.04), (w - 1.4, 1.9, 0.1), g)
    box((x, 1.6, z + d / 2 + 0.06), (3.2, 3.2, 0.12), mat("door", "#2A3444", 0.3, 0.4))


def flag(x, a, b, i):
    me = bpy.data.meshes.new("flag")
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=14, y_segments=8, size=0.5)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("flag", me)
    o.scale = (1.5, 0.96, 1)
    o.rotation_euler = (math.pi / 2, 0, 0)
    o.location = B((x + 0.78, 6.38, -6.5))
    me.materials.append(mat("flag" + a, a, 0.85))
    me.materials.append(mat("flag" + b, b, 0.85))
    for p in me.polygons:
        p.material_index = 0 if p.center.y > 0 else 1
        p.use_smooth = True
    vg = o.vertex_groups.new(name="free")
    for v in me.vertices:
        vg.add([v.index], (v.co.x + 0.5) ** 1.2, "REPLACE")
    sc.collection.objects.link(o)
    o.parent = ROOT
    wv = o.modifiers.new("wave", "WAVE")
    wv.use_normal = True
    wv.use_y = False
    wv.height = 0.06
    wv.width = 0.55
    wv.speed = -0.06
    wv.narrowness = 1.2
    wv.time_offset = -40 * rnd(f"fl{i}")
    wv.vertex_group = "free"
    wv.start_position_x = -0.5


def banner(parent):
    cream = mat("bannerc", "#F6F2E6", 0.8)
    red = mat("bannerr", "#C8202A", 0.8)
    navy = mat("bannern", "#1B2F6E", 0.8)
    box((0, 6.45, -5.63), (5.2, 2.25, 0.04), mat("bannerback", "#D8D2C4", 0.8), parent=parent)
    box((0, 6.45, -5.6), (5.0, 2.05, 0.03), cream, parent=parent)
    box((0, 7.395, -5.58), (5.0, 0.16, 0.02), red, parent=parent)
    box((0, 5.505, -5.58), (5.0, 0.16, 0.02), red, parent=parent)
    font = None
    for f in ("C:/Windows/Fonts/ariblk.ttf", "C:/Windows/Fonts/arialbd.ttf"):
        if os.path.exists(f):
            font = bpy.data.fonts.load(f)
            break
    for txt, y, m, size in (("CHARITY", 6.85, navy, 0.78), ("RACE", 6.02, red, 0.78)):
        cu = bpy.data.curves.new(txt, "FONT")
        cu.body = txt
        if font:
            cu.font = font
        cu.align_x, cu.align_y = "CENTER", "CENTER"
        cu.size = size
        cu.extrude = 0.004
        t = bpy.data.objects.new(txt, cu)
        t.data.materials.append(m)
        t.location = B((0, y, -5.575))
        t.rotation_euler = (math.pi / 2, 0, 0)
        sc.collection.objects.link(t)
        t.parent = parent


def storm():
    world("#FF8040", "#5C3884", "#100C2C", "#B890D0", "#221C40", 0.62, (0.86, 0.2, 0.32), "#FFA058", 2.2, "#6A4A78", 0.003)
    sun((0.86, 0.2, 0.32), "#FFA058", 4.4, angle=2.0)
    road = plane("road", 1200, 9, road_mat(True), at=(500, 0, 0))
    ground = plane("ground", 2000, 2000, mat("dirt", "#7A6A62", 0.95, noise_col=0.35, bump=0.1), at=(400, -0.03, 0))
    gravel = mat("gravel", "#8E7A64", 0.95, noise_col=0.3, bump=0.3)
    for s in (-1, 1):
        box((500, 0.012, s * 5.2), (1200, 0.024, 1.5), gravel)
    wood = mat("wood", "#6E4E34", 0.85, bump=0.3)
    wire = mat("wire", "#20202A", 0.5, 0.5)
    insul = mat("insul", "#CFE0DC", 0.15)
    post = mat("marker", "#F2F0E8", 0.6)
    refl = mat("refl", "#E0281E", 0.3, emit="#E0281E", emit_k=3.0)
    fence = mat("fence", "#8A6A48", 0.9, bump=0.3)
    rock = [mat("rock1", "#6E5650", 0.95, bump=0.6, noise_col=0.3), mat("rock2", "#5C4844", 0.95, bump=0.6, noise_col=0.3)]
    scrub = [mat("scrub1", "#4E5638", 0.95, bump=0.8, noise_col=0.4), mat("scrub2", "#5E5A3E", 0.95, bump=0.8, noise_col=0.4)]
    x0 = int(min(c["scroll"] for c in cams.values())) - 150
    x1 = int(max(c["scroll"] for c in cams.values())) + 300
    for x in range(x0 - x0 % 15, x1, 15):  # telegraph poles and sagging wires
        cyl((x + 7.5, 4, -8), 0.12, 8, wood)
        box((x + 7.5, 7.35, -8), (0.16, 0.16, 2.3), wood)
        for dz in (-0.95, 0, 0.95):
            cyl((x + 7.5, 7.52, -8 + dz), 0.055, 0.18, insul)
            pts = [(0, 7.6), (5, 7.22), (10, 7.22), (15, 7.6)]
            for s in range(3):
                (a0, b0), (a1, b1) = pts[s], pts[s + 1]
                box((x + 7.5 + (a0 + a1) / 2, (b0 + b1) / 2, -8 + dz), (math.hypot(a1 - a0, b1 - b0), 0.025, 0.025), wire, rot=(0, 0, math.atan2(b1 - b0, a1 - a0)))
    for x in range(x0 - x0 % 6, x1, 6):
        box((x + 3, 0.45, -4.75), (0.09, 0.9, 0.05), post)
        box((x + 3, 0.74, -4.72), (0.07, 0.12, 0.02), refl)
    for x in range(x0 - x0 % 3, x1, 3):
        box((x + 1.5, 0.65, -13.5), (0.14, 1.3, 0.14), fence)
    box(((x0 + x1) / 2, 1.02, -13.5), (x1 - x0, 0.1, 0.06), fence)
    box(((x0 + x1) / 2, 0.58, -13.5), (x1 - x0, 0.1, 0.06), fence)
    n = 0
    for x in range(x0, x1, 7):
        n += 1
        z = -16 - 70 * rnd(f"rkz{n}") ** 1.4
        r = 0.3 + 1.1 * rnd(f"rkr{n}") ** 2
        lumpy(ball((x + 4 * rnd(f"rkx{n}"), r * 0.28, z), (r * 1.35, r * 0.7, r), rock[n % 2], rot=(0, 3 * rnd(f"rka{n}"), 0)))
        z = -6.6 - 60 * rnd(f"shz{n}") ** 1.6
        if abs(z + 8) > 0.8 and abs(z + 13.5) > 0.8:
            r = 0.25 + 0.4 * rnd(f"shr{n}")
            lumpy(ball((x + 4 * rnd(f"shx{n}"), r * 0.6, z), (r * 1.2, r * 0.8, r), scrub[n % 2]))
    # mesas on the horizon (they stand still: not children of the scrolling world)
    for i in range(12):
        mx = -420 + 76 * i + 30 * rnd(f"mx{i}")
        mz = -230 - 110 * rnd(f"mz{i}")
        w = 46 + 80 * rnd(f"mw{i}")
        h = 16 + 34 * rnd(f"mh{i}")
        c = mat("mesa", "#7A5A6A" if i % 2 else "#6C5068", 0.95, bump=0.5, noise_col=0.4)
        lumpy(box((mx, h / 2, mz), (w, h, 34), c, rot=(0, 0.3 * rnd(f"ma{i}"), 0), parent=None))
    return [road, ground]


# ------------------------------------------------------------------ build, then the camera and the scroll from the capture
storm() if STORM else city()  # road and ground are children of WORLD too: their textures travel with the scroll

cam_data = bpy.data.cameras.new("cam")
cam_data.sensor_fit = "VERTICAL"
cam_data.sensor_height = 24.0
cam_data.clip_start, cam_data.clip_end = 0.2, 3000
cam_data.dof.use_dof = True
cam_data.dof.aperture_fstop = 4.0
cam = bpy.data.objects.new("cam", cam_data)
sc.collection.objects.link(cam)
sc.camera = cam

for F in range(F0, F1 + 1):
    c = cams.get(F) or cams[min(cams, key=lambda k: abs(k - F))]
    k = c["cam"]
    pos, look = B(k["position"]), B(k["lookAt"])
    q = (look - pos).to_track_quat("-Z", "Y")
    q = q @ Quaternion((0, 0, 1), math.radians(k.get("roll") or 0))
    cam.location = pos
    cam.rotation_mode = "QUATERNION"
    cam.rotation_quaternion = q
    fov = math.radians(k.get("fov") or 40)
    fov = 2 * math.atan(math.tan(fov / 2) / OVERSCAN)
    cam_data.lens = 12.0 / math.tan(fov / 2)
    cam_data.dof.focus_distance = (B(c["focus"]) - pos).length if c.get("focus") else 10
    cam.keyframe_insert("location", frame=F)
    cam.keyframe_insert("rotation_quaternion", frame=F)
    cam_data.keyframe_insert("lens", frame=F)
    cam_data.dof.keyframe_insert("focus_distance", frame=F)
    ROOT.location = (-c["scroll"], 0, 0)
    ROOT.keyframe_insert("location", frame=F)
for a in (cam.animation_data, cam_data.animation_data, ROOT.animation_data):
    if a and a.action:
        for fc in getattr(a.action, "fcurves", []):
            for kp in fc.keyframe_points:
                kp.interpolation = "LINEAR"

# ------------------------------------------------------------------ the cards' shadows: a plane in each card's plane, cut out by its mask
for who in ("superman", "flash"):
    fr = sorted(F for F in cards if any(c["who"] == who for c in cards[F]))
    seq_dir = os.path.join(MATTES, f"{SHOT}-{who}")
    if not fr or not os.path.isdir(seq_dir):
        continue
    first_file = sorted(os.listdir(seq_dir))[0]
    me = bpy.data.meshes.new("caster")
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=120, y_segments=120, size=0.5)
    bm.to_mesh(me)
    bm.free()
    me.uv_layers.new(name="UV")
    o = bpy.data.objects.new(f"shadow-{who}", me)
    sc.collection.objects.link(o)
    o.rotation_euler = (math.pi / 2, 0, 0)
    o.scale = (8, 6, 1)
    for F in fr:
        c = next(c for c in cards[F] if c["who"] == who)
        o.location = B((c["at"][0], c["at"][1] + 2.2, c["z"]))
        o.keyframe_insert("location", frame=F)
    uvp = o.modifiers.new("proj", "UV_PROJECT")
    uvp.uv_layer = "UV"
    uvp.projector_count = 1
    uvp.projectors[0].object = cam
    uvp.aspect_x, uvp.aspect_y = 1080, 1920
    m = bpy.data.materials.new(f"mask-{who}")
    m.use_nodes = True
    nt = m.node_tree
    out = nt.nodes["Material Output"]
    nt.nodes.remove(nt.nodes["Principled BSDF"])
    tex = nt.nodes.new("ShaderNodeTexImage")
    img = bpy.data.images.load(os.path.join(seq_dir, first_file))
    img.source = "SEQUENCE"
    tex.image = img
    tex.extension = "CLIP"
    tex.image_user.frame_duration = len(os.listdir(seq_dir))
    tex.image_user.frame_start = F0
    tex.image_user.frame_offset = int("".join(ch for ch in first_file if ch.isdigit())) - 1
    tex.image_user.use_auto_refresh = True
    uvn = nt.nodes.new("ShaderNodeUVMap")
    uvn.uv_map = "UV"
    nt.links.new(uvn.outputs["UV"], tex.inputs["Vector"])
    dif = nt.nodes.new("ShaderNodeBsdfDiffuse")
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    mx = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(tex.outputs["Color"], mx.inputs["Fac"])
    nt.links.new(tr.outputs[0], mx.inputs[1])
    nt.links.new(dif.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs["Surface"])
    tryset(m, "surface_render_method", "DITHERED")
    tryset(m, "use_transparent_shadow", True)
    me.materials.append(m)
    o.visible_camera = False
    o.visible_diffuse = False
    o.visible_glossy = False
    o.visible_volume_scatter = False
    o.visible_shadow = True

os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, f"{SHOT}.blend"))
if "--norender" not in argv:
    bpy.ops.render.render(animation=True)
