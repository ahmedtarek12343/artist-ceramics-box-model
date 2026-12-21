# Shared by the Drake shot scripts: Drake with his flare, the clay soldiers as statues (a few built and posed once,
# stood anywhere as copies), and the camera and motion helpers of the Pompeii film (pcommon: F, Whip, acts, flight...).
import math, os, random, sys
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE]
from shots import C, SHOTS, FADE, WHIP, JOINS  # (before pcommon, which takes the film's shots from here)
from pcommon import *
from halcommon import kneel
import cast3d as C3
import cast_drake as D

S = kit.S
FLARE = "#FF7A4C"


def flare(dr, side="L", name="flare"):
    """A red road flare in his fist, the burning end out the front of it, its light with it. Returns its parts."""
    sx = 1 if side == "L" else -1
    wr, hd = dr.bone_pts(f"hand.{side}")
    c = Vector((wr.x - sx * 0.012, 0, hd.z - 0.012))
    stick = C3.limb(dr.P(name), c + Vector((0, 0.05, 0)), c + Vector((0, -0.13, 0)), 0.016, 0.016, C3.toon("dr-flare", "#B8322A"), n=10, ink=0.004, sub=1)
    tip = c + Vector((0, -0.135, 0))
    burn = C3.limb(dr.P(name + "-flame"), tip, tip + Vector((0, -0.05, 0.005)), 0.017, 0.004, kit.emissive("dr-flame", "#FF6A40", 30.0), n=10, ink=0.0, sub=1)
    lt = bpy.data.lights.new(name + "-light", "POINT")
    lt.energy, lt.color, lt.shadow_soft_size = 80, kit.hexc(FLARE)[:3], 0.04
    lo = bpy.data.objects.new(name + "-light", lt)
    kit._link(lo, None)
    lo.location = tip + Vector((0, -0.06, 0.02))
    for o in (stick, burn, lo):
        dr.rig.attach(o, f"hand.{side}")
    return dict(stick=stick, burn=burn, light=lo)


def soldier_pose(so, at, yaw, k):
    """How a statue stands: feet apart, one fist closed round a spear that rotted away long ago, the other arm down
    (k picks one of a few, so a row is not one man repeated)."""
    v = [((5, 4, 0, 14, 0), (14, 8, 0, 70, 0), "relax", "fist"), ((12, 8, 0, 48, 0), (7, 5, 0, 18, 0), "fist", "relax"),
         ((6, 5, 0, 16, 0), (24, 9, 0, 84, 0), "relax", "fist")][k % 3]
    P = {**stand(so, at, yaw, wide=1.25), **arm("L", *v[0]), **arm("R", *v[1])}
    return hands(P, {"L": v[2], "R": v[3]})


def statue(k, at, yaw=0.0, name=None):
    """One clay soldier, real (the clash check sees it), standing at `at`."""
    so = D.Soldier(name or f"clay{k}", **D.ARMY[k % len(D.ARMY)])
    Animator(so).bake(0, 0, lambda f: soldier_pose(so, at, yaw, k), lambda f: so.act(f, mood="angry", mouth="line"))
    return so


_KINDS = []


def statue_copy(k, at, yaw=0.0, name=None):
    """A copy of one of eight statues (built once each, far off, in a collection kept out of the view layer): for rows
    of them nobody comes near. Returns the empty that stands it at `at`."""
    k %= len(D.ARMY)
    while len(_KINDS) <= k:
        j = len(_KINDS)
        hub = (600.0 + 4 * j, 0.0)
        so = statue(j, hub, 0.0, name=f"kind{j}")
        col = bpy.data.collections.new(f"statue{j}")
        bpy.context.scene.collection.children.link(col)
        for o in [so.rig.ob] + list(so.rig.ob.children_recursive):
            for c in list(o.users_collection):
                c.objects.unlink(o)
            col.objects.link(o)
        col.instance_offset = (*hub, 0.0)
        bpy.context.view_layer.layer_collection.children[col.name].exclude = True
        _KINDS.append(col)
    e = bpy.data.objects.new(name or f"copy{k}", None)
    e.instance_type, e.instance_collection = "COLLECTION", _KINDS[k]
    e.location, e.rotation_euler = (at[0], at[1], 0.0), (0, 0, math.radians(yaw))
    kit._link(e, None)
    return e


def pace(ch, a, b, yaw, f0, f1, n, f, lift=0.07, wide=1.0, toes=0.0):
    """Steps in any direction with the body facing yaw (a number, (from, to), or fn(0..1 of the way)): from a to b in n alternate steps, each foot
    planted until it swings. toes: down on them (degrees)."""
    way = yaw if callable(yaw) else (lambda t: lerp(yaw[0], yaw[1], t)) if isinstance(yaw, tuple) else (lambda t: yaw)
    ph = clamp((f - f0) / (f1 - f0)) * n
    k = min(int(ph), n - 1)
    u = ph - k
    at = lambda j: (lerp(a[0], b[0], clamp(j / n)), lerp(a[1], b[1], clamp(j / n)), way(clamp(j / n)))
    x, y, w = at(ph)
    P = stand(ch, (x, y), w, wide=wide)
    home = lambda j, s: stand(ch, at(j)[:2], at(j)[2], wide=wide)["feet"][s]
    plant = lambda j: n if j >= n - 2 else j + 1.5  # the last two steps bring the feet together
    for s, par in (("L", 0), ("R", 1)):
        old = [j for j in range(k) if j % 2 == par]
        p0 = home(plant(old[-1]), s) if old else home(0, s)
        if k % 2 == par and 0 < ph < n:
            p1, e = home(plant(k), s), ease(u)
            v = [lerp(q, r, e) for q, r in zip(p0, p1)]
            v[2] += lift * math.sin(math.pi * u)
            p0 = v
        elif ph >= n:
            p0 = home(n, s)
        P["feet"][s] = (*p0[:4], toes)
    P["hip_z"] = -0.03 - 0.02 * math.cos(2 * math.pi * u)
    P["swing"] = math.sin(math.pi * u) * (1 if k % 2 == 0 else -1)
    return P


def runner(f, y0, f0, v, up=9.0):
    """How far somebody has run who starts on f0 and works up to v metres a frame within `up` frames."""
    t = max(0.0, f - f0)
    return y0 + v * (t * t / (2 * up) if t < up else t - up / 2)


STEP_ = 0.9  # metres a running step


def flare_run(dr, at, yaw, dist, side=0.0, nod=-12.0, k=1.0):
    """His run: the flare held out beside him (never by his hair), the other arm pumping."""
    P = run(dr, at, yaw, dist / STEP_, k=k, lean=15)
    sw = math.cos(math.pi * dist / STEP_)
    P.update(arm("L", 34 - 14 * sw, 50, 0, 60, 0)); P.update(fingers("L", **HANDS["grip"]))
    return look(P, nod=nod, side=side)


def bone_world(ch, bone, f, t=1.0):
    """Where a bone's tail (t=1) or head (t=0) is on frame f (after the character is baked)."""
    bpy.context.scene.frame_set(f)
    pb = ch.rig.ob.pose.bones[bone]
    return ch.rig.ob.matrix_world @ pb.head.lerp(pb.tail, t)


def bake_q(o, frames, fn, jumps=()):
    """Key an object on every frame, its turning as a quaternion: fn(f) -> (where, quaternion, size). On a frame in `jumps`
    it is suddenly somewhere else (nobody is looking), and no blur spans that."""
    o.rotation_mode, last = "QUATERNION", None
    for f in frames:
        p, q, k = fn(f)
        q = q.copy()
        if last is not None and last[1].dot(q) < 0:
            q.negate()
        v = (Vector(p), q, (k, k, k))
        for g, w in ([(f - 0.4, last), (f - 0.35, v)] if last is not None and f in jumps else []) + [(f, v)]:
            if last is not None and w is v and g == f and f not in jumps and v == last:
                continue
            o.location, o.rotation_quaternion, o.scale = w
            for ch in ("location", "rotation_quaternion", "scale"):
                o.keyframe_insert(ch, frame=g)
        last = v


def dust(name, at, f0, r, k=1.0, up=5, hold=8, down=18, drift=(0, 0, 0.003), light="#A08C76", dark="#5E5044", seed=1):
    """One soft lump of dust that comes up, hangs and thins away."""
    swell(puff(name, r, seed, light=light, dark=dark), at, f0, up, hold, down, k=k, drift=drift)


FACE_K = 0  # the soldier the film goes in on: "NOBODY", the one in the well in 1974, and the painted one


def face_of(so, f):
    """Between a soldier's eyes, on the front of the face."""
    return bone_world(so, "head", f, 0.42) + Vector((0, -so.head_r * 0.9, 0))
