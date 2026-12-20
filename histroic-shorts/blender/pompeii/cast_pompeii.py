# The cast of the Pompeii Short: the Flash (from our own card in src/characters/Hero.tsx: red suit and cowl, white lenses,
# a white disc with a gold bolt, gold wings, belt and boots) and the people of the town, each told apart by height, build,
# head, hair and one thing only they have.
import math, os, sys
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "lib"), os.path.join(HERE, "..", "arms"), os.path.join(HERE, "..", "hal")]
import cast3d as C
from cast3d import Char, blob, limb, loft, toon, ellipse2d, lerp, clamp
from cast_arms import human_face, human_act, body_lines, stroke2d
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
        super().__init__(name, dict(H=1.83, head_h=0.185, head_w=0.08, hip=0.475, shoulders=0.25, hips=0.098, chest_w=0.116, waist_w=0.07, chest_out=1.4, hand_k=1.2, depth=0.62,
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


HEADS = {  # (height 0 chin .. 1 crown, width, depth, forward): what tells a face apart before its colours do
    "round": [(0.0, 0.5, 0.55, -0.1), (0.1, 0.82, 0.86, -0.07), (0.34, 1.02, 1.0, -0.02), (0.62, 1.03, 1.03, 0.0), (0.86, 0.9, 0.92, 0.02), (1.0, 0.45, 0.48, 0.02)],
    "long": [(0.0, 0.42, 0.5, -0.12), (0.1, 0.66, 0.78, -0.09), (0.34, 0.86, 0.95, -0.03), (0.62, 0.92, 1.0, 0.0), (0.86, 0.84, 0.9, 0.02), (1.0, 0.42, 0.46, 0.02)],
    "square": [(0.0, 0.72, 0.66, -0.12), (0.08, 0.95, 0.9, -0.09), (0.33, 1.0, 1.0, -0.03), (0.62, 0.98, 1.02, 0.0), (0.86, 0.88, 0.92, 0.02), (1.0, 0.45, 0.48, 0.02)],
    "heart": [(0.0, 0.36, 0.46, -0.13), (0.1, 0.68, 0.76, -0.09), (0.34, 0.95, 0.96, -0.03), (0.62, 1.0, 1.02, 0.0), (0.86, 0.9, 0.92, 0.02), (1.0, 0.45, 0.48, 0.02)]}


def oval(rx, ry, z, n=48, fold=0.0, nf=11, ph=0.0, yo=0.0):
    """A ring of cloth: fold pleats it nf times."""
    k = lambda t: 1 + fold * math.cos(nf * t + ph) + 0.5 * fold * math.cos((nf + 4) * t + 2 * ph)
    return [Vector((rx * k(t) * math.cos(t), yo + ry * k(t) * math.sin(t), z)) for t in (2 * math.pi * i / n for i in range(n))]


class Roman(Char):
    """Someone from the town, dressed as people were: a tunic of straight cloth, belted so that it hangs over the belt a
    little, short loose sleeves, two woven stripes from the shoulders to the hem, sandals. Men's end at the knee, women's
    at the ankle. (Version 1 had a puffed skirt on everybody: "he's wearing a dress".) long: to the ankle; cloak: a cloth
    from the right hip over the left shoulder; veil: a cloth over the head; cushion: tied on top of the head against the
    stones, as Pliny wrote that people did; trousers: someone from our own time (the comic's city)."""

    def __init__(self, name, H=1.7, skin="#D89A70", tunic="#E4D4AE", belt="#6A4A30", hair="#2E2018", iris="#4A3018", style="crop", head="round", long=False, hem=None, stripe=None, cushion=None, beard=None,
                 cloak=None, veil=None, trousers=None, eyes=1.22, **spec):
        kid = H < 1.35
        s = dict(H=H, head_h=0.27 if kid else 0.205, head_w=0.12 if kid else 0.091, shoulders=0.22 if kid else 0.245, hips=0.1, chest_w=0.116, waist_w=0.098, hand_k=1.3, depth=0.72, arm_r=0.03, thigh_r=0.042, skirt=not trousers, neck_k=0.95)
        s.update(spec)
        super().__init__(name, s)
        n, self.long, self.fk = name, long, eyes * (0.92 if kid else 1.0)
        cloth, sk = toon(n + "-tunic", tunic), toon(n + "-skin", skin)
        self.skin = skin
        leather = toon(n + "-sandal", "#6E4526")
        if trousers:
            leg, sl = toon(n + "-trousers", trousers), toon(n + "-jacket", tunic)
            self.body(dict(torso=cloth, pelvis=leg, neck=sk, thigh=leg, shin=leg, foot=toon(n + "-shoe", "#22262C"), upperarm=sl, forearm=sl, hand=sk))
        else:
            z1 = self.knee_z + 0.005 * H if hem is None else hem  # cloth where the tunic hides the limb, skin where it shows: never two surfaces fighting at a joint
            sh, el = self.bone_pts("upperarm.L")
            print("ARM", n, round(sh.z, 3), round(el.z, 3), "knee", round(self.knee_z, 3), "hem", round(z1, 3))
            thigh = cloth if long else toon(n + "-thigh", tunic, below=(skin, max(z1, self.knee_z) + 0.03 * H))
            self.body(dict(torso=cloth, pelvis=cloth, neck=sk, thigh=thigh, shin=toon(n + "-shin", skin, band=("#6E4526", self.ankle_z + 0.018 * H, self.ankle_z + 0.032 * H)), foot=sk, upperarm=toon(n + "-upperarm", tunic, below=(skin, sh.z + (el.z - sh.z) * 0.5)), forearm=sk, hand=sk))
            self.dress(cloth, toon(n + "-belt", belt), toon(n + "-stripe", stripe) if stripe else None, stripe, long, hem)
            for side in "LR":  # a sole under the foot and a strap over it
                h = self.bone_pts(f"foot_ik.{side}")[0]
                L = 0.13 * H * s.get("foot_k", 1.0)
                at = lambda o: self.rig.attach(o, f"foot_ik.{side}")
                at(limb(self.P(f"sole.{side}"), (h.x, 0.034 * H, 0.011 * H), (h.x, -L * 0.82, 0.009 * H), 0.03 * H, 0.027 * H, leather, n=12, squash=0.3, ink=0.004, sub=1))
                at(limb(self.P(f"strap.{side}"), (h.x - 0.026 * H, -L * 0.42, 0.028 * H), (h.x + 0.026 * H, -L * 0.42, 0.028 * H), 0.012 * H, 0.012 * H, leather, n=8, ink=0.003, sub=1))
        self.head(sk, secs=HEADS["round" if kid else head])
        human_face(self, skin, iris, beard or hair, hair, hair={"bald": None, "bun": "slick"}.get(style, "part"))
        rich_eyes(self)
        fine(self)
        hr, hz, hh = self.head_r, self.head_z0, self.head_h
        hm = toon(n + "-hair", hair)
        at = lambda o: self.rig.attach(o, "head")
        if style == "crop":  # short hair combed forward over the brow
            for k in range(9):
                u = (k - 4) / 4
                a = (u * hr * 0.72, -hr * (0.74 - 0.34 * u * u), hz + hh * (1.0 - 0.06 * u * u))
                b = (u * hr * 0.86, -hr * (1.03 - 0.36 * u * u), hz + hh * (0.8 - 0.03 * (k % 2) - 0.02 * u * u))
                at(limb(self.P(f"lock{k}"), a, b, hr * 0.17, hr * 0.09, hm, n=8, ink=0.004, sub=1))
        if style == "curls":  # a head of curls
            for k in range(30):
                a, b = 2.399 * k, math.acos(1 - (k + 0.5) / 26) if k < 26 else 1.45
                p = Vector((math.sin(b) * math.cos(a) * hr * 1.04, math.sin(b) * math.sin(a) * hr * 1.04 + hr * 0.1, hz + hh * 0.66 + math.cos(b) * hh * 0.4))
                at(limb(self.P(f"curl{k}"), p, p + Vector((0.006, 0.0, 0.012)), hr * 0.25, hr * 0.22, hm, n=8, ink=0.004, sub=1))
        if style == "bun":
            for sx in (1, -1):  # parted in the middle, drawn back over her ears
                a, b, c = (sx * hr * 0.03, -hr * 0.98, hz + hh * 0.84), (sx * hr * 0.82, -hr * 0.62, hz + hh * 0.66), (sx * hr * 1.0, hr * 0.15, hz + hh * 0.46)
                at(limb(self.P(f"hairf{sx}"), a, b, hr * 0.2, hr * 0.26, hm, n=10, ink=0.005))
                at(limb(self.P(f"hairs{sx}"), b, c, hr * 0.26, hr * 0.24, hm, n=10, ink=0.005))
            at(limb(self.P("bun"), (0, hr * 1.0, hz + hh * 0.78), (0, hr * 1.35, hz + hh * 0.82), hr * 0.42, hr * 0.36, hm, n=12, ink=0.006))
            at(limb(self.P("bunband"), (0, hr * 0.98, hz + hh * 0.775), (0, hr * 1.06, hz + hh * 0.785), hr * 0.45, hr * 0.45, toon(n + "-band", belt), n=12, ink=0.005))
        if style == "tail":  # two plaits, a ribbon round each end
            for sx in (1, -1):
                a, b = Vector((sx * hr * 0.95, hr * 0.2, hz + hh * 0.52)), Vector((sx * hr * 1.12, hr * 0.28, hz - hh * 0.06))
                for k in range(4):
                    p, q = a.lerp(b, k / 4), a.lerp(b, (k + 1) / 4)
                    at(limb(self.P(f"plait{sx}{k}"), p, q, hr * (0.22 - 0.02 * k), hr * (0.2 - 0.02 * k), hm, n=10, ink=0.004, sub=1))
                at(limb(self.P(f"ribbon{sx}"), b, b + Vector((0, 0, -0.012)), hr * 0.16, hr * 0.16, toon(n + "-band", belt), n=10, ink=0.004, sub=1))
        if beard:  # full, round the jaw from ear to ear, with a moustache
            bm = toon(n + "-beard", beard)
            P = [Vector((hr * 0.98 * math.sin(t), -hr * (0.98 * math.cos(t) + 0.02), hz + hh * (0.06 + 0.34 * (abs(t) / 1.35) ** 2))) for t in (-1.35, -0.9, -0.45, 0.0, 0.45, 0.9, 1.35)]
            for k, (p, q) in enumerate(zip(P, P[1:])):
                r = lambda i: hr * (0.15 + 0.13 * math.cos((i - 3) / 3 * 1.4))
                at(limb(self.P(f"beard{k}"), p, q, r(k), r(k + 1), bm, n=10, ink=0.005))
            for sx in (1, -1):
                at(limb(self.P(f"tash{sx}"), (sx * hr * 0.03, -hr * 1.06, hz + hh * 0.3), (sx * hr * 0.46, -hr * 0.94, hz + hh * 0.22), hr * 0.1, hr * 0.06, bm, n=8, squash=0.7, ink=0.004))
        if cushion:
            sq = lambda v: math.copysign(abs(v) ** 0.45, v)  # a square pillow, its corners drooping past his ears
            ring = lambda z, k: [Vector((hr * 1.75 * k * sq(math.cos(t)), hr * 1.5 * k * sq(math.sin(t)), H * z - 0.03 * k * abs(math.sin(2 * t)) ** 2)) for t in (2 * math.pi * i / 24 for i in range(24))]
            at(loft(self.P("cushion"), [ring(0.98, 0.6), ring(0.988, 0.92), ring(1.012, 1.04), ring(1.04, 0.95), ring(1.058, 0.6)], toon(n + "-cushion", cushion), sub=1, ink=0.007))
            tie = toon(n + "-tie", "#EDE4CC")
            for sx in (1, -1):  # the cloth that ties it under the chin
                side = (sx * hr * 1.04, -hr * 0.12, hz + hh * 0.3)
                at(limb(self.P(f"tie{sx}"), (sx * hr * 1.14, -hr * 0.05, H * 1.01), side, 0.011, 0.011, tie, n=8, squash=0.5, ink=0.003, sub=1))
                at(limb(self.P(f"tieb{sx}"), side, (0.0, -hr * 0.62, hz - hh * 0.06), 0.011, 0.011, tie, n=8, squash=0.5, ink=0.003, sub=1))
        if veil:  # over the hair, down to the shoulders behind
            R_ = []
            for t, k in ((0.0, 1.22), (0.18, 1.2), (0.45, 1.16), (0.75, 1.02), (0.93, 0.62), (1.0, 0.2)):
                ring = []
                for i in range(24):
                    a = 2 * math.pi * i / 24
                    fy = -math.sin(a)  # 1 at the front
                    edge = lerp(-0.2, 0.9, clamp(fy * 0.5 + 0.5) ** 1.1)
                    ring.append(Vector((hr * k * math.cos(a), hr * k * math.sin(a) + hr * 0.05, hz + hh * lerp(edge, 1.1, t))))
                R_.append(ring)
            at(loft(self.P("veil"), R_, toon(n + "-veil", veil), sub=2, ink=0.008))
        if cloak:
            self.cloak(toon(n + "-cloak", cloak))

    def draw(self, name, feat, pts, color, scale, off=0.004, rim=0.0):  # bigger eyes, brows and mouths than the older casts
        return super().draw(name, feat, pts, color, scale * getattr(self, "fk", 1.0), off, rim)

    def dress(self, cloth, belt, stripe_m, stripe, long, hem):
        H, n = self.H, 48
        ww, zb = self.spec["waist_w"] * H, self.hip_z + 0.085 * H  # the belt
        dp = self.spec["depth"] * 1.3
        z1 = self.ankle_z + 0.03 * H if long else (hem if hem is not None else self.knee_z + 0.005 * H)
        hip = max(ww * 1.12, self.hw + 0.052 * H)
        # the skirt: straight down from the hips, its folds deeper toward the hem; an inside, so nobody looks through it
        fl, fd = (1.16, 0.055) if long else (1.1, 0.045)
        out = [oval(ww * 1.04, ww * dp, zb, n), oval(hip, ww * dp * 1.06, lerp(zb, z1, 0.3), n, fd * 0.35), oval(hip * lerp(1, fl, 0.5), ww * dp * lerp(1.08, fl, 0.5), lerp(zb, z1, 0.65), n, fd * 0.8), oval(hip * fl, ww * dp * fl * 1.04, z1, n, fd)]
        inn = [[Vector((p.x * 0.95, p.y * 0.95, p.z + (0.004 if i else 0))) for p in r] for i, r in enumerate(out[::-1])]
        o = loft(self.P("skirt"), out + inn, cloth, sub=1, ink=0.008, caps=False)
        if stripe_m:
            o.data.materials.append(stripe_m)
            for k, p in enumerate(o.data.polygons):
                if (k % n) in (7, 16, 31, 40) and k < 3 * n:
                    p.material_index = len(o.data.materials) - 1
        self.rig.skin(o, zb, z1, self.hw)
        # what the belt gathers hangs over it
        self.rig.attach(loft(self.P("blouse"), [oval(ww * 0.8, ww * dp * 0.8, zb - 0.004 * H, n), oval(ww * 1.12, ww * dp * 1.1, zb + 0.004 * H, n, 0.03, 9), oval(ww * 1.15, ww * dp * 1.12, zb + 0.03 * H, n, 0.03, 9), oval(ww * 1.06, ww * dp * 1.03, zb + 0.075 * H, n, 0.015, 9), oval(ww * 0.9, ww * dp * 0.9, zb + 0.1 * H, n)], cloth, sub=1, ink=0.007), "hips")
        self.rig.attach(loft(self.P("belt"), [oval(ww * k, ww * dp * k, zb + z * H, n) for k, z in ((1.0, -0.03), (1.13, -0.028), (1.15, -0.014), (1.13, 0.0), (1.0, 0.002))], belt, sub=1, ink=0.005), "hips")
        kn = (0.03 * H, -ww * dp * 1.12, zb - 0.014 * H)  # its knot and two ends
        self.rig.attach(limb(self.P("knot"), kn, (kn[0] + 0.012 * H, kn[1] - 0.004, kn[2]), 0.016 * H, 0.014 * H, belt, n=8, ink=0.004, sub=1), "hips")
        for k, (dx, ln) in enumerate(((0.004, 0.06), (0.024, 0.045))):
            self.rig.attach(limb(self.P(f"beltend{k}"), (kn[0] + dx * H, kn[1] - 0.006, kn[2]), (kn[0] + dx * H * 1.6, kn[1] - 0.012, kn[2] - ln * H), 0.009 * H, 0.011 * H, belt, n=8, squash=0.4, ink=0.003, sub=1), "hips")
        ar = self.spec["arm_r"] * H
        for side, sx in (("L", 1), ("R", -1)):  # short sleeves, wide and loose
            sh, el = self.bone_pts(f"upperarm.{side}")
            self.rig.attach(limb(self.P(f"sleeve.{side}"), sh + Vector((-sx * 0.02 * H, 0, 0.008 * H)), sh.lerp(el, 0.62), ar * 1.3, ar * 1.42, cloth, n=14, ink=0.008, sub=1), f"upperarm.{side}")
        if stripe:
            z = self.chest_z
            top, low = self.neck_z - 0.012 * H - z, zb + 0.1 * H - z
            body_lines(self, "stripes", "spine", (0, -0.5, z), [([(sx * 0.052 * H + w, y) for w, y in ((-0.009 * H, low), (0.009 * H, low), (0.009 * H, top), (-0.009 * H, top))], stripe) for sx in (1, -1)])
        self.rig.attach(loft(self.P("collar"), [oval(0.05 * H * k, 0.045 * H * k, self.neck_z + z * H, 24) for k, z in ((0.8, -0.006), (1.06, -0.004), (1.04, 0.008), (0.8, 0.01))], cloth, sub=1, ink=0.004), "chest")

    def cloak(self, m):
        """A wide cloth from the right hip up across the chest, over the left shoulder and down the back to the hip."""
        H, s = self.H, self.spec
        cw, dp = s["chest_w"] * H, s["depth"]
        K = [((-1.02 * cw, 0.0, self.hip_z + 0.1 * H), (-1, 0, 0)), ((-0.72 * cw, -0.86 * cw, self.hip_z + 0.15 * H), (-0.5, -1, 0)), ((0.05 * cw, -1.02 * cw, lerp(self.hip_z, self.neck_z, 0.62)), (0, -1, 0.1)),
             ((0.66 * cw, -0.72 * cw, self.sh_z - 0.02 * H), (0.1, -1, 0.5)), ((0.8 * cw, 0.0, self.sh_z + 0.052 * H), (0.1, 0, 1)), ((0.62 * cw, 0.74 * cw, self.sh_z - 0.02 * H), (0.1, 1, 0.5)), ((-0.1 * cw, 1.0 * cw, lerp(self.hip_z, self.neck_z, 0.58)), (0, 1, 0.1)), ((-0.78 * cw, 0.84 * cw, self.hip_z + 0.15 * H), (-0.5, 1, 0))]
        P, N_ = [Vector(a) for a, _ in K], [Vector(b).normalized() for _, b in K]
        cr = lambda V, i, t: 0.5 * (2 * V[i] + (V[(i + 1) % 8] - V[i - 1]) * t + (2 * V[i - 1] - 5 * V[i] + 4 * V[(i + 1) % 8] - V[(i + 2) % 8]) * t * t + (3 * V[i] - V[i - 1] - 3 * V[(i + 1) % 8] + V[(i + 2) % 8]) * t ** 3)
        R = []
        for i in range(8):
            for q in range(5):
                p, nn, tg = cr(P, i, q / 5), cr(N_, i, q / 5).normalized(), cr(P, i, q / 5 + 0.05) - cr(P, i, q / 5 - 0.05 if q else 0.0)
                w = tg.cross(nn).normalized()
                wide = 0.058 * H * (1.0 + 0.25 * math.sin(i * 0.8 + q * 0.16))
                R.append([p + w * (wide * u) + nn * (d + 0.007 * H * math.cos(u * 9)) for u, d in ((-1, 0.0), (-0.6, 0.012 * H), (-0.2, 0.012 * H), (0.2, 0.012 * H), (0.6, 0.012 * H), (1, 0.0), (0.5, -0.012 * H), (-0.5, -0.012 * H))])
        self.rig.attach(loft(self.P("cloak"), R + R[:1], m, sub=1, ink=0.007, caps=False), "spine")

    def act(self, f, **k):
        human_act(self, f, **k)


TOWN = dict(
    boy=dict(H=1.18, skin="#D08E62", tunic="#4FA3B8", belt="#7A4E2A", hair="#231812", style="curls", stripe="#F2E6C4"),
    girl=dict(H=1.08, skin="#E2AA80", tunic="#F2C24A", belt="#3E6EA8", hair="#6A3E20", style="tail", hem=0.2),
    mother=dict(H=1.68, skin="#DCA078", tunic="#5E84C4", belt="#EAD9A8", hair="#3A2418", style="bun", head="heart", long=True, chest_w=0.104, waist_w=0.082, hips=0.11, cloak="#F0E2BE"),
    elder=dict(H=1.6, skin="#C98A62", tunic="#F0E8D2", belt="#8A7A5A", hair="#E6E2D8", style="bald", head="long", beard="#EDE9DF", hem=0.46, stripe="#6A4A8A", chest_w=0.104, waist_w=0.09, shoulders=0.215, arm_r=0.025, cloak="#7C5C9C"),
    baker=dict(H=1.72, skin="#E0A27C", tunic="#F3E9D2", belt="#5A3A22", hair="#1E1612", style="bald", head="square", beard="#1E1612", cushion="#6FA8B8", stripe="#B8782C", chest_w=0.148, waist_w=0.138, shoulders=0.285, arm_r=0.04, hips=0.125, thigh_r=0.05),
    porter=dict(H=1.74, skin="#A86A40", tunic="#E08A3C", belt="#4A3020", hair="#2A1C12", style="crop", head="square", chest_w=0.14, waist_w=0.106, shoulders=0.29, arm_r=0.04),
    weaver=dict(H=1.84, skin="#8E5A38", tunic="#6E9A4E", belt="#E8D8A8", hair="#17110D", style="crop", head="long", cushion="#E8B04A", stripe="#F0E4C0", chest_w=0.11, waist_w=0.086, shoulders=0.245),
    widow=dict(H=1.56, skin="#CE966C", tunic="#3F7A70", belt="#C8B48A", hair="#8C8478", style="bun", long=True, waist_w=0.104, chest_w=0.116, hips=0.12, veil="#E4D6B2", cloak="#E4D6B2"),
    clerk=dict(H=1.78, skin="#E4B08A", tunic="#F2E8CC", belt="#3C5A78", hair="#7A4A24", style="crop", head="long", stripe="#3C5A78", chest_w=0.106, waist_w=0.084, shoulders=0.235, cloak="#4C78A8"),
    maid=dict(H=1.54, skin="#8A5434", tunic="#E8A63C", belt="#2E5A66", hair="#17110D", style="bun", head="heart", long=True, chest_w=0.102, waist_w=0.08, hips=0.108),
    # the comic's city
    passenger=dict(H=1.62, skin="#E8B892", tunic="#3F8A8C", belt="#2C4E58", hair="#1C1614", style="bun", head="heart", trousers="#4A4E62", chest_w=0.104, waist_w=0.08, hips=0.11),
    guard=dict(H=1.8, skin="#DCA880", tunic="#6A7484", belt="#2A2E36", hair="#17130F", head="square", trousers="#3A4250", chest_w=0.13, shoulders=0.27),
    student=dict(H=1.55, skin="#E6B48C", tunic="#C9A040", belt="#7A5A20", hair="#1A1512", style="tail", trousers="#3E4C6A"),
    baker2=dict(H=1.7, skin="#D8A27A", tunic="#8C9AA4", belt="#4A5560", hair="#4A4440", style="bald", head="square", beard="#8A8680", trousers="#4C4440", waist_w=0.13, chest_w=0.13, hips=0.125),
    aunt=dict(H=1.56, skin="#E2B28C", tunic="#7C5A86", belt="#40304A", hair="#6C6662", style="bun", trousers="#35323E", waist_w=0.1))


def person(who):
    return Roman(who, **TOWN[who])
