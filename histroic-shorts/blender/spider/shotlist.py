# Preview v3 of the Spider-Man variants Short: the shot list (the owner, December 25, 2026, on v2: "the video feels slow ... I got no
# reason to stay ... scenes changing ... the camera zooms, camera moving"). About sixty short shots, cut on the words, each with its own
# place, size, lens, angle and move. Plain Python (no bpy): scripts/spider_cut_takes.py works out from it which piece of which card
# take each shot sees and draws only that, at the size the shot needs; blender/spider/cut.py films it.
# Every frame number comes from a cue or a spoken word, so a new recording re-times the film.
import json
import math
import os

HERE = os.path.dirname(os.path.abspath(__file__))
T = json.load(open(os.path.join(HERE, "..", "..", "src", "data", "spidervariants.timeline.json"), encoding="utf-8"))
C = T["cues"]
U = 0.61  # metres a card unit (src/data/spidertake.layout.json)
OUT = C["out"]


def W(line, word, n=0):
    ws = [w for w in next(l for l in T["lines"] if l["id"] == line)["words"] if w["w"].lower().startswith(word)]
    return round(ws[n]["t"] * 30)


# ------------------------------------------------------------------ the camera of a shot
def smooth(x):
    x = min(1.0, max(0.0, x))
    return x * x * x * (x * (6 * x - 15) + 10)


EASE = dict(
    lin=lambda x: x,
    io=smooth,
    out=lambda x: 0.72 * (1 - (1 - x) ** 3) + 0.28 * x,  # in fast, then it goes on drifting: never dead, never a stop
    in_=lambda x: 0.75 * max(0.0, x) ** 2.4 + 0.25 * x,
)


def two(v):
    return v if isinstance(v, (tuple, list)) else (v, v)


def mix(a, b, u):
    return tuple(x + (y - x) * u for x, y in zip(a, b))


def glide(ks, f):
    """A value (or a place) through [(frame, value)], with no corner at any of them; past the ends it runs straight on."""
    if isinstance(ks[0][1], (tuple, list)):
        return tuple(glide([(k[0], k[1][i]) for k in ks], f) for i in range(len(ks[0][1])))
    m = [(ks[min(i + 1, len(ks) - 1)][1] - ks[max(i - 1, 0)][1]) / (ks[min(i + 1, len(ks) - 1)][0] - ks[max(i - 1, 0)][0]) for i in range(len(ks))]
    if f <= ks[0][0] or f >= ks[-1][0]:
        i = 0 if f <= ks[0][0] else -1
        return ks[i][1] + m[i] * (f - ks[i][0])
    i = max(j for j in range(len(ks) - 1) if ks[j][0] <= f)
    (a, p), (b, q) = ks[i], ks[i + 1]
    h = b - a
    t = (f - a) / h
    return (2 * t ** 3 - 3 * t * t + 1) * p + (t ** 3 - 2 * t * t + t) * h * m[i] + (3 * t * t - 2 * t ** 3) * q + (t ** 3 - t * t) * h * m[i + 1]


def cam_at(s, f):
    """Where shot s's camera is on frame f: (place, what it looks at, lens, roll in degrees). `fh` is how many metres of the world
    the picture is high at the subject, so a size stays a size whatever the lens (the sensor is 24 mm high: distance = fh * lens / 24)."""
    n = max(1, s["b"] - 1 - s["a"])
    u = EASE[s.get("ease", "out")]((f - s["a"]) / n)
    look0, look1 = s["look"], s.get("look1", s["look"])
    ul = EASE[s["lease"]]((f - s["a"]) / n) if "lease" in s else u
    look = mix(look0, look1, ul)
    if "path" in s:  # [(frame, look)]: it follows somebody
        p = s["path"]
    if "path" in s and callable(p):
        look = p(f)
    elif "path" in s:
        k = max(0, min(len(p) - 2, sum(1 for q in p if q[0] <= f) - 1))
        look = mix(p[k][1], p[k + 1][1], smooth((f - p[k][0]) / max(1, p[k + 1][0] - p[k][0])))
    val = lambda k, d: two(s.get(k, d))[0] + (two(s.get(k, d))[1] - two(s.get(k, d))[0]) * u
    fh, lens, az, el, roll = val("fh", 2.0), val("lens", 24), val("az", 0), val("el", 0), val("roll", 0)
    if "zoom" in s:  # [(frame, times fh)]: a push and a pull inside one take
        z = s["zoom"]
        k = max(0, min(len(z) - 2, sum(1 for q in z if q[0] <= f) - 1))
        fh *= z[k][1] + (z[k + 1][1] - z[k][1]) * smooth((f - z[k][0]) / (z[k + 1][0] - z[k][0]))
    for f0, k, m in s.get("snap", ()):  # a snap zoom: the lens, over m frames
        lens_k = 1 + (k - 1) * smooth((f - f0) / m)
        fh /= lens_k
        lens_ = lens * lens_k
        fh, lens = fh, lens_
    d = fh * lens / 24
    if "whip" in s:  # it comes in off a whip: so many degrees round, gone in n frames
        deg, m = s["whip"]
        az += deg * max(0.0, 1 - (f - s["a"]) / m) ** 2.2
    a, e = math.radians(s.get("base", -90) + az), math.radians(el)
    pos = [look[0] + d * math.cos(e) * math.cos(a), look[1] + d * math.cos(e) * math.sin(a), look[2] + d * math.sin(e)]
    if "cam" in s:  # the whole camera by hand, for a flight through something: f -> (place, what it looks at, lens, roll)
        pos, look, lens, roll = s["cam"](f)
        pos, a, fh = list(pos), math.atan2(pos[1] - look[1], pos[0] - look[0]), 24 * math.dist(pos, look) / lens
    for k, t in (("swing_out", 1 - (s["b"] - f) / s["swing_out"][2] if "swing_out" in s else 0), ("swing_in", 1 - (f - s["a"]) / s["swing_in"][2] if "swing_in" in s else 0)):
        if t > 0:  # (degrees to the right, degrees up, frames): the head turns off the subject and into the cut; the next shot, with the same numbers, comes on out of it
            q = t ** 2.2 * (1 if k == "swing_out" else -1)
            v = [m - n for m, n in zip(look, pos)]
            r_, h_ = math.dist(look, pos), math.hypot(v[0], v[1])
            yaw, dip = math.atan2(v[1], v[0]) - math.radians(s[k][0] * q), math.atan2(v[2], h_) + math.radians(s[k][1] * q)
            dip = max(-1.45, min(1.45, dip))
            look = (pos[0] + r_ * math.cos(dip) * math.cos(yaw), pos[1] + r_ * math.cos(dip) * math.sin(yaw), pos[2] + r_ * math.sin(dip))
    # a hand on the camera (small, slow), and the knock a blow gives it (dies in ten frames)
    h = s.get("hand", 0.004) * fh
    shx, shy, shr = h * math.sin(f * 0.23 + s["a"]), h * math.sin(f * 0.31 + 2 + s["a"]), 0.35 * math.sin(f * 0.17 + s["a"])
    for f0, k in s.get("shake", ()):
        if 0 <= f - f0 < 11:
            q = k * fh * (1 - (f - f0) / 11) ** 2
            shx += q * math.sin((f - f0) * 2.7 + 0.6)
            shy += q * math.cos((f - f0) * 3.3)
            shr += 40 * q / fh * math.sin((f - f0) * 2.3)
    r = (-math.sin(a), math.cos(a), 0)  # to the camera's right
    look = (look[0] + r[0] * shx, look[1] + r[1] * shx, look[2] + shy)
    pos[2] = max(0.07 + s.get("floor", 0.0), pos[2])
    return tuple(pos), look, lens, roll + shr


def basis(pos, look, roll):
    """The camera's right, up and forward."""
    f = [b - a for a, b in zip(pos, look)]
    n = math.sqrt(sum(x * x for x in f))
    f = [x / n for x in f]
    r = [f[1], -f[0], 0.0]
    n = math.hypot(r[0], r[1])
    r = [x / n for x in r]
    u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]
    c, s_ = math.cos(math.radians(roll)), math.sin(math.radians(roll))
    return [a * c + b * s_ for a, b in zip(r, u)], [b * c - a * s_ for a, b in zip(r, u)], f


# ------------------------------------------------------------------ the cards of a shot
def card_pose(s, c):
    """Where a card stands in this shot and which way it faces: (x, y, z, the angle of its front). The group turns with the camera
    round what the camera looks at, so a flat drawing is never seen from its edge (turn=0: it stays as the set has it)."""
    base = c.get("base", s.get("base", -90))
    az = two(s.get("az", 0))
    t = math.radians(c.get("turn", s.get("turn", 1.0)) * (az[0] + az[1]) / 2)
    lx, ly = c.get("pivot", s.get("pivot", s["look"]))[:2]
    dx, dy = c["at"][0] - lx, c["at"][1] - ly
    return lx + dx * math.cos(t) - dy * math.sin(t), ly + dx * math.sin(t) + dy * math.cos(t), c.get("z", s.get("z", 0.0)), math.radians(base) + t


def window(s, c, margin=0.07):
    """The piece of the take's plane the shot sees, in card units: (x0, y0, x1, y1), and how many metres the picture is wide there at
    its nearest (for how many pixels a unit needs). None: the camera never sees it."""
    x, y, z, fa = card_pose(s, c)
    n = (math.cos(fa), math.sin(fa), 0.0)  # its front
    ax = (-math.sin(fa), math.cos(fa), 0.0)  # its own x
    X, Y, near = [], [], 1e9
    for f in list(range(s["a"], s["b"], 2)) + [s["b"] - 1]:
        mx, my, mz = (*(c["mv"](f) if "mv" in c else (0, 0)), 0)[:3]
        o = (x + mx, y + my, z + mz + 0.02)
        p, l, lens, roll = cam_at(s, f)
        r, u, fw = basis(p, l, roll)
        hh = 12 / lens * 1.02
        hw = hh * 1080 / 1920
        dist = sum((o[i] - p[i]) * n[i] for i in range(3))
        near = min(near, abs(dist))
        for sx in (-1, 0, 1):
            for sy in (-1, 0, 1):
                d = [fw[i] + r[i] * hw * sx + u[i] * hh * sy for i in range(3)]
                dn = sum(a * b for a, b in zip(d, n))
                if dn * dist <= 1e-4:
                    X.append(9 * sx)
                    Y.append(20 * max(0, sy))
                    continue
                t = dist / dn
                q = [p[i] + d[i] * t - o[i] for i in range(3)]
                X.append(sum(a * b for a, b in zip(q, ax)) / U)
                Y.append(q[2] / U)
        lens_w = near * 24 / lens * 1080 / 1920
        s["_w"] = min(s.get("_w", 1e9), lens_w)
    w = s.pop("_w")
    m = margin * max(max(X) - min(X), 0.5) + 0.05
    x0, x1, y0, y1 = max(-4.9, min(X) - m), min(6.9, max(X) + m), max(-0.35, min(Y) - m), min(12.0, max(Y) + m)
    return None if x1 - x0 < 0.05 or y1 - y0 < 0.05 else ((x0, y0, x1, y1), w)


# ------------------------------------------------------------------ the places
RP = lambda o, xu, yu, z=0.0: (o[0] + U * xu, o[1], z + U * yu)  # card units on a take that faces -y
SP = lambda o, xu, yu, z=0.15: (o[0], o[1] + U * xu, z + U * yu)  # ... and on one that faces +x (the shop's side of the street)
H = (-0.25, 0.0)  # the roof: Ben in Peter's arms
CO = (H[0], 1.6)  # the two Spider-Men
IN = (1.0, 1.5)  # the Scarlet Spider comes down
RD = (-0.4, 7.0)  # the middle of the road
SH = (-7.2, 2.0)  # the shop door
VU = (-6.05, 6.2)  # the Vulture and Aunt May: out in front of the awning (its edge is at -6.7) and the hanging board (-6.25), or Noir comes down THROUGH them
LO = (0.9, 3.5)  # the lab's take
MX = 1.64  # Miguel in it
MXw = LO[0] + MX * U
TK = (-0.5, 3.5)  # the tank

c, j = C, C["three"]
three, noir, idol, st, suit, vult, hit = c["three"], c["noir"], c["idol"], c["statue"], c["suit"], c["vulture"], c["finished"]
mig, boss, rs, rg, fg, fw_ = c["miguel"], c["boss"], c["reset"], c["rigged"], c["fangs"], c["fangs_w"]
ben, ex, tst, qt, gl, got, op, end, copy = c["ben"], c["exile"], c["test"], c["quit"], c["glider"], c["caught"], c["opinion"], c["end"], c["copy"]
SCI, HOOK2, DZ, REAL = W("miguel", "scientist"), boss + 62, qt + 44, W("test", "real") - 3
SHUT, OPENS, JUMP = rs + 46, fg + 2, fg + 14
TAP = [rg + 8 + 13 * i for i in range(3)]
DU = c["dust"]
DUST = ((0, 62), (22, 70), (DU - 1, 79.5), (DU + 5, 95), (DU + 13, 106), (three, 106 + three - DU - 13))  # the hook's dust clock (SpiderTakes.tsx, `DUST`)

peter = dict(take="hook", part="peter", at=(H[0], 0.03))
hben = dict(take="hook", part="ben", at=(H[0], -0.02), erode=DUST)
hash_ = dict(take="hook", part="ash", at=(H[0], -0.05), plain=True)
two_men = [dict(take="clones", part="spidey", at=CO), dict(take="clones", part="scarlet", at=(CO[0], CO[1] - 0.02))]
fpeter = dict(take="finale", part="peter", at=(H[0], 0.03))
fscar = dict(take="finale", part="scarlet", at=(H[0], -0.02))
fben = dict(take="finale", part="ben", at=(H[0], -0.02))
fpaper = dict(take="finale", part="paper", at=(H[0], -0.03), plain=True)
gob = dict(take="finale", part="goblin", at=(H[0], -0.05))
kid = dict(take="idol", part="kid", at=SH)
nman = dict(take="idol", part="noir", at=SH)
mv = dict(take="vulture", part="mayvult", at=VU)
vno = dict(take="vulture", part="noir", at=(VU[0] + 0.02, VU[1]))
s99 = dict(take="lab", part="spider", at=LO)
lboss = dict(take="lab", part="boss", at=LO)
m2 = dict(take="lab", part="m2", at=LO)
off = lambda card, k: dict(card, off=k)
apart = lambda two: [dict(two[0], at=(CO[0] - 0.15, CO[1])), dict(two[1], at=(CO[0] + 0.15, CO[1] - 0.02))]  # (they point at each other: two hands near each other, never across)


def run_x(f):  # where Miguel is on his run to the tank (SpiderTakes.tsx RUN0, RUN1)
    t = min(1.0, max(0.0, (f - rs - 2) / 42))
    return MX + (-2.3 - MX) * t * t * (3 - 2 * t)


WENT = W("vulture", "went")


def vwalk(f):  # where the Vulture is on his way to her (SpiderTakes.tsx, `vx`)
    t = min(1.0, max(0.0, (f - vult + 10) / (W("vulture", "after") - 4 - vult + 10)))
    return 1.35 - 1.45 * t * t * (3 - 2 * t)


def quit_(f):  # with Peter's head as he walks off (card x -0.99 to -1.9), along the card, which is turned 38 degrees to the camera
    d, t = -0.93 * U * smooth((f - qt - 6) / 27), math.radians(38)
    return H[0] - 0.87 * U + d * math.cos(t), H[1] + d * math.sin(t), 2.35 * U


def swing(f):
    """Noir's way down the street on his web: where the card of the take `noir` is, off the spot he lands on (SpiderTakes.tsx, `noir`,
    on the same frames: he hangs from one point of his sheet, 5 units up). A pendulum out of the far left, let go at the bottom."""
    go, rel, land, R, over = noir - 4, noir + 20, noir + 32, 4.4, 1.9  # (the web's length; how far he flies after he lets go)
    ang = lambda u: math.radians(-60 * math.cos(1.66 * u))
    v = min(1.0, max(0.0, (f - rel) / (land - rel)))
    a = ang(min(1.0, max(0.0, (f - go) / (rel - go))))
    h = R * (math.sin(a) - math.sin(ang(1))) - over * (1 - v) ** 2
    up = (R * (math.cos(ang(1)) - math.cos(a)) + SW_UP) * (1 - v)
    return 0.62 * h, -0.78 * h, up


SW_UP = -0.15
HB = RP(H, -0.55, 0.80)  # Ben's head
PH_ = RP(H, -0.55, 1.62)  # Peter's face over it
ML = lambda y, xu=MX: (LO[0] + xu * U, LO[1], y)

# (a face in a close-up ends above the captions, which sit at 0.745 of the height: its chin at 0.70 or higher)
SHOTS = [
    # ---- the hook (the owner on v4: "make the hook a little bit stronger ... give the people a reason to actually stay"): he holds on
    # to a Spider-Man who is going; the mask, as big as the screen; on the word "dust" it bursts in his hands; and he is alone
    dict(n="h1", set="roof", a=0, b=22, cards=[peter, hben, hash_], look=RP(H, -0.42, 0.98), look1=RP(H, -0.45, 1.12), fh=(1.36, 1.16), lens=24, az=(-9, -1), el=(5, 1), roll=(-8, -3), ease="out"),
    dict(n="h2", set="roof", a=22, b=DU - 2, cards=[peter, hben, hash_], look=RP(H, -0.52, 0.66), look1=RP(H, -0.6, 0.66), fh=(0.66, 0.5), lens=30, az=(10, 3), el=(9, 5), roll=(8, 2), ease="in_"),
    dict(n="h3", set="roof", a=DU - 2, b=DU + 18, cards=[peter, hben, hash_], look=RP(H, -0.62, 1.38), look1=RP(H, -0.72, 1.66), fh=(1.75, 1.3), lens=(18, 20), az=(-34, -26), el=(-8, -5), roll=(-7, -2), shake=[(DU + 1, 0.035)], burst=[(DU, RP((H[0], -0.10), -0.45, 0.85), "ash")]),
    dict(n="h4", set="roof", a=DU + 18, b=three, cards=[peter, hash_], look=RP(H, -0.5, 2.0), look1=RP(H, -0.66, 1.74), fh=(3.7, 1.2), lens=(18, 24), az=(26, 8), el=(4, -2), roll=(5, 0), ease="io"),
    # ---- the Scarlet Spider lands on us; then the other two, already moving
    dict(n="t1", set="roof", a=three, b=three + 26, cards=[dict(take="intro", part="scarlet", at=(1.55, 1.5))], look=(1.0, 1.5, 1.5), look1=(1.0, 1.5, 1.0), fh=(3.6, 2.5), lens=16, az=(-14, -6), el=(-14, -8), roll=(8, 2), shake=[(three + 6, 0.03)], burst=[(three + 6, (1.0, 1.35, 0.05), "gravel")]),
    dict(n="t2", set="roof", a=three + 26, b=three + 46, cards=[dict(take="intro", part="scarlet", at=(1.55, 1.5))], look=(1.0, 1.5, 1.5), fh=(1.0, 0.8), lens=32, az=(9, 4), el=(-4, -2), roll=(-6, -2)),
    dict(n="t3", set="street", a=three + 46, b=W("three", "just"), cards=[off(nman, suit + 34 - (three + 46))], look=SP(SH, 0.5, 2.6), fh=(1.25, 0.85), lens=24, base=0, az=(-16, -6), el=(-8, -3), roll=(8, 3), z=0.15),
    dict(n="t4", set="lab", a=W("three", "just"), b=noir, cards=[off(s99, mig + 14 - W("three", "just"))], look=ML(1.45), fh=(2.2, 1.45), lens=(16, 20), az=(14, 4), el=(-12, -5), roll=(-9, -2), shake=[(W("three", "just") + 23, 0.02)]),
    # ---- Spider-Man Noir comes down into the rain
    dict(n="n1", set="street", a=noir, b=noir + 32, cards=[dict(take="noir", part="noir", at=RD, mv=swing)], look=(RD[0], RD[1], 1.2), path=lambda f: (RD[0] + swing(f)[0] + 0.12 * swing(f)[0], RD[1] + 0.5 * swing(f)[1], 1.15 + 0.62 * swing(f)[2] + 0.3 * smooth((noir + 30 - f) / 14)), fh=(2.6, 3.0), lens=(26, 18), az=(-8, 0), el=(-14, -8), roll=(7, 0)),
    dict(n="n2", set="street", a=noir + 32, b=noir + 58, cards=[dict(take="noir", part="noir", at=RD)], look=(RD[0], RD[1], 0.45), look1=(RD[0], RD[1], 1.5), fh=(1.9, 1.35), lens=18, az=(10, 3), el=(-6, -10), roll=(-5, 0), ease="io", shake=[(noir + 32, 0.03)], burst=[(noir + 32, (RD[0], RD[1] - 0.15, 0.03), "water")]),
    dict(n="n3", set="street", a=noir + 58, b=idol, cards=[dict(take="noir", part="noir", at=RD)], look=(-0.2, 9.0, 2.3), look1=(-0.2, 9.0, 2.0), fh=(7.4, 5.6), lens=22, az=(7, 2), el=(-3, -2), roll=(3, 0)),
    # ---- the bite, the statue, the suit
    dict(n="i1", set="street", a=idol, b=idol + 19, cards=[off(kid, -6)], look=SP(SH, 0.68, 2.22), fh=(0.95, 0.72), lens=26, base=0, az=(10, 4), el=4, roll=(-7, -2), z=0.15, snap=[(idol + 6, 1.35, 4)], shake=[(idol + 6, 0.02)]),
    dict(n="i2", set="street", a=idol + 19, b=idol + 39, cards=[off(kid, -8)], look=SP(SH, 0.0, 2.43), fh=(1.35, 0.95), lens=20, base=0, az=(-14, -5), el=(-6, -2), roll=(9, 3), z=0.15),
    dict(n="i3", set="street", a=idol + 39, b=st, cards=[off(kid, 0)], look=SP(SH, -0.08, 2.15), look1=SP(SH, -0.13, 2.05), fh=(1.7, 1.28), lens=26, base=0, az=(-8, 4), el=(8, 2), roll=(-4, 3), z=0.15),
    dict(n="i4", set="street", a=st, b=suit + 6, cards=[off(kid, 0)], look=SP(SH, -0.3, 0.95), look1=SP(SH, -0.35, 0.4), fh=(1.7, 1.25), lens=16, base=0, az=(16, 9), el=(-3, 4), roll=(6, 2), z=0.15, ease="out", shake=[(st + 12, 0.022)], burst=[(st + 12, SP((SH[0] + 0.1, SH[1]), -0.5, 0.08), "gold")]),
    dict(n="s1", set="street", a=suit + 6, b=suit + 40, cards=[nman], look=SP(SH, 0.5, 0.5), look1=SP(SH, 0.52, 2.62), fh=(1.35, 1.0), lens=22, base=0, az=(-18, -4), el=(-3, -6), roll=(-5, 0), z=0.15, ease="io"),
    dict(n="s2", set="street", a=suit + 40, b=vult - 14, cards=[nman], look=SP(SH, 0.75, 2.25), look1=SP(SH, 0.62, 2.4), fh=(1.4, 1.05), lens=26, base=0, az=(12, 5), el=(3, 0), roll=(6, 2), z=0.15),
    dict(n="s3", set="street", a=vult - 14, b=vult + 4, cards=[nman], look=SP(SH, 0.5, 2.1), fh=(2.7, 2.1), lens=16, base=0, az=(-12, -5), el=(-15, -12), roll=(-7, -3), z=0.15),
    # ---- the Vulture (the owner on v4: "it showed the punch, then a cut ... I didn't fully get what even happened": he has her by the
    # wrist, both in the picture; then ONE take from Noir coming down to the Vulture out cold in the crates; then the two of them)
    dict(n="v1", set="street", a=vult + 4, b=WENT, cards=[mv], look=SP(VU, 0.9, 2.45), path=lambda f: SP(VU, vwalk(f) - 0.12, 2.42), fh=(1.75, 1.3), lens=18, base=0, az=(16, 8), el=(-9, -6), roll=(8, 4), z=0.15),
    dict(n="v2", set="street", a=WENT, b=hit - 12, cards=[mv], look=SP(VU, -0.98, 1.95), look1=SP(VU, -1.5, 2.02), fh=(3.0, 1.75), lens=20, base=0, az=(-16, -9), el=(-5, -3), roll=(-6, -2), z=0.15, shake=[(W("vulture", "after"), 0.02)]),
    dict(n="v3", set="street", a=hit - 12, b=hit + 32, cards=[mv, vno], look=SP(VU, -0.9, 2.1), path=[(hit - 12, SP(VU, -1.0, 2.25)), (hit - 1, SP(VU, -0.7, 2.3)), (hit + 3, SP(VU, -0.6, 2.35)), (hit + 13, SP(VU, 1.15, 1.95)), (hit + 32, SP(VU, 1.34, 1.55))],
         fh=4.1, zoom=[(hit - 12, 0.86), (hit - 1, 0.86), (hit + 3, 0.72), (hit + 11, 1.12), (hit + 32, 1.16)], lens=18, base=0, az=(7, -5), el=(-6, -4), roll=(5, -2), z=0.15, ease="lin",
         shake=[(hit, 0.04), (hit + 12, 0.045)], burst=[(hit, SP((VU[0] + 0.12, VU[1]), -0.25, 1.95), "water"), (hit + 12, SP((VU[0] - 0.1, VU[1]), 2.0, 1.7), "wood")], crates=(hit + 12, VU[0], 7.32)),
    dict(n="v4", set="street", a=hit + 32, b=mig, cards=[off(mv, 2), off(vno, 2)], look=SP(VU, -1.05, 2.2), fh=(2.45, 2.1), lens=22, base=0, az=(-12, -5), el=(-3, -1), roll=(-5, -1), z=0.15),
    # ---- Spider-Man 2099, and the man he was
    dict(n="m1", set="lab", a=mig, b=mig + 24, cards=[s99], look=ML(1.52, MX + 0.12), look1=ML(1.6, MX + 0.06), fh=(1.5, 1.1), lens=20, az=(-15, -6), el=(-8, -4), roll=(7, 2)),
    dict(n="m2", set="lab", a=mig + 24, b=SCI - 3, cards=[s99], look=ML(1.4), fh=(2.4, 1.9), lens=16, az=(12, 5), el=(-13, -9), roll=(-7, -2), shake=[(mig + 37, 0.025)]),
    dict(n="m3", set="lab", a=SCI - 3, b=W("miguel", "miguel"), cards=[lboss], look=ML(1.55, MX - 0.38), look1=ML(1.62, MX - 0.12), fh=(1.5, 1.2), lens=24, az=(14, 5), el=(-5, -2), roll=(5, 0)),
    dict(n="m4", set="lab", a=W("miguel", "miguel"), b=boss, cards=[lboss], look=ML(1.6, MX + 0.1), look1=ML(1.55, MX + 0.55), fh=(1.35, 2.0), lens=22, az=(-12, 6), el=(-2, -4), roll=(-4, 0), ease="io"),
    # ---- the boss and the glass
    dict(n="b1", set="lab", a=boss, b=boss + 23, cards=[lboss], look=ML(1.55, 2.85), fh=(1.6, 1.25), lens=20, az=(12, 4), el=(-8, -5), roll=(-7, -2)),
    # (one picture for the glass: out of the boss's hand, up, and at his lips)
    dict(n="b2", set="lab", a=boss + 23, b=HOOK2, cards=[lboss], look=ML(1.24, 2.3), path=[(boss + 23, ML(1.24, 2.35)), (boss + 28, ML(1.26, 2.25)), (boss + 46, ML(1.6, MX + 0.2)), (HOOK2, ML(1.64, MX + 0.12))], fh=(1.05, 0.95), lens=24, az=(-14, -4), el=(3, -4), roll=(6, -3)),
    dict(n="b4", set="lab", a=HOOK2, b=HOOK2 + 14, cards=[lboss], look=ML(1.45, MX + 0.05), fh=(1.75, 1.7), lens=18, az=(9, 5), el=(4, 0), roll=(8, 3), snap=[(HOOK2 + 1, 1.3, 4)], shake=[(HOOK2 + 1, 0.025)]),
    dict(n="b5", set="lab", a=HOOK2 + 14, b=rs, cards=[lboss], look=ML(0.3, MX + 0.55), fh=(1.0, 0.8), lens=16, az=(-14, -8), el=(3, 4), roll=(-5, 0), shake=[(HOOK2 + 17, 0.02)], burst=[(HOOK2 + 17, ML(0.04, MX + 0.72), "glass")]),
    # ---- the machine
    dict(n="r1", set="lab", a=rs, b=rs + 27, cards=[lboss], look=ML(1.2), path=lambda f: ML(1.3, run_x(f) + 0.15), fh=(2.5, 2.2), lens=16, az=(24, -14), el=(-7, -5), roll=(-6, 4), turn=0.6),
    dict(n="r2", set="lab", a=rs + 27, b=rg, cards=[lboss], look=(TK[0] + 0.25, TK[1], 1.5), look1=(TK[0], TK[1], 2.1), fh=(3.9, 1.1), lens=(16, 24), az=(-18, -4), el=(-13, -3), roll=(8, 0), turn=0.4, ease="io", shake=[(rs + 57, 0.02)]),
    dict(n="g1", set="lab", a=rg, b=rg + 18, cards=[dict(take="rig", part="delgato", at=(-4.3, 0.9), base=-55.8)], look=(-4.35, 0.9, 1.5), fh=(1.45, 1.05), lens=22, base=-55.8, az=(14, 4), el=(-9, -6), roll=(7, 2), red=1),
    dict(n="g2", set="lab", a=rg + 18, b=W("rigged", "with"), cards=[], look=(-5.13, 0.6, 1.85), path=[(rg + 18, (-5.13, 0.6, 1.85)), (rg + 28, (-5.13, 0.62, 1.85)), (rg + 35, (-5.13, 2.1, 1.85))], fh=(1.35, 1.05), lens=20, base=0, az=(-24, -8), el=(-6, 0), roll=(-8, 0), red=1),
    dict(n="g3", set="lab", a=W("rigged", "with"), b=W("rigged", "genes"), cards=[lboss], look=(TK[0], TK[1], 2.05), fh=(1.5, 1.0), lens=22, az=(-12, -4), el=(-7, -2), roll=(9, 3), turn=0.4, shake=[(rg + 46, 0.03), (rg + 56, 0.02)], red=1),
    dict(n="g4", set="lab", a=W("rigged", "genes"), b=fg, cards=[lboss], look=(TK[0], TK[1], 1.9), fh=(4.2, 3.2), lens=16, az=(18, 8), el=(-11, -10), roll=(-9, -3), turn=0.4, shake=[(rg + 68, 0.02), (rg + 78, 0.03)], red=1, burst=[(rg + 68, (TK[0], TK[1] - 0.9, 3.4), "spark"), (rg + 78, (TK[0], TK[1] - 0.9, 0.7), "spark")]),
    # ---- out of it: fangs and claws
    dict(n="f1", set="lab", a=fg, b=fg + 25, cards=[dict(m2, mv=lambda f: (0, -1.6 * smooth((f - JUMP) / 8)))], look=(TK[0], TK[1] - 0.8, 1.45), look1=(TK[0], TK[1] - 1.6, 0.95), fh=(3.4, 2.4), lens=16, az=(-13, -4), el=(-13, -8), roll=(8, 0), turn=0.4, shake=[(JUMP + 8, 0.035)], burst=[(JUMP + 8, (TK[0], TK[1] - 1.75, 0.04), "steam")]),
    dict(n="f2", set="lab", a=fg + 25, b=W("fangs", "and", 1), cards=[dict(m2, at=(LO[0], LO[1] - 1.6))], look=(TK[0], TK[1] - 1.6, 1.53), fh=(1.05, 0.72), lens=24, az=(9, 3), el=(-7, -3), roll=(-7, -2), shake=[(fw_ - 5, 0.015)]),
    dict(n="f3", set="lab", a=W("fangs", "and", 1), b=ben, cards=[dict(m2, at=(LO[0], LO[1] - 1.6))], look=(TK[0], TK[1] - 1.6, 1.52), fh=(1.75, 1.25), lens=16, az=(-12, -4), el=(-9, -4), roll=(6, 0)),
    # ---- the copy
    dict(n="c1", set="roof", a=ben, b=W("ben", "ben") - 8, cards=two_men, look=(CO[0], CO[1], 1.5), look1=RP(CO, 0.0, 2.35), fh=(2.8, 1.75), lens=(20, 24), az=(-18, -2), el=(-6, 0), roll=(-5, 3), ease="io", shake=[(ben + 31, 0.012)]),
    dict(n="c3", set="roof", a=W("ben", "ben") - 8, b=ex, cards=apart(two_men), look=(CO[0], CO[1], 1.42), fh=(2.5, 2.9), lens=18, az=(11, 4), el=(-8, -6), roll=(-6, 0), snap=[(W("ben", "ben") - 6, 1.22, 4)], shake=[(W("ben", "ben") - 5, 0.015)]),
    dict(n="e1", set="roof", a=ex, b=W("exile", "five"), cards=[apart(two_men)[0], dict(apart(two_men)[1], mv=lambda f: (0, -0.9 * smooth((f - ex) / 40)))], look=(0.0, 1.2, 1.45), fh=(2.6, 2.2), lens=18, az=(-14, -4), el=(-6, -4), roll=(5, 0)),
    dict(n="e2", set="roof", a=W("exile", "five"), b=tst, cards=[dict(two_men[1], off=10, mv=lambda f: (0.012 * (f - W("exile", "five")), -0.016 * (f - W("exile", "five"))))], look=(0.24, 1.1, 1.3), look1=(0.86, 0.3, 1.56), fh=(3.4, 1.15), lens=(18, 26), az=(44, 30), el=(-6, -4), roll=(-5, 1), ease="io", night=1),
    # ---- the test, and the suit
    dict(n="x1", set="roof", a=tst, b=W("test", "test"), cards=[fpeter, off(fscar, 0), fpaper], look=RP(H, -0.45, 1.95), look1=RP(H, -0.2, 2.05), fh=(3.6, 2.9), lens=20, az=(12, 4), el=(-6, -4), roll=(-5, 0)),
    dict(n="x2", set="roof", a=W("test", "test"), b=W("test", "he"), cards=[off(fpeter, -4), off(fscar, -4), off(fpaper, -4)], look=RP(H, 0.3, 2.12), fh=(0.95, 0.72), lens=30, az=(-7, 2), el=(6, 2), roll=(6, 1)),
    dict(n="x3", set="roof", a=W("test", "he"), b=qt, cards=[fscar], look=RP(H, 0.8, 2.47), fh=(1.25, 0.85), lens=22, az=(-46, -36), el=(-7, -4), roll=(-6, -1), snap=[(REAL + 1, 1.22, 4)]),
    dict(n="q1", set="roof", a=qt, b=W("quit", "and"), cards=[fpeter, fscar], look=RP(H, -0.87, 2.35), path=quit_, fh=(1.5, 1.35), lens=22, az=(42, 34), el=(-6, -3), roll=(5, 0)),
    dict(n="q2", set="roof", a=W("quit", "and"), b=DZ + 16, cards=[dict(fscar, fade=[(DZ + 2, 1), (DZ + 8, 0)]), dict(fben, at=(H[0], -0.035), fade=[(DZ - 4, 0), (DZ + 4, 1)])], look=RP(H, 0.8, 1.95), look1=RP(H, 0.8, 2.2), fh=(1.75, 1.3), lens=22, az=(-15, -5), el=(8, 1), roll=(-5, 0)),
    dict(n="q3", set="roof", a=DZ + 16, b=gl, cards=[fben], look=RP(H, 0.8, 2.0), fh=(2.9, 2.2), lens=16, az=(42, 30), el=(-17, -12), roll=(7, 1)),
    # ---- the glider
    dict(n="l1", set="roof", a=gl, b=gl + 24, cards=[gob], look=RP(H, 4.6, 4.0), path=[(gl - 1, RP(H, 4.95, 5.2)), (gl + 24, RP(H, 3.35, 4.9))], fh=(2.7, 2.2), lens=18, az=(-10, 2), el=(-9, -4), roll=(-16, -8)),
    dict(n="l2", set="roof", a=gl + 24, b=got - 2, cards=[fpeter, fben, gob], look=RP(H, 0.6, 2.0), look1=RP(H, 0.9, 1.9), fh=(4.1, 3.3), lens=16, az=(10, 3), el=(-11, -8), roll=(8, 2)),
    dict(n="l3", set="roof", a=got - 2, b=op, cards=[fpeter, fben, gob], look=RP(H, 1.35, 1.95), look1=RP(H, 0.9, 1.35), fh=(2.0, 2.4), lens=18, az=(-8, -3), el=(-7, -4), roll=(-10, 0), shake=[(got, 0.05), (got + 16, 0.03)], burst=[(got, RP((H[0], -0.12), 1.35, 2.0), "spark"), (got + 16, RP((H[0], -0.2), 0.9, 0.05), "gravel")]),
    # ---- the end
    dict(n="o1", set="roof", a=op, b=op + 28, cards=[fpeter, fben], look=RP(H, -0.6, 1.5), look1=RP(H, -0.4, 1.2), fh=(3.0, 2.1), lens=18, az=(16, 5), el=(-7, -3), roll=(6, 0)),
    dict(n="o2", set="roof", a=op + 28, b=end, cards=[fpeter, fben], look=RP(H, -0.6, 1.4), look1=RP(H, -0.5, 1.5), fh=(1.6, 1.2), lens=28, az=(-40, -30), el=(3, 0), roll=(-3, 0)),
    dict(n="w1", set="roof", a=end, b=copy - 6, cards=[fpeter, fben], look=RP(H, 0.0, 2.1), look1=RP(H, -0.2, 1.7), fh=(4.6, 3.3), lens=20, az=(44, 32), el=(-5, -2), roll=0, ease="lin"),
    # (the last frame is the first: the same framing, the same moment of the same mask going)
    dict(n="w2", set="roof", a=copy - 6, b=OUT, cards=[fpeter, dict(fben, erode=((copy - 6, 0), (OUT, 62))), dict(take="finale", part="ash", at=(H[0], -0.05), plain=True)], look=RP(H, -0.42, 0.98), fh=(1.75, 1.36), lens=24, az=(2, -9), el=(0, 5), roll=(-2, -8), ease="io"),
]
if os.environ.get("THUMBS"):  # the thumbnail's own pictures: THUMBS=1, then the card script and cut.py with --still (sharp, three frames each)
    TC = (0.6, 1.2)  # where they stand
    SHOTS = [
        # the title's picture: Peter's face, and the mask half gone in his arms
        dict(n="tA", set="roof", a=12, b=25, cards=[peter, hben, hash_], look=RP(H, -0.45, 1.12), fh=1.34, lens=28, az=-5, el=3, roll=-4),
        dict(n="tB", set="roof", a=24, b=37, cards=[peter, hben, hash_], look=RP(H, -0.42, 0.80), fh=0.74, lens=32, az=8, el=7, roll=6),
        # the three of them on the roof, the Scarlet Spider in front
        *[dict(n=n, set="roof", a=three + 30, b=three + 43, cards=[
            dict(off(nman, suit + 44 - (three + 30)), at=(TC[0] - w - 0.65 * U, TC[1] + 0.34), z=0.10, base=-90),
            dict(off(s99, mig + 12 - (three + 30)), at=(TC[0] + w - 1.70 * U, TC[1] + 0.30), z=0.10, base=-90),
            dict(take="intro", part="scarlet", at=(TC[0] + 0.38, TC[1]))], look=(TC[0], TC[1], lz), fh=fh, lens=26, az=0, el=-9, roll=0, turn=0) for n, w, fh, lz in (("tD", 0.42, 2.1, 1.22),)],
    ]
for s_, n_ in zip(SHOTS, [] if os.environ.get("THUMBS") else SHOTS[1:]):
    assert s_["b"] == n_["a"], ("a gap between shots", s_["n"], s_["b"], n_["n"], n_["a"])
assert os.environ.get("THUMBS") or SHOTS[0]["a"] == 0 and SHOTS[-1]["b"] == OUT
for s_ in SHOTS:
    assert 7 <= s_["b"] - s_["a"], ("too short", s_["n"], s_["b"] - s_["a"])
    s_["cards"] = [dict(k, id=f"{s_['n']}-{k['part']}") for k in s_["cards"]]

if __name__ == "__main__":
    L = [s["b"] - s["a"] for s in SHOTS]
    print(len(SHOTS), "shots;", "median", sorted(L)[len(L) // 2] / 30, "s; longest", max(L) / 30, "s")
    for s in SHOTS:
        print(s["n"], s["set"], s["a"], s["b"], [(k["id"], tuple(round(v, 1) for v in window(s, k)[0]), round(window(s, k)[1], 2)) if window(s, k) else (k["id"], None) for k in s["cards"]])
