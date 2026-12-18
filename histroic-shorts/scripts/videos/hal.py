"""Cue frames and sound for the Hal Jordan Short (Emerald Twilight, Green Lantern #48-50)."""


def cues(wf, st, L, FPS, x):
    """One named frame per story beat. wf(line, word) = the frame a word is spoken, st(line) = the frame a line starts."""
    return dict(
        greatest=wf("hook", "greatest"), took=wf("hook", "took"), ring=wf("hook", "ring"), every=wf("hook", "every"), stop=wf("hook", "stop"),
        city=st("city"), wiped=wf("city", "wiped"), seven=wf("city", "seven"), rebuilt=wf("city", "rebuilt"), green=wf("city", "green"),
        dad=wf("city", "dad"), died=wf("city", "died"),
        dry=st("ring"), ran=wf("ring", "ran"), bosses=wf("ring", "bosses"), personal=wf("ring", "personal"),
        fight=st("fight"), flew=wf("fight", "flew"), word=wf("fight", "word"), beat=wf("fight", "beat"), sent=wf("fight", "sent"),
        drained=wf("fight", "drained"), battery=wf("fight", "battery"), powers=wf("fight", "powers"),
        monster=st("monster"), ten=wf("monster", "ten"), fear=wf("monster", "fear"), locked=wf("monster", "locked"), head=wf("monster", "head"),
        ask=st("ask"), blame=wf("ask", "blame"), hal=wf("ask", "hal"), monster2=wf("ask", "monster"),
        end=round(L["ask"]["end"] * FPS) + 12,  # a short tail after the question, then it loops
    )


def audio(C, FPS):
    """One quiet sound per thing that visibly happens (the frames are the shot scripts', blender/hal/shot_*.py), a bed
    that changes with the story. No whooshes."""
    S = {k: v / FPS for k, v in C.items()}
    effects = [
        ("swell", 27, .1, 0.1, dict(dur=23 / FPS)),                         # the hand of light draws itself round the man (shot_oa: THROW + 5 .. CATCH)
        ("pop", C["took"] - 3, .16, 0.0),                                   # the ring comes off his finger
        ("buzz", C["rebuilt"] + 1, .13, 0.0, dict(dur=(C["dry"] + 8 - C["rebuilt"]) / FPS)),  # the city of light stands, and hums
        ("ping", C["bosses"] - 3, .12, 0.1),                               # the Guardian's image comes out of the ring
        ("boom", C["fight"] - 21, .1, 0.0),                                # he pushes off the road (shot_coast: UP)
        ("stamp", C["word"] - 8, .12, -0.1),                               # he lands on Oa
        ("impact", C["beat"] - 2, .28, 0.1),                               # his fist on the big man's jaw
        ("boom", C["beat"] + 20, .13, 0.25),                              # the big man hits the floor
        ("buzz", C["sent"] - 15, .1, 0.2, dict(dur=11 / FPS)),                # the fist of light draws itself before his fist, and goes
        ("impact", C["sent"] - 4, .2, 0.1, dict(weight=.6)),               # the fist of light in the man's chest
        ("swell", C["battery"] - 8, .17, 0.0, dict(dur=(C["monster"] + 2 - C["battery"]) / FPS)),  # the battery runs out into him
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
    return dict(effects=effects, section=section, pads=pads, growls=[(S["fear"], S["locked"] + 1.2)], bpm=91.25, fx_lowpass=6000, fx_peak=.5,
                wind=lambda t: 0.0, fire=False)
