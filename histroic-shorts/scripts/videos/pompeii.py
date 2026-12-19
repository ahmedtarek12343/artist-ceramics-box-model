"""Cue frames and sound for the Flash at Pompeii (script/pompeii.json)."""


def cues(wf, st, L, FPS, x):
    """One named frame per story beat. wf(line, word) = the frame a word is spoken, st(line) = the frame a line starts."""
    return dict(
        flash=wf("hook", "flash"), buried=wf("hook", "buried"), worst=wf("hook", "worst"), run=wf("hook", "run"),
        town=st("town"), people=wf("town", "people"), volcano=wf("town", "volcano's"), heads=wf("town", "heads"),
        comics=st("grab"), bomb=wf("grab", "bomb"), kids=wf("grab", "kids"), off=wf("grab", "off"),
        sound=wf("boom", "sound"), bang=wf("boom", "bang"), roofs=wf("boom", "roof"), rock=wf("boom", "rock"),
        falls=wf("roof", "down"), stood=wf("roof", "standing"), stop=st("stop"), running=wf("stop", "running"),
        morning=wf("cloud", "morning"), cloud=wf("cloud", "cloud"), mountain=wf("cloud", "mountain"), kills=wf("cloud", "kills"),
        walks=wf("walk", "walks"), house=wf("walk", "house"), carry=wf("walk", "carrying"),
        out=st("end"), slowest=wf("end", "slowest"),
        end=round(L["end"]["end"] * FPS) + 10,
    )


def audio(C, FPS):
    return dict(effects=[], section=lambda t: (0.5, None, 0.5), pads=[], bpm=90, wind=lambda t: 0.0, fire=False)  # the sound plan comes with the preview
