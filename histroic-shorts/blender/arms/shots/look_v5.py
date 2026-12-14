# Look test on the real sets for the owner's notes of December 14, 2026: the new Morbius (from their reference) on
# the shore, beside the masked Spider-Man for scale; Peter with the mask off in his room. One camera per frame.
#   blender -b -P blender/arms/shore.py -- shore out/arms/v4/capture.json out/arms/t3d/mattes out/arms/look5/shore low 0 5 --ph --ink --cast=blender/arms/shots/look_v5.py --norender
#   blender -b -P blender/arms/room.py  -- room  ... out/arms/look5/room low 0 5 ... (same cast script)
import math, os, sys
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "..", "lib"), os.path.join(HERE, ".."), HERE]
import kit
import cast_arms as A
from cast3d import arm, fingers, HANDS, stand, Animator
from v4common import place, rs, K, ground_z, yaw_to

sc = bpy.context.scene
kit.tryset(sc.render, "use_motion_blur", False)
cam = S["cam"]
cam.animation_data_clear()
cam.data.dof.use_dof = False
shore = "ground" in S


def key_cam(f, loc, tgt, lens):
    cam.location = loc
    cam.rotation_mode = "XYZ"
    cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = lens
    cam.keyframe_insert("location", frame=f)
    cam.keyframe_insert("rotation_euler", frame=f)
    cam.data.keyframe_insert("lens", frame=f)


if shore:
    G = S["ground"]
    mb, sp = A.Morbius(), A.SpiderMan()
    MB, SPP = (0.45, 1.5), (-0.6, 1.5)
    moods = [("angry", "grit"), ("angry", "shout"), ("neutral", None), ("angry", "grin"), ("angry", "shout"), ("wide", "open")]

    def mb_pose(f):
        P = stand(mb, MB, yaw_to(MB, (0.45, -2.0)) if f != 4 else -90, wide=1.1)
        if f in (1, 4, 5):
            for side in "LR":
                P.update(arm(side, 60, 30, 0, 50, -20))
                P.update(fingers(side, **HANDS["claw"]))
            P["spine"] = (14, 0, 0)
        else:
            for side in "LR":
                P.update(arm(side, 6, 12, 0, 14, 0))
        if f == 2:
            P["head"] = (0, -30, 0)
        return P

    def sp_pose(f):
        return stand(sp, SPP, 90)

    for ch, pose, face in ((mb, mb_pose, lambda f: mb.act(f, mood=moods[f][0], mouth=moods[f][1])), (sp, sp_pose, lambda f: sp.act(f, mood="angry"))):
        roots = {}

        def rec(f, pose=pose):
            P = pose(f)
            roots[f] = P["root"][:2]
            return P
        Animator(ch).bake(0, 5, rec, face)
        ground_z(ch, 0, 5, lambda f: roots[f], G)
    z = G(*MB)
    hz = z + 1.9 * 0.9
    key_cam(0, (0.45, -0.3, hz + 0.02), (0.45, 1.5, hz - 0.1), 50)  # head and shoulders, front
    key_cam(1, (-0.75, 0.1, hz + 0.05), (0.45, 1.5, hz - 0.12), 45)  # three-quarter, snarling
    key_cam(2, (2.3, 1.35, hz), (0.45, 1.55, hz - 0.12), 45)  # the side: the collar stays below the crown
    key_cam(3, (1.4, 3.4, hz + 0.2), (0.45, 1.5, hz - 0.15), 40)  # from behind: hair over the collar
    key_cam(4, (-0.1, -1.6, 1.2 + z), (-0.05, 1.5, 0.95 + z), 30)  # both, full length, Morbius facing Spider-Man
    key_cam(5, (0.4, 0.2, hz - 0.15), (0.45, 1.5, hz + 0.02), 32)  # low, close, the claws up
else:
    sp = A.SpiderMan(unmasked=True)
    place([sp], 0.0)
    SPB = (0.75, 0.8)
    AT = rs(SPB)
    moods = [("neutral", None), ("happy", None), ("wide", "o"), ("angry", "grit"), ("sad", None), ("neutral", "o")]

    def pose(f):
        P = stand(sp, AT, 180)
        for tag in ("2", "3"):
            for side in "LR":
                P.update(arm(side, 20, 30, 0, 40, 0, tag=tag))
        if f == 5:
            P.update(arm("R", 60, 4, -24, 132, 24))
            P["head"] = (-14, 0, 0)
        return P
    Animator(sp).bake(0, 5, pose, lambda f: sp.act(f, mood=moods[f][0], mouth=moods[f][1]))
    hz = 1.85 * 0.9 * K
    hx, hy = SPB
    key_cam(0, (hx, hy + 2.6, hz), (hx, hy, hz - 0.15), 50)
    key_cam(1, (hx + 1.6, hy + 2.0, hz + 0.1), (hx, hy, hz - 0.15), 45)
    key_cam(2, (hx - 1.7, hy + 1.9, hz), (hx, hy, hz - 0.15), 45)
    key_cam(3, (hx + 2.4, hy, hz), (hx, hy, hz - 0.15), 45)
    key_cam(4, (hx, hy + 3.1, hz - 0.3), (hx, hy, hz - 1.0), 26)
    key_cam(5, (hx + 2.0, hy + 1.6, hz), (hx, hy, hz - 0.2), 40)
for fc_owner in (cam, cam.data):
    ad = fc_owner.animation_data
    for fc in kit.fcurves(ad.action):
        for kp in fc.keyframe_points:
            kp.interpolation = "CONSTANT"
