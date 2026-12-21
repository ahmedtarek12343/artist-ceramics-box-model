# Poses and framings in seconds, without the real shading: every chosen frame in Workbench, in flat material colours.
#   blender -b <file.blend> -P blender/drake/fast.py -- <out dir> f1,f2,a-b,a-b/step [pct]
import os, sys
import bpy
a = sys.argv[sys.argv.index("--") + 1:]
frames = []
for tok in a[1].split(","):
    r, _, st = tok.partition("/")
    p, _, q = r.partition("-")
    frames += range(int(p), int(q or p) + 1, int(st or 1))
sc = bpy.context.scene
sc.render.engine = "BLENDER_WORKBENCH"
sc.render.resolution_percentage = int(a[2]) if len(a) > 2 else 25
sc.render.use_motion_blur = False
sh = sc.display.shading
sh.light, sh.color_type, sh.show_backface_culling, sh.show_cavity = "STUDIO", "MATERIAL", True, True
sc.display.render_aa = "5"


def colour(m):
    for want in ("BSDF_PRINCIPLED", "EMISSION", "MIX", "RGB"):
        for n in m.node_tree.nodes if m.node_tree else ():
            if n.type != want:
                continue
            for s in list(n.inputs) + ([n.outputs[0]] if want == "RGB" else []):
                if s.type == "RGBA" and not s.is_linked:
                    v = tuple(s.default_value)
                    if sum(v[:3]) > 0.02:
                        return v
    return None


for m in bpy.data.materials:
    v = colour(m)
    if v:
        m.diffuse_color = (*(min(1, x) ** 0.6 for x in v[:3]), 1)
    if "ink" in m.name.lower():
        m.diffuse_color = (0, 0, 0, 1)
for o in bpy.data.objects:
    if o.name.startswith(("haze", "air")) or (o.type == "MESH" and any("dust-soft" in (m.name if m else "") for m in o.data.materials)):
        o.hide_render = True
os.makedirs(a[0], exist_ok=True)
for f in frames:
    sc.frame_set(f)
    sc.render.filepath = os.path.join(os.path.abspath(a[0]), f"{f:04d}.png")
    bpy.ops.render.render(write_still=True)
