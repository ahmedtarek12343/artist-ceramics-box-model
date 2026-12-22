# The Doom Short, the way out of the hook (take A is hook.py, kept as the owner saw it): over its last frames the camera goes up off
# Thanos on the floor into the night sky, and take B's camera comes down out of the dark onto the two Earths. Only these frames are new.
#   blender -b <hook folder>/hook.blend -P blender/doom/take_hook_out.py -- <out folder>     (writes <out folder>/fr/####.png for them)
import json
import math
import os
import sys

import bpy
from mathutils import Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
out = os.path.abspath(sys.argv[sys.argv.index("--") + 1])
C = json.load(open(os.path.join(HERE, "..", "..", "src", "data", "doomfeats.timeline.json")))["cues"]
JOIN = 4
A, B = C["then"] - 2 * JOIN, C["then"] + JOIN
sc = bpy.context.scene
cam = sc.camera
sc.frame_set(A)
M0 = cam.matrix_world.copy()
ease = lambda t: (lambda u: u * u * (3 - 2 * u))(min(max(t, 0.0), 1.0))
cam.animation_data_clear()
cam.rotation_mode = "QUATERNION"
for f in range(A - 1, B + 3):
    M = M0 @ Matrix.Rotation(math.radians(78) * ease((f - A) / (B - A)) ** 1.6, 4, "X")  # (about its own cross axis: the picture goes up)
    cam.matrix_world = M
    cam.keyframe_insert("location", frame=f)
    cam.keyframe_insert("rotation_quaternion", frame=f)
sc.frame_start, sc.frame_end = A, B
sc.render.filepath = os.path.join(out, "fr", "")
bpy.ops.render.render(animation=True)
print("HOOK OUT", A, B)
