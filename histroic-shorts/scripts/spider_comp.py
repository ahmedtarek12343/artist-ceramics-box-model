"""Put the Spider-Man variants Short together: the same composer as the Hal film (scripts/hal_comp.py: grade, word captions), the mix
under it.

    python scripts/spider_comp.py <folder that holds roofA/ street/ lab/ roofB/, each with fr/####.png> <out.mp4> [--sheet sheet.jpg] [--crf n]

The four sequences (blender/spider/film.py) each run a few frames past their ends; where two are on at once they are mixed, on a
camera that is travelling in both, over a shape the two pictures share (the lamp's globe, a head)."""
import json, os
import hal_comp as K

K.T = json.load(open(os.path.join(K.ROOT, "src", "data", "spidervariants.timeline.json"), encoding="utf-8"))
K.C = C = K.T["cues"]
K.SHOTS = [("roofA", "roofA/fr", 0, C["noir"] + 3), ("street", "street/fr", C["noir"] - 5, C["miguel"] + 8),
           ("lab", "lab/fr", C["miguel"], C["ben"] + 2), ("roofB", "roofB/fr", C["ben"] - 6, K.T["duration"] - 1)]
K.C = dict(C, end=C["out"])  # (the composer's "end" is the film's last frame; this film's cue "end" is its last line)
K.CH = K.chunks()
K.MIX = os.path.join(K.ROOT, "public", "audio", "spidervariants", "mix.wav")

if __name__ == "__main__":
    K.main()
