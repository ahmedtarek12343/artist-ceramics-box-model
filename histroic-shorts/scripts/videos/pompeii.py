"""Cue frames and sound for the Flash at Pompeii (script/pompeii.json)."""


def cues(wf, st, L, FPS, x):
    """One named frame per story beat. wf(line, word) = the frame a word is spoken, st(line) = the frame a line starts."""
    return dict(
        kids=wf("hook", "kids"), roof=wf("hook", "roof"), pompeii=wf("hook", "pompeii"), one=wf("hook", "one"), knocked=wf("hook", "knocked"),
        volcano=st("rocks"), dropping=wf("rocks", "dropping"), rocks=wf("rocks", "rocks"), lunch=wf("rocks", "lunch"), every=wf("rocks", "every"), foot=wf("rocks", "foot"),
        showed=st("bang"), sound=wf("bang", "sound"), bang=wf("bang", "bang"), hit=wf("bang", "hit"), street=wf("bang", "street"), once=wf("bang", "once"),
        yell=st("yell"), yelling=wf("yell", "yelling"), running=wf("yell", "running"), honest=wf("yell", "honestly"), point=wf("yell", "point"),
        comics=st("comic"), emptied=wf("comic", "emptied"), city=wf("comic", "city"), nuclear=wf("comic", "nuclear"), bomb=wf("comic", "bomb"), here=wf("comic", "here"), jog=wf("comic", "jog"),
        only=st("cloud"), morning=wf("cloud", "morning"), cloud=wf("cloud", "cloud"), hotter=wf("cloud", "hotter"), comes=wf("cloud", "comes"), mountain=wf("cloud", "mountain"), nobody=wf("cloud", "nobody"), makes=wf("cloud", "makes"),
        walks=wf("walk", "walks"), house=wf("walk", "house"), night=wf("walk", "night"), legs=wf("walk", "legs"), give=wf("walk", "give"), carries=wf("walk", "carries"),
        think=st("end"), out=wf("end", "out"), tells=wf("end", "tells"), hurry=wf("end", "hurry"),
        end=round(L["end"]["end"] * FPS) + 14,
    )


def audio(C, FPS):
    """One quiet recorded sound per thing that is seen to happen (earshot, script/pompeii-sfx.json; the frames are the shot
    scripts', blender/pompeii/shot_*.py), and one track that stops dead at the crash, the bang and the step. No hum, no wind, no
    drone, no whoosh (the camera's whips are silent)."""
    S = {k: v / FPS for k, v in C.items()}
    snap, bang, gone, step = C["kids"] + 6, C["bang"] + 1, C["yell"] - 1, C["jog"] - 8
    effects = [
        ("creak", 3, .07, -.2),                        # the roof over him, in his own slow time
        ("roof", snap + 5, .32, -.2),                  # time comes back, and the roof with it
        ("skid2", snap + 3, .1, 0),                    # his heels
        ("volcano", C["volcano"] + 2, .13, 0),         # the camera goes up to it
        ("thud", C["rocks"] - 13, .1, -.3),            # a rock on the pavement
        ("crash", C["rocks"] + 1, .24, .2),            # a rock through the cart
        ("thud", C["foot"] - 2, .22, .25),             # another one into a roof
        ("tiles", C["foot"] + 12, .07, .1),            # its tiles in the road
        ("skid", C["sound"] - 16, .1, 0),              # he arrives
        ("bang", bang, .34, 0),                        # the sonic boom
        ("creak2", C["hit"] + 8, .09, -.2),            # the beams over the two kids
        ("roof2", gone - 9, .2, -.1),                  # it comes down on us
        ("tile", C["point"] - 12, .15, -.2),           # the last tile, behind them
        ("bomb", C["nuclear"] - 12, .08, .1),          # it comes down the sky
        ("step_a", step + 7, .1, 0),                   # his one step
        ("tiles", step + 22, .12, .3),                 # what it does
        ("volcano", C["morning"] + 13, .12, 0),        # the mountain coughs
        ("cloud", C["walks"] - 126, .24, 0),           # the ash, down the mountain and up the street
        ("step_a", C["walks"] - 2, .05, -.05), ("step_b", C["walks"] + 11, .045, -.05),   # on his toes
        ("steps", C["night"] - 2, .07, .3),            # a man comes out running
        ("lift2", C["give"] + 6, .08, -.05),           # he catches the old man
        ("step_b", C["think"] + 16, .04, 0), ("step_a", C["think"] + 27, .04, 0),
        ("steps", C["hurry"] + 6, .07, 0),             # and he is off
    ]
    # "The Builder" by Kevin MacLeod (the owner's pick, December 20, 2026; CC BY 4.0: the credit is in script/pompeii-publish.md),
    # cut so that its own big moments are the story's. The track's: 7.59 the theme comes in, 35.17 and 66.37 a last stab and then
    # nothing, 70.28 the theme again, 107.35 a bar line near its end, 113.21 its last chord.
    last, away = snap / FPS + .13, (C["walks"] - 17) / FPS
    back = S["end"] - (113.21 - last) + 107.35     # the film ends on the very note it starts on: the loop has no seam in it
    score = ("the-builder.mp3", [
        (last, 113.21, 0, S["showed"] - 7.45, [(0, 0)], .005, .9),                                              # he runs; its last chord is the roof coming down
        (S["showed"], 7.59, S["showed"] - 7.55, bang / FPS - .03, [(S["showed"] - .5, 9), (S["showed"], 0)], .3, .03),   # the sneaky beginning under the rocks; he arrives: the theme; the bang cuts it dead
        (S["comics"], 70.28, S["yell"] + .1, S["here"], [(S["comics"] - 3.3, -3), (S["comics"] - 2.9, 8), (S["comics"] - 1, 8), (S["comics"] - .3, 0)], .1, .12),   # one stab as he is yelled at, then tiptoe; the comic's city: the theme
        (away, 35.17, S["only"], S["walks"], [(S["only"], -5), (S["mountain"], 0)], .6, .5),            # (nothing for his one step) the cloud: the stabs, the last one as it takes us
        (back, 7.59, S["walks"] - .15, back, [(back - 1, 9), (back, 2)], .5, .02),                       # the walk: the quiet beginning again
        (back, 107.35, back, S["end"], [(back, -6), (S["hurry"], 0)], .02, .005),                       # and he starts to hurry
    ])
    return dict(effects=effects, section=lambda t: (0, None, 0), score=score, drone=0, fx_lowpass=6000, fx_peak=.5, wind=lambda t: 0.0, fire=False)
