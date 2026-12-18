# Look at one frame of a built .blend from a camera you place by hand, with things turned or moved for the look:
#   blender -b <file.blend> -P blender/hal/dbg.py -- <out dir> <frame> name:px,py,pz:lx,ly,lz:lens[:object=rx,ry,rz[,ox,oy,oz]] ...
# (object= turns a keyed object to those degrees, and shifts it, on that frame only; several views in one run)
import bpy, sys, os, math
from mathutils import Vector
a = sys.argv[sys.argv.index("--") + 1:]
out, f = os.path.abspath(a[0]), int(a[1])
sc = bpy.context.scene
cam = sc.camera
for idb in (cam, cam.data):
    idb.animation_data_clear()
for con in list(cam.constraints):
    cam.constraints.remove(con)
cam.parent = None
sc.render.use_motion_blur = False
cam.data.dof.use_dof = False
os.makedirs(out, exist_ok=True)
for v in a[2:]:
    p = v.split(":")
    name, pos, look, lens = p[0], Vector([float(x) for x in p[1].split(",")]), Vector([float(x) for x in p[2].split(",")]), float(p[3])
    sc.frame_set(f)
    for extra in p[4:]:
        on, vals = extra.split("=")
        vals = [float(x) for x in vals.split(",")]
        o = bpy.data.objects[on]
        base = o.location.copy()
        o.animation_data_clear()
        o.rotation_mode = "XYZ"
        o.rotation_euler = [math.radians(x) for x in vals[:3]]
        o.location = base + Vector(vals[3:6]) if len(vals) > 3 else base
        o.scale = (1, 1, 1)
    cam.rotation_mode = "QUATERNION"
    cam.location, cam.rotation_quaternion, cam.data.lens = pos, (look - pos).to_track_quat("-Z", "Y"), lens
    sc.render.filepath = os.path.join(out, name + ".png")
    bpy.ops.render.render(write_still=True)
