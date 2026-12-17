# The Coast City take of the Hal Jordan Short (run by build.py): ONE continuous take, one travelling camera.
#   city      Hal, the ring on his fist (the join from Oa). He turns and walks to where the road stops: the crater.
#   wiped     his head goes down, his eyes shut. "seven million": he looks right across it; the camera cranes up.
#   rebuilt   he looks at the ring, draws the fist back and throws it at the bowl: a beam, and towers of green light
#             stand up out of the ash, nearest first.
#   dad       he swings the beam to his side: his father stands up out of the ground, in green. Hal turns to him;
#             the father lays a hand on his shoulder ("who'd died years earlier").
#   dry       the ring gutters: the towers sink, his father looks at his own hand, thins to a line and is gone. Hal
#             reaches for him and closes his hand on nothing.
#   bosses    the ring lights by itself: a Guardian's image rises out of it, twice his size, and wags a finger down
#             at him. "personal use": Hal shuts his fist on it, crouches and flies (the join to Oa: Hal in flight).
import math, os, sys
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE]
import halcommon as H
from halcommon import C as c, seq, carried, both, breathe, beam, key_tr, glow_key, energy_key, join
import kit
import cast_hal as G
import coast as K
from cast3d import arm, fingers, HANDS, stand, walk, walk_body, keyed, ease, back, Animator, turn, blinks, lerp, clamp, armkeys
from v4common import step, pulse, yaw_to, on_bone, contacts, surf, Glide, talk_amount, mix

K.build()
towers = K.city()
hal, dad, holo = G.Hal(), G.Martin(), G.Guardian("holo")
G.constructify(holo, ink="#CFE0FF")  # an image thrown by the ring: his own colours, unlit, a pale edge
R0, R1 = H.span("b")
xy = lambda v: (v.x, v.y)
on = K.on
lin = lambda t: clamp(t)

# ------------------------------------------------------------------ marks and moments (every one from a cue)
HB0, HB1 = xy(on(-2.4, 0.3)), (0.0, 0.0)  # where the join finds him; where the road stops
YW = yaw_to(HB0, HB1)  # facing the crater
MP = xy(on(0.15, 0.72))  # his father, at his left hand
YAW_M, YAW_D = yaw_to(HB1, MP), yaw_to(MP, HB1)
GP = on(0.3, 1.5) + Vector((0, 0, 1.15))  # the Guardian's image hangs here (its feet)
G_K = 1.5
TURN0, TURN1, WALK1 = c["city"] + 8, c["city"] + 24, c["wiped"] + 2
LOOK, BACK, THR = c["rebuilt"] - 12, c["rebuilt"] - 4, c["rebuilt"] + 1
SWEEP0, SWEEP1 = c["dad"] - 17, c["dad"] - 4
DAD0, DAD1 = c["dad"] - 11, c["dad"] + 4
ON0, ON1 = c["died"] - 6, c["died"] + 2
DRY = c["dry"]
OFF0, OFF1 = DRY + 8, DRY + 14
THIN0, THIN1, GONE = c["ran"] - 2, c["ran"] + 8, c["ran"] + 14
REACH = c["ran"] + 2
BOSS0, BOSS1 = c["bosses"] - 3, c["bosses"] + 9
PERS = c["personal"]
SHUT0, SHUT1 = PERS + 2, PERS + 8
J = H.JOIN["bc"]["f0"]
UP = J - 13  # his feet leave the road

A_REST, A_RING = H.A_REST, H.A_RING
A_BACK, A_THR, A_REACH = (-25, 16, 0, 95, 0), (88, 6, -30, 6, 0), (72, 4, 0, 18, 0)
A_HOLD = (50, 4, 20, 75, 0)  # the ring held out before him: the image comes out of it


def fly(f):
    """His hips in flight: straight up, then level along +X at one speed (the join needs it even)."""
    return Vector(keyed([(UP, (0.0, 0.0, hal.hip_z - 0.3)), (UP + 3, (0.25, 0.0, 3.0)), (J - 7, (1.1, 0.0, 5.0)), (J + 30, (1.1 + 0.2 * 37, 0.0, 5.0))], f, lin))


# ------------------------------------------------------------------ Hal
def h_ring(f):
    return H.ring_look(stand(hal, HB0, 60, wide=1.05))


def h_turnwalk(f):
    if f < TURN1:
        P = turn(hal, HB0, 60, YW, TURN0, TURN1, f)
        P["spine"] = (4, 0, 0)
    else:
        w = walk(hal, [(TURN1, HB0), (WALK1, HB1)], f, stride=0.6)
        P = {**w, **walk_body(w, amp=12, lean=7)}
    if f < TURN1:
        P.update(armkeys([(TURN0 - 2, A_RING), (TURN0 + 10, A_REST)], f, "R"))
        P.update(arm("L", *A_REST))
    P.update(fingers("R", **HANDS["fist"])); P.update(fingers("L", **HANDS["relax"]))
    lead = keyed([(TURN0 - 3, 0), (TURN0 + 3, -24), (TURN1 - 2, 0)], f)  # the eyes and the head go first
    P["neck"], P["head"] = (4, lead * 0.4, 0), (8, lead * 0.6, 0)
    return P


def h_rim(f):
    P = stand(hal, HB1, YW)
    down = keyed([(WALK1, 6), (c["wiped"] + 8, 26), (c["seven"] - 2, 26), (c["seven"] + 10, 8)], f)
    side = keyed([(c["seven"] + 4, 0), (c["seven"] + 18, 22), (c["rebuilt"] - 16, -20)], f)
    P["spine"], P["neck"], P["head"] = (4 + down * 0.2, 0, 0), (down * 0.4, side * 0.4, 0), (down * 0.6, side * 0.6, 0)
    fist_ = keyed([(WALK1, 0.35), (c["wiped"] + 6, 1.0)], f)
    for s in "LR":
        P.update(arm(s, 2, 9, 0, 10 + 10 * fist_, 0)); P.update(fingers(s, c=fist_, s=0.1, t=0.3 * (1 - fist_)))
    return P


def h_thrust(f):
    """The ring: a look, the fist drawn back, thrown at the bowl; then the whole of him swings the beam to his side."""
    P = stand(hal, HB1, YW)
    if f >= SWEEP0:
        P = mix(P, turn(hal, HB1, YW, YAW_M, SWEEP0, SWEEP1, f), ease(clamp((f - SWEEP0) / 4)))
    P.update(armkeys([(LOOK, A_REST), (LOOK + 5, A_RING), (BACK, A_BACK), (THR, A_THR), (SWEEP0, A_THR), (SWEEP1, (46, 8, 0, 62, 0)), (DAD1 + 2, (46, 8, 0, 62, 0)), (DAD1 + 12, A_REST)], f, "R"))  # round to his side, down at the ground there: not in his father's face
    P.update(armkeys([(LOOK, A_REST), (BACK, (20, 14, 0, 60, 0)), (THR, (-30, 20, 0, 50, 0)), (DAD1 + 2, (-30, 20, 0, 50, 0)), (DAD1 + 12, A_REST)], f, "L"))
    P.update(fingers("R", **HANDS["fist"])); P.update(fingers("L", **HANDS["fist" if f < DAD1 + 4 else "relax"]))
    lean = keyed([(LOOK, 4), (BACK, -8), (THR, 13), (THR + 8, 9), (DAD1, 6), (DAD1 + 12, -2)], f, back)
    shake = 0.7 * math.sin(f * 1.9) * clamp((f - THR) / 6) * clamp((SWEEP0 - f) / 10)  # the effort of it
    P["spine"], P["chest"] = (lean + shake, 0, 0), (lean * 0.3, 0, 0)
    P["hip_z"] = P.get("hip_z", 0.0) + keyed([(BACK - 3, 0.0), (BACK, -0.07), (THR, -0.04), (DAD1 + 10, 0.0)], f)
    nod = keyed([(LOOK, 6), (LOOK + 5, 18), (BACK, 10), (THR, -6), (c["green"] + 10, -12), (SWEEP0, -4)], f)
    P["neck"], P["head"] = (nod * 0.4 - lean * 0.3, 0, 0), (nod * 0.6 - lean * 0.3, 0, 0)
    return P


def h_dad(f):
    P = stand(hal, HB1, YAW_M)
    both(P, A_REST, "relax")
    tilt = keyed([(c["died"] + 2, 0), (c["died"] + 12, 9)], f)  # his head leans to the hand on his shoulder
    P["spine"], P["neck"], P["head"] = (-3, 0, 0), (2, 0, tilt * 0.4), (3, 0, tilt * 0.6)
    return P


def h_dry(f):
    P = stand(hal, HB1, YAW_M)
    P.update(armkeys([(DRY - 2, A_REST), (DRY + 5, A_RING), (c["ran"] + 20, A_RING), (c["ran"] + 30, A_REST)], f, "R"))
    P.update(armkeys([(REACH - 3, A_REST), (REACH + 6, A_REACH), (GONE + 4, A_REACH), (GONE + 16, A_REST)], f, "L"))
    P.update(fingers("R", **HANDS["fist"]))
    grab = keyed([(GONE - 2, 0.0), (GONE + 3, 1.0)], f)
    P.update(fingers("L", c=lerp(0.1, 1.0, grab) if f > REACH - 3 else 0.35, s=0.5 * (1 - grab), t=0.6 * (1 - grab)))
    nod = keyed([(DRY - 2, 3), (DRY + 6, 18), (REACH - 4, 18), (REACH, 0), (GONE + 4, 2), (GONE + 16, 22)], f)
    lean = keyed([(REACH - 3, -3), (REACH + 6, 9), (GONE + 4, 9), (GONE + 16, 5)], f)
    P["spine"], P["neck"], P["head"] = (lean, 0, 0), (nod * 0.4, 0, 0), (nod * 0.6, 0, 0)
    return P


def h_boss(f):
    P = stand(hal, HB1, YAW_M)
    P.update(armkeys([(BOSS0 - 4, A_REST), (BOSS0 + 2, A_HOLD), (PERS + 2, A_HOLD)], f, "R"))
    P.update(arm("L", *A_REST))
    P.update(fingers("R", **HANDS["fist"]))
    P.update(fingers("L", c=keyed([(PERS - 6, 0.35), (PERS, 1.0)], f), s=0.1, t=0.2))
    nod = keyed([(BOSS0 - 4, 22), (BOSS0 + 2, 12), (BOSS1 - 2, 6), (BOSS1 + 6, -26)], f)
    P["spine"], P["neck"], P["head"] = (keyed([(BOSS0, 5), (BOSS1 + 6, -5), (PERS - 4, -5), (PERS + 1, 3)], f), 0, 0), (nod * 0.4, 0, 0), (nod * 0.6, 0, 0)
    return P


def h_crouch(f):
    P = turn(hal, HB1, YAW_M, 90, SHUT0, UP, f)
    u = ease(clamp((f - SHUT0) / (UP - 1 - SHUT0)))
    P["hip_z"] = P.get("hip_z", 0.0) - 0.3 * u
    P["spine"], P["neck"], P["head"] = (26 * u, 0, 0), (-6 * u, 0, 0), (-10 * u, 0, 0)
    both(P, (lerp(4, -38, u), 14, 0, 30, 0), "fist")
    return P


def h_fly(f):
    P = carried(hal, fly(f), 90, keyed([(UP, 8), (UP + 7, 76)], f), tuck=keyed([(UP, 0.5), (UP + 6, 0.05)], f), split=0.25)
    P.update(arm("R", 165, 6, 0, 4, 0)); P.update(arm("L", -12, 10, 0, 12, 0))
    P.update(fingers("R", **HANDS["fist"])); P.update(fingers("L", **HANDS["fist"]))
    P["spine"], P["neck"], P["head"] = (-8, 0, 0), (-18, 0, 0), (-26, 0, 0)
    return P


def hal_pose(f):
    P = seq(f, [(-99, h_ring, 0), (TURN0, h_turnwalk, 4), (WALK1, h_rim, 6), (LOOK - 1, h_thrust, 5), (DAD1 + 10, h_dad, 8), (DRY - 2, h_dry, 5),
                (BOSS0 - 4, h_boss, 6), (SHUT0 + 1, h_crouch, 4), (UP, h_fly, 3)])
    return breathe(P, f, 0.0, 0.0 if f >= UP else 1.0)


def hal_face(f):
    mood = step([(R0, "sad"), (BACK - 2, "angry"), (c["green"] + 18, "wide"), (c["dad"] + 6, "happy"), (c["died"] - 2, "sad"), (DRY + 4, "wide"), (GONE + 8, "sad"), (BOSS1, "neutral"), (PERS - 2, "angry")], f)
    mouth = "grit" if BACK <= f < c["green"] + 18 or f >= SHUT0 else "smile" if c["died"] - 2 <= f < DRY + 4 else None
    shut = keyed([(c["wiped"], 0), (c["wiped"] + 4, 1), (c["wiped"] + 16, 1), (c["wiped"] + 20, 0)], f)
    hal.act(f, rings=1, mood=mood, mouth=mouth, blink=max(shut, blinks(f, 5)), wide=max(pulse(f, DRY + 6), pulse(f, c["dad"] - 2)), brow=0.6 if c["died"] - 2 <= f < DRY else 0.0)


Animator(hal).bake(R0, R1, hal_pose, hal_face)


# ------------------------------------------------------------------ his father, in green light (the rig stands at MP: it grows and thins from its own feet)
dad.rig.ob.location = (MP[0], MP[1], 0.0)


def dad_pose(f):
    P = stand(dad, (0, 0), YAW_D)
    P.update(armkeys([(ON0 - 10, A_REST), (ON0 - 2, (108, 20, 0, 50, -28)), (ON1, (70, 4, 0, 40, -28)), (OFF0, (70, 4, 0, 40, -28)), (OFF1 + 4, (40, 8, 30, 96, 0)), (THIN1, (40, 8, 30, 96, 0))], f, "R"))  # on his son's shoulder; then he looks at that hand
    P.update(arm("L", *A_REST))
    P.update(fingers("R", c=-0.12, s=0.2, t=0.7) if f < OFF1 else fingers("R", **HANDS["open"])); P.update(fingers("L", **HANDS["relax"]))  # a flat hand ON his shoulder
    nod = keyed([(DAD1, -4), (ON1, 2), (OFF0, 2), (OFF1 + 6, 20)], f)
    P["spine"], P["neck"], P["head"] = (1, 0, 0), (nod * 0.4, 0, 0), (nod * 0.6, 0, 0)
    return breathe(P, f, 1.7)


def dad_face(f):
    dad.act(f, mood="happy" if f < OFF0 else "sad", mouth="smile" if f < OFF0 else None, blink=blinks(f, 11))


Animator(dad).bake(R0, R1, dad_pose, dad_face)
for f in range(R0 - 1, R1 + 1):
    if f < DAD0 or f > GONE:
        s = (0.0, 0.0, 0.0)
    elif f <= DAD1:
        u = back((f - DAD0) / (DAD1 - DAD0))
        s = (lerp(0.25, 1.0, u), lerp(0.25, 1.0, u), u)
    elif f < THIN0:
        s = (1.0, 1.0, 1.0)
    elif f <= THIN1:
        u = ease((f - THIN0) / (THIN1 - THIN0))
        s = (lerp(1.0, 0.03, u),) * 2 + (1.0,)
    else:
        s = (0.03, 0.03, 1.0 - ease((f - THIN1) / (GONE - THIN1)))
    key_tr(dad.rig.ob, f, scale=s)

contacts([(dad, "", "R", [(ON0, 0.0), (ON1, 1.0), (OFF0, 1.0), (OFF1, 0.0)], surf(hal, lambda f: on_bone(hal, "shoulder.L", (0, 0, 0), 0.8) + Vector((0, 0, 0.12)), pat=r"^(torso|ua\.L)$", off=0.075), 0.0)], range(ON0 - 2, OFF1 + 3), "CONTACT shoulder")


# ------------------------------------------------------------------ the Guardian's image: out of the ring, back into it
def holo_pose(f):
    P = stand(holo, (0, 0), yaw_to(xy(GP), HB1))
    wag = 14 * math.sin(f * 0.8) if BOSS1 < f < PERS - 10 else 0.0
    P.update(armkeys([(BOSS0, A_REST), (BOSS1, (48, 26, 0, 70, 0)), (PERS - 10, (48, 26, 0, 70, 0)), (PERS - 3, (56, 4, 0, 12, 18)), (SHUT1, (56, 4, 0, 12, 18))], f, "R"))
    fa = P["forearm.R"]
    P["forearm.R"] = (fa[0] + wag, fa[1], fa[2])
    P.update(arm("L", -10, 10, 0, 30, 0))
    P.update(fingers("R", **HANDS["point"])); P.update(fingers("L", **HANDS["relax"]))
    P["spine"], P["neck"], P["head"] = (8, 0, 0), (8, 0, 0), (12 + 3 * math.sin(f * 0.4), 0, 0)
    return P


def holo_face(f):
    holo.act(f, mood="angry", talk=talk_amount(f, BOSS1, PERS + 2), blink=blinks(f, 23))


Animator(holo).bake(R0, R1, holo_pose, holo_face)
sc = bpy.context.scene
fist_at = lambda f: on_bone(hal, "hand.R", (0, 0, 0), 1.0)
for f in range(R0 - 1, R1 + 1):
    if f < BOSS0 or f > SHUT1:
        key_tr(holo.rig.ob, f, scale=0.0)
        continue
    sc.frame_set(f)
    u = back(clamp((f - BOSS0) / (BOSS1 - BOSS0)), 1.0) * (1 - ease(clamp((f - SHUT0) / (SHUT1 - SHUT0))))
    key_tr(holo.rig.ob, f, loc=fist_at(f).lerp(GP + Vector((0, 0, 0.04 * math.sin(f * 0.21))), min(1.0, u)), scale=G_K * max(u, 0.001))

# ------------------------------------------------------------------ ring light: the beam, the towers, the ring itself
def aim(f):
    """Where the beam ends: down his arm into the bowl; swung round onto the spot where his father stands up."""
    a, b = on_bone(hal, "forearm.R", (0, 0, 0), 0.0), on_bone(hal, "forearm.R", (0, 0, 0), 1.0)
    far = b + (b - a).normalized() * keyed([(THR, 0.05), (THR + 6, 15.0), (SWEEP0, 15.0), (SWEEP1, 1.0)], f)
    return far.lerp(Vector((MP[0], MP[1], 0.04)), ease(clamp((f - SWEEP0) / (SWEEP1 - SWEEP0))))  # the ground he stands up out of


beam("build", 0.045, fist_at, aim, range(THR - 2, DAD1 + 8), lambda f: keyed([(THR - 1, 0.0), (THR + 2, 1.0), (DAD1, 1.0), (DAD1 + 5, 0.0)], f) * (1 + 0.15 * math.sin(f * 1.3)))
beam("image", 0.03, fist_at, lambda f: holo.rig.ob.matrix_world.translation + Vector((0, 0, 0.12)), range(BOSS0 - 1, SHUT1 + 2), lambda f: keyed([(BOSS0, 0.0), (BOSS0 + 3, 1.0), (SHUT1 - 2, 1.0), (SHUT1, 0.0)], f))
for root, d in towers:
    up0, dn0 = c["rebuilt"] + 6 + (d - 9.5) * 0.85, DRY + 6 + (62 - d) * 0.45
    for f in range(R0 - 1, R1 + 1):
        z = back(clamp((f - up0) / 16), 1.1) * (1 - ease(clamp((f - dn0) / 12)))
        key_tr(root, f, scale=(1.0, 1.0, max(z, 0.0)) if z > 0 else 0.0)
lamp = kit.light("POINT", K.T(xy(on(16, 0)), 10.0), H.GLOW, 0, size=4.0, name="city-light", shadow=False)
for f, e in ((R0, 0), (c["rebuilt"] + 6, 0), (c["rebuilt"] + 52, 90000), (DRY + 6, 90000), (DRY + 34, 0), (R1, 0)):
    energy_key(lamp, f, e)
ring = G.ring_mat()
for f in range(R0 - 1, R1 + 1):
    k = 1.5
    if DRY - 4 <= f < BOSS0 - 2:
        k = max(0.05, 1.5 * (0.25 + 0.75 * abs(math.sin(f * 1.3))) * (1 - clamp((f - DRY + 4) / 24)))
    elif f >= BOSS0 - 2:
        k = lerp(0.05, 2.0, clamp((f - BOSS0 + 2) / 6))
    glow_key(ring, f, k)

# ------------------------------------------------------------------ the camera: one take, always travelling
cam = lambda d, side, z: tuple(on(d, side) + Vector((0, 0, z)))
head = lambda f: tuple(Vector((HB1[0], HB1[1], 1.62)))
# What it looks at stays within a couple of metres of him: the Glide blends the look point, and a far one throws him out of frame.
KEYS = join("ab", "in", lambda f: (HB0[0], HB0[1], 0.0)) + [
    (TURN1, cam(-4.6, 0.7, 1.7), cam(-2.3, 0.3, 1.4), 26),                  # he turns away from us
    (WALK1 - 4, cam(-3.3, 0.35, 1.8), cam(0.6, 0.0, 1.1), 22),              # after him to the edge
    (c["wiped"] + 10, cam(-1.7, 0.45, 1.95), cam(1.6, -0.1, 1.15), 21),     # over his shoulder: the crater
    (c["seven"] + 16, cam(-3.6, 0.5, 4.4), cam(1.5, 0.0, 0.6), 20),         # up: how big it is
    (c["seven"] + 28, cam(-0.8, 2.2, 2.4), cam(0.2, 0.0, 1.4), 24),         # round and down
    (LOOK + 4, cam(1.2, 1.7, 1.6), cam(0.0, 0.0, 1.5), 28),                 # his face and the ring
    (THR + 6, cam(-1.6, 2.0, 1.6), cam(0.3, 0.0, 1.35), 22),                # back: the beam goes out
    (c["green"] + 10, cam(-3.2, 0.5, 0.8), cam(1.5, 0.0, 2.6), 20),         # low behind him: the towers stand up
    (c["dad"] - 8, cam(-2.6, 0.4, 1.5), cam(0.0, 0.4, 1.35), 24),           # the two of them
    (c["died"] + 8, cam(-0.5, 1.5, 1.62), cam(0.0, 0.05, 1.6), 32),         # past his father's shoulder to his face
    (DRY + 12, cam(-2.5, 0.6, 1.6), cam(0.3, 0.4, 1.5), 24),                # back: the city sinks, his father thins
    (GONE + 10, cam(-1.8, 0.5, 1.5), cam(0.0, 0.3, 1.4), 28),               # his hand shut on nothing
    (BOSS1 + 6, cam(-3.6, 0.6, 1.0), cam(0.0, 0.75, 1.9), 22),              # low: the image over him
    (PERS, cam(-3.2, 0.9, 1.1), cam(0.0, 0.7, 1.85), 23),
    (UP, (0.8, -3.6, 1.5), (0.15, 0.0, 1.2), 24),                           # round for the take-off
] + join("bc", "out", fly, lead=10)


def focus(f):
    if f >= UP:
        return fly(f)
    r = hal_pose(f)["root"]
    return Vector((r[0], r[1], 1.55))


S["watch"] = lambda f: focus(f) + Vector((0, 0, 0.0 if f >= UP else 0.1))
Glide(S["cam"], [KEYS], focus=focus, fstop=4.0, soft=5.0).bake([(R0, R1)])
