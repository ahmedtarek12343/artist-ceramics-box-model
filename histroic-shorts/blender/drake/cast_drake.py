# The cast of the Drake Short: Nathan Drake, as the owner's reference dresses him (a teal henley, its neck open, the
# sleeves pushed up; tan trousers, a dark belt, a leather shoulder holster crossed on his back, a watch on his left
# wrist, short brown hair pushed up off his brow, stubble, and his ancestor's gold ring on a chain round his neck), and the first emperor's clay soldiers: statues, one
# grey-brown clay all over (the paint is long gone), armour of overlapping plates over a knee-length robe, a topknot, an
# upturned moustache, and every face different, as the real ones are.
import math, os, random, sys
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "lib"), os.path.join(HERE, "..", "arms"), os.path.join(HERE, "..", "hal"), os.path.join(HERE, "..", "pompeii")]
import cast3d as C
from cast3d import Char, limb, loft, toon, flat, ellipse2d, stroke2d, lerp
from cast_arms import human_face, human_act, coat_skirt, body_lines
from cast_hal import rich_eyes, build_up
import cast_pompeii as G
from cast_pompeii import fine, oval

# painted, not cut: soft shading into blue-violet shadows (the owner's look, December 20, 2026)
C.RAMP = [(0.0, (0.33, 0.35, 0.54)), (0.24, (0.52, 0.54, 0.72)), (0.5, (0.86, 0.87, 0.93)), (0.72, (1.0, 1.0, 1.0)), (0.9, (1.13, 1.1, 1.03))]
SHIRT, SHIRT_D, SKIN, STUB = "#44716F", "#30524F", "#DDA07A", "#BA8264"
JEANS, LEATHER, BOOT, HAIR, GOLD = "#A88356", "#6E4024", "#4A3024", "#4A2E1C", "#F2B632"  # JEANS: his tan trousers


def nate_hair(ch, col):
    """Nathan's hair: short at the sides and the back, the front pushed up off the brow and back. A close cap with a
    ragged nape, and on it flat clumps that end in points, laid on the cap by casting: the front row rises off the
    hairline and falls back over the top, the rows behind lie back, the crown points down to the cap's ragged nape; the sides
    are the short cap. (Round locks read as rolls, as thorns or as a mop; a smooth cap as a helmet.)"""
    z0, hh, hr = ch.head_z0, ch.head_h, ch.head_r
    hm = toon(f"{ch.name}-hair", col)
    g = random.Random("nate")
    n, rings = 40, []
    for t, sx in ((0.0, 1.0), (0.18, 1.05), (0.42, 1.07), (0.66, 1.02), (0.84, 0.88), (0.95, 0.58), (1.0, 0.16)):
        ring = []
        for i in range(n):
            a = 2 * math.pi * i / n
            fy = -math.sin(a)  # 1 at the front
            edge = lerp(0.22, 0.8, clamp01(fy * 0.5 + 0.5) ** 1.5)
            edge += 0.06 * clamp01(fy) * math.exp(-((abs(math.cos(a)) - 0.55) / 0.2) ** 2)  # the hairline higher at the temples
            edge += 0.035 * clamp01(-fy - 0.2) * (0.5 + 0.5 * math.sin(a * 11))  # the nape, ragged
            zz = z0 + hh * (lerp(edge, 1.04, t) + 0.06 * clamp01(fy) ** 1.6 * min(1.0, t * 2.2))
            rr = hr * sx * 1.05
            ring.append(Vector((rr * math.cos(a), rr * math.sin(a) + hr * 0.02, zz)))
        rings.append(ring)
    ch.rig.attach(loft(ch.P("hair"), rings, hm, sub=2, ink=0.01), "head")
    cast = caster(ch, ["hair", "head"])
    c = Vector((0, 0, z0 + hh * 0.6))
    V = lambda *v: Vector(v).normalized()

    def lock(k, d0, d1, L, end, w, th, up=0.0):
        j = lambda d: (d + Vector((g.uniform(-0.07, 0.07), g.uniform(-0.07, 0.07), g.uniform(-0.05, 0.05)))).normalized()
        d0, d1, L, w = j(d0), j(d1), L * g.uniform(0.8, 1.2), w * g.uniform(0.88, 1.12)
        pts, nr, ws, ts = [], [], [], []
        for i in range(9):
            t = i / 8
            d = d0.slerp(d1, t)
            hit = cast(c + d * 0.6, -d)
            if not hit:
                continue
            lift = L * (1 - (1 - min(1.0, t / 0.35)) ** 2) * lerp(1, end, max(0.0, (t - 0.35) / 0.65))
            tt = th * (1 - 0.55 * t)
            ld = (hit[1] + Vector((0, 0, up))).normalized()  # lifted along the scalp's normal, or more upward (the front)
            pts.append(hit[0] + hit[1] * (tt * 0.6 - (th * 1.2 if i == 0 else 0)) + ld * lift)
            nr.append(hit[1])
            ws.append(w * (1 - t) ** 0.7 + 0.0012)
            ts.append(tt)
        if len(pts) > 3:
            ch.rig.attach(ribbon(ch.P(f"lock{k}"), pts, nr, ws, ts, hm, 0.004), "head")
    k = 0
    for x, h in ((-0.46, 0.8), (-0.24, 1.0), (-0.02, 1.15), (0.2, 1.05), (0.42, 0.85)):  # the front: standing up off the brow, its points up and back
        lock(k, V(x, -0.95, 0.3), V(x * 0.8 + 0.08, -0.42, 0.92), 0.02 * h, 1.7, 0.027, 0.008, up=1.6); k += 1
    for x in (-0.55, -0.2, 0.15, 0.5):  # the top: back
        lock(k, V(x, -0.62, 0.75), V(x * 0.85 + 0.06, 0.85, 0.5), 0.009, 0.5, 0.031, 0.008); k += 1
    for x in (-0.5, -0.17, 0.17, 0.5):  # the crown: back and down
        lock(k, V(x, 0.1, 1.0), V(x * 1.15, 0.95, -0.25), 0.006, 0.5, 0.03, 0.007); k += 1
    for s_ in (1, -1):  # short sideburns
        ch.rig.attach(limb(ch.P(f"temple{s_}"), (s_ * hr * 0.95, -hr * 0.36, z0 + hh * 0.72), (s_ * hr * 0.955, -hr * 0.3, z0 + hh * 0.52), 0.016, 0.009, hm, n=8, squash=0.5, ink=0.004, sub=1), "head")


def clamp01(v):
    return max(0.0, min(1.0, v))


def caster(ch, parts):
    """Rays onto some of his parts as they stand at rest: the first surface hit from the ray's start, and its normal."""
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    body = [o for o in ch.rig.parts if o.name in [ch.P(p) for p in parts]]

    def cast(p, d):
        best = None
        for o in body:
            mi = o.matrix_world.inverted()
            ok, loc, nrm, _ = o.ray_cast(mi @ p, (mi.to_3x3() @ d).normalized(), depsgraph=dg)
            if ok:
                w = o.matrix_world @ loc
                if best is None or (w - p).length < (best[0] - p).length:
                    best = (w, (o.matrix_world.to_3x3() @ nrm).normalized())
        return best
    return cast


def ribbon(name, pts, nrms, ws, ths, m, ink, closed=False, n=8):
    """A flat band along a path, lying on the surface whose normals are given: half-widths ws, half-thicknesses ths."""
    rings, N = [], len(pts)
    for i, p in enumerate(pts):
        a, b = (pts[i - 1], pts[(i + 1) % N]) if closed else (pts[max(i - 1, 0)], pts[min(i + 1, N - 1)])
        t = (b - a).normalized()
        sd = t.cross(nrms[i]).normalized()
        up = sd.cross(t).normalized()
        rings.append([p + sd * (ws[i] * math.cos(2 * math.pi * j / n)) + up * (ths[i] * math.sin(2 * math.pi * j / n)) for j in range(n)])
    return loft(name, rings + rings[:1] if closed else rings, m, sub=1, ink=ink, caps=not closed)


def surface_loop(cast, q, guide, lift, closed=True, per=10, smooth=3):
    """A path laid on a body: a smooth curve through guide points, each point cast in from outside along its direction
    from q, smoothed, cast again, and lifted off the surface by lift(point). Returns the points and the normals."""
    G = len(guide)
    cr = []
    for i in range(G if closed else G - 1):
        p0, p1, p2, p3 = (guide[(i + k) % G] if closed else guide[min(max(i + k, 0), G - 1)] for k in (-1, 0, 1, 2))
        for j in range(per):
            t = j / per
            cr.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    if not closed:
        cr.append(guide[-1])

    def lay(ps):
        out = []
        for p in ps:
            d = (p - q).normalized()
            h = cast(q + d * 0.6, -d)
            out.append(h if h else (p, d))
        return out
    hits = lay(cr)
    pts = [h[0] for h in hits]
    for _ in range(smooth):
        M = len(pts)
        pts = [(pts[i - 1] + pts[i] * 2 + pts[(i + 1) % M]) / 4 if closed or 0 < i < M - 1 else pts[i] for i in range(M)]
    hits = lay(pts)
    return [h[0] + h[1] * lift(h[0]) for h in hits], [h[1] for h in hits]


def harness(ch):
    """The shoulder holster from the reference: a leather strap round each shoulder (over the top, down the front, under
    the arm, up the back), the two crossing on his back; the pistol in its holster under his left arm, two magazines in
    a pouch under his right."""
    H, nz = ch.H, ch.neck_z
    cast = caster(ch, ["torso", "neck", "delt.L", "delt.R"])
    q = Vector((0, -0.01, nz - 0.17))
    lea, dark = toon(f"{ch.name}-harness", LEATHER), toon(f"{ch.name}-pouch", "#5A3420")
    for s_, tag in ((1, "L"), (-1, "R")):
        guide = [Vector(v) for v in ((0, 0.15, nz - 0.2), (s_ * 0.08, 0.13, nz - 0.07), (s_ * 0.125, 0.0, nz + 0.06), (s_ * 0.15, -0.17, nz - 0.08),
                                     (s_ * 0.16, -0.16, nz - 0.22), (s_ * 0.2, -0.02, nz - 0.32), (s_ * 0.13, 0.14, nz - 0.28))]
        th = 0.0026
        up = (lambda p: th + 0.0012 + 0.0058 * clamp01(1 - abs(p.x) / 0.07)) if tag == "R" else (lambda p: th + 0.0012)  # the right one over the left where they cross
        pts, nr = surface_loop(cast, q, guide, up)
        ch.rig.attach(ribbon(ch.P(f"harness.{tag}"), pts, nr, [0.0115] * len(pts), [th] * len(pts), lea, 0.003, closed=True), "chest")
        # the holster (left) or the magazine pouch (right), on the strap at the front of his ribs
        d = (Vector((s_ * 0.16, -0.16, nz - 0.27)) - q).normalized()
        c, n_ = cast(q + d * 0.6, -d)
        dn = (Vector((0, 0, -1)) - n_ * n_.z).normalized()
        ln, w, t_ = (0.1, 0.03, 0.013) if tag == "L" else (0.06, 0.026, 0.011)
        ps = [c + n_ * (t_ + 0.006) + dn * (ln * (k / 6 - 0.5)) for k in range(7)]
        ch.rig.attach(ribbon(ch.P(f"pouch.{tag}"), ps, [n_] * 7, [w * (1 - 0.35 * (k / 6) ** 2) for k in range(7)], [t_] * 7, dark, 0.004), "chest")
        if tag == "L":  # the pistol's grip out of the top, pointing forward
            top = ps[0] + n_ * 0.004
            ch.rig.attach(limb(ch.P("grip"), top - dn * 0.004, top - dn * 0.03 + Vector((0, -0.03, 0)) + n_ * 0.006, 0.0125, 0.0115, toon(f"{ch.name}-gun", "#3C3C44"), n=10, squash=0.6, ink=0.004, sub=1), "chest")


def watch(ch, side="L"):
    """His watch: a dark strap round the left wrist, a round steel face on the outside of it."""
    H = ch.H
    a, b = ch.bone_pts(f"forearm.{side}")
    d = (b - a).normalized()
    c = a + (b - a) * 0.86
    r = ch.spec["wrist_r"] * H * 1.16
    ch.rig.attach(limb(ch.P(f"watchband.{side}"), c - d * 0.009, c + d * 0.009, r, r, toon(f"{ch.name}-band", "#2E2624"), n=16, ink=0.003, sub=1), f"forearm.{side}")
    o = Vector((0.8 if side == "L" else -0.8, -0.6, 0)).normalized()
    ch.rig.attach(limb(ch.P(f"watch.{side}"), c + o * r * 0.7, c + o * (r + 0.006), 0.0125, 0.0125, toon(f"{ch.name}-steel", "#8A8C92"), n=14, ink=0.003, sub=1), f"forearm.{side}")


def neck_chain(ch):
    """His ancestor's ring on a chain: the chain lies right round the bottom of his neck (found by casting onto his neck
    and chest), down into the open collar in a V, and the gold ring hangs at the bottom of it, flat on his chest."""
    H = ch.H
    cast = caster(ch, ["torso", "neck"])
    ax_y = ch.bone_pts("neck")[0].y
    zr, zb = ch.neck_z - 0.04 * H, ch.neck_z + 0.012 * H  # the V's bottom (the ring); the chain at the back of the neck
    path = []
    n = 48
    for i in range(n):
        a = 2 * math.pi * i / n
        dr = Vector((math.sin(a), -math.cos(a), 0))
        z = zr + (zb - zr) * ((1 - math.cos(a)) / 2) ** 0.45
        hit = cast(Vector((0, ax_y, z)) + dr * 0.5, -dr)
        if hit:
            path.append(hit[0] + hit[1] * 0.0038)
    for _ in range(2):  # lay it smooth (the surface is lumpy where the neck meets the chest)
        path = [(path[i - 1] + path[i] * 2 + path[(i + 1) % len(path)]) / 4 for i in range(len(path))]
    rc = 0.0028
    chain_m = toon(f"{ch.name}-chain", "#4E3E26")

    def tube(pts, r, m, name, ink):
        rings = []
        for i, p in enumerate(pts):
            t = (pts[(i + 1) % len(pts)] - pts[i - 1]).normalized()
            u = t.cross(Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))).normalized()
            v = t.cross(u)
            rings.append([p + (u * math.cos(2 * math.pi * j / 8) + v * math.sin(2 * math.pi * j / 8)) * r for j in range(8)])
        return loft(name, rings + rings[:1], m, sub=1, ink=ink, caps=False)
    ch.rig.attach(tube(path, rc, chain_m, ch.P("chain"), 0.0015), "chest")
    # the ring: flat on his chest under the V, the chain through it
    low = min(path, key=lambda p: p.z)
    hit = cast(Vector((0, -0.5, low.z - 0.011)), Vector((0, 1, 0)))
    nrm = hit[1]
    ctr = hit[0] + nrm * 0.0042
    u = Vector((1, 0, 0)) - nrm * nrm.x
    u.normalize()
    v = nrm.cross(u)
    R, r = 0.0105, 0.0034
    rings = [[ctr + (u * math.cos(t) + v * math.sin(t)) * (R + r * math.cos(f)) + nrm * (r * math.sin(f)) for f in (2 * math.pi * q / 10 for q in range(10))] for t in (2 * math.pi * j / 32 for j in range(32))]
    ch.rig.attach(loft(ch.P("ring"), rings + rings[:1], toon(f"{ch.name}-gold", GOLD), sub=1, ink=0.002, caps=False), "chest")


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
        self.body(dict(torso=shirt, pelvis=toon("dr-pelvis", JEANS, band=("#3E2618", self.hip_z + 0.035 * H, self.hip_z + 0.065 * H)), neck=toon("dr-skin", SKIN),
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
                ("placket", "chest", tor, self.neck_z - 0.085 * H, [(stroke2d([(sx, 0.004), (sx, -0.07)], 0.003), SHIRT_D, 0.004, 0) for sx in (-0.012, 0.012)] + [(ellipse2d(0, y, 0.005, 0.005, 10), "#24404C", 0.004, 0) for y in (-0.022, -0.052)]),
                ("buckle", "hips", pel, self.hip_z + 0.05 * H, [([(-0.022, -0.017), (0.022, -0.017), (0.022, 0.017), (-0.022, 0.017)], "#9A9488", 0.005, 0.004)])):
            e = self.rig.empty(self.P("fx-" + tag), Vector((0, -0.5, z)), bone)
            bpy.context.view_layer.update()
            for i, (pts, col, off, rim) in enumerate(shapes):
                C.decal(self.P(f"{tag}{i}"), pts, col, part, e.matrix_world.translation, 1.0, off, e, rim=rim)
        # a lean face, a square chin, short brown hair lifted at the front, stubble
        zm = self.neck_z + 0.02 * H + 0.2 * (H - self.neck_z - 0.02 * H)  # the mouth's height
        self.head(toon("dr-head", SKIN, beard=(STUB, zm + 0.004, 0.55, 0.025, zm + 0.003, zm + 0.02)), secs=[(0.0, 0.72, 0.64, -0.12), (0.09, 0.9, 0.88, -0.09), (0.33, 0.96, 0.99, -0.03), (0.62, 1.0, 1.02, 0.0), (0.86, 0.9, 0.92, 0.02), (1.0, 0.45, 0.48, 0.02)])
        human_face(self, SKIN, "#5C7486", "#2E1C10", HAIR, hair=None)
        rich_eyes(self)
        nate_hair(self, HAIR)
        neck_chain(self)
        harness(self)
        watch(self)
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
            self.rig.attach(limb(self.P(f"tash{sx}"), (sx * hr * 0.04, -hr * 1.07, hz + hh * 0.29), (sx * hr * 0.42, -hr * 0.97, hz + hh * 0.255), hr * 0.08, hr * 0.05, bm, n=8, squash=0.7, ink=0.004), "head")

    def act(self, f, **k):
        human_act(self, f, **k)


ARMY = [  # every face its own: height, head, build
    dict(H=1.86, head="square"), dict(H=1.8, head="long", chest_w=0.11, waist_w=0.09), dict(H=1.9, head="round", chest_w=0.13, waist_w=0.11, shoulders=0.26),
    dict(H=1.83, head="heart"), dict(H=1.88, head="long", shoulders=0.26), dict(H=1.78, head="square", chest_w=0.125, waist_w=0.105),
    dict(H=1.92, head="round"), dict(H=1.84, head="heart", chest_w=0.12)]
