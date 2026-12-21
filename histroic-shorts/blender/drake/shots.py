# The takes of the Drake Short, version 2 (draft 6 of the script), for the Blender builds and for scripts/drake_comp.py
# (no bpy here). Every number comes from a cue of the recording (src/data/drake.timeline.json): a new recording re-times it.
# One mission: he wants the treasure. In his way, one after another: the crossbow, the river of mercury, the air, the roof.
#
#   hook      a  tomb   His boot on a stone that sinks. A shutter drops, a crossbow swings out of the wall and locks on his
#                       head (the click); he leans, it follows; he pushes the bolt aside, it snaps back.
#   whatif       tomb   How he got there: he comes down through the roof with half of it, lands, and holds his flare at the army.
#             b  cut    The real hill by day; it opens down the middle and shows the way: him, the army, the silver river, the gold.
#   rigged    c  tomb   The old story, in amber: bolts fly out of the walls, he ducks, hops, and is pinned round against the bank.
#   bows         tomb   Now: he waits for it with his eyes shut. The bow creaks, snaps, falls to bits. He is very pleased.
#   river        tomb   He runs for the treasure, between the soldiers.
#             d  hall   Out onto a ledge: he stops with his toes over the mercury. The stone he kicked in floats on it.
#   real      e  mound  Up through the roof: the probe goes into the dirt over him, the needle slams into the red.
#   shirt     f  hall   The shirt goes up over his nose, the silver breath goes straight past it; he backs up, and jumps.
#   treasure     hall   He slides to the chest and throws it open: gold. The air goes in: the paint curls up and comes off.
#   (clay)    g  land   A curling flake of it on a painted soldier's face: his paint curls away to clay.
#   roof      h  tomb   The same clay face shakes: he runs at us with the roof and the soldiers coming down behind him, and on him.
#   end       i  mound  He shoots out of the hole in a cloud of dust, alive; his hands are empty; he gets up, steps back: a stone
#                       sinks under his boot (the first frame).
import json, os

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
T = json.load(open(os.path.join(ROOT, "src", "data", "drake.timeline.json")))
C = T["cues"]
FADE, WHIP = 8, 3  # frames of a dissolve on a shared shape; of a join inside a whip (the blur hides it)
J_AB = C["real"] - 10         # up through the tomb's roof -> up over the hill (a whip)
J_BC = C["years"] + 16        # the flare in his hand, far down in the hill -> the flare in his hand (a dissolve)
J_CD = C["nearly"] - 11       # past his shoulder down the corridor -> out into the hall (a whip)
J_DE = C["dirt"] - 21         # up into the hall's dark -> up onto the hill (a whip)
J_EF = C["pulls"] - 12        # down into the earth -> the hall (a whip)
J_FG = C["curls"] + 34        # a curling flake of lacquer -> a curling flake of paint (a dissolve)
J_GH = C["roof"] - 15         # the bare clay face -> the tomb's soldier (a dissolve)
J_HI = C["think"] - 9         # the dust over him -> the dust out of the hole (a dissolve)
# id -> (set, first frame, last frame). Neighbours overlap by the frames of their join.
SHOTS = {
    "a": ("tomb", 0, J_AB + WHIP),
    "b": ("cut", J_AB, J_BC + FADE),
    "c": ("tomb", J_BC, J_CD + WHIP),
    "d": ("hall", J_CD, J_DE + WHIP),
    "e": ("mound", J_DE, J_EF + WHIP),
    "f": ("hall", J_EF, J_FG + FADE),
    "g": ("land", J_FG, J_GH + FADE),
    "h": ("tomb", J_GH, J_HI + FADE),
    "i": ("mound", J_HI, C["end"]),
}
JOINS = {"b": WHIP, "c": FADE, "d": WHIP, "e": WHIP, "f": WHIP, "g": FADE, "h": FADE, "i": FADE}  # how each take comes in
STORY = (C["stories"] - 8, C["bows"] - 1)  # the old story: drake_comp.py films it in amber
if __name__ == "__main__":
    for k, v in SHOTS.items():
        print(k, *v, v[2] - v[1])
