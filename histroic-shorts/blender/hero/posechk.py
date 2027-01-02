# The check that act.py and Blender agree: one pose is solved, put on the rig, and every joint is compared with where Blender puts it.
#   blender -b --factory-startup assets/hero/spidey.blend -P blender/hero/posechk.py      (run from histroic-shorts; it must print "pose ok")
import bpy, sys, numpy as np
sys.path.insert(0, "blender/hero"); import act
from act import X, Y, Z
from mathutils import Matrix
rig = bpy.data.objects["rig"]; bones = {}
def walk(b): bones[b.name] = (b.parent.name if b.parent else None, tuple(b.head_local), tuple(b.tail_local), np.array(b.matrix_local.to_3x3())); [walk(c) for c in b.children]
[walk(b) for b in rig.data.bones if not b.parent]; body = act.Body(bones)
print("modes", {pb.rotation_mode for pb in rig.pose.bones}, "inherit", {b.name for b in rig.data.bones if not b.use_inherit_rotation}, "local loc", {b.use_local_location for b in rig.data.bones}, "cons", [(pb.name, [c.type for c in pb.constraints]) for pb in rig.pose.bones if pb.constraints])
P = dict(bend=10, twist=15, side=0, look=-Y, legL=(70, 10, 95, 20), legR=(-20, 5, 40, 30), armR=dict(at=np.array((-0.25, -0.05, 1.98)), pole=np.array((-0.9, -0.2, -0.3)), fist=1), armL=dict(at=np.array((0.55, 0.25, 1.15)), pole=np.array((0.5, 0.7, 0.3))))
D, pos = body.solve(P); loc = body.local(D)
for n, m in loc.items(): rig.pose.bones[n].rotation_mode = "QUATERNION"; rig.pose.bones[n].rotation_quaternion = Matrix(m.tolist()).to_quaternion()
bpy.context.view_layer.update(); worst = 0
for n in ("Spine2", "Head", "RightArm", "RightForeArm", "RightHand", "RightHandIndex3", "LeftForeArm", "LeftHand", "LeftLeg", "LeftFoot", "RightFoot", "LeftToeBase"):
    a = np.array(rig.pose.bones[n].head); e = np.linalg.norm(a - pos[n]); worst = max(worst, e); print(f"{n:16s} blender {a.round(3)} mine {pos[n].round(3)} off {e:.4f}")
assert worst < 1e-4, worst; print("pose ok: my joints are Blender's joints, worst", worst)
