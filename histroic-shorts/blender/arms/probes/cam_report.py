# How hard the camera works, every frame: what the viewer feels, not metres.
#   blender -b X.blend -P blender/arms/probes/cam_report.py -- f0-f1 [f0-f1 ...]
# slide: how far a point at the focus distance moves across the frame, in % of the frame's height
# swing: the same for the far background (pure rotation)      grow: how much bigger or smaller it gets, in %
# jolt:  the change of slide from one frame to the next (a camera that starts, stops or turns suddenly)
import math, sys
import bpy
from mathutils import Vector
sc = bpy.context.scene
cam = sc.camera
rows = []


def at(f):
    sc.frame_set(f)
    M = cam.matrix_world.copy()
    return M, cam.data.lens, cam.data.dof.focus_distance


def proj(M, lens, p):
    q = M.inverted() @ p
    return Vector((q.x, q.y)) / -q.z * lens / cam.data.sensor_height, -q.z


for a in sys.argv[sys.argv.index("--") + 1:]:
    f0, f1 = map(int, a.split("-"))
    out, last = [], None
    for f in range(f0, f1):
        (M0, l0, d0), (M1, l1, _) = at(f), at(f + 1)
        near, far = M0 @ Vector((0, 0, -d0)), M0 @ Vector((0, 0, -1e4))
        (a0, z0), (a1, z1) = proj(M0, l0, near), proj(M1, l1, near)
        b0, b1 = proj(M0, l0, far)[0], proj(M1, l1, far)[0]
        v = a1 - a0
        out.append((f, 100 * v.length, 100 * (b1 - b0).length, 100 * abs(math.log((l1 / z1) / (l0 / z0))), 100 * (v - last).length if last else 0.0))
        last = v
    for i, n in enumerate(("slide", "swing", "grow", "jolt"), 1):
        xs = sorted(r[i] for r in out)
        top = max(out, key=lambda r: r[i])
        print(f"CAM {a} {n}: median {xs[len(xs) // 2]:.2f}  95% {xs[int(len(xs) * .95)]:.2f}  worst {top[i]:.2f} at {top[0]}")
    print("CAMFAST " + a + " " + " ".join(f"{r[0]}:{r[1]:.1f}/{r[2]:.1f}/{r[3]:.1f}" for r in out if r[1] > 1.5 or r[3] > 2.5)[:1500])
