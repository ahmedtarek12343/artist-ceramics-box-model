"""Mix voiceover + synthesized SFX + a tense music bed -> public/audio/mix.wav (about -14 LUFS).
usage: python3 scripts/make_audio.py   (run from histroic-shorts/; needs numpy, scipy, soundfile, ffmpeg)
SFX timing is derived from src/data/timeline.json, the same way the scenes derive their cuts."""
import json, re, subprocess
import numpy as np, soundfile as sf
from scipy.signal import butter, lfilter

SR = 48000; rng = np.random.default_rng(7)
T = json.load(open("src/data/timeline.json")); FPS = T["fps"]
L = {l["id"]: l for l in T["lines"]}
clean = lambda w: re.sub(r"[^a-z0-9']", "", w.lower())
def wf(i, word): return round(next(w["t"] for w in L[i]["words"] if clean(w["w"]) == word) * FPS)
def st(i): return round(L[i]["start"] * FPS)

def lp(x, fc, o=2): b, a = butter(o, fc / (SR / 2), "low"); return lfilter(b, a, x)
def hp(x, fc, o=2): b, a = butter(o, fc / (SR / 2), "high"); return lfilter(b, a, x)
def bp(x, f1, f2): b, a = butter(2, [f1 / (SR / 2), f2 / (SR / 2)], "band"); return lfilter(b, a, x)
def env(n, a=300, d=6): t = np.arange(n) / SR; return (1 - np.exp(-t * a)) * np.exp(-t * d)

def thunder(strength=1.0):
    n = int(3.6 * SR); t = np.arange(n) / SR
    brown = hp(np.cumsum(rng.standard_normal(n)), 25); brown /= np.abs(brown).max()
    roll = 0.4 + 0.6 * np.interp(np.linspace(0, 24, n), np.arange(26), rng.random(26)) ** 2
    out = lp(brown, 240) * (1 - np.exp(-t * 14)) * np.exp(-t * 1.2) * roll
    m = int(.5 * SR); crack = hp(rng.standard_normal(m), 900) * np.exp(-np.arange(m) / SR * 10) * ((rng.random(m) < .35) + .25)
    out /= np.abs(out).max(); out[:m] += .6 * crack / np.abs(crack).max()
    return out * strength
def hit(): n = int(.9 * SR); t = np.arange(n) / SR; return np.sin(2 * np.pi * (45 + 120 * np.exp(-t * 30)) * t) * np.exp(-t * 5) + lp(rng.standard_normal(n), 1500) * np.exp(-t * 40) * .5
def boom(): n = int(1.8 * SR); t = np.arange(n) / SR; return np.sin(2 * np.pi * 36 * t) * np.exp(-t * 2.2) + lp(rng.standard_normal(n), 180) * np.exp(-t * 3) * .5
def whoosh(dur=.4):
    n = int(dur * SR); x = rng.standard_normal(n); out = np.zeros(n)
    for i in range(0, n, 600):
        u = i / n; fc = 350 + 5200 * np.sin(np.pi * u) ** 1.3; y = bp(x[i:i + 600], max(fc * .55, 120), min(fc * 1.6, 16000)); out[i:i + len(y)] = y
    return out * np.sin(np.pi * np.arange(n) / n) ** 2
def zap(dur=.55):
    n = int(dur * SR); t = np.arange(n) / SR; f = 180 + 2400 * np.exp(-t * 9)
    sq = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * (rng.random(n) > .25)
    return (bp(sq, 300, 6000) * .6 + hp(rng.standard_normal(n), 3000) * .5 * (rng.random(n) > .6)) * np.exp(-t * 6) * (1 - np.exp(-t * 400))
def rip(): n = int(.5 * SR); t = np.arange(n) / SR; return bp(rng.standard_normal(n), 500, 5000) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 38 * t))) * np.exp(-t * 6)
def pop(): n = int(.12 * SR); t = np.arange(n) / SR; return np.sin(2 * np.pi * (340 + 900 * np.exp(-t * 42)) * t) * np.exp(-t * 34)
def sting():
    n = int(1.4 * SR); t = np.arange(n) / SR; out = np.zeros(n)
    for f, g in ((73.4, .5), (110, .4), (146.8, .35), (207.6, .25)): out += g * np.sign(np.sin(2 * np.pi * f * t)) * np.exp(-t * 3)
    return lp(out, 2400) * (1 - np.exp(-t * 200))

vo, sr = sf.read("public/audio/vo.wav", dtype="float64"); assert sr == SR
N = len(vo) + int(.2 * SR); mix_sfx = np.zeros(N); voice = np.zeros(N); voice[:len(vo)] = vo
def put(x, frame, g=1.0):
    i = max(0, int(frame / FPS * SR)); j = min(N, i + len(x)); mix_sfx[i:j] += x[:j - i] * g

shot2, shot3 = wf("hook", "sentry") + 9, wf("hook", "punch") - 8
E = [(sting, 0, .5), (thunder, 0, .9), (thunder, 24, .7), (whoosh, shot2 - 5, .5), (zap, shot2 + 10, .5), (whoosh, shot3, .45), (hit, shot3 + 6, .6),
     (whoosh, st("power") - 3, .45), (hit, wf("power", "million"), .8), (thunder, wf("power", "million"), .4), (whoosh, wf("power", "he") - 2, .45),
     (rip, wf("power", "ripped") - 1, .9), (hit, wf("power", "ripped"), .9), (whoosh, st("plan") - 6, .5), (hit, wf("plan", "inside"), .6),
     (whoosh, st("void") - 2, .45), (pop, wf("void", "enemy"), .3), (hit, wf("void", "head"), .5), (boom, wf("void", "void") - 2, 1.0), (thunder, wf("void", "void"), .8),
     (whoosh, st("spell") - 6, .5), (zap, wf("spell", "spell") - 2, .4), (zap, wf("spell", "need") - 2, .8), (hit, wf("spell", "need") - 2, .6),
     (zap, st("no") - 1, .7), (hit, st("no") - 1, 1.0), (boom, st("no") + 12, .9), (whoosh, st("awake") - 6, .4), (boom, wf("awake", "gone"), .5),
     (thunder, wf("awake", "awake"), .8), (boom, wf("awake", "awake"), .8), (hit, wf("awake", "not"), .7), (pop, wf("awake", "it"), .3),
     (whoosh, st("question") - 2, .45), (hit, wf("question", "doom"), .7), (hit, wf("question", "void"), .9), (boom, wf("question", "void"), .6)]
for fn, fr, g in E:
    x = fn(); put(x / (np.abs(x).max() + 1e-9), fr, g)

# music bed: low dissonant drone + pulsing bass, rising a little through the video
t = np.arange(N) / SR
drone = sum(np.sin(2 * np.pi * f * t + i) + .3 * np.sin(4 * np.pi * f * t) for i, f in enumerate((55.0, 58.27, 82.41)))
drone = lp(drone, 420) * (0.6 + 0.4 * np.interp(t, np.linspace(0, t[-1], 16), rng.random(16)))
beat = 60 / 100; pulse = np.zeros(N)
for k in range(int(t[-1] / (beat / 2))):
    n = int(.22 * SR); tt = np.arange(n) / SR; note = 55 * (2 ** ((0, 0, 3, 0, 0, 0, 1, 0)[k % 8] / 12))
    x = np.sign(np.sin(2 * np.pi * note * tt)) * np.exp(-tt * 14); i = int(k * beat / 2 * SR)
    if i + n < N: pulse[i:i + n] += lp(x, 700)
music = drone / np.abs(drone).max() * .6 + pulse / (np.abs(pulse).max() + 1e-9) * .5
music *= np.minimum(1, t / .3) * (0.8 + 0.2 * t / t[-1])

# levels relative to the gated voice level; duck music under speech
e = lp(np.abs(voice), 6, 1); gate = e > np.percentile(e[e > 0], 40) * .5
vref = np.sqrt(np.mean(voice[gate] ** 2)); vpk = np.abs(voice).max()
music *= vref * 10 ** (-17 / 20) / np.sqrt(np.mean(music ** 2))
music *= 1 - .4 * np.clip(lp(np.clip(e / np.percentile(e[gate], 50), 0, 1), 3, 1), 0, 1)
mix_sfx *= .8 * vpk / np.abs(mix_sfx).max()
mix = voice + music + mix_sfx
sf.write("public/audio/mix_raw.wav", mix.astype(np.float32), SR)
r = subprocess.run(["ffmpeg", "-hide_banner", "-i", "public/audio/mix_raw.wav", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"], capture_output=True, text=True)
I = float(json.loads(re.findall(r"\{[^{}]*\"input_i\"[^{}]*\}", r.stderr)[-1])["input_i"])
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "public/audio/mix_raw.wav", "-af", f"volume={-14 - I:.2f}dB,alimiter=limit=0.84:level=false", "-ar", str(SR), "public/audio/mix.wav"], check=True)
import os; os.remove("public/audio/mix_raw.wav")
print(f"mix.wav: {len(mix) / SR:.2f}s, input {I:.1f} LUFS -> -14")
