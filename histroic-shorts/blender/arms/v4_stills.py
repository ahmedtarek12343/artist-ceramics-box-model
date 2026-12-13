# Render chosen frames of a built .blend (stills to check before the full preview).
#   blender -b <file.blend> -P blender/arms/v4_stills.py -- <out dir> f1,f2,a-b,... [show=<name>] [hide=<name>]
import os, sys
import bpy
a = sys.argv[sys.argv.index("--") + 1:]
out = os.path.abspath(a[0])
frames = [f for tok in a[1].split(",") for f in (range(int(tok.split("-")[0]), int(tok.split("-")[1]) + 1) if "-" in tok else [int(tok)])]  # "0-112,414"
sc = bpy.context.scene
for opt in a[2:]:  # variants: force one character on or off (the Connors / Lizard crossfade)
    k, name = opt.split("=")
    ob = bpy.data.objects[name]
    c = ob.constraints.new("LIMIT_SCALE")
    if k == "show":
        c.use_min_x = c.use_min_y = c.use_min_z = True
        c.min_x = c.min_y = c.min_z = 1.0
    else:
        c.use_max_x = c.use_max_y = c.use_max_z = True
        c.max_x = c.max_y = c.max_z = 1e-4
os.makedirs(out, exist_ok=True)
for f in frames:
    sc.frame_set(f)
    sc.render.filepath = os.path.join(out, f"{f:04d}.png")
    bpy.ops.render.render(write_still=True)
