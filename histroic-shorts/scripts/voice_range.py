"""How lively is a voice? How far it goes up and down, in semitones. Measure every recording the day it comes and tell the owner the number.
  python scripts/voice_range.py take1.mp3 take2.mp3 ...                                        raw takes, before anything is timed: the liveliest one first (within about 1 of the next one, 2.3 at worst, on 19 films)
  python scripts/voice_range.py public/audio/<id>/vo.wav src/data/<id>.timeline.json           a timed one, word by word (the same measure as scripts/study_voice.js)
12 is the middle of 50 Shorts of other channels, under 10 is flat ("It feels AI" at the end of lessons.md). It is a number, not an ear: the owner's ear decides."""
import json, subprocess, sys, numpy as np
R = 16000
def load(p): return np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-ac", "1", "-ar", str(R), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32)
def frames(x):  # every 10 ms: semitones over 55 Hz (or nan), level in dB
    N, lo, hi = 640, round(R / 420), round(R / 75); h = np.zeros(len(x)); y = p = 0.0; out = []
    for i, v in enumerate(x): y = .94 * (y + v - p); p = v; h[i] = y
    for s in range(0, len(x) - N - hi, 160):
        a = x[s:s + N:2]; e0 = float((x[s:s + N] ** 2).sum()); db = 10 * np.log10((h[s:s + N] ** 2).mean() + 1e-9); at = 0
        if e0 / N > 1e-6:
            b = np.lib.stride_tricks.sliding_window_view(x[s + lo:s + hi + N], N)[:, ::2]; c = 2 * (b @ a) / (e0 + 2 * (b ** 2).sum(1) + 1e-9); best = c.max()
            if best > .3: at = next((l + lo for l in range(1, len(c) - 1) if c[l] > .88 * best and c[l] >= c[l - 1] and c[l] >= c[l + 1]), 0)
        out.append((12 * np.log2(R / at / 55) if at else np.nan, db))
    return np.array(out)
def measure(x, W=None):  # W: the seconds the words start at; without it every 0.31 s of voice counts as a word
    f = frames(x); p = lambda g: np.median(g[~np.isnan(g)]) if (~np.isnan(g)).sum() > 5 else np.nan
    if W is None:
        loud = f[:, 1] > np.percentile(f[:, 1], 95) - 30; v = f[loud, 0]; ps = np.array([p(v[i:i + 31]) for i in range(0, len(v) - 30, 31)]); first = ps[:7]; pace = np.nan
    else:
        T = min(len(f) / 100, W[-1] + .4); ps = np.array([p(f[round(t * 100):max(round(min(t + .55, n) * 100), round(t * 100) + 8), 0]) for t, n in zip(W, W[1:] + [T])]); first = ps[:sum(t < W[0] + 2 for t in W)]; pace = len(W) / (T - W[0])
    q = ps[~np.isnan(ps)]; return np.percentile(q, 90) - np.percentile(q, 10), np.nanmedian(first) - np.median(q), pace
if __name__ == "__main__":
    a = sys.argv[1:]
    if len(a) == 2 and a[1].endswith(".json"): todo = [(a[0], [w["t"] for l in json.load(open(a[1], encoding="utf-8"))["lines"] for w in l["words"]])]
    else: todo = [(p, None) for p in a]
    for (r, s, w), p in sorted(((measure(load(p), W), p) for p, W in todo), reverse=True):
        print(f"{r:.1f} semitones up and down ({'flat' if r < 10 else 'fine' if r < 12 else 'lively'}), starts {s:+.1f}" + ("" if np.isnan(w) else f", {w:.2f} words a second") + f" | {p}")
