# "Why Doctor Doom Once Kidnapped the Wrong Spider-Man", December 30, 2026: the whole film's shot list, on a planned timing until the owner's recording comes.
#   SHOTS=dshots python scripts/spider_cut_takes.py [--still]        SHOTS=dshots blender ... -P blender/spider/cut.py -- <set> <root> 50 12 4
# Every frame comes from a cue (dbeats.py), so the recording re-times the film. Metres; the places of each set are in dset.py. Who does what: src/scenes/DoomTakes.tsx.
# A card keeps its own place and turns there toward the camera (its own pivot), so two men stay as far apart as they are written here, and a beam from one to the other is
# worked out from the drawn hands (`fx`, dset.fx; the hands: scripts/doom_marks.mjs).
import json
import math
import os

from shotlist import *  # noqa: F401,F403
from shotlist import U, glide, smooth, two
from dbeats import B, C, DATA, N, b  # (after it: the names C and N are this film's)

FILM, SETMOD = "spidermandoom", "dset"
BLUR = 8
c, OUT = C, N


def keyed(ks, f):
    for (a, v, *_), (e, w, *how) in zip(ks, ks[1:]):
        if f <= e:
            t = max(0.0, (f - a) / max(1e-6, e - a))
            return v + (w - v) * (t * t if how == ["in"] else 1 - (1 - t) ** 3 if how == ["out"] else t if how == ["lin"] else smooth(t))
    return ks[-1][1]


still = lambda p: (lambda f: p)
card = lambda take, part, at, **k: dict(take=take, part=part, path=at if callable(at) else still(at), **k)
FIGHT = 0.7
G, CL = 0.5, 0.1  # how much armour and cloth shine
hold = lambda ks: (lambda f: glide(ks, min(max(f, ks[0][0]), ks[-1][0])))  # a glide that stands still past its ends

# ------------------------------------------------------------------ the street
SKY = 2.2  # (a take is cut off at its ground: who falls or flies has it this far under him; the same number in DoomTakes)
SEAT = (2.55, 0.12, 0.0)  # where the wrong man sits down
GO = b.smash - 6  # the beam wins


def air(f):  # Doom over the street, on two flames
    return (keyed([(0, -0.80), (GO - 12, -0.72), (GO, -0.52, "in"), (b.smash + 10, 0.35), (N, 0.35)], f), 0.62, keyed([(0, 1.12), (GO, 1.18, "lin"), (b.smash + 8, 1.42), (N, 1.42)], f) + 0.02 * math.sin(f * 0.35))


def flung(f):  # held by it, pushed back through the snow, thrown through the snowman (how high: in the take)
    return keyed([(0, 0.10), (8, 0.22, "out"), (GO - 12, 0.26), (GO, 0.46, "in"), (b.land, SEAT[0], "lin"), (N, SEAT[0])], f), 0.12, 0.0  # (he holds it for a moment, then a heel goes)


comes = lambda f: (keyed([(47, 1.45), (62, 1.72), (N, 1.72)], f), 2.45, keyed([(46, 1.7), (61, 0.0, "in"), (N, 0.0)], f))  # ... and down behind him
F3 = (0.78, 0.04, 0.0)
above = lambda f: (-0.02 + 0.02 * math.sin(f * 0.2), 1.05, keyed([(b.boo + 1, 2.95), (b.rise + 12, 0.62, "out"), (N, 0.60)], f))  # he comes down behind the one who says boo


def follow(f):
    # in onto the two faces and the beam between them while he holds it; then ahead of him from the moment his heel goes, so the snowman stands in the picture before he reaches it
    q = b.smash
    return hold([(0, (-0.08, 0.0, 1.52)), (GO - 16, (-0.15, 0.0, 1.80)), (GO - 8, (0.20, 0.0, 1.55)), (GO - 3, (0.62, 0.0, 1.39)), (GO + 2, (0.98, 0.02, 1.31)), (q, (1.27, 0.05, 1.18)), (q + 4, (1.64, 0.08, 1.04)), (b.land, (2.06, 0.1, 0.89)), (46, (2.40, 0.12, 0.78))])(f)


# ------------------------------------------------------------------ what his own camera films, and the way in and out of a screen
EYE = (0.10, -3.30, 1.55)
FILL = 0.95  # how much of the screen's height the picture has on the cut
ZOOM = 960 / 405 / FILL
TUBE = (1.72, 2.75, 1.28)
_l = hold([(b.aside + 1, (0.10, 0.55, 1.55)), (b.aside + 14, TUBE)])
_z = hold([(b.aside + 1, 22.0), (b.aside + 14, 33.0)])


def feed(f):  # (a still camera on three legs; when he has stepped aside somebody turns it to the tube)
    return EYE, _l(f), _z(f), 0.0


def in_screen(f):  # t2: the picture on the screen is the place itself, and on to his face
    a = c["surrender"]
    p = hold([(a, EYE), (a + 5, (0.02, -1.95, 1.50)), (a + 12, (-0.12, -1.02, 1.40)), (b.aside + 1, (-0.20, -0.82, 1.38))])(f)
    l = hold([(a, (0.10, 0.55, 1.55)), (a + 5, (0.0, 0.55, 1.58)), (a + 12, (-0.07, 0.55, 1.60)), (b.aside + 1, (-0.08, 0.55, 1.62))])(f)
    return p, l, hold([(a, 22.0 * ZOOM), (a + 5, 36.0), (a + 12, 27.0), (b.aside + 1, 28.0)])(f), hold([(a, 0.0), (a + 12, -5.0), (b.aside + 1, -3.0)])(f)


def out_screen(f):  # t3: past him to the glass with the wrong man behind it, and back out into the screen: he stays as big, the room flies away from him
    a, q = b.aside + 1, b.back
    e = c["couch"] - 1
    p = hold([(a, (0.62, -1.05, 1.32)), (a + 9, (0.95, -0.45, 1.36)), (q, (1.22, 0.10, 1.40)), (e, EYE)])(f)
    l = hold([(a, (-0.02, 0.60, 1.52)), (a + 8, (1.50, 2.6, 1.34)), (a + 12, (1.72, 2.75, 1.32)), (e, TUBE)])(f)
    return p, l, hold([(a, 21.0), (a + 9, 23.0), (q, 27.0), (e - 4, 60.0), (e, 33.0 * ZOOM)])(f), hold([(a, 6.0), (a + 9, -4.0), (q, -2.0), (e, 0.0)])(f)


SHOP_EYE, SHOP_H = (-0.107, 1.27, 1.584), 0.536
HOME_EYE, HOME_H, HOME_N = (-1.361, -0.909, 0.878), 0.515, (0.731, -0.682, 0.0)


def at_window(f):  # t1: over their shoulders, between their heads, into the big set in the middle
    a, e = c["tv"], c["surrender"] - 1
    d = SHOP_H * FILL * 26 / 24
    p = hold([(a, (0.42, -3.55, 1.30)), (a + 9, (0.26, -2.85, 1.42)), (a + 22, (0.02, -1.35, 1.56)), (e, (SHOP_EYE[0], SHOP_EYE[1] - d, SHOP_EYE[2]))])(f)
    l = hold([(a, (0.06, 0.6, 1.58)), (a + 9, (0.02, 0.8, 1.60)), (a + 22, (-0.08, 1.2, 1.60)), (e, SHOP_EYE)])(f)
    return p, l, hold([(a, 21.0), (a + 22, 24.0), (e, 26.0)])(f), hold([(a, -7.0), (a + 14, 3.0), (e, 0.0)])(f)


SITS = (0.42, 0.12, 0.0)  # (on the front edge of the couch: his legs hang in front of it)


def from_tv(f):  # c1: out of the television and round to the man who watches it
    a, e = c["couch"], c["couchw"]
    d = HOME_H * FILL
    p = hold([(a, tuple(m + n * d for m, n in zip(HOME_EYE, HOME_N))), (a + 6, (-0.72, -1.52, 0.90)), (a + 14, (-0.42, -2.02, 1.02)), (a + 23, (-0.12, -2.16, 1.14)), (e, (0.06, -1.96, 1.20))])(f)
    l = hold([(a, HOME_EYE), (a + 5, (-1.26, -0.82, 0.90)), (a + 14, (-0.20, 0.10, 1.00)), (a + 22, (0.30, 0.30, 1.03)), (e, (0.38, 0.30, 0.99))])(f)
    return p, l, hold([(a, 24.0), (a + 14, 19.0), (e, 22.0)])(f), hold([(a, 0.0), (a + 12, -8.0), (e, -1.0)])(f)


# ------------------------------------------------------------------ over the roofs
def swoop(f):  # (his hips): in on a line from the upper left, up over the moon, and head first into the chimney
    q = b.dive
    return hold([(c["santa"], (-2.35, 0.0, 4.95)), (c["santa"] + 8, (-1.25, 0.0, 3.72)), (c["santa"] + 15, (-0.42, 0.0, 4.15)), (q - 9, (-0.04, 0.0, 4.62)), (q, (0.0, 0.0, 3.70)), (q + 5, (0.0, 0.0, 1.95)), (q + 8, (0.0, 0.0, 0.3))])(f)


def after_him(f):
    a, q = c["santa"], b.dive
    p = hold([(a, (0.25, -4.3, 2.55)), (a + 10, (0.42, -4.0, 2.50)), (q - 9, (0.50, -3.6, 2.95)), (q, (0.34, -3.0, 3.45)), (q + 7, (0.18, -2.35, 3.35))])(f)
    l = hold([(a, (-1.55, 0.0, 4.55)), (a + 8, (-0.80, 0.0, 3.85)), (a + 15, (-0.20, 0.0, 4.10)), (q - 8, (0.0, 0.0, 4.25)), (q, (0.0, 0.0, 3.05)), (q + 4, (0.0, 0.0, 2.45)), (q + 7, (0.0, 0.0, 2.30))])(f)
    return p, l, hold([(a, 18.0), (q - 9, 20.0), (q + 7, 22.0)])(f), hold([(a, 9.0), (a + 15, -4.0), (q, 5.0), (q + 7, 9.0)])(f)


RIM = (-0.26, -0.50, 2.17)
flees = lambda f: (keyed([(b.far - 6, 2.1), (b.last, 3.6, "lin")], f), keyed([(b.far - 6, 9.0), (b.last, 60.0, "lin")], f), keyed([(b.far - 6, 5.6), (b.last, 25.0, "lin")], f))

# ------------------------------------------------------------------ the hideout
DOOM0 = (-0.15, 0.55, 0.0)
CLOSED = (TUBE[0], TUBE[1], 0.25)  # the floor of the tube
HEARTH_Y = 5.42


def drops(f):  # out of the chimney into the fireplace, and a hop out of it
    q = b.out
    return -2.15, keyed([(q + 2, HEARTH_Y), (q + 8, 4.42), (N, 4.42)], f), keyed([(q - 5, 1.7), (q, 0.10, "in"), (q + 2, 0.10), (q + 5, 0.34, "out"), (q + 8, 0.0, "in"), (N, 0.0)], f)


def turns(f):  # o1: past his own camera on its legs and up to his face as he goes round
    a, q, e = c["howout"], b.turn, c["how"]
    p = hold([(a, (0.56, -1.80, 1.40)), (q, (0.52, -1.30, 1.44)), (q + 6, (0.40, -0.72, 1.48)), (e, (0.30, -0.56, 1.50))])(f)
    l = hold([(a, (-0.04, 0.5, 1.44)), (q, (-0.02, 0.5, 1.50)), (q + 6, (0.0, 0.5, 1.58)), (e, (-0.02, 0.5, 1.60))])(f)
    return p, l, hold([(a, 22.0), (e, 21.0)])(f), hold([(a, 7.0), (q + 6, -3.0), (e, 0.0)])(f)


def round_(f):  # o2: him, then over his shoulder the other one
    a, w, e = c["how"] + 1, b.wave, c["laser"]
    p = hold([(a, (-0.86, -1.42, 1.38)), (w - 1, (-0.92, -1.28, 1.42)), (w + 8, (-0.80, -0.92, 1.44)), (e, (-0.72, -0.78, 1.45))])(f)
    l = hold([(a, (-0.16, 0.36, 1.52)), (w - 2, (-0.06, 0.42, 1.52)), (w + 7, (0.92, 1.82, 1.42)), (e, (1.02, 1.95, 1.44))])(f)
    return p, l, hold([(a, 21.0), (w - 2, 22.0), (w + 7, 31.0), (e, 35.0)])(f), hold([(a, 6.0), (w - 2, 3.0), (w + 7, -3.0), (e, -1.0)])(f)


GUN, DODGE = (-0.84, 0.42, 0.0), (0.48, 0.62, 0.0)
PULL = (-1.45, -0.10, 0.0)  # at the lever
HOLE = (0.42, 0.10, 0.0)


def pit(f):  # p2: the floor goes, he hangs there a moment, and it follows him down and up again
    a, w, e = CUT["p2"], b.web, CUT["p3"]
    p = hold([(a, (0.10, -2.35, 2.55)), (b.plates + 6, (0.22, -2.10, 2.62)), (w - 1, (0.34, -1.55, 2.55)), (w + 6, (0.44, -1.45, 2.05)), (e, (0.30, -1.90, 1.40))])(f)
    l = hold([(a, (0.40, 0.10, 0.95)), (b.plates + 6, (0.42, 0.10, 0.80)), (w - 1, (0.42, 0.10, -0.25)), (w + 4, (0.44, 0.10, 0.10)), (e, (0.62, 0.10, 1.55))])(f)
    return p, l, hold([(a, 19.0), (w, 20.0), (e, 18.0)])(f), hold([(a, -7.0), (w, 5.0), (e, -4.0)])(f)


KICK = (-0.46, 0.36, 0.0)  # both of them on one card
FLARE = (-1.62, 0.80, 0.0)
BLIND = (0.60, 1.50, 0.0)
MAN, BOY, BOY3 = (-0.72, 1.46, 0.0), (0.92, 1.46, 0.0), (0.78, 1.46, 0.0)  # either side of the hole, behind it
steps_in = lambda f: (keyed([(b.door + 1, 4.75), (b.door + 17, 4.55), (N, 4.55)], f), keyed([(b.door + 1, 6.9), (b.door + 17, 5.0, "out"), (N, 5.0)], f), 0.0)
flies_in = lambda f: (keyed([(b.torch - 3, 1.80), (b.torch + 5, 0.88, "out"), (N, 0.82)], f), 1.46, keyed([(b.torch - 3, 0.95), (b.torch + 5, 0.34, "out"), (N, 0.30)], f) + 0.02 * math.sin(f * 0.4))
FOUR = dict(thing=(4.28, 5.05, 0.0), reed=(3.70, 4.40, 0.0), sue=(4.86, 4.36, 0.0), torch=(4.80, 5.55, 1.0))


def leaves(f):  # straight up through the skylight
    g = b.go
    return keyed([(g, MAN[0] + 0.42), (g + 12, 0.66), (N, 0.70)], f), 1.50, keyed([(g + 1, 0.0), (g + 10, 2.6, "in"), (g + 25, 13.0, "lin"), (N, 13.0)], f)


def up_after(f):
    a, g, e = c["doomw"] + 1, b.go, c["brag"] + 1
    p = hold([(a, (0.12, -0.42, 1.30)), (g, (0.18, -0.62, 1.18)), (g + 8, (0.36, -1.30, 0.80)), (e, (0.42, -1.42, 0.72))])(f)
    l = hold([(a, (-0.36, 1.50, 1.58)), (g, (-0.34, 1.50, 1.56)), (g + 5, (-0.20, 1.50, 2.1)), (g + 11, (0.20, 1.52, 4.1)), (g + 18, (0.50, 1.55, 5.6)), (e, (0.55, 1.58, 6.1))])(f)
    return p, l, hold([(a, 27.0), (g, 24.0), (g + 8, 17.0), (e, 18.0)])(f), hold([(a, -5.0), (g + 6, 6.0), (e, -4.0)])(f)


CUT = dict(  # the cuts that are not a cue
    h2=c["spider"], h3=b.lift - 4, g2=c["fingers"], g3=c["fingers"] + 24, p1=c["floor"], p2=c["floor"] + 11, p3=b.swing + 1, n1=c["blind"] + 1, n2=b.palm + 11, u2=b.torch - 1)
snow = lambda part, at, **k: card("dsnow", part, at, **dict(dict(gloss=G if part == "doom" else CL), **k))
day = lambda part, at, **k: card("dday", part, at, gloss=CL, **k)
lair = lambda part, at, **k: card("dlair", part, at, **dict(dict(gloss=G if part in ("doom", "thing") else CL), **k))
home = lambda part, at, **k: card("dhome", part, at, gloss=CL, **k)
roof = lambda part, at, **k: card("droof", part, at, gloss=CL, **k)
CROWD = dict(lupe=(-0.70, 0.55, 0.0), dez=(0.74, 0.62, 0.0), mia=(0.52, -0.12, 0.0))
WATCH = dict(lupe=(-0.72, -0.62, 0.0), dez=(0.84, -0.30, 0.0), walt=(0.66, -1.35, 0.0))
FIRE = ("#FFB040", "#FF7A0C", "#FF4408")
beam = lambda name, a, z, frm, to, **k: dict(kind="beam", name=name, a=a, z=z, frm=frm, to=to, **k)
ball = lambda name, a, z, at, r, **k: dict(kind="ball", name=name, a=a, z=z, at=at, r=r, **k)
jets = lambda who, a, z, r=0.026, ln=0.42: dict(kind="jets", who=who, a=a, z=z, r=r, ln=ln)
grow = lambda *ks: (lambda f: keyed(list(ks), f))

SHOTS = [
    # ---- the hook: a beam, through a snowman, and the mask comes off
    dict(n="h1", set="snow", a=0, b=CUT["h2"], lamps="doom", cards=[snow("doom", air), snow("fake", flung)], shutter=FIGHT, path=follow, look=(0, 0, 1.4), fh=3.05, zoom=[(0, 1.14), (GO - 16, 0.88), (GO - 2, 1.26), (b.smash + 1, 1.20), (46, 0.78)], lens=17, az=(-13, -1), el=(-9, -3), roll=(8, -2), ease="io",
         shake=[(b.smash, 0.020), (b.land, 0.012)], burst=[(1, (0.12, 0.0, 1.08), "gspark"), (9, (0.22, 0.0, 1.06), "gspark"), (17, (0.30, 0.0, 1.04), "gspark"), (3, (0.36, 0.0, 0.05), "flake"), (10, (0.46, 0.0, 0.05), "flake"), (GO - 6, (0.54, 0.0, 0.05), "flake"), (GO, (0.48, 0.0, 1.02), "gspark"), *[(b.smash, (1.78, 0.34, z), k, r, (0.07, 0.0, 0.01)) for z, r in ((0.40, 0.36), (0.93, 0.26), (1.36, 0.18)) for k in ("lump", "clump")], (b.smash, (1.72, 0.20, 1.1), "flake", 0.3, (0.05, 0, 0)), (b.land, (2.5, 0.05, 0.06), "flake")],
         fx=[beam("h1", -4, GO + 3, ("doom", "h1p"), ("fake", "h1c"), r=0.042, watts=70, off=0.45), jets("doom", 0, CUT["h2"])]),
    dict(n="h2", set="snow", a=CUT["h2"], b=CUT["h3"], lamps="doom", cards=[snow("fake", SEAT), snow("doom", comes)], look=(2.50, 0.12, 0.76), look1=(2.51, 0.12, 0.82), fh=(1.95, 1.42), lens=22, az=(12, 3), el=(1, -4), roll=(-7, -1), shake=[(b.land + 21, 0.010)], burst=[(b.land + 21, (1.72, 2.3, 0.05), "flake")], fx=[jets("doom", CUT["h2"], b.land + 20)]),
    dict(n="h3", set="snow", a=CUT["h3"], b=c["flash"], cards=[snow("fake", SEAT), snow("doom", comes)], look=(2.53, 0.12, 0.83), look1=(2.55, 0.12, 0.875), fh=(1.36, 0.94), lens=26, az=(-8, 1), el=(-4, -1), roll=(6, 0), snap=[(b.lift + 2, 1.08, 4)]),
    # ---- who that is
    dict(n="f1", set="day", a=c["flash"], b=c["peter"], cards=[day("flash", (0, 0, 0))], path=hold([(c["flash"], (0.0, 0, 1.655)), (c["flash"] + 6, (0.0, 0, 1.62)), (b.throw - 4, (0.02, 0, 1.36)), (c["peter"], (0.10, 0, 1.34))]), look=(0, 0, 1.6), fh=2.0, zoom=[(c["flash"], 0.47), (c["flash"] + 5, 0.50), (b.throw - 5, 1.12), (c["peter"], 1.04)], lens=22, az=(1, -13), el=(-1, -8), roll=(0, -7), ease="io", shutter=0.55, burst=[(b.throw, (0.56, -0.05, 1.60), "flake", 0.05, (0.085, 0.0, 0.012))]),
    dict(n="f2", set="day", a=c["peter"], b=c["dressed"], cards=[day("peter", (0.22, 0, 0)), day("flash", (-1.02, 2.1, 0))], look=(0.12, 0, 1.36), look1=(0.24, 0, 1.50), fh=(2.35, 1.30), lens=22, az=(14, 4), el=(-6, -2), roll=(6, 0), shutter=0.55, snap=[(b.splat, 1.06, 3)], shake=[(b.splat, 0.014)], burst=[(b.splat, (0.12, -0.08, 1.60), "flake"), (b.splat, (0.10, -0.08, 1.60), "ball")]),
    dict(n="f3", set="snow", a=c["dressed"], b=c["scare"], cards=[snow("fake", F3)], look=(1.06, 0.1, 1.20), look1=(1.14, 0.08, 1.38), fh=(2.55, 1.95), lens=20, az=(-15, -5), el=(-7, -4), roll=(-7, 0)),
    dict(n="f4", set="snow", a=c["scare"], b=c["tv"], cards=[snow("fake", F3), snow("doom", above)], look=(0.98, 0.15, 1.35), look1=(0.62, 0.35, 1.62), fh=(2.75, 2.95), lens=18, az=(13, 5), el=(-9, -12), roll=(7, 1), lamps="doom", fx=[jets("doom", c["scare"], c["tv"])], burst=[(b.boo + 5, (0.80, 0.0, 0.05), "flake")]),
    # ---- on every screen
    dict(n="t1", set="shop", a=c["tv"], b=c["surrender"], cards=[card("dshop", k, v, gloss=CL) for k, v in WATCH.items()], cam=at_window, look=(0, 0.6, 1.6), fh=(4.0, 0.52), lens=22, fstop=4.0),
    dict(n="t2", set="lair", a=c["surrender"], b=b.aside + 1, cards=[lair("doom", DOOM0)], cam=in_screen, look=(-0.1, 0.55, 1.6), fh=(1.7, 1.2), lens=30, lamps="doom", fstop=2.4),
    dict(n="t3", set="lair", a=b.aside + 1, b=c["couch"], cards=[lair("doom", DOOM0), lair("fake", CLOSED)], cam=out_screen, look=(1.6, 2.6, 1.3), fh=(1.9, 2.3), lens=24, fstop=4.0, shutter=0.5, lamps="doom"),
    # ---- the man it is about
    dict(n="c1", set="home", a=c["couch"], b=c["couchw"], cards=[home("peter", SITS)], cam=from_tv, look=(0.4, 0.3, 1.05), fh=(2.4, 2.0), lens=22, fstop=4.0, shutter=0.5),
    dict(n="c2", set="home", a=c["couchw"], b=c["watching"] + 10, cards=[home("peter", SITS)], look=(0.40, 0.30, 1.19), look1=(0.40, 0.30, 1.215), fh=(1.06, 0.80), lens=28, az=(-17, -6), el=(-4, -1), roll=(-6, 0), burst=[(b.drop, (0.20, 0.12, 1.02), "corn")]),
    dict(n="c3", set="home", a=c["watching"] + 10, b=c["kidnapped"], cards=[], look=HOME_EYE, look1=(-1.36, -0.91, 0.90), fh=(1.30, 0.86), lens=26, az=(60, 47), el=(7, 1), roll=(7, 0), snap=[(c["watching"] + 21, 1.14, 4)], fstop=4.0),
    dict(n="c4", set="home", a=c["kidnapped"], b=c["leave"], cards=[home("peter", SITS)], look=(0.40, 0.30, 1.02), look1=(0.40, 0.30, 1.16), fh=(1.62, 1.12), lens=24, az=(9, 1), el=(-6, -2), roll=(6, 0)),
    dict(n="l1", set="home", a=c["leave"], b=c["thinks"] + 1, cards=[home("peter", SITS)], look=(0.30, 0.30, 0.97), look1=(0.40, 0.30, 1.01), fh=(2.35, 1.72), lens=20, az=(-15, -5), el=(-5, -1), roll=(-7, 0),
         fx=[dict(kind="web", name="l1", a=b.click - 2, z=b.click + 4, frm=("peter", "l1h"), to=(HOME_EYE[0] + 0.30, HOME_EYE[1] + 0.02, HOME_EYE[2] - 0.12), grow=2)]),
    dict(n="l2", set="home", a=c["thinks"] + 1, b=c["leaving"] + 13, cards=[home("peter", SITS)], look=(0.40, 0.30, 1.20), fh=(1.18, 0.74), lens=30,
         path=hold([(c["thinks"] + 1, (0.50, 0.30, 1.20)), (c["thinks"] + 13, (0.52, 0.30, 1.21)), (c["leaving"] + 3, (0.50, 0.30, 1.205)), (c["leaving"] + 9, (0.47, 0.30, 1.205)), (c["leaving"] + 13, (0.42, 0.30, 1.20))]),  # (his head leans to the right)
         az=(8, -3), el=(3, 0), roll=(5, 0), ease="io"),
    dict(n="l3", set="home", a=c["leaving"] + 13, b=c["santa"], cards=[home("mask", (1.02, 0.22, 0.60))], look=(1.02, 0.22, 0.76), look1=(1.0, 0.22, 0.84), fh=(1.02, 0.80), lens=26, az=(-13, -2), el=(16, 8), roll=(7, -2), shutter=0.55),
    # ---- down the chimney
    dict(n="s1", set="roofs", a=c["santa"], b=c["chimney"], cards=[roof("spidey", lambda f: (lambda q: (q[0], q[1], q[2] - SKY))(swoop(f)))], cam=after_him, look=(0, 0, 3.6), fh=(3.6, 2.6), lens=20, fstop=5.6, shutter=FIGHT, burst=[(b.dive + 2, (-0.45, -0.55, 2.2), "ball"), (b.dive + 2, (0.45, -0.55, 2.2), "ball"), (b.dive + 5, (0.0, 0.0, 2.2), "soot")]),
    dict(n="s2", set="lair", a=c["chimney"], b=c["howout"], cards=[lair("spidey", drops)], look=(-2.15, 5.0, 0.86), look1=(-2.13, 4.45, 1.14), fh=(2.35, 2.2), lens=19, az=(-15, -4), el=(-3, -8), roll=(-8, 0), shutter=0.55, shake=[(b.out, 0.022)], burst=[(b.out - 7, (-2.15, 5.3, 1.25), "soot"), (b.out, (-2.15, 5.15, 0.12), "soot"), (b.out, (-2.15, 5.0, 0.3), "flake"), (b.tada, (-2.15, 4.3, 1.5), "soot")]),
    dict(n="o1", set="lair", a=c["howout"], b=c["how"] + 1, cards=[lair("doom", (0.0, 0.50, 0.0))], cam=turns, look=(0.0, 0.5, 1.52), fh=(1.95, 1.22), lens=22, fstop=4.0, lamps="doom"),
    dict(n="o2", set="lair", a=c["how"] + 1, b=c["laser"], cards=[lair("doom", (-0.26, 0.42, 0.0)), lair("fake", CLOSED)], cam=round_, look=(0, 0.4, 1.5), fh=(2.0, 1.5), lens=24, fstop=5.6, lamps="doom"),
    # ---- the fight
    dict(n="g1", set="lair", a=c["laser"], b=CUT["g2"], cards=[lair("doom", (-0.60, 0.40, 0.0))], look=(-0.38, 0.4, 1.60), look1=(-0.30, 0.4, 1.66), fh=(1.62, 1.28), lens=26, az=(-11, 1), el=(-6, -2), roll=(-7, 0), lamps="doom", snap=[(b.tip + 15, 1.10, 4)],
         fx=[ball(f"tip{i}", b.tip + 3 * i, CUT["g2"], ("doom", f"g1t{i}"), 0.030, watts=16) for i in range(5)]),
    dict(n="g2", set="lair", a=CUT["g2"], b=CUT["g3"], cards=[lair("doom", GUN), lair("spidey", DODGE)], shutter=FIGHT, look=(0.05, 0.5, 1.20), look1=(0.20, 0.5, 1.08), fh=(3.55, 3.65), lens=18, az=(-14, -3), el=(-7, -1), roll=(8, 1), ease="io", lamps="doom",
         fx=[beam(f"g2{i}", CUT["g2"] + 6, CUT["g2"] + 18, ("doom", f"g2t{i}"), dict(aim="g2", i=i), r=0.020, watts=60, lights=i == 2, grow=2) for i in range(5)]),
    dict(n="g3", set="lair", a=CUT["g3"], b=CUT["p1"], cards=[lair("spidey", DODGE)], shutter=FIGHT, look=(0.62, 0.62, 1.35), path=hold([(CUT["g3"], (0.54, 0.62, 1.30)), (b.jump, (0.26, 0.62, 1.52)), (CUT["p1"], (0.02, 0.62, 1.30))]), fh=(2.75, 2.95), lens=18, az=(13, -6), el=(-10, -4), roll=(-8, 4), ease="lin",
         fx=[beam(f"g3{i}", CUT["g3"] + 2, b.jump + 5, dict(aim="g3a", i=i), dict(aim="g3b", i=i), r=0.020, watts=50, lights=i == 2, grow=2) for i in range(5)], burst=[(CUT["g3"] + 4, (2.1, 6.0, 2.3), "gspark")]),
    dict(n="p1", set="lair", a=CUT["p1"], b=CUT["p2"], cards=[lair("doom", PULL)], look=(-1.70, -0.1, 1.22), look1=(-1.76, -0.1, 1.24), fh=(1.95, 1.66), lens=20, az=(-13, -4), el=(-6, -3), roll=(8, 0), shutter=0.55, lamps="doom", shake=[(b.lever, 0.014)]),
    dict(n="p2", set="lair", a=CUT["p2"], b=CUT["p3"], cards=[lair("spidey", (HOLE[0], HOLE[1], -SKY))], cam=pit, look=(0.42, 0.1, 0.6), fh=(2.9, 2.9), lens=19, shutter=FIGHT, fstop=5.6, shake=[(b.web + 3, 0.010)], fx=[dict(kind="web", name="p2", a=b.web, z=CUT["p3"], frm=("spidey", "p2h"), to="HOOK")]),
    dict(n="p3", set="lair", a=CUT["p3"], b=CUT["n1"], cards=[lair("kick", KICK)], shutter=FIGHT, look=(-0.35, 0.36, 1.35), path=hold([(CUT["p3"], (-0.28, 0.36, 1.62)), (b.kick - 1, (-0.56, 0.36, 1.42)), (b.kick + 3, (-0.66, 0.36, 1.36)), (CUT["n1"], (-1.22, 0.36, 1.30))]), fh=3.3, zoom=[(CUT["p3"], 1.50), (b.kick - 1, 1.16), (b.kick + 3, 1.05), (CUT["n1"], 1.0)],  # (who gets it stands there from the first frame)
         lens=18, az=(-14, 3), el=(-9, -5), roll=(8, -4), ease="lin", shake=[(b.kick, 0.022)], burst=[(b.kick, (-0.80, 0.28, 1.27), "gspark"), (b.kick, (-0.80, 0.28, 1.27), "spark")], fx=[dict(kind="web", name="p3", a=CUT["p3"] - 4, z=CUT["n1"], frm=("kick", "p3h"), to="HOOK")]),
    dict(n="n1", set="lair", a=CUT["n1"], b=CUT["n2"], cards=[lair("doom", FLARE)], look=(-1.36, 0.8, 1.40), look1=(-1.14, 0.8, 1.46), fh=(2.05, 1.72), lens=22, az=(14, 5), el=(-8, -3), roll=(7, 0), lamps="doom", shake=[(b.palm, 0.010)], fx=[ball("n1", b.palm - 5, CUT["n2"], ("doom", "n1p"), grow((b.palm - 5, 0.0), (b.palm, 0.08), (b.palm + 3, 0.19, "out"), (N, 0.23)), watts=210)], burst=[(CUT["n1"] - 2, (-2.0, 1.0, 0.5), "chunk")]),
    dict(n="n2", set="lair", a=CUT["n2"], b=c["now"] + 1, cards=[lair("spidey", BLIND)], look=(0.62, 1.5, 1.34), look1=(0.70, 1.5, 1.42), fh=(1.95, 1.42), lens=22, az=(-12, -3), el=(-5, -2), roll=(-9, 1), shutter=0.55, fx=[dict(kind="flood", name="n2", a=CUT["n2"], z=c["now"] + 1, at=(-0.5, 0.2, 1.7))]),
    dict(n="n3", set="lair", a=c["now"] + 1, b=c["four"] + 1, cards=[lair("doom", MAN), lair("spidey", BOY3)], shutter=FIGHT, look=(0.03, 1.46, 1.20), look1=(0.07, 1.46, 1.22), fh=(4.0, 3.65), lens=18, az=(12, 2), el=(-6, -2), roll=(8, 1), ease="lin", lamps="doom", shake=[(b.beam, 0.016), (b.beam + 11, 0.012)],
         fx=[beam("n3", b.beam - 1, c["four"] + 2, ("doom", "n3p"), dict(aim="plate"), r=0.050, watts=210), dict(kind="plate", name="n3", a=c["now"] + 1, z=c["four"] + 1, who="spidey", mark="n3s")], burst=[(b.beam + 3 + 5 * i, (0.30 + 0.02 * i, 1.24, 0.88), "gspark") for i in range(5)]),
    # ---- the Fantastic Four
    dict(n="u1", set="lair", a=c["four"] + 1, b=CUT["u2"], cards=[lair("thing", steps_in)], look=(4.70, 5.6, 1.35), look1=(4.60, 5.1, 1.42), fh=(3.7, 2.35), lens=18, az=(-14, -5), el=(-7, -8), roll=(8, 0), shutter=0.55, shake=[(b.door + 1, 0.024), (b.door + 11, 0.012)], burst=[(b.door + 1, (4.9, 5.9, 1.4), "chunk"), (b.door + 1, (4.9, 5.7, 0.3), "flake")]),
    dict(n="u2", set="lair", a=CUT["u2"], b=c["show"] + 1, cards=[lair("doom", MAN), lair("torch", flies_in)], shutter=FIGHT, look=(0.03, 1.46, 1.34), look1=(0.02, 1.46, 1.38), fh=(4.05, 3.75), lens=17, az=(-12, 1), el=(-6, -4), roll=(-7, 1), ease="lin", lamps="doom", shake=[(b.torch + 5, 0.018)], burst=[(b.torch + 5, (0.03, 1.3, 1.45), "gspark"), (b.torch + 5, (0.03, 1.3, 1.45), "spark"), (b.torch + 11, (0.03, 1.3, 1.45), "spark")],
         fx=[beam("u2", CUT["u2"] - 4, c["show"] + 3, ("doom", "u2p"), dict(aim="meet"), r=0.050, col=("#7CFF4A", "#3CFF1C", "#16D838"), heat=3.0, watts=150), beam("u2f", b.torch + 2, c["show"] + 3, ("torch", "u2h"), dict(aim="meet"), r=0.054, col=FIRE, heat=3.0, watts=120, wob=0.2), ball("u2m", b.torch + 5, c["show"] + 3, dict(aim="meet"), grow((b.torch + 5, 0.06), (b.torch + 9, 0.15, "out"), (N, 0.18)), col=("#FFFFFF", "#FFC23A", "#FF8A2A"), watts=260)]),
    dict(n="u3", set="lair", a=c["show"] + 1, b=c["doomw"] + 1, cards=[lair(k, v) for k, v in FOUR.items()], look=(4.20, 4.7, 1.42), look1=(4.24, 4.7, 1.42), fh=(3.45, 2.95), lens=17, az=(12, 2), el=(-10, -8), roll=(-6, 0)),
    dict(n="u4", set="lair", a=c["doomw"] + 1, b=c["brag"] + 1, cards=[lair("doom", leaves), lair("spidey", BOY)], cam=up_after, look=(-0.3, 1.5, 2.0), fh=(2.0, 3.6), lens=18, fstop=5.6, shutter=FIGHT, lamps="doom", shake=[(b.go + 1, 0.016)], burst=[(b.go + 1, (-0.36, 1.4, 0.05), "gspark"), (b.go + 13, (0.4, 1.55, 6.6), "glass"), (b.go + 13, (0.6, 1.6, 6.6), "lump")], fx=[jets("doom", b.go, c["brag"] + 1, 0.075, 1.5)]),
    # ---- who says he did it, and who did
    dict(n="r1", set="day", a=c["brag"] + 1, b=c["did"], cards=[day("flash", (0, 0, 0))] + [day(k, v) for k, v in CROWD.items()], look=(0.04, 0, 1.28), look1=(0.02, 0, 1.30), fh=(2.85, 2.35), lens=20, az=(-13, -3), el=(-7, -3), roll=(-7, 0)),
    dict(n="r2", set="day", a=c["did"], b=c["end"] + 1, cards=[day("peter", (0.34, -1.10, 0)), day("flash", (-0.36, 1.2, 0)), day("lupe", (-0.98, 1.5, 0))], look=(0.32, -1.10, 1.50), look1=(0.34, -1.10, 1.53), fh=(1.22, 0.96), lens=26, az=(9, 2), el=(-3, 0), roll=(5, 0)),
    dict(n="e1", set="roofs", a=c["end"] + 1, b=c["say"] + 1, cards=[roof("spidey", RIM), roof("doom", flees)], look=(0.10, -0.5, 3.30), look1=(0.02, -0.5, 3.18), fh=(3.35, 2.75), lens=19, az=(-6, 3), el=(-13, -11), roll=(7, 1), fstop=8.0, fx=[dict(kind="trail", who="doom", a=c["end"] + 1, z=c["say"] + 1)]),
    dict(n="e2", set="roofs", a=c["say"] + 1, b=N, cards=[roof("spidey", RIM)], look=(-0.24, -0.5, 3.42), look1=(-0.24, -0.5, 3.52), fh=(1.95, 1.22), lens=24, az=(-7, -13), el=(-6, -8), roll=(-5, 6), ease="io", fstop=4.0, fx=[dict(kind="glow", name="e2", a=N - 9, z=N, at=(-1.1, -1.3, 4.2)), ball("e2b", N - 13, N, dict(aim="sky", keys=[(N - 13, 0.34, 0.10, 60.0), (N - 6, 0.24, 0.13, 22.0), (N, 0.13, 0.16, 4.2)]), 0.34, watts=240)]),
]


# ------------------------------------------------------------------ the cards' places
def inside(fn, s):
    """The path as this shot sees it: outside its own frames it runs straight on (the blur of a cut's two frames would draw the jump)."""
    add = lambda u, v, w: tuple(i + j - k for i, j, k in zip(u, v, w))
    lo, hi = s["a"], s["b"] - 1
    return lambda f: add(fn(lo), fn(lo), fn(lo + 1)) if f < lo else add(fn(hi), fn(hi), fn(hi - 1)) if f > hi else fn(f)


def _finish(s):
    out = []
    for k in s["cards"]:
        k = dict(k)
        p = inside(k.pop("path"), s)
        a0 = p(s["a"])
        k["at"], k["z"], k["pivot"] = a0[:2], a0[2], a0[:2]
        k["mv"] = lambda f, p=p, a0=a0: tuple(u - v for u, v in zip(p(f), a0))
        if "cam" in s:  # (turned as far as the camera looks past straight ahead, in the middle of the shot)
            q, l = s["cam"]((s["a"] + s["b"]) // 2)[:2]
            k["turn"], k["base"] = 0, max(-124.0, min(-56.0, math.degrees(math.atan2(q[1] - k["at"][1], q[0] - k["at"][0]))))
        k["id"] = f"{s['n']}-{k['part']}"
        out.append(k)
    s["cards"] = out
    s.setdefault("hand", 0.003)


for s in SHOTS:
    _finish(s)
for s, n in zip(SHOTS, SHOTS[1:]):
    assert s["b"] == n["a"], ("a gap between shots", s["n"], s["b"], n["n"], n["a"])
assert SHOTS[0]["a"] == 0 and SHOTS[-1]["b"] == N
for s in SHOTS:
    assert 9 <= s["b"] - s["a"] <= 60, ("too short or too long", s["n"], s["b"] - s["a"])

SHEEN = dict(  # where the light is on each set, and what the sky throws back
    snow=dict(sun=(-0.45, 0.62, 0.64), sun_c="#9FB8FF", sky="#7F8CC8", bounce="#8FA0D8"), day=dict(sun=(-0.74, 0.42, 0.36), sun_c="#FFCF94", sky="#9CCBF4", bounce="#E8EEFF"),
    shop=dict(sky="#7F8CC8", bounce="#8FA0D8"), home=dict(sky="#FFC88C", bounce="#8A5A48"), lair=dict(sky="#8FA2F0", bounce="#6A5A70"), roofs=dict(sun=(0.12, 0.9, 0.38), sun_c="#C4D2FF", sky="#8FA2F0", bounce="#A8B8F0"))


def put(c, s, folder, at, toward, **kw):
    """How cut.py stands a card in this film: with a surface that shines, part by part (ironman/icards.py)."""
    import icards
    return icards.card(folder, at, toward, gloss=c.get("gloss", 0.1), **SHEEN[s["set"]], **kw)


OUTJ = os.path.join(DATA, "spidermandoom.rock.json")
_way = lambda n, fn: dict(a=CUTS[n][0] - 3, p=[[round(v, 4) for v in fn(f)] for f in range(CUTS[n][0] - 3, CUTS[n][1] + 4)])
CUTS = {s["n"]: [s["a"], s["b"]] for s in SHOTS}
_j = json.dumps(dict(b=B, c=C, u=U, cuts=CUTS, pull=PULL, way=dict(s1=_way("s1", swoop))))
if not os.path.exists(OUTJ) or open(OUTJ).read() != _j:
    open(OUTJ, "w").write(_j)

if __name__ == "__main__":
    L = sorted(s["b"] - s["a"] for s in SHOTS)
    print(len(SHOTS), "shots; median", L[len(L) // 2] / 30, "s; longest", L[-1] / 30, "s;", sum((s["b"] - s["a"]) * len(s["cards"]) for s in SHOTS), "card frames")
    for s in SHOTS:
        [cam_at(s, f) for f in range(s["a"] - 1, s["b"] + 2)]
        w = [window(s, k) for k in s["cards"]]
        print(s["n"], s["set"], s["a"], s["b"], s["b"] - s["a"], [k["part"] + ("" if q else " NOT SEEN") for k, q in zip(s["cards"], w)])
