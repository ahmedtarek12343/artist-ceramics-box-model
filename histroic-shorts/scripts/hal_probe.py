# Try camera framings on a built Hal set without rebuilding it: one still per spec, the built camera replaced.
#   blender -b out/hal/v6/<set>.blend -P scripts/hal_probe.py -- <out dir> name:frame:px,py,pz:lx,ly,lz:lens ... (full=1 in front: full size, for a thumbnail)
# A spec that starts with "c" gives crater coordinates (metres down the road, metres to its left, height).
import os, sys
import bpy
from mathutils import Vector
a = sys.argv[sys.argv.index("--") + 1:]
sys.path[:0] = [os.path.join(os.getcwd(), "blender", "hal"), os.path.join(os.getcwd(), "blender", "lib")]
sc, cam = bpy.context.scene, bpy.context.scene.camera
for idb in (cam, cam.data):
    idb.animation_data_clear()
cam.parent, cam.rotation_mode, cam.data.dof.use_dof = None, "QUATERNION", False
for con in list(cam.constraints):
    cam.constraints.remove(con)
sc.render.use_motion_blur = False
if "full=1" in a:
    a.remove("full=1")
    sc.render.resolution_percentage, sc.eevee.taa_render_samples, sc.eevee.volumetric_tile_size = 100, 64, "4"
for spec in a[1:]:
    name, f, p, l, lens = spec.split(":")
    p, l = (Vector(float(v) for v in s.split(",")) for s in (p, l))
    if name.startswith("c"):
        import coast as K
        p, l = (K.on(v.x, v.y) + Vector((0, 0, v.z)) for v in (p, l))
    sc.frame_set(int(f))
    cam.location, cam.rotation_quaternion, cam.data.lens = p, (l - p).to_track_quat("-Z", "Y"), float(lens)
    sc.render.filepath = os.path.join(os.path.abspath(a[0]), name + ".png")
    bpy.ops.render.render(write_still=True)
