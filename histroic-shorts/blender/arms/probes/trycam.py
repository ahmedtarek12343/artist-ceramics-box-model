# Small stills from any camera: blender -b X.blend -P trycam.py -- <outdir> "f|px,py,pz|lx,ly,lz|lens" ...
import bpy, os, sys
from mathutils import Vector
a = sys.argv[sys.argv.index("--") + 1:]
sc, cam = bpy.context.scene, bpy.context.scene.camera
cam.animation_data_clear(); cam.data.animation_data_clear(); cam.data.dof.use_dof = False
sc.render.use_motion_blur = False
sc.render.resolution_percentage = 25
os.makedirs(a[0], exist_ok=True)
for i, t in enumerate(a[1:]):
    f, p, l, lens = t.split("|")
    p, l = (Vector([float(v) for v in q.split(",")]) for q in (p, l))
    sc.frame_set(int(f))
    cam.location, cam.rotation_mode, cam.rotation_quaternion, cam.data.lens = p, "QUATERNION", (l - p).to_track_quat("-Z", "Y"), float(lens)
    sc.render.filepath = os.path.join(os.path.abspath(a[0]), f"{i:04d}.png")
    bpy.ops.render.render(write_still=True)
