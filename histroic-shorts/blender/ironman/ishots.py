# Superior Iron Man ("Iron Man made a whole city gorgeous for free"), December 28, 2026: the whole film's shot list, on the owner's own recording.
#   SHOTS=ishots python scripts/spider_cut_takes.py [--still]        SHOTS=ishots blender ... -P blender/spider/cut.py -- <set> <root> 50 12 4
# Every frame comes from a cue, so a new recording re-times the film. Metres; each set has its own floor. The cameras start from the owner's table
# ("The camera positions to keep"). The plan, picture by picture: script/superiorironman-shots.md
import json
import math
import os

from shotlist import *  # noqa: F401,F403
from shotlist import U, smooth, two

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
    fall=c["daredevil"], floor=c["daredevil"] + 17, swing=c["stop"] - 2, catch=c["stop"] + 7, touch=c["gives"] + 3, clear=c["sightw"] + 9, watch=c["was"], click=c["trialw"] + 1, belly=c["too"] + 1,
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
ROW = dict(cap=(-0.68, 0.0, 0.0), thor=(0.02, -0.18, 0.0), dd=(0.72, 0.02, 0.0))
OPTOUT = (3.3, -0.4, 0.0)
FINGER = (2.90, 1.60)  # x and z of the finger he holds up into the gold (the card is mirrored: the gold comes from the left)
EDGE = (0.0, 2.45, 0.0)  # at the parapet of the hotel's roof
DUEL = (0.0, 0.0, 0.0)
NICE = (0.72, 0.62, 0.12)  # the old suit in its cradle
PEP = (-2.75, 0.05, 0.0)  # at her console, well left of the cradle


def lands(f):  # Tony comes down behind the man (his boots hold him a hair off the road until he lets them)
    k = lambda *q: keyed(q, f)
    x, y, z = road(0.66, 0.62)
    return x + k((b.land - 8, 0.35), (b.land, 0.0, "out"), (N, 0.0)), y, z + k((b.land - 8, 2.3), (b.land, 0.0, "in"), (N, 0.0))


def drops(f):  # Daredevil, off the water tank
    k = lambda *q: keyed(q, f)
    return (k((b.fall - 2, -1.75), (b.floor, -0.58, "lin"), (N, -0.58)), k((b.fall - 2, 1.1), (b.floor, 0.0, "lin"), (N, 0.0)), k((b.fall - 2, 3.0), (b.floor, 0.0, "in"), (N, 0.0)))


def comes(f):  # the chrome one walks in on the nice one
    return keyed([(b.usb - 6, -1.95), (b.stop, -0.42, "lin"), (b.stop + 5, -0.36, "out"), (N, -0.36)], f), 0.52, 0.0


def orb(f):  # one light off his palm, into the city (the set moves the real one)
    k = lambda *q: keyed(q, f)
    return k((b.tip, 0.42), (b.tip + 6, 0.52, "in"), (b.lit, 1.2, "lin")), k((b.tip, EDGE[1]), (b.tip + 5, EDGE[1] + 0.1), (b.lit - 6, 46.0, "in"), (b.lit, 60.0, "lin")), k((b.tip, 1.33), (b.tip + 6, 1.18, "in"), (b.lit, -24.0, "in"))


still = lambda p: (lambda f: p)
card = lambda take, part, at, **k: dict(take=take, part=part, path=at if callable(at) else still(at), **k)
noon = lambda part, at, **k: card("noon", part, at, **k)
gold = lambda part, at, **k: card("gold", part, at, **k)
O = road(0, 0)
FIGHT = 0.7
G = 0.55  # how much armour shines (icards.py); cloth and skin 0.1

everyone = lambda take, who=CROWD: [card(take, k, road(*v), gloss=0.1) for k, v in CROWD.items() if k in who]
OUTSIDE = dict(base=180, z=GRAN[2])  # (the camera stands in the road and looks at the pavement)

SHOTS = [
    # ---- the hook: the thumb goes down, the man gets a new face, Tony comes down behind him, the whole hill pops
    dict(n="g1", set="noon", a=0, b=c["free"] + 13, cards=[noon("thumb", (0, 0, 1.0), gloss=0.1)], look=(0, 0, 1.44), look1=(0, 0, 1.46), fh=(0.98, 0.76), lens=30, az=(10, 3), el=(7, 4), roll=(8, 2), fstop=1.8, shake=[(1, 0.012)], burst=[(0, (0.02, -0.06, 1.40), "gold")]),
    dict(n="g2", set="noon", a=c["free"] + 13, b=c["city"], cards=[noon("walt", O, gloss=0.1)], look=(0, 0, 1.52), look1=(0, 0, 1.56), fh=(1.5, 1.08), lens=26, az=(-14, -4), el=(-6, -2), roll=(-7, -1), snap=[(b.snap, 1.12, 5)], shake=[(b.snap, 0.014)], burst=[(b.snap, (0.0, -0.18, 1.50), "gold")]),
    dict(n="g3", set="noon", a=c["city"], b=c["gorgeous"] + 6, cards=[noon("walt", O, gloss=0.1), noon("tony", lands, gloss=G)], shutter=FIGHT, look=(0.36, 0.2, 1.42), look1=(0.34, 0.2, 1.40), pivot=(0, 0), fh=(3.1, 2.25), lens=17, az=(-13, -5), el=(-11, -7), roll=(8, 2), shake=[(b.land, 0.016)], burst=[(b.land, (0.66, 0.35, 0.05), "gravel")]),
    dict(n="g4", set="noon", a=c["gorgeous"] + 6, b=c["bill"], cards=[noon("walt", O, gloss=0.1), noon("tony", lands, gloss=G)] + everyone("noon"), pivot=(0, 0), look=(0.2, 0.4, 1.45), look1=(0.05, 2.4, 0.95), fh=(2.5, 6.4), lens=20, az=(12, -5), el=(1, 15), roll=(-5, 0), ease="io", fstop=5.0),
    # ---- the bill
    dict(n="b1", set="gold", a=c["bill"], b=c["hundred"], cards=[gold("walt", O, gloss=0.1)] + everyone("gold"), pivot=(0, 0), look=(0.1, 1.6, 0.95), look1=(0.02, 1.0, 1.05), fh=(5.6, 4.1), lens=21, az=(-16, -5), el=(21, 15), roll=(6, 0), fstop=5.0, shake=[(b.buzz, 0.008)]),
    dict(n="b2", set="gold", a=c["hundred"], b=c["day"], cards=[], look=(0.17, -0.92, 0.05), fh=(1.05, 0.80), lens=28, az=(-26, -19), el=(66, 60), roll=(-8, -1), fstop=4.0, snap=[(b.price + 5, 1.16, 4)], shake=[(b.price + 5, 0.012)]),
    dict(n="b3", set="gold", a=c["day"], b=c["who"], cards=[gold("walt", O, gloss=0.1), gold("palm", road(0.93, -0.10), gloss=G)], pivot=(0, 0), look=(0.04, 0, 1.50), look1=(0.13, 0, 1.40), fh=(1.45, 1.62), lens=22, az=(13, 4), el=(-7, -3), roll=(-7, -1), ease="io", shake=[(b.melt, 0.010)]),
    # ---- who he is
    dict(n="s1", set="gold", a=c["who"], b=c["superior"] + 14, cards=[gold("tony", O, gloss=G)], path=lambda f: (0.0, 0.0, 0.30 + 1.02 * smooth((f - c["who"]) / (c["superior"] + 14 - c["who"]))), look=(0, 0, 0.3), fh=(1.45, 1.25), lens=20, az=(-22, -6), el=(-4, -8), roll=(-7, 0), ease="io"),
    dict(n="s2", set="gold", a=c["superior"] + 14, b=c["tony"] - 1, cards=[gold("tony", O, gloss=G)], lamps="tony", look=(0, 0, 1.24), look1=(0, 0, 1.36), fh=(2.9, 2.25), lens=16, az=(14, 5), el=(-13, -10), roll=(8, 2), shake=[(b.lamps, 0.010)]),
    dict(n="s3", set="gold", a=c["tony"] - 1, b=c["nice"], cards=[gold("tony", O, gloss=G)], look=(0, 0, 1.60), look1=(0, 0, 1.63), fh=(1.3, 0.94), lens=30, az=(-12, 5), el=(-4, -1), roll=(-6, 0)),
    dict(n="k1", set="gold", a=c["nice"], b=c["missing"], cards=[gold("kid", O, gloss=0.35)], look=(0.02, 0, 1.26), look1=(0.0, 0, 1.22), fh=(2.75, 2.2), lens=20, az=(-15, -6), el=(-5, -3), roll=(6, 1)),
    dict(n="k2", set="gold", a=c["missing"], b=c["turned"] - 15, cards=[gold("kid", O, gloss=0.35)], look=(-0.40, 0, 1.17), look1=(-0.41, 0, 1.14), fh=(1.15, 0.90), lens=28, az=(12, 5), el=(4, 1), roll=(-6, -1), burst=[(b.wilt, (-0.12, -0.05, 1.18), "wood")]),
    # ---- the spell
    dict(n="f1", set="field", a=c["turned"] - 15, b=c["heroes"], cards=[card("field", "cap", ROW["cap"], gloss=0.3)], look=(-0.68, 0, 1.55), look1=(-0.68, 0, 1.60), fh=(1.4, 0.92), lens=26, az=(-12, 3), el=(-7, -3), roll=(-8, -2), snap=[(b.turn + 7, 1.10, 5)], shake=[(b.turn + 7, 0.012)]),
    dict(n="f2", set="field", a=c["heroes"], b=c["optout"], cards=[card("field", k, v, gloss=0.3) for k, v in ROW.items()], pivot=(0, 0), look=(0.02, 0, 1.32), look1=(0.02, 0, 1.40), fh=(4.3, 3.3), lens=16, az=(15, 4), el=(-12, -9), roll=(8, 1), shake=[(b.evil, 0.014)], burst=[(b.evil, (0.0, -0.6, 0.05), "ash")]),
    dict(n="f3", set="field", a=c["optout"], b=c["fixed"] - 3, cards=[card("field", k, v, gloss=0.3) for k, v in ROW.items()], pivot=(0, 0), look=(-0.30, 0, 1.42), path=[(c["optout"], (-0.55, 0, 1.45)), (c["fixed"] - 4, (0.45, 0, 1.45))], fh=(2.7, 2.35), lens=20, az=(-17, 6), el=(-5, -3), roll=(-6, 3), ease="io", burst=[(b.soft, (-0.7, -0.5, 0.05), "gold"), (b.soft + 6, (0.6, -0.5, 0.05), "gold")]),
    dict(n="f4", set="field", a=c["fixed"] - 3, b=c["opted"] - 4, cards=[card("field", "thor", ROW["thor"], gloss=0.3), card("field", "dd", ROW["dd"], gloss=0.3)], pivot=(0, 0), look=(0.14, -0.1, 1.50), look1=(0.10, -0.1, 1.52), fh=(1.95, 1.55), lens=24, az=(11, 3), el=(5, 0), roll=(5, 0)),
    dict(n="f5", set="field", a=c["opted"] - 4, b=c["app"], cards=[card("field", "tony", OPTOUT, gloss=G)], look=(3.22, -0.4, 1.36), look1=(3.22, -0.4, 1.44), fh=(2.9, 1.75), lens=20, az=(-14, -3), el=(-8, -4), roll=(7, 0), burst=[(b.split, (2.88, -0.5, 1.60), "gold")]),
    # ---- the app
    dict(n="r1", set="hotel", a=c["app"], b=c["san"] - 6, cards=[card("roof", "tony", EDGE, gloss=G)], look=(0.16, 2.45, 1.44), look1=(0.22, 2.45, 1.32), fh=(1.95, 1.65), lens=22, az=(-15, -4), el=(1, 8), roll=(6, -1), ease="io"),
    dict(n="r2", set="hotel", a=c["san"] - 6, b=c["abs"], cards=[], path=lambda f: (2.0, 58.0 + 0.9 * (f - c["san"]), -9.0 - 0.10 * (f - c["san"])), look=(0, 60, -10), fh=(74, 58), lens=20, az=(-13, 6), el=(20, 13), roll=(-7, 2), ease="io", fstop=16),
    # ---- grandpa
    dict(n="p1", set="noon", a=c["abs"], b=c["your"], cards=[noon("gran", GRAN, gloss=0.1)], **OUTSIDE, look=(4.15, 5.35, 0.96), look1=(4.15, 5.30, 1.02), fh=(1.75, 1.30), lens=26, az=(-14, -5), el=(5, 1), roll=(6, 1)),
    dict(n="p2", set="noon", a=c["your"], b=c["abs_"] - 3, cards=[noon("gran", GRAN, gloss=0.1)], **OUTSIDE, look=(4.15, 5.35, 0.86), look1=(4.15, 5.35, 0.92), fh=(2.15, 1.72), lens=20, az=(13, 5), el=(-8, -5), roll=(-7, -1), snap=[(b.abs, 1.10, 5)], shake=[(b.abs, 0.014)], burst=[(b.abs, (3.95, 5.35, 0.75), "gold")]),
    dict(n="p3", set="noon", a=c["abs_"] - 3, b=c["daredevil"], cards=[noon("gran", GRAN, gloss=0.1), noon("lupe2", LUPE, gloss=0.1)], **OUTSIDE, look=(4.1, 5.85, 0.72), look1=(4.1, 5.82, 0.76), fh=(3.6, 3.0), lens=18, az=(-11, -4), el=(-4, -2), roll=(6, 1), burst=[(b.drop + 6, (3.8, 6.5, -0.36), "puff")]),
    # ---- Daredevil
    dict(n="d1", set="hotel", a=c["daredevil"], b=c["stop"] - 6, cards=[card("roof", "falls", drops, gloss=0.2), card("roof", "bored", (0.62, 0.0, 0.0), gloss=G)], shutter=FIGHT, pivot=(0, 0), look=(-0.55, 0.3, 2.5), path=[(c["daredevil"], (-0.62, 0.3, 2.55)), (b.floor, (0.0, 0, 1.36)), (c["stop"], (0.0, 0, 1.34))], fh=(4.6, 3.0), lens=16, az=(-14, -5), el=(-14, -8), roll=(8, 0), ease="io", shake=[(b.floor, 0.018)], burst=[(b.floor, (-0.58, -0.25, 0.03), "gravel")]),
    dict(n="d2", set="hotel", a=c["stop"] - 6, b=c["gives"] - 3, cards=[card("roof", "duel", DUEL, gloss=0.35)], shutter=FIGHT, look=(0, 0, 1.36), path=[(c["stop"] - 6, (-0.10, 0, 1.36)), (b.catch, (0.02, 0, 1.40)), (c["gives"], (0.02, 0, 1.42))], fh=(2.9, 2.75), zoom=[(c["stop"] - 6, 1), (b.catch - 1, 1), (b.catch + 6, 0.80), (c["gives"], 0.76)], lens=19, az=(9, -7), el=(-6, -4), roll=(5, -2), ease="lin", shake=[(b.catch, 0.014)], burst=[(b.catch, (0.10, -0.10, 1.42), "spark")]),
    dict(n="d3", set="hotel", a=c["gives"] - 3, b=c["sightw"] + 6, cards=[card("roof", "duel", DUEL, gloss=0.35)], lamps="duel", look=(-0.12, 0, 1.58), look1=(-0.16, 0, 1.60), fh=(1.75, 1.25), lens=26, az=(-11, -3), el=(-4, -1), roll=(-6, 0), snap=[(b.touch, 1.07, 4)], burst=[(b.touch, (-0.22, -0.08, 1.74), "bolt")]),
    dict(n="d4", set="hotel", a=c["sightw"] + 6, b=c["trial"] + 5, cards=[card("roof", "sees", (-0.5, 0.0, 0.0), gloss=0.2)], look=(-0.5, 0, 1.58), look1=(-0.5, 0, 1.60), fh=(1.18, 0.90), lens=24, az=(9, 3), el=(-6, -2), roll=(6, 1)),
    dict(n="d5", set="hotel", a=c["trial"] + 5, b=c["trialw"] - 3, cards=[card("roof", "watch", (0.5, 0.0, 0.0), gloss=G)], look=(0.52, 0, 1.48), look1=(0.54, 0, 1.52), fh=(1.75, 1.35), lens=24, az=(-12, -4), el=(-7, -3), roll=(-6, -1)),
    dict(n="d6", set="hotel", a=c["trialw"] - 3, b=c["too"] - 1, cards=[card("roof", "duel", DUEL, gloss=0.35)], look=(0, 0, 1.34), look1=(-0.04, 0, 1.36), fh=(2.9, 2.6), lens=20, az=(10, 5), el=(-5, -3), roll=(5, 0)),
    dict(n="p4", set="gold", a=c["too"] - 1, b=c["pepper"] + 3, cards=[gold("gran2", GRAN, gloss=0.1)], **OUTSIDE, look=(4.15, 5.35, 0.84), look1=(4.15, 5.35, 0.90), fh=(2.1, 1.75), lens=20, az=(-10, -4), el=(-7, -5), roll=(7, 2), shake=[(b.belly, 0.016)], burst=[(b.belly, (3.95, 5.35, 0.55), "puff")]),
    # ---- Pepper and the nice one
    dict(n="l1", set="works", a=c["pepper"] + 3, b=b.eyes - 6, cards=[card("works", "pepper", PEP, gloss=0.1)], look=(-2.53, 0, 1.20), look1=(-2.48, 0, 1.24), fh=(2.9, 2.15), lens=18, az=(17, -4), el=(-8, -4), roll=(-7, 2), ease="io", shake=[(b.lever + 5, 0.016)], burst=[(b.lever + 5, (-2.03, -0.12, 0.95), "spark")]),
    dict(n="l2", set="works", a=b.eyes - 6, b=c["nicet"] + 6, cards=[card("works", "nice", NICE, gloss=G)], lamps="nice", look=(0.72, 0.62, 1.36), look1=(0.72, 0.62, 1.60), fh=(2.5, 1.62), lens=20, az=(-13, -3), el=(-9, -4), roll=(6, 0), shake=[(b.eyes, 0.008)]),
    dict(n="l3", set="works", a=c["nicet"] + 6, b=c["usb"], cards=[card("works", "pepper", PEP, gloss=0.1)], look=(-2.73, 0.05, 1.48), look1=(-2.73, 0.05, 1.50), fh=(1.35, 1.0), lens=28, az=(12, 4), el=(-3, -1), roll=(-5, 0)),
    dict(n="l4", set="works", a=c["usb"], b=c["deletes"] + 10, cards=[card("works", "chrome", comes, gloss=G), card("works", "nice", NICE, gloss=G)], pivot=(0.2, 0.55), look=(0.10, 0.55, 1.36), look1=(0.20, 0.55, 1.44), fh=(3.1, 2.35), lens=20, az=(-15, -5), el=(-5, -3), roll=(5, 0)),
    dict(n="l5", set="works", a=c["deletes"] + 10, b=c["usbw"] - 4, cards=[card("works", "chrome", comes, gloss=G), card("works", "nice", NICE, gloss=G)], pivot=(0.2, 0.55), look=(-0.18, 0.55, 1.60), look1=(-0.20, 0.55, 1.62), fh=(1.45, 1.10), lens=28, az=(8, 2), el=(-3, -1), roll=(-6, -1)),
    dict(n="l6", set="works", a=c["usbw"] - 4, b=c["stick"] - 2, cards=[card("works", "usb", (0.5, 0.3, 1.0), gloss=G)], look=(0.5, 0.3, 1.42), look1=(0.5, 0.3, 1.43), fh=(0.92, 0.72), lens=30, az=(-9, 2), el=(5, 2), roll=(-6, 1), shake=[(b.plug, 0.012)], burst=[(b.plug, (0.52, 0.22, 1.42), "spark")]),
    dict(n="l7", set="works", a=c["stick"] - 2, b=c["doomsday"] + 4, cards=[card("works", "nice", NICE, gloss=G), card("works", "chrome", comes, gloss=G)], lamps="nice", pivot=(0.6, 0.6), look=(0.62, 0.62, 1.52), look1=(0.62, 0.62, 1.40), fh=(1.7, 2.05), lens=22, az=(11, 3), el=(-6, -4), roll=(6, 0), burst=[(b.slump + 4, (0.72, 0.4, 0.15), "puff")]),
    # ---- the end of Doomsday
    dict(n="e1", set="night", a=c["doomsday"] + 4, b=c["guy"], cards=[card("night", "two", O, gloss=0.1)], look=(0, 0, 1.46), look1=(0, 0, 1.52), fh=(2.35, 1.75), lens=20, az=(13, 4), el=(-5, -3), roll=(-6, 0)),
    dict(n="e2", set="night", a=c["guy"], b=c["doom"] - 2, cards=[card("night", "two", O, gloss=0.1), card("night", "tony", LAMP, gloss=G)], lamps="tony", turn=0, look=(-2.85, 4.7, 0.94), look1=(-2.95, 4.7, 1.04), fh=(4.3, 2.5), lens=(38, 44), az=(29, 27), el=(2, 0), roll=(5, 0), ease="io", fstop=1.8),
    dict(n="e3", set="night", a=c["doom"] - 2, b=c["wrong"] + 1, cards=[card("night", "two", O, gloss=0.1)], look=(-0.12, 0, 1.50), look1=(-0.18, 0, 1.54), fh=(1.85, 1.45), lens=22, az=(-15, -6), el=(-4, -2), roll=(6, 0)),
    dict(n="e4", set="night", a=c["wrong"] + 1, b=c["because"] + 14, cards=[card("night", "two", O, gloss=0.1)], look=(0.42, 0, 1.64), look1=(0.40, 0, 1.68), fh=(1.45, 1.0), lens=26, az=(-9, 2), el=(-6, -2), roll=(-6, 0), snap=[(b.jaw, 1.08, 4)], burst=[(b.jaw, (0.36, -0.16, 1.62), "gold")]),
    dict(n="e5", set="night", a=c["because"] + 14, b=c["pressed"] + 3, cards=[card("night", "two", O, gloss=0.1)], path=lambda f: (0.40 - 0.02 * smooth((f - c["because"] - 14) / 14), 0, 1.60 - 0.42 * smooth((f - c["because"] - 14) / 14)), look=(0.4, 0, 1.6), fh=(1.0, 0.86), lens=28, az=(4, 8), el=(-1, 9), roll=(2, 6), ease="io"),
    dict(n="e6", set="night", a=c["pressed"] + 3, b=N, cards=[card("night", "thumb", (0, 0, 1.0), gloss=0.1)], lamps="thumb", look=(0, 0, 1.42), look1=(0, 0, 1.44), fh=(1.14, 0.98), lens=30, az=(-5, 10), el=(4, 7), roll=(-4, 8), ease="io", fstop=1.8, shake=[(b.press + 2, 0.010)], burst=[(b.press + 2, (0.02, -0.06, 1.40), "gold")]),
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
OUTJ = os.path.join(DATA, "superiorironman.rock.json")
_j = json.dumps(dict(cd=cd, ck=ck, b=B, u=U, cuts={s["n"]: [s["a"], s["b"]] for s in SHOTS}))
if not os.path.exists(OUTJ) or open(OUTJ).read() != _j:
    open(OUTJ, "w").write(_j)

if __name__ == "__main__":
    L = sorted(s["b"] - s["a"] for s in SHOTS)
    print(len(SHOTS), "shots; median", L[len(L) // 2] / 30, "s; longest", L[-1] / 30, "s;", sum((s["b"] - s["a"]) * len(s["cards"]) for s in SHOTS), "card frames")
    for s in SHOTS:
        [cam_at(s, f) for f in range(s["a"] - 1, s["b"] + 2)]
        w = [window(s, k) for k in s["cards"]]
        print(s["n"], s["set"], s["a"], s["b"], s["b"] - s["a"], [k["part"] + ("" if q else " NOT SEEN") for k, q in zip(s["cards"], w)])
