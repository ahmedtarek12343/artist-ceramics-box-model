"""Cue frames for "Three Spider-Men who aren't the one you know" (script/spidervariants.json).
One line of the script is one scene of 2 to 3 seconds, so every line's start is a cue; word cues are added as scenes need them."""
IDS = ["hook", "clone", "three", "noir", "idol", "suit", "vulture", "miguel", "boss", "reset", "rigged", "fangs", "ben", "exile", "test", "quit", "glider", "opinion", "end"]


def cues(w, st, L, FPS, x):
    """w(line, word) = the frame a word is spoken, st(line) = the frame a line starts."""
    C = {i: st(i) for i in IDS}
    C.update(dust=w("hook", "dust"), statue=w("idol", "statue"), finished=w("vulture", "finished"), fangs_w=w("fangs", "fangs"), caught=w("glider", "caught"), copy=w("end", "copy"))
    C["end"] = st("end")
    C["out"] = round(L["end"]["end"] * FPS) + 8  # a short tail after the last word for the loop
    return C


def audio(C, FPS):
    """The sound plan comes with the scenes: one recorded sound per thing that is seen to happen."""
    return dict(effects=[], beds=[])
