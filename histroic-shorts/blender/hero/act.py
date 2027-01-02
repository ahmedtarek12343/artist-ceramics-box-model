"""Pose the 3D hero from places and directions, never from joint angles typed by hand: a hand is a PLACE (two bones solved, the elbow's side named, the hinge kept a hinge), a thigh is a direction, a knee one angle,
the spine one bend shared by three bones, the head looks AT something. Everything in the body's own frame: x his left, y his back, z up (he faces -y).       python blender/hero/act.py  checks the maths."""
import math, numpy as np
X, Y, Z = np.eye(3)
def unit(v): v = np.asarray(v, float); n = np.linalg.norm(v); return v / n if n > 1e-9 else v
def rot(axis, deg):
    x, y, z = unit(axis); t = math.radians(deg); c, s = math.cos(t), math.sin(t); k = 1 - c
    return np.array(((c + x * x * k, x * y * k - z * s, x * z * k + y * s), (y * x * k + z * s, c + y * y * k, y * z * k - x * s), (z * x * k - y * s, z * y * k + x * s, c + z * z * k)))
def arc(a, b):  # the shortest turn that takes direction a to direction b
    a, b = unit(a), unit(b); ax = np.cross(a, b); s = np.linalg.norm(ax); c = float(a @ b)
    if s < 1e-8: return np.eye(3) if c > 0 else rot(np.cross(a, X if abs(a[0]) < 0.9 else Y), 180)
    return rot(ax / s, math.degrees(math.atan2(s, c)))
def about(axis, a, b):  # the angle round axis that takes a to b
    axis = unit(axis); a = unit(a - (a @ axis) * axis); b = unit(b - (b @ axis) * axis); return math.degrees(math.atan2(axis @ np.cross(a, b), a @ b))
def ease(n, keys, round_=1.5):
    """A channel over n frames from keys [(frame, value), ...]: eased in and out between the keys, then its corners rounded, so no move starts at full speed."""
    f = np.arange(n, dtype=float); fr = np.array([k[0] for k in keys], float); va = np.array([np.atleast_1d(np.asarray(k[1], float)) for k in keys])
    i = np.clip(np.searchsorted(fr, f, side="right") - 1, 0, len(fr) - 2); u = np.clip((f - fr[i]) / (fr[i + 1] - fr[i]), 0, 1); u = u * u * (3 - 2 * u); out = va[i] * (1 - u[:, None]) + va[i + 1] * u[:, None]
    if round_: r = int(round_ * 3); w = np.exp(-0.5 * (np.arange(-r, r + 1) / round_) ** 2); w /= w.sum(); out = np.stack([np.convolve(np.pad(out[:, j], r, mode="edge"), w, mode="valid") for j in range(out.shape[1])], 1)
    return out[:, 0] if out.shape[1] == 1 else out
OPEN, SHUT = np.array((10, 14, 10.0)), np.array((74, 94, 66.0))
class Body:
    def __init__(s, bones):  # bones: {name: (parent or None, head, tail, rest 3x3)} in the armature's space
        s.par = {n: b[0] for n, b in bones.items()}; s.H = {n: np.array(b[1], float) for n, b in bones.items()}; s.R = {n: np.array(b[3], float) for n, b in bones.items()}
        s.dir = {n: unit(np.array(b[2]) - np.array(b[1])) for n, b in bones.items()}; s.len = {n: float(np.linalg.norm(np.array(b[2]) - np.array(b[1]))) for n, b in bones.items()}; s.names = list(bones)
    def spine(s, P):
        D = {"Hips": np.eye(3)}; pos = {"Hips": s.H["Hips"].copy()}; S = lambda f: rot(Z, P.get("twist", 0) * f) @ rot(Y, P.get("side", 0) * f) @ rot(X, P.get("bend", 0) * f)
        for n, f in (("Spine", 1 / 3), ("Spine1", 2 / 3), ("Spine2", 1.0)): D[n] = S(f); s.place(n, D, pos)
        return D, pos
    def place(s, n, D, pos): p = s.par[n]; pos[n] = pos[p] + D[p] @ (s.H[n] - s.H[p])
    def solve(s, P, D=None, pos=None):
        """P: bend side twist (degrees: forward, to his left, turning left) | look (a direction) tilt | legL legR = (forward, out, knee, toes) | armL armR = dict(at=place of the wrist, pole=where the elbow points,
        palm=where the palm faces or None, wrist=degrees bent to the palm, fist 0..1, thwip 0..1).  Returns the turn of every bone and where every joint is."""
        if D is None: D, pos = s.spine(P)
        ch = D["Spine2"]; fwd = ch @ -Y; look = unit(P.get("look", fwd)); ang = math.degrees(math.acos(float(np.clip(fwd @ look, -1, 1)))); ax = np.cross(fwd, look)
        T = (lambda f: rot(ax, min(ang, 72) * f)) if ang > 0.5 and np.linalg.norm(ax) > 1e-6 else (lambda f: np.eye(3))
        D["Neck"] = T(0.4) @ ch; s.place("Neck", D, pos); D["Head"] = rot(T(1) @ fwd, P.get("tilt", 0)) @ T(1) @ ch; s.place("Head", D, pos)
        for sd, sg in (("Left", 1), ("Right", -1)):
            a = P["arm" + sd[0]]; sh, ar, fo, ha = sd + "Shoulder", sd + "Arm", sd + "ForeArm", sd + "Hand"
            D[sh] = ch; s.place(sh, D, pos); s.place(ar, D, pos); up = float(unit(a["at"] - pos[ar]) @ (ch @ Z)); D[sh] = ch @ rot(Y, -sg * 30 * max(0.0, up)); s.place(ar, D, pos)  # the shoulder rides up with a high hand
            s0 = pos[ar]; r = a["at"] - s0; la, lb = s.len[ar], s.len[fo]; d = float(np.clip(np.linalg.norm(r), 0.16, (la + lb) * 0.997)); rh = unit(r); e = unit(a["pole"] - (a["pole"] @ rh) * rh)
            x = (la * la - lb * lb + d * d) / (2 * d); el = s0 + x * rh + math.sqrt(max(la * la - x * x, 0.0)) * e; wr = s0 + d * rh; da, df = unit(el - s0), unit(wr - el)
            D0 = arc(D[sh] @ s.dir[ar], da) @ D[sh]; D[ar] = rot(da, about(da, D0 @ np.cross(s.dir[ar], s.dir[fo]), np.cross(e, rh))) @ D0  # turned so the elbow bends the way an elbow bends
            pos[fo] = el; D[fo] = arc(D[ar] @ s.dir[fo], df) @ D[ar]; pos[ha] = wr
            v = unit(s.H[sd + "HandPinky1"] - s.H[sd + "HandIndex1"]); palm0 = -sg * unit(np.cross(unit(s.H[sd + "HandMiddle1"] - s.H[ha]), v)); Dh = D[fo]
            if a.get("palm") is not None: Dh = rot(df, float(np.clip(about(df, Dh @ palm0, a["palm"]), -85, 85)) * a.get("palmw", 1.0)) @ Dh
            Dh = rot(Dh @ v, sg * a.get("wrist", 0)) @ Dh; D[ha] = Dh; fist, thw = a.get("fist", 0.0), a.get("thwip", 0.0); pos[sd + "Grip"] = wr + Dh @ s.dir[ha] * 0.075; pos[sd + "Palm"] = Dh @ palm0
            for fn in ("Index", "Middle", "Ring", "Pinky"):
                c = OPEN + (SHUT - OPEN) * max(fist, thw if fn in ("Middle", "Ring") else 0.0)
                if fn in ("Index", "Pinky"): c = c * (1 - thw * (1 - fist)) + np.array((-8, 3, 3.0)) * thw * (1 - fist)
                tot = 0.0
                for i, ci in zip("123", c): tot += ci; n = sd + "Hand" + fn + i; D[n] = rot(Dh @ v, sg * tot) @ Dh; s.place(n, D, pos)
            tot = 0.0
            for i, ci in zip("123", (8 + 30 * fist - 22 * thw, 6 + 34 * fist - 4 * thw, 4 + 36 * fist)): n = sd + "HandThumb" + i; tot += ci; D[n] = rot(Dh @ np.cross(s.dir[sd + "HandThumb1"], palm0), tot) @ Dh; s.place(n, D, pos)
            fl, ab, kn, ft = P["leg" + sd[0]]; D[sd + "UpLeg"] = rot(Y, -sg * ab) @ rot(X, -fl); D[sd + "Leg"] = D[sd + "UpLeg"] @ rot(X, kn); D[sd + "Foot"] = D[sd + "Leg"] @ rot(X, ft); D[sd + "ToeBase"] = D[sd + "Foot"] @ rot(X, ft * 0.35)
            for n in ("UpLeg", "Leg", "Foot", "ToeBase"): s.place(sd + n, D, pos)
        return D, pos
    def local(s, D):  # what Blender wants: each bone's own turn, as a matrix, parent's turn taken out
        return {n: s.R[n].T @ (D[s.par[n]].T if s.par[n] else np.eye(3)) @ D[n] @ s.R[n] for n in s.names if n in D}
if __name__ == "__main__":  # a stick man with the real man's joints: the hand must land on its place, the elbow must keep its length, a straight pose must be the rest pose
    B = {"Hips": (None, (0, 0, 1.0), (0, 0, 1.1), np.eye(3)), "Spine": ("Hips", (0, 0, 1.1), (0, 0, 1.2), np.eye(3)), "Spine1": ("Spine", (0, 0, 1.2), (0, 0, 1.33), np.eye(3)), "Spine2": ("Spine1", (0, 0, 1.33), (0, 0, 1.54), np.eye(3)),
         "Neck": ("Spine2", (0, 0, 1.54), (0, 0, 1.59), np.eye(3)), "Head": ("Neck", (0, 0, 1.59), (0, 0, 1.8), np.eye(3))}
    for sd, g in (("Left", 1), ("Right", -1)):
        B.update({sd + "Shoulder": ("Spine2", (g * .066, -.012, 1.508), (g * .213, -.019, 1.438), np.eye(3)), sd + "Arm": (sd + "Shoulder", (g * .213, -.019, 1.438), (g * .388, -.017, 1.24), np.eye(3)),
                  sd + "ForeArm": (sd + "Arm", (g * .388, -.017, 1.24), (g * .527, -.215, 1.107), np.eye(3)), sd + "Hand": (sd + "ForeArm", (g * .527, -.215, 1.107), (g * .573, -.283, 1.047), np.eye(3)),
                  sd + "UpLeg": ("Hips", (g * .111, .007, .972), (g * .149, -.028, .527), np.eye(3)), sd + "Leg": (sd + "UpLeg", (g * .149, -.028, .527), (g * .204, -.013, .074), np.eye(3)),
                  sd + "Foot": (sd + "Leg", (g * .204, -.013, .074), (g * .201, -.162, .03), np.eye(3)), sd + "ToeBase": (sd + "Foot", (g * .201, -.162, .03), (g * .203, -.218, .014), np.eye(3))})
        for fn, p in (("Index", (.558, -.324, 1.065)), ("Middle", (.576, -.304, 1.052)), ("Ring", (.585, -.285, 1.043)), ("Pinky", (.586, -.264, 1.032)), ("Thumb", (.528, -.266, 1.1))):
            q = np.array(p) * (g, 1, 1); prev = sd + "Hand"
            for i in "123": B[sd + "Hand" + fn + i] = (prev, tuple(q), tuple(q + (0, -.025, -.02)), np.eye(3)); prev = sd + "Hand" + fn + i; q = q + (0, -.025, -.02)
    b = Body(B); rest = dict(look=-Y, legL=(0, 0, 0, 0), legR=(0, 0, 0, 0))
    for sd, g in (("L", 1), ("R", -1)): n = "Left" if g > 0 else "Right"; rest["arm" + sd] = dict(at=b.H[n + "Hand"], pole=b.H[n + "ForeArm"] - b.H[n + "Arm"])  # the elbow where it is at rest
    D, pos = b.solve(rest); assert all(np.allclose(D[n], np.eye(3), atol=2e-2) for n in ("Hips", "Spine2", "Head", "LeftArm", "LeftForeArm", "RightArm", "RightUpLeg", "LeftLeg")), "the rest pose must come out as the rest pose"
    for at in ((.25, -.1, 1.95), (-.5, .2, 1.2), (.1, -.45, 1.5), (.55, .3, 1.1)):
        for sd, g in (("L", 1), ("R", -1)):
            P = dict(rest, bend=15, twist=-20, side=5); P["arm" + sd] = dict(at=np.array(at) * (g, 1, 1), pole=np.array((g * .8, .2, -.5)), fist=1, palm=Z); D, pos = b.solve(P); n = "Left" if g > 0 else "Right"
            reach = np.linalg.norm(np.array(at) * (g, 1, 1) - pos[n + "Arm"]); ok = reach < (b.len[n + "Arm"] + b.len[n + "ForeArm"]) * 0.997
            assert abs(np.linalg.norm(pos[n + "ForeArm"] - pos[n + "Arm"]) - b.len[n + "Arm"]) < 1e-6 and abs(np.linalg.norm(pos[n + "Hand"] - pos[n + "ForeArm"]) - b.len[n + "ForeArm"]) < 1e-6, "a bone changed its length"
            assert not ok or np.allclose(pos[n + "Hand"], np.array(at) * (g, 1, 1), atol=1e-6), "the hand missed its place"; assert all(abs(np.linalg.det(m) - 1) < 1e-6 for m in D.values()), "not a turn"
    D, pos = b.solve(dict(rest, legL=(60, 10, 90, 20))); assert pos["LeftLeg"][1] < -0.3 and pos["LeftFoot"][2] < pos["LeftLeg"][2] and pos["LeftLeg"][0] > .15, "a raised knee goes forward and out, the shin hangs under it"
    assert np.allclose(ease(5, [(0, 0), (4, 1)], 0), (0, 0.15625, 0.5, 0.84375, 1)); print("act ok")
