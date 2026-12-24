# A 2D hero card standing in a Blender set and lit by it (the look test of December 24, 2026: "2D cards in 3D").
# The card is a cut-out picture (colour + mask, from the SentrySheet composition's two passes) on an upright plane. Its
# drawn colours are multiplied by the light the set throws on that plane (lamps, their colour, shadows), pressed into a range
# a drawing can take, plus a floor so a night set cannot swallow it, plus a rim on the edges that face the back light.
# Haze and depth of field fall on it like on anything else, and it casts its own shadow.
# The cut-out (from histroic-shorts/):
#   npx remotion still src/index.ts SentrySheet out/cardset/sentry-color.png --frame=<index of "set-pose" in SHOTS> --scale=2 --props='{"pass":"color"}'
#   the same with "matte", then join them: colour as RGB, matte as alpha, cropped to the figure plus PAD pixels
# The still, then the film's grade on it (scripts/hal_comp.grade):
#   DOOM_DRESS=1 blender -b --factory-startup -P blender/cards/card_still.py -- <card.png> <out.png> [scale % 50] [samples 32] [view: low | level]
import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "doom"), os.path.join(HERE, "..", "looktest"), os.path.join(HERE, "..", "lib")]
import castle
import kit
import world

A = sys.argv[sys.argv.index("--") + 1:]
CARD, OUT = os.path.abspath(A[0]), os.path.abspath(A[1])
SCALE, SPP, VIEW = int(A[2]) if len(A) > 2 else 50, int(A[3]) if len(A) > 3 else 32, A[4] if len(A) > 4 else "low"
KNEE, GAIN = 2.0, 1.35  # how the set's light is pressed onto the card: the light at which it is half lit, and how bright fully lit is
PAD = 20  # pixels of empty margin round the figure in the cut-out (scripts side: the crop that made card.png)


def card(path, at, tall, toward, own="#2A3350", rim="#9FBFFF", rim_k=0.55, rim_at=(0.0032, 0.0018), name="card"):
    """The cut-out `path` upright at `at` (its feet), the figure `tall` metres high, turned about the vertical to face `toward`."""
    img = bpy.data.images.load(path)
    w, h = img.size
    k = tall / (h - 2 * PAD)  # metres a pixel
    me = bpy.data.meshes.new(name)
    me.from_pydata([(-w * k / 2, 0, -PAD * k), (w * k / 2, 0, -PAD * k), (w * k / 2, 0, (h - PAD) * k), (-w * k / 2, 0, (h - PAD) * k)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name="uv")
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[i].uv = c
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    N.clear()

    def node(kind, ins=None, **props):
        n = N.new(kind)
        for a, v in props.items():
            setattr(n, a, v)
        for a, v in (ins or {}).items():
            if hasattr(v, "is_output"):
                L.new(v, n.inputs[a])
            else:
                n.inputs[a].default_value = v
        return n

    vm = lambda op, a, b: node("ShaderNodeVectorMath", {0: a, 1: b}, operation=op).outputs[0]
    tex = node("ShaderNodeTexImage", image=img, extension="CLIP")
    # the light the set throws on the plane (shadows included), as a colour ...
    lit = node("ShaderNodeShaderToRGB", {"Shader": node("ShaderNodeBsdfDiffuse", {"Color": (1, 1, 1, 1)}).outputs[0]}).outputs["Color"]
    # ... pressed into a range a drawing can take: however hot the lamp, the card keeps its drawn colours and takes the lamp's tint
    soft = vm("DIVIDE", lit, vm("ADD", lit, (KNEE,) * 3))
    light = vm("ADD", node("ShaderNodeVectorMath", {0: soft, "Scale": GAIN}, operation="SCALE").outputs[0], kit.hexc(own)[:3])
    col = vm("MULTIPLY", tex.outputs["Color"], light)
    # a rim on the edges that face the back light: where the picture just beyond this point (up and to the +x side) is empty.
    # Thinner than the ink outline and well under white, or the card gets a sticker's white border
    uv = node("ShaderNodeTexCoord").outputs["UV"]
    off = node("ShaderNodeTexImage", {"Vector": vm("ADD", uv, (rim_at[0], rim_at[1], 0))}, image=img, extension="CLIP")
    edge = node("ShaderNodeMath", {0: 1.0, 1: off.outputs["Alpha"]}, operation="SUBTRACT", use_clamp=True).outputs[0]
    col = vm("ADD", col, node("ShaderNodeVectorMath", {0: kit.hexc(rim)[:3], "Scale": node("ShaderNodeMath", {0: edge, 1: rim_k}, operation="MULTIPLY").outputs[0]}, operation="SCALE").outputs[0])
    mix = node("ShaderNodeMixShader", {0: tex.outputs["Alpha"], 1: node("ShaderNodeBsdfTransparent").outputs[0], 2: node("ShaderNodeEmission", {"Color": col}).outputs[0]})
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
    return o


bpy.ops.wm.read_factory_settings(use_empty=True)
sc = kit.S["sc"] = bpy.context.scene
sc.frame_start = sc.frame_end = 1
castle.build()
world.eevee(SPP, SCALE)
cd = bpy.data.cameras.new("c")
cd.clip_end, cd.sensor_fit, cd.sensor_height = 12000, "VERTICAL", 24.0
cam = bpy.data.objects.new("c", cd)
sc.collection.objects.link(cam)
sc.camera = cam
VIEWS = {  # where the camera is, what it looks at, the lens
    "level": ((0.95, -4.7, 0.95), (0.02, 0, 1.08), 38),
    "low": ((-1.15, -3.55, 0.55), (0.1, 0, 1.16), 30),  # from below his belt, off to one side: the throne, the arch and the sky behind him
}
P, Q, cd.lens = VIEWS[VIEW]
P, Q = Vector(P), Vector(Q)
cam.location, cam.rotation_euler = P, (Q - P).to_track_quat("-Z", "Y").to_euler()
AT = Vector((0, 0, 0.03))  # on the carpet, where the brazier's light is gathered
card(CARD, AT, 1.95, (P.x, P.y, 0))
cd.dof.use_dof, cd.dof.focus_distance, cd.dof.aperture_fstop = True, (Vector((0, 0, 1.1)) - P).length, 4.0
sc.frame_set(1)
sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print("CARD STILL", OUT)
