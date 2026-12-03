# Builds the full soundtrack: narration + synthesized piano score + sound effects (SFX Kit, CC0) -> public/mix.wav
import json
import numpy as np, soundfile as sf
SR = 44100
vo, _ = sf.read('public/voiceover.wav'); vo = vo.astype(np.float32)
assert _ == SR and vo.ndim == 1
DUR = 50.4; N = int(DUR * SR)
music = np.zeros(N + SR * 4, np.float32); sfx = np.zeros(N + SR * 4, np.float32)
rs = np.random.RandomState(4)
def add(buf, t0, sig, gain=1.0):
    i = int(t0 * SR)
    if i < 0: sig = sig[-i:]; i = 0
    j = min(len(buf), i + len(sig)); buf[i:j] += sig[:j - i] * gain
def tt(d): return np.arange(int(d * SR)) / SR
def midi(n): return 440.0 * 2 ** ((n - 69) / 12)
def piano(n, dur=2.6, vel=1.0, bright=1.0):
    f = midi(n); t = tt(dur); out = np.zeros_like(t)
    for k, a in enumerate([1, .55, .28, .14, .07, .035]):
        h = k + 1
        tau = 1.5 * (220 / f) ** 0.35 / (1 + 0.55 * k)
        out += a * (bright ** k) * np.sin(2 * np.pi * f * h * (1 + 0.0004 * h * h) * t) * np.exp(-t / tau)
    att = np.minimum(1, t / 0.006)
    rel = np.minimum(1, (dur - t) / 0.08)
    return (out * att * rel * vel * 0.2).astype(np.float32)
def pad(notes, dur, vel=1.0):
    t = tt(dur); out = np.zeros_like(t)
    for n in notes:
        f = midi(n)
        out += np.sin(2 * np.pi * f * t + 0.3 * np.sin(2 * np.pi * 0.21 * t)) + 0.3 * np.sin(2 * np.pi * 2 * f * t)
    env = np.minimum(1, t / (dur * 0.35)) * np.minimum(1, (dur - t) / (dur * 0.4))
    return (out * env * vel * 0.03).astype(np.float32)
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
def pop(t0, pitch=1.0, vel=1.0):
    add(sfx, t0, sweep(320 * pitch, 980 * pitch, 0.09, 0.5 * vel, decay=0.05))
    add(sfx, t0, noise(0.03, 1500, 7000, 0.15 * vel))
def bell(t0, n, vel=1.0, dur=1.6):
    t = tt(dur); f = midi(n)
    s = (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / 0.25) + 0.3 * np.sin(2 * np.pi * f * 2 * t)) * np.exp(-t / (dur * 0.3))
    add(sfx, t0, (s * np.minimum(1, t / 0.004) * 0.16 * vel).astype(np.float32))
def whoosh(t0, dur=0.5, vel=1.0):
    add(sfx, t0, noise(dur, 300, 5000, 0.22 * vel, env=lambda u: np.sin(np.pi * u) ** 2))
def thud(t0, vel=1.0):
    add(sfx, t0, sweep(120, 55, 0.14, 0.5 * vel, decay=0.06)); add(sfx, t0, noise(0.05, 200, 1800, 0.12 * vel))

# ---------------- score ----------------
Am, F, C, G = [57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]
BEAT = 60 / 84
def arp(t0, t1, prog, octave=0, vel=1.0, pattern=(0, 2, 1, 2, 0, 2, 1, 2), bright=0.8, chord_beats=4, step=0.5):
    t = t0; i = 0
    while t < t1 - 0.01:
        ch = prog[int((t - t0) / (chord_beats * BEAT)) % len(prog)]
        k = pattern[i % len(pattern)]
        n = ch[k] + 12 * octave + (12 if (i % 8) in (3, 7) else 0)
        add(music, t, piano(n, 2.4, vel * (1.0 if i % 4 == 0 else 0.72), bright))
        if i % 8 == 0: add(music, t, piano(ch[0] - 12, 3.2, vel * 0.9, 0.6))
        t += step * BEAT; i += 1
# 0 - 4.4 : mystery (pad + lone notes)
add(music, 0.0, pad([33, 45, 52], 2.6, 2.2))
add(music, 2.45, pad([45, 57, 60, 64], 2.4, 1.8))
for n in (33, 45, 57): add(music, 2.45, piano(n, 3.0, 1.5, 0.9))
for t0, n in [(2.5, 76), (3.05, 72), (3.6, 69)]: add(music, t0, piano(n, 2.5, 0.9, 0.7))
# 4.4 - 24.85 : sad arpeggio
arp(4.45, 24.8, [Am, F, C, G], vel=0.85)
for k in range(8): add(music, 4.45 + k * 4 * BEAT, pad([[45, 57, 60], [41, 53, 57], [48, 55, 60], [43, 55, 59]][k % 4], 4 * BEAT + 0.4, 1.0))
# 24.85 - 33.5 : tension, faster figure
arp(24.9, 33.4, [Am, Am, F, G], vel=0.8, pattern=(0, 1, 2, 1), step=0.25, chord_beats=2, bright=0.9)
for k in range(3): add(music, 24.9 + k * 4 * BEAT, pad([[45, 52, 57], [41, 48, 57], [43, 50, 59]][k], 4 * BEAT + 0.4, 1.4))
# 33.55 - 37.25 : stop. single notes for "Leo. My big brother."
add(music, 33.6, pad([41, 53, 60, 65], 3.9, 1.6))
for t0, n in [(33.7, 65), (35.33, 72), (36.2, 69), (36.75, 65)]: add(music, t0, piano(n, 3.0, 1.0, 0.7))
# 37.25 - 41.05 : flashback music box (major, high)
arp(37.3, 41.0, [F, C], octave=2, vel=0.6, pattern=(0, 1, 2, 1, 2, 1, 0, 1), bright=0.5, chord_beats=2.66)
add(music, 37.3, pad([53, 60, 65, 69], 3.9, 1.2))
# 41.05 - 43.7 : rise
arp(41.1, 43.65, [F, G], vel=0.95, pattern=(0, 1, 2, 1), step=0.25, chord_beats=1.8, bright=0.95)
add(music, 41.1, pad([41, 53, 57, 60], 1.5, 1.6)); add(music, 42.4, pad([43, 55, 59, 62], 1.5, 1.9))
# 43.72 : resolution in C major
def chord(t0, notes, vel=1.0, spread=0.03):
    for i, n in enumerate(notes): add(music, t0 + i * spread, piano(n, 4.5, vel, 0.9))
chord(43.72, [36, 48, 55, 60, 64, 67, 72], 1.25)
add(music, 43.72, pad([48, 55, 60, 64], 5.2, 2.2))
chord(45.45, [41, 53, 57, 60, 65], 0.8); chord(46.6, [43, 55, 59, 62, 67], 0.8)
chord(47.8, [36, 48, 55, 60, 64, 72, 76], 1.3, 0.05)
for i, n in enumerate([72, 76, 79, 84]): add(music, 48.0 + i * 0.16, piano(n, 3.0, 0.6, 0.6))
chord(48.9, [36, 48, 55, 62, 64, 67, 74, 79], 1.0, 0.06)
add(music, 47.3, pad([48, 55, 60, 64, 67], 3.4, 2.0))

# ---------------- sound effects ----------------
# Kit sounds are loudness-matched; each is placed so its sync point meets the on-screen moment,
# and comes down by its own "under voiceover" amount wherever it lands on speech.
META = json.load(open('assets/sfx/meta.json'))
kit = np.zeros((N + SR * 6, 2), np.float32)
vo_env = np.zeros(N + SR * 6, np.float32); vo_env[:len(vo)] = np.abs(vo)
_w = int(0.06 * SR); vo_env = np.convolve(vo_env, np.ones(_w) / _w, 'same')
_cache = {}
def load(name):
    if name not in _cache:
        a, sr = sf.read(f'assets/sfx/{name}.flac', dtype='float32')
        if a.ndim == 1: a = np.stack([a, a], 1)
        n = int(len(a) * SR / sr); x = np.linspace(0, len(a) - 1, n)
        _cache[name] = np.stack([np.interp(x, np.arange(len(a)), a[:, c]) for c in (0, 1)], 1).astype(np.float32)
    return _cache[name]
def cue(t, name, db=0.0, duck=True):
    m = META[name]; a = load(name); t0 = t - m['sync']; i = int(round(t0 * SR))
    if i < 0: a = a[-i:]; i = 0
    if duck and vo_env[int(t * SR):int((t + min(0.35, m['dur'])) * SR) + 1].mean() > 0.02: db += m['uv']
    j = min(len(kit), i + len(a)); kit[i:j] += a[:j - i] * 10 ** (db / 20)

# -- hook: rush down the dead street, the counter flips, smash cut to the roof
cue(0.0, 'boom-hit-strong', 2); cue(0.0, 'bass-rumble-medium', -2)
add(sfx, 0.0, noise(2.45, 150, 1400, 0.16, env=lambda u: 0.4 + 0.6 * u))        # wind bed
cue(0.6, 'whoosh-slow-hard', -2)
cue(0.945, 'impact-heavy-firm', -1); cue(1.266, 'impact-medium-firm', 0); cue(1.416, 'impact-heavy-hard', -3)
cue(1.98, 'appear-flip-slow', 5); cue(1.98, 'mechanical-switch-heavy', 3); cue(2.03, 'tone-ding-high', 2)
cue(2.45, 'reverse-whoosh-short-strong', 0); cue(2.45, 'cinematic-drum-big', 2); cue(2.45, 'bass-sub-drop-medium', -1)
for t0 in (3.12, 3.86): cue(t0, 'bass-808-short', -5, False); cue(t0 + 0.24, 'bass-808-short', -9, False)   # heartbeat
cue(4.4, 'riser-1s-soft', 2); cue(4.4, 'whoosh-medium-hard', -1)
# -- the dead town
cue(4.44, 'appear-materialise', 4); cue(4.5, 'shimmer-short-bright', 0)
add(sfx, 4.4, noise(4.3, 120, 900, 0.07, env=lambda u: 0.6 + 0.4 * np.sin(u * 9)))  # wind bed
cue(5.0, 'bass-rumble-long', -8)
for k in range(11): cue(5.0 + k * 0.331, 'impact-light-soft' if k % 2 else 'impact-medium-soft', 1 if k % 2 else -5)
cue(7.1, 'impact-heavy-firm', -2); cue(7.46, 'foley-wood-touch', -3); cue(8.27, 'impact-heavy-hard', -5)
# -- the one treehouse
cue(8.65, 'whoosh-slow-medium', 0); cue(8.72, 'boom-hit-soft', 4); cue(9.3, 'shimmer-medium-soft', 3)
cue(10.7, 'whoosh-slow-soft', 0); cue(12.35, 'whoosh-fast-soft', 2)
cue(12.78, 'impact-medium-firm', 3); cue(12.78, 'pop-medium-in', 3); cue(12.8, 'tone-ding-mid', -1); cue(12.82, 'shimmer-short-soft', 0)
# -- he never moves
cue(13.55, 'whoosh-fast-medium', -2)
for t0 in (13.7, 14.35): cue(t0 + 0.12, 'whoosh-fast-soft', 2); cue(t0 + 0.5, 'impact-medium-soft', 0)
cue(14.05, 'notification-message-out-soft', 3); cue(15.2, 'notification-message-out-clear', 0)
cue(16.6, 'foley-fabric-slide', 3); cue(17.0, 'notification-failure-low', -1)
# -- the sign
cue(17.55, 'whoosh-slow-soft', 2)
for k in range(5): cue(17.65 + k * 0.331, 'impact-light-soft', 0)
cue(20.95, 'riser-2s-soft', 2); cue(20.97, 'boom-hit-medium', 5); cue(20.97, 'bass-sub-drop-short', -1); cue(21.0, 'tone-ding-low', 2)
# -- my name is Sam
cue(22.95, 'riser-1s-soft', 0); cue(22.95, 'pop-large-in', 2); cue(23.0, 'notification-attention-clear', -3)
for t0 in (23.62, 24.3): cue(t0, 'bass-808-short', -5, False); cue(t0 + 0.24, 'bass-808-short', -9, False)
# -- thirty days: untouched builds are deleted
cue(24.85, 'whoosh-medium-hard', -2); cue(25.0, 'time-clock-fast', 3)
for t0 in (26.25, 27.15, 28.05):
    cue(t0, 'digital-glitch-clear', 3); cue(t0, 'appear-burst', 4); cue(t0 + 0.04, 'impact-deep-hard', -3)
cue(26.75, 'whoosh-fast-medium', -3); cue(27.65, 'whoosh-fast-medium', -3)
# -- eight years of one block a month
cue(28.9, 'whoosh-slow-medium', 0); cue(33.15, 'riser-4s-soft', 0)
penta = [60, 62, 64, 67, 69]
for i in range(39):                                                           # 39 blocks, rising scale
    n = penta[i % 5] + 12 * (i // 10) + 12
    t0 = 29.1 + (i / 39.99) * 4.05
    add(sfx, t0, piano(n, 0.5, 0.5, 0.6)); cue(t0, 'data-tick', 1, False)
cue(33.2, 'tone-ding-high', 1); cue(33.22, 'shimmer-medium-bright', 1)
# -- Leo
cue(35.33, 'reverse-whoosh-long-soft', 0); cue(35.33, 'cinematic-drum-big', 3, False); cue(35.33, 'bass-sub-drop-medium', 0, False); cue(35.35, 'pop-large-in', 0)
# -- flashback
cue(37.25, 'reverse-whoosh-medium-soft', 2); cue(37.27, 'shimmer-long-soft', 3)
for k in range(1, 20): cue(37.3 + k / 19 * 3.3, 'impact-light-firm' if k % 3 else 'foley-wood-touch', 1 if k % 3 else -2)
cue(39.92, 'appear-dissolve', 5); cue(39.95, 'faller-1s-soft', 2)
# -- the climb and the last block
cue(41.05, 'whoosh-medium-medium', -1)
for k in range(8): cue(41.12 + k * 0.17, 'foley-wood-touch', 1)
cue(43.72, 'riser-2s-strong', -4); cue(43.05, 'whoosh-fast-soft', 2)
cue(43.72, 'impact-heavy-firm', 0); cue(43.72, 'boom-hit-strong', 4); cue(43.74, 'tone-ding-mid', 1); cue(43.76, 'shimmer-long-sparkle', 3)
# -- he turns around
cue(45.0, 'whoosh-medium-soft', 3); cue(45.5, 'impact-medium-firm', 1)
for i, ch in enumerate('took you long enough'):
    cue(46.0 + i * (1.15 / 20), 'keyboard-space-soft' if ch == ' ' else ('keyboard-letter-medium' if i % 2 else 'keyboard-letter-soft'), 5, False)
cue(47.17, 'keyboard-return-firm', 6); cue(47.24, 'notification-message-out-clear', 0)
# -- the hug, then the two of them on the wall
cue(47.5, 'whoosh-fast-soft', 2); cue(47.8, 'foley-fabric-touch', 5); cue(47.8, 'impact-medium-soft', 2); cue(47.8, 'boom-hit-soft', 5); cue(47.86, 'shimmer-medium-soft', 3)
cue(48.9, 'move-zoom-out', 0); cue(49.1, 'notification-message-in-soft', 3); cue(49.32, 'shimmer-long-soft', 1)

# ---------------- reverb + mix ----------------
def reverb(x, secs=2.0, wet=0.3):
    n = int(secs * SR); t = np.arange(n) / SR
    ir = np.random.RandomState(1).randn(n) * np.exp(-t / (secs * 0.22)); ir[:int(0.012 * SR)] = 0
    L = len(x) + n; X = np.fft.rfft(x, L) * np.fft.rfft(ir, L)
    y = np.fft.irfft(X, L)[:len(x)]; y /= (np.max(np.abs(y)) + 1e-9)
    return x + wet * y * np.max(np.abs(x))
music = reverb(music, 2.4, 0.35); sfx = reverb(sfx, 1.2, 0.18)
music /= np.max(np.abs(music)); sfx /= np.max(np.abs(sfx))
# narration sits at about -16 LUFS (measured -18.8 at this peak level, so +2.8 dB); kit sounds stay at their own level
VO_GAIN = 10 ** (2.8 / 20)
v = np.zeros(len(music), np.float32); v[:len(vo)] = np.abs(vo)
w = int(0.25 * SR); env = np.convolve(v, np.ones(w) / w, 'same'); env = np.clip(env / 0.05, 0, 1)
duck = 1 - 0.45 * env                                                       # the score ducks under the narration
mono = np.zeros(len(music), np.float32)
mono[:len(vo)] += vo * VO_GAIN
mono += music * 0.46 * duck + sfx * 0.16
L = min(len(mono), len(kit))
mix = kit[:L] * 1.0 + mono[:L, None]
mix = mix[:N]
fade = int(1.1 * SR); mix[-fade:] *= (np.linspace(1, 0, fade) ** 1.5)[:, None]
mix = np.tanh(mix * 0.8) / np.tanh(0.8) * 0.8                              # soft limiter
mix = mix / np.max(np.abs(mix)) * 0.94
sf.write('public/mix.wav', mix, SR)
sf.write('out/stem_sfx.wav', kit[:N] + (sfx[:N] * 0.16)[:, None], SR); sf.write('out/stem_music.wav', music[:N] * 0.46, SR)
print('mix', len(mix) / SR, 'peak', float(np.max(np.abs(mix))))
