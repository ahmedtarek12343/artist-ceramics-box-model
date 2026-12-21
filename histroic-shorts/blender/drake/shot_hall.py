# The great hall, takes d and f (run by build.py). See shots.py.
#   d  he bursts out of the corridor and stops with his toes over the river of mercury, arms going round; the stone he kicked
#      in floats on it.
#   f  the shirt goes up over his nose, the silver breath goes straight past it, he coughs; he takes a run and jumps; he slides
#      to the chest and throws it open: gold on his face. The air goes in, the lacquer curls up and comes off in his hands.
import math, os, random, sys
import bpy
from mathutils import Matrix, Quaternion, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE]
from dcommon import *
import hall
import street as ST

c = C
(D0, D1), (F0, F1) = SHOTS["d"][1:], SHOTS["f"][1:]
M = hall.build()
C3.RIM = ("#C4D8F2", (0.1, 0.9, 0.3), 0.55)  # the silver light of the hall, behind them
OUT = (30, 75, 0, 40, 0)
FLARE_L, FLARE_O = {"L": "grip", "R": "relax"}, {"L": "grip", "R": "open"}
dr = D.Drake()
FL = flare(dr)
mask, mk = hall.shirt_mask(dr)
MERC = hall.MERC + 0.022

# ================================================================== d: nearly in
V_ = 0.15
Y_IN, Y_TOE = -1.75, 1.72                         # where he is on the first frame; where he stops (his toes past the edge)
BRAKE = D0 + 1 + int((Y_TOE - 0.8 - Y_IN) / V_)   # he sees it
TOES = BRAKE + 9
KICK = BRAKE + 5                                  # his boot sends a loose stone in
PLOP = BRAKE + 21
SAFE = c["might"] - 8                             # he gets his weight back
LOW_ = SAFE + 7                                   # and goes down to look at it


def d_run(f):
    y = Y_IN + V_ * (f - D0)
    return flare_run(dr, (0.0, y), 180.0, y - Y_IN)


def d_skid(f):
    u = clamp((f - BRAKE) / (TOES - BRAKE))
    P = skid(dr, (0.0, lerp(Y_TOE - 0.8, Y_TOE, 1 - (1 - u) ** 2)), 180.0, 1 - ease(clamp((u - 0.45) / 0.55)))
    return hands(P, FLARE_O)


def d_teeter(f):
    """Up on his toes over it, both arms going round the wrong way, his seat stuck out behind: forward, back, forward, back."""
    t = f - TOES
    end = clamp((f - SAFE + 6) / 6)
    k = 1 - ease(end)
    s = math.sin(t * 2 * math.pi / 15)            # + is out over the river
    P = stand(dr, (0.0, Y_TOE), 180.0, wide=1.15)
    for q in "LR":
        P["feet"][q] = (*P["feet"][q][:4], k * (14 + 10 * s))
    P["hip_z"] = -0.12 - 0.07 * s * k
    P["spine"], P["chest"] = (k * (20 + 26 * s), 0, k * 12 * math.sin(t * 0.33)), (k * (6 + 8 * s), 0, 0)
    a = 22 * t
    for q, o in (("L", 0), ("R", 140)):           # (round and round beside him, never across his face)
        w = math.radians(a + o)
        P.update(arm(q, lerp(60, 14 + 40 * math.cos(w), k), lerp(60, 92 + 48 * math.sin(w), k), 0, 20, 0))
    return look(hands(P, FLARE_O), nod=k * (16 - 14 * s) + 4)


def d_down(f):
    """Weight back; down on his haunches at the edge, the flare over it, his eyes going with the stone."""
    k = ease(clamp((f - LOW_) / 12))
    P = stand(dr, (0.0, Y_TOE - 0.14 * k), 180.0, wide=1.3, step=0.12 * k)
    P["hip_z"] = -0.05 - 0.45 * k
    P["spine"], P["chest"] = (lerp(-8, 32, k), 0, 0), (12 * k, 0, 0)
    P.update(armseq([(SAFE, (60, 60, 0, 30, 0)), (LOW_ + 12, (70, 56, 0, 12, 0))], f, "L"))
    P.update(armseq([(SAFE, (60, 60, 0, 30, 0)), (LOW_ + 12, (42, 16, 0, 66, 0))], f, "R"))
    return look(hands(P, FLARE_L), nod=kf([(SAFE, 6), (LOW_ + 12, -2), (D1 - 12, -2), (D1 - 5, -34)], f), side=kf([(LOW_ + 6, 0), (LOW_ + 14, -14), (LOW_ + 26, -4)], f), tilt=kf([(LOW_ + 14, 0), (LOW_ + 20, 9), (D1 - 12, 9), (D1 - 5, 0)], f))


def pose_d(f):
    return acts(f, [(-99, d_run, 0), (BRAKE, d_skid, 4), (TOES, d_teeter, 4), (SAFE, d_down, 7)])


# ================================================================== f: the shirt, the jump, the chest
SHIRT_AT = (0.3, -0.62)
HOOK = c["pulls"] - 3                             # his fingers in the collar
PULL0, PULL1 = c["pulls"] + 6, c["face"] - 9      # and up over his nose
OFF = PULL1 + 7
WISP = c["nothing"] - 32                          # it sets out so that it is at his nose on "nothing"
COUGH = [c["nothing"] + 8, c["nothing"] + 16]     # and he has it in his throat
SEE = COUGH[1] + 9                                # he looks round at the gap
SPIN0, SPIN1 = SEE + 3, SEE + 12
UP = c["jumps"] - 3                               # off the edge
RUN_F = SPIN1 + 2
DOWN_F = UP + 17                                  # and down on the far side
SLIDE = DOWN_F + 10                               # on his knees to the chest
KN = (hall.CHEST.x - 0.98, hall.CHEST.y - 0.15)   # at the chest's left end
KYAW = 62.0
LAND_AT = (-0.72, hall.ISLE[2] + 0.42)
LID0, LID1 = SLIDE + 2, SLIDE + 12                # he throws it open
AIR = c["air"] - 2                                # the air goes in
HEARS = AIR + 9                                   # the paint crackles over his head: he stops digging and looks up at it
CURL = c["paint"] - 9                             # and the lacquer goes
rest_R = (8, 16, 0, 34, 0)
at_collar = dr.rig.empty("mask-collar", Vector((-0.045, dr.bone_pts("neck")[0].y - 0.215, dr.neck_z - 0.03 * dr.H)), "chest")
at_nose = dr.rig.empty("mask-nose", Vector((-0.078, -dr.head_r * 1.12 - 0.035, dr.head_z0 + dr.head_h * 0.2)), "head")
up_k = lambda f: ease(clamp((f - PULL0) / (PULL1 - PULL0)))
cough = lambda f: max(pulse(f, t + 2, 2, 1, 5) for t in COUGH)


def f_stand(f):
    P = stand(dr, SHIRT_AT, 0.0, wide=1.05)
    P.update(arm("L", 32 + 2 * math.sin(f * 0.16), 22, 0, 80 + 5 * math.sin(f * 0.21) + 14 * cough(f), 0))  # the flare up in front of him, in the picture
    P.update(armseq([(HOOK - 9, rest_R), (HOOK - 4, (44, 34, 0, 96, 0)), (HOOK, (52, 6, 0, 118, 0)), (PULL0, (52, 6, 0, 118, 0)), (PULL1, (74, 10, 0, 118, 0)), (OFF - 3, (74, 10, 0, 118, 0)), (OFF + 3, (58, 40, 0, 84, 0)), (OFF + 10, (20, 34, 0, 60, -20)),
                     (COUGH[0] - 4, (20, 34, 0, 60, -20)), (COUGH[0] + 2, (30, 26, 0, 96, 0)), (COUGH[1] + 6, (30, 26, 0, 96, 0))], f, "R"))
    j = up_k(f) * (1 - ease(clamp((f - PULL1) / 9)))   # his chin goes up as he pulls, and down onto it after
    h = cough(f)
    puffed = ease(clamp((f - PULL1 - 4) / 8)) * (1 - ease(clamp((f - COUGH[0] + 3) / 4)))  # very sure of himself, for a second
    P["hip_z"] = -0.10 * h
    P["spine"], P["chest"] = (18 * h - 5 * puffed, 0, 0), (-4 * j + 8 * h - 4 * puffed, 0, 0)
    look(P, nod=kf([(HOOK - 8, 4), (HOOK - 1, 13), (PULL0, 11), (PULL1, -11), (PULL1 + 8, -3), (WISP + 14, -5), (COUGH[0] - 2, -9)], f) + 12 * h,
         side=kf([(F0, 8), (HOOK - 1, 0), (PULL1 + 10, 0), (WISP + 20, 0), (WISP + 28, 20), (COUGH[0] - 2, 6), (COUGH[1] + 4, 0), (SEE + 4, 46)], f), tilt=kf([(PULL1 + 8, 0), (PULL1 + 14, -7), (WISP + 20, -7), (WISP + 26, 0)], f))
    return hands(P, {"L": "grip", "R": "grip" if HOOK - 2 <= f < OFF else "fist" if COUGH[0] - 3 < f < SEE else "open"})


def f_turn(f):
    """Round to face it, down low, the weight on the back foot."""
    P = pace(dr, SHIRT_AT, (SHIRT_AT[0] - 0.18, SHIRT_AT[1]), (0.0, 180.0), SPIN0, SPIN1, 3, f, lift=0.1)
    k = kf([(SPIN0, 0), (SPIN1, 1)], f)
    P["hip_z"] = -0.20 * k
    P["spine"], P["chest"] = (22 * k, 0, 0), (8 * k, 0, 0)
    P.update(arm("L", 34, 62, 0, 50, 0)); P.update(arm("R", lerp(20, -46, k), 16, 0, 84))
    return look(hands(P, {"L": "grip", "R": "fist"}), nod=-14 * k, side=lerp(40, 0, k))


RX0 = SHIRT_AT[0] - 0.18
Y_UP = hall.EDGE - 0.22
dist_f = lambda f: runner(f, 0.0, RUN_F, (Y_UP - SHIRT_AT[1]) / (UP - RUN_F - 2.5), up=5.0)


def f_run(f):
    d = dist_f(f)
    return flare_run(dr, (RX0, SHIRT_AT[1] + d), 180.0, d, k=1.05)


def f_leap(f):
    """Over it: the arms thrown up, the front leg reaching, the back one trailing; then both feet for the stone."""
    t = f - UP
    u = clamp(t / (DOWN_F - UP))
    n = DOWN_F - UP
    z = 0.5 * G * t * max(0.0, n - t) if t > 0 else 0.0
    at = (lerp(RX0, LAND_AT[0], u), lerp(Y_UP, LAND_AT[1], u))
    P = stand(dr, at, 180.0, wide=1.1)
    x, y, _, yaw = P["root"][:4]
    P["root"] = (x, y, z, yaw)
    s = math.sin(math.pi * clamp(u * 1.05))
    for q, fw, up_ in (("L", 0.52, 0.30), ("R", -0.46, 0.34)):
        fx, fy, fz, fyaw = P["feet"][q][:4]
        P["feet"][q] = (fx, fy + fw * s, fz + z + up_ * s, fyaw, (-10 if q == "L" else 52) * s)
    P["hip_z"] = -0.06
    P["spine"], P["chest"] = (kf([(0, 20), (0.5, 4), (1, 26)], u), 0, 0), (kf([(0, 4), (0.5, -6), (1, 8)], u), 0, 0)
    P.update(armseq([(UP - 1, (20, 50, 0, 60, 0)), (UP + 6, (120, 66, 0, 16, 0)), (DOWN_F, (60, 76, 0, 20, 0))], f, "L"))
    P.update(armseq([(UP - 1, (-46, 16, 0, 84, 0)), (UP + 6, (128, 60, 0, 16, 0)), (DOWN_F, (60, 76, 0, 20, 0))], f, "R"))
    return look(hands(P, FLARE_O), nod=kf([(0, -10), (0.5, -6), (1, 10)], u))


def f_kneel(f):
    """Down onto his knees and still going: he slides to the end of the chest. He throws the lid up, sees it all, laughs; both
    hands go for it; then he rocks back from what it does."""
    u = clamp((f - DOWN_F) / (SLIDE - DOWN_F))
    e = 1 - (1 - u) ** 2
    at, yaw = (lerp(LAND_AT[0], KN[0], e), lerp(LAND_AT[1], KN[1], e)), lerp(180.0, KYAW, ease(u))
    P = kneel(dr, at, yaw, sit=0.0)
    k = ease(clamp((f - DOWN_F) / 5))
    s = stand(dr, at, yaw)
    P["hip_z"] = lerp(-0.1, P["hip_z"], k)
    P["feet"] = {q: tuple(lerp(a, b, k) for a, b in zip((*s["feet"][q][:4], 0), P["feet"][q])) for q in "LR"}
    ha = 1.0 if LID1 + 5 < f < AIR + 6 else 0.0   # he laughs with his shoulders
    lean = kf([(DOWN_F, 24), (DOWN_F + 5, -14), (SLIDE - 1, 6), (LID0 - 1, 20), (LID1, -4), (LID1 + 7, -10), (AIR - 1, 32), (CURL + 4, 32), (CURL + 11, -12), (c["curls"] - 2, -4), (c["curls"] + 5, 16)], f) + ha * 3.5 * math.sin(f * 1.05)
    P["spine"], P["chest"] = (lean, 0, 0), (0.3 * lean, 0, 0)
    P.update(armseq([(DOWN_F, (60, 76, 0, 20, 0)), (SLIDE - 2, (-20, 74, 0, 32, 0)), (LID1 + 8, (-20, 74, 0, 32, 0)), (AIR - 2, (-46, 66, 0, 24, 0)), (CURL + 4, (-46, 66, 0, 24, 0)), (CURL + 11, (-20, 66, 0, 32, 0)),
                     (c["curls"] - 2, (-20, 66, 0, 32, 0)), (c["curls"] + 6, (-30, 50, 0, 40, 0))], f, "L"))
    P.update(armseq([(DOWN_F, (60, 76, 0, 20, 0)), (SLIDE - 1, (20, 40, 0, 50, 0)), (LID0, (64, 8, 0, 30, 0)), (LID1, (112, 40, 0, 20, 0)), (LID1 + 8, (72, 58, 0, 60, -30)), (AIR, (66, 14, 0, 34, 0)), (CURL + 4, (66, 14, 0, 34, 0)), (CURL + 11, (58, 44, 0, 92, -30)),
                     (c["curls"] - 2, (58, 44, 0, 92, -30)), (c["curls"] + 5, (94, 16, 0, 26, 0))], f, "R"))
    return look(hands(P, {"L": "grip", "R": "open"}), nod=kf([(DOWN_F, 6), (SLIDE, 14), (LID1, 2), (LID1 + 8, -8), (AIR - 2, 14), (HEARS, 12), (HEARS + 7, -24), (CURL + 4, -20), (CURL + 11, 0)], f),
                side=kf([(DOWN_F, 0), (SLIDE - 2, 14), (LID1, 10), (LID1 + 7, -34), (AIR - 5, -30), (AIR + 1, 10), (CURL + 4, 10), (CURL + 11, -16)], f), tilt=6 * ha * math.sin(f * 0.5))


def pose_f(f):
    return acts(f, [(-99, f_stand, 0), (SPIN0, f_turn, 6), (RUN_F, f_run, 5), (UP, f_leap, 4), (DOWN_F, f_kneel, 3)])


def face(f):
    if f < F0 - 30:
        dr.act(f, mood=step([(0, "happy"), (BRAKE - 1, "wide"), (SAFE, "neutral"), (LOW_ + 10, "wide"), (LOW_ + 24, "sad")], f),
               mouth=step([(0, "open"), (BRAKE + 1, "grit"), (TOES + 3, "o"), (TOES + 12, "grit"), (TOES + 20, "o"), (SAFE - 4, "grit"), (LOW_, "line"), (LOW_ + 12, "o"), (LOW_ + 24, "frown")], f),
               blink=max(pulse(f, SAFE + 3, 2, 2, 3), pulse(f, LOW_ + 18, 2, 0, 2)), gaze=kf([(BRAKE, (0, 0)), (BRAKE + 3, (0, -1.2)), (D1 - 12, (0, -1.0)), (D1 - 7, (0, 1.2))], f))
    else:
        dr.act(f, mood=step([(0, "neutral"), (PULL1 + 3, "smirk"), (WISP + 24, "wide"), (COUGH[0] - 1, "sad"), (SEE, "angry"), (UP + 2, "wide"), (SLIDE - 2, "happy"), (HEARS + 1, "neutral"), (HEARS + 9, "wide"), (c["curls"] + 8, "sad")], f),
               mouth=step([(0, "line"), (PULL1, "smile"), (COUGH[0], "open"), (SEE, "grit"), (UP, "open"), (SLIDE, "smile"), (LID1 - 2, "open"), (HEARS + 1, "line"), (HEARS + 9, "o"), (c["curls"] + 8, "grit")], f),
               blink=max(pulse(f, PULL1 + 6, 2, 1, 3), *(pulse(f, t + 1, 2, 2, 3) for t in COUGH), 0.75 * kf([(LID1 + 5, 0), (LID1 + 8, 1), (AIR - 4, 1), (AIR, 0)], f)),
               gaze=kf([(HOOK - 6, (0, 0)), (HOOK, (0, -1)), (PULL1, (0, 0)), (WISP + 18, (0, 0)), (WISP + 24, (1.3, 0.1)), (COUGH[0] - 2, (0, -0.8)), (SEE - 2, (0, 0)), (SEE + 2, (1.4, 0))], f))


for a, b, fn in ((D0, D1, pose_d), (F0, F1, pose_f)):
    Animator(dr).bake(a, b, lambda f, fn=fn: breathe(fn(f), f, 0.0, 1.0 if SAFE < f < D1 or F0 <= f < SPIN0 or f > SLIDE else 0.0), face)
W = lambda e: e.matrix_world.translation
contacts([(dr, "", "R", [(HOOK - 7, 0.0), (HOOK, 1.0), (OFF - 2, 1.0), (OFF + 6, 0.0)], lambda f: W(at_collar).lerp(W(at_nose), up_k(f)) + Vector((-0.02, -0.035 - 0.03 * math.sin(math.pi * up_k(f)), 0)) + Vector((-0.06, -0.11, 0)) * ease(clamp((f - OFF + 3) / 6)), 0.04)], range(HOOK - 8, OFF + 9), "SHIRT")

# the cloth: at the collar, then up over his nose; hidden while it is only a second skin on his collar. It slips off when he laughs.
SLIP = LID1 + 3
for f in list(range(PULL0 - 1, PULL1 + 7)) + list(range(SLIDE - 9, SLIDE + 3)):
    mk.value = 1 - (up_k(f) + 0.05 * pulse(f, PULL1 + 1, 2, 0, 3)) if f < PULL1 + 8 else ease(clamp((f - SLIDE + 9) / 9))
    mk.keyframe_insert("value", frame=f)
for f, v in ((D0, True), (PULL0 - 1, True), (PULL0, False), (SLIDE + 1, True)):
    mask.hide_render = v
    mask.keyframe_insert("hide_render", frame=f)

# ------------------------------------------------------------------ the stone that floats, and the river it falls on
rock = ST.stones("floater", 1, lambda i, R: Vector(), (0.11, 0.12), kit.mat("hl-rock", "#A89272", rough=0.95, noise=0.4, bump=0.7, scale=6.0), seed="floater")
S0, S1 = Vector((-0.21, hall.EDGE, 0.075)), Vector((0.26, 2.78, MERC + 0.012))


def toe(f):
    """How far out over the river his left boot is."""
    bpy.context.scene.frame_set(f)
    o = bpy.data.objects["drake-foot.L"].evaluated_get(bpy.context.evaluated_depsgraph_get())
    return max((o.matrix_world @ v.co).y for v in o.to_mesh().vertices)


PUSH = {f: Vector((S0.x, max(S0.y, toe(f) + 0.062), S0.z)) for f in range(KICK - 4, KICK + 1)}  # the toe of his boot has it, and pushes it off


def bob(f):
    if f <= KICK:
        return PUSH.get(f, S0), (0, 0, 0), 1.0
    if f <= PLOP:
        p, r_ = flight(f, KICK, PUSH[KICK], S1, PLOP - KICK, (0, 0, 0), (-3.4, 0.6, 0.4), hop=0.0)
        return p, r_, 1.0
    t = f - PLOP
    w = math.exp(-t / 16) * math.sin(t * 0.62)
    return S1 + Vector((0.0045 * t, 0.0, -0.075 * w + 0.007 * math.sin(t * 0.21))), (-3.4 + 0.42 * math.exp(-t / 18) * math.sin(t * 0.5) + 0.05 * math.sin(t * 0.17), 0.6 + 0.2 * math.exp(-t / 20) * math.cos(t * 0.45), 0.4 + 0.022 * t), 1.0


bake_by(rock, range(D0, D1 + 1), bob)
silver_ = kit.mat("hl-bead", "#E4ECF6", rough=0.06, metal=1.0, emit="#AFC4DC", emit_k=0.35)
R = random.Random("beads")
for k in range(13):  # beads of it jump up and roll back in
    a, v = k * 0.5 + R.random() * 0.4, 0.5 + 0.8 * R.random()
    o = kit.ball((0, 0, 0), (0.012 + 0.014 * R.random(),) * 3, silver_, name=f"bead{k}")
    p0 = S1 + Vector((0.1 * math.cos(a), 0.1 * math.sin(a), 0.0))
    p1 = p0 + Vector((0.30 * v * math.cos(a), 0.30 * v * math.sin(a), 0.0))
    n = int(10 + 6 * v)
    bake_by(o, range(D0, D1 + 1), lambda f, p0=p0, p1=p1, n=n, v=v: (p0.lerp(p1, clamp((f - PLOP) / n)) + Vector((0, 0, 4 * (0.09 + 0.17 * v) * clamp((f - PLOP) / n) * (1 - clamp((f - PLOP) / n)))), (0, 0, 0), 1.0 if PLOP <= f < PLOP + n else 1e-4))


def ring(name, f0, k):
    """One round wave on the mercury, running out from where the stone went in and dying flat."""
    import bmesh
    bm = bmesh.new()
    rows = [[bm.verts.new((r * math.cos(q * math.pi / 40), r * math.sin(q * math.pi / 40), 0.09 * z)) for q in range(80)] for r, z in ((0.80, 0), (0.88, 0.5), (0.95, 1), (1.02, 0.5), (1.1, 0))]
    for a, b in zip(rows, rows[1:]):
        for q in range(80):
            bm.faces.new((a[q], b[q], b[(q + 1) % 80], a[(q + 1) % 80]))
    o = ST.obj(name, bm, silver_, smooth=True)
    for f in range(D0, D1 + 1):
        t = f - f0
        r = max(1e-3, 0.10 + 0.024 * t) if t >= 0 else 1e-3
        key_tr(o, f, loc=(S1.x, S1.y, MERC), scale=(r, r, max(1e-3, 0.34 * k * math.exp(-t / 13)) if 0 <= t < 44 else 1e-3))


for k in range(3):
    ring(f"wave{k}", PLOP + 7 * k, 1.0 - 0.25 * k)
grit = kit.mat("hl-grit", "#A89272", rough=0.95)
for k in range(9):  # what his heels scrape off the ledge goes over with it
    o = ST.stones(f"grit{k}", 1, lambda i, R_: Vector(), (0.018, 0.045), grit, seed=f"gr{k}")
    a = Vector((-0.25 + 0.06 * k, hall.EDGE + 0.07, 0.03))
    b = Vector((a.x + 0.3 * (R.random() - 0.5), 2.3 + 0.6 * R.random(), MERC))
    f0 = KICK + 3 + k
    bake_by(o, range(D0, D1 + 1), lambda f, a=a, b=b, f0=f0, k=k: (*flight(f, f0, a, b, 14, (0, 0, 0), (4, 2, k)), 1e-4 if f < f0 else 1.0))
for k in range(5):
    dust(f"dust-skid{k}", (-0.3 + 0.15 * k, 1.35, 0.04), BRAKE + 3 + k, 0.10, seed=30 + k, drift=(0.004 * (k - 2), 0.012, 0.003), light="#B0A494")
    dust(f"dust-knees{k}", (LAND_AT[0] - 0.2 + 0.1 * k, LAND_AT[1] + 0.1, 0.04), DOWN_F + k, 0.11, seed=35 + k, drift=(0.005 * (k - 2), 0.02, 0.003), light="#B0A494")

# ------------------------------------------------------------------ the breath of the mercury: a silver wisp comes over the edge behind him, past his nose, and away
silver = soft().copy()  # it shines by itself, faintly: his flare must not turn it pink
silver.name = "dust-silver"
b_ = next(n for n in silver.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
for l_ in list(b_.inputs["Base Color"].links):
    silver.node_tree.links.remove(l_)
b_.inputs["Base Color"].default_value, b_.inputs["Specular IOR Level"].default_value, b_.inputs["Emission Strength"].default_value = (0.02, 0.02, 0.03, 1), 0.0, 0.6
next(n for n in silver.node_tree.nodes if n.type == "MAP_RANGE" and n.interpolation_type == "SMOOTHSTEP").inputs["To Max"].default_value = 0.5


def along(way, u):
    u = clamp(u) * (len(way) - 1)
    i = min(int(u), len(way) - 2)
    t = u - i
    p0, p1, p2, p3 = (way[min(max(i + q, 0), len(way) - 1)] for q in (-1, 0, 1, 2))
    return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3)


Y_ = SHIRT_AT[1] - 1.05  # (the way was laid out round v1's place for him)
X_ = SHIRT_AT[0] - 0.35
way = [Vector((1.05 + X_, 1.9 + Y_, 0.85)), Vector((0.95 + X_, 1.4 + Y_, 1.2)), Vector((0.66 + X_, 0.76 + Y_, 1.4)), Vector((0.30 + X_, 0.64 + Y_, 1.5)), Vector((-0.12 + X_, 0.85 + Y_, 1.56)), Vector((-0.7 + X_, 1.2 + Y_, 2.0))]
for k in range(12):
    a = k * 2.0
    o = puff(f"dust-wisp{k}", 0.056 - 0.002 * k, 300 + k, light="#DCE6F4", dark="#93A4BE")
    o.data.materials[0] = silver
    bake_by(o, range(F0, F1 + 1), lambda f, a=a, k=k: (along(way, (f - WISP - a) / 56) + Vector((0, 0, 0.03 * math.sin(f * 0.17 + k))), (0.02 * f, 0, 0.03 * f + k), max(1e-4, clamp((f - WISP - a) / 10) * clamp((WISP + a + 56 - f) / 12))))
# the air of the hall, going in under the lid: the same dust in the light, drawn down into the chest
CC = hall.CHEST
for k in range(14):
    a = AIR - 6 + 1.6 * k
    g = k * 2.4
    o = puff(f"dust-air{k}", 0.034, 330 + k, light="#F2DDB0", dark="#B99A66")
    o.data.materials[0] = silver
    into = [CC + Vector((0.75 * math.cos(g), -0.7 + 0.35 * math.sin(g), 1.25 + 0.25 * math.sin(k))), CC + Vector((0.45 * math.cos(g + 0.9), -0.45, 0.95)), CC + Vector((0.2 * math.cos(g + 1.8), -0.12, 0.62)), CC + Vector((0.08 * math.cos(g + 2.6), 0.0, 0.32))]
    bake_by(o, range(F0, F1 + 1), lambda f, a=a, k=k, into=into: (along(into, (f - a) / 24), (0.02 * f, 0, 0.05 * f + k), max(1e-4, clamp((f - a) / 6) * clamp((a + 24 - f) / 6))))

flame = M["lamps"][6]  # and it takes the flame behind him along: the lamp bends over to the chest and stands up again
for f in [F0] + list(range(AIR - 3, AIR + 40)):
    t = f - AIR + 2
    b = kf([(0, 0), (6, 1), (20, 0.8), (30, 0)], t)
    key_tr(flame, f, rot=(0.1 * b * math.sin(1.3 * f), math.radians(62) * b + 0.12 * b * math.sin(0.9 * f), 0), scale=(1, 1, 1 + 0.5 * b))

# ------------------------------------------------------------------ the lid, the gold, the lacquer
CH = M["chest"]
lid_a = lambda f: kf([(LID0, 0.0), (LID1 - 2, 118.0, strike), (LID1 + 2, 105.0), (LID1 + 6, 112.0), (LID1 + 9, 110.0)], f)
for f in range(F0, F1 + 1):
    if f in (F0, F1) or LID0 - 1 <= f <= LID1 + 10:
        key_tr(CH["lid"], f, rot=(math.radians(-lid_a(f)), 0, 0))
edge_pt = bpy.data.objects.new("lid-edge", None)
kit._link(edge_pt, CH["lid"])
edge_pt.location = (-hall.CW_ / 2 + 0.05, -hall.CD_ - 0.065, 0.02)  # the flat of his hand on the lip of it, his fingers along its front
contacts([(dr, "", "R", [(LID0 - 6, 0.0), (LID0 - 1, 1.0), (LID0 + 4, 1.0), (LID0 + 9, 0.0)], lambda f: W(edge_pt), 0.03)], range(LID0 - 7, LID0 + 11), "LID")
gold_at = lambda f: CC + Vector((-0.31 + 0.05 * math.sin((f - AIR) * 0.45), -0.06, hall.CH_ + 0.09))  # over the rim and into the gold: he turns it over
contacts([(dr, "", "R", [(AIR - 10, 0.0), (AIR - 1, 1.0), (CURL + 3, 1.0), (CURL + 10, 0.0)], gold_at, 0.0)], range(AIR - 11, CURL + 12), "GOLD")
glow = kit.light("POINT", hall.T(CC.x, CC.y - 0.02, CC.z + 0.55), "#FFC257", 0, size=0.16, name="gold-light", shadow=False)  # his flare, thrown back up by the gold
for f, e in ((F0, 0), (LID0, 0), (LID1, 46), (AIR, 40), (CURL + 14, 12), (F1, 12)):
    energy_key(glow, f, e)
R, late = random.Random("curl"), random.Random("late")
GOES = F1 - 17                                     # the one we are looking at lets go, and falls the way the paint falls off the soldier in the next shot
far = max(r for *_, r in M["flakes"])
hero = min(M["flakes"], key=lambda q: (q[1] - Vector((0.03, -hall.CD_ / 2, 0))).length)[0]
loose = 0
for o, mid, r in M["flakes"]:  # from the middle out, each its own moment
    f0 = CURL + 24 * (r / far) + 5 * R.random()
    if o is hero:
        f0 = CURL + 14
    kb = o.data.shape_keys.key_blocks["curl"]
    lift = AIR + 5 + 15 * (mid.x / hall.CW_ + 0.5)  # first the air gets under it: they all lift and tremble, one after another across the lid
    for f in [F0] + list(range(int(lift), int(f0) + 16)):
        up = 0.26 * ease(clamp((f - lift) / 4)) * (0.8 + 0.2 * math.sin(1.9 * f + 40 * mid.x + 25 * mid.y))
        kb.value = max(up, back(clamp((f - f0) / 13)) if f > f0 else 0.0)
        if o is hero:  # half of it now, the rest while we are right on it
            kb.value *= 0.45
        kb.keyframe_insert("value", frame=f)
    if o is hero:
        for f in range(GOES - 16, GOES + 1):
            kb.value = 0.45 + 0.55 * ease((f - GOES + 16) / 16)
            kb.keyframe_insert("value", frame=f)
        continue  # (it drops below, once the camera is known)
    # it lets go, and the warm air of his flare takes it up past him: half of them at once, the others when we are close
    early = R.random() < 0.55
    if not early and mid.y > -hall.CD_ / 2 - 0.02:
        continue  # (the ones below it stay on: they would come up through it)
    Q = R if early else late
    loose += early
    t0, spin, up_ = int(f0) + 9 if early else GOES - 12 + int(12 * Q.random()), (Q.random() - 0.5) * 3, 0.6 + 0.8 * Q.random()
    a0, q0 = math.radians(lid_a(F1)), o.location.copy()
    out = Vector(((Q.random() - 0.62) * 0.012, -0.007 - 0.006 * Q.random() if early else -0.0015, 0.0))
    inv = Matrix.Rotation(a0, 3, "X")
    for f in [F0, t0] + list(range(t0 + 1, F1 + 1)):
        t = max(0, f - t0)
        d_ = inv @ (out * t * min(1.0, t / 10) + Vector((0.02 * math.sin(t * 0.3 + spin), 0, 0.0075 * up_ * t * min(1.0, t / 12))))
        key_tr(o, f, loc=q0 + d_, rot=(0.09 * t * spin, 0.05 * t, 0.07 * t * spin))
for f, e in ((D0, 130), (F0, 110), (UP, 130), (SLIDE, 60), (LID1 + 4, 34), (F1, 34)):
    energy_key(FL["light"], f, e)
kit.light("POINT", hall.T(CC.x - 0.5, CC.y - 1.65, 1.5), "#FFC88A", 48, size=0.4, name="flare-on-chest", shadow=False)  # what his flare and the lamps throw on it from our side
kit.light("AREA", hall.T(3.0, 3.0, 2.6), "#A9C6EC", 60, size=(1.5, 1.5), aim=hall.T(0, 2.6, 1.2), name="leap-key", shadow=False)
for x, y in ((-4.7, 0.9), (-5.2, 5.4)):  # behind him as he jumps: lamps on posts in the mercury, the red columns, a little of the wall
    if y > 2:
        ST.bx(x, y, -0.35, 0.7, 0.7, 0.75, M["pave"], bevel=0.03, name="lamp-post")
    hall.lamp(M, x, y, 0.02, 1.3, 46)
kit.light("POINT", hall.T(-9.3, 3.2, 1.4), "#FFB25E", 260, size=0.5, name="column-glow", shadow=False)
kit.light("AREA", hall.T(-12.4, 3.0, 1.2), "#4F78B4", 420, size=(3.0, 9.0), aim=hall.T(-15.0, 3.0, 3.2), name="side-glow", shadow=False)

# ------------------------------------------------------------------ the camera
bpy.context.scene.frame_set(CURL + 30)
HERO = hero.matrix_world.translation.copy()
HN = (hero.matrix_world.to_3x3() @ Vector((0, 0, -1))).normalized()  # the way the lid's inside faces
across, inv_ = (-HN).cross(Vector((0, 0, 1))).normalized(), (hero.parent.matrix_world @ hero.matrix_parent_inverse).to_3x3().inverted()
q0 = hero.location.copy()
for f in [F0] + list(range(GOES, F1 + 1)):
    t = max(0, f - GOES)
    key_tr(hero, f, loc=q0 + inv_ @ (across * 0.0075 * t * min(1.0, t / 8) + HN * 0.004 * t + Vector((0, 0, -0.0007 * t * t))), rot=(0.05 * t, 0.09 * t, -0.03 * t))
FACE_C = Vector((SHIRT_AT[0], SHIRT_AT[1] - 0.05, 1.6))
lx = lambda f: lerp(SHIRT_AT[1] + dist_f(min(f, UP)), LAND_AT[1], clamp((f - UP) / (DOWN_F - UP))) if f < DOWN_F else lerp(LAND_AT[1], KN[1], 1 - (1 - clamp((f - DOWN_F) / (SLIDE - DOWN_F))) ** 2)
lz = lambda f: 0.5 * G * max(0, f - UP) * max(0, DOWN_F - f)
take_d = [
    F(D0 - 2, D0 - 1, (-2.6, 3.0, 0.4), (-3.4, 1.0, 1.0), 24),
    F(D0 + 5, LOW_ - 1, (0.72, 4.55, 1.72), (0.03, 1.90, 0.52), 22.5, vel=(-0.0012, -0.0025, 0.0), foc=lambda f: (0, min(Y_TOE, Y_IN + V_ * (f - D0)), 1.2)),   # from over the mercury: here he comes, and stops
    F(LOW_ + 5, LOW_ + 15, lambda f: tuple(Vector(bob(f)[0]) + Vector((0.16, 0.62, 0.40))), lambda f: tuple(Vector(bob(f)[0]) + Vector((-0.02, -0.12, 0.03))), 30, foc=lambda f: tuple(bob(f)[0])),              # it floats
    F(LOW_ + 24, D1 - 9, (0.42, 3.25, 0.42), (0.02, 1.55, 0.82), 29, vel=(-0.001, -0.003, 0), foc=(0, 1.5, 1.05)),              # his face
    F(D1 + 1, D1 + 2, (0.66, 3.4, -0.1), (0.4, 2.4, 9.0), 25),
]
take_f = [
    F(F0 - 2, F0 - 1, (0.2, -2.6, 1.44), (0.3, -0.6, 6.0), 28),
    F(F0 + 6, WISP + 10, (0.05, -2.62, 1.44), (0.34, -0.6, 1.36), 30, vel=(0.0006, 0.003, 0), foc=tuple(FACE_C)),
    F(WISP + 20, SEE + 2, tuple(FACE_C + Vector((-0.12, -1.42, -0.04))), tuple(FACE_C + Vector((0.02, 0, -0.05))), 34, vel=(0.0008, 0.0012, 0), foc=tuple(FACE_C)),   # in on his face: it goes right past the shirt
    F(RUN_F + 2, DOWN_F - 1, lambda f: (3.15, 2.5 + 0.35 * (lx(f) - 1.5), 0.42), lambda f: (0.0, lx(f) + 0.25, 0.88 + 0.5 * lz(f)), 23, via=(0.9, -0.6, 0.5), foc=lambda f: (0, lx(f), 1.0)),   # beside him: the run, the jump
    F(SLIDE + 1, AIR + 3, (CC.x - 0.34, CC.y - 2.55, 1.62), lambda f: (CC.x - 0.52 - 0.75 * (1 - ease(clamp((f - DOWN_F - 4) / 12))), CC.y - 0.6 * (1 - ease(clamp((f - DOWN_F - 4) / 12))), 0.74), 21, vel=(0.0004, 0.007, -0.0006), foc=(CC.x - 0.8, CC.y - 0.1, 1.0)),                             # the chest, and him over it
    F(AIR + 12, CURL + 10, (CC.x - 0.26, CC.y - 1.90, 1.50), (CC.x - 0.60, CC.y + 0.05, 0.72), 21, vel=(0.0006, 0.004, 0), foc=(CC.x - 0.4, CC.y + 0.1, 0.8)),                                # him, and the red inside of the lid
    F(CURL + 20, c["curls"] + 6, tuple(HERO + HN * 0.8 + Vector((0.04, 0, 0.05))), tuple(HERO), 36, vel=tuple(HN * -0.002), foc=tuple(HERO)),                                               # it curls
    F(c["curls"] + 17, F1 + 2, tuple(HERO + HN * 0.455 + Vector((0.05, 0, 0.02))), tuple(HERO), 44, vel=tuple(HN * -0.0045), foc=tuple(HERO)),   # closer all the time, until it lets go
]
Whip(S["cam"], [take_d, take_f], fstop=4.0, shakes=[(DOWN_F, 0.8), (LID1 - 2, 0.6)]).bake(S["spans"])


def watch(f):
    if D0 + 6 < f < D1 - 9 or F0 + 6 < f < SEE + 2 or RUN_F + 2 < f < CURL + 10:
        r = (pose_d if f < D1 else pose_f)(f)["root"]
        return Vector((r[0], r[1], r[2] + (1.0 if f > DOWN_F or LOW_ + 5 < f < D1 else 1.35)))


S["watch"] = watch
print("HALL d", BRAKE, TOES, KICK, PLOP, SAFE, LOW_, "| f", HOOK, PULL0, PULL1, OFF, WISP, COUGH, SEE, SPIN0, SPIN1, RUN_F, UP, DOWN_F, SLIDE, LID0, LID1, AIR, CURL, "loose flakes", loose)
