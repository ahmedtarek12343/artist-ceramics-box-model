# The cast of the Doom Short in the new look (premium-bible.md): our own fan-made toy models, sculpted (looktest/sculpt.py),
# painted (looktest/mats.py) and hung on the cast's rig. Light on purpose: every piece is thinned to about a seventh of its faces.
# Doctor Doom: an iron mask with a grille, a green hood, cape and tunic, gold clasps, plate arms and legs.
import math
import os
import sys

import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "looktest"), os.path.join(HERE, "..", "lib")]
import mats
import sculpt as s
from cast import around, bar, eye, fingers, hang, put, turned
from cast3d import Char


def steel():
    return mats.paint("doom-steel", "#8B9198", "#6E747C", rough=0.34, metal=0.92, edge="#EEF2F6", edge_k=0.5, crease="#191C24", crease_k=0.85, grain=0.08, bump=0.04, scale=40)


def green():
    return mats.paint("doom-green", "#1F5C36", "#143F27", rough=0.78, sheen=0.3, crease="#0E2A22", crease_k=0.8, grain=0.025, bump=0.04, scale=90)


def gold():
    return mats.paint("doom-gold", "#C8922A", rough=0.28, metal=0.95, edge="#FFE9A8", crease="#3A2410", grain=0.05, bump=0.03)


def plates(f, z0, step, d=0.0035, w=0.16):
    """Armour in bands: a groove every `step` metres down from z0."""
    return s.push(f, lambda x, y, z: -d * np.exp(-(np.sin(np.pi * (z - z0) / step) / w) ** 2))


def big(k, z0):
    """A head sculpted at its plain size, then made k times bigger from the neck up (faces big): the clay, and a point."""
    return (lambda f: (lambda x, y, z: k * f(x / k, y / k, z0 + (z - z0) / k))), (lambda p: (p[0] * k, p[1] * k, z0 + (p[2] - z0) * k))


def doom(name="doom"):
    ch = Char(name, dict(H=2.0, head_h=0.16, shoulders=0.31, hips=0.13, hip=0.49, upperarm=0.165, forearm=0.15, hand_k=1.45))
    st, gr, go, lea = steel(), green(), gold(), mats.leather()
    nz, hz, shz = ch.neck_z, ch.hip_z, ch.sh_z
    T = lambda u: hz + u * (nz - hz)  # a height on his trunk: 0 at the hips, 1 at the neck
    c = nz + 0.215  # the middle of his head, before it is made bigger
    K = 1.22
    G, gp = big(K, nz)
    # ------------------------------------------------------------ the mask
    ex, ez, ey = 0.047, c + 0.012, -0.094
    m = s.add(0.07, s.ell((0, 0.0, c + 0.012), (0.116, 0.128, 0.138)), s.ell((0, -0.020, c - 0.078), (0.096, 0.104, 0.088)))
    m = s.add(0.018, m, s.mir(s.cap((0.010, -0.122, c + 0.030), (0.088, -0.090, c + 0.056), 0.015, 0.011)),  # a brow that frowns
              s.cap((0, -0.128, c + 0.020), (0, -0.142, c - 0.040), 0.011, 0.019),                           # the nose guard
              s.mir(s.ell((0.066, -0.086, c - 0.040), (0.036, 0.030, 0.030))))                               # cheek plates
    m = s.cut(0.006, m, s.mir(s.box((ex + 0.004, -0.13, ez), (0.030, 0.05, 0.0125), 0.006, (0, 13, 0))))    # the eye slots
    grille = [s.box((x, -0.13, c - 0.088), (0.0042, 0.04, 0.016), 0.003) for x in (-0.035, -0.021, -0.007, 0.007, 0.021, 0.035)]
    m = s.cut(0.003, s.add(0.006, m, s.box((0, -0.098, c - 0.088), (0.050, 0.014, 0.024), 0.008)), *grille)
    m = s.groove(m, lambda x, y, z: np.where(y < 0.02, np.abs(x) - 0.083 + 0.10 * (z - c), 9.0), 0.0028, 0.004)   # where the plates meet
    m = s.groove(m, lambda x, y, z: np.where((y < 0) & (z > c + 0.06), np.abs(x), 9.0), 0.0025, 0.003)
    rivets = [(0.095, -0.072, c + 0.075), (0.100, -0.060, c - 0.030), (0.060, -0.098, c - 0.120), (0.030, -0.124, c + 0.092), (0.074, -0.094, c - 0.076)]
    m = s.add(0.002, m, *[s.mir(s.ell(p, 0.0062)) for p in rivets], s.cap((0, 0.02, nz - 0.01), (0, 0.01, c - 0.10), 0.062, 0.058))
    hd = put(ch, "mask", "head", G(m), gp((-0.15, -0.17, nz - 0.09)), gp((0.15, 0.16, c + 0.17)), 0.0028, st, lambda x, y, z: s.bump(-z, -gp((0, 0, c - 0.02))[2], -gp((0, 0, c - 0.13))[2]) * 0.6, deep=(0.006, 0.016, 0.04), keep=0.2)
    ch.head_obj, ch.head_z0, ch.head_h, ch.head_r = hd, nz + 0.07, 0.38, 0.16
    put(ch, "dark", "head", G(s.ell((0, -0.030, c - 0.02), (0.088, 0.066, 0.095))), gp((-0.10, -0.11, c - 0.13)), gp((0.10, 0.05, c + 0.09)), 0.007, mats.paint("doom-inside", "#3A2A28", rough=0.9, bump=0))
    lidm = mats.paint("doom-lid", "#5E4238", rough=0.7, bump=0)
    for sd, sx in (("L", 1), ("R", -1)):  # real eyes behind the slots: they look, narrow and widen
        at = gp((sx * ex, ey, ez))
        eye(ch, f"eye.{sd}", at, 0.0225 * K, ("#5A3A1C", "#C08A3A"))
        e = ch.feature(f"lid.{sd}", at)
        lid = G(s.both(0.003, s.shell(s.ell((sx * ex, ey, ez), 0.026), 0.0026), s.half((0, 0.30, -1.0), -ez + 0.30 * ey - 0.0075)))
        hang(s.mesh(f"{name}-lid.{sd}", lid, tuple(v - 0.05 for v in at), tuple(v + 0.05 for v in at), 0.0022, lidm), e)
    # ------------------------------------------------------------ the hood (with the head) and its cowl (on the shoulders)
    folds = lambda k, n: (lambda x, y, z: k * np.sin(n * np.arctan2(y, x) + 9 * z))
    dome = s.push(s.add(0.07, s.ell((0, 0.030, c + 0.020), (0.158, 0.176, 0.182)), s.ell((0, 0.060, c - 0.110), (0.150, 0.150, 0.10))), folds(0.003, 7))
    opening = s.add(0.05, s.ell((0, -0.175, c - 0.004), (0.110, 0.150, 0.150)), s.ell((0, -0.17, c - 0.17), (0.115, 0.14, 0.10)))
    hood = s.cut(0.010, s.shell(dome, 0.0075), opening, s.half((0, 0, 1), nz + 0.03))
    put(ch, "hood", "head", G(hood), gp((-0.20, -0.20, nz + 0.0)), gp((0.20, 0.24, c + 0.23)), 0.0042, gr, lambda x, y, z: s.bump(y, -0.02, -0.14), deep=(0.006, 0.016, 0.04), keep=0.2)
    cowl = s.push(s.add(0.06, s.ring((0, 0.020, nz - 0.004), 0.150, 0.046, 0.92, (13, 0, 0), 1.2), s.ring((0, 0.022, nz - 0.052), 0.190, 0.046, 0.86, (14, 0, 0))), folds(0.003, 7))
    put(ch, "cowl", "chest", cowl, (-0.31, -0.28, nz - 0.15), (0.31, 0.30, nz + 0.12), 0.0048, gr)
    # ------------------------------------------------------------ the tunic (straight, to the knee), the belt
    body = s.add(0.10, s.ell((0, 0.0, T(0.64)), (0.236, 0.152, 0.20)), s.ell((0, 0.004, T(0.27)), (0.176, 0.128, 0.17)), s.mir(s.ell((0.226, 0.0, shz - 0.022), (0.086, 0.090, 0.076))),
                 s.mir(s.ell((0.105, -0.074, T(0.70)), (0.105, 0.070, 0.085))))  # a chest with a build
    body = s.cut(0.008, body, s.half((0, 0, 1), T(0.10)))
    body = s.groove(s.push(body, lambda x, y, z: 0.004 * np.sin(z * 55 + 3 * np.sin(5 * x / 0.2)) * s.bump(-np.abs(z - T(0.25)), -0.10, -0.01)), lambda x, y, z: np.where(y < 0, x, 9.0), 0.003, 0.004)
    put(ch, "tunic", "spine", body, (-0.36, -0.22, T(0.06)), (0.36, 0.22, nz + 0.04), 0.0055, gr, lambda x, y, z: s.bump(-z, -T(0.45), -T(0.15)) * 0.5)
    zb, z1 = T(0.12), ch.knee_z + 0.05  # the belt, the hem
    sk = turned([(z1 - 0.01, 0.262), (lerp(z1, zb, 0.5), 0.252), (hz - 0.03, 0.240), (zb + 0.01, 0.184)])
    sk2 = lambda x, y, z: sk(x, y / 0.72, z) * 0.72
    skirt = s.shell(s.push(sk2, lambda x, y, z: 0.011 * np.sin(10 * np.arctan2(y, x) + 1.0) * s.bump(-z, -(hz - 0.02), -(z1 + 0.05))), 0.009)
    skirt = s.cut(0.004, s.both(0.006, skirt, s.half((0, 0, 1), zb), s.half((0, 0, -1), -z1)), lambda x, y, z: np.maximum(np.abs(x - 0.03) - 0.004 - 0.02 * s.bump(-z, -(z1 + 0.25), -z1), y))  # a slit at the front
    o = s.mesh(f"{name}-skirt", skirt, (-0.34, -0.26, z1 - 0.02), (0.34, 0.26, zb + 0.02), 0.0055, gr, lambda x, y, z: s.bump(-z, -(z1 + 0.14), -z1) * 0.6)
    ch.rig.attach(o, "hips")
    belt = s.add(0.004, s.ring((0, 0.002, zb), 0.180, 0.016, 0.73, None, 2.0), s.box((0.198, 0.01, zb - 0.095), (0.020, 0.045, 0.080), 0.014, (0, -6, 0)), s.box((0.203, 0.01, zb - 0.03), (0.026, 0.050, 0.030), 0.012))
    put(ch, "belt", "hips", belt, (-0.24, -0.20, zb - 0.2), (0.26, 0.20, zb + 0.06), 0.0042, lea)
    put(ch, "buckle", "hips", s.cut(0.002, s.box((0, -0.143, zb), (0.042, 0.010, 0.042), 0.008), s.box((0, -0.16, zb), (0.021, 0.02, 0.021), 0.004)), (-0.06, -0.17, zb - 0.06), (0.06, -0.11, zb + 0.06), 0.0028, go)
    put(ch, "hips", "hips", s.add(0.04, s.ell((0, 0.0, hz - 0.01), (0.150, 0.110, 0.10)), s.mir(s.ell((ch.hw, 0, hz - 0.05), (0.078, 0.085, 0.07)))), (-0.24, -0.16, hz - 0.16), (0.24, 0.16, hz + 0.11), 0.008, st)
    # ------------------------------------------------------------ the cape: over the shoulders to the clasps, down his back to his calves, behind his arms
    cy = 0.085
    cp = turned(list(zip([0.26, 0.60, 1.00, 1.30, shz - 0.05, shz + 0.03, nz - 0.01, nz + 0.05], [0.52, 0.47, 0.42, 0.395, 0.385, 0.345, 0.26, 0.15])), (0, cy))
    cp2 = lambda x, y, z: cp(x, cy + (y - cy) / 0.60, z) * 0.60
    wav = lambda x, y, z: 0.032 * np.sin(7 * np.arctan2(y - cy, x) + 0.6) * s.bump(-z, -(shz - 0.12), -0.40) + 0.010 * np.sin(15 * np.arctan2(y - cy, x) + 2 + 3 * z) * s.bump(-z, -1.3, -0.6)
    front = lambda x, y, z: y - np.interp(z, [0.2, shz - 0.14, shz - 0.02, nz + 0.02], [0.105, 0.100, 0.0, -0.14])  # (in front of this line there is no cape)
    cape = s.both(0.008, s.shell(s.push(cp2, wav), 0.0085), lambda x, y, z: -front(x, y, z), s.half((0, 0, -1), -0.27))
    put(ch, "cape", "chest", cape, (-0.62, -0.26, 0.24), (0.62, 0.48, nz + 0.07), 0.0075, gr, lambda x, y, z: s.bump(-z, -0.75, -0.30) * 0.7, keep=0.2)
    clasp = [s.cyl((sx * 0.128, -0.152, shz - 0.035), 0.044, 0.011, 0.006, (90, 0, 0)) for sx in (1, -1)] + [s.ell((sx * 0.128, -0.165, shz - 0.035), (0.020, 0.010, 0.020)) for sx in (1, -1)]
    cord = s.chain([(-0.128, -0.158, shz - 0.050), (-0.06, -0.172, shz - 0.085), (0.06, -0.172, shz - 0.085), (0.128, -0.158, shz - 0.050)], 0.0075, 0.004)
    put(ch, "clasps", "chest", s.add(0.003, *clasp, cord), (-0.19, -0.20, shz - 0.11), (0.19, -0.11, shz + 0.03), 0.0026, go, keep=0.3)
    # ------------------------------------------------------------ arms and legs in plate
    for sd, sx in (("L", 1), ("R", -1)):
        sh, el = ch.bone_pts(f"upperarm.{sd}")
        _, wr = ch.bone_pts(f"forearm.{sd}")
        _, hd_ = ch.bone_pts(f"hand.{sd}")
        put(ch, f"sleeve.{sd}", f"upperarm.{sd}", s.ell((sh.x - sx * 0.008, sh.y, sh.z - 0.030), (0.090, 0.092, 0.092)), *around([sh, sh + Vector((0, 0, -0.08))], 0.11), 0.005, gr, lambda x, y, z: s.bump(-z, -(sh.z - 0.05), -(sh.z - 0.10)))
        ua = plates(s.cap((sh.x, sh.y, sh.z - 0.05), tuple(el), 0.072, 0.060), sh.z, 0.062)
        put(ch, f"ua.{sd}", f"upperarm.{sd}", s.add(0.012, ua, s.ell((el.x, el.y + 0.012, el.z), (0.066, 0.070, 0.060))), *around((sh, el), 0.10), 0.0045, st)
        P_ = lambda t: tuple(wr.lerp(el, t))  # the gauntlet: banded from the wrist, flared at the elbow
        ga = s.add(0.012, plates(s.cap(P_(-0.02), P_(0.80), 0.053, 0.066), wr.z, 0.048, 0.003), s.cap(P_(0.66), P_(0.84), 0.064, 0.088), s.ell(P_(0.02), (0.058, 0.058, 0.016)))
        put(ch, f"fa.{sd}", f"forearm.{sd}", s.add(0.01, s.cap(tuple(el), P_(0.7), 0.058, 0.056), ga), *around((el, wr), 0.12), 0.0042, st)
        w = 0.55 * ch.hand_len
        palm = s.add(0.016, s.ell(tuple((wr + hd_) / 2), (0.026, w * 0.50, 0.050)), s.ell(tuple(hd_), (0.022, w * 0.52, 0.024)), s.box((wr.x + sx * 0.016, wr.y, (wr.z + hd_.z) / 2), (0.012, w * 0.40, 0.034), 0.008))
        put(ch, f"palm.{sd}", f"hand.{sd}", palm, *around((wr, hd_), 0.075), 0.004, st)
        fingers(ch, sd, 0.0150, st, 0.0034)
        th, kn = ch.bone_pts(f"thigh.{sd}")
        _, an = ch.bone_pts(f"shin.{sd}")
        bar(ch, f"thigh.{sd}", f"thigh.{sd}", th, kn, 0.088, 0.072, 0.0055, st, pad=0.04)
        shin = plates(s.cap((kn.x, 0, kn.z - 0.03), (an.x, 0, an.z + 0.02), 0.080, 0.064), kn.z, 0.085, 0.003)
        shin = s.add(0.014, shin, s.ell((kn.x, -0.050, kn.z + 0.005), (0.060, 0.042, 0.074)), s.ring((an.x, 0, an.z + 0.075), 0.068, 0.010))
        put(ch, f"shin.{sd}", f"shin.{sd}", shin, *around((kn, an), 0.13), 0.0052, st)
        shoe = s.add(0.035, s.ell((an.x, 0.012, 0.074), (0.072, 0.080, 0.070)), s.ell((an.x + sx * 0.008, -0.125, 0.054), (0.072, 0.110, 0.050)))
        shoe = s.add(0.006, shoe, s.both(0.005, s.grow(shoe, 0.008), s.half((0, 0, 1), 0.026)), s.box((an.x + sx * 0.008, -0.115, 0.090), (0.054, 0.010, 0.012), 0.006))
        put(ch, f"shoe.{sd}", f"foot_ik.{sd}", s.cut(0.004, shoe, s.half((0, 0, 1), 0.0)), (an.x - 0.12, -0.27, -0.01), (an.x + 0.12, 0.13, 0.18), 0.0048, st)
    return ch


def lerp(a, b, t):
    return a + (b - a) * t
