# Shared by the Hal Jordan shot scripts: the cue frames, the three takes, moves that melt into each other, bodies
# carried through the air, and things made of ring light (beams, a giant fist) that ride hands frame by frame.
# Every story beat is a cue of the recording (src/data/hal.timeline.json): a new recording re-times the film.
import json, math, os, sys
import bpy
from mathutils import Matrix, Quaternion, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "lib"), os.path.join(HERE, "..", "arms"), os.path.join(HERE, "..", "arms", "shots"), HERE]
import kit
import cast3d
from cast3d import arm, fingers, HANDS, stand, keyed, ease, back, lerp, clamp, flat, limb, blob
from v4common import mix

ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
T = json.load(open(os.path.join(ROOT, "src", "data", "hal.timeline.json")))
C = T["cues"]
FADE = 8  # frames of each dissolve
# the takes: id -> (set, first frame, last frame). Neighbours overlap by FADE frames: the dissolve.
SHOTS = {
    "a": ("oa", 0, C["city"] + 2),                 # the hook: Hal takes a ring off a beaten Lantern
    "b": ("coast", C["city"] + 2 - FADE, C["fight"]),  # the crater, the city of light, his father, the Guardian
    "c": ("oa", C["fight"] - FADE, C["end"]),      # he lands on Oa, the fight, the battery, the thing inside it
}
GLOW = "#2BE86A"


def span(sid):
    return SHOTS[sid][1], SHOTS[sid][2]


def seq(f, parts):
    """One chain of moves: parts [(from frame, pose fn, frames to melt in)]. Each move takes over from the one before
    it while both run on, so the body never jumps."""
    P = parts[0][1](f)
    for f0, fn, n in parts[1:]:
        if f < f0:
            break
        P = mix(P, fn(f), ease(clamp((f - f0) / max(1, n))))
    return P


def settle(t):
    """How a limb moves: slow out of the pose it was in, fast through the middle, a little past where it is going
    and back. It never starts at full speed (that reads as two pictures, not a move)."""
    g = ease(t)
    return g + 0.5 * math.sin(math.pi * g) * g ** 3


cast3d.ARM_EASE = settle
# shading painted, not cut: the light falls off through a soft gradient, the shadows go blue-violet and the lights a
# little warm (the owner's reference Short jj32su5sFaQ: "our models to look like it", with our own shading)
cast3d.RAMP = [(0.0, (0.33, 0.35, 0.54)), (0.24, (0.52, 0.54, 0.72)), (0.5, (0.86, 0.87, 0.93)), (0.72, (1.0, 1.0, 1.0)), (0.9, (1.13, 1.1, 1.03))]
strike = lambda t: clamp(t) ** 2  # a blow: faster and faster until it lands, and it stops there


def kf(keys, f):
    """keys [(frame, value or tuple[, ease into this key])], in order (default: ease)."""
    if f <= keys[0][0]:
        return keys[0][1]
    for k0, k1 in zip(keys, keys[1:]):
        assert k0[0] <= k1[0], ("keys out of order", [k[0] for k in keys])
        if f <= k1[0]:
            t = (k1[2] if len(k1) > 2 else ease)((f - k0[0]) / max(1e-6, k1[0] - k0[0]))
            a, b = k0[1], k1[1]
            return tuple(lerp(x, y, t) for x, y in zip(a, b)) if isinstance(a, (tuple, list)) else lerp(a, b, t)
    return keys[-1][1]


def armseq(keys, f, side):
    """Arm keys [(frame, (fwd, out, twist, elbow, wrist)[, ease into this key])]: settle by default, strike for a
    blow. The forearm and the hand run a frame or two behind the upper arm."""
    keys = [k if len(k) > 2 else (k[0], k[1], settle) for k in keys]
    a, b, c_ = kf(keys, f), kf(keys, f - 1), kf(keys, f - 2)
    return arm(side, a[0], a[1], a[2], b[3], c_[4])


def ring_at(ch, side="R", i=1, out=0.03):
    """The face of the ring on that finger (world), a little off it: where his light comes out. Read after frame_set."""
    o = bpy.data.objects[ch.P(f"ringface{i}{side}")]
    c = o.matrix_world @ (sum((Vector(v) for v in o.bound_box), Vector()) / 8)
    b = ch.rig.ob.matrix_world @ ch.rig.ob.pose.bones[f"f{i}a.{side}"].matrix @ Vector((0, 0.5 * ch.rig.ob.pose.bones[f"f{i}a.{side}"].length, 0))
    d = c - b
    return c + (d.normalized() * out if d.length > 1e-5 else Vector())


def carried(ch, hip, yaw, pitch, tuck=0.0, wide=1.0, split=0.0):
    """The whole body off its feet: hips at `hip` (metres), turned yaw, pitched forward (90 = flat, face down;
    -90 = on his back); the legs trail, tucked 0..1, split one forward one back."""
    R = Matrix.Rotation(math.radians(yaw), 3, "Z") @ Matrix.Rotation(math.radians(pitch), 3, "X")
    root = Vector(hip) - R @ Vector((0, 0, ch.hip_z))
    feet = {}
    for side, sx in (("L", 1), ("R", -1)):
        leg = (ch.hip_z - ch.ankle_z) * (0.97 - 0.4 * tuck)
        p = Vector(hip) + R @ Vector((sx * ch.hw * wide, 0.3 * tuck + 0.2 * split * sx, -leg))
        feet[side] = (p.x, p.y, p.z, yaw, pitch + 20)
    return {"root": (root.x, root.y, root.z, yaw, pitch), "feet": feet}


def both(P, spec, shape="relax"):
    """Both arms from arm() numbers (one tuple, or {"L":, "R":}) and one hand shape (or {"L":, "R":})."""
    for side in "LR":
        P.update(arm(side, *(spec[side] if isinstance(spec, dict) else spec)))
        P.update(fingers(side, **HANDS[shape[side] if isinstance(shape, dict) else shape]))
    return P


A_SKY = {"R": (172, 8, 0, 6, 0), "L": (-14, 12, 0, 24, 0)}  # going up: one fist over his head, the other arm back (both sides of the crater -> Oa join)
A_REST, A_RING = (4, 10, 0, 12, 0), (26, 10, 25, 100, 0)  # an arm hanging; the right fist up before his chest, the ring to his eyes


def ring_look(P):
    """The pose both sides of the Oa -> crater join hold: the right fist up, his eyes on the ring."""
    P.update(arm("R", *A_RING)); P.update(fingers("R", **HANDS["fist"]))
    P.update(arm("L", *A_REST)); P.update(fingers("L", **HANDS["relax"]))
    P["neck"], P["head"] = (8, -3, 0), (16, -8, 0)
    return P


def kneel(ch, at, yaw, sit=0.0):
    """On both knees at `at` (the knees under the hips, the feet behind, toes down); sit 0..1 sinks him back on his heels."""
    P = stand(ch, at, yaw)
    shin = ch.knee_z - ch.ankle_z
    P["feet"] = {s: cast3d.foot_rest(ch, s, at, yaw, fwd=-shin)[:2] + (0.11, yaw, 75) for s in "LR"}
    P["hip_z"] = -(ch.knee_z - 0.06) - 0.12 * sit
    return P


def breathe(P, f, seed=0.0, k=1.0):
    """The life under every pose: breath in the spine, a slow sway."""
    s = P.get("spine", (0, 0, 0))
    P["spine"] = (s[0] + 1.2 * k * math.sin(f / 30 * 2 * math.pi * 0.3 + seed), s[1], s[2] + 0.8 * k * math.sin(f / 30 * 2 * math.pi * 0.17 + seed * 2))
    return P


# ------------------------------------------------------------------ made of ring light
_EDGE = {}


def edge_mat(color="#D8FFE6"):
    if color not in _EDGE:
        m = flat(color).copy()  # an inverted hull: only its back faces may draw, or it covers the body
        m.use_backface_culling = True
        _EDGE[color] = m
    return _EDGE[color]


def as_light(o, edge="#D8FFE6"):
    """A part built with the cast kit becomes a thing of light: a pale edge for the ink, no shadow."""
    for i, m in enumerate(o.data.materials):
        if m is not None and m.name == "c3d-ink":
            o.data.materials[i] = edge_mat(edge)
    kit.tryset(o, "visible_shadow", False)
    return o


def key_tr(o, f, loc=None, rot=None, scale=None):
    if loc is not None:
        o.location = loc
        o.keyframe_insert("location", frame=f)
    if rot is not None:
        o.rotation_euler = rot
        o.keyframe_insert("rotation_euler", frame=f)
    if scale is not None:
        o.scale = tuple(max(1e-4, v) for v in (scale if isinstance(scale, (tuple, list)) else (scale,) * 3))
        o.keyframe_insert("scale", frame=f)


def beam(name, r, pa, pb, frames, width, color=GLOW, r0=None):
    """A rod of light from pa(f) to pb(f) (world points, read after the cast is baked), `width(f)` 0..1 thick: it
    comes out of a ring and goes back into it, it never just appears. Named glow-*: the set check leaves it alone."""
    o = as_light(limb("glow-" + name, (0, 0, 0), (0, 0, 1), r if r0 is None else r0, r, flat(color), n=10, ink=r * 0.5, sub=0))  # r0: thin where it leaves a ring
    for v in o.data.vertices:  # no domes: stretched to the beam's length, the one at the ring reaches a metre back BEHIND the hand
        v.co.z = min(1.0, max(0.0, v.co.z))
    o.rotation_mode = "QUATERNION"
    sc = bpy.context.scene
    last = None
    for f in frames:
        w = width(f)
        if w <= 0 and last is not None and last <= 0:
            continue  # stays shut
        if w > 0 and last is not None and last <= 0:  # it was shut, perhaps for a long time: shut until the frame before, so it does not grow all that while
            o.scale = (1e-4, 1e-4, 1e-4)
            o.keyframe_insert("scale", frame=f - 1)
        sc.frame_set(f)
        a, b = Vector(pa(f)), Vector(pb(f))
        d = b - a
        o.location = a
        if d.length > 1e-4:
            o.rotation_quaternion = d.to_track_quat("Z", "Y")
        o.scale = (max(w, 1e-4), max(w, 1e-4), max(d.length, 1e-4) if w > 0 else 1e-4)
        for k in ("location", "rotation_quaternion", "scale"):
            o.keyframe_insert(k, frame=f)
        last = w
    return o


def fist(name="glow-fist", color=GLOW):
    """A giant fist of light, knuckles down (-Z), about 0.8 m; its origin in the middle of the fist."""
    m = flat(color)
    root = bpy.data.objects.new(name, None)
    kit._link(root, None)
    parts = [blob(name + "-palm", [(-0.3, 0.2, 0.22, 0.0), (-0.2, 0.34, 0.33, 0.0), (0.08, 0.36, 0.36, 0.0), (0.26, 0.3, 0.3, 0.02), (0.36, 0.2, 0.2, 0.04)], m, n=16, sub=2, ink=0.03)]
    for i in range(4):  # the knuckles, a row along the bottom front
        x = -0.24 + 0.16 * i
        parts.append(limb(f"{name}-k{i}", (x, -0.16, -0.22), (x, -0.3, -0.02), 0.085, 0.08, m, n=10, ink=0.02))
    parts.append(limb(name + "-thumb", (0.3, -0.12, 0.1), (-0.04, -0.36, -0.06), 0.09, 0.075, m, n=10, ink=0.02))
    parts.append(limb(name + "-wrist", (0, 0.03, 0.3), (0, 0.06, 0.62), 0.24, 0.2, m, n=14, ink=0.03))
    for o in parts:
        as_light(o).parent = root
    return root


def glow_key(m, f, k):
    """Key how bright an emissive material is (kit.emissive)."""
    s = m.node_tree.nodes["Emission"].inputs["Strength"]
    s.default_value = k
    s.keyframe_insert("default_value", frame=f)


def color_key(m, f, hexcol):
    N = m.node_tree.nodes
    s = N["Tint"].outputs[0] if "Tint" in N else N["Emission"].inputs["Color"]  # the battery's window has a pattern under its colour
    s.default_value = kit.hexc(hexcol)
    s.keyframe_insert("default_value", frame=f)


def energy_key(light, f, e):
    light.data.energy = e
    light.data.keyframe_insert("energy", frame=f)


def new_camera():
    cd = bpy.data.cameras.new("cam")
    cam = bpy.data.objects.new("cam", cd)
    kit._link(cam, None)
    bpy.context.scene.camera = cam
    cd.clip_start, cd.clip_end, cd.sensor_fit, cd.sensor_height = 0.05, 800, "VERTICAL", 24
    return cam


# ------------------------------------------------------------------ the joins (camera-and-transitions.md): the same
# man, in the same pose, at the same spot and size in the frame, before and after; only the world changes. The camera
# stands `pos` from a point that rides him (metres, world directions), looks at `look`, creeps `go` a frame.
# Where the ring on his right fist is in the pose both sides of the first join share, from the point the join rides
# (the builds print it: "RINGAT"). The join is a push in onto that ring and a pull out of it: on Oa his fist is full
# of other men's rings, in the crater there is only his own, so the dissolve says "before" by itself.
RING_J = (0.332, -0.289, 1.401)
JOIN = {
    "ab": dict(f0=SHOTS["b"][1], pos=kit.S.get("jpos", (0.45, -0.69, 1.43)), look=RING_J, lens=kit.S.get("jlens", (40,))[0], go=(-0.002, 0.005, 0.0)),  # Hal and the ring on his fist: Oa -> the crater
    "bc": dict(f0=SHOTS["c"][1], pos=(1.87, -1.5, 1.2), look=(0.0, 0.0, 0.55), lens=24, go=(-0.006, 0.005, 0.0)),  # before him and a little above, on his ring side (he faces +X on both sides): his face and his fist come up at us, the crater falls away behind him; then Oa's sky is behind him and he comes down
}
LEAD = 6  # the creep runs on this many frames outside the dissolve


def join(name, side, at_fn, lead=LEAD):
    """Its camera keys for the shot going out or the one coming in. at_fn(f) -> the world point the join rides."""
    j = JOIN[name]
    out = []
    for t in (range(-lead, FADE + 1) if side == "out" else range(0, FADE + lead + 1)):  # a key on EVERY frame: three keys ride a man who speeds up or slows half a metre off, and the lens is in his hair
        f = j["f0"] + t
        a = Vector(at_fn(f))
        out.append((f, tuple(a + Vector(j["pos"]) + Vector(j["go"]) * t), tuple(a + Vector(j["look"])), j["lens"]))
    return out


def flare(name, at_fn, frames, k_fn, r=0.07, watts=400.0, color=GLOW):
    """A ring at work: a ball of light on the fist that swells with k_fn(f) 0..1, and the light it throws on him."""
    o = kit.ball((0, 0, 0), (r, r, r), kit.emissive("glow-" + name, "#7CFFA8", 2.2), name="glow-" + name)
    o.visible_shadow = False
    lt = kit.light("POINT", (0, 0, 0), color, 0, size=0.15, name=name + "-light", shadow=False)
    sc = bpy.context.scene
    for f in frames:
        k = max(0.0, k_fn(f))
        sc.frame_set(f)
        p = Vector(at_fn(f))
        key_tr(o, f, loc=p, scale=max(k, 1e-4))
        lt.location = p
        lt.keyframe_insert("location", frame=f)
        energy_key(lt, f, watts * k)
    return o


def light_copy(name, parts, frame, anchor, group, k=7.0, period=(0.035, 0.035, 0.25), lead=0.5):
    """A thing of light in the shape of something real: the parts as they stand on `frame` (a fist, say), copied into
    one mesh round `anchor` (a world matrix), blown up k times. Returns its root empty (move, turn, scale that)."""
    import bmesh
    import cast_hal
    sc = bpy.context.scene
    sc.frame_set(frame)
    dg = bpy.context.evaluated_depsgraph_get()
    inv = anchor().inverted()
    bm = bmesh.new()
    for o in parts:
        eo = o.evaluated_get(dg)
        me = bpy.data.meshes.new_from_object(eo)
        me.transform(inv @ eo.matrix_world)
        n0 = len(bm.faces)
        bm.from_mesh(me)
        bm.faces.ensure_lookup_table()
        bpy.data.meshes.remove(me)
    me = bpy.data.meshes.new("glow-" + name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(cast_hal.light_mat(group, color="#16B450", period=period, lead=lead, lw=0.07, grid=0.12))
    me.materials.append(cast_hal.light_mat(group, "#D8FFE6", period, lead, edge=True))
    for p in me.polygons:
        p.material_index = min(p.material_index, 1)
        p.use_smooth = True
    root = bpy.data.objects.new("glow-" + name, None)
    kit._link(root, None)
    o = bpy.data.objects.new("glow-" + name + "-mesh", me)
    kit._link(o, None)
    o.parent = root
    o.scale = (k, k, k)
    o.visible_shadow = False
    return root
