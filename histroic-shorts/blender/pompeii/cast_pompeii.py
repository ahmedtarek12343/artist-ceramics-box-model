# The cast of the Pompeii Short: the Flash (from our own card in src/characters/Hero.tsx: red suit and cowl, white lenses,
# a white disc with a gold bolt, gold wings, belt and boots) and the people of the town, each told apart by height, build,
# head, hair and one thing only they have.
import math, os, sys
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "lib"), os.path.join(HERE, "..", "arms"), os.path.join(HERE, "..", "hal")]
import cast3d as C
from cast3d import Char, blob, limb, toon, ellipse2d
from cast_arms import human_face, human_act, coat_skirt
from cast_hal import rich_eyes, build_up

# painted, not cut: soft shading into blue-violet shadows (the look the owner asked for on December 18, 2026)
C.RAMP = [(0.0, (0.33, 0.35, 0.54)), (0.24, (0.52, 0.54, 0.72)), (0.5, (0.86, 0.87, 0.93)), (0.72, (1.0, 1.0, 1.0)), (0.9, (1.13, 1.1, 1.03))]
RED, GOLD, WHITE = "#DC2A2E", "#FFC832", "#FFFFFF"
BOLT = [(0.012, 0.05), (-0.03, -0.006), (-0.004, -0.006), (-0.014, -0.05), (0.03, 0.01), (0.005, 0.01), (0.024, 0.05)]


def fine(ch):
    """Drawings that follow a round head closely (a coarse one lets what is under it show through in black nicks)."""
    for o in bpy.data.objects:
        if o.name in {ch.P(n) for n in ("jaw0", "jaw1", "whiteL0", "whiteL1", "whiteR0", "whiteR1")}:
            m = o.modifiers.new("fine", "SUBSURF")
            m.subdivision_type, m.levels, m.render_levels = "SIMPLE", 2, 2
            o.modifiers.move(len(o.modifiers) - 1, 0)


class Flash(Char):
    """A runner: long legs, narrow hips, a lean chest."""

    def __init__(self, name="flash"):
        super().__init__(name, dict(H=1.83, head_h=0.175, head_w=0.074, hip=0.475, shoulders=0.25, hips=0.098, chest_w=0.116, waist_w=0.07, chest_out=1.4, hand_k=1.2, depth=0.62,
                                    arm_r=0.031, elbow_r=0.024, wrist_r=0.02, thigh_r=0.046, knee_r=0.031, ankle_r=0.022, neck_k=1.05))
        H, SK = self.H, "#EDB58E"
        self.skin = RED  # (the cowl: what the chin and neck are cut from)
        wrist_z = self.sh_z - 0.32 * H
        suit = toon("fl-suit", RED)
        self.body(dict(torso=suit, pelvis=toon("fl-pelvis", RED, band=(GOLD, self.hip_z + 0.048 * H, self.hip_z + 0.08 * H)), neck=suit, thigh=suit,
                       shin=toon("fl-shin", RED, below=(GOLD, self.knee_z - 0.06 * H)), foot=toon("fl-boot", GOLD), upperarm=suit,
                       forearm=toon("fl-arm", RED, below=(GOLD, wrist_z + 0.03 * H)), hand=toon("fl-glove", RED)))
        self.head(toon("fl-cowl", RED), secs=[(0.0, 0.6, 0.6, -0.11), (0.09, 0.84, 0.86, -0.08), (0.33, 0.95, 0.99, -0.03), (0.62, 1.0, 1.02, 0.0), (0.86, 0.9, 0.92, 0.02), (1.0, 0.45, 0.48, 0.02)])
        human_face(self, RED, WHITE, "#7C1014", "#000000", hair=None, eye_white=WHITE, pupil=WHITE)
        # the cowl is open from under the nose to the chin: skin laid on the red head, under the mouths
        self.feature("jaw", self.fpt(0.0, 0.2))
        r = self.head_r
        self.draw("jaw", "jaw", [(x * r, y) for x, y in ((-0.62, 0.028), (-0.3, 0.036), (0.0, 0.03), (0.3, 0.036), (0.62, 0.028), (0.66, -0.004), (0.5, -0.04), (0.22, -0.058), (-0.22, -0.058), (-0.5, -0.04), (-0.66, -0.004))], SK, 1.0, off=0.002, rim=0.003)
        fine(self)
        build_up(self, suit, k=0.95)
        gold = toon("fl-gold", GOLD)
        z0, hh = self.head_z0, self.head_h
        for s in (1, -1):  # a gold wing over each ear: three feathers swept back
            for k, (ln, up) in enumerate(((0.115, 0.085), (0.095, 0.05), (0.07, 0.018))):
                a = Vector((s * r * 1.0, -0.012, z0 + hh * (0.5 + 0.03 * k)))
                self.rig.attach(limb(self.P(f"wing{s}{k}"), a, a + Vector((s * (0.06 - 0.01 * k), ln * 0.8, up + 0.02)), 0.019 - 0.002 * k, 0.004, gold, n=8, squash=0.45, ink=0.004, sub=1), "head")
        for side, sx in (("L", 1), ("R", -1)):  # and a small one on the outside of each boot
            h, t = self.bone_pts(f"shin.{side}")
            a = t + (h - t) * 0.34 + Vector((sx * 0.04, 0.01, 0))
            self.rig.attach(limb(self.P(f"bootwing{side}"), a, a + Vector((sx * 0.02, 0.075, 0.05)), 0.016, 0.004, gold, n=8, squash=0.5, ink=0.004, sub=1), f"shin.{side}")
        e = self.rig.empty(self.P("fx-emblem"), Vector((0, -0.4, self.chest_z + 0.055 * H)), "chest")
        tor = next(o for o in self.rig.parts if o.name == self.P("torso"))
        bpy.context.view_layer.update()
        at = e.matrix_world.translation
        C.decal(self.P("disc"), ellipse2d(0, 0, 0.062, 0.062, 28), WHITE, tor, at, 1.0, 0.004, e, rim=0.007)
        C.decal(self.P("bolt"), [(x * 1.35, y * 1.35) for x, y in BOLT], GOLD, tor, at, 1.0, 0.0065, e, rim=0.004)

    def act(self, f, **k):
        human_act(self, f, **k)


class Roman(Char):
    """Someone from the town, in a belted tunic. long: to the ankle; cushion: tied on top of the head against the stones,
    as Pliny wrote that people did."""

    def __init__(self, name, H=1.7, skin="#D89A70", tunic="#E4D4AE", belt="#6A4A30", hair="#2E2018", iris="#4A3018", style="part", long=False, cushion=None, beard=None, shawl=None, trousers=None, **spec):
        kid = H < 1.35
        s = dict(H=H, head_h=0.25 if kid else 0.185, head_w=0.112 if kid else 0.08, shoulders=0.22 if kid else 0.235, hips=0.1, chest_w=0.105, waist_w=0.09, hand_k=1.3, depth=0.7, arm_r=0.03, skirt=not trousers, neck_k=0.9)
        s.update(spec)
        super().__init__(name, s)
        n, self.long = name, long
        cloth, sk = toon(n + "-tunic", tunic, band=(belt, self.hip_z + 0.075 * H, self.hip_z + 0.1 * H)), toon(n + "-skin", skin)
        self.skin = skin
        if trousers:  # someone from our own time (the comic's city): a jacket, trousers, shoes
            leg, sl = toon(n + "-trousers", trousers), toon(n + "-jacket", tunic)
            self.body(dict(torso=cloth, pelvis=leg, neck=sk, thigh=leg, shin=leg, foot=toon(n + "-shoe", "#22262C"), upperarm=sl, forearm=sl, hand=sk))
        else:
            self.body(dict(torso=cloth, pelvis=toon(n + "-cloth", tunic), neck=sk, thigh=sk, shin=sk, foot=toon(n + "-sandal", "#7A4E2C"),
                           upperarm=toon(n + "-sleeve", skin, above=(tunic, self.sh_z - 0.1 * H)), forearm=sk, hand=sk))
        z0, z1 = self.hip_z + 0.08 * H, self.ankle_z + 0.02 * H if long else self.knee_z + 0.005 * H
        if trousers:
            z1 = None
        sk_ = z1 and coat_skirt(self, "skirt", toon(n + "-cloth", tunic), z0, z1, gap=0.03, flare=1.55 if long else 1.5, wide=1.2)
        if sk_:
            sk_.data.transform(Matrix.Rotation(math.pi, 4, "Z"))  # its seam goes to the back
            self.rig.skin(sk_, z0, z1, self.hw)
        self.head(sk)
        human_face(self, skin, iris, beard or hair, hair, hair=None if style == "bald" else "slick" if style == "bun" else "part")
        rich_eyes(self)
        fine(self)
        hr, hz, hh = self.head_r, self.head_z0, self.head_h
        hm = toon(n + "-hair", hair)
        at = lambda o: self.rig.attach(o, "head")
        if style == "curls":  # a head of curls
            for k in range(26):
                a, b = 2.399 * k, math.acos(1 - (k + 0.5) / 26)
                p = Vector((math.sin(b) * math.cos(a) * hr * 1.06, math.sin(b) * math.sin(a) * hr * 1.06 + hr * 0.1, hz + hh * 0.66 + math.cos(b) * hh * 0.42))
                at(limb(self.P(f"curl{k}"), p, p + Vector((0.006, 0.0, 0.012)), hr * 0.25, hr * 0.22, hm, n=8, ink=0.004, sub=1))
        if style == "bun":
            for sx in (1, -1):  # parted in the middle, drawn back over her ears
                a, b, c = (sx * hr * 0.03, -hr * 0.98, hz + hh * 0.84), (sx * hr * 0.82, -hr * 0.62, hz + hh * 0.66), (sx * hr * 1.0, hr * 0.15, hz + hh * 0.46)
                at(limb(self.P(f"hairf{sx}"), a, b, hr * 0.2, hr * 0.26, hm, n=10, ink=0.005))
                at(limb(self.P(f"hairs{sx}"), b, c, hr * 0.26, hr * 0.24, hm, n=10, ink=0.005))
            at(limb(self.P("bun"), (0, hr * 1.0, hz + hh * 0.78), (0, hr * 1.35, hz + hh * 0.82), hr * 0.42, hr * 0.36, hm, n=12, ink=0.006))
            at(limb(self.P("bunband"), (0, hr * 0.98, hz + hh * 0.775), (0, hr * 1.06, hz + hh * 0.785), hr * 0.45, hr * 0.45, toon(n + "-band", belt), n=12, ink=0.005))
        if style == "tail":  # two plaits
            for sx in (1, -1):
                at(limb(self.P(f"plait{sx}"), (sx * hr * 0.9, hr * 0.3, hz + hh * 0.5), (sx * hr * 1.15, hr * 0.35, hz - hh * 0.02), hr * 0.22, hr * 0.12, hm, n=10, ink=0.005))
        if beard:
            bm = toon(n + "-beard", beard)
            for sx in (1, -1):
                at(limb(self.P(f"beard{sx}"), (sx * hr * 0.82, -hr * 0.35, hz + hh * 0.34), (sx * hr * 0.2, -hr * 0.92, hz), hr * 0.2, hr * 0.3, bm, n=10, ink=0.005))
                at(limb(self.P(f"tash{sx}"), (sx * hr * 0.03, -hr * 1.04, hz + hh * 0.3), (sx * hr * 0.44, -hr * 0.92, hz + hh * 0.24), hr * 0.1, hr * 0.06, bm, n=8, squash=0.7, ink=0.004))
            at(limb(self.P("beardtip"), (0, -hr * 0.85, hz + hh * 0.02), (0, -hr * 0.8, hz - hh * 0.2), hr * 0.34, hr * 0.12, bm, n=10, ink=0.005))
        if cushion:
            sq = lambda v: math.copysign(abs(v) ** 0.45, v)  # a square pillow, its corners drooping past his ears
            ring = lambda z, k: [Vector((hr * 1.75 * k * sq(math.cos(t)), hr * 1.5 * k * sq(math.sin(t)), H * z - 0.03 * k * abs(math.sin(2 * t)) ** 2)) for t in (2 * math.pi * i / 24 for i in range(24))]
            at(C.loft(self.P("cushion"), [ring(0.98, 0.6), ring(0.988, 0.92), ring(1.012, 1.04), ring(1.04, 0.95), ring(1.058, 0.6)], toon(n + "-cushion", cushion), sub=1, ink=0.007))
            tie = toon(n + "-tie", "#EDE4CC")
            for sx in (1, -1):  # the cloth that ties it under the chin
                side = (sx * hr * 1.02, -hr * 0.12, hz + hh * 0.3)
                at(limb(self.P(f"tie{sx}"), (sx * hr * 1.12, -hr * 0.05, H * 1.01), side, 0.011, 0.011, tie, n=8, squash=0.5, ink=0.003, sub=1))
                at(limb(self.P(f"tieb{sx}"), side, (0.0, -hr * 0.62, hz - hh * 0.03), 0.011, 0.011, tie, n=8, squash=0.5, ink=0.003, sub=1))
        if shawl:  # a cloth over the shoulders
            sm = toon(n + "-shawl", shawl)
            for sx in (1, -1):
                top = (sx * self.sw * 0.95, 0.0, self.sh_z + 0.018 * H)
                self.rig.attach(limb(self.P(f"shawl{sx}"), (0, 0.045 * H, self.neck_z - 0.005 * H), top, 0.034 * H, 0.04 * H, sm, n=10, ink=0.006), "chest")
                self.rig.attach(limb(self.P(f"shawlb{sx}"), top, (sx * 0.015 * H, -0.085 * H, self.chest_z), 0.04 * H, 0.026 * H, sm, n=10, ink=0.006), "chest")

    def act(self, f, **k):
        human_act(self, f, **k)


TOWN = dict(
    boy=dict(H=1.18, skin="#D08E62", tunic="#5E9AA8", belt="#E4D4AE", hair="#231812", style="curls"),
    girl=dict(H=1.06, skin="#E2AA80", tunic="#F0C862", belt="#4E6EA0", hair="#6A3E20", style="tail"),
    mother=dict(H=1.68, skin="#DCA078", tunic="#6C86B8", belt="#EAD9A8", hair="#3A2418", style="bun", long=True, chest_w=0.1, waist_w=0.076, hips=0.115, shawl="#E8DCC0"),
    elder=dict(H=1.6, skin="#C98A62", tunic="#EDE6D2", belt="#8A7A5A", hair="#E6E2D8", style="bald", beard="#E6E2D8", long=True, chest_w=0.092, waist_w=0.085, shoulders=0.205, arm_r=0.024),
    baker=dict(H=1.74, skin="#E0A27C", tunic="#B98A4A", belt="#F0E8D4", hair="#1E1612", style="bald", beard="#1E1612", cushion="#8FB0B8", chest_w=0.15, waist_w=0.15, shoulders=0.28, arm_r=0.04, hips=0.14, thigh_r=0.05),
    # the comic's city
    passenger=dict(H=1.62, skin="#E8B892", tunic="#3F8A8C", belt="#2C4E58", hair="#1C1614", style="bun", trousers="#4A4E62", chest_w=0.098, waist_w=0.074, hips=0.11),
    guard=dict(H=1.8, skin="#DCA880", tunic="#6A7484", belt="#2A2E36", hair="#17130F", style="part", trousers="#3A4250", chest_w=0.13, shoulders=0.27),
    student=dict(H=1.55, skin="#E6B48C", tunic="#C9A040", belt="#7A5A20", hair="#1A1512", style="tail", trousers="#3E4C6A"),
    baker2=dict(H=1.7, skin="#D8A27A", tunic="#8C9AA4", belt="#4A5560", hair="#4A4440", style="bald", beard="#8A8680", trousers="#4C4440", waist_w=0.13, chest_w=0.13, hips=0.125),
    aunt=dict(H=1.56, skin="#E2B28C", tunic="#7C5A86", belt="#40304A", hair="#6C6662", style="bun", trousers="#35323E", waist_w=0.1),
    porter=dict(H=1.7, skin="#B87850", tunic="#8C6A9A", belt="#E4D4AE", hair="#2A1C12", style="curls", chest_w=0.13, shoulders=0.27, arm_r=0.036),
    widow=dict(H=1.58, skin="#CE966C", tunic="#4E5C50", belt="#C8B48A", hair="#8C8478", style="bun", long=True, waist_w=0.1, hips=0.12, shawl="#B7A07A"),
    clerk=dict(H=1.78, skin="#E4B08A", tunic="#D8C49A", belt="#5C7A8C", hair="#5A3A20", style="part", long=True, chest_w=0.092, waist_w=0.072, shoulders=0.215, cushion="#9AA86A"),
    maid=dict(H=1.52, skin="#9A6040", tunic="#C98F3E", belt="#3E5A66", hair="#17110D", style="tail", long=True, chest_w=0.096, waist_w=0.074, hips=0.11),
    weaver=dict(H=1.84, skin="#A86A44", tunic="#7E8A58", belt="#3A2E22", hair="#17110D", cushion="#D8A85A", chest_w=0.1, waist_w=0.075, shoulders=0.23))


def person(who):
    return Roman(who, **TOWN[who])
