# Shared Blender kit for the Histroic Blender pipeline (see .claude/skills/histroic-cinematic-short/references/blender-pipeline.md).
# A set script does:  import kit; kit.setup(...); build the set with kit.box/cyl/...; kit.camera_from_capture(); kit.card_shadows(); kit.render()
# Positions and sizes are three.js units (y up), the same numbers the scene file uses; kit.B converts to Blender (z up).
import bpy, bmesh, json, math, os, sys
import numpy as np
from mathutils import Quaternion, Vector

OVERSCAN = 1.03
S = {}  # run state: scene, args, capture


def B(p):
    return Vector((p[0], -p[2], p[1]))


def hexc(h, a=1.0):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (a,)


def rnd(key):
    h = 2166136261
    for ch in str(key):
        h = ((h ^ ord(ch)) * 16777619) & 0xFFFFFFFF
    return (h % 100000) / 100000


def tryset(o, k, v):
    try:
        setattr(o, k, v)
    except Exception as e:
        print("skip", k, e)


def args():
    """<shot> <capture.json> <mattes dir> <out dir> [preview|final] [f0 f1]"""
    a = sys.argv[sys.argv.index("--") + 1:]
    cap = json.load(open(a[1]))
    shot = a[0]
    cams = {int(k): v for k, v in cap["cams"][shot].items()}
    cards = {int(k): v for k, v in cap["cards"].get(shot, {}).items()}
    props = {int(k): v for k, v in cap.get("props", {}).get(shot, {}).items()}
    f0, f1 = (int(a[5]), int(a[6])) if len(a) > 6 else (min(cams), max(cams))
    look = next(iter(cams.values())).get("look", "day") if cams else "day"
    S.update(look=look, shot=shot, cams=cams, cards=cards, props=props, mattes=os.path.abspath(a[2]), out=os.path.abspath(a[3]), quality=a[4] if len(a) > 4 else "preview", f0=f0, f1=f1, norender="--norender" in a, ink="--ink" in a, ph="--ph" in a, cast=next((x.split("=", 1)[1] for x in a if x.startswith("--cast=")), None))
    return S


def setup(samples=24, volumes=True):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    S["sc"] = sc
    sc.frame_start, sc.frame_end = S["f0"], S["f1"]
    sc.render.fps = 30
    sc.render.resolution_x, sc.render.resolution_y = 1080, 1920
    low = S["quality"] == "low"  # the owner's notes rounds: half size, few samples (the full render comes last)
    if low:
        sc.render.resolution_percentage = 50
        samples = 16 if S.get("steady") else 8
    for eng in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
        try:
            sc.render.engine = eng
            break
        except TypeError:
            pass
    ee = sc.eevee
    tryset(ee, "taa_render_samples", samples if S["quality"] in ("preview", "low") else samples * 4)
    tryset(ee, "use_raytracing", True)
    tryset(ee, "use_shadows", True)
    tryset(ee, "shadow_ray_count", 2)
    tryset(ee, "shadow_step_count", 8)
    tryset(ee, "use_volumetric_shadows", volumes)
    tryset(ee, "volumetric_tile_size", "16" if low else "8" if S["quality"] == "preview" else "4")
    tryset(ee, "volumetric_end", 60.0)
    tryset(ee, "fast_gi_method", "GLOBAL_ILLUMINATION")
    tryset(ee, "use_fast_gi", True)
    tryset(sc.render, "use_motion_blur", True)
    tryset(sc.render, "motion_blur_shutter", 0.5)
    if S.get("steady"):  # against flicker: the blur is rendered in steps (one step smears a fast head into ghost copies)
        tryset(ee, "motion_blur_steps", 4)
        tryset(ee, "shadow_ray_count", 3)
    sc.view_settings.view_transform = "AgX"
    tryset(sc.view_settings, "look", "AgX - Medium High Contrast")
    sc.render.image_settings.file_format = "PNG"
    sc.render.filepath = os.path.join(S["out"], S["shot"], "")
    return sc


# ------------------------------------------------------------------ materials
_M = {}


def mat(name, color, rough=0.7, metal=0.0, emit=None, emit_k=0.0, bump=0.0, noise=0.0, scale=3.0, trans=0.0, coat=0.0, tex=None, tex_scale=1.0):
    """Principled material. `noise` darkens/lightens the colour with object-space noise (metres-sized meshes, so it holds
    still on moving objects); `bump` adds the same noise as surface relief; `tex` is an image laid in object space."""
    key = (name, color, rough, metal, emit, emit_k, bump, noise, scale, trans, coat, id(tex))
    if key in _M:
        return _M[key]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    b = N["Principled BSDF"]
    b.inputs["Base Color"].default_value = hexc(color)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if trans:
        b.inputs["Transmission Weight"].default_value = trans
        tryset(m, "surface_render_method", "DITHERED")
        tryset(m, "use_raytrace_refraction", True)
        tryset(m, "use_transparent_shadow", True)
    if coat:
        b.inputs["Coat Weight"].default_value = coat
    if emit:
        b.inputs["Emission Color"].default_value = hexc(emit)
        b.inputs["Emission Strength"].default_value = emit_k
    tc = N.new("ShaderNodeTexCoord")
    col = None
    if tex is not None:
        t = N.new("ShaderNodeTexImage")
        t.image = tex
        mp = N.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (tex_scale, tex_scale, tex_scale)
        L.new(tc.outputs["Object"], mp.inputs["Vector"])
        L.new(mp.outputs["Vector"], t.inputs["Vector"])
        tryset(t, "projection", "BOX")
        tryset(t, "projection_blend", 0.2)
        col = t.outputs["Color"]
        L.new(col, b.inputs["Base Color"])
    if bump > 0 or noise > 0:
        nz = N.new("ShaderNodeTexNoise")
        nz.inputs["Scale"].default_value = scale
        nz.inputs["Detail"].default_value = 8.0
        nz.inputs["Roughness"].default_value = 0.6
        L.new(tc.outputs["Object"], nz.inputs["Vector"])
        if noise > 0:
            mr = N.new("ShaderNodeMapRange")
            mr.inputs["To Min"].default_value = 1 - noise
            mr.inputs["To Max"].default_value = 1 + noise * 0.5
            L.new(nz.outputs["Fac"], mr.inputs["Value"])
            mx = N.new("ShaderNodeMix")
            mx.data_type = "RGBA"
            mx.blend_type = "MULTIPLY"
            mx.inputs["Factor"].default_value = 1.0
            if col is None:
                mx.inputs["A"].default_value = hexc(color)
            else:
                L.new(col, mx.inputs["A"])
            L.new(mr.outputs["Result"], mx.inputs["B"])
            L.new(mx.outputs["Result"], b.inputs["Base Color"])
        if bump > 0:
            bp = N.new("ShaderNodeBump")
            bp.inputs["Strength"].default_value = bump
            bp.inputs["Distance"].default_value = 0.02
            L.new(nz.outputs["Fac"], bp.inputs["Height"])
            L.new(bp.outputs["Normal"], b.inputs["Normal"])
    _M[key] = m
    return m


def emissive(name, color, k):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    N = m.node_tree.nodes
    N.remove(N["Principled BSDF"])
    e = N.new("ShaderNodeEmission")
    e.inputs["Color"].default_value = hexc(color)
    e.inputs["Strength"].default_value = k
    m.node_tree.links.new(e.outputs[0], N["Material Output"].inputs["Surface"])
    return m


def image(name, arr):
    """A numpy (h, w, 4) float image, linear colour, into Blender."""
    h, w, _ = arr.shape
    img = bpy.data.images.new(name, w, h, alpha=True)
    img.colorspace_settings.name = "Linear Rec.709" if "Linear Rec.709" in [c.name for c in img.colorspace_settings.bl_rna.properties["name"].enum_items] else img.colorspace_settings.name
    img.pixels.foreach_set(np.flipud(np.clip(arr, 0, 1)).astype(np.float32).ravel())
    img.pack()
    return img


def lin(hexstr):
    return np.array(hexc(hexstr)[:3], np.float32)


# ------------------------------------------------------------------ geometry: one real-size mesh per object
def _link(o, parent):
    S["sc"].collection.objects.link(o)
    if parent is not None:
        o.parent = parent
    return o


def mesh_obj(name, bm, m, at=(0, 0, 0), rot=(0, 0, 0), parent=None, smooth=False, bevel=0.0):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    if isinstance(m, (list, tuple)):
        for x in m:
            me.materials.append(x)
    else:
        me.materials.append(m)
    o = bpy.data.objects.new(name, me)
    o.location = B(at)
    o.rotation_euler = (rot[0], -rot[2], rot[1])
    if bevel > 0:
        bv = o.modifiers.new("bevel", "BEVEL")
        bv.width = bevel
        bv.segments = 2
        bv.limit_method = "ANGLE"
        tryset(bv, "harden_normals", True)
    return _link(o, parent)


def box(at, size, m, rot=(0, 0, 0), parent=None, bevel=0.012, name="box"):
    """A box centred at `at`, size (w, h, d) along three's x, y, z. Bevelled edges catch the light."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    w, h, d = size
    bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    return mesh_obj(name, bm, m, at, rot, parent, bevel=min(bevel, 0.45 * min(size)) if bevel else 0)


def cyl(at, r, h, m, rot=(0, 0, 0), parent=None, seg=24, r2=None, name="cyl", bevel=0.0):
    """A cylinder (or cone, with r2) standing along three's y, centred at `at`."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    o = mesh_obj(name, bm, m, at, rot, parent, bevel=bevel)
    for p in o.data.polygons:
        p.use_smooth = abs(p.normal.z) < 0.5
    return o


def ball(at, s, m, rot=(0, 0, 0), parent=None, sub=3, name="ball"):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
    bmesh.ops.scale(bm, vec=(s[0], s[2], s[1]), verts=bm.verts)
    return mesh_obj(name, bm, m, at, rot, parent, smooth=True)


def lathe(at, profile, m, seg=40, parent=None, name="lathe", rot=(0, 0, 0)):
    """A turned shape (flask, lamp shade, vase): profile = [(radius, height), ...] from the bottom up."""
    bm = bmesh.new()
    vs = [bm.verts.new((r, 0, y)) for r, y in profile]
    for a, b2 in zip(vs, vs[1:]):
        bm.edges.new((a, b2))
    bmesh.ops.spin(bm, geom=bm.verts[:] + bm.edges[:], cent=(0, 0, 0), axis=(0, 0, 1), angle=2 * math.pi, steps=seg, use_merge=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return mesh_obj(name, bm, m, at, rot, parent, smooth=True)


def grid(at, w, d, m, cuts=(1, 1), rot=(0, 0, 0), parent=None, name="grid", height=None):
    """A flat grid w x d in three's x/z (a floor, a rug, a cloth); `height(x, z)` lifts each vertex (three's y)."""
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=cuts[0], y_segments=cuts[1], size=0.5)
    bmesh.ops.scale(bm, vec=(w, d, 1), verts=bm.verts)
    if height:
        for v in bm.verts:
            v.co.z = height(v.co.x, -v.co.y)
    return mesh_obj(name, bm, m, at, rot, parent, smooth=height is not None)


def wall_plane(at, w, h, m, facing="+z", parent=None, name="wall"):
    """A vertical rectangle w x h centred at `at`, its face toward `facing` (three axes)."""
    rot = {"+z": (math.pi / 2, 0, 0), "-z": (math.pi / 2, math.pi, 0), "+x": (math.pi / 2, math.pi / 2, 0), "-x": (math.pi / 2, -math.pi / 2, 0)}[facing]
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5)
    bmesh.ops.scale(bm, vec=(w, h, 1), verts=bm.verts)
    o = mesh_obj(name, bm, m, at, (0, 0, 0), parent)
    o.rotation_euler = {"+z": (math.pi / 2, 0, 0), "-z": (math.pi / 2, 0, math.pi), "+x": (math.pi / 2, 0, math.pi / 2), "-x": (math.pi / 2, 0, -math.pi / 2)}[facing]
    return o


def text(at, body, m, size, rot=(math.pi / 2, 0, 0), font_path="C:/Windows/Fonts/arialbd.ttf", extrude=0.004, parent=None):
    cu = bpy.data.curves.new(body, "FONT")
    cu.body = body
    if os.path.exists(font_path):
        cu.font = bpy.data.fonts.load(font_path, check_existing=True)
    cu.align_x, cu.align_y = "CENTER", "CENTER"
    cu.size = size
    cu.extrude = extrude
    t = bpy.data.objects.new(body, cu)
    t.data.materials.append(m)
    t.location = B(at)
    t.rotation_euler = rot
    return _link(t, parent)


# ------------------------------------------------------------------ light
def light(kind, at, color, energy, size=0.2, aim=None, spot=None, name="light", shadow=True):
    lt = bpy.data.lights.new(name, kind)
    lt.energy = energy
    lt.color = hexc(color)[:3]
    tryset(lt, "use_shadow", shadow)
    if kind == "AREA":
        lt.shape = "RECTANGLE"
        lt.size, lt.size_y = size if isinstance(size, (int, float)) else size[0], size if isinstance(size, (int, float)) else size[1]
    elif kind in ("POINT", "SPOT"):
        lt.shadow_soft_size = size
    if kind == "SPOT" and spot:
        lt.spot_size = math.radians(spot)
        lt.spot_blend = 0.6
    o = bpy.data.objects.new(name, lt)
    o.location = B(at)
    if aim is not None:
        o.rotation_euler = (B(aim) - B(at)).to_track_quat("-Z", "Y").to_euler()
    return _link(o, None)


def sun(dir3, color, k, angle=1.0, shadow=True):
    """dir3: the way the light TRAVELS, in scene (three.js) axes: (0.7, -0.12, 1) comes down at about 6 degrees.
    (It used to be aimed the opposite way, which put every sun under the horizon shining up: the glowing porch
    ceiling and the flickering floors.)"""
    lt = bpy.data.lights.new("sun", "SUN")
    lt.energy = k
    lt.color = hexc(color)[:3]
    lt.angle = math.radians(angle)
    tryset(lt, "use_shadow", shadow)
    o = bpy.data.objects.new("sun", lt)
    o.rotation_euler = B(dir3).normalized().to_track_quat("-Z", "Y").to_euler()
    return _link(o, None)


def sky(horizon, mid, zenith, strength=1.0, sun_dir=None, sun_col="#FFFFFF", glow=0.0, clouds=0.0, cloud_lit="#FFFFFF", cloud_dark=None, drift=1.4):
    w = bpy.data.worlds.new("sky")
    S["sc"].world = w
    w.use_nodes = True
    N, L = w.node_tree.nodes, w.node_tree.links
    bg = N["Background"]
    tc = N.new("ShaderNodeTexCoord")
    sep = N.new("ShaderNodeSeparateXYZ")
    L.new(tc.outputs["Generated"], sep.inputs[0])
    ramp = N.new("ShaderNodeValToRGB")
    cr = ramp.color_ramp
    cr.elements[0].position, cr.elements[0].color = 0.0, hexc(horizon)
    cr.elements[1].position, cr.elements[1].color = 0.6, hexc(zenith)
    cr.elements.new(0.18).color = hexc(mid)
    L.new(sep.outputs["Z"], ramp.inputs["Fac"])
    out = ramp.outputs["Color"]
    # below the horizon the world is ground, not more horizon: without this every ceiling and overhang was lit from
    # below by a full-strength horizon colour (the glowing orange porch ceiling)
    gz = N.new("ShaderNodeMath"); gz.operation = "MULTIPLY"; gz.inputs[1].default_value = -4.0; gz.use_clamp = True
    L.new(sep.outputs["Z"], gz.inputs[0])
    gnd = N.new("ShaderNodeMix"); gnd.data_type = "RGBA"
    gnd.inputs["B"].default_value = tuple(c * 0.2 for c in hexc(horizon)[:3]) + (1.0,)
    L.new(gz.outputs[0], gnd.inputs["Factor"]); L.new(out, gnd.inputs["A"])
    out = gnd.outputs["Result"]
    if sun_dir is not None and glow > 0:
        dot = N.new("ShaderNodeVectorMath")
        dot.operation = "DOT_PRODUCT"
        dot.inputs[1].default_value = tuple(B(sun_dir).normalized())
        L.new(tc.outputs["Generated"], dot.inputs[0])
        mx = N.new("ShaderNodeMath"); mx.operation = "MAXIMUM"; mx.inputs[1].default_value = 0
        pw = N.new("ShaderNodeMath"); pw.operation = "POWER"; pw.inputs[1].default_value = 16
        k = N.new("ShaderNodeMath"); k.operation = "MULTIPLY"; k.inputs[1].default_value = glow
        L.new(dot.outputs["Value"], mx.inputs[0]); L.new(mx.outputs[0], pw.inputs[0]); L.new(pw.outputs[0], k.inputs[0])
        add = N.new("ShaderNodeMix"); add.data_type = "RGBA"; add.blend_type = "ADD"
        add.inputs["B"].default_value = hexc(sun_col)
        L.new(k.outputs[0], add.inputs["Factor"]); L.new(out, add.inputs["A"])
        out = add.outputs["Result"]
    if clouds > 0:
        out = _clouds(N, L, tc, out, clouds, cloud_lit, cloud_dark or mid, sun_dir, drift, bg)
    else:
        L.new(out, bg.inputs["Color"])
    bg.inputs["Strength"].default_value = strength
    if "sky_bg2" in S:
        S.pop("sky_bg2").inputs["Strength"].default_value = strength


def _clouds(N, L, tc, out, cover, lit, dark, sun_dir, drift, bg):
    """Clouds the CAMERA sees (never a flat sky); the lighting keeps the plain gradient, so clouds cast nothing.
    Directions are projected onto a cloud layer (xy / (z + 0.12)) and drift with the frame (about `drift` deg/s)."""
    sep = N.new("ShaderNodeSeparateXYZ")
    L.new(tc.outputs["Generated"], sep.inputs[0])
    zz = N.new("ShaderNodeMath"); zz.operation = "ADD"; zz.inputs[1].default_value = 0.12
    L.new(sep.outputs["Z"], zz.inputs[0])
    uvs = []
    for ax in ("X", "Y"):
        d = N.new("ShaderNodeMath"); d.operation = "DIVIDE"
        L.new(sep.outputs[ax], d.inputs[0]); L.new(zz.outputs[0], d.inputs[1])
        uvs.append(d)
    comb = N.new("ShaderNodeCombineXYZ")
    L.new(uvs[0].outputs[0], comb.inputs["X"]); L.new(uvs[1].outputs[0], comb.inputs["Y"])
    mp = N.new("ShaderNodeMapping")
    L.new(comb.outputs[0], mp.inputs["Vector"])
    mp.inputs["Scale"].default_value = (0.9, 2.2, 1)  # streaks along x
    sc = S["sc"]
    for F in (sc.frame_start, sc.frame_end):  # drift: linear over the shot
        mp.inputs["Location"].default_value = (F / 30 * drift * 0.012, 0, 0)
        mp.inputs["Location"].keyframe_insert("default_value", frame=F)
    nz = N.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 1.6
    nz.inputs["Detail"].default_value = 8
    nz.inputs["Roughness"].default_value = 0.6
    L.new(mp.outputs[0], nz.inputs["Vector"])
    mr = N.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value = 0.6 - 0.2 * cover
    mr.inputs["From Max"].default_value = 0.66 - 0.2 * cover  # crisp-edged clouds, not a smear
    L.new(nz.outputs["Fac"], mr.inputs["Value"])
    # fade the layer out toward the horizon and below it
    hz = N.new("ShaderNodeMapRange")
    hz.inputs["From Min"].default_value, hz.inputs["From Max"].default_value = 0.02, 0.22
    L.new(sep.outputs["Z"], hz.inputs["Value"])
    m = N.new("ShaderNodeMath"); m.operation = "MULTIPLY"
    L.new(mr.outputs[0], m.inputs[0]); L.new(hz.outputs[0], m.inputs[1])
    # cloud colour: dark bellies, lit edges toward the sun
    shade = N.new("ShaderNodeMix"); shade.data_type = "RGBA"
    shade.inputs["A"].default_value = hexc(dark)
    shade.inputs["B"].default_value = hexc(lit)
    edge = N.new("ShaderNodeMapRange")
    edge.inputs["From Min"].default_value, edge.inputs["From Max"].default_value = 0.85, 0.55
    L.new(nz.outputs["Fac"], edge.inputs["Value"])
    if sun_dir is not None:
        dot = N.new("ShaderNodeVectorMath"); dot.operation = "DOT_PRODUCT"
        dot.inputs[1].default_value = tuple(B(sun_dir).normalized())
        L.new(tc.outputs["Generated"], dot.inputs[0])
        sunk = N.new("ShaderNodeMapRange")
        sunk.inputs["From Min"].default_value, sunk.inputs["From Max"].default_value = 0.2, 1.0
        sunk.inputs["To Min"].default_value = 0.35
        L.new(dot.outputs["Value"], sunk.inputs["Value"])
        both = N.new("ShaderNodeMath"); both.operation = "MULTIPLY"
        L.new(edge.outputs[0], both.inputs[0]); L.new(sunk.outputs[0], both.inputs[1])
        L.new(both.outputs[0], shade.inputs["Factor"])
    else:
        L.new(edge.outputs[0], shade.inputs["Factor"])
    mix = N.new("ShaderNodeMix"); mix.data_type = "RGBA"
    L.new(m.outputs[0], mix.inputs["Factor"]); L.new(out, mix.inputs["A"]); L.new(shade.outputs["Result"], mix.inputs["B"])
    # camera rays see the clouds, light rays see the plain sky
    bg2 = N.new("ShaderNodeBackground")
    L.new(out, bg.inputs["Color"])
    L.new(mix.outputs["Result"], bg2.inputs["Color"])
    lp = N.new("ShaderNodeLightPath")
    ms = N.new("ShaderNodeMixShader")
    L.new(lp.outputs["Is Camera Ray"], ms.inputs[0]); L.new(bg.outputs[0], ms.inputs[1]); L.new(bg2.outputs[0], ms.inputs[2])
    o = N["World Output"]
    L.new(ms.outputs[0], o.inputs["Surface"])
    S["sky_bg2"] = bg2
    return mix.outputs["Result"]


def haze(at, size, color, density, anis=0.4, name="haze"):
    """Air you can see light in (sun shafts, distance). A box: a World volume turns the sky black in this EEVEE."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    N = m.node_tree.nodes
    N.remove(N["Principled BSDF"])
    v = N.new("ShaderNodeVolumePrincipled")
    v.inputs["Color"].default_value = hexc(color)
    v.inputs["Density"].default_value = density
    v.inputs["Anisotropy"].default_value = anis
    m.node_tree.links.new(v.outputs[0], N["Material Output"].inputs["Volume"])
    o = box(at, size, m, bevel=0, name=name)
    o.visible_shadow = False
    return o


# ------------------------------------------------------------------ camera, props and the cards' shadows from the capture
def camera_from_capture():
    cd = bpy.data.cameras.new("cam")
    cd.sensor_fit = "VERTICAL"
    cd.sensor_height = 24.0
    cd.clip_start, cd.clip_end = 0.05, 2000
    cd.dof.use_dof = True
    cd.dof.aperture_fstop = 2.8
    cam = bpy.data.objects.new("cam", cd)
    _link(cam, None)
    S["sc"].camera = cam
    cam.rotation_mode = "QUATERNION"
    cams = S["cams"]
    for F in range(S["f0"], S["f1"] + 1):
        c = cams.get(F) or cams[min(cams, key=lambda k: abs(k - F))]
        k = c["cam"]
        pos, look = B(k["position"]), B(k["lookAt"])
        cam.location = pos
        cam.rotation_quaternion = (look - pos).to_track_quat("-Z", "Y") @ Quaternion((0, 0, 1), math.radians(k.get("roll") or 0))
        fov = 2 * math.atan(math.tan(math.radians(k.get("fov") or 40) / 2) / OVERSCAN)
        cd.lens = 12.0 / math.tan(fov / 2)
        cd.dof.focus_distance = (B(c["focus"]) - pos).length if c.get("focus") else 10
        cam.keyframe_insert("location", frame=F)
        cam.keyframe_insert("rotation_quaternion", frame=F)
        cd.keyframe_insert("lens", frame=F)
        cd.dof.keyframe_insert("focus_distance", frame=F)
    S["cam"] = cam
    return cam


def key_prop(o, field, base_rot=(0, 0, 0)):
    """Move a prop from the capture (CAPPROP: {F, <field>: [x, y, z], tilt: degrees in the card plane})."""
    for F, p in sorted(S["props"].items()):
        if field not in p:
            continue
        o.location = B(p[field])
        o.rotation_euler = (base_rot[0], base_rot[1] - math.radians(p.get("tilt", 0)), base_rot[2])  # tilt in the card plane
        o.keyframe_insert("location", frame=F)
        o.keyframe_insert("rotation_euler", frame=F)


def card_shadows(lift=2.2, w=8, h=6):
    """An invisible plane in each card's plane, cut out by that card's mask (projected from the camera): the card's
    shadow lands on the set, and nothing of it is seen."""
    whos = sorted({c["who"] for lst in S["cards"].values() for c in lst})
    for who in whos:
        seq = os.path.join(S["mattes"], f"{S['shot']}-{who}")
        if not os.path.isdir(seq):
            print("no masks for", who, seq)
            continue
        files = sorted(os.listdir(seq))
        bm = bmesh.new()
        bmesh.ops.create_grid(bm, x_segments=120, y_segments=120, size=0.5)
        bmesh.ops.scale(bm, vec=(w, h, 1), verts=bm.verts)
        me = bpy.data.meshes.new("caster")
        bm.to_mesh(me)
        bm.free()
        me.uv_layers.new(name="UV")
        o = bpy.data.objects.new(f"shadow-{who}", me)
        _link(o, None)
        o.rotation_euler = (math.pi / 2, 0, 0)
        for F in sorted(S["cards"]):
            c = next((c for c in S["cards"][F] if c["who"] == who), None)
            if c:
                o.location = B((c["at"][0], c["at"][1] + lift, c["z"]))
                o.keyframe_insert("location", frame=F)
        uvp = o.modifiers.new("proj", "UV_PROJECT")
        uvp.uv_layer = "UV"
        uvp.projector_count = 1
        uvp.projectors[0].object = S["cam"]
        uvp.aspect_x, uvp.aspect_y = 1080, 1920
        m = bpy.data.materials.new(f"mask-{who}")
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.remove(nt.nodes["Principled BSDF"])
        tex = nt.nodes.new("ShaderNodeTexImage")
        img = bpy.data.images.load(os.path.join(seq, files[0]))
        img.source = "SEQUENCE"
        tex.image = img
        tex.extension = "CLIP"
        tex.image_user.frame_duration = len(files)
        tex.image_user.frame_start = S["f0"]
        tex.image_user.frame_offset = int("".join(ch for ch in files[0] if ch.isdigit())) - 1
        tex.image_user.use_auto_refresh = True
        uvn = nt.nodes.new("ShaderNodeUVMap")
        uvn.uv_map = "UV"
        nt.links.new(uvn.outputs["UV"], tex.inputs["Vector"])
        mx = nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(tex.outputs["Color"], mx.inputs["Fac"])
        nt.links.new(nt.nodes.new("ShaderNodeBsdfTransparent").outputs[0], mx.inputs[1])
        nt.links.new(nt.nodes.new("ShaderNodeBsdfDiffuse").outputs[0], mx.inputs[2])
        nt.links.new(mx.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
        tryset(m, "surface_render_method", "DITHERED")
        tryset(m, "use_transparent_shadow", True)
        me.materials.append(m)
        for k in ("visible_camera", "visible_diffuse", "visible_glossy", "visible_volume_scatter", "visible_transmission"):
            tryset(o, k, False)
        o.visible_shadow = True


def fcurves(action):
    """An action's curves, in Blender 4 (action.fcurves) and 5 (layers > strips > channel bags)."""
    out = list(getattr(action, "fcurves", None) or [])
    for layer in getattr(action, "layers", []):
        for strip in layer.strips:
            for cb in getattr(strip, "channelbags", []):
                out += list(cb.fcurves)
    return out


def linear_keys():
    """Straight lines between keys: a camera cut (two keys half a frame apart) jumps, it does not swing into the
    frame before it (the smear the Bezier default gave)."""
    for o in bpy.data.objects:
        for a in (o.animation_data, getattr(o.data, "animation_data", None) if o.data else None):
            if a and a.action:
                for fc in fcurves(a.action):
                    for kp in fc.keyframe_points:
                        kp.interpolation = "LINEAR"


def finish():
    if S.get("cast"):
        # the 3D cast for this shot (blender/arms/shots/*.py): characters, their acting, the camera
        import runpy
        runpy.run_path(S["cast"], init_globals={"S": S})
    if S.get("ink"):
        ink_all()
    linear_keys()
    os.makedirs(S["out"], exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(S["out"], f"{S['shot']}.blend"))
    if not S["norender"]:
        bpy.ops.render.render(animation=True)


# ------------------------------------------------------------------ Poly Haven (CC0): textures and skies
PH = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "assets", "polyhaven"))


def ph(name, tex_id, color, contrast=0.8, size=1.0, rough=0.75, nmap=0.8, coat=0.0, grime=0.0):
    """A Poly Haven texture in OUR colour: the photo gives only light and dark (remapped round its middle grey to
    1 +- contrast) times the hex we choose; its normal map gives the relief. Box-projected in object space, `size`
    metres per tile, with the tile also laid at 0.37x size and turned, mixed by a big noise so it never repeats.
    Only with `--ph` on the command line (otherwise the hand-made materials: A/B stills, older previews)."""
    d = os.path.join(PH, tex_id)
    if not S.get("ph") or not os.path.exists(os.path.join(d, "Diffuse.jpg")):
        return None
    key = ("ph", name, tex_id, color, contrast, size, rough, nmap, coat, grime)
    if key in _M:
        return _M[key]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord")

    def sample(fname, non_color, k=1.0, turn=0.0):
        t = N.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(os.path.join(d, fname), check_existing=True)
        if non_color:
            t.image.colorspace_settings.name = "Non-Color"
        tryset(t, "projection", "BOX")
        tryset(t, "projection_blend", 0.25)
        mp = N.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (1 / (size * k),) * 3
        mp.inputs["Rotation"].default_value = (0, 0, turn)
        L.new(tc.outputs["Object"], mp.inputs["Vector"])
        L.new(mp.outputs["Vector"], t.inputs["Vector"])
        return t

    big = N.new("ShaderNodeTexNoise")
    big.inputs["Scale"].default_value = 0.35 / size
    L.new(tc.outputs["Object"], big.inputs["Vector"])
    mixk = N.new("ShaderNodeMapRange")
    mixk.inputs["From Min"].default_value, mixk.inputs["From Max"].default_value = 0.4, 0.6
    L.new(big.outputs["Fac"], mixk.inputs["Value"])

    def two(fname, non_color):
        a, c = sample(fname, non_color), sample(fname, non_color, 0.37, 1.1)
        mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"
        L.new(mixk.outputs[0], mx.inputs["Factor"]); L.new(a.outputs["Color"], mx.inputs["A"]); L.new(c.outputs["Color"], mx.inputs["B"])
        return mx.outputs["Result"]

    # colour = our hex x luminance remapped round the photo's middle
    bw = N.new("ShaderNodeRGBToBW")
    L.new(two("Diffuse.jpg", False), bw.inputs[0])
    mr = N.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value, mr.inputs["From Max"].default_value = 0.0, 0.5
    mr.inputs["To Min"].default_value, mr.inputs["To Max"].default_value = 1 - contrast, 1 + contrast
    mr.clamp = False
    L.new(bw.outputs[0], mr.inputs["Value"])
    tint = N.new("ShaderNodeMix"); tint.data_type = "RGBA"; tint.blend_type = "MULTIPLY"
    tint.inputs["Factor"].default_value = 1.0
    tint.inputs["A"].default_value = hexc(color)
    L.new(mr.outputs["Result"], tint.inputs["B"])
    out = tint.outputs["Result"]
    if grime > 0:  # darker toward the ground (z = 0)
        sep = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], sep.inputs[0])
        g = N.new("ShaderNodeMapRange")
        g.inputs["From Min"].default_value, g.inputs["From Max"].default_value = 0.0, 0.8
        g.inputs["To Min"].default_value, g.inputs["To Max"].default_value = 1 - grime, 1.0
        L.new(sep.outputs["Z"], g.inputs["Value"])
        gm = N.new("ShaderNodeMix"); gm.data_type = "RGBA"; gm.blend_type = "MULTIPLY"; gm.inputs["Factor"].default_value = 1
        L.new(out, gm.inputs["A"]); L.new(g.outputs["Result"], gm.inputs["B"])
        out = gm.outputs["Result"]
    L.new(out, b.inputs["Base Color"])
    rr = N.new("ShaderNodeMapRange")
    rr.inputs["To Min"].default_value, rr.inputs["To Max"].default_value = max(0, rough - 0.2), min(1, rough + 0.2)
    rbw = N.new("ShaderNodeRGBToBW")
    L.new(two("Rough.jpg", True), rbw.inputs[0]); L.new(rbw.outputs[0], rr.inputs["Value"]); L.new(rr.outputs["Result"], b.inputs["Roughness"])
    nm = N.new("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = nmap
    L.new(two("nor_gl.jpg", True), nm.inputs["Color"])
    L.new(nm.outputs["Normal"], b.inputs["Normal"])
    if coat:
        b.inputs["Coat Weight"].default_value = coat
    _M[key] = m
    return m


def hdri_sky(hdri_id, cam_k=1.0, light_k=0.9, sat=1.3, tint="#FFFFFF", sun_dir=None, drift=1.4, path=None):
    """A Poly Haven pure sky, split in two (the kit's world rule): the CAMERA sees it saturated, tinted and drifting
    about `drift` degrees a second; the LIGHTING sees it still and clamped so its own sun never casts a second shadow.
    With sun_dir the HDRI is turned so its brightest spot sits where our sun lamp is. Only with `--ph`."""
    if path is None:  # (path: a file already on the owner's disk, given in full)
        path = os.path.join(PH, "dl_hdri", f"{hdri_id}_2k.hdr") if S.get("ph") else ""
    if not os.path.exists(path):
        return False
    img = bpy.data.images.load(path, check_existing=True)
    rot = 0.0
    if sun_dir is not None:
        w, h = img.size
        px = np.empty(w * h * 4, np.float32)
        img.pixels.foreach_get(px)
        lum = px.reshape(h, w, 4)[h // 2:, :, :3].sum(2)  # upper half (rows go bottom-up)
        y, x = np.unravel_index(np.argmax(lum), lum.shape)
        phi = (x / w - 0.5) * 2 * math.pi  # Blender equirect: u = atan2(dy, -dx) / 2pi + 0.5
        az_h = math.atan2(math.sin(phi), -math.cos(phi))
        t = B(sun_dir)
        rot = az_h - math.atan2(t.y, t.x)
    wd = bpy.data.worlds.new("sky")
    S["sc"].world = wd
    wd.use_nodes = True
    N, L = wd.node_tree.nodes, wd.node_tree.links
    N.remove(N["Background"])
    tc = N.new("ShaderNodeTexCoord")

    def env(keyed):
        mp = N.new("ShaderNodeMapping")
        L.new(tc.outputs["Generated"], mp.inputs["Vector"])
        e = N.new("ShaderNodeTexEnvironment")
        e.image = img
        L.new(mp.outputs["Vector"], e.inputs["Vector"])
        mp.inputs["Rotation"].default_value = (0, 0, rot)
        if keyed:
            sc = S["sc"]
            for F in (sc.frame_start, sc.frame_end):
                mp.inputs["Rotation"].default_value = (0, 0, rot + math.radians(drift * F / 30))
                mp.inputs["Rotation"].keyframe_insert("default_value", frame=F)
        return e

    lit = N.new("ShaderNodeVectorMath"); lit.operation = "MINIMUM"; lit.inputs[1].default_value = (3, 3, 3)
    L.new(env(False).outputs["Color"], lit.inputs[0])
    bl = N.new("ShaderNodeBackground"); bl.inputs["Strength"].default_value = light_k
    L.new(lit.outputs["Vector"], bl.inputs["Color"])
    hs = N.new("ShaderNodeHueSaturation"); hs.inputs["Saturation"].default_value = sat
    L.new(env(True).outputs["Color"], hs.inputs["Color"])
    tm = N.new("ShaderNodeMix"); tm.data_type = "RGBA"; tm.blend_type = "MULTIPLY"; tm.inputs["Factor"].default_value = 1
    L.new(hs.outputs["Color"], tm.inputs["A"]); tm.inputs["B"].default_value = hexc(tint)
    bc = N.new("ShaderNodeBackground"); bc.inputs["Strength"].default_value = cam_k
    L.new(tm.outputs["Result"], bc.inputs["Color"])
    lp = N.new("ShaderNodeLightPath")
    ms = N.new("ShaderNodeMixShader")
    L.new(lp.outputs["Is Camera Ray"], ms.inputs[0]); L.new(bl.outputs[0], ms.inputs[1]); L.new(bc.outputs[0], ms.inputs[2])
    L.new(ms.outputs[0], N["World Output"].inputs["Surface"])
    return True


# ------------------------------------------------------------------ ink on the world (optional, --ink)
INK_SKIP = ("ground", "floor", "wall", "ceiling", "sea", "shore", "dune", "grass", "haze", "air", "glass", "pane", "curtain",
            "sky", "moon", "bulb", "lantern", "glow", "window", "liquid", "formula", "sample", "lamp", "heat", "mist", "path",
            "rug", "quilt", "poster", "photo", "shadow", "card", "notes", "chalk", "moonpath", "surf", "facade", "deck", "tile")


def ink_all(color="#141018"):
    """An inverted hull on every closed code-built mesh: a solidify shell pushed outward, normals flipped, back faces
    culled, so only its far side shows as an ink line round the silhouette (thickness grows with the object's size)."""
    ink = bpy.data.materials.get("ink-hull")
    if ink is None:
        ink = bpy.data.materials.new("ink-hull")
        ink.use_nodes = True
        N = ink.node_tree.nodes
        N.remove(N["Principled BSDF"])
        e = N.new("ShaderNodeEmission"); e.inputs["Color"].default_value = hexc(color)
        ink.node_tree.links.new(e.outputs[0], N["Material Output"].inputs["Surface"])
        ink.use_backface_culling = True
    n = 0
    for o in list(S["sc"].objects):
        if o.type != "MESH" or not o.visible_camera or o.modifiers.get("ink") or any(k in o.name.lower() for k in INK_SKIP):
            continue
        me = o.data
        if len(me.polygons) < 4 or len(me.polygons) > 60000:
            continue
        cnt = {}
        for poly in me.polygons:
            for ek in poly.edge_keys:
                cnt[ek] = cnt.get(ek, 0) + 1
        if any(c != 2 for c in cnt.values()):  # open meshes would show their whole back as ink
            continue
        dims = o.dimensions
        thick = max(0.006, min(0.035, 0.004 + 0.008 * max(dims)))
        if min(dims) < 3 * thick:  # thin slats and boards: a hull thicker than the piece itself breaks up into grain
            continue
        sc = max(1e-6, sum(o.matrix_world.to_scale()) / 3)
        if ink.name not in [m.name for m in me.materials if m]:
            me.materials.append(ink)
        idx = [m.name if m else "" for m in me.materials].index(ink.name)
        md = o.modifiers.new("ink", "SOLIDIFY")
        md.thickness = thick / sc
        md.offset = 1.0
        md.use_flip_normals = True
        md.use_rim = False
        md.material_offset = idx
        md.material_offset_rim = idx
        n += 1
    print("INK hulls", n)
