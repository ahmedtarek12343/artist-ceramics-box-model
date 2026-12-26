# The Spider-Man variants Short, filmed (run from histroic-shorts/):
#   blender -b --factory-startup -P blender/spider/film.py -- <roofA | street | lab | roofB> <out root> [scale % 50] [samples 16] [frames, or -] [blur steps 3]
# frames: nothing = the whole sequence into <root>/<seq>/fr/####.png (the film frame); "a-b" = that part of it; "f,f,f" = stills into
# <root>/<seq>/st/. One set and ONE travelling camera per sequence (doom/cam.py: it lands, holds with a slow push, travels eased);
# the card takes (scripts/spider_takes.py) stand in the set where the story puts them. A change of costume on the same spot is two
# cards faded over each other; a change of place is a dissolve in the comp on a shape both pictures share (a lamp's globe, a head).
# Every frame number comes from the timeline's cues.
import json
import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "cards"), os.path.join(HERE, "..", "looktest"), os.path.join(HERE, "..", "lib")]
sys.path.append(os.path.join(HERE, "..", "doom"))
import cards
import kit
import mats
import sets
import world
import cam as camlib

ROOT = os.path.join(HERE, "..", "..")
T = json.load(open(os.path.join(ROOT, "src", "data", "spidervariants.timeline.json"), encoding="utf-8"))
C = T["cues"]
Wd = lambda line, word: next(round(w["t"] * 30) for l in T["lines"] if l["id"] == line for w in l["words"] if w["w"].lower().strip(".,") == word)
TK = os.path.join(ROOT, "out", "spider", "takes")
U = 0.61  # metres a card unit (src/data/spidertake.layout.json)
HEAD = 1.62  # the middle of a standing hero's head, metres over his feet

A = sys.argv[sys.argv.index("--") + 1:]
SEQ, OUT = A[0], os.path.abspath(A[1])
SCALE, SPP = int(A[2]) if len(A) > 2 else 50, int(A[3]) if len(A) > 3 else 16
WHAT = A[4] if len(A) > 4 else ""
STEPS = int(A[5]) if len(A) > 5 else 3


def keys(idb, path, pts, index=-1, ease=False):
    """Key idb.path on every frame from the first of pts [(frame, value)] to the last: straight between them (ease: eased)."""
    for (f0, v0), (f1, v1) in zip(pts, pts[1:]):
        for f in range(f0, f1 + 1):
            u = (f - f0) / max(1, f1 - f0)
            v = v0 + (v1 - v0) * (camlib.smoother(u) if ease else u)
            if index < 0:
                setattr(idb, path, v)
            else:
                getattr(idb, path)[index] = v
            idb.keyframe_insert(path, index=index, frame=f)


def gate(o):
    """A value between the card's own alpha and what is drawn of it: 1 = all of it. Returns (the value node's socket, the node tree)."""
    nt = o.data.materials[0].node_tree
    N, L = nt.nodes, nt.links
    mix = next(n for n in N if n.type == "MIX_SHADER")
    src = mix.inputs[0].links[0].from_socket
    val = N.new("ShaderNodeValue")
    val.outputs[0].default_value = 1.0
    mul = N.new("ShaderNodeMath")
    mul.operation = "MULTIPLY"
    L.new(src, mul.inputs[0])
    L.new(val.outputs[0], mul.inputs[1])
    L.new(mul.outputs[0], mix.inputs[0])
    return val.outputs[0], nt, mul, mix


def erode(o, *clock):
    """Ben turns to dust from the feet to the head, on the clock the take's ash is drawn with (SpiderTakes.tsx, Ash and ASH: a place
    u of the way from his feet, at card x = 2.2, to his head, at -0.6, lets go at t = 72 u + 14 noise). `clock`: (film frame, t) pairs."""
    _, nt, mul, mix = gate(o)
    N, L = nt.nodes, nt.links
    co = N.new("ShaderNodeTexCoord")
    sep = N.new("ShaderNodeSeparateXYZ")
    L.new(co.outputs["Object"], sep.inputs[0])
    u72 = N.new("ShaderNodeMath")
    u72.operation = "MULTIPLY_ADD"
    L.new(sep.outputs["X"], u72.inputs[0])
    u72.inputs[1].default_value, u72.inputs[2].default_value = -72 / (2.8 * U), 2.2 * 72 / 2.8
    nz = N.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 26.0
    L.new(co.outputs["Object"], nz.inputs["Vector"])
    add = N.new("ShaderNodeMath")
    add.operation = "MULTIPLY_ADD"
    L.new(nz.outputs[0], add.inputs[0])
    add.inputs[1].default_value = 14.0
    L.new(u72.outputs[0], add.inputs[2])
    t = N.new("ShaderNodeValue")
    alive = N.new("ShaderNodeMath")
    alive.operation = "GREATER_THAN"
    L.new(add.outputs[0], alive.inputs[0])
    L.new(t.outputs[0], alive.inputs[1])
    m2 = N.new("ShaderNodeMath")
    m2.operation = "MULTIPLY"
    L.new(mul.outputs[0], m2.inputs[0])
    L.new(alive.outputs[0], m2.inputs[1])
    L.new(m2.outputs[0], mix.inputs[0])
    # what is about to go turns to ash first: its colour drains over the last frames before it lets go
    em = next(n for n in N if n.type == "EMISSION")
    left = N.new("ShaderNodeMath")
    left.operation = "SUBTRACT"
    L.new(add.outputs[0], left.inputs[0])
    L.new(t.outputs[0], left.inputs[1])
    fr = N.new("ShaderNodeMapRange")
    L.new(left.outputs[0], fr.inputs["Value"])
    fr.inputs["From Min"].default_value, fr.inputs["From Max"].default_value = 0.0, 11.0
    fr.inputs["To Min"].default_value, fr.inputs["To Max"].default_value = 1.0, 0.0
    hs = N.new("ShaderNodeHueSaturation")
    src = em.inputs["Color"].links[0].from_socket
    hs.inputs["Saturation"].default_value, hs.inputs["Value"].default_value = 0.12, 1.25
    L.new(fr.outputs["Result"], hs.inputs["Fac"])
    L.new(src, hs.inputs["Color"])
    L.new(hs.outputs["Color"], em.inputs["Color"])
    step = lambda p, q: (q[1] - p[1]) / (q[0] - p[0])  # (a frame more at each end, at the same speed, for the blur)
    first, last = clock[0], clock[-1]
    keys(t.outputs[0], "default_value", [(first[0] - 1, first[1] - step(*clock[:2])), *clock[1:-1], (last[0] + 1, last[1] + step(*clock[-2:]))])


def place(S, spec, Tset):
    d = os.path.join(TK, spec["take"])
    first = json.load(open(os.path.join(d, "range.json")))["first"]
    at = Vector((spec["at"][0], spec["at"][1], spec.get("z", S["z"]) + 0.02))
    toward = Vector((*spec["toward"], 0)) if "toward" in spec else at + Vector(S["face"])
    o = cards.card(d, at, toward, frame0=first, own=Tset.get("own", "#2A3350"), name=spec["take"])
    if not spec.get("plain"):
        R = dict(Tset.get("rim", {}))
        if "light" in R:
            R["light"] = bpy.data.objects[R["light"]]
        cards.rim_from(o, **R)
    a, b = spec["show"]
    for f, h in ((a - 1, True), (a, False), (b, False), (b + 1, True)):
        o.hide_render = h
        o.keyframe_insert("hide_render", frame=f)
    if "erode" in spec:
        f0, f1, t0, t1 = spec["erode"]
        erode(o, (f0, t0), (f1, t1))
    if "fade" in spec:
        v = gate(o)[0] if "erode" not in spec else next(n for n in o.data.materials[0].node_tree.nodes if n.type == "VALUE").outputs[0]
        keys(v, "default_value", spec["fade"])
    if "move" in spec:  # [(frame, (dx, dy))]: the card walks in depth or sideways, in metres from where it was put
        for i in (0, 1):
            keys(o, "location", [(f, at[i] + m[i]) for f, m in spec["move"]], index=i)
    return o


def view(look, d, az, el, base):
    a, e = math.radians(base + az), math.radians(el)
    return Vector(look) + d * Vector((math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e)))


def shots(base, rows):
    """rows: (lands, leaves, what it looks at, from how far, round to the side in degrees, up in degrees, lens, push in metres a frame)."""
    out = []
    for a, b, look, d, az, el, lens, push in rows:
        p = view(look, d, az, el, base)
        out.append(camlib.F(a, b, tuple(p), tuple(look), lens, vel=tuple((Vector(look) - p).normalized() * push)))
    return out


RP = lambda o, xu, yu: (o[0] + U * xu, o[1], U * yu)  # a place on a roof or lab take (it faces -y): card units to the world
H = (-0.25, 0.0)  # the roof: where the hook's take and the finale's stand (the same place: the Short loops)
SX_ = H[0] + 0.8 * U  # where the Scarlet Spider stands in both roof takes


def roofA():
    IN = (1.55, 1.5)  # the Scarlet Spider lands at x = 1.0, in front of the stair door and under its lamp
    G = (1.0, 4.3, 2.58)  # that lamp's globe (sets.py): the street's lamp takes its place
    return dict(set="roof", range=(0, C["noir"] + 3), base=-90, face=(0, -10, 0), z=0.0, cards=[
        dict(take="hook-peter", at=(H[0], H[1] + 0.03), show=(0, 196)),
        dict(take="hook-ben", at=(H[0], H[1] - 0.02), show=(0, 72), erode=(0, 72, 19, 91)),
        dict(take="hook-ash", at=(H[0], H[1] - 0.04), show=(0, 196), plain=True),
        dict(take="intro-scarlet", at=IN, show=(C["three"] - 20, C["noir"] + 3)),
    ], cam=[  # (a face sits in the upper third and the floor under the caption band, y 0.70 to 0.78 of the picture)
        (-10, -10, RP(H, 0.3, 0.55), 4.3, -8, 3, 26, 0),
        (30, C["clone"] - 18, RP(H, -0.1, 0.5), 2.7, -4, 2, 26, 0.004),  # the dust takes him, feet first
        (C["clone"] + 2, C["three"] - 24, RP(H, -0.75, 0.95), 2.3, 8, 1, 26, 0.003),  # Peter: a hand up after the ash, then his empty hands
        (C["three"] - 3, C["three"] + 36, (1.0, 1.5, 1.2), 4.6, -6, 1, 26, 0.006),  # the Scarlet Spider comes down
        (C["three"] + 54, C["three"] + 84, (1.0, 1.5, 1.2), 2.7, 14, -2, 26, 0.003),  # he looks up, a web goes up, and it takes him
        (C["noir"] - 5, C["noir"] + 7, G, 1.6, 6, -6, 26, 0.004),  # up after him to the lamp over the door
    ])


def street():
    G = (-3.85, 4.2, 4.28)  # the key lamp's globe
    v, hit = C["vulture"], C["finished"]
    return dict(set="street", range=(C["noir"] - 5, C["miguel"] + 8), base=0, face=(10, 0, 0), z=0.15, cards=[
        dict(take="noir-noir", at=(-4.05, 4.2), z=0.0, show=(C["noir"] - 5, C["idol"] - 12)),  # (on the road, just behind the globe)
        dict(take="idol-kid", at=(-7.2, 2.0), show=(C["idol"] - 24, C["suit"] + 4), fade=[(C["suit"] - 4, 1), (C["suit"] + 4, 0)]),
        dict(take="idol-noir", at=(-7.19, 2.0), show=(C["suit"] - 4, v + 16), fade=[(C["suit"] - 4, 0), (C["suit"] + 4, 1)]),
        dict(take="vulture-mayvult", at=(-7.0, 6.2), show=(v - 8, C["miguel"] + 8)),
        dict(take="vulture-noir", at=(-6.98, 6.2), show=(hit - 29, C["miguel"] + 8)),
    ], cam=[
        (C["noir"] - 9, C["noir"] + 11, G, 2.72, 6, -6, 26, -0.003),
        (C["noir"] + 34, C["idol"] - 26, (-4.05, 4.2, 1.0), 4.2, 4, -3, 26, 0.004),  # he comes down off it
        (C["idol"] - 8, C["statue"], (-7.2, 2.05, 1.3), 2.8, -4, 2, 26, 0.002),  # years before, at the shop door: the statue
        (C["suit"] - 8, C["suit"] + 32, (-7.2, 2.3, 1.15), 3.6, -12, 1, 26, 0.003),  # the same spot: the suit
        (C["suit"] + 44, v - 12, (-7.2, 2.52, 1.42), 2.35, 6, -2, 26, 0.002),  # his face, and the hand that was bitten: open, a fist
        (v + 12, hit - 10, (-7.0, 5.7, 1.0), 5.0, 3, 1, 26, 0.003),  # the Vulture and Aunt May
        (hit - 2, hit + 6, (-7.0, 6.24, 1.25), 4.5, 3, 1, 32, 0),  # one push on the hit
        (C["miguel"] - 4, C["miguel"] + 10, (-6.98, 6.2 - 0.4 * U, 0.15 + HEAD), 1.5, 0, 0, 26, 0.004),  # his face: the next one's mask
    ])


def lab():
    LO = (0.9, 3.5)  # the take's own x = 0: Miguel stands at x = 1.9, the tank's middle is at x = -0.5
    MXw = LO[0] + 1.64 * U
    SCI = Wd("miguel", "scientist")
    rs, rg, fg = C["reset"], C["rigged"], C["fangs"]
    shut, opens, jump = rs + 46, fg + 2, fg + 14  # (SpiderTakes.tsx RUN1: he is in the tank at rs + 44)
    DC = (-2.6, -1.6)  # where the camera stands for the supervisor at his screens

    def extra():
        g = bpy.data.objects["lab-tankglass"]  # open; shut on him once he is in; open again for him to come out
        sk = [(shut - 1, 0.03), (shut + 12, 1.0), (opens, 1.0), (opens + 10, 0.03)]
        keys(g, "scale", sk, index=2, ease=True)
        keys(g, "location", [(f, 3.2 * (1 - s)) for f, s in sk], index=2, ease=True)
        lt = bpy.data.objects["tank"].data  # the machine runs: the lime light beats
        keys(lt, "energy", [(rg + 46, 300), (rg + 50, 1100), (rg + 56, 450), (rg + 62, 1100), (rg + 70, 500), (rg + 78, 1100), (fg - 4, 700), (fg + 8, 300)])
        red = mats.glow("l-red", "#F01004", 1.2)
        for i, y in enumerate((-0.9, 0.6, 2.1)):  # the screens: a red spider comes up on each as he taps
            gr = sets.Groups()
            sets.ball(gr["red"], (0, 0, -0.05), 0.11, sq=(0.15, 0.85, 1.15))
            sets.ball(gr["red"], (0, 0, 0.12), 0.06, sq=(0.15, 1, 1))
            for sd in (-1, 1):
                for j, (a0, a1) in enumerate(((0.9, 1.3), (0.35, 0.75), (-0.2, -0.75), (-0.75, -1.3))):
                    k = (0, sd * 0.17 * math.cos(a0), 0.0 + 0.17 * math.sin(a0))
                    sets.tube(gr["red"], (0, sd * 0.05, 0.0), k, 0.014, 6)
                    sets.tube(gr["red"], k, (0, sd * 0.29 * math.cos(a1 * 0.9), 0.29 * math.sin(a1)), 0.014, 6)
            o = world.obj(f"rig-spider{i}", gr["red"], red)
            o.location, o.rotation_euler = (-5.135, y, 1.85), (0, math.radians(-8), 0)
            o.visible_shadow = False
            tap = rg + 8 + i * 13
            for ax in range(3):
                keys(o, "scale", [(tap - 1, 0.0), (tap + 3, 1.15), (tap + 6, 1.0)], index=ax)

    return dict(set="lab", range=(C["miguel"], C["ben"] + 2), base=-90, face=(0, -10, 0), z=0.0, extra=extra, cards=[
        dict(take="lab-spider", at=LO, show=(C["miguel"], SCI + 4), fade=[(SCI - 4, 1), (SCI + 4, 0)]),
        dict(take="lab-boss", at=(LO[0], LO[1] + 0.01), show=(SCI - 4, fg + 4), fade=[(SCI - 4, 0), (SCI + 4, 1), (fg - 4, 1), (fg + 4, 0)]),
        dict(take="lab-m2", at=LO, show=(fg - 4, C["ben"] + 2), fade=[(fg - 4, 0), (fg + 4, 1)], move=[(jump, (0, 0)), (jump + 8, (0, -1.6))]),
        dict(take="rig-delgato", at=(-4.3, 0.9), show=(rg - 8, fg + 2), toward=DC),
    ], cam=[
        (C["miguel"] - 6, C["miguel"] + 8, (MXw, 3.5, HEAD), 1.5, 0, 0, 26, -0.004),
        (C["miguel"] + 20, SCI - 8, (MXw, 3.5, 1.05), 4.0, 10, 1, 26, 0.004),  # Spider-Man 2099 shows his claws
        (SCI + 6, SCI + 34, (MXw, 3.5, 1.35), 2.6, -6, 1, 26, 0.002),  # the man in the suit
        (C["boss"] - 6, C["boss"] + 28, (MXw + 0.4, 3.5, 1.25), 3.5, 8, 1, 26, 0.002),  # the boss and the glass
        (C["boss"] + 40, C["boss"] + 82, (MXw + 0.12, 3.5, 1.3), 2.5, -5, 1, 26, 0.002),  # he drinks it, and it bites; then the camera goes with him to the tank
        (rs + 16, rs + 24, (0.55, 3.5, 1.2), 5.2, 2, 0, 26, 0),  # he runs for it
        (rs + 40, rg - 18, (-0.5, 3.5, 1.75), 5.2, -4, -2, 26, 0.004),  # into the tank
        (rg + 6, rg + 58, None, 0, 0, 0, 26, 0.003),  # the supervisor at the screens (placed by hand below)
        (rg + 74, fg + 10, (-0.5, 3.5, 1.6), 4.2, -8, -2, 26, 0.004),  # it runs
        (fg + 26, fg + 46, (-0.5, 1.9, 1.2), 3.2, 6, -2, 26, 0.003),  # out of it: fangs and claws
        (C["ben"] - 12, C["ben"] + 4, (-0.5, 1.9, HEAD - 0.1), 1.5, 0, 0, 26, 0.004),
    ], hand={7: ((DC[0], DC[1], 1.45), (-4.5, 1.0, 1.4))})


def roofB():
    CO = (H[0], 1.6)  # the two Spider-Men stand further back; the one who leaves walks forward to where the last scene is played
    t, q, hit = C["test"], C["quit"], C["caught"]
    dz = q + 44
    ex = C["exile"]
    return dict(set="roof", range=(C["ben"] - 6, C["out"] - 1), base=-90, face=(0, -10, 0), z=0.0, cards=[
        dict(take="clones-spidey", at=CO, show=(C["ben"] - 6, t - 1)),
        dict(take="clones-scarlet", at=(CO[0], CO[1] - 0.02), show=(C["ben"] - 6, t + 5), fade=[(t - 3, 1), (t + 5, 0)], move=[(ex + 16, (0, 0)), (t - 8, (0, -1.6))]),
        dict(take="finale-peter", at=(H[0], H[1] + 0.03), show=(t - 7, C["out"] - 1)),
        dict(take="finale-scarlet", at=(H[0], H[1] - 0.02), show=(t - 3, dz + 4), fade=[(t - 3, 0), (t + 5, 1), (dz - 4, 1), (dz + 4, 0)]),
        dict(take="finale-ben", at=(H[0], H[1] - 0.02), show=(dz - 4, C["out"] - 1), fade=[(dz - 4, 0), (dz + 4, 1)], erode=(C["copy"], C["out"] - 1, 0, C["out"] - 1 - C["copy"])),
        dict(take="finale-paper", at=(H[0], H[1] - 0.03), show=(t - 7, q + 55), plain=True),
        dict(take="finale-goblin", at=(H[0], H[1] - 0.05), show=(C["glider"] - 6, hit + 26)),
        dict(take="finale-ash", at=(H[0], H[1] - 0.04), show=(C["copy"], C["out"] - 1), plain=True),
    ], cam=[
        (C["ben"] - 14, C["ben"] + 2, (SX_, 1.6, HEAD), 1.5, 0, 0, 26, -0.004),
        (C["ben"] + 20, ex - 5, (-0.25, 1.6, 1.2), 3.6, -5, 1, 26, 0.002),  # two of them, moving as one
        (ex + 21, t - 15, (-0.1, 0.9, 1.2), 4.4, 10, 2, 26, -0.002),  # one walks away
        (t - 5, t + 5, (SX_, 0, 1.4), 1.9, -20, 0, 26, 0),  # on him: five years on
        (t + 16, q - 5, (-0.33, 0, 1.25), 3.4, -4, 1, 26, 0.002),  # the test
        (q + 11, q + 25, (-0.4, 0, 1.2), 4.6, 4, 1, 26, 0),  # Peter steps back
        (dz - 3, C["glider"] - 9, (SX_, 0, 1.32), 2.4, 8, 0, 26, 0.002),  # the suit is his
        (C["glider"] + 9, hit - 6, (-0.4, 0, 1.5), 6.4, -3, 1, 26, 0.003),  # the glider
        (hit, hit + 8, (0.2, 0, 1.2), 5.9, -3, 1, 34, 0),
        (C["opinion"] + 13, C["end"] - 11, RP(H, 0.1, 0.8), 3.3, 6, 3, 26, 0.003),  # Peter gets to him
        (C["end"] + 7, C["end"] + 33, RP(H, -0.5, 1.05), 2.1, -2, 2, 26, 0.002),
        (C["out"] + 8, C["out"] + 16, RP(H, 0.3, 0.55), 4.3, -8, 3, 26, 0),  # out to where the Short began
    ])


def acting():
    """The acting test (SpiderTakes.tsx, `acting`): Peter walks in, waves and talks; the Scarlet Spider turns, shrugs, shoves a fist out; a fist bump; both walk off."""
    two = RP(H, 0.1, 2.0)
    return dict(set="roof", range=(0, 300), base=-90, face=(0, -10, 0), z=0.0, cards=[
        dict(take="acting-scarlet", at=(H[0], H[1] + 0.03), show=(0, 300)),
        dict(take="acting-peter", at=(H[0], H[1] - 0.03), show=(0, 300)),
    ], cam=[
        (-10, -10, RP(H, -1.4, 1.7), 6.6, -8, 2, 26, 0),
        (10, 40, RP(H, -0.5, 1.8), 5.6, -5, 2, 26, 0.004),  # he walks in
        (62, 148, two, 5.2, 6, 1, 26, 0.003),  # the wave, and he talks
        (162, 186, RP(H, 1.0, 2.2), 3.7, -9, 0, 26, 0.002),  # her shrug
        (196, 224, RP(H, -0.1, 2.0), 5.6, 3, 1, 26, 0.002),  # the fist, and he jumps
        (236, 252, RP(H, -0.05, 2.15), 4.1, -3, 0, 26, 0.002),  # the bump
        (272, 300, RP(H, 1.2, 1.7), 6.0, -6, 2, 26, 0),  # off they go
    ])


SEQS = dict(roofA=roofA, street=street, lab=lab, roofB=roofB, acting=acting)

if __name__ == "__main__":
    S = SEQS[SEQ]()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = kit.S["sc"] = bpy.context.scene
    Tset = sets.SETS[S["set"]]()
    world.eevee(SPP, SCALE)
    cd = bpy.data.cameras.new("c")
    cd.clip_start, cd.clip_end, cd.sensor_fit, cd.sensor_height = 0.05, 12000, "VERTICAL", 24.0
    cam = bpy.data.objects.new("c", cd)
    sc.collection.objects.link(cam)
    sc.camera = cam
    for spec in S["cards"]:
        place(S, spec, Tset)
    if "extra" in S:
        S["extra"]()
    rows = [r for r in S["cam"]]
    take = []
    for i, r in enumerate(rows):
        if i in S.get("hand", {}):
            p, l = S["hand"][i]
            take.append(camlib.F(r[0], r[1], p, l, r[6], vel=tuple((Vector(l) - Vector(p)).normalized() * r[7])))
        else:
            take += shots(S["base"], [r])
    a, b = S["range"]
    camlib.STRETCH = 3
    camlib.Whip(cam, take, fstop=4.0).bake(a, b)
    # the shutter opens ON the frame: every sample of a frame's blur then reads the same drawing of a card (centred on the frame, half
    # the samples read the drawing before it, which doubles a fast card and makes a take's first frame half see-through)
    sc.render.motion_blur_position = "START"
    kit.tryset(sc.eevee, "motion_blur_steps", STEPS)  # (every step draws the whole set and its shadows again: 3 for a preview, 6 for the film)
    if "," in WHAT or WHAT.isdigit():
        for f in (int(x) for x in WHAT.split(",")):
            sc.frame_set(f)
            sc.render.filepath = os.path.join(OUT, SEQ, "st", f"{f:04d}.png")
            bpy.ops.render.render(write_still=True)
    else:
        if "-" in WHAT[1:]:
            a, b = (int(x) for x in WHAT.split("-"))
        sc.frame_start, sc.frame_end = a, b
        sc.render.filepath = os.path.join(OUT, SEQ, "fr") + os.sep
        bpy.ops.render.render(animation=True)
    print("FILM", SEQ, a, b)
