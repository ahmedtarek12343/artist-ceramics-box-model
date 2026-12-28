# Thor vs the Sentry ("How Thor Beats the Sentry With One Move"), December 28, 2026: the whole film's shot list, on the owner's recording
# (script/thorsentry-vo.mp3). Same tools as the Spider-Man film:
#   SHOTS=bshots python scripts/spider_cut_takes.py       SHOTS=bshots blender ... -P blender/spider/cut.py -- bridge <root> 50 12 4
# Every frame comes from a cue. Where the two men and the hammer are on every frame is worked out HERE and written to
# src/data/thorsentry.rock.json: the cards' hands and the set read the same numbers. Metres; the bridge runs along x, the camera is at -y.
import json
import os

import shotlist
from shotlist import *  # noqa: F401,F403
from shotlist import U, smooth, two

FILM, SETMOD = "thorsentry", "bset"
HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "..", "src", "data")
T = json.load(open(os.path.join(DATA, "thorsentry.timeline.json"), encoding="utf-8"))
C = c = T["cues"]
OUT = N = C["out"]
# (December 28, 2026: his voice never pauses now, so no beat may ask for a pause: the picture runs a little ahead of a word or on into the next line)
B = dict(  # the beats the cards and the set act on
    leave=c["leaving"], ham=c["hammer"], chest=c["chest"], catch=c["catch"], land=c["catch"] + 20, go=c["catch"] + 30, miss=c["sentry"] - 10, cock=c["catches"] - 19, hit=c["catches"] - 10, look=c["catches"], face=c["catches"] + 12, throw=c["throws"] - 3, rel=c["throws"] + 9)
_p = c["pillars"]  # he flies, turns over, slides, goes off the end and swings: one clock from the second pillar to the hammer in his hand
B.update(p1=_p - 10, p2=_p, down=_p + 12, edge=_p + 26, half=c["half"], grab=_p + 29, hung=_p + 43, up=_p + 44, got=_p + 53, top=_p + 84, sky=_p + 96, bolts=[_p + 103 + i for i in (0, 4, 8, 11, 15)], rain=_p + 124)
B.update(palm=[B["rain"] + 8, B["rain"] + 20], fade=c["raining"] + 5, quits=c["quits"], duel=c["quits"] + 7, jab=c["trips"] - 4, sweep=c["trips"] + 3, flat=c["trips"] + 17, lift=c["sets"] + 1, set=c["dwn"] - 5, off=c["dwn"] + 3, suns=c["suns"] + 3, push=c["suns"] + 18, million=c["million"], burst=c["sunw"],
         bridge=c["bridge"], moves=c["moves"], rest=c["rest"], hop=c["rest"] + 16, worthy=c["worthy"], sit=c["worthy"] + 30, word=c["word"], likes=c["likes"], finger=c["likes"] + 32, him=c["him"], end=c["end"], last=N)
b = type("B", (), B)


def keyed(ks, f):
    for (a, v, *_), (e, w, *how) in zip(ks, ks[1:]):
        if f <= e:
            t = max(0.0, (f - a) / max(1e-6, e - a))
            return v + (w - v) * (t * t if how == ["in"] else 1 - (1 - t) ** 3 if how == ["out"] else t if how == ["lin"] else smooth(t))
    return ks[-1][1]


EDGE = 15.6  # where the bridge ends once half of it is gone
PILLARS = (5.4, 9.0)  # the two he goes through; the row stands at y = PY, one every 3.6 m
PY = 1.95
LX, LY = 7.62, -0.36  # the Sentry's feet once he is down, and the line his back lies along
STUMP = (9.0, PY, 0.56)  # what is left of the second pillar: Thor's seat
CHEST = (LX - 1.07, 0.05, 0.05)  # where the hammer stands
LANDX = 3.5  # where Thor comes down out of the sky
PLANT = (LANDX - 0.46, -0.13)  # where he puts the hammer down before he tries his fists
HIT = 0.76  # the open hand that stops the fist: this far from the Sentry, in metres, and
HITZ = 1.18  # this high
TH = 1.45  # Thor stands this far from him when the punch lands (metres along x)


def sen(f):
    """The Sentry's feet: x, y."""
    x = keyed([(0, LX), (b.catch - 1, LX)], f) if f < b.catch else keyed([(b.catch, 0.0), (b.rain, 0.0), (b.fade - 2, 0.0 + 0.047 * (b.fade - 2 - b.rain), "lin")], f) if f < b.quits else keyed([(b.quits, 5.0), (b.duel, 5.42, "lin"), (b.jab - 5, 6.52), (b.jab + 1, 6.82, "out"), (b.sweep, 6.88), (b.sweep + 8, 7.36, "out"), (b.flat, LX), (N, LX)], f)
    y = LY if f < b.catch or f >= b.flat else keyed([(b.sweep, 0.0), (b.flat, LY)], f) if f > b.sweep else 0.0
    return x, y


def fist(f):
    """Where the open hand and the fist meet: x (held, then he is pulled in and thrown)."""
    return keyed([(0, HIT), (b.throw + 1, HIT), (b.rel - 5, HIT - 0.34), (b.rel, HIT + 0.42, "in"), (N, HIT + 0.42)], f)


def fistz(f):
    """... and how high: he dips, and takes him up off his feet with it."""
    return keyed([(0, HITZ), (b.throw + 2, HITZ), (b.rel - 5, HITZ - 0.10), (b.rel, HITZ + 0.52, "in"), (N, HITZ + 0.52)], f)


HANG = (16.05, 0.3, -1.85)  # hanging by one hand from the edge
CALL = (16.62, 0.26, -0.40)  # ... the other hand open for the hammer
GO = 0.033  # metres a frame he strolls off
WALK = 1.0  # and how far back: between the man on the floor and the stumps of the two pillars


def thor(f):
    """Thor's feet: x, y, z."""
    k = lambda *q: keyed(q, f)
    if f < b.catch:
        return 7.1 - GO * f, WALK + (0.577 * GO * f if f < b.leave - 5 else 0.0), 0.0  # (0.577: the first and last shots are turned 30 degrees, and he walks along the bridge)
    if f < b.throw + 1:
        return k((b.catch, LANDX + 0.5), (b.land, LANDX, "lin"), (b.go, LANDX), (b.miss - 1, 1.22), (b.miss + 3, 1.22), (b.cock, 1.86), (b.cock + 3, 1.86), (b.hit, TH, "in"), (N, TH)), 0.0, k((b.catch, 6.0), (b.land, 0.0, "lin"), (N, 0.0))
    if f < b.rel:
        return TH + 0.9 * (fist(f) - HIT), 0.0, k((b.throw, 0.0), (b.rel - 5, 0.0), (b.rel, 0.46, "in"))
    if f < b.hung:  # (his hips: over the second pillar he turns over, lands on his back and goes off the end feet first, never slower than he came)
        x = k((b.rel, TH + 0.38), (b.p1, 5.0, "lin"), (b.p2, 8.55, "lin"), (b.down, 12.0, "lin"), (b.grab, HANG[0] + 0.64, "lin"))
        return x, k((b.rel, 0.0), (b.p1, PY - 0.12), (b.p2, PY - 0.12), (b.down, 1.1), (b.grab, HANG[1])), k((b.rel, 0.46), (b.rel + 6, 0.72, "out"), (b.p2, 0.5), (b.p2 + 4, 0.56, "out"), (b.down, 0.08, "in"), (b.edge, 0.08), (b.grab, 0.0), (N, 0.0))
    if f < b.rain:  # he hangs from the edge (how he gets there, from the frame his hand has it, is in the drawing: his path waits); the hammer comes to his hand and pulls him up over it
        h = HANG
        # (his arms take it first and he sinks; then he rises clear of the edge, and only then comes in over it: one long curve)
        x = k((b.hung, h[0]), (b.got + 4, h[0]), (b.got + 11, h[0] + 0.28), (b.got + 14, h[0] + 0.28), (b.top + 1, 14.5), (N, 14.5))
        z = k((b.hung, h[2]), (b.got, h[2]), (b.got + 5, h[2] - 0.09), (b.got + 25, 0.60), (b.top, 0.0, "in"), (N, 0.0))
        return x, h[1], z
    if f < b.duel:
        return 9.2, 0.1, 0.0
    if f < b.sit - 20:
        x = k((b.duel, 7.98), (b.jab - 6, 7.95), (b.jab + 1, 7.88), (b.sweep - 1, 7.74), (b.sweep + 6, 7.72), (b.flat + 1, 7.74), (b.lift + 5, 7.22), (b.off + 1, 7.20), (b.suns + 14, 7.7), (b.million, 7.7), (b.burst - 2, 7.8), (b.burst + 12, 8.2), (b.hop - 6, 8.5), (b.hop + 8, 8.75))
        y = k((b.sweep + 6, 0.02), (b.flat + 4, 0.62), (b.off, 0.62), (b.suns + 14, WALK), (N, WALK))
        return x, y, 0.34 * max(0.0, 1 - ((f - b.hop - 1) / 7) ** 2)
    if f < b.end + 6:
        return STUMP[0], PY - 0.62, 0.0
    return 7.1 + GO * (N - f) * 1.0, WALK - 0.66 * GO * (N - f), 0.0


def grip(f):
    """The middle of the hammer's handle while Thor lifts it and sets it down on the Sentry's chest: x, y, z (the head hangs 0.27 m under it)."""
    k = lambda *q: keyed(q, f)
    hz = CHEST[2] + 0.40
    return (k((b.lift - 4, 7.24), (b.lift + 5, 6.74), (b.lift + 9, 6.55), (b.set, CHEST[0], "in")), k((b.lift - 4, 0.58), (b.lift + 9, 0.52), (b.set, CHEST[1], "in")), k((b.lift - 4, 1.0), (b.lift + 5, 1.62, "out"), (b.lift + 8, 1.66), (b.set, hz, "in")))


# ------------------------------------------------------------------ the shots
def P(who):
    if who == "sen":
        return lambda f: (*sen(f), 0.022)  # (a hair over the marble, or a cape's edge dips into it)
    return thor


down = lambda f: 0.0 if b.catch <= f < b.sweep + 2 else 80.0 if f < b.catch or f >= b.flat else 80.0 * smooth((f - b.sweep - 2) / (b.flat - b.sweep - 2))
card = lambda who, **k: dict(take="bridge", part=who, path=k.pop("path", P(who)), **(dict(tilt=down) if who == "sen" else {}), **k)
S_, T_ = (lambda **k: card("sen", **k)), (lambda **k: card("thor", **k))
at_ = lambda who, dx, z, y=0.0: (lambda f: (P(who)(f)[0] + dx, P(who)(f)[1] + y, z))
gb = lambda f0, p, k: (f0, p, k)
HB = CHEST[0]


def flight(f):
    """The camera that goes with Thor: it lets him get a little ahead, stops at the edge, and looks down after him."""
    g = lambda q: min(EDGE + 0.2, thor(max(q, b.throw))[0])
    x = sum(g(f - 1 + i) for i in range(-4, 5)) / 9
    q = smooth((f - b.rel + 5) / 10)
    return 0.74 + (x + 0.05 - 0.74) * q, 0.7 * q, 1.25 - 0.12 * smooth((f - b.p2) / 8) - 0.30 * smooth((f - b.down) / 8) - 1.25 * smooth((f - b.edge) / 14)



def rise(f):
    """Up over the edge with him: the camera goes where he goes, so he never leaves the top of the picture."""
    m = lambda i, d: sum(thor(min(max(f + j, b.up), b.sky + 5))[i] for j in range(-d, d + 1)) / (2 * d + 1)
    return m(0, 6) - 0.12, 0.3, m(2, 5) + 1.5 + 0.25 * smooth((f - b.top) / 14)


FIGHT = 0.7  # (the shutter of a fight shot: his swinging arm smears, the frame of the contact is sharp because he has stopped)
SHOTS = [
    # ---- the hook: the Sentry on his back on the last piece of a bridge, a hammer on his chest, and Thor walking off
    dict(n="h1", a=0, b=b.leave - 5, cards=[S_(), T_()], pivot=(6.72, 0.55), look=(6.72, 0.55, 0.62), look1=(6.34, 0.34, 0.72), fh=(4.5, 3.6), lens=20, az=(34, 26), el=(33, 31), roll=(-6, 0), ease="io", shake=[(8, 0.012), (26, 0.012)], burst=[(8, (HB + 0.5, -0.6, 0.05), "gravel"), (26, (HB - 0.4, -0.6, 0.05), "gravel")]),
    dict(n="h2", a=b.leave - 5, b=b.ham + 12, cards=[S_(), T_()], path=lambda f: (thor(f)[0] + 0.05, 1.08, 1.15), look=(5.95, 0.9, 1.02), fh=(2.9, 2.4), lens=22, az=(14, 6), el=(12, 8), roll=(5, 0)),
    dict(n="h3", a=b.ham + 12, b=b.catch, cards=[S_()], look=(6.22, 0.05, 0.22), look1=(6.14, 0.05, 0.20), fh=(1.75, 1.35), lens=26, az=(72, 62), el=(48, 46), roll=(-6, 0), snap=[(b.chest, 1.08, 5)], shake=[(b.chest, 0.02)], burst=[(b.chest, (HB, -0.5, 0.05), "gravel")]),
    # ---- he tries punching first
    dict(n="c1", a=b.catch, b=b.land - 2, cards=[S_(), T_()], shutter=FIGHT, look=(1.95, 0, 2.95), look1=(1.85, 0, 1.75), fh=(9.4, 7.6), lens=20, az=(-34, -24), el=(-9, -6), roll=(-6, 0), ease="io"),
    dict(n="c2", a=b.land - 2, b=b.go + 8, cards=[T_()], shutter=FIGHT, look=(LANDX, 0, 1.2), look1=(LANDX - 0.5, 0, 1.2), fh=(3.4, 2.9), lens=20, az=(15, 6), el=(-5, -2), roll=(-6, 0), shake=[(b.land, 0.012)], burst=[(b.land, (LANDX - 0.1, -0.3, 0.05), "chunk"), (b.land, (LANDX, -0.2, 0.05), "gravel")]),
    dict(n="c3", lamps="sen", a=b.go + 8, b=b.look, cards=[S_(z=0.0), T_()], shutter=FIGHT, look=(1.6, 0, 1.3), path=[(b.go + 8, (1.62, 0, 1.3)), (b.miss - 2, (0.72, 0, 1.28)), (b.miss + 3, (0.72, 0, 1.28)), (b.cock + 2, (1.12, 0, 1.28)), (b.hit + 6, (0.78, 0, 1.26)), (b.look, (0.74, 0, 1.26))], fh=(5.9, 5.7), zoom=[(b.go + 8, 1), (b.miss, 0.86), (b.miss + 3, 0.86), (b.cock + 1, 1), (b.hit - 1, 0.98), (b.hit + 9, 0.74), (b.look, 0.72)], lens=24, az=(-9, -3), el=(-4, -2), roll=(5, 0), shake=[(b.hit, 0.010)], burst=[(b.hit, (-0.5, 0.0, 0.9), "puff"), (b.hit, (-0.9, 0.1, 0.05), "gravel"), (b.hit + 2, (-1.6, 0.3, 0.05), "chunk")]),
    # he has it, and his eyes light up; and Thor sees them
    dict(n="c4", lamps="sen", a=b.look, b=b.face, cards=[S_()], look=(0.10, 0, 1.52), look1=(0.05, 0, 1.56), fh=(1.5, 1.0), lens=30, az=(-10, -4), el=(-3, -1), roll=(5, 0)),
    dict(n="c5", a=b.face, b=b.throw + 1, cards=[S_(), T_()], look=(1.26, 0, 1.42), look1=(1.32, 0, 1.46), fh=(1.6, 1.3), lens=30, az=(10, 4), el=(-3, -2), roll=(-5, 0)),
    # ---- through two pillars and half the bridge: one take
    dict(n="t1", lamps="sen", lit_as="l1", a=b.throw + 1, b=b.hung, cards=[S_(), T_(box=((-3.4, -4.2), (3.4, 4.6)))], shutter=FIGHT, look=(0.74, 0, 1.25), path=flight, pivot=(0, 0), turn=0, fh=(4.6, 5.8), zoom=[(b.throw + 1, 1), (b.edge - 4, 1), (b.hung - 1, 0.84)], lens=20, az=(-6, 6), el=(-4, 5), roll=(4, -3), ease="lin", shake=[(b.p1, 0.014), (b.p2, 0.014), (b.down, 0.012), (b.grab, 0.012)],
         burst=[(b.p1, (5.3, PY - 0.5, 1.5), "chunk"), (b.p1, (5.3, PY - 0.5, 1.5), "gravel"), (b.p2, (8.9, PY - 0.5, 1.4), "chunk"), (b.p2, (8.9, PY - 0.5, 1.4), "gravel"), (b.down, (12.2, 0.7, 0.05), "gravel"), (b.down + 5, (13.4, 0.5, 0.05), "chunk"), (b.down + 10, (14.8, 0.4, 0.05), "gravel"), (b.grab, (EDGE - 0.1, 0.0, 0.03), "gravel"), (b.grab + 1, (EDGE, 0.5, 0.0), "chunk")]),
    # ---- all his lightning
    dict(n="l1", lamps="thor", a=b.hung, b=b.sky + 6, cards=[T_()], shutter=FIGHT, look=(15.7, 0.3, -0.1), path=rise, pivot=(14.8, 0.3), fh=(3.4, 3.9), lens=20, az=(14, -8), el=(-7, -16), roll=(6, 0), ease="io", shake=[(b.top, 0.010)], burst=[(b.top, (14.5, -0.2, 0.05), "gravel")]),
    dict(n="l2", a=b.sky + 6, b=b.rain, cards=[S_()], look=(1.15, 0.1, 1.7), look1=(0.42, 0, 1.45), pivot=(0, 0), fh=(6.6, 3.6), lens=22, az=(-16, -4), el=(3, -3), roll=(-4, 2), ease="io", shake=[(b.bolts[4], 0.02)], burst=[(b.bolts[4], (0.2, -0.5, 0.05), "gravel")]),
    dict(n="r1", a=b.rain, b=b.palm[0] + 9, cards=[S_()], look=(0.3, 0, 1.0), path=lambda f: (sen(f)[0] + 0.1, 0, 1.02), fh=(2.9, 2.5), lens=22, az=(-13, -4), el=(-5, -4), roll=(-5, 0), shake=[(b.palm[0], 0.012)]),
    dict(n="r2", a=b.palm[0] + 9, b=b.fade - 2, cards=[S_()], look=(1.6, 0, 1.5), path=lambda f: (sen(f)[0] + 0.06, 0, 1.52), fh=(1.6, 1.12), lens=28, az=(10, 3), el=(-3, -1), roll=(4, 0),),
    dict(n="r3", a=b.fade - 2, b=c["down"] + 7, cards=[T_()], look=(9.2, 0.1, 1.5), look1=(9.2, 0.1, 1.46), fh=(1.9, 1.25), lens=26, az=(-12, -4), el=(-5, -2), roll=(-6, 0)),
    # ---- quits swinging, trips him, sets the hammer down
    dict(n="d1", a=c["down"] + 7, b=b.duel, cards=[T_()], shutter=FIGHT, look=(9.15, 0.1, 1.2), look1=(9.12, 0.1, 1.35), fh=(2.9, 1.7), lens=22, az=(14, 5), el=(-7, -3), roll=(6, 0)),
    dict(n="d2", lamps="sen", a=b.duel, b=b.suns, cards=[S_(), T_()], shutter=FIGHT, look=(7.3, 0.1, 1.05), path=[(b.duel, (7.25, 0.1, 1.15)), (b.sweep, (7.2, 0.1, 1.1)), (b.flat + 4, (6.95, 0.1, 0.95)), (b.lift + 6, (6.95, 0.15, 1.0)), (b.set + 2, (6.75, 0.15, 0.75)), (b.suns, (6.72, 0.15, 0.75))], pivot=(7.3, 0.0), fh=(5.6, 5.0), lens=22, az=(-7, 3), el=(1, 24), roll=(-4, 0), ease="io", snap=[(b.jab - 2, 1.10, 6), (b.set - 1, 1.08, 5)], shake=[(b.flat, 0.012), (b.set, 0.010)],
         burst=[(b.flat, (6.6, -0.55, 0.05), "gravel"), (b.flat, (6.2, -0.5, 0.05), "chunk"), (b.set, (HB, -0.5, 0.06), "gravel"), (b.set, (HB + 0.2, -0.5, 0.06), "chunk")]),
    # ---- he pushes, and the suns go off behind him
    dict(n="s1", a=b.suns, b=b.million - 5, cards=[S_()], look=(6.24, 0.05, 0.22), look1=(6.16, 0.05, 0.2), fh=(1.8, 1.4), lens=26, az=(58, 70), el=(46, 44), roll=(6, 0), shake=[(b.push, 0.014)], burst=[(b.push, (HB, -0.5, 0.05), "gravel")]),
    dict(n="s2", a=b.million - 5, b=b.burst, cards=[S_(), T_()], look=(6.8, 0.5, 0.85), look1=(6.78, 0.5, 1.0), fh=(4.8, 4.7), lens=20, az=(-14, -6), el=(17, 14), roll=(-5, 0), shake=[(b.million, 0.02)], burst=[(b.million, (HB, -0.6, 0.05), "gravel"), (b.million + 3, (HB + 0.8, -0.7, 0.05), "chunk")]),
    dict(n="s3", a=b.burst, b=b.bridge, cards=[S_(), T_()], look=(6.8, 0.3, 0.5), look1=(6.9, 0.3, 1.9), fh=(5.2, 10.5), lens=20, az=(10, -4), el=(12, 3), roll=(5, 0), ease="io", shake=[(b.burst, 0.02), (b.burst + 12, 0.012)]),
    # ---- the hammer does not move. The bridge does
    dict(n="b1", a=b.bridge, b=b.moves - 3, cards=[S_()], look=(6.28, 0.05, 0.24), look1=(6.26, 0.05, 0.26), fh=(1.55, 1.25), lens=30, az=(38, 48), el=(38, 36), roll=(-5, 0), shake=[(b.bridge + 8, 0.012)]),
    dict(n="b2", a=b.moves - 3, b=b.hop - 8, cards=[S_(), T_()], pivot=(8.4, 1.0), look=(6.42, 0.05, 0.3), look1=(7.0, 0.3, -2.6), fh=(1.6, 21.0), lens=20, az=(20, 8), el=(34, 17), roll=(5, 0), ease="io", shake=[(b.moves + 4, 0.015), (b.rest, 0.015)], burst=[(b.moves + 4, (4.6, -0.8, 0.0), "chunk"), (b.moves + 6, (9.9, -0.8, 0.0), "chunk")]),
    dict(n="b3", a=b.hop - 8, b=b.worthy, cards=[T_()], look=(8.65, 1.2, 0.95), look1=(8.75, 1.2, 1.1), fh=(2.9, 2.4), lens=22, az=(-13, -5), el=(8, 5), roll=(-6, 0), burst=[(b.hop, (9.4, 0.4, 0.0), "chunk")]),
    # ---- worthy
    dict(n="w1", a=b.worthy, b=b.sit - 3, cards=[S_()], look=(6.24, 0.05, 0.24), look1=(6.16, 0.05, 0.22), fh=(1.75, 1.3), lens=26, az=(114, 104), el=(40, 38), roll=(6, 0), shake=[(b.worthy + 16, 0.012)], burst=[(b.worthy + 16, (HB, -0.5, 0.05), "puff")]),
    dict(n="w2", a=b.sit - 3, b=b.word - 7, cards=[T_()], look=(8.98, 1.3, 1.38), look1=(8.98, 1.3, 1.46), fh=(2.4, 1.9), lens=24, az=(-12, -5), el=(4, 2), roll=(-5, 0)),
    dict(n="w3", a=b.word - 7, b=b.likes, cards=[T_()], look=(8.98, 1.3, 1.62), look1=(8.98, 1.3, 1.66), fh=(1.35, 1.02), lens=30, az=(9, 3), el=(-2, -1), roll=(4, 0)),
    # ---- he asks nicely
    dict(n="k1", a=b.likes, b=b.finger, cards=[S_()], look=(6.2, 0.05, 0.22), look1=(6.1, 0.05, 0.2), fh=(1.7, 1.25), lens=26, az=(76, 66), el=(48, 46), roll=(-6, 0)),
    dict(n="k2", a=b.finger, b=b.him - 1, cards=[S_()], look=(6.22, 0.05, 0.24), look1=(6.18, 0.05, 0.24), fh=(1.75, 1.35), lens=26, az=(128, 117), el=(36, 34), roll=(5, 0)),
    dict(n="k3", a=b.him - 1, b=b.end + 6, cards=[T_()], look=(8.95, 1.3, 1.34), look1=(8.95, 1.3, 1.40), pivot=(9.0, 1.33), fh=(2.6, 2.2), lens=22, az=(16, 9), el=(7, 5), roll=(5, 0)),
    # ---- and off he goes: the last picture is the first
    dict(n="e1", a=b.end + 6, b=N, cards=[S_(), T_()], pivot=(6.72, 0.55), turn=30 / 19, look=(8.45, 0.75, 1.0), look1=(6.72, 0.55, 0.62), fh=(3.9, 4.5), lens=20, az=(4, 34), el=(18, 33), roll=(4, -6), ease="io", shake=[(b.think if hasattr(b, "think") else N - 24, 0.012)], burst=[(N - 24, (HB, -0.6, 0.05), "gravel")]),
]

THUMBS = bool(os.environ.get("THUMBS"))
if THUMBS:  # the thumbnail's own pictures, sharp: THUMBS=1, then spider_cut_takes.py --still --w 1080 and cut.py --still (scripts/thor_thumbs.py)
    SHOTS = [
        # the first frame again, nearer: him on his back, the hammer on him, Thor over him
        dict(n="tA", a=0, b=13, cards=[S_(), T_()], look=(6.66, 0.52, 0.66), fh=3.25, lens=20, az=30, el=31, roll=-6),
        dict(n="tB", a=2, b=15, cards=[S_(), T_()], look=(6.55, 0.40, 0.86), fh=2.95, lens=18, az=48, el=30, roll=-7),
        # his face and the hammer
        dict(n="tC", a=b.ham + 14, b=b.ham + 27, cards=[S_()], look=(6.20, 0.02, 0.20), fh=1.32, lens=26, az=66, el=45, roll=5),
    ]


# ------------------------------------------------------------------ the cards' places, turned with the camera; and the window of a card that lies down
def inside(fn, s):
    """The path as this shot sees it: before its first frame and after its last it runs straight on. Paths jump on a cut, and the motion blur of the
    frames either side of the cut would draw the jump (a ghost of the man where he is in the next shot)."""
    add = lambda u, v, w: tuple(i + j - k for i, j, k in zip(u, v, w)) if isinstance(u, tuple) else u + v - w
    lo, hi = s["a"], s["b"] - 1
    return lambda f: add(fn(lo), fn(lo), fn(lo + 1)) if f < lo else add(fn(hi), fn(hi), fn(hi - 1)) if f > hi else fn(f)


def _finish(s):
    tt = math.radians(s.get("turn", 1.0) * sum(two(s.get("az", 0))) / 2)
    out = []
    for k in s["cards"]:
        k = dict(k)
        p = inside(k.pop("path"), s)
        if "tilt" in k:
            k["tilt"] = inside(k["tilt"], s)
        lies = k["part"] == "sen" and (s["b"] <= b.catch or s["a"] >= b.suns)
        if lies:
            k["turn"] = 0.0  # (he lies where he lies: the camera goes round him)
        a0 = p(s["a"])
        k["at"], k["z"] = a0[:2], a0[2] + k.get("z", 0.0)
        t = 0.0 if lies else tt
        k["mv"] = lambda f, p=p, a0=a0, t=t: ((p(f)[0] - a0[0]) * math.cos(t) - (p(f)[1] - a0[1]) * math.sin(t), (p(f)[0] - a0[0]) * math.sin(t) + (p(f)[1] - a0[1]) * math.cos(t), p(f)[2] - a0[2])
        k["id"] = f"{s['n']}-{k['part']}"
        out.append(k)
    s["cards"] = out
    s["dim"] = b.sky - 4 <= s["a"] < b.duel  # (under the storm)
    s["set"] = "bridge"
    s.setdefault("hand", 0.003)


for s in SHOTS:
    _finish(s)


def window(s, c, margin=0.07):
    """The piece of the drawing the shot sees (shotlist.window), for a card that may lie down (`tilt`: 0 upright, 90 flat on its back)."""
    x, y, z, fa = shotlist.card_pose(s, c)
    X, Y, near = [], [], 1e9
    ax = (-math.sin(fa), math.cos(fa), 0.0)
    for f in list(range(s["a"], s["b"], 2)) + [s["b"] - 1]:
        tl = math.radians(c["tilt"](f)) if "tilt" in c else 0.0
        n0 = (math.cos(fa), math.sin(fa))
        n = (n0[0] * math.cos(tl), n0[1] * math.cos(tl), math.sin(tl))
        up = (-n0[0] * math.sin(tl), -n0[1] * math.sin(tl), math.cos(tl))
        m = c["mv"](f)
        o = (x + m[0], y + m[1], z + m[2] + 0.02)
        p, l, lens, roll = cam_at(s, f)
        r, u, fw = basis(p, l, roll)
        hh = 12 / lens * 1.02
        hw = hh * 1080 / 1920
        dist = sum((o[i] - p[i]) * n[i] for i in range(3))
        near = min(near, math.dist(p, l))
        for sx in (-1, 0, 1):
            for sy in (-1, 0, 1):
                d = [fw[i] + r[i] * hw * sx + u[i] * hh * sy for i in range(3)]
                dn = sum(a * e for a, e in zip(d, n))
                if dn * dist <= 1e-4:
                    X.append(9 * sx)
                    Y.append(9 * sy)
                    continue
                q = [p[i] + d[i] * dist / dn - o[i] for i in range(3)]
                X.append(sum(a * e for a, e in zip(q, ax)) / U)
                Y.append(sum(a * e for a, e in zip(q, up)) / U)
    (x0, y0), (x1, y1) = c.get("box", ((-3.6, -0.6), (3.6, 4.6)) if c["part"] == "sen" else ((-3.0, -0.6), (3.0, 4.6)))
    x0, y0, x1, y1 = max(x0, min(X) - margin), max(y0, min(Y) - margin), min(x1, max(X) + margin), min(y1, max(Y) + margin)
    wide = 2 * near * 12 / two(s["lens"])[0] * 1080 / 1920
    return None if x1 - x0 < 0.05 or y1 - y0 < 0.05 else ((x0, y0, x1, y1), wide)


for s, n in zip(SHOTS, [] if THUMBS else SHOTS[1:]):
    assert s["b"] == n["a"], ("a gap between shots", s["n"], s["b"], n["n"], n["a"])
assert THUMBS or SHOTS[0]["a"] == 0 and SHOTS[-1]["b"] == N
for s in SHOTS:
    assert 10 <= s["b"] - s["a"] <= 85, ("too short or too long", s["n"], s["b"] - s["a"])

r4 = lambda v: [round(float(q), 4) for q in v]


def steps(fn, way):
    """Metres walked up to every frame (the way he faces is forward: `way` 1 is +x), and 0 to 1 how much he is walking."""
    P_ = [fn(f)[:2] for f in range(N + 1)]
    v = [0.0] + [min(0.3, math.dist(p, q)) * (1 if (q[0] - p[0]) * way >= 0 else -1) for p, q in zip(P_, P_[1:])]
    d = [sum(v[:i + 1]) for i in range(N + 1)]
    k = [smooth(sum(abs(v[min(N, max(0, i + j))]) for j in range(-3, 4)) / 7 / 0.035) for i in range(N + 1)]
    return r4(d), r4(k)


sd, sk = steps(sen, 1)
td, tk = steps(thor, -1)
OUTJ = os.path.join(DATA, "thorsentry.rock.json")
_j = json.dumps(dict(sd=sd, sk=sk, td=td, tk=tk, b=B, u=U, hz=HITZ, fz=r4(fistz(f) for f in range(N + 1)), fx=r4(fist(f) for f in range(N + 1)), hang=[EDGE - HANG[0], -HANG[2]], call=[CALL[0] - HANG[0], CALL[2] - HANG[2]], stump=STUMP[2], chest=round(LX - CHEST[0], 4), sx=r4(sen(f)[0] for f in range(N + 1)), tx=r4(thor(f)[0] for f in range(N + 1)), tz=r4(thor(f)[2] for f in range(N + 1)), gx=r4(grip(f)[0] for f in range(N + 1)), gz=r4(grip(f)[2] for f in range(N + 1))))
if not os.path.exists(OUTJ) or open(OUTJ).read() != _j:
    open(OUTJ, "w").write(_j)

if __name__ == "__main__":
    L = [s["b"] - s["a"] for s in SHOTS]
    print(len(SHOTS), "shots;", "median", sorted(L)[len(L) // 2] / 30, "s; longest", max(L) / 30, "s;", sum(s["b"] - s["a"] for s in SHOTS for _ in s["cards"]), "card frames")
    for s in SHOTS:
        [cam_at(s, f) for f in range(s["a"] - 1, s["b"] + 2)]  # (two keys on one frame stop here, not half an hour into the film)
        print(s["n"], s["a"], s["b"], s["b"] - s["a"], [k["part"] for k in s["cards"]])
