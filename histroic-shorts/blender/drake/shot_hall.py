# The great hall, takes d and f (run by build.py). See shots.py.
#   d  he comes out of the corridor onto the ledge and the land opens under him; he crouches at the edge and looks at the
#      silver; down along the great river.
#   f  he pulls his shirt up over his nose; the haze off the mercury drifts past it anyway; he pats it, pleased. Along the
#      ledge to the chest: he lifts the lid, the air goes in, and the lacquer curls up and comes away.
import math, os, random, sys
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE]
from dcommon import *
import hall

c = C
(D0, D1), (F0, F1) = SHOTS["d"][1:], SHOTS["f"][1:]
M = hall.build()
C3.RIM = ("#C4D8F2", (0.1, 0.9, 0.3), 0.55)  # the silver light of the hall, behind them
OUT = (30, 75, 0, 40, 0)
FLARE_L = {"L": "grip", "R": "relax"}
FLARE_O = {"L": "grip", "R": "open"}
dr = D.Drake()
FL = flare(dr)
mask, mk = hall.shirt_mask(dr)

# ================================================================== d: the land and its rivers
EDGE_AT = (0.6, 1.3)
WALK1 = c["mercury"] + 34
DOWN = c["mercury"] + 50                          # he goes down on one knee at the edge


def d_walk(f):
    w = walk(dr, [(D0 - 6, (0.5, -0.45)), (WALK1, EDGE_AT)], f, stride=0.46)
    P = {**w, **walk_body(w, amp=12, lean=4)}
    k = ease(clamp((f - WALK1 + 14) / 14))
    P.update(armseq([(D0, OUT), (WALK1 - 14, OUT), (WALK1 + 2, (112, 62, 0, 26, 0))], f, "L"))
    P.update(armseq([(WALK1 - 10, (6, 12, 0, 18, 0)), (WALK1 + 4, (10, 30, 0, 46, -10))], f, "R"))
    P["spine"] = (P["spine"][0] * (1 - k) - 5 * k, *P["spine"][1:])
    return look(hands(P, FLARE_L if f < WALK1 - 6 else FLARE_O), nod=kf([(D0 + 8, 0), (WALK1 - 6, 14), (WALK1 + 8, 14)], f), side=kf([(WALK1 - 8, 0), (WALK1 + 4, 26), (WALK1 + 12, 8)], f))


def crouch_edge(f):
    """One knee down at the kerb, leaning out over it, the flare held down toward the silver."""
    k = ease(clamp((f - DOWN) / 13))
    P = stand(dr, EDGE_AT, 180.0, wide=1.15, step=0.16 * k)
    P["hip_z"] = -0.42 * k
    P["spine"], P["chest"] = (30 * k, 0, 0), (12 * k, 0, 0)
    P.update(armseq([(DOWN, (112, 62, 0, 26, 0)), (DOWN + 14, (72, 46, 0, 10, 0))], f, "L"))
    P.update(armseq([(DOWN, (10, 30, 0, 46, -10)), (DOWN + 14, (44, 18, 0, 62, 0))], f, "R"))
    return look(hands(P, FLARE_L), nod=kf([(DOWN, 14), (DOWN + 14, 0), (DOWN + 30, 4), (DOWN + 40, -14)], f), side=kf([(DOWN + 14, 4), (DOWN + 24, -14), (DOWN + 34, -14), (DOWN + 42, 14)], f))


def pose_d(f):
    return acts(f, [(-99, d_walk, 0), (DOWN, crouch_edge, 6)])


# ================================================================== f: the shirt
SHIRT_AT = (0.35, 1.05)
HOOK = c["shirt"] - 17                            # his fingers in the collar
PULL0, PULL1 = c["shirt"] - 9, c["shirt"] + 5     # and up over his nose
OFF = PULL1 + 7
WISP = c["nothing"] - 4
PAT = c["better"] + 2
LEAVE = c["treasure"] - 16                        # he goes along the ledge (while the camera whips after him)
KN = (6.02, 1.0)                                  # where he kneels, at the chest's left end
KYAW = 62.0
KNEEL = c["treasure"] + 14
LID0, LID1 = c["air"] - 22, c["air"] - 3          # the lid
CURL = c["curls"] - 6                             # and the lacquer goes
rest_R = (8, 16, 0, 34, 0)
at_collar = dr.rig.empty("mask-collar", Vector((-0.045, dr.bone_pts("neck")[0].y - 0.215, dr.neck_z - 0.03 * dr.H)), "chest")
at_nose = dr.rig.empty("mask-nose", Vector((-0.078, -dr.head_r * 1.12 - 0.035, dr.head_z0 + dr.head_h * 0.2)), "head")
at_cheek = dr.rig.empty("mask-cheek", Vector((-0.13, -dr.head_r * 1.0 - 0.01, dr.head_z0 + dr.head_h * 0.06)), "head")
up_k = lambda f: ease(clamp((f - PULL0) / (PULL1 - PULL0)))


def f_stand(f):
    P = stand(dr, SHIRT_AT, 0.0, wide=1.05)
    P.update(arm("L", *OUT))
    P.update(armseq([(HOOK - 14, rest_R), (HOOK, (52, 6, 0, 118, 0)), (PULL0, (52, 6, 0, 118, 0)), (PULL1, (74, 10, 0, 118, 0)), (OFF, (74, 10, 0, 118, 0)), (OFF + 13, rest_R),
                     (PAT - 12, rest_R), (PAT, (72, 14, 0, 116, 0)), (PAT + 18, (72, 14, 0, 116, 0)), (PAT + 28, (40, 24, 0, 96, 0))], f, "R"))
    j = up_k(f) * (1 - ease(clamp((f - PULL1) / 9)))   # his chin goes up as he pulls, and down onto it after
    P["spine"], P["chest"] = (kf([(PAT, 0), (PAT + 10, -5)], f), 0, 0), (-4 * j, 0, 0)
    look(P, nod=kf([(HOOK - 12, 0), (HOOK - 2, 13), (PULL0, 11), (PULL1, -11), (PULL1 + 9, 5), (WISP - 4, 0), (PAT - 6, 0), (PAT + 5, 9), (PAT + 11, -3), (PAT + 17, 7), (PAT + 25, -5)], f),
         side=kf([(F0 + 6, 30), (HOOK - 14, 30), (HOOK - 6, 0), (WISP + 6, 0), (WISP + 16, -30), (WISP + 28, -30), (WISP + 48, 26), (PAT - 12, 14), (PAT, 0)], f), tilt=kf([(PAT + 14, 0), (PAT + 24, 8)], f))
    return hands(P, {"L": "grip", "R": "grip" if HOOK - 2 <= f < OFF else "relax" if f < PAT - 10 else "open"})


def f_walk(f):
    """Along the ledge to the chest, his eyes on it."""
    w = walk(dr, [(LEAVE, (3.9, 0.2)), (KNEEL - 2, KN)], f, stride=0.48)
    P = {**w, **walk_body(w, amp=16, lean=8)}
    P.update(arm("L", *OUT))
    return look(hands(P, FLARE_L), nod=10, side=-8)


def f_kneel(f):
    """Down on his knees at the end of the chest: he lifts the lid, leans in; then rocks back from what it does."""
    k = ease(clamp((f - KNEEL) / 12))
    P = kneel(dr, KN, KYAW, sit=0.0)
    s = stand(dr, KN, KYAW)
    P["hip_z"] = lerp(0.0, P["hip_z"], k)
    P["feet"] = {q: tuple(lerp(a, b, k) for a, b in zip((*s["feet"][q][:4], 0), P["feet"][q])) for q in "LR"}
    lean = kf([(KNEEL, 6), (LID0 - 3, 20), (LID1, 10), (LID1 + 12, 24), (CURL + 4, 22), (CURL + 13, -10)], f)
    P["spine"], P["chest"] = (lean, 0, 0), (0.3 * lean, 0, 0)
    P.update(armseq([(KNEEL, OUT), (LID0 - 6, (16, 14, 0, 100, 0)), (LID1, (16, 14, 0, 100, 0)), (LID1 + 9, (82, 12, 0, 20, 0)), (CURL + 4, (82, 12, 0, 20, 0)), (CURL + 13, (30, 20, 0, 70, 0))], f, "L"))
    P.update(armseq([(KNEEL, rest_R), (LID0 - 3, (64, 8, 0, 30, 0)), (LID1, (80, 34, 0, 24, 0)), (LID1 + 12, (30, 24, 0, 70, 0)), (CURL + 4, (30, 24, 0, 70, 0)), (CURL + 12, (66, 40, 0, 90, -30))], f, "R"))
    return look(hands(P, {"L": "grip", "R": "grip" if LID0 - 2 < f < LID1 - 3 else "open"}), nod=kf([(KNEEL, 14), (LID1, 4), (LID1 + 12, 12), (CURL + 12, 2)], f), side=kf([(KNEEL, 10), (LID1 + 2, 22)], f))


def pose_f(f):
    return acts(f, [(-99, f_stand, 0), (LEAVE, f_walk, 0), (KNEEL, f_kneel, 5)])


def face(f):
    if f < F0 - 30:
        dr.act(f, mood=step([(0, "wide"), (DOWN + 6, "neutral"), (DOWN + 30, "sad")], f), mouth=step([(0, "open"), (WALK1 + 12, "o"), (DOWN + 6, "line"), (DOWN + 30, "grit")], f), blink=blinks(f, 4))
    else:
        dr.act(f, mood=step([(0, "neutral"), (PULL1 + 4, "smirk"), (WISP + 14, "wide"), (PAT - 6, "happy"), (LEAVE, "wide"), (LID1 + 4, "happy"), (CURL + 5, "wide")], f), mouth="line" if f < PULL1 else "smile",
               blink=max(pulse(f, PULL1 + 6, 2, 1, 3), pulse(f, WISP + 40, 2, 1, 3), pulse(f, PAT + 12, 3, 5, 4)), gaze=kf([(HOOK - 12, (0, 0)), (HOOK - 4, (0, -1)), (PULL1, (0, 0)), (WISP + 8, (-1.4, 0.2)), (WISP + 28, (-1.0, 0)), (WISP + 46, (1.4, 0.2)), (PAT - 8, (0, 0))], f))


for a, b, fn in ((D0, D1, pose_d), (F0, F1, pose_f)):
    Animator(dr).bake(a, b, lambda f, fn=fn: breathe(fn(f), f), face)
W = lambda e: e.matrix_world.translation
contacts([(dr, "", "R", [(HOOK - 7, 0.0), (HOOK, 1.0), (OFF - 2, 1.0), (OFF + 6, 0.0), (PAT - 7, 0.0), (PAT, 1.0), (PAT + 17, 1.0), (PAT + 23, 0.0)],
           lambda f: W(at_collar).lerp(W(at_nose), up_k(f)) if f < OFF + 8 else W(at_cheek) + Vector((-0.03, -0.045, 0)) * abs(math.cos(math.pi * clamp((f - PAT) / 16) * 2)) ** 3, 0.04)], range(HOOK - 8, PAT + 25), "SHIRT")

# the cloth: at the collar, then up over his nose; hidden while it is only a second skin on his collar
for f in range(PULL0 - 1, PULL1 + 7):
    mk.value = 1 - (up_k(f) + 0.05 * pulse(f, PULL1 + 1, 2, 0, 3))
    mk.keyframe_insert("value", frame=f)
for f, v in ((D0, True), (PULL0 - 1, True), (PULL0, False)):
    mask.hide_render = v
    mask.keyframe_insert("hide_render", frame=f)

# ------------------------------------------------------------------ the breath of the mercury: a silver wisp comes over the edge behind him, past his nose, and away
silver = soft().copy()  # it shines by itself, faintly: his flare must not turn it pink
silver.name = "dust-silver"
b_ = next(n for n in silver.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
for l_ in list(b_.inputs["Base Color"].links):
    silver.node_tree.links.remove(l_)
b_.inputs["Base Color"].default_value, b_.inputs["Specular IOR Level"].default_value, b_.inputs["Emission Strength"].default_value = (0.02, 0.02, 0.03, 1), 0.0, 0.55
next(n for n in silver.node_tree.nodes if n.type == "MAP_RANGE" and n.interpolation_type == "SMOOTHSTEP").inputs["To Max"].default_value = 0.42
for k in range(9):
    a = k * 2.2
    o = puff(f"dust-wisp{k}", 0.046 - 0.002 * k, 300 + k, light="#DCE6F4", dark="#93A4BE")
    o.data.materials[0] = silver
    way = [Vector((1.05, 2.1, 0.85)), Vector((0.95, 1.5, 1.2)), Vector((0.66, 0.78, 1.4)), Vector((0.24, 0.66, 1.5)), Vector((-0.12, 0.85, 1.56)), Vector((-0.7, 1.2, 2.0))]

    def drift(f, a=a, k=k):
        u = clamp((f - WISP - a) / 62) * (len(way) - 1)
        i = min(int(u), len(way) - 2)
        t = u - i
        p0, p1, p2, p3 = (way[min(max(i + q, 0), len(way) - 1)] for q in (-1, 0, 1, 2))
        p = 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3)
        z = clamp((f - WISP - a) / 12) * clamp((WISP + a + 62 - f) / 14)
        return p + Vector((0, 0, 0.03 * math.sin(f * 0.17 + k))), (0.02 * f, 0, 0.03 * f + k), max(1e-4, z)
    bake_by(o, range(F0, F1 + 1), drift)

# ------------------------------------------------------------------ the lid, the lacquer
CH = M["chest"]
lid_a = lambda f: kf([(LID0, 0.0), (LID0 + 13, 74.0), (LID1, 112.0), (LID1 + 4, 107.0), (LID1 + 7, 110.0)], f)
for f in range(F0, F1 + 1):
    if f in (F0, F1) or LID0 - 1 <= f <= LID1 + 8:
        key_tr(CH["lid"], f, rot=(math.radians(-lid_a(f)), 0, 0))
edge_pt = bpy.data.objects.new("lid-edge", None)
kit._link(edge_pt, CH["lid"])
edge_pt.location = (-hall.CW_ / 2 + 0.05, -hall.CD_ + 0.02, 0.0)
contacts([(dr, "", "R", [(LID0 - 8, 0.0), (LID0 - 2, 1.0), (LID0 + 7, 1.0), (LID0 + 13, 0.0)], lambda f: W(edge_pt), 0.03)], range(LID0 - 9, LID0 + 20), "LID")
R = random.Random("curl")
far = max(r for *_, r in M["flakes"])
hero = min(M["flakes"], key=lambda q: (q[1] - Vector((0.03, -hall.CD_ / 2, 0))).length)[0]
for o, mid, r in M["flakes"]:  # from the middle out, each its own moment
    f0 = CURL + 24 * (r / far) + 5 * R.random()
    if o is hero:
        f0 = CURL + 10
    kb = o.data.shape_keys.key_blocks["curl"]
    for f in [F0] + list(range(int(f0) - 1, int(f0) + 16)):
        kb.value = back(clamp((f - f0) / 13)) if f > f0 else 0.0
        kb.keyframe_insert("value", frame=f)
    if o is not hero and R.random() < 0.3:  # some let go and fall into the chest
        t0 = int(f0) + 12
        q0, spin = o.location.copy(), (R.random() - 0.5) * 3
        for f in [F0, t0] + list(range(t0 + 1, F1 + 1)):
            t = max(0, f - t0)
            d_ = Matrix.Rotation(math.radians(lid_a(f)), 3, "X") @ Vector((0.0009 * t * spin, -0.004 * t, -0.00045 * t * t))
            key_tr(o, f, loc=q0 + d_, rot=(0.05 * t * spin, 0.03 * t, 0.04 * t * spin))
for f, e in ((D0, 120), (LEAVE, 120), (KNEEL, 60), (LID1 + 4, 34), (F1, 34)):
    energy_key(FL["light"], f, e)
kit.light("POINT", hall.T(6.5, -0.5, 1.5), "#FFC88A", 48, size=0.4, name="flare-on-chest", shadow=False)  # what his flare and the lamps throw on it from our side

# ------------------------------------------------------------------ the camera
lx = lambda y: hall.river(y)[0]
fly_y = lambda f: lerp(5.6, 19.0, clamp((f - c["rivers"] - 1) / 32))
fly = lambda f: (lx(fly_y(f)) * 0.96, fly_y(f), hall.LOW + 0.78 + 0.12 * math.sin((f - c["rivers"]) * 0.12))
ahead = lambda f: (lx(fly_y(f) + 5.0), fly_y(f) + 5.0, hall.LOW + 0.55)
take_d = [
    F(D0 - 2, D0 - 1, (0.0, -3.2, 1.55), (0.1, 6.0, 0.9), 22),
    F(c["mercury"] - 1, DOWN - 4, (-0.3, -1.95, 1.8), (1.45, 6.5, -0.7), 22, vel=(-0.0008, 0.009, 0.001), foc=lambda f: (0.6, 2.4, 1.0)),        # past his shoulder: the land
    F(DOWN + 7, c["rivers"] - 7, (-0.75, 3.55, 0.62), (0.52, 1.45, 0.98), 30, vel=(0.0022, -0.002, 0), via=(-1.0, 0.0, 0.3), foc=(0.6, 1.5, 1.1)),  # his face, over the edge
    F(c["rivers"] + 1, D1 - 9, fly, ahead, 24, foc=ahead),                                                                                  # down along the river
    F(D1 + 1, D1 + 2, lambda f: fly(D1 - 9), lambda f: (fly(D1 - 9)[0], fly(D1 - 9)[1] + 1.0, 9.0), 24),
]
FACE_C = Vector((SHIRT_AT[0], SHIRT_AT[1] - 0.05, 1.6))
fl_at = lambda f: hero.matrix_world.translation.copy()
bpy.context.scene.frame_set(CURL + 24)
HERO = hero.matrix_world.translation.copy()
HN = (hero.matrix_world.to_3x3() @ Vector((0, 0, -1))).normalized()  # the way the lid's inside faces
take_f = [
    F(F0 - 2, F0 - 1, (0.2, -1.2, 1.44), (0.3, 1.2, 6.0), 28),
    F(F0 + 7, WISP - 9, (0.12, -1.05, 1.42), (0.36, 1.0, 1.36), 29, vel=(0.0006, 0.002, 0), foc=tuple(FACE_C)),
    F(WISP + 3, PAT - 17, tuple(FACE_C + Vector((-0.1, -1.3, -0.02))), tuple(FACE_C + Vector((0.0, 0, 0.0))), 37, vel=(0.0008, 0.0008, 0), foc=tuple(FACE_C)),   # in on his face: it goes right past the shirt
    F(PAT - 9, LEAVE - 4, (0.3, -1.0, 1.36), (0.34, 1.0, 1.38), 29, vel=(-0.0006, 0.0016, 0), foc=tuple(FACE_C)),
    F(c["treasure"] + 1, LID1 + 1, (6.66, -1.72, 1.24), (6.56, 1.1, 0.72), 19, vel=(0.0004, 0.009, -0.001), via=(0, -0.1, 0.25), foc=(6.4, 1.0, 0.9)),               # the chest
    F(LID1 + 9, CURL - 3, (6.92, -0.72, 1.12), (6.52, 1.15, 0.86), 22, vel=(0.0006, 0.003, 0), foc=(6.6, 1.2, 0.95)),                                              # him, and the red inside of the lid
    F(CURL + 5, c["paint"] - 22, tuple(HERO + HN * 0.8 + Vector((0.04, 0, 0.05))), tuple(HERO), 36, vel=tuple(HN * -0.002), foc=tuple(HERO)),                       # it curls
    F(c["paint"] - 11, F1 + 2, tuple(HERO + HN * 0.36 + Vector((0.05, 0, 0.02))), tuple(HERO), 44, foc=tuple(HERO)),
]
Whip(S["cam"], [take_d, take_f], fstop=4.0).bake(S["spans"])


def watch(f):
    if D0 + 14 < f < DOWN - 4 or DOWN + 7 < f < c["rivers"] - 7 or F0 + 7 < f < LEAVE - 4 or KNEEL < f < CURL - 3:
        r = (pose_d if f < D1 else pose_f)(f)["root"]
        return Vector((r[0], r[1], r[2] + (1.0 if f > LEAVE else 1.35)))


S["watch"] = watch
print("HALL d", WALK1, DOWN, "| f", HOOK, PULL0, PULL1, OFF, WISP, PAT, LEAVE, KNEEL, LID0, LID1, CURL)
