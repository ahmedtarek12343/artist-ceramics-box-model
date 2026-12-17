# The Hal Jordan cast in 3D (the Emerald Twilight Short): Hal (the 1990s uniform: green front, black sides, arms and
# legs, white gloves, green boots, a green domino mask, the lantern on a white disc, the ring), a Guardian of the
# Universe (small, blue, white hair, a red robe), two Lanterns who try to stop him (Tomar-Tu: orange, beaked, a head
# fin; Kilowog: huge, pink, a heavy jaw), his father Martin as a figure made of green light, and the yellow fear
# creature that the comics later put inside the battery. Same build kit as the six-arms cast (lib/cast3d.py).
import math, os, sys
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "lib"), os.path.join(HERE, "..", "arms")]
import kit
import cast3d as C
from cast3d import Char, blob, limb, loft, toon, flat, ellipse2d, stroke2d, INK, lerp
from cast_arms import human_face, human_act, coat_skirt, _key_vis

GREEN, GREEN_D, BLACK, WHITE = "#1FA64A", "#147A36", "#1D1E26", "#F2F4F0"
GLOW = "#2BE86A"  # ring light, constructs
_RING = {}


def ring_mat():
    if "m" not in _RING:
        _RING["m"] = kit.emissive("gl-ring", GLOW, 1.5)
    return _RING["m"]


def uniform(ch, skin, n):
    """The Corps uniform on any body: green down the front and back, black sides, arms and legs, white gloves, green boots."""
    H = ch.H
    elbow_z = ch.sh_z - ch.spec.get("upperarm", 0.17) * H
    wrist_z = elbow_z - ch.spec.get("forearm", 0.15) * H
    return dict(
        torso=toon(n + "-torso", GREEN, side=(BLACK, 0.42)),
        pelvis=toon(n + "-pelvis", BLACK, band=(GREEN_D, ch.hip_z + 0.05 * H, ch.hip_z + 0.085 * H)),
        neck=toon(n + "-skin", skin),
        thigh=toon(n + "-leg", BLACK), shin=toon(n + "-shin", BLACK, below=(GREEN, ch.knee_z - 0.03 * H)), foot=toon(n + "-boot", GREEN),
        upperarm=toon(n + "-arm", BLACK), forearm=toon(n + "-glove", BLACK, below=(WHITE, lerp(elbow_z, wrist_z, 0.3))), hand=toon(n + "-hand", WHITE),
    )


def emblem(ch, z, k=1.0, disc=WHITE, sym=GREEN):
    """The Corps lantern on the chest: a white disc, a green ring between two bars."""
    e = ch.rig.empty(ch.P("fx-emblem"), Vector((0, -0.4, z)), "chest")
    tor = next(o for o in ch.rig.parts if o.name == ch.P("torso"))
    bpy.context.view_layer.update()
    at = e.matrix_world.translation
    bar = lambda y: [(-0.03, y - 0.005), (0.03, y - 0.005), (0.03, y + 0.005), (-0.03, y + 0.005)]
    C.decal(ch.P("emb-disc"), ellipse2d(0, 0, 0.055, 0.055, 24), disc, tor, at, k, 0.004, e, rim=0.007 * k)
    for i, (pts, col, off) in enumerate(((ellipse2d(0, 0, 0.03, 0.03, 20), sym, 0.0055), (ellipse2d(0, 0, 0.017, 0.017, 16), disc, 0.007), (bar(0.036), sym, 0.0055), (bar(-0.036), sym, 0.0055))):
        C.decal(ch.P(f"emb{i}"), pts, col, tor, at, k, off, e)


def rings(ch, fingers):
    """A power ring on each (finger index, side): a glowing band round the first joint."""
    fr = 0.0105 * ch.H * ch.spec.get("hand_k", 1.3)
    out = []
    for i, side in fingers:
        a, b = ch.bone_pts(f"f{i}a.{side}")
        o = limb(ch.P(f"ring{i}{side}"), a + (b - a) * 0.4, a + (b - a) * 0.52, fr * 1.22, fr * 1.22, ring_mat(), n=10, ink=0.004, sub=0)
        out.append(ch.rig.attach(o, f"f{i}a.{side}"))
    return out


# ------------------------------------------------------------------ Hal Jordan
class Hal(Char):
    def __init__(self, name="hal"):
        super().__init__(name, dict(H=1.86, head_h=0.172, head_w=0.072, shoulders=0.285, hips=0.1, chest_w=0.125, waist_w=0.08, hand_k=1.4, depth=0.62, arm_r=0.033, thigh_r=0.042))
        H = self.H
        SK = "#E8B48E"
        self.body(uniform(self, SK, "hal"))
        emblem(self, self.chest_z + 0.055 * H)
        self.head(toon("hal-skin", SK))
        human_face(self, SK, "#6A4A2A", "#4A2E1A", "#5A3A20", hair="part")
        # the domino mask: under the eyes' whites and the brows, so they still act
        self.feature("mask", self.fpt(0.0, 0.535))
        self.draw("mask", "mask", [(-0.118, 0.03), (-0.06, 0.04), (0.0, 0.022), (0.06, 0.04), (0.118, 0.03), (0.128, 0.0), (0.094, -0.03), (0.042, -0.035), (0.0, -0.012), (-0.042, -0.035), (-0.094, -0.03), (-0.128, 0.0)], GREEN, 1.0, off=0.002, rim=0.005)
        # his own ring first (right middle finger), then one for every Lantern he beats
        self.rings = rings(self, [(1, "R"), (0, "R"), (2, "R"), (3, "R"), (1, "L"), (0, "L"), (2, "L"), (3, "L")])

    def act(self, f, rings=1, **k):
        human_act(self, f, **k)
        for i, o in enumerate(self.rings):
            _key_vis([o], f, i < rings)


# ------------------------------------------------------------------ a Guardian of the Universe
class Guardian(Char):
    def __init__(self, name="guardian"):
        super().__init__(name, dict(H=1.22, head_h=0.3, head_w=0.122, shoulders=0.3, hips=0.13, chest_w=0.135, waist_w=0.115, hand_k=1.25, depth=0.7, arm_r=0.036, thigh_r=0.04, skirt=True, neck_k=0.9))
        H = self.H
        SK, ROBE, ROBE_D = "#5B8FE0", "#C2262E", "#7E121C"
        robe = toon("gd-robe", ROBE)
        self.body(dict(torso=robe, pelvis=robe, neck=toon("gd-skin", SK), thigh=robe, shin=robe, foot=toon("gd-shoe", ROBE_D), upperarm=robe, forearm=toon("gd-cuff", ROBE, below=(WHITE, self.sh_z - 0.29 * H)), hand=toon("gd-skin", SK)))
        z0, z1 = self.hip_z + 0.07 * H, self.ankle_z + 0.012 * H
        self.rig.skin(coat_skirt(self, "robe", robe, z0, z1, gap=0.03, flare=1.5, wide=1.2), z0, z1, self.hw)
        emblem(self, self.chest_z + 0.03 * H, k=0.8)
        self.head(toon("gd-skin", SK))
        human_face(self, SK, "#1E2E7A", "#F2F2F6", "#F2F2F6", hair="part", lower_lid=True)

    def act(self, f, **k):
        human_act(self, f, **k)


# ------------------------------------------------------------------ the Lanterns who try to stop him
class TomarTu(Char):
    """Orange-skinned, a beak instead of a nose and mouth, a fin over the crown. He acts with the eyes and the brows."""

    def __init__(self, name="tomar"):
        super().__init__(name, dict(H=1.9, head_h=0.165, head_w=0.068, shoulders=0.27, hips=0.098, chest_w=0.118, waist_w=0.078, hand_k=1.35, depth=0.6, arm_r=0.03, thigh_r=0.04))
        SK, BEAK = "#E89A34", "#F4CC52"
        self.body(uniform(self, SK, "tm"))
        emblem(self, self.chest_z + 0.055 * self.H)
        self.head(toon("tm-skin", SK))
        human_face(self, SK, "#2A1E10", "#8A4E14", None, hair=None)
        for objs in self.mouths.values():  # the beak is his mouth
            for o in objs:
                o.hide_render = o.hide_viewport = True
        self.mouths = {}
        hr, z0, hh = self.head_r, self.head_z0, self.head_h
        zb = z0 + hh * 0.3
        self.rig.attach(limb(self.P("beak"), (0, -hr * 0.8, zb + 0.02), (0, -hr * 1.8, zb - 0.035), 0.062, 0.012, toon("tm-beak", BEAK), ink=0.007), "head")
        zt = z0 + hh * 0.86
        self.rig.attach(blob(self.P("fin"), [(zt - 0.05, 0.012, 0.1, 0.02), (zt + 0.04, 0.014, 0.105, 0.04), (zt + 0.11, 0.01, 0.06, 0.08), (zt + 0.15, 0.004, 0.015, 0.11)], toon("tm-fin", "#C46E1E"), n=12, sub=1, ink=0.007), "head")
        self.rings = rings(self, [(1, "R")])

    def act(self, f, ring=True, **k):
        human_act(self, f, **{x: v for x, v in k.items() if x not in ("talk", "mouth")})
        _key_vis(self.rings, f, ring)


class Kilowog(Char):
    """Huge and pink, a wide flat head on a thick neck, small eyes under a heavy brow."""

    def __init__(self, name="kilowog"):
        super().__init__(name, dict(H=2.25, head_h=0.165, head_w=0.1, shoulders=0.37, hips=0.13, chest_w=0.165, waist_w=0.125, build=1.12, hand_k=1.6, depth=0.7, arm_r=0.044, thigh_r=0.052, neck_k=1.7))
        SK = "#E89AA0"
        self.body(uniform(self, SK, "kw"))
        emblem(self, self.chest_z + 0.05 * self.H, k=1.25)
        self.head(toon("kw-skin", SK), secs=[(0.0, 0.78, 0.74, -0.06), (0.2, 1.06, 0.98, -0.06), (0.5, 1.02, 1.0, -0.02), (0.8, 0.84, 0.9, 0.0), (1.0, 0.4, 0.45, 0.0)])
        human_face(self, SK, "#3A1E22", "#A8585E", None, hair=None)
        hr, z0, hh = self.head_r, self.head_z0, self.head_h
        for s_ in (1, -1):  # the fins that flare from his jaw, and a brow like a shelf
            self.rig.attach(limb(self.P(f"jowl{s_}"), (s_ * hr * 0.86, 0.01, z0 + hh * 0.3), (s_ * hr * 1.42, 0.05, z0 + hh * 0.62), 0.06, 0.016, toon("kw-fin", "#D07E88"), squash=0.5, ink=0.008), "head")
        self.rig.attach(limb(self.P("ridge"), (-hr * 0.7, -hr * 0.86, z0 + hh * 0.72), (hr * 0.7, -hr * 0.86, z0 + hh * 0.72), 0.034, 0.034, toon("kw-skin", SK), ink=0.006), "head")
        self.rings = rings(self, [(1, "R")])

    def act(self, f, ring=True, **k):
        human_act(self, f, **k)
        _key_vis(self.rings, f, ring)


# ------------------------------------------------------------------ made of green light
def constructify(ch, ink="#D8FFE6"):
    """Turn a built character into a ring construct: every lit colour becomes the same colour unlit (it glows, it takes
    no shadow), and the ink outline becomes a pale edge of light."""
    base = {id(m): k[1] for k, m in C._MATS.items() if k[0] != "flat"}
    edge = flat(ink).copy()  # an inverted hull: only its back faces may draw, or it covers the body
    edge.use_backface_culling = True
    for o in bpy.data.objects:
        if o.type != "MESH" or not o.name.startswith(ch.name + "-"):
            continue
        for i, m in enumerate(o.data.materials):
            if m is not None and m.name == "c3d-ink":
                o.data.materials[i] = edge
            elif m is not None and id(m) in base:
                o.data.materials[i] = flat(base[id(m)])
        kit.tryset(o, "visible_shadow", False)


class Martin(Char):
    """Hal's father, Martin Jordan, as the ring draws him: a pilot in a flight jacket, all in green light."""

    def __init__(self, name="martin"):
        super().__init__(name, dict(H=1.82, head_h=0.172, head_w=0.072, shoulders=0.28, hips=0.102, chest_w=0.125, waist_w=0.092, hand_k=1.35, depth=0.66, arm_r=0.036, thigh_r=0.043))
        H = self.H
        SK, JACKET, FUR, TROUSER, SHOE, HAIR = "#C8FFDC", "#22B45E", "#9CF4BC", "#168A48", "#0C5E30", "#0E7A3C"
        jacket = toon("mj-jacket", JACKET, front=(FUR, self.chest_z + 0.03 * H, 2.4, self.neck_z + 0.05 * H), band=(TROUSER, self.hip_z + 0.07 * H, self.hip_z + 0.1 * H))
        self.body(dict(torso=jacket, pelvis=toon("mj-trouser", TROUSER), neck=toon("mj-skin", SK), thigh=toon("mj-trouser", TROUSER), shin=toon("mj-trouser", TROUSER), foot=toon("mj-shoe", SHOE),
                       upperarm=toon("mj-sleeve", JACKET), forearm=toon("mj-sleeve2", JACKET, below=(TROUSER, self.sh_z - 0.295 * H)), hand=toon("mj-skin", SK)))
        self.head(toon("mj-skin", SK))
        human_face(self, SK, "#0F6E3A", "#0F6E3A", HAIR, hair="part", eye_white="#F0FFF4", pupil="#06381C")
        constructify(self)

    def act(self, f, **k):
        human_act(self, f, **k)


# ------------------------------------------------------------------ the fear creature (Parallax)
def parallax(name="parallax"):
    """A yellow insect of a thing: a long skull with a jaw full of teeth, slanted eyes, a ridged body that trails off
    into a tail, hooked arms. Built facing -Y round an empty at its chest; returns (root, parts)."""
    Y, Y_D, BELLY = "#F2CC1E", "#B8860C", "#FFE88A"
    skin, dark, belly = toon(name + "-skin", Y), toon(name + "-dark", Y_D), toon(name + "-belly", BELLY)
    root = bpy.data.objects.new(name, None)
    kit._link(root, None)
    parts = []
    add = lambda o: parts.append(o) or o
    # the body: a chain that rises, arches forward and trails away behind in a tail
    spine = [Vector(p) for p in ((0, 2.6, -1.9), (0, 2.0, -1.2), (0, 1.3, -0.7), (0, 0.6, -0.35), (0, 0.1, 0.0), (0, -0.15, 0.5), (0, -0.2, 0.95))]
    for i, (a, b) in enumerate(zip(spine, spine[1:])):
        r0, r1 = lerp(0.05, 0.34, (i / 5) ** 0.8), lerp(0.05, 0.34, ((i + 1) / 5) ** 0.8) if i < 5 else 0.24
        add(limb(f"{name}-body{i}", a, b, r0, r1, skin, belly=0.03, ink=0.014))
        add(limb(f"{name}-spike{i}", (a + b) / 2 + Vector((0, 0.1, r0 * 0.6)), (a + b) / 2 + Vector((0, 0.32, r0 + 0.34)), 0.06, 0.006, dark, n=8, ink=0.008, sub=0))  # a ridge down the back
    # the skull: long, low, running forward
    hz = 1.02
    add(blob(f"{name}-head", [(hz - 0.05, 0.14, 0.3, -0.3), (hz + 0.06, 0.24, 0.52, -0.34), (hz + 0.2, 0.26, 0.56, -0.28), (hz + 0.33, 0.2, 0.44, -0.16), (hz + 0.42, 0.09, 0.2, -0.02)], skin, n=18, sub=2, ink=0.016))
    add(blob(f"{name}-jaw", [(hz - 0.3, 0.1, 0.26, -0.42), (hz - 0.2, 0.19, 0.44, -0.44), (hz - 0.12, 0.2, 0.48, -0.42)], belly, n=16, sub=2, ink=0.012))
    for s in (1, -1):
        for k in range(6):  # teeth down from the skull's edge, up from the jaw's
            y = -0.34 - 0.1 * k
            x = s * lerp(0.2, 0.07, k / 5)
            add(limb(f"{name}-tu{s}{k}", (x, y, hz + 0.0), (x, y - 0.01, hz - 0.11), 0.026, 0.003, flat("#FFFDF0"), n=6, ink=0.004, sub=0))
            add(limb(f"{name}-tl{s}{k}", (x * 0.9, y + 0.03, hz - 0.14), (x * 0.9, y + 0.02, hz - 0.05), 0.022, 0.003, flat("#FFFDF0"), n=6, ink=0.004, sub=0))
        # a slanted eye, burning white
        add(limb(f"{name}-eye{s}", (s * 0.275, -0.44, hz + 0.17), (s * 0.2, -0.74, hz + 0.1), 0.075, 0.03, flat("#FFFFFF"), n=8, squash=0.5, ink=0.01, sub=1))
        # horns sweeping back
        add(limb(f"{name}-horn{s}", (s * 0.2, 0.0, hz + 0.34), (s * 0.34, 0.6, hz + 0.62), 0.07, 0.008, dark, n=8, ink=0.01, sub=1))
        # two hooked arms a side
        for j, (zz, reach) in enumerate(((0.55, 1.0), (0.2, 0.8))):
            sh = Vector((s * 0.3, -0.05, zz))
            el = sh + Vector((s * 0.55 * reach, -0.25, 0.25))
            tip = el + Vector((s * 0.15 * reach, -0.6 * reach, -0.3))
            add(limb(f"{name}-arm{s}{j}a", sh, el, 0.08, 0.05, skin, ink=0.011))
            add(limb(f"{name}-arm{s}{j}b", el, tip, 0.05, 0.006, dark, ink=0.01))
    for o in parts:
        o.parent = root
    return root, parts
