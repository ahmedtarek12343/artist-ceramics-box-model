"""Put the Doom Short's hook test together: the same composer as the Hal film (scripts/hal_comp.py: grade, word captions),
the owner's recording under it.

    python scripts/doom_comp.py <folder that holds fr/####.png> <out.mp4> [--sheet sheet.jpg] [--crf n]"""
import json, os
import hal_comp as K

K.T = json.load(open(os.path.join(K.ROOT, "src", "data", "doomfeats.timeline.json")))
K.C = dict(K.T["cues"], end=K.T["cues"]["then"])  # the test ends where the second line starts
K.SHOTS = [("a", "fr", 0, K.C["end"])]
K.CH = K.chunks()
K.MIX = os.path.join(K.ROOT, "public", "audio", "doomfeats", "vo.wav")

if __name__ == "__main__":
    K.main()
