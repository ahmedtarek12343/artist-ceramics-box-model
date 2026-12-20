# The takes of the Pompeii Short, for the Blender builds and for scripts/pompeii_comp.py (no bpy here). Version 2.
# Every number comes from a cue of the recording (src/data/pompeii.timeline.json): a new recording re-times the film.
import json, os

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
T = json.load(open(os.path.join(ROOT, "src", "data", "pompeii.timeline.json")))
C = T["cues"]
FADE, WHIP = 8, 3  # frames of a dissolve on a held picture; of a join inside a whip through the sky (the blur hides it)
CITY0 = C["comics"] - 4      # up off the street into the sky, down out of another sky
CITY1 = C["here"] - 10       # and back
DAWN0 = C["morning"] + 4     # the same mountain, the light changes: the next morning
NIGHT0 = C["walks"] - 22     # out of the dark of the cloud: the night before it
# id -> (set, first frame, last frame). Neighbours overlap by the frames of their join.
SHOTS = {
    "a": ("day", 0, CITY0 + WHIP),             # the roof, the kids; the rocks; how it came down; the old man
    "b": ("city", CITY0, CITY1 + WHIP),        # the comic: he empties a city
    "c": ("day", CITY1, DAWN0 + FADE),         # he cannot even jog; the mountain
    "d": ("dawn", DAWN0, NIGHT0 + FADE),       # the cloud comes down the mountain
    "e": ("night", NIGHT0, C["end"]),          # he walks them out
}
