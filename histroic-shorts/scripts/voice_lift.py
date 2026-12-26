"""TURNED DOWN by the owner (December 26, 2026: "something wrong with my voice it keeps going sassy"): not to be used on their voice.
Widen the ups and downs of a finished voice (the owner, December 25, 2026: "voice pitching up and down"): every rise goes higher and
every fall lower, round each line's own middle, with the formants (whose voice it is) kept and no word changing its length.

    python scripts/voice_lift.py <in.wav> <out.wav> <timeline.json> [how much wider, 1.5]"""
import json, subprocess, sys, tempfile, os
import librosa, numpy as np, soundfile as sf
from scipy.ndimage import gaussian_filter1d
from scipy.signal import correlate

src, dst, J = sys.argv[1:4]
K = float(sys.argv[4]) if len(sys.argv) > 4 else 1.5
x, SR = sf.read(src, dtype="float32")
x = x if x.ndim == 1 else x.mean(1)
L = json.load(open(J))["lines"]
y = librosa.resample(x, orig_sr=SR, target_sr=16000)
HOP = 160  # 10 ms
f0, _, _ = librosa.pyin(y, fmin=65, fmax=330, sr=16000, frame_length=1024, hop_length=HOP)
t = np.arange(len(f0)) * HOP / 16000
st = 12 * np.log2(np.where(np.isnan(f0), 1, f0))
want = np.zeros(len(t))
for l in L:
    m = (t >= l["start"] - .03) & (t < l["end"] + .03)
    v = m & ~np.isnan(f0)
    if v.sum() < 8:
        continue
    mid = np.median(st[v])
    dev = np.interp(t[m], t[v], np.clip(st[v] - mid, -7, 7))
    want[m] = (K - 1) * dev
want = np.clip(gaussian_filter1d(want, 4), -4, 4)  # (40 ms: the tune is widened, never a wobble)
cmd = ";\n".join(f"{a:.3f} rubberband pitch {2 ** (s / 12):.5f}" for a, s in zip(t, want))
with tempfile.TemporaryDirectory() as d:
    open(os.path.join(d, "c.txt"), "w").write(cmd + ";\n")
    r = subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", os.path.abspath(src), "-af", "apad=pad_dur=1,asendcmd=f=c.txt,rubberband=pitch=1:formant=preserved:pitchq=quality:window=short", "-ar", str(SR), "-ac", "1", "-c:a", "pcm_f32le", "o.wav"], cwd=d, capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
    z, _ = sf.read(os.path.join(d, "o.wav"), dtype="float32")
# the filter hands its output over late: find by how much from the two loudness curves, and take it out
env = lambda s: np.sqrt(np.convolve(s ** 2, np.ones(480) / 480, "same"))[::48]
a, b = env(x), env(z)
c = correlate(b - b.mean(), a - a.mean(), "full")
lag = (np.argmax(c) - (len(a) - 1)) * 48
z = z[max(0, lag):][:len(x)]
z = np.pad(z, (0, len(x) - len(z)))
z *= np.sqrt((x ** 2).mean() / (z ** 2).mean())
z *= min(1, .97 / np.abs(z).max())
sf.write(dst, z, SR)
print("late by", lag / SR, "s; pitch moved", round(float(want.min()), 2), "to", round(float(want.max()), 2), "semitones")
