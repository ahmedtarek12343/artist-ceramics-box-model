# The places of "Which Spider-Man Could Beat Doctor Doom?" (dshots' film stood in the same street: dset.py), and what is new in it: Doom's force field.
import math
import random
import sys

import bmesh
import bpy
from mathutils import Matrix, Quaternion, Vector, noise

import dset
import dress
import kit
import mats
import sets as S
import vdress
import world as W
from dset import DOOM, spark_ball
from film import keys

def lair():
    """The hideout of the film before this one, on this film's timing: its lever goes down when ours is pulled, and its floor, its doors and its skylight stay shut."""
    import dbeats
    from vbeats import b as vb
    never = 3000
    dset.b = type("B", (), dict(dbeats.B, lever=vb.pull, plates=never, go=never, door=never))
    dset.C = dict(dbeats.C, get=never, laser=never + 50, howout=never, how=never, santa=0)  # (get, laser: the tube never fogs up and its lamp stays on, so whoever is in it is seen)
    dset.N = never + 100
    return vdress.lair(dset.lair())


EARTH, RE = (5.2, 19.0, -9.5), 11.0


def space():
    """Over the Earth: stars, the planet below with its air, one sun."""
    dset.begin()
    rng = random.Random(4)
    kit.sky("#1C1648", "#0E0C2C", "#04040C", strength=0.6, clouds=0.5, cloud_lit="#4A3A9C", cloud_dark="#0A0820")
    bm = bmesh.new()
    for _ in range(260):
        d = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1))).normalized() * rng.uniform(170, 300)
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=rng.uniform(0.5, 1.1), matrix=Matrix.Translation(d + Vector((0, 10, 0))))
    W.obj("stars", bm, mats.glow("star", "#DCE4FF", 4.0), smooth=True).visible_shadow = False
    m = bpy.data.materials.new("earth")
    m.use_nodes = True
    Nn, L = m.node_tree.nodes, m.node_tree.links
    p = next(n for n in Nn if n.type == "BSDF_PRINCIPLED")
    tc, n1, n2, r1, r2, mx = (Nn.new(k) for k in ("ShaderNodeTexCoord", "ShaderNodeTexNoise", "ShaderNodeTexNoise", "ShaderNodeValToRGB", "ShaderNodeValToRGB", "ShaderNodeMix"))
    n1.inputs["Scale"].default_value, n1.inputs["Detail"].default_value = 0.22, 6.0
    n2.inputs["Scale"].default_value, n2.inputs["Detail"].default_value = 0.42, 5.0
    for n in (n1, n2):
        L.new(tc.outputs["Object"], n.inputs["Vector"])
    e = r1.color_ramp.elements
    e[0].position, e[0].color = 0.0, kit.hexc("#143C8C")
    e[1].position, e[1].color = 1.0, kit.hexc("#C8B078")
    for pos, col in ((0.47, "#2A70C0"), (0.50, "#3C8A48"), (0.62, "#5A9A4A"), (0.72, "#B89A5A")):
        r1.color_ramp.elements.new(pos).color = kit.hexc(col)
    e = r2.color_ramp.elements
    e[0].position, e[0].color = 0.52, (0, 0, 0, 1)
    e[1].position, e[1].color = 0.70, (1, 1, 1, 1)
    mx.data_type = "RGBA"
    mx.inputs["B"].default_value = kit.hexc("#E8EEF8")
    L.new(n1.outputs["Fac"], r1.inputs["Fac"])
    L.new(n2.outputs["Fac"], r2.inputs["Fac"])
    L.new(r2.outputs["Color"], mx.inputs["Factor"])
    L.new(r1.outputs["Color"], mx.inputs["A"])
    L.new(mx.outputs["Result"], p.inputs["Base Color"])
    L.new(mx.outputs["Result"], p.inputs["Emission Color"])
    p.inputs["Emission Strength"].default_value, p.inputs["Roughness"].default_value = 0.10, 0.6
    for name, r, mat in (("earth", RE, m), ("air", RE * 1.035, dset.aura("air", "#5AA8FF", 1.3, 3.2)[0])):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=96, v_segments=48, radius=r)
        o = W.obj(name, bm, mat, smooth=True)
        o.location, o.visible_shadow = EARTH, False
    W.light("SUN", (-8, -6, 9), (0, 6, 0), "#FFF2DC", 4.2, math.radians(2.0), "sun")
    W.light("SUN", (9, 16, 5), (0, 0, 2), "#8FB0FF", 2.4, math.radians(3.0), "back", False)
    W.light("AREA", (4.0, -4.5, 3.0), (0, 0, 2.0), "#5F7BFF", 160, 4.0, "fill", False).data.specular_factor = 0.2
    return dict(cam=((0.0, -6.0, 2.2), (0.0, 0.0, 2.0), 22), stand=(0, 0, 0), focus=(0, 0, 2.0), rim=dict(light="back", k=0.8, width=0.006), own="#2C3A8C", fstop=8.0,
                keys=(("#FFF0DC", 20, -1), ("#6E8CFF", 14, 1.3, 0.4)), mote="#FFFFFF", flakes=0.0)


# ------------------------------------------------------------------ the same street with a floor (the owner, December 31, 2026, with @OvercoatPictures: "make the 3d like it make it so much better")
SX, SY = 0.185, 0.118   # one stone, with its joint (25 by 17.5 cm looked like loaves of bread)
LOOK = dict(
    snow=dict(sun_k=2.3, sun_c="#8EA8FF", light=0.40, win=2.1),
    day=dict(sky=("#FFD09A", "#86B4EC", "#2A62C8", "#FFE4C0", "#9C8CC4"), sky_k=0.85, sky_top=2.3, sky_lit=2.0, light=0.13, sun=(-0.53, 0.68, 0.47), sun_c="#FFB45E", sun_k=42.0, glow="#FFD08A", glow_k=0.45, air="#B4BADC", key="#FFC890", fill="#7C9CFF", haze="#FFD0A4", win=1.6))


def paving(x, y):
    """The road at a place: (height, how much snow, which stone 0..1, how deep in a joint 0..1). Setts in rows, each a little higher, lower or tilted; old snow in patches and along the kerb."""
    P3 = lambda k, z: noise.noise(Vector((x * k, y * k, z)))
    wx, wy = x + 0.012 * P3(6, 1.0), y + 0.012 * P3(6, 5.0)
    j = math.floor(wy / SY)
    i = math.floor(wx / SX + 0.5 * (j % 2))
    u, v = 2 * (wx / SX + 0.5 * (j % 2) - i) - 1, 2 * (wy / SY - j) - 1
    r = random.Random(i * 7919 + j * 104729)
    a, b_, c = r.random(), r.random() - 0.5, r.random() - 0.5
    q = (abs(u) ** 5 + (abs(v) * 0.97) ** 5) ** 0.2
    t = min(1.0, max(0.0, (q - 0.70) / 0.28))
    joint = t * t * (3 - 2 * t)
    h = -0.008 + 0.009 * (a - 0.5) + 0.005 * (b_ * u + c * v) + 0.005 * (1 - min(1, q) ** 2) - 0.022 * joint
    ax = abs(x)
    k = (P3(0.55, 3.1) + 0.45 * P3(1.7, 9.0) + 0.16 * P3(6.0, 2.0)) * 1.5 - 0.62 + 1.9 * max(0.0, (ax - 1.55) / 1.0) + 0.35 * joint
    sn = min(1.0, max(0.0, k / 0.22))
    return h * (1 - sn) + max(h + 0.004, dset.ground_z(x, y) if ax > 2.3 else 0.016 + 0.02 * P3(2.3, 9.0)) * sn, sn, a, joint


def paved(t):
    """What the paving is made of: wet dark stone, no two alike, that gleams where it is wettest; black joints; and the snow of the rest of the street where there is any."""
    m, p, (Nn, L, node, F, ramp, mix) = dress.new("b-paved")
    at_ = lambda k: node("ShaderNodeAttribute", (), attribute_name=k).outputs["Fac"]
    pos = node("ShaderNodeTexCoord").outputs["Object"]
    n1 = node("ShaderNodeTexNoise", (("Vector", pos), ("Scale", 0.8), ("Detail", 3.0))).outputs["Fac"]
    n2 = node("ShaderNodeTexNoise", (("Vector", pos), ("Scale", 16.0), ("Detail", 4.0))).outputs["Fac"]
    night = t["lamps"]
    a, b_, c = ("#3E4266", "#7A6E84", "#1A1C34") if night else ("#6E6474", "#A8958C", "#3A3040")
    stone = mix(F("ADD", F("MULTIPLY", at_("st"), 0.75), F("MULTIPLY", ramp(n2, 0.35, 0.65), 0.25)), kit.hexc(a), kit.hexc(b_))
    stone = mix(at_("jt"), stone, kit.hexc(c))
    sn = ramp(at_("sn"), 0.25, 0.75)
    L.new(mix(sn, stone, mix(ramp(n2, 0.3, 0.7, 0.0, 0.5), kit.hexc(dset.SNOW), kit.hexc(dset.SHADE))), p.inputs["Base Color"])
    wet = ramp(n1, 0.40, 0.62)
    dry = F("SUBTRACT", 0.62, F("MULTIPLY", wet, 0.36))
    L.new(F("ADD", F("MULTIPLY", dry, F("SUBTRACT", 1.0, sn)), F("MULTIPLY", sn, 0.68)), p.inputs["Roughness"])
    L.new(node("ShaderNodeBump", (("Strength", 0.35), ("Distance", 0.012), ("Height", n2))).outputs[0], p.inputs["Normal"])
    return m


def street(time):
    """dset's street with its white sheet taken up: setts, old snow, a lower and warmer light. (dset.py itself is as it was: the parked story film stands in it.)"""
    keep = dset.TIMES[time]
    dset.TIMES[time] = t = dict(keep, **LOOK[time])
    try:
        T = dset.street(time, man_=False)
    finally:
        dset.TIMES[time] = keep
    for n in ("snow-near", "snow-mid"):
        bpy.data.objects.remove(bpy.data.objects[n], do_unlink=True)
    m = paved(t)
    ar = lambda a, z, d: [a + d * i for i in range(int(round((z - a) / d)) + 1)]
    for name, ys, d in (("b-road-near", ar(-5.5, 5.5, 0.0145), 0.0145), ("b-road-mid", ar(5.5, 46.0, 0.036), 0.036)):
        xs = ar(-9, -2.8, 0.2)[:-1] + ar(-2.8, 2.8, d) + ar(2.8, 9, 0.2)[1:]
        V = [(x, y) + paving(x, y) for y in ys for x in xs]
        w = len(xs)
        me = bpy.data.meshes.new(name)
        me.from_pydata([(v[0], v[1], v[2]) for v in V], [], [(q, q + 1, q + w + 1, q + w) for r in range(len(ys) - 1) for q in range(r * w, r * w + w - 1)])
        for i, k in ((3, "sn"), (4, "st"), (5, "jt")):
            me.attributes.new(k, "FLOAT", "POINT").data.foreach_set("value", [v[i] for v in V])
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        me.materials.append(m)
        bpy.context.scene.collection.objects.link(bpy.data.objects.new(name, me))
    if not t["lamps"]:  # (the evening sun comes up the street: the far towers do not stand in it)
        for o in bpy.data.objects:
            if o.name.startswith("far"):
                o.visible_shadow = False  # (they are 100 m high)
    return vdress.street(T, t, bool(t["lamps"]))


S.SETS.update(snow=lambda: street("snow"), day=lambda: street("day"), lair=lair, space=space, roofs=lambda: vdress.roofs(dset.roofs()))


def _plates(R, gap):
    """A ball of six-sided plates (the dual of an icosphere), and the seams between them. Two bmeshes, and the middle of every plate."""
    src, plate, seam, mid = bmesh.new(), bmesh.new(), bmesh.new(), []
    bmesh.ops.create_icosphere(src, subdivisions=4, radius=1)
    c = {f: f.calc_center_median().normalized() for f in src.faces}
    for v in src.verts:
        n = v.co.normalized()
        u = n.orthogonal().normalized()
        w = n.cross(u)
        ring = sorted((c[f] for f in v.link_faces), key=lambda q: math.atan2(q.dot(w), q.dot(u)))
        plate.faces.new([plate.verts.new((n + (q - n) * (1 - gap)).normalized() * R) for q in ring])
        mid.append(n)
    for e in src.edges:
        p, q = (c[f] for f in e.link_faces)
        s = (q - p).cross((p + q) / 2).normalized() * 0.0034
        seam.faces.new([seam.verts.new(k) for k in (p * R - s, q * R - s, q * R + s, p * R + s)])
    src.free()
    return plate, seam, mid


def field(name, at, hits, a, z, col=DOOM, level=1.0, gone=None):
    """Doom's force field: a dome of plates of light round `at`, hardly there until something lands on it ([(frame, place)]). There it is white hot, the plates round it are lit one by one, and a ring
    of light runs out over the dome from it. Its edge always shows a little. What is behind it stays seen: light is only ever added."""
    at = Vector(at)
    R = (Vector(hits[0][1]) - at).length
    plate, seam, mid = _plates(R, 0.10)
    import random
    rnd = random.Random(7)
    for bm, kind in ((plate, "p"), (seam, "s")):
        m = bpy.data.materials.new(f"b-field-{kind}-{name}")
        m.use_nodes = True
        kit.tryset(m, "surface_render_method", "BLENDED")
        Nn, L, node, F, ramp, mix = dress._n(m)
        Nn.clear()
        edge = F("POWER", node("ShaderNodeLayerWeight", (("Blend", 0.5),)).outputs["Facing"], 2.6)
        total = F("MULTIPLY", edge, 0.55 if kind == "s" else 0.16)
        for i, (f0, _) in enumerate(hits):
            later = hits[i + 1][0] if i + 1 < len(hits) else 10 ** 6
            q = node("ShaderNodeAttribute")
            q.attribute_name = f"a{i}"
            ang = q.outputs["Fac"]
            far, amp, glow = (node("ShaderNodeValue") for _ in range(3))
            keys(far.outputs[0], "default_value", [(f, 0.10 + 0.085 * max(0, f - f0)) for f in range(a - 1, z + 2)])
            keys(amp.outputs[0], "default_value", [(f, 0.0 if f < f0 else math.exp(-(f - f0) / 11)) for f in range(a - 1, z + 2)])
            keys(glow.outputs[0], "default_value", [(f, 0.0 if f < f0 else (0.85 + 0.15 * math.sin(f * 2.3)) * math.exp(-max(0, f - later) / 3)) for f in range(a - 1, z + 2)])  # (only the last hit goes on glowing: five of them on top of each other were one white wall, and nobody behind it)
            bell = lambda x, w: F("EXPONENT", F("MULTIPLY", F("POWER", F("DIVIDE", x, w), 2.0), -1.0))
            ring = F("MULTIPLY", bell(F("SUBTRACT", ang, far.outputs[0]), 0.11), F("MULTIPLY", amp.outputs[0], 0.55))
            core = F("MULTIPLY", F("ADD", F("MULTIPLY", bell(ang, 0.50), 0.26), F("MULTIPLY", bell(ang, 0.20), 1.25)), glow.outputs[0])
            total = F("ADD", total, F("ADD", ring, core))
        r = node("ShaderNodeAttribute")
        r.attribute_name = "rnd"
        total = F("MULTIPLY", total, F("MULTIPLY", F("ADD", 0.25, r.outputs["Fac"]), level * (1.15 if kind == "p" else 2.6)))
        e = node("ShaderNodeEmission", (("Color", mix(F("MINIMUM", F("MULTIPLY", total, 0.40 if kind == "p" else 0.20), 1.0), kit.hexc(col[2]), kit.hexc(col[0]))), ("Strength", total)))
        L.new(node("ShaderNodeAddShader", ((0, e.outputs[0]), (1, node("ShaderNodeBsdfTransparent").outputs[0]))).outputs[0], node("ShaderNodeOutputMaterial").inputs[0])
        o = W.obj(f"b-field-{kind}-{name}", bm, m, smooth=False)
        o.location, o.visible_shadow = at, False
        me = o.data
        C_ = [p.center.normalized() for p in me.polygons]
        for i, (_, h) in enumerate(hits):
            d = (Vector(h) - at).normalized()
            me.attributes.new(f"a{i}", "FLOAT", "FACE").data.foreach_set("value", [math.acos(max(-1, min(1, n.dot(d)))) for n in C_])
        me.attributes.new("rnd", "FLOAT", "FACE").data.foreach_set("value", [rnd.uniform(0.45, 1.05) for _ in C_])
        if gone is not None:  # (broken: its pieces are the burst)
            dset.step_(o, "hide_render", [(a - 3, False), (gone, True)])


def behind(s, e):
    """A light that stands `back` metres behind a place as the camera sees it: a fist or a face stands dark in front of it, and none of its glow is laid over them. (hot=False: only the glow a man is full of.)"""
    at_, cam = dset.aim_(s, e["at"]), dset.shots().cam_at
    size = e["r"] if callable(e["r"]) else lambda f: e["r"]
    far = lambda f: e["back"] if e.get("hot", True) else max(e["back"], 2.6 * 1.03 * size(f) + 0.05)  # (the whole shell stays behind him: where its front came through his chest it lay over him on every other frame, a flicker)
    away = lambda p, q, d: p + (p - q).normalized() * d
    pos, col = lambda f: away(Vector(at_(f)), Vector(cam(s, f)[0]), far(f)), e.get("col", DOOM)
    if e.get("hot", True):
        return spark_ball(e["name"], pos, e["a"], e["z"], e["r"], col, e["watts"])
    o = dset._unit(f"b-{e['name']}-w", dset.aura("b-w-" + e["name"], col[1], 0.42, 5.0)[0], seg=48, kind="ball")  # (one shell that fades all the way out: with a second one inside it, its edge shows)
    for f in range(e["a"] - 1, e["z"] + 2):
        o.location, o.scale = pos(f), (2.6 * size(f) * (1 + 0.03 * math.sin(f * 1.7)) if e["a"] <= f <= e["z"] else 0.0,) * 3
        o.keyframe_insert("location", frame=f)
        o.keyframe_insert("scale", frame=f)


MORE = dict(  # (cut.py's bursts: how many, how fast, how much up, size, weight, life, [materials])
    powder=(230, 0.075, 1.15, 0.013, 0.0058, 30, [("b-n1", "#FFFFFF", 1.0), ("b-n2", "#DCE8FA", 0.95)]),  # (snow that a beam or a body throws up: fine and a lot of it; as big lumps it was marshmallows)
    shard=(110, 0.075, 0.7, 0.036, 0.0060, 26, [("b-sh1", "#8CFF5A", 1.6), ("b-sh2", "#2BE04A", 1.1), ("b-sh3", "#E8FFDC", 3.0)]),  # (his field, broken)
    star=(64, 0.05, 1.1, 0.011, 0.0016, 26, [("b-x1", "#FFFFFF", 12.0), ("b-x2", "#9FC4FF", 9.0), ("b-x3", "#5A7CFF", 8.0)]),
    black=(46, 0.10, 0.5, 0.06, 0.0035, 30, [("b-k1b", "#22233F", 0.25), ("b-k2b", "#3A3870", 0.4), ("b-k3b", "#8E86E0", 0.8)]))
LAMPS = ((1.54, 3.60, 0.54), (2.66, 3.60, 0.54))


def alarm(a, z, on0):
    """The car that was hit: both its lamps go on and off, and throw their light on whoever is near."""
    lit = lambda f: f >= on0 and ((f - on0) // 5) % 2 == 0
    m = bpy.data.materials.new("b-alarm")
    m.use_nodes = True
    Nn, L, node, F, ramp, mix = dress._n(m)
    Nn.clear()
    e = node("ShaderNodeEmission", (("Color", kit.hexc("#FFE2A8")),))
    L.new(e.outputs[0], node("ShaderNodeOutputMaterial").inputs[0])
    for f in range(a - 2, z + 3):  # (a socket has no action of its own to make stepped: a key on every frame does it)
        e.inputs["Strength"].default_value = 16.0 if lit(f) else 0.4
        e.inputs["Strength"].keyframe_insert("default_value", frame=f)
    for i, p in enumerate(LAMPS):
        bm = bmesh.new()
        bmesh.ops.create_circle(bm, cap_ends=True, segments=24, radius=0.10, matrix=Matrix.Rotation(math.pi / 2, 4, "X"))
        o = W.obj(f"b-alarm{i}", bm, m)
        o.location, o.visible_shadow = (p[0], p[1] - 0.01, p[2]), False
        l = W.light("POINT", (p[0], p[1] - 0.35, p[2] + 0.1), (0, 0, 0), "#FFD08A", 0.0, 0.12, f"b-alarm-L{i}", i == 0)
        dset.step_(l.data, "energy", [(f, 260.0 if lit(f) else 0.0) for f in range(a - 2, z + 3)])


def rings(name, at, a, z, n=4, col="#CFE0FF", up=False, reach=7.5):
    """What a shout does: rings that run out from him, each wider and fainter than the one before. Flat on the ground, or (up) standing behind him and
    facing the camera: pale rings on white snow cannot be seen, against a night sky they can."""
    for i in range(n):
        m, k = dset.aura(f"b-ring-{name}{i}", col, 1.0, 1.2)
        bpy.ops.mesh.primitive_torus_add(major_radius=1.0, minor_radius=0.022 if up else 0.045, major_segments=72, minor_segments=10, location=at, rotation=(math.pi / 2 if up else 0.0, 0.0, 0.0))
        o = bpy.context.object
        o.name, o.visible_shadow = f"b-ring-{name}{i}", False
        o.data.materials.append(m)
        f0 = a + (6 if up else 3) * i  # (up, three frames apart and shot out: each stood where the last one had been, and it blinked)
        for f in range(a - 2, z + 3):
            t = max(0.0, (f - f0) / (22 if up else 13))
            r = (0.30 + reach * min(t, 1.0) if up else 0.3 + reach * (1 - (1 - min(t, 1.0)) ** 2)) if f >= f0 else 0.0
            o.scale = (r, r, 1.0 + 2.0 * min(t, 1.0))
            o.keyframe_insert("scale", frame=f)
            k.default_value = 0.0 if f < f0 else (1.5 if up else 3.2) * max(0.0, 1 - t) ** 1.5
            k.keyframe_insert("default_value", frame=f)


def _tubes(paths, squash=1.0):
    """Threads: [(points, thickness)] as thin four-sided tubes. squash: how much thinner along Z (the mesh is pulled that much longer later)."""
    bm = bmesh.new()
    for pts, r in paths:
        P = [Vector(p) for p in pts]
        rings_ = []
        for i, p in enumerate(P):
            t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
            u = t.cross(Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))).normalized()
            v = t.cross(u)
            q = []
            for k in range(4):
                o = u * (r * math.cos(k * math.pi / 2)) + v * (r * math.sin(k * math.pi / 2))
                o.z *= squash
                q.append(bm.verts.new(p + o))
            rings_.append(q)
        for a, b_ in zip(rings_, rings_[1:]):
            for k in range(4):
                bm.faces.new((a[k], a[(k + 1) % 4], b_[(k + 1) % 4], b_[k]))
    return bm


def _light(name, col, soft=False):
    """Light of one colour whose strength can be keyed. soft: a flat disc that is brightest in its middle and nothing at its rim (its own x, y: -1 to 1). Returns (material, strength)."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    kit.tryset(m, "surface_render_method", "BLENDED")
    Nn, L, node, F, ramp, mix = dress._n(m)
    Nn.clear()
    v = node("ShaderNodeValue")
    k = v.outputs[0]
    if soft:
        ln = node("ShaderNodeVectorMath", ((0, node("ShaderNodeTexCoord").outputs["Object"]),))
        ln.operation = "LENGTH"
        k = F("MULTIPLY", k, F("POWER", F("MAXIMUM", F("SUBTRACT", 1.0, ln.outputs["Value"]), 0.0), 1.6))
    e = node("ShaderNodeEmission", (("Color", kit.hexc(col)), ("Strength", k)))
    L.new(node("ShaderNodeAddShader", ((0, e.outputs[0]), (1, node("ShaderNodeBsdfTransparent").outputs[0]))).outputs[0], node("ShaderNodeOutputMaterial").inputs[0])
    return m, v.outputs[0]


def _put(name, bm, m):
    o = W.obj(name, bm, m, smooth=True)
    o.visible_shadow, o.rotation_mode = False, "QUATERNION"
    return o


def _pose(o, f, at, rot, size):
    o.location, o.rotation_quaternion, o.scale = at, rot, size
    for pth in ("location", "rotation_quaternion", "scale"):
        o.keyframe_insert(pth, frame=f)


def thwip(name, frm, to, a, z, n=None, spread=0.15, splat=0.34, let=None, until=None, grow=3, r=0.0034):
    """A web out of a wrist, as the films shoot it: one thread at the wrist that opens into a fan of fine ones, there in `grow` frames; it bursts open flat on what it hits (n: which way that
    surface looks), and stays taut from hand to hit until `let`, when its tail runs after it. What stuck stays until `until`."""
    rnd = random.Random(name)
    k, seg = 7, 22
    A = [2 * math.pi * (i + rnd.uniform(-0.25, 0.25)) / k for i in range(k)]
    S_ = [rnd.uniform(0.7, 1.1) for _ in A]

    def at_(i, t):
        w = max(0.0, (t - 0.22) / 0.78)
        q = 0.0035 + spread * S_[i] * w * w * (3 - 2 * w)
        g = A[i] + 5.0 * (1 - t) ** 2
        return (q * math.cos(g), q * math.sin(g), t)
    paths = [([at_(i, j / seg) for j in range(seg + 1)], r) for i in range(k)] + [([(0, 0, 0), (0, 0, 0.5), (0, 0, 1)], r * 1.3)]
    for t in (0.50, 0.62, 0.73, 0.83, 0.92):
        for i in range(k):
            p, q = Vector(at_(i, t)), Vector(at_((i + 1) % k, t + rnd.uniform(-0.02, 0.02)))
            m_ = (p + q) / 2 * 0.80
            m_.z = t - 0.035
            paths.append(([p, m_, q], r * 0.75))
    white = mats.glow("b-web-" + name, "#F2F6FF", 1.7)
    o = _put("b-web-" + name, _tubes(paths, 0.4), white)
    rays, K = [], 11
    R_ = [(2 * math.pi * (i + rnd.uniform(-0.28, 0.28)) / K, rnd.uniform(0.72, 1.15)) for i in range(K)]
    dish = lambda x, y: (x, y, -0.32 * (x * x + y * y) * splat)
    for g, l in R_:
        rays.append(([dish(l * u * math.cos(g), l * u * math.sin(g)) for u in (0, 0.33, 0.66, 1.0)], 0.0055 / splat))
    for ring in (0.24, 0.46, 0.70, 0.92):
        for i in range(K):
            (g0, l0), (g1, l1) = R_[i], R_[(i + 1) % K]
            g1 += 2 * math.pi if g1 < g0 else 0
            c0, c1, gm = ring * l0, ring * l1, (g0 + g1) / 2
            cm = (c0 + c1) / 2 * 0.80
            rays.append(([dish(c0 * math.cos(g0), c0 * math.sin(g0)), dish(cm * math.cos(gm), cm * math.sin(gm)), dish(c1 * math.cos(g1), c1 * math.sin(g1))], 0.0040 / splat))
    sp = _put("b-splat-" + name, _tubes(rays), white)
    let, until = let if let is not None else z - 2, until if until is not None else z
    for f in range(a - 1, max(z, until) + 2):
        p, q = Vector(frm(f)), Vector(to(f))
        d = q - p
        t = min(1.0, max(0.0, (f - a + 1) / grow))
        s_ = min(1.0, max(0.0, (f - let) / 3))
        on = a <= f <= z and s_ < 1.0
        w = 1.0 + 0.25 * math.sin(f * 2.4) * (1 - min(1.0, (f - a) / 8))  # (it still trembles for a moment)
        _pose(o, f, p + d * s_ * t, d.to_track_quat("Z", "Y"), (w, w, max(1e-4, d.length * t * (1 - s_))) if on else (0, 0, 0))
        h = f - (a + grow - 1)
        g = 0.0 if h < 0 or f > until else (0.62, 1.16, 0.96)[h] if h < 3 else 1.0
        nn = Vector(n(f) if callable(n) else n).normalized() if n is not None else -d.normalized()
        _pose(sp, f, q + nn * 0.012, nn.to_track_quat("Z", "Y"), (g * splat,) * 3)


def rune(name, at, n, a, z, r=0.45, col=DOOM, fire=None, watts=45, turn=5.0, level=1.0):
    """Doom's magic: a circle of signs that writes itself in the air (or on the ground), its star turning one way and its signs the other; brighter on `fire`, and it goes out wider than it came."""
    rnd = random.Random("rune" + name)
    P = lambda g, q: (q * math.cos(g), q * math.sin(g), 0.0)
    circ = lambda q, m=72: [P(2 * math.pi * i / m, q) for i in range(m + 1)]
    outer = [(circ(1.0), 0.013), (circ(0.95), 0.006), (circ(0.75), 0.010)]
    for i in range(16):  # signs of our own: a stroke, and one or two off it
        g = 2 * math.pi * i / 16
        q = lambda u, v: P(g + u * 0.075, 0.85 + v * 0.055)
        sign = [[(0, -1), (0, 1)]] + rnd.sample([[(-1, 1), (1, 1)], [(-1, -1), (1, -1)], [(0, 0), (1, 1)], [(0, 0), (-1, 1)], [(0, 0), (1, -1)], [(-1, 0), (1, 0)]], 2)
        outer += [([q(*v) for v in st], 0.0095) for st in sign]
    pts = [P(math.pi / 2 + 2 * math.pi * i / 7, 0.74) for i in range(7)]
    star = [([pts[i], pts[(i + 3) % 7]], 0.0095) for i in range(7)] + [(circ(0.34, 48), 0.010), (circ(0.27, 48), 0.006)]
    lit, k1 = _light("b-rune-" + name, col[1])
    hot, k2 = _light("b-runeh-" + name, "#C8FFB0")
    fog, k3 = _light("b-runef-" + name, col[2], soft=True)
    disc = bmesh.new()
    bmesh.ops.create_circle(disc, cap_ends=True, segments=48, radius=1.0)
    O = [(_put(f"b-rune-{name}-o", _tubes(outer), lit), 1.0, 1), (_put(f"b-rune-{name}-s", _tubes(star), hot), 1.0, -1.4), (_put(f"b-rune-{name}-f", disc, fog), 1.35, 0)]
    l = W.light("POINT", (0, 0, 0), (0, 0, -1), col[1], 0.0, 0.25, f"b-rune-{name}-L", False)
    for f in range(a - 1, z + 5):
        p, d = Vector(at(f) if callable(at) else at), Vector(n(f) if callable(n) else n).normalized()
        u, v = (f - a + 1) / 5, max(0.0, (f - z) / 4)
        g = 0.0 if u <= 0 or v >= 1 else (1 - (1 - min(1.0, u)) ** 3) * (1 + 0.10 * math.sin(math.pi * min(1.0, u))) + 0.22 * v
        rs = r(f) if callable(r) else r
        flash = 2.2 * math.exp(-max(0, f - fire) / 4) if fire is not None and f >= fire else 0.0
        b_ = level * (1 - v) * min(1.0, max(0.0, u) * 1.4) * (1 + flash + 0.10 * math.sin(f * 1.9))
        for o, k, w in O:
            _pose(o, f, p, d.to_track_quat("Z", "Y") @ Quaternion((0, 0, 1), math.radians(turn * w * (f - a) + (90 * (1 - min(1.0, u)) ** 2) * (1 if w > 0 else -1))), (rs * g * k,) * 3)
        for sock, m_ in ((k1, 4.2), (k2, 6.0), (k3, 0.55)):
            sock.default_value = m_ * b_
            sock.keyframe_insert("default_value", frame=f)
        l.location, l.data.energy = p + d * 0.22, watts * b_
        l.keyframe_insert("location", frame=f)
        l.data.keyframe_insert("energy", frame=f)


def fx(s):
    M = sys.modules["__main__"]
    vdress.turn(s)
    mine = [e for e in s.get("fx", ()) if e["kind"] in ("field", "back", "alarm", "lamp", "bits", "ring", "thwip", "rune")]
    for e in mine:
        k = e["kind"]
        if k == "field":
            field(e["name"], e["at"], e["hits"], e["a"], e["z"], **{n: e[n] for n in ("col", "level", "gone") if n in e})
        elif k == "back":
            behind(s, e)
        elif k == "alarm":
            alarm(e["a"], e["z"], dset.shots().ON)
        elif k == "lamp":
            l = W.light("AREA", e["at"], s["look"], e["col"], 0.0, e["r"], f"b-{e['name']}", False)
            l.data.specular_factor = e.get("spec", 0.3)  # (0 where there is glass before somebody: it stood on his arms as two white cones)
            for f, v in e["keys"]:
                l.data.energy = v
                l.data.keyframe_insert("energy", frame=f)
        elif k == "bits":
            M.BURST.update(MORE)
            M.CLOD = tuple({*M.CLOD, "powder"})
            f0, at, kind, *r = e["burst"]
            M.burst(f0, at, kind, s, [], *r)
        elif k == "ring":
            rings(e["name"], e["at"], e["a"], e["z"], e.get("n", 4), up=e.get("up", False), reach=e.get("reach", 7.5))
        elif k == "thwip":
            thwip(e["name"], dset.aim_(s, e["frm"]), dset.aim_(s, e["to"]), e["a"], e["z"], **{n: e[n] for n in ("n", "spread", "splat", "let", "until", "grow", "r") if n in e})
        elif k == "rune":
            rune(e["name"], dset.aim_(s, e["at"]), e["n"], e["a"], e["z"], **{n: e[n] for n in ("r", "fire", "watts", "turn", "level", "col") if n in e})
    dset.fx(dict(s, fx=[e for e in s.get("fx", ()) if e not in mine]))
