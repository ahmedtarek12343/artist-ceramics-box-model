# The beats of "Which Spider-Man Could Beat Doctor Doom?": what the cards, the sets, the cameras and the sounds act on. Plain Python (no bpy).
# Every frame comes from a cue, so the owner's recording re-times the whole film.
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "..", "src", "data")
C = c = json.load(open(os.path.join(DATA, "spidervsdoom.timeline.json"), encoding="utf-8"))["cues"]
OUT = N = c["out"]
B = dict(
    hit=0, thrown=c["doctor"] - 2,                  # the hook: his fist is on the field on frame 0; it throws him off
    out=c["keeps"] - 14, swing=c["keeps"] + 3,      # the black suit: he is out cold, and it hits all the same
    meet=c["close"], last=N)                        # both fists meet: the light of it is frame 0
b = type("B", (), B)
