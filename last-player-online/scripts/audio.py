# Builds the full soundtrack: narration + synthesized piano score + sound effects -> public/mix.wav
import numpy as np, soundfile as sf
SR = 44100
vo, _ = sf.read('out/vo44.wav'); vo = vo.astype(np.float32)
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
add(sfx, 0.0, sweep(95, 38, 1.2, 0.9, decay=0.45))                             # opening boom
add(sfx, 0.0, noise(2.4, 150, 1400, 0.22, env=lambda u: 0.4 + 0.6 * u))        # wind rush
for t0, v in ((0.945, 1.0), (1.266, 0.8), (1.416, 0.9)): thud(t0, v)               # blocks dropping
add(sfx, 1.9, noise(0.55, 800, 9000, 0.26, env=lambda u: u ** 3))               # riser
add(sfx, 2.45, sweep(80, 36, 1.3, 1.0, decay=0.5)); add(sfx, 2.45, noise(0.25, 300, 5000, 0.35))   # smash cut
add(sfx, 1.72, noise(0.035, 900, 6000, 0.5)); add(sfx, 1.8, noise(0.03, 700, 4000, 0.35)); thud(1.93, 0.9)   # the plate flips over
for i, n in enumerate([88, 93]): bell(1.95 + i * 0.12, n, 0.9, 1.0)            # ... and shows 1
for t0 in (3.1, 3.75): add(sfx, t0, sweep(70, 45, 0.25, 0.5, decay=0.1))       # heartbeat
whoosh(4.1, 0.5, 1.3)
for i, n in enumerate([84, 88, 91]): bell(4.45 + i * 0.07, n, 0.7, 0.9)       # spawn
for k in range(11): thud(5.0 + k * 0.331, 0.5 + 0.1 * (k % 2))               # footsteps
whoosh(8.45, 0.45, 0.9)
pop(12.78, 1.0, 1.3); bell(12.8, 88, 0.5, 0.8)                                # Leo's block
for t0 in (13.7, 14.35): add(sfx, t0, sweep(260, 520, 0.16, 0.22, decay=0.1)); thud(t0 + 0.5, 0.6)
add(sfx, 14.05, sweep(700, 1300, 0.08, 0.3)); add(sfx, 15.2, sweep(700, 1300, 0.08, 0.3))    # chat bubbles
for t0 in (6.35 + 0.75, 7.6 + 0.67): thud(t0, 0.9)                          # ruin blocks falling
for k in range(5): thud(17.65 + k * 0.331, 0.5)
add(sfx, 19.95, sweep(90, 45, 0.9, 0.7, decay=0.35)); bell(20.35, 69, 0.9, 2.2); bell(20.35, 76, 0.6, 2.2)   # the sign
add(sfx, 21.8, sweep(500, 1000, 0.12, 0.25)); pop(22.95, 1.3, 0.8)
for t0 in (26.25, 27.15, 28.05):                                              # deletions
    add(sfx, t0, sweep(1300, 120, 0.4, 0.22, 'saw', 0.2)); add(sfx, t0, noise(0.5, 400, 6000, 0.3)); add(sfx, t0, sweep(110, 40, 0.5, 0.6, decay=0.2))
whoosh(24.7, 0.4, 0.8); whoosh(26.75, 0.5, 0.7); whoosh(27.65, 0.5, 0.7); whoosh(28.7, 0.45, 0.9)
penta = [60, 62, 64, 67, 69]
for i in range(39):                                                           # 39 blocks, rising scale
    n = penta[i % 5] + 12 * (i // 10) + 12
    t0 = 29.1 + (i / 39.99) * 4.05
    add(sfx, t0, piano(n, 0.5, 0.75, 0.6)); add(sfx, t0, noise(0.02, 2000, 8000, 0.05))
bell(33.15, 96, 0.8, 1.2); whoosh(33.4, 0.4, 0.8)
pop(35.33, 0.8, 1.0); add(sfx, 35.33, sweep(80, 42, 0.8, 0.6, decay=0.3))     # "Leo"
add(sfx, 36.95, noise(0.7, 3000, 12000, 0.16, env=lambda u: u ** 2))          # into the flashback
for i in range(16): pop(37.4 + i * 0.2, 1.2 + 0.05 * (i % 4), 0.35)
for i, n in enumerate([91, 88, 84, 79]): bell(39.9 + i * 0.1, n, 0.55, 1.2)   # he is gone
whoosh(40.85, 0.45, 0.9)
for k in range(8): add(sfx, 41.1 + k * 0.17, noise(0.035, 500, 2500, 0.3)); add(sfx, 41.1 + k * 0.17, sweep(420, 300, 0.05, 0.2))
pop(43.72, 0.8, 1.8); add(sfx, 43.72, sweep(70, 38, 1.0, 0.8, decay=0.4))     # the last block
for i, n in enumerate([84, 88, 91, 96, 100]): bell(43.74 + i * 0.07, n, 0.7, 1.8)
add(sfx, 43.72, noise(1.6, 4000, 14000, 0.12, env=lambda u: np.exp(-u * 4)))
whoosh(44.75, 0.6, 0.7); thud(45.5, 1.0)
for i in range(20): add(sfx, 46.0 + i * (1.15 / 20), sweep(1900 + 150 * (i % 3), 1500, 0.02, 0.16))
bell(47.3, 91, 0.6, 2.0)
whoosh(47.35, 0.45, 0.5); thud(47.8, 0.7)                                       # the hug
for i, n in enumerate([84, 88, 91, 96]): bell(47.82 + i * 0.09, n, 0.45, 1.6)
whoosh(48.75, 0.4, 0.5); add(sfx, 49.1, sweep(700, 1300, 0.08, 0.3))
for i, n in enumerate([96, 100, 103]): bell(49.3 + i * 0.12, n, 0.4, 1.4)

# ---------------- reverb + mix ----------------
def reverb(x, secs=2.0, wet=0.3):
    n = int(secs * SR); t = np.arange(n) / SR
    ir = np.random.RandomState(1).randn(n) * np.exp(-t / (secs * 0.22)); ir[:int(0.012 * SR)] = 0
    L = len(x) + n; X = np.fft.rfft(x, L) * np.fft.rfft(ir, L)
    y = np.fft.irfft(X, L)[:len(x)]; y /= (np.max(np.abs(y)) + 1e-9)
    return x + wet * y * np.max(np.abs(x))
music = reverb(music, 2.4, 0.35); sfx = reverb(sfx, 1.2, 0.18)
music /= np.max(np.abs(music)); sfx /= np.max(np.abs(sfx))
# duck the score under the narration
v = np.zeros(len(music), np.float32); v[:len(vo)] = np.abs(vo)
w = int(0.25 * SR); env = np.convolve(v, np.ones(w) / w, 'same'); env = np.clip(env / 0.05, 0, 1)
duck = 1 - 0.45 * env
mix = np.zeros(len(music), np.float32)
mix[:len(vo)] += vo * 1.0
mix += music * 0.33 * duck + sfx * 0.42
mix = mix[:N]
fade = int(1.1 * SR); mix[-fade:] *= np.linspace(1, 0, fade) ** 1.5
mix = np.tanh(mix * 1.15) / np.tanh(1.15) * 0.93
sf.write('public/mix.wav', np.stack([mix, mix], 1), SR)
print('mix', len(mix) / SR, 'peak', float(np.max(np.abs(mix))))
