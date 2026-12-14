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
        cam, cd = self.cam, self.cd
        cam.location = pos
        cam.rotation_quaternion = (look - pos).to_track_quat("-Z", "Y")
        cd.lens = lens
        tgt = self.focus(at) if self.focus else look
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


def flask(name, liquid="#58E070", glow=2.5, scale=1.0):
    """A small round-bottomed flask with a glowing liquid; its base at the origin, the neck up (+Z)."""
    glass = bpy.data.materials.get("glass") or kit.mat(name + "-glass", "#CFE6F0", rough=0.05, trans=0.9, coat=1.0)  # the set's see-through glass
    body = kit.lathe((0, 0, 0), [(0.0, 0.0), (0.03, 0.006), (0.045, 0.03), (0.046, 0.055), (0.03, 0.085), (0.013, 0.1), (0.012, 0.15), (0.015, 0.158)], glass, seg=20, name=name)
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
        rigs.append((ch, tag, side, keys, target, c, stand))
    path = lambda tag, side: f'pose.bones["forearm{tag}.{side}"].constraints["reach"].influence'

    def aim(ch, tag, side, target, stand, f):
        ob = ch.rig.ob
        p = Vector(target(f))
        sh = ob.matrix_world @ ob.pose.bones[f"upperarm{tag}.{side}"].head
        return p + (sh - p).normalized() * stand, sh

    def palm(ch, tag, side):
        ob = ch.rig.ob
        return ob.matrix_world @ ob.pose.bones[f"hand{tag}.{side}"].tail

    for f in frames:
        sc.frame_set(f)
        for ch, tag, side, keys, target, c, stand in rigs:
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
    for _ in range(2):  # the hand does not point exactly along the arm: move each target by the miss it left
        for f in frames:
            on = [r for r in rigs if keyed(r[3], f) >= 0.5]
            if not on:
                continue
            sc.frame_set(f)
            fix = []
            for ch, tag, side, keys, target, c, stand in on:
                a, _ = aim(ch, tag, side, target, stand, f)
                fix.append((c, a - palm(ch, tag, side)))
            for c, d in fix:
                c.target.location = c.target.location + d
                c.target.keyframe_insert("location", frame=f)
    worst = {}
    for f in frames:
        on = [r for r in rigs if keyed(r[3], f) > 0.99]
        if not on:
            continue
        sc.frame_set(f)
        for ch, tag, side, keys, target, c, stand in on:
            a, _ = aim(ch, tag, side, target, stand, f)
            d = (palm(ch, tag, side) - a).length
            k = f"{ch.name}{tag}{side}"
            if d > worst.get(k, (0, 0))[0]:
                worst[k] = (d, f)
    for k, (d, f) in sorted(worst.items()):
        print(f"{log} {k}: worst miss {d:.3f} at {f}")


def drink(o, ch, side, keys, rot, frames, tag="", mid=0.05, rim=0.158, bulb=0.046):
    """A flask that rides ch's hand (as follow(), turned by rot) and, weighted by keys [(f, w)], goes to his mouth:
    the rim on his lip, the neck into his mouth, the bulb up in front of his face. His hand is then driven onto the
    bulb (contact), so the hand holds it where it is, never the other way round. Needs an unmasked face."""
    from mathutils import Euler
    sc = bpy.context.scene
    s = o.scale[2]
    o.rotation_mode = "XYZ"
    prev = None
    for f in frames:
        sc.frame_set(f)
        p, _ = grip_world(ch, side, tag)
        e0 = Euler(tuple(math.radians(a) for a in rot(f)))
        l0, q0 = p - e0.to_matrix() @ Vector((0, 0, mid * s)), e0.to_quaternion()
        w = keyed(keys, f)
        if w > 0:
            hd = on_bone(ch, "head")
            front = (on_bone(ch, "head", (0, 0, 1)) - hd).normalized()
            up = (on_bone(ch, "head", (0, 1, 0)) - hd).normalized()
            lip = ch.face["mouth"].matrix_world.translation
            q1 = (-(front * 0.75 + up * 0.55)).to_track_quat("Z", "Y")  # its neck down and back into the mouth
            l1 = lip - q1.to_matrix() @ Vector((0, 0, rim * s))
            l0, q0 = l0.lerp(l1, w), q0.slerp(q1, w)
        e = q0.to_euler("XYZ", prev) if prev else q0.to_euler("XYZ")
        prev = e
        o.location, o.rotation_euler = l0, e
        o.keyframe_insert("location", frame=f)
        o.keyframe_insert("rotation_euler", frame=f)
    (a, _), (b, _) = keys[0], keys[-1]
    hold = [(a - 2, 0), (a, 1), (b, 1), (b + 2, 0)]
    contacts([(ch, tag, side, hold, lambda f: o.matrix_world @ Vector((0, 0, mid)), bulb * s)], range(a - 3, b + 4), "CONTACT drink")
