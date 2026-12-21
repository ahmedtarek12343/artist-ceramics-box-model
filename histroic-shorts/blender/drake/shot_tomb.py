# The tomb, takes a, c and h (run by build.py). See shots.py for what each line of the voice shows; what Drake does is in
# act_tomb.py, and everything round him moves here by the same marks: the crossbow, the bolts, the soldiers, the roof, the
# camera.
import math, os, random, sys
import bpy
from mathutils import Matrix, Quaternion, Vector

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

# ------------------------------------------------------------------ the soldiers: a file and a half on each side of a way through
ROWS = [6.6 + 1.5 * k for k in range(7)]
army = []                                         # (statue or copy, x, y)
for r, y in enumerate(ROWS):
    for sx in (-1, 1):
        for q, (x, yy) in enumerate(((0.84 * sx, y), (1.25 * sx, y + 0.75))):
            k = FACE_K if (r, sx, q) == (0, 1, 0) else (r * 3 + (sx > 0) * 5 + q * 2 + 1) % 8
            o = statue(k, (x, yy), 0.0, name=f"clay{q}{'L' if sx > 0 else 'R'}") if r == 0 else statue_copy(k, (x, yy), 2 * math.sin(r + sx), name=f"copy{r}{sx}{q}")
            if (r, sx, q) == (0, 1, 0):
                front = o
            army.append((o, x, yy))
FACE = face_of(front, A0)

for a, b in ((A0, A1), (C0, C1), (H0, H1)):
    Animator(dr).bake(a, b, drake_pose, drake_face)
REACH = 1.84  # how high over his feet his fist holds a rope
contacts([(dr, "", "R", [(ROPE0 - 1, 0.0), (ROPE0, 1.0), (LET - 1, 1.0), (LET + 3, 0.0)], lambda f: (RX, RY, height(f) + REACH), 0.02)], range(ROPE0 - 2, LET + 5), "ROPE down")

# ------------------------------------------------------------------ the crossbow
CB, ARM, SH = M["crossbow"], M["arm"], M["shutter"]
OUT_AT = Vector((-0.74, 1.20, 1.55))              # where the arm holds it: its bolt an arm's length from his face
LEVEL = Quaternion((1, 0, 0, 0))
HEADS = {f: bone_world(dr, "head", f, 0.45) for f in list(range(CLICK - 12, ROPE0 + 1)) + list(range(NOW, DROP + 2))}
head = lambda f: HEADS[min(max(f, CLICK - 12), ROPE0 - 1)] if f < C0 - 60 else HEADS[min(max(f, NOW), DROP + 1)]
aim = lambda at, to: (Vector(to) - at).normalized().to_track_quat("X", "Z")
SIDE = Vector((0.62, -0.78, 0.0))                 # the way he pushes it
FLOOR_BOW = Vector((-0.92, 1.22, 0.06))


def bow(f):
    """Where the crossbow is: (its middle, which way it points)."""
    if f < ROPE0:
        at = Vector(kf([(BOW0, tuple(tomb.BOW_IN)), (BOW0 + 9, (-1.22, 0.86, 1.33)), (BOW1, tuple(OUT_AT)), (BOW1 + 4, tuple(OUT_AT + Vector((-0.03, -0.01, 0)))), (BOW1 + 8, tuple(OUT_AT))], f))
        lag = 7
        push = kf([(PUSH0, 0.0), (PUSH1, 0.5), (SNAPB, 0.48), (SNAPB + 3, 0.0, strike), (SNAPB + 5, -0.05), (SNAPB + 7, 0.0)], f)
        seek = 0.32 * math.sin((f - BOW1) * 0.42) * (1 - ease(clamp((f - CLICK + 3) / 3)))  # it hunts for him, then locks on
        q = aim(at, head(f - lag) + SIDE * (push + seek))
        w = ease(clamp((f - BOW0 - 8) / (BOW1 - BOW0 - 8)))
        kick = 0.05 * pulse(f, CLICK, 1, 0, 5)
        return at - (q @ Vector((1, 0, 0))) * kick, LEVEL.slerp(q, w)
    if f < NOW:
        return tomb.BOW_IN.copy(), LEVEL.copy()
    q = aim(OUT_AT, head(NOW) + Vector((0, 0, 0.02)))
    if f <= DROP:  # it jerks back as if it had fired, and trembles, more and more
        jam = (q @ Vector((1, 0, 0))) * 0.07 * pulse(f, JAM, 1, 0, 6)
        t = 0.012 * clamp((f - NOW - 8) / 20) * (1 - 0.6 * clamp((f - SNAP - 6) / 10))
        return OUT_AT - jam + Vector((0, 0, 0.35 * t * math.sin(f * 2.3) - 0.03 * ease(clamp((f - SNAP) / 5)))), q @ Quaternion((0, 0, 1), t * math.sin(f * 1.9)) @ Quaternion((0, 1, 0), 0.10 * ease(clamp((f - SNAP) / 5)))
    p = flight(f, DROP, OUT_AT, FLOOR_BOW, 16, hop=0.05)[0]
    lie = Quaternion((0, 0, 1), math.radians(68)) @ Quaternion((1, 0, 0), math.radians(84))
    return p, q.slerp(lie, clamp((f - DROP) / 16) ** 0.8)


def arm_at(f):
    if f <= DROP or f < NOW:
        return bow(f)[0]
    return OUT_AT + Vector((0, 0, 0.035 * math.exp(-(f - DROP) / 7) * math.sin((f - DROP) * 0.9)))  # rid of the weight, it nods


B_FR = range(A0, C1 + 1)
bake_q(CB["root"], B_FR, lambda f: (*bow(f), 1.0), jumps=(ROPE0, NOW))
bake_q(ARM, B_FR, lambda f: (arm_at(f), LEVEL, 1.0), jumps=(ROPE0, NOW))
UP_, DN_ = tomb.SHUT_Z, 0.325


def slab(f):
    if ROPE0 <= f < NOW or f < SHUT:
        return Vector((-1.465, 0.85, UP_)), LEVEL, 1.0
    z = kf([(SHUT, UP_), (SHUT + 7, DN_, strike), (SHUT + 9, DN_ + 0.03), (SHUT + 12, DN_)], f) if f < ROPE0 else DN_
    return Vector((-1.465 + 0.03 * (UP_ - z), 0.85, z)), Quaternion((0, 1, 0), -0.05 * (UP_ - z)), 1.0


bake_q(SH, B_FR, slab, jumps=(ROPE0, NOW))
hang_to = lambda f, f0, to, n=9: to * (0.0 if f <= f0 else strike((f - f0) / n) if f < f0 + n else 1 + 0.22 * math.exp(-(f - f0 - n) / 5) * math.sin((f - f0 - n) * 0.75))
SNAP2 = DROP - 3
for f in B_FR:
    old = f >= NOW
    jolt = (0.05 * pulse(f, CLICK, 1, 1, 3) + (0.014 * math.sin(f * 2.1) * clamp((f - NOW - 12) / 24) + 0.22 * pulse(f, JAM, 1, 0, 6) if old else 0.0))
    for side, sy, f0, rot in (("a", 1, SNAP2, -hang_to(f, SNAP2, 1.1) + jolt), ("b", -1, SNAP, hang_to(f, SNAP, 1.35) - jolt)):
        pv, so = CB["limbs"][side], CB["strings"][side]
        if not old:
            rot = -sy * jolt
        key_tr(pv, f, rot=(rot, 0, 0))
        tip = tomb.BOW_AT + Matrix.Rotation(rot, 3, "X") @ Vector((tomb.TIP.x, sy * tomb.TIP.y, tomb.TIP.z))
        sway_ = 0.3 * math.sin(f * 0.5) * (1 - clamp((f - f0 - 4) / 24)) if old else 0.0
        d = (tomb.NUT - tip).normalized().lerp(Vector((sway_, 0.02, -1)), ease(clamp((f - f0) / 6)) if old else 0.0).normalized()
        so.location, so.rotation_quaternion = tip, d.to_track_quat("X", "Z")
        so.keyframe_insert("location", frame=f)
        so.keyframe_insert("rotation_quaternion", frame=f)

# the bolt in it: it rides the bow, and when that falls it drops out and rolls to his boot
bo = CB["bolt"]
bo.parent = None
on_bow = lambda f: (bow(f)[0] + bow(f)[1] @ Vector((0.18, 0, 0.052)), bow(f)[1])
BOLT1, BOLT2 = Vector((-0.5, 1.42, 0.028)), Vector((-0.2, 1.44, 0.028))


def loose_b(f):
    if f <= DROP:
        return (*on_bow(f), 1.0)
    p, q = on_bow(DROP)
    t = f - DROP
    lie = Quaternion((0, 0, 1), math.radians(76))
    if t <= 18:
        return flight(t, 0, p, BOLT1, 18)[0], q.slerp(lie, clamp(t / 18)), 1.0
    u = 1 - (1 - clamp((t - 18) / 20)) ** 2
    r = (BOLT2 - BOLT1).length * u / 0.028  # it rolls
    return BOLT1.lerp(BOLT2, u) + Vector((0, 0, 0.03 * abs(math.sin(math.pi * clamp((t - 18) / 6))) * (t < 24))), lie @ Quaternion((1, 0, 0), r), 1.0


bake_q(bo, B_FR, loose_b, jumps=(ROPE0, NOW))
tipside = lambda f: on_bow(f)[0] + on_bow(f)[1] @ Vector((0.24, 0, 0)) - SIDE * 0.024
fingertip = lambda: dr.rig.ob.matrix_world @ dr.rig.ob.pose.bones["f0b.R"].tail
contacts([(dr, "", "R", [(PUSH0 - 5, 0.0), (PUSH0, 1.0), (SNAPB, 1.0), (SNAPB + 2, 0.0)], tipside, 0.0, fingertip)], range(PUSH0 - 6, SNAPB + 4), "FINGER on the bolt")
contacts([(dr, "", "R", [(SNAP - 11, 0.0), (SNAP - 3, 1.0), (SNAP, 1.0), (SNAP + 4, 0.0)], tipside, 0.0, fingertip)], range(SNAP - 12, SNAP + 5), "POKE")

shoulder = lambda f: dr.rig.ob.matrix_world @ dr.rig.ob.pose.bones["upperarm.L"].head + Vector((0.04 + 0.11 * (pulse(f, GRIN + 12, 3, 0, 3) + pulse(f, GRIN + 19, 3, 0, 3)), -0.14, 0.11))  # (he flicks the dust off it, twice)
contacts([(dr, "", "R", [(GRIN + 1, 0.0), (GRIN + 9, 1.0), (GRIN + 21, 1.0), (GRIN + 28, 0.0)], shoulder, 0.03)], range(GRIN, GRIN + 30), "SHOULDER")
wood_chip = kit.mat("tb-chip", "#8A7256", rough=0.95)
R0 = random.Random("chips")
for k in range(26):  # crumbs of rotten wood: a trickle, then the break, then the rest
    f0 = c["dug"] - 12 + 4 * k if k < 9 else SNAP + k % 3 if k < 17 else DROP + k % 4
    chip = ST.stones(f"chip{k}", 1, lambda i, R: Vector(), (0.016, 0.03) if k < 9 else (0.03, 0.065), wood_chip, seed=f"chip{k}")
    a = OUT_AT + Vector((0.12 + 0.2 * (R0.random() - 0.5), 0.12 + 0.7 * (R0.random() - 0.4), 0.0))
    b = Vector((a.x + (0.1 if k < 9 else 0.6) * (R0.random() - 0.5), a.y + (0.1 if k < 9 else 0.5) * (R0.random() - 0.5), 0.015))
    bake_by(chip, range(C0, C1 + 1), lambda f, a=a, b=b, f0=f0, k=k: (*flight(f, f0, a, b, 17, (0, 0, 0), (5, 3, k), hop=0.03), 1e-4 if f < f0 else 1.0))
for f, z in ((A0, 0.012), (2, 0.012), (5, -0.022)):  # the stone gives
    M["plate"].location.z = z
    M["plate"].keyframe_insert("location", index=2, frame=f)

# ------------------------------------------------------------------ the old story: doors in the walls, and what flies out of them
dark = kit.mat("tb-port", "#1C1610", rough=0.95)
VIS = (PORTS, NOW)
him = VW[1]
AROUND = [(0.25, 1.60), (-0.52, 1.70), (0.47, 1.06), (-0.47, 1.06), (0.05, 0.40), (0.02, 1.93)]
FLY = [(Vector((-1.5, 2.2, 1.44)), Vector((1.5, 3.2, 1.38)), SHOTS_[0] - 1), (Vector((1.5, 2.2, 0.56)), Vector((-1.5, 3.25, 0.50)), SHOTS_[1] - 1)]
FLY += [(Vector((1.5, him + 0.5 * y + (0.6 if k % 2 else -0.3), z + 0.06)), Vector((-1.5, him + y, z)), THUNK[k] - 4) for k, (y, z) in enumerate(AROUND)]
doors = [p for p, *_ in FLY] + [Vector((sx * 1.5, y, z)) for sx, y, z in ((-1, 1.5, 1.7), (-1, 3.9, 1.55), (-1, 5.0, 1.2), (1, 4.3, 1.5), (1, 5.3, 1.1), (-1, 4.4, 0.75))]
for k, p in enumerate(doors):
    e = bpy.data.objects.new(f"port{k}", None)
    kit._link(e, None)
    sx = 1 if p.x > 0 else -1
    for sy, sz, w, h in ((0, 0.15, 0.36, 0.06), (0, -0.15, 0.36, 0.06), (0.15, 0, 0.06, 0.24), (-0.15, 0, 0.06, 0.24)):
        ST.bx(0, sy, sz, 0.08, w, h, M["wood"], bevel=0.01, name="port-frame", parent=e)
    ST.bx(sx * 0.02, 0, 0, 0.05, 0.25, 0.25, dark, bevel=0, name="port-hole", parent=e)
    kit.cyl(tomb.T(-sx * 0.06, 0, 0), 0.03, 0.12, M["bronze"], rot=(0, 0, sx * math.pi / 2), parent=e, seg=8, r2=0.004, name="port-nose")
    f0 = PORTS + (k * 5) % 9
    out_ = lambda f, f0=f0: kf([(f0, 0.0), (f0 + 3, 1.0, strike), (f0 + 5, 0.92), (f0 + 7, 1.0)], f)
    bake_by(e, range(VIS[0] - 1, VIS[1] + 1), lambda f, p=p, sx=sx, out_=out_: (p + Vector((sx * 0.14 * (1 - out_(f)), 0, 0)), (0, 0, 0), 1e-4 if f >= VIS[1] or out_(f) <= 0 else 1.0))
    dust(f"dust-port{k}", p - Vector((sx * 0.08, 0, 0.1)), f0 + 1, 0.05, k=1.0, up=4, hold=3, down=9, drift=(-sx * 0.006, 0, -0.004), seed=500 + k)
for k, (p0, p1, f0) in enumerate(FLY):
    b = tomb.loose_bolt(M, f"fly{k}")
    d = (p1 - p0).normalized()
    q, hit = d.to_track_quat("X", "Z"), p1 - d * 0.24
    n = 4 if k < 2 else 4

    def fly(f, p0=p0, hit=hit, f0=f0, q=q, k=k, n=n):
        if not f0 <= f < VIS[1]:
            return p0, q, 1e-4
        t = f - f0
        w = 0.11 * math.exp(-(t - n) / 4) * math.sin((t - n) * 2.4) if t > n else 0.0  # it sticks there humming
        return p0.lerp(hit, clamp(t / n)), q @ Quaternion((0, 1, 0), w), 1.0
    bake_q(b, range(VIS[0], VIS[1] + 1), fly, jumps=(f0, VIS[1]))
    dust(f"dust-hit{k}", p1 - d * 0.03, f0 + n, 0.045, up=3, hold=2, down=9, drift=(-0.008 * d.x, 0, -0.003), seed=540 + k)
for k, y in enumerate((0.6, 4.4, 8.6)):  # the lamps of the old story
    lt = kit.light("POINT", tomb.T(0.35 * (-1) ** k, y, 2.75), "#FFB05A", 0, size=0.25, name=f"old-lamp{k}", shadow=k == 0)
    for f, e in ((C0 - 1, 0), (C0, 170), (NOW - 1, 170), (NOW, 0)):
        energy_key(lt, f, e)

# ------------------------------------------------------------------ the flare, and what it throws on things
for f, e in ((A0, 85), (SHOWN - 8, 85), (SHOWN, 420), (A1, 420), (C0, 90), (RUN0, 90), (RUN0 + 6, 130), (H0, 200), (HSTAND, 90)):
    energy_key(FL["light"], f, e)
on_army = kit.light("POINT", tomb.T(-0.3, 5.1, 2.1), FLARE, 0, size=0.35, name="flare-on-army", shadow=False)
for f, e in ((SHOWN - 8, 4), (SHOWN, 80), (A1, 80), (C0, 10), (H0, 80), (HRUN + 8, 40)):
    energy_key(on_army, f, e)
bounce = kit.light("POINT", tomb.T(0.5, 0.9, 0.5), "#FF9C6C", 18, size=0.6, name="flare-bounce", shadow=False)
fill = kit.light("POINT", tomb.T(0.45, 0.2, 1.9), "#FFC7A0", 0, size=0.5, name="run-fill", shadow=False)  # goes ahead of him when he runs
for f in list(range(RUN0, C1 + 1)) + list(range(H0, H1 + 1)):
    y = c_y(f) + 1.7 if f < H0 - 60 else (h_y(f) if f < STOPS else H_Y1) - 1.9
    fill.location = (0.5, y, 1.85)
    fill.keyframe_insert("location", frame=f)
for f, e in ((A0, 14), (RUN0 - 1, 14), (RUN0 + 6, 42), (C1, 42), (H0, 42), (H1, 34)):
    energy_key(fill, f, e)
for at, col, e1, nm in ((Vector((0.55, -0.35, 0.5)), "#FFB07A", 11, "bow-warm"), (Vector((-0.5, -0.45, 0.45)), "#9DB4EC", 4, "bow-cold")):
    nl = kit.light("POINT", tomb.T(*(OUT_AT + at)), col, e1, size=0.12, name=nm, shadow=False)
    for f, e in ((A0, 0), (BOW0, 0), (BOW1, e1), (ROPE0 - 6, e1), (ROPE0 + 2, 0), (NOW - 1, 0), (NOW, e1), (DROP + 24, e1), (GO, 0)):
        energy_key(nl, f, e)
nl = kit.light("POINT", tomb.T(*(OUT_AT + Vector((0.55, -0.75, 0.40)))), "#FFC890", 0, size=0.2, name="bow-out", shadow=False)  # as it comes out of the wall: the hook must read at once
for f, e in ((A0, 6), (SHUT, 14), (BOW0 + 4, 46), (CLICK + 8, 46), (CLICK + 16, 0)):
    energy_key(nl, f, e)

# ------------------------------------------------------------------ dust and earth
for k in range(5):
    dust(f"dust-plate{k}", (tomb.PLATE[0] + 0.3 * math.cos(k * 1.25), tomb.PLATE[1] + 0.24 * math.sin(k * 1.25), 0.01), 3, 0.075, seed=60 + k, up=4, hold=5, down=16, drift=(0.006 * math.cos(k * 1.25), 0.006 * math.sin(k * 1.25), 0.003))
for k in range(6):
    dust(f"dust-slab{k}", (-1.38, 0.4 + 0.18 * k, 0.05), SHUT + 6, 0.12, seed=70 + k, up=4, hold=6, down=18, drift=(0.012, 0.004 * (k - 2.5), 0.003))
for k in range(4):
    dust(f"dust-niche{k}", (-1.4, 0.55 + 0.2 * k, 1.05), SHUT + 4, 0.09, seed=80 + k, up=4, hold=5, down=16, drift=(0.01, 0, -0.004))
for k in range(6):
    g = k * 1.05
    dust(f"dust-land{k}", (DOWN_AT[0] + 0.3 * math.cos(g), DOWN_AT[1] + 0.3 * math.sin(g), 0.03), LAND, 0.14, drift=(0.014 * math.cos(g), 0.014 * math.sin(g), 0.002), seed=40 + k)
for k in range(5):
    dust(f"dust-bow{k}", (-0.92 + 0.16 * k, 1.2 + 0.1 * (k % 2), 0.04), DROP + 15, 0.09, seed=90 + k, up=4, hold=5, down=16, drift=(0.006 * (k - 2), -0.004, 0.003))
clodm = kit.mat("tb-clod", "#7A624A", rough=0.97, noise=0.4, bump=0.8, scale=3.0)
rr = random.Random("roof")
lump = lambda w, d, h: (lambda i, R: Vector((w * (R("x") - 0.5), d * (R("y") - 0.5), h * (R("z") - 0.5))))
for k in range(16):  # what comes down with him: he breaks in, he does not climb in
    a_, d_ = rr.random() * 6.28, 0.35 + 0.5 * rr.random()
    a = Vector((AT[0] + 0.45 + 0.8 * d_ * math.cos(a_), 3.45 + 0.8 * d_ * math.sin(a_), 3.9 + 0.8 * rr.random()))
    b = Vector((a.x + 0.3 * (rr.random() - 0.3), a.y - 0.4 * rr.random(), 0.05))
    b.x = 0.5 + 0.5 * abs(b.x - 0.1)  # (out of his way: he walks here later)
    if (Vector((a.x, a.y)) - Vector(AT)).length < 0.5:
        continue
    o = ST.stones(f"earth-in{k}", 1, lambda i, R: Vector(), (0.07, 0.24), clodm, seed=f"in{k}")
    f0 = ROPE0 - 4 + int(20 * rr.random())
    bake_by(o, range(ROPE0 - 5, A1 + 1), lambda f, a=a, b=b, f0=f0, k=k: (*flight(f, f0, a, b, 26, (0, 0, 0), (3, 2, k), hop=0.05), 1e-4 if f < f0 else 1.0))
for k in range(7):
    dust(f"dust-in{k}", (-0.1 + 0.9 * (rr.random() - 0.4), 3.5 + 0.8 * (rr.random() - 0.5), 3.3), ROPE0 - 3 + 2 * k, 0.26, seed=110 + k, up=6, hold=10, down=24, drift=(0, -0.004, -0.045))

# ------------------------------------------------------------------ the roof comes down behind him, the soldiers with it
passed = lambda y: next((f for f in range(HRUN, H1) if h_y(f) <= y), STOPS + 3) if y < H_Y0 else HRUN - int((y - H_Y0) / HV)


def topple(o, loc, yaw, y_edge, angle):
    """o leans forward by angle(f) degrees over the edge at y_edge before its toes."""
    p = Vector((loc[0], y_edge, 0))
    for f in range(H0, H1 + 1):
        a = angle(f)
        if f > H0 and a == angle(f - 1) and a == angle(f + 1):
            continue
        R = Matrix.Rotation(math.radians(a), 3, "X")
        key_tr(o, f, loc=p + R @ (Vector(loc) - p), rot=(R @ Matrix.Rotation(yaw, 3, "Z")).to_euler())


for o, x, y in army:
    f0 = passed(y - 0.5)
    end = 84.0 if y < 8 else 66.0
    shake = lambda f, f0=f0, y=y: 0.7 * math.sin(f * 2.2 + y) * clamp((f - H0 - 5) / 8) * (f < f0)
    lean = lambda f, f0=f0, end=end, shake=shake: shake(f) + kf([(f0, 0.0), (f0 + 6, 5.0), (f0 + 22, end, strike), (f0 + 25, end - 4), (f0 + 28, end)], f)
    real = hasattr(o, "rig")
    topple(o.rig.ob if real else o, (0.0, 0.0, 0.0) if real else tuple(o.location), 0.0 if real else o.rotation_euler.z, y - 0.1, lean)
    dust(f"dust-tip{y:.1f}{x:.1f}", (x, y - 1.6, 0.1), f0 + 21, 0.22, up=5, hold=8, down=22, drift=(0, -0.012, 0.004), seed=int(100 + 10 * y + x))
for k, (o, at, yaw, sx, r) in enumerate(M["loose"]):  # each half drops by its broken end first, and lies where it fell
    f0 = passed(at.y - 1.0) + int(5 * rr.random())
    end = Vector((at.x * (0.8 + 0.3 * rr.random()), at.y + 0.3 * (rr.random() - 0.4), r + 0.12 + 0.35 * rr.random()))
    tilt, turn_ = (0.25 + 0.3 * rr.random()) * (1 if sx < 0 else -1), 0.6 * (rr.random() - 0.5)

    def fall_log(f, at=at, yaw=yaw, f0=f0, end=end, tilt=tilt, turn_=turn_):
        sag = 0.06 * ease(clamp((f - f0 + 8) / 8))
        u = clamp((f - f0) / 22)
        return flight(f, f0, at - Vector((0, 0, sag)), end, 22, hop=0.06)[0], (0, tilt * min(1.0, 1.6 * u), yaw + turn_ * u), 1.0
    bake_by(o, range(H0, H1 + 1), fall_log)
for k in range(30):  # the earth over it, in lumps, just behind his back
    y = 4.9 + 8.6 * (k + rr.random()) / 30
    o = ST.stones(f"earth-fall{k}", 9, lump(1.0, 0.8, 0.9), (0.08, 0.34), clodm if k % 3 else M["cover"], seed=f"earth{k}")
    f0 = passed(y - 1.0) + 2 + int(6 * rr.random())
    x = (rr.random() - 0.5) * 1.9
    a, b = Vector((x, y, tomb.TOP + 1.0)), Vector((x, y, 0.12))

    def drop(f, a=a, b=b, f0=f0):
        p, r_ = flight(f, f0, a, b, 24, (0, 0, 0), (0.5, 0.3, 0.9))
        return p, r_, (1e-4,) * 3 if f < f0 - 1 else (1.0, 1.0, lerp(1.0, 0.45, clamp((f - f0 - 21) / 6)))
    bake_by(o, range(H0, H1 + 1), drop)
for k in range(26):  # its dust, rolling after him
    y = 4.6 + 8.6 * k / 26
    f0 = passed(y - 1.0) + 16 + int(6 * rr.random())
    mid = k % 3 == 0
    dust(f"dust-roof{k}", ((rr.random() - 0.5) * 0.8 if mid else (1 if k % 2 else -1) * (0.5 + 0.6 * rr.random()), y, 0.4 + 0.6 * rr.random()), f0, 0.5, k=0.8 + 0.5 * rr.random(), up=9, hold=26, down=40,
         drift=(0.002 * (rr.random() - 0.5), -0.009, 0.006 + 0.006 * rr.random()), seed=600 + k)
# the front one, up close: earth trickles on its head first
for k in range(9):
    o = ST.stones(f"earth-face{k}", 1, lambda i, R: Vector(), (0.018, 0.045), clodm, seed=f"fc{k}")
    f0 = H0 + 2 + 2 * k
    a, hit = FACE + Vector((0.12 * (rr.random() - 0.5), 0.06, 0.9)), FACE + Vector((0.14 * (rr.random() - 0.5), 0.0, 0.13))
    b = hit + Vector((0.2 * (rr.random() - 0.5), -0.2, -1.5))
    bake_by(o, range(H0, H1 + 1), lambda f, a=a, b=b, hit=hit, f0=f0: (flight(f, f0, a, hit, 9)[0] if f < f0 + 9 else flight(f, f0 + 9, hit, b, 16)[0], (0.3 * (f - f0), 0.2 * (f - f0), 0), 1e-4 if f < f0 or f > f0 + 24 else 1.0))
# and then on him: one small one, a breath, all the rest
TOPH = Vector((SPOT_H[0], H_Y1 - 0.05, 1.91))
o = ST.stones("earth-tock", 1, lambda i, R: Vector(), (0.075, 0.08), clodm, seed="tock")
bake_by(o, range(H0, H1 + 1), lambda f: (flight(f, PEBBLE - 14, TOPH + Vector((0, 0.05, 2.3)), TOPH, 14)[0] if f < PEBBLE else flight(f, PEBBLE, TOPH, Vector((0.62, 3.1, 0.04)), 20, hop=0.12)[0], (0.4 * (f - PEBBLE), 0.2 * f, 0), 1e-4 if f < PEBBLE - 14 else 1.0))
for k in range(22):
    a_, d_ = rr.random() * 6.28, rr.random() ** 0.6
    near = d_ < 0.45  # these hit him on the head and go off it to the side; the big ones come down all round him
    x, y = SPOT_H[0] + (0.62 + 0.42 * d_) * math.cos(a_), H_Y1 + 0.05 + (0.60 + 0.36 * d_) * math.sin(a_) - (0.4 if math.sin(a_) < 0 else 0.0)  # (in front: past his head, he is bent over)
    o = ST.stones(f"earth-on{k}", 3 if near else 5, lump(0.18, 0.18, 0.12) if near else lump(0.5, 0.45, 0.5), (0.05, 0.13) if near else (0.08, 0.36), clodm if k % 3 else M["cover"], seed=f"on{k}")
    f0 = BURY - 17 + int(22 * (k / 22) ** 1.2)
    hit = bone_world(dr, "head", f0 + 16) + Vector((0.09 * math.cos(a_), 0.09 * math.sin(a_), 0.30))
    a, b = Vector((hit.x if near else x, hit.y if near else y, tomb.TOP + 1.5)), Vector((x, y, 0.08 if near else 0.15 + 0.03 * k))
    bake_by(o, range(H0, H1 + 1), lambda f, a=a, b=b, hit=hit, f0=f0, near=near: ((flight(f, f0, a, hit, 16)[0] if f < f0 + 16 else flight(f, f0 + 16, hit, b, 14)[0]) if near else flight(f, f0, a, b, 24)[0], (0.03 * (f - f0), 0.02 * (f - f0), 0) if f0 < f < f0 + 28 else (0.0, 0.0, 0.0) if f <= f0 else (0.84, 0.56, 0), 1e-4 if f < f0 else 1.0))
for k in range(20):  # and the cloud it makes, until there is nothing else
    near = k > 8
    f0 = BURY + 12 + int(1.0 * k) + 6 * near
    at = (SPOT_H[0] + 0.9 * (rr.random() - 0.5), (2.2 if near else 3.3) + 0.6 * (rr.random() - 0.5), 0.55 + (1.5 if near else 1.0) * rr.random())
    dust(f"dust-over{k}", at, f0, 0.62 if near else 0.46, k=(1.0 if near else 0.55) + 0.4 * rr.random(), up=13, hold=40, down=20, drift=(0, -0.012, 0.004), seed=700 + k)

# ------------------------------------------------------------------ the camera
face_cam = tuple(FACE + Vector((0.02, -0.89, 0.0)))
OVER = (-1.24, 0.64, 1.98)
take_a = [
    F(A0 - 2, 12, (0.02, 0.80, 0.09), (0.08, 1.9, 0.72), 16, vel=(0.0, 0.002, 0.0015), foc=(0.05, 1.7, 0.9)),                    # his boot on it, and him
    F(24, CLICK + 6, (1.10, -0.80, 1.42), (-0.36, 1.42, 1.16), 18, vel=(-0.0016, 0.0034, 0), foc=(-0.2, 1.7, 1.4)),              # the wall opens; that comes out
    F(CLICK + 17, ROPE0 - 8, OVER, (0.02, 1.94, 1.36), 27, vel=(0.0012, 0.0016, -0.0012), via=(0.35, -0.35, 0.2), foc=(0.1, 1.9, 1.6)),  # over it, at him
    F(ROPE0 + 6, LAND + 7, (0.15, 1.25, 0.42), lambda f: (AT[0] + 0.16, AT[1], min(height(f), 2.9) + 1.0), 21, foc=lambda f: (AT[0], AT[1], height(f) + 1.4)),
    F(SHOWN - 2, A1 - 5, lambda f: (0.80, 1.45 + 1.75 * ease((f - SHOWN + 6) / 26), 1.70), (0.22, 7.0, 1.22), 25, via=(0.25, 0, 0.1), foc=(0.4, 6.4, 1.5)),  # past him: the army
    F(A1 + 6, A1 + 8, (0.6, 1.9, 1.9), (0.3, 3.2, 12.0), 25),
]
FIRE = {f: bone_world(dr, "hand.L", f) for f in range(C0 - 2, C0 + 40)}
take_c = [
    F(C0 - 2, C0 + 8, lambda f: tuple(FIRE[max(f, C0)] + Vector((-0.2, -0.85, 0.06))), lambda f: tuple(FIRE[max(f, C0)]), 26),
    F(C0 + 22, SHOTS_[1] + 5, (1.05, 0.05, 1.36), (-0.22, 2.75, 1.08), 19, vel=(-0.0012, 0.0012, 0), foc=(VB[0], VB[1], 1.3)),
    F(WALL + 2, NOW - 4, (0.62, 1.42, 1.30), (-1.45, 2.56, 1.16), 21, vel=(-0.004, 0.002, 0), foc=(VW[0], VW[1], 1.4)),
    F(NOW + 6, c["dug"] + 8, OVER, (0.02, 1.94, 1.30), 27, vel=(0.0012, 0.0016, -0.0012), foc=(0.1, 1.9, 1.5)),
    F(c["dug"] + 19, SNAP + 13, (-0.18, -0.02, 1.70), (-0.33, 1.50, 1.42), 21, vel=(-0.0004, 0.0016, 0), foc=tuple(OUT_AT + Vector((0.12, 0.1, 0)))),   # the wood goes, right in front of his nose
    F(DROP - 12, GRIN - 12, (1.08, -0.66, 1.30), (-0.30, 1.50, 0.92), 18, vel=(-0.001, 0.003, -0.001), foc=(-0.1, 1.7, 1.2)),
    F(GRIN + 1, RUN0 + 2, (-0.08, 0.36, 1.46), (0.12, 1.95, 1.43), 27, vel=(0.0004, 0.0022, 0), foc=(0.1, 1.85, 1.6)),
    F(RUN0 + 12, C1 - 6, lambda f: (0.10, c_y(f) + 2.35, 1.12), lambda f: (0.02, c_y(f), 1.18), 20, via=(0.75, 0.0, 0.45), foc=lambda f: (0.02, c_y(f) + 0.1, 1.5), keep=True),
    F(C1 + 5, C1 + 6, (0.0, c_y(C1) + 3.2, 1.3), (-1.5, c_y(C1) + 3.3, 1.2), 20),
]
hy = lambda f: h_y(f) if f < STOPS else H_Y1
gap = lambda f: kf([(HRUN + 8, 5.0), (STOPS - 4, 2.75)], f)
take_h = [
    F(H0 - 2, H0 + 12, face_cam, tuple(FACE), 44, foc=tuple(FACE)),
    F(HRUN + 14, STOPS - 2, lambda f: (0.26, max(0.9, hy(f) - gap(f)), 1.02), lambda f: (0.04, hy(f) + 0.5, 1.22), 20, via=(-0.3, 0, 0.1), foc=lambda f: (0.05, hy(f), 1.5)),
    F(HSTAND + 1, H1 + 2, (0.10, 0.98, 1.30), (0.05, 3.7, 1.36), 26, vel=(0, 0.004, 0), foc=(0.05, H_Y1, 1.6)),
]
Whip(S["cam"], [take_a, take_c, take_h], fstop=4.5, shakes=[(4, 0.5), (SHUT + 7, 1.2), (CLICK, 0.6), (SNAPB + 2, 0.6), (LAND, 1.0), (DROP + 16, 0.7), (BURY + 4, 1.6), (BURY + 12, 1.2)] + [(t, 0.5) for t in THUNK[::2]] + [(f, 0.8) for f in range(HRUN + 14, STOPS, 9)]).bake(S["spans"])


def watch(f):
    """Drake, where the picture is about him."""
    if any(p["b"] < f < q["a"] for t in (take_a, take_c, take_h) for p, q in zip(t, t[1:])):
        return None
    if f < SHOWN - 2 or C0 + 22 < f < c["dug"] + 8 or DROP - 12 < f < C1 - 6 or HRUN + 14 < f < BURY + 8:
        r = drake_pose(f)["root"]
        return Vector((r[0], r[1], r[2] + 1.25))


S["watch"] = watch
print("TOMB a", SHUT, BOW0, BOW1, CLICK, PUSH0, PUSH1, SNAPB, ROPE0, LET, LAND, TURN0, SHOWN, "| c", PORTS, SHOTS_, THUNK, NOW, SNAP, DROP, GRIN, GO, RUN0, "| h", HRUN, STOPS, HSTAND, PEBBLE, UPLOOK, BURY)
