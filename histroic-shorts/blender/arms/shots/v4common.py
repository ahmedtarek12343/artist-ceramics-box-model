# Shared by the v4 shot scripts (the whole six-arms Short in 3D): the cue frames, the shot table, a travelling camera
# with cuts, character visibility per shot, growing arms, props held in hands, and the face/mood helpers.
# Every story beat is a cue from src/data/arms.timeline.json, so a new recording re-times the film.
import json, math, os
import bpy
from mathutils import Vector, Matrix
from cast3d import keyed, ease, back, clamp, lerp, arm, fingers, HANDS, armkeys
import kit

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
C = json.load(open(os.path.join(ROOT, "src", "data", "arms.timeline.json")))["cues"]
FADE = 8  # frames of each dissolve
SWAP = (C["full"] - 2, C["lizard2"])  # Connors melts into the Lizard: rendered both ways, crossfaded

# the shots: id -> (set, look, first frame, last frame). Neighbours overlap by FADE frames: the dissolve.
SHOTS = {
    "a": ("shore", "night", 0, C["drink"] + 4),                      # the hook: Morbius at Spider-Man's throat
    "b": ("room", "night", C["drink"] + 4 - FADE, C["hide"] - 6),     # Peter drinks the formula, grows four arms
    "c": ("beach", "dusk", C["hide"] - 6 - FADE, C["morbius"]),       # the porch: Connors takes him in
    "d": ("shore", "night", C["morbius"] - FADE, C["cure2"]),         # Morbius in the surf, the Lizard, the bite
    "f": ("lab", "night", C["cure2"] - FADE, C["ask"] + 6),               # the cure, drunk; the arms go back
    "g": ("shore", "night", C["ask"] + 6 - FADE, C["end"]),               # the question; Morbius again: the loop
}
ORDER = ["a", "b", "c", "d", "f", "g"]


def span(sid):
    return SHOTS[sid][2], SHOTS[sid][3]


def step(keys, f, default=None):
    """The value of the latest key at or before f (a held state: a mood, a hand shape)."""
    v = default
    for k, x in keys:
        if f >= k:
            v = x
    return v


def pulse(f, at, up=3, hold=4, down=6):
    """0 -> 1 -> 0 around frame `at` (a flinch, a wide-eyed beat)."""
    return keyed([(at - up, 0.0), (at, 1.0), (at + hold, 1.0), (at + hold + down, 0.0)], f, ease)


def yaw_to(a, b):
    return math.degrees(math.atan2(b[0] - a[0], -(b[1] - a[1])))


def fwd(yaw):
    r = math.radians(yaw)
    return Vector((math.sin(r), -math.cos(r), 0))


def ahead(p, yaw, d, side=0.0):
    """A ground point d metres in front of p (facing yaw), `side` metres to its left (+X of the character)."""
    f = fwd(yaw)
    l = Vector((math.cos(math.radians(yaw)), math.sin(math.radians(yaw)), 0))  # the character's left (+X at yaw 0)
    return (p[0] + f.x * d + l.x * side, p[1] + f.y * d + l.y * side)


# ------------------------------------------------------------------ the camera
def _cr(p0, p1, p2, p3, t):
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3)


class Camera:
    """Shots of camera keys [(frame, pos, look, lens)], each a smooth Catmull-Rom path; between shots a hard cut, held
    to half a frame each side so no frame's motion blur spans it. focus(f) -> a world point to focus on."""

    def __init__(self, cam, shots, focus=None, fstop=3.2, shutter=0.3):
        self.cam, self.cd = cam, cam.data
        self.shots = [sorted(s, key=lambda k: k[0]) for s in shots]
        self.focus = focus
        for idb in (cam, cam.data):
            if idb.animation_data:
                idb.animation_data_clear()
        bpy.context.scene.render.motion_blur_shutter = shutter
        self.cd.dof.use_dof = True
        self.cd.dof.aperture_fstop = fstop
        self.cd.dof.focus_object = None
        cam.rotation_mode = "QUATERNION"
        bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"

    def shot_of(self, f):
        cur = self.shots[0]
        for s in self.shots:
            if f >= s[0][0]:
                cur = s
        return cur

    def at(self, f):
        ks = self.shot_of(f)
        if len(ks) == 1:
            k = ks[0]
            return Vector(k[1]), Vector(k[2]), k[3]
        i = max([j for j in range(len(ks) - 1) if ks[j][0] <= f] or [0])
        f0, f1 = ks[i][0], ks[i + 1][0]
        u = clamp((f - f0) / max(1e-6, f1 - f0))
        t = ease(u) * 0.5 + u * 0.5
        out = []
        for comp in (1, 2):
            P = [Vector(ks[max(0, min(len(ks) - 1, j))][comp]) for j in (i - 1, i, i + 1, i + 2)]
            out.append(_cr(*P, t))
        return out[0], out[1], lerp(ks[i][3], ks[i + 1][3], ease(u))

    def key(self, f, at=None, roll=0.0):
        at = f if at is None else at
        pos, look, lens = self.at(at)
        tgt = self.focus(at) if self.focus else look  # before the camera is set: a focus that steps the frame would reset it
        cam, cd = self.cam, self.cd
        cam.location = pos
        cam.rotation_quaternion = (look - pos).to_track_quat("-Z", "Y")
        cd.lens = lens
        cd.dof.focus_distance = max(0.3, (Vector(tgt) - pos).length)
        cam.keyframe_insert("location", frame=f)
        cam.keyframe_insert("rotation_quaternion", frame=f)
        cd.keyframe_insert("lens", frame=f)
        cd.keyframe_insert("dof.focus_distance", frame=f)

    def bake(self, ranges):
        for f0, f1 in ranges:
            for f in range(f0, f1 + 1):
                self.key(f)
        for s in self.shots[1:]:
            c = s[0][0]
            self.key(c - 0.6, c - 1)  # Blender merges keys under 0.01 frame apart: keep the pair well apart,
            self.key(c - 0.4, c)  # and both outside every frame's shutter (0.3: +-0.15)


# ------------------------------------------------------------------ the cast
def parts(ch):
    return [ch.rig.ob] + list(ch.rig.ob.children_recursive)


def show(ch, ranges, f0, f1, size=1.0):
    """In the shot only inside `ranges` [(a, b)] (frames inclusive). Out of it the whole rig shrinks to nothing (one key
    on the rig's scale, held, half a frame before each change), so its face parts, which key their own visibility,
    go with it and no motion blur ever spans the change."""
    ob = ch.rig.ob
    pref = bpy.context.preferences.edit
    old = pref.keyframe_new_interpolation_type
    pref.keyframe_new_interpolation_type = "CONSTANT"

    def on(f):
        return any(a <= f <= b for a, b in ranges)

    def put(f, v):
        ob.scale = (size,) * 3 if v else (1e-4, 1e-4, 1e-4)
        ob.keyframe_insert("scale", frame=f)

    prev = on(f0)
    put(f0 - 1, prev)
    for f in range(f0 + 1, f1 + 1):
        v = on(f)
        if v != prev:
            put(f - 0.6, prev)  # held to here (keys under 0.01 frame apart merge into one)
            put(f - 0.4, v)
            prev = v
    pref.keyframe_new_interpolation_type = old


def grow(ch, tags, keys, f0, f1):
    """Scale the extra arm pairs: keys [(frame, size)] (0 = gone into the body, 1 = full); eased with a little overshoot."""
    pbs = ch.rig.ob.pose.bones
    for f in range(f0, f1 + 1):
        s = max(0.001, keyed(keys, f, back))
        for tag in tags:
            for side in ("L", "R"):
                pb = pbs[f"upperarm{tag}.{side}"]
                pb.scale = (s, s, s)
                pb.keyframe_insert("scale", frame=f)


def ground_z(ch, f0, f1, root_of, ground):
    """Keep the rig on a sloping ground: its z follows the ground under its root each frame."""
    ob = ch.rig.ob
    for f in range(f0, f1 + 1):
        x, y = root_of(f)
        ob.location.z = ground(x, y)
        ob.keyframe_insert("location", index=2, frame=f)


def hand_point(ch, side, tag=""):
    """Where an object held in this hand sits, in rest space: in the curl of the fingers, toward the palm."""
    sx = 1 if side == "L" else -1
    wr, hd = ch.bone_pts(f"hand{tag}.{side}")
    return hd + (hd - wr) * 0.55 + Vector((-sx * 0.022 * ch.H / 1.85, -0.012, 0))


FLASK_RIM = 0.38  # the flask's rim, up its length: far enough past the fist that the neck shows at his lips


def flask(name, liquid="#58E070", glow=2.5, scale=1.0):
    """A small round-bottomed flask with a glowing liquid; its base at the origin, a long thin neck up (+Z) to the rim
    at FLASK_RIM: thin enough for the hole of Peter's closed hand (radius 0.0085 of his hand's units), long enough for the
    whole fist round it between the bulb and the rim."""
    glass = bpy.data.materials.get("glass") or kit.mat(name + "-glass", "#CFE6F0", rough=0.05, trans=0.9, coat=1.0)  # the set's see-through glass
    body = kit.lathe((0, 0, 0), [(0.0, 0.0), (0.03, 0.006), (0.045, 0.03), (0.046, 0.055), (0.03, 0.085), (0.0115, 0.104), (0.0078, 0.122), (0.0078, FLASK_RIM - 0.01), (0.0105, FLASK_RIM)], glass, seg=20, name=name)
    liq_m = bpy.data.materials.new(name + "-liquid")
    liq_m.use_nodes = True
    b = liq_m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = kit.hexc(liquid)
    b.inputs["Emission Color"].default_value = kit.hexc(liquid)
    b.inputs["Emission Strength"].default_value = glow
    liq = kit.lathe((0, 0, 0), [(0.0, 0.004), (0.028, 0.008), (0.041, 0.03), (0.04, 0.05), (0.0, 0.05)], liq_m, seg=20, name=name + "-liq")
    liq.parent = body
    liq.location = (0, 0, 0)
    liq.rotation_euler = (0, 0, 0)
    body.rotation_euler = (0, 0, 0)
    body.scale = (scale, scale, scale)
    return body, liq, liq_m


def hold(ch, o, side, tag="", tilt=(0.0, 0.0, 0.0), lift=0.0):
    """Put object o in the hand (rest space), its +Z along the hand's thumb side, then ride the hand bone."""
    p = hand_point(ch, side, tag)
    sx = 1 if side == "L" else -1
    o.location = p + Vector((0, 0, lift))
    o.rotation_euler = (math.radians(90 + tilt[0]), math.radians(tilt[1]), math.radians(tilt[2]))  # neck forward (-Y) with the thumb
    bpy.context.view_layer.update()
    ch.rig.attach(o, f"hand{tag}.{side}")
    return o


def talk_amount(f, a, b, seed=0.4):
    """Lip flaps for a talking human face between frames a and b: a new opening every 3 frames."""
    if not (a <= f <= b):
        return 0.0
    q = f // 3
    return 0.15 + 0.7 * abs(math.sin(q * 1.7 + seed))


# ------------------------------------------------------------------ Spider-Man's six arms: poses per pair (fwd, out, twist, elbow, wrist)
TAGS = ("", "2", "3")
SP = {
    "rest": {"": (4, 12, 0, 14, 0), "2": (14, 38, 0, 28, 0), "3": (-6, 26, 0, 22, 0)},
    "dip": {"": (-8, 8, 0, 30, 10), "2": (0, 26, 0, 40, 10), "3": (-14, 18, 0, 34, 10)},
    "look": {"": (34, 22, 10, 85, -10), "2": (26, 42, 5, 85, -10), "3": (16, 30, 15, 90, -10)},
    "wave": {"": (20, 140, 20, 34, 0), "2": (20, 110, 20, 30, 0), "3": (16, 80, 20, 28, 0)},
    "shrug": {"": (16, 30, -45, 85, -25), "2": (12, 54, -45, 80, -25), "3": (8, 42, -45, 75, -25)},
    # the hook: pair one locks Morbius' wrists, pair two shoves his chest, pair three braces wide
    "grapple": {"": (58, 16, 10, 48, 0), "2": (62, 30, 25, 46, -20), "3": (8, 68, 0, 40, 0)},
    "shove": {"": (88, 8, 10, 4, -30), "2": (84, 18, 20, 6, -40), "3": (70, 36, 10, 10, -30)},
    "cramp": {"": (34, 10, 40, 105, 0), "2": (30, 50, 0, 60, 0), "3": (20, 50, 0, 60, 0)},
    "fling": {"": (34, 10, 40, 105, 0), "2": (40, 95, 0, 20, 10), "3": (10, 80, 0, 25, 10)},
    "ready": {"": (40, 20, 0, 70, 0), "2": (30, 50, 0, 60, 0), "3": (10, 55, 0, 50, 0)},
    "pull": {"": (70, 10, 0, 60, 0), "2": (64, 22, 0, 70, 0), "3": (20, 50, 0, 50, 0)},
}


def sp_arm_pose(keys, f, tag, side):
    """keys: [(frame, pose name)] -> that pair's arm channels, eased with overshoot, the forearm and hand lagging."""
    return armkeys([(k, SP[n][tag]) for k, n in keys], f, side, tag)


def bone_world(ch, bone, f, tail=True):
    """Where a bone is in the world at frame f (after baking): to aim the camera at a hand."""
    sc = bpy.context.scene
    sc.frame_set(int(f))
    pb = ch.rig.ob.pose.bones[bone]
    return ch.rig.ob.matrix_world @ (pb.tail if tail else pb.head)


# ------------------------------------------------------------------ the indoor sets are built 1.6 units to a metre: the cast is scaled to match
K = 1.6


def place(chs, floor_z=0.0, k=K):
    """Scale the rigs to a set built k units a metre, standing on floor_z. Their poses stay in metres (rig space):
    give them set positions through `rs()`."""
    for ch in chs:
        ch.rig.ob.location = (0, 0, floor_z)
        ch.rig.ob.scale = (k, k, k)


def rs(p, k=K):
    """A set position (x, y) -> the rig-space position that lands there."""
    return (p[0] / k, p[1] / k)


# the b -> c match dissolve: Spider-Man in the LOOK pose, framed the same in the room and on the porch
MATCH = dict(d=2.0, up=-0.12, lens=21)  # camera distance in front of him (metres), its height from his eyes, lens


def match_cam(at, yaw, floor_z, k=K, d=None):
    """Camera (pos, look) in front of someone at set point `at` facing `yaw`, from MATCH."""
    m = MATCH
    f = fwd(yaw)
    eye = Vector((at[0], at[1], floor_z + 1.72 * k))
    pos = eye + f * ((d or m["d"]) * k) + Vector((0, 0, m["up"] * k))
    look = eye + Vector((0, 0, -0.22 * k))
    return tuple(pos), tuple(look), m["lens"]


def grip_world(ch, side, tag=""):
    """Where a held thing sits in this hand now (world), and the hand's direction."""
    pb = ch.rig.ob.pose.bones[f"hand{tag}.{side}"]
    M = ch.rig.ob.matrix_world
    h, t = M @ pb.head, M @ pb.tail
    return t + (t - h) * 0.45, (t - h).normalized()


def follow(o, ch, side, frames, rot, tag="", mid=0.05, until=None):
    """Key object o (its origin at its base, +Z up its length) to ride a hand, frame by frame, after the cast is baked:
    its middle (`mid` up its own Z, in its own units) in the grip, turned by rot(f) (world Euler, degrees). After
    `until` it stays where it was put down."""
    from mathutils import Euler
    sc = bpy.context.scene
    for f in frames:
        if until is not None and f > until:
            break
        sc.frame_set(f)
        p, _ = grip_world(ch, side, tag)
        e = Euler(tuple(math.radians(a) for a in rot(f)))
        o.rotation_euler = e
        o.location = p - e.to_matrix() @ Vector((0, 0, mid * o.scale[2]))
        o.keyframe_insert("location", frame=f)
        o.keyframe_insert("rotation_euler", frame=f)


def toward(p, far, d=10.0):
    """A look point d units from p toward something far away (a moon): the camera paths stay smooth."""
    p = Vector(p)
    return tuple(p + (Vector(far) - p).normalized() * d)


def blend(A, B, w):
    """Pose A eased into pose B by w (0..1): angles and hip offsets mix, root and feet come from B."""
    out = dict(B)
    for k, b in B.items():
        a = A.get(k)
        if k in ("root", "feet") or a is None:
            continue
        if isinstance(b, (int, float)):
            out[k] = lerp(a, b, w)
        elif isinstance(b, tuple) and len(a) == len(b):
            out[k] = tuple(lerp(x, y, w) for x, y in zip(a, b))
    return out


# ------------------------------------------------------------------ contact (the owner's rulebook, 5.1): hands that land
def on_bone(ch, bone, local=(0.0, 0.0, 0.0), u=0.0):
    """A world point riding a bone of ch now: u along it (0 head .. 1 tail), then `local` metres in the bone's frame.
    For the upright bones (spine, chest, neck, head) x is the character's left, y up the bone, z out of his front."""
    ob = ch.rig.ob
    pb = ob.pose.bones[bone]
    return ob.matrix_world @ (pb.matrix @ Vector((local[0], pb.length * u + local[1], local[2])))


def contacts(specs, frames, log="CONTACT"):
    """Drive hands onto points on other bodies. specs: (ch, tag, side, keys, target[, standoff]) with keys
    [(frame, weight)] eased (0 = the hand acts on its own, 1 = on the spot) and target(f) -> the world point the hand
    acts on at f (read after frame_set, so it rides the other body). The palm (the hand bone's end) stops `standoff`
    metres short of it, toward the shoulder (the target is a bone's axis or a surface: a grip on an arm is about
    0.05 off its axis, a palm on a jaw 0.03). One IK chain per arm (shoulder to wrist), its target keyed every frame,
    then corrected twice by the miss it leaves. Run one batch per dependency layer (first hands on bodies that only
    act on their own, then hands on those hands' arms). Prints the worst miss while fully on."""
    sc = bpy.context.scene
    rigs = []
    for spec in specs:
        ch, tag, side, keys, target = spec[:5]
        stand = spec[5] if len(spec) > 5 else 0.03
        grip = spec[6] if len(spec) > 6 else None  # a function -> the world point of the hand that must land
        ob = ch.rig.ob
        pb = ob.pose.bones[f"forearm{tag}.{side}"]
        c = pb.constraints.get("reach")
        if c is None:
            c = pb.constraints.new("IK")
            c.name = "reach"
            e = bpy.data.objects.new(f"ik-{ch.name}-{tag or '1'}{side}", None)
            e.empty_display_size = 0.03
            kit._link(e, None)
            c.target, c.chain_count, c.use_tail, c.use_stretch = e, 2, True, False
            c.influence = 0.0
        rigs.append((ch, tag, side, keys, target, c, stand, grip))
    path = lambda tag, side: f'pose.bones["forearm{tag}.{side}"].constraints["reach"].influence'

    def aim(ch, tag, side, target, stand, f):
        ob = ch.rig.ob
        p = Vector(target(f))
        sh = ob.matrix_world @ ob.pose.bones[f"upperarm{tag}.{side}"].head
        return p + (sh - p).normalized() * stand, sh

    def palm(ch, tag, side, grip=None):
        if grip:
            return grip()
        ob = ch.rig.ob
        return ob.matrix_world @ ob.pose.bones[f"hand{tag}.{side}"].tail

    for f in frames:
        sc.frame_set(f)
        for ch, tag, side, keys, target, c, stand, grip in rigs:
            w = keyed(keys, f)
            if w <= 0.0 and not any(abs(f - k) <= 1 for k, _ in keys):
                continue
            ob = ch.rig.ob
            a, sh = aim(ch, tag, side, target, stand, f)
            hl = ch.hand_len * ob.scale[0] * (1.0 if tag == "" else 0.92) * 0.55
            c.target.location = a + (sh - a).normalized() * hl
            c.target.keyframe_insert("location", frame=f)
            c.influence = w
            ob.keyframe_insert(path(tag, side), frame=f)
    for _ in range(3):  # the hand does not point exactly along the arm: move each target by the miss it left
        for f in frames:
            on = [r for r in rigs if keyed(r[3], f) >= 0.5]
            if not on:
                continue
            sc.frame_set(f)
            fix = []
            for ch, tag, side, keys, target, c, stand, grip in on:
                a, _ = aim(ch, tag, side, target, stand, f)
                fix.append((c, a - palm(ch, tag, side, grip)))
            for c, d in fix:
                c.target.location = c.target.location + d
                c.target.keyframe_insert("location", frame=f)
    worst = {}
    for f in frames:
        on = [r for r in rigs if keyed(r[3], f) > 0.99]
        if not on:
            continue
        sc.frame_set(f)
        for ch, tag, side, keys, target, c, stand, grip in on:
            a, _ = aim(ch, tag, side, target, stand, f)
            d = (palm(ch, tag, side, grip) - a).length
            k = f"{ch.name}{tag}{side}"
            if d > worst.get(k, (0, 0))[0]:
                worst[k] = (d, f)
    for k, (d, f) in sorted(worst.items()):
        print(f"{log} {k}: worst miss {d:.3f} at {f}")


def hand_hole(ch, side, tag=""):
    """The hole of a closed hand, in its hand bone's own space (a rod through it runs along the bone's z): its centre
    (x, y), radius, and the z side the thumb is on (+1/-1). Measured from the hand's meshes as they are posed now: the
    widest circle, inside the hand's outline seen down z, that no palm, finger or thumb point falls in."""
    from mathutils.kdtree import KDTree
    ob = ch.rig.ob
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    M = (ob.matrix_world @ ob.pose.bones[f"hand{tag}.{side}"].matrix).inverted()
    P, tz = [], []
    for o in _parts(ch, rf"^(palm|f\d+a|f\d+b|ta|tb){tag}\.{side}$"):
        eo = o.evaluated_get(dg)
        me = eo.to_mesh()
        W = M @ eo.matrix_world
        V = [W @ v.co for v in me.vertices]
        eo.to_mesh_clear()
        P += V
        if o.name.split("-")[-1].startswith("t"):
            tz += [v.z for v in V]
    kd = KDTree(len(P))
    for i, v in enumerate(P):
        kd.insert((v.x, v.y, 0.0), i)
    kd.balance()
    pts = sorted({(round(v.x, 4), round(v.y, 4)) for v in P})
    cr = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, up = [], []
    for q in pts:
        while len(lo) > 1 and cr(lo[-2], lo[-1], q) <= 0:
            lo.pop()
        lo.append(q)
    for q in reversed(pts):
        while len(up) > 1 and cr(up[-2], up[-1], q) <= 0:
            up.pop()
        up.append(q)
    H = lo[:-1] + up[:-1]  # counter-clockwise outline

    def score(x, y):
        inner = min(((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / math.hypot(b[0] - a[0], b[1] - a[1])
                    for a, b in zip(H, H[1:] + H[:1]))
        d = kd.find((x, y, 0.0))[2]
        return d if inner > d else -1.0
    x0, x1 = min(q[0] for q in pts), max(q[0] for q in pts)
    y0, y1 = min(q[1] for q in pts), max(q[1] for q in pts)
    best = max((score(x0 + (x1 - x0) * i / 59, y0 + (y1 - y0) * j / 59), x0 + (x1 - x0) * i / 59, y0 + (y1 - y0) * j / 59)
               for i in range(60) for j in range(60))
    dx, dy = (x1 - x0) / 59, (y1 - y0) / 59
    best = max((score(best[1] + dx * i / 8, best[2] + dy * j / 8), best[1] + dx * i / 8, best[2] + dy * j / 8)
               for i in range(-8, 9) for j in range(-8, 9))
    return (best[1], best[2]), best[0], (1 if sum(tz) / max(1, len(tz)) > 0 else -1)


def drink(o, ch, side, keys, rot, frames, tag="", mid=0.19, rim=FLASK_RIM, tilt=(0.85, 0.45), turn=55):
    """A long-necked flask (flask()) held by its neck in ch's closed hand: the neck runs through the hole of his fist
    (hand_hole), the rim on the thumb side, so the glass rides the hand rigidly and never passes through it. Outside
    the drink his wrist turns the flask toward rot(f) (world Euler, degrees; (0, 0, 0) is upright), never more than
    `turn` degrees from where his arm holds the hand (a wrist does not twist further); weighted by keys
    [(f, w)] it goes to his mouth: his wrist tips it (the bulb up in front of his face) and his arm reaches (IK) till
    the rim is on his lip. Needs an unmasked face and a closed hand ("grip")."""
    from mathutils import Euler, Quaternion
    sc = bpy.context.scene
    s = o.scale[2]
    ob = ch.rig.ob
    hb = ob.pose.bones[f"hand{tag}.{side}"]
    sc.frame_set(keys[0][0])
    (hx, hy), r, th = hand_hole(ch, side, tag)
    print(f"DRINK hole {hx:.4f},{hy:.4f} radius {r:.4f} (neck 0.0078), thumb on {th:+d}z")
    flip = Quaternion((1, 0, 0), math.pi) if th < 0 else Quaternion()
    hand_m = lambda: ob.matrix_world @ hb.matrix
    hole = lambda: hand_m() @ Vector((hx, hy, 0.0))
    Q, prev = {}, None
    for f in frames:  # the wrist: the turn that brings the neck to where it should point, from the arm's own pose
        sc.frame_set(f)
        qh = hand_m().to_3x3().normalized().to_quaternion()
        want = Euler([math.radians(a) for a in rot(f)]).to_matrix() @ Vector((0, 0, 1))
        w = keyed(keys, f)
        if w > 0:
            hd = on_bone(ch, "head")
            zf = -((on_bone(ch, "head", (0, 0, 1)) - hd).normalized() * tilt[0] + (on_bone(ch, "head", (0, 1, 0)) - hd).normalized() * tilt[1])
            want = want.slerp(zf.normalized(), w)
        d = ((qh @ flip) @ Vector((0, 0, 1))).rotation_difference(want)
        if w <= 0 and d.angle > math.radians(turn):
            d = Quaternion(d.axis, math.radians(turn))
        q = d @ qh
        if prev is not None and prev.dot(q) < 0:
            q.negate()
        Q[f] = prev = q
    e = bpy.data.objects.new(f"wrist-{ch.name}-{tag or '1'}{side}", None)
    kit._link(e, None)
    e.rotation_mode = "QUATERNION"
    for f in frames:
        e.rotation_quaternion = Q[f]
        e.keyframe_insert("rotation_quaternion", frame=f)
    c = hb.constraints.new("COPY_ROTATION")
    c.name, c.target, c.owner_space, c.target_space = "wrist", e, "WORLD", "WORLD"
    (a, _), (b, _) = keys[0], keys[-1]
    T = {}
    for f in range(a - 3, b + 4):  # where the hole goes: from where the turned hand has it, to under his lip
        sc.frame_set(f)
        p, w = hole(), keyed(keys, f)
        if w > 0:
            zf = Q[f] @ flip @ Vector((0, 0, 1))
            p = p.lerp(ch.face["mouth"].matrix_world.translation - zf * (rim - mid) * s, w)
        T[f] = p
    contacts([(ch, tag, side, [(a - 2, 0), (a, 1), (b, 1), (b + 2, 0)], lambda f: T[f], 0.0, hole)], range(a - 3, b + 4), "CONTACT drink")
    o.rotation_mode = "QUATERNION"
    prev = None
    for f in frames:  # the flask rides the hand
        sc.frame_set(f)
        q = hand_m().to_3x3().normalized().to_quaternion() @ flip
        if prev is not None and prev.dot(q) < 0:
            q.negate()
        prev = q
        o.rotation_quaternion = q
        o.location = hole() - q @ Vector((0, 0, mid * s))
        o.keyframe_insert("location", frame=f)
        o.keyframe_insert("rotation_quaternion", frame=f)
    worst = (0.0, a)
    for f in range(keys[1][0], keys[-2][0] + 1):
        sc.frame_set(f)
        worst = max(worst, ((o.matrix_world @ Vector((0, 0, rim)) - ch.face["mouth"].matrix_world.translation).length, f))
    print(f"DRINK rim to lip: worst {worst[0]:.3f} at {worst[1]}")


# ------------------------------------------------------------------ bodies never pass through bodies
import re
from mathutils.bvhtree import BVHTree

HANDS_RE = r"^(palm|fa|f\d+a|f\d+b|ta|tb)\d*\.[LR]$"  # forearm, palm, fingers, thumb of any pair
BODY_RE = r"^(torso|pelvis|neck|head|collar|lining|skirt|coat|coatlow|pinned)$"


def _parts(ch, pat=None):
    n = len(ch.name) + 1
    return [o for o in ch.rig.parts if o.type == "MESH" and (pat is None or re.match(pat, o.name[n:]))]


def _ink(chars, on):
    for ch in chars:
        for o in _parts(ch):
            for md in o.modifiers:
                if md.name == "ink":
                    md.show_viewport = on


def _bvh(objs, dg):
    V, P, own = [], [], []
    for o in objs:
        eo = o.evaluated_get(dg)
        me = eo.to_mesh()
        M = eo.matrix_world
        b = len(V)
        V.extend(M @ v.co for v in me.vertices)
        me.calc_loop_triangles()  # real triangles: a fan over a C-shaped face (the collar's rim) covers its hollow
        for lt in me.loop_triangles:
            P.append([b + i for i in lt.vertices])
            own.append(o.name)
        eo.to_mesh_clear()
    return (BVHTree.FromPolygons(V, P) if P else None), own


_SURF = {}


def surf(ch, guide, pat=BODY_RE, off=0.025):
    """A contact target ON ch's body: the point of its surface (parts matching pat, ink off) nearest to guide(f),
    pushed out along the surface by off (half the thickness of the hand that rests there)."""
    def at(f):
        key = (ch.name, pat, f)
        if key not in _SURF:
            _SURF.clear()
            _ink([ch], False)
            _SURF[key] = _bvh(_parts(ch, pat), bpy.context.evaluated_depsgraph_get())[0]
            _ink([ch], True)
        loc, nrm, _, _ = _SURF[key].find_nearest(Vector(guide(f)))
        return loc + nrm.normalized() * off
    return at


def clash(chars, frames, selfs=(), log="CLASH", ignore=()):
    """Measure, frame by frame, where bodies pass through each other (ink off): every pair of characters in shot, and
    for each character the part groups in selfs [(ch, pattern_a, pattern_b)] (a hand through its own chest, hair
    through a collar). ignore: (frame range, set of part names) that may touch there. Prints one line per frame with
    hits (triangle pairs crossing) and the parts involved, and returns {frame: hits}."""
    sc = bpy.context.scene
    _ink(chars, False)
    out = {}
    try:
        for f in frames:
            sc.frame_set(f)
            dg = bpy.context.evaluated_depsgraph_get()
            live = [ch for ch in chars if ch.rig.ob.matrix_world.to_scale().x > 0.01]
            trees = {ch.name: _bvh(_parts(ch), dg) for ch in live}
            hits, what = 0, {}
            names = [ch.name for ch in live]
            for i in range(len(names)):
                for j in range(i + 1, len(names)):
                    (ta, oa), (tb, ob) = trees[names[i]], trees[names[j]]
                    if not ta or not tb:
                        continue
                    for a, b in ta.overlap(tb):
                        pr = tuple(sorted((oa[a], ob[b])))
                        if any(r[0] <= f <= r[1] and set(pr) <= ps for r, ps in ignore):
                            continue
                        what[pr] = what.get(pr, 0) + 1
                        hits += 1
            for ch, pa, pb in selfs:
                if ch not in live:
                    continue
                ta, oa = _bvh(_parts(ch, pa), dg)
                tb, ob = _bvh(_parts(ch, pb), dg)
                if ta and tb:
                    for a, b in ta.overlap(tb):
                        pr = (oa[a], ob[b])
                        what[pr] = what.get(pr, 0) + 1
                        hits += 1
            if hits:
                out[f] = hits
                top = sorted(what.items(), key=lambda t: -t[1])[:int(os.environ.get("CLASH_TOP", "4"))]  # CLASH_TOP=99: every pair
                print(f"{log} {f}: {hits} " + "  ".join(f"{a}/{b}:{n}" for (a, b), n in top))
    finally:
        _ink(chars, True)
    print(f"{log} total: {len(out)} frames with hits of {len(list(frames))}")
    return out
