"""Pick the take of each line that says the words best (faster-whisper listens) and join them into one recording.
usage: python scripts/qwen_pick.py <video id> [line=take ...]   -> public/audio/<id>/qwen-vo.wav, then scripts/use_vo.py on it
A line=take forces that take. Lines keep their own length; only the silence round them is trimmed."""
import difflib, glob, json, re, sys
import numpy as np, soundfile as sf
from faster_whisper import WhisperModel

vid, force = sys.argv[1], dict(a.split("=") for a in sys.argv[2:])
d = f"public/audio/{vid}/qwen"
norm = lambda s: re.sub(r"[^a-z0-9' ]", "", s.lower()).split()
w = WhisperModel("small", device="cpu", compute_type="int8")
out, sr = [], None
for ln in json.load(open(f"script/{vid}.json", encoding="utf-8"))["lines"]:
    best = []
    for p in sorted(glob.glob(f"{d}/{ln['id']}-*.wav")):
        x, sr = sf.read(p, dtype="float32")
        on = np.where(np.abs(x) > 0.012)[0]
        x = x[max(0, on[0] - int(0.03 * sr)):on[-1] + int(0.08 * sr)]
        heard = " ".join(s.text for s in w.transcribe(p, language="en")[0])
        k = p[:-4].split("-")[-1]
        wps = len(norm(ln["text"])) / (len(x) / sr)
        score = difflib.SequenceMatcher(None, norm(ln["text"]), norm(heard)).ratio() - 0.04 * abs(wps - 3.4)  # the words first, then a pace like his own recordings
        best.append((1e9 if force.get(ln["id"]) == k else score, k, x, heard, wps))
    s, k, x, heard, wps = max(best, key=lambda b: b[0])
    print(f"{ln['id']:6} take {k} of {len(best)}  {len(x) / sr:5.2f} s  {wps:.1f} words/s  heard: {heard.strip()}")
    rms = np.sqrt(np.mean(x[np.abs(x) > 0.02] ** 2))
    f = int(0.008 * sr); x = x * (0.12 / rms); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f)
    out += [x, np.zeros(int(0.22 * sr), np.float32)]
y = np.concatenate(out[:-1]); y = y / max(1.0, np.abs(y).max() / 0.95)
sf.write(f"public/audio/{vid}/qwen-vo.wav", y, sr)
print(f"{len(y) / sr:.1f} s  public/audio/{vid}/qwen-vo.wav")
