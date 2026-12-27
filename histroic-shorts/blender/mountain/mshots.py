# The mountain Short ("Superman, Thor or Hulk: Who Drops the Mountain First?"), December 27, 2026: the whole film's shot list, on the
# owner's recording (script/mountain-vo.mp3). Same tools as the Spider-Man film, told which shots to use by SHOTS=mshots:
#   SHOTS=mshots python scripts/spider_cut_takes.py       SHOTS=mshots blender ... -P blender/spider/cut.py -- <set> <root> 50 16 4
# Every frame number comes from a cue. Where the rock is on every frame is worked out HERE, once, and written to src/data/mountain.rock.json:
# the cards' hands and the rock read the same numbers, so a hand is on the rock on every frame.
import json
import os

import shotlist
from shotlist import *  # noqa: F401,F403  (the camera, the window a card is drawn in)
from shotlist import U, smooth

FILM, SETMOD = "mountain", "mset"
HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "..", "src", "data")
T = json.load(open(os.path.join(DATA, "mountain.timeline.json"), encoding="utf-8"))
C = T["cues"]
OUT = N = C["out"]
c = C
LAND = c["five"] + 15  # outside: it comes down on them
IN = LAND + 2  # inside
B = dict(  # the beats the cards and the set act on
    land=LAND, inn=IN, post=IN + 4, slip=c["lets"], ram=c["shield"] - 2, wedge=c["under"] + 1, shoots=c["shoots"], share=c["share"], tons=c["tons"], press=c["stuck"], pressend=c["webs"],
    hangs=c["hangs"], web=[c["cracks"], c["cracks"] + 7, c["cracks"] + 13], stretch=c["stretch"], snap=c["down"], thor=c["thor"], reach=c["swing"] + 8, back=c["without"], go=c["letsgo"], step=c["letsgo"] + 12,
    hit=c["swings"] + 8, two=c["two"], split=c["two"] - 9, r1=c["halves"] + 9, l1=c["hulkhalf"] + 8, day=c["day"], dark=c["dark"], sun=c["sun"], out=c["black"], poke=c["annoy"] + 14, grow=c["stronger"] + 3,
    war=c["comic"], sink=c["billion"], reed=c["insult"], ins=c["insulting"], heave=c["insulting"] + 32, think=c["think"], drop=c["drops"] + 4, floor=c["drops"] + 18, end=c["end"], still=c["still"], sky=c["still"] + 18, last=N)
b = type("B", (), B)


def keyed(ks, f):
    for (a, v, *_), (e, w, *how) in zip(ks, ks[1:]):
        if f <= e:
            t = max(0.0, (f - a) / max(1e-6, e - a))
            return v + (w - v) * (t * t if how == ["in"] else 1 - (1 - t) ** 3 if how == ["out"] else t if how == ["lin"] else smooth(t))
    return ks[-1][1]


def fall(f, z, d, low):
    """The rock gives way on frame f: from z it comes down `d` with a knock and is stopped (low: how much further the knock goes)."""
    return [(f, z), (f + 4, z - d - low, "in"), (f + 12, z - d)]


BOTH = [(0, 3.3), (IN, 3.3), (b.post, 2.98, "in"), (b.post + 9, 3.08), (b.slip, 3.08), (b.slip + 5, 2.95, "in"), (b.slip + 13, 3.0), *fall(b.shoots, 3.0, 0.08, 0.05), *fall(b.share, 2.92, 0.06, 0.06), (b.stretch, 2.86)]
LEFT = BOTH + [(b.snap - 1, 2.79), (b.snap + 4, 2.62, "in"), (b.snap + 13, 2.72), (b.reach, 2.72), (b.reach + 9, 2.66), (b.back - 2, 2.65), (b.back + 5, 2.72), (b.go, 2.72), (b.go + 7, 2.66), (b.hit, 2.68), (b.hit + 2, 2.82, "out"), (b.hit + 10, 2.76), (b.split, 2.76)]
RIGHT = BOTH + [(b.snap - 1, 2.84), (b.snap + 4, 2.62, "in"), (b.snap + 13, 2.72), (b.go, 2.72), (b.go + 7, 2.67), (b.hit, 2.68), (b.hit + 2, 2.82, "out"), (b.hit + 10, 2.76), (b.split, 2.76)]
HALF_L = [(b.split, 3.3), (b.l1 - 8, 3.3), (b.l1, 2.68, "in"), (b.l1 + 14, 2.86), (b.poke, 2.86), (b.poke + 3, 2.82), (b.grow, 2.8), (b.grow + 8, 3.5, "out"), (b.grow + 16, 3.42), (b.war, 3.42)]
HALF_R = [(b.split, 3.3), (b.r1 - 9, 3.3), (b.r1, 2.68, "in"), (b.r1 + 14, 2.84), (b.dark, 2.84), (b.sun, 2.8), (b.out, 2.76), (b.out + 6, 2.7), (b.war, 2.7)]
WAR = [(b.war, 3.12), (b.sink - 1, 3.1), (b.sink + 6, 2.88, "in"), (b.sink + 18, 2.92), (b.ins, 2.9), (b.heave, 2.84), (b.heave + 8, 3.5, "out"), (b.heave + 15, 3.4), (b.think, 3.4)]


def rock(f):
    """(underside of the left half, of the right half, how far each has gone aside), in card units above the floor (aside: metres)."""
    crack = keyed([(0, 0), (b.pressend, 0), (b.hangs, 0.045, "out"), (b.web[0], 0.05), (b.web[2] + 5, 0.022), (b.stretch, 0.024), (b.snap - 2, 0.095), (b.snap + 5, 0.01, "in"), (b.hit, 0.01), (b.hit + 8, 0.10, "out")], f)
    if f < b.split:
        return keyed(LEFT, f), keyed(RIGHT, f), crack
    if f < b.war:
        return keyed(HALF_L, f), keyed(HALF_R, f), 0.34
    if f < b.think:
        z = keyed(WAR, f)
        return z, z, 0.0
    tremble = 0.012 * math.sin(f * 2.1) * smooth((f - b.think) / 20)
    return 3.42, keyed([(b.think, 2.72), (b.think + 15, 2.70), (b.think + 18, 2.55, "in"), (b.think + 26, 2.62), (b.drop, 2.58), (b.drop + 4, 2.52), (b.floor, 0.0, "in"), (b.floor + 3, 0.05, "out"), (b.floor + 6, 0.0, "in"), (N, 0.0)], f) + (tremble if f < b.drop else 0.0), 0.34


aside = lambda f: 0.22 * smooth((f - b.drop - 4) / 10)  # ... and the right half goes further aside as it falls: past the Hulk's hand (metres)


TOP0 = 7.0  # how high it hangs when the film opens, and when it ends


def peak(f):
    """Outside: the whole mountain. (how high its underside is over the ground, how far each half has gone aside, how far each leans: metres, degrees)"""
    if f <= LAND + 2:
        return TOP0 - (TOP0 - 1.86) * min(1.0, f / LAND) ** 1.5, 0.0, 0.0
    if f < c["day"]:
        t = smooth((f - b.two + 3) / 26)
        return -0.5, 1.25 * t, 7.0 * t
    if f < c["dark"]:
        return SKYZ + HOLDZ, 0.0, 0.0
    return 4.3 + (TOP0 - 4.3) * keyed([(b.sky, 0), (N - 2, 1)], f), 0.0, 0.0


SKYZ, HOLDZ = 70.0, 1.90  # Superman in the sky, and the mountain on his hand
machine = lambda f: keyed([(b.press, 2.16), (b.press + 6, 2.12), (c["webs"] - 24, 2.14), (c["webs"] - 12, 2.5, "out"), (c["webs"], 2.56)], f)  # what lay on him before, in units

P = dict(hulk=(0.0, 0.75), thor=(-1.36, 0.7), super=(1.36, 0.7), cap=(-0.62, -0.05), spidey=(0.66, -0.05))
STONE = dict(cap=0.10, spidey=0.14)  # metres: what the two short ones stand on
STUMP = (-1.70, 0.02, 1.25)  # the prop that broke: where, and how high what is left of it stands
CF = (-1.10, -0.12)  # Captain America at the stump
CO_ = (-1.25, -1.5)  # ... and out in front, with nothing to do
TS_ = (-0.42, -1.15)  # Thor, out in front, for his swing
HL, HR = (-0.78, 0.5), (1.04, 0.52)  # a half each
SP_ = (0.12, -1.35)  # Spider-Man, who annoys the Hulk
SD = (0.86, -1.5)  # where Superman ends up
G = dict(hulk=(0.0, 0.5), thor=(-1.5, 0.15), super=(1.45, 0.2), cap=(-0.72, -0.35), spidey=(0.78, -0.4))  # outside


def card(take, who, **k):
    at = k.pop("at", P.get(who))
    return dict(take=take, part=who, at=at, z=k.pop("z", STONE.get(who, 0.0) if take == "mhold" else 0.0), **k)


hold = lambda *who: [card("mhold", w) for w in who]
cap = lambda **k: card("mcap", "cap", at=CO_, **k)
half = lambda *who: [card("mhalf", w, at=dict(hulk=HL, super=HR)[w]) for w in who]
war = lambda *who: [card("mwar", w, at=dict(hulk=(0.0, 0.5), reed=(-1.18, -0.02), cap=(1.12, 1.7), spidey=(-0.95, 2.0))[w]) for w in who]
glide = lambda a, e, d: (lambda f: tuple(v * smooth((f - a) / (e - a)) for v in d))
dive = lambda f: (-0.18 * smooth((f - b.drop) / 10), -2.02 * smooth((f - b.drop + 1) / 10))
TUB = (-0.78, -1.75)  # an iron ore tub on the floor: what the shield rings on
ricochet = [(b.shoots, (-1.70, -0.05, 1.53)), (b.shoots + 9, (1.15, -1.2, 1.98)), (b.shoots + 16, (TUB[0] + 0.06, TUB[1], 0.62)), (b.shoots + 25, (0.35, -1.75, 0.02 + 0.28)), (b.shoots + 30, (0.62, -1.8, 0.5)), (b.shoots + 36, (0.84, -1.85, 0.28)), (c["share"] + 4, (0.95, -1.9, 0.10))]
HM = (-0.96, 0.42)  # the hammer on the floor beside Thor

SHOTS = [
    # ---- the hook: a mountain comes down on five men; and the first of them lets go
    dict(n="h1", set="out", a=0, b=20, cards=[card("mout", w, at=G[w]) for w in ("hulk", "thor", "super", "cap", "spidey")], look=(0, 0, 5.4), look1=(0, 0, 3.0), fh=(24, 12), lens=22, az=(-9, -5), el=(-11, -10), roll=(-3, -1), ease="lin", hand=0.001),
    dict(n="h2", set="out", a=20, b=IN, cards=[card("mout", w, at=G[w]) for w in ("hulk", "thor", "super", "cap", "spidey")], look=(0, 0, 2.0), look1=(0, 0, 1.6), fh=(7.4, 5.7), lens=20, az=(9, 3), el=(-12, -9), roll=(5, 1), shake=[(LAND, 0.05)], burst=[(LAND, (-1.6, -0.6, 1.9), "gravel"), (LAND, (1.5, -0.6, 1.9), "gravel")]),
    dict(n="h3", set="mine", a=IN, b=c["cap"] + 11, cards=hold("hulk", "thor", "super", "cap", "spidey"), look=(0.0, 0.3, 1.4), look1=(-0.12, 0.3, 1.3), fh=(5.6, 4.6), lens=20, az=(-10, -4), el=(-7, -5), roll=(-4, 0), shake=[(b.post, 0.035)], burst=[(b.post, (-1.5, -0.3, 1.8), "wood"), (b.post, (0.9, -0.3, 1.75), "chunk")]),
    dict(n="h4", set="mine", a=c["cap"] + 11, b=b.ram, cards=hold("hulk", "thor", "cap"), look=(-0.6, -0.05, 1.5), path=[(c["cap"] + 11, (-0.6, -0.05, 1.46)), (b.slip, (-0.6, -0.05, 1.42)), (b.slip + 11, (-0.52, -0.05, 1.04)), (b.ram, (-0.5, -0.05, 1.02))], fh=(1.5, 1.75), lens=26, az=(-15, -4), el=(-7, -2), roll=(5, 0), ease="io", shake=[(b.slip + 4, 0.02)], burst=[(b.slip + 4, (-0.9, 0.0, 1.75), "gravel")]),
    # ---- the shield
    dict(n="s1", set="mine", a=b.ram, b=b.wedge + 3, cards=[card("mcap", "cap", at=CF, z=0.0)], look=(-1.28, -0.1, 1.02), look1=(-1.42, -0.1, 1.24), fh=(2.6, 2.2), lens=22, az=(16, 8), el=(-8, -10), roll=(-6, -1), shake=[(b.wedge, 0.025)], burst=[(b.wedge, (-1.62, -0.2, 1.75), "gravel")]),
    dict(n="s2", set="mine", a=b.wedge + 3, b=c["soap"], cards=[card("mcap", "cap", at=CF, z=0.0)], look=(-1.46, -0.1, 1.32), look1=(-1.44, -0.1, 1.36), fh=(1.85, 1.6), lens=26, az=(-13, -4), el=(-5, -3), roll=(4, 0)),
    dict(n="s3", set="mine", a=c["soap"], b=b.shoots + 9, cards=[card("mcap", "cap", at=CF, z=0.0)], look=(-1.63, -0.1, 1.5), path=[(c["soap"], (-1.66, -0.1, 1.5)), (b.shoots - 1, (-1.58, -0.1, 1.48)), (b.shoots + 9, (-0.98, -0.1, 1.3))], fh=(1.3, 2.3), lens=22, az=(10, 3), el=(-4, -6), roll=(-5, 2), ease="in_", shake=[(b.shoots, 0.03)], burst=[(b.shoots, (-1.62, -0.2, 1.5), "spark")]),
    dict(n="s4", set="mine", a=b.shoots + 9, b=c["share"], cards=[card("mcap", "cap", at=CF, z=0.0), *hold("super", "spidey")], look=(0.3, -1.2, 1.3), path=[(b.shoots + 9, (0.62, -0.8, 1.4)), (b.shoots + 16, (0.1, -0.9, 1.15)), (b.shoots + 25, (0.3, -1.0, 1.0)), (c["share"], (0.62, -1.1, 0.9))], fh=(3.7, 3.1), lens=20, az=(-6, 4), el=(3, 7), roll=(6, -2), ease="lin", shake=[(b.shoots + 10, 0.015), (b.shoots + 25, 0.012)], burst=[(b.shoots + 9, (1.15, -1.25, 1.98), "spark"), (b.shoots + 16, (TUB[0] + 0.06, TUB[1] - 0.05, 0.36), "spark")]),
    # ---- four are left with his share
    dict(n="r1", set="mine", a=c["share"], b=c["share"] + 34, cards=hold("hulk", "thor", "super", "spidey"), look=(-0.02, 0.3, 1.3), look1=(0.0, 0.3, 1.2), fh=(5.6, 4.8), lens=20, az=(12, 5), el=(-6, -4), roll=(-4, 0), shake=[(b.share + 4, 0.03)], burst=[(b.share + 4, (0.4, -0.3, 1.7), "gravel"), (b.share + 4, (-0.9, -0.3, 1.7), "gravel")]),
    dict(n="r2", set="mine", a=c["share"] + 34, b=c["share"] + 52, cards=hold("hulk", "thor"), look=(-0.9, 0.7, 1.24), look1=(-0.94, 0.7, 1.3), fh=(3.3, 3.0), lens=26, az=(-10, -4), el=(-4, -2), roll=(5, 1)),
    dict(n="r3", set="mine", a=c["share"] + 52, b=c["tons"], cards=[cap(), *hold("hulk", "thor", "super")], look=(-1.02, -1.0, 1.42), look1=(-1.1, -1.0, 1.5), fh=(2.0, 1.5), lens=20, az=(16, 9), el=(-3, -1), roll=(-5, 0)),
    # ---- Spider-Man: he has been here before
    dict(n="p1", set="mine", a=c["tons"], b=c["stuck"], cards=hold("spidey", "super"), look=(0.68, -0.05, 1.2), look1=(0.66, -0.05, 1.44), fh=(1.9, 1.2), lens=24, az=(-14, -5), el=(-9, -5), roll=(-6, -1)),
    dict(n="p2", set="press", a=c["stuck"], b=c["stuck"] + 27, cards=[card("mpress", "spidey", at=(0, 0))], look=(0.0, 0, 1.35), look1=(0.0, 0, 1.05), fh=(4.4, 2.6), lens=18, az=(17, 8), el=(5, -2), roll=(7, 1), burst=[(c["stuck"] + 5, (0.8, -0.6, 1.9), "spark")]),
    dict(n="p3", set="press", a=c["stuck"] + 27, b=c["webs"], cards=[card("mpress", "spidey", at=(0, 0))], look=(0.0, 0, 0.9), look1=(0.0, 0, 1.2), fh=(1.55, 1.75), lens=22, az=(-14, -6), el=(-8, -11), roll=(-6, 0), shake=[(c["webs"] - 22, 0.03)], burst=[(c["webs"] - 22, (-0.7, -0.4, 1.4), "spark"), (c["webs"] - 20, (0.5, -0.4, 0.05), "water")]),
    # ---- the webs
    dict(n="w1", set="mine", a=c["webs"], b=c["webs"] + 34, cards=hold("spidey", "super", "hulk"), look=(0.42, 0.0, 1.45), look1=(0.4, 0.0, 1.42), fh=(2.6, 1.95), lens=20, az=(-8, -15), el=(-12, -8), roll=(6, 0), shake=[(b.hangs, 0.02)], burst=[(b.hangs, (0.15, -0.4, 1.72), "gravel")]),
    dict(n="w2", set="mine", a=c["webs"] + 34, b=c["stretch"], cards=hold("spidey", "hulk"), look=(0.4, -0.1, 1.5), look1=(0.34, -0.1, 1.6), fh=(1.7, 1.45), lens=18, az=(-20, -11), el=(-17, -20), roll=(-7, -2), shake=[(b.web[0], 0.01), (b.web[1], 0.01), (b.web[2], 0.01)]),
    dict(n="w3", set="mine", a=c["stretch"], b=c["stretch"] + 27, cards=[], look=(0.14, -0.25, 1.72), look1=(0.13, -0.25, 1.70), fh=(0.95, 0.62), lens=24, az=(12, 5), el=(-24, -20), roll=(8, 2)),
    dict(n="w4", set="mine", a=c["stretch"] + 27, b=b.snap - 1, cards=hold("spidey"), look=(0.64, -0.05, 1.5), fh=(1.15, 0.82), lens=26, az=(-12, -5), el=(-4, -2), roll=(-6, -1)),
    dict(n="w5", set="mine", a=b.snap - 1, b=c["thor"], cards=hold("hulk", "thor", "super", "spidey"), look=(0.0, 0.3, 1.35), look1=(0.0, 0.3, 1.15), fh=(5.0, 4.6), lens=18, az=(-9, -3), el=(-8, -5), roll=(5, -1), snap=[(b.snap, 1.12, 4)], shake=[(b.snap + 4, 0.05)], burst=[(b.snap + 1, (0.15, -0.4, 1.7), "gravel"), (b.snap + 4, (-1.1, -0.2, 1.6), "gravel"), (b.snap + 4, (1.2, -0.2, 1.6), "gravel")]),
    # ---- Thor has an idea
    dict(n="t1", set="mine", a=c["thor"], b=c["smash"] + 1, cards=hold("thor", "hulk"), look=(-1.32, 0.7, 1.35), look1=(-1.32, 0.7, 1.33), fh=(1.45, 1.05), lens=28, az=(13, 5), el=(-4, -2), roll=(-5, 0)),
    dict(n="t2", set="mine", a=c["smash"] + 1, b=c["swing"], cards=hold("thor"), look=(HM[0] - 0.12, HM[1], 0.42), look1=(HM[0] - 0.1, HM[1], 0.62), fh=(1.0, 1.55), lens=18, az=(-20, -10), el=(-2, -10), roll=(6, 1), shake=[(c["smash"] + 10, 0.008), (c["smash"] + 24, 0.016)], burst=[(c["smash"] + 10, (HM[0], HM[1] - 0.1, 0.02), "puff"), (c["smash"] + 24, (HM[0], HM[1] - 0.1, 0.02), "puff")]),
    dict(n="t3", set="mine", a=c["swing"], b=c["swing"] + 28, cards=hold("thor", "hulk", "super", "spidey"), look=(-0.86, 0.5, 1.25), look1=(-0.92, 0.5, 1.1), fh=(2.9, 2.3), lens=20, az=(10, 3), el=(-6, -4), roll=(4, 0), burst=[(b.reach + 8, (-1.3, -0.3, 1.6), "gravel")]),
    dict(n="t4", set="mine", a=c["swing"] + 28, b=c["split"], cards=hold("thor", "hulk", "super"), look=(-1.0, 0.7, 1.24), look1=(-1.06, 0.7, 1.2), fh=(3.0, 2.5), lens=24, az=(-13, -5), el=(-5, -3), roll=(-5, 0), shake=[(b.back + 3, 0.015), (b.back + 24, 0.01)], burst=[(b.back + 24, (HM[0], HM[1] - 0.1, 0.02), "puff")]),
    # ---- he lets go, and it is two mountains
    dict(n="x1", set="mine", a=c["split"], b=b.step, cards=[dict(hold("thor")[0], mv=glide(b.go + 3, b.step + 2, (0.62, -1.7))), *hold("hulk", "super")], look=(-1.0, 0.5, 1.35), look1=(-0.7, 0.0, 1.25), fh=(2.2, 2.7), lens=20, az=(9, 3), el=(-7, -8), roll=(5, 0), shake=[(b.go + 5, 0.02)], burst=[(b.go + 5, (-1.1, -0.2, 1.6), "gravel")]),
    dict(n="x2", set="mine", a=b.step, b=b.split, cards=[card("mthor", "thor", at=TS_), *hold("hulk", "super", "spidey")], look=(-0.3, -1.3, 1.2), path=[(b.step, (-0.4, -1.3, 1.05)), (b.hit - 6, (-0.4, -1.3, 1.1)), (b.hit, (-0.15, -1.3, 1.5)), (b.split, (-0.1, -1.3, 1.55))], fh=(2.7, 2.6), lens=20, az=(-9, 2), el=(-7, -9), roll=(-6, 0), ease="lin", snap=[(b.hit - 1, 1.14, 4)], shake=[(b.hit, 0.06)], burst=[(b.hit, (0.32, -1.2, 2.16), "bolt"), (b.hit, (0.32, -1.0, 2.16), "gravel"), (b.hit + 1, (0.32, -1.2, 2.18), "spark")]),
    dict(n="x3", set="out", a=b.split, b=c["halves"], cards=[], look=(0, 0, 4.2), look1=(0, 0, 5.4), fh=(15, 24), lens=20, az=(-15, -5), el=(-10, -9), roll=(5, 0), ease="io", shake=[(b.two, 0.02)], burst=[(b.two, (0.2, -7.0, 0.6), "boulder"), (b.two + 2, (0.0, -5.0, 5.0), "boulder"), (b.two + 1, (0.0, -4.0, 8.0), "snow")], hand=0.001),
    # ---- one each
    dict(n="v1", set="mine", a=c["halves"], b=c["hulkhalf"], cards=half("super"), look=(1.0, 0.5, 1.45), path=[(c["halves"], (1.0, 0.5, 1.5)), (b.r1 + 3, (1.0, 0.5, 1.2)), (c["hulkhalf"], (1.0, 0.5, 1.4))], fh=(2.7, 1.75), lens=20, az=(14, 5), el=(-10, -6), roll=(-6, 0), shake=[(b.r1, 0.04)], burst=[(b.r1, (1.0, -0.2, 1.62), "gravel"), (b.r1 + 1, (1.0, 0.1, 0.04), "gravel")]),
    dict(n="v2", set="mine", a=c["hulkhalf"], b=c["day"], cards=half("hulk"), look=(-0.78, 0.5, 1.4), path=[(c["hulkhalf"], (-0.78, 0.5, 1.5)), (b.l1 + 3, (-0.78, 0.5, 1.15)), (c["day"], (-0.78, 0.5, 1.35))], fh=(3.0, 2.1), lens=18, az=(-14, -5), el=(-11, -8), roll=(6, 0), shake=[(b.l1, 0.05)], burst=[(b.l1, (-0.8, -0.2, 1.62), "gravel"), (b.l1 + 1, (-0.8, 0.1, 0.04), "gravel")]),
    # ---- any other day: Superman in the sun, with a mountain on one hand
    dict(n="y1", set="out", a=c["day"], b=c["day"] + 27, cards=[card("msky", "super", at=(0, 0), z=SKYZ)], look=(0, 0, SKYZ + 1.0), look1=(0.02, 0, SKYZ + 1.12), fh=(2.3, 1.65), lens=26, az=(-14, -5), el=(2, 5), roll=(-7, -2)),
    dict(n="y2", set="out", a=c["day"] + 27, b=c["dark"], cards=[card("msky", "super", at=(0, 0), z=SKYZ)], look=(0, 0, SKYZ + 1.4), look1=(0, 0, SKYZ + 4.4), fh=(4.5, 27), lens=22, az=(14, 5), el=(-8, -27), roll=(6, 1), ease="io", hand=0.001),
    # ---- but it is dark in here
    dict(n="d1", set="mine", a=c["dark"], b=c["sun"] + 6, cards=half("super"), look=(1.0, 0.5, 1.38), look1=(1.02, 0.5, 1.33), fh=(1.4, 1.02), lens=28, az=(-10, -3), el=(-5, -3), roll=(-5, 0)),
    dict(n="d2", set="mine", a=c["sun"] + 6, b=b.out - 6, cards=half("super", "hulk"), look=(0.9, 0.4, 1.35), look1=(1.15, 0.4, 1.35), fh=(2.9, 2.3), lens=20, az=(12, 5), el=(-7, -4), roll=(5, 0)),
    dict(n="d3", set="mine", a=b.out - 6, b=c["annoy"], cards=half("super"), look=(1.02, 0.5, 1.25), look1=(1.02, 0.5, 1.38), fh=(2.2, 1.35), lens=24, az=(-9, -3), el=(-5, -3), roll=(-4, 0), dim=1),
    # ---- the Hulk, annoyed
    dict(n="a1", set="mine", a=c["annoy"], b=b.grow - 5, cards=[*half("hulk"), card("mpoke", "spidey", at=SP_)], look=(-0.26, -0.4, 1.3), look1=(-0.28, -0.4, 1.34), fh=(3.3, 2.9), lens=28, az=(9, 4), el=(-6, -5), roll=(5, 0), dim=1, shake=[(b.poke, 0.008)]),
    dict(n="a2", set="mine", a=b.grow - 5, b=b.grow + 23, cards=[*half("hulk"), card("mpoke", "spidey", at=SP_)], look=(-0.6, 0.2, 1.35), look1=(-0.36, 0.0, 1.45), fh=(2.8, 3.6), lens=24, az=(-9, 2), el=(-10, -11), roll=(-6, 0), dim=1, ease="io", shake=[(b.grow + 5, 0.04)], burst=[(b.grow + 3, (-0.8, -0.2, 0.05), "gravel"), (b.grow + 5, (-0.6, -0.4, 1.9), "gravel")]),
    dict(n="a3", set="mine", a=b.grow + 23, b=c["comic"], cards=half("hulk"), look=(-0.78, 0.5, 1.6), look1=(-0.78, 0.5, 1.56), fh=(1.6, 1.15), lens=26, az=(12, 5), el=(-7, -4), roll=(5, 1), dim=1),
    # ---- Secret Wars: he did this
    dict(n="c1", set="war", a=c["comic"], b=c["comic"] + 38, cards=war("hulk", "reed", "cap", "spidey"), look=(-0.36, 0.5, 1.35), look1=(-0.3, 0.5, 1.3), fh=(5.2, 4.6), lens=20, az=(-10, -4), el=(-6, -5), roll=(-5, 0)),
    dict(n="c2", set="war", a=c["comic"] + 38, b=c["tonnes"], cards=war("hulk"), look=(0, 0.5, 1.55), look1=(0, 0.5, 1.62), fh=(1.9, 1.35), lens=22, az=(12, 4), el=(-12, -8), roll=(6, 1), shake=[(c["did"], 0.012)], burst=[(c["did"], (0.3, -0.3, 1.85), "gravel")]),
    dict(n="c3", set="range", a=c["tonnes"], b=c["billion"], cards=[card("mwar", "hulk", at=(0.0, 0.0))], look=(0, 0, 1.6), look1=(0, 6, 30), fh=(6.5, 92), lens=24, az=(8, -6), el=(-4, -6), roll=(4, 0), ease="io", hand=0.0008),
    dict(n="c4", set="war", a=c["billion"], b=c["insult"], cards=war("hulk"), look=(0.1, 0.5, 0.95), path=[(c["billion"], (0.05, 0.4, 0.4)), (b.sink + 8, (0.05, 0.4, 0.45)), (c["insult"], (0.0, 0.5, 1.42))], fh=(1.5, 1.7), lens=20, az=(-14, -5), el=(-2, -8), roll=(-5, 0), shake=[(b.sink + 4, 0.04)], burst=[(b.sink + 4, (0.3, 0.1, 0.05), "gravel"), (b.sink + 4, (-0.4, 0.1, 0.05), "gravel")]),
    dict(n="i1", set="war", a=c["insult"], b=c["insulting"], cards=war("reed", "hulk"), look=(-0.95, 0.2, 1.4), look1=(-0.62, 0.2, 1.42), fh=(2.3, 2.9), lens=22, az=(10, 3), el=(-4, -3), roll=(5, 0), ease="io"),
    dict(n="i2", set="war", a=c["insulting"], b=b.heave - 7, cards=war("hulk", "reed"), look=(-0.02, 0.5, 1.40), look1=(-0.02, 0.5, 1.33), fh=(1.3, 0.98), lens=28, az=(-9, -3), el=(-5, -3), roll=(-5, -1)),
    dict(n="i3", set="war", a=b.heave - 7, b=c["think"], cards=war("hulk", "reed"), look=(-0.42, 0.4, 1.3), look1=(-0.36, 0.4, 1.5), fh=(3.6, 3.3), lens=18, az=(10, 4), el=(-9, -9), roll=(5, 0), shake=[(b.heave + 4, 0.04)], burst=[(b.heave + 3, (0.0, -0.1, 0.05), "gravel"), (b.heave + 5, (0.4, -0.3, 2.0), "gravel")]),
    # ---- what I think
    dict(n="k1", set="mine", a=c["think"], b=b.drop - 9, cards=half("super", "hulk"), look=(0.13, 0.5, 1.46), look1=(0.08, 0.5, 1.44), fh=(4.7, 4.0), lens=22, az=(-12, -2), el=(-6, -4), roll=(-5, 1), dim=1, shake=[(b.think + 18, 0.035)], burst=[(b.think + 18, (0.9, -0.1, 1.75), "gravel"), (b.think + 18, (1.5, -0.1, 1.75), "chunk")]),
    dict(n="k2", set="mine", a=b.drop - 9, b=c["end"], cards=[dict(half("super")[0], mv=dive), *half("hulk"), card("mwatch", "thor", at=(-1.75, -1.25)), card("mwatch", "cap", at=(2.2, -0.95))], look=(0.2, 0.0, 1.45), look1=(0.16, -0.4, 1.2), fh=(4.3, 4.5), lens=20, az=(8, 2), el=(-5, -2), roll=(4, 0), ease="io", dim=1, shake=[(b.floor, 0.06)], burst=[(b.floor, (0.7, -0.95, 0.05), "gravel"), (b.floor, (1.6, -0.95, 0.05), "gravel"), (b.floor + 1, (1.2, -0.95, 0.1), "chunk")]),
    dict(n="e1", set="mine", a=c["end"], b=b.sky, cards=[card("mhalf", "super", at=(HR[0] - 0.18, HR[1] - 2.02)), *half("hulk")], look=(0.28, -0.9, 1.25), look1=(0.56, -1.2, 1.4), fh=(3.3, 2.1), lens=24, az=(-13, -5), el=(-4, -3), roll=(-4, 0), dim=1),
    # (the last picture is the first: a mountain over the same men. He has it up there on his own; and then it comes down)
    dict(n="e2", set="out", a=b.sky, b=N, cards=[*[card("mout", w, at=G[w]) for w in ("hulk", "thor", "cap", "spidey")], card("msky", "super", at=(0, 1.2), mv=lambda f: (0, 0, peak(f)[0] - HOLDZ))], look=(0, 0, 3.0), look1=(0, 0, 5.4), fh=(13, 24), lens=22, az=(3, -9), el=(-12, -11), roll=(2, -3), ease="io", hand=0.001),
]


def window(s, c, margin=0.07):
    """... and no more of it than one man with his arms up."""
    w = shotlist.window(s, c, margin)
    if not w:
        return None
    (x0, y0, x1, y1), wide = w
    lo, hi = c.get("box", ((-2.3, -0.35), (2.3, 4.7)) if c["part"] != "reed" else ((-1.6, -0.35), (4.0, 4.0)))
    x0, y0, x1, y1 = max(x0, lo[0]), max(y0, lo[1]), min(x1, hi[0]), min(y1, hi[1])
    return None if x1 - x0 < 0.05 or y1 - y0 < 0.05 else ((x0, y0, x1, y1), wide)


for s in SHOTS:  # (close on the two of them, Thor holds a hand's width further out: their fingertips never touch)
    if s["n"] in ("h4", "r2", "t2", "t3", "t4", "x1"):
        s["cards"] = [dict(k, at=(k["at"][0] - 0.13, k["at"][1])) if k["part"] == "thor" else k for k in s["cards"]]


for s, n in zip(SHOTS, SHOTS[1:]):
    assert s["b"] == n["a"], ("a gap between shots", s["n"], s["b"], n["n"], n["a"])
assert SHOTS[0]["a"] == 0 and SHOTS[-1]["b"] == N
for s in SHOTS:
    assert 10 <= s["b"] - s["a"] <= 60, ("too short or too long", s["n"], s["b"] - s["a"])
    s["cards"] = [dict(k, id=f"{s['n']}-{k['part']}") for k in s["cards"]]

R = [rock(f) for f in range(N + 1)]
OUTJ = os.path.join(DATA, "mountain.rock.json")
_j = json.dumps(dict(b=B, stone={k: round(v / U, 4) for k, v in STONE.items()}, zl=[round(r[0], 4) for r in R], zr=[round(r[1], 4) for r in R], gap=[round(r[2], 4) for r in R], zp=[round(machine(f), 4) for f in range(N + 1)]))
if not os.path.exists(OUTJ) or open(OUTJ).read() != _j:
    open(OUTJ, "w").write(_j)

if __name__ == "__main__":
    L = [s["b"] - s["a"] for s in SHOTS]
    print(len(SHOTS), "shots;", "median", sorted(L)[len(L) // 2] / 30, "s; longest", max(L) / 30, "s;", sum(s["b"] - s["a"] for s in SHOTS for _ in s["cards"]), "card frames")
    print(B)
