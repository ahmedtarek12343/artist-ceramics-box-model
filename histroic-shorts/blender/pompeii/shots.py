# The takes of the Pompeii Short, for the Blender builds and for scripts/pompeii_comp.py (no bpy here).
# Every number comes from a cue of the recording (src/data/pompeii.timeline.json): a new recording re-times the film.
import json, os

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
T = json.load(open(os.path.join(ROOT, "src", "data", "pompeii.timeline.json")))
C = T["cues"]
FADE = 8  # frames of each dissolve
CITY0 = C["comics"] - 2        # into the bolt on his chest ...
CITY1 = C["kids"] - 30         # ... and out of it again
DAWN0 = C["morning"] - 12      # the same mountain, the next morning
NIGHT0 = C["walks"] - 32       # out of the dark of the cloud: the night before it
# id -> (set, first frame, last frame). Neighbours overlap by FADE frames: the dissolve.
SHOTS = {
    "a": ("day", 0, CITY0 + FADE),             # he turns up, the stones, the people
    "b": ("city", CITY0, CITY1 + FADE),        # the comic: a city with a bomb on its way
    "c": ("day", CITY1, DAWN0 + FADE),         # two kids, the bang, the roofs, the first one down
    "d": ("dawn", DAWN0, NIGHT0 + FADE),       # the cloud comes down the mountain
    "e": ("night", NIGHT0, C["end"]),          # he walks them out
}
