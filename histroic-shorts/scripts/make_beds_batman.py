"""Background beds for "Why everyone wants to be Batman" -> public/audio/batman/bed_*.wav (48 kHz stereo).
usage: python3 scripts/make_beds_batman.py   (run from the project folder; the party chatter needs the offline Kokoro voices)
- bed_rain.wav: rain on the rooftops (synthesized: hiss, a low wash and drops), loops cleanly.
- bed_party.wav: a room full of people talking (many offline voices saying party lines, overlapped, softened, in a room).
- sfx_laughs.wav: a few people laughing at once (used on the beats where the guests laugh)."""
import os
import numpy as np, soundfile as sf
from scipy.signal import butter, lfilter, fftconvolve, resample_poly

SR = 48000
OUT = "public/audio/batman"
rng = np.random.default_rng(11)
M = os.path.expanduser("~/models/kokoro-multi-lang-v1_0")


def lp(x, fc, o=2): b, a = butter(o, fc / (SR / 2), "low"); return lfilter(b, a, x, axis=0)
def hp(x, fc, o=2): b, a = butter(o, fc / (SR / 2), "high"); return lfilter(b, a, x, axis=0)
def bp(x, f1, f2): b, a = butter(2, [f1 / (SR / 2), f2 / (SR / 2)], "band"); return lfilter(b, a, x, axis=0)
def norm(x): return x / (np.abs(x).max() + 1e-9)


def loop_fade(x, f):
    """Make a bed loop with no click: cross-fade its tail into its head."""
    n = len(x) - f
    y = x[:n].copy(); r = np.linspace(0, 1, f)[:, None]
    y[:f] = y[:f] * r + x[n:] * (1 - r)
    return y


def room(x, dur=0.9, decay=5.0, mix=0.25):
    t = np.arange(int(dur * SR)) / SR
    ir = np.stack([rng.standard_normal(len(t)), rng.standard_normal(len(t))], 1) * np.exp(-t * decay)[:, None]
    ir = lp(hp(ir, 200), 4500); ir /= np.sqrt((ir ** 2).sum(0)).max()
    wet = np.stack([fftconvolve(x[:, c], ir[:, c])[: len(x)] for c in range(2)], 1)
    return x + mix * wet


# ------------------------------------------------------------------ rain
def rain(sec=14.0):
    n = int(sec * SR); t = np.arange(n) / SR
    hiss = np.stack([bp(rng.standard_normal(n), 900, 9000) for _ in range(2)], 1)
    hiss *= (0.85 + 0.15 * np.sin(2 * np.pi * 0.23 * t + rng.random() * 6))[:, None]
    wash = np.stack([bp(rng.standard_normal(n), 150, 900) for _ in range(2)], 1)
    drops = np.zeros((n, 2))
    for _ in range(int(sec * 220)):
        i = rng.integers(0, n - 800); f = rng.uniform(1800, 6500); d = rng.uniform(0.0015, 0.005)
        k = np.arange(int(d * SR * 5)) / SR
        g = rng.uniform(0.1, 1) ** 2; pan = rng.uniform(-1, 1)
        s = np.sin(2 * np.pi * f * k) * np.exp(-k / d) * g
        drops[i:i + len(s), 0] += s * (1 - pan) / 2; drops[i:i + len(s), 1] += s * (1 + pan) / 2
    x = norm(hiss) * 0.55 + norm(wash) * 0.3 + norm(drops) * 0.35
    return norm(loop_fade(x, int(0.8 * SR))) * 0.8


# ------------------------------------------------------------------ party chatter (walla) and laughs
LINES = [
    "Oh, you have to try the champagne.", "Did you see who just walked in?", "No, really, it was wonderful!",
    "Darling, you look amazing tonight.", "Stop it, you're terrible!", "Another round for everyone!",
    "I heard he bought the whole hotel.", "Oh my goodness!", "We should do this more often.",
    "Have you met the mayor?", "That's hilarious!", "Cheers!", "Where did you find this band?",
    "I'll have what he's having.", "Isn't this place gorgeous?", "You simply must come to the yacht.",
    "Oh, I know, I know!", "Tell them the story about Paris!", "Wait, wait, listen to this.",
    "Absolutely not!", "More champagne, please.", "He never stops, does he?",
]
LAUGHS = ["Ha ha ha ha!", "Ha ha ha!", "Ah ha ha ha ha!", "Ha ha! Oh, stop!", "Ho ho ho ho!", "Ha ha, oh my!"]
# Kokoro v1.0 English speakers (American and British, women and men)
VOICES = [0, 1, 2, 3, 4, 6, 7, 9, 10, 11, 12, 13, 15, 16, 17, 20, 21, 22, 23, 24, 26, 27]


def tts():
    import sherpa_onnx
    cfg = sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(
        model=f"{M}/model.onnx", voices=f"{M}/voices.bin", tokens=f"{M}/tokens.txt", data_dir=f"{M}/espeak-ng-data",
        dict_dir=f"{M}/dict", lexicon=f"{M}/lexicon-us-en.txt"), num_threads=4))
    E = sherpa_onnx.OfflineTts(cfg)

    def say(text, sid, speed):
        a = E.generate(text, sid=sid, speed=speed)
        x = np.array(a.samples, np.float64)
        nz = np.where(np.abs(x) > 0.01)[0]
        x = x[max(0, nz[0] - 200): nz[-1] + 800] if len(nz) else x
        return norm(resample_poly(x, SR, a.sample_rate))
    return say


def scatter(clips, sec, gain_db=(-9, 0)):
    n = int(sec * SR); bus = np.zeros((n, 2))
    for x in clips:
        i = rng.integers(0, max(1, n - len(x))); g = 10 ** (rng.uniform(*gain_db) / 20); pan = rng.uniform(-0.8, 0.8)
        j = min(n, i + len(x)); bus[i:j, 0] += x[: j - i] * g * (1 - pan) / 2; bus[i:j, 1] += x[: j - i] * g * (1 + pan) / 2
    return bus


if __name__ == "__main__":
    sf.write(f"{OUT}/bed_rain.wav", rain().astype(np.float32), SR)
    print("bed_rain.wav")
    say = tts()
    talk = [say(LINES[i % len(LINES)], VOICES[rng.integers(len(VOICES))], rng.uniform(0.95, 1.15)) for i in range(44)]
    bed = scatter(talk, 22.0)
    # a crowd in a big room: muffled a little, roomy, the words lost in each other
    bed = room(lp(hp(bed, 160), 3800), 1.1, 4.0, 0.45)
    sf.write(f"{OUT}/bed_party.wav", (norm(loop_fade(bed, int(1.0 * SR))) * 0.8).astype(np.float32), SR)
    print("bed_party.wav")
    laughs = [say(LAUGHS[i % len(LAUGHS)], VOICES[(i * 5) % len(VOICES)], rng.uniform(1.0, 1.2)) for i in range(6)]
    n = int(2.2 * SR); lb = np.zeros((n, 2))
    for k, x in enumerate(laughs):
        i = int(rng.uniform(0, 0.35) * SR); g = 10 ** (rng.uniform(-6, 0) / 20); pan = (-0.6, 0.6, -0.2, 0.3, -0.4, 0.5)[k]
        j = min(n, i + len(x)); lb[i:j, 0] += x[: j - i] * g * (1 - pan) / 2; lb[i:j, 1] += x[: j - i] * g * (1 + pan) / 2
    lb = room(lp(hp(lb, 180), 5000), 0.9, 5.0, 0.35)
    f = int(0.3 * SR); lb[-f:] *= np.linspace(1, 0, f)[:, None]
    sf.write(f"{OUT}/sfx_laughs.wav", (norm(lb) * 0.9).astype(np.float32), SR)
    print("sfx_laughs.wav")
