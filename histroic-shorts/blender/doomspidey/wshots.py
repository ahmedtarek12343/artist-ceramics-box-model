# "Which Spider-Man Could Beat Doctor Doom?", preview v4, January 1, 2027: the fight staged again after the owner turned v3 down ("they could hit each other and actually the characters fall somewhere",
# "it feels a little bit fast, and I don't catch on what's happening", "just in the middle of the street with some cars"). So: one picture holds one thing that happens, for about two seconds; every big
# hit throws somebody into something; the fight goes from place to place. What v3 was is vshots.py and stays.
#   SHOTS=wshots python scripts/spider_cut_takes.py [shot]        SHOTS=wshots bash scripts/doom_frames.sh <root> 50 12 5 <frames> "top"
# Who does what: src/scenes/FightTakes.tsx. The places: wset.py. Metres. A card that flies has `way`: where his HIPS are; its take hangs him there by them, and throws his limbs by it (characters/flop.ts).
import json
import math
import os

import vshots
from vshots import *  # noqa: F401,F403
from vshots import _finish, keyed
from vbeats import C, DATA, N

FILM, SETMOD, TAG = "spidervsdoom", "wset", "spidervsdoom4"
OPEN = 0.45
c = C
END = int(os.environ.get("UPTO", c["black"]))  # (the opening alone, until the owner has said yes to it: 10.5 s. UPTO=456: the pictures staged after it as well)

B = dict(  # when things happen
    kick=2, go=6, sign=22, slip=26, o1=33, o2=39, m=44, land=51, lands=17,
    bonk=c["unfair"], burst=90, blast=100, over=112,
    black=c["which"], cosmic=c["spiderman"] + 2, thwip=156,
    fire=172, leap=169, beat=c["beat"], wall=c["guy"] - 1, looks=c["galactus"],
    dive=c["cant"] - 4, ring=c["cant"], stuck=c["through"], flick=c["force"], tank=c["force"] + 9,
    ooze=c["puts"] - 6, wake=c["blackw"], jump=c["suit"] + 1, smash=c["ko"] + 7, punch=c["knocks"], sky=c["knocks"] + 8, rise=c["suit2"] + 3, drip=c["gets"] + 14, up=c["without"] - 4)
b = type("B", (), B)
CUT = dict(a1=0, a2=62, a3=b.burst - 2, a4=119, a5=c["regular"], a6=c["worked"] - 3, a7=c["field"], c1=c["black"], c2=c["ko"] - 1, c3=c["suit2"] - 4)
CUT = {n: f for n, f in CUT.items() if f < END}
END_A = c["black"]  # (where the opening ends)
ORDER = list(CUT)
Z = {n: (CUT[ORDER[i + 1]] if i + 1 < len(ORDER) else END) for i, n in enumerate(ORDER)}
from wsign import SIGN, LZ  # noqa: E402  (where the sign's letters are: shared with the set)

top = lambda part, at, **k: card("wtop", part, at, **dict(dict(gloss=G if part == "doom" else CL), **k))
drop = lambda part, at, **k: card("wdrop", part, at, **dict(dict(gloss=CL), **k))
site = lambda part, at, **k: card("wsite", part, at, **dict(dict(gloss=CL), **k))
fly = lambda way: (lambda f: (way(f)[0], way(f)[1], way(f)[2] - SKY))   # the card of somebody whose hips are on `way`


def ride(ks, arcs=()):
    """A way through the air: [(frame, (x, y, z), how)], and `arcs` {index of the leg: how much higher its middle is}: thrown, not pulled along a string."""
    ks = [(k[0], k[1], (k[2] if len(k) > 2 else "lin")) for k in ks]
    up = dict(arcs)

    def at(f):
        f = min(max(f, ks[0][0]), ks[-1][0])
        for i, ((a, p, _), (e, q, how)) in enumerate(zip(ks, ks[1:])):
            if f <= e:
                t = (f - a) / max(1e-6, e - a)
                u = t * t if how == "in" else 1 - (1 - t) ** 2 if how == "out" else t * t * (3 - 2 * t) if how == "io" else t
                r = [m + (n - m) * u for m, n in zip(p, q)]
                r[2] += up.get(i, 0.0) * 4 * t * (1 - t)
                return tuple(r)
        return ks[-1][1]
    return at


# ------------------------------------------------------------------ where everybody is
sx, sy = SIGN["x"], SIGN["y"] - 0.27
DOOM_A1 = ride([(0, (0.50, 0.0, 0.93)), (b.kick, (0.50, 0.0, 0.93)), (b.go, (0.70, 0.10, 0.98), "out"), (b.sign, (sx, sy, LZ[0] - 0.05)), (b.slip, (sx, sy, LZ[0] - 0.16), "in"),
                (b.o1, (sx - 0.20, sy - 0.02, LZ[1] + 0.02), "in"), (b.o2, (sx + 0.16, sy - 0.05, LZ[2] + 0.05), "in"), (b.m, (sx - 0.14, sy - 0.10, LZ[3] + 0.05), "in"), (b.land, (0.62, 3.78, 0.24), "in"),
                (b.land + 5, (0.55, 3.72, 0.40), "out"), (b.land + 9, (0.50, 3.70, 0.24), "in"), (N, (0.50, 3.70, 0.24))], {2: 0.55})
SPIDEY_A1 = ride([(0, (-0.42, -0.02, 1.96)), (b.kick, (-0.28, 0.0, 1.90)), (b.go, (-0.12, 0.0, 1.86), "out"), (b.lands, (-0.34, 1.70, 0.42), "io"), (N, (-0.34, 1.70, 0.42))], {2: 0.55})
LIES = (0.50, 3.70, 0.0)                      # where he comes down in front of the sign
DOOM_A3 = (0.92, 2.30, 0.0)
RISE = lambda f: (DOOM_A3[0], DOOM_A3[1], keyed([(CUT["a3"] - 2, 1.10), (b.blast - 2, 1.62, "out"), (N, 1.66)], f))
BLOWN = ride([(0, (-0.27, 0.10, 0.74)), (b.blast, (-0.27, 0.10, 0.74)), (b.blast + 3, (-0.38, -0.55, 1.00)), (Z["a3"] + 4, (-1.15, -8.60, 1.55))], {2: 0.55})
# the tower: he falls a quarter of a metre a frame, and the camera with him
FALL = 0.27
F0 = CUT["a4"]
DROP_Z = lambda f: 34.0 - FALL * (f - F0)
FALLS = lambda f: (0.02 + 0.05 * math.sin((f - F0) * 0.10), 0.46, DROP_Z(f))
GLASS = 1.20                                  # the glass he falls along; his mirror image is as far behind it
MIRROR = lambda f: (FALLS(f)[0], 2 * GLASS - FALLS(f)[1], DROP_Z(f))
# the building site
FIRE0, WALL = (0.72, 2.30), 5.60
FIRE_A5 = ride([(0, (0.78, 2.5, 1.22)), (b.beat, (0.66, 2.3, 1.16)), (b.beat + 3, (0.74, 2.5, 1.25), "out"), (b.wall, (0.30, WALL - 0.16, 1.42)), (Z["a5"] + 4, (0.10, WALL + 2.2, 0.55), "in"), (N, (0.10, WALL + 2.2, 0.3))], {2: 0.20})
SPIDEY_A5 = ride([(0, (-0.70, 0.10, 0.66)), (b.leap, (-0.70, 0.10, 0.60), "io"), (b.leap + 10, (-0.42, 0.95, 2.36), "out"), (b.beat, (0.08, 2.00, 1.60), "in"), (b.beat + 4, (0.12, 2.10, 1.62), "out"), (b.beat + 14, (-0.66, 1.90, 0.60), "in"), (N, (-0.66, 1.90, 0.62))], {})
FIRE_LIES = (0.35, 7.75, 0.0)
# on the roof again: nothing gets through
MID = (0.42, 1.55)
HOVER = lambda f: (MID[0], MID[1], 1.72 + 0.03 * math.sin(f * 0.13))
TANK = (-2.55, 5.70)                          # the water tank
RF = 1.22                                     # his field: this far from the middle of him all round, and the feet are in it too
on_ball = lambda a, e, r=RF: (MID[0] - r * math.cos(math.radians(e)) * math.cos(math.radians(a)), MID[1] - r * math.cos(math.radians(e)) * math.sin(math.radians(a)), 1.72 + r * math.sin(math.radians(e)))
FEET, STICK = on_ball(48, 38), on_ball(50, 24)
OFF = lambda a, e: on_ball(a, e, RF + 0.24)     # his hips while he is stuck on it
SPIDEY_A7 = ride([(0, (FEET[0] - 2.35, FEET[1] - 0.2, FEET[2] + 1.45)), (b.dive - 8, (FEET[0] - 2.35, FEET[1] - 0.2, FEET[2] + 1.45)), (b.ring, (FEET[0] - 0.62, FEET[1], FEET[2] + 0.34), "in"), (b.ring + 4, (FEET[0] - 0.56, FEET[1] - 0.10, FEET[2] + 0.26), "out"), (b.ring + 10, OFF(50, 24), "io"), (b.stuck, OFF(50, 21), "io"), (b.flick, OFF(50, -8), "in"),
                  (b.flick + 2, OFF(50, -7)), (b.tank, (-2.40, 4.10, 3.60)), (b.tank + 4, (-2.40, 4.12, 3.46), "out"), (N, (-2.40, 4.12, 3.46))], {7: 0.5})
# the black suit takes him in the tank; he breaks the field, and goes down through the skylight; and the suit gets up without him
SKYL = (-1.95, 2.35)
PLUG = (-2.40, 4.12, 3.46)
BLACK_C1 = ride([(0, PLUG), (b.jump - 5, PLUG), (b.jump, (-2.40, 4.02, 3.38), "io"), (b.jump + 9, (-2.12, 2.62, 3.02), "in"), (N, (-2.12, 2.62, 3.02))], {2: 0.10})
HOLDS = on_ball(-14, 40)                       # where his fists land on the field
BLACK_C2 = ride([(0, (-1.95, 2.35, 3.95)), (CUT.get("c2", 0), (-1.95, 2.35, 3.95)), (b.smash - 4, (-1.62, 2.24, 4.02), "out"), (b.smash, (-1.02, 2.02, 2.92), "in"), (b.smash + 4, (-0.86, 1.92, 2.44), "out"), (b.punch, (-0.78, 1.90, 2.06), "in"), (b.sky, (SKYL[0], SKYL[1], 0.62)), (b.sky + 7, (SKYL[0] - 0.05, SKYL[1] + 0.05, -1.5)), (N, (SKYL[0], SKYL[1], -1.5))], {5: 0.45})
DOOM_C2 = ride([(0, HOVER(0)), (b.smash, HOVER(0)), (b.smash + 3, (0.56, 1.50, 1.60), "out"), (b.punch, (0.44, 1.56, 1.66), "io"), (b.sky + 2, (0.46, 1.55, 1.62)), (b.sky + 13, (0.46, 1.55, 0.86), "io"), (N, (0.46, 1.55, 0.86))], {})
BLACK_C3 = ride([(0, (SKYL[0], SKYL[1], -1.3)), (b.rise, (SKYL[0], SKYL[1], -1.3)), (b.up, (SKYL[0] + 0.10, SKYL[1] - 0.05, 1.62), "io"), (N, (SKYL[0] + 0.12, SKYL[1] - 0.05, 1.66))], {})
DOOM_C3 = (0.06, 0.20, 0.0)
WAYS = {"a1-doom": DOOM_A1, "a1-spidey": SPIDEY_A1, "a3-doom": RISE, "a3-spidey": BLOWN, "a4-spidey": FALLS, "a4-mirror": MIRROR, "a5-fire": FIRE_A5, "a5-spidey": SPIDEY_A5, "a7-doom": HOVER, "a7-spidey": SPIDEY_A7, "c1-spidey": BLACK_C1, "c2-spidey": BLACK_C2, "c2-doom": DOOM_C2, "c3-spidey": BLACK_C3}
WAYS = {k: v for k, v in WAYS.items() if k[:2] in CUT}


# ------------------------------------------------------------------ the cameras
def cam(ps, ls, lens, roll):
    p, l = hold(ps), hold(ls)
    z, r = (k if callable(k) else (lambda f, k=k: k) if not isinstance(k, list) else hold([(f, (v,)) for f, v in k]) for k in (lens, roll))
    one = lambda v: v[0] if isinstance(v, (tuple, list)) else v
    return lambda f: (p(f), l(f), one(z(f)), one(r(f)))


CAM = dict(
    # in on the kick; up after him to the top of the sign; down with him letter by letter while it pushes in past Spider-Man's shoulder
    a1=cam([(0, (-0.02, -2.72, 1.30)), (b.kick + 1, (0.00, -2.74, 1.24)), (b.sign - 2, (-0.05, -0.50, 0.78)), (b.slip, (-0.06, -0.30, 0.74)), (b.m, (-0.02, 0.10, 0.90)), (Z["a1"], (0.06, 0.52, 0.94))],
           [(0, (0.04, 0.0, 1.66)), (b.go, (0.16, 0.0, 1.74)), (b.sign - 2, (0.46, 4.6, 3.70)), (b.slip, (0.47, 4.6, 3.66)), (b.land - 2, (0.52, 4.2, 1.60)), (Z["a1"], (0.60, 4.0, 1.02))], 18.0, [(0, 11.0), (b.go, 7.0), (b.sign, -4.0), (b.land, 2.0), (Z["a1"], 3.0)]),
    # low over the wet roof, at his side of it: the letter comes off over him
    a2=cam([(62, (-0.28, 0.98, 0.72)), (Z["a2"], (-0.06, 1.22, 0.80))], [(62, (0.84, 3.9, 1.08)), (b.bonk, (0.66, 3.9, 1.10)), (Z["a2"], (0.60, 3.9, 1.04))], 20.0, [(62, -9.0), (Z["a2"], -3.0)]),
    # past Spider-Man's shoulder to Doom who comes up off the floor in his field; the blast, and round after the man it throws off the roof
    a3=cam([(CUT["a3"], (0.95, -2.55, 1.10)), (b.blast - 2, (1.10, -2.40, 1.10)), (b.blast + 3, (1.15, -3.05, 1.18)), (Z["a3"], (0.10, -11.2, 2.05))], [(CUT["a3"], (0.16, 1.2, 1.52)), (b.blast, (0.20, 1.2, 1.52)), (b.over - 4, (-0.78, 0.2, 1.56)), (Z["a3"], (-1.12, -4.4, 1.72))], 18.0, [(CUT["a3"], 7.0), (b.blast, 3.0), (Z["a3"], -12.0)]),
    # down the face of the tower with him
    a4=lambda f: ((-2.92, -1.86, DROP_Z(f) + keyed([(F0, 1.30), (Z["a4"], -0.35, "lin")], f)), (keyed([(F0, 0.02), (Z["a4"], 0.16, "lin")], f), 1.05, DROP_Z(f) + keyed([(F0, -0.02), (Z["a4"], 0.34, "lin")], f)), 19.0, keyed([(F0, -12.0), (Z["a4"], 9.0, "lin")], f)),
    # along the girders: with the leap, and after the man who goes through the wall
    a5=cam([(CUT["a5"], (0.10, -2.85, 1.05)), (b.beat, (-0.18, -1.35, 1.15)), (b.wall, (0.16, -0.35, 1.20)), (Z["a5"], (0.22, 0.95, 1.25))], [(CUT["a5"], (0.04, 1.0, 1.55)), (b.leap + 8, (0.02, 1.2, 1.86)), (b.beat, (0.18, 2.3, 1.48)), (b.wall, (0.16, 4.0, 1.36)), (Z["a5"], (0.18, 5.6, 1.18))], 18.0, [(CUT["a5"], -8.0), (b.beat, 6.0), (Z["a5"], -2.0)]),
    # through the hole he made, and up at who he worked for
    a6=cam([(CUT["a6"], (0.10, 3.15, 1.30)), (b.looks, (0.06, 4.75, 1.06)), (Z["a6"], (0.10, 5.00, 0.84))], [(CUT["a6"], (0.28, 7.6, 1.00)), (b.looks - 2, (0.30, 8.0, 1.20)), (b.looks + 9, (0.20, 8.0, 2.30)), (Z["a6"], (0.18, 8.0, 2.42))], 15.0, [(CUT["a6"], -2.0), (Z["a6"], 5.0)]),
    # round his field while somebody tries; and over to the tank
    a7=cam([(CUT["a7"], (0.02, -2.75, 1.30)), (b.ring, (-0.10, -2.55, 1.45)), (b.stuck, (-0.30, -2.20, 1.55)), (b.flick, (-0.20, -2.10, 1.60)), (b.tank, (-1.15, 0.55, 2.20)), (END_A, (-1.80, 1.95, 2.75))],
           [(CUT["a7"], (-0.10, 1.3, 2.22)), (b.ring, (-0.06, 1.3, 2.16)), (b.stuck, (-0.02, 1.3, 1.92)), (b.flick, (-0.02, 1.3, 1.84)), (b.tank, (-1.95, 3.2, 3.22)), (END_A, (-2.34, 4.1, 3.38))], 18.0, [(CUT["a7"], 9.0), (b.stuck, -4.0), (b.tank, 6.0), (END_A, 1.0)]),
)
if "c3" in CUT:
    CAM.update(
        # in on the hole in the tank, until what comes out of it fills the picture
        c1=cam([(CUT["c1"], (-2.10, 2.00, 2.72)), (b.wake, (-2.26, 2.52, 3.10)), (b.jump, (-2.18, 2.20, 2.92)), (Z["c1"], (-2.08, 1.72, 2.72))], [(CUT["c1"], (-2.36, 4.1, 3.44)), (b.wake, (-2.38, 4.1, 3.66)), (b.jump, (-2.36, 4.1, 3.54)), (Z["c1"], (-2.14, 3.4, 3.10))], 18.0, [(CUT["c1"], -6.0), (b.wake, 4.0), (Z["c1"], 9.0)]),
        # round from his side: both fists come down on the field; the blow back; and he goes into the skylight at the left of us while Doom stays where he is
        c2=cam([(CUT["c2"], (-2.15, -1.75, 0.95)), (b.smash, (-1.70, -1.90, 1.00)), (b.punch, (-1.30, -2.05, 1.10)), (b.sky + 2, (-1.05, -1.95, 1.30)), (Z["c2"], (-0.70, -1.95, 1.34))], [(CUT["c2"], (-0.95, 2.0, 2.75)), (b.smash, (-0.45, 1.8, 2.20)), (b.punch, (-0.45, 1.8, 1.86)), (b.sky, (-0.66, 2.0, 1.22)), (b.sky + 5, (-0.60, 2.0, 1.12)), (Z["c2"], (-0.30, 1.9, 1.12))], 17.0, [(CUT["c2"], 10.0), (b.smash, -5.0), (b.sky, 7.0), (Z["c2"], 2.0)]),
        # Doom big and pleased with himself; what gets up is behind his shoulder
        c3=cam([(CUT["c3"], (0.34, -2.15, 1.08)), (b.rise, (0.30, -2.20, 1.12)), (Z["c3"], (0.16, -2.35, 1.34))], [(CUT["c3"], (0.02, 0.4, 1.30)), (b.rise, (-0.16, 0.9, 1.26)), (b.up, (-0.80, 2.0, 1.44)), (Z["c3"], (-0.86, 2.0, 1.48))], 18.0, [(CUT["c3"], 5.0), (Z["c3"], -6.0)]),
    )

# ------------------------------------------------------------------ light and magic
ball_ = lambda name, a, z, at, r, **k: dict(kind="bubble", name=name, a=a, z=z, at=at, r=r, **k)
gates = lambda name, a, z, at, n, fire, r=0.42, **k: dict(kind="gates", name=name, a=a, z=z, at=at, n=n, fire=fire, r=r, **k)
ray = lambda name, a, z, frm, to, **k: dict(kind="ray", name=name, a=a, z=z, frm=frm, to=to, **k)
GREEN = ("#F4FFE6", "#7CFF4A", "#1FD63C")


def jolt(ts, size=1.0):
    """A letter that is hit: it swings on its bolts and settles."""
    def move(f):
        w = sum(k * size * math.exp(-(f - t) / 9) * math.sin((f - t) * 0.95) for t, k in ts if f >= t)
        return 0.0, 0.02 * abs(w) / 6, 0.0, w, 0.0
    return move


flick_ = lambda t, *r: dict(lit=[(0, 1.0), (t - 1, 1.0), (t, 0.1), (t + 2, 1.3), (t + 4, 0.2), (t + 7, 1.0)], move=jolt([(t, 7.0)]))


def r_hangs(f):  # the R: it gives a hand under him, one bolt goes, and it swings from the other
    t = f - b.sign
    if t < 0:
        return 0.0, 0.0, 0.0, 0.0, 0.0
    w = -28 + 28 * math.exp(-t / 16) * math.cos(t * 0.42) + 3.0 * math.exp(-t / 30) * math.sin(t * 0.8)
    a = math.radians(w)
    px, pz = -0.33, 0.45  # (the bolt that holds)
    return px - (px * math.cos(a) + pz * math.sin(a)), 0.05 * math.exp(-t / 3), pz - (-px * math.sin(a) + pz * math.cos(a)), w, 0.0


def s_falls(f, hat=None):
    """The S: it leans out over him, comes down on his head, and sits there like a hat. hat(f) -> (dx, dy, dz, degrees): the crown of his hood, from where the letter hung."""
    t0, t1 = b.bonk - 17, b.bonk
    hat = hat or (lambda f: (-0.42, -0.85, 0.05, 0.0))
    if f < t0:
        return 0.0, 0.0, 0.0, 2.0 * math.sin(f * 1.3) * (1 if f > b.land else 0), 0.0
    if f <= t1:
        u = (f - t0) / (t1 - t0)
        q, (x, y, z, r) = u ** 3, hat(t1)
        return x * q, y * (0.45 * u * u + 0.55 * q), z * q + 0.16 * u * (1 - u), 9 * u + (r - 9) * q, 86 * u ** 2.0
    if f < b.burst:
        t = f - t1
        k = math.exp(-t / 2.6) * abs(math.sin(t * 0.8))
        x, y, z, r = hat(f)
        return x, y, z + 0.07 * k, r + 7 * k, 86 - 9 * k
    u = f - b.burst  # the field throws it off, at us
    x, y, z, r = hat(b.burst)
    return x - 0.16 * u, y - 0.42 * u, z + 0.16 * u - 0.012 * u * u, r + 24 * u, 86 + 31 * u


OFF_R = dict(lit=[(b.sign - 1, 1.0), (b.sign, 2.2), (b.sign + 2, 0.0), (b.sign + 5, 0.9), (b.sign + 7, 0.0), (b.sign + 12, 0.35), (b.sign + 13, 0.0)], move=r_hangs)
DEAD_R = dict(lit=[(0, 0.0)], move=r_hangs)
GONE_S = dict(hide=True)
AFTER = {"0": DEAD_R, "4": GONE_S}

SHOTS = [
    dict(n="a1", set="top", a=CUT["a1"], b=Z["a1"], cam=CAM["a1"], fstop=6.3, shutter=0.45, limbs=True, text_y=0.60, cards=[top("doom", fly(DOOM_A1)), top("spidey", fly(SPIDEY_A1))], look=(0.1, 0.0, 1.6), fh=(3.6, 3.6),
         sign={"0": OFF_R, "1": flick_(b.o1), "2": flick_(b.o2), "3": flick_(b.m), "4": dict(move=s_falls), "light": [(b.sign - 1, 1.0), (b.sign, 1.7), (b.sign + 4, 0.8)]},
         shake=[(b.kick + 1, 0.016), (b.sign + 1, 0.012), (b.land + 1, 0.012)],
         burst=[(b.kick, (0.30, -0.10, 1.74), "gspark"), (b.kick, (0.30, -0.10, 1.74), "spark"), (b.sign, (sx, sy - 0.1, LZ[0]), "glass", 0.35), (b.sign, (sx, sy - 0.1, LZ[0]), "spark", 0.3), (b.sign + 5, (sx + 0.2, sy - 0.1, LZ[0] - 0.3), "spark")]
         + [(t, (sx + dx, sy - 0.1, LZ[i]), k, 0.25) for t, dx, i in ((b.o1, -0.1, 1), (b.o2, 0.1, 2), (b.m, -0.1, 3)) for k in ("glass", "spark")] + [(b.land, (0.62, 3.70, 0.06), "water"), (b.land, (0.62, 3.70, 0.06), "gravel"), (b.lands, (-0.34, 1.70, 0.04), "puff")],
         fx=[web("a1", -8, b.go + 2, ("spidey", "a1w"), (-0.75, 0.3, 6.2), (0, 0, -1), let=b.go)]),
    dict(n="a2", set="top", a=CUT["a2"], b=Z["a2"], cam=CAM["a2"], fstop=5.6, shutter=0.55, lamps="doom", cards=[top("doom", LIES)], look=(0.62, 3.9, 1.1), fh=(3.4, 3.2),
         sign=dict(AFTER, **{"4": dict(move=s_falls, hat="a2")}), shake=[(b.bonk + 1, 0.010)], burst=[(b.bonk, (0.55, 3.62, 0.95), "glass", 0.2), (b.bonk, (0.55, 3.62, 0.95), "spark", 0.2), (b.bonk, (0.52, 3.55, 0.05), "water")],
         fx=[lamp("a2", (0.2, 2.4, 0.9), "#7CFF4A", [(b.bonk + 5, 0.0), (Z["a2"] + 1, 90.0)], 0.8)]),
    dict(n="a3", set="top", a=CUT["a3"], b=Z["a3"], cam=CAM["a3"], fstop=6.3, shutter=FIGHT, lamps="doom", cards=[top("doom", fly(RISE)), top("spidey", fly(BLOWN))], look=(0.3, 1.2, 1.6), fh=(3.6, 3.6),
         sign=dict(AFTER, **{"4": dict(move=s_falls, hat="a3", lit=[(0, 0.0)])}), shake=[(b.burst + 1, 0.010), (b.blast + 2, 0.016)],
         burst=[(b.burst, (DOOM_A3[0], DOOM_A3[1], 0.06), "water"), (b.blast + 2, (-0.45, -0.1, 1.15), "gspark"), (b.blast + 2, (-0.45, -0.1, 1.15), "spark")],
         fx=[ball_("a3", b.burst - 2, Z["a3"] + 2, RISE, lambda f: keyed([(b.burst - 2, 0.25), (b.burst + 3, 1.55, "out"), (b.burst + 8, RF), (N, RF)], f), hits=[(b.burst, (-0.6, -0.7, 0.2))]),
             gates("a3", b.burst + 3, Z["a3"] + 2, ("doom", "a3p"), lambda f: (-0.34, -1.0, -0.24), b.blast, r=0.40), ray("a3", b.blast, Z["a3"] + 2, ("doom", "a3p"), ("spidey", "a3c"), r=0.060, watts=240, off=(0.06, 0.14, 0.0))]),
    dict(n="a4", set="drop", a=CUT["a4"], b=Z["a4"], cam=CAM["a4"], fstop=8.0, shutter=0.5, cards=[drop("spidey", fly(FALLS)), drop("mirror", fly(MIRROR))], look=(0.1, 0.7, 30.0), fh=(3.5, 3.5), burst=[(b.black, MIRROR(b.black), "glint"), (b.cosmic, MIRROR(b.cosmic), "glint")],
         fx=[web("a4", b.thwip, Z["a4"] + 2, ("spidey", "a4h"), (2.4, -0.4, DROP_Z(b.thwip) + 6.0), (0, 0, -1), let=99999)]),
    dict(n="a5", set="site", a=CUT["a5"], b=Z["a5"], cam=CAM["a5"], fstop=6.3, shutter=FIGHT, cards=[site("fire", fly(FIRE_A5)), site("spidey", fly(SPIDEY_A5))], look=(0.0, 1.0, 1.6), fh=(3.6, 3.4), wall=b.wall,
         shake=[(b.beat + 1, 0.016), (b.wall + 1, 0.016)], burst=[(b.beat, (0.40, 2.1, 1.72), "spark"), (b.beat, (0.40, 2.1, 1.72), "glint")],
         fx=[dict(kind="stream", name="a5", a=b.fire, z=b.fire + 14, frm=("fire", "a5s"), to=lambda f: (-0.66, keyed([(b.fire, 0.15), (b.fire + 14, -0.75, "lin")], f), 0.02), r=0.26, watts=220), back("a5f", CUT["a5"], Z["a5"], lambda f: FIRE_A5(f), lambda f: keyed([(b.beat, 0.46), (b.wall, 0.20, "lin"), (N, 0.05)], f), 1.2, col=FIRE, hot=False)]),
    dict(n="a6", set="site", a=CUT["a6"], b=Z["a6"], cam=CAM["a6"], fstop=11.0, shutter=0.45, cards=[site("fire", FIRE_LIES), site("galactus", (4.0, 84.0, -70.0), big=80)], look=(0.2, 7.0, 1.6), fh=(3.6, 3.6), wall=b.wall, burst=[(CUT["a6"] - 2, (0.2, 7.3, 0.2), "puff")]),
    dict(n="a7", set="top", a=CUT["a7"], b=Z["a7"], cam=CAM["a7"], fstop=6.3, shutter=FIGHT, lamps="doom", cards=[top("doom", fly(HOVER)), top("spidey", fly(SPIDEY_A7))], look=(0.1, 1.3, 2.0), fh=(3.8, 3.8), sign=AFTER,
         shake=[(b.ring + 1, 0.014), (b.tank + 1, 0.018)], burst=[(b.ring, FEET, "gspark"), (b.flick, on_ball(50, -6), "gspark"), (b.tank, (TANK[0] + 0.1, TANK[1] - 1.3, 3.5), "wood", 0.5)],
         fx=[ball_("a7", CUT["a7"] - 2, END_A + 2, HOVER, lambda f: RF, hits=[(b.ring, FEET), (b.stuck, STICK), (b.flick, on_ball(50, -6))]), dict(kind="spout", name="a7", a=b.tank, z=END_A + 2, at=(TANK[0] + 0.15, TANK[1] - 1.28, 3.24)),
             lamp("a7", (MID[0] - 0.6, MID[1] - 2.0, 1.7), "#5CFF5A", [(CUT["a7"] - 1, 30.0), (b.ring, 200.0), (b.ring + 8, 40.0), (b.flick, 190.0), (b.flick + 9, 30.0)], 1.0)]),
]
if "c3" in CUT:
    SHOTS += [
        dict(n="c1", set="top", a=CUT["c1"], b=Z["c1"], cam=CAM["c1"], fstop=5.6, shutter=FIGHT, cards=[top("spidey", fly(BLACK_C1))], look=(-2.38, 4.1, 3.5), fh=(3.6, 3.6), sign=AFTER, shake=[(b.wake + 1, 0.010)],
             burst=[(b.wake, (-2.38, 4.0, 3.5), "water", 0.4), (b.jump, (-2.36, 3.9, 3.4), "water"), (b.jump, (-2.36, 3.9, 3.4), "wood", 0.5)],
             fx=[dict(kind="spout", name="a7", a=b.tank, z=Z["c1"] + 2, at=(TANK[0] + 0.15, TANK[1] - 1.28, 3.24)), back("c1v", b.ooze, Z["c1"], lambda f: BLACK_C1(f), lambda f: keyed([(b.ooze, 0.05), (b.wake, 0.42), (N, 0.46)], f), 1.1, col=VIOLET, hot=False)]),
        dict(n="c2", set="top", a=CUT["c2"], b=Z["c2"], cam=CAM["c2"], fstop=6.3, shutter=FIGHT, lamps="doom", cards=[top("doom", fly(DOOM_C2)), top("spidey", fly(BLACK_C2))], look=(-0.4, 1.8, 1.8), fh=(3.8, 3.8), sign=AFTER, sky=b.sky,
             shake=[(b.smash + 1, 0.016), (b.punch + 1, 0.012), (b.sky + 1, 0.018)],
             burst=[(b.smash + 1, HOLDS, "shard", 0.9), (b.smash, HOLDS, "gspark"), (b.sky, (SKYL[0], SKYL[1], 0.34), "glass", 0.8), (b.sky + 1, (SKYL[0], SKYL[1], 0.34), "shard", 0.6), (b.sky, (SKYL[0], SKYL[1], 0.34), "spark", 0.5), (b.sky + 4, (SKYL[0], SKYL[1], 0.40), "puff")],
             fx=[dict(ball_("c2", CUT["c2"] - 2, b.smash + 4, HOVER, lambda f: RF, hits=[(b.smash - 1, HOLDS)]), gone=b.smash + 1), gates("c2", b.smash + 4, b.punch + 9, ("doom", "c2p"), lambda f: (-1.2, 0.34, 0.25), b.punch, r=0.36), ray("c2", b.punch, b.sky, ("doom", "c2p"), ("spidey", "c2c"), r=0.060, watts=240, off=(0.05, 0.10, 0.0)),
                 lamp("c2", (MID[0] - 0.6, MID[1] - 2.0, 1.7), "#5CFF5A", [(CUT["c2"] - 1, 40.0), (b.smash, 220.0), (b.smash + 7, 20.0), (b.punch, 200.0), (b.punch + 10, 15.0)], 1.0)]),
        dict(n="c3", set="top", a=CUT["c3"], b=Z["c3"], cam=CAM["c3"], fstop=5.6, shutter=0.55, lamps="doom", cards=[top("doom", DOOM_C3), top("spidey", fly(BLACK_C3))], look=(-0.05, 0.3, 1.3), look1=(-0.9, 2.0, 1.4), fh=(3.4, 3.4), sign=AFTER, sky=b.sky,
             fx=[back("c3v", b.rise, Z["c3"], lambda f: BLACK_C3(f), lambda f: keyed([(b.rise + 6, 0.05), (b.up, 0.46), (N, 0.5)], f), 1.1, col=VIOLET, hot=False)]),
    ]
for s in SHOTS:
    s.setdefault("fx", [])
    _finish(s)
for s, n in zip(SHOTS, SHOTS[1:]):
    assert s["b"] == n["a"], ("a gap between shots", s["n"], s["b"], n["n"], n["a"])
for s in SHOTS:
    assert 20 <= s["b"] - s["a"] <= 90, ("too short to read, or too long", s["n"], s["b"] - s["a"])

SHEEN = dict(vshots.SHEEN, top=dict(sun=(-0.80, -0.50, 0.34), sun_c="#FFB070", sky="#7C80E8", bounce="#9A6A78"), drop=dict(sun=(-0.75, -0.45, 0.30), sun_c="#FFB070", sky="#7C90F0", bounce="#6A70B8"), site=dict(sun=(-0.55, -0.45, 0.60), sun_c="#FFE0B0", sky="#9CCBF4", bounce="#D8B890"))
vshots.SHEEN.update(SHEEN)  # (its `put` is ours)

OUTJ = os.path.join(DATA, TAG + ".rock.json")
CUTS = {s["n"]: [s["a"], s["b"]] for s in SHOTS}
AT = {k["id"]: [round(k["at"][0], 4), round(k["z"], 4)] for s in SHOTS for k in s["cards"]}
_way = lambda n, fn: dict(a=CUTS[n[:2]][0] - 6, p=[[round(v, 4) for v in fn(f)] for f in range(CUTS[n[:2]][0] - 6, CUTS[n[:2]][1] + 8)])
_j = json.dumps(dict(b=B, c=C, u=U, cuts=CUTS, at=AT, way={k: _way(k, v) for k, v in WAYS.items()}, feet=list(FEET), stick=list(STICK)))
if not os.path.exists(OUTJ) or open(OUTJ).read() != _j:
    open(OUTJ, "w").write(_j)

WORDS = [(0, CUT["a2"], "WHICH SPIDER-MAN BEATS DOOM?", 0.112, 80), (CUT["a5"], CUT["a5"] + 45, "SPIDER-MAN 1 / 3", 0.14, 64)] + ([(b.wake - 2, CUT["c2"] + 24, "SPIDER-MAN 2 / 3", 0.14, 64)] if "c3" in CUT else [])



def GUIDE(s):
    """Lines for scripts/animatic.py: what stands in the place."""
    box = lambda x0, x1, y, z0, z1, col: [((x0, y, z0), (x1, y, z0), col), ((x1, y, z0), (x1, y, z1), col), ((x1, y, z1), (x0, y, z1), col), ((x0, y, z1), (x0, y, z0), col)]
    if s["set"] == "top":
        return [e for i, z in enumerate(LZ) for e in box(sx - 0.38, sx + 0.38, SIGN["y"], z - 0.5, z + 0.5, "#FFB050")] + box(-3.8, -1.3, 4.4, 2.5, 4.9, "#A06A4A") + box(-7.5, 7.5, 7.5, 0, 0.9, "#806070") + box(2.9, 5.8, 3.85, 0, 2.7, "#806070") + [((x0, y0, 0.3), (x1, y1, 0.3), "#FFD080") for (x0, y0), (x1, y1) in (((-2.9, 1.68), (-1.0, 1.68)), ((-1.0, 1.68), (-1.0, 3.02)), ((-1.0, 3.02), (-2.9, 3.02)), ((-2.9, 3.02), (-2.9, 1.68)))]
    if s["set"] == "drop":
        return [((x, GLASS, 20), (x, GLASS, 45), "#4A5A90") for x in range(-5, 6)] + [((-5, GLASS, z), (5, GLASS, z), "#4A5A90") for z in range(20, 46, 2)]
    return [((x, 1.5 * y, 0), (x, 1.5 * y, 4.2), "#C86A3A") for x in (-1.9, 1.9) for y in range(0, 4)] + [((x, 0, 4.2), (x, 9, 4.2), "#C86A3A") for x in (-1.9, 1.9)] + box(-1.9, 1.9, WALL, 0, 2.9, "#A06050")


if __name__ == "__main__":
    L = sorted(s["b"] - s["a"] for s in SHOTS)
    print(len(SHOTS), "shots; median", round(L[len(L) // 2] / 30, 2), "s; longest", L[-1] / 30)
    for s in SHOTS:
        [cam_at(s, f) for f in range(s["a"] - 1, s["b"] + 2)]
        print(s["n"], s["set"], s["a"], s["b"], s["b"] - s["a"], [k["part"] + ("" if window(s, k) else " NOT SEEN") for k in s["cards"]])
