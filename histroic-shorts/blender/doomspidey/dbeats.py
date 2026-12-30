# The beats of "Why Doctor Doom Once Kidnapped the Wrong Spider-Man": what the cards, the sets, the cameras and the sounds act on. Plain Python (no bpy).
# Every frame comes from a cue, so the owner's recording re-times the whole film.
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "..", "src", "data")
C = c = json.load(open(os.path.join(DATA, "spidermandoom.timeline.json"), encoding="utf-8"))["cues"]
OUT = N = c["out"]
B = dict(
    smash=c["knocked"] + 5, land=c["knocked"] + 13, lift=c["wrong"] - 2, look=c["guy"] + 3,          # the hook: through the snowman, on his seat, the mask goes up, he looks over his shoulder
    throw=c["flash"] + 23, splat=c["peter"] + 9, down=c["dressed"] + 5, boo=c["scare"] - 4, rise=c["scare"] + 2,  # the snowball, the mask pulled down, "boo", what comes up behind him
    on=c["tv"] + 1, point=c["surrender"] + 2, aside=c["or_"], back=c["finished"] + 6,                  # the screens come on, the finger, he steps aside, out through the glass
    stop=c["couchw"] + 2, drop=c["watching"] + 4, chest=c["kidnapped"] + 1, click=c["second"], fall=c["leaving"] - 8, grab=c["leaving"] + 16,
    dive=c["chimney"] - 8, out=c["chimney"] + 9, tada=c["santaw"], turn=c["goes"] - 8, wave=c["get"] - 4,
    tip=c["laser"] + 4, sweep=c["fingers"], jump=c["dodges"] + 4, lever=c["drops"] - 3, plates=c["drops"], web=c["floorw"] + 4, swing=c["swings"] - 4, kick=c["swings"] + 6,
    palm=c["blinds"], beam=c["now"] + 3, door=c["four"], torch=c["fantastic"] + 6, off=c["show"] + 4, count=c["show"] + 8, go=c["doomw"] + 6,
    proud=c["everybody"], sigh=c["did"] + 4, far=c["end"], won=c["won"], last=N)
b = type("B", (), B)
