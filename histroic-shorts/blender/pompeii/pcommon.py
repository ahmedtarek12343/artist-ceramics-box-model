# Shared by the Pompeii shot scripts. The moves that melt into each other, the arms, the air-borne bodies and the
# camera come from the Hal film (halcommon.py) and the six-arms film (v4common.py); here is what is new: a run, a skid,
# people carried by the Flash, hands solved once onto a body, things that fall, dust, his lightning, and the loop framing.
import math, os, random, sys
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "lib"), os.path.join(HERE, "..", "arms"), os.path.join(HERE, "..", "arms", "shots"), os.path.join(HERE, "..", "hal"), HERE]
import kit
import halcommon as H
from halcommon import seq, kf, armseq, settle, strike, carried, both, breathe, key_tr, energy_key
from cast3d import arm, fingers, HANDS, stand, foot_rest, walk, walk_body, keyed, ease, back, Animator, turn, blinks, lerp, clamp, flat, limb
from v4common import step, pulse, yaw_to, on_bone, contacts, surf, Glide, talk_amount, mix
import shots as _shots  # (the film's own shots.py: another film imports its shots before pcommon)
from shots import C, SHOTS, FADE, WHIP
CITY0, CITY1, DAWN0, NIGHT0 = (getattr(_shots, k, None) for k in ("CITY0", "CITY1", "DAWN0", "NIGHT0"))

G = 9.8 / 900            # gravity, metres a frame a frame
REST = (4, 10, 0, 14, 0)  # an arm hanging
GOLD = "#FFC93A"
# the loop: the first frame and the last one have him at this spot, with the camera standing off him like this
LOOP_AT = (-0.72, 13.0)
LOOP_CAM = dict(pos=(0.3, -3.0, 0.74), look=(0.02, 0.0, 1.5), lens=22)
LOOP_V, LOOP_PH = 0.085, 0.35  # how fast he goes there (his own slow time), and where in a step


def hands(P, shape):
    for s in "LR":
        P.update(fingers(s, **HANDS[shape[s] if isinstance(shape, dict) else shape]))
    return P


def look(P, nod=0.0, side=0.0, tilt=0.0):
    """His head: nod (+ down), side (+ to his left), shared by the neck and the head."""
    P["neck"], P["head"] = (nod * 0.4, side * 0.4, tilt * 0.4), (nod * 0.6, side * 0.6, tilt * 0.6)
    return P


def run(ch, at, yaw, ph, k=1.0, lean=16.0, arms=True):
    """A run on the spot `at`: ph counts steps. A foot lands ahead, drives back under him, is kicked up behind and comes
    through high; the arms pump against the legs; he is off the ground between steps."""
    s = ch.H / 1.83
    P = {"root": (at[0], at[1], 0.0, yaw), "feet": {}}
    for side, o in (("L", 0.0), ("R", 1.0)):
        a = math.pi * (ph + o)
        fwd, up = 0.44 * k * s * math.cos(a) - 0.06 * k, max(0.0, -math.sin(a)) ** 0.9
        x, y, z, yw = foot_rest(ch, side, at, yaw, fwd=fwd, lift=0.36 * k * s * up)
        P["feet"][side] = (x, y, z, yw, 48 * k * clamp(0.25 - math.cos(a)) * (0.35 + 0.65 * up))
    sw = math.cos(math.pi * ph)
    P["hip_z"] = (-0.075 + 0.055 * abs(math.sin(math.pi * ph + 0.4))) * k * s
    P["spine"], P["chest"], P["hips"] = (lean * k, -9 * sw * k, 0), (lean * 0.25 * k, -8 * sw * k, 0), (0, 8 * sw * k, 0)
    look(P, nod=-lean * 0.9 * k)
    if arms:
        P.update(arm("L", -52 * sw * k, 10, 0, 88)); P.update(arm("R", 52 * sw * k, 10, 0, 88))
        hands(P, "fist")
    return P


def skid(ch, at, yaw, u):
    """Braking: both feet out in front, the weight far back over the heels, the arms out for balance. u: 1 hard .. 0 over."""
    P = {"root": (at[0], at[1], 0.0, yaw), "feet": {"L": foot_rest(ch, "L", at, yaw, fwd=0.42 * u + 0.02), "R": foot_rest(ch, "R", at, yaw, fwd=0.16 * u)}}
    for s, d in (("L", 0.1), ("R", -0.1)):  # feet apart, turned across the way he slides
        x, y, z, w = P["feet"][s]
        P["feet"][s] = (x + d * u * math.cos(math.radians(yaw)), y + d * u * math.sin(math.radians(yaw)), z, w + (24 if s == "L" else -18) * u)
    P["hip_z"] = -0.24 * u
    P["spine"], P["chest"] = (-16 * u, 10 * u, 0), (-6 * u, 0, 0)
    P.update(arm("L", 18 * u + 4, 58 * u + 10, 0, 40 * u + 14)); P.update(arm("R", -34 * u + 4, 46 * u + 10, 0, 46 * u + 14))
    hands(P, "open" if u > 0.3 else "relax")
    look(P, nod=14 * u)
    return P


def start_set(ch, at, yaw, u, dip=0.16):
    """A runner about to go: low, weight on the front foot, one arm forward, one back."""
    P = stand(ch, at, yaw, wide=1.05)
    P["feet"] = {"L": foot_rest(ch, "L", at, yaw, fwd=0.26 * u), "R": foot_rest(ch, "R", at, yaw, fwd=-0.34 * u)[:4] + (38 * u,)}
    x, y, z, w, p = P["feet"]["R"]
    P["feet"]["R"] = (x, y, z + 0.07 * u, w, p)  # up on the toes of the back foot
    P["hip_z"] = -dip * u
    P["spine"], P["chest"] = (24 * u, -8 * u, 0), (6 * u, -6 * u, 0)
    P.update(arm("L", lerp(4, -42, u), 12, 0, lerp(14, 78, u))); P.update(arm("R", lerp(4, 54, u), 12, 0, lerp(14, 86, u)))
    hands(P, "fist")
    look(P, nod=-18 * u)
    return P


# ------------------------------------------------------------------ hands solved once, and people he carries
def solve(ch, f, targets, standoff=0.03):
    """Put hands on spots at frame f with IK, and read the arms back as plain pose channels: targets {side: fn(f)}.
    What he holds rides his chest, so the same arm pose holds it on every frame."""
    contacts([(ch, "", s, [(f, 1.0)], fn, standoff) for s, fn in targets.items()], [f], "SOLVED " + ch.name)
    bpy.context.scene.frame_set(f)
    ob, out = ch.rig.ob, {}
    for s in targets:
        for b in ("upperarm", "forearm", "hand"):
            pb = ob.pose.bones[f"{b}.{s}"]
            p = pb.parent
            base = p.matrix @ p.bone.matrix_local.inverted() @ pb.bone.matrix_local
            out[f"{b}.{s}"] = tuple(math.degrees(a) for a in (base.inverted() @ pb.matrix).to_euler("XYZ"))
    for s in targets:
        pb = ob.pose.bones[f"forearm.{s}"]
        pb.constraints.remove(pb.constraints["reach"])
    return out


def chest(ch):
    return ch.rig.ob.matrix_world @ ch.rig.ob.pose.bones["chest"].matrix


def ride(body, ch, ref, frames, free=None):
    """body goes with ch's chest, exactly as the two stand at frame ref. free(f) -> 0 rides, 1 is on its own feet."""
    sc = bpy.context.scene
    sc.frame_set(ref)
    inv = chest(ch).inverted()
    ob = body.rig.ob
    ob.rotation_mode = "QUATERNION"
    for f in frames:
        sc.frame_set(f)
        M = chest(ch) @ inv
        k = free(f) if free else 0.0
        q, t = M.to_quaternion(), M.to_translation()
        if k:
            q, t = q.slerp(Matrix.Identity(3).to_quaternion(), k), t.lerp(Vector(), k)
        ob.rotation_quaternion, ob.location = q, t
        ob.keyframe_insert("rotation_quaternion", frame=f)
        ob.keyframe_insert("location", frame=f)


def cradled(ch, at, yaw, lift=1.02, out=0.37, side=-0.1):
    """Someone lying in his arms before his chest, for a Flash who stands at `at` facing yaw: head by his left shoulder,
    knees over his right arm, shins hanging."""
    R = Matrix.Rotation(math.radians(yaw), 3, "Z")
    hip = Vector((at[0], at[1], 0)) + R @ Vector((side, -out, lift))
    P = carried(ch, hip, yaw - 90, -58)
    leg = ch.hip_z - ch.ankle_z
    x, z = (-0.93 * leg, -0.06 * leg) if getattr(ch, "long", False) else (-0.47 * leg - 0.05, -0.2 * leg)  # a long robe: the legs lie along it, or the feet come out through the cloth
    P["feet"] = {s: (*(hip + R @ Vector((x, -sx * ch.hw * 0.9, z))), yaw - 90, -8) for s, sx in (("L", 1), ("R", -1))}
    P["spine"], P["chest"] = (14, 0, 0), (10, 0, 0)
    return P


def clear_skirt(ch, P):
    """Arms out far enough for the hands to swing clear of the skirt, by each one's own width."""
    for s, k in (("L", -1), ("R", 1)):
        a = P[f"upperarm.{s}"]
        P[f"upperarm.{s}"] = (a[0], a[1], a[2] + k * (22 if ch.name == "baker" else 9))
    return P


def cradle_hands(ch):
    """Where his hands go under someone cradled: the left behind their back, the right under their knees."""
    return {"L": lambda f: on_bone(ch, "chest", (0.0, 0.0, -0.1), 0.35) + Vector((0, 0, -0.108)),
            "R": lambda f: (on_bone(ch, "thigh.L", (0, 0, 0), 0.85) + on_bone(ch, "thigh.R", (0, 0, 0), 0.85)) / 2 + Vector((0, 0, -0.16))}


def cradled_hands(ch, fl):
    """And theirs: the near one round his neck, the other lying on their belly."""
    return {"R": lambda f: on_bone(fl, "neck", (0.07, 0.0, -0.085), 0.0), "L": lambda f: on_bone(ch, "hips", (0.13, 0.0, 0.25), 1.0)}


# ------------------------------------------------------------------ things that fall
def fall(o, t0, p0, p1, n, frames, spin=(3.0, 2.0, 1.0), r0=(0, 0, 0), r1=None, hop=0.0):
    """o lies at p0 until t0, then falls to p1 in n frames (a parabola) and stays; hop: one small bounce. It tumbles on
    the way and lands lying as r1 (or wherever the spin leaves it)."""
    p0, p1 = Vector(p0), Vector(p1)
    vz = (p1.z - p0.z + 0.5 * G * n * n) / n
    r1 = r1 or tuple(a + s for a, s in zip(r0, spin))
    for f in frames:
        t = f - t0
        if t <= 0:
            p, r = p0, r0
        elif t < n:
            u = t / n
            p = p0.lerp(p1, u)
            p.z = p0.z + vz * t - 0.5 * G * t * t
            r = tuple(lerp(a, b, u) for a, b in zip(r0, r1))
        else:
            m = 8
            p, r = p1.copy(), r1
            if hop and t < n + m:
                p.z += hop * math.sin(math.pi * (t - n) / m)
        if t < -1 or t > n + 9:
            if f not in (frames[0], frames[-1]) and not -2 <= t <= n + 10:
                continue
        key_tr(o, f, loc=p, rot=r)


def stone(name, size, m, seed):
    """One lump of pumice, its origin in its middle."""
    import street
    return street.stones(name, 1, lambda i, R: Vector(), (size, size), m, seed=seed)


def soft():
    """Dust: solid in the middle, gone at its edge (a lump with a hard edge read as a boulder)."""
    m = bpy.data.materials.get("dust-soft")
    if m:
        return m
    import street
    m = street.painted("dust-soft")
    m.surface_render_method = "BLENDED"
    m.use_backface_culling = True
    N, L = m.node_tree.nodes, m.node_tree.links
    b = next(n for n in N if n.type == "BSDF_PRINCIPLED")
    at = next(n for n in N if n.type == "ATTRIBUTE")
    g = N.new("ShaderNodeNewGeometry")
    dot = N.new("ShaderNodeVectorMath"); dot.operation = "DOT_PRODUCT"
    L.new(g.outputs["Normal"], dot.inputs[0]); L.new(g.outputs["Incoming"], dot.inputs[1])
    r = N.new("ShaderNodeMapRange"); r.interpolation_type = "SMOOTHSTEP"
    r.inputs["From Min"].default_value, r.inputs["From Max"].default_value, r.inputs["To Max"].default_value = 0.12, 1.0, 0.62
    L.new(dot.outputs["Value"], r.inputs["Value"]); L.new(r.outputs[0], b.inputs["Alpha"])
    L.new(at.outputs["Color"], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = 0.35  # light goes through dust
    return m


def puff(name, r, seed, light="#D8C6A4", dark="#A89272"):
    import street
    bm_ = street.puffs(name, [(Vector(), r * 1.35)], seed, light=light, dark=dark, m=soft(), fine=3)
    bm_.visible_shadow = False
    return bm_


def swell(o, at, f0, up, hold, down, k=1.0, drift=(0, 0, 0), turn_=0.0):
    """A lump of dust: grows at `at` over `up` frames, hangs and drifts for `hold`, thins to nothing over `down`."""
    at, drift = Vector(at), Vector(drift)
    for f in range(f0 - 1, f0 + up + hold + down + 2):
        t = f - f0
        s = 0.0 if t <= 0 else (1 - (1 - clamp(t / up)) ** 3) * (1 - ease(clamp((t - up - hold) / down)))
        key_tr(o, f, loc=at + drift * max(0, t), rot=(0.2 * turn_, 0, turn_ * t * 0.02), scale=max(1e-4, k * s * (1 + 0.004 * max(0, t))))


def bolts(name, n, frames, at_fn, k_fn, yaw_fn=lambda f: 0.0, length=2.6, color=GOLD):
    """His lightning: n jagged gold threads that stream out behind him, a new shape every two frames. k_fn(f) 0..1."""
    m = kit.emissive("glow-bolt", color, 3.0)
    variants = []
    for v in range(n * 4):
        R = random.Random(f"{name}{v}")
        x, z = (R.random() - 0.5) * 0.5, 0.25 + 1.25 * R.random()
        pts = [Vector((x * 0.3, 0.1, z))]
        for i in range(7):
            pts.append(pts[-1] + Vector(((R.random() - 0.5) * 0.36, length / 7 * (0.7 + 0.6 * R.random()), (R.random() - 0.5) * 0.36)))
        cu = bpy.data.curves.new(f"glow-{name}{v}", "CURVE")
        cu.dimensions, cu.bevel_depth, cu.bevel_resolution = "3D", 0.017, 1
        sp = cu.splines.new("POLY")
        sp.points.add(len(pts) - 1)
        for i, (p, q) in enumerate(zip(sp.points, pts)):
            p.co, p.radius = (*q, 1), 1.0 - i / len(pts)
        cu.materials.append(m)
        o = bpy.data.objects.new(f"glow-{name}{v}", cu)
        kit._link(o, None)
        o.visible_shadow = False
        variants.append(o)
    for f in frames:
        k = k_fn(f)
        for v, o in enumerate(variants):
            on = k > 0.02 and (f // 2 + v) % 4 == 0
            key_tr(o, f, loc=(*at_fn(f)[:2], 0.0), rot=(0, 0, math.radians(yaw_fn(f))), scale=(1, k, 1) if on else 1e-4)


def loop_keys(f_at, frames):
    """Camera keys that ride him in the loop framing: f_at(f) -> his (x, y)."""
    out = []
    for f in frames:
        x, y = f_at(f)[:2]
        o = Vector((x, y, 0))
        out.append((f, tuple(o + Vector(LOOP_CAM["pos"])), tuple(o + Vector(LOOP_CAM["look"])), LOOP_CAM["lens"]))
    return out


# the two joins through the bolt on his chest: the camera stands this far before it, square on
def bolt_keys(ch, frames, dist=0.62, lens=40):
    sc, out = bpy.context.scene, []
    for f in frames:
        sc.frame_set(f)
        p = chest(ch) @ Vector((0, 0.055 * ch.H, 0.1))  # the disc itself, wherever his chest has turned it
        out.append((f, tuple(p + Vector((0.0, -dist, 0.0))), tuple(p + Vector((0, 0.0, 0.0))), lens))
    return out


def air_stones(M, n_frames, spots=(), speed=0.24, per_m=46, x=5.2, y=(2.0, 32.0), f0=0, size=(0.03, 0.1), seed="air"):
    """The fall of stones: one long column of them that comes down all the time (no wrapping, nothing pops), kept off the
    places where people stand (spots: x, y, radius)."""
    import street
    top = 9 + speed * n_frames

    def spot(i, R):
        p = Vector(((R("x") - 0.5) * 2 * x, lerp(y[0], y[1], R("y")), top * R("z")))
        return None if any((p.x - a) ** 2 + (p.y - b) ** 2 < r * r for a, b, r in spots) else p
    o = street.stones("air-pumice", int(per_m * top), spot, size, M["pumice"], seed=seed)
    key_tr(o, f0, loc=(0, 0, 0)); key_tr(o, f0 + n_frames, loc=(0, 0, -speed * n_frames))
    return o


# ------------------------------------------------------------------ the camera of version 2: land, hold, whip
# From the owner's reference Short (gNAviiNK0y4, December 20, 2026): no hard cut in 44 seconds; about every two seconds
# the camera whips along the place itself to the next thing in 10 to 20 frames, strongly blurred, LANDS on a composed
# picture and holds it, drifting slowly, while one thing happens. The old Glide averaged its keys: it drifted all the
# time and never landed anywhere.
smoother = lambda t: (lambda u: u * u * u * (u * (6 * u - 15) + 10))(clamp(t))


def F(a, b, pos, look_, lens=24, vel=(0, 0, 0), lvel=(0, 0, 0), via=(0, 0, 0), foc=None, roll=0.0, keep=False):
    """One framing: it lands on frame a and leaves on frame b. pos and look: a point, or fn(f) to ride something; vel and
    lvel: the slow drift while it holds (metres a frame); via: how the whip INTO it bows on its way; foc: what is sharp; keep: the whip
    INTO it goes on looking from the old thing to the new one (going round somebody), instead of turning by the short way."""
    return dict(a=a, b=b, pos=pos, look=look_, lens=lens, vel=Vector(vel), lvel=Vector(lvel), via=Vector(via), foc=foc, roll=roll, keep=keep)


class Whip:
    """Film a list of takes, each a list of framings F in order. shakes: [(frame, strength)], each dies away in ten."""

    def __init__(self, cam, takes, fstop=4.0, shakes=()):
        self.cam, self.takes, self.fstop, self.shakes = cam, takes, fstop, shakes
        for t in takes:
            for p, q in zip(t, t[1:]):
                assert p["a"] <= p["b"] < q["a"] <= q["b"], ("framings out of order", p["a"], p["b"], q["a"], q["b"])

    def one(self, k, f):
        p = Vector(k["pos"](f)) if callable(k["pos"]) else Vector(k["pos"]) + k["vel"] * (f - k["a"])
        l = Vector(k["look"](f)) if callable(k["look"]) else Vector(k["look"]) + k["lvel"] * (f - k["a"])
        foc = Vector(k["foc"](f)) if callable(k["foc"]) else Vector(k["foc"]) if k["foc"] else l
        q = (l - p).to_track_quat("-Z", "Y") @ Matrix.Rotation(math.radians(k["roll"]), 3, "Z").to_quaternion()
        return p, q, k["lens"], max(0.4, (foc - p).length)

    def at(self, f):
        t = min(self.takes, key=lambda t: max(t[0]["a"] - f, f - t[-1]["b"], 0))  # the take this frame is in, or the nearest
        k = max([i for i, q in enumerate(t) if q["a"] <= f] or [0])
        A_ = self.one(t[k], f)
        if f <= t[k]["b"] or k + 1 == len(t):
            return A_
        B_ = self.one(t[k + 1], f)
        w = smoother((f - t[k]["b"]) / (t[k + 1]["a"] - t[k]["b"]))
        p = A_[0].lerp(B_[0], w) + t[k + 1]["via"] * math.sin(math.pi * w)
        q = A_[1].slerp(B_[1], w)
        if t[k + 1]["keep"]:
            la, lb = (Vector(s["look"](f)) if callable(s["look"]) else Vector(s["look"]) + s["lvel"] * (f - s["a"]) for s in t[k:k + 2])
            q = (la.lerp(lb, min(1.0, 2 * w)) - p).to_track_quat("-Z", "Y")
        return p, q, lerp(A_[2], B_[2], w), lerp(A_[3], B_[3], w)

    def bake(self, spans):
        cam, cd = self.cam, self.cam.data
        for idb in (cam, cd):
            idb.animation_data_clear()
        cd.dof.use_dof, cd.dof.aperture_fstop, cd.dof.focus_object = True, self.fstop, None
        cam.rotation_mode = "QUATERNION"
        ee = bpy.context.scene.eevee
        kit.tryset(ee, "motion_blur_max", 160)  # (the default, 32 pixels, cut a whip's blur short)
        kit.tryset(ee, "motion_blur_steps", 6)
        bpy.context.scene.render.motion_blur_shutter = 0.6
        last = None
        for a, b in spans:
            for f in range(a - 1, b + 2):
                p, q, lens, d = self.at(f)
                for f0, amp in self.shakes:
                    t = f - f0
                    if 0 <= t < 12:
                        k = amp * (1 - t / 12) ** 2
                        R = random.Random(f"shake{f0}/{f}")
                        q = q @ Matrix.Rotation(math.radians(k * (R.random() - 0.5) * 2), 3, "X").to_quaternion() @ Matrix.Rotation(math.radians(k * (R.random() - 0.5) * 2), 3, "Y").to_quaternion()
                if last is not None and last.dot(q) < 0:
                    q.negate()
                last = q.copy()
                cam.location, cam.rotation_quaternion, cd.lens, cd.dof.focus_distance = p, q, lens, d
                for idb, k in ((cam, "location"), (cam, "rotation_quaternion"), (cd, "lens"), (cd, "dof.focus_distance")):
                    idb.keyframe_insert(k, frame=f)


# ------------------------------------------------------------------ things that move by the story's own clock
def flight(t, t0, p0, p1, n, r0=(0, 0, 0), r1=(0, 0, 0), hop=0.0):
    """Where something is at time t: at p0 until t0, then through the air (a parabola) to p1 in n, a small bounce, still."""
    t -= t0
    if t <= 0:
        return Vector(p0), r0
    p0, p1 = Vector(p0), Vector(p1)
    if t < n:
        vz = (p1.z - p0.z + 0.5 * G * n * n) / n
        p = p0.lerp(p1, t / n)
        p.z = p0.z + vz * t - 0.5 * G * t * t
        return p, tuple(lerp(a, b, t / n) for a, b in zip(r0, r1))
    p = p1.copy()
    if hop and t < n + 9:
        p.z += hop * math.sin(math.pi * (t - n) / 9)
    return p, r1


def bake_by(o, frames, fn, scale=True):
    """Key an object on every frame where it changes. fn(f) -> (location, rotation, scale). A jump between two frames is held
    to the frame before it (no blur ever spans it)."""
    last = held = None
    for f in frames:
        p, r, s_ = fn(f)
        v = (tuple(round(x, 5) for x in p), tuple(round(x, 5) for x in r), round(s_, 5) if isinstance(s_, (int, float)) else tuple(s_))
        if v != last:
            if held is not None and held != f - 1:
                key_tr(o, f - 1, loc=last[0], rot=last[1], scale=last[2])
            if last is not None and (Vector(last[0]) - Vector(v[0])).length > 1.2:
                key_tr(o, f - 0.4, loc=last[0], rot=last[1], scale=last[2])
                key_tr(o, f - 0.35, loc=v[0], rot=v[1], scale=v[2])
            key_tr(o, f, loc=v[0], rot=v[1], scale=v[2])
            held = f
        last = v


def puff_at(o, t, at, up, hold, down, k=1.0, drift=(0, 0, 0), turn_=1.0):
    """swell(), as a state: (location, rotation, scale) t frames after it starts."""
    s = 0.0 if t <= 0 else (1 - (1 - clamp(t / up)) ** 3) * (1 - ease(clamp((t - up - hold) / down)))
    return Vector(at) + Vector(drift) * max(0, t), (0.2 * turn_, 0, turn_ * t * 0.02), max(1e-4, k * s * (1 + 0.004 * max(0, t)))


def acts(f, L):
    """What somebody does: [(from frame, pose fn, frames to melt in)]. 0 frames: a jump (nobody is looking)."""
    k = max(i for i, a in enumerate(L) if i == 0 or f >= a[0])
    j = max([i for i in range(k + 1) if L[i][2] == 0] or [0])
    return seq(f, [(L[j][0], L[j][1], 0)] + [tuple(a) for a in L[j + 1:k + 1]])


def roof_fall(brk):
    """How every piece of the broken house's roof comes down: [(tilt, after how many frames, where it lies, how, frames in
    the air)] for the slabs and [(after, where, how)] for the rafters. The same numbers in the afternoon and the morning after."""
    import street
    sx, y0, y1, h = street.HOUSES[brk]
    R = random.Random("roof")
    slabs, beams = [], []
    for o, ld, mid, ta, front in street.PIECES:
        tilt = (0.5 * (R.random() - 0.5), 0.5 * (R.random() - 0.3), 0.4 * (R.random() - 0.5))
        if front:  # the street side: it slides off and lands in the road
            p1 = Vector((lerp(1.5, -2.8, ta / 0.75) - 0.5 * R.random(), lerp(mid.y, 12.0, 0.18) + 0.7 * (R.random() - 0.5), 0.14 + 0.5 * ta + 0.16 * R.random()))
            slabs.append((tilt, 4.5 * ta + 3.5 * R.random(), p1, (0.5 * (R.random() - 0.5), -0.25 + 0.6 * R.random(), 0.9 * (R.random() - 0.5)), 26 + 3 * R.random()))
        else:  # the back of it drops into the house
            slabs.append((tilt, 3 + 5 * R.random(), Vector((mid.x + 0.3 * R.random(), mid.y, h + 0.2 + 0.15 * R.random())), (0.25 * (R.random() - 0.5), 0.1, 0), 13))
    for k, (o, p0, r0) in enumerate(street.RAFTERS):
        t = 1 + 5 * R.random()
        if k % 2 == 0:  # one end stays on the wall, the other comes down in the road
            beams.append((t, Vector((-2.55 + 0.2 * R.random(), p0.y + 0.2 * (R.random() - 0.5), 2.0)), (0.1 * (R.random() - 0.5), 1.02 + 0.06 * R.random(), 0.25 * (R.random() - 0.5))))
        else:  # across the road, on the heap
            beams.append((t, Vector((-1.4 + 0.6 * R.random(), p0.y, 0.62)), (0.1, 0.1 * R.random(), 0.9 * (R.random() - 0.5))))
    return slabs, beams


def roof_heap(M):
    def heap(i, r_):
        a_, d = r_("a") * 6.28, r_("d") ** 0.6
        return Vector((-1.35 + 2.2 * d * math.cos(a_), 12.0 + 2.5 * d * math.sin(a_), 0.6 * (1 - d) * r_("z") + 0.05))
    import street
    return street.stones("drop-mound", 460, heap, (0.08, 0.36), M["pumice"], seed="heap")


def dangle(P, ph, k=1.0, yaw=0.0):
    """Someone lying in his arms: the shins swing with his steps, one a little behind the other, and the head goes with them."""
    for s, lag in (("L", 0.0), ("R", 0.25)):
        x, y, z, *r = P["feet"][s]
        u, v = math.sin(math.pi * (ph - lag)), math.sin(2 * math.pi * (ph - lag) - 0.6)
        P["feet"][s] = (x + 0.05 * k * u * math.cos(math.radians(yaw)), y + 0.05 * k * u, z + 0.03 * k * v, r[0], (r[1] if len(r) > 1 else 0) + 8 * k * u)
    n, h = P.get("neck", (0, 0, 0)), P.get("head", (0, 0, 0))
    P["neck"] = (n[0] + 2.5 * k * math.sin(2 * math.pi * ph - 0.9), n[1], n[2])
    P["head"] = (h[0] + 2.5 * k * math.sin(2 * math.pi * ph - 1.2), h[1], h[2])
    return P
