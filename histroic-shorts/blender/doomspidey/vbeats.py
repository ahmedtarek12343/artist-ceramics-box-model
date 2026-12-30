# The beats of "Which Spider-Man Could Beat Doctor Doom?": what the cards, the sets, the cameras and the sounds act on. Plain Python (no bpy).
# Every frame comes from a cue, so the owner's recording re-times the whole film.
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "..", "src", "data")
C = c = json.load(open(os.path.join(DATA, "spidervsdoom.timeline.json"), encoding="utf-8"))["cues"]
OUT = N = c["out"]
B = dict(
    hit=0, jab=c["doctor"] - 1,                         # the hook: his fist is on the field on frame 0; then three more, one after the other
    palm=c["unfair"] + 3, slide=c["unfair"] + 21,        # Doom opens one hand; he comes down on his back in the snow
    which=c["depends"] + 2,                              # the three of them
    staff=c["regular"] + 8, beatup=c["beat"] + 2, gone=c["guy"] + 4, looks=c["galactus"] - 5,   # the man of fire: he swings, he gets three, he goes out; somebody looks down
    hammer=c["field"] + 4, flick=c["force"],             # both fists on the field, five times; one finger
    ooze=c["black"] + 2, eyes=c["blackw"] - 6, smash=c["suit"],      # the black runs up him; its eyes open; the field breaks
    catch=c["knocks"], blast=c["knocks"] + 7, flat=c["knocks"] + 14,  # Doom has his fist, and puts him down
    rise=c["suit2"] + 2, swing=c["without"] + 6,         # the suit stands him up, and hits
    crash=c["loud"] + 5, idea=c["yell"] + 5, breath=c["yells"], yell=c["shout"],   # Doom in the car's face; he looks at the lamp; in; DOOM!
    off=c["cosmic"] + 2, stars=c["cosmicw"],             # the suit is off him; the stars run over him
    upper=c["punch"], orbit=c["orbit"],                  # one punch; the Hulk beside the Earth
    flare=c["like"] - 1, fin=c["fin"],                   # the stars on his mask; "Finally."
    drain=c["power"] + 8, board=c["silver"], eaten=c["galactus2"] - 4,  # the Surfer goes dull; Doom on his board; Galactus
    tap=c["tried"] + 6, pull=c["once"],                  # he knocks on the glass; the lever
    crack=c["machine"], bang=c["blewup"] + 4, clank=c["facew"] + 9,   # the glass; the bang; what falls off
    meet=c["close"], last=N)                             # both fists meet: the light of it is frame 0
b = type("B", (), B)
