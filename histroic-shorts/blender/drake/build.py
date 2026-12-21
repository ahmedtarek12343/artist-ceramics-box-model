# Build one set of the Drake Short with its cast, acting and camera, and save it as a .blend (no render):
#   blender -b -P blender/drake/build.py -- <tomb|land|mound|hall> <out dir> [low|preview] [try=key=v,v,v]
# Then stills and frames come from blender/arms/v4_stills.py, the checks from blender/arms/clash_check.py.
import os, runpy, sys
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "lib"), os.path.join(HERE, "..", "hal"), os.path.join(HERE, "..", "pompeii")]
from shots import SHOTS  # (first, so pcommon finds this film's shots and not Pompeii's)
import kit
import halcommon as H

a = sys.argv[sys.argv.index("--") + 1:]
name, out, q = a[0], os.path.abspath(a[1]), a[2] if len(a) > 2 else "low"
spans = [(v[1], v[2]) for v in SHOTS.values() if v[0] == name]
kit.S.update(f0=min(s[0] for s in spans), f1=max(s[1] for s in spans), spans=spans, quality=q, out=out, shot=name, norender=True, ink=False, steady=True)
kit.setup()
kit.S["cam"] = H.new_camera()
kit.S["cam"].data.clip_end = 1500
bpy.context.scene.render.motion_blur_shutter = 0.5
kit.tryset(bpy.context.scene.eevee, "motion_blur_steps", 4)
for o in a[3:]:
    if o.startswith("try="):
        _, k, v = o.split("=", 2)
        kit.S[k] = tuple(float(x) for x in v.split(","))
runpy.run_path(os.path.join(HERE, f"shot_{name}.py"), init_globals={"S": kit.S})
kit.linear_keys()
if kit.S.get("watch"):  # is the one the shot is about in the picture?
    from bpy_extras.object_utils import world_to_camera_view
    sc, bad = bpy.context.scene, []
    for f in (f for s in spans for f in range(s[0], s[1] + 1, 3)):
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
print("BUILT", name, spans)
