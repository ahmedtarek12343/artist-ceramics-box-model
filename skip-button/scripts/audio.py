# Builds the soundtrack for The Skip Button: narration + a synthesized score + sound effects (SFX Kit, CC0)
# usage (from the project folder): python scripts/audio.py   -> public/mix.wav
# Needs scripts/events.json (node scripts/events.mjs) so every cue follows the picture.
import json
import numpy as np, soundfile as sf
SR = 44100
vo, _ = sf.read('public/voiceover.wav'); vo = vo.astype(np.float32)
assert _ == SR and vo.ndim == 1
E = json.load(open('scripts/events.json')); C, EV, DUR = E['C'], E['EV'], E['END']
S = ST = {s['id']: s for s in json.load(open('src/sentence_times.json'))['sentences']}
def wt(i, w): return [x['t'] for x in ST[i]['words'] if x['w'].lower().startswith(w)][0]
N = int(DUR * SR)
music = np.zeros(N + SR * 6, np.float32); sfx = np.zeros(N + SR * 6, np.float32)
rs = np.random.RandomState(4)
def add(buf, t0, sig, gain=1.0):
    i = int(t0 * SR)
    if i < 0: sig = sig[-i:]; i = 0
    j = min(len(buf), i + len(sig)); buf[i:j] += sig[:j - i] * gain
def tt(d): return np.arange(int(d * SR)) / SR
def midi(n): return 440.0 * 2 ** ((n - 69) / 12)
def sweep(f0, f1, dur, vel=1.0, shape='sine', decay=None):
    t = tt(dur); f = f0 * (f1 / f0) ** (t / dur)
    ph = 2 * np.pi * np.cumsum(f) / SR
    w = np.sin(ph) if shape == 'sine' else (2 * ((ph / (2 * np.pi)) % 1) - 1)
    env = np.exp(-t / (decay or dur * 0.5)) * np.minimum(1, t / 0.003) * np.minimum(1, (dur - t) / 0.01)
    return (w * env * vel).astype(np.float32)
def noise(dur, lo, hi, vel=1.0, env=None):
    n = int(dur * SR); x = rs.randn(n)
    X = np.fft.rfft(x); fr = np.fft.rfftfreq(n, 1 / SR)
    X[(fr < lo) | (fr > hi)] = 0
    y = np.fft.irfft(X, n); y /= (np.max(np.abs(y)) + 1e-9)
    t = tt(dur)[:n]
    e = env(t / dur) if env else np.exp(-t / (dur * 0.3))
    return (y * e * vel).astype(np.float32)

# ---------------- instruments ----------------
def pluck(n, dur=0.22, vel=1.0, bright=1.0):          # pizzicato / toy synth pluck
    f = midi(n); t = tt(dur); out = np.zeros_like(t)
    for h in range(1, 9):
        if f * h > 9000: break
        out += (bright ** (h - 1)) / h * np.sin(2 * np.pi * f * h * t) * np.exp(-t * (9 + 5 * h))
    return (out * np.minimum(1, t / 0.002) * np.minimum(1, (dur - t) / 0.01) * vel * 0.34).astype(np.float32)
def lead(n, dur=0.2, vel=1.0, det=0.0):                # square-ish lead with a little vibrato
    f = midi(n) * (1 + det); t = tt(dur); ph = 2 * np.pi * f * t + 0.012 * f / 6 * np.sin(2 * np.pi * 6 * t)
    out = np.sin(ph) + 0.33 * np.sin(3 * ph) + 0.2 * np.sin(5 * ph) + 0.1 * np.sin(7 * ph)
    env = np.minimum(1, t / 0.004) * np.exp(-t * 4.5) * np.minimum(1, (dur - t) / 0.015)
    return (out * env * vel * 0.13).astype(np.float32)
def bass(n, dur=0.2, vel=1.0):
    f = midi(n); t = tt(dur)
    out = np.tanh(2.2 * (np.sin(2 * np.pi * f * t) + 0.4 * np.sin(4 * np.pi * f * t)))
    return (out * np.minimum(1, t / 0.004) * np.exp(-t * 6) * np.minimum(1, (dur - t) / 0.02) * vel * 0.3).astype(np.float32)
def kick(vel=1.0): return sweep(160, 44, 0.2, 0.9 * vel, decay=0.075)
def snare(vel=1.0): return noise(0.13, 900, 7000, 0.4 * vel) + np.pad(sweep(240, 170, 0.08, 0.3 * vel, decay=0.03), (0, int(0.13 * SR) - int(0.08 * SR)))
def hat(vel=1.0): return noise(0.035, 6500, 13000, 0.16 * vel)
def pad(notes, dur, vel=1.0):
    t = tt(dur); out = np.zeros_like(t)
    for n in notes:
        f = midi(n); out += np.sin(2 * np.pi * f * t + 0.3 * np.sin(2 * np.pi * 0.21 * t)) + 0.3 * np.sin(4 * np.pi * f * t)
    env = np.minimum(1, t / (dur * 0.3)) * np.minimum(1, (dur - t) / (dur * 0.35))
    return (out * env * vel * 0.03).astype(np.float32)
def cluck(t0, pitch=1.0, vel=1.0):
    a = sweep(560 * pitch, 980 * pitch, 0.045, 0.5, 'saw', decay=0.05); b = sweep(980 * pitch, 620 * pitch, 0.07, 0.5, 'saw', decay=0.04)
    add(sfx, t0, np.concatenate([a, b]) * vel * 0.5); add(sfx, t0, noise(0.1, 1200, 4200, 0.12 * vel))
def quack(t0, pitch=1.0, vel=1.0, dur=0.17):
    t = tt(dur); f = 330 * pitch * (1 - 0.22 * t / dur); ph = 2 * np.pi * np.cumsum(f) / SR; out = np.zeros_like(t)
    for h in range(1, 14):
        fr = 330 * pitch * h; g = np.exp(-((fr - 1250) / 520) ** 2) + 0.25 * np.exp(-((fr - 2700) / 600) ** 2) + 0.08
        out += g * np.sin(h * ph)
    env = np.minimum(1, t / 0.012) * np.minimum(1, (dur - t) / 0.04)
    add(sfx, t0, (out * env * vel * 0.2).astype(np.float32))
def heart(t0, vel=1.0):
    add(sfx, t0, sweep(72, 40, 0.16, 1.5 * vel, decay=0.06)); add(sfx, t0 + 0.17, sweep(60, 36, 0.16, 1.1 * vel, decay=0.06))

# ---------------- score ----------------
S16 = 0.1
def melody(t0, t1, notes, step=0.2, vel=1.0, inst='pluck', octv=0):
    t = t0; i = 0
    while t < t1 - 0.02:
        n = notes[i % len(notes)]
        if n is not None:
            n += 12 * octv
            if inst == 'pluck': add(music, t, pluck(n, step * 2.2, vel))
            elif inst == 'lead': add(music, t, lead(n, step * 1.8, vel))
            elif inst == 'box': add(music, t, pluck(n, 0.9, vel * 0.6, 0.45))
        t += step; i += 1
def beat(t0, t1, step=0.2, vel=1.0, half=False, hats=True):
    t = t0; i = 0
    while t < t1 - 0.02:
        if half:
            if i % 4 == 0: add(music, t, kick(1.2 * vel))
            if i % 4 == 2: add(music, t, snare(0.9 * vel))
        else:
            if i % 2 == 0: add(music, t, kick(0.8 * vel))
            if i % 4 == 2: add(music, t, snare(0.7 * vel))
        if hats: add(music, t, hat(0.7 * vel))
        t += step; i += 1
def basses(t0, t1, roots, step=0.4, vel=1.0):
    t = t0; i = 0
    while t < t1 - 0.02: add(music, t, bass(36 + roots[i % len(roots)], step * 0.9, vel)); t += step; i += 1
def chirp(t0, up=True, vel=1.0, n=5):           # tape speeding up (or rewinding): quick saw sweeps
    for k in range(n):
        a, b = (300 + 140 * k, 1400 + 400 * k) if up else (1600 - 160 * k, 260)
        add(sfx, t0 + k * 0.07, sweep(a, b, 0.09, 0.22 * vel, 'saw', decay=0.05))
def trombone(t0, notes, step=0.42, vel=1.0):     # the sad "wah wah wah waaah"
    for k, n in enumerate(notes):
        d = step * (2.4 if k == len(notes) - 1 else 0.95); t = tt(d); f = midi(n) * (1 - 0.03 * (t / d)) * (1 + 0.012 * np.sin(2 * np.pi * 5.5 * t) * (t / d))
        ph = 2 * np.pi * np.cumsum(f) / SR; w = np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.3 * np.sin(3 * ph) + 0.18 * np.sin(4 * ph)
        env = np.minimum(1, t / 0.04) * np.minimum(1, (d - t) / 0.08) * (0.7 + 0.3 * np.sin(np.pi * np.minimum(1, t / 0.25)))
        add(music, t0 + k * step, (w * env * 0.11 * vel).astype(np.float32))
def bark(t0, vel=1.0, old=False):
    a = sweep(520 if not old else 360, 300 if not old else 200, 0.11, 0.5 * vel, 'saw', decay=0.05); add(sfx, t0, a + noise(0.11, 400, 2500, 0.15 * vel)[:len(a)])
C_ = C
TUNE = [72, 76, 79, 76, 77, 74, 71, 74, 72, 76, 79, 84, 83, 79, 74, None]
# 0 - montage: bouncy and goofy; every skip jumps the tune up a step
segs = [(0.0, EV['P0'], 0), (EV['P0'], EV['SK1'], 2), (EV['SK1'], EV['SK2'], 4), (EV['SK2'], EV['SK3'], 5), (EV['SK3'], EV['M0'], 7)]
for a, b, tr in segs:
    melody(a, b, [n + tr if n else None for n in TUNE], 0.2, 0.85); basses(a, b, [x + tr for x in [0, 0, 7, 7, 5, 5, 7, 7]], 0.4, 0.9); beat(a, b, 0.2, 0.7)
# montage: double speed, climbing
for k in range(4):
    a = EV['M0'] + k * (EV['M1'] - EV['M0']) / 4; b = EV['M0'] + (k + 1) * (EV['M1'] - EV['M0']) / 4
    melody(a, b, [n + 7 + k * 2 if n else None for n in TUNE], 0.1, 0.8); basses(a, b, [7 + k * 2, 7 + k * 2, 14 + k * 2, 14 + k * 2], 0.2, 0.9); beat(a, b, 0.1, 0.75)
# mirror -> Leo: an old, slow, wobbly waltz (A minor)
OLD = [69, None, 72, 76, None, 74, 72, None, 71, 69, None, None]
melody(C_['mirror'] + 0.1, C_['good'], OLD, 0.3, 0.7, 'lead', -1); basses(C_['mirror'], C_['good'], [9, 4, 4, 9, 4, 4, 5, 0, 0, 4, 11, 11], 0.3, 0.7)
add(music, C_['beard'], pad([45, 52, 57, 60], C_['good'] - C_['beard'], 2.0))
# the good parts are gone: a sad music box
add(music, C_['good'], pad([41, 48, 53, 56], C_['rew'] - C_['good'] + 0.3, 2.6))
melody(C_['good'] + 0.2, C_['rew'], [77, None, 75, None, 72, None, 68, None, 70, None, None, None], 0.25, 0.8, 'box')
# one rewind left: hope
add(music, C_['rew'], pad([48, 55, 60, 64], C_['back'] - C_['rew'] + 0.2, 2.0)); melody(C_['rew'] + 0.3, C_['back'], [72, 76, 79, 84], 0.3, 0.6, 'box')
# rewind: the tune, backwards and fast
melody(C_['back'], C_['did'], [n + 7 if n else None for n in TUNE[::-1]], 0.08, 0.7)
# back to being a kid: warm, happy (F major), all the way to the end
WARM = [77, 81, 84, 81, 82, 79, 76, 79, 77, 81, 84, 89, 88, 84, 79, None]
melody(C_['did'], C_['dog'], WARM, 0.2, 0.75); basses(C_['did'], C_['dog'], [5, 5, 0, 0, 10, 10, 0, 0], 0.4, 0.85); beat(C_['did'], C_['dog'], 0.2, 0.6)
add(music, C_['lesson'], pad([53, 60, 65, 69, 72], C_['throw'] - C_['lesson'] + 0.3, 2.4))
for n in [53, 60, 65, 69, 72, 77]: add(music, EV['LAUGH'], pluck(n, 1.4, 0.8, 0.9))
# the dog: sneaky, then the poof, then the sad trombone
melody(C_['dog'], EV['DP'], [65, None, 68, None, 65, None, 68, None], 0.15, 0.7, 'pluck', -1)
trombone(C_['gpa'] + 0.15, [67, 66, 65, 64], 0.42, 1.0)
add(music, C_['gpa'], pad([48, 52, 55, 60], DUR - C_['gpa'] + 0.4, 1.6))

# ---------------- sound effects ----------------
KIT = '/tmp/claude-0/-home-user-artist-ceramics-box-model/1825ccc6-9ca7-5777-938a-6e3292914ff7/scratchpad/sfxkit'
import os
META = json.load(open(f'{KIT}/meta.json')) if os.path.exists(KIT) else json.load(open('assets/sfx/meta.json'))
kit = np.zeros((N + SR * 6, 2), np.float32)
vo_env = np.zeros(N + SR * 6, np.float32); vo_env[:len(vo)] = np.abs(vo)
_w = int(0.06 * SR); vo_env = np.convolve(vo_env, np.ones(_w) / _w, 'same')
_cache = {}; USED = set()
def load(name):
    if name not in _cache:
        f = f'assets/sfx/{name}.flac'
        a, sr = sf.read(f if os.path.exists(f) else f'{KIT}/sounds/{name}.wav', dtype='float32')
        if a.ndim == 1: a = np.stack([a, a], 1)
        n = int(len(a) * SR / sr); x = np.linspace(0, len(a) - 1, n)
        _cache[name] = np.stack([np.interp(x, np.arange(len(a)), a[:, c]) for c in (0, 1)], 1).astype(np.float32)
    return _cache[name]
def cue(t, name, db=0.0, duck=True, rate=1.0):
    USED.add(name); m = META[name]; a = load(name)
    if rate != 1.0: x = np.arange(0, len(a) - 1, rate); a = np.stack([np.interp(x, np.arange(len(a)), a[:, c]) for c in (0, 1)], 1).astype(np.float32)
    t0 = t - m['sync'] / rate; i = int(round(t0 * SR))
    if i < 0: a = a[-i:]; i = 0
    if duck and vo_env[int(t * SR):int((t + min(0.35, m['dur'])) * SR) + 1].mean() > 0.02: db += m['uv']
    j = min(len(kit), i + len(a)); kit[i:j] += a[:j - i] * 10 ** (db / 20)
def steps(t0, t1, every, name, db, rate=1.0):
    t = t0
    while t < t1: cue(t, name, db, rate=rate); t += every
rc = np.random.RandomState(9)
def clucks(a, b, n, vel=0.5):
    for t0 in np.sort(rc.uniform(a, b, n)): cluck(t0, rc.uniform(0.8, 1.35), vel * rc.uniform(0.6, 1.0))
E_ = EV
def press(t, db=-2): cue(t, 'click-button-firm', db, duck=False)
def ff(t, big=False):
    press(t); cue(t + 0.03, 'zip-in-medium', -2); chirp(t + 0.04, True, 0.7, 6 if big else 4); cue(t + 0.05, 'time-clock-fast', -9)
cue(0.02, 'whoosh-medium-medium', -6); cue(0.1, 'shimmer-medium-bright', -6)
ff(E_['P0'], True); cue(E_['P0'] + 0.05, 'whoosh-slow-hard', -4); cue(E_['P0'] + 0.85, 'impact-deep-soft', -6)
cue(wt('hw', 'homework') + 0.1, 'notification-failure-wobble', -2)
ff(E_['SK1']); cue(E_['SK1'] + 0.05, 'foley-paper-slide', 0); cue(E_['SK1'] + 0.1, 'whoosh-fast-soft', -3); cue(E_['SK1'] + 0.4, 'notification-success-chime', -3)
steps(S['line']['start'] - 0.1, E_['SK2'] - 0.1, 0.5, 'time-clock', -8)
ff(E_['SK2']); cue(E_['SK2'] + 0.1, 'whoosh-fast-medium', -3); cue(E_['SK2'] + 0.35, 'pop-medium-in', -6)
cue(wt('broc', 'broccoli') + 0.05, 'notification-failure-deflate', -2)
ff(E_['SK3']); cue(E_['SK3'] + 0.12, 'pop-large-out', -3); cue(E_['SK3'] + 0.35, 'notification-success-bubble', -2)
cue(E_['M0'], 'riser-4s-soft', -8, duck=False)
for k in range(5): press(E_['MW%d' % k] - 0.02, -6); cue(E_['MW%d' % k], 'appear-flip-quick', -2)
steps(E_['M0'] + 0.1, E_['M1'] - 0.1, 0.32, 'whoosh-fast-soft', -12)
cue(E_['M1'] - 0.4, 'transform-stretch', -9)
steps(C['mirror'] + 0.1, C['beard'] - 0.1, 0.42, 'impact-light-soft', -8)
cue(E_['BEARD'], 'cinematic-drum-big', -3); cue(E_['BEARD'] + 0.02, 'notification-failure-fall', -3)
cue(C['knees'] + 0.1, 'move-zoom-out', -2); cue(wt('knees', 'knees') + 0.1, 'tone-ding-low', -4)
steps(C['leo'] + 0.1, C['good'] - 0.2, 0.45, 'impact-light-soft', -9); cue(wt('leo', 'grown') - 0.05, 'swish-hard', -6); cue(wt('leo', 'tie') + 0.05, 'pop-small-bubble', -4)
add(sfx, C['good'], noise(C['rew'] - C['good'], 200, 1800, 0.2, env=lambda u: np.minimum(1, u * 5) * np.minimum(1, (1 - u) * 5)))   # lonely wind
cue(wt('rew', 'rewind') - 0.05, 'notification-attention-clear', -2); cue(wt('rew', 'left') + 0.1, 'shimmer-short-bright', -4)
press(E_['RP'] + 0.02); cue(E_['RP'] + 0.04, 'reverse-whoosh-long-strong', -2); chirp(E_['RP'] + 0.06, False, 1.0, 8); cue(E_['RP'] + 0.3, 'transform-shrink', -2)
steps(E_['RP'] + 0.1, E_['R1'] - 0.1, 0.3, 'reverse-whoosh-short-strong', -12)
steps(C['did'] + 0.1, E_['ATE'] - 0.15, 0.16, 'writing-pencil-tick', -4)
for k in range(3): cue(E_['ATE'] + 0.32 + k * 0.14, 'impact-light-firm', -4, rate=1.3)
cue(E_['DROP'], 'sting-playful-short', -4); for_ = [cue(E_['DROP'] + 0.36 + k * 0.13, 'impact-light-soft', -2, rate=1.4) for k in range(3)]
cue(E_['LAUGH'] - 0.1, 'celebration-popper', -10); cue(C['lesson'] + 0.1, 'shimmer-long-soft', -4)
cue(E_['THROW'], 'whoosh-medium-medium', -2); cue(E_['THROW'] + 0.9, 'impact-light-firm', -2); cue(E_['THROW'] + 0.95, 'move-bounce', -8)
steps(C['dog'] + 0.05, E_['DP'] - 0.55, 0.13, 'impact-light-soft', -14); bark(E_['DP'] - 0.5, 0.8)
ff(E_['DP'], True); cue(E_['DP'] + 0.12, 'appear-poof', 0); cue(E_['DP'] + 0.14, 'transform-morph', -3)
bark(C['gpa'] + 2.0, 0.7, old=True)
# ---------------- reverb + mix ----------------
def reverb(x, secs=2.0, wet=0.3):
    n = int(secs * SR); t = np.arange(n) / SR
    ir = np.random.RandomState(1).randn(n) * np.exp(-t / (secs * 0.22)); ir[:int(0.012 * SR)] = 0
    L = len(x) + n; X = np.fft.rfft(x, L) * np.fft.rfft(ir, L)
    y = np.fft.irfft(X, L)[:len(x)]; y /= (np.max(np.abs(y)) + 1e-9)
    return x + wet * y * np.max(np.abs(x))
music = reverb(music, 1.0, 0.14); sfx = reverb(sfx, 0.9, 0.12)
music /= np.max(np.abs(music))
# narration sits at about -16 LUFS; kit sounds stay at their own level
VO_GAIN = 10 ** (2.8 / 20)
v = np.zeros(len(music), np.float32); v[:len(vo)] = np.abs(vo)
w = int(0.2 * SR); env = np.convolve(v, np.ones(w) / w, 'same'); env = np.clip(env / 0.05, 0, 1)
duck = 1 - 0.5 * env
mono = np.zeros(len(music), np.float32)
mono[:len(vo)] += vo * VO_GAIN
mono += music * 0.34 * duck + sfx * 0.5
L = min(len(mono), len(kit))
mix = kit[:L] * 1.0 + mono[:L, None]
mix = mix[:N]
# loop-friendly tail: a very short fade so the last note runs into the first
fade = int(0.6 * SR); mix[-fade:] *= np.linspace(1, 0, fade)[:, None]
mix = np.tanh(mix * 0.8) / np.tanh(0.8) * 0.8
mix = mix / np.max(np.abs(mix)) * 0.94
sf.write('public/mix.wav', mix, SR)
sf.write('out/stem_sfx.wav', kit[:N] + (sfx[:N] * 0.5)[:, None], SR); sf.write('out/stem_music.wav', music[:N] * 0.36, SR)
json.dump(sorted(USED), open('out/sfx_used.json', 'w'))
print('mix', len(mix) / SR, 'peak', float(np.max(np.abs(mix))), 'sounds', len(USED))
