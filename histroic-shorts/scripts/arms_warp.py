"""Fit the finished v7 film to a new recording without touching a pose or a camera move: which v7 moment belongs on each
new frame. The v7 scenes were built to the placeholder's cues (src/data/arms.v7.timeline.json, frozen); the new
recording's cues are in src/data/arms.timeline.json. warp(new frame) -> v7 frame (a fraction), unwarp() the other way.

    python scripts/arms_warp.py      # the check: how far each beat lands from its word, how much faster or slower it runs
"""
import bisect, json, math, os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
cues = lambda name: json.load(open(os.path.join(ROOT, "src", "data", name), encoding="utf-8"))["cues"]
OLD, NEW = cues("arms.v7.timeline.json"), cues("arms.timeline.json")
SOFT = 12.0  # frames: the speed changes over this long, so no beat visibly speeds up or brakes
FADE = 8
# never a moment in between v7 frames c - 1 and c: the frames where a hand snaps on or off what it holds, or the flask
# comes to his lips (the flask, the Lizard's arm), and would pass through it on the way (found by clash_check.py shot=)
CUTS = [OLD["drank"] - 5, OLD["drank"] + 2, OLD["formula"] + 14, OLD["bit"] + 7, OLD["bit"] + 25]  # v11: his hand lands on the arm three frames later (the fangs are held up first)
EASE = 5  # frames: the neighbours share the small shift, so the camera does not hitch


def _shots(c):
    return {"a": ("shore", 0, c["drink"] + 4), "b": ("room", c["drink"] + 4 - FADE, c["hide"] - 6), "c": ("beach", c["hide"] - 6 - FADE, c["morbius"]),
            "d": ("shore", c["morbius"] - FADE, c["cure2"]), "f": ("lab", c["cure2"] - FADE, c["ask"] + 6), "g": ("shore", c["ask"] + 6 - FADE, c["end"])}


SHOTS, SHOTS_V7 = _shots(NEW), _shots(OLD)
END = NEW["end"]


def _curve():
    pts = sorted({(0, 0), *((NEW[k], OLD[k]) for k in OLD)})
    raw = []
    for f in range(END + 1):
        i = max(0, min(len(pts) - 2, bisect.bisect_right([p[0] for p in pts], f) - 1))
        (a, x), (b, y) = pts[i], pts[i + 1]
        raw.append(x + (y - x) * (f - a) / (b - a))
    r = int(3 * SOFT)
    bell = [math.exp(-0.5 * (k / SOFT) ** 2) for k in range(-r, r + 1)]
    at = lambda i: 2 * raw[0] - raw[-i] if i < 0 else 2 * raw[-1] - raw[2 * END - i] if i > END else raw[i]  # both ends stay put: the loop
    out = [sum(w * at(f + k) for k, w in zip(range(-r, r + 1), bell)) / sum(bell) for f in range(END + 1)]
    for c in CUTS:  # the last frame before it lands on c - 1, the next one on c, their neighbours sharing the shift
        before = [f for f in range(END + 1) if out[f] < c - 0.5]
        after = [f for f in range(END + 1) if out[f] >= c - 0.5]
        for f0, step, d in ((before[-1], -1, c - 1 - out[before[-1]]), (after[0], 1, c - out[after[0]])):
            for k in range(EASE):
                out[f0 + step * k] += d * (1 - k / EASE)
    return out


W = _curve()


def warp(f, sid=None):
    """The v7 frame shown on new frame f; in shot sid it stays inside that shot and off its hard cut."""
    x = W[f]
    if sid:
        _, a, b = SHOTS_V7[sid]
        x = min(max(x, a), b)
    return float(round(x)) if abs(x - round(x)) < 1e-6 else x


def unwarp(x):
    """The new frame (a fraction) on which v7 frame x is shown: for the sounds of things seen."""
    i = max(1, min(END, bisect.bisect_left(W, x)))
    return i - 1 + (x - W[i - 1]) / (W[i] - W[i - 1])


if __name__ == "__main__":
    off = {k: unwarp(OLD[k]) - NEW[k] for k in OLD}
    speed = [b - a for a, b in zip(W, W[1:])]
    print("beat against its word (frames, + late):", " ".join(f"{k}{v:+.1f}" for k, v in off.items() if abs(v) >= 1.5))
    print(f"speed {min(speed):.2f}x at {speed.index(min(speed))} .. {max(speed):.2f}x at {speed.index(max(speed))}; change of speed a frame at most {max(abs(b - a) for a, b in zip(speed, speed[1:])):.3f}")
    assert min(speed) > 0.5 and max(speed) < 1.5, "a stretch runs too slow or too fast: this reading needs its own staging there"
    assert max(abs(v) for v in off.values()) < 5, "a beat lands more than 5 frames off its word"
    assert not any(c - 1 < warp(f) < c for c in CUTS for f in range(END + 1)), "a frame falls inside a cut"
    assert abs(W[0]) < 1e-6 and abs(W[END] - OLD["end"]) < 1e-6
    for sid, (s, a, b) in SHOTS.items():
        print(f"shot {sid} {s}: {a}-{b} <- v7 {warp(a, sid):.1f}-{warp(b, sid):.1f} of {SHOTS_V7[sid][1]}-{SHOTS_V7[sid][2]}")
