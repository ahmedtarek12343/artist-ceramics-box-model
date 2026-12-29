# Superior Iron Man ("Iron Man made a whole city gorgeous for free"), December 28, 2026: the whole film's shot list, on the owner's own recording.
#   SHOTS=ishots python scripts/spider_cut_takes.py [--still]        SHOTS=ishots blender ... -P blender/spider/cut.py -- <set> <root> 50 12 4
# Every frame comes from a cue, so a new recording re-times the film. Metres; each set has its own floor. The cameras start from the owner's table
# ("The camera positions to keep"). The plan, picture by picture: script/superiorironman-shots.md
import json
import math
import os

from shotlist import *  # noqa: F401,F403
from shotlist import U, glide, smooth, two

FILM, SETMOD = "superiorironman", "iplaces"
HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "..", "src", "data")
C = c = json.load(open(os.path.join(DATA, "superiorironman.timeline.json"), encoding="utf-8"))["cues"]
OUT = N = c["out"]

B = dict(  # the beats the cards and the sets act on
    snap=c["whole"] - 5, land=c["city"] + 6, pops=c["gorgeous"] + 9,
    buzz=c["bill"] + 4, price=c["hundred"], melt=c["keep"] - 6, palm=c["face"] - 1,
    up=c["who"], lamps=c["superior"] + 20, pour=c["tony"] + 6, smirk=c["stark"] + 3, flower=c["nice"], wilt=c["missing"] + 2,
    turn=c["turned"] - 12, evil=c["evil"] - 12, wave=c["everybody"] - 12, soft=c["everybody"] + 4, hands=c["fixed"], split=c["opted"] + 4,
    tip=c["drops"] - 2, lit=c["san"] + 1, poke=c["tap"] + 6, abs=c["grandpa"] + 4, drop=c["abs_"] + 2,
    fall=c["daredevil"], floor=c["daredevil"] + 14, swing=c["stop"] - 4, kick=c["stop"] + 4, catch=c["stop"] + 13, yank=c["stop"] + 27, touch=c["gives"] + 3, clear=c["sightw"] + 9, watch=c["was"], click=c["trialw"] + 1, belly=c["too"] + 1,
    lever=c["boots"] - 6, eyes=c["backup"] + 1, hi=c["backup"] + 7, usb=c["usb"], stop=c["deletes"] - 8, wrong=c["usbw"] - 1, flip=c["usbw"] + 4, plug=c["usbw"] + 11, dead=c["stick"], slump=c["stick"] + 4,
    look=c["says"] + 26, hush=c["doom"] + 2, tug=c["doom"] + 13, turns=c["wrong"] + 6, jaw=c["because"] + 2, press=c["yesw"], last=N)
b = type("B", (), B)


def keyed(ks, f):
    for (a, v, *_), (e, w, *how) in zip(ks, ks[1:]):
        if f <= e:
            t = max(0.0, (f - a) / max(1e-6, e - a))
            return v + (w - v) * (t * t if how == ["in"] else 1 - (1 - t) ** 3 if how == ["out"] else t if how == ["lin"] else smooth(t))
    return ks[-1][1]


def gz(y):  # (the hill, the same as iset.gz: iplaces.py checks that)
    t = max(0.0, min(y, 78.0) - 1.6)
    return -0.185 * (t - 2.6 * (1 - math.exp(-t / 2.6)))


road = lambda x, y: (x, y, gz(y) + 0.045 * max(0.0, 1 - abs(x) / 3.5))
walk_ = lambda x, y: (x, y, gz(y) + 0.155)

# ------------------------------------------------------------------ who stands where (metres)
CROWD = dict(lupe=(-0.98, 1.05), dez=(1.55, 1.5), mia=(-0.62, -0.72), nick=(-1.75, 3.6), gran=(1.0, 4.4))
GRAN = walk_(4.15, 5.35)  # grandpa outside the cafe
LUPE = walk_(4.02, 6.45)
LAMP = road(-3.05, 4.7)  # the white man under the street lamp
ROW = dict(cap=(-0.86, 0.0, 0.0), thor=(0.02, -0.18, 0.0), dd=(0.92, 0.02, 0.0))
OPTOUT = (3.3, -0.4, 0.0)
FINGER = (2.90, 1.60)  # x and z of the finger he holds up into the gold (the card is mirrored: the gold comes from the left)
EDGE = (0.0, 2.45, 0.0)  # at the parapet of the hotel's roof
DUEL = (0.0, 0.0, 0.0)
NICE = (0.72, 0.62, 0.12)  # the old suit in its cradle
PEP = (-2.75, 0.05, 0.0)  # at her console, well left of the cradle


CHEER = dict(mia=(-1.72, 1.75), lupe=(-1.82, 3.4), nick=(-1.86, 5.2), dez=(1.80, 2.2), gran=(1.80, 4.0))  # at noon they line the rails: a street for the cable car
WALT_C, TONY_C = (-1.78, 0.25), (1.86, 0.55)

# The cable car (the owner, December 29, 2026: "the tram from behind him would walk fast, and the camera go through it as a transition"). It has been coming up the hill behind him since
# the second picture; at `ram` its front reaches the camera, the cut to the evening falls INSIDE it, and the camera leaves by its back. In its own space its front is at -NOSE and its back at +TAIL.
NOSE, TAIL = 3.88, 3.70
RAM = c["bill"] - 6


def tram(time, f):
    """Its middle: (y, z, how far its nose dips in radians). At noon it climbs, in the evening it rolls away behind the camera."""
    y = (-4.6 - 0.9 * (f - RAM) if time == "noon" else -9.4 - 0.5 * (f - c["bill"])) + NOSE
    a, e = gz(y - 2.4), gz(y + 2.4)
    return y, (a + e) / 2, math.atan2(e - a, 4.8)


def fly(f):
    """Out of the man's laughing face, back over the whole street, and into the front of the car."""
    q, r = c["gorgeous"] + 6, RAM
    p = glide([(q, (-1.50, -1.32, 1.44)), (q + 4, (-1.40, -1.62, 1.40)), (q + 10, (-0.60, -4.05, 1.24)), (q + 15, (-0.08, -5.10, 1.22)), (r - 6, (0.0, -5.25, 1.36)), (r - 3, (0.0, -4.95, 1.68)), (r, (0.0, -4.62, 1.92)), (r + 3, (0.0, -4.75, 1.91)), (r + 6, (0.0, -5.60, 1.90))], f)
    l = glide([(q, (-1.78, 0.25, 1.68)), (q + 4, (-1.70, 0.30, 1.68)), (q + 10, (-0.50, 1.6, 1.85)), (q + 15, (-0.05, 2.6, 2.02)), (r - 6, (0.0, 1.6, 2.02)), (r - 3, (0.0, 0.8, 1.98)), (r, (0.0, 0.2, 1.88)), (r + 3, (0.0, 0.0, 1.85)), (r + 6, (0.0, -0.9, 1.84))], f)
    return p, l, glide([(q, 26.0), (q + 4, 24.5), (q + 10, 18.8), (q + 15, 18.0), (r + 6, 18.0)], f), glide([(q, -6.0), (q + 4, -5.0), (q + 11, 3.0), (r - 5, 0.0), (r, -3.0), (r + 6, -9.0)], f)


def out(f):
    """... and out of its back, over everybody with a phone in his hand."""
    q, e = c["bill"], c["hundred"]
    p = glide([(q, (0.0, -5.00, 1.90)), (q + 7, (0.0, -4.22, 1.95)), (q + 14, (-0.10, -3.42, 2.02)), (e, (-0.30, -2.45, 1.98))], f)
    l = glide([(q, (0.0, -0.30, 1.84)), (q + 7, (0.0, 0.35, 1.44)), (q + 14, (0.02, 0.8, 1.16)), (e, (0.02, 1.0, 1.05))], f)
    return p, l, glide([(q, 18.0), (q + 8, 18.6), (e, 21.0)], f), glide([(q, -9.0), (q + 8, -1.5), (q + 14, 1.0), (e, 0.0)], f)


def last_bulb(f):
    """The dead suit; then up to the one lamp of the hoop that still burns, until it is the size of ..."""
    q = b.slump
    x, y, z = NICE
    p = glide([(q - 6, (x + 0.12, y - 1.75, 1.36)), (q + 3, (x + 0.05, y - 1.80, 1.34)), (q + 11, (x, y - 1.70, 1.40))], f)
    l = glide([(q - 6, (x - 0.08, y, 1.52)), (q + 3, (x - 0.06, y, 1.48)), (q + 7, (x - 0.01, y + 0.4, 1.98)), (q + 10, (x, y + 0.53, 2.44)), (q + 11, (x, y + 0.53, 2.44))], f)
    return p, l, glide([(q - 6, 22.0), (q + 3, 23.0), (q + 7, 44.0), (q + 11, 88.0)], f), glide([(q - 6, 5.0), (q + 3, 2.0), (q + 11, 0.0)], f)


def street_lamp(f):
    """... the street lamp's globe, in the same place of the picture; and down to the two under it."""
    a, e = c["doomsday"] + 4, c["guy"]
    p = glide([(a, (0.42, -1.98, 1.30)), (a + 9, (0.40, -1.92, 1.30)), (e, (0.10, -1.42, 1.46))], f)
    l = glide([(a, (-3.51, 4.60, 4.00)), (a + 1, (-3.50, 4.58, 3.98)), (a + 5, (-1.5, 1.9, 2.55)), (a + 9, (-0.02, 0.0, 1.48)), (a + 12, (0.0, 0.0, 1.47)), (e, (0.0, 0.0, 1.51))], f)
    return p, l, glide([(a, 74.0), (a + 1, 71.0), (a + 5, 36.0), (a + 9, 21.0), (a + 12, 20.0), (e, 20.0)], f), glide([(a, 0.0), (a + 9, -4.0), (e, -1.0)], f)


def between(f):
    """Between the two friends, whose cards stand on one line, and on to the man under the lamp."""
    a, e = c["guy"], c["doom"] - 2
    x, y, z = LAMP
    p = glide([(a, (0.10, -1.40, 1.47)), (a + 5, (0.01, -0.42, 1.50)), (a + 8, (-0.06, 0.35, 1.48)), (a + 14, (-0.86, 1.86, 1.12)), (a + 21, (-1.40, 2.62, 0.98)), (e, (-1.62, 2.88, 0.96))], f)
    l = glide([(a, (0.0, 0.0, 1.51)), (a + 5, (-0.50, 1.4, 1.44)), (a + 8, (-1.5, 3.0, 1.25)), (a + 14, (x + 0.15, y, z + 1.16)), (a + 21, (x + 0.04, y, z + 1.26)), (e, (x + 0.02, y, z + 1.42))], f)
    return p, l, glide([(a, 20.0), (a + 8, 20.0), (a + 15, 24.0), (e, 33.0)], f), glide([(a, -1.0), (a + 8, 7.0), (a + 15, 3.0), (e, -2.0)], f)


def strolls(f):  # he comes down the street with his phone, and stops when his face goes
    k = keyed([(c["free"] + 10, 1.0), (b.snap - 3, 0.22, "lin"), (b.snap + 4, 0.0, "out"), (N, 0.0)], f)
    return -0.60 * k, 0.80 * k, 0.045 + 0.016 * abs(math.sin((f - c["free"]) * 0.42)) * min(1.0, 5 * k)


def lands(f):  # Tony comes down behind the man (his boots hold him a hair off the road until he lets them)
    k = lambda *q: keyed(q, f)
    x, y, z = road(0.66, 0.62)
    return x + k((b.land - 8, 0.35), (b.land, 0.0, "out"), (N, 0.0)), y, z + k((b.land - 8, 2.3), (b.land, 0.0, "in"), (N, 0.0))


def drops(f):  # Daredevil, off the water tank
    k = lambda *q: keyed(q, f)
    return (k((b.fall - 2, -1.75), (b.floor, -0.58, "lin"), (N, -0.58)), k((b.fall - 2, 1.1), (b.floor, 0.0, "lin"), (N, 0.0)), k((b.fall - 2, 3.0), (b.floor, 0.0, "in"), (N, 0.0)))


def comes(f):  # the chrome one walks in on the nice one
    return keyed([(b.usb - 6, -1.95), (b.stop, -0.42, "lin"), (b.stop + 5, -0.36, "out"), (N, -0.36)], f), 0.52, 0.0


TIP = (-0.415, 1.82)  # the light over the finger he split the gold with: from his middle, and how high. It is there on both sides of the cut to the roof


def orb(f):  # one light: off his finger onto his palm, and off his palm into the city (the set moves the real one)
    k = lambda *q: keyed(q, f)
    a = c["app"]
    return k((a + 1, TIP[0]), (b.tip - 3, -0.42), (b.tip, -0.42), (b.tip + 6, -0.52, "in"), (b.lit - 7, -1.4, "lin"), (b.lit, 1.2, "lin")), k((b.tip, EDGE[1]), (b.tip + 5, EDGE[1] + 0.1), (b.lit - 6, 46.0, "in"), (b.lit, 60.0, "lin")), k((a + 1, TIP[1]), (b.tip - 2, 1.36), (b.tip, 1.33), (b.tip + 6, 1.18, "in"), (b.lit, -24.0, "in"))


still = lambda p: (lambda f: p)
card = lambda take, part, at, **k: dict(take=take, part=part, path=at if callable(at) else still(at), **k)
noon = lambda part, at, **k: card("noon", part, at, **k)
gold = lambda part, at, **k: card("gold", part, at, **k)
O = road(0, 0)
FIGHT = 0.7
G = 0.55  # how much armour shines (icards.py); cloth and skin 0.1

everyone = lambda take, at=CROWD: [card(take, k, road(*v), gloss=0.1) for k, v in at.items()]
OUTSIDE = dict(base=180, z=GRAN[2])  # (the camera stands in the road and looks at the pavement)

SHOTS = [
    # ---- the hook: the thumb goes down, the man gets a new face, Tony comes down behind him, the whole hill pops
    dict(n="g1", set="noon", a=0, b=c["free"] + 13, cards=[noon("thumb", (0, 0, 1.0), gloss=0.1)], look=(0, 0, 1.44), look1=(0, 0, 1.46), fh=(0.98, 0.76), lens=30, az=(10, 3), el=(7, 4), roll=(8, 2), fstop=1.8, shake=[(1, 0.012)], burst=[(-3, (0.02, -0.06, 1.40), "glint")]),
    dict(n="g2", set="noon", a=c["free"] + 13, b=c["city"], cards=[noon("walt", strolls, gloss=0.1)], pivot=(0, 0), path=lambda f: (0.8 * strolls(f)[0], 0.8 * strolls(f)[1], 1.30 + 0.26 * smooth((f - c["free"] - 13) / 15)), look=(0, 0, 1.52), fh=(2.35, 1.12), lens=24, az=(-15, -4), el=(-7, -2), roll=(-7, -1), ease="io", snap=[(b.snap, 1.12, 5)], shake=[(b.snap, 0.014)], burst=[(b.snap, (0.0, 0.16, 1.62), "glint")]),
    dict(n="g3", set="noon", a=c["city"], b=c["gorgeous"] + 6, cards=[noon("walt", O, gloss=0.1), noon("tony", lands, gloss=G)], shutter=FIGHT, look=(0.36, 0.2, 1.42), look1=(0.34, 0.2, 1.40), pivot=(0, 0), fh=(3.1, 2.25), lens=17, az=(-13, -5), el=(-11, -7), roll=(8, 2), shake=[(b.land, 0.016)], burst=[(b.land, (0.66, 0.35, 0.05), "gravel")]),
    dict(n="g4", set="noon", a=c["gorgeous"] + 6, b=c["bill"], cards=[noon("walt", road(*WALT_C), gloss=0.1), noon("tony", road(*TONY_C), gloss=G)] + everyone("noon", at=CHEER), shutter=0.5, grade_to=("gold", 6), cam=fly, pivot=(0, 0), look=(0, 0.4, 1.45), fh=(2.5, 6.4), lens=20, fstop=6.0),
    # ---- the bill
    dict(n="b1", set="gold", a=c["bill"], b=c["hundred"], cards=[gold("walt", O, gloss=0.1)] + everyone("gold"), shutter=0.5, cam=out, pivot=(0, 0), look=(0.02, 1.0, 1.05), fh=(5.6, 4.1), lens=21, fstop=6.0, shake=[(b.buzz, 0.008)]),
    dict(n="b2", set="gold", a=c["hundred"], b=c["day"], cards=[], look=(0.12, -1.0, 0.05), look1=(0.15, -1.01, 0.05), fh=(1.20, 0.92), lens=28, az=(-32, -12), el=(68, 57), roll=(-12, 3), ease="lin", fstop=4.0, snap=[(b.price + 5, 1.10, 4), (b.price + 14, 1.08, 4)]),  # (no shake: the phone itself hops, and it has to be read)
    dict(n="b3", set="gold", a=c["day"], b=c["who"], cards=[gold("walt", O, gloss=0.1), gold("palm", road(0.93, -0.10), gloss=G)], pivot=(0, 0), look=(0.02, 0, 1.56), look1=(0.13, 0, 1.40), fh=(1.05, 1.62), lens=22, az=(13, 4), el=(-7, -3), roll=(-7, -1), ease="io", shake=[(b.melt + 7, 0.012)]),
    # ---- who he is
    dict(n="s1", set="gold", a=c["who"], b=c["superior"] + 14, cards=[gold("tony", O, gloss=G)], path=lambda f: (0.0, 0.0, 0.30 + 1.02 * smooth((f - c["who"]) / (c["superior"] + 14 - c["who"]))), look=(0, 0, 0.3), fh=(1.45, 1.25), lens=20, az=(-22, -6), el=(-4, -8), roll=(-7, 0), ease="io"),
    dict(n="s2", set="gold", a=c["superior"] + 14, b=c["tony"] - 1, cards=[gold("tony", O, gloss=G)], lamps="tony", look=(0, 0, 1.24), look1=(0, 0, 1.36), fh=(2.9, 2.25), lens=16, az=(14, 5), el=(-13, -10), roll=(8, 2), shake=[(b.lamps, 0.010)]),
    dict(n="s3", set="gold", a=c["tony"] - 1, b=c["nice"], cards=[gold("tony", O, gloss=G)], look=(0, 0, 1.60), look1=(0, 0, 1.63), fh=(1.3, 0.94), lens=30, az=(-12, 5), el=(-4, -1), roll=(-6, 0)),
    dict(n="k1", set="gold", a=c["nice"], b=c["missing"], cards=[gold("kid", O, gloss=0.35)], look=(0.02, 0, 1.26), look1=(0.0, 0, 1.22), fh=(2.75, 2.2), lens=20, az=(-15, -6), el=(-5, -3), roll=(6, 1)),
    dict(n="k2", set="gold", a=c["missing"], b=c["turned"] - 15, cards=[gold("kid", O, gloss=0.35)], look=(-0.22, 0, 1.13), look1=(-0.27, 0, 1.08), fh=(1.36, 1.10), lens=28, az=(12, 5), el=(4, 1), roll=(-6, -1), shutter=0.55, swing_out=(58, 8, 5), burst=[(b.wilt, (-0.12, -0.05, 1.18), "petal")]),
    # ---- the spell
    dict(n="f1", set="field", a=c["turned"] - 15, b=c["heroes"], cards=[card("field", "cap", ROW["cap"], gloss=0.3)], look=(-0.86, 0, 1.55), look1=(-0.86, 0, 1.60), fh=(1.4, 0.92), lens=26, az=(-12, 3), el=(-7, -3), roll=(-8, -2), shutter=0.55, swing_in=(58, 8, 6), snap=[(b.turn + 7, 1.10, 5)], shake=[(b.turn + 7, 0.012)]),
    dict(n="f2", set="field", a=c["heroes"], b=c["optout"], cards=[card("field", k, v, gloss=0.3) for k, v in ROW.items()], pivot=(0, 0), look=(0.03, 0, 1.30), look1=(0.03, 0, 1.38), fh=(4.6, 3.85), lens=16, shutter=FIGHT, az=(15, 4), el=(-12, -9), roll=(8, 1), shake=[(b.evil, 0.014)], burst=[(b.evil, (0.0, -0.6, 0.05), "ash")]),
    dict(n="f3", set="field", a=c["optout"], b=c["fixed"] - 3, cards=[card("field", k, v, gloss=0.3) for k, v in ROW.items()], pivot=(0, 0), look=(-0.30, 0, 1.42), path=[(c["optout"], (-0.70, 0, 1.45)), (c["fixed"] - 4, (0.60, 0, 1.45))], fh=(2.7, 2.35), lens=20, az=(-17, 6), el=(-5, -3), roll=(-6, 3), ease="io", burst=[(b.soft, (-0.7, -0.5, 0.05), "glint"), (b.soft + 6, (0.6, -0.5, 0.05), "glint")]),
    dict(n="f4", set="field", a=c["fixed"] - 3, b=c["opted"] - 4, cards=[card("field", "thor", ROW["thor"], gloss=0.3), card("field", "dd", (0.76, 0.04, 0.0), gloss=0.3)], pivot=(0, 0), look=(0.14, -0.1, 1.50), look1=(0.10, -0.1, 1.52), fh=(1.95, 1.55), lens=24, az=(11, 3), el=(5, 0), roll=(5, 0)),
    dict(n="f5", set="field", a=c["opted"] - 4, b=c["app"], cards=[card("field", "tony", OPTOUT, gloss=G)], look=(3.22, -0.4, 1.36), look1=(3.22, -0.4, 1.44), fh=(2.9, 1.75), lens=20, az=(-14, -3), el=(-8, -4), roll=(7, 0), burst=[(b.split, (2.88, -0.5, 1.60), "glint")]),
    # ---- the app
    dict(n="r1", set="hotel", a=c["app"], b=c["san"] - 6, cards=[card("roof", "tony", EDGE, gloss=G)], look=(-0.08, 2.45, 1.44), look1=(-0.24, 2.45, 1.30), fh=(1.75, 1.62), lens=(20, 22), az=(-3, 12), el=(-4, 9), roll=(0, 5), ease="io"),
    dict(n="r2", set="hotel", a=c["san"] - 6, b=c["abs"], cards=[], path=lambda f: (2.0, 58.0 + 0.9 * (f - c["san"]), -9.0 - 0.10 * (f - c["san"])), look=(0, 60, -10), fh=(74, 58), lens=20, az=(-13, 6), el=(20, 13), roll=(-7, 2), ease="io", shutter=0.55, swing_out=(0, -52, 7), fstop=16),
    # ---- grandpa
    dict(n="p1", set="noon", a=c["abs"], b=c["your"], cards=[noon("gran", GRAN, gloss=0.1)], **OUTSIDE, look=(4.15, 5.35, 0.81), look1=(4.15, 5.30, 0.90), fh=(1.75, 1.30), lens=26, az=(-14, -5), el=(5, 1), roll=(6, 1), shutter=0.55, swing_in=(0, -52, 7)),
    dict(n="p2", set="noon", a=c["your"], b=c["abs_"] - 3, cards=[noon("gran", GRAN, gloss=0.1)], **OUTSIDE, look=(4.15, 5.35, 0.86), look1=(4.15, 5.35, 0.92), fh=(2.15, 1.72), lens=20, az=(13, 5), el=(-8, -5), roll=(-7, -1), snap=[(b.abs, 1.10, 5)], shake=[(b.abs, 0.014)], burst=[(b.abs, (3.95, 5.35, 0.75), "glint")]),
    dict(n="p3", set="noon", a=c["abs_"] - 3, b=c["daredevil"], cards=[noon("gran", GRAN, gloss=0.1), noon("lupe2", LUPE, gloss=0.1)], **OUTSIDE, look=(4.1, 5.85, 0.72), look1=(4.1, 5.82, 0.76), fh=(3.6, 3.0), lens=18, az=(-11, -4), el=(-4, -2), roll=(6, 1), shutter=0.55, swing_out=(0, 60, 6), burst=[(b.drop + 6, (3.8, 6.5, -0.36), "puff")]),
    # ---- Daredevil
    dict(n="d1", set="hotel", a=c["daredevil"], b=c["stop"] - 9, cards=[card("roof", "falls", drops, gloss=0.2), card("roof", "bored", (0.62, 0.0, 0.0), gloss=G)], shutter=FIGHT, pivot=(0, 0), look=(-0.55, 0.3, 2.5), path=[(c["daredevil"], (-0.72, 0.3, 2.75)), (b.floor, (0.02, 0, 1.28)), (c["stop"], (0.06, 0, 1.42))], fh=(4.4, 3.15), lens=16, az=(-16, -3), el=(-15, -7), roll=(9, 0), ease="io", swing_in=(0, 60, 6), shake=[(b.floor, 0.020)], burst=[(b.floor, (-0.58, -0.25, 0.03), "gravel")]),
    # (the fight is one take: the swing goes by his nose, the kick lands on his forearm, the stick is in his hand, and he pulls)
    dict(n="d2", set="hotel", a=c["stop"] - 9, b=c["gives"] - 3, cards=[card("roof", "duel", DUEL, gloss=0.35)], shutter=FIGHT, look=(0, 0, 1.36), path=[(c["stop"] - 9, (-0.12, 0, 1.30)), (b.swing + 2, (0.10, 0, 1.36)), (b.kick, (0.02, 0, 1.42)), (b.kick + 5, (-0.20, 0, 1.42)), (b.catch, (0.0, 0, 1.40)), (b.catch + 8, (-0.14, 0, 1.38)), (b.yank, (-0.08, 0, 1.42)), (c["gives"], (0.12, 0, 1.48))], fh=(3.0, 2.75), zoom=[(c["stop"] - 9, 1.14), (b.swing + 2, 1.18), (b.kick - 4, 1.06), (b.kick + 1, 0.92), (b.kick + 5, 1.14), (b.catch - 2, 1.06), (b.catch + 3, 0.84), (b.catch + 9, 1.04), (b.yank, 0.98), (c["gives"], 0.74)], lens=18, az=(20, -12), el=(-9, -3), roll=(8, -4), ease="lin", shake=[(b.kick, 0.012), (b.catch, 0.018), (b.yank + 4, 0.010)], burst=[(b.kick, (0.17, -0.12, 1.52), "puff"), (b.catch, (0.10, -0.10, 1.42), "spark")]),
    dict(n="d3", set="hotel", a=c["gives"] - 3, b=c["sightw"] + 6, cards=[card("roof", "duel", DUEL, gloss=0.35)], lamps="duel", look=(-0.17, 0, 1.50), path=[(c["gives"] - 3, (-0.17, 0, 1.50)), (b.touch, (-0.37, 0, 1.57)), (c["sightw"] + 6, (-0.50, 0, 1.58))], zoom=[(c["gives"] - 3, 1.0), (b.touch, 0.66), (c["sightw"] + 6, 0.48)], fh=2.45, lens=26, az=(-11, -3), el=(-4, -1), roll=(-6, 0), snap=[(b.touch, 1.07, 4)], burst=[(b.touch, (-0.47, -0.10, 1.65), "zap")]),
    dict(n="d4", set="hotel", a=c["sightw"] + 6, b=c["trial"] + 5, cards=[card("roof", "sees", (-0.5, 0.0, 0.0), gloss=0.2)], look=(-0.5, 0, 1.58), look1=(-0.5, 0, 1.60), fh=(1.18, 0.90), lens=24, az=(9, 3), el=(-6, -2), roll=(6, 1)),
    dict(n="d5", set="hotel", a=c["trial"] + 5, b=c["trialw"] - 3, cards=[card("roof", "watch", (0.5, 0.0, 0.0), gloss=G)], look=(0.60, 0, 1.46), look1=(0.68, 0, 1.50), fh=(1.80, 1.44), lens=24, az=(-12, -4), el=(-7, -3), roll=(-6, -1)),
    dict(n="d6", set="hotel", a=c["trialw"] - 3, b=c["too"] - 1, cards=[card("roof", "duel", DUEL, gloss=0.35)], look=(0, 0, 1.40), look1=(-0.03, 0, 1.43), fh=(3.35, 2.95), lens=20, az=(10, 5), el=(-5, -3), roll=(5, 0)),
    dict(n="p4", set="gold", a=c["too"] - 1, b=c["pepper"] + 3, cards=[gold("gran2", GRAN, gloss=0.1)], **OUTSIDE, look=(4.15, 5.35, 0.84), look1=(4.15, 5.35, 0.90), fh=(2.1, 1.75), lens=20, az=(-10, -4), el=(-7, -5), roll=(7, 2), shutter=0.55, swing_out=(64, 0, 4), shake=[(b.belly, 0.016)], burst=[(b.belly - 2, (3.95, 5.35, 0.62), "glint")]),
    # ---- Pepper and the nice one
    dict(n="l1", set="works", a=c["pepper"] + 3, b=b.eyes - 6, cards=[card("works", "pepper", PEP, gloss=0.1)], look=(-2.53, 0, 1.20), look1=(-2.48, 0, 1.24), fh=(2.9, 2.15), lens=18, az=(17, -4), el=(-8, -4), roll=(-7, 2), ease="io", shutter=0.55, swing_in=(64, 0, 5), shake=[(b.lever + 5, 0.016)], burst=[(b.lever + 5, (-2.03, -0.12, 0.95), "spark")]),
    dict(n="l2", set="works", a=b.eyes - 6, b=c["nicet"] + 6, cards=[card("works", "nice", NICE, gloss=G)], lamps="nice", look=(0.72, 0.62, 1.36), look1=(0.72, 0.62, 1.60), fh=(2.5, 1.62), lens=20, az=(-13, -3), el=(-9, -4), roll=(6, 0), shake=[(b.eyes, 0.008)]),
    dict(n="l3", set="works", a=c["nicet"] + 6, b=c["usb"], cards=[card("works", "pepper", PEP, gloss=0.1)], look=(-2.73, 0.05, 1.48), look1=(-2.73, 0.05, 1.50), fh=(1.35, 1.0), lens=28, az=(12, 4), el=(-3, -1), roll=(-5, 0)),
    dict(n="l4", set="works", a=c["usb"], b=c["deletes"] + 10, cards=[card("works", "chrome", comes, gloss=G), card("works", "nice", NICE, gloss=G)], pivot=(0.2, 0.55), look=(0.10, 0.55, 1.36), look1=(0.24, 0.55, 1.42), fh=(3.1, 2.65), lens=20, az=(-15, -5), el=(-5, -3), roll=(5, 0)),
    dict(n="l5", set="works", a=c["deletes"] + 10, b=c["usbw"] - 4, cards=[card("works", "chrome", comes, gloss=G), card("works", "nice", NICE, gloss=G)], pivot=(0.2, 0.55), look=(-0.18, 0.55, 1.58), look1=(-0.14, 0.55, 1.54), fh=(1.6, 1.36), lens=28, az=(8, 2), el=(-3, -1), roll=(-6, -1)),
    dict(n="l6", set="works", a=c["usbw"] - 4, b=c["stick"] - 2, cards=[card("works", "usb", (0.5, 0.3, 1.0), gloss=G)], look=(0.57, 0.3, 1.42), look1=(0.57, 0.3, 1.43), fh=(0.92, 0.74), lens=30, az=(-9, 2), el=(5, 2), roll=(-6, 1), shake=[(b.plug, 0.012)], burst=[(b.plug, (0.52, 0.22, 1.42), "spark")]),
    dict(n="l7", set="works", a=c["stick"] - 2, b=c["doomsday"] + 4, cards=[card("works", "nice", NICE, gloss=G), card("works", "chrome", comes, gloss=G)], lamps="nice", pivot=(0.6, 0.6), cam=last_bulb, look=(0.62, 0.62, 1.50), fh=(1.9, 2.0), lens=22, fstop=4.0, burst=[(b.slump + 4, (0.72, 0.4, 0.15), "puff")]),
    # ---- the end of Doomsday
    dict(n="e1", set="night", a=c["doomsday"] + 4, b=c["guy"], cards=[card("night", "two", O, gloss=0.1)], cam=street_lamp, look=(0, 0, 1.48), fh=(2.35, 1.75), lens=20, fstop=4.0),
    dict(n="e2", set="night", a=c["guy"], b=c["doom"] - 2, cards=[card("night", "two", O, gloss=0.1), card("night", "tony", LAMP, gloss=G)], lamps="tony", turn=0, shutter=0.5, cam=between, look=(LAMP[0], LAMP[1], LAMP[2] + 1.2), fh=(2.4, 2.1), lens=26, fstop=4.0),
    dict(n="e3", set="night", a=c["doom"] - 2, b=c["wrong"] + 1, cards=[card("night", "two", O, gloss=0.1)], look=(0, 0, 1.46), path=[(c["doom"] - 2, (0.0, 0, 1.46)), (b.hush, (-0.01, 0, 1.47)), (b.hush + 8, (-0.21, 0, 1.53)), (c["wrong"] + 1, (-0.25, 0, 1.54))], zoom=[(c["doom"] - 2, 1.0), (b.hush, 0.97), (b.hush + 8, 0.70), (c["wrong"] + 1, 0.62)], fh=2.3, lens=22, az=(-15, -6), el=(-4, -2), roll=(6, 0)),  # (both of them whole, then a push onto the one who has seen him: half a face at the edge was neither)
    dict(n="e4", set="night", a=c["wrong"] + 1, b=c["because"] + 14, cards=[card("night", "two", O, gloss=0.1)], look=(0.42, 0, 1.64), look1=(0.40, 0, 1.68), fh=(1.45, 1.0), lens=26, az=(-9, 2), el=(-6, -2), roll=(-6, 0), snap=[(b.jaw, 1.08, 4)], burst=[(b.jaw, (0.36, -0.16, 1.62), "glint")]),
    dict(n="e5", set="night", a=c["because"] + 14, b=c["pressed"] + 3, cards=[card("night", "two", O, gloss=0.1)], path=lambda f: (0.42 + 0.30 * smooth((f - c["because"] - 15) / 11), 0, 1.70 - 0.62 * smooth((f - c["because"] - 15) / 11)), look=(0.42, 0, 1.7), fh=(1.0, 0.70), lens=28, az=(4, 9), el=(-1, 8), roll=(2, 7), ease="io"),
    dict(n="e6", set="night", a=c["pressed"] + 3, b=N, cards=[card("night", "thumb", (0, 0, 1.0), gloss=0.1)], lamps="thumb", look=(0, 0, 1.42), look1=(0, 0, 1.44), fh=(1.14, 0.98), lens=30, az=(-5, 10), el=(4, 7), roll=(-4, 8), ease="io", fstop=1.8, shake=[(b.press + 2, 0.010)], burst=[(b.press + 2, (0.02, -0.06, 1.40), "glint")]),
]


# ------------------------------------------------------------------ the cards' places, turned with the camera
def inside(fn, s):
    """The path as this shot sees it: outside its own frames it runs straight on (the blur of a cut's two frames would draw the jump)."""
    add = lambda u, v, w: tuple(i + j - k for i, j, k in zip(u, v, w))
    lo, hi = s["a"], s["b"] - 1
    return lambda f: add(fn(lo), fn(lo), fn(lo + 1)) if f < lo else add(fn(hi), fn(hi), fn(hi - 1)) if f > hi else fn(f)


def _finish(s):
    t = math.radians(s.get("turn", 1.0) * sum(two(s.get("az", 0))) / 2)
    out = []
    for k in s["cards"]:
        k = dict(k)
        p = inside(k.pop("path"), s)
        a0 = p(s["a"])
        k["at"], k["z"] = a0[:2], a0[2]
        k["mv"] = lambda f, p=p, a0=a0: ((p(f)[0] - a0[0]) * math.cos(t) - (p(f)[1] - a0[1]) * math.sin(t), (p(f)[0] - a0[0]) * math.sin(t) + (p(f)[1] - a0[1]) * math.cos(t), p(f)[2] - a0[2])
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
    assert 10 <= s["b"] - s["a"] <= 76, ("too short or too long", s["n"], s["b"] - s["a"])


def put(c, s, folder, at, toward, **kw):
    """How cut.py stands a card in this film: with a surface that shines, part by part (icards.py)."""
    import icards
    import iset
    t = iset.TIMES.get(s["set"], {})
    return icards.card(folder, at, toward, gloss=c.get("gloss", 0.1), sun=t.get("sun"), sun_c=t.get("sun_c", "#FFFFFF"), sky=t["sky"][1] if t else dict(field="#C8604A", hotel="#5A5AC8", works="#4A8A70")[s["set"]], **kw)


def steps(fn, way):
    """Metres walked up to every frame (`way` 1: he faces +x), and 0 to 1 how much he is walking."""
    P_ = [fn(f)[:2] for f in range(N + 1)]
    v = [0.0] + [min(0.3, math.dist(p, q)) * (1 if (q[0] - p[0]) * way >= 0 else -1) for p, q in zip(P_, P_[1:])]
    r4 = lambda w: [round(float(q), 4) for q in w]
    return r4(sum(v[:i + 1]) for i in range(N + 1)), r4(smooth(sum(abs(v[min(N, max(0, i + j))]) for j in range(-3, 4)) / 7 / 0.035) for i in range(N + 1))


cd, ck = steps(comes, 1)
wd, wk = steps(strolls, 1)
OUTJ = os.path.join(DATA, "superiorironman.rock.json")
_j = json.dumps(dict(cd=cd, ck=ck, wd=wd, wk=wk, b=B, u=U, cuts={s["n"]: [s["a"], s["b"]] for s in SHOTS}))
if not os.path.exists(OUTJ) or open(OUTJ).read() != _j:
    open(OUTJ, "w").write(_j)

if __name__ == "__main__":
    L = sorted(s["b"] - s["a"] for s in SHOTS)
    print(len(SHOTS), "shots; median", L[len(L) // 2] / 30, "s; longest", L[-1] / 30, "s;", sum((s["b"] - s["a"]) * len(s["cards"]) for s in SHOTS), "card frames")
    for s in SHOTS:
        [cam_at(s, f) for f in range(s["a"] - 1, s["b"] + 2)]
        w = [window(s, k) for k in s["cards"]]
        print(s["n"], s["set"], s["a"], s["b"], s["b"] - s["a"], [k["part"] + ("" if q else " NOT SEEN") for k, q in zip(s["cards"], w)])
