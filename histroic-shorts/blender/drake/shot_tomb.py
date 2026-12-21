# The tomb, takes a, c and h (run by build.py). See shots.py for what each line of the voice shows; what Drake does is in
# act_tomb.py, and everything round him moves here by the same marks: the soldiers, the crossbow, the roof, the camera.
import math, os, random, sys
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE]
from dcommon import *
import street as ST
import tomb

M = tomb.build()
tomb.light()
C3.RIM = ("#A8BEF0", (0.15, 0.8, 0.6), 0.55)  # the moon down the hole, behind and above
from act_tomb import *

FL = flare(dr)
tomb.rope(M, RX, RY)

# ------------------------------------------------------------------ the soldiers: two rows real, the rest copies
ROW_X = (-1.11, -0.37, 0.37, 1.11)
ROWS = [6.6, 8.1, 9.6, 11.1, 12.6, 14.1, 15.6]
army = {}
for r, y in enumerate(ROWS):
    for i, x in enumerate(ROW_X):
        if r < 2:
            army[r, i] = statue((3, 1, FACE_K, 2)[i] if r == 0 else (4, 6, 5, 7)[i], (x, y), 0.0, name=f"clay{r}{i}")
        else:
            army[r, i] = statue_copy((r * 3 + i * 5) % 8, (x + 0.04 * math.sin(r * 3 + i), y), 2 * math.sin(r + i * 2), name=f"copy{r}{i}")
FACE = face_of(army[0, 2], A0)

for a, b in ((A0, A1), (C0, C1), (H0, H1)):
    Animator(dr).bake(a, b, drake_pose, drake_face)
REACH = 1.84  # how high over his feet his fist holds a rope
contacts([(dr, "", "R", [(A0, 1.0), (LET - 1, 1.0), (LET + 3, 0.0)], lambda f: (RX, RY, height(f) + REACH), 0.02)], range(A0, LET + 5), "ROPE down")
rz = lambda f: kf([(GRAB + 10, REACH), (GRAB + 15, 0.6 + REACH), (GRAB + 24, 0.6 + REACH), (H1, Z0 + REACH)], f)  # hand over hand
lz = lambda f: kf([(GRAB + 16, 1.68), (GRAB + 22, 2.28)], f)  # (the lower hand: never across his face)
contacts([(dr, "", "R", [(GRAB - 4, 0.0), (GRAB, 1.0)], lambda f: (RX, RY, rz(f)), 0.02), (dr, "", "L", [(GRAB + 1, 0.0), (GRAB + 8, 1.0), (H1 - 8, 1.0), (H1 - 1, 0.0)], lambda f: (RX, RY, lz(f)), 0.02)], range(GRAB - 5, H1 + 1), "ROPE up")

mouth = dr.rig.empty("at-mouth", Vector((0.0, -dr.head_r * 1.0, dr.head_z0 + dr.head_h * 0.2)), "head")
contacts([(dr, "", "R", [(EMERGE1 - 2, 0.0), (EMERGE1 + 6, 1.0), (SHOW - 8, 1.0), (SHOW, 0.0)], lambda f: mouth.matrix_world.translation + Vector((-0.02, -0.085, -0.055)), 0.07)], range(EMERGE1 - 3, SHOW + 2), "COUGH fist")

# ------------------------------------------------------------------ the flare: brighter when he holds it at them; in the end it is knocked out of his hand and burns on the floor
FLOOR_FL = Vector((0.66, 2.3, 0.03))
bpy.context.scene.frame_set(FLARE_OUT)
fe = bpy.data.objects.new("flare-loose", None)
kit._link(fe, None)
hand_at = bone_world(dr, "hand.L", FLARE_OUT, 0.5)
fdir = (FL["light"].matrix_world.translation - hand_at).normalized()  # the way it points in the hand
loose = {}
for k in ("stick", "burn", "light"):  # the same three things, standing on that frame exactly as the hand has them
    o = FL[k].copy()
    if k == "light":
        o.data = o.data.copy()
    o.name, o.parent = "loose-" + k, None
    kit._link(o, None)
    o.parent = fe
    o.matrix_basis = Matrix.Translation(-hand_at) @ FL[k].matrix_world
    o.matrix_parent_inverse = Matrix.Identity(4)
    loose[k] = o
q_end = fdir.rotation_difference(Vector((0.75, -0.66, 0.0)).normalized())
fe.rotation_mode = "QUATERNION"
last_q = None
for f in range(FLARE_OUT - 1, FLARE_OUT + 32):
    t = clamp((f - FLARE_OUT) / 21)
    fe.location = flight(f, FLARE_OUT, hand_at, FLOOR_FL, 21, hop=0.12)[0]
    q = Matrix.Rotation(-2 * math.pi * t, 3, "X").to_quaternion() @ Matrix.Identity(3).to_quaternion().slerp(q_end, t)
    if last_q is not None and q.dot(last_q) < 0:
        q.negate()
    fe.rotation_quaternion = last_q = q
    fe.keyframe_insert("location", frame=f)
    fe.keyframe_insert("rotation_quaternion", frame=f)
for k in loose:
    for f, on in ((A0, 1), (FLARE_OUT - 1, 1), (FLARE_OUT, 0)):
        for o, hidden in ((FL[k], not on), (loose[k], bool(on))):
            o.hide_render = hidden
            o.keyframe_insert("hide_render", frame=f)
for f, e in ((A0, 80), (TURN0 + 4, 80), (TURN1 + 2, 420), (A1, 420), (C0, 90), (H0, 260), (H0 + 20, 120), (FLARE_OUT, 120)):
    energy_key(FL["light"], f, e)
energy_key(loose["light"], FLARE_OUT, 150)
on_army = kit.light("POINT", tomb.T(-0.3, 5.1, 2.1), FLARE, 0, size=0.35, name="flare-on-army", shadow=False)  # what the flare throws on them, when he holds it out at them
for f, e in ((TURN0 + 4, 4), (TURN1 + 2, 70), (A1, 70), (C0, 4), (H0, 70), (ROOF, 60), (ROOF + 14, 6)):
    energy_key(on_army, f, e)
bounce = kit.light("POINT", tomb.T(0.5, 1.2, 0.5), "#FF9C6C", 16, size=0.6, name="flare-bounce", shadow=False)  # and what comes back up off the bricks onto him

# ------------------------------------------------------------------ the crossbow comes apart
CB = M["crossbow"]
hang_to = lambda f, f0, to, n=9: to * (0.0 if f <= f0 else strike((f - f0) / n) if f < f0 + n else 1 + 0.22 * math.exp(-(f - f0 - n) / 5) * math.sin((f - f0 - n) * 0.75))
for f, r in ((C0, 0.0), (TRIG, 0.0), (TRIG + 2, 0.7)):
    key_tr(CB["lever"], f, rot=(0, r, 0))
for f in range(C0, C1 + 1):
    jolt = 0.05 * pulse(f, TRIG, 1, 1, 3) + 0.012 * math.sin(f * 2.1) * clamp((f - SNAP + 30) / 30)  # it creaks before it goes
    for side, sy, f0, rot in (("a", 1, SNAP, -hang_to(f, SNAP, 1.45) + jolt), ("b", -1, SNAP + 5, hang_to(f, SNAP + 5, 1.1) - jolt)):
        pv, so = CB["limbs"][side], CB["strings"][side]
        key_tr(pv, f, rot=(rot, 0, 0))
        tip = tomb.BOW_AT + Matrix.Rotation(rot, 3, "X") @ Vector((tomb.TIP.x, sy * tomb.TIP.y, tomb.TIP.z))
        sway = 0.3 * math.sin(f * 0.5) * (1 - clamp((f - f0 - 4) / 24))
        d = (tomb.NUT - tip).normalized().lerp(Vector((sway, 0.02, -1)), ease(clamp((f - f0) / 6))).normalized()
        so.location, so.rotation_quaternion = tip, d.to_track_quat("X", "Z")
        so.keyframe_insert("location", frame=f)
        so.keyframe_insert("rotation_quaternion", frame=f)
bo = CB["bolt"]
bpy.context.scene.frame_set(C0)
b0 = bo.matrix_world.copy()
cbw = b0.translation.copy()
nose = (b0.to_3x3() @ Vector((1, 0, 0))).normalized()
for at, col, e1, e2, nm in ((Vector((0.5, -0.2, 0.42)), "#FFA468", 17, 2.5, "niche-warm"), (Vector((-0.1, 0.12, 0.36)), "#9DB4EC", 3, 4.5, "niche-cold")):  # so it is seen, from the front and from behind
    nl = kit.light("POINT", tomb.T(*(cbw + at)), col, e1, size=0.15, name=nm, shadow=False)
    for f, e in ((A0, 0), (C0 - 1, 0), (C0, e1), (c["crossbows"] - 12, e1), (c["crossbows"] - 2, e2), (DROP + 24, e2), (C1, 0)):
        energy_key(nl, f, e)
bo.parent, bo.rotation_mode = None, "QUATERNION"
q0, across = b0.to_quaternion(), nose.cross(Vector((0, 0, 1)))
BOLT_AT = Vector((-0.36, 1.5, 0.03))              # on the bricks, a hand from his boot
for f in range(C0, C1 + 1):
    u = clamp((f - DROP) / 7)                     # it slides forward and tips over the nose of the stock, drops, bounces, lies there
    p, q = cbw + nose * 0.3 * strike(u), Matrix.Rotation(-0.6 * strike(u), 3, across).to_quaternion() @ q0
    if f > DROP + 7:
        p = flight(f, DROP + 7, p, BOLT_AT, 12, hop=0.05)[0]
        q = q.slerp(Matrix.Rotation(math.radians(-38), 3, "Z").to_quaternion(), clamp((f - DROP - 7) / 12))
    bo.location, bo.rotation_quaternion = p, q
    bo.keyframe_insert("location", frame=f)
    bo.keyframe_insert("rotation_quaternion", frame=f)
chipm = kit.mat("tb-chip", "#8A7256", rough=0.95)
for k in range(9):  # splinters off the break
    r = random.Random(f"chip{k}")
    chip = ST.stones(f"chip{k}", 1, lambda i, R: Vector(), (0.02, 0.045), chipm, seed=f"chip{k}")
    a, b, f0 = cbw + nose * 0.1 + Vector((0, 0.1 * (r.random() - 0.5), 0)), Vector((-1.1 + 0.5 * r.random(), 0.7 + 0.9 * r.random(), 0.015)), SNAP + k % 4
    bake_by(chip, range(C0, C1 + 1), lambda f, a=a, b=b, f0=f0, k=k: (*flight(f, f0, a, b, 15, (0, 0, 0), (5, 3, k), hop=0.03), 1e-4 if f < f0 else 1.0))
for f, z in ((C0, 0.012), (STEP1, 0.012), (STEP1 + 3, -0.022)):  # the stone gives
    M["plate"].location.z = z
    M["plate"].keyframe_insert("location", index=2, frame=f)

# ------------------------------------------------------------------ dust where he lands, where the stone gives
for k in range(6):
    g = k * 1.05
    dust(f"dust-land{k}", (AT[0] + 0.28 * math.cos(g), AT[1] + 0.28 * math.sin(g), 0.03), LAND, 0.13, drift=(0.014 * math.cos(g), 0.014 * math.sin(g), 0.002), seed=40 + k)
for k in range(4):
    dust(f"dust-plate{k}", (tomb.PLATE[0] + 0.3 * (1 if k % 2 else -1), tomb.PLATE[1] + 0.2 * (1 if k > 1 else -1), 0.0), STEP1 + 1, 0.06, seed=60 + k, down=12)


# ------------------------------------------------------------------ the soldiers go over, the prop with them
def topple(o, loc, yaw, y_edge, angle):
    """o leans back by angle(f) degrees over the edge at y_edge behind its heels."""
    p = Vector((loc[0], y_edge, 0))
    for f in range(H0, H1 + 1):
        a = angle(f)
        if f > H0 and a == angle(f - 1) and a == angle(f + 1):
            continue
        R = Matrix.Rotation(math.radians(-a), 3, "X")
        key_tr(o, f, loc=p + R @ (Vector(loc) - p), rot=(R @ Matrix.Rotation(yaw, 3, "Z")).to_euler())


for r in range(4):  # one, the next, the next: each leans, meets the one behind, and they go down together
    f0, o = TIP0 + 13 * r, army[r, 2]
    lean = lambda f, f0=f0: kf([(f0, 0.0), (f0 + 5, 3.0), (f0 + 20, 36.0, strike), (f0 + 33, 70.0, strike), (f0 + 36, 67.0), (f0 + 39, 70.0)], f)
    if r < 2:
        topple(o.rig.ob, (0.0, 0.0, 0.0), 0.0, ROWS[r] + 0.1, lean)
    else:
        topple(o, tuple(o.location), o.rotation_euler.z, ROWS[r] + 0.1, lean)
KNOCK, pr = TIP0 + 17, M["post"]
foot = Vector((tomb.POST[0], tomb.POST[1], 0))
up_ = pr.location - foot
for f in [H0] + list(range(KNOCK - 1, KNOCK + 21)):
    a = kf([(KNOCK, 0.0), (KNOCK + 14, 24.0, strike), (KNOCK + 17, 22.5), (KNOCK + 20, 24.0)], f)
    R = Matrix.Rotation(math.radians(a), 3, Vector((-0.55, 0.83, 0)))
    slid = Vector((0.36, 0.04, 0)) * kf([(KNOCK, 0.0), (KNOCK + 9, 1.0, strike)], f)  # its foot is kicked out from under it
    key_tr(pr, f, loc=foot + slid + R @ up_, rot=R.to_euler())

# ------------------------------------------------------------------ and the roof
rr = random.Random("roof")
for k, (o, at, yaw, sx, r) in enumerate(M["loose"]):  # each half drops by its broken end first, and lies where it fell
    f0 = ROOF + int(9 * rr.random())
    end = Vector((at.x * (0.8 + 0.3 * rr.random()), at.y + 0.3 * (rr.random() - 0.4), r + 0.12 + 0.35 * rr.random()))
    tilt, turn_ = (0.25 + 0.3 * rr.random()) * (1 if sx < 0 else -1), 0.6 * (rr.random() - 0.5)

    def fall_log(f, at=at, yaw=yaw, f0=f0, end=end, tilt=tilt, turn_=turn_):
        sag = 0.05 * ease(clamp((f - ROOF + 12) / 8))
        u = clamp((f - f0) / 24)
        return flight(f, f0, at - Vector((0, 0, sag)), end, 24, hop=0.06)[0], (0, tilt * min(1.0, 1.6 * u), yaw + turn_ * u), 1.0
    bake_by(o, range(H0, H1 + 1), fall_log)
clodm = kit.mat("tb-clod", "#7A624A", rough=0.97, noise=0.4, bump=0.8, scale=3.0)
lump = lambda w, d, h: (lambda i, R: Vector((w * (R("x") - 0.5), d * (R("y") - 0.5), h * (R("z") - 0.5))))
for k in range(18):  # the earth over it, in lumps: first a trickle on his head, then all of it
    early = k < 4
    o = ST.stones(f"earth-fall{k}", 10 if early else 12, lump(0.5, 0.4, 1.1) if early else lump(1.1, 0.9, 1.0), (0.02, 0.05) if early else (0.07, 0.3), clodm if k % 3 else M["cover"], seed=f"earth{k}")
    f0 = (TIP0 + 34 + 5 * k) if early else ROOF - 1 + int(34 * ((k - 4) / 14) ** 1.3)
    x, y = (0.25 + 0.15 * (k % 2), 5.95) if early else ((rr.random() - 0.5) * 2.0, 4.75 + 1.2 * rr.random())
    a, b = Vector((x, y, tomb.TOP + 0.9)), Vector((x, y, 0.06 if early else 0.1 + 0.018 * k))

    def drop(f, a=a, b=b, f0=f0):
        p, r_ = flight(f, f0, a, b, 27, (0, 0, 0), (0.5, 0.3, 0.9))
        return p, r_, (1e-4,) * 3 if f < f0 - 1 else (1.0, 1.0, lerp(1.0, 0.3, clamp((f - f0 - 24) / 6)))
    bake_by(o, range(H0, H1 + 1), drop)
for k in range(5):  # some of it breaks on his own head and shoulders
    o = ST.stones(f"earth-head{k}", 1, lambda i, R: Vector(), (0.1, 0.2), clodm, seed=f"head{k}")
    f0, dx = ROOF - 12 + 5 * k, 0.05 * (k % 3 - 1)
    a, hit = Vector((0.27 + dx, 6.0 - 0.06 * k, tomb.TOP + 0.2)), Vector((0.27 + dx, 6.05 - 0.05 * k, 1.92))
    b = hit + Vector((0.5 * (1 if k % 2 else -1), -0.3, -1.85))
    bake_by(o, range(H0, H1 + 1), lambda f, a=a, b=b, hit=hit, f0=f0: (flight(f, f0, a, hit, 15)[0] if f < f0 + 15 else flight(f, f0 + 15, hit, b, 17)[0], (0.2 * 32 * clamp((f - f0) / 32), 0.1 * 32 * clamp((f - f0) / 32), 0), 1e-4 if f < f0 else 1.0))
for k in range(14):  # the dust of it: along the corridor, over him, at us; then it thins
    mid = k % 4 == 0  # most of it goes by on both sides of him: we never lose him in it for long
    at = ((rr.random() - 0.5) * 0.7 if mid else (1 if k % 2 else -1) * (0.55 + 0.7 * rr.random()), 4.6 + 1.3 * rr.random(), 0.35 + 0.5 * rr.random())
    dust(f"dust-roof{k}", at, ROOF + 16 + int(22 * rr.random()), 0.55, k=(0.7 if mid else 1.0) + 0.4 * rr.random(), up=14, hold=(4 if mid else 12) + int(8 * rr.random()), down=26 if mid else 40, drift=(0.002 * (rr.random() - 0.5), -0.012 - 0.03 * rr.random(), 0.006 + 0.006 * rr.random()), seed=80 + k)
for k in range(5):
    dust(f"dust-tip{k}", (0.35 + 0.35 * (k - 2), 7.6 + 0.9 * (k % 3), 0.15), TIP0 + 30 + 6 * k, 0.3, up=8, hold=12, down=24, drift=(0, 0, 0.006), seed=100 + k)

# ------------------------------------------------------------------ the camera
LOOK_UP = lambda z: (AT[0] + 0.12, AT[1], z + 1.12)
IN_POS = (0.12, 1.3, 0.34)
IN_A = c["nobody"] + 9
face_cam = lambda f: tuple(FACE + Vector((0.02, -0.95 + 0.0016 * (f - IN_A), 0.0)))
take_a = [
    F(A0, LAND + 12, IN_POS, lambda f: LOOK_UP(height(f)) if f <= LAND else tuple(Vector(LOOK_UP(0)) - Vector((0, 0, 0.22 * ease((f - LAND) / 8)))), 18, foc=lambda f: (AT[0], AT[1], height(f) + 1.4)),
    F(WALK1 - 6, TURN0 - 1, (-0.16, 0.3, 1.12), (0.36, 2.7, 1.5), 25, vel=(0.0045, 0.006, 0.001), lvel=(0.0004, 0, 0.0006), foc=(SPOT[0], SPOT[1] - 0.1, 1.6)),
    F(c["buried"] + 5, c["nobody"] - 3, (0.66, 0.28, 1.74), (0.14, 7.0, 1.36), 30, vel=(-0.002, 0.012, 0), via=(0.1, -0.15, 0.1), foc=(0.3, 6.4, 1.5)),
    F(IN_A, A1 + 2, face_cam, tuple(FACE), 44, foc=tuple(FACE)),
]
FIRE = {f: bone_world(dr, "hand.L", f) for f in range(DROP, C1 + 10)}
take_c = [
    F(C0, c["crossbows"] - 12, tuple(cbw + Vector((1.85, -1.0, 0.46))), tuple(cbw + Vector((-0.05, 0.0, 0.0))), 34, vel=(-0.012, 0.005, -0.002), foc=tuple(cbw + Vector((0.12, 0, 0)))),   # the crossbow in its niche, drawn
    F(c["crossbows"] - 2, STEP0 - 5, (-1.98, 0.56, 1.42), (-0.3, 1.78, 1.2), 22, vel=(0.0012, 0.001, 0), via=(0.15, -0.35, 0.2), foc=(-0.6, 1.5, 1.2)),   # over it: he walks into its line
    F(STEP0 + 3, STEP1 + 13, (-0.42, 0.72, 0.24), (0.06, 1.8, 0.1), 34, vel=(0, 0.002, 0), foc=(tomb.PLATE[0], tomb.PLATE[1], 0.1)),  # the stone gives
    F(TRIG - 6, DROP + 17, (-1.98, 0.62, 1.4), (-0.35, 1.62, 1.18), 22, vel=(0.0015, 0.001, 0), via=(0.1, -0.3, 0.2), foc=(-1.0, 1.1, 1.15)),  # over the bow, at him
    F(DROP + 27, GO + 4, (-0.32, 0.18, 1.3), (0.08, 1.95, 1.34), 29, vel=(0.0008, -0.002, 0), via=(0.1, -0.2, 0), foc=(CX, 1.85, 1.55)),
    F(C1 - 7, C1 + 2, lambda f: tuple(FIRE[f] + Vector((-0.2, -0.85, 0.06))), lambda f: tuple(FIRE[f]), 26, foc=lambda f: tuple(FIRE[f])),  # onto the flare in his hand; the hall opens behind the same flare
]
went = lambda f: clamp((f - BACK0) / (BACK1 - BACK0))
his_y = lambda f: lerp(P0[1], P1[1], went(f))
take_h = [
    F(H0 - 4, H0 + 13, lambda f: face_cam(A1), tuple(FACE), 44, foc=tuple(FACE)),
    F(H0 + 34, BACK1 - 2, lambda f: (0.5, his_y(f) - 2.75, 0.82), lambda f: (0.1, his_y(f) + 0.2, 0.96), 21, foc=lambda f: (lerp(P0[0], P1[0], went(f)), his_y(f), 1.5)),
    F(BUMP + 4, TIP0 + 36, (0.92, 3.85, 2.72), (0.22, 7.6, 0.92), 20, vel=(-0.002, -0.004, 0.001), foc=(P1[0], P1[1] + 0.4, 1.5)),  # from up under the roof: they go over behind him, one after another
    F(ROOF - 8, RUN1 - 2, (0.05, 2.5, 0.72), lambda f: (0.2, 5.3, kf([(ROOF - 8, 2.3), (ROOF + 8, 2.0), (RUN1, 1.4)], f)), 21, vel=(0, -0.012, 0.002), foc=(0.2, 5.4, 1.6)),
    F(RUN1 + 14, LEAVE - 2, (0.34, 0.42, 1.12), lambda f: (0.12, 3.0, kf([(RUN1, 1.2), (COUGH[0], 1.02), (SHOW, 1.02), (SHOW + 12, 1.2)], f)), 28, vel=(-0.0008, 0.0022, 0.0004), foc=(FREE[0], FREE[1], 1.3)),
    F(GRAB + 5, H1 + 2, IN_POS, lambda f: LOOK_UP(climb_z(f)), 18, foc=lambda f: (AT[0], AT[1], climb_z(f) + 1.4)),
]
Whip(S["cam"], [take_a, take_c, take_h], fstop=4.0, shakes=[(LAND, 1.0), (TIP0 + 33, 0.7), (ROOF + 22, 1.4), (ROOF + 30, 1.0)]).bake(S["spans"])


def watch(f):
    """Drake, where the picture is about him."""
    if any(p["b"] < f < q["a"] for t in (take_a, take_c, take_h) for p, q in zip(t, t[1:])):
        return None
    if f < c["buried"] or c["account"] + 40 < f < STEP0 - 6 or TRIG - 4 < f < GO + 4 or f > H0 + 34:
        r = drake_pose(f)["root"]
        return Vector((r[0], r[1], r[2] + 1.25))


S["watch"] = watch
print("TOMB a", LET, LAND, UP0, WALK0, WALK1, TURN0, "| c", STEP0, STEP1, TRIG, SNAP, DROP, GO, "| h", BACK0, BUMP, TIP0, KNOCK, ROOF, RUN1, EMERGE0, COUGH, SHOW, LEAVE, GRAB)
