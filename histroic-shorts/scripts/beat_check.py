"""Do the big hits of the picture land on the beat of the music?
usage: python scripts/beat_check.py --video <id> [--mix <wav>]     (needs librosa)
Hits are the plan's hard sounds (impact, stamp, boom, pop): each has a thing on screen. librosa finds the beats
in the finished mix; the script prints how far each hit is from the nearest beat, and the tempo near the
plan's that would put the hits closest to the grid (set `bpm` in scripts/videos/<id>.py and remix)."""
import importlib, json, os, sys
import numpy as np, librosa

VIDEO = sys.argv[sys.argv.index("--video") + 1]
MIX = sys.argv[sys.argv.index("--mix") + 1] if "--mix" in sys.argv else f"public/audio/{VIDEO}/mix.wav"
T = json.load(open(f"src/data/{VIDEO}.timeline.json")); FPS = T["fps"]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
PLAN = importlib.import_module(f"videos.{VIDEO}").audio(T["cues"], FPS)
hits = np.array(sorted(ev[1] / FPS for ev in PLAN["effects"] if ev[0] in ("impact", "stamp", "boom", "pop")))


def off(times, step):  # distance of each time to the nearest grid line (a grid from 0, as the music is laid)
    r = np.mod(times, step); return np.minimum(r, step - r)


y, sr = librosa.load(MIX, sr=22050, mono=True)
tempo, beats = librosa.beat.beat_track(y=y, sr=sr, units="time")
print(f"mix: {len(y) / sr:.1f} s, librosa hears {float(np.atleast_1d(tempo)[0]):.1f} bpm, {len(beats)} beats; the plan says {PLAN.get('bpm', 112)} bpm")
for h in hits:
    d = beats[np.argmin(np.abs(beats - h))] - h
    print(f"  hit at {h:6.2f} s (frame {round(h * FPS):4d}): nearest heard beat {d * FPS:+5.1f} frames")
plan = PLAN.get("bpm", 112)
cands = np.arange(plan - 10, plan + 10.01, 0.25)
score = [off(hits, 30 / b).mean() * FPS for b in cands]  # half beats count: 30 / bpm
best = cands[int(np.argmin(score))]
print(f"hits to the plan's grid ({plan} bpm): mean {off(hits, 30 / plan).mean() * FPS:.1f} frames off; best nearby tempo {best:g} bpm: mean {min(score):.1f} frames off")
