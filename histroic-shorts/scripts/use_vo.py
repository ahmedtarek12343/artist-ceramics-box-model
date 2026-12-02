"""Use a recorded voiceover: time every cut, caption and sound effect to it.
usage: python3 scripts/use_vo.py path/to/voiceover.mp3     (run from histroic-shorts/)
The recording must follow script/script.json word for word (one file, voice only).
Writes public/audio/vo.wav, public/audio/vo_no.wav (+ Rhubarb mouth cues if `rhubarb` is on PATH)
and src/data/timeline.json (line + word times, per-frame loudness, and every cue frame the scenes use).
Needs: ffmpeg, numpy, soundfile, sherpa-onnx and its Parakeet model in ~/models (scripts/setup.sh installs them)."""
import json, os, re, shutil, subprocess, sys
import numpy as np, soundfile as sf

SR = 48000; FPS = 30
src = sys.argv[1]
script = json.load(open("script/script.json"))
os.makedirs("public/audio", exist_ok=True)
raw = "public/audio/vo_raw.wav"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-ac", "1", "-ar", str(SR), raw], check=True)

# ---- pacing: shorten every pause longer than "maxPause", then play the read back at "tempo" (pitch unchanged)
max_pause = float(script.get("maxPause", 0)); tempo = float(script.get("tempo", 1.0))
if max_pause > 0:
    a_, _ = sf.read(raw, dtype="float32"); hop = int(0.01 * SR); m = len(a_) // hop
    env = np.sqrt(np.mean(a_[:m * hop].reshape(m, hop) ** 2, axis=1) + 1e-12)
    quiet = env < max(env.max() * 10 ** (-38 / 20), 1e-4)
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
    out = a_[:m * hop].reshape(m, hop)[keep].reshape(-1)
    print(f"pauses trimmed: {len(a_) / SR:.2f}s -> {len(out) / SR:.2f}s")
    sf.write(raw, out, SR)
if abs(tempo - 1.0) > 1e-3:
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", f"atempo={tempo}", "-ar", str(SR), "-ac", "1", raw + ".t.wav"], check=True); os.replace(raw + ".t.wav", raw)
    print(f"tempo x{tempo}")

from align import align
A = align([l["text"] for l in script["lines"]], raw)
print("aligned:", A["method"], f"{A['matched']:.0%}")
if A["method"] != "asr": print("WARNING: speech model not found (run scripts/setup.sh). Timing is only estimated.")
lines = []
for ln, s in zip(script["lines"], A["lines"]):
    lines.append(dict(id=ln["id"], speaker=ln["speaker"], text=ln["text"], start=round(s["start"], 3), end=round(s["end"], 3),
                      words=[dict(w=w["w"], t=round(w["t"], 3)) for w in s["words"]]))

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
        ia, ib = int(a * SR), int(b * SR); sf.write("public/audio/_seg.wav", x[ia:ib], SR)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "public/audio/_seg.wav", "-af", FX[l["speaker"]], "-ar", str(SR), "-ac", "1", "public/audio/_fx.wav"], check=True)
        y, _ = sf.read("public/audio/_fx.wav", dtype="float32"); y = np.pad(y, (0, max(0, ib - ia - len(y))))[: ib - ia]
        y *= min(3.0, 1.1 * np.sqrt(np.mean(x[ia:ib] ** 2)) / (np.sqrt(np.mean(y ** 2)) + 1e-9))  # keep the line as loud as it was
        k = int(.03 * SR); ramp = np.linspace(0, 1, k, dtype=np.float32)   # short crossfades in and out
        y[:k] = y[:k] * ramp + x[ia:ia + k] * (1 - ramp); y[-k:] = y[-k:] * ramp[::-1] + x[ib - k:ib] * (1 - ramp[::-1])
        x[ia:ib] = y
    for f in ("public/audio/_seg.wav", "public/audio/_fx.wav"):
        if os.path.exists(f): os.remove(f)
sf.write("public/audio/vo.wav", x, SR); os.remove(raw)

# ---- the Sentry's shout on its own, for Rhubarb lip-sync
no = L["no"]; na = max(0, no["start"] - 0.06); nb = min(len(x) / SR, no["end"] + 0.25)
sf.write("public/audio/vo_no.wav", x[int(na * SR):int(nb * SR)], SR, subtype="PCM_16")
if shutil.which("rhubarb"):
    subprocess.run(["node", "scripts/lipsync.mjs", "public/audio/vo_no.wav", no["text"]], check=True)
else:
    print("rhubarb not on PATH: keeping the existing public/audio/vo_no.mouth.json")

# ---- cue frames: the single source of truth for scene cuts, acting beats and sound effects
clean = lambda w: re.sub(r"[^a-z0-9']", "", w.lower())
def wf(i, word, nth=0):
    hits = [w for w in L[i]["words"] if clean(w["w"]) == word]
    return round((hits[nth] if nth < len(hits) else L[i]["words"][0])["t"] * FPS)
def st(i): return round(L[i]["start"] * FPS)
C = dict(
    hBeats=wf("hook", "beats"), hSentry=wf("hook", "sentry"), hWithout=wf("hook", "without") - 3, hSingle=wf("hook", "single"), hPunch=wf("hook", "punch"),
    power=st("power") - 3, pSentry=wf("power", "sentry"), pPower=wf("power", "power"), million=wf("power", "million"), exploding=wf("power", "exploding"), suns=wf("power", "suns"),
    powerB=wf("power", "he") - 3, ripped=wf("power", "ripped"), avenger=wf("power", "avenger"), half=wf("power", "half"),
    plan=st("plan") - 3, plDoom=wf("plan", "doom"), doesnt=wf("plan", "doesn't"), plHim=wf("plan", "him"),
    planB=wf("plan", "he") - 3, fights=wf("plan", "fights"), inside=wf("plan", "inside"), plHim2=wf("plan", "him", 1),
    void=st("void") - 3, worst=wf("void", "worst"), enemy=wf("void", "enemy"), lives=wf("void", "lives"), vInside=wf("void", "inside"), head=wf("void", "head"),
    voidB=wf("void", "the") - 3, voidWord=wf("void", "void"),
    spell=st("spell") - 4, spellWord=wf("spell", "spell"), all=wf("spell", "all"), need=wf("spell", "need"),
    travel=st("no") - 14, no=st("no") - 1, noAudio=round(na * FPS), turn=round(L["no"]["end"] * FPS) + 3, erupt=round(L["no"]["end"] * FPS) + 19,
    awake=st("awake") - 4, hero=wf("awake", "hero"), gone=wf("awake", "gone"), awakeB=wf("awake", "but") - 3, aVoid=wf("awake", "void"), awakeWord=wf("awake", "awake"),
    awakeC=wf("awake", "and") - 3, it=wf("awake", "it"), nott=wf("awake", "not"), orders=wf("awake", "orders"),
    question=st("question") - 3, who=wf("question", "who"), wins=wf("question", "wins"), split=wf("question", "doom") - 5, doomWord=wf("question", "doom"), voidQ=wf("question", "void"),
    end=round(len(x) / SR * FPS),
)
n = int(np.ceil(len(x) / SR * FPS)); amp = []
for i in range(n):
    seg = x[int(i * SR / FPS): int((i + 1) * SR / FPS)]; amp.append(float(np.sqrt(np.mean(seg ** 2))) if len(seg) else 0.0)
mx = max(amp) or 1.0
os.makedirs("src/data", exist_ok=True)
json.dump(dict(fps=FPS, duration=round(len(x) / SR, 3), lines=lines, cues=C, amp=[round(a / mx, 3) for a in amp]), open("src/data/timeline.json", "w"), indent=1)
for l in lines: print(f"{l['start']:6.2f}-{l['end']:6.2f}  {l['speaker']:8s} {l['text']}")
print("cues:", C)
