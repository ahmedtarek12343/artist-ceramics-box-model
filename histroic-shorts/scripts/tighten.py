"""Take time out of pauses in a finished voice, by whole frames, and move everything after them with it.

    python scripts/tighten.py <video> <second>:<seconds taken out> ...     (seconds of public/audio/<video>/vo.wav as it is now)

No word changes its length. The total must be a whole number of frames, so every later cue moves by the same number and
the pictures already rendered for it can be used again under their new numbers. Cues between two cuts follow their words."""
import json, sys
import numpy as np, soundfile as sf

video, cuts = sys.argv[1], sorted(tuple(map(float, a.split(":"))) for a in sys.argv[2:])
W, J = f"public/audio/{video}/vo.wav", f"src/data/{video}.timeline.json"
x, SR = sf.read(W, dtype="float32")
T = json.load(open(J)); FPS = T["fps"]
total = sum(d for _, d in cuts) * FPS
assert abs(total - round(total)) < 1e-6, f"{total} frames is not a whole number"
for at, d in cuts:
    loud = float(np.abs(x[int(at * SR):int((at + d) * SR)]).max())
    assert loud < 10 ** (-34 / 20) * np.abs(x).max(), f"there is a sound at {at}"
gone = lambda t: sum(d for at, d in cuts if t > at)  # (a word the aligner starts inside the pause starts after it)
k = int(.004 * SR); r = np.linspace(0, 1, k, dtype=np.float32)
for at, d in reversed(cuts):
    a, b = round(at * SR), round((at + d) * SR)
    x = np.concatenate([x[:a], x[a:a + k] * (1 - r) + x[b:b + k] * r, x[b + k:]])
for l in T["lines"]:
    l["start"], l["end"] = round(l["start"] - gone(l["start"]), 3), round(l["end"] - gone(l["end"]), 3)
    for w in l["words"]:
        w["t"] = round(w["t"] - gone(w["t"]), 3)
T["cues"] = {n: v - round(gone(v / FPS) * FPS) for n, v in T["cues"].items()}
T["duration"] = round(len(x) / SR, 3)
amp = [float(np.sqrt(np.mean(s ** 2))) if len(s) else 0.0 for s in (x[int(i * SR / FPS):int((i + 1) * SR / FPS)] for i in range(int(np.ceil(len(x) / SR * FPS))))]
T["amp"] = [round(a / max(amp), 3) for a in amp]
sf.write(W, x, SR); json.dump(T, open(J, "w"), indent=1)
print(f"{total:.0f} frames out;", T["cues"])
