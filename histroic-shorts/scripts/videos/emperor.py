"""Cue frames and sound for "Emperor Doom: the day Doom ruled the world"."""


def cues(wf, st, L, FPS, x):
    return dict(
        conquered=wf("hook", "conquered"), entire=wf("hook", "entire"), better=wf("hook", "better"),
        purple=st("purple") - 3, purpleW=wf("purple", "purple"), obey=wf("purple", "obey"),
        prism=st("prism"), locked=wf("prism", "locked"), crystal=wf("prism", "crystal"), power=wf("prism", "power"), planet=wf("prism", "planet"),
        vote=st("vote") - 3, emperor=wf("vote", "emperor"), every=wf("vote", "every"), single=wf("vote", "single"),
        peace=st("peace") - 3, wars=wf("peace", "wars"), armies=wf("peace", "armies"), avengers=wf("peace", "avengers"), obeyed=wf("peace", "obeyed"),
        wonder=st("wonder") - 3, immune=wf("wonder", "immune"), breathe=wf("wonder", "breathe"),
        smash=st("smash") - 3, woke=wf("smash", "woke"), namor=wf("smash", "namor"), smashed=wf("smash", "smashed"), free=wf("smash", "free"),
        endL=st("end") - 3, backW=wf("end", "back"), wars2=wf("end", "wars"), so=wf("end", "so") - 3, right=wf("end", "right"),
        end=round(x["total"] * FPS),
    )


def audio(C, FPS):
    S = {k: v / FPS for k, v in C.items()}
    effects = [  # one sound per big story beat, no whooshes
        ("boom", C["conquered"], .55, 0.0),
        ("stamp", C["purple"] + 3, .4, 0.0),
        ("thunder", C["power"], .5, 0.0),
        ("stamp", C["every"], .5, 0.0),
        ("impact", C["obeyed"], .45, 0.0),
        ("ping", C["immune"], .35, 0.0),
        ("burst", C["smashed"], .7, 0.0), ("crackle", C["smashed"] + 2, .3, 0.0),
        ("boom", C["wars2"], .45, 0.0),
    ]

    def section(t):
        if t < S["purple"]: return (0.75, "drive", 0.5)
        if t < S["vote"]: return (0.6, None, 0.6)
        if t < S["wonder"]: return (0.9, "drive", 0.45)
        if t < S["smash"]: return (0.45, None, 0.7)
        if t < S["endL"]: return (1.0, "drive", 0.4)
        return (0.5, None, 0.6)

    pads = [
        ([38, 45, 50], 0, S["purple"], 800, .1, .3),
        ([36, 43, 48], S["purple"], S["vote"] - S["purple"], 700, .3, .3),
        ([41, 48, 53], S["vote"], S["wonder"] - S["vote"], 1000, .2, .26),
        ([43, 50, 55], S["wonder"], S["smash"] - S["wonder"], 900, .3, .28),
        ([38, 45, 50, 53], S["smash"], S["endL"] - S["smash"], 1100, .2, .26),
        ([36, 43, 46], S["endL"], S["end"] - S["endL"], 600, .3, .32),
    ]
    return dict(effects=effects, section=section, pads=pads, growls=[(C["purple"], C["vote"])], bpm=100, fx_lowpass=6500, fx_peak=.6)
