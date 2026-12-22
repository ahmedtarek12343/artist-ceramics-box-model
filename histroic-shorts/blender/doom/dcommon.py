# What every take of the Doom Short after the hook shares (the hook itself is hook.py): the cues of the owner's recording, faces,
# cloth that swings, his power as a light, the sky that can turn from night to day, the camera, and the end of every take script
# (measure for bodies passing through each other, check stills, save). A take is run like the hook:
#   blender -b -P blender/doom/take_x.py -- <out folder> [scale % 50] [samples 16] [frames for check stills: 12,24,...] [check: a-b/step]
#   blender -b <out folder>/take.blend -o <out folder>/fr/#### -s <a> -e <b> -a
import json
import math
import os
import re
import sys
import time

import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "looktest"), os.path.join(HERE, "..", "lib"), os.path.join(HERE, "..", "arms", "shots")]
import kit
import mats
import world
from cast3d import clamp, ease, keyed
import marks

A = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ["out/doom/tmp"]
OUT, SCALE, SPP = os.path.abspath(A[0]), int(A[1]) if len(A) > 1 else 50, int(A[2]) if len(A) > 2 else 16
STILLS = [int(v) for v in A[3].split(",")] if len(A) > 3 and A[3] else []
C = json.load(open(os.path.join(HERE, "..", "..", "src", "data", "doomfeats.timeline.json")))["cues"]
K = lambda keys, f: keyed(keys, f, ease)
breath = lambda f, ph=0.0: math.sin(f / 30 * 2 * math.pi / 3.2 + ph)
T0 = time.time()
JOIN = marks.JOIN  # frames a take runs past each of its ends, for the mix into the next take
MK = marks.marks(C)  # where the takes hand over, and the fight's beats

# the terrace, where the hook left Doom: he is back on this mark, like this, on the last frame (the Short loops)
AX = Vector((-0.30, -0.954, 0)).normalized()
PD = Vector((0.15, -2.75, 0))
YD = math.degrees(math.atan2(AX.x, -AX.y))
# the close-up of his mask that two takes share when the place changes: the same man, the same size, the same pose; only the world changes
MASK = dict(off=Vector((-0.30, -1.15, 0.02)), lens=48, drop=0.07)  # (aimed under the mask: the mask sits high, the words fall on the cloth under his chin)


def start(a, b):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = kit.S["sc"] = bpy.context.scene
    sc.frame_start, sc.frame_end = a, b
    return sc


def key(idb, path, v, f):
    setattr(idb, path, v)
    idb.keyframe_insert(path, frame=f)


_BASE = {}


def face(ch, f, k, loc=(0, 0, 0), rot=(0, 0, 0)):
    e = ch.face[k]
    l, r = _BASE.setdefault((ch.name, k), (e.location.copy(), Vector(e.rotation_euler)))
    e.location, e.rotation_euler = l + Vector(loc), r + Vector([math.radians(v) for v in rot])
    e.keyframe_insert("location", frame=f)
    e.keyframe_insert("rotation_euler", frame=f)


def looks(ch, f, lid=0.0, down=0.0, side=0.0, brow=0.0, frown=0.0, **mouth):
    """A face for one frame: lids (degrees shut), where the eyes look, brows (up +, and frown: the inner ends down), mouth shape keys."""
    for sd, sx in (("L", 1), ("R", -1)):
        if f"lid.{sd}" in ch.face:
            face(ch, f, f"lid.{sd}", rot=(lid, 0, 0))
        if f"eye.{sd}" in ch.face:
            face(ch, f, f"eye.{sd}", rot=(down, 0, side))
        if f"brow.{sd}" in ch.face:
            face(ch, f, f"brow.{sd}", (0, 0, 0.006 * brow - 0.004 * frown), (0, -sx * 14 * frown, 0))
    kb = getattr(getattr(getattr(ch, "head_obj", None), "data", None), "shape_keys", None)
    for k in (kb.key_blocks if kb else ()):
        if k.name != "Basis":
            key(k, "value", float(mouth.get(k.name, 0.0)), f)


def rest(ch, bone, pt):
    """Where a point of his rest pose is now, carried by a bone."""
    pb = ch.rig.ob.pose.bones[bone]
    return ch.rig.ob.matrix_world @ pb.matrix @ pb.bone.matrix_local.inverted() @ Vector(pt)


def centre(name, f=None):
    if f is not None:
        bpy.context.scene.frame_set(f)
    o = bpy.data.objects[name]
    return sum((o.matrix_world @ Vector(v) for v in o.bound_box), Vector()) / 8


def mask_cam(DM, f):
    """Where the camera is, and what it looks at, for the close-up of the mask (MASK) on frame f."""
    bpy.context.scene.frame_set(f)
    m = centre("doom-mask")
    pb = DM.rig.ob.pose.bones["head"]
    R = (DM.rig.ob.matrix_world @ pb.matrix @ pb.bone.matrix_local.inverted()).to_3x3()
    return m + R @ MASK["off"], m + R @ Vector((0, 0, -MASK["drop"]))


def cloth(DM, a, b, extra=(), wind=(0.10, 0.07), blow=None, smooth=4):
    """Cloth swings after him: a point of its free edge is followed on a soft spring, and how far it trails is how far the cloth hangs
    back; a ripple runs down it, bigger while he moves or the wind blows; and every value is averaged over the frames around it, so
    nothing in it ever starts or stops on one frame. extra: more cloth [(object, character, bone, point, amp, gain)]. blow(f) -> metres
    the wind carries it (in the world)."""
    sc = bpy.context.scene
    items = [("doom-cape", DM, "hips", (0, 0.30, 0.45), 0.30, 1.6), ("doom-hood", DM, "head", (0, 0.24, DM.neck_z + 0.16), 0.05, 1.0)] + list(extra)
    state, raw = {}, {nm: [] for nm, *_ in items}
    fr = list(range(a, b + 1))
    for f in fr:
        sc.frame_set(f)
        for i, (nm, ch, bone, pt, amp, gain) in enumerate(items):
            p = rest(ch, bone, pt)
            q, v = state.get(nm, (p.copy(), Vector()))
            v = (v + (p - q) * 0.10) * 0.80
            q = q + v
            state[nm] = (q, v)
            yaw = (ch.rig.ob.matrix_world @ ch.rig.ob.pose.bones["hips"].matrix).to_euler().z
            bl = Vector(blow(f)) if blow else Vector()
            l = Matrix.Rotation(-yaw, 3, "Z") @ ((q - p) * gain + bl)
            l += Vector((wind[0] * math.sin(f * 0.11) + 0.5 * wind[0] * math.sin(f * 0.23 + 1.0), wind[1] * math.sin(f * 0.13 + 2.0), 0)) * amp
            A = min(1.0, 0.32 + 9.0 * v.length + 2.5 * bl.length)       # the ripple: always a little (the wind), more when he moves
            ang = 0.30 * f + 1.7 * i
            raw[nm].append((clamp(l.x / amp, -1, 1), clamp(l.y / amp + 0.12 * A, -0.25, 1), A * math.cos(ang), A * math.sin(ang)))  # (never far forward: that is into his legs)
    for nm in raw:
        kb = bpy.data.objects[nm].data.shape_keys.key_blocks
        for i, f in enumerate(fr):
            for c, k in enumerate(("sway.x", "sway.y", "wave.a", "wave.b")):
                n = smooth if c < 2 else 1
                w = [(n + 1 - abs(d), raw[nm][min(len(fr) - 1, max(0, i + d))][c]) for d in range(-n, n + 1)]
                if k in kb:
                    key(kb[k], "value", sum(x * y for x, y in w) / sum(x for x, _ in w), f)


def lamp(name, col, soft=0.09):
    """A light with no shadow that a take carries about and keys: his power in his hand, a fire on a man."""
    d = bpy.data.lights.new(name, "POINT")
    d.color, d.shadow_soft_size, d.use_shadow = mats.hexc(col)[:3], soft, False
    o = bpy.data.objects.new(name, d)
    bpy.context.scene.collection.objects.link(o)
    return o


def snow(a, b):
    """The terrace's snow falls (castle.py makes the flakes)."""
    fl = bpy.data.objects["flakes"]
    fls = [fl] + [fl.copy() for _ in range(int(0.028 * (b - a) / 8.9) + 1)]  # (as many fields above each other as fall through the take)
    for o in fls[1:]:
        bpy.context.scene.collection.objects.link(o)
    ed = bpy.context.preferences.edit
    was, ed.keyframe_new_interpolation_type = ed.keyframe_new_interpolation_type, "LINEAR"  # (a steady fall: two keys, a straight line between them)
    for f in (a, b):
        for i, o in enumerate(fls):
            o.location = (0.006 * (f - a), 0.004 * (f - a), 8.9 * i - 0.028 * (f - a))
            o.keyframe_insert("location", frame=f)
    ed.keyframe_new_interpolation_type = was


SUN_DIR = Vector((0.211, -0.635, 0.743)).normalized()  # toward the sun Johnny becomes: over the front of the terrace, so it lights Doom's face


def daylight():
    """The terrace can turn from night to day: returns day(f, t) that keys everything for a daylight of t (0 night .. 1 day) on frame f.
    The day sky is mixed over the night sky and the fires matter less. The sun itself (day.sun, a ball of light, scale 0) is the take's to move."""
    sc = bpy.context.scene
    w = sc.world
    N, L = w.node_tree.nodes, w.node_tree.links
    bg = N["Background"]
    night = bg.inputs["Color"].links[0].from_socket
    tc, sep, ramp, mix = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeSeparateXYZ"), N.new("ShaderNodeValToRGB"), N.new("ShaderNodeMix")
    L.new(tc.outputs["Generated"], sep.inputs[0])
    L.new(sep.outputs["Z"], ramp.inputs["Fac"])
    cr = ramp.color_ramp
    cr.elements[0].position, cr.elements[0].color = 0.0, mats.hexc("#F2C7A0")
    cr.elements[1].position, cr.elements[1].color = 0.55, mats.hexc("#2F66C8")
    cr.elements.new(0.16).color = mats.hexc("#86B8EE")
    mix.data_type = "RGBA"
    gz, gnd = N.new("ShaderNodeMath"), N.new("ShaderNodeMix")  # (below the horizon the world is ground, as in kit.sky)
    gz.operation, gz.use_clamp, gz.inputs[1].default_value, gnd.data_type = "MULTIPLY", True, -4.0, "RGBA"
    gnd.inputs["B"].default_value = (0.20, 0.17, 0.15, 1)
    L.new(sep.outputs["Z"], gz.inputs[0])
    L.new(gz.outputs[0], gnd.inputs["Factor"])
    L.new(ramp.outputs["Color"], gnd.inputs["A"])
    L.new(night, mix.inputs["A"])
    L.new(gnd.outputs["Result"], mix.inputs["B"])
    L.new(mix.outputs["Result"], bg.inputs["Color"])
    bgs, mixes = [bg], [mix]
    bg2 = next((n for n in N if n.type == "BACKGROUND" and n != bg), None)  # (kit.sky: what the camera sees is a second sky, with the clouds in it)
    if bg2 is not None and bg2.inputs["Color"].links:
        m2 = N.new("ShaderNodeMix")
        m2.data_type = "RGBA"
        L.new(bg2.inputs["Color"].links[0].from_socket, m2.inputs["A"])
        L.new(gnd.outputs["Result"], m2.inputs["B"])
        L.new(m2.outputs["Result"], bg2.inputs["Color"])
        bgs.append(bg2)
        mixes.append(m2)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=1, location=SUN_DIR * 900)
    sun = bpy.context.object
    sun.name = "sun"
    sun.data.materials.append(mats.glow("sun", "#FFB21A", 2.2))  # (yellow: at 7 it was a white disc, which is a moon)
    world.plain(sun.data)
    sun.visible_shadow, sun.scale = False, (0, 0, 0)
    for r, a in ((1.9, 0.75), (3.6, 0.45)):  # ... and its glow, which a moon has not
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=r)
        g = bpy.context.object
        g.name, g.parent, g.visible_shadow = "sun-glow", sun, False
        g.data.materials.append(halo(f"sun-glow{r}", "#FF8A12", 1.3, 2.2, a))
        world.plain(g.data)
    sl = world.light("SUN", (0, 0, 0), -SUN_DIR, "#FFE2B4", 0.0, math.radians(1.6), "sun-light")
    moon, ml, fk = bpy.data.objects.get("Sphere") or next(o for o in bpy.data.objects if o.type == "MESH" and o.data.materials and o.data.materials[0].name == "moon"), bpy.data.objects["moon-light"], bpy.data.objects["fire-key"]
    fires = [o for o in bpy.data.objects if o.type == "LIGHT" and o.name.startswith("fire") and o.name != "fire-key"]
    fill = bpy.data.objects["night-fill"]
    base = dict(fk=fk.data.energy, bg=bg.inputs["Strength"].default_value)

    def day(f, t, fire=None):
        for m_, b_ in zip(mixes, bgs):
            key(m_.inputs["Factor"], "default_value", t, f)
            key(b_.inputs["Strength"], "default_value", base["bg"] + (1.1 - base["bg"]) * t, f)
        key(sl.data, "energy", 4.2 * t, f)  # (no more: white cloth in a close-up goes blank)
        key(ml.data, "energy", 7.0 * (1 - t), f)
        key(fill.data, "energy", 200 * (1 - t), f)
        key(fk.data, "energy", (base["fk"] if fire is None else fire) * (1 - 0.8 * t), f)
        for o in fires:
            key(o.data, "energy", 300 * (1 - 0.7 * t), f)
        moon.scale = (1 - t,) * 3
        moon.keyframe_insert("scale", frame=f)
    day.base, day.sun, day.lamp = base, sun, sl
    return day


def sun_at(sun, f, at, r):
    sun.location, sun.scale = at, (max(r, 1e-4),) * 3
    sun.keyframe_insert("location", frame=f)
    sun.keyframe_insert("scale", frame=f)


def mix(a, b, t):
    """Between two poses."""
    if t <= 0 or t >= 1:
        return dict(a if t <= 0 else b)
    out = {}
    for k in set(a) | set(b):
        va, vb = a.get(k), b.get(k)
        one = va if va is not None else vb
        if isinstance(one, dict):
            out[k] = mix(va or {}, vb or {}, t)
        elif isinstance(one, (int, float)):
            out[k] = (va or 0.0) * (1 - t) + (vb or 0.0) * t
        else:
            n = len(one)
            pa, pb = (tuple(v or ()) + (0.0,) * n for v in (va, vb))
            n = max(len(va or ()), len(vb or ()))
            out[k] = tuple(pa[i] * (1 - t) + pb[i] * t for i in range(n))
    return out


def shift(P, d):
    """The whole of a pose moved by d (somebody lifted off the floor)."""
    r = P["root"]
    P["root"] = (r[0] + d[0], r[1] + d[1], r[2] + d[2]) + tuple(r[3:])
    P["feet"] = {s: (v[0] + d[0], v[1] + d[1], v[2] + d[2]) + tuple(v[3:]) for s, v in P["feet"].items()}
    return P


def bits(ch, only=None):
    """Every mesh that is a piece of him: his eyes, lids and brows hang on empties of their own, so rig.parts does not have them (Strange's
    eyes stayed in the air when he was gone). Not the fire laid over him."""
    return [o for o in bpy.data.objects if o.type == "MESH" and o.name.startswith(ch.name + "-") and "blaze" not in o.name and (not only or only(o.name))]


def burn(ch, col, only=None):
    """His own copies of his materials, with a light of their own added: returns set(f, strength) that keys it."""
    ems, done = [], {}
    for o in bits(ch, only):
        for i, m in enumerate(o.data.materials):
            if m is None or not m.use_nodes:
                continue
            if m.name not in done:
                c = done[m.name] = m.copy()
                N, L = c.node_tree.nodes, c.node_tree.links
                out = next(n for n in N if n.type == "OUTPUT_MATERIAL" and n.is_active_output)
                if not out.inputs["Surface"].links:
                    continue
                src = out.inputs["Surface"].links[0].from_socket
                em, add = N.new("ShaderNodeEmission"), N.new("ShaderNodeAddShader")
                em.inputs["Color"].default_value, em.inputs["Strength"].default_value = mats.hexc(col), 0.0
                L.new(src, add.inputs[0])
                L.new(em.outputs[0], add.inputs[1])
                L.new(add.outputs[0], out.inputs["Surface"])
                ems.append(em)
            o.data.materials[i] = done[m.name]
    return lambda f, v: [key(e.inputs["Strength"], "default_value", v, f) for e in ems]


def dissolve(ch, col, only=None, grain=7.0):
    """He can come apart from the floor up: his own copies of his materials, each cut away below a level that has a ragged, lit edge.
    Returns level(f, z): on frame f everything of him under z (metres, in the world) is gone. Nothing is half there: no flicker."""
    vals, done = [], {}
    for o in bits(ch, only):
        for i, m in enumerate(o.data.materials):
            if m is None or not m.use_nodes:
                continue
            if m.name not in done:
                c = done[m.name] = m.copy()
                N, L = c.node_tree.nodes, c.node_tree.links
                out = next(n for n in N if n.type == "OUTPUT_MATERIAL" and n.is_active_output)
                if not out.inputs["Surface"].links:
                    continue
                src = out.inputs["Surface"].links[0].from_socket
                geo, sep, tc, no, lvl = N.new("ShaderNodeNewGeometry"), N.new("ShaderNodeSeparateXYZ"), N.new("ShaderNodeTexCoord"), N.new("ShaderNodeTexNoise"), N.new("ShaderNodeValue")
                h, d, keep, rim = (N.new("ShaderNodeMath") for _ in range(4))
                em, add, tr, mx = N.new("ShaderNodeEmission"), N.new("ShaderNodeAddShader"), N.new("ShaderNodeBsdfTransparent"), N.new("ShaderNodeMixShader")
                no.inputs["Scale"].default_value = grain
                lvl.outputs[0].default_value = -1.0
                h.operation, d.operation, keep.operation, rim.operation = "MULTIPLY_ADD", "SUBTRACT", "GREATER_THAN", "LESS_THAN"
                h.inputs[1].default_value, keep.inputs[1].default_value, rim.inputs[1].default_value = 0.30, 0.0, 0.07
                L.new(geo.outputs["Position"], sep.inputs[0])
                L.new(tc.outputs["Object"], no.inputs["Vector"])
                L.new(no.outputs["Fac"], h.inputs[0])       # height + a ragged third of a metre
                L.new(sep.outputs["Z"], h.inputs[2])
                L.new(h.outputs[0], d.inputs[0])
                L.new(lvl.outputs[0], d.inputs[1])
                L.new(d.outputs[0], keep.inputs[0])
                L.new(d.outputs[0], rim.inputs[0])
                em.inputs["Color"].default_value = mats.hexc(col)
                mul = N.new("ShaderNodeMath")  # (the edge of what is left burns in his colour)
                mul.operation, mul.inputs[1].default_value = "MULTIPLY", 6.0
                L.new(rim.outputs[0], mul.inputs[0])
                L.new(mul.outputs[0], em.inputs["Strength"])
                L.new(src, add.inputs[0])
                L.new(em.outputs[0], add.inputs[1])
                L.new(keep.outputs[0], mx.inputs[0])
                L.new(tr.outputs[0], mx.inputs[1])
                L.new(add.outputs[0], mx.inputs[2])
                L.new(mx.outputs[0], out.inputs["Surface"])
                vals.append(lvl)
            o.data.materials[i] = done[m.name]
    return lambda f, z: [key(v.outputs[0], "default_value", z, f) for v in vals]


def node(nt, kind, ins=None, **props):
    """A shader node, its properties set, its inputs given a value or joined to a socket."""
    n = nt.nodes.new(kind)
    for k, v in props.items():
        setattr(n, k, v)
    for k, v in (ins or {}).items():
        if isinstance(v, bpy.types.NodeSocket):
            nt.links.new(v, n.inputs[k])
        else:
            n.inputs[k].default_value = v
    return n


def calc(nt, op, a, b=None, c=None, clamp_=False):
    n = node(nt, "ShaderNodeMath", {i: v for i, v in enumerate((a, b, c)) if v is not None}, operation=op, use_clamp=clamp_)
    return n.outputs[0]


def blended(m, cull=True):
    """See-through by degrees (not by dots, which crawl at a preview's samples)."""
    kit.tryset(m, "surface_render_method", "BLENDED")
    kit.tryset(m, "blend_method", "BLEND")
    m.use_backface_culling = cull
    return m


def drift():
    """One point that climbs for the whole film. Fire reads its pattern from it, so every fire flows upward."""
    o = bpy.data.objects.get("fire-drift")
    if o is None:
        o = bpy.data.objects.new("fire-drift", None)
        bpy.context.scene.collection.objects.link(o)
        ed = bpy.context.preferences.edit
        was, ed.keyframe_new_interpolation_type = ed.keyframe_new_interpolation_type, "LINEAR"
        for f in (0, 2000):
            o.location = (0.004 * f, 0, 0.05 * f)
            o.keyframe_insert("location", frame=f)
        ed.keyframe_new_interpolation_type = was
    return o


def fire_mat(name, lo="#B81606", mid="#FF5A08", hi="#FFC22E", k=1.15, cut=0.45, soft=0.2, edge=0.8, scale=3.2):
    """Fire: light that is there in ragged patches which climb, yellow where it is thick and red where it thins, fading out at its edge.
    No brighter than this: a brighter fire goes white. Returns the material and the node whose value (0..1) is how much of it there is."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    tc = node(nt, "ShaderNodeTexCoord", object=drift())
    mp = node(nt, "ShaderNodeMapping", {"Vector": tc.outputs["Object"], "Scale": (1, 1, 0.45)})
    no = node(nt, "ShaderNodeTexNoise", {"Vector": mp.outputs[0], "Scale": scale, "Detail": 3.0, "Roughness": 0.55})
    ramp = node(nt, "ShaderNodeValToRGB", {"Fac": no.outputs["Fac"]})
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = cut - 0.05, mats.hexc(lo)
    e[1].position, e[1].color = cut + soft + 0.18, mats.hexc(hi)
    ramp.color_ramp.elements.new(cut + soft * 0.6).color = mats.hexc(mid)
    a = calc(nt, "DIVIDE", calc(nt, "SUBTRACT", no.outputs["Fac"], cut), soft, clamp_=True)
    lw = node(nt, "ShaderNodeLayerWeight", {"Blend": 0.5})
    a = calc(nt, "MULTIPLY", a, calc(nt, "POWER", calc(nt, "SUBTRACT", 1.0, lw.outputs["Facing"], clamp_=True), edge))
    amt = node(nt, "ShaderNodeValue")
    amt.outputs[0].default_value = 1.0
    a = calc(nt, "MULTIPLY", a, amt.outputs[0], clamp_=True)
    em = node(nt, "ShaderNodeEmission", {"Color": ramp.outputs["Color"], "Strength": k})
    mx = node(nt, "ShaderNodeMixShader", {0: a, 1: node(nt, "ShaderNodeBsdfTransparent").outputs[0], 2: em.outputs[0]})
    node(nt, "ShaderNodeOutputMaterial", {"Surface": mx.outputs[0]})
    return blended(m), amt


def halo(name, col, k=1.0, power=2.0, alpha=1.0):
    """A glow with no edge, for a ball or a rod: brightest where you look through the middle of it, nothing at its rim."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    lw = node(nt, "ShaderNodeLayerWeight", {"Blend": 0.5})
    a = calc(nt, "MULTIPLY", calc(nt, "POWER", calc(nt, "SUBTRACT", 1.0, lw.outputs["Facing"], clamp_=True), power), alpha, clamp_=True)
    em = node(nt, "ShaderNodeEmission", {"Color": mats.hexc(col), "Strength": k})
    mx = node(nt, "ShaderNodeMixShader", {0: a, 1: node(nt, "ShaderNodeBsdfTransparent").outputs[0], 2: em.outputs[0]})
    node(nt, "ShaderNodeOutputMaterial", {"Surface": mx.outputs[0]})
    return blended(m)


def ablaze(ch, parts=r"-(body|arm|head|hair|glove|palm|boot|shoe)", layers=None):
    """Fire that is all round a body (the owner on preview v1: "make fire surround him and remove these flame looking things"): skins of
    flame over his own skin, which stand off him, are pushed out and up in ragged tongues by a pattern that climbs, and are there only in
    patches. layers: (how far out, how far up, fire_mat's settings). Returns set(f, k): how much he burns on frame f."""
    layers = layers or ((0.03, 0.0, dict(cut=0.40, edge=0.45)), (0.06, 0.16, dict(cut=0.46, edge=0.8, hi="#FFA51E", scale=2.6)), (0.09, 0.42, dict(cut=0.52, edge=1.1, hi="#FF7A10", mid="#E83A06", scale=2.0)))
    tex = bpy.data.textures.new("blaze", "CLOUDS")
    tex.noise_scale = 0.2
    dr, amts, mods = drift(), [], []
    for li, (out, up, kw) in enumerate(layers):
        m, amt = fire_mat(f"{ch.name}-blaze{li}", **kw)
        amts.append(amt)
        for o in bits(ch, lambda n: re.search(parts, n)):
            if li == 0 and re.search(r"-(head|hair)", o.name):
                continue  # (his face stays a face: the tight skin of flame is not laid over it)
            c = o.copy()  # (the same mesh, on the same bones)
            c.name = f"{ch.name}-blaze{li}-{o.name}"
            bpy.context.scene.collection.objects.link(c)
            c.visible_shadow = False
            for sl in c.material_slots:
                sl.link = "OBJECT"
                sl.material = m
            for d, s, mid in (("NORMAL", out, -0.6), ("Z", up, 0.3)):
                if s:
                    md = c.modifiers.new("blaze", "DISPLACE")
                    md.texture, md.texture_coords, md.texture_coords_object, md.direction, md.mid_level, md.strength = tex, "OBJECT", dr, d, mid, s
                    if d == "Z":
                        md.space = "GLOBAL"
                    mods.append((md, s))

    def set_(f, k):
        for a in amts:
            key(a.outputs[0], "default_value", clamp(k), f)
        for md, s in mods:
            key(md, "strength", s * max(k, 0.0), f)
    return set_


def flame(name, r, h, hot="#FFC22E", mid="#FF5A08", tip="#B81606", k=1.15, seed=0):
    """A tongue of fire, its foot at its origin: wide low down, a point on top, made of fire_mat's ragged light (as a plain shape it was
    a leaf). A model, not a picture: it is keyed bigger and smaller and turned by whoever burns."""
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0)
    for v in bm.verts:
        u = (v.co.z + 1) / 2
        w = 2.4 * u ** 0.45 * (1 - u) ** 1.15
        v.co = Vector((v.co.x * r * w + 0.22 * r * math.sin(5.0 * u + seed) * u, v.co.y * r * w + 0.18 * r * math.cos(4.0 * u + 2 * seed) * u, u * h))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    key_ = (hot, mid, tip, k)
    if key_ not in _FLAME:
        _FLAME[key_] = fire_mat("flame", tip, mid, hot, k, cut=0.36, soft=0.22, edge=0.7, scale=1.5)[0]
    me.materials.append(_FLAME[key_])
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.visible_shadow = False
    return o


_FLAME = {}


def fire_on(ch, spots, **kw):
    """Tongues of fire on a body: spots [(bone, point of his rest pose, radius, height)]. Returns flick(f, k): they burn k high on frame f."""
    fl = []
    for i, (bone, pt, r, h, *rot) in enumerate(spots):  # (and, for one that does not stand straight up, its turn in degrees)
        o = flame(f"{ch.name}-flame{i}", r, h, seed=i * 1.7, **kw)
        o.location = Vector(pt)
        o.rotation_euler = [math.radians(v) for v in (rot[0] if rot else (0, 0, 0))]
        ch.rig.attach(o, bone)
        fl.append((o, i, o.scale.copy(), o.rotation_euler.copy()))

    def flick(f, k):
        for o, i, s0, r0 in fl:
            a = max(k, 0.0) * (1 + 0.16 * math.sin(f * 1.31 + i * 2.1) + 0.10 * math.sin(f * 2.77 + i))
            o.scale = (max(s0.x * a * (1 + 0.1 * math.sin(f * 1.9 + i)), 1e-4), max(s0.y * a, 1e-4), max(s0.z * a * (1 + 0.22 * math.sin(f * 0.83 + i * 1.3)), 1e-4))
            o.keyframe_insert("scale", frame=f)
    return flick


def rock(name, col, rough=0.8, emit=0.0, bump=0.25, scale=3.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    p = N["Principled BSDF"]
    p.inputs["Base Color"].default_value, p.inputs["Roughness"].default_value = mats.hexc(col), rough
    p.inputs["Emission Color"].default_value, p.inputs["Emission Strength"].default_value = mats.hexc(col), emit
    tc, no, bp = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeTexNoise"), N.new("ShaderNodeBump")
    no.inputs["Scale"].default_value, bp.inputs["Strength"].default_value = scale, bump
    no.inputs["Detail"].default_value = 8.0
    L.new(tc.outputs["Object"], no.inputs["Vector"])
    L.new(no.outputs["Fac"], bp.inputs["Height"])
    L.new(bp.outputs["Normal"], p.inputs["Normal"])
    ramp = N.new("ShaderNodeValToRGB")  # a land is not one flat colour: darker in its low places, lighter on its heights
    c = Vector(mats.hexc(col)[:3])
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.30, tuple(c * 0.42) + (1,)
    e[1].position, e[1].color = 0.72, tuple(c * 1.25) + (1,)
    L.new(no.outputs["Fac"], ramp.inputs["Fac"])
    L.new(ramp.outputs["Color"], p.inputs["Base Color"])
    return m


def tilt(P, pivot, yaw, deg):
    """The whole of a pose tipped forward by deg about a line through pivot, square to the way he faces (a dive, a fall on his face)."""
    Rz = Matrix.Rotation(math.radians(yaw), 4, "Z")
    M = Matrix.Translation(pivot) @ Rz @ Matrix.Rotation(math.radians(deg), 4, "X") @ Rz.inverted() @ Matrix.Translation(-Vector(pivot))
    r = M @ Vector(P["root"][:3])
    P["root"] = (r.x, r.y, r.z, P["root"][3], deg)
    for s, v in P["feet"].items():
        q = M @ Vector(v[:3])
        P["feet"][s] = (q.x, q.y, q.z, v[3], deg)
    return P


def ward_mat():
    """Doom's shield: a bowl of green light with a hot middle where the beam lands, rings that run out from there to a bright rim, and spokes."""
    m = bpy.data.materials.new("ward")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    c = calc
    sep = node(nt, "ShaderNodeSeparateXYZ", {0: node(nt, "ShaderNodeTexCoord").outputs["Object"]})
    x, y = sep.outputs["X"], sep.outputs["Y"]
    r = c(nt, "SQRT", c(nt, "ADD", c(nt, "MULTIPLY", x, x), c(nt, "MULTIPLY", y, y)))
    ph, amt = node(nt, "ShaderNodeValue"), node(nt, "ShaderNodeValue")
    ring = c(nt, "DIVIDE", c(nt, "SUBTRACT", c(nt, "SINE", c(nt, "SUBTRACT", c(nt, "MULTIPLY", r, 21.0), ph.outputs[0])), 0.45), 0.4, clamp_=True)
    spoke = c(nt, "DIVIDE", c(nt, "SUBTRACT", c(nt, "SINE", c(nt, "MULTIPLY", c(nt, "ARCTAN2", y, x), 8.0)), 0.92), 0.06, clamp_=True)
    spoke = c(nt, "MULTIPLY", spoke, c(nt, "DIVIDE", c(nt, "SUBTRACT", r, 0.42), 0.06, clamp_=True))
    rim = c(nt, "DIVIDE", c(nt, "SUBTRACT", r, 0.88), 0.07, clamp_=True)
    hot = c(nt, "POWER", c(nt, "SUBTRACT", 1.0, r, clamp_=True), 3.0)
    a = c(nt, "ADD", c(nt, "ADD", c(nt, "MULTIPLY", ring, 0.5), c(nt, "MULTIPLY", spoke, 0.45)), c(nt, "ADD", rim, c(nt, "MULTIPLY_ADD", hot, 1.4, 0.16)), clamp_=True)
    a = c(nt, "MULTIPLY", a, amt.outputs[0], clamp_=True)
    col = node(nt, "ShaderNodeMix", {"Factor": c(nt, "MULTIPLY_ADD", rim, 0.35, c(nt, "MULTIPLY", hot, 1.6), clamp_=True), "A": mats.hexc("#14E052"), "B": mats.hexc("#C8FFD6")}, data_type="RGBA")
    em = node(nt, "ShaderNodeEmission", {"Color": col.outputs["Result"], "Strength": 1.25})
    mx = node(nt, "ShaderNodeMixShader", {0: a, 1: node(nt, "ShaderNodeBsdfTransparent").outputs[0], 2: em.outputs[0]})
    node(nt, "ShaderNodeOutputMaterial", {"Surface": mx.outputs[0]})
    return blended(m, cull=False), ph, amt


def ward(name="ward"):
    """The shield itself: a bowl (its rim a circle of radius one in its own floor, its top half a metre up), with ward_mat on it.
    Returns the object, and the two values to key: the rings' phase and how much of it is there."""
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=64, v_segments=40, radius=1.0)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < 0.6], context="VERTS")
    for v in bm.verts:
        v.co = Vector((v.co.x / 0.8, v.co.y / 0.8, (v.co.z - 0.6) / 0.8))
    m, ph, amt = ward_mat()
    o = world.obj(name, bm, m, smooth=True)
    o.visible_shadow, o.rotation_mode = False, "QUATERNION"
    return o, ph, amt


PEOPLE_SELF = r"^(body|head|hair|trunks|cloak|beard)$"
DOOM_SELF = r"^(tunic|skirt|hood|mask|cape|belt|hips|thigh\.[LR])$"


def camera():
    sc = bpy.context.scene
    cd = bpy.data.cameras.new("cam")
    cd.clip_start, cd.clip_end, cd.sensor_fit, cd.sensor_height = 0.05, 12000, "VERTICAL", 24.0
    cam = bpy.data.objects.new("cam", cd)
    sc.collection.objects.link(cam)
    sc.camera = cam
    return cam


def lowest(ch, skip=("shoe", "shin", "thigh", "boot", "body")):
    """The lowest point of him now, and the piece it is on (for the floor under somebody who goes down)."""
    dg = bpy.context.evaluated_depsgraph_get()
    best = (9.0, "")
    for o in ch.rig.parts:
        if o.type != "MESH" or any(k in o.name for k in skip):
            continue
        e = o.evaluated_get(dg)
        co = np.empty(len(e.data.vertices) * 3)
        e.data.vertices.foreach_get("co", co)
        best = min(best, ((np.c_[co.reshape(-1, 3), np.ones(len(co) // 3)] @ np.array(e.matrix_world).T)[:, 2].min(), o.name))
    return best


def finish(chars, selfs=(), ignore=()):
    """The end of a take script: the renderer, the measured check, the check stills, the saved take."""
    sc = bpy.context.scene
    world.eevee(SPP, SCALE)
    os.makedirs(OUT, exist_ok=True)
    if len(A) > 4 and A[4] and chars:
        from v4common import clash
        (fa, fb), st = (int(v) for v in A[4].split("/")[0].split("-")), int(A[4].split("/")[1])
        clash(chars, range(fa, fb + 1, st), list(selfs), ignore=ignore)
    for f in STILLS:
        sc.frame_set(f)
        sc.render.filepath = os.path.join(OUT, "st", f"f{f:04d}.png")
        bpy.ops.render.render(write_still=True)
        print("STILL", f)
    sc.render.filepath = os.path.join(OUT, "fr", "")
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "take.blend"))
    print("SAVED", round(time.time() - T0, 1), "s")
