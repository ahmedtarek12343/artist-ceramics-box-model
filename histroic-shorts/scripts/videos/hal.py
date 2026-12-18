"""Cue frames and sound for the Hal Jordan Short (Emerald Twilight, Green Lantern #48-50)."""


def cues(wf, st, L, FPS, x):
    """One named frame per story beat. wf(line, word) = the frame a word is spoken, st(line) = the frame a line starts."""
    S = st("went")
    return dict(  # the cue names are the shots' (blender/hal/shot_*.py); the words are draft 3's (script/hal.v3.json)
        greatest=wf("hook", "greatest"), took=wf("hook", "took"), ring=wf("hook", "ring"), every=wf("hook", "every"), stop=wf("hook", "stop"),
        city=st("town"), wiped=wf("town", "wiped"), seven=wf("town", "seven"),
        rebuilt=wf("rebuild", "built"), green=wf("rebuild", "green"), dad=wf("rebuild", "dad"), died=wf("rebuild", "died"),
        proud=st("proud"), dry=wf("proud", "ran") - 20, ran=wf("proud", "ran"), cityout=wf("proud", "city"),   # his father is still speaking when the ring wavers
        bosses=wf("bosses", "bosses"), personal=wf("bosses", "come"),             # he has heard enough at "personal use"; he is in the air on "punished"
        fight=S - 6, flew=S, word=wf("went", "went") + 18,                          # he comes down on "So he went" and lands just after it
        beat=wf("went", "down"), sent=wf("went", "stop"),                          # the punch on "knocked down"; the fist of light on "to stop him"
        drained=wf("went", "turned"), battery=wf("went", "powers"), powers=wf("went", "powers"),  # the light starts to run on "that powers every ring" and is all in him on "drained it"
        monster=st("fear"), ten=wf("fear", "ten"), fear=wf("fear", "fear"), locked=wf("fear", "locked"), head=wf("fear", "working"),
        ask=st("end"), blame=wf("end", "think"), hal=wf("end", "done"), monster2=wf("end", "anyway"),
        end=round(L["end"]["end"] * FPS) + 12,  # a short tail after the last word, then it loops
    )


def audio(C, FPS):
    """One quiet sound per thing that visibly happens (the frames are the shot scripts', blender/hal/shot_*.py), a bed
    that changes with the story. No whooshes."""
    S = {k: v / FPS for k, v in C.items()}
    effects = [
        ("swell", 19, .1, 0.1, dict(dur=21 / FPS)),                         # the hand of light draws itself round the man (shot_oa: THROW + 5 .. CATCH)
        ("pop", C["took"] - 3, .16, 0.0),                                   # the ring comes off his finger
        ("buzz", C["rebuilt"] + 1, .13, 0.0, dict(dur=(C["cityout"] + 10 - C["rebuilt"]) / FPS)),  # the city of light stands, and hums, until it goes out
        ("ping", C["bosses"] - 3, .12, 0.1),                               # the Guardian's image comes out of the ring
        ("boom", C["fight"] - 21, .1, 0.0),                                # he pushes off the road (shot_coast: UP)
        ("stamp", C["flew"] + 18, .12, -0.1),                               # he lands on Oa
        ("impact", C["beat"] + 4, .28, 0.1),                               # his fist on the big man's jaw
        ("boom", C["beat"] + 26, .13, 0.25),                              # the big man hits the floor
        ("buzz", C["sent"] - 12, .1, 0.2, dict(dur=11 / FPS)),                # the fist of light draws itself before his fist, and goes
        ("impact", C["sent"] - 1, .2, 0.1, dict(weight=.6)),               # the fist of light in the man's chest
        ("swell", C["battery"] - 8, .17, 0.0, dict(dur=(C["monster"] + 2 - C["battery"]) / FPS)),  # the battery runs out into him
        ("swell", C["locked"], .08, 0.0, dict(dur=28 / FPS)),              # the thing's strings come down onto him and lift his arms (shot_oa: STR0 .. PUP1)
    ]

    def section(t):
        if t < S["city"]: return (0.8, "drive", 0.45)      # the hook: the ring torn off
        if t < S["dry"]: return (0.5, None, 0.5)           # the crater, the city of light, his father
        if t < S["fight"]: return (0.4, None, 0.5)         # it all goes out
        if t < S["monster"]: return (1.0, "drive", 0.45)   # Oa: the fight, the battery
        if t < S["ask"]: return (0.55, "slow", 0.5)        # the thing in the window
        return (0.4, None, 0.5)

    pads = [
        ([38, 45, 50], 0, S["city"], 900, .15, .26),
        ([41, 48, 53, 57], S["city"], S["dry"] - S["city"], 1100, .25, .24),
        ([40, 47, 52], S["dry"], S["fight"] - S["dry"], 700, .25, .24),
        ([38, 45, 50, 53], S["fight"], S["monster"] - S["fight"], 900, .15, .26),
        ([37, 44, 49], S["monster"], S["end"] - S["monster"], 600, .3, .26),
    ]
    return dict(effects=effects, section=section, pads=pads, growls=[(S["fear"], S["locked"] + 1.2)], bpm=94, fx_lowpass=6000, fx_peak=.5,
                wind=lambda t: 0.0, fire=False)
