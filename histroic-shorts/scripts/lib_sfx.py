"""Cut the pieces a Short uses out of the recordings in assets/sfx-library (people without words, and big real things breaking).
   python scripts/lib_sfx.py <video>        reads script/<video>-lib.json, writes public/audio/<video>/<name>.wav
Only cut, never re-pitched: a rumble filter under 60 Hz for the voices, 5 ms in, a short fade out."""
import json, subprocess, sys
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfiltfilt

V = sys.argv[1]; SR = 48000
J = json.load(open(f"script/{V}-lib.json")); known = json.load(open("assets/sfx-library/sources.json"))
for kind in ("reactions", "effects"):
    for name, (i, a, b) in J[kind].items():
        assert "publicdomain/zero" in known[str(i)]["licence"], (i, "not CC0")
        x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", f"assets/sfx-library/{i}.ogg", "-ac", "2" if kind == "effects" else "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32)
        x = (x.reshape(-1, 2) if kind == "effects" else x[:, None])[int(a * SR):int(b * SR)].astype(float)
        assert len(x) > .9 * (b - a) * SR - 2400, (name, "the cut runs past the recording", len(x) / SR)
        x = sosfiltfilt(butter(2, (60 if kind == "reactions" else 30) / (SR / 2), "high", output="sos"), x, axis=0)
        n, k = len(x), int(.005 * SR); o = min(n // 3, int((.06 if kind == "reactions" else .35) * SR))
        x[:k] *= np.linspace(0, 1, k)[:, None]; x[n - o:] *= np.linspace(1, 0, o)[:, None] ** 1.5
        pk = np.abs(x).max(); e = np.sqrt(np.convolve(x.mean(1) ** 2, np.ones(480) / 480, "same"))
        sf.write(f"public/audio/{V}/{name}.wav", (x / pk * .9).astype(np.float32), SR, subtype="PCM_16")
        print(f"{name:14s} {n / SR:.2f}s  loudest at {np.argmax(e) / SR:.2f}s  starts {20 * np.log10(e[:480].mean() / e.max() + 1e-6):.0f} dB  ends {20 * np.log10(e[-960:].mean() / e.max() + 1e-6):.0f} dB")
