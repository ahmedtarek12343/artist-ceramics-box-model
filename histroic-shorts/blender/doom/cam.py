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


# The owner on Doom preview v2, with a reference Short: "our camera movements and transitions are so harsh". In the reference every move
# is a push in or a pull out with its subject in the middle of the picture the whole way, and every picture on the way can be read.
SMOOTH = 3     # frames each side a baked move is averaged over: rounds the corner where a move starts and where it lands
STRETCH = 7    # frames a move starts sooner and lands later (taken out of the holds; never out of a take's first and last framing)
AIM = 1.6      # the camera turns to its next subject this much sooner than it gets there: the subject is in the middle before it lands
SHUTTER = 0.3  # how long the shutter is open: at 0.6 a travelling camera smeared the whole picture


class Whip:
    """Film one take: a list of framings F in order. shakes: [(frame, strength)], each dies away in twelve frames."""

    def __init__(self, cam, take, fstop=4.0, shakes=()):
        self.cam, self.fstop, self.shakes = cam, fstop, shakes
        take = [dict(k, a0=k["a"]) for k in take]
        for i, k in enumerate(take):
            s = min(STRETCH, (k["b"] - k["a"]) // 6)  # (a hold stays at least two thirds of what it was)
            if 0 < i < len(take) - 1:  # (the take's first and last framing belong to the joins with its neighbours)
                k["a"], k["b"] = k["a"] + s, k["b"] - s
        self.t = take
        for p, q in zip(take, take[1:]):
            assert p["a"] <= p["b"] < q["a"] <= q["b"], ("framings out of order", p["a"], p["b"], q["a"], q["b"])

    @staticmethod
    def pt(k, key, vel, f):
        return Vector(k[key](f)) if callable(k[key]) else Vector(k[key]) + k[vel] * (f - k.get("a0", k["a"]))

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
        u = (f - t[k]["b"]) / (t[k + 1]["a"] - t[k]["b"])
        w = smoother(u)
        p = A_[0].lerp(B_[0], w) + t[k + 1]["via"] * math.sin(math.pi * w)
        q = A_[1].slerp(B_[1], w)
        if AIM or t[k + 1]["keep"]:  # it looks AT something all the way: from the old subject across to the new one, which it reaches first
            da, db = ((self.pt(s, "look", "lvel", f) - p).normalized() for s in t[k:k + 2])  # (by direction: one of the two may be the moon)
            q = da.slerp(db, smoother(u * AIM) if AIM else min(1.0, 2 * w)).to_track_quat("-Z", "Y")
        return p, q, A_[2] * (B_[2] / A_[2]) ** w, A_[3] + (B_[3] - A_[3]) * w  # (the lens by its ratio: a zoom that looks even)

    def bake(self, a, b):
        cam, cd = self.cam, self.cam.data
        cd.dof.use_dof, cd.dof.aperture_fstop = True, self.fstop
        cam.rotation_mode = "QUATERNION"
        sc = bpy.context.scene
        kit.tryset(sc.eevee, "motion_blur_max", 160)  # (the default, 32 pixels, cuts a fast move's blur short)
        kit.tryset(sc.eevee, "motion_blur_steps", 6)
        sc.render.use_motion_blur, sc.render.motion_blur_shutter = True, SHUTTER
        last, far = None, 0.0
        fr = list(range(a - 1, b + 2))
        raw = [self.at(f) for f in fr]
        for i in range(1, len(raw)):
            if raw[i - 1][1].dot(raw[i][1]) < 0:
                raw[i][1].negate()
        if SMOOTH:  # a weighted mean over the frames around: a hold stays where it is, a start and a landing lose their corner
            from mathutils import Quaternion
            out = []
            for i in range(len(raw)):
                P, Q, ln, dd, W_ = Vector(), [0.0] * 4, 0.0, 0.0, 0.0
                for j in range(-SMOOTH, SMOOTH + 1):
                    w, r = SMOOTH + 1 - abs(j), raw[min(len(raw) - 1, max(0, i + j))]
                    P, ln, dd, W_ = P + r[0] * w, ln + r[2] * w, dd + r[3] * w, W_ + w
                    Q = [x + y * w for x, y in zip(Q, r[1])]
                out.append((P / W_, Quaternion(Q).normalized(), ln / W_, dd / W_))
            raw = out
        for f, (p, q, lens, d) in zip(fr, raw):
            p, q = p.copy(), q.copy()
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
    STRETCH = 4
    w = Whip(None, [F(0, 10, (0, 0, 0), (0, 5, 0)), F(20, 60, (4, 0, 0), (4, 5, 0)), F(70, 80, (8, 0, 0), (8, 5, 0))])
    assert (w.t[0]["b"], w.t[1]["a"], w.t[1]["b"], w.t[2]["a"]) == (10, 24, 56, 70), "the ends of a take must stay where they are"
    print("CAM OK")
