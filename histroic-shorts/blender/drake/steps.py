# When Nathan's boots land, for the sound: blender -b <set.blend> -P blender/drake/steps.py -- <from-to,from-to>
# A landing = a boot that was up (4 cm or more over where it stands next) comes to rest.
import sys
import bpy
sc = bpy.context.scene
rig = next(o for o in bpy.data.objects if o.type == "ARMATURE" and any(b.name.startswith("foot_ik") for b in o.pose.bones) and "drake" in o.name.lower())
for r in sys.argv[sys.argv.index("--") + 1].split(","):
    a, b = map(int, r.split("-"))
    z = {"L": [], "R": []}
    for f in range(a, b + 1):
        sc.frame_set(f)
        for s in z:
            z[s].append((rig.matrix_world @ rig.pose.bones[f"foot_ik.{s}"].head).z)
    out = set()
    for s, v in z.items():
        up = 0.0
        for i in range(1, len(v) - 1):
            up = max(up, v[i - 1] - v[i + 1])
            if v[i - 1] - v[i] > 0.008 and v[i] - v[i + 1] < 0.004 and max(v[max(0, i - 8):i]) - v[i] > 0.04:
                out.add((a + i, s))
    print("STEPS", rig.name, r, sorted(out))
