# Write down, every frame, where a built set's camera is and where everybody's head, chest and feet are.
#   blender -b X.blend -P blender/arms/probes/cam_dump.py -- out.json f0-f1 [f0-f1 ...]
# {frame: {"cam": [x y z, qw qx qy qz, lens, focus], "who": {name: [head, chest, feet]}}}   (scripts/arms_cam.py reads it)
import json, sys
import bpy
sc, argv = bpy.context.scene, sys.argv[sys.argv.index("--") + 1:]
cam, out = sc.camera, {}
rigs = [o for o in bpy.data.objects if o.type == "ARMATURE" and "head" in o.pose.bones]
r = lambda v: [round(float(x), 5) for x in v]
for a in argv[1:]:
    f0, f1 = map(int, a.split("-"))
    for f in range(f0, f1 + 1):
        sc.frame_set(f)
        M = cam.matrix_world
        who = {}
        for o in rigs:
            if o.matrix_world.to_scale().x > 0.01 and not o.hide_render:
                B = o.pose.bones
                who[o.name] = [r(o.matrix_world @ B["head"].tail), r(o.matrix_world @ B["chest"].head), r(o.matrix_world.translation)]
        out[f] = dict(cam=r([*M.translation, *M.to_quaternion(), cam.data.lens, cam.data.dof.focus_distance]), who=who)
json.dump(dict(sensor=cam.data.sensor_height if cam.data.sensor_fit == "VERTICAL" else cam.data.sensor_width, fit=cam.data.sensor_fit, res=[sc.render.resolution_x, sc.render.resolution_y], frames=out), open(argv[0], "w"))
print("DUMP", argv[0], len(out), cam.data.sensor_fit, cam.data.sensor_width, cam.data.sensor_height)
