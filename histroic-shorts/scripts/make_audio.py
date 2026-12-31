"""Mix voiceover + music + sound design -> public/audio/mix.wav (about -14 LUFS).
usage: python3 scripts/make_audio.py [--video <id>]   (run from the project folder; needs numpy, scipy, soundfile, ffmpeg)
Everything is synthesized here and timed from the cue frames in src/data/timeline.json
(the same cues the scenes use), so picture and sound always move together.
Layers: voice / music (pulse, drums, pads that follow the story) / effects (one per big beat,
through a shared reverb) / ambience (wind, fire, the Void's growl)."""
import json, os, re, subprocess
import numpy as np, soundfile as sf
from scipy.signal import butter, lfilter, fftconvolve

import importlib, sys
SR = 48000; rng = np.random.default_rng(7)
# --video <id>: "sentry" (default) uses the original paths; any other id uses public/audio/<id>/ and src/data/<id>.timeline.json.
# What sounds play, and how the music changes through the story, comes from scripts/videos/<id>.py.
VIDEO = sys.argv[sys.argv.index("--video") + 1] if "--video" in sys.argv else "sentry"
AUDIO = "public/audio" if VIDEO == "sentry" else f"public/audio/{VIDEO}"
T = json.load(open("src/data/timeline.json" if VIDEO == "sentry" else f"src/data/{VIDEO}.timeline.json")); FPS = T["fps"]; C = T["cues"]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
PLAN = importlib.import_module(f"videos.{VIDEO}").audio(C, FPS)
END = PLAN.get("length") or C["end"]  # the film's last frame (a film whose cue "end" is a line of its script names it itself)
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
def thwip():
    """web-shooter: a soft airy 'fft' with a small low thup under it (no whistle)"""
    t = tt(.24); n = rng.standard_normal(len(t))
    air = bp(n, 1400, 4200) * (1 - np.exp(-t * 260)) * np.exp(-t * 22)
    line = bp(n, 700, 2200) * np.exp(-((t - .1) / .05) ** 2) * .45
    thup = np.sin(sweep(190 + 120 * np.exp(-t * 60))) * np.exp(-t * 38) * .7
    return norm(lp(air + line, 5000) + thup)
def swish(dur=.7):
    """air moving past: low-mid noise that swells and falls away, no hiss"""
    t = tt(dur); n = rng.standard_normal(len(t)); env = np.sin(np.pi * t / dur) ** 2
    return norm(bp(n, 200, 700) * env + bp(n, 600, 1800) * env ** 3 * .7)
def flutter(n=7, rate=13.0):
    """a few pigeons taking off: quick soft wing beats, falling away"""
    t = tt(n / rate + .25); out = np.zeros(len(t))
    for k in range(n):
        t0 = k / rate * (1 + .08 * rng.standard_normal()); i = int(max(0, t0) * SR); b = tt(.07)
        x = bp(rng.standard_normal(len(b)), 500, 2600) * np.sin(np.pi * b / .07) ** 2 * (1 - .1 * k)
        out[i:i + len(x)] += x[:len(out) - i]
    return norm(out) * .8
def hum(dur=4.0):
    """a city far below: a low steady traffic murmur that swells in and out, no hiss"""
    t = tt(dur); n = rng.standard_normal(len(t))
    env = np.minimum(1, np.minimum(t / .8, (dur - t) / .8)).clip(0) * (0.75 + 0.25 * np.sin(2 * np.pi * t / 5.3 + 1.0))
    return norm((bp(n, 70, 260) + bp(n, 260, 620) * .35) * env) * .8
def ping():
    """tracker blip: a soft, round two-note chime, pitched low enough not to pierce"""
    t = tt(.6); q = np.clip(t - .09, 0, None)
    a = np.sin(2 * np.pi * 660 * t) * np.exp(-t * 9); b = np.sin(2 * np.pi * 990 * q) * np.exp(-q * 9) * (t >= .09)
    return norm(lp((a + .8 * b) * (1 - np.exp(-t * 200)), 2500))
def glitch():
    """signal lost: a soft falling tone with a wobble (no noise, no square wave)"""
    t = tt(.6); f = 520 * np.exp(-t * 4.5) + 90
    tone = np.sin(sweep(f)) * (1 + .25 * np.sin(2 * np.pi * 14 * t)) * np.exp(-t * 4) * (1 - np.exp(-t * 120))
    return norm(lp(tone, 1800))
def pop():
    t = tt(.14); return norm(np.sin(sweep(380 + 900 * np.exp(-t * 42))) * np.exp(-t * 32))
def squelch():
    """wet, crawling goo"""
    t = tt(.9); f = 70 + 40 * np.sin(2 * np.pi * 6 * t); saw = 2 * ((np.cumsum(f) / SR) % 1) - 1
    wet = bp(rng.standard_normal(len(t)), 300, 1800) * (0.5 + 0.5 * np.sin(2 * np.pi * 11 * t)) * .6
    return norm((bp(saw, 80, 500) + wet) * np.minimum(1, t / .08) * np.exp(-t * 2.2))
def stamp():
    t = tt(.5); return norm(np.sin(sweep(70 + 90 * np.exp(-t * 40))) * np.exp(-t * 9) + bp(rng.standard_normal(len(t)), 800, 3000) * np.exp(-t * 60) * .9)

# ------------------------------------------------------------------ canvas
vo, sr = sf.read(f"{AUDIO}/vo.wav", dtype="float64"); assert sr == SR
N = max(len(vo) + int(.25 * SR), int(END / FPS * SR) + 1)   # a video may run on after the last word (a loop shot)
voice = np.zeros((N, 2)); voice[:len(vo), 0] = vo; voice[:len(vo), 1] = vo
def laser(dur=1.0):
    """Heat vision: a short charge chirp, then a harsh buzzing beam with a hot sizzle that burns out"""
    t = tt(dur + .25); u = np.minimum(1, t / dur)
    chirp = np.sin(sweep(500 + 2600 * np.minimum(1, t / .07) ** 2)) * np.exp(-((t - .05) / .035) ** 2) * .5
    on = np.minimum(1, t / .05) * np.where(t < dur, 1, np.exp(-(t - dur) * 22))
    f0 = 118 - 14 * u
    saw = sum(2 * ((f0 * k * t) % 1) - 1 for k in (1, 1.007, 2.01)) / 3
    buzz = bp(saw, 300, 3800) * (.75 + .25 * np.sin(2 * np.pi * 43 * t))
    scream = np.sin(sweep(2350 - 500 * u + 60 * np.sin(2 * np.pi * 31 * t))) * (.5 + .5 * np.sin(2 * np.pi * 86 * t)) * .22
    sizzle = bp(rng.standard_normal(len(t)), 3500, 11000) * (.6 + .4 * (rng.random(len(t)) > .4)) * .2
    low = np.sin(sweep(58 + 0 * t)) * .5
    body = (buzz * .9 + scream + sizzle + low) * on
    return norm(chirp + body)
def clash():
    """Two heavy bodies meeting: a deep hit, a hard crack on top, a short metallic ring"""
    t = tt(1.3); sub = np.sin(sweep(34 + 90 * np.exp(-t * 16))) * np.exp(-t * 4.2)
    body = lp(rng.standard_normal(len(t)), 700) * np.exp(-t * 13) * .9
    crack = hp(rng.standard_normal(len(t)), 1800) * np.exp(-t * 60) * .7
    ring = sum(np.sin(2 * np.pi * f * t) for f in (523, 787, 1181, 1570)) * np.exp(-t * 9) * .06
    return norm(sub * 1.2 + body + crack + ring)
def burst():
    """A body blown apart: a flat crack, a spray of grit, a low push of air"""
    t = tt(.9); crack = hp(rng.standard_normal(len(t)), 1200) * np.exp(-t * 38) * .8
    grit = bp(rng.standard_normal(len(t)), 900, 6000) * (rng.random(len(t)) > .7) * np.exp(-t * 5) * .5
    push = np.sin(sweep(48 + 110 * np.exp(-t * 14))) * np.exp(-t * 6)
    return norm(crack + grit + push)
def shatter():
    """An energy shield breaking like glass: a hard crack, then a spray of bright shards ringing out"""
    t = tt(1.4); crack = hp(rng.standard_normal(len(t)), 2200) * np.exp(-t * 50) * .8
    thump = np.sin(sweep(55 + 120 * np.exp(-t * 25))) * np.exp(-t * 7) * .8
    shards = np.zeros(len(t))
    for k in range(26):
        t0 = .02 + .5 * rng.random() ** 1.6; f = 2400 + 4200 * rng.random(); q = np.clip(t - t0, 0, None)
        shards += np.sin(2 * np.pi * f * q) * np.exp(-q * (30 + 30 * rng.random())) * (t >= t0) * (.25 + .3 * rng.random())
    return norm(crack + thump + shards * .7)
def clang():
    """A heavy metal ring landing on stone: a thud, then an inharmonic ring that hangs"""
    t = tt(1.6); thud = np.sin(sweep(60 + 140 * np.exp(-t * 30))) * np.exp(-t * 10)
    ring = sum(np.sin(2 * np.pi * f * t) * a for f, a in ((392, .5), (1047, .35), (1712, .25), (2590, .12))) * np.exp(-t * 3.2)
    return norm(thud + ring * .8 + hp(rng.standard_normal(len(t)), 3000) * np.exp(-t * 70) * .4)
def place(bus, x, t, g=1.0, pan=0.0, width=0.5):
    y = stereo(x, pan, width) if x.ndim == 1 else x
    i = max(0, int(t * SR)); j = min(N, i + len(y))
    if j > i: bus[i:j] += y[:j - i] * g

# ------------------------------------------------------------------ effects (one sound per big story beat)
fx = np.zeros((N, 2))
def crinkle(dur=.45, paper=True):
    """a paper bag handled (or, with paper=False, cloth brushed): a cluster of small dry crackles"""
    t = tt(dur); out = np.zeros(len(t)); n = int(dur * (70 if paper else 30))
    for k in range(n):
        i = int(rng.random() * (len(t) - 400)); L = int(SR * (.004 + .01 * rng.random()))
        g = rng.standard_normal(L) * np.exp(-np.arange(L) / (L / 3)) * (.4 + .6 * rng.random())
        out[i:i + L] += g
    env = np.sin(np.pi * t / dur) ** .6
    body = bp(out, 1800, 6500) if paper else bp(out, 600, 2600)
    return norm(body * env) * (.8 if paper else .6)
def horn(n=1):
    """a car horn a few streets away: two flat tones, short, muffled by distance"""
    t = tt(.22 * n + .05); f = np.where((t % .22) < .16, 1.0, 0.0)
    x = (np.sign(np.sin(2 * np.pi * 415 * t)) + .8 * np.sign(np.sin(2 * np.pi * 523 * t))) * f
    return norm(lp(x, 1100, 2) * np.minimum(1, t / .01))
def car(dur=1.0):
    """a car going past close by: engine note dropping as it passes, tyres on the road (low, not airy)"""
    t = tt(dur); c = dur * .45; d = (t - c) / (dur * .22)
    f = 85 * (1 + .12 * np.tanh(-d * 1.6)); eng = np.sin(sweep(f)) + .5 * np.sin(sweep(2 * f)) + .25 * np.sin(sweep(3 * f))
    road = bp(rng.standard_normal(len(t)), 120, 700)
    env = 1 / (1 + d ** 2)
    return norm(lp(eng * .7 + road * 1.2, 900) * env)
def buzz(dur=2.0):
    """a machine running: a low mains hum with a soft fan, steady"""
    t = tt(dur); x = np.sin(2 * np.pi * 60 * t) + .35 * np.sin(2 * np.pi * 120 * t) + .2 * bp(rng.standard_normal(len(t)), 200, 900)
    env = np.minimum(1, np.minimum(t / .3, (dur - t) / .3)).clip(0)
    return norm(lp(x, 700) * env) * .8
LIB = dict(thunder=thunder, impact=impact, boom=boom, blast=blast, crackle=crackle, rip=rip, swell=swell, riser=riser, stamp=stamp,
           thwip=thwip, ping=ping, glitch=glitch, pop=pop, squelch=squelch, swish=swish, flutter=flutter, hum=hum, laser=laser, clash=clash, burst=burst, shatter=shatter, clang=clang, crinkle=crinkle, horn=horn, car=car, buzz=buzz)
# A recorded sound can stand in for a synthesized one: public/audio/<id>/<name>.wav (e.g. laser.wav). It is trimmed
# to its first loud moment, cut to the length asked for, and kept out of the per-video low-pass so it sounds as recorded.
def sample(name, dur=None, lpf=None):
    x, sr = sf.read(f"{AUDIO}/{name}.wav", dtype="float64"); assert sr == SR
    if x.ndim == 1: x = np.stack([x, x], 1)
    env = np.abs(x).max(1); on = int(np.argmax(env > .1 * env.max())); x = x[max(0, on - int(.01 * SR)):]
    if dur: x = x[:int((dur + .15) * SR)]
    n = len(x); fi = int(.008 * SR); fo = min(n, int(.15 * SR))
    x = x.copy(); x[:fi] *= np.linspace(0, 1, fi)[:, None]; x[n - fo:] *= np.linspace(1, 0, fo)[:, None]
    if lpf: x = lp(x, lpf)   # take the harsh top end off a recorded sound
    return x / np.abs(x).max()
late = []
for ev in PLAN["effects"]:   # (sound, frame, gain, pan[, {keyword arguments for the sound}])
    name, fr, g, pan = ev[:4]; kw = ev[4] if len(ev) > 4 else {}
    if os.path.exists(f"{AUDIO}/{name}.wav"): late.append((sample(name, kw.get("dur"), kw.get("lp")) * [np.sqrt(2) * np.cos((pan + 1) * np.pi / 4), np.sqrt(2) * np.sin((pan + 1) * np.pi / 4)], sec(fr), g)); continue  # (each on its own side: this was left out)
    place(fx, LIB[name](**kw), sec(fr), g, pan)
if PLAN.get("fx_lowpass"): fx = lp(fx, PLAN["fx_lowpass"])   # take the edge off every effect for this video
for x, t, g in late: place(fx, x, t, g)
# shared reverb so every effect sits in the same big stone space
ir_t = tt(1.6); ir = np.stack([rng.standard_normal(len(ir_t)), rng.standard_normal(len(ir_t))], 1) * np.exp(-ir_t * 3.2)[:, None]
ir = lp(hp(ir, 180), 5200); ir /= np.sqrt((ir ** 2).sum(0)).max()
wet = np.stack([fftconvolve(fx[:, c], ir[:, c])[:N] for c in range(2)], 1)
fx = fx + 0.22 * wet

# ------------------------------------------------------------------ ambience
amb = np.zeros((N, 2)); t_all = np.arange(N) / SR
wind = np.stack([bp(rng.standard_normal(N), 180, 900) for _ in range(2)], 1)
wind *= (0.55 + 0.45 * np.interp(t_all, np.linspace(0, t_all[-1], 14), rng.random(14)))[:, None]
if PLAN.get("wind"):   # where the story is outdoors: wind only there (a function of time, 0..1)
    wk = np.array([PLAN["wind"](x) for x in np.arange(0, t_all[-1] + .1, .1)])
    wind *= lp(np.interp(t_all, np.arange(len(wk)) * .1, wk), 4, 1)[:, None]
amb += norm(wind) * .5
if PLAN.get("fire", True):
    fire = np.zeros(N); idx = rng.integers(0, N, int(t_all[-1] * 26)); fire[idx] = rng.uniform(.3, 1, len(idx))
    amb += stereo(norm(bp(fire, 1500, 6000)), 0.0, 1.0)[:N] * .25
# recorded beds under parts of the story (rain, a party): public/audio/<id>/<name>.wav, looped to length, faded,
# each at its own level against the voice: (name, from frame, to frame, dB against the voice, fade seconds)
beds = np.zeros((N, 2))
for name, a, b, db_, fade in PLAN.get("beds", []):
    x, sr = sf.read(f"{AUDIO}/{name}.wav", dtype="float64"); assert sr == SR
    if x.ndim == 1: x = np.stack([x, x], 1)
    n = int(sec(b - a) * SR); y = np.concatenate([x] * int(np.ceil(n / len(x))))[:n].copy()
    f = min(int(fade * SR), n // 2); y[:f] *= np.linspace(0, 1, f)[:, None]; y[n - f:] *= np.linspace(1, 0, f)[:, None]
    y *= 10 ** (db_ / 20) / (np.sqrt(np.mean(x ** 2)) + 1e-12)
    place(beds, y, sec(a))
for a, b in PLAN.get("growls", []):   # a creature's growl while it is on screen
    place(amb, growl(max(.5, sec(b - a))), sec(a), 1.3, 0.0, 1.0)

# ------------------------------------------------------------------ music: D minor, 112 bpm, sections follow the story
BPM = PLAN.get("bpm", 112); beat = 60 / BPM; e8 = beat / 2
music = np.zeros((N, 2))
hz = lambda n: 440 * 2 ** ((n - 69) / 12)
def pluck(n, dur=.26, bright=1400):
    if PLAN.get("pluck"):  # a recorded note (file, the note it plays) instead of the synth one
        x, root = PLAN["pluck"]; x = sample(x).mean(1); r = hz(n) / hz(root)
        return lp(np.interp(np.arange(0, len(x), r), np.arange(len(x)), x), 2600)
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
section = PLAN["section"]   # t (seconds) -> (pulse level, drum mode, tick level)
PATTERN = PLAN.get("pattern") or [38, 38, 41, 38, 38, 38, 36, 38, 38, 38, 41, 43, 41, 38, 36, 33]   # D2-based ostinato
k = 0; t = 0.0
while t < t_all[-1]:
    lvl, drums, tk = section(t)
    if lvl > 0: place(music, pluck(PATTERN[k % len(PATTERN)], bright=900 + 900 * lvl), t, .5 * lvl, -.15, .3)
    if lvl > 0 and k % 2 == 0: place(music, pluck(PATTERN[k % len(PATTERN)] - 12, .32, 500), t, .55 * lvl, 0.0, 0.0)
    if tk > 0: place(music, tick(), t, .12 * tk, .4 if k % 2 else -.4, 0.0)
    if drums == "drive":
        if k % 8 in (0, 3, 6): place(music, taiko(True), t, .5, 0.0, .2)
        if k % 8 in (2, 5, 7): place(music, taiko(False), t, .28, .3 if k % 2 else -.3, .2)
    elif drums == "slow" and k % 8 == 0: place(music, taiko(True), t, .6, 0.0, .3)
    elif drums == "heart" and k % 4 == 0: place(music, heart(), t, .7, 0.0, 0.0)
    t += e8; k += 1
for notes, start, dur, cutoff, rise, gain in PLAN.get("pads", []):   # held chords under parts of the story
    place(music, pad(notes, dur, cutoff, rise), start, gain, 0.0, 1.0)
# low drone throughout
drone = sum(np.sin(2 * np.pi * f * t_all + i) for i, f in enumerate((36.7, 73.4, 55.0)))
music += (lp(drone, 300) * (0.6 + 0.4 * np.interp(t_all, np.linspace(0, t_all[-1], 12), rng.random(12))) * np.minimum(1, t_all / .4))[:, None] * PLAN.get("drone", .06)
# a recorded track instead of the notes above, cut to the story: PLAN["score"] = (file in public/audio/<id>/, [(a moment of the
# film, the moment of the track that falls on it, from, to (film seconds), [(film seconds, dB), ...], fade in, fade out), ...]),
# or a list of such pairs when the story needs more than one track; PLAN["score_af"] = an ffmpeg filter for it
if PLAN.get("score"): music = np.zeros((N, 2))
for f_, parts in [PLAN["score"]] if isinstance(PLAN.get("score"), tuple) else PLAN.get("score") or []:
    trk = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", f"{AUDIO}/{f_}", "-af", PLAN.get("score_af", "anull"), "-ar", str(SR), "-ac", "2", "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).astype(float)
    for film, track, a, b, env, fi, fo in parts:
        i = int((a + track - film) * SR); y = trk[i:i + int((b - a) * SR)].copy(); assert i >= 0 and len(y), (film, track)
        u = a + np.arange(len(y)) / SR
        y *= (10 ** (np.interp(u, *zip(*env)) / 20) * np.clip((u - a) / fi, 0, 1) * np.clip((b - u) / fo, 0, 1))[:, None]
        place(music, y, a)
music = music + 0.12 * np.stack([fftconvolve(music[:, c], ir[:, c])[:N] for c in range(2)], 1)

# ------------------------------------------------------------------ levels: everything relative to the voice; duck under speech
vm = np.abs(voice).mean(1); e = lp(vm, 6, 1)
if vm.any():
    gate = e > np.percentile(e[e > 0], 40) * .5
    vref = np.sqrt(np.mean(voice[gate] ** 2)); vpk = np.abs(voice).max()
    speech = np.clip(lp(np.clip(e / np.percentile(e[gate], 50), 0, 1), 3, 1), 0, 1)
else:  # a preview made before the recording has come (scripts/plan_vo.py writes a silent voice): the levels of a usual one, nobody to make room for, and the music 8 dB up so it can be judged
    gate, vref, vpk, speech = np.ones(N, bool), .064, .64, np.zeros(N); PLAN["music_db"] = PLAN.get("music_db", -15) + 8
def level(x, db): return x if not x.any() else x * vref * 10 ** (db / 20) / (np.sqrt(np.mean(x[np.abs(x).mean(1) > 1e-6] ** 2)) + 1e-12)
music = level(music, PLAN.get("music_db", -15)) * (1 - PLAN.get("music_duck", .45) * speech)[:, None]  # (0: one steady level, for a voice that never stops: ducked by a lively one it swells and sinks with every word)
amb = level(amb, -27) * (1 - .3 * speech)[:, None]
beds = beds * vref * (1 - .35 * speech)[:, None]
fx *= PLAN.get("fx_peak", .7) * vpk / (np.abs(fx).max() + 1e-9); fx *= (1 - PLAN.get("fx_duck", .2) * speech)[:, None]
mix = voice + music + fx + amb + beds
if os.environ.get("STEMS"):  # the parts on their own, to see what covers what
    for n_, x_ in (("voice", voice), ("music", music), ("fx", fx)): sf.write(f"{os.environ['STEMS']}/{n_}.wav", x_.astype(np.float32), SR, subtype="FLOAT")
end = int(sec(END) * SR); mix = mix[:end]; mix[-int(.04 * SR):] *= np.linspace(1, 0, int(.04 * SR))[:, None]
sf.write(f"{AUDIO}/mix_raw.wav", mix.astype(np.float32), SR)
r = subprocess.run(["ffmpeg", "-hide_banner", "-i", f"{AUDIO}/mix_raw.wav", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"], capture_output=True, text=True)
I = float(json.loads(re.findall(r"\{[^{}]*\"input_i\"[^{}]*\}", r.stderr)[-1])["input_i"])
# (the limiter works on four times the samples: a peak BETWEEN two samples came out over full scale)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{AUDIO}/mix_raw.wav", "-af", f"volume={-14 - I:.2f}dB,aresample=192000,alimiter=limit=0.84:level=false", "-ar", str(SR), f"{AUDIO}/mix.wav"], check=True)
os.remove(f"{AUDIO}/mix_raw.wav")
db = lambda x: 20 * np.log10(np.sqrt(np.mean(x[gate[:len(x)]] ** 2)) + 1e-12)
print(f"mix.wav: {len(mix) / SR:.2f}s, input {I:.1f} LUFS -> -14 | during speech vs voice: music {db(music) - db(voice):+.1f} dB, ambience {db(amb) - db(voice):+.1f} dB, fx peak {20 * np.log10(np.abs(fx).max() / vpk):+.1f} dB")
