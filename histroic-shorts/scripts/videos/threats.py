"""Cue frames and sound for "Which Avengers could actually hurt Doctor Doom?"."""


def cues(wf, st, L, FPS, x):
    return dict(
        anyone=wf("hook", "anyone"), hurt=wf("hook", "hurt"), doom=wf("hook", "doom"), three=wf("hook", "three"),
        thor=st("thor") - 3, thorW=wf("thor", "thor"), infinity=wf("thor", "infinity"), axe=wf("thor", "axe"), chest=wf("thor", "chest"), head=wf("thor", "head"),
        sentry=st("sentry") - 3, strongest=wf("sentry", "strongest"), thunderbolts=wf("sentry", "thunderbolts"), sentryW=wf("sentry", "sentry"), whole=wf("sentry", "whole"), himself=wf("sentry", "himself"),
        void=st("void") - 3, dark=wf("void", "dark"), swallowed=wf("void", "swallowed"), york=wf("void", "york"), shadow=wf("void", "shadow"),
        shang=st("shang") - 3, wild=wf("shang", "wild"), shangW=wf("shang", "shangchi"), rings=wf("shang", "rings"), signal=wf("shang", "signal"),
        endL=st("end") - 3, taking=wf("end", "taking"), thorE=wf("end", "thor"), sentryE=wf("end", "sentry"), ringsE=wf("end", "rings"),
        end=round(x["total"] * FPS),
    )


def audio(C, FPS):
    S = {k: v / FPS for k, v in C.items()}
    effects = [  # one sound per big story beat, no whooshes
        ("thunder", 0, .5, -0.2),                      # the bolt hits Doom's shield on frame 0
        ("clash", C["hurt"], .5, 0.1),                 # the gold blast cracks it
        ("shatter", C["doom"], .55, 0.0),              # the shield breaks
        ("boom", C["three"], .5, 0.0),                 # three strikes land round him
        ("thunder", C["thorW"], .5, -0.3),             # Thor lands in lightning
        ("clash", C["chest"], .6, 0.1),                # the axe hits Thanos
        ("boom", C["strongest"], .55, 0.0),            # the Sentry lands
        ("laser", C["himself"] - 2, .45, 0.0, dict(dur=.6)),  # his blast throws the team (the user's laser recording)
        ("swell", C["swallowed"] - 20, .45, 0.0, dict(dur=.7)),
        ("clang", C["wild"], .4, 0.2),                 # the first ring hits the ground
        ("impact", C["shangW"], .5, 0.0),              # Shang-Chi lands
        ("laser", C["signal"], .45, 0.0, dict(dur=.9)),
        ("blast", C["taking"], .4, 0.0),
        ("thunder", C["thorE"], .35, -0.4),
        ("boom", C["sentryE"], .4, 0.0),
        ("clang", C["ringsE"], .35, 0.4),
    ]

    def section(t):
        if t < S["thor"]: return (0.85, "drive", 0.5)
        if t < S["sentry"]: return (0.9, "drive", 0.45)
        if t < S["void"]: return (1.0, "drive", 0.4)
        if t < S["shang"]: return (0.3, None, 0.7)
        if t < S["endL"]: return (0.8, "drive", 0.45)
        return (0.6, None, 0.6)

    pads = [
        ([38, 45, 50], 0, S["thor"], 800, .1, .3),
        ([41, 48, 53], S["thor"], S["sentry"] - S["thor"], 1000, .2, .26),
        ([43, 50, 55], S["sentry"], S["void"] - S["sentry"], 1100, .2, .26),
        ([34, 41, 46], S["void"], S["shang"] - S["void"], 600, .3, .32),
        ([36, 43, 48], S["shang"], S["endL"] - S["shang"], 900, .2, .28),
        ([38, 45, 50, 53], S["endL"], S["end"] - S["endL"], 700, .3, .3),
    ]
    return dict(effects=effects, section=section, pads=pads, growls=[(C["dark"], C["shang"])], bpm=104, fx_lowpass=6500, fx_peak=.6)
