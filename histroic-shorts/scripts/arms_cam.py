"""v10's camera: v7's own path with a speed limit, v9's matched joins at the ends of every shot (the owner, December 16,
2026, on v7: "camera moves a little harsh ... sometimes move too fast ... without making stay still the whole clip",
"some transitions aren't seamlessly and don't make sense").

Each shot's path is pieced together (PIECES), then smoothed only as much as it takes: where a step is over the limit,
that stretch is let go of, little by little, and flows between its neighbours instead. Calm stretches stay v7's. The
dissolve frames are pinned, so both sides of a join stay the same picture.

v11 (the owner on v10: "still and boring", "close camera zoom showing the two teeth and his neck"): the limit is for the
travel between beats; the bite's framings are HARD holds the limit never loosens, so the camera zooms onto the fangs.

    python scripts/arms_cam.py <dump dir> [out.json]     dumps: blender/arms/probes/cam_dump.py on the built sets
writes src/data/arms.camera.json: {shot: {new frame: [x y z, qw qx qy qz, lens, focus]}} (blender/arms/v4_stills.py cam=)
"""
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arms_warp import OLD as c, SHOTS, SHOTS_V7, FADE, ROOT, warp

# the limits, a frame, in % of the picture's height: near = the subject, far = the sky behind it, size = its growth,
# jolt = how much the speed may change from one frame to the next
LIMIT = dict(near=2.2, far=2.7, size=3.9, jolt=0.2)  # v10 ran at 1.6 / 1.9 / 2.8 / 0.14 and the owner found it "still and boring"
SOFT = 6.0  # frames: how long any start, stop or turn takes at the least

# shot: [(source, first v7 frame, last v7 frame, how hard it holds on)], a source being a dump or one (pos, look, lens): the framings the story needs, and what is between
# two of them flows. A stretch that is over the limit loosens its hold until it is not, the weak ones first.
# v11, the bite (the owner: "close camera zoom showing the two teeth and his neck"): from the Lizard's front left, where
# Morbius' open mouth faces us over the shoulder (probes/camtry.py); the neck below it in the same picture, so he strikes
# down INTO the frame; then closer still while he holds on. Positions read off the built set (morbius-fx-mouth).
MED = ((-0.6, -0.9, 1.4), (-0.68, 1.2, 1.48), 34)  # the Lizard, turned to us by his own swing, looking the wrong way: the room over his shoulder is where Morbius comes up
# The camera stays a metre and a half off and the LENS goes in: up close it flew through the Lizard's jaw as he swung round.
FANGS = ((-0.83, -0.26, 1.44), (-0.55, 1.62, 1.40), 64)  # his mouth, open, both fangs, over the Lizard's neck
BITE = ((-0.36, -0.34, 1.28), (-0.74, 1.12, 1.31), 50)  # his face in the neck, the Lizard's head thrown round beside it
BITE2 = ((-0.36, -0.34, 1.28), (-0.74, 1.12, 1.31), 60)
YANKED = ((-0.36, -0.5, 1.3), (-0.34, 1.2, 1.4), 27)  # out again as the webs haul him off: the Lizard on the left, Morbius going away over the sea on the right, seen the whole way
HARD = 12.0  # a hold this strong is never let go of: the zoom the owner asked for is over the limit on purpose
PIECES = {
    "a": [("shore7", 0, 26, 1), (((0.95, 0.5, 1.1), (1.34, 3.2, 1.12), 26), 68, 74, 30), (((0.55, -0.05, 1.2), (0.62, 2.3, 1.28), 23.5), 89, 89, 2), ("shore9", 101, 112, 1)],  # the web fight; his red eyes; Spider-Man braced
    "b": [("room9", 104, 251, 1)],
    "c": [("beach7", 243, 251, 1), (((0.25, -7.9, 4.75), (-0.1, -1.35, 4.2), 20), 303, 307, 8), ("beach7", 356, 386, 4), ("beach9", 411, 422, 1)],  # the house; Connors and his arm; the two of them
    "d": [("shore9", 414, 425, 1), ("shore7", 452, 464, 2), ("shore7", 500, 584, 1), (MED, 594, 597, HARD),
          (FANGS, 610, 613, HARD), (BITE, 621, 623, HARD), (BITE2, 634, 635, HARD), (YANKED, 647, 661, HARD), ("shore9", 680, 698, 8), ("shore9", 716, 728, 2),
          ("shore9", 756, 772, 1)],  # Morbius in the surf; all of them; the Lizard alone; the fangs; the bite; thrown out to sea; the eyes; the claw; the two of them
    "f": [("lab9", 764, 794, 2), ("lab7", 826, 862, 2), ("lab9", 873, 884, 1)],  # the drop in the flask; he drinks; the arms go
    "g": [("shore9", 876, 887, 1), ("shore7", c["ask"] + 22, 979, 1)],
}

# then the camera turns a little so that a head sits where it should: (v7 frame, who, x, y), x -0.28..0.28 and y -0.5..0.5 of
# the picture, and how much closer the lens goes there; who None: as it is. Between two of them it turns evenly.
AIM = {
    "a": [(34, None), (46, "morbius", 0.15, 0.1), (56, "morbius", 0.1, 0.06, 1.08), (64, "morbius", 0.06, 0.09, 1.22), (76, "morbius", 0.04, 0.16, 1.42), (84, "morbius", 0.1, 0.12, 1.22), (91, "morbius", 0.2, 0.08, 1.05), (101, None)],
}


def rot(q):
    w, x, y, z = q / np.linalg.norm(q)
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def aim(d):
    """The level camera rotation looking along d, columns = right, up, back."""
    d = d / np.linalg.norm(d)
    r = np.cross(d, (0, 0, 1.0))
    r /= np.linalg.norm(r)
    return np.stack([r, np.cross(r, d), -d], 1)


def quat(R):
    w = np.sqrt(max(0.0, 1 + np.trace(R))) / 2
    if w > 0.05:
        return np.array([w, (R[2, 1] - R[1, 2]) / (4 * w), (R[0, 2] - R[2, 0]) / (4 * w), (R[1, 0] - R[0, 1]) / (4 * w)])
    K = np.array([[R[0, 0] - R[1, 1] - R[2, 2], 0, 0, 0], [R[0, 1] + R[1, 0], R[1, 1] - R[0, 0] - R[2, 2], 0, 0], [R[0, 2] + R[2, 0], R[1, 2] + R[2, 1], R[2, 2] - R[0, 0] - R[1, 1], 0],
                  [R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1], np.trace(R)]]) / 3
    v = np.linalg.eigh(K)[1][:, -1]
    return np.array([v[3], v[0], v[1], v[2]]) * (1 if v[3] >= 0 else -1)


D = {}


def dump(name):
    if name not in D:
        D[name] = json.load(open(os.path.join(sys.argv[1], name + ".json")))["frames"]
    return D[name]


def bell(X, s):
    r = int(3 * s)
    w = np.exp(-0.5 * (np.arange(-r, r + 1) / s) ** 2)
    P = np.vstack([2 * X[0] - X[[min(i, len(X) - 1) for i in range(r, 0, -1)]], X, 2 * X[-1] - X[[max(len(X) - 1 - i, 0) for i in range(1, r + 1)]]])
    return np.stack([np.convolve(P[:, k], w / w.sum(), "valid") for k in range(X.shape[1])], 1)


def piece(src, a, b):
    """Rows (look, log distance, direction, log lens) of a source camera on v7 frames a..b."""
    if not isinstance(src, str):
        pos, look, lens = map(np.array, src)
        d = np.linalg.norm(look - pos)
        return np.tile([*look, np.log(d), *(look - pos) / d, np.log(lens)], (b - a + 1, 1))
    F = dump(src)
    C = np.array([F[str(f)]["cam"] for f in range(a, b + 1)])
    dist = np.exp(bell(np.log(C[:, 8:9]), 6.0)[:, 0]) if b - a > 20 else C[:, 8]  # its focus, without the jumps from one face to another
    way = np.array([-rot(q)[:, 2] for q in C[:, 3:7]])
    pos = C[:, :3]
    return np.column_stack([pos + way * dist[:, None], np.log(dist), way, np.log(C[:, 7])])


def base(sid):
    """The pieced path on every v7 frame of the shot, and how hard each frame holds on to it."""
    _, a0, b0 = SHOTS_V7[sid]
    rows, at, hold = [], [], np.full(b0 - a0 + 1, 1e-6)
    for src, a, b, k in PIECES[sid]:
        P = piece(src, a, b)
        rows += list(P)
        at += list(range(a, b + 1))
        hold[a - a0:b - a0 + 1] = k
    xs = np.arange(a0, b0 + 1)
    return xs, np.stack([np.interp(xs, at, np.array(rows)[:, k]) for k in range(8)], 1), hold


def steps(X):
    """What the viewer sees from each frame to the next: near, far, size, jolt (see LIMIT)."""
    look, dist, lens = X[:, :3], np.exp(X[:, 3]), np.exp(X[:, 7]) / 24
    way = X[:, 4:7] / np.linalg.norm(X[:, 4:7], axis=1)[:, None]
    right = np.cross(way, (0, 0, 1.0))
    right /= np.linalg.norm(right, axis=1)[:, None]
    up = np.cross(right, way)
    pos = look - way * dist[:, None]
    dot = lambda a, b: (a * b).sum(1)

    def on(p):  # p seen from the next frame's camera
        z = dot(p, way[1:])
        return np.column_stack([dot(p, right[1:]), dot(p, up[1:])]) / z[:, None] * lens[1:, None], z
    v, z = on(look[:-1] - pos[1:])
    w, _ = on(way[:-1])
    g = np.log((lens[1:] / z) / (lens[:-1] / dist[:-1]))
    jolt = np.r_[0.0, np.linalg.norm(np.diff(v, axis=0), axis=1)]
    return 100 * np.column_stack([np.linalg.norm(v, axis=1), np.linalg.norm(w, axis=1), np.abs(g), jolt])


def solve(sid):
    _, a, b = SHOTS[sid]
    xs, Y, hold = base(sid)
    n = [warp(f, sid) for f in range(a, b + 1)]
    X = np.stack([np.interp(n, xs, Y[:, k]) for k in range(8)], 1)
    raw = X.copy()
    pin = np.zeros(len(X), bool)
    pin[:FADE + 1 if a > 0 else 1] = True
    pin[-(FADE + 1 if sid != "g" else 1):] = True
    lim = np.array([LIMIT[k] for k in ("near", "far", "size", "jolt")])
    J = np.diff(np.eye(len(X)), 3, axis=0)
    J = SOFT ** 6 * J.T @ J  # the cost of any change in how the camera speeds up or slows down
    w = np.interp(n, xs, hold)
    for it in range(400):
        W = np.where(pin, 1e6, w)
        X = np.linalg.solve(np.diag(W) + J, W[:, None] * raw)
        over = (steps(X) / lim).max(1)
        if over.max() <= 1:
            break
        if it % 25 == 24:
            lim = lim * 1.03  # this much happens in too little time: the limit gives a little
        hot = np.convolve(np.r_[np.maximum(over - 1, 0), 0], np.ones(17) / 4, "same")
        w = np.where(w >= HARD, w, np.maximum(w * np.exp(-np.minimum(hot, 0.7)), 1e-9))
    if sid in AIM:
        F, keys = dump(NEWEST[SHOTS[sid][0]]), []
        for x, who, *to in AIM[sid]:
            k = int(np.argmin(np.abs(np.array(n) - x)))
            z = to[2] if len(to) > 2 else 1.0
            keys.append((k, *(np.array(screen(X[k], F[str(x)]["who"][who][0])[:2]) - np.array(to[:2]) / z if who else (0, 0)), np.log(z)))
        t = np.arange(len(X))
        turn = bell(np.stack([np.interp(t, [q[0] for q in keys], [q[m] for q in keys]) for m in (1, 2, 3)], 1), 5.0)
        free = np.array([np.abs(np.where(pin)[0] - k).min() for k in t])
        turn *= (lambda u: u * u * u * (u * (6 * u - 15) + 10))(np.minimum(free / 14, 1))[:, None]  # gone before the dissolve
        for k, (dx, dy, zoom) in enumerate(turn):
            d = X[k, 4:7] / np.linalg.norm(X[k, 4:7])
            R, z, pos = aim(d), 24 / np.exp(X[k, 7]), X[k, :3] - d * np.exp(X[k, 3])
            X[k, 4:7] = d + R[:, 0] * dx * z + R[:, 1] * dy * z
            X[k, 4:7] /= np.linalg.norm(X[k, 4:7])
            X[k, :3] = pos + X[k, 4:7] * np.exp(X[k, 3])
            X[k, 7] += zoom
    return np.arange(a, b + 1), np.array(n), raw, X, pin, it


def screen(X, p):
    """Where a world point is in the picture: x -0.28..0.28, y -0.5..0.5 (fractions of its height), and how far."""
    d = X[4:7] / np.linalg.norm(X[4:7])
    q = aim(d).T @ (np.array(p) - (X[:3] - d * np.exp(X[3])))
    return q[0] / -q[2] * np.exp(X[7]) / 24, q[1] / -q[2] * np.exp(X[7]) / 24, -q[2]


NEWEST = {"shore": "shore9", "room": "room9", "beach": "beach9", "lab": "lab9"}


def main():
    out = {}
    for sid, (s, _, _) in SHOTS.items():
        fs, n, raw, X, pin, it = solve(sid)
        st = steps(X)
        live = [st[i:i + 30, :3].sum() for i in range(0, max(1, len(st) - 30))]
        print(f"shot {sid} {fs[0]}-{fs[-1]}: " + "  ".join(f"{k} {np.median(st[:, i]):.2f}/{st[:, i].max():.2f}@{fs[st[:, i].argmax()]}" for i, k in enumerate(("near", "far", "size", "jolt")))
              + f"  (middle/worst), calmest second {min(live):.0f}, {it} rounds; v7 here: near {steps(raw)[:, 0].max():.1f} size {steps(raw)[:, 2].max():.1f}")
        F, rows = dump(NEWEST[s]), {}
        for f, x, r, v in zip(fs, n, raw, X):
            d = v[4:7] / np.linalg.norm(v[4:7])
            pos = v[:3] - d * np.exp(v[3])
            # what it focuses on is what v7 focused on there
            rows[int(f)] = [round(float(k), 5) for k in (*pos, *quat(aim(d)), np.exp(v[7]), max(0.3, (r[:3] - pos) @ d))]
        out[sid] = rows
        if "-v" in sys.argv:
            for f, x, v in list(zip(fs, n, X))[::6]:
                who = F[str(int(round(min(max(x, SHOTS_V7[sid][1]), SHOTS_V7[sid][2]))))]["who"]
                print("  ", f, f"v7 {x:.0f}", "  ".join(f"{k}:{a:+.2f},{b:+.2f}@{z:.1f}{'' if abs(a) < .25 and -.45 < b < .46 else ' OUT'}" for k, w in who.items() for a, b, z in [screen(v, w[0])]))
    to = next((a for a in sys.argv[2:] if a.endswith(".json")), os.path.join(ROOT, "src", "data", "arms.camera.json"))
    json.dump(out, open(to, "w"), separators=(",", ":"))
    print("wrote", to)


if __name__ == "__main__":
    main()
