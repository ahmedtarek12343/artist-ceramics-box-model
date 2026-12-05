# Builds the soundtrack for The Smallest Player: narration + a synthesized score + sound effects (SFX Kit, CC0)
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
# 0 - 9.5: bouncy, playful (C major)
TUNE = [72, 76, 79, 76, 77, 74, 71, 74, 72, 76, 79, 84, 83, 79, 74, None]
melody(0.0, C['max'], TUNE, 0.2, 0.9); basses(0.0, C['max'], [0, 0, 7, 7, 5, 5, 7, 7], 0.4, 0.9); beat(0.0, C['max'], 0.2, 0.7)
# 9.5 - 15.5: Max, big and proud: half-time, low lead
add(music, C['max'], pad([36, 43, 48, 52, 55], C['update'] - C['max'], 3.0))
melody(C['max'] + 0.05, C['update'] - 0.1, [60, None, 67, None, 72, 71, 67, None], 0.25, 1.1, 'lead', -1); basses(C['max'], C['update'], [0, 0, 5, 7], 0.5, 1.3); beat(C['max'], C['update'], 0.25, 1.0, half=True)
# 15.5 - 20.7: the update: minor, ticking
add(music, C['update'], pad([45, 52, 57, 60], C['shrink'] - C['update'], 2.4))
basses(C['update'] + 0.3, C['shrink'], [9, 9, 9, 8], 0.2, 1.0)
t = C['update'] + 0.3
while t < C['shrink']: add(music, t, hat(0.9)); add(music, t + 0.1, hat(0.4)); t += 0.2
melody(EV['POOF0'], EV['POOF1'], [81, 80, 79, 78, 77, 76, 75, 74], 0.2, 0.7, 'pluck')
# 20.7 - 23.2: shrinking and falling: a sliding-down tune, then nothing but wind
for k, n in enumerate([84, 83, 82, 81, 80, 79, 78, 77]): add(music, EV['SH0'] + k * 0.06, lead(n, 0.12, 0.9))
melody(EV['FALL'], EV['LAND'] - 0.1, [79, 78, 77, 76, 75, 74, 73, 72, 71, 70, 69, 68, 67], 0.12, 0.8, 'lead')
add(sfx, EV['FALL'], noise(EV['LAND'] - EV['FALL'], 300, 3000, 0.25, env=lambda u: np.minimum(1, u * 4) * (1 - u) ** 0.3))
# 23.4 - 28.6: small and sheepish
SMALL = [76, None, 74, 72, 74, None, 71, None, 72, None, 69, 71, 72, None, None, None]
melody(EV['LAND'] + 0.3, C['grow'], SMALL, 0.2, 0.75); basses(EV['LAND'] + 0.3, C['grow'], [9, 9, 5, 5, 0, 0, 7, 7], 0.4, 0.7)
# 28.6: one block! big, bright, warm to the end
for n in [48, 55, 60, 64, 67, 72, 76]: add(music, EV['GROW2'], pluck(n, 1.6, 1.0, 0.9))
add(music, EV['GROW2'], pad([48, 55, 60, 64, 67], C['view'] - EV['GROW2'] + 0.4, 2.2))
melody(EV['GROW2'] + 0.2, C['view'], TUNE, 0.2, 0.8); beat(EV['GROW2'] + 0.2, C['view'], 0.2, 0.55); basses(EV['GROW2'] + 0.2, C['view'], [0, 0, 7, 7, 5, 5, 7, 7], 0.4, 0.8)
add(music, C['view'], pad([41, 48, 53, 57, 60, 64], DUR - C['view'] + 0.5, 2.6))
melody(C['view'] + 0.1, DUR, [84, 79, 76, 79, 84, 79, 77, 81, 84, 81, 79, 76], 0.25, 0.8, 'box')
for n in [41, 53, 60, 64, 69]: add(music, wt('view', 'best'), pluck(n, 2.2, 0.9, 0.6))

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
cue(0.02, 'whoosh-medium-medium', -4)
cue(E_['GROW1'] - 0.32, 'click-clap-firm', 0); cue(E_['GROW1'], 'pop-large-in', 0); cue(E_['GROW1'], 'transform-grow', -2); cue(E_['GROW1'] + 0.05, 'notification-success-bubble', -2)
cue(C['hookB'], 'whoosh-slow-medium', -4); cue(C['hookB'] + 0.6, 'impact-deep-soft', -6)
cue(C['zero'], 'reverse-whoosh-short-strong', -6); cue(wt('zero', 'zero') + 0.05, 'notification-failure-wobble', 0)
cue(wt('tall', 'this') - 0.02, 'move-zoom-out', 0); cue(wt('tall', 'tall') + 0.05, 'tone-ding-high', -8)
cue(E_['SQUASH'] - 0.9, 'impact-heavy-soft', -6); cue(E_['SQUASH'] - 0.45, 'impact-heavy-soft', -3)
cue(E_['SQUASH'], 'impact-heavy-hard', 1, duck=False); cue(E_['SQUASH'] + 0.02, 'transform-deflate', -2, rate=1.6); cue(E_['SQUASH'] + 0.38, 'pop-small-in', 0); cue(E_['SQUASH'] + 0.4, 'move-spring', -6)
clucks(C['chick'], C['max'], 9, 0.7); cue(E_['PECK'], 'impact-light-hard', 2); cue(E_['PECK'] + 0.02, 'move-spring', -3)
steps(C['chick'] + 0.15, C['max'], 0.11, 'impact-light-soft', -10)
cue(C['max'], 'cinematic-drum-big', -2); cue(C['max'], 'bass-808-short', -4); cue(C['max'] + 0.8, 'riser-1s-soft', -7)
cue(C['most'], 'celebration-applause-small', -3); cue(C['most'] + 0.05, 'impact-deep-firm', -5)
cue(C['cloud'], 'shimmer-long-soft', -2); cue(C['cloud'] + 0.1, 'whoosh-slow-soft', -4)
cue(C['update'] + 0.05, 'digital-power-down', -2); cue(C['update'] + 0.38, 'notification-alert-clear', 0); cue(E_['BAR0'], 'data-progress-long', -1, rate=1.97 / (E_['BAR1'] - E_['BAR0'])); cue(E_['BAR0'] + 0.3, 'digital-process-clear', -6)
for i in range(18):
    tp = E_['POOF0'] + (i / 17) * (E_['POOF1'] - E_['POOF0'] - 0.1); cue(tp, 'pop-small-out' if i % 2 else 'pop-medium-out', -3)
cue(E_['POOF0'], 'digital-glitch-subtle', -3); cue(E_['POOF1'] + 0.05, 'notification-failure-low', 0)
cue(E_['SH0'], 'transform-shrink', 2); cue(E_['SH0'] + 0.05, 'transform-deflate', 0)
cue(E_['FALL'], 'faller-2s-strong', -2, rate=1.6); cue(E_['FALL'], 'whoosh-fast-hard', -4)
cue(E_['LAND'], 'impact-medium-hard', 1, duck=False); cue(E_['LAND'], 'boom-hit-soft', -2); cue(E_['LAND'] + 0.05, 'move-bounce', -8, rate=1.4)
add(sfx, E_['LAND'] + 0.4, np.concatenate([sweep(1800, 2400, 0.12, 0.25), sweep(2400, 1800, 0.12, 0.25)] * 4) * 0.6)   # dizzy birdies
steps(E_['SQUASH2'] - 0.9, E_['SQUASH2'] - 0.1, 0.45, 'impact-heavy-soft', -4)
cue(E_['SQUASH2'], 'impact-heavy-hard', 1, duck=False); cue(E_['SQUASH2'] + 0.02, 'transform-deflate', -2, rate=1.9); cue(E_['SQUASH2'] + 0.38, 'pop-small-in', 0)
cue(E_['ASK'], 'notification-message-in-soft', 1); cue(S['req']['end'] + 0.02, 'tone-ding-mid', -4)
cue(E_['GROW2'], 'pop-large-in', 2); cue(E_['GROW2'], 'transform-grow', 0); cue(E_['GROW2'] + 0.04, 'notification-success-sparkle', 0); cue(E_['GROW2'] + 0.1, 'celebration-popper', -4)
steps(S['still']['start'] + 0.15, S['still']['start'] + 1.6, 0.48, 'impact-heavy-soft', -6)
cue(C['view'], 'whoosh-slow-soft', -5); cue(C['view'] + 0.2, 'shimmer-long-sparkle', -4)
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
