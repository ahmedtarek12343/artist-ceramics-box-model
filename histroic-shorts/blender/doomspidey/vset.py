# The places of "Which Spider-Man Could Beat Doctor Doom?" (dshots' film stood in the same street: dset.py), and what is new in it: Doom's force field.
import math

import bmesh
import bpy
from mathutils import Vector

import dset
import dress
import kit
import sets as S
import world as W
from dset import DOOM, spark_ball
from film import keys

S.SETS.update(snow=lambda: dset.street("snow", man_=False), day=lambda: dset.street("day", man_=False))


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


def field(name, at, hits, a, z, col=DOOM, level=1.0):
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


def fx(s):
    mine = [e for e in s.get("fx", ()) if e["kind"] == "field"]
    halos = [e for e in s.get("fx", ()) if e["kind"] == "back"]
    for e in mine:
        field(e["name"], e["at"], e["hits"], e["a"], e["z"], **{k: e[k] for k in ("col", "level") if k in e})
    for e in halos:
        behind(s, e)
    dset.fx(dict(s, fx=[e for e in s.get("fx", ()) if e not in mine + halos]))
