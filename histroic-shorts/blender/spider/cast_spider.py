# The cast of the Spider-Man variants Short as 3D people (the owner, December 25, 2026: "lets keep the 3d ones like dr Doom"): our own
# fan-made toy models, sculpted and painted like the Doom Short's people (doom/people.py: one body built like a person) and hung on
# the same rig. The 2D cards of the first preview are the design each one is built from (out/spider/look-three-v1.jpg, t-cast2.jpg).
#   spiderman  red and blue, web lines, white lenses with a black rim, a black spider (big=True: Ben Reilly's, across the chest)
#   scarlet    all red, a blue hoodie with no sleeves and its hood down, a big black spider on it, a belt of pouches, wrist cartridges
#   noir       all black, round goggles on a strap, a leather coat to the knee
#   s2099      navy, red pointed lenses, a red spider across the chest, fins on the forearms, claws, a pale foil down the back
#   and the people around them: peter, peternoir, may, vulture, miguel, stone, delgato, goblin (and his glider)
# Two who change into each other on one spot (peternoir and noir, miguel and s2099, scarlet and spiderman) have the same skeleton.
import math
import os
import re
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "doom"), os.path.join(HERE, "..", "looktest"), os.path.join(HERE, "..", "lib")]
import scommon as S
import mats
import sculpt as s
import people as PP
from cast import around, put, turned
from cast_doom import drape
from people import CAP, STRANDS, EX, EY, EZ, Person, locks

HERO = dict(shoulders=0.225)          # Peter, Ben and the Noir Peter: one build
MIG = dict(shoulders=0.232)           # Miguel, in and out of the suit
flat = lambda f: (lambda X, Y, Z: np.where(Y < 0, f(X, 0 * Y, Z), 9.0))  # a drawing (in x and z) on the front of a body


def cloth(name, a, b=None, crease="#10141E", **k):
    return mats.paint(name, a, b, **dict(dict(rough=0.62, sheen=0.35, crease=crease, crease_k=0.8, grain=0.03, bump=0.04, scale=80), **k))


def leather(name, a, **k):
    return mats.paint(name, a, **dict(dict(rough=0.42, sheen=0.15, crease="#050608", crease_k=0.8, edge="#7A86A0", edge_k=0.16, grain=0.04, bump=0.05, scale=60), **k))


INK = lambda: mats.paint("sp-ink", "#0B0B0E", rough=0.5, bump=0.02)
WHITE = lambda: mats.glow("sp-lens", "#F2F4F8", 0.9)


def recolor(ch, pat, m):
    for o in S.D.bits(ch, lambda n: re.search(pat, n[len(ch.name) + 1:])):
        o.data.materials[0] = m


def narrow(ch, k=0.92):
    """His head a little narrower: everything sculpted on it afterwards follows."""
    ch.HM = ch.HM @ Matrix.Diagonal((k, 1.0, 1.0, 1.0))
    return ch


# ------------------------------------------------------------------ a masked head
def vesica(cx, cz, L, w, tilt):
    """A lens with two points, as a drawing: L long, w wide (halves), its outer end tilted up by `tilt` degrees."""
    a = math.radians(tilt)
    ux, uz = math.cos(a), math.sin(a)
    R = (L * L + w * w) / (2 * w)
    d = R - w

    def f(x, y, z):
        px, pz = x - cx, z - cz
        u, v = px * ux + pz * uz, -px * uz + pz * ux
        return np.maximum(np.hypot(u, v - d), np.hypot(u, v + d)) - R
    return f


def masked(ch, m, mask=None, jaw=1.0, nose=1.0):
    """A head under a mask: the skull, the jaw, a nose and brows that show through the cloth, and no mouth (a masked hero acts with
    his lenses, his head and his body). Returns its clay, for what is worn on it."""
    narrow(ch, 0.94)
    neck = 0.050 * ch.H / 1.8 / (0.0445 * ch.k)
    f = s.add(0.09, s.ell((0, 0.012, 1.352), (0.136, 0.143, 0.140)), s.ell((0, -0.022, 1.250), (0.108 * jaw, 0.112, 0.098)))
    f = s.add(0.05, f, s.ell((0, -0.092, 1.180), (0.038, 0.032, 0.026)), s.mir(s.ell((0.058, -0.080, 1.240), (0.036, 0.030, 0.034))))
    f = s.add(0.03, f, s.cap((0, -0.124, 1.290), (0, -0.138, 1.256), 0.012 * nose, 0.016 * nose), s.mir(s.cap((0.022, -0.124, 1.342), (0.085, -0.104, 1.346), 0.012, 0.008)))
    f = s.add(0.012, f, s.cap((0, 0.006, 1.12), (0, 0.012, 1.20), 0.045 * neck, 0.044 * neck))
    hd = ch.headpiece("head", f, (-0.18, -0.19, 0.90), (0.18, 0.18, 1.52), 0.0028, m, mask, deep=(0.006, 0.015, 0.035), keep=0.25)
    ch.head_obj, ch.head_z0, ch.head_h, ch.head_r = hd, ch.hp((0, 0, 1.15))[2], 0.35 * ch.k, 0.14 * ch.k
    return f


def worn(ch, nm, clay, drawing, off, t, m, to=None, vox=0.0018, box=((-0.17, -0.21, 1.20), (0.17, 0.0, 1.42))):
    """Something flat on the mask: the head's own surface, `off` out and t thick, where the drawing is."""
    return ch.headpiece(nm, s.both(0.0015, s.shell(s.grow(clay, off), t), drawing), box[0], box[1], vox, m, to=to, keep=0.5)


def lenses(ch, clay, shape, m, rim=None, edge=0.008):
    """Two lenses on one empty ("lens": scommon.lens narrows them). shape: the drawing of the one on his left."""
    e = ch.feature("lens", ch.hp((0, EY - 0.03, EZ)))
    both_ = s.mir(shape)
    if rim is not None:
        worn(ch, "lens-rim", clay, flat(s.grow(both_, edge)), 0.0020, 0.0016, rim, to=e)
    worn(ch, "lens", clay, flat(both_), 0.0042, 0.0018, m, to=e)
    return e


def spider(cz, k, long=1.0, r=None):
    """A spider as a drawing on the chest: its middle at the height cz, k times the size of the small one."""
    P = lambda x, z: (x * k, 0.0, cz + z * k)
    r = r or max(0.0045, 0.0036 * k)
    parts = [s.ell(P(0, -0.022), (0.013 * k, 9.0, 0.024 * k)), s.ell(P(0, 0.010), (0.010 * k, 9.0, 0.013 * k))]
    for a, b, c in (((0.006, 0.016), (0.026, 0.046), (0.038, 0.074 * long)), ((0.008, 0.012), (0.040, 0.030), (0.062, 0.050 * long)),
                    ((0.008, 0.004), (0.040, -0.006), (0.060, -0.040 * long)), ((0.006, -0.004), (0.026, -0.032), (0.036, -0.078 * long))):
        parts += [s.cap(P(*a), P(*b), r), s.cap(P(*b), P(*c), r, r * 0.6)]
    return flat(s.mir(s.add(0.001, *parts)))


def finish(ch):
    return S.rest_attr(ch)


# ------------------------------------------------------------------ the three, and the Spider-Man they are measured against
def spiderman(name="spidey", big=False):
    ch = Person(name, 1.80, 7.2, **HERO)
    red2 = cloth(name + "-suit", "#C4161C", "#1D3FA6", crease="#3A0810")
    red = cloth("sp-red", "#C4161C", crease="#4A0810")

    def blue(x, y, z):  # red: the shoulders and the top of the chest, a strip down his middle that narrows to the belt, the belt
        u = (z - ch.hip_z) / (ch.neck_z - ch.hip_z)
        side = s.bump(np.abs(x), 0.060 + 0.070 * s.bump(u, 0.28, 0.64), 0.072 + 0.070 * s.bump(u, 0.28, 0.64))
        return np.where(u > 0.66, 0.0, np.where(np.abs(u - 0.115) < 0.035, 0.0, np.where(u < 0.08, 1.0, side)))
    clay = masked(ch, red)
    lenses(ch, clay, vesica(0.060, 1.308, 0.052, 0.031, 22), WHITE(), INK())
    body = ch.body(red2, red, red, mask=blue, cuffs=False, build=0.97)
    ch.patch("spider", body, spider(ch.T(0.70), 1.75 if big else 0.95, 1.25 if big else 1.0), 0.0032, 0.0028, INK(), vox=0.0022)
    hc = (ch.hp((0, -0.16, 1.30)), ch.k)
    for o in S.D.bits(ch, lambda n: n.endswith("-head")):
        o.data.materials[0] = S.webbed(cloth(name + "-mask", "#C4161C", crease="#4A0810"), head=hc)
    S.webbed(red)
    S.webbed(red2)
    return finish(ch)


def scarlet(name="scarlet"):
    ch = Person(name, 1.80, 7.2, **HERO)
    red = cloth("sc-red", "#B8141A", crease="#40070C")
    blue = cloth("sc-blue", "#2448B4", crease="#0C1A50", rough=0.8, sheen=0.5, bump=0.07)
    dark = leather("sc-dark", "#262B36")
    silver = mats.paint("sc-silver", "#B9BEC6", rough=0.3, metal=0.9, edge="#FFFFFF", crease="#2A2E36", grain=0.05, bump=0.03)
    clay = masked(ch, red)
    lenses(ch, clay, vesica(0.066, 1.310, 0.054, 0.033, 20), WHITE(), INK(), 0.008)
    ch.body(red, red, red, cuffs=False, build=0.97)
    q, nz, shz, sw, bz, T = ch.H / 1.8, ch.neck_z, ch.sh_z, ch.sw, ch.belt_z, ch.T
    lo, hi = (-sw - 0.12, -0.28 * q, bz - 0.04), (sw + 0.12, 0.28 * q, nz + 0.12)
    # the hoodie: no sleeves, from the belt to a collar, its hood lying on his shoulders behind his neck
    cutr = lambda x, y, z: np.maximum(np.maximum(bz + 0.018 - z, z - (nz + 0.030)), np.abs(x) - (sw - 0.014))
    ch.hung(s.mesh(f"{name}-hoodie", s.both(0.004, s.shell(s.grow(ch.whole, 0.011), 0.006), cutr), lo, hi, 0.0042, blue, keep=0.3))
    hood = s.both(0.012, s.ring((0, 0.040, nz + 0.010), 0.082, 0.036, 0.85, (-16, 0, 0), 1.25), s.half((0, -1, 0), 0.035))
    put(ch, "hood", "chest", hood, (-0.20, -0.06, nz - 0.08), (0.20, 0.22, nz + 0.12), 0.004, blue, keep=0.3)
    ch.patch("spider", ch.whole, spider(T(0.60), 2.0, 1.3), 0.0175, 0.0028, INK(), vox=0.0024)
    (a, b, c) = ch.girth
    pouches = [s.box((sx * x, c - (b + 0.012) * math.sqrt(max(0.05, 1 - (x / (a + 0.012)) ** 2)), bz), (0.021, 0.014, 0.026), 0.006) for x in (0.045, 0.105) for sx in (1, -1)]
    ch.belt(dark, 0.013, 1.7, pouches)
    for sd, sx in (("L", 1), ("R", -1)):
        el, wr = ch.bone_pts(f"forearm.{sd}")
        p = wr.lerp(el, 0.16)
        put(ch, f"shooter.{sd}", f"forearm.{sd}", s.ring(tuple(p), 0.037 * q, 0.010, 1.0, None, 2.6), *around((p,), 0.07), 0.003, silver, keep=0.5)
        kn, an = ch.bone_pts(f"shin.{sd}")
        p = an.lerp(kn, 0.22)
        strap = s.add(0.004, s.ring(tuple(p), 0.050 * q, 0.007, 1.0, None, 3.2), s.box((p.x + sx * 0.052 * q, 0, p.z), (0.014, 0.028, 0.030), 0.006))
        put(ch, f"ankle.{sd}", f"shin.{sd}", strap, *around((p,), 0.10), 0.0035, dark, keep=0.5)
    return finish(ch)


def coat(ch, m, hem=None, nm="coat", gap=0.022, flare=1.0, open_top=True, slit=True, collar=False, sleeves=True, t=0.012):
    """A coat in one piece of cloth (the owner, December 24, 2026: "make the coat one part"): over the trunk it bends with the body;
    from the belt down to `hem` (a height; None: it ends at the belt, a vest) it is a skirt that swings with the thighs (the rig's
    skirt bones: the person is made with skirt=True). open_top: its fronts stand apart in a V; slit: the skirt is open in front."""
    q = ch.H / 1.8
    nz, sw, bz = ch.neck_z, ch.sw, ch.belt_z
    (a, b, c) = ch.girth
    t *= q
    lo, hi = (-sw - 0.13, -0.30 * q, bz - 0.05), (sw + 0.13, 0.30 * q, nz + 0.12)
    low = bz - (0.012 if hem is not None else -0.004)
    up = s.both(0.004, s.shell(s.grow(ch.whole, t), 0.0045), lambda x, y, z: np.maximum(low - z, z - (nz + 0.034)))
    if open_top:
        up = s.cut(0.006, up, lambda x, y, z: np.where(y < 0, np.abs(x) - gap * q - 0.085 * q * s.bump(z, bz + 0.30 * (nz - bz), nz - 0.02), 9.0))
    if not sleeves:
        up = s.both(0.004, up, lambda x, y, z: np.abs(x) - (sw - 0.014))
    ch.hung(s.mesh(f"{ch.name}-{nm}", up, lo, hi, 0.0042, m, keep=0.3))
    if collar:  # a collar turned down round the neck, open in front
        col = s.both(0.01, s.ring((0, 0.022, nz + 0.012), 0.072 * q, 0.020 * q, 0.9, (-10, 0, 0), 1.3), lambda x, y, z: np.where(y < -0.02, gap * q + 0.02 - np.abs(x), -1.0) if open_top else -1.0 + 0 * x)
        put(ch, f"{nm}-collar", "chest", col, (-0.16, -0.14, nz - 0.06), (0.16, 0.16, nz + 0.10), 0.0035, m, keep=0.4)
    if sleeves:
        recolor(ch, r"^arm\.", m)
    if hem is None:
        return
    hz, r0 = ch.hip_z, a + t + 0.004
    sq = (b + t + 0.004) / r0 * 1.04
    prof = turned([(hem - 0.01, 0.212 * q * flare), ((hem + hz) / 2, 0.202 * q * flare), (hz - 0.03, 0.184 * q), (bz + 0.014, r0)], (0, c))
    sk = lambda x, y, z: prof(x, c + (y - c) / sq, z) * sq
    wav = lambda x, y, z: 0.007 * q * np.sin(9 * np.arctan2(y - c, x) + 1.0) * s.bump(-z, -(hz - 0.02), -(hem + 0.05))
    skirt = s.both(0.005, s.shell(s.push(sk, wav), 0.0045), s.half((0, 0, 1), bz + 0.006), s.half((0, 0, -1), -hem))
    if slit:
        skirt = s.cut(0.004, skirt, lambda x, y, z: np.maximum(np.abs(x) - gap * q - 0.045 * q * s.bump(-z, -bz, -hem), y))
    o = s.mesh(f"{ch.name}-{nm}-skirt", skirt, (-0.36 * q * flare, -0.32 * q * flare, hem - 0.02), (0.36 * q * flare, 0.32 * q * flare, bz + 0.03), 0.0048, m, keep=0.3)
    ch.rig.skin(o, bz, hem, ch.hw)


def noir(name="noir"):
    ch = Person(name, 1.80, 7.2, skirt=True, **HERO)
    black = cloth("nr-black", "#14161C", crease="#040506")
    hide = leather("nr-coat", "#1D2230")
    boots = leather("nr-boot", "#101216")
    clay = masked(ch, black)
    brown = leather("nr-strap", "#4A3526", edge="#B09070")
    worn(ch, "strap", clay, lambda X, Y, Z: np.abs(Z - 1.304) - 0.011, 0.0012, 0.0014, brown, box=((-0.17, -0.21, 1.26), (0.17, 0.19, 1.35)))
    rim = mats.paint("nr-rim", "#9AA0A8", rough=0.3, metal=0.85, edge="#FFFFFF", crease="#22262C", grain=0.04, bump=0.02)
    lenses(ch, clay, lambda x, y, z: np.hypot(x - 0.056, z - 1.304) - 0.031, mats.glow("nr-lens", "#E4EAF0", 0.8), rim, 0.008)
    ch.body(black, boots, boots, build=0.98)
    (a, b, c), bz = ch.girth, ch.belt_z
    ch.belt(brown, 0.012, 1.7, (s.box((0, c - b - 0.010, bz), (0.022, 0.008, 0.022), 0.004),))
    coat(ch, hide, ch.knee_z - 0.06, flare=1.05)
    return finish(ch)


def s2099(name="s2099"):
    ch = Person(name, 1.88, 7.3, **MIG)
    navy = cloth("m99-navy", "#101E66", crease="#040824", edge="#4E6EDC", edge_k=0.18, rough=0.5)
    red = mats.glow("m99-red", "#F01A12", 1.3)
    bone = mats.paint("m99-claw", "#E8E2D0", rough=0.35, crease="#6A5A40", bump=0.02)
    clay = masked(ch, navy, jaw=0.97)
    lenses(ch, clay, vesica(0.060, 1.312, 0.054, 0.017, 26), red)
    body = ch.body(navy, navy, navy, cuffs=False)
    q, nz, shz, T = ch.H / 1.8, ch.neck_z, ch.sh_z, ch.T
    ch.patch("spider", body, spider(T(0.66), 2.1, 1.35, 0.0075), 0.0032, 0.0028, red, vox=0.0024)
    for sd, sx in (("L", 1), ("R", -1)):
        el, wr = ch.bone_pts(f"forearm.{sd}")
        fins = []
        for i in range(3):  # three fins down the outside of each forearm
            p = wr.lerp(el, 0.24 + 0.24 * i) + Vector((sx * 0.026 * q, 0.012, 0))
            fins.append(s.cap(tuple(p), tuple(p + Vector((sx * 0.052, 0.020, -0.040))), 0.013, 0.002, 0.55))
        put(ch, f"fins.{sd}", f"forearm.{sd}", s.add(0.004, *fins), *around((el, wr), 0.11), 0.0028, navy, keep=0.5)
        claws(ch, sd, bone)
    # the foil down his back: from the shoulders to the backs of his knees, thin, pale, torn at its hem
    cy, hk = 0.060, ch.H / 2.0
    zs = [ch.knee_z + 0.02, 0.42 * ch.H, 0.58 * ch.H, shz - 0.08, shz + 0.01, nz + 0.01]
    cp = turned(list(zip(zs, [r * hk for r in (0.34, 0.33, 0.30, 0.285, 0.24, 0.13)])), (0, cy))
    cp2 = lambda x, y, z: cp(x, cy + (y - cy) / 0.55, z) * 0.55
    front_ = lambda x, y, z: y - np.interp(z, [0.2, shz - 0.14, shz - 0.02, nz + 0.02], [0.085, 0.080, 0.03, -0.02])
    torn = lambda x, y, z: (zs[0] + 0.07 + 0.09 * np.abs(np.sin(5.0 * np.arctan2(y - cy, x)))) - z
    foil = s.both(0.006, s.shell(cp2, 0.0045), lambda x, y, z: -front_(x, y, z), torn)
    o = s.mesh(f"{name}-foil", foil, (-0.40 * hk, -0.05, zs[0] - 0.02), (0.40 * hk, 0.30 * hk + 0.08, nz + 0.05), 0.006, sheer("m99-foil", "#8FCBFF", 0.55), keep=0.3)
    drape(ch, o, shz - 0.10, zs[0], "chest", "hips", 0.85)
    return finish(ch)


def claws(ch, sd, m):
    """A claw on every fingertip (pieces named claw*: a take can keep them out of the picture until he has them)."""
    for i in range(4):
        a, b = ch.bone_pts(f"f{i}b.{sd}")
        tip = b + (b - a).normalized() * 0.026 + Vector((0, -0.004, 0))
        put(ch, f"claw{i}.{sd}", f"f{i}b.{sd}", s.cap(tuple(b), tuple(tip), 0.0062, 0.0012), *around((b, tip), 0.012), 0.0014, m, keep=0.6)


def sheer(name, col, alpha):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    p.inputs["Base Color"].default_value, p.inputs["Alpha"].default_value, p.inputs["Roughness"].default_value = mats.hexc(col), alpha, 0.3
    p.inputs["Emission Color"].default_value, p.inputs["Emission Strength"].default_value = mats.hexc(col), 0.25
    return S.D.blended(m, cull=False)


# ------------------------------------------------------------------ the people around them
def hair_short(ch, m, seed=5, part=-0.25, length=0.060, sweep=(0.02, -0.066, 1.456)):
    """Short hair with a side parting, the front swept across."""
    rng = np.random.default_rng(seed)
    top = locks(rng, lambda d: (0.9 * (1 if d.x > part else -1) + d.x, -0.12 + d.y * 0.45, -0.6), lambda d: length, w=0.0135, lift=0.006)
    front = s.ell(sweep, (0.108, 0.072, 0.036), (-12, 0, 7))
    return ch.headpiece("hair", s.push(s.add(0.012, CAP, *top, front), STRANDS), (-0.22, -0.21, 1.17), (0.22, 0.22, 1.60), 0.0030, m, deep=(0.005, 0.012, 0.028), keep=0.2)


def hair_spiky(ch, m, seed=7):
    """Black hair that stands up in points."""
    rng = np.random.default_rng(seed)
    short = locks(rng, lambda d: (0.3 * d.x, 0.5, 0.5), lambda d: 0.045, w=0.013, lift=0.010)
    yy = lambda x: -0.018 - 0.128 * math.sqrt(max(0.05, 1 - (x / 0.150) ** 2))
    spikes = [s.lock((x, yy(x) + 0.030 + dy, 1.455), (x * 1.06, yy(x) - 0.010 + dy, 1.482 + 0.008 * rng.random()), (x * 1.14 + 0.010 * (rng.random() - 0.5), yy(x) + 0.012 + dy, 1.510 + 0.012 * rng.random()), 0.017, 6)
              for dy in (0.0, 0.065, 0.130) for x in np.linspace(-0.092, 0.092, 6)]
    return ch.headpiece("hair", s.push(s.add(0.008, CAP, *short, s.add(0.012, *spikes)), STRANDS), (-0.22, -0.21, 1.17), (0.22, 0.22, 1.64), 0.0030, m, deep=(0.005, 0.012, 0.028), keep=0.2)


def hair_back(ch, m, seed=21, length=0.085):
    """Combed straight back off the forehead, long on the neck."""
    rng = np.random.default_rng(seed)
    back = locks(rng, lambda d: (0.12 * d.x, 0.9, -0.3), lambda d: length, w=0.013, lift=0.004)
    sweep = s.add(0.03, s.ell((0, -0.050, 1.452), (0.116, 0.085, 0.040), (-14, 0, 0)), s.ell((0, 0.035, 1.470), (0.112, 0.105, 0.036)), s.ell((0, 0.130, 1.300), (0.105, 0.050, 0.100)))
    return ch.headpiece("hair", s.push(s.add(0.016, CAP, *back, sweep), STRANDS), (-0.22, -0.21, 1.15), (0.22, 0.24, 1.58), 0.0030, m, deep=(0.005, 0.012, 0.028), keep=0.2)


def civilian(name, H, heads, skin_, hair=None, shirt="#E8E4DA", trousers="#2A3A66", shoes="#3A2A20", iris=("#4A3420", "#9A7A4A"), brow_m=None, build=1.0, female=False, spec=None, **face):
    """Somebody in clothes: a shirt down to the belt, trousers (or stockings) below it, shoes; bare hands. hair: (function, material).
    Returns the person and the skin (for ears, a beard)."""
    ch = Person(name, H, heads, female=female, **(spec or {}))
    narrow(ch)
    sk = mats.paint(name + "-skin", *skin_, rough=0.62, sss=0.35, crease="#A0483C", crease_k=0.45, grain=0.04, bump=0.03, scale=60)
    hm = hair[1] if hair else brow_m
    # a face that looks like a person's (the owner, December 25, 2026: "the faces are kinda weird ... more natural"): the eye's opening is
    # an almond less than half as high as it is wide, the lid rests on the top of the iris, the brows sit close over the eyes, the cheeks
    # are flatter, the lips are closed and have their colour, and the head is narrower than the ball the Doom cast's heads are
    ch.head(sk, **dict(dict(er=0.0295, eye=(0.0285, 0.0158, 6), cheek=0.72, slit=0.0022, iris=iris, brow_m=hm, brow_w=0.0068, brow_dz=-0.024, lip=0.65, lid_open=-10, nose=0.9), **face))
    if hair:
        hair[0](ch, hair[1])
    suit = cloth(name + "-clothes", shirt, trousers)
    ch.body(suit, sk, leather(name + "-shoes", shoes), legs=True, cuffs=False, build=build, trousers=True)
    recolor(ch, r"^glove\.", cloth(name + "-sleeve", shirt))
    return ch, sk


def peter(name="peter"):
    hr = PP.hairm("pt-hair", "#5A3A22", "#7A5230")
    ch, sk = civilian(name, 1.80, 7.2, ("#C9967A", "#A8503E"), (hair_short, hr), "#E8E2D6", "#2C4478", "#4A3020", iris=("#4A3420", "#A07848"), spec=dict(skirt=True, **HERO), jaw=0.98, chin=1.1)
    tan = cloth("pt-jacket", "#A8783E", crease="#4A3010", rough=0.8, bump=0.07)
    coat(ch, tan, ch.hip_z - 0.085, nm="jacket")
    recolor(ch, r"^glove\.", tan)
    return finish(ch)


def peternoir(name="peternoir"):
    hr = PP.hairm("pn-hair", "#4A3020", "#6A4628")
    ch, sk = civilian(name, 1.80, 7.2, ("#C9967A", "#A8503E"), None, "#DCD6C6", "#2A2420", "#2A1C16", brow_m=hr, spec=dict(skirt=True, **HERO), jaw=0.98, chin=1.1)
    ch.headpiece("hair", s.push(CAP, STRANDS), (-0.22, -0.21, 1.17), (0.22, 0.22, 1.56), 0.0030, hr, deep=(0.005, 0.012, 0.028), keep=0.2)
    cap = s.both(0.008, s.add(0.012, s.ell((0, 0.012, 1.452), (0.156, 0.164, 0.056)), s.ell((0, -0.150, 1.420), (0.092, 0.078, 0.011), (12, 0, 0))), s.half((0, 0, -1), -1.404))
    ch.headpiece("cap", cap, (-0.20, -0.26, 1.38), (0.20, 0.20, 1.54), 0.0032, cloth("pn-cap", "#4A3A2C", crease="#1A120C", rough=0.9, bump=0.1), keep=0.3)
    coat(ch, cloth("pn-vest", "#5A3C28", crease="#22140A", rough=0.85, bump=0.08), None, nm="vest", sleeves=False, collar=False)
    return finish(ch)


def may(name="may"):
    hr = PP.hairm("may-hair", "#B8BCC4", "#E0E2E8", "#6A6E78")
    def bun(ch, m):
        rng = np.random.default_rng(31)
        top = locks(rng, lambda d: (0.2 * d.x, 0.8, 0.1), lambda d: 0.07, w=0.014, lift=0.006)
        ch.headpiece("hair", s.push(s.add(0.014, CAP, *top, s.ell((0, -0.055, 1.455), (0.118, 0.075, 0.036), (-10, 0, 0)), s.ell((0, 0.075, 1.535), (0.058, 0.058, 0.050))), STRANDS),
                     (-0.22, -0.21, 1.17), (0.22, 0.26, 1.62), 0.0030, m, deep=(0.005, 0.012, 0.028), keep=0.2)
    ch, sk = civilian(name, 1.58, 6.6, ("#D2A68E", "#B0605A"), (bun, hr), "#E6DCC4", "#C9A88A", "#4A2A30", iris=("#3A5A7A", "#9AC0DA"), female=True, spec=dict(skirt=True, shoulders=0.200, hips=0.105, hand_k=1.3),
                      jaw=0.96, chin=0.9, nose=0.82, lip=0.75, brow_w=0.0048, lash=mats.paint("lash", "#2A1A14", rough=0.6, bump=0))
    plum = cloth("may-plum", "#6A2A58", crease="#28081E", rough=0.85, bump=0.08)
    coat(ch, plum, ch.knee_z - 0.03, nm="dress", slit=False, collar=False, gap=0.016)
    recolor(ch, r"^glove\.", plum)
    return finish(ch)


def ears(ch, sk, up=0.11):
    """Ears that end in a point."""
    ch.headpiece("ears", s.mir(s.cap((0.136, 0.014, 1.296), (0.168, 0.040, 1.296 + up), 0.017, 0.003, 0.5)), (-0.21, -0.03, 1.26), (0.21, 0.09, 1.45), 0.0024, sk, keep=0.4)


def vulture(name="vulture"):
    grey = mats.paint("vl-brow", "#3A3E3A", rough=0.7, bump=0.05)
    ch, sk = civilian(name, 1.95, 7.6, ("#A9B4A2", "#7E8A7A"), None, "#17181C", "#131418", "#0C0C0E", iris=("#8A8A2A", "#D8D060"), brow_m=grey, build=0.9, spec=dict(skirt=True, shoulders=0.205),
                      eye=(0.021, 0.0095, 10), jaw=0.90, chin=1.25, nose=1.5, brow=0.5, brow_w=0.0075, lip=0.1, lid_open=-6)
    ears(ch, sk)
    black = cloth("vl-coat", "#1A1B21", crease="#040406", rough=0.8)
    coat(ch, black, ch.knee_z - 0.10, slit=False, gap=0.012, flare=1.05)
    recolor(ch, r"^glove\.", black)
    return finish(ch)


def labcoat(ch, name):
    white = cloth(name + "-coat", "#E6E8EC", crease="#7A86A8", crease_k=0.6, rough=0.7)
    coat(ch, white, ch.knee_z + 0.03, gap=0.030)
    recolor(ch, r"^glove\.", white)


def miguel(name="miguel"):
    hr = mats.paint("mg-hair", "#0B0B10", "#16161E", rough=0.8, crease="#030305", bump=0.1, scale=30)  # (no sheen: under the lab's white light black hair with a sheen went grey)
    ch, sk = civilian(name, 1.88, 7.3, ("#B67C52", "#8E4A38"), (hair_spiky, hr), "#1F8A84", "#1C2234", "#101218", iris=("#3A2414", "#8A5A2A"), spec=dict(skirt=True, **MIG), jaw=1.03, chin=1.15, nose=1.0, brow=0.3, brow_w=0.0070)
    labcoat(ch, name)
    bone = mats.paint("m99-claw", "#E8E2D0", rough=0.35, crease="#6A5A40", bump=0.02)
    for sd in "LR":
        claws(ch, sd, bone)
    ch.headpiece("fangs", s.mir(s.cap((0.0135, -0.1175, 1.2125), (0.0135, -0.1195, 1.1930), 0.0040, 0.0008)), (-0.03, -0.14, 1.18), (0.03, -0.10, 1.23), 0.0012, bone, keep=0.7).hide_render = True  # (a take lets them be seen once he has them)
    return finish(ch)


def stone(name="stone"):
    hr = PP.hairm("st-hair", "#9A9EA6", "#D0D4DA", "#4A4E58")
    ch, sk = civilian(name, 1.93, 7.5, ("#C9A088", "#A0584A"), (hair_back, hr), "#E4E6EA", "#16171C", "#0C0C0E", iris=("#4A5A6A", "#A0B8CC"), build=1.05, spec=dict(skirt=True, shoulders=0.240),
                      jaw=1.06, chin=1.2, nose=1.15, brow=0.5, brow_w=0.0070, lip=0.3)
    black = cloth("st-suit", "#17181E", crease="#040406")
    ch.patch("tie", ch.trunk, flat(s.box((0, 0, ch.T(0.60)), (0.017, 9.0, 0.15), 0.005)), 0.003, 0.003, mats.paint("st-tie", "#C9962A", rough=0.4, sheen=0.4, crease="#5A3A08", bump=0.03))
    coat(ch, black, ch.hip_z - 0.10, nm="jacket", gap=0.020)
    recolor(ch, r"^glove\.", black)
    return finish(ch)


def delgato(name="delgato"):
    dark = PP.hairm("dg-beard", "#2A1C16", "#4A3224", "#0C0806")
    ch, sk = civilian(name, 1.72, 6.9, ("#BE8E6E", "#9A5644"), None, "#B8501E", "#1C2030", "#101218", brow_m=dark, build=1.12, spec=dict(skirt=True, shoulders=0.238), jaw=1.08, chin=1.1, nose=1.1, brow_w=0.0075)
    # (no beard: a shell of the jaw read as a mask, and cut down to the chin as a black patch; he is the bald one in dark glasses)
    shades = s.add(0.004, s.mir(s.box((0.052, -0.134, 1.302), (0.034, 0.010, 0.021), 0.009)), s.box((0, -0.134, 1.308), (0.05, 0.006, 0.005), 0.003), s.mir(s.cap((0.086, -0.126, 1.308), (0.142, 0.0, 1.300), 0.0042)))
    ch.headpiece("shades", shades, (-0.17, -0.17, 1.26), (0.17, 0.03, 1.34), 0.0020, mats.paint("dg-shades", "#08080A", rough=0.12, coat=1.0, bump=0), keep=0.5)
    labcoat(ch, name)
    return finish(ch)


def goblin(name="goblin"):
    grn = cloth("gb-suit", "#4E9A32", "#6A2C96", crease="#143A0C")
    pur = cloth("gb-purple", "#6A2C96", crease="#22083A")
    ch = narrow(Person(name, 1.85, 7.2, shoulders=0.230))
    sk = mats.paint("gb-skin", "#5FA83A", "#3E7A22", rough=0.5, sss=0.15, crease="#1E4A14", crease_k=0.7, grain=0.05, bump=0.05, scale=60)
    ch.head(sk, er=0.026, eye=(0.024, 0.0105, 14), cheek=0.7, slit=0.0022, iris=("#B89A0A", "#F4E050"), brow_m=mats.paint("gb-brow", "#2A5A1A", rough=0.7, bump=0.05), brow_w=0.0085, brow_dz=-0.020, lip=0.15, lid_open=-6, jaw=1.0, chin=1.45, nose=1.6, brow=0.8)
    ears(ch, sk, 0.15)
    hat = s.add(0.02, s.cut(0.012, s.ell((0, 0.018, 1.364), (0.153, 0.156, 0.152)), s.box((0, -0.16, 1.250), (0.118, 0.13, 0.135), 0.05), s.half((0, -0.25, 1.0), 1.236)),
                s.lock((0, 0.04, 1.49), (0.02, 0.16, 1.57), (0.05, 0.27, 1.47), 0.034, 6))
    ch.headpiece("cap", hat, (-0.22, -0.21, 1.17), (0.22, 0.34, 1.64), 0.0032, pur, deep=(0.005, 0.012, 0.028), keep=0.25)
    ch.body(grn, pur, pur, mask=lambda x, y, z: ((z > ch.hip_z - 0.085) & (z < ch.neck_z + 0.02)) * 1.0)
    (a, b, c), bz = ch.girth, ch.belt_z
    ch.belt(leather("gb-bag", "#7A4A1E", edge="#D0A060"), 0.012, 1.6, (s.ell((a + 0.020, c, bz - 0.07), (0.042, 0.060, 0.070)),), drop=0.10)
    return finish(ch)


def glider(name="glider"):
    """The Goblin's glider: a bat of dark metal, its nose at -Y, its top at z = 0 (he stands on it)."""
    wing = s.both(0.01, s.box((0.36, 0.10, -0.035), (0.36, 0.24, 0.014), 0.012, (0, 0, -24)), lambda x, y, z: (0.16 + 0.10 * np.abs(np.sin(9.0 * x))) - (0.50 - y))
    f = s.add(0.03, s.ell((0, 0.0, -0.045), (0.13, 0.52, 0.045)), s.mir(wing), s.ell((0, -0.50, -0.040), (0.070, 0.11, 0.034)))
    f = s.cut(0.004, f, s.half((0, 0, -1), 0.0))
    o = s.mesh(name, f, (-0.80, -0.66, -0.11), (0.80, 0.60, 0.02), 0.006, mats.paint("gb-glider", "#3A2A4E", rough=0.35, metal=0.8, edge="#C0A8E0", edge_k=0.4, crease="#0A0612", grain=0.05, bump=0.03), keep=0.4)
    jets = s.mesh(name + "-jets", s.mir(s.ell((0.10, 0.50, -0.045), (0.035, 0.05, 0.025))), (-0.16, 0.42, -0.09), (0.16, 0.58, 0.0), 0.005, mats.glow("gb-jet", "#FF8A2A", 5.0), keep=0.5)
    jets.parent = o
    return o


CAST = dict(spidey=spiderman, ben=lambda name="ben": spiderman(name, True), scarlet=scarlet, noir=noir, s2099=s2099, peter=peter, peternoir=peternoir,
            may=may, vulture=vulture, miguel=miguel, stone=stone, delgato=delgato, goblin=goblin)
