"""Use a recorded voiceover: time every cut, caption and sound effect to it.
usage: python3 scripts/use_vo.py path/to/voiceover.mp3 [--video <id>]     (run from the project folder)
The recording must follow script/script.json word for word (one file, voice only).
Writes public/audio/vo.wav, public/audio/vo_no.wav (+ Rhubarb mouth cues if `rhubarb` is on PATH)
and src/data/timeline.json (line + word times, per-frame loudness, and every cue frame the scenes use).
Needs: ffmpeg, numpy, soundfile, sherpa-onnx and its Parakeet model in ~/models (scripts/setup.sh installs them)."""
import json, os, re, shutil, subprocess, sys
import numpy as np, soundfile as sf

SR = 48000; FPS = 30
src = sys.argv[1]
# --video <id>: which video this voiceover belongs to. "sentry" (the default) keeps the original paths;
# any other id reads script/<id>.json and writes public/audio/<id>/ and src/data/<id>.timeline.json.
VIDEO = sys.argv[sys.argv.index("--video") + 1] if "--video" in sys.argv else "sentry"
SCRIPT = "script/script.json" if VIDEO == "sentry" else f"script/{VIDEO}.json"
AUDIO = "public/audio" if VIDEO == "sentry" else f"public/audio/{VIDEO}"
TIMELINE = "src/data/timeline.json" if VIDEO == "sentry" else f"src/data/{VIDEO}.timeline.json"
script = json.load(open(SCRIPT))
os.makedirs(AUDIO, exist_ok=True)
raw = f"{AUDIO}/vo_raw.wav"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-ac", "1", "-ar", str(SR), raw], check=True)

from align import align
A = align([l["text"] for l in script["lines"]], raw)  # (heard on the untouched recording; the word times then go through the same cuts as the sound)
moved = lambda t: t

# ---- pacing: shorten every pause longer than "maxPause", then play the read back at "tempo" (pitch unchanged)
max_pause = float(script.get("maxPause", 0.08)); tempo = float(script.get("tempo", 1.0))
if max_pause > 0:
    a_, _ = sf.read(raw, dtype="float32"); hop = int(0.01 * SR); m = len(a_) // hop
    env = np.sqrt(np.mean(a_[:m * hop].reshape(m, hop) ** 2, axis=1) + 1e-12)
    quiet = env < max(env.max() * 10 ** (float(script.get("quietDb", -33)) / 20), 1e-4)
    keep = np.ones(m, bool); i = 0
    while i < m:
        if quiet[i]:
            j = i
            while j < m and quiet[j]: j += 1
            run = (j - i) * 0.01
            if run > max_pause and i > 0 and j < m:      # trim from the middle, keep the edges of the pause
                k = int(max_pause / 0.01 / 2); keep[i + k:j - k] = False
            i = j
        else: i += 1
    a_ = a_[:m * hop].reshape(m, hop).copy(); up = np.linspace(0, 1, hop // 2, dtype=np.float32)
    for q in np.flatnonzero(keep[:-1] != keep[1:]):          # a join goes down to nothing and up again, so it never clicks
        if keep[q]: a_[q, -len(up):] *= up[::-1]
        else: a_[q + 1, :len(up)] *= up
    out = a_[keep].reshape(-1); cum = np.concatenate([[0], np.cumsum(keep)]) * 0.01
    moved = lambda t: float(np.interp(t, np.arange(m + 1) * 0.01, cum))
    print(f"pauses trimmed: {a_.size / SR:.2f}s -> {len(out) / SR:.2f}s")
    sf.write(raw, out, SR)
if abs(tempo - 1.0) > 1e-3:
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", f"atempo={tempo}", "-ar", str(SR), "-ac", "1", raw + ".t.wav"], check=True); os.replace(raw + ".t.wav", raw)
    print(f"tempo x{tempo}")

print("aligned:", A["method"], f"{A['matched']:.0%}")
if A["method"] != "asr": print("WARNING: speech model not found (run scripts/setup.sh). Timing is only estimated.")
lines = []
for ln, s in zip(script["lines"], A["lines"]):
    lines.append(dict(id=ln["id"], speaker=ln["speaker"], text=ln["text"], start=round(moved(s["start"]) / tempo, 3), end=round(moved(s["end"]) / tempo, 3),
                      words=[dict(w=w["w"], t=round(moved(w["t"]) / tempo, 3)) for w in s["words"]]))

# ---- optional breathing room: "padAfter" (seconds of silence) after a line, inserted mid-gap
x0, _ = sf.read(raw, dtype="float32")
for i, ln in enumerate(script["lines"]):
    pad = float(ln.get("padAfter", 0))
    if pad <= 0 or i + 1 >= len(lines): continue
    cut = (lines[i]["end"] + lines[i + 1]["start"]) / 2
    x0 = np.concatenate([x0[:int(cut * SR)], np.zeros(int(pad * SR), np.float32), x0[int(cut * SR):]])
    for l in lines[i + 1:]:
        l["start"] = round(l["start"] + pad, 3); l["end"] = round(l["end"] + pad, 3)
        for wd in l["words"]: wd["t"] = round(wd["t"] + pad, 3)
sf.write(raw, x0, SR)
L = {l["id"]: l for l in lines}

# ---- character voice treatment on Doom's and the Sentry's lines (same length, so timing is untouched)
x, _ = sf.read(raw, dtype="float32")
FX = {"doom": "asetrate=48000*0.87,aresample=48000,atempo=1.1494,aecho=0.8:0.55:34|57:0.3|0.2,equalizer=f=1700:t=q:w=1.2:g=4",
      "sentry": "aecho=0.8:0.7:90|170:0.4|0.25,volume=1.3"}
if script.get("characterVoiceFx", True):
    for i, l in enumerate(lines):
        if l["speaker"] not in FX: continue
        a = max(0.0, l["start"] - 0.12)
        b = min(len(x) / SR, l["end"] + 0.22)
        ia, ib = int(a * SR), int(b * SR); sf.write(f"{AUDIO}/_seg.wav", x[ia:ib], SR)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{AUDIO}/_seg.wav", "-af", FX[l["speaker"]], "-ar", str(SR), "-ac", "1", f"{AUDIO}/_fx.wav"], check=True)
        y, _ = sf.read(f"{AUDIO}/_fx.wav", dtype="float32"); y = np.pad(y, (0, max(0, ib - ia - len(y))))[: ib - ia]
        y *= min(3.0, 1.1 * np.sqrt(np.mean(x[ia:ib] ** 2)) / (np.sqrt(np.mean(y ** 2)) + 1e-9))  # keep the line as loud as it was
        k = int(.03 * SR); ramp = np.linspace(0, 1, k, dtype=np.float32)   # short crossfades in and out
        y[:k] = y[:k] * ramp + x[ia:ia + k] * (1 - ramp); y[-k:] = y[-k:] * ramp[::-1] + x[ib - k:ib] * (1 - ramp[::-1])
        x[ia:ib] = y
    for f in (f"{AUDIO}/_seg.wav", f"{AUDIO}/_fx.wav"):
        if os.path.exists(f): os.remove(f)
sf.write(f"{AUDIO}/vo.wav", x, SR); os.remove(raw)

# ---- a shouted character line on its own, for Rhubarb lip-sync (only if the script has a line with id "no")
na = 0.0
if "no" in L:
    no = L["no"]; na = max(0, no["start"] - 0.06); nb = min(len(x) / SR, no["end"] + 0.25)
    sf.write(f"{AUDIO}/vo_no.wav", x[int(na * SR):int(nb * SR)], SR, subtype="PCM_16")
    if shutil.which("rhubarb"):
        subprocess.run(["node", "scripts/lipsync.mjs", f"{AUDIO}/vo_no.wav", no["text"]], check=True)
    else:
        print("rhubarb not on PATH: keeping the existing mouth cues")

# ---- the owner, December 28, 2026: "we can't have pauses in the voice": say so if one is left
q_ = np.sqrt(np.mean(x[:len(x) // 480 * 480].reshape(-1, 480) ** 2, axis=1)); q_ = q_ < q_.max() * 10 ** (-33 / 20)
at = [0] + [i + 1 for i in range(len(q_)) if not q_[i]] + [len(q_)]
gaps = [(a * .01, (b - a - 1) * .01) for a, b in zip(at, at[1:]) if b - a > 13]
print("PAUSES LEFT (second, how long):" if gaps else "no pause over 0.12 s", *[f"{a:.2f}+{d:.2f}" for a, d in gaps])

# ---- cue frames: the single source of truth for scene cuts, acting beats and sound effects
clean = lambda w: re.sub(r"[^a-z0-9']", "", w.lower())
def wf(i, word, nth=0):
    hits = [w for w in L[i]["words"] if clean(w["w"]) == word]
    return round((hits[nth] if nth < len(hits) else L[i]["words"][0])["t"] * FPS)
def st(i): return round(L[i]["start"] * FPS)
import importlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
C = importlib.import_module(f"videos.{VIDEO}").cues(wf, st, L, FPS, dict(na=na, total=len(x) / SR))
# --keep-until <line id>: the shots before that line are rendered already and the new reading says them at the same pace:
# their cues stay where they are (the words may sit up to 5 frames off them); everything from that line on is timed anew
if "--keep-until" in sys.argv:
    old = json.load(open(TIMELINE)); y = next(round(l["start"] * FPS) for l in old["lines"] if l["id"] == sys.argv[sys.argv.index("--keep-until") + 1])
    for k, v in old["cues"].items():
        if v < y and k in C:
            assert abs(C[k] - v) <= 5, f"{k}: the new reading says it {C[k] - v:+d} frames off, render that shot again"
            print(f"kept {k} {v} (the word: {C[k] - v:+d})", end="; "); C[k] = v
    print()
n = int(np.ceil(len(x) / SR * FPS)); amp = []
for i in range(n):
    seg = x[int(i * SR / FPS): int((i + 1) * SR / FPS)]; amp.append(float(np.sqrt(np.mean(seg ** 2))) if len(seg) else 0.0)
mx = max(amp) or 1.0
os.makedirs("src/data", exist_ok=True)
json.dump(dict(fps=FPS, duration=round(len(x) / SR, 3), lines=lines, cues=C, amp=[round(a / mx, 3) for a in amp]), open(TIMELINE, "w"), indent=1)
for l in lines: print(f"{l['start']:6.2f}-{l['end']:6.2f}  {l['speaker']:8s} {l['text']}")
print("cues:", C)
