"""Put the Doom Short together: the same composer as the Hal film (scripts/hal_comp.py: grade, word captions), the mix under it.

    python scripts/doom_comp.py <folder that holds a/ b/ c/ d/ e/, each with fr/####.png> <out.mp4> [--sheet sheet.jpg] [--crf n]

The takes (blender/doom/hook.py + take_hook_out.py, take_planet.py, take_family.py, take_wall.py, take_end.py) each run a few frames
past their ends (dcommon.JOIN); where two are on at once they are mixed, on a camera that is travelling in both."""
import json, os, sys
import hal_comp as K

sys.path.insert(0, os.path.join(K.ROOT, "blender", "doom"))
import marks

K.T = json.load(open(os.path.join(K.ROOT, "src", "data", "doomfeats.timeline.json")))
K.C = C = K.T["cues"]
J, M = marks.JOIN, marks.marks(C)
K.SHOTS = [("a", "a/fr", 0, M["J_AB"] + J), ("b", "b/fr", M["J_AB"] - J, M["J_BC"] + J), ("c", "c/fr", M["J_BC"] - J, M["J_CD"] + J),
           ("d", "d/fr", M["J_CD"] - J, M["J_DE"] + J), ("e", "e/fr", M["J_DE"] - J, C["end"])]
K.CH = K.chunks()
K.MIX = os.path.join(K.ROOT, "public", "audio", "doomfeats", "mix.wav")

if __name__ == "__main__":
    K.main()
