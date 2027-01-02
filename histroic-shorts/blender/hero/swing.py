"""The swing test. He comes down line A, lets go, floats, shoots line B, swings, lets go at the last house, shoots line C into nothing, hangs at the top, looks at his wrist, looks at us, drops.
Where he is comes from path.py (a real weight on a line), how he is held from act.py (hands are places). Every story frame is a cue of the path, none is typed.
  blender -b --factory-startup assets/hero/spidey.blend -P blender/hero/swing.py -- <out folder> <percent> <samples> <frames: 0-155 | 0,18,27 | every6> [blur 0|1]"""
import bpy, sys, os, math, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import street, path, act
from act import unit, rot, arc, ease, X, Y, Z
from mathutils import Matrix, Vector
A_ = sys.argv[sys.argv.index("--") + 1:]; OUT, PC, SAMPLES, WHICH = A_[0], int(A_[1]), int(A_[2]), A_[3]; BLUR = (A_ + ["1"])[4] == "1"
sc = bpy.context.scene; bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"; street.build()
rig = bpy.data.objects["rig"]; rig.rotation_mode = "QUATERNION"; bones = {}
def walk(b): bones[b.name] = (b.parent.name if b.parent else None, tuple(b.head_local), tuple(b.tail_local), np.array(b.matrix_local.to_3x3())); [walk(c) for c in b.children]
[walk(b) for b in rig.data.bones if not b.parent]; body = act.Body(bones)
R = path.run(); N = len(R["t"]); p, v, c = R["p"], R["v"], R["cue"]; LOW1, LET1, CATCH, LET2, TOP, END = c["low1"], c["let1"], c["catch"], c["let2"], c["top"], N - 1
THWIP_B, HIT_B, THWIP_C = LET1 + 11, LET1 + 19, LET2 + 11; LIMP, WIDE, WRIST, US, DROP = THWIP_C + 14, TOP + 11, TOP + 17, TOP + 26, TOP + 30   # line C gives up; his lenses open; he looks at his wrist; at us; he goes
CUTS = [0, LET1 + 6, CATCH + 4, LET2 + 2, TOP + 8, N]; WA, WB = path.WALL_A, path.WALL_B; C_AT = None   # where a house would have to be for line C: set below, the mirror of where line B went
def smooth(a, sig): r = int(sig * 3); w = np.exp(-0.5 * (np.arange(-r, r + 1) / sig) ** 2); w /= w.sum(); return np.stack([np.convolve(np.pad(a[:, j], r, mode="edge"), w, mode="valid") for j in range(a.shape[1])], 1)
E = lambda keys, rnd=1.5: ease(N, keys, rnd)
# ---- the five cameras: each travels with him and turns round him; its place is given from where he is ----
ps = smooth(p, 5.0); C_AT = p[THWIP_C] + (WB - p[THWIP_B]) * (-1, 1, 1)
def track(f0, f1, offs, aims, lens, rolls, fstop):
    fr = np.arange(N); o = ease(N, offs, 2.5); a = ease(N, aims, 2.5); return dict(f0=f0, f1=f1, pos=ps + o, aim=ps + a, lens=lens, roll=ease(N, rolls, 2.5), fstop=fstop)
CAMS = [track(0, CUTS[1], [(0, (1.2, -3.2, -1.6)), (CUTS[1], (0.8, -2.9, -0.8)), (END, (0.8, -2.9, -0.8))], [(0, (0, 0, 0.05)), (END, (0, 0, 0.05))], 40, [(0, -6), (CUTS[1], 4), (END, 4)], 2.0),
        track(CUTS[1], CUTS[2], [(0, (-0.9, 2.8, -0.5)), (CUTS[1], (-0.9, 2.8, -0.5)), (CUTS[2], (-0.7, 2.4, -0.4)), (END, (-0.7, 2.4, -0.4))], [(0, (0.8, -2.0, 1.6)), (CUTS[1], (0.8, -2.0, 1.6)), (CUTS[2], (1.0, -1.6, 2.0)), (END, (1.0, -1.6, 2.0))], 28, [(0, 3), (CUTS[2], -4), (END, -4)], 4.0),   # from under and behind him, looking up his back to the wall the line goes to
        track(CUTS[2], CUTS[3], [(0, (2.2, -3.7, -1.4)), (CUTS[2], (2.2, -3.7, -1.4)), (CUTS[3], (1.2, -2.9, -0.5)), (END, (1.2, -2.9, -0.5))], [(0, (0, 0, 0.1)), (END, (0, 0, 0.1))], 40, [(0, 7), (CUTS[2], 7), (CUTS[3], -3), (END, -3)], 2.0),
        track(CUTS[3], CUTS[4], [(0, (0.9, 2.8, -0.5)), (CUTS[3], (0.9, 2.8, -0.5)), (CUTS[4], (0.7, 2.4, -0.3)), (END, (0.7, 2.4, -0.3))], [(0, (-0.8, -2.0, 1.6)), (CUTS[3], (-0.8, -2.0, 1.6)), (LIMP, (-1.0, -1.6, 2.0)), (CUTS[4], (-1.0, -2.2, 0.6)), (END, (-1.0, -2.2, 0.6))], 28, [(0, -3), (CUTS[4], 4), (END, 4)], 4.0),   # the same picture as the second shot, and this time there is no wall
        track(CUTS[4], N, [(0, (1.3, -3.0, 0.35)), (CUTS[4], (1.3, -3.0, 0.35)), (US, (0.9, -2.2, 0.25)), (END, (0.9, -2.2, 0.25))], [(0, (0, 0, 0.32)), (END, (0, 0, 0.32))], 50, [(0, 2), (END, -2)], 2.0)]
keep = ease(N, [(0, 1), (DROP, 1), (DROP + 6, 0.12), (END, 0.05)], 1.5); zc = ps[:, 2].copy()   # the last camera stops going down with him: he drops out of the picture
for f in range(1, N): zc[f] = zc[f - 1] + (ps[f, 2] - ps[f - 1, 2]) * keep[f]
for k in ("pos", "aim"): CAMS[4][k][:, 2] += zc - ps[:, 2]
shot_of = lambda f: next(i for i in range(5) if CUTS[i] <= f < CUTS[i + 1])
# ---- how the whole body lies in the air ----
head_ = np.stack([unit((q[0], q[1], 0)) for q in smooth(v, 4)]); lean = E([(0, -28), (LOW1, -4), (LET1, 32), (LET1 + 9, 8), (THWIP_B, -12), (HIT_B, -16), (CATCH, -26), (CATCH + 10, -4), (LET2, 38), (LET2 + 9, 10), (THWIP_C, -8), (LIMP, -4), (WIDE, 0), (DROP, 6), (END, 30)], 2)
hang = E([(0, 1), (LET1, 1), (LET1 + 6, 0), (HIT_B + 2, 0), (CATCH + 4, 1), (LET2, 1), (LET2 + 6, 0), (END, 0)], 2)
bend = E([(0, -14), (LOW1, -10), (LET1, 22), (LET1 + 8, 8), (THWIP_B, -6), (HIT_B, -8), (CATCH, -14), (CATCH + 10, -8), (LET2, 24), (LET2 + 8, 6), (THWIP_C, -6), (LIMP, 0), (WIDE, 4), (WRIST + 2, 14), (US, 6), (DROP, 10), (END, 18)])
twist = E([(0, 12), (LET1, 10), (THWIP_B, -22), (HIT_B, -18), (CATCH, -12), (LET2, -10), (THWIP_C, 22), (LIMP, 14), (WIDE, 4), (END, 0)]); side = E([(0, 8), (LET1, 8), (LET1 + 8, 0), (HIT_B, 0), (CATCH + 4, -8), (LET2, -8), (LET2 + 8, 0), (END, 0)])
LEGS = [(0, (-12, 8, 28, 38), (-28, 6, 62, 40)), (LOW1, (8, 7, 14, 45), (-18, 5, 40, 45)), (LET1, (78, 10, 100, 25), (30, 6, 26, 38)), (LET1 + 9, (58, 14, 92, 28), (14, 10, 58, 35)), (THWIP_B + 2, (-6, 4, 70, 40), (16, 4, 30, 35)),
        (HIT_B, (-8, 4, 64, 42), (14, 4, 28, 35)), (CATCH, (-14, 4, 46, 40), (0, 5, 20, 40)), (CATCH + 10, (-16, 5, 38, 45), (8, 7, 14, 45)), (LET2, (28, 6, 24, 38), (80, 10, 102, 25)), (LET2 + 9, (12, 10, 52, 35), (56, 14, 90, 28)),
        (THWIP_C + 2, (16, 4, 30, 35), (-6, 4, 70, 40)), (LIMP, (18, 6, 40, 30), (-4, 6, 56, 34)), (WIDE - 1, (14, 12, 28, 12), (6, 12, 36, 14)), (WIDE + 5, (26, 12, 40, 10), (-4, 12, 30, 14)), (WIDE + 11, (2, 12, 26, 12), (22, 12, 44, 10)),
        (WIDE + 17, (16, 14, 30, 10), (8, 14, 34, 12)), (DROP, (20, 14, 34, 10), (10, 14, 36, 10)), (END, (56, 20, 74, 5), (42, 22, 60, 5))]
lag = lambda a, n: np.concatenate([np.repeat(a[:1], n, 0), a[:-n]])   # the legs come a little after the trunk
legL, legR = lag(E([(k[0], k[1]) for k in LEGS]), 2), lag(E([(k[0], k[2]) for k in LEGS]), 2)
# ---- the arms: a hand is a place. Each hand has a few places it can be (on its line, trailing, aiming, in front of his face, up in the fall) and a weight for each ----
gripA = E([(0, 1), (LET1 - 1, 1), (LET1 + 4, 0), (END, 0)], 1); reachA = E([(0, 0.50), (LOW1, 0.535), (LET1, 0.47), (END, 0.47)])
aimC = E([(0, 0), (LET2 + 2, 0), (LET2 + 9, 1), (WIDE - 3, 1), (WIDE + 5, 0), (END, 0)]); lookW = E([(0, 0), (WIDE - 2, 0), (WRIST, 1), (DROP, 1), (DROP + 5, 0), (END, 0)]); fallR = E([(0, 0), (DROP - 1, 0), (DROP + 5, 1), (END, 1)]); low = E([(0, 0), (TOP, 0), (WIDE, 1), (END, 1)])   # low: from the top on an elbow hangs down, never out (no T)
restR = E([(0, (-0.30, 0.30, -0.28)), (LET1, (-0.30, 0.30, -0.28)), (LET1 + 10, (-0.40, 0.22, -0.05)), (CATCH, (-0.34, 0.30, -0.22)), (LET2, (-0.30, 0.32, -0.26)), (END, (-0.26, -0.20, -0.14))])
gripB = E([(0, 0), (LET1 + 2, 0), (LET1 + 8, 1), (LET2 - 1, 1), (LET2 + 4, 0), (END, 0)], 1); reachB = E([(0, 0.42), (LET1 + 2, 0.42), (THWIP_B, 0.535), (HIT_B, 0.535), (CATCH, 0.49), (CATCH + 10, 0.535), (LET2, 0.46), (END, 0.46)]); fallL = E([(0, 0), (DROP, 0), (DROP + 6, 1), (END, 1)])
restL = E([(0, (0.30, 0.32, -0.26)), (LOW1, (0.34, 0.26, -0.20)), (LET1, (0.40, 0.10, -0.02)), (LET2 + 4, (0.36, 0.20, -0.10)), (LET2 + 12, (0.40, 0.16, -0.12)), (TOP, (0.42, 0.04, -0.06)), (WIDE + 2, (0.34, -0.16, -0.20)), (US, (0.28, -0.24, -0.10)), (END, (0.28, -0.24, -0.10))])   # startled: the free hand comes in low, never a T
fistR = E([(0, 1), (LET1 - 1, 1), (LET1 + 3, 0.15), (END, 0.1)], 1); thwR = E([(0, 0), (LET2 + 5, 0), (THWIP_C - 1, 1), (WIDE - 3, 1), (WIDE + 4, 0.15), (END, 0)], 1); palmR = E([(0, 0), (LET2 + 4, 0), (THWIP_C - 1, 1), (US, 1), (DROP + 4, 0), (END, 0)])
fistL = E([(0, 0.2), (HIT_B, 0.1), (HIT_B + 3, 1), (LET2 - 1, 1), (LET2 + 3, 0.15), (END, 0.1)], 1); thwL = E([(0, 0), (LET1 + 5, 0), (THWIP_B - 1, 1), (HIT_B, 1), (HIT_B + 3, 0), (END, 0)], 1); palmL = E([(0, 0), (LET1 + 4, 0), (THWIP_B - 1, 1), (HIT_B, 1), (HIT_B + 4, 0), (END, 0)])
# ---- where he looks (the head goes before the arm) and what his lenses do ----
seeB = E([(0, 0), (LET1 - 2, 0), (LET1 + 4, 1), (HIT_B + 2, 1), (HIT_B + 8, 0), (END, 0)]); seeC = E([(0, 0), (LET2 - 3, 0), (LET2 + 3, 1), (WIDE + 1, 1), (WRIST - 1, 0), (END, 0)]); seeW = E([(0, 0), (WIDE + 2, 0), (WRIST, 1), (US - 3, 1), (US, 0), (END, 0)]); seeUs = E([(0, 0), (US - 3, 0), (US + 1, 1), (END, 1)])
squint = E([(0, 0.35), (LET1, 0.2), (THWIP_B - 3, 0.6), (HIT_B, 0.3), (CATCH, 0.45), (LET2, 0.2), (THWIP_C - 3, 0.6), (LIMP, 0.5), (WIDE, 0.45), (WIDE + 3, 0), (END, 0)], 1)
wide = E([(0, 0), (WIDE, 0), (WIDE + 3, 1), (WRIST, 0.6), (US - 3, 0.5), (US + 1, 1), (END, 1)], 0.8); sad = E([(0, 0), (WRIST - 2, 0), (WRIST + 3, 0.6), (US - 3, 0.5), (US, 0), (END, 0)], 1)
# ---- solve every frame ----
Q, LOC, LOCALS, GRIP, EYE = [], [], [], {"L": [], "R": []}, []
for f in range(N):
    h = head_[f]; wall = WA if f < (LET1 + THWIP_B) // 2 else WB; P = dict(bend=bend[f], twist=twist[f], side=side[f], legL=tuple(legL[f]), legR=tuple(legR[f])); D, pos = body.spine(P)
    U0 = unit(Z * (1 - 0.85 * hang[f]) + unit(wall - p[f]) * 0.85 * hang[f]); B0 = np.stack([np.cross(-h, Z), -h, Z], 1); q = arc(Z, U0) @ rot(np.cross(h, Z), lean[f]) @ B0; loc = p[f] - q @ pos["Spine2"]; Q.append(q); LOC.append(loc)
    W = lambda x: q.T @ (np.asarray(x) - loc); sh = {s_: loc + q @ (pos["Spine2"] + D["Spine2"] @ (body.H[n + "Arm"] - body.H["Spine2"])) for s_, n in (("L", "Left"), ("R", "Right"))}; up = q.T @ Z
    def hand(sd, places):  # places: [(weight, vector from the shoulder in his own frame, where the elbow points)]: the hand swings round the shoulder from one to the next
        w = np.array([k[0] for k in places]); w = w / w.sum(); d = unit(sum(wi * unit(k[1]) for wi, k in zip(w, places))); L = sum(wi * np.linalg.norm(k[1]) for wi, k in zip(w, places)); return W(sh[sd]) + d * L, unit(sum(wi * unit(k[2]) for wi, k in zip(w, places)))
    dA, dB, dC = q.T @ unit(WA - sh["R"]), q.T @ unit(WB - sh["L"]), q.T @ unit(C_AT - sh["R"])
    atR, poleR = hand("R", [(max(1e-4, 1 - gripA[f] - aimC[f] - lookW[f] - fallR[f]), restR[f], np.array((-0.5, 0.75, 0.35)) * (1 - low[f]) + np.array((-0.6, 0.3, -0.8)) * low[f]), (gripA[f], dA * reachA[f], (-0.9, -0.25, -0.35)), (aimC[f], dC * 0.535, (-0.8, 0.1, -0.6)), (lookW[f], (-0.22, -0.32, 0.08), (-0.6, 0.2, -0.8)), (fallR[f], (-0.12, -0.28, 0.36), (-0.7, 0.3, -0.6))])
    atL, poleL = hand("L", [(max(1e-4, 1 - gripB[f] - fallL[f]), restL[f], np.array((0.5, 0.75, 0.35)) * (1 - low[f]) + np.array((0.6, 0.3, -0.8)) * low[f]), (gripB[f], dB * reachB[f], (0.9, -0.25, -0.35)), (fallL[f], (0.20, -0.30, 0.30), (0.7, 0.3, -0.6))])   # falling: hands come up in FRONT of him, elbows bent and low, never out to a T
    P["armR"] = dict(at=atR, pole=poleR, fist=fistR[f], thwip=thwR[f], wrist=-32 * thwR[f], palm=up, palmw=palmR[f])
    P["armL"] = dict(at=atL, pole=poleL, fist=fistL[f], thwip=thwL[f], wrist=-32 * thwL[f], palm=up, palmw=palmL[f])
    hd = loc + q @ (pos["Spine2"] + D["Spine2"] @ (body.H["Head"] - body.H["Spine2"]) + np.array((0, 0, 0.1))); ahead = unit(unit(v[f]) + h * 0.6)
    look = (1 - min(1, seeB[f] + seeC[f] + seeW[f] + seeUs[f])) * ahead + seeB[f] * unit(WB - hd) + seeC[f] * unit(C_AT - hd) + seeW[f] * unit(loc + q @ atR - hd) + seeUs[f] * unit(CAMS[4]["pos"][f] - hd); P["look"] = q.T @ unit(look)
    D, pos = body.solve(P, D, pos); LOCALS.append(body.local(D)); EYE.append(loc + q @ pos["Head"])
    for s_, n in (("L", "Left"), ("R", "Right")): GRIP[s_].append(loc + q @ pos[n + "Grip"])
GRIP = {k: np.array(a) for k, a in GRIP.items()}; LOC = np.array(LOC); EYE = np.array(EYE)
# ---- the three lines. A line is drawn every frame as its own tube (one shape a frame, so it bends and blurs); it is never thinner than three dots on the screen ----
NODES = 26
def straight(a, b): return a + (b - a) * np.linspace(0, 1, NODES)[:, None]
def limp(x, vel, pin, steps, wallx=None, drag=1.0, sub=10):
    """A line let go: verlet. pin(f) -> where its first node is held at frame step f; returns its nodes for every step."""
    seg = np.linalg.norm(x[1:] - x[:-1], axis=1).mean(); dt = 1 / (30 * sub); prev = x - vel * dt; out = []
    for k in range(steps):
        for s_ in range(sub):
            x, prev = x + (x - prev) * (1 - drag * dt) + np.array((0, 0, -9.81)) * dt * dt, x; x[0] = pin(k + (s_ + 1) / sub)
            for it in range(14):
                d = x[1:] - x[:-1]; n = np.linalg.norm(d, axis=1, keepdims=True); corr = d * (1 - seg / np.maximum(n, 1e-9)) * 0.5; x[:-1] += corr; x[1:] -= corr; x[0] = pin(k + (s_ + 1) / sub)
            if wallx is not None: x[:, 0] = np.maximum(x[:, 0], wallx) if wallx < 0 else np.minimum(x[:, 0], wallx)
        out.append(x.copy())
    return out
gv = np.gradient(GRIP["R"], 1 / 30, axis=0), np.gradient(GRIP["L"], 1 / 30, axis=0); lerp = lambda a, k: a[min(int(k), len(a) - 1)] + (a[min(int(k) + 1, len(a) - 1)] - a[min(int(k), len(a) - 1)]) * (k - int(k))
LINE = {"A": [straight(WA, GRIP["R"][f]) for f in range(LET1 + 1)], "B": [], "C": []}
LINE["A"] += limp(LINE["A"][-1].copy(), np.linspace(0, 1, NODES)[:, None] * (gv[0][LET1] + unit(WA - GRIP["R"][LET1]) * 22), lambda k: WA, N - LET1 - 1, wallx=-7.86)
for f in range(N):
    g = GRIP["L"][f]
    if f <= LET2: LINE["B"].append(straight(g, g + (WB - g) * np.clip((f - THWIP_B) / (HIT_B - THWIP_B), 0, 1)))   # it flies out in eight frames, then it holds
LINE["B"] += [q_[::-1] for q_ in limp(LINE["B"][-1][::-1].copy(), np.linspace(0, 1, NODES)[:, None] * (gv[1][LET2] + unit(WB - GRIP["L"][LET2]) * 22), lambda k: WB, N - LET2 - 1, wallx=7.86)]
dirC = unit(C_AT - GRIP["R"][THWIP_C]); tipC = lambda f: GRIP["R"][THWIP_C] + dirC * 3.0 * (f - THWIP_C) + v[THWIP_C] * 0.5 * (f - THWIP_C) / 30
for f in range(LIMP + 1): LINE["C"].append(straight(GRIP["R"][f], GRIP["R"][f] if f < THWIP_C else tipC(f)))
LINE["C"] += limp(LINE["C"][-1].copy(), (1 - np.linspace(0, 1, NODES)[:, None]) * gv[0][LIMP] + np.linspace(0, 1, NODES)[:, None] * (dirC * 16 + np.array((0, 0, 2.0))), lambda k: lerp(GRIP["R"], LIMP + k), N - LIMP - 1, drag=1.6)
def tube(nodes, cam, lens, k=6):
    t = np.gradient(nodes, axis=0); n = np.linalg.norm(t, axis=1, keepdims=True); t = np.where(n > 1e-7, t / np.maximum(n, 1e-9), Z); u = unit(np.cross(t[0], X if abs(t[0] @ X) < 0.9 else Y)); rings = []
    for i in range(len(nodes)):
        u = unit(u - (u @ t[i]) * t[i]); w = np.cross(t[i], u); r = max(0.009, 0.0009 * np.linalg.norm(nodes[i] - cam) * 35 / lens) if n.max() > 1e-6 else 0.0
        rings.append([nodes[i] + r * (math.cos(a) * u + math.sin(a) * w) for a in np.arange(k) * 2 * math.pi / k])
    return np.array(rings).reshape(-1, 3)
wm = bpy.data.materials.new("web"); wm.use_nodes = True; b_ = next(n for n in wm.node_tree.nodes if n.type == "BSDF_PRINCIPLED"); b_.inputs["Base Color"].default_value = (0.93, 0.95, 0.97, 1); b_.inputs["Roughness"].default_value = 0.4; b_.inputs["Emission Color"].default_value = (1, 1, 1, 1); b_.inputs["Emission Strength"].default_value = 0.35
for name, frames in LINE.items():
    assert len(frames) == N, (name, len(frames)); k = 6; me = bpy.data.meshes.new("line" + name); me.from_pydata([(0, 0, 0)] * (NODES * k), [], [(i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j) for i in range(NODES - 1) for j in range(k)])
    me.materials.append(wm); me.shade_smooth(); o = bpy.data.objects.new("line" + name, me); sc.collection.objects.link(o); o.visible_shadow = False; o.shape_key_add(name="Basis")
    for f in range(N):
        cam = CAMS[shot_of(f)]; kb = o.shape_key_add(name="f%03d" % f); kb.data.foreach_set("co", tube(frames[f], cam["pos"][f], cam["lens"]).ravel())
        for g, val in ((f - 1, 0), (f, 1), (f + 1, 0)): kb.value = val; kb.keyframe_insert("value", frame=g)
def splat(name, at, side, born):  # where a line sticks to a wall: a little star of web, there from the frame the line arrives
    rr = np.random.default_rng(len(name) + int(at[1])); n = 11; ang = np.sort(rr.uniform(0, 2 * math.pi, n)); pts = [(0, 0, 0)]
    for i, a in enumerate(ang): pts += [(0.02, math.cos(a) * rr.uniform(0.35, 0.7), math.sin(a) * rr.uniform(0.35, 0.7)), (0.02, math.cos(a + 0.28) * 0.12, math.sin(a + 0.28) * 0.12)]
    me = bpy.data.meshes.new(name); me.from_pydata(pts, [], [(0, 1 + 2 * i, 2 + 2 * i) for i in range(n)] + [(0, 2 + 2 * i, 1 + 2 * ((i + 1) % n)) for i in range(n)]); me.materials.append(wm); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); o.location = at + np.array((-side * 0.05, 0, 0)); o.scale = (-side, 1, 1)
    if born: [(setattr(o, "scale", (-side * s_, s_, s_)), o.keyframe_insert("scale", frame=g)) for g, s_ in ((born - 1, 0.001), (born + 1, 1))]
splat("stuckA", WA, -1, 0); splat("stuckB", WB, 1, HIT_B)
# ---- keys ----
pbs = rig.pose.bones; last = {}
for pb in pbs: pb.rotation_mode = "QUATERNION"   # (the rig comes with XYZ angles: turns given as quaternions would be ignored)
def quat(m, key):
    qq = Matrix(m.tolist()).to_quaternion()
    if key in last and last[key].dot(qq) < 0: qq.negate()
    last[key] = qq.copy(); return qq
eyes = [o for o in bpy.data.objects if o.name.startswith("eye.")]
for f in range(N):
    rig.location = LOC[f]; rig.rotation_quaternion = quat(Q[f], "rig"); rig.keyframe_insert("location", frame=f); rig.keyframe_insert("rotation_quaternion", frame=f)
    for n, m in LOCALS[f].items(): pbs[n].rotation_quaternion = quat(m, n); pbs[n].keyframe_insert("rotation_quaternion", frame=f)
    for o in eyes:
        for k, val in (("squint", squint[f]), ("wide", wide[f]), ("sad", sad[f])): kb = o.data.shape_keys.key_blocks[k]; kb.value = float(np.clip(val, 0, 1)); kb.keyframe_insert("value", frame=f)
focus = bpy.data.objects.new("focus", None); sc.collection.objects.link(focus); cams = []
for f in range(N): focus.location = EYE[f]; focus.keyframe_insert("location", frame=f)
for i, C in enumerate(CAMS):
    o = bpy.data.objects.new("cam%d" % (i + 1), bpy.data.cameras.new("cam%d" % (i + 1))); sc.collection.objects.link(o); o.rotation_mode = "QUATERNION"; o.data.lens = C["lens"]; o.data.clip_start = 0.2; o.data.clip_end = 3000; o.data.dof.use_dof = True; o.data.dof.focus_object = focus; o.data.dof.aperture_fstop = C["fstop"]; cams.append(o)
    for f in range(max(0, C["f0"] - 2), min(N, C["f1"] + 2)):
        d = Vector(C["aim"][f] - C["pos"][f]); qq = d.to_track_quat("-Z", "Y") @ Matrix.Rotation(math.radians(C["roll"][f]), 4, "Z").to_quaternion()
        if ("c", i) in last and last[("c", i)].dot(qq) < 0: qq.negate()
        last[("c", i)] = qq.copy(); o.location = C["pos"][f]; o.rotation_quaternion = qq; o.keyframe_insert("location", frame=f); o.keyframe_insert("rotation_quaternion", frame=f)
    m = sc.timeline_markers.new("shot%d" % (i + 1), frame=C["f0"]); m.camera = o
# ---- what could be wrong, said before a frame is drawn ----
for f in range(N):
    for s_, on, wall in (("R", gripA[f] > 0.98, WA), ("L", fistL[f] > 0.98 and gripB[f] > 0.98, WB)):
        if on:
            a, b = GRIP[s_][f], wall; t_ = np.clip((EYE[f] + (0, 0, 0.1) - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1); dist = np.linalg.norm(EYE[f] + (0, 0, 0.1) - (a + (b - a) * t_))
            if dist < 0.13: print("WARN line through his head, frame", f, round(dist, 3))
print("frames", N, "cuts", CUTS, "thwip B", THWIP_B, "hits", HIT_B, "thwip C", THWIP_C, "limp", LIMP, "wide", WIDE, "wrist", WRIST, "us", US, "drop", DROP)
print("shots (s):", [round((CUTS[i + 1] - CUTS[i]) / 30, 2) for i in range(5)], "| he fills", [round(1.8 / (np.linalg.norm(CAMS[i]["pos"][f] - p[f]) * 36 / CAMS[i]["lens"]), 2) for i in range(5) for f in (CUTS[i], CUTS[i + 1] - 1)], "of the height at each shot's start and end")
# ---- draw ----
r = sc.render; r.engine = "BLENDER_EEVEE"; r.resolution_x, r.resolution_y, r.resolution_percentage = 1080, 1920, PC; r.fps = 30; sc.frame_start, sc.frame_end = 0, N - 1; sc.eevee.taa_render_samples = SAMPLES; sc.eevee.use_raytracing = True
sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"; r.use_motion_blur = BLUR; r.motion_blur_shutter = 0.4
for k, val in (("motion_blur_steps", 4), ("motion_blur_position", "START")):
    for holder in (sc.eevee, r):
        if hasattr(holder, k): setattr(holder, k, val)
if WHICH == "none": sys.exit()
fl = list(range(0, N, int(WHICH[5:]))) if WHICH.startswith("every") else [g for part in WHICH.split(",") for g in (range(int(part.split("-")[0]), int(part.split("-")[1]) + 1) if "-" in part else [int(part)])]
os.makedirs(OUT, exist_ok=True)
for f in fl:
    if f >= N or os.path.exists(os.path.join(OUT, "f%04d.png" % f)): continue
    sc.frame_set(f); sc.camera = cams[shot_of(f)]; r.filepath = os.path.join(OUT, "f%04d.png" % f); bpy.ops.render.render(write_still=True); print("drawn", f, flush=True)
