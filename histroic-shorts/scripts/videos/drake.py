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
    """One quiet recorded sound per thing that is seen to happen (earshot, script/drake-sfx.json). The frames are the shot
    scripts' own marks (blender/drake/act_tomb.py, shot_*.py). No track yet, no hum, no wind, no whoosh."""
    trig, snap = C["gets"] + 9, C["rotted"] - 2
    bump = C["shambhala"] - 3
    tip, roof = bump + 4, C["head"] - 4
    lid = C["air"] - 22
    hit = [("clay_a", tip + 20, .2, .1), ("clay_b", tip + 33, .17, .1), ("clay_c", tip + 46, .12, .1), ("clay_c", tip + 58, .08, .1)]
    effects = [
        ("rope", 2, .07, -.15), ("land", 27, .2, -.1), ("step_a", 53, .06, -.1), ("step_b", 67, .06, 0),
        ("flare", 72, .07, .15),                               # he lifts it over his head
        ("step_a", C["buried"] - 6, .05, 0),
        ("spade", C["well"] - 1, .2, .25), ("clods", C["well"] + 6, .07, .2),
        ("step_a", 508, .05, .3), ("step_b", 522, .055, .25), ("step_a", C["fire"] - 4, .06, .2),
        ("grind", C["fire"] + 10, .15, 0),                     # the stone gives
        ("trigger", trig, .15, -.15), ("creak", snap - 30, .08, -.15), ("snap", snap, .24, -.15), ("snap2", snap + 5, .15, -.1), ("bolt", snap + 25, .12, 0),
        ("step_b", C["bet"] + 6, .05, 0), ("step_a", C["mercury"] - 1, .05, .1), ("step_b", C["mercury"] + 13, .05, .1), ("step_a", C["mercury"] + 27, .05, .1),
        ("silver", C["rivers"] + 1, .1, 0),                    # along the river
        ("night", C["dirt"] + 2, .04, 0), ("needle", C["high"] + 3, .12, .1),
        ("cloth", C["shirt"] - 20, .06, -.1), ("pull", C["shirt"] - 9, .12, 0), ("pat", C["better"] + 2, .07, -.1), ("pat", C["better"] + 10, .06, -.1),
        ("step_a", C["treasure"] - 2, .05, -.2), ("step_b", C["treasure"] + 9, .05, -.1), ("cloth", C["treasure"] + 16, .06, -.15),
        ("lid", lid, .16, .1), ("curl", C["curls"] - 6, .11, 0), ("peel", C["paint"], .07, 0),
        ("step_b", C["careful"] - 20, .03, -.1), ("step_a", C["careful"] + 13, .03, 0), ("step_b", C["careful"] + 45, .03, .1),   # on his toes
        ("bump", bump, .12, .1), ("rock", tip, .1, .1), *hit, ("post", tip + 31, .13, .2), ("trickle", tip + 36, .06, 0),
        ("roof", roof + 2, .34, 0), ("roof2", roof + 26, .2, .1), ("trickle", roof + 46, .05, -.1),
        ("step_a", C["alive"] - 6, .04, 0), ("step_b", C["alive"] + 6, .04, 0),
        ("cough_a", C["coughing"] - 2, .1, 0), ("cough_b", C["coughing"] + 10, .1, 0), ("cough_c", C["coughing"] + 25, .1, 0),
        ("rope", C["wins"] + 4, .07, -.15), ("rope", C["wins"] + 20, .05, -.15),
    ]
    return dict(effects=effects, section=lambda t: (0, None, 0), score=[], drone=0, fx_lowpass=6000, fx_peak=.5, wind=lambda t: 0.0, fire=False)
