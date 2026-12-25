# The people Doom deals with in the Doom Short, in the new look (premium-bible.md): our own fan-made toy models, sculpted and
# painted like Doom and Thanos (cast_doom.py) and hung on the same rig. Four people who are told apart at a glance:
# Sue Storm: small, a blonde bob, big eyes with lashes, the blue suit with a 4.
# Johnny Storm: her brother, taller, a square jaw, short blond hair that stands up; he can burn (torch()).
# Cyclops: a blue cowl over his whole head, a gold visor with one red slit, yellow gloves, boots and trunks.
# Doctor Strange: the tallest and thinnest, black hair gone grey at the temples, a moustache and a goatee, a red cloak with a
# collar that stands up behind his head, a gold amulet.
# Every head is sculpted on one neck (Z0, the head of looktest/cast.py) and then set on its own body at its own size.
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "looktest"), os.path.join(HERE, "..", "lib")]
import mats
import sculpt as s
from cast import around, bar, eye, fingers, hang, keys, put, turned
from cast3d import Char
from cast_doom import drape, sway

Z0, C0 = 1.095, Vector((0, 0.018, 1.360))  # the neck and the middle of the skull the faces are sculpted on
EX, EZ, EY = 0.053, 1.300, -0.097


def face_clay(jaw=1.0, chin=1.0, nose=1.0, brow=0.0, er=0.034, lips=1.0, neck=1.0, eye=None, cheek=1.0, slit=0.0032):
    """eye: (half its width, half its height, degrees its outer corner is higher) of an eye's opening, when it is not the whole round of
    the eyeball (the owner, December 25, 2026, on round eyes: "the faces are kinda weird ... more natural"). cheek: how full the cheeks
    are. slit: half the height of the line between the lips."""
    rz = 0.016 if eye else 0.0  # (the ridge the brows sit on comes down with them)
    skull = s.add(0.09, s.ell((0, 0.012, 1.352), (0.136, 0.143, 0.140)), s.ell((0, -0.022, 1.250), (0.108 * jaw, 0.112, 0.098)))
    f = s.add(0.035, skull, s.ell((0, -0.092, 1.178 - 0.006 * (chin - 1)), (0.038 * chin, 0.032, 0.026 * chin)), s.mir(s.ell((0.062, -0.088, 1.238), (0.040 * cheek, 0.034 * cheek, 0.032 * cheek))))
    f = s.add(0.022, f, s.cap((0, -0.128, 1.288), (0, -0.147 - 0.014 * (nose - 1), 1.254), 0.009 * nose, 0.0155 * nose), s.mir(s.ell((0.013 * nose, -0.138, 1.249), (0.010, 0.012, 0.009))),
              s.mir(s.cap((0.022, -0.128 - 0.008 * brow, 1.342 - rz - 0.004 * brow), (0.085, -0.108 - 0.006 * brow, 1.346 - rz - 0.004 * brow), 0.010 + 0.005 * brow, 0.006 + 0.004 * brow)))
    f = s.cut(0.007, f, s.mir(s.ell((EX, -0.128, EZ), (eye[0], 0.026, eye[1]), (0, -eye[2], 0)))) if eye else s.cut(0.018, f, s.mir(s.ell((EX, -0.128, EZ), (er + 0.003, 0.026, er - 0.005))))
    f = s.add(0.012, f, s.cap((-0.022, -0.124, 1.214), (0.022, -0.124, 1.214), 0.0095 * lips), s.cap((-0.016, -0.121, 1.200), (0.016, -0.121, 1.200), 0.0100 * lips))
    f = s.cut(0.004, f, s.ell((0, -0.125, 1.2075), (0.036, 0.034, slit)))
    ear = s.cut(0.008, s.ell((0.138, 0.012, 1.278), (0.013, 0.028, 0.038), (0, 12, -18)), s.ell((0.149, 0.004, 1.280), (0.010, 0.017, 0.026)))
    return s.add(0.012, f, s.mir(ear), s.cap((0, 0.006, 1.12), (0, 0.012, 1.20), 0.045 * neck, 0.044 * neck))  # (it ends ON the head's joint, 1.12 here, so its round end turns in place: lower, it swung out through the back of the collar when he bowed)


def locks(rng, flow, length, w=0.0125, n=150, lift=0.006, keep=None):
    """Locks of hair laid over the skull from the crown: flow(d) is the way a lock at the direction d runs, length(d) how long."""
    out = []
    for i in range(n):
        th, up = i * 2.39996, 0.02 + 0.96 * (i + 0.5) / n
        q = math.asin(up)
        d = Vector((math.sin(th) * math.cos(q), -math.cos(th) * math.cos(q), math.sin(q)))
        if (d.y < -0.25 and d.z < 0.60 or d.z < 0.30 and d.y < 0.15) if keep is None else not keep(d):  # the face, and the ears
            continue
        p = C0 + Vector((d.x * 0.140, d.y * 0.144, d.z * 0.139))
        fl = Vector(flow(d))
        fl = (fl - d * fl.dot(d)).normalized()
        ln, lf = length(d) * (0.8 + 0.4 * rng.random()), lift * (1 + 1.5 * rng.random())
        out.append(s.lock(p - fl * 0.02 - d * 0.004, p + fl * ln * 0.5 + d * lf * 1.6, p + fl * ln * 1.1 - d * (ln * ln * 2.4) + d * lf, w * (1 + 0.3 * rng.random())))
    return out


CAP = s.cut(0.012, s.ell((0, 0.018, 1.360), (0.147, 0.150, 0.146)), s.box((0, -0.16, 1.255), (0.115, 0.13, 0.130), 0.05), s.half((0, -0.25, 1.0), 1.232))  # hair close to the skull, off the face
STRANDS = lambda x, y, z: 0.0011 * np.sin(240 * (x * 0.55 - y * 0.35 + 0.5 * z) + 3 * np.sin(38 * z)) * s.bump(z, 1.16, 1.30)


def loft(rows):
    """A trunk from its cross-sections, the way a body is measured: rows = [(z, half the width, half the depth, how far back its
    middle is), ...] from the bottom up, rounded off between them. f.at(z) gives the section at z."""
    Z, A, B, C = (np.array(v, float) for v in zip(*rows))
    zz = np.linspace(Z[0], Z[-1], 160)
    ker = np.hanning(15) / np.hanning(15).sum()
    A, B, C = (np.convolve(np.pad(np.interp(zz, Z, v), 7, mode="edge"), ker, "valid") for v in (A, B, C))

    def f(x, y, z):
        a, b = np.interp(z, zz, A), np.interp(z, zz, B)
        side = (np.sqrt((x / a) ** 2 + ((y - np.interp(z, zz, C)) / b) ** 2) - 1) * np.minimum(a, b) * 0.85
        e = np.maximum(zz[0] - z, z - zz[-1])
        return np.minimum(np.maximum(side, e), 0) + np.sqrt(np.maximum(side, 0) ** 2 + np.maximum(e, 0) ** 2)
    f.at = lambda z: tuple(float(np.interp(z, zz, v)) for v in (A, B, C))
    return f


# the trunk from the crotch (u = -0.16) to the foot of the neck (u = 0.96), u = 0 at the hip bone and 1 at the neck bone; metres on a
# figure of 1.80 m. Measured off the owner's reference figure (out/ref/body-structure-ref.png): the hips as wide as the chest, the
# waist a sixth narrower, the shoulders (with the arms on) half as wide again as the waist.
MAN = ((-0.16, 0.120, 0.090, 0.012), (-0.07, 0.140, 0.106, 0.012), (0.02, 0.141, 0.106, 0.008), (0.18, 0.142, 0.101, 0.003), (0.33, 0.141, 0.097, 0.0),
       (0.48, 0.152, 0.106, -0.004), (0.62, 0.168, 0.117, -0.008), (0.76, 0.172, 0.116, -0.004), (0.88, 0.150, 0.098, 0.004), (0.96, 0.110, 0.078, 0.010))
WOMAN = ((-0.16, 0.118, 0.088, 0.012), (-0.07, 0.138, 0.104, 0.014), (0.02, 0.139, 0.102, 0.010), (0.20, 0.128, 0.092, 0.003), (0.38, 0.112, 0.082, 0.0),
         (0.52, 0.122, 0.090, -0.004), (0.66, 0.136, 0.100, -0.006), (0.78, 0.138, 0.097, -0.002), (0.88, 0.122, 0.084, 0.004), (0.96, 0.090, 0.066, 0.010))
#        the round of the shoulder, under the joint   upper arm: top, biceps, elbow   forearm: elbow, its belly, above the wrist, wrist   thigh: hip, middle, above the knee, knee   shin: knee, calf, below it, ankle
LIMBS = {False: ((0.046, 0.056, 0.070), (0.050, 0.049, 0.039), (0.039, 0.044, 0.035, 0.029), (0.054, 0.070, 0.058, 0.053), (0.055, 0.057, 0.043, 0.036)),
         True: ((0.035, 0.042, 0.054), (0.038, 0.037, 0.031), (0.031, 0.033, 0.027, 0.022), (0.054, 0.068, 0.052, 0.047), (0.047, 0.047, 0.035, 0.029))}


def bind(ch, o, W):
    """One piece of body that bends: W = {bone: its share of every point}. Bends keep their thickness (a knee does not go flat)."""
    tot = sum(W.values())
    for b, wv in W.items():
        g, wv = o.vertex_groups.new(name=b), wv / tot
        ch.rig.ob.data.bones[b].use_deform = True
        for i in np.nonzero(wv > 0.002)[0]:
            g.add([int(i)], float(wv[i]), "REPLACE")
    m = o.modifiers.new("rig", "ARMATURE")
    m.object, m.use_deform_preserve_volume = ch.rig.ob, True
    o.modifiers.move(len(o.modifiers) - 1, 0)
    o.parent = ch.rig.ob
    ch.rig.parts.append(o)
    return o


class Person(Char):
    """A rigged body with a sculpted head: head pieces are sculpted at the head's own size (Z0 space) and set on the neck k times as big."""

    def __init__(self, name, H, heads=7.2, female=False, **spec):
        """heads: how many of his own heads tall he is (the reference figure is nearly 8; ours keep a slightly bigger head for the face)."""
        k = H / (heads * 0.342)
        super().__init__(name, dict(dict(H=H, head_h=0.397 * k / H - 0.01, shoulders=0.225, hips=0.10, hip=0.53, upperarm=0.165, forearm=0.148, hand_k=1.4), **spec))
        self.k, self.F, self.lift = k, female, 0.02 * H  # (lift: the neck he has between his shoulders and his chin, as on the reference figure)
        self.HM = Matrix.Translation((0, 0, self.neck_z + self.lift)) @ Matrix.Scale(k, 4) @ Matrix.Translation((0, 0, -Z0))

    def hp(self, p):
        return tuple(self.HM @ Vector(p))

    def headpiece(self, nm, f, lo, hi, vox, m, mask=None, to=None, **kw):
        o = s.mesh(f"{self.name}-{nm}", f, lo, hi, vox, m, mask, **kw)
        if nm == "head":
            keys(o, 1.2075)
        o.data.transform(self.HM, shape_keys=True)
        o.data.update()
        if to is None:
            self.rig.attach(o, "head")
        else:
            hang(o, to)
        return o

    def head(self, skin, er=0.034, iris=("#3F6B4A", "#8FB46A"), brow_m=None, brow_w=0.0068, brow_dz=0.0, lash=None, lip=0.75, eyes=True, mask=None, lid_open=0.0, **clay):
        def blush(x, y, z):
            v = 0.30 * np.exp(-((np.abs(x) - 0.068) / 0.028) ** 2 - ((z - 1.238) / 0.022) ** 2) + lip * np.exp(-(x / 0.026) ** 4 - ((z - 1.2075) / 0.0095) ** 4)
            v = v + 0.4 * (np.abs(x) > 0.128) * np.exp(-((z - 1.278) / 0.04) ** 2)
            return np.where(y < 0.05, np.clip(v, 0, 1), 0)
        clay.setdefault("neck", (0.040 if self.F else 0.050) * self.H / 1.8 / (0.0445 * self.k))  # a neck as thick as a person's, whatever the size of the head
        hd = self.headpiece("head", face_clay(er=er, **clay), (-0.18, -0.19, 0.90), (0.18, 0.18, 1.52), 0.0028, skin, mask or blush, deep=(0.006, 0.015, 0.035), keep=0.2)
        self.head_obj, self.head_z0, self.head_h, self.head_r = hd, self.hp((0, 0, 1.15))[2], 0.35 * self.k, 0.14 * self.k
        self.headpiece("mouth-in", s.ell((0, -0.080, 1.200), (0.040, 0.026, 0.024)), (-0.05, -0.12, 1.165), (0.05, -0.04, 1.235), 0.003, mats.paint("mouth", "#3A0F18", rough=0.4, bump=0))
        self.headpiece("teeth", s.both(0.003, s.shell(s.ell((0, -0.076, 1.214), (0.034, 0.033, 0.03)), 0.003), s.box((0, -0.095, 1.2145), (0.03, 0.03, 0.006), 0.002)),
                       (-0.045, -0.13, 1.20), (0.045, -0.04, 1.23), 0.0018, mats.paint("teeth", "#F4EBDD", rough=0.3, bump=0, grain=0.02))
        if not eyes:
            return hd
        q = er / 0.034
        for sd, sx in (("L", 1), ("R", -1)):
            at = (sx * EX, EY, EZ)
            eye(self, f"eye.{sd}", self.hp(at), er * self.k, iris)
            e = self.feature(f"lid.{sd}", self.hp(at))
            e.rotation_euler.x += math.radians(-lid_open)
            for nm, lid, m in (("lid", s.both(0.003, s.shell(s.ell(at, er + 0.0035), 0.0028), s.half((sx * -0.10, 0.34, -1.0), -EZ + 0.34 * EY - 0.10 * EX - 0.030 * q)), skin),
                               ("lash", s.both(0.001, s.shell(s.ell(at, er + 0.0050), 0.0024), s.half((sx * -0.10, 0.34, -1.0), -EZ + 0.34 * EY - 0.10 * EX - 0.0295 * q), s.half((sx * 0.10, -0.34, 1.0), EZ - 0.34 * EY + 0.10 * EX + 0.0335 * q)), lash)):
                if m is not None:
                    self.headpiece(f"{nm}.{sd}", lid, tuple(v - 0.05 for v in at), tuple(v + 0.05 for v in at), 0.0018, m, to=e)
            b = self.feature(f"brow.{sd}", self.hp((sx * 0.054, -0.13, 1.352 + brow_dz)))
            self.headpiece(f"brow.{sd}", s.lock((sx * 0.020, -0.139, 1.346 + brow_dz), (sx * 0.056, -0.142, 1.364 + brow_dz), (sx * 0.090, -0.110, 1.349 + brow_dz), brow_w),
                           (min(0, sx * 0.12), -0.17, 1.32 + brow_dz), (max(0, sx * 0.12), -0.08, 1.39 + brow_dz), 0.002, brow_m, to=b)
        return hd

    def body(self, suit, glove, boot, legs=False, trunks=None, build=1.0, mask=None, cuffs=True, trousers=False):
        """The body under the suit, built like a person (the owner, December 22, 2026, with a reference figure: "i wan the strucutre
        like that bro cause what u made looks weird"): ONE piece from the neck to the boots (no doll joints at the waist, the hips or
        the knees) with a chest, a waist and hips, shoulders that slope down from the neck, and arms and legs that taper to the wrist
        and the ankle over a biceps, a forearm, a thigh and a calf. build: how heavily he is built.
        legs: the suit's second colour from the belt down. trunks: what his trunks are made of. mask(x, y, z): where the suit's second
        colour is, instead (a costume in two colours). cuffs: the raised bands where glove and boot start (off: sleeves). trousers: the suit runs down to
        the ankle in one piece and there is no boot (a boot is a little wider than the leg: on trousers that is a step under the knee).
        Returns the trunk's clay (for what is worn on it); self.whole is the body with its legs, self.hung(o) binds cloth worn on it."""
        ch, q, F = self, self.H / 1.8, self.F
        w = q * build
        nz, hz, shz, sw = ch.neck_z, ch.hip_z, ch.sh_z, ch.sw
        self.T = T = lambda u: hz + u * (nz - hz)
        self.belt_z = bz = T(0.115)
        trunk = loft([(T(u), a * w, b * w, c * q) for u, a, b, c in (WOMAN if F else MAN)])
        self.girth = trunk.at(bz)
        delt, ua_r, fa_r, th_r, sh_r = [[v * w for v in r] for r in LIMBS[F]]
        L = lambda a, b, u, dx=0.0, dy=0.0: (a.x + (b.x - a.x) * u + dx, a.y + (b.y - a.y) * u + dy, a.z + (b.z - a.z) * u)
        yoke = s.mir(s.cap(((0.035 if F else 0.045) * q, 0.012, nz - 0.012), (sw, 0.0, shz), ua_r[0] * 0.92, ua_r[0] - 0.004))  # the shoulder line, down from the neck to a ball on the joint
        trap = s.mir(s.cap((0.03 * q, 0.03 * q, nz + 0.02), (sw * 0.62, 0.02 * q, shz + 0.022), 0.022 * w, 0.020 * w))
        # a man's chest is flat: no rounds on it at all (the owner, December 22, 2026: "males have boobs dawg")
        chest = (s.mir(s.ell((0.062 * q, -0.078 * q, T(0.64)), (0.058 * q, 0.050 * q, 0.054 * q))),) if F else ()
        neck = s.cap((0, 0.012, T(0.86)), (0, 0.016, nz + 0.018 + 0.5 * ch.lift), (0.050 if F else 0.064) * q, (0.043 if F else 0.054) * q)
        body = self.trunk = s.add(0.035 * q, s.add(0.05 * q, trunk, yoke, *chest), neck, trap)
        th, kn = ch.bone_pts("thigh.L")
        _, an = ch.bone_pts("shin.L")
        jz, top = th.z, kn.z - 0.07 * q  # the hip joints; the boot comes to just under the knee
        # The hips (the owner, December 22, 2026, with a picture of them: "make this part smooth as well it looks weird"): nothing stands
        # out in front, the trunk runs into the thighs through one wide round, and the legs part under a smooth arch. And they are no
        # wider than the chest (the same day: "the are big bro the hips"): measure the finished body, a round blend adds a centimetre and a half.
        thigh = s.add(0.03 * q, s.chain([tuple(th), L(th, kn, 0.38, dy=-0.008 * q), L(th, kn, 0.82), tuple(kn)], th_r), s.ell((th.x - 0.030 * q, 0.0, th.z - 0.11 * q), (0.048 * w, 0.068 * w, 0.13 * q)))  # (with the inside of the thigh)
        cap_ = s.ell((kn.x, kn.y - sh_r[0] * 0.78, kn.z + 0.004), (sh_r[0] * 0.55, sh_r[0] * 0.36, sh_r[0] * 0.66))  # the kneecap
        shin = s.chain([tuple(kn), L(kn, an, 0.26, dy=0.012 * q), L(kn, an, 0.66, dy=0.006 * q), tuple(an)], sh_r)
        seat = s.ell((0.070 * q, (0.058 if F else 0.050) * q, jz - 0.005), (0.066 * w, (0.070 if F else 0.066) * w, 0.080 * w))
        arch = s.ell((0, 0.012 * q, jz - 0.020 * q), (0.060 * w, 0.070 * w, 0.045 * w))  # between the legs, behind the front of the hips
        whole = s.add(0.055 * q, body, arch, s.mir(s.add(0.02 * q, s.add(0.04 * q, thigh, seat), shin, *(() if trousers else (cap_,)))))  # (no kneecap shows through a trouser leg)
        sp, cz, knz = hz + 0.1 * ch.H, ch.chest_z, kn.z  # where the spine, the chest and the knees turn

        def hung(o):
            P = np.array([v.co for v in o.data.vertices])
            x, z = P[:, 0], P[:, 2]
            up, chst = s.bump(z, sp - 0.07, sp + 0.03), s.bump(z, cz - 0.13, cz - 0.03)
            leg, knee, left = s.bump(jz + 0.03 - z, 0, 0.10), s.bump(knz + 0.045 - z, 0, 0.09), s.bump(x, -0.006, 0.006)
            return bind(ch, o, {"chest": chst, "spine": up - chst, "hips": (1 - up) * (1 - leg), "thigh.L": leg * (1 - knee) * left, "thigh.R": leg * (1 - knee) * (1 - left),
                                "shin.L": leg * knee * left, "shin.R": leg * knee * (1 - left)})
        low = an.z - 0.02 if trousers else top - 0.016
        lo, hi = (-sw - 0.12, -0.26 * q, low - 0.014), (sw + 0.12, 0.26 * q, nz + 0.10)  # (the suit ends in a flat edge round the neck)
        hung(s.mesh(f"{ch.name}-body", s.cut(0.004, whole, s.half((0, 0, 1), low), s.half((0, 0, -1), -(nz + 0.076))), lo, hi, 0.0046, suit, mask or ((lambda x, y, z: (z < bz) * 1.0) if legs else None), keep=0.3))
        self.whole, self.hung = whole, hung
        if trunks:  # worn over the suit, and bending with it: from the belt down to the tops of the legs
            cut = lambda x, y, z: np.maximum(z - bz, jz - 0.075 * q + 0.8 * np.maximum(np.abs(x) - 0.02, 0) - z)
            hung(s.mesh(f"{ch.name}-trunks", s.both(0.002, s.shell(s.grow(whole, 0.003), 0.0028), cut), (lo[0], lo[1], jz - 0.12 * q), (hi[0], hi[1], bz + 0.02), 0.0032, trunks, keep=0.3))
        for sd, sx in (("L", 1), ("R", -1)):
            sh, el = ch.bone_pts(f"upperarm.{sd}")
            _, wr = ch.bone_pts(f"forearm.{sd}")
            _, hd_ = ch.bone_pts(f"hand.{sd}")
            fa = s.chain([tuple(el), L(el, wr, 0.24), L(el, wr, 0.62), tuple(wr)], fa_r)
            arm_ = s.add(0.012 * q, s.add(0.03 * q, s.chain([tuple(sh), L(sh, el, 0.45, dy=-0.006 * q), tuple(el)], ua_r), s.ell((sh.x + sx * 0.010 * w, 0.0, sh.z - 0.050 * q), delt)), fa,
                         s.ell((el.x, el.y + ua_r[2] * 0.72, el.z - 0.004), (ua_r[2] * 0.56, ua_r[2] * 0.46, ua_r[2] * 0.72)))  # (the point of the elbow)
            mz = el.z + (wr.z - el.z) * 0.45  # where the glove starts
            o = s.mesh(f"{ch.name}-arm.{sd}", s.both(0.003, arm_, s.half((0, 0, -1), -(mz - 0.012))), *around((sh, el, (el.x, el.y, mz)), ua_r[0] + 0.05), 0.0042, suit, keep=0.3)
            fore = s.bump(el.z + 0.04 - np.array([v.co.z for v in o.data.vertices]), 0, 0.08)
            bind(ch, o, {f"upperarm.{sd}": 1 - fore, f"forearm.{sd}": fore})
            cuff = s.both(0.003, s.grow(fa, 0.008 * q if cuffs else 0.0036), s.box((el.x, 0, mz), (0.2, 0.2, 0.011 * q), 0.004))
            put(ch, f"glove.{sd}", f"forearm.{sd}", s.add(0.004, s.both(0.003, s.grow(fa, 0.0035), s.half((0, 0, 1), mz)), cuff), *around((el, wr), fa_r[1] + 0.03), 0.0040, glove)
            hw_ = 0.55 * ch.hand_len
            palm = s.add(0.012, s.ell(tuple((wr + hd_) / 2), (0.018 * q, hw_ * 0.48, 0.042 * q)), s.ell(tuple(hd_), (0.016 * q, hw_ * 0.50, 0.019 * q)), s.ell((wr.x - sx * 0.006, wr.y - hw_ * 0.32, wr.z - 0.028 * q), (0.016 * q, 0.018 * q, 0.024 * q)))
            put(ch, f"palm.{sd}", f"hand.{sd}", palm, *around((wr, hd_), 0.06 * q), 0.0035, glove)
            fingers(ch, sd, 0.0105 * q * (0.92 if F else 1.05), glove, 0.0028)
            kn, an = ch.bone_pts(f"shin.{sd}")
            leg_ = lambda X, Y, Z, sx=sx: shin(X * sx, Y, Z)  # (the shin was made on his left)
            band = s.both(0.003, s.grow(leg_, 0.008 * q if cuffs else 0.0041), s.box((kn.x, 0, top), (0.25, 0.25, 0.012 * q), 0.004))
            bt = s.add(0.004, s.both(0.003, s.grow(leg_, 0.004), s.half((0, 0, 1), top)), band)
            if not trousers:
                put(ch, f"boot.{sd}", f"shin.{sd}", s.cut(0.004, bt, s.half((0, 0, 1), an.z - 0.03)), *around((kn, an), sh_r[1] + 0.05), 0.0045, boot)
            shoe = s.add(0.03, s.ell((an.x, 0.004, 0.066 * q), (0.048 * q, 0.054 * q, 0.054 * q)), s.ell((an.x + sx * 0.004, -0.088 * q, 0.042 * q), (0.048 * q, 0.072 * q, 0.036 * q)))
            sole = s.both(0.004, s.grow(shoe, 0.006), s.half((0, 0, 1), 0.018))
            put(ch, f"shoe.{sd}", f"foot_ik.{sd}", s.cut(0.003, s.add(0.002, shoe, sole), s.half((0, 0, 1), 0.0)), (an.x - 0.09, -0.20 * q, -0.01), (an.x + 0.09, 0.09 * q, 0.14 * q), 0.004, boot)
        return body

    def front(self, z, x=0.0):
        """How far forward the trunk comes at this height: where something worn on the chest sits."""
        y = np.linspace(-0.4, 0.0, 801, dtype=np.float32)
        return float(y[np.argmax(self.trunk(np.full_like(y, x), y, np.full_like(y, z)) < 0)])

    def belt(self, m, r=0.013, sz=1.8, extra=(), name="belt", drop=0.0):
        """A belt round the hips; extra: what hangs on it."""
        (a, b, c), z = self.girth, self.belt_z
        f = s.add(0.004, s.ring((0, c, z), a + 0.003, r, (b + 0.003) / (a + 0.003), None, sz), *extra)
        return put(self, name, "hips", f, (-a - 0.07, c - b - 0.07, z - 0.07 - drop), (a + 0.07, c + b + 0.07, z + 0.07), 0.004, m)

    def patch(self, nm, body, cutter, off, t, m, bone="chest", vox=0.003):
        """Something worn flat on the trunk: the trunk's own surface, `off` out and t thick, where `cutter` is."""
        q = self.H / 1.8
        lo, hi = (-self.sw - 0.1, -0.26 * q, self.hip_z - 0.05), (self.sw + 0.1, 0.26 * q, self.neck_z + 0.08)
        return put(self, nm, bone, s.both(0.002, s.shell(s.grow(body, off), t), cutter), lo, hi, vox, m, keep=0.3)


def through(x, z, r):
    """A round bar straight through the trunk from front to back at (x, z): what a patch is cut out with."""
    return lambda X, Y, Z: np.where(Y < 0, np.hypot(X - x, Z - z) - r, 9.0)


def four(ch, body, z, k=1.0):
    """The Fantastic Four's badge: a white disc on the chest and the 4 on it."""
    k *= ch.H / 1.8
    ch.patch("disc", body, through(0, z, 0.060 * k), 0.003, 0.003, mats.paint("ff-white", "#D8DCE4", rough=0.6, bump=0.03))
    bars = [s.box((0.012 * k, -0.2, z - 0.004 * k), (0.0075 * k, 0.3, 0.038 * k), 0.003), s.box((-0.004 * k, -0.2, z - 0.012 * k), (0.030 * k, 0.3, 0.0070 * k), 0.003),
            s.box((-0.010 * k, -0.2, z + 0.010 * k), (0.0072 * k, 0.3, 0.030 * k), 0.003, (0, 33, 0))]
    ch.patch("four", body, lambda X, Y, Z: np.where(Y < 0, s.add(0.001, *bars)(X, Y, Z), 9.0), 0.006, 0.004, mats.paint("ff-ink", "#16233F", rough=0.5, bump=0.03), vox=0.0022)


def ff_suit():
    return (mats.paint("ff-blue", "#1F64B4", "#184E90", rough=0.62, sheen=0.35, crease="#0C1E48", crease_k=0.8, grain=0.03, bump=0.04, scale=80),
            mats.paint("ff-black", "#1C2030", rough=0.5, edge="#5A6480", edge_k=0.4, crease="#06070C", grain=0.03, bump=0.04, scale=60))


def skin(name, a, b):
    return mats.paint(name, a, b, rough=0.5, sss=0.25, crease="#A0483C", crease_k=0.55, grain=0.05, bump=0.04, scale=60)


def hairm(name, a, b, crease="#2E1A10"):
    return mats.paint(name, a, b, rough=0.6, sheen=0.4, crease=crease, bump=0.1, scale=30)


def sue(name="sue"):
    ch = Person(name, 1.70, 6.9, female=True, shoulders=0.195, hips=0.105, hand_k=1.3)
    sk, hr = skin("sue-skin", "#C9967A", "#A8483A"), hairm("sue-hair", "#B48428", "#D4A848", "#5A3410")
    blue, black = ff_suit()
    ch.head(sk, er=0.033, iris=("#2C5C9A", "#8FC4F0"), brow_m=hr, brow_w=0.0052, brow_dz=0.004, lash=mats.paint("lash", "#2A1A14", rough=0.6, bump=0), lip=0.9, lid_open=20, jaw=0.96, chin=0.9, nose=0.86)
    rng = np.random.default_rng(3)
    top = locks(rng, lambda d: (0.9 * (1 if d.x > -0.25 else -1) + d.x, -0.1 + d.y * 0.5, -0.7), lambda d: 0.085, w=0.014, lift=0.004)  # parted on her right, combed down to both sides
    bob = []
    for a in np.radians(np.linspace(62, 298, 26)):  # the bob: from in front of one ear round the back to the other, down to her jaw, the ends turned in
        dx, dy = math.sin(a), -math.cos(a)
        r0, z1 = 0.150 + 0.004 * rng.random(), 1.168 + 0.012 * rng.random()
        bob.append(s.lock((dx * r0 * 0.93, 0.018 + dy * r0 * 0.96, 1.43), (dx * (r0 + 0.030), 0.018 + dy * (r0 + 0.026), 1.30), (dx * (r0 - 0.012), 0.018 + dy * (r0 - 0.004), z1), 0.024, 6))
    yy = lambda x: -0.018 - 0.128 * math.sqrt(max(0.05, 1 - (x / 0.150) ** 2))
    fringe = [s.lock((x0, yy(x0) + 0.050, 1.470), (x0 * 0.5 + x1 * 0.5, yy((x0 + x1) / 2) - 0.014, 1.452), (x1, yy(x1) - 0.004, z1), r0) for x0, x1, z1, r0 in
              ((-0.070, -0.118, 1.372, 0.016), (-0.050, -0.088, 1.396, 0.016), (-0.036, -0.002, 1.412, 0.016), (-0.020, 0.046, 1.398, 0.017), (0.0, 0.084, 1.384, 0.017), (0.02, 0.118, 1.356, 0.016))]
    ch.headpiece("hair", s.push(s.add(0.008, CAP, *top, *bob, *fringe), STRANDS), (-0.23, -0.21, 1.13), (0.23, 0.23, 1.58), 0.0032, hr, lambda x, y, z: s.bump(z, 1.38, 1.52) * 0.8, deep=(0.005, 0.012, 0.028), keep=0.2)
    body = ch.body(blue, black, black)
    four(ch, body, ch.T(0.72), 0.80)
    ch.belt(black, 0.011)
    return ch


def johnny(name="johnny"):
    ch = Person(name, 1.86, 7.2, shoulders=0.228)
    sk, hr = skin("johnny-skin", "#C08A68", "#A0503C"), hairm("johnny-hair", "#9C6E1C", "#BC9438", "#4A2C0C")
    blue, black = ff_suit()
    ch.head(sk, er=0.028, iris=("#2C5C9A", "#8FC4F0"), brow_m=hr, brow_w=0.0085, brow_dz=-0.004, lip=0.35, lid_open=5, jaw=1.10, chin=1.35, nose=1.18, brow=0.7)
    rng = np.random.default_rng(11)
    short = locks(rng, lambda d: (0.25 * d.x, 0.75, 0.35), lambda d: 0.050, w=0.013, lift=0.010)  # cropped, brushed back
    yy = lambda x: -0.018 - 0.128 * math.sqrt(max(0.05, 1 - (x / 0.150) ** 2))
    quiff = [s.lock((x, yy(x) + 0.030, 1.462), (x * 1.05, yy(x) - 0.020, 1.492 + 0.008 * rng.random()), (x * 1.12 + 0.010, yy(x) + 0.060, 1.512 + 0.008 * rng.random()), 0.023, 6) for x in np.linspace(-0.092, 0.092, 7)]  # the front stands up
    ch.headpiece("hair", s.push(s.add(0.007, CAP, *short, s.add(0.020, *quiff)), STRANDS), (-0.22, -0.21, 1.17), (0.22, 0.22, 1.60), 0.0030, hr, lambda x, y, z: s.bump(z, 1.44, 1.54) * 0.8, deep=(0.005, 0.012, 0.028), keep=0.2)
    body = ch.body(blue, black, black)
    four(ch, body, ch.T(0.70))
    ch.belt(black)
    return ch


def cyclops(name="cyclops"):
    ch = Person(name, 1.90, 7.3, shoulders=0.235)
    blue = mats.paint("xm-blue", "#223F96", "#18306E", rough=0.6, sheen=0.35, crease="#0A1440", crease_k=0.8, grain=0.03, bump=0.04, scale=80)
    yel = mats.paint("xm-yellow", "#E6B422", rough=0.55, sheen=0.3, crease="#7A4A0C", crease_k=0.7, grain=0.04, bump=0.04, scale=70)
    cowl = mats.paint("xm-cowl", "#223F96", "#C08A68", rough=0.55, sss=0.1, crease="#3A2A4A", crease_k=0.6, grain=0.03, bump=0.04, scale=70)
    face = lambda x, y, z: np.where((y < -0.035) & (z < 1.292) & (np.abs(x) < 0.086 - 0.25 * np.maximum(0, 1.21 - z)), 1.0, 0.0)  # the cowl leaves his nose, mouth and chin bare
    ch.head(cowl, eyes=False, mask=face, jaw=1.08, chin=1.25, nose=1.1, brow=0.5)
    gold = mats.paint("xm-gold", "#D9A428", rough=0.3, metal=0.9, edge="#FFEAA8", crease="#3A2410", grain=0.05, bump=0.03)
    vis = s.cut(0.003, s.both(0.006, s.shell(s.ell((0, 0.004, 1.302), (0.143, 0.150, 0.060)), 0.012), s.half((0, 1, 0), 0.03), s.box((0, -0.1, 1.302), (0.2, 0.2, 0.027), 0.012)), s.box((0, -0.16, 1.302), (0.082, 0.05, 0.0085), 0.006))
    ch.headpiece("visor", s.add(0.004, vis, s.mir(s.cyl((0.142, -0.012, 1.302), 0.024, 0.008, 0.004, (0, 90, 0)))), (-0.19, -0.20, 1.25), (0.19, 0.06, 1.36), 0.0024, gold, keep=0.3)
    ch.headpiece("ruby", s.box((0, -0.128, 1.302), (0.090, 0.012, 0.011), 0.004), (-0.11, -0.16, 1.28), (0.11, -0.10, 1.325), 0.0022, mats.glow("ruby", "#FF2A1A", 6.0), keep=0.5)
    body = ch.body(blue, yel, yel, trunks=yel, build=1.04)
    (a, b, c), bz = ch.girth, ch.belt_z
    buckle = s.cyl((0, c - b - 0.008, bz), 0.036, 0.010, 0.004, (90, 0, 0))
    ch.belt(yel, 0.016, 1.9, (buckle,))
    xb = [s.box((0, -0.2, bz), (0.0065, 0.3, 0.028), 0.002, (0, a, 0)) for a in (45, -45)]
    ch.patch("x", buckle, lambda X, Y, Z: np.where(Y < 0, s.add(0.001, *xb)(X, Y, Z), 9.0), 0.004, 0.003, mats.paint("xm-red", "#C0281C", rough=0.5, bump=0.02), bone="hips", vox=0.002)
    return ch


def strange(name="strange"):
    ch = Person(name, 1.96, 7.5, shoulders=0.215, hand_k=1.35)
    sk = skin("strange-skin", "#C8956F", "#A05444")
    hr = hairm("strange-hair", "#1E1A22", "#B8BCC8", "#08060A")
    tunic = mats.paint("st-blue", "#254A8C", "#22232E", rough=0.75, sheen=0.4, crease="#0A1638", crease_k=0.8, grain=0.03, bump=0.05, scale=90)
    dark = mats.paint("st-dark", "#22232E", rough=0.7, sheen=0.2, crease="#06070C", grain=0.03, bump=0.04, scale=70)
    glove = mats.paint("st-glove", "#D9A12E", rough=0.6, sheen=0.3, crease="#6A3A0C", crease_k=0.7, grain=0.04, bump=0.04, scale=70)
    red = mats.paint("st-red", "#A4161E", "#D9A12E", rough=0.8, sheen=0.4, crease="#3A0612", crease_k=0.8, grain=0.03, bump=0.05, scale=90)
    gold = mats.paint("st-gold", "#D9A428", rough=0.3, metal=0.9, edge="#FFEAA8", crease="#3A2410", grain=0.05, bump=0.03)
    ch.head(sk, er=0.026, iris=("#3A4A5A", "#9FB4C8"), brow_m=hr, brow_w=0.0080, brow_dz=0.002, lip=0.3, lid_open=4, jaw=0.94, chin=1.15, nose=1.3, brow=0.5)
    rng = np.random.default_rng(21)
    back = locks(rng, lambda d: (0.12 * d.x, 0.9, -0.25), lambda d: 0.062, w=0.0125, lift=0.004)  # combed straight back
    yy = lambda x: -0.018 - 0.128 * math.sqrt(max(0.05, 1 - (x / 0.150) ** 2))
    sweep = s.add(0.03, s.ell((0, -0.050, 1.452), (0.116, 0.085, 0.040), (-14, 0, 0)), s.ell((0, 0.035, 1.470), (0.112, 0.105, 0.036)))  # up off his forehead and back in one sweep, no rows of locks
    ch.headpiece("hair", s.push(s.add(0.016, CAP, *back, sweep), STRANDS), (-0.22, -0.21, 1.17), (0.22, 0.22, 1.58), 0.0030, hr, lambda x, y, z: s.bump(np.abs(x), 0.090, 0.112) * (1 - s.bump(z, 1.40, 1.44)) * (y < 0.08), deep=(0.005, 0.012, 0.028), keep=0.2)
    beard = s.add(0.006, s.mir(s.cap((0.004, -0.139, 1.2335), (0.036, -0.124, 1.222), 0.0075, 0.0045)), s.ell((0, -0.112, 1.172), (0.024, 0.020, 0.026)), s.mir(s.cap((0.030, -0.116, 1.204), (0.020, -0.114, 1.178), 0.0045)))  # a moustache, a goatee, and the lines that join them
    ch.headpiece("beard", beard, (-0.07, -0.17, 1.13), (0.07, -0.07, 1.26), 0.0020, hr, keep=0.3)
    body = ch.body(tunic, glove, dark, legs=True, build=0.92)
    T, q, nz, shz = ch.T, ch.H / 1.8, ch.neck_z, ch.sh_z
    (a, b, c), bz = ch.girth, ch.belt_z
    ch.belt(mats.paint("st-sash", "#C8641E", rough=0.8, sheen=0.4, crease="#5A1E0C", bump=0.05, scale=90), 0.020, 2.2, (s.box((0.06, c - b - 0.012, bz - 0.12), (0.028, 0.009, 0.12), 0.008, (0, -5, 0)),), "sash", 0.22)
    # the cloak: over the shoulders, down his back to his calves, behind his arms; its collar stands up behind his head
    cy, hk = 0.075, ch.H / 2.0
    zs = [0.14 * ch.H, 0.30 * ch.H, 0.50 * ch.H, 0.65 * ch.H, shz - 0.05, shz + 0.03, nz - 0.01, nz + 0.04]
    cp = turned(list(zip(zs, [r * hk for r in (0.50, 0.45, 0.40, 0.375, 0.365, 0.33, 0.25, 0.15)])), (0, cy))
    cp2 = lambda x, y, z: cp(x, cy + (y - cy) / 0.60, z) * 0.60
    wav = lambda x, y, z: 0.030 * np.sin(7 * np.arctan2(y - cy, x) + 1.4) * s.bump(-z, -(shz - 0.12), -0.40) + 0.010 * np.sin(15 * np.arctan2(y - cy, x) + 2 + 3 * z) * s.bump(-z, -1.3, -0.6)
    front_ = lambda x, y, z: y - np.interp(z, [0.2, shz - 0.14, shz - 0.02, nz + 0.02], [0.095, 0.090, 0.0, -0.12])
    col = turned([(nz - 0.04, 0.125 * q), (nz + 0.09, 0.185 * q), (nz + ch.lift + 0.25 * ch.k / 0.84, 0.245 * q)], (0, 0.035))
    collar = s.both(0.006, s.shell(col, 0.0075), lambda x, y, z: 0.045 - y + 0.9 * np.maximum(0, z - nz - 0.10))  # only behind his ears, and its points come forward as they rise
    cloak = s.add(0.012, s.both(0.008, s.shell(s.push(cp2, wav), 0.0085), lambda x, y, z: -front_(x, y, z), s.half((0, 0, -1), -(zs[0] + 0.01))), collar)
    o = s.mesh(f"{name}-cloak", cloak, (-0.62 * hk, -0.28, zs[0] - 0.02), (0.62 * hk, 0.50 * hk + 0.06, nz + 0.36), 0.0075, red, lambda x, y, z: s.bump(-z, -(zs[0] + 0.07), -(zs[0] + 0.02)) * 1.0, keep=0.2)  # a gold hem
    sway(o, 0.26)
    k = o.shape_key_add(name="fall")  # with nobody in it: it lies on the floor in a heap
    k.value = 0.0
    P = np.array([v.co for v in o.data.vertices])
    a, r = np.arctan2(P[:, 1] - cy, P[:, 0]), np.hypot(P[:, 0], P[:, 1] - cy)
    hgt = (P[:, 2] - P[:, 2].min()) / (P[:, 2].max() - P[:, 2].min())
    r2 = 0.16 + 0.42 * (1 - hgt) + 0.05 * np.sin(5 * a + 9 * hgt)
    k.data.foreach_set("co", np.stack([r2 * np.cos(a) * (0.85 + 0.3 * r), cy + 0.10 + r2 * np.sin(a) * (0.85 + 0.3 * r), 0.03 + 0.10 * hgt * (1 - hgt) * 4 + 0.035 * np.sin(7 * a + 13 * hgt) ** 2], 1).astype(np.float32).ravel())
    drape(ch, o, shz - 0.10, zs[0], "chest", "hips", 0.85)
    fy = ch.front(shz - 0.075) - 0.004  # on his chest, not in it
    clasp = s.add(0.004, s.cyl((0, fy, shz - 0.075), 0.040, 0.009, 0.005, (90, 0, 0)), s.ell((0, fy - 0.011, shz - 0.075), (0.020, 0.010, 0.013)), s.mir(s.cap((0.030, fy, shz - 0.066), (0.150 * q, ch.front(shz - 0.020, 0.150 * q) - 0.002, shz - 0.020), 0.008)))
    put(ch, "amulet", "chest", clasp, (-0.22, fy - 0.07, shz - 0.14), (0.22, -0.02, shz + 0.02), 0.0026, gold, keep=0.3)
    return ch
