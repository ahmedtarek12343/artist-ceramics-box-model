# A card that shines: blender/cards/cards.py as it is, and on top of it what light does to a surface. The drawing keeps its lines and colours.
#   gloss   a sheen that moves over him when he, the camera or a lamp moves: the sky on what faces up, the sun on every edge (armour 0.5, cloth 0.1)
#   bounce  the ground's colour thrown back up on his legs and under his arms, and his feet a little darker where they stand
# (Kept in a file of its own while a film renders with cards.py.)
import bpy
from mathutils import Vector

import cards
import kit


def card(take, at, toward, gloss=0.35, rough=0.24, bounce="#B8AFA8", bounce_k=0.16, sky="#9CC8FF", sun=None, sun_c="#FFE9C8", **kw):
    o = cards.card(take, at, toward, **kw)
    m = o.data.materials[0]
    N, L = m.node_tree.nodes, m.node_tree.links
    em = next(n for n in N if n.type == "EMISSION")
    col = em.inputs["Color"].links[0].from_socket
    bump = next(n for n in N if n.type == "NORMAL_MAP").outputs[0]
    pic = next(n for n in N if n.type == "TEX_IMAGE" and "card-" in n.image.name)

    def node(kind, *ins, **props):
        n = N.new("ShaderNode" + kind)
        for k, v in props.items():
            setattr(n, k, v)
        for i, v in enumerate(ins):
            if v is not None:
                L.new(v, n.inputs[i]) if hasattr(v, "is_output") else setattr(n.inputs[i], "default_value", v)
        return n

    F = lambda op, *a: node("Math", *a, operation=op).outputs[0]
    vm = lambda op, *a: node("VectorMath", *a, operation=op).outputs[0]
    dot = lambda a, b: node("VectorMath", a, b, operation="DOT_PRODUCT").outputs["Value"]
    scale = lambda v, k: (lambda n: (L.new(v, n.inputs[0]), L.new(k, n.inputs["Scale"]) if hasattr(k, "is_output") else setattr(n.inputs["Scale"], "default_value", k), n.outputs[0])[2])(node("VectorMath", operation="SCALE"))
    # (the reflection is worked out, not traced: the same in every engine, no noise, no flicker)
    I = node("NewGeometry").outputs["Incoming"]
    refl = vm("REFLECT", scale(I, -1.0), bump)
    z = node("SeparateXYZ", refl).outputs[2]
    ramp = lambda v, a0, a1: node("MapRange", v, a0, a1, 0.0, 1.0, interpolation_type="SMOOTHSTEP").outputs[0]
    light = node("RGBToBW", pic.outputs["Color"]).outputs[0]
    c3 = node("SeparateColor", pic.outputs["Color"]).outputs
    warm = ramp(F("SUBTRACT", c3[0], c3[2]), 0.06, 0.22)  # (skin, and red or yellow cloth: a face that shone like the armour was plastic)
    shine = F("MULTIPLY", F("MULTIPLY", ramp(light, 0.03, 0.45), F("SUBTRACT", 1.0, F("MULTIPLY", warm, 0.86))), gloss)  # (a line of ink does not shine)
    add = scale(node("RGB").outputs[0], F("MULTIPLY", shine, F("MULTIPLY", ramp(z, 0.18, 0.85), 0.40)))
    add.node.inputs[0].links[0].from_node.outputs[0].default_value = kit.hexc(sky)
    col = vm("ADD", col, add)
    if sun is not None:
        s = F("MAXIMUM", dot(refl, tuple(Vector(sun).normalized())), 0.0)
        hot = F("ADD", F("MULTIPLY", F("POWER", s, 6.0 / max(rough, 0.05)), 1.6), F("MULTIPLY", F("POWER", s, 3.0), 0.22))
        c = node("RGB")
        c.outputs[0].default_value = kit.hexc(sun_c)
        col = vm("ADD", col, scale(c.outputs[0], F("MULTIPLY", shine, hot)))
    # the ground
    h = node("SeparateXYZ", node("TexCoord").outputs["Object"]).outputs[2]
    down = F("MAXIMUM", F("MULTIPLY", node("SeparateXYZ", bump).outputs[2], -1.0), 0.0)
    b = node("RGB")
    b.outputs[0].default_value = kit.hexc(bounce)
    near = F("SUBTRACT", 1.0, ramp(h, 0.0, 1.3))
    col = vm("ADD", col, vm("MULTIPLY", scale(b.outputs[0], F("MULTIPLY", F("ADD", F("MULTIPLY", near, 0.5), F("MULTIPLY", down, 1.2)), bounce_k)), pic.outputs["Color"]))
    foot = F("ADD", 0.62, F("MULTIPLY", ramp(h, 0.0, 0.16), 0.38))
    L.new(scale(col, foot), em.inputs["Color"])
    return o
