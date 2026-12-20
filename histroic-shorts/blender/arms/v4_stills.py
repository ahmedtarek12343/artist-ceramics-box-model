# Render chosen frames of a built .blend (stills to check before the full preview).
#   blender -b <file.blend> -P blender/arms/v4_stills.py -- <out dir> f1,f2,a-b,... [show=<name>] [hide=<name>] [shot=<a..g>] [cam=<file.json>] [pct=<size>] [swell=<a-b>] [blur=<shutter>] [open=START|CENTER|END] [q=final [spp=<samples>] [tile=<volume tile>]] [resume=1]
# shot=: the frames are the new recording's; each shows the v7 moment that belongs there (scripts/arms_warp.py)
# cam=: that camera instead of the built one (src/data/arms.camera.json, from scripts/arms_cam.py); needs shot=
# swell=0.82-1: the character of show= grows by that much over these frames, from his feet (Connors swells to the Lizard's size as he melts into him)
import json, os, sys
import bpy, mathutils
a = sys.argv[sys.argv.index("--") + 1:]
out = os.path.abspath(a[0])
frames = [f for tok in a[1].split(",") for f in (range(int(tok.split("-")[0]), int(tok.split("-")[1]) + 1) if "-" in tok else [int(tok)])]  # "0-112,414"
sc = bpy.context.scene
sid = next((o[5:] for o in a[2:] if o.startswith("shot=")), None)
if sid:
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "scripts"))
    from arms_warp import warp
opts = dict(o.split("=", 1) for o in a[2:])
if "pct" in opts:
    sc.render.resolution_percentage = int(opts["pct"])
if opts.get("q") == "final":  # the last render: what kit.setup gives a set built at "final" (the sets are built "low" for the notes rounds)
    sc.render.resolution_percentage = 100
    sc.eevee.taa_render_samples, sc.eevee.volumetric_tile_size = int(opts.get("spp", 96)), opts.get("tile", "4")
if "blur" in opts:  # how long the shutter is open, in frames (the sets are built with 0.5): fast moves smear more
    sc.render.use_motion_blur, sc.render.motion_blur_shutter = float(opts["blur"]) > 0, max(float(opts["blur"]), 0.01)  # blur=0: off (a sharp still for a thumbnail)
if "open" in opts:  # open=END: the shutter closes on the frame, open=START: it opens on it. For the last frame before and the first after somebody changes place inside a whip: CENTER smears them between the two places (ghosts)
    sc.render.motion_blur_position = opts["open"]
if "cam" in opts:
    path, cam = {int(f): v for f, v in json.load(open(opts["cam"]))[sid].items()}, sc.camera
    for idb in (cam, cam.data):
        idb.animation_data_clear()
    cam.parent, cam.rotation_mode = None, "QUATERNION"
    for con in list(cam.constraints):
        cam.constraints.remove(con)
    bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"
    last = None
    for f, v in sorted(path.items()):
        q = mathutils.Quaternion(v[3:7])
        if last is not None and last.dot(q) < 0:
            q.negate()
        cam.location, cam.rotation_quaternion, cam.data.lens, cam.data.dof.focus_distance = v[:3], q, v[7], v[8]
        last = q
        for idb, k in ((cam, "location"), (cam, "rotation_quaternion"), (cam.data, "lens"), (cam.data, "dof.focus_distance")):
            idb.keyframe_insert(k, frame=warp(f, sid))
for opt in [o for o in a[2:] if o[:5] in ("show=", "hide=")]:  # variants: force one character on or off (the Connors / Lizard crossfade)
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
swell = [float(v) for v in opts["swell"].split("-")] if "swell" in opts else None
for f in frames:
    png = os.path.join(out, f"{f:04d}.png")
    if "resume" in opts and os.path.exists(png) and os.path.getsize(png) > 0:
        continue  # resume=1: a long render picks up where it stopped
    x = warp(f, sid) if sid else f
    sc.frame_set(int(x // 1), subframe=x % 1)
    if swell:
        ob, u = bpy.data.objects[opts["show"]], (f - frames[0] + 0.5) / len(frames)
        k = swell[0] + (swell[1] - swell[0]) * u * u * (3 - 2 * u)
        c = ob.constraints[-1]
        c.use_max_x = c.use_max_y = c.use_max_z = True
        c.min_x = c.min_y = c.min_z = c.max_x = c.max_y = c.max_z = 1.0
        ob.delta_location = (0, 0, 0)
        bpy.context.view_layer.update()
        P = [ob.matrix_world @ b.tail for b in ob.pose.bones]
        at = ob.matrix_world @ ob.pose.bones["chest"].head
        c.min_x = c.min_y = c.min_z = c.max_x = c.max_y = c.max_z = k
        ob.delta_location = (1 - k) * (mathutils.Vector((at.x, at.y, min(p.z for p in P))) - ob.matrix_world.translation)
    sc.render.filepath = png
    bpy.ops.render.render(write_still=True)
