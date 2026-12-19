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
from cast_arms import human_face, human_act, coat_skirt, _key_vis, body_lines

GREEN, GREEN_D, BLACK, WHITE = "#1FA64A", "#147A36", "#1D1E26", "#F2F4F0"
GLOW = "#2BE86A"  # ring light, constructs
_RING = {}


def ring_mat():
    if "m" not in _RING:
        _RING["m"] = kit.emissive("gl-ring", "#19E05C", 2.0)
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
        upperarm=toon(n + "-arm", BLACK, above=(GREEN, ch.sh_z - 0.062 * H)), forearm=toon(n + "-glove", BLACK, below=(WHITE, lerp(elbow_z, wrist_z, 0.3))), hand=toon(n + "-hand", WHITE),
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
    """A power ring on each (finger index, side): a dark band round the first joint and, on the back of the finger, a
    round face that glows inside a dark rim. The owner, December 18, 2026: "the rings on his fingers are bad and not
    shown well", "not bigger just to be obvious and well seen": so the same size, and read by contrast: a near-black
    band and rim on the white glove, a bright face standing clear of the band. Returns one list of parts per ring."""
    fr = 0.0105 * ch.H * ch.spec.get("hand_k", 1.3)
    band = toon("gl-band", "#06381B")
    out = []
    for i, side in fingers:
        sx = 1 if side == "L" else -1
        a, b = ch.bone_pts(f"f{i}a.{side}")
        c = a + (b - a) * 0.5
        o = limb(ch.P(f"ring{i}{side}"), a + (b - a) * 0.36, a + (b - a) * 0.64, fr * 1.18, fr * 1.18, band, n=10, ink=0.004, sub=0)
        disc = lambda h, rad: [c + Vector((sx * fr * h, rad * math.cos(t), rad * math.sin(t))) for t in (2 * math.pi * k / 14 for k in range(14))]
        r = C.loft(ch.P(f"ringrim{i}{side}"), [disc(0.9, fr * 0.85), disc(1.55, fr * 0.85)], band, sub=0, ink=0.004)   # a flat dark seat (a domed one swallowed the face), narrower than the finger: four rings on one fist stay four lights, not one slab
        f = C.loft(ch.P(f"ringface{i}{side}"), [disc(1.5, fr * 0.62), disc(1.8, fr * 0.58)], ring_mat(), sub=0, ink=0.0)  # the face stands clear of it: a green light with a dark edge
        out.append([ch.rig.attach(o, f"f{i}a.{side}"), ch.rig.attach(r, f"f{i}a.{side}"), ch.rig.attach(f, f"f{i}a.{side}")])
    return out


def build_up(ch, delt_m, k=1.0, chin=None, lines=True):
    """What makes a body a hero's and not a mannequin's: a cap of muscle over each shoulder, a square chin, and the
    drawn lines of the chest and the belly (ink, the way the comics do it)."""
    H, s = ch.H, ch.spec
    ar = s.get("arm_r", 0.032) * H * s.get("build", 1.0)
    for side, sx in (("L", 1), ("R", -1)):
        sh, el = ch.bone_pts(f"upperarm.{side}")
        d = limb(ch.P(f"delt.{side}"), sh + Vector((-sx * 0.014 * H, 0, 0.012 * H)), sh + Vector((sx * 0.004 * H, 0, -0.04 * H)), ar * 1.26 * k, ar * 1.2 * k, delt_m, belly=0.004 * H, ink=0.008)
        ch.rig.attach(d, f"upperarm.{side}")
    if lines:
        z = ch.chest_z
        pec = lambda sx: stroke2d([(sx * 0.014, -0.012), (sx * 0.06, -0.03), (sx * 0.125, -0.022), (sx * 0.165, 0.012)], 0.0045, 0.002)
        ab = lambda y, w: stroke2d([(-w, y), (0.0, y - 0.006), (w, y)], 0.003, 0.0015)
        body_lines(ch, "chestline", "spine", (0, -0.5, z - 0.012 * H), [(pec(1), None), (pec(-1), None), (stroke2d([(0, -0.03), (0, -0.2)], 0.003, 0.001), None), (ab(-0.09, 0.05), None), (ab(-0.15, 0.045), None)])
    if chin:
        hr, z0, hh = ch.head_r, ch.head_z0, ch.head_h
        w, r, y, zc = chin
        ch.rig.attach(limb(ch.P("chin"), (-hr * w, -hr * y, z0 + hh * zc), (hr * w, -hr * y, z0 + hh * zc), hr * r, hr * r, toon(f"{ch.name}-skin", ch.skin), n=10, ink=0.006), "head")


def rich_eyes(ch, rim="#1A1210"):
    """Eyes with more in them: a dark ring round the iris and a second, smaller light low on the other side."""
    for side in "LR":
        ch.draw(f"irim{side}", f"pupil{side}", ellipse2d(0, -0.001, 0.0172, 0.0172, 18), rim, 1.0, off=0.0042)
        ch.draw(f"glint2{side}", f"pupil{side}", ellipse2d(0.005, -0.0045, 0.0017, 0.0017, 8), "#FFFFFF", 1.0, off=0.0068)


def hero_hair(ch, col, temple=None):
    """Short hair with a parting and a lifted front: thick locks laid from the hairline up and back over the cap, a
    sideburn in front of each ear (grey at the temples, for a man who has been at this a long time)."""
    z0, hh, hr = ch.head_z0, ch.head_h, ch.head_r
    hm = toon(f"{ch.name}-hair", col)
    for k in range(9):
        u = (k - 4) / 4.0  # across the head
        x0 = u * hr * 0.84
        front = Vector((x0, -hr * (1.0 - 0.3 * u * u), z0 + hh * (0.79 + 0.04 * (1 - abs(u)))))
        top = Vector((x0 * 1.0 + 0.03, -hr * (0.62 - 0.2 * u * u), z0 + hh * (0.985 + 0.045 * (1 - u * u) + 0.02 * u)))  # swept to his left, highest off the parting
        back_ = Vector((x0 * 0.86 + 0.045, hr * 0.35, z0 + hh * (1.0 - 0.08 * u * u)))
        r = 0.027 - 0.006 * abs(u)
        ch.rig.attach(limb(ch.P(f"lock{k}a"), front, top, r * 0.7, r, hm, n=8, ink=0.005, sub=1), "head")
        ch.rig.attach(limb(ch.P(f"lock{k}b"), top, back_, r, r * 0.75, hm, n=8, ink=0.005, sub=1), "head")
    tm = toon(f"{ch.name}-temple", temple) if temple else hm
    for s_ in (1, -1):
        ch.rig.attach(limb(ch.P(f"temple{s_}"), (s_ * hr * 0.95, -hr * 0.36, z0 + hh * 0.72), (s_ * hr * 0.955, -hr * 0.3, z0 + hh * 0.5), 0.017, 0.008, tm, n=8, squash=0.5, ink=0.004, sub=1), "head")


# ------------------------------------------------------------------ Hal Jordan
class Hal(Char):
    def __init__(self, name="hal"):
        super().__init__(name, dict(H=1.88, head_h=0.152, head_w=0.066, shoulders=0.288, hips=0.1, chest_w=0.134, waist_w=0.074, chest_out=1.7, hand_k=1.22, depth=0.6,
                                    arm_r=0.037, elbow_r=0.028, wrist_r=0.022, thigh_r=0.05, knee_r=0.034, ankle_r=0.024, neck_k=1.3))
        H = self.H
        SK = self.skin = "#E2A882"
        M = uniform(self, SK, "hal")
        self.body(M)
        emblem(self, self.chest_z + 0.055 * H)
        self.head(toon("hal-skin", SK), secs=[(0.0, 0.66, 0.64, -0.12), (0.09, 0.9, 0.88, -0.09), (0.33, 0.95, 0.99, -0.03), (0.62, 1.0, 1.02, 0.0), (0.86, 0.9, 0.92, 0.02), (1.0, 0.45, 0.48, 0.02)])
        human_face(self, SK, "#6A4A2A", "#3A2414", "#4E3220", hair="part")
        rich_eyes(self)
        build_up(self, toon("hal-delt", GREEN))
        hero_hair(self, "#4E3220", temple="#C9C6BE")
        # what the fear thing makes of his mouth (the owner on v6: "look like Parallax from the comics when he had sharp
        # teeth"): a wide dark grin, every tooth a point, a row down and a row up
        # (each tooth its own triangle: one zigzag polygon was filled in to a flat white band, a laugh)
        fang = self.draw("m-fangs0", "mouth", [(-0.05, 0.005), (0.0, 0.013), (0.05, 0.005), (0.043, -0.033), (0.0, -0.038), (-0.043, -0.033)], "#1E0608", 1.0, off=0.005)  # a snarl: the corners pulled down
        for i in range(6):  # the upper row, the eye teeth longest
            x0, x1 = -0.042 + 0.014 * i, -0.028 + 0.014 * i
            yb = 0.012 - 0.008 * abs(x0 + x1) / 0.1
            fang += self.draw(f"m-fangsu{i}", "mouth", [(x0 + 0.001, yb), (x1 - 0.001, yb), ((x0 + x1) / 2, yb - (0.027 if i in (1, 4) else 0.02))], "#FFFDF0", 1.0, off=0.0065)
        for i in range(5):  # the lower row, each point up between two of the upper
            x0, x1 = -0.035 + 0.014 * i, -0.021 + 0.014 * i
            fang += self.draw(f"m-fangsl{i}", "mouth", [(x0 + 0.001, -0.034), (x1 - 0.001, -0.034), ((x0 + x1) / 2, -0.034 + (0.019 if i in (0, 4) else 0.014))], "#FFFDF0", 1.0, off=0.0065)
        self.mouths["fangs"] = fang
        # the domino mask: under the eyes' whites and the brows, so they still act
        self.feature("mask", self.fpt(0.0, 0.535))
        self.draw("mask", "mask", [(-0.118, 0.03), (-0.06, 0.04), (0.0, 0.022), (0.06, 0.04), (0.118, 0.03), (0.128, 0.0), (0.094, -0.03), (0.042, -0.035), (0.0, -0.012), (-0.042, -0.035), (-0.094, -0.03), (-0.128, 0.0)], GREEN, 1.0, off=0.002, rim=0.005)
        # full size showed black nicks in the mask: the eyes' outlines lay UNDER it, and it was too coarse for the curve of his head
        for n in ("mask0", "mask1", "whiteL0", "whiteL1", "whiteR0", "whiteR1"):
            o = bpy.data.objects[self.P(n)]
            m = o.modifiers.new("fine", "SUBSURF")
            m.subdivision_type, m.levels, m.render_levels = "SIMPLE", *((4, 4) if "mask" in n else (2, 2))
            o.modifiers.move(len(o.modifiers) - 1, 0)
            if n in ("whiteL0", "whiteR0"):
                o.modifiers["wrap"].offset = 0.0026  # over the mask (0.002), under the white (0.003)
        # his own ring first (right middle finger), then one for every Lantern he beats
        self.rings = rings(self, [(1, "R"), (1, "L"), (0, "L"), (2, "L"), (3, "L"), (0, "R"), (2, "R"), (3, "R")])

    def act(self, f, rings=1, **k):
        human_act(self, f, **k)
        for i, o in enumerate(self.rings):
            _key_vis(o, f, i < rings)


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
        rich_eyes(self)

    def act(self, f, **k):
        human_act(self, f, **k)


# ------------------------------------------------------------------ the Lanterns who try to stop him
class TomarTu(Char):
    """Orange-skinned, a beak instead of a nose and mouth, a fin over the crown. He acts with the eyes and the brows."""

    def __init__(self, name="tomar"):
        super().__init__(name, dict(H=1.92, head_h=0.15, head_w=0.064, shoulders=0.285, hips=0.098, chest_w=0.122, waist_w=0.072, chest_out=1.4, hand_k=1.2, depth=0.6, arm_r=0.034, elbow_r=0.026, wrist_r=0.02, thigh_r=0.044, neck_k=1.1))
        SK, BEAK = "#E89A34", "#F4CC52"
        self.body(uniform(self, SK, "tm"))
        emblem(self, self.chest_z + 0.055 * self.H)
        self.head(toon("tm-skin", SK))
        human_face(self, SK, "#2A1E10", "#8A4E14", None, hair=None)
        rich_eyes(self)
        for objs in self.mouths.values():  # the beak is his mouth
            for o in objs:
                o.hide_render = o.hide_viewport = True
        self.mouths = {}
        hr, z0, hh = self.head_r, self.head_z0, self.head_h
        zb = z0 + hh * 0.3
        self.rig.attach(limb(self.P("beak"), (0, -hr * 0.8, zb + 0.02), (0, -hr * 1.8, zb - 0.035), 0.062, 0.012, toon("tm-beak", BEAK), ink=0.007), "head")
        zt = z0 + hh * 0.86
        self.rig.attach(blob(self.P("fin"), [(zt - 0.05, 0.012, 0.1, 0.02), (zt + 0.04, 0.014, 0.105, 0.04), (zt + 0.11, 0.01, 0.06, 0.08), (zt + 0.15, 0.004, 0.015, 0.11)], toon("tm-fin", "#C46E1E"), n=12, sub=1, ink=0.007), "head")
        self.skin = SK
        build_up(self, toon("tm-delt", GREEN))
        self.rings = rings(self, [(0, "L")])  # on the first finger of the hand nearest the camera in the hook

    def act(self, f, ring=True, **k):
        human_act(self, f, **{x: v for x, v in k.items() if x not in ("talk", "mouth")})
        _key_vis(self.rings[0], f, ring)


class Kilowog(Char):
    """Huge and pink, a wide flat head on a thick neck, small eyes under a heavy brow."""

    def __init__(self, name="kilowog"):
        super().__init__(name, dict(H=2.3, head_h=0.155, head_w=0.1, shoulders=0.41, hips=0.13, chest_w=0.18, waist_w=0.125, chest_out=1.6, build=1.12, hand_k=1.5, depth=0.7, arm_r=0.054, elbow_r=0.036, wrist_r=0.028, thigh_r=0.058, knee_r=0.038, neck_k=1.9))
        SK = "#E89AA0"
        self.body(uniform(self, SK, "kw"))
        emblem(self, self.chest_z + 0.05 * self.H, k=1.25)
        self.head(toon("kw-skin", SK), secs=[(0.0, 0.78, 0.74, -0.06), (0.2, 1.06, 0.98, -0.06), (0.5, 1.02, 1.0, -0.02), (0.8, 0.84, 0.9, 0.0), (1.0, 0.4, 0.45, 0.0)])
        human_face(self, SK, "#3A1E22", "#A8585E", None, hair=None)
        rich_eyes(self)
        hr, z0, hh = self.head_r, self.head_z0, self.head_h
        for s_ in (1, -1):  # the fins that flare from his jaw, and a brow like a shelf
            self.rig.attach(limb(self.P(f"jowl{s_}"), (s_ * hr * 0.86, 0.01, z0 + hh * 0.3), (s_ * hr * 1.42, 0.05, z0 + hh * 0.62), 0.06, 0.016, toon("kw-fin", "#D07E88"), squash=0.5, ink=0.008), "head")
        self.rig.attach(limb(self.P("ridge"), (-hr * 0.7, -hr * 0.86, z0 + hh * 0.72), (hr * 0.7, -hr * 0.86, z0 + hh * 0.72), 0.034, 0.034, toon("kw-skin", SK), ink=0.006), "head")
        self.skin = SK
        build_up(self, toon("kw-delt", GREEN), k=1.12, chin=(0.6, 0.27, 0.8, 0.05))
        self.rings = rings(self, [(1, "R")])

    def act(self, f, ring=True, **k):
        human_act(self, f, **k)
        _key_vis(self.rings[0], f, ring)


# ------------------------------------------------------------------ made of green light
_LIGHT = {}  # group -> {key: material}: everything in a group is drawn and undrawn together


def light_mat(group, color, period=(1.2, 1.2, 1.6), lead=6.0, edge=False, lw=0.05, grid=0.3):
    """Ring light that is SEEN being made. A height in the world (the Build node, keyed with build_key) decides: under
    it the thing is solid; for `lead` metres above it only its plan stands, a lattice of pale lines; where the solid
    ends, a hot edge. Lower Build and it is undrawn the same way. period: the lattice's spacing (x, y in the part's own
    space, z in the world); grid: how much of the lattice shows on the solid (floors and mullions on a tower).
    edge=True: the pale outline (an inverted hull), solid part only."""
    key = (color, edge, period, lead)
    D = _LIGHT.setdefault(group, {})
    if key in D:
        return D[key]
    m = bpy.data.materials.new(f"glow-{group}-{len(D)}")
    m.use_nodes = True
    nt = m.node_tree
    g = C._G(nt)
    N, L = g.N, g.L
    N.remove(N["Principled BSDF"])
    geo, tc = N.new("ShaderNodeNewGeometry"), N.new("ShaderNodeTexCoord")
    sw, so, sn = (N.new("ShaderNodeSeparateXYZ") for _ in range(3))
    L.new(geo.outputs["Position"], sw.inputs[0]); L.new(tc.outputs["Object"], so.inputs[0]); L.new(tc.outputs["Normal"], sn.inputs[0])
    bd = N.new("ShaderNodeValue")
    bd.name = "Build"
    bd.outputs[0].default_value = 1e4
    z = sw.outputs[2]
    under = g.step(g.math("SUBTRACT", bd.outputs[0], z), 0.0, 0.01)
    if edge:
        alpha, col = under, kit.hexc("#7CF2A6")
    else:
        plan = g.step(g.math("SUBTRACT", g.math("ADD", bd.outputs[0], lead), z), 0.0, 0.01)

        def line(t, per, nrm):
            d = g.math("ABSOLUTE", g.math("SUBTRACT", g.math("FRACT", g.math("DIVIDE", t, per)), 0.5))
            return g.math("MULTIPLY", g.step(d, 0.5 - lw, 0.008), g.math("SUBTRACT", 1.0, g.step(g.math("ABSOLUTE", nrm), 0.6, 0.05)))

        lines = g.math("MAXIMUM", g.math("MAXIMUM", line(so.outputs[0], period[0], sn.outputs[0]), line(so.outputs[1], period[1], sn.outputs[1])), line(z, period[2], sn.outputs[2]))
        alpha = g.math("MAXIMUM", under, g.math("MULTIPLY", plan, lines))
        hot = g.math("MULTIPLY", under, g.step(g.math("SUBTRACT", z, g.math("SUBTRACT", bd.outputs[0], lead * 0.07)), 0.0, 0.01))
        base = kit.hexc(color)
        pale = (0.14, 0.8, 0.32, 1.0)
        col = g.mix(g.math("MULTIPLY", lines, grid), base, pale)   # the lattice shows on the solid
        col = g.mix(under, pale, col)                                # above the solid: only the plan, pale
        col = g.mix(hot, col, (0.25, 1.05, 0.45, 1.0))                 # the edge it is being drawn at
    e, tr, mx = N.new("ShaderNodeEmission"), N.new("ShaderNodeBsdfTransparent"), N.new("ShaderNodeMixShader")
    if isinstance(col, tuple):
        e.inputs["Color"].default_value = col
    else:
        L.new(col, e.inputs["Color"])
    L.new(alpha, mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(e.outputs[0], mx.inputs[2])
    L.new(mx.outputs[0], N["Material Output"].inputs["Surface"])
    kit.tryset(m, "surface_render_method", "DITHERED")
    kit.tryset(m, "blend_method", "HASHED")
    m.use_backface_culling = edge
    D[key] = m
    return m


def build_key(group, f, h):
    """Key the height a group of light is drawn up to (world metres)."""
    for m in _LIGHT.get(group, {}).values():
        s = m.node_tree.nodes["Build"].outputs[0]
        s.default_value = h
        s.keyframe_insert("default_value", frame=f)


def constructify(ch, group=None, period=(0.11, 0.11, 0.11), lead=0.5, grid=0.0):
    """Turn a built character into a ring construct: every colour becomes the same colour as light (unlit, no shadow),
    the ink outline a pale edge of light; the whole of him can be drawn from the ground up (build_key)."""
    group = group or ch.name
    base = {id(m): k[1] for k, m in C._MATS.items()}
    for o in bpy.data.objects:
        if o.type != "MESH" or not o.name.startswith(ch.name + "-"):
            continue
        for i, m in enumerate(o.data.materials):
            if m is not None and m.name == "c3d-ink":
                o.data.materials[i] = light_mat(group, "#D8FFE6", period, lead, edge=True)
            elif m is not None and id(m) in base:
                o.data.materials[i] = light_mat(group, base[id(m)], period, lead, lw=0.09, grid=grid)
        kit.tryset(o, "visible_shadow", False)


class Martin(Char):
    """Hal's father, Martin Jordan, as the ring draws him, all in green light. NOT his son with a cap on (the owner,
    December 18, 2026: "not him and his father looking the same"): an older man, a head shorter and thick in the
    middle, a big round head, hair combed straight back off a high forehead, a heavy moustache, and a pilot's jacket
    with a fat fur collar that stands up round his neck."""

    def __init__(self, name="martin"):
        super().__init__(name, dict(H=1.72, head_h=0.2, head_w=0.084, shoulders=0.25, hips=0.112, chest_w=0.12, waist_w=0.112, hand_k=1.35, depth=0.72, arm_r=0.034, thigh_r=0.046))
        H = self.H
        SK, JACKET, FUR, TROUSER, SHOE, HAIR = "#C8FFDC", "#22B45E", "#9CF4BC", "#168A48", "#0C5E30", "#0E7A3C"
        jacket = toon("mj-jacket", JACKET, front=(FUR, self.chest_z + 0.03 * H, 2.4, self.neck_z + 0.05 * H), band=(TROUSER, self.hip_z + 0.07 * H, self.hip_z + 0.1 * H))
        self.body(dict(torso=jacket, pelvis=toon("mj-trouser", TROUSER), neck=toon("mj-skin", SK), thigh=toon("mj-trouser", TROUSER), shin=toon("mj-trouser", TROUSER), foot=toon("mj-shoe", SHOE),
                       upperarm=toon("mj-sleeve", JACKET), forearm=toon("mj-sleeve2", JACKET, below=(TROUSER, self.sh_z - 0.295 * H)), hand=toon("mj-skin", SK)))
        self.head(toon("mj-skin", SK))
        human_face(self, SK, "#0F6E3A", "#0F6E3A", HAIR, hair="slick", eye_white="#F0FFF4", pupil="#06381C")
        hr, z0, hh = self.head_r, self.head_z0, self.head_h
        tash = toon("mj-tash", HAIR)
        for sx in (1, -1):  # the moustache: two thick wings under his nose, down past the corners of his mouth
            self.rig.attach(limb(self.P(f"tash{sx}"), (sx * hr * 0.04, -hr * 1.04, z0 + hh * 0.335), (sx * hr * 0.5, -hr * 0.9, z0 + hh * 0.27), hr * 0.13, hr * 0.07, tash, n=8, squash=0.7, ink=0.004), "head")
        fur = toon("mj-fur", FUR)
        nz = self.neck_z
        for sx in (1, -1):  # the collar: round the back of his neck and down each side onto his chest
            self.rig.attach(limb(self.P(f"fur{sx}a"), (sx * 0.012 * H, 0.05 * H, nz + 0.012 * H), (sx * 0.062 * H, 0.0, nz + 0.004 * H), 0.028 * H, 0.03 * H, fur, n=10, ink=0.006), "chest")
            self.rig.attach(limb(self.P(f"fur{sx}b"), (sx * 0.062 * H, 0.0, nz + 0.004 * H), (sx * 0.03 * H, -0.062 * H, nz - 0.06 * H), 0.03 * H, 0.02 * H, fur, n=10, ink=0.006), "chest")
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
    add(blob(f"{name}-jaw", [(hz - 0.44, 0.1, 0.26, -0.42), (hz - 0.34, 0.19, 0.44, -0.44), (hz - 0.26, 0.2, 0.48, -0.42)], belly, n=16, sub=2, ink=0.012))  # hanging open
    maw, eye = flat("#2A0C02"), kit.emissive(name + "-eye", "#FFF2A0", 3.0)
    add(limb(f"{name}-maw", (0, -0.2, hz - 0.14), (0, -0.74, hz - 0.14), 0.2, 0.15, maw, n=12, squash=0.6, ink=0.0, sub=1))  # the dark inside its mouth
    for i in range(3):  # a crest down the skull
        add(limb(f"{name}-crest{i}", (0, -0.46 + 0.26 * i, hz + 0.4), (0, -0.3 + 0.26 * i, hz + 0.74 - 0.06 * i), 0.07, 0.006, dark, n=8, ink=0.01, sub=0))
    for s in (1, -1):
        for k in range(6):  # teeth down from the skull's edge, up from the jaw's
            y = -0.34 - 0.1 * k
            x = s * lerp(0.2, 0.07, k / 5)
            add(limb(f"{name}-tu{s}{k}", (x, y, hz + 0.0), (x, y - 0.02, hz - (0.24 if k >= 4 else 0.13)), 0.03, 0.003, flat("#FFFDF0"), n=6, ink=0.004, sub=0))  # the front ones are fangs
            add(limb(f"{name}-tl{s}{k}", (x * 0.9, y + 0.03, hz - 0.28), (x * 0.9, y + 0.02, hz - 0.17), 0.024, 0.003, flat("#FFFDF0"), n=6, ink=0.004, sub=0))
        # a slanted eye, burning white
        add(limb(f"{name}-socket{s}", (s * 0.06, -0.8, hz + 0.16), (s * 0.27, -0.58, hz + 0.29), 0.075, 0.05, maw, n=8, squash=0.6, ink=0.0, sub=1))  # deep sockets on the FRONT of the skull, slanted up and out
        add(limb(f"{name}-eye{s}", (s * 0.08, -0.83, hz + 0.165), (s * 0.24, -0.635, hz + 0.275), 0.05, 0.028, eye, n=8, squash=0.6, ink=0.0, sub=1))  # and they burn
        add(limb(f"{name}-brow{s}", (s * 0.03, -0.86, hz + 0.24), (s * 0.32, -0.52, hz + 0.43), 0.055, 0.02, dark, n=8, ink=0.01, sub=1))  # a ridge over each: angry
        add(limb(f"{name}-mand{s}a", (s * 0.24, -0.5, hz - 0.1), (s * 0.36, -0.82, hz - 0.3), 0.055, 0.035, dark, n=8, ink=0.01, sub=1))  # mandibles: out, and hooked in
        add(limb(f"{name}-mand{s}b", (s * 0.36, -0.82, hz - 0.3), (s * 0.13, -1.02, hz - 0.4), 0.035, 0.004, dark, n=8, ink=0.008, sub=1))
        # horns sweeping back
        add(limb(f"{name}-horn{s}", (s * 0.2, 0.0, hz + 0.34), (s * 0.34, 0.6, hz + 0.62), 0.07, 0.008, dark, n=8, ink=0.01, sub=1))
        # two hooked arms a side
        for j, (zz, reach) in enumerate(((0.55, 1.0), (0.2, 0.8))):
            sh = Vector((s * 0.3, -0.05, zz))
            el = sh + Vector((s * 0.55 * reach, -0.25, 0.25))
            tip = el + Vector((s * 0.15 * reach, -0.6 * reach, -0.3))
            add(limb(f"{name}-arm{s}{j}a", sh, el, 0.08, 0.05, skin, ink=0.011))
            add(limb(f"{name}-arm{s}{j}b", el, tip, 0.05, 0.006, dark, ink=0.01))
            mid = el.lerp(tip, 0.55)
            for q, d in enumerate((Vector((s * 0.16, -0.1, 0.1)), Vector((-s * 0.12, -0.12, -0.14)))):  # three claws to a hand, not one hook
                add(limb(f"{name}-arm{s}{j}c{q}", mid, tip + d * reach, 0.035, 0.005, dark, n=8, ink=0.008, sub=0))
    for o in parts:
        o.parent = root
    return root, parts
