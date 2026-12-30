"""Before the owner's recording is there: the times his voice will probably have, so the whole film can be built and seen (no placeholder voice, just the clock).
usage: python scripts/plan_vo.py <id> [letters a second, 18.7: what his ElevenLabs voice did in the last three films]
Writes src/data/<id>.timeline.json in use_vo.py's own form and a silent public/audio/<id>/vo.wav. use_vo.py writes over both when the real voice comes, and every cue moves with it."""
import importlib, json, os, re, sys
import numpy as np, soundfile as sf

vid, rate, FPS, SR = sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else 18.7, 30, 48000
t, lines = 0.06, []
for ln in json.load(open(f"script/{vid}.json", encoding="utf-8"))["lines"]:
    ws = ln["text"].split()
    k = [len(w) + 1.6 + (0.9 if w[-1] in ",.:!?\"" else 0) for w in ws]  # (a short word takes longer than its letters, a word before a comma is drawn out)
    dur, t0, words = len(ln["text"]) / rate, t, []
    for w, q in zip(ws, k):
        words.append(dict(w=w, t=round(t, 3)))
        t += dur * q / sum(k)
    lines.append(dict(id=ln["id"], speaker=ln["speaker"], text=ln["text"], start=round(t0, 3), end=round(t, 3), words=words))
    t += 0.04
L = {l["id"]: l for l in lines}
clean = lambda w: re.sub(r"[^a-z0-9']", "", w.lower())


def wf(i, word, nth=0):
    hits = [w for w in L[i]["words"] if clean(w["w"]) == word]
    assert len(hits) > nth, (i, word, [clean(w["w"]) for w in L[i]["words"]])
    return round(hits[nth]["t"] * FPS)


sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
C = importlib.import_module(f"videos.{vid}").cues(wf, lambda i: round(L[i]["start"] * FPS), L, FPS, dict(na=0.0, total=t))
n = C["out"] + 2
json.dump(dict(fps=FPS, duration=round(n / FPS, 3), planned=True, lines=lines, cues=C, amp=[0.0] * n), open(f"src/data/{vid}.timeline.json", "w"), indent=1)
os.makedirs(f"public/audio/{vid}", exist_ok=True)
sf.write(f"public/audio/{vid}/vo.wav", np.zeros(round(n / FPS * SR), np.float32), SR)
for l in lines:
    print(f"{l['start']:6.2f}-{l['end']:6.2f}  {round(l['start'] * FPS):5d}  {l['text']}")
print(sum(len(l["words"]) for l in lines), "words,", round(C["out"] / FPS, 1), "s,", C["out"], "frames;", C)
