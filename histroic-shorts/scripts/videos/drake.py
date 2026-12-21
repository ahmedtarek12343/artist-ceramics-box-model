"""Cue frames and sound for Nathan Drake at the first emperor's tomb (script/drake.json)."""


def cues(wf, st, L, FPS, x):
    """One named frame per story beat. wf(line, word) = the frame a word is spoken, st(line) = the frame a line starts."""
    return dict(
        breaking=wf("hook", "breaking"), tomb=wf("hook", "tomb"), buried=wf("hook", "buried"), nobody=wf("hook", "nobody"), out=wf("hook", "out"),
        farmers=st("army"), well=wf("army", "well"), army=wf("army", "army"), opened=wf("army", "opened"), thousand=wf("army", "thousand"),
        account=st("trap"), crossbows=wf("trap", "crossbows"), fire=wf("trap", "fire"), gets=wf("trap", "gets"),
        pits=wf("bows", "pits"), rotted=wf("bows", "rotted"), bet=wf("bows", "bet"),
        mercury=st("mercury"), rivers=wf("mercury", "rivers"), dirt=wf("mercury", "dirt"), high=wf("mercury", "high"),
        shirt=wf("shirt", "shirt"), nothing=wf("shirt", "nothing"), better=wf("shirt", "better"),
        treasure=wf("treasure", "treasure"), air=wf("treasure", "air"), curls=wf("treasure", "curls"), paint=wf("treasure", "paint"),
        careful=wf("record", "careful"), shambhala=wf("record", "shambhala"), head=wf("record", "head"),
        guess=st("end"), alive=wf("end", "alive"), coughing=wf("end", "coughing"), hands=wf("end", "hands"), wins=wf("end", "wins"),
        end=round(L["end"]["end"] * FPS) + 14,
    )


def audio(C, FPS):
    """No effects or music yet: they come with the scenes (one quiet recorded sound per thing seen to happen)."""
    return dict(effects=[], section=lambda t: (0, None, 0), score=[], drone=0, fx_lowpass=6000, fx_peak=.5, wind=lambda t: 0.0, fire=False)
