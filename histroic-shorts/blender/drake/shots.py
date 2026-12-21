# The takes of the Drake Short, for the Blender builds and for scripts/drake_comp.py (no bpy here).
# Every number comes from a cue of the recording (src/data/drake.timeline.json): a new recording re-times the film.
#
# One picture per line of the voice:
#   hook      a  tomb   He slides down a rope through the broken roof, lands, lifts his flare: the tomb. "the man buried
#                       in there": the camera whips past him down the corridor to the clay soldiers standing in the dark,
#                       all facing him; "NOBODY walks back out": in on the front one's face.
#   army      b  land   The same clay face, in the wall of a well in 1974: a spade bites the earth beside it. Up the shaft
#                       into the sky and down onto the army in its pit, rows of them in the sun. Across to the mound: the
#                       tomb itself, never opened; day goes to night over it ("two THOUSAND years"); in to its earth.
#   trap      c  tomb   Out of the corridor's earth wall: the crossbow in its niche, aimed across. He walks into its line;
#                       a brick sinks under his boot; the trigger drops.
#   bows         tomb   The bow snaps, rotten; the bolt slides out and drops at his feet. He looks at it, smirks, steps over.
#   mercury   d  hall   The corridor opens over the great hall: a model of the land, its rivers silver and moving.
#                       Down along a river.
#   (dirt)    e  mound  Up through the dark to the top of the mound at night: a probe in the dirt, its needle swings high.
#   shirt     f  hall   Back down: he pulls his shirt up over his nose. A wisp of the silver haze drifts past anyway. He pats it.
#   treasure     hall   Across to the dais: he kneels at a lacquered chest and lifts the lid; the air goes in; the lacquer
#                       curls up and flakes away.
#   (paint)   g  land   A curling flake melts into a painted clay face in the dirt of the pit; its paint curls away to clay.
#   record    h  tomb   The bare clay face is the tomb's soldier again; back off it: he tiptoes between the soldiers, careful.
#                       "Shambhala": his shoulder knocks one, it topples into a post, the roof gives over his head.
#   end          tomb   Out of the dust, alive, coughing; he shows his empty hands; up the rope and out (the first frame).
import json, os

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
T = json.load(open(os.path.join(ROOT, "src", "data", "drake.timeline.json")))
C = T["cues"]
FADE, WHIP = 8, 3  # frames of a dissolve on a shared shape; of a join inside a whip (the blur hides it)
J_AB = C["farmers"] - 6       # the clay face in the tomb -> the same face in the well (a dissolve)
J_BC = C["account"] - 10      # into the mound's earth -> out of the corridor's earth wall (a dissolve)
J_CD = C["mercury"] - 12      # down the corridor -> out onto the hall (a whip)
J_DE = C["dirt"] - 2          # up into the dark -> down onto the mound's top (a whip)
J_EF = C["shirt"] - 41        # down into the earth -> the hall (a whip)
J_FG = C["paint"] - 8         # a curling flake of lacquer -> a curling flake of paint (a dissolve)
J_GH = C["careful"] - 68      # the bare clay face -> the tomb's soldier (a dissolve)
# id -> (set, first frame, last frame). Neighbours overlap by the frames of their join.
SHOTS = {
    "a": ("tomb", 0, J_AB + FADE),
    "b": ("land", J_AB, J_BC + FADE),
    "c": ("tomb", J_BC, J_CD + WHIP),
    "d": ("hall", J_CD, J_DE + WHIP),
    "e": ("mound", J_DE, J_EF + WHIP),
    "f": ("hall", J_EF, J_FG + FADE),
    "g": ("land", J_FG, J_GH + FADE),
    "h": ("tomb", J_GH, C["end"]),
}
JOINS = {"b": FADE, "c": FADE, "d": WHIP, "e": WHIP, "f": WHIP, "g": FADE, "h": FADE}  # how each take comes in
