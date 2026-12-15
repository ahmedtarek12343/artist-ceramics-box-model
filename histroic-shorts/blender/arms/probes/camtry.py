import bpy, math, os, sys
from mathutils import Vector
a = sys.argv[sys.argv.index("--") + 1:]
OUT, F = os.path.abspath(a[0]), int(a[1])
sc = bpy.context.scene; sc.frame_set(F)
rig = lambda n: next(o for o in bpy.data.objects if o.type == "ARMATURE" and o.name.startswith(n))
mb, lz = rig("morbius"), rig("lizard")
W = lambda r, b, t=True: r.matrix_world @ (r.pose.bones[b].tail if t else r.pose.bones[b].head)
look = (W(mb, "head", False) + W(lz, "neck")) / 2 if not os.environ.get("MBSP") else (W(mb, "chest") + W(rig("spidey"), "chest")) / 2
CNF = Vector((-0.5429, 0.2584, 0)); D = Vector((0.6508, 0.7592, 0)); Sv = Vector((-0.7592, 0.6508, 0))
cam = sc.camera; cam.animation_data_clear(); cam.data.animation_data_clear(); cam.data.dof.use_dof = False
sc.render.resolution_percentage = 34
os.makedirs(OUT, exist_ok=True)
for i, tok in enumerate(a[2:]):
    ang, dist, el, lens = (float(v) for v in tok.split(":"))
    r = math.radians(ang)
    p = look + (D * math.cos(r) + Sv * math.sin(r)) * dist + Vector((0, 0, el))
    cam.location = p; cam.rotation_mode = "QUATERNION"; cam.rotation_quaternion = (look - p).to_track_quat("-Z", "Y"); cam.data.lens = lens
    sc.render.filepath = os.path.join(OUT, f"{i:02d}-a{int(ang)}-d{dist}-e{el}-L{int(lens)}.png"); bpy.ops.render.render(write_still=True)
print("LOOK", tuple(round(v, 3) for v in look), "in d/s", round((look - CNF).dot(D), 3), round((look - CNF).dot(Sv), 3))
