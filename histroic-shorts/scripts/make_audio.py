"""Mix voiceover + synthesized SFX + a tense music bed -> public/audio/mix.wav (about -14 LUFS).
usage: python3 scripts/make_audio.py   (run from histroic-shorts/; needs numpy, scipy, soundfile, ffmpeg)
SFX timing comes from the cue frames in src/data/timeline.json, the same ones the scenes use."""
import json, os, re, subprocess
import numpy as np, soundfile as sf
from scipy.signal import butter, lfilter

SR = 48000; rng = np.random.default_rng(7)
T = json.load(open("src/data/timeline.json")); FPS = T["fps"]; C = T["cues"]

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

land = C["hSentry"] + 10
mid = round((C["exploding"] + C["suns"]) / 2)
E = [(sting, 0, .5), (thunder, 0, .9), (thunder, C["hBeats"] - 15, .5),
     (zap, C["hBeats"] - 1, .9), (hit, C["hBeats"], 1.0), (whoosh, C["hSentry"] - 2, .4), (boom, land, .9), (hit, land, .8),
     (whoosh, C["hWithout"] - 5, .5), (hit, C["hSingle"], .5), (hit, C["hPunch"] - 1, .9), (boom, C["hPunch"] - 1, .5),
     (whoosh, C["power"], .45), (whoosh, C["pSentry"] - 5, .7), (thunder, C["pPower"], .6), (hit, C["million"], .8), (thunder, C["million"], .4),
     (boom, C["exploding"], .8), (hit, C["exploding"], .6), (boom, mid, .7), (boom, C["suns"], 1.0), (hit, C["suns"], .8),
     (whoosh, C["powerB"], .45), (rip, C["ripped"] - 1, .9), (hit, C["ripped"], .9), (rip, C["avenger"] - 1, .6), (hit, C["avenger"], .5), (whoosh, C["half"], .4), (hit, C["half"], .6),
     (whoosh, C["plan"] - 4, .5), (thunder, C["plDoom"], .6), (pop, C["doesnt"], .3), (hit, C["plHim"], .6),
     (hit, C["fights"], .5), (zap, C["inside"] - 2, .5), (boom, C["inside"] - 2, .8), (hit, C["plHim2"] - 1, .6),
     (whoosh, C["void"], .45), (whoosh, C["enemy"] - 1, .5), (pop, C["enemy"], .3), (zap, C["lives"], .4), (hit, C["vInside"] - 2, .5), (hit, C["head"], .7),
     (boom, C["voidWord"] - 2, 1.0), (thunder, C["voidWord"], .8), (whoosh, C["voidWord"] + 12, .6), (hit, C["voidWord"] + 13, .6),
     (whoosh, C["spell"] - 4, .5), (zap, C["spellWord"] - 2, .4), (zap, C["all"] - 1, .5), (zap, C["need"] - 2, .9), (hit, C["need"] - 2, .7),
     (zap, C["no"], .7), (hit, C["no"], 1.0), (boom, C["no"] + 12, .9),
     (whoosh, C["awake"], .4), (boom, C["gone"] - 1, .9), (hit, C["gone"], .6), (whoosh, C["aVoid"] - 1, .5), (thunder, C["awakeWord"], .8), (boom, C["awakeWord"], .8),
     (zap, C["it"] - 4, .4), (whoosh, C["nott"] - 3, .7), (hit, C["nott"], 1.0), (boom, C["nott"], .6), (pop, C["orders"], .3),
     (zap, C["question"] + 2, .7), (hit, C["who"], .7), (boom, C["wins"], 1.0), (thunder, C["wins"], .7),
     (whoosh, C["split"], .45), (hit, C["doomWord"], .8), (hit, C["voidQ"], 1.0), (boom, C["voidQ"], .8)]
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
os.remove("public/audio/mix_raw.wav")
print(f"mix.wav: {len(mix) / SR:.2f}s, input {I:.1f} LUFS -> -14")
