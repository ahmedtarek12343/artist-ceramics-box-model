# One rig for the camera (premium-bible.md, sections 4 and 5): a framing LANDS, holds one thing with a slow drift, and the camera
# travels to the next along the place, eased at both ends. Every move has a start, an end, a target, a length and an easing.
# The same "land, hold, whip" the Pompeii Short used (pompeii/pcommon.py), without that film's imports.
import math
import os
import random
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
import kit


def smoother(t):
    t = min(1.0, max(0.0, t))
    return t * t * t * (t * (6 * t - 15) + 10)


def F(a, b, pos, look_, lens=24, vel=(0, 0, 0), lvel=(0, 0, 0), via=(0, 0, 0), foc=None, roll=0.0, keep=False):
    """One framing: it lands on frame a and leaves on frame b. pos and look: a point, or fn(f) to ride something; vel and lvel: the slow
    drift while it holds (metres a frame); via: how the move INTO it bows on its way; foc: what is sharp; keep: the move INTO it goes on
    looking from the old thing to the new one (going round somebody), instead of turning by the short way."""
    return dict(a=a, b=b, pos=pos, look=look_, lens=lens, vel=Vector(vel), lvel=Vector(lvel), via=Vector(via), foc=foc, roll=roll, keep=keep)


class Whip:
    """Film one take: a list of framings F in order. shakes: [(frame, strength)], each dies away in twelve frames."""

    def __init__(self, cam, take, fstop=4.0, shakes=()):
        self.cam, self.t, self.fstop, self.shakes = cam, take, fstop, shakes
        for p, q in zip(take, take[1:]):
            assert p["a"] <= p["b"] < q["a"] <= q["b"], ("framings out of order", p["a"], p["b"], q["a"], q["b"])

    @staticmethod
    def pt(k, key, vel, f):
        return Vector(k[key](f)) if callable(k[key]) else Vector(k[key]) + k[vel] * (f - k["a"])

    def one(self, k, f):
        p, l = self.pt(k, "pos", "vel", f), self.pt(k, "look", "lvel", f)
        foc = Vector(k["foc"](f)) if callable(k["foc"]) else Vector(k["foc"]) if k["foc"] is not None else l
        q = (l - p).to_track_quat("-Z", "Y") @ Matrix.Rotation(math.radians(k["roll"]), 3, "Z").to_quaternion()
        return p, q, k["lens"], max(0.4, (foc - p).length)

    def at(self, f):
        t = self.t
        k = max([i for i, q in enumerate(t) if q["a"] <= f] or [0])
        A_ = self.one(t[k], f)
        if f <= t[k]["b"] or k + 1 == len(t):
            return A_
        B_ = self.one(t[k + 1], f)
        w = smoother((f - t[k]["b"]) / (t[k + 1]["a"] - t[k]["b"]))
        p = A_[0].lerp(B_[0], w) + t[k + 1]["via"] * math.sin(math.pi * w)
        q = A_[1].slerp(B_[1], w)
        if t[k + 1]["keep"]:
            la, lb = (self.pt(s, "look", "lvel", f) for s in t[k:k + 2])
            q = (la.lerp(lb, min(1.0, 2 * w)) - p).to_track_quat("-Z", "Y")
        return p, q, A_[2] + (B_[2] - A_[2]) * w, A_[3] + (B_[3] - A_[3]) * w

    def bake(self, a, b):
        cam, cd = self.cam, self.cam.data
        cd.dof.use_dof, cd.dof.aperture_fstop = True, self.fstop
        cam.rotation_mode = "QUATERNION"
        sc = bpy.context.scene
        kit.tryset(sc.eevee, "motion_blur_max", 160)  # (the default, 32 pixels, cuts a fast move's blur short)
        kit.tryset(sc.eevee, "motion_blur_steps", 6)
        sc.render.use_motion_blur, sc.render.motion_blur_shutter = True, 0.6
        last, far = None, 0.0
        for f in range(a - 1, b + 2):
            p, q, lens, d = self.at(f)
            for f0, amp in self.shakes:
                if 0 <= f - f0 < 12:
                    k = amp * (1 - (f - f0) / 12) ** 2
                    R = random.Random(f"shake{f0}/{f}")
                    q = q @ Matrix.Rotation(math.radians(k * (R.random() - 0.5) * 2), 3, "X").to_quaternion() @ Matrix.Rotation(math.radians(k * (R.random() - 0.5) * 2), 3, "Y").to_quaternion()
            if last is not None:
                if last[1].dot(q) < 0:
                    q.negate()
                far = max(far, (p - last[0]).length)
            last = (p.copy(), q.copy())
            cam.location, cam.rotation_quaternion, cd.lens, cd.dof.focus_distance = p, q, lens, d
            for idb, k in ((cam, "location"), (cam, "rotation_quaternion"), (cd, "lens"), (cd, "dof.focus_distance")):
                idb.keyframe_insert(k, frame=f)
        print("CAMERA fastest", round(far, 3), "m a frame")


if __name__ == "__main__":  # the one check: it holds where it landed, and a move starts and ends without a jump
    w = Whip(None, [F(0, 10, (0, 0, 0), (0, 5, 0), 30, vel=(0.01, 0, 0)), F(20, 30, (4, 0, 0), (4, 5, 0), 50)])
    assert (w.at(5)[0] - Vector((0.05, 0, 0))).length < 1e-6 and w.at(25)[2] == 50
    assert (w.at(11)[0] - w.at(10)[0]).length < 0.06 and (w.at(20)[0] - w.at(19)[0]).length < 0.06, "a jump at the end of a move"
    print("CAM OK")
