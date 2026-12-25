# The Spider-Man variants Short with 3D people (the owner, December 25, 2026: "lets keep the 3d ones like dr Doom with the same set
# just 3d ones and simpler animations"). Run from histroic-shorts/:
#   blender -b --factory-startup -P blender/spider/film3d.py -- <roofA | street | lab | roofB> <out root> [scale % 50] [samples 16] [frames, "-" or "clash"] [blur steps 3]
# The same sets, cues, camera grammar, comp and sound as the card film (film.py, kept as preview v1): one set and ONE travelling camera
# a sequence. The people are cast_spider's models; the acting is simple on purpose: a stand, a walk, a turn, one clear arm move a line,
# a fall on the back. "clash" measures every second frame for bodies passing through each other and renders nothing.
import math
import os
import sys
import time

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE]
import film as F  # the card film: its cues, its frame arguments, its camera helpers
import scommon as S
import cast_spider as CS
import cast3d
import cam as camlib
import kit
import mats
import sets
import world
from cast3d import Animator, HANDS, arm, armkeys, blinks, clamp, ease, fingers, foot_rest, lerp, stand, turn, walk, walk_body

D = S.D
C, Wd, keys, K = F.C, F.Wd, F.keys, S.K
cast3d.ARM_EASE = ease  # (arms ease in and out: the default starts at full speed)
REST = (4, 10, 0, 16, 0)  # an arm that hangs: forward, out, twist, elbow, wrist
LIN = lambda t: t


def cast(name):
    t = time.time()
    ch = CS.CAST[name]()
    print("CAST", name, round(time.time() - t, 1), "s", flush=True)
    return ch


def vis(obs, *ranges):
    """These are in the picture in these frame ranges only."""
    for o in obs:
        for a, b in ranges:
            for f, h in ((a - 1, True), (a, False), (b, False), (b + 1, True)):
                o.hide_render = h
                o.keyframe_insert("hide_render", frame=f)


def hand(P, sd, a, b=None, t=0.0):
    A, B = HANDS[a], HANDS[b or a]
    P.update(fingers(sd, **{k: lerp(A[k], B[k], t) for k in A}))
    return P


def arms(P, f, L=None, R=None):
    """Arm keys [(frame, (forward, out, twist, elbow, wrist))] a side; none: it hangs."""
    for sd, k in (("L", L), ("R", R)):
        P.update(armkeys(k, f, sd) if k else arm(sd, *REST))
    return P


def alive(P, f, k=0.0):
    """Breath and a head that is never quite still."""
    c, h = P.get("chest", (0, 0, 0)), P.get("head", (0, 0, 0))
    P["chest"] = (c[0] + 1.2 * math.sin(f * 0.11 + k), c[1], c[2])
    P["head"] = (h[0] + 0.8 * math.sin(f * 0.07 + 2 * k), h[1] + 1.5 * math.sin(f * 0.045 + k), h[2])
    return P


def eyes(ch, seed, brow=((0, 0.0),), frown=((0, 0.0),), down=((0, 0.0),), side=((0, 0.0),), shut=((0, 0.0),)):
    brow, frown, down, side, shut = (list(v) for v in (brow, frown, down, side, shut))
    return lambda f: D.looks(ch, f, lid=max(58 * blinks(f, seed), K(shut, f)), down=K(down, f), side=K(side, f), brow=K(brow, f), frown=K(frown, f))


def lenses(ch, sq=((0, 0.0),)):
    sq = list(sq)
    return lambda f: S.lens(ch, f, K(sq, f))


def step2(ch, at0, yaw0, at1, yaw1, f0, f1, f, first="L", toe=(0.0, 0.0)):
    """From one stand to another in two steps (a step back, a step aside), the hips dipping a little."""
    t = clamp((f - f0) / max(1, f1 - f0))
    other = "R" if first == "L" else "L"

    def foot(side, a, b):
        u = clamp((t - a) / (b - a))
        e, p0, p1, out = ease(u), foot_rest(ch, side, at0, yaw0), foot_rest(ch, side, at1, yaw1), -1 if side == "L" else 1  # (toe: how far the toes are turned out at each end, as stand() has them)
        return (lerp(p0[0], p1[0], e), lerp(p0[1], p1[1], e), ch.ankle_z + 0.04 * ch.H * math.sin(math.pi * u), lerp(p0[3] + out * toe[0], p1[3] + out * toe[1], e))

    e = ease(t)
    return {"root": (lerp(at0[0], at1[0], e), lerp(at0[1], at1[1], e), 0.0, lerp(yaw0, yaw1, e)), "feet": {first: foot(first, 0.0, 0.55), other: foot(other, 0.45, 1.0)},
            "hip_z": -0.015 * ch.H * math.sin(math.pi * t)}


def head_z(ch):
    return ch.hp((0, 0, 1.30))[2]


def laid(ch, pose, a, b, t, at, yaw, z0=0.0, face=None):
    """Bake ch from a to b: pose(f) is him standing at `at` (on a floor at 0), t(f) how far he has gone down on his back (0 .. 1). The
    floor (at z0) holds him up as far as it has to: measured on the model on every frame of the fall."""
    sc = bpy.context.scene
    P0 = lambda f, up=0.0: D.shift(S.lie(ch, pose(f), at, yaw, t(f)), (0, 0, z0 + up))
    Animator(ch).bake(a, b, P0)
    fr = [f for f in range(a, b + 1) if t(f) > 0.001]
    fr = [f for i, f in enumerate(fr) if t(f) < 0.999 or i == 0 or t(fr[i - 1]) < 0.999]  # the fall, and the first frame he is down
    low = {}
    for f in fr:
        sc.frame_set(f)
        low[f] = max(0.0, z0 - D.lowest(ch, ())[0])
    up = lambda f: 0.0 if not fr or f < fr[0] else low[min(f, fr[-1])]
    Animator(ch).bake(a, b, lambda f: P0(f, up(f)), face)


# ------------------------------------------------------------------ the roof: where he turns to dust (the first scene and the last)
B0 = (0.65, 0.0)    # where the Scarlet Spider stands at the end: his heels when he lies (his head toward -x)
PK = (-0.60, 0.95)  # where Peter kneels beside him
DUST0, DUSTV = -0.80, 2.10 / 91  # the dust's level along -x: where it starts, metres a frame (91 frames: 18 at the end of the film, the rest at its start)
OVER = (52, 10, 0, 42, 0)


def flat(ch):
    """How he lies, as a standing pose (laid() puts it on its back)."""
    P = stand(ch, B0, 90, wide=1.2)
    P.update(arm("L", -4, 12, 0, 14))
    P.update(arm("R", -2, 30, 0, 24))
    hand(P, "L", "relax")
    hand(P, "R", "relax")
    P.update(head=(-6, -18, 0), spine=(-3, 0, 0))
    return P


def down(ch, at, yaw, k):
    """Down on his right knee (k: 0 standing .. 1 down)."""
    A, Bp = stand(ch, at, yaw), stand(ch, at, yaw, step=-0.34)
    Bp["feet"]["R"] = foot_rest(ch, "R", at, yaw, fwd=0.30)[:2] + (0.11, yaw, 75)
    Bp.update(hip_z=-(ch.knee_z - 0.10), spine=(14, 0, 0), chest=(8, 0, 0))
    return D.mix(A, Bp, k)


def mourn(ch, k=1.0, r=1.0, shut=0.0, look=0.0):
    """Peter beside him: k down on his knee, r his hand held out over him, shut: it closes on nothing, look: he turns it up and looks at it."""
    P = down(ch, PK, 0, k)
    a = [lerp(x, y, r) for x, y in zip(REST, OVER)]
    a = [lerp(x, y, look) for x, y in zip(a, (38, 12, 0, 60, 0))]  # (low, in front of him: a hand brought up to his own shoulder folds the arm shut)
    P.update(arm("L", *a))
    P.update(arm("R", 6, 14, 0, 16 + 20 * k))
    hand(P, "L", "open", "grip", shut)
    hand(P, "R", "relax")
    P["head"] = (20 * k + 8 * look, -10 * look, 0)
    return P


def ash_mat():
    m = bpy.data.materials.new("ash")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    info = S.node(nt, "ShaderNodeObjectInfo")
    em = S.node(nt, "ShaderNodeEmission", {"Color": mats.hexc("#BFB29C"), "Strength": 0.9})
    mx = S.node(nt, "ShaderNodeMixShader", {0: info.outputs["Alpha"], 1: S.node(nt, "ShaderNodeBsdfTransparent").outputs[0], 2: em.outputs[0]})
    S.node(nt, "ShaderNodeOutputMaterial", {"Surface": mx.outputs[0]})
    return D.blended(m, False)


def dust(ch, clock, a, b):
    """He turns to dust from the feet to the head: a ragged level that travels along him, and flakes that let go where it passes and
    rise. clock(f): how many frames it has been going on frame f (under 0: not yet)."""
    lvl = S.sweep(ch, "#CDBFA6", axis=(-1, 0, 0), ragged=0.24, glow=0.8, grain=24.0)
    lvl(a - 1, -99.0)
    for f in range(a, b + 1):
        lvl(f, DUST0 + clock(f) * DUSTV if clock(f) >= 0 else -99.0)
    m, rng = ash_mat(), np.random.default_rng(3)
    for i in range(9):
        x0 = 0.66 - 0.23 * i
        bm = bmesh.new()
        for _ in range(150):  # (grit: three-cornered and small; squares of two centimetres read as paper)
            c = Vector((x0 + rng.uniform(-0.13, 0.13), rng.uniform(-0.21, 0.21), rng.uniform(0.04, 0.30)))
            R, r = Euler(rng.uniform(0, 6.28, 3)).to_matrix(), rng.uniform(0.005, 0.012)
            bm.faces.new([bm.verts.new(c + R @ Vector(p) * r) for p in ((-1, -0.6, 0), (1, -0.6, 0), (0, 1, 0))])
        o = world.obj(f"ash{i}", bm, m)
        o.visible_shadow = False
        c0 = (-x0 - DUST0) / DUSTV  # the clock when the level gets to these
        for f in range(a, b + 1):
            age = clock(f) - c0
            o.color = (1, 1, 1, 0.0 if age < 0 or age > 40 else min(1.0, age / 4) * (1 - age / 40))
            o.keyframe_insert("color", index=3, frame=f)
            g = clamp(age, 0, 40)
            o.location = (0.004 * g + 0.00012 * g * g, -0.002 * g, 0.013 * g)
            o.keyframe_insert("location", frame=f)


def roofA():
    a, b, th = 0, C["noir"] + 3, C["three"]
    ben, peter, scar = cast("ben"), cast("peter"), cast("scarlet")
    laid(ben, lambda f: flat(ben), a, 76, lambda f: 1.0, B0, 90)
    dust(ben, lambda f: f + 19, a, 76)
    vis(D.bits(ben), (a, 76))
    shutk, lookk = [(56, 0.0), (84, 1.0)], [(C["clone"], 0.0), (C["clone"] + 26, 1.0), (th - 30, 1.0), (th - 8, 0.3)]
    Animator(peter).bake(a, b, lambda f: alive(mourn(peter, 1, 1, K(shutk, f), K(lookk, f)), f),
                         eyes(peter, 3, brow=[(40, 0.2), (72, 1.0)], frown=[(0, 0.5)], down=[(0, 14)], shut=[(0, 12)]))
    SL, L0 = (1.0, 1.5), th - 2  # the Scarlet Spider comes down in front of the stair door, under its lamp
    dk = [(L0 - 12, 0.5), (L0, 0.75), (L0 + 3, 1.0), (L0 + 10, 1.0), (L0 + 28, 0.0)]

    def sc(f):
        u = clamp((f - (L0 - 12)) / 12)
        A = hand(hand(arms(stand(scar, SL, -8, wide=1.15), f), "L", "fist"), "R", "fist")
        A.update(head=(0, 6, 0))
        Bp = stand(scar, SL, -8, wide=1.6)
        Bp.update(hip_z=-0.40, spine=(30, 0, 0), chest=(12, 0, 0), head=(-28, 0, 0))
        Bp.update(arm("L", -35, 38, 0, 40))
        Bp.update(arm("R", 42, 20, 0, 18))
        hand(hand(Bp, "L", "open"), "R", "open")
        return D.shift(alive(D.mix(A, Bp, K(dk, f)), f, 1.3), (0, 0, 5.0 * (1 - u * u)))

    Animator(scar).bake(th - 16, b, sc, lenses(scar, [(th + 40, 0.0), (th + 52, 0.45)]))
    vis(D.bits(scar), (th - 16, b))
    G = (1.0, 4.3, 2.58)  # the lamp over the door: the street's lamp takes its place
    return dict(set="roof", range=(a, b), base=-90, check=[(a, 74, [ben, peter])], cam=[
        ROOF0,
        (30, C["clone"] - 18, (-0.30, 0.30, 0.45), 2.9, -4, 10, 26, 0.004),  # the dust takes him, feet first
        (C["clone"] + 8, th - 24, (PK[0], PK[1] - 0.35, 0.85), 1.9, 10, 4, 26, 0.003),  # Peter and his empty hand
        (th - 3, th + 36, (1.0, 1.5, 1.2), 4.6, -6, 1, 26, 0.006),  # the Scarlet Spider comes down
        (th + 54, th + 84, (1.0, 1.5, 1.35), 2.7, 14, -2, 26, 0.003),
        (C["noir"] - 5, C["noir"] + 7, G, 1.6, 6, -6, 26, 0.004),  # up past him to the lamp over the door
    ])


ROOF0 = (-10, -10, (-0.20, 0.30, 0.45), 4.3, -8, 8, 26, 0)  # the film's first framing, and (later by its length) its last: it loops


def roofB():
    a, b = C["ben"] - 6, C["out"] - 1
    bn, ex, t, q, gl, hit, op, end, cp = C["ben"], C["exile"], C["test"], C["quit"], C["glider"], C["caught"], C["opinion"], C["end"], C["copy"]
    dz = q + 44  # the suit becomes his
    scar, spd, peter, ben, gob = cast("scarlet"), cast("spidey"), cast("peter"), cast("ben"), cast("goblin")
    S1, P1, PT = (0.30, 1.6), (-0.75, 1.6), (-0.40, 0.10)
    shoot = [(bn + 22, REST), (bn + 38, (82, 10, 0, 12, -35)), (bn + 72, (82, 10, 0, 12, -35)), (ex - 6, REST)]  # the two of them make the same move
    wk = [(ex + 14, S1), (t - 10, B0)]
    y0 = walk(scar, wk, a)["root"][3]

    def suit(ch, f):
        """The one who stays: the Scarlet Spider, and (from dz, on the same spot in the same pose) Spider-Man."""
        if f <= t + 2:
            w = walk(ch, wk, f)
            P = dict(w)
            P.update(walk_body(w, arms=False, lean=6))
            arms(P, f, R=shoot)
            P["head"] = (K([(ex + 10, 0), (ex + 22, 22), (t - 6, 22), (t + 2, 4)], f), K([(bn + 50, 0), (bn + 60, -24), (ex - 4, -24), (ex + 6, 0)], f), 0)
        elif f <= gl + 16:
            P = turn(ch, B0, y0, -90, t + 2, t + 16, f)
            own = [(dz - 16, REST), (dz - 4, (34, 14, 0, 72, 0)), (dz + 26, (34, 14, 0, 72, 0)), (dz + 40, REST)]  # he looks at his own arms
            arms(P, f, L=own, R=own)
            P["head"] = (K([(t + 24, 0), (t + 38, 14), (q - 24, 14), (q - 12, 0), (dz - 14, 0), (dz - 4, 20), (dz + 26, 20), (dz + 38, 0)], f), 0, 0)
        else:
            P = turn(ch, B0, -90, 90, gl + 16, gl + 32, f)
            arms(P, f)
            P["head"] = (0, 0, 0)
        hand(hand(P, "L", "fist"), "R", "relax", "fist", K([(ex, 0.0), (ex + 12, 1.0)], f))
        return alive(P, f, 0.4)

    def struck(f):
        """Spider-Man from the glider on: it takes him in the chest and he goes down on his back, where the film began."""
        if f < hit - 1:
            return suit(ben, f)
        A = stand(ben, B0, 90, wide=1.2)
        A.update(arm("L", 62, 26, 0, 30))
        A.update(arm("R", 58, 30, 0, 34))
        A.update(spine=(20, 0, 0), chest=(8, 0, 0), head=(18, 0, 0))
        hand(hand(A, "L", "open"), "R", "open")
        return D.mix(D.mix(suit(ben, hit - 1), A, K([(hit - 1, 0.0), (hit + 3, 1.0)], f)), flat(ben), K([(hit + 5, 0.0), (hit + 19, 1.0)], f))

    Animator(scar).bake(a, dz + 14, lambda f: suit(scar, f), lenses(scar, [(ex + 8, 0.0), (ex + 20, 0.5), (t + 20, 0.5), (t + 34, 0.1)]))
    laid(ben, struck, dz - 8, b, lambda f: clamp((f - hit) / 19) ** 1.7, B0, 90, face=lenses(ben, [(gl + 30, 0.0), (hit - 4, 0.5), (hit + 2, 0.0), (hit + 20, 0.7)]))
    vis(D.bits(scar), (a, dz + 12))
    vis(D.bits(ben), (dz - 6, b))
    old, new = S.sweep(scar, "#FF5A3A", ragged=0.05, glow=2.2), S.sweep(ben, "#FF5A3A", inv=True, ragged=0.05, glow=2.2, only=lambda n: True)
    old(dz - 7, -99.0)
    for f in range(dz - 6, dz + 13):
        z = -0.15 + 2.3 * (f - (dz - 6)) / 18
        old(f, z)
        new(f, z)
    new(dz + 13, 99.0)
    new(cp - 2, 99.0)  # (the same model turns to dust at the end: the level that brought the suit is out of the way by then)

    # the other Spider-Man: the same move beside him, then he walks off the way Peter comes back
    ws = [(ex + 10, P1), (ex + 62, (-3.3, 2.3))]
    ys = walk(spd, ws, a)["root"][3]

    def other(f):
        if f < ex + 10:
            P = turn(spd, P1, -y0, ys, ex - 2, ex + 10, f)
            arms(P, f, R=shoot)
            P["head"] = (0, K([(bn + 50, 0), (bn + 60, 24), (ex - 6, 24), (ex + 4, 0)], f), 0)
        else:
            w = walk(spd, ws, f)
            P = dict(w)
            P.update(walk_body(w))
        return alive(hand(hand(P, "L", "fist"), "R", "fist"), f, 2.0)

    Animator(spd).bake(a, ex + 64, other, lenses(spd))
    vis(D.bits(spd), (a, ex + 64))

    # Peter: in with the test, a step back, and down beside him at the end
    wp = [(t - 44, (-3.4, 0.9)), (t + 14, PT)]
    yp = walk(peter, wp, t + 14)["root"][3]
    offer = [(t + 10, REST), (t + 30, (62, 6, 0, 20, 0)), (q - 4, (62, 6, 0, 20, 0)), (q + 16, REST), (hit - 8, REST), (hit, (58, 30, 0, 84, 0)), (hit + 16, (58, 30, 0, 84, 0)), (op, REST)]

    def pet(f):
        if f <= q:
            w = walk(peter, wp, f)
            P = dict(w)
            P.update(walk_body(w, arms=False))
        elif f <= op:
            P = step2(peter, PT, yp, PK, 0, q + 2, q + 24, f, "R", (0, 8))
        if f <= op:
            arms(P, f, R=offer)
            hand(hand(P, "L", "relax"), "R", "grip", "relax", K([(dz, 0.0), (dz + 8, 1.0)], f))
            P["head"] = (K([(t + 24, 0), (t + 34, 8), (q, 8), (q + 10, 0)], f), K([(gl + 14, 0), (gl + 26, -40), (hit + 12, -40), (op, 20)], f), 0)
            return alive(P, f, 1.1)
        return alive(mourn(peter, K([(op + 2, 0.0), (op + 22, 1.0)], f), K([(op + 18, 0.0), (op + 38, 1.0)], f)), f)

    Animator(peter).bake(t - 44, b, pet, eyes(peter, 3, brow=[(hit - 6, 0.0), (hit, 1.0), (op, 1.0), (op + 20, 0.2), (end + 20, 0.2), (b, 0.2)],
                                               frown=[(op, 0.0), (op + 24, 0.5)], down=[(op, 0), (op + 24, 14)], shut=[(op, 0), (op + 24, 12)]))
    vis(D.bits(peter), (t - 44, b))
    hb = peter.bone_pts("hand.R")[1]
    bm = bmesh.new()
    sets.bx(bm, (hb.x, hb.y - 0.01, hb.z - 0.10), (0.003, 0.15, 0.21))
    paper = peter.rig.attach(world.obj("paper", bm, mats.glow("r-paper", "#F2EEE2", 0.9)), "hand.R")
    vis([paper], (t - 44, dz))  # (he puts it away while the picture is on the other one)

    # the Goblin on his glider: down out of the sky on the right, into his chest, and up and away over him
    gk = [(gl - 8, (9.0, 0.6, 4.2)), (hit - 22, (4.5, 0.2, 2.6)), (hit, (1.41, 0.0, 1.28)), (hit + 4, (1.45, 0.0, 2.2)), (hit + 10, (0.6, -0.2, 2.9)), (hit + 18, (-1.4, -0.4, 3.8)), (hit + 32, (-6.0, -0.8, 6.0))]
    pk = [(hit - 3, 0.0), (hit + 4, 34.0), (hit + 16, 14.0)]
    gd = CS.glider()

    def ride(f):
        x, y, z = cast3d.keyed(gk, f, LIN)
        P = stand(gob, (x, y), -90, wide=1.5, step=-0.18)
        P.update(hip_z=-0.10, spine=(16, 0, 0), head=(-10, 0, 0))
        P.update(arm("L", 76, 10, 0, 10))
        P.update(arm("R", -30, 26, 0, 42))
        hand(hand(P, "L", "point"), "R", "fist")
        return D.tilt(D.shift(P, (0, 0, z)), Vector((x, y, z)), -90, -K(pk, f))

    Animator(gob).bake(gl - 8, hit + 32, ride, eyes(gob, 7, frown=[(0, 0.9)]))
    for f in range(gl - 8, hit + 33):
        gd.location = cast3d.keyed(gk, f, LIN)
        gd.rotation_euler = (-math.radians(K(pk, f)), 0, math.radians(-90))
        gd.keyframe_insert("location", frame=f)
        gd.keyframe_insert("rotation_euler", frame=f)
    vis(D.bits(gob) + [gd, *gd.children], (gl - 8, hit + 32))
    dust(ben, lambda f: f - cp, cp, b)
    hs = head_z(scar)
    return dict(set="roof", range=(a, b), base=-90, check=[(a, ex + 64, [scar, spd]), (t - 44, dz - 8, [scar, peter]), (dz + 14, b, [ben, peter, gob])], cam=[
        (bn - 14, bn + 2, (S1[0], S1[1], hs), 1.5, 0, 0, 26, -0.004),
        (bn + 20, ex - 5, (-0.22, 1.6, 1.2), 3.6, -5, 1, 26, 0.002),  # two of them, moving as one
        (ex + 21, t - 15, (0.2, 0.9, 1.2), 4.4, 10, 2, 26, -0.002),  # one walks away
        (t - 5, t + 5, (B0[0], 0, 1.4), 1.9, -20, 0, 26, 0),  # on him: five years on
        (t + 21, q - 5, (0.12, 0.05, 1.25), 3.4, -4, 1, 26, 0.002),  # the test
        (q + 11, q + 25, (0.0, 0.4, 1.2), 4.6, 4, 1, 26, 0),  # Peter steps back
        (dz - 3, gl - 9, (B0[0], 0, 1.32), 2.4, -12, 0, 26, 0.002),  # the suit is his
        (gl + 9, hit - 6, (1.6, 0, 1.7), 7.5, -3, 1, 26, 0.003),  # the glider
        (hit, hit + 8, (-0.2, 0, 1.0), 6.2, -3, 1, 32, 0),
        (op + 13, end - 11, (-0.45, 0.45, 0.55), 3.3, 6, 6, 26, 0.003),  # Peter gets down to him
        (end + 7, end + 33, (-0.60, 0.50, 0.75), 2.2, -2, 5, 26, 0.002),
        (C["out"] + 8, C["out"] + 16) + ROOF0[2:],  # out to where the Short began
    ])


# ------------------------------------------------------------------ the street: Spider-Man Noir
def spider(name, m, k):
    """A spider seen from the front (flat to +x), k of the size of the ones on the lab's screens."""
    gr = sets.Groups()
    sets.ball(gr["s"], (0, 0, -0.05), 0.11, sq=(0.45, 0.85, 1.15))
    sets.ball(gr["s"], (0, 0, 0.12), 0.06, sq=(0.45, 1, 1))
    for sd in (-1, 1):
        for a0, a1 in ((0.9, 1.3), (0.35, 0.75), (-0.2, -0.75), (-0.75, -1.3)):
            kn = (0, sd * 0.17 * math.cos(a0), 0.17 * math.sin(a0))
            sets.tube(gr["s"], (0, sd * 0.05, 0.0), kn, 0.016, 6)
            sets.tube(gr["s"], kn, (0, sd * 0.29 * math.cos(a1 * 0.9), 0.29 * math.sin(a1)), 0.016, 6)
    o = world.obj(name, gr["s"], m)
    o.scale = (k, k, k)
    return o


def street():
    a, b = C["noir"] - 5, C["miguel"] + 8
    no, idol, stat, suit, v, hit = C["noir"], C["idol"], C["statue"], C["suit"], C["vulture"], C["finished"]
    Z = 0.15  # the pavement
    noir, kid, may, vul = cast("noir"), cast("peternoir"), cast("may"), cast("vulture")
    N0, D0, N1, V0, V1, M0, M1 = (-4.05, 4.2), (-7.2, 2.0), (-6.8, 5.42), (-7.0, 8.2), (-7.0, 6.1), (-7.0, 5.0), (-7.85, 4.6)
    CR = (-7.12, 2.90)  # the crate at the shop door, and the stolen statue on it
    g = sets.Groups()
    sets.bx(g["crate"], (CR[0], CR[1], Z + 0.40), (0.56, 0.56, 0.80))
    for z in (0.12, 0.68):
        sets.bx(g["crate"], (CR[0], CR[1], Z + z), (0.60, 0.60, 0.07))
    sets.bx(g["idol"], (CR[0], CR[1], Z + 0.83), (0.30, 0.30, 0.06))
    sets.cy(g["idol"], (CR[0], CR[1], Z + 1.03), 0.115, 0.34, 16, 0.07)  # a spider idol: a body that narrows, a collar, a head with two red eyes, six legs
    sets.cy(g["idol"], (CR[0], CR[1], Z + 1.215), 0.10, 0.03, 16)
    sets.ball(g["idol"], (CR[0], CR[1], Z + 1.31), 0.095, sq=(1, 1, 1.1))
    for sd in (-1, 1):
        sets.ball(g["eye"], (CR[0] + 0.082, CR[1] + sd * 0.034, Z + 1.335), 0.016)
        for k in range(3):
            kn = (CR[0] + 0.02 * k, CR[1] + sd * (0.17 + 0.012 * k), Z + 1.17 - 0.03 * k)
            sets.tube(g["idol"], (CR[0], CR[1] + sd * 0.07, Z + 1.10 - 0.05 * k), kn, 0.016, 6)
            sets.tube(g["idol"], kn, (CR[0] + 0.03 * k, CR[1] + sd * (0.20 + 0.012 * k), Z + 0.87), 0.014, 6)
    g.flush("door", dict(crate=sets.plainm("n-crate", "#5B4530", rough=0.8), idol=sets.plainm("n-idol", "#C79A3A", rough=0.3, metal=0.9), eye=mats.glow("n-idoleye", "#FF2A1E", 2.4)))

    # under the lamp: he lifts his head, turns and walks off up the street
    w0 = idol - 34
    wl = [(w0, N0), (w0 + 60, (-3.9, 7.2))]
    yl = walk(noir, wl, w0)["root"][3]
    hk = [(no, 24), (no + 30, 24), (no + 46, -4)]

    def lamp(f):
        if f >= w0:
            w = walk(noir, wl, f)
            P = dict(w)
            P.update(walk_body(w))
            return hand(hand(P, "L", "fist"), "R", "fist")
        P = turn(noir, N0, 90, yl, w0 - 12, w0, f)
        arms(P, f)
        P["head"] = (K(hk, f), 0, 0)
        return alive(hand(hand(P, "L", "fist"), "R", "fist"), f)

    # years before, at the shop door: the spider out of the statue; then, on the same spot, the suit
    bite = idol + 24
    rk = [(idol - 22, REST), (idol - 8, (62, 8, 0, 25, 0)), (bite, (62, 8, 0, 25, 0)), (bite + 4, (18, 26, 0, 112, 0)), (stat, (18, 26, 0, 112, 0)), (stat + 16, (38, 12, 0, 84, 0)),
          (suit + 22, (38, 12, 0, 84, 0)), (suit + 40, REST)]
    hd = [(idol - 22, 6), (bite, 10), (bite + 4, -6), (bite + 16, 18), (suit + 22, 20), (suit + 40, 0)]

    def door(ch, f):
        P = turn(ch, D0, 180, 90, stat + 2, suit - 12, f)
        arms(P, f, R=rk)
        hand(P, "R", "open", "fist", K([(bite, 0.0), (bite + 5, 0.8)], f))
        hand(P, "L", "relax", "fist", K([(suit, 0.0), (suit + 10, 1.0)], f))
        P.update(spine=(K([(bite, 4), (bite + 4, -9), (bite + 20, 2)], f), 0, 0), head=(K(hd, f), 0, 0))
        return D.shift(alive(P, f, 0.7), (0, 0, Z))

    Animator(kid).bake(idol - 26, suit + 14, lambda f: door(kid, f), eyes(kid, 2, brow=[(bite, 0.0), (bite + 3, 1.0), (stat, 0.6)], down=[(bite + 10, 0), (bite + 18, 14)]))
    vis(D.bits(kid), (idol - 26, suit + 12))

    # the Vulture goes for Aunt May; he gets there, one blow, and the Vulture is on his back
    wr = [(v - 8, D0), (v + 20, (-6.5, 3.2)), (hit - 14, N1)]
    y0, y1 = walk(noir, wr, v - 8)["root"][3], walk(noir, wr, hit)["root"][3]
    pR = [(hit - 14, (0, 8, 0, 14, 0)), (hit - 7, (-38, 32, 0, 118, 0)), (hit - 1, (74, 10, 0, 20, 0)), (hit + 5, (74, 10, 0, 20, 0)), (hit + 20, REST)]
    pL = [(hit - 14, (0, 8, 0, 14, 0)), (hit - 7, (30, 14, 0, 100, 0)), (hit - 1, (-12, 18, 0, 105, 0)), (hit + 6, (-12, 18, 0, 105, 0)), (hit + 20, REST)]
    tw = [(hit - 14, 0), (hit - 7, -20), (hit - 1, 22), (hit + 6, 18), (hit + 20, 0)]

    def nr(f):
        if f < w0 + 64:
            return lamp(f)
        if f < v - 18:
            return door(noir, f)
        if f < v - 8:
            P = arms(turn(noir, D0, 90, y0, v - 18, v - 8, f), f)
        elif f < hit + 10:
            w = walk(noir, wr, f)
            P = dict(w)
            P.update(walk_body(w, amp=30, lean=9))
        else:
            P = turn(noir, N1, y1, 90, hit + 10, hit + 22, f)
        if f >= hit - 14:
            arms(P, f, L=pL, R=pR)
            P.update(spine=(6, 0.5 * K(tw, f), 0), chest=(0, 0.5 * K(tw, f), 0))
        return D.shift(hand(hand(P, "L", "fist"), "R", "fist"), (0, 0, Z))

    jaw = vul.rig.empty("vul-jaw", Vector(vul.hp((0.0, -0.125, 1.195))) + Vector((0.03, -0.105, 0.0)), "head")
    S.reach(noir, "R", jaw, [(a, 0.0), (hit - 5, 0.0), (hit - 1, 1.0), (hit + 3, 1.0), (hit + 7, 0.0)])
    Animator(noir).bake(a, b, nr, lenses(noir, [(no + 44, 0.0), (no + 56, 0.45), (suit + 44, 0.0), (suit + 56, 0.6), (hit + 12, 0.6), (hit + 24, 0.2)]))
    vis(D.bits(noir), (a, w0 + 62), (suit - 6, b))
    old, new = S.sweep(kid, "#FFD79A", ragged=0.05, glow=2.0), S.sweep(noir, "#FFD79A", inv=True, ragged=0.05, glow=2.0)
    old(suit - 7, -99.0)
    new(a, 99.0)
    new(w0 + 63, 99.0)
    for f in range(suit - 6, suit + 13):
        z = Z - 0.15 + 2.3 * (f - (suit - 6)) / 18
        old(f, z)
        new(f, z)
    new(suit + 13, 99.0)

    wv = [(v - 8, V0), (v + 26, V1)]
    up = [(v - 8, REST), (v + 12, (58, 26, 0, 72, -20)), (hit, (58, 26, 0, 72, -20)), (hit + 4, (80, 45, 0, 30, 0)), (hit + 13, (-4, 34, 0, 22, 0))]

    def vp(f):
        w = walk(vul, wv, f)
        P = dict(w)
        P.update(walk_body(w, arms=False, lean=8))
        arms(P, f, L=up, R=up)
        hand(hand(P, "L", "claw", "relax", K([(hit, 0.0), (hit + 10, 1.0)], f)), "R", "claw", "relax", K([(hit, 0.0), (hit + 10, 1.0)], f))
        P["head"] = (K([(hit - 1, -6), (hit + 2, -30), (hit + 18, -8)], f), K([(hit - 1, 0), (hit + 2, 24), (hit + 18, 12)], f), 0)
        return P

    laid(vul, vp, v - 8, b, lambda f: clamp((f - (hit + 1)) / 12) ** 1.7, V1, 0, Z,  # (down in twelve frames: the picture stays on him until he is)
         face=eyes(vul, 5, frown=[(v, 0.8), (hit, 0.8), (hit + 3, 0.0)], brow=[(hit, 0.0), (hit + 3, 1.0)], shut=[(hit + 6, 0), (hit + 13, 60)]))
    guard = [(v - 8, REST), (v + 10, (52, 24, 0, 96, -30)), (hit + 8, (52, 24, 0, 96, -30)), (hit + 24, (20, 12, 0, 60, 0))]

    def mp(f):
        P = step2(may, M0, 180, M1, 165, v + 14, v + 34, f, toe=(8, 8))
        arms(P, f, L=guard, R=guard)
        P["spine"] = (-6 * K([(v + 4, 0.0), (v + 14, 1.0), (hit + 8, 1.0), (hit + 24, 0.0)], f), 0, 0)
        return D.shift(alive(hand(hand(P, "L", "open"), "R", "open"), f, 2.1), (0, 0, Z))

    Animator(may).bake(v - 8, b, mp, eyes(may, 9, brow=[(v, 1.0), (hit + 10, 1.0), (hit + 24, 0.3)]))
    vis(D.bits(may) + D.bits(vul), (v - 8, b))

    # the spider: out of the statue's head, down it, onto his hand; then down the crate and gone behind it
    bpy.context.scene.frame_set(bite)
    hp_ = D.rest(kid, "hand.R", kid.bone_pts("hand.R")[1])
    sp = spider("idol-spider", sets.plainm("n-spider", "#09090B", rough=0.4), 0.30)
    path = [(idol - 2, (CR[0] + 0.06, CR[1] - 0.08, Z + 1.38), 0.0), (idol + 4, (CR[0] + 0.07, CR[1] - 0.09, Z + 1.34), 1.0), (idol + 16, (CR[0] + 0.08, CR[1] - 0.10, Z + 1.14), 1.0),
            (idol + 22, (hp_.x + 0.04, hp_.y, hp_.z + 0.03), 1.0), (bite + 2, (hp_.x + 0.04, hp_.y, hp_.z + 0.03), 1.0), (bite + 9, (hp_.x + 0.06, hp_.y + 0.05, Z + 0.86), 1.0),
            (bite + 22, (CR[0] + 0.30, CR[1] + 0.2, Z + 0.50), 1.0), (bite + 30, (CR[0] + 0.30, CR[1] + 0.33, Z + 0.10), 0.0)]
    for i in range(3):
        keys(sp, "location", [(f, p[i]) for f, p, _ in path], index=i, ease=True)
        keys(sp, "scale", [(f, 0.30 * k) for f, _, k in path], index=i)
    G = (-3.85, 4.2, 4.28)  # the key lamp's globe
    hn = Z + head_z(noir)
    return dict(set="street", range=(a, b), base=0, check=[(v - 8, b, [noir, may, vul])], cam=[
        (no - 9, no + 11, G, 2.72, 6, -6, 26, -0.003),
        (no + 34, idol - 30, (N0[0], N0[1] + 0.3, 1.05), 4.2, 4, -3, 26, 0.004),  # he stands under it
        (idol - 8, stat, (-7.15, 2.38, Z + 1.15), 3.1, -6, 2, 26, 0.002),  # years before, at the shop door: the statue
        (suit - 8, suit + 32, (D0[0], D0[1] + 0.1, Z + 1.0), 3.6, -8, 1, 26, 0.003),  # the same spot: the suit
        (suit + 44, v - 14, (D0[0], D0[1], hn - 0.04), 1.9, 6, -2, 26, 0.002),  # the goggles
        (v + 12, hit - 10, (-7.0, 6.2, 1.05), 6.2, 3, 1, 26, 0.003),  # the Vulture and Aunt May
        (hit - 2, hit + 14, (-7.0, 6.5, 0.95), 6.0, 3, 1, 28, 0),  # one push on the hit, held until he is down
        (C["miguel"] + 2, C["miguel"] + 10, (N1[0], N1[1], hn), 1.5, 0, 0, 26, 0.004),  # his face: the next one's mask
    ])


# ------------------------------------------------------------------ the lab: Spider-Man 2099
def lab():
    a, b = C["miguel"], C["ben"] + 2
    mi, SCI, boss, rs, rg, fg = C["miguel"], Wd("miguel", "scientist"), C["boss"], C["reset"], C["rigged"], C["fangs"]
    M0, ST, TKP, OUTP, DG = (0.35, 1.45), (1.30, 1.45), (-0.5, 3.45), (-0.5, 1.35), (-4.08, 0.6)
    TZ = 0.62  # the tank's floor
    shut, opens, got = rs + 52, fg - 4, rg + 78  # the glass shuts on him, opens again; the frame he has his claws
    s99, mig, stone, dg = cast("s2099"), cast("miguel"), cast("stone"), cast("delgato")

    # three steps up into the tank, at its front
    g = sets.Groups()
    for i, top in enumerate((0.2, 0.4, 0.6)):
        sets.bx(g["step"], (-0.5, 1.875 + 0.25 * i, top / 2), (1.0, 0.25, top))
    metal = next(o for o in bpy.data.objects if o.name.startswith("lab-metal")).data.materials[0]
    g.flush("lab", dict(step=metal))
    sm = lambda y, e0, e1: ease((y - e0) / (e1 - e0))
    hz = lambda y: 0.2 * sm(y, 1.70, 1.80) + 0.2 * sm(y, 1.95, 2.05) + 0.22 * sm(y, 2.20, 2.30)

    def climb(P):
        r = P["root"]
        P["root"] = (r[0], r[1], r[2] + 0.62 * sm(r[1], 1.62, 2.40)) + tuple(r[3:])
        P["feet"] = {s_: (v[0], v[1], v[2] + hz(v[1])) + tuple(v[3:]) for s_, v in P["feet"].items()}
        return P

    show = [(mi + 14, REST), (mi + 30, (55, 24, 0, 72, 0)), (SCI + 2, (55, 24, 0, 72, 0)), (SCI + 26, REST)]  # he shows his claws
    take = [(boss + 8, REST), (boss + 26, (48, 10, 0, 45, 0)), (rs - 18, (48, 10, 0, 45, 0)), (rs - 8, REST)]
    win = [(rs - 4, M0), (rs + 14, (-0.5, 1.45)), (rs + 46, TKP)]
    wout = [(fg + 8, TKP), (fg + 44, OUTP)]
    yi = walk(mig, win, rs - 4)["root"][3]
    claw = [(fg + 36, REST), (fg + 52, (52, 22, 0, 82, 0))]

    def man(ch, f):
        """Spider-Man 2099, and (from the word "scientist", on the same spot in the same pose) Miguel O'Hara."""
        if f < rs - 14:
            P = turn(ch, M0, 0, 62, boss - 34, boss - 20, f)
            arms(P, f, L=show, R=show if f < boss else take)
            c = K([(mi + 14, 0.0), (mi + 30, 1.0), (SCI + 2, 1.0), (SCI + 26, 0.0)], f)
            hand(hand(P, "L", "relax", "claw", c), "R", "relax", "claw", c)
            P["head"] = (K([(mi + 30, 0), (mi + 44, 12), (SCI - 6, 12), (SCI + 10, 0), (boss + 8, 0), (boss + 26, 10)], f), 0, 0)
            return alive(P, f, 0.9)
        if f < rs - 4:
            return hand(hand(arms(turn(ch, M0, 62, yi, rs - 14, rs - 4, f), f), "L", "relax"), "R", "relax")
        if f < rs + 46:
            w = walk(ch, win, f)
            P = dict(w)
            P.update(walk_body(w))
            return climb(hand(hand(P, "L", "relax"), "R", "relax"))
        if f < fg + 8:
            P = turn(ch, TKP, 180, 0, rs + 46, rs + 58, f)
            k = K([(rg + 56, 0.0), (rg + 74, 1.0), (fg - 14, 1.0), (fg - 2, 0.0)], f)  # the machine has him
            P.update(spine=(30 * k, 0, 0), chest=(14 * k, 0, 0), head=(22 * k, 0, 0))
            P.update(arm("L", 4 + 26 * k, 10 + 8 * k, 0, 16 + 84 * k))
            P.update(arm("R", 4 + 26 * k, 10 + 8 * k, 0, 16 + 84 * k))
            hand(hand(P, "L", "relax", "claw", k), "R", "relax", "claw", k)
            return climb(P)
        w = walk(ch, wout, f)
        P = dict(w)
        P.update(walk_body(w, arms=f < fg + 36))
        if f >= fg + 36:
            arms(P, f, L=claw, R=claw)
        c = K([(fg + 36, 0.4), (fg + 52, 1.0)], f)
        hand(hand(P, "L", "relax", "claw", c), "R", "relax", "claw", c)
        P["head"] = (K([(fg + 40, 0), (fg + 52, 14), (C["ben"] - 16, 14), (C["ben"] - 8, 0)], f), 0, 0)
        return climb(P)

    Animator(s99).bake(a, SCI + 16, lambda f: man(s99, f), lenses(s99, [(mi + 30, 0.0), (mi + 44, 0.5)]))
    Animator(mig).bake(SCI - 6, b, lambda f: man(mig, f),
                       eyes(mig, 4, brow=[(boss + 8, 0.0), (boss + 26, 0.6), (rs - 8, 0.0), (fg + 40, 0.0), (fg + 52, 1.0)], frown=[(rg + 56, 0.0), (rg + 74, 1.0), (fg, 0.6)], down=[(fg + 40, 0), (fg + 52, 12), (C["ben"] - 16, 12), (C["ben"] - 8, 0)]))
    late = lambda n: "claw" in n or "fangs" in n
    vis(D.bits(s99), (a, SCI + 14))
    vis(D.bits(mig, lambda n: not late(n)), (SCI - 4, b))
    vis(D.bits(mig, late), (got, b))
    old, new = S.sweep(s99, "#7AE0FF", ragged=0.05, glow=2.2), S.sweep(mig, "#7AE0FF", inv=True, ragged=0.05, glow=2.2)
    old(SCI - 5, -99.0)
    for f in range(SCI - 4, SCI + 15):
        z = -0.15 + 2.3 * (f - (SCI - 4)) / 18
        old(f, z)
        new(f, z)
    new(SCI + 15, 99.0)

    # his boss, with something in a glass that only the company sells
    wst = [(boss - 48, (3.7, 1.2)), (boss - 10, ST)]
    offer = [(boss - 6, REST), (boss + 12, (68, 6, 0, 18, 0)), (rs + 4, (68, 6, 0, 18, 0)), (rs + 24, (30, 8, 0, 60, 0))]

    def st(f):
        w = walk(stone, wst, f)
        P = dict(w)
        P.update(walk_body(w, arms=False))
        arms(P, f, L=offer)
        hand(hand(P, "L", "grip"), "R", "relax")
        P["head"] = (0, K([(rs - 6, 0), (rs + 14, 26)], f), 0)
        return alive(P, f, 1.7)

    Animator(stone).bake(boss - 48, rg, st, eyes(stone, 6, frown=[(boss, 0.0), (boss + 14, 0.4)]))
    vis(D.bits(stone), (boss - 48, b))
    hb = stone.bone_pts("hand.L")[1]
    gv = sets.Groups()
    sets.cy(gv["vial"], (hb.x, hb.y - 0.005, hb.z - 0.075), 0.021, 0.11, 12)
    sets.cy(gv["cap"], (hb.x, hb.y - 0.005, hb.z - 0.010), 0.014, 0.03, 10)
    for k_, o in gv.flush("vial", dict(vial=mats.glow("l-vial", "#FF3E9A", 2.6), cap=metal)).items():
        stone.rig.attach(o, "hand.L")
        vis([o], (boss - 48, b))

    # the supervisor at the wall of screens: a red spider comes up on each as he taps
    tap = S.target("tap")
    tk = [(rg - 14, 0.0)] + [(rg + 8 + 13 * i + d, v_) for i in range(3) for d, v_ in ((-4, 0.0), (0, 1.0), (4, 0.0))]
    for f in range(a, b + 1):
        tap.location = (-4.62, 0.50, 1.09 - 0.045 * cast3d.keyed(tk, f, LIN))
        tap.keyframe_insert("location", frame=f)
    S.reach(dg, "L", tap, [(a, 0.0), (rg - 12, 0.0), (rg, 1.0), (fg - 22, 1.0), (fg - 8, 0.0)])
    desk = [(rg - 14, REST), (rg, (55, 5, 0, 30, 0)), (fg - 22, (55, 5, 0, 30, 0)), (fg - 8, REST)]

    def sup(f):
        P = stand(dg, DG, -90)
        arms(P, f, L=desk)
        hand(hand(P, "L", "point"), "R", "relax")
        P.update(spine=(6, 0, 0), head=(K([(rg, 4), (rg + 46, 4), (rg + 58, -4)], f), K([(rg + 46, 0), (rg + 58, -34)], f), 0))
        return alive(P, f, 2.6)

    Animator(dg).bake(a, b, sup)

    # the tank's glass, the light in it, the screens
    gl = bpy.data.objects["lab-tankglass"]
    sk = [(shut - 1, 0.03), (shut + 12, 1.0), (opens, 1.0), (opens + 10, 0.03)]
    keys(gl, "scale", sk, index=2, ease=True)
    keys(gl, "location", [(f, 3.2 * (1 - s_)) for f, s_ in sk], index=2, ease=True)
    keys(bpy.data.objects["tank"].data, "energy", [(rg + 46, 300), (rg + 50, 1100), (rg + 56, 450), (rg + 62, 1100), (rg + 70, 500), (rg + 78, 1100), (fg - 4, 700), (fg + 8, 300)])
    red = mats.glow("l-red", "#FF2A1E", 1.6)
    for i, y in enumerate((-0.9, 0.6, 2.1)):
        o = spider(f"rig-spider{i}", red, 1.0)
        o.location, o.rotation_euler = (-5.135, y, 1.85), (0, math.radians(-8), 0)
        o.visible_shadow = False
        t0 = rg + 8 + i * 13
        for ax in range(3):
            keys(o, "scale", [(t0 - 1, 0.0), (t0 + 3, 1.15), (t0 + 6, 1.0)], index=ax)
    DC = (-2.6, -1.6)  # where the camera stands for the supervisor at his screens
    hm = head_z(mig)
    return dict(set="lab", range=(a, b), base=-90, check=[(boss - 48, rs + 16, [mig, stone])], hand={5: ((DC[0], DC[1], 1.45), (-4.5, 1.0, 1.4))}, cam=[
        (mi - 6, mi + 8, (M0[0], M0[1], hm), 1.5, 0, 0, 26, -0.004),
        (mi + 20, SCI - 8, (M0[0], M0[1], 1.05), 4.0, 10, 1, 26, 0.004),  # Spider-Man 2099 shows his claws
        (SCI + 6, SCI + 34, (M0[0], M0[1], 1.35), 2.6, -6, 1, 26, 0.002),  # the man in the suit
        (boss - 6, rs - 10, (M0[0] + 0.5, M0[1], 1.25), 3.5, 8, 1, 26, 0.002),  # his boss and the glass
        (rs + 26, rg - 10, (-0.5, 3.0, 1.7), 4.8, -4, 2, 26, 0.004),  # up the steps into the tank
        (rg + 6, rg + 58, None, 0, 0, 0, 26, 0.003),  # the supervisor at the screens (placed by hand)
        (rg + 74, fg + 6, (-0.5, 3.5, 1.9), 4.6, -8, -2, 26, 0.004),  # it runs
        (fg + 24, fg + 46, (-0.5, 1.6, 1.25), 3.2, 6, -2, 26, 0.003),  # out of it: fangs and claws
        (C["ben"] - 12, C["ben"] + 4, (OUTP[0], OUTP[1], hm - 0.02), 1.5, 0, 0, 26, 0.004),
    ])


SEQS = dict(roofA=roofA, street=street, lab=lab, roofB=roofB)

if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = kit.S["sc"] = bpy.context.scene
    Tset = sets.SETS[dict(roofA="roof", roofB="roof").get(F.SEQ, F.SEQ)]()
    Sq = SEQS[F.SEQ]()
    world.eevee(F.SPP, F.SCALE)
    a, b = Sq["range"]
    if F.WHAT == "clash":
        sys.path.append(os.path.join(HERE, "..", "arms", "shots"))
        from v4common import clash
        for fa, fb, chars in Sq["check"]:
            clash(chars, range(max(a, fa), min(b, fb) + 1, 2), [])
        sys.exit(0)
    cd = bpy.data.cameras.new("c")
    cd.clip_start, cd.clip_end, cd.sensor_fit, cd.sensor_height = 0.05, 12000, "VERTICAL", 24.0
    cam = bpy.data.objects.new("c", cd)
    sc.collection.objects.link(cam)
    sc.camera = cam
    take = []
    for i, r in enumerate(Sq["cam"]):
        if i in Sq.get("hand", {}):
            p, l = Sq["hand"][i]
            take.append(camlib.F(r[0], r[1], p, l, r[6], vel=tuple((Vector(l) - Vector(p)).normalized() * r[7])))
        else:
            take += F.shots(Sq["base"], [r])
    camlib.STRETCH = 3
    camlib.Whip(cam, take, fstop=4.0).bake(a, b)
    sc.render.motion_blur_position = "START"  # (the shutter opens ON the frame: centred on it, half of a frame's samples see the frame before, and somebody who comes into the picture on it is half there)
    kit.tryset(sc.eevee, "motion_blur_steps", F.STEPS)
    if "," in F.WHAT or F.WHAT.isdigit():
        for f in (int(x) for x in F.WHAT.split(",")):
            sc.frame_set(f)
            sc.render.filepath = os.path.join(F.OUT, F.SEQ, "st", f"{f:04d}.png")
            bpy.ops.render.render(write_still=True)
    else:
        if "-" in F.WHAT[1:]:
            a, b = (int(x) for x in F.WHAT.split("-"))
        sc.frame_start, sc.frame_end = a, b
        sc.render.filepath = os.path.join(F.OUT, F.SEQ, "fr") + os.sep
        bpy.ops.render.render(animation=True)
    print("FILM3D", F.SEQ, a, b)
