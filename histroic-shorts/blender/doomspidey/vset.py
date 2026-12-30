# The places of "Which Spider-Man Could Beat Doctor Doom?" (dshots' film stood in the same street: dset.py), and what is new in it: Doom's force field.
import math
import random
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

import dset
import dress
import kit
import mats
import sets as S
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
    return dset.lair()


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


S.SETS.update(snow=lambda: dset.street("snow", man_=False), day=lambda: dset.street("day", man_=False), lair=lair, space=space)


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
            q = node("ShaderNodeAttribute")
            q.attribute_name = f"a{i}"
            ang = q.outputs["Fac"]
            far, amp, glow = (node("ShaderNodeValue") for _ in range(3))
            keys(far.outputs[0], "default_value", [(f, 0.10 + 0.085 * max(0, f - f0)) for f in range(a - 1, z + 2)])
            keys(amp.outputs[0], "default_value", [(f, 0.0 if f < f0 else math.exp(-(f - f0) / 11)) for f in range(a - 1, z + 2)])
            keys(glow.outputs[0], "default_value", [(f, 0.0 if f < f0 else 0.85 + 0.15 * math.sin(f * 2.3)) for f in range(a - 1, z + 2)])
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
    away = lambda p, q: p + (p - q).normalized() * e["back"]
    pos, col = lambda f: away(Vector(at_(f)), Vector(cam(s, f)[0])), e.get("col", DOOM)
    if e.get("hot", True):
        return spark_ball(e["name"], pos, e["a"], e["z"], e["r"], col, e["watts"])
    o = dset._unit(f"b-{e['name']}-w", dset.aura("b-w-" + e["name"], col[1], 0.42, 5.0)[0], seg=48, kind="ball")  # (one shell that fades all the way out: with a second one inside it, its edge shows)
    size = e["r"] if callable(e["r"]) else lambda f: e["r"]
    for f in range(e["a"] - 1, e["z"] + 2):
        o.location, o.scale = pos(f), (2.6 * size(f) * (1 + 0.03 * math.sin(f * 1.7)) if e["a"] <= f <= e["z"] else 0.0,) * 3
        o.keyframe_insert("location", frame=f)
        o.keyframe_insert("scale", frame=f)


MORE = dict(  # (cut.py's bursts: how many, how fast, how much up, size, weight, life, [materials])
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


def fx(s):
    M = sys.modules["__main__"]
    mine = [e for e in s.get("fx", ()) if e["kind"] in ("field", "back", "alarm", "lamp", "bits", "ring")]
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
            l.data.specular_factor = 0.3
            for f, v in e["keys"]:
                l.data.energy = v
                l.data.keyframe_insert("energy", frame=f)
        elif k == "bits":
            M.BURST.update(MORE)
            f0, at, kind, *r = e["burst"]
            M.burst(f0, at, kind, s, [], *r)
        elif k == "ring":
            rings(e["name"], e["at"], e["a"], e["z"], e.get("n", 4), up=e.get("up", False), reach=e.get("reach", 7.5))
    dset.fx(dict(s, fx=[e for e in s.get("fx", ()) if e not in mine]))
