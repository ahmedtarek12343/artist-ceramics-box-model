# The cast of the Doom Short in the new look (premium-bible.md): our own fan-made toy models, sculpted (looktest/sculpt.py),
# painted (looktest/mats.py) and hung on the cast's rig. Light on purpose: every piece is thinned to about a seventh of its faces.
# Doctor Doom: an iron mask with a grille, a green hood, cape and tunic, gold clasps, plate arms and legs.
# Thanos: half a metre taller and twice as wide, purple, a ridged chin, a gold helmet, a gold breastplate, gauntlets and boots over dark blue.
import math
import os
import sys

import bpy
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


def white():
    return mats.paint("doom-white", "#BEBAAE", "#A6A294", rough=0.8, sheen=0.35, crease="#6E7490", crease_k=0.7, grain=0.02, bump=0.04, scale=90)


def doom(name="doom", white_=False, glow="#7DFFA0"):
    """white_: God Emperor Doom of Secret Wars (2015), the same costume in white with gold. glow: his eyes burn in this colour (None: plain eyes)."""
    ch = Char(name, dict(H=2.0, head_h=0.16, shoulders=0.31, hips=0.13, hip=0.49, upperarm=0.165, forearm=0.15, hand_k=1.45, skirt=True))
    st, gr, go = steel(), white() if white_ else green(), gold()
    lea = go if white_ else mats.leather()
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
    if glow:  # plain black that takes no light: the paint's sheen lit up orange by the fire
        lidm = bpy.data.materials.new("doom-lid-dark")
        lidm.use_nodes = True
        pr = next(n for n in lidm.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        pr.inputs["Base Color"].default_value, pr.inputs["Roughness"].default_value = (0.004, 0.004, 0.005, 1), 1.0
        pr.inputs["Specular IOR Level"].default_value = 0.0  # (with eyes of light the lids are the dark of the slot closing)
    for sd, sx in (("L", 1), ("R", -1)):  # real eyes behind the slots: they look, narrow and widen
        at = gp((sx * ex, ey, ez))
        eye(ch, f"eye.{sd}", at, 0.0225 * K, ("#5A3A1C", "#C08A3A"))
        if glow:  # the owner, December 22, 2026: "doom eyes are weird also i want them to glow": the whole eye is light, brightest in the middle
            em = bpy.data.materials[f"{name}-eye.{sd}"]
            N = em.node_tree.nodes
            ramp, pr = next(n for n in N if n.type == "VALTORGB"), next(n for n in N if n.type == "BSDF_PRINCIPLED")
            for el in ramp.color_ramp.elements:
                el.color = mats.hexc(glow)
            em.node_tree.links.new(ramp.outputs[0], pr.inputs["Emission Color"])
            pr.inputs["Emission Strength"].default_value = 9.0
        e = ch.feature(f"lid.{sd}", at)
        lid = G(s.both(0.003, s.shell(s.ell((sx * ex, ey, ez), 0.026), 0.0026), s.half((0, 0.30, -1.0), -ez + 0.30 * ey - 0.0075)))
        hang(s.mesh(f"{name}-lid.{sd}", lid, tuple(v - 0.05 for v in at), tuple(v + 0.05 for v in at), 0.0022, lidm), e)
    # ------------------------------------------------------------ the hood (with the head) and its cowl (on the shoulders)
    folds = lambda k, n: (lambda x, y, z: k * np.sin(n * np.arctan2(y, x) + 9 * z))
    dome = s.push(s.add(0.07, s.ell((0, 0.030, c + 0.020), (0.158, 0.176, 0.182)), s.ell((0, 0.060, c - 0.110), (0.150, 0.150, 0.10))), folds(0.003, 7))
    opening = s.add(0.05, s.ell((0, -0.175, c - 0.004), (0.110, 0.150, 0.150)), s.ell((0, -0.17, c - 0.17), (0.115, 0.14, 0.10)))
    hood = s.cut(0.010, s.shell(dome, 0.0075), opening, s.half((0, 0, 1), nz + 0.03))
    sway(put(ch, "hood", "head", G(hood), gp((-0.20, -0.20, nz + 0.0)), gp((0.20, 0.24, c + 0.23)), 0.0042, gr, lambda x, y, z: s.bump(y, -0.02, -0.14), deep=(0.006, 0.016, 0.04), keep=0.2), 0.05, back=(0.0, 0.16))  # (its back swings after his head)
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
    ch.rig.skin(o, zb, z1, ch.hw)  # (it bends with his thighs: a leg never comes through it)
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
    o = s.mesh(f"{name}-cape", cape, (-0.62, -0.26, 0.24), (0.62, 0.48, nz + 0.07), 0.0075, gr, lambda x, y, z: s.bump(-z, -0.75, -0.30) * 0.7, keep=0.2)
    sway(o, 0.30)
    drape(ch, o, shz - 0.10, 0.27, "chest", "hips", 0.85)  # (when he leans, the cape still hangs)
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


def drape(ch, o, z_top, z_low, top, low, k=1.0):
    """Cloth that hangs: it rides the bone `top` above z_top and, more and more down to z_low, the bone `low`."""
    g = {n: o.vertex_groups.new(name=n) for n in (top, low)}
    for v in o.data.vertices:
        t = k * min(1.0, max(0.0, (z_top - v.co.z) / (z_top - z_low)))
        g[top].add([v.index], 1 - t, "REPLACE")
        g[low].add([v.index], t, "REPLACE")
        ch.rig.ob.data.bones[top].use_deform = ch.rig.ob.data.bones[low].use_deform = True
    m = o.modifiers.new("rig", "ARMATURE")
    m.object = ch.rig.ob
    o.parent = ch.rig.ob
    ch.rig.parts.append(o)


def sway(o, amp, back=None):
    """Cloth that can swing: two shape keys ("sway.x" to his left, "sway.y" behind him) that carry its lower edge `amp` metres, less
    and less up to its top, which stays. back=(y0, y1): only what is behind y0 moves (a hood's rim stays on the mask). The shot
    drives them from how he moves (hook.follow)."""
    co = np.array([v.co for v in o.data.vertices])
    z = co[:, 2]
    w = amp * np.clip((z.max() - z) / (z.max() - z.min()), 0, 1) ** 1.5 * (s.bump(co[:, 1], *back) if back else 1.0)
    o.shape_key_add(name="Basis")
    for n, ax in (("sway.x", 0), ("sway.y", 1)):
        k = o.shape_key_add(name=n)
        k.slider_min = -1.0
        d = co.copy()
        d[:, ax] += w
        k.data.foreach_set("co", d.ravel())
    # a ripple that runs down it (the owner on preview v3: "make the movements of the cape and the cowl better and more smooth"): two
    # shapes a quarter of a wave apart; driven as cos and sin of one angle they make ONE wave that travels to the hem (dcommon.cloth)
    t = np.clip((z.max() - z) / (z.max() - z.min()), 0, 1)
    kz = 2 * np.pi / (0.45 * (z.max() - z.min()))
    for n, ph in (("wave.a", 0.0), ("wave.b", np.pi / 2)):
        k = o.shape_key_add(name=n)
        k.slider_min = -1.0
        d = co.copy()
        d[:, 1] += 0.2 * w * t ** 0.5 * np.sin(kz * z + 5.0 * co[:, 0] + ph)   # (folds lean a little across it, never straight bars)
        d[:, 0] += 0.08 * w * t ** 0.5 * np.cos(kz * z * 0.7 + ph)
        k.data.foreach_set("co", d.ravel())
    return o


def jaw(o, zm, z0, y0, k):
    """A mouth that opens, as a shape key on a sculpted head: below the mouth line zm the jaw drops (less towards the neck at z0
    and behind y0), and the upper lip lifts a little off the teeth."""
    x, y, z = np.array([v.co for v in o.data.vertices]).T
    front = 1 - s.bump(y, y0, y0 + 0.07 * k)
    low = 1 - s.bump(z, zm - 0.004 * k, zm + 0.004 * k)
    near = np.exp(-((z - zm) / (0.030 * k)) ** 2) * np.exp(-(x / (0.070 * k)) ** 4) * front
    dz = -0.030 * k * low * front * s.bump(z, z0, z0 + 0.06 * k) + 0.006 * k * (1 - low) * near
    o.shape_key_add(name="Basis")
    sk = o.shape_key_add(name="open")
    sk.value = 0.0  # (this Blender adds a key switched on)
    for i, v in enumerate(sk.data):
        v.co = (x[i], y[i] + 0.008 * k * low[i] * front[i], z[i] + dz[i])


def thanos(name="thanos"):
    ch = Char(name, dict(H=2.5, head_h=0.15, shoulders=0.40, hips=0.17, hip=0.47, upperarm=0.175, forearm=0.155, hand_k=1.8))
    sk = mats.paint("thanos-skin", "#8E5AA8", "#6A3F8A", rough=0.5, sss=0.2, crease="#3A1E4A", crease_k=0.7, grain=0.04, bump=0.04, scale=50)
    go = mats.paint("thanos-gold", "#D09A2C", rough=0.3, metal=0.95, edge="#FFEAA8", crease="#3A2410", grain=0.05, bump=0.03)
    su = mats.paint("thanos-suit", "#242C6A", "#1B2254", rough=0.6, sheen=0.3, crease="#0C1030", crease_k=0.8, grain=0.03, bump=0.04, scale=70)
    nz, hz, shz = ch.neck_z, ch.hip_z, ch.sh_z
    T = lambda u: hz + u * (nz - hz)
    c, K = nz + 0.27, 1.32
    sw = ch.sw
    G, gp = big(K, nz)
    # ------------------------------------------------------------ the face: a jaw like a block, a chin in ridges, small eyes under a heavy brow
    ex, ez, ey, zm = 0.064, c + 0.012, -0.122, c - 0.108
    face = s.add(0.09, s.ell((0, 0.010, c + 0.020), (0.150, 0.165, 0.165)), s.box((0, -0.035, c - 0.125), (0.118, 0.105, 0.085), 0.06))
    face = s.add(0.04, face, s.ell((0, -0.118, c - 0.185), (0.088, 0.058, 0.062)), s.mir(s.ell((0.085, -0.105, c - 0.050), (0.045, 0.040, 0.045))))
    face = s.add(0.02, face, s.cap((0, -0.158, c + 0.010), (0, -0.182, c - 0.045), 0.017, 0.027), s.cap((-0.040, -0.146, zm - 0.016), (0.040, -0.146, zm - 0.016), 0.011))
    face = s.cut(0.02, face, s.mir(s.ell((ex, -0.165, ez), (0.042, 0.035, 0.028))))
    face = s.cut(0.004, face, s.mir(s.ell((0.034, -0.15, zm - 0.004), (0.040, 0.06, 0.0042), (0, -9, 0))))  # a mouth turned down
    face = s.groove(face, lambda x, y, z: np.where((y < -0.07) & (z < zm - 0.034), np.abs((x + 0.014) % 0.028 - 0.014), 9.0), 0.0045, 0.005)  # the chin
    face = s.cut(0.005, s.add(0.03, face, s.cap((0, 0.02, nz - 0.03), (0, 0.015, c - 0.12), 0.108, 0.100)), s.half((0, 0, 1), nz - 0.04))
    hd = put(ch, "head", "head", G(face), (-0.27, -0.31, nz - 0.07), gp((0.20, 0.20, c + 0.20)), 0.0034, sk, lambda x, y, z: s.bump(-z, -gp((0, 0, zm - 0.03))[2], -gp((0, 0, zm - 0.10))[2]) * 0.5, deep=(0.006, 0.016, 0.04), keep=0.2)
    ch.head_obj, ch.head_z0, ch.head_h, ch.head_r = hd, nz + 0.04, 0.50, 0.18
    jaw(hd, gp((0, 0, zm))[2], gp((0, 0, c - 0.30))[2], gp((0, -0.09, 0))[1], K)
    put(ch, "mouth-in", "head", G(s.ell((0, -0.098, zm - 0.010), (0.062, 0.040, 0.034))), gp((-0.08, -0.15, zm - 0.06)), gp((0.08, -0.04, zm + 0.04)), 0.005, mats.paint("thanos-mouth", "#2A0F22", rough=0.5, bump=0))
    put(ch, "teeth", "head", G(s.box((0, -0.129, zm + 0.011), (0.050, 0.010, 0.0075), 0.003)), gp((-0.07, -0.15, zm - 0.01)), gp((0.07, -0.10, zm + 0.03)), 0.0022, mats.paint("teeth", "#F4EBDD", rough=0.3, bump=0, grain=0.02))
    for sd, sx in (("L", 1), ("R", -1)):
        at = gp((sx * ex, ey, ez))
        eye(ch, f"eye.{sd}", at, 0.028 * K, ("#2A3E6A", "#9FC4F0"))
        e = ch.feature(f"lid.{sd}", at)
        lid = G(s.both(0.003, s.shell(s.ell((sx * ex, ey, ez), 0.0315), 0.003), s.half((0, 0.30, -1.0), -ez + 0.30 * ey - 0.021)))
        hang(s.mesh(f"{name}-lid.{sd}", lid, tuple(v - 0.06 for v in at), tuple(v + 0.06 for v in at), 0.0026, sk), e)
        b = ch.feature(f"brow.{sd}", gp((sx * 0.062, -0.150, ez + 0.036)))  # the brow is its own piece: it comes down in anger, flies up in shock
        brow = G(s.cap((sx * 0.016, -0.170, ez + 0.027), (sx * 0.112, -0.138, ez + 0.047), 0.018, 0.013))
        hang(s.mesh(f"{name}-brow.{sd}", brow, gp((min(0, sx * 0.15) - 0.01, -0.21, ez - 0.01)), gp((max(0, sx * 0.15) + 0.01, -0.10, ez + 0.08)), 0.0028, sk), b)
    # ------------------------------------------------------------ the helmet: a gold dome with a crest, open at the face, down the cheeks
    hel = s.cut(0.010, s.shell(s.ell((0, 0.012, c + 0.030), (0.166, 0.182, 0.178)), 0.011), s.box((0, -0.22, c - 0.105), (0.114, 0.20, 0.142), 0.045), s.half((0, 0, 1), nz + 0.085))
    hel = s.add(0.012, hel, s.ell((0, 0.010, c + 0.125), (0.015, 0.192, 0.118)))  # a crest from his brow to the back of his head
    put(ch, "helmet", "head", G(hel), gp((-0.21, -0.22, nz + 0.06)), gp((0.21, 0.23, c + 0.25)), 0.0042, go, deep=(0.006, 0.016, 0.04), keep=0.2)
    # ------------------------------------------------------------ the trunk: dark blue, a gold breastplate with shoulders, a gold belt
    torso = s.add(0.14, s.ell((0, 0.0, T(0.66)), (0.47, 0.290, 0.31)), s.ell((0, 0.010, T(0.26)), (0.345, 0.250, 0.27)), s.mir(s.ell((sw, 0.0, shz - 0.03), (0.16, 0.165, 0.14))),
                  s.mir(s.ell((0.20, -0.160, T(0.72)), (0.20, 0.11, 0.14))), s.cap((0, 0.02, T(0.85)), (0, 0.02, nz + 0.02), 0.170, 0.150))
    torso = s.cut(0.01, torso, s.half((0, 0, 1), T(0.06)))
    lo, hi = (-0.80, -0.44, T(0.02)), (0.80, 0.44, nz + 0.20)
    put(ch, "torso", "spine", s.groove(torso, lambda x, y, z: np.where((y < 0) & (z < T(0.47)), np.minimum(np.abs(x), np.abs((z - T(0.10)) % 0.11 - 0.055) + 9 * (np.abs(x) > 0.17)), 9.0), 0.006, 0.006), lo, hi, 0.0085, su)
    plate = s.add(0.03, s.grow(torso, 0.016), s.mir(s.ell((sw + 0.035, 0.0, shz + 0.015), (0.20, 0.20, 0.145))))
    plate = s.cut(0.012, s.both(0.012, plate, s.half((0, 0, -1), -T(0.47))), lambda x, y, z: np.maximum(sw - 0.13 - np.abs(x), z - (shz - 0.055)))  # (the arm comes out from under the shoulder)
    plate = s.groove(plate, lambda x, y, z: np.where(y < 0, np.minimum(np.abs(x), np.abs(z - T(0.62) - 0.45 * np.abs(x))), 9.0), 0.006, 0.007)
    plate = s.add(0.006, plate, s.ring((0, 0.02, nz + 0.01), 0.172, 0.024, 0.95))
    put(ch, "plate", "spine", plate, (-0.82, -0.46, T(0.44)), (0.82, 0.46, nz + 0.20), 0.0085, go)
    zb = T(0.10)
    belt = s.add(0.006, s.ring((0, 0.004, zb), 0.318, 0.028, 0.74, None, 1.9), s.box((0, -0.252, zb), (0.080, 0.018, 0.064), 0.014), s.ell((0, -0.272, zb), (0.036, 0.012, 0.036)))
    put(ch, "belt", "hips", belt, (-0.39, -0.32, zb - 0.10), (0.39, 0.30, zb + 0.10), 0.006, go)
    put(ch, "hips", "hips", s.add(0.05, s.ell((0, 0.0, hz - 0.01), (0.305, 0.225, 0.15)), s.mir(s.ell((ch.hw, 0, hz - 0.07), (0.165, 0.170, 0.12)))), (-0.46, -0.30, hz - 0.26), (0.46, 0.30, hz + 0.19), 0.010, su)
    # ------------------------------------------------------------ arms and legs: gold gauntlets and boots
    for sd, sx in (("L", 1), ("R", -1)):
        sh, el = ch.bone_pts(f"upperarm.{sd}")
        _, wr = ch.bone_pts(f"forearm.{sd}")
        _, hd_ = ch.bone_pts(f"hand.{sd}")
        ua = s.add(0.02, s.ell((sh.x, sh.y, sh.z - 0.03), 0.150), s.cap((sh.x, sh.y, sh.z - 0.06), tuple(el), 0.150, 0.116), s.ell(tuple(el), (0.114, 0.118, 0.114)))
        put(ch, f"ua.{sd}", f"upperarm.{sd}", ua, *around((sh, el), 0.19), 0.0075, su)
        mid = sh.lerp(el, 0.56)
        put(ch, f"band.{sd}", f"upperarm.{sd}", s.ring(tuple(mid), 0.128, 0.016, 1.0, None, 2.2), *around((mid,), 0.19), 0.0045, go)
        P_ = lambda t: tuple(wr.lerp(el, t))
        ga = s.add(0.015, plates(s.cap(P_(-0.02), P_(0.78), 0.102, 0.128), wr.z, 0.072, 0.004), s.cap(P_(0.66), P_(0.84), 0.126, 0.156), s.ell(P_(0.02), (0.110, 0.110, 0.026)))
        put(ch, f"fa.{sd}", f"forearm.{sd}", s.add(0.012, s.cap(tuple(el), P_(0.7), 0.112, 0.108), ga), *around((el, wr), 0.20), 0.0065, go)
        w = 0.55 * ch.hand_len
        pm = (wr + hd_) / 2
        palm = s.add(0.022, s.ell(tuple(pm), (0.038, w * 0.50, 0.072)), s.ell(tuple(hd_), (0.032, w * 0.52, 0.034)), s.box((wr.x + sx * 0.022, wr.y, pm.z), (0.016, w * 0.40, 0.048), 0.010))
        put(ch, f"palm.{sd}", f"hand.{sd}", palm, *around((wr, hd_), 0.11), 0.0055, go)
        fingers(ch, sd, 0.0220, go, 0.0048)
        th, kn = ch.bone_pts(f"thigh.{sd}")
        _, an = ch.bone_pts(f"shin.{sd}")
        bar(ch, f"thigh.{sd}", f"thigh.{sd}", th, kn, 0.190, 0.140, 0.0085, su, pad=0.05)
        shin = plates(s.cap((kn.x, 0, kn.z - 0.03), (an.x, 0, an.z + 0.03), 0.150, 0.116), kn.z, 0.11, 0.004)
        shin = s.add(0.018, shin, s.ell((kn.x, -0.094, kn.z + 0.005), (0.105, 0.066, 0.120)), s.ring((an.x, 0, an.z + 0.10), 0.122, 0.015))
        put(ch, f"shin.{sd}", f"shin.{sd}", shin, *around((kn, an), 0.22), 0.0075, go)
        q = 1.5
        shoe = s.add(0.045, s.ell((an.x, 0.012 * q, 0.074 * q), (0.072 * q, 0.080 * q, 0.070 * q)), s.ell((an.x + sx * 0.010, -0.125 * q, 0.054 * q), (0.072 * q, 0.110 * q, 0.050 * q)))
        shoe = s.add(0.008, shoe, s.both(0.006, s.grow(shoe, 0.010), s.half((0, 0, 1), 0.034)))
        put(ch, f"shoe.{sd}", f"foot_ik.{sd}", s.cut(0.005, shoe, s.half((0, 0, 1), 0.0)), (an.x - 0.18, -0.40, -0.01), (an.x + 0.18, 0.19, 0.27), 0.0068, go)
    return ch


def lerp(a, b, t):
    return a + (b - a) * t
