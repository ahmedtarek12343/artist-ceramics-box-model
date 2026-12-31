# "Which Spider-Man Could Beat Doctor Doom?", December 30, 2026 (script/spidervsdoom.json): the whole film's shot list, on a planned timing until the owner's recording comes.
#   SHOTS=vshots python scripts/spider_cut_takes.py [shot]        SHOTS=vshots bash scripts/doom_frames.sh <root> 50 12 5 <frames> "snow"
# Everything a shot can say, and the hands a light leaves from: dshots.py, the film before this one. Who does what: src/scenes/VersusTakes.tsx. Metres.
import json
import math
import os

import dshots
from dshots import *  # noqa: F401,F403
from dshots import _finish
from vbeats import B, C, DATA, N, b

FILM, SETMOD = "spidervsdoom", "vset"
OPEN = 0.30  # the lens stands this much further open than in the films before: whoever the shot is about is sharp, the town behind him soft
c, OUT = C, N
snow = lambda part, at, **k: card("vsnow", part, at, **dict(dict(gloss=G if part == "doom" else CL), **k))
day = lambda part, at, **k: card("vday", part, at, gloss=CL, **k)
lair = lambda part, at, **k: card("vlair", part, at, **dict(dict(gloss=G if part in ("doom", "surfer") else CL), **k))
far = lambda part, at, **k: card("vfar", part, at, **dict(dict(gloss=G if part == "doom" else CL), **k))

_window = window


def window(s, k, margin=0.07):
    """A giant (`big` on his card: so many times a man): the card OBJECT is made that much bigger, because a take is only drawn for a few
    units round its middle. So the piece of it the camera sees is that much smaller in his own units, and needs that many more pixels."""
    g = k.get("big", 1)
    if g == 1:
        return _window(s, k, margin)
    import shotlist
    u = shotlist.U
    shotlist.U = u * g
    try:
        r = _window(s, k, margin)
    finally:
        shotlist.U = u
    return r and (r[0], r[1] / g)


back = lambda name, a, z, at, r, back, **k: dict(kind="back", name=name, a=a, z=z, at=at, r=r, back=back, **k)
HIT = (-0.02, -0.20, 1.60)     # where his fist is on the field on frame 0 (on its near side: the light runs over it where we can see it)
DOME = (0.44, 0.16, 1.16)     # the middle of Doom's field: as far from him all round
DOOM1 = (0.43, 0.16, 0.0)
B2 = (-0.70, 0.62)             # the black suit and Doom, both on one card (x of their feet)
MEET = (0.0, 0.0, 2.75)        # over the street: fist on fist
JAW = (0.46, -0.13, 1.57)      # where the sleeping man's fist lands
STAR = ("#FFFFFF", "#7FA8FF", "#4A5CFF")  # the light of Cosmic Spider-Man

R_F = math.dist(HIT, DOME)


def dome(a, e):
    """A place on the field: so many degrees round from its left side toward us, so many up."""
    a, e = math.radians(a), math.radians(e)
    return (DOME[0] - R_F * math.cos(e) * math.cos(a), DOME[1] - R_F * math.cos(e) * math.sin(a), DOME[2] + R_F * math.sin(e))


SP = (-0.70, -0.12, 0.0)        # where he stands to hammer on it (an arm from the field)
DOWN = (-2.55, 0.35, 0.0)       # where the beam leaves him, on his back in the snow
JAB = [dome(24, 28), dome(32, 2), dome(20, 40)]
LEAN = dome(26, 22)             # where he leans on it, out of breath
ROW = ((-0.95, 9.0), (0.0, 9.0), (0.95, 9.0))   # the three of them, side by side down the street (clear of the parked cars, and of the camera that stands in front of each)
LAMPS = ((1.54, 3.60, 0.54), (2.66, 3.60, 0.54))  # the right car's two lamps (it faces us)
GRILLE = (2.10, 3.42, 0.0)      # Doom, on his seat against its face
STANDS = (1.75, 2.55, 0.0)      # ... and on his feet in front of it
WAKES = (0.20, 0.90, 0.0)       # where the suit comes off him
TAKES = (0.62, 2.05, 0.0)       # the hideout: where the light runs into Doom (at 2.25 the corner of his cape hung inside the foot of the tube: 0.78 m round (1.72, 2.75))
TOP = (1.72, 2.75, 2.42)        # the cap of the tube
SAT = (-1.10, 1.90, 0.0)        # where the bang leaves him
UP1 = 1.3                       # how much higher the two hover in "So who wins?" than their take draws them (1.8 m): over the cars, not on them
BIG = (0.0, 60.0)               # Galactus behind the end of the street (the elevated line is at 47), eighty times a man
SILVER = ("#FFFFFF", "#CFE0FF", "#8FA8FF")
VIOLET = ("#F0E6FF", "#8A6CFF", "#4A2ACF")
WARM = ("#FFE9C8", "#FF9A5A", "#FF4A2A")
POWER = ("#FFFFFF", "#E0C2FF", "#9A6CFF")
# ---- the fights stand in DEPTH (the owner, December 31, 2026: "u make them so close to each other and it looks bad"): in a tall picture two men side by side are always a hand apart, so one is
# near the lens and the other 2 to 3 m behind him, on the picture's diagonal, and webs, beams and magic cross the space between them.
R_N = 0.73                      # his field: the same all round him wherever he stands
DFAR = (0.80, 2.50, 0.0)        # Doom, far on the right (the hook, the blast)
DNEAR = (0.62, 0.0, 0.0)        # Doom, near us, with the other one far behind him
DOOM2 = (0.52, 1.05, 0.0)       # Doom in a field as wide as the street
SP2 = (-0.62, 0.06, 0.0)
R_W = 1.12
DB = (0.62, 1.70, 0.0)          # where the black suit comes through the field
BK1 = (-0.30, 0.40, 0.0)        # ... and where the magic has him


def on_field(at, r, a, e):
    """A place on the field of a man at `at`: so many degrees round from its left side toward us, so many up."""
    a, e = math.radians(a), math.radians(e)
    return (at[0] - r * math.cos(e) * math.cos(a), at[1] - r * math.cos(e) * math.sin(a), 1.16 + r * math.sin(e))


off_field = lambda at, p: (p[0] - at[0], p[1] - at[1], p[2] - 1.16)   # which way the field looks there
shield = lambda name, a, z, at, hits, **k: dict(kind="field", name=name, a=a, z=z, at=(at[0], at[1], 1.16), hits=hits, **k)
web = lambda name, a, z, frm, to, n, **k: dict(kind="thwip", name=name, a=a, z=z, frm=frm, to=to, n=n, **k)
rune = lambda name, a, z, at, n, **k: dict(kind="rune", name=name, a=a, z=z, at=at, n=n, **k)
STUCK = [on_field(DFAR, R_N, 24, -2), on_field(DFAR, R_N, 36, -20)]   # (never in front of his face)
R_H = 0.64                      # (a little smaller there: the far one must stand clear of it)
THROWN = [on_field(DNEAR, R_H, -22, 24), on_field(DNEAR, R_H, -14, -8), on_field(DNEAR, R_H, -24, 46)]
HAM = [on_field(DOOM2, R_W, 62, 12), on_field(DOOM2, R_W, 60, -2), on_field(DOOM2, R_W, 64, 9), on_field(DOOM2, R_W, 60, 0), on_field(DOOM2, R_W, 62, 14)]
SMASH = on_field(DB, R_N, 50, 30)
NIGHT = dict(k=1.5, width=0.011)  # (the black suit against a night sky: a wider edge of light, or he is a hole in it)
CLASH = (0.24, 1.30, 3.55 + UP1)


def carve(f):  # where Doom's light meets the street: it runs after him through the snow, and he swings over it
    return (keyed([(-6, 0.30), (0, -0.05), (14, -0.80, "lin"), (N, -0.80)], f), keyed([(-6, 1.7), (0, 1.35), (14, 0.55, "lin"), (N, 0.55)], f), 0.03)


CUT = dict(  # the cuts
    h2=c["doctor"] - 5, u1=c["unfair"], u2=b.palm + 14, u3=b.which, r1=c["regular"], r2=c["beat"] - 2, r3=c["worked"] + 4, f1=c["field"], f2=c["dooms"], b1=c["black"], bk=c["blackw"] - 2, k1=c["ko"], k2=c["outw"], k3=c["suit2"],
    k4=c["without"] - 2, l1=c["loud"], l2=c["hates"], y1=c["noise"] + 3, y2=c["just"] + 2, y3=c["name"] + 4, y4=c["cosmic"], c1=c["goes"], hk1=c["hulk"] + 2, hk2=c["put"], hk3=c["hulkw"] + 7, fn1=c["finally"] + 4, fn2=c["fin"],
    s1=c["stolen"] + 4, s2=b.drain, s3=c["silver"] - 2, s4=c["andfrom"] + 4, x1=c["except"] + 2, x2=c["onsp"], w1=c["blew"] + 2, w2=c["blewup"], w3=c["facew"], z1=c["end"] + 6, z2=c["even"] - 4)


def hops(f):  # h2: far behind Doom, never twice in the same place
    a = CUT["h2"]
    return (keyed([(a, -1.05), (b.jab + 1, -1.05), (b.jab + 6, -0.62), (b.jab + 8, -0.62), (b.jab + 13, -0.95), (N, -0.95)], f), 2.10,
            -SKY + keyed([(a - 2, 0.35), (a + 2, 0.0, "in"), (b.jab + 1, 0.0), (b.jab + 5, 0.62, "out"), (b.jab + 9, 0.0, "in"), (b.jab + 11, 0.26, "out"), (b.jab + 13, 0.0, "in"), (N, 0.0)], f))


def near_blown(f):  # u1: he stands near us, and the beam carries him past the lens
    return (keyed([(0, -0.20), (b.palm + 3, -0.20), (b.palm + 6, -0.34, "in"), (CUT["u2"] + 2, -2.2, "lin"), (N, -2.2)], f), keyed([(0, 0.15), (b.palm + 5, 0.15), (CUT["u2"] + 2, -0.35, "lin"), (N, -0.35)], f),
            -SKY + keyed([(0, 0.0), (b.palm + 4, 0.0), (CUT["u2"], 0.75, "out"), (N, 0.75)], f))


leaps = lambda f: (0.0, keyed([(CUT["bk"] - 2, -0.55), (b.smash, SMASH[1], "lin"), (b.smash + 7, SMASH[1] - 0.35, "out"), (N, SMASH[1] - 0.35)], f), -SKY)   # from beside the lens into the street, and through it


def blown(f):  # carried off by the beam: it holds him a moment, then all the way
    return keyed([(0, SP[0]), (b.palm + 4, SP[0]), (b.palm + 8, SP[0] - 0.22, "in"), (CUT["u2"] + 2, -3.9, "lin"), (N, -3.9)], f), SP[1], -SKY + keyed([(0, 0.0), (b.palm + 6, 0.0), (CUT["u2"], 0.55, "out"), (N, 0.55)], f)


def skids(f):  # down out of the air on to his back, and on through the snow
    return keyed([(0, -1.0), (b.slide - 4, -1.0), (b.slide, -1.9, "lin"), (b.slide + 10, DOWN[0], "out"), (N, DOWN[0])], f), DOWN[1], -SKY + keyed([(0, 0.8), (b.slide - 4, 0.8), (b.slide, 0.0, "in"), (N, 0.0)], f)


def flicked(f):  # one finger, and the field throws him off
    return keyed([(0, SP[0]), (b.flick + 1, SP[0]), (b.flick + 10, -4.6, "lin"), (N, -4.6)], f), SP[1], -SKY + keyed([(0, 0.0), (b.flick + 1, 0.0), (b.flick + 10, 1.0, "out"), (N, 1.0)], f)


walks = lambda f: (keyed([(CUT["k2"] - 2, -0.85), (CUT["k3"] + 2, 0.05, "lin")], f), -0.10, 0.0)   # he walks off across the front (and we stay with what lies in the snow)
intocar = lambda f: (keyed([(0, 0.85), (CUT["l1"] - 1, 0.85), (b.crash, GRILLE[0], "lin"), (N, GRILLE[0])], f), keyed([(0, 2.0), (CUT["l1"] - 1, 2.0), (b.crash, GRILLE[1], "lin"), (N, GRILLE[1])], f), -SKY + keyed([(0, 0.95), (CUT["l1"] - 1, 0.95), (b.crash, 0.0, "in"), (N, 0.0)], f))
upandaway = lambda f: (0.45 + 0.02 * (f - CUT["hk2"]), 0.10, -SKY + keyed([(CUT["hk2"] - 2, 1.2), (CUT["hk2"] + 6, 7.0, "in"), (CUT["hk3"] + 2, 16.0, "out")], f))   # (where his middle is, less SKY)
faces = lambda f: math.atan2(upandaway(f)[2] + SKY - 0.7, 2.7)   # hk2: how steeply the camera looks up at him; his card leans over by as much, or he is seen from the edge: a line, and then half a second of empty sky
def flung(f):
    x, y, z = upandaway(f)
    return x, y + SKY * math.sin(faces(f)), z + SKY - SKY * math.cos(faces(f))
rides = lambda f: (keyed([(CUT["s3"] - 2, -2.5), (CUT["s4"] + 2, 1.9, "lin")], f), -0.5, -SKY + 3.05 + 0.22 * math.sin((f - CUT["s3"]) * 0.42) + 0.012 * (f - CUT["s3"]))
knocked = lambda f: (keyed([(0, TAKES[0]), (b.bang, TAKES[0]), (b.bang + 9, SAT[0], "out"), (N, SAT[0])], f), keyed([(0, TAKES[1]), (b.bang, TAKES[1]), (b.bang + 9, SAT[1], "out"), (N, SAT[1])], f), -SKY + keyed([(0, 0.0), (b.bang, 0.0), (b.bang + 4, 0.55, "out"), (b.bang + 9, 0.0, "in"), (N, 0.0)], f))


def falls(f):  # k1: on both of them until the blast, then down with him to where he lies
    return hold([(CUT["k1"], (-0.04, 0.0, 1.40)), (b.blast, (-0.08, 0.0, 1.36)), (b.flat + 1, (-1.72, 0.0, 0.62)), (CUT["k2"], (-1.78, 0.0, 0.60))])(f)


def lifted(f):  # k1: the two of them; up a little after him; down with him to where he lies
    return hold([(CUT["k1"], (0.06, 0.9, 1.32)), (b.blast, (0.08, 0.9, 1.40)), (b.blast + 4, (0.02, 0.9, 1.62)), (b.flat + 1, (-0.10, 0.9, 1.12)), (CUT["k2"], (-0.12, 0.9, 1.08))])(f)


def three(f):  # it lands on each of them, holds, and whips on to the next
    a, e = CUT["u3"], CUT["r1"]
    n = (e - a) / 3
    z = (1.26, 1.20, 1.52)
    return hold([(a, (ROW[0][0] - 0.03, 9.0, z[0])), (a + n - 4, (ROW[0][0] + 0.02, 9.0, z[0] + 0.02)), (a + n, (ROW[1][0] - 0.02, 9.0, z[1])), (a + 2 * n - 4, (ROW[1][0] + 0.02, 9.0, z[1] + 0.02)), (a + 2 * n, (ROW[2][0] - 0.02, 9.0, z[2])), (e, (ROW[2][0] + 0.02, 9.0, z[2] + 0.04))])(f)


def looks_up(f):  # r3: from the snow at his feet up the street to what stands over the end of it
    a, e = CUT["r3"], CUT["f1"]
    p = hold([(a, (0.42, -2.35, 0.50)), (e, (0.30, -2.10, 0.56))])(f)
    l = hold([(a, (0.34, 6.0, 3.9)), (e, (0.30, 6.0, 4.5))])(f)
    return p, l, 17.0, hold([(a, -5.0), (e, -1.0)])(f)


def after_hulk(f):  # hk2: up after him
    a, e = CUT["hk2"], CUT["hk3"]
    p = hold([(a, (-0.95, -2.7, 0.72)), (e, (-0.80, -2.5, 0.70))])(f)
    x, y, z = upandaway(f)
    t = min(1.0, max(0.0, (f - a) / 5.0))
    t = t * t * (3 - 2 * t)
    l = (0.20 + (x - 0.20) * t, 0.1, 2.1 + (z + SKY + 0.5 - 2.1) * t)   # (on him from the fifth frame on)
    return p, l, 17.0, hold([(a, 7.0), (e, -2.0)])(f)


alarm = lambda a, z: dict(kind="alarm", name="al", a=a, z=z)
lamp = lambda name, at, col, ks, r=1.2, **k: dict(kind="lamp", name=name, a=ks[0][0], z=ks[-1][0], at=at, col=col, keys=ks, r=r, **k)
bits = lambda f, at, kind, *r: dict(kind="bits", name="x", a=f, z=f, burst=(f, at, kind, *r))
gone_field = lambda name, a, z, hits, **k: dict(kind="field", name=name, a=a, z=z, at=DOME, hits=hits, **k)
ON, DARK = b.crash + 2, b.yell + 3   # the car's alarm

SHOTS = [
    # ---- the hook: his fist on Doom's force field, and three more
    dict(n="h1", set="snow", a=0, b=CUT["h2"], lamps="doom", cards=[snow("spidey", (0.0, 0.40, -SKY)), snow("doom", DFAR)], shutter=FIGHT, look=(0.16, 0.9, 1.74), look1=(0.24, 0.9, 1.80), fh=(3.40, 3.15), lens=18, az=(-9, 2), el=(-9, -6), roll=(12, 5), ease="io",
         shake=[(1, 0.006), (12, 0.006)], burst=[(-2, carve(0), "gspark"), (3, carve(4), "flake"), (6, carve(7), "gspark"), (12, carve(13), "gspark")],
         fx=[bits(-3, carve(-1), "powder", 0.12), bits(5, carve(6), "powder", 0.12), bits(11, carve(12), "powder", 0.12), shield("h1", 0, CUT["h2"], DFAR, [(0, STUCK[0]), (16, STUCK[1])]), beam("h1b", -5, 14, ("doom", "h1p"), carve, r=0.036, watts=55, off=0.45, ends=0.6, wind=False, heat=6.0), rune("h1", -8, 15, ("doom", "h1p"), lambda f: tuple(q - p for q, p in zip(carve(f), (0.38, 2.5, 1.5))), r=0.36, fire=-4),
             web("h1a", -2, 13, ("spidey", "h1r"), STUCK[0], off_field(DFAR, STUCK[0]), let=10, until=CUT["h2"] + 2), web("h1b", 14, CUT["h2"] + 2, ("spidey", "h1r"), STUCK[1], off_field(DFAR, STUCK[1]), let=99),
             dict(kind="web", name="h1", a=-8, z=CUT["h2"], frm=("spidey", "h1w"), to=(-0.75, 0.3, 6.2))]),
    dict(n="h2", set="snow", a=CUT["h2"], b=CUT["u1"], lamps="doom", cards=[snow("spidey", hops), snow("doom", DNEAR)], shutter=FIGHT, look=(0.02, 0.5, 1.38), look1=(0.06, 0.4, 1.46), fh=(3.4, 3.05), lens=18, az=(4, -4), el=(-5, -3), roll=(-8, -3), fstop=5.6,
         shake=[(b.jab + 7 * i + 1, 0.005) for i in range(3)], burst=[(b.jab + 7 * i, THROWN[i], "gspark") for i in range(3)] + [(CUT["h2"] + 2, (-1.05, 2.05, 0.05), "flake"), (b.jab + 9, (-0.62, 2.05, 0.05), "flake"), (b.jab + 13, (-0.95, 2.05, 0.05), "flake")],
         fx=[shield("h2", CUT["h2"], CUT["u1"], DNEAR, [(b.jab + 7 * i, THROWN[i]) for i in range(3)])] + [web(f"h2{i}", b.jab + 7 * i - 2, (b.jab + 7 * i + 5) if i < 2 else CUT["u1"] + 2, ("spidey", "h2l" if i == 1 else "h2r"), THROWN[i], off_field(DNEAR, THROWN[i]), let=(b.jab + 7 * i + 1) if i < 2 else 999, until=CUT["u1"] + 2, splat=0.36) for i in range(3)]),
    # ---- "sounds unfair": one open hand, and he is on his back in the snow; but which Spider-Man?
    dict(n="u1", set="snow", a=CUT["u1"], b=CUT["u2"], lamps="doom", cards=[snow("doom", (0.80, 2.30, 0.0)), snow("spidey", near_blown)], shutter=FIGHT, look=(0.12, 0.9, 1.34), look1=(0.22, 1.0, 1.42), fh=(3.4, 2.9), lens=18, az=(11, 3), el=(-7, -4), roll=(-9, -2), ease="io",
         shake=[(b.palm + 5, 0.009)], burst=[(b.palm + 4, (-0.16, 0.05, 1.2), "gspark"), (b.palm + 6, (-0.45, 0.1, 0.05), "flake")],
         fx=[bits(b.palm + 5, (-0.3, 0.1, 0.05), "powder", 0.15, (-0.05, -0.02, 0.02)), rune("u1", CUT["u1"] - 1, CUT["u2"] + 2, ("doom", "u1p"), lambda f: (-1.02, -2.0, -0.28), r=0.52, fire=b.palm + 2, watts=70), beam("u1", b.palm + 2, CUT["u2"] + 3, ("doom", "u1p"), ("spidey", "u1c"), r=0.046, watts=110, off=0.45, ends=0.8, wind=False)]),
    dict(n="u2", set="snow", a=CUT["u2"], b=CUT["u3"], cards=[snow("spidey", skids)], shutter=FIGHT, look=(-1.95, 0.35, 0.62), look1=(-2.45, 0.35, 0.66), fh=(2.5, 1.95), lens=20, az=(14, 6), el=(1, -2), roll=(-8, -2), shake=[(b.slide + 2, 0.009)],
         burst=[(b.slide, (-1.9, 0.3, 0.05), "flake"), (b.slide + 5, (-2.3, 0.3, 0.05), "flake")],
         fx=[bits(b.slide + 2 * i, (-1.9 - 0.16 * i, 0.42, 0.08), "powder", 0.2, (-0.06, 0.0, 0.015)) for i in range(4)]),
    dict(n="u3", set="snow", a=CUT["u3"], b=CUT["r1"], cards=[snow("spidey", ROW[0] + (0.0,)), snow("black", ROW[1] + (0.0,)), snow("cosmic", ROW[2] + (-SKY,))], path=three, look=(0, 9, 1.3), fh=(1.9, 1.75), lens=24, az=(9, -6), el=(-4, -4), roll=(3, -3), ease="lin", shutter=0.5, fstop=4.0,
         fx=[back("u3a", CUT["u3"], CUT["r1"], (ROW[0][0], 9.0, 1.3), 0.50, 1.4, col=WARM, hot=False), back("u3b", CUT["u3"], CUT["r1"], (ROW[1][0], 9.0, 1.2), 0.50, 1.4, col=VIOLET, hot=False), back("u3c", CUT["u3"], CUT["r1"], (ROW[2][0], 9.0, 1.5), 0.55, 1.4, col=STAR, hot=False)]),
    # ---- the regular one: he beat up a herald of Galactus
    dict(n="r1", set="day", a=CUT["r1"], b=CUT["r2"], cards=[day("feat", (0.0, 0.1, 0.0))], shutter=FIGHT, look=(0.0, 0.1, 1.14), look1=(0.06, 0.1, 1.08), fh=(3.5, 3.0), lens=18, az=(-13, -5), el=(-7, -4), roll=(7, 1),
         fx=[back("r1f", CUT["r1"], CUT["r2"], ("feat", "r1s"), 0.34, 0.6, col=FIRE, hot=False)]),
    dict(n="r2", set="day", a=CUT["r2"], b=CUT["r3"], cards=[day("feat", (0.0, 0.1, 0.0))], shutter=FIGHT, look=(0.18, 0.1, 1.16), look1=(0.42, 0.1, 0.98), fh=(3.0, 2.6), lens=20, az=(11, 3), el=(-5, -2), roll=(-8, -1),
         shake=[(b.beatup + 2, 0.005), (b.beatup + 10, 0.006), (b.beatup + 18, 0.009)], burst=[(b.beatup, (0.36, 0.0, 1.46), "spark"), (b.beatup + 8, (0.47, 0.0, 1.10), "spark"), (b.beatup + 16, (0.62, 0.0, 1.34), "spark"), (b.gone, (0.75, 0.0, 1.3), "ash", 0.4), (b.gone + 7, (1.2, 0.0, 0.1), "flake")]),
    dict(n="r3", set="day", a=CUT["r3"], b=CUT["f1"], cards=[day("spidey", (-0.25, 0.55, 0.0)), day("fire", (0.85, 1.50, 0.0)), day("galactus", BIG + (-106.0,), big=80)], cam=looks_up, look=(0.2, 6.0, 4.0), fh=(4.0, 4.0), lens=17, fstop=11.0, shutter=0.45, burst=[(CUT["r3"] - 2, (0.85, 1.5, 0.25), "steam"), (b.looks, (0.85, 1.5, 0.25), "steam")]),
    # ---- but not through that field
    dict(n="f1", set="snow", a=CUT["f1"], b=CUT["f2"], lamps="doom", cards=[snow("spidey", SP2), snow("doom", DOOM2)], shutter=FIGHT, look=(-0.02, 0.5, 1.34), look1=(0.0, 0.5, 1.34), fh=(3.45, 3.0), lens=20, az=(-13, -4), el=(-5, -3), roll=(7, 2),
         shake=[(b.hammer + 6 * i + 1, 0.005) for i in range(5)], burst=[(b.hammer + 6 * i, HAM[i], "gspark") for i in range(5)], fx=[shield("f1", CUT["f1"], CUT["f2"], DOOM2, [(b.hammer + 6 * i, HAM[i]) for i in range(5)], level=0.7)]),
    dict(n="f2", set="snow", a=CUT["f2"], b=CUT["b1"], lamps="doom", cards=[snow("doom", DOOM1), snow("spidey", flicked)], look=(-0.04, 0.1, 1.52), look1=(0.19, 0.1, 1.56), fh=(2.3, 1.60), ease="in_", lens=28, az=(9, 2), el=(-3, -1), roll=(-6, 0), shutter=0.55,  # (wide enough for both heads and nearly still until the finger lands, then in on Doom: it pushed in at once, and Spider-Man's face had slid out of the left edge nine frames before he was flicked)
         shake=[(b.flick + 2, 0.008)], burst=[(b.flick, LEAN, "gspark")], fx=[gone_field("f2", CUT["f2"], CUT["b1"], [(b.flick, LEAN)], level=0.3)]),
    # ---- the black suit
    dict(n="b1", set="snow", a=CUT["b1"], b=CUT["bk"], cards=[snow("spidey", DOWN)], look=(-2.52, 0.35, 0.60), look1=(-2.50, 0.35, 0.98), fh=(2.0, 1.42), lens=24, az=(10, 2), el=(2, -3), roll=(6, 0),
         fx=[back("b1", b.ooze, CUT["bk"], (DOWN[0], DOWN[1], 0.8), grow((b.ooze, 0.05), (b.eyes, 0.40), (N, 0.44)), 1.2, col=VIOLET, hot=False)]),
    dict(n="bk", set="snow", a=CUT["bk"], b=CUT["k1"], lamps="doom", cards=[snow("black", leaps), snow("doom", DB)], rim=NIGHT, shutter=FIGHT, look=(0.02, 0.9, 1.50), look1=(0.14, 1.0, 1.42), fh=(3.6, 3.2), lens=18, az=(-9, 1), el=(-8, -5), roll=(10, 3),
         shake=[(b.smash + 2, 0.012)], burst=[(b.smash, SMASH, "gspark"), (b.smash + 7, (-0.6, SMASH[1] - 0.4, 0.05), "flake")], fx=[bits(b.smash, (DB[0], DB[1], 1.16), "shard", R_N * 1.05), bits(b.smash, SMASH, "shard", 0.2), shield("bk", CUT["bk"], CUT["k1"], DB, [(b.smash - 1, SMASH)], gone=b.smash + 1)]),
    # ---- Doom puts him down; the suit does not stay down
    dict(n="k1", set="snow", a=CUT["k1"], b=CUT["k2"], lamps="doom", cards=[snow("black", (BK1[0], BK1[1], -SKY)), snow("doom", (0.80, 2.45, 0.0))], shutter=FIGHT, path=lifted, look=(0.06, 0.9, 1.34), fh=(3.6, 4.0), lens=18, az=(10, 1), el=(-5, 1), roll=(-8, -2), ease="io",
         shake=[(b.blast + 1, 0.013), (b.flat + 1, 0.008)], burst=[(b.blast, (BK1[0], BK1[1], 0.1), "gspark"), (b.flat, (BK1[0] - 0.2, BK1[1], 0.05), "flake")],
         fx=[bits(b.blast, (BK1[0], BK1[1], 0.1), "powder", 0.45, (0.0, 0.0, 0.05)), bits(b.flat, (BK1[0] + 0.2, BK1[1] + 0.35, 0.05), "powder", 0.4), rune("k1g", b.catch - 5, b.blast + 5, (BK1[0], BK1[1], 0.035), (0.0, 0.0, 1.0), r=0.66, fire=b.blast, watts=130, turn=9.0), rune("k1h", b.catch - 5, b.blast + 4, ("doom", "k1p"), lambda f: (-1.22, -2.0, -0.4), r=0.26, fire=b.blast, watts=30),
             *[beam(f"k1{i}", b.blast + abs(i - 1), b.blast + 5 + abs(i - 1), (BK1[0] + 0.42 * (i - 1), BK1[1] + 0.42, 0.02), (BK1[0] + 0.42 * (i - 1), BK1[1] + 0.42, 5.6), r=(0.034, 0.055, 0.034)[i], watts=(0, 260, 0)[i], lights=i == 1, grow=2, fade=3, off=0.2, ends=0.6, wind=False, heat=6.0) for i in range(3)]]),
    dict(n="k2", set="snow", a=CUT["k2"], b=CUT["k3"], lamps="doom", cards=[snow("black", (-0.15, 0.75, 0.0)), snow("doom", walks)], look=(-0.95, 0.4, 0.88), look1=(-0.80, 0.4, 0.92), fh=(3.3, 3.0), lens=24, az=(-12, -6), el=(1, 0), roll=(-5, -1), fstop=5.6),
    dict(n="k3", set="snow", a=CUT["k3"], b=CUT["k4"], lamps="doom", cards=[snow("black", (-0.30, 1.70, 0.0)), snow("doom", (0.40, -0.6, 0.0))], look=(0.30, -0.2, 1.58), look1=(0.245, -0.2, 1.62), fh=(1.78, 1.50), lens=28, az=(-7, -1), el=(-3, -1), roll=(5, 0), fstop=8.0),  # (8 cm further right and a tenth wider: his mask was cut in half by the right edge all through the shot)
    dict(n="k4", set="snow", a=CUT["k4"], b=CUT["l1"], lamps="doom", cards=[snow("fight", (0.0, 0.0, 0.0))], shutter=FIGHT, rim=NIGHT, look=(-0.16, 0.0, 1.36), look1=(0.02, 0.0, 1.42), fh=(4.0, 3.6), lens=18, az=(12, 2), el=(1, -2), roll=(11, 4), ease="io",
         shake=[(b.swing + 2, 0.009)], burst=[(b.swing, JAW, "gspark")]),
    # ---- loud noise
    dict(n="l1", set="snow", a=CUT["l1"], b=CUT["l2"], lamps="doom", cards=[snow("doom", intocar)], shutter=FIGHT, look=(2.02, 3.5, 0.78), look1=(2.10, 3.5, 0.84), fh=(2.7, 2.1), lens=20, az=(-12, -4), el=(-2, -1), roll=(7, 1),
         shake=[(b.crash + 2, 0.009)], burst=[(b.crash, (2.1, 3.7, 0.5), "flake"), (b.crash, (2.1, 4.4, 1.0), "flake")], fx=[bits(b.crash, (2.1, 3.95, 1.0), "powder", 0.35, (0.0, 0.03, 0.03)), bits(b.crash + 2, (2.1, 3.95, 1.05), "powder", 0.45, (0.0, 0.03, 0.02)), alarm(ON, CUT["l2"])]),
    dict(n="l2", set="snow", a=CUT["l2"], b=CUT["y1"], cards=[snow("black", (0.20, 0.80, 0.0))], look=(0.20, 0.8, 1.22), look1=(0.14, 0.8, 1.26), fh=(2.5, 2.15), lens=22, az=(10, 3), el=(-5, -3), roll=(-7, -1), fx=[alarm(CUT["l2"], CUT["y1"])]),
    dict(n="y1", set="snow", text_y=0.800, a=CUT["y1"], b=CUT["y2"], lamps="doom", cards=[snow("doom", GRILLE)], look=(2.10, 3.42, 0.96), look1=(2.10, 3.42, 0.99), fh=(1.05, 0.84), lens=30, az=(8, -2), el=(-2, 0), roll=(-5, 0), fx=[alarm(CUT["y1"], CUT["y2"])]),
    dict(n="y2", set="snow", a=CUT["y2"], b=CUT["y3"], lamps="doom", cards=[snow("doom", STANDS), snow("black", (0.50, 1.05, 0.0))], look=(1.25, 1.9, 1.30), look1=(1.40, 2.1, 1.36), fh=(3.3, 2.9), lens=18, az=(-14, -6), el=(-8, -5), roll=(8, 2), fx=[alarm(CUT["y2"], CUT["y3"])]),
    dict(n="y3", set="snow", a=CUT["y3"], b=CUT["y4"], lamps="doom", cards=[snow("doom", STANDS)], look=(1.75, 2.55, 1.36), look1=(1.75, 2.55, 1.30), fh=(2.9, 2.3), lens=17, az=(3, -3), el=(-10, -7), roll=(-6, 4),
         shake=[(b.yell + 2, 0.008)], burst=[(b.yell, (1.75, 2.2, 0.1), "flake"), (b.yell + 3, (1.6, 1.4, 0.1), "flake"), (b.yell + 6, (1.9, 0.4, 0.1), "flake"), (b.yell + 3, LAMPS[0], "glass"), (b.yell + 3, LAMPS[1], "glass")],
         fx=[alarm(CUT["y3"], DARK), dict(kind="ring", name="y3", a=b.yell, z=CUT["y4"] + 2, at=(STANDS[0] - 0.24, STANDS[1] + 0.28, 1.6), n=3, up=True, reach=1.7)]),
    dict(n="y4", set="snow", a=CUT["y4"], b=CUT["c1"], cards=[snow("spidey", (WAKES[0], WAKES[1], -SKY))], shutter=FIGHT, look=(0.10, 0.9, 1.50), look1=(-0.10, 0.9, 1.70), fh=(2.9, 2.6), lens=19, az=(12, 5), el=(-7, -4), roll=(-9, -3),
         fx=[bits(b.off, (0.2, 0.9, 1.3), "black", 0.5, (-0.11, 0.0, 0.03)), bits(b.off + 3, (0.0, 0.9, 1.5), "black", 0.4, (-0.13, 0.0, 0.02))], burst=[(b.off, (0.3, 0.9, 0.1), "flake")]),
    # ---- cosmic
    dict(n="c1", set="snow", a=CUT["c1"], b=CUT["hk1"], cards=[snow("spidey", (-0.25, 0.70, -SKY))], look=(-0.25, 0.7, 1.12), look1=(-0.25, 0.7, 1.62), fh=(2.25, 2.0), lens=22, az=(-10, -2), el=(-3, -8), roll=(6, -2),
         fx=[back("c1", b.stars - 3, CUT["hk1"], (-0.25, 0.7, 1.5), grow((b.stars - 3, 0.05), (b.stars + 4, 0.40, "out"), (N, 0.44)), 1.2, col=STAR, hot=False), bits(b.stars, (-0.25, 0.7, 1.7), "star", 0.5), bits(b.stars + 5, (-0.25, 0.7, 1.2), "star", 0.5)]),
    dict(n="hk1", set="day", a=CUT["hk1"], b=CUT["hk2"], cards=[day("smash", (0.0, 0.1, -SKY))], shutter=FIGHT, look=(0.10, 0.1, 1.42), look1=(0.22, 0.1, 1.86), fh=(4.0, 3.6), lens=17, az=(-12, -3), el=(-9, -6), roll=(8, 0),
         shake=[(b.upper + 2, 0.010)], burst=[(b.upper, (0.42, 0.0, 1.52), "bolt"), (b.upper, (0.42, 0.0, 1.52), "glint")]),
    dict(n="hk2", set="day", a=CUT["hk2"], b=CUT["hk3"], cards=[day("hulk", flung, tilt=lambda f: -math.degrees(faces(f))), day("cosmic", (-0.55, 0.1, -SKY))], cam=after_hulk, look=(0.3, 0.1, 4.0), fh=(4.0, 6.0), lens=17, fstop=8.0, shutter=FIGHT, burst=[(CUT["hk2"] + 1, (0.4, 0.1, 0.1), "flake")],
         fx=[back("hk2", CUT["hk3"] - 5, CUT["hk3"] + 1, lambda f: (upandaway(f)[0] - 1.3, 0.3, upandaway(f)[2] + SKY), grow((CUT["hk3"] - 5, 0.1), (CUT["hk3"] - 2, 1.7, "out"), (CUT["hk3"] + 1, 1.5)), 0.5, col=STAR, hot=False),
             dict(kind="ball", name="hk2l", a=CUT["hk3"] - 5, z=CUT["hk3"] + 1, at=lambda f: (upandaway(f)[0] - 1.4, -0.4, upandaway(f)[2] + SKY - 2.9), r=0.004, col=("#FFFFFF",) * 3, watts=5200)]),  # (the light round the star he ends as, and the light on it: it is a card seen from its shaded side)
    dict(n="hk3", set="space", text_y=0.777, a=CUT["hk3"], b=CUT["fn1"], cards=[far("hulk", (0.0, 0.0, 2.0 - SKY))], look=(0.0, 0.0, 2.0), look1=(0.15, 0.0, 1.5), ease="out", fh=(4.3, 3.6), lens=22, az=(-8, -2), el=(4, 2), roll=(-10, -4), fstop=8.0),
    # ---- "Finally."
    dict(n="fn1", set="snow", text_y=0.777, a=CUT["fn1"], b=CUT["fn2"], lamps="doom", cards=[snow("doom", (1.30, 1.60, 0.0))], look=(1.30, 1.6, 1.68), look1=(1.39, 1.6, 1.70), fh=(0.98, 0.74), lens=32, az=(-9, -2), el=(-6, -3), roll=(5, 0),
         fx=[lamp("fn1", (0.1, 0.4, 2.9), "#9FC4FF", [(CUT["fn1"] - 1, 0.0), (b.flare, 160.0), (CUT["fn2"] + 1, 320.0)])]),
    dict(n="fn2", set="snow", a=CUT["fn2"], b=CUT["s1"], lamps="doom", cards=[snow("doom", (1.30, 1.60, 0.06))],  # (6 cm up: the hem of his cape swung 2 cm into the snow for three frames, under the picture)
         look=(1.30, 1.6, 1.34), look1=(1.30, 1.6, 1.42), fh=(2.75, 2.3), lens=20, az=(9, 2), el=(-9, -6), roll=(-6, -1),
         fx=[lamp("fn2", (0.1, 0.4, 2.9), "#9FC4FF", [(CUT["fn2"] - 1, 320.0), (CUT["s1"] + 1, 380.0)]),
             rune("fn2", CUT["fn2"] + 1, CUT["s1"] + 3, (1.30, 2.20, 1.62), (-0.05, -1.0, -0.08), r=grow((CUT["fn2"], 0.86), (CUT["s1"], 1.04, "out")), fire=CUT["fn2"] + 5, watts=70, turn=4.0, level=0.8),  # ("Finally.": he stood there with his arms out for 22 frames and nothing happened; now his magic opens behind him)
             rune("fn2g", CUT["fn2"] + 4, CUT["s1"] + 3, (1.30, 1.55, 0.05), (0.0, 0.0, 1.0), r=0.70, watts=40, turn=7.0, level=0.7)]),
    # ---- he has done it before: the Silver Surfer, Galactus
    dict(n="s1", set="lair", a=CUT["s1"], b=CUT["s2"], cards=[lair("surfer", CLOSED)], look=(1.72, 2.75, 1.36), look1=(1.72, 2.75, 1.46), fh=(2.3, 1.7), lens=24, az=(-13, -4), el=(-3, -1), roll=(6, 0),
         fx=[lamp("s1", (TOP[0], TOP[1] - 0.5, TOP[2] + 0.3), "#DCE8FF", [(CUT["s1"] - 1, 0.0), (c["stole"] + 3, 0.0), (c["stole"] + 8, 70.0), (CUT["s2"] + 1, 130.0)], 0.5), bits(c["stole"] + 10, (1.72, 2.6, 1.7), "star", 0.3, (0.0, 0.0, 0.035)), bits(c["power"], (1.72, 2.6, 1.5), "star", 0.3, (0.0, 0.0, 0.035))]),
    dict(n="s2", set="lair", a=CUT["s2"], b=CUT["s3"], lamps="doom", cards=[lair("doom", TAKES), lair("surfer", CLOSED)], look=(1.02, 2.5, 1.40), look1=(0.92, 2.5, 1.46), fh=(3.3, 3.2), lens=20, az=(11, 3), el=(-6, -3), roll=(-7, -1),  # (pushed in to 2.9 both faces were cut by the edges at the end; and 8 cm further left: his mask touched the left edge)
         fx=[beam("s2r", CUT["s2"] - 3, CUT["s3"] + 3, TOP, ("doom", "s2r"), r=0.030, col=SILVER, watts=70, wob=0.25),
             back("s2", CUT["s2"], CUT["s3"], (TAKES[0], TAKES[1], 1.45), grow((CUT["s2"], 0.10), (CUT["s3"], 0.36)), 1.0, col=SILVER, hot=False)]),
    dict(n="s3", set="roofs", a=CUT["s3"], b=CUT["s4"], steps=14, cards=[card("vroof", "doom", rides, gloss=G)], shutter=FIGHT, look=(-2.0, -0.5, 3.72), look1=(1.42, -0.5, 4.0), fh=(3.5, 3.1), lens=19, az=(-8, 2), el=(-13, -10), roll=(8, -3), ease="lin", fstop=8.0,
         fx=[back("s3", CUT["s3"], CUT["s4"], lambda f: (rides(f)[0], -0.5, rides(f)[2] + SKY - 0.12), 0.22, 0.8, col=SILVER, hot=False)]),
    dict(n="s4", set="space", a=CUT["s4"], b=CUT["x1"], cards=[far("galactus", (2.6, 30.0, -41.7), big=29), far("doom", (-1.05, 0.0, 2.0 - SKY))], look=(0.1, 0.0, 3.0), look1=(0.0, 0.0, 3.1), fh=(7.2, 6.2), lens=20, az=(-6, -1), el=(-10, -8), roll=(5, 0), fstop=11.0,
         fx=[beam("s4", CUT["s4"] - 3, CUT["x1"] + 3, ("galactus", "s4g"), ("doom", "s4r"), r=0.11, col=POWER, watts=0, wob=0.05, ends=0.4, off=0.45, lights=False, wind=False),  # (from the foot of his horn, never over his eyes; no threads: near the camera they were a scribble)  # (wob 0.3 and whole ends: the ball in his hand went from a fist to bigger than him and back in three frames)
             back("s4", CUT["s4"], CUT["x1"], (-1.05, 0.0, 3.0), grow((CUT["s4"], 0.2), (CUT["x1"], 0.36)), 1.0, col=POWER, hot=False)]),
    # ---- except the once he tried it on Spider-Man
    dict(n="x1", set="lair", a=CUT["x1"], b=CUT["x2"], cards=[lair("cosmic", CLOSED)], look=(1.72, 2.75, 1.30), look1=(1.72, 2.75, 1.42), fh=(2.4, 1.9), lens=24, az=(12, 4), el=(-3, -1), roll=(-6, 0),
         fx=[back("x1", CUT["x1"], CUT["x2"], (1.72, 2.75, 1.4), 0.18, 0.5, col=STAR, hot=False)]),
    dict(n="x2", set="lair", a=CUT["x2"], b=CUT["w1"], lamps="doom", cards=[lair("doom", PULL)], look=(-1.70, -0.1, 1.22), look1=(-1.80, -0.1, 1.22), fh=(1.95, 1.80), lens=20, az=(-13, -4), el=(-6, -3), roll=(8, 0), shutter=0.55, shake=[(b.pull + 1, 0.007)]),  # (it ends on the fist round the knob: pushed in further, hand and knob were outside the left edge once it was down)
    dict(n="w1", set="lair", a=CUT["w1"], b=CUT["w2"], cards=[lair("cosmic", CLOSED)], look=(1.72, 2.75, 1.42), look1=(1.72, 2.75, 1.46), fh=(1.95, 1.55), lens=26, az=(-8, 6), el=(-2, -2), roll=(5, -4), ease="io",
         fx=[lamp("w1", (1.72, 0.7, 2.3), "#BFD4FF", [(CUT["w1"] - 1, 18.0), (b.crack, 40.0), (CUT["w2"] - 3, 90.0), (CUT["w2"] + 1, 380.0)], 0.6, spec=0.0), back("w1", CUT["w1"], CUT["w2"], (1.72, 2.75, 1.4), grow((CUT["w1"], 0.18), (CUT["w2"], 0.40)), 0.5, col=STAR, hot=False), bits(b.crack, (1.72, 2.6, 1.6), "star", 0.3, (0.0, 0.0, 0.04))]),
    dict(n="w2", set="lair", a=CUT["w2"], b=CUT["w3"], lamps="doom", cards=[lair("doom", knocked)], shutter=FIGHT, look=(0.62, 2.25, 1.32), look1=(-1.27, 2.0, 0.80), fh=(3.3, 3.5), lens=18, az=(-12, -4), el=(-6, -4), roll=(9, 2),
         shake=[(b.bang + 2, 0.018)], burst=[(b.bang, (1.72, 2.55, 1.4), "glass"), (b.bang, (1.72, 2.55, 1.4), "bolt"), (b.bang, (1.72, 2.55, 0.9), "chunk"), (b.bang + 1, (1.5, 2.4, 1.6), "glass", 0.5, (-0.10, -0.03, 0.02))],
         fx=[beam("w2r", CUT["w2"] - 3, b.bang + 1, TOP, ("doom", "w2r"), r=0.034, col=STAR, watts=90, wob=0.3), beam("w2l", CUT["w2"] - 3, b.bang + 1, (TOP[0] - 0.12, TOP[1] - 0.1, TOP[2] - 0.05), ("doom", "w2l"), r=0.030, col=STAR, watts=0, wob=0.3, lights=False),
             lamp("w2", (1.5, 2.2, 1.6), "#DCE8FF", [(b.bang - 1, 0.0), (b.bang, 2600.0), (b.bang + 5, 700.0), (CUT["w3"] + 1, 120.0)], 0.8), bits(b.bang, (1.72, 2.55, 1.5), "star", 0.6, (-0.06, -0.02, 0.02))]),
    dict(n="w3", set="lair", a=CUT["w3"], b=CUT["z1"], lamps="doom", cards=[lair("doom", SAT)], look=(-1.10, 1.9, 0.74), look1=(-1.10, 1.9, 0.86), fh=(1.95, 1.5), lens=24, az=(8, 2), el=(-2, 0), roll=(-5, 0),
         shake=[(b.clank + 1, 0.006)], burst=[(CUT["w3"], (-1.1, 1.8, 1.0), "soot"), (b.clank, (-1.08, 1.78, 1.12), "spark")]),
    # ---- so who wins
    dict(n="z1", set="snow", a=CUT["z1"], b=CUT["z2"], lamps="doom", cards=[snow("cosmic", (-0.60, 0.30, UP1 - SKY - 0.40)), snow("doom", (1.06, 2.40, UP1 - SKY + 1.30))], shutter=0.55, look=(0.04, 1.0, 3.04 + UP1), look1=(0.0, 1.0, 3.08 + UP1), fh=(3.9, 3.55), lens=18, az=(-10, 5), el=(-12, -7), roll=(9, -5), ease="io", shake=[(CUT["z1"] + 11, 0.007), (CUT["z1"] + 16, 0.007)],
         burst=[(CUT["z1"] + 10, CLASH, "bolt"), (CUT["z1"] + 11, CLASH, "gspark"), (CUT["z1"] + 16, CLASH, "bolt")],
         fx=[rune("z1", CUT["z1"] - 1, CUT["z2"] + 2, ("doom", "z1d"), lambda f: (-0.09, -1.0, -0.5), r=0.32, fire=CUT["z1"] + 8, watts=50), beam("z1d", CUT["z1"] + 7, CUT["z2"] + 3, ("doom", "z1d"), CLASH, r=0.042, watts=80, heat=4.0, off=0.45, ends=0.8, wind=False), beam("z1c", CUT["z1"] + 7, CUT["z2"] + 3, ("cosmic", "z1c"), CLASH, r=0.034, col=STAR, watts=80, heat=4.0, off=0.45, ends=0.8, wind=False),
             dict(kind="ball", name="z1m", a=CUT["z1"] + 9, z=CUT["z2"] + 2, at=CLASH, r=grow((CUT["z1"] + 9, 0.05), (CUT["z1"] + 12, 0.20, "out"), (CUT["z2"], 0.42, "in"), (N, 0.42)), col=("#FFFFFF", "#DCE6FF", "#8C9CFF"), watts=160),
             back("z1a", CUT["z1"], CUT["z2"], (1.06, 2.4, 4.45 + UP1), 0.50, 1.2, hot=False), back("z1b", CUT["z1"], CUT["z2"], (-0.50, 0.3, 2.70 + UP1), 0.40, 1.2, col=STAR, hot=False)]),
    dict(n="z2", set="snow", a=CUT["z2"], b=N, lamps="doom", cards=[snow("cosmic", (0.0, 0.0, -SKY)), snow("doom", (0.0, 0.03, -SKY))], shutter=FIGHT, look=(0.02, 0.0, 2.90), look1=(0.02, 0.0, 2.92), fh=(5.0, 3.4), lens=18, az=(9, 3), el=(-13, -9), roll=(-20, -13), ease="io",  # (in to 3.4, not 2.8: on the film's last frames Spider-Man's head lay on the left edge)
        
         burst=[(b.meet - 1, MEET, "gspark"), (b.meet - 1, MEET, "bolt")],
         fx=[back("e1m", b.meet - 1, N, MEET, grow((b.meet - 1, 0.14), (b.meet + 3, 0.28, "out"), (N, 0.36)), 1.0, col=("#FFFFFF", "#DCE6FF", "#8C9CFF"), watts=120),
             back("e1d", CUT["z2"], N, lambda f: (keyed([(CUT["z2"], 1.39), (b.meet, 0.60, "in"), (N, 0.60)], f), 0.0, 3.15), 0.50, 1.6, hot=False), back("e1c", CUT["z2"], N, lambda f: (keyed([(CUT["z2"], -1.29), (b.meet, -0.50, "in"), (N, -0.50)], f), 0.0, 2.95), 0.42, 1.5, col=STAR, hot=False)]),
]
# the joins: the camera flies out of one place into the next with whoever flies there (degrees to the right, up, frames; both sides of the cut turn the same way, so it is one move)
JOIN = dict(u1=(-34, 0, 4), r3=(0, 36, 4), f2=(-34, -6, 4), k4=(34, 0, 4), y4=(-26, 0, 3), w3=(0, 34, 4))
# which side of the street stands behind a shot: (degrees the street turns round them, metres along it), vdress.turn. The same for shots that are one moment in one spot; the car's shots, the row of three and
# Galactus stay where they were built. (All of it was one view up one street: "the environment is bad".)
for s in SHOTS:
    s.setdefault("fx", [])  # (so vset.fx is asked for every shot: it also turns the street back)
PLACE = {(34, 0): "h1 h2", (-34, 0): "u1 u2 f1 f2", (52, -1): "bk", (52, -3.4): "b1", (-50, -0.8): "k1 k2 k3 k4", (180, 14): "y4 c1", (-40, 0): "fn1 fn2", (26, 0): "r1 r2", (42, 2): "hk1", (42, -0.5): "hk2", (20, 0): "z1 z2"}
for p, names in PLACE.items():
    for s in SHOTS:
        if s["n"] in names.split():
            s["place"] = p
for s, n in zip(SHOTS, SHOTS[1:]):
    if s["n"] in JOIN:
        s["swing_out"] = n["swing_in"] = JOIN[s["n"]]
for s in SHOTS:
    _finish(s)
for s, n in zip(SHOTS, SHOTS[1:]):
    assert s["b"] == n["a"], ("a gap between shots", s["n"], s["b"], n["n"], n["a"])
assert SHOTS[0]["a"] == 0 and SHOTS[-1]["b"] == N
for s in SHOTS:
    assert 9 <= s["b"] - s["a"] <= 60, ("too short or too long", s["n"], s["b"] - s["a"])

SHEEN = dict(dshots.SHEEN, space=dict(sun=(-0.6, -0.5, 0.45), sun_c="#FFF2DC", sky="#3A4AA0", bounce="#3C6CC8"), day=dict(dshots.SHEEN["day"], sun=(-0.28, 0.80, 0.50), sun_c="#FFB45E", bounce="#C8A08C"))


def put(c, s, folder, at, toward, **kw):
    import cards
    import icards
    cards.ROUND_LO, cards.ROUND_HI = 0.30, 1.9  # (a dark side and a lit side: at 0.5 and 1.6 everybody was lit as evenly as a sticker)
    o = icards.card(folder, at, toward, gloss=c.get("gloss", 0.1), **SHEEN[s["set"]], **kw)
    o.scale = [v * c.get("big", 1) for v in o.scale]  # (its own x 0 on the floor is its origin: it grows from there)
    return o


OUTJ = os.path.join(DATA, "spidervsdoom.rock.json")
CUTS = {s["n"]: [s["a"], s["b"]] for s in SHOTS}
xz = lambda p: [round(p[0], 4), round(p[2], 4)]
AT = {k["id"]: [round(k["at"][0], 4), round(k["z"], 4)] for s in SHOTS for k in s["cards"]}  # where each card stands when its shot begins (x, z)
_j = json.dumps(dict(b=B, c=C, u=U, cuts=CUTS, at=AT, hit=xz(HIT), b2=B2, meet=xz(MEET), jaw=xz(JAW), jab=[xz(p) for p in JAB], ham=[xz(p) for p in HAM], lean=xz(LEAN), leanw=xz(on_field(DOOM2, R_W, 62, 16)), smash=xz(SMASH), dome=xz(DOME), rf=round(R_N, 4), on=ON, dark=DARK,
                     lamps=[xz(p) for p in LAMPS], top=xz(TOP), lever=[-1.92, 0.82, 0.42]))
if not os.path.exists(OUTJ) or open(OUTJ).read() != _j:
    open(OUTJ, "w").write(_j)

if __name__ == "__main__":
    L = sorted(s["b"] - s["a"] for s in SHOTS)
    print(len(SHOTS), "shots; median", L[len(L) // 2] / 30, "s; longest", L[-1] / 30, "s;", sum((s["b"] - s["a"]) * len(s["cards"]) for s in SHOTS), "card frames")
    for s in SHOTS:
        [cam_at(s, f) for f in range(s["a"] - 1, s["b"] + 2)]
        print(s["n"], s["set"], s["a"], s["b"], s["b"] - s["a"], [k["part"] + ("" if window(s, k) else " NOT SEEN") for k in s["cards"]])

# Words that stay on the picture for a moment (scripts/spider_cut_comp.py draws them, no box under them): the film's question on its first picture, and which of the three Spider-Men this is.
# A test for the owner to judge: take the list out and they are gone.
WORDS = [(0, CUT["u1"], "WHICH SPIDER-MAN BEATS DOOM?", 0.112, 80),
         (CUT["r1"], CUT["r1"] + 45, "SPIDER-MAN 1 / 3", 0.14, 64), (CUT["b1"], CUT["b1"] + 45, "SPIDER-MAN 2 / 3", 0.14, 64), (CUT["c1"], CUT["c1"] + 45, "SPIDER-MAN 3 / 3", 0.14, 64)]
