"""Where he is at every moment of the swing: a weight on a line (a real pendulum in three directions). He comes down on line A, lets go, floats over the top, line B takes him when he stops coming nearer to it,
he lets go again at the end of the street and there is no line C.      python blender/hero/path.py   runs the check and prints the path.
The weight turns round a point a little inside the street (PIVOT_*), or it would curl into the wall; the line is drawn to the wall (WALL_*), 5 m further out, at the same height."""
import numpy as np
G = np.array((0, 0, -9.81)); DT = 1 / 1200; FPS = 30
LOW = np.array((0.5, 40.0, 21.0)); V0 = 17.0; L1 = 17.0   # the lowest point of the first swing, how fast he is there, how long line A is
PIVOT_A = LOW + (-3.5, 0, np.sqrt(L1 ** 2 - 3.5 ** 2)); WALL_A = np.array((-7.9, PIVOT_A[1], PIVOT_A[2]))   # the tall house on his right (y 25 to 41, 45 m)
PIVOT_B = np.array((2.5, 14.0, 39.0)); WALL_B = np.array((7.9, 14.0, 39.0))                                  # under the cornice of the house on his left (y 12 to 26, 42 m)
START, LET1, RISE2, AFTER = 0.6, 0.30, 36.0, 2.2   # s before the lowest point the shot starts; s after it he lets go; he lets go of B when he climbs this steeply (degrees); s the shot runs on after that
def step(p, v, anchor, L):
    v = v + G * DT; p = p + v * DT
    if anchor is not None:
        r = p - anchor; d = np.linalg.norm(r)
        if d > L: n = r / d; p = anchor + n * L; v = v - max(0.0, v @ n) * n
    return p, v
def run():
    p, v, t = LOW.copy(), np.array((0, -V0, 0.0)), 0.0; T, P, PH = [], [], []; ph = "A"; cue = {}; LB = 0
    while True:
        T.append(t); P.append(p); PH.append(ph)
        if ph == "A" and t >= LET1: ph = "air1"; cue["let1"] = t
        elif ph == "air1" and t > LET1 + 0.15 and (PIVOT_B - p) @ v <= 0: ph = "B"; LB = np.linalg.norm(PIVOT_B - p); cue["catch"] = t   # the line takes him when he stops coming nearer: no jerk
        elif ph == "B" and v[2] > 0 and v[2] / np.linalg.norm(v) >= np.sin(np.radians(RISE2)): ph = "air2"; cue["let2"] = t
        if ph == "air2" and t >= cue["let2"] + AFTER: break
        p, v = step(p, v, PIVOT_A if ph == "A" else PIVOT_B if ph == "B" else None, L1 if ph == "A" else LB); t += DT
    T, P = np.array(T), np.array(P); n = int(round(START / DT))  # before the lowest point: the same swing seen in a mirror
    T = np.concatenate([-T[n:0:-1], T]); P = np.concatenate([P[n:0:-1] * (1, -1, 1) + (0, 2 * LOW[1], 0), P]); PH = ["A"] * n + PH; V = np.gradient(P, DT, axis=0)
    cue["top"] = T[np.argmax(np.where(T > cue["let2"], P[:, 2], -1))]; k = np.arange(0, len(T), int(round(1 / (FPS * DT)))); cue["low1"] = 0.0
    return dict(t=T[k] - T[0], p=P[k], v=V[k], ph=[PH[i] for i in k], cue={a: int(round((b - T[0]) * FPS)) for a, b in cue.items()}, LB=LB)
if __name__ == "__main__":
    r = run(); t, p, v, c = r["t"], r["p"], r["v"], r["cue"]; print("cues (frames):", c, "of", len(t), "| line B", round(r["LB"], 1), "m")
    for i in range(0, len(t), 5): print(f"{i:4d} {r['ph'][i]:5s} x {p[i,0]:6.2f} y {p[i,1]:6.2f} z {p[i,2]:6.2f}   speed {np.linalg.norm(v[i]):5.1f}  up {v[i,2]:6.1f}")
    on = np.arange(len(t)) <= c["let2"]; wall = 8 - np.abs(p[on, 0]); print("nearest to a wall", wall.min().round(2), "| lowest", p[on, 2].min().round(2), "| lets go at", p[c["let2"]].round(1), "| top of the last jump", p[c["top"]].round(1), "| ends at", p[-1].round(1))
    assert wall.min() > 3.0, "he scrapes a house"; assert p[on, 2].min() > 9.0, "too near the cars"; assert -1 < p[c["let2"], 1] < 5, "he must let go at the end of the street"; assert p[c["top"], 2] - p[c["let2"], 2] > 3, "the last jump must rise"
    assert np.linalg.norm(np.diff(p, axis=0), axis=1).max() < 0.9, "a jump in the path"; assert np.linalg.norm(np.diff(v, axis=0), axis=1).max() < 1.2, "a jerk in the path"; assert 20 < c["catch"] - c["let1"] < 40, "time in the air between the lines"; print("path ok")
