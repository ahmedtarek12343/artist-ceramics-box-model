# Render chosen frames of a built .blend (stills to check before the full preview).
#   blender -b <file.blend> -P blender/arms/v4_stills.py -- <out dir> f1,f2,a-b,... [show=<name>] [hide=<name>] [shot=<a..g>]
# shot=: the frames are the new recording's; each shows the v7 moment that belongs there (scripts/arms_warp.py)
import os, sys
import bpy
a = sys.argv[sys.argv.index("--") + 1:]
out = os.path.abspath(a[0])
frames = [f for tok in a[1].split(",") for f in (range(int(tok.split("-")[0]), int(tok.split("-")[1]) + 1) if "-" in tok else [int(tok)])]  # "0-112,414"
sc = bpy.context.scene
sid = next((o[5:] for o in a[2:] if o.startswith("shot=")), None)
if sid:
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "scripts"))
    from arms_warp import warp
for opt in [o for o in a[2:] if not o.startswith("shot=")]:  # variants: force one character on or off (the Connors / Lizard crossfade)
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
    x = warp(f, sid) if sid else f
    sc.frame_set(int(x // 1), subframe=x % 1)
    sc.render.filepath = os.path.join(out, f"{f:04d}.png")
    bpy.ops.render.render(write_still=True)
