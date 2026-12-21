# Materials for sculpted models (premium-bible.md, section 7): Principled, with the paint sculpt.py leaves on every vertex.
# "ao" darkens and warms the creases, "cav" wears the edges, "m" lays the second colour; roughness is never one flat value.
import os
import sys

import bpy

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from kit import hexc, tryset


def paint(name, a, b=None, rough=0.6, metal=0.0, edge=None, edge_k=0.6, crease="#3A2430", crease_k=0.75, sss=0.0, sheen=0.0,
          grain=0.15, bump=0.12, scale=18.0, coat=0.0):
    """a: the colour, b: the colour where the mask is, edge: what shows on worn edges, crease: the tint deep in the folds."""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    p = N["Principled BSDF"]

    def attr(k):
        n = N.new("ShaderNodeAttribute")
        n.attribute_name = k
        return n.outputs["Fac"]

    def rng(v, a0, a1, b0, b1):
        n = N.new("ShaderNodeMapRange")
        for s, x in zip(("From Min", "From Max", "To Min", "To Max"), (a0, a1, b0, b1)):
            n.inputs[s].default_value = x
        L.new(v, n.inputs["Value"])
        return n.outputs["Result"]

    def mix(fac, x, y, blend="MIX"):
        n = N.new("ShaderNodeMix")
        n.data_type, n.blend_type = "RGBA", blend
        for s, v in ((n.inputs[0], fac), (n.inputs[6], x), (n.inputs[7], y)):
            if isinstance(v, (int, float, tuple)):
                s.default_value = v
            else:
                L.new(v, s)
        return n.outputs[2]

    tc = N.new("ShaderNodeTexCoord")
    nz = N.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value, nz.inputs["Detail"].default_value = scale, 6.0
    L.new(tc.outputs["Object"], nz.inputs["Vector"])
    big = N.new("ShaderNodeTexNoise")
    big.inputs["Scale"].default_value, big.inputs["Detail"].default_value = scale * 0.2, 3.0
    L.new(tc.outputs["Object"], big.inputs["Vector"])

    c = mix(attr("m"), hexc(a), hexc(b)) if b else hexc(a)
    c = mix(1.0, c, rng(big.outputs["Fac"], 0.3, 0.7, 1 - grain, 1 + grain * 0.6), "MULTIPLY")
    c = mix(rng(attr("ao"), 0.25, 0.95, crease_k, 0.0), c, mix(1.0, c, hexc(crease), "MULTIPLY"))
    if edge:
        c = mix(rng(attr("cav"), 0.15, 0.7, 0.0, edge_k), c, hexc(edge))
    L.new(c, p.inputs["Base Color"])
    L.new(rng(nz.outputs["Fac"], 0.3, 0.7, max(0.05, rough - 0.12), min(1.0, rough + 0.12)), p.inputs["Roughness"])
    p.inputs["Metallic"].default_value = metal
    p.inputs["Coat Weight"].default_value = coat
    if sss:
        p.inputs["Subsurface Weight"].default_value = sss
        p.inputs["Subsurface Radius"].default_value = (1.0, 0.35, 0.2)
        p.inputs["Subsurface Scale"].default_value = 0.012
    if sheen:
        p.inputs["Sheen Weight"].default_value = sheen
        p.inputs["Sheen Roughness"].default_value = 0.5
    if bump:
        bp = N.new("ShaderNodeBump")
        bp.inputs["Strength"].default_value, bp.inputs["Distance"].default_value = bump, 0.004
        L.new(nz.outputs["Fac"], bp.inputs["Height"])
        L.new(bp.outputs["Normal"], p.inputs["Normal"])
    return m


def glow(name, color, k):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = hexc(color)
    p.inputs["Emission Color"].default_value = hexc(color)
    p.inputs["Emission Strength"].default_value = k
    return m


# Orsolo: old bronze gone green, a teal quilted coat, hemp rope, lamp light in the crack.
# Ines: warm freckled skin, copper hair, an orange scarf, a plum jacket over cream.
def bronze():
    return paint("bronze", "#7A5230", "#3F7F72", rough=0.42, metal=0.9, edge="#E3B071", crease="#2A2A30", grain=0.3, bump=0.25, scale=9)


def quilt():
    return paint("quilt", "#1F5E68", "#17434D", rough=0.85, sheen=0.4, crease="#1A2440", bump=0.2, scale=60)


def rope():
    return paint("rope", "#B99A68", rough=0.9, crease="#4A3020", bump=0.4, scale=70)


def iron():
    return paint("iron", "#3B3A40", rough=0.5, metal=0.8, edge="#9A969A", crease="#20181C", bump=0.2)


def skin():
    return paint("skin", "#DB9E7B", "#B8603F", rough=0.5, sss=0.25, crease="#A0483C", crease_k=0.55, grain=0.05, bump=0.04, scale=60)


def hair():
    return paint("hair", "#7E3A1E", "#A85428", rough=0.66, sheen=0.35, crease="#2E1420", bump=0.1, scale=30)


def scarf():
    return paint("scarf", "#E2701E", rough=0.85, sheen=0.5, crease="#8A2A20", bump=0.2, scale=80)


def jacket():
    return paint("jacket", "#5A2F4E", "#3C2038", rough=0.7, sheen=0.3, crease="#2A1838", bump=0.15, scale=50)


def cream():
    return paint("cream", "#E6D6B8", rough=0.85, sheen=0.3, crease="#8A6A58", bump=0.15, scale=70)


def leather():
    return paint("leather", "#6B4630", rough=0.55, edge="#B98A5C", crease="#2C1A1C", bump=0.2, scale=30)


if __name__ == "__main__":
    for f in (bronze, quilt, rope, iron, skin, hair, scarf, jacket, cream, leather):
        m = f()
        assert m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].is_linked, m.name
    print("MATS OK", len(bpy.data.materials))
