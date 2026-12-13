"""A placeholder voice for a script (only when the owner asks for one): Kokoro, offline.
usage: python scripts/placeholder_vo.py <id> [voice] [speed]   -> public/audio/<id>/placeholder.wav
Then: python scripts/use_vo.py public/audio/<id>/placeholder.wav --video <id>   (aligns words, writes the cues)"""
import json, os, sys
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

vid = sys.argv[1]
voice = sys.argv[2] if len(sys.argv) > 2 else "am_michael"
speed = float(sys.argv[3]) if len(sys.argv) > 3 else 1.08
M = os.path.expanduser("~/models/kokoro")
k = Kokoro(f"{M}/kokoro-v1.0.onnx", f"{M}/voices-v1.0.bin")
out = []
for ln in json.load(open(f"script/{vid}.json"))["lines"]:
    x, sr = k.create(ln["text"], voice=voice, speed=speed, lang="en-us")
    out += [np.asarray(x, np.float32), np.zeros(int(0.28 * sr), np.float32)]
os.makedirs(f"public/audio/{vid}", exist_ok=True)
y = np.concatenate(out)
sf.write(f"public/audio/{vid}/placeholder.wav", y / (np.abs(y).max() + 1e-9) * 0.9, sr)
print(f"{len(y) / sr:.2f} s")
