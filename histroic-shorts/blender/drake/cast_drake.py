# The cast of the Drake Short: Nathan Drake, as the games dress him (a cream henley, its neck open, half tucked into
# his jeans, the sleeves pushed up; a brown belt, a leather holster on his right thigh, brown boots, short messy brown
# hair, stubble, and his ancestor's ring on a cord round his neck), and the first emperor's clay soldiers: statues, one
# grey-brown clay all over (the paint is long gone), armour of overlapping plates over a knee-length robe, a topknot, an
# upturned moustache, and every face different, as the real ones are.
import math, os, sys
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "lib"), os.path.join(HERE, "..", "arms"), os.path.join(HERE, "..", "hal"), os.path.join(HERE, "..", "pompeii")]
import cast3d as C
from cast3d import Char, limb, loft, toon, flat, ellipse2d, stroke2d, lerp
from cast_arms import human_face, human_act, coat_skirt, body_lines
from cast_hal import rich_eyes, build_up, hero_hair
import cast_pompeii as G
from cast_pompeii import fine, oval

# painted, not cut: soft shading into blue-violet shadows (the owner's look, December 20, 2026)
C.RAMP = [(0.0, (0.33, 0.35, 0.54)), (0.24, (0.52, 0.54, 0.72)), (0.5, (0.86, 0.87, 0.93)), (0.72, (1.0, 1.0, 1.0)), (0.9, (1.13, 1.1, 1.03))]
SHIRT, SHIRT_D, SKIN, STUB = "#B8A07C", "#97815E", "#DDA07A", "#C48B6C"
JEANS, LEATHER, BOOT, HAIR, GOLD = "#3F5F8C", "#7A4A28", "#57382A", "#4A2E1C", "#F2B632"


class Drake(Char):
    """A climber, not a strongman: broad shoulders, long arms, a narrow waist, a lean face with a square chin."""

    def __init__(self, name="drake"):
        super().__init__(name, dict(H=1.8, head_h=0.155, head_w=0.068, hip=0.47, shoulders=0.275, hips=0.1, chest_w=0.124, waist_w=0.08, chest_out=1.3, hand_k=1.25, depth=0.64,
                                    arm_r=0.034, elbow_r=0.026, wrist_r=0.021, thigh_r=0.05, knee_r=0.034, ankle_r=0.025, neck_k=1.2))
        H, s = self.H, self.spec
        self.skin = SKIN
        el, wr = self.bone_pts("forearm.L")
        cuff = lerp(el.z, wr.z, 0.3)  # the sleeves pushed up to just under the elbow
        shirt = toon("dr-shirt", SHIRT, front=(SKIN, self.neck_z - 0.085 * H, 1.6, self.neck_z + 0.05 * H))  # the neck left open
        jeans = toon("dr-jeans", JEANS)
        self.body(dict(torso=shirt, pelvis=toon("dr-pelvis", JEANS, band=(LEATHER, self.hip_z + 0.035 * H, self.hip_z + 0.065 * H)), neck=toon("dr-skin", SKIN),
                       thigh=jeans, shin=toon("dr-shin", JEANS, below=(BOOT, self.ankle_z + 0.035 * H)), foot=toon("dr-boot", BOOT),
                       upperarm=toon("dr-sleeve", SHIRT), forearm=toon("dr-forearm", SKIN, above=(SHIRT, cuff)), hand=toon("dr-skin", SKIN)))
        build_up(self, toon("dr-sleeve", SHIRT), k=0.92, lines=False)
        roll = toon("dr-roll", SHIRT_D)
        for side in "LR":  # the pushed-up sleeve, rolled
            a, b = self.bone_pts(f"forearm.{side}")
            c, d = a + (b - a) * 0.3, (b - a).normalized()
            r = lerp(s["elbow_r"], s["wrist_r"], 0.3) * H * 1.32
            self.rig.attach(limb(self.P(f"roll.{side}"), c - d * 0.016, c + d * 0.012, r, r * 0.96, roll, n=14, ink=0.006, sub=1), f"forearm.{side}")
        # the henley's buttons under the open neck, and the belt's buckle
        tor = next(o for o in self.rig.parts if o.name == self.P("torso"))
        pel = next(o for o in self.rig.parts if o.name == self.P("pelvis"))
        for tag, bone, part, z, shapes in (
                ("placket", "chest", tor, self.neck_z - 0.085 * H, [(stroke2d([(sx, 0.004), (sx, -0.07)], 0.003), SHIRT_D, 0.004, 0) for sx in (-0.012, 0.012)] + [(ellipse2d(0, y, 0.005, 0.005, 10), "#8A7A5C", 0.004, 0) for y in (-0.022, -0.052)]),
                ("buckle", "hips", pel, self.hip_z + 0.05 * H, [([(-0.022, -0.017), (0.022, -0.017), (0.022, 0.017), (-0.022, 0.017)], "#B89048", 0.005, 0.004)])):
            e = self.rig.empty(self.P("fx-" + tag), Vector((0, -0.5, z)), bone)
            bpy.context.view_layer.update()
            for i, (pts, col, off, rim) in enumerate(shapes):
                C.decal(self.P(f"{tag}{i}"), pts, col, part, e.matrix_world.translation, 1.0, off, e, rim=rim)
        # the ring on its cord: gold on the bare skin of the open neck, where it reads
        e = self.rig.empty(self.P("fx-ring"), Vector((0, -0.5, self.neck_z - 0.035 * H)), "chest")
        bpy.context.view_layer.update()
        at = e.matrix_world.translation
        circ = lambda r: [(r * math.sin(2 * math.pi * k / 20), -0.052 + r * math.cos(2 * math.pi * k / 20)) for k in range(21)]
        for i, (pts, col, off) in enumerate(((stroke2d([(-0.085, 0.03), (-0.04, -0.012), (0.0, -0.04)], 0.0042), "#3A2414", 0.004), (stroke2d([(0.085, 0.03), (0.04, -0.012), (0.0, -0.04)], 0.0042), "#3A2414", 0.004),
                                             (stroke2d(circ(0.0105), 0.0062), "#5A3A0C", 0.0046), (stroke2d(circ(0.0105), 0.0036), GOLD, 0.0052))):
            C.decal(self.P(f"ring{i}"), pts, col, tor, at, 1.0, off, e)
        # the holster on the outside of his right thigh: a leather pouch on two straps, the pistol's grip out of the top
        a, b = self.bone_pts("thigh.R")
        d = (b - a).normalized()
        out = Vector((-1, 0.0, 0))
        tr = lambda t: lerp(s["thigh_r"], s["knee_r"], t) * H + 0.006 * H * math.sin(math.pi * min(1, t * 1.2)) ** 1.5
        lea, strap = toon("dr-holster", LEATHER), toon("dr-strap", "#4E2E18")
        p0, p1 = a + d * (0.3 * (b - a).length) + out * tr(0.3), a + d * (0.62 * (b - a).length) + out * tr(0.62)
        self.rig.attach(limb(self.P("holster"), p0, p1, 0.03, 0.026, lea, n=12, ink=0.006, sub=1), "thigh.R")
        self.rig.attach(limb(self.P("grip"), p0 + Vector((0, 0.012, 0.004)), p0 + Vector((-0.006, 0.042, 0.075)), 0.017, 0.015, toon("dr-gun", "#3C3C44"), n=10, squash=0.6, ink=0.005, sub=1), "thigh.R")
        for t in (0.36, 0.58):
            c = a + d * (t * (b - a).length)
            self.rig.attach(limb(self.P(f"strap{t}"), c - d * 0.011, c + d * 0.011, tr(t) * 1.1, tr(t) * 1.1, strap, n=16, ink=0.004, sub=1), "thigh.R")
        # a lean face, a square chin, short brown hair lifted at the front, stubble
        zm = self.neck_z + 0.02 * H + 0.2 * (H - self.neck_z - 0.02 * H)  # the mouth's height
        self.head(toon("dr-head", SKIN, beard=(STUB, zm + 0.004, 0.55, -1.0, 0.0, 0.0)), secs=[(0.0, 0.62, 0.6, -0.12), (0.09, 0.86, 0.86, -0.09), (0.33, 0.95, 0.99, -0.03), (0.62, 1.0, 1.02, 0.0), (0.86, 0.9, 0.92, 0.02), (1.0, 0.45, 0.48, 0.02)])
        human_face(self, SKIN, "#5C7486", "#3A2416", HAIR, hair="part")
        rich_eyes(self)
        hero_hair(self, HAIR)
        fine(self)

    def act(self, f, **k):
        human_act(self, f, **k)


CLAY, CLAY_D, ROBE, PLATE = "#B88E68", "#7E6650", "#A48668", "#8A7058"


class Soldier(G.Roman):
    """A clay soldier: built on the town's body (a robe to the knee, a belt, sandals) in clay, with plate armour, guards
    over the shoulders, a topknot and a moustache whose ends turn up. Statues: carved eyes with carved pupils, all in clay."""

    def __init__(self, name, H=1.86, head="square", **spec):
        super().__init__(name, H=H, head_h=0.172, head_w=0.078, skin=CLAY, tunic=ROBE, belt=CLAY_D, hair=CLAY_D, iris=CLAY_D, style="bun", head=head, eyes=1.0, **spec)
        for side in "LR":
            bpy.data.objects[self.P(f"white{side}1")].data.materials[0] = toon(name + "-skin", CLAY)  # carved: shaded like the face
            bpy.data.objects[self.P(f"brow{side}0")].data.materials[0] = toon(name + "-hair", CLAY_D)
            for n in ("irim", "glint", "glint2"):
                bpy.data.objects[self.P(f"{n}{side}0")].hide_render = True
            for n, col in (("iris", CLAY_D), ("pup", "#4E3C2C")):  # carved pupils, shaded (as blank rings they read as goggles)
                bpy.data.objects[self.P(f"{n}{side}0")].data.materials[0] = toon(f"{name}-{n}", col)
        for o in self.rig.parts:  # the town's sandals and their straps, in clay
            if o.name.rsplit("-", 1)[-1] in ("sole.L", "sole.R", "strap.L", "strap.R"):
                o.data.materials[0] = toon(name + "-shoe", CLAY_D)
            elif o.name.rsplit("-", 1)[-1] in ("shin.L", "shin.R"):
                o.data.materials[0] = toon(name + "-leg", ROBE)
        H, s = self.H, self.spec
        k = s.get("build", 1.0)
        wr, cr, dp = s["waist_w"] * H * k, s["chest_w"] * H * k, s["depth"]
        z0, z1 = self.hip_z + 0.07 * H, lerp(self.hip_z, self.neck_z, 0.86)
        m = toon(name + "-plates", PLATE)
        ring = lambda t, g: oval(lerp(wr * 1.24, cr * 1.07, t) * g, lerp(wr * dp * 1.45, cr * dp * 1.06, t) * g, lerp(z0, z1, t), 40)
        for i in range(6):  # rows of plates, each hanging over the one below
            self.rig.attach(loft(self.P(f"plates{i}"), [ring((i + 1.15) / 6, 1.0), ring(i / 6, 1.07)], m, sub=1, ink=0.005, caps=False), "spine")
        ar = s.get("arm_r", 0.03) * H
        for side, sx in (("L", 1), ("R", -1)):
            sh, el = self.bone_pts(f"upperarm.{side}")
            self.rig.attach(limb(self.P(f"guard.{side}"), sh + Vector((-sx * 0.012 * H, 0, 0.016 * H)), sh.lerp(el, 0.42), ar * 1.7, ar * 1.62, m, n=14, squash=0.9, ink=0.006, sub=1), f"upperarm.{side}")
        hr, hz, hh = self.head_r, self.head_z0, self.head_h
        bm = toon(name + "-hair", CLAY_D)
        for sx in (1, -1):
            self.rig.attach(limb(self.P(f"tash{sx}"), (sx * hr * 0.04, -hr * 1.07, hz + hh * 0.29), (sx * hr * 0.42, -hr * 0.97, hz + hh * 0.33), hr * 0.08, hr * 0.05, bm, n=8, squash=0.7, ink=0.004), "head")

    def act(self, f, **k):
        human_act(self, f, **k)


ARMY = [  # every face its own: height, head, build
    dict(H=1.86, head="square"), dict(H=1.8, head="long", chest_w=0.11, waist_w=0.09), dict(H=1.9, head="round", chest_w=0.13, waist_w=0.11, shoulders=0.26),
    dict(H=1.83, head="heart"), dict(H=1.88, head="long", shoulders=0.26), dict(H=1.78, head="square", chest_w=0.125, waist_w=0.105),
    dict(H=1.92, head="round"), dict(H=1.84, head="heart", chest_w=0.12)]
