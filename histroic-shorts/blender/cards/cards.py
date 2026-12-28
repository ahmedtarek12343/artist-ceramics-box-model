# 2D hero cards standing in a Blender set and lit by it ("2D cards in 3D", the owner, December 24, 2026).
# A card take is a folder made by scripts/card_cut.py: card-####.png (the drawing, cut out), norm-####.png (its shape as
# a normal map) and meta.json. card() stands it on an upright plane:
#   - its drawn colours are multiplied by the light the set throws on that plane (lamp colours and shadows included),
#     pressed into a range a drawing can take, plus a floor so a night set cannot swallow it;
#   - the normal map rounds that light over the figure, so the side toward a lamp is brighter than the side away from it;
#   - a thin rim runs along the edges that face the back light: rim_from() works out which edges from where that light is;
#   - a take of many frames plays on the plane frame for frame with the scene (an image sequence);
#   - haze and depth of field fall on it like on anything else, and it casts its own shadow.
# Cards that touch each other are ONE take (drawn together, the contact solved on the cards); cards apart are a plane each.
import json
import math
import os

import bpy
from mathutils import Vector

import kit

ROUND_LO, ROUND_HI = 0.5, 1.6  # how far the roundness may darken the side away from a lamp and brighten the side toward it
KNEE, GAIN = 2.0, 1.35  # how the set's light is pressed onto a card: the light at which it is half lit, and how bright fully lit is


def _image(path, frames, frame0, offset, non_color=False):
    img = bpy.data.images.load(path)
    if non_color:
        img.colorspace_settings.name = "Non-Color"
    if frames > 1:
        img.source = "SEQUENCE"
    return img


def card(take, at, toward, frame0=1, offset=0, own="#2A3350", round_k=1.0, name="card"):
    """The take in folder `take`, its own x = 0 on the floor at `at`, turned about the vertical to face `toward`.
    Scene frame `frame0` shows the take's frame 1 + `offset`. Returns the object; rim_from(obj, light) gives it its rim."""
    meta = json.load(open(os.path.join(take, "meta.json")))
    n = meta["frames"]
    k = 1.0 / meta["px_per_m"]
    xa, xb, za, zb = -meta["x0"] * k, (meta["w"] - meta["x0"]) * k, -(meta["h"] - meta["ground"]) * k, meta["ground"] * k
    me = bpy.data.meshes.new(name)
    me.from_pydata([(xa, 0, za), (xb, 0, za), (xb, 0, zb), (xa, 0, zb)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name="uv")
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[i].uv = c
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    N.clear()

    def node(kind, ins=None, **props):
        nd = N.new(kind)
        for a, v in props.items():
            setattr(nd, a, v)
        for a, v in (ins or {}).items():
            if hasattr(v, "is_output"):
                L.new(v, nd.inputs[a])
            else:
                nd.inputs[a].default_value = v
        return nd

    def tex(img, vec=None):
        t = node("ShaderNodeTexImage", {"Vector": vec} if vec is not None else None, image=img, extension="CLIP")
        if n > 1:
            u = t.image_user
            u.frame_duration, u.frame_start, u.frame_offset, u.use_auto_refresh, u.use_cyclic = n, frame0, offset, True, False
        return t

    vm = lambda op, a, b: node("ShaderNodeVectorMath", {0: a, 1: b}, operation=op).outputs[0]
    first = offset + 1 if n == 1 else 1
    img = _image(os.path.join(take, f"card-{first:04d}.png"), n, frame0, offset)
    nrm = _image(os.path.join(take, f"norm-{first:04d}.png"), n, frame0, offset, True)
    pic = tex(img)
    # the light the set throws on the card, as a colour: a white surface, once flat and once with the figure's own roundness
    bump = node("ShaderNodeNormalMap", {"Color": tex(nrm).outputs["Color"], "Strength": round_k}, space="TANGENT", uv_map="uv")
    seen = lambda **ins: node("ShaderNodeShaderToRGB", {"Shader": node("ShaderNodeBsdfDiffuse", {"Color": (1, 1, 1, 1), **ins}).outputs[0]}).outputs["Color"]
    lit, lit_round = seen(), seen(Normal=bump.outputs[0])
    # the flat light is pressed into a range a drawing can take: however hot the lamp, the card keeps its drawn colours and takes the lamp's tint
    soft = vm("DIVIDE", lit, vm("ADD", lit, (KNEE,) * 3))
    level = node("ShaderNodeVectorMath", {0: soft, "Scale": GAIN}, operation="SCALE").outputs[0]
    # ... and the roundness goes on top of that as a ratio (round over flat), so pressing cannot flatten it: toward a lamp he
    # brightens and takes its colour, away from it he falls off
    ratio = vm("DIVIDE", vm("ADD", lit_round, (0.03,) * 3), vm("ADD", lit, (0.03,) * 3))
    ratio = vm("MINIMUM", vm("MAXIMUM", ratio, (ROUND_LO,) * 3), (ROUND_HI,) * 3)
    light = vm("ADD", vm("MULTIPLY", level, ratio), kit.hexc(own)[:3])
    col = vm("MULTIPLY", pic.outputs["Color"], light)
    # the rim: where the picture just beyond this point, toward the back light, is empty (rim_from sets the three nodes)
    shift = node("ShaderNodeVectorMath", {0: node("ShaderNodeTexCoord").outputs["UV"], 1: (0, 0, 0)}, operation="ADD", name="rim-shift")
    edge = node("ShaderNodeMath", {0: 1.0, 1: tex(img, shift.outputs[0]).outputs["Alpha"]}, operation="SUBTRACT", use_clamp=True).outputs[0]
    # (only where he is solid: the see-through edge of a limb that moved while the shutter was open is no edge a light can catch)
    edge = node("ShaderNodeMath", {0: edge, 1: node("ShaderNodeMath", {0: pic.outputs["Alpha"], 1: 8.0}, operation="POWER").outputs[0]}, operation="MULTIPLY").outputs[0]
    rim = node("ShaderNodeVectorMath", {0: (0, 0, 0), "Scale": edge}, operation="SCALE", name="rim-colour")
    col = vm("ADD", col, rim.outputs[0])
    if os.path.exists(os.path.join(take, f"glow-{first:04d}.png")):  # what his eyes give off is light, however dark the set is
        lamp = tex(_image(os.path.join(take, f"glow-{first:04d}.png"), n, frame0, offset))
        col = vm("ADD", col, node("ShaderNodeVectorMath", {0: lamp.outputs["Color"], "Scale": 3.0}, operation="SCALE").outputs[0])
    mix = node("ShaderNodeMixShader", {0: pic.outputs["Alpha"], 1: node("ShaderNodeBsdfTransparent").outputs[0], 2: node("ShaderNodeEmission", {"Color": col}).outputs[0]})
    node("ShaderNodeOutputMaterial", {"Surface": mix.outputs[0]})
    kit.tryset(m, "surface_render_method", "DITHERED")
    kit.tryset(m, "use_transparent_shadow", True)
    kit.tryset(m, "blend_method", "HASHED")
    m.use_backface_culling = False
    me.materials.append(m)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.location = at
    d = Vector(toward) - Vector(at)
    o.rotation_euler = (0, 0, math.atan2(d.x, -d.y))  # the plane's front is -Y
    o["card_size"] = (xb - xa, zb - za)
    return o


def back_light(o):
    """The strongest light that is behind or beside the card: the one a rim comes from."""
    bpy.context.view_layer.update()
    R = o.matrix_world.to_quaternion()
    front, mid = R @ Vector((0, -1, 0)), o.matrix_world @ Vector((0, 0, 1.0))
    best, score = None, 0.0
    for l in bpy.data.objects:
        if l.type != "LIGHT" or l.data.energy <= 0:
            continue
        to = l.matrix_world.to_quaternion() @ Vector((0, 0, 1)) if l.data.type == "SUN" else (l.matrix_world.translation - mid)
        if to.normalized().dot(front) > 0.25:  # (in front of him: that light is his key, it makes no rim)
            continue
        s = l.data.energy * 400 if l.data.type == "SUN" else l.data.energy / max(to.length_squared, 0.25)
        if s > score:
            best, score = l, s
    return best


def rim_from(o, light=None, k=0.55, width=0.005):
    """The card's rim from where `light` (default: back_light) really is: its side, its colour. `width` in metres: thinner than
    the ink outline, and `k` well under white, or the card gets a sticker's white border."""
    light = light or back_light(o)
    if light is None:
        return None
    bpy.context.view_layer.update()
    R = o.matrix_world.to_quaternion()
    right, up, front = R @ Vector((1, 0, 0)), Vector((0, 0, 1)), R @ Vector((0, -1, 0))
    to = (light.matrix_world.to_quaternion() @ Vector((0, 0, 1)) if light.data.type == "SUN" else light.matrix_world.translation - o.matrix_world @ Vector((0, 0, 1.0))).normalized()
    d = Vector((to.dot(right), to.dot(up)))
    if d.length < 1e-3:
        d = Vector((0, 1))
    d.normalize()
    w, h = o["card_size"]
    N = o.data.materials[0].node_tree.nodes
    N["rim-shift"].inputs[1].default_value = (d.x * width / w, d.y * width / h, 0)
    c = light.data.color
    N["rim-colour"].inputs[0].default_value = (c[0] * k, c[1] * k, c[2] * k)
    return light, d
