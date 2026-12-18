# Build one set of the Hal Jordan Short with its cast, acting and camera, and save it as a .blend (no render):
#   blender -b -P blender/hal/build.py -- <oa|coast> <out dir> [low|preview]
# Then stills and frames come from blender/arms/v4_stills.py, the checks from blender/arms/clash_check.py.
import os, runpy, sys
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "lib"), HERE]
import kit
import halcommon as H

a = sys.argv[sys.argv.index("--") + 1:]
name, out, q = a[0], os.path.abspath(a[1]), a[2] if len(a) > 2 else "low"
spans = [H.span(s) for s, v in H.SHOTS.items() if v[0] == name]
kit.S.update(f0=min(s[0] for s in spans), f1=max(s[1] for s in spans), quality=q, out=out, shot=name, norender=True, ink=False, steady=True)
kit.setup()
kit.S["cam"] = H.new_camera()
for o in a[3:]:  # try=key=v,v,v : a number or a few, handed to the shot script as S[key] (to try a placing without editing it)
    if o.startswith("try="):
        _, k, v = o.split("=", 2)
        kit.S[k] = tuple(float(x) for x in v.split(","))
runpy.run_path(os.path.join(HERE, f"shot_{name}.py"), init_globals={"S": kit.S})
kit.linear_keys()
if kit.S.get("watch"):  # the check: is the one the shot is about in the picture? (x, y of S["watch"](f) in the frame, 0..1)
    from bpy_extras.object_utils import world_to_camera_view
    sc, bad = bpy.context.scene, []
    for f in range(kit.S["f0"], kit.S["f1"] + 1, 3):
        p = kit.S["watch"](f)
        if p is None:
            continue
        sc.frame_set(f)
        v = world_to_camera_view(sc, sc.camera, p)
        if not (0.06 < v.x < 0.94 and 0.06 < v.y < 0.94 and v.z > 0):
            bad.append(f"{f}:({v.x:.2f},{v.y:.2f})")
    print("VIEW", name, "out of frame at", " ".join(bad) if bad else "no frame")
os.makedirs(out, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, f"{name}.blend"))
print("BUILT", name, kit.S["f0"], kit.S["f1"])
