"""Measure the voiceover with librosa: where the stressed syllables land, frame by frame.
usage: python3 scripts/analyze_audio.py --video <id>
Writes src/data/<id>.audio.json: { onset: [0..1 per frame], hits: [frames of the strongest onsets] }"""
import json, sys
import numpy as np, librosa

VIDEO = sys.argv[sys.argv.index("--video") + 1]
FPS = 30
y, sr = librosa.load(f"public/audio/{VIDEO}/vo.wav", sr=22050, mono=True)
hop = sr // FPS
env = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop)
env = env / (np.percentile(env, 99) + 1e-9)
onset = np.clip(env, 0, 1)
hits = librosa.onset.onset_detect(onset_envelope=env, sr=sr, hop_length=hop, backtrack=False, delta=0.25, wait=6)
n = int(np.ceil(len(y) / sr * FPS))
onset = np.pad(onset, (0, max(0, n - len(onset))))[:n]
json.dump(dict(onset=[round(float(v), 3) for v in onset], hits=[int(h) for h in hits if h < n]), open(f"src/data/{VIDEO}.audio.json", "w"), separators=(",", ":"))
print(f"{VIDEO}: {n} frames, {len(hits)} stressed onsets, tempo of speech ~{float(np.atleast_1d(librosa.feature.tempo(onset_envelope=env, sr=sr, hop_length=hop))[0]):.0f} bpm")
