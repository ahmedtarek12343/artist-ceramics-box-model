# Shared by the v4 shot scripts (the whole six-arms Short in 3D): the cue frames, the shot table, a travelling camera
# with cuts, character visibility per shot, growing arms, props held in hands, and the face/mood helpers.
# Every story beat is a cue of the recording the sets were staged to (src/data/arms.v7.timeline.json); a newer recording
# re-times the built film instead (scripts/arms_warp.py).
import json, math, os
import bpy
from mathutils import Vector, Matrix
from cast3d import keyed, ease, back, clamp, lerp, arm, fingers, HANDS, armkeys, stand
import kit

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
C = json.load(open(os.path.join(ROOT, "src", "data", "arms.v7.timeline.json")))["cues"]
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
    # a part that is hidden on this frame (a ring that has been taken, a mouth shape not in use) is not in the picture,
    # and Blender leaves it where it was when it was last shown: it must not count as a hit
    return [o for o in ch.rig.parts if o.type == "MESH" and not o.hide_render and (pat is None or re.match(pat, o.name[n:]))]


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


_TREES = {}


def _tree(ch, dg, pat=None):
    """_bvh of a character's parts, kept while its bones do not move (a tomb full of standing soldiers is measured once)."""
    ob, parts = ch.rig.ob.evaluated_get(dg), _parts(ch, pat)
    key = (tuple(round(x, 5) for M in [ob.matrix_world, *(b.matrix for b in ob.pose.bones)] for r in M for x in r), len(parts)) if ob.pose else None
    if key is None or _TREES.get((ch.name, pat), (0,))[0] != key:
        _TREES[ch.name, pat] = (key, _bvh(parts, dg))
    return _TREES[ch.name, pat][1]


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
            sc.frame_set(int(f // 1), subframe=f % 1)
            dg = bpy.context.evaluated_depsgraph_get()
            live = [ch for ch in chars if ch.rig.ob.matrix_world.to_scale().x > 0.01]
            trees = {ch.name: _tree(ch, dg) for ch in live}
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
                ta, oa = _tree(ch, dg, pa)
                tb, ob = _tree(ch, dg, pb)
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


# ------------------------------------------------------------------ v8 (the owner, December 15, 2026: the camera "little harsh", the joins
# "arent seamless"; only Peter's room -> Connors' porch was good): one gliding camera a place, and joins like that one
def lerp_yaw(a, b, w):
    return a + (((b - a + 180.0) % 360.0) - 180.0) * w


def mix(A_, B_, w):
    """Pose A eased into pose B (w 0..1), every channel: a bone one of them does not set is at rest there. Root and
    feet are (x, y, z, yaw, pitch); yaws go the short way round."""
    if w <= 0:
        return A_
    if w >= 1:
        return B_
    pad = lambda v: tuple(v) + (0.0,) * (5 - len(v))
    put = lambda a, b: tuple(lerp_yaw(x, y, w) if i == 3 else lerp(x, y, w) for i, (x, y) in enumerate(zip(pad(a), pad(b))))
    out = {}
    for k in set(A_) | set(B_):
        a, b = A_.get(k), B_.get(k)
        if k == "root":
            out[k] = put(a, b)
        elif k == "feet":
            out[k] = {s_: put(a[s_], b[s_]) for s_ in "LR"}
        elif isinstance(a if a is not None else b, tuple):
            z = (0.0, 0.0, 0.0)
            out[k] = tuple(lerp(x, y, w) for x, y in zip(a or z, b or z))
        elif not k.startswith("_") and isinstance(a if a is not None else b, (int, float)):
            out[k] = lerp(a or 0.0, b or 0.0, w)
    return out


class Glide(Camera):
    """A camera with weight. The keys [(frame, pos, look, lens)] are joined at even speed (no slowing at every key, which
    is what made the old one pulse), then the whole path is averaged over a bell `soft` frames wide: every start, stop and
    turn takes about a second. The ends of a shot stay exactly on their keys, still moving, so a dissolve carries on."""

    def __init__(self, cam, shots, focus=None, fstop=4.0, shutter=0.5, soft=8.0, rigid=()):
        """rigid: [(first, last frame)] where the path is NOT averaged (the camera rides someone who speeds up or slows:
        averaged, it runs ahead of him or falls behind, and the two sides of a join stop matching)."""
        super().__init__(cam, shots, focus, fstop, shutter)
        import numpy as np
        self.path = []
        r = int(3 * soft)
        bell = np.exp(-0.5 * (np.arange(-r, r + 1) / soft) ** 2)
        bell /= bell.sum()
        for s in self.shots:
            f0, f1 = int(s[0][0]), int(s[-1][0])
            raw = []
            for f in range(f0, f1 + 1):
                i = max([j for j in range(len(s) - 1) if s[j][0] <= f] or [0])
                a, b = s[i], s[i + 1]
                u = (f - a[0]) / (b[0] - a[0])
                # the distance goes by even percents, not metres: what it looks at grows or shrinks at one steady rate
                da, db = Vector(a[1]) - Vector(a[2]), Vector(b[1]) - Vector(b[2])
                look = Vector(a[2]).lerp(Vector(b[2]), u)
                pos = look + da.normalized().lerp(db.normalized(), u).normalized() * math.exp(lerp(math.log(da.length), math.log(db.length), u))
                row = [*pos, *look, lerp(math.log(a[3]), math.log(b[3]), u)]
                raw.append(row + list(self.focus(f) if self.focus else row[3:6]))
            raw = np.array(raw)
            n = len(raw)
            head = 2 * raw[0] - raw[[min(i, n - 1) for i in range(r, 0, -1)]]
            tail = 2 * raw[-1] - raw[[max(n - 1 - i, 0) for i in range(1, r + 1)]]
            full = np.vstack([head, raw, tail])
            sm = np.stack([np.convolve(full[:, k], bell, "valid") for k in range(10)], 1)
            for a, b in rigid:
                for i in range(n):
                    w = max(0.0, min(1.0, min(f0 + i - a, b - f0 - i) / (2 * soft) + 1))
                    w = w * w * (3 - 2 * w)
                    sm[i] = sm[i] * (1 - w) + raw[i] * w
            self.path.append((f0, f1, sm))

    def key(self, f, at=None, roll=0.0):
        at = f if at is None else at
        f0, f1, P = [p for p in self.path if at >= p[0]][-1] if at >= self.path[0][0] else self.path[0]
        v = [float(x) for x in P[int(clamp(at, f0, f1)) - f0]]
        pos, look, tgt = Vector(v[0:3]), Vector(v[3:6]), Vector(v[7:10])
        cam, cd = self.cam, self.cd
        cam.location = pos
        q = (look - pos).to_track_quat("-Z", "Y")
        if getattr(self, "_q", None) is not None and self._q.dot(q) < 0:
            q.negate()
        self._q = cam.rotation_quaternion = q
        cd.lens = math.exp(v[6])
        cd.dof.focus_distance = max(0.3, (tgt - pos).dot((look - pos).normalized()))
        for o, p in ((cam, "location"), (cam, "rotation_quaternion"), (cd, "lens"), (cd, "dof.focus_distance")):
            o.keyframe_insert(p, frame=f)


# A join: the same person, in the same pose, at the same spot and size in the frame, before and after; only the world
# changes. The camera stands `pos` from his feet (metres, world directions: everyone keeps his yaw across a join), looks
# at `look`, and creeps `go` a frame straight through the dissolve on both sides.
JOIN = {
    "ab": dict(f0=SHOTS["b"][2], pos=(0.36, -2.55, 1.38), look=(0.36, 0.0, 1.2), lens=21, go=(0.0, 0.026, 0.0)),  # Spider-Man braced on the sand -> Peter with the flask
    "bc": dict(f0=SHOTS["c"][2], pos=(0.0, -2.0, 1.6), look=(0.0, 0.0, 1.5), lens=21, go=(0.0, 0.0125, 0.0)),  # the one the owner likes, as it was
    "cd": dict(f0=SHOTS["d"][2], pos=(-0.5, -2.65, 1.42), look=(-0.45, 0.0, 0.8), lens=21, go=(0.0, -0.02, 0.0)),  # Spider-Man watching Connors -> watching Morbius
    "df": dict(f0=SHOTS["f"][2], pos=(0.5, -2.9, 1.45), look=(0.5, -0.1, 1.2), lens=24, go=(0.0, 0.015, 0.0)),  # the Lizard and Spider-Man, hands out (from the Lizard's feet)
    "fg": dict(f0=SHOTS["g"][2], pos=(0.0, -2.0, 1.6), look=(0.0, 0.0, 1.5), lens=21, go=(0.0, -0.018, 0.0)),  # Peter, two hands -> Spider-Man, two hands
}
LEAD = 10  # the creep runs on this many frames outside the dissolve


def join_at(name, t, at, z, k=1.0):
    """The joined camera t frames after the dissolve starts: (pos, look, lens) in a set where he stands at `at`, floor z, scale k."""
    j = JOIN[name]
    w = lambda p: (at[0] + k * p[0], at[1] + k * p[1], z + k * p[2])
    return w([a + b * t for a, b in zip(j["pos"], j["go"])]), w(j["look"]), j["lens"]


def join(name, side, at, z, k=1.0, lead=LEAD):
    """Its two camera keys, for the shot going out or the one coming in."""
    f0 = JOIN[name]["f0"]
    return [(f0 + t,) + join_at(name, t, at, z, k) for t in ((-lead, FADE) if side == "out" else (0, FADE + lead))]


# the poses people hold through the joins
LAB_GAP = (0.9364, -0.3073)  # Spider-Man from the Lizard, metres, in the lab (v8_lab checks it)
SHORE_MOON = Vector((14.0, 160.0, 26.0))  # and its radius, 5: the same moon hangs in every night window


def moon_in(name, at, z, k):
    """Hang the shore's moon in a set's window: same direction and size from the joined camera."""
    old = bpy.data.objects.get("moon")
    if old:
        bpy.data.objects.remove(old, do_unlink=True)
    sh = {"ab": (-0.35, 1.5), "df": (-0.75, 1.05)}[name]
    d = (SHORE_MOON - Vector(join_at(name, 4, sh, 0.1)[0]))
    p = Vector(join_at(name, 4, at, z, k)[0]) + d
    return kit.ball((p.x, p.z, -p.y), (5.0, 5.0, 5.0), kit.emissive("moon-v8", "#F4F0DE", 7), name="moon")


GUARD_YAW = 58


def sp_guard(sp, at, f):
    """Three quarters to us, braced, the left hand up before his face: a guard on the sand, a flask in the room."""
    P = stand(sp, at, GUARD_YAW, wide=1.1, step=-0.1)
    P["spine"], P["chest"] = (-2 + 1.2 * math.sin(f / 30 * 2 * math.pi * 0.3), 0, 0), (0, 0, 0)
    P["neck"], P["head"] = (-2, 8, 0), (-4, 13, 0)  # his eyes on what is in front of that hand
    P.update(arm("L", 72, 14, 0, 100, 0))
    P.update(arm("R", 14, 14, 0, 44, 0))
    P.update(fingers("L", **HANDS["grip"]))
    P.update(fingers("R", **HANDS["fist"]))
    return P


def sp_watch(sp, at, f):
    """Half turned to whatever is at his right hand side, head down to it, leaning away a little."""
    P = stand(sp, at, -40)
    P["spine"], P["chest"] = (-6 + 1.2 * math.sin(f / 30 * 2 * math.pi * 0.3), 0, 0), (-2, 0, 0)
    P["neck"], P["head"] = (6, -12, 0), (9, -18, 4)
    for tag in TAGS:
        for side in "LR":
            P.update(arm(side, *SP["rest"][tag], tag=tag))
            P.update(fingers(side, **HANDS["relax"], tag=tag))
    return P


GIVE_SP = (40, 6, 0, 62, 0)  # his left hand held out (the flask)
GIVE_LZ = (60, 4, -16, 56, 42)  # the Lizard's right claw out over it (the dropper)


def lz_give(lz, at, f):
    P = stand(lz, at, 70, wide=1.1)
    P.update(arm("R", *GIVE_LZ))
    P.update(arm("L", 8, 16, 0, 22, 0))
    P.update(fingers("R", **HANDS["grip"]))
    P.update(fingers("L", **HANDS["relax"]))
    P["spine"] = (14 + 1.2 * math.sin(f / 30 * 2 * math.pi * 0.27), 0, 0)
    P["neck"], P["head"] = (14 * 0.4, 0, 0), (14 * 0.6, 0, 0)
    for i in range(6):
        P[f"tail{i}"] = (3 * math.sin(f * 0.08 + i * 0.5), 0, 5 * math.sin(f * 0.1) * (i + 1) / 6 + 14)
    return P


def sp_give(sp, at, f):
    P = stand(sp, at, -70)
    P.update(arm("L", *GIVE_SP))
    P.update(fingers("L", **HANDS["grip"]))
    for tag in TAGS:
        for side in "LR":
            if tag or side == "R":
                P.update(arm(side, *SP["rest"][tag], tag=tag))
                P.update(fingers(side, **HANDS["open" if tag else "relax"], tag=tag))
    P["spine"] = (1.2 * math.sin(f / 30 * 2 * math.pi * 0.3), 0, 0)
    P["neck"], P["head"] = (18 * 0.4, 0, 0), (18 * 0.6, 0, 0)
    return P


def sp_hands(sp, at, f):
    """Facing us, two hands up before him, looking at them."""
    P = stand(sp, at, 0)
    P["spine"] = (4 + 1.2 * math.sin(f / 30 * 2 * math.pi * 0.3), 0, 0)
    P["neck"], P["head"] = (22 * 0.4, 0, 0), (22 * 0.6, 0, 0)
    for side in "LR":
        P.update(arm(side, *SP["look"][""]))
        w = 0.5 + 0.5 * math.sin(f * 0.5 + (0.8 if side == "L" else 0))
        P.update(fingers(side, c=0.1 + 0.5 * w, s=0.8 * (1 - w), t=0.7))
        for tag in ("2", "3"):
            P.update(arm(side, *SP["rest"][tag], tag=tag))
            P.update(fingers(side, **HANDS["relax"], tag=tag))
    return P


# ------------------------------------------------------------------ v9 (the owner, December 15, 2026, on v8: "camera is just stationary ... make it
# like preview 7 and just make camera moves little closer to characters"): v7's travelling moves, closer, on Glide; v8's joins, moving more
JOIN9 = {
    "ab": dict(JOIN["ab"], pos=(0.3, -2.15, 1.44), look=(0.3, 0.0, 1.28), go=(-0.006, 0.034, 0.0)),
    "cd": dict(JOIN["cd"], pos=(-0.6, -2.55, 1.4), look=(-0.54, 0.0, 0.72), go=(0.012, 0.012, -0.004)),
    "df": dict(JOIN["df"], pos=(0.5, -2.85, 1.45), go=(0.004, 0.03, 0.0)),
}
