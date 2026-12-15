# Where the camera can stand: every set object's box (world units), biggest first.  blender -b X.blend -P ... -- [min size]
import bpy, sys
from mathutils import Vector
m = float(sys.argv[sys.argv.index("--") + 1]) if "--" in sys.argv and sys.argv[-1] != "--" else 0.5
rows = []
for o in bpy.data.objects:
    if o.type != "MESH" or o.find_armature() or (o.parent and o.parent.type == "ARMATURE"):
        continue
    b = [o.matrix_world @ Vector(v) for v in o.bound_box]
    lo, hi = [min(p[i] for p in b) for i in range(3)], [max(p[i] for p in b) for i in range(3)]
    s = max(hi[i] - lo[i] for i in range(3))
    if s >= m:
        rows.append((s, o.name, lo, hi))
seen = set()
for s, n, lo, hi in sorted(rows, key=lambda r: -r[0]):
    print("MAP %-26s x %.1f..%.1f  y %.1f..%.1f  z %.1f..%.1f" % (n[:26], lo[0], hi[0], lo[1], hi[1], lo[2], hi[2]))
