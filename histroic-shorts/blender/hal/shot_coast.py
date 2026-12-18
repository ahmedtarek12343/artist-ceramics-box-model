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
G.C.RIM = ("#C8D8FF", (0.4, 0.75, 0.4), 0.3)  # the sky behind him: a cool edge of light on every body
hal, dad, holo = G.Hal(), G.Martin(), G.Guardian("holo")
G.constructify(holo, "holo", period=(0.5, 0.5, 0.09), lead=0.3, grid=0.3)  # an image sent from Oa: his own colours, unlit, drawn in lines
R0, R1 = H.span("b")
xy = lambda v: (v.x, v.y)
on = K.on
lin = lambda t: clamp(t)

# ------------------------------------------------------------------ marks and moments (every one from a cue)
HB0, HB1 = xy(on(-2.4, 0.3)), (0.0, 0.0)  # where the join finds him; where the road stops
YW = yaw_to(HB0, HB1)  # facing the crater
MP = xy(on(0.15, 0.69))  # his father, at his left hand
YAW_M, YAW_D = yaw_to(HB1, MP), yaw_to(MP, HB1)
GP = on(0.3, 1.5) + Vector((0, 0, 1.15))  # the Guardian's image hangs here (its feet)
G_K = 1.5
TURN0, TURN1, WALK1 = c["city"] + 8, c["city"] + 24, c["wiped"] + 2
LOOK, BACK, THR = c["rebuilt"] - 12, c["rebuilt"] - 4, c["rebuilt"] + 1
SWEEP0, SWEEP1 = c["dad"] - 26, c["dad"] - 15
DAD0, DAD1 = c["dad"] - 15, c["dad"] + 5
ON0, ON1 = c["died"] - 6, c["died"] + 2
DRY = c["dry"]
OFF0, OFF1 = DRY + 8, DRY + 14
THIN0, THIN1, GONE = c["ran"] - 2, c["ran"] + 8, c["ran"] + 14
REACH = GONE + 5  # he reaches for the place where his father stood
BOSS0, BOSS1 = c["bosses"] - 3, c["bosses"] + 9
PERS = c["personal"]
SHUT0, SHUT1 = PERS + 2, PERS + 8
J = H.JOIN["bc"]["f0"]
UP = J - 13  # his feet leave the road

A_REST, A_RING = H.A_REST, H.A_RING
A_BACK, A_THR, A_REACH = (-25, 16, 0, 95, 0), (64, 6, -30, 6, 0), (72, 4, 0, 18, 0)  # the thrust points down into the bowl, where the beam lands
A_HOLD = (84, 8, -20, 14, 0)  # the ring thrust up at the image: he pulls its light into it
A_DRAW = (46, 12, 0, 100, 0)  # the fist up before his chest, the forearm level: the ring looks at the chest of the man it draws


def fly(f):
    """His hips as he goes: out of the crouch, straight up, faster and faster (nobody is suddenly in the air)."""
    return Vector((HB1[0], HB1[1], hal.hip_z - 0.3 + 0.5 * 0.07 * max(0.0, f - UP) ** 2))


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
    P = stand(hal, HB1, YW, wide=1.0 + 0.35 * keyed([(BACK - 2, 0), (THR, 1), (SWEEP0, 1), (SWEEP0 + 4, 0)], f), step=-0.22 * keyed([(BACK, 0), (THR, 1), (SWEEP0 - 2, 1), (SWEEP0 + 2, 0)], f))  # he steps into it
    if f >= SWEEP0:
        P = mix(P, turn(hal, HB1, YW, YAW_M, SWEEP0, SWEEP1, f), ease(clamp((f - SWEEP0) / 4)))
    P.update(armkeys([(LOOK, A_REST), (LOOK + 5, A_RING), (BACK, A_BACK), (THR, A_THR), (SWEEP0, A_THR), (SWEEP1, A_DRAW), (DAD1 + 2, A_DRAW), (DAD1 + 12, A_REST)], f, "R"))  # round to his side: the fist before his own chest, the ring at his father's
    P.update(armkeys([(LOOK, A_REST), (BACK, (20, 14, 0, 60, 0)), (THR, (58, -20, 0, 52, 0)), (SWEEP0, (58, -20, 0, 52, 0)), (SWEEP0 + 8, (10, 16, 0, 40, 0)), (DAD1 + 2, (10, 16, 0, 40, 0)), (DAD1 + 12, A_REST)], f, "L"))  # his other hand braces the wrist
    P.update(fingers("R", **HANDS["fist"])); P.update(fingers("L", **HANDS["grip" if THR - 2 <= f < SWEEP0 + 4 else "fist" if f < DAD1 + 4 else "relax"]))
    lean = keyed([(LOOK, 4), (BACK, -10), (THR, 18), (THR + 8, 14), (SWEEP0, 12), (DAD1, 6), (DAD1 + 12, -2)], f, back)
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
    P.update(armkeys([(BOSS0 - 4, A_REST), (PERS - 8, (6, 12, 0, 40, 0)), (PERS - 2, (20, 14, 0, 110, 0)), (SHUT0, A_HOLD), (SHUT1 + 2, A_HOLD)], f, "R"))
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
    P["spine"], P["neck"], P["head"] = (26 * u, 0, 0), (-14 * u, 0, 0), (-30 * u, 0, 0)  # down he goes, and his eyes go up first
    both(P, (lerp(4, -38, u), 14, 0, 30, 0), "fist")
    return P


def h_fly(f):
    """The push: his legs straighten under him, one fist goes up, and he follows it."""
    u = ease(clamp((f - UP + 1) / 6))
    P = carried(hal, fly(f), 90, -4 * u, tuck=keyed([(UP - 1, 0.5), (UP + 5, 0.0)], f), split=0.15 * u)
    P.update(armkeys([(UP - 1, (-38, 14, 0, 30, 0)), (UP + 5, H.A_SKY["R"])], f, "R")); P.update(armkeys([(UP - 1, (-38, 14, 0, 30, 0)), (UP + 7, H.A_SKY["L"])], f, "L"))  # the other arm a beat behind
    P.update(fingers("R", **HANDS["fist"])); P.update(fingers("L", **HANDS["fist"]))
    P["spine"], P["neck"], P["head"] = (26 - 32 * u, 0, 0), (-14 - 2 * u, 0, 0), (-30 + 6 * u, 0, 0)  # his eyes where he is going: up, at us
    return P


def hal_pose(f):
    P = seq(f, [(-99, h_ring, 0), (TURN0, h_turnwalk, 4), (WALK1, h_rim, 6), (LOOK - 1, h_thrust, 5), (DAD1 + 10, h_dad, 8), (DRY - 2, h_dry, 5),
                (BOSS0 - 4, h_boss, 6), (SHUT0 + 1, h_crouch, 4), (UP - 1, h_fly, 4)])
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
    P.update(armkeys([(ON0 - 12, A_REST), (ON0 - 6, (20, 48, 0, 110, 0)), (ON0 - 2, (56, 46, 0, 108, -28)), (ON1, (56, 46, 0, 108, -28)), (OFF0, (56, 46, 0, 108, -28)), (OFF1 + 4, (40, 8, 30, 96, 0)), (THIN1, (40, 8, 30, 96, 0))], f, "R"))  # on his son's shoulder; then he looks at that hand
    P.update(arm("L", *A_REST))
    P.update(fingers("R", c=keyed([(ON1 + 2, 0.05), (ON1 + 8, 0.4)], f), s=0.0, t=0.15) if f < OFF1 else fingers("R", **HANDS["open"])); P.update(fingers("L", **HANDS["relax"]))  # a flat hand ON his shoulder
    nod = keyed([(DAD1, -4), (ON1, 2), (OFF0, 2), (OFF1 + 6, 20)], f)
    P["spine"], P["neck"], P["head"] = (1 + 8 * keyed([(ON0 - 4, 0), (ON1, 1), (OFF0, 1), (OFF1 + 4, 0)], f), 0, 0), (nod * 0.4, 0, 0), (nod * 0.6, 0, 0)
    return breathe(P, f, 1.7)


def dad_face(f):
    dad.act(f, mood="happy" if f < OFF0 else "sad", mouth="smile" if f < OFF0 else None, blink=blinks(f, 11))


Animator(dad).bake(R0, R1, dad_pose, dad_face)
for f in range(R0 - 1, R1 + 1):
    key_tr(dad.rig.ob, f, scale=1.0 if DAD0 - 1 <= f <= GONE + 1 else 0.0)
    h = lerp(-0.5, 2.3, ease(clamp((f - DAD0) / (DAD1 - DAD0)))) if f < THIN0 else lerp(2.3, -0.6, ease(clamp((f - THIN0) / (GONE - THIN0))))
    if THIN0 - 14 <= f < THIN0:
        h -= 0.5 * abs(math.sin(f * 0.45)) * clamp((f - THIN0 + 14) / 10)  # the ring is failing: his head and shoulders come and go
    G.build_key("martin", f, h)

_dsh = lambda: dad.rig.ob.matrix_world @ dad.rig.ob.pose.bones["upperarm.R"].head
def _cap(f):  # the outside of his son's near shoulder, on the father's side of it: below the chin, where we can see the hand
    p = on_bone(hal, "upperarm.L", (0, 0, 0), 0.22)
    return p + (_dsh() - p).normalized() * 0.16
contacts([(dad, "", "R", [(ON0, 0.0), (ON1, 1.0), (OFF0, 1.0), (OFF1, 0.0)], surf(hal, _cap, pat=r"^(delt|ua)\.L$", off=0.095), 0.0)], range(ON0 - 2, OFF1 + 3), "CONTACT shoulder")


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
        key_tr(holo.rig.ob, f, loc=GP, scale=0.0)
        continue
    sc.frame_set(f)
    u = ease(clamp((f - SHUT0) / (SHUT1 - SHUT0)))  # he pulls it into the ring
    at = GP + Vector((0, 0, 0.04 * math.sin(f * 0.21)))
    key_tr(holo.rig.ob, f, loc=at.lerp(fist_at(f), u), scale=G_K * max(1 - u, 0.001))
    top = GP.z + 1.3 * G_K * 1.05
    h = lerp(GP.z - 0.4, top, clamp((f - BOSS0) / (BOSS1 - BOSS0)))
    if BOSS1 < f < SHUT0:
        h -= 0.25 * max(0.0, math.sin(f * 0.3)) ** 4  # it wavers, slowly: a blink every frame or two reads as a render fault
    G.build_key("holo", f, 1e4 if f >= SHUT0 else h)

# ------------------------------------------------------------------ ring light: the beam, the streets, the towers, the ring itself
HIT0 = THR + 3  # the beam lands in the bowl


def aim(f):
    """Where the beam ends: out of his fist to the spot in the bowl; swung round to where his father stands up, at the height of his chest."""
    a = fist_at(f)
    far = a.lerp(K.HITP, clamp((f - THR) / (HIT0 - THR)))
    return far.lerp(Vector((MP[0], MP[1], 1.25)), ease(clamp((f - SWEEP0) / (SWEEP1 - SWEEP0))))  # his father's chest


strain = lambda f: 1 + 0.2 * math.sin(f * 1.3) + 0.1 * math.sin(f * 3.1)
beam("build", 0.05, fist_at, aim, range(THR - 2, DAD1 + 8), lambda f: keyed([(THR - 1, 0.0), (THR + 2, 1.0), (DAD1, 1.0), (DAD1 + 5, 0.0)], f) * strain(f))
beam("image", 0.05, lambda f: holo.rig.ob.matrix_world.translation + Vector((0, 0, 0.5)), fist_at, range(SHUT0 - 3, SHUT1 + 3), lambda f: keyed([(SHUT0 - 2, 0.0), (SHUT0 + 1, 1.0), (SHUT1, 1.0), (SHUT1 + 2, 0.0)], f) * strain(f))
H.flare("ringflare", fist_at, range(R0 - 1, R1 + 1), lambda f: max(keyed([(BACK - 2, 0.0), (BACK + 2, 0.5), (THR, 1.5), (THR + 6, 1.0), (DAD1, 1.0), (DAD1 + 6, 0.0)], f) * strain(f) if f < DRY - 6 else 0.0,
                                                                  keyed([(SHUT0 - 3, 0.0), (SHUT0, 0.7), (SHUT1, 0.8), (SHUT1 + 8, 0.4), (R1, 0.4)], f)))
H.flare("hit", lambda f: K.HITP + Vector((0, 0, 0.3)), range(THR, DRY + 40), lambda f: keyed([(HIT0 - 1, 0.0), (HIT0 + 2, 9.0), (HIT0 + 10, 4.0), (DRY + 6, 4.0), (DRY + 30, 0.0)], f) * strain(f), r=0.12, watts=6000.0)
R_MAX = 80.0
run = lambda f: R_MAX * ease(clamp((f - HIT0) / 30)) * (1 - ease(clamp((f - DRY - 10) / 26)))  # the streets run out from where it landed; when the ring fails they run back
for f in range(R0 - 1, R1 + 1):
    G.build_key("streets", f, run(f))
for grp, z0, z1, dist in towers:
    up0 = HIT0 + 4 + 28 * dist / R_MAX
    dn0 = DRY + 4 + 18 * kit.rnd("dn" + grp)
    for f in range(R0 - 1, R1 + 1):
        h = lerp(z0 - 8.0, z1 + 0.5, ease(clamp((f - up0) / 26))) if f < dn0 else lerp(z1 + 0.5, z0 - 8.0, clamp((f - dn0) / 16) ** 2)
        if DRY - 6 <= f < dn0:
            h -= (z1 - z0) * 0.3 * abs(math.sin(f * 0.4 + dist)) * clamp((f - DRY + 6) / 8)  # the ring gutters: the tops come and go
        G.build_key(grp, f, h)
lamp = kit.light("POINT", K.T(xy(on(16, 0)), 10.0), H.GLOW, 0, size=4.0, name="city-light", shadow=False)
for f, e in ((R0, 0), (c["rebuilt"] + 6, 0), (c["rebuilt"] + 52, 60000), (DRY + 6, 60000), (DRY + 34, 0), (R1, 0)):
    energy_key(lamp, f, e)
ring = G.ring_mat()
for f in range(R0 - 1, R1 + 1):
    k = 1.5
    if DRY - 4 <= f < BOSS0 - 2:
        k = max(0.05, 1.5 * (0.25 + 0.75 * abs(math.sin(f * 0.45))) * (1 - clamp((f - DRY + 4) / 24)))
    elif f >= BOSS0 - 2:
        k = lerp(0.05, 2.0, clamp((f - BOSS0 + 2) / 6))
    glow_key(ring, f, k)

# ------------------------------------------------------------------ the camera: one take, always travelling
cam = lambda d, side, z: tuple(on(d, side) + Vector((0, 0, z)))
head = lambda f: tuple(Vector((HB1[0], HB1[1], 1.62)))
# What it looks at stays within a couple of metres of him: the Glide blends the look point, and a far one throws him out of frame.
KEYS = join("ab", "in", lambda f: (HB0[0], HB0[1], 0.0)) + [
    (TURN1, cam(-1.6, 2.2, 1.6), cam(-2.7, 0.3, 1.45), 25),                 # he turns to the road: we stay at his side, a little ahead
    (WALK1 - 4, cam(1.2, 1.6, 1.55), cam(0.0, 0.0, 1.45), 26),              # ahead of him to the edge: his face as he sees it
    (c["wiped"] + 10, cam(1.5, 1.2, 1.5), cam(0.0, 0.0, 1.5), 28),          # round to his face: his head goes down, his eyes shut
    (c["seven"] + 16, cam(-3.6, 0.5, 4.4), cam(1.5, 0.0, 0.6), 20),         # up: how big it is
    (c["seven"] + 28, cam(-0.8, 2.2, 2.4), cam(0.2, 0.0, 1.4), 24),         # round and down
    (LOOK + 4, cam(1.2, 1.7, 1.6), cam(0.0, 0.0, 1.5), 28),                 # his face and the ring
    (THR + 6, cam(-1.6, 2.0, 1.6), cam(0.3, 0.0, 1.35), 22),                # back: the beam goes out
    (c["green"] + 10, cam(-3.2, 0.5, 0.8), cam(1.5, 0.0, 2.6), 20),         # low behind him: the towers stand up
    (SWEEP0 - 4, cam(0.2, -2.6, 1.3), cam(0.1, 0.2, 1.4), 24),              # round his other side as he swings the beam
    (c["dad"] - 8, cam(2.2, 1.0, 1.4), cam(0.07, 0.35, 1.3), 26),           # from the crater's side: the two of them face to face, the ring at his father's chest
    (c["died"] + 8, cam(-0.5, 1.5, 1.62), cam(0.0, 0.05, 1.6), 32),         # past his father's shoulder to his face
    (DRY + 12, cam(-2.5, 0.6, 1.6), cam(0.3, 0.4, 1.5), 24),                # back: the city sinks, his father thins
    (GONE + 10, cam(-0.9, 1.9, 1.5), cam(0.0, 0.25, 1.4), 28),              # his face, his hand shut on nothing
    (BOSS1 + 6, cam(-3.6, 0.6, 1.0), cam(0.0, 0.75, 1.9), 22),              # low: the image over him
    (PERS - 6, cam(-2.6, 0.8, 1.3), cam(0.0, 0.7, 1.85), 23),
    (UP - 2, tuple(Vector((HB1[0], HB1[1], 0.0)) + Vector((0.5, -0.7, 4.6))), (HB1[0], HB1[1], 1.2), 24),  # up over him: he pulls the image into his fist, bends his knees and looks up at us
] + join("bc", "out", fly, lead=9)                                          # and comes up at us: the ground drops away under him


def focus(f):
    if f >= UP:
        return fly(f)
    r = hal_pose(f)["root"]
    return Vector((r[0], r[1], 1.55))


S["watch"] = lambda f: focus(f) + Vector((0, 0, 0.0 if f >= UP else 0.1))
Glide(S["cam"], [KEYS], focus=focus, fstop=4.0, soft=5.0).bake([(R0, R1)])
