# The six-arms cast in 3D, in the colours of their cards (src/characters/Hero.tsx): Spider-Man (six arms, web, big
# lenses, no mouth: the mask covers it), Doctor Connors (one arm, lab coat, a talking face), the Lizard (snout with a
# jaw that opens, slit eyes, claws, tail, the torn coat), Morbius (black suit open to the chest, long black hair,
# a high collar red inside, red eyes, fangs, pointed ears). Each has act(f, **state) to drive the face from a shot.
import math
import bpy
from mathutils import Vector
import kit
import cast3d as C
from cast3d import Char, blob, limb, loft, toon, flat, ellipse2d, stroke2d, INK, lerp

RED, RED_D, BLUE, WEB = "#D62A30", "#8C1226", "#2B50C4", "#3A0614"
COAT, COAT_SH = "#EEF0F2", "#C4CCD8"
SLACKS = "#5A3A86"
PETER_SKIN = "#EDBE98"


def _key_vis(objs, f, on):
    for o in objs:
        o.hide_render = not on
        o.hide_viewport = not on
        o.keyframe_insert("hide_render", frame=f)
        o.keyframe_insert("hide_viewport", frame=f)


def _key_tr(e, f, loc=None, rot=None, scale=None):
    if loc is not None:
        e.location = loc
        e.keyframe_insert("location", frame=f)
    if rot is not None:
        e.rotation_euler = rot
        e.keyframe_insert("rotation_euler", frame=f)
    if scale is not None:
        e.scale = scale
        e.keyframe_insert("scale", frame=f)


class Face:
    """Expression state -> keys on the face parts. mood: neutral, angry, wide (shock), sad, smirk, happy.
    talk 0..1 opens the mouth; mouth overrides the shape (shout, grit, grin, o, smile, frown); blink 0..1;
    gaze (x, y) -1..1; brow -1..1 extra lift."""

    def __init__(self, ch):
        self.ch = ch
        self.rest = {}

    def remember(self):
        for k, e in self.ch.face.items():
            self.rest[k] = (e.location.copy(), e.rotation_euler.copy(), e.scale.copy())


def _emptychild(ch, name, parent_feat, at):
    e = bpy.data.objects.new(ch.P("fx-" + name), None)
    e.empty_display_size = 0.01
    kit._link(e, None)
    par = ch.face[parent_feat]
    bpy.context.view_layer.update()
    e.parent = par
    e.location = at  # an offset from the parent feature
    ch.face[name] = e
    bpy.context.view_layer.update()
    return e


def body_lines(ch, name, bone, centre, shapes, color=INK, part="torso"):
    """Drawn lines on the body (lapels, a coat's opening, buttons): decals held on a part, hung from an empty."""
    e = ch.rig.empty(ch.P("fx-" + name), Vector(centre), bone)
    bpy.context.view_layer.update()
    tgt = next(o for o in ch.rig.parts if o.name == ch.P(part))
    out = []
    for i, (pts, col) in enumerate(shapes):
        out += C.decal(ch.P(f"{name}{i}"), pts, col or color, tgt, e.matrix_world.translation, 1.0, 0.004, e)
    return out


# ------------------------------------------------------------------ Spider-Man
SP_LENS = [(0.03, 0.222), (0.05, 0.275), (0.092, 0.322), (0.142, 0.345), (0.17, 0.335), (0.168, 0.29), (0.138, 0.242), (0.085, 0.215)]


class SpiderMan(Char):
    def __init__(self, name="spidey", six=True, unmasked=False):
        self.unmasked = unmasked
        super().__init__(name, dict(H=1.85, head_h=0.175, head_w=0.074, shoulders=0.27, hips=0.098, chest_w=0.118, waist_w=0.078, extra_arms=2 if six else 0, hand_k=1.4, depth=0.62, arm_r=0.03, thigh_r=0.04))
        H = self.H
        cz = self.chest_z
        armw = lambda side: (0.0 if side == "" else 0.0)
        M = dict(
            torso=toon("sp-torso", RED, side=(BLUE, 0.42), web=(0.0, cz + 0.02 * H, 12, 0.05, WEB)),
            pelvis=toon("sp-pelvis", BLUE, band=(RED, self.hip_z + 0.05 * H, self.hip_z + 0.09 * H)),
            neck=toon("pt-skin", PETER_SKIN) if unmasked else toon("sp-neck", RED),
            thigh=toon("sp-thigh", BLUE),
            shin=toon("sp-shin", BLUE, below=(RED, self.knee_z - 0.035 * H)),
            foot=toon("sp-foot", RED),
            upperarm=toon("sp-ua", RED, web=(0.0, self.sh_z + 0.25, 10, 0.075, WEB)),
            forearm=toon("sp-fa", RED, web=(0.0, self.sh_z + 0.25, 10, 0.075, WEB)),
            hand=toon("sp-hand", RED),
        )
        self.body(M)
        hz = self.neck_z + 0.02 * H
        if unmasked:  # Peter: the mask off
            self.head(toon("pt-skin", PETER_SKIN))
            human_face(self, PETER_SKIN, "#7A5232", "#4A2E1A", "#5A3820", hair="part")
        else:
            self._mask(H, hz)
        self._emblem(H, cz)

    def _mask(self, H, hz):
        self.head(toon("sp-head", RED, web=(0.0, hz + 0.47 * (H - hz), 14, 0.032, WEB)),
                  secs=[(0.0, 0.42, 0.5, -0.1), (0.1, 0.7, 0.8, -0.06), (0.3, 0.92, 0.98, -0.02), (0.55, 1.0, 1.02, 0.0), (0.8, 0.92, 0.95, 0.02), (0.95, 0.62, 0.66, 0.03), (1.0, 0.25, 0.28, 0.03)])
        # lenses: the card's teardrops, white with a thick black rim
        sc = 2 * self.head_r / 0.39 * 1.08
        for side, s in (("L", 1), ("R", -1)):
            cx, cy = 0.1, 0.28
            pts = [((x - cx) * s, y - cy) for x, y in SP_LENS]
            if s < 0:
                pts = pts[::-1]
            self.feature(f"lens{side}", self.fpt(s * 0.4, 0.57))
            self.draw(f"lens{side}", f"lens{side}", pts, "#F8FAFF", sc * 0.92, off=0.006, rim=0.017)
        self.faceobj = Face(self)
        self.faceobj.remember()

    def _emblem(self, H, cz):
        # the spider on the chest
        e = self.rig.empty(self.P("fx-emblem"), Vector((0, -0.4, cz + 0.06 * H)), "chest")
        self.face["emblem"] = e
        tor = next(o for o in self.rig.parts if o.name == self.P("torso"))
        legs = []
        for s in (1, -1):
            for k, (a, b, c2) in enumerate((((0.012, 0.012), (0.04, 0.04), (0.05, 0.08)), ((0.014, 0.004), (0.05, 0.012), (0.066, 0.04)), ((0.014, -0.006), (0.05, -0.016), (0.066, -0.05)), ((0.012, -0.014), (0.036, -0.044), (0.044, -0.085)))):
                legs.append([(a[0] * s, a[1]), (b[0] * s, b[1]), (c2[0] * s, c2[1])])
        shapes = [ellipse2d(0, -0.006, 0.014, 0.024, 14), ellipse2d(0, 0.026, 0.01, 0.01, 10)] + [stroke2d(l, 0.007, 0.004) for l in legs]
        bpy.context.view_layer.update()
        for i, pts in enumerate(shapes):
            C.decal(self.P(f"emb{i}"), pts, INK, tor, e.matrix_world.translation, 1.25, 0.004, e)

    def act(self, f, mood="neutral", blink=0.0, wide=0.0, gaze=(0, 0), **k):
        """The lenses do all the acting: narrowed and tilted in (angry), opened (shock), squeezed (happy), drooped (sad).
        Unmasked, Peter's own face acts (mouth=..., talk=... as for any human)."""
        if self.unmasked:
            return human_act(self, f, mood=mood, blink=blink, wide=wide, gaze=gaze, **{x: v for x, v in k.items() if x in ("talk", "mouth", "brow")})
        sz, tilt, sx = 1.0, 0.0, 1.0
        if mood == "angry":
            sz, tilt = 0.6, 14
        elif mood == "wide":
            sz, sx = 1.22, 1.1
        elif mood == "sad":
            sz, tilt = 0.82, -12
        elif mood in ("happy", "smirk"):
            sz = 0.68
        sz = lerp(sz, 1.25, wide) * (1 - 0.9 * blink)
        for side, s in (("L", 1), ("R", -1)):
            e = self.face[f"lens{side}"]
            loc0, rot0, sc0 = self.faceobj.rest[f"lens{side}"]
            r = math.radians(tilt) * (-s)
            if mood == "smirk" and side == "L":
                r += math.radians(-8)
            _key_tr(e, f, loc=loc0 + Vector((gaze[0] * 0.004, 0, gaze[1] * 0.004)), rot=(0, r, 0), scale=(sx, 1, sz))


# ------------------------------------------------------------------ human faces (Connors, Morbius)
def human_face(ch, skin, iris, brow_col, hair_col, hair="part", fangs=False, eye_white="#F6F2EA", pupil=INK, lower_lid=False):
    H = ch.H
    hr = ch.head_r
    m_skin = toon(f"{ch.name}-skin", skin)
    # nose and ears
    nz = ch.head_z0 + ch.head_h * 0.38
    ch.rig.attach(limb(ch.P("nose"), (0, -hr * 0.95, nz + 0.035), (0, -hr * 1.08, nz - 0.005), 0.012, 0.02, m_skin, ink=0.005), "head")
    for s in (1, -1):
        ear = C.blob(ch.P(f"ear{s}"), [(nz - 0.03, 0.008, 0.018, 0.0), (nz + 0.0, 0.016, 0.026, 0.0), (nz + 0.035, 0.012, 0.02, 0.0)], m_skin, n=10, sub=1, ink=0.005)
        ear.location = (s * hr * 0.98, 0.0, 0.0)
        ch.rig.attach(ear, "head")
    # hair: a cap whose edge is high at the brow and low at the nape
    if hair:
        z0, hh = ch.head_z0, ch.head_h
        rings = []
        n = 20
        for k, (t, sx) in enumerate(((0.0, 1.0), (0.25, 1.04), (0.55, 1.05), (0.8, 0.9), (0.95, 0.55), (1.0, 0.2))):
            ring = []
            for i in range(n):
                a = 2 * math.pi * i / n
                fy = -math.sin(a)  # 1 at the front (-Y)
                edge = lerp(0.22, 0.8 if hair != "slick" else 0.76, clamp01(fy * 0.5 + 0.5) ** 1.5) + (0.05 * max(0.0, math.cos(a)) * clamp01(fy + 0.3) if hair == "part" else 0.0)
                zz = z0 + hh * lerp(edge, 1.04, t)
                rr = hr * sx * 1.06
                ring.append(Vector((rr * math.cos(a), rr * math.sin(a) + hr * 0.02, zz)))
            rings.append(ring)
        hair_o = loft(ch.P("hair"), rings, toon(f"{ch.name}-hair", hair_col), sub=2, ink=0.01)
        ch.rig.attach(hair_o, "head")
        if hair == "slick":  # a widow's peak
            pk = C.blob(ch.P("peak"), [(z0 + hh * 0.7, 0.01, 0.01, 0.0), (z0 + hh * 0.76, 0.03, 0.012, 0.0), (z0 + hh * 0.84, 0.045, 0.012, 0.0)], toon(f"{ch.name}-hair", hair_col), n=10, sub=1, ink=0.004)
            pk.location = (0, -hr * 1.0, 0)
            ch.rig.attach(pk, "head")
    # eyes: white, iris, pupil, glint, a heavy upper lid line
    for side, s in (("L", 1), ("R", -1)):
        e = f"eye{side}"
        ch.feature(e, ch.fpt(s * 0.4, 0.52))
        ch.draw(f"white{side}", e, ellipse2d(0, 0, 0.031, 0.02, 20), eye_white, 1.0, off=0.003, rim=0.0035)
        _emptychild(ch, f"pupil{side}", e, Vector((0, 0, 0)))
        ch.draw(f"iris{side}", f"pupil{side}", ellipse2d(0, -0.001, 0.0145, 0.0145, 16), iris, 1.0, off=0.0045)
        ch.draw(f"pup{side}", f"pupil{side}", ellipse2d(0, -0.001, 0.0072, 0.0072, 12), pupil, 1.0, off=0.0055)
        ch.draw(f"glint{side}", f"pupil{side}", ellipse2d(-0.004, 0.004, 0.0028, 0.0028, 8), "#FFFFFF", 1.0, off=0.0065)
        ch.draw(f"lid{side}", e, stroke2d([(-0.034, -0.002), (-0.017, 0.016), (0.01, 0.022), (0.034, 0.007)], 0.008, 0.004), INK, 1.0, off=0.007)
        if lower_lid:
            ch.draw(f"bag{side}", e, stroke2d([(-0.02, -0.02), (0.0, -0.024), (0.02, -0.02)], 0.003), "#7A5A5A", 1.0, off=0.004)
        # brows
        b = f"brow{side}"
        ch.feature(b, ch.fpt(s * 0.4, 0.645))
        ch.draw(f"brow{side}", b, stroke2d([(-0.036, -0.004), (-0.005, 0.007), (0.036, 0.0)], 0.015, 0.009), brow_col, 1.0, off=0.006)
    # mouths: one group per shape, only one shown at a time
    ch.feature("mouth", ch.fpt(0.0, 0.2))
    lip = "#2A0E14"
    shapes = {
        "line": [stroke2d([(-0.035, 0.002), (0, -0.002), (0.035, 0.002)], 0.006)],
        "smile": [stroke2d([(-0.04, 0.012), (-0.02, -0.004), (0.02, -0.004), (0.04, 0.012)], 0.006)],
        "frown": [stroke2d([(-0.036, -0.01), (0, 0.004), (0.036, -0.01)], 0.006)],
        "smirk": [stroke2d([(-0.034, -0.002), (0.0, -0.002), (0.03, 0.006), (0.042, 0.016)], 0.006)],
        "open": [ellipse2d(0, -0.008, 0.026, 0.016, 16)],
        "o": [ellipse2d(0, -0.006, 0.014, 0.016, 14)],
        "shout": [[(-0.042, 0.006), (0.042, 0.006), (0.03, -0.03), (0, -0.04), (-0.03, -0.03)]],
        "grin": [[(-0.046, 0.012), (-0.02, -0.004), (0.02, -0.004), (0.046, 0.012), (0.02, -0.026), (-0.02, -0.026)]],
        "grit": [[(-0.042, 0.006), (0.042, 0.006), (0.036, -0.018), (-0.036, -0.018)]],
    }
    if fangs:  # the jaw dropped and the fangs out long, for the moment before he bites (the owner: "showing the two teeth")
        shapes["bite"] = [[(-0.046, 0.012), (0.046, 0.012), (0.036, -0.044), (0, -0.058), (-0.036, -0.044)]]
    ch.mouths = {}
    for k, polys in shapes.items():
        objs = []
        for i, P in enumerate(polys):
            closed_line = k in ("line", "smile", "frown", "smirk")
            objs += ch.draw(f"m-{k}{i}", "mouth", P, lip, 1.0, off=0.005)
            if not closed_line:
                # teeth along the top, a tongue low
                if k in ("open", "shout", "grin", "grit", "bite"):
                    top = max(y for _, y in P)
                    w = max(x for x, _ in P) * 0.8
                    objs += ch.draw(f"m-{k}t", "mouth", [(-w, top - 0.002), (w, top - 0.002), (w * 0.92, top - 0.011), (-w * 0.92, top - 0.011)], "#F4F0E6", 1.0, off=0.0065)
                if k in ("grit",):
                    objs += ch.draw(f"m-{k}b", "mouth", [(-0.034, -0.008), (0.034, -0.008), (0.032, -0.016), (-0.032, -0.016)], "#F4F0E6", 1.0, off=0.0065)
                if k in ("open", "shout", "bite"):
                    objs += ch.draw(f"m-{k}g", "mouth", ellipse2d(0, {"shout": -0.024, "bite": -0.04}.get(k, -0.016), 0.016, 0.007, 10), "#C0505A", 1.0, off=0.006)
                if fangs and k in ("open", "shout", "grin", "grit", "bite"):
                    top = max(y for _, y in P) - 0.006
                    a, b, long = (0.013, 0.03, 0.042) if k == "bite" else (0.016, 0.026, 0.02)
                    for s in (1, -1):
                        objs += ch.draw(f"m-{k}f{s}", "mouth", [(s * a, top), (s * b, top), (s * (a + b) / 2, top - long)], "#FFFFFF", 1.0, off=0.0075)
        ch.mouths[k] = objs
    if fangs:  # with the mouth shut the fangs still show over the lip
        ch.mouths["line"] += sum((ch.draw(f"m-fangc{s}", "mouth", [(s * 0.012, 0.0), (s * 0.02, 0.0), (s * 0.016, -0.014)], "#FFFFFF", 1.0, off=0.007) for s in (1, -1)), [])
    ch.faceobj = Face(ch)
    ch.faceobj.remember()


def clamp01(x):
    return max(0.0, min(1.0, x))


def human_act(ch, f, mood="neutral", talk=0.0, mouth=None, blink=0.0, gaze=(0, 0), brow=0.0, wide=0.0):
    R = ch.faceobj.rest
    inn, outr, eo = 0.0, 0.0, 1.0
    shape = "line"
    if mood == "angry":
        inn, outr, eo, shape = -0.01, 0.004, 0.78, "frown"
    elif mood == "wide":
        inn, outr, eo, shape = 0.012, 0.01, 1.3, "o"
    elif mood == "sad":
        inn, outr, eo, shape = 0.01, -0.006, 0.9, "frown"
    elif mood == "smirk":
        inn, outr, shape = -0.002, 0.006, "smirk"
    elif mood == "happy":
        inn, outr, eo, shape = 0.004, 0.004, 0.8, "smile"
    eo = lerp(eo, 1.3, wide) * (1 - 0.95 * blink)
    if talk > 0.05:
        shape = "o" if talk < 0.3 else "open"
    if mouth:
        shape = mouth
    for side, s in (("L", 1), ("R", -1)):
        loc0, rot0, sc0 = R[f"eye{side}"]
        _key_tr(ch.face[f"eye{side}"], f, scale=(1, 1, max(0.06, eo)))
        pl0 = R[f"pupil{side}"][0]
        _key_tr(ch.face[f"pupil{side}"], f, loc=pl0 + Vector((gaze[0] * 0.01, 0, gaze[1] * 0.005)))
        bl0 = R[f"brow{side}"][0]
        lift = brow * 0.008 + (inn + outr) / 2
        tilt = (outr - inn) / 0.064  # radians-ish: inner down when angry
        _key_tr(ch.face[f"brow{side}"], f, loc=bl0 + Vector((0, 0, lift)), rot=(0, -s * tilt, 0))
    m0 = R["mouth"][0]
    open_k = 1.0 + (talk * 0.6 if shape in ("open", "o") else 0.0)
    _key_tr(ch.face["mouth"], f, scale=(1, 1, open_k))
    for k, objs in ch.mouths.items():
        _key_vis(objs, f, k == shape)


# ------------------------------------------------------------------ Connors
class Connors(Char):
    """arm=True: the Lizard's right arm is there too, inside his empty sleeve at size 0 until a shot grows it (grow_arm)."""

    def __init__(self, name="connors", arm=False):
        super().__init__(name, dict(H=1.76, head_h=0.17, head_w=0.069, shoulders=0.25, hips=0.1, chest_w=0.115, waist_w=0.09, no_arm_R=not arm, hand_k=1.35, depth=0.66, arm_r=0.03, skirt=True))
        H = self.H
        SK = "#E6B28C"
        coat = toon("cn-coat", COAT, front=("#7FA8D8", self.chest_z + 0.02 * H, 1.6, self.neck_z + 0.05 * H))
        M = dict(torso=coat, pelvis=toon("cn-coat", COAT), neck=toon("cn-skin", SK), thigh=toon("cn-slacks", SLACKS), shin=toon("cn-slacks", SLACKS),
                 foot=toon("cn-shoe", "#2A1E16"), upperarm=toon("cn-sleeve", COAT), forearm=toon("cn-sleeve", COAT, below=("#7FA8D8", 0)), hand=toon("cn-skin", SK))
        self.body(M)
        # the coat's skirt: from the waist to the knee, open in front below the last button
        z0, z1 = self.hip_z + 0.06 * H, self.knee_z + 0.0 * H
        self.rig.skin(coat_skirt(self, "skirt", toon("cn-coat", COAT), z0, z1, gap=0.2, flare=1.2, wide=1.25), z0, z1, self.hw)
        z0, z1 = self.chest_z + 0.02 * H, self.neck_z + 0.05 * H
        hw = (z1 - z0) / 1.6
        lz = self.neck_z + 0.01 * H
        cz = (z0 + self.hip_z) / 2
        body_lines(self, "coatlines", "chest", (0, -0.4, cz), [
            (stroke2d([(-hw * 0.95, lz - cz), (-hw * 0.5, (lz + z0) / 2 - cz - 0.01), (0, z0 - cz)], 0.008), None),
            (stroke2d([(hw * 0.95, lz - cz), (hw * 0.5, (lz + z0) / 2 - cz - 0.01), (0, z0 - cz)], 0.008), None),
            (stroke2d([(0.004, z0 - cz), (0.006, self.hip_z + 0.075 * H - cz)], 0.006), None),
            (ellipse2d(-0.02, z0 - cz - 0.07, 0.008, 0.008, 10), "#9AA4B4"),
            (ellipse2d(-0.02, z0 - cz - 0.16, 0.008, 0.008, 10), "#9AA4B4"),
            ([(-0.1, 0.06), (-0.05, 0.06), (-0.05, 0.03), (-0.1, 0.03)], "#C4CCD8"),
        ])
        # the back: a centre seam and a buttoned half-belt, so his back is a lab coat, not a blank slab
        bz = self.hip_z + 0.085 * H
        body_lines(self, "coatback", "chest", (0, 0.4, cz), [
            (stroke2d([(0.0, lz - cz - 0.02), (0.0, bz - cz)], 0.006), None),
            ([(-hw * 0.62, bz - cz + 0.022), (hw * 0.62, bz - cz + 0.022), (hw * 0.62, bz - cz - 0.022), (-hw * 0.62, bz - cz - 0.022)], "#C9D0DC"),
            (stroke2d([(-hw * 0.62, bz - cz + 0.022), (hw * 0.62, bz - cz + 0.022)], 0.005), None),
            (stroke2d([(-hw * 0.62, bz - cz - 0.022), (hw * 0.62, bz - cz - 0.022)], 0.005), None),
            (ellipse2d(-hw * 0.48, bz - cz, 0.008, 0.008, 10), "#9AA4B4"),
            (ellipse2d(hw * 0.48, bz - cz, 0.008, 0.008, 10), "#9AA4B4"),
        ])
        # the empty right sleeve, folded up and pinned at the shoulder
        sh = Vector((-self.sw, 0, self.sh_z))
        sleeve = lambda nm, bone: self.rig.attach(limb(self.P(nm), sh + Vector((0.0, 0, 0.01)), sh + Vector((-0.02, -0.02, -0.17)), 0.067 if arm else 0.036, 0.062 if arm else 0.03, toon("cn-sleeve", COAT)), bone)  # with the arm in it, wide enough to hold it
        self.pinned = sleeve("pinned", "chest")
        if arm:
            self.worn = sleeve("worn", "upperarm.R")  # the same sleeve with the arm in it: takes over from the pinned one
            green = toon("cn-lizard-arm", "#3E8A3A")
            for o in self.rig.parts:
                if o.type == "MESH" and o.name.split("-", 1)[-1].endswith(".R") and o.name.split("-", 1)[-1][:2] in ("ua", "fa", "pa", "f0", "f1", "f2", "f3", "ta", "tb"):
                    o.data.materials[0] = green
            for i in range(4):
                a, b = self.bone_pts(f"f{i}b.R")
                self.rig.attach(limb(self.P(f"claw{i}.R"), b, b + (b - a).normalized() * 0.04, 0.012, 0.002, flat("#EDE4C8"), n=6, ink=0.003, sub=0), f"f{i}b.R")
        self.head(toon("cn-skin", SK))
        human_face(self, SK, "#4A3A2A", "#5A3A22", "#6A4426", hair="part", lower_lid=True)


    def act(self, f, **k):
        human_act(self, f, **k)

    def grow_arm(self, size, f0, f1):
        """size(f) 0..1: the green arm comes down out of the empty sleeve. Keep it hanging straight until it is out: the
        pinned sleeve hands over to the worn one there, where the two are the same shape in the same place."""
        pb = self.rig.ob.pose.bones["upperarm.R"]
        for f in range(f0, f1 + 1):
            k = max(0.001, size(f))
            pb.scale = (k, k, k)
            pb.keyframe_insert("scale", frame=f)
            _key_vis([self.pinned], f, k < 0.9)


def coat_skirt(ch, name, m, z_top, z_hem, gap=0.3, jag=0.0, flare=1.25, half=None, wide=1.18, shoulders=False):
    """A coat: rings open at the front by `gap` (radians each side), with a thickness and a hem. shoulders=True starts
    at the chest's width (an open coat hung from the shoulders), else at the waist (a skirt)."""
    H, k = ch.H, ch.spec.get("build", 1)
    n = 14 if half else 22
    a0, a1 = -math.pi / 2 + gap, 3 * math.pi / 2 - gap
    if half == "L":
        a1 = math.pi / 2 + 0.02
    elif half == "R":
        a0 = math.pi / 2 - 0.02
    cw, ww = ch.spec.get("chest_w", 0.12) * H * k, ch.spec.get("waist_w", 0.085) * H * k
    dep = ch.spec.get("depth", 0.62)
    rings = []
    ts = (0.0, 0.18, 0.4, 0.62, 0.82, 1.0) if shoulders else (0.0, 0.33, 0.66, 1.0)
    for t in ts:
        zz = lerp(z_top, z_hem, t)
        if shoulders:
            rx = (cw * 0.82 if t == 0 else cw * 1.06 if t < 0.3 else lerp(cw, ww * 1.15, (t - 0.18) / 0.3) if t < 0.5 else ww * lerp(1.15, flare, (t - 0.4) / 0.6)) * wide
            ry = rx * dep * 1.25
        else:
            rx = ww * wide * lerp(1.0, flare, t)
            ry = ww * 0.9 * lerp(1.0, flare, t)
        outer, inner = [], []
        for i in range(n):
            a = lerp(a0, a1, i / (n - 1))
            j = (jag * (0.5 + 0.5 * math.sin(i * 2.7)) * (1 if i % 2 else -0.4)) if t == 1.0 else 0.0
            outer.append(Vector((rx * 1.06 * math.cos(a), ry * 1.12 * math.sin(a), zz + j)))
            inner.append(Vector((rx * math.cos(a), ry * 1.04 * math.sin(a), zz + j)))
        rings.append(outer + inner[::-1])
    return loft(ch.P(name), rings, m, sub=1, ink=0.008)


# ------------------------------------------------------------------ the Lizard
class Lizard(Char):
    def __init__(self, name="lizard"):
        super().__init__(name, dict(H=2.05, head_h=0.15, head_w=0.07, shoulders=0.3, hips=0.11, chest_w=0.13, waist_w=0.1, build=1.15, hand_k=1.5, depth=0.7, arm_r=0.034, thigh_r=0.045, tail=0.6, claws="#EDE4C8", jaw=0.12, neck_k=1.5, foot_k=1.15, foot_r=1.1, skirt=True))
        H = self.H
        G, BELLY = "#3E8A3A", "#B8C860"
        skin = toon("lz-skin", G)
        body = toon("lz-body", G, front=("#A8BC52", self.hip_z + 0.02 * H, 4.2, self.neck_z - 0.01 * H))
        M = dict(torso=body, pelvis=toon("lz-slacks", SLACKS), neck=skin, thigh=toon("lz-slacks", SLACKS), shin=toon("lz-slacks", SLACKS, below=(G, self.ankle_z + 0.05 * H)),
                 foot=skin, upperarm=skin, forearm=skin, hand=skin)
        self.body(M)
        # the torn coat: open, no sleeves, ragged at the hem
        coat = toon("lz-coat", "#DCE0D8")  # the same lab coat, dirtier, torn
        self.rig.attach(coat_skirt(self, "coat", coat, self.neck_z - 0.005 * H, self.hip_z + 0.09 * H, gap=1.0, flare=1.0, wide=1.06, shoulders=True), "spine")
        # the skirt starts inside the upper coat at the same width, so the two read as one coat (no green band, no step)
        z0, z1 = self.hip_z + 0.14 * H, self.knee_z + 0.06 * H
        self.rig.skin(coat_skirt(self, "coatlow", coat, z0, z1, gap=0.95, jag=0.08, flare=1.18, wide=1.06), z0, z1, self.hw)
        cz = (self.chest_z + self.hip_z) / 2
        body_lines(self, "coatback", "spine", (0, 0.45, cz), [  # a back seam and two tears, so the back is a coat, not a slab
            (stroke2d([(0.0, self.neck_z - cz - 0.04), (0.0, self.hip_z + 0.1 * H - cz)], 0.007), None),
            (stroke2d([(-0.12, -0.02), (-0.09, -0.06), (-0.11, -0.1), (-0.08, -0.14)], 0.006), None),
            (stroke2d([(0.1, 0.08), (0.13, 0.04), (0.1, 0.0)], 0.006), None),
        ], part="coat")
        # the tail, one piece per bone, tapering
        r = 0.055 * H
        for i in range(6):
            a, b = self.bone_pts(f"tail{i}")
            self.rig.attach(limb(self.P(f"tail{i}"), a, b, r * (1 - i / 6.5), r * (1 - (i + 1) / 6.5) + 0.006, skin, ink=0.009), f"tail{i}")
        # the reptile head: a skull with a long snout; the jaw on its own bone
        z0 = self.neck_z + 0.02 * H
        hr = 0.082 * H
        self.head_z0, self.head_h, self.head_r = z0, H - z0, hr
        top = []
        for y, rx, rz, zc in ((0.09, 0.5, 0.55, 0.5), (0.0, 0.95, 0.85, 0.55), (-0.08, 1.0, 0.85, 0.55), (-0.18, 0.78, 0.55, 0.45), (-0.3, 0.6, 0.38, 0.38), (-0.4, 0.42, 0.28, 0.34)):
            top.append([Vector((hr * rx * math.cos(t), y * H * 0.55, z0 + (H - z0) * zc + hr * rz * 0.9 * max(math.sin(t), -0.15) * (1 if math.sin(t) > 0 else 0.6))) for t in (2 * math.pi * i / 16 for i in range(16))])
        hd = loft(self.P("head"), top, skin, sub=2, ink=0.012)
        self.rig.attach(hd, "head")
        self.head_obj = hd
        jz = self.rig.bones["jaw"][0].z
        jaw = []
        for y, rx, rz in ((0.02, 0.75, 0.35), (-0.1, 0.8, 0.4), (-0.22, 0.62, 0.32), (-0.36, 0.4, 0.2)):
            jaw.append([Vector((hr * rx * math.cos(t), y * H * 0.55, jz - hr * rz * abs(math.sin(t)) * (1 if math.sin(t) < 0 else 0.25))) for t in (2 * math.pi * i / 14 for i in range(14))])
        jo = loft(self.P("jaw"), jaw, toon("lz-jaw", BELLY), sub=2, ink=0.01)
        self.rig.attach(jo, "jaw")
        # teeth along the upper snout edge, a mouth lining
        for s in (1, -1):
            for k in range(5):
                y = (-0.06 - k * 0.065) * H * 0.55
                x = s * hr * lerp(0.72, 0.4, k / 4)
                t = limb(self.P(f"tooth{s}{k}"), (x, y, jz + 0.004), (x, y, jz - 0.03), 0.009, 0.001, flat("#F4F0E2"), n=6, ink=0.003, sub=0)
                self.rig.attach(t, "head")
        # eyes: yellow, a slit pupil, on the sides of the skull under a brow ridge (and Connors' own, for when his mind is back)
        self.eyes = {"lizard": [], "human": []}
        for side, s in (("L", 1), ("R", -1)):
            e = self.rig.empty(self.P(f"fx-eye{side}"), Vector((s * hr * 0.55, -hr * 1.6, z0 + (H - z0) * 0.7)), "head")
            self.face[f"eye{side}"] = e
            bpy.context.view_layer.update()
            _emptychild(self, f"pupil{side}", f"eye{side}", Vector((0, 0, 0)))
            pe = self.face[f"pupil{side}"]
            at = e.matrix_world.translation
            self.eyes["lizard"] += C.decal(self.P(f"eyeY{side}"), ellipse2d(0, 0, 0.036, 0.029, 18), "#F2C41E", hd, at, 1.0, 0.003, e, rim=0.005)
            self.eyes["lizard"] += C.decal(self.P(f"slit{side}"), ellipse2d(0, 0, 0.0065, 0.025, 12), INK, hd, at, 1.0, 0.0045, pe)
            # Connors' own eyes in the Lizard's face: white, his brown iris, a round pupil (his mind is back, the body is not)
            self.eyes["human"] += C.decal(self.P(f"eyeW{side}"), ellipse2d(0, 0, 0.037, 0.032, 18), "#F6F2EA", hd, at, 1.0, 0.003, e, rim=0.005)
            self.eyes["human"] += C.decal(self.P(f"hiris{side}"), ellipse2d(0, 0, 0.019, 0.019, 16), "#6A452A", hd, at, 1.0, 0.0045, pe)
            self.eyes["human"] += C.decal(self.P(f"hpup{side}"), ellipse2d(0, 0, 0.0095, 0.0095, 12), INK, hd, at, 1.0, 0.0055, pe)
            b = self.rig.empty(self.P(f"fx-brow{side}"), Vector((s * hr * 0.55, -hr * 1.6, z0 + (H - z0) * 0.7 + 0.026)), "head")
            self.face[f"brow{side}"] = b
            bpy.context.view_layer.update()
            C.decal(self.P(f"ridge{side}"), stroke2d([(-0.036, -0.002), (0.0, 0.007), (0.036, 0.001)], 0.013, 0.009), "#1E4A1E", hd, b.matrix_world.translation, 1.0, 0.007, b)
        for s in (1, -1):  # nostrils
            n = self.rig.empty(self.P(f"fx-nos{s}"), Vector((s * 0.025, -0.4 * H * 0.55 - 0.1, z0 + (H - z0) * 0.34 + 0.03)), "head")
            bpy.context.view_layer.update()
            C.decal(self.P(f"nos{s}"), ellipse2d(0, 0, 0.008, 0.004, 8), "#14301A", hd, n.matrix_world.translation, 1.0, 0.003, n)
        # the vampire's bite: two small marks on the left side of the neck (no blood), shown from the bite on
        nk = next(o for o in self.rig.parts if o.name == self.P("neck"))
        mz = self.neck_z + 0.03 * H
        mk = self.rig.empty(self.P("fx-marks"), Vector((0.068, -0.3, mz)), "neck")
        self.face["marks"] = mk
        bpy.context.view_layer.update()
        self.marks = []
        for i, x in enumerate((-0.013, 0.013)):
            self.marks += C.decal(self.P(f"mark{i}"), ellipse2d(x, 0, 0.006, 0.0085, 12), INK, nk, mk.matrix_world.translation, 1.0, 0.004, mk, rim=0.003, rim_color="#1E4A1E")
        self.faceobj = Face(self)
        self.faceobj.remember()

    def act(self, f, mood="neutral", talk=0.0, mouth=None, blink=0.0, gaze=(0, 0), human=False, marks=False, **_):
        """The jaw opens to talk and roar; the brow ridges knit; the slit pupils narrow. human: Connors' own eyes
        (switch them inside a blink); marks: the bite marks on his neck."""
        R = self.faceobj.rest
        _key_vis(self.eyes["lizard"], f, not human)
        _key_vis(self.eyes["human"], f, human)
        _key_vis(self.marks, f, marks)
        for side, s in (("L", 1), ("R", -1)):
            eo = (0.7 if mood == "angry" else 1.2 if mood == "wide" else 1.0) * (1 - 0.95 * blink)
            _key_tr(self.face[f"eye{side}"], f, scale=(1, 1, max(0.06, eo)))
            _key_tr(self.face[f"pupil{side}"], f, loc=R[f"pupil{side}"][0] + Vector((gaze[0] * 0.008, 0, gaze[1] * 0.004)), scale=(1 if human else 0.6 if mood == "angry" else 1.4 if mood == "wide" else 1, 1, 1))
            # lifted or tipped any further the ridge runs off the skull and hangs in the air like a spike
            tilt = 0.35 if mood == "angry" else -0.08 if mood in ("sad", "wide") else 0.0
            _key_tr(self.face[f"brow{side}"], f, loc=R[f"brow{side}"][0] + Vector((0, 0, -0.008 if mood == "angry" else 0.002 if mood == "wide" else 0)), rot=(0, s * tilt, 0))

    def jaw_open(self, mood="neutral", talk=0.0, mouth=None):
        if mouth == "shout":
            return 34.0
        if mouth in ("grin", "grit"):
            return 6.0
        if mood == "wide":
            return 16.0
        return 26.0 * talk


# ------------------------------------------------------------------ Morbius
class Morbius(Char):
    """From the owner's reference (December 14, 2026, the modern comic Morbius): long black hair swept back off the
    brow and falling past the nape, pale grey skin, pointed ears, red eyes, fangs, a black suit open to the chest, a
    high collar standing behind the neck, black outside and red inside, no higher than his ears. Nothing over his head."""

    def __init__(self, name="morbius"):
        super().__init__(name, dict(H=1.9, head_h=0.165, head_w=0.066, shoulders=0.26, hips=0.095, chest_w=0.112, waist_w=0.074, hand_k=1.35, depth=0.6, arm_r=0.028, thigh_r=0.038, neck_k=0.95))
        H = self.H
        SUIT, SUIT2, SK, HAIR, RED_IN = "#22212C", "#14131A", "#C9CDD8", "#0E0D14", "#C41E2A"
        body = toon("mb-suit", SUIT, front=(SK, self.hip_z + 0.13 * H, 2.6, self.neck_z + 0.05 * H))
        suit = toon("mb-suit2", SUIT)
        M = dict(torso=body, pelvis=toon("mb-pelvis", SUIT), neck=toon("mb-skin", SK), thigh=suit, shin=toon("mb-suit2", SUIT, below=(SUIT2, self.ankle_z + 0.06 * H)),
                 foot=toon("mb-boot", SUIT2), upperarm=suit, forearm=suit, hand=toon("mb-skin", SK))
        self.body(M)
        # the collar: a stiff shell round the back of the neck, open in front, flaring out to ear height
        n = 18
        z0, z1 = self.neck_z - 0.03 * H, self.neck_z + 0.11 * H
        # wide and set back, so the head and the hair inside it can turn and tip without touching it: flared a quarter
        # wider (December 15, 2026) so he can look up and turn his head about 25 degrees (the bite needs it), measured
        # with the hair against the lining
        CK = 1.25
        for nm, col, ko, ki, ink in (("collar", SUIT2, 1.0, 0.95, 0.009), ("lining", RED_IN, 0.95, 0.9, 0.0)):
            rings = []
            for t in (0.0, 0.3, 0.65, 1.0):
                zz = lerp(z0, z1, t)
                rx = lerp(0.11, 0.28, t ** 1.2) * H / 1.9 * CK
                ry = lerp(0.09, 0.22, t) * H / 1.9 * CK
                outer, inner = [], []
                for i in range(n):
                    a = lerp(-0.45, math.pi + 0.45, i / (n - 1))  # round the back (+Y), open at the front
                    outer.append(Vector((rx * ko * math.cos(a), ry * ko * math.sin(a) + 0.05 * CK, zz)))
                    inner.append(Vector((rx * ki * math.cos(a), ry * ki * math.sin(a) + 0.05 * CK, zz)))
                rings.append(outer + inner[::-1])
            self.rig.attach(loft(self.P(nm), rings, toon("mb-" + nm, col), sub=1, ink=ink, caps="band"), "chest")
        self.head(toon("mb-skin", SK), secs=[(0.0, 0.45, 0.52, -0.06), (0.12, 0.72, 0.8, -0.05), (0.35, 0.9, 0.98, -0.02), (0.62, 1.0, 1.02, 0.0), (0.85, 0.9, 0.92, 0.02), (1.0, 0.42, 0.45, 0.02)])
        human_face(self, SK, "#E0202C", "#14101A", HAIR, hair="slick", fangs=True, eye_white="#F2DCE0", pupil="#3A0008", lower_lid=True)
        hz0, hh, hr = self.head_z0, self.head_h, self.head_r
        skin = toon("mb-skin", SK)
        hm = toon("mb-hair", HAIR)
        # pointed ears, poking out in front of the hair
        nz = hz0 + hh * 0.38
        for s_ in (1, -1):
            self.rig.attach(limb(self.P(f"eartip{s_}"), (s_ * hr * 1.0, 0.004, nz + 0.012), (s_ * hr * 1.14, 0.03, nz + 0.085), 0.013, 0.0025, skin, ink=0.004, sub=0), "head")
        # the long hair: strands from the crown round the back, down to the nape, the ends flicked out; all of it inside
        # the collar's cup, clear of it (the check in v4common.clash measures it)
        for k in range(9):
            a = lerp(0.12, 0.88, k / 8) * math.pi  # +Y is the back
            ca, sa = math.cos(a), math.sin(a)
            root = Vector((hr * 0.9 * ca, hr * 0.9 * sa + hr * 0.02, hz0 + hh * 0.8))
            mid = Vector((hr * 1.1 * ca, hr * 1.14 * sa + 0.015, hz0 + hh * 0.45))
            tip = Vector((hr * 1.17 * ca, hr * 1.13 * sa + 0.015, hz0 + hh * 0.17 - 0.008 * abs(math.sin(k * 1.7))))
            r = 0.026 if 1 < k < 7 else 0.02
            self.rig.attach(limb(self.P(f"hair{k}a"), root, mid, r, r * 0.95, hm, ink=0.005, sub=1), "head")
            self.rig.attach(limb(self.P(f"hair{k}b"), mid, tip, r * 0.95, 0.004, hm, ink=0.005, sub=1), "head")
        # swept back over the crown: strands lying on the cap from the hairline to the back
        for k in range(7):
            u = (k - 3) / 3.0  # across the head
            pts = []
            for t, (va, rr) in enumerate(((0.66, 1.0), (0.93, 1.07), (0.9, 1.09), (0.62, 1.1))):
                th = lerp(-1.05, 1.25, t / 3)  # front (-Y) over the top to the back (+Y)
                x = hr * 0.62 * u * (1 - 0.25 * t / 3)
                pts.append(Vector((x, hr * rr * math.sin(th), hz0 + hh * (0.55 + 0.47 * math.cos(th)) + (0.004 if t else 0.0))))
            for q in range(3):
                self.rig.attach(limb(self.P(f"top{k}{q}"), pts[q], pts[q + 1], 0.011, 0.01 if q < 2 else 0.006, hm, ink=0.004, sub=1), "head")
        # two locks off the temples, down beside the cheeks
        for s_ in (1, -1):
            a = Vector((s_ * hr * 0.7, -hr * 0.62, hz0 + hh * 0.86))
            b = Vector((s_ * hr * 1.08, -hr * 0.42, hz0 + hh * 0.45))
            t = Vector((s_ * hr * 1.06, -hr * 0.38, hz0 + hh * 0.12))
            self.rig.attach(limb(self.P(f"lock{s_}a"), a, b, 0.012, 0.011, hm, ink=0.004, sub=1), "head")
            self.rig.attach(limb(self.P(f"lock{s_}b"), b, t, 0.011, 0.003, hm, ink=0.004, sub=1), "head")

    def act(self, f, **k):
        human_act(self, f, **k)


def lizard_jaw(lz, mood="neutral", talk=0.0, mouth=None):
    return {"jaw": (lz.jaw_open(mood, talk, mouth), 0.0, 0.0)}
