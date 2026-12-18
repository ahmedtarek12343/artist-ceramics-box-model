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
from halcommon import C as c, seq, carried, both, breathe, beam, key_tr, glow_key, energy_key, join, kf, armseq, strike
import kit
import cast_hal as G
import coast as K
from cast3d import arm, fingers, HANDS, stand, walk, walk_body, keyed, ease, back, Animator, turn, blinks, lerp, clamp, armkeys
from v4common import step, pulse, yaw_to, on_bone, contacts, surf, Glide, talk_amount, mix

K.build()
towers = K.city()
G.C.SHEEN = (S.get("sheen", (0.13,))[0], 0.32, ("leg", "shin", "boot", "arm", "glove"))  # a band of highlight on the limbs (on the chest it was a pale smear over the lantern)
G.C.RIM = ("#FFD9A8", tuple(K.SUN), 0.7)  # the low sun behind him: a warm edge of light on every body
hal, dad, holo = G.Hal(), G.Martin(), G.Guardian("holo")
G.constructify(holo, "holo", period=(0.5, 0.5, 0.09), lead=0.3, grid=0.0)  # an image sent from Oa: his own colours, unlit, a pale edge of light (the lattice it is drawn with stayed on him as green stripes: the owner, on v6)
R0, R1 = H.span("b")
xy = lambda v: (v.x, v.y)
on = K.on
lin = lambda t: clamp(t)

# ------------------------------------------------------------------ marks and moments (every one from a cue)
HB0, HB1 = xy(on(-2.4, 0.3)), (0.0, 0.0)  # where the join finds him; where the road stops
YW = yaw_to(HB0, HB1)  # facing the crater
MP = xy(on(0.15, 0.69))  # his father, at his left hand
YAW_M, YAW_D = yaw_to(HB1, MP), yaw_to(MP, HB1)
GP = on(0.25, 1.1) + Vector((0, 0, 1.4))  # the Guardian's image hangs here (its feet)
G_K = 1.5
TURN0, TURN1, WALK1 = c["city"] + 8, c["city"] + 24, c["wiped"] + 2
LOOK, BACK, THR = c["rebuilt"] - 18, c["rebuilt"] - 3, c["rebuilt"] + 2  # his eyes go to the ring; the fist is back; it is thrown
RAISE1 = c["green"] - 8                            # his arm is all the way up: the far towers stand
OFFB0, OFFB1 = c["green"] + 4, c["green"] + 10      # the beam that built the city goes out
SWEEP0, SWEEP1 = c["dad"] - 30, c["dad"] - 20      # he turns to his side, his fist coming up again
B2 = c["dad"] - 18                                 # a NEW beam, for his father
DAD0, DAD1 = c["dad"] - 16, c["dad"] + 4
ON0, ON1 = c["died"] - 6, c["died"] + 2
DRY = c["dry"]
OFF0, OFF1 = DRY + 8, DRY + 14
THIN0, THIN1, GONE = c["ran"] - 2, c["ran"] + 8, c["ran"] + 14
REACH = GONE - 3  # he reaches for his father as the last of him goes: his hand shuts on nothing
BOSS0, BOSS1 = c["bosses"] - 3, c["bosses"] + 9
PERS = c["personal"]
PROUD, CITYOUT = c["proud"], c["cityout"]  # his father starts to say it; "and the city went with it"
PULL0, PULL1 = PERS - 22, PERS - 10  # he has heard enough: his fist comes down; he turns his back on it
OUT1 = PULL1 + 12                     # the image is undrawn behind him
CR0 = PULL1  # his knees start to bend
J = H.JOIN["bc"]["f0"]
UP = J - 13  # his feet leave the road

A_REST, A_RING = H.A_REST, H.A_RING
A_BACK, A_THR, A_REACH = (-25, 16, 0, 95, 0), (64, 6, -30, 6, 0), (60, -24, 0, 64, 0)  # (the reach: across to the middle of his father's chest, and short of it)  # the thrust points down into the bowl, where the beam lands
A_HOLD = (84, 8, -20, 14, 0)  # the ring thrust up at the image: he pulls its light into it
A_LOW = (14, 12, 0, 50, 0)  # the fist half down, forgotten
A_DRAW = S.get("draw", (-10, 14, 50, 112, 0))  # the fist before his own belt, the forearm across him: the ring looks at the chest of the man it draws (tried on the built set: 22 degrees off it or less)
A_AIM0 = S.get("aim0", (50, 8, 0, 8, 0))    # thrown LOW: the ring looks at the floor of the bowl before him
A_AIM1 = S.get("aim1", (128, 8, 0, 8, 0))   # ... and he raises it, slowly, all the way up over the far side: the city stands up under it


def fly(f):
    """His hips as he goes: out of the crouch, straight up, faster and faster (nobody is suddenly in the air)."""
    return Vector((HB1[0], HB1[1], hal.hip_z - 0.3 + 0.5 * 0.04 * max(0.0, f - UP) ** 2))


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
    down = keyed([(WALK1, 6), (c["wiped"] + 8, 14), (c["seven"] - 2, 14), (c["seven"] + 8, 28), (LOOK - 12, 28), (LOOK - 2, 8)], f)
    side = keyed([(c["wiped"] + 8, 0), (c["wiped"] + 24, 20), (c["seven"] - 6, -16), (c["seven"] + 6, 0), (LOOK - 10, 0), (LOOK - 3, -20)], f)
    P["spine"], P["neck"], P["head"] = (4 + down * 0.2, 0, 0), (down * 0.4, side * 0.4, 0), (down * 0.6, side * 0.6, 0)
    fist_ = keyed([(WALK1, 0.35), (c["wiped"] + 6, 1.0)], f)
    for s in "LR":
        P.update(arm(s, 2, 9, 0, 10 + 10 * fist_, 0)); P.update(fingers(s, c=fist_, s=0.1, t=0.3 * (1 - fist_)))
    return P


def h_thrust(f):
    """The ring: a look, the fist drawn back and thrown low at the bowl; then he RAISES it, from the bottom up, and the
    city stands up under the beam. It goes out. He turns to his side and the fist comes up again: a new beam, his father."""
    on_ = keyed([(BACK - 2, 0), (THR, 1), (OFFB1, 1), (SWEEP0, 0)], f)
    P = stand(hal, HB1, YW, wide=1.0 + 0.35 * on_, step=-0.22 * on_)  # he steps into it
    if f >= SWEEP0:
        P = mix(P, turn(hal, HB1, YW, YAW_M, SWEEP0, SWEEP1, f), ease(clamp((f - SWEEP0) / 4)))
    P.update(armseq([(LOOK, A_REST), (LOOK + 8, A_RING), (BACK - 5, A_RING), (BACK, A_BACK), (THR, A_AIM0, strike), (THR + 4, A_AIM0), (RAISE1, A_AIM1, ease), (OFFB1, A_AIM1), (SWEEP0 + 2, A_LOW),
                     (SWEEP1 + 2, A_DRAW), (DAD1 + 2, A_DRAW), (DAD1 + 16, A_REST)], f, "R"))
    P.update(armseq([(LOOK, A_REST), (BACK + 1, (20, 14, 0, 60, 0)), (THR + 3, (-22, 26, 0, 34, 0)), (RAISE1 + 4, (-30, 20, 0, 24, 0)), (OFFB1 + 6, A_REST)], f, "L"))  # the other arm back and out: his weight against the beam (it comes after the fist, and stops after it)
    P.update(fingers("R", **HANDS["fist"])); P.update(fingers("L", **HANDS["fist" if f < OFFB1 + 2 else "relax"]))
    lean = keyed([(LOOK, 4), (BACK, -10), (THR, 16), (RAISE1, -7), (OFFB1, -4), (SWEEP1, 4), (DAD1, 6), (DAD1 + 12, -2)], f)
    shake = 0.7 * math.sin(f * 1.9) * clamp((f - THR) / 6) * clamp((OFFB0 - f) / 10)  # the effort of it
    P["spine"], P["chest"] = (lean + shake, 0, 0), (lean * 0.3, 0, 0)
    P["hip_z"] = P.get("hip_z", 0.0) + keyed([(BACK - 3, 0.0), (BACK, -0.07), (THR, -0.05), (RAISE1, 0.0)], f)
    nod = keyed([(LOOK, 6), (LOOK + 6, 18), (BACK, 10), (THR, 10), (RAISE1, -24), (OFFB1, -20), (SWEEP0 + 4, 0), (SWEEP1, -2)], f)  # his eyes go where the ring points: down into the bowl, then up the towers
    P["neck"], P["head"] = (nod * 0.4 - lean * 0.3, 0, 0), (nod * 0.6 - lean * 0.3, 0, 0)
    return P


def h_dad(f):
    P = stand(hal, HB1, YAW_M)
    both(P, A_REST, "relax")
    tilt = keyed([(c["died"] + 2, 0), (c["died"] + 12, 9)], f)  # his head leans to the hand on his shoulder
    yes = keyed([(PROUD + 44, 0), (PROUD + 52, 1), (PROUD + 62, 0), (PROUD + 70, 0.6), (PROUD + 80, 0)], f)  # he nods, as a boy does who is told it at last
    P["spine"], P["neck"], P["head"] = (-3, 0, 0), (2 + 3 * yes, 0, tilt * 0.4), (3 + 6 * yes, 0, tilt * 0.6)
    return P


def h_dry(f):
    P = stand(hal, HB1, YAW_M)
    P.update(armseq([(DRY - 2, A_REST), (DRY + 8, A_RING), (THIN0, A_RING), (THIN0 + 16, A_LOW)], f, "R"))  # his eyes on the ring; then it sinks, slowly, forgotten
    P.update(armseq([(REACH - 3, A_REST), (REACH + 8, A_REACH), (GONE + 8, A_REACH), (GONE + 24, A_REST)], f, "L"))
    P.update(fingers("R", **HANDS["fist"]))
    grab = keyed([(GONE - 2, 0.0), (GONE + 4, 1.0)], f)
    P.update(fingers("L", c=lerp(0.1, 1.0, grab) if f > REACH - 3 else 0.35, s=0.5 * (1 - grab), t=0.6 * (1 - grab)))
    nod = keyed([(DRY - 2, 3), (DRY + 8, 18), (REACH - 4, 18), (REACH + 4, 0), (GONE + 6, 2), (CITYOUT - 2, -6), (CITYOUT + 24, -8), (CITYOUT + 42, 20)], f)
    lean = keyed([(REACH - 3, -3), (REACH + 8, 9), (GONE + 8, 9), (GONE + 22, 5)], f)
    away = keyed([(CITYOUT - 8, 0), (CITYOUT + 4, -34), (CITYOUT + 24, -38), (CITYOUT + 42, 0)], f)  # his head goes round to the towers as they go out
    P["spine"], P["neck"], P["head"] = (lean, 0, 0), (nod * 0.4, away * 0.4, 0), (nod * 0.6, away * 0.6, 0)
    return P


def h_boss(f):
    """The ring lights by itself: his eyes go to it, then up at the image over him. He hears it out; his fist comes
    down and both hands shut."""
    P = stand(hal, HB1, YAW_M)
    P.update(armseq([(BOSS0 - 4, A_LOW), (BOSS0 + 8, A_RING), (BOSS1 + 12, A_RING), (PULL0, A_LOW), (PULL1 + 2, A_LOW)], f, "R"))
    P.update(arm("L", *A_REST))
    P.update(fingers("R", **HANDS["fist"]))
    P.update(fingers("L", c=keyed([(PULL0 - 10, 0.35), (PULL0 - 2, 1.0)], f), s=0.1, t=0.2))
    nod = keyed([(BOSS0 - 4, 22), (BOSS0 + 3, 12), (BOSS1 - 2, 6), (BOSS1 + 7, -26), (PULL0, -26), (PULL1, -8)], f)  # at the end he looks away from it
    P["spine"], P["neck"], P["head"] = (keyed([(BOSS0, 5), (BOSS1 + 6, -5), (PULL0 - 4, -5), (PULL0 + 4, 3)], f), 0, 0), (nod * 0.4, 0, 0), (nod * 0.6, 0, 0)
    return P


def h_crouch(f):
    """He turns his back on it, to us; his eyes go up to the sky first; his knees bend and his arms go back: he is going to jump."""
    P = turn(hal, HB1, YAW_M, 90, CR0, UP - 3, f)
    u = ease(clamp((f - CR0 - 4) / (UP - 3 - CR0 - 4)))
    ul = ease(clamp((f - CR0 - 3) / 8))
    P["hip_z"] = P.get("hip_z", 0.0) - 0.3 * u
    P["spine"], P["neck"], P["head"] = (26 * u, 0, 0), (-14 * ul, 0, 0), (-30 * ul, 0, 0)
    P.update(armseq([(CR0, A_LOW), (CR0 + 8, (10, 14, 0, 40, 0)), (UP - 2, (-38, 14, 0, 30, 0))], f, "R"))
    P.update(armseq([(CR0, A_REST), (CR0 + 7, A_REST), (UP - 2, (-38, 14, 0, 30, 0))], f, "L"))
    P.update(fingers("R", **HANDS["fist"])); P.update(fingers("L", **HANDS["fist"]))
    return P


def h_fly(f):
    """The push: his legs straighten under him, one fist goes up, and he follows it."""
    u = ease(clamp((f - UP + 2) / 7))
    P = carried(hal, fly(f), 90, -4 * u, tuck=keyed([(UP - 2, 0.5), (UP + 5, 0.0)], f), split=0.15 * u)
    P.update(armseq([(UP - 2, (-38, 14, 0, 30, 0)), (UP + 8, H.A_SKY["R"])], f, "R")); P.update(armseq([(UP - 2, (-38, 14, 0, 30, 0)), (UP + 11, H.A_SKY["L"])], f, "L"))  # the other arm a beat behind
    P.update(fingers("R", **HANDS["fist"])); P.update(fingers("L", **HANDS["fist"]))
    P["spine"], P["neck"], P["head"] = (26 - 32 * u, 0, 0), (-14 - 2 * u, 0, 0), (-30 + 6 * u, 0, 0)  # his eyes where he is going: up, at us
    return P


def hal_pose(f):
    P = seq(f, [(-99, h_ring, 0), (TURN0, h_turnwalk, 6), (WALK1, h_rim, 8), (LOOK - 1, h_thrust, 8), (DAD1 + 10, h_dad, 10), (DRY - 2, h_dry, 8),
                (BOSS0 - 4, h_boss, 8), (CR0, h_crouch, 6), (UP - 2, h_fly, 4)])
    return breathe(P, f, 0.0, 0.0 if f >= UP else 1.0)


def hal_face(f):
    mood = step([(R0, "sad"), (BACK - 2, "angry"), (c["green"] + 18, "wide"), (c["dad"] + 6, "happy"), (c["died"] - 2, "sad"), (DRY + 4, "wide"), (GONE + 8, "sad"), (BOSS1, "neutral"), (PULL0 - 4, "angry")], f)
    mouth = "grit" if BACK <= f < c["green"] + 18 or f >= PULL0 else "smile" if c["died"] - 2 <= f < DRY + 4 else None
    shut = keyed([(c["seven"] + 2, 0), (c["seven"] + 7, 1), (LOOK - 10, 1), (LOOK - 5, 0)], f)
    hal.act(f, rings=1, mood=mood, mouth=mouth, blink=max(shut, blinks(f, 5)), wide=max(pulse(f, DRY + 6), pulse(f, c["dad"] - 2)), brow=0.6 if c["died"] - 2 <= f < DRY else 0.0)


Animator(hal).bake(R0, R1, hal_pose, hal_face)


# ------------------------------------------------------------------ his father, in green light (the rig stands at MP: it grows and thins from its own feet)
dad.rig.ob.location = (MP[0], MP[1], 0.0)


def dad_pose(f):
    P = stand(dad, (0, 0), YAW_D)
    P.update(armkeys([(ON0 - 18, A_REST), (ON0 - 9, (20, 48, 0, 110, 0)), (ON0 - 2, (56, 46, 0, 108, -28)), (ON1, (56, 46, 0, 108, -28)), (OFF0, (56, 46, 0, 108, -28)), (OFF1 + 4, (40, 8, 30, 96, 0)), (THIN0 + 4, (40, 8, 30, 96, 0)), (THIN0 + 11, A_REST)], f, "R"))  # on his son's shoulder; then he looks at that hand
    P.update(arm("L", *A_REST))
    P.update(fingers("R", c=keyed([(ON1 + 2, 0.05), (ON1 + 8, 0.4)], f), s=0.0, t=0.15) if f < OFF1 else fingers("R", **HANDS["open"])); P.update(fingers("L", **HANDS["relax"]))  # a flat hand ON his shoulder
    nod = keyed([(DAD1, -4), (ON1, 2), (OFF0, 2), (OFF1 + 6, 20)], f) + (2.5 * math.sin(f * 0.31) + 1.5 * math.sin(f * 0.83) if PROUD <= f < DRY else 0.0)  # his head moves as he talks
    P["spine"], P["neck"], P["head"] = (1 + 8 * keyed([(ON0 - 4, 0), (ON1, 1), (OFF0, 1), (OFF1 + 4, 0)], f), 0, 0), (nod * 0.4, 0, 0), (nod * 0.6, 0, 0)
    return breathe(P, f, 1.7)


def dad_face(f):
    said = PROUD <= f < THIN0 + 4  # he is still saying it as he goes
    dad.act(f, mood="happy" if f < OFF0 else "sad", mouth=None if said else "smile" if f < OFF0 else None, talk=talk_amount(f, PROUD, THIN0 + 4) if said else 0.0, blink=blinks(f, 11))


Animator(dad).bake(R0, R1, dad_pose, dad_face)
for f in range(R0 - 1, R1 + 1):
    key_tr(dad.rig.ob, f, scale=1.0 if DAD0 - 1 <= f <= GONE - 1 else 0.0)  # (by GONE nothing of him is drawn: he is not there for a hand to be in)
    h = lerp(-0.5, 2.3, ease(clamp((f - DAD0) / (DAD1 - DAD0)))) if f < THIN0 else lerp(2.3, -0.6, ease(clamp((f - THIN0) / (GONE - THIN0))))
    if THIN0 - 14 <= f < THIN0:
        h -= 0.5 * abs(math.sin(f * 0.45)) * clamp((f - THIN0 + 14) / 10)  # the ring is failing: his head and shoulders come and go
    G.build_key("martin", f, h)

_dsh = lambda: dad.rig.ob.matrix_world @ dad.rig.ob.pose.bones["upperarm.R"].head
def _cap(f):  # the outside of his son's near shoulder, on the father's side of it: below the chin, where we can see the hand
    p = on_bone(hal, "upperarm.L", (0, 0, 0), 0.22)
    return p + (_dsh() - p).normalized() * 0.16
contacts([(dad, "", "R", [(ON0, 0.0), (ON1, 1.0), (OFF0, 1.0), (OFF1, 0.0)], surf(hal, _cap, pat=r"^(delt|ua)\.L$", off=0.095), S.get("capoff", (0.07,))[0])], range(ON0 - 2, OFF1 + 3), "CONTACT shoulder")  # (he is a head shorter: his palm stops short, so his fingers lie on the shoulder and not in the chest)


# ------------------------------------------------------------------ the Guardian's image: out of the ring, back into it
def holo_pose(f):
    P = stand(holo, (0, 0), yaw_to(xy(GP), HB1))
    W0, W1 = BOSS1 + 34, PULL0 - 10
    wag = 14 * math.sin(f * 0.8) * clamp((f - W0) / 4) * clamp((W1 - f) / 4)
    P.update(armkeys([(BOSS0, A_REST), (BOSS1, (56, 4, 0, 12, 18)), (W0 - 10, (56, 4, 0, 12, 18)), (W0, (48, 26, 0, 70, 0)), (W1, (48, 26, 0, 70, 0)), (PULL0 + 2, S.get("up", (112, 38, 0, 8, 0))), (OUT1, S.get("up", (112, 38, 0, 8, 0)))], f, "R"))  # it points down at the ring on his fist; the finger wags; then the arm goes up: come in
    fa = P["forearm.R"]
    P["forearm.R"] = (fa[0] + wag, fa[1], fa[2])
    P.update(arm("L", -10, 10, 0, 30, 0))
    P.update(fingers("R", **HANDS["point"])); P.update(fingers("L", **HANDS["relax"]))
    P["spine"], P["neck"], P["head"] = (8, 0, 0), (8, 0, 0), (12 + 3 * math.sin(f * 0.4), 0, 0)
    return P


def holo_face(f):
    holo.act(f, mood="angry", talk=talk_amount(f, BOSS1, PULL1), blink=blinks(f, 23))


Animator(holo).bake(R0, R1, holo_pose, holo_face)
sc = bpy.context.scene
fist_at = lambda f: H.ring_at(hal, "R")  # his light comes out of the RING, not out of the back of his hand
for f in range(R0 - 1, R1 + 1):
    if f < BOSS0 or f > OUT1:
        key_tr(holo.rig.ob, f, loc=GP, scale=0.0)
        continue
    key_tr(holo.rig.ob, f, loc=GP + Vector((0, 0, 0.04 * math.sin(f * 0.21))), scale=G_K)
    top = GP.z + 1.3 * G_K * 1.05
    h = lerp(GP.z - 0.4, top, clamp((f - BOSS0) / (BOSS1 - BOSS0))) if f < PULL1 else lerp(top, GP.z - 0.8, clamp((f - PULL1) / (OUT1 - PULL1)))  # drawn from its feet up; undrawn from its head down
    G.build_key("holo", f, h)

# ------------------------------------------------------------------ ring light: the beam, the streets, the towers, the ring itself
HIT0 = THR + 3  # the beam lands in the bowl
ring_n = lambda: (H.ring_at(hal, "R", out=1.0) - H.ring_at(hal, "R", out=0.0)).normalized()  # the way the ring's face looks


def aim(f):
    """Where the city's beam ends: straight out of the ring's FACE, wherever he points it: the floor of the bowl first,
    then up and over the far side as he raises it."""
    a, n = fist_at(f), ring_n()
    return a + n * (min(160.0, (a.z - K.HITP.z) / -n.z) if n.z < -0.02 else 160.0)


DADC = Vector((MP[0], MP[1], 1.22))  # his father's chest
strain = lambda f: 1 + 0.2 * math.sin(f * 1.3) + 0.1 * math.sin(f * 3.1)
beam("build", 0.06, fist_at, aim, range(THR - 2, OFFB1 + 2), lambda f: keyed([(THR - 1, 0.0), (THR + 2, 1.0), (OFFB0, 1.0), (OFFB1, 0.0)], f) * strain(f), r0=0.014)
beam("draw", 0.03, fist_at, lambda f: fist_at(f) + ring_n() * max(0.2, (DADC - fist_at(f)).dot(ring_n())), range(B2 - 2, DAD1 + 8), lambda f: keyed([(B2 - 1, 0.0), (B2 + 2, 1.0), (DAD1, 1.0), (DAD1 + 5, 0.0)], f) * strain(f), r0=0.012)
for f in (THR + 4, (THR + RAISE1) // 2, RAISE1, B2 + 4, DAD1):
    sc.frame_set(f)
    n, a = ring_n(), fist_at(f)
    print("RINGAIM", f, "ring looks", tuple(round(v, 2) for v in n), "beam off it by", round(math.degrees(n.angle((aim(f) if f <= RAISE1 else DADC) - a)), 1), "deg; fist to his chest", round((DADC - a).length, 2))
# a small hot heart ON the ring's face (a ball as big as the fist hid the ring and the beam's start: "starting from outside his ring")
H.flare("ringflare", fist_at, range(R0 - 1, R1 + 1), lambda f: max(keyed([(BACK - 2, 0.0), (BACK + 2, 0.5), (THR, 1.5), (THR + 6, 1.0), (OFFB0, 1.0), (OFFB1, 0.0), (B2 - 2, 0.0), (B2 + 1, 1.0), (DAD1, 1.0), (DAD1 + 6, 0.0)], f) * strain(f) if f < DRY - 6 else 0.0,
                                                                  keyed([(BOSS0 - 3, 0.0), (BOSS0 + 2, 0.7), (PULL0, 0.6), (PULL1, 0.3), (R1, 0.3)], f)), r=0.016, watts=300.0)
H.flare("hit", lambda f: K.HITP + Vector((0, 0, 0.3)), range(THR, CITYOUT + 30), lambda f: keyed([(HIT0 - 1, 0.0), (HIT0 + 2, 9.0), (HIT0 + 10, 4.0), (CITYOUT - 6, 4.0), (CITYOUT + 20, 0.0)], f) * strain(f), r=0.12, watts=6000.0)
R_MAX = 80.0
run = lambda f: R_MAX * ease(clamp((f - HIT0) / 30)) * (1 - ease(clamp((f - CITYOUT + 4) / 26)))  # the streets run out from where it landed; when the ring fails they run back
for f in range(R0 - 1, R1 + 1):
    G.build_key("streets", f, run(f))
for grp, z0, z1, dist in towers:
    up0 = HIT0 + 4 + 28 * dist / R_MAX
    dn0 = CITYOUT - 8 + 20 * kit.rnd("dn" + grp)
    for f in range(R0 - 1, R1 + 1):
        h = lerp(z0 - 8.0, z1 + 0.5, ease(clamp((f - up0) / 26))) if f < dn0 else lerp(z1 + 0.5, z0 - 8.0, clamp((f - dn0) / 16) ** 2)
        if DRY - 6 <= f < dn0:
            h -= (z1 - z0) * 0.3 * abs(math.sin(f * 0.4 + dist)) * clamp((f - DRY + 6) / 8)  # the ring gutters: the tops come and go
        G.build_key(grp, f, h)
lamp = kit.light("POINT", K.T(xy(on(16, 0)), 10.0), H.GLOW, 0, size=4.0, name="city-light", shadow=False)
for f, e in ((R0, 0), (c["rebuilt"] + 6, 0), (c["rebuilt"] + 52, 60000), (DRY + 6, 60000), (GONE, 42000), (CITYOUT - 6, 42000), (CITYOUT + 22, 0), (R1, 0)):
    energy_key(lamp, f, e)
ring = G.ring_mat()
for f in range(R0 - 1, R1 + 1):
    k = 1.5
    if DRY - 4 <= f < BOSS0 - 2:
        k = max(0.05, 1.5 * (0.25 + 0.75 * abs(math.sin(f * 0.45))) * (1 - clamp((f - DRY + 4) / 24)))
    elif f >= BOSS0 - 2:
        k = lerp(0.05, 2.0, clamp((f - BOSS0 + 2) / 6))
    glow_key(ring, f, 1.3 * k)  # (the face is keyed bright enough to see on a white glove)

# ------------------------------------------------------------------ the camera: one take, always travelling
cam = lambda d, side, z: tuple(on(d, side) + Vector((0, 0, z)))
head = lambda f: tuple(Vector((HB1[0], HB1[1], 1.62)))
# What it looks at stays within a couple of metres of him: the Glide blends the look point, and a far one throws him out of frame.
# ONE side of him (the road's), one slow move for each thing that happens: never out to the scenery and back to him.
KEYS = join("ab", "in", lambda f: (HB0[0], HB0[1], 0.0)) + [
    (TURN0 + 8, (HB0[0] + 0.9, HB0[1] - 1.9, 1.5), (HB0[0] + 0.15, HB0[1], 1.45), 30),  # fast back out of the ring: his face over it
    (TURN1 + 4, cam(-1.6, 2.2, 1.6), cam(-2.7, 0.3, 1.45), 25),                 # he turns to the road: we are at his side
    (WALK1 + 8, cam(*S.get("k1", (-3.2, -0.5, 2.3))), cam(0.5, 0.0, 1.0), 22),   # he walks past us to where the road stops; we turn after him: the hole where the city was
    (c["seven"] - 8, cam(*S.get("k2", (-1.5, -0.8, 3.0))), cam(0.8, 0.0, 0.5), 20),   # up and over his shoulder: the hole is all there is
    (c["seven"] + 28, cam(*S.get("k3", (0.9, -1.7, 1.5))), cam(0.0, 0.0, 1.52), 32),  # down round to his face: his head sinks, his eyes shut
    (LOOK + 8, cam(0.5, -2.1, 1.55), cam(0.15, 0.0, 1.42), 28),             # down at his RING side, a little ahead of him: his face, the ring before it
    (THR + 6, cam(*S.get("k9", (0.2, -2.4, 1.5))), cam(0.6, 0.0, 1.3), 24),  # the same side: the fist goes back, is thrown low, the beam leaves the ring
    ((THR + RAISE1) // 2, cam(*S.get("k11", (-1.5, -2.0, 1.25))), cam(0.5, 0.0, 1.6), 22),  # round behind his ring side as he raises it (he stays in the picture all the way round)
    (RAISE1 - 4, cam(*S.get("k10", (-2.9, -0.7, 0.9))), cam(1.5, 0.0, 2.7), 20),  # back and low behind him as he raises it: the towers stand up over him
    (OFFB1, cam(-2.8, -0.5, 1.0), cam(1.4, 0.0, 2.6), 20),                  # held: the beam goes out
    (c["dad"] - 6, cam(-2.7, 0.45, 1.45), cam(0.0, 0.36, 1.35), 27),        # up a little: he turns, a new beam, his father stands up before him
    (c["died"] + 12, cam(-2.3, 0.4, 1.52), cam(0.0, 0.36, 1.5), 27),        # slowly in: the hand on his shoulder
    (PROUD + 24, cam(*S.get("k4", (-0.34, 1.55, 1.62))), cam(0.0, 0.05, 1.58), 38),   # round behind his father's shoulder: his son's face, hearing it
    (DRY - 4, cam(*S.get("k5", (-0.28, 1.45, 1.6))), cam(0.0, 0.05, 1.58), 42),      # slowly in
    (THIN0 + 6, cam(-0.3, 1.5, 1.6), cam(0.0, 0.05, 1.58), 40),            # his father thins before him, between him and us
    (GONE + 12, cam(*S.get("k6", (-1.9, 1.4, 1.55))), cam(0.25, 0.2, 1.5), 28),      # out to his side: his hand shut on nothing, the towers behind him
    (CITYOUT + 28, cam(-2.0, 1.1, 1.4), cam(0.2, 0.2, 1.7), 26),            # back and low: they go out, and there is only him
    (BOSS1 + 10, cam(*S.get("k7", (-1.8, -0.9, 1.0))), cam(0.15, 0.55, 1.9), 19),      # low behind his ring side: the image stands up out of the ring, over him
    (BOSS1 + 40, cam(*S.get("k8", (-1.1, 0.0, 2.2))), cam(*S.get("k8l", (0.25, 1.0, 2.7))), 30),  # up to its face: the finger
    (PULL0 - 16, cam(-2.5, -0.1, 1.4), cam(0.05, 0.35, 1.9), 18),           # back: the two of them; its arm goes up, his fist comes down
    (PULL0 + 4, cam(-2.4, -0.1, 1.4), cam(0.05, 0.35, 1.9), 18),
    (UP - 4, tuple(Vector((HB1[0], HB1[1], 0.0)) + Vector((1.87, -1.5, 1.85))), (HB1[0], HB1[1], 1.2), 24),  # he turns his back on it, to us; his eyes go up; his knees bend. The image goes out behind him
] + join("bc", "out", fly, lead=9)                                          # he goes up and we go with him, before him: the crater falls away behind him


def focus(f):
    if f >= UP:
        return fly(f)
    r = hal_pose(f)["root"]
    k = ease(clamp((f - BOSS1) / 14)) * (1 - ease(clamp((f - PULL0 + 14) / 14)))  # sharp on the image's face while we look at it
    j = 1 - ease(clamp((f - TURN0 - 2) / 12))  # sharp on the ring while we come out of it
    return Vector((r[0], r[1], 1.55)).lerp(Vector((GP[0], GP[1], 2.85)), k).lerp(Vector((HB0[0], HB0[1], 0.0)) + Vector(H.RING_J), j)


S["watch"] = lambda f: focus(f) + Vector((0, 0, 0.0 if f >= UP else 0.1))
Glide(S["cam"], [KEYS], focus=focus, fstop=4.0, soft=6.0, rigid=[(J - 9, R1)]).bake([(R0, R1)])

bpy.context.scene.frame_set(H.JOIN["ab"]["f0"] + 4); print("RINGAT coast", tuple(round(v, 3) for v in (H.ring_at(hal, "R") - Vector((HB0[0], HB0[1], 0.0)))))
