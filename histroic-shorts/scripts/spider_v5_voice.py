"""Preview v5 of the Spider-Man variants Short (the owner on v4: "make the hook a little bit stronger ... give the people a reason to
actually stay"; "it showed the punch, then a cut ... I didn't fully get what even happened"). Out of the v4 voice (out/spider/v4-backup):
the line that gave the story away ("and that's how Peter found out which of them was the clone") comes out whole, silence to silence,
and a second of quiet goes in after "he finished him", so the fight has room to end. No spoken word is touched or changed in length.
Whole frames all, so every shot after them only moves (D1, D2).
  python scripts/spider_v5_voice.py"""
import json
import numpy as np, soundfile as sf
B, A = "out/spider/v4-backup/", "public/audio/spidervariants/vo.wav"
CUT, BREATH, REST = (3.045, 5.645), 5 / 30, (19.70, 1.0)  # (what comes out; a breath in its place, so two sentences do not run together; where, how long)
D1, D2 = round((BREATH - CUT[1] + CUT[0]) * 30), round((BREATH - CUT[1] + CUT[0] + REST[1]) * 30)  # (frames moved from "That's the Scarlet Spider", and from "Spider-Man 2099")
x, sr = sf.read(B + "vo.wav", dtype="float32")
T = json.load(open(B + "spidervariants.timeline.json", encoding="utf-8"))
n = lambda t: int(round(t * sr))
db = lambda t: 20 * np.log10(np.sqrt(np.mean(x[n(t) - 240:n(t) + 240] ** 2)) + 1e-9)
for t in (*CUT, REST[0]):
    print(f"at {t}: {db(t):.0f} dB"); assert db(t) < -50, "somebody is speaking there"
f = np.linspace(1, 0, 240, dtype="float32")
a, b, c = x[:n(CUT[0])].copy(), x[n(CUT[1]):n(REST[0])].copy(), x[n(REST[0]):].copy()
a[-240:] *= f; b[:240] *= f[::-1]; b[-240:] *= f; c[:240] *= f[::-1]
y = np.concatenate([a, np.zeros(n(BREATH), "float32"), b, np.zeros(n(REST[1]), "float32"), c])
sf.write(A, y, sr, subtype=sf.info(B + "vo.wav").subtype)
def go(t):
    """The time in the new voice; a hair to one side where a half frame would round the other way than it did in v4."""
    late, rest = t > CUT[1] - .01, t > REST[0]
    v, want = round(t + (D2 if rest else D1 if late else 0) / 30, 3), round(t * 30) + (D2 if rest else D1 if late else 0)
    return next(q for q in (v, round(v - .001, 3), round(v + .001, 3)) if round(q * 30) == want)
lines = [dict(l, start=go(l["start"]), end=go(l["end"]), words=[dict(w, t=go(w["t"])) for w in l["words"]]) for l in T["lines"] if l["id"] != "clone"]
FPS = T["fps"]
C = {k: v + (D2 if v >= 593 else D1 if v >= 170 else 0) for k, v in T["cues"].items() if k != "clone"}  # (v4's own cues, moved)
amp = [float(np.sqrt(np.mean(y[int(i * sr / FPS):int((i + 1) * sr / FPS)] ** 2))) for i in range(int(np.ceil(len(y) / sr * FPS)))]
lines[0]["text"], lines[0]["words"][-1]["w"] = lines[0]["text"].rstrip(",") + ".", "Parker."  # (the sentence ends there now)
json.dump(dict(fps=FPS, duration=round(len(y) / sr, 3), lines=lines, cues=C, amp=[round(v / max(amp), 3) for v in amp]), open("src/data/spidervariants.timeline.json", "w"), indent=1)
print(D1, D2, round(len(y) / sr, 2), "s", C)
