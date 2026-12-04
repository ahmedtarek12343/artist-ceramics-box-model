# Builds the soundtrack: narration + a synthesized score that changes with every press + sound effects (SFX Kit, CC0)
# usage (from the project folder): python scripts/audio.py   -> public/mix.wav
# Needs scripts/events.json (node scripts/events.mjs) so every cue follows the picture.
import json
import numpy as np, soundfile as sf
SR = 44100
vo, _ = sf.read('public/voiceover.wav'); vo = vo.astype(np.float32)
assert _ == SR and vo.ndim == 1
E = json.load(open('scripts/events.json')); C, EV, PRESSES, DUR = E['C'], E['EV'], E['PRESSES'], E['END']
ST = {s['id']: s for s in json.load(open('src/sentence_times.json'))['sentences']}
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
S16 = 0.1                                             # one sixteenth at 150 bpm
RIFF = [[0, 0, 7, 0, 5, 0, 4, 2], [0, 0, 7, 0, 9, 7, 5, 4]]
RIFM = [[0, 0, 7, 0, 3, 0, 8, 7], [0, 0, 7, 0, 10, 8, 7, 3]]
def groove(t0, t1, root, drums=True, bassOn=True, leadOn=True, minor=False, half=False, octv=0, vel=1.0, dbl=False, hats=True):
    R = RIFM if minor else RIFF; t = t0; i = 0; step = S16 * (2 if not dbl else 1)
    while t < t1 - 0.03:
        bar, k = (i // 8) % 2, i % 8
        if leadOn:
            n = 72 + root + R[bar][k] + 12 * octv
            add(music, t, lead(n, step * 1.6, vel)); add(music, t, pluck(n, step * 1.5, vel * 0.8))
            if dbl or octv < 0: add(music, t, lead(n + 12, step * 1.4, vel * 0.5, 0.004))
        if bassOn:
            if half: (k % 4 == 0) and add(music, t, bass(36 + root, step * 3.6, vel * 1.5))
            else: add(music, t, bass(36 + root + (12 if k % 2 else 0) + (7 if k == 6 else 0), step * 0.95, vel))
        if drums:
            if half:
                if k % 4 == 0: add(music, t, kick(1.25 * vel))
                if k % 4 == 2: add(music, t, snare(vel))
            else:
                if k % 2 == 0: add(music, t, kick(vel))
                if k % 4 == 2: add(music, t, snare(0.85 * vel))
            if hats: add(music, t, hat(vel)); add(music, t + step / 2, hat(0.6 * vel))
        t += step; i += 1
def sneak(t0, t1, root=0, vel=1.0):                    # tip-toe pizzicato
    seq = [0, 3, 2, 3, 0, 3, 2, 6, 7, 6, 3, 2]
    t = t0; i = 0
    while t < t1 - 0.02:
        add(music, t, pluck(48 + root + seq[i % len(seq)], 0.2, vel)); add(music, t, pluck(60 + root + seq[i % len(seq)], 0.16, vel * 0.5, 0.7))
        if i % 2 == 0: add(music, t, hat(0.5 * vel))
        t += 0.2; i += 1
P1, P2, P3, P4, P5, M0, M1, PL, TL, MDT = (EV[k] for k in ['P1', 'P2', 'P3', 'P4', 'P5', 'M0', 'M1', 'PL', 'TL', 'MDT'])
sneak(0.1, P1 - 0.18)                                                         # the sign
groove(C['chick'], P2 - 0.1, 0)                                               # raining chickens
groove(C['giant'], P3 - 0.12, -5, half=True, octv=-1, vel=1.15, hats=False)   # fifty feet tall
groove(C['lava'], P4 - 0.08, 3, minor=True, vel=1.05)                         # lava
t = C['grav']; i = 0                                                          # gravity quit: no drums, floating notes
add(music, C['grav'], pad([54, 61, 66, 70], P5 - C['grav'], 2.6))
while t < P5 - 0.15: add(music, t, pluck(78 + [0, 4, 7, 11, 12, 11, 7, 4][i % 8], 0.5, 0.7, 0.6)); t += 0.15; i += 1
groove(C['clone'], C['quack'] - 0.12, 7, dbl=False, vel=1.0)                  # everyone is me
i0 = int(C['clone'] * SR); i1 = int(C['quack'] * SR); music[i0:i1] += np.roll(music[i0:i1], int(0.011 * SR)) * 0.5   # doubled, like the clones
sneak(C['forty'] + 0.05, M0 - 0.1, 7, 1.1)                                     # "so I pressed it..."
for k in range(11):                                                           # forty more times: double time, a semitone up per world
    a = M0 + k * MDT
    groove(a, a + MDT - 0.005, k, dbl=True, vel=1.1, bassOn=True)
add(music, C['crack'] + 0.1, pad([24, 30, 36, 42], C['quit'] - C['crack'], 6.0))  # the sky cracks: a low growl
add(music, C['quit'], pad([33, 45, 52], C['quiet'] - C['quit'] + 0.3, 2.5))
for a, n in [(0.25, 67), (0.55, 66), (0.85, 65)]: add(music, ST['quit']['end'] + a - 0.2, lead(n, 0.3, 0.9))      # wah wah wah...
add(music, C['quiet'], pad([45, 52, 57], PL - C['quiet'], 1.6))               # quiet
for k, n in enumerate([84, 79, 76, 79, 84, 79, 76, 72, 81, 77, 72, 77]):      # waking up: the tune, as a music box
    add(music, EV['wake'] + 0.25 + k * 0.15, pluck(n, 0.8, 0.5, 0.5))
tb = wt('button', 'button')
for n in [36, 43, 51, 55]: add(music, tb, pluck(n, 1.4, 1.5, 1.0)); add(music, tb, bass(n - 12, 0.9, 0.6))    # dun.
sneak(C['new'] + 0.05, DUR, 0, 1.0)                                           # ...and it starts again

# ---------------- sound effects ----------------
META = json.load(open('assets/sfx/meta.json'))
kit = np.zeros((N + SR * 6, 2), np.float32)
vo_env = np.zeros(N + SR * 6, np.float32); vo_env[:len(vo)] = np.abs(vo)
_w = int(0.06 * SR); vo_env = np.convolve(vo_env, np.ones(_w) / _w, 'same')
_cache = {}; USED = set()
def load(name):
    if name not in _cache:
        a, sr = sf.read(f'assets/sfx/{name}.flac', dtype='float32')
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
def press(t, big=0.0):
    cue(t - 0.1, 'swish-hard', -5); cue(t, 'mechanical-switch-heavy', 1); cue(t, 'click-button-firm', 3, duck=False)
    cue(t, 'impact-heavy-hard', -1 + big); cue(t, 'boom-hit-medium', -6 + big)

cue(0.5, 'whoosh-medium-hard', -3); cue(0.33, 'pop-small-in', -2)
cue(0.82, 'tone-ding-high', -6)                                               # he looks at us
press(P1); cue(2.34, 'faller-1s-soft', -2)                                    # ...something is coming down
# chickens
land = C['chick'] - 0.4 + 0.62
for k, dt in enumerate([0.0, 0.1, 0.22, 0.36, 0.5, 0.7, 0.9, 1.1]): cue(land + dt, 'move-bounce', -5 - k * 0.6, rate=0.9 + (k % 3) * 0.12)
for k in range(13): cue(land + k * 0.09, 'pop-medium-bubble' if k % 2 else 'pop-small-in', -7)
cue(C['chick'] + 0.7, 'impact-light-firm', 0); cue(C['chick'] + 0.7, 'move-spring', -3)        # one lands on his head
rc = np.random.RandomState(9)
def clucks(a, b, n, vel=0.5):
    for t0 in np.sort(rc.uniform(a, b, n)): cluck(t0, rc.uniform(0.8, 1.35), vel * rc.uniform(0.6, 1.0))
clucks(land, C['giant'], 16); clucks(C['giant'], C['lava'], 8, 0.25); clucks(C['lava'], C['grav'], 22, 0.6); clucks(C['grav'], C['clone'], 6, 0.3); clucks(C['clone'], C['duckA'], 8, 0.35); clucks(M0, M1, 14, 0.45); clucks(C['crack'], TL, 6, 0.3); clucks(TL, TL + 0.5, 10, 0.6)
press(P2); cue(P2 + 0.12, 'transform-grow', 2); cue(P2 + 0.3, 'transform-stretch', 0); cue(C['giant'] - 0.02, 'riser-1s-soft', -4)
# giant
cue(C['giant'], 'boom-hit-strong', -1); cue(C['giant'], 'bass-808-short', -3)
ts = ST['giant']['start'] + 0.62; cue(ts, 'impact-deep-hard', 1, duck=False); cue(ts, 'cinematic-drum-big', -5)
cue(P3 - 0.02, 'whoosh-slow-hard', -2); cue(P3, 'cinematic-slam-big', 2); cue(P3, 'impact-deep-hard', 0, duck=False); cue(P3, 'bass-sub-drop-short', -2); cue(P3, 'click-button-firm', 0)
# lava
cue(C['lava'] + 0.05, 'whoosh-medium-hard', -3); cue(C['lava'], 'bass-rumble-medium', -3)
add(sfx, C['lava'], noise(P4 - C['lava'], 2500, 9000, 0.1, env=lambda u: 0.6 + 0.4 * np.sin(u * 40)))        # sizzle
cue(C['p4'] + 0.06, 'zip-out-hard', -3); press(P4, 1); cue(P4 + 0.03, 'move-spring', -2)
# gravity
cue(C['grav'], 'digital-power-down', 0); cue(C['grav'] + 0.1, 'transform-inflate', -1); cue(C['grav'] + 0.2, 'shimmer-medium-soft', -3)
cue(P5, 'zip-in-hard', -2); press(P5); cue(P5, 'impact-medium-hard', 2)
# clones
for k in range(14): cue(C['clone'] + 0.06 + k * 0.03, 'pop-medium-in' if k % 2 else 'pop-large-in', -5 - (k % 3))
cue(C['clone'] + 0.1, 'appear-poof', -2); cue(C['clone'] + 0.15, 'sting-playful-short', -5)
# the duck
k = 0; t = C['duckA']
while t < C['duckB'] + 0.28: cue(t, 'impact-light-hard' if k % 2 else 'impact-light-firm', -4); t += 0.12; k += 1
cue(C['duckA'], 'whoosh-fast-medium', -3); cue(C['duckB'] + 0.22, 'foley-fabric-slide', 2)
for t0, p in [(C['duckA'] + 0.1, 1.5), (C['duckA'] + 0.55, 1.6), (C['duckB'] + 0.45, 1.45)]: quack(t0, p, 0.7, 0.12)
cue(C['quack'] + 0.05, 'pop-large-in', 0); quack(ST['quack']['end'] + 0.06, 1.5, 1.0, 0.16); quack(ST['quack']['end'] + 0.24, 1.35, 0.9, 0.2)
# forty more times
cue(wt('forty', 'pressed'), 'transform-stretch', -2); cue(M0 - 0.03, 'riser-1s-strong', -4)
for i, p in enumerate(PRESSES[5:45]):
    cue(p, 'click-button-firm', 1, duck=False); cue(p, 'impact-medium-hard' if i % 2 else 'impact-heavy-firm', -9 + i * 0.06)
STATE = ['tone-ding-high', 'transform-inflate', 'shimmer-short-bright', 'move-bounce', 'move-spin', 'impact-deep-hard', 'props-splash', 'transform-deflate', 'celebration-popper', 'tone-ding-low', 'digital-corrupt']
for k, name in enumerate(STATE):
    a = M0 + k * MDT
    cue(a, 'whoosh-fast-hard' if k % 2 else 'digital-glitch-clear', -5); cue(a + 0.02, name, -1)
quack(M0 + 5 * MDT + 0.03, 0.55, 1.3, 0.2)                                    # the giant duck
cue(M0 + 0.1, 'data-countup-medium', -3); cue(M0 + 1.3, 'data-countup-medium', -2, rate=1.15)
cue(M1, 'riser-2s-strong', -3)
# the sky, the moon
cue(EV['thunder'], 'cinematic-thunder-massive', 1); cue(ST['crack']['end'] + 0.04, 'cinematic-thunder-big', 0, duck=False); cue(C['crack'], 'digital-power-down', -4)
cue(C['moon'], 'faller-2s-strong', -3, rate=1.6)
cue(TL, 'cinematic-slam-massive', 1, duck=False); cue(TL, 'boom-drop-strong', 2, duck=False); cue(TL, 'impact-deep-hard', 2, duck=False); cue(TL, 'bass-sub-drop-medium', -1)
# the duck quits
cue(C['quit'] + 0.28, 'swish-hard', -2); cue(C['quit'] + 0.3, 'zip-out-hard', -5); cue(C['quit'] + 0.55, 'pop-large-in', -2); cue(C['quit'] + 0.6, 'foley-wood-touch', 2)
quack(C['quit'] + 0.08, 1.5, 0.8, 0.12); cue(ST['quit']['end'] + 0.72, 'notification-failure-wobble', 1)
k = 0; t = C['quit'] + 1.05
while t < C['quiet']: cue(t, 'impact-light-soft', -2); t += 0.17; k += 1
# quiet... and the last press
t = C['quiet'] + 0.15; gap = 0.82
while t < PL - 0.25: heart(t, 0.55 + 0.35 * (t - C['quiet']) / (PL - C['quiet'])); gap = max(0.42, gap * 0.9); t += gap
cue(C['quiet'], 'bass-rumble-long', -9); cue(PL, 'reverse-whoosh-long-strong', -6); cue(PL - 0.02, 'riser-2s-soft', -10)
cue(PL, 'mechanical-switch-heavy', 2, duck=False); cue(PL, 'click-button-firm', 4, duck=False); cue(PL, 'boom-hit-strong', 1, duck=False); cue(PL, 'cinematic-drum-massive', -2, duck=False); cue(PL + 0.1, 'shimmer-long-bright', -1)
# he is the button
cue(EV['wake'] + 0.22, 'pop-medium-bubble', 1); cue(EV['wake'] + 0.24, 'tone-ding-high', -3)
cue(wt('woke', 'small'), 'move-spring', -6); cue(tb, 'impact-deep-firm', -2); cue(tb + 0.02, 'notification-failure-low', -1)
arrive = wt('new', 'and') - 0.05
k = 0; t = C['new'] + 0.12
while t < arrive: cue(t, 'impact-light-firm' if k % 2 else 'impact-light-soft', -4); t += 0.2; k += 1
cue(arrive + 0.25, 'move-spring', -6, rate=1.3); cue(34.02, 'tone-ding-high', -6)
for t0 in np.arange(arrive + 0.3, DUR - 0.2, 0.125): cue(t0, 'click-button-firm', -9)   # the button rattling "no no no"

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
mono += music * 0.36 * duck + sfx * 0.5
L = min(len(mono), len(kit))
mix = kit[:L] * 1.0 + mono[:L, None]
mix = mix[:N]
# loop-friendly tail: a very short fade so the last note runs into the first
fade = int(0.08 * SR); mix[-fade:] *= np.linspace(1, 0, fade)[:, None]
mix = np.tanh(mix * 0.8) / np.tanh(0.8) * 0.8
mix = mix / np.max(np.abs(mix)) * 0.94
sf.write('public/mix.wav', mix, SR)
sf.write('out/stem_sfx.wav', kit[:N] + (sfx[:N] * 0.5)[:, None], SR); sf.write('out/stem_music.wav', music[:N] * 0.36, SR)
json.dump(sorted(USED), open('out/sfx_used.json', 'w'))
print('mix', len(mix) / SR, 'peak', float(np.max(np.abs(mix))), 'sounds', len(USED))
