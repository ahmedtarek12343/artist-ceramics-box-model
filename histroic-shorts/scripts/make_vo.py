"""Draft voiceover with an offline TTS (Kokoro via sherpa-onnx) + timing for the scenes.
usage: python3 scripts/make_vo.py   (run from histroic-shorts/)
Writes public/audio/vo_<id>.wav, public/audio/vo.wav and src/data/timeline.json.
To use your own recording instead: replace the vo_<id>.wav files and run with --keep to only rebuild timing."""
import json, os, subprocess, sys
import numpy as np, soundfile as sf

SR = 48000
KEEP = "--keep" in sys.argv
M = os.path.expanduser("~/models/kokoro-multi-lang-v1_0")
script = json.load(open("script/script.json"))
VOICES = {"narrator": ("us", 16, 1.06), "doom": ("gb", 27, 0.84), "sentry": ("us", 11, 1.0)}  # am_michael, bm_lewis, am_adam


def engines():
    import sherpa_onnx
    def eng(lex):
        return sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(
            kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(model=f"{M}/model.onnx", voices=f"{M}/voices.bin", tokens=f"{M}/tokens.txt",
                data_dir=f"{M}/espeak-ng-data", dict_dir=f"{M}/dict", lexicon=lex), num_threads=4)))
    return {"us": eng(f"{M}/lexicon-us-en.txt"), "gb": eng(f"{M}/lexicon-gb-en.txt,{M}/lexicon-us-en.txt")}


def fx(path, speaker):
    """character voice treatment with ffmpeg"""
    af = {"doom": "asetrate=48000*0.86,aresample=48000,atempo=1.08,aecho=0.8:0.6:38|61:0.35|0.22,equalizer=f=1800:t=q:w=1.2:g=5,acompressor",
          "sentry": "aecho=0.8:0.7:90|170:0.4|0.25,volume=1.4"}.get(speaker)
    if not af: return
    tmp = path + ".tmp.wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", path, "-af", af, "-ar", str(SR), "-ac", "1", tmp], check=True); os.replace(tmp, path)


E = None if KEEP else engines()
out = [np.zeros(int(0.08 * SR), np.float32)]; lines = []; t = 0.08
for ln in script["lines"]:
    p = f"public/audio/vo_{ln['id']}.wav"
    if not KEEP:
        lex, sid, speed = VOICES[ln["speaker"]]
        a = E[lex].generate(ln["text"], sid=sid, speed=speed); x = np.array(a.samples, np.float32)
        nz = np.where(np.abs(x) > 0.01)[0]; x = x[max(0, nz[0] - 300): nz[-1] + 1500]; x = x / (np.abs(x).max() + 1e-9) * 0.85
        sf.write(p, x, a.sample_rate); subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", p, "-ar", str(SR), "-ac", "1", p + ".r.wav"], check=True); os.replace(p + ".r.wav", p)
        fx(p, ln["speaker"])
    x, sr = sf.read(p, dtype="float32"); assert sr == SR
    lines.append(dict(id=ln["id"], speaker=ln["speaker"], text=ln["text"], start=round(t, 3), end=round(t + len(x) / SR, 3)))
    out += [x, np.zeros(int(ln["gap"] * SR), np.float32)]; t += len(x) / SR + ln["gap"]
vo = np.concatenate(out); sf.write("public/audio/vo.wav", vo, SR)

# word timestamps from the speech model (for captions landing on the words)
sys.path.insert(0, "/root/reachmora-videos/engine_v")
try:
    from engine.timing import align
    T = align([l["text"] for l in lines], "public/audio/vo.wav")
    for l, s in zip(lines, T["sentences"]): l["words"] = [dict(w=w["w"], t=round(w["t"], 3)) for w in s["words"]]
    print("aligned", T["method"], f"{T['matched']:.0%}")
except Exception as e:  # no speech model: spread words evenly over each line
    print("no aligner, spreading words evenly:", e)
    for l in lines:
        ws = l["text"].split(); l["words"] = [dict(w=w, t=round(l["start"] + (l["end"] - l["start"]) * i / len(ws), 3)) for i, w in enumerate(ws)]

# per-frame loudness (30 fps) for masked characters' eye glow
fps = 30; n = int(np.ceil(len(vo) / SR * fps)); amp = []
for i in range(n):
    seg = vo[int(i * SR / fps): int((i + 1) * SR / fps)]; amp.append(float(np.sqrt(np.mean(seg ** 2))) if len(seg) else 0.0)
mx = max(amp) or 1.0
os.makedirs("src/data", exist_ok=True)
json.dump(dict(fps=fps, duration=round(len(vo) / SR, 3), lines=lines, amp=[round(a / mx, 3) for a in amp]), open("src/data/timeline.json", "w"), indent=1)
for l in lines: print(f"{l['start']:6.2f}-{l['end']:6.2f}  {l['speaker']:8s} {l['text']}")
print("total", round(len(vo) / SR, 2), "s")
