"""Mix voiceover + music + sound design -> public/audio/mix.wav (about -14 LUFS).
usage: python3 scripts/make_audio.py   (run from histroic-shorts/; needs numpy, scipy, soundfile, ffmpeg)
Everything is synthesized here and timed from the cue frames in src/data/timeline.json
(the same cues the scenes use), so picture and sound always move together.
Layers: voice / music (pulse, drums, pads that follow the story) / effects (one per big beat,
through a shared reverb) / ambience (wind, fire, the Void's growl)."""
import json, os, re, subprocess
import numpy as np, soundfile as sf
from scipy.signal import butter, lfilter, fftconvolve

SR = 48000; rng = np.random.default_rng(7)
T = json.load(open("src/data/timeline.json")); FPS = T["fps"]; C = T["cues"]
sec = lambda fr: fr / FPS

def lp(x, fc, o=2): b, a = butter(o, min(fc, SR * .45) / (SR / 2), "low"); return lfilter(b, a, x, axis=0)
def hp(x, fc, o=2): b, a = butter(o, fc / (SR / 2), "high"); return lfilter(b, a, x, axis=0)
def bp(x, f1, f2): b, a = butter(2, [f1 / (SR / 2), min(f2, SR * .45) / (SR / 2)], "band"); return lfilter(b, a, x, axis=0)
def tt(dur): return np.arange(int(dur * SR)) / SR
def sweep(f): return 2 * np.pi * np.cumsum(f) / SR
def norm(x): return x / (np.abs(x).max() + 1e-9)
def stereo(x, pan=0.0, width=0.0):
    """mono -> stereo with constant-power pan; width adds a few ms of right-channel delay"""
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4); d = int(width * 0.012 * SR)
    out = np.zeros((len(x) + d, 2)); out[:len(x), 0] = x * l; out[d:d + len(x), 1] = x * r; return out

# ------------------------------------------------------------------ sound design
def impact(weight=1.0):
    """body hit: sub drop + mid punch + click"""
    t = tt(.9); sub = np.sin(sweep(48 + 130 * np.exp(-t * 28))) * np.exp(-t * 5.5)
    mid = bp(rng.standard_normal(len(t)), 150, 1800) * np.exp(-t * 30) * .8
    click = hp(rng.standard_normal(len(t)), 4000) * np.exp(-t * 220) * .5
    return norm(sub * weight + mid + click)
def boom():
    t = tt(2.2); sub = np.sin(sweep(34 + 40 * np.exp(-t * 6))) * np.exp(-t * 1.9)
    rumble = lp(rng.standard_normal(len(t)), 160) * np.exp(-t * 2.6) * .7
    return norm(sub + rumble) * (1 - np.exp(-t * 300))
def thunder(strength=1.0):
    t = tt(3.8); n = len(t)
    brown = hp(np.cumsum(rng.standard_normal(n)), 25); brown /= np.abs(brown).max()
    roll = 0.4 + 0.6 * np.interp(np.linspace(0, 24, n), np.arange(26), rng.random(26)) ** 2
    out = norm(lp(brown, 260) * (1 - np.exp(-t * 14)) * np.exp(-t * 1.1) * roll)
    m = int(.55 * SR); crack = hp(rng.standard_normal(m), 900) * np.exp(-np.arange(m) / SR * 9) * ((rng.random(m) < .35) + .25)
    out[:m] += .6 * norm(crack); return norm(out) * strength
def blast():
    """Doom's bolt: thump, bright crack, falling ring, short sizzle tail"""
    t = tt(1.1); thump = np.sin(sweep(42 + 150 * np.exp(-t * 22))) * np.exp(-t * 6)
    crack = hp(rng.standard_normal(len(t)), 2500) * np.exp(-t * 45) * .45
    ring = sum(np.sin(sweep(f0 * np.exp(-t * 3.0) + 180)) for f0 in (1400, 1409, 2100)) * np.exp(-t * 7) * .13
    sizzle = bp(rng.standard_normal(len(t)), 3000, 9000) * np.exp(-t * 6) * (rng.random(len(t)) > .5) * .12
    return norm(thump + crack + lp(ring, 6000) + sizzle)
def crackle(dur=.5):
    """electric crackle for the Sentry's lightning"""
    t = tt(dur); gate = (np.interp(t, np.linspace(0, dur, 40), rng.random(40)) > .55).astype(float)
    return norm(bp(rng.standard_normal(len(t)), 1800, 9000) * gate * np.exp(-t * 3)) * .8
def rip():
    """tearing: grainy bursts that speed up"""
    t = tt(.6); rate = 30 + 90 * t / .6
    grain = (np.sin(sweep(rate)) > .2).astype(float)
    return norm(bp(rng.standard_normal(len(t)), 400, 5200) * grain * np.exp(-t * 4.5) + np.sin(sweep(70 + 0 * t)) * np.exp(-t * 9) * .5)
def swell(dur=1.0):
    t = tt(dur); u = t / dur
    out = lp(rng.standard_normal(len(t)), 260) * 1.6 * u ** 2 + np.sin(sweep(42 + 60 * u ** 2)) * u ** 1.5 + np.sin(sweep(84 + 120 * u ** 2)) * u ** 2 * .3
    return norm(out * np.minimum(1, (dur - t) / .04))
def riser(dur=.6):
    """thin rising hiss + dissonant tones: tension tightening"""
    t = tt(dur); u = t / dur
    hiss = hp(rng.standard_normal(len(t)), 2500) * u ** 3 * .6
    tones = sum(np.sin(sweep(f * (1 + .5 * u ** 2))) for f in (311, 330, 466)) * u ** 2 * .2
    return norm((hiss + tones) * np.minimum(1, (dur - t) / .02))
def growl(dur):
    """the Void: a low breathing growl"""
    t = tt(dur); f = 41 + 3 * np.sin(2 * np.pi * .7 * t) + 2 * np.sin(2 * np.pi * 5.3 * t)
    saw = 2 * ((np.cumsum(f) / SR) % 1) - 1
    form = bp(saw, 90, 420) + .5 * bp(saw, 600, 900)
    trem = .6 + .4 * np.sin(2 * np.pi * 9 * t) * np.sin(2 * np.pi * .9 * t)
    return norm(form * trem * np.minimum(1, t / .4) * np.minimum(1, (dur - t) / .3))
def stamp():
    t = tt(.5); return norm(np.sin(sweep(70 + 90 * np.exp(-t * 40))) * np.exp(-t * 9) + bp(rng.standard_normal(len(t)), 800, 3000) * np.exp(-t * 60) * .9)

# ------------------------------------------------------------------ canvas
vo, sr = sf.read("public/audio/vo.wav", dtype="float64"); assert sr == SR
N = len(vo) + int(.25 * SR)
voice = np.zeros((N, 2)); voice[:len(vo), 0] = vo; voice[:len(vo), 1] = vo
def place(bus, x, t, g=1.0, pan=0.0, width=0.5):
    y = stereo(x, pan, width) if x.ndim == 1 else x
    i = max(0, int(t * SR)); j = min(N, i + len(y))
    if j > i: bus[i:j] += y[:j - i] * g

# ------------------------------------------------------------------ effects (one sound per big story beat)
fx = np.zeros((N, 2))
land = C["hSentry"] + 10
E = [(thunder, 0, 1.0, 0.0), (crackle, 2, .35, -.3),
     (blast, C["hBeats"] - 1, .95, .2), (impact, land, .9, 0.0), (stamp, C["hPunch"] - 1, .9, 0.0),
     (crackle, C["pPower"], .3, .3), (thunder, C["million"], .55, -.2), (boom, C["exploding"], .6, .4), (boom, C["suns"], .85, -.3),
     (rip, C["ripped"] - 1, .95, 0.0), (impact, C["ripped"], .7, 0.0), (impact, C["half"], .45, 0.0),
     (thunder, C["plDoom"], .35, .5), (impact, C["inside"], .4, 0.0),
     (impact, C["head"], .45, 0.0), (boom, C["voidWord"] - 2, 1.0, 0.0), (thunder, C["voidWord"], .6, 0.0),
     (blast, C["need"] - 2, .75, -.3),
     (impact, C["no"], 1.0, 0.0), (blast, C["no"], .5, .2),
     (lambda: swell((C["erupt"] - C["turn"]) / FPS), C["turn"], .8, 0.0), (lambda: riser((C["erupt"] - C["turn"]) / FPS), C["turn"], .45, 0.0),
     (lambda: crackle(.45), C["turn"] + 2, .4, -.4), (lambda: crackle(.4), C["turn"] + 9, .45, .4),
     (boom, C["erupt"], 1.0, 0.0), (impact, C["erupt"], .8, 0.0), (boom, C["awake"], .5, 0.0),
     (boom, C["gone"] - 1, .6, 0.0), (thunder, C["awakeWord"], .7, 0.0),
     (impact, C["nott"], 1.0, -.2),
     (blast, C["question"] + 2, .6, .3), (boom, C["wins"], .95, 0.0), (thunder, C["wins"], .5, 0.0),
     (impact, C["doomWord"], .6, -.3), (impact, C["voidQ"], .95, .3), (boom, C["voidQ"], .6, 0.0)]
for fn, fr, g, pan in E: place(fx, fn(), sec(fr), g, pan)
# shared reverb so every effect sits in the same big stone space
ir_t = tt(1.6); ir = np.stack([rng.standard_normal(len(ir_t)), rng.standard_normal(len(ir_t))], 1) * np.exp(-ir_t * 3.2)[:, None]
ir = lp(hp(ir, 180), 5200); ir /= np.sqrt((ir ** 2).sum(0)).max()
wet = np.stack([fftconvolve(fx[:, c], ir[:, c])[:N] for c in range(2)], 1)
fx = fx + 0.22 * wet

# ------------------------------------------------------------------ ambience
amb = np.zeros((N, 2)); t_all = np.arange(N) / SR
wind = np.stack([bp(rng.standard_normal(N), 180, 900) for _ in range(2)], 1)
wind *= (0.55 + 0.45 * np.interp(t_all, np.linspace(0, t_all[-1], 14), rng.random(14)))[:, None]
amb += norm(wind) * .5
fire = np.zeros(N); idx = rng.integers(0, N, int(t_all[-1] * 26)); fire[idx] = rng.uniform(.3, 1, len(idx))
amb += stereo(norm(bp(fire, 1500, 6000)), 0.0, 1.0)[:N] * .25
for a, b in ((C["voidWord"] - 2, C["spell"]), (C["turn"], C["awakeC"] + 20), (C["question"], C["end"])):  # the Void's growl
    place(amb, growl(max(.5, sec(b - a))), sec(a), 1.3, 0.0, 1.0)

# ------------------------------------------------------------------ music: D minor, 112 bpm, sections follow the story
BPM = 112; beat = 60 / BPM; e8 = beat / 2
music = np.zeros((N, 2))
hz = lambda n: 440 * 2 ** ((n - 69) / 12)
def pluck(n, dur=.26, bright=1400):
    t = tt(dur); f = hz(n); saw = 2 * ((f * t) % 1) - 1 + .6 * (2 * ((f * 1.007 * t) % 1) - 1)
    return lp(saw, bright) * np.exp(-t * 11) * (1 - np.exp(-t * 400))
def taiko(big=True):
    t = tt(.9 if big else .45); return (np.sin(sweep((55 if big else 80) + 60 * np.exp(-t * 20))) * np.exp(-t * (4.5 if big else 9)) + lp(rng.standard_normal(len(t)), 900) * np.exp(-t * 28) * .5)
def tick(): t = tt(.03); return hp(rng.standard_normal(len(t)), 6000) * np.exp(-t * 180)
def pad(notes, dur, cutoff=900, rise=.3):
    t = tt(dur); out = np.zeros(len(t))
    for n in notes:
        for d in (-.006, 0, .007): out += 2 * ((hz(n) * (1 + d) * t) % 1) - 1
    return lp(out, cutoff) / len(notes) * np.minimum(1, t / rise) * np.minimum(1, (dur - t) / .25)
def heart():
    t = tt(.5); out = np.zeros(len(t))
    for o, a in ((0, 1.0), (.19, .7)):
        q = np.clip(t - o, 0, None); out += a * np.sin(2 * np.pi * 50 * q) * np.exp(-q * 16) * (t >= o)
    return lp(out, 220)

S = {k: sec(v) for k, v in C.items()}
def section(t):
    """(pulse level, drum mode, tick level) for each stretch of the story"""
    if t < S["hWithout"]: return (0.0, None, 0.0)                    # hook: effects carry it
    if t < S["power"]: return (0.5, None, 0.0)                       # "without a single punch": pulse sneaks in
    if t < S["ripped"] - .25: return (1.0, "drive", 0.3)             # power: full drive
    if t < S["ripped"]: return (0.0, None, 0.0)                      # a breath before the rip
    if t < S["plan"]: return (0.8, "drive", 0.3)
    if t < S["void"]: return (0.45, None, 0.8)                       # Doom's plan: sneaky, ticking
    if t < S["voidWord"] - .3: return (0.25, "heart", 0.0)           # dread: heartbeat
    if t < S["spell"]: return (0.0, None, 0.0)                       # The Void: drone only
    if t < S["travel"]: return (0.5, None, 0.6)                      # the spell: ticking build
    if t < S["awake"]: return (0.0, None, 0.0)                       # hit + takeover: effects only
    if t < S["awakeC"]: return (0.3, "slow", 0.0)                    # the Void awake: slow, heavy
    if t < S["question"]: return (0.55, "slow", 0.4)
    return (1.0, "drive", 0.4)                                       # the clash and the question: full
PATTERN = [38, 38, 41, 38, 38, 38, 36, 38, 38, 38, 41, 43, 41, 38, 36, 33]   # D2-based ostinato
k = 0; t = 0.0
while t < t_all[-1]:
    lvl, drums, tk = section(t)
    if lvl > 0: place(music, pluck(PATTERN[k % 16], bright=900 + 900 * lvl), t, .5 * lvl, -.15, .3)
    if lvl > 0 and k % 2 == 0: place(music, pluck(PATTERN[k % 16] - 12, .32, 500), t, .55 * lvl, 0.0, 0.0)
    if tk > 0: place(music, tick(), t, .12 * tk, .4 if k % 2 else -.4, 0.0)
    if drums == "drive":
        if k % 8 in (0, 3, 6): place(music, taiko(True), t, .5, 0.0, .2)
        if k % 8 in (2, 5, 7): place(music, taiko(False), t, .28, .3 if k % 2 else -.3, .2)
    elif drums == "slow" and k % 8 == 0: place(music, taiko(True), t, .6, 0.0, .3)
    elif drums == "heart" and k % 4 == 0: place(music, heart(), t, .7, 0.0, 0.0)
    t += e8; k += 1
# pads: heroic fifths under the Sentry's power, a sour cluster for the Void, the heroic chord again for the clash
place(music, pad([50, 57, 62], S["powerB"] - S["pPower"], 1100, .8), S["pPower"], .32, 0.0, 1.0)
place(music, pad([46, 53, 58], S["plan"] - S["powerB"], 900, .1), S["powerB"], .28, 0.0, 1.0)
place(music, pad([38, 39, 45, 51], S["spell"] - S["void"], 700, 2.5), S["void"], .34, 0.0, 1.0)
place(music, pad([38, 44, 45], S["awakeC"] - S["erupt"], 600, .4), S["erupt"], .3, 0.0, 1.0)
place(music, pad([50, 53, 57, 62], S["end"] - S["question"], 1300, .3), S["question"], .3, 0.0, 1.0)
# low drone throughout
drone = sum(np.sin(2 * np.pi * f * t_all + i) for i, f in enumerate((36.7, 73.4, 55.0)))
music += (lp(drone, 300) * (0.6 + 0.4 * np.interp(t_all, np.linspace(0, t_all[-1], 12), rng.random(12))) * np.minimum(1, t_all / .4))[:, None] * .06
music = music + 0.12 * np.stack([fftconvolve(music[:, c], ir[:, c])[:N] for c in range(2)], 1)

# ------------------------------------------------------------------ levels: everything relative to the voice; duck under speech
vm = np.abs(voice).mean(1); e = lp(vm, 6, 1); gate = e > np.percentile(e[e > 0], 40) * .5
vref = np.sqrt(np.mean(voice[gate] ** 2)); vpk = np.abs(voice).max()
speech = np.clip(lp(np.clip(e / np.percentile(e[gate], 50), 0, 1), 3, 1), 0, 1)
def level(x, db): return x * vref * 10 ** (db / 20) / (np.sqrt(np.mean(x[np.abs(x).mean(1) > 1e-6] ** 2)) + 1e-12)
music = level(music, -15) * (1 - .45 * speech)[:, None]
amb = level(amb, -27) * (1 - .3 * speech)[:, None]
fx *= .7 * vpk / (np.abs(fx).max() + 1e-9); fx *= (1 - .2 * speech)[:, None]
mix = voice + music + fx + amb
end = int(sec(C["end"]) * SR); mix = mix[:end]; mix[-int(.04 * SR):] *= np.linspace(1, 0, int(.04 * SR))[:, None]
sf.write("public/audio/mix_raw.wav", mix.astype(np.float32), SR)
r = subprocess.run(["ffmpeg", "-hide_banner", "-i", "public/audio/mix_raw.wav", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"], capture_output=True, text=True)
I = float(json.loads(re.findall(r"\{[^{}]*\"input_i\"[^{}]*\}", r.stderr)[-1])["input_i"])
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "public/audio/mix_raw.wav", "-af", f"volume={-14 - I:.2f}dB,alimiter=limit=0.84:level=false", "-ar", str(SR), "public/audio/mix.wav"], check=True)
os.remove("public/audio/mix_raw.wav")
db = lambda x: 20 * np.log10(np.sqrt(np.mean(x[gate[:len(x)]] ** 2)) + 1e-12)
print(f"mix.wav: {len(mix) / SR:.2f}s, input {I:.1f} LUFS -> -14 | during speech vs voice: music {db(music) - db(voice):+.1f} dB, ambience {db(amb) - db(voice):+.1f} dB, fx peak {20 * np.log10(np.abs(fx).max() / vpk):+.1f} dB")
