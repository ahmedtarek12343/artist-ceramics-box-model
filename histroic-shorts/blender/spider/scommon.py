# What the 3D takes of the Spider-Man variants Short share (the owner, December 25, 2026: "lets keep the 3d ones like dr Doom with
# the same set just 3d ones and simpler animations"): the Doom Short's helpers (dcommon), a suit's web lines, a level that takes one
# costume away while it brings the next (or turns a man to dust), lenses that narrow, a body laid on its back.
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "doom"), os.path.join(HERE, "..", "looktest"), os.path.join(HERE, "..", "lib")]
_argv, sys.argv = sys.argv, sys.argv[:1]  # (dcommon reads the Doom takes' own arguments when it is loaded)
import dcommon as D
sys.argv = _argv
import mats
from cast3d import clamp, ease, keyed

key, node, calc = D.key, D.node, D.calc
K = lambda keys, f: keyed(keys, f, ease)


def rest_attr(ch):
    """Every piece of him remembers where its points were made ("rest"): a pattern drawn from it stays on the cloth when he bends."""
    for o in D.bits(ch):
        if "rest" not in o.data.attributes:
            co = np.empty(len(o.data.vertices) * 3, np.float32)
            o.data.vertices.foreach_get("co", co)
            o.data.attributes.new("rest", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", co)
    return ch


def webbed(m, col="#4A070C", d=0.056, w=0.0042, near=2.4, far=3.8, head=None):
    """Web lines on a painted cloth (never where its second colour is): uprights every d metres and rows that sag between them.
    head: (the point between his eyes, the size of his head): there the lines run out from that point and rings go round it.
    They are w wide each side; a line finer than three pixels crawls, so they fade out between `near` and `far` metres from the camera."""
    if m.get("webbed"):
        return m
    m["webbed"] = True
    nt = m.node_tree
    p = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    src = p.inputs["Base Color"].links[0].from_socket
    at = node(nt, "ShaderNodeAttribute", attribute_name="rest")
    sep = node(nt, "ShaderNodeSeparateXYZ", {0: at.outputs["Vector"]})
    x, y, z = sep.outputs
    c = lambda op, a, b=None, **k: calc(nt, op, a, b, **k)
    wrap = lambda v: c("ABSOLUTE", c("SUBTRACT", c("FRACT", c("ADD", c("DIVIDE", v, d), 0.5)), 0.5))  # 0 on a line, 0.5 between two
    if head:
        (hx, hy, hz), k = head
        dx, dy, dz = c("SUBTRACT", x, hx), c("SUBTRACT", y, hy), c("SUBTRACT", z, hz)
        r = c("SQRT", c("ADD", c("ADD", c("MULTIPLY", dx, dx), c("MULTIPLY", dy, dy)), c("MULTIPLY", dz, dz)))
        ang = c("ARCTAN2", dz, dx)
        spoke = c("MULTIPLY", c("ABSOLUTE", c("SINE", c("MULTIPLY", ang, 6.0))), c("DIVIDE", r, 6.0))      # metres from the nearest of twelve lines
        ring = c("MULTIPLY", c("ABSOLUTE", c("SUBTRACT", c("FRACT", c("ADD", c("DIVIDE", c("ADD", r, c("MULTIPLY", c("ABSOLUTE", c("SINE", c("MULTIPLY", ang, 6.0))), -0.012 * k)), 0.05 * k), 0.5)), 0.5)), 0.05 * k)
        dist = c("MINIMUM", spoke, ring)
    else:
        sag = c("MULTIPLY", c("ADD", c("ABSOLUTE", c("SINE", c("MULTIPLY", x, math.pi / d))), c("ABSOLUTE", c("SINE", c("MULTIPLY", y, math.pi / d)))), 0.3 * d)
        dist = c("MULTIPLY", c("MINIMUM", c("MINIMUM", wrap(x), wrap(y)), wrap(c("ADD", z, sag))), d)
    line = c("SUBTRACT", 1.0, c("DIVIDE", c("SUBTRACT", dist, w * 0.6), w * 0.8, clamp_=True))
    cam = node(nt, "ShaderNodeCameraData")
    line = c("MULTIPLY", line, c("DIVIDE", c("SUBTRACT", far, cam.outputs["View Distance"]), far - near, clamp_=True))
    line = c("MULTIPLY", line, c("SUBTRACT", 1.0, node(nt, "ShaderNodeAttribute", attribute_name="m").outputs["Fac"], clamp_=True))
    mx = node(nt, "ShaderNodeMix", {0: line, 6: src, 7: mats.hexc(col)}, data_type="RGBA")
    nt.links.new(mx.outputs[2], p.inputs["Base Color"])
    return m


def sweep(ch, col, axis=(0, 0, 1), inv=False, ragged=0.10, glow=3.0, grain=9.0, only=None):
    """A level that passes along `axis` through him: what is behind it is gone (inv: what is ahead of it), with a ragged edge that is
    lit in `col`. Two bodies on one spot in one pose, one with inv, change one costume for the other as it passes; a wide ragged
    edge in ash grey is a man turning to dust. Returns level(f, v): where it is on frame f, metres along the axis, in the world."""
    vals, done = [], {}
    for o in D.bits(ch, only):
        for i, m in enumerate(o.data.materials):
            if m is None or not m.use_nodes:
                continue
            if m.name not in done:
                c = done[m.name] = m.copy()
                nt = c.node_tree
                out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL" and n.is_active_output)
                if not out.inputs["Surface"].links:
                    continue
                src = out.inputs["Surface"].links[0].from_socket
                geo = node(nt, "ShaderNodeNewGeometry")
                dot = node(nt, "ShaderNodeVectorMath", {0: geo.outputs["Position"], 1: tuple(Vector(axis).normalized())}, operation="DOT_PRODUCT")
                no = node(nt, "ShaderNodeTexNoise", {"Vector": node(nt, "ShaderNodeTexCoord").outputs["Object"], "Scale": grain})
                lvl = node(nt, "ShaderNodeValue")
                lvl.outputs[0].default_value = 99.0 if inv else -99.0
                h = calc(nt, "MULTIPLY_ADD", no.outputs["Fac"], ragged, dot.outputs["Value"])
                d = calc(nt, "SUBTRACT", lvl.outputs[0], h) if inv else calc(nt, "SUBTRACT", h, lvl.outputs[0])
                keep, rim = calc(nt, "GREATER_THAN", d, 0.0), calc(nt, "LESS_THAN", d, 0.05)
                em = node(nt, "ShaderNodeEmission", {"Color": mats.hexc(col), "Strength": calc(nt, "MULTIPLY", rim, glow)})
                add = node(nt, "ShaderNodeAddShader", {0: src, 1: em.outputs[0]})
                mx = node(nt, "ShaderNodeMixShader", {0: keep, 1: node(nt, "ShaderNodeBsdfTransparent").outputs[0], 2: add.outputs[0]})
                nt.links.new(mx.outputs[0], out.inputs["Surface"])
                vals.append(lvl)
            o.data.materials[i] = done[m.name]
    return lambda f, v: [key(n.outputs[0], "default_value", v, f) for n in vals]


def shown(ch, a, b):
    """He is in the picture from frame a to frame b only (a body that takes another's place on the same spot)."""
    for o in D.bits(ch):
        for f, h in ((a - 1, True), (a, False), (b, False), (b + 1, True)):
            o.hide_render = h
            o.keyframe_insert("hide_render", frame=f)


def lens(ch, f, squint=0.0):
    """A masked face acts with its lenses: 0 open .. 1 a line."""
    e = ch.face.get("lens")
    if e is not None:
        e.scale = (1.0, 1.0, max(0.08, 1.0 - 0.85 * squint))
        e.keyframe_insert("scale", frame=f)


def lie(ch, P, at, yaw, t, lift=0.0):
    """A standing pose laid on its back, over his heels: t = 0 upright .. 1 down. lift: how far the floor holds him up (floor())."""
    if t > 0.001:
        c, s_ = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
        D.tilt(P, Vector((at[0] - 0.10 * s_, at[1] + 0.10 * c, 0.0)), yaw, -90 * t)
        D.shift(P, (0, 0, lift))
    return P


def floor(ch, frames):
    """How far the floor has to hold him up on each of these frames (measured on the model, as posed now)."""
    sc, out = bpy.context.scene, {}
    for f in frames:
        sc.frame_set(f)
        out[f] = max(0.0, -D.lowest(ch, ())[0])
    return out


def spot(ch, bone, u=0.5, off=(0, 0, 0)):
    """A point of his rest pose on a bone (u along it, off beside it): what D.rest() carries to where it is now."""
    a, b = ch.bone_pts(bone)
    return a.lerp(b, u) + Vector(off)


def target(name):
    o = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(o)
    return o


def reach(ch, side, tgt, keys, name="reach"):
    """His hand goes to an empty and stays on it (IK on the arm, as in the Doom hook): keys [(frame, 0..1)]."""
    c = ch.rig.ob.pose.bones[f"forearm.{side}"].constraints.new("IK")
    c.name, c.target, c.chain_count = name, tgt, 2
    for f, v in keys:
        c.influence = v
        c.keyframe_insert("influence", frame=f)
    return c
