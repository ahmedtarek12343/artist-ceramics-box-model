"""Every card take of the Spider-Man variants Short: drawn (two passes), cut out, ready for blender/spider/film.py.
   python scripts/spider_takes.py [scale 0.5] [take-part ...]     (run from histroic-shorts/; a take that is already cut is skipped)
A take's frame is the FILM frame, so card-0001.png of a take is the film frame `first` in its range.json."""
import json, os, shutil, subprocess, sys
import json as _j

C = json.load(open("src/data/spidervariants.timeline.json", encoding="utf-8"))["cues"]
W = lambda line, word: next(round(w["t"] * 30) for l in json.load(open("src/data/spidervariants.timeline.json", encoding="utf-8"))["lines"] if l["id"] == line for w in l["words"] if w["w"].lower().strip(".,") == word)
SCI, DZ = W("miguel", "scientist"), C["quit"] + 44
# (take, part, first film frame, last): a few frames over at each end where a card is faded in or out
TAKES = [
    ("hook", "peter", 0, 200), ("hook", "ben", 0, 72), ("hook", "ash", 0, 200),
    ("intro", "scarlet", C["three"] - 22, C["noir"] + 3),
    ("noir", "noir", C["noir"] - 9, C["idol"] + 6),
    ("idol", "kid", C["idol"] - 26, C["suit"] + 10), ("idol", "noir", C["suit"] - 8, C["vulture"] + 16),
    ("vulture", "mayvult", C["vulture"] - 10, C["miguel"] + 8), ("vulture", "noir", C["finished"] - 30, C["miguel"] + 8),
    ("lab", "spider", C["miguel"] - 8, SCI + 8), ("lab", "boss", SCI - 8, C["fangs"] + 4), ("lab", "m2", C["fangs"] - 8, C["ben"] + 8),
    ("rig", "delgato", C["rigged"] - 8, C["fangs"] + 6),
    ("clones", "spidey", C["ben"] - 8, C["test"] + 9), ("clones", "scarlet", C["ben"] - 8, C["test"] + 9),
    ("finale", "peter", C["test"] - 9, 1603), ("finale", "scarlet", C["test"] - 5, DZ + 8), ("finale", "ben", DZ - 8, 1603),
    ("acting", "peter", 0, 300), ("acting", "scarlet", 0, 300),  # the acting test (December 25, 2026): only drawn when named
    ("finale", "paper", C["test"] - 9, C["quit"] + 60), ("finale", "goblin", C["glider"] - 6, C["caught"] + 27), ("finale", "ash", C["copy"], 1603),
]
if __name__ == "__main__":
    A = sys.argv[1:]
    S = float(A[0]) if A else 0.5
    for take, part, a, b in TAKES:
        name = f"{take}-{part}"
        d = f"out/spider/takes/{name}"
        if (A[1:] and name not in A[1:]) or (take == "acting" and not A[1:]):
            continue
        if os.path.exists(d + "/meta.json") and not A[1:]:
            continue
        shutil.rmtree(d, ignore_errors=True)
        for ps in ("color", "matte"):
            props = json.dumps(dict(take=take, part=part, **{"pass": ps})).replace('"', '\\"')
            for go in range(3):  # (the headless browser times out when something else has the machine: once more)
                r = subprocess.run(f'npx remotion render src/index.ts SpiderTake {d}/{ps} --sequence --frames={a}-{b} --image-format=png --scale={S} --concurrency=5 --props="{props}"', shell=True, capture_output=True, text=True)
                if r.returncode == 0:
                    break
                shutil.rmtree(f"{d}/{ps}", ignore_errors=True)
            assert r.returncode == 0, r.stderr[-2000:]
        subprocess.run([sys.executable, "scripts/card_cut.py", d, "spidertake"], check=True)
        json.dump(dict(first=a, last=b), open(d + "/range.json", "w"))
        for ps in ("color", "matte"):
            shutil.rmtree(f"{d}/{ps}")
        print("TAKE", name, a, b, flush=True)
